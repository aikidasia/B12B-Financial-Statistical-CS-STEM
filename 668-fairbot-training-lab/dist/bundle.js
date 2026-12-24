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
  var LabAudio = class {
    mgr;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.65,
        muteStorageKey: "fairbot_lab_muted",
        defaultSfxMinGapMs: 40
      });
    }
    async initAndUnlock() {
      this.mgr.unlock();
      if (!this.loaded) {
        this.loaded = true;
        await this.mgr.load({
          bgm: "assets/audio/bgm_lab.mp3",
          click: "assets/audio/sfx_click.wav",
          tick: "assets/audio/sfx_tick.wav",
          motor: "assets/audio/sfx_motor.wav",
          correct: "assets/audio/sfx_correct.wav",
          alert: "assets/audio/sfx_alert.wav",
          override: "assets/audio/sfx_override.wav",
          fanfare: "assets/audio/sfx_fanfare.wav"
        });
      }
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 600 });
      }
    }
    play(key) {
      this.mgr.unlock();
      this.mgr.playSfx(key, { jitter: key === "click" || key === "tick" ? 0.06 : 0 });
    }
    toggleMute() {
      this.mgr.toggleMute();
      return this.mgr.isMuted();
    }
    isMuted() {
      return this.mgr.isMuted();
    }
  };

  // src/ml.ts
  var SCENARIOS = [
    {
      id: "rainy",
      name: "1. Rainy Sidewalk",
      shortName: "1. Rainy",
      cost: 0,
      description: "Sunny start followed by a sudden downpour with slick reflective puddles.",
      weatherLabel: "DOWNPOUR",
      rainIntensity: 0.72,
      fogAlpha: 0,
      nightTint: false,
      seed: 101
    },
    {
      id: "downpour",
      name: "2. Heavy Downpour",
      shortName: "2. Downpour",
      cost: 250,
      description: "Intense rain drops camera contrast sharply while puddle glare spikes.",
      weatherLabel: "STORM",
      rainIntensity: 1,
      fogAlpha: 0.08,
      nightTint: false,
      seed: 207
    },
    {
      id: "night",
      name: "3. Nighttime Glare",
      shortName: "3. Night Glare",
      cost: 500,
      description: "Low-light wet pavement with bright headlamp reflections on slick puddles.",
      weatherLabel: "NIGHT RAIN",
      rainIntensity: 0.65,
      fogAlpha: 0.05,
      nightTint: true,
      seed: 313
    },
    {
      id: "fog",
      name: "4. Foggy Crosswalk",
      shortName: "4. Foggy",
      cost: 800,
      description: "Dense coastal mist reduces obstacle edge clarity across busy pedestrian crossings.",
      weatherLabel: "HEAVY FOG",
      rainIntensity: 0.35,
      fogAlpha: 0.34,
      nightTint: false,
      seed: 419
    }
  ];
  function createRng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function trueBoundaryY(x) {
    const s = 1 / (1 + Math.exp(-(x - 0.49) * 7));
    return 0.28 + 0.4 * s;
  }
  function generateInitialDataset(scenarioId) {
    const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
    const rng = createRng(scenario.seed + 17);
    const points = [];
    for (let i = 0; i < 6; i++) {
      const x = 0.56 + rng() * 0.36;
      const b = trueBoundaryY(x);
      const y = Math.max(0.42, b - 0.06 - rng() * 0.2);
      points.push({
        id: `s-safe-${i}`,
        x,
        y,
        label: 0,
        weather: "sunny",
        active: true
      });
    }
    for (let i = 0; i < 6; i++) {
      const x = 0.56 + rng() * 0.36;
      const b = trueBoundaryY(x);
      const y = Math.min(0.95, b + 0.06 + rng() * 0.21);
      points.push({
        id: `s-haz-${i}`,
        x,
        y,
        label: 1,
        weather: "sunny",
        active: true
      });
    }
    for (let i = 0; i < 6; i++) {
      const x = 0.08 + rng() * 0.37;
      const b = trueBoundaryY(x);
      const y = Math.max(0.06, b - 0.05 - rng() * 0.17);
      points.push({
        id: `r-safe-${i}`,
        x,
        y,
        label: 0,
        weather: "rainy",
        active: i === 0
        // only 1 rainy safe sample initially
      });
    }
    for (let i = 0; i < 6; i++) {
      const x = 0.08 + rng() * 0.37;
      const b = trueBoundaryY(x);
      const y = Math.min(0.62, b + 0.08 + rng() * 0.22);
      points.push({
        id: `r-haz-${i}`,
        x,
        y,
        label: 1,
        weather: "rainy",
        active: false
        // 0 rainy hazards initially -> Sunny-only boundary stays at y ≈ 0.68!
      });
    }
    points.push(
      {
        id: "noise-1",
        x: 0.74,
        y: 0.48,
        // Sunny safe region, mislabeled as Hazard (glare glitch)
        label: 1,
        weather: "sunny",
        active: true,
        isNoise: true
      },
      {
        id: "noise-2",
        x: 0.24,
        y: 0.48,
        // Rainy hazard region, mislabeled as Safe (raindrop blur)
        label: 0,
        weather: "rainy",
        active: false,
        // activates when player balances rainy data!
        isNoise: true
      },
      {
        id: "noise-3",
        x: 0.3,
        y: 0.16,
        // Rainy safe puddle region, mislabeled as Hazard (puddle glare)
        label: 1,
        weather: "rainy",
        active: false,
        isNoise: true
      }
    );
    return points;
  }
  function generateTestStreet(scenarioId, runIndex) {
    const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
    const rng = createRng(scenario.seed * 31 + runIndex * 97 + 5);
    const objects = [];
    const count = 10;
    for (let i = 0; i < count; i++) {
      const weather = i < 3 ? "sunny" : "rainy";
      const isHazard = i % 2 === 1 ? true : rng() < 0.45;
      const actual = isHazard ? 1 : 0;
      let fx;
      let fy;
      let kind;
      if (weather === "sunny") {
        fx = 0.58 + rng() * 0.34;
        const b = trueBoundaryY(fx);
        if (actual === 1) {
          fy = Math.min(0.94, b + 0.08 + rng() * 0.18);
          kind = rng() < 0.55 ? "cone" : "pedestrian";
        } else {
          fy = Math.max(0.42, b - 0.08 - rng() * 0.18);
          kind = "clear";
        }
      } else {
        const shift = scenario.id === "downpour" ? -0.03 : scenario.id === "fog" ? -0.02 : 0;
        fx = Math.max(0.06, 0.09 + rng() * 0.36 + shift);
        const b = trueBoundaryY(fx);
        if (actual === 1) {
          fy = Math.min(0.6, b + 0.09 + rng() * 0.2);
          kind = rng() < 0.5 ? "pedestrian" : "cone";
        } else {
          fy = Math.max(0.07, b - 0.05 - rng() * 0.16);
          kind = rng() < 0.78 ? "puddle" : "clear";
        }
      }
      objects.push({
        id: `test-${runIndex}-${i}`,
        xPos: 0.13 + i / (count - 1) * 0.79,
        laneOffset: (rng() - 0.5) * 0.32,
        kind,
        weather,
        featureX: fx,
        featureY: fy,
        actual,
        scanned: false
      });
    }
    return objects;
  }
  var FairBotModel = class {
    w0 = 0;
    w1 = 0;
    w2 = 1;
    centers = [];
    alphas = [];
    sigma = 0.32;
    complexity = 2;
    train(points, complexity) {
      this.complexity = Math.max(1, Math.min(10, Math.round(complexity)));
      const active = points.filter((p) => p.active);
      this.centers = active;
      this.alphas = new Array(active.length).fill(0);
      if (active.length === 0) {
        this.w0 = -0.5;
        this.w1 = 0;
        this.w2 = 1;
        return;
      }
      let w0 = -0.5;
      let w1 = 0;
      let w2 = 1;
      const lr = 0.6;
      const l2 = 8e-3;
      const n = active.length;
      for (let iter = 0; iter < 140; iter++) {
        let g0 = 0;
        let g1 = 0;
        let g2 = 0;
        for (let i = 0; i < n; i++) {
          const p = active[i];
          const z = w0 + w1 * p.x + w2 * p.y;
          const pred = 1 / (1 + Math.exp(-Math.max(-18, Math.min(18, z))));
          const err = pred - p.label;
          g0 += err;
          g1 += err * p.x;
          g2 += err * p.y;
        }
        w0 -= lr / n * g0;
        w1 -= lr / n * g1 + l2 * w1;
        w2 -= lr / n * g2 + l2 * w2;
      }
      this.w0 = w0;
      this.w1 = w1;
      this.w2 = w2;
      if (this.complexity <= 2) {
        if (this.complexity === 1) {
          this.w1 *= 0.2;
        }
        return;
      }
      const t = (this.complexity - 3) / 7;
      this.sigma = 0.34 * Math.pow(0.185, t);
      const reg = 0.22 * Math.pow(0.012, t);
      const inv2Sig2 = 1 / (2 * this.sigma * this.sigma);
      const K = Array.from({ length: n }, () => new Array(n).fill(0));
      for (let i = 0; i < n; i++) {
        for (let j = i; j < n; j++) {
          const dx = active[i].x - active[j].x;
          const dy = active[i].y - active[j].y;
          const val = Math.exp(-(dx * dx + dy * dy) * inv2Sig2);
          K[i][j] = val;
          K[j][i] = val;
        }
      }
      const alphas = new Array(n).fill(0);
      const kLr = 0.45;
      const iters = this.complexity >= 7 ? 160 : 95;
      for (let iter = 0; iter < iters; iter++) {
        for (let i = 0; i < n; i++) {
          let z = this.w0 + this.w1 * active[i].x + this.w2 * active[i].y;
          for (let j = 0; j < n; j++) {
            z += alphas[j] * K[i][j];
          }
          const pred = 1 / (1 + Math.exp(-Math.max(-18, Math.min(18, z))));
          const err = pred - active[i].label;
          alphas[i] -= kLr * (err + reg * alphas[i]);
        }
      }
      this.alphas = alphas;
    }
    predictProb(x, y) {
      let z = this.w0 + this.w1 * x + this.w2 * y;
      if (this.complexity > 2 && this.centers.length > 0) {
        const inv2Sig2 = 1 / (2 * this.sigma * this.sigma);
        for (let i = 0; i < this.centers.length; i++) {
          const a = this.alphas[i];
          if (Math.abs(a) < 1e-5) continue;
          const dx = x - this.centers[i].x;
          const dy = y - this.centers[i].y;
          z += a * Math.exp(-(dx * dx + dy * dy) * inv2Sig2);
        }
      }
      return 1 / (1 + Math.exp(-Math.max(-18, Math.min(18, z))));
    }
    predict(x, y) {
      return this.predictProb(x, y) >= 0.5 ? 1 : 0;
    }
    evaluateTrainAccuracy(points) {
      const active = points.filter((p) => p.active);
      if (active.length === 0) return 0;
      let correct = 0;
      for (const p of active) {
        if (this.predict(p.x, p.y) === p.label) correct++;
      }
      return correct / active.length;
    }
  };
  function computeMetrics(objects) {
    let tp = 0;
    let fp = 0;
    let tn = 0;
    let fn = 0;
    for (const obj of objects) {
      if (!obj.scanned || !obj.outcome) continue;
      if (obj.outcome === "TP") tp++;
      else if (obj.outcome === "FP") fp++;
      else if (obj.outcome === "TN") tn++;
      else if (obj.outcome === "FN") fn++;
    }
    const total = tp + fp + tn + fn;
    const precision = tp + fp > 0 ? tp / (tp + fp) : null;
    const recall = tp + fn > 0 ? tp / (tp + fn) : null;
    const f1 = precision !== null && recall !== null && precision + recall > 0 ? 2 * precision * recall / (precision + recall) : null;
    const accuracy = total > 0 ? (tp + tn) / total : null;
    return { tp, fp, tn, fn, precision, recall, f1, accuracy };
  }

  // src/scatterCanvas.ts
  var ScatterPlotCanvas = class {
    canvas;
    ctx;
    callbacks;
    width = 400;
    height = 300;
    dpr = 1;
    pad = { left: 40, right: 14, top: 14, bottom: 30 };
    // Offscreen heatmap cache
    heatCanvas;
    heatCtx;
    heatDirty = true;
    hoveredId = null;
    pulseTime = 0;
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2D context unavailable for scatter canvas");
      this.ctx = ctx;
      this.callbacks = callbacks;
      this.heatCanvas = document.createElement("canvas");
      this.heatCanvas.width = 80;
      this.heatCanvas.height = 64;
      const hctx = this.heatCanvas.getContext("2d");
      if (!hctx) throw new Error("2D context unavailable for heatmap");
      this.heatCtx = hctx;
      this.bindEvents();
      this.resize();
    }
    resize() {
      const rect = this.canvas.parentElement?.getBoundingClientRect();
      if (!rect || rect.width < 10 || rect.height < 10) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.floor(rect.width);
      this.height = Math.floor(rect.height);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
    markBoundaryDirty() {
      this.heatDirty = true;
    }
    plotRect() {
      const x0 = this.pad.left;
      const y0 = this.pad.top;
      const w = Math.max(40, this.width - this.pad.left - this.pad.right);
      const h = Math.max(40, this.height - this.pad.top - this.pad.bottom);
      return { x0, y0, w, h };
    }
    toCanvas(fx, fy) {
      const { x0, y0, w, h } = this.plotRect();
      return {
        cx: x0 + fx * w,
        cy: y0 + (1 - fy) * h
      };
    }
    toFeature(cx, cy) {
      const { x0, y0, w, h } = this.plotRect();
      return {
        fx: Math.max(0.03, Math.min(0.97, (cx - x0) / w)),
        fy: Math.max(0.03, Math.min(0.97, 1 - (cy - y0) / h))
      };
    }
    latestPoints = [];
    latestMode = "toggle";
    bindEvents() {
      this.canvas.addEventListener("pointerdown", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        if (this.latestMode === "toggle") {
          const hit = this.findNearestPoint(cx, cy, 20);
          if (hit) {
            this.callbacks.onTogglePoint(hit.id);
          }
        } else {
          const { x0, y0, w, h } = this.plotRect();
          if (cx >= x0 && cx <= x0 + w && cy >= y0 && cy <= y0 + h) {
            const { fx, fy } = this.toFeature(cx, cy);
            this.callbacks.onAddPoint(fx, fy);
          }
        }
      });
      this.canvas.addEventListener("pointermove", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        const hit = this.findNearestPoint(cx, cy, 18);
        this.hoveredId = hit ? hit.id : null;
        this.canvas.style.cursor = this.latestMode === "toggle" ? hit ? "pointer" : "default" : "crosshair";
      });
      this.canvas.addEventListener("pointerleave", () => {
        this.hoveredId = null;
      });
    }
    findNearestPoint(cx, cy, maxDist) {
      let best = null;
      let bestDist = maxDist;
      for (const p of this.latestPoints) {
        const pos = this.toCanvas(p.x, p.y);
        const d = Math.hypot(pos.cx - cx, pos.cy - cy);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      return best;
    }
    rebuildHeatmap(model) {
      const gw = this.heatCanvas.width;
      const gh = this.heatCanvas.height;
      const img = this.heatCtx.createImageData(gw, gh);
      const data = img.data;
      for (let py = 0; py < gh; py++) {
        const fy = 1 - (py + 0.5) / gh;
        for (let px = 0; px < gw; px++) {
          const fx = (px + 0.5) / gw;
          const prob = model.predictProb(fx, fy);
          const idx = (py * gw + px) * 4;
          const distFromBoundary = Math.abs(prob - 0.5);
          if (distFromBoundary < 0.042) {
            data[idx] = 34;
            data[idx + 1] = 211;
            data[idx + 2] = 238;
            data[idx + 3] = Math.round(235 * (1 - distFromBoundary / 0.042));
          } else if (prob >= 0.5) {
            const strength = Math.min(1, (prob - 0.5) * 2);
            data[idx] = 244;
            data[idx + 1] = 63;
            data[idx + 2] = 94;
            data[idx + 3] = Math.round(28 + strength * 42);
          } else {
            const strength = Math.min(1, (0.5 - prob) * 2);
            data[idx] = 16;
            data[idx + 1] = 185;
            data[idx + 2] = 129;
            data[idx + 3] = Math.round(26 + strength * 38);
          }
        }
      }
      this.heatCtx.putImageData(img, 0, 0);
      this.heatDirty = false;
    }
    render(dt, model, points, mode, activeTestObj, showNoiseHints) {
      this.latestPoints = points;
      this.latestMode = mode;
      this.pulseTime += dt;
      if (this.heatDirty) {
        this.rebuildHeatmap(model);
      }
      const ctx = this.ctx;
      const { x0, y0, w, h } = this.plotRect();
      ctx.fillStyle = "#0B1221";
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.heatCanvas, x0, y0, w, h);
      ctx.restore();
      const midX = x0 + w * 0.5;
      ctx.save();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(midX, y0);
      ctx.lineTo(midX, y0 + h);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const gx = x0 + w * i / 4;
        const gy = y0 + h * i / 4;
        ctx.beginPath();
        ctx.moveTo(gx, y0);
        ctx.lineTo(gx, y0 + h);
        ctx.moveTo(x0, gy);
        ctx.lineTo(x0 + w, gy);
        ctx.stroke();
      }
      ctx.font = "700 10px ChakraPetch, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(34, 211, 238, 0.72)";
      ctx.fillText("\u{1F327} RAINY / LOW CONTRAST", x0 + 6, y0 + 13);
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(245, 158, 11, 0.72)";
      ctx.fillText("\u2600 SUNNY / HIGH CONTRAST", x0 + w - 6, y0 + 13);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x0, y0, w, h);
      for (const p of points) {
        const { cx, cy } = this.toCanvas(p.x, p.y);
        const isHover = p.id === this.hoveredId;
        const r = isHover ? 7.5 : 5.8;
        ctx.save();
        if (p.active) {
          ctx.strokeStyle = p.weather === "rainy" ? "rgba(34, 211, 238, 0.85)" : "rgba(245, 158, 11, 0.75)";
          ctx.lineWidth = isHover ? 2.2 : 1.4;
        } else {
          ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
          ctx.lineWidth = 1.2;
        }
        if (p.label === 0) {
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          if (p.active) {
            ctx.fillStyle = "#10B981";
            ctx.fill();
          } else {
            ctx.fillStyle = "rgba(16, 185, 129, 0.16)";
            ctx.fill();
          }
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(cx, cy - r * 1.15);
          ctx.lineTo(cx + r * 1.05, cy + r * 0.85);
          ctx.lineTo(cx - r * 1.05, cy + r * 0.85);
          ctx.closePath();
          if (p.active) {
            ctx.fillStyle = "#F43F5E";
            ctx.fill();
          } else {
            ctx.fillStyle = "rgba(244, 63, 94, 0.16)";
            ctx.fill();
          }
          ctx.stroke();
        }
        if (p.isNoise && p.active && (showNoiseHints || isHover)) {
          ctx.strokeStyle = "#F59E0B";
          ctx.setLineDash([2, 2]);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, r + 4.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (activeTestObj) {
        const { cx, cy } = this.toCanvas(activeTestObj.featureX, activeTestObj.featureY);
        const pulse = 1 + Math.sin(this.pulseTime * 9) * 0.18;
        const isErr = activeTestObj.outcome === "FP" || activeTestObj.outcome === "FN";
        const color = isErr ? "#F43F5E" : "#22D3EE";
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 12 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 17, cy);
        ctx.lineTo(cx - 7, cy);
        ctx.moveTo(cx + 7, cy);
        ctx.lineTo(cx + 17, cy);
        ctx.moveTo(cx, cy - 17);
        ctx.lineTo(cx, cy - 7);
        ctx.moveTo(cx, cy + 7);
        ctx.lineTo(cx, cy + 17);
        ctx.stroke();
        const tag = activeTestObj.outcome ? `${activeTestObj.outcome}` : "SCAN";
        ctx.font = "700 10px ChakraPetch, sans-serif";
        ctx.fillStyle = color;
        ctx.textAlign = "left";
        ctx.fillText(tag, Math.min(x0 + w - 34, cx + 14), Math.max(y0 + 12, cy - 8));
        ctx.restore();
      }
      ctx.fillStyle = "#94A3B8";
      ctx.font = "10px SpaceMono, monospace";
      ctx.textAlign = "center";
      ctx.fillText("Camera Contrast (0% Dark \u2192 100% Bright)", x0 + w / 2, this.height - 8);
      ctx.save();
      ctx.translate(13, y0 + h / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.fillText("Edge Clarity / Glare", 0, 0);
      ctx.restore();
    }
  };

  // src/trackCanvas.ts
  var TestTrackCanvas = class {
    canvas;
    ctx;
    width = 560;
    height = 220;
    dpr = 1;
    sprites = {
      fairbot: null,
      cone: null,
      pedestrian: null,
      puddle: null
    };
    rainDrops = [];
    time = 0;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2D context unavailable for track canvas");
      this.ctx = ctx;
      this.loadSprites();
      this.initRain();
      this.resize();
    }
    loadSprites() {
      const map = {
        fairbot: "assets/sprites/fairbot.png",
        cone: "assets/sprites/hazard_cone.png",
        pedestrian: "assets/sprites/pedestrian.png",
        puddle: "assets/sprites/puddle.png"
      };
      Object.keys(map).forEach((key) => {
        const img = new Image();
        img.src = map[key];
        img.onload = () => {
          this.sprites[key] = img;
        };
      });
    }
    initRain() {
      this.rainDrops = [];
      for (let i = 0; i < 65; i++) {
        this.rainDrops.push({
          x: Math.random(),
          y: Math.random(),
          speed: 0.7 + Math.random() * 0.7,
          len: 10 + Math.random() * 12
        });
      }
    }
    resize() {
      const rect = this.canvas.parentElement?.getBoundingClientRect();
      if (!rect || rect.width < 10 || rect.height < 10) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.floor(rect.width);
      this.height = Math.floor(rect.height);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
    render(dt, robotX, robotLaneY, objects, scenario, safetyStopActive, runActive) {
      this.time += dt;
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const roadH = Math.max(28, h * 0.2);
      const sidewalkTop = 14;
      const sidewalkH = h - roadH - sidewalkTop;
      const rainStartX = w * 0.34;
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#334155";
      ctx.fillRect(0, sidewalkTop, rainStartX, sidewalkH);
      const wetGrad = ctx.createLinearGradient(rainStartX - 24, 0, rainStartX + 36, 0);
      wetGrad.addColorStop(0, "#334155");
      wetGrad.addColorStop(1, scenario.nightTint ? "#0F172A" : "#1E293B");
      ctx.fillStyle = wetGrad;
      ctx.fillRect(rainStartX - 24, sidewalkTop, w - (rainStartX - 24), sidewalkH);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 1;
      const slabW = Math.max(36, w / 12);
      for (let sx = 0; sx < w; sx += slabW) {
        ctx.beginPath();
        ctx.moveTo(sx, sidewalkTop);
        ctx.lineTo(sx, sidewalkTop + sidewalkH);
        ctx.stroke();
      }
      const sunGrad = ctx.createLinearGradient(0, 0, rainStartX, 0);
      sunGrad.addColorStop(0, "rgba(245, 158, 11, 0.14)");
      sunGrad.addColorStop(1, "rgba(245, 158, 11, 0)");
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, sidewalkTop, rainStartX, sidewalkH);
      ctx.fillStyle = "#475569";
      ctx.fillRect(0, sidewalkTop + sidewalkH, w, 6);
      ctx.fillStyle = "#0B1120";
      ctx.fillRect(0, sidewalkTop + sidewalkH + 6, w, roadH - 6);
      ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
      ctx.setLineDash([14, 14]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, sidewalkTop + sidewalkH + roadH * 0.56);
      ctx.lineTo(w, sidewalkTop + sidewalkH + roadH * 0.56);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = "700 10px ChakraPetch, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(245, 158, 11, 0.85)";
      ctx.fillText("\u2600 SUNNY ZONE", 10, sidewalkTop + 13);
      ctx.fillStyle = "rgba(34, 211, 238, 0.9)";
      ctx.fillText(`\u{1F327} ${scenario.weatherLabel} ZONE`, rainStartX + 10, sidewalkTop + 13);
      const centerY = sidewalkTop + sidewalkH * 0.54;
      const spriteSize = Math.max(26, Math.min(38, sidewalkH * 0.3));
      for (const obj of objects) {
        const ox = obj.xPos * w;
        const oy = centerY + obj.laneOffset * (sidewalkH * 0.28);
        if (obj.kind === "puddle") {
          const img = this.sprites.puddle;
          if (img) {
            ctx.drawImage(img, ox - spriteSize * 0.65, oy - spriteSize * 0.5, spriteSize * 1.3, spriteSize);
          } else {
            ctx.fillStyle = "rgba(34, 211, 238, 0.35)";
            ctx.beginPath();
            ctx.ellipse(ox, oy, 18, 11, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (obj.kind === "cone") {
          const img = this.sprites.cone;
          if (img) {
            ctx.drawImage(img, ox - spriteSize * 0.45, oy - spriteSize * 0.45, spriteSize * 0.9, spriteSize * 0.9);
          } else {
            ctx.fillStyle = "#F43F5E";
            ctx.beginPath();
            ctx.arc(ox, oy, 10, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (obj.kind === "pedestrian") {
          const img = this.sprites.pedestrian;
          if (img) {
            ctx.drawImage(img, ox - spriteSize * 0.52, oy - spriteSize * 0.52, spriteSize * 1.04, spriteSize * 1.04);
          } else {
            ctx.fillStyle = "#F59E0B";
            ctx.beginPath();
            ctx.arc(ox, oy, 12, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.strokeStyle = "rgba(16, 185, 129, 0.38)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ox - 5, oy - 6);
          ctx.lineTo(ox + 4, oy);
          ctx.lineTo(ox - 5, oy + 6);
          ctx.stroke();
        }
        if (obj.scanned && obj.outcome) {
          const color = obj.outcome === "TP" ? "#10B981" : obj.outcome === "TN" ? "#22D3EE" : obj.outcome === "FP" ? "#F59E0B" : "#F43F5E";
          ctx.save();
          ctx.font = "700 10px ChakraPetch, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
          ctx.fillRect(ox - 16, oy - spriteSize * 0.62 - 12, 32, 14);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.strokeRect(ox - 16, oy - spriteSize * 0.62 - 12, 32, 14);
          ctx.fillStyle = color;
          ctx.fillText(obj.outcome, ox, oy - spriteSize * 0.62 - 2);
          ctx.restore();
        }
      }
      const rx = (0.05 + robotX * 0.9) * w;
      const ry = centerY + robotLaneY * (sidewalkH * 0.25);
      const botSize = Math.max(36, Math.min(54, sidewalkH * 0.42));
      ctx.save();
      const coneLen = 64;
      const coneGrad = ctx.createLinearGradient(rx, ry, rx + coneLen, ry);
      if (safetyStopActive) {
        coneGrad.addColorStop(0, "rgba(244, 63, 94, 0.42)");
        coneGrad.addColorStop(1, "rgba(244, 63, 94, 0)");
      } else {
        coneGrad.addColorStop(0, "rgba(34, 211, 238, 0.34)");
        coneGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
      }
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(rx + botSize * 0.2, ry);
      ctx.lineTo(rx + coneLen, ry - 26);
      ctx.lineTo(rx + coneLen, ry + 26);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      const botImg = this.sprites.fairbot;
      if (botImg) {
        ctx.drawImage(botImg, rx - botSize * 0.5, ry - botSize * 0.5, botSize, botSize);
      } else {
        ctx.fillStyle = "#E2E8F0";
        ctx.fillRect(rx - 18, ry - 12, 36, 24);
      }
      if (safetyStopActive) {
        const pulse = (Math.sin(this.time * 12) + 1) * 0.5;
        ctx.save();
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.4 + pulse * 0.6})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(rx, ry, botSize * 0.58 + pulse * 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (runActive) {
        const p = this.time * 1.4 % 1;
        ctx.save();
        ctx.strokeStyle = `rgba(34, 211, 238, ${(1 - p) * 0.45})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rx, ry, botSize * 0.35 + p * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (scenario.rainIntensity > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(rainStartX, 0, w - rainStartX, h);
        ctx.clip();
        ctx.strokeStyle = `rgba(186, 230, 253, ${0.22 + scenario.rainIntensity * 0.28})`;
        ctx.lineWidth = 1.2;
        for (const drop of this.rainDrops) {
          drop.x -= dt * drop.speed * 0.18;
          drop.y += dt * drop.speed * 0.95;
          if (drop.y > 1) {
            drop.y -= 1;
            drop.x = Math.random();
          }
          if (drop.x < 0) drop.x += 1;
          const dx = rainStartX + drop.x * (w - rainStartX);
          const dy = drop.y * h;
          ctx.beginPath();
          ctx.moveTo(dx, dy);
          ctx.lineTo(dx - 3, dy + drop.len);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (scenario.fogAlpha > 0) {
        const fogGrad = ctx.createLinearGradient(rainStartX, 0, w, 0);
        fogGrad.addColorStop(0, "rgba(203, 213, 225, 0)");
        fogGrad.addColorStop(0.25, `rgba(203, 213, 225, ${scenario.fogAlpha})`);
        fogGrad.addColorStop(1, `rgba(203, 213, 225, ${scenario.fogAlpha * 1.1})`);
        ctx.fillStyle = fogGrad;
        ctx.fillRect(rainStartX, 0, w - rainStartX, h);
      }
    }
  };

  // src/main.ts
  var FairBotLabGame = class {
    audio = new LabAudio();
    model = new FairBotModel();
    scatter;
    track;
    // Core game state
    screen = "title";
    paused = false;
    scenarioId = "rainy";
    unlockedScenarios = /* @__PURE__ */ new Set(["rainy"]);
    maxCustomSamples = 4;
    noiseCalibrationUnlocked = false;
    stipend = 150;
    score = 0;
    runsCompleted = 0;
    runIndex = 0;
    pitchedForRun = -1;
    // Dataset & model controls
    points = [];
    complexity = 2;
    mode = "toggle";
    trainAcc = 0;
    // Test street simulation state
    testObjects = [];
    runActive = false;
    robotX = 0;
    // 0..1
    robotLaneY = 0;
    targetLaneY = 0;
    safetyStopActive = false;
    currentStopObj = null;
    lastScannedObj = null;
    autoOverride = false;
    autoOverrideTimer = 0;
    // Timing
    lastFrameMs = 0;
    // DOM refs
    elTitle = document.getElementById("title-screen");
    elScenarioTabs = document.getElementById("scenario-tabs");
    elHudStipend = document.getElementById("hud-stipend");
    elHudScore = document.getElementById("hud-score");
    elBtnPitch = document.getElementById("btn-pitch");
    elBtnMute = document.getElementById("btn-mute");
    elMissionText = document.getElementById("mission-text");
    elMissionDiag = document.getElementById("mission-diag");
    elSampleCount = document.getElementById("sample-count-label");
    elBalanceText = document.getElementById("balance-text");
    elBarSunny = document.getElementById("bar-sunny");
    elBarRainy = document.getElementById("bar-rainy");
    elComplexitySlider = document.getElementById("complexity-slider");
    elComplexityNum = document.getElementById("complexity-num");
    elComplexityBadge = document.getElementById("complexity-badge");
    elTrackProgress = document.getElementById("track-progress");
    elWeatherPill = document.getElementById("weather-pill");
    elStopBanner = document.getElementById("safety-stop-banner");
    elStopTitle = document.getElementById("stop-title");
    elStopDesc = document.getElementById("stop-desc");
    elBtnRun = document.getElementById("btn-run-test");
    elTelemetryStatus = document.getElementById("telemetry-status");
    elCmTp = document.getElementById("cm-tp");
    elCmFn = document.getElementById("cm-fn");
    elCmFp = document.getElementById("cm-fp");
    elCmTn = document.getElementById("cm-tn");
    elValPrec = document.getElementById("val-precision");
    elBarPrec = document.getElementById("bar-precision");
    elValRec = document.getElementById("val-recall");
    elBarRec = document.getElementById("bar-recall");
    elValF1 = document.getElementById("val-f1");
    elBarF1 = document.getElementById("bar-f1");
    elValTrainAcc = document.getElementById("val-train-acc");
    elValTestAcc = document.getElementById("val-test-acc");
    elPitchModal = document.getElementById("pitch-modal");
    elPitchSummary = document.getElementById("pitch-summary");
    elPitchOptions = document.getElementById("pitch-options");
    elPitchFeedback = document.getElementById("pitch-feedback");
    elUpgradeGrid = document.getElementById("upgrade-grid");
    elGuideModal = document.getElementById("guide-modal");
    constructor() {
      const scatterCanvas = document.getElementById("scatter-canvas");
      const trackCanvas = document.getElementById("track-canvas");
      this.scatter = new ScatterPlotCanvas(scatterCanvas, {
        onTogglePoint: (id) => this.togglePoint(id),
        onAddPoint: (x, y) => this.addCustomPoint(x, y)
      });
      this.track = new TestTrackCanvas(trackCanvas);
      this.loadScenario("rainy", true);
      this.bindUI();
      this.registerWindowHandle();
      window.addEventListener("resize", () => this.handleResize());
      document.fonts?.ready.then(() => this.handleResize());
      this.lastFrameMs = performance.now();
      requestAnimationFrame((now) => this.loop(now));
    }
    handleResize() {
      this.scatter.resize();
      this.track.resize();
    }
    getCurrentScenario() {
      return SCENARIOS.find((s) => s.id === this.scenarioId) ?? SCENARIOS[0];
    }
    loadScenario(id, resetPoints) {
      this.scenarioId = id;
      if (resetPoints) {
        this.points = generateInitialDataset(id);
        this.complexity = 2;
        this.elComplexitySlider.value = "2";
      }
      this.resetTestRun();
      this.retrainModel();
      this.renderScenarioTabs();
      this.updateHUD();
    }
    retrainModel() {
      this.model.train(this.points, this.complexity);
      this.trainAcc = this.model.evaluateTrainAccuracy(this.points);
      this.scatter.markBoundaryDirty();
      this.updateDatasetStats();
      this.updateComplexityUI();
      this.updateMissionBanner();
    }
    togglePoint(id) {
      const pt = this.points.find((p) => p.id === id);
      if (!pt) return;
      pt.active = !pt.active;
      this.audio.play("click");
      this.retrainModel();
    }
    addCustomPoint(x, y) {
      const customCount = this.points.filter((p) => p.isCustom).length;
      if (customCount >= this.maxCustomSamples) {
        this.elMissionDiag.textContent = `Custom slot cap (${this.maxCustomSamples}) reached! Unlock more at Pitch Board.`;
        this.audio.play("alert");
        return;
      }
      const label = this.mode === "add-hazard" ? 1 : 0;
      this.points.push({
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x,
        y,
        label,
        weather: x < 0.5 ? "rainy" : "sunny",
        active: true,
        isCustom: true
      });
      this.audio.play("click");
      this.retrainModel();
    }
    balanceRainyData() {
      for (const p of this.points) {
        if (p.weather === "rainy" && !p.isNoise) {
          p.active = true;
        }
        if (p.isNoise && p.weather === "rainy") {
          p.active = p.id === "noise-2";
        }
      }
      this.audio.play("click");
      this.retrainModel();
    }
    resetBiasedData() {
      this.points = generateInitialDataset(this.scenarioId);
      this.complexity = 2;
      this.elComplexitySlider.value = "2";
      this.audio.play("click");
      this.retrainModel();
    }
    setMode(mode) {
      this.mode = mode;
      document.getElementById("btn-mode-toggle").classList.toggle("active-mode", mode === "toggle");
      document.getElementById("btn-mode-safe").classList.toggle("active-mode", mode === "add-safe");
      document.getElementById("btn-mode-hazard").classList.toggle("active-mode", mode === "add-hazard");
      this.audio.play("tick");
    }
    startTestRun() {
      this.runIndex++;
      this.testObjects = generateTestStreet(this.scenarioId, this.runIndex);
      this.runActive = true;
      this.robotX = 0;
      this.robotLaneY = 0;
      this.targetLaneY = 0;
      this.safetyStopActive = false;
      this.currentStopObj = null;
      this.lastScannedObj = null;
      this.elStopBanner.classList.remove("visible");
      this.elBtnRun.disabled = true;
      this.elTelemetryStatus.textContent = "Live Scan Active...";
      this.audio.play("motor");
      this.updateMetricsUI();
    }
    resetTestRun() {
      this.testObjects = generateTestStreet(this.scenarioId, this.runIndex);
      this.runActive = false;
      this.robotX = 0;
      this.robotLaneY = 0;
      this.targetLaneY = 0;
      this.safetyStopActive = false;
      this.currentStopObj = null;
      this.lastScannedObj = null;
      this.elStopBanner.classList.remove("visible");
      this.elBtnRun.disabled = false;
      this.elTrackProgress.textContent = `Ready \u2014 ${this.testObjects.length} Unseen Objects`;
      this.elWeatherPill.textContent = "\u2600 SUNNY";
      this.elWeatherPill.classList.remove("rainy");
      this.elTelemetryStatus.textContent = "Awaiting Test Run";
      this.updateMetricsUI();
    }
    executeManualOverride() {
      if (!this.safetyStopActive) return;
      this.safetyStopActive = false;
      this.currentStopObj = null;
      this.elStopBanner.classList.remove("visible");
      this.audio.play("override");
    }
    stepSimulation(dt) {
      if (this.paused || this.screen !== "playing") return;
      if (this.runActive) {
        if (this.safetyStopActive) {
          if (this.autoOverride) {
            this.autoOverrideTimer -= dt;
            if (this.autoOverrideTimer <= 0) {
              this.executeManualOverride();
            }
          }
          return;
        }
        this.robotX += dt * 0.145;
        this.robotLaneY += (this.targetLaneY - this.robotLaneY) * Math.min(1, dt * 6);
        const scenario = this.getCurrentScenario();
        if (this.robotX >= 0.31) {
          this.elWeatherPill.textContent = `\u{1F327} ${scenario.weatherLabel}`;
          this.elWeatherPill.classList.add("rainy");
        } else {
          this.elWeatherPill.textContent = "\u2600 SUNNY";
          this.elWeatherPill.classList.remove("rainy");
        }
        for (const obj of this.testObjects) {
          if (obj.scanned) continue;
          if (this.robotX + 0.055 >= obj.xPos) {
            obj.scanned = true;
            const pred = this.model.predict(obj.featureX, obj.featureY);
            obj.predicted = pred;
            if (obj.actual === 1 && pred === 1) obj.outcome = "TP";
            else if (obj.actual === 0 && pred === 1) obj.outcome = "FP";
            else if (obj.actual === 0 && pred === 0) obj.outcome = "TN";
            else obj.outcome = "FN";
            this.lastScannedObj = obj;
            const scannedCount = this.testObjects.filter((o) => o.scanned).length;
            this.elTrackProgress.textContent = `Scanned ${scannedCount} / ${this.testObjects.length}`;
            if (obj.outcome === "TP" || obj.outcome === "TN") {
              this.targetLaneY = obj.outcome === "TP" ? obj.laneOffset > 0 ? -0.65 : 0.65 : 0;
              this.audio.play("correct");
              this.flashMatrixCell(obj.outcome);
            } else {
              this.safetyStopActive = true;
              this.currentStopObj = obj;
              this.autoOverrideTimer = 0.75;
              this.audio.play("alert");
              this.flashMatrixCell(obj.outcome);
              this.showSafetyStopBanner(obj);
            }
            this.updateMetricsUI();
            break;
          }
        }
        if (!this.safetyStopActive && Math.abs(this.targetLaneY) > 0.01) {
          this.targetLaneY *= Math.max(0, 1 - dt * 1.4);
        }
        if (this.robotX >= 1) {
          this.robotX = 1;
          this.runActive = false;
          this.runsCompleted++;
          this.elBtnRun.disabled = false;
          const m = computeMetrics(this.testObjects);
          const f1Pct = Math.round((m.f1 ?? 0) * 100);
          const runScore = Math.round((m.accuracy ?? 0) * 100 + f1Pct);
          this.score += runScore;
          this.elTelemetryStatus.textContent = `Run Complete \u2014 F1: ${f1Pct}%`;
          this.elBtnPitch.classList.add("pulse");
          this.updateHUD();
          this.updateMissionBanner();
          if (f1Pct >= 80) {
            this.audio.play("fanfare");
          }
        }
      }
    }
    flashMatrixCell(outcome) {
      const idMap = { TP: "cell-tp", FP: "cell-fp", TN: "cell-tn", FN: "cell-fn" };
      const el = document.getElementById(idMap[outcome]);
      if (!el) return;
      el.classList.add("flash");
      setTimeout(() => el.classList.remove("flash"), 240);
    }
    showSafetyStopBanner(obj) {
      const isFN = obj.outcome === "FN";
      this.elStopTitle.textContent = isFN ? "SAFETY STOP \u2014 FALSE NEGATIVE (MISSED HAZARD)" : "SAFETY STOP \u2014 FALSE POSITIVE (FALSE BRAKE)";
      this.elStopTitle.classList.toggle("fp", !isFN);
      const kindLabel = obj.kind === "pedestrian" ? "Pedestrian" : obj.kind === "cone" ? "Traffic Cone" : obj.kind === "puddle" ? "Slick Puddle Glare" : "Clear Sidewalk";
      if (isFN) {
        this.elStopDesc.textContent = obj.weather === "rainy" ? `FairBot missed a ${kindLabel} in low-contrast rain! Balance Rainy training data to catch wet hazards.` : `FairBot missed a ${kindLabel}! Check if your decision boundary is underfitting or skewed by noise.`;
      } else {
        this.elStopDesc.textContent = obj.kind === "puddle" ? `FairBot slammed the brakes on harmless ${kindLabel}! Check for overfitting or unbalanced training data.` : `Unnecessary emergency brake on ${kindLabel}! Smooth the decision boundary to reduce False Positives.`;
      }
      this.elStopBanner.classList.add("visible");
    }
    updateDatasetStats() {
      const active = this.points.filter((p) => p.active);
      const sunny = active.filter((p) => p.weather === "sunny").length;
      const rainy = active.filter((p) => p.weather === "rainy").length;
      const total = Math.max(1, active.length);
      const sunnyPct = Math.round(sunny / total * 100);
      const rainyPct = 100 - sunnyPct;
      this.elSampleCount.textContent = `${active.length} Active Samples`;
      this.elBalanceText.textContent = `\u2600 ${sunny} / \u{1F327} ${rainy}`;
      this.elBarSunny.style.width = `${sunnyPct}%`;
      this.elBarRainy.style.width = `${rainyPct}%`;
      this.elValTrainAcc.textContent = `${Math.round(this.trainAcc * 100)}%`;
      if (rainy < 5) {
        this.elMissionDiag.textContent = `Bias Warning: ${sunnyPct}% Sunny`;
        this.elMissionDiag.style.color = "#F59E0B";
      } else if (this.complexity >= 7) {
        this.elMissionDiag.textContent = `Overfit Warning: Memorizing Noise!`;
        this.elMissionDiag.style.color = "#F43F5E";
      } else if (this.complexity <= 1) {
        this.elMissionDiag.textContent = `Underfit Warning: Too Rigid`;
        this.elMissionDiag.style.color = "#F59E0B";
      } else {
        this.elMissionDiag.textContent = `Model Balanced \u2713 Ready to Test`;
        this.elMissionDiag.style.color = "#10B981";
      }
    }
    updateComplexityUI() {
      this.elComplexityNum.textContent = String(this.complexity);
      this.elComplexityBadge.className = "complexity-badge";
      if (this.complexity <= 2) {
        this.elComplexityBadge.textContent = "Linear (Simple)";
        this.elComplexityBadge.classList.add("underfit");
      } else if (this.complexity <= 5) {
        this.elComplexityBadge.textContent = "Balanced Curve";
        this.elComplexityBadge.classList.add("balanced");
      } else {
        this.elComplexityBadge.textContent = "Overfit (Noise!)";
        this.elComplexityBadge.classList.add("overfit");
      }
    }
    updateMetricsUI() {
      const m = computeMetrics(this.testObjects);
      this.elCmTp.textContent = String(m.tp);
      this.elCmFn.textContent = String(m.fn);
      this.elCmFp.textContent = String(m.fp);
      this.elCmTn.textContent = String(m.tn);
      this.setGauge(this.elValPrec, this.elBarPrec, m.precision);
      this.setGauge(this.elValRec, this.elBarRec, m.recall);
      this.setGauge(this.elValF1, this.elBarF1, m.f1);
      this.elValTestAcc.textContent = m.accuracy !== null ? `${Math.round(m.accuracy * 100)}%` : "--%";
    }
    setGauge(valEl, barEl, value) {
      if (value === null) {
        valEl.textContent = "--%";
        barEl.style.width = "0%";
        return;
      }
      const pct = Math.round(value * 100);
      valEl.textContent = `${pct}%`;
      barEl.style.width = `${pct}%`;
      barEl.style.backgroundColor = pct >= 80 ? "#10B981" : pct >= 60 ? "#F59E0B" : "#F43F5E";
    }
    updateHUD() {
      this.elHudStipend.textContent = `$${this.stipend}`;
      this.elHudScore.textContent = String(this.score);
    }
    updateMissionBanner() {
      const active = this.points.filter((p) => p.active);
      const rainy = active.filter((p) => p.weather === "rainy").length;
      const m = computeMetrics(this.testObjects);
      let msg = "";
      if (this.runsCompleted === 0 && !this.runActive) {
        msg = "Click \u25B6 RUN TEST STREET with the biased Sunny-only dataset to observe how FairBot fails in rain.";
      } else if (rainy < 5) {
        msg = 'Rainy failures detected! Click "Balance Rainy" (or toggle rainy points on the plot) and set Complexity to 3\u20135.';
      } else if (this.complexity >= 7) {
        msg = "High Complexity is memorizing sensor noise (Overfitting)! Lower Complexity to 3\u20135 and re-test.";
      } else if ((m.f1 ?? 0) >= 0.8 && this.runsCompleted > 0) {
        msg = "Strong Precision & Recall achieved! Open PITCH BOARD to earn Research Stipends and unlock harder streets.";
      } else {
        msg = "Re-run \u25B6 RUN TEST STREET to validate your updated decision boundary on unseen rainy hazards!";
      }
      this.elMissionText.innerHTML = `<span class="mission-tag">MISSION</span> ${msg}`;
    }
    renderScenarioTabs() {
      this.elScenarioTabs.innerHTML = "";
      for (const sc of SCENARIOS) {
        const unlocked = this.unlockedScenarios.has(sc.id);
        const btn = document.createElement("button");
        btn.className = `scenario-btn ${sc.id === this.scenarioId ? "active" : ""} ${unlocked ? "" : "locked"}`;
        btn.textContent = unlocked ? sc.shortName : `\u{1F512} ${sc.shortName}`;
        btn.title = unlocked ? sc.description : `Unlock for $${sc.cost} in Pitch Board`;
        btn.addEventListener("click", () => {
          if (unlocked) {
            this.audio.play("click");
            this.loadScenario(sc.id, false);
          } else {
            this.openPitchModal();
          }
        });
        this.elScenarioTabs.appendChild(btn);
      }
    }
    // ==================== ACADEMIC REVIEW BOARD MODAL ====================
    openPitchModal() {
      this.audio.play("click");
      this.elBtnPitch.classList.remove("pulse");
      this.elPitchFeedback.className = "pitch-feedback";
      this.elPitchFeedback.textContent = "";
      const active = this.points.filter((p) => p.active);
      const rainy = active.filter((p) => p.weather === "rainy").length;
      const m = computeMetrics(this.testObjects);
      const f1Pct = m.f1 !== null ? Math.round(m.f1 * 100) : null;
      let trueDiagnosis = "bias";
      if (rainy < 5) {
        trueDiagnosis = "bias";
      } else if (this.complexity >= 7) {
        trueDiagnosis = "overfit";
      } else if (this.complexity <= 1) {
        trueDiagnosis = "underfit";
      } else if (f1Pct !== null && f1Pct >= 75) {
        trueDiagnosis = "optimal";
      } else {
        trueDiagnosis = "bias";
      }
      this.elPitchSummary.textContent = this.runsCompleted === 0 ? "Run at least one Test Street first so you have Confusion Matrix evidence for the Academic Review Board!" : `Latest Test Evidence \u2014 TP: ${m.tp}, FN: ${m.fn}, FP: ${m.fp}, TN: ${m.tn} | F1: ${f1Pct ?? 0}% | Active Rainy Samples: ${rainy} | Complexity: ${this.complexity}.`;
      const options = [
        {
          id: "p-bias",
          title: "Audit Sunny-Only Dataset Bias (Fix False Negatives)",
          body: "Request funding to collect & balance Rainy sidewalk photos so FairBot detects low-contrast wet hazards.",
          targetDiagnosis: "bias"
        },
        {
          id: "p-overfit",
          title: "Reduce Model Complexity to Prevent Overfitting",
          body: "Demonstrate high Train Acc vs. low Test Acc caused by memorizing sensor noise; propose smoother regularization.",
          targetDiagnosis: "overfit"
        },
        {
          id: "p-optimal",
          title: "Certify Balanced Generalizable Model (High F1)",
          body: "Present high Precision & Recall across unseen Sunny & Rainy streets for a full deployment Research Stipend!",
          targetDiagnosis: "optimal"
        }
      ];
      this.elPitchOptions.innerHTML = "";
      for (const opt of options) {
        const btn = document.createElement("button");
        btn.className = "pitch-opt";
        btn.innerHTML = `<strong>${opt.title}</strong>${opt.body}`;
        btn.addEventListener("click", () => this.submitPitch(opt, trueDiagnosis));
        this.elPitchOptions.appendChild(btn);
      }
      this.renderUpgrades();
      this.elPitchModal.classList.add("open");
    }
    submitPitch(opt, trueDiagnosis) {
      if (this.runsCompleted === 0) {
        this.elPitchFeedback.className = "pitch-feedback show revise";
        this.elPitchFeedback.textContent = 'Board Reviewers: "Please run at least one Test Street first to gather Confusion Matrix evidence!"';
        this.audio.play("alert");
        return;
      }
      if (this.pitchedForRun === this.runIndex) {
        this.elPitchFeedback.className = "pitch-feedback show revise";
        this.elPitchFeedback.textContent = 'Board Reviewers: "Stipend already awarded for this test run! Adjust your model and run a new Test Street to pitch again."';
        this.audio.play("tick");
        return;
      }
      const matches = opt.targetDiagnosis === trueDiagnosis || trueDiagnosis === "underfit" && opt.targetDiagnosis === "bias";
      if (matches) {
        const reward = opt.targetDiagnosis === "optimal" ? 350 : 200;
        this.stipend += reward;
        this.score += reward;
        this.pitchedForRun = this.runIndex;
        this.audio.play("fanfare");
        this.elPitchFeedback.className = "pitch-feedback show approved";
        this.elPitchFeedback.textContent = `STIPEND APPROVED (+$${reward})! Reviewers praised your evidence-based diagnosis. Use your stipend below to unlock harder scenarios or lab tools!`;
        this.updateHUD();
        this.renderUpgrades();
      } else {
        this.audio.play("alert");
        this.elPitchFeedback.className = "pitch-feedback show revise";
        const hint = trueDiagnosis === "bias" ? "Your dataset still has too few Rainy samples \u2014 pitch Dataset Bias remediation!" : trueDiagnosis === "overfit" ? "Your Complexity is high (7\u201310) and memorizing noise \u2014 pitch Reducing Overfitting!" : "Your model already achieved strong balanced F1 \u2014 pitch Certifying your Balanced Model for the top stipend!";
        this.elPitchFeedback.textContent = `Board Reviewers requested revision: ${hint}`;
      }
    }
    renderUpgrades() {
      this.elUpgradeGrid.innerHTML = "";
      for (const sc of SCENARIOS) {
        if (sc.cost === 0) continue;
        const owned = this.unlockedScenarios.has(sc.id);
        const card = document.createElement("div");
        card.className = "upgrade-card";
        card.innerHTML = `
        <div>
          <h4>${sc.name}</h4>
          <p>${sc.description}</p>
        </div>
        <button class="btn-sm ${owned ? "accent-emerald" : "accent-cyan"}">
          ${owned ? "\u2713 UNLOCKED \u2014 SELECT" : `UNLOCK ($${sc.cost})`}
        </button>
      `;
        card.querySelector("button").addEventListener("click", () => {
          if (owned) {
            this.loadScenario(sc.id, false);
            this.elPitchModal.classList.remove("open");
            this.audio.play("click");
          } else if (this.stipend >= sc.cost) {
            this.stipend -= sc.cost;
            this.unlockedScenarios.add(sc.id);
            this.audio.play("fanfare");
            this.renderScenarioTabs();
            this.updateHUD();
            this.renderUpgrades();
          } else {
            this.audio.play("alert");
          }
        });
        this.elUpgradeGrid.appendChild(card);
      }
      const slotCard = document.createElement("div");
      slotCard.className = "upgrade-card";
      slotCard.innerHTML = `
      <div>
        <h4>+6 Custom Sample Slots</h4>
        <p>Current cap: ${this.maxCustomSamples} custom samples. Add more edge cases to the scatter plot.</p>
      </div>
      <button class="btn-sm accent-cyan">BUY ($200)</button>
    `;
      slotCard.querySelector("button").addEventListener("click", () => {
        if (this.stipend >= 200) {
          this.stipend -= 200;
          this.maxCustomSamples += 6;
          this.audio.play("fanfare");
          this.updateHUD();
          this.renderUpgrades();
        } else {
          this.audio.play("alert");
        }
      });
      this.elUpgradeGrid.appendChild(slotCard);
      const noiseCard = document.createElement("div");
      noiseCard.className = "upgrade-card";
      noiseCard.innerHTML = `
      <div>
        <h4>Sensor Noise Inspector</h4>
        <p>Highlights mislabeled camera-glitch outliers with dashed amber rings so you can toggle them off.</p>
      </div>
      <button class="btn-sm ${this.noiseCalibrationUnlocked ? "accent-emerald" : "accent-cyan"}">
        ${this.noiseCalibrationUnlocked ? "\u2713 ACTIVE" : "BUY ($300)"}
      </button>
    `;
      noiseCard.querySelector("button").addEventListener("click", () => {
        if (this.noiseCalibrationUnlocked) return;
        if (this.stipend >= 300) {
          this.stipend -= 300;
          this.noiseCalibrationUnlocked = true;
          this.audio.play("fanfare");
          this.updateHUD();
          this.renderUpgrades();
        } else {
          this.audio.play("alert");
        }
      });
      this.elUpgradeGrid.appendChild(noiseCard);
    }
    // ==================== UI BINDINGS & GAME LOOP ====================
    bindUI() {
      document.getElementById("btn-start").addEventListener("click", () => {
        this.screen = "playing";
        this.elTitle.classList.add("hidden");
        document.getElementById("app").classList.remove("hidden-app");
        this.audio.initAndUnlock();
        this.audio.play("click");
        requestAnimationFrame(() => this.handleResize());
      });
      document.getElementById("btn-balance").addEventListener("click", () => this.balanceRainyData());
      document.getElementById("btn-reset-bias").addEventListener("click", () => this.resetBiasedData());
      document.getElementById("btn-mode-toggle").addEventListener("click", () => this.setMode("toggle"));
      document.getElementById("btn-mode-safe").addEventListener("click", () => this.setMode("add-safe"));
      document.getElementById("btn-mode-hazard").addEventListener("click", () => this.setMode("add-hazard"));
      this.elComplexitySlider.addEventListener("input", () => {
        this.complexity = Number(this.elComplexitySlider.value);
        this.audio.play("tick");
        this.retrainModel();
      });
      this.elBtnRun.addEventListener("click", () => this.startTestRun());
      document.getElementById("btn-stop-test").addEventListener("click", () => {
        this.audio.play("click");
        this.resetTestRun();
      });
      document.getElementById("btn-override").addEventListener("click", () => this.executeManualOverride());
      document.getElementById("chk-auto-override").addEventListener("change", (e) => {
        this.autoOverride = e.target.checked;
        this.audio.play("tick");
      });
      this.elBtnPitch.addEventListener("click", () => this.openPitchModal());
      document.getElementById("btn-close-pitch").addEventListener("click", () => {
        this.elPitchModal.classList.remove("open");
        this.audio.play("click");
      });
      document.getElementById("btn-guide").addEventListener("click", () => {
        this.elGuideModal.classList.add("open");
        this.audio.play("click");
      });
      document.getElementById("btn-close-guide").addEventListener("click", () => {
        this.elGuideModal.classList.remove("open");
        this.audio.play("click");
      });
      this.elBtnMute.addEventListener("click", () => {
        const muted = this.audio.toggleMute();
        this.elBtnMute.textContent = muted ? "\u{1F507}" : "\u{1F50A}";
      });
      window.addEventListener("keydown", (e) => {
        if (e.code === "Space" || e.code === "Enter") {
          if (this.screen === "title") {
            e.preventDefault();
            document.getElementById("btn-start").click();
          } else if (this.safetyStopActive) {
            e.preventDefault();
            this.executeManualOverride();
          } else if (!this.runActive && !this.elPitchModal.classList.contains("open") && !this.elGuideModal.classList.contains("open")) {
            e.preventDefault();
            this.startTestRun();
          }
        } else if (e.key === "m" || e.key === "M") {
          const muted = this.audio.toggleMute();
          this.elBtnMute.textContent = muted ? "\u{1F507}" : "\u{1F50A}";
        } else if (e.key === "Escape") {
          this.elPitchModal.classList.remove("open");
          this.elGuideModal.classList.remove("open");
        }
      });
    }
    renderFrame(dt) {
      const scenario = this.getCurrentScenario();
      const activeTarget = this.currentStopObj ?? (this.runActive ? this.lastScannedObj : null);
      this.scatter.render(
        dt,
        this.model,
        this.points,
        this.mode,
        activeTarget,
        this.noiseCalibrationUnlocked
      );
      this.track.render(
        dt,
        this.robotX,
        this.robotLaneY,
        this.testObjects,
        scenario,
        this.safetyStopActive,
        this.runActive
      );
    }
    loop(now) {
      const dt = Math.min(0.05, Math.max(1e-3, (now - this.lastFrameMs) / 1e3));
      this.lastFrameMs = now;
      this.stepSimulation(dt);
      this.renderFrame(dt);
      requestAnimationFrame((t) => this.loop(t));
    }
    getStateSnapshot() {
      const active = this.points.filter((p) => p.active);
      const sunny = active.filter((p) => p.weather === "sunny").length;
      const rainy = active.filter((p) => p.weather === "rainy").length;
      return {
        screen: this.screen,
        score: this.score,
        lives: 3,
        player: { x: Math.round(this.robotX * 1e3) / 1e3, y: Math.round(this.robotLaneY * 100) / 100 },
        stipend: this.stipend,
        scenarioId: this.scenarioId,
        complexity: this.complexity,
        activeSamples: active.length,
        sunnySamples: sunny,
        rainySamples: rainy,
        trainAcc: Math.round(this.trainAcc * 100) / 100,
        testMetrics: computeMetrics(this.testObjects),
        runActive: this.runActive,
        safetyStopActive: this.safetyStopActive,
        runsCompleted: this.runsCompleted
      };
    }
    registerWindowHandle() {
      const self = this;
      window.game = {
        get state() {
          return self.getStateSnapshot();
        },
        sim(seconds) {
          const step = 1 / 60;
          const steps = Math.max(1, Math.round(seconds / step));
          for (let i = 0; i < steps; i++) {
            self.stepSimulation(step);
          }
          self.renderFrame(step);
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
        }
      };
    }
  };
  window.addEventListener("DOMContentLoaded", () => {
    new FairBotLabGame();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvbWwudHMiLCAiLi4vc3JjL3NjYXR0ZXJDYW52YXMudHMiLCAiLi4vc3JjL3RyYWNrQ2FudmFzLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmV4cG9ydCBjbGFzcyBMYWJBdWRpbyB7XG4gIHByaXZhdGUgbWdyOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubWdyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjM0LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjY1LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdmYWlyYm90X2xhYl9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDQwLFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgaW5pdEFuZFVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLm1nci51bmxvY2soKTtcbiAgICBpZiAoIXRoaXMubG9hZGVkKSB7XG4gICAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgICBhd2FpdCB0aGlzLm1nci5sb2FkKHtcbiAgICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL2JnbV9sYWIubXAzJyxcbiAgICAgICAgY2xpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X2NsaWNrLndhdicsXG4gICAgICAgIHRpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X3RpY2sud2F2JyxcbiAgICAgICAgbW90b3I6ICdhc3NldHMvYXVkaW8vc2Z4X21vdG9yLndhdicsXG4gICAgICAgIGNvcnJlY3Q6ICdhc3NldHMvYXVkaW8vc2Z4X2NvcnJlY3Qud2F2JyxcbiAgICAgICAgYWxlcnQ6ICdhc3NldHMvYXVkaW8vc2Z4X2FsZXJ0LndhdicsXG4gICAgICAgIG92ZXJyaWRlOiAnYXNzZXRzL2F1ZGlvL3NmeF9vdmVycmlkZS53YXYnLFxuICAgICAgICBmYW5mYXJlOiAnYXNzZXRzL2F1ZGlvL3NmeF9mYW5mYXJlLndhdicsXG4gICAgICB9KTtcbiAgICB9XG4gICAgaWYgKCF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLm1nci5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4zNCwgZmFkZU1zOiA2MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgcGxheShrZXk6ICdjbGljaycgfCAndGljaycgfCAnbW90b3InIHwgJ2NvcnJlY3QnIHwgJ2FsZXJ0JyB8ICdvdmVycmlkZScgfCAnZmFuZmFyZScpOiB2b2lkIHtcbiAgICB0aGlzLm1nci51bmxvY2soKTtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KGtleSwgeyBqaXR0ZXI6IGtleSA9PT0gJ2NsaWNrJyB8fCBrZXkgPT09ICd0aWNrJyA/IDAuMDYgOiAwIH0pO1xuICB9XG5cbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICB0aGlzLm1nci50b2dnbGVNdXRlKCk7XG4gICAgcmV0dXJuIHRoaXMubWdyLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMubWdyLmlzTXV0ZWQoKTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHtcbiAgQ29uZnVzaW9uTWV0cmljcyxcbiAgRGF0YVBvaW50LFxuICBTYW1wbGVDbGFzcyxcbiAgU2NlbmFyaW9Db25maWcsXG4gIFRlc3RPYmplY3RLaW5kLFxuICBUZXN0U3RyZWV0T2JqZWN0LFxuICBXZWF0aGVyVHlwZSxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBTQ0VOQVJJT1M6IFNjZW5hcmlvQ29uZmlnW10gPSBbXG4gIHtcbiAgICBpZDogJ3JhaW55JyxcbiAgICBuYW1lOiAnMS4gUmFpbnkgU2lkZXdhbGsnLFxuICAgIHNob3J0TmFtZTogJzEuIFJhaW55JyxcbiAgICBjb3N0OiAwLFxuICAgIGRlc2NyaXB0aW9uOiAnU3Vubnkgc3RhcnQgZm9sbG93ZWQgYnkgYSBzdWRkZW4gZG93bnBvdXIgd2l0aCBzbGljayByZWZsZWN0aXZlIHB1ZGRsZXMuJyxcbiAgICB3ZWF0aGVyTGFiZWw6ICdET1dOUE9VUicsXG4gICAgcmFpbkludGVuc2l0eTogMC43MixcbiAgICBmb2dBbHBoYTogMCxcbiAgICBuaWdodFRpbnQ6IGZhbHNlLFxuICAgIHNlZWQ6IDEwMSxcbiAgfSxcbiAge1xuICAgIGlkOiAnZG93bnBvdXInLFxuICAgIG5hbWU6ICcyLiBIZWF2eSBEb3ducG91cicsXG4gICAgc2hvcnROYW1lOiAnMi4gRG93bnBvdXInLFxuICAgIGNvc3Q6IDI1MCxcbiAgICBkZXNjcmlwdGlvbjogJ0ludGVuc2UgcmFpbiBkcm9wcyBjYW1lcmEgY29udHJhc3Qgc2hhcnBseSB3aGlsZSBwdWRkbGUgZ2xhcmUgc3Bpa2VzLicsXG4gICAgd2VhdGhlckxhYmVsOiAnU1RPUk0nLFxuICAgIHJhaW5JbnRlbnNpdHk6IDEuMCxcbiAgICBmb2dBbHBoYTogMC4wOCxcbiAgICBuaWdodFRpbnQ6IGZhbHNlLFxuICAgIHNlZWQ6IDIwNyxcbiAgfSxcbiAge1xuICAgIGlkOiAnbmlnaHQnLFxuICAgIG5hbWU6ICczLiBOaWdodHRpbWUgR2xhcmUnLFxuICAgIHNob3J0TmFtZTogJzMuIE5pZ2h0IEdsYXJlJyxcbiAgICBjb3N0OiA1MDAsXG4gICAgZGVzY3JpcHRpb246ICdMb3ctbGlnaHQgd2V0IHBhdmVtZW50IHdpdGggYnJpZ2h0IGhlYWRsYW1wIHJlZmxlY3Rpb25zIG9uIHNsaWNrIHB1ZGRsZXMuJyxcbiAgICB3ZWF0aGVyTGFiZWw6ICdOSUdIVCBSQUlOJyxcbiAgICByYWluSW50ZW5zaXR5OiAwLjY1LFxuICAgIGZvZ0FscGhhOiAwLjA1LFxuICAgIG5pZ2h0VGludDogdHJ1ZSxcbiAgICBzZWVkOiAzMTMsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2ZvZycsXG4gICAgbmFtZTogJzQuIEZvZ2d5IENyb3Nzd2FsaycsXG4gICAgc2hvcnROYW1lOiAnNC4gRm9nZ3knLFxuICAgIGNvc3Q6IDgwMCxcbiAgICBkZXNjcmlwdGlvbjogJ0RlbnNlIGNvYXN0YWwgbWlzdCByZWR1Y2VzIG9ic3RhY2xlIGVkZ2UgY2xhcml0eSBhY3Jvc3MgYnVzeSBwZWRlc3RyaWFuIGNyb3NzaW5ncy4nLFxuICAgIHdlYXRoZXJMYWJlbDogJ0hFQVZZIEZPRycsXG4gICAgcmFpbkludGVuc2l0eTogMC4zNSxcbiAgICBmb2dBbHBoYTogMC4zNCxcbiAgICBuaWdodFRpbnQ6IGZhbHNlLFxuICAgIHNlZWQ6IDQxOSxcbiAgfSxcbl07XG5cbi8vIERldGVybWluaXN0aWMgUFJORyAoTXVsYmVycnkzMilcbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVSbmcoc2VlZDogbnVtYmVyKTogKCkgPT4gbnVtYmVyIHtcbiAgbGV0IGEgPSBzZWVkID4+PiAwO1xuICByZXR1cm4gKCkgPT4ge1xuICAgIGEgfD0gMDtcbiAgICBhID0gKGEgKyAweDZkMmI3OWY1KSB8IDA7XG4gICAgbGV0IHQgPSBNYXRoLmltdWwoYSBeIChhID4+PiAxNSksIDEgfCBhKTtcbiAgICB0ID0gKHQgKyBNYXRoLmltdWwodCBeICh0ID4+PiA3KSwgNjEgfCB0KSkgXiB0O1xuICAgIHJldHVybiAoKHQgXiAodCA+Pj4gMTQpKSA+Pj4gMCkgLyA0Mjk0OTY3Mjk2O1xuICB9O1xufVxuXG4vKipcbiAqIFRydWUgdW5kZXJseWluZyBzaWRld2FsayBkZWNpc2lvbiBib3VuZGFyeTpcbiAqIEluIFN1bm55IHdlYXRoZXIgKHggPiAwLjUyKSwgYnJpZ2h0IGNvbnRyYXN0IHNoaWZ0cyBTYWZlICh5OiAwLjQ0Li4wLjYzKSB2cyBIYXphcmQgKHk6IDAuNzIuLjAuOTQpLFxuICogc28gYSBTdW5ueS1vbmx5IG1vZGVsIGxlYXJucyBhIGhpZ2ggdGhyZXNob2xkIGFyb3VuZCB5IFx1MjI0OCAwLjY4LlxuICogSW4gUmFpbnkgd2VhdGhlciAoeCA8IDAuNDgpLCByYWluIGRyb3BzIGNvbnRyYXN0ICYgZWRnZSBjbGFyaXR5IHNvIHRoZSB0cnVlIGJvdW5kYXJ5IGRyb3BzIHRvIHkgXHUyMjQ4IDAuMzA6XG4gKiB3ZXQgaGF6YXJkcyBzaXQgYXQgeSA9IDAuMzguLjAuNjIgKEJFTE9XIHRoZSBTdW5ueS1vbmx5IHRocmVzaG9sZCAtPiBGYWxzZSBOZWdhdGl2ZXMhKS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHRydWVCb3VuZGFyeVkoeDogbnVtYmVyKTogbnVtYmVyIHtcbiAgY29uc3QgcyA9IDEgLyAoMSArIE1hdGguZXhwKC0oeCAtIDAuNDkpICogNy4wKSk7XG4gIHJldHVybiAwLjI4ICsgMC40MCAqIHM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZW5lcmF0ZUluaXRpYWxEYXRhc2V0KHNjZW5hcmlvSWQ6IHN0cmluZyk6IERhdGFQb2ludFtdIHtcbiAgY29uc3Qgc2NlbmFyaW8gPSBTQ0VOQVJJT1MuZmluZCgocykgPT4gcy5pZCA9PT0gc2NlbmFyaW9JZCkgPz8gU0NFTkFSSU9TWzBdO1xuICBjb25zdCBybmcgPSBjcmVhdGVSbmcoc2NlbmFyaW8uc2VlZCArIDE3KTtcbiAgY29uc3QgcG9pbnRzOiBEYXRhUG9pbnRbXSA9IFtdO1xuXG4gIC8vIDEyIFN1bm55IHBvaW50cyAoQUNUSVZFIGJ5IGRlZmF1bHQgXHUyMDE0IGNyZWF0aW5nIHN0cm9uZyBTdW5ueS1vbmx5IGJpYXMgYXJvdW5kIHkgXHUyMjQ4IDAuNjghKVxuICBmb3IgKGxldCBpID0gMDsgaSA8IDY7IGkrKykge1xuICAgIGNvbnN0IHggPSAwLjU2ICsgcm5nKCkgKiAwLjM2O1xuICAgIGNvbnN0IGIgPSB0cnVlQm91bmRhcnlZKHgpO1xuICAgIGNvbnN0IHkgPSBNYXRoLm1heCgwLjQyLCBiIC0gMC4wNiAtIHJuZygpICogMC4yMCk7XG4gICAgcG9pbnRzLnB1c2goe1xuICAgICAgaWQ6IGBzLXNhZmUtJHtpfWAsXG4gICAgICB4LFxuICAgICAgeSxcbiAgICAgIGxhYmVsOiAwLFxuICAgICAgd2VhdGhlcjogJ3N1bm55JyxcbiAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICB9KTtcbiAgfVxuICBmb3IgKGxldCBpID0gMDsgaSA8IDY7IGkrKykge1xuICAgIGNvbnN0IHggPSAwLjU2ICsgcm5nKCkgKiAwLjM2O1xuICAgIGNvbnN0IGIgPSB0cnVlQm91bmRhcnlZKHgpO1xuICAgIGNvbnN0IHkgPSBNYXRoLm1pbigwLjk1LCBiICsgMC4wNiArIHJuZygpICogMC4yMSk7XG4gICAgcG9pbnRzLnB1c2goe1xuICAgICAgaWQ6IGBzLWhhei0ke2l9YCxcbiAgICAgIHgsXG4gICAgICB5LFxuICAgICAgbGFiZWw6IDEsXG4gICAgICB3ZWF0aGVyOiAnc3VubnknLFxuICAgICAgYWN0aXZlOiB0cnVlLFxuICAgIH0pO1xuICB9XG5cbiAgLy8gMTIgUmFpbnkgcG9pbnRzIChvbmx5IDEgaW5hY3RpdmUtc2FmZSAvIDEgYWN0aXZlLXNhZmUgaW5pdGlhbGx5IHNvIFN1bm55IGJpYXMgZG9taW5hdGVzISlcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCA2OyBpKyspIHtcbiAgICBjb25zdCB4ID0gMC4wOCArIHJuZygpICogMC4zNztcbiAgICBjb25zdCBiID0gdHJ1ZUJvdW5kYXJ5WSh4KTtcbiAgICBjb25zdCB5ID0gTWF0aC5tYXgoMC4wNiwgYiAtIDAuMDUgLSBybmcoKSAqIDAuMTcpO1xuICAgIHBvaW50cy5wdXNoKHtcbiAgICAgIGlkOiBgci1zYWZlLSR7aX1gLFxuICAgICAgeCxcbiAgICAgIHksXG4gICAgICBsYWJlbDogMCxcbiAgICAgIHdlYXRoZXI6ICdyYWlueScsXG4gICAgICBhY3RpdmU6IGkgPT09IDAsIC8vIG9ubHkgMSByYWlueSBzYWZlIHNhbXBsZSBpbml0aWFsbHlcbiAgICB9KTtcbiAgfVxuICBmb3IgKGxldCBpID0gMDsgaSA8IDY7IGkrKykge1xuICAgIGNvbnN0IHggPSAwLjA4ICsgcm5nKCkgKiAwLjM3O1xuICAgIGNvbnN0IGIgPSB0cnVlQm91bmRhcnlZKHgpO1xuICAgIGNvbnN0IHkgPSBNYXRoLm1pbigwLjYyLCBiICsgMC4wOCArIHJuZygpICogMC4yMik7XG4gICAgcG9pbnRzLnB1c2goe1xuICAgICAgaWQ6IGByLWhhei0ke2l9YCxcbiAgICAgIHgsXG4gICAgICB5LFxuICAgICAgbGFiZWw6IDEsXG4gICAgICB3ZWF0aGVyOiAncmFpbnknLFxuICAgICAgYWN0aXZlOiBmYWxzZSwgLy8gMCByYWlueSBoYXphcmRzIGluaXRpYWxseSAtPiBTdW5ueS1vbmx5IGJvdW5kYXJ5IHN0YXlzIGF0IHkgXHUyMjQ4IDAuNjghXG4gICAgfSk7XG4gIH1cblxuICAvLyAzIE5vaXN5IHNlbnNvci1nbGl0Y2ggb3V0bGllciBwb2ludHMgKHNvIGhpZ2ggQ29tcGxleGl0eSA3LTEwIG92ZXJmaXRzIG5vaXNlICYgY2F1c2VzIEZQL0ZOISlcbiAgcG9pbnRzLnB1c2goXG4gICAge1xuICAgICAgaWQ6ICdub2lzZS0xJyxcbiAgICAgIHg6IDAuNzQsXG4gICAgICB5OiAwLjQ4LCAvLyBTdW5ueSBzYWZlIHJlZ2lvbiwgbWlzbGFiZWxlZCBhcyBIYXphcmQgKGdsYXJlIGdsaXRjaClcbiAgICAgIGxhYmVsOiAxLFxuICAgICAgd2VhdGhlcjogJ3N1bm55JyxcbiAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICAgIGlzTm9pc2U6IHRydWUsXG4gICAgfSxcbiAgICB7XG4gICAgICBpZDogJ25vaXNlLTInLFxuICAgICAgeDogMC4yNCxcbiAgICAgIHk6IDAuNDgsIC8vIFJhaW55IGhhemFyZCByZWdpb24sIG1pc2xhYmVsZWQgYXMgU2FmZSAocmFpbmRyb3AgYmx1cilcbiAgICAgIGxhYmVsOiAwLFxuICAgICAgd2VhdGhlcjogJ3JhaW55JyxcbiAgICAgIGFjdGl2ZTogZmFsc2UsIC8vIGFjdGl2YXRlcyB3aGVuIHBsYXllciBiYWxhbmNlcyByYWlueSBkYXRhIVxuICAgICAgaXNOb2lzZTogdHJ1ZSxcbiAgICB9LFxuICAgIHtcbiAgICAgIGlkOiAnbm9pc2UtMycsXG4gICAgICB4OiAwLjMwLFxuICAgICAgeTogMC4xNiwgLy8gUmFpbnkgc2FmZSBwdWRkbGUgcmVnaW9uLCBtaXNsYWJlbGVkIGFzIEhhemFyZCAocHVkZGxlIGdsYXJlKVxuICAgICAgbGFiZWw6IDEsXG4gICAgICB3ZWF0aGVyOiAncmFpbnknLFxuICAgICAgYWN0aXZlOiBmYWxzZSxcbiAgICAgIGlzTm9pc2U6IHRydWUsXG4gICAgfVxuICApO1xuXG4gIHJldHVybiBwb2ludHM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZW5lcmF0ZVRlc3RTdHJlZXQoc2NlbmFyaW9JZDogc3RyaW5nLCBydW5JbmRleDogbnVtYmVyKTogVGVzdFN0cmVldE9iamVjdFtdIHtcbiAgY29uc3Qgc2NlbmFyaW8gPSBTQ0VOQVJJT1MuZmluZCgocykgPT4gcy5pZCA9PT0gc2NlbmFyaW9JZCkgPz8gU0NFTkFSSU9TWzBdO1xuICBjb25zdCBybmcgPSBjcmVhdGVSbmcoc2NlbmFyaW8uc2VlZCAqIDMxICsgcnVuSW5kZXggKiA5NyArIDUpO1xuICBjb25zdCBvYmplY3RzOiBUZXN0U3RyZWV0T2JqZWN0W10gPSBbXTtcbiAgY29uc3QgY291bnQgPSAxMDtcblxuICAvLyBGaXJzdCAzIG9iamVjdHMgYXJlIFN1bm55LCByZW1haW5pbmcgNyBhcmUgUmFpbnkgLyBEb3ducG91ciBzbyB0aGUgd2VhdGhlciBzaGlmdCBoaXRzIGRyYW1hdGljYWxseSFcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgY29uc3Qgd2VhdGhlcjogV2VhdGhlclR5cGUgPSBpIDwgMyA/ICdzdW5ueScgOiAncmFpbnknO1xuICAgIGNvbnN0IGlzSGF6YXJkID0gaSAlIDIgPT09IDEgPyB0cnVlIDogcm5nKCkgPCAwLjQ1O1xuICAgIGNvbnN0IGFjdHVhbDogU2FtcGxlQ2xhc3MgPSBpc0hhemFyZCA/IDEgOiAwO1xuXG4gICAgbGV0IGZ4OiBudW1iZXI7XG4gICAgbGV0IGZ5OiBudW1iZXI7XG4gICAgbGV0IGtpbmQ6IFRlc3RPYmplY3RLaW5kO1xuXG4gICAgaWYgKHdlYXRoZXIgPT09ICdzdW5ueScpIHtcbiAgICAgIGZ4ID0gMC41OCArIHJuZygpICogMC4zNDtcbiAgICAgIGNvbnN0IGIgPSB0cnVlQm91bmRhcnlZKGZ4KTtcbiAgICAgIGlmIChhY3R1YWwgPT09IDEpIHtcbiAgICAgICAgZnkgPSBNYXRoLm1pbigwLjk0LCBiICsgMC4wOCArIHJuZygpICogMC4xOCk7XG4gICAgICAgIGtpbmQgPSBybmcoKSA8IDAuNTUgPyAnY29uZScgOiAncGVkZXN0cmlhbic7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBmeSA9IE1hdGgubWF4KDAuNDIsIGIgLSAwLjA4IC0gcm5nKCkgKiAwLjE4KTtcbiAgICAgICAga2luZCA9ICdjbGVhcic7XG4gICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIFJhaW55IC8gU3Rvcm0gLyBOaWdodCAvIEZvZyB1bnNlZW4gdGVzdCBzYW1wbGVzXG4gICAgICBjb25zdCBzaGlmdCA9IHNjZW5hcmlvLmlkID09PSAnZG93bnBvdXInID8gLTAuMDMgOiBzY2VuYXJpby5pZCA9PT0gJ2ZvZycgPyAtMC4wMiA6IDA7XG4gICAgICBmeCA9IE1hdGgubWF4KDAuMDYsIDAuMDkgKyBybmcoKSAqIDAuMzYgKyBzaGlmdCk7XG4gICAgICBjb25zdCBiID0gdHJ1ZUJvdW5kYXJ5WShmeCk7XG4gICAgICBpZiAoYWN0dWFsID09PSAxKSB7XG4gICAgICAgIC8vIFJhaW55IGhhemFyZHMgc2l0IGF0IHkgPSAwLjM4Li4wLjYwIC0+IEJFTE9XIHRoZSBTdW5ueS1vbmx5IGJvdW5kYXJ5ICh+MC42OCkgLT4gRmFsc2UgTmVnYXRpdmVzIVxuICAgICAgICBmeSA9IE1hdGgubWluKDAuNjAsIGIgKyAwLjA5ICsgcm5nKCkgKiAwLjIwKTtcbiAgICAgICAga2luZCA9IHJuZygpIDwgMC41ID8gJ3BlZGVzdHJpYW4nIDogJ2NvbmUnO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZnkgPSBNYXRoLm1heCgwLjA3LCBiIC0gMC4wNSAtIHJuZygpICogMC4xNik7XG4gICAgICAgIGtpbmQgPSBybmcoKSA8IDAuNzggPyAncHVkZGxlJyA6ICdjbGVhcic7XG4gICAgICB9XG4gICAgfVxuXG4gICAgb2JqZWN0cy5wdXNoKHtcbiAgICAgIGlkOiBgdGVzdC0ke3J1bkluZGV4fS0ke2l9YCxcbiAgICAgIHhQb3M6IDAuMTMgKyAoaSAvIChjb3VudCAtIDEpKSAqIDAuNzksXG4gICAgICBsYW5lT2Zmc2V0OiAocm5nKCkgLSAwLjUpICogMC4zMixcbiAgICAgIGtpbmQsXG4gICAgICB3ZWF0aGVyLFxuICAgICAgZmVhdHVyZVg6IGZ4LFxuICAgICAgZmVhdHVyZVk6IGZ5LFxuICAgICAgYWN0dWFsLFxuICAgICAgc2Nhbm5lZDogZmFsc2UsXG4gICAgfSk7XG4gIH1cblxuICByZXR1cm4gb2JqZWN0cztcbn1cblxuLyoqXG4gKiBMaWdodHdlaWdodCwgcmVhbC10aW1lIE1MIENsYXNzaWZpZXIgc3VwcG9ydGluZyBDb21wbGV4aXR5IDEuLjEwOlxuICogLSBDb21wbGV4aXR5IDEuLjI6IExpbmVhciBsb2dpc3RpYyByZWdyZXNzaW9uIChzaW1wbGUgc3RyYWlnaHQgYm91bmRhcnkpXG4gKiAtIENvbXBsZXhpdHkgMy4uNTogUmVndWxhcml6ZWQgc21vb3RoIFJCRiBrZXJuZWwgY2xhc3NpZmllciAoYmFsYW5jZWQgY3VydmUpXG4gKiAtIENvbXBsZXhpdHkgNi4uMTA6IE5hcnJvdy1iYW5kd2lkdGggbG93LXJlZ3VsYXJpemF0aW9uIFJCRiBjbGFzc2lmaWVyIChvdmVyZml0cyBub2lzZSEpXG4gKi9cbmV4cG9ydCBjbGFzcyBGYWlyQm90TW9kZWwge1xuICBwcml2YXRlIHcwID0gMDtcbiAgcHJpdmF0ZSB3MSA9IDA7XG4gIHByaXZhdGUgdzIgPSAxO1xuICBwcml2YXRlIGNlbnRlcnM6IERhdGFQb2ludFtdID0gW107XG4gIHByaXZhdGUgYWxwaGFzOiBudW1iZXJbXSA9IFtdO1xuICBwcml2YXRlIHNpZ21hID0gMC4zMjtcbiAgcHJpdmF0ZSBjb21wbGV4aXR5ID0gMjtcblxuICB0cmFpbihwb2ludHM6IERhdGFQb2ludFtdLCBjb21wbGV4aXR5OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmNvbXBsZXhpdHkgPSBNYXRoLm1heCgxLCBNYXRoLm1pbigxMCwgTWF0aC5yb3VuZChjb21wbGV4aXR5KSkpO1xuICAgIGNvbnN0IGFjdGl2ZSA9IHBvaW50cy5maWx0ZXIoKHApID0+IHAuYWN0aXZlKTtcbiAgICB0aGlzLmNlbnRlcnMgPSBhY3RpdmU7XG4gICAgdGhpcy5hbHBoYXMgPSBuZXcgQXJyYXkoYWN0aXZlLmxlbmd0aCkuZmlsbCgwKTtcblxuICAgIGlmIChhY3RpdmUubGVuZ3RoID09PSAwKSB7XG4gICAgICB0aGlzLncwID0gLTAuNTtcbiAgICAgIHRoaXMudzEgPSAwO1xuICAgICAgdGhpcy53MiA9IDE7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gU3RlcCAxOiBGaXQgbGluZWFyIGxvZ2lzdGljIHJlZ3Jlc3Npb24gKHcwICsgdzEqeCArIHcyKnkpXG4gICAgbGV0IHcwID0gLTAuNTtcbiAgICBsZXQgdzEgPSAwLjA7XG4gICAgbGV0IHcyID0gMS4wO1xuICAgIGNvbnN0IGxyID0gMC42O1xuICAgIGNvbnN0IGwyID0gMC4wMDg7XG4gICAgY29uc3QgbiA9IGFjdGl2ZS5sZW5ndGg7XG5cbiAgICBmb3IgKGxldCBpdGVyID0gMDsgaXRlciA8IDE0MDsgaXRlcisrKSB7XG4gICAgICBsZXQgZzAgPSAwO1xuICAgICAgbGV0IGcxID0gMDtcbiAgICAgIGxldCBnMiA9IDA7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykge1xuICAgICAgICBjb25zdCBwID0gYWN0aXZlW2ldO1xuICAgICAgICBjb25zdCB6ID0gdzAgKyB3MSAqIHAueCArIHcyICogcC55O1xuICAgICAgICBjb25zdCBwcmVkID0gMSAvICgxICsgTWF0aC5leHAoLU1hdGgubWF4KC0xOCwgTWF0aC5taW4oMTgsIHopKSkpO1xuICAgICAgICBjb25zdCBlcnIgPSBwcmVkIC0gcC5sYWJlbDtcbiAgICAgICAgZzAgKz0gZXJyO1xuICAgICAgICBnMSArPSBlcnIgKiBwLng7XG4gICAgICAgIGcyICs9IGVyciAqIHAueTtcbiAgICAgIH1cbiAgICAgIHcwIC09IChsciAvIG4pICogZzA7XG4gICAgICB3MSAtPSAobHIgLyBuKSAqIGcxICsgbDIgKiB3MTtcbiAgICAgIHcyIC09IChsciAvIG4pICogZzIgKyBsMiAqIHcyO1xuICAgIH1cblxuICAgIHRoaXMudzAgPSB3MDtcbiAgICB0aGlzLncxID0gdzE7XG4gICAgdGhpcy53MiA9IHcyO1xuXG4gICAgaWYgKHRoaXMuY29tcGxleGl0eSA8PSAyKSB7XG4gICAgICAvLyBQdXJlIGxpbmVhciBib3VuZGFyeSAoYz0xIHNsaWdodGx5IHVuZGVyLXJlZ3VsYXJpemVkL2ZsYXQsIGM9MiBmdWxsIGxpbmVhcilcbiAgICAgIGlmICh0aGlzLmNvbXBsZXhpdHkgPT09IDEpIHtcbiAgICAgICAgLy8gSG9yaXpvbnRhbC1iaWFzZWQgc2ltcGxlIHRocmVzaG9sZFxuICAgICAgICB0aGlzLncxICo9IDAuMjtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBTdGVwIDI6IEZpdCBSQkYgcmVzaWR1YWwgd2VpZ2h0cyBvbiB0b3Agb2YgdGhlIGxpbmVhciBiYXNlXG4gICAgLy8gTWFwIGNvbXBsZXhpdHkgMy4uMTAgLT4gc2lnbWEgZnJvbSAwLjM0IGRvd24gdG8gMC4wNjIsIHJlZyBmcm9tIDAuMjUgZG93biB0byAwLjAwMlxuICAgIGNvbnN0IHQgPSAodGhpcy5jb21wbGV4aXR5IC0gMykgLyA3OyAvLyAwLi4xXG4gICAgdGhpcy5zaWdtYSA9IDAuMzQgKiBNYXRoLnBvdygwLjE4NSwgdCk7XG4gICAgY29uc3QgcmVnID0gMC4yMiAqIE1hdGgucG93KDAuMDEyLCB0KTtcbiAgICBjb25zdCBpbnYyU2lnMiA9IDEgLyAoMiAqIHRoaXMuc2lnbWEgKiB0aGlzLnNpZ21hKTtcblxuICAgIC8vIFByZWNvbXB1dGUgR3JhbSBtYXRyaXggS1tpXVtqXVxuICAgIGNvbnN0IEs6IG51bWJlcltdW10gPSBBcnJheS5mcm9tKHsgbGVuZ3RoOiBuIH0sICgpID0+IG5ldyBBcnJheShuKS5maWxsKDApKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykge1xuICAgICAgZm9yIChsZXQgaiA9IGk7IGogPCBuOyBqKyspIHtcbiAgICAgICAgY29uc3QgZHggPSBhY3RpdmVbaV0ueCAtIGFjdGl2ZVtqXS54O1xuICAgICAgICBjb25zdCBkeSA9IGFjdGl2ZVtpXS55IC0gYWN0aXZlW2pdLnk7XG4gICAgICAgIGNvbnN0IHZhbCA9IE1hdGguZXhwKC0oZHggKiBkeCArIGR5ICogZHkpICogaW52MlNpZzIpO1xuICAgICAgICBLW2ldW2pdID0gdmFsO1xuICAgICAgICBLW2pdW2ldID0gdmFsO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIE9wdGltaXplIGFscGhhcyB2aWEgZ3JhZGllbnQgZGVzY2VudCBvbiByZWd1bGFyaXplZCBsb2dpc3RpYyBsb3NzXG4gICAgY29uc3QgYWxwaGFzID0gbmV3IEFycmF5KG4pLmZpbGwoMCk7XG4gICAgY29uc3Qga0xyID0gMC40NTtcbiAgICBjb25zdCBpdGVycyA9IHRoaXMuY29tcGxleGl0eSA+PSA3ID8gMTYwIDogOTU7XG4gICAgZm9yIChsZXQgaXRlciA9IDA7IGl0ZXIgPCBpdGVyczsgaXRlcisrKSB7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykge1xuICAgICAgICBsZXQgeiA9IHRoaXMudzAgKyB0aGlzLncxICogYWN0aXZlW2ldLnggKyB0aGlzLncyICogYWN0aXZlW2ldLnk7XG4gICAgICAgIGZvciAobGV0IGogPSAwOyBqIDwgbjsgaisrKSB7XG4gICAgICAgICAgeiArPSBhbHBoYXNbal0gKiBLW2ldW2pdO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IHByZWQgPSAxIC8gKDEgKyBNYXRoLmV4cCgtTWF0aC5tYXgoLTE4LCBNYXRoLm1pbigxOCwgeikpKSk7XG4gICAgICAgIGNvbnN0IGVyciA9IHByZWQgLSBhY3RpdmVbaV0ubGFiZWw7XG4gICAgICAgIGFscGhhc1tpXSAtPSBrTHIgKiAoZXJyICsgcmVnICogYWxwaGFzW2ldKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmFscGhhcyA9IGFscGhhcztcbiAgfVxuXG4gIHByZWRpY3RQcm9iKHg6IG51bWJlciwgeTogbnVtYmVyKTogbnVtYmVyIHtcbiAgICBsZXQgeiA9IHRoaXMudzAgKyB0aGlzLncxICogeCArIHRoaXMudzIgKiB5O1xuICAgIGlmICh0aGlzLmNvbXBsZXhpdHkgPiAyICYmIHRoaXMuY2VudGVycy5sZW5ndGggPiAwKSB7XG4gICAgICBjb25zdCBpbnYyU2lnMiA9IDEgLyAoMiAqIHRoaXMuc2lnbWEgKiB0aGlzLnNpZ21hKTtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy5jZW50ZXJzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGEgPSB0aGlzLmFscGhhc1tpXTtcbiAgICAgICAgaWYgKE1hdGguYWJzKGEpIDwgMWUtNSkgY29udGludWU7XG4gICAgICAgIGNvbnN0IGR4ID0geCAtIHRoaXMuY2VudGVyc1tpXS54O1xuICAgICAgICBjb25zdCBkeSA9IHkgLSB0aGlzLmNlbnRlcnNbaV0ueTtcbiAgICAgICAgeiArPSBhICogTWF0aC5leHAoLShkeCAqIGR4ICsgZHkgKiBkeSkgKiBpbnYyU2lnMik7XG4gICAgICB9XG4gICAgfVxuICAgIHJldHVybiAxIC8gKDEgKyBNYXRoLmV4cCgtTWF0aC5tYXgoLTE4LCBNYXRoLm1pbigxOCwgeikpKSk7XG4gIH1cblxuICBwcmVkaWN0KHg6IG51bWJlciwgeTogbnVtYmVyKTogU2FtcGxlQ2xhc3Mge1xuICAgIHJldHVybiB0aGlzLnByZWRpY3RQcm9iKHgsIHkpID49IDAuNSA/IDEgOiAwO1xuICB9XG5cbiAgZXZhbHVhdGVUcmFpbkFjY3VyYWN5KHBvaW50czogRGF0YVBvaW50W10pOiBudW1iZXIge1xuICAgIGNvbnN0IGFjdGl2ZSA9IHBvaW50cy5maWx0ZXIoKHApID0+IHAuYWN0aXZlKTtcbiAgICBpZiAoYWN0aXZlLmxlbmd0aCA9PT0gMCkgcmV0dXJuIDA7XG4gICAgbGV0IGNvcnJlY3QgPSAwO1xuICAgIGZvciAoY29uc3QgcCBvZiBhY3RpdmUpIHtcbiAgICAgIGlmICh0aGlzLnByZWRpY3QocC54LCBwLnkpID09PSBwLmxhYmVsKSBjb3JyZWN0Kys7XG4gICAgfVxuICAgIHJldHVybiBjb3JyZWN0IC8gYWN0aXZlLmxlbmd0aDtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gY29tcHV0ZU1ldHJpY3Mob2JqZWN0czogVGVzdFN0cmVldE9iamVjdFtdKTogQ29uZnVzaW9uTWV0cmljcyB7XG4gIGxldCB0cCA9IDA7XG4gIGxldCBmcCA9IDA7XG4gIGxldCB0biA9IDA7XG4gIGxldCBmbiA9IDA7XG4gIGZvciAoY29uc3Qgb2JqIG9mIG9iamVjdHMpIHtcbiAgICBpZiAoIW9iai5zY2FubmVkIHx8ICFvYmoub3V0Y29tZSkgY29udGludWU7XG4gICAgaWYgKG9iai5vdXRjb21lID09PSAnVFAnKSB0cCsrO1xuICAgIGVsc2UgaWYgKG9iai5vdXRjb21lID09PSAnRlAnKSBmcCsrO1xuICAgIGVsc2UgaWYgKG9iai5vdXRjb21lID09PSAnVE4nKSB0bisrO1xuICAgIGVsc2UgaWYgKG9iai5vdXRjb21lID09PSAnRk4nKSBmbisrO1xuICB9XG4gIGNvbnN0IHRvdGFsID0gdHAgKyBmcCArIHRuICsgZm47XG4gIGNvbnN0IHByZWNpc2lvbiA9IHRwICsgZnAgPiAwID8gdHAgLyAodHAgKyBmcCkgOiBudWxsO1xuICBjb25zdCByZWNhbGwgPSB0cCArIGZuID4gMCA/IHRwIC8gKHRwICsgZm4pIDogbnVsbDtcbiAgY29uc3QgZjEgPVxuICAgIHByZWNpc2lvbiAhPT0gbnVsbCAmJiByZWNhbGwgIT09IG51bGwgJiYgcHJlY2lzaW9uICsgcmVjYWxsID4gMFxuICAgICAgPyAoMiAqIHByZWNpc2lvbiAqIHJlY2FsbCkgLyAocHJlY2lzaW9uICsgcmVjYWxsKVxuICAgICAgOiBudWxsO1xuICBjb25zdCBhY2N1cmFjeSA9IHRvdGFsID4gMCA/ICh0cCArIHRuKSAvIHRvdGFsIDogbnVsbDtcbiAgcmV0dXJuIHsgdHAsIGZwLCB0biwgZm4sIHByZWNpc2lvbiwgcmVjYWxsLCBmMSwgYWNjdXJhY3kgfTtcbn1cbiIsICJpbXBvcnQgdHlwZSB7IEZhaXJCb3RNb2RlbCB9IGZyb20gJy4vbWwnO1xuaW1wb3J0IHR5cGUgeyBEYXRhUG9pbnQsIFNhbXBsZUludGVyYWN0aW9uTW9kZSwgVGVzdFN0cmVldE9iamVjdCB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNjYXR0ZXJDYWxsYmFja3Mge1xuICBvblRvZ2dsZVBvaW50OiAoaWQ6IHN0cmluZykgPT4gdm9pZDtcbiAgb25BZGRQb2ludDogKHg6IG51bWJlciwgeTogbnVtYmVyKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgU2NhdHRlclBsb3RDYW52YXMge1xuICBwcml2YXRlIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG4gIHByaXZhdGUgY2FsbGJhY2tzOiBTY2F0dGVyQ2FsbGJhY2tzO1xuXG4gIHByaXZhdGUgd2lkdGggPSA0MDA7XG4gIHByaXZhdGUgaGVpZ2h0ID0gMzAwO1xuICBwcml2YXRlIGRwciA9IDE7XG4gIHByaXZhdGUgcGFkID0geyBsZWZ0OiA0MCwgcmlnaHQ6IDE0LCB0b3A6IDE0LCBib3R0b206IDMwIH07XG5cbiAgLy8gT2Zmc2NyZWVuIGhlYXRtYXAgY2FjaGVcbiAgcHJpdmF0ZSBoZWF0Q2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBoZWF0Q3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG4gIHByaXZhdGUgaGVhdERpcnR5ID0gdHJ1ZTtcblxuICBwcml2YXRlIGhvdmVyZWRJZDogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcHVsc2VUaW1lID0gMDtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50LCBjYWxsYmFja3M6IFNjYXR0ZXJDYWxsYmFja3MpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCcyRCBjb250ZXh0IHVuYXZhaWxhYmxlIGZvciBzY2F0dGVyIGNhbnZhcycpO1xuICAgIHRoaXMuY3R4ID0gY3R4O1xuICAgIHRoaXMuY2FsbGJhY2tzID0gY2FsbGJhY2tzO1xuXG4gICAgdGhpcy5oZWF0Q2FudmFzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7XG4gICAgdGhpcy5oZWF0Q2FudmFzLndpZHRoID0gODA7XG4gICAgdGhpcy5oZWF0Q2FudmFzLmhlaWdodCA9IDY0O1xuICAgIGNvbnN0IGhjdHggPSB0aGlzLmhlYXRDYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWhjdHgpIHRocm93IG5ldyBFcnJvcignMkQgY29udGV4dCB1bmF2YWlsYWJsZSBmb3IgaGVhdG1hcCcpO1xuICAgIHRoaXMuaGVhdEN0eCA9IGhjdHg7XG5cbiAgICB0aGlzLmJpbmRFdmVudHMoKTtcbiAgICB0aGlzLnJlc2l6ZSgpO1xuICB9XG5cbiAgcHVibGljIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMucGFyZW50RWxlbWVudD8uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgaWYgKCFyZWN0IHx8IHJlY3Qud2lkdGggPCAxMCB8fCByZWN0LmhlaWdodCA8IDEwKSByZXR1cm47XG4gICAgdGhpcy5kcHIgPSBNYXRoLm1pbih3aW5kb3cuZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKTtcbiAgICB0aGlzLndpZHRoID0gTWF0aC5mbG9vcihyZWN0LndpZHRoKTtcbiAgICB0aGlzLmhlaWdodCA9IE1hdGguZmxvb3IocmVjdC5oZWlnaHQpO1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5mbG9vcih0aGlzLndpZHRoICogdGhpcy5kcHIpO1xuICAgIHRoaXMuY2FudmFzLmhlaWdodCA9IE1hdGguZmxvb3IodGhpcy5oZWlnaHQgKiB0aGlzLmRwcik7XG4gICAgdGhpcy5jdHguc2V0VHJhbnNmb3JtKHRoaXMuZHByLCAwLCAwLCB0aGlzLmRwciwgMCwgMCk7XG4gIH1cblxuICBwdWJsaWMgbWFya0JvdW5kYXJ5RGlydHkoKTogdm9pZCB7XG4gICAgdGhpcy5oZWF0RGlydHkgPSB0cnVlO1xuICB9XG5cbiAgcHJpdmF0ZSBwbG90UmVjdCgpIHtcbiAgICBjb25zdCB4MCA9IHRoaXMucGFkLmxlZnQ7XG4gICAgY29uc3QgeTAgPSB0aGlzLnBhZC50b3A7XG4gICAgY29uc3QgdyA9IE1hdGgubWF4KDQwLCB0aGlzLndpZHRoIC0gdGhpcy5wYWQubGVmdCAtIHRoaXMucGFkLnJpZ2h0KTtcbiAgICBjb25zdCBoID0gTWF0aC5tYXgoNDAsIHRoaXMuaGVpZ2h0IC0gdGhpcy5wYWQudG9wIC0gdGhpcy5wYWQuYm90dG9tKTtcbiAgICByZXR1cm4geyB4MCwgeTAsIHcsIGggfTtcbiAgfVxuXG4gIHByaXZhdGUgdG9DYW52YXMoZng6IG51bWJlciwgZnk6IG51bWJlcik6IHsgY3g6IG51bWJlcjsgY3k6IG51bWJlciB9IHtcbiAgICBjb25zdCB7IHgwLCB5MCwgdywgaCB9ID0gdGhpcy5wbG90UmVjdCgpO1xuICAgIHJldHVybiB7XG4gICAgICBjeDogeDAgKyBmeCAqIHcsXG4gICAgICBjeTogeTAgKyAoMSAtIGZ5KSAqIGgsXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgdG9GZWF0dXJlKGN4OiBudW1iZXIsIGN5OiBudW1iZXIpOiB7IGZ4OiBudW1iZXI7IGZ5OiBudW1iZXIgfSB7XG4gICAgY29uc3QgeyB4MCwgeTAsIHcsIGggfSA9IHRoaXMucGxvdFJlY3QoKTtcbiAgICByZXR1cm4ge1xuICAgICAgZng6IE1hdGgubWF4KDAuMDMsIE1hdGgubWluKDAuOTcsIChjeCAtIHgwKSAvIHcpKSxcbiAgICAgIGZ5OiBNYXRoLm1heCgwLjAzLCBNYXRoLm1pbigwLjk3LCAxIC0gKGN5IC0geTApIC8gaCkpLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGxhdGVzdFBvaW50czogRGF0YVBvaW50W10gPSBbXTtcbiAgcHJpdmF0ZSBsYXRlc3RNb2RlOiBTYW1wbGVJbnRlcmFjdGlvbk1vZGUgPSAndG9nZ2xlJztcblxuICBwcml2YXRlIGJpbmRFdmVudHMoKTogdm9pZCB7XG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICAgICAgY29uc3QgcmVjdCA9IHRoaXMuY2FudmFzLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgY29uc3QgY3ggPSBlLmNsaWVudFggLSByZWN0LmxlZnQ7XG4gICAgICBjb25zdCBjeSA9IGUuY2xpZW50WSAtIHJlY3QudG9wO1xuXG4gICAgICBpZiAodGhpcy5sYXRlc3RNb2RlID09PSAndG9nZ2xlJykge1xuICAgICAgICBjb25zdCBoaXQgPSB0aGlzLmZpbmROZWFyZXN0UG9pbnQoY3gsIGN5LCAyMCk7XG4gICAgICAgIGlmIChoaXQpIHtcbiAgICAgICAgICB0aGlzLmNhbGxiYWNrcy5vblRvZ2dsZVBvaW50KGhpdC5pZCk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IHsgeDAsIHkwLCB3LCBoIH0gPSB0aGlzLnBsb3RSZWN0KCk7XG4gICAgICAgIGlmIChjeCA+PSB4MCAmJiBjeCA8PSB4MCArIHcgJiYgY3kgPj0geTAgJiYgY3kgPD0geTAgKyBoKSB7XG4gICAgICAgICAgY29uc3QgeyBmeCwgZnkgfSA9IHRoaXMudG9GZWF0dXJlKGN4LCBjeSk7XG4gICAgICAgICAgdGhpcy5jYWxsYmFja3Mub25BZGRQb2ludChmeCwgZnkpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCBjeCA9IGUuY2xpZW50WCAtIHJlY3QubGVmdDtcbiAgICAgIGNvbnN0IGN5ID0gZS5jbGllbnRZIC0gcmVjdC50b3A7XG4gICAgICBjb25zdCBoaXQgPSB0aGlzLmZpbmROZWFyZXN0UG9pbnQoY3gsIGN5LCAxOCk7XG4gICAgICB0aGlzLmhvdmVyZWRJZCA9IGhpdCA/IGhpdC5pZCA6IG51bGw7XG4gICAgICB0aGlzLmNhbnZhcy5zdHlsZS5jdXJzb3IgPVxuICAgICAgICB0aGlzLmxhdGVzdE1vZGUgPT09ICd0b2dnbGUnID8gKGhpdCA/ICdwb2ludGVyJyA6ICdkZWZhdWx0JykgOiAnY3Jvc3NoYWlyJztcbiAgICB9KTtcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJsZWF2ZScsICgpID0+IHtcbiAgICAgIHRoaXMuaG92ZXJlZElkID0gbnVsbDtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZmluZE5lYXJlc3RQb2ludChjeDogbnVtYmVyLCBjeTogbnVtYmVyLCBtYXhEaXN0OiBudW1iZXIpOiBEYXRhUG9pbnQgfCBudWxsIHtcbiAgICBsZXQgYmVzdDogRGF0YVBvaW50IHwgbnVsbCA9IG51bGw7XG4gICAgbGV0IGJlc3REaXN0ID0gbWF4RGlzdDtcbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy5sYXRlc3RQb2ludHMpIHtcbiAgICAgIGNvbnN0IHBvcyA9IHRoaXMudG9DYW52YXMocC54LCBwLnkpO1xuICAgICAgY29uc3QgZCA9IE1hdGguaHlwb3QocG9zLmN4IC0gY3gsIHBvcy5jeSAtIGN5KTtcbiAgICAgIGlmIChkIDwgYmVzdERpc3QpIHtcbiAgICAgICAgYmVzdERpc3QgPSBkO1xuICAgICAgICBiZXN0ID0gcDtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIGJlc3Q7XG4gIH1cblxuICBwcml2YXRlIHJlYnVpbGRIZWF0bWFwKG1vZGVsOiBGYWlyQm90TW9kZWwpOiB2b2lkIHtcbiAgICBjb25zdCBndyA9IHRoaXMuaGVhdENhbnZhcy53aWR0aDtcbiAgICBjb25zdCBnaCA9IHRoaXMuaGVhdENhbnZhcy5oZWlnaHQ7XG4gICAgY29uc3QgaW1nID0gdGhpcy5oZWF0Q3R4LmNyZWF0ZUltYWdlRGF0YShndywgZ2gpO1xuICAgIGNvbnN0IGRhdGEgPSBpbWcuZGF0YTtcblxuICAgIGZvciAobGV0IHB5ID0gMDsgcHkgPCBnaDsgcHkrKykge1xuICAgICAgY29uc3QgZnkgPSAxIC0gKHB5ICsgMC41KSAvIGdoO1xuICAgICAgZm9yIChsZXQgcHggPSAwOyBweCA8IGd3OyBweCsrKSB7XG4gICAgICAgIGNvbnN0IGZ4ID0gKHB4ICsgMC41KSAvIGd3O1xuICAgICAgICBjb25zdCBwcm9iID0gbW9kZWwucHJlZGljdFByb2IoZngsIGZ5KTtcbiAgICAgICAgY29uc3QgaWR4ID0gKHB5ICogZ3cgKyBweCkgKiA0O1xuXG4gICAgICAgIC8vIERlY2lzaW9uIGNvbnRvdXIgZ2xvdyBhcm91bmQgcHJvYiA9IDAuNVxuICAgICAgICBjb25zdCBkaXN0RnJvbUJvdW5kYXJ5ID0gTWF0aC5hYnMocHJvYiAtIDAuNSk7XG4gICAgICAgIGlmIChkaXN0RnJvbUJvdW5kYXJ5IDwgMC4wNDIpIHtcbiAgICAgICAgICAvLyBDcmlzcCBjeWFuIGRlY2lzaW9uIGN1cnZlXG4gICAgICAgICAgZGF0YVtpZHhdID0gMzQ7XG4gICAgICAgICAgZGF0YVtpZHggKyAxXSA9IDIxMTtcbiAgICAgICAgICBkYXRhW2lkeCArIDJdID0gMjM4O1xuICAgICAgICAgIGRhdGFbaWR4ICsgM10gPSBNYXRoLnJvdW5kKDIzNSAqICgxIC0gZGlzdEZyb21Cb3VuZGFyeSAvIDAuMDQyKSk7XG4gICAgICAgIH0gZWxzZSBpZiAocHJvYiA+PSAwLjUpIHtcbiAgICAgICAgICAvLyBDb3JhbCBIYXphcmQgem9uZVxuICAgICAgICAgIGNvbnN0IHN0cmVuZ3RoID0gTWF0aC5taW4oMSwgKHByb2IgLSAwLjUpICogMik7XG4gICAgICAgICAgZGF0YVtpZHhdID0gMjQ0O1xuICAgICAgICAgIGRhdGFbaWR4ICsgMV0gPSA2MztcbiAgICAgICAgICBkYXRhW2lkeCArIDJdID0gOTQ7XG4gICAgICAgICAgZGF0YVtpZHggKyAzXSA9IE1hdGgucm91bmQoMjggKyBzdHJlbmd0aCAqIDQyKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAvLyBFbWVyYWxkIFNhZmUgUGF0aCB6b25lXG4gICAgICAgICAgY29uc3Qgc3RyZW5ndGggPSBNYXRoLm1pbigxLCAoMC41IC0gcHJvYikgKiAyKTtcbiAgICAgICAgICBkYXRhW2lkeF0gPSAxNjtcbiAgICAgICAgICBkYXRhW2lkeCArIDFdID0gMTg1O1xuICAgICAgICAgIGRhdGFbaWR4ICsgMl0gPSAxMjk7XG4gICAgICAgICAgZGF0YVtpZHggKyAzXSA9IE1hdGgucm91bmQoMjYgKyBzdHJlbmd0aCAqIDM4KTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMuaGVhdEN0eC5wdXRJbWFnZURhdGEoaW1nLCAwLCAwKTtcbiAgICB0aGlzLmhlYXREaXJ0eSA9IGZhbHNlO1xuICB9XG5cbiAgcHVibGljIHJlbmRlcihcbiAgICBkdDogbnVtYmVyLFxuICAgIG1vZGVsOiBGYWlyQm90TW9kZWwsXG4gICAgcG9pbnRzOiBEYXRhUG9pbnRbXSxcbiAgICBtb2RlOiBTYW1wbGVJbnRlcmFjdGlvbk1vZGUsXG4gICAgYWN0aXZlVGVzdE9iajogVGVzdFN0cmVldE9iamVjdCB8IG51bGwsXG4gICAgc2hvd05vaXNlSGludHM6IGJvb2xlYW5cbiAgKTogdm9pZCB7XG4gICAgdGhpcy5sYXRlc3RQb2ludHMgPSBwb2ludHM7XG4gICAgdGhpcy5sYXRlc3RNb2RlID0gbW9kZTtcbiAgICB0aGlzLnB1bHNlVGltZSArPSBkdDtcblxuICAgIGlmICh0aGlzLmhlYXREaXJ0eSkge1xuICAgICAgdGhpcy5yZWJ1aWxkSGVhdG1hcChtb2RlbCk7XG4gICAgfVxuXG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgeyB4MCwgeTAsIHcsIGggfSA9IHRoaXMucGxvdFJlY3QoKTtcblxuICAgIC8vIENsZWFyIGJhY2tncm91bmRcbiAgICBjdHguZmlsbFN0eWxlID0gJyMwQjEyMjEnO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB0aGlzLndpZHRoLCB0aGlzLmhlaWdodCk7XG5cbiAgICAvLyBEcmF3IGNhY2hlZCBkZWNpc2lvbiByZWdpb24gaGVhdG1hcFxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmltYWdlU21vb3RoaW5nRW5hYmxlZCA9IHRydWU7XG4gICAgY3R4LmRyYXdJbWFnZSh0aGlzLmhlYXRDYW52YXMsIHgwLCB5MCwgdywgaCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIFdlYXRoZXIgem9uZSBkaXZpZGVyICh4ID0gMC41KVxuICAgIGNvbnN0IG1pZFggPSB4MCArIHcgKiAwLjU7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjM1KSc7XG4gICAgY3R4LnNldExpbmVEYXNoKFs0LCA0XSk7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8obWlkWCwgeTApO1xuICAgIGN0eC5saW5lVG8obWlkWCwgeTAgKyBoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIFN1YnRsZSBncmlkIGxpbmVzXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTQ4LCAxNjMsIDE4NCwgMC4xMiknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGZvciAobGV0IGkgPSAxOyBpIDwgNDsgaSsrKSB7XG4gICAgICBjb25zdCBneCA9IHgwICsgKHcgKiBpKSAvIDQ7XG4gICAgICBjb25zdCBneSA9IHkwICsgKGggKiBpKSAvIDQ7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGd4LCB5MCk7XG4gICAgICBjdHgubGluZVRvKGd4LCB5MCArIGgpO1xuICAgICAgY3R4Lm1vdmVUbyh4MCwgZ3kpO1xuICAgICAgY3R4LmxpbmVUbyh4MCArIHcsIGd5KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICAvLyBXZWF0aGVyIHpvbmUgd2F0ZXJtYXJrIHRhZ3NcbiAgICBjdHguZm9udCA9ICc3MDAgMTBweCBDaGFrcmFQZXRjaCwgc2Fucy1zZXJpZic7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMzQsIDIxMSwgMjM4LCAwLjcyKSc7XG4gICAgY3R4LmZpbGxUZXh0KCdcdUQ4M0NcdURGMjcgUkFJTlkgLyBMT1cgQ09OVFJBU1QnLCB4MCArIDYsIHkwICsgMTMpO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNDUsIDE1OCwgMTEsIDAuNzIpJztcbiAgICBjdHguZmlsbFRleHQoJ1x1MjYwMCBTVU5OWSAvIEhJR0ggQ09OVFJBU1QnLCB4MCArIHcgLSA2LCB5MCArIDEzKTtcblxuICAgIC8vIFBsb3QgYm9yZGVyXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyMzMzQxNTUnO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjI7XG4gICAgY3R4LnN0cm9rZVJlY3QoeDAsIHkwLCB3LCBoKTtcblxuICAgIC8vIERyYXcgdHJhaW5pbmcgZGF0YSBwb2ludHNcbiAgICBmb3IgKGNvbnN0IHAgb2YgcG9pbnRzKSB7XG4gICAgICBjb25zdCB7IGN4LCBjeSB9ID0gdGhpcy50b0NhbnZhcyhwLngsIHAueSk7XG4gICAgICBjb25zdCBpc0hvdmVyID0gcC5pZCA9PT0gdGhpcy5ob3ZlcmVkSWQ7XG4gICAgICBjb25zdCByID0gaXNIb3ZlciA/IDcuNSA6IDUuODtcblxuICAgICAgY3R4LnNhdmUoKTtcblxuICAgICAgLy8gV2VhdGhlciBoYWxvIHJpbmdcbiAgICAgIGlmIChwLmFjdGl2ZSkge1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBwLndlYXRoZXIgPT09ICdyYWlueScgPyAncmdiYSgzNCwgMjExLCAyMzgsIDAuODUpJyA6ICdyZ2JhKDI0NSwgMTU4LCAxMSwgMC43NSknO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gaXNIb3ZlciA/IDIuMiA6IDEuNDtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuNDUpJztcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuMjtcbiAgICAgIH1cblxuICAgICAgaWYgKHAubGFiZWwgPT09IDApIHtcbiAgICAgICAgLy8gU2FmZSBQYXRoOiBFbWVyYWxkIENpcmNsZVxuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMoY3gsIGN5LCByLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGlmIChwLmFjdGl2ZSkge1xuICAgICAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzEwQjk4MSc7XG4gICAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTYsIDE4NSwgMTI5LCAwLjE2KSc7XG4gICAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgfVxuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICAvLyBIYXphcmQ6IENvcmFsIFRyaWFuZ2xlXG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhjeCwgY3kgLSByICogMS4xNSk7XG4gICAgICAgIGN0eC5saW5lVG8oY3ggKyByICogMS4wNSwgY3kgKyByICogMC44NSk7XG4gICAgICAgIGN0eC5saW5lVG8oY3ggLSByICogMS4wNSwgY3kgKyByICogMC44NSk7XG4gICAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgICAgaWYgKHAuYWN0aXZlKSB7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjRjQzRjVFJztcbiAgICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNDQsIDYzLCA5NCwgMC4xNiknO1xuICAgICAgICAgIGN0eC5maWxsKCk7XG4gICAgICAgIH1cbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuXG4gICAgICAvLyBOb2lzZSBvdXRsaWVyIGluZGljYXRvciAoc2hvd24gd2hlbiB1bmxvY2tlZCBvciBob3ZlcmVkKVxuICAgICAgaWYgKHAuaXNOb2lzZSAmJiBwLmFjdGl2ZSAmJiAoc2hvd05vaXNlSGludHMgfHwgaXNIb3ZlcikpIHtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyNGNTlFMEInO1xuICAgICAgICBjdHguc2V0TGluZURhc2goWzIsIDJdKTtcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKGN4LCBjeSwgciArIDQuNSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9XG5cbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gRHJhdyBsaXZlIHNjYW5uaW5nIHJldGljbGUgZm9yIGFjdGl2ZSB0ZXN0IHN0cmVldCBvYmplY3RcbiAgICBpZiAoYWN0aXZlVGVzdE9iaikge1xuICAgICAgY29uc3QgeyBjeCwgY3kgfSA9IHRoaXMudG9DYW52YXMoYWN0aXZlVGVzdE9iai5mZWF0dXJlWCwgYWN0aXZlVGVzdE9iai5mZWF0dXJlWSk7XG4gICAgICBjb25zdCBwdWxzZSA9IDEgKyBNYXRoLnNpbih0aGlzLnB1bHNlVGltZSAqIDkpICogMC4xODtcbiAgICAgIGNvbnN0IGlzRXJyID0gYWN0aXZlVGVzdE9iai5vdXRjb21lID09PSAnRlAnIHx8IGFjdGl2ZVRlc3RPYmoub3V0Y29tZSA9PT0gJ0ZOJztcbiAgICAgIGNvbnN0IGNvbG9yID0gaXNFcnIgPyAnI0Y0M0Y1RScgOiAnIzIyRDNFRSc7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBjb2xvcjtcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhjeCwgY3ksIDEyICogcHVsc2UsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgLy8gQ3Jvc3NoYWlyc1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhjeCAtIDE3LCBjeSk7XG4gICAgICBjdHgubGluZVRvKGN4IC0gNywgY3kpO1xuICAgICAgY3R4Lm1vdmVUbyhjeCArIDcsIGN5KTtcbiAgICAgIGN0eC5saW5lVG8oY3ggKyAxNywgY3kpO1xuICAgICAgY3R4Lm1vdmVUbyhjeCwgY3kgLSAxNyk7XG4gICAgICBjdHgubGluZVRvKGN4LCBjeSAtIDcpO1xuICAgICAgY3R4Lm1vdmVUbyhjeCwgY3kgKyA3KTtcbiAgICAgIGN0eC5saW5lVG8oY3gsIGN5ICsgMTcpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBMYWJlbCB0YWdcbiAgICAgIGNvbnN0IHRhZyA9IGFjdGl2ZVRlc3RPYmoub3V0Y29tZSA/IGAke2FjdGl2ZVRlc3RPYmoub3V0Y29tZX1gIDogJ1NDQU4nO1xuICAgICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggQ2hha3JhUGV0Y2gsIHNhbnMtc2VyaWYnO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGNvbG9yO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgICAgIGN0eC5maWxsVGV4dCh0YWcsIE1hdGgubWluKHgwICsgdyAtIDM0LCBjeCArIDE0KSwgTWF0aC5tYXgoeTAgKyAxMiwgY3kgLSA4KSk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIEF4aXMgbGFiZWxzXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjOTRBM0I4JztcbiAgICBjdHguZm9udCA9ICcxMHB4IFNwYWNlTW9ubywgbW9ub3NwYWNlJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LmZpbGxUZXh0KCdDYW1lcmEgQ29udHJhc3QgKDAlIERhcmsgXHUyMTkyIDEwMCUgQnJpZ2h0KScsIHgwICsgdyAvIDIsIHRoaXMuaGVpZ2h0IC0gOCk7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC50cmFuc2xhdGUoMTMsIHkwICsgaCAvIDIpO1xuICAgIGN0eC5yb3RhdGUoLU1hdGguUEkgLyAyKTtcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LmZpbGxUZXh0KCdFZGdlIENsYXJpdHkgLyBHbGFyZScsIDAsIDApO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7IFNjZW5hcmlvQ29uZmlnLCBUZXN0U3RyZWV0T2JqZWN0IH0gZnJvbSAnLi90eXBlcyc7XG5cbmludGVyZmFjZSBSYWluRHJvcCB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICBzcGVlZDogbnVtYmVyO1xuICBsZW46IG51bWJlcjtcbn1cblxuZXhwb3J0IGNsYXNzIFRlc3RUcmFja0NhbnZhcyB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSB3aWR0aCA9IDU2MDtcbiAgcHJpdmF0ZSBoZWlnaHQgPSAyMjA7XG4gIHByaXZhdGUgZHByID0gMTtcblxuICBwcml2YXRlIHNwcml0ZXM6IFJlY29yZDwnZmFpcmJvdCcgfCAnY29uZScgfCAncGVkZXN0cmlhbicgfCAncHVkZGxlJywgSFRNTEltYWdlRWxlbWVudCB8IG51bGw+ID0ge1xuICAgIGZhaXJib3Q6IG51bGwsXG4gICAgY29uZTogbnVsbCxcbiAgICBwZWRlc3RyaWFuOiBudWxsLFxuICAgIHB1ZGRsZTogbnVsbCxcbiAgfTtcblxuICBwcml2YXRlIHJhaW5Ecm9wczogUmFpbkRyb3BbXSA9IFtdO1xuICBwcml2YXRlIHRpbWUgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCcyRCBjb250ZXh0IHVuYXZhaWxhYmxlIGZvciB0cmFjayBjYW52YXMnKTtcbiAgICB0aGlzLmN0eCA9IGN0eDtcblxuICAgIHRoaXMubG9hZFNwcml0ZXMoKTtcbiAgICB0aGlzLmluaXRSYWluKCk7XG4gICAgdGhpcy5yZXNpemUoKTtcbiAgfVxuXG4gIHByaXZhdGUgbG9hZFNwcml0ZXMoKTogdm9pZCB7XG4gICAgY29uc3QgbWFwOiBSZWNvcmQ8a2V5b2YgdHlwZW9mIHRoaXMuc3ByaXRlcywgc3RyaW5nPiA9IHtcbiAgICAgIGZhaXJib3Q6ICdhc3NldHMvc3ByaXRlcy9mYWlyYm90LnBuZycsXG4gICAgICBjb25lOiAnYXNzZXRzL3Nwcml0ZXMvaGF6YXJkX2NvbmUucG5nJyxcbiAgICAgIHBlZGVzdHJpYW46ICdhc3NldHMvc3ByaXRlcy9wZWRlc3RyaWFuLnBuZycsXG4gICAgICBwdWRkbGU6ICdhc3NldHMvc3ByaXRlcy9wdWRkbGUucG5nJyxcbiAgICB9O1xuICAgIChPYmplY3Qua2V5cyhtYXApIGFzIEFycmF5PGtleW9mIHR5cGVvZiB0aGlzLnNwcml0ZXM+KS5mb3JFYWNoKChrZXkpID0+IHtcbiAgICAgIGNvbnN0IGltZyA9IG5ldyBJbWFnZSgpO1xuICAgICAgaW1nLnNyYyA9IG1hcFtrZXldO1xuICAgICAgaW1nLm9ubG9hZCA9ICgpID0+IHtcbiAgICAgICAgdGhpcy5zcHJpdGVzW2tleV0gPSBpbWc7XG4gICAgICB9O1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBpbml0UmFpbigpOiB2b2lkIHtcbiAgICB0aGlzLnJhaW5Ecm9wcyA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNjU7IGkrKykge1xuICAgICAgdGhpcy5yYWluRHJvcHMucHVzaCh7XG4gICAgICAgIHg6IE1hdGgucmFuZG9tKCksXG4gICAgICAgIHk6IE1hdGgucmFuZG9tKCksXG4gICAgICAgIHNwZWVkOiAwLjcgKyBNYXRoLnJhbmRvbSgpICogMC43LFxuICAgICAgICBsZW46IDEwICsgTWF0aC5yYW5kb20oKSAqIDEyLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMucGFyZW50RWxlbWVudD8uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgaWYgKCFyZWN0IHx8IHJlY3Qud2lkdGggPCAxMCB8fCByZWN0LmhlaWdodCA8IDEwKSByZXR1cm47XG4gICAgdGhpcy5kcHIgPSBNYXRoLm1pbih3aW5kb3cuZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKTtcbiAgICB0aGlzLndpZHRoID0gTWF0aC5mbG9vcihyZWN0LndpZHRoKTtcbiAgICB0aGlzLmhlaWdodCA9IE1hdGguZmxvb3IocmVjdC5oZWlnaHQpO1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5mbG9vcih0aGlzLndpZHRoICogdGhpcy5kcHIpO1xuICAgIHRoaXMuY2FudmFzLmhlaWdodCA9IE1hdGguZmxvb3IodGhpcy5oZWlnaHQgKiB0aGlzLmRwcik7XG4gICAgdGhpcy5jdHguc2V0VHJhbnNmb3JtKHRoaXMuZHByLCAwLCAwLCB0aGlzLmRwciwgMCwgMCk7XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyKFxuICAgIGR0OiBudW1iZXIsXG4gICAgcm9ib3RYOiBudW1iZXIsIC8vIDAuLjFcbiAgICByb2JvdExhbmVZOiBudW1iZXIsIC8vIC0xLi4xIHN0ZWVyaW5nIG9mZnNldFxuICAgIG9iamVjdHM6IFRlc3RTdHJlZXRPYmplY3RbXSxcbiAgICBzY2VuYXJpbzogU2NlbmFyaW9Db25maWcsXG4gICAgc2FmZXR5U3RvcEFjdGl2ZTogYm9vbGVhbixcbiAgICBydW5BY3RpdmU6IGJvb2xlYW5cbiAgKTogdm9pZCB7XG4gICAgdGhpcy50aW1lICs9IGR0O1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGNvbnN0IHcgPSB0aGlzLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLmhlaWdodDtcblxuICAgIGNvbnN0IHJvYWRIID0gTWF0aC5tYXgoMjgsIGggKiAwLjIpO1xuICAgIGNvbnN0IHNpZGV3YWxrVG9wID0gMTQ7XG4gICAgY29uc3Qgc2lkZXdhbGtIID0gaCAtIHJvYWRIIC0gc2lkZXdhbGtUb3A7XG4gICAgY29uc3QgcmFpblN0YXJ0WCA9IHcgKiAwLjM0O1xuXG4gICAgLy8gMS4gVG9wIHdhbGwgLyBsYWIgYm9yZGVyXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMEYxNzJBJztcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdywgaCk7XG5cbiAgICAvLyAyLiBTaWRld2FsayBiYXNlIChTdW5ueSBsZWZ0IHZzIFdldC9SYWlueSByaWdodClcbiAgICBjdHguZmlsbFN0eWxlID0gJyMzMzQxNTUnO1xuICAgIGN0eC5maWxsUmVjdCgwLCBzaWRld2Fsa1RvcCwgcmFpblN0YXJ0WCwgc2lkZXdhbGtIKTtcblxuICAgIC8vIFdldCBzaWRld2FsayBpbiBkb3ducG91ciB6b25lXG4gICAgY29uc3Qgd2V0R3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudChyYWluU3RhcnRYIC0gMjQsIDAsIHJhaW5TdGFydFggKyAzNiwgMCk7XG4gICAgd2V0R3JhZC5hZGRDb2xvclN0b3AoMCwgJyMzMzQxNTUnKTtcbiAgICB3ZXRHcmFkLmFkZENvbG9yU3RvcCgxLCBzY2VuYXJpby5uaWdodFRpbnQgPyAnIzBGMTcyQScgOiAnIzFFMjkzQicpO1xuICAgIGN0eC5maWxsU3R5bGUgPSB3ZXRHcmFkO1xuICAgIGN0eC5maWxsUmVjdChyYWluU3RhcnRYIC0gMjQsIHNpZGV3YWxrVG9wLCB3IC0gKHJhaW5TdGFydFggLSAyNCksIHNpZGV3YWxrSCk7XG5cbiAgICAvLyBTaWRld2FsayBjb25jcmV0ZSBzbGFiIGxpbmVzXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTQ4LCAxNjMsIDE4NCwgMC4xNCknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGNvbnN0IHNsYWJXID0gTWF0aC5tYXgoMzYsIHcgLyAxMik7XG4gICAgZm9yIChsZXQgc3ggPSAwOyBzeCA8IHc7IHN4ICs9IHNsYWJXKSB7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHN4LCBzaWRld2Fsa1RvcCk7XG4gICAgICBjdHgubGluZVRvKHN4LCBzaWRld2Fsa1RvcCArIHNpZGV3YWxrSCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgLy8gU3VidGxlIHN1bmxpdCB3YXJtIGdsb3cgb24gU3VubnkgbGVmdCB6b25lXG4gICAgY29uc3Qgc3VuR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCAwLCByYWluU3RhcnRYLCAwKTtcbiAgICBzdW5HcmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgyNDUsIDE1OCwgMTEsIDAuMTQpJyk7XG4gICAgc3VuR3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMjQ1LCAxNTgsIDExLCAwKScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBzdW5HcmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCBzaWRld2Fsa1RvcCwgcmFpblN0YXJ0WCwgc2lkZXdhbGtIKTtcblxuICAgIC8vIEN1cmIgc3RyaXBcbiAgICBjdHguZmlsbFN0eWxlID0gJyM0NzU1NjknO1xuICAgIGN0eC5maWxsUmVjdCgwLCBzaWRld2Fsa1RvcCArIHNpZGV3YWxrSCwgdywgNik7XG5cbiAgICAvLyBSb2Fkd2F5IGJlbG93IGN1cmJcbiAgICBjdHguZmlsbFN0eWxlID0gJyMwQjExMjAnO1xuICAgIGN0eC5maWxsUmVjdCgwLCBzaWRld2Fsa1RvcCArIHNpZGV3YWxrSCArIDYsIHcsIHJvYWRIIC0gNik7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjQ1LCAxNTgsIDExLCAwLjQ1KSc7XG4gICAgY3R4LnNldExpbmVEYXNoKFsxNCwgMTRdKTtcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygwLCBzaWRld2Fsa1RvcCArIHNpZGV3YWxrSCArIHJvYWRIICogMC41Nik7XG4gICAgY3R4LmxpbmVUbyh3LCBzaWRld2Fsa1RvcCArIHNpZGV3YWxrSCArIHJvYWRIICogMC41Nik7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG5cbiAgICAvLyBXZWF0aGVyIHpvbmUgbGFiZWxzXG4gICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggQ2hha3JhUGV0Y2gsIHNhbnMtc2VyaWYnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDI0NSwgMTU4LCAxMSwgMC44NSknO1xuICAgIGN0eC5maWxsVGV4dCgnXHUyNjAwIFNVTk5ZIFpPTkUnLCAxMCwgc2lkZXdhbGtUb3AgKyAxMyk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMzQsIDIxMSwgMjM4LCAwLjkpJztcbiAgICBjdHguZmlsbFRleHQoYFx1RDgzQ1x1REYyNyAke3NjZW5hcmlvLndlYXRoZXJMYWJlbH0gWk9ORWAsIHJhaW5TdGFydFggKyAxMCwgc2lkZXdhbGtUb3AgKyAxMyk7XG5cbiAgICAvLyAzLiBEcmF3IHVuc2VlbiB0ZXN0IHN0cmVldCBvYmplY3RzXG4gICAgY29uc3QgY2VudGVyWSA9IHNpZGV3YWxrVG9wICsgc2lkZXdhbGtIICogMC41NDtcbiAgICBjb25zdCBzcHJpdGVTaXplID0gTWF0aC5tYXgoMjYsIE1hdGgubWluKDM4LCBzaWRld2Fsa0ggKiAwLjMwKSk7XG5cbiAgICBmb3IgKGNvbnN0IG9iaiBvZiBvYmplY3RzKSB7XG4gICAgICBjb25zdCBveCA9IG9iai54UG9zICogdztcbiAgICAgIGNvbnN0IG95ID0gY2VudGVyWSArIG9iai5sYW5lT2Zmc2V0ICogKHNpZGV3YWxrSCAqIDAuMjgpO1xuXG4gICAgICAvLyBEcmF3IG9iamVjdCBzcHJpdGUgb3IgY2xlYXItcGF0aCBtYXJrZXJcbiAgICAgIGlmIChvYmoua2luZCA9PT0gJ3B1ZGRsZScpIHtcbiAgICAgICAgY29uc3QgaW1nID0gdGhpcy5zcHJpdGVzLnB1ZGRsZTtcbiAgICAgICAgaWYgKGltZykge1xuICAgICAgICAgIGN0eC5kcmF3SW1hZ2UoaW1nLCBveCAtIHNwcml0ZVNpemUgKiAwLjY1LCBveSAtIHNwcml0ZVNpemUgKiAwLjUsIHNwcml0ZVNpemUgKiAxLjMsIHNwcml0ZVNpemUpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgzNCwgMjExLCAyMzgsIDAuMzUpJztcbiAgICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgICAgY3R4LmVsbGlwc2Uob3gsIG95LCAxOCwgMTEsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKG9iai5raW5kID09PSAnY29uZScpIHtcbiAgICAgICAgY29uc3QgaW1nID0gdGhpcy5zcHJpdGVzLmNvbmU7XG4gICAgICAgIGlmIChpbWcpIHtcbiAgICAgICAgICBjdHguZHJhd0ltYWdlKGltZywgb3ggLSBzcHJpdGVTaXplICogMC40NSwgb3kgLSBzcHJpdGVTaXplICogMC40NSwgc3ByaXRlU2l6ZSAqIDAuOSwgc3ByaXRlU2l6ZSAqIDAuOSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjRjQzRjVFJztcbiAgICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgICAgY3R4LmFyYyhveCwgb3ksIDEwLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChvYmoua2luZCA9PT0gJ3BlZGVzdHJpYW4nKSB7XG4gICAgICAgIGNvbnN0IGltZyA9IHRoaXMuc3ByaXRlcy5wZWRlc3RyaWFuO1xuICAgICAgICBpZiAoaW1nKSB7XG4gICAgICAgICAgY3R4LmRyYXdJbWFnZShpbWcsIG94IC0gc3ByaXRlU2l6ZSAqIDAuNTIsIG95IC0gc3ByaXRlU2l6ZSAqIDAuNTIsIHNwcml0ZVNpemUgKiAxLjA0LCBzcHJpdGVTaXplICogMS4wNCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjRjU5RTBCJztcbiAgICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgICAgY3R4LmFyYyhveCwgb3ksIDEyLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gQ2xlYXIgc2FmZSBwYXRoIGNoZXZyb25cbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTYsIDE4NSwgMTI5LCAwLjM4KSc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8ob3ggLSA1LCBveSAtIDYpO1xuICAgICAgICBjdHgubGluZVRvKG94ICsgNCwgb3kpO1xuICAgICAgICBjdHgubGluZVRvKG94IC0gNSwgb3kgKyA2KTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuXG4gICAgICAvLyBEcmF3IG91dGNvbWUgcGlsbCBhYm92ZSBzY2FubmVkIG9iamVjdHNcbiAgICAgIGlmIChvYmouc2Nhbm5lZCAmJiBvYmoub3V0Y29tZSkge1xuICAgICAgICBjb25zdCBjb2xvciA9XG4gICAgICAgICAgb2JqLm91dGNvbWUgPT09ICdUUCdcbiAgICAgICAgICAgID8gJyMxMEI5ODEnXG4gICAgICAgICAgICA6IG9iai5vdXRjb21lID09PSAnVE4nXG4gICAgICAgICAgICAgID8gJyMyMkQzRUUnXG4gICAgICAgICAgICAgIDogb2JqLm91dGNvbWUgPT09ICdGUCdcbiAgICAgICAgICAgICAgICA/ICcjRjU5RTBCJ1xuICAgICAgICAgICAgICAgIDogJyNGNDNGNUUnO1xuICAgICAgICBjdHguc2F2ZSgpO1xuICAgICAgICBjdHguZm9udCA9ICc3MDAgMTBweCBDaGFrcmFQZXRjaCwgc2Fucy1zZXJpZic7XG4gICAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDE1LCAyMywgNDIsIDAuODgpJztcbiAgICAgICAgY3R4LmZpbGxSZWN0KG94IC0gMTYsIG95IC0gc3ByaXRlU2l6ZSAqIDAuNjIgLSAxMiwgMzIsIDE0KTtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gY29sb3I7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgICBjdHguc3Ryb2tlUmVjdChveCAtIDE2LCBveSAtIHNwcml0ZVNpemUgKiAwLjYyIC0gMTIsIDMyLCAxNCk7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBjb2xvcjtcbiAgICAgICAgY3R4LmZpbGxUZXh0KG9iai5vdXRjb21lLCBveCwgb3kgLSBzcHJpdGVTaXplICogMC42MiAtIDIpO1xuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDQuIERyYXcgRmFpckJvdCB3aXRoIExJREFSIHNjYW4gY29uZVxuICAgIGNvbnN0IHJ4ID0gKDAuMDUgKyByb2JvdFggKiAwLjkpICogdztcbiAgICBjb25zdCByeSA9IGNlbnRlclkgKyByb2JvdExhbmVZICogKHNpZGV3YWxrSCAqIDAuMjUpO1xuICAgIGNvbnN0IGJvdFNpemUgPSBNYXRoLm1heCgzNiwgTWF0aC5taW4oNTQsIHNpZGV3YWxrSCAqIDAuNDIpKTtcblxuICAgIC8vIExJREFSIGNvbmUgYWhlYWQgb2YgRmFpckJvdFxuICAgIGN0eC5zYXZlKCk7XG4gICAgY29uc3QgY29uZUxlbiA9IDY0O1xuICAgIGNvbnN0IGNvbmVHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHJ4LCByeSwgcnggKyBjb25lTGVuLCByeSk7XG4gICAgaWYgKHNhZmV0eVN0b3BBY3RpdmUpIHtcbiAgICAgIGNvbmVHcmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgyNDQsIDYzLCA5NCwgMC40MiknKTtcbiAgICAgIGNvbmVHcmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSgyNDQsIDYzLCA5NCwgMCknKTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uZUdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC4zNCknKTtcbiAgICAgIGNvbmVHcmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSgzNCwgMjExLCAyMzgsIDApJyk7XG4gICAgfVxuICAgIGN0eC5maWxsU3R5bGUgPSBjb25lR3JhZDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhyeCArIGJvdFNpemUgKiAwLjIsIHJ5KTtcbiAgICBjdHgubGluZVRvKHJ4ICsgY29uZUxlbiwgcnkgLSAyNik7XG4gICAgY3R4LmxpbmVUbyhyeCArIGNvbmVMZW4sIHJ5ICsgMjYpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBGYWlyQm90IHNwcml0ZVxuICAgIGNvbnN0IGJvdEltZyA9IHRoaXMuc3ByaXRlcy5mYWlyYm90O1xuICAgIGlmIChib3RJbWcpIHtcbiAgICAgIGN0eC5kcmF3SW1hZ2UoYm90SW1nLCByeCAtIGJvdFNpemUgKiAwLjUsIHJ5IC0gYm90U2l6ZSAqIDAuNSwgYm90U2l6ZSwgYm90U2l6ZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0UyRThGMCc7XG4gICAgICBjdHguZmlsbFJlY3QocnggLSAxOCwgcnkgLSAxMiwgMzYsIDI0KTtcbiAgICB9XG5cbiAgICAvLyBTYWZldHkgU3RvcCBmbGFzaGluZyBiZWFjb24gcmluZ3NcbiAgICBpZiAoc2FmZXR5U3RvcEFjdGl2ZSkge1xuICAgICAgY29uc3QgcHVsc2UgPSAoTWF0aC5zaW4odGhpcy50aW1lICogMTIpICsgMSkgKiAwLjU7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoMjQ0LCA2MywgOTQsICR7MC40ICsgcHVsc2UgKiAwLjZ9KWA7XG4gICAgICBjdHgubGluZVdpZHRoID0gMi41O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhyeCwgcnksIGJvdFNpemUgKiAwLjU4ICsgcHVsc2UgKiA4LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH0gZWxzZSBpZiAocnVuQWN0aXZlKSB7XG4gICAgICAvLyBTdWJ0bGUgYWN0aXZlIGN5YW4gTElEQVIgcHVsc2VcbiAgICAgIGNvbnN0IHAgPSAodGhpcy50aW1lICogMS40KSAlIDE7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoMzQsIDIxMSwgMjM4LCAkeygxIC0gcCkgKiAwLjQ1fSlgO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocngsIHJ5LCBib3RTaXplICogMC4zNSArIHAgKiAyNiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyA1LiBBbmltYXRlZCBSYWluIC8gRm9nIC8gTmlnaHQgR2xhcmUgRlggb24gdGhlIFJhaW55IHJpZ2h0IHNlY3Rpb25cbiAgICBpZiAoc2NlbmFyaW8ucmFpbkludGVuc2l0eSA+IDApIHtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgucmVjdChyYWluU3RhcnRYLCAwLCB3IC0gcmFpblN0YXJ0WCwgaCk7XG4gICAgICBjdHguY2xpcCgpO1xuXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgxODYsIDIzMCwgMjUzLCAkezAuMjIgKyBzY2VuYXJpby5yYWluSW50ZW5zaXR5ICogMC4yOH0pYDtcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjI7XG4gICAgICBmb3IgKGNvbnN0IGRyb3Agb2YgdGhpcy5yYWluRHJvcHMpIHtcbiAgICAgICAgZHJvcC54IC09IGR0ICogZHJvcC5zcGVlZCAqIDAuMTg7XG4gICAgICAgIGRyb3AueSArPSBkdCAqIGRyb3Auc3BlZWQgKiAwLjk1O1xuICAgICAgICBpZiAoZHJvcC55ID4gMSkge1xuICAgICAgICAgIGRyb3AueSAtPSAxO1xuICAgICAgICAgIGRyb3AueCA9IE1hdGgucmFuZG9tKCk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKGRyb3AueCA8IDApIGRyb3AueCArPSAxO1xuXG4gICAgICAgIGNvbnN0IGR4ID0gcmFpblN0YXJ0WCArIGRyb3AueCAqICh3IC0gcmFpblN0YXJ0WCk7XG4gICAgICAgIGNvbnN0IGR5ID0gZHJvcC55ICogaDtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHgubW92ZVRvKGR4LCBkeSk7XG4gICAgICAgIGN0eC5saW5lVG8oZHggLSAzLCBkeSArIGRyb3AubGVuKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICBpZiAoc2NlbmFyaW8uZm9nQWxwaGEgPiAwKSB7XG4gICAgICBjb25zdCBmb2dHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHJhaW5TdGFydFgsIDAsIHcsIDApO1xuICAgICAgZm9nR3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMjAzLCAyMTMsIDIyNSwgMCknKTtcbiAgICAgIGZvZ0dyYWQuYWRkQ29sb3JTdG9wKDAuMjUsIGByZ2JhKDIwMywgMjEzLCAyMjUsICR7c2NlbmFyaW8uZm9nQWxwaGF9KWApO1xuICAgICAgZm9nR3JhZC5hZGRDb2xvclN0b3AoMSwgYHJnYmEoMjAzLCAyMTMsIDIyNSwgJHtzY2VuYXJpby5mb2dBbHBoYSAqIDEuMX0pYCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gZm9nR3JhZDtcbiAgICAgIGN0eC5maWxsUmVjdChyYWluU3RhcnRYLCAwLCB3IC0gcmFpblN0YXJ0WCwgaCk7XG4gICAgfVxuICB9XG59XG4iLCAiaW1wb3J0IHsgTGFiQXVkaW8gfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7XG4gIGNvbXB1dGVNZXRyaWNzLFxuICBGYWlyQm90TW9kZWwsXG4gIGdlbmVyYXRlSW5pdGlhbERhdGFzZXQsXG4gIGdlbmVyYXRlVGVzdFN0cmVldCxcbiAgU0NFTkFSSU9TLFxufSBmcm9tICcuL21sJztcbmltcG9ydCB7IFNjYXR0ZXJQbG90Q2FudmFzIH0gZnJvbSAnLi9zY2F0dGVyQ2FudmFzJztcbmltcG9ydCB7IFRlc3RUcmFja0NhbnZhcyB9IGZyb20gJy4vdHJhY2tDYW52YXMnO1xuaW1wb3J0IHR5cGUge1xuICBDb25mdXNpb25NZXRyaWNzLFxuICBEYXRhUG9pbnQsXG4gIEdhbWVTdGF0ZVNuYXBzaG90LFxuICBQaXRjaE9wdGlvbixcbiAgU2FtcGxlSW50ZXJhY3Rpb25Nb2RlLFxuICBTY2VuYXJpb0NvbmZpZyxcbiAgVGVzdFN0cmVldE9iamVjdCxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmNsYXNzIEZhaXJCb3RMYWJHYW1lIHtcbiAgcHJpdmF0ZSBhdWRpbyA9IG5ldyBMYWJBdWRpbygpO1xuICBwcml2YXRlIG1vZGVsID0gbmV3IEZhaXJCb3RNb2RlbCgpO1xuICBwcml2YXRlIHNjYXR0ZXI6IFNjYXR0ZXJQbG90Q2FudmFzO1xuICBwcml2YXRlIHRyYWNrOiBUZXN0VHJhY2tDYW52YXM7XG5cbiAgLy8gQ29yZSBnYW1lIHN0YXRlXG4gIHByaXZhdGUgc2NyZWVuOiAndGl0bGUnIHwgJ3BsYXlpbmcnIHwgJ2dhbWVvdmVyJyA9ICd0aXRsZSc7XG4gIHByaXZhdGUgcGF1c2VkID0gZmFsc2U7XG4gIHByaXZhdGUgc2NlbmFyaW9JZCA9ICdyYWlueSc7XG4gIHByaXZhdGUgdW5sb2NrZWRTY2VuYXJpb3MgPSBuZXcgU2V0PHN0cmluZz4oWydyYWlueSddKTtcbiAgcHJpdmF0ZSBtYXhDdXN0b21TYW1wbGVzID0gNDtcbiAgcHJpdmF0ZSBub2lzZUNhbGlicmF0aW9uVW5sb2NrZWQgPSBmYWxzZTtcblxuICBwcml2YXRlIHN0aXBlbmQgPSAxNTA7XG4gIHByaXZhdGUgc2NvcmUgPSAwO1xuICBwcml2YXRlIHJ1bnNDb21wbGV0ZWQgPSAwO1xuICBwcml2YXRlIHJ1bkluZGV4ID0gMDtcbiAgcHJpdmF0ZSBwaXRjaGVkRm9yUnVuID0gLTE7XG5cbiAgLy8gRGF0YXNldCAmIG1vZGVsIGNvbnRyb2xzXG4gIHByaXZhdGUgcG9pbnRzOiBEYXRhUG9pbnRbXSA9IFtdO1xuICBwcml2YXRlIGNvbXBsZXhpdHkgPSAyO1xuICBwcml2YXRlIG1vZGU6IFNhbXBsZUludGVyYWN0aW9uTW9kZSA9ICd0b2dnbGUnO1xuICBwcml2YXRlIHRyYWluQWNjID0gMDtcblxuICAvLyBUZXN0IHN0cmVldCBzaW11bGF0aW9uIHN0YXRlXG4gIHByaXZhdGUgdGVzdE9iamVjdHM6IFRlc3RTdHJlZXRPYmplY3RbXSA9IFtdO1xuICBwcml2YXRlIHJ1bkFjdGl2ZSA9IGZhbHNlO1xuICBwcml2YXRlIHJvYm90WCA9IDA7IC8vIDAuLjFcbiAgcHJpdmF0ZSByb2JvdExhbmVZID0gMDtcbiAgcHJpdmF0ZSB0YXJnZXRMYW5lWSA9IDA7XG4gIHByaXZhdGUgc2FmZXR5U3RvcEFjdGl2ZSA9IGZhbHNlO1xuICBwcml2YXRlIGN1cnJlbnRTdG9wT2JqOiBUZXN0U3RyZWV0T2JqZWN0IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGFzdFNjYW5uZWRPYmo6IFRlc3RTdHJlZXRPYmplY3QgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBhdXRvT3ZlcnJpZGUgPSBmYWxzZTtcbiAgcHJpdmF0ZSBhdXRvT3ZlcnJpZGVUaW1lciA9IDA7XG5cbiAgLy8gVGltaW5nXG4gIHByaXZhdGUgbGFzdEZyYW1lTXMgPSAwO1xuXG4gIC8vIERPTSByZWZzXG4gIHByaXZhdGUgZWxUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1zY3JlZW4nKSE7XG4gIHByaXZhdGUgZWxTY2VuYXJpb1RhYnMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2NlbmFyaW8tdGFicycpITtcbiAgcHJpdmF0ZSBlbEh1ZFN0aXBlbmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXN0aXBlbmQnKSE7XG4gIHByaXZhdGUgZWxIdWRTY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc2NvcmUnKSE7XG4gIHByaXZhdGUgZWxCdG5QaXRjaCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcGl0Y2gnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0bk11dGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbE1pc3Npb25UZXh0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21pc3Npb24tdGV4dCcpITtcbiAgcHJpdmF0ZSBlbE1pc3Npb25EaWFnID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21pc3Npb24tZGlhZycpITtcblxuICBwcml2YXRlIGVsU2FtcGxlQ291bnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2FtcGxlLWNvdW50LWxhYmVsJykhO1xuICBwcml2YXRlIGVsQmFsYW5jZVRleHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYmFsYW5jZS10ZXh0JykhO1xuICBwcml2YXRlIGVsQmFyU3VubnkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYmFyLXN1bm55JykhO1xuICBwcml2YXRlIGVsQmFyUmFpbnkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYmFyLXJhaW55JykhO1xuICBwcml2YXRlIGVsQ29tcGxleGl0eVNsaWRlciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb21wbGV4aXR5LXNsaWRlcicpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxDb21wbGV4aXR5TnVtID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvbXBsZXhpdHktbnVtJykhO1xuICBwcml2YXRlIGVsQ29tcGxleGl0eUJhZGdlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvbXBsZXhpdHktYmFkZ2UnKSE7XG5cbiAgcHJpdmF0ZSBlbFRyYWNrUHJvZ3Jlc3MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndHJhY2stcHJvZ3Jlc3MnKSE7XG4gIHByaXZhdGUgZWxXZWF0aGVyUGlsbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd3ZWF0aGVyLXBpbGwnKSE7XG4gIHByaXZhdGUgZWxTdG9wQmFubmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NhZmV0eS1zdG9wLWJhbm5lcicpITtcbiAgcHJpdmF0ZSBlbFN0b3BUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdG9wLXRpdGxlJykhO1xuICBwcml2YXRlIGVsU3RvcERlc2MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RvcC1kZXNjJykhO1xuICBwcml2YXRlIGVsQnRuUnVuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1ydW4tdGVzdCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsVGVsZW1ldHJ5U3RhdHVzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RlbGVtZXRyeS1zdGF0dXMnKSE7XG5cbiAgcHJpdmF0ZSBlbENtVHAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY20tdHAnKSE7XG4gIHByaXZhdGUgZWxDbUZuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NtLWZuJykhO1xuICBwcml2YXRlIGVsQ21GcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjbS1mcCcpITtcbiAgcHJpdmF0ZSBlbENtVG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY20tdG4nKSE7XG4gIHByaXZhdGUgZWxWYWxQcmVjID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1wcmVjaXNpb24nKSE7XG4gIHByaXZhdGUgZWxCYXJQcmVjID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Jhci1wcmVjaXNpb24nKSE7XG4gIHByaXZhdGUgZWxWYWxSZWMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLXJlY2FsbCcpITtcbiAgcHJpdmF0ZSBlbEJhclJlYyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdiYXItcmVjYWxsJykhO1xuICBwcml2YXRlIGVsVmFsRjEgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLWYxJykhO1xuICBwcml2YXRlIGVsQmFyRjEgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYmFyLWYxJykhO1xuICBwcml2YXRlIGVsVmFsVHJhaW5BY2MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLXRyYWluLWFjYycpITtcbiAgcHJpdmF0ZSBlbFZhbFRlc3RBY2MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLXRlc3QtYWNjJykhO1xuXG4gIHByaXZhdGUgZWxQaXRjaE1vZGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BpdGNoLW1vZGFsJykhO1xuICBwcml2YXRlIGVsUGl0Y2hTdW1tYXJ5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BpdGNoLXN1bW1hcnknKSE7XG4gIHByaXZhdGUgZWxQaXRjaE9wdGlvbnMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGl0Y2gtb3B0aW9ucycpITtcbiAgcHJpdmF0ZSBlbFBpdGNoRmVlZGJhY2sgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGl0Y2gtZmVlZGJhY2snKSE7XG4gIHByaXZhdGUgZWxVcGdyYWRlR3JpZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd1cGdyYWRlLWdyaWQnKSE7XG4gIHByaXZhdGUgZWxHdWlkZU1vZGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2d1aWRlLW1vZGFsJykhO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIGNvbnN0IHNjYXR0ZXJDYW52YXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2NhdHRlci1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudDtcbiAgICBjb25zdCB0cmFja0NhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0cmFjay1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudDtcblxuICAgIHRoaXMuc2NhdHRlciA9IG5ldyBTY2F0dGVyUGxvdENhbnZhcyhzY2F0dGVyQ2FudmFzLCB7XG4gICAgICBvblRvZ2dsZVBvaW50OiAoaWQpID0+IHRoaXMudG9nZ2xlUG9pbnQoaWQpLFxuICAgICAgb25BZGRQb2ludDogKHgsIHkpID0+IHRoaXMuYWRkQ3VzdG9tUG9pbnQoeCwgeSksXG4gICAgfSk7XG4gICAgdGhpcy50cmFjayA9IG5ldyBUZXN0VHJhY2tDYW52YXModHJhY2tDYW52YXMpO1xuXG4gICAgdGhpcy5sb2FkU2NlbmFyaW8oJ3JhaW55JywgdHJ1ZSk7XG4gICAgdGhpcy5iaW5kVUkoKTtcbiAgICB0aGlzLnJlZ2lzdGVyV2luZG93SGFuZGxlKCk7XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgKCkgPT4gdGhpcy5oYW5kbGVSZXNpemUoKSk7XG4gICAgZG9jdW1lbnQuZm9udHM/LnJlYWR5LnRoZW4oKCkgPT4gdGhpcy5oYW5kbGVSZXNpemUoKSk7XG5cbiAgICB0aGlzLmxhc3RGcmFtZU1zID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKChub3cpID0+IHRoaXMubG9vcChub3cpKTtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlUmVzaXplKCk6IHZvaWQge1xuICAgIHRoaXMuc2NhdHRlci5yZXNpemUoKTtcbiAgICB0aGlzLnRyYWNrLnJlc2l6ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRDdXJyZW50U2NlbmFyaW8oKTogU2NlbmFyaW9Db25maWcge1xuICAgIHJldHVybiBTQ0VOQVJJT1MuZmluZCgocykgPT4gcy5pZCA9PT0gdGhpcy5zY2VuYXJpb0lkKSA/PyBTQ0VOQVJJT1NbMF07XG4gIH1cblxuICBwcml2YXRlIGxvYWRTY2VuYXJpbyhpZDogc3RyaW5nLCByZXNldFBvaW50czogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuc2NlbmFyaW9JZCA9IGlkO1xuICAgIGlmIChyZXNldFBvaW50cykge1xuICAgICAgdGhpcy5wb2ludHMgPSBnZW5lcmF0ZUluaXRpYWxEYXRhc2V0KGlkKTtcbiAgICAgIHRoaXMuY29tcGxleGl0eSA9IDI7XG4gICAgICB0aGlzLmVsQ29tcGxleGl0eVNsaWRlci52YWx1ZSA9ICcyJztcbiAgICB9XG4gICAgdGhpcy5yZXNldFRlc3RSdW4oKTtcbiAgICB0aGlzLnJldHJhaW5Nb2RlbCgpO1xuICAgIHRoaXMucmVuZGVyU2NlbmFyaW9UYWJzKCk7XG4gICAgdGhpcy51cGRhdGVIVUQoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmV0cmFpbk1vZGVsKCk6IHZvaWQge1xuICAgIHRoaXMubW9kZWwudHJhaW4odGhpcy5wb2ludHMsIHRoaXMuY29tcGxleGl0eSk7XG4gICAgdGhpcy50cmFpbkFjYyA9IHRoaXMubW9kZWwuZXZhbHVhdGVUcmFpbkFjY3VyYWN5KHRoaXMucG9pbnRzKTtcbiAgICB0aGlzLnNjYXR0ZXIubWFya0JvdW5kYXJ5RGlydHkoKTtcbiAgICB0aGlzLnVwZGF0ZURhdGFzZXRTdGF0cygpO1xuICAgIHRoaXMudXBkYXRlQ29tcGxleGl0eVVJKCk7XG4gICAgdGhpcy51cGRhdGVNaXNzaW9uQmFubmVyKCk7XG4gIH1cblxuICBwcml2YXRlIHRvZ2dsZVBvaW50KGlkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBjb25zdCBwdCA9IHRoaXMucG9pbnRzLmZpbmQoKHApID0+IHAuaWQgPT09IGlkKTtcbiAgICBpZiAoIXB0KSByZXR1cm47XG4gICAgcHQuYWN0aXZlID0gIXB0LmFjdGl2ZTtcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NsaWNrJyk7XG4gICAgdGhpcy5yZXRyYWluTW9kZWwoKTtcbiAgfVxuXG4gIHByaXZhdGUgYWRkQ3VzdG9tUG9pbnQoeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjdXN0b21Db3VudCA9IHRoaXMucG9pbnRzLmZpbHRlcigocCkgPT4gcC5pc0N1c3RvbSkubGVuZ3RoO1xuICAgIGlmIChjdXN0b21Db3VudCA+PSB0aGlzLm1heEN1c3RvbVNhbXBsZXMpIHtcbiAgICAgIHRoaXMuZWxNaXNzaW9uRGlhZy50ZXh0Q29udGVudCA9IGBDdXN0b20gc2xvdCBjYXAgKCR7dGhpcy5tYXhDdXN0b21TYW1wbGVzfSkgcmVhY2hlZCEgVW5sb2NrIG1vcmUgYXQgUGl0Y2ggQm9hcmQuYDtcbiAgICAgIHRoaXMuYXVkaW8ucGxheSgnYWxlcnQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgbGFiZWwgPSB0aGlzLm1vZGUgPT09ICdhZGQtaGF6YXJkJyA/IDEgOiAwO1xuICAgIHRoaXMucG9pbnRzLnB1c2goe1xuICAgICAgaWQ6IGBjdXN0b20tJHtEYXRlLm5vdygpfS0ke01hdGgucmFuZG9tKCkudG9TdHJpbmcoMzYpLnNsaWNlKDIsIDYpfWAsXG4gICAgICB4LFxuICAgICAgeSxcbiAgICAgIGxhYmVsLFxuICAgICAgd2VhdGhlcjogeCA8IDAuNSA/ICdyYWlueScgOiAnc3VubnknLFxuICAgICAgYWN0aXZlOiB0cnVlLFxuICAgICAgaXNDdXN0b206IHRydWUsXG4gICAgfSk7XG4gICAgdGhpcy5hdWRpby5wbGF5KCdjbGljaycpO1xuICAgIHRoaXMucmV0cmFpbk1vZGVsKCk7XG4gIH1cblxuICBwcml2YXRlIGJhbGFuY2VSYWlueURhdGEoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucG9pbnRzKSB7XG4gICAgICBpZiAocC53ZWF0aGVyID09PSAncmFpbnknICYmICFwLmlzTm9pc2UpIHtcbiAgICAgICAgcC5hY3RpdmUgPSB0cnVlO1xuICAgICAgfVxuICAgICAgaWYgKHAuaXNOb2lzZSAmJiBwLndlYXRoZXIgPT09ICdyYWlueScpIHtcbiAgICAgICAgLy8gS2VlcCAxIHJhaW55IG5vaXNlIHNhbXBsZSBhY3RpdmUgdG8gZGVtb25zdHJhdGUgb3ZlcmZpdHRpbmcgd2hlbiBjb21wbGV4aXR5IGlzIGNyYW5rZWQgdXAhXG4gICAgICAgIHAuYWN0aXZlID0gcC5pZCA9PT0gJ25vaXNlLTInO1xuICAgICAgfVxuICAgIH1cbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NsaWNrJyk7XG4gICAgdGhpcy5yZXRyYWluTW9kZWwoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVzZXRCaWFzZWREYXRhKCk6IHZvaWQge1xuICAgIHRoaXMucG9pbnRzID0gZ2VuZXJhdGVJbml0aWFsRGF0YXNldCh0aGlzLnNjZW5hcmlvSWQpO1xuICAgIHRoaXMuY29tcGxleGl0eSA9IDI7XG4gICAgdGhpcy5lbENvbXBsZXhpdHlTbGlkZXIudmFsdWUgPSAnMic7XG4gICAgdGhpcy5hdWRpby5wbGF5KCdjbGljaycpO1xuICAgIHRoaXMucmV0cmFpbk1vZGVsKCk7XG4gIH1cblxuICBwcml2YXRlIHNldE1vZGUobW9kZTogU2FtcGxlSW50ZXJhY3Rpb25Nb2RlKTogdm9pZCB7XG4gICAgdGhpcy5tb2RlID0gbW9kZTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW1vZGUtdG9nZ2xlJykhLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZS1tb2RlJywgbW9kZSA9PT0gJ3RvZ2dsZScpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbW9kZS1zYWZlJykhLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZS1tb2RlJywgbW9kZSA9PT0gJ2FkZC1zYWZlJyk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tb2RlLWhhemFyZCcpIS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUtbW9kZScsIG1vZGUgPT09ICdhZGQtaGF6YXJkJyk7XG4gICAgdGhpcy5hdWRpby5wbGF5KCd0aWNrJyk7XG4gIH1cblxuICBwcml2YXRlIHN0YXJ0VGVzdFJ1bigpOiB2b2lkIHtcbiAgICB0aGlzLnJ1bkluZGV4Kys7XG4gICAgdGhpcy50ZXN0T2JqZWN0cyA9IGdlbmVyYXRlVGVzdFN0cmVldCh0aGlzLnNjZW5hcmlvSWQsIHRoaXMucnVuSW5kZXgpO1xuICAgIHRoaXMucnVuQWN0aXZlID0gdHJ1ZTtcbiAgICB0aGlzLnJvYm90WCA9IDA7XG4gICAgdGhpcy5yb2JvdExhbmVZID0gMDtcbiAgICB0aGlzLnRhcmdldExhbmVZID0gMDtcbiAgICB0aGlzLnNhZmV0eVN0b3BBY3RpdmUgPSBmYWxzZTtcbiAgICB0aGlzLmN1cnJlbnRTdG9wT2JqID0gbnVsbDtcbiAgICB0aGlzLmxhc3RTY2FubmVkT2JqID0gbnVsbDtcbiAgICB0aGlzLmVsU3RvcEJhbm5lci5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgdGhpcy5lbEJ0blJ1bi5kaXNhYmxlZCA9IHRydWU7XG4gICAgdGhpcy5lbFRlbGVtZXRyeVN0YXR1cy50ZXh0Q29udGVudCA9ICdMaXZlIFNjYW4gQWN0aXZlLi4uJztcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ21vdG9yJyk7XG4gICAgdGhpcy51cGRhdGVNZXRyaWNzVUkoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVzZXRUZXN0UnVuKCk6IHZvaWQge1xuICAgIHRoaXMudGVzdE9iamVjdHMgPSBnZW5lcmF0ZVRlc3RTdHJlZXQodGhpcy5zY2VuYXJpb0lkLCB0aGlzLnJ1bkluZGV4KTtcbiAgICB0aGlzLnJ1bkFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMucm9ib3RYID0gMDtcbiAgICB0aGlzLnJvYm90TGFuZVkgPSAwO1xuICAgIHRoaXMudGFyZ2V0TGFuZVkgPSAwO1xuICAgIHRoaXMuc2FmZXR5U3RvcEFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMuY3VycmVudFN0b3BPYmogPSBudWxsO1xuICAgIHRoaXMubGFzdFNjYW5uZWRPYmogPSBudWxsO1xuICAgIHRoaXMuZWxTdG9wQmFubmVyLmNsYXNzTGlzdC5yZW1vdmUoJ3Zpc2libGUnKTtcbiAgICB0aGlzLmVsQnRuUnVuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgdGhpcy5lbFRyYWNrUHJvZ3Jlc3MudGV4dENvbnRlbnQgPSBgUmVhZHkgXHUyMDE0ICR7dGhpcy50ZXN0T2JqZWN0cy5sZW5ndGh9IFVuc2VlbiBPYmplY3RzYDtcbiAgICB0aGlzLmVsV2VhdGhlclBpbGwudGV4dENvbnRlbnQgPSAnXHUyNjAwIFNVTk5ZJztcbiAgICB0aGlzLmVsV2VhdGhlclBpbGwuY2xhc3NMaXN0LnJlbW92ZSgncmFpbnknKTtcbiAgICB0aGlzLmVsVGVsZW1ldHJ5U3RhdHVzLnRleHRDb250ZW50ID0gJ0F3YWl0aW5nIFRlc3QgUnVuJztcbiAgICB0aGlzLnVwZGF0ZU1ldHJpY3NVSSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBleGVjdXRlTWFudWFsT3ZlcnJpZGUoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnNhZmV0eVN0b3BBY3RpdmUpIHJldHVybjtcbiAgICB0aGlzLnNhZmV0eVN0b3BBY3RpdmUgPSBmYWxzZTtcbiAgICB0aGlzLmN1cnJlbnRTdG9wT2JqID0gbnVsbDtcbiAgICB0aGlzLmVsU3RvcEJhbm5lci5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgdGhpcy5hdWRpby5wbGF5KCdvdmVycmlkZScpO1xuICB9XG5cbiAgcHJpdmF0ZSBzdGVwU2ltdWxhdGlvbihkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGF1c2VkIHx8IHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcblxuICAgIGlmICh0aGlzLnJ1bkFjdGl2ZSkge1xuICAgICAgaWYgKHRoaXMuc2FmZXR5U3RvcEFjdGl2ZSkge1xuICAgICAgICBpZiAodGhpcy5hdXRvT3ZlcnJpZGUpIHtcbiAgICAgICAgICB0aGlzLmF1dG9PdmVycmlkZVRpbWVyIC09IGR0O1xuICAgICAgICAgIGlmICh0aGlzLmF1dG9PdmVycmlkZVRpbWVyIDw9IDApIHtcbiAgICAgICAgICAgIHRoaXMuZXhlY3V0ZU1hbnVhbE92ZXJyaWRlKCk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgLy8gTW92ZSBGYWlyQm90IGZvcndhcmQgc21vb3RobHlcbiAgICAgIHRoaXMucm9ib3RYICs9IGR0ICogMC4xNDU7XG4gICAgICB0aGlzLnJvYm90TGFuZVkgKz0gKHRoaXMudGFyZ2V0TGFuZVkgLSB0aGlzLnJvYm90TGFuZVkpICogTWF0aC5taW4oMSwgZHQgKiA2KTtcblxuICAgICAgLy8gVXBkYXRlIHdlYXRoZXIgYmFkZ2UgYmFzZWQgb24gcm9ib3QgcG9zaXRpb25cbiAgICAgIGNvbnN0IHNjZW5hcmlvID0gdGhpcy5nZXRDdXJyZW50U2NlbmFyaW8oKTtcbiAgICAgIGlmICh0aGlzLnJvYm90WCA+PSAwLjMxKSB7XG4gICAgICAgIHRoaXMuZWxXZWF0aGVyUGlsbC50ZXh0Q29udGVudCA9IGBcdUQ4M0NcdURGMjcgJHtzY2VuYXJpby53ZWF0aGVyTGFiZWx9YDtcbiAgICAgICAgdGhpcy5lbFdlYXRoZXJQaWxsLmNsYXNzTGlzdC5hZGQoJ3JhaW55Jyk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLmVsV2VhdGhlclBpbGwudGV4dENvbnRlbnQgPSAnXHUyNjAwIFNVTk5ZJztcbiAgICAgICAgdGhpcy5lbFdlYXRoZXJQaWxsLmNsYXNzTGlzdC5yZW1vdmUoJ3JhaW55Jyk7XG4gICAgICB9XG5cbiAgICAgIC8vIENoZWNrIG5leHQgdW5zY2FubmVkIG9iamVjdCBhaGVhZCBvZiBGYWlyQm90XG4gICAgICBmb3IgKGNvbnN0IG9iaiBvZiB0aGlzLnRlc3RPYmplY3RzKSB7XG4gICAgICAgIGlmIChvYmouc2Nhbm5lZCkgY29udGludWU7XG4gICAgICAgIGlmICh0aGlzLnJvYm90WCArIDAuMDU1ID49IG9iai54UG9zKSB7XG4gICAgICAgICAgb2JqLnNjYW5uZWQgPSB0cnVlO1xuICAgICAgICAgIGNvbnN0IHByZWQgPSB0aGlzLm1vZGVsLnByZWRpY3Qob2JqLmZlYXR1cmVYLCBvYmouZmVhdHVyZVkpO1xuICAgICAgICAgIG9iai5wcmVkaWN0ZWQgPSBwcmVkO1xuICAgICAgICAgIGlmIChvYmouYWN0dWFsID09PSAxICYmIHByZWQgPT09IDEpIG9iai5vdXRjb21lID0gJ1RQJztcbiAgICAgICAgICBlbHNlIGlmIChvYmouYWN0dWFsID09PSAwICYmIHByZWQgPT09IDEpIG9iai5vdXRjb21lID0gJ0ZQJztcbiAgICAgICAgICBlbHNlIGlmIChvYmouYWN0dWFsID09PSAwICYmIHByZWQgPT09IDApIG9iai5vdXRjb21lID0gJ1ROJztcbiAgICAgICAgICBlbHNlIG9iai5vdXRjb21lID0gJ0ZOJztcblxuICAgICAgICAgIHRoaXMubGFzdFNjYW5uZWRPYmogPSBvYmo7XG4gICAgICAgICAgY29uc3Qgc2Nhbm5lZENvdW50ID0gdGhpcy50ZXN0T2JqZWN0cy5maWx0ZXIoKG8pID0+IG8uc2Nhbm5lZCkubGVuZ3RoO1xuICAgICAgICAgIHRoaXMuZWxUcmFja1Byb2dyZXNzLnRleHRDb250ZW50ID0gYFNjYW5uZWQgJHtzY2FubmVkQ291bnR9IC8gJHt0aGlzLnRlc3RPYmplY3RzLmxlbmd0aH1gO1xuXG4gICAgICAgICAgaWYgKG9iai5vdXRjb21lID09PSAnVFAnIHx8IG9iai5vdXRjb21lID09PSAnVE4nKSB7XG4gICAgICAgICAgICAvLyBTbW9vdGggc3dlcnZlIGFyb3VuZCBkZXRlY3RlZCBoYXphcmQsIHN0cmFpZ2h0IHRocm91Z2ggc2FmZSBwYXRoXG4gICAgICAgICAgICB0aGlzLnRhcmdldExhbmVZID0gb2JqLm91dGNvbWUgPT09ICdUUCcgPyAob2JqLmxhbmVPZmZzZXQgPiAwID8gLTAuNjUgOiAwLjY1KSA6IDA7XG4gICAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NvcnJlY3QnKTtcbiAgICAgICAgICAgIHRoaXMuZmxhc2hNYXRyaXhDZWxsKG9iai5vdXRjb21lKTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgLy8gTWlzY2xhc3NpZmljYXRpb24gLT4gU0FGRVRZIFNUT1AhXG4gICAgICAgICAgICB0aGlzLnNhZmV0eVN0b3BBY3RpdmUgPSB0cnVlO1xuICAgICAgICAgICAgdGhpcy5jdXJyZW50U3RvcE9iaiA9IG9iajtcbiAgICAgICAgICAgIHRoaXMuYXV0b092ZXJyaWRlVGltZXIgPSAwLjc1O1xuICAgICAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdhbGVydCcpO1xuICAgICAgICAgICAgdGhpcy5mbGFzaE1hdHJpeENlbGwob2JqLm91dGNvbWUpO1xuICAgICAgICAgICAgdGhpcy5zaG93U2FmZXR5U3RvcEJhbm5lcihvYmopO1xuICAgICAgICAgIH1cblxuICAgICAgICAgIHRoaXMudXBkYXRlTWV0cmljc1VJKCk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgLy8gUmV0dXJuIHRvd2FyZCBjZW50ZXIgbGFuZSBiZXR3ZWVuIG9iamVjdHNcbiAgICAgIGlmICghdGhpcy5zYWZldHlTdG9wQWN0aXZlICYmIE1hdGguYWJzKHRoaXMudGFyZ2V0TGFuZVkpID4gMC4wMSkge1xuICAgICAgICB0aGlzLnRhcmdldExhbmVZICo9IE1hdGgubWF4KDAsIDEgLSBkdCAqIDEuNCk7XG4gICAgICB9XG5cbiAgICAgIC8vIENvbXBsZXRlIHJ1blxuICAgICAgaWYgKHRoaXMucm9ib3RYID49IDEuMCkge1xuICAgICAgICB0aGlzLnJvYm90WCA9IDEuMDtcbiAgICAgICAgdGhpcy5ydW5BY3RpdmUgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5ydW5zQ29tcGxldGVkKys7XG4gICAgICAgIHRoaXMuZWxCdG5SdW4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgICAgY29uc3QgbSA9IGNvbXB1dGVNZXRyaWNzKHRoaXMudGVzdE9iamVjdHMpO1xuICAgICAgICBjb25zdCBmMVBjdCA9IE1hdGgucm91bmQoKG0uZjEgPz8gMCkgKiAxMDApO1xuICAgICAgICBjb25zdCBydW5TY29yZSA9IE1hdGgucm91bmQoKG0uYWNjdXJhY3kgPz8gMCkgKiAxMDAgKyBmMVBjdCk7XG4gICAgICAgIHRoaXMuc2NvcmUgKz0gcnVuU2NvcmU7XG4gICAgICAgIHRoaXMuZWxUZWxlbWV0cnlTdGF0dXMudGV4dENvbnRlbnQgPSBgUnVuIENvbXBsZXRlIFx1MjAxNCBGMTogJHtmMVBjdH0lYDtcbiAgICAgICAgdGhpcy5lbEJ0blBpdGNoLmNsYXNzTGlzdC5hZGQoJ3B1bHNlJyk7XG4gICAgICAgIHRoaXMudXBkYXRlSFVEKCk7XG4gICAgICAgIHRoaXMudXBkYXRlTWlzc2lvbkJhbm5lcigpO1xuICAgICAgICBpZiAoZjFQY3QgPj0gODApIHtcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2ZhbmZhcmUnKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZmxhc2hNYXRyaXhDZWxsKG91dGNvbWU6ICdUUCcgfCAnRlAnIHwgJ1ROJyB8ICdGTicpOiB2b2lkIHtcbiAgICBjb25zdCBpZE1hcCA9IHsgVFA6ICdjZWxsLXRwJywgRlA6ICdjZWxsLWZwJywgVE46ICdjZWxsLXRuJywgRk46ICdjZWxsLWZuJyB9O1xuICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoaWRNYXBbb3V0Y29tZV0pO1xuICAgIGlmICghZWwpIHJldHVybjtcbiAgICBlbC5jbGFzc0xpc3QuYWRkKCdmbGFzaCcpO1xuICAgIHNldFRpbWVvdXQoKCkgPT4gZWwuY2xhc3NMaXN0LnJlbW92ZSgnZmxhc2gnKSwgMjQwKTtcbiAgfVxuXG4gIHByaXZhdGUgc2hvd1NhZmV0eVN0b3BCYW5uZXIob2JqOiBUZXN0U3RyZWV0T2JqZWN0KTogdm9pZCB7XG4gICAgY29uc3QgaXNGTiA9IG9iai5vdXRjb21lID09PSAnRk4nO1xuICAgIHRoaXMuZWxTdG9wVGl0bGUudGV4dENvbnRlbnQgPSBpc0ZOXG4gICAgICA/ICdTQUZFVFkgU1RPUCBcdTIwMTQgRkFMU0UgTkVHQVRJVkUgKE1JU1NFRCBIQVpBUkQpJ1xuICAgICAgOiAnU0FGRVRZIFNUT1AgXHUyMDE0IEZBTFNFIFBPU0lUSVZFIChGQUxTRSBCUkFLRSknO1xuICAgIHRoaXMuZWxTdG9wVGl0bGUuY2xhc3NMaXN0LnRvZ2dsZSgnZnAnLCAhaXNGTik7XG5cbiAgICBjb25zdCBraW5kTGFiZWwgPVxuICAgICAgb2JqLmtpbmQgPT09ICdwZWRlc3RyaWFuJ1xuICAgICAgICA/ICdQZWRlc3RyaWFuJ1xuICAgICAgICA6IG9iai5raW5kID09PSAnY29uZSdcbiAgICAgICAgICA/ICdUcmFmZmljIENvbmUnXG4gICAgICAgICAgOiBvYmoua2luZCA9PT0gJ3B1ZGRsZSdcbiAgICAgICAgICAgID8gJ1NsaWNrIFB1ZGRsZSBHbGFyZSdcbiAgICAgICAgICAgIDogJ0NsZWFyIFNpZGV3YWxrJztcblxuICAgIGlmIChpc0ZOKSB7XG4gICAgICB0aGlzLmVsU3RvcERlc2MudGV4dENvbnRlbnQgPVxuICAgICAgICBvYmoud2VhdGhlciA9PT0gJ3JhaW55J1xuICAgICAgICAgID8gYEZhaXJCb3QgbWlzc2VkIGEgJHtraW5kTGFiZWx9IGluIGxvdy1jb250cmFzdCByYWluISBCYWxhbmNlIFJhaW55IHRyYWluaW5nIGRhdGEgdG8gY2F0Y2ggd2V0IGhhemFyZHMuYFxuICAgICAgICAgIDogYEZhaXJCb3QgbWlzc2VkIGEgJHtraW5kTGFiZWx9ISBDaGVjayBpZiB5b3VyIGRlY2lzaW9uIGJvdW5kYXJ5IGlzIHVuZGVyZml0dGluZyBvciBza2V3ZWQgYnkgbm9pc2UuYDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5lbFN0b3BEZXNjLnRleHRDb250ZW50ID1cbiAgICAgICAgb2JqLmtpbmQgPT09ICdwdWRkbGUnXG4gICAgICAgICAgPyBgRmFpckJvdCBzbGFtbWVkIHRoZSBicmFrZXMgb24gaGFybWxlc3MgJHtraW5kTGFiZWx9ISBDaGVjayBmb3Igb3ZlcmZpdHRpbmcgb3IgdW5iYWxhbmNlZCB0cmFpbmluZyBkYXRhLmBcbiAgICAgICAgICA6IGBVbm5lY2Vzc2FyeSBlbWVyZ2VuY3kgYnJha2Ugb24gJHtraW5kTGFiZWx9ISBTbW9vdGggdGhlIGRlY2lzaW9uIGJvdW5kYXJ5IHRvIHJlZHVjZSBGYWxzZSBQb3NpdGl2ZXMuYDtcbiAgICB9XG4gICAgdGhpcy5lbFN0b3BCYW5uZXIuY2xhc3NMaXN0LmFkZCgndmlzaWJsZScpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVEYXRhc2V0U3RhdHMoKTogdm9pZCB7XG4gICAgY29uc3QgYWN0aXZlID0gdGhpcy5wb2ludHMuZmlsdGVyKChwKSA9PiBwLmFjdGl2ZSk7XG4gICAgY29uc3Qgc3VubnkgPSBhY3RpdmUuZmlsdGVyKChwKSA9PiBwLndlYXRoZXIgPT09ICdzdW5ueScpLmxlbmd0aDtcbiAgICBjb25zdCByYWlueSA9IGFjdGl2ZS5maWx0ZXIoKHApID0+IHAud2VhdGhlciA9PT0gJ3JhaW55JykubGVuZ3RoO1xuICAgIGNvbnN0IHRvdGFsID0gTWF0aC5tYXgoMSwgYWN0aXZlLmxlbmd0aCk7XG4gICAgY29uc3Qgc3VubnlQY3QgPSBNYXRoLnJvdW5kKChzdW5ueSAvIHRvdGFsKSAqIDEwMCk7XG4gICAgY29uc3QgcmFpbnlQY3QgPSAxMDAgLSBzdW5ueVBjdDtcblxuICAgIHRoaXMuZWxTYW1wbGVDb3VudC50ZXh0Q29udGVudCA9IGAke2FjdGl2ZS5sZW5ndGh9IEFjdGl2ZSBTYW1wbGVzYDtcbiAgICB0aGlzLmVsQmFsYW5jZVRleHQudGV4dENvbnRlbnQgPSBgXHUyNjAwICR7c3Vubnl9IC8gXHVEODNDXHVERjI3ICR7cmFpbnl9YDtcbiAgICB0aGlzLmVsQmFyU3Vubnkuc3R5bGUud2lkdGggPSBgJHtzdW5ueVBjdH0lYDtcbiAgICB0aGlzLmVsQmFyUmFpbnkuc3R5bGUud2lkdGggPSBgJHtyYWlueVBjdH0lYDtcbiAgICB0aGlzLmVsVmFsVHJhaW5BY2MudGV4dENvbnRlbnQgPSBgJHtNYXRoLnJvdW5kKHRoaXMudHJhaW5BY2MgKiAxMDApfSVgO1xuXG4gICAgaWYgKHJhaW55IDwgNSkge1xuICAgICAgdGhpcy5lbE1pc3Npb25EaWFnLnRleHRDb250ZW50ID0gYEJpYXMgV2FybmluZzogJHtzdW5ueVBjdH0lIFN1bm55YDtcbiAgICAgIHRoaXMuZWxNaXNzaW9uRGlhZy5zdHlsZS5jb2xvciA9ICcjRjU5RTBCJztcbiAgICB9IGVsc2UgaWYgKHRoaXMuY29tcGxleGl0eSA+PSA3KSB7XG4gICAgICB0aGlzLmVsTWlzc2lvbkRpYWcudGV4dENvbnRlbnQgPSBgT3ZlcmZpdCBXYXJuaW5nOiBNZW1vcml6aW5nIE5vaXNlIWA7XG4gICAgICB0aGlzLmVsTWlzc2lvbkRpYWcuc3R5bGUuY29sb3IgPSAnI0Y0M0Y1RSc7XG4gICAgfSBlbHNlIGlmICh0aGlzLmNvbXBsZXhpdHkgPD0gMSkge1xuICAgICAgdGhpcy5lbE1pc3Npb25EaWFnLnRleHRDb250ZW50ID0gYFVuZGVyZml0IFdhcm5pbmc6IFRvbyBSaWdpZGA7XG4gICAgICB0aGlzLmVsTWlzc2lvbkRpYWcuc3R5bGUuY29sb3IgPSAnI0Y1OUUwQic7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZWxNaXNzaW9uRGlhZy50ZXh0Q29udGVudCA9IGBNb2RlbCBCYWxhbmNlZCBcdTI3MTMgUmVhZHkgdG8gVGVzdGA7XG4gICAgICB0aGlzLmVsTWlzc2lvbkRpYWcuc3R5bGUuY29sb3IgPSAnIzEwQjk4MSc7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVDb21wbGV4aXR5VUkoKTogdm9pZCB7XG4gICAgdGhpcy5lbENvbXBsZXhpdHlOdW0udGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5jb21wbGV4aXR5KTtcbiAgICB0aGlzLmVsQ29tcGxleGl0eUJhZGdlLmNsYXNzTmFtZSA9ICdjb21wbGV4aXR5LWJhZGdlJztcbiAgICBpZiAodGhpcy5jb21wbGV4aXR5IDw9IDIpIHtcbiAgICAgIHRoaXMuZWxDb21wbGV4aXR5QmFkZ2UudGV4dENvbnRlbnQgPSAnTGluZWFyIChTaW1wbGUpJztcbiAgICAgIHRoaXMuZWxDb21wbGV4aXR5QmFkZ2UuY2xhc3NMaXN0LmFkZCgndW5kZXJmaXQnKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMuY29tcGxleGl0eSA8PSA1KSB7XG4gICAgICB0aGlzLmVsQ29tcGxleGl0eUJhZGdlLnRleHRDb250ZW50ID0gJ0JhbGFuY2VkIEN1cnZlJztcbiAgICAgIHRoaXMuZWxDb21wbGV4aXR5QmFkZ2UuY2xhc3NMaXN0LmFkZCgnYmFsYW5jZWQnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5lbENvbXBsZXhpdHlCYWRnZS50ZXh0Q29udGVudCA9ICdPdmVyZml0IChOb2lzZSEpJztcbiAgICAgIHRoaXMuZWxDb21wbGV4aXR5QmFkZ2UuY2xhc3NMaXN0LmFkZCgnb3ZlcmZpdCcpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTWV0cmljc1VJKCk6IHZvaWQge1xuICAgIGNvbnN0IG0gPSBjb21wdXRlTWV0cmljcyh0aGlzLnRlc3RPYmplY3RzKTtcbiAgICB0aGlzLmVsQ21UcC50ZXh0Q29udGVudCA9IFN0cmluZyhtLnRwKTtcbiAgICB0aGlzLmVsQ21Gbi50ZXh0Q29udGVudCA9IFN0cmluZyhtLmZuKTtcbiAgICB0aGlzLmVsQ21GcC50ZXh0Q29udGVudCA9IFN0cmluZyhtLmZwKTtcbiAgICB0aGlzLmVsQ21Ubi50ZXh0Q29udGVudCA9IFN0cmluZyhtLnRuKTtcblxuICAgIHRoaXMuc2V0R2F1Z2UodGhpcy5lbFZhbFByZWMsIHRoaXMuZWxCYXJQcmVjLCBtLnByZWNpc2lvbik7XG4gICAgdGhpcy5zZXRHYXVnZSh0aGlzLmVsVmFsUmVjLCB0aGlzLmVsQmFyUmVjLCBtLnJlY2FsbCk7XG4gICAgdGhpcy5zZXRHYXVnZSh0aGlzLmVsVmFsRjEsIHRoaXMuZWxCYXJGMSwgbS5mMSk7XG4gICAgdGhpcy5lbFZhbFRlc3RBY2MudGV4dENvbnRlbnQgPSBtLmFjY3VyYWN5ICE9PSBudWxsID8gYCR7TWF0aC5yb3VuZChtLmFjY3VyYWN5ICogMTAwKX0lYCA6ICctLSUnO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRHYXVnZSh2YWxFbDogSFRNTEVsZW1lbnQsIGJhckVsOiBIVE1MRWxlbWVudCwgdmFsdWU6IG51bWJlciB8IG51bGwpOiB2b2lkIHtcbiAgICBpZiAodmFsdWUgPT09IG51bGwpIHtcbiAgICAgIHZhbEVsLnRleHRDb250ZW50ID0gJy0tJSc7XG4gICAgICBiYXJFbC5zdHlsZS53aWR0aCA9ICcwJSc7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHBjdCA9IE1hdGgucm91bmQodmFsdWUgKiAxMDApO1xuICAgIHZhbEVsLnRleHRDb250ZW50ID0gYCR7cGN0fSVgO1xuICAgIGJhckVsLnN0eWxlLndpZHRoID0gYCR7cGN0fSVgO1xuICAgIGJhckVsLnN0eWxlLmJhY2tncm91bmRDb2xvciA9IHBjdCA+PSA4MCA/ICcjMTBCOTgxJyA6IHBjdCA+PSA2MCA/ICcjRjU5RTBCJyA6ICcjRjQzRjVFJztcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlSFVEKCk6IHZvaWQge1xuICAgIHRoaXMuZWxIdWRTdGlwZW5kLnRleHRDb250ZW50ID0gYCQke3RoaXMuc3RpcGVuZH1gO1xuICAgIHRoaXMuZWxIdWRTY29yZS50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLnNjb3JlKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTWlzc2lvbkJhbm5lcigpOiB2b2lkIHtcbiAgICBjb25zdCBhY3RpdmUgPSB0aGlzLnBvaW50cy5maWx0ZXIoKHApID0+IHAuYWN0aXZlKTtcbiAgICBjb25zdCByYWlueSA9IGFjdGl2ZS5maWx0ZXIoKHApID0+IHAud2VhdGhlciA9PT0gJ3JhaW55JykubGVuZ3RoO1xuICAgIGNvbnN0IG0gPSBjb21wdXRlTWV0cmljcyh0aGlzLnRlc3RPYmplY3RzKTtcblxuICAgIGxldCBtc2cgPSAnJztcbiAgICBpZiAodGhpcy5ydW5zQ29tcGxldGVkID09PSAwICYmICF0aGlzLnJ1bkFjdGl2ZSkge1xuICAgICAgbXNnID0gJ0NsaWNrIFx1MjVCNiBSVU4gVEVTVCBTVFJFRVQgd2l0aCB0aGUgYmlhc2VkIFN1bm55LW9ubHkgZGF0YXNldCB0byBvYnNlcnZlIGhvdyBGYWlyQm90IGZhaWxzIGluIHJhaW4uJztcbiAgICB9IGVsc2UgaWYgKHJhaW55IDwgNSkge1xuICAgICAgbXNnID0gJ1JhaW55IGZhaWx1cmVzIGRldGVjdGVkISBDbGljayBcIkJhbGFuY2UgUmFpbnlcIiAob3IgdG9nZ2xlIHJhaW55IHBvaW50cyBvbiB0aGUgcGxvdCkgYW5kIHNldCBDb21wbGV4aXR5IHRvIDNcdTIwMTM1Lic7XG4gICAgfSBlbHNlIGlmICh0aGlzLmNvbXBsZXhpdHkgPj0gNykge1xuICAgICAgbXNnID0gJ0hpZ2ggQ29tcGxleGl0eSBpcyBtZW1vcml6aW5nIHNlbnNvciBub2lzZSAoT3ZlcmZpdHRpbmcpISBMb3dlciBDb21wbGV4aXR5IHRvIDNcdTIwMTM1IGFuZCByZS10ZXN0Lic7XG4gICAgfSBlbHNlIGlmICgobS5mMSA/PyAwKSA+PSAwLjggJiYgdGhpcy5ydW5zQ29tcGxldGVkID4gMCkge1xuICAgICAgbXNnID0gJ1N0cm9uZyBQcmVjaXNpb24gJiBSZWNhbGwgYWNoaWV2ZWQhIE9wZW4gUElUQ0ggQk9BUkQgdG8gZWFybiBSZXNlYXJjaCBTdGlwZW5kcyBhbmQgdW5sb2NrIGhhcmRlciBzdHJlZXRzLic7XG4gICAgfSBlbHNlIHtcbiAgICAgIG1zZyA9ICdSZS1ydW4gXHUyNUI2IFJVTiBURVNUIFNUUkVFVCB0byB2YWxpZGF0ZSB5b3VyIHVwZGF0ZWQgZGVjaXNpb24gYm91bmRhcnkgb24gdW5zZWVuIHJhaW55IGhhemFyZHMhJztcbiAgICB9XG4gICAgdGhpcy5lbE1pc3Npb25UZXh0LmlubmVySFRNTCA9IGA8c3BhbiBjbGFzcz1cIm1pc3Npb24tdGFnXCI+TUlTU0lPTjwvc3Bhbj4gJHttc2d9YDtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyU2NlbmFyaW9UYWJzKCk6IHZvaWQge1xuICAgIHRoaXMuZWxTY2VuYXJpb1RhYnMuaW5uZXJIVE1MID0gJyc7XG4gICAgZm9yIChjb25zdCBzYyBvZiBTQ0VOQVJJT1MpIHtcbiAgICAgIGNvbnN0IHVubG9ja2VkID0gdGhpcy51bmxvY2tlZFNjZW5hcmlvcy5oYXMoc2MuaWQpO1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG4uY2xhc3NOYW1lID0gYHNjZW5hcmlvLWJ0biAke3NjLmlkID09PSB0aGlzLnNjZW5hcmlvSWQgPyAnYWN0aXZlJyA6ICcnfSAke3VubG9ja2VkID8gJycgOiAnbG9ja2VkJ31gO1xuICAgICAgYnRuLnRleHRDb250ZW50ID0gdW5sb2NrZWQgPyBzYy5zaG9ydE5hbWUgOiBgXHVEODNEXHVERDEyICR7c2Muc2hvcnROYW1lfWA7XG4gICAgICBidG4udGl0bGUgPSB1bmxvY2tlZCA/IHNjLmRlc2NyaXB0aW9uIDogYFVubG9jayBmb3IgJCR7c2MuY29zdH0gaW4gUGl0Y2ggQm9hcmRgO1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICBpZiAodW5sb2NrZWQpIHtcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NsaWNrJyk7XG4gICAgICAgICAgdGhpcy5sb2FkU2NlbmFyaW8oc2MuaWQsIGZhbHNlKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aGlzLm9wZW5QaXRjaE1vZGFsKCk7XG4gICAgICAgIH1cbiAgICAgIH0pO1xuICAgICAgdGhpcy5lbFNjZW5hcmlvVGFicy5hcHBlbmRDaGlsZChidG4pO1xuICAgIH1cbiAgfVxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09IEFDQURFTUlDIFJFVklFVyBCT0FSRCBNT0RBTCA9PT09PT09PT09PT09PT09PT09PVxuICBwcml2YXRlIG9wZW5QaXRjaE1vZGFsKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheSgnY2xpY2snKTtcbiAgICB0aGlzLmVsQnRuUGl0Y2guY2xhc3NMaXN0LnJlbW92ZSgncHVsc2UnKTtcbiAgICB0aGlzLmVsUGl0Y2hGZWVkYmFjay5jbGFzc05hbWUgPSAncGl0Y2gtZmVlZGJhY2snO1xuICAgIHRoaXMuZWxQaXRjaEZlZWRiYWNrLnRleHRDb250ZW50ID0gJyc7XG5cbiAgICBjb25zdCBhY3RpdmUgPSB0aGlzLnBvaW50cy5maWx0ZXIoKHApID0+IHAuYWN0aXZlKTtcbiAgICBjb25zdCByYWlueSA9IGFjdGl2ZS5maWx0ZXIoKHApID0+IHAud2VhdGhlciA9PT0gJ3JhaW55JykubGVuZ3RoO1xuICAgIGNvbnN0IG0gPSBjb21wdXRlTWV0cmljcyh0aGlzLnRlc3RPYmplY3RzKTtcbiAgICBjb25zdCBmMVBjdCA9IG0uZjEgIT09IG51bGwgPyBNYXRoLnJvdW5kKG0uZjEgKiAxMDApIDogbnVsbDtcblxuICAgIC8vIERldGVybWluZSB0cnVlIGRpYWdub3NpcyBvZiBsYXRlc3Qgc3RhdGVcbiAgICBsZXQgdHJ1ZURpYWdub3NpczogJ2JpYXMnIHwgJ292ZXJmaXQnIHwgJ3VuZGVyZml0JyB8ICdvcHRpbWFsJyA9ICdiaWFzJztcbiAgICBpZiAocmFpbnkgPCA1KSB7XG4gICAgICB0cnVlRGlhZ25vc2lzID0gJ2JpYXMnO1xuICAgIH0gZWxzZSBpZiAodGhpcy5jb21wbGV4aXR5ID49IDcpIHtcbiAgICAgIHRydWVEaWFnbm9zaXMgPSAnb3ZlcmZpdCc7XG4gICAgfSBlbHNlIGlmICh0aGlzLmNvbXBsZXhpdHkgPD0gMSkge1xuICAgICAgdHJ1ZURpYWdub3NpcyA9ICd1bmRlcmZpdCc7XG4gICAgfSBlbHNlIGlmIChmMVBjdCAhPT0gbnVsbCAmJiBmMVBjdCA+PSA3NSkge1xuICAgICAgdHJ1ZURpYWdub3NpcyA9ICdvcHRpbWFsJztcbiAgICB9IGVsc2Uge1xuICAgICAgdHJ1ZURpYWdub3NpcyA9ICdiaWFzJztcbiAgICB9XG5cbiAgICB0aGlzLmVsUGl0Y2hTdW1tYXJ5LnRleHRDb250ZW50ID1cbiAgICAgIHRoaXMucnVuc0NvbXBsZXRlZCA9PT0gMFxuICAgICAgICA/ICdSdW4gYXQgbGVhc3Qgb25lIFRlc3QgU3RyZWV0IGZpcnN0IHNvIHlvdSBoYXZlIENvbmZ1c2lvbiBNYXRyaXggZXZpZGVuY2UgZm9yIHRoZSBBY2FkZW1pYyBSZXZpZXcgQm9hcmQhJ1xuICAgICAgICA6IGBMYXRlc3QgVGVzdCBFdmlkZW5jZSBcdTIwMTQgVFA6ICR7bS50cH0sIEZOOiAke20uZm59LCBGUDogJHttLmZwfSwgVE46ICR7bS50bn0gfCBGMTogJHtmMVBjdCA/PyAwfSUgfCBBY3RpdmUgUmFpbnkgU2FtcGxlczogJHtyYWlueX0gfCBDb21wbGV4aXR5OiAke3RoaXMuY29tcGxleGl0eX0uYDtcblxuICAgIGNvbnN0IG9wdGlvbnM6IFBpdGNoT3B0aW9uW10gPSBbXG4gICAgICB7XG4gICAgICAgIGlkOiAncC1iaWFzJyxcbiAgICAgICAgdGl0bGU6ICdBdWRpdCBTdW5ueS1Pbmx5IERhdGFzZXQgQmlhcyAoRml4IEZhbHNlIE5lZ2F0aXZlcyknLFxuICAgICAgICBib2R5OiAnUmVxdWVzdCBmdW5kaW5nIHRvIGNvbGxlY3QgJiBiYWxhbmNlIFJhaW55IHNpZGV3YWxrIHBob3RvcyBzbyBGYWlyQm90IGRldGVjdHMgbG93LWNvbnRyYXN0IHdldCBoYXphcmRzLicsXG4gICAgICAgIHRhcmdldERpYWdub3NpczogJ2JpYXMnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdwLW92ZXJmaXQnLFxuICAgICAgICB0aXRsZTogJ1JlZHVjZSBNb2RlbCBDb21wbGV4aXR5IHRvIFByZXZlbnQgT3ZlcmZpdHRpbmcnLFxuICAgICAgICBib2R5OiAnRGVtb25zdHJhdGUgaGlnaCBUcmFpbiBBY2MgdnMuIGxvdyBUZXN0IEFjYyBjYXVzZWQgYnkgbWVtb3JpemluZyBzZW5zb3Igbm9pc2U7IHByb3Bvc2Ugc21vb3RoZXIgcmVndWxhcml6YXRpb24uJyxcbiAgICAgICAgdGFyZ2V0RGlhZ25vc2lzOiAnb3ZlcmZpdCcsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ3Atb3B0aW1hbCcsXG4gICAgICAgIHRpdGxlOiAnQ2VydGlmeSBCYWxhbmNlZCBHZW5lcmFsaXphYmxlIE1vZGVsIChIaWdoIEYxKScsXG4gICAgICAgIGJvZHk6ICdQcmVzZW50IGhpZ2ggUHJlY2lzaW9uICYgUmVjYWxsIGFjcm9zcyB1bnNlZW4gU3VubnkgJiBSYWlueSBzdHJlZXRzIGZvciBhIGZ1bGwgZGVwbG95bWVudCBSZXNlYXJjaCBTdGlwZW5kIScsXG4gICAgICAgIHRhcmdldERpYWdub3NpczogJ29wdGltYWwnLFxuICAgICAgfSxcbiAgICBdO1xuXG4gICAgdGhpcy5lbFBpdGNoT3B0aW9ucy5pbm5lckhUTUwgPSAnJztcbiAgICBmb3IgKGNvbnN0IG9wdCBvZiBvcHRpb25zKSB7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSAncGl0Y2gtb3B0JztcbiAgICAgIGJ0bi5pbm5lckhUTUwgPSBgPHN0cm9uZz4ke29wdC50aXRsZX08L3N0cm9uZz4ke29wdC5ib2R5fWA7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnN1Ym1pdFBpdGNoKG9wdCwgdHJ1ZURpYWdub3NpcykpO1xuICAgICAgdGhpcy5lbFBpdGNoT3B0aW9ucy5hcHBlbmRDaGlsZChidG4pO1xuICAgIH1cblxuICAgIHRoaXMucmVuZGVyVXBncmFkZXMoKTtcbiAgICB0aGlzLmVsUGl0Y2hNb2RhbC5jbGFzc0xpc3QuYWRkKCdvcGVuJyk7XG4gIH1cblxuICBwcml2YXRlIHN1Ym1pdFBpdGNoKFxuICAgIG9wdDogUGl0Y2hPcHRpb24sXG4gICAgdHJ1ZURpYWdub3NpczogJ2JpYXMnIHwgJ292ZXJmaXQnIHwgJ3VuZGVyZml0JyB8ICdvcHRpbWFsJ1xuICApOiB2b2lkIHtcbiAgICBpZiAodGhpcy5ydW5zQ29tcGxldGVkID09PSAwKSB7XG4gICAgICB0aGlzLmVsUGl0Y2hGZWVkYmFjay5jbGFzc05hbWUgPSAncGl0Y2gtZmVlZGJhY2sgc2hvdyByZXZpc2UnO1xuICAgICAgdGhpcy5lbFBpdGNoRmVlZGJhY2sudGV4dENvbnRlbnQgPVxuICAgICAgICAnQm9hcmQgUmV2aWV3ZXJzOiBcIlBsZWFzZSBydW4gYXQgbGVhc3Qgb25lIFRlc3QgU3RyZWV0IGZpcnN0IHRvIGdhdGhlciBDb25mdXNpb24gTWF0cml4IGV2aWRlbmNlIVwiJztcbiAgICAgIHRoaXMuYXVkaW8ucGxheSgnYWxlcnQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5waXRjaGVkRm9yUnVuID09PSB0aGlzLnJ1bkluZGV4KSB7XG4gICAgICB0aGlzLmVsUGl0Y2hGZWVkYmFjay5jbGFzc05hbWUgPSAncGl0Y2gtZmVlZGJhY2sgc2hvdyByZXZpc2UnO1xuICAgICAgdGhpcy5lbFBpdGNoRmVlZGJhY2sudGV4dENvbnRlbnQgPVxuICAgICAgICAnQm9hcmQgUmV2aWV3ZXJzOiBcIlN0aXBlbmQgYWxyZWFkeSBhd2FyZGVkIGZvciB0aGlzIHRlc3QgcnVuISBBZGp1c3QgeW91ciBtb2RlbCBhbmQgcnVuIGEgbmV3IFRlc3QgU3RyZWV0IHRvIHBpdGNoIGFnYWluLlwiJztcbiAgICAgIHRoaXMuYXVkaW8ucGxheSgndGljaycpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IG1hdGNoZXMgPVxuICAgICAgb3B0LnRhcmdldERpYWdub3NpcyA9PT0gdHJ1ZURpYWdub3NpcyB8fFxuICAgICAgKHRydWVEaWFnbm9zaXMgPT09ICd1bmRlcmZpdCcgJiYgb3B0LnRhcmdldERpYWdub3NpcyA9PT0gJ2JpYXMnKTtcblxuICAgIGlmIChtYXRjaGVzKSB7XG4gICAgICBjb25zdCByZXdhcmQgPSBvcHQudGFyZ2V0RGlhZ25vc2lzID09PSAnb3B0aW1hbCcgPyAzNTAgOiAyMDA7XG4gICAgICB0aGlzLnN0aXBlbmQgKz0gcmV3YXJkO1xuICAgICAgdGhpcy5zY29yZSArPSByZXdhcmQ7XG4gICAgICB0aGlzLnBpdGNoZWRGb3JSdW4gPSB0aGlzLnJ1bkluZGV4O1xuICAgICAgdGhpcy5hdWRpby5wbGF5KCdmYW5mYXJlJyk7XG4gICAgICB0aGlzLmVsUGl0Y2hGZWVkYmFjay5jbGFzc05hbWUgPSAncGl0Y2gtZmVlZGJhY2sgc2hvdyBhcHByb3ZlZCc7XG4gICAgICB0aGlzLmVsUGl0Y2hGZWVkYmFjay50ZXh0Q29udGVudCA9IGBTVElQRU5EIEFQUFJPVkVEICgrJCR7cmV3YXJkfSkhIFJldmlld2VycyBwcmFpc2VkIHlvdXIgZXZpZGVuY2UtYmFzZWQgZGlhZ25vc2lzLiBVc2UgeW91ciBzdGlwZW5kIGJlbG93IHRvIHVubG9jayBoYXJkZXIgc2NlbmFyaW9zIG9yIGxhYiB0b29scyFgO1xuICAgICAgdGhpcy51cGRhdGVIVUQoKTtcbiAgICAgIHRoaXMucmVuZGVyVXBncmFkZXMoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5hdWRpby5wbGF5KCdhbGVydCcpO1xuICAgICAgdGhpcy5lbFBpdGNoRmVlZGJhY2suY2xhc3NOYW1lID0gJ3BpdGNoLWZlZWRiYWNrIHNob3cgcmV2aXNlJztcbiAgICAgIGNvbnN0IGhpbnQgPVxuICAgICAgICB0cnVlRGlhZ25vc2lzID09PSAnYmlhcydcbiAgICAgICAgICA/ICdZb3VyIGRhdGFzZXQgc3RpbGwgaGFzIHRvbyBmZXcgUmFpbnkgc2FtcGxlcyBcdTIwMTQgcGl0Y2ggRGF0YXNldCBCaWFzIHJlbWVkaWF0aW9uISdcbiAgICAgICAgICA6IHRydWVEaWFnbm9zaXMgPT09ICdvdmVyZml0J1xuICAgICAgICAgICAgPyAnWW91ciBDb21wbGV4aXR5IGlzIGhpZ2ggKDdcdTIwMTMxMCkgYW5kIG1lbW9yaXppbmcgbm9pc2UgXHUyMDE0IHBpdGNoIFJlZHVjaW5nIE92ZXJmaXR0aW5nISdcbiAgICAgICAgICAgIDogJ1lvdXIgbW9kZWwgYWxyZWFkeSBhY2hpZXZlZCBzdHJvbmcgYmFsYW5jZWQgRjEgXHUyMDE0IHBpdGNoIENlcnRpZnlpbmcgeW91ciBCYWxhbmNlZCBNb2RlbCBmb3IgdGhlIHRvcCBzdGlwZW5kISc7XG4gICAgICB0aGlzLmVsUGl0Y2hGZWVkYmFjay50ZXh0Q29udGVudCA9IGBCb2FyZCBSZXZpZXdlcnMgcmVxdWVzdGVkIHJldmlzaW9uOiAke2hpbnR9YDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclVwZ3JhZGVzKCk6IHZvaWQge1xuICAgIHRoaXMuZWxVcGdyYWRlR3JpZC5pbm5lckhUTUwgPSAnJztcblxuICAgIC8vIFNjZW5hcmlvIHVubG9ja3NcbiAgICBmb3IgKGNvbnN0IHNjIG9mIFNDRU5BUklPUykge1xuICAgICAgaWYgKHNjLmNvc3QgPT09IDApIGNvbnRpbnVlO1xuICAgICAgY29uc3Qgb3duZWQgPSB0aGlzLnVubG9ja2VkU2NlbmFyaW9zLmhhcyhzYy5pZCk7XG4gICAgICBjb25zdCBjYXJkID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBjYXJkLmNsYXNzTmFtZSA9ICd1cGdyYWRlLWNhcmQnO1xuICAgICAgY2FyZC5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxkaXY+XG4gICAgICAgICAgPGg0PiR7c2MubmFtZX08L2g0PlxuICAgICAgICAgIDxwPiR7c2MuZGVzY3JpcHRpb259PC9wPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1zbSAke293bmVkID8gJ2FjY2VudC1lbWVyYWxkJyA6ICdhY2NlbnQtY3lhbid9XCI+XG4gICAgICAgICAgJHtvd25lZCA/ICdcdTI3MTMgVU5MT0NLRUQgXHUyMDE0IFNFTEVDVCcgOiBgVU5MT0NLICgkJHtzYy5jb3N0fSlgfVxuICAgICAgICA8L2J1dHRvbj5cbiAgICAgIGA7XG4gICAgICBjYXJkLnF1ZXJ5U2VsZWN0b3IoJ2J1dHRvbicpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgaWYgKG93bmVkKSB7XG4gICAgICAgICAgdGhpcy5sb2FkU2NlbmFyaW8oc2MuaWQsIGZhbHNlKTtcbiAgICAgICAgICB0aGlzLmVsUGl0Y2hNb2RhbC5jbGFzc0xpc3QucmVtb3ZlKCdvcGVuJyk7XG4gICAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdjbGljaycpO1xuICAgICAgICB9IGVsc2UgaWYgKHRoaXMuc3RpcGVuZCA+PSBzYy5jb3N0KSB7XG4gICAgICAgICAgdGhpcy5zdGlwZW5kIC09IHNjLmNvc3Q7XG4gICAgICAgICAgdGhpcy51bmxvY2tlZFNjZW5hcmlvcy5hZGQoc2MuaWQpO1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheSgnZmFuZmFyZScpO1xuICAgICAgICAgIHRoaXMucmVuZGVyU2NlbmFyaW9UYWJzKCk7XG4gICAgICAgICAgdGhpcy51cGRhdGVIVUQoKTtcbiAgICAgICAgICB0aGlzLnJlbmRlclVwZ3JhZGVzKCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdhbGVydCcpO1xuICAgICAgICB9XG4gICAgICB9KTtcbiAgICAgIHRoaXMuZWxVcGdyYWRlR3JpZC5hcHBlbmRDaGlsZChjYXJkKTtcbiAgICB9XG5cbiAgICAvLyBMYWIgVXBncmFkZSAxOiBFeHRyYSBTYW1wbGUgU2xvdHNcbiAgICBjb25zdCBzbG90Q2FyZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHNsb3RDYXJkLmNsYXNzTmFtZSA9ICd1cGdyYWRlLWNhcmQnO1xuICAgIHNsb3RDYXJkLmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXY+XG4gICAgICAgIDxoND4rNiBDdXN0b20gU2FtcGxlIFNsb3RzPC9oND5cbiAgICAgICAgPHA+Q3VycmVudCBjYXA6ICR7dGhpcy5tYXhDdXN0b21TYW1wbGVzfSBjdXN0b20gc2FtcGxlcy4gQWRkIG1vcmUgZWRnZSBjYXNlcyB0byB0aGUgc2NhdHRlciBwbG90LjwvcD5cbiAgICAgIDwvZGl2PlxuICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1zbSBhY2NlbnQtY3lhblwiPkJVWSAoJDIwMCk8L2J1dHRvbj5cbiAgICBgO1xuICAgIHNsb3RDYXJkLnF1ZXJ5U2VsZWN0b3IoJ2J1dHRvbicpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLnN0aXBlbmQgPj0gMjAwKSB7XG4gICAgICAgIHRoaXMuc3RpcGVuZCAtPSAyMDA7XG4gICAgICAgIHRoaXMubWF4Q3VzdG9tU2FtcGxlcyArPSA2O1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2ZhbmZhcmUnKTtcbiAgICAgICAgdGhpcy51cGRhdGVIVUQoKTtcbiAgICAgICAgdGhpcy5yZW5kZXJVcGdyYWRlcygpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdhbGVydCcpO1xuICAgICAgfVxuICAgIH0pO1xuICAgIHRoaXMuZWxVcGdyYWRlR3JpZC5hcHBlbmRDaGlsZChzbG90Q2FyZCk7XG5cbiAgICAvLyBMYWIgVXBncmFkZSAyOiBOb2lzZSBPdXRsaWVyIEhpZ2hsaWdodGVyXG4gICAgY29uc3Qgbm9pc2VDYXJkID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgbm9pc2VDYXJkLmNsYXNzTmFtZSA9ICd1cGdyYWRlLWNhcmQnO1xuICAgIG5vaXNlQ2FyZC5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2PlxuICAgICAgICA8aDQ+U2Vuc29yIE5vaXNlIEluc3BlY3RvcjwvaDQ+XG4gICAgICAgIDxwPkhpZ2hsaWdodHMgbWlzbGFiZWxlZCBjYW1lcmEtZ2xpdGNoIG91dGxpZXJzIHdpdGggZGFzaGVkIGFtYmVyIHJpbmdzIHNvIHlvdSBjYW4gdG9nZ2xlIHRoZW0gb2ZmLjwvcD5cbiAgICAgIDwvZGl2PlxuICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1zbSAke3RoaXMubm9pc2VDYWxpYnJhdGlvblVubG9ja2VkID8gJ2FjY2VudC1lbWVyYWxkJyA6ICdhY2NlbnQtY3lhbid9XCI+XG4gICAgICAgICR7dGhpcy5ub2lzZUNhbGlicmF0aW9uVW5sb2NrZWQgPyAnXHUyNzEzIEFDVElWRScgOiAnQlVZICgkMzAwKSd9XG4gICAgICA8L2J1dHRvbj5cbiAgICBgO1xuICAgIG5vaXNlQ2FyZC5xdWVyeVNlbGVjdG9yKCdidXR0b24nKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5ub2lzZUNhbGlicmF0aW9uVW5sb2NrZWQpIHJldHVybjtcbiAgICAgIGlmICh0aGlzLnN0aXBlbmQgPj0gMzAwKSB7XG4gICAgICAgIHRoaXMuc3RpcGVuZCAtPSAzMDA7XG4gICAgICAgIHRoaXMubm9pc2VDYWxpYnJhdGlvblVubG9ja2VkID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdmYW5mYXJlJyk7XG4gICAgICAgIHRoaXMudXBkYXRlSFVEKCk7XG4gICAgICAgIHRoaXMucmVuZGVyVXBncmFkZXMoKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheSgnYWxlcnQnKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgICB0aGlzLmVsVXBncmFkZUdyaWQuYXBwZW5kQ2hpbGQobm9pc2VDYXJkKTtcbiAgfVxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09IFVJIEJJTkRJTkdTICYgR0FNRSBMT09QID09PT09PT09PT09PT09PT09PT09XG4gIHByaXZhdGUgYmluZFVJKCk6IHZvaWQge1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhcnQnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIHRoaXMuZWxUaXRsZS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhcHAnKSEuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuLWFwcCcpO1xuICAgICAgdGhpcy5hdWRpby5pbml0QW5kVW5sb2NrKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NsaWNrJyk7XG4gICAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4gdGhpcy5oYW5kbGVSZXNpemUoKSk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWJhbGFuY2UnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmJhbGFuY2VSYWlueURhdGEoKSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXNldC1iaWFzJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5yZXNldEJpYXNlZERhdGEoKSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tb2RlLXRvZ2dsZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc2V0TW9kZSgndG9nZ2xlJykpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbW9kZS1zYWZlJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zZXRNb2RlKCdhZGQtc2FmZScpKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW1vZGUtaGF6YXJkJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zZXRNb2RlKCdhZGQtaGF6YXJkJykpO1xuXG4gICAgdGhpcy5lbENvbXBsZXhpdHlTbGlkZXIuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICB0aGlzLmNvbXBsZXhpdHkgPSBOdW1iZXIodGhpcy5lbENvbXBsZXhpdHlTbGlkZXIudmFsdWUpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5KCd0aWNrJyk7XG4gICAgICB0aGlzLnJldHJhaW5Nb2RlbCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbEJ0blJ1bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc3RhcnRUZXN0UnVuKCkpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RvcC10ZXN0JykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5KCdjbGljaycpO1xuICAgICAgdGhpcy5yZXNldFRlc3RSdW4oKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW92ZXJyaWRlJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5leGVjdXRlTWFudWFsT3ZlcnJpZGUoKSk7XG5cbiAgICAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Noay1hdXRvLW92ZXJyaWRlJykgYXMgSFRNTElucHV0RWxlbWVudCkuYWRkRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgKGUpID0+IHtcbiAgICAgIHRoaXMuYXV0b092ZXJyaWRlID0gKGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQpLmNoZWNrZWQ7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ3RpY2snKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxCdG5QaXRjaC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMub3BlblBpdGNoTW9kYWwoKSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1jbG9zZS1waXRjaCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuZWxQaXRjaE1vZGFsLmNsYXNzTGlzdC5yZW1vdmUoJ29wZW4nKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheSgnY2xpY2snKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZ3VpZGUnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmVsR3VpZGVNb2RhbC5jbGFzc0xpc3QuYWRkKCdvcGVuJyk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NsaWNrJyk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1jbG9zZS1ndWlkZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuZWxHdWlkZU1vZGFsLmNsYXNzTGlzdC5yZW1vdmUoJ29wZW4nKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheSgnY2xpY2snKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxCdG5NdXRlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgbXV0ZWQgPSB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMuZWxCdG5NdXRlLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnXHVEODNEXHVERDA3JyA6ICdcdUQ4M0RcdUREMEEnO1xuICAgIH0pO1xuXG4gICAgLy8gS2V5Ym9hcmQgc2hvcnRjdXRzXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKGUuY29kZSA9PT0gJ1NwYWNlJyB8fCBlLmNvZGUgPT09ICdFbnRlcicpIHtcbiAgICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQpLmNsaWNrKCk7XG4gICAgICAgIH0gZWxzZSBpZiAodGhpcy5zYWZldHlTdG9wQWN0aXZlKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIHRoaXMuZXhlY3V0ZU1hbnVhbE92ZXJyaWRlKCk7XG4gICAgICAgIH0gZWxzZSBpZiAoIXRoaXMucnVuQWN0aXZlICYmICF0aGlzLmVsUGl0Y2hNb2RhbC5jbGFzc0xpc3QuY29udGFpbnMoJ29wZW4nKSAmJiAhdGhpcy5lbEd1aWRlTW9kYWwuY2xhc3NMaXN0LmNvbnRhaW5zKCdvcGVuJykpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy5zdGFydFRlc3RSdW4oKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ20nIHx8IGUua2V5ID09PSAnTScpIHtcbiAgICAgICAgY29uc3QgbXV0ZWQgPSB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgICAgdGhpcy5lbEJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdcdUQ4M0RcdUREMDcnIDogJ1x1RDgzRFx1REQwQSc7XG4gICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnRXNjYXBlJykge1xuICAgICAgICB0aGlzLmVsUGl0Y2hNb2RhbC5jbGFzc0xpc3QucmVtb3ZlKCdvcGVuJyk7XG4gICAgICAgIHRoaXMuZWxHdWlkZU1vZGFsLmNsYXNzTGlzdC5yZW1vdmUoJ29wZW4nKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyRnJhbWUoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNjZW5hcmlvID0gdGhpcy5nZXRDdXJyZW50U2NlbmFyaW8oKTtcbiAgICBjb25zdCBhY3RpdmVUYXJnZXQgPSB0aGlzLmN1cnJlbnRTdG9wT2JqID8/ICh0aGlzLnJ1bkFjdGl2ZSA/IHRoaXMubGFzdFNjYW5uZWRPYmogOiBudWxsKTtcblxuICAgIHRoaXMuc2NhdHRlci5yZW5kZXIoXG4gICAgICBkdCxcbiAgICAgIHRoaXMubW9kZWwsXG4gICAgICB0aGlzLnBvaW50cyxcbiAgICAgIHRoaXMubW9kZSxcbiAgICAgIGFjdGl2ZVRhcmdldCxcbiAgICAgIHRoaXMubm9pc2VDYWxpYnJhdGlvblVubG9ja2VkXG4gICAgKTtcbiAgICB0aGlzLnRyYWNrLnJlbmRlcihcbiAgICAgIGR0LFxuICAgICAgdGhpcy5yb2JvdFgsXG4gICAgICB0aGlzLnJvYm90TGFuZVksXG4gICAgICB0aGlzLnRlc3RPYmplY3RzLFxuICAgICAgc2NlbmFyaW8sXG4gICAgICB0aGlzLnNhZmV0eVN0b3BBY3RpdmUsXG4gICAgICB0aGlzLnJ1bkFjdGl2ZVxuICAgICk7XG4gIH1cblxuICBwcml2YXRlIGxvb3Aobm93OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKDAuMDUsIE1hdGgubWF4KDAuMDAxLCAobm93IC0gdGhpcy5sYXN0RnJhbWVNcykgLyAxMDAwKSk7XG4gICAgdGhpcy5sYXN0RnJhbWVNcyA9IG5vdztcblxuICAgIHRoaXMuc3RlcFNpbXVsYXRpb24oZHQpO1xuICAgIHRoaXMucmVuZGVyRnJhbWUoZHQpO1xuXG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCh0KSA9PiB0aGlzLmxvb3AodCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRTdGF0ZVNuYXBzaG90KCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICBjb25zdCBhY3RpdmUgPSB0aGlzLnBvaW50cy5maWx0ZXIoKHApID0+IHAuYWN0aXZlKTtcbiAgICBjb25zdCBzdW5ueSA9IGFjdGl2ZS5maWx0ZXIoKHApID0+IHAud2VhdGhlciA9PT0gJ3N1bm55JykubGVuZ3RoO1xuICAgIGNvbnN0IHJhaW55ID0gYWN0aXZlLmZpbHRlcigocCkgPT4gcC53ZWF0aGVyID09PSAncmFpbnknKS5sZW5ndGg7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBzY29yZTogdGhpcy5zY29yZSxcbiAgICAgIGxpdmVzOiAzLFxuICAgICAgcGxheWVyOiB7IHg6IE1hdGgucm91bmQodGhpcy5yb2JvdFggKiAxMDAwKSAvIDEwMDAsIHk6IE1hdGgucm91bmQodGhpcy5yb2JvdExhbmVZICogMTAwKSAvIDEwMCB9LFxuICAgICAgc3RpcGVuZDogdGhpcy5zdGlwZW5kLFxuICAgICAgc2NlbmFyaW9JZDogdGhpcy5zY2VuYXJpb0lkLFxuICAgICAgY29tcGxleGl0eTogdGhpcy5jb21wbGV4aXR5LFxuICAgICAgYWN0aXZlU2FtcGxlczogYWN0aXZlLmxlbmd0aCxcbiAgICAgIHN1bm55U2FtcGxlczogc3VubnksXG4gICAgICByYWlueVNhbXBsZXM6IHJhaW55LFxuICAgICAgdHJhaW5BY2M6IE1hdGgucm91bmQodGhpcy50cmFpbkFjYyAqIDEwMCkgLyAxMDAsXG4gICAgICB0ZXN0TWV0cmljczogY29tcHV0ZU1ldHJpY3ModGhpcy50ZXN0T2JqZWN0cyksXG4gICAgICBydW5BY3RpdmU6IHRoaXMucnVuQWN0aXZlLFxuICAgICAgc2FmZXR5U3RvcEFjdGl2ZTogdGhpcy5zYWZldHlTdG9wQWN0aXZlLFxuICAgICAgcnVuc0NvbXBsZXRlZDogdGhpcy5ydW5zQ29tcGxldGVkLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHJlZ2lzdGVyV2luZG93SGFuZGxlKCk6IHZvaWQge1xuICAgIGNvbnN0IHNlbGYgPSB0aGlzO1xuICAgIHdpbmRvdy5nYW1lID0ge1xuICAgICAgZ2V0IHN0YXRlKCkge1xuICAgICAgICByZXR1cm4gc2VsZi5nZXRTdGF0ZVNuYXBzaG90KCk7XG4gICAgICB9LFxuICAgICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgICBjb25zdCBzdGVwID0gMSAvIDYwO1xuICAgICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGgucm91bmQoc2Vjb25kcyAvIHN0ZXApKTtcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgICAgc2VsZi5zdGVwU2ltdWxhdGlvbihzdGVwKTtcbiAgICAgICAgfVxuICAgICAgICBzZWxmLnJlbmRlckZyYW1lKHN0ZXApO1xuICAgICAgfSxcbiAgICAgIHBhdXNlKCkge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lKCkge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgfSxcbiAgICB9O1xuICB9XG59XG5cbndpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdET01Db250ZW50TG9hZGVkJywgKCkgPT4ge1xuICBuZXcgRmFpckJvdExhYkdhbWUoKTtcbn0pO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7QUE0REEsTUFBTSwwQkFBMEI7QUFHaEMsTUFBTSxtQkFBbUIsb0JBQUksUUFBMkI7QUFFeEQsV0FBUyxnQkFBOEM7QUFDckQsV0FBUSxXQUErQztBQUFBLEVBQ3pEO0FBRUEsV0FBUyxnQkFDUCxTQUNBLElBQ1k7QUFDWixRQUFJLGlCQUFpQixJQUFJLE9BQU8sR0FBRztBQUNqQyxhQUFPLFFBQVEsT0FBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxJQUMzRDtBQUNBLFdBQU8sSUFBSSxRQUFXLENBQUMsU0FBUyxXQUFXO0FBQ3pDLFVBQUksVUFBVTtBQUNkLFlBQU0sUUFBUSxXQUFXLE1BQU07QUFDN0IsWUFBSSxRQUFTO0FBQ2Isa0JBQVU7QUFDVix5QkFBaUIsSUFBSSxPQUFPO0FBQzVCLGdCQUFRO0FBQUEsVUFDTjtBQUFBLFFBQ0Y7QUFDQSxlQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLE1BQzVDLEdBQUcsdUJBQXVCO0FBRTFCLGNBQVEsUUFBUSxFQUNiLEtBQUssRUFBRSxFQUNQO0FBQUEsUUFDQyxDQUFDLFVBQVU7QUFDVCx1QkFBYSxLQUFLO0FBQ2xCLGNBQUksQ0FBQyxTQUFTO0FBQ1osc0JBQVU7QUFDVixvQkFBUSxLQUFLO0FBQUEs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
