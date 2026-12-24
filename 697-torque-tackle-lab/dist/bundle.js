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

  // ../tmp/pf-build-phaser-shim-SfDb8e/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-SfDb8e/phaser-global-shim.cjs"(exports, module) {
      module.exports = globalThis.Phaser;
    }
  });

  // src/main.ts
  var import_phaser6 = __toESM(require_phaser_global_shim());

  // src/data/challenges.ts
  var CHALLENGES = [
    // === DISCIPLINE 1: BLOCK-AND-TACKLE PULLEYS ===
    {
      id: "pulley_1",
      index: 0,
      discipline: "pulley",
      title: "1. Engine Hoist Basics",
      goalSummary: "Lift 200 lbs using at most 100 lbs pull force",
      tip: "Count only the rope strands directly supporting the movable load block (MA = N).",
      formulaLabel: "MA = Supporting Strands | F_in = Load / MA",
      pulley: {
        targetWeightLbs: 200,
        maxEffortLbs: 100,
        initialStrands: 1,
        initialEffortLbs: 100
      }
    },
    {
      id: "pulley_2",
      index: 1,
      discipline: "pulley",
      title: "2. Transmission Pull",
      goalSummary: "Lift 450 lbs using at most 150 lbs pull force",
      tip: "Anchoring the standing end to the movable block gives an odd number of supporting strands (3 strands = 3:1 MA).",
      formulaLabel: "MA = Supporting Strands | 450 / 3 = 150 lbs",
      pulley: {
        targetWeightLbs: 450,
        maxEffortLbs: 150,
        initialStrands: 2,
        initialEffortLbs: 150
      }
    },
    {
      id: "pulley_3",
      index: 2,
      discipline: "pulley",
      title: "3. Heavy V8 Block",
      goalSummary: "Lift 720 lbs using at most 120 lbs pull force",
      tip: "Rig a triple-sheave block and tackle for 6 supporting strands (MA = 6).",
      formulaLabel: "MA = 6 Strands | 720 / 6 = 120 lbs",
      pulley: {
        targetWeightLbs: 720,
        maxEffortLbs: 120,
        initialStrands: 2,
        initialEffortLbs: 120
      }
    },
    // === DISCIPLINE 2: LEVER CLASSES ===
    {
      id: "lever_1",
      index: 3,
      discipline: "lever",
      title: "4. Crowbar Pry (1st Class)",
      goalSummary: "1st-Class Lever: Lift 300 lbs with max 100 lbs effort",
      tip: "In a 1st-Class lever, the Fulcrum sits between Load and Effort. Place the fulcrum close to the load for MA >= 3.",
      formulaLabel: "MA = Effort Arm / Load Arm >= 3.0",
      lever: {
        targetWeightLbs: 300,
        maxEffortLbs: 100,
        requiredClass: 1,
        requiredMinMA: 3,
        initialFulcrum: 5,
        initialLoad: 2,
        initialEffort: 8,
        initialEffortLbs: 100
      }
    },
    {
      id: "lever_2",
      index: 4,
      discipline: "lever",
      title: "5. Wheelbarrow Lift (2nd Class)",
      goalSummary: "2nd-Class Lever: Lift 400 lbs with max 100 lbs effort",
      tip: "In a 2nd-Class lever, the Load sits between the Fulcrum and Effort. Effort always pulls UP with MA > 1.",
      formulaLabel: "2nd Class: F -- L -- E | MA = d_E / d_L >= 4.0",
      lever: {
        targetWeightLbs: 400,
        maxEffortLbs: 100,
        requiredClass: 2,
        requiredMinMA: 4,
        initialFulcrum: 1,
        initialLoad: 5,
        initialEffort: 9,
        initialEffortLbs: 100
      }
    },
    {
      id: "lever_3",
      index: 5,
      discipline: "lever",
      title: "6. Forge Tongs (3rd Class)",
      goalSummary: "3rd-Class Lever: Move 60 lbs at 3x tip speed (MA <= 0.34)",
      tip: "In a 3rd-Class lever, Effort sits between Fulcrum and Load. You trade force for speed & reach!",
      formulaLabel: "3rd Class: F -- E -- L | Speed Ratio = d_L / d_E >= 3.0",
      lever: {
        targetWeightLbs: 60,
        maxEffortLbs: 180,
        requiredClass: 3,
        requiredMaxMA: 0.35,
        initialFulcrum: 1,
        initialLoad: 9,
        initialEffort: 5,
        initialEffortLbs: 180
      }
    },
    // === DISCIPLINE 3: GEAR TRAINS ===
    {
      id: "gears_1",
      index: 6,
      discipline: "gears",
      title: "7. Triple-Speed Overdrive",
      goalSummary: "Spin Output Shaft at 180 RPM CCW (Input: 36T @ 60 RPM CW)",
      tip: "A 36T driver meshing with a 12T gear triples speed (36/12 = 3x) and reverses direction to CCW.",
      formulaLabel: "RPM_out = RPM_in * (T_in / T_out)",
      gears: {
        inputTeeth: 36,
        inputRpm: 60,
        inputDir: "CW",
        targetRpm: 180,
        targetDir: "CCW",
        availableTeeth: [12, 18, 24, 36],
        driverPeg: { col: 1, row: 1 },
        outputPeg: { col: 2, row: 1 }
      }
    },
    {
      id: "gears_2",
      index: 7,
      discipline: "gears",
      title: "8. Idler Direction Match",
      goalSummary: "Spin Output Shaft at 120 RPM CW (Input: 24T @ 60 RPM CW)",
      tip: "Place an idler gear in the middle column to flip rotation back to CW without changing the overall ratio!",
      formulaLabel: "Odd gear count = Same Direction | 24T -> Idler -> 12T",
      gears: {
        inputTeeth: 24,
        inputRpm: 60,
        inputDir: "CW",
        targetRpm: 120,
        targetDir: "CW",
        availableTeeth: [12, 18, 24, 36],
        driverPeg: { col: 1, row: 1 },
        outputPeg: { col: 3, row: 1 }
      }
    },
    {
      id: "gears_3",
      index: 8,
      discipline: "gears",
      title: "9. Heavy Torque Reduction",
      goalSummary: "Spin Output Shaft at 40 RPM CW (Input: 12T @ 120 RPM CW)",
      tip: "Drive a larger 36T output gear via an idler gear to cut speed to 1/3 while keeping CW direction. Avoid triangular loops!",
      formulaLabel: "120 * (12 / 36) = 40 RPM CW",
      gears: {
        inputTeeth: 12,
        inputRpm: 120,
        inputDir: "CW",
        targetRpm: 40,
        targetDir: "CW",
        availableTeeth: [12, 18, 24, 36],
        driverPeg: { col: 1, row: 1 },
        outputPeg: { col: 3, row: 1 }
      }
    },
    // === DISCIPLINE 4: HYDRAULIC LIFTS ===
    {
      id: "hydraulic_1",
      index: 9,
      discipline: "hydraulic",
      title: "10. Floor Jack Basics",
      goalSummary: "Lift 1,000 lbs with max 100 lbs input force (Max 80 PSI)",
      tip: "Pascal's Law: F2 = F1 * (A2 / A1). Choose an output piston at least 10x larger than the input piston.",
      formulaLabel: "P = F1 / A1 = F2 / A2 | MA = A2 / A1",
      hydraulic: {
        targetWeightLbs: 1e3,
        maxEffortLbs: 100,
        maxSafePsi: 80,
        initialA1: 2,
        initialA2: 8,
        initialF1: 100
      }
    },
    {
      id: "hydraulic_2",
      index: 10,
      discipline: "hydraulic",
      title: "11. Pressure-Capped Press",
      goalSummary: "Lift 2,000 lbs with max 200 lbs force AND <= 50 PSI",
      tip: "If pressure exceeds 50 PSI, enlarge BOTH pistons proportionally so A2/A1 stays 10:1 while F1/A1 drops to 50 PSI!",
      formulaLabel: "200 / 4 in\xB2 = 50 PSI -> 50 * 40 in\xB2 = 2,000 lbs",
      hydraulic: {
        targetWeightLbs: 2e3,
        maxEffortLbs: 200,
        maxSafePsi: 50,
        initialA1: 2,
        initialA2: 20,
        initialF1: 200
      }
    },
    {
      id: "hydraulic_3",
      index: 11,
      discipline: "hydraulic",
      title: "12. Heavy Garage Hoist",
      goalSummary: "Lift 4,000 lbs with max 160 lbs force AND <= 80 PSI",
      tip: "Achieve 25:1 hydraulic force multiplication (A1 = 2 in\xB2, A2 = 50 in\xB2) right at the 80 PSI redline.",
      formulaLabel: "160 / 2 in\xB2 = 80 PSI -> 80 * 50 in\xB2 = 4,000 lbs",
      hydraulic: {
        targetWeightLbs: 4e3,
        maxEffortLbs: 160,
        maxSafePsi: 80,
        initialA1: 4,
        initialA2: 20,
        initialF1: 160
      }
    }
  ];
  var BLUEPRINTS = [
    {
      id: "bp_winch",
      title: "Compound Block & Tackle Winch",
      year: "1948",
      discipline: "pulley",
      unlockCount: 2,
      specs: "6-Sheave Forged Iron Crown | Rated 2.5 Tons",
      formula: "MA = N supporting strands | d_in = N * d_out",
      description: "Twin triple-sheave cast iron blocks rigged with braided hemp cable allow a single shop mechanic to hoist V8 engine blocks smoothly."
    },
    {
      id: "bp_hoist",
      title: "Cantilever Balance Hoist",
      year: "1952",
      discipline: "lever",
      unlockCount: 5,
      specs: "Graduated Steel I-Beam | Adjustable Brass Fulcrum",
      formula: "F_effort * d_effort = F_load * d_load",
      description: "Precision notched fulcrum rail capable of converting between 1st-class pry bars, 2nd-class lifters, and 3rd-class high-speed manipulator arms."
    },
    {
      id: "bp_gearbox",
      title: "Planetary Overdrive Gearbox",
      year: "1957",
      discipline: "gears",
      unlockCount: 8,
      specs: "Hardened 12T\u201336T Spur Train | Zero-Backlash Mesh",
      formula: "RPM_out = RPM_in * (T_driver / T_driven)",
      description: "Interlocking steel spur gears with bronze idler bushings reverse or match output shaft spin while multiplying speed or torque cleanly."
    },
    {
      id: "bp_press",
      title: "Twin-Ram 50-Ton Hydraulic Press",
      year: "1963",
      discipline: "hydraulic",
      unlockCount: 11,
      specs: "Dual Bore Cylinders | 100 PSI Analog Relief Valve",
      formula: "P = F1 / A1 = F2 / A2 | A1 * d1 = A2 * d2",
      description: "Pascal's Law shop press channeling incompressible hydraulic oil from a narrow master ram into a massive forging cylinder."
    }
  ];

  // src/scenes/WorkshopScene.ts
  var import_phaser5 = __toESM(require_phaser_global_shim());

  // src/rigs/GearRig.ts
  var import_phaser = __toESM(require_phaser_global_shim());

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

  // src/systems/audio.ts
  var WorkshopAudio = class {
    manager;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.manager = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.72,
        muteStorageKey: "torque_tackle_mute_v1",
        defaultSfxMinGapMs: 45
      });
    }
    async init() {
      if (this.loaded) return;
      this.loaded = true;
      await this.manager.load({
        bgm: "assets/audio/workshop_bgm.mp3",
        ratchet_click: "assets/audio/ratchet_click.wav",
        gear_clunk: "assets/audio/gear_clunk.wav",
        gear_jam: "assets/audio/gear_jam.wav",
        rope_creak: "assets/audio/rope_creak.wav",
        hydraulic_hiss: "assets/audio/hydraulic_hiss.wav",
        success_chime: "assets/audio/success_chime.wav",
        blueprint_unlock: "assets/audio/blueprint_unlock.wav",
        reset_clank: "assets/audio/reset_clank.wav"
      });
    }
    unlockAndStartBgm() {
      this.manager.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.manager.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 600 });
      }
    }
    play(key, rate = 1, volume = 0.85) {
      this.manager.unlock();
      this.manager.playSfx(key, { rate, volume, jitter: 0.04 });
    }
    toggleMute() {
      this.manager.unlock();
      const muted = this.manager.toggleMute();
      return muted;
    }
    isMuted() {
      return this.manager.isMuted();
    }
  };
  var workshopAudio = new WorkshopAudio();

  // src/rigs/GearRig.ts
  var GearRig = class {
    discipline = "gears";
    isJammed = false;
    scene;
    container;
    gfx;
    fxGfx;
    config;
    cols = 5;
    rows = 3;
    selectedTeeth = 12;
    gears = /* @__PURE__ */ new Map();
    pegZones = [];
    outputLabel;
    driverLabel;
    running = false;
    jamPoint = null;
    jamReason = "";
    jamShakeTimer = 0;
    smokePuffs = [];
    width = 1280;
    height = 720;
    onUiRefresh;
    constructor(scene) {
      this.scene = scene;
      this.container = scene.add.container(0, 0).setDepth(20);
      this.gfx = scene.add.graphics();
      this.fxGfx = scene.add.graphics().setDepth(30);
      this.container.add([this.gfx, this.fxGfx]);
    }
    key(col, row) {
      return `${col},${row}`;
    }
    mount(challenge, width, height) {
      this.config = challenge.gears;
      this.selectedTeeth = this.config.availableTeeth[0] ?? 12;
      this.running = false;
      this.isJammed = false;
      this.jamPoint = null;
      this.jamReason = "";
      this.jamShakeTimer = 0;
      this.smokePuffs = [];
      this.width = width;
      this.height = height;
      this.driverLabel = this.scene.add.text(0, 0, `INPUT
${this.config.inputRpm} RPM ${this.config.inputDir}`, {
        fontFamily: "Space Mono, monospace",
        fontSize: "12px",
        color: "#f2c975",
        align: "center",
        backgroundColor: "rgba(15, 25, 36, 0.9)",
        padding: { x: 6, y: 3 }
      }).setOrigin(0.5, 0.5);
      this.outputLabel = this.scene.add.text(0, 0, `TARGET OUTPUT
${this.config.targetRpm} RPM ${this.config.targetDir}`, {
        fontFamily: "Space Mono, monospace",
        fontSize: "12px",
        color: "#34d399",
        align: "center",
        backgroundColor: "rgba(12, 34, 28, 0.9)",
        padding: { x: 6, y: 3 }
      }).setOrigin(0.5, 0.5);
      this.container.add([this.driverLabel, this.outputLabel]);
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const zone = this.scene.add.zone(0, 0, 74, 74).setInteractive({ useHandCursor: true });
          zone.on("pointerdown", () => this.handlePegClick(c, r));
          this.pegZones.push({ col: c, row: r, zone });
          this.container.add(zone);
        }
      }
      this.placeGear(this.config.driverPeg.col, this.config.driverPeg.row, this.config.inputTeeth, true);
      if (this.config.presetGears) {
        for (const pg of this.config.presetGears) {
          this.placeGear(pg.col, pg.row, pg.teeth, false);
        }
      }
      this.solveTrain();
      this.layoutAndDraw();
    }
    getGridMetrics() {
      const w = this.width;
      const h = this.height;
      const scale = import_phaser.default.Math.Clamp(Math.min(w / 1180, h / 660), 0.56, 1.02);
      const cell = 94 * scale;
      const originX = w * 0.44 - (this.cols - 1) * cell / 2;
      const originY = h * 0.51 - (this.rows - 1) * cell / 2;
      return { scale, cell, originX, originY };
    }
    pegToWorld(col, row) {
      const { cell, originX, originY } = this.getGridMetrics();
      return {
        x: originX + col * cell,
        y: originY + row * cell
      };
    }
    gearRadius(teeth, scale) {
      return (19 + teeth * 1.22) * scale;
    }
    placeGear(col, row, teeth, fixed) {
      const k = this.key(col, row);
      const existing = this.gears.get(k);
      if (existing) {
        existing.sprite.destroy();
        existing.label.destroy();
        this.gears.delete(k);
      }
      const sprite = this.scene.add.image(0, 0, "gear_steel").setOrigin(0.5, 0.5);
      if (fixed) {
        sprite.setTint(15911285);
      } else if (col === this.config.outputPeg.col && row === this.config.outputPeg.row) {
        sprite.setTint(9696720);
      }
      const label = this.scene.add.text(0, 0, `${teeth}T`, {
        fontFamily: "Space Mono, monospace",
        fontSize: "12px",
        color: "#ffffff",
        stroke: "#0b121c",
        strokeThickness: 4
      }).setOrigin(0.5, 0.5);
      this.container.add([sprite, label]);
      this.container.bringToTop(this.fxGfx);
      this.gears.set(k, {
        col,
        row,
        teeth,
        fixed,
        sprite,
        label,
        rpm: 0,
        dir: null,
        angle: 0
      });
    }
    handlePegClick(col, row) {
      const k = this.key(col, row);
      const existing = this.gears.get(k);
      if (existing?.fixed) {
        workshopAudio.play("ratchet_click", 0.8, 0.5);
        return;
      }
      if (this.isJammed) {
        if (existing) {
          existing.sprite.destroy();
          existing.label.destroy();
          this.gears.delete(k);
          this.isJammed = false;
          this.running = false;
          this.jamPoint = null;
          workshopAudio.play("reset_clank", 1.05);
          this.solveTrain();
          this.layoutAndDraw();
          this.onUiRefresh?.();
        }
        return;
      }
      this.running = false;
      if (existing && existing.teeth === this.selectedTeeth) {
        existing.sprite.destroy();
        existing.label.destroy();
        this.gears.delete(k);
        workshopAudio.play("ratchet_click", 0.85);
      } else {
        this.placeGear(col, row, this.selectedTeeth, false);
        workshopAudio.play("gear_clunk", 0.95 + (36 - this.selectedTeeth) * 0.01);
      }
      this.solveTrain();
      this.layoutAndDraw();
      this.onUiRefresh?.();
    }
    /**
     * Computes gear meshing, RPM propagation, and detects tooth lock-up jams:
     * - Adjacent orthogonal gears (Manhattan dist 1) mesh if T1 + T2 is in [30, 60].
     * - If T1 + T2 > 60 (e.g. 36T next to 36T), teeth collide & lock up!
     * - If a gear receives conflicting rotation directions (odd cycle lock-up), teeth jam!
     */
    solveTrain() {
      for (const g of this.gears.values()) {
        g.rpm = 0;
        g.dir = null;
      }
      const driverKey = this.key(this.config.driverPeg.col, this.config.driverPeg.row);
      const driver = this.gears.get(driverKey);
      if (!driver) return { jammed: false, reason: "", jamWorld: null };
      driver.rpm = this.config.inputRpm;
      driver.dir = this.config.inputDir;
      const queue = [driver];
      const visited = /* @__PURE__ */ new Set([driverKey]);
      let jammed = false;
      let reason = "";
      let jamWorld = null;
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1]
      ];
      while (queue.length > 0 && !jammed) {
        const cur = queue.shift();
        for (const [dc, dr] of dirs) {
          const nk = this.key(cur.col + dc, cur.row + dr);
          const nb = this.gears.get(nk);
          if (!nb) continue;
          const isDiag = dc !== 0 && dr !== 0;
          const toothSum = cur.teeth + nb.teeth;
          if (isDiag) {
            if (toothSum < 54) continue;
          } else {
            if (toothSum < 30) continue;
            if (toothSum > 60) {
              jammed = true;
              reason = `Teeth over-meshed (${cur.teeth}T + ${nb.teeth}T collide)! Manual reset required.`;
              const p1 = this.pegToWorld(cur.col, cur.row);
              const p2 = this.pegToWorld(nb.col, nb.row);
              jamWorld = { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
              break;
            }
          }
          const nextDir = cur.dir === "CW" ? "CCW" : "CW";
          const nextRpm = cur.rpm * cur.teeth / nb.teeth;
          if (nb.dir !== null) {
            if (nb.dir !== nextDir || Math.abs(nb.rpm - nextRpm) > 0.5) {
              jammed = true;
              reason = "Gear loop lock-up! Conflicting tooth rotation jammed the train.";
              const p1 = this.pegToWorld(cur.col, cur.row);
              const p2 = this.pegToWorld(nb.col, nb.row);
              jamWorld = { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
              break;
            }
          } else {
            nb.dir = nextDir;
            nb.rpm = nextRpm;
            if (!visited.has(nk)) {
              visited.add(nk);
              queue.push(nb);
            }
          }
        }
      }
      return { jammed, reason, jamWorld };
    }
    spawnJamSmoke(x, y) {
      for (let i = 0; i < 18; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * 85;
        this.smokePuffs.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 28,
          r: 7 + Math.random() * 11,
          alpha: 0.92,
          isSpark: false
        });
      }
      for (let i = 0; i < 14; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 140;
        this.smokePuffs.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          r: 2.5 + Math.random() * 2,
          alpha: 1,
          isSpark: true
        });
      }
    }
    resize(width, height) {
      this.width = width;
      this.height = height;
      this.layoutAndDraw();
    }
    update(dt) {
      if (this.jamShakeTimer > 0) {
        this.jamShakeTimer = Math.max(0, this.jamShakeTimer - dt);
      }
      for (const g of this.gears.values()) {
        if (this.running && !this.isJammed && g.rpm > 0 && g.dir) {
          const radPerSec = g.rpm / 60 * Math.PI * 1.4;
          g.angle += (g.dir === "CW" ? 1 : -1) * radPerSec * dt;
          g.sprite.setRotation(g.angle);
        } else if (this.isJammed && this.jamShakeTimer > 0) {
          const shudder = Math.sin(this.jamShakeTimer * 85) * 0.09;
          g.sprite.setRotation(g.angle + shudder);
        }
      }
      if (this.smokePuffs.length > 0) {
        this.fxGfx.clear();
        for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
          const p = this.smokePuffs[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.95;
          p.vy = p.isSpark ? p.vy + 220 * dt : p.vy - 18 * dt;
          p.r += p.isSpark ? 0 : 12 * dt;
          p.alpha -= (p.isSpark ? 1.8 : 0.85) * dt;
          if (p.alpha <= 0.02) {
            this.smokePuffs.splice(i, 1);
            continue;
          }
          if (p.isSpark) {
            this.fxGfx.fillStyle(16498468, p.alpha);
            this.fxGfx.fillCircle(p.x, p.y, p.r);
          } else {
            this.fxGfx.fillStyle(9741240, p.alpha * 0.72);
            this.fxGfx.fillCircle(p.x, p.y, p.r);
          }
        }
        if (this.isJammed && this.jamPoint) {
          this.fxGfx.lineStyle(3, 16281969, 0.9);
          this.fxGfx.strokeCircle(this.jamPoint.x, this.jamPoint.y, 18);
        }
      } else if (this.isJammed && this.jamPoint) {
        this.fxGfx.clear();
        this.fxGfx.lineStyle(3, 16281969, 0.85);
        this.fxGfx.strokeCircle(this.jamPoint.x, this.jamPoint.y, 18);
      } else {
        this.fxGfx.clear();
      }
    }
    layoutAndDraw() {
      const g = this.gfx;
      g.clear();
      const { scale, cell, originX, originY } = this.getGridMetrics();
      const boardW = (this.cols - 1) * cell + 140 * scale;
      const boardH = (this.rows - 1) * cell + 130 * scale;
      const boardX = originX - 70 * scale;
      const boardY = originY - 65 * scale;
      g.fillStyle(1057333, 0.88);
      g.fillRoundedRect(boardX, boardY, boardW, boardH, 10);
      g.lineStyle(2, 3718648, 0.45);
      g.strokeRoundedRect(boardX, boardY, boardW, boardH, 10);
      g.lineStyle(1, 3718648, 0.14);
      for (let c = 0; c < this.cols; c++) {
        const x = originX + c * cell;
        g.lineBetween(x, boardY + 8, x, boardY + boardH - 8);
      }
      for (let r = 0; r < this.rows; r++) {
        const y = originY + r * cell;
        g.lineBetween(boardX + 8, y, boardX + boardW - 8, y);
      }
      for (const pz of this.pegZones) {
        const pt = this.pegToWorld(pz.col, pz.row);
        pz.zone.setPosition(pt.x, pt.y).setSize(cell * 0.82, cell * 0.82);
        const isDriver = pz.col === this.config.driverPeg.col && pz.row === this.config.driverPeg.row;
        const isOutput = pz.col === this.config.outputPeg.col && pz.row === this.config.outputPeg.row;
        if (isOutput) {
          g.lineStyle(2.5, 3462041, 0.9);
          g.strokeCircle(pt.x, pt.y, 26 * scale);
        }
        if (isDriver) {
          g.lineStyle(2.5, 15911285, 0.9);
          g.strokeCircle(pt.x, pt.y, 26 * scale);
        }
        g.fillStyle(4674921, 1);
        g.fillCircle(pt.x, pt.y, 7 * scale);
        g.lineStyle(1.5, 13358561, 0.8);
        g.strokeCircle(pt.x, pt.y, 7 * scale);
      }
      for (const gear of this.gears.values()) {
        const pt = this.pegToWorld(gear.col, gear.row);
        const rad = this.gearRadius(gear.teeth, scale);
        gear.sprite.setPosition(pt.x, pt.y).setDisplaySize(rad * 2, rad * 2).setRotation(gear.angle);
        const dirStr = gear.dir ? ` ${gear.dir}` : "";
        gear.label.setPosition(pt.x, pt.y).setText(`${gear.teeth}T${dirStr}`);
      }
      const dPt = this.pegToWorld(this.config.driverPeg.col, this.config.driverPeg.row);
      const oPt = this.pegToWorld(this.config.outputPeg.col, this.config.outputPeg.row);
      this.driverLabel.setPosition(dPt.x, boardY - 22 * scale);
      this.outputLabel.setPosition(oPt.x, boardY - 22 * scale);
    }
    getTelemetry() {
      const outGear = this.gears.get(this.key(this.config.outputPeg.col, this.config.outputPeg.row));
      const rpmOk = outGear && Math.abs(outGear.rpm - this.config.targetRpm) < 0.6;
      const dirOk = outGear && outGear.dir === this.config.targetDir;
      return {
        label1: "Output Shaft Speed",
        val1: this.isJammed ? "JAMMED!" : outGear && outGear.rpm > 0 ? `${Math.round(outGear.rpm)} RPM ${outGear.dir}` : "0 RPM (Idle)",
        tone1: this.isJammed ? "warn" : rpmOk && dirOk ? "good" : "normal",
        label2: "Target Spec",
        val2: `${this.config.targetRpm} RPM ${this.config.targetDir}`,
        tone2: "normal",
        label3: "Train Status",
        val3: this.isJammed ? "LOCKED \u2014 RESET" : outGear && outGear.rpm > 0 ? "MESHED" : "UNLINKED",
        tone3: this.isJammed ? "warn" : outGear && outGear.rpm > 0 ? "good" : "normal",
        formula: `RPM_out = ${this.config.inputRpm} x (${this.config.inputTeeth}T / T_out)`
      };
    }
    buildControls(container, onChange) {
      this.onUiRefresh = onChange;
      container.innerHTML = "";
      const tray = document.createElement("div");
      tray.className = "ctrl-group";
      tray.innerHTML = `<span class="ctrl-label">Gear Size</span>`;
      for (const teeth of this.config.availableTeeth) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `btn-steel ${this.selectedTeeth === teeth ? "active" : ""}`;
        btn.textContent = `${teeth}T`;
        btn.addEventListener("click", () => {
          this.selectedTeeth = teeth;
          workshopAudio.play("ratchet_click", 1, 0.65);
          tray.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
        });
        tray.appendChild(btn);
      }
      const hint = document.createElement("span");
      hint.className = "ctrl-label";
      hint.style.marginLeft = "4px";
      hint.textContent = "Tap any peg to place/remove";
      container.appendChild(tray);
      container.appendChild(hint);
    }
    test() {
      const res = this.solveTrain();
      if (res.jammed) {
        this.isJammed = true;
        this.running = false;
        this.jamPoint = res.jamWorld;
        this.jamReason = res.reason;
        this.jamShakeTimer = 0.65;
        if (this.jamPoint) {
          this.spawnJamSmoke(this.jamPoint.x, this.jamPoint.y);
        }
        workshopAudio.play("gear_jam", 1, 0.95);
        this.layoutAndDraw();
        return {
          passed: false,
          jammed: true,
          headline: "GEAR JAM! TEETH LOCKED!",
          detail: this.jamReason
        };
      }
      this.isJammed = false;
      this.running = true;
      this.layoutAndDraw();
      const outGear = this.gears.get(this.key(this.config.outputPeg.col, this.config.outputPeg.row));
      if (!outGear || outGear.rpm <= 0) {
        workshopAudio.play("ratchet_click", 0.8);
        return {
          passed: false,
          headline: "Output Shaft Disconnected",
          detail: "Mesh a continuous train of steel gears from the brass Input Gear to the green Output Shaft."
        };
      }
      const rpmOk = Math.abs(outGear.rpm - this.config.targetRpm) < 0.6;
      const dirOk = outGear.dir === this.config.targetDir;
      if (!rpmOk || !dirOk) {
        workshopAudio.play("gear_clunk", 0.95);
        return {
          passed: false,
          headline: `Output Running at ${Math.round(outGear.rpm)} RPM ${outGear.dir}`,
          detail: `Target is ${this.config.targetRpm} RPM ${this.config.targetDir}. Check gear tooth ratio and idler count!`
        };
      }
      workshopAudio.play("gear_clunk", 1.2);
      return {
        passed: true,
        headline: `Gear Train Certified! (${Math.round(outGear.rpm)} RPM ${outGear.dir})`,
        detail: `Clean tooth mesh achieved exact ${this.config.targetRpm} RPM ${this.config.targetDir} output with zero backlash.`
      };
    }
    reset() {
      for (const [k, gear] of Array.from(this.gears.entries())) {
        if (!gear.fixed) {
          gear.sprite.destroy();
          gear.label.destroy();
          this.gears.delete(k);
        }
      }
      this.isJammed = false;
      this.running = false;
      this.jamPoint = null;
      this.jamReason = "";
      this.smokePuffs = [];
      this.fxGfx.clear();
      workshopAudio.play("reset_clank");
      this.solveTrain();
      this.layoutAndDraw();
      this.onUiRefresh?.();
    }
    destroy() {
      this.container.destroy(true);
    }
  };

  // src/rigs/HydraulicRig.ts
  var import_phaser2 = __toESM(require_phaser_global_shim());
  var A1_OPTIONS = [1, 2, 4, 5, 10];
  var A2_OPTIONS = [4, 8, 10, 20, 40, 50];
  var HydraulicRig = class {
    discipline = "hydraulic";
    isJammed = false;
    scene;
    container;
    gfx;
    config;
    a1 = 2;
    a2 = 10;
    f1 = 100;
    gaugeLeft;
    gaugeRight;
    weightSprite;
    weightText;
    leftPsiText;
    rightPsiText;
    targetLineText;
    pressureAnim = 0;
    // 0..1
    targetPressureAnim = 0;
    liftProgress = 0;
    targetLiftProgress = 0;
    flowPhase = 0;
    overpressureTimer = 0;
    width = 1280;
    height = 720;
    onUiRefresh;
    constructor(scene) {
      this.scene = scene;
      this.container = scene.add.container(0, 0).setDepth(20);
      this.gfx = scene.add.graphics();
      this.container.add(this.gfx);
    }
    mount(challenge, width, height) {
      this.config = challenge.hydraulic;
      this.a1 = this.config.initialA1;
      this.a2 = this.config.initialA2;
      this.f1 = this.config.initialF1;
      this.pressureAnim = 0;
      this.targetPressureAnim = 0;
      this.liftProgress = 0;
      this.targetLiftProgress = 0;
      this.overpressureTimer = 0;
      this.width = width;
      this.height = height;
      this.gaugeLeft = this.scene.add.image(0, 0, "pressure_gauge").setOrigin(0.5, 0.5);
      this.gaugeRight = this.scene.add.image(0, 0, "pressure_gauge").setOrigin(0.5, 0.5);
      this.weightSprite = this.scene.add.image(0, 0, "weight_crate").setOrigin(0.5, 0.85);
      this.weightText = this.scene.add.text(0, 0, `${this.config.targetWeightLbs} LBS`, {
        fontFamily: "Space Mono, monospace",
        fontSize: "14px",
        color: "#f2c975",
        stroke: "#0c131c",
        strokeThickness: 4
      }).setOrigin(0.5, 0.5);
      this.leftPsiText = this.scene.add.text(0, 0, "0 PSI", {
        fontFamily: "Space Mono, monospace",
        fontSize: "12px",
        color: "#f2c975",
        backgroundColor: "rgba(14, 24, 36, 0.9)",
        padding: { x: 6, y: 2 }
      }).setOrigin(0.5, 0.5);
      this.rightPsiText = this.scene.add.text(0, 0, "0 PSI", {
        fontFamily: "Space Mono, monospace",
        fontSize: "12px",
        color: "#f2c975",
        backgroundColor: "rgba(14, 24, 36, 0.9)",
        padding: { x: 6, y: 2 }
      }).setOrigin(0.5, 0.5);
      this.targetLineText = this.scene.add.text(0, 0, "TARGET LIFT", {
        fontFamily: "Space Mono, monospace",
        fontSize: "11px",
        color: "#34d399",
        backgroundColor: "rgba(10, 24, 32, 0.85)",
        padding: { x: 5, y: 2 }
      }).setOrigin(0, 0.5);
      this.container.add([
        this.gaugeLeft,
        this.gaugeRight,
        this.weightSprite,
        this.weightText,
        this.leftPsiText,
        this.rightPsiText,
        this.targetLineText
      ]);
      this.redraw();
    }
    getMetrics() {
      const psi = this.f1 / this.a1;
      const ma = this.a2 / this.a1;
      const f2 = this.f1 * ma;
      return { psi, ma, f2 };
    }
    resize(width, height) {
      this.width = width;
      this.height = height;
      this.redraw();
    }
    update(dt) {
      let dirty = false;
      if (Math.abs(this.targetPressureAnim - this.pressureAnim) > 2e-3) {
        this.pressureAnim += (this.targetPressureAnim - this.pressureAnim) * Math.min(1, dt * 5.2);
        dirty = true;
      }
      if (Math.abs(this.targetLiftProgress - this.liftProgress) > 2e-3) {
        this.liftProgress += (this.targetLiftProgress - this.liftProgress) * Math.min(1, dt * 4);
        dirty = true;
      }
      if (this.pressureAnim > 0.05) {
        this.flowPhase = (this.flowPhase + dt * (55 + this.pressureAnim * 90)) % 32;
        dirty = true;
      }
      if (this.overpressureTimer > 0) {
        this.overpressureTimer = Math.max(0, this.overpressureTimer - dt);
        dirty = true;
      }
      if (dirty) this.redraw();
    }
    redraw() {
      const g = this.gfx;
      g.clear();
      const w = this.width;
      const h = this.height;
      const scale = import_phaser2.default.Math.Clamp(Math.min(w / 1180, h / 660), 0.56, 1.02);
      const benchY = h - Math.max(96, h * 0.16);
      const centerX = w * 0.45;
      const leftX = centerX - 155 * scale;
      const rightX = centerX + 135 * scale;
      const pipeY = benchY - 26 * scale;
      const cylH = 165 * scale;
      const cylTopY = pipeY - cylH;
      const leftW = import_phaser2.default.Math.Clamp(34 + Math.sqrt(this.a1) * 14, 42, 86) * scale;
      const rightW = import_phaser2.default.Math.Clamp(52 + Math.sqrt(this.a2) * 14, 68, 146) * scale;
      const { psi } = this.getMetrics();
      const livePsi = psi * this.pressureAnim;
      const isOver = livePsi > this.config.maxSafePsi + 0.1;
      const strokeDown = this.pressureAnim * 56 * scale;
      const leftPistonY = cylTopY + 24 * scale + strokeDown;
      const rightLiftPx = this.liftProgress * 76 * scale;
      const rightPistonY = cylTopY + 90 * scale - rightLiftPx;
      const targetY = cylTopY + 14 * scale - 40 * scale;
      g.lineStyle(2, 3462041, 0.8);
      for (let x = rightX - rightW * 0.85; x < rightX + rightW * 0.85; x += 12) {
        g.lineBetween(x, targetY, x + 7, targetY);
      }
      this.targetLineText.setPosition(rightX + rightW * 0.65, targetY);
      const fluidColor = isOver ? 16281969 : 3718648;
      g.fillStyle(fluidColor, 0.52);
      g.fillRect(leftX - leftW / 2 + 5, leftPistonY, leftW - 10, pipeY - leftPistonY + 10);
      g.fillRect(rightX - rightW / 2 + 5, rightPistonY, rightW - 10, pipeY - rightPistonY + 10);
      g.fillRect(leftX, pipeY - 12 * scale, rightX - leftX, 24 * scale);
      g.fillStyle(14742270, 0.88);
      for (let fx = leftX + this.flowPhase; fx < rightX - 8; fx += 32) {
        g.fillTriangle(fx + 6, pipeY, fx - 4, pipeY - 4, fx - 4, pipeY + 4);
      }
      g.lineStyle(5, 9741240, 1);
      g.strokeRect(leftX - leftW / 2, cylTopY, leftW, cylH + 14 * scale);
      g.strokeRect(rightX - rightW / 2, cylTopY, rightW, cylH + 14 * scale);
      g.lineStyle(4, 6583435, 1);
      g.lineBetween(leftX + leftW / 2, pipeY - 13 * scale, rightX - rightW / 2, pipeY - 13 * scale);
      g.lineBetween(leftX + leftW / 2, pipeY + 13 * scale, rightX - rightW / 2, pipeY + 13 * scale);
      g.fillStyle(13935180, 1);
      g.fillRoundedRect(leftX - leftW / 2 + 4, leftPistonY - 12 * scale, leftW - 8, 14 * scale, 3);
      g.fillStyle(13358561, 1);
      g.fillRect(leftX - 6 * scale, leftPistonY - 64 * scale, 12 * scale, 54 * scale);
      g.fillStyle(13935180, 1);
      g.fillRoundedRect(leftX - 28 * scale, leftPistonY - 74 * scale, 56 * scale, 12 * scale, 4);
      g.fillStyle(13935180, 1);
      g.fillRoundedRect(rightX - rightW / 2 + 4, rightPistonY - 14 * scale, rightW - 8, 16 * scale, 3);
      g.fillStyle(13358561, 1);
      g.fillRect(rightX - 10 * scale, rightPistonY - 56 * scale, 20 * scale, 44 * scale);
      g.fillStyle(4674921, 1);
      g.fillRoundedRect(rightX - rightW * 0.56, rightPistonY - 64 * scale, rightW * 1.12, 12 * scale, 3);
      this.weightSprite.setPosition(rightX, rightPistonY - 62 * scale).setScale(0.38 * scale);
      this.weightText.setPosition(rightX, rightPistonY - 86 * scale);
      const gaugeScale = 0.34 * scale;
      const gaugeY = cylTopY - 68 * scale;
      const gaugeLX = leftX - 40 * scale;
      const gaugeRX = centerX - 10 * scale;
      this.gaugeLeft.setPosition(gaugeLX, gaugeY).setScale(gaugeScale);
      this.gaugeRight.setPosition(gaugeRX, gaugeY).setScale(gaugeScale);
      g.lineStyle(3, 13935180, 0.9);
      g.lineBetween(gaugeLX, gaugeY + 42 * scale, gaugeLX, pipeY);
      g.lineBetween(gaugeLX, pipeY, leftX - leftW / 2, pipeY);
      g.lineBetween(gaugeRX, gaugeY + 42 * scale, gaugeRX, pipeY - 13 * scale);
      const maxDialPsi = Math.max(100, this.config.maxSafePsi * 1.4);
      const jitter = this.overpressureTimer > 0 ? Math.sin(this.overpressureTimer * 70) * 0.08 : 0;
      const normPsi = import_phaser2.default.Math.Clamp(livePsi / maxDialPsi, 0, 1.08);
      const needleAngle = import_phaser2.default.Math.DegToRad(-135 + normPsi * 270) + jitter;
      for (const gx of [gaugeLX, gaugeRX]) {
        const nLen = 28 * scale;
        const nx = gx + Math.sin(needleAngle) * nLen;
        const ny = gaugeY - Math.cos(needleAngle) * nLen;
        g.lineStyle(3, isOver ? 15680580 : 1976635, 1);
        g.lineBetween(gx, gaugeY, nx, ny);
        g.fillStyle(13935180, 1);
        g.fillCircle(gx, gaugeY, 4.5 * scale);
      }
      if (this.overpressureTimer > 0) {
        g.fillStyle(14870768, Math.min(0.8, this.overpressureTimer));
        g.fillCircle(gaugeRX + 22 * scale, pipeY - 26 * scale, 12 * scale);
        g.fillCircle(gaugeRX + 34 * scale, pipeY - 38 * scale, 16 * scale);
      }
      const psiStr = `${Math.round(livePsi)} PSI`;
      this.leftPsiText.setPosition(gaugeLX, gaugeY + 52 * scale).setText(`P1: ${psiStr}`);
      this.rightPsiText.setPosition(gaugeRX, gaugeY + 52 * scale).setText(`P2: ${psiStr}`);
    }
    getTelemetry() {
      const { psi, ma, f2 } = this.getMetrics();
      const psiOk = psi <= this.config.maxSafePsi + 0.05;
      const liftOk = f2 >= this.config.targetWeightLbs - 0.5;
      const effortOk = this.f1 <= this.config.maxEffortLbs;
      return {
        label1: "System Pressure (P)",
        val1: `${psi.toFixed(1)} / ${this.config.maxSafePsi} PSI`,
        tone1: psiOk ? "good" : "warn",
        label2: "Output Lift (F2)",
        val2: `${Math.round(f2)} / ${this.config.targetWeightLbs} lbs`,
        tone2: liftOk ? "good" : "warn",
        label3: "Hydraulic Ratio (A2/A1)",
        val3: `${ma.toFixed(1)} : 1`,
        tone3: effortOk && liftOk && psiOk ? "good" : "normal",
        formula: `${this.f1} / ${this.a1} in\xB2 = ${psi.toFixed(1)} PSI -> F2 = ${Math.round(f2)} lbs`
      };
    }
    buildControls(container, onChange) {
      this.onUiRefresh = onChange;
      container.innerHTML = "";
      const a1Group = document.createElement("div");
      a1Group.className = "ctrl-group";
      a1Group.innerHTML = `
      <span class="ctrl-label">Input A1</span>
      <button class="btn-steel step-btn" data-act="a1-m" type="button">-</button>
      <span class="ctrl-readout" data-val="a1">${this.a1} in\xB2</span>
      <button class="btn-steel step-btn" data-act="a1-p" type="button">+</button>
    `;
      const a2Group = document.createElement("div");
      a2Group.className = "ctrl-group";
      a2Group.innerHTML = `
      <span class="ctrl-label">Output A2</span>
      <button class="btn-steel step-btn" data-act="a2-m" type="button">-</button>
      <span class="ctrl-readout" data-val="a2">${this.a2} in\xB2</span>
      <button class="btn-steel step-btn" data-act="a2-p" type="button">+</button>
    `;
      const f1Group = document.createElement("div");
      f1Group.className = "ctrl-group";
      f1Group.innerHTML = `
      <span class="ctrl-label">Input F1</span>
      <button class="btn-steel step-btn" data-act="f1-m" type="button">-</button>
      <span class="ctrl-readout" data-val="f1">${this.f1} lb</span>
      <button class="btn-steel step-btn" data-act="f1-p" type="button">+</button>
    `;
      container.appendChild(a1Group);
      container.appendChild(a2Group);
      container.appendChild(f1Group);
      const sync = () => {
        const e1 = container.querySelector('[data-val="a1"]');
        const e2 = container.querySelector('[data-val="a2"]');
        const ef = container.querySelector('[data-val="f1"]');
        if (e1) e1.textContent = `${this.a1} in\xB2`;
        if (e2) e2.textContent = `${this.a2} in\xB2`;
        if (ef) ef.textContent = `${this.f1} lb`;
      };
      const stepOption = (arr, cur, dir) => {
        const idx = arr.indexOf(cur);
        const nextIdx = Math.max(0, Math.min(arr.length - 1, (idx === -1 ? 0 : idx) + dir));
        return arr[nextIdx];
      };
      const onAdjust = () => {
        this.targetPressureAnim = 0;
        this.targetLiftProgress = 0;
        workshopAudio.play("ratchet_click", 1.05, 0.65);
        sync();
        this.redraw();
        onChange();
      };
      container.querySelector('[data-act="a1-m"]')?.addEventListener("click", () => {
        this.a1 = stepOption(A1_OPTIONS, this.a1, -1);
        onAdjust();
      });
      container.querySelector('[data-act="a1-p"]')?.addEventListener("click", () => {
        this.a1 = stepOption(A1_OPTIONS, this.a1, 1);
        onAdjust();
      });
      container.querySelector('[data-act="a2-m"]')?.addEventListener("click", () => {
        this.a2 = stepOption(A2_OPTIONS, this.a2, -1);
        onAdjust();
      });
      container.querySelector('[data-act="a2-p"]')?.addEventListener("click", () => {
        this.a2 = stepOption(A2_OPTIONS, this.a2, 1);
        onAdjust();
      });
      container.querySelector('[data-act="f1-m"]')?.addEventListener("click", () => {
        this.f1 = Math.max(20, this.f1 - 20);
        onAdjust();
      });
      container.querySelector('[data-act="f1-p"]')?.addEventListener("click", () => {
        this.f1 = Math.min(300, this.f1 + 20);
        onAdjust();
      });
      this.onUiRefresh = () => {
        sync();
        onChange();
      };
    }
    test() {
      const { psi, ma, f2 } = this.getMetrics();
      this.targetPressureAnim = 1;
      workshopAudio.play("hydraulic_hiss", 1, 0.85);
      if (this.f1 > this.config.maxEffortLbs) {
        this.targetLiftProgress = 0.25;
        return {
          passed: false,
          headline: "Input Force Too High",
          detail: `Input force (${this.f1} lbs) exceeds the ${this.config.maxEffortLbs} lbs limit. Increase A2/A1 ratio instead!`
        };
      }
      if (psi > this.config.maxSafePsi + 0.05) {
        this.targetLiftProgress = 0.35;
        this.overpressureTimer = 1;
        return {
          passed: false,
          headline: `Overpressure! (${psi.toFixed(1)} PSI > ${this.config.maxSafePsi} PSI)`,
          detail: "Relief valve triggered! Enlarge A1 (and A2 proportionally) to lower PSI while keeping your lift force."
        };
      }
      if (f2 < this.config.targetWeightLbs - 0.5) {
        this.targetLiftProgress = Math.min(0.45, f2 / this.config.targetWeightLbs * 0.5);
        return {
          passed: false,
          headline: "Insufficient Lift Force",
          detail: `Output piston produces ${Math.round(f2)} lbs, short of the ${this.config.targetWeightLbs} lbs load.`
        };
      }
      this.targetLiftProgress = 1;
      return {
        passed: true,
        headline: `Hydraulic Lift Certified! (${ma.toFixed(1)}:1 MA)`,
        detail: `${psi.toFixed(1)} PSI across A2 = ${this.a2} in\xB2 delivered ${Math.round(f2)} lbs of clean lift within safe pressure limits.`
      };
    }
    reset() {
      this.a1 = this.config.initialA1;
      this.a2 = this.config.initialA2;
      this.f1 = this.config.initialF1;
      this.pressureAnim = 0;
      this.targetPressureAnim = 0;
      this.liftProgress = 0;
      this.targetLiftProgress = 0;
      this.overpressureTimer = 0;
      workshopAudio.play("reset_clank");
      this.redraw();
      this.onUiRefresh?.();
    }
    destroy() {
      this.container.destroy(true);
    }
  };

  // src/rigs/LeverRig.ts
  var import_phaser3 = __toESM(require_phaser_global_shim());
  var LeverRig = class {
    discipline = "lever";
    isJammed = false;
    scene;
    container;
    gfx;
    config;
    fulcrumPos = 5;
    // 1..9
    loadPos = 2;
    // 1..9
    effortPos = 8;
    // 1..9
    effortLbs = 100;
    activeHandle = "fulcrum";
    fulcrumSprite;
    weightSprite;
    classBadgeText;
    armInfoText;
    weightLabel;
    notchHitZones = [];
    beamAngle = 0;
    targetAngle = 0;
    width = 1280;
    height = 720;
    onUiRefresh;
    constructor(scene) {
      this.scene = scene;
      this.container = scene.add.container(0, 0).setDepth(20);
      this.gfx = scene.add.graphics();
      this.container.add(this.gfx);
    }
    mount(challenge, width, height) {
      this.config = challenge.lever;
      this.fulcrumPos = this.config.initialFulcrum;
      this.loadPos = this.config.initialLoad;
      this.effortPos = this.config.initialEffort;
      this.effortLbs = this.config.initialEffortLbs;
      this.activeHandle = "fulcrum";
      this.beamAngle = 0;
      this.targetAngle = 0;
      this.width = width;
      this.height = height;
      this.fulcrumSprite = this.scene.add.image(0, 0, "fulcrum_wedge").setOrigin(0.5, 0.9);
      this.weightSprite = this.scene.add.image(0, 0, "weight_crate").setOrigin(0.5, 0.85);
      this.classBadgeText = this.scene.add.text(0, 0, "", {
        fontFamily: "Space Mono, monospace",
        fontSize: "14px",
        color: "#f2c975",
        backgroundColor: "rgba(16, 26, 38, 0.92)",
        padding: { x: 10, y: 5 }
      }).setOrigin(0.5, 0.5);
      this.armInfoText = this.scene.add.text(0, 0, "", {
        fontFamily: "Space Mono, monospace",
        fontSize: "12px",
        color: "#bae6fd",
        backgroundColor: "rgba(12, 22, 34, 0.88)",
        padding: { x: 8, y: 4 }
      }).setOrigin(0.5, 0.5);
      this.weightLabel = this.scene.add.text(0, 0, `${this.config.targetWeightLbs} LBS`, {
        fontFamily: "Space Mono, monospace",
        fontSize: "13px",
        color: "#f2c975",
        stroke: "#0c131c",
        strokeThickness: 4
      }).setOrigin(0.5, 0.5);
      this.container.add([
        this.fulcrumSprite,
        this.weightSprite,
        this.weightLabel,
        this.classBadgeText,
        this.armInfoText
      ]);
      for (let notch = 1; notch <= 9; notch++) {
        const zone = this.scene.add.zone(0, 0, 48, 120).setInteractive({ useHandCursor: true });
        zone.on("pointerdown", () => this.placeActiveAt(notch));
        this.notchHitZones.push(zone);
        this.container.add(zone);
      }
      this.updateRestingTilt();
      this.redraw();
    }
    getLeverClass() {
      const f = this.fulcrumPos;
      const l = this.loadPos;
      const e = this.effortPos;
      if (f > l && f < e || f < l && f > e) return 1;
      if (l > f && l < e || l < f && l > e) return 2;
      return 3;
    }
    getMetrics() {
      const dLoad = Math.max(0.5, Math.abs(this.loadPos - this.fulcrumPos));
      const dEffort = Math.max(0.5, Math.abs(this.effortPos - this.fulcrumPos));
      const ma = dEffort / dLoad;
      const leverClass = this.getLeverClass();
      const outputForce = this.effortLbs * ma;
      return { dLoad, dEffort, ma, leverClass, outputForce };
    }
    placeActiveAt(notch) {
      const clamped = Math.max(1, Math.min(9, notch));
      if (this.activeHandle === "fulcrum") {
        if (clamped === this.loadPos || clamped === this.effortPos) return;
        this.fulcrumPos = clamped;
      } else if (this.activeHandle === "load") {
        if (clamped === this.fulcrumPos || clamped === this.effortPos) return;
        this.loadPos = clamped;
      } else {
        if (clamped === this.fulcrumPos || clamped === this.loadPos) return;
        this.effortPos = clamped;
      }
      workshopAudio.play("gear_clunk", 1.05, 0.7);
      this.updateRestingTilt();
      this.redraw();
      this.onUiRefresh?.();
    }
    nudgeActive(delta) {
      const cur = this.activeHandle === "fulcrum" ? this.fulcrumPos : this.activeHandle === "load" ? this.loadPos : this.effortPos;
      let next = cur + delta;
      while (next >= 1 && next <= 9) {
        const occupied = this.activeHandle !== "fulcrum" && next === this.fulcrumPos || this.activeHandle !== "load" && next === this.loadPos || this.activeHandle !== "effort" && next === this.effortPos;
        if (!occupied) {
          this.placeActiveAt(next);
          return;
        }
        next += delta;
      }
    }
    updateRestingTilt() {
      const loadDir = Math.sign(this.loadPos - this.fulcrumPos) || -1;
      this.targetAngle = loadDir * 0.08;
    }
    resize(width, height) {
      this.width = width;
      this.height = height;
      this.redraw();
    }
    update(dt) {
      if (Math.abs(this.targetAngle - this.beamAngle) > 1e-3) {
        this.beamAngle += (this.targetAngle - this.beamAngle) * Math.min(1, dt * 6.5);
        this.redraw();
      }
    }
    redraw() {
      const g = this.gfx;
      g.clear();
      const w = this.width;
      const h = this.height;
      const scale = import_phaser3.default.Math.Clamp(Math.min(w / 1180, h / 660), 0.56, 1.05);
      const benchY = h - Math.max(96, h * 0.16);
      const beamLen = Math.min(w * 0.68, 660 * scale);
      const beamLeftX = w * 0.48 - beamLen * 0.5;
      const notchStep = beamLen / 10;
      const fulcrumX = beamLeftX + this.fulcrumPos * notchStep;
      const fulcrumApexY = benchY - 78 * scale;
      this.fulcrumSprite.setPosition(fulcrumX, benchY - 4).setScale(0.36 * scale);
      const cos = Math.cos(this.beamAngle);
      const sin = Math.sin(this.beamAngle);
      const notchToWorld = (notch, offsetY = 0) => {
        const localX = (notch - this.fulcrumPos) * notchStep;
        return {
          x: fulcrumX + localX * cos - offsetY * sin,
          y: fulcrumApexY + localX * sin + offsetY * cos
        };
      };
      const p0 = notchToWorld(0, 0);
      const p10 = notchToWorld(10, 0);
      const beamThick = 16 * scale;
      g.lineStyle(beamThick + 4, 988970, 0.95);
      g.lineBetween(p0.x, p0.y, p10.x, p10.y);
      g.lineStyle(beamThick, 8032166, 1);
      g.lineBetween(p0.x, p0.y, p10.x, p10.y);
      g.lineStyle(4, 13358561, 0.65);
      g.lineBetween(p0.x, p0.y - 3 * scale, p10.x, p10.y - 3 * scale);
      for (let n = 1; n <= 9; n++) {
        const pt = notchToWorld(n, 0);
        const isF = n === this.fulcrumPos;
        const isL = n === this.loadPos;
        const isE = n === this.effortPos;
        g.fillStyle(isF ? 15911285 : isL ? 16281969 : isE ? 3718648 : 1976635, 1);
        g.fillCircle(pt.x, pt.y, isF || isL || isE ? 7 * scale : 4 * scale);
        g.lineStyle(1.5, 14870768, 0.8);
        g.strokeCircle(pt.x, pt.y, isF || isL || isE ? 7 * scale : 4 * scale);
        this.notchHitZones[n - 1]?.setPosition(pt.x, pt.y).setSize(notchStep * 0.85, 110 * scale);
      }
      const loadPt = notchToWorld(this.loadPos, -10 * scale);
      this.weightSprite.setPosition(loadPt.x, loadPt.y).setScale(0.36 * scale).setRotation(this.beamAngle);
      this.weightLabel.setPosition(loadPt.x, loadPt.y - 26 * scale).setRotation(this.beamAngle);
      const leverClass = this.getLeverClass();
      const pullUp = leverClass === 2 || leverClass === 3;
      const effPt = notchToWorld(this.effortPos, pullUp ? -14 * scale : 14 * scale);
      const arrowLen = 58 * scale;
      const tipY = pullUp ? effPt.y - arrowLen : effPt.y + arrowLen;
      g.lineStyle(4, 3718648, 1);
      g.lineBetween(effPt.x, effPt.y, effPt.x, tipY);
      g.fillStyle(3718648, 1);
      if (pullUp) {
        g.fillTriangle(effPt.x, tipY - 12 * scale, effPt.x - 9 * scale, tipY + 4 * scale, effPt.x + 9 * scale, tipY + 4 * scale);
      } else {
        g.fillTriangle(effPt.x, tipY + 12 * scale, effPt.x - 9 * scale, tipY - 4 * scale, effPt.x + 9 * scale, tipY - 4 * scale);
      }
      const activeNotch = this.activeHandle === "fulcrum" ? this.fulcrumPos : this.activeHandle === "load" ? this.loadPos : this.effortPos;
      const activePt = notchToWorld(activeNotch, 0);
      g.lineStyle(2.5, 15911285, 0.95);
      g.strokeCircle(activePt.x, activePt.y, 16 * scale);
      const dimY = benchY + 18 * scale;
      const fWorldX = fulcrumX;
      const lWorldX = notchToWorld(this.loadPos, 0).x;
      const eWorldX = notchToWorld(this.effortPos, 0).x;
      g.lineStyle(2.5, 16281969, 0.85);
      g.lineBetween(fWorldX, dimY - 8, lWorldX, dimY - 8);
      g.lineStyle(2.5, 3718648, 0.85);
      g.lineBetween(fWorldX, dimY + 4, eWorldX, dimY + 4);
      const { dLoad, dEffort, ma } = this.getMetrics();
      const classNames = {
        1: "1ST-CLASS LEVER (L - F - E)",
        2: "2ND-CLASS LEVER (F - L - E)",
        3: "3RD-CLASS LEVER (F - E - L)"
      };
      this.classBadgeText.setText(classNames[leverClass]).setPosition(w * 0.46, Math.max(146, h * 0.24));
      this.armInfoText.setText(
        `Effort Arm: ${dEffort.toFixed(0)} ft  |  Load Arm: ${dLoad.toFixed(0)} ft  |  MA: ${ma.toFixed(2)}:1  |  Tap beam notches to move ${this.activeHandle.toUpperCase()}`
      ).setPosition(w * 0.46, Math.max(180, h * 0.3));
    }
    getTelemetry() {
      const { dLoad, dEffort, ma, leverClass, outputForce } = this.getMetrics();
      const classOk = leverClass === this.config.requiredClass;
      const liftOk = outputForce >= this.config.targetWeightLbs;
      const maOk = (this.config.requiredMinMA === void 0 || ma >= this.config.requiredMinMA - 0.01) && (this.config.requiredMaxMA === void 0 || ma <= this.config.requiredMaxMA + 0.01);
      return {
        label1: "Lever Class & MA",
        val1: `Class ${leverClass} (${ma.toFixed(2)}:1)`,
        tone1: classOk && maOk ? "good" : "warn",
        label2: "Lift Force at Load",
        val2: `${Math.round(outputForce)} / ${this.config.targetWeightLbs} lbs`,
        tone2: liftOk ? "good" : "warn",
        label3: "Effort Applied",
        val3: `${this.effortLbs} / ${this.config.maxEffortLbs} lbs`,
        tone3: this.effortLbs <= this.config.maxEffortLbs ? "good" : "warn",
        formula: `MA = ${dEffort.toFixed(0)} / ${dLoad.toFixed(0)} = ${ma.toFixed(2)} | Tip Speed ${(1 / ma).toFixed(2)}x`
      };
    }
    buildControls(container, onChange) {
      this.onUiRefresh = onChange;
      container.innerHTML = "";
      const selectGroup = document.createElement("div");
      selectGroup.className = "ctrl-group";
      selectGroup.innerHTML = `
      <span class="ctrl-label">Move</span>
      <button class="btn-steel ${this.activeHandle === "fulcrum" ? "active" : ""}" data-sel="fulcrum" type="button">Fulcrum (F)</button>
      <button class="btn-steel ${this.activeHandle === "load" ? "active" : ""}" data-sel="load" type="button">Load (L)</button>
      <button class="btn-steel ${this.activeHandle === "effort" ? "active" : ""}" data-sel="effort" type="button">Effort (E)</button>
    `;
      const nudgeGroup = document.createElement("div");
      nudgeGroup.className = "ctrl-group";
      nudgeGroup.innerHTML = `
      <span class="ctrl-label">Position</span>
      <button class="btn-steel step-btn" data-act="left" type="button">&lt;</button>
      <span class="ctrl-readout" data-val="pos">Notch ${this.fulcrumPos}</span>
      <button class="btn-steel step-btn" data-act="right" type="button">&gt;</button>
    `;
      container.appendChild(selectGroup);
      container.appendChild(nudgeGroup);
      const syncUi = () => {
        selectGroup.querySelectorAll("[data-sel]").forEach((btn) => {
          btn.classList.toggle("active", btn.getAttribute("data-sel") === this.activeHandle);
        });
        const posVal = this.activeHandle === "fulcrum" ? this.fulcrumPos : this.activeHandle === "load" ? this.loadPos : this.effortPos;
        const pEl = nudgeGroup.querySelector('[data-val="pos"]');
        if (pEl) pEl.textContent = `Notch ${posVal}`;
      };
      selectGroup.querySelectorAll("[data-sel]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.activeHandle = btn.getAttribute("data-sel");
          workshopAudio.play("ratchet_click", 1, 0.6);
          syncUi();
          this.redraw();
        });
      });
      nudgeGroup.querySelector('[data-act="left"]')?.addEventListener("click", () => {
        this.nudgeActive(-1);
        syncUi();
      });
      nudgeGroup.querySelector('[data-act="right"]')?.addEventListener("click", () => {
        this.nudgeActive(1);
        syncUi();
      });
      this.onUiRefresh = () => {
        syncUi();
        onChange();
      };
    }
    test() {
      const { ma, leverClass, outputForce } = this.getMetrics();
      const classOk = leverClass === this.config.requiredClass;
      const liftOk = outputForce >= this.config.targetWeightLbs - 0.5;
      const maMinOk = this.config.requiredMinMA === void 0 || ma >= this.config.requiredMinMA - 0.01;
      const maMaxOk = this.config.requiredMaxMA === void 0 || ma <= this.config.requiredMaxMA + 0.01;
      const loadDir = Math.sign(this.loadPos - this.fulcrumPos) || -1;
      if (!classOk) {
        this.targetAngle = loadDir * 0.14;
        workshopAudio.play("reset_clank", 0.85);
        return {
          passed: false,
          headline: `Wrong Lever Class (Currently Class ${leverClass})`,
          detail: `This job requires a Class ${this.config.requiredClass} lever. Reposition Fulcrum (F), Load (L), or Effort (E) along the beam.`
        };
      }
      if (!maMinOk || !maMaxOk) {
        this.targetAngle = loadDir * 0.12;
        workshopAudio.play("rope_creak", 0.9);
        return {
          passed: false,
          headline: "Mechanical Advantage Off Target",
          detail: this.config.requiredClass === 3 ? `Speed ratio is ${(1 / ma).toFixed(2)}x. Move Effort closer to the Fulcrum for at least 3.0x tip speed!` : `Current MA is ${ma.toFixed(2)}:1. Adjust arm lengths to achieve MA >= ${this.config.requiredMinMA}:1.`
        };
      }
      if (!liftOk) {
        this.targetAngle = loadDir * 0.14;
        workshopAudio.play("rope_creak", 0.85);
        return {
          passed: false,
          headline: "Insufficient Torque!",
          detail: `Output force (${Math.round(outputForce)} lbs) is below the ${this.config.targetWeightLbs} lbs target.`
        };
      }
      this.targetAngle = -loadDir * 0.18;
      workshopAudio.play("gear_clunk", 1.15);
      return {
        passed: true,
        headline: `Class ${leverClass} Lever Balanced!`,
        detail: `Effort arm / Load arm achieved ${ma.toFixed(2)}:1 MA (${Math.round(outputForce)} lbs output force).`
      };
    }
    reset() {
      this.fulcrumPos = this.config.initialFulcrum;
      this.loadPos = this.config.initialLoad;
      this.effortPos = this.config.initialEffort;
      this.effortLbs = this.config.initialEffortLbs;
      this.updateRestingTilt();
      workshopAudio.play("reset_clank");
      this.redraw();
      this.onUiRefresh?.();
    }
    destroy() {
      this.container.destroy(true);
    }
  };

  // src/rigs/PulleyRig.ts
  var import_phaser4 = __toESM(require_phaser_global_shim());
  var PulleyRig = class {
    discipline = "pulley";
    isJammed = false;
    scene;
    container;
    gfx;
    config;
    strands = 2;
    effortLbs = 100;
    upperSheaves = [];
    lowerSheaves = [];
    weightSprite;
    weightText;
    targetLineText;
    haulText;
    strandBadges = [];
    liftProgress = 0;
    // 0 = bench, 1 = target clearance
    targetLiftProgress = 0;
    testing = false;
    strainTimer = 0;
    ropePhase = 0;
    wheelAngle = 0;
    width = 1280;
    height = 720;
    onUiRefresh;
    constructor(scene) {
      this.scene = scene;
      this.container = scene.add.container(0, 0).setDepth(20);
      this.gfx = scene.add.graphics();
      this.container.add(this.gfx);
    }
    mount(challenge, width, height) {
      this.config = challenge.pulley;
      this.strands = this.config.initialStrands;
      this.effortLbs = this.config.initialEffortLbs;
      this.liftProgress = 0;
      this.targetLiftProgress = 0;
      this.testing = false;
      this.strainTimer = 0;
      this.width = width;
      this.height = height;
      this.weightSprite = this.scene.add.image(0, 0, "weight_crate").setOrigin(0.5, 0.5).setInteractive({ useHandCursor: true });
      this.weightSprite.on("pointerdown", () => {
        this.setStrands(this.strands >= 6 ? 1 : this.strands + 1);
      });
      this.weightText = this.scene.add.text(0, 0, `${this.config.targetWeightLbs} LBS`, {
        fontFamily: "Space Mono, monospace",
        fontSize: "15px",
        color: "#f2c975",
        stroke: "#0c131c",
        strokeThickness: 4
      }).setOrigin(0.5, 0.5);
      this.targetLineText = this.scene.add.text(0, 0, "TARGET LIFT LINE", {
        fontFamily: "Space Mono, monospace",
        fontSize: "12px",
        color: "#34d399",
        backgroundColor: "rgba(10, 24, 32, 0.8)",
        padding: { x: 6, y: 2 }
      }).setOrigin(0, 0.5);
      this.haulText = this.scene.add.text(0, 0, "", {
        fontFamily: "Space Mono, monospace",
        fontSize: "13px",
        color: "#f2c975",
        backgroundColor: "rgba(16, 25, 36, 0.88)",
        padding: { x: 6, y: 3 }
      }).setOrigin(0.5, 0.5);
      this.container.add([this.weightSprite, this.weightText, this.targetLineText, this.haulText]);
      this.rebuildSheaves();
      this.redraw();
    }
    setStrands(next) {
      const clamped = Math.max(1, Math.min(6, next));
      if (clamped === this.strands) return;
      this.strands = clamped;
      this.testing = false;
      this.targetLiftProgress = 0;
      this.strainTimer = 0;
      workshopAudio.play("ratchet_click", 0.95 + clamped * 0.04);
      this.rebuildSheaves();
      this.redraw();
      this.onUiRefresh?.();
    }
    setEffort(next) {
      const clamped = Math.max(20, Math.min(250, next));
      if (clamped === this.effortLbs) return;
      this.effortLbs = clamped;
      this.testing = false;
      this.targetLiftProgress = 0;
      this.strainTimer = 0;
      workshopAudio.play("ratchet_click", 1.1, 0.65);
      this.redraw();
      this.onUiRefresh?.();
    }
    rebuildSheaves() {
      for (const s of this.upperSheaves) s.destroy();
      for (const s of this.lowerSheaves) s.destroy();
      for (const b of this.strandBadges) b.destroy();
      this.upperSheaves = [];
      this.lowerSheaves = [];
      this.strandBadges = [];
      const upperCount = Math.max(1, Math.ceil(this.strands / 2));
      const lowerCount = this.strands === 1 ? 0 : Math.floor(this.strands / 2);
      for (let i = 0; i < upperCount; i++) {
        const img = this.scene.add.image(0, 0, "pulley_wheel").setOrigin(0.5, 0.5).setInteractive({ useHandCursor: true });
        img.on("pointerdown", () => this.setStrands(this.strands >= 6 ? 1 : this.strands + 1));
        this.upperSheaves.push(img);
        this.container.add(img);
      }
      for (let i = 0; i < lowerCount; i++) {
        const img = this.scene.add.image(0, 0, "pulley_wheel").setOrigin(0.5, 0.5).setFlipY(true).setInteractive({ useHandCursor: true });
        img.on("pointerdown", () => this.setStrands(this.strands >= 6 ? 1 : this.strands + 1));
        this.lowerSheaves.push(img);
        this.container.add(img);
      }
      for (let i = 0; i < this.strands; i++) {
        const badge = this.scene.add.container(0, 0);
        const circle = this.scene.add.circle(0, 0, 11, 1451062, 0.95).setStrokeStyle(1.8, 15911285);
        const label = this.scene.add.text(0, 0, `${i + 1}`, {
          fontFamily: "Space Mono, monospace",
          fontSize: "12px",
          color: "#f2c975"
        }).setOrigin(0.5, 0.5);
        badge.add([circle, label]);
        this.strandBadges.push(badge);
        this.container.add(badge);
      }
      this.container.bringToTop(this.weightSprite);
      this.container.bringToTop(this.weightText);
      this.container.bringToTop(this.haulText);
      for (const b of this.strandBadges) this.container.bringToTop(b);
    }
    resize(width, height) {
      this.width = width;
      this.height = height;
      this.redraw();
    }
    update(dt) {
      const prev = this.liftProgress;
      const speed = this.testing ? 1.45 : 2.8;
      if (Math.abs(this.targetLiftProgress - this.liftProgress) > 2e-3) {
        this.liftProgress += (this.targetLiftProgress - this.liftProgress) * Math.min(1, dt * speed * 3.2);
      } else {
        this.liftProgress = this.targetLiftProgress;
      }
      const deltaLift = this.liftProgress - prev;
      if (Math.abs(deltaLift) > 1e-4) {
        this.ropePhase += deltaLift * this.strands * 140;
        this.wheelAngle += deltaLift * this.strands * 5.2;
      }
      if (this.strainTimer > 0) {
        this.strainTimer = Math.max(0, this.strainTimer - dt);
      }
      this.redraw();
    }
    redraw() {
      const g = this.gfx;
      g.clear();
      const w = this.width;
      const h = this.height;
      const cx = w * 0.44;
      const beamY = Math.max(118, h * 0.21);
      const benchY = h - Math.max(96, h * 0.16);
      const spanH = Math.max(160, benchY - beamY);
      const scale = import_phaser4.default.Math.Clamp(Math.min(w / 1180, h / 660), 0.56, 1.05);
      const maxLiftPx = spanH * 0.34;
      const targetLineY = benchY - maxLiftPx - 46 * scale;
      const shakeX = this.strainTimer > 0 ? Math.sin(this.strainTimer * 55) * 4 : 0;
      const beamW = Math.min(w * 0.62, 540 * scale);
      g.fillStyle(2635333, 0.96);
      g.fillRoundedRect(cx - beamW * 0.45, beamY - 16, beamW, 24, 4);
      g.lineStyle(2, 8098731, 0.7);
      g.strokeRoundedRect(cx - beamW * 0.45, beamY - 16, beamW, 24, 4);
      g.fillStyle(12176089, 0.7);
      for (let rx = cx - beamW * 0.4; rx <= cx + beamW * 0.5; rx += 36 * scale) {
        g.fillCircle(rx, beamY - 4, 2.5);
      }
      g.lineStyle(2, 3462041, 0.8);
      const lineL = cx - 150 * scale;
      const lineR = cx + 150 * scale;
      for (let x = lineL; x < lineR; x += 14) {
        g.beginPath();
        g.moveTo(x, targetLineY);
        g.lineTo(Math.min(x + 8, lineR), targetLineY);
        g.strokePath();
      }
      this.targetLineText.setPosition(lineL, targetLineY - 14);
      const sheaveScale = 0.24 * scale;
      const sheaveSpacing = 34 * scale;
      const upperY = beamY + 34 * scale;
      const weightBaseY = benchY - 42 * scale;
      const weightY = weightBaseY - this.liftProgress * maxLiftPx;
      const lowerY = weightY - 68 * scale;
      const uCount = this.upperSheaves.length;
      const lCount = this.lowerSheaves.length;
      const upperXs = [];
      for (let i = 0; i < uCount; i++) {
        const ux = cx + (i - (uCount - 1) / 2) * sheaveSpacing;
        upperXs.push(ux);
        this.upperSheaves[i].setPosition(ux, upperY).setScale(sheaveScale);
      }
      const lowerXs = [];
      for (let i = 0; i < lCount; i++) {
        const lx = cx + (i - (lCount - 1) / 2) * sheaveSpacing + shakeX;
        lowerXs.push(lx);
        this.lowerSheaves[i].setPosition(lx, lowerY).setScale(sheaveScale);
      }
      if (lCount > 0) {
        const barW = Math.max(44 * scale, (lCount - 1) * sheaveSpacing + 38 * scale);
        g.fillStyle(4674921, 1);
        g.fillRoundedRect(cx + shakeX - barW / 2, lowerY + 20 * scale, barW, 10 * scale, 3);
        g.lineStyle(2, 13935180, 0.9);
        g.lineBetween(cx + shakeX, lowerY + 30 * scale, cx + shakeX, weightY - 26 * scale);
      }
      const strandSpanW = Math.max(24 * scale, (this.strands - 1) * 20 * scale);
      const strandStartX = cx - strandSpanW / 2;
      const strandTopY = upperY + 12 * scale;
      const strandBotY = lCount > 0 ? lowerY - 10 * scale : weightY - 30 * scale;
      for (let i = 0; i < this.strands; i++) {
        const sx = this.strands === 1 ? cx : strandStartX + i / (this.strands - 1) * strandSpanW;
        g.lineStyle(6, 3877396, 0.95);
        g.lineBetween(sx, strandTopY, sx + shakeX * 0.6, strandBotY);
        g.lineStyle(3.2, 15254650, 1);
        g.lineBetween(sx, strandTopY, sx + shakeX * 0.6, strandBotY);
        const midY = (strandTopY + strandBotY) * 0.5;
        const beadOffset = ((this.ropePhase + i * 22) % 36 + 36) % 36;
        g.fillStyle(16773577, 0.85);
        for (let by = strandTopY + beadOffset; by < strandBotY - 6; by += 36) {
          g.fillCircle(sx + shakeX * 0.3, by, 2.2);
        }
        const badgeY = midY + (i % 2 === 0 ? -1 : 1) * 14 * scale;
        this.strandBadges[i]?.setPosition(sx + shakeX * 0.3, badgeY);
      }
      const haulTopX = upperXs[upperXs.length - 1] + 18 * scale;
      const haulX = cx + Math.max(125 * scale, strandSpanW * 0.65 + 78 * scale);
      const haulBotY = Math.min(benchY - 34 * scale, upperY + 130 * scale + this.liftProgress * 55 * scale);
      g.lineStyle(6, 3877396, 0.95);
      g.lineBetween(haulTopX, upperY, haulX, upperY + 14 * scale);
      g.lineBetween(haulX, upperY + 14 * scale, haulX, haulBotY);
      g.lineStyle(3.2, 3718648, 0.95);
      g.lineBetween(haulTopX, upperY, haulX, upperY + 14 * scale);
      g.lineBetween(haulX, upperY + 14 * scale, haulX, haulBotY);
      g.fillStyle(13935180, 1);
      g.fillRoundedRect(haulX - 18 * scale, haulBotY, 36 * scale, 10 * scale, 4);
      g.lineStyle(2.5, 3718648, 1);
      g.lineBetween(haulX, haulBotY + 14 * scale, haulX, haulBotY + 38 * scale);
      g.fillStyle(3718648, 1);
      g.fillTriangle(
        haulX,
        haulBotY + 46 * scale,
        haulX - 8 * scale,
        haulBotY + 34 * scale,
        haulX + 8 * scale,
        haulBotY + 34 * scale
      );
      this.haulText.setPosition(haulX, haulBotY - 18 * scale);
      this.haulText.setText(`PULL: ${this.effortLbs} LBS`);
      const weightScale = 0.42 * scale;
      this.weightSprite.setPosition(cx + shakeX, weightY).setScale(weightScale);
      this.weightText.setPosition(cx + shakeX, weightY + 10 * scale);
    }
    getTelemetry() {
      const ma = this.strands;
      const outputForce = this.effortLbs * ma;
      const effortOk = this.effortLbs <= this.config.maxEffortLbs;
      const liftOk = outputForce >= this.config.targetWeightLbs;
      return {
        label1: "Supporting Strands (MA)",
        val1: `${ma} : 1`,
        tone1: ma >= this.config.targetWeightLbs / this.config.maxEffortLbs ? "good" : "normal",
        label2: "Lift Output Force",
        val2: `${outputForce} / ${this.config.targetWeightLbs} lbs`,
        tone2: liftOk ? "good" : "warn",
        label3: "Pull Force Budget",
        val3: `${this.effortLbs} / ${this.config.maxEffortLbs} lbs`,
        tone3: effortOk ? "good" : "warn",
        formula: `MA = ${ma} Strands | ${this.effortLbs} x ${ma} = ${outputForce} lbs`
      };
    }
    buildControls(container, onChange) {
      this.onUiRefresh = onChange;
      container.innerHTML = "";
      const strandGroup = document.createElement("div");
      strandGroup.className = "ctrl-group";
      strandGroup.innerHTML = `
      <span class="ctrl-label">Rope Strands</span>
      <button class="btn-steel step-btn" data-act="s-minus" type="button">-</button>
      <span class="ctrl-readout" data-val="strands">${this.strands}</span>
      <button class="btn-steel step-btn" data-act="s-plus" type="button">+</button>
    `;
      const effortGroup = document.createElement("div");
      effortGroup.className = "ctrl-group";
      effortGroup.innerHTML = `
      <span class="ctrl-label">Pull Force</span>
      <button class="btn-steel step-btn" data-act="e-minus" type="button">-</button>
      <span class="ctrl-readout" data-val="effort">${this.effortLbs} lb</span>
      <button class="btn-steel step-btn" data-act="e-plus" type="button">+</button>
    `;
      container.appendChild(strandGroup);
      container.appendChild(effortGroup);
      const syncLabels = () => {
        const sEl = container.querySelector('[data-val="strands"]');
        const eEl = container.querySelector('[data-val="effort"]');
        if (sEl) sEl.textContent = `${this.strands}`;
        if (eEl) eEl.textContent = `${this.effortLbs} lb`;
      };
      container.querySelector('[data-act="s-minus"]')?.addEventListener("click", () => {
        this.setStrands(this.strands - 1);
        syncLabels();
      });
      container.querySelector('[data-act="s-plus"]')?.addEventListener("click", () => {
        this.setStrands(this.strands + 1);
        syncLabels();
      });
      container.querySelector('[data-act="e-minus"]')?.addEventListener("click", () => {
        this.setEffort(this.effortLbs - 10);
        syncLabels();
      });
      container.querySelector('[data-act="e-plus"]')?.addEventListener("click", () => {
        this.setEffort(this.effortLbs + 10);
        syncLabels();
      });
      this.onUiRefresh = () => {
        syncLabels();
        onChange();
      };
    }
    test() {
      this.testing = true;
      const outputForce = this.effortLbs * this.strands;
      const effortOk = this.effortLbs <= this.config.maxEffortLbs;
      const liftOk = outputForce >= this.config.targetWeightLbs;
      if (!effortOk) {
        this.targetLiftProgress = 0.25;
        this.strainTimer = 0.55;
        workshopAudio.play("rope_creak", 1.15);
        return {
          passed: false,
          headline: "Effort Limit Exceeded",
          detail: `Pull force (${this.effortLbs} lbs) exceeds the ${this.config.maxEffortLbs} lbs mechanic limit. Add more supporting rope strands!`
        };
      }
      if (!liftOk) {
        this.targetLiftProgress = Math.min(0.45, outputForce / this.config.targetWeightLbs * 0.5);
        this.strainTimer = 0.65;
        workshopAudio.play("rope_creak", 0.9);
        return {
          passed: false,
          headline: "Load Too Heavy!",
          detail: `${this.strands} supporting strand(s) with ${this.effortLbs} lbs pull only lifts ${outputForce} lbs. Target is ${this.config.targetWeightLbs} lbs.`
        };
      }
      this.targetLiftProgress = 1;
      workshopAudio.play("rope_creak", 1.05, 0.7);
      return {
        passed: true,
        headline: `Hoist Verified! (${this.strands}:1 MA)`,
        detail: `${this.strands} supporting rope strands multiplied ${this.effortLbs} lbs of pull into ${outputForce} lbs of lift force.`
      };
    }
    reset() {
      this.strands = this.config.initialStrands;
      this.effortLbs = this.config.initialEffortLbs;
      this.testing = false;
      this.liftProgress = 0;
      this.targetLiftProgress = 0;
      this.strainTimer = 0;
      workshopAudio.play("reset_clank");
      this.rebuildSheaves();
      this.redraw();
      this.onUiRefresh?.();
    }
    destroy() {
      this.container.destroy(true);
    }
  };

  // src/scenes/WorkshopScene.ts
  var WorkshopScene = class extends import_phaser5.default.Scene {
    bgImage;
    bgOverlay;
    titleGears = [];
    activeRig = null;
    activeChallenge = CHALLENGES[0];
    mode = "title";
    paused = false;
    callbacks;
    constructor() {
      super({ key: "WorkshopScene" });
    }
    setCallbacks(callbacks) {
      this.callbacks = callbacks;
    }
    preload() {
      this.load.image("workshop_bg", "assets/backgrounds/workshop_bg.png");
      this.load.image("gear_steel", "assets/sprites/gear_steel.png");
      this.load.image("pulley_wheel", "assets/sprites/pulley_wheel.png");
      this.load.image("weight_crate", "assets/sprites/weight_crate.png");
      this.load.image("fulcrum_wedge", "assets/sprites/fulcrum_wedge.png");
      this.load.image("pressure_gauge", "assets/sprites/pressure_gauge.png");
      this.load.image("blueprint_scroll", "assets/sprites/blueprint_scroll.png");
    }
    create() {
      const w = this.scale.width;
      const h = this.scale.height;
      this.bgImage = this.add.image(w / 2, h / 2, "workshop_bg").setDepth(0);
      this.bgOverlay = this.add.rectangle(w / 2, h / 2, w, h, 726562, 0.34).setDepth(1);
      this.titleGears = [];
      const g1 = this.add.image(w * 0.16, h * 0.56, "gear_steel").setDepth(5).setAlpha(0.75);
      const g2 = this.add.image(w * 0.25, h * 0.42, "gear_steel").setDepth(5).setAlpha(0.7).setTint(15911285);
      const g3 = this.add.image(w * 0.84, h * 0.54, "gear_steel").setDepth(5).setAlpha(0.75);
      const g4 = this.add.image(w * 0.76, h * 0.4, "gear_steel").setDepth(5).setAlpha(0.7).setTint(15911285);
      this.titleGears.push(
        { img: g1, speed: 0.45 },
        { img: g2, speed: -0.7 },
        { img: g3, speed: -0.45 },
        { img: g4, speed: 0.7 }
      );
      this.layoutBackground(w, h);
      const onResize = (gameSize) => {
        this.handleResize(gameSize.width, gameSize.height);
      };
      this.scale.on("resize", onResize);
      this.events.once("shutdown", () => {
        this.scale.off("resize", onResize);
        this.activeRig?.destroy();
        this.activeRig = null;
      });
      this.callbacks?.onSceneReady();
    }
    layoutBackground(w, h) {
      if (!this.bgImage) return;
      const scaleX = w / 2048;
      const scaleY = h / 1024;
      const coverScale = Math.max(scaleX, scaleY);
      this.bgImage.setPosition(w / 2, h / 2).setScale(coverScale);
      this.bgOverlay.setPosition(w / 2, h / 2).setSize(w, h);
      const gScale = import_phaser5.default.Math.Clamp(Math.min(w / 1280, h / 720), 0.55, 1.05);
      if (this.titleGears.length === 4) {
        this.titleGears[0].img.setPosition(w * 0.15, h * 0.58).setScale(0.68 * gScale);
        this.titleGears[1].img.setPosition(w * 0.25, h * 0.43).setScale(0.46 * gScale);
        this.titleGears[2].img.setPosition(w * 0.85, h * 0.58).setScale(0.68 * gScale);
        this.titleGears[3].img.setPosition(w * 0.75, h * 0.43).setScale(0.46 * gScale);
      }
    }
    handleResize(w, h) {
      this.layoutBackground(w, h);
      this.activeRig?.resize(w, h);
    }
    enterWorkshop(challenge) {
      this.mode = "playing";
      for (const tg of this.titleGears) {
        tg.img.setVisible(false);
      }
      this.loadChallenge(challenge);
    }
    loadChallenge(challenge) {
      this.activeChallenge = challenge;
      this.activeRig?.destroy();
      this.activeRig = null;
      if (challenge.discipline === "pulley") {
        this.activeRig = new PulleyRig(this);
      } else if (challenge.discipline === "lever") {
        this.activeRig = new LeverRig(this);
      } else if (challenge.discipline === "gears") {
        this.activeRig = new GearRig(this);
      } else {
        this.activeRig = new HydraulicRig(this);
      }
      this.activeRig.mount(challenge, this.scale.width, this.scale.height);
      this.callbacks?.onTelemetryChanged(this.activeRig.getTelemetry());
    }
    getActiveRig() {
      return this.activeRig;
    }
    getActiveChallenge() {
      return this.activeChallenge;
    }
    isJammed() {
      return this.activeRig?.isJammed ?? false;
    }
    testActiveRig() {
      if (!this.activeRig) return null;
      const res = this.activeRig.test();
      this.callbacks?.onTelemetryChanged(this.activeRig.getTelemetry());
      return res;
    }
    resetActiveRig() {
      if (!this.activeRig) return;
      this.activeRig.reset();
      this.callbacks?.onTelemetryChanged(this.activeRig.getTelemetry());
    }
    setPaused(p) {
      this.paused = p;
    }
    stepSim(seconds) {
      const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        this.stepPhysics(dt);
      }
    }
    stepPhysics(dt) {
      if (this.mode === "title") {
        for (const tg of this.titleGears) {
          tg.img.rotation += tg.speed * dt;
        }
        return;
      }
      this.activeRig?.update(dt);
    }
    update(_time, delta) {
      if (this.paused) return;
      const dt = Math.min(0.05, delta / 1e3);
      this.stepPhysics(dt);
    }
  };

  // src/systems/storage.ts
  var SAVE_KEY = "torque_tackle_save_v1";
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    completedIds: [],
    unlockedBlueprints: [],
    currentChallengeIndex: 0,
    score: 0
  };
  async function loadWorkshopSave() {
    const raw = await loadState(SAVE_KEY, DEFAULT_SAVE);
    const validChallengeIds = new Set(CHALLENGES.map((c) => c.id));
    const completedIds = Array.isArray(raw?.completedIds) ? Array.from(new Set(raw.completedIds.filter((id) => typeof id === "string" && validChallengeIds.has(id)))) : [];
    const unlockedBlueprints = BLUEPRINTS.filter((bp) => completedIds.length >= bp.unlockCount).map((bp) => bp.id);
    const idx = Number.isFinite(raw?.currentChallengeIndex) ? Math.max(0, Math.min(CHALLENGES.length - 1, Math.floor(raw.currentChallengeIndex))) : 0;
    const score = Number.isFinite(raw?.score) ? Math.max(0, Math.floor(raw.score)) : completedIds.length * 100;
    return {
      schemaVersion: 1,
      completedIds,
      unlockedBlueprints,
      currentChallengeIndex: idx,
      score
    };
  }
  async function saveWorkshopProgress(data) {
    await saveState(SAVE_KEY, data);
  }
  function bindWorkshopAutoSave(getSnapshot) {
    return registerAutoSave(() => ({ [SAVE_KEY]: getSnapshot() }), { intervalMs: 12e3 });
  }

  // src/ui/HudController.ts
  var HudController = class {
    callbacks;
    toastTimer = null;
    titleOverlay = document.getElementById("title-overlay");
    hudRoot = document.getElementById("hud-root");
    startBtn = document.getElementById("start-btn");
    disciplineTag = document.getElementById("discipline-tag");
    challengeTitle = document.getElementById("challenge-title");
    challengeGoal = document.getElementById("challenge-goal");
    scorePill = document.getElementById("score-pill");
    bpCount = document.getElementById("bp-count");
    muteBtn = document.getElementById("mute-btn");
    challengesBtn = document.getElementById("challenges-btn");
    blueprintsBtn = document.getElementById("blueprints-btn");
    rigControlsEl = document.getElementById("rig-controls");
    testBtn = document.getElementById("test-btn");
    resetBtn = document.getElementById("reset-btn");
    statusBanner = document.getElementById("status-banner");
    challengesModal = document.getElementById("challenges-modal");
    challengeGrid = document.getElementById("challenge-grid");
    closeChallengesBtn = document.getElementById("close-challenges-btn");
    blueprintsModal = document.getElementById("blueprints-modal");
    bpGrid = document.getElementById("bp-grid");
    closeBlueprintsBtn = document.getElementById("close-blueprints-btn");
    certifiedModal = document.getElementById("certified-modal");
    certifiedTitle = document.getElementById("certified-title");
    certifiedSummary = document.getElementById("certified-summary");
    certifiedBpNote = document.getElementById("certified-bp-note");
    replayRigBtn = document.getElementById("replay-rig-btn");
    nextRigBtn = document.getElementById("next-rig-btn");
    telLabel1 = document.getElementById("tel-label-1");
    telVal1 = document.getElementById("tel-val-1");
    telLabel2 = document.getElementById("tel-label-2");
    telVal2 = document.getElementById("tel-val-2");
    telLabel3 = document.getElementById("tel-label-3");
    telVal3 = document.getElementById("tel-val-3");
    telFormula = document.getElementById("tel-formula");
    constructor(callbacks) {
      this.callbacks = callbacks;
      this.startBtn.disabled = true;
      this.bindEvents();
    }
    setReady() {
      this.startBtn.disabled = false;
    }
    bindEvents() {
      this.startBtn.addEventListener("click", () => {
        workshopAudio.unlockAndStartBgm();
        workshopAudio.play("gear_clunk", 1.1);
        this.callbacks.onStartGame();
      });
      this.testBtn.addEventListener("click", () => {
        workshopAudio.unlockAndStartBgm();
        this.callbacks.onTestRig();
      });
      this.resetBtn.addEventListener("click", () => {
        workshopAudio.unlockAndStartBgm();
        this.callbacks.onResetRig();
      });
      this.muteBtn.addEventListener("click", () => {
        const muted = workshopAudio.toggleMute();
        this.muteBtn.textContent = muted ? "SFX Off" : "SFX On";
      });
      this.challengesBtn.addEventListener("click", () => {
        workshopAudio.play("ratchet_click", 1, 0.65);
        this.challengesModal.classList.remove("hidden");
      });
      this.closeChallengesBtn.addEventListener("click", () => {
        this.challengesModal.classList.add("hidden");
      });
      this.blueprintsBtn.addEventListener("click", () => {
        workshopAudio.play("ratchet_click", 1, 0.65);
        this.blueprintsModal.classList.remove("hidden");
      });
      this.closeBlueprintsBtn.addEventListener("click", () => {
        this.blueprintsModal.classList.add("hidden");
      });
      this.replayRigBtn.addEventListener("click", () => {
        this.certifiedModal.classList.add("hidden");
      });
      this.nextRigBtn.addEventListener("click", () => {
        this.certifiedModal.classList.add("hidden");
        this.callbacks.onNextChallenge();
      });
    }
    showGameplay() {
      this.titleOverlay.classList.add("hidden");
      this.hudRoot.classList.remove("hidden");
      this.muteBtn.textContent = workshopAudio.isMuted() ? "SFX Off" : "SFX On";
    }
    getRigControlsContainer() {
      return this.rigControlsEl;
    }
    updateChallengeHeader(challenge, save) {
      const discNames = {
        pulley: "PULLEYS",
        lever: "LEVERS",
        gears: "GEAR TRAIN",
        hydraulic: "HYDRAULICS"
      };
      this.disciplineTag.textContent = discNames[challenge.discipline];
      this.challengeTitle.textContent = challenge.title;
      this.challengeGoal.textContent = challenge.goalSummary;
      this.updateProgressCounters(save, challenge.index);
    }
    updateProgressCounters(save, currentIndex) {
      this.scorePill.textContent = `RIGS ${save.completedIds.length}/${CHALLENGES.length}`;
      this.bpCount.textContent = `(${save.unlockedBlueprints.length}/${BLUEPRINTS.length})`;
      this.renderChallengeModal(save, currentIndex);
      this.renderBlueprintModal(save);
    }
    updateTelemetry(tel) {
      this.telLabel1.textContent = tel.label1;
      this.telVal1.textContent = tel.val1;
      this.telVal1.className = `telemetry-val ${tel.tone1 === "good" ? "good" : tel.tone1 === "warn" ? "warn" : ""}`;
      this.telLabel2.textContent = tel.label2;
      this.telVal2.textContent = tel.val2;
      this.telVal2.className = `telemetry-val ${tel.tone2 === "good" ? "good" : tel.tone2 === "warn" ? "warn" : ""}`;
      this.telLabel3.textContent = tel.label3;
      this.telVal3.textContent = tel.val3;
      this.telVal3.className = `telemetry-val ${tel.tone3 === "good" ? "good" : tel.tone3 === "warn" ? "warn" : ""}`;
      this.telFormula.textContent = tel.formula;
    }
    showToast(message, tone = "info", durationMs = 3400) {
      this.statusBanner.textContent = message;
      this.statusBanner.className = tone;
      this.statusBanner.classList.remove("hidden");
      if (this.toastTimer !== null) {
        window.clearTimeout(this.toastTimer);
      }
      this.toastTimer = window.setTimeout(() => {
        this.statusBanner.classList.add("hidden");
        this.toastTimer = null;
      }, durationMs);
    }
    showCertifiedModal(headline, detail, newlyUnlockedBp, hasNext) {
      this.certifiedTitle.textContent = headline;
      this.certifiedSummary.textContent = detail;
      if (newlyUnlockedBp) {
        this.certifiedBpNote.textContent = `NEW VINTAGE BLUEPRINT UNLOCKED: ${newlyUnlockedBp.title} (${newlyUnlockedBp.year})!`;
        this.certifiedBpNote.classList.remove("hidden");
      } else {
        this.certifiedBpNote.classList.add("hidden");
      }
      this.nextRigBtn.textContent = hasNext ? "Next Challenge" : "All 12 Rigs Certified!";
      this.certifiedModal.classList.remove("hidden");
    }
    renderChallengeModal(save, currentIndex) {
      this.challengeGrid.innerHTML = "";
      const doneSet = new Set(save.completedIds);
      for (const ch of CHALLENGES) {
        const done = doneSet.has(ch.id);
        const card = document.createElement("button");
        card.type = "button";
        card.className = `challenge-card ${done ? "done" : ""} ${ch.index === currentIndex ? "current" : ""}`;
        card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <span class="discipline-tag">${ch.discipline.toUpperCase()}</span>
          <span style="font-family:var(--font-mono); font-size:11px; color:${done ? "var(--emerald)" : "var(--text-muted)"};">
            ${done ? "CERTIFIED" : "OPEN"}
          </span>
        </div>
        <div style="font-weight:700; font-size:14px; color:#fff;">${ch.title}</div>
        <div style="font-size:12px; color:#b6cde3; line-height:1.3;">${ch.goalSummary}</div>
      `;
        card.addEventListener("click", () => {
          this.challengesModal.classList.add("hidden");
          workshopAudio.play("gear_clunk", 1.05, 0.7);
          this.callbacks.onSelectChallenge(ch.index);
        });
        this.challengeGrid.appendChild(card);
      }
    }
    renderBlueprintModal(save) {
      this.bpGrid.innerHTML = "";
      const unlockedSet = new Set(save.unlockedBlueprints);
      for (const bp of BLUEPRINTS) {
        const unlocked = unlockedSet.has(bp.id);
        const card = document.createElement("div");
        card.className = `bp-card ${unlocked ? "" : "locked"}`;
        card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <strong style="color:${unlocked ? "#e0f2fe" : "#94a3b8"}; font-size:15px;">${bp.title}</strong>
          <span class="discipline-tag">${unlocked ? bp.year : `LOCKED (${save.completedIds.length}/${bp.unlockCount})`}</span>
        </div>
        <div class="bp-schematic">${this.getSchematicSvg(bp.discipline, unlocked)}</div>
        <div style="font-family:var(--font-mono); font-size:11.5px; color:#7dd3fc;">${unlocked ? bp.formula : "Complete more workshop rigs to unlock schematic."}</div>
        <div style="font-size:12.5px; color:#cbd5e1; line-height:1.35;">${unlocked ? bp.description : `Requires ${bp.unlockCount} certified rigs.`}</div>
      `;
        this.bpGrid.appendChild(card);
      }
    }
    getSchematicSvg(discipline, unlocked) {
      const stroke = unlocked ? "#7dd3fc" : "#64748b";
      if (discipline === "pulley") {
        return `<svg width="180" height="76" viewBox="0 0 180 76" fill="none" stroke="${stroke}" stroke-width="2">
        <line x1="20" y1="10" x2="160" y2="10" />
        <circle cx="70" cy="24" r="10" /><circle cx="100" cy="24" r="10" />
        <circle cx="85" cy="52" r="10" />
        <line x1="60" y1="24" x2="75" y2="52" /><line x1="80" y1="24" x2="95" y2="52" />
        <line x1="110" y1="24" x2="132" y2="66" stroke-dasharray="4 2" />
        <rect x="70" y="62" width="30" height="10" />
      </svg>`;
      }
      if (discipline === "lever") {
        return `<svg width="180" height="76" viewBox="0 0 180 76" fill="none" stroke="${stroke}" stroke-width="2">
        <polygon points="62,66 74,44 86,66" />
        <line x1="22" y1="44" x2="162" y2="32" stroke-width="3" />
        <rect x="24" y="28" width="22" height="14" />
        <line x1="146" y1="34" x2="146" y2="62" stroke-dasharray="4 2" />
      </svg>`;
      }
      if (discipline === "gears") {
        return `<svg width="180" height="76" viewBox="0 0 180 76" fill="none" stroke="${stroke}" stroke-width="2">
        <circle cx="48" cy="38" r="22" /><circle cx="48" cy="38" r="6" />
        <circle cx="90" cy="38" r="18" /><circle cx="90" cy="38" r="5" />
        <circle cx="126" cy="38" r="14" /><circle cx="126" cy="38" r="4" />
      </svg>`;
      }
      return `<svg width="180" height="76" viewBox="0 0 180 76" fill="none" stroke="${stroke}" stroke-width="2">
      <path d="M36 16 V64 H144 V16" />
      <path d="M56 16 V48 H108 V16" />
      <line x1="36" y1="32" x2="56" y2="32" stroke-width="3" />
      <line x1="108" y1="26" x2="144" y2="26" stroke-width="3" />
      <circle cx="82" cy="24" r="11" /><line x1="82" y1="24" x2="89" y2="18" />
    </svg>`;
    }
  };

  // src/main.ts
  async function bootstrap() {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    let saveData = { ...DEFAULT_SAVE };
    try {
      saveData = await loadWorkshopSave();
    } catch {
      saveData = { ...DEFAULT_SAVE };
    }
    void workshopAudio.init();
    const scene = new WorkshopScene();
    let screenState = "title";
    let currentIndex = saveData.currentChallengeIndex;
    const hud = new HudController({
      onStartGame: () => {
        screenState = "playing";
        hud.showGameplay();
        selectChallenge(currentIndex);
      },
      onSelectChallenge: (idx) => {
        selectChallenge(idx);
      },
      onTestRig: () => {
        runTestRig();
      },
      onResetRig: () => {
        scene.resetActiveRig();
        syncWindowState();
        hud.showToast("Rig reset to starting bench configuration.", "info", 2200);
      },
      onNextChallenge: () => {
        const next = (currentIndex + 1) % CHALLENGES.length;
        selectChallenge(next);
      }
    });
    function syncWindowState() {
      const ch = CHALLENGES[currentIndex];
      if (!window.game) return;
      window.game.state.screen = screenState;
      window.game.state.score = saveData.score;
      window.game.state.challengeId = ch.id;
      window.game.state.challengeIndex = currentIndex;
      window.game.state.discipline = ch.discipline;
      window.game.state.completedCount = saveData.completedIds.length;
      window.game.state.unlockedBlueprints = saveData.unlockedBlueprints.length;
      window.game.state.jammed = scene.isJammed();
    }
    function selectChallenge(index) {
      currentIndex = Math.max(0, Math.min(CHALLENGES.length - 1, index));
      saveData.currentChallengeIndex = currentIndex;
      const ch = CHALLENGES[currentIndex];
      scene.enterWorkshop(ch);
      hud.updateChallengeHeader(ch, saveData);
      const rig = scene.getActiveRig();
      if (rig) {
        rig.buildControls(hud.getRigControlsContainer(), () => {
          hud.updateTelemetry(rig.getTelemetry());
          syncWindowState();
        });
        hud.updateTelemetry(rig.getTelemetry());
      }
      hud.showToast(ch.tip, "info", 4200);
      syncWindowState();
    }
    function runTestRig() {
      const res = scene.testActiveRig();
      if (!res) return;
      syncWindowState();
      if (!res.passed) {
        hud.showToast(`${res.headline} \u2014 ${res.detail}`, "error", 4200);
        return;
      }
      const ch = CHALLENGES[currentIndex];
      const alreadyDone = saveData.completedIds.includes(ch.id);
      if (!alreadyDone) {
        saveData.completedIds.push(ch.id);
        saveData.score += 100;
      }
      let newlyUnlockedBp = null;
      for (const bp of BLUEPRINTS) {
        if (saveData.completedIds.length >= bp.unlockCount && !saveData.unlockedBlueprints.includes(bp.id)) {
          saveData.unlockedBlueprints.push(bp.id);
          newlyUnlockedBp = bp;
        }
      }
      if (newlyUnlockedBp) {
        workshopAudio.play("blueprint_unlock", 1, 0.9);
      } else {
        workshopAudio.play("success_chime", 1, 0.9);
      }
      hud.updateProgressCounters(saveData, currentIndex);
      void saveWorkshopProgress(saveData);
      syncWindowState();
      hud.showToast(res.headline, "success", 2600);
      const hasNext = currentIndex < CHALLENGES.length - 1;
      window.setTimeout(() => {
        hud.showCertifiedModal(res.headline, res.detail, newlyUnlockedBp, hasNext);
      }, 550);
    }
    scene.setCallbacks({
      onSceneReady: () => {
        hud.setReady();
      },
      onTelemetryChanged: (tel) => {
        hud.updateTelemetry(tel);
      }
    });
    const game = new import_phaser6.default.Game({
      type: import_phaser6.default.AUTO,
      parent: "game-container",
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: "#101923",
      scale: {
        mode: import_phaser6.default.Scale.RESIZE,
        autoCenter: import_phaser6.default.Scale.NO_CENTER
      },
      render: {
        antialias: true,
        mipmapFilter: "LINEAR_MIPMAP_LINEAR"
      },
      scene: [scene]
    });
    game.canvas?.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
    });
    bindWorkshopAutoSave(() => ({ ...saveData }));
    window.game = {
      state: {
        screen: screenState,
        score: saveData.score,
        lives: 3,
        challengeId: CHALLENGES[currentIndex].id,
        challengeIndex: currentIndex,
        discipline: CHALLENGES[currentIndex].discipline,
        completedCount: saveData.completedIds.length,
        unlockedBlueprints: saveData.unlockedBlueprints.length,
        jammed: false,
        player: { x: 0, y: 0 }
      },
      sim(seconds) {
        scene.stepSim(seconds);
      },
      pause() {
        scene.setPaused(true);
      },
      resume() {
        scene.setPaused(false);
      },
      selectChallenge(index) {
        if (screenState === "title") {
          screenState = "playing";
          hud.showGameplay();
        }
        selectChallenge(index);
      },
      testRig() {
        runTestRig();
      },
      resetRig() {
        scene.resetActiveRig();
        syncWindowState();
      }
    };
  }
  void bootstrap();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLVNmRGI4ZS9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uL3NyYy9tYWluLnRzIiwgIi4uL3NyYy9kYXRhL2NoYWxsZW5nZXMudHMiLCAiLi4vc3JjL3NjZW5lcy9Xb3Jrc2hvcFNjZW5lLnRzIiwgIi4uL3NyYy9yaWdzL0dlYXJSaWcudHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9zeXN0ZW1zL2F1ZGlvLnRzIiwgIi4uL3NyYy9yaWdzL0h5ZHJhdWxpY1JpZy50cyIsICIuLi9zcmMvcmlncy9MZXZlclJpZy50cyIsICIuLi9zcmMvcmlncy9QdWxsZXlSaWcudHMiLCAiLi4vc3JjL3N5c3RlbXMvc3RvcmFnZS50cyIsICIuLi9zcmMvdWkvSHVkQ29udHJvbGxlci50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsibW9kdWxlLmV4cG9ydHMgPSBnbG9iYWxUaGlzLlBoYXNlcjtcbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBCTFVFUFJJTlRTLCBDSEFMTEVOR0VTIH0gZnJvbSAnLi9kYXRhL2NoYWxsZW5nZXMnO1xuaW1wb3J0IHsgV29ya3Nob3BTY2VuZSB9IGZyb20gJy4vc2NlbmVzL1dvcmtzaG9wU2NlbmUnO1xuaW1wb3J0IHsgd29ya3Nob3BBdWRpbyB9IGZyb20gJy4vc3lzdGVtcy9hdWRpbyc7XG5pbXBvcnQgeyBiaW5kV29ya3Nob3BBdXRvU2F2ZSwgREVGQVVMVF9TQVZFLCBsb2FkV29ya3Nob3BTYXZlLCBzYXZlV29ya3Nob3BQcm9ncmVzcyB9IGZyb20gJy4vc3lzdGVtcy9zdG9yYWdlJztcbmltcG9ydCB0eXBlIHsgQmx1ZXByaW50RGVmLCBTYXZlRGF0YSB9IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHsgSHVkQ29udHJvbGxlciB9IGZyb20gJy4vdWkvSHVkQ29udHJvbGxlcic7XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3RzdHJhcCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRvY3VtZW50LmZvbnRzPy5yZWFkeSkge1xuICAgIGF3YWl0IGRvY3VtZW50LmZvbnRzLnJlYWR5O1xuICB9XG5cbiAgbGV0IHNhdmVEYXRhOiBTYXZlRGF0YSA9IHsgLi4uREVGQVVMVF9TQVZFIH07XG4gIHRyeSB7XG4gICAgc2F2ZURhdGEgPSBhd2FpdCBsb2FkV29ya3Nob3BTYXZlKCk7XG4gIH0gY2F0Y2gge1xuICAgIHNhdmVEYXRhID0geyAuLi5ERUZBVUxUX1NBVkUgfTtcbiAgfVxuXG4gIC8vIFN0YXJ0IHByZWxvYWRpbmcgYXVkaW8gaW1tZWRpYXRlbHkgKHVubG9ja3MgY2xlYW5seSBvbiBmaXJzdCB1c2VyIGdlc3R1cmUpXG4gIHZvaWQgd29ya3Nob3BBdWRpby5pbml0KCk7XG5cbiAgY29uc3Qgc2NlbmUgPSBuZXcgV29ya3Nob3BTY2VuZSgpO1xuICBsZXQgc2NyZWVuU3RhdGU6ICd0aXRsZScgfCAncGxheWluZycgfCAnZ2FtZW92ZXInID0gJ3RpdGxlJztcbiAgbGV0IGN1cnJlbnRJbmRleCA9IHNhdmVEYXRhLmN1cnJlbnRDaGFsbGVuZ2VJbmRleDtcblxuICBjb25zdCBodWQgPSBuZXcgSHVkQ29udHJvbGxlcih7XG4gICAgb25TdGFydEdhbWU6ICgpID0+IHtcbiAgICAgIHNjcmVlblN0YXRlID0gJ3BsYXlpbmcnO1xuICAgICAgaHVkLnNob3dHYW1lcGxheSgpO1xuICAgICAgc2VsZWN0Q2hhbGxlbmdlKGN1cnJlbnRJbmRleCk7XG4gICAgfSxcbiAgICBvblNlbGVjdENoYWxsZW5nZTogKGlkeDogbnVtYmVyKSA9PiB7XG4gICAgICBzZWxlY3RDaGFsbGVuZ2UoaWR4KTtcbiAgICB9LFxuICAgIG9uVGVzdFJpZzogKCkgPT4ge1xuICAgICAgcnVuVGVzdFJpZygpO1xuICAgIH0sXG4gICAgb25SZXNldFJpZzogKCkgPT4ge1xuICAgICAgc2NlbmUucmVzZXRBY3RpdmVSaWcoKTtcbiAgICAgIHN5bmNXaW5kb3dTdGF0ZSgpO1xuICAgICAgaHVkLnNob3dUb2FzdCgnUmlnIHJlc2V0IHRvIHN0YXJ0aW5nIGJlbmNoIGNvbmZpZ3VyYXRpb24uJywgJ2luZm8nLCAyMjAwKTtcbiAgICB9LFxuICAgIG9uTmV4dENoYWxsZW5nZTogKCkgPT4ge1xuICAgICAgY29uc3QgbmV4dCA9IChjdXJyZW50SW5kZXggKyAxKSAlIENIQUxMRU5HRVMubGVuZ3RoO1xuICAgICAgc2VsZWN0Q2hhbGxlbmdlKG5leHQpO1xuICAgIH0sXG4gIH0pO1xuXG4gIGZ1bmN0aW9uIHN5bmNXaW5kb3dTdGF0ZSgpOiB2b2lkIHtcbiAgICBjb25zdCBjaCA9IENIQUxMRU5HRVNbY3VycmVudEluZGV4XTtcbiAgICBpZiAoIXdpbmRvdy5nYW1lKSByZXR1cm47XG4gICAgd2luZG93LmdhbWUuc3RhdGUuc2NyZWVuID0gc2NyZWVuU3RhdGU7XG4gICAgd2luZG93LmdhbWUuc3RhdGUuc2NvcmUgPSBzYXZlRGF0YS5zY29yZTtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5jaGFsbGVuZ2VJZCA9IGNoLmlkO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLmNoYWxsZW5nZUluZGV4ID0gY3VycmVudEluZGV4O1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLmRpc2NpcGxpbmUgPSBjaC5kaXNjaXBsaW5lO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLmNvbXBsZXRlZENvdW50ID0gc2F2ZURhdGEuY29tcGxldGVkSWRzLmxlbmd0aDtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS51bmxvY2tlZEJsdWVwcmludHMgPSBzYXZlRGF0YS51bmxvY2tlZEJsdWVwcmludHMubGVuZ3RoO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLmphbW1lZCA9IHNjZW5lLmlzSmFtbWVkKCk7XG4gIH1cblxuICBmdW5jdGlvbiBzZWxlY3RDaGFsbGVuZ2UoaW5kZXg6IG51bWJlcik6IHZvaWQge1xuICAgIGN1cnJlbnRJbmRleCA9IE1hdGgubWF4KDAsIE1hdGgubWluKENIQUxMRU5HRVMubGVuZ3RoIC0gMSwgaW5kZXgpKTtcbiAgICBzYXZlRGF0YS5jdXJyZW50Q2hhbGxlbmdlSW5kZXggPSBjdXJyZW50SW5kZXg7XG4gICAgY29uc3QgY2ggPSBDSEFMTEVOR0VTW2N1cnJlbnRJbmRleF07XG4gICAgc2NlbmUuZW50ZXJXb3Jrc2hvcChjaCk7XG4gICAgaHVkLnVwZGF0ZUNoYWxsZW5nZUhlYWRlcihjaCwgc2F2ZURhdGEpO1xuXG4gICAgY29uc3QgcmlnID0gc2NlbmUuZ2V0QWN0aXZlUmlnKCk7XG4gICAgaWYgKHJpZykge1xuICAgICAgcmlnLmJ1aWxkQ29udHJvbHMoaHVkLmdldFJpZ0NvbnRyb2xzQ29udGFpbmVyKCksICgpID0+IHtcbiAgICAgICAgaHVkLnVwZGF0ZVRlbGVtZXRyeShyaWcuZ2V0VGVsZW1ldHJ5KCkpO1xuICAgICAgICBzeW5jV2luZG93U3RhdGUoKTtcbiAgICAgIH0pO1xuICAgICAgaHVkLnVwZGF0ZVRlbGVtZXRyeShyaWcuZ2V0VGVsZW1ldHJ5KCkpO1xuICAgIH1cbiAgICBodWQuc2hvd1RvYXN0KGNoLnRpcCwgJ2luZm8nLCA0MjAwKTtcbiAgICBzeW5jV2luZG93U3RhdGUoKTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHJ1blRlc3RSaWcoKTogdm9pZCB7XG4gICAgY29uc3QgcmVzID0gc2NlbmUudGVzdEFjdGl2ZVJpZygpO1xuICAgIGlmICghcmVzKSByZXR1cm47XG4gICAgc3luY1dpbmRvd1N0YXRlKCk7XG5cbiAgICBpZiAoIXJlcy5wYXNzZWQpIHtcbiAgICAgIGh1ZC5zaG93VG9hc3QoYCR7cmVzLmhlYWRsaW5lfSBcdTIwMTQgJHtyZXMuZGV0YWlsfWAsICdlcnJvcicsIDQyMDApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IGNoID0gQ0hBTExFTkdFU1tjdXJyZW50SW5kZXhdO1xuICAgIGNvbnN0IGFscmVhZHlEb25lID0gc2F2ZURhdGEuY29tcGxldGVkSWRzLmluY2x1ZGVzKGNoLmlkKTtcbiAgICBpZiAoIWFscmVhZHlEb25lKSB7XG4gICAgICBzYXZlRGF0YS5jb21wbGV0ZWRJZHMucHVzaChjaC5pZCk7XG4gICAgICBzYXZlRGF0YS5zY29yZSArPSAxMDA7XG4gICAgfVxuXG4gICAgbGV0IG5ld2x5VW5sb2NrZWRCcDogQmx1ZXByaW50RGVmIHwgbnVsbCA9IG51bGw7XG4gICAgZm9yIChjb25zdCBicCBvZiBCTFVFUFJJTlRTKSB7XG4gICAgICBpZiAoc2F2ZURhdGEuY29tcGxldGVkSWRzLmxlbmd0aCA+PSBicC51bmxvY2tDb3VudCAmJiAhc2F2ZURhdGEudW5sb2NrZWRCbHVlcHJpbnRzLmluY2x1ZGVzKGJwLmlkKSkge1xuICAgICAgICBzYXZlRGF0YS51bmxvY2tlZEJsdWVwcmludHMucHVzaChicC5pZCk7XG4gICAgICAgIG5ld2x5VW5sb2NrZWRCcCA9IGJwO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmIChuZXdseVVubG9ja2VkQnApIHtcbiAgICAgIHdvcmtzaG9wQXVkaW8ucGxheSgnYmx1ZXByaW50X3VubG9jaycsIDEuMCwgMC45KTtcbiAgICB9IGVsc2Uge1xuICAgICAgd29ya3Nob3BBdWRpby5wbGF5KCdzdWNjZXNzX2NoaW1lJywgMS4wLCAwLjkpO1xuICAgIH1cblxuICAgIGh1ZC51cGRhdGVQcm9ncmVzc0NvdW50ZXJzKHNhdmVEYXRhLCBjdXJyZW50SW5kZXgpO1xuICAgIHZvaWQgc2F2ZVdvcmtzaG9wUHJvZ3Jlc3Moc2F2ZURhdGEpO1xuICAgIHN5bmNXaW5kb3dTdGF0ZSgpO1xuXG4gICAgaHVkLnNob3dUb2FzdChyZXMuaGVhZGxpbmUsICdzdWNjZXNzJywgMjYwMCk7XG4gICAgY29uc3QgaGFzTmV4dCA9IGN1cnJlbnRJbmRleCA8IENIQUxMRU5HRVMubGVuZ3RoIC0gMTtcbiAgICB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBodWQuc2hvd0NlcnRpZmllZE1vZGFsKHJlcy5oZWFkbGluZSwgcmVzLmRldGFpbCwgbmV3bHlVbmxvY2tlZEJwLCBoYXNOZXh0KTtcbiAgICB9LCA1NTApO1xuICB9XG5cbiAgc2NlbmUuc2V0Q2FsbGJhY2tzKHtcbiAgICBvblNjZW5lUmVhZHk6ICgpID0+IHtcbiAgICAgIGh1ZC5zZXRSZWFkeSgpO1xuICAgIH0sXG4gICAgb25UZWxlbWV0cnlDaGFuZ2VkOiAodGVsKSA9PiB7XG4gICAgICBodWQudXBkYXRlVGVsZW1ldHJ5KHRlbCk7XG4gICAgfSxcbiAgfSk7XG5cbiAgY29uc3QgZ2FtZSA9IG5ldyBQaGFzZXIuR2FtZSh7XG4gICAgdHlwZTogUGhhc2VyLkFVVE8sXG4gICAgcGFyZW50OiAnZ2FtZS1jb250YWluZXInLFxuICAgIHdpZHRoOiB3aW5kb3cuaW5uZXJXaWR0aCxcbiAgICBoZWlnaHQ6IHdpbmRvdy5pbm5lckhlaWdodCxcbiAgICBiYWNrZ3JvdW5kQ29sb3I6ICcjMTAxOTIzJyxcbiAgICBzY2FsZToge1xuICAgICAgbW9kZTogUGhhc2VyLlNjYWxlLlJFU0laRSxcbiAgICAgIGF1dG9DZW50ZXI6IFBoYXNlci5TY2FsZS5OT19DRU5URVIsXG4gICAgfSxcbiAgICByZW5kZXI6IHtcbiAgICAgIGFudGlhbGlhczogdHJ1ZSxcbiAgICAgIG1pcG1hcEZpbHRlcjogJ0xJTkVBUl9NSVBNQVBfTElORUFSJyxcbiAgICB9LFxuICAgIHNjZW5lOiBbc2NlbmVdLFxuICB9KTtcblxuICAvLyBHdWFyZCBXZWJHTCBjb250ZXh0IGxvc3MgZ3JhY2VmdWxseVxuICBnYW1lLmNhbnZhcz8uYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChlKSA9PiB7XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICB9KTtcblxuICBiaW5kV29ya3Nob3BBdXRvU2F2ZSgoKSA9PiAoeyAuLi5zYXZlRGF0YSB9KSk7XG5cbiAgLy8gRXhwb3NlIGRldGVybWluaXN0aWMgd2luZG93LmdhbWUgaGFuZGxlIGZvciBwbGF5dGVzdGluZyAmIGluc3BlY3Rpb25cbiAgd2luZG93LmdhbWUgPSB7XG4gICAgc3RhdGU6IHtcbiAgICAgIHNjcmVlbjogc2NyZWVuU3RhdGUsXG4gICAgICBzY29yZTogc2F2ZURhdGEuc2NvcmUsXG4gICAgICBsaXZlczogMyxcbiAgICAgIGNoYWxsZW5nZUlkOiBDSEFMTEVOR0VTW2N1cnJlbnRJbmRleF0uaWQsXG4gICAgICBjaGFsbGVuZ2VJbmRleDogY3VycmVudEluZGV4LFxuICAgICAgZGlzY2lwbGluZTogQ0hBTExFTkdFU1tjdXJyZW50SW5kZXhdLmRpc2NpcGxpbmUsXG4gICAgICBjb21wbGV0ZWRDb3VudDogc2F2ZURhdGEuY29tcGxldGVkSWRzLmxlbmd0aCxcbiAgICAgIHVubG9ja2VkQmx1ZXByaW50czogc2F2ZURhdGEudW5sb2NrZWRCbHVlcHJpbnRzLmxlbmd0aCxcbiAgICAgIGphbW1lZDogZmFsc2UsXG4gICAgICBwbGF5ZXI6IHsgeDogMCwgeTogMCB9LFxuICAgIH0sXG4gICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgc2NlbmUuc3RlcFNpbShzZWNvbmRzKTtcbiAgICB9LFxuICAgIHBhdXNlKCkge1xuICAgICAgc2NlbmUuc2V0UGF1c2VkKHRydWUpO1xuICAgIH0sXG4gICAgcmVzdW1lKCkge1xuICAgICAgc2NlbmUuc2V0UGF1c2VkKGZhbHNlKTtcbiAgICB9LFxuICAgIHNlbGVjdENoYWxsZW5nZShpbmRleDogbnVtYmVyKSB7XG4gICAgICBpZiAoc2NyZWVuU3RhdGUgPT09ICd0aXRsZScpIHtcbiAgICAgICAgc2NyZWVuU3RhdGUgPSAncGxheWluZyc7XG4gICAgICAgIGh1ZC5zaG93R2FtZXBsYXkoKTtcbiAgICAgIH1cbiAgICAgIHNlbGVjdENoYWxsZW5nZShpbmRleCk7XG4gICAgfSxcbiAgICB0ZXN0UmlnKCkge1xuICAgICAgcnVuVGVzdFJpZygpO1xuICAgIH0sXG4gICAgcmVzZXRSaWcoKSB7XG4gICAgICBzY2VuZS5yZXNldEFjdGl2ZVJpZygpO1xuICAgICAgc3luY1dpbmRvd1N0YXRlKCk7XG4gICAgfSxcbiAgfTtcbn1cblxudm9pZCBib290c3RyYXAoKTtcbiIsICJpbXBvcnQgdHlwZSB7IEJsdWVwcmludERlZiwgQ2hhbGxlbmdlRGVmIH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgQ0hBTExFTkdFUzogQ2hhbGxlbmdlRGVmW10gPSBbXG4gIC8vID09PSBESVNDSVBMSU5FIDE6IEJMT0NLLUFORC1UQUNLTEUgUFVMTEVZUyA9PT1cbiAge1xuICAgIGlkOiAncHVsbGV5XzEnLFxuICAgIGluZGV4OiAwLFxuICAgIGRpc2NpcGxpbmU6ICdwdWxsZXknLFxuICAgIHRpdGxlOiAnMS4gRW5naW5lIEhvaXN0IEJhc2ljcycsXG4gICAgZ29hbFN1bW1hcnk6ICdMaWZ0IDIwMCBsYnMgdXNpbmcgYXQgbW9zdCAxMDAgbGJzIHB1bGwgZm9yY2UnLFxuICAgIHRpcDogJ0NvdW50IG9ubHkgdGhlIHJvcGUgc3RyYW5kcyBkaXJlY3RseSBzdXBwb3J0aW5nIHRoZSBtb3ZhYmxlIGxvYWQgYmxvY2sgKE1BID0gTikuJyxcbiAgICBmb3JtdWxhTGFiZWw6ICdNQSA9IFN1cHBvcnRpbmcgU3RyYW5kcyB8IEZfaW4gPSBMb2FkIC8gTUEnLFxuICAgIHB1bGxleToge1xuICAgICAgdGFyZ2V0V2VpZ2h0TGJzOiAyMDAsXG4gICAgICBtYXhFZmZvcnRMYnM6IDEwMCxcbiAgICAgIGluaXRpYWxTdHJhbmRzOiAxLFxuICAgICAgaW5pdGlhbEVmZm9ydExiczogMTAwLFxuICAgIH0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ3B1bGxleV8yJyxcbiAgICBpbmRleDogMSxcbiAgICBkaXNjaXBsaW5lOiAncHVsbGV5JyxcbiAgICB0aXRsZTogJzIuIFRyYW5zbWlzc2lvbiBQdWxsJyxcbiAgICBnb2FsU3VtbWFyeTogJ0xpZnQgNDUwIGxicyB1c2luZyBhdCBtb3N0IDE1MCBsYnMgcHVsbCBmb3JjZScsXG4gICAgdGlwOiAnQW5jaG9yaW5nIHRoZSBzdGFuZGluZyBlbmQgdG8gdGhlIG1vdmFibGUgYmxvY2sgZ2l2ZXMgYW4gb2RkIG51bWJlciBvZiBzdXBwb3J0aW5nIHN0cmFuZHMgKDMgc3RyYW5kcyA9IDM6MSBNQSkuJyxcbiAgICBmb3JtdWxhTGFiZWw6ICdNQSA9IFN1cHBvcnRpbmcgU3RyYW5kcyB8IDQ1MCAvIDMgPSAxNTAgbGJzJyxcbiAgICBwdWxsZXk6IHtcbiAgICAgIHRhcmdldFdlaWdodExiczogNDUwLFxuICAgICAgbWF4RWZmb3J0TGJzOiAxNTAsXG4gICAgICBpbml0aWFsU3RyYW5kczogMixcbiAgICAgIGluaXRpYWxFZmZvcnRMYnM6IDE1MCxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6ICdwdWxsZXlfMycsXG4gICAgaW5kZXg6IDIsXG4gICAgZGlzY2lwbGluZTogJ3B1bGxleScsXG4gICAgdGl0bGU6ICczLiBIZWF2eSBWOCBCbG9jaycsXG4gICAgZ29hbFN1bW1hcnk6ICdMaWZ0IDcyMCBsYnMgdXNpbmcgYXQgbW9zdCAxMjAgbGJzIHB1bGwgZm9yY2UnLFxuICAgIHRpcDogJ1JpZyBhIHRyaXBsZS1zaGVhdmUgYmxvY2sgYW5kIHRhY2tsZSBmb3IgNiBzdXBwb3J0aW5nIHN0cmFuZHMgKE1BID0gNikuJyxcbiAgICBmb3JtdWxhTGFiZWw6ICdNQSA9IDYgU3RyYW5kcyB8IDcyMCAvIDYgPSAxMjAgbGJzJyxcbiAgICBwdWxsZXk6IHtcbiAgICAgIHRhcmdldFdlaWdodExiczogNzIwLFxuICAgICAgbWF4RWZmb3J0TGJzOiAxMjAsXG4gICAgICBpbml0aWFsU3RyYW5kczogMixcbiAgICAgIGluaXRpYWxFZmZvcnRMYnM6IDEyMCxcbiAgICB9LFxuICB9LFxuXG4gIC8vID09PSBESVNDSVBMSU5FIDI6IExFVkVSIENMQVNTRVMgPT09XG4gIHtcbiAgICBpZDogJ2xldmVyXzEnLFxuICAgIGluZGV4OiAzLFxuICAgIGRpc2NpcGxpbmU6ICdsZXZlcicsXG4gICAgdGl0bGU6ICc0LiBDcm93YmFyIFByeSAoMXN0IENsYXNzKScsXG4gICAgZ29hbFN1bW1hcnk6ICcxc3QtQ2xhc3MgTGV2ZXI6IExpZnQgMzAwIGxicyB3aXRoIG1heCAxMDAgbGJzIGVmZm9ydCcsXG4gICAgdGlwOiAnSW4gYSAxc3QtQ2xhc3MgbGV2ZXIsIHRoZSBGdWxjcnVtIHNpdHMgYmV0d2VlbiBMb2FkIGFuZCBFZmZvcnQuIFBsYWNlIHRoZSBmdWxjcnVtIGNsb3NlIHRvIHRoZSBsb2FkIGZvciBNQSA+PSAzLicsXG4gICAgZm9ybXVsYUxhYmVsOiAnTUEgPSBFZmZvcnQgQXJtIC8gTG9hZCBBcm0gPj0gMy4wJyxcbiAgICBsZXZlcjoge1xuICAgICAgdGFyZ2V0V2VpZ2h0TGJzOiAzMDAsXG4gICAgICBtYXhFZmZvcnRMYnM6IDEwMCxcbiAgICAgIHJlcXVpcmVkQ2xhc3M6IDEsXG4gICAgICByZXF1aXJlZE1pbk1BOiAzLFxuICAgICAgaW5pdGlhbEZ1bGNydW06IDUsXG4gICAgICBpbml0aWFsTG9hZDogMixcbiAgICAgIGluaXRpYWxFZmZvcnQ6IDgsXG4gICAgICBpbml0aWFsRWZmb3J0TGJzOiAxMDAsXG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiAnbGV2ZXJfMicsXG4gICAgaW5kZXg6IDQsXG4gICAgZGlzY2lwbGluZTogJ2xldmVyJyxcbiAgICB0aXRsZTogJzUuIFdoZWVsYmFycm93IExpZnQgKDJuZCBDbGFzcyknLFxuICAgIGdvYWxTdW1tYXJ5OiAnMm5kLUNsYXNzIExldmVyOiBMaWZ0IDQwMCBsYnMgd2l0aCBtYXggMTAwIGxicyBlZmZvcnQnLFxuICAgIHRpcDogJ0luIGEgMm5kLUNsYXNzIGxldmVyLCB0aGUgTG9hZCBzaXRzIGJldHdlZW4gdGhlIEZ1bGNydW0gYW5kIEVmZm9ydC4gRWZmb3J0IGFsd2F5cyBwdWxscyBVUCB3aXRoIE1BID4gMS4nLFxuICAgIGZvcm11bGFMYWJlbDogJzJuZCBDbGFzczogRiAtLSBMIC0tIEUgfCBNQSA9IGRfRSAvIGRfTCA+PSA0LjAnLFxuICAgIGxldmVyOiB7XG4gICAgICB0YXJnZXRXZWlnaHRMYnM6IDQwMCxcbiAgICAgIG1heEVmZm9ydExiczogMTAwLFxuICAgICAgcmVxdWlyZWRDbGFzczogMixcbiAgICAgIHJlcXVpcmVkTWluTUE6IDQsXG4gICAgICBpbml0aWFsRnVsY3J1bTogMSxcbiAgICAgIGluaXRpYWxMb2FkOiA1LFxuICAgICAgaW5pdGlhbEVmZm9ydDogOSxcbiAgICAgIGluaXRpYWxFZmZvcnRMYnM6IDEwMCxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6ICdsZXZlcl8zJyxcbiAgICBpbmRleDogNSxcbiAgICBkaXNjaXBsaW5lOiAnbGV2ZXInLFxuICAgIHRpdGxlOiAnNi4gRm9yZ2UgVG9uZ3MgKDNyZCBDbGFzcyknLFxuICAgIGdvYWxTdW1tYXJ5OiAnM3JkLUNsYXNzIExldmVyOiBNb3ZlIDYwIGxicyBhdCAzeCB0aXAgc3BlZWQgKE1BIDw9IDAuMzQpJyxcbiAgICB0aXA6ICdJbiBhIDNyZC1DbGFzcyBsZXZlciwgRWZmb3J0IHNpdHMgYmV0d2VlbiBGdWxjcnVtIGFuZCBMb2FkLiBZb3UgdHJhZGUgZm9yY2UgZm9yIHNwZWVkICYgcmVhY2ghJyxcbiAgICBmb3JtdWxhTGFiZWw6ICczcmQgQ2xhc3M6IEYgLS0gRSAtLSBMIHwgU3BlZWQgUmF0aW8gPSBkX0wgLyBkX0UgPj0gMy4wJyxcbiAgICBsZXZlcjoge1xuICAgICAgdGFyZ2V0V2VpZ2h0TGJzOiA2MCxcbiAgICAgIG1heEVmZm9ydExiczogMTgwLFxuICAgICAgcmVxdWlyZWRDbGFzczogMyxcbiAgICAgIHJlcXVpcmVkTWF4TUE6IDAuMzUsXG4gICAgICBpbml0aWFsRnVsY3J1bTogMSxcbiAgICAgIGluaXRpYWxMb2FkOiA5LFxuICAgICAgaW5pdGlhbEVmZm9ydDogNSxcbiAgICAgIGluaXRpYWxFZmZvcnRMYnM6IDE4MCxcbiAgICB9LFxuICB9LFxuXG4gIC8vID09PSBESVNDSVBMSU5FIDM6IEdFQVIgVFJBSU5TID09PVxuICB7XG4gICAgaWQ6ICdnZWFyc18xJyxcbiAgICBpbmRleDogNixcbiAgICBkaXNjaXBsaW5lOiAnZ2VhcnMnLFxuICAgIHRpdGxlOiAnNy4gVHJpcGxlLVNwZWVkIE92ZXJkcml2ZScsXG4gICAgZ29hbFN1bW1hcnk6ICdTcGluIE91dHB1dCBTaGFmdCBhdCAxODAgUlBNIENDVyAoSW5wdXQ6IDM2VCBAIDYwIFJQTSBDVyknLFxuICAgIHRpcDogJ0EgMzZUIGRyaXZlciBtZXNoaW5nIHdpdGggYSAxMlQgZ2VhciB0cmlwbGVzIHNwZWVkICgzNi8xMiA9IDN4KSBhbmQgcmV2ZXJzZXMgZGlyZWN0aW9uIHRvIENDVy4nLFxuICAgIGZvcm11bGFMYWJlbDogJ1JQTV9vdXQgPSBSUE1faW4gKiAoVF9pbiAvIFRfb3V0KScsXG4gICAgZ2VhcnM6IHtcbiAgICAgIGlucHV0VGVldGg6IDM2LFxuICAgICAgaW5wdXRScG06IDYwLFxuICAgICAgaW5wdXREaXI6ICdDVycsXG4gICAgICB0YXJnZXRScG06IDE4MCxcbiAgICAgIHRhcmdldERpcjogJ0NDVycsXG4gICAgICBhdmFpbGFibGVUZWV0aDogWzEyLCAxOCwgMjQsIDM2XSxcbiAgICAgIGRyaXZlclBlZzogeyBjb2w6IDEsIHJvdzogMSB9LFxuICAgICAgb3V0cHV0UGVnOiB7IGNvbDogMiwgcm93OiAxIH0sXG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiAnZ2VhcnNfMicsXG4gICAgaW5kZXg6IDcsXG4gICAgZGlzY2lwbGluZTogJ2dlYXJzJyxcbiAgICB0aXRsZTogJzguIElkbGVyIERpcmVjdGlvbiBNYXRjaCcsXG4gICAgZ29hbFN1bW1hcnk6ICdTcGluIE91dHB1dCBTaGFmdCBhdCAxMjAgUlBNIENXIChJbnB1dDogMjRUIEAgNjAgUlBNIENXKScsXG4gICAgdGlwOiAnUGxhY2UgYW4gaWRsZXIgZ2VhciBpbiB0aGUgbWlkZGxlIGNvbHVtbiB0byBmbGlwIHJvdGF0aW9uIGJhY2sgdG8gQ1cgd2l0aG91dCBjaGFuZ2luZyB0aGUgb3ZlcmFsbCByYXRpbyEnLFxuICAgIGZvcm11bGFMYWJlbDogJ09kZCBnZWFyIGNvdW50ID0gU2FtZSBEaXJlY3Rpb24gfCAyNFQgLT4gSWRsZXIgLT4gMTJUJyxcbiAgICBnZWFyczoge1xuICAgICAgaW5wdXRUZWV0aDogMjQsXG4gICAgICBpbnB1dFJwbTogNjAsXG4gICAgICBpbnB1dERpcjogJ0NXJyxcbiAgICAgIHRhcmdldFJwbTogMTIwLFxuICAgICAgdGFyZ2V0RGlyOiAnQ1cnLFxuICAgICAgYXZhaWxhYmxlVGVldGg6IFsxMiwgMTgsIDI0LCAzNl0sXG4gICAgICBkcml2ZXJQZWc6IHsgY29sOiAxLCByb3c6IDEgfSxcbiAgICAgIG91dHB1dFBlZzogeyBjb2w6IDMsIHJvdzogMSB9LFxuICAgIH0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ2dlYXJzXzMnLFxuICAgIGluZGV4OiA4LFxuICAgIGRpc2NpcGxpbmU6ICdnZWFycycsXG4gICAgdGl0bGU6ICc5LiBIZWF2eSBUb3JxdWUgUmVkdWN0aW9uJyxcbiAgICBnb2FsU3VtbWFyeTogJ1NwaW4gT3V0cHV0IFNoYWZ0IGF0IDQwIFJQTSBDVyAoSW5wdXQ6IDEyVCBAIDEyMCBSUE0gQ1cpJyxcbiAgICB0aXA6ICdEcml2ZSBhIGxhcmdlciAzNlQgb3V0cHV0IGdlYXIgdmlhIGFuIGlkbGVyIGdlYXIgdG8gY3V0IHNwZWVkIHRvIDEvMyB3aGlsZSBrZWVwaW5nIENXIGRpcmVjdGlvbi4gQXZvaWQgdHJpYW5ndWxhciBsb29wcyEnLFxuICAgIGZvcm11bGFMYWJlbDogJzEyMCAqICgxMiAvIDM2KSA9IDQwIFJQTSBDVycsXG4gICAgZ2VhcnM6IHtcbiAgICAgIGlucHV0VGVldGg6IDEyLFxuICAgICAgaW5wdXRScG06IDEyMCxcbiAgICAgIGlucHV0RGlyOiAnQ1cnLFxuICAgICAgdGFyZ2V0UnBtOiA0MCxcbiAgICAgIHRhcmdldERpcjogJ0NXJyxcbiAgICAgIGF2YWlsYWJsZVRlZXRoOiBbMTIsIDE4LCAyNCwgMzZdLFxuICAgICAgZHJpdmVyUGVnOiB7IGNvbDogMSwgcm93OiAxIH0sXG4gICAgICBvdXRwdXRQZWc6IHsgY29sOiAzLCByb3c6IDEgfSxcbiAgICB9LFxuICB9LFxuXG4gIC8vID09PSBESVNDSVBMSU5FIDQ6IEhZRFJBVUxJQyBMSUZUUyA9PT1cbiAge1xuICAgIGlkOiAnaHlkcmF1bGljXzEnLFxuICAgIGluZGV4OiA5LFxuICAgIGRpc2NpcGxpbmU6ICdoeWRyYXVsaWMnLFxuICAgIHRpdGxlOiAnMTAuIEZsb29yIEphY2sgQmFzaWNzJyxcbiAgICBnb2FsU3VtbWFyeTogJ0xpZnQgMSwwMDAgbGJzIHdpdGggbWF4IDEwMCBsYnMgaW5wdXQgZm9yY2UgKE1heCA4MCBQU0kpJyxcbiAgICB0aXA6ICdQYXNjYWxcXCdzIExhdzogRjIgPSBGMSAqIChBMiAvIEExKS4gQ2hvb3NlIGFuIG91dHB1dCBwaXN0b24gYXQgbGVhc3QgMTB4IGxhcmdlciB0aGFuIHRoZSBpbnB1dCBwaXN0b24uJyxcbiAgICBmb3JtdWxhTGFiZWw6ICdQID0gRjEgLyBBMSA9IEYyIC8gQTIgfCBNQSA9IEEyIC8gQTEnLFxuICAgIGh5ZHJhdWxpYzoge1xuICAgICAgdGFyZ2V0V2VpZ2h0TGJzOiAxMDAwLFxuICAgICAgbWF4RWZmb3J0TGJzOiAxMDAsXG4gICAgICBtYXhTYWZlUHNpOiA4MCxcbiAgICAgIGluaXRpYWxBMTogMixcbiAgICAgIGluaXRpYWxBMjogOCxcbiAgICAgIGluaXRpYWxGMTogMTAwLFxuICAgIH0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ2h5ZHJhdWxpY18yJyxcbiAgICBpbmRleDogMTAsXG4gICAgZGlzY2lwbGluZTogJ2h5ZHJhdWxpYycsXG4gICAgdGl0bGU6ICcxMS4gUHJlc3N1cmUtQ2FwcGVkIFByZXNzJyxcbiAgICBnb2FsU3VtbWFyeTogJ0xpZnQgMiwwMDAgbGJzIHdpdGggbWF4IDIwMCBsYnMgZm9yY2UgQU5EIDw9IDUwIFBTSScsXG4gICAgdGlwOiAnSWYgcHJlc3N1cmUgZXhjZWVkcyA1MCBQU0ksIGVubGFyZ2UgQk9USCBwaXN0b25zIHByb3BvcnRpb25hbGx5IHNvIEEyL0ExIHN0YXlzIDEwOjEgd2hpbGUgRjEvQTEgZHJvcHMgdG8gNTAgUFNJIScsXG4gICAgZm9ybXVsYUxhYmVsOiAnMjAwIC8gNCBpblx1MDBCMiA9IDUwIFBTSSAtPiA1MCAqIDQwIGluXHUwMEIyID0gMiwwMDAgbGJzJyxcbiAgICBoeWRyYXVsaWM6IHtcbiAgICAgIHRhcmdldFdlaWdodExiczogMjAwMCxcbiAgICAgIG1heEVmZm9ydExiczogMjAwLFxuICAgICAgbWF4U2FmZVBzaTogNTAsXG4gICAgICBpbml0aWFsQTE6IDIsXG4gICAgICBpbml0aWFsQTI6IDIwLFxuICAgICAgaW5pdGlhbEYxOiAyMDAsXG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiAnaHlkcmF1bGljXzMnLFxuICAgIGluZGV4OiAxMSxcbiAgICBkaXNjaXBsaW5lOiAnaHlkcmF1bGljJyxcbiAgICB0aXRsZTogJzEyLiBIZWF2eSBHYXJhZ2UgSG9pc3QnLFxuICAgIGdvYWxTdW1tYXJ5OiAnTGlmdCA0LDAwMCBsYnMgd2l0aCBtYXggMTYwIGxicyBmb3JjZSBBTkQgPD0gODAgUFNJJyxcbiAgICB0aXA6ICdBY2hpZXZlIDI1OjEgaHlkcmF1bGljIGZvcmNlIG11bHRpcGxpY2F0aW9uIChBMSA9IDIgaW5cdTAwQjIsIEEyID0gNTAgaW5cdTAwQjIpIHJpZ2h0IGF0IHRoZSA4MCBQU0kgcmVkbGluZS4nLFxuICAgIGZvcm11bGFMYWJlbDogJzE2MCAvIDIgaW5cdTAwQjIgPSA4MCBQU0kgLT4gODAgKiA1MCBpblx1MDBCMiA9IDQsMDAwIGxicycsXG4gICAgaHlkcmF1bGljOiB7XG4gICAgICB0YXJnZXRXZWlnaHRMYnM6IDQwMDAsXG4gICAgICBtYXhFZmZvcnRMYnM6IDE2MCxcbiAgICAgIG1heFNhZmVQc2k6IDgwLFxuICAgICAgaW5pdGlhbEExOiA0LFxuICAgICAgaW5pdGlhbEEyOiAyMCxcbiAgICAgIGluaXRpYWxGMTogMTYwLFxuICAgIH0sXG4gIH0sXG5dO1xuXG5leHBvcnQgY29uc3QgQkxVRVBSSU5UUzogQmx1ZXByaW50RGVmW10gPSBbXG4gIHtcbiAgICBpZDogJ2JwX3dpbmNoJyxcbiAgICB0aXRsZTogJ0NvbXBvdW5kIEJsb2NrICYgVGFja2xlIFdpbmNoJyxcbiAgICB5ZWFyOiAnMTk0OCcsXG4gICAgZGlzY2lwbGluZTogJ3B1bGxleScsXG4gICAgdW5sb2NrQ291bnQ6IDIsXG4gICAgc3BlY3M6ICc2LVNoZWF2ZSBGb3JnZWQgSXJvbiBDcm93biB8IFJhdGVkIDIuNSBUb25zJyxcbiAgICBmb3JtdWxhOiAnTUEgPSBOIHN1cHBvcnRpbmcgc3RyYW5kcyB8IGRfaW4gPSBOICogZF9vdXQnLFxuICAgIGRlc2NyaXB0aW9uOiAnVHdpbiB0cmlwbGUtc2hlYXZlIGNhc3QgaXJvbiBibG9ja3MgcmlnZ2VkIHdpdGggYnJhaWRlZCBoZW1wIGNhYmxlIGFsbG93IGEgc2luZ2xlIHNob3AgbWVjaGFuaWMgdG8gaG9pc3QgVjggZW5naW5lIGJsb2NrcyBzbW9vdGhseS4nLFxuICB9LFxuICB7XG4gICAgaWQ6ICdicF9ob2lzdCcsXG4gICAgdGl0bGU6ICdDYW50aWxldmVyIEJhbGFuY2UgSG9pc3QnLFxuICAgIHllYXI6ICcxOTUyJyxcbiAgICBkaXNjaXBsaW5lOiAnbGV2ZXInLFxuICAgIHVubG9ja0NvdW50OiA1LFxuICAgIHNwZWNzOiAnR3JhZHVhdGVkIFN0ZWVsIEktQmVhbSB8IEFkanVzdGFibGUgQnJhc3MgRnVsY3J1bScsXG4gICAgZm9ybXVsYTogJ0ZfZWZmb3J0ICogZF9lZmZvcnQgPSBGX2xvYWQgKiBkX2xvYWQnLFxuICAgIGRlc2NyaXB0aW9uOiAnUHJlY2lzaW9uIG5vdGNoZWQgZnVsY3J1bSByYWlsIGNhcGFibGUgb2YgY29udmVydGluZyBiZXR3ZWVuIDFzdC1jbGFzcyBwcnkgYmFycywgMm5kLWNsYXNzIGxpZnRlcnMsIGFuZCAzcmQtY2xhc3MgaGlnaC1zcGVlZCBtYW5pcHVsYXRvciBhcm1zLicsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2JwX2dlYXJib3gnLFxuICAgIHRpdGxlOiAnUGxhbmV0YXJ5IE92ZXJkcml2ZSBHZWFyYm94JyxcbiAgICB5ZWFyOiAnMTk1NycsXG4gICAgZGlzY2lwbGluZTogJ2dlYXJzJyxcbiAgICB1bmxvY2tDb3VudDogOCxcbiAgICBzcGVjczogJ0hhcmRlbmVkIDEyVFx1MjAxMzM2VCBTcHVyIFRyYWluIHwgWmVyby1CYWNrbGFzaCBNZXNoJyxcbiAgICBmb3JtdWxhOiAnUlBNX291dCA9IFJQTV9pbiAqIChUX2RyaXZlciAvIFRfZHJpdmVuKScsXG4gICAgZGVzY3JpcHRpb246ICdJbnRlcmxvY2tpbmcgc3RlZWwgc3B1ciBnZWFycyB3aXRoIGJyb256ZSBpZGxlciBidXNoaW5ncyByZXZlcnNlIG9yIG1hdGNoIG91dHB1dCBzaGFmdCBzcGluIHdoaWxlIG11bHRpcGx5aW5nIHNwZWVkIG9yIHRvcnF1ZSBjbGVhbmx5LicsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2JwX3ByZXNzJyxcbiAgICB0aXRsZTogJ1R3aW4tUmFtIDUwLVRvbiBIeWRyYXVsaWMgUHJlc3MnLFxuICAgIHllYXI6ICcxOTYzJyxcbiAgICBkaXNjaXBsaW5lOiAnaHlkcmF1bGljJyxcbiAgICB1bmxvY2tDb3VudDogMTEsXG4gICAgc3BlY3M6ICdEdWFsIEJvcmUgQ3lsaW5kZXJzIHwgMTAwIFBTSSBBbmFsb2cgUmVsaWVmIFZhbHZlJyxcbiAgICBmb3JtdWxhOiAnUCA9IEYxIC8gQTEgPSBGMiAvIEEyIHwgQTEgKiBkMSA9IEEyICogZDInLFxuICAgIGRlc2NyaXB0aW9uOiAnUGFzY2FsXFwncyBMYXcgc2hvcCBwcmVzcyBjaGFubmVsaW5nIGluY29tcHJlc3NpYmxlIGh5ZHJhdWxpYyBvaWwgZnJvbSBhIG5hcnJvdyBtYXN0ZXIgcmFtIGludG8gYSBtYXNzaXZlIGZvcmdpbmcgY3lsaW5kZXIuJyxcbiAgfSxcbl07XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgQ0hBTExFTkdFUyB9IGZyb20gJy4uL2RhdGEvY2hhbGxlbmdlcyc7XG5pbXBvcnQgdHlwZSB7IEJhc2VSaWcgfSBmcm9tICcuLi9yaWdzL0Jhc2VSaWcnO1xuaW1wb3J0IHsgR2VhclJpZyB9IGZyb20gJy4uL3JpZ3MvR2VhclJpZyc7XG5pbXBvcnQgeyBIeWRyYXVsaWNSaWcgfSBmcm9tICcuLi9yaWdzL0h5ZHJhdWxpY1JpZyc7XG5pbXBvcnQgeyBMZXZlclJpZyB9IGZyb20gJy4uL3JpZ3MvTGV2ZXJSaWcnO1xuaW1wb3J0IHsgUHVsbGV5UmlnIH0gZnJvbSAnLi4vcmlncy9QdWxsZXlSaWcnO1xuaW1wb3J0IHR5cGUgeyBDaGFsbGVuZ2VEZWYsIFJpZ1Rlc3RSZXN1bHQsIFRlbGVtZXRyeURhdGEgfSBmcm9tICcuLi90eXBlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgV29ya3Nob3BTY2VuZUNhbGxiYWNrcyB7XG4gIG9uU2NlbmVSZWFkeTogKCkgPT4gdm9pZDtcbiAgb25UZWxlbWV0cnlDaGFuZ2VkOiAodGVsOiBUZWxlbWV0cnlEYXRhKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgV29ya3Nob3BTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHByaXZhdGUgYmdJbWFnZSE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSBiZ092ZXJsYXkhOiBQaGFzZXIuR2FtZU9iamVjdHMuUmVjdGFuZ2xlO1xuICBwcml2YXRlIHRpdGxlR2VhcnM6IEFycmF5PHsgaW1nOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7IHNwZWVkOiBudW1iZXIgfT4gPSBbXTtcbiAgcHJpdmF0ZSBhY3RpdmVSaWc6IEJhc2VSaWcgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBhY3RpdmVDaGFsbGVuZ2U6IENoYWxsZW5nZURlZiA9IENIQUxMRU5HRVNbMF07XG4gIHByaXZhdGUgbW9kZTogJ3RpdGxlJyB8ICdwbGF5aW5nJyA9ICd0aXRsZSc7XG4gIHByaXZhdGUgcGF1c2VkID0gZmFsc2U7XG4gIHByaXZhdGUgY2FsbGJhY2tzPzogV29ya3Nob3BTY2VuZUNhbGxiYWNrcztcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcih7IGtleTogJ1dvcmtzaG9wU2NlbmUnIH0pO1xuICB9XG5cbiAgc2V0Q2FsbGJhY2tzKGNhbGxiYWNrczogV29ya3Nob3BTY2VuZUNhbGxiYWNrcyk6IHZvaWQge1xuICAgIHRoaXMuY2FsbGJhY2tzID0gY2FsbGJhY2tzO1xuICB9XG5cbiAgcHJlbG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ3dvcmtzaG9wX2JnJywgJ2Fzc2V0cy9iYWNrZ3JvdW5kcy93b3Jrc2hvcF9iZy5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2dlYXJfc3RlZWwnLCAnYXNzZXRzL3Nwcml0ZXMvZ2Vhcl9zdGVlbC5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ3B1bGxleV93aGVlbCcsICdhc3NldHMvc3ByaXRlcy9wdWxsZXlfd2hlZWwucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCd3ZWlnaHRfY3JhdGUnLCAnYXNzZXRzL3Nwcml0ZXMvd2VpZ2h0X2NyYXRlLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnZnVsY3J1bV93ZWRnZScsICdhc3NldHMvc3ByaXRlcy9mdWxjcnVtX3dlZGdlLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgncHJlc3N1cmVfZ2F1Z2UnLCAnYXNzZXRzL3Nwcml0ZXMvcHJlc3N1cmVfZ2F1Z2UucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdibHVlcHJpbnRfc2Nyb2xsJywgJ2Fzc2V0cy9zcHJpdGVzL2JsdWVwcmludF9zY3JvbGwucG5nJyk7XG4gIH1cblxuICBjcmVhdGUoKTogdm9pZCB7XG4gICAgY29uc3QgdyA9IHRoaXMuc2NhbGUud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuc2NhbGUuaGVpZ2h0O1xuXG4gICAgdGhpcy5iZ0ltYWdlID0gdGhpcy5hZGQuaW1hZ2UodyAvIDIsIGggLyAyLCAnd29ya3Nob3BfYmcnKS5zZXREZXB0aCgwKTtcbiAgICAvLyBTdWJ0bGUgZGFyayBibHVlcHJpbnQgdmlnbmV0dGUgb3ZlciBiYWNrZ3JvdW5kIHNvIGZvcmVncm91bmQgc3RlZWwvYnJhc3MgcmlncyBwb3AgY2xlYW5seVxuICAgIHRoaXMuYmdPdmVybGF5ID0gdGhpcy5hZGQucmVjdGFuZ2xlKHcgLyAyLCBoIC8gMiwgdywgaCwgMHgwYjE2MjIsIDAuMzQpLnNldERlcHRoKDEpO1xuXG4gICAgLy8gTGl2ZSBhbmltYXRlZCB3b3Jrc2hvcCBnZWFycyB2aXNpYmxlIGJlaGluZCB0aGUgdGl0bGUgb3ZlcmxheVxuICAgIHRoaXMudGl0bGVHZWFycyA9IFtdO1xuICAgIGNvbnN0IGcxID0gdGhpcy5hZGQuaW1hZ2UodyAqIDAuMTYsIGggKiAwLjU2LCAnZ2Vhcl9zdGVlbCcpLnNldERlcHRoKDUpLnNldEFscGhhKDAuNzUpO1xuICAgIGNvbnN0IGcyID0gdGhpcy5hZGQuaW1hZ2UodyAqIDAuMjUsIGggKiAwLjQyLCAnZ2Vhcl9zdGVlbCcpLnNldERlcHRoKDUpLnNldEFscGhhKDAuNykuc2V0VGludCgweGYyYzk3NSk7XG4gICAgY29uc3QgZzMgPSB0aGlzLmFkZC5pbWFnZSh3ICogMC44NCwgaCAqIDAuNTQsICdnZWFyX3N0ZWVsJykuc2V0RGVwdGgoNSkuc2V0QWxwaGEoMC43NSk7XG4gICAgY29uc3QgZzQgPSB0aGlzLmFkZC5pbWFnZSh3ICogMC43NiwgaCAqIDAuNDAsICdnZWFyX3N0ZWVsJykuc2V0RGVwdGgoNSkuc2V0QWxwaGEoMC43KS5zZXRUaW50KDB4ZjJjOTc1KTtcbiAgICB0aGlzLnRpdGxlR2VhcnMucHVzaChcbiAgICAgIHsgaW1nOiBnMSwgc3BlZWQ6IDAuNDUgfSxcbiAgICAgIHsgaW1nOiBnMiwgc3BlZWQ6IC0wLjcgfSxcbiAgICAgIHsgaW1nOiBnMywgc3BlZWQ6IC0wLjQ1IH0sXG4gICAgICB7IGltZzogZzQsIHNwZWVkOiAwLjcgfVxuICAgICk7XG5cbiAgICB0aGlzLmxheW91dEJhY2tncm91bmQodywgaCk7XG5cbiAgICBjb25zdCBvblJlc2l6ZSA9IChnYW1lU2l6ZTogUGhhc2VyLlN0cnVjdHMuU2l6ZSkgPT4ge1xuICAgICAgdGhpcy5oYW5kbGVSZXNpemUoZ2FtZVNpemUud2lkdGgsIGdhbWVTaXplLmhlaWdodCk7XG4gICAgfTtcbiAgICB0aGlzLnNjYWxlLm9uKCdyZXNpemUnLCBvblJlc2l6ZSk7XG5cbiAgICB0aGlzLmV2ZW50cy5vbmNlKCdzaHV0ZG93bicsICgpID0+IHtcbiAgICAgIHRoaXMuc2NhbGUub2ZmKCdyZXNpemUnLCBvblJlc2l6ZSk7XG4gICAgICB0aGlzLmFjdGl2ZVJpZz8uZGVzdHJveSgpO1xuICAgICAgdGhpcy5hY3RpdmVSaWcgPSBudWxsO1xuICAgIH0pO1xuXG4gICAgdGhpcy5jYWxsYmFja3M/Lm9uU2NlbmVSZWFkeSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBsYXlvdXRCYWNrZ3JvdW5kKHc6IG51bWJlciwgaDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmJnSW1hZ2UpIHJldHVybjtcbiAgICBjb25zdCBzY2FsZVggPSB3IC8gMjA0ODtcbiAgICBjb25zdCBzY2FsZVkgPSBoIC8gMTAyNDtcbiAgICBjb25zdCBjb3ZlclNjYWxlID0gTWF0aC5tYXgoc2NhbGVYLCBzY2FsZVkpO1xuICAgIHRoaXMuYmdJbWFnZS5zZXRQb3NpdGlvbih3IC8gMiwgaCAvIDIpLnNldFNjYWxlKGNvdmVyU2NhbGUpO1xuICAgIHRoaXMuYmdPdmVybGF5LnNldFBvc2l0aW9uKHcgLyAyLCBoIC8gMikuc2V0U2l6ZSh3LCBoKTtcblxuICAgIGNvbnN0IGdTY2FsZSA9IFBoYXNlci5NYXRoLkNsYW1wKE1hdGgubWluKHcgLyAxMjgwLCBoIC8gNzIwKSwgMC41NSwgMS4wNSk7XG4gICAgaWYgKHRoaXMudGl0bGVHZWFycy5sZW5ndGggPT09IDQpIHtcbiAgICAgIHRoaXMudGl0bGVHZWFyc1swXS5pbWcuc2V0UG9zaXRpb24odyAqIDAuMTUsIGggKiAwLjU4KS5zZXRTY2FsZSgwLjY4ICogZ1NjYWxlKTtcbiAgICAgIHRoaXMudGl0bGVHZWFyc1sxXS5pbWcuc2V0UG9zaXRpb24odyAqIDAuMjUsIGggKiAwLjQzKS5zZXRTY2FsZSgwLjQ2ICogZ1NjYWxlKTtcbiAgICAgIHRoaXMudGl0bGVHZWFyc1syXS5pbWcuc2V0UG9zaXRpb24odyAqIDAuODUsIGggKiAwLjU4KS5zZXRTY2FsZSgwLjY4ICogZ1NjYWxlKTtcbiAgICAgIHRoaXMudGl0bGVHZWFyc1szXS5pbWcuc2V0UG9zaXRpb24odyAqIDAuNzUsIGggKiAwLjQzKS5zZXRTY2FsZSgwLjQ2ICogZ1NjYWxlKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZVJlc2l6ZSh3OiBudW1iZXIsIGg6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMubGF5b3V0QmFja2dyb3VuZCh3LCBoKTtcbiAgICB0aGlzLmFjdGl2ZVJpZz8ucmVzaXplKHcsIGgpO1xuICB9XG5cbiAgZW50ZXJXb3Jrc2hvcChjaGFsbGVuZ2U6IENoYWxsZW5nZURlZik6IHZvaWQge1xuICAgIHRoaXMubW9kZSA9ICdwbGF5aW5nJztcbiAgICBmb3IgKGNvbnN0IHRnIG9mIHRoaXMudGl0bGVHZWFycykge1xuICAgICAgdGcuaW1nLnNldFZpc2libGUoZmFsc2UpO1xuICAgIH1cbiAgICB0aGlzLmxvYWRDaGFsbGVuZ2UoY2hhbGxlbmdlKTtcbiAgfVxuXG4gIGxvYWRDaGFsbGVuZ2UoY2hhbGxlbmdlOiBDaGFsbGVuZ2VEZWYpOiB2b2lkIHtcbiAgICB0aGlzLmFjdGl2ZUNoYWxsZW5nZSA9IGNoYWxsZW5nZTtcbiAgICB0aGlzLmFjdGl2ZVJpZz8uZGVzdHJveSgpO1xuICAgIHRoaXMuYWN0aXZlUmlnID0gbnVsbDtcblxuICAgIGlmIChjaGFsbGVuZ2UuZGlzY2lwbGluZSA9PT0gJ3B1bGxleScpIHtcbiAgICAgIHRoaXMuYWN0aXZlUmlnID0gbmV3IFB1bGxleVJpZyh0aGlzKTtcbiAgICB9IGVsc2UgaWYgKGNoYWxsZW5nZS5kaXNjaXBsaW5lID09PSAnbGV2ZXInKSB7XG4gICAgICB0aGlzLmFjdGl2ZVJpZyA9IG5ldyBMZXZlclJpZyh0aGlzKTtcbiAgICB9IGVsc2UgaWYgKGNoYWxsZW5nZS5kaXNjaXBsaW5lID09PSAnZ2VhcnMnKSB7XG4gICAgICB0aGlzLmFjdGl2ZVJpZyA9IG5ldyBHZWFyUmlnKHRoaXMpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmFjdGl2ZVJpZyA9IG5ldyBIeWRyYXVsaWNSaWcodGhpcyk7XG4gICAgfVxuXG4gICAgdGhpcy5hY3RpdmVSaWcubW91bnQoY2hhbGxlbmdlLCB0aGlzLnNjYWxlLndpZHRoLCB0aGlzLnNjYWxlLmhlaWdodCk7XG4gICAgdGhpcy5jYWxsYmFja3M/Lm9uVGVsZW1ldHJ5Q2hhbmdlZCh0aGlzLmFjdGl2ZVJpZy5nZXRUZWxlbWV0cnkoKSk7XG4gIH1cblxuICBnZXRBY3RpdmVSaWcoKTogQmFzZVJpZyB8IG51bGwge1xuICAgIHJldHVybiB0aGlzLmFjdGl2ZVJpZztcbiAgfVxuXG4gIGdldEFjdGl2ZUNoYWxsZW5nZSgpOiBDaGFsbGVuZ2VEZWYge1xuICAgIHJldHVybiB0aGlzLmFjdGl2ZUNoYWxsZW5nZTtcbiAgfVxuXG4gIGlzSmFtbWVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmFjdGl2ZVJpZz8uaXNKYW1tZWQgPz8gZmFsc2U7XG4gIH1cblxuICB0ZXN0QWN0aXZlUmlnKCk6IFJpZ1Rlc3RSZXN1bHQgfCBudWxsIHtcbiAgICBpZiAoIXRoaXMuYWN0aXZlUmlnKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCByZXMgPSB0aGlzLmFjdGl2ZVJpZy50ZXN0KCk7XG4gICAgdGhpcy5jYWxsYmFja3M/Lm9uVGVsZW1ldHJ5Q2hhbmdlZCh0aGlzLmFjdGl2ZVJpZy5nZXRUZWxlbWV0cnkoKSk7XG4gICAgcmV0dXJuIHJlcztcbiAgfVxuXG4gIHJlc2V0QWN0aXZlUmlnKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5hY3RpdmVSaWcpIHJldHVybjtcbiAgICB0aGlzLmFjdGl2ZVJpZy5yZXNldCgpO1xuICAgIHRoaXMuY2FsbGJhY2tzPy5vblRlbGVtZXRyeUNoYW5nZWQodGhpcy5hY3RpdmVSaWcuZ2V0VGVsZW1ldHJ5KCkpO1xuICB9XG5cbiAgc2V0UGF1c2VkKHA6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLnBhdXNlZCA9IHA7XG4gIH1cblxuICBzdGVwU2ltKHNlY29uZHM6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5jZWlsKHNlY29uZHMgLyAoMSAvIDYwKSkpO1xuICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgdGhpcy5zdGVwUGh5c2ljcyhkdCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzdGVwUGh5c2ljcyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ3RpdGxlJykge1xuICAgICAgZm9yIChjb25zdCB0ZyBvZiB0aGlzLnRpdGxlR2VhcnMpIHtcbiAgICAgICAgdGcuaW1nLnJvdGF0aW9uICs9IHRnLnNwZWVkICogZHQ7XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuYWN0aXZlUmlnPy51cGRhdGUoZHQpO1xuICB9XG5cbiAgdXBkYXRlKF90aW1lOiBudW1iZXIsIGRlbHRhOiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5wYXVzZWQpIHJldHVybjtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKDAuMDUsIGRlbHRhIC8gMTAwMCk7XG4gICAgdGhpcy5zdGVwUGh5c2ljcyhkdCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyB3b3Jrc2hvcEF1ZGlvIH0gZnJvbSAnLi4vc3lzdGVtcy9hdWRpbyc7XG5pbXBvcnQgdHlwZSB7IENoYWxsZW5nZURlZiwgR2VhckNvbmZpZywgR2VhckRpcmVjdGlvbiwgUmlnVGVzdFJlc3VsdCwgVGVsZW1ldHJ5RGF0YSB9IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB0eXBlIHsgQmFzZVJpZyB9IGZyb20gJy4vQmFzZVJpZyc7XG5cbmludGVyZmFjZSBQbGFjZWRHZWFyIHtcbiAgY29sOiBudW1iZXI7XG4gIHJvdzogbnVtYmVyO1xuICB0ZWV0aDogbnVtYmVyO1xuICBmaXhlZDogYm9vbGVhbjtcbiAgc3ByaXRlOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIGxhYmVsOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcnBtOiBudW1iZXI7XG4gIGRpcjogR2VhckRpcmVjdGlvbiB8IG51bGw7XG4gIGFuZ2xlOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBTbW9rZVB1ZmYge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgcjogbnVtYmVyO1xuICBhbHBoYTogbnVtYmVyO1xuICBpc1NwYXJrOiBib29sZWFuO1xufVxuXG5leHBvcnQgY2xhc3MgR2VhclJpZyBpbXBsZW1lbnRzIEJhc2VSaWcge1xuICByZWFkb25seSBkaXNjaXBsaW5lID0gJ2dlYXJzJyBhcyBjb25zdDtcbiAgaXNKYW1tZWQgPSBmYWxzZTtcblxuICBwcml2YXRlIHNjZW5lOiBQaGFzZXIuU2NlbmU7XG4gIHByaXZhdGUgY29udGFpbmVyOiBQaGFzZXIuR2FtZU9iamVjdHMuQ29udGFpbmVyO1xuICBwcml2YXRlIGdmeDogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIGZ4R2Z4OiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgY29uZmlnITogR2VhckNvbmZpZztcblxuICBwcml2YXRlIHJlYWRvbmx5IGNvbHMgPSA1O1xuICBwcml2YXRlIHJlYWRvbmx5IHJvd3MgPSAzO1xuICBwcml2YXRlIHNlbGVjdGVkVGVldGggPSAxMjtcbiAgcHJpdmF0ZSBnZWFycyA9IG5ldyBNYXA8c3RyaW5nLCBQbGFjZWRHZWFyPigpO1xuICBwcml2YXRlIHBlZ1pvbmVzOiBBcnJheTx7IGNvbDogbnVtYmVyOyByb3c6IG51bWJlcjsgem9uZTogUGhhc2VyLkdhbWVPYmplY3RzLlpvbmUgfT4gPSBbXTtcbiAgcHJpdmF0ZSBvdXRwdXRMYWJlbCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIGRyaXZlckxhYmVsITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG5cbiAgcHJpdmF0ZSBydW5uaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgamFtUG9pbnQ6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGphbVJlYXNvbiA9ICcnO1xuICBwcml2YXRlIGphbVNoYWtlVGltZXIgPSAwO1xuICBwcml2YXRlIHNtb2tlUHVmZnM6IFNtb2tlUHVmZltdID0gW107XG5cbiAgcHJpdmF0ZSB3aWR0aCA9IDEyODA7XG4gIHByaXZhdGUgaGVpZ2h0ID0gNzIwO1xuICBwcml2YXRlIG9uVWlSZWZyZXNoPzogKCkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcihzY2VuZTogUGhhc2VyLlNjZW5lKSB7XG4gICAgdGhpcy5zY2VuZSA9IHNjZW5lO1xuICAgIHRoaXMuY29udGFpbmVyID0gc2NlbmUuYWRkLmNvbnRhaW5lcigwLCAwKS5zZXREZXB0aCgyMCk7XG4gICAgdGhpcy5nZnggPSBzY2VuZS5hZGQuZ3JhcGhpY3MoKTtcbiAgICB0aGlzLmZ4R2Z4ID0gc2NlbmUuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoMzApO1xuICAgIHRoaXMuY29udGFpbmVyLmFkZChbdGhpcy5nZngsIHRoaXMuZnhHZnhdKTtcbiAgfVxuXG4gIHByaXZhdGUga2V5KGNvbDogbnVtYmVyLCByb3c6IG51bWJlcik6IHN0cmluZyB7XG4gICAgcmV0dXJuIGAke2NvbH0sJHtyb3d9YDtcbiAgfVxuXG4gIG1vdW50KGNoYWxsZW5nZTogQ2hhbGxlbmdlRGVmLCB3aWR0aDogbnVtYmVyLCBoZWlnaHQ6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuY29uZmlnID0gY2hhbGxlbmdlLmdlYXJzITtcbiAgICB0aGlzLnNlbGVjdGVkVGVldGggPSB0aGlzLmNvbmZpZy5hdmFpbGFibGVUZWV0aFswXSA/PyAxMjtcbiAgICB0aGlzLnJ1bm5pbmcgPSBmYWxzZTtcbiAgICB0aGlzLmlzSmFtbWVkID0gZmFsc2U7XG4gICAgdGhpcy5qYW1Qb2ludCA9IG51bGw7XG4gICAgdGhpcy5qYW1SZWFzb24gPSAnJztcbiAgICB0aGlzLmphbVNoYWtlVGltZXIgPSAwO1xuICAgIHRoaXMuc21va2VQdWZmcyA9IFtdO1xuICAgIHRoaXMud2lkdGggPSB3aWR0aDtcbiAgICB0aGlzLmhlaWdodCA9IGhlaWdodDtcblxuICAgIHRoaXMuZHJpdmVyTGFiZWwgPSB0aGlzLnNjZW5lLmFkZFxuICAgICAgLnRleHQoMCwgMCwgYElOUFVUXFxuJHt0aGlzLmNvbmZpZy5pbnB1dFJwbX0gUlBNICR7dGhpcy5jb25maWcuaW5wdXREaXJ9YCwge1xuICAgICAgICBmb250RmFtaWx5OiAnU3BhY2UgTW9ubywgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6ICcxMnB4JyxcbiAgICAgICAgY29sb3I6ICcjZjJjOTc1JyxcbiAgICAgICAgYWxpZ246ICdjZW50ZXInLFxuICAgICAgICBiYWNrZ3JvdW5kQ29sb3I6ICdyZ2JhKDE1LCAyNSwgMzYsIDAuOSknLFxuICAgICAgICBwYWRkaW5nOiB7IHg6IDYsIHk6IDMgfSxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KTtcblxuICAgIHRoaXMub3V0cHV0TGFiZWwgPSB0aGlzLnNjZW5lLmFkZFxuICAgICAgLnRleHQoMCwgMCwgYFRBUkdFVCBPVVRQVVRcXG4ke3RoaXMuY29uZmlnLnRhcmdldFJwbX0gUlBNICR7dGhpcy5jb25maWcudGFyZ2V0RGlyfWAsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1NwYWNlIE1vbm8sIG1vbm9zcGFjZScsXG4gICAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICAgIGNvbG9yOiAnIzM0ZDM5OScsXG4gICAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICAgICAgYmFja2dyb3VuZENvbG9yOiAncmdiYSgxMiwgMzQsIDI4LCAwLjkpJyxcbiAgICAgICAgcGFkZGluZzogeyB4OiA2LCB5OiAzIH0sXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSk7XG5cbiAgICB0aGlzLmNvbnRhaW5lci5hZGQoW3RoaXMuZHJpdmVyTGFiZWwsIHRoaXMub3V0cHV0TGFiZWxdKTtcblxuICAgIGZvciAobGV0IHIgPSAwOyByIDwgdGhpcy5yb3dzOyByKyspIHtcbiAgICAgIGZvciAobGV0IGMgPSAwOyBjIDwgdGhpcy5jb2xzOyBjKyspIHtcbiAgICAgICAgY29uc3Qgem9uZSA9IHRoaXMuc2NlbmUuYWRkLnpvbmUoMCwgMCwgNzQsIDc0KS5zZXRJbnRlcmFjdGl2ZSh7IHVzZUhhbmRDdXJzb3I6IHRydWUgfSk7XG4gICAgICAgIHpvbmUub24oJ3BvaW50ZXJkb3duJywgKCkgPT4gdGhpcy5oYW5kbGVQZWdDbGljayhjLCByKSk7XG4gICAgICAgIHRoaXMucGVnWm9uZXMucHVzaCh7IGNvbDogYywgcm93OiByLCB6b25lIH0pO1xuICAgICAgICB0aGlzLmNvbnRhaW5lci5hZGQoem9uZSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gUGxhY2UgZml4ZWQgSW5wdXQgRHJpdmVyIGdlYXJcbiAgICB0aGlzLnBsYWNlR2Vhcih0aGlzLmNvbmZpZy5kcml2ZXJQZWcuY29sLCB0aGlzLmNvbmZpZy5kcml2ZXJQZWcucm93LCB0aGlzLmNvbmZpZy5pbnB1dFRlZXRoLCB0cnVlKTtcblxuICAgIGlmICh0aGlzLmNvbmZpZy5wcmVzZXRHZWFycykge1xuICAgICAgZm9yIChjb25zdCBwZyBvZiB0aGlzLmNvbmZpZy5wcmVzZXRHZWFycykge1xuICAgICAgICB0aGlzLnBsYWNlR2VhcihwZy5jb2wsIHBnLnJvdywgcGcudGVldGgsIGZhbHNlKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLnNvbHZlVHJhaW4oKTtcbiAgICB0aGlzLmxheW91dEFuZERyYXcoKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0R3JpZE1ldHJpY3MoKSB7XG4gICAgY29uc3QgdyA9IHRoaXMud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuaGVpZ2h0O1xuICAgIGNvbnN0IHNjYWxlID0gUGhhc2VyLk1hdGguQ2xhbXAoTWF0aC5taW4odyAvIDExODAsIGggLyA2NjApLCAwLjU2LCAxLjAyKTtcbiAgICBjb25zdCBjZWxsID0gOTQgKiBzY2FsZTtcbiAgICBjb25zdCBvcmlnaW5YID0gdyAqIDAuNDQgLSAoKHRoaXMuY29scyAtIDEpICogY2VsbCkgLyAyO1xuICAgIGNvbnN0IG9yaWdpblkgPSBoICogMC41MSAtICgodGhpcy5yb3dzIC0gMSkgKiBjZWxsKSAvIDI7XG4gICAgcmV0dXJuIHsgc2NhbGUsIGNlbGwsIG9yaWdpblgsIG9yaWdpblkgfTtcbiAgfVxuXG4gIHByaXZhdGUgcGVnVG9Xb3JsZChjb2w6IG51bWJlciwgcm93OiBudW1iZXIpOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0ge1xuICAgIGNvbnN0IHsgY2VsbCwgb3JpZ2luWCwgb3JpZ2luWSB9ID0gdGhpcy5nZXRHcmlkTWV0cmljcygpO1xuICAgIHJldHVybiB7XG4gICAgICB4OiBvcmlnaW5YICsgY29sICogY2VsbCxcbiAgICAgIHk6IG9yaWdpblkgKyByb3cgKiBjZWxsLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGdlYXJSYWRpdXModGVldGg6IG51bWJlciwgc2NhbGU6IG51bWJlcik6IG51bWJlciB7XG4gICAgLy8gVmlzdWFsIHJhZGl1cyBzY2FsZXMgc21vb3RobHkgd2l0aCB0b290aCBjb3VudCAoMTJUIC0+IDMzcHgsIDE4VCAtPiA0MXB4LCAyNFQgLT4gNDlweCwgMzZUIC0+IDYzcHgpXG4gICAgcmV0dXJuICgxOSArIHRlZXRoICogMS4yMikgKiBzY2FsZTtcbiAgfVxuXG4gIHByaXZhdGUgcGxhY2VHZWFyKGNvbDogbnVtYmVyLCByb3c6IG51bWJlciwgdGVldGg6IG51bWJlciwgZml4ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBjb25zdCBrID0gdGhpcy5rZXkoY29sLCByb3cpO1xuICAgIGNvbnN0IGV4aXN0aW5nID0gdGhpcy5nZWFycy5nZXQoayk7XG4gICAgaWYgKGV4aXN0aW5nKSB7XG4gICAgICBleGlzdGluZy5zcHJpdGUuZGVzdHJveSgpO1xuICAgICAgZXhpc3RpbmcubGFiZWwuZGVzdHJveSgpO1xuICAgICAgdGhpcy5nZWFycy5kZWxldGUoayk7XG4gICAgfVxuXG4gICAgY29uc3Qgc3ByaXRlID0gdGhpcy5zY2VuZS5hZGQuaW1hZ2UoMCwgMCwgJ2dlYXJfc3RlZWwnKS5zZXRPcmlnaW4oMC41LCAwLjUpO1xuICAgIGlmIChmaXhlZCkge1xuICAgICAgc3ByaXRlLnNldFRpbnQoMHhmMmM5NzUpO1xuICAgIH0gZWxzZSBpZiAoY29sID09PSB0aGlzLmNvbmZpZy5vdXRwdXRQZWcuY29sICYmIHJvdyA9PT0gdGhpcy5jb25maWcub3V0cHV0UGVnLnJvdykge1xuICAgICAgc3ByaXRlLnNldFRpbnQoMHg5M2Y1ZDApO1xuICAgIH1cblxuICAgIGNvbnN0IGxhYmVsID0gdGhpcy5zY2VuZS5hZGRcbiAgICAgIC50ZXh0KDAsIDAsIGAke3RlZXRofVRgLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdTcGFjZSBNb25vLCBtb25vc3BhY2UnLFxuICAgICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgICBjb2xvcjogJyNmZmZmZmYnLFxuICAgICAgICBzdHJva2U6ICcjMGIxMjFjJyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA0LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpO1xuXG4gICAgdGhpcy5jb250YWluZXIuYWRkKFtzcHJpdGUsIGxhYmVsXSk7XG4gICAgdGhpcy5jb250YWluZXIuYnJpbmdUb1RvcCh0aGlzLmZ4R2Z4KTtcblxuICAgIHRoaXMuZ2VhcnMuc2V0KGssIHtcbiAgICAgIGNvbCxcbiAgICAgIHJvdyxcbiAgICAgIHRlZXRoLFxuICAgICAgZml4ZWQsXG4gICAgICBzcHJpdGUsXG4gICAgICBsYWJlbCxcbiAgICAgIHJwbTogMCxcbiAgICAgIGRpcjogbnVsbCxcbiAgICAgIGFuZ2xlOiAwLFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVQZWdDbGljayhjb2w6IG51bWJlciwgcm93OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBrID0gdGhpcy5rZXkoY29sLCByb3cpO1xuICAgIGNvbnN0IGV4aXN0aW5nID0gdGhpcy5nZWFycy5nZXQoayk7XG4gICAgaWYgKGV4aXN0aW5nPy5maXhlZCkge1xuICAgICAgd29ya3Nob3BBdWRpby5wbGF5KCdyYXRjaGV0X2NsaWNrJywgMC44LCAwLjUpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLmlzSmFtbWVkKSB7XG4gICAgICAvLyBBbGxvdyBjbGlja2luZyBqYW1tZWQgZ2VhcnMgb3IgUmVzZXQgdG8gY2xlYXIgamFtXG4gICAgICBpZiAoZXhpc3RpbmcpIHtcbiAgICAgICAgZXhpc3Rpbmcuc3ByaXRlLmRlc3Ryb3koKTtcbiAgICAgICAgZXhpc3RpbmcubGFiZWwuZGVzdHJveSgpO1xuICAgICAgICB0aGlzLmdlYXJzLmRlbGV0ZShrKTtcbiAgICAgICAgdGhpcy5pc0phbW1lZCA9IGZhbHNlO1xuICAgICAgICB0aGlzLnJ1bm5pbmcgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5qYW1Qb2ludCA9IG51bGw7XG4gICAgICAgIHdvcmtzaG9wQXVkaW8ucGxheSgncmVzZXRfY2xhbmsnLCAxLjA1KTtcbiAgICAgICAgdGhpcy5zb2x2ZVRyYWluKCk7XG4gICAgICAgIHRoaXMubGF5b3V0QW5kRHJhdygpO1xuICAgICAgICB0aGlzLm9uVWlSZWZyZXNoPy4oKTtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0aGlzLnJ1bm5pbmcgPSBmYWxzZTtcbiAgICBpZiAoZXhpc3RpbmcgJiYgZXhpc3RpbmcudGVldGggPT09IHRoaXMuc2VsZWN0ZWRUZWV0aCkge1xuICAgICAgZXhpc3Rpbmcuc3ByaXRlLmRlc3Ryb3koKTtcbiAgICAgIGV4aXN0aW5nLmxhYmVsLmRlc3Ryb3koKTtcbiAgICAgIHRoaXMuZ2VhcnMuZGVsZXRlKGspO1xuICAgICAgd29ya3Nob3BBdWRpby5wbGF5KCdyYXRjaGV0X2NsaWNrJywgMC44NSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMucGxhY2VHZWFyKGNvbCwgcm93LCB0aGlzLnNlbGVjdGVkVGVldGgsIGZhbHNlKTtcbiAgICAgIHdvcmtzaG9wQXVkaW8ucGxheSgnZ2Vhcl9jbHVuaycsIDAuOTUgKyAoMzYgLSB0aGlzLnNlbGVjdGVkVGVldGgpICogMC4wMSk7XG4gICAgfVxuXG4gICAgdGhpcy5zb2x2ZVRyYWluKCk7XG4gICAgdGhpcy5sYXlvdXRBbmREcmF3KCk7XG4gICAgdGhpcy5vblVpUmVmcmVzaD8uKCk7XG4gIH1cblxuICAvKipcbiAgICogQ29tcHV0ZXMgZ2VhciBtZXNoaW5nLCBSUE0gcHJvcGFnYXRpb24sIGFuZCBkZXRlY3RzIHRvb3RoIGxvY2stdXAgamFtczpcbiAgICogLSBBZGphY2VudCBvcnRob2dvbmFsIGdlYXJzIChNYW5oYXR0YW4gZGlzdCAxKSBtZXNoIGlmIFQxICsgVDIgaXMgaW4gWzMwLCA2MF0uXG4gICAqIC0gSWYgVDEgKyBUMiA+IDYwIChlLmcuIDM2VCBuZXh0IHRvIDM2VCksIHRlZXRoIGNvbGxpZGUgJiBsb2NrIHVwIVxuICAgKiAtIElmIGEgZ2VhciByZWNlaXZlcyBjb25mbGljdGluZyByb3RhdGlvbiBkaXJlY3Rpb25zIChvZGQgY3ljbGUgbG9jay11cCksIHRlZXRoIGphbSFcbiAgICovXG4gIHByaXZhdGUgc29sdmVUcmFpbigpOiB7IGphbW1lZDogYm9vbGVhbjsgcmVhc29uOiBzdHJpbmc7IGphbVdvcmxkOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsIH0ge1xuICAgIGZvciAoY29uc3QgZyBvZiB0aGlzLmdlYXJzLnZhbHVlcygpKSB7XG4gICAgICBnLnJwbSA9IDA7XG4gICAgICBnLmRpciA9IG51bGw7XG4gICAgfVxuXG4gICAgY29uc3QgZHJpdmVyS2V5ID0gdGhpcy5rZXkodGhpcy5jb25maWcuZHJpdmVyUGVnLmNvbCwgdGhpcy5jb25maWcuZHJpdmVyUGVnLnJvdyk7XG4gICAgY29uc3QgZHJpdmVyID0gdGhpcy5nZWFycy5nZXQoZHJpdmVyS2V5KTtcbiAgICBpZiAoIWRyaXZlcikgcmV0dXJuIHsgamFtbWVkOiBmYWxzZSwgcmVhc29uOiAnJywgamFtV29ybGQ6IG51bGwgfTtcblxuICAgIGRyaXZlci5ycG0gPSB0aGlzLmNvbmZpZy5pbnB1dFJwbTtcbiAgICBkcml2ZXIuZGlyID0gdGhpcy5jb25maWcuaW5wdXREaXI7XG5cbiAgICBjb25zdCBxdWV1ZTogUGxhY2VkR2VhcltdID0gW2RyaXZlcl07XG4gICAgY29uc3QgdmlzaXRlZCA9IG5ldyBTZXQ8c3RyaW5nPihbZHJpdmVyS2V5XSk7XG5cbiAgICBsZXQgamFtbWVkID0gZmFsc2U7XG4gICAgbGV0IHJlYXNvbiA9ICcnO1xuICAgIGxldCBqYW1Xb3JsZDogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbCA9IG51bGw7XG5cbiAgICBjb25zdCBkaXJzID0gW1xuICAgICAgWzEsIDBdLFxuICAgICAgWy0xLCAwXSxcbiAgICAgIFswLCAxXSxcbiAgICAgIFswLCAtMV0sXG4gICAgICBbMSwgMV0sXG4gICAgICBbMSwgLTFdLFxuICAgICAgWy0xLCAxXSxcbiAgICAgIFstMSwgLTFdLFxuICAgIF07XG5cbiAgICB3aGlsZSAocXVldWUubGVuZ3RoID4gMCAmJiAhamFtbWVkKSB7XG4gICAgICBjb25zdCBjdXIgPSBxdWV1ZS5zaGlmdCgpITtcbiAgICAgIGZvciAoY29uc3QgW2RjLCBkcl0gb2YgZGlycykge1xuICAgICAgICBjb25zdCBuayA9IHRoaXMua2V5KGN1ci5jb2wgKyBkYywgY3VyLnJvdyArIGRyKTtcbiAgICAgICAgY29uc3QgbmIgPSB0aGlzLmdlYXJzLmdldChuayk7XG4gICAgICAgIGlmICghbmIpIGNvbnRpbnVlO1xuXG4gICAgICAgIGNvbnN0IGlzRGlhZyA9IGRjICE9PSAwICYmIGRyICE9PSAwO1xuICAgICAgICBjb25zdCB0b290aFN1bSA9IGN1ci50ZWV0aCArIG5iLnRlZXRoO1xuXG4gICAgICAgIC8vIERpYWdvbmFsIHBlZ3MgYXJlIHNxcnQoMikgZmFydGhlciBhcGFydDogb25seSBodWdlIGdlYXJzIChzdW0gPj0gNjApIGVuZ2FnZSBkaWFnb25hbGx5XG4gICAgICAgIGlmIChpc0RpYWcpIHtcbiAgICAgICAgICBpZiAodG9vdGhTdW0gPCA1NCkgY29udGludWU7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgLy8gT3J0aG9nb25hbCBhZGphY2VudCBwZWdzXG4gICAgICAgICAgaWYgKHRvb3RoU3VtIDwgMzApIGNvbnRpbnVlOyAvLyBHYXAsIHRlZXRoIGRvbid0IHJlYWNoXG4gICAgICAgICAgaWYgKHRvb3RoU3VtID4gNjApIHtcbiAgICAgICAgICAgIGphbW1lZCA9IHRydWU7XG4gICAgICAgICAgICByZWFzb24gPSBgVGVldGggb3Zlci1tZXNoZWQgKCR7Y3VyLnRlZXRofVQgKyAke25iLnRlZXRofVQgY29sbGlkZSkhIE1hbnVhbCByZXNldCByZXF1aXJlZC5gO1xuICAgICAgICAgICAgY29uc3QgcDEgPSB0aGlzLnBlZ1RvV29ybGQoY3VyLmNvbCwgY3VyLnJvdyk7XG4gICAgICAgICAgICBjb25zdCBwMiA9IHRoaXMucGVnVG9Xb3JsZChuYi5jb2wsIG5iLnJvdyk7XG4gICAgICAgICAgICBqYW1Xb3JsZCA9IHsgeDogKHAxLnggKyBwMi54KSAqIDAuNSwgeTogKHAxLnkgKyBwMi55KSAqIDAuNSB9O1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgY29uc3QgbmV4dERpcjogR2VhckRpcmVjdGlvbiA9IGN1ci5kaXIgPT09ICdDVycgPyAnQ0NXJyA6ICdDVyc7XG4gICAgICAgIGNvbnN0IG5leHRScG0gPSAoY3VyLnJwbSAqIGN1ci50ZWV0aCkgLyBuYi50ZWV0aDtcblxuICAgICAgICBpZiAobmIuZGlyICE9PSBudWxsKSB7XG4gICAgICAgICAgaWYgKG5iLmRpciAhPT0gbmV4dERpciB8fCBNYXRoLmFicyhuYi5ycG0gLSBuZXh0UnBtKSA+IDAuNSkge1xuICAgICAgICAgICAgamFtbWVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlYXNvbiA9ICdHZWFyIGxvb3AgbG9jay11cCEgQ29uZmxpY3RpbmcgdG9vdGggcm90YXRpb24gamFtbWVkIHRoZSB0cmFpbi4nO1xuICAgICAgICAgICAgY29uc3QgcDEgPSB0aGlzLnBlZ1RvV29ybGQoY3VyLmNvbCwgY3VyLnJvdyk7XG4gICAgICAgICAgICBjb25zdCBwMiA9IHRoaXMucGVnVG9Xb3JsZChuYi5jb2wsIG5iLnJvdyk7XG4gICAgICAgICAgICBqYW1Xb3JsZCA9IHsgeDogKHAxLnggKyBwMi54KSAqIDAuNSwgeTogKHAxLnkgKyBwMi55KSAqIDAuNSB9O1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgfVxuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIG5iLmRpciA9IG5leHREaXI7XG4gICAgICAgICAgbmIucnBtID0gbmV4dFJwbTtcbiAgICAgICAgICBpZiAoIXZpc2l0ZWQuaGFzKG5rKSkge1xuICAgICAgICAgICAgdmlzaXRlZC5hZGQobmspO1xuICAgICAgICAgICAgcXVldWUucHVzaChuYik7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgcmV0dXJuIHsgamFtbWVkLCByZWFzb24sIGphbVdvcmxkIH07XG4gIH1cblxuICBwcml2YXRlIHNwYXduSmFtU21va2UoeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDE4OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMjtcbiAgICAgIGNvbnN0IHNwZCA9IDI1ICsgTWF0aC5yYW5kb20oKSAqIDg1O1xuICAgICAgdGhpcy5zbW9rZVB1ZmZzLnB1c2goe1xuICAgICAgICB4LFxuICAgICAgICB5LFxuICAgICAgICB2eDogTWF0aC5jb3MoYW5nKSAqIHNwZCxcbiAgICAgICAgdnk6IE1hdGguc2luKGFuZykgKiBzcGQgLSAyOCxcbiAgICAgICAgcjogNyArIE1hdGgucmFuZG9tKCkgKiAxMSxcbiAgICAgICAgYWxwaGE6IDAuOTIsXG4gICAgICAgIGlzU3Bhcms6IGZhbHNlLFxuICAgICAgfSk7XG4gICAgfVxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTQ7IGkrKykge1xuICAgICAgY29uc3QgYW5nID0gTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyO1xuICAgICAgY29uc3Qgc3BkID0gODAgKyBNYXRoLnJhbmRvbSgpICogMTQwO1xuICAgICAgdGhpcy5zbW9rZVB1ZmZzLnB1c2goe1xuICAgICAgICB4LFxuICAgICAgICB5LFxuICAgICAgICB2eDogTWF0aC5jb3MoYW5nKSAqIHNwZCxcbiAgICAgICAgdnk6IE1hdGguc2luKGFuZykgKiBzcGQgLSAzMCxcbiAgICAgICAgcjogMi41ICsgTWF0aC5yYW5kb20oKSAqIDIsXG4gICAgICAgIGFscGhhOiAxLjAsXG4gICAgICAgIGlzU3Bhcms6IHRydWUsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICByZXNpemUod2lkdGg6IG51bWJlciwgaGVpZ2h0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLndpZHRoID0gd2lkdGg7XG4gICAgdGhpcy5oZWlnaHQgPSBoZWlnaHQ7XG4gICAgdGhpcy5sYXlvdXRBbmREcmF3KCk7XG4gIH1cblxuICB1cGRhdGUoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLmphbVNoYWtlVGltZXIgPiAwKSB7XG4gICAgICB0aGlzLmphbVNoYWtlVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLmphbVNoYWtlVGltZXIgLSBkdCk7XG4gICAgfVxuXG4gICAgLy8gUm90YXRlIGFjdGl2ZSBnZWFyc1xuICAgIGZvciAoY29uc3QgZyBvZiB0aGlzLmdlYXJzLnZhbHVlcygpKSB7XG4gICAgICBpZiAodGhpcy5ydW5uaW5nICYmICF0aGlzLmlzSmFtbWVkICYmIGcucnBtID4gMCAmJiBnLmRpcikge1xuICAgICAgICBjb25zdCByYWRQZXJTZWMgPSAoZy5ycG0gLyA2MCkgKiBNYXRoLlBJICogMS40O1xuICAgICAgICBnLmFuZ2xlICs9IChnLmRpciA9PT0gJ0NXJyA/IDEgOiAtMSkgKiByYWRQZXJTZWMgKiBkdDtcbiAgICAgICAgZy5zcHJpdGUuc2V0Um90YXRpb24oZy5hbmdsZSk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMuaXNKYW1tZWQgJiYgdGhpcy5qYW1TaGFrZVRpbWVyID4gMCkge1xuICAgICAgICBjb25zdCBzaHVkZGVyID0gTWF0aC5zaW4odGhpcy5qYW1TaGFrZVRpbWVyICogODUpICogMC4wOTtcbiAgICAgICAgZy5zcHJpdGUuc2V0Um90YXRpb24oZy5hbmdsZSArIHNodWRkZXIpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBzbW9rZSBwdWZmcyAmIHNwYXJrcyBhdCBqYW0gcG9pbnRcbiAgICBpZiAodGhpcy5zbW9rZVB1ZmZzLmxlbmd0aCA+IDApIHtcbiAgICAgIHRoaXMuZnhHZnguY2xlYXIoKTtcbiAgICAgIGZvciAobGV0IGkgPSB0aGlzLnNtb2tlUHVmZnMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgICAgY29uc3QgcCA9IHRoaXMuc21va2VQdWZmc1tpXTtcbiAgICAgICAgcC54ICs9IHAudnggKiBkdDtcbiAgICAgICAgcC55ICs9IHAudnkgKiBkdDtcbiAgICAgICAgcC52eCAqPSAwLjk1O1xuICAgICAgICBwLnZ5ID0gcC5pc1NwYXJrID8gcC52eSArIDIyMCAqIGR0IDogcC52eSAtIDE4ICogZHQ7XG4gICAgICAgIHAuciArPSBwLmlzU3BhcmsgPyAwIDogMTIgKiBkdDtcbiAgICAgICAgcC5hbHBoYSAtPSAocC5pc1NwYXJrID8gMS44IDogMC44NSkgKiBkdDtcbiAgICAgICAgaWYgKHAuYWxwaGEgPD0gMC4wMikge1xuICAgICAgICAgIHRoaXMuc21va2VQdWZmcy5zcGxpY2UoaSwgMSk7XG4gICAgICAgICAgY29udGludWU7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKHAuaXNTcGFyaykge1xuICAgICAgICAgIHRoaXMuZnhHZnguZmlsbFN0eWxlKDB4ZmJiZjI0LCBwLmFscGhhKTtcbiAgICAgICAgICB0aGlzLmZ4R2Z4LmZpbGxDaXJjbGUocC54LCBwLnksIHAucik7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5meEdmeC5maWxsU3R5bGUoMHg5NGEzYjgsIHAuYWxwaGEgKiAwLjcyKTtcbiAgICAgICAgICB0aGlzLmZ4R2Z4LmZpbGxDaXJjbGUocC54LCBwLnksIHAucik7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLmlzSmFtbWVkICYmIHRoaXMuamFtUG9pbnQpIHtcbiAgICAgICAgdGhpcy5meEdmeC5saW5lU3R5bGUoMywgMHhmODcxNzEsIDAuOSk7XG4gICAgICAgIHRoaXMuZnhHZnguc3Ryb2tlQ2lyY2xlKHRoaXMuamFtUG9pbnQueCwgdGhpcy5qYW1Qb2ludC55LCAxOCk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLmlzSmFtbWVkICYmIHRoaXMuamFtUG9pbnQpIHtcbiAgICAgIHRoaXMuZnhHZnguY2xlYXIoKTtcbiAgICAgIHRoaXMuZnhHZngubGluZVN0eWxlKDMsIDB4Zjg3MTcxLCAwLjg1KTtcbiAgICAgIHRoaXMuZnhHZnguc3Ryb2tlQ2lyY2xlKHRoaXMuamFtUG9pbnQueCwgdGhpcy5qYW1Qb2ludC55LCAxOCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZnhHZnguY2xlYXIoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGxheW91dEFuZERyYXcoKTogdm9pZCB7XG4gICAgY29uc3QgZyA9IHRoaXMuZ2Z4O1xuICAgIGcuY2xlYXIoKTtcblxuICAgIGNvbnN0IHsgc2NhbGUsIGNlbGwsIG9yaWdpblgsIG9yaWdpblkgfSA9IHRoaXMuZ2V0R3JpZE1ldHJpY3MoKTtcbiAgICBjb25zdCBib2FyZFcgPSAodGhpcy5jb2xzIC0gMSkgKiBjZWxsICsgMTQwICogc2NhbGU7XG4gICAgY29uc3QgYm9hcmRIID0gKHRoaXMucm93cyAtIDEpICogY2VsbCArIDEzMCAqIHNjYWxlO1xuICAgIGNvbnN0IGJvYXJkWCA9IG9yaWdpblggLSA3MCAqIHNjYWxlO1xuICAgIGNvbnN0IGJvYXJkWSA9IG9yaWdpblkgLSA2NSAqIHNjYWxlO1xuXG4gICAgLy8gQmx1ZXByaW50IGdlYXJib3ggbW91bnRpbmcgcGxhdGVcbiAgICBnLmZpbGxTdHlsZSgweDEwMjIzNSwgMC44OCk7XG4gICAgZy5maWxsUm91bmRlZFJlY3QoYm9hcmRYLCBib2FyZFksIGJvYXJkVywgYm9hcmRILCAxMCk7XG4gICAgZy5saW5lU3R5bGUoMiwgMHgzOGJkZjgsIDAuNDUpO1xuICAgIGcuc3Ryb2tlUm91bmRlZFJlY3QoYm9hcmRYLCBib2FyZFksIGJvYXJkVywgYm9hcmRILCAxMCk7XG5cbiAgICAvLyBTdWJ0bGUgYmx1ZXByaW50IGdyaWQgbGluZXNcbiAgICBnLmxpbmVTdHlsZSgxLCAweDM4YmRmOCwgMC4xNCk7XG4gICAgZm9yIChsZXQgYyA9IDA7IGMgPCB0aGlzLmNvbHM7IGMrKykge1xuICAgICAgY29uc3QgeCA9IG9yaWdpblggKyBjICogY2VsbDtcbiAgICAgIGcubGluZUJldHdlZW4oeCwgYm9hcmRZICsgOCwgeCwgYm9hcmRZICsgYm9hcmRIIC0gOCk7XG4gICAgfVxuICAgIGZvciAobGV0IHIgPSAwOyByIDwgdGhpcy5yb3dzOyByKyspIHtcbiAgICAgIGNvbnN0IHkgPSBvcmlnaW5ZICsgciAqIGNlbGw7XG4gICAgICBnLmxpbmVCZXR3ZWVuKGJvYXJkWCArIDgsIHksIGJvYXJkWCArIGJvYXJkVyAtIDgsIHkpO1xuICAgIH1cblxuICAgIC8vIERyYXcgcGVncyBhbmQgdXBkYXRlIGhpdCB6b25lc1xuICAgIGZvciAoY29uc3QgcHogb2YgdGhpcy5wZWdab25lcykge1xuICAgICAgY29uc3QgcHQgPSB0aGlzLnBlZ1RvV29ybGQocHouY29sLCBwei5yb3cpO1xuICAgICAgcHouem9uZS5zZXRQb3NpdGlvbihwdC54LCBwdC55KS5zZXRTaXplKGNlbGwgKiAwLjgyLCBjZWxsICogMC44Mik7XG5cbiAgICAgIGNvbnN0IGlzRHJpdmVyID0gcHouY29sID09PSB0aGlzLmNvbmZpZy5kcml2ZXJQZWcuY29sICYmIHB6LnJvdyA9PT0gdGhpcy5jb25maWcuZHJpdmVyUGVnLnJvdztcbiAgICAgIGNvbnN0IGlzT3V0cHV0ID0gcHouY29sID09PSB0aGlzLmNvbmZpZy5vdXRwdXRQZWcuY29sICYmIHB6LnJvdyA9PT0gdGhpcy5jb25maWcub3V0cHV0UGVnLnJvdztcblxuICAgICAgaWYgKGlzT3V0cHV0KSB7XG4gICAgICAgIGcubGluZVN0eWxlKDIuNSwgMHgzNGQzOTksIDAuOSk7XG4gICAgICAgIGcuc3Ryb2tlQ2lyY2xlKHB0LngsIHB0LnksIDI2ICogc2NhbGUpO1xuICAgICAgfVxuICAgICAgaWYgKGlzRHJpdmVyKSB7XG4gICAgICAgIGcubGluZVN0eWxlKDIuNSwgMHhmMmM5NzUsIDAuOSk7XG4gICAgICAgIGcuc3Ryb2tlQ2lyY2xlKHB0LngsIHB0LnksIDI2ICogc2NhbGUpO1xuICAgICAgfVxuXG4gICAgICBnLmZpbGxTdHlsZSgweDQ3NTU2OSwgMSk7XG4gICAgICBnLmZpbGxDaXJjbGUocHQueCwgcHQueSwgNyAqIHNjYWxlKTtcbiAgICAgIGcubGluZVN0eWxlKDEuNSwgMHhjYmQ1ZTEsIDAuOCk7XG4gICAgICBnLnN0cm9rZUNpcmNsZShwdC54LCBwdC55LCA3ICogc2NhbGUpO1xuICAgIH1cblxuICAgIC8vIFBvc2l0aW9uIHBsYWNlZCBnZWFyc1xuICAgIGZvciAoY29uc3QgZ2VhciBvZiB0aGlzLmdlYXJzLnZhbHVlcygpKSB7XG4gICAgICBjb25zdCBwdCA9IHRoaXMucGVnVG9Xb3JsZChnZWFyLmNvbCwgZ2Vhci5yb3cpO1xuICAgICAgY29uc3QgcmFkID0gdGhpcy5nZWFyUmFkaXVzKGdlYXIudGVldGgsIHNjYWxlKTtcbiAgICAgIGdlYXIuc3ByaXRlLnNldFBvc2l0aW9uKHB0LngsIHB0LnkpLnNldERpc3BsYXlTaXplKHJhZCAqIDIsIHJhZCAqIDIpLnNldFJvdGF0aW9uKGdlYXIuYW5nbGUpO1xuICAgICAgY29uc3QgZGlyU3RyID0gZ2Vhci5kaXIgPyBgICR7Z2Vhci5kaXJ9YCA6ICcnO1xuICAgICAgZ2Vhci5sYWJlbC5zZXRQb3NpdGlvbihwdC54LCBwdC55KS5zZXRUZXh0KGAke2dlYXIudGVldGh9VCR7ZGlyU3RyfWApO1xuICAgIH1cblxuICAgIC8vIFBvc2l0aW9uIGRyaXZlciAmIG91dHB1dCBsYWJlbHNcbiAgICBjb25zdCBkUHQgPSB0aGlzLnBlZ1RvV29ybGQodGhpcy5jb25maWcuZHJpdmVyUGVnLmNvbCwgdGhpcy5jb25maWcuZHJpdmVyUGVnLnJvdyk7XG4gICAgY29uc3Qgb1B0ID0gdGhpcy5wZWdUb1dvcmxkKHRoaXMuY29uZmlnLm91dHB1dFBlZy5jb2wsIHRoaXMuY29uZmlnLm91dHB1dFBlZy5yb3cpO1xuICAgIHRoaXMuZHJpdmVyTGFiZWwuc2V0UG9zaXRpb24oZFB0LngsIGJvYXJkWSAtIDIyICogc2NhbGUpO1xuICAgIHRoaXMub3V0cHV0TGFiZWwuc2V0UG9zaXRpb24ob1B0LngsIGJvYXJkWSAtIDIyICogc2NhbGUpO1xuICB9XG5cbiAgZ2V0VGVsZW1ldHJ5KCk6IFRlbGVtZXRyeURhdGEge1xuICAgIGNvbnN0IG91dEdlYXIgPSB0aGlzLmdlYXJzLmdldCh0aGlzLmtleSh0aGlzLmNvbmZpZy5vdXRwdXRQZWcuY29sLCB0aGlzLmNvbmZpZy5vdXRwdXRQZWcucm93KSk7XG4gICAgY29uc3QgcnBtT2sgPSBvdXRHZWFyICYmIE1hdGguYWJzKG91dEdlYXIucnBtIC0gdGhpcy5jb25maWcudGFyZ2V0UnBtKSA8IDAuNjtcbiAgICBjb25zdCBkaXJPayA9IG91dEdlYXIgJiYgb3V0R2Vhci5kaXIgPT09IHRoaXMuY29uZmlnLnRhcmdldERpcjtcblxuICAgIHJldHVybiB7XG4gICAgICBsYWJlbDE6ICdPdXRwdXQgU2hhZnQgU3BlZWQnLFxuICAgICAgdmFsMTogdGhpcy5pc0phbW1lZFxuICAgICAgICA/ICdKQU1NRUQhJ1xuICAgICAgICA6IG91dEdlYXIgJiYgb3V0R2Vhci5ycG0gPiAwXG4gICAgICAgICAgPyBgJHtNYXRoLnJvdW5kKG91dEdlYXIucnBtKX0gUlBNICR7b3V0R2Vhci5kaXJ9YFxuICAgICAgICAgIDogJzAgUlBNIChJZGxlKScsXG4gICAgICB0b25lMTogdGhpcy5pc0phbW1lZCA/ICd3YXJuJyA6IHJwbU9rICYmIGRpck9rID8gJ2dvb2QnIDogJ25vcm1hbCcsXG4gICAgICBsYWJlbDI6ICdUYXJnZXQgU3BlYycsXG4gICAgICB2YWwyOiBgJHt0aGlzLmNvbmZpZy50YXJnZXRScG19IFJQTSAke3RoaXMuY29uZmlnLnRhcmdldERpcn1gLFxuICAgICAgdG9uZTI6ICdub3JtYWwnLFxuICAgICAgbGFiZWwzOiAnVHJhaW4gU3RhdHVzJyxcbiAgICAgIHZhbDM6IHRoaXMuaXNKYW1tZWQgPyAnTE9DS0VEIFx1MjAxNCBSRVNFVCcgOiBvdXRHZWFyICYmIG91dEdlYXIucnBtID4gMCA/ICdNRVNIRUQnIDogJ1VOTElOS0VEJyxcbiAgICAgIHRvbmUzOiB0aGlzLmlzSmFtbWVkID8gJ3dhcm4nIDogb3V0R2VhciAmJiBvdXRHZWFyLnJwbSA+IDAgPyAnZ29vZCcgOiAnbm9ybWFsJyxcbiAgICAgIGZvcm11bGE6IGBSUE1fb3V0ID0gJHt0aGlzLmNvbmZpZy5pbnB1dFJwbX0geCAoJHt0aGlzLmNvbmZpZy5pbnB1dFRlZXRofVQgLyBUX291dClgLFxuICAgIH07XG4gIH1cblxuICBidWlsZENvbnRyb2xzKGNvbnRhaW5lcjogSFRNTEVsZW1lbnQsIG9uQ2hhbmdlOiAoKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgdGhpcy5vblVpUmVmcmVzaCA9IG9uQ2hhbmdlO1xuICAgIGNvbnRhaW5lci5pbm5lckhUTUwgPSAnJztcblxuICAgIGNvbnN0IHRyYXkgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICB0cmF5LmNsYXNzTmFtZSA9ICdjdHJsLWdyb3VwJztcbiAgICB0cmF5LmlubmVySFRNTCA9IGA8c3BhbiBjbGFzcz1cImN0cmwtbGFiZWxcIj5HZWFyIFNpemU8L3NwYW4+YDtcblxuICAgIGZvciAoY29uc3QgdGVldGggb2YgdGhpcy5jb25maWcuYXZhaWxhYmxlVGVldGgpIHtcbiAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgYnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSBgYnRuLXN0ZWVsICR7dGhpcy5zZWxlY3RlZFRlZXRoID09PSB0ZWV0aCA/ICdhY3RpdmUnIDogJyd9YDtcbiAgICAgIGJ0bi50ZXh0Q29udGVudCA9IGAke3RlZXRofVRgO1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLnNlbGVjdGVkVGVldGggPSB0ZWV0aDtcbiAgICAgICAgd29ya3Nob3BBdWRpby5wbGF5KCdyYXRjaGV0X2NsaWNrJywgMS4wLCAwLjY1KTtcbiAgICAgICAgdHJheS5xdWVyeVNlbGVjdG9yQWxsKCdidXR0b24nKS5mb3JFYWNoKChiKSA9PiBiLmNsYXNzTGlzdC5yZW1vdmUoJ2FjdGl2ZScpKTtcbiAgICAgICAgYnRuLmNsYXNzTGlzdC5hZGQoJ2FjdGl2ZScpO1xuICAgICAgfSk7XG4gICAgICB0cmF5LmFwcGVuZENoaWxkKGJ0bik7XG4gICAgfVxuXG4gICAgY29uc3QgaGludCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICBoaW50LmNsYXNzTmFtZSA9ICdjdHJsLWxhYmVsJztcbiAgICBoaW50LnN0eWxlLm1hcmdpbkxlZnQgPSAnNHB4JztcbiAgICBoaW50LnRleHRDb250ZW50ID0gJ1RhcCBhbnkgcGVnIHRvIHBsYWNlL3JlbW92ZSc7XG5cbiAgICBjb250YWluZXIuYXBwZW5kQ2hpbGQodHJheSk7XG4gICAgY29udGFpbmVyLmFwcGVuZENoaWxkKGhpbnQpO1xuICB9XG5cbiAgdGVzdCgpOiBSaWdUZXN0UmVzdWx0IHtcbiAgICBjb25zdCByZXMgPSB0aGlzLnNvbHZlVHJhaW4oKTtcbiAgICBpZiAocmVzLmphbW1lZCkge1xuICAgICAgdGhpcy5pc0phbW1lZCA9IHRydWU7XG4gICAgICB0aGlzLnJ1bm5pbmcgPSBmYWxzZTtcbiAgICAgIHRoaXMuamFtUG9pbnQgPSByZXMuamFtV29ybGQ7XG4gICAgICB0aGlzLmphbVJlYXNvbiA9IHJlcy5yZWFzb247XG4gICAgICB0aGlzLmphbVNoYWtlVGltZXIgPSAwLjY1O1xuICAgICAgaWYgKHRoaXMuamFtUG9pbnQpIHtcbiAgICAgICAgdGhpcy5zcGF3bkphbVNtb2tlKHRoaXMuamFtUG9pbnQueCwgdGhpcy5qYW1Qb2ludC55KTtcbiAgICAgIH1cbiAgICAgIHdvcmtzaG9wQXVkaW8ucGxheSgnZ2Vhcl9qYW0nLCAxLjAsIDAuOTUpO1xuICAgICAgdGhpcy5sYXlvdXRBbmREcmF3KCk7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBwYXNzZWQ6IGZhbHNlLFxuICAgICAgICBqYW1tZWQ6IHRydWUsXG4gICAgICAgIGhlYWRsaW5lOiAnR0VBUiBKQU0hIFRFRVRIIExPQ0tFRCEnLFxuICAgICAgICBkZXRhaWw6IHRoaXMuamFtUmVhc29uLFxuICAgICAgfTtcbiAgICB9XG5cbiAgICB0aGlzLmlzSmFtbWVkID0gZmFsc2U7XG4gICAgdGhpcy5ydW5uaW5nID0gdHJ1ZTtcbiAgICB0aGlzLmxheW91dEFuZERyYXcoKTtcblxuICAgIGNvbnN0IG91dEdlYXIgPSB0aGlzLmdlYXJzLmdldCh0aGlzLmtleSh0aGlzLmNvbmZpZy5vdXRwdXRQZWcuY29sLCB0aGlzLmNvbmZpZy5vdXRwdXRQZWcucm93KSk7XG4gICAgaWYgKCFvdXRHZWFyIHx8IG91dEdlYXIucnBtIDw9IDApIHtcbiAgICAgIHdvcmtzaG9wQXVkaW8ucGxheSgncmF0Y2hldF9jbGljaycsIDAuOCk7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBwYXNzZWQ6IGZhbHNlLFxuICAgICAgICBoZWFkbGluZTogJ091dHB1dCBTaGFmdCBEaXNjb25uZWN0ZWQnLFxuICAgICAgICBkZXRhaWw6ICdNZXNoIGEgY29udGludW91cyB0cmFpbiBvZiBzdGVlbCBnZWFycyBmcm9tIHRoZSBicmFzcyBJbnB1dCBHZWFyIHRvIHRoZSBncmVlbiBPdXRwdXQgU2hhZnQuJyxcbiAgICAgIH07XG4gICAgfVxuXG4gICAgY29uc3QgcnBtT2sgPSBNYXRoLmFicyhvdXRHZWFyLnJwbSAtIHRoaXMuY29uZmlnLnRhcmdldFJwbSkgPCAwLjY7XG4gICAgY29uc3QgZGlyT2sgPSBvdXRHZWFyLmRpciA9PT0gdGhpcy5jb25maWcudGFyZ2V0RGlyO1xuXG4gICAgaWYgKCFycG1PayB8fCAhZGlyT2spIHtcbiAgICAgIHdvcmtzaG9wQXVkaW8ucGxheSgnZ2Vhcl9jbHVuaycsIDAuOTUpO1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgcGFzc2VkOiBmYWxzZSxcbiAgICAgICAgaGVhZGxpbmU6IGBPdXRwdXQgUnVubmluZyBhdCAke01hdGgucm91bmQob3V0R2Vhci5ycG0pfSBSUE0gJHtvdXRHZWFyLmRpcn1gLFxuICAgICAgICBkZXRhaWw6IGBUYXJnZXQgaXMgJHt0aGlzLmNvbmZpZy50YXJnZXRScG19IFJQTSAke3RoaXMuY29uZmlnLnRhcmdldERpcn0uIENoZWNrIGdlYXIgdG9vdGggcmF0aW8gYW5kIGlkbGVyIGNvdW50IWAsXG4gICAgICB9O1xuICAgIH1cblxuICAgIHdvcmtzaG9wQXVkaW8ucGxheSgnZ2Vhcl9jbHVuaycsIDEuMik7XG4gICAgcmV0dXJuIHtcbiAgICAgIHBhc3NlZDogdHJ1ZSxcbiAgICAgIGhlYWRsaW5lOiBgR2VhciBUcmFpbiBDZXJ0aWZpZWQhICgke01hdGgucm91bmQob3V0R2Vhci5ycG0pfSBSUE0gJHtvdXRHZWFyLmRpcn0pYCxcbiAgICAgIGRldGFpbDogYENsZWFuIHRvb3RoIG1lc2ggYWNoaWV2ZWQgZXhhY3QgJHt0aGlzLmNvbmZpZy50YXJnZXRScG19IFJQTSAke3RoaXMuY29uZmlnLnRhcmdldERpcn0gb3V0cHV0IHdpdGggemVybyBiYWNrbGFzaC5gLFxuICAgIH07XG4gIH1cblxuICByZXNldCgpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IFtrLCBnZWFyXSBvZiBBcnJheS5mcm9tKHRoaXMuZ2VhcnMuZW50cmllcygpKSkge1xuICAgICAgaWYgKCFnZWFyLmZpeGVkKSB7XG4gICAgICAgIGdlYXIuc3ByaXRlLmRlc3Ryb3koKTtcbiAgICAgICAgZ2Vhci5sYWJlbC5kZXN0cm95KCk7XG4gICAgICAgIHRoaXMuZ2VhcnMuZGVsZXRlKGspO1xuICAgICAgfVxuICAgIH1cbiAgICB0aGlzLmlzSmFtbWVkID0gZmFsc2U7XG4gICAgdGhpcy5ydW5uaW5nID0gZmFsc2U7XG4gICAgdGhpcy5qYW1Qb2ludCA9IG51bGw7XG4gICAgdGhpcy5qYW1SZWFzb24gPSAnJztcbiAgICB0aGlzLnNtb2tlUHVmZnMgPSBbXTtcbiAgICB0aGlzLmZ4R2Z4LmNsZWFyKCk7XG4gICAgd29ya3Nob3BBdWRpby5wbGF5KCdyZXNldF9jbGFuaycpO1xuICAgIHRoaXMuc29sdmVUcmFpbigpO1xuICAgIHRoaXMubGF5b3V0QW5kRHJhdygpO1xuICAgIHRoaXMub25VaVJlZnJlc2g/LigpO1xuICB9XG5cbiAgZGVzdHJveSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRhaW5lci5kZXN0cm95KHRydWUpO1xuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCB0eXBlIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG5leHBvcnQgdHlwZSBTZnhLZXkgPVxuICB8ICdyYXRjaGV0X2NsaWNrJ1xuICB8ICdnZWFyX2NsdW5rJ1xuICB8ICdnZWFyX2phbSdcbiAgfCAncm9wZV9jcmVhaydcbiAgfCAnaHlkcmF1bGljX2hpc3MnXG4gIHwgJ3N1Y2Nlc3NfY2hpbWUnXG4gIHwgJ2JsdWVwcmludF91bmxvY2snXG4gIHwgJ3Jlc2V0X2NsYW5rJztcblxuY2xhc3MgV29ya3Nob3BBdWRpbyB7XG4gIHByaXZhdGUgbWFuYWdlcjogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGxvYWRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGJnbVN0YXJ0ZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLm1hbmFnZXIgPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAuMzQsXG4gICAgICBzZnhWb2x1bWU6IDAuNzIsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ3RvcnF1ZV90YWNrbGVfbXV0ZV92MScsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDQ1LFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgaW5pdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgYXdhaXQgdGhpcy5tYW5hZ2VyLmxvYWQoe1xuICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL3dvcmtzaG9wX2JnbS5tcDMnLFxuICAgICAgcmF0Y2hldF9jbGljazogJ2Fzc2V0cy9hdWRpby9yYXRjaGV0X2NsaWNrLndhdicsXG4gICAgICBnZWFyX2NsdW5rOiAnYXNzZXRzL2F1ZGlvL2dlYXJfY2x1bmsud2F2JyxcbiAgICAgIGdlYXJfamFtOiAnYXNzZXRzL2F1ZGlvL2dlYXJfamFtLndhdicsXG4gICAgICByb3BlX2NyZWFrOiAnYXNzZXRzL2F1ZGlvL3JvcGVfY3JlYWsud2F2JyxcbiAgICAgIGh5ZHJhdWxpY19oaXNzOiAnYXNzZXRzL2F1ZGlvL2h5ZHJhdWxpY19oaXNzLndhdicsXG4gICAgICBzdWNjZXNzX2NoaW1lOiAnYXNzZXRzL2F1ZGlvL3N1Y2Nlc3NfY2hpbWUud2F2JyxcbiAgICAgIGJsdWVwcmludF91bmxvY2s6ICdhc3NldHMvYXVkaW8vYmx1ZXByaW50X3VubG9jay53YXYnLFxuICAgICAgcmVzZXRfY2xhbms6ICdhc3NldHMvYXVkaW8vcmVzZXRfY2xhbmsud2F2JyxcbiAgICB9KTtcbiAgfVxuXG4gIHVubG9ja0FuZFN0YXJ0QmdtKCk6IHZvaWQge1xuICAgIHRoaXMubWFuYWdlci51bmxvY2soKTtcbiAgICBpZiAoIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMubWFuYWdlci5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4zNCwgZmFkZU1zOiA2MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgcGxheShrZXk6IFNmeEtleSwgcmF0ZSA9IDEuMCwgdm9sdW1lID0gMC44NSk6IHZvaWQge1xuICAgIHRoaXMubWFuYWdlci51bmxvY2soKTtcbiAgICB0aGlzLm1hbmFnZXIucGxheVNmeChrZXksIHsgcmF0ZSwgdm9sdW1lLCBqaXR0ZXI6IDAuMDQgfSk7XG4gIH1cblxuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHRoaXMubWFuYWdlci51bmxvY2soKTtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMubWFuYWdlci50b2dnbGVNdXRlKCk7XG4gICAgcmV0dXJuIG11dGVkO1xuICB9XG5cbiAgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKTtcbiAgfVxufVxuXG5leHBvcnQgY29uc3Qgd29ya3Nob3BBdWRpbyA9IG5ldyBXb3Jrc2hvcEF1ZGlvKCk7XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgd29ya3Nob3BBdWRpbyB9IGZyb20gJy4uL3N5c3RlbXMvYXVkaW8nO1xuaW1wb3J0IHR5cGUgeyBDaGFsbGVuZ2VEZWYsIEh5ZHJhdWxpY0NvbmZpZywgUmlnVGVzdFJlc3VsdCwgVGVsZW1ldHJ5RGF0YSB9IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB0eXBlIHsgQmFzZVJpZyB9IGZyb20gJy4vQmFzZVJpZyc7XG5cbmNvbnN0IEExX09QVElPTlMgPSBbMSwgMiwgNCwgNSwgMTBdO1xuY29uc3QgQTJfT1BUSU9OUyA9IFs0LCA4LCAxMCwgMjAsIDQwLCA1MF07XG5cbmV4cG9ydCBjbGFzcyBIeWRyYXVsaWNSaWcgaW1wbGVtZW50cyBCYXNlUmlnIHtcbiAgcmVhZG9ubHkgZGlzY2lwbGluZSA9ICdoeWRyYXVsaWMnIGFzIGNvbnN0O1xuICBpc0phbW1lZCA9IGZhbHNlO1xuXG4gIHByaXZhdGUgc2NlbmU6IFBoYXNlci5TY2VuZTtcbiAgcHJpdmF0ZSBjb250YWluZXI6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHByaXZhdGUgZ2Z4OiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgY29uZmlnITogSHlkcmF1bGljQ29uZmlnO1xuXG4gIHByaXZhdGUgYTEgPSAyO1xuICBwcml2YXRlIGEyID0gMTA7XG4gIHByaXZhdGUgZjEgPSAxMDA7XG5cbiAgcHJpdmF0ZSBnYXVnZUxlZnQhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgZ2F1Z2VSaWdodCE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSB3ZWlnaHRTcHJpdGUhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgd2VpZ2h0VGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIGxlZnRQc2lUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgcmlnaHRQc2lUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgdGFyZ2V0TGluZVRleHQhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcblxuICBwcml2YXRlIHByZXNzdXJlQW5pbSA9IDA7IC8vIDAuLjFcbiAgcHJpdmF0ZSB0YXJnZXRQcmVzc3VyZUFuaW0gPSAwO1xuICBwcml2YXRlIGxpZnRQcm9ncmVzcyA9IDA7XG4gIHByaXZhdGUgdGFyZ2V0TGlmdFByb2dyZXNzID0gMDtcbiAgcHJpdmF0ZSBmbG93UGhhc2UgPSAwO1xuICBwcml2YXRlIG92ZXJwcmVzc3VyZVRpbWVyID0gMDtcblxuICBwcml2YXRlIHdpZHRoID0gMTI4MDtcbiAgcHJpdmF0ZSBoZWlnaHQgPSA3MjA7XG4gIHByaXZhdGUgb25VaVJlZnJlc2g/OiAoKSA9PiB2b2lkO1xuXG4gIGNvbnN0cnVjdG9yKHNjZW5lOiBQaGFzZXIuU2NlbmUpIHtcbiAgICB0aGlzLnNjZW5lID0gc2NlbmU7XG4gICAgdGhpcy5jb250YWluZXIgPSBzY2VuZS5hZGQuY29udGFpbmVyKDAsIDApLnNldERlcHRoKDIwKTtcbiAgICB0aGlzLmdmeCA9IHNjZW5lLmFkZC5ncmFwaGljcygpO1xuICAgIHRoaXMuY29udGFpbmVyLmFkZCh0aGlzLmdmeCk7XG4gIH1cblxuICBtb3VudChjaGFsbGVuZ2U6IENoYWxsZW5nZURlZiwgd2lkdGg6IG51bWJlciwgaGVpZ2h0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmNvbmZpZyA9IGNoYWxsZW5nZS5oeWRyYXVsaWMhO1xuICAgIHRoaXMuYTEgPSB0aGlzLmNvbmZpZy5pbml0aWFsQTE7XG4gICAgdGhpcy5hMiA9IHRoaXMuY29uZmlnLmluaXRpYWxBMjtcbiAgICB0aGlzLmYxID0gdGhpcy5jb25maWcuaW5pdGlhbEYxO1xuICAgIHRoaXMucHJlc3N1cmVBbmltID0gMDtcbiAgICB0aGlzLnRhcmdldFByZXNzdXJlQW5pbSA9IDA7XG4gICAgdGhpcy5saWZ0UHJvZ3Jlc3MgPSAwO1xuICAgIHRoaXMudGFyZ2V0TGlmdFByb2dyZXNzID0gMDtcbiAgICB0aGlzLm92ZXJwcmVzc3VyZVRpbWVyID0gMDtcbiAgICB0aGlzLndpZHRoID0gd2lkdGg7XG4gICAgdGhpcy5oZWlnaHQgPSBoZWlnaHQ7XG5cbiAgICB0aGlzLmdhdWdlTGVmdCA9IHRoaXMuc2NlbmUuYWRkLmltYWdlKDAsIDAsICdwcmVzc3VyZV9nYXVnZScpLnNldE9yaWdpbigwLjUsIDAuNSk7XG4gICAgdGhpcy5nYXVnZVJpZ2h0ID0gdGhpcy5zY2VuZS5hZGQuaW1hZ2UoMCwgMCwgJ3ByZXNzdXJlX2dhdWdlJykuc2V0T3JpZ2luKDAuNSwgMC41KTtcbiAgICB0aGlzLndlaWdodFNwcml0ZSA9IHRoaXMuc2NlbmUuYWRkLmltYWdlKDAsIDAsICd3ZWlnaHRfY3JhdGUnKS5zZXRPcmlnaW4oMC41LCAwLjg1KTtcblxuICAgIHRoaXMud2VpZ2h0VGV4dCA9IHRoaXMuc2NlbmUuYWRkXG4gICAgICAudGV4dCgwLCAwLCBgJHt0aGlzLmNvbmZpZy50YXJnZXRXZWlnaHRMYnN9IExCU2AsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1NwYWNlIE1vbm8sIG1vbm9zcGFjZScsXG4gICAgICAgIGZvbnRTaXplOiAnMTRweCcsXG4gICAgICAgIGNvbG9yOiAnI2YyYzk3NScsXG4gICAgICAgIHN0cm9rZTogJyMwYzEzMWMnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDQsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSk7XG5cbiAgICB0aGlzLmxlZnRQc2lUZXh0ID0gdGhpcy5zY2VuZS5hZGRcbiAgICAgIC50ZXh0KDAsIDAsICcwIFBTSScsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1NwYWNlIE1vbm8sIG1vbm9zcGFjZScsXG4gICAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICAgIGNvbG9yOiAnI2YyYzk3NScsXG4gICAgICAgIGJhY2tncm91bmRDb2xvcjogJ3JnYmEoMTQsIDI0LCAzNiwgMC45KScsXG4gICAgICAgIHBhZGRpbmc6IHsgeDogNiwgeTogMiB9LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpO1xuXG4gICAgdGhpcy5yaWdodFBzaVRleHQgPSB0aGlzLnNjZW5lLmFkZFxuICAgICAgLnRleHQoMCwgMCwgJzAgUFNJJywge1xuICAgICAgICBmb250RmFtaWx5OiAnU3BhY2UgTW9ubywgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6ICcxMnB4JyxcbiAgICAgICAgY29sb3I6ICcjZjJjOTc1JyxcbiAgICAgICAgYmFja2dyb3VuZENvbG9yOiAncmdiYSgxNCwgMjQsIDM2LCAwLjkpJyxcbiAgICAgICAgcGFkZGluZzogeyB4OiA2LCB5OiAyIH0sXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSk7XG5cbiAgICB0aGlzLnRhcmdldExpbmVUZXh0ID0gdGhpcy5zY2VuZS5hZGRcbiAgICAgIC50ZXh0KDAsIDAsICdUQVJHRVQgTElGVCcsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1NwYWNlIE1vbm8sIG1vbm9zcGFjZScsXG4gICAgICAgIGZvbnRTaXplOiAnMTFweCcsXG4gICAgICAgIGNvbG9yOiAnIzM0ZDM5OScsXG4gICAgICAgIGJhY2tncm91bmRDb2xvcjogJ3JnYmEoMTAsIDI0LCAzMiwgMC44NSknLFxuICAgICAgICBwYWRkaW5nOiB7IHg6IDUsIHk6IDIgfSxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAsIDAuNSk7XG5cbiAgICB0aGlzLmNvbnRhaW5lci5hZGQoW1xuICAgICAgdGhpcy5nYXVnZUxlZnQsXG4gICAgICB0aGlzLmdhdWdlUmlnaHQsXG4gICAgICB0aGlzLndlaWdodFNwcml0ZSxcbiAgICAgIHRoaXMud2VpZ2h0VGV4dCxcbiAgICAgIHRoaXMubGVmdFBzaVRleHQsXG4gICAgICB0aGlzLnJpZ2h0UHNpVGV4dCxcbiAgICAgIHRoaXMudGFyZ2V0TGluZVRleHQsXG4gICAgXSk7XG4gICAgdGhpcy5yZWRyYXcoKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0TWV0cmljcygpIHtcbiAgICBjb25zdCBwc2kgPSB0aGlzLmYxIC8gdGhpcy5hMTtcbiAgICBjb25zdCBtYSA9IHRoaXMuYTIgLyB0aGlzLmExO1xuICAgIGNvbnN0IGYyID0gdGhpcy5mMSAqIG1hO1xuICAgIHJldHVybiB7IHBzaSwgbWEsIGYyIH07XG4gIH1cblxuICByZXNpemUod2lkdGg6IG51bWJlciwgaGVpZ2h0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLndpZHRoID0gd2lkdGg7XG4gICAgdGhpcy5oZWlnaHQgPSBoZWlnaHQ7XG4gICAgdGhpcy5yZWRyYXcoKTtcbiAgfVxuXG4gIHVwZGF0ZShkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgbGV0IGRpcnR5ID0gZmFsc2U7XG4gICAgaWYgKE1hdGguYWJzKHRoaXMudGFyZ2V0UHJlc3N1cmVBbmltIC0gdGhpcy5wcmVzc3VyZUFuaW0pID4gMC4wMDIpIHtcbiAgICAgIHRoaXMucHJlc3N1cmVBbmltICs9ICh0aGlzLnRhcmdldFByZXNzdXJlQW5pbSAtIHRoaXMucHJlc3N1cmVBbmltKSAqIE1hdGgubWluKDEsIGR0ICogNS4yKTtcbiAgICAgIGRpcnR5ID0gdHJ1ZTtcbiAgICB9XG4gICAgaWYgKE1hdGguYWJzKHRoaXMudGFyZ2V0TGlmdFByb2dyZXNzIC0gdGhpcy5saWZ0UHJvZ3Jlc3MpID4gMC4wMDIpIHtcbiAgICAgIHRoaXMubGlmdFByb2dyZXNzICs9ICh0aGlzLnRhcmdldExpZnRQcm9ncmVzcyAtIHRoaXMubGlmdFByb2dyZXNzKSAqIE1hdGgubWluKDEsIGR0ICogNC4wKTtcbiAgICAgIGRpcnR5ID0gdHJ1ZTtcbiAgICB9XG4gICAgaWYgKHRoaXMucHJlc3N1cmVBbmltID4gMC4wNSkge1xuICAgICAgdGhpcy5mbG93UGhhc2UgPSAodGhpcy5mbG93UGhhc2UgKyBkdCAqICg1NSArIHRoaXMucHJlc3N1cmVBbmltICogOTApKSAlIDMyO1xuICAgICAgZGlydHkgPSB0cnVlO1xuICAgIH1cbiAgICBpZiAodGhpcy5vdmVycHJlc3N1cmVUaW1lciA+IDApIHtcbiAgICAgIHRoaXMub3ZlcnByZXNzdXJlVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLm92ZXJwcmVzc3VyZVRpbWVyIC0gZHQpO1xuICAgICAgZGlydHkgPSB0cnVlO1xuICAgIH1cbiAgICBpZiAoZGlydHkpIHRoaXMucmVkcmF3KCk7XG4gIH1cblxuICBwcml2YXRlIHJlZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCBnID0gdGhpcy5nZng7XG4gICAgZy5jbGVhcigpO1xuXG4gICAgY29uc3QgdyA9IHRoaXMud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuaGVpZ2h0O1xuICAgIGNvbnN0IHNjYWxlID0gUGhhc2VyLk1hdGguQ2xhbXAoTWF0aC5taW4odyAvIDExODAsIGggLyA2NjApLCAwLjU2LCAxLjAyKTtcbiAgICBjb25zdCBiZW5jaFkgPSBoIC0gTWF0aC5tYXgoOTYsIGggKiAwLjE2KTtcbiAgICBjb25zdCBjZW50ZXJYID0gdyAqIDAuNDU7XG5cbiAgICBjb25zdCBsZWZ0WCA9IGNlbnRlclggLSAxNTUgKiBzY2FsZTtcbiAgICBjb25zdCByaWdodFggPSBjZW50ZXJYICsgMTM1ICogc2NhbGU7XG4gICAgY29uc3QgcGlwZVkgPSBiZW5jaFkgLSAyNiAqIHNjYWxlO1xuICAgIGNvbnN0IGN5bEggPSAxNjUgKiBzY2FsZTtcbiAgICBjb25zdCBjeWxUb3BZID0gcGlwZVkgLSBjeWxIO1xuXG4gICAgLy8gQ3lsaW5kZXIgd2lkdGhzIHNjYWxlIHZpc3VhbGx5IHdpdGggcGlzdG9uIGFyZWEgQTEgYW5kIEEyXG4gICAgY29uc3QgbGVmdFcgPSBQaGFzZXIuTWF0aC5DbGFtcCgzNCArIE1hdGguc3FydCh0aGlzLmExKSAqIDE0LCA0MiwgODYpICogc2NhbGU7XG4gICAgY29uc3QgcmlnaHRXID0gUGhhc2VyLk1hdGguQ2xhbXAoNTIgKyBNYXRoLnNxcnQodGhpcy5hMikgKiAxNCwgNjgsIDE0NikgKiBzY2FsZTtcblxuICAgIGNvbnN0IHsgcHNpIH0gPSB0aGlzLmdldE1ldHJpY3MoKTtcbiAgICBjb25zdCBsaXZlUHNpID0gcHNpICogdGhpcy5wcmVzc3VyZUFuaW07XG4gICAgY29uc3QgaXNPdmVyID0gbGl2ZVBzaSA+IHRoaXMuY29uZmlnLm1heFNhZmVQc2kgKyAwLjE7XG5cbiAgICAvLyBGbHVpZCBsZXZlbHNcbiAgICBjb25zdCBzdHJva2VEb3duID0gdGhpcy5wcmVzc3VyZUFuaW0gKiA1NiAqIHNjYWxlO1xuICAgIGNvbnN0IGxlZnRQaXN0b25ZID0gY3lsVG9wWSArIDI0ICogc2NhbGUgKyBzdHJva2VEb3duO1xuICAgIGNvbnN0IHJpZ2h0TGlmdFB4ID0gdGhpcy5saWZ0UHJvZ3Jlc3MgKiA3NiAqIHNjYWxlO1xuICAgIGNvbnN0IHJpZ2h0UGlzdG9uWSA9IGN5bFRvcFkgKyA5MCAqIHNjYWxlIC0gcmlnaHRMaWZ0UHg7XG5cbiAgICAvLyBUYXJnZXQgbGlmdCBsaW5lIGFib3ZlIHJpZ2h0IGN5bGluZGVyXG4gICAgY29uc3QgdGFyZ2V0WSA9IGN5bFRvcFkgKyAxNCAqIHNjYWxlIC0gNDAgKiBzY2FsZTtcbiAgICBnLmxpbmVTdHlsZSgyLCAweDM0ZDM5OSwgMC44KTtcbiAgICBmb3IgKGxldCB4ID0gcmlnaHRYIC0gcmlnaHRXICogMC44NTsgeCA8IHJpZ2h0WCArIHJpZ2h0VyAqIDAuODU7IHggKz0gMTIpIHtcbiAgICAgIGcubGluZUJldHdlZW4oeCwgdGFyZ2V0WSwgeCArIDcsIHRhcmdldFkpO1xuICAgIH1cbiAgICB0aGlzLnRhcmdldExpbmVUZXh0LnNldFBvc2l0aW9uKHJpZ2h0WCArIHJpZ2h0VyAqIDAuNjUsIHRhcmdldFkpO1xuXG4gICAgLy8gSHlkcmF1bGljIGZsdWlkIGZpbGwgKGdsb3dpbmcgYW1iZXIvY3lhbiBvaWwpXG4gICAgY29uc3QgZmx1aWRDb2xvciA9IGlzT3ZlciA/IDB4Zjg3MTcxIDogMHgzOGJkZjg7XG4gICAgZy5maWxsU3R5bGUoZmx1aWRDb2xvciwgMC41Mik7XG4gICAgLy8gTGVmdCBjeWxpbmRlciBvaWxcbiAgICBnLmZpbGxSZWN0KGxlZnRYIC0gbGVmdFcgLyAyICsgNSwgbGVmdFBpc3RvblksIGxlZnRXIC0gMTAsIHBpcGVZIC0gbGVmdFBpc3RvblkgKyAxMCk7XG4gICAgLy8gUmlnaHQgY3lsaW5kZXIgb2lsXG4gICAgZy5maWxsUmVjdChyaWdodFggLSByaWdodFcgLyAyICsgNSwgcmlnaHRQaXN0b25ZLCByaWdodFcgLSAxMCwgcGlwZVkgLSByaWdodFBpc3RvblkgKyAxMCk7XG4gICAgLy8gQm90dG9tIGNvbm5lY3RpbmcgcGlwZSBvaWxcbiAgICBnLmZpbGxSZWN0KGxlZnRYLCBwaXBlWSAtIDEyICogc2NhbGUsIHJpZ2h0WCAtIGxlZnRYLCAyNCAqIHNjYWxlKTtcblxuICAgIC8vIEFuaW1hdGVkIGZsdWlkIGZsb3cgcGFydGljbGVzIHN0cmVhbWluZyBhbG9uZyBib3R0b20gcGlwZVxuICAgIGcuZmlsbFN0eWxlKDB4ZTBmMmZlLCAwLjg4KTtcbiAgICBmb3IgKGxldCBmeCA9IGxlZnRYICsgdGhpcy5mbG93UGhhc2U7IGZ4IDwgcmlnaHRYIC0gODsgZnggKz0gMzIpIHtcbiAgICAgIGcuZmlsbFRyaWFuZ2xlKGZ4ICsgNiwgcGlwZVksIGZ4IC0gNCwgcGlwZVkgLSA0LCBmeCAtIDQsIHBpcGVZICsgNCk7XG4gICAgfVxuXG4gICAgLy8gU3RlZWwgY3lsaW5kZXIgd2FsbHMgKGN1dGF3YXkgZnJhbWUpXG4gICAgZy5saW5lU3R5bGUoNSwgMHg5NGEzYjgsIDEpO1xuICAgIC8vIExlZnQgVS13YWxsXG4gICAgZy5zdHJva2VSZWN0KGxlZnRYIC0gbGVmdFcgLyAyLCBjeWxUb3BZLCBsZWZ0VywgY3lsSCArIDE0ICogc2NhbGUpO1xuICAgIC8vIFJpZ2h0IFUtd2FsbFxuICAgIGcuc3Ryb2tlUmVjdChyaWdodFggLSByaWdodFcgLyAyLCBjeWxUb3BZLCByaWdodFcsIGN5bEggKyAxNCAqIHNjYWxlKTtcbiAgICAvLyBDb25uZWN0aW5nIGNvbmR1aXQgd2FsbFxuICAgIGcubGluZVN0eWxlKDQsIDB4NjQ3NDhiLCAxKTtcbiAgICBnLmxpbmVCZXR3ZWVuKGxlZnRYICsgbGVmdFcgLyAyLCBwaXBlWSAtIDEzICogc2NhbGUsIHJpZ2h0WCAtIHJpZ2h0VyAvIDIsIHBpcGVZIC0gMTMgKiBzY2FsZSk7XG4gICAgZy5saW5lQmV0d2VlbihsZWZ0WCArIGxlZnRXIC8gMiwgcGlwZVkgKyAxMyAqIHNjYWxlLCByaWdodFggLSByaWdodFcgLyAyLCBwaXBlWSArIDEzICogc2NhbGUpO1xuXG4gICAgLy8gTGVmdCBJbnB1dCBQaXN0b24gSGVhZCAmIFB1c2ggUm9kXG4gICAgZy5maWxsU3R5bGUoMHhkNGEyNGMsIDEpO1xuICAgIGcuZmlsbFJvdW5kZWRSZWN0KGxlZnRYIC0gbGVmdFcgLyAyICsgNCwgbGVmdFBpc3RvblkgLSAxMiAqIHNjYWxlLCBsZWZ0VyAtIDgsIDE0ICogc2NhbGUsIDMpO1xuICAgIGcuZmlsbFN0eWxlKDB4Y2JkNWUxLCAxKTtcbiAgICBnLmZpbGxSZWN0KGxlZnRYIC0gNiAqIHNjYWxlLCBsZWZ0UGlzdG9uWSAtIDY0ICogc2NhbGUsIDEyICogc2NhbGUsIDU0ICogc2NhbGUpO1xuICAgIGcuZmlsbFN0eWxlKDB4ZDRhMjRjLCAxKTtcbiAgICBnLmZpbGxSb3VuZGVkUmVjdChsZWZ0WCAtIDI4ICogc2NhbGUsIGxlZnRQaXN0b25ZIC0gNzQgKiBzY2FsZSwgNTYgKiBzY2FsZSwgMTIgKiBzY2FsZSwgNCk7XG5cbiAgICAvLyBSaWdodCBPdXRwdXQgUGlzdG9uIEhlYWQgJiBMaWZ0IFBsYXRlblxuICAgIGcuZmlsbFN0eWxlKDB4ZDRhMjRjLCAxKTtcbiAgICBnLmZpbGxSb3VuZGVkUmVjdChyaWdodFggLSByaWdodFcgLyAyICsgNCwgcmlnaHRQaXN0b25ZIC0gMTQgKiBzY2FsZSwgcmlnaHRXIC0gOCwgMTYgKiBzY2FsZSwgMyk7XG4gICAgZy5maWxsU3R5bGUoMHhjYmQ1ZTEsIDEpO1xuICAgIGcuZmlsbFJlY3QocmlnaHRYIC0gMTAgKiBzY2FsZSwgcmlnaHRQaXN0b25ZIC0gNTYgKiBzY2FsZSwgMjAgKiBzY2FsZSwgNDQgKiBzY2FsZSk7XG4gICAgZy5maWxsU3R5bGUoMHg0NzU1NjksIDEpO1xuICAgIGcuZmlsbFJvdW5kZWRSZWN0KHJpZ2h0WCAtIHJpZ2h0VyAqIDAuNTYsIHJpZ2h0UGlzdG9uWSAtIDY0ICogc2NhbGUsIHJpZ2h0VyAqIDEuMTIsIDEyICogc2NhbGUsIDMpO1xuXG4gICAgLy8gQ2FsaWJyYXRpb24gd2VpZ2h0IG9uIHJpZ2h0IHBsYXRlblxuICAgIHRoaXMud2VpZ2h0U3ByaXRlLnNldFBvc2l0aW9uKHJpZ2h0WCwgcmlnaHRQaXN0b25ZIC0gNjIgKiBzY2FsZSkuc2V0U2NhbGUoMC4zOCAqIHNjYWxlKTtcbiAgICB0aGlzLndlaWdodFRleHQuc2V0UG9zaXRpb24ocmlnaHRYLCByaWdodFBpc3RvblkgLSA4NiAqIHNjYWxlKTtcblxuICAgIC8vIEFuYWxvZyBQcmVzc3VyZSBHYXVnZXMgKGxlZnQgJiByaWdodCkgd2l0aCBhbmltYXRlZCBuZWVkbGVzIVxuICAgIGNvbnN0IGdhdWdlU2NhbGUgPSAwLjM0ICogc2NhbGU7XG4gICAgY29uc3QgZ2F1Z2VZID0gY3lsVG9wWSAtIDY4ICogc2NhbGU7XG4gICAgY29uc3QgZ2F1Z2VMWCA9IGxlZnRYIC0gNDAgKiBzY2FsZTtcbiAgICBjb25zdCBnYXVnZVJYID0gY2VudGVyWCAtIDEwICogc2NhbGU7XG5cbiAgICB0aGlzLmdhdWdlTGVmdC5zZXRQb3NpdGlvbihnYXVnZUxYLCBnYXVnZVkpLnNldFNjYWxlKGdhdWdlU2NhbGUpO1xuICAgIHRoaXMuZ2F1Z2VSaWdodC5zZXRQb3NpdGlvbihnYXVnZVJYLCBnYXVnZVkpLnNldFNjYWxlKGdhdWdlU2NhbGUpO1xuXG4gICAgLy8gRHJhdyBjb25uZWN0aW5nIGJyYXNzIHByZXNzdXJlIHR1YmVzIGZyb20gZ2F1Z2VzXG4gICAgZy5saW5lU3R5bGUoMywgMHhkNGEyNGMsIDAuOSk7XG4gICAgZy5saW5lQmV0d2VlbihnYXVnZUxYLCBnYXVnZVkgKyA0MiAqIHNjYWxlLCBnYXVnZUxYLCBwaXBlWSk7XG4gICAgZy5saW5lQmV0d2VlbihnYXVnZUxYLCBwaXBlWSwgbGVmdFggLSBsZWZ0VyAvIDIsIHBpcGVZKTtcbiAgICBnLmxpbmVCZXR3ZWVuKGdhdWdlUlgsIGdhdWdlWSArIDQyICogc2NhbGUsIGdhdWdlUlgsIHBpcGVZIC0gMTMgKiBzY2FsZSk7XG5cbiAgICAvLyBEcmF3IGR5bmFtaWMgZ2F1Z2UgbmVlZGxlcyAoc3dlZXAgZnJvbSAtMTM1IGRlZyB0byArMTM1IGRlZyBvdmVyIDAuLjEyMCBQU0kpXG4gICAgY29uc3QgbWF4RGlhbFBzaSA9IE1hdGgubWF4KDEwMCwgdGhpcy5jb25maWcubWF4U2FmZVBzaSAqIDEuNCk7XG4gICAgY29uc3Qgaml0dGVyID0gdGhpcy5vdmVycHJlc3N1cmVUaW1lciA+IDAgPyBNYXRoLnNpbih0aGlzLm92ZXJwcmVzc3VyZVRpbWVyICogNzApICogMC4wOCA6IDA7XG4gICAgY29uc3Qgbm9ybVBzaSA9IFBoYXNlci5NYXRoLkNsYW1wKGxpdmVQc2kgLyBtYXhEaWFsUHNpLCAwLCAxLjA4KTtcbiAgICBjb25zdCBuZWVkbGVBbmdsZSA9IFBoYXNlci5NYXRoLkRlZ1RvUmFkKC0xMzUgKyBub3JtUHNpICogMjcwKSArIGppdHRlcjtcblxuICAgIGZvciAoY29uc3QgZ3ggb2YgW2dhdWdlTFgsIGdhdWdlUlhdKSB7XG4gICAgICBjb25zdCBuTGVuID0gMjggKiBzY2FsZTtcbiAgICAgIGNvbnN0IG54ID0gZ3ggKyBNYXRoLnNpbihuZWVkbGVBbmdsZSkgKiBuTGVuO1xuICAgICAgY29uc3QgbnkgPSBnYXVnZVkgLSBNYXRoLmNvcyhuZWVkbGVBbmdsZSkgKiBuTGVuO1xuICAgICAgZy5saW5lU3R5bGUoMywgaXNPdmVyID8gMHhlZjQ0NDQgOiAweDFlMjkzYiwgMSk7XG4gICAgICBnLmxpbmVCZXR3ZWVuKGd4LCBnYXVnZVksIG54LCBueSk7XG4gICAgICBnLmZpbGxTdHlsZSgweGQ0YTI0YywgMSk7XG4gICAgICBnLmZpbGxDaXJjbGUoZ3gsIGdhdWdlWSwgNC41ICogc2NhbGUpO1xuICAgIH1cblxuICAgIC8vIE92ZXJwcmVzc3VyZSByZWxpZWYgc3RlYW0gcHVmZlxuICAgIGlmICh0aGlzLm92ZXJwcmVzc3VyZVRpbWVyID4gMCkge1xuICAgICAgZy5maWxsU3R5bGUoMHhlMmU4ZjAsIE1hdGgubWluKDAuOCwgdGhpcy5vdmVycHJlc3N1cmVUaW1lcikpO1xuICAgICAgZy5maWxsQ2lyY2xlKGdhdWdlUlggKyAyMiAqIHNjYWxlLCBwaXBlWSAtIDI2ICogc2NhbGUsIDEyICogc2NhbGUpO1xuICAgICAgZy5maWxsQ2lyY2xlKGdhdWdlUlggKyAzNCAqIHNjYWxlLCBwaXBlWSAtIDM4ICogc2NhbGUsIDE2ICogc2NhbGUpO1xuICAgIH1cblxuICAgIGNvbnN0IHBzaVN0ciA9IGAke01hdGgucm91bmQobGl2ZVBzaSl9IFBTSWA7XG4gICAgdGhpcy5sZWZ0UHNpVGV4dC5zZXRQb3NpdGlvbihnYXVnZUxYLCBnYXVnZVkgKyA1MiAqIHNjYWxlKS5zZXRUZXh0KGBQMTogJHtwc2lTdHJ9YCk7XG4gICAgdGhpcy5yaWdodFBzaVRleHQuc2V0UG9zaXRpb24oZ2F1Z2VSWCwgZ2F1Z2VZICsgNTIgKiBzY2FsZSkuc2V0VGV4dChgUDI6ICR7cHNpU3RyfWApO1xuICB9XG5cbiAgZ2V0VGVsZW1ldHJ5KCk6IFRlbGVtZXRyeURhdGEge1xuICAgIGNvbnN0IHsgcHNpLCBtYSwgZjIgfSA9IHRoaXMuZ2V0TWV0cmljcygpO1xuICAgIGNvbnN0IHBzaU9rID0gcHNpIDw9IHRoaXMuY29uZmlnLm1heFNhZmVQc2kgKyAwLjA1O1xuICAgIGNvbnN0IGxpZnRPayA9IGYyID49IHRoaXMuY29uZmlnLnRhcmdldFdlaWdodExicyAtIDAuNTtcbiAgICBjb25zdCBlZmZvcnRPayA9IHRoaXMuZjEgPD0gdGhpcy5jb25maWcubWF4RWZmb3J0TGJzO1xuXG4gICAgcmV0dXJuIHtcbiAgICAgIGxhYmVsMTogJ1N5c3RlbSBQcmVzc3VyZSAoUCknLFxuICAgICAgdmFsMTogYCR7cHNpLnRvRml4ZWQoMSl9IC8gJHt0aGlzLmNvbmZpZy5tYXhTYWZlUHNpfSBQU0lgLFxuICAgICAgdG9uZTE6IHBzaU9rID8gJ2dvb2QnIDogJ3dhcm4nLFxuICAgICAgbGFiZWwyOiAnT3V0cHV0IExpZnQgKEYyKScsXG4gICAgICB2YWwyOiBgJHtNYXRoLnJvdW5kKGYyKX0gLyAke3RoaXMuY29uZmlnLnRhcmdldFdlaWdodExic30gbGJzYCxcbiAgICAgIHRvbmUyOiBsaWZ0T2sgPyAnZ29vZCcgOiAnd2FybicsXG4gICAgICBsYWJlbDM6ICdIeWRyYXVsaWMgUmF0aW8gKEEyL0ExKScsXG4gICAgICB2YWwzOiBgJHttYS50b0ZpeGVkKDEpfSA6IDFgLFxuICAgICAgdG9uZTM6IGVmZm9ydE9rICYmIGxpZnRPayAmJiBwc2lPayA/ICdnb29kJyA6ICdub3JtYWwnLFxuICAgICAgZm9ybXVsYTogYCR7dGhpcy5mMX0gLyAke3RoaXMuYTF9IGluXHUwMEIyID0gJHtwc2kudG9GaXhlZCgxKX0gUFNJIC0+IEYyID0gJHtNYXRoLnJvdW5kKGYyKX0gbGJzYCxcbiAgICB9O1xuICB9XG5cbiAgYnVpbGRDb250cm9scyhjb250YWluZXI6IEhUTUxFbGVtZW50LCBvbkNoYW5nZTogKCkgPT4gdm9pZCk6IHZvaWQge1xuICAgIHRoaXMub25VaVJlZnJlc2ggPSBvbkNoYW5nZTtcbiAgICBjb250YWluZXIuaW5uZXJIVE1MID0gJyc7XG5cbiAgICBjb25zdCBhMUdyb3VwID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgYTFHcm91cC5jbGFzc05hbWUgPSAnY3RybC1ncm91cCc7XG4gICAgYTFHcm91cC5pbm5lckhUTUwgPSBgXG4gICAgICA8c3BhbiBjbGFzcz1cImN0cmwtbGFiZWxcIj5JbnB1dCBBMTwvc3Bhbj5cbiAgICAgIDxidXR0b24gY2xhc3M9XCJidG4tc3RlZWwgc3RlcC1idG5cIiBkYXRhLWFjdD1cImExLW1cIiB0eXBlPVwiYnV0dG9uXCI+LTwvYnV0dG9uPlxuICAgICAgPHNwYW4gY2xhc3M9XCJjdHJsLXJlYWRvdXRcIiBkYXRhLXZhbD1cImExXCI+JHt0aGlzLmExfSBpblx1MDBCMjwvc3Bhbj5cbiAgICAgIDxidXR0b24gY2xhc3M9XCJidG4tc3RlZWwgc3RlcC1idG5cIiBkYXRhLWFjdD1cImExLXBcIiB0eXBlPVwiYnV0dG9uXCI+KzwvYnV0dG9uPlxuICAgIGA7XG5cbiAgICBjb25zdCBhMkdyb3VwID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgYTJHcm91cC5jbGFzc05hbWUgPSAnY3RybC1ncm91cCc7XG4gICAgYTJHcm91cC5pbm5lckhUTUwgPSBgXG4gICAgICA8c3BhbiBjbGFzcz1cImN0cmwtbGFiZWxcIj5PdXRwdXQgQTI8L3NwYW4+XG4gICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuLXN0ZWVsIHN0ZXAtYnRuXCIgZGF0YS1hY3Q9XCJhMi1tXCIgdHlwZT1cImJ1dHRvblwiPi08L2J1dHRvbj5cbiAgICAgIDxzcGFuIGNsYXNzPVwiY3RybC1yZWFkb3V0XCIgZGF0YS12YWw9XCJhMlwiPiR7dGhpcy5hMn0gaW5cdTAwQjI8L3NwYW4+XG4gICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuLXN0ZWVsIHN0ZXAtYnRuXCIgZGF0YS1hY3Q9XCJhMi1wXCIgdHlwZT1cImJ1dHRvblwiPis8L2J1dHRvbj5cbiAgICBgO1xuXG4gICAgY29uc3QgZjFHcm91cCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGYxR3JvdXAuY2xhc3NOYW1lID0gJ2N0cmwtZ3JvdXAnO1xuICAgIGYxR3JvdXAuaW5uZXJIVE1MID0gYFxuICAgICAgPHNwYW4gY2xhc3M9XCJjdHJsLWxhYmVsXCI+SW5wdXQgRjE8L3NwYW4+XG4gICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuLXN0ZWVsIHN0ZXAtYnRuXCIgZGF0YS1hY3Q9XCJmMS1tXCIgdHlwZT1cImJ1dHRvblwiPi08L2J1dHRvbj5cbiAgICAgIDxzcGFuIGNsYXNzPVwiY3RybC1yZWFkb3V0XCIgZGF0YS12YWw9XCJmMVwiPiR7dGhpcy5mMX0gbGI8L3NwYW4+XG4gICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuLXN0ZWVsIHN0ZXAtYnRuXCIgZGF0YS1hY3Q9XCJmMS1wXCIgdHlwZT1cImJ1dHRvblwiPis8L2J1dHRvbj5cbiAgICBgO1xuXG4gICAgY29udGFpbmVyLmFwcGVuZENoaWxkKGExR3JvdXApO1xuICAgIGNvbnRhaW5lci5hcHBlbmRDaGlsZChhMkdyb3VwKTtcbiAgICBjb250YWluZXIuYXBwZW5kQ2hpbGQoZjFHcm91cCk7XG5cbiAgICBjb25zdCBzeW5jID0gKCkgPT4ge1xuICAgICAgY29uc3QgZTEgPSBjb250YWluZXIucXVlcnlTZWxlY3RvcignW2RhdGEtdmFsPVwiYTFcIl0nKTtcbiAgICAgIGNvbnN0IGUyID0gY29udGFpbmVyLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXZhbD1cImEyXCJdJyk7XG4gICAgICBjb25zdCBlZiA9IGNvbnRhaW5lci5xdWVyeVNlbGVjdG9yKCdbZGF0YS12YWw9XCJmMVwiXScpO1xuICAgICAgaWYgKGUxKSBlMS50ZXh0Q29udGVudCA9IGAke3RoaXMuYTF9IGluXHUwMEIyYDtcbiAgICAgIGlmIChlMikgZTIudGV4dENvbnRlbnQgPSBgJHt0aGlzLmEyfSBpblx1MDBCMmA7XG4gICAgICBpZiAoZWYpIGVmLnRleHRDb250ZW50ID0gYCR7dGhpcy5mMX0gbGJgO1xuICAgIH07XG5cbiAgICBjb25zdCBzdGVwT3B0aW9uID0gKGFycjogbnVtYmVyW10sIGN1cjogbnVtYmVyLCBkaXI6IG51bWJlcikgPT4ge1xuICAgICAgY29uc3QgaWR4ID0gYXJyLmluZGV4T2YoY3VyKTtcbiAgICAgIGNvbnN0IG5leHRJZHggPSBNYXRoLm1heCgwLCBNYXRoLm1pbihhcnIubGVuZ3RoIC0gMSwgKGlkeCA9PT0gLTEgPyAwIDogaWR4KSArIGRpcikpO1xuICAgICAgcmV0dXJuIGFycltuZXh0SWR4XTtcbiAgICB9O1xuXG4gICAgY29uc3Qgb25BZGp1c3QgPSAoKSA9PiB7XG4gICAgICB0aGlzLnRhcmdldFByZXNzdXJlQW5pbSA9IDA7XG4gICAgICB0aGlzLnRhcmdldExpZnRQcm9ncmVzcyA9IDA7XG4gICAgICB3b3Jrc2hvcEF1ZGlvLnBsYXkoJ3JhdGNoZXRfY2xpY2snLCAxLjA1LCAwLjY1KTtcbiAgICAgIHN5bmMoKTtcbiAgICAgIHRoaXMucmVkcmF3KCk7XG4gICAgICBvbkNoYW5nZSgpO1xuICAgIH07XG5cbiAgICBjb250YWluZXIucXVlcnlTZWxlY3RvcignW2RhdGEtYWN0PVwiYTEtbVwiXScpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYTEgPSBzdGVwT3B0aW9uKEExX09QVElPTlMsIHRoaXMuYTEsIC0xKTtcbiAgICAgIG9uQWRqdXN0KCk7XG4gICAgfSk7XG4gICAgY29udGFpbmVyLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLWFjdD1cImExLXBcIl0nKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmExID0gc3RlcE9wdGlvbihBMV9PUFRJT05TLCB0aGlzLmExLCAxKTtcbiAgICAgIG9uQWRqdXN0KCk7XG4gICAgfSk7XG4gICAgY29udGFpbmVyLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLWFjdD1cImEyLW1cIl0nKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmEyID0gc3RlcE9wdGlvbihBMl9PUFRJT05TLCB0aGlzLmEyLCAtMSk7XG4gICAgICBvbkFkanVzdCgpO1xuICAgIH0pO1xuICAgIGNvbnRhaW5lci5xdWVyeVNlbGVjdG9yKCdbZGF0YS1hY3Q9XCJhMi1wXCJdJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hMiA9IHN0ZXBPcHRpb24oQTJfT1BUSU9OUywgdGhpcy5hMiwgMSk7XG4gICAgICBvbkFkanVzdCgpO1xuICAgIH0pO1xuICAgIGNvbnRhaW5lci5xdWVyeVNlbGVjdG9yKCdbZGF0YS1hY3Q9XCJmMS1tXCJdJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5mMSA9IE1hdGgubWF4KDIwLCB0aGlzLmYxIC0gMjApO1xuICAgICAgb25BZGp1c3QoKTtcbiAgICB9KTtcbiAgICBjb250YWluZXIucXVlcnlTZWxlY3RvcignW2RhdGEtYWN0PVwiZjEtcFwiXScpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuZjEgPSBNYXRoLm1pbigzMDAsIHRoaXMuZjEgKyAyMCk7XG4gICAgICBvbkFkanVzdCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5vblVpUmVmcmVzaCA9ICgpID0+IHtcbiAgICAgIHN5bmMoKTtcbiAgICAgIG9uQ2hhbmdlKCk7XG4gICAgfTtcbiAgfVxuXG4gIHRlc3QoKTogUmlnVGVzdFJlc3VsdCB7XG4gICAgY29uc3QgeyBwc2ksIG1hLCBmMiB9ID0gdGhpcy5nZXRNZXRyaWNzKCk7XG4gICAgdGhpcy50YXJnZXRQcmVzc3VyZUFuaW0gPSAxLjA7XG4gICAgd29ya3Nob3BBdWRpby5wbGF5KCdoeWRyYXVsaWNfaGlzcycsIDEuMCwgMC44NSk7XG5cbiAgICBpZiAodGhpcy5mMSA+IHRoaXMuY29uZmlnLm1heEVmZm9ydExicykge1xuICAgICAgdGhpcy50YXJnZXRMaWZ0UHJvZ3Jlc3MgPSAwLjI1O1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgcGFzc2VkOiBmYWxzZSxcbiAgICAgICAgaGVhZGxpbmU6ICdJbnB1dCBGb3JjZSBUb28gSGlnaCcsXG4gICAgICAgIGRldGFpbDogYElucHV0IGZvcmNlICgke3RoaXMuZjF9IGxicykgZXhjZWVkcyB0aGUgJHt0aGlzLmNvbmZpZy5tYXhFZmZvcnRMYnN9IGxicyBsaW1pdC4gSW5jcmVhc2UgQTIvQTEgcmF0aW8gaW5zdGVhZCFgLFxuICAgICAgfTtcbiAgICB9XG5cbiAgICBpZiAocHNpID4gdGhpcy5jb25maWcubWF4U2FmZVBzaSArIDAuMDUpIHtcbiAgICAgIHRoaXMudGFyZ2V0TGlmdFByb2dyZXNzID0gMC4zNTtcbiAgICAgIHRoaXMub3ZlcnByZXNzdXJlVGltZXIgPSAxLjA7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBwYXNzZWQ6IGZhbHNlLFxuICAgICAgICBoZWFkbGluZTogYE92ZXJwcmVzc3VyZSEgKCR7cHNpLnRvRml4ZWQoMSl9IFBTSSA+ICR7dGhpcy5jb25maWcubWF4U2FmZVBzaX0gUFNJKWAsXG4gICAgICAgIGRldGFpbDogJ1JlbGllZiB2YWx2ZSB0cmlnZ2VyZWQhIEVubGFyZ2UgQTEgKGFuZCBBMiBwcm9wb3J0aW9uYWxseSkgdG8gbG93ZXIgUFNJIHdoaWxlIGtlZXBpbmcgeW91ciBsaWZ0IGZvcmNlLicsXG4gICAgICB9O1xuICAgIH1cblxuICAgIGlmIChmMiA8IHRoaXMuY29uZmlnLnRhcmdldFdlaWdodExicyAtIDAuNSkge1xuICAgICAgdGhpcy50YXJnZXRMaWZ0UHJvZ3Jlc3MgPSBNYXRoLm1pbigwLjQ1LCAoZjIgLyB0aGlzLmNvbmZpZy50YXJnZXRXZWlnaHRMYnMpICogMC41KTtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHBhc3NlZDogZmFsc2UsXG4gICAgICAgIGhlYWRsaW5lOiAnSW5zdWZmaWNpZW50IExpZnQgRm9yY2UnLFxuICAgICAgICBkZXRhaWw6IGBPdXRwdXQgcGlzdG9uIHByb2R1Y2VzICR7TWF0aC5yb3VuZChmMil9IGxicywgc2hvcnQgb2YgdGhlICR7dGhpcy5jb25maWcudGFyZ2V0V2VpZ2h0TGJzfSBsYnMgbG9hZC5gLFxuICAgICAgfTtcbiAgICB9XG5cbiAgICB0aGlzLnRhcmdldExpZnRQcm9ncmVzcyA9IDEuMDtcbiAgICByZXR1cm4ge1xuICAgICAgcGFzc2VkOiB0cnVlLFxuICAgICAgaGVhZGxpbmU6IGBIeWRyYXVsaWMgTGlmdCBDZXJ0aWZpZWQhICgke21hLnRvRml4ZWQoMSl9OjEgTUEpYCxcbiAgICAgIGRldGFpbDogYCR7cHNpLnRvRml4ZWQoMSl9IFBTSSBhY3Jvc3MgQTIgPSAke3RoaXMuYTJ9IGluXHUwMEIyIGRlbGl2ZXJlZCAke01hdGgucm91bmQoZjIpfSBsYnMgb2YgY2xlYW4gbGlmdCB3aXRoaW4gc2FmZSBwcmVzc3VyZSBsaW1pdHMuYCxcbiAgICB9O1xuICB9XG5cbiAgcmVzZXQoKTogdm9pZCB7XG4gICAgdGhpcy5hMSA9IHRoaXMuY29uZmlnLmluaXRpYWxBMTtcbiAgICB0aGlzLmEyID0gdGhpcy5jb25maWcuaW5pdGlhbEEyO1xuICAgIHRoaXMuZjEgPSB0aGlzLmNvbmZpZy5pbml0aWFsRjE7XG4gICAgdGhpcy5wcmVzc3VyZUFuaW0gPSAwO1xuICAgIHRoaXMudGFyZ2V0UHJlc3N1cmVBbmltID0gMDtcbiAgICB0aGlzLmxpZnRQcm9ncmVzcyA9IDA7XG4gICAgdGhpcy50YXJnZXRMaWZ0UHJvZ3Jlc3MgPSAwO1xuICAgIHRoaXMub3ZlcnByZXNzdXJlVGltZXIgPSAwO1xuICAgIHdvcmtzaG9wQXVkaW8ucGxheSgncmVzZXRfY2xhbmsnKTtcbiAgICB0aGlzLnJlZHJhdygpO1xuICAgIHRoaXMub25VaVJlZnJlc2g/LigpO1xuICB9XG5cbiAgZGVzdHJveSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRhaW5lci5kZXN0cm95KHRydWUpO1xuICB9XG59XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgd29ya3Nob3BBdWRpbyB9IGZyb20gJy4uL3N5c3RlbXMvYXVkaW8nO1xuaW1wb3J0IHR5cGUgeyBDaGFsbGVuZ2VEZWYsIExldmVyQ2xhc3MsIExldmVyQ29uZmlnLCBSaWdUZXN0UmVzdWx0LCBUZWxlbWV0cnlEYXRhIH0gZnJvbSAnLi4vdHlwZXMnO1xuaW1wb3J0IHR5cGUgeyBCYXNlUmlnIH0gZnJvbSAnLi9CYXNlUmlnJztcblxudHlwZSBBY3RpdmVIYW5kbGUgPSAnZnVsY3J1bScgfCAnbG9hZCcgfCAnZWZmb3J0JztcblxuZXhwb3J0IGNsYXNzIExldmVyUmlnIGltcGxlbWVudHMgQmFzZVJpZyB7XG4gIHJlYWRvbmx5IGRpc2NpcGxpbmUgPSAnbGV2ZXInIGFzIGNvbnN0O1xuICBpc0phbW1lZCA9IGZhbHNlO1xuXG4gIHByaXZhdGUgc2NlbmU6IFBoYXNlci5TY2VuZTtcbiAgcHJpdmF0ZSBjb250YWluZXI6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHByaXZhdGUgZ2Z4OiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgY29uZmlnITogTGV2ZXJDb25maWc7XG5cbiAgcHJpdmF0ZSBmdWxjcnVtUG9zID0gNTsgLy8gMS4uOVxuICBwcml2YXRlIGxvYWRQb3MgPSAyOyAgICAvLyAxLi45XG4gIHByaXZhdGUgZWZmb3J0UG9zID0gODsgIC8vIDEuLjlcbiAgcHJpdmF0ZSBlZmZvcnRMYnMgPSAxMDA7XG4gIHByaXZhdGUgYWN0aXZlSGFuZGxlOiBBY3RpdmVIYW5kbGUgPSAnZnVsY3J1bSc7XG5cbiAgcHJpdmF0ZSBmdWxjcnVtU3ByaXRlITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIHdlaWdodFNwcml0ZSE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSBjbGFzc0JhZGdlVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIGFybUluZm9UZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgd2VpZ2h0TGFiZWwhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBub3RjaEhpdFpvbmVzOiBQaGFzZXIuR2FtZU9iamVjdHMuWm9uZVtdID0gW107XG5cbiAgcHJpdmF0ZSBiZWFtQW5nbGUgPSAwO1xuICBwcml2YXRlIHRhcmdldEFuZ2xlID0gMDtcbiAgcHJpdmF0ZSB3aWR0aCA9IDEyODA7XG4gIHByaXZhdGUgaGVpZ2h0ID0gNzIwO1xuICBwcml2YXRlIG9uVWlSZWZyZXNoPzogKCkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcihzY2VuZTogUGhhc2VyLlNjZW5lKSB7XG4gICAgdGhpcy5zY2VuZSA9IHNjZW5lO1xuICAgIHRoaXMuY29udGFpbmVyID0gc2NlbmUuYWRkLmNvbnRhaW5lcigwLCAwKS5zZXREZXB0aCgyMCk7XG4gICAgdGhpcy5nZnggPSBzY2VuZS5hZGQuZ3JhcGhpY3MoKTtcbiAgICB0aGlzLmNvbnRhaW5lci5hZGQodGhpcy5nZngpO1xuICB9XG5cbiAgbW91bnQoY2hhbGxlbmdlOiBDaGFsbGVuZ2VEZWYsIHdpZHRoOiBudW1iZXIsIGhlaWdodDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5jb25maWcgPSBjaGFsbGVuZ2UubGV2ZXIhO1xuICAgIHRoaXMuZnVsY3J1bVBvcyA9IHRoaXMuY29uZmlnLmluaXRpYWxGdWxjcnVtO1xuICAgIHRoaXMubG9hZFBvcyA9IHRoaXMuY29uZmlnLmluaXRpYWxMb2FkO1xuICAgIHRoaXMuZWZmb3J0UG9zID0gdGhpcy5jb25maWcuaW5pdGlhbEVmZm9ydDtcbiAgICB0aGlzLmVmZm9ydExicyA9IHRoaXMuY29uZmlnLmluaXRpYWxFZmZvcnRMYnM7XG4gICAgdGhpcy5hY3RpdmVIYW5kbGUgPSAnZnVsY3J1bSc7XG4gICAgdGhpcy5iZWFtQW5nbGUgPSAwO1xuICAgIHRoaXMudGFyZ2V0QW5nbGUgPSAwO1xuICAgIHRoaXMud2lkdGggPSB3aWR0aDtcbiAgICB0aGlzLmhlaWdodCA9IGhlaWdodDtcblxuICAgIHRoaXMuZnVsY3J1bVNwcml0ZSA9IHRoaXMuc2NlbmUuYWRkLmltYWdlKDAsIDAsICdmdWxjcnVtX3dlZGdlJykuc2V0T3JpZ2luKDAuNSwgMC45KTtcbiAgICB0aGlzLndlaWdodFNwcml0ZSA9IHRoaXMuc2NlbmUuYWRkLmltYWdlKDAsIDAsICd3ZWlnaHRfY3JhdGUnKS5zZXRPcmlnaW4oMC41LCAwLjg1KTtcblxuICAgIHRoaXMuY2xhc3NCYWRnZVRleHQgPSB0aGlzLnNjZW5lLmFkZFxuICAgICAgLnRleHQoMCwgMCwgJycsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1NwYWNlIE1vbm8sIG1vbm9zcGFjZScsXG4gICAgICAgIGZvbnRTaXplOiAnMTRweCcsXG4gICAgICAgIGNvbG9yOiAnI2YyYzk3NScsXG4gICAgICAgIGJhY2tncm91bmRDb2xvcjogJ3JnYmEoMTYsIDI2LCAzOCwgMC45MiknLFxuICAgICAgICBwYWRkaW5nOiB7IHg6IDEwLCB5OiA1IH0sXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSk7XG5cbiAgICB0aGlzLmFybUluZm9UZXh0ID0gdGhpcy5zY2VuZS5hZGRcbiAgICAgIC50ZXh0KDAsIDAsICcnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdTcGFjZSBNb25vLCBtb25vc3BhY2UnLFxuICAgICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgICBjb2xvcjogJyNiYWU2ZmQnLFxuICAgICAgICBiYWNrZ3JvdW5kQ29sb3I6ICdyZ2JhKDEyLCAyMiwgMzQsIDAuODgpJyxcbiAgICAgICAgcGFkZGluZzogeyB4OiA4LCB5OiA0IH0sXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSk7XG5cbiAgICB0aGlzLndlaWdodExhYmVsID0gdGhpcy5zY2VuZS5hZGRcbiAgICAgIC50ZXh0KDAsIDAsIGAke3RoaXMuY29uZmlnLnRhcmdldFdlaWdodExic30gTEJTYCwge1xuICAgICAgICBmb250RmFtaWx5OiAnU3BhY2UgTW9ubywgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgICAgY29sb3I6ICcjZjJjOTc1JyxcbiAgICAgICAgc3Ryb2tlOiAnIzBjMTMxYycsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogNCxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KTtcblxuICAgIHRoaXMuY29udGFpbmVyLmFkZChbXG4gICAgICB0aGlzLmZ1bGNydW1TcHJpdGUsXG4gICAgICB0aGlzLndlaWdodFNwcml0ZSxcbiAgICAgIHRoaXMud2VpZ2h0TGFiZWwsXG4gICAgICB0aGlzLmNsYXNzQmFkZ2VUZXh0LFxuICAgICAgdGhpcy5hcm1JbmZvVGV4dCxcbiAgICBdKTtcblxuICAgIC8vIEludGVyYWN0aXZlIG5vdGNoIHpvbmVzICgxLi45KSBvbiB0aGUgYmVhbVxuICAgIGZvciAobGV0IG5vdGNoID0gMTsgbm90Y2ggPD0gOTsgbm90Y2grKykge1xuICAgICAgY29uc3Qgem9uZSA9IHRoaXMuc2NlbmUuYWRkLnpvbmUoMCwgMCwgNDgsIDEyMCkuc2V0SW50ZXJhY3RpdmUoeyB1c2VIYW5kQ3Vyc29yOiB0cnVlIH0pO1xuICAgICAgem9uZS5vbigncG9pbnRlcmRvd24nLCAoKSA9PiB0aGlzLnBsYWNlQWN0aXZlQXQobm90Y2gpKTtcbiAgICAgIHRoaXMubm90Y2hIaXRab25lcy5wdXNoKHpvbmUpO1xuICAgICAgdGhpcy5jb250YWluZXIuYWRkKHpvbmUpO1xuICAgIH1cblxuICAgIHRoaXMudXBkYXRlUmVzdGluZ1RpbHQoKTtcbiAgICB0aGlzLnJlZHJhdygpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRMZXZlckNsYXNzKCk6IExldmVyQ2xhc3Mge1xuICAgIGNvbnN0IGYgPSB0aGlzLmZ1bGNydW1Qb3M7XG4gICAgY29uc3QgbCA9IHRoaXMubG9hZFBvcztcbiAgICBjb25zdCBlID0gdGhpcy5lZmZvcnRQb3M7XG4gICAgLy8gRnVsY3J1bSBiZXR3ZWVuIExvYWQgYW5kIEVmZm9ydCAtPiAxc3QgQ2xhc3NcbiAgICBpZiAoKGYgPiBsICYmIGYgPCBlKSB8fCAoZiA8IGwgJiYgZiA+IGUpKSByZXR1cm4gMTtcbiAgICAvLyBMb2FkIGJldHdlZW4gRnVsY3J1bSBhbmQgRWZmb3J0IC0+IDJuZCBDbGFzc1xuICAgIGlmICgobCA+IGYgJiYgbCA8IGUpIHx8IChsIDwgZiAmJiBsID4gZSkpIHJldHVybiAyO1xuICAgIC8vIEVmZm9ydCBiZXR3ZWVuIEZ1bGNydW0gYW5kIExvYWQgLT4gM3JkIENsYXNzXG4gICAgcmV0dXJuIDM7XG4gIH1cblxuICBwcml2YXRlIGdldE1ldHJpY3MoKSB7XG4gICAgY29uc3QgZExvYWQgPSBNYXRoLm1heCgwLjUsIE1hdGguYWJzKHRoaXMubG9hZFBvcyAtIHRoaXMuZnVsY3J1bVBvcykpO1xuICAgIGNvbnN0IGRFZmZvcnQgPSBNYXRoLm1heCgwLjUsIE1hdGguYWJzKHRoaXMuZWZmb3J0UG9zIC0gdGhpcy5mdWxjcnVtUG9zKSk7XG4gICAgY29uc3QgbWEgPSBkRWZmb3J0IC8gZExvYWQ7XG4gICAgY29uc3QgbGV2ZXJDbGFzcyA9IHRoaXMuZ2V0TGV2ZXJDbGFzcygpO1xuICAgIGNvbnN0IG91dHB1dEZvcmNlID0gdGhpcy5lZmZvcnRMYnMgKiBtYTtcbiAgICByZXR1cm4geyBkTG9hZCwgZEVmZm9ydCwgbWEsIGxldmVyQ2xhc3MsIG91dHB1dEZvcmNlIH07XG4gIH1cblxuICBwcml2YXRlIHBsYWNlQWN0aXZlQXQobm90Y2g6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGNsYW1wZWQgPSBNYXRoLm1heCgxLCBNYXRoLm1pbig5LCBub3RjaCkpO1xuICAgIGlmICh0aGlzLmFjdGl2ZUhhbmRsZSA9PT0gJ2Z1bGNydW0nKSB7XG4gICAgICBpZiAoY2xhbXBlZCA9PT0gdGhpcy5sb2FkUG9zIHx8IGNsYW1wZWQgPT09IHRoaXMuZWZmb3J0UG9zKSByZXR1cm47XG4gICAgICB0aGlzLmZ1bGNydW1Qb3MgPSBjbGFtcGVkO1xuICAgIH0gZWxzZSBpZiAodGhpcy5hY3RpdmVIYW5kbGUgPT09ICdsb2FkJykge1xuICAgICAgaWYgKGNsYW1wZWQgPT09IHRoaXMuZnVsY3J1bVBvcyB8fCBjbGFtcGVkID09PSB0aGlzLmVmZm9ydFBvcykgcmV0dXJuO1xuICAgICAgdGhpcy5sb2FkUG9zID0gY2xhbXBlZDtcbiAgICB9IGVsc2Uge1xuICAgICAgaWYgKGNsYW1wZWQgPT09IHRoaXMuZnVsY3J1bVBvcyB8fCBjbGFtcGVkID09PSB0aGlzLmxvYWRQb3MpIHJldHVybjtcbiAgICAgIHRoaXMuZWZmb3J0UG9zID0gY2xhbXBlZDtcbiAgICB9XG4gICAgd29ya3Nob3BBdWRpby5wbGF5KCdnZWFyX2NsdW5rJywgMS4wNSwgMC43KTtcbiAgICB0aGlzLnVwZGF0ZVJlc3RpbmdUaWx0KCk7XG4gICAgdGhpcy5yZWRyYXcoKTtcbiAgICB0aGlzLm9uVWlSZWZyZXNoPy4oKTtcbiAgfVxuXG4gIHByaXZhdGUgbnVkZ2VBY3RpdmUoZGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGN1ciA9XG4gICAgICB0aGlzLmFjdGl2ZUhhbmRsZSA9PT0gJ2Z1bGNydW0nXG4gICAgICAgID8gdGhpcy5mdWxjcnVtUG9zXG4gICAgICAgIDogdGhpcy5hY3RpdmVIYW5kbGUgPT09ICdsb2FkJ1xuICAgICAgICAgID8gdGhpcy5sb2FkUG9zXG4gICAgICAgICAgOiB0aGlzLmVmZm9ydFBvcztcbiAgICBsZXQgbmV4dCA9IGN1ciArIGRlbHRhO1xuICAgIHdoaWxlIChuZXh0ID49IDEgJiYgbmV4dCA8PSA5KSB7XG4gICAgICBjb25zdCBvY2N1cGllZCA9XG4gICAgICAgICh0aGlzLmFjdGl2ZUhhbmRsZSAhPT0gJ2Z1bGNydW0nICYmIG5leHQgPT09IHRoaXMuZnVsY3J1bVBvcykgfHxcbiAgICAgICAgKHRoaXMuYWN0aXZlSGFuZGxlICE9PSAnbG9hZCcgJiYgbmV4dCA9PT0gdGhpcy5sb2FkUG9zKSB8fFxuICAgICAgICAodGhpcy5hY3RpdmVIYW5kbGUgIT09ICdlZmZvcnQnICYmIG5leHQgPT09IHRoaXMuZWZmb3J0UG9zKTtcbiAgICAgIGlmICghb2NjdXBpZWQpIHtcbiAgICAgICAgdGhpcy5wbGFjZUFjdGl2ZUF0KG5leHQpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBuZXh0ICs9IGRlbHRhO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlUmVzdGluZ1RpbHQoKTogdm9pZCB7XG4gICAgLy8gTG9hZCB3ZWlnaHMgZG93biBpdHMgc2lkZSBzbGlnaHRseSB1bnRpbCB0ZXN0ZWRcbiAgICBjb25zdCBsb2FkRGlyID0gTWF0aC5zaWduKHRoaXMubG9hZFBvcyAtIHRoaXMuZnVsY3J1bVBvcykgfHwgLTE7XG4gICAgdGhpcy50YXJnZXRBbmdsZSA9IGxvYWREaXIgKiAwLjA4O1xuICB9XG5cbiAgcmVzaXplKHdpZHRoOiBudW1iZXIsIGhlaWdodDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy53aWR0aCA9IHdpZHRoO1xuICAgIHRoaXMuaGVpZ2h0ID0gaGVpZ2h0O1xuICAgIHRoaXMucmVkcmF3KCk7XG4gIH1cblxuICB1cGRhdGUoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmIChNYXRoLmFicyh0aGlzLnRhcmdldEFuZ2xlIC0gdGhpcy5iZWFtQW5nbGUpID4gMC4wMDEpIHtcbiAgICAgIHRoaXMuYmVhbUFuZ2xlICs9ICh0aGlzLnRhcmdldEFuZ2xlIC0gdGhpcy5iZWFtQW5nbGUpICogTWF0aC5taW4oMSwgZHQgKiA2LjUpO1xuICAgICAgdGhpcy5yZWRyYXcoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCBnID0gdGhpcy5nZng7XG4gICAgZy5jbGVhcigpO1xuXG4gICAgY29uc3QgdyA9IHRoaXMud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuaGVpZ2h0O1xuICAgIGNvbnN0IHNjYWxlID0gUGhhc2VyLk1hdGguQ2xhbXAoTWF0aC5taW4odyAvIDExODAsIGggLyA2NjApLCAwLjU2LCAxLjA1KTtcbiAgICBjb25zdCBiZW5jaFkgPSBoIC0gTWF0aC5tYXgoOTYsIGggKiAwLjE2KTtcbiAgICBjb25zdCBiZWFtTGVuID0gTWF0aC5taW4odyAqIDAuNjgsIDY2MCAqIHNjYWxlKTtcbiAgICBjb25zdCBiZWFtTGVmdFggPSB3ICogMC40OCAtIGJlYW1MZW4gKiAwLjU7XG4gICAgY29uc3Qgbm90Y2hTdGVwID0gYmVhbUxlbiAvIDEwO1xuXG4gICAgY29uc3QgZnVsY3J1bVggPSBiZWFtTGVmdFggKyB0aGlzLmZ1bGNydW1Qb3MgKiBub3RjaFN0ZXA7XG4gICAgY29uc3QgZnVsY3J1bUFwZXhZID0gYmVuY2hZIC0gNzggKiBzY2FsZTtcblxuICAgIC8vIFBvc2l0aW9uIGZ1bGNydW0gc3ByaXRlIG9uIGJlbmNoXG4gICAgdGhpcy5mdWxjcnVtU3ByaXRlLnNldFBvc2l0aW9uKGZ1bGNydW1YLCBiZW5jaFkgLSA0KS5zZXRTY2FsZSgwLjM2ICogc2NhbGUpO1xuXG4gICAgLy8gSGVscGVyOiB0cmFuc2Zvcm0gYSBub3RjaCBjb29yZGluYXRlICgwLi4xMCkgYXJvdW5kIGZ1bGNydW0gcGl2b3Qgd2l0aCBjdXJyZW50IGJlYW1BbmdsZVxuICAgIGNvbnN0IGNvcyA9IE1hdGguY29zKHRoaXMuYmVhbUFuZ2xlKTtcbiAgICBjb25zdCBzaW4gPSBNYXRoLnNpbih0aGlzLmJlYW1BbmdsZSk7XG4gICAgY29uc3Qgbm90Y2hUb1dvcmxkID0gKG5vdGNoOiBudW1iZXIsIG9mZnNldFkgPSAwKSA9PiB7XG4gICAgICBjb25zdCBsb2NhbFggPSAobm90Y2ggLSB0aGlzLmZ1bGNydW1Qb3MpICogbm90Y2hTdGVwO1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgeDogZnVsY3J1bVggKyBsb2NhbFggKiBjb3MgLSBvZmZzZXRZICogc2luLFxuICAgICAgICB5OiBmdWxjcnVtQXBleFkgKyBsb2NhbFggKiBzaW4gKyBvZmZzZXRZICogY29zLFxuICAgICAgfTtcbiAgICB9O1xuXG4gICAgLy8gRHJhdyBncmFkdWF0ZWQgc3RlZWwgbGV2ZXIgYmVhbVxuICAgIGNvbnN0IHAwID0gbm90Y2hUb1dvcmxkKDAsIDApO1xuICAgIGNvbnN0IHAxMCA9IG5vdGNoVG9Xb3JsZCgxMCwgMCk7XG4gICAgY29uc3QgYmVhbVRoaWNrID0gMTYgKiBzY2FsZTtcblxuICAgIGcubGluZVN0eWxlKGJlYW1UaGljayArIDQsIDB4MGYxNzJhLCAwLjk1KTtcbiAgICBnLmxpbmVCZXR3ZWVuKHAwLngsIHAwLnksIHAxMC54LCBwMTAueSk7XG4gICAgZy5saW5lU3R5bGUoYmVhbVRoaWNrLCAweDdhOGZhNiwgMSk7XG4gICAgZy5saW5lQmV0d2VlbihwMC54LCBwMC55LCBwMTAueCwgcDEwLnkpO1xuICAgIGcubGluZVN0eWxlKDQsIDB4Y2JkNWUxLCAwLjY1KTtcbiAgICBnLmxpbmVCZXR3ZWVuKHAwLngsIHAwLnkgLSAzICogc2NhbGUsIHAxMC54LCBwMTAueSAtIDMgKiBzY2FsZSk7XG5cbiAgICAvLyBEcmF3IG5vdGNoZXMgMS4uOSAmIHVwZGF0ZSBjbGljayB6b25lc1xuICAgIGZvciAobGV0IG4gPSAxOyBuIDw9IDk7IG4rKykge1xuICAgICAgY29uc3QgcHQgPSBub3RjaFRvV29ybGQobiwgMCk7XG4gICAgICBjb25zdCBpc0YgPSBuID09PSB0aGlzLmZ1bGNydW1Qb3M7XG4gICAgICBjb25zdCBpc0wgPSBuID09PSB0aGlzLmxvYWRQb3M7XG4gICAgICBjb25zdCBpc0UgPSBuID09PSB0aGlzLmVmZm9ydFBvcztcblxuICAgICAgZy5maWxsU3R5bGUoaXNGID8gMHhmMmM5NzUgOiBpc0wgPyAweGY4NzE3MSA6IGlzRSA/IDB4MzhiZGY4IDogMHgxZTI5M2IsIDEpO1xuICAgICAgZy5maWxsQ2lyY2xlKHB0LngsIHB0LnksIGlzRiB8fCBpc0wgfHwgaXNFID8gNyAqIHNjYWxlIDogNCAqIHNjYWxlKTtcbiAgICAgIGcubGluZVN0eWxlKDEuNSwgMHhlMmU4ZjAsIDAuOCk7XG4gICAgICBnLnN0cm9rZUNpcmNsZShwdC54LCBwdC55LCBpc0YgfHwgaXNMIHx8IGlzRSA/IDcgKiBzY2FsZSA6IDQgKiBzY2FsZSk7XG5cbiAgICAgIHRoaXMubm90Y2hIaXRab25lc1tuIC0gMV0/LnNldFBvc2l0aW9uKHB0LngsIHB0LnkpLnNldFNpemUobm90Y2hTdGVwICogMC44NSwgMTEwICogc2NhbGUpO1xuICAgIH1cblxuICAgIC8vIExvYWQgd2VpZ2h0IHNpdHRpbmcgb24gTG9hZCBub3RjaFxuICAgIGNvbnN0IGxvYWRQdCA9IG5vdGNoVG9Xb3JsZCh0aGlzLmxvYWRQb3MsIC0xMCAqIHNjYWxlKTtcbiAgICB0aGlzLndlaWdodFNwcml0ZVxuICAgICAgLnNldFBvc2l0aW9uKGxvYWRQdC54LCBsb2FkUHQueSlcbiAgICAgIC5zZXRTY2FsZSgwLjM2ICogc2NhbGUpXG4gICAgICAuc2V0Um90YXRpb24odGhpcy5iZWFtQW5nbGUpO1xuICAgIHRoaXMud2VpZ2h0TGFiZWxcbiAgICAgIC5zZXRQb3NpdGlvbihsb2FkUHQueCwgbG9hZFB0LnkgLSAyNiAqIHNjYWxlKVxuICAgICAgLnNldFJvdGF0aW9uKHRoaXMuYmVhbUFuZ2xlKTtcblxuICAgIC8vIEVmZm9ydCBmb3JjZSBhcnJvdyBhdCBFZmZvcnQgbm90Y2hcbiAgICBjb25zdCBsZXZlckNsYXNzID0gdGhpcy5nZXRMZXZlckNsYXNzKCk7XG4gICAgLy8gMXN0IGNsYXNzIHB1c2hlcyBET1dOLCAybmQgJiAzcmQgY2xhc3MgcHVsbCBVUCB0byBsaWZ0IHRoZSBsb2FkIVxuICAgIGNvbnN0IHB1bGxVcCA9IGxldmVyQ2xhc3MgPT09IDIgfHwgbGV2ZXJDbGFzcyA9PT0gMztcbiAgICBjb25zdCBlZmZQdCA9IG5vdGNoVG9Xb3JsZCh0aGlzLmVmZm9ydFBvcywgcHVsbFVwID8gLTE0ICogc2NhbGUgOiAxNCAqIHNjYWxlKTtcbiAgICBjb25zdCBhcnJvd0xlbiA9IDU4ICogc2NhbGU7XG4gICAgY29uc3QgdGlwWSA9IHB1bGxVcCA/IGVmZlB0LnkgLSBhcnJvd0xlbiA6IGVmZlB0LnkgKyBhcnJvd0xlbjtcblxuICAgIGcubGluZVN0eWxlKDQsIDB4MzhiZGY4LCAxKTtcbiAgICBnLmxpbmVCZXR3ZWVuKGVmZlB0LngsIGVmZlB0LnksIGVmZlB0LngsIHRpcFkpO1xuICAgIGcuZmlsbFN0eWxlKDB4MzhiZGY4LCAxKTtcbiAgICBpZiAocHVsbFVwKSB7XG4gICAgICBnLmZpbGxUcmlhbmdsZShlZmZQdC54LCB0aXBZIC0gMTIgKiBzY2FsZSwgZWZmUHQueCAtIDkgKiBzY2FsZSwgdGlwWSArIDQgKiBzY2FsZSwgZWZmUHQueCArIDkgKiBzY2FsZSwgdGlwWSArIDQgKiBzY2FsZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGcuZmlsbFRyaWFuZ2xlKGVmZlB0LngsIHRpcFkgKyAxMiAqIHNjYWxlLCBlZmZQdC54IC0gOSAqIHNjYWxlLCB0aXBZIC0gNCAqIHNjYWxlLCBlZmZQdC54ICsgOSAqIHNjYWxlLCB0aXBZIC0gNCAqIHNjYWxlKTtcbiAgICB9XG5cbiAgICAvLyBIaWdobGlnaHQgYWN0aXZlIGhhbmRsZSByaW5nXG4gICAgY29uc3QgYWN0aXZlTm90Y2ggPVxuICAgICAgdGhpcy5hY3RpdmVIYW5kbGUgPT09ICdmdWxjcnVtJ1xuICAgICAgICA/IHRoaXMuZnVsY3J1bVBvc1xuICAgICAgICA6IHRoaXMuYWN0aXZlSGFuZGxlID09PSAnbG9hZCdcbiAgICAgICAgICA/IHRoaXMubG9hZFBvc1xuICAgICAgICAgIDogdGhpcy5lZmZvcnRQb3M7XG4gICAgY29uc3QgYWN0aXZlUHQgPSBub3RjaFRvV29ybGQoYWN0aXZlTm90Y2gsIDApO1xuICAgIGcubGluZVN0eWxlKDIuNSwgMHhmMmM5NzUsIDAuOTUpO1xuICAgIGcuc3Ryb2tlQ2lyY2xlKGFjdGl2ZVB0LngsIGFjdGl2ZVB0LnksIDE2ICogc2NhbGUpO1xuXG4gICAgLy8gRGltZW5zaW9uIGxpbmVzIGZvciBMb2FkIEFybSBhbmQgRWZmb3J0IEFybSB1bmRlciB0aGUgYmVhbVxuICAgIGNvbnN0IGRpbVkgPSBiZW5jaFkgKyAxOCAqIHNjYWxlO1xuICAgIGNvbnN0IGZXb3JsZFggPSBmdWxjcnVtWDtcbiAgICBjb25zdCBsV29ybGRYID0gbm90Y2hUb1dvcmxkKHRoaXMubG9hZFBvcywgMCkueDtcbiAgICBjb25zdCBlV29ybGRYID0gbm90Y2hUb1dvcmxkKHRoaXMuZWZmb3J0UG9zLCAwKS54O1xuXG4gICAgZy5saW5lU3R5bGUoMi41LCAweGY4NzE3MSwgMC44NSk7XG4gICAgZy5saW5lQmV0d2VlbihmV29ybGRYLCBkaW1ZIC0gOCwgbFdvcmxkWCwgZGltWSAtIDgpO1xuICAgIGcubGluZVN0eWxlKDIuNSwgMHgzOGJkZjgsIDAuODUpO1xuICAgIGcubGluZUJldHdlZW4oZldvcmxkWCwgZGltWSArIDQsIGVXb3JsZFgsIGRpbVkgKyA0KTtcblxuICAgIGNvbnN0IHsgZExvYWQsIGRFZmZvcnQsIG1hIH0gPSB0aGlzLmdldE1ldHJpY3MoKTtcbiAgICBjb25zdCBjbGFzc05hbWVzOiBSZWNvcmQ8TGV2ZXJDbGFzcywgc3RyaW5nPiA9IHtcbiAgICAgIDE6ICcxU1QtQ0xBU1MgTEVWRVIgKEwgLSBGIC0gRSknLFxuICAgICAgMjogJzJORC1DTEFTUyBMRVZFUiAoRiAtIEwgLSBFKScsXG4gICAgICAzOiAnM1JELUNMQVNTIExFVkVSIChGIC0gRSAtIEwpJyxcbiAgICB9O1xuICAgIHRoaXMuY2xhc3NCYWRnZVRleHRcbiAgICAgIC5zZXRUZXh0KGNsYXNzTmFtZXNbbGV2ZXJDbGFzc10pXG4gICAgICAuc2V0UG9zaXRpb24odyAqIDAuNDYsIE1hdGgubWF4KDE0NiwgaCAqIDAuMjQpKTtcblxuICAgIHRoaXMuYXJtSW5mb1RleHRcbiAgICAgIC5zZXRUZXh0KFxuICAgICAgICBgRWZmb3J0IEFybTogJHtkRWZmb3J0LnRvRml4ZWQoMCl9IGZ0ICB8ICBMb2FkIEFybTogJHtkTG9hZC50b0ZpeGVkKDApfSBmdCAgfCAgTUE6ICR7bWEudG9GaXhlZCgyKX06MSAgfCAgVGFwIGJlYW0gbm90Y2hlcyB0byBtb3ZlICR7dGhpcy5hY3RpdmVIYW5kbGUudG9VcHBlckNhc2UoKX1gXG4gICAgICApXG4gICAgICAuc2V0UG9zaXRpb24odyAqIDAuNDYsIE1hdGgubWF4KDE4MCwgaCAqIDAuMzApKTtcbiAgfVxuXG4gIGdldFRlbGVtZXRyeSgpOiBUZWxlbWV0cnlEYXRhIHtcbiAgICBjb25zdCB7IGRMb2FkLCBkRWZmb3J0LCBtYSwgbGV2ZXJDbGFzcywgb3V0cHV0Rm9yY2UgfSA9IHRoaXMuZ2V0TWV0cmljcygpO1xuICAgIGNvbnN0IGNsYXNzT2sgPSBsZXZlckNsYXNzID09PSB0aGlzLmNvbmZpZy5yZXF1aXJlZENsYXNzO1xuICAgIGNvbnN0IGxpZnRPayA9IG91dHB1dEZvcmNlID49IHRoaXMuY29uZmlnLnRhcmdldFdlaWdodExicztcbiAgICBjb25zdCBtYU9rID1cbiAgICAgICh0aGlzLmNvbmZpZy5yZXF1aXJlZE1pbk1BID09PSB1bmRlZmluZWQgfHwgbWEgPj0gdGhpcy5jb25maWcucmVxdWlyZWRNaW5NQSAtIDAuMDEpICYmXG4gICAgICAodGhpcy5jb25maWcucmVxdWlyZWRNYXhNQSA9PT0gdW5kZWZpbmVkIHx8IG1hIDw9IHRoaXMuY29uZmlnLnJlcXVpcmVkTWF4TUEgKyAwLjAxKTtcblxuICAgIHJldHVybiB7XG4gICAgICBsYWJlbDE6ICdMZXZlciBDbGFzcyAmIE1BJyxcbiAgICAgIHZhbDE6IGBDbGFzcyAke2xldmVyQ2xhc3N9ICgke21hLnRvRml4ZWQoMil9OjEpYCxcbiAgICAgIHRvbmUxOiBjbGFzc09rICYmIG1hT2sgPyAnZ29vZCcgOiAnd2FybicsXG4gICAgICBsYWJlbDI6ICdMaWZ0IEZvcmNlIGF0IExvYWQnLFxuICAgICAgdmFsMjogYCR7TWF0aC5yb3VuZChvdXRwdXRGb3JjZSl9IC8gJHt0aGlzLmNvbmZpZy50YXJnZXRXZWlnaHRMYnN9IGxic2AsXG4gICAgICB0b25lMjogbGlmdE9rID8gJ2dvb2QnIDogJ3dhcm4nLFxuICAgICAgbGFiZWwzOiAnRWZmb3J0IEFwcGxpZWQnLFxuICAgICAgdmFsMzogYCR7dGhpcy5lZmZvcnRMYnN9IC8gJHt0aGlzLmNvbmZpZy5tYXhFZmZvcnRMYnN9IGxic2AsXG4gICAgICB0b25lMzogdGhpcy5lZmZvcnRMYnMgPD0gdGhpcy5jb25maWcubWF4RWZmb3J0TGJzID8gJ2dvb2QnIDogJ3dhcm4nLFxuICAgICAgZm9ybXVsYTogYE1BID0gJHtkRWZmb3J0LnRvRml4ZWQoMCl9IC8gJHtkTG9hZC50b0ZpeGVkKDApfSA9ICR7bWEudG9GaXhlZCgyKX0gfCBUaXAgU3BlZWQgJHsoMSAvIG1hKS50b0ZpeGVkKDIpfXhgLFxuICAgIH07XG4gIH1cblxuICBidWlsZENvbnRyb2xzKGNvbnRhaW5lcjogSFRNTEVsZW1lbnQsIG9uQ2hhbmdlOiAoKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgdGhpcy5vblVpUmVmcmVzaCA9IG9uQ2hhbmdlO1xuICAgIGNvbnRhaW5lci5pbm5lckhUTUwgPSAnJztcblxuICAgIGNvbnN0IHNlbGVjdEdyb3VwID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgc2VsZWN0R3JvdXAuY2xhc3NOYW1lID0gJ2N0cmwtZ3JvdXAnO1xuICAgIHNlbGVjdEdyb3VwLmlubmVySFRNTCA9IGBcbiAgICAgIDxzcGFuIGNsYXNzPVwiY3RybC1sYWJlbFwiPk1vdmU8L3NwYW4+XG4gICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuLXN0ZWVsICR7dGhpcy5hY3RpdmVIYW5kbGUgPT09ICdmdWxjcnVtJyA/ICdhY3RpdmUnIDogJyd9XCIgZGF0YS1zZWw9XCJmdWxjcnVtXCIgdHlwZT1cImJ1dHRvblwiPkZ1bGNydW0gKEYpPC9idXR0b24+XG4gICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuLXN0ZWVsICR7dGhpcy5hY3RpdmVIYW5kbGUgPT09ICdsb2FkJyA/ICdhY3RpdmUnIDogJyd9XCIgZGF0YS1zZWw9XCJsb2FkXCIgdHlwZT1cImJ1dHRvblwiPkxvYWQgKEwpPC9idXR0b24+XG4gICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuLXN0ZWVsICR7dGhpcy5hY3RpdmVIYW5kbGUgPT09ICdlZmZvcnQnID8gJ2FjdGl2ZScgOiAnJ31cIiBkYXRhLXNlbD1cImVmZm9ydFwiIHR5cGU9XCJidXR0b25cIj5FZmZvcnQgKEUpPC9idXR0b24+XG4gICAgYDtcblxuICAgIGNvbnN0IG51ZGdlR3JvdXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBudWRnZUdyb3VwLmNsYXNzTmFtZSA9ICdjdHJsLWdyb3VwJztcbiAgICBudWRnZUdyb3VwLmlubmVySFRNTCA9IGBcbiAgICAgIDxzcGFuIGNsYXNzPVwiY3RybC1sYWJlbFwiPlBvc2l0aW9uPC9zcGFuPlxuICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1zdGVlbCBzdGVwLWJ0blwiIGRhdGEtYWN0PVwibGVmdFwiIHR5cGU9XCJidXR0b25cIj4mbHQ7PC9idXR0b24+XG4gICAgICA8c3BhbiBjbGFzcz1cImN0cmwtcmVhZG91dFwiIGRhdGEtdmFsPVwicG9zXCI+Tm90Y2ggJHt0aGlzLmZ1bGNydW1Qb3N9PC9zcGFuPlxuICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1zdGVlbCBzdGVwLWJ0blwiIGRhdGEtYWN0PVwicmlnaHRcIiB0eXBlPVwiYnV0dG9uXCI+Jmd0OzwvYnV0dG9uPlxuICAgIGA7XG5cbiAgICBjb250YWluZXIuYXBwZW5kQ2hpbGQoc2VsZWN0R3JvdXApO1xuICAgIGNvbnRhaW5lci5hcHBlbmRDaGlsZChudWRnZUdyb3VwKTtcblxuICAgIGNvbnN0IHN5bmNVaSA9ICgpID0+IHtcbiAgICAgIHNlbGVjdEdyb3VwLnF1ZXJ5U2VsZWN0b3JBbGwoJ1tkYXRhLXNlbF0nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgICAgYnRuLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIGJ0bi5nZXRBdHRyaWJ1dGUoJ2RhdGEtc2VsJykgPT09IHRoaXMuYWN0aXZlSGFuZGxlKTtcbiAgICAgIH0pO1xuICAgICAgY29uc3QgcG9zVmFsID1cbiAgICAgICAgdGhpcy5hY3RpdmVIYW5kbGUgPT09ICdmdWxjcnVtJ1xuICAgICAgICAgID8gdGhpcy5mdWxjcnVtUG9zXG4gICAgICAgICAgOiB0aGlzLmFjdGl2ZUhhbmRsZSA9PT0gJ2xvYWQnXG4gICAgICAgICAgICA/IHRoaXMubG9hZFBvc1xuICAgICAgICAgICAgOiB0aGlzLmVmZm9ydFBvcztcbiAgICAgIGNvbnN0IHBFbCA9IG51ZGdlR3JvdXAucXVlcnlTZWxlY3RvcignW2RhdGEtdmFsPVwicG9zXCJdJyk7XG4gICAgICBpZiAocEVsKSBwRWwudGV4dENvbnRlbnQgPSBgTm90Y2ggJHtwb3NWYWx9YDtcbiAgICB9O1xuXG4gICAgc2VsZWN0R3JvdXAucXVlcnlTZWxlY3RvckFsbCgnW2RhdGEtc2VsXScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLmFjdGl2ZUhhbmRsZSA9IGJ0bi5nZXRBdHRyaWJ1dGUoJ2RhdGEtc2VsJykgYXMgQWN0aXZlSGFuZGxlO1xuICAgICAgICB3b3Jrc2hvcEF1ZGlvLnBsYXkoJ3JhdGNoZXRfY2xpY2snLCAxLjAsIDAuNik7XG4gICAgICAgIHN5bmNVaSgpO1xuICAgICAgICB0aGlzLnJlZHJhdygpO1xuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICBudWRnZUdyb3VwLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLWFjdD1cImxlZnRcIl0nKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLm51ZGdlQWN0aXZlKC0xKTtcbiAgICAgIHN5bmNVaSgpO1xuICAgIH0pO1xuICAgIG51ZGdlR3JvdXAucXVlcnlTZWxlY3RvcignW2RhdGEtYWN0PVwicmlnaHRcIl0nKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLm51ZGdlQWN0aXZlKDEpO1xuICAgICAgc3luY1VpKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLm9uVWlSZWZyZXNoID0gKCkgPT4ge1xuICAgICAgc3luY1VpKCk7XG4gICAgICBvbkNoYW5nZSgpO1xuICAgIH07XG4gIH1cblxuICB0ZXN0KCk6IFJpZ1Rlc3RSZXN1bHQge1xuICAgIGNvbnN0IHsgbWEsIGxldmVyQ2xhc3MsIG91dHB1dEZvcmNlIH0gPSB0aGlzLmdldE1ldHJpY3MoKTtcbiAgICBjb25zdCBjbGFzc09rID0gbGV2ZXJDbGFzcyA9PT0gdGhpcy5jb25maWcucmVxdWlyZWRDbGFzcztcbiAgICBjb25zdCBsaWZ0T2sgPSBvdXRwdXRGb3JjZSA+PSB0aGlzLmNvbmZpZy50YXJnZXRXZWlnaHRMYnMgLSAwLjU7XG4gICAgY29uc3QgbWFNaW5PayA9IHRoaXMuY29uZmlnLnJlcXVpcmVkTWluTUEgPT09IHVuZGVmaW5lZCB8fCBtYSA+PSB0aGlzLmNvbmZpZy5yZXF1aXJlZE1pbk1BIC0gMC4wMTtcbiAgICBjb25zdCBtYU1heE9rID0gdGhpcy5jb25maWcucmVxdWlyZWRNYXhNQSA9PT0gdW5kZWZpbmVkIHx8IG1hIDw9IHRoaXMuY29uZmlnLnJlcXVpcmVkTWF4TUEgKyAwLjAxO1xuXG4gICAgY29uc3QgbG9hZERpciA9IE1hdGguc2lnbih0aGlzLmxvYWRQb3MgLSB0aGlzLmZ1bGNydW1Qb3MpIHx8IC0xO1xuXG4gICAgaWYgKCFjbGFzc09rKSB7XG4gICAgICB0aGlzLnRhcmdldEFuZ2xlID0gbG9hZERpciAqIDAuMTQ7XG4gICAgICB3b3Jrc2hvcEF1ZGlvLnBsYXkoJ3Jlc2V0X2NsYW5rJywgMC44NSk7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBwYXNzZWQ6IGZhbHNlLFxuICAgICAgICBoZWFkbGluZTogYFdyb25nIExldmVyIENsYXNzIChDdXJyZW50bHkgQ2xhc3MgJHtsZXZlckNsYXNzfSlgLFxuICAgICAgICBkZXRhaWw6IGBUaGlzIGpvYiByZXF1aXJlcyBhIENsYXNzICR7dGhpcy5jb25maWcucmVxdWlyZWRDbGFzc30gbGV2ZXIuIFJlcG9zaXRpb24gRnVsY3J1bSAoRiksIExvYWQgKEwpLCBvciBFZmZvcnQgKEUpIGFsb25nIHRoZSBiZWFtLmAsXG4gICAgICB9O1xuICAgIH1cblxuICAgIGlmICghbWFNaW5PayB8fCAhbWFNYXhPaykge1xuICAgICAgdGhpcy50YXJnZXRBbmdsZSA9IGxvYWREaXIgKiAwLjEyO1xuICAgICAgd29ya3Nob3BBdWRpby5wbGF5KCdyb3BlX2NyZWFrJywgMC45KTtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHBhc3NlZDogZmFsc2UsXG4gICAgICAgIGhlYWRsaW5lOiAnTWVjaGFuaWNhbCBBZHZhbnRhZ2UgT2ZmIFRhcmdldCcsXG4gICAgICAgIGRldGFpbDpcbiAgICAgICAgICB0aGlzLmNvbmZpZy5yZXF1aXJlZENsYXNzID09PSAzXG4gICAgICAgICAgICA/IGBTcGVlZCByYXRpbyBpcyAkeygxIC8gbWEpLnRvRml4ZWQoMil9eC4gTW92ZSBFZmZvcnQgY2xvc2VyIHRvIHRoZSBGdWxjcnVtIGZvciBhdCBsZWFzdCAzLjB4IHRpcCBzcGVlZCFgXG4gICAgICAgICAgICA6IGBDdXJyZW50IE1BIGlzICR7bWEudG9GaXhlZCgyKX06MS4gQWRqdXN0IGFybSBsZW5ndGhzIHRvIGFjaGlldmUgTUEgPj0gJHt0aGlzLmNvbmZpZy5yZXF1aXJlZE1pbk1BfToxLmAsXG4gICAgICB9O1xuICAgIH1cblxuICAgIGlmICghbGlmdE9rKSB7XG4gICAgICB0aGlzLnRhcmdldEFuZ2xlID0gbG9hZERpciAqIDAuMTQ7XG4gICAgICB3b3Jrc2hvcEF1ZGlvLnBsYXkoJ3JvcGVfY3JlYWsnLCAwLjg1KTtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHBhc3NlZDogZmFsc2UsXG4gICAgICAgIGhlYWRsaW5lOiAnSW5zdWZmaWNpZW50IFRvcnF1ZSEnLFxuICAgICAgICBkZXRhaWw6IGBPdXRwdXQgZm9yY2UgKCR7TWF0aC5yb3VuZChvdXRwdXRGb3JjZSl9IGxicykgaXMgYmVsb3cgdGhlICR7dGhpcy5jb25maWcudGFyZ2V0V2VpZ2h0TGJzfSBsYnMgdGFyZ2V0LmAsXG4gICAgICB9O1xuICAgIH1cblxuICAgIC8vIExpZnQgdGhlIGxvYWQgY2xlYW5seSFcbiAgICB0aGlzLnRhcmdldEFuZ2xlID0gLWxvYWREaXIgKiAwLjE4O1xuICAgIHdvcmtzaG9wQXVkaW8ucGxheSgnZ2Vhcl9jbHVuaycsIDEuMTUpO1xuICAgIHJldHVybiB7XG4gICAgICBwYXNzZWQ6IHRydWUsXG4gICAgICBoZWFkbGluZTogYENsYXNzICR7bGV2ZXJDbGFzc30gTGV2ZXIgQmFsYW5jZWQhYCxcbiAgICAgIGRldGFpbDogYEVmZm9ydCBhcm0gLyBMb2FkIGFybSBhY2hpZXZlZCAke21hLnRvRml4ZWQoMil9OjEgTUEgKCR7TWF0aC5yb3VuZChvdXRwdXRGb3JjZSl9IGxicyBvdXRwdXQgZm9yY2UpLmAsXG4gICAgfTtcbiAgfVxuXG4gIHJlc2V0KCk6IHZvaWQge1xuICAgIHRoaXMuZnVsY3J1bVBvcyA9IHRoaXMuY29uZmlnLmluaXRpYWxGdWxjcnVtO1xuICAgIHRoaXMubG9hZFBvcyA9IHRoaXMuY29uZmlnLmluaXRpYWxMb2FkO1xuICAgIHRoaXMuZWZmb3J0UG9zID0gdGhpcy5jb25maWcuaW5pdGlhbEVmZm9ydDtcbiAgICB0aGlzLmVmZm9ydExicyA9IHRoaXMuY29uZmlnLmluaXRpYWxFZmZvcnRMYnM7XG4gICAgdGhpcy51cGRhdGVSZXN0aW5nVGlsdCgpO1xuICAgIHdvcmtzaG9wQXVkaW8ucGxheSgncmVzZXRfY2xhbmsnKTtcbiAgICB0aGlzLnJlZHJhdygpO1xuICAgIHRoaXMub25VaVJlZnJlc2g/LigpO1xuICB9XG5cbiAgZGVzdHJveSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRhaW5lci5kZXN0cm95KHRydWUpO1xuICB9XG59XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgd29ya3Nob3BBdWRpbyB9IGZyb20gJy4uL3N5c3RlbXMvYXVkaW8nO1xuaW1wb3J0IHR5cGUgeyBDaGFsbGVuZ2VEZWYsIFB1bGxleUNvbmZpZywgUmlnVGVzdFJlc3VsdCwgVGVsZW1ldHJ5RGF0YSB9IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB0eXBlIHsgQmFzZVJpZyB9IGZyb20gJy4vQmFzZVJpZyc7XG5cbmV4cG9ydCBjbGFzcyBQdWxsZXlSaWcgaW1wbGVtZW50cyBCYXNlUmlnIHtcbiAgcmVhZG9ubHkgZGlzY2lwbGluZSA9ICdwdWxsZXknIGFzIGNvbnN0O1xuICBpc0phbW1lZCA9IGZhbHNlO1xuXG4gIHByaXZhdGUgc2NlbmU6IFBoYXNlci5TY2VuZTtcbiAgcHJpdmF0ZSBjb250YWluZXI6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHByaXZhdGUgZ2Z4OiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgY29uZmlnITogUHVsbGV5Q29uZmlnO1xuXG4gIHByaXZhdGUgc3RyYW5kcyA9IDI7XG4gIHByaXZhdGUgZWZmb3J0TGJzID0gMTAwO1xuXG4gIHByaXZhdGUgdXBwZXJTaGVhdmVzOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2VbXSA9IFtdO1xuICBwcml2YXRlIGxvd2VyU2hlYXZlczogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlW10gPSBbXTtcbiAgcHJpdmF0ZSB3ZWlnaHRTcHJpdGUhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgd2VpZ2h0VGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIHRhcmdldExpbmVUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgaGF1bFRleHQhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBzdHJhbmRCYWRnZXM6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXJbXSA9IFtdO1xuXG4gIHByaXZhdGUgbGlmdFByb2dyZXNzID0gMDsgLy8gMCA9IGJlbmNoLCAxID0gdGFyZ2V0IGNsZWFyYW5jZVxuICBwcml2YXRlIHRhcmdldExpZnRQcm9ncmVzcyA9IDA7XG4gIHByaXZhdGUgdGVzdGluZyA9IGZhbHNlO1xuICBwcml2YXRlIHN0cmFpblRpbWVyID0gMDtcbiAgcHJpdmF0ZSByb3BlUGhhc2UgPSAwO1xuICBwcml2YXRlIHdoZWVsQW5nbGUgPSAwO1xuICBwcml2YXRlIHdpZHRoID0gMTI4MDtcbiAgcHJpdmF0ZSBoZWlnaHQgPSA3MjA7XG4gIHByaXZhdGUgb25VaVJlZnJlc2g/OiAoKSA9PiB2b2lkO1xuXG4gIGNvbnN0cnVjdG9yKHNjZW5lOiBQaGFzZXIuU2NlbmUpIHtcbiAgICB0aGlzLnNjZW5lID0gc2NlbmU7XG4gICAgdGhpcy5jb250YWluZXIgPSBzY2VuZS5hZGQuY29udGFpbmVyKDAsIDApLnNldERlcHRoKDIwKTtcbiAgICB0aGlzLmdmeCA9IHNjZW5lLmFkZC5ncmFwaGljcygpO1xuICAgIHRoaXMuY29udGFpbmVyLmFkZCh0aGlzLmdmeCk7XG4gIH1cblxuICBtb3VudChjaGFsbGVuZ2U6IENoYWxsZW5nZURlZiwgd2lkdGg6IG51bWJlciwgaGVpZ2h0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmNvbmZpZyA9IGNoYWxsZW5nZS5wdWxsZXkhO1xuICAgIHRoaXMuc3RyYW5kcyA9IHRoaXMuY29uZmlnLmluaXRpYWxTdHJhbmRzO1xuICAgIHRoaXMuZWZmb3J0TGJzID0gdGhpcy5jb25maWcuaW5pdGlhbEVmZm9ydExicztcbiAgICB0aGlzLmxpZnRQcm9ncmVzcyA9IDA7XG4gICAgdGhpcy50YXJnZXRMaWZ0UHJvZ3Jlc3MgPSAwO1xuICAgIHRoaXMudGVzdGluZyA9IGZhbHNlO1xuICAgIHRoaXMuc3RyYWluVGltZXIgPSAwO1xuICAgIHRoaXMud2lkdGggPSB3aWR0aDtcbiAgICB0aGlzLmhlaWdodCA9IGhlaWdodDtcblxuICAgIHRoaXMud2VpZ2h0U3ByaXRlID0gdGhpcy5zY2VuZS5hZGRcbiAgICAgIC5pbWFnZSgwLCAwLCAnd2VpZ2h0X2NyYXRlJylcbiAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpXG4gICAgICAuc2V0SW50ZXJhY3RpdmUoeyB1c2VIYW5kQ3Vyc29yOiB0cnVlIH0pO1xuICAgIHRoaXMud2VpZ2h0U3ByaXRlLm9uKCdwb2ludGVyZG93bicsICgpID0+IHtcbiAgICAgIHRoaXMuc2V0U3RyYW5kcyh0aGlzLnN0cmFuZHMgPj0gNiA/IDEgOiB0aGlzLnN0cmFuZHMgKyAxKTtcbiAgICB9KTtcblxuICAgIHRoaXMud2VpZ2h0VGV4dCA9IHRoaXMuc2NlbmUuYWRkXG4gICAgICAudGV4dCgwLCAwLCBgJHt0aGlzLmNvbmZpZy50YXJnZXRXZWlnaHRMYnN9IExCU2AsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1NwYWNlIE1vbm8sIG1vbm9zcGFjZScsXG4gICAgICAgIGZvbnRTaXplOiAnMTVweCcsXG4gICAgICAgIGNvbG9yOiAnI2YyYzk3NScsXG4gICAgICAgIHN0cm9rZTogJyMwYzEzMWMnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDQsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSk7XG5cbiAgICB0aGlzLnRhcmdldExpbmVUZXh0ID0gdGhpcy5zY2VuZS5hZGRcbiAgICAgIC50ZXh0KDAsIDAsICdUQVJHRVQgTElGVCBMSU5FJywge1xuICAgICAgICBmb250RmFtaWx5OiAnU3BhY2UgTW9ubywgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6ICcxMnB4JyxcbiAgICAgICAgY29sb3I6ICcjMzRkMzk5JyxcbiAgICAgICAgYmFja2dyb3VuZENvbG9yOiAncmdiYSgxMCwgMjQsIDMyLCAwLjgpJyxcbiAgICAgICAgcGFkZGluZzogeyB4OiA2LCB5OiAyIH0sXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLCAwLjUpO1xuXG4gICAgdGhpcy5oYXVsVGV4dCA9IHRoaXMuc2NlbmUuYWRkXG4gICAgICAudGV4dCgwLCAwLCAnJywge1xuICAgICAgICBmb250RmFtaWx5OiAnU3BhY2UgTW9ubywgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgICAgY29sb3I6ICcjZjJjOTc1JyxcbiAgICAgICAgYmFja2dyb3VuZENvbG9yOiAncmdiYSgxNiwgMjUsIDM2LCAwLjg4KScsXG4gICAgICAgIHBhZGRpbmc6IHsgeDogNiwgeTogMyB9LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpO1xuXG4gICAgdGhpcy5jb250YWluZXIuYWRkKFt0aGlzLndlaWdodFNwcml0ZSwgdGhpcy53ZWlnaHRUZXh0LCB0aGlzLnRhcmdldExpbmVUZXh0LCB0aGlzLmhhdWxUZXh0XSk7XG4gICAgdGhpcy5yZWJ1aWxkU2hlYXZlcygpO1xuICAgIHRoaXMucmVkcmF3KCk7XG4gIH1cblxuICBwcml2YXRlIHNldFN0cmFuZHMobmV4dDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWF4KDEsIE1hdGgubWluKDYsIG5leHQpKTtcbiAgICBpZiAoY2xhbXBlZCA9PT0gdGhpcy5zdHJhbmRzKSByZXR1cm47XG4gICAgdGhpcy5zdHJhbmRzID0gY2xhbXBlZDtcbiAgICB0aGlzLnRlc3RpbmcgPSBmYWxzZTtcbiAgICB0aGlzLnRhcmdldExpZnRQcm9ncmVzcyA9IDA7XG4gICAgdGhpcy5zdHJhaW5UaW1lciA9IDA7XG4gICAgd29ya3Nob3BBdWRpby5wbGF5KCdyYXRjaGV0X2NsaWNrJywgMC45NSArIGNsYW1wZWQgKiAwLjA0KTtcbiAgICB0aGlzLnJlYnVpbGRTaGVhdmVzKCk7XG4gICAgdGhpcy5yZWRyYXcoKTtcbiAgICB0aGlzLm9uVWlSZWZyZXNoPy4oKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0RWZmb3J0KG5leHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGNsYW1wZWQgPSBNYXRoLm1heCgyMCwgTWF0aC5taW4oMjUwLCBuZXh0KSk7XG4gICAgaWYgKGNsYW1wZWQgPT09IHRoaXMuZWZmb3J0TGJzKSByZXR1cm47XG4gICAgdGhpcy5lZmZvcnRMYnMgPSBjbGFtcGVkO1xuICAgIHRoaXMudGVzdGluZyA9IGZhbHNlO1xuICAgIHRoaXMudGFyZ2V0TGlmdFByb2dyZXNzID0gMDtcbiAgICB0aGlzLnN0cmFpblRpbWVyID0gMDtcbiAgICB3b3Jrc2hvcEF1ZGlvLnBsYXkoJ3JhdGNoZXRfY2xpY2snLCAxLjEsIDAuNjUpO1xuICAgIHRoaXMucmVkcmF3KCk7XG4gICAgdGhpcy5vblVpUmVmcmVzaD8uKCk7XG4gIH1cblxuICBwcml2YXRlIHJlYnVpbGRTaGVhdmVzKCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgcyBvZiB0aGlzLnVwcGVyU2hlYXZlcykgcy5kZXN0cm95KCk7XG4gICAgZm9yIChjb25zdCBzIG9mIHRoaXMubG93ZXJTaGVhdmVzKSBzLmRlc3Ryb3koKTtcbiAgICBmb3IgKGNvbnN0IGIgb2YgdGhpcy5zdHJhbmRCYWRnZXMpIGIuZGVzdHJveSgpO1xuICAgIHRoaXMudXBwZXJTaGVhdmVzID0gW107XG4gICAgdGhpcy5sb3dlclNoZWF2ZXMgPSBbXTtcbiAgICB0aGlzLnN0cmFuZEJhZGdlcyA9IFtdO1xuXG4gICAgY29uc3QgdXBwZXJDb3VudCA9IE1hdGgubWF4KDEsIE1hdGguY2VpbCh0aGlzLnN0cmFuZHMgLyAyKSk7XG4gICAgY29uc3QgbG93ZXJDb3VudCA9IHRoaXMuc3RyYW5kcyA9PT0gMSA/IDAgOiBNYXRoLmZsb29yKHRoaXMuc3RyYW5kcyAvIDIpO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB1cHBlckNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IGltZyA9IHRoaXMuc2NlbmUuYWRkXG4gICAgICAgIC5pbWFnZSgwLCAwLCAncHVsbGV5X3doZWVsJylcbiAgICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSlcbiAgICAgICAgLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KTtcbiAgICAgIGltZy5vbigncG9pbnRlcmRvd24nLCAoKSA9PiB0aGlzLnNldFN0cmFuZHModGhpcy5zdHJhbmRzID49IDYgPyAxIDogdGhpcy5zdHJhbmRzICsgMSkpO1xuICAgICAgdGhpcy51cHBlclNoZWF2ZXMucHVzaChpbWcpO1xuICAgICAgdGhpcy5jb250YWluZXIuYWRkKGltZyk7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBsb3dlckNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IGltZyA9IHRoaXMuc2NlbmUuYWRkXG4gICAgICAgIC5pbWFnZSgwLCAwLCAncHVsbGV5X3doZWVsJylcbiAgICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSlcbiAgICAgICAgLnNldEZsaXBZKHRydWUpXG4gICAgICAgIC5zZXRJbnRlcmFjdGl2ZSh7IHVzZUhhbmRDdXJzb3I6IHRydWUgfSk7XG4gICAgICBpbWcub24oJ3BvaW50ZXJkb3duJywgKCkgPT4gdGhpcy5zZXRTdHJhbmRzKHRoaXMuc3RyYW5kcyA+PSA2ID8gMSA6IHRoaXMuc3RyYW5kcyArIDEpKTtcbiAgICAgIHRoaXMubG93ZXJTaGVhdmVzLnB1c2goaW1nKTtcbiAgICAgIHRoaXMuY29udGFpbmVyLmFkZChpbWcpO1xuICAgIH1cblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy5zdHJhbmRzOyBpKyspIHtcbiAgICAgIGNvbnN0IGJhZGdlID0gdGhpcy5zY2VuZS5hZGQuY29udGFpbmVyKDAsIDApO1xuICAgICAgY29uc3QgY2lyY2xlID0gdGhpcy5zY2VuZS5hZGQuY2lyY2xlKDAsIDAsIDExLCAweDE2MjQzNiwgMC45NSkuc2V0U3Ryb2tlU3R5bGUoMS44LCAweGYyYzk3NSk7XG4gICAgICBjb25zdCBsYWJlbCA9IHRoaXMuc2NlbmUuYWRkXG4gICAgICAgIC50ZXh0KDAsIDAsIGAke2kgKyAxfWAsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiAnU3BhY2UgTW9ubywgbW9ub3NwYWNlJyxcbiAgICAgICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgICAgIGNvbG9yOiAnI2YyYzk3NScsXG4gICAgICAgIH0pXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpO1xuICAgICAgYmFkZ2UuYWRkKFtjaXJjbGUsIGxhYmVsXSk7XG4gICAgICB0aGlzLnN0cmFuZEJhZGdlcy5wdXNoKGJhZGdlKTtcbiAgICAgIHRoaXMuY29udGFpbmVyLmFkZChiYWRnZSk7XG4gICAgfVxuXG4gICAgdGhpcy5jb250YWluZXIuYnJpbmdUb1RvcCh0aGlzLndlaWdodFNwcml0ZSk7XG4gICAgdGhpcy5jb250YWluZXIuYnJpbmdUb1RvcCh0aGlzLndlaWdodFRleHQpO1xuICAgIHRoaXMuY29udGFpbmVyLmJyaW5nVG9Ub3AodGhpcy5oYXVsVGV4dCk7XG4gICAgZm9yIChjb25zdCBiIG9mIHRoaXMuc3RyYW5kQmFkZ2VzKSB0aGlzLmNvbnRhaW5lci5icmluZ1RvVG9wKGIpO1xuICB9XG5cbiAgcmVzaXplKHdpZHRoOiBudW1iZXIsIGhlaWdodDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy53aWR0aCA9IHdpZHRoO1xuICAgIHRoaXMuaGVpZ2h0ID0gaGVpZ2h0O1xuICAgIHRoaXMucmVkcmF3KCk7XG4gIH1cblxuICB1cGRhdGUoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHByZXYgPSB0aGlzLmxpZnRQcm9ncmVzcztcbiAgICBjb25zdCBzcGVlZCA9IHRoaXMudGVzdGluZyA/IDEuNDUgOiAyLjg7XG4gICAgaWYgKE1hdGguYWJzKHRoaXMudGFyZ2V0TGlmdFByb2dyZXNzIC0gdGhpcy5saWZ0UHJvZ3Jlc3MpID4gMC4wMDIpIHtcbiAgICAgIHRoaXMubGlmdFByb2dyZXNzICs9ICh0aGlzLnRhcmdldExpZnRQcm9ncmVzcyAtIHRoaXMubGlmdFByb2dyZXNzKSAqIE1hdGgubWluKDEsIGR0ICogc3BlZWQgKiAzLjIpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmxpZnRQcm9ncmVzcyA9IHRoaXMudGFyZ2V0TGlmdFByb2dyZXNzO1xuICAgIH1cblxuICAgIGNvbnN0IGRlbHRhTGlmdCA9IHRoaXMubGlmdFByb2dyZXNzIC0gcHJldjtcbiAgICBpZiAoTWF0aC5hYnMoZGVsdGFMaWZ0KSA+IDAuMDAwMSkge1xuICAgICAgdGhpcy5yb3BlUGhhc2UgKz0gZGVsdGFMaWZ0ICogdGhpcy5zdHJhbmRzICogMTQwO1xuICAgICAgdGhpcy53aGVlbEFuZ2xlICs9IGRlbHRhTGlmdCAqIHRoaXMuc3RyYW5kcyAqIDUuMjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zdHJhaW5UaW1lciA+IDApIHtcbiAgICAgIHRoaXMuc3RyYWluVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLnN0cmFpblRpbWVyIC0gZHQpO1xuICAgIH1cblxuICAgIHRoaXMucmVkcmF3KCk7XG4gIH1cblxuICBwcml2YXRlIHJlZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCBnID0gdGhpcy5nZng7XG4gICAgZy5jbGVhcigpO1xuXG4gICAgY29uc3QgdyA9IHRoaXMud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuaGVpZ2h0O1xuICAgIGNvbnN0IGN4ID0gdyAqIDAuNDQ7XG4gICAgY29uc3QgYmVhbVkgPSBNYXRoLm1heCgxMTgsIGggKiAwLjIxKTtcbiAgICBjb25zdCBiZW5jaFkgPSBoIC0gTWF0aC5tYXgoOTYsIGggKiAwLjE2KTtcbiAgICBjb25zdCBzcGFuSCA9IE1hdGgubWF4KDE2MCwgYmVuY2hZIC0gYmVhbVkpO1xuICAgIGNvbnN0IHNjYWxlID0gUGhhc2VyLk1hdGguQ2xhbXAoTWF0aC5taW4odyAvIDExODAsIGggLyA2NjApLCAwLjU2LCAxLjA1KTtcblxuICAgIGNvbnN0IG1heExpZnRQeCA9IHNwYW5IICogMC4zNDtcbiAgICBjb25zdCB0YXJnZXRMaW5lWSA9IGJlbmNoWSAtIG1heExpZnRQeCAtIDQ2ICogc2NhbGU7XG4gICAgY29uc3Qgc2hha2VYID0gdGhpcy5zdHJhaW5UaW1lciA+IDAgPyBNYXRoLnNpbih0aGlzLnN0cmFpblRpbWVyICogNTUpICogNCA6IDA7XG5cbiAgICAvLyBPdmVyaGVhZCBzdGVlbCBJLWJlYW0gZ2lyZGVyXG4gICAgY29uc3QgYmVhbVcgPSBNYXRoLm1pbih3ICogMC42MiwgNTQwICogc2NhbGUpO1xuICAgIGcuZmlsbFN0eWxlKDB4MjgzNjQ1LCAwLjk2KTtcbiAgICBnLmZpbGxSb3VuZGVkUmVjdChjeCAtIGJlYW1XICogMC40NSwgYmVhbVkgLSAxNiwgYmVhbVcsIDI0LCA0KTtcbiAgICBnLmxpbmVTdHlsZSgyLCAweDdiOTNhYiwgMC43KTtcbiAgICBnLnN0cm9rZVJvdW5kZWRSZWN0KGN4IC0gYmVhbVcgKiAwLjQ1LCBiZWFtWSAtIDE2LCBiZWFtVywgMjQsIDQpO1xuXG4gICAgLy8gUml2ZXRzIG9uIEktYmVhbVxuICAgIGcuZmlsbFN0eWxlKDB4YjljYWQ5LCAwLjcpO1xuICAgIGZvciAobGV0IHJ4ID0gY3ggLSBiZWFtVyAqIDAuNDsgcnggPD0gY3ggKyBiZWFtVyAqIDAuNTsgcnggKz0gMzYgKiBzY2FsZSkge1xuICAgICAgZy5maWxsQ2lyY2xlKHJ4LCBiZWFtWSAtIDQsIDIuNSk7XG4gICAgfVxuXG4gICAgLy8gVGFyZ2V0IGxpZnQgbGluZSAoZGFzaGVkIGVtZXJhbGQpXG4gICAgZy5saW5lU3R5bGUoMiwgMHgzNGQzOTksIDAuOCk7XG4gICAgY29uc3QgbGluZUwgPSBjeCAtIDE1MCAqIHNjYWxlO1xuICAgIGNvbnN0IGxpbmVSID0gY3ggKyAxNTAgKiBzY2FsZTtcbiAgICBmb3IgKGxldCB4ID0gbGluZUw7IHggPCBsaW5lUjsgeCArPSAxNCkge1xuICAgICAgZy5iZWdpblBhdGgoKTtcbiAgICAgIGcubW92ZVRvKHgsIHRhcmdldExpbmVZKTtcbiAgICAgIGcubGluZVRvKE1hdGgubWluKHggKyA4LCBsaW5lUiksIHRhcmdldExpbmVZKTtcbiAgICAgIGcuc3Ryb2tlUGF0aCgpO1xuICAgIH1cbiAgICB0aGlzLnRhcmdldExpbmVUZXh0LnNldFBvc2l0aW9uKGxpbmVMLCB0YXJnZXRMaW5lWSAtIDE0KTtcblxuICAgIC8vIExheW91dCBzaGVhdmVzXG4gICAgY29uc3Qgc2hlYXZlU2NhbGUgPSAwLjI0ICogc2NhbGU7XG4gICAgY29uc3Qgc2hlYXZlU3BhY2luZyA9IDM0ICogc2NhbGU7XG4gICAgY29uc3QgdXBwZXJZID0gYmVhbVkgKyAzNCAqIHNjYWxlO1xuICAgIGNvbnN0IHdlaWdodEJhc2VZID0gYmVuY2hZIC0gNDIgKiBzY2FsZTtcbiAgICBjb25zdCB3ZWlnaHRZID0gd2VpZ2h0QmFzZVkgLSB0aGlzLmxpZnRQcm9ncmVzcyAqIG1heExpZnRQeDtcbiAgICBjb25zdCBsb3dlclkgPSB3ZWlnaHRZIC0gNjggKiBzY2FsZTtcblxuICAgIGNvbnN0IHVDb3VudCA9IHRoaXMudXBwZXJTaGVhdmVzLmxlbmd0aDtcbiAgICBjb25zdCBsQ291bnQgPSB0aGlzLmxvd2VyU2hlYXZlcy5sZW5ndGg7XG5cbiAgICBjb25zdCB1cHBlclhzOiBudW1iZXJbXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdUNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IHV4ID0gY3ggKyAoaSAtICh1Q291bnQgLSAxKSAvIDIpICogc2hlYXZlU3BhY2luZztcbiAgICAgIHVwcGVyWHMucHVzaCh1eCk7XG4gICAgICB0aGlzLnVwcGVyU2hlYXZlc1tpXS5zZXRQb3NpdGlvbih1eCwgdXBwZXJZKS5zZXRTY2FsZShzaGVhdmVTY2FsZSk7XG4gICAgfVxuXG4gICAgY29uc3QgbG93ZXJYczogbnVtYmVyW10gPSBbXTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxDb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCBseCA9IGN4ICsgKGkgLSAobENvdW50IC0gMSkgLyAyKSAqIHNoZWF2ZVNwYWNpbmcgKyBzaGFrZVg7XG4gICAgICBsb3dlclhzLnB1c2gobHgpO1xuICAgICAgdGhpcy5sb3dlclNoZWF2ZXNbaV0uc2V0UG9zaXRpb24obHgsIGxvd2VyWSkuc2V0U2NhbGUoc2hlYXZlU2NhbGUpO1xuICAgIH1cblxuICAgIC8vIFN0ZWVsIHNwcmVhZGVyIGJhciBpZiBtdWx0aXBsZSBsb3dlciBzaGVhdmVzXG4gICAgaWYgKGxDb3VudCA+IDApIHtcbiAgICAgIGNvbnN0IGJhclcgPSBNYXRoLm1heCg0NCAqIHNjYWxlLCAobENvdW50IC0gMSkgKiBzaGVhdmVTcGFjaW5nICsgMzggKiBzY2FsZSk7XG4gICAgICBnLmZpbGxTdHlsZSgweDQ3NTU2OSwgMSk7XG4gICAgICBnLmZpbGxSb3VuZGVkUmVjdChjeCArIHNoYWtlWCAtIGJhclcgLyAyLCBsb3dlclkgKyAyMCAqIHNjYWxlLCBiYXJXLCAxMCAqIHNjYWxlLCAzKTtcbiAgICAgIGcubGluZVN0eWxlKDIsIDB4ZDRhMjRjLCAwLjkpO1xuICAgICAgZy5saW5lQmV0d2VlbihjeCArIHNoYWtlWCwgbG93ZXJZICsgMzAgKiBzY2FsZSwgY3ggKyBzaGFrZVgsIHdlaWdodFkgLSAyNiAqIHNjYWxlKTtcbiAgICB9XG5cbiAgICAvLyBEcmF3IHN1cHBvcnRpbmcgcm9wZSBzdHJhbmRzIChicmFpZGVkIHdhcm0gaGVtcClcbiAgICBjb25zdCBzdHJhbmRTcGFuVyA9IE1hdGgubWF4KDI0ICogc2NhbGUsICh0aGlzLnN0cmFuZHMgLSAxKSAqIDIwICogc2NhbGUpO1xuICAgIGNvbnN0IHN0cmFuZFN0YXJ0WCA9IGN4IC0gc3RyYW5kU3BhblcgLyAyO1xuICAgIGNvbnN0IHN0cmFuZFRvcFkgPSB1cHBlclkgKyAxMiAqIHNjYWxlO1xuICAgIGNvbnN0IHN0cmFuZEJvdFkgPSBsQ291bnQgPiAwID8gbG93ZXJZIC0gMTAgKiBzY2FsZSA6IHdlaWdodFkgLSAzMCAqIHNjYWxlO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aGlzLnN0cmFuZHM7IGkrKykge1xuICAgICAgY29uc3Qgc3ggPSB0aGlzLnN0cmFuZHMgPT09IDEgPyBjeCA6IHN0cmFuZFN0YXJ0WCArIChpIC8gKHRoaXMuc3RyYW5kcyAtIDEpKSAqIHN0cmFuZFNwYW5XO1xuICAgICAgLy8gT3V0ZXIgcm9wZSBzaGFkb3dcbiAgICAgIGcubGluZVN0eWxlKDYsIDB4M2IyYTE0LCAwLjk1KTtcbiAgICAgIGcubGluZUJldHdlZW4oc3gsIHN0cmFuZFRvcFksIHN4ICsgc2hha2VYICogMC42LCBzdHJhbmRCb3RZKTtcbiAgICAgIC8vIFdhcm0gYnJhaWRlZCByb3BlIGNvcmVcbiAgICAgIGcubGluZVN0eWxlKDMuMiwgMHhlOGM0N2EsIDEpO1xuICAgICAgZy5saW5lQmV0d2VlbihzeCwgc3RyYW5kVG9wWSwgc3ggKyBzaGFrZVggKiAwLjYsIHN0cmFuZEJvdFkpO1xuXG4gICAgICAvLyBBbmltYXRlZCBzdHJhbmQgdGVuc2lvbi9tb3Rpb24gYmVhZHNcbiAgICAgIGNvbnN0IG1pZFkgPSAoc3RyYW5kVG9wWSArIHN0cmFuZEJvdFkpICogMC41O1xuICAgICAgY29uc3QgYmVhZE9mZnNldCA9ICgodGhpcy5yb3BlUGhhc2UgKyBpICogMjIpICUgMzYgKyAzNikgJSAzNjtcbiAgICAgIGcuZmlsbFN0eWxlKDB4ZmZmMWM5LCAwLjg1KTtcbiAgICAgIGZvciAobGV0IGJ5ID0gc3RyYW5kVG9wWSArIGJlYWRPZmZzZXQ7IGJ5IDwgc3RyYW5kQm90WSAtIDY7IGJ5ICs9IDM2KSB7XG4gICAgICAgIGcuZmlsbENpcmNsZShzeCArIHNoYWtlWCAqIDAuMywgYnksIDIuMik7XG4gICAgICB9XG5cbiAgICAgIC8vIFBvc2l0aW9uIG51bWJlcmVkIHN1cHBvcnRpbmctc3RyYW5kIGJhZGdlXG4gICAgICBjb25zdCBiYWRnZVkgPSBtaWRZICsgKChpICUgMiA9PT0gMCA/IC0xIDogMSkgKiAxNCAqIHNjYWxlKTtcbiAgICAgIHRoaXMuc3RyYW5kQmFkZ2VzW2ldPy5zZXRQb3NpdGlvbihzeCArIHNoYWtlWCAqIDAuMywgYmFkZ2VZKTtcbiAgICB9XG5cbiAgICAvLyBIYXVsaW5nIChlZmZvcnQpIHN0cmFuZCBnb2luZyBvZmYgdG8gdGhlIHJpZ2h0XG4gICAgY29uc3QgaGF1bFRvcFggPSB1cHBlclhzW3VwcGVyWHMubGVuZ3RoIC0gMV0gKyAxOCAqIHNjYWxlO1xuICAgIGNvbnN0IGhhdWxYID0gY3ggKyBNYXRoLm1heCgxMjUgKiBzY2FsZSwgc3RyYW5kU3BhblcgKiAwLjY1ICsgNzggKiBzY2FsZSk7XG4gICAgY29uc3QgaGF1bEJvdFkgPSBNYXRoLm1pbihiZW5jaFkgLSAzNCAqIHNjYWxlLCB1cHBlclkgKyAxMzAgKiBzY2FsZSArIHRoaXMubGlmdFByb2dyZXNzICogNTUgKiBzY2FsZSk7XG5cbiAgICBnLmxpbmVTdHlsZSg2LCAweDNiMmExNCwgMC45NSk7XG4gICAgZy5saW5lQmV0d2VlbihoYXVsVG9wWCwgdXBwZXJZLCBoYXVsWCwgdXBwZXJZICsgMTQgKiBzY2FsZSk7XG4gICAgZy5saW5lQmV0d2VlbihoYXVsWCwgdXBwZXJZICsgMTQgKiBzY2FsZSwgaGF1bFgsIGhhdWxCb3RZKTtcbiAgICBnLmxpbmVTdHlsZSgzLjIsIDB4MzhiZGY4LCAwLjk1KTtcbiAgICBnLmxpbmVCZXR3ZWVuKGhhdWxUb3BYLCB1cHBlclksIGhhdWxYLCB1cHBlclkgKyAxNCAqIHNjYWxlKTtcbiAgICBnLmxpbmVCZXR3ZWVuKGhhdWxYLCB1cHBlclkgKyAxNCAqIHNjYWxlLCBoYXVsWCwgaGF1bEJvdFkpO1xuXG4gICAgLy8gUHVsbCBoYW5kbGUgJiBkb3dud2FyZCBmb3JjZSBhcnJvd1xuICAgIGcuZmlsbFN0eWxlKDB4ZDRhMjRjLCAxKTtcbiAgICBnLmZpbGxSb3VuZGVkUmVjdChoYXVsWCAtIDE4ICogc2NhbGUsIGhhdWxCb3RZLCAzNiAqIHNjYWxlLCAxMCAqIHNjYWxlLCA0KTtcbiAgICBnLmxpbmVTdHlsZSgyLjUsIDB4MzhiZGY4LCAxKTtcbiAgICBnLmxpbmVCZXR3ZWVuKGhhdWxYLCBoYXVsQm90WSArIDE0ICogc2NhbGUsIGhhdWxYLCBoYXVsQm90WSArIDM4ICogc2NhbGUpO1xuICAgIGcuZmlsbFN0eWxlKDB4MzhiZGY4LCAxKTtcbiAgICBnLmZpbGxUcmlhbmdsZShcbiAgICAgIGhhdWxYLCBoYXVsQm90WSArIDQ2ICogc2NhbGUsXG4gICAgICBoYXVsWCAtIDggKiBzY2FsZSwgaGF1bEJvdFkgKyAzNCAqIHNjYWxlLFxuICAgICAgaGF1bFggKyA4ICogc2NhbGUsIGhhdWxCb3RZICsgMzQgKiBzY2FsZVxuICAgICk7XG5cbiAgICB0aGlzLmhhdWxUZXh0LnNldFBvc2l0aW9uKGhhdWxYLCBoYXVsQm90WSAtIDE4ICogc2NhbGUpO1xuICAgIHRoaXMuaGF1bFRleHQuc2V0VGV4dChgUFVMTDogJHt0aGlzLmVmZm9ydExic30gTEJTYCk7XG5cbiAgICAvLyBXZWlnaHQgc3ByaXRlICYgc3RlbmNpbCBsYWJlbFxuICAgIGNvbnN0IHdlaWdodFNjYWxlID0gMC40MiAqIHNjYWxlO1xuICAgIHRoaXMud2VpZ2h0U3ByaXRlLnNldFBvc2l0aW9uKGN4ICsgc2hha2VYLCB3ZWlnaHRZKS5zZXRTY2FsZSh3ZWlnaHRTY2FsZSk7XG4gICAgdGhpcy53ZWlnaHRUZXh0LnNldFBvc2l0aW9uKGN4ICsgc2hha2VYLCB3ZWlnaHRZICsgMTAgKiBzY2FsZSk7XG4gIH1cblxuICBnZXRUZWxlbWV0cnkoKTogVGVsZW1ldHJ5RGF0YSB7XG4gICAgY29uc3QgbWEgPSB0aGlzLnN0cmFuZHM7XG4gICAgY29uc3Qgb3V0cHV0Rm9yY2UgPSB0aGlzLmVmZm9ydExicyAqIG1hO1xuICAgIGNvbnN0IGVmZm9ydE9rID0gdGhpcy5lZmZvcnRMYnMgPD0gdGhpcy5jb25maWcubWF4RWZmb3J0TGJzO1xuICAgIGNvbnN0IGxpZnRPayA9IG91dHB1dEZvcmNlID49IHRoaXMuY29uZmlnLnRhcmdldFdlaWdodExicztcblxuICAgIHJldHVybiB7XG4gICAgICBsYWJlbDE6ICdTdXBwb3J0aW5nIFN0cmFuZHMgKE1BKScsXG4gICAgICB2YWwxOiBgJHttYX0gOiAxYCxcbiAgICAgIHRvbmUxOiBtYSA+PSB0aGlzLmNvbmZpZy50YXJnZXRXZWlnaHRMYnMgLyB0aGlzLmNvbmZpZy5tYXhFZmZvcnRMYnMgPyAnZ29vZCcgOiAnbm9ybWFsJyxcbiAgICAgIGxhYmVsMjogJ0xpZnQgT3V0cHV0IEZvcmNlJyxcbiAgICAgIHZhbDI6IGAke291dHB1dEZvcmNlfSAvICR7dGhpcy5jb25maWcudGFyZ2V0V2VpZ2h0TGJzfSBsYnNgLFxuICAgICAgdG9uZTI6IGxpZnRPayA/ICdnb29kJyA6ICd3YXJuJyxcbiAgICAgIGxhYmVsMzogJ1B1bGwgRm9yY2UgQnVkZ2V0JyxcbiAgICAgIHZhbDM6IGAke3RoaXMuZWZmb3J0TGJzfSAvICR7dGhpcy5jb25maWcubWF4RWZmb3J0TGJzfSBsYnNgLFxuICAgICAgdG9uZTM6IGVmZm9ydE9rID8gJ2dvb2QnIDogJ3dhcm4nLFxuICAgICAgZm9ybXVsYTogYE1BID0gJHttYX0gU3RyYW5kcyB8ICR7dGhpcy5lZmZvcnRMYnN9IHggJHttYX0gPSAke291dHB1dEZvcmNlfSBsYnNgLFxuICAgIH07XG4gIH1cblxuICBidWlsZENvbnRyb2xzKGNvbnRhaW5lcjogSFRNTEVsZW1lbnQsIG9uQ2hhbmdlOiAoKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgdGhpcy5vblVpUmVmcmVzaCA9IG9uQ2hhbmdlO1xuICAgIGNvbnRhaW5lci5pbm5lckhUTUwgPSAnJztcblxuICAgIC8vIFN1cHBvcnRpbmcgc3RyYW5kcyBjb250cm9sXG4gICAgY29uc3Qgc3RyYW5kR3JvdXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBzdHJhbmRHcm91cC5jbGFzc05hbWUgPSAnY3RybC1ncm91cCc7XG4gICAgc3RyYW5kR3JvdXAuaW5uZXJIVE1MID0gYFxuICAgICAgPHNwYW4gY2xhc3M9XCJjdHJsLWxhYmVsXCI+Um9wZSBTdHJhbmRzPC9zcGFuPlxuICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1zdGVlbCBzdGVwLWJ0blwiIGRhdGEtYWN0PVwicy1taW51c1wiIHR5cGU9XCJidXR0b25cIj4tPC9idXR0b24+XG4gICAgICA8c3BhbiBjbGFzcz1cImN0cmwtcmVhZG91dFwiIGRhdGEtdmFsPVwic3RyYW5kc1wiPiR7dGhpcy5zdHJhbmRzfTwvc3Bhbj5cbiAgICAgIDxidXR0b24gY2xhc3M9XCJidG4tc3RlZWwgc3RlcC1idG5cIiBkYXRhLWFjdD1cInMtcGx1c1wiIHR5cGU9XCJidXR0b25cIj4rPC9idXR0b24+XG4gICAgYDtcblxuICAgIC8vIEVmZm9ydCBmb3JjZSBjb250cm9sXG4gICAgY29uc3QgZWZmb3J0R3JvdXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBlZmZvcnRHcm91cC5jbGFzc05hbWUgPSAnY3RybC1ncm91cCc7XG4gICAgZWZmb3J0R3JvdXAuaW5uZXJIVE1MID0gYFxuICAgICAgPHNwYW4gY2xhc3M9XCJjdHJsLWxhYmVsXCI+UHVsbCBGb3JjZTwvc3Bhbj5cbiAgICAgIDxidXR0b24gY2xhc3M9XCJidG4tc3RlZWwgc3RlcC1idG5cIiBkYXRhLWFjdD1cImUtbWludXNcIiB0eXBlPVwiYnV0dG9uXCI+LTwvYnV0dG9uPlxuICAgICAgPHNwYW4gY2xhc3M9XCJjdHJsLXJlYWRvdXRcIiBkYXRhLXZhbD1cImVmZm9ydFwiPiR7dGhpcy5lZmZvcnRMYnN9IGxiPC9zcGFuPlxuICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1zdGVlbCBzdGVwLWJ0blwiIGRhdGEtYWN0PVwiZS1wbHVzXCIgdHlwZT1cImJ1dHRvblwiPis8L2J1dHRvbj5cbiAgICBgO1xuXG4gICAgY29udGFpbmVyLmFwcGVuZENoaWxkKHN0cmFuZEdyb3VwKTtcbiAgICBjb250YWluZXIuYXBwZW5kQ2hpbGQoZWZmb3J0R3JvdXApO1xuXG4gICAgY29uc3Qgc3luY0xhYmVscyA9ICgpID0+IHtcbiAgICAgIGNvbnN0IHNFbCA9IGNvbnRhaW5lci5xdWVyeVNlbGVjdG9yKCdbZGF0YS12YWw9XCJzdHJhbmRzXCJdJyk7XG4gICAgICBjb25zdCBlRWwgPSBjb250YWluZXIucXVlcnlTZWxlY3RvcignW2RhdGEtdmFsPVwiZWZmb3J0XCJdJyk7XG4gICAgICBpZiAoc0VsKSBzRWwudGV4dENvbnRlbnQgPSBgJHt0aGlzLnN0cmFuZHN9YDtcbiAgICAgIGlmIChlRWwpIGVFbC50ZXh0Q29udGVudCA9IGAke3RoaXMuZWZmb3J0TGJzfSBsYmA7XG4gICAgfTtcblxuICAgIGNvbnRhaW5lci5xdWVyeVNlbGVjdG9yKCdbZGF0YS1hY3Q9XCJzLW1pbnVzXCJdJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zZXRTdHJhbmRzKHRoaXMuc3RyYW5kcyAtIDEpO1xuICAgICAgc3luY0xhYmVscygpO1xuICAgIH0pO1xuICAgIGNvbnRhaW5lci5xdWVyeVNlbGVjdG9yKCdbZGF0YS1hY3Q9XCJzLXBsdXNcIl0nKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNldFN0cmFuZHModGhpcy5zdHJhbmRzICsgMSk7XG4gICAgICBzeW5jTGFiZWxzKCk7XG4gICAgfSk7XG4gICAgY29udGFpbmVyLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLWFjdD1cImUtbWludXNcIl0nKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNldEVmZm9ydCh0aGlzLmVmZm9ydExicyAtIDEwKTtcbiAgICAgIHN5bmNMYWJlbHMoKTtcbiAgICB9KTtcbiAgICBjb250YWluZXIucXVlcnlTZWxlY3RvcignW2RhdGEtYWN0PVwiZS1wbHVzXCJdJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zZXRFZmZvcnQodGhpcy5lZmZvcnRMYnMgKyAxMCk7XG4gICAgICBzeW5jTGFiZWxzKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLm9uVWlSZWZyZXNoID0gKCkgPT4ge1xuICAgICAgc3luY0xhYmVscygpO1xuICAgICAgb25DaGFuZ2UoKTtcbiAgICB9O1xuICB9XG5cbiAgdGVzdCgpOiBSaWdUZXN0UmVzdWx0IHtcbiAgICB0aGlzLnRlc3RpbmcgPSB0cnVlO1xuICAgIGNvbnN0IG91dHB1dEZvcmNlID0gdGhpcy5lZmZvcnRMYnMgKiB0aGlzLnN0cmFuZHM7XG4gICAgY29uc3QgZWZmb3J0T2sgPSB0aGlzLmVmZm9ydExicyA8PSB0aGlzLmNvbmZpZy5tYXhFZmZvcnRMYnM7XG4gICAgY29uc3QgbGlmdE9rID0gb3V0cHV0Rm9yY2UgPj0gdGhpcy5jb25maWcudGFyZ2V0V2VpZ2h0TGJzO1xuXG4gICAgaWYgKCFlZmZvcnRPaykge1xuICAgICAgdGhpcy50YXJnZXRMaWZ0UHJvZ3Jlc3MgPSAwLjI1O1xuICAgICAgdGhpcy5zdHJhaW5UaW1lciA9IDAuNTU7XG4gICAgICB3b3Jrc2hvcEF1ZGlvLnBsYXkoJ3JvcGVfY3JlYWsnLCAxLjE1KTtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHBhc3NlZDogZmFsc2UsXG4gICAgICAgIGhlYWRsaW5lOiAnRWZmb3J0IExpbWl0IEV4Y2VlZGVkJyxcbiAgICAgICAgZGV0YWlsOiBgUHVsbCBmb3JjZSAoJHt0aGlzLmVmZm9ydExic30gbGJzKSBleGNlZWRzIHRoZSAke3RoaXMuY29uZmlnLm1heEVmZm9ydExic30gbGJzIG1lY2hhbmljIGxpbWl0LiBBZGQgbW9yZSBzdXBwb3J0aW5nIHJvcGUgc3RyYW5kcyFgLFxuICAgICAgfTtcbiAgICB9XG5cbiAgICBpZiAoIWxpZnRPaykge1xuICAgICAgdGhpcy50YXJnZXRMaWZ0UHJvZ3Jlc3MgPSBNYXRoLm1pbigwLjQ1LCAob3V0cHV0Rm9yY2UgLyB0aGlzLmNvbmZpZy50YXJnZXRXZWlnaHRMYnMpICogMC41KTtcbiAgICAgIHRoaXMuc3RyYWluVGltZXIgPSAwLjY1O1xuICAgICAgd29ya3Nob3BBdWRpby5wbGF5KCdyb3BlX2NyZWFrJywgMC45KTtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHBhc3NlZDogZmFsc2UsXG4gICAgICAgIGhlYWRsaW5lOiAnTG9hZCBUb28gSGVhdnkhJyxcbiAgICAgICAgZGV0YWlsOiBgJHt0aGlzLnN0cmFuZHN9IHN1cHBvcnRpbmcgc3RyYW5kKHMpIHdpdGggJHt0aGlzLmVmZm9ydExic30gbGJzIHB1bGwgb25seSBsaWZ0cyAke291dHB1dEZvcmNlfSBsYnMuIFRhcmdldCBpcyAke3RoaXMuY29uZmlnLnRhcmdldFdlaWdodExic30gbGJzLmAsXG4gICAgICB9O1xuICAgIH1cblxuICAgIHRoaXMudGFyZ2V0TGlmdFByb2dyZXNzID0gMS4wO1xuICAgIHdvcmtzaG9wQXVkaW8ucGxheSgncm9wZV9jcmVhaycsIDEuMDUsIDAuNyk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHBhc3NlZDogdHJ1ZSxcbiAgICAgIGhlYWRsaW5lOiBgSG9pc3QgVmVyaWZpZWQhICgke3RoaXMuc3RyYW5kc306MSBNQSlgLFxuICAgICAgZGV0YWlsOiBgJHt0aGlzLnN0cmFuZHN9IHN1cHBvcnRpbmcgcm9wZSBzdHJhbmRzIG11bHRpcGxpZWQgJHt0aGlzLmVmZm9ydExic30gbGJzIG9mIHB1bGwgaW50byAke291dHB1dEZvcmNlfSBsYnMgb2YgbGlmdCBmb3JjZS5gLFxuICAgIH07XG4gIH1cblxuICByZXNldCgpOiB2b2lkIHtcbiAgICB0aGlzLnN0cmFuZHMgPSB0aGlzLmNvbmZpZy5pbml0aWFsU3RyYW5kcztcbiAgICB0aGlzLmVmZm9ydExicyA9IHRoaXMuY29uZmlnLmluaXRpYWxFZmZvcnRMYnM7XG4gICAgdGhpcy50ZXN0aW5nID0gZmFsc2U7XG4gICAgdGhpcy5saWZ0UHJvZ3Jlc3MgPSAwO1xuICAgIHRoaXMudGFyZ2V0TGlmdFByb2dyZXNzID0gMDtcbiAgICB0aGlzLnN0cmFpblRpbWVyID0gMDtcbiAgICB3b3Jrc2hvcEF1ZGlvLnBsYXkoJ3Jlc2V0X2NsYW5rJyk7XG4gICAgdGhpcy5yZWJ1aWxkU2hlYXZlcygpO1xuICAgIHRoaXMucmVkcmF3KCk7XG4gICAgdGhpcy5vblVpUmVmcmVzaD8uKCk7XG4gIH1cblxuICBkZXN0cm95KCk6IHZvaWQge1xuICAgIHRoaXMuY29udGFpbmVyLmRlc3Ryb3kodHJ1ZSk7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHJlZ2lzdGVyQXV0b1NhdmUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgQkxVRVBSSU5UUywgQ0hBTExFTkdFUyB9IGZyb20gJy4uL2RhdGEvY2hhbGxlbmdlcyc7XG5pbXBvcnQgdHlwZSB7IFNhdmVEYXRhIH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5jb25zdCBTQVZFX0tFWSA9ICd0b3JxdWVfdGFja2xlX3NhdmVfdjEnO1xuXG5leHBvcnQgY29uc3QgREVGQVVMVF9TQVZFOiBTYXZlRGF0YSA9IHtcbiAgc2NoZW1hVmVyc2lvbjogMSxcbiAgY29tcGxldGVkSWRzOiBbXSxcbiAgdW5sb2NrZWRCbHVlcHJpbnRzOiBbXSxcbiAgY3VycmVudENoYWxsZW5nZUluZGV4OiAwLFxuICBzY29yZTogMCxcbn07XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkV29ya3Nob3BTYXZlKCk6IFByb21pc2U8U2F2ZURhdGE+IHtcbiAgY29uc3QgcmF3ID0gYXdhaXQgbG9hZFN0YXRlPFBhcnRpYWw8U2F2ZURhdGE+PihTQVZFX0tFWSwgREVGQVVMVF9TQVZFKTtcbiAgY29uc3QgdmFsaWRDaGFsbGVuZ2VJZHMgPSBuZXcgU2V0KENIQUxMRU5HRVMubWFwKChjKSA9PiBjLmlkKSk7XG4gIGNvbnN0IGNvbXBsZXRlZElkcyA9IEFycmF5LmlzQXJyYXkocmF3Py5jb21wbGV0ZWRJZHMpXG4gICAgPyBBcnJheS5mcm9tKG5ldyBTZXQocmF3LmNvbXBsZXRlZElkcy5maWx0ZXIoKGlkKSA9PiB0eXBlb2YgaWQgPT09ICdzdHJpbmcnICYmIHZhbGlkQ2hhbGxlbmdlSWRzLmhhcyhpZCkpKSlcbiAgICA6IFtdO1xuXG4gIGNvbnN0IHVubG9ja2VkQmx1ZXByaW50cyA9IEJMVUVQUklOVFMuZmlsdGVyKChicCkgPT4gY29tcGxldGVkSWRzLmxlbmd0aCA+PSBicC51bmxvY2tDb3VudCkubWFwKChicCkgPT4gYnAuaWQpO1xuXG4gIGNvbnN0IGlkeCA9IE51bWJlci5pc0Zpbml0ZShyYXc/LmN1cnJlbnRDaGFsbGVuZ2VJbmRleClcbiAgICA/IE1hdGgubWF4KDAsIE1hdGgubWluKENIQUxMRU5HRVMubGVuZ3RoIC0gMSwgTWF0aC5mbG9vcihyYXcuY3VycmVudENoYWxsZW5nZUluZGV4IGFzIG51bWJlcikpKVxuICAgIDogMDtcblxuICBjb25zdCBzY29yZSA9IE51bWJlci5pc0Zpbml0ZShyYXc/LnNjb3JlKSA/IE1hdGgubWF4KDAsIE1hdGguZmxvb3IocmF3LnNjb3JlIGFzIG51bWJlcikpIDogY29tcGxldGVkSWRzLmxlbmd0aCAqIDEwMDtcblxuICByZXR1cm4ge1xuICAgIHNjaGVtYVZlcnNpb246IDEsXG4gICAgY29tcGxldGVkSWRzLFxuICAgIHVubG9ja2VkQmx1ZXByaW50cyxcbiAgICBjdXJyZW50Q2hhbGxlbmdlSW5kZXg6IGlkeCxcbiAgICBzY29yZSxcbiAgfTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVXb3Jrc2hvcFByb2dyZXNzKGRhdGE6IFNhdmVEYXRhKTogUHJvbWlzZTx2b2lkPiB7XG4gIGF3YWl0IHNhdmVTdGF0ZShTQVZFX0tFWSwgZGF0YSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBiaW5kV29ya3Nob3BBdXRvU2F2ZShnZXRTbmFwc2hvdDogKCkgPT4gU2F2ZURhdGEpOiAoKSA9PiB2b2lkIHtcbiAgcmV0dXJuIHJlZ2lzdGVyQXV0b1NhdmUoKCkgPT4gKHsgW1NBVkVfS0VZXTogZ2V0U25hcHNob3QoKSB9KSwgeyBpbnRlcnZhbE1zOiAxMjAwMCB9KTtcbn1cbiIsICJpbXBvcnQgeyBCTFVFUFJJTlRTLCBDSEFMTEVOR0VTIH0gZnJvbSAnLi4vZGF0YS9jaGFsbGVuZ2VzJztcbmltcG9ydCB7IHdvcmtzaG9wQXVkaW8gfSBmcm9tICcuLi9zeXN0ZW1zL2F1ZGlvJztcbmltcG9ydCB0eXBlIHsgQmx1ZXByaW50RGVmLCBDaGFsbGVuZ2VEZWYsIFNhdmVEYXRhLCBUZWxlbWV0cnlEYXRhIH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEh1ZENhbGxiYWNrcyB7XG4gIG9uU3RhcnRHYW1lOiAoKSA9PiB2b2lkO1xuICBvblNlbGVjdENoYWxsZW5nZTogKGluZGV4OiBudW1iZXIpID0+IHZvaWQ7XG4gIG9uVGVzdFJpZzogKCkgPT4gdm9pZDtcbiAgb25SZXNldFJpZzogKCkgPT4gdm9pZDtcbiAgb25OZXh0Q2hhbGxlbmdlOiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgSHVkQ29udHJvbGxlciB7XG4gIHByaXZhdGUgY2FsbGJhY2tzOiBIdWRDYWxsYmFja3M7XG4gIHByaXZhdGUgdG9hc3RUaW1lcjogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG5cbiAgcHJpdmF0ZSB0aXRsZU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtb3ZlcmxheScpITtcbiAgcHJpdmF0ZSBodWRSb290ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1yb290JykhO1xuICBwcml2YXRlIHN0YXJ0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0YXJ0LWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGRpc2NpcGxpbmVUYWcgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGlzY2lwbGluZS10YWcnKSE7XG4gIHByaXZhdGUgY2hhbGxlbmdlVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2hhbGxlbmdlLXRpdGxlJykhO1xuICBwcml2YXRlIGNoYWxsZW5nZUdvYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2hhbGxlbmdlLWdvYWwnKSE7XG4gIHByaXZhdGUgc2NvcmVQaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Njb3JlLXBpbGwnKSE7XG4gIHByaXZhdGUgYnBDb3VudCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdicC1jb3VudCcpITtcbiAgcHJpdmF0ZSBtdXRlQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ211dGUtYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgY2hhbGxlbmdlc0J0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaGFsbGVuZ2VzLWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJsdWVwcmludHNCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYmx1ZXByaW50cy1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByaWdDb250cm9sc0VsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JpZy1jb250cm9scycpITtcbiAgcHJpdmF0ZSB0ZXN0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Rlc3QtYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzZXRCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzZXQtYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgc3RhdHVzQmFubmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0YXR1cy1iYW5uZXInKSE7XG5cbiAgcHJpdmF0ZSBjaGFsbGVuZ2VzTW9kYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2hhbGxlbmdlcy1tb2RhbCcpITtcbiAgcHJpdmF0ZSBjaGFsbGVuZ2VHcmlkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NoYWxsZW5nZS1ncmlkJykhO1xuICBwcml2YXRlIGNsb3NlQ2hhbGxlbmdlc0J0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjbG9zZS1jaGFsbGVuZ2VzLWJ0bicpITtcblxuICBwcml2YXRlIGJsdWVwcmludHNNb2RhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdibHVlcHJpbnRzLW1vZGFsJykhO1xuICBwcml2YXRlIGJwR3JpZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdicC1ncmlkJykhO1xuICBwcml2YXRlIGNsb3NlQmx1ZXByaW50c0J0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjbG9zZS1ibHVlcHJpbnRzLWJ0bicpITtcblxuICBwcml2YXRlIGNlcnRpZmllZE1vZGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NlcnRpZmllZC1tb2RhbCcpITtcbiAgcHJpdmF0ZSBjZXJ0aWZpZWRUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjZXJ0aWZpZWQtdGl0bGUnKSE7XG4gIHByaXZhdGUgY2VydGlmaWVkU3VtbWFyeSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjZXJ0aWZpZWQtc3VtbWFyeScpITtcbiAgcHJpdmF0ZSBjZXJ0aWZpZWRCcE5vdGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2VydGlmaWVkLWJwLW5vdGUnKSE7XG4gIHByaXZhdGUgcmVwbGF5UmlnQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JlcGxheS1yaWctYnRuJykhO1xuICBwcml2YXRlIG5leHRSaWdCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbmV4dC1yaWctYnRuJykhO1xuXG4gIHByaXZhdGUgdGVsTGFiZWwxID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RlbC1sYWJlbC0xJykhO1xuICBwcml2YXRlIHRlbFZhbDEgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGVsLXZhbC0xJykhO1xuICBwcml2YXRlIHRlbExhYmVsMiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0ZWwtbGFiZWwtMicpITtcbiAgcHJpdmF0ZSB0ZWxWYWwyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RlbC12YWwtMicpITtcbiAgcHJpdmF0ZSB0ZWxMYWJlbDMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGVsLWxhYmVsLTMnKSE7XG4gIHByaXZhdGUgdGVsVmFsMyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0ZWwtdmFsLTMnKSE7XG4gIHByaXZhdGUgdGVsRm9ybXVsYSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0ZWwtZm9ybXVsYScpITtcblxuICBjb25zdHJ1Y3RvcihjYWxsYmFja3M6IEh1ZENhbGxiYWNrcykge1xuICAgIHRoaXMuY2FsbGJhY2tzID0gY2FsbGJhY2tzO1xuICAgIHRoaXMuc3RhcnRCdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMuYmluZEV2ZW50cygpO1xuICB9XG5cbiAgc2V0UmVhZHkoKTogdm9pZCB7XG4gICAgdGhpcy5zdGFydEJ0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kRXZlbnRzKCk6IHZvaWQge1xuICAgIHRoaXMuc3RhcnRCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB3b3Jrc2hvcEF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB3b3Jrc2hvcEF1ZGlvLnBsYXkoJ2dlYXJfY2x1bmsnLCAxLjEpO1xuICAgICAgdGhpcy5jYWxsYmFja3Mub25TdGFydEdhbWUoKTtcbiAgICB9KTtcblxuICAgIHRoaXMudGVzdEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHdvcmtzaG9wQXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuY2FsbGJhY2tzLm9uVGVzdFJpZygpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5yZXNldEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHdvcmtzaG9wQXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuY2FsbGJhY2tzLm9uUmVzZXRSaWcoKTtcbiAgICB9KTtcblxuICAgIHRoaXMubXV0ZUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IG11dGVkID0gd29ya3Nob3BBdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLm11dGVCdG4udGV4dENvbnRlbnQgPSBtdXRlZCA/ICdTRlggT2ZmJyA6ICdTRlggT24nO1xuICAgIH0pO1xuXG4gICAgdGhpcy5jaGFsbGVuZ2VzQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgd29ya3Nob3BBdWRpby5wbGF5KCdyYXRjaGV0X2NsaWNrJywgMS4wLCAwLjY1KTtcbiAgICAgIHRoaXMuY2hhbGxlbmdlc01vZGFsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5jbG9zZUNoYWxsZW5nZXNCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNoYWxsZW5nZXNNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYmx1ZXByaW50c0J0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHdvcmtzaG9wQXVkaW8ucGxheSgncmF0Y2hldF9jbGljaycsIDEuMCwgMC42NSk7XG4gICAgICB0aGlzLmJsdWVwcmludHNNb2RhbC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB9KTtcblxuICAgIHRoaXMuY2xvc2VCbHVlcHJpbnRzQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5ibHVlcHJpbnRzTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnJlcGxheVJpZ0J0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2VydGlmaWVkTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfSk7XG5cbiAgICB0aGlzLm5leHRSaWdCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNlcnRpZmllZE1vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5jYWxsYmFja3Mub25OZXh0Q2hhbGxlbmdlKCk7XG4gICAgfSk7XG4gIH1cblxuICBzaG93R2FtZXBsYXkoKTogdm9pZCB7XG4gICAgdGhpcy50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5odWRSb290LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIHRoaXMubXV0ZUJ0bi50ZXh0Q29udGVudCA9IHdvcmtzaG9wQXVkaW8uaXNNdXRlZCgpID8gJ1NGWCBPZmYnIDogJ1NGWCBPbic7XG4gIH1cblxuICBnZXRSaWdDb250cm9sc0NvbnRhaW5lcigpOiBIVE1MRWxlbWVudCB7XG4gICAgcmV0dXJuIHRoaXMucmlnQ29udHJvbHNFbDtcbiAgfVxuXG4gIHVwZGF0ZUNoYWxsZW5nZUhlYWRlcihjaGFsbGVuZ2U6IENoYWxsZW5nZURlZiwgc2F2ZTogU2F2ZURhdGEpOiB2b2lkIHtcbiAgICBjb25zdCBkaXNjTmFtZXM6IFJlY29yZDxDaGFsbGVuZ2VEZWZbJ2Rpc2NpcGxpbmUnXSwgc3RyaW5nPiA9IHtcbiAgICAgIHB1bGxleTogJ1BVTExFWVMnLFxuICAgICAgbGV2ZXI6ICdMRVZFUlMnLFxuICAgICAgZ2VhcnM6ICdHRUFSIFRSQUlOJyxcbiAgICAgIGh5ZHJhdWxpYzogJ0hZRFJBVUxJQ1MnLFxuICAgIH07XG4gICAgdGhpcy5kaXNjaXBsaW5lVGFnLnRleHRDb250ZW50ID0gZGlzY05hbWVzW2NoYWxsZW5nZS5kaXNjaXBsaW5lXTtcbiAgICB0aGlzLmNoYWxsZW5nZVRpdGxlLnRleHRDb250ZW50ID0gY2hhbGxlbmdlLnRpdGxlO1xuICAgIHRoaXMuY2hhbGxlbmdlR29hbC50ZXh0Q29udGVudCA9IGNoYWxsZW5nZS5nb2FsU3VtbWFyeTtcbiAgICB0aGlzLnVwZGF0ZVByb2dyZXNzQ291bnRlcnMoc2F2ZSwgY2hhbGxlbmdlLmluZGV4KTtcbiAgfVxuXG4gIHVwZGF0ZVByb2dyZXNzQ291bnRlcnMoc2F2ZTogU2F2ZURhdGEsIGN1cnJlbnRJbmRleDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5zY29yZVBpbGwudGV4dENvbnRlbnQgPSBgUklHUyAke3NhdmUuY29tcGxldGVkSWRzLmxlbmd0aH0vJHtDSEFMTEVOR0VTLmxlbmd0aH1gO1xuICAgIHRoaXMuYnBDb3VudC50ZXh0Q29udGVudCA9IGAoJHtzYXZlLnVubG9ja2VkQmx1ZXByaW50cy5sZW5ndGh9LyR7QkxVRVBSSU5UUy5sZW5ndGh9KWA7XG4gICAgdGhpcy5yZW5kZXJDaGFsbGVuZ2VNb2RhbChzYXZlLCBjdXJyZW50SW5kZXgpO1xuICAgIHRoaXMucmVuZGVyQmx1ZXByaW50TW9kYWwoc2F2ZSk7XG4gIH1cblxuICB1cGRhdGVUZWxlbWV0cnkodGVsOiBUZWxlbWV0cnlEYXRhKTogdm9pZCB7XG4gICAgdGhpcy50ZWxMYWJlbDEudGV4dENvbnRlbnQgPSB0ZWwubGFiZWwxO1xuICAgIHRoaXMudGVsVmFsMS50ZXh0Q29udGVudCA9IHRlbC52YWwxO1xuICAgIHRoaXMudGVsVmFsMS5jbGFzc05hbWUgPSBgdGVsZW1ldHJ5LXZhbCAke3RlbC50b25lMSA9PT0gJ2dvb2QnID8gJ2dvb2QnIDogdGVsLnRvbmUxID09PSAnd2FybicgPyAnd2FybicgOiAnJ31gO1xuXG4gICAgdGhpcy50ZWxMYWJlbDIudGV4dENvbnRlbnQgPSB0ZWwubGFiZWwyO1xuICAgIHRoaXMudGVsVmFsMi50ZXh0Q29udGVudCA9IHRlbC52YWwyO1xuICAgIHRoaXMudGVsVmFsMi5jbGFzc05hbWUgPSBgdGVsZW1ldHJ5LXZhbCAke3RlbC50b25lMiA9PT0gJ2dvb2QnID8gJ2dvb2QnIDogdGVsLnRvbmUyID09PSAnd2FybicgPyAnd2FybicgOiAnJ31gO1xuXG4gICAgdGhpcy50ZWxMYWJlbDMudGV4dENvbnRlbnQgPSB0ZWwubGFiZWwzO1xuICAgIHRoaXMudGVsVmFsMy50ZXh0Q29udGVudCA9IHRlbC52YWwzO1xuICAgIHRoaXMudGVsVmFsMy5jbGFzc05hbWUgPSBgdGVsZW1ldHJ5LXZhbCAke3RlbC50b25lMyA9PT0gJ2dvb2QnID8gJ2dvb2QnIDogdGVsLnRvbmUzID09PSAnd2FybicgPyAnd2FybicgOiAnJ31gO1xuXG4gICAgdGhpcy50ZWxGb3JtdWxhLnRleHRDb250ZW50ID0gdGVsLmZvcm11bGE7XG4gIH1cblxuICBzaG93VG9hc3QobWVzc2FnZTogc3RyaW5nLCB0b25lOiAnaW5mbycgfCAnZXJyb3InIHwgJ3N1Y2Nlc3MnID0gJ2luZm8nLCBkdXJhdGlvbk1zID0gMzQwMCk6IHZvaWQge1xuICAgIHRoaXMuc3RhdHVzQmFubmVyLnRleHRDb250ZW50ID0gbWVzc2FnZTtcbiAgICB0aGlzLnN0YXR1c0Jhbm5lci5jbGFzc05hbWUgPSB0b25lO1xuICAgIHRoaXMuc3RhdHVzQmFubmVyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIGlmICh0aGlzLnRvYXN0VGltZXIgIT09IG51bGwpIHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy50b2FzdFRpbWVyKTtcbiAgICB9XG4gICAgdGhpcy50b2FzdFRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdGhpcy5zdGF0dXNCYW5uZXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnRvYXN0VGltZXIgPSBudWxsO1xuICAgIH0sIGR1cmF0aW9uTXMpO1xuICB9XG5cbiAgc2hvd0NlcnRpZmllZE1vZGFsKGhlYWRsaW5lOiBzdHJpbmcsIGRldGFpbDogc3RyaW5nLCBuZXdseVVubG9ja2VkQnA6IEJsdWVwcmludERlZiB8IG51bGwsIGhhc05leHQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmNlcnRpZmllZFRpdGxlLnRleHRDb250ZW50ID0gaGVhZGxpbmU7XG4gICAgdGhpcy5jZXJ0aWZpZWRTdW1tYXJ5LnRleHRDb250ZW50ID0gZGV0YWlsO1xuICAgIGlmIChuZXdseVVubG9ja2VkQnApIHtcbiAgICAgIHRoaXMuY2VydGlmaWVkQnBOb3RlLnRleHRDb250ZW50ID0gYE5FVyBWSU5UQUdFIEJMVUVQUklOVCBVTkxPQ0tFRDogJHtuZXdseVVubG9ja2VkQnAudGl0bGV9ICgke25ld2x5VW5sb2NrZWRCcC55ZWFyfSkhYDtcbiAgICAgIHRoaXMuY2VydGlmaWVkQnBOb3RlLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmNlcnRpZmllZEJwTm90ZS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9XG4gICAgdGhpcy5uZXh0UmlnQnRuLnRleHRDb250ZW50ID0gaGFzTmV4dCA/ICdOZXh0IENoYWxsZW5nZScgOiAnQWxsIDEyIFJpZ3MgQ2VydGlmaWVkISc7XG4gICAgdGhpcy5jZXJ0aWZpZWRNb2RhbC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyQ2hhbGxlbmdlTW9kYWwoc2F2ZTogU2F2ZURhdGEsIGN1cnJlbnRJbmRleDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5jaGFsbGVuZ2VHcmlkLmlubmVySFRNTCA9ICcnO1xuICAgIGNvbnN0IGRvbmVTZXQgPSBuZXcgU2V0KHNhdmUuY29tcGxldGVkSWRzKTtcblxuICAgIGZvciAoY29uc3QgY2ggb2YgQ0hBTExFTkdFUykge1xuICAgICAgY29uc3QgZG9uZSA9IGRvbmVTZXQuaGFzKGNoLmlkKTtcbiAgICAgIGNvbnN0IGNhcmQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGNhcmQudHlwZSA9ICdidXR0b24nO1xuICAgICAgY2FyZC5jbGFzc05hbWUgPSBgY2hhbGxlbmdlLWNhcmQgJHtkb25lID8gJ2RvbmUnIDogJyd9ICR7Y2guaW5kZXggPT09IGN1cnJlbnRJbmRleCA/ICdjdXJyZW50JyA6ICcnfWA7XG4gICAgICBjYXJkLmlubmVySFRNTCA9IGBcbiAgICAgICAgPGRpdiBzdHlsZT1cImRpc3BsYXk6ZmxleDsganVzdGlmeS1jb250ZW50OnNwYWNlLWJldHdlZW47IGFsaWduLWl0ZW1zOmNlbnRlcjsgZ2FwOjZweDtcIj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImRpc2NpcGxpbmUtdGFnXCI+JHtjaC5kaXNjaXBsaW5lLnRvVXBwZXJDYXNlKCl9PC9zcGFuPlxuICAgICAgICAgIDxzcGFuIHN0eWxlPVwiZm9udC1mYW1pbHk6dmFyKC0tZm9udC1tb25vKTsgZm9udC1zaXplOjExcHg7IGNvbG9yOiR7ZG9uZSA/ICd2YXIoLS1lbWVyYWxkKScgOiAndmFyKC0tdGV4dC1tdXRlZCknfTtcIj5cbiAgICAgICAgICAgICR7ZG9uZSA/ICdDRVJUSUZJRUQnIDogJ09QRU4nfVxuICAgICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgc3R5bGU9XCJmb250LXdlaWdodDo3MDA7IGZvbnQtc2l6ZToxNHB4OyBjb2xvcjojZmZmO1wiPiR7Y2gudGl0bGV9PC9kaXY+XG4gICAgICAgIDxkaXYgc3R5bGU9XCJmb250LXNpemU6MTJweDsgY29sb3I6I2I2Y2RlMzsgbGluZS1oZWlnaHQ6MS4zO1wiPiR7Y2guZ29hbFN1bW1hcnl9PC9kaXY+XG4gICAgICBgO1xuICAgICAgY2FyZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5jaGFsbGVuZ2VzTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICAgIHdvcmtzaG9wQXVkaW8ucGxheSgnZ2Vhcl9jbHVuaycsIDEuMDUsIDAuNyk7XG4gICAgICAgIHRoaXMuY2FsbGJhY2tzLm9uU2VsZWN0Q2hhbGxlbmdlKGNoLmluZGV4KTtcbiAgICAgIH0pO1xuICAgICAgdGhpcy5jaGFsbGVuZ2VHcmlkLmFwcGVuZENoaWxkKGNhcmQpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyQmx1ZXByaW50TW9kYWwoc2F2ZTogU2F2ZURhdGEpOiB2b2lkIHtcbiAgICB0aGlzLmJwR3JpZC5pbm5lckhUTUwgPSAnJztcbiAgICBjb25zdCB1bmxvY2tlZFNldCA9IG5ldyBTZXQoc2F2ZS51bmxvY2tlZEJsdWVwcmludHMpO1xuXG4gICAgZm9yIChjb25zdCBicCBvZiBCTFVFUFJJTlRTKSB7XG4gICAgICBjb25zdCB1bmxvY2tlZCA9IHVubG9ja2VkU2V0LmhhcyhicC5pZCk7XG4gICAgICBjb25zdCBjYXJkID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBjYXJkLmNsYXNzTmFtZSA9IGBicC1jYXJkICR7dW5sb2NrZWQgPyAnJyA6ICdsb2NrZWQnfWA7XG4gICAgICBjYXJkLmlubmVySFRNTCA9IGBcbiAgICAgICAgPGRpdiBzdHlsZT1cImRpc3BsYXk6ZmxleDsganVzdGlmeS1jb250ZW50OnNwYWNlLWJldHdlZW47IGFsaWduLWl0ZW1zOmNlbnRlcjsgZ2FwOjhweDtcIj5cbiAgICAgICAgICA8c3Ryb25nIHN0eWxlPVwiY29sb3I6JHt1bmxvY2tlZCA/ICcjZTBmMmZlJyA6ICcjOTRhM2I4J307IGZvbnQtc2l6ZToxNXB4O1wiPiR7YnAudGl0bGV9PC9zdHJvbmc+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJkaXNjaXBsaW5lLXRhZ1wiPiR7dW5sb2NrZWQgPyBicC55ZWFyIDogYExPQ0tFRCAoJHtzYXZlLmNvbXBsZXRlZElkcy5sZW5ndGh9LyR7YnAudW5sb2NrQ291bnR9KWB9PC9zcGFuPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJwLXNjaGVtYXRpY1wiPiR7dGhpcy5nZXRTY2hlbWF0aWNTdmcoYnAuZGlzY2lwbGluZSwgdW5sb2NrZWQpfTwvZGl2PlxuICAgICAgICA8ZGl2IHN0eWxlPVwiZm9udC1mYW1pbHk6dmFyKC0tZm9udC1tb25vKTsgZm9udC1zaXplOjExLjVweDsgY29sb3I6IzdkZDNmYztcIj4ke3VubG9ja2VkID8gYnAuZm9ybXVsYSA6ICdDb21wbGV0ZSBtb3JlIHdvcmtzaG9wIHJpZ3MgdG8gdW5sb2NrIHNjaGVtYXRpYy4nfTwvZGl2PlxuICAgICAgICA8ZGl2IHN0eWxlPVwiZm9udC1zaXplOjEyLjVweDsgY29sb3I6I2NiZDVlMTsgbGluZS1oZWlnaHQ6MS4zNTtcIj4ke3VubG9ja2VkID8gYnAuZGVzY3JpcHRpb24gOiBgUmVxdWlyZXMgJHticC51bmxvY2tDb3VudH0gY2VydGlmaWVkIHJpZ3MuYH08L2Rpdj5cbiAgICAgIGA7XG4gICAgICB0aGlzLmJwR3JpZC5hcHBlbmRDaGlsZChjYXJkKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGdldFNjaGVtYXRpY1N2ZyhkaXNjaXBsaW5lOiBCbHVlcHJpbnREZWZbJ2Rpc2NpcGxpbmUnXSwgdW5sb2NrZWQ6IGJvb2xlYW4pOiBzdHJpbmcge1xuICAgIGNvbnN0IHN0cm9rZSA9IHVubG9ja2VkID8gJyM3ZGQzZmMnIDogJyM2NDc0OGInO1xuICAgIGlmIChkaXNjaXBsaW5lID09PSAncHVsbGV5Jykge1xuICAgICAgcmV0dXJuIGA8c3ZnIHdpZHRoPVwiMTgwXCIgaGVpZ2h0PVwiNzZcIiB2aWV3Qm94PVwiMCAwIDE4MCA3NlwiIGZpbGw9XCJub25lXCIgc3Ryb2tlPVwiJHtzdHJva2V9XCIgc3Ryb2tlLXdpZHRoPVwiMlwiPlxuICAgICAgICA8bGluZSB4MT1cIjIwXCIgeTE9XCIxMFwiIHgyPVwiMTYwXCIgeTI9XCIxMFwiIC8+XG4gICAgICAgIDxjaXJjbGUgY3g9XCI3MFwiIGN5PVwiMjRcIiByPVwiMTBcIiAvPjxjaXJjbGUgY3g9XCIxMDBcIiBjeT1cIjI0XCIgcj1cIjEwXCIgLz5cbiAgICAgICAgPGNpcmNsZSBjeD1cIjg1XCIgY3k9XCI1MlwiIHI9XCIxMFwiIC8+XG4gICAgICAgIDxsaW5lIHgxPVwiNjBcIiB5MT1cIjI0XCIgeDI9XCI3NVwiIHkyPVwiNTJcIiAvPjxsaW5lIHgxPVwiODBcIiB5MT1cIjI0XCIgeDI9XCI5NVwiIHkyPVwiNTJcIiAvPlxuICAgICAgICA8bGluZSB4MT1cIjExMFwiIHkxPVwiMjRcIiB4Mj1cIjEzMlwiIHkyPVwiNjZcIiBzdHJva2UtZGFzaGFycmF5PVwiNCAyXCIgLz5cbiAgICAgICAgPHJlY3QgeD1cIjcwXCIgeT1cIjYyXCIgd2lkdGg9XCIzMFwiIGhlaWdodD1cIjEwXCIgLz5cbiAgICAgIDwvc3ZnPmA7XG4gICAgfVxuICAgIGlmIChkaXNjaXBsaW5lID09PSAnbGV2ZXInKSB7XG4gICAgICByZXR1cm4gYDxzdmcgd2lkdGg9XCIxODBcIiBoZWlnaHQ9XCI3NlwiIHZpZXdCb3g9XCIwIDAgMTgwIDc2XCIgZmlsbD1cIm5vbmVcIiBzdHJva2U9XCIke3N0cm9rZX1cIiBzdHJva2Utd2lkdGg9XCIyXCI+XG4gICAgICAgIDxwb2x5Z29uIHBvaW50cz1cIjYyLDY2IDc0LDQ0IDg2LDY2XCIgLz5cbiAgICAgICAgPGxpbmUgeDE9XCIyMlwiIHkxPVwiNDRcIiB4Mj1cIjE2MlwiIHkyPVwiMzJcIiBzdHJva2Utd2lkdGg9XCIzXCIgLz5cbiAgICAgICAgPHJlY3QgeD1cIjI0XCIgeT1cIjI4XCIgd2lkdGg9XCIyMlwiIGhlaWdodD1cIjE0XCIgLz5cbiAgICAgICAgPGxpbmUgeDE9XCIxNDZcIiB5MT1cIjM0XCIgeDI9XCIxNDZcIiB5Mj1cIjYyXCIgc3Ryb2tlLWRhc2hhcnJheT1cIjQgMlwiIC8+XG4gICAgICA8L3N2Zz5gO1xuICAgIH1cbiAgICBpZiAoZGlzY2lwbGluZSA9PT0gJ2dlYXJzJykge1xuICAgICAgcmV0dXJuIGA8c3ZnIHdpZHRoPVwiMTgwXCIgaGVpZ2h0PVwiNzZcIiB2aWV3Qm94PVwiMCAwIDE4MCA3NlwiIGZpbGw9XCJub25lXCIgc3Ryb2tlPVwiJHtzdHJva2V9XCIgc3Ryb2tlLXdpZHRoPVwiMlwiPlxuICAgICAgICA8Y2lyY2xlIGN4PVwiNDhcIiBjeT1cIjM4XCIgcj1cIjIyXCIgLz48Y2lyY2xlIGN4PVwiNDhcIiBjeT1cIjM4XCIgcj1cIjZcIiAvPlxuICAgICAgICA8Y2lyY2xlIGN4PVwiOTBcIiBjeT1cIjM4XCIgcj1cIjE4XCIgLz48Y2lyY2xlIGN4PVwiOTBcIiBjeT1cIjM4XCIgcj1cIjVcIiAvPlxuICAgICAgICA8Y2lyY2xlIGN4PVwiMTI2XCIgY3k9XCIzOFwiIHI9XCIxNFwiIC8+PGNpcmNsZSBjeD1cIjEyNlwiIGN5PVwiMzhcIiByPVwiNFwiIC8+XG4gICAgICA8L3N2Zz5gO1xuICAgIH1cbiAgICByZXR1cm4gYDxzdmcgd2lkdGg9XCIxODBcIiBoZWlnaHQ9XCI3NlwiIHZpZXdCb3g9XCIwIDAgMTgwIDc2XCIgZmlsbD1cIm5vbmVcIiBzdHJva2U9XCIke3N0cm9rZX1cIiBzdHJva2Utd2lkdGg9XCIyXCI+XG4gICAgICA8cGF0aCBkPVwiTTM2IDE2IFY2NCBIMTQ0IFYxNlwiIC8+XG4gICAgICA8cGF0aCBkPVwiTTU2IDE2IFY0OCBIMTA4IFYxNlwiIC8+XG4gICAgICA8bGluZSB4MT1cIjM2XCIgeTE9XCIzMlwiIHgyPVwiNTZcIiB5Mj1cIjMyXCIgc3Ryb2tlLXdpZHRoPVwiM1wiIC8+XG4gICAgICA8bGluZSB4MT1cIjEwOFwiIHkxPVwiMjZcIiB4Mj1cIjE0NFwiIHkyPVwiMjZcIiBzdHJva2Utd2lkdGg9XCIzXCIgLz5cbiAgICAgIDxjaXJjbGUgY3g9XCI4MlwiIGN5PVwiMjRcIiByPVwiMTFcIiAvPjxsaW5lIHgxPVwiODJcIiB5MT1cIjI0XCIgeDI9XCI4OVwiIHkyPVwiMThcIiAvPlxuICAgIDwvc3ZnPmA7XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBLGFBQU8sVUFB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TUFDdEI7QUFBQSxNQUNBLFNBQVM7QUFDUCxjQUFNLFVBQVUsS0FBSztBQUFBLE1BQ3ZCO0FBQUEsTUFDQSxnQkFBZ0IsT0FBZTtBQUM3QixZQUFJLGdCQUFnQixTQUFTO0FBQzNCLHdCQUFjO0FBQ2QsY0FBSSxhQUFhO0FBQUEsUUFDbkI7QUFDQSx3QkFBZ0IsS0FBSztBQUFBLE1BQ3ZCO0FBQUEsTUFDQSxVQUFVO0FBQ1IsbUJBQVc7QUFBQSxNQUNiO0FBQUEsTUFDQSxXQUFXO0FBQ1QsY0FBTSxlQUFlO0FBQ3JCLHdCQUFnQjtBQUFBLE1BQ2xCO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFFQSxPQUFLLFVBQVU7IiwKICAibmFtZXMiOiBbImltcG9ydF9waGFzZXIiLCAiaW1wb3J0X3BoYXNlciIsICJQaGFzZXIiLCAiaW1wb3J0X3BoYXNlciIsICJQaGFzZXIiLCAiaW1wb3J0X3BoYXNlciIsICJQaGFzZXIiLCAiaW1wb3J0X3BoYXNlciIsICJQaGFzZXIiLCAiUGhhc2VyIiwgIlBoYXNlciJdCn0K
