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

  // ../tmp/pf-build-phaser-shim-ptyoRB/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-ptyoRB/phaser-global-shim.cjs"(exports, module) {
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
        const loaded2 = [];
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
                  loaded2.push(key);
                  return;
                } catch {
                  failed.push(key);
                  return;
                }
              }
              rawBytes.set(key, bytes);
              loaded2.push(key);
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
        return { loaded: loaded2, failed };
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
  var audio = createAudio({
    bgmVolume: 0.38,
    sfxVolume: 0.65,
    muteStorageKey: "terrace_telemetry_muted",
    defaultSfxMinGapMs: 45
  });
  var loaded = false;
  var bgmStarted = false;
  async function preloadAudio() {
    if (loaded) return;
    loaded = true;
    try {
      await audio.load({
        bgm: "assets/audio/bgm_terrace.mp3",
        click: "assets/audio/sfx_click.wav",
        ping: "assets/audio/sfx_ping.wav",
        drip: "assets/audio/sfx_drip.wav",
        plant: "assets/audio/sfx_plant.wav",
        pump: "assets/audio/sfx_pump.wav",
        harvest: "assets/audio/sfx_harvest.wav",
        alert: "assets/audio/sfx_alert.wav"
      });
    } catch {
    }
  }
  function unlockAndStartBgm() {
    audio.unlock();
    if (!bgmStarted) {
      bgmStarted = true;
      audio.playBgm("bgm", { loop: true, volume: 0.36, fadeMs: 900 });
    }
  }
  function toggleAudioMute() {
    audio.unlock();
    return audio.toggleMute();
  }
  function isAudioMuted() {
    return audio.isMuted();
  }
  var sfx = {
    click: () => audio.playSfx("click", { volume: 0.55, jitter: 0.04 }),
    ping: () => audio.playSfx("ping", { volume: 0.5, jitter: 0.03 }),
    drip: () => audio.playSfx("drip", { volume: 0.5, jitter: 0.06, minGapMs: 80 }),
    plant: () => audio.playSfx("plant", { volume: 0.6, jitter: 0.05 }),
    pump: () => audio.playSfx("pump", { volume: 0.7 }),
    harvest: () => audio.playSfx("harvest", { volume: 0.72 }),
    alert: () => audio.playSfx("alert", { volume: 0.75 })
  };

  // src/scenes/FarmScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // src/config.ts
  var TOTAL_SEASONS = 4;
  var DAYS_PER_SEASON = 30;
  var SEASON_REAL_SECONDS = 12;
  var EMERGENCY_PUMP_CHUNK_M3 = 100;
  var EMERGENCY_TANK_START_M3 = 600;
  var PERMANENT_WILT_PENALTY = 0.25;
  var MAX_WILT_PENALTY = 0.5;
  var CROP_CONFIGS = {
    rice: {
      id: "rice",
      name: "Jasmine Rice",
      shortName: "Rice",
      spriteKey: "crops_rice",
      moistureMin: 62,
      moistureMax: 86,
      wiltThreshold: 24,
      nitrogenDelta: -28,
      baseYieldPerHa: 7.4,
      evapFactor: 1.18,
      colorHex: "#7ad957"
    },
    vegetables: {
      id: "vegetables",
      name: "Market Veggies",
      shortName: "Veggies",
      spriteKey: "crops_veg",
      moistureMin: 48,
      moistureMax: 72,
      wiltThreshold: 22,
      nitrogenDelta: -18,
      baseYieldPerHa: 8.6,
      evapFactor: 1,
      colorHex: "#f0be59"
    },
    legumes: {
      id: "legumes",
      name: "Mung Legumes",
      shortName: "Legumes",
      spriteKey: "crops_legumes",
      moistureMin: 34,
      moistureMax: 58,
      wiltThreshold: 18,
      nitrogenDelta: 32,
      baseYieldPerHa: 3.4,
      evapFactor: 0.72,
      colorHex: "#4ad6b8"
    }
  };
  var SEASONS = [
    {
      index: 0,
      name: "Monsoon Rains",
      weather: "monsoon",
      icon: "\u{1F327}\uFE0F",
      canalAllocationM3: 900,
      rainMoisturePerSeason: 52,
      evapMoisturePerSeason: 28,
      forecastText: "Heavy monsoon showers (+52% moisture). Keep m\xB3/ha modest so excess water does not wash fertilizer into the river!"
    },
    {
      index: 1,
      name: "Post-Monsoon",
      weather: "transition",
      icon: "\u26C5",
      canalAllocationM3: 640,
      rainMoisturePerSeason: 22,
      evapMoisturePerSeason: 36,
      forecastText: "Warm sunlit transition (+22% rain). Rotate Mung Legumes onto depleted plots to rebuild soil nitrogen naturally."
    },
    {
      index: 2,
      name: "Dry Spell",
      weather: "dry_spell",
      icon: "\u2600\uFE0F",
      canalAllocationM3: 430,
      rainMoisturePerSeason: 6,
      evapMoisturePerSeason: 48,
      forecastText: "Dry winds ahead (+6% rain). Install Drip Irrigation on large terraces (2.0\u20132.5 ha) to multiply water savings!",
      flashDroughtDay: 18,
      flashDroughtIntensity: 1.35
    },
    {
      index: 3,
      name: "Severe Drought",
      weather: "severe_drought",
      icon: "\u{1F525}",
      canalAllocationM3: 270,
      rainMoisturePerSeason: 0,
      evapMoisturePerSeason: 56,
      forecastText: "ALERT: Severe drought forecast (0% rain). Watch live IoT sensors\u2014tap Emergency Tank if moisture nears 22% to avoid permanent wilt!",
      flashDroughtDay: 11,
      flashDroughtIntensity: 1.65
    }
  ];
  function createInitialTerraces() {
    return [
      {
        id: 0,
        name: "Upper Ridge",
        areaHa: 1,
        drainageFactor: 1.15,
        crop: "legumes",
        moisture: 52,
        nitrogen: 68,
        irrigationRateM3PerHa: 20,
        fertilizerKgPerHa: 0,
        hasDrip: false,
        wiltPenalty: 0,
        wiltedThisSeason: false,
        dryStressDays: 0,
        lastSeasonYield: 0,
        isoX: -1.04,
        isoY: -0.82,
        elevation: 3
      },
      {
        id: 1,
        name: "Sunlit Slope",
        areaHa: 1.5,
        drainageFactor: 1.06,
        crop: "vegetables",
        moisture: 58,
        nitrogen: 64,
        irrigationRateM3PerHa: 30,
        fertilizerKgPerHa: 10,
        hasDrip: true,
        wiltPenalty: 0,
        wiltedThisSeason: false,
        dryStressDays: 0,
        lastSeasonYield: 0,
        isoX: 0.44,
        isoY: -0.74,
        elevation: 2
      },
      {
        id: 2,
        name: "Central Paddy",
        areaHa: 2.5,
        drainageFactor: 0.96,
        crop: "rice",
        moisture: 68,
        nitrogen: 72,
        irrigationRateM3PerHa: 35,
        fertilizerKgPerHa: 10,
        hasDrip: false,
        wiltPenalty: 0,
        wiltedThisSeason: false,
        dryStressDays: 0,
        lastSeasonYield: 0,
        isoX: -0.52,
        isoY: 0.14,
        elevation: 2
      },
      {
        id: 3,
        name: "East Bench",
        areaHa: 2,
        drainageFactor: 1,
        crop: "vegetables",
        moisture: 60,
        nitrogen: 66,
        irrigationRateM3PerHa: 30,
        fertilizerKgPerHa: 10,
        hasDrip: true,
        wiltPenalty: 0,
        wiltedThisSeason: false,
        dryStressDays: 0,
        lastSeasonYield: 0,
        isoX: 1,
        isoY: 0.18,
        elevation: 1
      },
      {
        id: 4,
        name: "Valley Basin",
        areaHa: 1.5,
        drainageFactor: 0.86,
        crop: "rice",
        moisture: 72,
        nitrogen: 70,
        irrigationRateM3PerHa: 25,
        fertilizerKgPerHa: 5,
        hasDrip: false,
        wiltPenalty: 0,
        wiltedThisSeason: false,
        dryStressDays: 0,
        lastSeasonYield: 0,
        isoX: 0.08,
        isoY: 0.98,
        elevation: 0
      }
    ];
  }

  // src/scenes/FarmScene.ts
  var FarmScene = class extends import_phaser.default.Scene {
    cb;
    backdrop;
    atmosphereOverlay;
    farmhouse;
    tankContainer;
    tankSprite;
    tankGaugeGfx;
    tankLabel;
    terraceVisuals = [];
    weatherGfx;
    weatherParticles = [];
    pulseTime = 0;
    worldCenterX = 500;
    worldCenterY = 360;
    worldScale = 1;
    resizeHandler;
    constructor(callbacks) {
      super({ key: "FarmScene" });
      this.cb = callbacks;
    }
    preload() {
      this.load.image("farm_backdrop", "assets/backgrounds/farm_backdrop.png");
      this.load.image("crops_rice", "assets/sprites/crops_rice.png");
      this.load.image("crops_veg", "assets/sprites/crops_veg.png");
      this.load.image("crops_legumes", "assets/sprites/crops_legumes.png");
      this.load.image("crops_wilted", "assets/sprites/crops_wilted.png");
      this.load.image("iot_sensor", "assets/sprites/iot_sensor.png");
      this.load.image("water_tank", "assets/sprites/water_tank.png");
      this.load.image("farmhouse", "assets/sprites/farmhouse.png");
    }
    create() {
      this.terraceVisuals = [];
      this.weatherParticles = [];
      this.pulseTime = 0;
      this.backdrop = this.add.image(0, 0, "farm_backdrop").setOrigin(0.5, 0.5).setDepth(0);
      this.atmosphereOverlay = this.add.rectangle(0, 0, 1280, 720, 0, 0).setOrigin(0.5, 0.5).setDepth(1);
      this.farmhouse = this.add.image(0, 0, "farmhouse").setOrigin(0.5, 0.78).setDepth(4);
      this.tankContainer = this.add.container(0, 0).setDepth(18);
      this.tankSprite = this.add.image(0, 0, "water_tank").setOrigin(0.5, 0.72).setScale(0.62);
      this.tankGaugeGfx = this.add.graphics();
      this.tankLabel = this.add.text(0, 52, "BACKUP TANK\n600 m\xB3", {
        fontFamily: '"Space Mono", monospace',
        fontSize: "11px",
        fontStyle: "bold",
        color: "#e8fbff",
        align: "center",
        backgroundColor: "rgba(18, 30, 26, 0.84)",
        padding: { x: 6, y: 3 }
      }).setOrigin(0.5, 0);
      const tankHit = this.add.zone(0, -10, 110, 130).setInteractive({ useHandCursor: true });
      tankHit.on("pointerdown", () => {
        this.cb.onTapTank();
        this.tweens.add({
          targets: this.tankSprite,
          scaleX: 0.68,
          scaleY: 0.56,
          duration: 90,
          yoyo: true,
          ease: "Quad.easeOut"
        });
      });
      this.tankContainer.add([this.tankSprite, this.tankGaugeGfx, this.tankLabel, tankHit]);
      const state = this.cb.getState();
      const sortedTerraces = [...state.terraces].sort((a, b) => a.isoY - b.isoY);
      for (let idx = 0; idx < sortedTerraces.length; idx++) {
        const t = sortedTerraces[idx];
        const baseScale = this.computeAreaScale(t.areaHa);
        const depth = 6 + idx * 2;
        const container = this.add.container(0, 0).setDepth(depth);
        const badgeContainer = this.add.container(0, 0).setDepth(22);
        const shadowGfx = this.add.graphics();
        const cropSprite = this.add.image(0, 0, CROP_CONFIGS[t.crop].spriteKey).setOrigin(0.5, 0.55).setScale(baseScale);
        const dripGfx = this.add.graphics();
        const sensorSprite = this.add.image(baseScale * 95, -baseScale * 18, "iot_sensor").setOrigin(0.5, 0.88).setScale(0.32);
        const ringGfx = this.add.graphics();
        const badgeBg = this.add.graphics();
        const badgeText = this.add.text(0, baseScale * 76, `${t.areaHa.toFixed(1)} ha \xB7 ${Math.round(t.moisture)}%`, {
          fontFamily: '"Space Mono", monospace',
          fontSize: "12px",
          fontStyle: "bold",
          color: "#ffffff",
          align: "center"
        }).setOrigin(0.5, 0.5);
        const hitW = 265 * baseScale;
        const hitH = 150 * baseScale;
        const hitZone = this.add.zone(0, 0, hitW, hitH).setInteractive({ useHandCursor: true });
        const visual = {
          id: t.id,
          container,
          badgeContainer,
          shadowGfx,
          cropSprite,
          dripGfx,
          sensorSprite,
          ringGfx,
          badgeBg,
          badgeText,
          hitZone,
          hovered: false,
          baseScale
        };
        hitZone.on("pointerover", () => {
          visual.hovered = true;
        });
        hitZone.on("pointerout", () => {
          visual.hovered = false;
        });
        hitZone.on("pointerdown", () => {
          this.cb.onSelectTerrace(t.id);
          this.tweens.add({
            targets: cropSprite,
            scaleX: baseScale * 1.05,
            scaleY: baseScale * 0.96,
            duration: 85,
            yoyo: true,
            ease: "Quad.easeOut"
          });
        });
        container.add([shadowGfx, cropSprite, dripGfx, ringGfx, sensorSprite, hitZone]);
        badgeContainer.add([badgeBg, badgeText]);
        this.terraceVisuals.push(visual);
      }
      this.weatherGfx = this.add.graphics().setDepth(28);
      this.initWeatherParticles(this.scale.width, this.scale.height);
      this.layoutWorld(this.scale.width, this.scale.height);
      this.resizeHandler = (gameSize) => {
        this.layoutWorld(gameSize.width, gameSize.height);
      };
      this.scale.on("resize", this.resizeHandler);
      this.events.once("shutdown", () => {
        if (this.resizeHandler) {
          this.scale.off("resize", this.resizeHandler);
        }
      });
      this.refreshVisuals();
    }
    computeAreaScale(areaHa) {
      return 0.42 + areaHa * 0.145;
    }
    layoutWorld(width, height) {
      if (!this.backdrop) return;
      const w = Math.max(320, width);
      const h = Math.max(240, height);
      const bgScale = Math.max(w / 2048, h / 1024);
      this.backdrop.setPosition(w * 0.5, h * 0.5).setScale(bgScale);
      this.atmosphereOverlay.setPosition(w * 0.5, h * 0.5).setSize(w, h);
      const panelReserve = w >= 920 ? 330 : w >= 720 ? 280 : 250;
      const farmAreaW = Math.max(260, w - panelReserve);
      const topReserve = h < 460 ? 64 : 96;
      const bottomReserve = h < 460 ? 48 : 66;
      const farmAreaH = Math.max(180, h - topReserve - bottomReserve);
      this.worldCenterX = farmAreaW * 0.52;
      this.worldCenterY = topReserve + farmAreaH * 0.53;
      this.worldScale = Math.min(farmAreaW / 760, farmAreaH / 480, 1.12);
      this.worldScale = Math.max(0.45, this.worldScale);
      this.farmhouse.setPosition(
        this.worldCenterX - 285 * this.worldScale,
        this.worldCenterY - 175 * this.worldScale
      ).setScale(0.54 * this.worldScale);
      this.tankContainer.setPosition(
        this.worldCenterX - 290 * this.worldScale,
        this.worldCenterY + 125 * this.worldScale
      ).setScale(this.worldScale);
      const state = this.cb.getState();
      const spreadX = 212 * this.worldScale;
      const spreadY = 136 * this.worldScale;
      for (const vis of this.terraceVisuals) {
        const t = state.terraces.find((x) => x.id === vis.id);
        if (!t) continue;
        const px = this.worldCenterX + t.isoX * spreadX;
        const py = this.worldCenterY + t.isoY * spreadY;
        vis.container.setPosition(px, py).setScale(this.worldScale);
        vis.badgeContainer.setPosition(px, py).setScale(this.worldScale);
      }
    }
    initWeatherParticles(w, h) {
      this.weatherParticles = [];
      for (let i = 0; i < 42; i++) {
        this.weatherParticles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: -45 - Math.random() * 30,
          vy: 190 + Math.random() * 140,
          len: 12 + Math.random() * 14,
          alpha: 0.25 + Math.random() * 0.35,
          size: 2 + Math.random() * 2.5
        });
      }
    }
    spawnWorldToast(text, colorHex = "#fff6df", terraceId) {
      let x = this.worldCenterX;
      let y = this.worldCenterY - 60 * this.worldScale;
      if (terraceId !== void 0) {
        const vis = this.terraceVisuals.find((v) => v.id === terraceId);
        if (vis) {
          x = vis.container.x;
          y = vis.container.y - 45 * this.worldScale;
        }
      }
      const toast = this.add.text(x, y, text, {
        fontFamily: '"Space Mono", monospace',
        fontSize: `${Math.max(12, Math.round(14 * this.worldScale))}px`,
        fontStyle: "bold",
        color: colorHex,
        backgroundColor: "rgba(18, 28, 22, 0.88)",
        padding: { x: 8, y: 4 }
      }).setOrigin(0.5, 0.5).setDepth(40);
      this.tweens.add({
        targets: toast,
        y: y - 42,
        alpha: 0,
        duration: 1350,
        ease: "Cubic.easeOut",
        onComplete: () => toast.destroy()
      });
    }
    refreshVisuals() {
      if (!this.atmosphereOverlay || !this.tankGaugeGfx) return;
      const state = this.cb.getState();
      const season = SEASONS[state.seasonIndex];
      if (state.flashDroughtActive) {
        this.atmosphereOverlay.setFillStyle(14241574, 0.2);
      } else if (season.weather === "monsoon") {
        this.atmosphereOverlay.setFillStyle(2050926, 0.14);
      } else if (season.weather === "transition") {
        this.atmosphereOverlay.setFillStyle(16107627, 0.04);
      } else if (season.weather === "dry_spell") {
        this.atmosphereOverlay.setFillStyle(15244092, 0.1);
      } else {
        this.atmosphereOverlay.setFillStyle(14048804, 0.16);
      }
      const tankRatio = Math.max(0, state.emergencyTankM3 / state.emergencyTankMaxM3);
      this.tankGaugeGfx.clear();
      this.tankGaugeGfx.fillStyle(1056806, 0.85);
      this.tankGaugeGfx.fillRoundedRect(38, -46, 12, 68, 4);
      const fillH = Math.round(62 * tankRatio);
      const tankColor = tankRatio > 0.35 ? 4904632 : tankRatio > 0.15 ? 16096834 : 15884124;
      this.tankGaugeGfx.fillStyle(tankColor, 0.95);
      this.tankGaugeGfx.fillRoundedRect(40, -43 + (62 - fillH), 8, fillH, 3);
      this.tankLabel.setText(`BACKUP TANK
${Math.round(state.emergencyTankM3)} m\xB3`);
      for (const vis of this.terraceVisuals) {
        const t = state.terraces.find((x) => x.id === vis.id);
        if (!t) continue;
        this.renderTerrace(vis, t, state);
      }
    }
    renderTerrace(vis, t, state) {
      const crop = CROP_CONFIGS[t.crop];
      const isSelected = state.screen === "playing" && state.selectedTerraceId === t.id;
      const isWiltedVisual = t.wiltedThisSeason || t.moisture < crop.wiltThreshold;
      const targetKey = isWiltedVisual ? "crops_wilted" : crop.spriteKey;
      if (vis.cropSprite.texture.key !== targetKey) {
        vis.cropSprite.setTexture(targetKey);
      }
      if (!isWiltedVisual && t.wiltPenalty > 0) {
        vis.cropSprite.setTint(15257504);
      } else {
        vis.cropSprite.clearTint();
      }
      const s = vis.baseScale;
      const rx = 158 * s;
      const ry = 79 * s;
      const yOff = 14 * s;
      vis.shadowGfx.clear();
      vis.shadowGfx.fillStyle(3023122, 0.36);
      vis.shadowGfx.beginPath();
      vis.shadowGfx.moveTo(0, yOff - ry + 12);
      vis.shadowGfx.lineTo(rx + 6, yOff + 12);
      vis.shadowGfx.lineTo(0, yOff + ry + 16);
      vis.shadowGfx.lineTo(-rx - 6, yOff + 12);
      vis.shadowGfx.closePath();
      vis.shadowGfx.fillPath();
      if (isSelected || vis.hovered) {
        const pulse = 0.72 + Math.sin(this.pulseTime * 5) * 0.28;
        vis.shadowGfx.lineStyle(isSelected ? 4 : 2.5, isSelected ? 4904632 : 15777369, isSelected ? pulse : 0.75);
        vis.shadowGfx.beginPath();
        vis.shadowGfx.moveTo(0, yOff - ry - 4);
        vis.shadowGfx.lineTo(rx + 6, yOff);
        vis.shadowGfx.lineTo(0, yOff + ry + 5);
        vis.shadowGfx.lineTo(-rx - 6, yOff);
        vis.shadowGfx.closePath();
        vis.shadowGfx.strokePath();
      }
      vis.dripGfx.clear();
      if (t.hasDrip) {
        vis.dripGfx.lineStyle(2, 4114152, 0.72);
        for (let i = -1; i <= 1; i++) {
          const offset = i * 26 * s;
          vis.dripGfx.lineBetween(-rx * 0.45 + offset * 0.4, yOff + offset * 0.45, rx * 0.45 + offset * 0.4, yOff - offset * 0.15);
        }
      }
      if (state.phase === "simulating" && t.irrigationRateM3PerHa > 0 && state.canalWaterM3 > 0) {
        const dropPhase = (this.pulseTime * 3.5 + t.id) % 1;
        vis.dripGfx.fillStyle(7066879, 0.85 * (1 - dropPhase));
        for (let d = 0; d < 4; d++) {
          const angle = d / 4 * Math.PI * 2 + this.pulseTime;
          const dx = Math.cos(angle) * 48 * s;
          const dy = Math.sin(angle) * 22 * s - dropPhase * 18;
          vis.dripGfx.fillCircle(dx, yOff + dy, 3.2);
        }
      }
      let ringColor = 4904632;
      let urgentPulse = false;
      if (t.moisture < crop.wiltThreshold) {
        ringColor = 15884124;
        urgentPulse = true;
      } else if (t.moisture < crop.moistureMin) {
        ringColor = 16096834;
      } else if (t.moisture > crop.moistureMax) {
        ringColor = 5814517;
      }
      const sx = vis.sensorSprite.x;
      const sy = vis.sensorSprite.y - 6;
      vis.ringGfx.clear();
      vis.ringGfx.lineStyle(3, ringColor, 0.92);
      vis.ringGfx.strokeEllipse(sx, sy + 12, 34, 17);
      const wave = (this.pulseTime * (urgentPulse ? 1.9 : 0.85) + t.id * 0.21) % 1;
      vis.ringGfx.lineStyle(2, ringColor, (1 - wave) * (urgentPulse ? 0.95 : 0.55));
      vis.ringGfx.strokeEllipse(sx, sy + 12, 34 + wave * 34, 17 + wave * 17);
      const dripTag = t.hasDrip ? " \xB7 DRIP" : "";
      const wiltTag = t.wiltPenalty > 0 ? " \u26A0" : "";
      const labelStr = `${t.areaHa.toFixed(1)}ha \xB7 ${Math.round(t.moisture)}%${dripTag}${wiltTag}`;
      vis.badgeText.setText(labelStr);
      const bw = Math.max(92, vis.badgeText.width + 14);
      const bh = 22;
      const by = s * 86;
      vis.badgeText.setPosition(0, by);
      vis.badgeBg.clear();
      vis.badgeBg.fillStyle(isSelected ? 1452834 : 1252888, isSelected ? 0.94 : 0.82);
      vis.badgeBg.fillRoundedRect(-bw * 0.5, by - bh * 0.5, bw, bh, 7);
      vis.badgeBg.lineStyle(1.5, isSelected ? 4904632 : ringColor, 0.9);
      vis.badgeBg.strokeRoundedRect(-bw * 0.5, by - bh * 0.5, bw, bh, 7);
    }
    update(_time, delta) {
      const dt = Math.min(0.1, delta / 1e3);
      this.pulseTime += dt;
      this.cb.onStep(dt);
      this.refreshVisuals();
      this.updateWeatherParticles(dt);
    }
    updateWeatherParticles(dt) {
      const state = this.cb.getState();
      const season = SEASONS[state.seasonIndex];
      const w = this.scale.width;
      const h = this.scale.height;
      this.weatherGfx.clear();
      if (season.weather === "monsoon") {
        for (const p of this.weatherParticles) {
          p.x += p.vx * dt * 2.2;
          p.y += p.vy * dt * 2.2;
          if (p.y > h + 20 || p.x < -20) {
            p.x = Math.random() * (w + 180);
            p.y = -20 - Math.random() * 60;
          }
          this.weatherGfx.lineStyle(1.4, 12577279, p.alpha);
          this.weatherGfx.lineBetween(p.x, p.y, p.x - p.len * 0.35, p.y + p.len);
        }
      } else if (season.weather === "severe_drought" || state.flashDroughtActive) {
        for (const p of this.weatherParticles) {
          p.x += Math.sin(this.pulseTime * 2 + p.size) * 14 * dt;
          p.y -= 28 * dt;
          if (p.y < -15) {
            p.x = Math.random() * w;
            p.y = h + 15;
          }
          this.weatherGfx.fillStyle(16760937, p.alpha * 0.75);
          this.weatherGfx.fillCircle(p.x, p.y, p.size);
        }
      } else {
        for (let i = 0; i < 20; i++) {
          const p = this.weatherParticles[i];
          p.x += 12 * dt;
          p.y += Math.sin(this.pulseTime + i) * 8 * dt;
          if (p.x > w + 10) p.x = -10;
          this.weatherGfx.fillStyle(16774072, p.alpha * 0.55);
          this.weatherGfx.fillCircle(p.x, p.y, p.size * 0.85);
        }
      }
    }
  };

  // src/simulation.ts
  function createInitialState(bestScore = 0, bestYield = 0) {
    const terraces = createInitialTerraces();
    const state = {
      screen: "title",
      phase: "planning",
      seasonIndex: 0,
      day: 0,
      simSpeed: 1,
      flashDroughtActive: false,
      canalWaterM3: SEASONS[0].canalAllocationM3,
      emergencyTankM3: EMERGENCY_TANK_START_M3,
      emergencyTankMaxM3: EMERGENCY_TANK_START_M3,
      groundwaterDrawnThisSeasonM3: 0,
      totalGroundwaterDrawnM3: 0,
      dripKitsAvailable: 2,
      selectedTerraceId: 2,
      // Start focused on Central Paddy (2.5 ha)
      terraces,
      totalYieldTonnes: 0,
      totalWaterUsedM3: 0,
      totalRunoffKg: 0,
      seasonRunoffKg: 0,
      seasonWaterUsedM3: 0,
      sustainabilityScore: 86,
      score: 86,
      lives: terraces.length,
      player: { selectedTerraceId: 2, season: 1 },
      reports: [],
      lastReport: null,
      bestScore,
      bestYield,
      paused: false
    };
    updateDerivedScores(state);
    return state;
  }
  function getSelectedTerrace(state) {
    return state.terraces.find((t) => t.id === state.selectedTerraceId) ?? state.terraces[0];
  }
  function getPlannedWaterM3(terrace) {
    return Math.round(terrace.irrigationRateM3PerHa * terrace.areaHa);
  }
  function getTotalPlannedWaterM3(state) {
    return state.terraces.reduce((sum, t) => sum + getPlannedWaterM3(t), 0);
  }
  function selectTerrace(state, id) {
    const found = state.terraces.find((t) => t.id === id);
    if (!found) return;
    state.selectedTerraceId = found.id;
    state.player = { selectedTerraceId: found.id, season: state.seasonIndex + 1 };
  }
  function setCrop(state, terraceId, crop) {
    if (state.phase !== "planning") return false;
    const t = state.terraces.find((x) => x.id === terraceId);
    if (!t) return false;
    t.crop = crop;
    if (crop === "legumes" && t.fertilizerKgPerHa > 0) {
      t.fertilizerKgPerHa = 0;
    }
    return true;
  }
  function setIrrigationRate(state, terraceId, rateM3PerHa) {
    const t = state.terraces.find((x) => x.id === terraceId);
    if (!t) return;
    t.irrigationRateM3PerHa = Math.max(0, Math.min(120, Math.round(rateM3PerHa / 5) * 5));
  }
  function setFertilizerRate(state, terraceId, kgPerHa) {
    if (state.phase !== "planning") return false;
    const t = state.terraces.find((x) => x.id === terraceId);
    if (!t) return false;
    t.fertilizerKgPerHa = Math.max(0, Math.min(40, Math.round(kgPerHa / 5) * 5));
    return true;
  }
  function installDrip(state, terraceId) {
    const t = state.terraces.find((x) => x.id === terraceId);
    if (!t || t.hasDrip || state.dripKitsAvailable <= 0) return false;
    t.hasDrip = true;
    state.dripKitsAvailable -= 1;
    return true;
  }
  function tapEmergencyTank(state) {
    if (state.screen !== "playing") return false;
    if (state.emergencyTankM3 < EMERGENCY_PUMP_CHUNK_M3) return false;
    state.emergencyTankM3 -= EMERGENCY_PUMP_CHUNK_M3;
    state.canalWaterM3 += EMERGENCY_PUMP_CHUNK_M3;
    state.groundwaterDrawnThisSeasonM3 += EMERGENCY_PUMP_CHUNK_M3;
    state.totalGroundwaterDrawnM3 += EMERGENCY_PUMP_CHUNK_M3;
    updateDerivedScores(state);
    return true;
  }
  function startSeasonSimulation(state) {
    if (state.screen !== "playing" || state.phase !== "planning") return false;
    state.phase = "simulating";
    state.day = 0;
    state.flashDroughtActive = false;
    state.seasonRunoffKg = 0;
    state.seasonWaterUsedM3 = 0;
    for (const t of state.terraces) {
      t.wiltedThisSeason = false;
      t.dryStressDays = 0;
      t.nitrogen = Math.min(100, t.nitrogen + t.fertilizerKgPerHa * 0.85);
    }
    return true;
  }
  function stepSimulation(state, dtSeconds, callbacks = {}) {
    if (state.screen !== "playing" || state.phase !== "simulating" || state.paused) return;
    const season = SEASONS[state.seasonIndex];
    const daysPerSec = DAYS_PER_SEASON / SEASON_REAL_SECONDS * state.simSpeed;
    const prevDay = state.day;
    const deltaDays = Math.min(DAYS_PER_SEASON - state.day, Math.max(0, dtSeconds * daysPerSec));
    if (deltaDays <= 0) return;
    state.day += deltaDays;
    const dayFraction = deltaDays / DAYS_PER_SEASON;
    if (season.flashDroughtDay !== void 0 && !state.flashDroughtActive && prevDay < season.flashDroughtDay && state.day >= season.flashDroughtDay) {
      state.flashDroughtActive = true;
      callbacks.onFlashDrought?.();
    }
    const evapMult = state.flashDroughtActive && season.flashDroughtIntensity ? season.flashDroughtIntensity : 1;
    for (const t of state.terraces) {
      const crop = CROP_CONFIGS[t.crop];
      const desiredM3 = t.irrigationRateM3PerHa * t.areaHa * dayFraction;
      const actualM3 = Math.min(state.canalWaterM3, desiredM3);
      state.canalWaterM3 = Math.max(0, state.canalWaterM3 - actualM3);
      state.seasonWaterUsedM3 += actualM3;
      state.totalWaterUsedM3 += actualM3;
      const efficiency = t.hasDrip ? 0.92 : 0.65;
      const appliedM3PerHa = t.areaHa > 0 ? actualM3 / t.areaHa : 0;
      const irrMoistureGain = appliedM3PerHa * efficiency * 0.78;
      const wastedWaterPerHa = appliedM3PerHa * (1 - efficiency);
      const rainGain = season.rainMoisturePerSeason * dayFraction;
      const evapLoss = season.evapMoisturePerSeason * crop.evapFactor * t.drainageFactor * evapMult * dayFraction;
      const rawNextMoisture = t.moisture + irrMoistureGain + rainGain - evapLoss;
      const overflowMoisture = Math.max(0, rawNextMoisture - 84);
      const dripRunoffFactor = t.hasDrip ? 0.3 : 1;
      const fertFactor = 0.25 + t.fertilizerKgPerHa / 40 * 1.15;
      const stepRunoffKg = (overflowMoisture * dayFraction * 2.2 + wastedWaterPerHa * 0.24) * t.areaHa * dripRunoffFactor * fertFactor;
      if (stepRunoffKg > 1e-3) {
        state.seasonRunoffKg += stepRunoffKg;
        state.totalRunoffKg += stepRunoffKg;
        t.nitrogen = Math.max(10, t.nitrogen - stepRunoffKg * 0.14);
      }
      t.moisture = Math.max(4, Math.min(100, rawNextMoisture));
      if (t.moisture < crop.wiltThreshold) {
        t.dryStressDays += deltaDays;
        if (!t.wiltedThisSeason && t.dryStressDays >= 3.2) {
          t.wiltedThisSeason = true;
          t.wiltPenalty = Math.min(MAX_WILT_PENALTY, t.wiltPenalty + PERMANENT_WILT_PENALTY);
          callbacks.onTerraceWilt?.(t);
        }
      } else {
        t.dryStressDays = Math.max(0, t.dryStressDays - deltaDays * 0.6);
      }
      t.nitrogen = Math.max(8, Math.min(100, t.nitrogen + crop.nitrogenDelta * dayFraction));
    }
    updateDerivedScores(state);
    if (state.day >= DAYS_PER_SEASON - 1e-3) {
      state.day = DAYS_PER_SEASON;
      finalizeSeason(state, callbacks);
    }
  }
  function finalizeSeason(state, callbacks) {
    const season = SEASONS[state.seasonIndex];
    let seasonYield = 0;
    const wiltedNames = [];
    let legumeCount = 0;
    for (const t of state.terraces) {
      const crop = CROP_CONFIGS[t.crop];
      if (t.crop === "legumes") legumeCount++;
      if (t.wiltedThisSeason) wiltedNames.push(t.name);
      let moistureScore = 1;
      if (t.moisture < crop.moistureMin) {
        moistureScore = Math.max(0.22, 1 - (crop.moistureMin - t.moisture) / 48);
      } else if (t.moisture > crop.moistureMax) {
        moistureScore = Math.max(0.55, 1 - (t.moisture - crop.moistureMax) / 45);
      }
      const nitrogenScore = t.crop === "legumes" ? 1 : Math.max(0.42, Math.min(1.08, 0.45 + t.nitrogen / 80 * 0.63));
      const permanentCap = 1 - t.wiltPenalty;
      const tYield = crop.baseYieldPerHa * t.areaHa * moistureScore * nitrogenScore * permanentCap;
      t.lastSeasonYield = Math.round(tYield * 10) / 10;
      seasonYield += tYield;
    }
    state.totalYieldTonnes += seasonYield;
    const wueKgPerM3 = state.seasonWaterUsedM3 > 1 ? seasonYield * 1e3 / state.seasonWaterUsedM3 : 0;
    const report = {
      seasonIndex: state.seasonIndex,
      seasonName: season.name,
      yieldTonnes: Math.round(seasonYield * 10) / 10,
      waterUsedM3: Math.round(state.seasonWaterUsedM3),
      wueKgPerM3: Math.round(wueKgPerM3),
      runoffKg: Math.round(state.seasonRunoffKg),
      groundwaterDrawnM3: Math.round(state.groundwaterDrawnThisSeasonM3),
      wiltedTerraceNames: wiltedNames,
      legumeTerracesCount: legumeCount
    };
    state.reports.push(report);
    state.lastReport = report;
    state.phase = "report";
    updateDerivedScores(state);
    if (state.seasonIndex >= TOTAL_SEASONS - 1) {
      state.screen = "gameover";
      if (state.sustainabilityScore > state.bestScore) {
        state.bestScore = state.sustainabilityScore;
      }
      if (state.totalYieldTonnes > state.bestYield) {
        state.bestYield = Math.round(state.totalYieldTonnes * 10) / 10;
      }
      callbacks.onSeasonComplete?.(report);
      callbacks.onGameOver?.();
    } else {
      callbacks.onSeasonComplete?.(report);
    }
  }
  function advanceToNextSeason(state) {
    if (state.phase !== "report") return false;
    if (state.seasonIndex >= TOTAL_SEASONS - 1) {
      state.screen = "gameover";
      return false;
    }
    state.seasonIndex += 1;
    const nextSeason = SEASONS[state.seasonIndex];
    state.phase = "planning";
    state.day = 0;
    state.flashDroughtActive = false;
    state.groundwaterDrawnThisSeasonM3 = 0;
    state.seasonRunoffKg = 0;
    state.seasonWaterUsedM3 = 0;
    state.canalWaterM3 = Math.round(nextSeason.canalAllocationM3 + state.canalWaterM3 * 0.25);
    state.dripKitsAvailable = Math.min(5, state.dripKitsAvailable + 1);
    state.player = { selectedTerraceId: state.selectedTerraceId, season: state.seasonIndex + 1 };
    for (const t of state.terraces) {
      t.wiltedThisSeason = false;
      t.dryStressDays = 0;
      if (nextSeason.weather === "dry_spell") {
        t.irrigationRateM3PerHa = Math.max(t.irrigationRateM3PerHa, 45);
      } else if (nextSeason.weather === "severe_drought") {
        t.irrigationRateM3PerHa = Math.max(t.irrigationRateM3PerHa, 55);
      }
    }
    updateDerivedScores(state);
    return true;
  }
  function updateDerivedScores(state) {
    const seasonsCompleted = Math.max(1, state.reports.length);
    const avgNitrogen = state.terraces.reduce((s, t) => s + t.nitrogen, 0) / state.terraces.length;
    const dripCount = state.terraces.filter((t) => t.hasDrip).length;
    const totalWiltPenalties = state.terraces.reduce((s, t) => s + t.wiltPenalty, 0);
    const healthyTerraces = state.terraces.filter((t) => t.wiltPenalty === 0).length;
    const yieldBonus = state.reports.length > 0 ? Math.min(18, state.totalYieldTonnes / (seasonsCompleted * 42) * 18) : 10;
    const nitrogenBonus = Math.min(10, Math.max(-8, (avgNitrogen - 52) * 0.35));
    const dripBonus = dripCount * 2.2;
    const runoffPenalty = Math.min(28, state.totalRunoffKg * 0.16);
    const gwPenalty = Math.min(24, state.totalGroundwaterDrawnM3 * 0.055);
    const wiltPenalty = Math.min(30, totalWiltPenalties * 32);
    const rawScore = 66 + yieldBonus + nitrogenBonus + dripBonus - runoffPenalty - gwPenalty - wiltPenalty;
    state.sustainabilityScore = Math.max(0, Math.min(100, Math.round(rawScore)));
    state.score = state.sustainabilityScore;
    state.lives = healthyTerraces;
  }
  function getSustainabilityGrade(score) {
    if (score >= 90) return "S";
    if (score >= 80) return "A";
    if (score >= 68) return "B";
    if (score >= 55) return "C";
    return "D";
  }

  // src/ui.ts
  var UIController = class {
    actions;
    titleOverlay = document.getElementById("title-overlay");
    titleBest = document.getElementById("title-best");
    btnStart = document.getElementById("btn-start");
    uiRoot = document.getElementById("ui-root");
    hudSeasonName = document.getElementById("hud-season-name");
    hudDay = document.getElementById("hud-day");
    hudCanal = document.getElementById("hud-canal");
    hudTank = document.getElementById("hud-tank");
    btnTapTank = document.getElementById("btn-tap-tank");
    hudYield = document.getElementById("hud-yield");
    hudRunoff = document.getElementById("hud-runoff");
    hudScore = document.getElementById("hud-score");
    btnMute = document.getElementById("btn-mute");
    hudForecast = document.getElementById("hud-forecast");
    forecastIcon = document.getElementById("forecast-icon");
    forecastText = document.getElementById("forecast-text");
    tpName = document.getElementById("tp-name");
    tpMeta = document.getElementById("tp-meta");
    btnPrevTerrace = document.getElementById("btn-prev-terrace");
    btnNextTerrace = document.getElementById("btn-next-terrace");
    tpMoistureVal = document.getElementById("tp-moisture-val");
    tpMoistureBar = document.getElementById("tp-moisture-bar");
    tpMoistureOpt = document.getElementById("tp-moisture-opt");
    tpMoistureHint = document.getElementById("tp-moisture-hint");
    tpStatusTag = document.getElementById("tp-status-tag");
    tpNitrogenVal = document.getElementById("tp-nitrogen-val");
    tpNitrogenBar = document.getElementById("tp-nitrogen-bar");
    tpWiltBadge = document.getElementById("tp-wilt-badge");
    cropBtns = Array.from(document.querySelectorAll(".crop-btn"));
    tpIrrVal = document.getElementById("tp-irr-val");
    tpIrrSlider = document.getElementById("tp-irr-slider");
    tpIrrFormula = document.getElementById("tp-irr-formula");
    tpDripLabel = document.getElementById("tp-drip-label");
    tpDripSub = document.getElementById("tp-drip-sub");
    btnInstallDrip = document.getElementById("btn-install-drip");
    tpFertVal = document.getElementById("tp-fert-val");
    tpFertSlider = document.getElementById("tp-fert-slider");
    tpFertHint = document.getElementById("tp-fert-hint");
    tpRunoffRisk = document.getElementById("tp-runoff-risk");
    hudHint = document.getElementById("hud-hint");
    btnRunSeason = document.getElementById("btn-run-season");
    seasonModal = document.getElementById("season-modal");
    smTitle = document.getElementById("sm-title");
    smSub = document.getElementById("sm-sub");
    smYield = document.getElementById("sm-yield");
    smWue = document.getElementById("sm-wue");
    smRunoff = document.getElementById("sm-runoff");
    smGw = document.getElementById("sm-gw");
    smNotes = document.getElementById("sm-notes");
    btnNextSeason = document.getElementById("btn-next-season");
    gameoverModal = document.getElementById("gameover-modal");
    goGrade = document.getElementById("go-grade");
    goScore = document.getElementById("go-score");
    goBest = document.getElementById("go-best");
    goYield = document.getElementById("go-yield");
    goWue = document.getElementById("go-wue");
    goRunoff = document.getElementById("go-runoff");
    goGw = document.getElementById("go-gw");
    goNotes = document.getElementById("go-notes");
    btnPlayAgain = document.getElementById("btn-play-again");
    lastStateRef = null;
    constructor(actions) {
      this.actions = actions;
      this.bindEvents();
    }
    bindEvents() {
      this.btnStart.addEventListener("click", () => this.actions.onStartGame());
      this.btnTapTank.addEventListener("click", () => this.actions.onTapEmergencyTank());
      this.btnMute.addEventListener("click", () => {
        const muted = this.actions.onToggleMute();
        this.btnMute.textContent = muted ? "OFF" : "SFX";
      });
      this.btnPrevTerrace.addEventListener("click", () => {
        if (!this.lastStateRef) return;
        const n = this.lastStateRef.terraces.length;
        const nextId = (this.lastStateRef.selectedTerraceId - 1 + n) % n;
        this.actions.onSelectTerrace(nextId);
      });
      this.btnNextTerrace.addEventListener("click", () => {
        if (!this.lastStateRef) return;
        const n = this.lastStateRef.terraces.length;
        const nextId = (this.lastStateRef.selectedTerraceId + 1) % n;
        this.actions.onSelectTerrace(nextId);
      });
      for (const btn of this.cropBtns) {
        btn.addEventListener("click", () => {
          if (!this.lastStateRef) return;
          const crop = btn.dataset.crop;
          if (crop) this.actions.onSetCrop(this.lastStateRef.selectedTerraceId, crop);
        });
      }
      this.tpIrrSlider.addEventListener("input", () => {
        if (!this.lastStateRef) return;
        this.actions.onSetIrrigation(this.lastStateRef.selectedTerraceId, Number(this.tpIrrSlider.value));
      });
      this.tpFertSlider.addEventListener("input", () => {
        if (!this.lastStateRef) return;
        this.actions.onSetFertilizer(this.lastStateRef.selectedTerraceId, Number(this.tpFertSlider.value));
      });
      this.btnInstallDrip.addEventListener("click", () => {
        if (!this.lastStateRef) return;
        this.actions.onInstallDrip(this.lastStateRef.selectedTerraceId);
      });
      this.btnRunSeason.addEventListener("click", () => {
        if (!this.lastStateRef) return;
        if (this.lastStateRef.phase === "planning") {
          this.actions.onRunSeason();
        } else if (this.lastStateRef.phase === "simulating") {
          this.actions.onToggleSpeed();
        }
      });
      this.btnNextSeason.addEventListener("click", () => this.actions.onNextSeason());
      this.btnPlayAgain.addEventListener("click", () => this.actions.onPlayAgain());
      window.addEventListener("keydown", (ev) => {
        if (!this.lastStateRef) return;
        if (ev.key === "m" || ev.key === "M") {
          const muted = this.actions.onToggleMute();
          this.btnMute.textContent = muted ? "OFF" : "SFX";
          return;
        }
        if (this.lastStateRef.screen === "title") {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            this.actions.onStartGame();
          }
          return;
        }
        if (this.lastStateRef.screen === "playing") {
          if (ev.key >= "1" && ev.key <= "5") {
            this.actions.onSelectTerrace(Number(ev.key) - 1);
          } else if (ev.key === "e" || ev.key === "E") {
            this.actions.onTapEmergencyTank();
          } else if (ev.key === " " || ev.key === "Enter") {
            if (this.lastStateRef.phase === "planning") {
              ev.preventDefault();
              this.actions.onRunSeason();
            } else if (this.lastStateRef.phase === "report") {
              ev.preventDefault();
              this.actions.onNextSeason();
            }
          }
        }
      });
    }
    sync(state, muted) {
      this.lastStateRef = state;
      this.btnMute.textContent = muted ? "OFF" : "SFX";
      this.titleOverlay.classList.toggle("hidden", state.screen !== "title");
      this.uiRoot.classList.toggle("hidden", state.screen === "title");
      this.seasonModal.classList.toggle(
        "hidden",
        !(state.screen === "playing" && state.phase === "report" && state.lastReport)
      );
      this.gameoverModal.classList.toggle("hidden", state.screen !== "gameover");
      if (state.screen === "title") {
        if (state.bestScore > 0) {
          this.titleBest.classList.remove("hidden");
          this.titleBest.textContent = `Personal Best: ${state.bestScore}/100 Sustain. \xB7 ${state.bestYield.toFixed(1)} t Yield`;
        } else {
          this.titleBest.classList.add("hidden");
        }
        return;
      }
      const season = SEASONS[state.seasonIndex];
      const selected = getSelectedTerrace(state);
      const crop = CROP_CONFIGS[selected.crop];
      this.hudSeasonName.textContent = `S${state.seasonIndex + 1}/4 \xB7 ${season.name}`;
      this.hudDay.textContent = state.phase === "planning" ? "PLAN" : `DAY ${Math.min(DAYS_PER_SEASON, Math.ceil(state.day))}/${DAYS_PER_SEASON}`;
      const plannedTotal = getTotalPlannedWaterM3(state);
      this.hudCanal.textContent = `${Math.round(state.canalWaterM3)} m\xB3`;
      this.hudCanal.className = "stat-val " + (state.canalWaterM3 < 120 ? "danger" : state.canalWaterM3 < plannedTotal ? "warn" : "blue");
      this.hudTank.textContent = `${Math.round(state.emergencyTankM3)} m\xB3`;
      this.btnTapTank.disabled = state.emergencyTankM3 < 100 || state.phase === "report";
      const anyWiltingSoon = state.terraces.some(
        (t) => t.moisture < CROP_CONFIGS[t.crop].wiltThreshold + 8
      );
      this.btnTapTank.classList.toggle(
        "urgent",
        state.phase === "simulating" && (state.canalWaterM3 < 60 || state.flashDroughtActive || anyWiltingSoon)
      );
      this.hudYield.textContent = `${state.totalYieldTonnes.toFixed(1)} t`;
      this.hudRunoff.textContent = `${Math.round(state.totalRunoffKg)} kg`;
      this.hudRunoff.className = "stat-val " + (state.totalRunoffKg > 90 ? "danger" : state.totalRunoffKg > 45 ? "warn" : "");
      this.hudScore.textContent = `${state.sustainabilityScore}/100`;
      if (state.flashDroughtActive) {
        this.hudForecast.classList.add("drought-alert");
        this.forecastIcon.textContent = "\u26A0\uFE0F";
        this.forecastText.textContent = "FLASH DROUGHT ACTIVE! Evaporation surging\u2014raise m\xB3/ha or tap Backup Tank (+100 m\xB3) before crops wilt!";
      } else {
        this.hudForecast.classList.remove("drought-alert");
        this.forecastIcon.textContent = season.icon;
        this.forecastText.textContent = season.forecastText;
      }
      this.tpName.textContent = selected.name;
      this.tpMeta.textContent = `${selected.areaHa.toFixed(1)} ha \xB7 Sensor #${selected.id + 1}`;
      const moistPct = Math.round(selected.moisture);
      this.tpMoistureVal.textContent = `${moistPct}%`;
      this.tpMoistureBar.style.width = `${Math.max(2, Math.min(100, moistPct))}%`;
      this.tpMoistureOpt.style.left = `${crop.moistureMin}%`;
      this.tpMoistureOpt.style.width = `${crop.moistureMax - crop.moistureMin}%`;
      this.tpMoistureHint.textContent = `Optimal: ${crop.moistureMin}\u2013${crop.moistureMax}% \xB7 Wilt < ${crop.wiltThreshold}%`;
      if (selected.moisture < crop.wiltThreshold) {
        this.tpMoistureBar.style.background = "#f25f5c";
        this.tpStatusTag.textContent = "WILT DANGER";
        this.tpStatusTag.style.color = "#f25f5c";
      } else if (selected.moisture < crop.moistureMin) {
        this.tpMoistureBar.style.background = "#f59e42";
        this.tpStatusTag.textContent = "DRYING";
        this.tpStatusTag.style.color = "#f59e42";
      } else if (selected.moisture > crop.moistureMax) {
        this.tpMoistureBar.style.background = "#58b8f5";
        this.tpStatusTag.textContent = "OVER-WATERED";
        this.tpStatusTag.style.color = "#58b8f5";
      } else {
        this.tpMoistureBar.style.background = "#4ad6b8";
        this.tpStatusTag.textContent = "OPTIMAL";
        this.tpStatusTag.style.color = "#6ad97b";
      }
      const nVal = Math.round(selected.nitrogen);
      this.tpNitrogenVal.textContent = `${nVal} kg/ha`;
      this.tpNitrogenBar.style.width = `${Math.max(4, Math.min(100, nVal))}%`;
      this.tpNitrogenBar.style.background = nVal >= 55 ? "#6ad97b" : nVal >= 35 ? "#f59e42" : "#f25f5c";
      if (selected.wiltPenalty > 0) {
        this.tpWiltBadge.classList.remove("hidden");
        this.tpWiltBadge.textContent = `PERMANENT WILT LOSS: -${Math.round(selected.wiltPenalty * 100)}% Max Yield`;
      } else {
        this.tpWiltBadge.classList.add("hidden");
      }
      for (const btn of this.cropBtns) {
        const c = btn.dataset.crop;
        btn.classList.toggle("active", selected.crop === c);
        btn.disabled = state.phase !== "planning";
      }
      const irrRate = selected.irrigationRateM3PerHa;
      const totalM3 = getPlannedWaterM3(selected);
      this.tpIrrVal.textContent = `${irrRate} m\xB3/ha`;
      if (Number(this.tpIrrSlider.value) !== irrRate) {
        this.tpIrrSlider.value = String(irrRate);
      }
      this.tpIrrFormula.textContent = `${irrRate} m\xB3/ha \xD7 ${selected.areaHa.toFixed(1)} ha = ${totalM3} m\xB3`;
      if (selected.hasDrip) {
        this.tpDripLabel.textContent = "Drip Irrigation (92% eff.)";
        this.tpDripSub.textContent = "Installed \xB7 Cuts waste & runoff by 70%";
        this.btnInstallDrip.textContent = "Installed";
        this.btnInstallDrip.classList.add("installed");
        this.btnInstallDrip.disabled = true;
      } else {
        this.tpDripLabel.textContent = "Furrow Irrigation (65% eff.)";
        this.tpDripSub.textContent = "Upgrade to Drip (92% eff., -70% runoff)";
        this.btnInstallDrip.textContent = `Install (${state.dripKitsAvailable} left)`;
        this.btnInstallDrip.classList.remove("installed");
        this.btnInstallDrip.disabled = state.dripKitsAvailable <= 0;
      }
      const fertRate = selected.fertilizerKgPerHa;
      const fertTotal = Math.round(fertRate * selected.areaHa);
      this.tpFertVal.textContent = `${fertRate} kg/ha`;
      if (Number(this.tpFertSlider.value) !== fertRate) {
        this.tpFertSlider.value = String(fertRate);
      }
      this.tpFertSlider.disabled = state.phase !== "planning";
      const highRunoff = fertRate >= 20 && (!selected.hasDrip || season.weather === "monsoon" || irrRate >= 70);
      this.tpFertHint.firstElementChild.textContent = `Total: ${fertTotal} kg on ${selected.areaHa.toFixed(1)} ha`;
      this.tpRunoffRisk.textContent = fertRate === 0 ? "Runoff Risk: None" : highRunoff ? "Runoff Risk: HIGH" : "Runoff Risk: Low";
      this.tpRunoffRisk.style.color = highRunoff ? "#f25f5c" : "#6ad97b";
      if (state.phase === "planning") {
        const isCoarse = window.matchMedia?.("(pointer: coarse)").matches;
        this.hudHint.textContent = isCoarse ? `Tap any terrace \xB7 Planned water: ${plannedTotal} / ${Math.round(state.canalWaterM3)} m\xB3 canal` : `Click terraces (1\u20135) \xB7 Planned water: ${plannedTotal} / ${Math.round(state.canalWaterM3)} m\xB3 canal`;
        this.btnRunSeason.textContent = `Run Season ${state.seasonIndex + 1}`;
        this.btnRunSeason.disabled = false;
      } else if (state.phase === "simulating") {
        this.hudHint.textContent = "Live IoT Telemetry \xB7 Adjust m\xB3/ha slider or tap Backup Tank anytime!";
        this.btnRunSeason.textContent = state.simSpeed > 1 ? "Speed: 2\xD7" : "Speed: 1\xD7";
        this.btnRunSeason.disabled = false;
      }
      if (state.phase === "report" && state.lastReport && state.screen === "playing") {
        const r = state.lastReport;
        this.smTitle.textContent = `Season ${r.seasonIndex + 1} Harvest Complete`;
        this.smSub.textContent = `${r.seasonName} telemetry summary`;
        this.smYield.textContent = `${r.yieldTonnes.toFixed(1)} t`;
        this.smWue.textContent = `${r.wueKgPerM3} kg/m\xB3`;
        this.smRunoff.textContent = `${r.runoffKg} kg`;
        this.smGw.textContent = `${r.groundwaterDrawnM3} m\xB3`;
        const notes = [];
        if (r.legumeTerracesCount > 0) {
          notes.push(`\u2713 ${r.legumeTerracesCount} terrace(s) grew Mung Legumes, restoring +32 kg/ha soil nitrogen naturally.`);
        } else {
          notes.push(`\u2022 Tip: Rotate Mung Legumes on a depleted terrace next season to fix nitrogen without runoff.`);
        }
        if (r.wiltedTerraceNames.length > 0) {
          notes.push(`\u26A0 Wilt Damage: ${r.wiltedTerraceNames.join(", ")} suffered permanent -25% yield loss.`);
        } else {
          notes.push(`\u2713 Zero wilted terraces this season!`);
        }
        if (r.runoffKg > 25) {
          notes.push(`\u2022 High fertilizer runoff (${r.runoffKg} kg). Lower m\xB3/ha during rain or install Drip Irrigation.`);
        }
        notes.push(`\u2022 +1 Drip Irrigation Kit awarded for Season ${r.seasonIndex + 2}.`);
        this.smNotes.innerHTML = notes.join("<br/>");
        this.btnNextSeason.textContent = `Plan Season ${r.seasonIndex + 2}`;
      }
      if (state.screen === "gameover") {
        const grade = getSustainabilityGrade(state.sustainabilityScore);
        const avgWue = state.totalWaterUsedM3 > 1 ? Math.round(state.totalYieldTonnes * 1e3 / state.totalWaterUsedM3) : 0;
        const wiltedCount = state.terraces.filter((t) => t.wiltPenalty > 0).length;
        this.goGrade.textContent = grade;
        this.goScore.textContent = String(state.sustainabilityScore);
        this.goBest.textContent = `Personal Best: ${state.bestScore}/100 \xB7 ${state.bestYield.toFixed(1)} t`;
        this.goYield.textContent = `${state.totalYieldTonnes.toFixed(1)} t`;
        this.goWue.textContent = `${avgWue} kg/m\xB3`;
        this.goRunoff.textContent = `${Math.round(state.totalRunoffKg)} kg`;
        this.goGw.textContent = `${Math.round(state.totalGroundwaterDrawnM3)} m\xB3`;
        const summaryLines = [
          `\u2022 Healthy Terraces Surviving Drought: ${state.terraces.length - wiltedCount} / ${state.terraces.length}`,
          `\u2022 Drip Irrigation Coverage: ${state.terraces.filter((t) => t.hasDrip).length} / ${state.terraces.length} terraces`,
          wiltedCount === 0 ? "\u2713 Outstanding drought resilience\u2014every terrace avoided permanent wilt loss!" : `\u26A0 ${wiltedCount} terrace(s) suffered permanent wilt loss during dry conditions.`
        ];
        this.goNotes.innerHTML = summaryLines.join("<br/>");
      }
    }
  };

  // src/main.ts
  var STORAGE_KEY = "terrace_telemetry_records_v1";
  async function bootstrap() {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 600))
      ]);
    } catch {
    }
    const saved = await loadState(STORAGE_KEY, { bestScore: 0, bestYield: 0 });
    let state = createInitialState(
      Number.isFinite(saved?.bestScore) ? saved.bestScore : 0,
      Number.isFinite(saved?.bestYield) ? saved.bestYield : 0
    );
    void preloadAudio();
    let farmScene = null;
    let ui;
    const persistRecords = () => {
      void saveState(STORAGE_KEY, {
        bestScore: state.bestScore,
        bestYield: state.bestYield
      });
    };
    const simCallbacks = {
      onFlashDrought: () => {
        sfx.alert();
        farmScene?.spawnWorldToast("FLASH DROUGHT!", "#ff8b7b");
        ui.sync(state, isAudioMuted());
      },
      onTerraceWilt: (terrace) => {
        sfx.alert();
        farmScene?.spawnWorldToast(`${terrace.name}: WILT LOSS -25%`, "#ff6e6b", terrace.id);
        ui.sync(state, isAudioMuted());
      },
      onSeasonComplete: (report) => {
        sfx.harvest();
        farmScene?.spawnWorldToast(`HARVEST: ${report.yieldTonnes.toFixed(1)} t`, "#f6cc68");
        ui.sync(state, isAudioMuted());
      },
      onGameOver: () => {
        persistRecords();
        ui.sync(state, isAudioMuted());
      }
    };
    const handleStartNewGame = () => {
      unlockAndStartBgm();
      sfx.ping();
      state = createInitialState(state.bestScore, state.bestYield);
      state.screen = "playing";
      syncWindowState();
      ui.sync(state, isAudioMuted());
      farmScene?.refreshVisuals();
    };
    const handleTapTank = () => {
      unlockAndStartBgm();
      if (tapEmergencyTank(state)) {
        sfx.pump();
        farmScene?.spawnWorldToast("+100 m\xB3 GROUNDWATER", "#58b8f5");
        ui.sync(state, isAudioMuted());
        farmScene?.refreshVisuals();
        return true;
      }
      sfx.alert();
      return false;
    };
    const handleSelectTerrace = (id) => {
      unlockAndStartBgm();
      selectTerrace(state, id);
      sfx.click();
      ui.sync(state, isAudioMuted());
      farmScene?.refreshVisuals();
    };
    const handleRunSeason = () => {
      unlockAndStartBgm();
      if (startSeasonSimulation(state)) {
        sfx.ping();
        ui.sync(state, isAudioMuted());
      }
    };
    ui = new UIController({
      onStartGame: handleStartNewGame,
      onSelectTerrace: handleSelectTerrace,
      onSetCrop: (terraceId, crop) => {
        unlockAndStartBgm();
        if (setCrop(state, terraceId, crop)) {
          sfx.plant();
          farmScene?.spawnWorldToast(crop.toUpperCase(), "#6ad97b", terraceId);
          ui.sync(state, isAudioMuted());
          farmScene?.refreshVisuals();
        }
      },
      onSetIrrigation: (terraceId, rate) => {
        unlockAndStartBgm();
        setIrrigationRate(state, terraceId, rate);
        sfx.drip();
        ui.sync(state, isAudioMuted());
      },
      onSetFertilizer: (terraceId, kgPerHa) => {
        unlockAndStartBgm();
        if (setFertilizerRate(state, terraceId, kgPerHa)) {
          sfx.click();
          ui.sync(state, isAudioMuted());
        }
      },
      onInstallDrip: (terraceId) => {
        unlockAndStartBgm();
        if (installDrip(state, terraceId)) {
          sfx.ping();
          farmScene?.spawnWorldToast("DRIP INSTALLED (92%)", "#4ad6b8", terraceId);
          ui.sync(state, isAudioMuted());
          farmScene?.refreshVisuals();
        }
      },
      onTapEmergencyTank: handleTapTank,
      onRunSeason: handleRunSeason,
      onToggleSpeed: () => {
        state.simSpeed = state.simSpeed === 1 ? 2 : 1;
        sfx.click();
        ui.sync(state, isAudioMuted());
      },
      onNextSeason: () => {
        if (advanceToNextSeason(state)) {
          sfx.ping();
          ui.sync(state, isAudioMuted());
          farmScene?.refreshVisuals();
        }
      },
      onPlayAgain: handleStartNewGame,
      onToggleMute: () => toggleAudioMute()
    });
    let uiSyncAccum = 0;
    farmScene = new FarmScene({
      getState: () => state,
      onSelectTerrace: handleSelectTerrace,
      onTapTank: handleTapTank,
      onStep: (dtSeconds) => {
        if (state.phase === "simulating") {
          stepSimulation(state, dtSeconds, simCallbacks);
          uiSyncAccum += dtSeconds;
          if (uiSyncAccum >= 0.12 || state.phase !== "simulating") {
            uiSyncAccum = 0;
            ui.sync(state, isAudioMuted());
          }
        }
      }
    });
    const game = new import_phaser2.default.Game({
      type: import_phaser2.default.AUTO,
      parent: "game-container",
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: "#1d2b21",
      scale: {
        mode: import_phaser2.default.Scale.RESIZE,
        autoCenter: import_phaser2.default.Scale.NO_CENTER
      },
      render: {
        antialias: true,
        mipmapFilter: "LINEAR_MIPMAP_LINEAR"
      },
      scene: [farmScene]
    });
    game.canvas?.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
    });
    const syncWindowState = () => {
      if (window.game) {
        window.game.state = state;
      }
    };
    window.game = {
      state,
      sim(seconds) {
        const steps = Math.max(1, Math.ceil(seconds / 0.05));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          stepSimulation(state, dt, simCallbacks);
        }
        ui.sync(state, isAudioMuted());
        farmScene?.refreshVisuals();
      },
      pause() {
        state.paused = true;
      },
      resume() {
        state.paused = false;
      },
      startNewGame: handleStartNewGame,
      runSeason: handleRunSeason,
      selectTerrace: handleSelectTerrace,
      tapEmergencyTank: handleTapTank
    };
    ui.sync(state, isAudioMuted());
  }
  void bootstrap();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLXB0eW9SQi9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uL3NyYy9tYWluLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8udHMiLCAiLi4vc3JjL3NjZW5lcy9GYXJtU2NlbmUudHMiLCAiLi4vc3JjL2NvbmZpZy50cyIsICIuLi9zcmMvc2ltdWxhdGlvbi50cyIsICIuLi9zcmMvdWkudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIm1vZHVsZS5leHBvcnRzID0gZ2xvYmFsVGhpcy5QaGFzZXI7XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgbG9hZFN0YXRlLCBzYXZlU3RhdGUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7IGlzQXVkaW9NdXRlZCwgcHJlbG9hZEF1ZGlvLCBzZngsIHRvZ2dsZUF1ZGlvTXV0ZSwgdW5sb2NrQW5kU3RhcnRCZ20gfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7IEZhcm1TY2VuZSB9IGZyb20gJy4vc2NlbmVzL0Zhcm1TY2VuZSc7XG5pbXBvcnQge1xuICBhZHZhbmNlVG9OZXh0U2Vhc29uLFxuICBjcmVhdGVJbml0aWFsU3RhdGUsXG4gIGluc3RhbGxEcmlwLFxuICBzZWxlY3RUZXJyYWNlLFxuICBzZXRDcm9wLFxuICBzZXRGZXJ0aWxpemVyUmF0ZSxcbiAgc2V0SXJyaWdhdGlvblJhdGUsXG4gIHN0YXJ0U2Vhc29uU2ltdWxhdGlvbixcbiAgc3RlcFNpbXVsYXRpb24sXG4gIHRhcEVtZXJnZW5jeVRhbmssXG59IGZyb20gJy4vc2ltdWxhdGlvbic7XG5pbXBvcnQgdHlwZSB7IEdhbWVTdGF0ZSB9IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHsgVUlDb250cm9sbGVyIH0gZnJvbSAnLi91aSc7XG5cbmludGVyZmFjZSBTYXZlZFJlY29yZHMge1xuICBiZXN0U2NvcmU6IG51bWJlcjtcbiAgYmVzdFlpZWxkOiBudW1iZXI7XG59XG5cbmNvbnN0IFNUT1JBR0VfS0VZID0gJ3RlcnJhY2VfdGVsZW1ldHJ5X3JlY29yZHNfdjEnO1xuXG5hc3luYyBmdW5jdGlvbiBib290c3RyYXAoKTogUHJvbWlzZTx2b2lkPiB7XG4gIC8vIFdhaXQgYnJpZWZseSBmb3Igb2ZmbGluZSBPRkwgZm9udHMgdG8gcmVnaXN0ZXIgYmVmb3JlIFBoYXNlciB0ZXh0IGRyYXdzXG4gIHRyeSB7XG4gICAgYXdhaXQgUHJvbWlzZS5yYWNlKFtcbiAgICAgIGRvY3VtZW50LmZvbnRzLnJlYWR5LFxuICAgICAgbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHNldFRpbWVvdXQocmVzb2x2ZSwgNjAwKSksXG4gICAgXSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIE5vbi1mYXRhbFxuICB9XG5cbiAgY29uc3Qgc2F2ZWQgPSBhd2FpdCBsb2FkU3RhdGU8U2F2ZWRSZWNvcmRzPihTVE9SQUdFX0tFWSwgeyBiZXN0U2NvcmU6IDAsIGJlc3RZaWVsZDogMCB9KTtcbiAgbGV0IHN0YXRlOiBHYW1lU3RhdGUgPSBjcmVhdGVJbml0aWFsU3RhdGUoXG4gICAgTnVtYmVyLmlzRmluaXRlKHNhdmVkPy5iZXN0U2NvcmUpID8gc2F2ZWQuYmVzdFNjb3JlIDogMCxcbiAgICBOdW1iZXIuaXNGaW5pdGUoc2F2ZWQ/LmJlc3RZaWVsZCkgPyBzYXZlZC5iZXN0WWllbGQgOiAwXG4gICk7XG5cbiAgdm9pZCBwcmVsb2FkQXVkaW8oKTtcblxuICBsZXQgZmFybVNjZW5lOiBGYXJtU2NlbmUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHVpITogVUlDb250cm9sbGVyO1xuXG4gIGNvbnN0IHBlcnNpc3RSZWNvcmRzID0gKCkgPT4ge1xuICAgIHZvaWQgc2F2ZVN0YXRlPFNhdmVkUmVjb3Jkcz4oU1RPUkFHRV9LRVksIHtcbiAgICAgIGJlc3RTY29yZTogc3RhdGUuYmVzdFNjb3JlLFxuICAgICAgYmVzdFlpZWxkOiBzdGF0ZS5iZXN0WWllbGQsXG4gICAgfSk7XG4gIH07XG5cbiAgY29uc3Qgc2ltQ2FsbGJhY2tzID0ge1xuICAgIG9uRmxhc2hEcm91Z2h0OiAoKSA9PiB7XG4gICAgICBzZnguYWxlcnQoKTtcbiAgICAgIGZhcm1TY2VuZT8uc3Bhd25Xb3JsZFRvYXN0KCdGTEFTSCBEUk9VR0hUIScsICcjZmY4YjdiJyk7XG4gICAgICB1aS5zeW5jKHN0YXRlLCBpc0F1ZGlvTXV0ZWQoKSk7XG4gICAgfSxcbiAgICBvblRlcnJhY2VXaWx0OiAodGVycmFjZTogeyBpZDogbnVtYmVyOyBuYW1lOiBzdHJpbmcgfSkgPT4ge1xuICAgICAgc2Z4LmFsZXJ0KCk7XG4gICAgICBmYXJtU2NlbmU/LnNwYXduV29ybGRUb2FzdChgJHt0ZXJyYWNlLm5hbWV9OiBXSUxUIExPU1MgLTI1JWAsICcjZmY2ZTZiJywgdGVycmFjZS5pZCk7XG4gICAgICB1aS5zeW5jKHN0YXRlLCBpc0F1ZGlvTXV0ZWQoKSk7XG4gICAgfSxcbiAgICBvblNlYXNvbkNvbXBsZXRlOiAocmVwb3J0OiB7IHlpZWxkVG9ubmVzOiBudW1iZXIgfSkgPT4ge1xuICAgICAgc2Z4LmhhcnZlc3QoKTtcbiAgICAgIGZhcm1TY2VuZT8uc3Bhd25Xb3JsZFRvYXN0KGBIQVJWRVNUOiAke3JlcG9ydC55aWVsZFRvbm5lcy50b0ZpeGVkKDEpfSB0YCwgJyNmNmNjNjgnKTtcbiAgICAgIHVpLnN5bmMoc3RhdGUsIGlzQXVkaW9NdXRlZCgpKTtcbiAgICB9LFxuICAgIG9uR2FtZU92ZXI6ICgpID0+IHtcbiAgICAgIHBlcnNpc3RSZWNvcmRzKCk7XG4gICAgICB1aS5zeW5jKHN0YXRlLCBpc0F1ZGlvTXV0ZWQoKSk7XG4gICAgfSxcbiAgfTtcblxuICBjb25zdCBoYW5kbGVTdGFydE5ld0dhbWUgPSAoKSA9PiB7XG4gICAgdW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICBzZngucGluZygpO1xuICAgIHN0YXRlID0gY3JlYXRlSW5pdGlhbFN0YXRlKHN0YXRlLmJlc3RTY29yZSwgc3RhdGUuYmVzdFlpZWxkKTtcbiAgICBzdGF0ZS5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgc3luY1dpbmRvd1N0YXRlKCk7XG4gICAgdWkuc3luYyhzdGF0ZSwgaXNBdWRpb011dGVkKCkpO1xuICAgIGZhcm1TY2VuZT8ucmVmcmVzaFZpc3VhbHMoKTtcbiAgfTtcblxuICBjb25zdCBoYW5kbGVUYXBUYW5rID0gKCk6IGJvb2xlYW4gPT4ge1xuICAgIHVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgaWYgKHRhcEVtZXJnZW5jeVRhbmsoc3RhdGUpKSB7XG4gICAgICBzZngucHVtcCgpO1xuICAgICAgZmFybVNjZW5lPy5zcGF3bldvcmxkVG9hc3QoJysxMDAgbVx1MDBCMyBHUk9VTkRXQVRFUicsICcjNThiOGY1Jyk7XG4gICAgICB1aS5zeW5jKHN0YXRlLCBpc0F1ZGlvTXV0ZWQoKSk7XG4gICAgICBmYXJtU2NlbmU/LnJlZnJlc2hWaXN1YWxzKCk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgc2Z4LmFsZXJ0KCk7XG4gICAgcmV0dXJuIGZhbHNlO1xuICB9O1xuXG4gIGNvbnN0IGhhbmRsZVNlbGVjdFRlcnJhY2UgPSAoaWQ6IG51bWJlcikgPT4ge1xuICAgIHVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgc2VsZWN0VGVycmFjZShzdGF0ZSwgaWQpO1xuICAgIHNmeC5jbGljaygpO1xuICAgIHVpLnN5bmMoc3RhdGUsIGlzQXVkaW9NdXRlZCgpKTtcbiAgICBmYXJtU2NlbmU/LnJlZnJlc2hWaXN1YWxzKCk7XG4gIH07XG5cbiAgY29uc3QgaGFuZGxlUnVuU2Vhc29uID0gKCkgPT4ge1xuICAgIHVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgaWYgKHN0YXJ0U2Vhc29uU2ltdWxhdGlvbihzdGF0ZSkpIHtcbiAgICAgIHNmeC5waW5nKCk7XG4gICAgICB1aS5zeW5jKHN0YXRlLCBpc0F1ZGlvTXV0ZWQoKSk7XG4gICAgfVxuICB9O1xuXG4gIHVpID0gbmV3IFVJQ29udHJvbGxlcih7XG4gICAgb25TdGFydEdhbWU6IGhhbmRsZVN0YXJ0TmV3R2FtZSxcbiAgICBvblNlbGVjdFRlcnJhY2U6IGhhbmRsZVNlbGVjdFRlcnJhY2UsXG4gICAgb25TZXRDcm9wOiAodGVycmFjZUlkLCBjcm9wKSA9PiB7XG4gICAgICB1bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgaWYgKHNldENyb3Aoc3RhdGUsIHRlcnJhY2VJZCwgY3JvcCkpIHtcbiAgICAgICAgc2Z4LnBsYW50KCk7XG4gICAgICAgIGZhcm1TY2VuZT8uc3Bhd25Xb3JsZFRvYXN0KGNyb3AudG9VcHBlckNhc2UoKSwgJyM2YWQ5N2InLCB0ZXJyYWNlSWQpO1xuICAgICAgICB1aS5zeW5jKHN0YXRlLCBpc0F1ZGlvTXV0ZWQoKSk7XG4gICAgICAgIGZhcm1TY2VuZT8ucmVmcmVzaFZpc3VhbHMoKTtcbiAgICAgIH1cbiAgICB9LFxuICAgIG9uU2V0SXJyaWdhdGlvbjogKHRlcnJhY2VJZCwgcmF0ZSkgPT4ge1xuICAgICAgdW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHNldElycmlnYXRpb25SYXRlKHN0YXRlLCB0ZXJyYWNlSWQsIHJhdGUpO1xuICAgICAgc2Z4LmRyaXAoKTtcbiAgICAgIHVpLnN5bmMoc3RhdGUsIGlzQXVkaW9NdXRlZCgpKTtcbiAgICB9LFxuICAgIG9uU2V0RmVydGlsaXplcjogKHRlcnJhY2VJZCwga2dQZXJIYSkgPT4ge1xuICAgICAgdW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIGlmIChzZXRGZXJ0aWxpemVyUmF0ZShzdGF0ZSwgdGVycmFjZUlkLCBrZ1BlckhhKSkge1xuICAgICAgICBzZnguY2xpY2soKTtcbiAgICAgICAgdWkuc3luYyhzdGF0ZSwgaXNBdWRpb011dGVkKCkpO1xuICAgICAgfVxuICAgIH0sXG4gICAgb25JbnN0YWxsRHJpcDogKHRlcnJhY2VJZCkgPT4ge1xuICAgICAgdW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIGlmIChpbnN0YWxsRHJpcChzdGF0ZSwgdGVycmFjZUlkKSkge1xuICAgICAgICBzZngucGluZygpO1xuICAgICAgICBmYXJtU2NlbmU/LnNwYXduV29ybGRUb2FzdCgnRFJJUCBJTlNUQUxMRUQgKDkyJSknLCAnIzRhZDZiOCcsIHRlcnJhY2VJZCk7XG4gICAgICAgIHVpLnN5bmMoc3RhdGUsIGlzQXVkaW9NdXRlZCgpKTtcbiAgICAgICAgZmFybVNjZW5lPy5yZWZyZXNoVmlzdWFscygpO1xuICAgICAgfVxuICAgIH0sXG4gICAgb25UYXBFbWVyZ2VuY3lUYW5rOiBoYW5kbGVUYXBUYW5rLFxuICAgIG9uUnVuU2Vhc29uOiBoYW5kbGVSdW5TZWFzb24sXG4gICAgb25Ub2dnbGVTcGVlZDogKCkgPT4ge1xuICAgICAgc3RhdGUuc2ltU3BlZWQgPSBzdGF0ZS5zaW1TcGVlZCA9PT0gMSA/IDIgOiAxO1xuICAgICAgc2Z4LmNsaWNrKCk7XG4gICAgICB1aS5zeW5jKHN0YXRlLCBpc0F1ZGlvTXV0ZWQoKSk7XG4gICAgfSxcbiAgICBvbk5leHRTZWFzb246ICgpID0+IHtcbiAgICAgIGlmIChhZHZhbmNlVG9OZXh0U2Vhc29uKHN0YXRlKSkge1xuICAgICAgICBzZngucGluZygpO1xuICAgICAgICB1aS5zeW5jKHN0YXRlLCBpc0F1ZGlvTXV0ZWQoKSk7XG4gICAgICAgIGZhcm1TY2VuZT8ucmVmcmVzaFZpc3VhbHMoKTtcbiAgICAgIH1cbiAgICB9LFxuICAgIG9uUGxheUFnYWluOiBoYW5kbGVTdGFydE5ld0dhbWUsXG4gICAgb25Ub2dnbGVNdXRlOiAoKSA9PiB0b2dnbGVBdWRpb011dGUoKSxcbiAgfSk7XG5cbiAgbGV0IHVpU3luY0FjY3VtID0gMDtcblxuICBmYXJtU2NlbmUgPSBuZXcgRmFybVNjZW5lKHtcbiAgICBnZXRTdGF0ZTogKCkgPT4gc3RhdGUsXG4gICAgb25TZWxlY3RUZXJyYWNlOiBoYW5kbGVTZWxlY3RUZXJyYWNlLFxuICAgIG9uVGFwVGFuazogaGFuZGxlVGFwVGFuayxcbiAgICBvblN0ZXA6IChkdFNlY29uZHMpID0+IHtcbiAgICAgIGlmIChzdGF0ZS5waGFzZSA9PT0gJ3NpbXVsYXRpbmcnKSB7XG4gICAgICAgIHN0ZXBTaW11bGF0aW9uKHN0YXRlLCBkdFNlY29uZHMsIHNpbUNhbGxiYWNrcyk7XG4gICAgICAgIHVpU3luY0FjY3VtICs9IGR0U2Vjb25kcztcbiAgICAgICAgaWYgKHVpU3luY0FjY3VtID49IDAuMTIgfHwgc3RhdGUucGhhc2UgIT09ICdzaW11bGF0aW5nJykge1xuICAgICAgICAgIHVpU3luY0FjY3VtID0gMDtcbiAgICAgICAgICB1aS5zeW5jKHN0YXRlLCBpc0F1ZGlvTXV0ZWQoKSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9LFxuICB9KTtcblxuICBjb25zdCBnYW1lID0gbmV3IFBoYXNlci5HYW1lKHtcbiAgICB0eXBlOiBQaGFzZXIuQVVUTyxcbiAgICBwYXJlbnQ6ICdnYW1lLWNvbnRhaW5lcicsXG4gICAgd2lkdGg6IHdpbmRvdy5pbm5lcldpZHRoLFxuICAgIGhlaWdodDogd2luZG93LmlubmVySGVpZ2h0LFxuICAgIGJhY2tncm91bmRDb2xvcjogJyMxZDJiMjEnLFxuICAgIHNjYWxlOiB7XG4gICAgICBtb2RlOiBQaGFzZXIuU2NhbGUuUkVTSVpFLFxuICAgICAgYXV0b0NlbnRlcjogUGhhc2VyLlNjYWxlLk5PX0NFTlRFUixcbiAgICB9LFxuICAgIHJlbmRlcjoge1xuICAgICAgYW50aWFsaWFzOiB0cnVlLFxuICAgICAgbWlwbWFwRmlsdGVyOiAnTElORUFSX01JUE1BUF9MSU5FQVInLFxuICAgIH0sXG4gICAgc2NlbmU6IFtmYXJtU2NlbmVdLFxuICB9KTtcblxuICAvLyBIYW5kbGUgV2ViR0wgY29udGV4dCBsb3NzIGdyYWNlZnVsbHlcbiAgZ2FtZS5jYW52YXM/LmFkZEV2ZW50TGlzdGVuZXIoJ3dlYmdsY29udGV4dGxvc3QnLCAoZSkgPT4ge1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgfSk7XG5cbiAgY29uc3Qgc3luY1dpbmRvd1N0YXRlID0gKCkgPT4ge1xuICAgIGlmICh3aW5kb3cuZ2FtZSkge1xuICAgICAgd2luZG93LmdhbWUuc3RhdGUgPSBzdGF0ZTtcbiAgICB9XG4gIH07XG5cbiAgd2luZG93LmdhbWUgPSB7XG4gICAgc3RhdGUsXG4gICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLmNlaWwoc2Vjb25kcyAvIDAuMDUpKTtcbiAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgIHN0ZXBTaW11bGF0aW9uKHN0YXRlLCBkdCwgc2ltQ2FsbGJhY2tzKTtcbiAgICAgIH1cbiAgICAgIHVpLnN5bmMoc3RhdGUsIGlzQXVkaW9NdXRlZCgpKTtcbiAgICAgIGZhcm1TY2VuZT8ucmVmcmVzaFZpc3VhbHMoKTtcbiAgICB9LFxuICAgIHBhdXNlKCkge1xuICAgICAgc3RhdGUucGF1c2VkID0gdHJ1ZTtcbiAgICB9LFxuICAgIHJlc3VtZSgpIHtcbiAgICAgIHN0YXRlLnBhdXNlZCA9IGZhbHNlO1xuICAgIH0sXG4gICAgc3RhcnROZXdHYW1lOiBoYW5kbGVTdGFydE5ld0dhbWUsXG4gICAgcnVuU2Vhc29uOiBoYW5kbGVSdW5TZWFzb24sXG4gICAgc2VsZWN0VGVycmFjZTogaGFuZGxlU2VsZWN0VGVycmFjZSxcbiAgICB0YXBFbWVyZ2VuY3lUYW5rOiBoYW5kbGVUYXBUYW5rLFxuICB9O1xuXG4gIHVpLnN5bmMoc3RhdGUsIGlzQXVkaW9NdXRlZCgpKTtcbn1cblxudm9pZCBib290c3RyYXAoKTtcbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8gfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcblxuY29uc3QgYXVkaW8gPSBjcmVhdGVBdWRpbyh7XG4gIGJnbVZvbHVtZTogMC4zOCxcbiAgc2Z4Vm9sdW1lOiAwLjY1LFxuICBtdXRlU3RvcmFnZUtleTogJ3RlcnJhY2VfdGVsZW1ldHJ5X211dGVkJyxcbiAgZGVmYXVsdFNmeE1pbkdhcE1zOiA0NSxcbn0pO1xuXG5sZXQgbG9hZGVkID0gZmFsc2U7XG5sZXQgYmdtU3RhcnRlZCA9IGZhbHNlO1xuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcHJlbG9hZEF1ZGlvKCk6IFByb21pc2U8dm9pZD4ge1xuICBpZiAobG9hZGVkKSByZXR1cm47XG4gIGxvYWRlZCA9IHRydWU7XG4gIHRyeSB7XG4gICAgYXdhaXQgYXVkaW8ubG9hZCh7XG4gICAgICBiZ206ICdhc3NldHMvYXVkaW8vYmdtX3RlcnJhY2UubXAzJyxcbiAgICAgIGNsaWNrOiAnYXNzZXRzL2F1ZGlvL3NmeF9jbGljay53YXYnLFxuICAgICAgcGluZzogJ2Fzc2V0cy9hdWRpby9zZnhfcGluZy53YXYnLFxuICAgICAgZHJpcDogJ2Fzc2V0cy9hdWRpby9zZnhfZHJpcC53YXYnLFxuICAgICAgcGxhbnQ6ICdhc3NldHMvYXVkaW8vc2Z4X3BsYW50LndhdicsXG4gICAgICBwdW1wOiAnYXNzZXRzL2F1ZGlvL3NmeF9wdW1wLndhdicsXG4gICAgICBoYXJ2ZXN0OiAnYXNzZXRzL2F1ZGlvL3NmeF9oYXJ2ZXN0LndhdicsXG4gICAgICBhbGVydDogJ2Fzc2V0cy9hdWRpby9zZnhfYWxlcnQud2F2JyxcbiAgICB9KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gTm9uLWZhdGFsIGluIGhlYWRsZXNzIGVudmlyb25tZW50c1xuICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgYXVkaW8udW5sb2NrKCk7XG4gIGlmICghYmdtU3RhcnRlZCkge1xuICAgIGJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgIGF1ZGlvLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjM2LCBmYWRlTXM6IDkwMCB9KTtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gdG9nZ2xlQXVkaW9NdXRlKCk6IGJvb2xlYW4ge1xuICBhdWRpby51bmxvY2soKTtcbiAgcmV0dXJuIGF1ZGlvLnRvZ2dsZU11dGUoKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzQXVkaW9NdXRlZCgpOiBib29sZWFuIHtcbiAgcmV0dXJuIGF1ZGlvLmlzTXV0ZWQoKTtcbn1cblxuZXhwb3J0IGNvbnN0IHNmeCA9IHtcbiAgY2xpY2s6ICgpID0+IGF1ZGlvLnBsYXlTZngoJ2NsaWNrJywgeyB2b2x1bWU6IDAuNTUsIGppdHRlcjogMC4wNCB9KSxcbiAgcGluZzogKCkgPT4gYXVkaW8ucGxheVNmeCgncGluZycsIHsgdm9sdW1lOiAwLjUsIGppdHRlcjogMC4wMyB9KSxcbiAgZHJpcDogKCkgPT4gYXVkaW8ucGxheVNmeCgnZHJpcCcsIHsgdm9sdW1lOiAwLjUsIGppdHRlcjogMC4wNiwgbWluR2FwTXM6IDgwIH0pLFxuICBwbGFudDogKCkgPT4gYXVkaW8ucGxheVNmeCgncGxhbnQnLCB7IHZvbHVtZTogMC42LCBqaXR0ZXI6IDAuMDUgfSksXG4gIHB1bXA6ICgpID0+IGF1ZGlvLnBsYXlTZngoJ3B1bXAnLCB7IHZvbHVtZTogMC43IH0pLFxuICBoYXJ2ZXN0OiAoKSA9PiBhdWRpby5wbGF5U2Z4KCdoYXJ2ZXN0JywgeyB2b2x1bWU6IDAuNzIgfSksXG4gIGFsZXJ0OiAoKSA9PiBhdWRpby5wbGF5U2Z4KCdhbGVydCcsIHsgdm9sdW1lOiAwLjc1IH0pLFxufTtcbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBDUk9QX0NPTkZJR1MsIFNFQVNPTlMgfSBmcm9tICcuLi9jb25maWcnO1xuaW1wb3J0IHR5cGUgeyBHYW1lU3RhdGUsIFRlcnJhY2VTdGF0ZSB9IGZyb20gJy4uL3R5cGVzJztcblxuZXhwb3J0IGludGVyZmFjZSBGYXJtU2NlbmVDYWxsYmFja3Mge1xuICBnZXRTdGF0ZTogKCkgPT4gR2FtZVN0YXRlO1xuICBvblNlbGVjdFRlcnJhY2U6IChpZDogbnVtYmVyKSA9PiB2b2lkO1xuICBvblRhcFRhbms6ICgpID0+IHZvaWQ7XG4gIG9uU3RlcDogKGR0U2Vjb25kczogbnVtYmVyKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgVGVycmFjZVZpc3VhbCB7XG4gIGlkOiBudW1iZXI7XG4gIGNvbnRhaW5lcjogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgYmFkZ2VDb250YWluZXI6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHNoYWRvd0dmeDogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBjcm9wU3ByaXRlOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIGRyaXBHZng6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgc2Vuc29yU3ByaXRlOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHJpbmdHZng6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgYmFkZ2VCZzogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBiYWRnZVRleHQ6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBoaXRab25lOiBQaGFzZXIuR2FtZU9iamVjdHMuWm9uZTtcbiAgaG92ZXJlZDogYm9vbGVhbjtcbiAgYmFzZVNjYWxlOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBXZWF0aGVyUGFydGljbGUge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgbGVuOiBudW1iZXI7XG4gIGFscGhhOiBudW1iZXI7XG4gIHNpemU6IG51bWJlcjtcbn1cblxuZXhwb3J0IGNsYXNzIEZhcm1TY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHByaXZhdGUgY2IhOiBGYXJtU2NlbmVDYWxsYmFja3M7XG4gIHByaXZhdGUgYmFja2Ryb3AhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgYXRtb3NwaGVyZU92ZXJsYXkhOiBQaGFzZXIuR2FtZU9iamVjdHMuUmVjdGFuZ2xlO1xuICBwcml2YXRlIGZhcm1ob3VzZSE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSB0YW5rQ29udGFpbmVyITogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgcHJpdmF0ZSB0YW5rU3ByaXRlITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIHRhbmtHYXVnZUdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSB0YW5rTGFiZWwhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSB0ZXJyYWNlVmlzdWFsczogVGVycmFjZVZpc3VhbFtdID0gW107XG4gIHByaXZhdGUgd2VhdGhlckdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSB3ZWF0aGVyUGFydGljbGVzOiBXZWF0aGVyUGFydGljbGVbXSA9IFtdO1xuICBwcml2YXRlIHB1bHNlVGltZSA9IDA7XG4gIHByaXZhdGUgd29ybGRDZW50ZXJYID0gNTAwO1xuICBwcml2YXRlIHdvcmxkQ2VudGVyWSA9IDM2MDtcbiAgcHJpdmF0ZSB3b3JsZFNjYWxlID0gMTtcbiAgcHJpdmF0ZSByZXNpemVIYW5kbGVyPzogKGdhbWVTaXplOiBQaGFzZXIuU3RydWN0cy5TaXplKSA9PiB2b2lkO1xuXG4gIGNvbnN0cnVjdG9yKGNhbGxiYWNrczogRmFybVNjZW5lQ2FsbGJhY2tzKSB7XG4gICAgc3VwZXIoeyBrZXk6ICdGYXJtU2NlbmUnIH0pO1xuICAgIHRoaXMuY2IgPSBjYWxsYmFja3M7XG4gIH1cblxuICBwcmVsb2FkKCk6IHZvaWQge1xuICAgIHRoaXMubG9hZC5pbWFnZSgnZmFybV9iYWNrZHJvcCcsICdhc3NldHMvYmFja2dyb3VuZHMvZmFybV9iYWNrZHJvcC5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2Nyb3BzX3JpY2UnLCAnYXNzZXRzL3Nwcml0ZXMvY3JvcHNfcmljZS5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2Nyb3BzX3ZlZycsICdhc3NldHMvc3ByaXRlcy9jcm9wc192ZWcucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdjcm9wc19sZWd1bWVzJywgJ2Fzc2V0cy9zcHJpdGVzL2Nyb3BzX2xlZ3VtZXMucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdjcm9wc193aWx0ZWQnLCAnYXNzZXRzL3Nwcml0ZXMvY3JvcHNfd2lsdGVkLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnaW90X3NlbnNvcicsICdhc3NldHMvc3ByaXRlcy9pb3Rfc2Vuc29yLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnd2F0ZXJfdGFuaycsICdhc3NldHMvc3ByaXRlcy93YXRlcl90YW5rLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnZmFybWhvdXNlJywgJ2Fzc2V0cy9zcHJpdGVzL2Zhcm1ob3VzZS5wbmcnKTtcbiAgfVxuXG4gIGNyZWF0ZSgpOiB2b2lkIHtcbiAgICB0aGlzLnRlcnJhY2VWaXN1YWxzID0gW107XG4gICAgdGhpcy53ZWF0aGVyUGFydGljbGVzID0gW107XG4gICAgdGhpcy5wdWxzZVRpbWUgPSAwO1xuXG4gICAgLy8gMS4gQmFja2Ryb3BcbiAgICB0aGlzLmJhY2tkcm9wID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgJ2Zhcm1fYmFja2Ryb3AnKS5zZXRPcmlnaW4oMC41LCAwLjUpLnNldERlcHRoKDApO1xuXG4gICAgLy8gMi4gU3VidGxlIHdlYXRoZXIgYXRtb3NwaGVyZSB0aW50IG92ZXJsYXlcbiAgICB0aGlzLmF0bW9zcGhlcmVPdmVybGF5ID0gdGhpcy5hZGRcbiAgICAgIC5yZWN0YW5nbGUoMCwgMCwgMTI4MCwgNzIwLCAweDAwMDAwMCwgMClcbiAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpXG4gICAgICAuc2V0RGVwdGgoMSk7XG5cbiAgICAvLyAzLiBGYXJtaG91c2UgZmllbGQgc3RhdGlvbiBvbiB1cHBlciByaWRnZVxuICAgIHRoaXMuZmFybWhvdXNlID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgJ2Zhcm1ob3VzZScpLnNldE9yaWdpbigwLjUsIDAuNzgpLnNldERlcHRoKDQpO1xuXG4gICAgLy8gNC4gRW1lcmdlbmN5IEdyb3VuZHdhdGVyIFRhbmsgKGludGVyYWN0aXZlIGluLXdvcmxkKVxuICAgIHRoaXMudGFua0NvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKS5zZXREZXB0aCgxOCk7XG4gICAgdGhpcy50YW5rU3ByaXRlID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgJ3dhdGVyX3RhbmsnKS5zZXRPcmlnaW4oMC41LCAwLjcyKS5zZXRTY2FsZSgwLjYyKTtcbiAgICB0aGlzLnRhbmtHYXVnZUdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgdGhpcy50YW5rTGFiZWwgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMCwgNTIsICdCQUNLVVAgVEFOS1xcbjYwMCBtXHUwMEIzJywge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZScsXG4gICAgICAgIGZvbnRTaXplOiAnMTFweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNlOGZiZmYnLFxuICAgICAgICBhbGlnbjogJ2NlbnRlcicsXG4gICAgICAgIGJhY2tncm91bmRDb2xvcjogJ3JnYmEoMTgsIDMwLCAyNiwgMC44NCknLFxuICAgICAgICBwYWRkaW5nOiB7IHg6IDYsIHk6IDMgfSxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSwgMCk7XG5cbiAgICBjb25zdCB0YW5rSGl0ID0gdGhpcy5hZGRcbiAgICAgIC56b25lKDAsIC0xMCwgMTEwLCAxMzApXG4gICAgICAuc2V0SW50ZXJhY3RpdmUoeyB1c2VIYW5kQ3Vyc29yOiB0cnVlIH0pO1xuICAgIHRhbmtIaXQub24oJ3BvaW50ZXJkb3duJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vblRhcFRhbmsoKTtcbiAgICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICAgIHRhcmdldHM6IHRoaXMudGFua1Nwcml0ZSxcbiAgICAgICAgc2NhbGVYOiAwLjY4LFxuICAgICAgICBzY2FsZVk6IDAuNTYsXG4gICAgICAgIGR1cmF0aW9uOiA5MCxcbiAgICAgICAgeW95bzogdHJ1ZSxcbiAgICAgICAgZWFzZTogJ1F1YWQuZWFzZU91dCcsXG4gICAgICB9KTtcbiAgICB9KTtcbiAgICB0aGlzLnRhbmtDb250YWluZXIuYWRkKFt0aGlzLnRhbmtTcHJpdGUsIHRoaXMudGFua0dhdWdlR2Z4LCB0aGlzLnRhbmtMYWJlbCwgdGFua0hpdF0pO1xuXG4gICAgLy8gNS4gQ3JlYXRlIDUgSXNvbWV0cmljIFRlcnJhY2VzIHNvcnRlZCBiYWNrLXRvLWZyb250IGJ5IGlzb1lcbiAgICBjb25zdCBzdGF0ZSA9IHRoaXMuY2IuZ2V0U3RhdGUoKTtcbiAgICBjb25zdCBzb3J0ZWRUZXJyYWNlcyA9IFsuLi5zdGF0ZS50ZXJyYWNlc10uc29ydCgoYSwgYikgPT4gYS5pc29ZIC0gYi5pc29ZKTtcblxuICAgIGZvciAobGV0IGlkeCA9IDA7IGlkeCA8IHNvcnRlZFRlcnJhY2VzLmxlbmd0aDsgaWR4KyspIHtcbiAgICAgIGNvbnN0IHQgPSBzb3J0ZWRUZXJyYWNlc1tpZHhdO1xuICAgICAgY29uc3QgYmFzZVNjYWxlID0gdGhpcy5jb21wdXRlQXJlYVNjYWxlKHQuYXJlYUhhKTtcbiAgICAgIGNvbnN0IGRlcHRoID0gNiArIGlkeCAqIDI7XG4gICAgICBjb25zdCBjb250YWluZXIgPSB0aGlzLmFkZC5jb250YWluZXIoMCwgMCkuc2V0RGVwdGgoZGVwdGgpO1xuICAgICAgY29uc3QgYmFkZ2VDb250YWluZXIgPSB0aGlzLmFkZC5jb250YWluZXIoMCwgMCkuc2V0RGVwdGgoMjIpO1xuXG4gICAgICBjb25zdCBzaGFkb3dHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgICAgY29uc3QgY3JvcFNwcml0ZSA9IHRoaXMuYWRkXG4gICAgICAgIC5pbWFnZSgwLCAwLCBDUk9QX0NPTkZJR1NbdC5jcm9wXS5zcHJpdGVLZXkpXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjU1KVxuICAgICAgICAuc2V0U2NhbGUoYmFzZVNjYWxlKTtcblxuICAgICAgY29uc3QgZHJpcEdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG5cbiAgICAgIGNvbnN0IHNlbnNvclNwcml0ZSA9IHRoaXMuYWRkXG4gICAgICAgIC5pbWFnZShiYXNlU2NhbGUgKiA5NSwgLWJhc2VTY2FsZSAqIDE4LCAnaW90X3NlbnNvcicpXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjg4KVxuICAgICAgICAuc2V0U2NhbGUoMC4zMik7XG5cbiAgICAgIGNvbnN0IHJpbmdHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgICAgY29uc3QgYmFkZ2VCZyA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgICBjb25zdCBiYWRnZVRleHQgPSB0aGlzLmFkZFxuICAgICAgICAudGV4dCgwLCBiYXNlU2NhbGUgKiA3NiwgYCR7dC5hcmVhSGEudG9GaXhlZCgxKX0gaGEgXHUwMEI3ICR7TWF0aC5yb3VuZCh0Lm1vaXN0dXJlKX0lYCwge1xuICAgICAgICAgIGZvbnRGYW1pbHk6ICdcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJyxcbiAgICAgICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICAgIGNvbG9yOiAnI2ZmZmZmZicsXG4gICAgICAgICAgYWxpZ246ICdjZW50ZXInLFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KTtcblxuICAgICAgY29uc3QgaGl0VyA9IDI2NSAqIGJhc2VTY2FsZTtcbiAgICAgIGNvbnN0IGhpdEggPSAxNTAgKiBiYXNlU2NhbGU7XG4gICAgICBjb25zdCBoaXRab25lID0gdGhpcy5hZGRcbiAgICAgICAgLnpvbmUoMCwgMCwgaGl0VywgaGl0SClcbiAgICAgICAgLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KTtcblxuICAgICAgY29uc3QgdmlzdWFsOiBUZXJyYWNlVmlzdWFsID0ge1xuICAgICAgICBpZDogdC5pZCxcbiAgICAgICAgY29udGFpbmVyLFxuICAgICAgICBiYWRnZUNvbnRhaW5lcixcbiAgICAgICAgc2hhZG93R2Z4LFxuICAgICAgICBjcm9wU3ByaXRlLFxuICAgICAgICBkcmlwR2Z4LFxuICAgICAgICBzZW5zb3JTcHJpdGUsXG4gICAgICAgIHJpbmdHZngsXG4gICAgICAgIGJhZGdlQmcsXG4gICAgICAgIGJhZGdlVGV4dCxcbiAgICAgICAgaGl0Wm9uZSxcbiAgICAgICAgaG92ZXJlZDogZmFsc2UsXG4gICAgICAgIGJhc2VTY2FsZSxcbiAgICAgIH07XG5cbiAgICAgIGhpdFpvbmUub24oJ3BvaW50ZXJvdmVyJywgKCkgPT4ge1xuICAgICAgICB2aXN1YWwuaG92ZXJlZCA9IHRydWU7XG4gICAgICB9KTtcbiAgICAgIGhpdFpvbmUub24oJ3BvaW50ZXJvdXQnLCAoKSA9PiB7XG4gICAgICAgIHZpc3VhbC5ob3ZlcmVkID0gZmFsc2U7XG4gICAgICB9KTtcbiAgICAgIGhpdFpvbmUub24oJ3BvaW50ZXJkb3duJywgKCkgPT4ge1xuICAgICAgICB0aGlzLmNiLm9uU2VsZWN0VGVycmFjZSh0LmlkKTtcbiAgICAgICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgICAgICB0YXJnZXRzOiBjcm9wU3ByaXRlLFxuICAgICAgICAgIHNjYWxlWDogYmFzZVNjYWxlICogMS4wNSxcbiAgICAgICAgICBzY2FsZVk6IGJhc2VTY2FsZSAqIDAuOTYsXG4gICAgICAgICAgZHVyYXRpb246IDg1LFxuICAgICAgICAgIHlveW86IHRydWUsXG4gICAgICAgICAgZWFzZTogJ1F1YWQuZWFzZU91dCcsXG4gICAgICAgIH0pO1xuICAgICAgfSk7XG5cbiAgICAgIGNvbnRhaW5lci5hZGQoW3NoYWRvd0dmeCwgY3JvcFNwcml0ZSwgZHJpcEdmeCwgcmluZ0dmeCwgc2Vuc29yU3ByaXRlLCBoaXRab25lXSk7XG4gICAgICBiYWRnZUNvbnRhaW5lci5hZGQoW2JhZGdlQmcsIGJhZGdlVGV4dF0pO1xuICAgICAgdGhpcy50ZXJyYWNlVmlzdWFscy5wdXNoKHZpc3VhbCk7XG4gICAgfVxuXG4gICAgLy8gNi4gV2VhdGhlciBwYXJ0aWNsZXMgZ3JhcGhpY3MgbGF5ZXJcbiAgICB0aGlzLndlYXRoZXJHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDI4KTtcbiAgICB0aGlzLmluaXRXZWF0aGVyUGFydGljbGVzKHRoaXMuc2NhbGUud2lkdGgsIHRoaXMuc2NhbGUuaGVpZ2h0KTtcblxuICAgIC8vIDcuIFJlc3BvbnNpdmUgbGF5b3V0XG4gICAgdGhpcy5sYXlvdXRXb3JsZCh0aGlzLnNjYWxlLndpZHRoLCB0aGlzLnNjYWxlLmhlaWdodCk7XG4gICAgdGhpcy5yZXNpemVIYW5kbGVyID0gKGdhbWVTaXplOiBQaGFzZXIuU3RydWN0cy5TaXplKSA9PiB7XG4gICAgICB0aGlzLmxheW91dFdvcmxkKGdhbWVTaXplLndpZHRoLCBnYW1lU2l6ZS5oZWlnaHQpO1xuICAgIH07XG4gICAgdGhpcy5zY2FsZS5vbigncmVzaXplJywgdGhpcy5yZXNpemVIYW5kbGVyKTtcbiAgICB0aGlzLmV2ZW50cy5vbmNlKCdzaHV0ZG93bicsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLnJlc2l6ZUhhbmRsZXIpIHtcbiAgICAgICAgdGhpcy5zY2FsZS5vZmYoJ3Jlc2l6ZScsIHRoaXMucmVzaXplSGFuZGxlcik7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLnJlZnJlc2hWaXN1YWxzKCk7XG4gIH1cblxuICBwcml2YXRlIGNvbXB1dGVBcmVhU2NhbGUoYXJlYUhhOiBudW1iZXIpOiBudW1iZXIge1xuICAgIC8vIDEuMCBoYSAtPiAwLjU0LCAxLjUgaGEgLT4gMC42MiwgMi4wIGhhIC0+IDAuNzAsIDIuNSBoYSAtPiAwLjc4XG4gICAgcmV0dXJuIDAuNDIgKyBhcmVhSGEgKiAwLjE0NTtcbiAgfVxuXG4gIHB1YmxpYyBsYXlvdXRXb3JsZCh3aWR0aDogbnVtYmVyLCBoZWlnaHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5iYWNrZHJvcCkgcmV0dXJuO1xuICAgIGNvbnN0IHcgPSBNYXRoLm1heCgzMjAsIHdpZHRoKTtcbiAgICBjb25zdCBoID0gTWF0aC5tYXgoMjQwLCBoZWlnaHQpO1xuXG4gICAgLy8gQ292ZXItc2NhbGUgYmFja2Ryb3AgY2xlYW5seSBhY3Jvc3MgYW55IGFzcGVjdCByYXRpb1xuICAgIGNvbnN0IGJnU2NhbGUgPSBNYXRoLm1heCh3IC8gMjA0OCwgaCAvIDEwMjQpO1xuICAgIHRoaXMuYmFja2Ryb3Auc2V0UG9zaXRpb24odyAqIDAuNSwgaCAqIDAuNSkuc2V0U2NhbGUoYmdTY2FsZSk7XG4gICAgdGhpcy5hdG1vc3BoZXJlT3ZlcmxheS5zZXRQb3NpdGlvbih3ICogMC41LCBoICogMC41KS5zZXRTaXplKHcsIGgpO1xuXG4gICAgLy8gUmVzZXJ2ZSByaWdodCBwYW5lbCB3aWR0aCB3aGVuIHBsYXlpbmcgc28gdGVycmFjZXMgc2l0IHNxdWFyZWx5IGluIHRoZSB2aXNpYmxlIGZhcm0gem9uZVxuICAgIGNvbnN0IHBhbmVsUmVzZXJ2ZSA9IHcgPj0gOTIwID8gMzMwIDogdyA+PSA3MjAgPyAyODAgOiAyNTA7XG4gICAgY29uc3QgZmFybUFyZWFXID0gTWF0aC5tYXgoMjYwLCB3IC0gcGFuZWxSZXNlcnZlKTtcbiAgICBjb25zdCB0b3BSZXNlcnZlID0gaCA8IDQ2MCA/IDY0IDogOTY7XG4gICAgY29uc3QgYm90dG9tUmVzZXJ2ZSA9IGggPCA0NjAgPyA0OCA6IDY2O1xuICAgIGNvbnN0IGZhcm1BcmVhSCA9IE1hdGgubWF4KDE4MCwgaCAtIHRvcFJlc2VydmUgLSBib3R0b21SZXNlcnZlKTtcblxuICAgIHRoaXMud29ybGRDZW50ZXJYID0gZmFybUFyZWFXICogMC41MjtcbiAgICB0aGlzLndvcmxkQ2VudGVyWSA9IHRvcFJlc2VydmUgKyBmYXJtQXJlYUggKiAwLjUzO1xuICAgIHRoaXMud29ybGRTY2FsZSA9IE1hdGgubWluKGZhcm1BcmVhVyAvIDc2MCwgZmFybUFyZWFIIC8gNDgwLCAxLjEyKTtcbiAgICB0aGlzLndvcmxkU2NhbGUgPSBNYXRoLm1heCgwLjQ1LCB0aGlzLndvcmxkU2NhbGUpO1xuXG4gICAgLy8gUG9zaXRpb24gZmFybWhvdXNlIG9uIHVwcGVyLWxlZnQgaGlsbGNyZXN0XG4gICAgdGhpcy5mYXJtaG91c2VcbiAgICAgIC5zZXRQb3NpdGlvbihcbiAgICAgICAgdGhpcy53b3JsZENlbnRlclggLSAyODUgKiB0aGlzLndvcmxkU2NhbGUsXG4gICAgICAgIHRoaXMud29ybGRDZW50ZXJZIC0gMTc1ICogdGhpcy53b3JsZFNjYWxlXG4gICAgICApXG4gICAgICAuc2V0U2NhbGUoMC41NCAqIHRoaXMud29ybGRTY2FsZSk7XG5cbiAgICAvLyBQb3NpdGlvbiBlbWVyZ2VuY3kgZ3JvdW5kd2F0ZXIgdGFuayBvbiBsb3dlci1sZWZ0IG5lYXIgdGhlIGNhbmFsIGJlbmRcbiAgICB0aGlzLnRhbmtDb250YWluZXJcbiAgICAgIC5zZXRQb3NpdGlvbihcbiAgICAgICAgdGhpcy53b3JsZENlbnRlclggLSAyOTAgKiB0aGlzLndvcmxkU2NhbGUsXG4gICAgICAgIHRoaXMud29ybGRDZW50ZXJZICsgMTI1ICogdGhpcy53b3JsZFNjYWxlXG4gICAgICApXG4gICAgICAuc2V0U2NhbGUodGhpcy53b3JsZFNjYWxlKTtcblxuICAgIC8vIFBvc2l0aW9uIGFsbCA1IHRlcnJhY2VzIHJlbGF0aXZlIHRvIHdvcmxkQ2VudGVyXG4gICAgY29uc3Qgc3RhdGUgPSB0aGlzLmNiLmdldFN0YXRlKCk7XG4gICAgY29uc3Qgc3ByZWFkWCA9IDIxMiAqIHRoaXMud29ybGRTY2FsZTtcbiAgICBjb25zdCBzcHJlYWRZID0gMTM2ICogdGhpcy53b3JsZFNjYWxlO1xuXG4gICAgZm9yIChjb25zdCB2aXMgb2YgdGhpcy50ZXJyYWNlVmlzdWFscykge1xuICAgICAgY29uc3QgdCA9IHN0YXRlLnRlcnJhY2VzLmZpbmQoKHgpID0+IHguaWQgPT09IHZpcy5pZCk7XG4gICAgICBpZiAoIXQpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgcHggPSB0aGlzLndvcmxkQ2VudGVyWCArIHQuaXNvWCAqIHNwcmVhZFg7XG4gICAgICBjb25zdCBweSA9IHRoaXMud29ybGRDZW50ZXJZICsgdC5pc29ZICogc3ByZWFkWTtcbiAgICAgIHZpcy5jb250YWluZXIuc2V0UG9zaXRpb24ocHgsIHB5KS5zZXRTY2FsZSh0aGlzLndvcmxkU2NhbGUpO1xuICAgICAgdmlzLmJhZGdlQ29udGFpbmVyLnNldFBvc2l0aW9uKHB4LCBweSkuc2V0U2NhbGUodGhpcy53b3JsZFNjYWxlKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGluaXRXZWF0aGVyUGFydGljbGVzKHc6IG51bWJlciwgaDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy53ZWF0aGVyUGFydGljbGVzID0gW107XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA0MjsgaSsrKSB7XG4gICAgICB0aGlzLndlYXRoZXJQYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHg6IE1hdGgucmFuZG9tKCkgKiB3LFxuICAgICAgICB5OiBNYXRoLnJhbmRvbSgpICogaCxcbiAgICAgICAgdng6IC00NSAtIE1hdGgucmFuZG9tKCkgKiAzMCxcbiAgICAgICAgdnk6IDE5MCArIE1hdGgucmFuZG9tKCkgKiAxNDAsXG4gICAgICAgIGxlbjogMTIgKyBNYXRoLnJhbmRvbSgpICogMTQsXG4gICAgICAgIGFscGhhOiAwLjI1ICsgTWF0aC5yYW5kb20oKSAqIDAuMzUsXG4gICAgICAgIHNpemU6IDIgKyBNYXRoLnJhbmRvbSgpICogMi41LFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNwYXduV29ybGRUb2FzdCh0ZXh0OiBzdHJpbmcsIGNvbG9ySGV4ID0gJyNmZmY2ZGYnLCB0ZXJyYWNlSWQ/OiBudW1iZXIpOiB2b2lkIHtcbiAgICBsZXQgeCA9IHRoaXMud29ybGRDZW50ZXJYO1xuICAgIGxldCB5ID0gdGhpcy53b3JsZENlbnRlclkgLSA2MCAqIHRoaXMud29ybGRTY2FsZTtcbiAgICBpZiAodGVycmFjZUlkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGNvbnN0IHZpcyA9IHRoaXMudGVycmFjZVZpc3VhbHMuZmluZCgodikgPT4gdi5pZCA9PT0gdGVycmFjZUlkKTtcbiAgICAgIGlmICh2aXMpIHtcbiAgICAgICAgeCA9IHZpcy5jb250YWluZXIueDtcbiAgICAgICAgeSA9IHZpcy5jb250YWluZXIueSAtIDQ1ICogdGhpcy53b3JsZFNjYWxlO1xuICAgICAgfVxuICAgIH1cbiAgICBjb25zdCB0b2FzdCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCh4LCB5LCB0ZXh0LCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6IGAke01hdGgubWF4KDEyLCBNYXRoLnJvdW5kKDE0ICogdGhpcy53b3JsZFNjYWxlKSl9cHhgLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3I6IGNvbG9ySGV4LFxuICAgICAgICBiYWNrZ3JvdW5kQ29sb3I6ICdyZ2JhKDE4LCAyOCwgMjIsIDAuODgpJyxcbiAgICAgICAgcGFkZGluZzogeyB4OiA4LCB5OiA0IH0sXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSlcbiAgICAgIC5zZXREZXB0aCg0MCk7XG5cbiAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgdGFyZ2V0czogdG9hc3QsXG4gICAgICB5OiB5IC0gNDIsXG4gICAgICBhbHBoYTogMCxcbiAgICAgIGR1cmF0aW9uOiAxMzUwLFxuICAgICAgZWFzZTogJ0N1YmljLmVhc2VPdXQnLFxuICAgICAgb25Db21wbGV0ZTogKCkgPT4gdG9hc3QuZGVzdHJveSgpLFxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHJlZnJlc2hWaXN1YWxzKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5hdG1vc3BoZXJlT3ZlcmxheSB8fCAhdGhpcy50YW5rR2F1Z2VHZngpIHJldHVybjtcbiAgICBjb25zdCBzdGF0ZSA9IHRoaXMuY2IuZ2V0U3RhdGUoKTtcbiAgICBjb25zdCBzZWFzb24gPSBTRUFTT05TW3N0YXRlLnNlYXNvbkluZGV4XTtcblxuICAgIC8vIFVwZGF0ZSBhdG1vc3BoZXJlIHRpbnQgYmFzZWQgb24gc2Vhc29uICYgZmxhc2ggZHJvdWdodFxuICAgIGlmIChzdGF0ZS5mbGFzaERyb3VnaHRBY3RpdmUpIHtcbiAgICAgIHRoaXMuYXRtb3NwaGVyZU92ZXJsYXkuc2V0RmlsbFN0eWxlKDB4ZDk0ZjI2LCAwLjIpO1xuICAgIH0gZWxzZSBpZiAoc2Vhc29uLndlYXRoZXIgPT09ICdtb25zb29uJykge1xuICAgICAgdGhpcy5hdG1vc3BoZXJlT3ZlcmxheS5zZXRGaWxsU3R5bGUoMHgxZjRiNmUsIDAuMTQpO1xuICAgIH0gZWxzZSBpZiAoc2Vhc29uLndlYXRoZXIgPT09ICd0cmFuc2l0aW9uJykge1xuICAgICAgdGhpcy5hdG1vc3BoZXJlT3ZlcmxheS5zZXRGaWxsU3R5bGUoMHhmNWM4NmIsIDAuMDQpO1xuICAgIH0gZWxzZSBpZiAoc2Vhc29uLndlYXRoZXIgPT09ICdkcnlfc3BlbGwnKSB7XG4gICAgICB0aGlzLmF0bW9zcGhlcmVPdmVybGF5LnNldEZpbGxTdHlsZSgweGU4OWIzYywgMC4xKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5hdG1vc3BoZXJlT3ZlcmxheS5zZXRGaWxsU3R5bGUoMHhkNjVlMjQsIDAuMTYpO1xuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBFbWVyZ2VuY3kgVGFuayBnYXVnZVxuICAgIGNvbnN0IHRhbmtSYXRpbyA9IE1hdGgubWF4KDAsIHN0YXRlLmVtZXJnZW5jeVRhbmtNMyAvIHN0YXRlLmVtZXJnZW5jeVRhbmtNYXhNMyk7XG4gICAgdGhpcy50YW5rR2F1Z2VHZnguY2xlYXIoKTtcbiAgICB0aGlzLnRhbmtHYXVnZUdmeC5maWxsU3R5bGUoMHgxMDIwMjYsIDAuODUpO1xuICAgIHRoaXMudGFua0dhdWdlR2Z4LmZpbGxSb3VuZGVkUmVjdCgzOCwgLTQ2LCAxMiwgNjgsIDQpO1xuICAgIGNvbnN0IGZpbGxIID0gTWF0aC5yb3VuZCg2MiAqIHRhbmtSYXRpbyk7XG4gICAgY29uc3QgdGFua0NvbG9yID0gdGFua1JhdGlvID4gMC4zNSA/IDB4NGFkNmI4IDogdGFua1JhdGlvID4gMC4xNSA/IDB4ZjU5ZTQyIDogMHhmMjVmNWM7XG4gICAgdGhpcy50YW5rR2F1Z2VHZnguZmlsbFN0eWxlKHRhbmtDb2xvciwgMC45NSk7XG4gICAgdGhpcy50YW5rR2F1Z2VHZnguZmlsbFJvdW5kZWRSZWN0KDQwLCAtNDMgKyAoNjIgLSBmaWxsSCksIDgsIGZpbGxILCAzKTtcbiAgICB0aGlzLnRhbmtMYWJlbC5zZXRUZXh0KGBCQUNLVVAgVEFOS1xcbiR7TWF0aC5yb3VuZChzdGF0ZS5lbWVyZ2VuY3lUYW5rTTMpfSBtXHUwMEIzYCk7XG5cbiAgICAvLyBVcGRhdGUgZWFjaCB0ZXJyYWNlXG4gICAgZm9yIChjb25zdCB2aXMgb2YgdGhpcy50ZXJyYWNlVmlzdWFscykge1xuICAgICAgY29uc3QgdCA9IHN0YXRlLnRlcnJhY2VzLmZpbmQoKHgpID0+IHguaWQgPT09IHZpcy5pZCk7XG4gICAgICBpZiAoIXQpIGNvbnRpbnVlO1xuICAgICAgdGhpcy5yZW5kZXJUZXJyYWNlKHZpcywgdCwgc3RhdGUpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyVGVycmFjZSh2aXM6IFRlcnJhY2VWaXN1YWwsIHQ6IFRlcnJhY2VTdGF0ZSwgc3RhdGU6IEdhbWVTdGF0ZSk6IHZvaWQge1xuICAgIGNvbnN0IGNyb3AgPSBDUk9QX0NPTkZJR1NbdC5jcm9wXTtcbiAgICBjb25zdCBpc1NlbGVjdGVkID0gc3RhdGUuc2NyZWVuID09PSAncGxheWluZycgJiYgc3RhdGUuc2VsZWN0ZWRUZXJyYWNlSWQgPT09IHQuaWQ7XG4gICAgY29uc3QgaXNXaWx0ZWRWaXN1YWwgPSB0LndpbHRlZFRoaXNTZWFzb24gfHwgdC5tb2lzdHVyZSA8IGNyb3Aud2lsdFRocmVzaG9sZDtcblxuICAgIGNvbnN0IHRhcmdldEtleSA9IGlzV2lsdGVkVmlzdWFsID8gJ2Nyb3BzX3dpbHRlZCcgOiBjcm9wLnNwcml0ZUtleTtcbiAgICBpZiAodmlzLmNyb3BTcHJpdGUudGV4dHVyZS5rZXkgIT09IHRhcmdldEtleSkge1xuICAgICAgdmlzLmNyb3BTcHJpdGUuc2V0VGV4dHVyZSh0YXJnZXRLZXkpO1xuICAgIH1cblxuICAgIC8vIFN1YnRsZSB0aW50IGlmIHBlcm1hbmVudGx5IGRhbWFnZWQgaW4gYW4gZWFybGllciBzZWFzb25cbiAgICBpZiAoIWlzV2lsdGVkVmlzdWFsICYmIHQud2lsdFBlbmFsdHkgPiAwKSB7XG4gICAgICB2aXMuY3JvcFNwcml0ZS5zZXRUaW50KDB4ZThjZmEwKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdmlzLmNyb3BTcHJpdGUuY2xlYXJUaW50KCk7XG4gICAgfVxuXG4gICAgY29uc3QgcyA9IHZpcy5iYXNlU2NhbGU7XG4gICAgY29uc3QgcnggPSAxNTggKiBzO1xuICAgIGNvbnN0IHJ5ID0gNzkgKiBzO1xuICAgIGNvbnN0IHlPZmYgPSAxNCAqIHM7XG5cbiAgICAvLyAxLiBUZXJyYWNlZCBlYXJ0aGVuIGJhc2Ugc2hhZG93ICYgc2VsZWN0aW9uIGRpYW1vbmRcbiAgICB2aXMuc2hhZG93R2Z4LmNsZWFyKCk7XG4gICAgLy8gU29mdCBlYXJ0aGVuIHRlcnJhY2UgYmVybSBzaGFkb3dcbiAgICB2aXMuc2hhZG93R2Z4LmZpbGxTdHlsZSgweDJlMjExMiwgMC4zNik7XG4gICAgdmlzLnNoYWRvd0dmeC5iZWdpblBhdGgoKTtcbiAgICB2aXMuc2hhZG93R2Z4Lm1vdmVUbygwLCB5T2ZmIC0gcnkgKyAxMik7XG4gICAgdmlzLnNoYWRvd0dmeC5saW5lVG8ocnggKyA2LCB5T2ZmICsgMTIpO1xuICAgIHZpcy5zaGFkb3dHZngubGluZVRvKDAsIHlPZmYgKyByeSArIDE2KTtcbiAgICB2aXMuc2hhZG93R2Z4LmxpbmVUbygtcnggLSA2LCB5T2ZmICsgMTIpO1xuICAgIHZpcy5zaGFkb3dHZnguY2xvc2VQYXRoKCk7XG4gICAgdmlzLnNoYWRvd0dmeC5maWxsUGF0aCgpO1xuXG4gICAgLy8gU2VsZWN0aW9uIG9yIGhvdmVyIGhpZ2hsaWdodCByaW5nIGFyb3VuZCBkaWFtb25kXG4gICAgaWYgKGlzU2VsZWN0ZWQgfHwgdmlzLmhvdmVyZWQpIHtcbiAgICAgIGNvbnN0IHB1bHNlID0gMC43MiArIE1hdGguc2luKHRoaXMucHVsc2VUaW1lICogNSkgKiAwLjI4O1xuICAgICAgdmlzLnNoYWRvd0dmeC5saW5lU3R5bGUoaXNTZWxlY3RlZCA/IDQgOiAyLjUsIGlzU2VsZWN0ZWQgPyAweDRhZDZiOCA6IDB4ZjBiZTU5LCBpc1NlbGVjdGVkID8gcHVsc2UgOiAwLjc1KTtcbiAgICAgIHZpcy5zaGFkb3dHZnguYmVnaW5QYXRoKCk7XG4gICAgICB2aXMuc2hhZG93R2Z4Lm1vdmVUbygwLCB5T2ZmIC0gcnkgLSA0KTtcbiAgICAgIHZpcy5zaGFkb3dHZngubGluZVRvKHJ4ICsgNiwgeU9mZik7XG4gICAgICB2aXMuc2hhZG93R2Z4LmxpbmVUbygwLCB5T2ZmICsgcnkgKyA1KTtcbiAgICAgIHZpcy5zaGFkb3dHZngubGluZVRvKC1yeCAtIDYsIHlPZmYpO1xuICAgICAgdmlzLnNoYWRvd0dmeC5jbG9zZVBhdGgoKTtcbiAgICAgIHZpcy5zaGFkb3dHZnguc3Ryb2tlUGF0aCgpO1xuICAgIH1cblxuICAgIC8vIDIuIERyaXAgaXJyaWdhdGlvbiBsaW5lcyAmIGFjdGl2ZSB3YXRlciBkcm9wbGV0cyBkdXJpbmcgc2ltdWxhdGlvblxuICAgIHZpcy5kcmlwR2Z4LmNsZWFyKCk7XG4gICAgaWYgKHQuaGFzRHJpcCkge1xuICAgICAgdmlzLmRyaXBHZngubGluZVN0eWxlKDIsIDB4M2VjNmU4LCAwLjcyKTtcbiAgICAgIGZvciAobGV0IGkgPSAtMTsgaSA8PSAxOyBpKyspIHtcbiAgICAgICAgY29uc3Qgb2Zmc2V0ID0gaSAqIDI2ICogcztcbiAgICAgICAgdmlzLmRyaXBHZngubGluZUJldHdlZW4oLXJ4ICogMC40NSArIG9mZnNldCAqIDAuNCwgeU9mZiArIG9mZnNldCAqIDAuNDUsIHJ4ICogMC40NSArIG9mZnNldCAqIDAuNCwgeU9mZiAtIG9mZnNldCAqIDAuMTUpO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoc3RhdGUucGhhc2UgPT09ICdzaW11bGF0aW5nJyAmJiB0LmlycmlnYXRpb25SYXRlTTNQZXJIYSA+IDAgJiYgc3RhdGUuY2FuYWxXYXRlck0zID4gMCkge1xuICAgICAgY29uc3QgZHJvcFBoYXNlID0gKHRoaXMucHVsc2VUaW1lICogMy41ICsgdC5pZCkgJSAxO1xuICAgICAgdmlzLmRyaXBHZnguZmlsbFN0eWxlKDB4NmJkNGZmLCAwLjg1ICogKDEgLSBkcm9wUGhhc2UpKTtcbiAgICAgIGZvciAobGV0IGQgPSAwOyBkIDwgNDsgZCsrKSB7XG4gICAgICAgIGNvbnN0IGFuZ2xlID0gKGQgLyA0KSAqIE1hdGguUEkgKiAyICsgdGhpcy5wdWxzZVRpbWU7XG4gICAgICAgIGNvbnN0IGR4ID0gTWF0aC5jb3MoYW5nbGUpICogNDggKiBzO1xuICAgICAgICBjb25zdCBkeSA9IE1hdGguc2luKGFuZ2xlKSAqIDIyICogcyAtIGRyb3BQaGFzZSAqIDE4O1xuICAgICAgICB2aXMuZHJpcEdmeC5maWxsQ2lyY2xlKGR4LCB5T2ZmICsgZHksIDMuMik7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gMy4gSW9UIFNlbnNvciBNb2lzdHVyZSBSaW5nIChjb2xvci1jb2RlZClcbiAgICBsZXQgcmluZ0NvbG9yID0gMHg0YWQ2Yjg7IC8vIE9wdGltYWxcbiAgICBsZXQgdXJnZW50UHVsc2UgPSBmYWxzZTtcbiAgICBpZiAodC5tb2lzdHVyZSA8IGNyb3Aud2lsdFRocmVzaG9sZCkge1xuICAgICAgcmluZ0NvbG9yID0gMHhmMjVmNWM7IC8vIFdpbHQgZGFuZ2VyIVxuICAgICAgdXJnZW50UHVsc2UgPSB0cnVlO1xuICAgIH0gZWxzZSBpZiAodC5tb2lzdHVyZSA8IGNyb3AubW9pc3R1cmVNaW4pIHtcbiAgICAgIHJpbmdDb2xvciA9IDB4ZjU5ZTQyOyAvLyBEcnlpbmdcbiAgICB9IGVsc2UgaWYgKHQubW9pc3R1cmUgPiBjcm9wLm1vaXN0dXJlTWF4KSB7XG4gICAgICByaW5nQ29sb3IgPSAweDU4YjhmNTsgLy8gT3Zlci13YXRlcmVkIC8gcnVub2ZmIHJpc2tcbiAgICB9XG5cbiAgICBjb25zdCBzeCA9IHZpcy5zZW5zb3JTcHJpdGUueDtcbiAgICBjb25zdCBzeSA9IHZpcy5zZW5zb3JTcHJpdGUueSAtIDY7XG4gICAgdmlzLnJpbmdHZnguY2xlYXIoKTtcblxuICAgIC8vIEJhc2UgaXNvbWV0cmljIHRlbGVtZXRyeSBlbGxpcHNlIGFyb3VuZCBzZW5zb3IgcG9sZVxuICAgIHZpcy5yaW5nR2Z4LmxpbmVTdHlsZSgzLCByaW5nQ29sb3IsIDAuOTIpO1xuICAgIHZpcy5yaW5nR2Z4LnN0cm9rZUVsbGlwc2Uoc3gsIHN5ICsgMTIsIDM0LCAxNyk7XG5cbiAgICAvLyBFeHBhbmRpbmcgcmFkYXIgcHVsc2Ugd2F2ZVxuICAgIGNvbnN0IHdhdmUgPSAodGhpcy5wdWxzZVRpbWUgKiAodXJnZW50UHVsc2UgPyAxLjkgOiAwLjg1KSArIHQuaWQgKiAwLjIxKSAlIDE7XG4gICAgdmlzLnJpbmdHZngubGluZVN0eWxlKDIsIHJpbmdDb2xvciwgKDEgLSB3YXZlKSAqICh1cmdlbnRQdWxzZSA/IDAuOTUgOiAwLjU1KSk7XG4gICAgdmlzLnJpbmdHZnguc3Ryb2tlRWxsaXBzZShzeCwgc3kgKyAxMiwgMzQgKyB3YXZlICogMzQsIDE3ICsgd2F2ZSAqIDE3KTtcblxuICAgIC8vIDQuIERpZWdldGljIEZsb2F0aW5nIFRlbGVtZXRyeSBCYWRnZVxuICAgIGNvbnN0IGRyaXBUYWcgPSB0Lmhhc0RyaXAgPyAnIFx1MDBCNyBEUklQJyA6ICcnO1xuICAgIGNvbnN0IHdpbHRUYWcgPSB0LndpbHRQZW5hbHR5ID4gMCA/ICcgXHUyNkEwJyA6ICcnO1xuICAgIGNvbnN0IGxhYmVsU3RyID0gYCR7dC5hcmVhSGEudG9GaXhlZCgxKX1oYSBcdTAwQjcgJHtNYXRoLnJvdW5kKHQubW9pc3R1cmUpfSUke2RyaXBUYWd9JHt3aWx0VGFnfWA7XG4gICAgdmlzLmJhZGdlVGV4dC5zZXRUZXh0KGxhYmVsU3RyKTtcbiAgICBjb25zdCBidyA9IE1hdGgubWF4KDkyLCB2aXMuYmFkZ2VUZXh0LndpZHRoICsgMTQpO1xuICAgIGNvbnN0IGJoID0gMjI7XG4gICAgY29uc3QgYnkgPSBzICogODY7XG4gICAgdmlzLmJhZGdlVGV4dC5zZXRQb3NpdGlvbigwLCBieSk7XG5cbiAgICB2aXMuYmFkZ2VCZy5jbGVhcigpO1xuICAgIHZpcy5iYWRnZUJnLmZpbGxTdHlsZShpc1NlbGVjdGVkID8gMHgxNjJiMjIgOiAweDEzMWUxOCwgaXNTZWxlY3RlZCA/IDAuOTQgOiAwLjgyKTtcbiAgICB2aXMuYmFkZ2VCZy5maWxsUm91bmRlZFJlY3QoLWJ3ICogMC41LCBieSAtIGJoICogMC41LCBidywgYmgsIDcpO1xuICAgIHZpcy5iYWRnZUJnLmxpbmVTdHlsZSgxLjUsIGlzU2VsZWN0ZWQgPyAweDRhZDZiOCA6IHJpbmdDb2xvciwgMC45KTtcbiAgICB2aXMuYmFkZ2VCZy5zdHJva2VSb3VuZGVkUmVjdCgtYncgKiAwLjUsIGJ5IC0gYmggKiAwLjUsIGJ3LCBiaCwgNyk7XG4gIH1cblxuICB1cGRhdGUoX3RpbWU6IG51bWJlciwgZGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oMC4xLCBkZWx0YSAvIDEwMDApO1xuICAgIHRoaXMucHVsc2VUaW1lICs9IGR0O1xuXG4gICAgLy8gQWR2YW5jZSBnYW1lcGxheSBzaW11bGF0aW9uIHdoZW4gcnVubmluZ1xuICAgIHRoaXMuY2Iub25TdGVwKGR0KTtcblxuICAgIC8vIFJlZnJlc2ggdGVycmFjZSB0ZWxlbWV0cnkgcmluZ3MgJiBzcHJpdGVzIHNtb290aGx5XG4gICAgdGhpcy5yZWZyZXNoVmlzdWFscygpO1xuXG4gICAgLy8gUmVuZGVyIHdlYXRoZXIgcGFydGljbGVzXG4gICAgdGhpcy51cGRhdGVXZWF0aGVyUGFydGljbGVzKGR0KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlV2VhdGhlclBhcnRpY2xlcyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgc3RhdGUgPSB0aGlzLmNiLmdldFN0YXRlKCk7XG4gICAgY29uc3Qgc2Vhc29uID0gU0VBU09OU1tzdGF0ZS5zZWFzb25JbmRleF07XG4gICAgY29uc3QgdyA9IHRoaXMuc2NhbGUud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuc2NhbGUuaGVpZ2h0O1xuXG4gICAgdGhpcy53ZWF0aGVyR2Z4LmNsZWFyKCk7XG5cbiAgICBpZiAoc2Vhc29uLndlYXRoZXIgPT09ICdtb25zb29uJykge1xuICAgICAgLy8gRGlhZ29uYWwgbW9uc29vbiByYWluIHN0cmVha3NcbiAgICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLndlYXRoZXJQYXJ0aWNsZXMpIHtcbiAgICAgICAgcC54ICs9IHAudnggKiBkdCAqIDIuMjtcbiAgICAgICAgcC55ICs9IHAudnkgKiBkdCAqIDIuMjtcbiAgICAgICAgaWYgKHAueSA+IGggKyAyMCB8fCBwLnggPCAtMjApIHtcbiAgICAgICAgICBwLnggPSBNYXRoLnJhbmRvbSgpICogKHcgKyAxODApO1xuICAgICAgICAgIHAueSA9IC0yMCAtIE1hdGgucmFuZG9tKCkgKiA2MDtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLndlYXRoZXJHZngubGluZVN0eWxlKDEuNCwgMHhiZmU5ZmYsIHAuYWxwaGEpO1xuICAgICAgICB0aGlzLndlYXRoZXJHZngubGluZUJldHdlZW4ocC54LCBwLnksIHAueCAtIHAubGVuICogMC4zNSwgcC55ICsgcC5sZW4pO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAoc2Vhc29uLndlYXRoZXIgPT09ICdzZXZlcmVfZHJvdWdodCcgfHwgc3RhdGUuZmxhc2hEcm91Z2h0QWN0aXZlKSB7XG4gICAgICAvLyBXYXJtIHNoaW1tZXJpbmcgaGVhdCBkdXN0IG1vdGVzIGRyaWZ0aW5nIHVwd2FyZFxuICAgICAgZm9yIChjb25zdCBwIG9mIHRoaXMud2VhdGhlclBhcnRpY2xlcykge1xuICAgICAgICBwLnggKz0gTWF0aC5zaW4odGhpcy5wdWxzZVRpbWUgKiAyICsgcC5zaXplKSAqIDE0ICogZHQ7XG4gICAgICAgIHAueSAtPSAyOCAqIGR0O1xuICAgICAgICBpZiAocC55IDwgLTE1KSB7XG4gICAgICAgICAgcC54ID0gTWF0aC5yYW5kb20oKSAqIHc7XG4gICAgICAgICAgcC55ID0gaCArIDE1O1xuICAgICAgICB9XG4gICAgICAgIHRoaXMud2VhdGhlckdmeC5maWxsU3R5bGUoMHhmZmMwNjksIHAuYWxwaGEgKiAwLjc1KTtcbiAgICAgICAgdGhpcy53ZWF0aGVyR2Z4LmZpbGxDaXJjbGUocC54LCBwLnksIHAuc2l6ZSk7XG4gICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIEdlbnRsZSBnb2xkZW4gc3VubGlnaHQgcG9sbGVuIG1vdGVzXG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDIwOyBpKyspIHtcbiAgICAgICAgY29uc3QgcCA9IHRoaXMud2VhdGhlclBhcnRpY2xlc1tpXTtcbiAgICAgICAgcC54ICs9IDEyICogZHQ7XG4gICAgICAgIHAueSArPSBNYXRoLnNpbih0aGlzLnB1bHNlVGltZSArIGkpICogOCAqIGR0O1xuICAgICAgICBpZiAocC54ID4gdyArIDEwKSBwLnggPSAtMTA7XG4gICAgICAgIHRoaXMud2VhdGhlckdmeC5maWxsU3R5bGUoMHhmZmYzYjgsIHAuYWxwaGEgKiAwLjU1KTtcbiAgICAgICAgdGhpcy53ZWF0aGVyR2Z4LmZpbGxDaXJjbGUocC54LCBwLnksIHAuc2l6ZSAqIDAuODUpO1xuICAgICAgfVxuICAgIH1cbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgQ3JvcENvbmZpZywgQ3JvcFR5cGUsIFNlYXNvbkNvbmZpZywgVGVycmFjZVN0YXRlIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBUT1RBTF9TRUFTT05TID0gNDtcbmV4cG9ydCBjb25zdCBEQVlTX1BFUl9TRUFTT04gPSAzMDtcbmV4cG9ydCBjb25zdCBTRUFTT05fUkVBTF9TRUNPTkRTID0gMTI7IC8vIDEyIHNlY29uZHMgcGVyIDMwLWRheSBzZWFzb24gYXQgMXggc3BlZWRcbmV4cG9ydCBjb25zdCBFTUVSR0VOQ1lfUFVNUF9DSFVOS19NMyA9IDEwMDtcbmV4cG9ydCBjb25zdCBFTUVSR0VOQ1lfVEFOS19TVEFSVF9NMyA9IDYwMDtcbmV4cG9ydCBjb25zdCBXSUxUX1RIUkVTSE9MRF9ERUZBVUxUID0gMjI7XG5leHBvcnQgY29uc3QgUEVSTUFORU5UX1dJTFRfUEVOQUxUWSA9IDAuMjU7XG5leHBvcnQgY29uc3QgTUFYX1dJTFRfUEVOQUxUWSA9IDAuNTtcblxuZXhwb3J0IGNvbnN0IENST1BfQ09ORklHUzogUmVjb3JkPENyb3BUeXBlLCBDcm9wQ29uZmlnPiA9IHtcbiAgcmljZToge1xuICAgIGlkOiAncmljZScsXG4gICAgbmFtZTogJ0phc21pbmUgUmljZScsXG4gICAgc2hvcnROYW1lOiAnUmljZScsXG4gICAgc3ByaXRlS2V5OiAnY3JvcHNfcmljZScsXG4gICAgbW9pc3R1cmVNaW46IDYyLFxuICAgIG1vaXN0dXJlTWF4OiA4NixcbiAgICB3aWx0VGhyZXNob2xkOiAyNCxcbiAgICBuaXRyb2dlbkRlbHRhOiAtMjgsXG4gICAgYmFzZVlpZWxkUGVySGE6IDcuNCxcbiAgICBldmFwRmFjdG9yOiAxLjE4LFxuICAgIGNvbG9ySGV4OiAnIzdhZDk1NycsXG4gIH0sXG4gIHZlZ2V0YWJsZXM6IHtcbiAgICBpZDogJ3ZlZ2V0YWJsZXMnLFxuICAgIG5hbWU6ICdNYXJrZXQgVmVnZ2llcycsXG4gICAgc2hvcnROYW1lOiAnVmVnZ2llcycsXG4gICAgc3ByaXRlS2V5OiAnY3JvcHNfdmVnJyxcbiAgICBtb2lzdHVyZU1pbjogNDgsXG4gICAgbW9pc3R1cmVNYXg6IDcyLFxuICAgIHdpbHRUaHJlc2hvbGQ6IDIyLFxuICAgIG5pdHJvZ2VuRGVsdGE6IC0xOCxcbiAgICBiYXNlWWllbGRQZXJIYTogOC42LFxuICAgIGV2YXBGYWN0b3I6IDEuMCxcbiAgICBjb2xvckhleDogJyNmMGJlNTknLFxuICB9LFxuICBsZWd1bWVzOiB7XG4gICAgaWQ6ICdsZWd1bWVzJyxcbiAgICBuYW1lOiAnTXVuZyBMZWd1bWVzJyxcbiAgICBzaG9ydE5hbWU6ICdMZWd1bWVzJyxcbiAgICBzcHJpdGVLZXk6ICdjcm9wc19sZWd1bWVzJyxcbiAgICBtb2lzdHVyZU1pbjogMzQsXG4gICAgbW9pc3R1cmVNYXg6IDU4LFxuICAgIHdpbHRUaHJlc2hvbGQ6IDE4LFxuICAgIG5pdHJvZ2VuRGVsdGE6IDMyLFxuICAgIGJhc2VZaWVsZFBlckhhOiAzLjQsXG4gICAgZXZhcEZhY3RvcjogMC43MixcbiAgICBjb2xvckhleDogJyM0YWQ2YjgnLFxuICB9LFxufTtcblxuZXhwb3J0IGNvbnN0IFNFQVNPTlM6IFNlYXNvbkNvbmZpZ1tdID0gW1xuICB7XG4gICAgaW5kZXg6IDAsXG4gICAgbmFtZTogJ01vbnNvb24gUmFpbnMnLFxuICAgIHdlYXRoZXI6ICdtb25zb29uJyxcbiAgICBpY29uOiAnXHVEODNDXHVERjI3XHVGRTBGJyxcbiAgICBjYW5hbEFsbG9jYXRpb25NMzogOTAwLFxuICAgIHJhaW5Nb2lzdHVyZVBlclNlYXNvbjogNTIsXG4gICAgZXZhcE1vaXN0dXJlUGVyU2Vhc29uOiAyOCxcbiAgICBmb3JlY2FzdFRleHQ6ICdIZWF2eSBtb25zb29uIHNob3dlcnMgKCs1MiUgbW9pc3R1cmUpLiBLZWVwIG1cdTAwQjMvaGEgbW9kZXN0IHNvIGV4Y2VzcyB3YXRlciBkb2VzIG5vdCB3YXNoIGZlcnRpbGl6ZXIgaW50byB0aGUgcml2ZXIhJyxcbiAgfSxcbiAge1xuICAgIGluZGV4OiAxLFxuICAgIG5hbWU6ICdQb3N0LU1vbnNvb24nLFxuICAgIHdlYXRoZXI6ICd0cmFuc2l0aW9uJyxcbiAgICBpY29uOiAnXHUyNkM1JyxcbiAgICBjYW5hbEFsbG9jYXRpb25NMzogNjQwLFxuICAgIHJhaW5Nb2lzdHVyZVBlclNlYXNvbjogMjIsXG4gICAgZXZhcE1vaXN0dXJlUGVyU2Vhc29uOiAzNixcbiAgICBmb3JlY2FzdFRleHQ6ICdXYXJtIHN1bmxpdCB0cmFuc2l0aW9uICgrMjIlIHJhaW4pLiBSb3RhdGUgTXVuZyBMZWd1bWVzIG9udG8gZGVwbGV0ZWQgcGxvdHMgdG8gcmVidWlsZCBzb2lsIG5pdHJvZ2VuIG5hdHVyYWxseS4nLFxuICB9LFxuICB7XG4gICAgaW5kZXg6IDIsXG4gICAgbmFtZTogJ0RyeSBTcGVsbCcsXG4gICAgd2VhdGhlcjogJ2RyeV9zcGVsbCcsXG4gICAgaWNvbjogJ1x1MjYwMFx1RkUwRicsXG4gICAgY2FuYWxBbGxvY2F0aW9uTTM6IDQzMCxcbiAgICByYWluTW9pc3R1cmVQZXJTZWFzb246IDYsXG4gICAgZXZhcE1vaXN0dXJlUGVyU2Vhc29uOiA0OCxcbiAgICBmb3JlY2FzdFRleHQ6ICdEcnkgd2luZHMgYWhlYWQgKCs2JSByYWluKS4gSW5zdGFsbCBEcmlwIElycmlnYXRpb24gb24gbGFyZ2UgdGVycmFjZXMgKDIuMFx1MjAxMzIuNSBoYSkgdG8gbXVsdGlwbHkgd2F0ZXIgc2F2aW5ncyEnLFxuICAgIGZsYXNoRHJvdWdodERheTogMTgsXG4gICAgZmxhc2hEcm91Z2h0SW50ZW5zaXR5OiAxLjM1LFxuICB9LFxuICB7XG4gICAgaW5kZXg6IDMsXG4gICAgbmFtZTogJ1NldmVyZSBEcm91Z2h0JyxcbiAgICB3ZWF0aGVyOiAnc2V2ZXJlX2Ryb3VnaHQnLFxuICAgIGljb246ICdcdUQ4M0RcdUREMjUnLFxuICAgIGNhbmFsQWxsb2NhdGlvbk0zOiAyNzAsXG4gICAgcmFpbk1vaXN0dXJlUGVyU2Vhc29uOiAwLFxuICAgIGV2YXBNb2lzdHVyZVBlclNlYXNvbjogNTYsXG4gICAgZm9yZWNhc3RUZXh0OiAnQUxFUlQ6IFNldmVyZSBkcm91Z2h0IGZvcmVjYXN0ICgwJSByYWluKS4gV2F0Y2ggbGl2ZSBJb1Qgc2Vuc29yc1x1MjAxNHRhcCBFbWVyZ2VuY3kgVGFuayBpZiBtb2lzdHVyZSBuZWFycyAyMiUgdG8gYXZvaWQgcGVybWFuZW50IHdpbHQhJyxcbiAgICBmbGFzaERyb3VnaHREYXk6IDExLFxuICAgIGZsYXNoRHJvdWdodEludGVuc2l0eTogMS42NSxcbiAgfSxcbl07XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVJbml0aWFsVGVycmFjZXMoKTogVGVycmFjZVN0YXRlW10ge1xuICByZXR1cm4gW1xuICAgIHtcbiAgICAgIGlkOiAwLFxuICAgICAgbmFtZTogJ1VwcGVyIFJpZGdlJyxcbiAgICAgIGFyZWFIYTogMS4wLFxuICAgICAgZHJhaW5hZ2VGYWN0b3I6IDEuMTUsXG4gICAgICBjcm9wOiAnbGVndW1lcycsXG4gICAgICBtb2lzdHVyZTogNTIsXG4gICAgICBuaXRyb2dlbjogNjgsXG4gICAgICBpcnJpZ2F0aW9uUmF0ZU0zUGVySGE6IDIwLFxuICAgICAgZmVydGlsaXplcktnUGVySGE6IDAsXG4gICAgICBoYXNEcmlwOiBmYWxzZSxcbiAgICAgIHdpbHRQZW5hbHR5OiAwLFxuICAgICAgd2lsdGVkVGhpc1NlYXNvbjogZmFsc2UsXG4gICAgICBkcnlTdHJlc3NEYXlzOiAwLFxuICAgICAgbGFzdFNlYXNvbllpZWxkOiAwLFxuICAgICAgaXNvWDogLTEuMDQsXG4gICAgICBpc29ZOiAtMC44MixcbiAgICAgIGVsZXZhdGlvbjogMyxcbiAgICB9LFxuICAgIHtcbiAgICAgIGlkOiAxLFxuICAgICAgbmFtZTogJ1N1bmxpdCBTbG9wZScsXG4gICAgICBhcmVhSGE6IDEuNSxcbiAgICAgIGRyYWluYWdlRmFjdG9yOiAxLjA2LFxuICAgICAgY3JvcDogJ3ZlZ2V0YWJsZXMnLFxuICAgICAgbW9pc3R1cmU6IDU4LFxuICAgICAgbml0cm9nZW46IDY0LFxuICAgICAgaXJyaWdhdGlvblJhdGVNM1BlckhhOiAzMCxcbiAgICAgIGZlcnRpbGl6ZXJLZ1BlckhhOiAxMCxcbiAgICAgIGhhc0RyaXA6IHRydWUsXG4gICAgICB3aWx0UGVuYWx0eTogMCxcbiAgICAgIHdpbHRlZFRoaXNTZWFzb246IGZhbHNlLFxuICAgICAgZHJ5U3RyZXNzRGF5czogMCxcbiAgICAgIGxhc3RTZWFzb25ZaWVsZDogMCxcbiAgICAgIGlzb1g6IDAuNDQsXG4gICAgICBpc29ZOiAtMC43NCxcbiAgICAgIGVsZXZhdGlvbjogMixcbiAgICB9LFxuICAgIHtcbiAgICAgIGlkOiAyLFxuICAgICAgbmFtZTogJ0NlbnRyYWwgUGFkZHknLFxuICAgICAgYXJlYUhhOiAyLjUsXG4gICAgICBkcmFpbmFnZUZhY3RvcjogMC45NixcbiAgICAgIGNyb3A6ICdyaWNlJyxcbiAgICAgIG1vaXN0dXJlOiA2OCxcbiAgICAgIG5pdHJvZ2VuOiA3MixcbiAgICAgIGlycmlnYXRpb25SYXRlTTNQZXJIYTogMzUsXG4gICAgICBmZXJ0aWxpemVyS2dQZXJIYTogMTAsXG4gICAgICBoYXNEcmlwOiBmYWxzZSxcbiAgICAgIHdpbHRQZW5hbHR5OiAwLFxuICAgICAgd2lsdGVkVGhpc1NlYXNvbjogZmFsc2UsXG4gICAgICBkcnlTdHJlc3NEYXlzOiAwLFxuICAgICAgbGFzdFNlYXNvbllpZWxkOiAwLFxuICAgICAgaXNvWDogLTAuNTIsXG4gICAgICBpc29ZOiAwLjE0LFxuICAgICAgZWxldmF0aW9uOiAyLFxuICAgIH0sXG4gICAge1xuICAgICAgaWQ6IDMsXG4gICAgICBuYW1lOiAnRWFzdCBCZW5jaCcsXG4gICAgICBhcmVhSGE6IDIuMCxcbiAgICAgIGRyYWluYWdlRmFjdG9yOiAxLjAsXG4gICAgICBjcm9wOiAndmVnZXRhYmxlcycsXG4gICAgICBtb2lzdHVyZTogNjAsXG4gICAgICBuaXRyb2dlbjogNjYsXG4gICAgICBpcnJpZ2F0aW9uUmF0ZU0zUGVySGE6IDMwLFxuICAgICAgZmVydGlsaXplcktnUGVySGE6IDEwLFxuICAgICAgaGFzRHJpcDogdHJ1ZSxcbiAgICAgIHdpbHRQZW5hbHR5OiAwLFxuICAgICAgd2lsdGVkVGhpc1NlYXNvbjogZmFsc2UsXG4gICAgICBkcnlTdHJlc3NEYXlzOiAwLFxuICAgICAgbGFzdFNlYXNvbllpZWxkOiAwLFxuICAgICAgaXNvWDogMS4wLFxuICAgICAgaXNvWTogMC4xOCxcbiAgICAgIGVsZXZhdGlvbjogMSxcbiAgICB9LFxuICAgIHtcbiAgICAgIGlkOiA0LFxuICAgICAgbmFtZTogJ1ZhbGxleSBCYXNpbicsXG4gICAgICBhcmVhSGE6IDEuNSxcbiAgICAgIGRyYWluYWdlRmFjdG9yOiAwLjg2LFxuICAgICAgY3JvcDogJ3JpY2UnLFxuICAgICAgbW9pc3R1cmU6IDcyLFxuICAgICAgbml0cm9nZW46IDcwLFxuICAgICAgaXJyaWdhdGlvblJhdGVNM1BlckhhOiAyNSxcbiAgICAgIGZlcnRpbGl6ZXJLZ1BlckhhOiA1LFxuICAgICAgaGFzRHJpcDogZmFsc2UsXG4gICAgICB3aWx0UGVuYWx0eTogMCxcbiAgICAgIHdpbHRlZFRoaXNTZWFzb246IGZhbHNlLFxuICAgICAgZHJ5U3RyZXNzRGF5czogMCxcbiAgICAgIGxhc3RTZWFzb25ZaWVsZDogMCxcbiAgICAgIGlzb1g6IDAuMDgsXG4gICAgICBpc29ZOiAwLjk4LFxuICAgICAgZWxldmF0aW9uOiAwLFxuICAgIH0sXG4gIF07XG59XG4iLCAiaW1wb3J0IHtcbiAgQ1JPUF9DT05GSUdTLFxuICBEQVlTX1BFUl9TRUFTT04sXG4gIEVNRVJHRU5DWV9QVU1QX0NIVU5LX00zLFxuICBFTUVSR0VOQ1lfVEFOS19TVEFSVF9NMyxcbiAgTUFYX1dJTFRfUEVOQUxUWSxcbiAgUEVSTUFORU5UX1dJTFRfUEVOQUxUWSxcbiAgU0VBU09OUyxcbiAgU0VBU09OX1JFQUxfU0VDT05EUyxcbiAgVE9UQUxfU0VBU09OUyxcbiAgY3JlYXRlSW5pdGlhbFRlcnJhY2VzLFxufSBmcm9tICcuL2NvbmZpZyc7XG5pbXBvcnQgdHlwZSB7IENyb3BUeXBlLCBHYW1lU3RhdGUsIFNlYXNvblJlcG9ydCwgVGVycmFjZVN0YXRlIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2ltQ2FsbGJhY2tzIHtcbiAgb25GbGFzaERyb3VnaHQ/OiAoKSA9PiB2b2lkO1xuICBvblRlcnJhY2VXaWx0PzogKHRlcnJhY2U6IFRlcnJhY2VTdGF0ZSkgPT4gdm9pZDtcbiAgb25TZWFzb25Db21wbGV0ZT86IChyZXBvcnQ6IFNlYXNvblJlcG9ydCkgPT4gdm9pZDtcbiAgb25HYW1lT3Zlcj86ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVJbml0aWFsU3RhdGUoYmVzdFNjb3JlID0gMCwgYmVzdFlpZWxkID0gMCk6IEdhbWVTdGF0ZSB7XG4gIGNvbnN0IHRlcnJhY2VzID0gY3JlYXRlSW5pdGlhbFRlcnJhY2VzKCk7XG4gIGNvbnN0IHN0YXRlOiBHYW1lU3RhdGUgPSB7XG4gICAgc2NyZWVuOiAndGl0bGUnLFxuICAgIHBoYXNlOiAncGxhbm5pbmcnLFxuICAgIHNlYXNvbkluZGV4OiAwLFxuICAgIGRheTogMCxcbiAgICBzaW1TcGVlZDogMSxcbiAgICBmbGFzaERyb3VnaHRBY3RpdmU6IGZhbHNlLFxuICAgIGNhbmFsV2F0ZXJNMzogU0VBU09OU1swXS5jYW5hbEFsbG9jYXRpb25NMyxcbiAgICBlbWVyZ2VuY3lUYW5rTTM6IEVNRVJHRU5DWV9UQU5LX1NUQVJUX00zLFxuICAgIGVtZXJnZW5jeVRhbmtNYXhNMzogRU1FUkdFTkNZX1RBTktfU1RBUlRfTTMsXG4gICAgZ3JvdW5kd2F0ZXJEcmF3blRoaXNTZWFzb25NMzogMCxcbiAgICB0b3RhbEdyb3VuZHdhdGVyRHJhd25NMzogMCxcbiAgICBkcmlwS2l0c0F2YWlsYWJsZTogMixcbiAgICBzZWxlY3RlZFRlcnJhY2VJZDogMiwgLy8gU3RhcnQgZm9jdXNlZCBvbiBDZW50cmFsIFBhZGR5ICgyLjUgaGEpXG4gICAgdGVycmFjZXMsXG4gICAgdG90YWxZaWVsZFRvbm5lczogMCxcbiAgICB0b3RhbFdhdGVyVXNlZE0zOiAwLFxuICAgIHRvdGFsUnVub2ZmS2c6IDAsXG4gICAgc2Vhc29uUnVub2ZmS2c6IDAsXG4gICAgc2Vhc29uV2F0ZXJVc2VkTTM6IDAsXG4gICAgc3VzdGFpbmFiaWxpdHlTY29yZTogODYsXG4gICAgc2NvcmU6IDg2LFxuICAgIGxpdmVzOiB0ZXJyYWNlcy5sZW5ndGgsXG4gICAgcGxheWVyOiB7IHNlbGVjdGVkVGVycmFjZUlkOiAyLCBzZWFzb246IDEgfSxcbiAgICByZXBvcnRzOiBbXSxcbiAgICBsYXN0UmVwb3J0OiBudWxsLFxuICAgIGJlc3RTY29yZSxcbiAgICBiZXN0WWllbGQsXG4gICAgcGF1c2VkOiBmYWxzZSxcbiAgfTtcbiAgdXBkYXRlRGVyaXZlZFNjb3JlcyhzdGF0ZSk7XG4gIHJldHVybiBzdGF0ZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFNlbGVjdGVkVGVycmFjZShzdGF0ZTogR2FtZVN0YXRlKTogVGVycmFjZVN0YXRlIHtcbiAgcmV0dXJuIHN0YXRlLnRlcnJhY2VzLmZpbmQoKHQpID0+IHQuaWQgPT09IHN0YXRlLnNlbGVjdGVkVGVycmFjZUlkKSA/PyBzdGF0ZS50ZXJyYWNlc1swXTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFBsYW5uZWRXYXRlck0zKHRlcnJhY2U6IFRlcnJhY2VTdGF0ZSk6IG51bWJlciB7XG4gIHJldHVybiBNYXRoLnJvdW5kKHRlcnJhY2UuaXJyaWdhdGlvblJhdGVNM1BlckhhICogdGVycmFjZS5hcmVhSGEpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0VG90YWxQbGFubmVkV2F0ZXJNMyhzdGF0ZTogR2FtZVN0YXRlKTogbnVtYmVyIHtcbiAgcmV0dXJuIHN0YXRlLnRlcnJhY2VzLnJlZHVjZSgoc3VtLCB0KSA9PiBzdW0gKyBnZXRQbGFubmVkV2F0ZXJNMyh0KSwgMCk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzZWxlY3RUZXJyYWNlKHN0YXRlOiBHYW1lU3RhdGUsIGlkOiBudW1iZXIpOiB2b2lkIHtcbiAgY29uc3QgZm91bmQgPSBzdGF0ZS50ZXJyYWNlcy5maW5kKCh0KSA9PiB0LmlkID09PSBpZCk7XG4gIGlmICghZm91bmQpIHJldHVybjtcbiAgc3RhdGUuc2VsZWN0ZWRUZXJyYWNlSWQgPSBmb3VuZC5pZDtcbiAgc3RhdGUucGxheWVyID0geyBzZWxlY3RlZFRlcnJhY2VJZDogZm91bmQuaWQsIHNlYXNvbjogc3RhdGUuc2Vhc29uSW5kZXggKyAxIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzZXRDcm9wKHN0YXRlOiBHYW1lU3RhdGUsIHRlcnJhY2VJZDogbnVtYmVyLCBjcm9wOiBDcm9wVHlwZSk6IGJvb2xlYW4ge1xuICBpZiAoc3RhdGUucGhhc2UgIT09ICdwbGFubmluZycpIHJldHVybiBmYWxzZTtcbiAgY29uc3QgdCA9IHN0YXRlLnRlcnJhY2VzLmZpbmQoKHgpID0+IHguaWQgPT09IHRlcnJhY2VJZCk7XG4gIGlmICghdCkgcmV0dXJuIGZhbHNlO1xuICB0LmNyb3AgPSBjcm9wO1xuICBpZiAoY3JvcCA9PT0gJ2xlZ3VtZXMnICYmIHQuZmVydGlsaXplcktnUGVySGEgPiAwKSB7XG4gICAgdC5mZXJ0aWxpemVyS2dQZXJIYSA9IDA7XG4gIH1cbiAgcmV0dXJuIHRydWU7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzZXRJcnJpZ2F0aW9uUmF0ZShzdGF0ZTogR2FtZVN0YXRlLCB0ZXJyYWNlSWQ6IG51bWJlciwgcmF0ZU0zUGVySGE6IG51bWJlcik6IHZvaWQge1xuICBjb25zdCB0ID0gc3RhdGUudGVycmFjZXMuZmluZCgoeCkgPT4geC5pZCA9PT0gdGVycmFjZUlkKTtcbiAgaWYgKCF0KSByZXR1cm47XG4gIHQuaXJyaWdhdGlvblJhdGVNM1BlckhhID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMTIwLCBNYXRoLnJvdW5kKHJhdGVNM1BlckhhIC8gNSkgKiA1KSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzZXRGZXJ0aWxpemVyUmF0ZShzdGF0ZTogR2FtZVN0YXRlLCB0ZXJyYWNlSWQ6IG51bWJlciwga2dQZXJIYTogbnVtYmVyKTogYm9vbGVhbiB7XG4gIGlmIChzdGF0ZS5waGFzZSAhPT0gJ3BsYW5uaW5nJykgcmV0dXJuIGZhbHNlO1xuICBjb25zdCB0ID0gc3RhdGUudGVycmFjZXMuZmluZCgoeCkgPT4geC5pZCA9PT0gdGVycmFjZUlkKTtcbiAgaWYgKCF0KSByZXR1cm4gZmFsc2U7XG4gIHQuZmVydGlsaXplcktnUGVySGEgPSBNYXRoLm1heCgwLCBNYXRoLm1pbig0MCwgTWF0aC5yb3VuZChrZ1BlckhhIC8gNSkgKiA1KSk7XG4gIHJldHVybiB0cnVlO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gaW5zdGFsbERyaXAoc3RhdGU6IEdhbWVTdGF0ZSwgdGVycmFjZUlkOiBudW1iZXIpOiBib29sZWFuIHtcbiAgY29uc3QgdCA9IHN0YXRlLnRlcnJhY2VzLmZpbmQoKHgpID0+IHguaWQgPT09IHRlcnJhY2VJZCk7XG4gIGlmICghdCB8fCB0Lmhhc0RyaXAgfHwgc3RhdGUuZHJpcEtpdHNBdmFpbGFibGUgPD0gMCkgcmV0dXJuIGZhbHNlO1xuICB0Lmhhc0RyaXAgPSB0cnVlO1xuICBzdGF0ZS5kcmlwS2l0c0F2YWlsYWJsZSAtPSAxO1xuICByZXR1cm4gdHJ1ZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHRhcEVtZXJnZW5jeVRhbmsoc3RhdGU6IEdhbWVTdGF0ZSk6IGJvb2xlYW4ge1xuICBpZiAoc3RhdGUuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybiBmYWxzZTtcbiAgaWYgKHN0YXRlLmVtZXJnZW5jeVRhbmtNMyA8IEVNRVJHRU5DWV9QVU1QX0NIVU5LX00zKSByZXR1cm4gZmFsc2U7XG4gIHN0YXRlLmVtZXJnZW5jeVRhbmtNMyAtPSBFTUVSR0VOQ1lfUFVNUF9DSFVOS19NMztcbiAgc3RhdGUuY2FuYWxXYXRlck0zICs9IEVNRVJHRU5DWV9QVU1QX0NIVU5LX00zO1xuICBzdGF0ZS5ncm91bmR3YXRlckRyYXduVGhpc1NlYXNvbk0zICs9IEVNRVJHRU5DWV9QVU1QX0NIVU5LX00zO1xuICBzdGF0ZS50b3RhbEdyb3VuZHdhdGVyRHJhd25NMyArPSBFTUVSR0VOQ1lfUFVNUF9DSFVOS19NMztcbiAgdXBkYXRlRGVyaXZlZFNjb3JlcyhzdGF0ZSk7XG4gIHJldHVybiB0cnVlO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc3RhcnRTZWFzb25TaW11bGF0aW9uKHN0YXRlOiBHYW1lU3RhdGUpOiBib29sZWFuIHtcbiAgaWYgKHN0YXRlLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHN0YXRlLnBoYXNlICE9PSAncGxhbm5pbmcnKSByZXR1cm4gZmFsc2U7XG4gIHN0YXRlLnBoYXNlID0gJ3NpbXVsYXRpbmcnO1xuICBzdGF0ZS5kYXkgPSAwO1xuICBzdGF0ZS5mbGFzaERyb3VnaHRBY3RpdmUgPSBmYWxzZTtcbiAgc3RhdGUuc2Vhc29uUnVub2ZmS2cgPSAwO1xuICBzdGF0ZS5zZWFzb25XYXRlclVzZWRNMyA9IDA7XG4gIGZvciAoY29uc3QgdCBvZiBzdGF0ZS50ZXJyYWNlcykge1xuICAgIHQud2lsdGVkVGhpc1NlYXNvbiA9IGZhbHNlO1xuICAgIHQuZHJ5U3RyZXNzRGF5cyA9IDA7XG4gICAgLy8gQXBwbHkgcGxhbm5lZCBzeW50aGV0aWMgZmVydGlsaXplciBpbnRvIHRvcHNvaWwgYXQgc2Vhc29uIHN0YXJ0XG4gICAgdC5uaXRyb2dlbiA9IE1hdGgubWluKDEwMCwgdC5uaXRyb2dlbiArIHQuZmVydGlsaXplcktnUGVySGEgKiAwLjg1KTtcbiAgfVxuICByZXR1cm4gdHJ1ZTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHN0ZXBTaW11bGF0aW9uKFxuICBzdGF0ZTogR2FtZVN0YXRlLFxuICBkdFNlY29uZHM6IG51bWJlcixcbiAgY2FsbGJhY2tzOiBTaW1DYWxsYmFja3MgPSB7fVxuKTogdm9pZCB7XG4gIGlmIChzdGF0ZS5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCBzdGF0ZS5waGFzZSAhPT0gJ3NpbXVsYXRpbmcnIHx8IHN0YXRlLnBhdXNlZCkgcmV0dXJuO1xuXG4gIGNvbnN0IHNlYXNvbiA9IFNFQVNPTlNbc3RhdGUuc2Vhc29uSW5kZXhdO1xuICBjb25zdCBkYXlzUGVyU2VjID0gKERBWVNfUEVSX1NFQVNPTiAvIFNFQVNPTl9SRUFMX1NFQ09ORFMpICogc3RhdGUuc2ltU3BlZWQ7XG4gIGNvbnN0IHByZXZEYXkgPSBzdGF0ZS5kYXk7XG4gIGNvbnN0IGRlbHRhRGF5cyA9IE1hdGgubWluKERBWVNfUEVSX1NFQVNPTiAtIHN0YXRlLmRheSwgTWF0aC5tYXgoMCwgZHRTZWNvbmRzICogZGF5c1BlclNlYykpO1xuICBpZiAoZGVsdGFEYXlzIDw9IDApIHJldHVybjtcblxuICBzdGF0ZS5kYXkgKz0gZGVsdGFEYXlzO1xuICBjb25zdCBkYXlGcmFjdGlvbiA9IGRlbHRhRGF5cyAvIERBWVNfUEVSX1NFQVNPTjtcblxuICAvLyBUcmlnZ2VyIG1pZC1zZWFzb24gZmxhc2ggZHJvdWdodCBpZiBjb25maWd1cmVkXG4gIGlmIChcbiAgICBzZWFzb24uZmxhc2hEcm91Z2h0RGF5ICE9PSB1bmRlZmluZWQgJiZcbiAgICAhc3RhdGUuZmxhc2hEcm91Z2h0QWN0aXZlICYmXG4gICAgcHJldkRheSA8IHNlYXNvbi5mbGFzaERyb3VnaHREYXkgJiZcbiAgICBzdGF0ZS5kYXkgPj0gc2Vhc29uLmZsYXNoRHJvdWdodERheVxuICApIHtcbiAgICBzdGF0ZS5mbGFzaERyb3VnaHRBY3RpdmUgPSB0cnVlO1xuICAgIGNhbGxiYWNrcy5vbkZsYXNoRHJvdWdodD8uKCk7XG4gIH1cblxuICBjb25zdCBldmFwTXVsdCA9XG4gICAgc3RhdGUuZmxhc2hEcm91Z2h0QWN0aXZlICYmIHNlYXNvbi5mbGFzaERyb3VnaHRJbnRlbnNpdHlcbiAgICAgID8gc2Vhc29uLmZsYXNoRHJvdWdodEludGVuc2l0eVxuICAgICAgOiAxLjA7XG5cbiAgZm9yIChjb25zdCB0IG9mIHN0YXRlLnRlcnJhY2VzKSB7XG4gICAgY29uc3QgY3JvcCA9IENST1BfQ09ORklHU1t0LmNyb3BdO1xuXG4gICAgLy8gMS4gV2F0ZXIgZGVsaXZlcnkgZnJvbSBjYW5hbC9yZXNlcnZvaXIgKHNjYWxlZCBieSBoZWN0YXJlIGFyZWEpXG4gICAgY29uc3QgZGVzaXJlZE0zID0gdC5pcnJpZ2F0aW9uUmF0ZU0zUGVySGEgKiB0LmFyZWFIYSAqIGRheUZyYWN0aW9uO1xuICAgIGNvbnN0IGFjdHVhbE0zID0gTWF0aC5taW4oc3RhdGUuY2FuYWxXYXRlck0zLCBkZXNpcmVkTTMpO1xuICAgIHN0YXRlLmNhbmFsV2F0ZXJNMyA9IE1hdGgubWF4KDAsIHN0YXRlLmNhbmFsV2F0ZXJNMyAtIGFjdHVhbE0zKTtcbiAgICBzdGF0ZS5zZWFzb25XYXRlclVzZWRNMyArPSBhY3R1YWxNMztcbiAgICBzdGF0ZS50b3RhbFdhdGVyVXNlZE0zICs9IGFjdHVhbE0zO1xuXG4gICAgLy8gRWZmZWN0aXZlIGlycmlnYXRpb24gbW9pc3R1cmUgZ2FpbiBkZXBlbmRzIG9uIERyaXAgKDkyJSkgdnMgRnVycm93ICg2NSUpXG4gICAgY29uc3QgZWZmaWNpZW5jeSA9IHQuaGFzRHJpcCA/IDAuOTIgOiAwLjY1O1xuICAgIGNvbnN0IGFwcGxpZWRNM1BlckhhID0gdC5hcmVhSGEgPiAwID8gYWN0dWFsTTMgLyB0LmFyZWFIYSA6IDA7XG4gICAgLy8gMSBtMy9oYSBvZiBlZmZlY3RpdmUgd2F0ZXIgYWRkcyB+MC43OCUgc29pbCBtb2lzdHVyZVxuICAgIGNvbnN0IGlyck1vaXN0dXJlR2FpbiA9IGFwcGxpZWRNM1BlckhhICogZWZmaWNpZW5jeSAqIDAuNzg7XG4gICAgY29uc3Qgd2FzdGVkV2F0ZXJQZXJIYSA9IGFwcGxpZWRNM1BlckhhICogKDEgLSBlZmZpY2llbmN5KTtcblxuICAgIC8vIDIuIFJhaW4gJiBldmFwb3RyYW5zcGlyYXRpb25cbiAgICBjb25zdCByYWluR2FpbiA9IHNlYXNvbi5yYWluTW9pc3R1cmVQZXJTZWFzb24gKiBkYXlGcmFjdGlvbjtcbiAgICBjb25zdCBldmFwTG9zcyA9XG4gICAgICBzZWFzb24uZXZhcE1vaXN0dXJlUGVyU2Vhc29uICogY3JvcC5ldmFwRmFjdG9yICogdC5kcmFpbmFnZUZhY3RvciAqIGV2YXBNdWx0ICogZGF5RnJhY3Rpb247XG5cbiAgICBjb25zdCByYXdOZXh0TW9pc3R1cmUgPSB0Lm1vaXN0dXJlICsgaXJyTW9pc3R1cmVHYWluICsgcmFpbkdhaW4gLSBldmFwTG9zcztcblxuICAgIC8vIDMuIFJ1bm9mZiBjYWxjdWxhdGlvbiB3aGVuIG92ZXItd2F0ZXJlZCAoPjg0JSBtb2lzdHVyZSkgb3IgZnVycm93IHdhc3RlICsgc3ludGhldGljIGZlcnRpbGl6ZXJcbiAgICBjb25zdCBvdmVyZmxvd01vaXN0dXJlID0gTWF0aC5tYXgoMCwgcmF3TmV4dE1vaXN0dXJlIC0gODQpO1xuICAgIGNvbnN0IGRyaXBSdW5vZmZGYWN0b3IgPSB0Lmhhc0RyaXAgPyAwLjMgOiAxLjA7XG4gICAgY29uc3QgZmVydEZhY3RvciA9IDAuMjUgKyAodC5mZXJ0aWxpemVyS2dQZXJIYSAvIDQwKSAqIDEuMTU7XG4gICAgY29uc3Qgc3RlcFJ1bm9mZktnID1cbiAgICAgIChvdmVyZmxvd01vaXN0dXJlICogZGF5RnJhY3Rpb24gKiAyLjIgKyB3YXN0ZWRXYXRlclBlckhhICogMC4yNCkgKlxuICAgICAgdC5hcmVhSGEgKlxuICAgICAgZHJpcFJ1bm9mZkZhY3RvciAqXG4gICAgICBmZXJ0RmFjdG9yO1xuXG4gICAgaWYgKHN0ZXBSdW5vZmZLZyA+IDAuMDAxKSB7XG4gICAgICBzdGF0ZS5zZWFzb25SdW5vZmZLZyArPSBzdGVwUnVub2ZmS2c7XG4gICAgICBzdGF0ZS50b3RhbFJ1bm9mZktnICs9IHN0ZXBSdW5vZmZLZztcbiAgICAgIC8vIFJ1bm9mZiBhbHNvIGxlYWNoZXMgdG9wc29pbCBuaXRyb2dlblxuICAgICAgdC5uaXRyb2dlbiA9IE1hdGgubWF4KDEwLCB0Lm5pdHJvZ2VuIC0gc3RlcFJ1bm9mZktnICogMC4xNCk7XG4gICAgfVxuXG4gICAgdC5tb2lzdHVyZSA9IE1hdGgubWF4KDQsIE1hdGgubWluKDEwMCwgcmF3TmV4dE1vaXN0dXJlKSk7XG5cbiAgICAvLyA0LiBEcnkgc3RyZXNzICYgcGVybWFuZW50IHdpbHQgbG9zcyBjaGVja1xuICAgIGlmICh0Lm1vaXN0dXJlIDwgY3JvcC53aWx0VGhyZXNob2xkKSB7XG4gICAgICB0LmRyeVN0cmVzc0RheXMgKz0gZGVsdGFEYXlzO1xuICAgICAgaWYgKCF0LndpbHRlZFRoaXNTZWFzb24gJiYgdC5kcnlTdHJlc3NEYXlzID49IDMuMikge1xuICAgICAgICB0LndpbHRlZFRoaXNTZWFzb24gPSB0cnVlO1xuICAgICAgICB0LndpbHRQZW5hbHR5ID0gTWF0aC5taW4oTUFYX1dJTFRfUEVOQUxUWSwgdC53aWx0UGVuYWx0eSArIFBFUk1BTkVOVF9XSUxUX1BFTkFMVFkpO1xuICAgICAgICBjYWxsYmFja3Mub25UZXJyYWNlV2lsdD8uKHQpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICB0LmRyeVN0cmVzc0RheXMgPSBNYXRoLm1heCgwLCB0LmRyeVN0cmVzc0RheXMgLSBkZWx0YURheXMgKiAwLjYpO1xuICAgIH1cblxuICAgIC8vIDUuIEdyYWR1YWwgY3JvcCBuaXRyb2dlbiB1cHRha2Ugb3IgbGVndW1lIGZpeGF0aW9uIG92ZXIgdGhlIHNlYXNvblxuICAgIHQubml0cm9nZW4gPSBNYXRoLm1heCg4LCBNYXRoLm1pbigxMDAsIHQubml0cm9nZW4gKyBjcm9wLm5pdHJvZ2VuRGVsdGEgKiBkYXlGcmFjdGlvbikpO1xuICB9XG5cbiAgdXBkYXRlRGVyaXZlZFNjb3JlcyhzdGF0ZSk7XG5cbiAgaWYgKHN0YXRlLmRheSA+PSBEQVlTX1BFUl9TRUFTT04gLSAwLjAwMSkge1xuICAgIHN0YXRlLmRheSA9IERBWVNfUEVSX1NFQVNPTjtcbiAgICBmaW5hbGl6ZVNlYXNvbihzdGF0ZSwgY2FsbGJhY2tzKTtcbiAgfVxufVxuXG5mdW5jdGlvbiBmaW5hbGl6ZVNlYXNvbihzdGF0ZTogR2FtZVN0YXRlLCBjYWxsYmFja3M6IFNpbUNhbGxiYWNrcyk6IHZvaWQge1xuICBjb25zdCBzZWFzb24gPSBTRUFTT05TW3N0YXRlLnNlYXNvbkluZGV4XTtcbiAgbGV0IHNlYXNvbllpZWxkID0gMDtcbiAgY29uc3Qgd2lsdGVkTmFtZXM6IHN0cmluZ1tdID0gW107XG4gIGxldCBsZWd1bWVDb3VudCA9IDA7XG5cbiAgZm9yIChjb25zdCB0IG9mIHN0YXRlLnRlcnJhY2VzKSB7XG4gICAgY29uc3QgY3JvcCA9IENST1BfQ09ORklHU1t0LmNyb3BdO1xuICAgIGlmICh0LmNyb3AgPT09ICdsZWd1bWVzJykgbGVndW1lQ291bnQrKztcbiAgICBpZiAodC53aWx0ZWRUaGlzU2Vhc29uKSB3aWx0ZWROYW1lcy5wdXNoKHQubmFtZSk7XG5cbiAgICAvLyBNb2lzdHVyZSBoZWFsdGggZmFjdG9yICgxLjAgaW5zaWRlIG9wdGltYWwgcmFuZ2UsIGdlbnRsZSBmYWxsb2ZmIG91dHNpZGUpXG4gICAgbGV0IG1vaXN0dXJlU2NvcmUgPSAxLjA7XG4gICAgaWYgKHQubW9pc3R1cmUgPCBjcm9wLm1vaXN0dXJlTWluKSB7XG4gICAgICBtb2lzdHVyZVNjb3JlID0gTWF0aC5tYXgoMC4yMiwgMSAtICgoY3JvcC5tb2lzdHVyZU1pbiAtIHQubW9pc3R1cmUpIC8gNDgpKTtcbiAgICB9IGVsc2UgaWYgKHQubW9pc3R1cmUgPiBjcm9wLm1vaXN0dXJlTWF4KSB7XG4gICAgICBtb2lzdHVyZVNjb3JlID0gTWF0aC5tYXgoMC41NSwgMSAtICgodC5tb2lzdHVyZSAtIGNyb3AubW9pc3R1cmVNYXgpIC8gNDUpKTtcbiAgICB9XG5cbiAgICAvLyBOaXRyb2dlbiBoZWFsdGggZmFjdG9yIChsZWd1bWVzIGRvbid0IHJlbHkgb24gaGlnaCBzb2lsIE4pXG4gICAgY29uc3Qgbml0cm9nZW5TY29yZSA9XG4gICAgICB0LmNyb3AgPT09ICdsZWd1bWVzJyA/IDEuMCA6IE1hdGgubWF4KDAuNDIsIE1hdGgubWluKDEuMDgsIDAuNDUgKyAodC5uaXRyb2dlbiAvIDgwKSAqIDAuNjMpKTtcblxuICAgIGNvbnN0IHBlcm1hbmVudENhcCA9IDEgLSB0LndpbHRQZW5hbHR5O1xuICAgIGNvbnN0IHRZaWVsZCA9IGNyb3AuYmFzZVlpZWxkUGVySGEgKiB0LmFyZWFIYSAqIG1vaXN0dXJlU2NvcmUgKiBuaXRyb2dlblNjb3JlICogcGVybWFuZW50Q2FwO1xuICAgIHQubGFzdFNlYXNvbllpZWxkID0gTWF0aC5yb3VuZCh0WWllbGQgKiAxMCkgLyAxMDtcbiAgICBzZWFzb25ZaWVsZCArPSB0WWllbGQ7XG4gIH1cblxuICBzdGF0ZS50b3RhbFlpZWxkVG9ubmVzICs9IHNlYXNvbllpZWxkO1xuICBjb25zdCB3dWVLZ1Blck0zID1cbiAgICBzdGF0ZS5zZWFzb25XYXRlclVzZWRNMyA+IDEgPyAoc2Vhc29uWWllbGQgKiAxMDAwKSAvIHN0YXRlLnNlYXNvbldhdGVyVXNlZE0zIDogMDtcblxuICBjb25zdCByZXBvcnQ6IFNlYXNvblJlcG9ydCA9IHtcbiAgICBzZWFzb25JbmRleDogc3RhdGUuc2Vhc29uSW5kZXgsXG4gICAgc2Vhc29uTmFtZTogc2Vhc29uLm5hbWUsXG4gICAgeWllbGRUb25uZXM6IE1hdGgucm91bmQoc2Vhc29uWWllbGQgKiAxMCkgLyAxMCxcbiAgICB3YXRlclVzZWRNMzogTWF0aC5yb3VuZChzdGF0ZS5zZWFzb25XYXRlclVzZWRNMyksXG4gICAgd3VlS2dQZXJNMzogTWF0aC5yb3VuZCh3dWVLZ1Blck0zKSxcbiAgICBydW5vZmZLZzogTWF0aC5yb3VuZChzdGF0ZS5zZWFzb25SdW5vZmZLZyksXG4gICAgZ3JvdW5kd2F0ZXJEcmF3bk0zOiBNYXRoLnJvdW5kKHN0YXRlLmdyb3VuZHdhdGVyRHJhd25UaGlzU2Vhc29uTTMpLFxuICAgIHdpbHRlZFRlcnJhY2VOYW1lczogd2lsdGVkTmFtZXMsXG4gICAgbGVndW1lVGVycmFjZXNDb3VudDogbGVndW1lQ291bnQsXG4gIH07XG5cbiAgc3RhdGUucmVwb3J0cy5wdXNoKHJlcG9ydCk7XG4gIHN0YXRlLmxhc3RSZXBvcnQgPSByZXBvcnQ7XG4gIHN0YXRlLnBoYXNlID0gJ3JlcG9ydCc7XG4gIHVwZGF0ZURlcml2ZWRTY29yZXMoc3RhdGUpO1xuXG4gIGlmIChzdGF0ZS5zZWFzb25JbmRleCA+PSBUT1RBTF9TRUFTT05TIC0gMSkge1xuICAgIHN0YXRlLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgaWYgKHN0YXRlLnN1c3RhaW5hYmlsaXR5U2NvcmUgPiBzdGF0ZS5iZXN0U2NvcmUpIHtcbiAgICAgIHN0YXRlLmJlc3RTY29yZSA9IHN0YXRlLnN1c3RhaW5hYmlsaXR5U2NvcmU7XG4gICAgfVxuICAgIGlmIChzdGF0ZS50b3RhbFlpZWxkVG9ubmVzID4gc3RhdGUuYmVzdFlpZWxkKSB7XG4gICAgICBzdGF0ZS5iZXN0WWllbGQgPSBNYXRoLnJvdW5kKHN0YXRlLnRvdGFsWWllbGRUb25uZXMgKiAxMCkgLyAxMDtcbiAgICB9XG4gICAgY2FsbGJhY2tzLm9uU2Vhc29uQ29tcGxldGU/LihyZXBvcnQpO1xuICAgIGNhbGxiYWNrcy5vbkdhbWVPdmVyPy4oKTtcbiAgfSBlbHNlIHtcbiAgICBjYWxsYmFja3Mub25TZWFzb25Db21wbGV0ZT8uKHJlcG9ydCk7XG4gIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGFkdmFuY2VUb05leHRTZWFzb24oc3RhdGU6IEdhbWVTdGF0ZSk6IGJvb2xlYW4ge1xuICBpZiAoc3RhdGUucGhhc2UgIT09ICdyZXBvcnQnKSByZXR1cm4gZmFsc2U7XG4gIGlmIChzdGF0ZS5zZWFzb25JbmRleCA+PSBUT1RBTF9TRUFTT05TIC0gMSkge1xuICAgIHN0YXRlLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgcmV0dXJuIGZhbHNlO1xuICB9XG5cbiAgc3RhdGUuc2Vhc29uSW5kZXggKz0gMTtcbiAgY29uc3QgbmV4dFNlYXNvbiA9IFNFQVNPTlNbc3RhdGUuc2Vhc29uSW5kZXhdO1xuICBzdGF0ZS5waGFzZSA9ICdwbGFubmluZyc7XG4gIHN0YXRlLmRheSA9IDA7XG4gIHN0YXRlLmZsYXNoRHJvdWdodEFjdGl2ZSA9IGZhbHNlO1xuICBzdGF0ZS5ncm91bmR3YXRlckRyYXduVGhpc1NlYXNvbk0zID0gMDtcbiAgc3RhdGUuc2Vhc29uUnVub2ZmS2cgPSAwO1xuICBzdGF0ZS5zZWFzb25XYXRlclVzZWRNMyA9IDA7XG4gIC8vIFJlcGxlbmlzaCBjYW5hbCBhbGxvY2F0aW9uICsgY2Fycnkgb3ZlciAyNSUgb2YgdW51c2VkIGNhbmFsIHdhdGVyXG4gIHN0YXRlLmNhbmFsV2F0ZXJNMyA9IE1hdGgucm91bmQobmV4dFNlYXNvbi5jYW5hbEFsbG9jYXRpb25NMyArIHN0YXRlLmNhbmFsV2F0ZXJNMyAqIDAuMjUpO1xuICAvLyBHcmFudCAxIG5ldyBEcmlwIEtpdCBlYWNoIHNlYXNvbiBzbyBwbGF5ZXIgY2FuIHVwZ3JhZGUgbW9yZSB0ZXJyYWNlc1xuICBzdGF0ZS5kcmlwS2l0c0F2YWlsYWJsZSA9IE1hdGgubWluKDUsIHN0YXRlLmRyaXBLaXRzQXZhaWxhYmxlICsgMSk7XG4gIHN0YXRlLnBsYXllciA9IHsgc2VsZWN0ZWRUZXJyYWNlSWQ6IHN0YXRlLnNlbGVjdGVkVGVycmFjZUlkLCBzZWFzb246IHN0YXRlLnNlYXNvbkluZGV4ICsgMSB9O1xuXG4gIC8vIFN1Z2dlc3Qgc2Vuc2libGUgc3RhcnRpbmcgaXJyaWdhdGlvbiBmb3IgdGhlIHVwY29taW5nIHNlYXNvbiBzbyBwbGF5ZXJzIGFyZW4ndCBibGluZHNpZGVkXG4gIGZvciAoY29uc3QgdCBvZiBzdGF0ZS50ZXJyYWNlcykge1xuICAgIHQud2lsdGVkVGhpc1NlYXNvbiA9IGZhbHNlO1xuICAgIHQuZHJ5U3RyZXNzRGF5cyA9IDA7XG4gICAgaWYgKG5leHRTZWFzb24ud2VhdGhlciA9PT0gJ2RyeV9zcGVsbCcpIHtcbiAgICAgIHQuaXJyaWdhdGlvblJhdGVNM1BlckhhID0gTWF0aC5tYXgodC5pcnJpZ2F0aW9uUmF0ZU0zUGVySGEsIDQ1KTtcbiAgICB9IGVsc2UgaWYgKG5leHRTZWFzb24ud2VhdGhlciA9PT0gJ3NldmVyZV9kcm91Z2h0Jykge1xuICAgICAgdC5pcnJpZ2F0aW9uUmF0ZU0zUGVySGEgPSBNYXRoLm1heCh0LmlycmlnYXRpb25SYXRlTTNQZXJIYSwgNTUpO1xuICAgIH1cbiAgfVxuICB1cGRhdGVEZXJpdmVkU2NvcmVzKHN0YXRlKTtcbiAgcmV0dXJuIHRydWU7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB1cGRhdGVEZXJpdmVkU2NvcmVzKHN0YXRlOiBHYW1lU3RhdGUpOiB2b2lkIHtcbiAgY29uc3Qgc2Vhc29uc0NvbXBsZXRlZCA9IE1hdGgubWF4KDEsIHN0YXRlLnJlcG9ydHMubGVuZ3RoKTtcbiAgY29uc3QgYXZnTml0cm9nZW4gPVxuICAgIHN0YXRlLnRlcnJhY2VzLnJlZHVjZSgocywgdCkgPT4gcyArIHQubml0cm9nZW4sIDApIC8gc3RhdGUudGVycmFjZXMubGVuZ3RoO1xuICBjb25zdCBkcmlwQ291bnQgPSBzdGF0ZS50ZXJyYWNlcy5maWx0ZXIoKHQpID0+IHQuaGFzRHJpcCkubGVuZ3RoO1xuICBjb25zdCB0b3RhbFdpbHRQZW5hbHRpZXMgPSBzdGF0ZS50ZXJyYWNlcy5yZWR1Y2UoKHMsIHQpID0+IHMgKyB0LndpbHRQZW5hbHR5LCAwKTtcbiAgY29uc3QgaGVhbHRoeVRlcnJhY2VzID0gc3RhdGUudGVycmFjZXMuZmlsdGVyKCh0KSA9PiB0LndpbHRQZW5hbHR5ID09PSAwKS5sZW5ndGg7XG5cbiAgLy8gQmFzZSA3MiArIHlpZWxkIGJvbnVzICsgc29pbCBuaXRyb2dlbiBoZWFsdGggKyBkcmlwIGFkb3B0aW9uIC0gcnVub2ZmIC0gZ3JvdW5kd2F0ZXIgLSB3aWx0XG4gIGNvbnN0IHlpZWxkQm9udXMgPVxuICAgIHN0YXRlLnJlcG9ydHMubGVuZ3RoID4gMCA/IE1hdGgubWluKDE4LCAoc3RhdGUudG90YWxZaWVsZFRvbm5lcyAvIChzZWFzb25zQ29tcGxldGVkICogNDIpKSAqIDE4KSA6IDEwO1xuICBjb25zdCBuaXRyb2dlbkJvbnVzID0gTWF0aC5taW4oMTAsIE1hdGgubWF4KC04LCAoYXZnTml0cm9nZW4gLSA1MikgKiAwLjM1KSk7XG4gIGNvbnN0IGRyaXBCb251cyA9IGRyaXBDb3VudCAqIDIuMjtcbiAgY29uc3QgcnVub2ZmUGVuYWx0eSA9IE1hdGgubWluKDI4LCBzdGF0ZS50b3RhbFJ1bm9mZktnICogMC4xNik7XG4gIGNvbnN0IGd3UGVuYWx0eSA9IE1hdGgubWluKDI0LCBzdGF0ZS50b3RhbEdyb3VuZHdhdGVyRHJhd25NMyAqIDAuMDU1KTtcbiAgY29uc3Qgd2lsdFBlbmFsdHkgPSBNYXRoLm1pbigzMCwgdG90YWxXaWx0UGVuYWx0aWVzICogMzIpO1xuXG4gIGNvbnN0IHJhd1Njb3JlID0gNjYgKyB5aWVsZEJvbnVzICsgbml0cm9nZW5Cb251cyArIGRyaXBCb251cyAtIHJ1bm9mZlBlbmFsdHkgLSBnd1BlbmFsdHkgLSB3aWx0UGVuYWx0eTtcbiAgc3RhdGUuc3VzdGFpbmFiaWxpdHlTY29yZSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEwMCwgTWF0aC5yb3VuZChyYXdTY29yZSkpKTtcbiAgc3RhdGUuc2NvcmUgPSBzdGF0ZS5zdXN0YWluYWJpbGl0eVNjb3JlO1xuICBzdGF0ZS5saXZlcyA9IGhlYWx0aHlUZXJyYWNlcztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFN1c3RhaW5hYmlsaXR5R3JhZGUoc2NvcmU6IG51bWJlcik6IHN0cmluZyB7XG4gIGlmIChzY29yZSA+PSA5MCkgcmV0dXJuICdTJztcbiAgaWYgKHNjb3JlID49IDgwKSByZXR1cm4gJ0EnO1xuICBpZiAoc2NvcmUgPj0gNjgpIHJldHVybiAnQic7XG4gIGlmIChzY29yZSA+PSA1NSkgcmV0dXJuICdDJztcbiAgcmV0dXJuICdEJztcbn1cbiIsICJpbXBvcnQgeyBDUk9QX0NPTkZJR1MsIERBWVNfUEVSX1NFQVNPTiwgU0VBU09OUyB9IGZyb20gJy4vY29uZmlnJztcbmltcG9ydCB7XG4gIGdldFBsYW5uZWRXYXRlck0zLFxuICBnZXRTZWxlY3RlZFRlcnJhY2UsXG4gIGdldFN1c3RhaW5hYmlsaXR5R3JhZGUsXG4gIGdldFRvdGFsUGxhbm5lZFdhdGVyTTMsXG59IGZyb20gJy4vc2ltdWxhdGlvbic7XG5pbXBvcnQgdHlwZSB7IENyb3BUeXBlLCBHYW1lU3RhdGUgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGludGVyZmFjZSBVSUFjdGlvbnMge1xuICBvblN0YXJ0R2FtZTogKCkgPT4gdm9pZDtcbiAgb25TZWxlY3RUZXJyYWNlOiAoaWQ6IG51bWJlcikgPT4gdm9pZDtcbiAgb25TZXRDcm9wOiAodGVycmFjZUlkOiBudW1iZXIsIGNyb3A6IENyb3BUeXBlKSA9PiB2b2lkO1xuICBvblNldElycmlnYXRpb246ICh0ZXJyYWNlSWQ6IG51bWJlciwgcmF0ZTogbnVtYmVyKSA9PiB2b2lkO1xuICBvblNldEZlcnRpbGl6ZXI6ICh0ZXJyYWNlSWQ6IG51bWJlciwga2dQZXJIYTogbnVtYmVyKSA9PiB2b2lkO1xuICBvbkluc3RhbGxEcmlwOiAodGVycmFjZUlkOiBudW1iZXIpID0+IHZvaWQ7XG4gIG9uVGFwRW1lcmdlbmN5VGFuazogKCkgPT4gdm9pZDtcbiAgb25SdW5TZWFzb246ICgpID0+IHZvaWQ7XG4gIG9uVG9nZ2xlU3BlZWQ6ICgpID0+IHZvaWQ7XG4gIG9uTmV4dFNlYXNvbjogKCkgPT4gdm9pZDtcbiAgb25QbGF5QWdhaW46ICgpID0+IHZvaWQ7XG4gIG9uVG9nZ2xlTXV0ZTogKCkgPT4gYm9vbGVhbjtcbn1cblxuZXhwb3J0IGNsYXNzIFVJQ29udHJvbGxlciB7XG4gIHByaXZhdGUgYWN0aW9uczogVUlBY3Rpb25zO1xuXG4gIHByaXZhdGUgdGl0bGVPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLW92ZXJsYXknKSE7XG4gIHByaXZhdGUgdGl0bGVCZXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLWJlc3QnKSE7XG4gIHByaXZhdGUgYnRuU3RhcnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgdWlSb290ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3VpLXJvb3QnKSE7XG5cbiAgcHJpdmF0ZSBodWRTZWFzb25OYW1lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zZWFzb24tbmFtZScpITtcbiAgcHJpdmF0ZSBodWREYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWRheScpITtcbiAgcHJpdmF0ZSBodWRDYW5hbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtY2FuYWwnKSE7XG4gIHByaXZhdGUgaHVkVGFuayA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtdGFuaycpITtcbiAgcHJpdmF0ZSBidG5UYXBUYW5rID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi10YXAtdGFuaycpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGh1ZFlpZWxkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC15aWVsZCcpITtcbiAgcHJpdmF0ZSBodWRSdW5vZmYgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXJ1bm9mZicpITtcbiAgcHJpdmF0ZSBodWRTY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc2NvcmUnKSE7XG4gIHByaXZhdGUgYnRuTXV0ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgaHVkRm9yZWNhc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWZvcmVjYXN0JykhO1xuICBwcml2YXRlIGZvcmVjYXN0SWNvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmb3JlY2FzdC1pY29uJykhO1xuICBwcml2YXRlIGZvcmVjYXN0VGV4dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmb3JlY2FzdC10ZXh0JykhO1xuXG4gIHByaXZhdGUgdHBOYW1lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RwLW5hbWUnKSE7XG4gIHByaXZhdGUgdHBNZXRhID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RwLW1ldGEnKSE7XG4gIHByaXZhdGUgYnRuUHJldlRlcnJhY2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXByZXYtdGVycmFjZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0bk5leHRUZXJyYWNlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1uZXh0LXRlcnJhY2UnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSB0cE1vaXN0dXJlVmFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RwLW1vaXN0dXJlLXZhbCcpITtcbiAgcHJpdmF0ZSB0cE1vaXN0dXJlQmFyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RwLW1vaXN0dXJlLWJhcicpITtcbiAgcHJpdmF0ZSB0cE1vaXN0dXJlT3B0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RwLW1vaXN0dXJlLW9wdCcpITtcbiAgcHJpdmF0ZSB0cE1vaXN0dXJlSGludCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0cC1tb2lzdHVyZS1oaW50JykhO1xuICBwcml2YXRlIHRwU3RhdHVzVGFnID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RwLXN0YXR1cy10YWcnKSE7XG4gIHByaXZhdGUgdHBOaXRyb2dlblZhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0cC1uaXRyb2dlbi12YWwnKSE7XG4gIHByaXZhdGUgdHBOaXRyb2dlbkJhciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0cC1uaXRyb2dlbi1iYXInKSE7XG4gIHByaXZhdGUgdHBXaWx0QmFkZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndHAtd2lsdC1iYWRnZScpITtcblxuICBwcml2YXRlIGNyb3BCdG5zID0gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLmNyb3AtYnRuJykpO1xuICBwcml2YXRlIHRwSXJyVmFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RwLWlyci12YWwnKSE7XG4gIHByaXZhdGUgdHBJcnJTbGlkZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndHAtaXJyLXNsaWRlcicpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgdHBJcnJGb3JtdWxhID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RwLWlyci1mb3JtdWxhJykhO1xuICBwcml2YXRlIHRwRHJpcExhYmVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RwLWRyaXAtbGFiZWwnKSE7XG4gIHByaXZhdGUgdHBEcmlwU3ViID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RwLWRyaXAtc3ViJykhO1xuICBwcml2YXRlIGJ0bkluc3RhbGxEcmlwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1pbnN0YWxsLWRyaXAnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSB0cEZlcnRWYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndHAtZmVydC12YWwnKSE7XG4gIHByaXZhdGUgdHBGZXJ0U2xpZGVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RwLWZlcnQtc2xpZGVyJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSB0cEZlcnRIaW50ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RwLWZlcnQtaGludCcpITtcbiAgcHJpdmF0ZSB0cFJ1bm9mZlJpc2sgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndHAtcnVub2ZmLXJpc2snKSE7XG5cbiAgcHJpdmF0ZSBodWRIaW50ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1oaW50JykhO1xuICBwcml2YXRlIGJ0blJ1blNlYXNvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcnVuLXNlYXNvbicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgc2Vhc29uTW9kYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2Vhc29uLW1vZGFsJykhO1xuICBwcml2YXRlIHNtVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc20tdGl0bGUnKSE7XG4gIHByaXZhdGUgc21TdWIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc20tc3ViJykhO1xuICBwcml2YXRlIHNtWWllbGQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc20teWllbGQnKSE7XG4gIHByaXZhdGUgc21XdWUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc20td3VlJykhO1xuICBwcml2YXRlIHNtUnVub2ZmID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NtLXJ1bm9mZicpITtcbiAgcHJpdmF0ZSBzbUd3ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NtLWd3JykhO1xuICBwcml2YXRlIHNtTm90ZXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc20tbm90ZXMnKSE7XG4gIHByaXZhdGUgYnRuTmV4dFNlYXNvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbmV4dC1zZWFzb24nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBwcml2YXRlIGdhbWVvdmVyTW9kYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ2FtZW92ZXItbW9kYWwnKSE7XG4gIHByaXZhdGUgZ29HcmFkZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnby1ncmFkZScpITtcbiAgcHJpdmF0ZSBnb1Njb3JlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dvLXNjb3JlJykhO1xuICBwcml2YXRlIGdvQmVzdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnby1iZXN0JykhO1xuICBwcml2YXRlIGdvWWllbGQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ28teWllbGQnKSE7XG4gIHByaXZhdGUgZ29XdWUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ28td3VlJykhO1xuICBwcml2YXRlIGdvUnVub2ZmID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dvLXJ1bm9mZicpITtcbiAgcHJpdmF0ZSBnb0d3ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dvLWd3JykhO1xuICBwcml2YXRlIGdvTm90ZXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ28tbm90ZXMnKSE7XG4gIHByaXZhdGUgYnRuUGxheUFnYWluID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wbGF5LWFnYWluJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBsYXN0U3RhdGVSZWY6IEdhbWVTdGF0ZSB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKGFjdGlvbnM6IFVJQWN0aW9ucykge1xuICAgIHRoaXMuYWN0aW9ucyA9IGFjdGlvbnM7XG4gICAgdGhpcy5iaW5kRXZlbnRzKCk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRFdmVudHMoKTogdm9pZCB7XG4gICAgdGhpcy5idG5TdGFydC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuYWN0aW9ucy5vblN0YXJ0R2FtZSgpKTtcbiAgICB0aGlzLmJ0blRhcFRhbmsuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmFjdGlvbnMub25UYXBFbWVyZ2VuY3lUYW5rKCkpO1xuXG4gICAgdGhpcy5idG5NdXRlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgbXV0ZWQgPSB0aGlzLmFjdGlvbnMub25Ub2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLmJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdPRkYnIDogJ1NGWCc7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0blByZXZUZXJyYWNlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgaWYgKCF0aGlzLmxhc3RTdGF0ZVJlZikgcmV0dXJuO1xuICAgICAgY29uc3QgbiA9IHRoaXMubGFzdFN0YXRlUmVmLnRlcnJhY2VzLmxlbmd0aDtcbiAgICAgIGNvbnN0IG5leHRJZCA9ICh0aGlzLmxhc3RTdGF0ZVJlZi5zZWxlY3RlZFRlcnJhY2VJZCAtIDEgKyBuKSAlIG47XG4gICAgICB0aGlzLmFjdGlvbnMub25TZWxlY3RUZXJyYWNlKG5leHRJZCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0bk5leHRUZXJyYWNlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgaWYgKCF0aGlzLmxhc3RTdGF0ZVJlZikgcmV0dXJuO1xuICAgICAgY29uc3QgbiA9IHRoaXMubGFzdFN0YXRlUmVmLnRlcnJhY2VzLmxlbmd0aDtcbiAgICAgIGNvbnN0IG5leHRJZCA9ICh0aGlzLmxhc3RTdGF0ZVJlZi5zZWxlY3RlZFRlcnJhY2VJZCArIDEpICUgbjtcbiAgICAgIHRoaXMuYWN0aW9ucy5vblNlbGVjdFRlcnJhY2UobmV4dElkKTtcbiAgICB9KTtcblxuICAgIGZvciAoY29uc3QgYnRuIG9mIHRoaXMuY3JvcEJ0bnMpIHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgaWYgKCF0aGlzLmxhc3RTdGF0ZVJlZikgcmV0dXJuO1xuICAgICAgICBjb25zdCBjcm9wID0gYnRuLmRhdGFzZXQuY3JvcCBhcyBDcm9wVHlwZTtcbiAgICAgICAgaWYgKGNyb3ApIHRoaXMuYWN0aW9ucy5vblNldENyb3AodGhpcy5sYXN0U3RhdGVSZWYuc2VsZWN0ZWRUZXJyYWNlSWQsIGNyb3ApO1xuICAgICAgfSk7XG4gICAgfVxuXG4gICAgdGhpcy50cElyclNsaWRlci5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgIGlmICghdGhpcy5sYXN0U3RhdGVSZWYpIHJldHVybjtcbiAgICAgIHRoaXMuYWN0aW9ucy5vblNldElycmlnYXRpb24odGhpcy5sYXN0U3RhdGVSZWYuc2VsZWN0ZWRUZXJyYWNlSWQsIE51bWJlcih0aGlzLnRwSXJyU2xpZGVyLnZhbHVlKSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnRwRmVydFNsaWRlci5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgIGlmICghdGhpcy5sYXN0U3RhdGVSZWYpIHJldHVybjtcbiAgICAgIHRoaXMuYWN0aW9ucy5vblNldEZlcnRpbGl6ZXIodGhpcy5sYXN0U3RhdGVSZWYuc2VsZWN0ZWRUZXJyYWNlSWQsIE51bWJlcih0aGlzLnRwRmVydFNsaWRlci52YWx1ZSkpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5JbnN0YWxsRHJpcC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGlmICghdGhpcy5sYXN0U3RhdGVSZWYpIHJldHVybjtcbiAgICAgIHRoaXMuYWN0aW9ucy5vbkluc3RhbGxEcmlwKHRoaXMubGFzdFN0YXRlUmVmLnNlbGVjdGVkVGVycmFjZUlkKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuUnVuU2Vhc29uLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgaWYgKCF0aGlzLmxhc3RTdGF0ZVJlZikgcmV0dXJuO1xuICAgICAgaWYgKHRoaXMubGFzdFN0YXRlUmVmLnBoYXNlID09PSAncGxhbm5pbmcnKSB7XG4gICAgICAgIHRoaXMuYWN0aW9ucy5vblJ1blNlYXNvbigpO1xuICAgICAgfSBlbHNlIGlmICh0aGlzLmxhc3RTdGF0ZVJlZi5waGFzZSA9PT0gJ3NpbXVsYXRpbmcnKSB7XG4gICAgICAgIHRoaXMuYWN0aW9ucy5vblRvZ2dsZVNwZWVkKCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0bk5leHRTZWFzb24uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmFjdGlvbnMub25OZXh0U2Vhc29uKCkpO1xuICAgIHRoaXMuYnRuUGxheUFnYWluLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5hY3Rpb25zLm9uUGxheUFnYWluKCkpO1xuXG4gICAgLy8gS2V5Ym9hcmQgc2hvcnRjdXRzXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZXYpID0+IHtcbiAgICAgIGlmICghdGhpcy5sYXN0U3RhdGVSZWYpIHJldHVybjtcbiAgICAgIGlmIChldi5rZXkgPT09ICdtJyB8fCBldi5rZXkgPT09ICdNJykge1xuICAgICAgICBjb25zdCBtdXRlZCA9IHRoaXMuYWN0aW9ucy5vblRvZ2dsZU11dGUoKTtcbiAgICAgICAgdGhpcy5idG5NdXRlLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnT0ZGJyA6ICdTRlgnO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5sYXN0U3RhdGVSZWYuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAgIGlmIChldi5rZXkgPT09ICdFbnRlcicgfHwgZXYua2V5ID09PSAnICcpIHtcbiAgICAgICAgICBldi5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIHRoaXMuYWN0aW9ucy5vblN0YXJ0R2FtZSgpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLmxhc3RTdGF0ZVJlZi5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgICBpZiAoZXYua2V5ID49ICcxJyAmJiBldi5rZXkgPD0gJzUnKSB7XG4gICAgICAgICAgdGhpcy5hY3Rpb25zLm9uU2VsZWN0VGVycmFjZShOdW1iZXIoZXYua2V5KSAtIDEpO1xuICAgICAgICB9IGVsc2UgaWYgKGV2LmtleSA9PT0gJ2UnIHx8IGV2LmtleSA9PT0gJ0UnKSB7XG4gICAgICAgICAgdGhpcy5hY3Rpb25zLm9uVGFwRW1lcmdlbmN5VGFuaygpO1xuICAgICAgICB9IGVsc2UgaWYgKGV2LmtleSA9PT0gJyAnIHx8IGV2LmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgIGlmICh0aGlzLmxhc3RTdGF0ZVJlZi5waGFzZSA9PT0gJ3BsYW5uaW5nJykge1xuICAgICAgICAgICAgZXYucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICAgIHRoaXMuYWN0aW9ucy5vblJ1blNlYXNvbigpO1xuICAgICAgICAgIH0gZWxzZSBpZiAodGhpcy5sYXN0U3RhdGVSZWYucGhhc2UgPT09ICdyZXBvcnQnKSB7XG4gICAgICAgICAgICBldi5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgICAgdGhpcy5hY3Rpb25zLm9uTmV4dFNlYXNvbigpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHN5bmMoc3RhdGU6IEdhbWVTdGF0ZSwgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmxhc3RTdGF0ZVJlZiA9IHN0YXRlO1xuICAgIHRoaXMuYnRuTXV0ZS50ZXh0Q29udGVudCA9IG11dGVkID8gJ09GRicgOiAnU0ZYJztcblxuICAgIC8vIFNjcmVlbiB2aXNpYmlsaXR5XG4gICAgdGhpcy50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgc3RhdGUuc2NyZWVuICE9PSAndGl0bGUnKTtcbiAgICB0aGlzLnVpUm9vdC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzdGF0ZS5zY3JlZW4gPT09ICd0aXRsZScpO1xuICAgIHRoaXMuc2Vhc29uTW9kYWwuY2xhc3NMaXN0LnRvZ2dsZShcbiAgICAgICdoaWRkZW4nLFxuICAgICAgIShzdGF0ZS5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiBzdGF0ZS5waGFzZSA9PT0gJ3JlcG9ydCcgJiYgc3RhdGUubGFzdFJlcG9ydClcbiAgICApO1xuICAgIHRoaXMuZ2FtZW92ZXJNb2RhbC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzdGF0ZS5zY3JlZW4gIT09ICdnYW1lb3ZlcicpO1xuXG4gICAgaWYgKHN0YXRlLnNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgICAgaWYgKHN0YXRlLmJlc3RTY29yZSA+IDApIHtcbiAgICAgICAgdGhpcy50aXRsZUJlc3QuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICAgIHRoaXMudGl0bGVCZXN0LnRleHRDb250ZW50ID0gYFBlcnNvbmFsIEJlc3Q6ICR7c3RhdGUuYmVzdFNjb3JlfS8xMDAgU3VzdGFpbi4gXHUwMEI3ICR7c3RhdGUuYmVzdFlpZWxkLnRvRml4ZWQoMSl9IHQgWWllbGRgO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy50aXRsZUJlc3QuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3Qgc2Vhc29uID0gU0VBU09OU1tzdGF0ZS5zZWFzb25JbmRleF07XG4gICAgY29uc3Qgc2VsZWN0ZWQgPSBnZXRTZWxlY3RlZFRlcnJhY2Uoc3RhdGUpO1xuICAgIGNvbnN0IGNyb3AgPSBDUk9QX0NPTkZJR1Nbc2VsZWN0ZWQuY3JvcF07XG5cbiAgICAvLyBUb3AgSFVEXG4gICAgdGhpcy5odWRTZWFzb25OYW1lLnRleHRDb250ZW50ID0gYFMke3N0YXRlLnNlYXNvbkluZGV4ICsgMX0vNCBcdTAwQjcgJHtzZWFzb24ubmFtZX1gO1xuICAgIHRoaXMuaHVkRGF5LnRleHRDb250ZW50ID1cbiAgICAgIHN0YXRlLnBoYXNlID09PSAncGxhbm5pbmcnXG4gICAgICAgID8gJ1BMQU4nXG4gICAgICAgIDogYERBWSAke01hdGgubWluKERBWVNfUEVSX1NFQVNPTiwgTWF0aC5jZWlsKHN0YXRlLmRheSkpfS8ke0RBWVNfUEVSX1NFQVNPTn1gO1xuXG4gICAgY29uc3QgcGxhbm5lZFRvdGFsID0gZ2V0VG90YWxQbGFubmVkV2F0ZXJNMyhzdGF0ZSk7XG4gICAgdGhpcy5odWRDYW5hbC50ZXh0Q29udGVudCA9IGAke01hdGgucm91bmQoc3RhdGUuY2FuYWxXYXRlck0zKX0gbVx1MDBCM2A7XG4gICAgdGhpcy5odWRDYW5hbC5jbGFzc05hbWUgPVxuICAgICAgJ3N0YXQtdmFsICcgKyAoc3RhdGUuY2FuYWxXYXRlck0zIDwgMTIwID8gJ2RhbmdlcicgOiBzdGF0ZS5jYW5hbFdhdGVyTTMgPCBwbGFubmVkVG90YWwgPyAnd2FybicgOiAnYmx1ZScpO1xuXG4gICAgdGhpcy5odWRUYW5rLnRleHRDb250ZW50ID0gYCR7TWF0aC5yb3VuZChzdGF0ZS5lbWVyZ2VuY3lUYW5rTTMpfSBtXHUwMEIzYDtcbiAgICB0aGlzLmJ0blRhcFRhbmsuZGlzYWJsZWQgPSBzdGF0ZS5lbWVyZ2VuY3lUYW5rTTMgPCAxMDAgfHwgc3RhdGUucGhhc2UgPT09ICdyZXBvcnQnO1xuXG4gICAgY29uc3QgYW55V2lsdGluZ1Nvb24gPSBzdGF0ZS50ZXJyYWNlcy5zb21lKFxuICAgICAgKHQpID0+IHQubW9pc3R1cmUgPCBDUk9QX0NPTkZJR1NbdC5jcm9wXS53aWx0VGhyZXNob2xkICsgOFxuICAgICk7XG4gICAgdGhpcy5idG5UYXBUYW5rLmNsYXNzTGlzdC50b2dnbGUoXG4gICAgICAndXJnZW50JyxcbiAgICAgIHN0YXRlLnBoYXNlID09PSAnc2ltdWxhdGluZycgJiYgKHN0YXRlLmNhbmFsV2F0ZXJNMyA8IDYwIHx8IHN0YXRlLmZsYXNoRHJvdWdodEFjdGl2ZSB8fCBhbnlXaWx0aW5nU29vbilcbiAgICApO1xuXG4gICAgdGhpcy5odWRZaWVsZC50ZXh0Q29udGVudCA9IGAke3N0YXRlLnRvdGFsWWllbGRUb25uZXMudG9GaXhlZCgxKX0gdGA7XG4gICAgdGhpcy5odWRSdW5vZmYudGV4dENvbnRlbnQgPSBgJHtNYXRoLnJvdW5kKHN0YXRlLnRvdGFsUnVub2ZmS2cpfSBrZ2A7XG4gICAgdGhpcy5odWRSdW5vZmYuY2xhc3NOYW1lID1cbiAgICAgICdzdGF0LXZhbCAnICsgKHN0YXRlLnRvdGFsUnVub2ZmS2cgPiA5MCA/ICdkYW5nZXInIDogc3RhdGUudG90YWxSdW5vZmZLZyA+IDQ1ID8gJ3dhcm4nIDogJycpO1xuICAgIHRoaXMuaHVkU2NvcmUudGV4dENvbnRlbnQgPSBgJHtzdGF0ZS5zdXN0YWluYWJpbGl0eVNjb3JlfS8xMDBgO1xuXG4gICAgLy8gRm9yZWNhc3QgLyBBbGVydCBTdHJpcFxuICAgIGlmIChzdGF0ZS5mbGFzaERyb3VnaHRBY3RpdmUpIHtcbiAgICAgIHRoaXMuaHVkRm9yZWNhc3QuY2xhc3NMaXN0LmFkZCgnZHJvdWdodC1hbGVydCcpO1xuICAgICAgdGhpcy5mb3JlY2FzdEljb24udGV4dENvbnRlbnQgPSAnXHUyNkEwXHVGRTBGJztcbiAgICAgIHRoaXMuZm9yZWNhc3RUZXh0LnRleHRDb250ZW50ID1cbiAgICAgICAgJ0ZMQVNIIERST1VHSFQgQUNUSVZFISBFdmFwb3JhdGlvbiBzdXJnaW5nXHUyMDE0cmFpc2UgbVx1MDBCMy9oYSBvciB0YXAgQmFja3VwIFRhbmsgKCsxMDAgbVx1MDBCMykgYmVmb3JlIGNyb3BzIHdpbHQhJztcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5odWRGb3JlY2FzdC5jbGFzc0xpc3QucmVtb3ZlKCdkcm91Z2h0LWFsZXJ0Jyk7XG4gICAgICB0aGlzLmZvcmVjYXN0SWNvbi50ZXh0Q29udGVudCA9IHNlYXNvbi5pY29uO1xuICAgICAgdGhpcy5mb3JlY2FzdFRleHQudGV4dENvbnRlbnQgPSBzZWFzb24uZm9yZWNhc3RUZXh0O1xuICAgIH1cblxuICAgIC8vIFNlbGVjdGVkIFRlcnJhY2UgUGFuZWxcbiAgICB0aGlzLnRwTmFtZS50ZXh0Q29udGVudCA9IHNlbGVjdGVkLm5hbWU7XG4gICAgdGhpcy50cE1ldGEudGV4dENvbnRlbnQgPSBgJHtzZWxlY3RlZC5hcmVhSGEudG9GaXhlZCgxKX0gaGEgXHUwMEI3IFNlbnNvciAjJHtzZWxlY3RlZC5pZCArIDF9YDtcblxuICAgIGNvbnN0IG1vaXN0UGN0ID0gTWF0aC5yb3VuZChzZWxlY3RlZC5tb2lzdHVyZSk7XG4gICAgdGhpcy50cE1vaXN0dXJlVmFsLnRleHRDb250ZW50ID0gYCR7bW9pc3RQY3R9JWA7XG4gICAgdGhpcy50cE1vaXN0dXJlQmFyLnN0eWxlLndpZHRoID0gYCR7TWF0aC5tYXgoMiwgTWF0aC5taW4oMTAwLCBtb2lzdFBjdCkpfSVgO1xuICAgIHRoaXMudHBNb2lzdHVyZU9wdC5zdHlsZS5sZWZ0ID0gYCR7Y3JvcC5tb2lzdHVyZU1pbn0lYDtcbiAgICB0aGlzLnRwTW9pc3R1cmVPcHQuc3R5bGUud2lkdGggPSBgJHtjcm9wLm1vaXN0dXJlTWF4IC0gY3JvcC5tb2lzdHVyZU1pbn0lYDtcbiAgICB0aGlzLnRwTW9pc3R1cmVIaW50LnRleHRDb250ZW50ID0gYE9wdGltYWw6ICR7Y3JvcC5tb2lzdHVyZU1pbn1cdTIwMTMke2Nyb3AubW9pc3R1cmVNYXh9JSBcdTAwQjcgV2lsdCA8ICR7Y3JvcC53aWx0VGhyZXNob2xkfSVgO1xuXG4gICAgaWYgKHNlbGVjdGVkLm1vaXN0dXJlIDwgY3JvcC53aWx0VGhyZXNob2xkKSB7XG4gICAgICB0aGlzLnRwTW9pc3R1cmVCYXIuc3R5bGUuYmFja2dyb3VuZCA9ICcjZjI1ZjVjJztcbiAgICAgIHRoaXMudHBTdGF0dXNUYWcudGV4dENvbnRlbnQgPSAnV0lMVCBEQU5HRVInO1xuICAgICAgdGhpcy50cFN0YXR1c1RhZy5zdHlsZS5jb2xvciA9ICcjZjI1ZjVjJztcbiAgICB9IGVsc2UgaWYgKHNlbGVjdGVkLm1vaXN0dXJlIDwgY3JvcC5tb2lzdHVyZU1pbikge1xuICAgICAgdGhpcy50cE1vaXN0dXJlQmFyLnN0eWxlLmJhY2tncm91bmQgPSAnI2Y1OWU0Mic7XG4gICAgICB0aGlzLnRwU3RhdHVzVGFnLnRleHRDb250ZW50ID0gJ0RSWUlORyc7XG4gICAgICB0aGlzLnRwU3RhdHVzVGFnLnN0eWxlLmNvbG9yID0gJyNmNTllNDInO1xuICAgIH0gZWxzZSBpZiAoc2VsZWN0ZWQubW9pc3R1cmUgPiBjcm9wLm1vaXN0dXJlTWF4KSB7XG4gICAgICB0aGlzLnRwTW9pc3R1cmVCYXIuc3R5bGUuYmFja2dyb3VuZCA9ICcjNThiOGY1JztcbiAgICAgIHRoaXMudHBTdGF0dXNUYWcudGV4dENvbnRlbnQgPSAnT1ZFUi1XQVRFUkVEJztcbiAgICAgIHRoaXMudHBTdGF0dXNUYWcuc3R5bGUuY29sb3IgPSAnIzU4YjhmNSc7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMudHBNb2lzdHVyZUJhci5zdHlsZS5iYWNrZ3JvdW5kID0gJyM0YWQ2YjgnO1xuICAgICAgdGhpcy50cFN0YXR1c1RhZy50ZXh0Q29udGVudCA9ICdPUFRJTUFMJztcbiAgICAgIHRoaXMudHBTdGF0dXNUYWcuc3R5bGUuY29sb3IgPSAnIzZhZDk3Yic7XG4gICAgfVxuXG4gICAgY29uc3QgblZhbCA9IE1hdGgucm91bmQoc2VsZWN0ZWQubml0cm9nZW4pO1xuICAgIHRoaXMudHBOaXRyb2dlblZhbC50ZXh0Q29udGVudCA9IGAke25WYWx9IGtnL2hhYDtcbiAgICB0aGlzLnRwTml0cm9nZW5CYXIuc3R5bGUud2lkdGggPSBgJHtNYXRoLm1heCg0LCBNYXRoLm1pbigxMDAsIG5WYWwpKX0lYDtcbiAgICB0aGlzLnRwTml0cm9nZW5CYXIuc3R5bGUuYmFja2dyb3VuZCA9IG5WYWwgPj0gNTUgPyAnIzZhZDk3YicgOiBuVmFsID49IDM1ID8gJyNmNTllNDInIDogJyNmMjVmNWMnO1xuXG4gICAgaWYgKHNlbGVjdGVkLndpbHRQZW5hbHR5ID4gMCkge1xuICAgICAgdGhpcy50cFdpbHRCYWRnZS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMudHBXaWx0QmFkZ2UudGV4dENvbnRlbnQgPSBgUEVSTUFORU5UIFdJTFQgTE9TUzogLSR7TWF0aC5yb3VuZChzZWxlY3RlZC53aWx0UGVuYWx0eSAqIDEwMCl9JSBNYXggWWllbGRgO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnRwV2lsdEJhZGdlLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cblxuICAgIC8vIENyb3AgYnV0dG9uc1xuICAgIGZvciAoY29uc3QgYnRuIG9mIHRoaXMuY3JvcEJ0bnMpIHtcbiAgICAgIGNvbnN0IGMgPSBidG4uZGF0YXNldC5jcm9wIGFzIENyb3BUeXBlO1xuICAgICAgYnRuLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHNlbGVjdGVkLmNyb3AgPT09IGMpO1xuICAgICAgYnRuLmRpc2FibGVkID0gc3RhdGUucGhhc2UgIT09ICdwbGFubmluZyc7XG4gICAgfVxuXG4gICAgLy8gSXJyaWdhdGlvbiBzbGlkZXIgJiBhcmVhIHNjYWxpbmcgbWF0aFxuICAgIGNvbnN0IGlyclJhdGUgPSBzZWxlY3RlZC5pcnJpZ2F0aW9uUmF0ZU0zUGVySGE7XG4gICAgY29uc3QgdG90YWxNMyA9IGdldFBsYW5uZWRXYXRlck0zKHNlbGVjdGVkKTtcbiAgICB0aGlzLnRwSXJyVmFsLnRleHRDb250ZW50ID0gYCR7aXJyUmF0ZX0gbVx1MDBCMy9oYWA7XG4gICAgaWYgKE51bWJlcih0aGlzLnRwSXJyU2xpZGVyLnZhbHVlKSAhPT0gaXJyUmF0ZSkge1xuICAgICAgdGhpcy50cElyclNsaWRlci52YWx1ZSA9IFN0cmluZyhpcnJSYXRlKTtcbiAgICB9XG4gICAgdGhpcy50cElyckZvcm11bGEudGV4dENvbnRlbnQgPSBgJHtpcnJSYXRlfSBtXHUwMEIzL2hhIFx1MDBENyAke3NlbGVjdGVkLmFyZWFIYS50b0ZpeGVkKDEpfSBoYSA9ICR7dG90YWxNM30gbVx1MDBCM2A7XG5cbiAgICAvLyBEcmlwIGtpdCBzdGF0dXNcbiAgICBpZiAoc2VsZWN0ZWQuaGFzRHJpcCkge1xuICAgICAgdGhpcy50cERyaXBMYWJlbC50ZXh0Q29udGVudCA9ICdEcmlwIElycmlnYXRpb24gKDkyJSBlZmYuKSc7XG4gICAgICB0aGlzLnRwRHJpcFN1Yi50ZXh0Q29udGVudCA9ICdJbnN0YWxsZWQgXHUwMEI3IEN1dHMgd2FzdGUgJiBydW5vZmYgYnkgNzAlJztcbiAgICAgIHRoaXMuYnRuSW5zdGFsbERyaXAudGV4dENvbnRlbnQgPSAnSW5zdGFsbGVkJztcbiAgICAgIHRoaXMuYnRuSW5zdGFsbERyaXAuY2xhc3NMaXN0LmFkZCgnaW5zdGFsbGVkJyk7XG4gICAgICB0aGlzLmJ0bkluc3RhbGxEcmlwLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy50cERyaXBMYWJlbC50ZXh0Q29udGVudCA9ICdGdXJyb3cgSXJyaWdhdGlvbiAoNjUlIGVmZi4pJztcbiAgICAgIHRoaXMudHBEcmlwU3ViLnRleHRDb250ZW50ID0gJ1VwZ3JhZGUgdG8gRHJpcCAoOTIlIGVmZi4sIC03MCUgcnVub2ZmKSc7XG4gICAgICB0aGlzLmJ0bkluc3RhbGxEcmlwLnRleHRDb250ZW50ID0gYEluc3RhbGwgKCR7c3RhdGUuZHJpcEtpdHNBdmFpbGFibGV9IGxlZnQpYDtcbiAgICAgIHRoaXMuYnRuSW5zdGFsbERyaXAuY2xhc3NMaXN0LnJlbW92ZSgnaW5zdGFsbGVkJyk7XG4gICAgICB0aGlzLmJ0bkluc3RhbGxEcmlwLmRpc2FibGVkID0gc3RhdGUuZHJpcEtpdHNBdmFpbGFibGUgPD0gMDtcbiAgICB9XG5cbiAgICAvLyBGZXJ0aWxpemVyIHNsaWRlclxuICAgIGNvbnN0IGZlcnRSYXRlID0gc2VsZWN0ZWQuZmVydGlsaXplcktnUGVySGE7XG4gICAgY29uc3QgZmVydFRvdGFsID0gTWF0aC5yb3VuZChmZXJ0UmF0ZSAqIHNlbGVjdGVkLmFyZWFIYSk7XG4gICAgdGhpcy50cEZlcnRWYWwudGV4dENvbnRlbnQgPSBgJHtmZXJ0UmF0ZX0ga2cvaGFgO1xuICAgIGlmIChOdW1iZXIodGhpcy50cEZlcnRTbGlkZXIudmFsdWUpICE9PSBmZXJ0UmF0ZSkge1xuICAgICAgdGhpcy50cEZlcnRTbGlkZXIudmFsdWUgPSBTdHJpbmcoZmVydFJhdGUpO1xuICAgIH1cbiAgICB0aGlzLnRwRmVydFNsaWRlci5kaXNhYmxlZCA9IHN0YXRlLnBoYXNlICE9PSAncGxhbm5pbmcnO1xuICAgIGNvbnN0IGhpZ2hSdW5vZmYgPVxuICAgICAgZmVydFJhdGUgPj0gMjAgJiYgKCFzZWxlY3RlZC5oYXNEcmlwIHx8IHNlYXNvbi53ZWF0aGVyID09PSAnbW9uc29vbicgfHwgaXJyUmF0ZSA+PSA3MCk7XG4gICAgdGhpcy50cEZlcnRIaW50LmZpcnN0RWxlbWVudENoaWxkIS50ZXh0Q29udGVudCA9IGBUb3RhbDogJHtmZXJ0VG90YWx9IGtnIG9uICR7c2VsZWN0ZWQuYXJlYUhhLnRvRml4ZWQoMSl9IGhhYDtcbiAgICB0aGlzLnRwUnVub2ZmUmlzay50ZXh0Q29udGVudCA9XG4gICAgICBmZXJ0UmF0ZSA9PT0gMFxuICAgICAgICA/ICdSdW5vZmYgUmlzazogTm9uZSdcbiAgICAgICAgOiBoaWdoUnVub2ZmXG4gICAgICAgICAgPyAnUnVub2ZmIFJpc2s6IEhJR0gnXG4gICAgICAgICAgOiAnUnVub2ZmIFJpc2s6IExvdyc7XG4gICAgdGhpcy50cFJ1bm9mZlJpc2suc3R5bGUuY29sb3IgPSBoaWdoUnVub2ZmID8gJyNmMjVmNWMnIDogJyM2YWQ5N2InO1xuXG4gICAgLy8gQm90dG9tIEFjdGlvbiBCYXJcbiAgICBpZiAoc3RhdGUucGhhc2UgPT09ICdwbGFubmluZycpIHtcbiAgICAgIGNvbnN0IGlzQ29hcnNlID0gd2luZG93Lm1hdGNoTWVkaWE/LignKHBvaW50ZXI6IGNvYXJzZSknKS5tYXRjaGVzO1xuICAgICAgdGhpcy5odWRIaW50LnRleHRDb250ZW50ID0gaXNDb2Fyc2VcbiAgICAgICAgPyBgVGFwIGFueSB0ZXJyYWNlIFx1MDBCNyBQbGFubmVkIHdhdGVyOiAke3BsYW5uZWRUb3RhbH0gLyAke01hdGgucm91bmQoc3RhdGUuY2FuYWxXYXRlck0zKX0gbVx1MDBCMyBjYW5hbGBcbiAgICAgICAgOiBgQ2xpY2sgdGVycmFjZXMgKDFcdTIwMTM1KSBcdTAwQjcgUGxhbm5lZCB3YXRlcjogJHtwbGFubmVkVG90YWx9IC8gJHtNYXRoLnJvdW5kKHN0YXRlLmNhbmFsV2F0ZXJNMyl9IG1cdTAwQjMgY2FuYWxgO1xuICAgICAgdGhpcy5idG5SdW5TZWFzb24udGV4dENvbnRlbnQgPSBgUnVuIFNlYXNvbiAke3N0YXRlLnNlYXNvbkluZGV4ICsgMX1gO1xuICAgICAgdGhpcy5idG5SdW5TZWFzb24uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICB9IGVsc2UgaWYgKHN0YXRlLnBoYXNlID09PSAnc2ltdWxhdGluZycpIHtcbiAgICAgIHRoaXMuaHVkSGludC50ZXh0Q29udGVudCA9XG4gICAgICAgICdMaXZlIElvVCBUZWxlbWV0cnkgXHUwMEI3IEFkanVzdCBtXHUwMEIzL2hhIHNsaWRlciBvciB0YXAgQmFja3VwIFRhbmsgYW55dGltZSEnO1xuICAgICAgdGhpcy5idG5SdW5TZWFzb24udGV4dENvbnRlbnQgPSBzdGF0ZS5zaW1TcGVlZCA+IDEgPyAnU3BlZWQ6IDJcdTAwRDcnIDogJ1NwZWVkOiAxXHUwMEQ3JztcbiAgICAgIHRoaXMuYnRuUnVuU2Vhc29uLmRpc2FibGVkID0gZmFsc2U7XG4gICAgfVxuXG4gICAgLy8gU2Vhc29uIFJlcG9ydCBNb2RhbFxuICAgIGlmIChzdGF0ZS5waGFzZSA9PT0gJ3JlcG9ydCcgJiYgc3RhdGUubGFzdFJlcG9ydCAmJiBzdGF0ZS5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgY29uc3QgciA9IHN0YXRlLmxhc3RSZXBvcnQ7XG4gICAgICB0aGlzLnNtVGl0bGUudGV4dENvbnRlbnQgPSBgU2Vhc29uICR7ci5zZWFzb25JbmRleCArIDF9IEhhcnZlc3QgQ29tcGxldGVgO1xuICAgICAgdGhpcy5zbVN1Yi50ZXh0Q29udGVudCA9IGAke3Iuc2Vhc29uTmFtZX0gdGVsZW1ldHJ5IHN1bW1hcnlgO1xuICAgICAgdGhpcy5zbVlpZWxkLnRleHRDb250ZW50ID0gYCR7ci55aWVsZFRvbm5lcy50b0ZpeGVkKDEpfSB0YDtcbiAgICAgIHRoaXMuc21XdWUudGV4dENvbnRlbnQgPSBgJHtyLnd1ZUtnUGVyTTN9IGtnL21cdTAwQjNgO1xuICAgICAgdGhpcy5zbVJ1bm9mZi50ZXh0Q29udGVudCA9IGAke3IucnVub2ZmS2d9IGtnYDtcbiAgICAgIHRoaXMuc21Hdy50ZXh0Q29udGVudCA9IGAke3IuZ3JvdW5kd2F0ZXJEcmF3bk0zfSBtXHUwMEIzYDtcblxuICAgICAgY29uc3Qgbm90ZXM6IHN0cmluZ1tdID0gW107XG4gICAgICBpZiAoci5sZWd1bWVUZXJyYWNlc0NvdW50ID4gMCkge1xuICAgICAgICBub3Rlcy5wdXNoKGBcdTI3MTMgJHtyLmxlZ3VtZVRlcnJhY2VzQ291bnR9IHRlcnJhY2UocykgZ3JldyBNdW5nIExlZ3VtZXMsIHJlc3RvcmluZyArMzIga2cvaGEgc29pbCBuaXRyb2dlbiBuYXR1cmFsbHkuYCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBub3Rlcy5wdXNoKGBcdTIwMjIgVGlwOiBSb3RhdGUgTXVuZyBMZWd1bWVzIG9uIGEgZGVwbGV0ZWQgdGVycmFjZSBuZXh0IHNlYXNvbiB0byBmaXggbml0cm9nZW4gd2l0aG91dCBydW5vZmYuYCk7XG4gICAgICB9XG4gICAgICBpZiAoci53aWx0ZWRUZXJyYWNlTmFtZXMubGVuZ3RoID4gMCkge1xuICAgICAgICBub3Rlcy5wdXNoKGBcdTI2QTAgV2lsdCBEYW1hZ2U6ICR7ci53aWx0ZWRUZXJyYWNlTmFtZXMuam9pbignLCAnKX0gc3VmZmVyZWQgcGVybWFuZW50IC0yNSUgeWllbGQgbG9zcy5gKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIG5vdGVzLnB1c2goYFx1MjcxMyBaZXJvIHdpbHRlZCB0ZXJyYWNlcyB0aGlzIHNlYXNvbiFgKTtcbiAgICAgIH1cbiAgICAgIGlmIChyLnJ1bm9mZktnID4gMjUpIHtcbiAgICAgICAgbm90ZXMucHVzaChgXHUyMDIyIEhpZ2ggZmVydGlsaXplciBydW5vZmYgKCR7ci5ydW5vZmZLZ30ga2cpLiBMb3dlciBtXHUwMEIzL2hhIGR1cmluZyByYWluIG9yIGluc3RhbGwgRHJpcCBJcnJpZ2F0aW9uLmApO1xuICAgICAgfVxuICAgICAgbm90ZXMucHVzaChgXHUyMDIyICsxIERyaXAgSXJyaWdhdGlvbiBLaXQgYXdhcmRlZCBmb3IgU2Vhc29uICR7ci5zZWFzb25JbmRleCArIDJ9LmApO1xuICAgICAgdGhpcy5zbU5vdGVzLmlubmVySFRNTCA9IG5vdGVzLmpvaW4oJzxici8+Jyk7XG4gICAgICB0aGlzLmJ0bk5leHRTZWFzb24udGV4dENvbnRlbnQgPSBgUGxhbiBTZWFzb24gJHtyLnNlYXNvbkluZGV4ICsgMn1gO1xuICAgIH1cblxuICAgIC8vIEZpbmFsIDQtU2Vhc29uIEdhbWUgT3ZlciBNb2RhbFxuICAgIGlmIChzdGF0ZS5zY3JlZW4gPT09ICdnYW1lb3ZlcicpIHtcbiAgICAgIGNvbnN0IGdyYWRlID0gZ2V0U3VzdGFpbmFiaWxpdHlHcmFkZShzdGF0ZS5zdXN0YWluYWJpbGl0eVNjb3JlKTtcbiAgICAgIGNvbnN0IGF2Z1d1ZSA9XG4gICAgICAgIHN0YXRlLnRvdGFsV2F0ZXJVc2VkTTMgPiAxXG4gICAgICAgICAgPyBNYXRoLnJvdW5kKChzdGF0ZS50b3RhbFlpZWxkVG9ubmVzICogMTAwMCkgLyBzdGF0ZS50b3RhbFdhdGVyVXNlZE0zKVxuICAgICAgICAgIDogMDtcbiAgICAgIGNvbnN0IHdpbHRlZENvdW50ID0gc3RhdGUudGVycmFjZXMuZmlsdGVyKCh0KSA9PiB0LndpbHRQZW5hbHR5ID4gMCkubGVuZ3RoO1xuXG4gICAgICB0aGlzLmdvR3JhZGUudGV4dENvbnRlbnQgPSBncmFkZTtcbiAgICAgIHRoaXMuZ29TY29yZS50ZXh0Q29udGVudCA9IFN0cmluZyhzdGF0ZS5zdXN0YWluYWJpbGl0eVNjb3JlKTtcbiAgICAgIHRoaXMuZ29CZXN0LnRleHRDb250ZW50ID0gYFBlcnNvbmFsIEJlc3Q6ICR7c3RhdGUuYmVzdFNjb3JlfS8xMDAgXHUwMEI3ICR7c3RhdGUuYmVzdFlpZWxkLnRvRml4ZWQoMSl9IHRgO1xuICAgICAgdGhpcy5nb1lpZWxkLnRleHRDb250ZW50ID0gYCR7c3RhdGUudG90YWxZaWVsZFRvbm5lcy50b0ZpeGVkKDEpfSB0YDtcbiAgICAgIHRoaXMuZ29XdWUudGV4dENvbnRlbnQgPSBgJHthdmdXdWV9IGtnL21cdTAwQjNgO1xuICAgICAgdGhpcy5nb1J1bm9mZi50ZXh0Q29udGVudCA9IGAke01hdGgucm91bmQoc3RhdGUudG90YWxSdW5vZmZLZyl9IGtnYDtcbiAgICAgIHRoaXMuZ29Hdy50ZXh0Q29udGVudCA9IGAke01hdGgucm91bmQoc3RhdGUudG90YWxHcm91bmR3YXRlckRyYXduTTMpfSBtXHUwMEIzYDtcblxuICAgICAgY29uc3Qgc3VtbWFyeUxpbmVzID0gW1xuICAgICAgICBgXHUyMDIyIEhlYWx0aHkgVGVycmFjZXMgU3Vydml2aW5nIERyb3VnaHQ6ICR7c3RhdGUudGVycmFjZXMubGVuZ3RoIC0gd2lsdGVkQ291bnR9IC8gJHtzdGF0ZS50ZXJyYWNlcy5sZW5ndGh9YCxcbiAgICAgICAgYFx1MjAyMiBEcmlwIElycmlnYXRpb24gQ292ZXJhZ2U6ICR7c3RhdGUudGVycmFjZXMuZmlsdGVyKCh0KSA9PiB0Lmhhc0RyaXApLmxlbmd0aH0gLyAke3N0YXRlLnRlcnJhY2VzLmxlbmd0aH0gdGVycmFjZXNgLFxuICAgICAgICB3aWx0ZWRDb3VudCA9PT0gMFxuICAgICAgICAgID8gJ1x1MjcxMyBPdXRzdGFuZGluZyBkcm91Z2h0IHJlc2lsaWVuY2VcdTIwMTRldmVyeSB0ZXJyYWNlIGF2b2lkZWQgcGVybWFuZW50IHdpbHQgbG9zcyEnXG4gICAgICAgICAgOiBgXHUyNkEwICR7d2lsdGVkQ291bnR9IHRlcnJhY2Uocykgc3VmZmVyZWQgcGVybWFuZW50IHdpbHQgbG9zcyBkdXJpbmcgZHJ5IGNvbmRpdGlvbnMuYCxcbiAgICAgIF07XG4gICAgICB0aGlzLmdvTm90ZXMuaW5uZXJIVE1MID0gc3VtbWFyeUxpbmVzLmpvaW4oJzxici8+Jyk7XG4gICAgfVxuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQSxhQUFPLFVBQVUsV0FBVztBQUFBO0FBQUE7OztBQ0E1QixNQUFBQSxpQkFBbUI7OztBQzREbkIsTUFBTSwwQkFBMEI7QUFHaEMsTUFBTSxtQkFBbUIsb0JBQUksUUFBMkI7QUFFeEQsV0FBUyxnQkFBOEM7QUFDckQsV0FBUSxXQUErQztBQUFBLEVBQ3pEO0FBRUEsV0FBUyxnQkFDUCxTQUNBLElBQ1k7QUFDWixRQUFJLGlCQUFpQixJQUFJLE9BQU8sR0FBRztBQUNqQyxhQUFPLFFBQVEsT0FBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxJQUMzRDtBQUNBLFdBQU8sSUFBSSxRQUFXLENBQUMsU0FBUyxXQUFXO0FBQ3pDLFVBQUksVUFBVTtBQUNkLFlBQU0sUUFBUSxXQUFXLE1BQU07QUFDN0IsWUFBSSxRQUFTO0FBQ2Isa0JBQVU7QUFDVix5QkFBaUIsSUFBSSxPQUFPO0FBQzVCLGdCQUFRO0FBQUEsVUFDTjtBQUFBLFFBQ0Y7QUFDQSxlQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLE1BQzVDLEdBQUcsdUJBQXVCO0FBRTFCLGNBQVEsUUFBUSxFQUNiLEtBQUssRUFBRSxFQUNQO0FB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QkFBYztBQUNkLGVBQUcsS0FBSyxPQUFPLGFBQWEsQ0FBQztBQUFBLFVBQy9CO0FBQUEsUUFDRjtBQUFBLE1BQ0Y7QUFBQSxJQUNGLENBQUM7QUFFRCxVQUFNLE9BQU8sSUFBSSxlQUFBQyxRQUFPLEtBQUs7QUFBQSxNQUMzQixNQUFNLGVBQUFBLFFBQU87QUFBQSxNQUNiLFFBQVE7QUFBQSxNQUNSLE9BQU8sT0FBTztBQUFBLE1BQ2QsUUFBUSxPQUFPO0FBQUEsTUFDZixpQkFBaUI7QUFBQSxNQUNqQixPQUFPO0FBQUEsUUFDTCxNQUFNLGVBQUFBLFFBQU8sTUFBTTtBQUFBLFFBQ25CLFlBQVksZUFBQUEsUUFBTyxNQUFNO0FBQUEsTUFDM0I7QUFBQSxNQUNBLFFBQVE7QUFBQSxRQUNOLFdBQVc7QUFBQSxRQUNYLGNBQWM7QUFBQSxNQUNoQjtBQUFBLE1BQ0EsT0FBTyxDQUFDLFNBQVM7QUFBQSxJQUNuQixDQUFDO0FBR0QsU0FBSyxRQUFRLGlCQUFpQixvQkFBb0IsQ0FBQyxNQUFNO0FBQ3ZELFFBQUUsZUFBZTtBQUFBLElBQ25CLENBQUM7QUFFRCxVQUFNLGtCQUFrQixNQUFNO0FBQzVCLFVBQUksT0FBTyxNQUFNO0FBQ2YsZUFBTyxLQUFLLFFBQVE7QUFBQSxNQUN0QjtBQUFBLElBQ0Y7QUFFQSxXQUFPLE9BQU87QUFBQSxNQUNaO0FBQUEsTUFDQSxJQUFJLFNBQWlCO0FBQ25CLGNBQU0sUUFBUSxLQUFLLElBQUksR0FBRyxLQUFLLEtBQUssVUFBVSxJQUFJLENBQUM7QUFDbkQsY0FBTSxLQUFLLFVBQVU7QUFDckIsaUJBQVMsSUFBSSxHQUFHLElBQUksT0FBTyxLQUFLO0FBQzlCLHlCQUFlLE9BQU8sSUFBSSxZQUFZO0FBQUEsUUFDeEM7QUFDQSxXQUFHLEtBQUssT0FBTyxhQUFhLENBQUM7QUFDN0IsbUJBQVcsZUFBZTtBQUFBLE1BQzVCO0FBQUEsTUFDQSxRQUFRO0FBQ04sY0FBTSxTQUFTO0FBQUEsTUFDakI7QUFBQSxNQUNBLFNBQVM7QUFDUCxjQUFNLFNBQVM7QUFBQSxNQUNqQjtBQUFBLE1BQ0EsY0FBYztBQUFBLE1BQ2QsV0FBVztBQUFBLE1BQ1gsZUFBZTtBQUFBLE1BQ2Ysa0JBQWtCO0FBQUEsSUFDcEI7QUFFQSxPQUFHLEtBQUssT0FBTyxhQUFhLENBQUM7QUFBQSxFQUMvQjtBQUVBLE9BQUssVUFBVTsiLAogICJuYW1lcyI6IFsiaW1wb3J0X3BoYXNlciIsICJsb2FkZWQiLCAiUGhhc2VyIiwgIlBoYXNlciJdCn0K
