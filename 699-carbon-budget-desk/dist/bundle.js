(() => {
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

  // src/audio.ts
  var DeskAudio = class {
    mgr;
    loaded = false;
    bgmStarted = false;
    lastTickTime = 0;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.32,
        sfxVolume: 0.65,
        muteStorageKey: "carbon_budget_desk_muted"
      });
    }
    async unlockAndStart() {
      this.mgr.unlock();
      if (!this.loaded) {
        this.loaded = true;
        await this.mgr.load({
          ambient: "assets/audio/ambient_desk.mp3"
        });
      }
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm("ambient", { loop: true, volume: 0.34, fadeMs: 900 });
      }
    }
    isMuted() {
      return this.mgr.isMuted();
    }
    toggleMute() {
      this.mgr.unlock();
      const muted = this.mgr.toggleMute();
      if (!muted && !this.bgmStarted) {
        void this.unlockAndStart();
      }
      return muted;
    }
    playSliderTick(normalizedValue) {
      const now = performance.now();
      if (now - this.lastTickTime < 42) return;
      this.lastTickTime = now;
      const ctx = this.mgr.context;
      const dest = this.mgr.sfxGain;
      if (!ctx || !dest || this.mgr.isMuted()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      const freq = 320 + normalizedValue * 420;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 0.032);
      gain.gain.setValueAtTime(1e-4, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 5e-3);
      gain.gain.exponentialRampToValueAtTime(1e-4, t + 0.042);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.048);
    }
    playClick() {
      const ctx = this.mgr.context;
      const dest = this.mgr.sfxGain;
      if (!ctx || !dest || this.mgr.isMuted()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(640, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.055);
      gain.gain.setValueAtTime(1e-4, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 6e-3);
      gain.gain.exponentialRampToValueAtTime(1e-4, t + 0.06);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.065);
    }
    playStabilizedChime() {
      const ctx = this.mgr.context;
      const dest = this.mgr.sfxGain;
      if (!ctx || !dest || this.mgr.isMuted()) return;
      const t = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        const start = t + idx * 0.065;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(1e-4, start);
        gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(1e-4, start + 0.42);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(start);
        osc.stop(start + 0.45);
      });
    }
    playCrisisAlert(type) {
      const ctx = this.mgr.context;
      const dest = this.mgr.sfxGain;
      if (!ctx || !dest || this.mgr.isMuted()) return;
      const t = ctx.currentTime;
      if (type === "protest") {
        [0, 0.16].forEach((offset) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sawtooth";
          const filter = ctx.createBiquadFilter();
          filter.type = "lowpass";
          filter.frequency.setValueAtTime(1100, t + offset);
          osc.frequency.setValueAtTime(440, t + offset);
          osc.frequency.linearRampToValueAtTime(310, t + offset + 0.12);
          gain.gain.setValueAtTime(1e-4, t + offset);
          gain.gain.linearRampToValueAtTime(0.14, t + offset + 0.015);
          gain.gain.exponentialRampToValueAtTime(1e-4, t + offset + 0.14);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(dest);
          osc.start(t + offset);
          osc.stop(t + offset + 0.15);
        });
      } else if (type === "budget_cut") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(340, t);
        osc.frequency.exponentialRampToValueAtTime(115, t + 0.34);
        gain.gain.setValueAtTime(1e-4, t);
        gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(1e-4, t + 0.36);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t);
        osc.stop(t + 0.38);
      } else {
        const bufferSize = Math.floor(ctx.sampleRate * 0.32);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(950, t);
        filter.Q.setValueAtTime(1.4, t);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(1e-4, t + 0.32);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        noise.start(t);
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(260, t);
        osc.frequency.linearRampToValueAtTime(195, t + 0.28);
        og.gain.setValueAtTime(0.13, t);
        og.gain.exponentialRampToValueAtTime(1e-4, t + 0.3);
        osc.connect(og);
        og.connect(dest);
        osc.start(t);
        osc.stop(t + 0.32);
      }
    }
  };

  // src/sim.ts
  var START_YEAR = 2020;
  var SIM_START_YEAR = 2025;
  var END_YEAR = 2100;
  var YEAR_COUNT = END_YEAR - START_YEAR + 1;
  var TARGET_TEMP_C = 2;
  var IDEAL_TEMP_C = 1.5;
  var AFFORDABLE_COST = 185;
  var PROTEST_COST = 208;
  var LEVER_METADATA = [
    {
      id: "renewableSubsidies",
      label: "Renewable Subsidies",
      shortLabel: "Renewables",
      unit: "%",
      accent: "#22d3ee",
      summary: "Accelerates utility solar & wind buildout, displacing coal & gas.",
      tradeoff: "High spend drains Subsidy Reserve; running dry stalls installs."
    },
    {
      id: "gridEfficiency",
      label: "Grid Efficiency & Storage",
      shortLabel: "Grid & Storage",
      unit: "%",
      accent: "#34d399",
      summary: "Cuts transmission losses, smooths peaks & lowers power bills.",
      tradeoff: "Moderate budget cost; unlocks clean transit & renewable synergy."
    },
    {
      id: "reforestation",
      label: "Reforestation & Land Sinks",
      shortLabel: "Reforestation",
      unit: "%",
      accent: "#4ade80",
      summary: "Expands forest carbon sinks to draw down GtCO2 through 2100.",
      tradeoff: "Stored sinks face wildfire burn risk if warming stays > 2.3\xB0C."
    },
    {
      id: "transitElectrification",
      label: "Transit Electrification",
      shortLabel: "Transit EV",
      unit: "%",
      accent: "#818cf8",
      summary: "Shifts oil-powered transport onto the electric grid.",
      tradeoff: "Raises power bills & grid load unless paired with clean grid."
    },
    {
      id: "methaneCapture",
      label: "Methane & Industrial Abatement",
      shortLabel: "Methane Cut",
      unit: "%",
      accent: "#fbbf24",
      summary: "Rapidly cuts short-lived CH4 warming & heavy-industry leaks.",
      tradeoff: "Extreme levels (>75%) pass compliance costs to households."
    }
  ];
  var DEFAULT_LEVERS = {
    renewableSubsidies: 15,
    gridEfficiency: 15,
    reforestation: 10,
    transitElectrification: 10,
    methaneCapture: 10
  };
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  var ClimateSim = class {
    screen = "title";
    year = SIM_START_YEAR;
    running = false;
    speed = 2.6;
    // simulation years per real second
    levers = { ...DEFAULT_LEVERS };
    series = [];
    projectedTemp2100 = 3.2;
    currentTemp = 1.25;
    householdCost = 136;
    budgetReserve = 78;
    budgetDeltaPerYear = 0.2;
    netEmissionsNow = 40;
    cumulativeGtCO2 = 0;
    storedForestCarbonGt = 0;
    burnedForestCarbonGt = 0;
    protestPressure = 0;
    wildfireRisk = 0;
    renewablesStalledYears = 0;
    protestFlashTimer = 0;
    wildfireFlashTimer = 0;
    budgetFlashTimer = 0;
    crisisCount = 0;
    protestCount = 0;
    budgetCutCount = 0;
    wildfireCount = 0;
    stabilityStreakYears = 0;
    events = [];
    evaluation = null;
    nextEventId = 1;
    baselineTemps = [];
    costSampleSum = 0;
    costSampleCount = 0;
    minBudgetObserved = 78;
    lastWildfireYear = -999;
    lastProtestYear = -999;
    lastBudgetCutYear = -999;
    wasUnder2C = false;
    callbacks;
    constructor(callbacks = {}) {
      this.callbacks = callbacks;
      this.baselineTemps = this.computeBaselineTemps();
      this.recomputeProjection();
      this.pushEvent(
        "protest",
        "Desk Initialized \u2014 Baseline +3.2\xB0C",
        "Adjust the five policy levers to hold 2100 warming under 2.0\xB0C while keeping household power below $185/mo.",
        "positive"
      );
    }
    computeBaselineTemps() {
      const temps = [];
      let cumCO2 = 0;
      for (let i = 0; i < YEAR_COUNT; i++) {
        const yr = START_YEAR + i;
        const frac = i / (YEAR_COUNT - 1);
        const co2 = 39.5 + 6.5 * Math.sin(frac * Math.PI * 0.85) - 4 * Math.pow(frac, 2.2);
        cumCO2 += Math.max(20, co2);
        const methaneWarming = 0.28 * smoothstep(0, 1, frac);
        const temp = 1.15 + cumCO2 * 515e-6 + methaneWarming;
        temps.push(Number(temp.toFixed(3)));
      }
      return temps;
    }
    start() {
      this.screen = "playing";
      this.running = true;
      this.recomputeProjection();
    }
    reset(keepPlaying = true) {
      this.year = SIM_START_YEAR;
      this.running = keepPlaying;
      this.screen = keepPlaying ? "playing" : "title";
      this.levers = { ...DEFAULT_LEVERS };
      this.budgetReserve = 78;
      this.storedForestCarbonGt = 0;
      this.burnedForestCarbonGt = 0;
      this.protestPressure = 0;
      this.wildfireRisk = 0;
      this.renewablesStalledYears = 0;
      this.protestFlashTimer = 0;
      this.wildfireFlashTimer = 0;
      this.budgetFlashTimer = 0;
      this.crisisCount = 0;
      this.protestCount = 0;
      this.budgetCutCount = 0;
      this.wildfireCount = 0;
      this.stabilityStreakYears = 0;
      this.costSampleSum = 0;
      this.costSampleCount = 0;
      this.minBudgetObserved = 78;
      this.lastWildfireYear = -999;
      this.lastProtestYear = -999;
      this.lastBudgetCutYear = -999;
      this.wasUnder2C = false;
      this.evaluation = null;
      this.events = [];
      this.recomputeProjection();
      this.pushEvent(
        "protest",
        "Scenario Reset \u2014 Year 2025",
        "Baseline trajectory restored (+3.2\xB0C). Balance clean buildout, efficiency, and affordability.",
        "positive"
      );
    }
    setLever(id, value) {
      this.levers[id] = clamp(Math.round(value), 0, 100);
      this.recomputeProjection();
      const under2 = this.projectedTemp2100 < TARGET_TEMP_C;
      if (under2 && !this.wasUnder2C && this.screen === "playing") {
        this.callbacks.onStabilized?.();
      }
      this.wasUnder2C = under2;
    }
    applyPreset(preset) {
      if (preset === "baseline") {
        this.levers = { ...DEFAULT_LEVERS };
      } else if (preset === "balanced") {
        this.levers = {
          renewableSubsidies: 62,
          gridEfficiency: 76,
          reforestation: 52,
          transitElectrification: 68,
          methaneCapture: 68
        };
      } else if (preset === "sprint") {
        this.levers = {
          renewableSubsidies: 95,
          gridEfficiency: 25,
          reforestation: 85,
          transitElectrification: 90,
          methaneCapture: 85
        };
      }
      this.recomputeProjection();
    }
    toggleRunning() {
      if (this.screen === "gameover") return false;
      if (this.screen === "title") {
        this.start();
        return true;
      }
      this.running = !this.running;
      return this.running;
    }
    stepYears(years) {
      if (this.screen === "title") this.screen = "playing";
      if (this.screen === "gameover") return;
      const prevRunning = this.running;
      this.running = true;
      const steps = Math.max(1, Math.round(years * 10));
      const dt = years / this.speed / steps;
      for (let i = 0; i < steps; i++) {
        this.update(dt);
      }
      this.running = prevRunning;
    }
    recomputeProjection() {
      const ren = this.levers.renewableSubsidies / 100;
      const eff = this.levers.gridEfficiency / 100;
      const ref = this.levers.reforestation / 100;
      const ev = this.levers.transitElectrification / 100;
      const ch4 = this.levers.methaneCapture / 100;
      const stallFactor = this.renewablesStalledYears > 0 ? 0.42 : 1;
      const effectiveRen = ren * stallFactor;
      const series = [];
      let cumCO2 = this.burnedForestCarbonGt;
      let totalSinkBuilt = 0;
      const currentYearIdx = clamp(Math.floor(this.year - START_YEAR), 0, YEAR_COUNT - 1);
      for (let i = 0; i < YEAR_COUNT; i++) {
        const yr = START_YEAR + i;
        const t = i / (YEAR_COUNT - 1);
        const ramp = smoothstep(2023, 2068, yr);
        const fastRamp = smoothstep(2023, 2048, yr);
        const baseDemand = 590 + 330 * Math.pow(t, 0.85);
        const demandReduction = 1 - 0.24 * eff * ramp;
        const evEfficiencyGain = 1 - 0.085 * ev * ramp;
        const totalDemand = baseDemand * demandReduction * evEfficiencyGain;
        const renBase = 42 + 123 * Math.pow(t, 1.05);
        const renBoost = (355 * effectiveRen + 115 * effectiveRen * eff) * ramp;
        const renewables = clamp(renBase + renBoost, 40, totalDemand * 0.78);
        const nuclearHydro = 78 + (32 + 24 * eff) * Math.pow(t, 0.9);
        const remainingFossil = Math.max(12, totalDemand - renewables - nuclearHydro);
        const oilBaseShare = lerp(0.35, 0.29, t);
        const oilShare = clamp(oilBaseShare * (1 - 0.78 * ev * ramp), 0.05, 0.45);
        const oil = remainingFossil * oilShare;
        const coalBaseShare = lerp(0.36, 0.34, t);
        const coalDisplace = clamp(1 - (0.72 * effectiveRen + 0.38 * eff) * ramp, 0.06, 1);
        const coal = Math.max(4, (remainingFossil - oil) * coalBaseShare * coalDisplace);
        const gas = Math.max(6, remainingFossil - oil - coal);
        const totalEnergy = coal + oil + gas + nuclearHydro + renewables;
        const energyCO2 = coal * 0.095 + oil * 0.07 + gas * 0.052;
        const industrialCO2 = (6.6 - 0.9 * t) * (1 - 0.52 * ch4 * fastRamp);
        const burnPenalty = clamp(1 - this.burnedForestCarbonGt / 240, 0.35, 1);
        const forestSinkGt = 11.2 * ref * smoothstep(2025, 2060, yr) * burnPenalty;
        totalSinkBuilt += forestSinkGt * 0.012;
        const netEmissionsGt = energyCO2 + industrialCO2 - forestSinkGt;
        cumCO2 += netEmissionsGt;
        const ch4Baseline = 0.28 * smoothstep(0, 1, t);
        const ch4Reduction = 0.44 * ch4 * fastRamp;
        const temperatureC = clamp(
          1.15 + cumCO2 * 515e-6 + ch4Baseline - ch4Reduction,
          1.12,
          4.6
        );
        series.push({
          year: yr,
          coal: Number(coal.toFixed(1)),
          oil: Number(oil.toFixed(1)),
          gas: Number(gas.toFixed(1)),
          nuclearHydro: Number(nuclearHydro.toFixed(1)),
          renewables: Number(renewables.toFixed(1)),
          totalEnergy: Number(totalEnergy.toFixed(1)),
          netEmissionsGt: Number(netEmissionsGt.toFixed(2)),
          forestSinkGt: Number(forestSinkGt.toFixed(2)),
          temperatureC: Number(temperatureC.toFixed(3)),
          baselineTempC: this.baselineTemps[i]
        });
      }
      this.series = series;
      this.projectedTemp2100 = series[YEAR_COUNT - 1].temperatureC;
      const nowPt = series[currentYearIdx];
      this.currentTemp = nowPt.temperatureC;
      this.netEmissionsNow = nowPt.netEmissionsGt;
      this.cumulativeGtCO2 = Math.round(cumCO2);
      const dirtyGridFactor = clamp(1 - (0.55 * eff + 0.45 * effectiveRen), 0.15, 1);
      const evCostShock = ev * (14 + 54 * dirtyGridFactor);
      const methaneCostShock = Math.max(0, ch4 - 0.45) * 48 + ch4 * 12;
      const renSurcharge = Math.max(0, ren - 0.65) * 56;
      const refSurcharge = ref * 9;
      const effSavings = eff * 36 + effectiveRen * 16;
      const stallSurcharge = this.renewablesStalledYears > 0 ? 32 : 0;
      const rawCost = 136 + evCostShock + methaneCostShock + renSurcharge + refSurcharge + stallSurcharge - effSavings;
      this.householdCost = Math.round(clamp(rawCost, 88, 255));
      const renSpend = ren * 3.8 + Math.max(0, ren - 0.62) * 14.5;
      const effSpend = eff * 1.6;
      const refSpend = ref * 1.9;
      const evSpend = ev * 1.4;
      const ch4Spend = ch4 * 1.1;
      const fiscalInflow = 5.4 + eff * 2.7;
      this.budgetDeltaPerYear = Number(
        (fiscalInflow - (renSpend + effSpend + refSpend + evSpend + ch4Spend)).toFixed(2)
      );
      const heatStress = clamp((this.projectedTemp2100 - 2.05) / 1.15, 0, 1.2);
      const sinkExposure = clamp(ref * 0.85 + this.storedForestCarbonGt / 180 * 0.45, 0, 1.2);
      const targetRisk = clamp(heatStress * sinkExposure * 105, 0, 100);
      if (!this.running) {
        this.wildfireRisk = Math.round(targetRisk);
      }
      void totalSinkBuilt;
    }
    update(dtSeconds) {
      this.protestFlashTimer = Math.max(0, this.protestFlashTimer - dtSeconds);
      this.wildfireFlashTimer = Math.max(0, this.wildfireFlashTimer - dtSeconds);
      this.budgetFlashTimer = Math.max(0, this.budgetFlashTimer - dtSeconds);
      if (this.screen !== "playing" || !this.running) return;
      const dYears = dtSeconds * this.speed;
      this.year = Math.min(END_YEAR, this.year + dYears);
      const nowIdx = clamp(Math.floor(this.year - START_YEAR), 0, YEAR_COUNT - 1);
      const nowPt = this.series[nowIdx];
      this.storedForestCarbonGt = clamp(
        this.storedForestCarbonGt + nowPt.forestSinkGt * dYears * 0.45,
        0,
        360
      );
      this.costSampleSum += this.householdCost * dYears;
      this.costSampleCount += dYears;
      this.budgetReserve = clamp(
        this.budgetReserve + this.budgetDeltaPerYear * dYears,
        0,
        100
      );
      this.minBudgetObserved = Math.min(this.minBudgetObserved, this.budgetReserve);
      if (this.renewablesStalledYears > 0) {
        this.renewablesStalledYears = Math.max(0, this.renewablesStalledYears - dYears);
        if (this.budgetReserve >= 30 && this.renewablesStalledYears <= 0.1) {
          this.renewablesStalledYears = 0;
          this.pushEvent(
            "budget_cut",
            "Subsidy Reserve Restored",
            "Fiscal reserve recovered above 30%. Renewable installations resumed.",
            "resolved"
          );
        }
      }
      if (this.budgetReserve <= 6 && this.levers.renewableSubsidies >= 45 && this.renewablesStalledYears <= 0 && this.year - this.lastBudgetCutYear >= 7) {
        this.triggerBudgetCut();
      }
      if (this.householdCost > AFFORDABLE_COST) {
        const excess = this.householdCost - AFFORDABLE_COST;
        const rate = this.householdCost >= PROTEST_COST ? 18 + excess * 0.65 : 5 + excess * 0.35;
        this.protestPressure = clamp(this.protestPressure + rate * dYears, 0, 100);
      } else {
        this.protestPressure = clamp(this.protestPressure - 14 * dYears, 0, 100);
      }
      if (this.protestPressure >= 100 && this.year - this.lastProtestYear >= 6) {
        this.triggerProtest();
      }
      const ref = this.levers.reforestation / 100;
      const heatStress = clamp((this.projectedTemp2100 - 2.1) / 1.05, 0, 1.3);
      const sinkExposure = clamp(ref * 0.8 + this.storedForestCarbonGt / 150 * 0.5, 0, 1.2);
      const riskTarget = clamp(heatStress * sinkExposure * 108, 0, 100);
      this.wildfireRisk = clamp(
        lerp(this.wildfireRisk, riskTarget, clamp(dYears * 0.35, 0, 1)),
        0,
        100
      );
      if (this.wildfireRisk >= 68 && (this.storedForestCarbonGt >= 18 || this.levers.reforestation >= 45) && this.year - this.lastWildfireYear >= 9) {
        const excessRisk = (this.wildfireRisk - 62) * 0.035 * dYears;
        if (excessRisk > 0.08 || this.wildfireRisk >= 82) {
          this.triggerWildfire();
        }
      }
      if (this.projectedTemp2100 < TARGET_TEMP_C && this.householdCost <= AFFORDABLE_COST && this.budgetReserve >= 15 && this.renewablesStalledYears <= 0) {
        this.stabilityStreakYears += dYears;
      } else {
        this.stabilityStreakYears = Math.max(0, this.stabilityStreakYears - dYears * 0.5);
      }
      this.recomputeProjection();
      if (this.year >= END_YEAR) {
        this.finishSimulation();
      }
    }
    triggerProtest() {
      this.lastProtestYear = this.year;
      this.protestPressure = 32;
      this.protestFlashTimer = 2.6;
      this.crisisCount++;
      this.protestCount++;
      const rolled = [];
      if (this.levers.transitElectrification >= 25) {
        this.levers.transitElectrification = Math.max(0, this.levers.transitElectrification - 26);
        rolled.push("Transit EV -26%");
      }
      if (this.levers.methaneCapture >= 30) {
        this.levers.methaneCapture = Math.max(0, this.levers.methaneCapture - 22);
        rolled.push("Methane Cut -22%");
      }
      if (this.levers.renewableSubsidies >= 50) {
        this.levers.renewableSubsidies = Math.max(0, this.levers.renewableSubsidies - 20);
        rolled.push("Renewables -20%");
      }
      const detail = rolled.length > 0 ? `Power hit $${this.householdCost}/mo! Backlash forced rollbacks: ${rolled.join(", ")}.` : `Power hit $${this.householdCost}/mo! Public protests stalled policy momentum.`;
      this.recomputeProjection();
      const ev = this.pushEvent(
        "protest",
        `Public Backlash Protests (${Math.floor(this.year)})`,
        detail,
        "critical"
      );
      this.callbacks.onCrisis?.("protest", ev);
    }
    triggerBudgetCut() {
      this.lastBudgetCutYear = this.year;
      this.renewablesStalledYears = 8;
      this.budgetFlashTimer = 2.6;
      this.crisisCount++;
      this.budgetCutCount++;
      this.levers.renewableSubsidies = Math.max(20, this.levers.renewableSubsidies - 15);
      this.recomputeProjection();
      const ev = this.pushEvent(
        "budget_cut",
        `Emergency Budget Cuts (${Math.floor(this.year)})`,
        "Subsidy reserve ran dry! Renewable installations stalled for 8 yrs until reserves recover.",
        "critical"
      );
      this.callbacks.onCrisis?.("budget_cut", ev);
    }
    triggerWildfire() {
      this.lastWildfireYear = this.year;
      this.wildfireFlashTimer = 2.6;
      this.crisisCount++;
      this.wildfireCount++;
      const burned = Math.max(22, Math.round(this.storedForestCarbonGt * 0.38));
      this.storedForestCarbonGt = Math.max(0, this.storedForestCarbonGt - burned);
      this.burnedForestCarbonGt += burned;
      this.levers.reforestation = Math.max(10, this.levers.reforestation - 20);
      this.wildfireRisk = 35;
      this.recomputeProjection();
      const ev = this.pushEvent(
        "wildfire",
        `Megafire Carbon Release (${Math.floor(this.year)})`,
        `Extreme heat (+${this.projectedTemp2100.toFixed(2)}\xB0C) ignited forest sinks, burning ${burned} GtCO2!`,
        "critical"
      );
      this.callbacks.onCrisis?.("wildfire", ev);
    }
    pushEvent(type, title, detail, severity) {
      const ev = {
        id: this.nextEventId++,
        type,
        year: Math.floor(this.year),
        title,
        detail,
        severity
      };
      this.events.unshift(ev);
      if (this.events.length > 14) {
        this.events.pop();
      }
      return ev;
    }
    finishSimulation() {
      this.running = false;
      this.screen = "gameover";
      const avgCost = this.costSampleCount > 0 ? Math.round(this.costSampleSum / this.costSampleCount) : this.householdCost;
      const temp = this.projectedTemp2100;
      const under2 = temp < TARGET_TEMP_C;
      const affordable = avgCost <= AFFORDABLE_COST && this.householdCost <= PROTEST_COST;
      let score = 0;
      score += Math.round(clamp((3.2 - temp) / (3.2 - 1.5), 0, 1.15) * 550);
      score += Math.round(clamp((220 - avgCost) / (220 - 120), 0, 1.1) * 240);
      score += Math.round(clamp(this.budgetReserve / 60, 0, 1) * 150);
      score = Math.max(0, score - this.crisisCount * 95);
      let grade = "F";
      let victory = false;
      let headline = "Climate Target Missed";
      let subtext = "Warming exceeded 2.0\xB0C by 2100. Pair Grid Efficiency with Renewables and Methane Abatement earlier.";
      if (under2 && affordable && this.crisisCount === 0 && temp <= 1.75) {
        grade = "S";
        victory = true;
        headline = "Paris-Aligned Stabilization!";
        subtext = "Masterful systems modeling: sub-1.75\xB0C warming, affordable power, and zero policy crises.";
      } else if (under2 && affordable) {
        grade = this.crisisCount <= 1 ? "A" : "B";
        victory = true;
        headline = "Global Warming Held Under 2.0\xB0C";
        subtext = "Your policy mix stabilized 2100 warming safely under 2.0\xB0C while keeping household electricity affordable.";
      } else if (under2 && !affordable) {
        grade = "C";
        victory = false;
        headline = "Target Met, Affordability Strained";
        subtext = "You held warming under 2.0\xB0C, but high electricity bills triggered severe household strain. Boost Grid Efficiency!";
      } else if (temp < 2.35) {
        grade = "C";
        victory = false;
        headline = "Close \u2014 Warming Overshot 2.0\xB0C";
        subtext = "Emissions fell significantly, but late deployment or crises pushed 2100 above 2.0\xB0C.";
      }
      this.evaluation = {
        victory,
        grade,
        headline,
        subtext,
        finalTemp2100: Number(temp.toFixed(2)),
        avgHouseholdCost: avgCost,
        minBudget: Math.round(this.minBudgetObserved),
        totalCrises: this.crisisCount,
        cumulativeGtCO2: this.cumulativeGtCO2,
        score
      };
      this.callbacks.onGameOver?.(this.evaluation);
    }
    getScore() {
      if (this.evaluation) return this.evaluation.score;
      const tempBonus = Math.round(clamp((3.2 - this.projectedTemp2100) * 320, 0, 620));
      const costBonus = Math.round(clamp((215 - this.householdCost) * 2.5, 0, 240));
      const budgetBonus = Math.round(this.budgetReserve * 1.4);
      return Math.max(0, tempBonus + costBonus + budgetBonus - this.crisisCount * 85);
    }
    getSnapshot() {
      return {
        screen: this.screen,
        year: this.year,
        running: this.running,
        speed: this.speed,
        levers: { ...this.levers },
        series: this.series,
        projectedTemp2100: this.projectedTemp2100,
        currentTemp: this.currentTemp,
        householdCost: this.householdCost,
        budgetReserve: this.budgetReserve,
        budgetDeltaPerYear: this.budgetDeltaPerYear,
        netEmissionsNow: this.netEmissionsNow,
        cumulativeGtCO2: this.cumulativeGtCO2,
        storedForestCarbonGt: this.storedForestCarbonGt,
        burnedForestCarbonGt: this.burnedForestCarbonGt,
        protestPressure: this.protestPressure,
        wildfireRisk: this.wildfireRisk,
        renewablesStalledYears: this.renewablesStalledYears,
        protestFlashTimer: this.protestFlashTimer,
        wildfireFlashTimer: this.wildfireFlashTimer,
        budgetFlashTimer: this.budgetFlashTimer,
        under2C: this.projectedTemp2100 < TARGET_TEMP_C,
        affordable: this.householdCost <= AFFORDABLE_COST,
        crisisCount: this.crisisCount,
        protestCount: this.protestCount,
        budgetCutCount: this.budgetCutCount,
        wildfireCount: this.wildfireCount,
        stabilityStreakYears: this.stabilityStreakYears,
        events: this.events,
        evaluation: this.evaluation,
        score: this.getScore(),
        lives: Math.max(0, 3 - this.crisisCount)
      };
    }
  };

  // src/charts.ts
  function clamp2(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }
  function lerp2(a, b, t) {
    return a + (b - a) * t;
  }
  var DashboardCharts = class {
    energyCanvas;
    tempCanvas;
    tempDialCanvas;
    costGaugeCanvas;
    budgetGaugeCanvas;
    displaySeries = [];
    displayTemp2100 = 3.2;
    displayCost = 136;
    displayBudget = 78;
    hoverEnergyIdx = null;
    hoverTempIdx = null;
    constructor(elements) {
      this.energyCanvas = elements.energyCanvas;
      this.tempCanvas = elements.tempCanvas;
      this.tempDialCanvas = elements.tempDialCanvas;
      this.costGaugeCanvas = elements.costGaugeCanvas;
      this.budgetGaugeCanvas = elements.budgetGaugeCanvas;
      this.bindHover(this.energyCanvas, (idx) => {
        this.hoverEnergyIdx = idx;
      });
      this.bindHover(this.tempCanvas, (idx) => {
        this.hoverTempIdx = idx;
      });
    }
    bindHover(canvas, setter) {
      const updateFromClientX = (clientX) => {
        const rect = canvas.getBoundingClientRect();
        const padL = 44;
        const padR = 16;
        const x = clientX - rect.left;
        const plotW = Math.max(1, rect.width - padL - padR);
        const frac = clamp2((x - padL) / plotW, 0, 1);
        setter(Math.round(frac * (YEAR_COUNT - 1)));
      };
      canvas.addEventListener("pointermove", (e) => {
        updateFromClientX(e.clientX);
      });
      canvas.addEventListener("pointerleave", () => setter(null));
      canvas.addEventListener("pointerdown", (e) => {
        updateFromClientX(e.clientX);
      });
    }
    setupCanvas(canvas) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return null;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx, w: rect.width, h: rect.height };
    }
    render(snap, dt) {
      const smooth = clamp2(dt * 12, 0.08, 1);
      if (this.displaySeries.length !== snap.series.length) {
        this.displaySeries = snap.series.map((p) => ({ ...p }));
        this.displayTemp2100 = snap.projectedTemp2100;
        this.displayCost = snap.householdCost;
        this.displayBudget = snap.budgetReserve;
      } else {
        for (let i = 0; i < snap.series.length; i++) {
          const dst = this.displaySeries[i];
          const src = snap.series[i];
          dst.coal = lerp2(dst.coal, src.coal, smooth);
          dst.oil = lerp2(dst.oil, src.oil, smooth);
          dst.gas = lerp2(dst.gas, src.gas, smooth);
          dst.nuclearHydro = lerp2(dst.nuclearHydro, src.nuclearHydro, smooth);
          dst.renewables = lerp2(dst.renewables, src.renewables, smooth);
          dst.totalEnergy = lerp2(dst.totalEnergy, src.totalEnergy, smooth);
          dst.temperatureC = lerp2(dst.temperatureC, src.temperatureC, smooth);
          dst.netEmissionsGt = lerp2(dst.netEmissionsGt, src.netEmissionsGt, smooth);
          dst.forestSinkGt = lerp2(dst.forestSinkGt, src.forestSinkGt, smooth);
        }
        this.displayTemp2100 = lerp2(this.displayTemp2100, snap.projectedTemp2100, smooth);
        this.displayCost = lerp2(this.displayCost, snap.householdCost, smooth);
        this.displayBudget = lerp2(this.displayBudget, snap.budgetReserve, smooth);
      }
      this.drawEnergyChart(snap);
      this.drawTempChart(snap);
      this.drawTempDial(snap);
      this.drawCostGauge(snap);
      this.drawBudgetGauge(snap);
    }
    drawEnergyChart(snap) {
      const surface = this.setupCanvas(this.energyCanvas);
      if (!surface || this.displaySeries.length === 0) return;
      const { ctx, w, h } = surface;
      ctx.clearRect(0, 0, w, h);
      const padL = 44;
      const padR = 16;
      const padT = 14;
      const padB = 26;
      const plotW = Math.max(10, w - padL - padR);
      const plotH = Math.max(10, h - padT - padB);
      const maxY = 1e3;
      const xOf = (idx) => padL + idx / (YEAR_COUNT - 1) * plotW;
      const yOf = (val) => padT + plotH - clamp2(val / maxY, 0, 1) * plotH;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
      ctx.lineWidth = 1;
      ctx.font = '600 10px "SpaceMono", monospace';
      ctx.fillStyle = "#7c8da6";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let v = 0; v <= 1e3; v += 250) {
        const y = yOf(v);
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(w - padR, y);
        ctx.stroke();
        ctx.fillText(String(v), padL - 7, y);
      }
      const layers = [
        {
          key: "coal",
          label: "Coal",
          topColor: "rgba(100, 116, 139, 0.88)",
          botColor: "rgba(51, 65, 85, 0.82)",
          stroke: "#94a3b8"
        },
        {
          key: "oil",
          label: "Oil",
          topColor: "rgba(249, 115, 22, 0.84)",
          botColor: "rgba(194, 65, 12, 0.72)",
          stroke: "#fb923c"
        },
        {
          key: "gas",
          label: "Nat Gas",
          topColor: "rgba(250, 204, 21, 0.80)",
          botColor: "rgba(202, 138, 4, 0.65)",
          stroke: "#fde047"
        },
        {
          key: "nuclearHydro",
          label: "Nuclear/Hydro",
          topColor: "rgba(129, 140, 248, 0.84)",
          botColor: "rgba(79, 70, 229, 0.68)",
          stroke: "#a5b4fc"
        },
        {
          key: "renewables",
          label: "Renewables",
          topColor: "rgba(34, 211, 238, 0.90)",
          botColor: "rgba(16, 185, 129, 0.72)",
          stroke: "#67e8f9"
        }
      ];
      const prevTop = new Float32Array(YEAR_COUNT);
      const nextTop = new Float32Array(YEAR_COUNT);
      for (const layer of layers) {
        for (let i = 0; i < YEAR_COUNT; i++) {
          nextTop[i] = prevTop[i] + this.displaySeries[i][layer.key];
        }
        const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
        grad.addColorStop(0, layer.topColor);
        grad.addColorStop(1, layer.botColor);
        ctx.beginPath();
        ctx.moveTo(xOf(0), yOf(nextTop[0]));
        for (let i = 1; i < YEAR_COUNT; i++) {
          ctx.lineTo(xOf(i), yOf(nextTop[i]));
        }
        for (let i = YEAR_COUNT - 1; i >= 0; i--) {
          ctx.lineTo(xOf(i), yOf(prevTop[i]));
        }
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(xOf(0), yOf(nextTop[0]));
        for (let i = 1; i < YEAR_COUNT; i++) {
          ctx.lineTo(xOf(i), yOf(nextTop[i]));
        }
        ctx.strokeStyle = layer.stroke;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        prevTop.set(nextTop);
      }
      ctx.fillStyle = "#8fa3bf";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let yr = 2020; yr <= 2100; yr += 20) {
        const idx = yr - START_YEAR;
        const x = xOf(idx);
        ctx.fillText(String(yr), x, padT + plotH + 7);
      }
      const liveIdx = clamp2(snap.year - START_YEAR, 0, YEAR_COUNT - 1);
      const liveX = xOf(liveIdx);
      ctx.save();
      ctx.strokeStyle = "rgba(248, 250, 252, 0.72)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(liveX, padT);
      ctx.lineTo(liveX, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
      const yrLabel = String(Math.floor(snap.year));
      const pillW = 36;
      const pillX = clamp2(liveX - pillW / 2, padL, w - padR - pillW);
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(pillX, padT + 2, pillW, 15, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e0f2fe";
      ctx.font = '700 9px "SpaceMono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(yrLabel, pillX + pillW / 2, padT + 10);
      ctx.restore();
      if (snap.renewablesStalledYears > 0) {
        ctx.save();
        const bx = padL + 8;
        const by = padT + 22;
        ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
        ctx.strokeStyle = "rgba(248, 113, 113, 0.85)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(bx, by, 186, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fecaca";
        ctx.font = '700 10px "ChakraPetch", sans-serif';
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(
          `BUDGET CUT: RENEWABLES STALLED (${Math.ceil(snap.renewablesStalledYears)}y)`,
          bx + 7,
          by + 10
        );
        ctx.restore();
      }
      if (this.hoverEnergyIdx !== null) {
        const idx = clamp2(this.hoverEnergyIdx, 0, YEAR_COUNT - 1);
        const pt = snap.series[idx];
        const hx = xOf(idx);
        ctx.save();
        ctx.strokeStyle = "rgba(226, 232, 240, 0.55)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, padT);
        ctx.lineTo(hx, padT + plotH);
        ctx.stroke();
        const tipW = 132;
        const tipH = 88;
        const tipX = hx + 10 + tipW > w - padR ? hx - tipW - 10 : hx + 10;
        const tipY = padT + 8;
        ctx.fillStyle = "rgba(7, 13, 24, 0.94)";
        ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(tipX, tipY, tipW, tipH, 6);
        ctx.fill();
        ctx.stroke();
        ctx.font = '700 10px "SpaceMono", monospace';
        ctx.fillStyle = "#f8fafc";
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(`${pt.year} \u2022 ${Math.round(pt.totalEnergy)} EJ`, tipX + 8, tipY + 6);
        const rows = [
          ["Renew", pt.renewables, "#22d3ee"],
          ["Nuc/Hyd", pt.nuclearHydro, "#818cf8"],
          ["Gas", pt.gas, "#facc15"],
          ["Oil", pt.oil, "#fb923c"],
          ["Coal", pt.coal, "#94a3b8"]
        ];
        ctx.font = '600 9.5px "SpaceMono", monospace';
        rows.forEach(([name, val, col], rIdx) => {
          const ry = tipY + 21 + rIdx * 12.5;
          ctx.fillStyle = col;
          ctx.fillRect(tipX + 8, ry + 2, 6, 6);
          ctx.fillStyle = "#cbd5e1";
          ctx.textAlign = "left";
          ctx.fillText(name, tipX + 18, ry);
          ctx.textAlign = "right";
          ctx.fillStyle = "#f8fafc";
          ctx.fillText(`${Math.round(val)}`, tipX + tipW - 8, ry);
        });
        ctx.restore();
      }
    }
    drawTempChart(snap) {
      const surface = this.setupCanvas(this.tempCanvas);
      if (!surface || this.displaySeries.length === 0) return;
      const { ctx, w, h } = surface;
      ctx.clearRect(0, 0, w, h);
      const padL = 44;
      const padR = 54;
      const padT = 14;
      const padB = 24;
      const plotW = Math.max(10, w - padL - padR);
      const plotH = Math.max(10, h - padT - padB);
      const minT = 1;
      const maxT = 3.8;
      const xOf = (idx) => padL + idx / (YEAR_COUNT - 1) * plotW;
      const yOf = (temp) => padT + plotH - clamp2((temp - minT) / (maxT - minT), 0, 1) * plotH;
      const y2 = yOf(TARGET_TEMP_C);
      const y15 = yOf(IDEAL_TEMP_C);
      const bandGrad = ctx.createLinearGradient(0, y2, 0, y15);
      bandGrad.addColorStop(0, "rgba(34, 211, 238, 0.14)");
      bandGrad.addColorStop(1, "rgba(16, 185, 129, 0.18)");
      ctx.fillStyle = bandGrad;
      ctx.fillRect(padL, y2, plotW, y15 - y2);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
      ctx.lineWidth = 1;
      ctx.font = '600 10px "SpaceMono", monospace';
      ctx.fillStyle = "#7c8da6";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const degStep = plotH < 78 ? [1, 2, 3] : [1, 1.5, 2, 2.5, 3, 3.5];
      for (const deg of degStep) {
        const y = yOf(deg);
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(w - padR, y);
        ctx.stroke();
        ctx.fillText(`+${deg.toFixed(1)}\xB0`, padL - 6, y);
      }
      ctx.save();
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(padL, y2);
      ctx.lineTo(w - padR, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#22d3ee";
      ctx.font = '700 9.5px "ChakraPetch", sans-serif';
      ctx.textAlign = "left";
      ctx.fillText("2.0\xB0C TARGET", padL + 6, y2 - 8);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.42)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      for (let i = 0; i < YEAR_COUNT; i++) {
        const x = xOf(i);
        const y = yOf(this.displaySeries[i].baselineTempC);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      const baseEndY = yOf(this.displaySeries[YEAR_COUNT - 1].baselineTempC);
      ctx.fillStyle = "#94a3b8";
      ctx.font = '600 9px "SpaceMono", monospace';
      ctx.textAlign = "left";
      ctx.fillText("Base", w - padR + 5, baseEndY);
      ctx.restore();
      const endTemp = this.displayTemp2100;
      const lineColor = endTemp < 1.85 ? "#34d399" : endTemp < TARGET_TEMP_C ? "#22d3ee" : endTemp < 2.55 ? "#fbbf24" : "#f87171";
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(xOf(0), yOf(this.displaySeries[0].temperatureC));
      for (let i = 1; i < YEAR_COUNT; i++) {
        ctx.lineTo(xOf(i), yOf(this.displaySeries[i].temperatureC));
      }
      ctx.lineTo(xOf(YEAR_COUNT - 1), padT + plotH);
      ctx.lineTo(xOf(0), padT + plotH);
      ctx.closePath();
      const fillGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      fillGrad.addColorStop(
        0,
        endTemp < TARGET_TEMP_C ? "rgba(34, 211, 238, 0.22)" : "rgba(248, 113, 113, 0.20)"
      );
      fillGrad.addColorStop(1, "rgba(15, 23, 42, 0.0)");
      ctx.fillStyle = fillGrad;
      ctx.fill();
      ctx.beginPath();
      for (let i = 0; i < YEAR_COUNT; i++) {
        const x = xOf(i);
        const y = yOf(this.displaySeries[i].temperatureC);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2.6;
      ctx.shadowColor = lineColor;
      ctx.shadowBlur = 8;
      ctx.stroke();
      ctx.restore();
      const endY = clamp2(yOf(endTemp), padT + 8, padT + plotH - 8);
      ctx.fillStyle = lineColor;
      ctx.beginPath();
      ctx.arc(xOf(YEAR_COUNT - 1), endY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '700 11px "SpaceMono", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = lineColor;
      ctx.fillText(`+${endTemp.toFixed(2)}\xB0`, w - padR + 5, endY);
      const liveIdx = clamp2(Math.floor(snap.year - START_YEAR), 0, YEAR_COUNT - 1);
      const liveX = xOf(snap.year - START_YEAR);
      const liveY = yOf(this.displaySeries[liveIdx].temperatureC);
      ctx.save();
      ctx.strokeStyle = "rgba(248, 250, 252, 0.45)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(liveX, padT);
      ctx.lineTo(liveX, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(liveX, liveY, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#8fa3bf";
      ctx.font = '600 10px "SpaceMono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let yr = 2020; yr <= 2100; yr += 20) {
        ctx.fillText(String(yr), xOf(yr - START_YEAR), padT + plotH + 6);
      }
      if (this.hoverTempIdx !== null) {
        const idx = clamp2(this.hoverTempIdx, 0, YEAR_COUNT - 1);
        const pt = snap.series[idx];
        const hx = xOf(idx);
        const hy = yOf(this.displaySeries[idx].temperatureC);
        ctx.save();
        ctx.strokeStyle = "rgba(226, 232, 240, 0.5)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, padT);
        ctx.lineTo(hx, padT + plotH);
        ctx.stroke();
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(hx, hy, 3.5, 0, Math.PI * 2);
        ctx.fill();
        const label = `${pt.year}: +${pt.temperatureC.toFixed(2)}\xB0C (${pt.netEmissionsGt.toFixed(1)} Gt)`;
        ctx.font = '700 9.5px "SpaceMono", monospace';
        const tw = ctx.measureText(label).width + 14;
        const tx = clamp2(hx - tw / 2, padL + 2, w - padR - tw - 2);
        const ty = padT + 4;
        ctx.fillStyle = "rgba(7, 13, 24, 0.94)";
        ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
        ctx.beginPath();
        ctx.roundRect(tx, ty, tw, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f8fafc";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(label, tx + 7, ty + 9);
        ctx.restore();
      }
    }
    drawTempDial(snap) {
      const surface = this.setupCanvas(this.tempDialCanvas);
      if (!surface) return;
      const { ctx, w, h } = surface;
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h * 0.56;
      const r = Math.min(w * 0.34, h * 0.44);
      const startA = Math.PI * 0.84;
      const endA = Math.PI * 2.16;
      const sweep = endA - startA;
      const minT = 1.2;
      const maxT = 3.6;
      const frac = clamp2((this.displayTemp2100 - minT) / (maxT - minT), 0, 1);
      const targetFrac = (TARGET_TEMP_C - minT) / (maxT - minT);
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(4.5, r * 0.21);
      ctx.strokeStyle = "rgba(30, 41, 59, 0.95)";
      ctx.beginPath();
      ctx.arc(cx, cy, r, startA, endA);
      ctx.stroke();
      const color = this.displayTemp2100 < 1.85 ? "#34d399" : this.displayTemp2100 < TARGET_TEMP_C ? "#22d3ee" : this.displayTemp2100 < 2.55 ? "#fbbf24" : "#f87171";
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, startA, startA + sweep * frac);
      ctx.stroke();
      ctx.shadowBlur = 0;
      const tAngle = startA + sweep * targetFrac;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(tAngle) * (r - 4.5), cy + Math.sin(tAngle) * (r - 4.5));
      ctx.lineTo(cx + Math.cos(tAngle) * (r + 4.5), cy + Math.sin(tAngle) * (r + 4.5));
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = `700 ${Math.max(11, Math.round(r * 0.5))}px "SpaceMono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`+${this.displayTemp2100.toFixed(2)}\xB0`, cx, cy - 1);
      ctx.fillStyle = snap.under2C ? "#34d399" : "#94a3b8";
      ctx.font = '700 8.5px "ChakraPetch", sans-serif';
      ctx.textBaseline = "bottom";
      ctx.fillText(snap.under2C ? "UNDER 2.0\xB0C" : "2100 TARGET <2.0\xB0", cx, h - 1);
    }
    drawCostGauge(snap) {
      const surface = this.setupCanvas(this.costGaugeCanvas);
      if (!surface) return;
      const { ctx, w, h } = surface;
      ctx.clearRect(0, 0, w, h);
      const padX = 6;
      const barY = h * 0.48;
      const barH = 9;
      const barW = Math.max(20, w - padX * 2);
      const minC = 85;
      const maxC = 245;
      const frac = clamp2((this.displayCost - minC) / (maxC - minC), 0, 1);
      const threshFrac = (AFFORDABLE_COST - minC) / (maxC - minC);
      const protestFrac = (PROTEST_COST - minC) / (maxC - minC);
      const color = this.displayCost <= AFFORDABLE_COST ? "#34d399" : this.displayCost < PROTEST_COST ? "#fbbf24" : "#f87171";
      const compact = w < 125;
      ctx.font = `700 ${compact ? 11.5 : 13.5}px "SpaceMono", monospace`;
      ctx.fillStyle = color;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`$${Math.round(this.displayCost)}/mo`, padX, 2);
      if (!compact || snap.protestFlashTimer > 0) {
        ctx.font = '700 9px "ChakraPetch", sans-serif';
        ctx.textAlign = "right";
        ctx.fillStyle = snap.protestFlashTimer > 0 ? "#fca5a5" : "#94a3b8";
        ctx.fillText(
          snap.protestFlashTimer > 0 ? "PROTEST!" : this.displayCost <= AFFORDABLE_COST ? "AFFORDABLE" : "STRAIN",
          w - padX,
          4
        );
      }
      ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
      ctx.beginPath();
      ctx.roundRect(padX, barY, barW, barH, 5);
      ctx.fill();
      const px = padX + barW * protestFrac;
      ctx.fillStyle = "rgba(239, 68, 68, 0.25)";
      ctx.beginPath();
      ctx.roundRect(px, barY, padX + barW - px, barH, [0, 5, 5, 0]);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(padX, barY, Math.max(6, barW * frac), barH, 5);
      ctx.fill();
      const tx = padX + barW * threshFrac;
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(tx, barY - 2);
      ctx.lineTo(tx, barY + barH + 2);
      ctx.stroke();
      ctx.fillStyle = "#94a3b8";
      ctx.font = '600 8.5px "SpaceMono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("$185 max", tx, barY + barH + 3);
    }
    drawBudgetGauge(snap) {
      const surface = this.setupCanvas(this.budgetGaugeCanvas);
      if (!surface) return;
      const { ctx, w, h } = surface;
      ctx.clearRect(0, 0, w, h);
      const padX = 6;
      const barY = h * 0.48;
      const barH = 9;
      const barW = Math.max(20, w - padX * 2);
      const frac = clamp2(this.displayBudget / 100, 0, 1);
      const color = snap.renewablesStalledYears > 0 || this.displayBudget < 15 ? "#f87171" : this.displayBudget < 35 ? "#fbbf24" : "#38bdf8";
      ctx.font = '700 13.5px "SpaceMono", monospace';
      ctx.fillStyle = color;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${Math.round(this.displayBudget)}%`, padX, 2);
      const deltaSign = snap.budgetDeltaPerYear >= 0 ? "+" : "";
      ctx.font = '600 9.5px "SpaceMono", monospace';
      ctx.textAlign = "right";
      ctx.fillStyle = snap.budgetDeltaPerYear >= 0 ? "#34d399" : "#fbbf24";
      ctx.fillText(`${deltaSign}${snap.budgetDeltaPerYear.toFixed(1)}/y`, w - padX, 4);
      const segs = 10;
      const gap = 2.5;
      const segW = (barW - gap * (segs - 1)) / segs;
      const filledSegs = frac * segs;
      for (let i = 0; i < segs; i++) {
        const sx = padX + i * (segW + gap);
        const fillAmt = clamp2(filledSegs - i, 0, 1);
        ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
        ctx.beginPath();
        ctx.roundRect(sx, barY, segW, barH, 2.5);
        ctx.fill();
        if (fillAmt > 0.05) {
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.35 + 0.65 * fillAmt;
          ctx.beginPath();
          ctx.roundRect(sx, barY, segW * fillAmt, barH, 2.5);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      ctx.fillStyle = snap.renewablesStalledYears > 0 ? "#fca5a5" : "#94a3b8";
      ctx.font = '600 8.5px "ChakraPetch", sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(
        snap.renewablesStalledYears > 0 ? "STALLED \u2014 CUT SPEND" : "SUBSIDY RESERVE",
        padX,
        barY + barH + 3
      );
    }
  };

  // src/ui.ts
  var DeskUI = class {
    leversDom = /* @__PURE__ */ new Map();
    handlers;
    titleOverlay;
    evalModal;
    evalGrade;
    evalHeadline;
    evalSubtext;
    evalStats;
    yearDisplay;
    emissionsReadout;
    playBtn;
    muteBtn;
    tickerList;
    protestMeter;
    wildfireMeter;
    protestCard;
    budgetCard;
    wildfireBadge;
    objectiveStrip;
    lastEventTopId = -1;
    constructor(handlers) {
      this.handlers = handlers;
      this.titleOverlay = document.getElementById("title-overlay");
      this.evalModal = document.getElementById("eval-modal");
      this.evalGrade = document.getElementById("eval-grade");
      this.evalHeadline = document.getElementById("eval-headline");
      this.evalSubtext = document.getElementById("eval-subtext");
      this.evalStats = document.getElementById("eval-stats");
      this.yearDisplay = document.getElementById("year-display");
      this.emissionsReadout = document.getElementById("emissions-readout");
      this.playBtn = document.getElementById("btn-play");
      this.muteBtn = document.getElementById("btn-mute");
      this.tickerList = document.getElementById("ticker-list");
      this.protestMeter = document.getElementById("protest-meter-fill");
      this.wildfireMeter = document.getElementById("wildfire-meter-fill");
      this.protestCard = document.getElementById("gauge-cost-card");
      this.budgetCard = document.getElementById("gauge-budget-card");
      this.wildfireBadge = document.getElementById("wildfire-risk-val");
      this.objectiveStrip = document.getElementById("objective-strip");
      this.buildLeverDesk();
      this.bindControls();
    }
    buildLeverDesk() {
      const container = document.getElementById("levers-container");
      container.innerHTML = "";
      for (const meta of LEVER_METADATA) {
        const card = document.createElement("div");
        card.className = "lever-card";
        card.dataset.lever = meta.id;
        card.style.setProperty("--accent", meta.accent);
        card.innerHTML = `
        <div class="lever-head">
          <span class="lever-name">${meta.label}</span>
          <span class="lever-val" id="val-${meta.id}">0%</span>
        </div>
        <div class="slider-wrap">
          <div class="slider-track">
            <div class="slider-fill" id="fill-${meta.id}"></div>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value="10"
            class="lever-slider"
            id="slider-${meta.id}"
            aria-label="${meta.label}"
          />
        </div>
        <div class="lever-hint">${meta.tradeoff}</div>
      `;
        container.appendChild(card);
        const input = card.querySelector("input");
        const valEl = card.querySelector(".lever-val");
        const fillEl = card.querySelector(".slider-fill");
        input.addEventListener("input", () => {
          const v = Number(input.value);
          this.handlers.onLeverChange(meta.id, v);
        });
        this.leversDom.set(meta.id, { input, valEl, fillEl, cardEl: card });
      }
    }
    bindControls() {
      const startBtn = document.getElementById("btn-start");
      startBtn.addEventListener("click", () => this.handlers.onStart());
      this.titleOverlay.addEventListener("click", (e) => {
        if (e.target === this.titleOverlay) {
          this.handlers.onStart();
        }
      });
      this.playBtn.addEventListener("click", () => this.handlers.onToggleRun());
      document.getElementById("btn-step").addEventListener("click", () => {
        this.handlers.onStep();
      });
      document.getElementById("btn-reset").addEventListener("click", () => {
        this.handlers.onReset();
      });
      document.getElementById("btn-eval-restart").addEventListener("click", () => {
        this.handlers.onReset();
      });
      document.getElementById("btn-preset-balanced").addEventListener("click", () => {
        this.handlers.onPreset("balanced");
      });
      document.getElementById("btn-preset-sprint").addEventListener("click", () => {
        this.handlers.onPreset("sprint");
      });
      this.muteBtn.addEventListener("click", () => this.handlers.onToggleMute());
      const dismissObj = document.getElementById("btn-dismiss-obj");
      dismissObj?.addEventListener("click", () => {
        this.objectiveStrip.classList.add("hidden");
      });
    }
    syncMute(muted) {
      this.muteBtn.textContent = muted ? "SFX: OFF" : "SFX: ON";
      this.muteBtn.classList.toggle("muted", muted);
    }
    sync(snap) {
      const isTitle = snap.screen === "title";
      document.body.classList.toggle("on-title", isTitle);
      this.titleOverlay.classList.toggle("hidden", !isTitle);
      this.evalModal.classList.toggle("hidden", snap.screen !== "gameover");
      this.yearDisplay.textContent = String(Math.floor(snap.year));
      this.emissionsReadout.textContent = `${snap.netEmissionsNow.toFixed(1)} GtCO\u2082/yr`;
      this.playBtn.textContent = snap.running ? "PAUSE" : snap.year >= 2100 ? "DONE" : "RUN";
      this.playBtn.classList.toggle("active", snap.running);
      for (const meta of LEVER_METADATA) {
        const dom = this.leversDom.get(meta.id);
        if (!dom) continue;
        const val = snap.levers[meta.id];
        if (Number(dom.input.value) !== val) {
          dom.input.value = String(val);
        }
        dom.valEl.textContent = `${val}%`;
        dom.fillEl.style.width = `${val}%`;
        const isStalled = meta.id === "renewableSubsidies" && snap.renewablesStalledYears > 0;
        const isWildfireFlash = meta.id === "reforestation" && snap.wildfireFlashTimer > 0;
        const isProtestFlash = (meta.id === "transitElectrification" || meta.id === "methaneCapture") && snap.protestFlashTimer > 0;
        dom.cardEl.classList.toggle("alert-pulse", isStalled || isWildfireFlash || isProtestFlash);
      }
      this.protestMeter.style.width = `${Math.round(snap.protestPressure)}%`;
      this.wildfireMeter.style.width = `${Math.round(snap.wildfireRisk)}%`;
      this.wildfireBadge.textContent = `${Math.round(snap.wildfireRisk)}%`;
      this.wildfireBadge.style.color = snap.wildfireRisk >= 65 ? "#f87171" : snap.wildfireRisk >= 35 ? "#fbbf24" : "#34d399";
      this.protestCard.classList.toggle(
        "crisis-flash",
        snap.protestFlashTimer > 0 || snap.householdCost > AFFORDABLE_COST
      );
      this.budgetCard.classList.toggle(
        "crisis-flash",
        snap.budgetFlashTimer > 0 || snap.renewablesStalledYears > 0
      );
      const topId = snap.events.length > 0 ? snap.events[0].id : -1;
      if (topId !== this.lastEventTopId) {
        this.lastEventTopId = topId;
        this.renderTicker(snap);
      }
      if (snap.screen === "gameover" && snap.evaluation) {
        const ev = snap.evaluation;
        this.evalGrade.textContent = ev.grade;
        this.evalGrade.dataset.grade = ev.grade;
        this.evalHeadline.textContent = ev.headline;
        this.evalSubtext.textContent = ev.subtext;
        this.evalStats.innerHTML = `
        <div class="eval-stat"><span>2100 Warming</span><strong style="color:${ev.finalTemp2100 < 2 ? "#34d399" : "#f87171"}">+${ev.finalTemp2100.toFixed(2)}\xB0C</strong></div>
        <div class="eval-stat"><span>Avg Power Bill</span><strong style="color:${ev.avgHouseholdCost <= 185 ? "#34d399" : "#fbbf24"}">$${ev.avgHouseholdCost}/mo</strong></div>
        <div class="eval-stat"><span>Policy Crises</span><strong>${ev.totalCrises}</strong></div>
        <div class="eval-stat"><span>Desk Score</span><strong style="color:#22d3ee">${ev.score}</strong></div>
      `;
      }
    }
    renderTicker(snap) {
      this.tickerList.innerHTML = "";
      for (const ev of snap.events.slice(0, 6)) {
        const item = document.createElement("div");
        item.className = `ticker-item sev-${ev.severity}`;
        item.innerHTML = `
        <div class="ticker-head">
          <span class="ticker-yr">${ev.year}</span>
          <span class="ticker-title">${ev.title}</span>
        </div>
        <div class="ticker-detail">${ev.detail}</div>
      `;
        this.tickerList.appendChild(item);
      }
    }
  };

  // src/main.ts
  function init() {
    const audio = new DeskAudio();
    const sim = new ClimateSim({
      onCrisis: (type) => {
        audio.playCrisisAlert(type);
        if (typeof navigator !== "undefined" && navigator.vibrate) {
          navigator.vibrate(25);
        }
      },
      onStabilized: () => {
        audio.playStabilizedChime();
      },
      onGameOver: (summary) => {
        if (summary.victory) {
          audio.playStabilizedChime();
        } else {
          audio.playCrisisAlert("budget_cut");
        }
      }
    });
    const charts = new DashboardCharts({
      energyCanvas: document.getElementById("energy-chart-canvas"),
      tempCanvas: document.getElementById("temp-chart-canvas"),
      tempDialCanvas: document.getElementById("temp-dial-canvas"),
      costGaugeCanvas: document.getElementById("cost-gauge-canvas"),
      budgetGaugeCanvas: document.getElementById("budget-gauge-canvas")
    });
    const ui = new DeskUI({
      onStart: () => {
        void audio.unlockAndStart();
        audio.playClick();
        sim.start();
        syncAll(0.016);
      },
      onToggleRun: () => {
        void audio.unlockAndStart();
        audio.playClick();
        sim.toggleRunning();
        syncAll(0.016);
      },
      onStep: () => {
        void audio.unlockAndStart();
        audio.playClick();
        sim.stepYears(5);
        syncAll(0.016);
      },
      onReset: () => {
        void audio.unlockAndStart();
        audio.playClick();
        sim.reset(true);
        syncAll(0.016);
      },
      onPreset: (preset) => {
        void audio.unlockAndStart();
        audio.playClick();
        if (sim.screen === "title") sim.start();
        sim.applyPreset(preset);
        syncAll(0.016);
      },
      onToggleMute: () => {
        const muted = audio.toggleMute();
        ui.syncMute(muted);
      },
      onLeverChange: (id, value) => {
        void audio.unlockAndStart();
        if (sim.screen === "title") sim.start();
        sim.setLever(id, value);
        audio.playSliderTick(value / 100);
        syncAll(0.016);
      }
    });
    ui.syncMute(audio.isMuted());
    window.addEventListener("keydown", (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.code === "Space") {
        e.preventDefault();
        void audio.unlockAndStart();
        if (sim.screen === "title") {
          sim.start();
        } else {
          sim.toggleRunning();
        }
        audio.playClick();
        syncAll(0.016);
      } else if (e.key === "r" || e.key === "R") {
        sim.reset(true);
        audio.playClick();
        syncAll(0.016);
      } else if (e.key === "m" || e.key === "M") {
        ui.syncMute(audio.toggleMute());
      }
    });
    const gameHandle = {
      state: {
        screen: sim.screen,
        score: sim.getScore(),
        lives: 3,
        player: {
          year: sim.year,
          projectedTemp2100: sim.projectedTemp2100,
          householdCost: sim.householdCost,
          budgetReserve: sim.budgetReserve,
          under2C: sim.projectedTemp2100 < 2
        },
        levers: { ...sim.levers },
        crisisCount: sim.crisisCount,
        running: sim.running
      },
      sim(seconds) {
        const steps = Math.max(1, Math.ceil(seconds / 0.05));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          sim.update(dt);
        }
        syncAll(0.05);
      },
      pause() {
        sim.running = false;
        syncAll(0.016);
      },
      resume() {
        if (sim.screen === "title") sim.start();
        else sim.running = true;
        syncAll(0.016);
      },
      start() {
        sim.start();
        syncAll(0.016);
      },
      reset() {
        sim.reset(true);
        syncAll(0.016);
      },
      setLever(id, value) {
        sim.setLever(id, value);
        syncAll(0.016);
      }
    };
    window.game = gameHandle;
    function updateHandle() {
      const snap = sim.getSnapshot();
      gameHandle.state.screen = snap.screen;
      gameHandle.state.score = snap.score;
      gameHandle.state.lives = snap.lives;
      gameHandle.state.player = {
        year: Math.round(snap.year * 10) / 10,
        projectedTemp2100: Number(snap.projectedTemp2100.toFixed(2)),
        householdCost: snap.householdCost,
        budgetReserve: Math.round(snap.budgetReserve),
        under2C: snap.under2C
      };
      gameHandle.state.levers = { ...snap.levers };
      gameHandle.state.crisisCount = snap.crisisCount;
      gameHandle.state.running = snap.running;
    }
    function syncAll(dt) {
      const snap = sim.getSnapshot();
      ui.sync(snap);
      charts.render(snap, dt);
      updateHandle();
    }
    let lastTs = performance.now();
    function frame(ts) {
      const dt = Math.min(0.1, Math.max(1e-3, (ts - lastTs) / 1e3));
      lastTs = ts;
      sim.update(dt);
      syncAll(dt);
      requestAnimationFrame(frame);
    }
    const ready = document.fonts ? document.fonts.ready : Promise.resolve();
    ready.then(() => {
      syncAll(0.016);
      requestAnimationFrame(frame);
    });
    window.addEventListener("resize", () => {
      syncAll(0.016);
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvc2ltLnRzIiwgIi4uL3NyYy9jaGFydHMudHMiLCAiLi4vc3JjL3VpLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5pbXBvcnQgdHlwZSB7IENyaXNpc1R5cGUgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNsYXNzIERlc2tBdWRpbyB7XG4gIHByaXZhdGUgbWdyOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGxhc3RUaWNrVGltZSA9IDA7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5tZ3IgPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAuMzIsXG4gICAgICBzZnhWb2x1bWU6IDAuNjUsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ2NhcmJvbl9idWRnZXRfZGVza19tdXRlZCcsXG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgdW5sb2NrQW5kU3RhcnQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5tZ3IudW5sb2NrKCk7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkge1xuICAgICAgdGhpcy5sb2FkZWQgPSB0cnVlO1xuICAgICAgYXdhaXQgdGhpcy5tZ3IubG9hZCh7XG4gICAgICAgIGFtYmllbnQ6ICdhc3NldHMvYXVkaW8vYW1iaWVudF9kZXNrLm1wMycsXG4gICAgICB9KTtcbiAgICB9XG4gICAgaWYgKCF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLm1nci5wbGF5QmdtKCdhbWJpZW50JywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMzQsIGZhZGVNczogOTAwIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLm1nci5pc011dGVkKCk7XG4gIH1cblxuICBwdWJsaWMgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICB0aGlzLm1nci51bmxvY2soKTtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMubWdyLnRvZ2dsZU11dGUoKTtcbiAgICBpZiAoIW11dGVkICYmICF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHZvaWQgdGhpcy51bmxvY2tBbmRTdGFydCgpO1xuICAgIH1cbiAgICByZXR1cm4gbXV0ZWQ7XG4gIH1cblxuICBwdWJsaWMgcGxheVNsaWRlclRpY2sobm9ybWFsaXplZFZhbHVlOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBub3cgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICBpZiAobm93IC0gdGhpcy5sYXN0VGlja1RpbWUgPCA0MikgcmV0dXJuO1xuICAgIHRoaXMubGFzdFRpY2tUaW1lID0gbm93O1xuICAgIGNvbnN0IGN0eCA9IHRoaXMubWdyLmNvbnRleHQ7XG4gICAgY29uc3QgZGVzdCA9IHRoaXMubWdyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIWRlc3QgfHwgdGhpcy5tZ3IuaXNNdXRlZCgpKSByZXR1cm47XG5cbiAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgIGNvbnN0IGZyZXEgPSAzMjAgKyBub3JtYWxpemVkVmFsdWUgKiA0MjA7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmcmVxLCB0KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoZnJlcSAqIDEuMTIsIHQgKyAwLjAzMik7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDAxLCB0KTtcbiAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4wOSwgdCArIDAuMDA1KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIHQgKyAwLjA0Mik7XG5cbiAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3QoZGVzdCk7XG4gICAgb3NjLnN0YXJ0KHQpO1xuICAgIG9zYy5zdG9wKHQgKyAwLjA0OCk7XG4gIH1cblxuICBwdWJsaWMgcGxheUNsaWNrKCk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMubWdyLmNvbnRleHQ7XG4gICAgY29uc3QgZGVzdCA9IHRoaXMubWdyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIWRlc3QgfHwgdGhpcy5tZ3IuaXNNdXRlZCgpKSByZXR1cm47XG5cbiAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAnc2luZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg2NDAsIHQpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSg0MjAsIHQgKyAwLjA1NSk7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDAxLCB0KTtcbiAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4xNCwgdCArIDAuMDA2KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIHQgKyAwLjA2KTtcblxuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChkZXN0KTtcbiAgICBvc2Muc3RhcnQodCk7XG4gICAgb3NjLnN0b3AodCArIDAuMDY1KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5U3RhYmlsaXplZENoaW1lKCk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMubWdyLmNvbnRleHQ7XG4gICAgY29uc3QgZGVzdCA9IHRoaXMubWdyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIWRlc3QgfHwgdGhpcy5tZ3IuaXNNdXRlZCgpKSByZXR1cm47XG5cbiAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IG5vdGVzID0gWzUyMy4yNSwgNjU5LjI1LCA3ODMuOTksIDEwNDYuNV07IC8vIEM1IEU1IEc1IEM2XG4gICAgbm90ZXMuZm9yRWFjaCgoZnJlcSwgaWR4KSA9PiB7XG4gICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICAgIGNvbnN0IHN0YXJ0ID0gdCArIGlkeCAqIDAuMDY1O1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmcmVxLCBzdGFydCk7XG4gICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDAxLCBzdGFydCk7XG4gICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4xMSwgc3RhcnQgKyAwLjAyKTtcbiAgICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAwMSwgc3RhcnQgKyAwLjQyKTtcbiAgICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGRlc3QpO1xuICAgICAgb3NjLnN0YXJ0KHN0YXJ0KTtcbiAgICAgIG9zYy5zdG9wKHN0YXJ0ICsgMC40NSk7XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheUNyaXNpc0FsZXJ0KHR5cGU6IENyaXNpc1R5cGUpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1nci5jb250ZXh0O1xuICAgIGNvbnN0IGRlc3QgPSB0aGlzLm1nci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFkZXN0IHx8IHRoaXMubWdyLmlzTXV0ZWQoKSkgcmV0dXJuO1xuXG4gICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBpZiAodHlwZSA9PT0gJ3Byb3Rlc3QnKSB7XG4gICAgICAvLyBVcmdlbnQgZHVhbC1wdWxzZSB3YXJuaW5nIHRvbmVcbiAgICAgIFswLCAwLjE2XS5mb3JFYWNoKChvZmZzZXQpID0+IHtcbiAgICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIG9zYy50eXBlID0gJ3Nhd3Rvb3RoJztcbiAgICAgICAgY29uc3QgZmlsdGVyID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgICAgICBmaWx0ZXIudHlwZSA9ICdsb3dwYXNzJztcbiAgICAgICAgZmlsdGVyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxMTAwLCB0ICsgb2Zmc2V0KTtcbiAgICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg0NDAsIHQgKyBvZmZzZXQpO1xuICAgICAgICBvc2MuZnJlcXVlbmN5LmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDMxMCwgdCArIG9mZnNldCArIDAuMTIpO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDAxLCB0ICsgb2Zmc2V0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMTQsIHQgKyBvZmZzZXQgKyAwLjAxNSk7XG4gICAgICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAwMSwgdCArIG9mZnNldCArIDAuMTQpO1xuICAgICAgICBvc2MuY29ubmVjdChmaWx0ZXIpO1xuICAgICAgICBmaWx0ZXIuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KGRlc3QpO1xuICAgICAgICBvc2Muc3RhcnQodCArIG9mZnNldCk7XG4gICAgICAgIG9zYy5zdG9wKHQgKyBvZmZzZXQgKyAwLjE1KTtcbiAgICAgIH0pO1xuICAgIH0gZWxzZSBpZiAodHlwZSA9PT0gJ2J1ZGdldF9jdXQnKSB7XG4gICAgICAvLyBEZXNjZW5kaW5nIGZpc2NhbCBwb3dlci1kb3duIHRvbmVcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIG9zYy50eXBlID0gJ3RyaWFuZ2xlJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMzQwLCB0KTtcbiAgICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgxMTUsIHQgKyAwLjM0KTtcbiAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMDEsIHQpO1xuICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMTgsIHQgKyAwLjAyKTtcbiAgICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAwMSwgdCArIDAuMzYpO1xuICAgICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoZGVzdCk7XG4gICAgICBvc2Muc3RhcnQodCk7XG4gICAgICBvc2Muc3RvcCh0ICsgMC4zOCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIFdpbGRmaXJlOiBmaWx0ZXJlZCBub2lzZSBjcmFja2xlICsgbG93IHdhcm5pbmcgY2hpbWVcbiAgICAgIGNvbnN0IGJ1ZmZlclNpemUgPSBNYXRoLmZsb29yKGN0eC5zYW1wbGVSYXRlICogMC4zMik7XG4gICAgICBjb25zdCBidWZmZXIgPSBjdHguY3JlYXRlQnVmZmVyKDEsIGJ1ZmZlclNpemUsIGN0eC5zYW1wbGVSYXRlKTtcbiAgICAgIGNvbnN0IGRhdGEgPSBidWZmZXIuZ2V0Q2hhbm5lbERhdGEoMCk7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGJ1ZmZlclNpemU7IGkrKykge1xuICAgICAgICBkYXRhW2ldID0gKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBNYXRoLmV4cCgtaSAvIChidWZmZXJTaXplICogMC40NSkpO1xuICAgICAgfVxuICAgICAgY29uc3Qgbm9pc2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBub2lzZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBjb25zdCBmaWx0ZXIgPSBjdHguY3JlYXRlQmlxdWFkRmlsdGVyKCk7XG4gICAgICBmaWx0ZXIudHlwZSA9ICdiYW5kcGFzcyc7XG4gICAgICBmaWx0ZXIuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDk1MCwgdCk7XG4gICAgICBmaWx0ZXIuUS5zZXRWYWx1ZUF0VGltZSgxLjQsIHQpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4yMiwgdCk7XG4gICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIHQgKyAwLjMyKTtcbiAgICAgIG5vaXNlLmNvbm5lY3QoZmlsdGVyKTtcbiAgICAgIGZpbHRlci5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGRlc3QpO1xuICAgICAgbm9pc2Uuc3RhcnQodCk7XG5cbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBjb25zdCBvZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMjYwLCB0KTtcbiAgICAgIG9zYy5mcmVxdWVuY3kubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMTk1LCB0ICsgMC4yOCk7XG4gICAgICBvZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMTMsIHQpO1xuICAgICAgb2cuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAwMSwgdCArIDAuMyk7XG4gICAgICBvc2MuY29ubmVjdChvZyk7XG4gICAgICBvZy5jb25uZWN0KGRlc3QpO1xuICAgICAgb3NjLnN0YXJ0KHQpO1xuICAgICAgb3NjLnN0b3AodCArIDAuMzIpO1xuICAgIH1cbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHtcbiAgQ3Jpc2lzRXZlbnQsXG4gIENyaXNpc1R5cGUsXG4gIEVuZXJneVllYXJQb2ludCxcbiAgRXZhbHVhdGlvblN1bW1hcnksXG4gIExldmVySWQsXG4gIExldmVyTWV0YSxcbiAgUG9saWN5TGV2ZXJzLFxuICBTaW1TbmFwc2hvdCxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBTVEFSVF9ZRUFSID0gMjAyMDtcbmV4cG9ydCBjb25zdCBTSU1fU1RBUlRfWUVBUiA9IDIwMjU7XG5leHBvcnQgY29uc3QgRU5EX1lFQVIgPSAyMTAwO1xuZXhwb3J0IGNvbnN0IFlFQVJfQ09VTlQgPSBFTkRfWUVBUiAtIFNUQVJUX1lFQVIgKyAxOyAvLyA4MSBwb2ludHNcblxuZXhwb3J0IGNvbnN0IFRBUkdFVF9URU1QX0MgPSAyLjA7XG5leHBvcnQgY29uc3QgSURFQUxfVEVNUF9DID0gMS41O1xuZXhwb3J0IGNvbnN0IEFGRk9SREFCTEVfQ09TVCA9IDE4NTsgLy8gJC9tbyB0aHJlc2hvbGRcbmV4cG9ydCBjb25zdCBQUk9URVNUX0NPU1QgPSAyMDg7IC8vICQvbW8gY3JpdGljYWwgc3Bpa2VcblxuZXhwb3J0IGNvbnN0IExFVkVSX01FVEFEQVRBOiBMZXZlck1ldGFbXSA9IFtcbiAge1xuICAgIGlkOiAncmVuZXdhYmxlU3Vic2lkaWVzJyxcbiAgICBsYWJlbDogJ1JlbmV3YWJsZSBTdWJzaWRpZXMnLFxuICAgIHNob3J0TGFiZWw6ICdSZW5ld2FibGVzJyxcbiAgICB1bml0OiAnJScsXG4gICAgYWNjZW50OiAnIzIyZDNlZScsXG4gICAgc3VtbWFyeTogJ0FjY2VsZXJhdGVzIHV0aWxpdHkgc29sYXIgJiB3aW5kIGJ1aWxkb3V0LCBkaXNwbGFjaW5nIGNvYWwgJiBnYXMuJyxcbiAgICB0cmFkZW9mZjogJ0hpZ2ggc3BlbmQgZHJhaW5zIFN1YnNpZHkgUmVzZXJ2ZTsgcnVubmluZyBkcnkgc3RhbGxzIGluc3RhbGxzLicsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2dyaWRFZmZpY2llbmN5JyxcbiAgICBsYWJlbDogJ0dyaWQgRWZmaWNpZW5jeSAmIFN0b3JhZ2UnLFxuICAgIHNob3J0TGFiZWw6ICdHcmlkICYgU3RvcmFnZScsXG4gICAgdW5pdDogJyUnLFxuICAgIGFjY2VudDogJyMzNGQzOTknLFxuICAgIHN1bW1hcnk6ICdDdXRzIHRyYW5zbWlzc2lvbiBsb3NzZXMsIHNtb290aHMgcGVha3MgJiBsb3dlcnMgcG93ZXIgYmlsbHMuJyxcbiAgICB0cmFkZW9mZjogJ01vZGVyYXRlIGJ1ZGdldCBjb3N0OyB1bmxvY2tzIGNsZWFuIHRyYW5zaXQgJiByZW5ld2FibGUgc3luZXJneS4nLFxuICB9LFxuICB7XG4gICAgaWQ6ICdyZWZvcmVzdGF0aW9uJyxcbiAgICBsYWJlbDogJ1JlZm9yZXN0YXRpb24gJiBMYW5kIFNpbmtzJyxcbiAgICBzaG9ydExhYmVsOiAnUmVmb3Jlc3RhdGlvbicsXG4gICAgdW5pdDogJyUnLFxuICAgIGFjY2VudDogJyM0YWRlODAnLFxuICAgIHN1bW1hcnk6ICdFeHBhbmRzIGZvcmVzdCBjYXJib24gc2lua3MgdG8gZHJhdyBkb3duIEd0Q08yIHRocm91Z2ggMjEwMC4nLFxuICAgIHRyYWRlb2ZmOiAnU3RvcmVkIHNpbmtzIGZhY2Ugd2lsZGZpcmUgYnVybiByaXNrIGlmIHdhcm1pbmcgc3RheXMgPiAyLjNcdTAwQjBDLicsXG4gIH0sXG4gIHtcbiAgICBpZDogJ3RyYW5zaXRFbGVjdHJpZmljYXRpb24nLFxuICAgIGxhYmVsOiAnVHJhbnNpdCBFbGVjdHJpZmljYXRpb24nLFxuICAgIHNob3J0TGFiZWw6ICdUcmFuc2l0IEVWJyxcbiAgICB1bml0OiAnJScsXG4gICAgYWNjZW50OiAnIzgxOGNmOCcsXG4gICAgc3VtbWFyeTogJ1NoaWZ0cyBvaWwtcG93ZXJlZCB0cmFuc3BvcnQgb250byB0aGUgZWxlY3RyaWMgZ3JpZC4nLFxuICAgIHRyYWRlb2ZmOiAnUmFpc2VzIHBvd2VyIGJpbGxzICYgZ3JpZCBsb2FkIHVubGVzcyBwYWlyZWQgd2l0aCBjbGVhbiBncmlkLicsXG4gIH0sXG4gIHtcbiAgICBpZDogJ21ldGhhbmVDYXB0dXJlJyxcbiAgICBsYWJlbDogJ01ldGhhbmUgJiBJbmR1c3RyaWFsIEFiYXRlbWVudCcsXG4gICAgc2hvcnRMYWJlbDogJ01ldGhhbmUgQ3V0JyxcbiAgICB1bml0OiAnJScsXG4gICAgYWNjZW50OiAnI2ZiYmYyNCcsXG4gICAgc3VtbWFyeTogJ1JhcGlkbHkgY3V0cyBzaG9ydC1saXZlZCBDSDQgd2FybWluZyAmIGhlYXZ5LWluZHVzdHJ5IGxlYWtzLicsXG4gICAgdHJhZGVvZmY6ICdFeHRyZW1lIGxldmVscyAoPjc1JSkgcGFzcyBjb21wbGlhbmNlIGNvc3RzIHRvIGhvdXNlaG9sZHMuJyxcbiAgfSxcbl07XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX0xFVkVSUzogUG9saWN5TGV2ZXJzID0ge1xuICByZW5ld2FibGVTdWJzaWRpZXM6IDE1LFxuICBncmlkRWZmaWNpZW5jeTogMTUsXG4gIHJlZm9yZXN0YXRpb246IDEwLFxuICB0cmFuc2l0RWxlY3RyaWZpY2F0aW9uOiAxMCxcbiAgbWV0aGFuZUNhcHR1cmU6IDEwLFxufTtcblxuZnVuY3Rpb24gY2xhbXAodjogbnVtYmVyLCBtaW46IG51bWJlciwgbWF4OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTWF0aC5tYXgobWluLCBNYXRoLm1pbihtYXgsIHYpKTtcbn1cblxuZnVuY3Rpb24gbGVycChhOiBudW1iZXIsIGI6IG51bWJlciwgdDogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIGEgKyAoYiAtIGEpICogdDtcbn1cblxuZnVuY3Rpb24gc21vb3Roc3RlcChlZGdlMDogbnVtYmVyLCBlZGdlMTogbnVtYmVyLCB4OiBudW1iZXIpOiBudW1iZXIge1xuICBjb25zdCB0ID0gY2xhbXAoKHggLSBlZGdlMCkgLyAoZWRnZTEgLSBlZGdlMCksIDAsIDEpO1xuICByZXR1cm4gdCAqIHQgKiAoMyAtIDIgKiB0KTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTaW1DYWxsYmFja3Mge1xuICBvbkNyaXNpcz86ICh0eXBlOiBDcmlzaXNUeXBlLCBldmVudDogQ3Jpc2lzRXZlbnQpID0+IHZvaWQ7XG4gIG9uU3RhYmlsaXplZD86ICgpID0+IHZvaWQ7XG4gIG9uR2FtZU92ZXI/OiAoc3VtbWFyeTogRXZhbHVhdGlvblN1bW1hcnkpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBDbGltYXRlU2ltIHtcbiAgcHVibGljIHNjcmVlbjogJ3RpdGxlJyB8ICdwbGF5aW5nJyB8ICdnYW1lb3ZlcicgPSAndGl0bGUnO1xuICBwdWJsaWMgeWVhciA9IFNJTV9TVEFSVF9ZRUFSO1xuICBwdWJsaWMgcnVubmluZyA9IGZhbHNlO1xuICBwdWJsaWMgc3BlZWQgPSAyLjY7IC8vIHNpbXVsYXRpb24geWVhcnMgcGVyIHJlYWwgc2Vjb25kXG5cbiAgcHVibGljIGxldmVyczogUG9saWN5TGV2ZXJzID0geyAuLi5ERUZBVUxUX0xFVkVSUyB9O1xuICBwdWJsaWMgc2VyaWVzOiBFbmVyZ3lZZWFyUG9pbnRbXSA9IFtdO1xuXG4gIHB1YmxpYyBwcm9qZWN0ZWRUZW1wMjEwMCA9IDMuMjtcbiAgcHVibGljIGN1cnJlbnRUZW1wID0gMS4yNTtcbiAgcHVibGljIGhvdXNlaG9sZENvc3QgPSAxMzY7XG4gIHB1YmxpYyBidWRnZXRSZXNlcnZlID0gNzg7XG4gIHB1YmxpYyBidWRnZXREZWx0YVBlclllYXIgPSAwLjI7XG4gIHB1YmxpYyBuZXRFbWlzc2lvbnNOb3cgPSA0MDtcbiAgcHVibGljIGN1bXVsYXRpdmVHdENPMiA9IDA7XG5cbiAgcHVibGljIHN0b3JlZEZvcmVzdENhcmJvbkd0ID0gMDtcbiAgcHVibGljIGJ1cm5lZEZvcmVzdENhcmJvbkd0ID0gMDtcbiAgcHVibGljIHByb3Rlc3RQcmVzc3VyZSA9IDA7XG4gIHB1YmxpYyB3aWxkZmlyZVJpc2sgPSAwO1xuICBwdWJsaWMgcmVuZXdhYmxlc1N0YWxsZWRZZWFycyA9IDA7XG5cbiAgcHVibGljIHByb3Rlc3RGbGFzaFRpbWVyID0gMDtcbiAgcHVibGljIHdpbGRmaXJlRmxhc2hUaW1lciA9IDA7XG4gIHB1YmxpYyBidWRnZXRGbGFzaFRpbWVyID0gMDtcblxuICBwdWJsaWMgY3Jpc2lzQ291bnQgPSAwO1xuICBwdWJsaWMgcHJvdGVzdENvdW50ID0gMDtcbiAgcHVibGljIGJ1ZGdldEN1dENvdW50ID0gMDtcbiAgcHVibGljIHdpbGRmaXJlQ291bnQgPSAwO1xuICBwdWJsaWMgc3RhYmlsaXR5U3RyZWFrWWVhcnMgPSAwO1xuXG4gIHB1YmxpYyBldmVudHM6IENyaXNpc0V2ZW50W10gPSBbXTtcbiAgcHVibGljIGV2YWx1YXRpb246IEV2YWx1YXRpb25TdW1tYXJ5IHwgbnVsbCA9IG51bGw7XG5cbiAgcHJpdmF0ZSBuZXh0RXZlbnRJZCA9IDE7XG4gIHByaXZhdGUgYmFzZWxpbmVUZW1wczogbnVtYmVyW10gPSBbXTtcbiAgcHJpdmF0ZSBjb3N0U2FtcGxlU3VtID0gMDtcbiAgcHJpdmF0ZSBjb3N0U2FtcGxlQ291bnQgPSAwO1xuICBwcml2YXRlIG1pbkJ1ZGdldE9ic2VydmVkID0gNzg7XG4gIHByaXZhdGUgbGFzdFdpbGRmaXJlWWVhciA9IC05OTk7XG4gIHByaXZhdGUgbGFzdFByb3Rlc3RZZWFyID0gLTk5OTtcbiAgcHJpdmF0ZSBsYXN0QnVkZ2V0Q3V0WWVhciA9IC05OTk7XG4gIHByaXZhdGUgd2FzVW5kZXIyQyA9IGZhbHNlO1xuICBwcml2YXRlIGNhbGxiYWNrczogU2ltQ2FsbGJhY2tzO1xuXG4gIGNvbnN0cnVjdG9yKGNhbGxiYWNrczogU2ltQ2FsbGJhY2tzID0ge30pIHtcbiAgICB0aGlzLmNhbGxiYWNrcyA9IGNhbGxiYWNrcztcbiAgICB0aGlzLmJhc2VsaW5lVGVtcHMgPSB0aGlzLmNvbXB1dGVCYXNlbGluZVRlbXBzKCk7XG4gICAgdGhpcy5yZWNvbXB1dGVQcm9qZWN0aW9uKCk7XG4gICAgdGhpcy5wdXNoRXZlbnQoXG4gICAgICAncHJvdGVzdCcsXG4gICAgICAnRGVzayBJbml0aWFsaXplZCBcdTIwMTQgQmFzZWxpbmUgKzMuMlx1MDBCMEMnLFxuICAgICAgJ0FkanVzdCB0aGUgZml2ZSBwb2xpY3kgbGV2ZXJzIHRvIGhvbGQgMjEwMCB3YXJtaW5nIHVuZGVyIDIuMFx1MDBCMEMgd2hpbGUga2VlcGluZyBob3VzZWhvbGQgcG93ZXIgYmVsb3cgJDE4NS9tby4nLFxuICAgICAgJ3Bvc2l0aXZlJ1xuICAgICk7XG4gIH1cblxuICBwcml2YXRlIGNvbXB1dGVCYXNlbGluZVRlbXBzKCk6IG51bWJlcltdIHtcbiAgICBjb25zdCB0ZW1wczogbnVtYmVyW10gPSBbXTtcbiAgICBsZXQgY3VtQ08yID0gMDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IFlFQVJfQ09VTlQ7IGkrKykge1xuICAgICAgY29uc3QgeXIgPSBTVEFSVF9ZRUFSICsgaTtcbiAgICAgIGNvbnN0IGZyYWMgPSBpIC8gKFlFQVJfQ09VTlQgLSAxKTtcbiAgICAgIC8vIEJhc2VsaW5lIGdsb2JhbCBlbWlzc2lvbnMgcGVhayBhcm91bmQgMjA0NSBhdCB+NDQgR3RDTzIgdGhlbiBzbG93bHkgcGxhdGVhdVxuICAgICAgY29uc3QgY28yID0gMzkuNSArIDYuNSAqIE1hdGguc2luKGZyYWMgKiBNYXRoLlBJICogMC44NSkgLSA0LjAgKiBNYXRoLnBvdyhmcmFjLCAyLjIpO1xuICAgICAgY3VtQ08yICs9IE1hdGgubWF4KDIwLCBjbzIpO1xuICAgICAgLy8gVENSRSB+IDAuMDAwNTIgXHUwMEIwQyBwZXIgR3RDTzIgKyBiYXNlbGluZSBtZXRoYW5lIGZvcmNpbmcgfjAuMzVcdTAwQjBDIGdyb3d0aFxuICAgICAgY29uc3QgbWV0aGFuZVdhcm1pbmcgPSAwLjI4ICogc21vb3Roc3RlcCgwLCAxLCBmcmFjKTtcbiAgICAgIGNvbnN0IHRlbXAgPSAxLjE1ICsgY3VtQ08yICogMC4wMDA1MTUgKyBtZXRoYW5lV2FybWluZztcbiAgICAgIHRlbXBzLnB1c2goTnVtYmVyKHRlbXAudG9GaXhlZCgzKSkpO1xuICAgIH1cbiAgICByZXR1cm4gdGVtcHM7XG4gIH1cblxuICBwdWJsaWMgc3RhcnQoKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgdGhpcy5ydW5uaW5nID0gdHJ1ZTtcbiAgICB0aGlzLnJlY29tcHV0ZVByb2plY3Rpb24oKTtcbiAgfVxuXG4gIHB1YmxpYyByZXNldChrZWVwUGxheWluZyA9IHRydWUpOiB2b2lkIHtcbiAgICB0aGlzLnllYXIgPSBTSU1fU1RBUlRfWUVBUjtcbiAgICB0aGlzLnJ1bm5pbmcgPSBrZWVwUGxheWluZztcbiAgICB0aGlzLnNjcmVlbiA9IGtlZXBQbGF5aW5nID8gJ3BsYXlpbmcnIDogJ3RpdGxlJztcbiAgICB0aGlzLmxldmVycyA9IHsgLi4uREVGQVVMVF9MRVZFUlMgfTtcbiAgICB0aGlzLmJ1ZGdldFJlc2VydmUgPSA3ODtcbiAgICB0aGlzLnN0b3JlZEZvcmVzdENhcmJvbkd0ID0gMDtcbiAgICB0aGlzLmJ1cm5lZEZvcmVzdENhcmJvbkd0ID0gMDtcbiAgICB0aGlzLnByb3Rlc3RQcmVzc3VyZSA9IDA7XG4gICAgdGhpcy53aWxkZmlyZVJpc2sgPSAwO1xuICAgIHRoaXMucmVuZXdhYmxlc1N0YWxsZWRZZWFycyA9IDA7XG4gICAgdGhpcy5wcm90ZXN0Rmxhc2hUaW1lciA9IDA7XG4gICAgdGhpcy53aWxkZmlyZUZsYXNoVGltZXIgPSAwO1xuICAgIHRoaXMuYnVkZ2V0Rmxhc2hUaW1lciA9IDA7XG4gICAgdGhpcy5jcmlzaXNDb3VudCA9IDA7XG4gICAgdGhpcy5wcm90ZXN0Q291bnQgPSAwO1xuICAgIHRoaXMuYnVkZ2V0Q3V0Q291bnQgPSAwO1xuICAgIHRoaXMud2lsZGZpcmVDb3VudCA9IDA7XG4gICAgdGhpcy5zdGFiaWxpdHlTdHJlYWtZZWFycyA9IDA7XG4gICAgdGhpcy5jb3N0U2FtcGxlU3VtID0gMDtcbiAgICB0aGlzLmNvc3RTYW1wbGVDb3VudCA9IDA7XG4gICAgdGhpcy5taW5CdWRnZXRPYnNlcnZlZCA9IDc4O1xuICAgIHRoaXMubGFzdFdpbGRmaXJlWWVhciA9IC05OTk7XG4gICAgdGhpcy5sYXN0UHJvdGVzdFllYXIgPSAtOTk5O1xuICAgIHRoaXMubGFzdEJ1ZGdldEN1dFllYXIgPSAtOTk5O1xuICAgIHRoaXMud2FzVW5kZXIyQyA9IGZhbHNlO1xuICAgIHRoaXMuZXZhbHVhdGlvbiA9IG51bGw7XG4gICAgdGhpcy5ldmVudHMgPSBbXTtcbiAgICB0aGlzLnJlY29tcHV0ZVByb2plY3Rpb24oKTtcbiAgICB0aGlzLnB1c2hFdmVudChcbiAgICAgICdwcm90ZXN0JyxcbiAgICAgICdTY2VuYXJpbyBSZXNldCBcdTIwMTQgWWVhciAyMDI1JyxcbiAgICAgICdCYXNlbGluZSB0cmFqZWN0b3J5IHJlc3RvcmVkICgrMy4yXHUwMEIwQykuIEJhbGFuY2UgY2xlYW4gYnVpbGRvdXQsIGVmZmljaWVuY3ksIGFuZCBhZmZvcmRhYmlsaXR5LicsXG4gICAgICAncG9zaXRpdmUnXG4gICAgKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRMZXZlcihpZDogTGV2ZXJJZCwgdmFsdWU6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMubGV2ZXJzW2lkXSA9IGNsYW1wKE1hdGgucm91bmQodmFsdWUpLCAwLCAxMDApO1xuICAgIHRoaXMucmVjb21wdXRlUHJvamVjdGlvbigpO1xuICAgIGNvbnN0IHVuZGVyMiA9IHRoaXMucHJvamVjdGVkVGVtcDIxMDAgPCBUQVJHRVRfVEVNUF9DO1xuICAgIGlmICh1bmRlcjIgJiYgIXRoaXMud2FzVW5kZXIyQyAmJiB0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICB0aGlzLmNhbGxiYWNrcy5vblN0YWJpbGl6ZWQ/LigpO1xuICAgIH1cbiAgICB0aGlzLndhc1VuZGVyMkMgPSB1bmRlcjI7XG4gIH1cblxuICBwdWJsaWMgYXBwbHlQcmVzZXQocHJlc2V0OiAnYmFzZWxpbmUnIHwgJ2JhbGFuY2VkJyB8ICdzcHJpbnQnKTogdm9pZCB7XG4gICAgaWYgKHByZXNldCA9PT0gJ2Jhc2VsaW5lJykge1xuICAgICAgdGhpcy5sZXZlcnMgPSB7IC4uLkRFRkFVTFRfTEVWRVJTIH07XG4gICAgfSBlbHNlIGlmIChwcmVzZXQgPT09ICdiYWxhbmNlZCcpIHtcbiAgICAgIHRoaXMubGV2ZXJzID0ge1xuICAgICAgICByZW5ld2FibGVTdWJzaWRpZXM6IDYyLFxuICAgICAgICBncmlkRWZmaWNpZW5jeTogNzYsXG4gICAgICAgIHJlZm9yZXN0YXRpb246IDUyLFxuICAgICAgICB0cmFuc2l0RWxlY3RyaWZpY2F0aW9uOiA2OCxcbiAgICAgICAgbWV0aGFuZUNhcHR1cmU6IDY4LFxuICAgICAgfTtcbiAgICB9IGVsc2UgaWYgKHByZXNldCA9PT0gJ3NwcmludCcpIHtcbiAgICAgIHRoaXMubGV2ZXJzID0ge1xuICAgICAgICByZW5ld2FibGVTdWJzaWRpZXM6IDk1LFxuICAgICAgICBncmlkRWZmaWNpZW5jeTogMjUsXG4gICAgICAgIHJlZm9yZXN0YXRpb246IDg1LFxuICAgICAgICB0cmFuc2l0RWxlY3RyaWZpY2F0aW9uOiA5MCxcbiAgICAgICAgbWV0aGFuZUNhcHR1cmU6IDg1LFxuICAgICAgfTtcbiAgICB9XG4gICAgdGhpcy5yZWNvbXB1dGVQcm9qZWN0aW9uKCk7XG4gIH1cblxuICBwdWJsaWMgdG9nZ2xlUnVubmluZygpOiBib29sZWFuIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdnYW1lb3ZlcicpIHJldHVybiBmYWxzZTtcbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIHRoaXMuc3RhcnQoKTtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICB0aGlzLnJ1bm5pbmcgPSAhdGhpcy5ydW5uaW5nO1xuICAgIHJldHVybiB0aGlzLnJ1bm5pbmc7XG4gIH1cblxuICBwdWJsaWMgc3RlcFllYXJzKHllYXJzOiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJykgcmV0dXJuO1xuICAgIGNvbnN0IHByZXZSdW5uaW5nID0gdGhpcy5ydW5uaW5nO1xuICAgIHRoaXMucnVubmluZyA9IHRydWU7XG4gICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHllYXJzICogMTApKTtcbiAgICBjb25zdCBkdCA9IHllYXJzIC8gdGhpcy5zcGVlZCAvIHN0ZXBzO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgdGhpcy51cGRhdGUoZHQpO1xuICAgIH1cbiAgICB0aGlzLnJ1bm5pbmcgPSBwcmV2UnVubmluZztcbiAgfVxuXG4gIHB1YmxpYyByZWNvbXB1dGVQcm9qZWN0aW9uKCk6IHZvaWQge1xuICAgIGNvbnN0IHJlbiA9IHRoaXMubGV2ZXJzLnJlbmV3YWJsZVN1YnNpZGllcyAvIDEwMDtcbiAgICBjb25zdCBlZmYgPSB0aGlzLmxldmVycy5ncmlkRWZmaWNpZW5jeSAvIDEwMDtcbiAgICBjb25zdCByZWYgPSB0aGlzLmxldmVycy5yZWZvcmVzdGF0aW9uIC8gMTAwO1xuICAgIGNvbnN0IGV2ID0gdGhpcy5sZXZlcnMudHJhbnNpdEVsZWN0cmlmaWNhdGlvbiAvIDEwMDtcbiAgICBjb25zdCBjaDQgPSB0aGlzLmxldmVycy5tZXRoYW5lQ2FwdHVyZSAvIDEwMDtcblxuICAgIC8vIFN0YWxsIHBlbmFsdHkgaWYgRW1lcmdlbmN5IEJ1ZGdldCBDdXRzIGFyZSBhY3RpdmVcbiAgICBjb25zdCBzdGFsbEZhY3RvciA9IHRoaXMucmVuZXdhYmxlc1N0YWxsZWRZZWFycyA+IDAgPyAwLjQyIDogMS4wO1xuICAgIGNvbnN0IGVmZmVjdGl2ZVJlbiA9IHJlbiAqIHN0YWxsRmFjdG9yO1xuXG4gICAgY29uc3Qgc2VyaWVzOiBFbmVyZ3lZZWFyUG9pbnRbXSA9IFtdO1xuICAgIGxldCBjdW1DTzIgPSB0aGlzLmJ1cm5lZEZvcmVzdENhcmJvbkd0OyAvLyBidXJuZWQgY2FyYm9uIHN0YXlzIGluIGF0bW9zcGhlcmVcbiAgICBsZXQgdG90YWxTaW5rQnVpbHQgPSAwO1xuXG4gICAgY29uc3QgY3VycmVudFllYXJJZHggPSBjbGFtcChNYXRoLmZsb29yKHRoaXMueWVhciAtIFNUQVJUX1lFQVIpLCAwLCBZRUFSX0NPVU5UIC0gMSk7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IFlFQVJfQ09VTlQ7IGkrKykge1xuICAgICAgY29uc3QgeXIgPSBTVEFSVF9ZRUFSICsgaTtcbiAgICAgIGNvbnN0IHQgPSBpIC8gKFlFQVJfQ09VTlQgLSAxKTsgLy8gMCBpbiAyMDIwIC0+IDEgaW4gMjEwMFxuICAgICAgLy8gUG9saWN5IHJhbXAtdXAgc3RhcnRzIGFmdGVyIDIwMjVcbiAgICAgIGNvbnN0IHJhbXAgPSBzbW9vdGhzdGVwKDIwMjMsIDIwNjgsIHlyKTtcbiAgICAgIGNvbnN0IGZhc3RSYW1wID0gc21vb3Roc3RlcCgyMDIzLCAyMDQ4LCB5cik7XG5cbiAgICAgIC8vIEJhc2UgZ2xvYmFsIHByaW1hcnkgZW5lcmd5IGRlbWFuZCBncm93cyBmcm9tIDU5MCBFSiB0byA5MjAgRUogYnkgMjEwMFxuICAgICAgY29uc3QgYmFzZURlbWFuZCA9IDU5MCArIDMzMCAqIE1hdGgucG93KHQsIDAuODUpO1xuICAgICAgLy8gR3JpZCBFZmZpY2llbmN5ICYgU3RvcmFnZSBjdXRzIHRvdGFsIHByaW1hcnkgZGVtYW5kIGJ5IHVwIHRvIDI0JVxuICAgICAgY29uc3QgZGVtYW5kUmVkdWN0aW9uID0gMSAtIDAuMjQgKiBlZmYgKiByYW1wO1xuICAgICAgLy8gVHJhbnNpdCBFbGVjdHJpZmljYXRpb24gaXMgfjIuMnggbW9yZSBlbmVyZ3ktZWZmaWNpZW50IHRoYW4gSUNFIG9pbCBlbmdpbmVzXG4gICAgICBjb25zdCBldkVmZmljaWVuY3lHYWluID0gMSAtIDAuMDg1ICogZXYgKiByYW1wO1xuICAgICAgY29uc3QgdG90YWxEZW1hbmQgPSBiYXNlRGVtYW5kICogZGVtYW5kUmVkdWN0aW9uICogZXZFZmZpY2llbmN5R2FpbjtcblxuICAgICAgLy8gUmVuZXdhYmxlcyAoU29sYXIgKyBXaW5kKTogYmFzZWxpbmUgZ3Jvd3MgbW9kZXN0bHkgZnJvbSA0MiBFSiB0byAxNjUgRUpcbiAgICAgIC8vIFdpdGggUmVuZXdhYmxlIFN1YnNpZGllcyArIEdyaWQgRWZmaWNpZW5jeSBzeW5lcmd5LCBzY2FsZXMgdXAgdG8gNTkwIEVKIVxuICAgICAgY29uc3QgcmVuQmFzZSA9IDQyICsgMTIzICogTWF0aC5wb3codCwgMS4wNSk7XG4gICAgICBjb25zdCByZW5Cb29zdCA9ICgzNTUgKiBlZmZlY3RpdmVSZW4gKyAxMTUgKiBlZmZlY3RpdmVSZW4gKiBlZmYpICogcmFtcDtcbiAgICAgIGNvbnN0IHJlbmV3YWJsZXMgPSBjbGFtcChyZW5CYXNlICsgcmVuQm9vc3QsIDQwLCB0b3RhbERlbWFuZCAqIDAuNzgpO1xuXG4gICAgICAvLyBOdWNsZWFyICYgSHlkcm86IHN0ZWFkeSBiYWNrYm9uZSB+NzggRUogLT4gMTE4IEVKICgrIHNtYWxsIGdyaWQgc3RvcmFnZSBzeW5lcmd5KVxuICAgICAgY29uc3QgbnVjbGVhckh5ZHJvID0gNzggKyAoMzIgKyAyNCAqIGVmZikgKiBNYXRoLnBvdyh0LCAwLjkpO1xuXG4gICAgICAvLyBSZW1haW5pbmcgZm9zc2lsIGVuZXJneSBuZWVkZWRcbiAgICAgIGNvbnN0IHJlbWFpbmluZ0Zvc3NpbCA9IE1hdGgubWF4KDEyLCB0b3RhbERlbWFuZCAtIHJlbmV3YWJsZXMgLSBudWNsZWFySHlkcm8pO1xuXG4gICAgICAvLyBPaWwgc2hhcmU6IHN0YXJ0cyB+MzQlIG9mIGZvc3NpbDsgVHJhbnNpdCBFbGVjdHJpZmljYXRpb24gc2xhc2hlcyBvaWwgYnkgdXAgdG8gNzglXG4gICAgICBjb25zdCBvaWxCYXNlU2hhcmUgPSBsZXJwKDAuMzUsIDAuMjksIHQpO1xuICAgICAgY29uc3Qgb2lsU2hhcmUgPSBjbGFtcChvaWxCYXNlU2hhcmUgKiAoMSAtIDAuNzggKiBldiAqIHJhbXApLCAwLjA1LCAwLjQ1KTtcbiAgICAgIGNvbnN0IG9pbCA9IHJlbWFpbmluZ0Zvc3NpbCAqIG9pbFNoYXJlO1xuXG4gICAgICAvLyBDb2FsIHZzIEdhcyBzcGxpdDogUmVuZXdhYmxlcyArIEdyaWQgRWZmaWNpZW5jeSBkaXNwbGFjZSBjb2FsIGZhc3Rlc3QhXG4gICAgICAvLyBIb3dldmVyLCBlbGVjdHJpZnlpbmcgdHJhbnNpdCBvbiBhIGRpcnR5IGdyaWQgKGhpZ2ggZXYsIGxvdyByZW4rZWZmKSBhZGRzIGNvYWwvZ2FzIGxvYWRcbiAgICAgIGNvbnN0IGNvYWxCYXNlU2hhcmUgPSBsZXJwKDAuMzYsIDAuMzQsIHQpO1xuICAgICAgY29uc3QgY29hbERpc3BsYWNlID0gY2xhbXAoMSAtICgwLjcyICogZWZmZWN0aXZlUmVuICsgMC4zOCAqIGVmZikgKiByYW1wLCAwLjA2LCAxLjApO1xuICAgICAgY29uc3QgY29hbCA9IE1hdGgubWF4KDQsIChyZW1haW5pbmdGb3NzaWwgLSBvaWwpICogY29hbEJhc2VTaGFyZSAqIGNvYWxEaXNwbGFjZSk7XG4gICAgICBjb25zdCBnYXMgPSBNYXRoLm1heCg2LCByZW1haW5pbmdGb3NzaWwgLSBvaWwgLSBjb2FsKTtcblxuICAgICAgLy8gTm9ybWFsaXplIHNsaWdodGx5IHNvIHN0YWNrZWQgc3VtIGVxdWFscyB0b3RhbEVuZXJneSBjbGVhbmx5XG4gICAgICBjb25zdCB0b3RhbEVuZXJneSA9IGNvYWwgKyBvaWwgKyBnYXMgKyBudWNsZWFySHlkcm8gKyByZW5ld2FibGVzO1xuXG4gICAgICAvLyBFbWlzc2lvbnMgYWNjb3VudGluZyAoR3RDTzIveXIpXG4gICAgICAvLyBFbWlzc2lvbiBmYWN0b3JzIChHdENPMiBwZXIgMTAwIEVKKTogQ29hbCB+OS42LCBPaWwgfjcuMSwgR2FzIH41LjNcbiAgICAgIGNvbnN0IGVuZXJneUNPMiA9IGNvYWwgKiAwLjA5NSArIG9pbCAqIDAuMDcwICsgZ2FzICogMC4wNTI7XG4gICAgICAvLyBJbmR1c3RyaWFsIC8gbGFuZC11c2UgcHJvY2VzcyBDTzIgKH42LjUgR3QgYmFzZSwgY3V0IGJ5IG1ldGhhbmUvaW5kdXN0cmlhbCBhYmF0ZW1lbnQpXG4gICAgICBjb25zdCBpbmR1c3RyaWFsQ08yID0gKDYuNiAtIDAuOSAqIHQpICogKDEgLSAwLjUyICogY2g0ICogZmFzdFJhbXApO1xuXG4gICAgICAvLyBSZWZvcmVzdGF0aW9uICYgTGFuZCBTaW5rcyBkcmF3ZG93biAocGVha3MgfjExLjUgR3RDTzIveXIgYXQgMTAwJSByZWZvcmVzdGF0aW9uKVxuICAgICAgLy8gUmVkdWNlZCBwcm9wb3J0aW9uYWxseSBpZiB3aWxkZmlyZXMgaGF2ZSBidXJuZWQgc3RvcmVkIGNhbm9weVxuICAgICAgY29uc3QgYnVyblBlbmFsdHkgPSBjbGFtcCgxIC0gdGhpcy5idXJuZWRGb3Jlc3RDYXJib25HdCAvIDI0MCwgMC4zNSwgMS4wKTtcbiAgICAgIGNvbnN0IGZvcmVzdFNpbmtHdCA9IDExLjIgKiByZWYgKiBzbW9vdGhzdGVwKDIwMjUsIDIwNjAsIHlyKSAqIGJ1cm5QZW5hbHR5O1xuICAgICAgdG90YWxTaW5rQnVpbHQgKz0gZm9yZXN0U2lua0d0ICogMC4wMTI7XG5cbiAgICAgIGNvbnN0IG5ldEVtaXNzaW9uc0d0ID0gZW5lcmd5Q08yICsgaW5kdXN0cmlhbENPMiAtIGZvcmVzdFNpbmtHdDtcbiAgICAgIGN1bUNPMiArPSBuZXRFbWlzc2lvbnNHdDtcblxuICAgICAgLy8gUmFkaWF0aXZlIGZvcmNpbmcgZnJvbSBNZXRoYW5lIChDSDQpIFx1MjAxNCBmYXN0LWFjdGluZyFcbiAgICAgIC8vIEhpZ2ggbWV0aGFuZUNhcHR1cmUgY3V0cyB1cCB0byAwLjQyXHUwMEIwQyBvZiBwZWFrLzIxMDAgd2FybWluZyByYXBpZGx5XG4gICAgICBjb25zdCBjaDRCYXNlbGluZSA9IDAuMjggKiBzbW9vdGhzdGVwKDAsIDEsIHQpO1xuICAgICAgY29uc3QgY2g0UmVkdWN0aW9uID0gMC40NCAqIGNoNCAqIGZhc3RSYW1wO1xuICAgICAgY29uc3QgdGVtcGVyYXR1cmVDID0gY2xhbXAoXG4gICAgICAgIDEuMTUgKyBjdW1DTzIgKiAwLjAwMDUxNSArIGNoNEJhc2VsaW5lIC0gY2g0UmVkdWN0aW9uLFxuICAgICAgICAxLjEyLFxuICAgICAgICA0LjZcbiAgICAgICk7XG5cbiAgICAgIHNlcmllcy5wdXNoKHtcbiAgICAgICAgeWVhcjogeXIsXG4gICAgICAgIGNvYWw6IE51bWJlcihjb2FsLnRvRml4ZWQoMSkpLFxuICAgICAgICBvaWw6IE51bWJlcihvaWwudG9GaXhlZCgxKSksXG4gICAgICAgIGdhczogTnVtYmVyKGdhcy50b0ZpeGVkKDEpKSxcbiAgICAgICAgbnVjbGVhckh5ZHJvOiBOdW1iZXIobnVjbGVhckh5ZHJvLnRvRml4ZWQoMSkpLFxuICAgICAgICByZW5ld2FibGVzOiBOdW1iZXIocmVuZXdhYmxlcy50b0ZpeGVkKDEpKSxcbiAgICAgICAgdG90YWxFbmVyZ3k6IE51bWJlcih0b3RhbEVuZXJneS50b0ZpeGVkKDEpKSxcbiAgICAgICAgbmV0RW1pc3Npb25zR3Q6IE51bWJlcihuZXRFbWlzc2lvbnNHdC50b0ZpeGVkKDIpKSxcbiAgICAgICAgZm9yZXN0U2lua0d0OiBOdW1iZXIoZm9yZXN0U2lua0d0LnRvRml4ZWQoMikpLFxuICAgICAgICB0ZW1wZXJhdHVyZUM6IE51bWJlcih0ZW1wZXJhdHVyZUMudG9GaXhlZCgzKSksXG4gICAgICAgIGJhc2VsaW5lVGVtcEM6IHRoaXMuYmFzZWxpbmVUZW1wc1tpXSxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIHRoaXMuc2VyaWVzID0gc2VyaWVzO1xuICAgIHRoaXMucHJvamVjdGVkVGVtcDIxMDAgPSBzZXJpZXNbWUVBUl9DT1VOVCAtIDFdLnRlbXBlcmF0dXJlQztcbiAgICBjb25zdCBub3dQdCA9IHNlcmllc1tjdXJyZW50WWVhcklkeF07XG4gICAgdGhpcy5jdXJyZW50VGVtcCA9IG5vd1B0LnRlbXBlcmF0dXJlQztcbiAgICB0aGlzLm5ldEVtaXNzaW9uc05vdyA9IG5vd1B0Lm5ldEVtaXNzaW9uc0d0O1xuICAgIHRoaXMuY3VtdWxhdGl2ZUd0Q08yID0gTWF0aC5yb3VuZChjdW1DTzIpO1xuXG4gICAgLy8gSG91c2Vob2xkIEVuZXJneSBDb3N0ICgkL21vKVxuICAgIC8vIEJhc2VsaW5lICQxMzYvbW9cbiAgICAvLyAtIEdyaWQgRWZmaWNpZW5jeSAmIFN0b3JhZ2Ugc3Ryb25nbHkgbG93ZXJzIGJpbGxzICh1cCB0byAtJDM0L21vKVxuICAgIC8vIC0gTWF0dXJlIFJlbmV3YWJsZXMgbG93ZXIgbWFyZ2luYWwgY29zdCAoLSQxNi9tbylcbiAgICAvLyAtIFRyYW5zaXQgRWxlY3RyaWZpY2F0aW9uIHJhaXNlcyBncmlkIGRlbWFuZCAmIGhvdXNlaG9sZCBiaWxscyAoKyQ0OC9tbyBpZiBncmlkIGlzIGRpcnR5LCBvbmx5ICskMTIvbW8gaWYgZ3JpZCBpcyBlZmZpY2llbnQvY2xlYW4hKVxuICAgIC8vIC0gRXh0cmVtZSBNZXRoYW5lL0luZHVzdHJpYWwgQWJhdGVtZW50ICg+NjUlKSBhZGRzIHBhc3MtdGhyb3VnaCBjb3N0ICgrJDI4L21vKVxuICAgIC8vIC0gRXh0cmVtZSBSZW5ld2FibGUgU3Vic2lkaWVzICg+NzUlKSBhZGQgZ3JpZC11cGdyYWRlIHN1cmNoYXJnZSAoKyQyMi9tbylcbiAgICAvLyAtIEVtZXJnZW5jeSBCdWRnZXQgQ3V0IHN0YWxsIGNhdXNlcyBjb3N0bHkgZm9zc2lsIGJhY2t1cCBzcGlrZXMgKCskMzIvbW8pXG4gICAgY29uc3QgZGlydHlHcmlkRmFjdG9yID0gY2xhbXAoMSAtICgwLjU1ICogZWZmICsgMC40NSAqIGVmZmVjdGl2ZVJlbiksIDAuMTUsIDEuMCk7XG4gICAgY29uc3QgZXZDb3N0U2hvY2sgPSBldiAqICgxNCArIDU0ICogZGlydHlHcmlkRmFjdG9yKTtcbiAgICBjb25zdCBtZXRoYW5lQ29zdFNob2NrID0gTWF0aC5tYXgoMCwgY2g0IC0gMC40NSkgKiA0OCArIGNoNCAqIDEyO1xuICAgIGNvbnN0IHJlblN1cmNoYXJnZSA9IE1hdGgubWF4KDAsIHJlbiAtIDAuNjUpICogNTY7XG4gICAgY29uc3QgcmVmU3VyY2hhcmdlID0gcmVmICogOTtcbiAgICBjb25zdCBlZmZTYXZpbmdzID0gZWZmICogMzYgKyBlZmZlY3RpdmVSZW4gKiAxNjtcbiAgICBjb25zdCBzdGFsbFN1cmNoYXJnZSA9IHRoaXMucmVuZXdhYmxlc1N0YWxsZWRZZWFycyA+IDAgPyAzMiA6IDA7XG5cbiAgICBjb25zdCByYXdDb3N0ID1cbiAgICAgIDEzNiArXG4gICAgICBldkNvc3RTaG9jayArXG4gICAgICBtZXRoYW5lQ29zdFNob2NrICtcbiAgICAgIHJlblN1cmNoYXJnZSArXG4gICAgICByZWZTdXJjaGFyZ2UgK1xuICAgICAgc3RhbGxTdXJjaGFyZ2UgLVxuICAgICAgZWZmU2F2aW5ncztcbiAgICB0aGlzLmhvdXNlaG9sZENvc3QgPSBNYXRoLnJvdW5kKGNsYW1wKHJhd0Nvc3QsIDg4LCAyNTUpKTtcblxuICAgIC8vIFBvbGljeSBCdWRnZXQgLyBTdWJzaWR5IFJlc2VydmUgYW5udWFsIGRlbHRhICglIHBlciBzaW0geWVhcilcbiAgICAvLyBCYXNlIGZpc2NhbCBpbmZsb3c6ICs1LjIlL3lyICsgZWZmaWNpZW5jeSBkaXZpZGVuZCAoKzIuNiUveXIpXG4gICAgLy8gRHJhaW5zOiBSZW5ld2FibGUgU3Vic2lkaWVzIChub25saW5lYXIgPjY1JSksIFJlZm9yZXN0YXRpb24sIEdyaWQgRWZmaWNpZW5jeSwgVHJhbnNpdCBFViwgTWV0aGFuZVxuICAgIGNvbnN0IHJlblNwZW5kID0gcmVuICogMy44ICsgTWF0aC5tYXgoMCwgcmVuIC0gMC42MikgKiAxNC41O1xuICAgIGNvbnN0IGVmZlNwZW5kID0gZWZmICogMS42O1xuICAgIGNvbnN0IHJlZlNwZW5kID0gcmVmICogMS45O1xuICAgIGNvbnN0IGV2U3BlbmQgPSBldiAqIDEuNDtcbiAgICBjb25zdCBjaDRTcGVuZCA9IGNoNCAqIDEuMTtcbiAgICBjb25zdCBmaXNjYWxJbmZsb3cgPSA1LjQgKyBlZmYgKiAyLjc7XG4gICAgdGhpcy5idWRnZXREZWx0YVBlclllYXIgPSBOdW1iZXIoXG4gICAgICAoZmlzY2FsSW5mbG93IC0gKHJlblNwZW5kICsgZWZmU3BlbmQgKyByZWZTcGVuZCArIGV2U3BlbmQgKyBjaDRTcGVuZCkpLnRvRml4ZWQoMilcbiAgICApO1xuXG4gICAgLy8gV2lsZGZpcmUgUmlzayAoMC4uMTAwJSlcbiAgICAvLyBEcml2ZW4gYnkgaG93IG11Y2ggcmVmb3Jlc3RhdGlvbiBzaW5rIGlzIGRlcGxveWVkIHdoaWxlIHByb2plY3RlZCB3YXJtaW5nIHJlbWFpbnMgaG90ICg+IDIuMTVcdTAwQjBDKVxuICAgIGNvbnN0IGhlYXRTdHJlc3MgPSBjbGFtcCgodGhpcy5wcm9qZWN0ZWRUZW1wMjEwMCAtIDIuMDUpIC8gMS4xNSwgMCwgMS4yKTtcbiAgICBjb25zdCBzaW5rRXhwb3N1cmUgPSBjbGFtcChyZWYgKiAwLjg1ICsgKHRoaXMuc3RvcmVkRm9yZXN0Q2FyYm9uR3QgLyAxODApICogMC40NSwgMCwgMS4yKTtcbiAgICBjb25zdCB0YXJnZXRSaXNrID0gY2xhbXAoaGVhdFN0cmVzcyAqIHNpbmtFeHBvc3VyZSAqIDEwNSwgMCwgMTAwKTtcbiAgICBpZiAoIXRoaXMucnVubmluZykge1xuICAgICAgdGhpcy53aWxkZmlyZVJpc2sgPSBNYXRoLnJvdW5kKHRhcmdldFJpc2spO1xuICAgIH1cbiAgICB2b2lkIHRvdGFsU2lua0J1aWx0O1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZShkdFNlY29uZHM6IG51bWJlcik6IHZvaWQge1xuICAgIC8vIERlY2F5IHZpc3VhbCBhbGVydCBmbGFzaGVzIGV2ZW4gd2hlbiBwYXVzZWRcbiAgICB0aGlzLnByb3Rlc3RGbGFzaFRpbWVyID0gTWF0aC5tYXgoMCwgdGhpcy5wcm90ZXN0Rmxhc2hUaW1lciAtIGR0U2Vjb25kcyk7XG4gICAgdGhpcy53aWxkZmlyZUZsYXNoVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLndpbGRmaXJlRmxhc2hUaW1lciAtIGR0U2Vjb25kcyk7XG4gICAgdGhpcy5idWRnZXRGbGFzaFRpbWVyID0gTWF0aC5tYXgoMCwgdGhpcy5idWRnZXRGbGFzaFRpbWVyIC0gZHRTZWNvbmRzKTtcblxuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8ICF0aGlzLnJ1bm5pbmcpIHJldHVybjtcblxuICAgIGNvbnN0IGRZZWFycyA9IGR0U2Vjb25kcyAqIHRoaXMuc3BlZWQ7XG4gICAgdGhpcy55ZWFyID0gTWF0aC5taW4oRU5EX1lFQVIsIHRoaXMueWVhciArIGRZZWFycyk7XG5cbiAgICAvLyBBY2N1bXVsYXRlIHN0b3JlZCBmb3Jlc3QgY2FyYm9uXG4gICAgY29uc3Qgbm93SWR4ID0gY2xhbXAoTWF0aC5mbG9vcih0aGlzLnllYXIgLSBTVEFSVF9ZRUFSKSwgMCwgWUVBUl9DT1VOVCAtIDEpO1xuICAgIGNvbnN0IG5vd1B0ID0gdGhpcy5zZXJpZXNbbm93SWR4XTtcbiAgICB0aGlzLnN0b3JlZEZvcmVzdENhcmJvbkd0ID0gY2xhbXAoXG4gICAgICB0aGlzLnN0b3JlZEZvcmVzdENhcmJvbkd0ICsgbm93UHQuZm9yZXN0U2lua0d0ICogZFllYXJzICogMC40NSxcbiAgICAgIDAsXG4gICAgICAzNjBcbiAgICApO1xuXG4gICAgLy8gVHJhY2sgY29zdCBhdmVyYWdlXG4gICAgdGhpcy5jb3N0U2FtcGxlU3VtICs9IHRoaXMuaG91c2Vob2xkQ29zdCAqIGRZZWFycztcbiAgICB0aGlzLmNvc3RTYW1wbGVDb3VudCArPSBkWWVhcnM7XG5cbiAgICAvLyAxLiBVcGRhdGUgU3Vic2lkeSBSZXNlcnZlICYgY2hlY2sgRW1lcmdlbmN5IEJ1ZGdldCBDdXRzXG4gICAgdGhpcy5idWRnZXRSZXNlcnZlID0gY2xhbXAoXG4gICAgICB0aGlzLmJ1ZGdldFJlc2VydmUgKyB0aGlzLmJ1ZGdldERlbHRhUGVyWWVhciAqIGRZZWFycyxcbiAgICAgIDAsXG4gICAgICAxMDBcbiAgICApO1xuICAgIHRoaXMubWluQnVkZ2V0T2JzZXJ2ZWQgPSBNYXRoLm1pbih0aGlzLm1pbkJ1ZGdldE9ic2VydmVkLCB0aGlzLmJ1ZGdldFJlc2VydmUpO1xuXG4gICAgaWYgKHRoaXMucmVuZXdhYmxlc1N0YWxsZWRZZWFycyA+IDApIHtcbiAgICAgIHRoaXMucmVuZXdhYmxlc1N0YWxsZWRZZWFycyA9IE1hdGgubWF4KDAsIHRoaXMucmVuZXdhYmxlc1N0YWxsZWRZZWFycyAtIGRZZWFycyk7XG4gICAgICBpZiAodGhpcy5idWRnZXRSZXNlcnZlID49IDMwICYmIHRoaXMucmVuZXdhYmxlc1N0YWxsZWRZZWFycyA8PSAwLjEpIHtcbiAgICAgICAgdGhpcy5yZW5ld2FibGVzU3RhbGxlZFllYXJzID0gMDtcbiAgICAgICAgdGhpcy5wdXNoRXZlbnQoXG4gICAgICAgICAgJ2J1ZGdldF9jdXQnLFxuICAgICAgICAgICdTdWJzaWR5IFJlc2VydmUgUmVzdG9yZWQnLFxuICAgICAgICAgICdGaXNjYWwgcmVzZXJ2ZSByZWNvdmVyZWQgYWJvdmUgMzAlLiBSZW5ld2FibGUgaW5zdGFsbGF0aW9ucyByZXN1bWVkLicsXG4gICAgICAgICAgJ3Jlc29sdmVkJ1xuICAgICAgICApO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmIChcbiAgICAgIHRoaXMuYnVkZ2V0UmVzZXJ2ZSA8PSA2ICYmXG4gICAgICB0aGlzLmxldmVycy5yZW5ld2FibGVTdWJzaWRpZXMgPj0gNDUgJiZcbiAgICAgIHRoaXMucmVuZXdhYmxlc1N0YWxsZWRZZWFycyA8PSAwICYmXG4gICAgICB0aGlzLnllYXIgLSB0aGlzLmxhc3RCdWRnZXRDdXRZZWFyID49IDdcbiAgICApIHtcbiAgICAgIHRoaXMudHJpZ2dlckJ1ZGdldEN1dCgpO1xuICAgIH1cblxuICAgIC8vIDIuIFVwZGF0ZSBQdWJsaWMgQmFja2xhc2ggUHJvdGVzdCBQcmVzc3VyZVxuICAgIGlmICh0aGlzLmhvdXNlaG9sZENvc3QgPiBBRkZPUkRBQkxFX0NPU1QpIHtcbiAgICAgIGNvbnN0IGV4Y2VzcyA9IHRoaXMuaG91c2Vob2xkQ29zdCAtIEFGRk9SREFCTEVfQ09TVDtcbiAgICAgIGNvbnN0IHJhdGUgPSB0aGlzLmhvdXNlaG9sZENvc3QgPj0gUFJPVEVTVF9DT1NUID8gMTggKyBleGNlc3MgKiAwLjY1IDogNSArIGV4Y2VzcyAqIDAuMzU7XG4gICAgICB0aGlzLnByb3Rlc3RQcmVzc3VyZSA9IGNsYW1wKHRoaXMucHJvdGVzdFByZXNzdXJlICsgcmF0ZSAqIGRZZWFycywgMCwgMTAwKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5wcm90ZXN0UHJlc3N1cmUgPSBjbGFtcCh0aGlzLnByb3Rlc3RQcmVzc3VyZSAtIDE0ICogZFllYXJzLCAwLCAxMDApO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnByb3Rlc3RQcmVzc3VyZSA+PSAxMDAgJiYgdGhpcy55ZWFyIC0gdGhpcy5sYXN0UHJvdGVzdFllYXIgPj0gNikge1xuICAgICAgdGhpcy50cmlnZ2VyUHJvdGVzdCgpO1xuICAgIH1cblxuICAgIC8vIDMuIFVwZGF0ZSBXaWxkZmlyZSBDYXJib24tUmVsZWFzZSBSaXNrXG4gICAgY29uc3QgcmVmID0gdGhpcy5sZXZlcnMucmVmb3Jlc3RhdGlvbiAvIDEwMDtcbiAgICBjb25zdCBoZWF0U3RyZXNzID0gY2xhbXAoKHRoaXMucHJvamVjdGVkVGVtcDIxMDAgLSAyLjEpIC8gMS4wNSwgMCwgMS4zKTtcbiAgICBjb25zdCBzaW5rRXhwb3N1cmUgPSBjbGFtcChyZWYgKiAwLjggKyAodGhpcy5zdG9yZWRGb3Jlc3RDYXJib25HdCAvIDE1MCkgKiAwLjUsIDAsIDEuMik7XG4gICAgY29uc3Qgcmlza1RhcmdldCA9IGNsYW1wKGhlYXRTdHJlc3MgKiBzaW5rRXhwb3N1cmUgKiAxMDgsIDAsIDEwMCk7XG4gICAgdGhpcy53aWxkZmlyZVJpc2sgPSBjbGFtcChcbiAgICAgIGxlcnAodGhpcy53aWxkZmlyZVJpc2ssIHJpc2tUYXJnZXQsIGNsYW1wKGRZZWFycyAqIDAuMzUsIDAsIDEpKSxcbiAgICAgIDAsXG4gICAgICAxMDBcbiAgICApO1xuXG4gICAgaWYgKFxuICAgICAgdGhpcy53aWxkZmlyZVJpc2sgPj0gNjggJiZcbiAgICAgICh0aGlzLnN0b3JlZEZvcmVzdENhcmJvbkd0ID49IDE4IHx8IHRoaXMubGV2ZXJzLnJlZm9yZXN0YXRpb24gPj0gNDUpICYmXG4gICAgICB0aGlzLnllYXIgLSB0aGlzLmxhc3RXaWxkZmlyZVllYXIgPj0gOVxuICAgICkge1xuICAgICAgLy8gRGV0ZXJtaW5pc3RpYyBhY2N1bXVsYXRpb24gdHJpZ2dlciBzbyBoaWdoLWhlYXQgcmVmb3Jlc3RhdGlvbiBwcmVkaWN0YWJseSB0cmlnZ2VycyB3aWxkZmlyZXNcbiAgICAgIGNvbnN0IGV4Y2Vzc1Jpc2sgPSAodGhpcy53aWxkZmlyZVJpc2sgLSA2MikgKiAwLjAzNSAqIGRZZWFycztcbiAgICAgIGlmIChleGNlc3NSaXNrID4gMC4wOCB8fCB0aGlzLndpbGRmaXJlUmlzayA+PSA4Mikge1xuICAgICAgICB0aGlzLnRyaWdnZXJXaWxkZmlyZSgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDQuIFRyYWNrIHN0YWJpbGl0eSBzdHJlYWtcbiAgICBpZiAoXG4gICAgICB0aGlzLnByb2plY3RlZFRlbXAyMTAwIDwgVEFSR0VUX1RFTVBfQyAmJlxuICAgICAgdGhpcy5ob3VzZWhvbGRDb3N0IDw9IEFGRk9SREFCTEVfQ09TVCAmJlxuICAgICAgdGhpcy5idWRnZXRSZXNlcnZlID49IDE1ICYmXG4gICAgICB0aGlzLnJlbmV3YWJsZXNTdGFsbGVkWWVhcnMgPD0gMFxuICAgICkge1xuICAgICAgdGhpcy5zdGFiaWxpdHlTdHJlYWtZZWFycyArPSBkWWVhcnM7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc3RhYmlsaXR5U3RyZWFrWWVhcnMgPSBNYXRoLm1heCgwLCB0aGlzLnN0YWJpbGl0eVN0cmVha1llYXJzIC0gZFllYXJzICogMC41KTtcbiAgICB9XG5cbiAgICB0aGlzLnJlY29tcHV0ZVByb2plY3Rpb24oKTtcblxuICAgIC8vIDUuIENoZWNrIEVuZCBvZiBDZW50dXJ5ICgyMTAwKSBvciBDYXNjYWRpbmcgQ3Jpc2lzIEZhaWx1cmUgKDUrIGNyaXNlcylcbiAgICBpZiAodGhpcy55ZWFyID49IEVORF9ZRUFSKSB7XG4gICAgICB0aGlzLmZpbmlzaFNpbXVsYXRpb24oKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJQcm90ZXN0KCk6IHZvaWQge1xuICAgIHRoaXMubGFzdFByb3Rlc3RZZWFyID0gdGhpcy55ZWFyO1xuICAgIHRoaXMucHJvdGVzdFByZXNzdXJlID0gMzI7XG4gICAgdGhpcy5wcm90ZXN0Rmxhc2hUaW1lciA9IDIuNjtcbiAgICB0aGlzLmNyaXNpc0NvdW50Kys7XG4gICAgdGhpcy5wcm90ZXN0Q291bnQrKztcblxuICAgIC8vIEZvcmNlIHN1ZGRlbiBwb2xpY3kgcm9sbGJhY2tzIG9uIHRoZSBjb3N0bGllc3QgbGV2ZXJzXG4gICAgY29uc3Qgcm9sbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgIGlmICh0aGlzLmxldmVycy50cmFuc2l0RWxlY3RyaWZpY2F0aW9uID49IDI1KSB7XG4gICAgICB0aGlzLmxldmVycy50cmFuc2l0RWxlY3RyaWZpY2F0aW9uID0gTWF0aC5tYXgoMCwgdGhpcy5sZXZlcnMudHJhbnNpdEVsZWN0cmlmaWNhdGlvbiAtIDI2KTtcbiAgICAgIHJvbGxlZC5wdXNoKCdUcmFuc2l0IEVWIC0yNiUnKTtcbiAgICB9XG4gICAgaWYgKHRoaXMubGV2ZXJzLm1ldGhhbmVDYXB0dXJlID49IDMwKSB7XG4gICAgICB0aGlzLmxldmVycy5tZXRoYW5lQ2FwdHVyZSA9IE1hdGgubWF4KDAsIHRoaXMubGV2ZXJzLm1ldGhhbmVDYXB0dXJlIC0gMjIpO1xuICAgICAgcm9sbGVkLnB1c2goJ01ldGhhbmUgQ3V0IC0yMiUnKTtcbiAgICB9XG4gICAgaWYgKHRoaXMubGV2ZXJzLnJlbmV3YWJsZVN1YnNpZGllcyA+PSA1MCkge1xuICAgICAgdGhpcy5sZXZlcnMucmVuZXdhYmxlU3Vic2lkaWVzID0gTWF0aC5tYXgoMCwgdGhpcy5sZXZlcnMucmVuZXdhYmxlU3Vic2lkaWVzIC0gMjApO1xuICAgICAgcm9sbGVkLnB1c2goJ1JlbmV3YWJsZXMgLTIwJScpO1xuICAgIH1cblxuICAgIGNvbnN0IGRldGFpbCA9XG4gICAgICByb2xsZWQubGVuZ3RoID4gMFxuICAgICAgICA/IGBQb3dlciBoaXQgJCR7dGhpcy5ob3VzZWhvbGRDb3N0fS9tbyEgQmFja2xhc2ggZm9yY2VkIHJvbGxiYWNrczogJHtyb2xsZWQuam9pbignLCAnKX0uYFxuICAgICAgICA6IGBQb3dlciBoaXQgJCR7dGhpcy5ob3VzZWhvbGRDb3N0fS9tbyEgUHVibGljIHByb3Rlc3RzIHN0YWxsZWQgcG9saWN5IG1vbWVudHVtLmA7XG5cbiAgICB0aGlzLnJlY29tcHV0ZVByb2plY3Rpb24oKTtcbiAgICBjb25zdCBldiA9IHRoaXMucHVzaEV2ZW50KFxuICAgICAgJ3Byb3Rlc3QnLFxuICAgICAgYFB1YmxpYyBCYWNrbGFzaCBQcm90ZXN0cyAoJHtNYXRoLmZsb29yKHRoaXMueWVhcil9KWAsXG4gICAgICBkZXRhaWwsXG4gICAgICAnY3JpdGljYWwnXG4gICAgKTtcbiAgICB0aGlzLmNhbGxiYWNrcy5vbkNyaXNpcz8uKCdwcm90ZXN0JywgZXYpO1xuICB9XG5cbiAgcHJpdmF0ZSB0cmlnZ2VyQnVkZ2V0Q3V0KCk6IHZvaWQge1xuICAgIHRoaXMubGFzdEJ1ZGdldEN1dFllYXIgPSB0aGlzLnllYXI7XG4gICAgdGhpcy5yZW5ld2FibGVzU3RhbGxlZFllYXJzID0gODtcbiAgICB0aGlzLmJ1ZGdldEZsYXNoVGltZXIgPSAyLjY7XG4gICAgdGhpcy5jcmlzaXNDb3VudCsrO1xuICAgIHRoaXMuYnVkZ2V0Q3V0Q291bnQrKztcblxuICAgIC8vIFRyaW0gc3Vic2lkeSBsZXZlciBzbGlnaHRseSBhcyBlbWVyZ2VuY3kgYXVzdGVyaXR5IGtpY2tzIGluXG4gICAgdGhpcy5sZXZlcnMucmVuZXdhYmxlU3Vic2lkaWVzID0gTWF0aC5tYXgoMjAsIHRoaXMubGV2ZXJzLnJlbmV3YWJsZVN1YnNpZGllcyAtIDE1KTtcbiAgICB0aGlzLnJlY29tcHV0ZVByb2plY3Rpb24oKTtcblxuICAgIGNvbnN0IGV2ID0gdGhpcy5wdXNoRXZlbnQoXG4gICAgICAnYnVkZ2V0X2N1dCcsXG4gICAgICBgRW1lcmdlbmN5IEJ1ZGdldCBDdXRzICgke01hdGguZmxvb3IodGhpcy55ZWFyKX0pYCxcbiAgICAgICdTdWJzaWR5IHJlc2VydmUgcmFuIGRyeSEgUmVuZXdhYmxlIGluc3RhbGxhdGlvbnMgc3RhbGxlZCBmb3IgOCB5cnMgdW50aWwgcmVzZXJ2ZXMgcmVjb3Zlci4nLFxuICAgICAgJ2NyaXRpY2FsJ1xuICAgICk7XG4gICAgdGhpcy5jYWxsYmFja3Mub25DcmlzaXM/LignYnVkZ2V0X2N1dCcsIGV2KTtcbiAgfVxuXG4gIHByaXZhdGUgdHJpZ2dlcldpbGRmaXJlKCk6IHZvaWQge1xuICAgIHRoaXMubGFzdFdpbGRmaXJlWWVhciA9IHRoaXMueWVhcjtcbiAgICB0aGlzLndpbGRmaXJlRmxhc2hUaW1lciA9IDIuNjtcbiAgICB0aGlzLmNyaXNpc0NvdW50Kys7XG4gICAgdGhpcy53aWxkZmlyZUNvdW50Kys7XG5cbiAgICAvLyBCdXJuIDM4JSBvZiBhY2N1bXVsYXRlZCBmb3Jlc3QgY2FyYm9uIChtaW4gMjIgR3QgcHVsc2UpIGFuZCBzbGFzaCByZWZvcmVzdGF0aW9uIGxldmVyXG4gICAgY29uc3QgYnVybmVkID0gTWF0aC5tYXgoMjIsIE1hdGgucm91bmQodGhpcy5zdG9yZWRGb3Jlc3RDYXJib25HdCAqIDAuMzgpKTtcbiAgICB0aGlzLnN0b3JlZEZvcmVzdENhcmJvbkd0ID0gTWF0aC5tYXgoMCwgdGhpcy5zdG9yZWRGb3Jlc3RDYXJib25HdCAtIGJ1cm5lZCk7XG4gICAgdGhpcy5idXJuZWRGb3Jlc3RDYXJib25HdCArPSBidXJuZWQ7XG4gICAgdGhpcy5sZXZlcnMucmVmb3Jlc3RhdGlvbiA9IE1hdGgubWF4KDEwLCB0aGlzLmxldmVycy5yZWZvcmVzdGF0aW9uIC0gMjApO1xuICAgIHRoaXMud2lsZGZpcmVSaXNrID0gMzU7XG5cbiAgICB0aGlzLnJlY29tcHV0ZVByb2plY3Rpb24oKTtcbiAgICBjb25zdCBldiA9IHRoaXMucHVzaEV2ZW50KFxuICAgICAgJ3dpbGRmaXJlJyxcbiAgICAgIGBNZWdhZmlyZSBDYXJib24gUmVsZWFzZSAoJHtNYXRoLmZsb29yKHRoaXMueWVhcil9KWAsXG4gICAgICBgRXh0cmVtZSBoZWF0ICgrJHt0aGlzLnByb2plY3RlZFRlbXAyMTAwLnRvRml4ZWQoMil9XHUwMEIwQykgaWduaXRlZCBmb3Jlc3Qgc2lua3MsIGJ1cm5pbmcgJHtidXJuZWR9IEd0Q08yIWAsXG4gICAgICAnY3JpdGljYWwnXG4gICAgKTtcbiAgICB0aGlzLmNhbGxiYWNrcy5vbkNyaXNpcz8uKCd3aWxkZmlyZScsIGV2KTtcbiAgfVxuXG4gIHByaXZhdGUgcHVzaEV2ZW50KFxuICAgIHR5cGU6IENyaXNpc1R5cGUsXG4gICAgdGl0bGU6IHN0cmluZyxcbiAgICBkZXRhaWw6IHN0cmluZyxcbiAgICBzZXZlcml0eTogQ3Jpc2lzRXZlbnRbJ3NldmVyaXR5J11cbiAgKTogQ3Jpc2lzRXZlbnQge1xuICAgIGNvbnN0IGV2OiBDcmlzaXNFdmVudCA9IHtcbiAgICAgIGlkOiB0aGlzLm5leHRFdmVudElkKyssXG4gICAgICB0eXBlLFxuICAgICAgeWVhcjogTWF0aC5mbG9vcih0aGlzLnllYXIpLFxuICAgICAgdGl0bGUsXG4gICAgICBkZXRhaWwsXG4gICAgICBzZXZlcml0eSxcbiAgICB9O1xuICAgIHRoaXMuZXZlbnRzLnVuc2hpZnQoZXYpO1xuICAgIGlmICh0aGlzLmV2ZW50cy5sZW5ndGggPiAxNCkge1xuICAgICAgdGhpcy5ldmVudHMucG9wKCk7XG4gICAgfVxuICAgIHJldHVybiBldjtcbiAgfVxuXG4gIHByaXZhdGUgZmluaXNoU2ltdWxhdGlvbigpOiB2b2lkIHtcbiAgICB0aGlzLnJ1bm5pbmcgPSBmYWxzZTtcbiAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG5cbiAgICBjb25zdCBhdmdDb3N0ID1cbiAgICAgIHRoaXMuY29zdFNhbXBsZUNvdW50ID4gMFxuICAgICAgICA/IE1hdGgucm91bmQodGhpcy5jb3N0U2FtcGxlU3VtIC8gdGhpcy5jb3N0U2FtcGxlQ291bnQpXG4gICAgICAgIDogdGhpcy5ob3VzZWhvbGRDb3N0O1xuICAgIGNvbnN0IHRlbXAgPSB0aGlzLnByb2plY3RlZFRlbXAyMTAwO1xuICAgIGNvbnN0IHVuZGVyMiA9IHRlbXAgPCBUQVJHRVRfVEVNUF9DO1xuICAgIGNvbnN0IGFmZm9yZGFibGUgPSBhdmdDb3N0IDw9IEFGRk9SREFCTEVfQ09TVCAmJiB0aGlzLmhvdXNlaG9sZENvc3QgPD0gUFJPVEVTVF9DT1NUO1xuXG4gICAgbGV0IHNjb3JlID0gMDtcbiAgICAvLyBUZW1wIHNjb3JlICgwLi42MDApXG4gICAgc2NvcmUgKz0gTWF0aC5yb3VuZChjbGFtcCgoMy4yIC0gdGVtcCkgLyAoMy4yIC0gMS41KSwgMCwgMS4xNSkgKiA1NTApO1xuICAgIC8vIEFmZm9yZGFiaWxpdHkgc2NvcmUgKDAuLjI1MClcbiAgICBzY29yZSArPSBNYXRoLnJvdW5kKGNsYW1wKCgyMjAgLSBhdmdDb3N0KSAvICgyMjAgLSAxMjApLCAwLCAxLjEpICogMjQwKTtcbiAgICAvLyBGaXNjYWwgZGlzY2lwbGluZSAoMC4uMTUwKVxuICAgIHNjb3JlICs9IE1hdGgucm91bmQoY2xhbXAodGhpcy5idWRnZXRSZXNlcnZlIC8gNjAsIDAsIDEpICogMTUwKTtcbiAgICAvLyBDcmlzaXMgcGVuYWx0eVxuICAgIHNjb3JlID0gTWF0aC5tYXgoMCwgc2NvcmUgLSB0aGlzLmNyaXNpc0NvdW50ICogOTUpO1xuXG4gICAgbGV0IGdyYWRlOiBFdmFsdWF0aW9uU3VtbWFyeVsnZ3JhZGUnXSA9ICdGJztcbiAgICBsZXQgdmljdG9yeSA9IGZhbHNlO1xuICAgIGxldCBoZWFkbGluZSA9ICdDbGltYXRlIFRhcmdldCBNaXNzZWQnO1xuICAgIGxldCBzdWJ0ZXh0ID1cbiAgICAgICdXYXJtaW5nIGV4Y2VlZGVkIDIuMFx1MDBCMEMgYnkgMjEwMC4gUGFpciBHcmlkIEVmZmljaWVuY3kgd2l0aCBSZW5ld2FibGVzIGFuZCBNZXRoYW5lIEFiYXRlbWVudCBlYXJsaWVyLic7XG5cbiAgICBpZiAodW5kZXIyICYmIGFmZm9yZGFibGUgJiYgdGhpcy5jcmlzaXNDb3VudCA9PT0gMCAmJiB0ZW1wIDw9IDEuNzUpIHtcbiAgICAgIGdyYWRlID0gJ1MnO1xuICAgICAgdmljdG9yeSA9IHRydWU7XG4gICAgICBoZWFkbGluZSA9ICdQYXJpcy1BbGlnbmVkIFN0YWJpbGl6YXRpb24hJztcbiAgICAgIHN1YnRleHQgPVxuICAgICAgICAnTWFzdGVyZnVsIHN5c3RlbXMgbW9kZWxpbmc6IHN1Yi0xLjc1XHUwMEIwQyB3YXJtaW5nLCBhZmZvcmRhYmxlIHBvd2VyLCBhbmQgemVybyBwb2xpY3kgY3Jpc2VzLic7XG4gICAgfSBlbHNlIGlmICh1bmRlcjIgJiYgYWZmb3JkYWJsZSkge1xuICAgICAgZ3JhZGUgPSB0aGlzLmNyaXNpc0NvdW50IDw9IDEgPyAnQScgOiAnQic7XG4gICAgICB2aWN0b3J5ID0gdHJ1ZTtcbiAgICAgIGhlYWRsaW5lID0gJ0dsb2JhbCBXYXJtaW5nIEhlbGQgVW5kZXIgMi4wXHUwMEIwQyc7XG4gICAgICBzdWJ0ZXh0ID1cbiAgICAgICAgJ1lvdXIgcG9saWN5IG1peCBzdGFiaWxpemVkIDIxMDAgd2FybWluZyBzYWZlbHkgdW5kZXIgMi4wXHUwMEIwQyB3aGlsZSBrZWVwaW5nIGhvdXNlaG9sZCBlbGVjdHJpY2l0eSBhZmZvcmRhYmxlLic7XG4gICAgfSBlbHNlIGlmICh1bmRlcjIgJiYgIWFmZm9yZGFibGUpIHtcbiAgICAgIGdyYWRlID0gJ0MnO1xuICAgICAgdmljdG9yeSA9IGZhbHNlO1xuICAgICAgaGVhZGxpbmUgPSAnVGFyZ2V0IE1ldCwgQWZmb3JkYWJpbGl0eSBTdHJhaW5lZCc7XG4gICAgICBzdWJ0ZXh0ID1cbiAgICAgICAgJ1lvdSBoZWxkIHdhcm1pbmcgdW5kZXIgMi4wXHUwMEIwQywgYnV0IGhpZ2ggZWxlY3RyaWNpdHkgYmlsbHMgdHJpZ2dlcmVkIHNldmVyZSBob3VzZWhvbGQgc3RyYWluLiBCb29zdCBHcmlkIEVmZmljaWVuY3khJztcbiAgICB9IGVsc2UgaWYgKHRlbXAgPCAyLjM1KSB7XG4gICAgICBncmFkZSA9ICdDJztcbiAgICAgIHZpY3RvcnkgPSBmYWxzZTtcbiAgICAgIGhlYWRsaW5lID0gJ0Nsb3NlIFx1MjAxNCBXYXJtaW5nIE92ZXJzaG90IDIuMFx1MDBCMEMnO1xuICAgICAgc3VidGV4dCA9XG4gICAgICAgICdFbWlzc2lvbnMgZmVsbCBzaWduaWZpY2FudGx5LCBidXQgbGF0ZSBkZXBsb3ltZW50IG9yIGNyaXNlcyBwdXNoZWQgMjEwMCBhYm92ZSAyLjBcdTAwQjBDLic7XG4gICAgfVxuXG4gICAgdGhpcy5ldmFsdWF0aW9uID0ge1xuICAgICAgdmljdG9yeSxcbiAgICAgIGdyYWRlLFxuICAgICAgaGVhZGxpbmUsXG4gICAgICBzdWJ0ZXh0LFxuICAgICAgZmluYWxUZW1wMjEwMDogTnVtYmVyKHRlbXAudG9GaXhlZCgyKSksXG4gICAgICBhdmdIb3VzZWhvbGRDb3N0OiBhdmdDb3N0LFxuICAgICAgbWluQnVkZ2V0OiBNYXRoLnJvdW5kKHRoaXMubWluQnVkZ2V0T2JzZXJ2ZWQpLFxuICAgICAgdG90YWxDcmlzZXM6IHRoaXMuY3Jpc2lzQ291bnQsXG4gICAgICBjdW11bGF0aXZlR3RDTzI6IHRoaXMuY3VtdWxhdGl2ZUd0Q08yLFxuICAgICAgc2NvcmUsXG4gICAgfTtcblxuICAgIHRoaXMuY2FsbGJhY2tzLm9uR2FtZU92ZXI/Lih0aGlzLmV2YWx1YXRpb24pO1xuICB9XG5cbiAgcHVibGljIGdldFNjb3JlKCk6IG51bWJlciB7XG4gICAgaWYgKHRoaXMuZXZhbHVhdGlvbikgcmV0dXJuIHRoaXMuZXZhbHVhdGlvbi5zY29yZTtcbiAgICBjb25zdCB0ZW1wQm9udXMgPSBNYXRoLnJvdW5kKGNsYW1wKCgzLjIgLSB0aGlzLnByb2plY3RlZFRlbXAyMTAwKSAqIDMyMCwgMCwgNjIwKSk7XG4gICAgY29uc3QgY29zdEJvbnVzID0gTWF0aC5yb3VuZChjbGFtcCgoMjE1IC0gdGhpcy5ob3VzZWhvbGRDb3N0KSAqIDIuNSwgMCwgMjQwKSk7XG4gICAgY29uc3QgYnVkZ2V0Qm9udXMgPSBNYXRoLnJvdW5kKHRoaXMuYnVkZ2V0UmVzZXJ2ZSAqIDEuNCk7XG4gICAgcmV0dXJuIE1hdGgubWF4KDAsIHRlbXBCb251cyArIGNvc3RCb251cyArIGJ1ZGdldEJvbnVzIC0gdGhpcy5jcmlzaXNDb3VudCAqIDg1KTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRTbmFwc2hvdCgpOiBTaW1TbmFwc2hvdCB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICB5ZWFyOiB0aGlzLnllYXIsXG4gICAgICBydW5uaW5nOiB0aGlzLnJ1bm5pbmcsXG4gICAgICBzcGVlZDogdGhpcy5zcGVlZCxcbiAgICAgIGxldmVyczogeyAuLi50aGlzLmxldmVycyB9LFxuICAgICAgc2VyaWVzOiB0aGlzLnNlcmllcyxcbiAgICAgIHByb2plY3RlZFRlbXAyMTAwOiB0aGlzLnByb2plY3RlZFRlbXAyMTAwLFxuICAgICAgY3VycmVudFRlbXA6IHRoaXMuY3VycmVudFRlbXAsXG4gICAgICBob3VzZWhvbGRDb3N0OiB0aGlzLmhvdXNlaG9sZENvc3QsXG4gICAgICBidWRnZXRSZXNlcnZlOiB0aGlzLmJ1ZGdldFJlc2VydmUsXG4gICAgICBidWRnZXREZWx0YVBlclllYXI6IHRoaXMuYnVkZ2V0RGVsdGFQZXJZZWFyLFxuICAgICAgbmV0RW1pc3Npb25zTm93OiB0aGlzLm5ldEVtaXNzaW9uc05vdyxcbiAgICAgIGN1bXVsYXRpdmVHdENPMjogdGhpcy5jdW11bGF0aXZlR3RDTzIsXG4gICAgICBzdG9yZWRGb3Jlc3RDYXJib25HdDogdGhpcy5zdG9yZWRGb3Jlc3RDYXJib25HdCxcbiAgICAgIGJ1cm5lZEZvcmVzdENhcmJvbkd0OiB0aGlzLmJ1cm5lZEZvcmVzdENhcmJvbkd0LFxuICAgICAgcHJvdGVzdFByZXNzdXJlOiB0aGlzLnByb3Rlc3RQcmVzc3VyZSxcbiAgICAgIHdpbGRmaXJlUmlzazogdGhpcy53aWxkZmlyZVJpc2ssXG4gICAgICByZW5ld2FibGVzU3RhbGxlZFllYXJzOiB0aGlzLnJlbmV3YWJsZXNTdGFsbGVkWWVhcnMsXG4gICAgICBwcm90ZXN0Rmxhc2hUaW1lcjogdGhpcy5wcm90ZXN0Rmxhc2hUaW1lcixcbiAgICAgIHdpbGRmaXJlRmxhc2hUaW1lcjogdGhpcy53aWxkZmlyZUZsYXNoVGltZXIsXG4gICAgICBidWRnZXRGbGFzaFRpbWVyOiB0aGlzLmJ1ZGdldEZsYXNoVGltZXIsXG4gICAgICB1bmRlcjJDOiB0aGlzLnByb2plY3RlZFRlbXAyMTAwIDwgVEFSR0VUX1RFTVBfQyxcbiAgICAgIGFmZm9yZGFibGU6IHRoaXMuaG91c2Vob2xkQ29zdCA8PSBBRkZPUkRBQkxFX0NPU1QsXG4gICAgICBjcmlzaXNDb3VudDogdGhpcy5jcmlzaXNDb3VudCxcbiAgICAgIHByb3Rlc3RDb3VudDogdGhpcy5wcm90ZXN0Q291bnQsXG4gICAgICBidWRnZXRDdXRDb3VudDogdGhpcy5idWRnZXRDdXRDb3VudCxcbiAgICAgIHdpbGRmaXJlQ291bnQ6IHRoaXMud2lsZGZpcmVDb3VudCxcbiAgICAgIHN0YWJpbGl0eVN0cmVha1llYXJzOiB0aGlzLnN0YWJpbGl0eVN0cmVha1llYXJzLFxuICAgICAgZXZlbnRzOiB0aGlzLmV2ZW50cyxcbiAgICAgIGV2YWx1YXRpb246IHRoaXMuZXZhbHVhdGlvbixcbiAgICAgIHNjb3JlOiB0aGlzLmdldFNjb3JlKCksXG4gICAgICBsaXZlczogTWF0aC5tYXgoMCwgMyAtIHRoaXMuY3Jpc2lzQ291bnQpLFxuICAgIH07XG4gIH1cbn1cbiIsICJpbXBvcnQge1xuICBBRkZPUkRBQkxFX0NPU1QsXG4gIEVORF9ZRUFSLFxuICBJREVBTF9URU1QX0MsXG4gIFBST1RFU1RfQ09TVCxcbiAgU1RBUlRfWUVBUixcbiAgVEFSR0VUX1RFTVBfQyxcbiAgWUVBUl9DT1VOVCxcbn0gZnJvbSAnLi9zaW0nO1xuaW1wb3J0IHR5cGUgeyBFbmVyZ3lZZWFyUG9pbnQsIFNpbVNuYXBzaG90IH0gZnJvbSAnLi90eXBlcyc7XG5cbmZ1bmN0aW9uIGNsYW1wKHY6IG51bWJlciwgbWluOiBudW1iZXIsIG1heDogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE1hdGgubWF4KG1pbiwgTWF0aC5taW4obWF4LCB2KSk7XG59XG5cbmZ1bmN0aW9uIGxlcnAoYTogbnVtYmVyLCBiOiBudW1iZXIsIHQ6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBhICsgKGIgLSBhKSAqIHQ7XG59XG5cbmV4cG9ydCBjbGFzcyBEYXNoYm9hcmRDaGFydHMge1xuICBwcml2YXRlIGVuZXJneUNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgdGVtcENhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgdGVtcERpYWxDYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGNvc3RHYXVnZUNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgYnVkZ2V0R2F1Z2VDYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuXG4gIHByaXZhdGUgZGlzcGxheVNlcmllczogRW5lcmd5WWVhclBvaW50W10gPSBbXTtcbiAgcHJpdmF0ZSBkaXNwbGF5VGVtcDIxMDAgPSAzLjI7XG4gIHByaXZhdGUgZGlzcGxheUNvc3QgPSAxMzY7XG4gIHByaXZhdGUgZGlzcGxheUJ1ZGdldCA9IDc4O1xuXG4gIHByaXZhdGUgaG92ZXJFbmVyZ3lJZHg6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGhvdmVyVGVtcElkeDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoZWxlbWVudHM6IHtcbiAgICBlbmVyZ3lDYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICAgIHRlbXBDYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICAgIHRlbXBEaWFsQ2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgICBjb3N0R2F1Z2VDYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICAgIGJ1ZGdldEdhdWdlQ2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgfSkge1xuICAgIHRoaXMuZW5lcmd5Q2FudmFzID0gZWxlbWVudHMuZW5lcmd5Q2FudmFzO1xuICAgIHRoaXMudGVtcENhbnZhcyA9IGVsZW1lbnRzLnRlbXBDYW52YXM7XG4gICAgdGhpcy50ZW1wRGlhbENhbnZhcyA9IGVsZW1lbnRzLnRlbXBEaWFsQ2FudmFzO1xuICAgIHRoaXMuY29zdEdhdWdlQ2FudmFzID0gZWxlbWVudHMuY29zdEdhdWdlQ2FudmFzO1xuICAgIHRoaXMuYnVkZ2V0R2F1Z2VDYW52YXMgPSBlbGVtZW50cy5idWRnZXRHYXVnZUNhbnZhcztcblxuICAgIHRoaXMuYmluZEhvdmVyKHRoaXMuZW5lcmd5Q2FudmFzLCAoaWR4KSA9PiB7XG4gICAgICB0aGlzLmhvdmVyRW5lcmd5SWR4ID0gaWR4O1xuICAgIH0pO1xuICAgIHRoaXMuYmluZEhvdmVyKHRoaXMudGVtcENhbnZhcywgKGlkeCkgPT4ge1xuICAgICAgdGhpcy5ob3ZlclRlbXBJZHggPSBpZHg7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRIb3ZlcihcbiAgICBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50LFxuICAgIHNldHRlcjogKGlkeDogbnVtYmVyIHwgbnVsbCkgPT4gdm9pZFxuICApOiB2b2lkIHtcbiAgICBjb25zdCB1cGRhdGVGcm9tQ2xpZW50WCA9IChjbGllbnRYOiBudW1iZXIpID0+IHtcbiAgICAgIGNvbnN0IHJlY3QgPSBjYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCBwYWRMID0gNDQ7XG4gICAgICBjb25zdCBwYWRSID0gMTY7XG4gICAgICBjb25zdCB4ID0gY2xpZW50WCAtIHJlY3QubGVmdDtcbiAgICAgIGNvbnN0IHBsb3RXID0gTWF0aC5tYXgoMSwgcmVjdC53aWR0aCAtIHBhZEwgLSBwYWRSKTtcbiAgICAgIGNvbnN0IGZyYWMgPSBjbGFtcCgoeCAtIHBhZEwpIC8gcGxvdFcsIDAsIDEpO1xuICAgICAgc2V0dGVyKE1hdGgucm91bmQoZnJhYyAqIChZRUFSX0NPVU5UIC0gMSkpKTtcbiAgICB9O1xuXG4gICAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHtcbiAgICAgIHVwZGF0ZUZyb21DbGllbnRYKGUuY2xpZW50WCk7XG4gICAgfSk7XG4gICAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJsZWF2ZScsICgpID0+IHNldHRlcihudWxsKSk7XG4gICAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIHVwZGF0ZUZyb21DbGllbnRYKGUuY2xpZW50WCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHNldHVwQ2FudmFzKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpOiB7XG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG4gICAgdzogbnVtYmVyO1xuICAgIGg6IG51bWJlcjtcbiAgfSB8IG51bGwge1xuICAgIGNvbnN0IHJlY3QgPSBjYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgaWYgKHJlY3Qud2lkdGggPCA0IHx8IHJlY3QuaGVpZ2h0IDwgNCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgY29uc3QgdGFyZ2V0VyA9IE1hdGgucm91bmQocmVjdC53aWR0aCAqIGRwcik7XG4gICAgY29uc3QgdGFyZ2V0SCA9IE1hdGgucm91bmQocmVjdC5oZWlnaHQgKiBkcHIpO1xuICAgIGlmIChjYW52YXMud2lkdGggIT09IHRhcmdldFcgfHwgY2FudmFzLmhlaWdodCAhPT0gdGFyZ2V0SCkge1xuICAgICAgY2FudmFzLndpZHRoID0gdGFyZ2V0VztcbiAgICAgIGNhbnZhcy5oZWlnaHQgPSB0YXJnZXRIO1xuICAgIH1cbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgcmV0dXJuIG51bGw7XG4gICAgY3R4LnNldFRyYW5zZm9ybShkcHIsIDAsIDAsIGRwciwgMCwgMCk7XG4gICAgcmV0dXJuIHsgY3R4LCB3OiByZWN0LndpZHRoLCBoOiByZWN0LmhlaWdodCB9O1xuICB9XG5cbiAgcHVibGljIHJlbmRlcihzbmFwOiBTaW1TbmFwc2hvdCwgZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNtb290aCA9IGNsYW1wKGR0ICogMTIsIDAuMDgsIDEpO1xuXG4gICAgaWYgKHRoaXMuZGlzcGxheVNlcmllcy5sZW5ndGggIT09IHNuYXAuc2VyaWVzLmxlbmd0aCkge1xuICAgICAgdGhpcy5kaXNwbGF5U2VyaWVzID0gc25hcC5zZXJpZXMubWFwKChwKSA9PiAoeyAuLi5wIH0pKTtcbiAgICAgIHRoaXMuZGlzcGxheVRlbXAyMTAwID0gc25hcC5wcm9qZWN0ZWRUZW1wMjEwMDtcbiAgICAgIHRoaXMuZGlzcGxheUNvc3QgPSBzbmFwLmhvdXNlaG9sZENvc3Q7XG4gICAgICB0aGlzLmRpc3BsYXlCdWRnZXQgPSBzbmFwLmJ1ZGdldFJlc2VydmU7XG4gICAgfSBlbHNlIHtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc25hcC5zZXJpZXMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgY29uc3QgZHN0ID0gdGhpcy5kaXNwbGF5U2VyaWVzW2ldO1xuICAgICAgICBjb25zdCBzcmMgPSBzbmFwLnNlcmllc1tpXTtcbiAgICAgICAgZHN0LmNvYWwgPSBsZXJwKGRzdC5jb2FsLCBzcmMuY29hbCwgc21vb3RoKTtcbiAgICAgICAgZHN0Lm9pbCA9IGxlcnAoZHN0Lm9pbCwgc3JjLm9pbCwgc21vb3RoKTtcbiAgICAgICAgZHN0LmdhcyA9IGxlcnAoZHN0Lmdhcywgc3JjLmdhcywgc21vb3RoKTtcbiAgICAgICAgZHN0Lm51Y2xlYXJIeWRybyA9IGxlcnAoZHN0Lm51Y2xlYXJIeWRybywgc3JjLm51Y2xlYXJIeWRybywgc21vb3RoKTtcbiAgICAgICAgZHN0LnJlbmV3YWJsZXMgPSBsZXJwKGRzdC5yZW5ld2FibGVzLCBzcmMucmVuZXdhYmxlcywgc21vb3RoKTtcbiAgICAgICAgZHN0LnRvdGFsRW5lcmd5ID0gbGVycChkc3QudG90YWxFbmVyZ3ksIHNyYy50b3RhbEVuZXJneSwgc21vb3RoKTtcbiAgICAgICAgZHN0LnRlbXBlcmF0dXJlQyA9IGxlcnAoZHN0LnRlbXBlcmF0dXJlQywgc3JjLnRlbXBlcmF0dXJlQywgc21vb3RoKTtcbiAgICAgICAgZHN0Lm5ldEVtaXNzaW9uc0d0ID0gbGVycChkc3QubmV0RW1pc3Npb25zR3QsIHNyYy5uZXRFbWlzc2lvbnNHdCwgc21vb3RoKTtcbiAgICAgICAgZHN0LmZvcmVzdFNpbmtHdCA9IGxlcnAoZHN0LmZvcmVzdFNpbmtHdCwgc3JjLmZvcmVzdFNpbmtHdCwgc21vb3RoKTtcbiAgICAgIH1cbiAgICAgIHRoaXMuZGlzcGxheVRlbXAyMTAwID0gbGVycCh0aGlzLmRpc3BsYXlUZW1wMjEwMCwgc25hcC5wcm9qZWN0ZWRUZW1wMjEwMCwgc21vb3RoKTtcbiAgICAgIHRoaXMuZGlzcGxheUNvc3QgPSBsZXJwKHRoaXMuZGlzcGxheUNvc3QsIHNuYXAuaG91c2Vob2xkQ29zdCwgc21vb3RoKTtcbiAgICAgIHRoaXMuZGlzcGxheUJ1ZGdldCA9IGxlcnAodGhpcy5kaXNwbGF5QnVkZ2V0LCBzbmFwLmJ1ZGdldFJlc2VydmUsIHNtb290aCk7XG4gICAgfVxuXG4gICAgdGhpcy5kcmF3RW5lcmd5Q2hhcnQoc25hcCk7XG4gICAgdGhpcy5kcmF3VGVtcENoYXJ0KHNuYXApO1xuICAgIHRoaXMuZHJhd1RlbXBEaWFsKHNuYXApO1xuICAgIHRoaXMuZHJhd0Nvc3RHYXVnZShzbmFwKTtcbiAgICB0aGlzLmRyYXdCdWRnZXRHYXVnZShzbmFwKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0VuZXJneUNoYXJ0KHNuYXA6IFNpbVNuYXBzaG90KTogdm9pZCB7XG4gICAgY29uc3Qgc3VyZmFjZSA9IHRoaXMuc2V0dXBDYW52YXModGhpcy5lbmVyZ3lDYW52YXMpO1xuICAgIGlmICghc3VyZmFjZSB8fCB0aGlzLmRpc3BsYXlTZXJpZXMubGVuZ3RoID09PSAwKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIHcsIGggfSA9IHN1cmZhY2U7XG5cbiAgICBjdHguY2xlYXJSZWN0KDAsIDAsIHcsIGgpO1xuXG4gICAgY29uc3QgcGFkTCA9IDQ0O1xuICAgIGNvbnN0IHBhZFIgPSAxNjtcbiAgICBjb25zdCBwYWRUID0gMTQ7XG4gICAgY29uc3QgcGFkQiA9IDI2O1xuICAgIGNvbnN0IHBsb3RXID0gTWF0aC5tYXgoMTAsIHcgLSBwYWRMIC0gcGFkUik7XG4gICAgY29uc3QgcGxvdEggPSBNYXRoLm1heCgxMCwgaCAtIHBhZFQgLSBwYWRCKTtcbiAgICBjb25zdCBtYXhZID0gMTAwMDtcblxuICAgIGNvbnN0IHhPZiA9IChpZHg6IG51bWJlcikgPT4gcGFkTCArIChpZHggLyAoWUVBUl9DT1VOVCAtIDEpKSAqIHBsb3RXO1xuICAgIGNvbnN0IHlPZiA9ICh2YWw6IG51bWJlcikgPT4gcGFkVCArIHBsb3RIIC0gY2xhbXAodmFsIC8gbWF4WSwgMCwgMSkgKiBwbG90SDtcblxuICAgIC8vIFN1YnRsZSBob3Jpem9udGFsIGdyaWRsaW5lc1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuMTIpJztcbiAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICBjdHguZm9udCA9ICc2MDAgMTBweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzdjOGRhNic7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdyaWdodCc7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuXG4gICAgZm9yIChsZXQgdiA9IDA7IHYgPD0gMTAwMDsgdiArPSAyNTApIHtcbiAgICAgIGNvbnN0IHkgPSB5T2Yodik7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHBhZEwsIHkpO1xuICAgICAgY3R4LmxpbmVUbyh3IC0gcGFkUiwgeSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguZmlsbFRleHQoU3RyaW5nKHYpLCBwYWRMIC0gNywgeSk7XG4gICAgfVxuXG4gICAgLy8gU3RhY2tlZCBsYXllcnMgYm90dG9tLXRvLXRvcDogQ29hbCAtPiBPaWwgLT4gR2FzIC0+IE51Y2xlYXIvSHlkcm8gLT4gUmVuZXdhYmxlc1xuICAgIGNvbnN0IGxheWVyczoge1xuICAgICAga2V5OiBrZXlvZiBQaWNrPFxuICAgICAgICBFbmVyZ3lZZWFyUG9pbnQsXG4gICAgICAgICdjb2FsJyB8ICdvaWwnIHwgJ2dhcycgfCAnbnVjbGVhckh5ZHJvJyB8ICdyZW5ld2FibGVzJ1xuICAgICAgPjtcbiAgICAgIGxhYmVsOiBzdHJpbmc7XG4gICAgICB0b3BDb2xvcjogc3RyaW5nO1xuICAgICAgYm90Q29sb3I6IHN0cmluZztcbiAgICAgIHN0cm9rZTogc3RyaW5nO1xuICAgIH1bXSA9IFtcbiAgICAgIHtcbiAgICAgICAga2V5OiAnY29hbCcsXG4gICAgICAgIGxhYmVsOiAnQ29hbCcsXG4gICAgICAgIHRvcENvbG9yOiAncmdiYSgxMDAsIDExNiwgMTM5LCAwLjg4KScsXG4gICAgICAgIGJvdENvbG9yOiAncmdiYSg1MSwgNjUsIDg1LCAwLjgyKScsXG4gICAgICAgIHN0cm9rZTogJyM5NGEzYjgnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAga2V5OiAnb2lsJyxcbiAgICAgICAgbGFiZWw6ICdPaWwnLFxuICAgICAgICB0b3BDb2xvcjogJ3JnYmEoMjQ5LCAxMTUsIDIyLCAwLjg0KScsXG4gICAgICAgIGJvdENvbG9yOiAncmdiYSgxOTQsIDY1LCAxMiwgMC43MiknLFxuICAgICAgICBzdHJva2U6ICcjZmI5MjNjJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGtleTogJ2dhcycsXG4gICAgICAgIGxhYmVsOiAnTmF0IEdhcycsXG4gICAgICAgIHRvcENvbG9yOiAncmdiYSgyNTAsIDIwNCwgMjEsIDAuODApJyxcbiAgICAgICAgYm90Q29sb3I6ICdyZ2JhKDIwMiwgMTM4LCA0LCAwLjY1KScsXG4gICAgICAgIHN0cm9rZTogJyNmZGUwNDcnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAga2V5OiAnbnVjbGVhckh5ZHJvJyxcbiAgICAgICAgbGFiZWw6ICdOdWNsZWFyL0h5ZHJvJyxcbiAgICAgICAgdG9wQ29sb3I6ICdyZ2JhKDEyOSwgMTQwLCAyNDgsIDAuODQpJyxcbiAgICAgICAgYm90Q29sb3I6ICdyZ2JhKDc5LCA3MCwgMjI5LCAwLjY4KScsXG4gICAgICAgIHN0cm9rZTogJyNhNWI0ZmMnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAga2V5OiAncmVuZXdhYmxlcycsXG4gICAgICAgIGxhYmVsOiAnUmVuZXdhYmxlcycsXG4gICAgICAgIHRvcENvbG9yOiAncmdiYSgzNCwgMjExLCAyMzgsIDAuOTApJyxcbiAgICAgICAgYm90Q29sb3I6ICdyZ2JhKDE2LCAxODUsIDEyOSwgMC43MiknLFxuICAgICAgICBzdHJva2U6ICcjNjdlOGY5JyxcbiAgICAgIH0sXG4gICAgXTtcblxuICAgIGNvbnN0IHByZXZUb3AgPSBuZXcgRmxvYXQzMkFycmF5KFlFQVJfQ09VTlQpO1xuICAgIGNvbnN0IG5leHRUb3AgPSBuZXcgRmxvYXQzMkFycmF5KFlFQVJfQ09VTlQpO1xuXG4gICAgZm9yIChjb25zdCBsYXllciBvZiBsYXllcnMpIHtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgWUVBUl9DT1VOVDsgaSsrKSB7XG4gICAgICAgIG5leHRUb3BbaV0gPSBwcmV2VG9wW2ldICsgdGhpcy5kaXNwbGF5U2VyaWVzW2ldW2xheWVyLmtleV07XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IGdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgcGFkVCwgMCwgcGFkVCArIHBsb3RIKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsIGxheWVyLnRvcENvbG9yKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsIGxheWVyLmJvdENvbG9yKTtcblxuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyh4T2YoMCksIHlPZihuZXh0VG9wWzBdKSk7XG4gICAgICBmb3IgKGxldCBpID0gMTsgaSA8IFlFQVJfQ09VTlQ7IGkrKykge1xuICAgICAgICBjdHgubGluZVRvKHhPZihpKSwgeU9mKG5leHRUb3BbaV0pKTtcbiAgICAgIH1cbiAgICAgIGZvciAobGV0IGkgPSBZRUFSX0NPVU5UIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgICAgY3R4LmxpbmVUbyh4T2YoaSksIHlPZihwcmV2VG9wW2ldKSk7XG4gICAgICB9XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIC8vIENyaXNwIHRvcCBjb250b3VyIGxpbmVcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oeE9mKDApLCB5T2YobmV4dFRvcFswXSkpO1xuICAgICAgZm9yIChsZXQgaSA9IDE7IGkgPCBZRUFSX0NPVU5UOyBpKyspIHtcbiAgICAgICAgY3R4LmxpbmVUbyh4T2YoaSksIHlPZihuZXh0VG9wW2ldKSk7XG4gICAgICB9XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBsYXllci5zdHJva2U7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS4yNTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgcHJldlRvcC5zZXQobmV4dFRvcCk7XG4gICAgfVxuXG4gICAgLy8gWC1heGlzIHllYXIgdGlja3NcbiAgICBjdHguZmlsbFN0eWxlID0gJyM4ZmEzYmYnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgZm9yIChsZXQgeXIgPSAyMDIwOyB5ciA8PSAyMTAwOyB5ciArPSAyMCkge1xuICAgICAgY29uc3QgaWR4ID0geXIgLSBTVEFSVF9ZRUFSO1xuICAgICAgY29uc3QgeCA9IHhPZihpZHgpO1xuICAgICAgY3R4LmZpbGxUZXh0KFN0cmluZyh5ciksIHgsIHBhZFQgKyBwbG90SCArIDcpO1xuICAgIH1cblxuICAgIC8vIExpdmUgc2ltdWxhdGlvbiB5ZWFyIHZlcnRpY2FsIGN1cnNvclxuICAgIGNvbnN0IGxpdmVJZHggPSBjbGFtcChzbmFwLnllYXIgLSBTVEFSVF9ZRUFSLCAwLCBZRUFSX0NPVU5UIC0gMSk7XG4gICAgY29uc3QgbGl2ZVggPSB4T2YobGl2ZUlkeCk7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNDgsIDI1MCwgMjUyLCAwLjcyKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICBjdHguc2V0TGluZURhc2goWzQsIDNdKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhsaXZlWCwgcGFkVCk7XG4gICAgY3R4LmxpbmVUbyhsaXZlWCwgcGFkVCArIHBsb3RIKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnNldExpbmVEYXNoKFtdKTtcblxuICAgIC8vIFNtYWxsIHllYXIgcGlsbCBhdCB0b3Agb2YgY3Vyc29yXG4gICAgY29uc3QgeXJMYWJlbCA9IFN0cmluZyhNYXRoLmZsb29yKHNuYXAueWVhcikpO1xuICAgIGNvbnN0IHBpbGxXID0gMzY7XG4gICAgY29uc3QgcGlsbFggPSBjbGFtcChsaXZlWCAtIHBpbGxXIC8gMiwgcGFkTCwgdyAtIHBhZFIgLSBwaWxsVyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMGYxNzJhJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzM4YmRmOCc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QocGlsbFgsIHBhZFQgKyAyLCBwaWxsVywgMTUsIDQpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI2UwZjJmZSc7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDlweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY3R4LmZpbGxUZXh0KHlyTGFiZWwsIHBpbGxYICsgcGlsbFcgLyAyLCBwYWRUICsgMTApO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBTdGFsbCBiYWRnZSB3aGVuIEVtZXJnZW5jeSBCdWRnZXQgQ3V0cyBhY3RpdmVcbiAgICBpZiAoc25hcC5yZW5ld2FibGVzU3RhbGxlZFllYXJzID4gMCkge1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGNvbnN0IGJ4ID0gcGFkTCArIDg7XG4gICAgICBjb25zdCBieSA9IHBhZFQgKyAyMjtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyMzksIDY4LCA2OCwgMC4yMiknO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjQ4LCAxMTMsIDExMywgMC44NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgucm91bmRSZWN0KGJ4LCBieSwgMTg2LCAyMCwgNSk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmVjYWNhJztcbiAgICAgIGN0eC5mb250ID0gJzcwMCAxMHB4IFwiQ2hha3JhUGV0Y2hcIiwgc2Fucy1zZXJpZic7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KFxuICAgICAgICBgQlVER0VUIENVVDogUkVORVdBQkxFUyBTVEFMTEVEICgke01hdGguY2VpbChzbmFwLnJlbmV3YWJsZXNTdGFsbGVkWWVhcnMpfXkpYCxcbiAgICAgICAgYnggKyA3LFxuICAgICAgICBieSArIDEwXG4gICAgICApO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyBIb3ZlciBpbnNwZWN0aW9uIHRvb2x0aXBcbiAgICBpZiAodGhpcy5ob3ZlckVuZXJneUlkeCAhPT0gbnVsbCkge1xuICAgICAgY29uc3QgaWR4ID0gY2xhbXAodGhpcy5ob3ZlckVuZXJneUlkeCwgMCwgWUVBUl9DT1VOVCAtIDEpO1xuICAgICAgY29uc3QgcHQgPSBzbmFwLnNlcmllc1tpZHhdO1xuICAgICAgY29uc3QgaHggPSB4T2YoaWR4KTtcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDIyNiwgMjMyLCAyNDAsIDAuNTUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhoeCwgcGFkVCk7XG4gICAgICBjdHgubGluZVRvKGh4LCBwYWRUICsgcGxvdEgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjb25zdCB0aXBXID0gMTMyO1xuICAgICAgY29uc3QgdGlwSCA9IDg4O1xuICAgICAgY29uc3QgdGlwWCA9IGh4ICsgMTAgKyB0aXBXID4gdyAtIHBhZFIgPyBoeCAtIHRpcFcgLSAxMCA6IGh4ICsgMTA7XG4gICAgICBjb25zdCB0aXBZID0gcGFkVCArIDg7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg3LCAxMywgMjQsIDAuOTQpJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDU2LCAxODksIDI0OCwgMC40NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgucm91bmRSZWN0KHRpcFgsIHRpcFksIHRpcFcsIHRpcEgsIDYpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2Y4ZmFmYyc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICd0b3AnO1xuICAgICAgY3R4LmZpbGxUZXh0KGAke3B0LnllYXJ9IFx1MjAyMiAke01hdGgucm91bmQocHQudG90YWxFbmVyZ3kpfSBFSmAsIHRpcFggKyA4LCB0aXBZICsgNik7XG5cbiAgICAgIGNvbnN0IHJvd3M6IFtzdHJpbmcsIG51bWJlciwgc3RyaW5nXVtdID0gW1xuICAgICAgICBbJ1JlbmV3JywgcHQucmVuZXdhYmxlcywgJyMyMmQzZWUnXSxcbiAgICAgICAgWydOdWMvSHlkJywgcHQubnVjbGVhckh5ZHJvLCAnIzgxOGNmOCddLFxuICAgICAgICBbJ0dhcycsIHB0LmdhcywgJyNmYWNjMTUnXSxcbiAgICAgICAgWydPaWwnLCBwdC5vaWwsICcjZmI5MjNjJ10sXG4gICAgICAgIFsnQ29hbCcsIHB0LmNvYWwsICcjOTRhM2I4J10sXG4gICAgICBdO1xuICAgICAgY3R4LmZvbnQgPSAnNjAwIDkuNXB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICByb3dzLmZvckVhY2goKFtuYW1lLCB2YWwsIGNvbF0sIHJJZHgpID0+IHtcbiAgICAgICAgY29uc3QgcnkgPSB0aXBZICsgMjEgKyBySWR4ICogMTIuNTtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGNvbDtcbiAgICAgICAgY3R4LmZpbGxSZWN0KHRpcFggKyA4LCByeSArIDIsIDYsIDYpO1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyNjYmQ1ZTEnO1xuICAgICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgICBjdHguZmlsbFRleHQobmFtZSwgdGlwWCArIDE4LCByeSk7XG4gICAgICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyNmOGZhZmMnO1xuICAgICAgICBjdHguZmlsbFRleHQoYCR7TWF0aC5yb3VuZCh2YWwpfWAsIHRpcFggKyB0aXBXIC0gOCwgcnkpO1xuICAgICAgfSk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1RlbXBDaGFydChzbmFwOiBTaW1TbmFwc2hvdCk6IHZvaWQge1xuICAgIGNvbnN0IHN1cmZhY2UgPSB0aGlzLnNldHVwQ2FudmFzKHRoaXMudGVtcENhbnZhcyk7XG4gICAgaWYgKCFzdXJmYWNlIHx8IHRoaXMuZGlzcGxheVNlcmllcy5sZW5ndGggPT09IDApIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgdywgaCB9ID0gc3VyZmFjZTtcblxuICAgIGN0eC5jbGVhclJlY3QoMCwgMCwgdywgaCk7XG5cbiAgICBjb25zdCBwYWRMID0gNDQ7XG4gICAgY29uc3QgcGFkUiA9IDU0O1xuICAgIGNvbnN0IHBhZFQgPSAxNDtcbiAgICBjb25zdCBwYWRCID0gMjQ7XG4gICAgY29uc3QgcGxvdFcgPSBNYXRoLm1heCgxMCwgdyAtIHBhZEwgLSBwYWRSKTtcbiAgICBjb25zdCBwbG90SCA9IE1hdGgubWF4KDEwLCBoIC0gcGFkVCAtIHBhZEIpO1xuICAgIGNvbnN0IG1pblQgPSAxLjA7XG4gICAgY29uc3QgbWF4VCA9IDMuODtcblxuICAgIGNvbnN0IHhPZiA9IChpZHg6IG51bWJlcikgPT4gcGFkTCArIChpZHggLyAoWUVBUl9DT1VOVCAtIDEpKSAqIHBsb3RXO1xuICAgIGNvbnN0IHlPZiA9ICh0ZW1wOiBudW1iZXIpID0+XG4gICAgICBwYWRUICsgcGxvdEggLSBjbGFtcCgodGVtcCAtIG1pblQpIC8gKG1heFQgLSBtaW5UKSwgMCwgMSkgKiBwbG90SDtcblxuICAgIC8vIFNhZmUgdGFyZ2V0IGJhbmQgKDEuNVx1MDBCMEMgLSAyLjBcdTAwQjBDKVxuICAgIGNvbnN0IHkyID0geU9mKFRBUkdFVF9URU1QX0MpO1xuICAgIGNvbnN0IHkxNSA9IHlPZihJREVBTF9URU1QX0MpO1xuICAgIGNvbnN0IGJhbmRHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIHkyLCAwLCB5MTUpO1xuICAgIGJhbmRHcmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgzNCwgMjExLCAyMzgsIDAuMTQpJyk7XG4gICAgYmFuZEdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDE2LCAxODUsIDEyOSwgMC4xOCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gYmFuZEdyYWQ7XG4gICAgY3R4LmZpbGxSZWN0KHBhZEwsIHkyLCBwbG90VywgeTE1IC0geTIpO1xuXG4gICAgLy8gSG9yaXpvbnRhbCBncmlkbGluZXNcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjEyKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmZvbnQgPSAnNjAwIDEwcHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICBjdHguZmlsbFN0eWxlID0gJyM3YzhkYTYnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcblxuICAgIGNvbnN0IGRlZ1N0ZXAgPSBwbG90SCA8IDc4ID8gWzEuMCwgMi4wLCAzLjBdIDogWzEuMCwgMS41LCAyLjAsIDIuNSwgMy4wLCAzLjVdO1xuICAgIGZvciAoY29uc3QgZGVnIG9mIGRlZ1N0ZXApIHtcbiAgICAgIGNvbnN0IHkgPSB5T2YoZGVnKTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8ocGFkTCwgeSk7XG4gICAgICBjdHgubGluZVRvKHcgLSBwYWRSLCB5KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5maWxsVGV4dChgKyR7ZGVnLnRvRml4ZWQoMSl9XHUwMEIwYCwgcGFkTCAtIDYsIHkpO1xuICAgIH1cblxuICAgIC8vIDIuMFx1MDBCMEMgVGFyZ2V0IFRocmVzaG9sZCBMaW5lXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzIyZDNlZSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNjtcbiAgICBjdHguc2V0TGluZURhc2goWzYsIDRdKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhwYWRMLCB5Mik7XG4gICAgY3R4LmxpbmVUbyh3IC0gcGFkUiwgeTIpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguc2V0TGluZURhc2goW10pO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzIyZDNlZSc7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDkuNXB4IFwiQ2hha3JhUGV0Y2hcIiwgc2Fucy1zZXJpZic7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgICBjdHguZmlsbFRleHQoJzIuMFx1MDBCMEMgVEFSR0VUJywgcGFkTCArIDYsIHkyIC0gOCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIEJhc2VsaW5lIGdob3N0IHRyYWplY3RvcnkgKCszLjJcdTAwQjBDKVxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTQ4LCAxNjMsIDE4NCwgMC40MiknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjQ7XG4gICAgY3R4LnNldExpbmVEYXNoKFszLCAzXSk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgWUVBUl9DT1VOVDsgaSsrKSB7XG4gICAgICBjb25zdCB4ID0geE9mKGkpO1xuICAgICAgY29uc3QgeSA9IHlPZih0aGlzLmRpc3BsYXlTZXJpZXNbaV0uYmFzZWxpbmVUZW1wQyk7XG4gICAgICBpZiAoaSA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgIGVsc2UgY3R4LmxpbmVUbyh4LCB5KTtcbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG5cbiAgICBjb25zdCBiYXNlRW5kWSA9IHlPZih0aGlzLmRpc3BsYXlTZXJpZXNbWUVBUl9DT1VOVCAtIDFdLmJhc2VsaW5lVGVtcEMpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzk0YTNiOCc7XG4gICAgY3R4LmZvbnQgPSAnNjAwIDlweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gICAgY3R4LmZpbGxUZXh0KCdCYXNlJywgdyAtIHBhZFIgKyA1LCBiYXNlRW5kWSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIEFjdGl2ZSBwb2xpY3kgdHJhamVjdG9yeSBsaW5lICsgc3VidGxlIGZpbGwgdW5kZXIgY3VydmVcbiAgICBjb25zdCBlbmRUZW1wID0gdGhpcy5kaXNwbGF5VGVtcDIxMDA7XG4gICAgY29uc3QgbGluZUNvbG9yID1cbiAgICAgIGVuZFRlbXAgPCAxLjg1XG4gICAgICAgID8gJyMzNGQzOTknXG4gICAgICAgIDogZW5kVGVtcCA8IFRBUkdFVF9URU1QX0NcbiAgICAgICAgICA/ICcjMjJkM2VlJ1xuICAgICAgICAgIDogZW5kVGVtcCA8IDIuNTVcbiAgICAgICAgICAgID8gJyNmYmJmMjQnXG4gICAgICAgICAgICA6ICcjZjg3MTcxJztcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oeE9mKDApLCB5T2YodGhpcy5kaXNwbGF5U2VyaWVzWzBdLnRlbXBlcmF0dXJlQykpO1xuICAgIGZvciAobGV0IGkgPSAxOyBpIDwgWUVBUl9DT1VOVDsgaSsrKSB7XG4gICAgICBjdHgubGluZVRvKHhPZihpKSwgeU9mKHRoaXMuZGlzcGxheVNlcmllc1tpXS50ZW1wZXJhdHVyZUMpKTtcbiAgICB9XG4gICAgY3R4LmxpbmVUbyh4T2YoWUVBUl9DT1VOVCAtIDEpLCBwYWRUICsgcGxvdEgpO1xuICAgIGN0eC5saW5lVG8oeE9mKDApLCBwYWRUICsgcGxvdEgpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjb25zdCBmaWxsR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCBwYWRULCAwLCBwYWRUICsgcGxvdEgpO1xuICAgIGZpbGxHcmFkLmFkZENvbG9yU3RvcChcbiAgICAgIDAsXG4gICAgICBlbmRUZW1wIDwgVEFSR0VUX1RFTVBfQyA/ICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC4yMiknIDogJ3JnYmEoMjQ4LCAxMTMsIDExMywgMC4yMCknXG4gICAgKTtcbiAgICBmaWxsR3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMTUsIDIzLCA0MiwgMC4wKScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBmaWxsR3JhZDtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gR2xvd2luZyBzdHJva2VcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBZRUFSX0NPVU5UOyBpKyspIHtcbiAgICAgIGNvbnN0IHggPSB4T2YoaSk7XG4gICAgICBjb25zdCB5ID0geU9mKHRoaXMuZGlzcGxheVNlcmllc1tpXS50ZW1wZXJhdHVyZUMpO1xuICAgICAgaWYgKGkgPT09IDApIGN0eC5tb3ZlVG8oeCwgeSk7XG4gICAgICBlbHNlIGN0eC5saW5lVG8oeCwgeSk7XG4gICAgfVxuICAgIGN0eC5zdHJva2VTdHlsZSA9IGxpbmVDb2xvcjtcbiAgICBjdHgubGluZVdpZHRoID0gMi42O1xuICAgIGN0eC5zaGFkb3dDb2xvciA9IGxpbmVDb2xvcjtcbiAgICBjdHguc2hhZG93Qmx1ciA9IDg7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBFbmQtb2YtY2VudHVyeSByZWFkb3V0IGJhZGdlIG9uIHJpZ2h0IG1hcmdpblxuICAgIGNvbnN0IGVuZFkgPSBjbGFtcCh5T2YoZW5kVGVtcCksIHBhZFQgKyA4LCBwYWRUICsgcGxvdEggLSA4KTtcbiAgICBjdHguZmlsbFN0eWxlID0gbGluZUNvbG9yO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHhPZihZRUFSX0NPVU5UIC0gMSksIGVuZFksIDQsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgY3R4LmZvbnQgPSAnNzAwIDExcHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjdHguZmlsbFN0eWxlID0gbGluZUNvbG9yO1xuICAgIGN0eC5maWxsVGV4dChgKyR7ZW5kVGVtcC50b0ZpeGVkKDIpfVx1MDBCMGAsIHcgLSBwYWRSICsgNSwgZW5kWSk7XG5cbiAgICAvLyBMaXZlIHNpbXVsYXRpb24geWVhciBtYXJrZXJcbiAgICBjb25zdCBsaXZlSWR4ID0gY2xhbXAoTWF0aC5mbG9vcihzbmFwLnllYXIgLSBTVEFSVF9ZRUFSKSwgMCwgWUVBUl9DT1VOVCAtIDEpO1xuICAgIGNvbnN0IGxpdmVYID0geE9mKHNuYXAueWVhciAtIFNUQVJUX1lFQVIpO1xuICAgIGNvbnN0IGxpdmVZID0geU9mKHRoaXMuZGlzcGxheVNlcmllc1tsaXZlSWR4XS50ZW1wZXJhdHVyZUMpO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNDgsIDI1MCwgMjUyLCAwLjQ1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LnNldExpbmVEYXNoKFszLCAzXSk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8obGl2ZVgsIHBhZFQpO1xuICAgIGN0eC5saW5lVG8obGl2ZVgsIHBhZFQgKyBwbG90SCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJyNmZmZmZmYnO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGxpbmVDb2xvcjtcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhsaXZlWCwgbGl2ZVksIDQuMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBYLWF4aXMgbGFiZWxzXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjOGZhM2JmJztcbiAgICBjdHguZm9udCA9ICc2MDAgMTBweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgZm9yIChsZXQgeXIgPSAyMDIwOyB5ciA8PSAyMTAwOyB5ciArPSAyMCkge1xuICAgICAgY3R4LmZpbGxUZXh0KFN0cmluZyh5ciksIHhPZih5ciAtIFNUQVJUX1lFQVIpLCBwYWRUICsgcGxvdEggKyA2KTtcbiAgICB9XG5cbiAgICAvLyBIb3ZlciByZWFkb3V0XG4gICAgaWYgKHRoaXMuaG92ZXJUZW1wSWR4ICE9PSBudWxsKSB7XG4gICAgICBjb25zdCBpZHggPSBjbGFtcCh0aGlzLmhvdmVyVGVtcElkeCwgMCwgWUVBUl9DT1VOVCAtIDEpO1xuICAgICAgY29uc3QgcHQgPSBzbmFwLnNlcmllc1tpZHhdO1xuICAgICAgY29uc3QgaHggPSB4T2YoaWR4KTtcbiAgICAgIGNvbnN0IGh5ID0geU9mKHRoaXMuZGlzcGxheVNlcmllc1tpZHhdLnRlbXBlcmF0dXJlQyk7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjI2LCAyMzIsIDI0MCwgMC41KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oaHgsIHBhZFQpO1xuICAgICAgY3R4LmxpbmVUbyhoeCwgcGFkVCArIHBsb3RIKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZjhmYWZjJztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoaHgsIGh5LCAzLjUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIGNvbnN0IGxhYmVsID0gYCR7cHQueWVhcn06ICske3B0LnRlbXBlcmF0dXJlQy50b0ZpeGVkKDIpfVx1MDBCMEMgKCR7cHQubmV0RW1pc3Npb25zR3QudG9GaXhlZCgxKX0gR3QpYDtcbiAgICAgIGN0eC5mb250ID0gJzcwMCA5LjVweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgY29uc3QgdHcgPSBjdHgubWVhc3VyZVRleHQobGFiZWwpLndpZHRoICsgMTQ7XG4gICAgICBjb25zdCB0eCA9IGNsYW1wKGh4IC0gdHcgLyAyLCBwYWRMICsgMiwgdyAtIHBhZFIgLSB0dyAtIDIpO1xuICAgICAgY29uc3QgdHkgPSBwYWRUICsgNDtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg3LCAxMywgMjQsIDAuOTQpJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDU2LCAxODksIDI0OCwgMC40NSknO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LnJvdW5kUmVjdCh0eCwgdHksIHR3LCAxOCwgNCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZjhmYWZjJztcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICBjdHguZmlsbFRleHQobGFiZWwsIHR4ICsgNywgdHkgKyA5KTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VGVtcERpYWwoc25hcDogU2ltU25hcHNob3QpOiB2b2lkIHtcbiAgICBjb25zdCBzdXJmYWNlID0gdGhpcy5zZXR1cENhbnZhcyh0aGlzLnRlbXBEaWFsQ2FudmFzKTtcbiAgICBpZiAoIXN1cmZhY2UpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgdywgaCB9ID0gc3VyZmFjZTtcbiAgICBjdHguY2xlYXJSZWN0KDAsIDAsIHcsIGgpO1xuXG4gICAgY29uc3QgY3ggPSB3IC8gMjtcbiAgICBjb25zdCBjeSA9IGggKiAwLjU2O1xuICAgIGNvbnN0IHIgPSBNYXRoLm1pbih3ICogMC4zNCwgaCAqIDAuNDQpO1xuICAgIGNvbnN0IHN0YXJ0QSA9IE1hdGguUEkgKiAwLjg0O1xuICAgIGNvbnN0IGVuZEEgPSBNYXRoLlBJICogMi4xNjtcbiAgICBjb25zdCBzd2VlcCA9IGVuZEEgLSBzdGFydEE7XG5cbiAgICBjb25zdCBtaW5UID0gMS4yO1xuICAgIGNvbnN0IG1heFQgPSAzLjY7XG4gICAgY29uc3QgZnJhYyA9IGNsYW1wKCh0aGlzLmRpc3BsYXlUZW1wMjEwMCAtIG1pblQpIC8gKG1heFQgLSBtaW5UKSwgMCwgMSk7XG4gICAgY29uc3QgdGFyZ2V0RnJhYyA9IChUQVJHRVRfVEVNUF9DIC0gbWluVCkgLyAobWF4VCAtIG1pblQpO1xuXG4gICAgLy8gVHJhY2tcbiAgICBjdHgubGluZUNhcCA9ICdyb3VuZCc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDQuNSwgciAqIDAuMjEpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDMwLCA0MSwgNTksIDAuOTUpJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhjeCwgY3ksIHIsIHN0YXJ0QSwgZW5kQSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQ29sb3JlZCB2YWx1ZSBhcmNcbiAgICBjb25zdCBjb2xvciA9XG4gICAgICB0aGlzLmRpc3BsYXlUZW1wMjEwMCA8IDEuODVcbiAgICAgICAgPyAnIzM0ZDM5OSdcbiAgICAgICAgOiB0aGlzLmRpc3BsYXlUZW1wMjEwMCA8IFRBUkdFVF9URU1QX0NcbiAgICAgICAgICA/ICcjMjJkM2VlJ1xuICAgICAgICAgIDogdGhpcy5kaXNwbGF5VGVtcDIxMDAgPCAyLjU1XG4gICAgICAgICAgICA/ICcjZmJiZjI0J1xuICAgICAgICAgICAgOiAnI2Y4NzE3MSc7XG5cbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBjb2xvcjtcbiAgICBjdHguc2hhZG93Q29sb3IgPSBjb2xvcjtcbiAgICBjdHguc2hhZG93Qmx1ciA9IDY7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoY3gsIGN5LCByLCBzdGFydEEsIHN0YXJ0QSArIHN3ZWVwICogZnJhYyk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5zaGFkb3dCbHVyID0gMDtcblxuICAgIC8vIDIuMFx1MDBCMEMgVGhyZXNob2xkIHRpY2tcbiAgICBjb25zdCB0QW5nbGUgPSBzdGFydEEgKyBzd2VlcCAqIHRhcmdldEZyYWM7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyNmZmZmZmYnO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjg7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oY3ggKyBNYXRoLmNvcyh0QW5nbGUpICogKHIgLSA0LjUpLCBjeSArIE1hdGguc2luKHRBbmdsZSkgKiAociAtIDQuNSkpO1xuICAgIGN0eC5saW5lVG8oY3ggKyBNYXRoLmNvcyh0QW5nbGUpICogKHIgKyA0LjUpLCBjeSArIE1hdGguc2luKHRBbmdsZSkgKiAociArIDQuNSkpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIENlbnRlciByZWFkb3V0XG4gICAgY3R4LmZpbGxTdHlsZSA9IGNvbG9yO1xuICAgIGN0eC5mb250ID0gYDcwMCAke01hdGgubWF4KDExLCBNYXRoLnJvdW5kKHIgKiAwLjUwKSl9cHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dChgKyR7dGhpcy5kaXNwbGF5VGVtcDIxMDAudG9GaXhlZCgyKX1cdTAwQjBgLCBjeCwgY3kgLSAxKTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSBzbmFwLnVuZGVyMkMgPyAnIzM0ZDM5OScgOiAnIzk0YTNiOCc7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDguNXB4IFwiQ2hha3JhUGV0Y2hcIiwgc2Fucy1zZXJpZic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdib3R0b20nO1xuICAgIGN0eC5maWxsVGV4dChzbmFwLnVuZGVyMkMgPyAnVU5ERVIgMi4wXHUwMEIwQycgOiAnMjEwMCBUQVJHRVQgPDIuMFx1MDBCMCcsIGN4LCBoIC0gMSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdDb3N0R2F1Z2Uoc25hcDogU2ltU25hcHNob3QpOiB2b2lkIHtcbiAgICBjb25zdCBzdXJmYWNlID0gdGhpcy5zZXR1cENhbnZhcyh0aGlzLmNvc3RHYXVnZUNhbnZhcyk7XG4gICAgaWYgKCFzdXJmYWNlKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIHcsIGggfSA9IHN1cmZhY2U7XG4gICAgY3R4LmNsZWFyUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIGNvbnN0IHBhZFggPSA2O1xuICAgIGNvbnN0IGJhclkgPSBoICogMC40ODtcbiAgICBjb25zdCBiYXJIID0gOTtcbiAgICBjb25zdCBiYXJXID0gTWF0aC5tYXgoMjAsIHcgLSBwYWRYICogMik7XG5cbiAgICBjb25zdCBtaW5DID0gODU7XG4gICAgY29uc3QgbWF4QyA9IDI0NTtcbiAgICBjb25zdCBmcmFjID0gY2xhbXAoKHRoaXMuZGlzcGxheUNvc3QgLSBtaW5DKSAvIChtYXhDIC0gbWluQyksIDAsIDEpO1xuICAgIGNvbnN0IHRocmVzaEZyYWMgPSAoQUZGT1JEQUJMRV9DT1NUIC0gbWluQykgLyAobWF4QyAtIG1pbkMpO1xuICAgIGNvbnN0IHByb3Rlc3RGcmFjID0gKFBST1RFU1RfQ09TVCAtIG1pbkMpIC8gKG1heEMgLSBtaW5DKTtcblxuICAgIC8vIFRvcCByb3c6IHZhbHVlICsgc3RhdHVzXG4gICAgY29uc3QgY29sb3IgPVxuICAgICAgdGhpcy5kaXNwbGF5Q29zdCA8PSBBRkZPUkRBQkxFX0NPU1RcbiAgICAgICAgPyAnIzM0ZDM5OSdcbiAgICAgICAgOiB0aGlzLmRpc3BsYXlDb3N0IDwgUFJPVEVTVF9DT1NUXG4gICAgICAgICAgPyAnI2ZiYmYyNCdcbiAgICAgICAgICA6ICcjZjg3MTcxJztcblxuICAgIGNvbnN0IGNvbXBhY3QgPSB3IDwgMTI1O1xuICAgIGN0eC5mb250ID0gYDcwMCAke2NvbXBhY3QgPyAxMS41IDogMTMuNX1weCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2VgO1xuICAgIGN0eC5maWxsU3R5bGUgPSBjb2xvcjtcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBjdHguZmlsbFRleHQoYCQke01hdGgucm91bmQodGhpcy5kaXNwbGF5Q29zdCl9L21vYCwgcGFkWCwgMik7XG5cbiAgICBpZiAoIWNvbXBhY3QgfHwgc25hcC5wcm90ZXN0Rmxhc2hUaW1lciA+IDApIHtcbiAgICAgIGN0eC5mb250ID0gJzcwMCA5cHggXCJDaGFrcmFQZXRjaFwiLCBzYW5zLXNlcmlmJztcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHNuYXAucHJvdGVzdEZsYXNoVGltZXIgPiAwID8gJyNmY2E1YTUnIDogJyM5NGEzYjgnO1xuICAgICAgY3R4LmZpbGxUZXh0KFxuICAgICAgICBzbmFwLnByb3Rlc3RGbGFzaFRpbWVyID4gMFxuICAgICAgICAgID8gJ1BST1RFU1QhJ1xuICAgICAgICAgIDogdGhpcy5kaXNwbGF5Q29zdCA8PSBBRkZPUkRBQkxFX0NPU1RcbiAgICAgICAgICAgID8gJ0FGRk9SREFCTEUnXG4gICAgICAgICAgICA6ICdTVFJBSU4nLFxuICAgICAgICB3IC0gcGFkWCxcbiAgICAgICAgNFxuICAgICAgKTtcbiAgICB9XG5cbiAgICAvLyBCYXIgYmFja2dyb3VuZFxuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgzMCwgNDEsIDU5LCAwLjk1KSc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QocGFkWCwgYmFyWSwgYmFyVywgYmFySCwgNSk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIERhbmdlciB6b25lIHRpbnRcbiAgICBjb25zdCBweCA9IHBhZFggKyBiYXJXICogcHJvdGVzdEZyYWM7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDIzOSwgNjgsIDY4LCAwLjI1KSc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QocHgsIGJhclksIHBhZFggKyBiYXJXIC0gcHgsIGJhckgsIFswLCA1LCA1LCAwXSk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIEFjdGl2ZSBmaWxsXG4gICAgY3R4LmZpbGxTdHlsZSA9IGNvbG9yO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucm91bmRSZWN0KHBhZFgsIGJhclksIE1hdGgubWF4KDYsIGJhclcgKiBmcmFjKSwgYmFySCwgNSk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vICQxODUgYWZmb3JkYWJpbGl0eSBtYXJrZXJcbiAgICBjb25zdCB0eCA9IHBhZFggKyBiYXJXICogdGhyZXNoRnJhYztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI2Y4ZmFmYyc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuODtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyh0eCwgYmFyWSAtIDIpO1xuICAgIGN0eC5saW5lVG8odHgsIGJhclkgKyBiYXJIICsgMik7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjOTRhM2I4JztcbiAgICBjdHguZm9udCA9ICc2MDAgOC41cHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICd0b3AnO1xuICAgIGN0eC5maWxsVGV4dCgnJDE4NSBtYXgnLCB0eCwgYmFyWSArIGJhckggKyAzKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0J1ZGdldEdhdWdlKHNuYXA6IFNpbVNuYXBzaG90KTogdm9pZCB7XG4gICAgY29uc3Qgc3VyZmFjZSA9IHRoaXMuc2V0dXBDYW52YXModGhpcy5idWRnZXRHYXVnZUNhbnZhcyk7XG4gICAgaWYgKCFzdXJmYWNlKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIHcsIGggfSA9IHN1cmZhY2U7XG4gICAgY3R4LmNsZWFyUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIGNvbnN0IHBhZFggPSA2O1xuICAgIGNvbnN0IGJhclkgPSBoICogMC40ODtcbiAgICBjb25zdCBiYXJIID0gOTtcbiAgICBjb25zdCBiYXJXID0gTWF0aC5tYXgoMjAsIHcgLSBwYWRYICogMik7XG5cbiAgICBjb25zdCBmcmFjID0gY2xhbXAodGhpcy5kaXNwbGF5QnVkZ2V0IC8gMTAwLCAwLCAxKTtcbiAgICBjb25zdCBjb2xvciA9XG4gICAgICBzbmFwLnJlbmV3YWJsZXNTdGFsbGVkWWVhcnMgPiAwIHx8IHRoaXMuZGlzcGxheUJ1ZGdldCA8IDE1XG4gICAgICAgID8gJyNmODcxNzEnXG4gICAgICAgIDogdGhpcy5kaXNwbGF5QnVkZ2V0IDwgMzVcbiAgICAgICAgICA/ICcjZmJiZjI0J1xuICAgICAgICAgIDogJyMzOGJkZjgnO1xuXG4gICAgY3R4LmZvbnQgPSAnNzAwIDEzLjVweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC5maWxsU3R5bGUgPSBjb2xvcjtcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBjdHguZmlsbFRleHQoYCR7TWF0aC5yb3VuZCh0aGlzLmRpc3BsYXlCdWRnZXQpfSVgLCBwYWRYLCAyKTtcblxuICAgIGNvbnN0IGRlbHRhU2lnbiA9IHNuYXAuYnVkZ2V0RGVsdGFQZXJZZWFyID49IDAgPyAnKycgOiAnJztcbiAgICBjdHguZm9udCA9ICc2MDAgOS41cHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICBjdHgudGV4dEFsaWduID0gJ3JpZ2h0JztcbiAgICBjdHguZmlsbFN0eWxlID0gc25hcC5idWRnZXREZWx0YVBlclllYXIgPj0gMCA/ICcjMzRkMzk5JyA6ICcjZmJiZjI0JztcbiAgICBjdHguZmlsbFRleHQoYCR7ZGVsdGFTaWdufSR7c25hcC5idWRnZXREZWx0YVBlclllYXIudG9GaXhlZCgxKX0veWAsIHcgLSBwYWRYLCA0KTtcblxuICAgIC8vIFNlZ21lbnRlZCBjZWxscyAoMTAgc2VnbWVudHMpXG4gICAgY29uc3Qgc2VncyA9IDEwO1xuICAgIGNvbnN0IGdhcCA9IDIuNTtcbiAgICBjb25zdCBzZWdXID0gKGJhclcgLSBnYXAgKiAoc2VncyAtIDEpKSAvIHNlZ3M7XG4gICAgY29uc3QgZmlsbGVkU2VncyA9IGZyYWMgKiBzZWdzO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzZWdzOyBpKyspIHtcbiAgICAgIGNvbnN0IHN4ID0gcGFkWCArIGkgKiAoc2VnVyArIGdhcCk7XG4gICAgICBjb25zdCBmaWxsQW10ID0gY2xhbXAoZmlsbGVkU2VncyAtIGksIDAsIDEpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDMwLCA0MSwgNTksIDAuOTUpJztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5yb3VuZFJlY3Qoc3gsIGJhclksIHNlZ1csIGJhckgsIDIuNSk7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICBpZiAoZmlsbEFtdCA+IDAuMDUpIHtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGNvbG9yO1xuICAgICAgICBjdHguZ2xvYmFsQWxwaGEgPSAwLjM1ICsgMC42NSAqIGZpbGxBbXQ7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LnJvdW5kUmVjdChzeCwgYmFyWSwgc2VnVyAqIGZpbGxBbXQsIGJhckgsIDIuNSk7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDE7XG4gICAgICB9XG4gICAgfVxuXG4gICAgY3R4LmZpbGxTdHlsZSA9IHNuYXAucmVuZXdhYmxlc1N0YWxsZWRZZWFycyA+IDAgPyAnI2ZjYTVhNScgOiAnIzk0YTNiOCc7XG4gICAgY3R4LmZvbnQgPSAnNjAwIDguNXB4IFwiQ2hha3JhUGV0Y2hcIiwgc2Fucy1zZXJpZic7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgY3R4LmZpbGxUZXh0KFxuICAgICAgc25hcC5yZW5ld2FibGVzU3RhbGxlZFllYXJzID4gMCA/ICdTVEFMTEVEIFx1MjAxNCBDVVQgU1BFTkQnIDogJ1NVQlNJRFkgUkVTRVJWRScsXG4gICAgICBwYWRYLFxuICAgICAgYmFyWSArIGJhckggKyAzXG4gICAgKTtcbiAgfVxufVxuIiwgImltcG9ydCB7IEFGRk9SREFCTEVfQ09TVCwgTEVWRVJfTUVUQURBVEEgfSBmcm9tICcuL3NpbSc7XG5pbXBvcnQgdHlwZSB7IExldmVySWQsIFNpbVNuYXBzaG90IH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVUlIYW5kbGVycyB7XG4gIG9uU3RhcnQ6ICgpID0+IHZvaWQ7XG4gIG9uVG9nZ2xlUnVuOiAoKSA9PiB2b2lkO1xuICBvblN0ZXA6ICgpID0+IHZvaWQ7XG4gIG9uUmVzZXQ6ICgpID0+IHZvaWQ7XG4gIG9uUHJlc2V0OiAocHJlc2V0OiAnYmFzZWxpbmUnIHwgJ2JhbGFuY2VkJyB8ICdzcHJpbnQnKSA9PiB2b2lkO1xuICBvblRvZ2dsZU11dGU6ICgpID0+IHZvaWQ7XG4gIG9uTGV2ZXJDaGFuZ2U6IChpZDogTGV2ZXJJZCwgdmFsdWU6IG51bWJlcikgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIExldmVyRE9NIHtcbiAgaW5wdXQ6IEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHZhbEVsOiBIVE1MRWxlbWVudDtcbiAgZmlsbEVsOiBIVE1MRWxlbWVudDtcbiAgY2FyZEVsOiBIVE1MRWxlbWVudDtcbn1cblxuZXhwb3J0IGNsYXNzIERlc2tVSSB7XG4gIHByaXZhdGUgbGV2ZXJzRG9tID0gbmV3IE1hcDxMZXZlcklkLCBMZXZlckRPTT4oKTtcbiAgcHJpdmF0ZSBoYW5kbGVyczogVUlIYW5kbGVycztcblxuICBwcml2YXRlIHRpdGxlT3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZXZhbE1vZGFsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBldmFsR3JhZGU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGV2YWxIZWFkbGluZTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZXZhbFN1YnRleHQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGV2YWxTdGF0czogSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSB5ZWFyRGlzcGxheTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZW1pc3Npb25zUmVhZG91dDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcGxheUJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgbXV0ZUJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgdGlja2VyTGlzdDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcHJvdGVzdE1ldGVyOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB3aWxkZmlyZU1ldGVyOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBwcm90ZXN0Q2FyZDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYnVkZ2V0Q2FyZDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgd2lsZGZpcmVCYWRnZTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgb2JqZWN0aXZlU3RyaXA6IEhUTUxFbGVtZW50O1xuXG4gIHByaXZhdGUgbGFzdEV2ZW50VG9wSWQgPSAtMTtcblxuICBjb25zdHJ1Y3RvcihoYW5kbGVyczogVUlIYW5kbGVycykge1xuICAgIHRoaXMuaGFuZGxlcnMgPSBoYW5kbGVycztcblxuICAgIHRoaXMudGl0bGVPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLW92ZXJsYXknKSE7XG4gICAgdGhpcy5ldmFsTW9kYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZXZhbC1tb2RhbCcpITtcbiAgICB0aGlzLmV2YWxHcmFkZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdldmFsLWdyYWRlJykhO1xuICAgIHRoaXMuZXZhbEhlYWRsaW5lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2V2YWwtaGVhZGxpbmUnKSE7XG4gICAgdGhpcy5ldmFsU3VidGV4dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdldmFsLXN1YnRleHQnKSE7XG4gICAgdGhpcy5ldmFsU3RhdHMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZXZhbC1zdGF0cycpITtcblxuICAgIHRoaXMueWVhckRpc3BsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgneWVhci1kaXNwbGF5JykhO1xuICAgIHRoaXMuZW1pc3Npb25zUmVhZG91dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdlbWlzc2lvbnMtcmVhZG91dCcpITtcbiAgICB0aGlzLnBsYXlCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBsYXknKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLm11dGVCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLnRpY2tlckxpc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGlja2VyLWxpc3QnKSE7XG4gICAgdGhpcy5wcm90ZXN0TWV0ZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncHJvdGVzdC1tZXRlci1maWxsJykhO1xuICAgIHRoaXMud2lsZGZpcmVNZXRlciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd3aWxkZmlyZS1tZXRlci1maWxsJykhO1xuICAgIHRoaXMucHJvdGVzdENhcmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ2F1Z2UtY29zdC1jYXJkJykhO1xuICAgIHRoaXMuYnVkZ2V0Q2FyZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYXVnZS1idWRnZXQtY2FyZCcpITtcbiAgICB0aGlzLndpbGRmaXJlQmFkZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnd2lsZGZpcmUtcmlzay12YWwnKSE7XG4gICAgdGhpcy5vYmplY3RpdmVTdHJpcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdvYmplY3RpdmUtc3RyaXAnKSE7XG5cbiAgICB0aGlzLmJ1aWxkTGV2ZXJEZXNrKCk7XG4gICAgdGhpcy5iaW5kQ29udHJvbHMoKTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRMZXZlckRlc2soKTogdm9pZCB7XG4gICAgY29uc3QgY29udGFpbmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xldmVycy1jb250YWluZXInKSE7XG4gICAgY29udGFpbmVyLmlubmVySFRNTCA9ICcnO1xuXG4gICAgZm9yIChjb25zdCBtZXRhIG9mIExFVkVSX01FVEFEQVRBKSB7XG4gICAgICBjb25zdCBjYXJkID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBjYXJkLmNsYXNzTmFtZSA9ICdsZXZlci1jYXJkJztcbiAgICAgIGNhcmQuZGF0YXNldC5sZXZlciA9IG1ldGEuaWQ7XG4gICAgICBjYXJkLnN0eWxlLnNldFByb3BlcnR5KCctLWFjY2VudCcsIG1ldGEuYWNjZW50KTtcblxuICAgICAgY2FyZC5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJsZXZlci1oZWFkXCI+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJsZXZlci1uYW1lXCI+JHttZXRhLmxhYmVsfTwvc3Bhbj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImxldmVyLXZhbFwiIGlkPVwidmFsLSR7bWV0YS5pZH1cIj4wJTwvc3Bhbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJzbGlkZXItd3JhcFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzbGlkZXItdHJhY2tcIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJzbGlkZXItZmlsbFwiIGlkPVwiZmlsbC0ke21ldGEuaWR9XCI+PC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGlucHV0XG4gICAgICAgICAgICB0eXBlPVwicmFuZ2VcIlxuICAgICAgICAgICAgbWluPVwiMFwiXG4gICAgICAgICAgICBtYXg9XCIxMDBcIlxuICAgICAgICAgICAgc3RlcD1cIjFcIlxuICAgICAgICAgICAgdmFsdWU9XCIxMFwiXG4gICAgICAgICAgICBjbGFzcz1cImxldmVyLXNsaWRlclwiXG4gICAgICAgICAgICBpZD1cInNsaWRlci0ke21ldGEuaWR9XCJcbiAgICAgICAgICAgIGFyaWEtbGFiZWw9XCIke21ldGEubGFiZWx9XCJcbiAgICAgICAgICAvPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImxldmVyLWhpbnRcIj4ke21ldGEudHJhZGVvZmZ9PC9kaXY+XG4gICAgICBgO1xuXG4gICAgICBjb250YWluZXIuYXBwZW5kQ2hpbGQoY2FyZCk7XG5cbiAgICAgIGNvbnN0IGlucHV0ID0gY2FyZC5xdWVyeVNlbGVjdG9yKCdpbnB1dCcpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICBjb25zdCB2YWxFbCA9IGNhcmQucXVlcnlTZWxlY3RvcignLmxldmVyLXZhbCcpIGFzIEhUTUxFbGVtZW50O1xuICAgICAgY29uc3QgZmlsbEVsID0gY2FyZC5xdWVyeVNlbGVjdG9yKCcuc2xpZGVyLWZpbGwnKSBhcyBIVE1MRWxlbWVudDtcblxuICAgICAgaW5wdXQuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICAgIGNvbnN0IHYgPSBOdW1iZXIoaW5wdXQudmFsdWUpO1xuICAgICAgICB0aGlzLmhhbmRsZXJzLm9uTGV2ZXJDaGFuZ2UobWV0YS5pZCwgdik7XG4gICAgICB9KTtcblxuICAgICAgdGhpcy5sZXZlcnNEb20uc2V0KG1ldGEuaWQsIHsgaW5wdXQsIHZhbEVsLCBmaWxsRWwsIGNhcmRFbDogY2FyZCB9KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGJpbmRDb250cm9scygpOiB2b2lkIHtcbiAgICBjb25zdCBzdGFydEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhcnQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICBzdGFydEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuaGFuZGxlcnMub25TdGFydCgpKTtcblxuICAgIC8vIEFsc28gYWxsb3cgdGFwcGluZyBhbnl3aGVyZSBvbiB0aXRsZSBiYWNrZHJvcCB0byBzdGFydCBjbGVhbmx5XG4gICAgdGhpcy50aXRsZU92ZXJsYXkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgaWYgKGUudGFyZ2V0ID09PSB0aGlzLnRpdGxlT3ZlcmxheSkge1xuICAgICAgICB0aGlzLmhhbmRsZXJzLm9uU3RhcnQoKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRoaXMucGxheUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuaGFuZGxlcnMub25Ub2dnbGVSdW4oKSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0ZXAnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmhhbmRsZXJzLm9uU3RlcCgpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXNldCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuaGFuZGxlcnMub25SZXNldCgpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1ldmFsLXJlc3RhcnQnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmhhbmRsZXJzLm9uUmVzZXQoKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcHJlc2V0LWJhbGFuY2VkJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5oYW5kbGVycy5vblByZXNldCgnYmFsYW5jZWQnKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcHJlc2V0LXNwcmludCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuaGFuZGxlcnMub25QcmVzZXQoJ3NwcmludCcpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5tdXRlQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5oYW5kbGVycy5vblRvZ2dsZU11dGUoKSk7XG5cbiAgICBjb25zdCBkaXNtaXNzT2JqID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1kaXNtaXNzLW9iaicpO1xuICAgIGRpc21pc3NPYmo/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5vYmplY3RpdmVTdHJpcC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBzeW5jTXV0ZShtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMubXV0ZUJ0bi50ZXh0Q29udGVudCA9IG11dGVkID8gJ1NGWDogT0ZGJyA6ICdTRlg6IE9OJztcbiAgICB0aGlzLm11dGVCdG4uY2xhc3NMaXN0LnRvZ2dsZSgnbXV0ZWQnLCBtdXRlZCk7XG4gIH1cblxuICBwdWJsaWMgc3luYyhzbmFwOiBTaW1TbmFwc2hvdCk6IHZvaWQge1xuICAgIC8vIFRpdGxlICYgRXZhbCB2aXNpYmlsaXR5XG4gICAgY29uc3QgaXNUaXRsZSA9IHNuYXAuc2NyZWVuID09PSAndGl0bGUnO1xuICAgIGRvY3VtZW50LmJvZHkuY2xhc3NMaXN0LnRvZ2dsZSgnb24tdGl0bGUnLCBpc1RpdGxlKTtcbiAgICB0aGlzLnRpdGxlT3ZlcmxheS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhaXNUaXRsZSk7XG4gICAgdGhpcy5ldmFsTW9kYWwuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgc25hcC5zY3JlZW4gIT09ICdnYW1lb3ZlcicpO1xuXG4gICAgLy8gWWVhciAmIEVtaXNzaW9uc1xuICAgIHRoaXMueWVhckRpc3BsYXkudGV4dENvbnRlbnQgPSBTdHJpbmcoTWF0aC5mbG9vcihzbmFwLnllYXIpKTtcbiAgICB0aGlzLmVtaXNzaW9uc1JlYWRvdXQudGV4dENvbnRlbnQgPSBgJHtzbmFwLm5ldEVtaXNzaW9uc05vdy50b0ZpeGVkKDEpfSBHdENPXHUyMDgyL3lyYDtcblxuICAgIC8vIFBsYXkvUGF1c2UgYnV0dG9uXG4gICAgdGhpcy5wbGF5QnRuLnRleHRDb250ZW50ID0gc25hcC5ydW5uaW5nID8gJ1BBVVNFJyA6IHNuYXAueWVhciA+PSAyMTAwID8gJ0RPTkUnIDogJ1JVTic7XG4gICAgdGhpcy5wbGF5QnRuLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHNuYXAucnVubmluZyk7XG5cbiAgICAvLyBTeW5jIHNsaWRlcnMgKGltcG9ydGFudCB3aGVuIFByb3Rlc3RzIG9yIFdpbGRmaXJlcyBmb3JjZSByb2xsYmFja3MhKVxuICAgIGZvciAoY29uc3QgbWV0YSBvZiBMRVZFUl9NRVRBREFUQSkge1xuICAgICAgY29uc3QgZG9tID0gdGhpcy5sZXZlcnNEb20uZ2V0KG1ldGEuaWQpO1xuICAgICAgaWYgKCFkb20pIGNvbnRpbnVlO1xuICAgICAgY29uc3QgdmFsID0gc25hcC5sZXZlcnNbbWV0YS5pZF07XG4gICAgICBpZiAoTnVtYmVyKGRvbS5pbnB1dC52YWx1ZSkgIT09IHZhbCkge1xuICAgICAgICBkb20uaW5wdXQudmFsdWUgPSBTdHJpbmcodmFsKTtcbiAgICAgIH1cbiAgICAgIGRvbS52YWxFbC50ZXh0Q29udGVudCA9IGAke3ZhbH0lYDtcbiAgICAgIGRvbS5maWxsRWwuc3R5bGUud2lkdGggPSBgJHt2YWx9JWA7XG5cbiAgICAgIC8vIEhpZ2hsaWdodCBzdGFsbGVkIHJlbmV3YWJsZXMgb3Igd2lsZGZpcmUtaGl0IHJlZm9yZXN0YXRpb25cbiAgICAgIGNvbnN0IGlzU3RhbGxlZCA9IG1ldGEuaWQgPT09ICdyZW5ld2FibGVTdWJzaWRpZXMnICYmIHNuYXAucmVuZXdhYmxlc1N0YWxsZWRZZWFycyA+IDA7XG4gICAgICBjb25zdCBpc1dpbGRmaXJlRmxhc2ggPSBtZXRhLmlkID09PSAncmVmb3Jlc3RhdGlvbicgJiYgc25hcC53aWxkZmlyZUZsYXNoVGltZXIgPiAwO1xuICAgICAgY29uc3QgaXNQcm90ZXN0Rmxhc2ggPVxuICAgICAgICAobWV0YS5pZCA9PT0gJ3RyYW5zaXRFbGVjdHJpZmljYXRpb24nIHx8IG1ldGEuaWQgPT09ICdtZXRoYW5lQ2FwdHVyZScpICYmXG4gICAgICAgIHNuYXAucHJvdGVzdEZsYXNoVGltZXIgPiAwO1xuICAgICAgZG9tLmNhcmRFbC5jbGFzc0xpc3QudG9nZ2xlKCdhbGVydC1wdWxzZScsIGlzU3RhbGxlZCB8fCBpc1dpbGRmaXJlRmxhc2ggfHwgaXNQcm90ZXN0Rmxhc2gpO1xuICAgIH1cblxuICAgIC8vIFJpc2sgbWV0ZXJzXG4gICAgdGhpcy5wcm90ZXN0TWV0ZXIuc3R5bGUud2lkdGggPSBgJHtNYXRoLnJvdW5kKHNuYXAucHJvdGVzdFByZXNzdXJlKX0lYDtcbiAgICB0aGlzLndpbGRmaXJlTWV0ZXIuc3R5bGUud2lkdGggPSBgJHtNYXRoLnJvdW5kKHNuYXAud2lsZGZpcmVSaXNrKX0lYDtcbiAgICB0aGlzLndpbGRmaXJlQmFkZ2UudGV4dENvbnRlbnQgPSBgJHtNYXRoLnJvdW5kKHNuYXAud2lsZGZpcmVSaXNrKX0lYDtcbiAgICB0aGlzLndpbGRmaXJlQmFkZ2Uuc3R5bGUuY29sb3IgPVxuICAgICAgc25hcC53aWxkZmlyZVJpc2sgPj0gNjUgPyAnI2Y4NzE3MScgOiBzbmFwLndpbGRmaXJlUmlzayA+PSAzNSA/ICcjZmJiZjI0JyA6ICcjMzRkMzk5JztcblxuICAgIHRoaXMucHJvdGVzdENhcmQuY2xhc3NMaXN0LnRvZ2dsZShcbiAgICAgICdjcmlzaXMtZmxhc2gnLFxuICAgICAgc25hcC5wcm90ZXN0Rmxhc2hUaW1lciA+IDAgfHwgc25hcC5ob3VzZWhvbGRDb3N0ID4gQUZGT1JEQUJMRV9DT1NUXG4gICAgKTtcbiAgICB0aGlzLmJ1ZGdldENhcmQuY2xhc3NMaXN0LnRvZ2dsZShcbiAgICAgICdjcmlzaXMtZmxhc2gnLFxuICAgICAgc25hcC5idWRnZXRGbGFzaFRpbWVyID4gMCB8fCBzbmFwLnJlbmV3YWJsZXNTdGFsbGVkWWVhcnMgPiAwXG4gICAgKTtcblxuICAgIC8vIFVwZGF0ZSBDcmlzaXMgVGlja2VyIG9ubHkgd2hlbiB0b3AgZXZlbnQgY2hhbmdlc1xuICAgIGNvbnN0IHRvcElkID0gc25hcC5ldmVudHMubGVuZ3RoID4gMCA/IHNuYXAuZXZlbnRzWzBdLmlkIDogLTE7XG4gICAgaWYgKHRvcElkICE9PSB0aGlzLmxhc3RFdmVudFRvcElkKSB7XG4gICAgICB0aGlzLmxhc3RFdmVudFRvcElkID0gdG9wSWQ7XG4gICAgICB0aGlzLnJlbmRlclRpY2tlcihzbmFwKTtcbiAgICB9XG5cbiAgICAvLyBQb3B1bGF0ZSBldmFsdWF0aW9uIG1vZGFsIG9uIGdhbWVvdmVyXG4gICAgaWYgKHNuYXAuc2NyZWVuID09PSAnZ2FtZW92ZXInICYmIHNuYXAuZXZhbHVhdGlvbikge1xuICAgICAgY29uc3QgZXYgPSBzbmFwLmV2YWx1YXRpb247XG4gICAgICB0aGlzLmV2YWxHcmFkZS50ZXh0Q29udGVudCA9IGV2LmdyYWRlO1xuICAgICAgdGhpcy5ldmFsR3JhZGUuZGF0YXNldC5ncmFkZSA9IGV2LmdyYWRlO1xuICAgICAgdGhpcy5ldmFsSGVhZGxpbmUudGV4dENvbnRlbnQgPSBldi5oZWFkbGluZTtcbiAgICAgIHRoaXMuZXZhbFN1YnRleHQudGV4dENvbnRlbnQgPSBldi5zdWJ0ZXh0O1xuICAgICAgdGhpcy5ldmFsU3RhdHMuaW5uZXJIVE1MID0gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwiZXZhbC1zdGF0XCI+PHNwYW4+MjEwMCBXYXJtaW5nPC9zcGFuPjxzdHJvbmcgc3R5bGU9XCJjb2xvcjoke2V2LmZpbmFsVGVtcDIxMDAgPCAyLjAgPyAnIzM0ZDM5OScgOiAnI2Y4NzE3MSd9XCI+KyR7ZXYuZmluYWxUZW1wMjEwMC50b0ZpeGVkKDIpfVx1MDBCMEM8L3N0cm9uZz48L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImV2YWwtc3RhdFwiPjxzcGFuPkF2ZyBQb3dlciBCaWxsPC9zcGFuPjxzdHJvbmcgc3R5bGU9XCJjb2xvcjoke2V2LmF2Z0hvdXNlaG9sZENvc3QgPD0gMTg1ID8gJyMzNGQzOTknIDogJyNmYmJmMjQnfVwiPiQke2V2LmF2Z0hvdXNlaG9sZENvc3R9L21vPC9zdHJvbmc+PC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJldmFsLXN0YXRcIj48c3Bhbj5Qb2xpY3kgQ3Jpc2VzPC9zcGFuPjxzdHJvbmc+JHtldi50b3RhbENyaXNlc308L3N0cm9uZz48L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImV2YWwtc3RhdFwiPjxzcGFuPkRlc2sgU2NvcmU8L3NwYW4+PHN0cm9uZyBzdHlsZT1cImNvbG9yOiMyMmQzZWVcIj4ke2V2LnNjb3JlfTwvc3Ryb25nPjwvZGl2PlxuICAgICAgYDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclRpY2tlcihzbmFwOiBTaW1TbmFwc2hvdCk6IHZvaWQge1xuICAgIHRoaXMudGlja2VyTGlzdC5pbm5lckhUTUwgPSAnJztcbiAgICBmb3IgKGNvbnN0IGV2IG9mIHNuYXAuZXZlbnRzLnNsaWNlKDAsIDYpKSB7XG4gICAgICBjb25zdCBpdGVtID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBpdGVtLmNsYXNzTmFtZSA9IGB0aWNrZXItaXRlbSBzZXYtJHtldi5zZXZlcml0eX1gO1xuICAgICAgaXRlbS5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJ0aWNrZXItaGVhZFwiPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwidGlja2VyLXlyXCI+JHtldi55ZWFyfTwvc3Bhbj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cInRpY2tlci10aXRsZVwiPiR7ZXYudGl0bGV9PC9zcGFuPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInRpY2tlci1kZXRhaWxcIj4ke2V2LmRldGFpbH08L2Rpdj5cbiAgICAgIGA7XG4gICAgICB0aGlzLnRpY2tlckxpc3QuYXBwZW5kQ2hpbGQoaXRlbSk7XG4gICAgfVxuICB9XG59XG4iLCAiaW1wb3J0IHsgRGVza0F1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBEYXNoYm9hcmRDaGFydHMgfSBmcm9tICcuL2NoYXJ0cyc7XG5pbXBvcnQgeyBDbGltYXRlU2ltIH0gZnJvbSAnLi9zaW0nO1xuaW1wb3J0IHR5cGUgeyBHYW1lSGFuZGxlLCBMZXZlcklkIH0gZnJvbSAnLi90eXBlcyc7XG5pbXBvcnQgeyBEZXNrVUkgfSBmcm9tICcuL3VpJztcblxuZnVuY3Rpb24gaW5pdCgpOiB2b2lkIHtcbiAgY29uc3QgYXVkaW8gPSBuZXcgRGVza0F1ZGlvKCk7XG5cbiAgY29uc3Qgc2ltID0gbmV3IENsaW1hdGVTaW0oe1xuICAgIG9uQ3Jpc2lzOiAodHlwZSkgPT4ge1xuICAgICAgYXVkaW8ucGxheUNyaXNpc0FsZXJ0KHR5cGUpO1xuICAgICAgaWYgKHR5cGVvZiBuYXZpZ2F0b3IgIT09ICd1bmRlZmluZWQnICYmIG5hdmlnYXRvci52aWJyYXRlKSB7XG4gICAgICAgIG5hdmlnYXRvci52aWJyYXRlKDI1KTtcbiAgICAgIH1cbiAgICB9LFxuICAgIG9uU3RhYmlsaXplZDogKCkgPT4ge1xuICAgICAgYXVkaW8ucGxheVN0YWJpbGl6ZWRDaGltZSgpO1xuICAgIH0sXG4gICAgb25HYW1lT3ZlcjogKHN1bW1hcnkpID0+IHtcbiAgICAgIGlmIChzdW1tYXJ5LnZpY3RvcnkpIHtcbiAgICAgICAgYXVkaW8ucGxheVN0YWJpbGl6ZWRDaGltZSgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYXVkaW8ucGxheUNyaXNpc0FsZXJ0KCdidWRnZXRfY3V0Jyk7XG4gICAgICB9XG4gICAgfSxcbiAgfSk7XG5cbiAgY29uc3QgY2hhcnRzID0gbmV3IERhc2hib2FyZENoYXJ0cyh7XG4gICAgZW5lcmd5Q2FudmFzOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5lcmd5LWNoYXJ0LWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50LFxuICAgIHRlbXBDYW52YXM6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0ZW1wLWNoYXJ0LWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50LFxuICAgIHRlbXBEaWFsQ2FudmFzOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGVtcC1kaWFsLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50LFxuICAgIGNvc3RHYXVnZUNhbnZhczogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Nvc3QtZ2F1Z2UtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQsXG4gICAgYnVkZ2V0R2F1Z2VDYW52YXM6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidWRnZXQtZ2F1Z2UtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQsXG4gIH0pO1xuXG4gIGNvbnN0IHVpID0gbmV3IERlc2tVSSh7XG4gICAgb25TdGFydDogKCkgPT4ge1xuICAgICAgdm9pZCBhdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICBzaW0uc3RhcnQoKTtcbiAgICAgIHN5bmNBbGwoMC4wMTYpO1xuICAgIH0sXG4gICAgb25Ub2dnbGVSdW46ICgpID0+IHtcbiAgICAgIHZvaWQgYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIGF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgc2ltLnRvZ2dsZVJ1bm5pbmcoKTtcbiAgICAgIHN5bmNBbGwoMC4wMTYpO1xuICAgIH0sXG4gICAgb25TdGVwOiAoKSA9PiB7XG4gICAgICB2b2lkIGF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICBhdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHNpbS5zdGVwWWVhcnMoNSk7XG4gICAgICBzeW5jQWxsKDAuMDE2KTtcbiAgICB9LFxuICAgIG9uUmVzZXQ6ICgpID0+IHtcbiAgICAgIHZvaWQgYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIGF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgc2ltLnJlc2V0KHRydWUpO1xuICAgICAgc3luY0FsbCgwLjAxNik7XG4gICAgfSxcbiAgICBvblByZXNldDogKHByZXNldCkgPT4ge1xuICAgICAgdm9pZCBhdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICBpZiAoc2ltLnNjcmVlbiA9PT0gJ3RpdGxlJykgc2ltLnN0YXJ0KCk7XG4gICAgICBzaW0uYXBwbHlQcmVzZXQocHJlc2V0KTtcbiAgICAgIHN5bmNBbGwoMC4wMTYpO1xuICAgIH0sXG4gICAgb25Ub2dnbGVNdXRlOiAoKSA9PiB7XG4gICAgICBjb25zdCBtdXRlZCA9IGF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgIHVpLnN5bmNNdXRlKG11dGVkKTtcbiAgICB9LFxuICAgIG9uTGV2ZXJDaGFuZ2U6IChpZDogTGV2ZXJJZCwgdmFsdWU6IG51bWJlcikgPT4ge1xuICAgICAgdm9pZCBhdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgaWYgKHNpbS5zY3JlZW4gPT09ICd0aXRsZScpIHNpbS5zdGFydCgpO1xuICAgICAgc2ltLnNldExldmVyKGlkLCB2YWx1ZSk7XG4gICAgICBhdWRpby5wbGF5U2xpZGVyVGljayh2YWx1ZSAvIDEwMCk7XG4gICAgICBzeW5jQWxsKDAuMDE2KTtcbiAgICB9LFxuICB9KTtcblxuICB1aS5zeW5jTXV0ZShhdWRpby5pc011dGVkKCkpO1xuXG4gIC8vIEtleWJvYXJkIHNob3J0Y3V0c1xuICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgaWYgKGUudGFyZ2V0IGluc3RhbmNlb2YgSFRNTElucHV0RWxlbWVudCkgcmV0dXJuO1xuICAgIGlmIChlLmNvZGUgPT09ICdTcGFjZScpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHZvaWQgYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIGlmIChzaW0uc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAgIHNpbS5zdGFydCgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgc2ltLnRvZ2dsZVJ1bm5pbmcoKTtcbiAgICAgIH1cbiAgICAgIGF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgc3luY0FsbCgwLjAxNik7XG4gICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ3InIHx8IGUua2V5ID09PSAnUicpIHtcbiAgICAgIHNpbS5yZXNldCh0cnVlKTtcbiAgICAgIGF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgc3luY0FsbCgwLjAxNik7XG4gICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ20nIHx8IGUua2V5ID09PSAnTScpIHtcbiAgICAgIHVpLnN5bmNNdXRlKGF1ZGlvLnRvZ2dsZU11dGUoKSk7XG4gICAgfVxuICB9KTtcblxuICAvLyBFeHBvc2UgZGV0ZXJtaW5pc3RpYyB3aW5kb3cuZ2FtZSBoYW5kbGUgZm9yIHBmLXBsYXl0ZXN0IGFuZCBpbnNwZWN0aW9uXG4gIGNvbnN0IGdhbWVIYW5kbGU6IEdhbWVIYW5kbGUgPSB7XG4gICAgc3RhdGU6IHtcbiAgICAgIHNjcmVlbjogc2ltLnNjcmVlbixcbiAgICAgIHNjb3JlOiBzaW0uZ2V0U2NvcmUoKSxcbiAgICAgIGxpdmVzOiAzLFxuICAgICAgcGxheWVyOiB7XG4gICAgICAgIHllYXI6IHNpbS55ZWFyLFxuICAgICAgICBwcm9qZWN0ZWRUZW1wMjEwMDogc2ltLnByb2plY3RlZFRlbXAyMTAwLFxuICAgICAgICBob3VzZWhvbGRDb3N0OiBzaW0uaG91c2Vob2xkQ29zdCxcbiAgICAgICAgYnVkZ2V0UmVzZXJ2ZTogc2ltLmJ1ZGdldFJlc2VydmUsXG4gICAgICAgIHVuZGVyMkM6IHNpbS5wcm9qZWN0ZWRUZW1wMjEwMCA8IDIuMCxcbiAgICAgIH0sXG4gICAgICBsZXZlcnM6IHsgLi4uc2ltLmxldmVycyB9LFxuICAgICAgY3Jpc2lzQ291bnQ6IHNpbS5jcmlzaXNDb3VudCxcbiAgICAgIHJ1bm5pbmc6IHNpbS5ydW5uaW5nLFxuICAgIH0sXG4gICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLmNlaWwoc2Vjb25kcyAvIDAuMDUpKTtcbiAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgIHNpbS51cGRhdGUoZHQpO1xuICAgICAgfVxuICAgICAgc3luY0FsbCgwLjA1KTtcbiAgICB9LFxuICAgIHBhdXNlKCkge1xuICAgICAgc2ltLnJ1bm5pbmcgPSBmYWxzZTtcbiAgICAgIHN5bmNBbGwoMC4wMTYpO1xuICAgIH0sXG4gICAgcmVzdW1lKCkge1xuICAgICAgaWYgKHNpbS5zY3JlZW4gPT09ICd0aXRsZScpIHNpbS5zdGFydCgpO1xuICAgICAgZWxzZSBzaW0ucnVubmluZyA9IHRydWU7XG4gICAgICBzeW5jQWxsKDAuMDE2KTtcbiAgICB9LFxuICAgIHN0YXJ0KCkge1xuICAgICAgc2ltLnN0YXJ0KCk7XG4gICAgICBzeW5jQWxsKDAuMDE2KTtcbiAgICB9LFxuICAgIHJlc2V0KCkge1xuICAgICAgc2ltLnJlc2V0KHRydWUpO1xuICAgICAgc3luY0FsbCgwLjAxNik7XG4gICAgfSxcbiAgICBzZXRMZXZlcihpZDogTGV2ZXJJZCwgdmFsdWU6IG51bWJlcikge1xuICAgICAgc2ltLnNldExldmVyKGlkLCB2YWx1ZSk7XG4gICAgICBzeW5jQWxsKDAuMDE2KTtcbiAgICB9LFxuICB9O1xuICB3aW5kb3cuZ2FtZSA9IGdhbWVIYW5kbGU7XG5cbiAgZnVuY3Rpb24gdXBkYXRlSGFuZGxlKCk6IHZvaWQge1xuICAgIGNvbnN0IHNuYXAgPSBzaW0uZ2V0U25hcHNob3QoKTtcbiAgICBnYW1lSGFuZGxlLnN0YXRlLnNjcmVlbiA9IHNuYXAuc2NyZWVuO1xuICAgIGdhbWVIYW5kbGUuc3RhdGUuc2NvcmUgPSBzbmFwLnNjb3JlO1xuICAgIGdhbWVIYW5kbGUuc3RhdGUubGl2ZXMgPSBzbmFwLmxpdmVzO1xuICAgIGdhbWVIYW5kbGUuc3RhdGUucGxheWVyID0ge1xuICAgICAgeWVhcjogTWF0aC5yb3VuZChzbmFwLnllYXIgKiAxMCkgLyAxMCxcbiAgICAgIHByb2plY3RlZFRlbXAyMTAwOiBOdW1iZXIoc25hcC5wcm9qZWN0ZWRUZW1wMjEwMC50b0ZpeGVkKDIpKSxcbiAgICAgIGhvdXNlaG9sZENvc3Q6IHNuYXAuaG91c2Vob2xkQ29zdCxcbiAgICAgIGJ1ZGdldFJlc2VydmU6IE1hdGgucm91bmQoc25hcC5idWRnZXRSZXNlcnZlKSxcbiAgICAgIHVuZGVyMkM6IHNuYXAudW5kZXIyQyxcbiAgICB9O1xuICAgIGdhbWVIYW5kbGUuc3RhdGUubGV2ZXJzID0geyAuLi5zbmFwLmxldmVycyB9O1xuICAgIGdhbWVIYW5kbGUuc3RhdGUuY3Jpc2lzQ291bnQgPSBzbmFwLmNyaXNpc0NvdW50O1xuICAgIGdhbWVIYW5kbGUuc3RhdGUucnVubmluZyA9IHNuYXAucnVubmluZztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNBbGwoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNuYXAgPSBzaW0uZ2V0U25hcHNob3QoKTtcbiAgICB1aS5zeW5jKHNuYXApO1xuICAgIGNoYXJ0cy5yZW5kZXIoc25hcCwgZHQpO1xuICAgIHVwZGF0ZUhhbmRsZSgpO1xuICB9XG5cbiAgLy8gTWFpbiA2MGZwcyBhbmltYXRpb24gJiBzaW11bGF0aW9uIGxvb3BcbiAgbGV0IGxhc3RUcyA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICBmdW5jdGlvbiBmcmFtZSh0czogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjEsIE1hdGgubWF4KDAuMDAxLCAodHMgLSBsYXN0VHMpIC8gMTAwMCkpO1xuICAgIGxhc3RUcyA9IHRzO1xuICAgIHNpbS51cGRhdGUoZHQpO1xuICAgIHN5bmNBbGwoZHQpO1xuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZShmcmFtZSk7XG4gIH1cblxuICAvLyBXYWl0IGZvciBidW5kbGVkIE9GTCBmb250cyBiZWZvcmUgZmlyc3QgY2FudmFzIGRyYXcgc28gY2FudmFzIHRleHQgdXNlcyBTcGFjZU1vbm8gJiBDaGFrcmFQZXRjaFxuICBjb25zdCByZWFkeSA9IGRvY3VtZW50LmZvbnRzID8gZG9jdW1lbnQuZm9udHMucmVhZHkgOiBQcm9taXNlLnJlc29sdmUoKTtcbiAgcmVhZHkudGhlbigoKSA9PiB7XG4gICAgc3luY0FsbCgwLjAxNik7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGZyYW1lKTtcbiAgfSk7XG5cbiAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsICgpID0+IHtcbiAgICBzeW5jQWxsKDAuMDE2KTtcbiAgfSk7XG59XG5cbmlmIChkb2N1bWVudC5yZWFkeVN0YXRlID09PSAnbG9hZGluZycpIHtcbiAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignRE9NQ29udGVudExvYWRlZCcsIGluaXQpO1xufSBlbHNlIHtcbiAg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
