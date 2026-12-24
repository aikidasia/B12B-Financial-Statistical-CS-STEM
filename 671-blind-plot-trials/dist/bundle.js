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

  // ../tmp/pf-build-phaser-shim-dcZQsr/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-dcZQsr/phaser-global-shim.cjs"(exports, module) {
      module.exports = globalThis.Phaser;
    }
  });

  // src/main.ts
  var import_phaser2 = __toESM(require_phaser_global_shim());

  // src/scenes/GreenhouseScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // src/levels.ts
  var MUTANT_PLANT_NAMES = [
    "Lumina Lotus",
    "Prism Melon",
    "Starlight Fern",
    "Aether Berry",
    "Chroma Orchid",
    "Nova Kale",
    "Solaris Fig",
    "Crystal Clove",
    "Aurora Mint",
    "Nebula Plum",
    "Veloce Vine",
    "Radiant Sage"
  ];
  var LEVELS = [
    {
      index: 0,
      shortTitle: "Trial 1/4",
      title: "Observational vs. Randomized",
      conceptTag: "Confounding Sunlight",
      rows: 2,
      cols: 4,
      hasDiagnoseStep: true,
      naiveClaim: 'Observational Report: "Bio-Fertilizer boosted yield by +68%!"',
      diagnosePrompt: "Inspect the greenhouse plots. Why can we NOT prove causation from this observational setup?",
      choices: [
        {
          id: "sun_confound",
          text: "Sunlight confounds treatment \u2014 all Bio-Fertilizer plots are in Full Sun while Control plots are in Shade.",
          correct: true,
          feedback: "Spot on! Sunlight boosts yield on its own, so we cannot separate fertilizer from sun exposure."
        },
        {
          id: "soil_bad",
          text: "The loam soil is too dry for plants to grow at all.",
          correct: false,
          feedback: "Look at the soil badges: every plot has identical Rich Loam. Check the sunlight rows!"
        },
        {
          id: "too_many",
          text: "Eight plots are too many for a scientific experiment.",
          correct: false,
          feedback: "More replicates actually improve statistical power! Compare where Treatment vs. Control were placed."
        }
      ],
      requiresPlacebo: false,
      requiresBlinding: false,
      requiresBlocking: false,
      minReplicatesPerGroup: 3,
      hasFrost: false,
      trialDuration: 5.5,
      frostWaves: [],
      setupHint: "Randomize (or balance) Bio-Fertilizer & Control across Sunny and Shaded rows, then Run Trial.",
      plotLayout: [
        { row: 0, col: 0, sunlight: "sunny", soil: "loam", initialAssignment: "bio" },
        { row: 0, col: 1, sunlight: "sunny", soil: "loam", initialAssignment: "bio" },
        { row: 0, col: 2, sunlight: "sunny", soil: "loam", initialAssignment: "bio" },
        { row: 0, col: 3, sunlight: "sunny", soil: "loam", initialAssignment: "bio" },
        { row: 1, col: 0, sunlight: "shaded", soil: "loam", initialAssignment: "control" },
        { row: 1, col: 1, sunlight: "shaded", soil: "loam", initialAssignment: "control" },
        { row: 1, col: 2, sunlight: "shaded", soil: "loam", initialAssignment: "control" },
        { row: 1, col: 3, sunlight: "shaded", soil: "loam", initialAssignment: "control" }
      ]
    },
    {
      index: 1,
      shortTitle: "Trial 2/4",
      title: "Placebo & Double-Blinding",
      conceptTag: "Observer & Care Bias",
      rows: 2,
      cols: 4,
      hasDiagnoseStep: true,
      naiveClaim: 'Unblinded Lab Note: "Caretakers eagerly misted labeled Bio-Fertilizer plots extra!"',
      diagnosePrompt: "Sunlight and soil are uniform now. What hidden bias still threatens causal validity?",
      choices: [
        {
          id: "unblinded_bias",
          text: "No Placebo & Unblinded \u2014 caretakers give extra care to plots labeled Bio-Fertilizer.",
          correct: true,
          feedback: "Exactly! Add an inert Placebo Mist control and enable Double-Blind coding so every plot gets identical care."
        },
        {
          id: "shade_issue",
          text: "Half the greenhouse is stuck in deep shade.",
          correct: false,
          feedback: "All 8 plots are Sunny Rich Loam here. Notice the bold Bio-Fertilizer labels visible to caretakers!"
        },
        {
          id: "need_frost",
          text: "Plants need cold frost to absorb nutrients.",
          correct: false,
          feedback: "Frost damages petals! Think about how knowing the treatment label changes caretaker behavior."
        }
      ],
      requiresPlacebo: true,
      requiresBlinding: true,
      requiresBlocking: false,
      minReplicatesPerGroup: 3,
      hasFrost: false,
      trialDuration: 5.5,
      frostWaves: [],
      setupHint: "Assign Bio-Fertilizer & Placebo Mist, enable Double-Blind Coding, Randomize, then Run Trial.",
      plotLayout: [
        { row: 0, col: 0, sunlight: "sunny", soil: "loam", initialAssignment: "bio" },
        { row: 0, col: 1, sunlight: "sunny", soil: "loam", initialAssignment: "control" },
        { row: 0, col: 2, sunlight: "sunny", soil: "loam", initialAssignment: "bio" },
        { row: 0, col: 3, sunlight: "sunny", soil: "loam", initialAssignment: "control" },
        { row: 1, col: 0, sunlight: "sunny", soil: "loam", initialAssignment: "control" },
        { row: 1, col: 1, sunlight: "sunny", soil: "loam", initialAssignment: "bio" },
        { row: 1, col: 2, sunlight: "sunny", soil: "loam", initialAssignment: "control" },
        { row: 1, col: 3, sunlight: "sunny", soil: "loam", initialAssignment: "bio" }
      ]
    },
    {
      index: 2,
      shortTitle: "Trial 3/4",
      title: "Blocking & Replication",
      conceptTag: "Randomized Block Design",
      rows: 3,
      cols: 4,
      hasDiagnoseStep: true,
      naiveClaim: 'Mixed Field Data: "Yield noise is huge across Sunny Loam, Sunny Sand, and Shaded Sand!"',
      diagnosePrompt: "Three distinct Sunlight + Soil habitats exist. How should we structure this 12-plot trial?",
      choices: [
        {
          id: "block_design",
          text: "Group matching Sunlight + Soil plots into homogeneous Blocks (A, B, C), then randomize replicates inside each block.",
          correct: true,
          feedback: "Brilliant! Blocking removes habitat variance, and 2+ replicates per group inside each block confirm causation."
        },
        {
          id: "single_plot",
          text: "Test only 1 Bio-Fertilizer plot and 1 Placebo plot to keep it simple.",
          correct: false,
          feedback: "Without replication, random chance or a single bad plot can skew the whole result."
        },
        {
          id: "mix_blocks",
          text: "Put all Sandy plots in Placebo and all Loam plots in Bio-Fertilizer.",
          correct: false,
          feedback: "That would confound soil fertility with the bio-fertilizer!"
        }
      ],
      requiresPlacebo: true,
      requiresBlinding: true,
      requiresBlocking: true,
      minReplicatesPerGroup: 2,
      hasFrost: false,
      trialDuration: 6,
      frostWaves: [],
      setupHint: "Assign matching rows to Blocks A, B & C, enable Double-Blind, Randomize Within Blocks, then Run Trial.",
      plotLayout: [
        // Row 0: Sunny + Rich Loam
        { row: 0, col: 0, sunlight: "sunny", soil: "loam", initialAssignment: "none" },
        { row: 0, col: 1, sunlight: "sunny", soil: "loam", initialAssignment: "none" },
        { row: 0, col: 2, sunlight: "sunny", soil: "loam", initialAssignment: "none" },
        { row: 0, col: 3, sunlight: "sunny", soil: "loam", initialAssignment: "none" },
        // Row 1: Sunny + Sandy
        { row: 1, col: 0, sunlight: "sunny", soil: "sandy", initialAssignment: "none" },
        { row: 1, col: 1, sunlight: "sunny", soil: "sandy", initialAssignment: "none" },
        { row: 1, col: 2, sunlight: "sunny", soil: "sandy", initialAssignment: "none" },
        { row: 1, col: 3, sunlight: "sunny", soil: "sandy", initialAssignment: "none" },
        // Row 2: Shaded + Sandy
        { row: 2, col: 0, sunlight: "shaded", soil: "sandy", initialAssignment: "none" },
        { row: 2, col: 1, sunlight: "shaded", soil: "sandy", initialAssignment: "none" },
        { row: 2, col: 2, sunlight: "shaded", soil: "sandy", initialAssignment: "none" },
        { row: 2, col: 3, sunlight: "shaded", soil: "sandy", initialAssignment: "none" }
      ]
    },
    {
      index: 3,
      shortTitle: "Trial 4/4",
      title: "Frost Waves & Final Trial",
      conceptTag: "Live Thermal Defense",
      rows: 3,
      cols: 4,
      hasDiagnoseStep: false,
      naiveClaim: "",
      diagnosePrompt: "",
      choices: [],
      requiresPlacebo: true,
      requiresBlinding: true,
      requiresBlocking: true,
      minReplicatesPerGroup: 2,
      hasFrost: true,
      trialDuration: 14,
      frostWaves: [
        { startTime: 2.2, duration: 3.4, targetRow: 0 },
        { startTime: 6.2, duration: 3.4, targetRow: 2 },
        { startTime: 9.8, duration: 3.4, targetRow: 1 }
      ],
      setupHint: "Configure Blocks A/B/C, Double-Blind Placebo & Randomize \u2014 then tap Row Heaters during Frost Waves!",
      plotLayout: [
        { row: 0, col: 0, sunlight: "sunny", soil: "loam", initialAssignment: "none" },
        { row: 0, col: 1, sunlight: "sunny", soil: "loam", initialAssignment: "none" },
        { row: 0, col: 2, sunlight: "sunny", soil: "loam", initialAssignment: "none" },
        { row: 0, col: 3, sunlight: "sunny", soil: "loam", initialAssignment: "none" },
        { row: 1, col: 0, sunlight: "sunny", soil: "sandy", initialAssignment: "none" },
        { row: 1, col: 1, sunlight: "sunny", soil: "sandy", initialAssignment: "none" },
        { row: 1, col: 2, sunlight: "sunny", soil: "sandy", initialAssignment: "none" },
        { row: 1, col: 3, sunlight: "sunny", soil: "sandy", initialAssignment: "none" },
        { row: 2, col: 0, sunlight: "shaded", soil: "sandy", initialAssignment: "none" },
        { row: 2, col: 1, sunlight: "shaded", soil: "sandy", initialAssignment: "none" },
        { row: 2, col: 2, sunlight: "shaded", soil: "sandy", initialAssignment: "none" },
        { row: 2, col: 3, sunlight: "shaded", soil: "sandy", initialAssignment: "none" }
      ]
    }
  ];
  function createInitialPlots(level) {
    return level.plotLayout.map((p, idx) => ({
      id: idx,
      row: p.row,
      col: p.col,
      sunlight: p.sunlight,
      soil: p.soil,
      assignment: p.initialAssignment,
      block: "none",
      blindCode: `P-${String.fromCharCode(65 + p.row)}${p.col + 1}`,
      growth: level.hasDiagnoseStep && p.initialAssignment !== "none" ? 0.72 : 0.08,
      yieldKg: 0,
      frozen: false,
      frostExposure: 0,
      harvested: false,
      mutantName: MUTANT_PLANT_NAMES[idx % MUTANT_PLANT_NAMES.length]
    }));
  }
  function evaluateSetupChecks(level, plots, blindEnabled) {
    const bioPlots = plots.filter((p) => p.assignment === "bio");
    const ctrlType = level.requiresPlacebo ? "placebo" : "control";
    const ctrlPlots = plots.filter((p) => p.assignment === ctrlType || !level.requiresPlacebo && p.assignment === "placebo");
    const placeboUsed = !level.requiresPlacebo || plots.filter((p) => p.assignment === "placebo").length >= level.minReplicatesPerGroup;
    const blinded = !level.requiresBlinding || blindEnabled;
    let blocksHomogeneous = true;
    if (level.requiresBlocking) {
      const usedBlocks = ["A", "B", "C"];
      const allAssignedToBlock = plots.every((p) => p.block !== "none");
      if (!allAssignedToBlock) {
        blocksHomogeneous = false;
      } else {
        for (const b of usedBlocks) {
          const bp = plots.filter((p) => p.block === b);
          if (bp.length < 2) {
            blocksHomogeneous = false;
            break;
          }
          const refSun = bp[0].sunlight;
          const refSoil = bp[0].soil;
          if (!bp.every((p) => p.sunlight === refSun && p.soil === refSoil)) {
            blocksHomogeneous = false;
            break;
          }
        }
      }
    }
    let randomizedOrBalanced = bioPlots.length >= level.minReplicatesPerGroup && ctrlPlots.length >= level.minReplicatesPerGroup;
    if (randomizedOrBalanced) {
      const strata = /* @__PURE__ */ new Map();
      for (const p of plots) {
        const key = `${p.sunlight}|${p.soil}`;
        const list = strata.get(key) ?? [];
        list.push(p);
        strata.set(key, list);
      }
      for (const group of strata.values()) {
        const bCount = group.filter((p) => p.assignment === "bio").length;
        const cCount = group.filter((p) => p.assignment === ctrlType || !level.requiresPlacebo && p.assignment === "placebo").length;
        if (bCount === 0 || cCount === 0) {
          randomizedOrBalanced = false;
          break;
        }
        if (Math.abs(bCount - cCount) > 1) {
          randomizedOrBalanced = false;
          break;
        }
      }
    }
    let replicated = bioPlots.length >= level.minReplicatesPerGroup && ctrlPlots.length >= level.minReplicatesPerGroup;
    if (level.requiresBlocking && blocksHomogeneous) {
      for (const b of ["A", "B", "C"]) {
        const bp = plots.filter((p) => p.block === b);
        const bBio = bp.filter((p) => p.assignment === "bio").length;
        const bCtrl = bp.filter((p) => p.assignment === "placebo").length;
        if (bBio < 2 || bCtrl < 2) {
          replicated = false;
          break;
        }
      }
    }
    const frozenCount = plots.filter((p) => p.frozen).length;
    const frostSurvived = !level.hasFrost || frozenCount <= 2;
    return {
      randomizedOrBalanced,
      placeboUsed,
      blinded,
      blocksHomogeneous,
      replicated,
      frostSurvived
    };
  }
  function simulateTrialResult(level, plots, blindEnabled) {
    const checks = evaluateSetupChecks(level, plots, blindEnabled);
    const frozenCount = plots.filter((p) => p.frozen).length;
    for (const p of plots) {
      const sunBonus = p.sunlight === "sunny" ? 4.2 : 0;
      const soilBonus = p.soil === "loam" ? 2.6 : 0;
      const bioTrueEffect = p.assignment === "bio" ? 3.8 : 0;
      const unblindBias = !blindEnabled && p.assignment === "bio" ? 1.4 : 0;
      const microNoise = ((p.id * 37 + 11) % 7 - 3) * 0.16;
      let rawYield = 6.2 + sunBonus + soilBonus + bioTrueEffect + unblindBias + microNoise;
      if (p.frozen) {
        rawYield *= 0.28;
      }
      p.yieldKg = Math.max(1.2, Number(rawYield.toFixed(1)));
    }
    const bioPlots = plots.filter((p) => p.assignment === "bio");
    const ctrlPlots = plots.filter((p) => p.assignment === "placebo" || p.assignment === "control");
    const bioMean = bioPlots.length ? Number((bioPlots.reduce((s, p) => s + p.yieldKg, 0) / bioPlots.length).toFixed(1)) : 0;
    const controlMean = ctrlPlots.length ? Number((ctrlPlots.reduce((s, p) => s + p.yieldKg, 0) / ctrlPlots.length).toFixed(1)) : 0;
    const diffKg = Number((bioMean - controlMean).toFixed(1));
    const valid = checks.randomizedOrBalanced && checks.placeboUsed && checks.blinded && checks.blocksHomogeneous && checks.replicated && checks.frostSurvived;
    let pValue = 8e-3;
    let verdictTitle = "CAUSATION CONFIRMED!";
    let verdictReason = "Valid experimental controls isolate the true Bio-Fertilizer yield boost.";
    if (!valid) {
      pValue = 0.34;
      verdictTitle = "CONFOUNDED / INVALID TRIAL";
      if (!checks.frostSurvived) {
        pValue = 0.21;
        verdictReason = `${frozenCount} mutant plots froze during the frost wave, ruining statistical power. Activate Row Heaters in time!`;
      } else if (!checks.blocksHomogeneous) {
        verdictReason = "Blocks mix different Sunlight or Soil zones! Assign each homogeneous row to its own Block (A, B, C).";
      } else if (!checks.placeboUsed) {
        verdictReason = "Missing Placebo Mist control group! Assign Placebo Mist so control plots receive equal misting.";
      } else if (!checks.blinded) {
        verdictReason = "Trial is Unblinded! Enable Double-Blind Coding so caretakers cannot favor labeled plots.";
      } else if (!checks.randomizedOrBalanced) {
        verdictReason = "Treatment is confounded with Sunlight/Soil! Randomize so Bio-Fertilizer & Control appear in every zone.";
      } else if (!checks.replicated) {
        verdictReason = "Insufficient replication! Ensure at least 2 replicates per treatment group inside every block.";
      }
    } else {
      pValue = level.index === 0 ? 0.018 : level.index === 1 ? 9e-3 : level.index === 2 ? 3e-3 : 8e-4;
      if (level.index === 3) {
        verdictTitle = "CAUSATION PROVEN \u2014 PEER REVIEW PASSED!";
        verdictReason = "All 4 methodological pillars upheld and mutant blooms protected from frost. Welcome to the Crop Festival!";
      }
    }
    return {
      valid,
      bioMean,
      controlMean,
      diffKg,
      pValue,
      frozenCount,
      verdictTitle,
      verdictReason,
      checks
    };
  }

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

  // src/sound.ts
  var SoundController = class {
    audio;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.36,
        sfxVolume: 0.65,
        muteStorageKey: "blind_plot_trials_muted",
        defaultSfxMinGapMs: 45
      });
    }
    async init() {
      if (this.loaded) return;
      this.loaded = true;
      await this.audio.load({
        bgm: "assets/audio/bgm_lab.mp3",
        click: "assets/audio/sfx_click.wav",
        assign: "assets/audio/sfx_assign.wav",
        shuffle: "assets/audio/sfx_shuffle.wav",
        blind: "assets/audio/sfx_blind.wav",
        grow: "assets/audio/sfx_grow.wav",
        frost: "assets/audio/sfx_frost.wav",
        heater: "assets/audio/sfx_heater.wav",
        success: "assets/audio/sfx_success.wav",
        error: "assets/audio/sfx_error.wav",
        harvest: "assets/audio/sfx_harvest.wav",
        fanfare: "assets/audio/sfx_fanfare.wav"
      });
    }
    unlockAndStartBgm() {
      this.audio.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 400 });
      }
    }
    play(key, rate = 1) {
      this.audio.playSfx(key, { rate, jitter: 0.04 });
    }
    toggleMute() {
      this.audio.toggleMute();
      return this.audio.isMuted();
    }
    isMuted() {
      return this.audio.isMuted();
    }
  };
  var sound = new SoundController();

  // src/scenes/GreenhouseScene.ts
  var BLOCK_COLORS = {
    none: 9741240,
    A: 16096779,
    B: 959977,
    C: 11032055
  };
  var GreenhouseScene = class extends import_phaser.default.Scene {
    bgImage;
    sunOverlayGraphics;
    plotVisuals = [];
    heaterVisuals = [];
    confettiEmitter;
    // Game state
    screen = "title";
    levelIndex = 0;
    phase = "diagnose";
    plots = [];
    activeTool = "bio";
    blindEnabled = false;
    score = 0;
    levelCleared = 0;
    diagnoseFeedback = "";
    wrongChoiceIds = [];
    trialElapsed = 0;
    heaters = [];
    result = null;
    harvestedCount = 0;
    paused = false;
    triggeredFrostWaves = /* @__PURE__ */ new Set();
    swayTime = 0;
    onStateChanged;
    resizeHandler;
    constructor() {
      super("GreenhouseScene");
    }
    setStateListener(cb) {
      this.onStateChanged = cb;
    }
    preload() {
      this.load.image("greenhouse_bg", "assets/backgrounds/greenhouse_bg.png");
      this.load.spritesheet("soil_plots", "assets/sprites/soil_plots_2x1.png", {
        frameWidth: 256,
        frameHeight: 256
      });
      this.load.spritesheet("plant_stages", "assets/sprites/plant_stages_4x1.png", {
        frameWidth: 1024,
        frameHeight: 1024
      });
      this.load.spritesheet("lab_heater", "assets/sprites/lab_heater_2x1.png", {
        frameWidth: 256,
        frameHeight: 256
      });
      this.load.image("bio_flask", "assets/sprites/bio_flask.png");
      this.load.image("placebo_vial", "assets/sprites/placebo_vial.png");
      this.load.image("frost_crystal", "assets/sprites/frost_crystal.png");
    }
    create() {
      this.paused = false;
      this.plotVisuals = [];
      this.heaterVisuals = [];
      this.triggeredFrostWaves.clear();
      if (!this.textures.exists("sparkle_dot")) {
        const g = this.add.graphics();
        g.fillStyle(16777215, 1);
        g.fillCircle(8, 8, 8);
        g.generateTexture("sparkle_dot", 16, 16);
        g.destroy();
      }
      this.bgImage = this.add.image(0, 0, "greenhouse_bg").setOrigin(0.5, 0.5).setDepth(0);
      this.sunOverlayGraphics = this.add.graphics().setDepth(1);
      this.loadLevel(0, false);
      this.screen = "title";
      this.rebuildBoardVisuals();
      this.layoutBoard(this.scale.width, this.scale.height);
      this.resizeHandler = (gameSize) => {
        this.layoutBoard(gameSize.width, gameSize.height);
      };
      this.scale.on("resize", this.resizeHandler);
      this.events.once(import_phaser.default.Scenes.Events.SHUTDOWN, () => {
        if (this.resizeHandler) {
          this.scale.off("resize", this.resizeHandler);
          this.resizeHandler = void 0;
        }
      });
      this.emitUI(true);
    }
    getCurrentLevel() {
      return LEVELS[this.levelIndex] ?? LEVELS[0];
    }
    startGame() {
      sound.unlockAndStartBgm();
      sound.play("click");
      this.score = 0;
      this.levelCleared = 0;
      this.harvestedCount = 0;
      this.screen = "playing";
      this.loadLevel(0, true);
    }
    loadLevel(index, emit = true) {
      this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
      const lvl = this.getCurrentLevel();
      this.plots = createInitialPlots(lvl);
      this.phase = lvl.hasDiagnoseStep ? "diagnose" : "setup";
      this.activeTool = lvl.requiresBlocking ? "blockA" : "bio";
      this.blindEnabled = false;
      this.diagnoseFeedback = "";
      this.wrongChoiceIds = [];
      this.trialElapsed = 0;
      this.result = null;
      this.triggeredFrostWaves.clear();
      this.heaters = Array.from({ length: lvl.rows }, (_, row) => ({
        row,
        activeRemaining: 0,
        cooldownRemaining: 0
      }));
      this.clearConfetti();
      this.rebuildBoardVisuals();
      this.layoutBoard(this.scale.width, this.scale.height);
      if (emit) this.emitUI(true);
    }
    selectDiagnosticChoice(choiceId) {
      if (this.phase !== "diagnose") return;
      sound.unlockAndStartBgm();
      const lvl = this.getCurrentLevel();
      const choice = lvl.choices.find((c) => c.id === choiceId);
      if (!choice) return;
      if (choice.correct) {
        sound.play("success");
        this.score += 150;
        this.diagnoseFeedback = "";
        this.phase = "setup";
        for (const p of this.plots) {
          p.growth = 0.08;
          if (lvl.index === 0) {
          }
        }
        this.syncPlotVisuals();
        this.emitUI(true);
      } else {
        sound.play("error");
        if (!this.wrongChoiceIds.includes(choiceId)) {
          this.wrongChoiceIds.push(choiceId);
        }
        this.diagnoseFeedback = choice.feedback;
        this.emitUI(true);
      }
    }
    selectTool(tool) {
      sound.unlockAndStartBgm();
      sound.play("click");
      this.activeTool = tool;
      this.emitUI(true);
    }
    toggleBlind() {
      if (this.phase !== "setup") return;
      sound.unlockAndStartBgm();
      this.blindEnabled = !this.blindEnabled;
      sound.play("blind", this.blindEnabled ? 1.08 : 0.92);
      this.syncPlotVisuals();
      this.emitUI(true);
    }
    autoBlock() {
      if (this.phase !== "setup") return;
      sound.unlockAndStartBgm();
      sound.play("assign");
      const blockIds = ["A", "B", "C"];
      const strataMap = /* @__PURE__ */ new Map();
      let nextIdx = 0;
      for (const p of this.plots) {
        const key = `${p.sunlight}|${p.soil}`;
        if (!strataMap.has(key)) {
          strataMap.set(key, blockIds[nextIdx % blockIds.length]);
          nextIdx++;
        }
        p.block = strataMap.get(key) ?? "A";
      }
      this.syncPlotVisuals();
      this.emitUI(true);
    }
    randomizePlots() {
      if (this.phase !== "setup") return;
      sound.unlockAndStartBgm();
      sound.play("shuffle");
      const lvl = this.getCurrentLevel();
      const ctrlType = lvl.requiresPlacebo ? "placebo" : "control";
      const groups = /* @__PURE__ */ new Map();
      for (const p of this.plots) {
        const key = lvl.requiresBlocking && p.block !== "none" ? `blk:${p.block}` : `${p.sunlight}|${p.soil}`;
        const arr = groups.get(key) ?? [];
        arr.push(p);
        groups.set(key, arr);
      }
      for (const group of groups.values()) {
        const shuffled = [...group];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        const half = Math.floor(shuffled.length / 2);
        shuffled.forEach((p, idx) => {
          p.assignment = idx < half ? "bio" : ctrlType;
        });
      }
      for (const pv of this.plotVisuals) {
        this.tweens.add({
          targets: pv.container,
          scaleX: pv.container.scaleX * 1.07,
          scaleY: pv.container.scaleY * 1.07,
          duration: 110,
          yoyo: true,
          ease: "Quad.easeOut"
        });
      }
      this.syncPlotVisuals();
      this.emitUI(true);
    }
    runTrial() {
      if (this.phase !== "setup") return;
      sound.unlockAndStartBgm();
      sound.play("grow");
      this.phase = "running";
      this.trialElapsed = 0;
      this.result = null;
      this.triggeredFrostWaves.clear();
      for (const p of this.plots) {
        p.growth = 0.05;
        p.yieldKg = 0;
        p.frozen = false;
        p.frostExposure = 0;
      }
      for (const h of this.heaters) {
        h.activeRemaining = 0;
        h.cooldownRemaining = 0;
      }
      this.syncPlotVisuals();
      this.emitUI(true);
    }
    activateHeater(row) {
      if (this.phase !== "running") return;
      const h = this.heaters.find((x) => x.row === row);
      if (!h || h.activeRemaining > 0 || h.cooldownRemaining > 0) return;
      sound.unlockAndStartBgm();
      sound.play("heater");
      h.activeRemaining = 4.6;
      h.cooldownRemaining = 0;
      for (const p of this.plots) {
        if (p.row === row && !p.frozen) {
          p.frostExposure = Math.max(0, p.frostExposure - 0.5);
        }
      }
      const hv = this.heaterVisuals.find((v) => v.row === row);
      if (hv) {
        this.tweens.add({
          targets: hv.sprite,
          scaleX: hv.sprite.scaleX * 1.15,
          scaleY: hv.sprite.scaleY * 1.15,
          duration: 140,
          yoyo: true
        });
      }
      this.syncPlotVisuals();
      this.emitUI(true);
    }
    retrySetup() {
      sound.unlockAndStartBgm();
      sound.play("click");
      this.phase = "setup";
      this.result = null;
      this.trialElapsed = 0;
      for (const p of this.plots) {
        p.growth = 0.08;
        p.frozen = false;
        p.frostExposure = 0;
      }
      this.syncPlotVisuals();
      this.emitUI(true);
    }
    nextLevel() {
      sound.unlockAndStartBgm();
      sound.play("click");
      if (this.levelIndex + 1 < LEVELS.length) {
        this.loadLevel(this.levelIndex + 1, true);
      } else {
        this.enterFestival();
      }
    }
    enterFestival() {
      sound.unlockAndStartBgm();
      sound.play("fanfare");
      this.screen = "festival";
      this.levelIndex = 3;
      this.phase = "results";
      this.harvestedCount = 0;
      const lvl = LEVELS[3];
      this.plots = createInitialPlots(lvl).map((p) => ({
        ...p,
        assignment: "bio",
        block: p.row === 0 ? "A" : p.row === 1 ? "B" : "C",
        growth: 1,
        frozen: false,
        harvested: false
      }));
      this.rebuildBoardVisuals();
      this.layoutBoard(this.scale.width, this.scale.height);
      this.startFestivalConfetti();
      this.emitUI(true);
    }
    pauseSim() {
      this.paused = true;
    }
    resumeSim() {
      this.paused = false;
    }
    stepSimulation(dt) {
      this.swayTime += dt;
      for (let i = 0; i < this.plotVisuals.length; i++) {
        const pv = this.plotVisuals[i];
        const p = this.plots[i];
        if (!pv || !p) continue;
        if (p.growth > 0.25 && !p.frozen && !p.harvested) {
          pv.plantSprite.setAngle(Math.sin(this.swayTime * 2.1 + i * 0.7) * 3.5);
        } else {
          pv.plantSprite.setAngle(0);
        }
      }
      if (this.screen !== "playing" || this.phase !== "running") return;
      const lvl = this.getCurrentLevel();
      this.trialElapsed = Math.min(lvl.trialDuration, this.trialElapsed + dt);
      const progress = this.trialElapsed / lvl.trialDuration;
      for (const h of this.heaters) {
        if (h.activeRemaining > 0) {
          h.activeRemaining = Math.max(0, h.activeRemaining - dt);
          if (h.activeRemaining === 0) {
            h.cooldownRemaining = 2;
          }
        } else if (h.cooldownRemaining > 0) {
          h.cooldownRemaining = Math.max(0, h.cooldownRemaining - dt);
        }
      }
      const activeRows = this.getActiveFrostRows();
      lvl.frostWaves.forEach((w, idx) => {
        if (this.trialElapsed >= w.startTime && !this.triggeredFrostWaves.has(idx)) {
          this.triggeredFrostWaves.add(idx);
          sound.play("frost");
        }
      });
      for (const p of this.plots) {
        const rowHeated = this.heaters.some((h) => h.row === p.row && h.activeRemaining > 0);
        if (activeRows.includes(p.row) && !rowHeated) {
          p.frostExposure = Math.min(1, p.frostExposure + dt * 0.42);
          if (p.frostExposure >= 1 && !p.frozen) {
            p.frozen = true;
            sound.play("error", 0.85);
          }
        } else if (rowHeated) {
          p.frostExposure = Math.max(0, p.frostExposure - dt * 0.9);
        }
        if (!p.frozen) {
          p.growth = Math.min(1, 0.05 + progress * 0.95);
        }
      }
      this.syncPlotVisuals();
      this.emitUI(false);
      if (this.trialElapsed >= lvl.trialDuration) {
        this.finishTrial();
      }
    }
    update(_time, delta) {
      if (this.paused) return;
      const dt = Math.min(0.05, delta / 1e3);
      this.stepSimulation(dt);
    }
    finishTrial() {
      const lvl = this.getCurrentLevel();
      this.result = simulateTrialResult(lvl, this.plots, this.blindEnabled);
      this.phase = "results";
      if (this.result.valid) {
        sound.play("success");
        this.score += 300 + (lvl.hasFrost ? (12 - this.result.frozenCount) * 25 : 0);
        this.levelCleared = Math.max(this.levelCleared, lvl.index + 1);
      } else {
        sound.play("error");
      }
      this.syncPlotVisuals();
      this.emitUI(true);
    }
    getActiveFrostRows() {
      const lvl = this.getCurrentLevel();
      if (!lvl.hasFrost || this.phase !== "running") return [];
      const rows = [];
      for (const w of lvl.frostWaves) {
        if (this.trialElapsed >= w.startTime && this.trialElapsed <= w.startTime + w.duration) {
          if (!rows.includes(w.targetRow)) rows.push(w.targetRow);
        }
      }
      return rows;
    }
    getWarningFrostRows() {
      const lvl = this.getCurrentLevel();
      if (!lvl.hasFrost || this.phase !== "running") return [];
      const rows = [];
      for (const w of lvl.frostWaves) {
        if (this.trialElapsed >= w.startTime - 1.6 && this.trialElapsed < w.startTime) {
          if (!rows.includes(w.targetRow)) rows.push(w.targetRow);
        }
      }
      return rows;
    }
    handlePlotClick(plotIndex) {
      const p = this.plots[plotIndex];
      if (!p) return;
      sound.unlockAndStartBgm();
      if (this.screen === "festival") {
        if (!p.harvested) {
          p.harvested = true;
          this.harvestedCount++;
          this.score += 250;
          sound.play("harvest", 0.95 + this.harvestedCount % 5 * 0.06);
          this.spawnHarvestBurst(plotIndex, p.mutantName);
          this.syncPlotVisuals();
          this.emitUI(true);
        }
        return;
      }
      if (this.screen !== "playing") return;
      if (this.phase === "running" && this.getCurrentLevel().hasFrost) {
        this.activateHeater(p.row);
        return;
      }
      if (this.phase !== "setup") return;
      if (this.activeTool === "blockA") {
        p.block = "A";
      } else if (this.activeTool === "blockB") {
        p.block = "B";
      } else if (this.activeTool === "blockC") {
        p.block = "C";
      } else if (this.activeTool === "bio") {
        p.assignment = p.assignment === "bio" ? "none" : "bio";
      } else if (this.activeTool === "control") {
        p.assignment = p.assignment === "control" ? "none" : "control";
      } else if (this.activeTool === "placebo") {
        p.assignment = p.assignment === "placebo" ? "none" : "placebo";
      }
      sound.play("assign");
      const pv = this.plotVisuals[plotIndex];
      if (pv) {
        this.tweens.add({
          targets: pv.container,
          scaleX: pv.container.scaleX * 1.08,
          scaleY: pv.container.scaleY * 1.08,
          duration: 95,
          yoyo: true
        });
      }
      this.syncPlotVisuals();
      this.emitUI(true);
    }
    spawnHarvestBurst(plotIndex, plantName) {
      const pv = this.plotVisuals[plotIndex];
      if (!pv) return;
      const emitter = this.add.particles(pv.container.x, pv.container.y, "sparkle_dot", {
        speed: { min: 60, max: 190 },
        scale: { start: 0.75, end: 0 },
        lifespan: 650,
        tint: [1096065, 16436245, 15235577, 3718648],
        quantity: 18,
        emitting: false
      }).setDepth(30);
      emitter.explode(18);
      this.time.delayedCall(750, () => emitter.destroy());
      const floatText = this.add.text(pv.container.x, pv.container.y - 14, `+250 ${plantName}!`, {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "18px",
        color: "#fef08a",
        stroke: "#0f2e28",
        strokeThickness: 4
      }).setOrigin(0.5).setDepth(35);
      this.tweens.add({
        targets: floatText,
        y: pv.container.y - 68,
        alpha: 0,
        duration: 1050,
        ease: "Cubic.easeOut",
        onComplete: () => floatText.destroy()
      });
    }
    startFestivalConfetti() {
      this.clearConfetti();
      this.confettiEmitter = this.add.particles(0, 0, "sparkle_dot", {
        x: { min: 40, max: Math.max(400, this.scale.width - 40) },
        y: -10,
        speedY: { min: 45, max: 115 },
        speedX: { min: -25, max: 25 },
        scale: { start: 0.55, end: 0.25 },
        lifespan: 4500,
        frequency: 110,
        tint: [16436245, 3462041, 16020150, 3718648, 12616956]
      }).setDepth(25);
    }
    clearConfetti() {
      if (this.confettiEmitter) {
        this.confettiEmitter.destroy();
        this.confettiEmitter = void 0;
      }
    }
    rebuildBoardVisuals() {
      for (const pv of this.plotVisuals) pv.container.destroy();
      for (const hv of this.heaterVisuals) hv.container.destroy();
      this.plotVisuals = [];
      this.heaterVisuals = [];
      const lvl = this.getCurrentLevel();
      this.plots.forEach((plot, idx) => {
        const container = this.add.container(0, 0).setDepth(5);
        const sunBg = this.add.rectangle(0, 0, 152, 152, 16707722, 0.28).setOrigin(0.5);
        const blockFrame = this.add.rectangle(0, 0, 148, 148).setStrokeStyle(4, 9741240, 0).setOrigin(0.5);
        const soilSprite = this.add.sprite(0, 0, "soil_plots", plot.soil === "loam" ? 0 : 1).setDisplaySize(134, 134);
        const plantSprite = this.add.sprite(0, 0, "plant_stages", 0).setDisplaySize(110, 110);
        const frostSprite = this.add.image(0, 0, "frost_crystal").setDisplaySize(116, 116).setAlpha(0);
        const assignIcon = this.add.image(42, -40, "bio_flask").setDisplaySize(42, 42).setVisible(false);
        const warnRing = this.add.rectangle(0, 0, 146, 146).setStrokeStyle(4, 15680580, 0).setOrigin(0.5);
        const topTag = this.add.text(0, -64, "", {
          fontFamily: "ChakraPetch, sans-serif",
          fontSize: "13px",
          color: "#ffffff",
          backgroundColor: "#0f5c52",
          padding: { x: 6, y: 2 }
        }).setOrigin(0.5);
        const bottomTag = this.add.text(0, 62, "", {
          fontFamily: "ChakraPetch, sans-serif",
          fontSize: "12px",
          color: "#102a25",
          backgroundColor: "#f1f5f9",
          padding: { x: 5, y: 2 }
        }).setOrigin(0.5);
        const yieldTag = this.add.text(0, 2, "", {
          fontFamily: "ChakraPetch, sans-serif",
          fontSize: "16px",
          color: "#ffffff",
          backgroundColor: "#0f2924",
          padding: { x: 6, y: 3 }
        }).setOrigin(0.5).setVisible(false);
        container.add([
          sunBg,
          blockFrame,
          soilSprite,
          plantSprite,
          frostSprite,
          assignIcon,
          warnRing,
          topTag,
          bottomTag,
          yieldTag
        ]);
        container.setInteractive(
          new import_phaser.default.Geom.Rectangle(-74, -74, 148, 148),
          import_phaser.default.Geom.Rectangle.Contains
        );
        if (container.input) container.input.cursor = "pointer";
        container.on("pointerdown", () => this.handlePlotClick(idx));
        this.plotVisuals.push({
          container,
          sunBg,
          blockFrame,
          soilSprite,
          plantSprite,
          frostSprite,
          assignIcon,
          topTag,
          bottomTag,
          yieldTag,
          warnRing
        });
      });
      if (lvl.hasFrost && this.screen !== "festival") {
        for (let r = 0; r < lvl.rows; r++) {
          const container = this.add.container(0, 0).setDepth(8);
          const aura = this.add.circle(0, 0, 56, 16347926, 0).setOrigin(0.5);
          const sprite = this.add.sprite(0, 0, "lab_heater", 0).setDisplaySize(86, 86);
          const label = this.add.text(0, 52, `HEAT R${r + 1}`, {
            fontFamily: "ChakraPetch, sans-serif",
            fontSize: "12px",
            color: "#ffffff",
            backgroundColor: "#9a3412",
            padding: { x: 5, y: 2 }
          }).setOrigin(0.5);
          container.add([aura, sprite, label]);
          container.setInteractive(
            new import_phaser.default.Geom.Circle(0, 0, 48),
            import_phaser.default.Geom.Circle.Contains
          );
          if (container.input) container.input.cursor = "pointer";
          container.on("pointerdown", () => this.activateHeater(r));
          this.heaterVisuals.push({ row: r, container, aura, sprite, label });
        }
      }
      this.syncPlotVisuals();
    }
    syncPlotVisuals() {
      const lvl = this.getCurrentLevel();
      const activeFrostRows = this.getActiveFrostRows();
      const warnFrostRows = this.getWarningFrostRows();
      this.plots.forEach((p, idx) => {
        const pv = this.plotVisuals[idx];
        if (!pv) return;
        if (p.sunlight === "sunny") {
          pv.sunBg.setFillStyle(16707722, 0.34);
        } else {
          pv.sunBg.setFillStyle(4674921, 0.34);
        }
        if (lvl.requiresBlocking && p.block !== "none") {
          pv.blockFrame.setStrokeStyle(5, BLOCK_COLORS[p.block], 0.95);
        } else {
          pv.blockFrame.setStrokeStyle(4, 9741240, 0);
        }
        pv.soilSprite.setFrame(p.soil === "loam" ? 0 : 1);
        if (this.screen === "festival") {
          pv.plantSprite.setVisible(!p.harvested);
          pv.plantSprite.setFrame(3);
          pv.plantSprite.setDisplaySize(124, 124);
          pv.plantSprite.clearTint().setTintMode(import_phaser.default.TintModes.MULTIPLY);
        } else {
          pv.plantSprite.setVisible(p.growth > 0.02);
          let stageFrame = 0;
          if (p.growth > 0.8) {
            stageFrame = p.assignment === "bio" ? 3 : 2;
          } else if (p.growth > 0.5) {
            stageFrame = 2;
          } else if (p.growth > 0.25) {
            stageFrame = 1;
          }
          pv.plantSprite.setFrame(stageFrame);
          const size = 56 + p.growth * 62;
          pv.plantSprite.setDisplaySize(size, size);
          if (p.frozen) {
            pv.plantSprite.setTint(8246268).setTintMode(import_phaser.default.TintModes.MULTIPLY);
          } else {
            pv.plantSprite.clearTint().setTintMode(import_phaser.default.TintModes.MULTIPLY);
          }
        }
        const isRowFrozenActive = activeFrostRows.includes(p.row);
        const isRowWarn = warnFrostRows.includes(p.row);
        const rowHeated = this.heaters.some((h) => h.row === p.row && h.activeRemaining > 0);
        if (p.frozen) {
          pv.frostSprite.setAlpha(0.92);
        } else if (isRowFrozenActive && !rowHeated) {
          pv.frostSprite.setAlpha(0.35 + p.frostExposure * 0.55);
        } else {
          pv.frostSprite.setAlpha(0);
        }
        if (this.phase === "diagnose") {
          pv.warnRing.setStrokeStyle(4, 16096779, 0.78);
        } else if (isRowFrozenActive && !rowHeated) {
          pv.warnRing.setStrokeStyle(5, 3718648, 0.95);
        } else if (isRowWarn && !rowHeated) {
          pv.warnRing.setStrokeStyle(4, 8246268, 0.7);
        } else if (rowHeated) {
          pv.warnRing.setStrokeStyle(4, 16347926, 0.85);
        } else {
          pv.warnRing.setStrokeStyle(4, 15680580, 0);
        }
        if (this.screen === "festival") {
          pv.assignIcon.setVisible(false);
          pv.topTag.setText(p.harvested ? "HARVESTED" : p.mutantName.toUpperCase());
          pv.topTag.setBackgroundColor(p.harvested ? "#64748b" : "#9333ea");
          pv.bottomTag.setText(p.harvested ? "\u2713 Collected" : "Tap to Harvest!");
        } else {
          const showBlind = this.blindEnabled && (this.phase === "setup" || this.phase === "running");
          if (showBlind && p.assignment !== "none") {
            pv.assignIcon.setVisible(false);
            pv.topTag.setText(`BLIND ${p.blindCode}`);
            pv.topTag.setBackgroundColor("#0f5c52");
          } else if (p.assignment === "bio") {
            pv.assignIcon.setTexture("bio_flask").setVisible(true);
            pv.topTag.setText("BIO-FERT");
            pv.topTag.setBackgroundColor("#059669");
          } else if (p.assignment === "placebo") {
            pv.assignIcon.setTexture("placebo_vial").setVisible(true);
            pv.topTag.setText("PLACEBO");
            pv.topTag.setBackgroundColor("#0284c7");
          } else if (p.assignment === "control") {
            pv.assignIcon.setVisible(false);
            pv.topTag.setText("CONTROL");
            pv.topTag.setBackgroundColor("#475569");
          } else {
            pv.assignIcon.setVisible(false);
            pv.topTag.setText("UNASSIGNED");
            pv.topTag.setBackgroundColor("#64748b");
          }
          const sunLabel = p.sunlight === "sunny" ? "SUN" : "SHADE";
          const soilLabel = p.soil === "loam" ? "LOAM" : "SAND";
          const blkLabel = lvl.requiresBlocking && p.block !== "none" ? ` \u2022 BLK ${p.block}` : "";
          pv.bottomTag.setText(`${sunLabel} \u2022 ${soilLabel}${blkLabel}`);
        }
        if (this.screen === "playing" && this.phase === "results") {
          pv.yieldTag.setVisible(true);
          pv.yieldTag.setText(p.frozen ? `FROZEN ${p.yieldKg}kg` : `${p.yieldKg.toFixed(1)} kg`);
          pv.yieldTag.setBackgroundColor(p.frozen ? "#991b1b" : "#0f3d35");
        } else {
          pv.yieldTag.setVisible(false);
        }
      });
      for (const hv of this.heaterVisuals) {
        const h = this.heaters.find((x) => x.row === hv.row);
        if (!h) continue;
        const isHot = h.activeRemaining > 0;
        hv.sprite.setFrame(isHot ? 1 : 0);
        hv.aura.setAlpha(isHot ? 0.28 : 0);
        hv.label.setText(
          isHot ? `WARM ${h.activeRemaining.toFixed(0)}s` : h.cooldownRemaining > 0 ? `CD ${h.cooldownRemaining.toFixed(0)}s` : `HEAT R${hv.row + 1}`
        );
        hv.label.setBackgroundColor(isHot ? "#ea580c" : h.cooldownRemaining > 0 ? "#64748b" : "#9a3412");
      }
    }
    layoutBoard(width, height) {
      if (!this.bgImage || width <= 0 || height <= 0) return;
      const bgScale = Math.max(width / 2048, height / 1024);
      this.bgImage.setPosition(width * 0.5, height * 0.5).setScale(bgScale);
      const lvl = this.getCurrentLevel();
      const isFestival = this.screen === "festival";
      const isTitle = this.screen === "title";
      const rightReserve = isTitle || isFestival ? 20 : Math.min(365, width * 0.43);
      const topReserve = isTitle ? 36 : isFestival ? 154 : 74;
      const bottomReserve = isFestival ? 86 : 18;
      const leftReserve = lvl.hasFrost && !isFestival ? 96 : 22;
      const availW = Math.max(240, width - leftReserve - rightReserve);
      const availH = Math.max(200, height - topReserve - bottomReserve);
      const cellBase = 166;
      const gridW = lvl.cols * cellBase;
      const gridH = lvl.rows * cellBase;
      const boardScale = Math.min(1.08, availW / gridW, availH / gridH);
      const stepX = cellBase * boardScale;
      const stepY = cellBase * boardScale;
      const startX = leftReserve + (availW - (lvl.cols - 1) * stepX) * 0.5;
      const startY = topReserve + (availH - (lvl.rows - 1) * stepY) * 0.5;
      this.plots.forEach((p, idx) => {
        const pv = this.plotVisuals[idx];
        if (!pv) return;
        const px = startX + p.col * stepX;
        const py = startY + p.row * stepY;
        pv.container.setPosition(px, py).setScale(boardScale);
      });
      for (const hv of this.heaterVisuals) {
        const hx = Math.max(46, startX - stepX * 0.72);
        const hy = startY + hv.row * stepY;
        hv.container.setPosition(hx, hy).setScale(boardScale * 0.92);
      }
      this.sunOverlayGraphics.clear();
      for (let r = 0; r < lvl.rows; r++) {
        const rowPlot = this.plots.find((p) => p.row === r);
        if (!rowPlot) continue;
        const ry = startY + r * stepY;
        const rx = startX - stepX * 0.52;
        const rw = lvl.cols * stepX + stepX * 0.04;
        const rh = stepY * 0.92;
        if (rowPlot.sunlight === "sunny") {
          this.sunOverlayGraphics.fillStyle(16707722, 0.16);
        } else {
          this.sunOverlayGraphics.fillStyle(1976635, 0.16);
        }
        this.sunOverlayGraphics.fillRoundedRect(rx, ry - rh * 0.5, rw, rh, 14);
      }
    }
    getUIState() {
      return {
        screen: this.screen,
        level: this.getCurrentLevel(),
        phase: this.phase,
        plots: this.plots,
        activeTool: this.activeTool,
        blindEnabled: this.blindEnabled,
        score: this.score,
        muted: sound.isMuted(),
        diagnoseFeedback: this.diagnoseFeedback,
        wrongChoiceIds: this.wrongChoiceIds,
        trialProgress: this.phase === "running" ? Math.min(1, this.trialElapsed / this.getCurrentLevel().trialDuration) : this.phase === "results" ? 1 : 0,
        activeFrostRows: this.getActiveFrostRows(),
        warningFrostRows: this.getWarningFrostRows(),
        heaters: this.heaters,
        result: this.result,
        harvestedCount: this.harvestedCount,
        totalFestivalPlants: this.plots.length
      };
    }
    emitUI(force = false) {
      this.onStateChanged?.(this.getUIState(), force);
    }
  };

  // src/ui.ts
  var LabUI = class {
    root;
    handlers;
    lastRenderKey = "";
    constructor(root, handlers) {
      this.root = root;
      this.handlers = handlers;
    }
    render(state, force = false) {
      const heaterKey = state.heaters.map((h) => `${h.row}:${Math.ceil(h.activeRemaining)}:${Math.ceil(h.cooldownRemaining)}`).join(",");
      const plotKey = state.plots.map((p) => `${p.assignment[0]}${p.block}${p.frozen ? "F" : ""}`).join("");
      const key = [
        state.screen,
        state.level.index,
        state.phase,
        state.activeTool,
        state.blindEnabled,
        state.score,
        state.muted,
        state.diagnoseFeedback,
        state.wrongChoiceIds.join(","),
        Math.round(state.trialProgress * 25),
        state.activeFrostRows.join(","),
        state.warningFrostRows.join(","),
        heaterKey,
        plotKey,
        state.harvestedCount,
        state.result ? `${state.result.valid}:${state.result.bioMean}` : "none"
      ].join("|");
      if (!force && key === this.lastRenderKey) return;
      this.lastRenderKey = key;
      if (state.screen === "title") {
        this.renderTitle();
        return;
      }
      if (state.screen === "festival") {
        this.renderFestival(state);
        return;
      }
      this.renderPlaying(state);
    }
    renderTitle() {
      this.root.innerHTML = `
      <div class="title-overlay">
        <div class="title-plaque">
          <div class="title-badge">Botanical &amp; Clinical Trial Lab</div>
          <h1 class="title-heading">BLIND PLOT TRIALS</h1>
          <p class="title-sub">
            Prove whether the new <strong>Bio-Fertilizer</strong> truly boosts crop yield.
            Spot hidden confounders, wire double-blind placebo controls, block by sunlight &amp; soil,
            and shield delicate mutant petals from frost!
          </p>
          <div class="title-pills">
            <span class="title-pill">1. Spot Confounders</span>
            <span class="title-pill">2. Double-Blind Placebo</span>
            <span class="title-pill">3. Block &amp; Replicate</span>
            <span class="title-pill">4. Frost Heaters</span>
          </div>
          <button id="btn-start-game" class="btn-primary interactive" type="button">
            START TRIALS
          </button>
        </div>
      </div>
    `;
      const btn = this.root.querySelector("#btn-start-game");
      btn?.addEventListener("click", () => this.handlers.onStartGame());
    }
    renderFestival(state) {
      const muteLabel = state.muted ? "SFX: OFF" : "SFX: ON";
      const allDone = state.harvestedCount >= state.totalFestivalPlants;
      this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-title-group interactive">
          <span class="hud-level-tag">CAUSATION PROVEN</span>
          <span class="hud-level-name">Mutant Crop Festival</span>
        </div>
        <div class="hud-controls interactive">
          <div class="hud-score-pill">SCORE ${state.score}</div>
          <button id="btn-mute" class="btn-icon" type="button">${muteLabel}</button>
        </div>
      </div>
      <div class="festival-banner interactive">
        <div>
          <h2 class="festival-title">CROP FESTIVAL CELEBRATION!</h2>
          <p class="festival-sub">
            ${allDone ? "All 12 Mutant Super-Plants harvested! Bio-Fertilizer causation verified (p < 0.001)." : `Tap radiant mutant super-plants in the greenhouse to harvest! (${state.harvestedCount}/${state.totalFestivalPlants} harvested)`}
          </p>
        </div>
      </div>
      <div class="festival-footer interactive">
        <span style="font-family:var(--font-display);font-size:15px;color:var(--teal-deep);">
          4/4 Trials Validated &bull; Harvested ${state.harvestedCount}/${state.totalFestivalPlants}
        </span>
        <button id="btn-play-again" class="btn-primary" type="button" style="padding:8px 18px;font-size:15px;min-height:44px;">
          PLAY AGAIN
        </button>
      </div>
    `;
      this.root.querySelector("#btn-mute")?.addEventListener("click", () => this.handlers.onToggleMute());
      this.root.querySelector("#btn-play-again")?.addEventListener("click", () => this.handlers.onPlayAgain());
    }
    renderPlaying(state) {
      const muteLabel = state.muted ? "SFX: OFF" : "SFX: ON";
      let hintText = state.level.setupHint;
      if (state.phase === "diagnose") {
        hintText = "Inspect the greenhouse plots, then identify the hidden confounder on the right board.";
      } else if (state.phase === "running") {
        hintText = state.level.hasFrost ? "FROST WATCH: Tap Row Heaters (on board or in greenhouse) when icy warnings flash!" : "Running randomized trial... Collecting yield measurements across all plots.";
      } else if (state.phase === "results" && state.result) {
        hintText = state.result.valid ? "Valid causal evidence recorded! Advance to the next lab trial." : "Trial was confounded or invalid \u2014 inspect the report and refine your design.";
      }
      let panelHtml = "";
      if (state.phase === "diagnose") {
        panelHtml = this.buildDiagnosePanel(state);
      } else if (state.phase === "setup") {
        panelHtml = this.buildSetupPanel(state);
      } else if (state.phase === "running") {
        panelHtml = this.buildRunningPanel(state);
      } else if (state.phase === "results" && state.result) {
        panelHtml = this.buildResultsPanel(state, state.result);
      }
      this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-title-group interactive">
          <span class="hud-level-tag">${state.level.shortTitle}</span>
          <span class="hud-level-name">${state.level.title}</span>
        </div>
        <div class="hud-hint-bar">
          <strong>STEP:</strong> ${hintText}
        </div>
        <div class="hud-controls interactive">
          <div class="hud-score-pill">SCORE ${state.score}</div>
          <button id="btn-mute" class="btn-icon" type="button">${muteLabel}</button>
        </div>
      </div>
      <div class="hud-body">
        <aside class="board-panel interactive">
          ${panelHtml}
        </aside>
      </div>
    `;
      this.bindPlayingEvents(state);
    }
    buildDiagnosePanel(state) {
      const choicesHtml = state.level.choices.map((c) => {
        const isWrong = state.wrongChoiceIds.includes(c.id);
        return `
          <button class="choice-btn ${isWrong ? "wrong" : ""}" data-choice="${c.id}" type="button">
            ${c.text}
          </button>
        `;
      }).join("");
      const fbHtml = state.diagnoseFeedback ? `<div class="feedback-note">${state.diagnoseFeedback}</div>` : "";
      return `
      <h2 class="panel-heading">
        <span>Spot the Confounder</span>
        <span style="font-size:12px;color:var(--amber);">DIAGNOSTIC</span>
      </h2>
      <div class="claim-box">
        <strong>Naive Claim Under Review</strong>
        ${state.level.naiveClaim}
      </div>
      <p class="panel-desc">${state.level.diagnosePrompt}</p>
      <div class="choice-list">
        ${choicesHtml}
      </div>
      ${fbHtml}
    `;
    }
    buildSetupPanel(state) {
      const lvl = state.level;
      const checks = evaluateSetupChecks(lvl, state.plots, state.blindEnabled);
      const bioCount = state.plots.filter((p) => p.assignment === "bio").length;
      const ctrlCount = state.plots.filter(
        (p) => p.assignment === (lvl.requiresPlacebo ? "placebo" : "control")
      ).length;
      const ctrlTool = lvl.requiresPlacebo ? "placebo" : "control";
      const ctrlLabel = lvl.requiresPlacebo ? `Placebo (${ctrlCount})` : `Control (${ctrlCount})`;
      const blockToolsHtml = lvl.requiresBlocking ? `
        <div>
          <div class="tool-section-label">1. Homogeneous Blocks (Tap Plots or Auto)</div>
          <div class="tool-grid three">
            <button class="tool-btn ${state.activeTool === "blockA" ? "active" : ""}" data-tool="blockA" type="button">
              <span class="tool-dot" style="background:#f59e0b"></span>Blk A
            </button>
            <button class="tool-btn ${state.activeTool === "blockB" ? "active" : ""}" data-tool="blockB" type="button">
              <span class="tool-dot" style="background:#0ea5e9"></span>Blk B
            </button>
            <button class="tool-btn ${state.activeTool === "blockC" ? "active" : ""}" data-tool="blockC" type="button">
              <span class="tool-dot" style="background:#a855f7"></span>Blk C
            </button>
          </div>
          <button id="btn-auto-block" class="btn-secondary" type="button" style="width:100%;margin-top:6px;">
            Auto-Block by Sun &amp; Soil
          </button>
        </div>
      ` : "";
      const blindToggleHtml = lvl.requiresBlinding ? `
        <button id="btn-toggle-blind" class="toggle-row ${state.blindEnabled ? "active" : ""}" type="button">
          <span class="toggle-label">Double-Blind Coding</span>
          <span class="toggle-pill">${state.blindEnabled ? "BLIND ON" : "OFF"}</span>
        </button>
      ` : "";
      const checkRow = (done, label) => `
      <div class="check-item ${done ? "done" : ""}">
        <span class="check-badge">${done ? "\u2713" : "\xB7"}</span>
        <span>${label}</span>
      </div>
    `;
      const checklistHtml = `
      <div class="checklist">
        ${lvl.requiresBlocking ? checkRow(checks.blocksHomogeneous, "Homogeneous Sun+Soil Blocks (A, B, C)") : ""}
        ${lvl.requiresPlacebo ? checkRow(checks.placeboUsed, "Placebo Mist Control Group Assigned") : ""}
        ${lvl.requiresBlinding ? checkRow(checks.blinded, "Double-Blind Coding Enabled") : ""}
        ${checkRow(checks.randomizedOrBalanced, "Balanced / Randomized Across Zones")}
        ${checkRow(checks.replicated, `Replication (\u2265${lvl.minReplicatesPerGroup} plots/group${lvl.requiresBlocking ? "/block" : ""})`)}
      </div>
    `;
      const canRun = bioCount > 0 && ctrlCount > 0;
      return `
      <h2 class="panel-heading">
        <span>Assignment Board</span>
        <span style="font-size:12px;color:var(--teal-bright);">${lvl.conceptTag}</span>
      </h2>
      ${blockToolsHtml}
      <div>
        <div class="tool-section-label">${lvl.requiresBlocking ? "2. " : ""}Tap Plots to Assign Group</div>
        <div class="tool-grid">
          <button class="tool-btn ${state.activeTool === "bio" ? "active" : ""}" data-tool="bio" type="button">
            <span class="tool-dot" style="background:#10b981"></span>Bio-Fert (${bioCount})
          </button>
          <button class="tool-btn ${state.activeTool === ctrlTool ? "active" : ""}" data-tool="${ctrlTool}" type="button">
            <span class="tool-dot" style="background:${lvl.requiresPlacebo ? "#0284c7" : "#64748b"}"></span>${ctrlLabel}
          </button>
        </div>
      </div>
      ${blindToggleHtml}
      ${checklistHtml}
      <div class="action-row">
        <button id="btn-randomize" class="btn-secondary" type="button">
          Randomize
        </button>
        <button id="btn-run-trial" class="btn-primary" type="button" ${canRun ? "" : "disabled"} style="padding:10px 14px;font-size:15px;">
          Run Trial
        </button>
      </div>
    `;
    }
    buildRunningPanel(state) {
      const pct = Math.min(100, Math.round(state.trialProgress * 100));
      let frostHtml = "";
      if (state.level.hasFrost) {
        const hasDanger = state.activeFrostRows.length > 0;
        const hasWarn = state.warningFrostRows.length > 0;
        const alertText = hasDanger ? `FROST WAVE ACTIVE on Row ${state.activeFrostRows.map((r) => r + 1).join(", ")}! Activate Heater NOW!` : hasWarn ? `Frost Incoming on Row ${state.warningFrostRows.map((r) => r + 1).join(", ")} \u2014 get ready!` : "Greenhouse temperature stable. Watch for frost alerts!";
        const heaterBtns = state.heaters.map((h) => {
          const isHot = h.activeRemaining > 0;
          const onCd = !isHot && h.cooldownRemaining > 0;
          const status = isHot ? `WARM (${h.activeRemaining.toFixed(1)}s)` : onCd ? `COOLING (${h.cooldownRemaining.toFixed(1)}s)` : "ACTIVATE";
          return `
            <button class="heater-btn ${isHot ? "hot" : ""}" data-heater-row="${h.row}" type="button" ${isHot || onCd ? "disabled" : ""}>
              <span>Row ${h.row + 1} Heater</span>
              <span>${status}</span>
            </button>
          `;
        }).join("");
        frostHtml = `
        <div class="frost-alert ${hasDanger ? "danger" : ""}">
          <strong>Thermal Defense</strong><br />
          ${alertText}
        </div>
        <div class="heater-btn-list">
          ${heaterBtns}
        </div>
      `;
      } else {
        frostHtml = `
        <p class="panel-desc">
          ${state.blindEnabled ? "Double-Blind misting protocol active \u2014 evaluators cannot see group labels." : "Applying assigned treatments and measuring botanical growth..."}
        </p>
      `;
      }
      return `
      <h2 class="panel-heading">
        <span>Live Trial Simulation</span>
        <span style="font-size:13px;color:var(--emerald);">${pct}%</span>
      </h2>
      <div class="progress-track">
        <div class="progress-fill" style="width:${pct}%"></div>
      </div>
      ${frostHtml}
    `;
    }
    buildResultsPanel(state, res) {
      const maxYield = Math.max(18, res.bioMean, res.controlMean);
      const bioPct = Math.round(res.bioMean / maxYield * 100);
      const ctrlPct = Math.round(res.controlMean / maxYield * 100);
      const ctrlName = state.level.requiresPlacebo ? "Placebo Mist" : "Control";
      const isFinal = state.level.index === 3;
      const pText = res.pValue < 1e-3 ? "p < 0.001" : `p = ${res.pValue.toFixed(3)}`;
      const ctaHtml = res.valid ? isFinal ? `<button id="btn-festival" class="btn-primary" type="button" style="width:100%;font-size:15px;">ENTER CROP FESTIVAL!</button>` : `<button id="btn-next-level" class="btn-primary" type="button" style="width:100%;font-size:15px;">NEXT TRIAL &rarr;</button>` : `<button id="btn-retry-setup" class="btn-primary" type="button" style="width:100%;font-size:15px;">REFINE DESIGN</button>`;
      return `
      <h2 class="panel-heading">
        <span>Trial Data Report</span>
        <span style="font-size:12px;color:${res.valid ? "var(--emerald)" : "var(--crimson)"};">${res.valid ? "VALID" : "INVALID"}</span>
      </h2>
      <div class="chart-card">
        <div class="bar-row">
          <div class="bar-header">
            <span>Bio-Fertilizer Mean</span>
            <span style="color:var(--emerald);">${res.bioMean.toFixed(1)} kg</span>
          </div>
          <div class="bar-track"><div class="bar-fill bio" style="width:${bioPct}%"></div></div>
        </div>
        <div class="bar-row">
          <div class="bar-header">
            <span>${ctrlName} Mean</span>
            <span style="color:var(--sky);">${res.controlMean.toFixed(1)} kg</span>
          </div>
          <div class="bar-track"><div class="bar-fill ${state.level.requiresPlacebo ? "placebo" : "ctrl"}" style="width:${ctrlPct}%"></div></div>
        </div>
      </div>
      <div class="stat-grid">
        <div class="stat-box">
          <div class="stat-label">Yield Lift</div>
          <div class="stat-val">${res.diffKg >= 0 ? "+" : ""}${res.diffKg.toFixed(1)} kg</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Significance</div>
          <div class="stat-val">${pText}</div>
        </div>
      </div>
      <div class="verdict-banner ${res.valid ? "valid" : "invalid"}">
        <div class="verdict-title">${res.verdictTitle}</div>
        <div>${res.verdictReason}</div>
      </div>
      <div class="action-row">
        ${ctaHtml}
      </div>
    `;
    }
    bindPlayingEvents(_state) {
      this.root.querySelector("#btn-mute")?.addEventListener("click", () => this.handlers.onToggleMute());
      this.root.querySelectorAll("[data-choice]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.choice;
          if (id) this.handlers.onSelectChoice(id);
        });
      });
      this.root.querySelectorAll("[data-tool]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const t = btn.dataset.tool;
          if (t) this.handlers.onSelectTool(t);
        });
      });
      this.root.querySelector("#btn-toggle-blind")?.addEventListener("click", () => this.handlers.onToggleBlind());
      this.root.querySelector("#btn-auto-block")?.addEventListener("click", () => this.handlers.onAutoBlock());
      this.root.querySelector("#btn-randomize")?.addEventListener("click", () => this.handlers.onRandomize());
      this.root.querySelector("#btn-run-trial")?.addEventListener("click", () => this.handlers.onRunTrial());
      this.root.querySelector("#btn-retry-setup")?.addEventListener("click", () => this.handlers.onRetrySetup());
      this.root.querySelector("#btn-next-level")?.addEventListener("click", () => this.handlers.onNextLevel());
      this.root.querySelector("#btn-festival")?.addEventListener("click", () => this.handlers.onEnterFestival());
      this.root.querySelectorAll("[data-heater-row]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const row = Number(btn.dataset.heaterRow);
          if (!Number.isNaN(row)) this.handlers.onActivateHeater(row);
        });
      });
    }
  };

  // src/main.ts
  async function bootstrap() {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    sound.init().catch(() => {
    });
    const uiLayer = document.getElementById("ui-layer");
    const phaserParent = document.getElementById("phaser-container");
    if (!uiLayer || !phaserParent) return;
    const scene = new GreenhouseScene();
    const ui = new LabUI(uiLayer, {
      onStartGame: () => scene.startGame(),
      onSelectChoice: (id) => scene.selectDiagnosticChoice(id),
      onSelectTool: (tool) => scene.selectTool(tool),
      onToggleBlind: () => scene.toggleBlind(),
      onAutoBlock: () => scene.autoBlock(),
      onRandomize: () => scene.randomizePlots(),
      onRunTrial: () => scene.runTrial(),
      onActivateHeater: (row) => scene.activateHeater(row),
      onRetrySetup: () => scene.retrySetup(),
      onNextLevel: () => scene.nextLevel(),
      onEnterFestival: () => scene.enterFestival(),
      onPlayAgain: () => scene.startGame(),
      onToggleMute: () => {
        sound.toggleMute();
        ui.render(scene.getUIState(), true);
      }
    });
    scene.setStateListener((uiState, force) => {
      ui.render(uiState, force);
      syncWindowHandle();
    });
    const config = {
      type: import_phaser2.default.AUTO,
      parent: phaserParent,
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: "#d8e6de",
      scale: {
        mode: import_phaser2.default.Scale.RESIZE,
        autoCenter: import_phaser2.default.Scale.NO_CENTER
      },
      render: {
        mipmapFilter: "LINEAR_MIPMAP_LINEAR",
        antialias: true
      },
      scene: [scene]
    };
    const game = new import_phaser2.default.Game(config);
    game.events.once("ready", () => {
      const canvas = game.canvas;
      if (canvas) {
        canvas.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          scene.pauseSim();
        });
        canvas.addEventListener("webglcontextrestored", () => {
          scene.resumeSim();
        });
      }
    });
    window.addEventListener("keydown", (e) => {
      if (scene.screen === "title" && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        scene.startGame();
        return;
      }
      if (scene.screen === "playing") {
        if (scene.phase === "setup") {
          if (e.key.toLowerCase() === "r") scene.randomizePlots();
          if (e.key.toLowerCase() === "b") scene.toggleBlind();
          if (e.key === "Enter") scene.runTrial();
        } else if (scene.phase === "running" && scene.getCurrentLevel().hasFrost) {
          if (e.key === "1") scene.activateHeater(0);
          if (e.key === "2") scene.activateHeater(1);
          if (e.key === "3") scene.activateHeater(2);
        }
      }
    });
    function buildSnapshot() {
      return {
        screen: scene.screen,
        levelIndex: scene.levelIndex,
        phase: scene.phase,
        score: scene.score,
        lives: 3,
        harvestedCount: scene.harvestedCount,
        totalFestivalPlants: scene.plots.length,
        blindEnabled: scene.blindEnabled,
        trialProgress: scene.getUIState().trialProgress,
        player: {
          activeTool: scene.activeTool,
          levelCleared: scene.levelCleared
        }
      };
    }
    function syncWindowHandle() {
      if (window.game) {
        window.game.state = buildSnapshot();
      }
    }
    window.game = {
      state: buildSnapshot(),
      sim(seconds) {
        const steps = Math.max(1, Math.ceil(seconds / 0.05));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          scene.stepSimulation(dt);
        }
        syncWindowHandle();
      },
      pause() {
        scene.pauseSim();
      },
      resume() {
        scene.resumeSim();
      },
      startGame() {
        scene.startGame();
      },
      selectDiagnostic(choiceId) {
        scene.selectDiagnosticChoice(choiceId);
      },
      randomizePlots() {
        scene.randomizePlots();
      },
      toggleBlind() {
        scene.toggleBlind();
      },
      autoBlock() {
        scene.autoBlock();
      },
      runTrial() {
        scene.runTrial();
      },
      activateHeater(row) {
        scene.activateHeater(row);
      },
      nextLevel() {
        scene.nextLevel();
      },
      enterFestival() {
        scene.enterFestival();
      }
    };
  }
  bootstrap();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLWRjWlFzci9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uL3NyYy9tYWluLnRzIiwgIi4uL3NyYy9zY2VuZXMvR3JlZW5ob3VzZVNjZW5lLnRzIiwgIi4uL3NyYy9sZXZlbHMudHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9zb3VuZC50cyIsICIuLi9zcmMvdWkudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIm1vZHVsZS5leHBvcnRzID0gZ2xvYmFsVGhpcy5QaGFzZXI7XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgR3JlZW5ob3VzZVNjZW5lIH0gZnJvbSAnLi9zY2VuZXMvR3JlZW5ob3VzZVNjZW5lJztcbmltcG9ydCB7IHNvdW5kIH0gZnJvbSAnLi9zb3VuZCc7XG5pbXBvcnQgeyBHYW1lU25hcHNob3QgfSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IExhYlVJIH0gZnJvbSAnLi91aSc7XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3RzdHJhcCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgLy8gRW5zdXJlIG9mZmxpbmUgQGZvbnQtZmFjZSBmb250cyBhcmUgcmVhZHkgYmVmb3JlIGNhbnZhcyB0ZXh0IGRyYXdzXG4gIGlmIChkb2N1bWVudC5mb250cyAmJiBkb2N1bWVudC5mb250cy5yZWFkeSkge1xuICAgIGF3YWl0IGRvY3VtZW50LmZvbnRzLnJlYWR5O1xuICB9XG5cbiAgLy8gS2ljayBvZmYgYXVkaW8gYXNzZXQgcHJlbG9hZGluZyBpbiBiYWNrZ3JvdW5kXG4gIHNvdW5kLmluaXQoKS5jYXRjaCgoKSA9PiB7fSk7XG5cbiAgY29uc3QgdWlMYXllciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd1aS1sYXllcicpO1xuICBjb25zdCBwaGFzZXJQYXJlbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGhhc2VyLWNvbnRhaW5lcicpO1xuICBpZiAoIXVpTGF5ZXIgfHwgIXBoYXNlclBhcmVudCkgcmV0dXJuO1xuXG4gIGNvbnN0IHNjZW5lID0gbmV3IEdyZWVuaG91c2VTY2VuZSgpO1xuXG4gIGNvbnN0IHVpID0gbmV3IExhYlVJKHVpTGF5ZXIsIHtcbiAgICBvblN0YXJ0R2FtZTogKCkgPT4gc2NlbmUuc3RhcnRHYW1lKCksXG4gICAgb25TZWxlY3RDaG9pY2U6IChpZCkgPT4gc2NlbmUuc2VsZWN0RGlhZ25vc3RpY0Nob2ljZShpZCksXG4gICAgb25TZWxlY3RUb29sOiAodG9vbCkgPT4gc2NlbmUuc2VsZWN0VG9vbCh0b29sKSxcbiAgICBvblRvZ2dsZUJsaW5kOiAoKSA9PiBzY2VuZS50b2dnbGVCbGluZCgpLFxuICAgIG9uQXV0b0Jsb2NrOiAoKSA9PiBzY2VuZS5hdXRvQmxvY2soKSxcbiAgICBvblJhbmRvbWl6ZTogKCkgPT4gc2NlbmUucmFuZG9taXplUGxvdHMoKSxcbiAgICBvblJ1blRyaWFsOiAoKSA9PiBzY2VuZS5ydW5UcmlhbCgpLFxuICAgIG9uQWN0aXZhdGVIZWF0ZXI6IChyb3cpID0+IHNjZW5lLmFjdGl2YXRlSGVhdGVyKHJvdyksXG4gICAgb25SZXRyeVNldHVwOiAoKSA9PiBzY2VuZS5yZXRyeVNldHVwKCksXG4gICAgb25OZXh0TGV2ZWw6ICgpID0+IHNjZW5lLm5leHRMZXZlbCgpLFxuICAgIG9uRW50ZXJGZXN0aXZhbDogKCkgPT4gc2NlbmUuZW50ZXJGZXN0aXZhbCgpLFxuICAgIG9uUGxheUFnYWluOiAoKSA9PiBzY2VuZS5zdGFydEdhbWUoKSxcbiAgICBvblRvZ2dsZU11dGU6ICgpID0+IHtcbiAgICAgIHNvdW5kLnRvZ2dsZU11dGUoKTtcbiAgICAgIHVpLnJlbmRlcihzY2VuZS5nZXRVSVN0YXRlKCksIHRydWUpO1xuICAgIH0sXG4gIH0pO1xuXG4gIHNjZW5lLnNldFN0YXRlTGlzdGVuZXIoKHVpU3RhdGUsIGZvcmNlKSA9PiB7XG4gICAgdWkucmVuZGVyKHVpU3RhdGUsIGZvcmNlKTtcbiAgICBzeW5jV2luZG93SGFuZGxlKCk7XG4gIH0pO1xuXG4gIGNvbnN0IGNvbmZpZzogUGhhc2VyLlR5cGVzLkNvcmUuR2FtZUNvbmZpZyA9IHtcbiAgICB0eXBlOiBQaGFzZXIuQVVUTyxcbiAgICBwYXJlbnQ6IHBoYXNlclBhcmVudCxcbiAgICB3aWR0aDogd2luZG93LmlubmVyV2lkdGgsXG4gICAgaGVpZ2h0OiB3aW5kb3cuaW5uZXJIZWlnaHQsXG4gICAgYmFja2dyb3VuZENvbG9yOiAnI2Q4ZTZkZScsXG4gICAgc2NhbGU6IHtcbiAgICAgIG1vZGU6IFBoYXNlci5TY2FsZS5SRVNJWkUsXG4gICAgICBhdXRvQ2VudGVyOiBQaGFzZXIuU2NhbGUuTk9fQ0VOVEVSLFxuICAgIH0sXG4gICAgcmVuZGVyOiB7XG4gICAgICBtaXBtYXBGaWx0ZXI6ICdMSU5FQVJfTUlQTUFQX0xJTkVBUicsXG4gICAgICBhbnRpYWxpYXM6IHRydWUsXG4gICAgfSxcbiAgICBzY2VuZTogW3NjZW5lXSxcbiAgfTtcblxuICBjb25zdCBnYW1lID0gbmV3IFBoYXNlci5HYW1lKGNvbmZpZyk7XG5cbiAgLy8gSGFuZGxlIFdlYkdMIGNvbnRleHQgbG9zcyBncmFjZWZ1bGx5XG4gIGdhbWUuZXZlbnRzLm9uY2UoJ3JlYWR5JywgKCkgPT4ge1xuICAgIGNvbnN0IGNhbnZhcyA9IGdhbWUuY2FudmFzO1xuICAgIGlmIChjYW52YXMpIHtcbiAgICAgIGNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCd3ZWJnbGNvbnRleHRsb3N0JywgKGUpID0+IHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBzY2VuZS5wYXVzZVNpbSgpO1xuICAgICAgfSk7XG4gICAgICBjYW52YXMuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0cmVzdG9yZWQnLCAoKSA9PiB7XG4gICAgICAgIHNjZW5lLnJlc3VtZVNpbSgpO1xuICAgICAgfSk7XG4gICAgfVxuICB9KTtcblxuICAvLyBDb252ZW5pZW50IGtleWJvYXJkIHNob3J0Y3V0cyBmb3IgZGVza3RvcCAmIHBsYXl0ZXN0aW5nXG4gIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICBpZiAoc2NlbmUuc2NyZWVuID09PSAndGl0bGUnICYmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSkge1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgc2NlbmUuc3RhcnRHYW1lKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChzY2VuZS5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgaWYgKHNjZW5lLnBoYXNlID09PSAnc2V0dXAnKSB7XG4gICAgICAgIGlmIChlLmtleS50b0xvd2VyQ2FzZSgpID09PSAncicpIHNjZW5lLnJhbmRvbWl6ZVBsb3RzKCk7XG4gICAgICAgIGlmIChlLmtleS50b0xvd2VyQ2FzZSgpID09PSAnYicpIHNjZW5lLnRvZ2dsZUJsaW5kKCk7XG4gICAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJykgc2NlbmUucnVuVHJpYWwoKTtcbiAgICAgIH0gZWxzZSBpZiAoc2NlbmUucGhhc2UgPT09ICdydW5uaW5nJyAmJiBzY2VuZS5nZXRDdXJyZW50TGV2ZWwoKS5oYXNGcm9zdCkge1xuICAgICAgICBpZiAoZS5rZXkgPT09ICcxJykgc2NlbmUuYWN0aXZhdGVIZWF0ZXIoMCk7XG4gICAgICAgIGlmIChlLmtleSA9PT0gJzInKSBzY2VuZS5hY3RpdmF0ZUhlYXRlcigxKTtcbiAgICAgICAgaWYgKGUua2V5ID09PSAnMycpIHNjZW5lLmFjdGl2YXRlSGVhdGVyKDIpO1xuICAgICAgfVxuICAgIH1cbiAgfSk7XG5cbiAgZnVuY3Rpb24gYnVpbGRTbmFwc2hvdCgpOiBHYW1lU25hcHNob3Qge1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW46IHNjZW5lLnNjcmVlbixcbiAgICAgIGxldmVsSW5kZXg6IHNjZW5lLmxldmVsSW5kZXgsXG4gICAgICBwaGFzZTogc2NlbmUucGhhc2UsXG4gICAgICBzY29yZTogc2NlbmUuc2NvcmUsXG4gICAgICBsaXZlczogMyxcbiAgICAgIGhhcnZlc3RlZENvdW50OiBzY2VuZS5oYXJ2ZXN0ZWRDb3VudCxcbiAgICAgIHRvdGFsRmVzdGl2YWxQbGFudHM6IHNjZW5lLnBsb3RzLmxlbmd0aCxcbiAgICAgIGJsaW5kRW5hYmxlZDogc2NlbmUuYmxpbmRFbmFibGVkLFxuICAgICAgdHJpYWxQcm9ncmVzczogc2NlbmUuZ2V0VUlTdGF0ZSgpLnRyaWFsUHJvZ3Jlc3MsXG4gICAgICBwbGF5ZXI6IHtcbiAgICAgICAgYWN0aXZlVG9vbDogc2NlbmUuYWN0aXZlVG9vbCxcbiAgICAgICAgbGV2ZWxDbGVhcmVkOiBzY2VuZS5sZXZlbENsZWFyZWQsXG4gICAgICB9LFxuICAgIH07XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jV2luZG93SGFuZGxlKCk6IHZvaWQge1xuICAgIGlmICh3aW5kb3cuZ2FtZSkge1xuICAgICAgd2luZG93LmdhbWUuc3RhdGUgPSBidWlsZFNuYXBzaG90KCk7XG4gICAgfVxuICB9XG5cbiAgd2luZG93LmdhbWUgPSB7XG4gICAgc3RhdGU6IGJ1aWxkU25hcHNob3QoKSxcbiAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGguY2VpbChzZWNvbmRzIC8gMC4wNSkpO1xuICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgc2NlbmUuc3RlcFNpbXVsYXRpb24oZHQpO1xuICAgICAgfVxuICAgICAgc3luY1dpbmRvd0hhbmRsZSgpO1xuICAgIH0sXG4gICAgcGF1c2UoKSB7XG4gICAgICBzY2VuZS5wYXVzZVNpbSgpO1xuICAgIH0sXG4gICAgcmVzdW1lKCkge1xuICAgICAgc2NlbmUucmVzdW1lU2ltKCk7XG4gICAgfSxcbiAgICBzdGFydEdhbWUoKSB7XG4gICAgICBzY2VuZS5zdGFydEdhbWUoKTtcbiAgICB9LFxuICAgIHNlbGVjdERpYWdub3N0aWMoY2hvaWNlSWQ6IHN0cmluZykge1xuICAgICAgc2NlbmUuc2VsZWN0RGlhZ25vc3RpY0Nob2ljZShjaG9pY2VJZCk7XG4gICAgfSxcbiAgICByYW5kb21pemVQbG90cygpIHtcbiAgICAgIHNjZW5lLnJhbmRvbWl6ZVBsb3RzKCk7XG4gICAgfSxcbiAgICB0b2dnbGVCbGluZCgpIHtcbiAgICAgIHNjZW5lLnRvZ2dsZUJsaW5kKCk7XG4gICAgfSxcbiAgICBhdXRvQmxvY2soKSB7XG4gICAgICBzY2VuZS5hdXRvQmxvY2soKTtcbiAgICB9LFxuICAgIHJ1blRyaWFsKCkge1xuICAgICAgc2NlbmUucnVuVHJpYWwoKTtcbiAgICB9LFxuICAgIGFjdGl2YXRlSGVhdGVyKHJvdzogbnVtYmVyKSB7XG4gICAgICBzY2VuZS5hY3RpdmF0ZUhlYXRlcihyb3cpO1xuICAgIH0sXG4gICAgbmV4dExldmVsKCkge1xuICAgICAgc2NlbmUubmV4dExldmVsKCk7XG4gICAgfSxcbiAgICBlbnRlckZlc3RpdmFsKCkge1xuICAgICAgc2NlbmUuZW50ZXJGZXN0aXZhbCgpO1xuICAgIH0sXG4gIH07XG59XG5cbmJvb3RzdHJhcCgpO1xuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IGNyZWF0ZUluaXRpYWxQbG90cywgTEVWRUxTLCBzaW11bGF0ZVRyaWFsUmVzdWx0IH0gZnJvbSAnLi4vbGV2ZWxzJztcbmltcG9ydCB7IHNvdW5kIH0gZnJvbSAnLi4vc291bmQnO1xuaW1wb3J0IHtcbiAgQmxvY2tJZCxcbiAgR2FtZVNjcmVlbixcbiAgSGVhdGVyU3RhdGUsXG4gIExldmVsQ29uZmlnLFxuICBMZXZlbFBoYXNlLFxuICBQbG90U3RhdGUsXG4gIFRvb2xNb2RlLFxuICBUcmlhbFJlc3VsdCxcbn0gZnJvbSAnLi4vdHlwZXMnO1xuaW1wb3J0IHsgVUlTdGF0ZSB9IGZyb20gJy4uL3VpJztcblxuaW50ZXJmYWNlIFBsb3RWaXN1YWwge1xuICBjb250YWluZXI6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHN1bkJnOiBQaGFzZXIuR2FtZU9iamVjdHMuUmVjdGFuZ2xlO1xuICBibG9ja0ZyYW1lOiBQaGFzZXIuR2FtZU9iamVjdHMuUmVjdGFuZ2xlO1xuICBzb2lsU3ByaXRlOiBQaGFzZXIuR2FtZU9iamVjdHMuU3ByaXRlO1xuICBwbGFudFNwcml0ZTogUGhhc2VyLkdhbWVPYmplY3RzLlNwcml0ZTtcbiAgZnJvc3RTcHJpdGU6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgYXNzaWduSWNvbjogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICB0b3BUYWc6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBib3R0b21UYWc6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICB5aWVsZFRhZzogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHdhcm5SaW5nOiBQaGFzZXIuR2FtZU9iamVjdHMuUmVjdGFuZ2xlO1xufVxuXG5pbnRlcmZhY2UgSGVhdGVyVmlzdWFsIHtcbiAgcm93OiBudW1iZXI7XG4gIGNvbnRhaW5lcjogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgYXVyYTogUGhhc2VyLkdhbWVPYmplY3RzLkFyYztcbiAgc3ByaXRlOiBQaGFzZXIuR2FtZU9iamVjdHMuU3ByaXRlO1xuICBsYWJlbDogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG59XG5cbmNvbnN0IEJMT0NLX0NPTE9SUzogUmVjb3JkPEJsb2NrSWQsIG51bWJlcj4gPSB7XG4gIG5vbmU6IDB4OTRhM2I4LFxuICBBOiAweGY1OWUwYixcbiAgQjogMHgwZWE1ZTksXG4gIEM6IDB4YTg1NWY3LFxufTtcblxuZXhwb3J0IGNsYXNzIEdyZWVuaG91c2VTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHByaXZhdGUgYmdJbWFnZSE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSBzdW5PdmVybGF5R3JhcGhpY3MhOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgcGxvdFZpc3VhbHM6IFBsb3RWaXN1YWxbXSA9IFtdO1xuICBwcml2YXRlIGhlYXRlclZpc3VhbHM6IEhlYXRlclZpc3VhbFtdID0gW107XG4gIHByaXZhdGUgY29uZmV0dGlFbWl0dGVyPzogUGhhc2VyLkdhbWVPYmplY3RzLlBhcnRpY2xlcy5QYXJ0aWNsZUVtaXR0ZXI7XG5cbiAgLy8gR2FtZSBzdGF0ZVxuICBwdWJsaWMgc2NyZWVuOiBHYW1lU2NyZWVuID0gJ3RpdGxlJztcbiAgcHVibGljIGxldmVsSW5kZXggPSAwO1xuICBwdWJsaWMgcGhhc2U6IExldmVsUGhhc2UgPSAnZGlhZ25vc2UnO1xuICBwdWJsaWMgcGxvdHM6IFBsb3RTdGF0ZVtdID0gW107XG4gIHB1YmxpYyBhY3RpdmVUb29sOiBUb29sTW9kZSA9ICdiaW8nO1xuICBwdWJsaWMgYmxpbmRFbmFibGVkID0gZmFsc2U7XG4gIHB1YmxpYyBzY29yZSA9IDA7XG4gIHB1YmxpYyBsZXZlbENsZWFyZWQgPSAwO1xuICBwdWJsaWMgZGlhZ25vc2VGZWVkYmFjayA9ICcnO1xuICBwdWJsaWMgd3JvbmdDaG9pY2VJZHM6IHN0cmluZ1tdID0gW107XG4gIHB1YmxpYyB0cmlhbEVsYXBzZWQgPSAwO1xuICBwdWJsaWMgaGVhdGVyczogSGVhdGVyU3RhdGVbXSA9IFtdO1xuICBwdWJsaWMgcmVzdWx0OiBUcmlhbFJlc3VsdCB8IG51bGwgPSBudWxsO1xuICBwdWJsaWMgaGFydmVzdGVkQ291bnQgPSAwO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIHRyaWdnZXJlZEZyb3N0V2F2ZXMgPSBuZXcgU2V0PG51bWJlcj4oKTtcbiAgcHJpdmF0ZSBzd2F5VGltZSA9IDA7XG5cbiAgcHJpdmF0ZSBvblN0YXRlQ2hhbmdlZD86ICh1aVN0YXRlOiBVSVN0YXRlLCBmb3JjZT86IGJvb2xlYW4pID0+IHZvaWQ7XG4gIHByaXZhdGUgcmVzaXplSGFuZGxlcj86IChnYW1lU2l6ZTogUGhhc2VyLlN0cnVjdHMuU2l6ZSkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcignR3JlZW5ob3VzZVNjZW5lJyk7XG4gIH1cblxuICBwdWJsaWMgc2V0U3RhdGVMaXN0ZW5lcihjYjogKHVpU3RhdGU6IFVJU3RhdGUsIGZvcmNlPzogYm9vbGVhbikgPT4gdm9pZCk6IHZvaWQge1xuICAgIHRoaXMub25TdGF0ZUNoYW5nZWQgPSBjYjtcbiAgfVxuXG4gIHByZWxvYWQoKTogdm9pZCB7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdncmVlbmhvdXNlX2JnJywgJ2Fzc2V0cy9iYWNrZ3JvdW5kcy9ncmVlbmhvdXNlX2JnLnBuZycpO1xuICAgIHRoaXMubG9hZC5zcHJpdGVzaGVldCgnc29pbF9wbG90cycsICdhc3NldHMvc3ByaXRlcy9zb2lsX3Bsb3RzXzJ4MS5wbmcnLCB7XG4gICAgICBmcmFtZVdpZHRoOiAyNTYsXG4gICAgICBmcmFtZUhlaWdodDogMjU2LFxuICAgIH0pO1xuICAgIHRoaXMubG9hZC5zcHJpdGVzaGVldCgncGxhbnRfc3RhZ2VzJywgJ2Fzc2V0cy9zcHJpdGVzL3BsYW50X3N0YWdlc180eDEucG5nJywge1xuICAgICAgZnJhbWVXaWR0aDogMTAyNCxcbiAgICAgIGZyYW1lSGVpZ2h0OiAxMDI0LFxuICAgIH0pO1xuICAgIHRoaXMubG9hZC5zcHJpdGVzaGVldCgnbGFiX2hlYXRlcicsICdhc3NldHMvc3ByaXRlcy9sYWJfaGVhdGVyXzJ4MS5wbmcnLCB7XG4gICAgICBmcmFtZVdpZHRoOiAyNTYsXG4gICAgICBmcmFtZUhlaWdodDogMjU2LFxuICAgIH0pO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnYmlvX2ZsYXNrJywgJ2Fzc2V0cy9zcHJpdGVzL2Jpb19mbGFzay5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ3BsYWNlYm9fdmlhbCcsICdhc3NldHMvc3ByaXRlcy9wbGFjZWJvX3ZpYWwucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdmcm9zdF9jcnlzdGFsJywgJ2Fzc2V0cy9zcHJpdGVzL2Zyb3N0X2NyeXN0YWwucG5nJyk7XG4gIH1cblxuICBjcmVhdGUoKTogdm9pZCB7XG4gICAgLy8gUmVzZXQgcGVyLXJ1biBmbGFncyBjbGVhbmx5IG9uIHNjZW5lIGNyZWF0ZS9yZXN0YXJ0XG4gICAgdGhpcy5wYXVzZWQgPSBmYWxzZTtcbiAgICB0aGlzLnBsb3RWaXN1YWxzID0gW107XG4gICAgdGhpcy5oZWF0ZXJWaXN1YWxzID0gW107XG4gICAgdGhpcy50cmlnZ2VyZWRGcm9zdFdhdmVzLmNsZWFyKCk7XG5cbiAgICBpZiAoIXRoaXMudGV4dHVyZXMuZXhpc3RzKCdzcGFya2xlX2RvdCcpKSB7XG4gICAgICBjb25zdCBnID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICAgIGcuZmlsbFN0eWxlKDB4ZmZmZmZmLCAxKTtcbiAgICAgIGcuZmlsbENpcmNsZSg4LCA4LCA4KTtcbiAgICAgIGcuZ2VuZXJhdGVUZXh0dXJlKCdzcGFya2xlX2RvdCcsIDE2LCAxNik7XG4gICAgICBnLmRlc3Ryb3koKTtcbiAgICB9XG5cbiAgICB0aGlzLmJnSW1hZ2UgPSB0aGlzLmFkZC5pbWFnZSgwLCAwLCAnZ3JlZW5ob3VzZV9iZycpLnNldE9yaWdpbigwLjUsIDAuNSkuc2V0RGVwdGgoMCk7XG4gICAgdGhpcy5zdW5PdmVybGF5R3JhcGhpY3MgPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDEpO1xuXG4gICAgLy8gTG9hZCBpbml0aWFsIGxldmVsIHByZXZpZXcgYmVoaW5kIHRpdGxlIHNjcmVlblxuICAgIHRoaXMubG9hZExldmVsKDAsIGZhbHNlKTtcbiAgICB0aGlzLnNjcmVlbiA9ICd0aXRsZSc7XG4gICAgdGhpcy5yZWJ1aWxkQm9hcmRWaXN1YWxzKCk7XG4gICAgdGhpcy5sYXlvdXRCb2FyZCh0aGlzLnNjYWxlLndpZHRoLCB0aGlzLnNjYWxlLmhlaWdodCk7XG5cbiAgICB0aGlzLnJlc2l6ZUhhbmRsZXIgPSAoZ2FtZVNpemU6IFBoYXNlci5TdHJ1Y3RzLlNpemUpID0+IHtcbiAgICAgIHRoaXMubGF5b3V0Qm9hcmQoZ2FtZVNpemUud2lkdGgsIGdhbWVTaXplLmhlaWdodCk7XG4gICAgfTtcbiAgICB0aGlzLnNjYWxlLm9uKCdyZXNpemUnLCB0aGlzLnJlc2l6ZUhhbmRsZXIpO1xuXG4gICAgdGhpcy5ldmVudHMub25jZShQaGFzZXIuU2NlbmVzLkV2ZW50cy5TSFVURE9XTiwgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMucmVzaXplSGFuZGxlcikge1xuICAgICAgICB0aGlzLnNjYWxlLm9mZigncmVzaXplJywgdGhpcy5yZXNpemVIYW5kbGVyKTtcbiAgICAgICAgdGhpcy5yZXNpemVIYW5kbGVyID0gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgdGhpcy5lbWl0VUkodHJ1ZSk7XG4gIH1cblxuICBwdWJsaWMgZ2V0Q3VycmVudExldmVsKCk6IExldmVsQ29uZmlnIHtcbiAgICByZXR1cm4gTEVWRUxTW3RoaXMubGV2ZWxJbmRleF0gPz8gTEVWRUxTWzBdO1xuICB9XG5cbiAgcHVibGljIHN0YXJ0R2FtZSgpOiB2b2lkIHtcbiAgICBzb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHNvdW5kLnBsYXkoJ2NsaWNrJyk7XG4gICAgdGhpcy5zY29yZSA9IDA7XG4gICAgdGhpcy5sZXZlbENsZWFyZWQgPSAwO1xuICAgIHRoaXMuaGFydmVzdGVkQ291bnQgPSAwO1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMubG9hZExldmVsKDAsIHRydWUpO1xuICB9XG5cbiAgcHVibGljIGxvYWRMZXZlbChpbmRleDogbnVtYmVyLCBlbWl0ID0gdHJ1ZSk6IHZvaWQge1xuICAgIHRoaXMubGV2ZWxJbmRleCA9IE1hdGgubWF4KDAsIE1hdGgubWluKExFVkVMUy5sZW5ndGggLSAxLCBpbmRleCkpO1xuICAgIGNvbnN0IGx2bCA9IHRoaXMuZ2V0Q3VycmVudExldmVsKCk7XG4gICAgdGhpcy5wbG90cyA9IGNyZWF0ZUluaXRpYWxQbG90cyhsdmwpO1xuICAgIHRoaXMucGhhc2UgPSBsdmwuaGFzRGlhZ25vc2VTdGVwID8gJ2RpYWdub3NlJyA6ICdzZXR1cCc7XG4gICAgdGhpcy5hY3RpdmVUb29sID0gbHZsLnJlcXVpcmVzQmxvY2tpbmcgPyAnYmxvY2tBJyA6ICdiaW8nO1xuICAgIHRoaXMuYmxpbmRFbmFibGVkID0gZmFsc2U7XG4gICAgdGhpcy5kaWFnbm9zZUZlZWRiYWNrID0gJyc7XG4gICAgdGhpcy53cm9uZ0Nob2ljZUlkcyA9IFtdO1xuICAgIHRoaXMudHJpYWxFbGFwc2VkID0gMDtcbiAgICB0aGlzLnJlc3VsdCA9IG51bGw7XG4gICAgdGhpcy50cmlnZ2VyZWRGcm9zdFdhdmVzLmNsZWFyKCk7XG4gICAgdGhpcy5oZWF0ZXJzID0gQXJyYXkuZnJvbSh7IGxlbmd0aDogbHZsLnJvd3MgfSwgKF8sIHJvdykgPT4gKHtcbiAgICAgIHJvdyxcbiAgICAgIGFjdGl2ZVJlbWFpbmluZzogMCxcbiAgICAgIGNvb2xkb3duUmVtYWluaW5nOiAwLFxuICAgIH0pKTtcblxuICAgIHRoaXMuY2xlYXJDb25mZXR0aSgpO1xuICAgIHRoaXMucmVidWlsZEJvYXJkVmlzdWFscygpO1xuICAgIHRoaXMubGF5b3V0Qm9hcmQodGhpcy5zY2FsZS53aWR0aCwgdGhpcy5zY2FsZS5oZWlnaHQpO1xuICAgIGlmIChlbWl0KSB0aGlzLmVtaXRVSSh0cnVlKTtcbiAgfVxuXG4gIHB1YmxpYyBzZWxlY3REaWFnbm9zdGljQ2hvaWNlKGNob2ljZUlkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ2RpYWdub3NlJykgcmV0dXJuO1xuICAgIHNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgY29uc3QgbHZsID0gdGhpcy5nZXRDdXJyZW50TGV2ZWwoKTtcbiAgICBjb25zdCBjaG9pY2UgPSBsdmwuY2hvaWNlcy5maW5kKChjKSA9PiBjLmlkID09PSBjaG9pY2VJZCk7XG4gICAgaWYgKCFjaG9pY2UpIHJldHVybjtcblxuICAgIGlmIChjaG9pY2UuY29ycmVjdCkge1xuICAgICAgc291bmQucGxheSgnc3VjY2VzcycpO1xuICAgICAgdGhpcy5zY29yZSArPSAxNTA7XG4gICAgICB0aGlzLmRpYWdub3NlRmVlZGJhY2sgPSAnJztcbiAgICAgIHRoaXMucGhhc2UgPSAnc2V0dXAnO1xuICAgICAgLy8gUmVzZXQgcGxvdCBncm93dGggdG8gc3Byb3V0IGZvciBjbGVhbiBzZXR1cFxuICAgICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGxvdHMpIHtcbiAgICAgICAgcC5ncm93dGggPSAwLjA4O1xuICAgICAgICBpZiAobHZsLmluZGV4ID09PSAwKSB7XG4gICAgICAgICAgLy8gTGVhdmUgaW5pdGlhbCBjb25mb3VuZGVkIGFzc2lnbm1lbnQgdmlzaWJsZSBzbyBwbGF5ZXIgc2VlcyB3aGF0IHRoZXkncmUgZml4aW5nXG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHRoaXMuc3luY1Bsb3RWaXN1YWxzKCk7XG4gICAgICB0aGlzLmVtaXRVSSh0cnVlKTtcbiAgICB9IGVsc2Uge1xuICAgICAgc291bmQucGxheSgnZXJyb3InKTtcbiAgICAgIGlmICghdGhpcy53cm9uZ0Nob2ljZUlkcy5pbmNsdWRlcyhjaG9pY2VJZCkpIHtcbiAgICAgICAgdGhpcy53cm9uZ0Nob2ljZUlkcy5wdXNoKGNob2ljZUlkKTtcbiAgICAgIH1cbiAgICAgIHRoaXMuZGlhZ25vc2VGZWVkYmFjayA9IGNob2ljZS5mZWVkYmFjaztcbiAgICAgIHRoaXMuZW1pdFVJKHRydWUpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzZWxlY3RUb29sKHRvb2w6IFRvb2xNb2RlKTogdm9pZCB7XG4gICAgc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICBzb3VuZC5wbGF5KCdjbGljaycpO1xuICAgIHRoaXMuYWN0aXZlVG9vbCA9IHRvb2w7XG4gICAgdGhpcy5lbWl0VUkodHJ1ZSk7XG4gIH1cblxuICBwdWJsaWMgdG9nZ2xlQmxpbmQoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdzZXR1cCcpIHJldHVybjtcbiAgICBzb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHRoaXMuYmxpbmRFbmFibGVkID0gIXRoaXMuYmxpbmRFbmFibGVkO1xuICAgIHNvdW5kLnBsYXkoJ2JsaW5kJywgdGhpcy5ibGluZEVuYWJsZWQgPyAxLjA4IDogMC45Mik7XG4gICAgdGhpcy5zeW5jUGxvdFZpc3VhbHMoKTtcbiAgICB0aGlzLmVtaXRVSSh0cnVlKTtcbiAgfVxuXG4gIHB1YmxpYyBhdXRvQmxvY2soKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdzZXR1cCcpIHJldHVybjtcbiAgICBzb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHNvdW5kLnBsYXkoJ2Fzc2lnbicpO1xuICAgIGNvbnN0IGJsb2NrSWRzOiBCbG9ja0lkW10gPSBbJ0EnLCAnQicsICdDJ107XG4gICAgY29uc3Qgc3RyYXRhTWFwID0gbmV3IE1hcDxzdHJpbmcsIEJsb2NrSWQ+KCk7XG4gICAgbGV0IG5leHRJZHggPSAwO1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBsb3RzKSB7XG4gICAgICBjb25zdCBrZXkgPSBgJHtwLnN1bmxpZ2h0fXwke3Auc29pbH1gO1xuICAgICAgaWYgKCFzdHJhdGFNYXAuaGFzKGtleSkpIHtcbiAgICAgICAgc3RyYXRhTWFwLnNldChrZXksIGJsb2NrSWRzW25leHRJZHggJSBibG9ja0lkcy5sZW5ndGhdKTtcbiAgICAgICAgbmV4dElkeCsrO1xuICAgICAgfVxuICAgICAgcC5ibG9jayA9IHN0cmF0YU1hcC5nZXQoa2V5KSA/PyAnQSc7XG4gICAgfVxuICAgIHRoaXMuc3luY1Bsb3RWaXN1YWxzKCk7XG4gICAgdGhpcy5lbWl0VUkodHJ1ZSk7XG4gIH1cblxuICBwdWJsaWMgcmFuZG9taXplUGxvdHMoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdzZXR1cCcpIHJldHVybjtcbiAgICBzb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHNvdW5kLnBsYXkoJ3NodWZmbGUnKTtcbiAgICBjb25zdCBsdmwgPSB0aGlzLmdldEN1cnJlbnRMZXZlbCgpO1xuICAgIGNvbnN0IGN0cmxUeXBlID0gbHZsLnJlcXVpcmVzUGxhY2VibyA/ICdwbGFjZWJvJyA6ICdjb250cm9sJztcblxuICAgIC8vIFN0cmF0aWZpZWQgcmFuZG9taXphdGlvbiB3aXRoaW4gYmxvY2tzIChpZiBibG9ja2VkKSBvciB3aXRoaW4gZW52aXJvbm1lbnRhbCBzdHJhdGFcbiAgICBjb25zdCBncm91cHMgPSBuZXcgTWFwPHN0cmluZywgUGxvdFN0YXRlW10+KCk7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGxvdHMpIHtcbiAgICAgIGNvbnN0IGtleSA9XG4gICAgICAgIGx2bC5yZXF1aXJlc0Jsb2NraW5nICYmIHAuYmxvY2sgIT09ICdub25lJ1xuICAgICAgICAgID8gYGJsazoke3AuYmxvY2t9YFxuICAgICAgICAgIDogYCR7cC5zdW5saWdodH18JHtwLnNvaWx9YDtcbiAgICAgIGNvbnN0IGFyciA9IGdyb3Vwcy5nZXQoa2V5KSA/PyBbXTtcbiAgICAgIGFyci5wdXNoKHApO1xuICAgICAgZ3JvdXBzLnNldChrZXksIGFycik7XG4gICAgfVxuXG4gICAgZm9yIChjb25zdCBncm91cCBvZiBncm91cHMudmFsdWVzKCkpIHtcbiAgICAgIGNvbnN0IHNodWZmbGVkID0gWy4uLmdyb3VwXTtcbiAgICAgIGZvciAobGV0IGkgPSBzaHVmZmxlZC5sZW5ndGggLSAxOyBpID4gMDsgaS0tKSB7XG4gICAgICAgIGNvbnN0IGogPSBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAoaSArIDEpKTtcbiAgICAgICAgW3NodWZmbGVkW2ldLCBzaHVmZmxlZFtqXV0gPSBbc2h1ZmZsZWRbal0sIHNodWZmbGVkW2ldXTtcbiAgICAgIH1cbiAgICAgIGNvbnN0IGhhbGYgPSBNYXRoLmZsb29yKHNodWZmbGVkLmxlbmd0aCAvIDIpO1xuICAgICAgc2h1ZmZsZWQuZm9yRWFjaCgocCwgaWR4KSA9PiB7XG4gICAgICAgIHAuYXNzaWdubWVudCA9IGlkeCA8IGhhbGYgPyAnYmlvJyA6IGN0cmxUeXBlO1xuICAgICAgfSk7XG4gICAgfVxuXG4gICAgLy8gVmlzdWFsIHBvcCBmZWVkYmFja1xuICAgIGZvciAoY29uc3QgcHYgb2YgdGhpcy5wbG90VmlzdWFscykge1xuICAgICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgICAgdGFyZ2V0czogcHYuY29udGFpbmVyLFxuICAgICAgICBzY2FsZVg6IHB2LmNvbnRhaW5lci5zY2FsZVggKiAxLjA3LFxuICAgICAgICBzY2FsZVk6IHB2LmNvbnRhaW5lci5zY2FsZVkgKiAxLjA3LFxuICAgICAgICBkdXJhdGlvbjogMTEwLFxuICAgICAgICB5b3lvOiB0cnVlLFxuICAgICAgICBlYXNlOiAnUXVhZC5lYXNlT3V0JyxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIHRoaXMuc3luY1Bsb3RWaXN1YWxzKCk7XG4gICAgdGhpcy5lbWl0VUkodHJ1ZSk7XG4gIH1cblxuICBwdWJsaWMgcnVuVHJpYWwoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdzZXR1cCcpIHJldHVybjtcbiAgICBzb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHNvdW5kLnBsYXkoJ2dyb3cnKTtcbiAgICB0aGlzLnBoYXNlID0gJ3J1bm5pbmcnO1xuICAgIHRoaXMudHJpYWxFbGFwc2VkID0gMDtcbiAgICB0aGlzLnJlc3VsdCA9IG51bGw7XG4gICAgdGhpcy50cmlnZ2VyZWRGcm9zdFdhdmVzLmNsZWFyKCk7XG5cbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy5wbG90cykge1xuICAgICAgcC5ncm93dGggPSAwLjA1O1xuICAgICAgcC55aWVsZEtnID0gMDtcbiAgICAgIHAuZnJvemVuID0gZmFsc2U7XG4gICAgICBwLmZyb3N0RXhwb3N1cmUgPSAwO1xuICAgIH1cbiAgICBmb3IgKGNvbnN0IGggb2YgdGhpcy5oZWF0ZXJzKSB7XG4gICAgICBoLmFjdGl2ZVJlbWFpbmluZyA9IDA7XG4gICAgICBoLmNvb2xkb3duUmVtYWluaW5nID0gMDtcbiAgICB9XG5cbiAgICB0aGlzLnN5bmNQbG90VmlzdWFscygpO1xuICAgIHRoaXMuZW1pdFVJKHRydWUpO1xuICB9XG5cbiAgcHVibGljIGFjdGl2YXRlSGVhdGVyKHJvdzogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdydW5uaW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IGggPSB0aGlzLmhlYXRlcnMuZmluZCgoeCkgPT4geC5yb3cgPT09IHJvdyk7XG4gICAgaWYgKCFoIHx8IGguYWN0aXZlUmVtYWluaW5nID4gMCB8fCBoLmNvb2xkb3duUmVtYWluaW5nID4gMCkgcmV0dXJuO1xuXG4gICAgc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICBzb3VuZC5wbGF5KCdoZWF0ZXInKTtcbiAgICBoLmFjdGl2ZVJlbWFpbmluZyA9IDQuNjtcbiAgICBoLmNvb2xkb3duUmVtYWluaW5nID0gMDtcblxuICAgIC8vIEltbWVkaWF0ZWx5IG1lbHQgcGFydGlhbCBmcm9zdCBleHBvc3VyZSBvbiB0aGF0IHJvd1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBsb3RzKSB7XG4gICAgICBpZiAocC5yb3cgPT09IHJvdyAmJiAhcC5mcm96ZW4pIHtcbiAgICAgICAgcC5mcm9zdEV4cG9zdXJlID0gTWF0aC5tYXgoMCwgcC5mcm9zdEV4cG9zdXJlIC0gMC41KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBodiA9IHRoaXMuaGVhdGVyVmlzdWFscy5maW5kKCh2KSA9PiB2LnJvdyA9PT0gcm93KTtcbiAgICBpZiAoaHYpIHtcbiAgICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICAgIHRhcmdldHM6IGh2LnNwcml0ZSxcbiAgICAgICAgc2NhbGVYOiBodi5zcHJpdGUuc2NhbGVYICogMS4xNSxcbiAgICAgICAgc2NhbGVZOiBodi5zcHJpdGUuc2NhbGVZICogMS4xNSxcbiAgICAgICAgZHVyYXRpb246IDE0MCxcbiAgICAgICAgeW95bzogdHJ1ZSxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIHRoaXMuc3luY1Bsb3RWaXN1YWxzKCk7XG4gICAgdGhpcy5lbWl0VUkodHJ1ZSk7XG4gIH1cblxuICBwdWJsaWMgcmV0cnlTZXR1cCgpOiB2b2lkIHtcbiAgICBzb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHNvdW5kLnBsYXkoJ2NsaWNrJyk7XG4gICAgdGhpcy5waGFzZSA9ICdzZXR1cCc7XG4gICAgdGhpcy5yZXN1bHQgPSBudWxsO1xuICAgIHRoaXMudHJpYWxFbGFwc2VkID0gMDtcbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy5wbG90cykge1xuICAgICAgcC5ncm93dGggPSAwLjA4O1xuICAgICAgcC5mcm96ZW4gPSBmYWxzZTtcbiAgICAgIHAuZnJvc3RFeHBvc3VyZSA9IDA7XG4gICAgfVxuICAgIHRoaXMuc3luY1Bsb3RWaXN1YWxzKCk7XG4gICAgdGhpcy5lbWl0VUkodHJ1ZSk7XG4gIH1cblxuICBwdWJsaWMgbmV4dExldmVsKCk6IHZvaWQge1xuICAgIHNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgc291bmQucGxheSgnY2xpY2snKTtcbiAgICBpZiAodGhpcy5sZXZlbEluZGV4ICsgMSA8IExFVkVMUy5sZW5ndGgpIHtcbiAgICAgIHRoaXMubG9hZExldmVsKHRoaXMubGV2ZWxJbmRleCArIDEsIHRydWUpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmVudGVyRmVzdGl2YWwoKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgZW50ZXJGZXN0aXZhbCgpOiB2b2lkIHtcbiAgICBzb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHNvdW5kLnBsYXkoJ2ZhbmZhcmUnKTtcbiAgICB0aGlzLnNjcmVlbiA9ICdmZXN0aXZhbCc7XG4gICAgdGhpcy5sZXZlbEluZGV4ID0gMztcbiAgICB0aGlzLnBoYXNlID0gJ3Jlc3VsdHMnO1xuICAgIHRoaXMuaGFydmVzdGVkQ291bnQgPSAwO1xuXG4gICAgLy8gUG9wdWxhdGUgYWxsIDEyIHBsb3RzIHdpdGggcmFkaWFudCBtdXRhbnQgc3VwZXItcGxhbnRzIHJlYWR5IHRvIGhhcnZlc3QhXG4gICAgY29uc3QgbHZsID0gTEVWRUxTWzNdO1xuICAgIHRoaXMucGxvdHMgPSBjcmVhdGVJbml0aWFsUGxvdHMobHZsKS5tYXAoKHApID0+ICh7XG4gICAgICAuLi5wLFxuICAgICAgYXNzaWdubWVudDogJ2JpbycsXG4gICAgICBibG9jazogcC5yb3cgPT09IDAgPyAnQScgOiBwLnJvdyA9PT0gMSA/ICdCJyA6ICdDJyxcbiAgICAgIGdyb3d0aDogMS4wLFxuICAgICAgZnJvemVuOiBmYWxzZSxcbiAgICAgIGhhcnZlc3RlZDogZmFsc2UsXG4gICAgfSkpO1xuXG4gICAgdGhpcy5yZWJ1aWxkQm9hcmRWaXN1YWxzKCk7XG4gICAgdGhpcy5sYXlvdXRCb2FyZCh0aGlzLnNjYWxlLndpZHRoLCB0aGlzLnNjYWxlLmhlaWdodCk7XG4gICAgdGhpcy5zdGFydEZlc3RpdmFsQ29uZmV0dGkoKTtcbiAgICB0aGlzLmVtaXRVSSh0cnVlKTtcbiAgfVxuXG4gIHB1YmxpYyBwYXVzZVNpbSgpOiB2b2lkIHtcbiAgICB0aGlzLnBhdXNlZCA9IHRydWU7XG4gIH1cblxuICBwdWJsaWMgcmVzdW1lU2ltKCk6IHZvaWQge1xuICAgIHRoaXMucGF1c2VkID0gZmFsc2U7XG4gIH1cblxuICBwdWJsaWMgc3RlcFNpbXVsYXRpb24oZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuc3dheVRpbWUgKz0gZHQ7XG5cbiAgICAvLyBTdWJ0bGUgbGl2aW5nIHBsYW50IHN3YXlcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRoaXMucGxvdFZpc3VhbHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IHB2ID0gdGhpcy5wbG90VmlzdWFsc1tpXTtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLnBsb3RzW2ldO1xuICAgICAgaWYgKCFwdiB8fCAhcCkgY29udGludWU7XG4gICAgICBpZiAocC5ncm93dGggPiAwLjI1ICYmICFwLmZyb3plbiAmJiAhcC5oYXJ2ZXN0ZWQpIHtcbiAgICAgICAgcHYucGxhbnRTcHJpdGUuc2V0QW5nbGUoTWF0aC5zaW4odGhpcy5zd2F5VGltZSAqIDIuMSArIGkgKiAwLjcpICogMy41KTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHB2LnBsYW50U3ByaXRlLnNldEFuZ2xlKDApO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMucGhhc2UgIT09ICdydW5uaW5nJykgcmV0dXJuO1xuXG4gICAgY29uc3QgbHZsID0gdGhpcy5nZXRDdXJyZW50TGV2ZWwoKTtcbiAgICB0aGlzLnRyaWFsRWxhcHNlZCA9IE1hdGgubWluKGx2bC50cmlhbER1cmF0aW9uLCB0aGlzLnRyaWFsRWxhcHNlZCArIGR0KTtcbiAgICBjb25zdCBwcm9ncmVzcyA9IHRoaXMudHJpYWxFbGFwc2VkIC8gbHZsLnRyaWFsRHVyYXRpb247XG5cbiAgICAvLyBVcGRhdGUgaGVhdGVyc1xuICAgIGZvciAoY29uc3QgaCBvZiB0aGlzLmhlYXRlcnMpIHtcbiAgICAgIGlmIChoLmFjdGl2ZVJlbWFpbmluZyA+IDApIHtcbiAgICAgICAgaC5hY3RpdmVSZW1haW5pbmcgPSBNYXRoLm1heCgwLCBoLmFjdGl2ZVJlbWFpbmluZyAtIGR0KTtcbiAgICAgICAgaWYgKGguYWN0aXZlUmVtYWluaW5nID09PSAwKSB7XG4gICAgICAgICAgaC5jb29sZG93blJlbWFpbmluZyA9IDIuMDtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChoLmNvb2xkb3duUmVtYWluaW5nID4gMCkge1xuICAgICAgICBoLmNvb2xkb3duUmVtYWluaW5nID0gTWF0aC5tYXgoMCwgaC5jb29sZG93blJlbWFpbmluZyAtIGR0KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBBY3RpdmUgZnJvc3Qgd2F2ZXNcbiAgICBjb25zdCBhY3RpdmVSb3dzID0gdGhpcy5nZXRBY3RpdmVGcm9zdFJvd3MoKTtcbiAgICBsdmwuZnJvc3RXYXZlcy5mb3JFYWNoKCh3LCBpZHgpID0+IHtcbiAgICAgIGlmICh0aGlzLnRyaWFsRWxhcHNlZCA+PSB3LnN0YXJ0VGltZSAmJiAhdGhpcy50cmlnZ2VyZWRGcm9zdFdhdmVzLmhhcyhpZHgpKSB7XG4gICAgICAgIHRoaXMudHJpZ2dlcmVkRnJvc3RXYXZlcy5hZGQoaWR4KTtcbiAgICAgICAgc291bmQucGxheSgnZnJvc3QnKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIC8vIFVwZGF0ZSBwbG90IGdyb3d0aCAmIGZyb3N0IGV4cG9zdXJlXG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGxvdHMpIHtcbiAgICAgIGNvbnN0IHJvd0hlYXRlZCA9IHRoaXMuaGVhdGVycy5zb21lKChoKSA9PiBoLnJvdyA9PT0gcC5yb3cgJiYgaC5hY3RpdmVSZW1haW5pbmcgPiAwKTtcbiAgICAgIGlmIChhY3RpdmVSb3dzLmluY2x1ZGVzKHAucm93KSAmJiAhcm93SGVhdGVkKSB7XG4gICAgICAgIHAuZnJvc3RFeHBvc3VyZSA9IE1hdGgubWluKDEsIHAuZnJvc3RFeHBvc3VyZSArIGR0ICogMC40Mik7XG4gICAgICAgIGlmIChwLmZyb3N0RXhwb3N1cmUgPj0gMSAmJiAhcC5mcm96ZW4pIHtcbiAgICAgICAgICBwLmZyb3plbiA9IHRydWU7XG4gICAgICAgICAgc291bmQucGxheSgnZXJyb3InLCAwLjg1KTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChyb3dIZWF0ZWQpIHtcbiAgICAgICAgcC5mcm9zdEV4cG9zdXJlID0gTWF0aC5tYXgoMCwgcC5mcm9zdEV4cG9zdXJlIC0gZHQgKiAwLjkpO1xuICAgICAgfVxuXG4gICAgICBpZiAoIXAuZnJvemVuKSB7XG4gICAgICAgIHAuZ3Jvd3RoID0gTWF0aC5taW4oMSwgMC4wNSArIHByb2dyZXNzICogMC45NSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy5zeW5jUGxvdFZpc3VhbHMoKTtcbiAgICB0aGlzLmVtaXRVSShmYWxzZSk7XG5cbiAgICBpZiAodGhpcy50cmlhbEVsYXBzZWQgPj0gbHZsLnRyaWFsRHVyYXRpb24pIHtcbiAgICAgIHRoaXMuZmluaXNoVHJpYWwoKTtcbiAgICB9XG4gIH1cblxuICB1cGRhdGUoX3RpbWU6IG51bWJlciwgZGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnBhdXNlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oMC4wNSwgZGVsdGEgLyAxMDAwKTtcbiAgICB0aGlzLnN0ZXBTaW11bGF0aW9uKGR0KTtcbiAgfVxuXG4gIHByaXZhdGUgZmluaXNoVHJpYWwoKTogdm9pZCB7XG4gICAgY29uc3QgbHZsID0gdGhpcy5nZXRDdXJyZW50TGV2ZWwoKTtcbiAgICB0aGlzLnJlc3VsdCA9IHNpbXVsYXRlVHJpYWxSZXN1bHQobHZsLCB0aGlzLnBsb3RzLCB0aGlzLmJsaW5kRW5hYmxlZCk7XG4gICAgdGhpcy5waGFzZSA9ICdyZXN1bHRzJztcblxuICAgIGlmICh0aGlzLnJlc3VsdC52YWxpZCkge1xuICAgICAgc291bmQucGxheSgnc3VjY2VzcycpO1xuICAgICAgdGhpcy5zY29yZSArPSAzMDAgKyAobHZsLmhhc0Zyb3N0ID8gKDEyIC0gdGhpcy5yZXN1bHQuZnJvemVuQ291bnQpICogMjUgOiAwKTtcbiAgICAgIHRoaXMubGV2ZWxDbGVhcmVkID0gTWF0aC5tYXgodGhpcy5sZXZlbENsZWFyZWQsIGx2bC5pbmRleCArIDEpO1xuICAgIH0gZWxzZSB7XG4gICAgICBzb3VuZC5wbGF5KCdlcnJvcicpO1xuICAgIH1cblxuICAgIHRoaXMuc3luY1Bsb3RWaXN1YWxzKCk7XG4gICAgdGhpcy5lbWl0VUkodHJ1ZSk7XG4gIH1cblxuICBwcml2YXRlIGdldEFjdGl2ZUZyb3N0Um93cygpOiBudW1iZXJbXSB7XG4gICAgY29uc3QgbHZsID0gdGhpcy5nZXRDdXJyZW50TGV2ZWwoKTtcbiAgICBpZiAoIWx2bC5oYXNGcm9zdCB8fCB0aGlzLnBoYXNlICE9PSAncnVubmluZycpIHJldHVybiBbXTtcbiAgICBjb25zdCByb3dzOiBudW1iZXJbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgdyBvZiBsdmwuZnJvc3RXYXZlcykge1xuICAgICAgaWYgKHRoaXMudHJpYWxFbGFwc2VkID49IHcuc3RhcnRUaW1lICYmIHRoaXMudHJpYWxFbGFwc2VkIDw9IHcuc3RhcnRUaW1lICsgdy5kdXJhdGlvbikge1xuICAgICAgICBpZiAoIXJvd3MuaW5jbHVkZXMody50YXJnZXRSb3cpKSByb3dzLnB1c2gody50YXJnZXRSb3cpO1xuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gcm93cztcbiAgfVxuXG4gIHByaXZhdGUgZ2V0V2FybmluZ0Zyb3N0Um93cygpOiBudW1iZXJbXSB7XG4gICAgY29uc3QgbHZsID0gdGhpcy5nZXRDdXJyZW50TGV2ZWwoKTtcbiAgICBpZiAoIWx2bC5oYXNGcm9zdCB8fCB0aGlzLnBoYXNlICE9PSAncnVubmluZycpIHJldHVybiBbXTtcbiAgICBjb25zdCByb3dzOiBudW1iZXJbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgdyBvZiBsdmwuZnJvc3RXYXZlcykge1xuICAgICAgaWYgKHRoaXMudHJpYWxFbGFwc2VkID49IHcuc3RhcnRUaW1lIC0gMS42ICYmIHRoaXMudHJpYWxFbGFwc2VkIDwgdy5zdGFydFRpbWUpIHtcbiAgICAgICAgaWYgKCFyb3dzLmluY2x1ZGVzKHcudGFyZ2V0Um93KSkgcm93cy5wdXNoKHcudGFyZ2V0Um93KTtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIHJvd3M7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZVBsb3RDbGljayhwbG90SW5kZXg6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHAgPSB0aGlzLnBsb3RzW3Bsb3RJbmRleF07XG4gICAgaWYgKCFwKSByZXR1cm47XG4gICAgc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ2Zlc3RpdmFsJykge1xuICAgICAgaWYgKCFwLmhhcnZlc3RlZCkge1xuICAgICAgICBwLmhhcnZlc3RlZCA9IHRydWU7XG4gICAgICAgIHRoaXMuaGFydmVzdGVkQ291bnQrKztcbiAgICAgICAgdGhpcy5zY29yZSArPSAyNTA7XG4gICAgICAgIHNvdW5kLnBsYXkoJ2hhcnZlc3QnLCAwLjk1ICsgKHRoaXMuaGFydmVzdGVkQ291bnQgJSA1KSAqIDAuMDYpO1xuICAgICAgICB0aGlzLnNwYXduSGFydmVzdEJ1cnN0KHBsb3RJbmRleCwgcC5tdXRhbnROYW1lKTtcbiAgICAgICAgdGhpcy5zeW5jUGxvdFZpc3VhbHMoKTtcbiAgICAgICAgdGhpcy5lbWl0VUkodHJ1ZSk7XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAncnVubmluZycgJiYgdGhpcy5nZXRDdXJyZW50TGV2ZWwoKS5oYXNGcm9zdCkge1xuICAgICAgdGhpcy5hY3RpdmF0ZUhlYXRlcihwLnJvdyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdzZXR1cCcpIHJldHVybjtcblxuICAgIGlmICh0aGlzLmFjdGl2ZVRvb2wgPT09ICdibG9ja0EnKSB7XG4gICAgICBwLmJsb2NrID0gJ0EnO1xuICAgIH0gZWxzZSBpZiAodGhpcy5hY3RpdmVUb29sID09PSAnYmxvY2tCJykge1xuICAgICAgcC5ibG9jayA9ICdCJztcbiAgICB9IGVsc2UgaWYgKHRoaXMuYWN0aXZlVG9vbCA9PT0gJ2Jsb2NrQycpIHtcbiAgICAgIHAuYmxvY2sgPSAnQyc7XG4gICAgfSBlbHNlIGlmICh0aGlzLmFjdGl2ZVRvb2wgPT09ICdiaW8nKSB7XG4gICAgICBwLmFzc2lnbm1lbnQgPSBwLmFzc2lnbm1lbnQgPT09ICdiaW8nID8gJ25vbmUnIDogJ2Jpbyc7XG4gICAgfSBlbHNlIGlmICh0aGlzLmFjdGl2ZVRvb2wgPT09ICdjb250cm9sJykge1xuICAgICAgcC5hc3NpZ25tZW50ID0gcC5hc3NpZ25tZW50ID09PSAnY29udHJvbCcgPyAnbm9uZScgOiAnY29udHJvbCc7XG4gICAgfSBlbHNlIGlmICh0aGlzLmFjdGl2ZVRvb2wgPT09ICdwbGFjZWJvJykge1xuICAgICAgcC5hc3NpZ25tZW50ID0gcC5hc3NpZ25tZW50ID09PSAncGxhY2VibycgPyAnbm9uZScgOiAncGxhY2Vibyc7XG4gICAgfVxuXG4gICAgc291bmQucGxheSgnYXNzaWduJyk7XG4gICAgY29uc3QgcHYgPSB0aGlzLnBsb3RWaXN1YWxzW3Bsb3RJbmRleF07XG4gICAgaWYgKHB2KSB7XG4gICAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgICB0YXJnZXRzOiBwdi5jb250YWluZXIsXG4gICAgICAgIHNjYWxlWDogcHYuY29udGFpbmVyLnNjYWxlWCAqIDEuMDgsXG4gICAgICAgIHNjYWxlWTogcHYuY29udGFpbmVyLnNjYWxlWSAqIDEuMDgsXG4gICAgICAgIGR1cmF0aW9uOiA5NSxcbiAgICAgICAgeW95bzogdHJ1ZSxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIHRoaXMuc3luY1Bsb3RWaXN1YWxzKCk7XG4gICAgdGhpcy5lbWl0VUkodHJ1ZSk7XG4gIH1cblxuICBwcml2YXRlIHNwYXduSGFydmVzdEJ1cnN0KHBsb3RJbmRleDogbnVtYmVyLCBwbGFudE5hbWU6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IHB2ID0gdGhpcy5wbG90VmlzdWFsc1twbG90SW5kZXhdO1xuICAgIGlmICghcHYpIHJldHVybjtcblxuICAgIGNvbnN0IGVtaXR0ZXIgPSB0aGlzLmFkZFxuICAgICAgLnBhcnRpY2xlcyhwdi5jb250YWluZXIueCwgcHYuY29udGFpbmVyLnksICdzcGFya2xlX2RvdCcsIHtcbiAgICAgICAgc3BlZWQ6IHsgbWluOiA2MCwgbWF4OiAxOTAgfSxcbiAgICAgICAgc2NhbGU6IHsgc3RhcnQ6IDAuNzUsIGVuZDogMCB9LFxuICAgICAgICBsaWZlc3BhbjogNjUwLFxuICAgICAgICB0aW50OiBbMHgxMGI5ODEsIDB4ZmFjYzE1LCAweGU4NzlmOSwgMHgzOGJkZjhdLFxuICAgICAgICBxdWFudGl0eTogMTgsXG4gICAgICAgIGVtaXR0aW5nOiBmYWxzZSxcbiAgICAgIH0pXG4gICAgICAuc2V0RGVwdGgoMzApO1xuICAgIGVtaXR0ZXIuZXhwbG9kZSgxOCk7XG4gICAgdGhpcy50aW1lLmRlbGF5ZWRDYWxsKDc1MCwgKCkgPT4gZW1pdHRlci5kZXN0cm95KCkpO1xuXG4gICAgY29uc3QgZmxvYXRUZXh0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KHB2LmNvbnRhaW5lci54LCBwdi5jb250YWluZXIueSAtIDE0LCBgKzI1MCAke3BsYW50TmFtZX0hYCwge1xuICAgICAgICBmb250RmFtaWx5OiAnQ2hha3JhUGV0Y2gsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzE4cHgnLFxuICAgICAgICBjb2xvcjogJyNmZWYwOGEnLFxuICAgICAgICBzdHJva2U6ICcjMGYyZTI4JyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA0LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDM1KTtcblxuICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICB0YXJnZXRzOiBmbG9hdFRleHQsXG4gICAgICB5OiBwdi5jb250YWluZXIueSAtIDY4LFxuICAgICAgYWxwaGE6IDAsXG4gICAgICBkdXJhdGlvbjogMTA1MCxcbiAgICAgIGVhc2U6ICdDdWJpYy5lYXNlT3V0JyxcbiAgICAgIG9uQ29tcGxldGU6ICgpID0+IGZsb2F0VGV4dC5kZXN0cm95KCksXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHN0YXJ0RmVzdGl2YWxDb25mZXR0aSgpOiB2b2lkIHtcbiAgICB0aGlzLmNsZWFyQ29uZmV0dGkoKTtcbiAgICB0aGlzLmNvbmZldHRpRW1pdHRlciA9IHRoaXMuYWRkXG4gICAgICAucGFydGljbGVzKDAsIDAsICdzcGFya2xlX2RvdCcsIHtcbiAgICAgICAgeDogeyBtaW46IDQwLCBtYXg6IE1hdGgubWF4KDQwMCwgdGhpcy5zY2FsZS53aWR0aCAtIDQwKSB9LFxuICAgICAgICB5OiAtMTAsXG4gICAgICAgIHNwZWVkWTogeyBtaW46IDQ1LCBtYXg6IDExNSB9LFxuICAgICAgICBzcGVlZFg6IHsgbWluOiAtMjUsIG1heDogMjUgfSxcbiAgICAgICAgc2NhbGU6IHsgc3RhcnQ6IDAuNTUsIGVuZDogMC4yNSB9LFxuICAgICAgICBsaWZlc3BhbjogNDUwMCxcbiAgICAgICAgZnJlcXVlbmN5OiAxMTAsXG4gICAgICAgIHRpbnQ6IFsweGZhY2MxNSwgMHgzNGQzOTksIDB4ZjQ3MmI2LCAweDM4YmRmOCwgMHhjMDg0ZmNdLFxuICAgICAgfSlcbiAgICAgIC5zZXREZXB0aCgyNSk7XG4gIH1cblxuICBwcml2YXRlIGNsZWFyQ29uZmV0dGkoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuY29uZmV0dGlFbWl0dGVyKSB7XG4gICAgICB0aGlzLmNvbmZldHRpRW1pdHRlci5kZXN0cm95KCk7XG4gICAgICB0aGlzLmNvbmZldHRpRW1pdHRlciA9IHVuZGVmaW5lZDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlYnVpbGRCb2FyZFZpc3VhbHMoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBwdiBvZiB0aGlzLnBsb3RWaXN1YWxzKSBwdi5jb250YWluZXIuZGVzdHJveSgpO1xuICAgIGZvciAoY29uc3QgaHYgb2YgdGhpcy5oZWF0ZXJWaXN1YWxzKSBodi5jb250YWluZXIuZGVzdHJveSgpO1xuICAgIHRoaXMucGxvdFZpc3VhbHMgPSBbXTtcbiAgICB0aGlzLmhlYXRlclZpc3VhbHMgPSBbXTtcblxuICAgIGNvbnN0IGx2bCA9IHRoaXMuZ2V0Q3VycmVudExldmVsKCk7XG5cbiAgICB0aGlzLnBsb3RzLmZvckVhY2goKHBsb3QsIGlkeCkgPT4ge1xuICAgICAgY29uc3QgY29udGFpbmVyID0gdGhpcy5hZGQuY29udGFpbmVyKDAsIDApLnNldERlcHRoKDUpO1xuXG4gICAgICBjb25zdCBzdW5CZyA9IHRoaXMuYWRkLnJlY3RhbmdsZSgwLCAwLCAxNTIsIDE1MiwgMHhmZWYwOGEsIDAuMjgpLnNldE9yaWdpbigwLjUpO1xuICAgICAgY29uc3QgYmxvY2tGcmFtZSA9IHRoaXMuYWRkXG4gICAgICAgIC5yZWN0YW5nbGUoMCwgMCwgMTQ4LCAxNDgpXG4gICAgICAgIC5zZXRTdHJva2VTdHlsZSg0LCAweDk0YTNiOCwgMClcbiAgICAgICAgLnNldE9yaWdpbigwLjUpO1xuICAgICAgY29uc3Qgc29pbFNwcml0ZSA9IHRoaXMuYWRkXG4gICAgICAgIC5zcHJpdGUoMCwgMCwgJ3NvaWxfcGxvdHMnLCBwbG90LnNvaWwgPT09ICdsb2FtJyA/IDAgOiAxKVxuICAgICAgICAuc2V0RGlzcGxheVNpemUoMTM0LCAxMzQpO1xuICAgICAgY29uc3QgcGxhbnRTcHJpdGUgPSB0aGlzLmFkZFxuICAgICAgICAuc3ByaXRlKDAsIDAsICdwbGFudF9zdGFnZXMnLCAwKVxuICAgICAgICAuc2V0RGlzcGxheVNpemUoMTEwLCAxMTApO1xuICAgICAgY29uc3QgZnJvc3RTcHJpdGUgPSB0aGlzLmFkZFxuICAgICAgICAuaW1hZ2UoMCwgMCwgJ2Zyb3N0X2NyeXN0YWwnKVxuICAgICAgICAuc2V0RGlzcGxheVNpemUoMTE2LCAxMTYpXG4gICAgICAgIC5zZXRBbHBoYSgwKTtcbiAgICAgIGNvbnN0IGFzc2lnbkljb24gPSB0aGlzLmFkZFxuICAgICAgICAuaW1hZ2UoNDIsIC00MCwgJ2Jpb19mbGFzaycpXG4gICAgICAgIC5zZXREaXNwbGF5U2l6ZSg0MiwgNDIpXG4gICAgICAgIC5zZXRWaXNpYmxlKGZhbHNlKTtcblxuICAgICAgY29uc3Qgd2FyblJpbmcgPSB0aGlzLmFkZFxuICAgICAgICAucmVjdGFuZ2xlKDAsIDAsIDE0NiwgMTQ2KVxuICAgICAgICAuc2V0U3Ryb2tlU3R5bGUoNCwgMHhlZjQ0NDQsIDApXG4gICAgICAgIC5zZXRPcmlnaW4oMC41KTtcblxuICAgICAgY29uc3QgdG9wVGFnID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgLTY0LCAnJywge1xuICAgICAgICAgIGZvbnRGYW1pbHk6ICdDaGFrcmFQZXRjaCwgc2Fucy1zZXJpZicsXG4gICAgICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgICAgICBjb2xvcjogJyNmZmZmZmYnLFxuICAgICAgICAgIGJhY2tncm91bmRDb2xvcjogJyMwZjVjNTInLFxuICAgICAgICAgIHBhZGRpbmc6IHsgeDogNiwgeTogMiB9LFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICAgIGNvbnN0IGJvdHRvbVRhZyA9IHRoaXMuYWRkXG4gICAgICAgIC50ZXh0KDAsIDYyLCAnJywge1xuICAgICAgICAgIGZvbnRGYW1pbHk6ICdDaGFrcmFQZXRjaCwgc2Fucy1zZXJpZicsXG4gICAgICAgICAgZm9udFNpemU6ICcxMnB4JyxcbiAgICAgICAgICBjb2xvcjogJyMxMDJhMjUnLFxuICAgICAgICAgIGJhY2tncm91bmRDb2xvcjogJyNmMWY1ZjknLFxuICAgICAgICAgIHBhZGRpbmc6IHsgeDogNSwgeTogMiB9LFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICAgIGNvbnN0IHlpZWxkVGFnID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMiwgJycsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiAnQ2hha3JhUGV0Y2gsIHNhbnMtc2VyaWYnLFxuICAgICAgICAgIGZvbnRTaXplOiAnMTZweCcsXG4gICAgICAgICAgY29sb3I6ICcjZmZmZmZmJyxcbiAgICAgICAgICBiYWNrZ3JvdW5kQ29sb3I6ICcjMGYyOTI0JyxcbiAgICAgICAgICBwYWRkaW5nOiB7IHg6IDYsIHk6IDMgfSxcbiAgICAgICAgfSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAgIC5zZXRWaXNpYmxlKGZhbHNlKTtcblxuICAgICAgY29udGFpbmVyLmFkZChbXG4gICAgICAgIHN1bkJnLFxuICAgICAgICBibG9ja0ZyYW1lLFxuICAgICAgICBzb2lsU3ByaXRlLFxuICAgICAgICBwbGFudFNwcml0ZSxcbiAgICAgICAgZnJvc3RTcHJpdGUsXG4gICAgICAgIGFzc2lnbkljb24sXG4gICAgICAgIHdhcm5SaW5nLFxuICAgICAgICB0b3BUYWcsXG4gICAgICAgIGJvdHRvbVRhZyxcbiAgICAgICAgeWllbGRUYWcsXG4gICAgICBdKTtcblxuICAgICAgY29udGFpbmVyLnNldEludGVyYWN0aXZlKFxuICAgICAgICBuZXcgUGhhc2VyLkdlb20uUmVjdGFuZ2xlKC03NCwgLTc0LCAxNDgsIDE0OCksXG4gICAgICAgIFBoYXNlci5HZW9tLlJlY3RhbmdsZS5Db250YWluc1xuICAgICAgKTtcbiAgICAgIGlmIChjb250YWluZXIuaW5wdXQpIGNvbnRhaW5lci5pbnB1dC5jdXJzb3IgPSAncG9pbnRlcic7XG4gICAgICBjb250YWluZXIub24oJ3BvaW50ZXJkb3duJywgKCkgPT4gdGhpcy5oYW5kbGVQbG90Q2xpY2soaWR4KSk7XG5cbiAgICAgIHRoaXMucGxvdFZpc3VhbHMucHVzaCh7XG4gICAgICAgIGNvbnRhaW5lcixcbiAgICAgICAgc3VuQmcsXG4gICAgICAgIGJsb2NrRnJhbWUsXG4gICAgICAgIHNvaWxTcHJpdGUsXG4gICAgICAgIHBsYW50U3ByaXRlLFxuICAgICAgICBmcm9zdFNwcml0ZSxcbiAgICAgICAgYXNzaWduSWNvbixcbiAgICAgICAgdG9wVGFnLFxuICAgICAgICBib3R0b21UYWcsXG4gICAgICAgIHlpZWxkVGFnLFxuICAgICAgICB3YXJuUmluZyxcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgLy8gUm93IGhlYXRlcnMgZm9yIExldmVsIDRcbiAgICBpZiAobHZsLmhhc0Zyb3N0ICYmIHRoaXMuc2NyZWVuICE9PSAnZmVzdGl2YWwnKSB7XG4gICAgICBmb3IgKGxldCByID0gMDsgciA8IGx2bC5yb3dzOyByKyspIHtcbiAgICAgICAgY29uc3QgY29udGFpbmVyID0gdGhpcy5hZGQuY29udGFpbmVyKDAsIDApLnNldERlcHRoKDgpO1xuICAgICAgICBjb25zdCBhdXJhID0gdGhpcy5hZGQuY2lyY2xlKDAsIDAsIDU2LCAweGY5NzMxNiwgMCkuc2V0T3JpZ2luKDAuNSk7XG4gICAgICAgIGNvbnN0IHNwcml0ZSA9IHRoaXMuYWRkLnNwcml0ZSgwLCAwLCAnbGFiX2hlYXRlcicsIDApLnNldERpc3BsYXlTaXplKDg2LCA4Nik7XG4gICAgICAgIGNvbnN0IGxhYmVsID0gdGhpcy5hZGRcbiAgICAgICAgICAudGV4dCgwLCA1MiwgYEhFQVQgUiR7ciArIDF9YCwge1xuICAgICAgICAgICAgZm9udEZhbWlseTogJ0NoYWtyYVBldGNoLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICAgICAgICBjb2xvcjogJyNmZmZmZmYnLFxuICAgICAgICAgICAgYmFja2dyb3VuZENvbG9yOiAnIzlhMzQxMicsXG4gICAgICAgICAgICBwYWRkaW5nOiB7IHg6IDUsIHk6IDIgfSxcbiAgICAgICAgICB9KVxuICAgICAgICAgIC5zZXRPcmlnaW4oMC41KTtcblxuICAgICAgICBjb250YWluZXIuYWRkKFthdXJhLCBzcHJpdGUsIGxhYmVsXSk7XG4gICAgICAgIGNvbnRhaW5lci5zZXRJbnRlcmFjdGl2ZShcbiAgICAgICAgICBuZXcgUGhhc2VyLkdlb20uQ2lyY2xlKDAsIDAsIDQ4KSxcbiAgICAgICAgICBQaGFzZXIuR2VvbS5DaXJjbGUuQ29udGFpbnNcbiAgICAgICAgKTtcbiAgICAgICAgaWYgKGNvbnRhaW5lci5pbnB1dCkgY29udGFpbmVyLmlucHV0LmN1cnNvciA9ICdwb2ludGVyJztcbiAgICAgICAgY29udGFpbmVyLm9uKCdwb2ludGVyZG93bicsICgpID0+IHRoaXMuYWN0aXZhdGVIZWF0ZXIocikpO1xuXG4gICAgICAgIHRoaXMuaGVhdGVyVmlzdWFscy5wdXNoKHsgcm93OiByLCBjb250YWluZXIsIGF1cmEsIHNwcml0ZSwgbGFiZWwgfSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy5zeW5jUGxvdFZpc3VhbHMoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3luY1Bsb3RWaXN1YWxzKCk6IHZvaWQge1xuICAgIGNvbnN0IGx2bCA9IHRoaXMuZ2V0Q3VycmVudExldmVsKCk7XG4gICAgY29uc3QgYWN0aXZlRnJvc3RSb3dzID0gdGhpcy5nZXRBY3RpdmVGcm9zdFJvd3MoKTtcbiAgICBjb25zdCB3YXJuRnJvc3RSb3dzID0gdGhpcy5nZXRXYXJuaW5nRnJvc3RSb3dzKCk7XG5cbiAgICB0aGlzLnBsb3RzLmZvckVhY2goKHAsIGlkeCkgPT4ge1xuICAgICAgY29uc3QgcHYgPSB0aGlzLnBsb3RWaXN1YWxzW2lkeF07XG4gICAgICBpZiAoIXB2KSByZXR1cm47XG5cbiAgICAgIC8vIFN1bmxpZ2h0IHRpbnRcbiAgICAgIGlmIChwLnN1bmxpZ2h0ID09PSAnc3VubnknKSB7XG4gICAgICAgIHB2LnN1bkJnLnNldEZpbGxTdHlsZSgweGZlZjA4YSwgMC4zNCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBwdi5zdW5CZy5zZXRGaWxsU3R5bGUoMHg0NzU1NjksIDAuMzQpO1xuICAgICAgfVxuXG4gICAgICAvLyBCbG9jayBvdXRsaW5lXG4gICAgICBpZiAobHZsLnJlcXVpcmVzQmxvY2tpbmcgJiYgcC5ibG9jayAhPT0gJ25vbmUnKSB7XG4gICAgICAgIHB2LmJsb2NrRnJhbWUuc2V0U3Ryb2tlU3R5bGUoNSwgQkxPQ0tfQ09MT1JTW3AuYmxvY2tdLCAwLjk1KTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHB2LmJsb2NrRnJhbWUuc2V0U3Ryb2tlU3R5bGUoNCwgMHg5NGEzYjgsIDApO1xuICAgICAgfVxuXG4gICAgICAvLyBTb2lsIGZyYW1lXG4gICAgICBwdi5zb2lsU3ByaXRlLnNldEZyYW1lKHAuc29pbCA9PT0gJ2xvYW0nID8gMCA6IDEpO1xuXG4gICAgICAvLyBQbGFudCBncm93dGggZnJhbWUgJiBzY2FsZVxuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAnZmVzdGl2YWwnKSB7XG4gICAgICAgIHB2LnBsYW50U3ByaXRlLnNldFZpc2libGUoIXAuaGFydmVzdGVkKTtcbiAgICAgICAgcHYucGxhbnRTcHJpdGUuc2V0RnJhbWUoMyk7XG4gICAgICAgIHB2LnBsYW50U3ByaXRlLnNldERpc3BsYXlTaXplKDEyNCwgMTI0KTtcbiAgICAgICAgcHYucGxhbnRTcHJpdGUuY2xlYXJUaW50KCkuc2V0VGludE1vZGUoUGhhc2VyLlRpbnRNb2Rlcy5NVUxUSVBMWSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBwdi5wbGFudFNwcml0ZS5zZXRWaXNpYmxlKHAuZ3Jvd3RoID4gMC4wMik7XG4gICAgICAgIGxldCBzdGFnZUZyYW1lID0gMDtcbiAgICAgICAgaWYgKHAuZ3Jvd3RoID4gMC44KSB7XG4gICAgICAgICAgc3RhZ2VGcmFtZSA9IHAuYXNzaWdubWVudCA9PT0gJ2JpbycgPyAzIDogMjtcbiAgICAgICAgfSBlbHNlIGlmIChwLmdyb3d0aCA+IDAuNSkge1xuICAgICAgICAgIHN0YWdlRnJhbWUgPSAyO1xuICAgICAgICB9IGVsc2UgaWYgKHAuZ3Jvd3RoID4gMC4yNSkge1xuICAgICAgICAgIHN0YWdlRnJhbWUgPSAxO1xuICAgICAgICB9XG4gICAgICAgIHB2LnBsYW50U3ByaXRlLnNldEZyYW1lKHN0YWdlRnJhbWUpO1xuICAgICAgICBjb25zdCBzaXplID0gNTYgKyBwLmdyb3d0aCAqIDYyO1xuICAgICAgICBwdi5wbGFudFNwcml0ZS5zZXREaXNwbGF5U2l6ZShzaXplLCBzaXplKTtcbiAgICAgICAgaWYgKHAuZnJvemVuKSB7XG4gICAgICAgICAgcHYucGxhbnRTcHJpdGUuc2V0VGludCgweDdkZDNmYykuc2V0VGludE1vZGUoUGhhc2VyLlRpbnRNb2Rlcy5NVUxUSVBMWSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgcHYucGxhbnRTcHJpdGUuY2xlYXJUaW50KCkuc2V0VGludE1vZGUoUGhhc2VyLlRpbnRNb2Rlcy5NVUxUSVBMWSk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgLy8gRnJvc3QgY3J5c3RhbCBvdmVybGF5XG4gICAgICBjb25zdCBpc1Jvd0Zyb3plbkFjdGl2ZSA9IGFjdGl2ZUZyb3N0Um93cy5pbmNsdWRlcyhwLnJvdyk7XG4gICAgICBjb25zdCBpc1Jvd1dhcm4gPSB3YXJuRnJvc3RSb3dzLmluY2x1ZGVzKHAucm93KTtcbiAgICAgIGNvbnN0IHJvd0hlYXRlZCA9IHRoaXMuaGVhdGVycy5zb21lKChoKSA9PiBoLnJvdyA9PT0gcC5yb3cgJiYgaC5hY3RpdmVSZW1haW5pbmcgPiAwKTtcbiAgICAgIGlmIChwLmZyb3plbikge1xuICAgICAgICBwdi5mcm9zdFNwcml0ZS5zZXRBbHBoYSgwLjkyKTtcbiAgICAgIH0gZWxzZSBpZiAoaXNSb3dGcm96ZW5BY3RpdmUgJiYgIXJvd0hlYXRlZCkge1xuICAgICAgICBwdi5mcm9zdFNwcml0ZS5zZXRBbHBoYSgwLjM1ICsgcC5mcm9zdEV4cG9zdXJlICogMC41NSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBwdi5mcm9zdFNwcml0ZS5zZXRBbHBoYSgwKTtcbiAgICAgIH1cblxuICAgICAgLy8gV2FybmluZyByaW5nIChjb25mb3VuZGVkIGluIGRpYWdub3NlLCBvciBmcm9zdCBkYW5nZXIgaW4gcnVubmluZylcbiAgICAgIGlmICh0aGlzLnBoYXNlID09PSAnZGlhZ25vc2UnKSB7XG4gICAgICAgIHB2Lndhcm5SaW5nLnNldFN0cm9rZVN0eWxlKDQsIDB4ZjU5ZTBiLCAwLjc4KTtcbiAgICAgIH0gZWxzZSBpZiAoaXNSb3dGcm96ZW5BY3RpdmUgJiYgIXJvd0hlYXRlZCkge1xuICAgICAgICBwdi53YXJuUmluZy5zZXRTdHJva2VTdHlsZSg1LCAweDM4YmRmOCwgMC45NSk7XG4gICAgICB9IGVsc2UgaWYgKGlzUm93V2FybiAmJiAhcm93SGVhdGVkKSB7XG4gICAgICAgIHB2Lndhcm5SaW5nLnNldFN0cm9rZVN0eWxlKDQsIDB4N2RkM2ZjLCAwLjcpO1xuICAgICAgfSBlbHNlIGlmIChyb3dIZWF0ZWQpIHtcbiAgICAgICAgcHYud2FyblJpbmcuc2V0U3Ryb2tlU3R5bGUoNCwgMHhmOTczMTYsIDAuODUpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgcHYud2FyblJpbmcuc2V0U3Ryb2tlU3R5bGUoNCwgMHhlZjQ0NDQsIDApO1xuICAgICAgfVxuXG4gICAgICAvLyBBc3NpZ25tZW50IGljb24gJiB0b3AgdGFnXG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdmZXN0aXZhbCcpIHtcbiAgICAgICAgcHYuYXNzaWduSWNvbi5zZXRWaXNpYmxlKGZhbHNlKTtcbiAgICAgICAgcHYudG9wVGFnLnNldFRleHQocC5oYXJ2ZXN0ZWQgPyAnSEFSVkVTVEVEJyA6IHAubXV0YW50TmFtZS50b1VwcGVyQ2FzZSgpKTtcbiAgICAgICAgcHYudG9wVGFnLnNldEJhY2tncm91bmRDb2xvcihwLmhhcnZlc3RlZCA/ICcjNjQ3NDhiJyA6ICcjOTMzM2VhJyk7XG4gICAgICAgIHB2LmJvdHRvbVRhZy5zZXRUZXh0KHAuaGFydmVzdGVkID8gJ1x1MjcxMyBDb2xsZWN0ZWQnIDogJ1RhcCB0byBIYXJ2ZXN0IScpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3Qgc2hvd0JsaW5kID0gdGhpcy5ibGluZEVuYWJsZWQgJiYgKHRoaXMucGhhc2UgPT09ICdzZXR1cCcgfHwgdGhpcy5waGFzZSA9PT0gJ3J1bm5pbmcnKTtcbiAgICAgICAgaWYgKHNob3dCbGluZCAmJiBwLmFzc2lnbm1lbnQgIT09ICdub25lJykge1xuICAgICAgICAgIHB2LmFzc2lnbkljb24uc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgICAgICAgcHYudG9wVGFnLnNldFRleHQoYEJMSU5EICR7cC5ibGluZENvZGV9YCk7XG4gICAgICAgICAgcHYudG9wVGFnLnNldEJhY2tncm91bmRDb2xvcignIzBmNWM1MicpO1xuICAgICAgICB9IGVsc2UgaWYgKHAuYXNzaWdubWVudCA9PT0gJ2JpbycpIHtcbiAgICAgICAgICBwdi5hc3NpZ25JY29uLnNldFRleHR1cmUoJ2Jpb19mbGFzaycpLnNldFZpc2libGUodHJ1ZSk7XG4gICAgICAgICAgcHYudG9wVGFnLnNldFRleHQoJ0JJTy1GRVJUJyk7XG4gICAgICAgICAgcHYudG9wVGFnLnNldEJhY2tncm91bmRDb2xvcignIzA1OTY2OScpO1xuICAgICAgICB9IGVsc2UgaWYgKHAuYXNzaWdubWVudCA9PT0gJ3BsYWNlYm8nKSB7XG4gICAgICAgICAgcHYuYXNzaWduSWNvbi5zZXRUZXh0dXJlKCdwbGFjZWJvX3ZpYWwnKS5zZXRWaXNpYmxlKHRydWUpO1xuICAgICAgICAgIHB2LnRvcFRhZy5zZXRUZXh0KCdQTEFDRUJPJyk7XG4gICAgICAgICAgcHYudG9wVGFnLnNldEJhY2tncm91bmRDb2xvcignIzAyODRjNycpO1xuICAgICAgICB9IGVsc2UgaWYgKHAuYXNzaWdubWVudCA9PT0gJ2NvbnRyb2wnKSB7XG4gICAgICAgICAgcHYuYXNzaWduSWNvbi5zZXRWaXNpYmxlKGZhbHNlKTtcbiAgICAgICAgICBwdi50b3BUYWcuc2V0VGV4dCgnQ09OVFJPTCcpO1xuICAgICAgICAgIHB2LnRvcFRhZy5zZXRCYWNrZ3JvdW5kQ29sb3IoJyM0NzU1NjknKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBwdi5hc3NpZ25JY29uLnNldFZpc2libGUoZmFsc2UpO1xuICAgICAgICAgIHB2LnRvcFRhZy5zZXRUZXh0KCdVTkFTU0lHTkVEJyk7XG4gICAgICAgICAgcHYudG9wVGFnLnNldEJhY2tncm91bmRDb2xvcignIzY0NzQ4YicpO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc3Qgc3VuTGFiZWwgPSBwLnN1bmxpZ2h0ID09PSAnc3VubnknID8gJ1NVTicgOiAnU0hBREUnO1xuICAgICAgICBjb25zdCBzb2lsTGFiZWwgPSBwLnNvaWwgPT09ICdsb2FtJyA/ICdMT0FNJyA6ICdTQU5EJztcbiAgICAgICAgY29uc3QgYmxrTGFiZWwgPSBsdmwucmVxdWlyZXNCbG9ja2luZyAmJiBwLmJsb2NrICE9PSAnbm9uZScgPyBgIFx1MjAyMiBCTEsgJHtwLmJsb2NrfWAgOiAnJztcbiAgICAgICAgcHYuYm90dG9tVGFnLnNldFRleHQoYCR7c3VuTGFiZWx9IFx1MjAyMiAke3NvaWxMYWJlbH0ke2Jsa0xhYmVsfWApO1xuICAgICAgfVxuXG4gICAgICAvLyBZaWVsZCByZWFkb3V0IG9uIHJlc3VsdHNcbiAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIHRoaXMucGhhc2UgPT09ICdyZXN1bHRzJykge1xuICAgICAgICBwdi55aWVsZFRhZy5zZXRWaXNpYmxlKHRydWUpO1xuICAgICAgICBwdi55aWVsZFRhZy5zZXRUZXh0KHAuZnJvemVuID8gYEZST1pFTiAke3AueWllbGRLZ31rZ2AgOiBgJHtwLnlpZWxkS2cudG9GaXhlZCgxKX0ga2dgKTtcbiAgICAgICAgcHYueWllbGRUYWcuc2V0QmFja2dyb3VuZENvbG9yKHAuZnJvemVuID8gJyM5OTFiMWInIDogJyMwZjNkMzUnKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHB2LnlpZWxkVGFnLnNldFZpc2libGUoZmFsc2UpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgLy8gVXBkYXRlIGhlYXRlciB2aXN1YWxzXG4gICAgZm9yIChjb25zdCBodiBvZiB0aGlzLmhlYXRlclZpc3VhbHMpIHtcbiAgICAgIGNvbnN0IGggPSB0aGlzLmhlYXRlcnMuZmluZCgoeCkgPT4geC5yb3cgPT09IGh2LnJvdyk7XG4gICAgICBpZiAoIWgpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgaXNIb3QgPSBoLmFjdGl2ZVJlbWFpbmluZyA+IDA7XG4gICAgICBodi5zcHJpdGUuc2V0RnJhbWUoaXNIb3QgPyAxIDogMCk7XG4gICAgICBodi5hdXJhLnNldEFscGhhKGlzSG90ID8gMC4yOCA6IDApO1xuICAgICAgaHYubGFiZWwuc2V0VGV4dChcbiAgICAgICAgaXNIb3RcbiAgICAgICAgICA/IGBXQVJNICR7aC5hY3RpdmVSZW1haW5pbmcudG9GaXhlZCgwKX1zYFxuICAgICAgICAgIDogaC5jb29sZG93blJlbWFpbmluZyA+IDBcbiAgICAgICAgICAgID8gYENEICR7aC5jb29sZG93blJlbWFpbmluZy50b0ZpeGVkKDApfXNgXG4gICAgICAgICAgICA6IGBIRUFUIFIke2h2LnJvdyArIDF9YFxuICAgICAgKTtcbiAgICAgIGh2LmxhYmVsLnNldEJhY2tncm91bmRDb2xvcihpc0hvdCA/ICcjZWE1ODBjJyA6IGguY29vbGRvd25SZW1haW5pbmcgPiAwID8gJyM2NDc0OGInIDogJyM5YTM0MTInKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGxheW91dEJvYXJkKHdpZHRoOiBudW1iZXIsIGhlaWdodDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmJnSW1hZ2UgfHwgd2lkdGggPD0gMCB8fCBoZWlnaHQgPD0gMCkgcmV0dXJuO1xuXG4gICAgLy8gQ292ZXIgYmFja2dyb3VuZCBjbGVhbmx5XG4gICAgY29uc3QgYmdTY2FsZSA9IE1hdGgubWF4KHdpZHRoIC8gMjA0OCwgaGVpZ2h0IC8gMTAyNCk7XG4gICAgdGhpcy5iZ0ltYWdlLnNldFBvc2l0aW9uKHdpZHRoICogMC41LCBoZWlnaHQgKiAwLjUpLnNldFNjYWxlKGJnU2NhbGUpO1xuXG4gICAgY29uc3QgbHZsID0gdGhpcy5nZXRDdXJyZW50TGV2ZWwoKTtcbiAgICBjb25zdCBpc0Zlc3RpdmFsID0gdGhpcy5zY3JlZW4gPT09ICdmZXN0aXZhbCc7XG4gICAgY29uc3QgaXNUaXRsZSA9IHRoaXMuc2NyZWVuID09PSAndGl0bGUnO1xuXG4gICAgLy8gUmVzZXJ2ZSByaWdodCBwYW5lbCB3aWR0aCBkdXJpbmcgcGxheWluZyBtb2RlLCBhbmQgdG9wIEhVRCBiYXIgaGVpZ2h0XG4gICAgY29uc3QgcmlnaHRSZXNlcnZlID0gaXNUaXRsZSB8fCBpc0Zlc3RpdmFsID8gMjAgOiBNYXRoLm1pbigzNjUsIHdpZHRoICogMC40Myk7XG4gICAgY29uc3QgdG9wUmVzZXJ2ZSA9IGlzVGl0bGUgPyAzNiA6IGlzRmVzdGl2YWwgPyAxNTQgOiA3NDtcbiAgICBjb25zdCBib3R0b21SZXNlcnZlID0gaXNGZXN0aXZhbCA/IDg2IDogMTg7XG4gICAgY29uc3QgbGVmdFJlc2VydmUgPSBsdmwuaGFzRnJvc3QgJiYgIWlzRmVzdGl2YWwgPyA5NiA6IDIyO1xuXG4gICAgY29uc3QgYXZhaWxXID0gTWF0aC5tYXgoMjQwLCB3aWR0aCAtIGxlZnRSZXNlcnZlIC0gcmlnaHRSZXNlcnZlKTtcbiAgICBjb25zdCBhdmFpbEggPSBNYXRoLm1heCgyMDAsIGhlaWdodCAtIHRvcFJlc2VydmUgLSBib3R0b21SZXNlcnZlKTtcblxuICAgIGNvbnN0IGNlbGxCYXNlID0gMTY2O1xuICAgIGNvbnN0IGdyaWRXID0gbHZsLmNvbHMgKiBjZWxsQmFzZTtcbiAgICBjb25zdCBncmlkSCA9IGx2bC5yb3dzICogY2VsbEJhc2U7XG4gICAgY29uc3QgYm9hcmRTY2FsZSA9IE1hdGgubWluKDEuMDgsIGF2YWlsVyAvIGdyaWRXLCBhdmFpbEggLyBncmlkSCk7XG5cbiAgICBjb25zdCBzdGVwWCA9IGNlbGxCYXNlICogYm9hcmRTY2FsZTtcbiAgICBjb25zdCBzdGVwWSA9IGNlbGxCYXNlICogYm9hcmRTY2FsZTtcbiAgICBjb25zdCBzdGFydFggPSBsZWZ0UmVzZXJ2ZSArIChhdmFpbFcgLSAobHZsLmNvbHMgLSAxKSAqIHN0ZXBYKSAqIDAuNTtcbiAgICBjb25zdCBzdGFydFkgPSB0b3BSZXNlcnZlICsgKGF2YWlsSCAtIChsdmwucm93cyAtIDEpICogc3RlcFkpICogMC41O1xuXG4gICAgdGhpcy5wbG90cy5mb3JFYWNoKChwLCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IHB2ID0gdGhpcy5wbG90VmlzdWFsc1tpZHhdO1xuICAgICAgaWYgKCFwdikgcmV0dXJuO1xuICAgICAgY29uc3QgcHggPSBzdGFydFggKyBwLmNvbCAqIHN0ZXBYO1xuICAgICAgY29uc3QgcHkgPSBzdGFydFkgKyBwLnJvdyAqIHN0ZXBZO1xuICAgICAgcHYuY29udGFpbmVyLnNldFBvc2l0aW9uKHB4LCBweSkuc2V0U2NhbGUoYm9hcmRTY2FsZSk7XG4gICAgfSk7XG5cbiAgICAvLyBQb3NpdGlvbiByb3cgaGVhdGVycyBuZWF0bHkgYWxvbmcgdGhlIGxlZnQgc2lkZSBvZiBlYWNoIHJvd1xuICAgIGZvciAoY29uc3QgaHYgb2YgdGhpcy5oZWF0ZXJWaXN1YWxzKSB7XG4gICAgICBjb25zdCBoeCA9IE1hdGgubWF4KDQ2LCBzdGFydFggLSBzdGVwWCAqIDAuNzIpO1xuICAgICAgY29uc3QgaHkgPSBzdGFydFkgKyBodi5yb3cgKiBzdGVwWTtcbiAgICAgIGh2LmNvbnRhaW5lci5zZXRQb3NpdGlvbihoeCwgaHkpLnNldFNjYWxlKGJvYXJkU2NhbGUgKiAwLjkyKTtcbiAgICB9XG5cbiAgICAvLyBTb2Z0IHN1bmxpdCB6b25lIGJlYW0gYWNjZW50cyBiZWhpbmQgcGxvdCByb3dzXG4gICAgdGhpcy5zdW5PdmVybGF5R3JhcGhpY3MuY2xlYXIoKTtcbiAgICBmb3IgKGxldCByID0gMDsgciA8IGx2bC5yb3dzOyByKyspIHtcbiAgICAgIGNvbnN0IHJvd1Bsb3QgPSB0aGlzLnBsb3RzLmZpbmQoKHApID0+IHAucm93ID09PSByKTtcbiAgICAgIGlmICghcm93UGxvdCkgY29udGludWU7XG4gICAgICBjb25zdCByeSA9IHN0YXJ0WSArIHIgKiBzdGVwWTtcbiAgICAgIGNvbnN0IHJ4ID0gc3RhcnRYIC0gc3RlcFggKiAwLjUyO1xuICAgICAgY29uc3QgcncgPSBsdmwuY29scyAqIHN0ZXBYICsgc3RlcFggKiAwLjA0O1xuICAgICAgY29uc3QgcmggPSBzdGVwWSAqIDAuOTI7XG4gICAgICBpZiAocm93UGxvdC5zdW5saWdodCA9PT0gJ3N1bm55Jykge1xuICAgICAgICB0aGlzLnN1bk92ZXJsYXlHcmFwaGljcy5maWxsU3R5bGUoMHhmZWYwOGEsIDAuMTYpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5zdW5PdmVybGF5R3JhcGhpY3MuZmlsbFN0eWxlKDB4MWUyOTNiLCAwLjE2KTtcbiAgICAgIH1cbiAgICAgIHRoaXMuc3VuT3ZlcmxheUdyYXBoaWNzLmZpbGxSb3VuZGVkUmVjdChyeCwgcnkgLSByaCAqIDAuNSwgcncsIHJoLCAxNCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGdldFVJU3RhdGUoKTogVUlTdGF0ZSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBsZXZlbDogdGhpcy5nZXRDdXJyZW50TGV2ZWwoKSxcbiAgICAgIHBoYXNlOiB0aGlzLnBoYXNlLFxuICAgICAgcGxvdHM6IHRoaXMucGxvdHMsXG4gICAgICBhY3RpdmVUb29sOiB0aGlzLmFjdGl2ZVRvb2wsXG4gICAgICBibGluZEVuYWJsZWQ6IHRoaXMuYmxpbmRFbmFibGVkLFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICBtdXRlZDogc291bmQuaXNNdXRlZCgpLFxuICAgICAgZGlhZ25vc2VGZWVkYmFjazogdGhpcy5kaWFnbm9zZUZlZWRiYWNrLFxuICAgICAgd3JvbmdDaG9pY2VJZHM6IHRoaXMud3JvbmdDaG9pY2VJZHMsXG4gICAgICB0cmlhbFByb2dyZXNzOlxuICAgICAgICB0aGlzLnBoYXNlID09PSAncnVubmluZydcbiAgICAgICAgICA/IE1hdGgubWluKDEsIHRoaXMudHJpYWxFbGFwc2VkIC8gdGhpcy5nZXRDdXJyZW50TGV2ZWwoKS50cmlhbER1cmF0aW9uKVxuICAgICAgICAgIDogdGhpcy5waGFzZSA9PT0gJ3Jlc3VsdHMnXG4gICAgICAgICAgICA/IDFcbiAgICAgICAgICAgIDogMCxcbiAgICAgIGFjdGl2ZUZyb3N0Um93czogdGhpcy5nZXRBY3RpdmVGcm9zdFJvd3MoKSxcbiAgICAgIHdhcm5pbmdGcm9zdFJvd3M6IHRoaXMuZ2V0V2FybmluZ0Zyb3N0Um93cygpLFxuICAgICAgaGVhdGVyczogdGhpcy5oZWF0ZXJzLFxuICAgICAgcmVzdWx0OiB0aGlzLnJlc3VsdCxcbiAgICAgIGhhcnZlc3RlZENvdW50OiB0aGlzLmhhcnZlc3RlZENvdW50LFxuICAgICAgdG90YWxGZXN0aXZhbFBsYW50czogdGhpcy5wbG90cy5sZW5ndGgsXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgZW1pdFVJKGZvcmNlID0gZmFsc2UpOiB2b2lkIHtcbiAgICB0aGlzLm9uU3RhdGVDaGFuZ2VkPy4odGhpcy5nZXRVSVN0YXRlKCksIGZvcmNlKTtcbiAgfVxufVxuIiwgImltcG9ydCB7IEJsb2NrSWQsIExldmVsQ29uZmlnLCBQbG90U3RhdGUsIFRyaWFsUmVzdWx0IH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBNVVRBTlRfUExBTlRfTkFNRVMgPSBbXG4gICdMdW1pbmEgTG90dXMnLFxuICAnUHJpc20gTWVsb24nLFxuICAnU3RhcmxpZ2h0IEZlcm4nLFxuICAnQWV0aGVyIEJlcnJ5JyxcbiAgJ0Nocm9tYSBPcmNoaWQnLFxuICAnTm92YSBLYWxlJyxcbiAgJ1NvbGFyaXMgRmlnJyxcbiAgJ0NyeXN0YWwgQ2xvdmUnLFxuICAnQXVyb3JhIE1pbnQnLFxuICAnTmVidWxhIFBsdW0nLFxuICAnVmVsb2NlIFZpbmUnLFxuICAnUmFkaWFudCBTYWdlJyxcbl07XG5cbmV4cG9ydCBjb25zdCBMRVZFTFM6IExldmVsQ29uZmlnW10gPSBbXG4gIHtcbiAgICBpbmRleDogMCxcbiAgICBzaG9ydFRpdGxlOiAnVHJpYWwgMS80JyxcbiAgICB0aXRsZTogJ09ic2VydmF0aW9uYWwgdnMuIFJhbmRvbWl6ZWQnLFxuICAgIGNvbmNlcHRUYWc6ICdDb25mb3VuZGluZyBTdW5saWdodCcsXG4gICAgcm93czogMixcbiAgICBjb2xzOiA0LFxuICAgIGhhc0RpYWdub3NlU3RlcDogdHJ1ZSxcbiAgICBuYWl2ZUNsYWltOiAnT2JzZXJ2YXRpb25hbCBSZXBvcnQ6IFwiQmlvLUZlcnRpbGl6ZXIgYm9vc3RlZCB5aWVsZCBieSArNjglIVwiJyxcbiAgICBkaWFnbm9zZVByb21wdDogJ0luc3BlY3QgdGhlIGdyZWVuaG91c2UgcGxvdHMuIFdoeSBjYW4gd2UgTk9UIHByb3ZlIGNhdXNhdGlvbiBmcm9tIHRoaXMgb2JzZXJ2YXRpb25hbCBzZXR1cD8nLFxuICAgIGNob2ljZXM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdzdW5fY29uZm91bmQnLFxuICAgICAgICB0ZXh0OiAnU3VubGlnaHQgY29uZm91bmRzIHRyZWF0bWVudCBcdTIwMTQgYWxsIEJpby1GZXJ0aWxpemVyIHBsb3RzIGFyZSBpbiBGdWxsIFN1biB3aGlsZSBDb250cm9sIHBsb3RzIGFyZSBpbiBTaGFkZS4nLFxuICAgICAgICBjb3JyZWN0OiB0cnVlLFxuICAgICAgICBmZWVkYmFjazogJ1Nwb3Qgb24hIFN1bmxpZ2h0IGJvb3N0cyB5aWVsZCBvbiBpdHMgb3duLCBzbyB3ZSBjYW5ub3Qgc2VwYXJhdGUgZmVydGlsaXplciBmcm9tIHN1biBleHBvc3VyZS4nLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdzb2lsX2JhZCcsXG4gICAgICAgIHRleHQ6ICdUaGUgbG9hbSBzb2lsIGlzIHRvbyBkcnkgZm9yIHBsYW50cyB0byBncm93IGF0IGFsbC4nLFxuICAgICAgICBjb3JyZWN0OiBmYWxzZSxcbiAgICAgICAgZmVlZGJhY2s6ICdMb29rIGF0IHRoZSBzb2lsIGJhZGdlczogZXZlcnkgcGxvdCBoYXMgaWRlbnRpY2FsIFJpY2ggTG9hbS4gQ2hlY2sgdGhlIHN1bmxpZ2h0IHJvd3MhJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAndG9vX21hbnknLFxuICAgICAgICB0ZXh0OiAnRWlnaHQgcGxvdHMgYXJlIHRvbyBtYW55IGZvciBhIHNjaWVudGlmaWMgZXhwZXJpbWVudC4nLFxuICAgICAgICBjb3JyZWN0OiBmYWxzZSxcbiAgICAgICAgZmVlZGJhY2s6ICdNb3JlIHJlcGxpY2F0ZXMgYWN0dWFsbHkgaW1wcm92ZSBzdGF0aXN0aWNhbCBwb3dlciEgQ29tcGFyZSB3aGVyZSBUcmVhdG1lbnQgdnMuIENvbnRyb2wgd2VyZSBwbGFjZWQuJyxcbiAgICAgIH0sXG4gICAgXSxcbiAgICByZXF1aXJlc1BsYWNlYm86IGZhbHNlLFxuICAgIHJlcXVpcmVzQmxpbmRpbmc6IGZhbHNlLFxuICAgIHJlcXVpcmVzQmxvY2tpbmc6IGZhbHNlLFxuICAgIG1pblJlcGxpY2F0ZXNQZXJHcm91cDogMyxcbiAgICBoYXNGcm9zdDogZmFsc2UsXG4gICAgdHJpYWxEdXJhdGlvbjogNS41LFxuICAgIGZyb3N0V2F2ZXM6IFtdLFxuICAgIHNldHVwSGludDogJ1JhbmRvbWl6ZSAob3IgYmFsYW5jZSkgQmlvLUZlcnRpbGl6ZXIgJiBDb250cm9sIGFjcm9zcyBTdW5ueSBhbmQgU2hhZGVkIHJvd3MsIHRoZW4gUnVuIFRyaWFsLicsXG4gICAgcGxvdExheW91dDogW1xuICAgICAgeyByb3c6IDAsIGNvbDogMCwgc3VubGlnaHQ6ICdzdW5ueScsIHNvaWw6ICdsb2FtJywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdiaW8nIH0sXG4gICAgICB7IHJvdzogMCwgY29sOiAxLCBzdW5saWdodDogJ3N1bm55Jywgc29pbDogJ2xvYW0nLCBpbml0aWFsQXNzaWdubWVudDogJ2JpbycgfSxcbiAgICAgIHsgcm93OiAwLCBjb2w6IDIsIHN1bmxpZ2h0OiAnc3VubnknLCBzb2lsOiAnbG9hbScsIGluaXRpYWxBc3NpZ25tZW50OiAnYmlvJyB9LFxuICAgICAgeyByb3c6IDAsIGNvbDogMywgc3VubGlnaHQ6ICdzdW5ueScsIHNvaWw6ICdsb2FtJywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdiaW8nIH0sXG4gICAgICB7IHJvdzogMSwgY29sOiAwLCBzdW5saWdodDogJ3NoYWRlZCcsIHNvaWw6ICdsb2FtJywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdjb250cm9sJyB9LFxuICAgICAgeyByb3c6IDEsIGNvbDogMSwgc3VubGlnaHQ6ICdzaGFkZWQnLCBzb2lsOiAnbG9hbScsIGluaXRpYWxBc3NpZ25tZW50OiAnY29udHJvbCcgfSxcbiAgICAgIHsgcm93OiAxLCBjb2w6IDIsIHN1bmxpZ2h0OiAnc2hhZGVkJywgc29pbDogJ2xvYW0nLCBpbml0aWFsQXNzaWdubWVudDogJ2NvbnRyb2wnIH0sXG4gICAgICB7IHJvdzogMSwgY29sOiAzLCBzdW5saWdodDogJ3NoYWRlZCcsIHNvaWw6ICdsb2FtJywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdjb250cm9sJyB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpbmRleDogMSxcbiAgICBzaG9ydFRpdGxlOiAnVHJpYWwgMi80JyxcbiAgICB0aXRsZTogJ1BsYWNlYm8gJiBEb3VibGUtQmxpbmRpbmcnLFxuICAgIGNvbmNlcHRUYWc6ICdPYnNlcnZlciAmIENhcmUgQmlhcycsXG4gICAgcm93czogMixcbiAgICBjb2xzOiA0LFxuICAgIGhhc0RpYWdub3NlU3RlcDogdHJ1ZSxcbiAgICBuYWl2ZUNsYWltOiAnVW5ibGluZGVkIExhYiBOb3RlOiBcIkNhcmV0YWtlcnMgZWFnZXJseSBtaXN0ZWQgbGFiZWxlZCBCaW8tRmVydGlsaXplciBwbG90cyBleHRyYSFcIicsXG4gICAgZGlhZ25vc2VQcm9tcHQ6ICdTdW5saWdodCBhbmQgc29pbCBhcmUgdW5pZm9ybSBub3cuIFdoYXQgaGlkZGVuIGJpYXMgc3RpbGwgdGhyZWF0ZW5zIGNhdXNhbCB2YWxpZGl0eT8nLFxuICAgIGNob2ljZXM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICd1bmJsaW5kZWRfYmlhcycsXG4gICAgICAgIHRleHQ6ICdObyBQbGFjZWJvICYgVW5ibGluZGVkIFx1MjAxNCBjYXJldGFrZXJzIGdpdmUgZXh0cmEgY2FyZSB0byBwbG90cyBsYWJlbGVkIEJpby1GZXJ0aWxpemVyLicsXG4gICAgICAgIGNvcnJlY3Q6IHRydWUsXG4gICAgICAgIGZlZWRiYWNrOiAnRXhhY3RseSEgQWRkIGFuIGluZXJ0IFBsYWNlYm8gTWlzdCBjb250cm9sIGFuZCBlbmFibGUgRG91YmxlLUJsaW5kIGNvZGluZyBzbyBldmVyeSBwbG90IGdldHMgaWRlbnRpY2FsIGNhcmUuJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnc2hhZGVfaXNzdWUnLFxuICAgICAgICB0ZXh0OiAnSGFsZiB0aGUgZ3JlZW5ob3VzZSBpcyBzdHVjayBpbiBkZWVwIHNoYWRlLicsXG4gICAgICAgIGNvcnJlY3Q6IGZhbHNlLFxuICAgICAgICBmZWVkYmFjazogJ0FsbCA4IHBsb3RzIGFyZSBTdW5ueSBSaWNoIExvYW0gaGVyZS4gTm90aWNlIHRoZSBib2xkIEJpby1GZXJ0aWxpemVyIGxhYmVscyB2aXNpYmxlIHRvIGNhcmV0YWtlcnMhJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnbmVlZF9mcm9zdCcsXG4gICAgICAgIHRleHQ6ICdQbGFudHMgbmVlZCBjb2xkIGZyb3N0IHRvIGFic29yYiBudXRyaWVudHMuJyxcbiAgICAgICAgY29ycmVjdDogZmFsc2UsXG4gICAgICAgIGZlZWRiYWNrOiAnRnJvc3QgZGFtYWdlcyBwZXRhbHMhIFRoaW5rIGFib3V0IGhvdyBrbm93aW5nIHRoZSB0cmVhdG1lbnQgbGFiZWwgY2hhbmdlcyBjYXJldGFrZXIgYmVoYXZpb3IuJyxcbiAgICAgIH0sXG4gICAgXSxcbiAgICByZXF1aXJlc1BsYWNlYm86IHRydWUsXG4gICAgcmVxdWlyZXNCbGluZGluZzogdHJ1ZSxcbiAgICByZXF1aXJlc0Jsb2NraW5nOiBmYWxzZSxcbiAgICBtaW5SZXBsaWNhdGVzUGVyR3JvdXA6IDMsXG4gICAgaGFzRnJvc3Q6IGZhbHNlLFxuICAgIHRyaWFsRHVyYXRpb246IDUuNSxcbiAgICBmcm9zdFdhdmVzOiBbXSxcbiAgICBzZXR1cEhpbnQ6ICdBc3NpZ24gQmlvLUZlcnRpbGl6ZXIgJiBQbGFjZWJvIE1pc3QsIGVuYWJsZSBEb3VibGUtQmxpbmQgQ29kaW5nLCBSYW5kb21pemUsIHRoZW4gUnVuIFRyaWFsLicsXG4gICAgcGxvdExheW91dDogW1xuICAgICAgeyByb3c6IDAsIGNvbDogMCwgc3VubGlnaHQ6ICdzdW5ueScsIHNvaWw6ICdsb2FtJywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdiaW8nIH0sXG4gICAgICB7IHJvdzogMCwgY29sOiAxLCBzdW5saWdodDogJ3N1bm55Jywgc29pbDogJ2xvYW0nLCBpbml0aWFsQXNzaWdubWVudDogJ2NvbnRyb2wnIH0sXG4gICAgICB7IHJvdzogMCwgY29sOiAyLCBzdW5saWdodDogJ3N1bm55Jywgc29pbDogJ2xvYW0nLCBpbml0aWFsQXNzaWdubWVudDogJ2JpbycgfSxcbiAgICAgIHsgcm93OiAwLCBjb2w6IDMsIHN1bmxpZ2h0OiAnc3VubnknLCBzb2lsOiAnbG9hbScsIGluaXRpYWxBc3NpZ25tZW50OiAnY29udHJvbCcgfSxcbiAgICAgIHsgcm93OiAxLCBjb2w6IDAsIHN1bmxpZ2h0OiAnc3VubnknLCBzb2lsOiAnbG9hbScsIGluaXRpYWxBc3NpZ25tZW50OiAnY29udHJvbCcgfSxcbiAgICAgIHsgcm93OiAxLCBjb2w6IDEsIHN1bmxpZ2h0OiAnc3VubnknLCBzb2lsOiAnbG9hbScsIGluaXRpYWxBc3NpZ25tZW50OiAnYmlvJyB9LFxuICAgICAgeyByb3c6IDEsIGNvbDogMiwgc3VubGlnaHQ6ICdzdW5ueScsIHNvaWw6ICdsb2FtJywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdjb250cm9sJyB9LFxuICAgICAgeyByb3c6IDEsIGNvbDogMywgc3VubGlnaHQ6ICdzdW5ueScsIHNvaWw6ICdsb2FtJywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdiaW8nIH0sXG4gICAgXSxcbiAgfSxcbiAge1xuICAgIGluZGV4OiAyLFxuICAgIHNob3J0VGl0bGU6ICdUcmlhbCAzLzQnLFxuICAgIHRpdGxlOiAnQmxvY2tpbmcgJiBSZXBsaWNhdGlvbicsXG4gICAgY29uY2VwdFRhZzogJ1JhbmRvbWl6ZWQgQmxvY2sgRGVzaWduJyxcbiAgICByb3dzOiAzLFxuICAgIGNvbHM6IDQsXG4gICAgaGFzRGlhZ25vc2VTdGVwOiB0cnVlLFxuICAgIG5haXZlQ2xhaW06ICdNaXhlZCBGaWVsZCBEYXRhOiBcIllpZWxkIG5vaXNlIGlzIGh1Z2UgYWNyb3NzIFN1bm55IExvYW0sIFN1bm55IFNhbmQsIGFuZCBTaGFkZWQgU2FuZCFcIicsXG4gICAgZGlhZ25vc2VQcm9tcHQ6ICdUaHJlZSBkaXN0aW5jdCBTdW5saWdodCArIFNvaWwgaGFiaXRhdHMgZXhpc3QuIEhvdyBzaG91bGQgd2Ugc3RydWN0dXJlIHRoaXMgMTItcGxvdCB0cmlhbD8nLFxuICAgIGNob2ljZXM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdibG9ja19kZXNpZ24nLFxuICAgICAgICB0ZXh0OiAnR3JvdXAgbWF0Y2hpbmcgU3VubGlnaHQgKyBTb2lsIHBsb3RzIGludG8gaG9tb2dlbmVvdXMgQmxvY2tzIChBLCBCLCBDKSwgdGhlbiByYW5kb21pemUgcmVwbGljYXRlcyBpbnNpZGUgZWFjaCBibG9jay4nLFxuICAgICAgICBjb3JyZWN0OiB0cnVlLFxuICAgICAgICBmZWVkYmFjazogJ0JyaWxsaWFudCEgQmxvY2tpbmcgcmVtb3ZlcyBoYWJpdGF0IHZhcmlhbmNlLCBhbmQgMisgcmVwbGljYXRlcyBwZXIgZ3JvdXAgaW5zaWRlIGVhY2ggYmxvY2sgY29uZmlybSBjYXVzYXRpb24uJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnc2luZ2xlX3Bsb3QnLFxuICAgICAgICB0ZXh0OiAnVGVzdCBvbmx5IDEgQmlvLUZlcnRpbGl6ZXIgcGxvdCBhbmQgMSBQbGFjZWJvIHBsb3QgdG8ga2VlcCBpdCBzaW1wbGUuJyxcbiAgICAgICAgY29ycmVjdDogZmFsc2UsXG4gICAgICAgIGZlZWRiYWNrOiAnV2l0aG91dCByZXBsaWNhdGlvbiwgcmFuZG9tIGNoYW5jZSBvciBhIHNpbmdsZSBiYWQgcGxvdCBjYW4gc2tldyB0aGUgd2hvbGUgcmVzdWx0LicsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ21peF9ibG9ja3MnLFxuICAgICAgICB0ZXh0OiAnUHV0IGFsbCBTYW5keSBwbG90cyBpbiBQbGFjZWJvIGFuZCBhbGwgTG9hbSBwbG90cyBpbiBCaW8tRmVydGlsaXplci4nLFxuICAgICAgICBjb3JyZWN0OiBmYWxzZSxcbiAgICAgICAgZmVlZGJhY2s6ICdUaGF0IHdvdWxkIGNvbmZvdW5kIHNvaWwgZmVydGlsaXR5IHdpdGggdGhlIGJpby1mZXJ0aWxpemVyIScsXG4gICAgICB9LFxuICAgIF0sXG4gICAgcmVxdWlyZXNQbGFjZWJvOiB0cnVlLFxuICAgIHJlcXVpcmVzQmxpbmRpbmc6IHRydWUsXG4gICAgcmVxdWlyZXNCbG9ja2luZzogdHJ1ZSxcbiAgICBtaW5SZXBsaWNhdGVzUGVyR3JvdXA6IDIsXG4gICAgaGFzRnJvc3Q6IGZhbHNlLFxuICAgIHRyaWFsRHVyYXRpb246IDYuMCxcbiAgICBmcm9zdFdhdmVzOiBbXSxcbiAgICBzZXR1cEhpbnQ6ICdBc3NpZ24gbWF0Y2hpbmcgcm93cyB0byBCbG9ja3MgQSwgQiAmIEMsIGVuYWJsZSBEb3VibGUtQmxpbmQsIFJhbmRvbWl6ZSBXaXRoaW4gQmxvY2tzLCB0aGVuIFJ1biBUcmlhbC4nLFxuICAgIHBsb3RMYXlvdXQ6IFtcbiAgICAgIC8vIFJvdyAwOiBTdW5ueSArIFJpY2ggTG9hbVxuICAgICAgeyByb3c6IDAsIGNvbDogMCwgc3VubGlnaHQ6ICdzdW5ueScsIHNvaWw6ICdsb2FtJywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdub25lJyB9LFxuICAgICAgeyByb3c6IDAsIGNvbDogMSwgc3VubGlnaHQ6ICdzdW5ueScsIHNvaWw6ICdsb2FtJywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdub25lJyB9LFxuICAgICAgeyByb3c6IDAsIGNvbDogMiwgc3VubGlnaHQ6ICdzdW5ueScsIHNvaWw6ICdsb2FtJywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdub25lJyB9LFxuICAgICAgeyByb3c6IDAsIGNvbDogMywgc3VubGlnaHQ6ICdzdW5ueScsIHNvaWw6ICdsb2FtJywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdub25lJyB9LFxuICAgICAgLy8gUm93IDE6IFN1bm55ICsgU2FuZHlcbiAgICAgIHsgcm93OiAxLCBjb2w6IDAsIHN1bmxpZ2h0OiAnc3VubnknLCBzb2lsOiAnc2FuZHknLCBpbml0aWFsQXNzaWdubWVudDogJ25vbmUnIH0sXG4gICAgICB7IHJvdzogMSwgY29sOiAxLCBzdW5saWdodDogJ3N1bm55Jywgc29pbDogJ3NhbmR5JywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdub25lJyB9LFxuICAgICAgeyByb3c6IDEsIGNvbDogMiwgc3VubGlnaHQ6ICdzdW5ueScsIHNvaWw6ICdzYW5keScsIGluaXRpYWxBc3NpZ25tZW50OiAnbm9uZScgfSxcbiAgICAgIHsgcm93OiAxLCBjb2w6IDMsIHN1bmxpZ2h0OiAnc3VubnknLCBzb2lsOiAnc2FuZHknLCBpbml0aWFsQXNzaWdubWVudDogJ25vbmUnIH0sXG4gICAgICAvLyBSb3cgMjogU2hhZGVkICsgU2FuZHlcbiAgICAgIHsgcm93OiAyLCBjb2w6IDAsIHN1bmxpZ2h0OiAnc2hhZGVkJywgc29pbDogJ3NhbmR5JywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdub25lJyB9LFxuICAgICAgeyByb3c6IDIsIGNvbDogMSwgc3VubGlnaHQ6ICdzaGFkZWQnLCBzb2lsOiAnc2FuZHknLCBpbml0aWFsQXNzaWdubWVudDogJ25vbmUnIH0sXG4gICAgICB7IHJvdzogMiwgY29sOiAyLCBzdW5saWdodDogJ3NoYWRlZCcsIHNvaWw6ICdzYW5keScsIGluaXRpYWxBc3NpZ25tZW50OiAnbm9uZScgfSxcbiAgICAgIHsgcm93OiAyLCBjb2w6IDMsIHN1bmxpZ2h0OiAnc2hhZGVkJywgc29pbDogJ3NhbmR5JywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdub25lJyB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpbmRleDogMyxcbiAgICBzaG9ydFRpdGxlOiAnVHJpYWwgNC80JyxcbiAgICB0aXRsZTogJ0Zyb3N0IFdhdmVzICYgRmluYWwgVHJpYWwnLFxuICAgIGNvbmNlcHRUYWc6ICdMaXZlIFRoZXJtYWwgRGVmZW5zZScsXG4gICAgcm93czogMyxcbiAgICBjb2xzOiA0LFxuICAgIGhhc0RpYWdub3NlU3RlcDogZmFsc2UsXG4gICAgbmFpdmVDbGFpbTogJycsXG4gICAgZGlhZ25vc2VQcm9tcHQ6ICcnLFxuICAgIGNob2ljZXM6IFtdLFxuICAgIHJlcXVpcmVzUGxhY2VibzogdHJ1ZSxcbiAgICByZXF1aXJlc0JsaW5kaW5nOiB0cnVlLFxuICAgIHJlcXVpcmVzQmxvY2tpbmc6IHRydWUsXG4gICAgbWluUmVwbGljYXRlc1Blckdyb3VwOiAyLFxuICAgIGhhc0Zyb3N0OiB0cnVlLFxuICAgIHRyaWFsRHVyYXRpb246IDE0LjAsXG4gICAgZnJvc3RXYXZlczogW1xuICAgICAgeyBzdGFydFRpbWU6IDIuMiwgZHVyYXRpb246IDMuNCwgdGFyZ2V0Um93OiAwIH0sXG4gICAgICB7IHN0YXJ0VGltZTogNi4yLCBkdXJhdGlvbjogMy40LCB0YXJnZXRSb3c6IDIgfSxcbiAgICAgIHsgc3RhcnRUaW1lOiA5LjgsIGR1cmF0aW9uOiAzLjQsIHRhcmdldFJvdzogMSB9LFxuICAgIF0sXG4gICAgc2V0dXBIaW50OiAnQ29uZmlndXJlIEJsb2NrcyBBL0IvQywgRG91YmxlLUJsaW5kIFBsYWNlYm8gJiBSYW5kb21pemUgXHUyMDE0IHRoZW4gdGFwIFJvdyBIZWF0ZXJzIGR1cmluZyBGcm9zdCBXYXZlcyEnLFxuICAgIHBsb3RMYXlvdXQ6IFtcbiAgICAgIHsgcm93OiAwLCBjb2w6IDAsIHN1bmxpZ2h0OiAnc3VubnknLCBzb2lsOiAnbG9hbScsIGluaXRpYWxBc3NpZ25tZW50OiAnbm9uZScgfSxcbiAgICAgIHsgcm93OiAwLCBjb2w6IDEsIHN1bmxpZ2h0OiAnc3VubnknLCBzb2lsOiAnbG9hbScsIGluaXRpYWxBc3NpZ25tZW50OiAnbm9uZScgfSxcbiAgICAgIHsgcm93OiAwLCBjb2w6IDIsIHN1bmxpZ2h0OiAnc3VubnknLCBzb2lsOiAnbG9hbScsIGluaXRpYWxBc3NpZ25tZW50OiAnbm9uZScgfSxcbiAgICAgIHsgcm93OiAwLCBjb2w6IDMsIHN1bmxpZ2h0OiAnc3VubnknLCBzb2lsOiAnbG9hbScsIGluaXRpYWxBc3NpZ25tZW50OiAnbm9uZScgfSxcbiAgICAgIHsgcm93OiAxLCBjb2w6IDAsIHN1bmxpZ2h0OiAnc3VubnknLCBzb2lsOiAnc2FuZHknLCBpbml0aWFsQXNzaWdubWVudDogJ25vbmUnIH0sXG4gICAgICB7IHJvdzogMSwgY29sOiAxLCBzdW5saWdodDogJ3N1bm55Jywgc29pbDogJ3NhbmR5JywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdub25lJyB9LFxuICAgICAgeyByb3c6IDEsIGNvbDogMiwgc3VubGlnaHQ6ICdzdW5ueScsIHNvaWw6ICdzYW5keScsIGluaXRpYWxBc3NpZ25tZW50OiAnbm9uZScgfSxcbiAgICAgIHsgcm93OiAxLCBjb2w6IDMsIHN1bmxpZ2h0OiAnc3VubnknLCBzb2lsOiAnc2FuZHknLCBpbml0aWFsQXNzaWdubWVudDogJ25vbmUnIH0sXG4gICAgICB7IHJvdzogMiwgY29sOiAwLCBzdW5saWdodDogJ3NoYWRlZCcsIHNvaWw6ICdzYW5keScsIGluaXRpYWxBc3NpZ25tZW50OiAnbm9uZScgfSxcbiAgICAgIHsgcm93OiAyLCBjb2w6IDEsIHN1bmxpZ2h0OiAnc2hhZGVkJywgc29pbDogJ3NhbmR5JywgaW5pdGlhbEFzc2lnbm1lbnQ6ICdub25lJyB9LFxuICAgICAgeyByb3c6IDIsIGNvbDogMiwgc3VubGlnaHQ6ICdzaGFkZWQnLCBzb2lsOiAnc2FuZHknLCBpbml0aWFsQXNzaWdubWVudDogJ25vbmUnIH0sXG4gICAgICB7IHJvdzogMiwgY29sOiAzLCBzdW5saWdodDogJ3NoYWRlZCcsIHNvaWw6ICdzYW5keScsIGluaXRpYWxBc3NpZ25tZW50OiAnbm9uZScgfSxcbiAgICBdLFxuICB9LFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUluaXRpYWxQbG90cyhsZXZlbDogTGV2ZWxDb25maWcpOiBQbG90U3RhdGVbXSB7XG4gIHJldHVybiBsZXZlbC5wbG90TGF5b3V0Lm1hcCgocCwgaWR4KSA9PiAoe1xuICAgIGlkOiBpZHgsXG4gICAgcm93OiBwLnJvdyxcbiAgICBjb2w6IHAuY29sLFxuICAgIHN1bmxpZ2h0OiBwLnN1bmxpZ2h0LFxuICAgIHNvaWw6IHAuc29pbCxcbiAgICBhc3NpZ25tZW50OiBwLmluaXRpYWxBc3NpZ25tZW50LFxuICAgIGJsb2NrOiAnbm9uZScsXG4gICAgYmxpbmRDb2RlOiBgUC0ke1N0cmluZy5mcm9tQ2hhckNvZGUoNjUgKyBwLnJvdyl9JHtwLmNvbCArIDF9YCxcbiAgICBncm93dGg6IGxldmVsLmhhc0RpYWdub3NlU3RlcCAmJiBwLmluaXRpYWxBc3NpZ25tZW50ICE9PSAnbm9uZScgPyAwLjcyIDogMC4wOCxcbiAgICB5aWVsZEtnOiAwLFxuICAgIGZyb3plbjogZmFsc2UsXG4gICAgZnJvc3RFeHBvc3VyZTogMCxcbiAgICBoYXJ2ZXN0ZWQ6IGZhbHNlLFxuICAgIG11dGFudE5hbWU6IE1VVEFOVF9QTEFOVF9OQU1FU1tpZHggJSBNVVRBTlRfUExBTlRfTkFNRVMubGVuZ3RoXSxcbiAgfSkpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZXZhbHVhdGVTZXR1cENoZWNrcyhcbiAgbGV2ZWw6IExldmVsQ29uZmlnLFxuICBwbG90czogUGxvdFN0YXRlW10sXG4gIGJsaW5kRW5hYmxlZDogYm9vbGVhblxuKTogVHJpYWxSZXN1bHRbJ2NoZWNrcyddIHtcbiAgY29uc3QgYmlvUGxvdHMgPSBwbG90cy5maWx0ZXIoKHApID0+IHAuYXNzaWdubWVudCA9PT0gJ2JpbycpO1xuICBjb25zdCBjdHJsVHlwZSA9IGxldmVsLnJlcXVpcmVzUGxhY2VibyA/ICdwbGFjZWJvJyA6ICdjb250cm9sJztcbiAgY29uc3QgY3RybFBsb3RzID0gcGxvdHMuZmlsdGVyKChwKSA9PiBwLmFzc2lnbm1lbnQgPT09IGN0cmxUeXBlIHx8ICghbGV2ZWwucmVxdWlyZXNQbGFjZWJvICYmIHAuYXNzaWdubWVudCA9PT0gJ3BsYWNlYm8nKSk7XG5cbiAgY29uc3QgcGxhY2Vib1VzZWQgPSAhbGV2ZWwucmVxdWlyZXNQbGFjZWJvIHx8IHBsb3RzLmZpbHRlcigocCkgPT4gcC5hc3NpZ25tZW50ID09PSAncGxhY2VibycpLmxlbmd0aCA+PSBsZXZlbC5taW5SZXBsaWNhdGVzUGVyR3JvdXA7XG4gIGNvbnN0IGJsaW5kZWQgPSAhbGV2ZWwucmVxdWlyZXNCbGluZGluZyB8fCBibGluZEVuYWJsZWQ7XG5cbiAgLy8gQ2hlY2sgaG9tb2dlbmVvdXMgYmxvY2tpbmcgaWYgcmVxdWlyZWRcbiAgbGV0IGJsb2Nrc0hvbW9nZW5lb3VzID0gdHJ1ZTtcbiAgaWYgKGxldmVsLnJlcXVpcmVzQmxvY2tpbmcpIHtcbiAgICBjb25zdCB1c2VkQmxvY2tzOiBCbG9ja0lkW10gPSBbJ0EnLCAnQicsICdDJ107XG4gICAgY29uc3QgYWxsQXNzaWduZWRUb0Jsb2NrID0gcGxvdHMuZXZlcnkoKHApID0+IHAuYmxvY2sgIT09ICdub25lJyk7XG4gICAgaWYgKCFhbGxBc3NpZ25lZFRvQmxvY2spIHtcbiAgICAgIGJsb2Nrc0hvbW9nZW5lb3VzID0gZmFsc2U7XG4gICAgfSBlbHNlIHtcbiAgICAgIGZvciAoY29uc3QgYiBvZiB1c2VkQmxvY2tzKSB7XG4gICAgICAgIGNvbnN0IGJwID0gcGxvdHMuZmlsdGVyKChwKSA9PiBwLmJsb2NrID09PSBiKTtcbiAgICAgICAgaWYgKGJwLmxlbmd0aCA8IDIpIHtcbiAgICAgICAgICBibG9ja3NIb21vZ2VuZW91cyA9IGZhbHNlO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IHJlZlN1biA9IGJwWzBdLnN1bmxpZ2h0O1xuICAgICAgICBjb25zdCByZWZTb2lsID0gYnBbMF0uc29pbDtcbiAgICAgICAgaWYgKCFicC5ldmVyeSgocCkgPT4gcC5zdW5saWdodCA9PT0gcmVmU3VuICYmIHAuc29pbCA9PT0gcmVmU29pbCkpIHtcbiAgICAgICAgICBibG9ja3NIb21vZ2VuZW91cyA9IGZhbHNlO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgLy8gQ2hlY2sgYmFsYW5jZSAvIG5vbi1jb25mb3VuZGVkIHJhbmRvbWl6YXRpb24gYWNyb3NzIGVudmlyb25tZW50YWwgc3RyYXRhXG4gIGxldCByYW5kb21pemVkT3JCYWxhbmNlZCA9IGJpb1Bsb3RzLmxlbmd0aCA+PSBsZXZlbC5taW5SZXBsaWNhdGVzUGVyR3JvdXAgJiYgY3RybFBsb3RzLmxlbmd0aCA+PSBsZXZlbC5taW5SZXBsaWNhdGVzUGVyR3JvdXA7XG4gIGlmIChyYW5kb21pemVkT3JCYWxhbmNlZCkge1xuICAgIC8vIEdyb3VwIGJ5IGVudmlyb25tZW50IHRyYWl0IGtleSAoc3VubGlnaHR8c29pbClcbiAgICBjb25zdCBzdHJhdGEgPSBuZXcgTWFwPHN0cmluZywgUGxvdFN0YXRlW10+KCk7XG4gICAgZm9yIChjb25zdCBwIG9mIHBsb3RzKSB7XG4gICAgICBjb25zdCBrZXkgPSBgJHtwLnN1bmxpZ2h0fXwke3Auc29pbH1gO1xuICAgICAgY29uc3QgbGlzdCA9IHN0cmF0YS5nZXQoa2V5KSA/PyBbXTtcbiAgICAgIGxpc3QucHVzaChwKTtcbiAgICAgIHN0cmF0YS5zZXQoa2V5LCBsaXN0KTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBncm91cCBvZiBzdHJhdGEudmFsdWVzKCkpIHtcbiAgICAgIGNvbnN0IGJDb3VudCA9IGdyb3VwLmZpbHRlcigocCkgPT4gcC5hc3NpZ25tZW50ID09PSAnYmlvJykubGVuZ3RoO1xuICAgICAgY29uc3QgY0NvdW50ID0gZ3JvdXAuZmlsdGVyKChwKSA9PiBwLmFzc2lnbm1lbnQgPT09IGN0cmxUeXBlIHx8ICghbGV2ZWwucmVxdWlyZXNQbGFjZWJvICYmIHAuYXNzaWdubWVudCA9PT0gJ3BsYWNlYm8nKSkubGVuZ3RoO1xuICAgICAgaWYgKGJDb3VudCA9PT0gMCB8fCBjQ291bnQgPT09IDApIHtcbiAgICAgICAgcmFuZG9taXplZE9yQmFsYW5jZWQgPSBmYWxzZTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgICBpZiAoTWF0aC5hYnMoYkNvdW50IC0gY0NvdW50KSA+IDEpIHtcbiAgICAgICAgcmFuZG9taXplZE9yQmFsYW5jZWQgPSBmYWxzZTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgLy8gQ2hlY2sgcmVwbGljYXRpb24gKGluIGJsb2NrZWQgZGVzaWducywgYXQgbGVhc3QgMiBwZXIgdHJlYXRtZW50IHBlciBibG9jaylcbiAgbGV0IHJlcGxpY2F0ZWQgPSBiaW9QbG90cy5sZW5ndGggPj0gbGV2ZWwubWluUmVwbGljYXRlc1Blckdyb3VwICYmIGN0cmxQbG90cy5sZW5ndGggPj0gbGV2ZWwubWluUmVwbGljYXRlc1Blckdyb3VwO1xuICBpZiAobGV2ZWwucmVxdWlyZXNCbG9ja2luZyAmJiBibG9ja3NIb21vZ2VuZW91cykge1xuICAgIGZvciAoY29uc3QgYiBvZiBbJ0EnLCAnQicsICdDJ10gYXMgQmxvY2tJZFtdKSB7XG4gICAgICBjb25zdCBicCA9IHBsb3RzLmZpbHRlcigocCkgPT4gcC5ibG9jayA9PT0gYik7XG4gICAgICBjb25zdCBiQmlvID0gYnAuZmlsdGVyKChwKSA9PiBwLmFzc2lnbm1lbnQgPT09ICdiaW8nKS5sZW5ndGg7XG4gICAgICBjb25zdCBiQ3RybCA9IGJwLmZpbHRlcigocCkgPT4gcC5hc3NpZ25tZW50ID09PSAncGxhY2VibycpLmxlbmd0aDtcbiAgICAgIGlmIChiQmlvIDwgMiB8fCBiQ3RybCA8IDIpIHtcbiAgICAgICAgcmVwbGljYXRlZCA9IGZhbHNlO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBmcm96ZW5Db3VudCA9IHBsb3RzLmZpbHRlcigocCkgPT4gcC5mcm96ZW4pLmxlbmd0aDtcbiAgY29uc3QgZnJvc3RTdXJ2aXZlZCA9ICFsZXZlbC5oYXNGcm9zdCB8fCBmcm96ZW5Db3VudCA8PSAyO1xuXG4gIHJldHVybiB7XG4gICAgcmFuZG9taXplZE9yQmFsYW5jZWQsXG4gICAgcGxhY2Vib1VzZWQsXG4gICAgYmxpbmRlZCxcbiAgICBibG9ja3NIb21vZ2VuZW91cyxcbiAgICByZXBsaWNhdGVkLFxuICAgIGZyb3N0U3Vydml2ZWQsXG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzaW11bGF0ZVRyaWFsUmVzdWx0KFxuICBsZXZlbDogTGV2ZWxDb25maWcsXG4gIHBsb3RzOiBQbG90U3RhdGVbXSxcbiAgYmxpbmRFbmFibGVkOiBib29sZWFuXG4pOiBUcmlhbFJlc3VsdCB7XG4gIGNvbnN0IGNoZWNrcyA9IGV2YWx1YXRlU2V0dXBDaGVja3MobGV2ZWwsIHBsb3RzLCBibGluZEVuYWJsZWQpO1xuICBjb25zdCBmcm96ZW5Db3VudCA9IHBsb3RzLmZpbHRlcigocCkgPT4gcC5mcm96ZW4pLmxlbmd0aDtcblxuICAvLyBEZXRlcm1pbmlzdGljIHNlZWRlZC1saWtlIG1pY3JvLW5vaXNlIHBlciBwbG90IHNvIHJlcGVhdGVkIHJ1bnMgZmVlbCBuYXR1cmFsIHlldCByZWxpYWJsZVxuICBmb3IgKGNvbnN0IHAgb2YgcGxvdHMpIHtcbiAgICBjb25zdCBzdW5Cb251cyA9IHAuc3VubGlnaHQgPT09ICdzdW5ueScgPyA0LjIgOiAwLjA7XG4gICAgY29uc3Qgc29pbEJvbnVzID0gcC5zb2lsID09PSAnbG9hbScgPyAyLjYgOiAwLjA7XG4gICAgY29uc3QgYmlvVHJ1ZUVmZmVjdCA9IHAuYXNzaWdubWVudCA9PT0gJ2JpbycgPyAzLjggOiAwLjA7XG4gICAgY29uc3QgdW5ibGluZEJpYXMgPSAhYmxpbmRFbmFibGVkICYmIHAuYXNzaWdubWVudCA9PT0gJ2JpbycgPyAxLjQgOiAwLjA7XG4gICAgY29uc3QgbWljcm9Ob2lzZSA9ICgocC5pZCAqIDM3ICsgMTEpICUgNyAtIDMpICogMC4xNjtcbiAgICBsZXQgcmF3WWllbGQgPSA2LjIgKyBzdW5Cb251cyArIHNvaWxCb251cyArIGJpb1RydWVFZmZlY3QgKyB1bmJsaW5kQmlhcyArIG1pY3JvTm9pc2U7XG4gICAgaWYgKHAuZnJvemVuKSB7XG4gICAgICByYXdZaWVsZCAqPSAwLjI4O1xuICAgIH1cbiAgICBwLnlpZWxkS2cgPSBNYXRoLm1heCgxLjIsIE51bWJlcihyYXdZaWVsZC50b0ZpeGVkKDEpKSk7XG4gIH1cblxuICBjb25zdCBiaW9QbG90cyA9IHBsb3RzLmZpbHRlcigocCkgPT4gcC5hc3NpZ25tZW50ID09PSAnYmlvJyk7XG4gIGNvbnN0IGN0cmxQbG90cyA9IHBsb3RzLmZpbHRlcigocCkgPT4gcC5hc3NpZ25tZW50ID09PSAncGxhY2VibycgfHwgcC5hc3NpZ25tZW50ID09PSAnY29udHJvbCcpO1xuXG4gIGNvbnN0IGJpb01lYW4gPSBiaW9QbG90cy5sZW5ndGhcbiAgICA/IE51bWJlcigoYmlvUGxvdHMucmVkdWNlKChzLCBwKSA9PiBzICsgcC55aWVsZEtnLCAwKSAvIGJpb1Bsb3RzLmxlbmd0aCkudG9GaXhlZCgxKSlcbiAgICA6IDA7XG4gIGNvbnN0IGNvbnRyb2xNZWFuID0gY3RybFBsb3RzLmxlbmd0aFxuICAgID8gTnVtYmVyKChjdHJsUGxvdHMucmVkdWNlKChzLCBwKSA9PiBzICsgcC55aWVsZEtnLCAwKSAvIGN0cmxQbG90cy5sZW5ndGgpLnRvRml4ZWQoMSkpXG4gICAgOiAwO1xuICBjb25zdCBkaWZmS2cgPSBOdW1iZXIoKGJpb01lYW4gLSBjb250cm9sTWVhbikudG9GaXhlZCgxKSk7XG5cbiAgY29uc3QgdmFsaWQgPVxuICAgIGNoZWNrcy5yYW5kb21pemVkT3JCYWxhbmNlZCAmJlxuICAgIGNoZWNrcy5wbGFjZWJvVXNlZCAmJlxuICAgIGNoZWNrcy5ibGluZGVkICYmXG4gICAgY2hlY2tzLmJsb2Nrc0hvbW9nZW5lb3VzICYmXG4gICAgY2hlY2tzLnJlcGxpY2F0ZWQgJiZcbiAgICBjaGVja3MuZnJvc3RTdXJ2aXZlZDtcblxuICBsZXQgcFZhbHVlID0gMC4wMDg7XG4gIGxldCB2ZXJkaWN0VGl0bGUgPSAnQ0FVU0FUSU9OIENPTkZJUk1FRCEnO1xuICBsZXQgdmVyZGljdFJlYXNvbiA9ICdWYWxpZCBleHBlcmltZW50YWwgY29udHJvbHMgaXNvbGF0ZSB0aGUgdHJ1ZSBCaW8tRmVydGlsaXplciB5aWVsZCBib29zdC4nO1xuXG4gIGlmICghdmFsaWQpIHtcbiAgICBwVmFsdWUgPSAwLjM0O1xuICAgIHZlcmRpY3RUaXRsZSA9ICdDT05GT1VOREVEIC8gSU5WQUxJRCBUUklBTCc7XG4gICAgaWYgKCFjaGVja3MuZnJvc3RTdXJ2aXZlZCkge1xuICAgICAgcFZhbHVlID0gMC4yMTtcbiAgICAgIHZlcmRpY3RSZWFzb24gPSBgJHtmcm96ZW5Db3VudH0gbXV0YW50IHBsb3RzIGZyb3plIGR1cmluZyB0aGUgZnJvc3Qgd2F2ZSwgcnVpbmluZyBzdGF0aXN0aWNhbCBwb3dlci4gQWN0aXZhdGUgUm93IEhlYXRlcnMgaW4gdGltZSFgO1xuICAgIH0gZWxzZSBpZiAoIWNoZWNrcy5ibG9ja3NIb21vZ2VuZW91cykge1xuICAgICAgdmVyZGljdFJlYXNvbiA9ICdCbG9ja3MgbWl4IGRpZmZlcmVudCBTdW5saWdodCBvciBTb2lsIHpvbmVzISBBc3NpZ24gZWFjaCBob21vZ2VuZW91cyByb3cgdG8gaXRzIG93biBCbG9jayAoQSwgQiwgQykuJztcbiAgICB9IGVsc2UgaWYgKCFjaGVja3MucGxhY2Vib1VzZWQpIHtcbiAgICAgIHZlcmRpY3RSZWFzb24gPSAnTWlzc2luZyBQbGFjZWJvIE1pc3QgY29udHJvbCBncm91cCEgQXNzaWduIFBsYWNlYm8gTWlzdCBzbyBjb250cm9sIHBsb3RzIHJlY2VpdmUgZXF1YWwgbWlzdGluZy4nO1xuICAgIH0gZWxzZSBpZiAoIWNoZWNrcy5ibGluZGVkKSB7XG4gICAgICB2ZXJkaWN0UmVhc29uID0gJ1RyaWFsIGlzIFVuYmxpbmRlZCEgRW5hYmxlIERvdWJsZS1CbGluZCBDb2Rpbmcgc28gY2FyZXRha2VycyBjYW5ub3QgZmF2b3IgbGFiZWxlZCBwbG90cy4nO1xuICAgIH0gZWxzZSBpZiAoIWNoZWNrcy5yYW5kb21pemVkT3JCYWxhbmNlZCkge1xuICAgICAgdmVyZGljdFJlYXNvbiA9ICdUcmVhdG1lbnQgaXMgY29uZm91bmRlZCB3aXRoIFN1bmxpZ2h0L1NvaWwhIFJhbmRvbWl6ZSBzbyBCaW8tRmVydGlsaXplciAmIENvbnRyb2wgYXBwZWFyIGluIGV2ZXJ5IHpvbmUuJztcbiAgICB9IGVsc2UgaWYgKCFjaGVja3MucmVwbGljYXRlZCkge1xuICAgICAgdmVyZGljdFJlYXNvbiA9ICdJbnN1ZmZpY2llbnQgcmVwbGljYXRpb24hIEVuc3VyZSBhdCBsZWFzdCAyIHJlcGxpY2F0ZXMgcGVyIHRyZWF0bWVudCBncm91cCBpbnNpZGUgZXZlcnkgYmxvY2suJztcbiAgICB9XG4gIH0gZWxzZSB7XG4gICAgcFZhbHVlID0gbGV2ZWwuaW5kZXggPT09IDAgPyAwLjAxOCA6IGxldmVsLmluZGV4ID09PSAxID8gMC4wMDkgOiBsZXZlbC5pbmRleCA9PT0gMiA/IDAuMDAzIDogMC4wMDA4O1xuICAgIGlmIChsZXZlbC5pbmRleCA9PT0gMykge1xuICAgICAgdmVyZGljdFRpdGxlID0gJ0NBVVNBVElPTiBQUk9WRU4gXHUyMDE0IFBFRVIgUkVWSUVXIFBBU1NFRCEnO1xuICAgICAgdmVyZGljdFJlYXNvbiA9ICdBbGwgNCBtZXRob2RvbG9naWNhbCBwaWxsYXJzIHVwaGVsZCBhbmQgbXV0YW50IGJsb29tcyBwcm90ZWN0ZWQgZnJvbSBmcm9zdC4gV2VsY29tZSB0byB0aGUgQ3JvcCBGZXN0aXZhbCEnO1xuICAgIH1cbiAgfVxuXG4gIHJldHVybiB7XG4gICAgdmFsaWQsXG4gICAgYmlvTWVhbixcbiAgICBjb250cm9sTWVhbixcbiAgICBkaWZmS2csXG4gICAgcFZhbHVlLFxuICAgIGZyb3plbkNvdW50LFxuICAgIHZlcmRpY3RUaXRsZSxcbiAgICB2ZXJkaWN0UmVhc29uLFxuICAgIGNoZWNrcyxcbiAgfTtcbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmV4cG9ydCB0eXBlIFNmeEtleSA9XG4gIHwgJ2NsaWNrJ1xuICB8ICdhc3NpZ24nXG4gIHwgJ3NodWZmbGUnXG4gIHwgJ2JsaW5kJ1xuICB8ICdncm93J1xuICB8ICdmcm9zdCdcbiAgfCAnaGVhdGVyJ1xuICB8ICdzdWNjZXNzJ1xuICB8ICdlcnJvcidcbiAgfCAnaGFydmVzdCdcbiAgfCAnZmFuZmFyZSc7XG5cbmNsYXNzIFNvdW5kQ29udHJvbGxlciB7XG4gIHByaXZhdGUgYXVkaW86IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBsb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5hdWRpbyA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4zNixcbiAgICAgIHNmeFZvbHVtZTogMC42NSxcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAnYmxpbmRfcGxvdF90cmlhbHNfbXV0ZWQnLFxuICAgICAgZGVmYXVsdFNmeE1pbkdhcE1zOiA0NSxcbiAgICB9KTtcbiAgfVxuXG4gIGFzeW5jIGluaXQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5sb2FkZWQgPSB0cnVlO1xuICAgIGF3YWl0IHRoaXMuYXVkaW8ubG9hZCh7XG4gICAgICBiZ206ICdhc3NldHMvYXVkaW8vYmdtX2xhYi5tcDMnLFxuICAgICAgY2xpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X2NsaWNrLndhdicsXG4gICAgICBhc3NpZ246ICdhc3NldHMvYXVkaW8vc2Z4X2Fzc2lnbi53YXYnLFxuICAgICAgc2h1ZmZsZTogJ2Fzc2V0cy9hdWRpby9zZnhfc2h1ZmZsZS53YXYnLFxuICAgICAgYmxpbmQ6ICdhc3NldHMvYXVkaW8vc2Z4X2JsaW5kLndhdicsXG4gICAgICBncm93OiAnYXNzZXRzL2F1ZGlvL3NmeF9ncm93LndhdicsXG4gICAgICBmcm9zdDogJ2Fzc2V0cy9hdWRpby9zZnhfZnJvc3Qud2F2JyxcbiAgICAgIGhlYXRlcjogJ2Fzc2V0cy9hdWRpby9zZnhfaGVhdGVyLndhdicsXG4gICAgICBzdWNjZXNzOiAnYXNzZXRzL2F1ZGlvL3NmeF9zdWNjZXNzLndhdicsXG4gICAgICBlcnJvcjogJ2Fzc2V0cy9hdWRpby9zZnhfZXJyb3Iud2F2JyxcbiAgICAgIGhhcnZlc3Q6ICdhc3NldHMvYXVkaW8vc2Z4X2hhcnZlc3Qud2F2JyxcbiAgICAgIGZhbmZhcmU6ICdhc3NldHMvYXVkaW8vc2Z4X2ZhbmZhcmUud2F2JyxcbiAgICB9KTtcbiAgfVxuXG4gIHVubG9ja0FuZFN0YXJ0QmdtKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgaWYgKCF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjM0LCBmYWRlTXM6IDQwMCB9KTtcbiAgICB9XG4gIH1cblxuICBwbGF5KGtleTogU2Z4S2V5LCByYXRlID0gMS4wKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KGtleSwgeyByYXRlLCBqaXR0ZXI6IDAuMDQgfSk7XG4gIH1cblxuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuYXVkaW8uaXNNdXRlZCgpO1xuICB9XG59XG5cbmV4cG9ydCBjb25zdCBzb3VuZCA9IG5ldyBTb3VuZENvbnRyb2xsZXIoKTtcbiIsICJpbXBvcnQgeyBldmFsdWF0ZVNldHVwQ2hlY2tzIH0gZnJvbSAnLi9sZXZlbHMnO1xuaW1wb3J0IHtcbiAgR2FtZVNjcmVlbixcbiAgSGVhdGVyU3RhdGUsXG4gIExldmVsQ29uZmlnLFxuICBMZXZlbFBoYXNlLFxuICBQbG90U3RhdGUsXG4gIFRvb2xNb2RlLFxuICBUcmlhbFJlc3VsdCxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVUlTdGF0ZSB7XG4gIHNjcmVlbjogR2FtZVNjcmVlbjtcbiAgbGV2ZWw6IExldmVsQ29uZmlnO1xuICBwaGFzZTogTGV2ZWxQaGFzZTtcbiAgcGxvdHM6IFBsb3RTdGF0ZVtdO1xuICBhY3RpdmVUb29sOiBUb29sTW9kZTtcbiAgYmxpbmRFbmFibGVkOiBib29sZWFuO1xuICBzY29yZTogbnVtYmVyO1xuICBtdXRlZDogYm9vbGVhbjtcbiAgZGlhZ25vc2VGZWVkYmFjazogc3RyaW5nO1xuICB3cm9uZ0Nob2ljZUlkczogc3RyaW5nW107XG4gIHRyaWFsUHJvZ3Jlc3M6IG51bWJlcjsgLy8gMC4uMVxuICBhY3RpdmVGcm9zdFJvd3M6IG51bWJlcltdO1xuICB3YXJuaW5nRnJvc3RSb3dzOiBudW1iZXJbXTtcbiAgaGVhdGVyczogSGVhdGVyU3RhdGVbXTtcbiAgcmVzdWx0OiBUcmlhbFJlc3VsdCB8IG51bGw7XG4gIGhhcnZlc3RlZENvdW50OiBudW1iZXI7XG4gIHRvdGFsRmVzdGl2YWxQbGFudHM6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBVSUhhbmRsZXJzIHtcbiAgb25TdGFydEdhbWU6ICgpID0+IHZvaWQ7XG4gIG9uU2VsZWN0Q2hvaWNlOiAoY2hvaWNlSWQ6IHN0cmluZykgPT4gdm9pZDtcbiAgb25TZWxlY3RUb29sOiAodG9vbDogVG9vbE1vZGUpID0+IHZvaWQ7XG4gIG9uVG9nZ2xlQmxpbmQ6ICgpID0+IHZvaWQ7XG4gIG9uQXV0b0Jsb2NrOiAoKSA9PiB2b2lkO1xuICBvblJhbmRvbWl6ZTogKCkgPT4gdm9pZDtcbiAgb25SdW5UcmlhbDogKCkgPT4gdm9pZDtcbiAgb25BY3RpdmF0ZUhlYXRlcjogKHJvdzogbnVtYmVyKSA9PiB2b2lkO1xuICBvblJldHJ5U2V0dXA6ICgpID0+IHZvaWQ7XG4gIG9uTmV4dExldmVsOiAoKSA9PiB2b2lkO1xuICBvbkVudGVyRmVzdGl2YWw6ICgpID0+IHZvaWQ7XG4gIG9uUGxheUFnYWluOiAoKSA9PiB2b2lkO1xuICBvblRvZ2dsZU11dGU6ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBMYWJVSSB7XG4gIHByaXZhdGUgcm9vdDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaGFuZGxlcnM6IFVJSGFuZGxlcnM7XG4gIHByaXZhdGUgbGFzdFJlbmRlcktleSA9ICcnO1xuXG4gIGNvbnN0cnVjdG9yKHJvb3Q6IEhUTUxFbGVtZW50LCBoYW5kbGVyczogVUlIYW5kbGVycykge1xuICAgIHRoaXMucm9vdCA9IHJvb3Q7XG4gICAgdGhpcy5oYW5kbGVycyA9IGhhbmRsZXJzO1xuICB9XG5cbiAgcmVuZGVyKHN0YXRlOiBVSVN0YXRlLCBmb3JjZSA9IGZhbHNlKTogdm9pZCB7XG4gICAgLy8gRmFzdCBzdHJ1Y3R1cmFsIGtleSB0byBhdm9pZCByZS1jcmVhdGluZyBET00gd2hpbGUgZHJhZ2dpbmcvY2xpY2tpbmcgYXQgNjBIelxuICAgIGNvbnN0IGhlYXRlcktleSA9IHN0YXRlLmhlYXRlcnNcbiAgICAgIC5tYXAoKGgpID0+IGAke2gucm93fToke01hdGguY2VpbChoLmFjdGl2ZVJlbWFpbmluZyl9OiR7TWF0aC5jZWlsKGguY29vbGRvd25SZW1haW5pbmcpfWApXG4gICAgICAuam9pbignLCcpO1xuICAgIGNvbnN0IHBsb3RLZXkgPSBzdGF0ZS5wbG90cy5tYXAoKHApID0+IGAke3AuYXNzaWdubWVudFswXX0ke3AuYmxvY2t9JHtwLmZyb3plbiA/ICdGJyA6ICcnfWApLmpvaW4oJycpO1xuICAgIGNvbnN0IGtleSA9IFtcbiAgICAgIHN0YXRlLnNjcmVlbixcbiAgICAgIHN0YXRlLmxldmVsLmluZGV4LFxuICAgICAgc3RhdGUucGhhc2UsXG4gICAgICBzdGF0ZS5hY3RpdmVUb29sLFxuICAgICAgc3RhdGUuYmxpbmRFbmFibGVkLFxuICAgICAgc3RhdGUuc2NvcmUsXG4gICAgICBzdGF0ZS5tdXRlZCxcbiAgICAgIHN0YXRlLmRpYWdub3NlRmVlZGJhY2ssXG4gICAgICBzdGF0ZS53cm9uZ0Nob2ljZUlkcy5qb2luKCcsJyksXG4gICAgICBNYXRoLnJvdW5kKHN0YXRlLnRyaWFsUHJvZ3Jlc3MgKiAyNSksXG4gICAgICBzdGF0ZS5hY3RpdmVGcm9zdFJvd3Muam9pbignLCcpLFxuICAgICAgc3RhdGUud2FybmluZ0Zyb3N0Um93cy5qb2luKCcsJyksXG4gICAgICBoZWF0ZXJLZXksXG4gICAgICBwbG90S2V5LFxuICAgICAgc3RhdGUuaGFydmVzdGVkQ291bnQsXG4gICAgICBzdGF0ZS5yZXN1bHQgPyBgJHtzdGF0ZS5yZXN1bHQudmFsaWR9OiR7c3RhdGUucmVzdWx0LmJpb01lYW59YCA6ICdub25lJyxcbiAgICBdLmpvaW4oJ3wnKTtcblxuICAgIGlmICghZm9yY2UgJiYga2V5ID09PSB0aGlzLmxhc3RSZW5kZXJLZXkpIHJldHVybjtcbiAgICB0aGlzLmxhc3RSZW5kZXJLZXkgPSBrZXk7XG5cbiAgICBpZiAoc3RhdGUuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICB0aGlzLnJlbmRlclRpdGxlKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHN0YXRlLnNjcmVlbiA9PT0gJ2Zlc3RpdmFsJykge1xuICAgICAgdGhpcy5yZW5kZXJGZXN0aXZhbChzdGF0ZSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgdGhpcy5yZW5kZXJQbGF5aW5nKHN0YXRlKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyVGl0bGUoKTogdm9pZCB7XG4gICAgdGhpcy5yb290LmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJ0aXRsZS1vdmVybGF5XCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJ0aXRsZS1wbGFxdWVcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwidGl0bGUtYmFkZ2VcIj5Cb3RhbmljYWwgJmFtcDsgQ2xpbmljYWwgVHJpYWwgTGFiPC9kaXY+XG4gICAgICAgICAgPGgxIGNsYXNzPVwidGl0bGUtaGVhZGluZ1wiPkJMSU5EIFBMT1QgVFJJQUxTPC9oMT5cbiAgICAgICAgICA8cCBjbGFzcz1cInRpdGxlLXN1YlwiPlxuICAgICAgICAgICAgUHJvdmUgd2hldGhlciB0aGUgbmV3IDxzdHJvbmc+QmlvLUZlcnRpbGl6ZXI8L3N0cm9uZz4gdHJ1bHkgYm9vc3RzIGNyb3AgeWllbGQuXG4gICAgICAgICAgICBTcG90IGhpZGRlbiBjb25mb3VuZGVycywgd2lyZSBkb3VibGUtYmxpbmQgcGxhY2VibyBjb250cm9scywgYmxvY2sgYnkgc3VubGlnaHQgJmFtcDsgc29pbCxcbiAgICAgICAgICAgIGFuZCBzaGllbGQgZGVsaWNhdGUgbXV0YW50IHBldGFscyBmcm9tIGZyb3N0IVxuICAgICAgICAgIDwvcD5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwidGl0bGUtcGlsbHNcIj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidGl0bGUtcGlsbFwiPjEuIFNwb3QgQ29uZm91bmRlcnM8L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInRpdGxlLXBpbGxcIj4yLiBEb3VibGUtQmxpbmQgUGxhY2Vibzwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidGl0bGUtcGlsbFwiPjMuIEJsb2NrICZhbXA7IFJlcGxpY2F0ZTwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidGl0bGUtcGlsbFwiPjQuIEZyb3N0IEhlYXRlcnM8L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGJ1dHRvbiBpZD1cImJ0bi1zdGFydC1nYW1lXCIgY2xhc3M9XCJidG4tcHJpbWFyeSBpbnRlcmFjdGl2ZVwiIHR5cGU9XCJidXR0b25cIj5cbiAgICAgICAgICAgIFNUQVJUIFRSSUFMU1xuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG4gICAgY29uc3QgYnRuID0gdGhpcy5yb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEJ1dHRvbkVsZW1lbnQ+KCcjYnRuLXN0YXJ0LWdhbWUnKTtcbiAgICBidG4/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5oYW5kbGVycy5vblN0YXJ0R2FtZSgpKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyRmVzdGl2YWwoc3RhdGU6IFVJU3RhdGUpOiB2b2lkIHtcbiAgICBjb25zdCBtdXRlTGFiZWwgPSBzdGF0ZS5tdXRlZCA/ICdTRlg6IE9GRicgOiAnU0ZYOiBPTic7XG4gICAgY29uc3QgYWxsRG9uZSA9IHN0YXRlLmhhcnZlc3RlZENvdW50ID49IHN0YXRlLnRvdGFsRmVzdGl2YWxQbGFudHM7XG4gICAgdGhpcy5yb290LmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJodWQtdG9wXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJodWQtdGl0bGUtZ3JvdXAgaW50ZXJhY3RpdmVcIj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImh1ZC1sZXZlbC10YWdcIj5DQVVTQVRJT04gUFJPVkVOPC9zcGFuPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiaHVkLWxldmVsLW5hbWVcIj5NdXRhbnQgQ3JvcCBGZXN0aXZhbDwvc3Bhbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJodWQtY29udHJvbHMgaW50ZXJhY3RpdmVcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiaHVkLXNjb3JlLXBpbGxcIj5TQ09SRSAke3N0YXRlLnNjb3JlfTwvZGl2PlxuICAgICAgICAgIDxidXR0b24gaWQ9XCJidG4tbXV0ZVwiIGNsYXNzPVwiYnRuLWljb25cIiB0eXBlPVwiYnV0dG9uXCI+JHttdXRlTGFiZWx9PC9idXR0b24+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiZmVzdGl2YWwtYmFubmVyIGludGVyYWN0aXZlXCI+XG4gICAgICAgIDxkaXY+XG4gICAgICAgICAgPGgyIGNsYXNzPVwiZmVzdGl2YWwtdGl0bGVcIj5DUk9QIEZFU1RJVkFMIENFTEVCUkFUSU9OITwvaDI+XG4gICAgICAgICAgPHAgY2xhc3M9XCJmZXN0aXZhbC1zdWJcIj5cbiAgICAgICAgICAgICR7XG4gICAgICAgICAgICAgIGFsbERvbmVcbiAgICAgICAgICAgICAgICA/ICdBbGwgMTIgTXV0YW50IFN1cGVyLVBsYW50cyBoYXJ2ZXN0ZWQhIEJpby1GZXJ0aWxpemVyIGNhdXNhdGlvbiB2ZXJpZmllZCAocCA8IDAuMDAxKS4nXG4gICAgICAgICAgICAgICAgOiBgVGFwIHJhZGlhbnQgbXV0YW50IHN1cGVyLXBsYW50cyBpbiB0aGUgZ3JlZW5ob3VzZSB0byBoYXJ2ZXN0ISAoJHtzdGF0ZS5oYXJ2ZXN0ZWRDb3VudH0vJHtzdGF0ZS50b3RhbEZlc3RpdmFsUGxhbnRzfSBoYXJ2ZXN0ZWQpYFxuICAgICAgICAgICAgfVxuICAgICAgICAgIDwvcD5cbiAgICAgICAgPC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJmZXN0aXZhbC1mb290ZXIgaW50ZXJhY3RpdmVcIj5cbiAgICAgICAgPHNwYW4gc3R5bGU9XCJmb250LWZhbWlseTp2YXIoLS1mb250LWRpc3BsYXkpO2ZvbnQtc2l6ZToxNXB4O2NvbG9yOnZhcigtLXRlYWwtZGVlcCk7XCI+XG4gICAgICAgICAgNC80IFRyaWFscyBWYWxpZGF0ZWQgJmJ1bGw7IEhhcnZlc3RlZCAke3N0YXRlLmhhcnZlc3RlZENvdW50fS8ke3N0YXRlLnRvdGFsRmVzdGl2YWxQbGFudHN9XG4gICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPGJ1dHRvbiBpZD1cImJ0bi1wbGF5LWFnYWluXCIgY2xhc3M9XCJidG4tcHJpbWFyeVwiIHR5cGU9XCJidXR0b25cIiBzdHlsZT1cInBhZGRpbmc6OHB4IDE4cHg7Zm9udC1zaXplOjE1cHg7bWluLWhlaWdodDo0NHB4O1wiPlxuICAgICAgICAgIFBMQVkgQUdBSU5cbiAgICAgICAgPC9idXR0b24+XG4gICAgICA8L2Rpdj5cbiAgICBgO1xuICAgIHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKCcjYnRuLW11dGUnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmhhbmRsZXJzLm9uVG9nZ2xlTXV0ZSgpKTtcbiAgICB0aGlzLnJvb3QucXVlcnlTZWxlY3RvcignI2J0bi1wbGF5LWFnYWluJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5oYW5kbGVycy5vblBsYXlBZ2FpbigpKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyUGxheWluZyhzdGF0ZTogVUlTdGF0ZSk6IHZvaWQge1xuICAgIGNvbnN0IG11dGVMYWJlbCA9IHN0YXRlLm11dGVkID8gJ1NGWDogT0ZGJyA6ICdTRlg6IE9OJztcbiAgICBsZXQgaGludFRleHQgPSBzdGF0ZS5sZXZlbC5zZXR1cEhpbnQ7XG4gICAgaWYgKHN0YXRlLnBoYXNlID09PSAnZGlhZ25vc2UnKSB7XG4gICAgICBoaW50VGV4dCA9ICdJbnNwZWN0IHRoZSBncmVlbmhvdXNlIHBsb3RzLCB0aGVuIGlkZW50aWZ5IHRoZSBoaWRkZW4gY29uZm91bmRlciBvbiB0aGUgcmlnaHQgYm9hcmQuJztcbiAgICB9IGVsc2UgaWYgKHN0YXRlLnBoYXNlID09PSAncnVubmluZycpIHtcbiAgICAgIGhpbnRUZXh0ID0gc3RhdGUubGV2ZWwuaGFzRnJvc3RcbiAgICAgICAgPyAnRlJPU1QgV0FUQ0g6IFRhcCBSb3cgSGVhdGVycyAob24gYm9hcmQgb3IgaW4gZ3JlZW5ob3VzZSkgd2hlbiBpY3kgd2FybmluZ3MgZmxhc2ghJ1xuICAgICAgICA6ICdSdW5uaW5nIHJhbmRvbWl6ZWQgdHJpYWwuLi4gQ29sbGVjdGluZyB5aWVsZCBtZWFzdXJlbWVudHMgYWNyb3NzIGFsbCBwbG90cy4nO1xuICAgIH0gZWxzZSBpZiAoc3RhdGUucGhhc2UgPT09ICdyZXN1bHRzJyAmJiBzdGF0ZS5yZXN1bHQpIHtcbiAgICAgIGhpbnRUZXh0ID0gc3RhdGUucmVzdWx0LnZhbGlkXG4gICAgICAgID8gJ1ZhbGlkIGNhdXNhbCBldmlkZW5jZSByZWNvcmRlZCEgQWR2YW5jZSB0byB0aGUgbmV4dCBsYWIgdHJpYWwuJ1xuICAgICAgICA6ICdUcmlhbCB3YXMgY29uZm91bmRlZCBvciBpbnZhbGlkIFx1MjAxNCBpbnNwZWN0IHRoZSByZXBvcnQgYW5kIHJlZmluZSB5b3VyIGRlc2lnbi4nO1xuICAgIH1cblxuICAgIGxldCBwYW5lbEh0bWwgPSAnJztcbiAgICBpZiAoc3RhdGUucGhhc2UgPT09ICdkaWFnbm9zZScpIHtcbiAgICAgIHBhbmVsSHRtbCA9IHRoaXMuYnVpbGREaWFnbm9zZVBhbmVsKHN0YXRlKTtcbiAgICB9IGVsc2UgaWYgKHN0YXRlLnBoYXNlID09PSAnc2V0dXAnKSB7XG4gICAgICBwYW5lbEh0bWwgPSB0aGlzLmJ1aWxkU2V0dXBQYW5lbChzdGF0ZSk7XG4gICAgfSBlbHNlIGlmIChzdGF0ZS5waGFzZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBwYW5lbEh0bWwgPSB0aGlzLmJ1aWxkUnVubmluZ1BhbmVsKHN0YXRlKTtcbiAgICB9IGVsc2UgaWYgKHN0YXRlLnBoYXNlID09PSAncmVzdWx0cycgJiYgc3RhdGUucmVzdWx0KSB7XG4gICAgICBwYW5lbEh0bWwgPSB0aGlzLmJ1aWxkUmVzdWx0c1BhbmVsKHN0YXRlLCBzdGF0ZS5yZXN1bHQpO1xuICAgIH1cblxuICAgIHRoaXMucm9vdC5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2IGNsYXNzPVwiaHVkLXRvcFwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwiaHVkLXRpdGxlLWdyb3VwIGludGVyYWN0aXZlXCI+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJodWQtbGV2ZWwtdGFnXCI+JHtzdGF0ZS5sZXZlbC5zaG9ydFRpdGxlfTwvc3Bhbj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImh1ZC1sZXZlbC1uYW1lXCI+JHtzdGF0ZS5sZXZlbC50aXRsZX08L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiaHVkLWhpbnQtYmFyXCI+XG4gICAgICAgICAgPHN0cm9uZz5TVEVQOjwvc3Ryb25nPiAke2hpbnRUZXh0fVxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImh1ZC1jb250cm9scyBpbnRlcmFjdGl2ZVwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJodWQtc2NvcmUtcGlsbFwiPlNDT1JFICR7c3RhdGUuc2NvcmV9PC9kaXY+XG4gICAgICAgICAgPGJ1dHRvbiBpZD1cImJ0bi1tdXRlXCIgY2xhc3M9XCJidG4taWNvblwiIHR5cGU9XCJidXR0b25cIj4ke211dGVMYWJlbH08L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJodWQtYm9keVwiPlxuICAgICAgICA8YXNpZGUgY2xhc3M9XCJib2FyZC1wYW5lbCBpbnRlcmFjdGl2ZVwiPlxuICAgICAgICAgICR7cGFuZWxIdG1sfVxuICAgICAgICA8L2FzaWRlPlxuICAgICAgPC9kaXY+XG4gICAgYDtcblxuICAgIHRoaXMuYmluZFBsYXlpbmdFdmVudHMoc3RhdGUpO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZERpYWdub3NlUGFuZWwoc3RhdGU6IFVJU3RhdGUpOiBzdHJpbmcge1xuICAgIGNvbnN0IGNob2ljZXNIdG1sID0gc3RhdGUubGV2ZWwuY2hvaWNlc1xuICAgICAgLm1hcCgoYykgPT4ge1xuICAgICAgICBjb25zdCBpc1dyb25nID0gc3RhdGUud3JvbmdDaG9pY2VJZHMuaW5jbHVkZXMoYy5pZCk7XG4gICAgICAgIHJldHVybiBgXG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImNob2ljZS1idG4gJHtpc1dyb25nID8gJ3dyb25nJyA6ICcnfVwiIGRhdGEtY2hvaWNlPVwiJHtjLmlkfVwiIHR5cGU9XCJidXR0b25cIj5cbiAgICAgICAgICAgICR7Yy50ZXh0fVxuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICBgO1xuICAgICAgfSlcbiAgICAgIC5qb2luKCcnKTtcblxuICAgIGNvbnN0IGZiSHRtbCA9IHN0YXRlLmRpYWdub3NlRmVlZGJhY2tcbiAgICAgID8gYDxkaXYgY2xhc3M9XCJmZWVkYmFjay1ub3RlXCI+JHtzdGF0ZS5kaWFnbm9zZUZlZWRiYWNrfTwvZGl2PmBcbiAgICAgIDogJyc7XG5cbiAgICByZXR1cm4gYFxuICAgICAgPGgyIGNsYXNzPVwicGFuZWwtaGVhZGluZ1wiPlxuICAgICAgICA8c3Bhbj5TcG90IHRoZSBDb25mb3VuZGVyPC9zcGFuPlxuICAgICAgICA8c3BhbiBzdHlsZT1cImZvbnQtc2l6ZToxMnB4O2NvbG9yOnZhcigtLWFtYmVyKTtcIj5ESUFHTk9TVElDPC9zcGFuPlxuICAgICAgPC9oMj5cbiAgICAgIDxkaXYgY2xhc3M9XCJjbGFpbS1ib3hcIj5cbiAgICAgICAgPHN0cm9uZz5OYWl2ZSBDbGFpbSBVbmRlciBSZXZpZXc8L3N0cm9uZz5cbiAgICAgICAgJHtzdGF0ZS5sZXZlbC5uYWl2ZUNsYWltfVxuICAgICAgPC9kaXY+XG4gICAgICA8cCBjbGFzcz1cInBhbmVsLWRlc2NcIj4ke3N0YXRlLmxldmVsLmRpYWdub3NlUHJvbXB0fTwvcD5cbiAgICAgIDxkaXYgY2xhc3M9XCJjaG9pY2UtbGlzdFwiPlxuICAgICAgICAke2Nob2ljZXNIdG1sfVxuICAgICAgPC9kaXY+XG4gICAgICAke2ZiSHRtbH1cbiAgICBgO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZFNldHVwUGFuZWwoc3RhdGU6IFVJU3RhdGUpOiBzdHJpbmcge1xuICAgIGNvbnN0IGx2bCA9IHN0YXRlLmxldmVsO1xuICAgIGNvbnN0IGNoZWNrcyA9IGV2YWx1YXRlU2V0dXBDaGVja3MobHZsLCBzdGF0ZS5wbG90cywgc3RhdGUuYmxpbmRFbmFibGVkKTtcbiAgICBjb25zdCBiaW9Db3VudCA9IHN0YXRlLnBsb3RzLmZpbHRlcigocCkgPT4gcC5hc3NpZ25tZW50ID09PSAnYmlvJykubGVuZ3RoO1xuICAgIGNvbnN0IGN0cmxDb3VudCA9IHN0YXRlLnBsb3RzLmZpbHRlcihcbiAgICAgIChwKSA9PiBwLmFzc2lnbm1lbnQgPT09IChsdmwucmVxdWlyZXNQbGFjZWJvID8gJ3BsYWNlYm8nIDogJ2NvbnRyb2wnKVxuICAgICkubGVuZ3RoO1xuXG4gICAgY29uc3QgY3RybFRvb2w6IFRvb2xNb2RlID0gbHZsLnJlcXVpcmVzUGxhY2VibyA/ICdwbGFjZWJvJyA6ICdjb250cm9sJztcbiAgICBjb25zdCBjdHJsTGFiZWwgPSBsdmwucmVxdWlyZXNQbGFjZWJvID8gYFBsYWNlYm8gKCR7Y3RybENvdW50fSlgIDogYENvbnRyb2wgKCR7Y3RybENvdW50fSlgO1xuXG4gICAgY29uc3QgYmxvY2tUb29sc0h0bWwgPSBsdmwucmVxdWlyZXNCbG9ja2luZ1xuICAgICAgPyBgXG4gICAgICAgIDxkaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cInRvb2wtc2VjdGlvbi1sYWJlbFwiPjEuIEhvbW9nZW5lb3VzIEJsb2NrcyAoVGFwIFBsb3RzIG9yIEF1dG8pPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cInRvb2wtZ3JpZCB0aHJlZVwiPlxuICAgICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cInRvb2wtYnRuICR7c3RhdGUuYWN0aXZlVG9vbCA9PT0gJ2Jsb2NrQScgPyAnYWN0aXZlJyA6ICcnfVwiIGRhdGEtdG9vbD1cImJsb2NrQVwiIHR5cGU9XCJidXR0b25cIj5cbiAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJ0b29sLWRvdFwiIHN0eWxlPVwiYmFja2dyb3VuZDojZjU5ZTBiXCI+PC9zcGFuPkJsayBBXG4gICAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJ0b29sLWJ0biAke3N0YXRlLmFjdGl2ZVRvb2wgPT09ICdibG9ja0InID8gJ2FjdGl2ZScgOiAnJ31cIiBkYXRhLXRvb2w9XCJibG9ja0JcIiB0eXBlPVwiYnV0dG9uXCI+XG4gICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidG9vbC1kb3RcIiBzdHlsZT1cImJhY2tncm91bmQ6IzBlYTVlOVwiPjwvc3Bhbj5CbGsgQlxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwidG9vbC1idG4gJHtzdGF0ZS5hY3RpdmVUb29sID09PSAnYmxvY2tDJyA/ICdhY3RpdmUnIDogJyd9XCIgZGF0YS10b29sPVwiYmxvY2tDXCIgdHlwZT1cImJ1dHRvblwiPlxuICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cInRvb2wtZG90XCIgc3R5bGU9XCJiYWNrZ3JvdW5kOiNhODU1ZjdcIj48L3NwYW4+QmxrIENcbiAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxidXR0b24gaWQ9XCJidG4tYXV0by1ibG9ja1wiIGNsYXNzPVwiYnRuLXNlY29uZGFyeVwiIHR5cGU9XCJidXR0b25cIiBzdHlsZT1cIndpZHRoOjEwMCU7bWFyZ2luLXRvcDo2cHg7XCI+XG4gICAgICAgICAgICBBdXRvLUJsb2NrIGJ5IFN1biAmYW1wOyBTb2lsXG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgIDwvZGl2PlxuICAgICAgYFxuICAgICAgOiAnJztcblxuICAgIGNvbnN0IGJsaW5kVG9nZ2xlSHRtbCA9IGx2bC5yZXF1aXJlc0JsaW5kaW5nXG4gICAgICA/IGBcbiAgICAgICAgPGJ1dHRvbiBpZD1cImJ0bi10b2dnbGUtYmxpbmRcIiBjbGFzcz1cInRvZ2dsZS1yb3cgJHtzdGF0ZS5ibGluZEVuYWJsZWQgPyAnYWN0aXZlJyA6ICcnfVwiIHR5cGU9XCJidXR0b25cIj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cInRvZ2dsZS1sYWJlbFwiPkRvdWJsZS1CbGluZCBDb2Rpbmc8L3NwYW4+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJ0b2dnbGUtcGlsbFwiPiR7c3RhdGUuYmxpbmRFbmFibGVkID8gJ0JMSU5EIE9OJyA6ICdPRkYnfTwvc3Bhbj5cbiAgICAgICAgPC9idXR0b24+XG4gICAgICBgXG4gICAgICA6ICcnO1xuXG4gICAgY29uc3QgY2hlY2tSb3cgPSAoZG9uZTogYm9vbGVhbiwgbGFiZWw6IHN0cmluZykgPT4gYFxuICAgICAgPGRpdiBjbGFzcz1cImNoZWNrLWl0ZW0gJHtkb25lID8gJ2RvbmUnIDogJyd9XCI+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiY2hlY2stYmFkZ2VcIj4ke2RvbmUgPyAnXHUyNzEzJyA6ICdcdTAwQjcnfTwvc3Bhbj5cbiAgICAgICAgPHNwYW4+JHtsYWJlbH08L3NwYW4+XG4gICAgICA8L2Rpdj5cbiAgICBgO1xuXG4gICAgY29uc3QgY2hlY2tsaXN0SHRtbCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJjaGVja2xpc3RcIj5cbiAgICAgICAgJHtsdmwucmVxdWlyZXNCbG9ja2luZyA/IGNoZWNrUm93KGNoZWNrcy5ibG9ja3NIb21vZ2VuZW91cywgJ0hvbW9nZW5lb3VzIFN1bitTb2lsIEJsb2NrcyAoQSwgQiwgQyknKSA6ICcnfVxuICAgICAgICAke2x2bC5yZXF1aXJlc1BsYWNlYm8gPyBjaGVja1JvdyhjaGVja3MucGxhY2Vib1VzZWQsICdQbGFjZWJvIE1pc3QgQ29udHJvbCBHcm91cCBBc3NpZ25lZCcpIDogJyd9XG4gICAgICAgICR7bHZsLnJlcXVpcmVzQmxpbmRpbmcgPyBjaGVja1JvdyhjaGVja3MuYmxpbmRlZCwgJ0RvdWJsZS1CbGluZCBDb2RpbmcgRW5hYmxlZCcpIDogJyd9XG4gICAgICAgICR7Y2hlY2tSb3coY2hlY2tzLnJhbmRvbWl6ZWRPckJhbGFuY2VkLCAnQmFsYW5jZWQgLyBSYW5kb21pemVkIEFjcm9zcyBab25lcycpfVxuICAgICAgICAke2NoZWNrUm93KGNoZWNrcy5yZXBsaWNhdGVkLCBgUmVwbGljYXRpb24gKFx1MjI2NSR7bHZsLm1pblJlcGxpY2F0ZXNQZXJHcm91cH0gcGxvdHMvZ3JvdXAke2x2bC5yZXF1aXJlc0Jsb2NraW5nID8gJy9ibG9jaycgOiAnJ30pYCl9XG4gICAgICA8L2Rpdj5cbiAgICBgO1xuXG4gICAgY29uc3QgY2FuUnVuID0gYmlvQ291bnQgPiAwICYmIGN0cmxDb3VudCA+IDA7XG5cbiAgICByZXR1cm4gYFxuICAgICAgPGgyIGNsYXNzPVwicGFuZWwtaGVhZGluZ1wiPlxuICAgICAgICA8c3Bhbj5Bc3NpZ25tZW50IEJvYXJkPC9zcGFuPlxuICAgICAgICA8c3BhbiBzdHlsZT1cImZvbnQtc2l6ZToxMnB4O2NvbG9yOnZhcigtLXRlYWwtYnJpZ2h0KTtcIj4ke2x2bC5jb25jZXB0VGFnfTwvc3Bhbj5cbiAgICAgIDwvaDI+XG4gICAgICAke2Jsb2NrVG9vbHNIdG1sfVxuICAgICAgPGRpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInRvb2wtc2VjdGlvbi1sYWJlbFwiPiR7bHZsLnJlcXVpcmVzQmxvY2tpbmcgPyAnMi4gJyA6ICcnfVRhcCBQbG90cyB0byBBc3NpZ24gR3JvdXA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInRvb2wtZ3JpZFwiPlxuICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJ0b29sLWJ0biAke3N0YXRlLmFjdGl2ZVRvb2wgPT09ICdiaW8nID8gJ2FjdGl2ZScgOiAnJ31cIiBkYXRhLXRvb2w9XCJiaW9cIiB0eXBlPVwiYnV0dG9uXCI+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInRvb2wtZG90XCIgc3R5bGU9XCJiYWNrZ3JvdW5kOiMxMGI5ODFcIj48L3NwYW4+QmlvLUZlcnQgKCR7YmlvQ291bnR9KVxuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJ0b29sLWJ0biAke3N0YXRlLmFjdGl2ZVRvb2wgPT09IGN0cmxUb29sID8gJ2FjdGl2ZScgOiAnJ31cIiBkYXRhLXRvb2w9XCIke2N0cmxUb29sfVwiIHR5cGU9XCJidXR0b25cIj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidG9vbC1kb3RcIiBzdHlsZT1cImJhY2tncm91bmQ6JHtsdmwucmVxdWlyZXNQbGFjZWJvID8gJyMwMjg0YzcnIDogJyM2NDc0OGInfVwiPjwvc3Bhbj4ke2N0cmxMYWJlbH1cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICAgICR7YmxpbmRUb2dnbGVIdG1sfVxuICAgICAgJHtjaGVja2xpc3RIdG1sfVxuICAgICAgPGRpdiBjbGFzcz1cImFjdGlvbi1yb3dcIj5cbiAgICAgICAgPGJ1dHRvbiBpZD1cImJ0bi1yYW5kb21pemVcIiBjbGFzcz1cImJ0bi1zZWNvbmRhcnlcIiB0eXBlPVwiYnV0dG9uXCI+XG4gICAgICAgICAgUmFuZG9taXplXG4gICAgICAgIDwvYnV0dG9uPlxuICAgICAgICA8YnV0dG9uIGlkPVwiYnRuLXJ1bi10cmlhbFwiIGNsYXNzPVwiYnRuLXByaW1hcnlcIiB0eXBlPVwiYnV0dG9uXCIgJHtjYW5SdW4gPyAnJyA6ICdkaXNhYmxlZCd9IHN0eWxlPVwicGFkZGluZzoxMHB4IDE0cHg7Zm9udC1zaXplOjE1cHg7XCI+XG4gICAgICAgICAgUnVuIFRyaWFsXG4gICAgICAgIDwvYnV0dG9uPlxuICAgICAgPC9kaXY+XG4gICAgYDtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRSdW5uaW5nUGFuZWwoc3RhdGU6IFVJU3RhdGUpOiBzdHJpbmcge1xuICAgIGNvbnN0IHBjdCA9IE1hdGgubWluKDEwMCwgTWF0aC5yb3VuZChzdGF0ZS50cmlhbFByb2dyZXNzICogMTAwKSk7XG4gICAgbGV0IGZyb3N0SHRtbCA9ICcnO1xuXG4gICAgaWYgKHN0YXRlLmxldmVsLmhhc0Zyb3N0KSB7XG4gICAgICBjb25zdCBoYXNEYW5nZXIgPSBzdGF0ZS5hY3RpdmVGcm9zdFJvd3MubGVuZ3RoID4gMDtcbiAgICAgIGNvbnN0IGhhc1dhcm4gPSBzdGF0ZS53YXJuaW5nRnJvc3RSb3dzLmxlbmd0aCA+IDA7XG4gICAgICBjb25zdCBhbGVydFRleHQgPSBoYXNEYW5nZXJcbiAgICAgICAgPyBgRlJPU1QgV0FWRSBBQ1RJVkUgb24gUm93ICR7c3RhdGUuYWN0aXZlRnJvc3RSb3dzLm1hcCgocikgPT4gciArIDEpLmpvaW4oJywgJyl9ISBBY3RpdmF0ZSBIZWF0ZXIgTk9XIWBcbiAgICAgICAgOiBoYXNXYXJuXG4gICAgICAgICAgPyBgRnJvc3QgSW5jb21pbmcgb24gUm93ICR7c3RhdGUud2FybmluZ0Zyb3N0Um93cy5tYXAoKHIpID0+IHIgKyAxKS5qb2luKCcsICcpfSBcdTIwMTQgZ2V0IHJlYWR5IWBcbiAgICAgICAgICA6ICdHcmVlbmhvdXNlIHRlbXBlcmF0dXJlIHN0YWJsZS4gV2F0Y2ggZm9yIGZyb3N0IGFsZXJ0cyEnO1xuXG4gICAgICBjb25zdCBoZWF0ZXJCdG5zID0gc3RhdGUuaGVhdGVyc1xuICAgICAgICAubWFwKChoKSA9PiB7XG4gICAgICAgICAgY29uc3QgaXNIb3QgPSBoLmFjdGl2ZVJlbWFpbmluZyA+IDA7XG4gICAgICAgICAgY29uc3Qgb25DZCA9ICFpc0hvdCAmJiBoLmNvb2xkb3duUmVtYWluaW5nID4gMDtcbiAgICAgICAgICBjb25zdCBzdGF0dXMgPSBpc0hvdFxuICAgICAgICAgICAgPyBgV0FSTSAoJHtoLmFjdGl2ZVJlbWFpbmluZy50b0ZpeGVkKDEpfXMpYFxuICAgICAgICAgICAgOiBvbkNkXG4gICAgICAgICAgICAgID8gYENPT0xJTkcgKCR7aC5jb29sZG93blJlbWFpbmluZy50b0ZpeGVkKDEpfXMpYFxuICAgICAgICAgICAgICA6ICdBQ1RJVkFURSc7XG4gICAgICAgICAgcmV0dXJuIGBcbiAgICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJoZWF0ZXItYnRuICR7aXNIb3QgPyAnaG90JyA6ICcnfVwiIGRhdGEtaGVhdGVyLXJvdz1cIiR7aC5yb3d9XCIgdHlwZT1cImJ1dHRvblwiICR7aXNIb3QgfHwgb25DZCA/ICdkaXNhYmxlZCcgOiAnJ30+XG4gICAgICAgICAgICAgIDxzcGFuPlJvdyAke2gucm93ICsgMX0gSGVhdGVyPC9zcGFuPlxuICAgICAgICAgICAgICA8c3Bhbj4ke3N0YXR1c308L3NwYW4+XG4gICAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICBgO1xuICAgICAgICB9KVxuICAgICAgICAuam9pbignJyk7XG5cbiAgICAgIGZyb3N0SHRtbCA9IGBcbiAgICAgICAgPGRpdiBjbGFzcz1cImZyb3N0LWFsZXJ0ICR7aGFzRGFuZ2VyID8gJ2RhbmdlcicgOiAnJ31cIj5cbiAgICAgICAgICA8c3Ryb25nPlRoZXJtYWwgRGVmZW5zZTwvc3Ryb25nPjxiciAvPlxuICAgICAgICAgICR7YWxlcnRUZXh0fVxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImhlYXRlci1idG4tbGlzdFwiPlxuICAgICAgICAgICR7aGVhdGVyQnRuc31cbiAgICAgICAgPC9kaXY+XG4gICAgICBgO1xuICAgIH0gZWxzZSB7XG4gICAgICBmcm9zdEh0bWwgPSBgXG4gICAgICAgIDxwIGNsYXNzPVwicGFuZWwtZGVzY1wiPlxuICAgICAgICAgICR7c3RhdGUuYmxpbmRFbmFibGVkID8gJ0RvdWJsZS1CbGluZCBtaXN0aW5nIHByb3RvY29sIGFjdGl2ZSBcdTIwMTQgZXZhbHVhdG9ycyBjYW5ub3Qgc2VlIGdyb3VwIGxhYmVscy4nIDogJ0FwcGx5aW5nIGFzc2lnbmVkIHRyZWF0bWVudHMgYW5kIG1lYXN1cmluZyBib3RhbmljYWwgZ3Jvd3RoLi4uJ31cbiAgICAgICAgPC9wPlxuICAgICAgYDtcbiAgICB9XG5cbiAgICByZXR1cm4gYFxuICAgICAgPGgyIGNsYXNzPVwicGFuZWwtaGVhZGluZ1wiPlxuICAgICAgICA8c3Bhbj5MaXZlIFRyaWFsIFNpbXVsYXRpb248L3NwYW4+XG4gICAgICAgIDxzcGFuIHN0eWxlPVwiZm9udC1zaXplOjEzcHg7Y29sb3I6dmFyKC0tZW1lcmFsZCk7XCI+JHtwY3R9JTwvc3Bhbj5cbiAgICAgIDwvaDI+XG4gICAgICA8ZGl2IGNsYXNzPVwicHJvZ3Jlc3MtdHJhY2tcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInByb2dyZXNzLWZpbGxcIiBzdHlsZT1cIndpZHRoOiR7cGN0fSVcIj48L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgICAgJHtmcm9zdEh0bWx9XG4gICAgYDtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRSZXN1bHRzUGFuZWwoc3RhdGU6IFVJU3RhdGUsIHJlczogVHJpYWxSZXN1bHQpOiBzdHJpbmcge1xuICAgIGNvbnN0IG1heFlpZWxkID0gTWF0aC5tYXgoMTgsIHJlcy5iaW9NZWFuLCByZXMuY29udHJvbE1lYW4pO1xuICAgIGNvbnN0IGJpb1BjdCA9IE1hdGgucm91bmQoKHJlcy5iaW9NZWFuIC8gbWF4WWllbGQpICogMTAwKTtcbiAgICBjb25zdCBjdHJsUGN0ID0gTWF0aC5yb3VuZCgocmVzLmNvbnRyb2xNZWFuIC8gbWF4WWllbGQpICogMTAwKTtcbiAgICBjb25zdCBjdHJsTmFtZSA9IHN0YXRlLmxldmVsLnJlcXVpcmVzUGxhY2VibyA/ICdQbGFjZWJvIE1pc3QnIDogJ0NvbnRyb2wnO1xuICAgIGNvbnN0IGlzRmluYWwgPSBzdGF0ZS5sZXZlbC5pbmRleCA9PT0gMztcbiAgICBjb25zdCBwVGV4dCA9IHJlcy5wVmFsdWUgPCAwLjAwMSA/ICdwIDwgMC4wMDEnIDogYHAgPSAke3Jlcy5wVmFsdWUudG9GaXhlZCgzKX1gO1xuXG4gICAgY29uc3QgY3RhSHRtbCA9IHJlcy52YWxpZFxuICAgICAgPyBpc0ZpbmFsXG4gICAgICAgID8gYDxidXR0b24gaWQ9XCJidG4tZmVzdGl2YWxcIiBjbGFzcz1cImJ0bi1wcmltYXJ5XCIgdHlwZT1cImJ1dHRvblwiIHN0eWxlPVwid2lkdGg6MTAwJTtmb250LXNpemU6MTVweDtcIj5FTlRFUiBDUk9QIEZFU1RJVkFMITwvYnV0dG9uPmBcbiAgICAgICAgOiBgPGJ1dHRvbiBpZD1cImJ0bi1uZXh0LWxldmVsXCIgY2xhc3M9XCJidG4tcHJpbWFyeVwiIHR5cGU9XCJidXR0b25cIiBzdHlsZT1cIndpZHRoOjEwMCU7Zm9udC1zaXplOjE1cHg7XCI+TkVYVCBUUklBTCAmcmFycjs8L2J1dHRvbj5gXG4gICAgICA6IGA8YnV0dG9uIGlkPVwiYnRuLXJldHJ5LXNldHVwXCIgY2xhc3M9XCJidG4tcHJpbWFyeVwiIHR5cGU9XCJidXR0b25cIiBzdHlsZT1cIndpZHRoOjEwMCU7Zm9udC1zaXplOjE1cHg7XCI+UkVGSU5FIERFU0lHTjwvYnV0dG9uPmA7XG5cbiAgICByZXR1cm4gYFxuICAgICAgPGgyIGNsYXNzPVwicGFuZWwtaGVhZGluZ1wiPlxuICAgICAgICA8c3Bhbj5UcmlhbCBEYXRhIFJlcG9ydDwvc3Bhbj5cbiAgICAgICAgPHNwYW4gc3R5bGU9XCJmb250LXNpemU6MTJweDtjb2xvcjoke3Jlcy52YWxpZCA/ICd2YXIoLS1lbWVyYWxkKScgOiAndmFyKC0tY3JpbXNvbiknfTtcIj4ke3Jlcy52YWxpZCA/ICdWQUxJRCcgOiAnSU5WQUxJRCd9PC9zcGFuPlxuICAgICAgPC9oMj5cbiAgICAgIDxkaXYgY2xhc3M9XCJjaGFydC1jYXJkXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJiYXItcm93XCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJhci1oZWFkZXJcIj5cbiAgICAgICAgICAgIDxzcGFuPkJpby1GZXJ0aWxpemVyIE1lYW48L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBzdHlsZT1cImNvbG9yOnZhcigtLWVtZXJhbGQpO1wiPiR7cmVzLmJpb01lYW4udG9GaXhlZCgxKX0ga2c8L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJhci10cmFja1wiPjxkaXYgY2xhc3M9XCJiYXItZmlsbCBiaW9cIiBzdHlsZT1cIndpZHRoOiR7YmlvUGN0fSVcIj48L2Rpdj48L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJiYXItcm93XCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJhci1oZWFkZXJcIj5cbiAgICAgICAgICAgIDxzcGFuPiR7Y3RybE5hbWV9IE1lYW48L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBzdHlsZT1cImNvbG9yOnZhcigtLXNreSk7XCI+JHtyZXMuY29udHJvbE1lYW4udG9GaXhlZCgxKX0ga2c8L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJhci10cmFja1wiPjxkaXYgY2xhc3M9XCJiYXItZmlsbCAke3N0YXRlLmxldmVsLnJlcXVpcmVzUGxhY2VibyA/ICdwbGFjZWJvJyA6ICdjdHJsJ31cIiBzdHlsZT1cIndpZHRoOiR7Y3RybFBjdH0lXCI+PC9kaXY+PC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwic3RhdC1ncmlkXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJzdGF0LWJveFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzdGF0LWxhYmVsXCI+WWllbGQgTGlmdDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzdGF0LXZhbFwiPiR7cmVzLmRpZmZLZyA+PSAwID8gJysnIDogJyd9JHtyZXMuZGlmZktnLnRvRml4ZWQoMSl9IGtnPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwic3RhdC1ib3hcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwic3RhdC1sYWJlbFwiPlNpZ25pZmljYW5jZTwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzdGF0LXZhbFwiPiR7cFRleHR9PC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwidmVyZGljdC1iYW5uZXIgJHtyZXMudmFsaWQgPyAndmFsaWQnIDogJ2ludmFsaWQnfVwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwidmVyZGljdC10aXRsZVwiPiR7cmVzLnZlcmRpY3RUaXRsZX08L2Rpdj5cbiAgICAgICAgPGRpdj4ke3Jlcy52ZXJkaWN0UmVhc29ufTwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiYWN0aW9uLXJvd1wiPlxuICAgICAgICAke2N0YUh0bWx9XG4gICAgICA8L2Rpdj5cbiAgICBgO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kUGxheWluZ0V2ZW50cyhfc3RhdGU6IFVJU3RhdGUpOiB2b2lkIHtcbiAgICB0aGlzLnJvb3QucXVlcnlTZWxlY3RvcignI2J0bi1tdXRlJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5oYW5kbGVycy5vblRvZ2dsZU11dGUoKSk7XG5cbiAgICB0aGlzLnJvb3QucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLWNob2ljZV0nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgY29uc3QgaWQgPSBidG4uZGF0YXNldC5jaG9pY2U7XG4gICAgICAgIGlmIChpZCkgdGhpcy5oYW5kbGVycy5vblNlbGVjdENob2ljZShpZCk7XG4gICAgICB9KTtcbiAgICB9KTtcblxuICAgIHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtdG9vbF0nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgY29uc3QgdCA9IGJ0bi5kYXRhc2V0LnRvb2wgYXMgVG9vbE1vZGUgfCB1bmRlZmluZWQ7XG4gICAgICAgIGlmICh0KSB0aGlzLmhhbmRsZXJzLm9uU2VsZWN0VG9vbCh0KTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgdGhpcy5yb290LnF1ZXJ5U2VsZWN0b3IoJyNidG4tdG9nZ2xlLWJsaW5kJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5oYW5kbGVycy5vblRvZ2dsZUJsaW5kKCkpO1xuICAgIHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKCcjYnRuLWF1dG8tYmxvY2snKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmhhbmRsZXJzLm9uQXV0b0Jsb2NrKCkpO1xuICAgIHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKCcjYnRuLXJhbmRvbWl6ZScpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuaGFuZGxlcnMub25SYW5kb21pemUoKSk7XG4gICAgdGhpcy5yb290LnF1ZXJ5U2VsZWN0b3IoJyNidG4tcnVuLXRyaWFsJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5oYW5kbGVycy5vblJ1blRyaWFsKCkpO1xuICAgIHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKCcjYnRuLXJldHJ5LXNldHVwJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5oYW5kbGVycy5vblJldHJ5U2V0dXAoKSk7XG4gICAgdGhpcy5yb290LnF1ZXJ5U2VsZWN0b3IoJyNidG4tbmV4dC1sZXZlbCcpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuaGFuZGxlcnMub25OZXh0TGV2ZWwoKSk7XG4gICAgdGhpcy5yb290LnF1ZXJ5U2VsZWN0b3IoJyNidG4tZmVzdGl2YWwnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmhhbmRsZXJzLm9uRW50ZXJGZXN0aXZhbCgpKTtcblxuICAgIHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtaGVhdGVyLXJvd10nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgY29uc3Qgcm93ID0gTnVtYmVyKGJ0bi5kYXRhc2V0LmhlYXRlclJvdyk7XG4gICAgICAgIGlmICghTnVtYmVyLmlzTmFOKHJvdykpIHRoaXMuaGFuZGxlcnMub25BY3RpdmF0ZUhlYXRlcihyb3cpO1xuICAgICAgfSk7XG4gICAgfSk7XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBLGFBQU8sVUFBVSxXQUFXO0FBQUE7QUFBQTs7O0FDQTVCLE1BQUFBLGlCQUFtQjs7O0FDQW5CLHNCQUFtQjs7O0FDRVosTUFBTSxxQkFBcUI7QUFBQSxJQUNoQztBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FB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LENBQUM7QUFBQSxRQUMzQztBQUFBLE1BQ0Y7QUFBQSxJQUNGLENBQUM7QUFFRCxhQUFTLGdCQUE4QjtBQUNyQyxhQUFPO0FBQUEsUUFDTCxRQUFRLE1BQU07QUFBQSxRQUNkLFlBQVksTUFBTTtBQUFBLFFBQ2xCLE9BQU8sTUFBTTtBQUFBLFFBQ2IsT0FBTyxNQUFNO0FBQUEsUUFDYixPQUFPO0FBQUEsUUFDUCxnQkFBZ0IsTUFBTTtBQUFBLFFBQ3RCLHFCQUFxQixNQUFNLE1BQU07QUFBQSxRQUNqQyxjQUFjLE1BQU07QUFBQSxRQUNwQixlQUFlLE1BQU0sV0FBVyxFQUFFO0FBQUEsUUFDbEMsUUFBUTtBQUFBLFVBQ04sWUFBWSxNQUFNO0FBQUEsVUFDbEIsY0FBYyxNQUFNO0FBQUEsUUFDdEI7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUVBLGFBQVMsbUJBQXlCO0FBQ2hDLFVBQUksT0FBTyxNQUFNO0FBQ2YsZUFBTyxLQUFLLFFBQVEsY0FBYztBQUFBLE1BQ3BDO0FBQUEsSUFDRjtBQUVBLFdBQU8sT0FBTztBQUFBLE1BQ1osT0FBTyxjQUFjO0FBQUEsTUFDckIsSUFBSSxTQUFpQjtBQUNuQixjQUFNLFFBQVEsS0FBSyxJQUFJLEdBQUcsS0FBSyxLQUFLLFVBQVUsSUFBSSxDQUFDO0FBQ25ELGNBQU0sS0FBSyxVQUFVO0FBQ3JCLGlCQUFTLElBQUksR0FBRyxJQUFJLE9BQU8sS0FBSztBQUM5QixnQkFBTSxlQUFlLEVBQUU7QUFBQSxRQUN6QjtBQUNBLHlCQUFpQjtBQUFBLE1BQ25CO0FBQUEsTUFDQSxRQUFRO0FBQ04sY0FBTSxTQUFTO0FBQUEsTUFDakI7QUFBQSxNQUNBLFNBQVM7QUFDUCxjQUFNLFVBQVU7QUFBQSxNQUNsQjtBQUFBLE1BQ0EsWUFBWTtBQUNWLGNBQU0sVUFBVTtBQUFBLE1BQ2xCO0FBQUEsTUFDQSxpQkFBaUIsVUFBa0I7QUFDakMsY0FBTSx1QkFBdUIsUUFBUTtBQUFBLE1BQ3ZDO0FBQUEsTUFDQSxpQkFBaUI7QUFDZixjQUFNLGVBQWU7QUFBQSxNQUN2QjtBQUFBLE1BQ0EsY0FBYztBQUNaLGNBQU0sWUFBWTtBQUFBLE1BQ3BCO0FBQUEsTUFDQSxZQUFZO0FBQ1YsY0FBTSxVQUFVO0FBQUEsTUFDbEI7QUFBQSxNQUNBLFdBQVc7QUFDVCxjQUFNLFNBQVM7QUFBQSxNQUNqQjtBQUFBLE1BQ0EsZUFBZSxLQUFhO0FBQzFCLGNBQU0sZUFBZSxHQUFHO0FBQUEsTUFDMUI7QUFBQSxNQUNBLFlBQVk7QUFDVixjQUFNLFVBQVU7QUFBQSxNQUNsQjtBQUFBLE1BQ0EsZ0JBQWdCO0FBQ2QsY0FBTSxjQUFjO0FBQUEsTUFDdEI7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUVBLFlBQVU7IiwKICAibmFtZXMiOiBbImltcG9ydF9waGFzZXIiLCAiUGhhc2VyIiwgIlBoYXNlciJdCn0K
