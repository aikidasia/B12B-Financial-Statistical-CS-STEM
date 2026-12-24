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
    bgmLoaded = false;
    bgmStarted = false;
    lastDragTickMs = 0;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.6,
        muteStorageKey: "residual_detective_muted",
        defaultSfxMinGapMs: 35
      });
    }
    async init() {
      try {
        const res = await this.mgr.load({ bgm: "assets/audio/lab_bgm.mp3" });
        this.bgmLoaded = res.loaded.includes("bgm");
      } catch {
        this.bgmLoaded = false;
      }
    }
    unlockAndStartBgm() {
      this.mgr.unlock();
      if (this.bgmLoaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
      }
    }
    toggleMute() {
      this.mgr.unlock();
      const muted = this.mgr.toggleMute();
      if (!muted && this.bgmLoaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 400 });
      }
      return muted;
    }
    isMuted() {
      return this.mgr.isMuted();
    }
    playTone(freq, duration, type = "sine", gainPeak = 0.14, freqEnd, delay = 0) {
      if (this.mgr.isMuted()) return;
      const ctx = this.mgr.context;
      const dest = this.mgr.sfxGain;
      if (!ctx || !dest) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (freqEnd !== void 0) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(1e-4, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(1e-4, now + duration);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }
    playDragTick(fitPct) {
      const now = performance.now();
      if (now - this.lastDragTickMs < 55) return;
      this.lastDragTickMs = now;
      const t = Math.max(0, Math.min(1, fitPct / 100));
      const freq = 220 + t * 440;
      this.playTone(freq, 0.045, "triangle", 0.06, freq * 1.04);
    }
    playOptimalPulse() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        this.playTone(f, 0.34, "sine", 0.14, f * 1.01, idx * 0.055);
      });
      this.playTone(261.63, 0.45, "triangle", 0.11, 261.63, 0);
    }
    playClick() {
      this.playTone(620, 0.055, "sine", 0.09, 480);
    }
    playOutlierToggle(active) {
      if (active) {
        this.playTone(300, 0.12, "sawtooth", 0.08, 460);
      } else {
        this.playTone(480, 0.14, "triangle", 0.09, 260);
      }
    }
    playDroughtAlert() {
      this.playTone(880, 0.22, "sine", 0.12, 880, 0);
      this.playTone(660, 0.26, "sine", 0.11, 660, 0.14);
    }
    playCorrect() {
      this.playTone(587.33, 0.14, "sine", 0.14, 587.33, 0);
      this.playTone(880, 0.28, "sine", 0.16, 880, 0.09);
    }
    playIncorrect() {
      this.playTone(210, 0.18, "sawtooth", 0.11, 155, 0);
      this.playTone(155, 0.24, "sawtooth", 0.11, 125, 0.12);
    }
    playCaseComplete() {
      const chord = [440, 554.37, 659.25, 880];
      chord.forEach((f, i) => {
        this.playTone(f, 0.38, "triangle", 0.12, f, i * 0.07);
      });
    }
  };

  // src/cases.ts
  var CASES = [
    {
      id: "coral-bleaching",
      number: 1,
      title: "CORAL THERMAL STRESS",
      category: "CLIMATE",
      subtitle: "Pacific Reef Survey \xB7 Sea Surface Temp vs. Bleaching",
      xLabel: "Temp Anomaly",
      xUnit: "\xB0C",
      yLabel: "Bleaching",
      yUnit: "%",
      xRange: [0.2, 2.4],
      yRange: [0, 100],
      points: [
        { id: 1, x: 0.35, y: 12 },
        { id: 2, x: 0.52, y: 22 },
        { id: 3, x: 0.68, y: 19 },
        { id: 4, x: 0.85, y: 31 },
        { id: 5, x: 1.02, y: 38 },
        { id: 6, x: 1.18, y: 42 },
        { id: 7, x: 1.32, y: 51 },
        { id: 8, x: 1.5, y: 54 },
        { id: 9, x: 1.66, y: 65 },
        { id: 10, x: 1.84, y: 69 },
        { id: 11, x: 2.02, y: 78 },
        { id: 12, x: 2.22, y: 84 }
      ],
      initialLine: { yLeft: 55, yRight: 35 },
      residualPattern: "linear",
      residualExplanation: "Residuals scatter randomly above and below zero with no curve \u2014 a linear model fits well."
    },
    {
      id: "sprint-stride",
      number: 2,
      title: "SPRINT STRIDE MECHANICS",
      category: "SPORTS",
      subtitle: "Track Biomechanics \xB7 Stride Rate vs. Top Velocity",
      xLabel: "Stride Rate",
      xUnit: "Hz",
      yLabel: "Velocity",
      yUnit: "m/s",
      xRange: [3.4, 4.8],
      yRange: [6.8, 11.4],
      points: [
        { id: 1, x: 3.52, y: 7.45 },
        { id: 2, x: 3.64, y: 7.9 },
        { id: 3, x: 3.74, y: 7.82 },
        { id: 4, x: 3.86, y: 8.42 },
        { id: 5, x: 3.96, y: 8.55 },
        { id: 6, x: 4.05, y: 8.95 },
        { id: 7, x: 4.26, y: 9.35 },
        { id: 8, x: 4.36, y: 9.75 },
        { id: 9, x: 4.46, y: 9.85 },
        { id: 10, x: 4.58, y: 10.35 },
        { id: 11, x: 4.68, y: 10.62 }
      ],
      initialLine: { yLeft: 9.8, yRight: 8.1 },
      residualPattern: "linear",
      residualExplanation: "Balanced random residuals confirm a steady linear gain in sprint velocity per stride Hz.",
      dataDrought: {
        x: 4.15,
        trueY: 9.15,
        prompt: "SENSOR DROPOUT AT 4.15 Hz \u2014 Tap the graph to interpolate missing sprint velocity."
      }
    },
    {
      id: "arctic-sea-ice",
      number: 3,
      title: "ARCTIC SEA ICE DECLINE",
      category: "CLIMATE",
      subtitle: "Satellite Polar Log \xB7 Years Since 1980 vs. Ice Extent",
      xLabel: "Years Since 1980",
      xUnit: "yr",
      yLabel: "Ice Extent",
      yUnit: "M km\xB2",
      xRange: [0, 46],
      yRange: [2.5, 8.2],
      // Accelerating downward curve (arch-shaped residuals when fit with a line!)
      points: [
        { id: 1, x: 2, y: 7.35 },
        { id: 2, x: 6, y: 7.45 },
        { id: 3, x: 10, y: 7.3 },
        { id: 4, x: 14, y: 7.15 },
        { id: 5, x: 18, y: 6.85 },
        { id: 6, x: 22, y: 6.45 },
        { id: 7, x: 26, y: 5.95 },
        { id: 8, x: 30, y: 5.35 },
        { id: 9, x: 34, y: 4.75 },
        { id: 10, x: 38, y: 4.1 },
        { id: 11, x: 42, y: 3.35 }
      ],
      initialLine: { yLeft: 4.6, yRight: 6.4 },
      residualPattern: "nonlinear",
      residualExplanation: "Arch-shaped residuals (negative at ends, positive in middle) expose an accelerating nonlinear drop!",
      extrapolation: {
        queryX: 85,
        predictedLabel: "Year +85 (2065) \u2192 -0.9 M km\xB2",
        question: "A linear forecast at Year +85 (2065) predicts -0.9 M km\xB2 of ice. How reliable is this prediction?",
        isReckless: true,
        explanation: "Year +85 is far outside the [0, 46] domain and produces an impossible negative ice area \u2014 classic reckless extrapolation!"
      }
    },
    {
      id: "pitch-spin-lab",
      number: 4,
      title: "FASTBALL SPIN ANOMALY",
      category: "SPORTS",
      subtitle: "Pitch Tracking Radar \xB7 Velocity vs. Spin Rate",
      xLabel: "Pitch Speed",
      xUnit: "mph",
      yLabel: "Spin Rate",
      yUnit: "rpm",
      xRange: [85, 105],
      yRange: [1700, 2750],
      points: [
        { id: 1, x: 86.5, y: 2010 },
        { id: 2, x: 88, y: 2085 },
        { id: 3, x: 89.4, y: 2110 },
        { id: 4, x: 90.8, y: 2180 },
        { id: 5, x: 92.2, y: 2240 },
        { id: 6, x: 93.5, y: 2275 },
        { id: 7, x: 95, y: 2350 },
        { id: 8, x: 96.4, y: 2410 },
        { id: 9, x: 97.8, y: 2450 },
        { id: 10, x: 99.2, y: 2525 },
        {
          id: 11,
          x: 103.6,
          y: 1810,
          isOutlier: true,
          label: "HIGH-LEVERAGE OUTLIER"
        }
      ],
      initialLine: { yLeft: 2450, yRight: 2050 },
      residualPattern: "linear",
      residualExplanation: "Once the high-leverage knuckle-dropper outlier is quarantined, the remaining pitches follow a clean linear trend.",
      hasOutlierLab: true,
      outlierHint: "Drag or toggle the magenta high-leverage point to observe how it yanks r and slope m, then QUARANTINE it."
    },
    {
      id: "marathon-heat",
      number: 5,
      title: "MARATHON HEAT FATIGUE",
      category: "SPORTS",
      subtitle: "Endurance Physiology \xB7 Race Temp vs. Slowdown",
      xLabel: "Race Temp",
      xUnit: "\xB0C",
      yLabel: "Slowdown",
      yUnit: "min",
      xRange: [6, 34],
      yRange: [0, 30],
      // U-shaped residual curve (convex upward)
      points: [
        { id: 1, x: 8, y: 2.2 },
        { id: 2, x: 10.5, y: 1.8 },
        { id: 3, x: 13, y: 2.5 },
        { id: 4, x: 15.5, y: 3.6 },
        { id: 5, x: 18, y: 5.2 },
        { id: 6, x: 22.5, y: 9.8 },
        { id: 7, x: 25, y: 13.4 },
        { id: 8, x: 27.5, y: 17.6 },
        { id: 9, x: 30, y: 22.8 },
        { id: 10, x: 32, y: 27.2 }
      ],
      initialLine: { yLeft: 18, yRight: 8 },
      residualPattern: "nonlinear",
      residualExplanation: "Clear U-shaped residuals (positive at ends, negative in middle) reveal nonlinear heat-stress buildup.",
      dataDrought: {
        x: 20.5,
        trueY: 7.5,
        prompt: "TELEMETRY GAP AT 20.5\xB0C \u2014 Click the plot to estimate missing slowdown time."
      },
      extrapolation: {
        queryX: 52,
        predictedLabel: "52\xB0C Forecast \u2192 +44 min",
        question: "Using the linear fit to predict marathon slowdown at 52\xB0C (far beyond observed race temps):",
        isReckless: true,
        explanation: "Extrapolating a linear line to 52\xB0C ignores both the extreme domain gap and the accelerating heat curve!"
      }
    },
    {
      id: "wind-turbine-gale",
      number: 6,
      title: "OFFSHORE WIND OUTPUT",
      category: "CLIMATE",
      subtitle: "North Sea Grid \xB7 Wind Speed vs. Turbine Output",
      xLabel: "Wind Speed",
      xUnit: "m/s",
      yLabel: "Output",
      yUnit: "MWh",
      xRange: [3.5, 16.5],
      yRange: [0, 95],
      points: [
        { id: 1, x: 4.5, y: 14 },
        { id: 2, x: 5.4, y: 22 },
        { id: 3, x: 6.3, y: 27 },
        { id: 4, x: 7.2, y: 36 },
        { id: 5, x: 8.1, y: 41 },
        { id: 6, x: 9, y: 50 },
        { id: 7, x: 10.8, y: 63 },
        { id: 8, x: 11.7, y: 71 },
        { id: 9, x: 12.6, y: 76 },
        { id: 10, x: 13.5, y: 84 },
        {
          id: 11,
          x: 15.6,
          y: 11,
          isOutlier: true,
          label: "STORM CUT-OUT OUTLIER"
        }
      ],
      initialLine: { yLeft: 70, yRight: 25 },
      residualPattern: "linear",
      residualExplanation: "After isolating the storm cut-out shutdown event, turbine output scales linearly across operating wind speeds.",
      hasOutlierLab: true,
      outlierHint: "A gale forced automatic turbine shutdown at 15.6 m/s. Drag/toggle it to see the leverage effect, then QUARANTINE.",
      dataDrought: {
        x: 9.9,
        trueY: 56.5,
        prompt: "BUOY DROPOUT AT 9.9 m/s \u2014 Place your interpolated turbine output estimate."
      }
    }
  ];

  // src/math.ts
  function computeOLS(points) {
    const n = points.length;
    if (n < 2) {
      return {
        slope: 0,
        intercept: n === 1 ? points[0].y : 0,
        r: 0,
        r2: 0,
        minSSR: 0,
        sst: 0,
        meanX: n === 1 ? points[0].x : 0,
        meanY: n === 1 ? points[0].y : 0
      };
    }
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < n; i++) {
      sumX += points[i].x;
      sumY += points[i].y;
    }
    const meanX = sumX / n;
    const meanY = sumY / n;
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    for (let i = 0; i < n; i++) {
      const dx = points[i].x - meanX;
      const dy = points[i].y - meanY;
      sxx += dx * dx;
      syy += dy * dy;
      sxy += dx * dy;
    }
    const slope = sxx > 1e-12 ? sxy / sxx : 0;
    const intercept = meanY - slope * meanX;
    const denom = Math.sqrt(sxx * syy);
    const r = denom > 1e-12 ? Math.max(-1, Math.min(1, sxy / denom)) : 0;
    let minSSR = 0;
    for (let i = 0; i < n; i++) {
      const pred = slope * points[i].x + intercept;
      const err = points[i].y - pred;
      minSSR += err * err;
    }
    return {
      slope,
      intercept,
      r,
      r2: r * r,
      minSSR,
      sst: syy,
      meanX,
      meanY
    };
  }
  function lineFromEndpoints(xLeft, yLeft, xRight, yRight) {
    const dx = xRight - xLeft;
    const slope = Math.abs(dx) > 1e-9 ? (yRight - yLeft) / dx : 0;
    const intercept = yLeft - slope * xLeft;
    return { slope, intercept };
  }
  function evaluateLine(points, slope, intercept, ols) {
    let ssr = 0;
    const residuals = points.map((pt) => {
      const yHat = slope * pt.x + intercept;
      const r = pt.y - yHat;
      ssr += r * r;
      return { x: pt.x, y: pt.y, yHat, r, isOutlier: pt.isOutlier };
    });
    const excess = Math.max(0, ssr - ols.minSSR);
    const scale = Math.max(ols.sst * 0.65, ols.minSSR * 4, 1e-6);
    const fitPct = Math.max(0, Math.min(100, 100 / (1 + Math.pow(excess / scale, 0.72))));
    const optimalThreshold = Math.max(ols.sst * 0.014, ols.minSSR * 0.085);
    const isOptimal = excess <= optimalThreshold;
    return {
      ssr,
      residuals,
      fitPct: isOptimal ? Math.max(fitPct, 98) : Math.min(97.4, fitPct),
      isOptimal
    };
  }
  function formatNumber(val, decimals = 2) {
    if (!Number.isFinite(val)) return "0";
    if (Math.abs(val) >= 1e3) {
      return val.toFixed(0);
    }
    if (Math.abs(val) >= 100) {
      return val.toFixed(Math.min(1, decimals));
    }
    return val.toFixed(decimals);
  }
  function getRankForScore(score) {
    if (score >= 12e3) return "CHIEF STATISTICIAN (S)";
    if (score >= 8500) return "LEAD MODELER (A)";
    if (score >= 5500) return "QUANT SPECIALIST (B)";
    if (score >= 2800) return "DATA DETECTIVE (C)";
    return "JUNIOR ANALYST";
  }

  // src/renderer.ts
  function getMainPlotRect(width, height) {
    const padLeft = width < 520 ? 48 : 62;
    const padRight = width < 520 ? 22 : 30;
    const padTop = width < 520 ? 22 : 28;
    const padBottom = width < 520 ? 38 : 48;
    const w = Math.max(80, width - padLeft - padRight);
    const h = Math.max(80, height - padTop - padBottom);
    return {
      left: padLeft,
      top: padTop,
      width: w,
      height: h,
      right: padLeft + w,
      bottom: padTop + h
    };
  }
  function dataToPixel(x, y, xRange, yRange, rect) {
    const tx = (x - xRange[0]) / (xRange[1] - xRange[0]);
    const ty = (y - yRange[0]) / (yRange[1] - yRange[0]);
    return {
      px: rect.left + tx * rect.width,
      py: rect.bottom - ty * rect.height
    };
  }
  function pixelToData(px, py, xRange, yRange, rect) {
    const tx = (px - rect.left) / rect.width;
    const ty = (rect.bottom - py) / rect.height;
    return {
      x: xRange[0] + tx * (xRange[1] - xRange[0]),
      y: yRange[0] + ty * (yRange[1] - yRange[0])
    };
  }
  function niceTicks(min, max, count) {
    const span = max - min;
    if (span <= 0) return [min];
    const rawStep = span / count;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    let step = mag;
    if (norm > 5) step = 10 * mag;
    else if (norm > 2) step = 5 * mag;
    else if (norm > 1) step = 2 * mag;
    const first = Math.ceil(min / step) * step;
    const ticks = [];
    for (let v = first; v <= max + step * 1e-3; v += step) {
      ticks.push(Math.round(v * 1e6) / 1e6);
    }
    return ticks;
  }
  function renderMainScatterplot(ctx, width, height, p) {
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      20,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    bgGrad.addColorStop(0, "#0f1d33");
    bgGrad.addColorStop(1, "#070e1a");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
    const rect = getMainPlotRect(width, height);
    const [xMin, xMax] = p.caseDef.xRange;
    const [yMin, yMax] = p.caseDef.yRange;
    ctx.fillStyle = "rgba(7, 15, 28, 0.72)";
    ctx.fillRect(rect.left, rect.top, rect.width, rect.height);
    const sweepX = rect.left + p.time * 0.14 % 1 * rect.width;
    const sweepGrad = ctx.createLinearGradient(sweepX - 70, 0, sweepX + 12, 0);
    sweepGrad.addColorStop(0, "rgba(34, 211, 238, 0)");
    sweepGrad.addColorStop(0.85, "rgba(34, 211, 238, 0.045)");
    sweepGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = sweepGrad;
    ctx.fillRect(rect.left, rect.top, rect.width, rect.height);
    const xTicks = niceTicks(xMin, xMax, width < 520 ? 4 : 6);
    const yTicks = niceTicks(yMin, yMax, height < 320 ? 4 : 5);
    const pulseBoost = p.pulseWave.active ? Math.sin(p.pulseWave.progress * Math.PI) * 0.45 : 0;
    ctx.lineWidth = 1;
    ctx.font = `11px "Space Mono", monospace`;
    for (const xt of xTicks) {
      const { px } = dataToPixel(xt, yMin, p.caseDef.xRange, p.caseDef.yRange, rect);
      ctx.strokeStyle = pulseBoost > 0 ? `rgba(16, 185, 129, ${0.18 + pulseBoost * 0.4})` : "rgba(56, 189, 248, 0.12)";
      ctx.beginPath();
      ctx.moveTo(px, rect.top);
      ctx.lineTo(px, rect.bottom);
      ctx.stroke();
      ctx.fillStyle = "#7ea3c4";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(formatNumber(xt, xt % 1 === 0 ? 0 : 1), px, rect.bottom + 6);
    }
    for (const yt of yTicks) {
      const { py } = dataToPixel(xMin, yt, p.caseDef.xRange, p.caseDef.yRange, rect);
      ctx.strokeStyle = pulseBoost > 0 ? `rgba(16, 185, 129, ${0.18 + pulseBoost * 0.4})` : "rgba(56, 189, 248, 0.12)";
      ctx.beginPath();
      ctx.moveTo(rect.left, py);
      ctx.lineTo(rect.right, py);
      ctx.stroke();
      ctx.fillStyle = "#7ea3c4";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(formatNumber(yt, yt % 1 === 0 ? 0 : 1), rect.left - 8, py);
    }
    if (p.phase === "extrapolation_check" && p.caseDef.extrapolation) {
      const hazardW = Math.min(rect.width * 0.24, 140);
      const hx = rect.right - hazardW;
      ctx.save();
      ctx.fillStyle = "rgba(244, 63, 94, 0.14)";
      ctx.fillRect(hx, rect.top, hazardW, rect.height);
      ctx.strokeStyle = "rgba(244, 63, 94, 0.65)";
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(hx, rect.top);
      ctx.lineTo(hx, rect.bottom);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#fda4af";
      ctx.font = `700 11px "Chakra Petch", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("EXTRAPOLATION", hx + hazardW / 2, rect.top + 10);
      ctx.fillText("HAZARD ZONE", hx + hazardW / 2, rect.top + 24);
      ctx.font = `11px "Space Mono", monospace`;
      ctx.fillStyle = "#fb7185";
      ctx.fillText(`x = ${p.caseDef.extrapolation.queryX} >>`, hx + hazardW / 2, rect.top + 44);
      ctx.restore();
    }
    ctx.strokeStyle = pulseBoost > 0 ? `rgba(52, 211, 153, ${0.6 + pulseBoost * 0.4})` : "rgba(56, 189, 248, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rect.left, rect.top, rect.width, rect.height);
    ctx.fillStyle = "#a8c7e0";
    ctx.font = `700 12px "Chakra Petch", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(
      `${p.caseDef.xLabel.toUpperCase()} (${p.caseDef.xUnit})`,
      rect.left + rect.width / 2,
      height - 4
    );
    ctx.save();
    ctx.translate(14, rect.top + rect.height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`${p.caseDef.yLabel.toUpperCase()} (${p.caseDef.yUnit})`, 0, 0);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.left + 1, rect.top + 1, rect.width - 2, rect.height - 2);
    ctx.clip();
    if (p.pulseWave.active) {
      const cx = rect.left + p.pulseWave.originXNorm * rect.width;
      const cy = rect.top + p.pulseWave.originYNorm * rect.height;
      const maxR = Math.hypot(rect.width, rect.height);
      const radius = p.pulseWave.progress * maxR;
      const alpha = Math.max(0, 1 - p.pulseWave.progress);
      const waveGrad = ctx.createRadialGradient(
        cx,
        cy,
        Math.max(0, radius - 65),
        cx,
        cy,
        Math.max(1, radius)
      );
      waveGrad.addColorStop(0, "rgba(16, 185, 129, 0)");
      waveGrad.addColorStop(0.75, `rgba(16, 185, 129, ${alpha * 0.34})`);
      waveGrad.addColorStop(1, `rgba(110, 231, 183, ${alpha * 0.72})`);
      ctx.fillStyle = waveGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(110, 231, 183, ${alpha * 0.9})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (p.showSquares) {
      const isOpt = p.evalRes.isOptimal;
      const fitNorm = p.evalRes.fitPct / 100;
      for (let i = 0; i < p.evalRes.residuals.length; i++) {
        const res = p.evalRes.residuals[i];
        const ptPx = dataToPixel(res.x, res.y, p.caseDef.xRange, p.caseDef.yRange, rect);
        const predPx = dataToPixel(res.x, res.yHat, p.caseDef.xRange, p.caseDef.yRange, rect);
        const dyPx = ptPx.py - predPx.py;
        const side = Math.abs(dyPx);
        if (side < 1.5) continue;
        const drawLeft = ptPx.px + side > rect.right - 6;
        const boxX = drawLeft ? ptPx.px - side : ptPx.px;
        const boxY = Math.min(ptPx.py, predPx.py);
        let fillStyle;
        let strokeStyle;
        if (res.isOutlier) {
          fillStyle = "rgba(244, 63, 94, 0.22)";
          strokeStyle = "rgba(251, 113, 133, 0.85)";
        } else if (isOpt || p.pulseWave.active) {
          fillStyle = "rgba(16, 185, 129, 0.20)";
          strokeStyle = "rgba(52, 211, 153, 0.85)";
        } else if (fitNorm > 0.82) {
          fillStyle = "rgba(34, 211, 238, 0.16)";
          strokeStyle = "rgba(56, 189, 248, 0.72)";
        } else {
          fillStyle = "rgba(245, 158, 11, 0.16)";
          strokeStyle = "rgba(251, 191, 36, 0.72)";
        }
        ctx.fillStyle = fillStyle;
        ctx.fillRect(boxX, boxY, side, side);
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = 1.25;
        ctx.strokeRect(boxX, boxY, side, side);
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(ptPx.px, ptPx.py);
        ctx.lineTo(predPx.px, predPx.py);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    if (p.phase === "outlier_lab") {
      const olsLeft = dataToPixel(
        xMin,
        p.ols.slope * xMin + p.ols.intercept,
        p.caseDef.xRange,
        p.caseDef.yRange,
        rect
      );
      const olsRight = dataToPixel(
        xMax,
        p.ols.slope * xMax + p.ols.intercept,
        p.caseDef.xRange,
        p.caseDef.yRange,
        rect
      );
      ctx.save();
      ctx.strokeStyle = p.outlierActive ? "rgba(244, 63, 94, 0.85)" : "rgba(16, 185, 129, 0.9)";
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(olsLeft.px, olsLeft.py);
      ctx.lineTo(olsRight.px, olsRight.py);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    if (p.phase === "data_drought" && p.caseDef.dataDrought) {
      const dx = p.caseDef.dataDrought.x;
      const { px: droughtPx } = dataToPixel(
        dx,
        yMin,
        p.caseDef.xRange,
        p.caseDef.yRange,
        rect
      );
      const pulse = 0.65 + 0.35 * Math.sin(p.time * 6);
      ctx.save();
      ctx.fillStyle = `rgba(245, 158, 11, ${0.08 + pulse * 0.06})`;
      ctx.fillRect(droughtPx - 16, rect.top, 32, rect.height);
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.7 + pulse * 0.3})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(droughtPx, rect.top);
      ctx.lineTo(droughtPx, rect.bottom);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#fef3c7";
      ctx.font = `700 11px "Space Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(`DROPOUT x=${formatNumber(dx, 2)}`, droughtPx, rect.top + 8);
      if (p.droughtHoverY !== null && !p.droughtRevealed) {
        const hp = dataToPixel(
          dx,
          p.droughtHoverY,
          p.caseDef.xRange,
          p.caseDef.yRange,
          rect
        );
        ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(rect.left, hp.py);
        ctx.lineTo(rect.right, hp.py);
        ctx.stroke();
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.arc(droughtPx, hp.py, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fef3c7";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(droughtPx, hp.py, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (p.droughtRevealed && p.droughtEstimateY !== null) {
        const estPx = dataToPixel(
          dx,
          p.droughtEstimateY,
          p.caseDef.xRange,
          p.caseDef.yRange,
          rect
        );
        const truePx = dataToPixel(
          dx,
          p.caseDef.dataDrought.trueY,
          p.caseDef.xRange,
          p.caseDef.yRange,
          rect
        );
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(estPx.px, estPx.py);
        ctx.lineTo(truePx.px, truePx.py);
        ctx.stroke();
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.arc(estPx.px, estPx.py, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#10b981";
        ctx.beginPath();
        ctx.arc(truePx.px, truePx.py, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#d1fae5";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }
    if (p.phase !== "outlier_lab") {
      const pLeft = dataToPixel(xMin, p.yLeft, p.caseDef.xRange, p.caseDef.yRange, rect);
      const pRight = dataToPixel(xMax, p.yRight, p.caseDef.xRange, p.caseDef.yRange, rect);
      const lineColor = p.evalRes.isOptimal || p.phase !== "fit_line" ? "#10b981" : "#22d3ee";
      const glowColor = p.evalRes.isOptimal || p.phase !== "fit_line" ? "rgba(16, 185, 129, 0.55)" : "rgba(34, 211, 238, 0.45)";
      ctx.save();
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = p.evalRes.isOptimal ? 18 : 12;
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = p.dragTarget === "line" || p.hoverHandle === "line" ? 4 : 3;
      ctx.beginPath();
      ctx.moveTo(pLeft.px, pLeft.py);
      ctx.lineTo(pRight.px, pRight.py);
      ctx.stroke();
      ctx.restore();
    }
    for (const pt of p.activePoints) {
      const { px, py } = dataToPixel(pt.x, pt.y, p.caseDef.xRange, p.caseDef.yRange, rect);
      const isOutlier = Boolean(pt.isOutlier);
      if (isOutlier) {
        const pulse = 1 + 0.25 * Math.sin(p.time * 5.5);
        ctx.save();
        ctx.strokeStyle = "rgba(244, 63, 94, 0.75)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 14 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#f43f5e";
        ctx.shadowColor = "rgba(244, 63, 94, 0.85)";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffe4e6";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#fda4af";
        ctx.font = `700 10px "Chakra Petch", sans-serif`;
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        ctx.fillText("DRAG OUTLIER", px - 12, py - 10);
        ctx.restore();
      } else {
        ctx.save();
        ctx.fillStyle = p.pulseWave.active ? "#6ee7b7" : "#e0f2fe";
        ctx.shadowColor = p.pulseWave.active ? "rgba(16, 185, 129, 0.9)" : "rgba(56, 189, 248, 0.75)";
        ctx.shadowBlur = 9;
        ctx.beginPath();
        ctx.arc(px, py, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p.pulseWave.active ? "#059669" : "#0284c7";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
    }
    if (p.outlierPoint && !p.outlierActive) {
      const { px, py } = dataToPixel(
        p.outlierPoint.x,
        p.outlierPoint.y,
        p.caseDef.xRange,
        p.caseDef.yRange,
        rect
      );
      ctx.save();
      ctx.strokeStyle = "rgba(244, 63, 94, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(px - 5, py - 5);
      ctx.lineTo(px + 5, py + 5);
      ctx.moveTo(px + 5, py - 5);
      ctx.lineTo(px - 5, py + 5);
      ctx.stroke();
      ctx.fillStyle = "rgba(253, 164, 175, 0.7)";
      ctx.font = `700 10px "Space Mono", monospace`;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(
        p.outlierQuarantined ? "QUARANTINED" : "EXCLUDED",
        px - 12,
        py - 6
      );
      ctx.restore();
    }
    ctx.restore();
    if (p.phase === "fit_line" && !p.isTitleDemo) {
      const pLeft = dataToPixel(xMin, p.yLeft, p.caseDef.xRange, p.caseDef.yRange, rect);
      const pRight = dataToPixel(xMax, p.yRight, p.caseDef.xRange, p.caseDef.yRange, rect);
      drawHandle(
        ctx,
        pLeft.px,
        pLeft.py,
        "A",
        p.dragTarget === "left",
        p.hoverHandle === "left",
        p.evalRes.isOptimal,
        p.optimalHoldProgress
      );
      drawHandle(
        ctx,
        pRight.px,
        pRight.py,
        "B",
        p.dragTarget === "right",
        p.hoverHandle === "right",
        p.evalRes.isOptimal,
        p.optimalHoldProgress
      );
    }
    for (const c of p.callouts) {
      const t = c.age / c.duration;
      const alpha = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.5) / 0.5);
      const cx = rect.left + c.xNorm * rect.width;
      const cy = rect.top + c.yNorm * rect.height - t * 34;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 16px "Chakra Petch", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
      ctx.shadowBlur = 8;
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, cx, cy);
      if (c.subtext) {
        ctx.font = `700 11px "Space Mono", monospace`;
        ctx.fillStyle = "#e2e8f0";
        ctx.fillText(c.subtext, cx, cy + 18);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function drawHandle(ctx, x, y, label, dragging, hovered, optimal, holdProgress) {
    const r = dragging ? 15 : hovered ? 14 : 12;
    const stroke = optimal ? "#34d399" : "#38bdf8";
    const fill = dragging ? optimal ? "#10b981" : "#0ea5e9" : "#0c1b30";
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r + 6, 0, Math.PI * 2);
    ctx.fillStyle = optimal ? "rgba(16, 185, 129, 0.22)" : "rgba(56, 189, 248, 0.18)";
    ctx.fill();
    if (optimal && holdProgress > 0) {
      ctx.strokeStyle = "#6ee7b7";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        x,
        y,
        r + 6,
        -Math.PI / 2,
        -Math.PI / 2 + holdProgress * Math.PI * 2
      );
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = stroke;
    ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.font = `700 11px "Space Mono", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, y + 0.5);
    ctx.restore();
  }
  function renderResidualPlot(ctx, width, height, caseDef, evalRes, highlightPhase) {
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#070f1c";
    ctx.fillRect(0, 0, width, height);
    const padL = 34;
    const padR = 14;
    const padT = 16;
    const padB = 20;
    const w = Math.max(40, width - padL - padR);
    const h = Math.max(40, height - padT - padB);
    const midY = padT + h / 2;
    let maxAbs = 0;
    for (const res of evalRes.residuals) {
      maxAbs = Math.max(maxAbs, Math.abs(res.r));
    }
    const ySpan = Math.max(maxAbs * 1.28, (caseDef.yRange[1] - caseDef.yRange[0]) * 0.08);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT + h * 0.25);
    ctx.lineTo(padL + w, padT + h * 0.25);
    ctx.moveTo(padL, padT + h * 0.75);
    ctx.lineTo(padL + w, padT + h * 0.75);
    ctx.stroke();
    ctx.strokeStyle = highlightPhase ? "#34d399" : "rgba(148, 163, 184, 0.55)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, midY);
    ctx.lineTo(padL + w, midY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#64748b";
    ctx.font = `10px "Space Mono", monospace`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("0", padL - 6, midY);
    ctx.fillText(`+${formatNumber(ySpan, 1)}`, padL - 6, padT + 4);
    ctx.fillText(`-${formatNumber(ySpan, 1)}`, padL - 6, padT + h - 4);
    const [xMin, xMax] = caseDef.xRange;
    for (const res of evalRes.residuals) {
      const tx = (res.x - xMin) / (xMax - xMin);
      const px = padL + tx * w;
      const py = midY - res.r / ySpan * (h / 2);
      const color = res.isOutlier ? "#f43f5e" : res.r >= 0 ? "#38bdf8" : "#f59e0b";
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, midY);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, res.isOutlier ? 5 : 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = highlightPhase ? "rgba(52, 211, 153, 0.65)" : "rgba(56, 189, 248, 0.25)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(padL, padT, w, h);
    ctx.fillStyle = "#7ea3c4";
    ctx.font = `10px "Space Mono", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(`x vs. residual (y \u2212 \u0177)`, padL + w / 2, height - 3);
    ctx.restore();
  }

  // src/game.ts
  var INITIAL_TIME = 150;
  var ResidualDetectiveGame = class {
    dom;
    audio;
    mainCtx;
    resCtx;
    screen = "title";
    paused = false;
    elapsed = 0;
    lastRafMs = 0;
    rafId = 0;
    caseIndex = 0;
    phase = "fit_line";
    score = 0;
    highScore = 0;
    lives = 3;
    timeRemaining = INITIAL_TIME;
    streak = 0;
    caseStartTime = 0;
    casesCleared = 0;
    droughtBonuses = 0;
    lastCaseScoreDelta = 0;
    lastCaseTakeaway = "";
    // Active case state
    workingPoints = [];
    outlierActive = true;
    outlierQuarantined = false;
    yLeft = 0;
    yRight = 0;
    showSquares = true;
    // Optimal fit hold timer
    optimalHoldTimer = 0;
    optimalHoldDuration = 0.45;
    phaseLocked = false;
    // Interaction state
    hoverHandle = null;
    dragTarget = null;
    dragOffsetY = 0;
    activePointerId = null;
    // Data Drought state
    droughtHoverY = null;
    droughtEstimateY = null;
    droughtRevealed = false;
    droughtAdvanceTimer = 0;
    // Visual effects
    pulseWave = {
      active: false,
      progress: 0,
      originXNorm: 0.5,
      originYNorm: 0.5,
      color: "#10b981"
    };
    callouts = [];
    nextCalloutId = 1;
    // Cached metrics
    currentOls;
    currentEval;
    mainWidth = 640;
    mainHeight = 420;
    resWidth = 260;
    resHeight = 140;
    // Keyboard held state
    keysDown = /* @__PURE__ */ new Set();
    gamepadLockDebounce = false;
    constructor(dom, audio) {
      this.dom = dom;
      this.audio = audio;
      const mCtx = dom.mainCanvas.getContext("2d");
      const rCtx = dom.residualCanvas.getContext("2d");
      if (!mCtx || !rCtx) {
        throw new Error("Could not acquire 2D canvas context");
      }
      this.mainCtx = mCtx;
      this.resCtx = rCtx;
      this.loadCase(0, true);
      this.currentOls = computeOLS(this.getActivePoints());
      this.currentEval = this.recomputeEval();
      this.bindEvents();
      this.handleResize();
      this.hydrateStorage();
      this.registerWindowHandle();
    }
    async hydrateStorage() {
      try {
        const saved = await loadState("high_score", 0);
        if (Number.isFinite(saved) && saved > 0) {
          this.highScore = saved;
          this.dom.titleBestScore.textContent = `BEST SCORE: ${Math.round(this.highScore).toLocaleString()}`;
          this.dom.titleBestScore.style.display = "inline-block";
        }
      } catch {
      }
    }
    persistHighScore() {
      if (this.score > this.highScore) {
        this.highScore = Math.round(this.score);
        void saveState("high_score", this.highScore);
      }
    }
    getCurrentCase() {
      return CASES[Math.min(this.caseIndex, CASES.length - 1)];
    }
    getActivePoints() {
      return this.workingPoints.filter((pt) => !pt.isOutlier || this.outlierActive);
    }
    getOutlierPoint() {
      return this.workingPoints.find((pt) => pt.isOutlier) ?? null;
    }
    getMultiplier() {
      return Math.min(3, 1 + this.streak * 0.25);
    }
    recomputeEval() {
      const c = this.getCurrentCase();
      const active = this.getActivePoints();
      this.currentOls = computeOLS(active);
      if (this.phase === "outlier_lab") {
        const evalRes2 = evaluateLine(
          active,
          this.currentOls.slope,
          this.currentOls.intercept,
          this.currentOls
        );
        this.currentEval = evalRes2;
        return evalRes2;
      }
      const { slope, intercept } = lineFromEndpoints(
        c.xRange[0],
        this.yLeft,
        c.xRange[1],
        this.yRight
      );
      const evalRes = evaluateLine(active, slope, intercept, this.currentOls);
      this.currentEval = evalRes;
      return evalRes;
    }
    loadCase(index, isTitleDemo = false) {
      this.caseIndex = index;
      const c = this.getCurrentCase();
      this.workingPoints = c.points.map((pt) => ({ ...pt }));
      this.outlierActive = true;
      this.outlierQuarantined = false;
      this.yLeft = c.initialLine.yLeft;
      this.yRight = c.initialLine.yRight;
      this.optimalHoldTimer = 0;
      this.phaseLocked = false;
      this.droughtHoverY = null;
      this.droughtEstimateY = null;
      this.droughtRevealed = false;
      this.droughtAdvanceTimer = 0;
      this.caseStartTime = this.elapsed;
      this.phase = c.hasOutlierLab && !isTitleDemo ? "outlier_lab" : "fit_line";
      this.recomputeEval();
      this.syncActionUI();
      this.syncTelemetryUI();
    }
    startGame() {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.screen = "playing";
      this.score = 0;
      this.lives = 3;
      this.streak = 0;
      this.casesCleared = 0;
      this.droughtBonuses = 0;
      this.timeRemaining = INITIAL_TIME;
      this.callouts = [];
      this.dom.titleOverlay.classList.add("hidden");
      this.dom.summaryOverlay.classList.add("hidden");
      this.dom.gameoverOverlay.classList.add("hidden");
      document.getElementById("app")?.classList.remove("title-mode");
      this.handleResize();
      this.loadCase(0, false);
    }
    triggerPulse(color = "#10b981") {
      this.pulseWave = {
        active: true,
        progress: 0,
        originXNorm: 0.5,
        originYNorm: 0.5,
        color
      };
    }
    addCallout(text, subtext, color, xNorm = 0.5, yNorm = 0.42) {
      this.callouts.push({
        id: this.nextCalloutId++,
        text,
        subtext,
        xNorm,
        yNorm,
        color,
        age: 0,
        duration: 1.85
      });
    }
    setPhase(next) {
      this.phase = next;
      this.optimalHoldTimer = 0;
      this.phaseLocked = false;
      this.dragTarget = null;
      this.hoverHandle = null;
      this.droughtHoverY = null;
      this.droughtEstimateY = null;
      this.droughtRevealed = false;
      this.droughtAdvanceTimer = 0;
      if (next === "data_drought") {
        this.audio.playDroughtAlert();
        this.addCallout("DATA DROUGHT DETECTED", "INTERPOLATE MISSING POINT", "#fbbf24", 0.5, 0.25);
      }
      this.recomputeEval();
      this.syncActionUI();
      this.syncTelemetryUI();
    }
    lockTrendLine(forceAllowGood = false) {
      if (this.phase !== "fit_line" || this.phaseLocked) return;
      this.recomputeEval();
      if (!this.currentEval.isOptimal && (!forceAllowGood || this.currentEval.fitPct < 88)) {
        this.audio.playIncorrect();
        this.addCallout(
          "REFINE FIT",
          `Current fit ${this.currentEval.fitPct.toFixed(0)}% \u2014 shrink the boxes further!`,
          "#fbbf24",
          0.5,
          0.35
        );
        return;
      }
      this.phaseLocked = true;
      const c = this.getCurrentCase();
      this.yLeft = this.currentOls.slope * c.xRange[0] + this.currentOls.intercept;
      this.yRight = this.currentOls.slope * c.xRange[1] + this.currentOls.intercept;
      this.recomputeEval();
      const elapsedCase = Math.max(1, this.elapsed - this.caseStartTime);
      const speedBonus = Math.max(1, Math.min(2, 2.1 - elapsedCase / 32));
      this.streak += 1;
      const mult = this.getMultiplier() * speedBonus;
      const basePts = this.currentEval.isOptimal ? 650 : 420;
      const gained = Math.round(basePts * mult);
      this.score += gained;
      this.lastCaseScoreDelta = gained;
      this.persistHighScore();
      this.audio.playOptimalPulse();
      this.triggerPulse("#10b981");
      this.addCallout(
        this.currentEval.isOptimal ? "OPTIMAL OLS FIT!" : "GOOD FIT LOCKED",
        `+${gained.toLocaleString()} PTS \xB7 ${mult.toFixed(1)}x MULTIPLIER`,
        "#34d399",
        0.5,
        0.42
      );
      const nextPhase = c.dataDrought ? "data_drought" : "diagnose_residual";
      this.droughtAdvanceTimer = 0.85;
      this.pendingNextPhase = nextPhase;
      this.syncTelemetryUI();
      this.syncActionUI();
    }
    pendingNextPhase = null;
    handleDroughtPlacement(yVal) {
      const c = this.getCurrentCase();
      if (this.phase !== "data_drought" || !c.dataDrought || this.droughtRevealed) return;
      this.droughtEstimateY = yVal;
      this.droughtRevealed = true;
      const ySpan = c.yRange[1] - c.yRange[0];
      const errNorm = Math.abs(yVal - c.dataDrought.trueY) / ySpan;
      if (errNorm <= 0.085) {
        this.streak += 1;
        this.droughtBonuses += 1;
        const bonusPts = Math.round(500 * this.getMultiplier());
        this.score += bonusPts;
        this.lastCaseScoreDelta += bonusPts;
        this.timeRemaining = Math.min(240, this.timeRemaining + 12);
        this.persistHighScore();
        this.audio.playOptimalPulse();
        this.triggerPulse("#10b981");
        this.addCallout(
          "PRECISION INTERPOLATION!",
          `+${bonusPts} PTS \xB7 +12s TIME BONUS`,
          "#34d399",
          0.5,
          0.35
        );
      } else if (errNorm <= 0.18) {
        const bonusPts = Math.round(250 * this.getMultiplier());
        this.score += bonusPts;
        this.lastCaseScoreDelta += bonusPts;
        this.timeRemaining = Math.min(240, this.timeRemaining + 6);
        this.persistHighScore();
        this.audio.playCorrect();
        this.addCallout(
          "CLOSE ESTIMATE",
          `+${bonusPts} PTS \xB7 +6s TIME`,
          "#38bdf8",
          0.5,
          0.35
        );
      } else {
        this.streak = 0;
        this.audio.playIncorrect();
        this.addCallout(
          "ESTIMATE OFF-TREND",
          `True value: ${formatNumber(c.dataDrought.trueY, 2)} ${c.yUnit}`,
          "#fb7185",
          0.5,
          0.35
        );
      }
      this.pendingNextPhase = "diagnose_residual";
      this.droughtAdvanceTimer = 1.25;
      this.syncTelemetryUI();
      this.syncActionUI();
    }
    handleResidualDiagnosis(choice) {
      if (this.phase !== "diagnose_residual") return;
      const c = this.getCurrentCase();
      const correct = choice === c.residualPattern;
      if (correct) {
        this.streak += 1;
        const pts = Math.round(450 * this.getMultiplier());
        this.score += pts;
        this.lastCaseScoreDelta += pts;
        this.persistHighScore();
        this.audio.playCorrect();
        this.triggerPulse("#10b981");
        this.addCallout(
          "RESIDUAL DIAGNOSIS CONFIRMED",
          `+${pts} PTS`,
          "#34d399",
          0.5,
          0.35
        );
      } else {
        this.streak = 0;
        this.lives = Math.max(0, this.lives - 1);
        this.audio.playIncorrect();
        this.addCallout(
          "MISDIAGNOSED PATTERN",
          c.residualPattern === "nonlinear" ? "Look for the curve in the Residual Plot!" : "Residuals are randomly scattered around 0.",
          "#fb7185",
          0.5,
          0.35
        );
        if (this.lives <= 0) {
          this.endGame(false);
          return;
        }
      }
      this.lastCaseTakeaway = c.residualExplanation;
      this.syncTelemetryUI();
      if (c.extrapolation) {
        this.setPhase("extrapolation_check");
      } else {
        this.completeCase();
      }
    }
    handleExtrapolationChoice(choseReckless) {
      if (this.phase !== "extrapolation_check") return;
      const c = this.getCurrentCase();
      if (!c.extrapolation) {
        this.completeCase();
        return;
      }
      const correct = choseReckless === c.extrapolation.isReckless;
      if (correct) {
        this.streak += 1;
        const pts = Math.round(450 * this.getMultiplier());
        this.score += pts;
        this.lastCaseScoreDelta += pts;
        this.persistHighScore();
        this.audio.playCorrect();
        this.triggerPulse("#10b981");
        this.addCallout("EXTRAPOLATION HAZARD FLAGGED!", `+${pts} PTS`, "#34d399", 0.5, 0.35);
      } else {
        this.streak = 0;
        this.lives = Math.max(0, this.lives - 1);
        this.audio.playIncorrect();
        this.addCallout("EXTRAPOLATION WARNING MISSED", "-1 INTEGRITY", "#fb7185", 0.5, 0.35);
        if (this.lives <= 0) {
          this.endGame(false);
          return;
        }
      }
      this.lastCaseTakeaway = `${c.residualExplanation} ${c.extrapolation.explanation}`;
      this.syncTelemetryUI();
      this.completeCase();
    }
    completeCase() {
      this.casesCleared += 1;
      this.persistHighScore();
      this.audio.playCaseComplete();
      const c = this.getCurrentCase();
      const isLast = this.caseIndex >= CASES.length - 1;
      this.screen = "case_summary";
      this.dom.summaryBadge.textContent = `CASE ${c.number}/${CASES.length} COMPLETE \xB7 ${c.category}`;
      this.dom.summaryTitle.textContent = c.title;
      this.dom.summaryBody.textContent = this.lastCaseTakeaway || c.residualExplanation;
      this.dom.summaryStats.innerHTML = `
      <div class="stat-pill"><span>CASE PTS</span><strong>+${this.lastCaseScoreDelta.toLocaleString()}</strong></div>
      <div class="stat-pill"><span>CORRELATION r</span><strong>${this.currentOls.r >= 0 ? "+" : ""}${this.currentOls.r.toFixed(2)}</strong></div>
      <div class="stat-pill"><span>RANK</span><strong>${getRankForScore(this.score)}</strong></div>
    `;
      this.dom.summaryNextBtn.textContent = isLast ? "VIEW FINAL REPORT" : "NEXT CASE FILE \u2192";
      this.dom.summaryOverlay.classList.remove("hidden");
    }
    advanceAfterSummary() {
      this.audio.playClick();
      this.dom.summaryOverlay.classList.add("hidden");
      if (this.caseIndex >= CASES.length - 1) {
        this.endGame(true);
      } else {
        this.screen = "playing";
        this.lastCaseScoreDelta = 0;
        this.loadCase(this.caseIndex + 1, false);
      }
    }
    endGame(completedAll) {
      this.screen = "gameover";
      this.persistHighScore();
      this.dom.summaryOverlay.classList.add("hidden");
      this.dom.gameoverRank.textContent = completedAll ? getRankForScore(this.score) : "CONSOLE OFFLINE";
      this.dom.gameoverScore.textContent = Math.round(this.score).toLocaleString();
      this.dom.gameoverBest.textContent = Math.round(this.highScore).toLocaleString();
      this.dom.gameoverStats.innerHTML = `
      <div class="stat-pill"><span>CASES SOLVED</span><strong>${this.casesCleared}/${CASES.length}</strong></div>
      <div class="stat-pill"><span>DROUGHT BONUSES</span><strong>${this.droughtBonuses}</strong></div>
      <div class="stat-pill"><span>TIME LEFT</span><strong>${Math.ceil(this.timeRemaining)}s</strong></div>
    `;
      this.dom.gameoverOverlay.classList.remove("hidden");
    }
    syncActionUI() {
      const c = this.getCurrentCase();
      const btns = this.dom.actionButtons;
      btns.innerHTML = "";
      if (this.phase === "outlier_lab") {
        this.dom.actionPrompt.textContent = c.outlierHint ?? "Drag or toggle the magenta outlier to see how it yanks r and slope m, then quarantine it.";
        const toggleBtn = document.createElement("button");
        toggleBtn.className = "btn btn-secondary";
        toggleBtn.textContent = this.outlierActive ? "OUTLIER: INCLUDED" : "OUTLIER: EXCLUDED";
        toggleBtn.onclick = () => {
          this.audio.unlockAndStartBgm();
          this.outlierActive = !this.outlierActive;
          this.audio.playOutlierToggle(this.outlierActive);
          this.recomputeEval();
          this.syncActionUI();
          this.syncTelemetryUI();
        };
        const quarantineBtn = document.createElement("button");
        quarantineBtn.className = "btn btn-primary";
        quarantineBtn.textContent = "QUARANTINE & FIT LINE";
        quarantineBtn.onclick = () => {
          this.audio.unlockAndStartBgm();
          this.outlierActive = false;
          this.outlierQuarantined = true;
          this.audio.playCorrect();
          this.addCallout("OUTLIER QUARANTINED", "Now fit the clean trend line!", "#34d399", 0.5, 0.32);
          this.setPhase("fit_line");
        };
        btns.append(toggleBtn, quarantineBtn);
        return;
      }
      if (this.phase === "fit_line") {
        const coarse = window.matchMedia?.("(pointer: coarse)").matches;
        this.dom.actionPrompt.textContent = this.currentEval.isOptimal ? "OPTIMAL FIT ACHIEVED \u2014 Hold steady or tap LOCK FIT!" : coarse ? "Drag handles A & B to shrink the glowing squared-residual boxes." : "Drag handles A & B (or arrow keys) to minimize squared-residual boxes.";
        const sqBtn = document.createElement("button");
        sqBtn.className = "btn btn-secondary";
        sqBtn.textContent = this.showSquares ? "SQUARES: ON" : "SQUARES: OFF";
        sqBtn.onclick = () => {
          this.audio.unlockAndStartBgm();
          this.audio.playClick();
          this.showSquares = !this.showSquares;
          this.syncActionUI();
        };
        const lockBtn = document.createElement("button");
        lockBtn.className = this.currentEval.isOptimal ? "btn btn-emerald" : "btn btn-primary";
        lockBtn.textContent = this.currentEval.isOptimal ? "LOCK OPTIMAL FIT" : "LOCK FIT";
        lockBtn.onclick = () => {
          this.audio.unlockAndStartBgm();
          this.lockTrendLine(true);
        };
        btns.append(sqBtn, lockBtn);
        return;
      }
      if (this.phase === "data_drought") {
        this.dom.actionPrompt.textContent = c.dataDrought?.prompt ?? "Tap the amber vertical scanline to estimate the missing value.";
        const badge = document.createElement("div");
        badge.className = "drought-pill";
        badge.textContent = this.droughtRevealed ? "ESTIMATE RECORDED" : this.droughtHoverY !== null ? `EST: ${formatNumber(this.droughtHoverY, 2)} ${c.yUnit}` : "TAP GRAPH TO INTERPOLATE";
        btns.append(badge);
        return;
      }
      if (this.phase === "diagnose_residual") {
        this.dom.actionPrompt.textContent = "Inspect the Residual Plot on the right: is the residual pattern random or curved?";
        const linBtn = document.createElement("button");
        linBtn.className = "btn btn-primary";
        linBtn.textContent = "LINEAR (RANDOM SCATTER)";
        linBtn.onclick = () => {
          this.audio.unlockAndStartBgm();
          this.handleResidualDiagnosis("linear");
        };
        const nonlinBtn = document.createElement("button");
        nonlinBtn.className = "btn btn-amber";
        nonlinBtn.textContent = "NONLINEAR (CURVED)";
        nonlinBtn.onclick = () => {
          this.audio.unlockAndStartBgm();
          this.handleResidualDiagnosis("nonlinear");
        };
        btns.append(linBtn, nonlinBtn);
        return;
      }
      if (this.phase === "extrapolation_check" && c.extrapolation) {
        this.dom.actionPrompt.textContent = c.extrapolation.question;
        const safeBtn = document.createElement("button");
        safeBtn.className = "btn btn-secondary";
        safeBtn.textContent = "RELIABLE INTERPOLATION";
        safeBtn.onclick = () => {
          this.audio.unlockAndStartBgm();
          this.handleExtrapolationChoice(false);
        };
        const hazardBtn = document.createElement("button");
        hazardBtn.className = "btn btn-danger";
        hazardBtn.textContent = "RECKLESS EXTRAPOLATION";
        hazardBtn.onclick = () => {
          this.audio.unlockAndStartBgm();
          this.handleExtrapolationChoice(true);
        };
        btns.append(safeBtn, hazardBtn);
      }
    }
    syncTelemetryUI() {
      const c = this.getCurrentCase();
      this.dom.hudCaseBadge.textContent = `CASE ${c.number}/${CASES.length} \xB7 ${c.category}`;
      this.dom.hudCaseTitle.textContent = c.title;
      const mins = Math.floor(Math.max(0, this.timeRemaining) / 60);
      const secs = Math.floor(Math.max(0, this.timeRemaining) % 60);
      this.dom.hudTimer.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
      this.dom.hudTimer.classList.toggle("low-time", this.timeRemaining <= 25);
      this.dom.hudStreak.textContent = `${this.getMultiplier().toFixed(2)}x`;
      this.dom.hudScore.textContent = Math.round(this.score).toLocaleString();
      this.dom.hudRank.textContent = getRankForScore(this.score);
      const r = this.currentOls.r;
      this.dom.rValue.textContent = `${r >= 0 ? "+" : ""}${r.toFixed(3)}`;
      const pct = (r + 1) / 2 * 100;
      this.dom.rNeedle.style.left = `${Math.max(2, Math.min(98, pct))}%`;
      const absR = Math.abs(r);
      let rDesc = "WEAK";
      if (absR >= 0.85) rDesc = r >= 0 ? "STRONG POSITIVE" : "STRONG NEGATIVE";
      else if (absR >= 0.6) rDesc = r >= 0 ? "MODERATE POS" : "MODERATE NEG";
      else rDesc = "WEAK / DISTORTED";
      this.dom.rStrength.textContent = rDesc;
      this.dom.rStrength.className = absR >= 0.85 ? "r-strength strong" : absR >= 0.6 ? "r-strength mod" : "r-strength weak";
      this.dom.ssrValue.textContent = formatNumber(this.currentEval.ssr, 1);
      const fitPct = this.currentEval.fitPct;
      this.dom.fitPctValue.textContent = `${fitPct.toFixed(1)}%`;
      this.dom.fitBarFill.style.width = `${fitPct}%`;
      this.dom.fitBarFill.classList.toggle("optimal", this.currentEval.isOptimal);
      const activeSlope = this.phase === "outlier_lab" ? this.currentOls.slope : lineFromEndpoints(c.xRange[0], this.yLeft, c.xRange[1], this.yRight).slope;
      const activeIntercept = this.phase === "outlier_lab" ? this.currentOls.intercept : lineFromEndpoints(c.xRange[0], this.yLeft, c.xRange[1], this.yRight).intercept;
      const sign = activeIntercept >= 0 ? "+" : "\u2212";
      this.dom.eqValue.textContent = `\u0177 = ${formatNumber(activeSlope, 2)}x ${sign} ${formatNumber(Math.abs(activeIntercept), 2)}`;
      this.dom.residualBadge.classList.toggle(
        "highlight",
        this.phase === "diagnose_residual"
      );
    }
    getCanvasLocalPos(ev) {
      const bounds = this.dom.mainCanvas.getBoundingClientRect();
      return {
        px: ev.clientX - bounds.left,
        py: ev.clientY - bounds.top
      };
    }
    hitTestMain(px, py) {
      const c = this.getCurrentCase();
      const rect = getMainPlotRect(this.mainWidth, this.mainHeight);
      if (this.phase === "outlier_lab" && this.outlierActive) {
        const out = this.getOutlierPoint();
        if (out) {
          const op = dataToPixel(out.x, out.y, c.xRange, c.yRange, rect);
          if (Math.hypot(px - op.px, py - op.py) <= 34) {
            return "outlier";
          }
        }
        return null;
      }
      if (this.phase !== "fit_line") return null;
      const pLeft = dataToPixel(c.xRange[0], this.yLeft, c.xRange, c.yRange, rect);
      const pRight = dataToPixel(c.xRange[1], this.yRight, c.xRange, c.yRange, rect);
      if (Math.hypot(px - pLeft.px, py - pLeft.py) <= 34) return "left";
      if (Math.hypot(px - pRight.px, py - pRight.py) <= 34) return "right";
      const dx = pRight.px - pLeft.px;
      const dy = pRight.py - pLeft.py;
      const lenSq = dx * dx + dy * dy;
      if (lenSq > 1) {
        const t = Math.max(0, Math.min(1, ((px - pLeft.px) * dx + (py - pLeft.py) * dy) / lenSq));
        const projX = pLeft.px + t * dx;
        const projY = pLeft.py + t * dy;
        if (Math.hypot(px - projX, py - projY) <= 22) {
          return "line";
        }
      }
      return null;
    }
    bindEvents() {
      this.dom.startBtn.addEventListener("click", () => this.startGame());
      this.dom.summaryNextBtn.addEventListener("click", () => this.advanceAfterSummary());
      this.dom.restartBtn.addEventListener("click", () => this.startGame());
      this.dom.muteBtn.addEventListener("click", () => {
        const muted = this.audio.toggleMute();
        this.dom.muteBtn.textContent = muted ? "AUDIO: OFF" : "AUDIO: ON";
        this.dom.muteBtn.classList.toggle("muted", muted);
      });
      const canvas = this.dom.mainCanvas;
      canvas.addEventListener("pointerdown", (ev) => {
        if (this.screen !== "playing") return;
        this.audio.unlockAndStartBgm();
        const { px, py } = this.getCanvasLocalPos(ev);
        const c = this.getCurrentCase();
        const rect = getMainPlotRect(this.mainWidth, this.mainHeight);
        if (this.phase === "data_drought" && !this.droughtRevealed) {
          if (px >= rect.left && px <= rect.right && py >= rect.top && py <= rect.bottom) {
            const d = pixelToData(px, py, c.xRange, c.yRange, rect);
            const clampedY = Math.max(c.yRange[0], Math.min(c.yRange[1], d.y));
            this.handleDroughtPlacement(clampedY);
          }
          return;
        }
        const hit = this.hitTestMain(px, py);
        if (hit) {
          this.dragTarget = hit;
          this.activePointerId = ev.pointerId;
          canvas.setPointerCapture(ev.pointerId);
          if (hit === "line") {
            const d = pixelToData(px, py, c.xRange, c.yRange, rect);
            this.dragOffsetY = d.y;
          }
        }
      });
      canvas.addEventListener("pointermove", (ev) => {
        if (this.screen !== "playing") return;
        const { px, py } = this.getCanvasLocalPos(ev);
        const c = this.getCurrentCase();
        const rect = getMainPlotRect(this.mainWidth, this.mainHeight);
        if (this.phase === "data_drought" && !this.droughtRevealed) {
          if (px >= rect.left && px <= rect.right && py >= rect.top && py <= rect.bottom) {
            const d = pixelToData(px, py, c.xRange, c.yRange, rect);
            this.droughtHoverY = Math.max(c.yRange[0], Math.min(c.yRange[1], d.y));
            this.syncActionUI();
          } else {
            this.droughtHoverY = null;
          }
          return;
        }
        if (this.dragTarget && this.activePointerId === ev.pointerId) {
          const d = pixelToData(px, py, c.xRange, c.yRange, rect);
          const yMin = c.yRange[0];
          const yMax = c.yRange[1];
          if (this.dragTarget === "left") {
            this.yLeft = Math.max(yMin, Math.min(yMax, d.y));
          } else if (this.dragTarget === "right") {
            this.yRight = Math.max(yMin, Math.min(yMax, d.y));
          } else if (this.dragTarget === "line") {
            const deltaY = d.y - this.dragOffsetY;
            this.dragOffsetY = d.y;
            this.yLeft = Math.max(yMin, Math.min(yMax, this.yLeft + deltaY));
            this.yRight = Math.max(yMin, Math.min(yMax, this.yRight + deltaY));
          } else if (this.dragTarget === "outlier") {
            const out = this.getOutlierPoint();
            if (out) {
              out.x = Math.max(c.xRange[0], Math.min(c.xRange[1], d.x));
              out.y = Math.max(yMin, Math.min(yMax, d.y));
            }
          }
          const prevOpt = this.currentEval.isOptimal;
          this.recomputeEval();
          this.audio.playDragTick(this.currentEval.fitPct);
          this.syncTelemetryUI();
          if (prevOpt !== this.currentEval.isOptimal) {
            this.syncActionUI();
          }
        } else {
          this.hoverHandle = this.hitTestMain(px, py);
          canvas.style.cursor = this.hoverHandle ? "grab" : this.phase === "data_drought" ? "crosshair" : "default";
        }
      });
      const endDrag = (ev) => {
        if (this.activePointerId === ev.pointerId) {
          this.dragTarget = null;
          this.activePointerId = null;
        }
      };
      canvas.addEventListener("pointerup", endDrag);
      canvas.addEventListener("pointercancel", endDrag);
      window.addEventListener("keydown", (ev) => {
        if (this.screen === "title" && (ev.key === "Enter" || ev.key === " ")) {
          ev.preventDefault();
          this.startGame();
          return;
        }
        if (this.screen === "case_summary" && (ev.key === "Enter" || ev.key === " ")) {
          ev.preventDefault();
          this.advanceAfterSummary();
          return;
        }
        if (this.screen !== "playing") return;
        this.keysDown.add(ev.key);
        if (this.phase === "fit_line" && (ev.key === "Enter" || ev.key === " ")) {
          ev.preventDefault();
          this.lockTrendLine(true);
        }
      });
      window.addEventListener("keyup", (ev) => {
        this.keysDown.delete(ev.key);
      });
      window.addEventListener("resize", () => this.handleResize());
    }
    handleResize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const mRect = this.dom.mainCanvas.parentElement?.getBoundingClientRect();
      if (mRect && mRect.width > 0 && mRect.height > 0) {
        this.mainWidth = Math.floor(mRect.width);
        this.mainHeight = Math.floor(mRect.height);
        this.dom.mainCanvas.width = Math.floor(this.mainWidth * dpr);
        this.dom.mainCanvas.height = Math.floor(this.mainHeight * dpr);
        this.mainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      const rRect = this.dom.residualCanvas.parentElement?.getBoundingClientRect();
      if (rRect && rRect.width > 0 && rRect.height > 0) {
        this.resWidth = Math.floor(rRect.width);
        this.resHeight = Math.floor(rRect.height);
        this.dom.residualCanvas.width = Math.floor(this.resWidth * dpr);
        this.dom.residualCanvas.height = Math.floor(this.resHeight * dpr);
        this.resCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }
    pollGamepad(dt) {
      if (this.screen !== "playing" || this.phase !== "fit_line") return;
      const pads = navigator.getGamepads?.();
      if (!pads) return;
      const pad = pads[0];
      if (!pad) return;
      const c = this.getCurrentCase();
      const ySpan = c.yRange[1] - c.yRange[0];
      const speed = ySpan * 0.45 * dt;
      let changed = false;
      const ly = pad.axes[1] ?? 0;
      const ry = pad.axes[3] ?? 0;
      if (Math.abs(ly) > 0.18) {
        this.yLeft = Math.max(c.yRange[0], Math.min(c.yRange[1], this.yLeft - ly * speed));
        changed = true;
      }
      if (Math.abs(ry) > 0.18) {
        this.yRight = Math.max(c.yRange[0], Math.min(c.yRange[1], this.yRight - ry * speed));
        changed = true;
      }
      if (changed) {
        this.recomputeEval();
        this.syncTelemetryUI();
      }
      const aPressed = Boolean(pad.buttons[0]?.pressed);
      if (aPressed && !this.gamepadLockDebounce) {
        this.gamepadLockDebounce = true;
        this.lockTrendLine(true);
      } else if (!aPressed) {
        this.gamepadLockDebounce = false;
      }
    }
    step(dt) {
      if (this.paused) return;
      const clampedDt = Math.min(0.1, Math.max(0, dt));
      this.elapsed += clampedDt;
      if (this.screen === "title") {
        const c = this.getCurrentCase();
        const ols = this.currentOls;
        const optL = ols.slope * c.xRange[0] + ols.intercept;
        const optR = ols.slope * c.xRange[1] + ols.intercept;
        const wave = Math.sin(this.elapsed * 0.9);
        const ySpan = c.yRange[1] - c.yRange[0];
        this.yLeft = optL + wave * ySpan * 0.14;
        this.yRight = optR - wave * ySpan * 0.14;
        this.recomputeEval();
        return;
      }
      if (this.pulseWave.active) {
        this.pulseWave.progress += clampedDt * 1.35;
        if (this.pulseWave.progress >= 1) {
          this.pulseWave.active = false;
          this.pulseWave.progress = 0;
        }
      }
      for (let i = this.callouts.length - 1; i >= 0; i--) {
        this.callouts[i].age += clampedDt;
        if (this.callouts[i].age >= this.callouts[i].duration) {
          this.callouts.splice(i, 1);
        }
      }
      if (this.screen !== "playing") return;
      this.timeRemaining = Math.max(0, this.timeRemaining - clampedDt);
      if (this.timeRemaining <= 0) {
        this.endGame(false);
        return;
      }
      if (this.droughtAdvanceTimer > 0 && this.pendingNextPhase) {
        this.droughtAdvanceTimer -= clampedDt;
        if (this.droughtAdvanceTimer <= 0) {
          const next = this.pendingNextPhase;
          this.pendingNextPhase = null;
          this.setPhase(next);
        }
      }
      if (this.phase === "fit_line" && !this.phaseLocked) {
        const c = this.getCurrentCase();
        const ySpan = c.yRange[1] - c.yRange[0];
        const stepY = ySpan * 0.35 * clampedDt;
        let moved = false;
        if (this.keysDown.has("ArrowUp") || this.keysDown.has("w")) {
          this.yLeft = Math.min(c.yRange[1], this.yLeft + stepY);
          this.yRight = Math.min(c.yRange[1], this.yRight + stepY);
          moved = true;
        }
        if (this.keysDown.has("ArrowDown") || this.keysDown.has("s")) {
          this.yLeft = Math.max(c.yRange[0], this.yLeft - stepY);
          this.yRight = Math.max(c.yRange[0], this.yRight - stepY);
          moved = true;
        }
        if (this.keysDown.has("ArrowLeft") || this.keysDown.has("a")) {
          this.yLeft = Math.min(c.yRange[1], this.yLeft + stepY);
          this.yRight = Math.max(c.yRange[0], this.yRight - stepY);
          moved = true;
        }
        if (this.keysDown.has("ArrowRight") || this.keysDown.has("d")) {
          this.yLeft = Math.max(c.yRange[0], this.yLeft - stepY);
          this.yRight = Math.min(c.yRange[1], this.yRight + stepY);
          moved = true;
        }
        if (moved) {
          const prevOpt = this.currentEval.isOptimal;
          this.recomputeEval();
          this.audio.playDragTick(this.currentEval.fitPct);
          if (prevOpt !== this.currentEval.isOptimal) {
            this.syncActionUI();
          }
        }
        this.pollGamepad(clampedDt);
        if (this.currentEval.isOptimal && !this.dragTarget) {
          this.optimalHoldTimer += clampedDt;
          if (this.optimalHoldTimer >= this.optimalHoldDuration) {
            this.lockTrendLine(false);
          }
        } else if (!this.currentEval.isOptimal) {
          this.optimalHoldTimer = Math.max(0, this.optimalHoldTimer - clampedDt * 2);
        }
      }
      this.syncTelemetryUI();
    }
    render() {
      const c = this.getCurrentCase();
      const { slope, intercept } = lineFromEndpoints(
        c.xRange[0],
        this.yLeft,
        c.xRange[1],
        this.yRight
      );
      renderMainScatterplot(this.mainCtx, this.mainWidth, this.mainHeight, {
        time: this.elapsed,
        caseDef: c,
        activePoints: this.getActivePoints(),
        outlierPoint: this.getOutlierPoint(),
        outlierActive: this.outlierActive,
        outlierQuarantined: this.outlierQuarantined,
        phase: this.phase,
        yLeft: this.yLeft,
        yRight: this.yRight,
        slope,
        intercept,
        ols: this.currentOls,
        evalRes: this.currentEval,
        showSquares: this.showSquares,
        hoverHandle: this.hoverHandle,
        dragTarget: this.dragTarget,
        optimalHoldProgress: Math.min(1, this.optimalHoldTimer / this.optimalHoldDuration),
        pulseWave: this.pulseWave,
        callouts: this.callouts,
        droughtHoverY: this.droughtHoverY,
        droughtEstimateY: this.droughtEstimateY,
        droughtRevealed: this.droughtRevealed,
        isTitleDemo: this.screen === "title"
      });
      renderResidualPlot(
        this.resCtx,
        this.resWidth,
        this.resHeight,
        c,
        this.currentEval,
        this.phase === "diagnose_residual"
      );
    }
    startLoop() {
      this.lastRafMs = performance.now();
      const tick = (now) => {
        const dt = (now - this.lastRafMs) / 1e3;
        this.lastRafMs = now;
        this.step(dt);
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }
    getStateSnapshot() {
      const c = this.getCurrentCase();
      const { slope, intercept } = lineFromEndpoints(
        c.xRange[0],
        this.yLeft,
        c.xRange[1],
        this.yRight
      );
      return {
        screen: this.screen,
        score: Math.round(this.score),
        highScore: Math.round(this.highScore),
        lives: this.lives,
        caseIndex: this.caseIndex,
        totalCases: CASES.length,
        caseTitle: c.title,
        phase: this.phase,
        timeRemaining: Math.round(this.timeRemaining * 10) / 10,
        streak: this.streak,
        multiplier: this.getMultiplier(),
        rank: getRankForScore(this.score),
        fitPct: Math.round(this.currentEval.fitPct * 10) / 10,
        isOptimal: this.currentEval.isOptimal,
        r: Math.round(this.currentOls.r * 1e3) / 1e3,
        ssr: Math.round(this.currentEval.ssr * 100) / 100,
        minSSR: Math.round(this.currentOls.minSSR * 100) / 100,
        slope: Math.round(slope * 1e3) / 1e3,
        intercept: Math.round(intercept * 1e3) / 1e3,
        outlierActive: this.outlierActive,
        outlierQuarantined: this.outlierQuarantined,
        showSquares: this.showSquares,
        muted: this.audio.isMuted(),
        player: {
          yLeft: this.yLeft,
          yRight: this.yRight
        }
      };
    }
    registerWindowHandle() {
      const self = this;
      window.game = {
        get state() {
          return self.getStateSnapshot();
        },
        sim(seconds) {
          const steps = Math.max(1, Math.round(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            self.step(dt);
          }
          self.render();
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
        },
        snapOptimal() {
          const c = self.getCurrentCase();
          self.yLeft = self.currentOls.slope * c.xRange[0] + self.currentOls.intercept;
          self.yRight = self.currentOls.slope * c.xRange[1] + self.currentOls.intercept;
          self.recomputeEval();
          self.syncTelemetryUI();
          self.syncActionUI();
          self.render();
        },
        startGame() {
          self.startGame();
        }
      };
    }
  };

  // src/main.ts
  function getEl(id) {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing required DOM element: #${id}`);
    return el;
  }
  async function boot() {
    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch {
      }
    }
    const audio = new LabAudio();
    void audio.init();
    const game = new ResidualDetectiveGame(
      {
        titleOverlay: getEl("title-overlay"),
        startBtn: getEl("start-btn"),
        titleBestScore: getEl("title-best-score"),
        summaryOverlay: getEl("summary-overlay"),
        summaryBadge: getEl("summary-badge"),
        summaryTitle: getEl("summary-title"),
        summaryBody: getEl("summary-body"),
        summaryStats: getEl("summary-stats"),
        summaryNextBtn: getEl("summary-next-btn"),
        gameoverOverlay: getEl("gameover-overlay"),
        gameoverRank: getEl("gameover-rank"),
        gameoverScore: getEl("gameover-score"),
        gameoverBest: getEl("gameover-best"),
        gameoverStats: getEl("gameover-stats"),
        restartBtn: getEl("restart-btn"),
        hudCaseBadge: getEl("hud-case-badge"),
        hudCaseTitle: getEl("hud-case-title"),
        hudTimer: getEl("hud-timer"),
        hudStreak: getEl("hud-streak"),
        hudScore: getEl("hud-score"),
        hudRank: getEl("hud-rank"),
        muteBtn: getEl("mute-btn"),
        mainCanvas: getEl("main-canvas"),
        residualCanvas: getEl("residual-canvas"),
        rValue: getEl("r-value"),
        rStrength: getEl("r-strength"),
        rNeedle: getEl("r-needle"),
        ssrValue: getEl("ssr-value"),
        fitPctValue: getEl("fit-pct-value"),
        fitBarFill: getEl("fit-bar-fill"),
        eqValue: getEl("eq-value"),
        residualBadge: getEl("residual-badge"),
        actionPrompt: getEl("action-prompt"),
        actionButtons: getEl("action-buttons")
      },
      audio
    );
    game.startLoop();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => void boot());
  } else {
    void boot();
  }
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvY2FzZXMudHMiLCAiLi4vc3JjL21hdGgudHMiLCAiLi4vc3JjL3JlbmRlcmVyLnRzIiwgIi4uL3NyYy9nYW1lLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmV4cG9ydCBjbGFzcyBMYWJBdWRpbyB7XG4gIHByaXZhdGUgbWdyOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgYmdtTG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGxhc3REcmFnVGlja01zID0gMDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLm1nciA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4yOCxcbiAgICAgIHNmeFZvbHVtZTogMC42LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdyZXNpZHVhbF9kZXRlY3RpdmVfbXV0ZWQnLFxuICAgICAgZGVmYXVsdFNmeE1pbkdhcE1zOiAzNSxcbiAgICB9KTtcbiAgfVxuXG4gIGFzeW5jIGluaXQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IHRoaXMubWdyLmxvYWQoeyBiZ206ICdhc3NldHMvYXVkaW8vbGFiX2JnbS5tcDMnIH0pO1xuICAgICAgdGhpcy5iZ21Mb2FkZWQgPSByZXMubG9hZGVkLmluY2x1ZGVzKCdiZ20nKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHRoaXMuYmdtTG9hZGVkID0gZmFsc2U7XG4gICAgfVxuICB9XG5cbiAgdW5sb2NrQW5kU3RhcnRCZ20oKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IudW5sb2NrKCk7XG4gICAgaWYgKHRoaXMuYmdtTG9hZGVkICYmICF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLm1nci5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yOCwgZmFkZU1zOiA2MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICB0aGlzLm1nci51bmxvY2soKTtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMubWdyLnRvZ2dsZU11dGUoKTtcbiAgICBpZiAoIW11dGVkICYmIHRoaXMuYmdtTG9hZGVkICYmICF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLm1nci5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yOCwgZmFkZU1zOiA0MDAgfSk7XG4gICAgfVxuICAgIHJldHVybiBtdXRlZDtcbiAgfVxuXG4gIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMubWdyLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgcGxheVRvbmUoXG4gICAgZnJlcTogbnVtYmVyLFxuICAgIGR1cmF0aW9uOiBudW1iZXIsXG4gICAgdHlwZTogT3NjaWxsYXRvclR5cGUgPSAnc2luZScsXG4gICAgZ2FpblBlYWsgPSAwLjE0LFxuICAgIGZyZXFFbmQ/OiBudW1iZXIsXG4gICAgZGVsYXkgPSAwLFxuICApOiB2b2lkIHtcbiAgICBpZiAodGhpcy5tZ3IuaXNNdXRlZCgpKSByZXR1cm47XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tZ3IuY29udGV4dDtcbiAgICBjb25zdCBkZXN0ID0gdGhpcy5tZ3Iuc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhZGVzdCkgcmV0dXJuO1xuXG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lICsgZGVsYXk7XG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9IHR5cGU7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmcmVxLCBub3cpO1xuICAgIGlmIChmcmVxRW5kICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZShNYXRoLm1heCgyMCwgZnJlcUVuZCksIG5vdyArIGR1cmF0aW9uKTtcbiAgICB9XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDAxLCBub3cpO1xuICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZShnYWluUGVhaywgbm93ICsgMC4wMTIpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAwMSwgbm93ICsgZHVyYXRpb24pO1xuXG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KGRlc3QpO1xuICAgIG9zYy5zdGFydChub3cpO1xuICAgIG9zYy5zdG9wKG5vdyArIGR1cmF0aW9uICsgMC4wMik7XG4gIH1cblxuICBwbGF5RHJhZ1RpY2soZml0UGN0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBub3cgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICBpZiAobm93IC0gdGhpcy5sYXN0RHJhZ1RpY2tNcyA8IDU1KSByZXR1cm47XG4gICAgdGhpcy5sYXN0RHJhZ1RpY2tNcyA9IG5vdztcbiAgICAvLyBQaXRjaCByaXNlcyBzbW9vdGhseSBhcyBmaXQgcXVhbGl0eSBpbXByb3ZlcyB0b3dhcmQgMTAwJVxuICAgIGNvbnN0IHQgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCBmaXRQY3QgLyAxMDApKTtcbiAgICBjb25zdCBmcmVxID0gMjIwICsgdCAqIDQ0MDtcbiAgICB0aGlzLnBsYXlUb25lKGZyZXEsIDAuMDQ1LCAndHJpYW5nbGUnLCAwLjA2LCBmcmVxICogMS4wNCk7XG4gIH1cblxuICBwbGF5T3B0aW1hbFB1bHNlKCk6IHZvaWQge1xuICAgIC8vIEVuZXJnZXRpYyBlbWVyYWxkIGhhcm1vbmljIGNob3JkIGFycGVnZ2lvXG4gICAgY29uc3Qgbm90ZXMgPSBbNTIzLjI1LCA2NTkuMjUsIDc4My45OSwgMTA0Ni41XTtcbiAgICBub3Rlcy5mb3JFYWNoKChmLCBpZHgpID0+IHtcbiAgICAgIHRoaXMucGxheVRvbmUoZiwgMC4zNCwgJ3NpbmUnLCAwLjE0LCBmICogMS4wMSwgaWR4ICogMC4wNTUpO1xuICAgIH0pO1xuICAgIHRoaXMucGxheVRvbmUoMjYxLjYzLCAwLjQ1LCAndHJpYW5nbGUnLCAwLjExLCAyNjEuNjMsIDApO1xuICB9XG5cbiAgcGxheUNsaWNrKCk6IHZvaWQge1xuICAgIHRoaXMucGxheVRvbmUoNjIwLCAwLjA1NSwgJ3NpbmUnLCAwLjA5LCA0ODApO1xuICB9XG5cbiAgcGxheU91dGxpZXJUb2dnbGUoYWN0aXZlOiBib29sZWFuKTogdm9pZCB7XG4gICAgaWYgKGFjdGl2ZSkge1xuICAgICAgdGhpcy5wbGF5VG9uZSgzMDAsIDAuMTIsICdzYXd0b290aCcsIDAuMDgsIDQ2MCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMucGxheVRvbmUoNDgwLCAwLjE0LCAndHJpYW5nbGUnLCAwLjA5LCAyNjApO1xuICAgIH1cbiAgfVxuXG4gIHBsYXlEcm91Z2h0QWxlcnQoKTogdm9pZCB7XG4gICAgLy8gUmFkYXIgc29uYXIgcGluZ1xuICAgIHRoaXMucGxheVRvbmUoODgwLCAwLjIyLCAnc2luZScsIDAuMTIsIDg4MCwgMCk7XG4gICAgdGhpcy5wbGF5VG9uZSg2NjAsIDAuMjYsICdzaW5lJywgMC4xMSwgNjYwLCAwLjE0KTtcbiAgfVxuXG4gIHBsYXlDb3JyZWN0KCk6IHZvaWQge1xuICAgIHRoaXMucGxheVRvbmUoNTg3LjMzLCAwLjE0LCAnc2luZScsIDAuMTQsIDU4Ny4zMywgMCk7XG4gICAgdGhpcy5wbGF5VG9uZSg4ODAsIDAuMjgsICdzaW5lJywgMC4xNiwgODgwLCAwLjA5KTtcbiAgfVxuXG4gIHBsYXlJbmNvcnJlY3QoKTogdm9pZCB7XG4gICAgdGhpcy5wbGF5VG9uZSgyMTAsIDAuMTgsICdzYXd0b290aCcsIDAuMTEsIDE1NSwgMCk7XG4gICAgdGhpcy5wbGF5VG9uZSgxNTUsIDAuMjQsICdzYXd0b290aCcsIDAuMTEsIDEyNSwgMC4xMik7XG4gIH1cblxuICBwbGF5Q2FzZUNvbXBsZXRlKCk6IHZvaWQge1xuICAgIGNvbnN0IGNob3JkID0gWzQ0MCwgNTU0LjM3LCA2NTkuMjUsIDg4MF07XG4gICAgY2hvcmQuZm9yRWFjaCgoZiwgaSkgPT4ge1xuICAgICAgdGhpcy5wbGF5VG9uZShmLCAwLjM4LCAndHJpYW5nbGUnLCAwLjEyLCBmLCBpICogMC4wNyk7XG4gICAgfSk7XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7IENhc2VEZWZpbml0aW9uIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBDQVNFUzogQ2FzZURlZmluaXRpb25bXSA9IFtcbiAge1xuICAgIGlkOiAnY29yYWwtYmxlYWNoaW5nJyxcbiAgICBudW1iZXI6IDEsXG4gICAgdGl0bGU6ICdDT1JBTCBUSEVSTUFMIFNUUkVTUycsXG4gICAgY2F0ZWdvcnk6ICdDTElNQVRFJyxcbiAgICBzdWJ0aXRsZTogJ1BhY2lmaWMgUmVlZiBTdXJ2ZXkgXHUwMEI3IFNlYSBTdXJmYWNlIFRlbXAgdnMuIEJsZWFjaGluZycsXG4gICAgeExhYmVsOiAnVGVtcCBBbm9tYWx5JyxcbiAgICB4VW5pdDogJ1x1MDBCMEMnLFxuICAgIHlMYWJlbDogJ0JsZWFjaGluZycsXG4gICAgeVVuaXQ6ICclJyxcbiAgICB4UmFuZ2U6IFswLjIsIDIuNF0sXG4gICAgeVJhbmdlOiBbMCwgMTAwXSxcbiAgICBwb2ludHM6IFtcbiAgICAgIHsgaWQ6IDEsIHg6IDAuMzUsIHk6IDEyIH0sXG4gICAgICB7IGlkOiAyLCB4OiAwLjUyLCB5OiAyMiB9LFxuICAgICAgeyBpZDogMywgeDogMC42OCwgeTogMTkgfSxcbiAgICAgIHsgaWQ6IDQsIHg6IDAuODUsIHk6IDMxIH0sXG4gICAgICB7IGlkOiA1LCB4OiAxLjAyLCB5OiAzOCB9LFxuICAgICAgeyBpZDogNiwgeDogMS4xOCwgeTogNDIgfSxcbiAgICAgIHsgaWQ6IDcsIHg6IDEuMzIsIHk6IDUxIH0sXG4gICAgICB7IGlkOiA4LCB4OiAxLjUwLCB5OiA1NCB9LFxuICAgICAgeyBpZDogOSwgeDogMS42NiwgeTogNjUgfSxcbiAgICAgIHsgaWQ6IDEwLCB4OiAxLjg0LCB5OiA2OSB9LFxuICAgICAgeyBpZDogMTEsIHg6IDIuMDIsIHk6IDc4IH0sXG4gICAgICB7IGlkOiAxMiwgeDogMi4yMiwgeTogODQgfSxcbiAgICBdLFxuICAgIGluaXRpYWxMaW5lOiB7IHlMZWZ0OiA1NSwgeVJpZ2h0OiAzNSB9LFxuICAgIHJlc2lkdWFsUGF0dGVybjogJ2xpbmVhcicsXG4gICAgcmVzaWR1YWxFeHBsYW5hdGlvbjpcbiAgICAgICdSZXNpZHVhbHMgc2NhdHRlciByYW5kb21seSBhYm92ZSBhbmQgYmVsb3cgemVybyB3aXRoIG5vIGN1cnZlIFx1MjAxNCBhIGxpbmVhciBtb2RlbCBmaXRzIHdlbGwuJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnc3ByaW50LXN0cmlkZScsXG4gICAgbnVtYmVyOiAyLFxuICAgIHRpdGxlOiAnU1BSSU5UIFNUUklERSBNRUNIQU5JQ1MnLFxuICAgIGNhdGVnb3J5OiAnU1BPUlRTJyxcbiAgICBzdWJ0aXRsZTogJ1RyYWNrIEJpb21lY2hhbmljcyBcdTAwQjcgU3RyaWRlIFJhdGUgdnMuIFRvcCBWZWxvY2l0eScsXG4gICAgeExhYmVsOiAnU3RyaWRlIFJhdGUnLFxuICAgIHhVbml0OiAnSHonLFxuICAgIHlMYWJlbDogJ1ZlbG9jaXR5JyxcbiAgICB5VW5pdDogJ20vcycsXG4gICAgeFJhbmdlOiBbMy40LCA0LjhdLFxuICAgIHlSYW5nZTogWzYuOCwgMTEuNF0sXG4gICAgcG9pbnRzOiBbXG4gICAgICB7IGlkOiAxLCB4OiAzLjUyLCB5OiA3LjQ1IH0sXG4gICAgICB7IGlkOiAyLCB4OiAzLjY0LCB5OiA3LjkwIH0sXG4gICAgICB7IGlkOiAzLCB4OiAzLjc0LCB5OiA3LjgyIH0sXG4gICAgICB7IGlkOiA0LCB4OiAzLjg2LCB5OiA4LjQyIH0sXG4gICAgICB7IGlkOiA1LCB4OiAzLjk2LCB5OiA4LjU1IH0sXG4gICAgICB7IGlkOiA2LCB4OiA0LjA1LCB5OiA4Ljk1IH0sXG4gICAgICB7IGlkOiA3LCB4OiA0LjI2LCB5OiA5LjM1IH0sXG4gICAgICB7IGlkOiA4LCB4OiA0LjM2LCB5OiA5Ljc1IH0sXG4gICAgICB7IGlkOiA5LCB4OiA0LjQ2LCB5OiA5Ljg1IH0sXG4gICAgICB7IGlkOiAxMCwgeDogNC41OCwgeTogMTAuMzUgfSxcbiAgICAgIHsgaWQ6IDExLCB4OiA0LjY4LCB5OiAxMC42MiB9LFxuICAgIF0sXG4gICAgaW5pdGlhbExpbmU6IHsgeUxlZnQ6IDkuOCwgeVJpZ2h0OiA4LjEgfSxcbiAgICByZXNpZHVhbFBhdHRlcm46ICdsaW5lYXInLFxuICAgIHJlc2lkdWFsRXhwbGFuYXRpb246XG4gICAgICAnQmFsYW5jZWQgcmFuZG9tIHJlc2lkdWFscyBjb25maXJtIGEgc3RlYWR5IGxpbmVhciBnYWluIGluIHNwcmludCB2ZWxvY2l0eSBwZXIgc3RyaWRlIEh6LicsXG4gICAgZGF0YURyb3VnaHQ6IHtcbiAgICAgIHg6IDQuMTUsXG4gICAgICB0cnVlWTogOS4xNSxcbiAgICAgIHByb21wdDogJ1NFTlNPUiBEUk9QT1VUIEFUIDQuMTUgSHogXHUyMDE0IFRhcCB0aGUgZ3JhcGggdG8gaW50ZXJwb2xhdGUgbWlzc2luZyBzcHJpbnQgdmVsb2NpdHkuJyxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6ICdhcmN0aWMtc2VhLWljZScsXG4gICAgbnVtYmVyOiAzLFxuICAgIHRpdGxlOiAnQVJDVElDIFNFQSBJQ0UgREVDTElORScsXG4gICAgY2F0ZWdvcnk6ICdDTElNQVRFJyxcbiAgICBzdWJ0aXRsZTogJ1NhdGVsbGl0ZSBQb2xhciBMb2cgXHUwMEI3IFllYXJzIFNpbmNlIDE5ODAgdnMuIEljZSBFeHRlbnQnLFxuICAgIHhMYWJlbDogJ1llYXJzIFNpbmNlIDE5ODAnLFxuICAgIHhVbml0OiAneXInLFxuICAgIHlMYWJlbDogJ0ljZSBFeHRlbnQnLFxuICAgIHlVbml0OiAnTSBrbVx1MDBCMicsXG4gICAgeFJhbmdlOiBbMCwgNDZdLFxuICAgIHlSYW5nZTogWzIuNSwgOC4yXSxcbiAgICAvLyBBY2NlbGVyYXRpbmcgZG93bndhcmQgY3VydmUgKGFyY2gtc2hhcGVkIHJlc2lkdWFscyB3aGVuIGZpdCB3aXRoIGEgbGluZSEpXG4gICAgcG9pbnRzOiBbXG4gICAgICB7IGlkOiAxLCB4OiAyLCB5OiA3LjM1IH0sXG4gICAgICB7IGlkOiAyLCB4OiA2LCB5OiA3LjQ1IH0sXG4gICAgICB7IGlkOiAzLCB4OiAxMCwgeTogNy4zMCB9LFxuICAgICAgeyBpZDogNCwgeDogMTQsIHk6IDcuMTUgfSxcbiAgICAgIHsgaWQ6IDUsIHg6IDE4LCB5OiA2Ljg1IH0sXG4gICAgICB7IGlkOiA2LCB4OiAyMiwgeTogNi40NSB9LFxuICAgICAgeyBpZDogNywgeDogMjYsIHk6IDUuOTUgfSxcbiAgICAgIHsgaWQ6IDgsIHg6IDMwLCB5OiA1LjM1IH0sXG4gICAgICB7IGlkOiA5LCB4OiAzNCwgeTogNC43NSB9LFxuICAgICAgeyBpZDogMTAsIHg6IDM4LCB5OiA0LjEwIH0sXG4gICAgICB7IGlkOiAxMSwgeDogNDIsIHk6IDMuMzUgfSxcbiAgICBdLFxuICAgIGluaXRpYWxMaW5lOiB7IHlMZWZ0OiA0LjYsIHlSaWdodDogNi40IH0sXG4gICAgcmVzaWR1YWxQYXR0ZXJuOiAnbm9ubGluZWFyJyxcbiAgICByZXNpZHVhbEV4cGxhbmF0aW9uOlxuICAgICAgJ0FyY2gtc2hhcGVkIHJlc2lkdWFscyAobmVnYXRpdmUgYXQgZW5kcywgcG9zaXRpdmUgaW4gbWlkZGxlKSBleHBvc2UgYW4gYWNjZWxlcmF0aW5nIG5vbmxpbmVhciBkcm9wIScsXG4gICAgZXh0cmFwb2xhdGlvbjoge1xuICAgICAgcXVlcnlYOiA4NSxcbiAgICAgIHByZWRpY3RlZExhYmVsOiAnWWVhciArODUgKDIwNjUpIFx1MjE5MiAtMC45IE0ga21cdTAwQjInLFxuICAgICAgcXVlc3Rpb246XG4gICAgICAgICdBIGxpbmVhciBmb3JlY2FzdCBhdCBZZWFyICs4NSAoMjA2NSkgcHJlZGljdHMgLTAuOSBNIGttXHUwMEIyIG9mIGljZS4gSG93IHJlbGlhYmxlIGlzIHRoaXMgcHJlZGljdGlvbj8nLFxuICAgICAgaXNSZWNrbGVzczogdHJ1ZSxcbiAgICAgIGV4cGxhbmF0aW9uOlxuICAgICAgICAnWWVhciArODUgaXMgZmFyIG91dHNpZGUgdGhlIFswLCA0Nl0gZG9tYWluIGFuZCBwcm9kdWNlcyBhbiBpbXBvc3NpYmxlIG5lZ2F0aXZlIGljZSBhcmVhIFx1MjAxNCBjbGFzc2ljIHJlY2tsZXNzIGV4dHJhcG9sYXRpb24hJyxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6ICdwaXRjaC1zcGluLWxhYicsXG4gICAgbnVtYmVyOiA0LFxuICAgIHRpdGxlOiAnRkFTVEJBTEwgU1BJTiBBTk9NQUxZJyxcbiAgICBjYXRlZ29yeTogJ1NQT1JUUycsXG4gICAgc3VidGl0bGU6ICdQaXRjaCBUcmFja2luZyBSYWRhciBcdTAwQjcgVmVsb2NpdHkgdnMuIFNwaW4gUmF0ZScsXG4gICAgeExhYmVsOiAnUGl0Y2ggU3BlZWQnLFxuICAgIHhVbml0OiAnbXBoJyxcbiAgICB5TGFiZWw6ICdTcGluIFJhdGUnLFxuICAgIHlVbml0OiAncnBtJyxcbiAgICB4UmFuZ2U6IFs4NSwgMTA1XSxcbiAgICB5UmFuZ2U6IFsxNzAwLCAyNzUwXSxcbiAgICBwb2ludHM6IFtcbiAgICAgIHsgaWQ6IDEsIHg6IDg2LjUsIHk6IDIwMTAgfSxcbiAgICAgIHsgaWQ6IDIsIHg6IDg4LjAsIHk6IDIwODUgfSxcbiAgICAgIHsgaWQ6IDMsIHg6IDg5LjQsIHk6IDIxMTAgfSxcbiAgICAgIHsgaWQ6IDQsIHg6IDkwLjgsIHk6IDIxODAgfSxcbiAgICAgIHsgaWQ6IDUsIHg6IDkyLjIsIHk6IDIyNDAgfSxcbiAgICAgIHsgaWQ6IDYsIHg6IDkzLjUsIHk6IDIyNzUgfSxcbiAgICAgIHsgaWQ6IDcsIHg6IDk1LjAsIHk6IDIzNTAgfSxcbiAgICAgIHsgaWQ6IDgsIHg6IDk2LjQsIHk6IDI0MTAgfSxcbiAgICAgIHsgaWQ6IDksIHg6IDk3LjgsIHk6IDI0NTAgfSxcbiAgICAgIHsgaWQ6IDEwLCB4OiA5OS4yLCB5OiAyNTI1IH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAxMSxcbiAgICAgICAgeDogMTAzLjYsXG4gICAgICAgIHk6IDE4MTAsXG4gICAgICAgIGlzT3V0bGllcjogdHJ1ZSxcbiAgICAgICAgbGFiZWw6ICdISUdILUxFVkVSQUdFIE9VVExJRVInLFxuICAgICAgfSxcbiAgICBdLFxuICAgIGluaXRpYWxMaW5lOiB7IHlMZWZ0OiAyNDUwLCB5UmlnaHQ6IDIwNTAgfSxcbiAgICByZXNpZHVhbFBhdHRlcm46ICdsaW5lYXInLFxuICAgIHJlc2lkdWFsRXhwbGFuYXRpb246XG4gICAgICAnT25jZSB0aGUgaGlnaC1sZXZlcmFnZSBrbnVja2xlLWRyb3BwZXIgb3V0bGllciBpcyBxdWFyYW50aW5lZCwgdGhlIHJlbWFpbmluZyBwaXRjaGVzIGZvbGxvdyBhIGNsZWFuIGxpbmVhciB0cmVuZC4nLFxuICAgIGhhc091dGxpZXJMYWI6IHRydWUsXG4gICAgb3V0bGllckhpbnQ6XG4gICAgICAnRHJhZyBvciB0b2dnbGUgdGhlIG1hZ2VudGEgaGlnaC1sZXZlcmFnZSBwb2ludCB0byBvYnNlcnZlIGhvdyBpdCB5YW5rcyByIGFuZCBzbG9wZSBtLCB0aGVuIFFVQVJBTlRJTkUgaXQuJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnbWFyYXRob24taGVhdCcsXG4gICAgbnVtYmVyOiA1LFxuICAgIHRpdGxlOiAnTUFSQVRIT04gSEVBVCBGQVRJR1VFJyxcbiAgICBjYXRlZ29yeTogJ1NQT1JUUycsXG4gICAgc3VidGl0bGU6ICdFbmR1cmFuY2UgUGh5c2lvbG9neSBcdTAwQjcgUmFjZSBUZW1wIHZzLiBTbG93ZG93bicsXG4gICAgeExhYmVsOiAnUmFjZSBUZW1wJyxcbiAgICB4VW5pdDogJ1x1MDBCMEMnLFxuICAgIHlMYWJlbDogJ1Nsb3dkb3duJyxcbiAgICB5VW5pdDogJ21pbicsXG4gICAgeFJhbmdlOiBbNiwgMzRdLFxuICAgIHlSYW5nZTogWzAsIDMwXSxcbiAgICAvLyBVLXNoYXBlZCByZXNpZHVhbCBjdXJ2ZSAoY29udmV4IHVwd2FyZClcbiAgICBwb2ludHM6IFtcbiAgICAgIHsgaWQ6IDEsIHg6IDgsIHk6IDIuMiB9LFxuICAgICAgeyBpZDogMiwgeDogMTAuNSwgeTogMS44IH0sXG4gICAgICB7IGlkOiAzLCB4OiAxMywgeTogMi41IH0sXG4gICAgICB7IGlkOiA0LCB4OiAxNS41LCB5OiAzLjYgfSxcbiAgICAgIHsgaWQ6IDUsIHg6IDE4LCB5OiA1LjIgfSxcbiAgICAgIHsgaWQ6IDYsIHg6IDIyLjUsIHk6IDkuOCB9LFxuICAgICAgeyBpZDogNywgeDogMjUsIHk6IDEzLjQgfSxcbiAgICAgIHsgaWQ6IDgsIHg6IDI3LjUsIHk6IDE3LjYgfSxcbiAgICAgIHsgaWQ6IDksIHg6IDMwLCB5OiAyMi44IH0sXG4gICAgICB7IGlkOiAxMCwgeDogMzIsIHk6IDI3LjIgfSxcbiAgICBdLFxuICAgIGluaXRpYWxMaW5lOiB7IHlMZWZ0OiAxOCwgeVJpZ2h0OiA4IH0sXG4gICAgcmVzaWR1YWxQYXR0ZXJuOiAnbm9ubGluZWFyJyxcbiAgICByZXNpZHVhbEV4cGxhbmF0aW9uOlxuICAgICAgJ0NsZWFyIFUtc2hhcGVkIHJlc2lkdWFscyAocG9zaXRpdmUgYXQgZW5kcywgbmVnYXRpdmUgaW4gbWlkZGxlKSByZXZlYWwgbm9ubGluZWFyIGhlYXQtc3RyZXNzIGJ1aWxkdXAuJyxcbiAgICBkYXRhRHJvdWdodDoge1xuICAgICAgeDogMjAuNSxcbiAgICAgIHRydWVZOiA3LjUsXG4gICAgICBwcm9tcHQ6ICdURUxFTUVUUlkgR0FQIEFUIDIwLjVcdTAwQjBDIFx1MjAxNCBDbGljayB0aGUgcGxvdCB0byBlc3RpbWF0ZSBtaXNzaW5nIHNsb3dkb3duIHRpbWUuJyxcbiAgICB9LFxuICAgIGV4dHJhcG9sYXRpb246IHtcbiAgICAgIHF1ZXJ5WDogNTIsXG4gICAgICBwcmVkaWN0ZWRMYWJlbDogJzUyXHUwMEIwQyBGb3JlY2FzdCBcdTIxOTIgKzQ0IG1pbicsXG4gICAgICBxdWVzdGlvbjpcbiAgICAgICAgJ1VzaW5nIHRoZSBsaW5lYXIgZml0IHRvIHByZWRpY3QgbWFyYXRob24gc2xvd2Rvd24gYXQgNTJcdTAwQjBDIChmYXIgYmV5b25kIG9ic2VydmVkIHJhY2UgdGVtcHMpOicsXG4gICAgICBpc1JlY2tsZXNzOiB0cnVlLFxuICAgICAgZXhwbGFuYXRpb246XG4gICAgICAgICdFeHRyYXBvbGF0aW5nIGEgbGluZWFyIGxpbmUgdG8gNTJcdTAwQjBDIGlnbm9yZXMgYm90aCB0aGUgZXh0cmVtZSBkb21haW4gZ2FwIGFuZCB0aGUgYWNjZWxlcmF0aW5nIGhlYXQgY3VydmUhJyxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6ICd3aW5kLXR1cmJpbmUtZ2FsZScsXG4gICAgbnVtYmVyOiA2LFxuICAgIHRpdGxlOiAnT0ZGU0hPUkUgV0lORCBPVVRQVVQnLFxuICAgIGNhdGVnb3J5OiAnQ0xJTUFURScsXG4gICAgc3VidGl0bGU6ICdOb3J0aCBTZWEgR3JpZCBcdTAwQjcgV2luZCBTcGVlZCB2cy4gVHVyYmluZSBPdXRwdXQnLFxuICAgIHhMYWJlbDogJ1dpbmQgU3BlZWQnLFxuICAgIHhVbml0OiAnbS9zJyxcbiAgICB5TGFiZWw6ICdPdXRwdXQnLFxuICAgIHlVbml0OiAnTVdoJyxcbiAgICB4UmFuZ2U6IFszLjUsIDE2LjVdLFxuICAgIHlSYW5nZTogWzAsIDk1XSxcbiAgICBwb2ludHM6IFtcbiAgICAgIHsgaWQ6IDEsIHg6IDQuNSwgeTogMTQgfSxcbiAgICAgIHsgaWQ6IDIsIHg6IDUuNCwgeTogMjIgfSxcbiAgICAgIHsgaWQ6IDMsIHg6IDYuMywgeTogMjcgfSxcbiAgICAgIHsgaWQ6IDQsIHg6IDcuMiwgeTogMzYgfSxcbiAgICAgIHsgaWQ6IDUsIHg6IDguMSwgeTogNDEgfSxcbiAgICAgIHsgaWQ6IDYsIHg6IDkuMCwgeTogNTAgfSxcbiAgICAgIHsgaWQ6IDcsIHg6IDEwLjgsIHk6IDYzIH0sXG4gICAgICB7IGlkOiA4LCB4OiAxMS43LCB5OiA3MSB9LFxuICAgICAgeyBpZDogOSwgeDogMTIuNiwgeTogNzYgfSxcbiAgICAgIHsgaWQ6IDEwLCB4OiAxMy41LCB5OiA4NCB9LFxuICAgICAge1xuICAgICAgICBpZDogMTEsXG4gICAgICAgIHg6IDE1LjYsXG4gICAgICAgIHk6IDExLFxuICAgICAgICBpc091dGxpZXI6IHRydWUsXG4gICAgICAgIGxhYmVsOiAnU1RPUk0gQ1VULU9VVCBPVVRMSUVSJyxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBpbml0aWFsTGluZTogeyB5TGVmdDogNzAsIHlSaWdodDogMjUgfSxcbiAgICByZXNpZHVhbFBhdHRlcm46ICdsaW5lYXInLFxuICAgIHJlc2lkdWFsRXhwbGFuYXRpb246XG4gICAgICAnQWZ0ZXIgaXNvbGF0aW5nIHRoZSBzdG9ybSBjdXQtb3V0IHNodXRkb3duIGV2ZW50LCB0dXJiaW5lIG91dHB1dCBzY2FsZXMgbGluZWFybHkgYWNyb3NzIG9wZXJhdGluZyB3aW5kIHNwZWVkcy4nLFxuICAgIGhhc091dGxpZXJMYWI6IHRydWUsXG4gICAgb3V0bGllckhpbnQ6XG4gICAgICAnQSBnYWxlIGZvcmNlZCBhdXRvbWF0aWMgdHVyYmluZSBzaHV0ZG93biBhdCAxNS42IG0vcy4gRHJhZy90b2dnbGUgaXQgdG8gc2VlIHRoZSBsZXZlcmFnZSBlZmZlY3QsIHRoZW4gUVVBUkFOVElORS4nLFxuICAgIGRhdGFEcm91Z2h0OiB7XG4gICAgICB4OiA5LjksXG4gICAgICB0cnVlWTogNTYuNSxcbiAgICAgIHByb21wdDogJ0JVT1kgRFJPUE9VVCBBVCA5LjkgbS9zIFx1MjAxNCBQbGFjZSB5b3VyIGludGVycG9sYXRlZCB0dXJiaW5lIG91dHB1dCBlc3RpbWF0ZS4nLFxuICAgIH0sXG4gIH0sXG5dO1xuIiwgImltcG9ydCB0eXBlIHsgRGF0YVBvaW50LCBMaW5lRXZhbCwgT0xTUmVzdWx0IH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlT0xTKHBvaW50czogRGF0YVBvaW50W10pOiBPTFNSZXN1bHQge1xuICBjb25zdCBuID0gcG9pbnRzLmxlbmd0aDtcbiAgaWYgKG4gPCAyKSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNsb3BlOiAwLFxuICAgICAgaW50ZXJjZXB0OiBuID09PSAxID8gcG9pbnRzWzBdLnkgOiAwLFxuICAgICAgcjogMCxcbiAgICAgIHIyOiAwLFxuICAgICAgbWluU1NSOiAwLFxuICAgICAgc3N0OiAwLFxuICAgICAgbWVhblg6IG4gPT09IDEgPyBwb2ludHNbMF0ueCA6IDAsXG4gICAgICBtZWFuWTogbiA9PT0gMSA/IHBvaW50c1swXS55IDogMCxcbiAgICB9O1xuICB9XG5cbiAgbGV0IHN1bVggPSAwO1xuICBsZXQgc3VtWSA9IDA7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgbjsgaSsrKSB7XG4gICAgc3VtWCArPSBwb2ludHNbaV0ueDtcbiAgICBzdW1ZICs9IHBvaW50c1tpXS55O1xuICB9XG4gIGNvbnN0IG1lYW5YID0gc3VtWCAvIG47XG4gIGNvbnN0IG1lYW5ZID0gc3VtWSAvIG47XG5cbiAgbGV0IHN4eCA9IDA7XG4gIGxldCBzeXkgPSAwO1xuICBsZXQgc3h5ID0gMDtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIHtcbiAgICBjb25zdCBkeCA9IHBvaW50c1tpXS54IC0gbWVhblg7XG4gICAgY29uc3QgZHkgPSBwb2ludHNbaV0ueSAtIG1lYW5ZO1xuICAgIHN4eCArPSBkeCAqIGR4O1xuICAgIHN5eSArPSBkeSAqIGR5O1xuICAgIHN4eSArPSBkeCAqIGR5O1xuICB9XG5cbiAgY29uc3Qgc2xvcGUgPSBzeHggPiAxZS0xMiA/IHN4eSAvIHN4eCA6IDA7XG4gIGNvbnN0IGludGVyY2VwdCA9IG1lYW5ZIC0gc2xvcGUgKiBtZWFuWDtcbiAgY29uc3QgZGVub20gPSBNYXRoLnNxcnQoc3h4ICogc3l5KTtcbiAgY29uc3QgciA9IGRlbm9tID4gMWUtMTIgPyBNYXRoLm1heCgtMSwgTWF0aC5taW4oMSwgc3h5IC8gZGVub20pKSA6IDA7XG5cbiAgbGV0IG1pblNTUiA9IDA7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgbjsgaSsrKSB7XG4gICAgY29uc3QgcHJlZCA9IHNsb3BlICogcG9pbnRzW2ldLnggKyBpbnRlcmNlcHQ7XG4gICAgY29uc3QgZXJyID0gcG9pbnRzW2ldLnkgLSBwcmVkO1xuICAgIG1pblNTUiArPSBlcnIgKiBlcnI7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIHNsb3BlLFxuICAgIGludGVyY2VwdCxcbiAgICByLFxuICAgIHIyOiByICogcixcbiAgICBtaW5TU1IsXG4gICAgc3N0OiBzeXksXG4gICAgbWVhblgsXG4gICAgbWVhblksXG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBsaW5lRnJvbUVuZHBvaW50cyhcbiAgeExlZnQ6IG51bWJlcixcbiAgeUxlZnQ6IG51bWJlcixcbiAgeFJpZ2h0OiBudW1iZXIsXG4gIHlSaWdodDogbnVtYmVyLFxuKTogeyBzbG9wZTogbnVtYmVyOyBpbnRlcmNlcHQ6IG51bWJlciB9IHtcbiAgY29uc3QgZHggPSB4UmlnaHQgLSB4TGVmdDtcbiAgY29uc3Qgc2xvcGUgPSBNYXRoLmFicyhkeCkgPiAxZS05ID8gKHlSaWdodCAtIHlMZWZ0KSAvIGR4IDogMDtcbiAgY29uc3QgaW50ZXJjZXB0ID0geUxlZnQgLSBzbG9wZSAqIHhMZWZ0O1xuICByZXR1cm4geyBzbG9wZSwgaW50ZXJjZXB0IH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBldmFsdWF0ZUxpbmUoXG4gIHBvaW50czogRGF0YVBvaW50W10sXG4gIHNsb3BlOiBudW1iZXIsXG4gIGludGVyY2VwdDogbnVtYmVyLFxuICBvbHM6IE9MU1Jlc3VsdCxcbik6IExpbmVFdmFsIHtcbiAgbGV0IHNzciA9IDA7XG4gIGNvbnN0IHJlc2lkdWFscyA9IHBvaW50cy5tYXAoKHB0KSA9PiB7XG4gICAgY29uc3QgeUhhdCA9IHNsb3BlICogcHQueCArIGludGVyY2VwdDtcbiAgICBjb25zdCByID0gcHQueSAtIHlIYXQ7XG4gICAgc3NyICs9IHIgKiByO1xuICAgIHJldHVybiB7IHg6IHB0LngsIHk6IHB0LnksIHlIYXQsIHIsIGlzT3V0bGllcjogcHQuaXNPdXRsaWVyIH07XG4gIH0pO1xuXG4gIGNvbnN0IGV4Y2VzcyA9IE1hdGgubWF4KDAsIHNzciAtIG9scy5taW5TU1IpO1xuICBjb25zdCBzY2FsZSA9IE1hdGgubWF4KG9scy5zc3QgKiAwLjY1LCBvbHMubWluU1NSICogNCwgMWUtNik7XG4gIGNvbnN0IGZpdFBjdCA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEwMCwgKDEwMCAvICgxICsgTWF0aC5wb3coZXhjZXNzIC8gc2NhbGUsIDAuNzIpKSkpKTtcblxuICAvLyBUaWdodCBidXQgZmFpciBvcHRpbWFsIHRvbGVyYW5jZSBmb3IgbW91c2UgJiB0b3VjaCBkcmFnZ2luZ1xuICBjb25zdCBvcHRpbWFsVGhyZXNob2xkID0gTWF0aC5tYXgob2xzLnNzdCAqIDAuMDE0LCBvbHMubWluU1NSICogMC4wODUpO1xuICBjb25zdCBpc09wdGltYWwgPSBleGNlc3MgPD0gb3B0aW1hbFRocmVzaG9sZDtcblxuICByZXR1cm4ge1xuICAgIHNzcixcbiAgICByZXNpZHVhbHMsXG4gICAgZml0UGN0OiBpc09wdGltYWwgPyBNYXRoLm1heChmaXRQY3QsIDk4LjApIDogTWF0aC5taW4oOTcuNCwgZml0UGN0KSxcbiAgICBpc09wdGltYWwsXG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXROdW1iZXIodmFsOiBudW1iZXIsIGRlY2ltYWxzID0gMik6IHN0cmluZyB7XG4gIGlmICghTnVtYmVyLmlzRmluaXRlKHZhbCkpIHJldHVybiAnMCc7XG4gIGlmIChNYXRoLmFicyh2YWwpID49IDEwMDApIHtcbiAgICByZXR1cm4gdmFsLnRvRml4ZWQoMCk7XG4gIH1cbiAgaWYgKE1hdGguYWJzKHZhbCkgPj0gMTAwKSB7XG4gICAgcmV0dXJuIHZhbC50b0ZpeGVkKE1hdGgubWluKDEsIGRlY2ltYWxzKSk7XG4gIH1cbiAgcmV0dXJuIHZhbC50b0ZpeGVkKGRlY2ltYWxzKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFJhbmtGb3JTY29yZShzY29yZTogbnVtYmVyKTogc3RyaW5nIHtcbiAgaWYgKHNjb3JlID49IDEyMDAwKSByZXR1cm4gJ0NISUVGIFNUQVRJU1RJQ0lBTiAoUyknO1xuICBpZiAoc2NvcmUgPj0gODUwMCkgcmV0dXJuICdMRUFEIE1PREVMRVIgKEEpJztcbiAgaWYgKHNjb3JlID49IDU1MDApIHJldHVybiAnUVVBTlQgU1BFQ0lBTElTVCAoQiknO1xuICBpZiAoc2NvcmUgPj0gMjgwMCkgcmV0dXJuICdEQVRBIERFVEVDVElWRSAoQyknO1xuICByZXR1cm4gJ0pVTklPUiBBTkFMWVNUJztcbn1cbiIsICJpbXBvcnQgdHlwZSB7XG4gIENhc2VEZWZpbml0aW9uLFxuICBDYXNlUGhhc2UsXG4gIERhdGFQb2ludCxcbiAgRmxvYXRpbmdDYWxsb3V0LFxuICBMaW5lRXZhbCxcbiAgT0xTUmVzdWx0LFxuICBQdWxzZVdhdmUsXG59IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHsgZm9ybWF0TnVtYmVyIH0gZnJvbSAnLi9tYXRoJztcblxuZXhwb3J0IGludGVyZmFjZSBQbG90UmVjdCB7XG4gIGxlZnQ6IG51bWJlcjtcbiAgdG9wOiBudW1iZXI7XG4gIHdpZHRoOiBudW1iZXI7XG4gIGhlaWdodDogbnVtYmVyO1xuICByaWdodDogbnVtYmVyO1xuICBib3R0b206IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNYWluUmVuZGVyUGFyYW1zIHtcbiAgdGltZTogbnVtYmVyO1xuICBjYXNlRGVmOiBDYXNlRGVmaW5pdGlvbjtcbiAgYWN0aXZlUG9pbnRzOiBEYXRhUG9pbnRbXTtcbiAgb3V0bGllclBvaW50OiBEYXRhUG9pbnQgfCBudWxsO1xuICBvdXRsaWVyQWN0aXZlOiBib29sZWFuO1xuICBvdXRsaWVyUXVhcmFudGluZWQ6IGJvb2xlYW47XG4gIHBoYXNlOiBDYXNlUGhhc2U7XG4gIHlMZWZ0OiBudW1iZXI7XG4gIHlSaWdodDogbnVtYmVyO1xuICBzbG9wZTogbnVtYmVyO1xuICBpbnRlcmNlcHQ6IG51bWJlcjtcbiAgb2xzOiBPTFNSZXN1bHQ7XG4gIGV2YWxSZXM6IExpbmVFdmFsO1xuICBzaG93U3F1YXJlczogYm9vbGVhbjtcbiAgaG92ZXJIYW5kbGU6ICdsZWZ0JyB8ICdyaWdodCcgfCAnbGluZScgfCAnb3V0bGllcicgfCBudWxsO1xuICBkcmFnVGFyZ2V0OiAnbGVmdCcgfCAncmlnaHQnIHwgJ2xpbmUnIHwgJ291dGxpZXInIHwgbnVsbDtcbiAgb3B0aW1hbEhvbGRQcm9ncmVzczogbnVtYmVyOyAvLyAwLi4xXG4gIHB1bHNlV2F2ZTogUHVsc2VXYXZlO1xuICBjYWxsb3V0czogRmxvYXRpbmdDYWxsb3V0W107XG4gIGRyb3VnaHRIb3Zlclk6IG51bWJlciB8IG51bGw7XG4gIGRyb3VnaHRFc3RpbWF0ZVk6IG51bWJlciB8IG51bGw7XG4gIGRyb3VnaHRSZXZlYWxlZDogYm9vbGVhbjtcbiAgaXNUaXRsZURlbW86IGJvb2xlYW47XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRNYWluUGxvdFJlY3Qod2lkdGg6IG51bWJlciwgaGVpZ2h0OiBudW1iZXIpOiBQbG90UmVjdCB7XG4gIGNvbnN0IHBhZExlZnQgPSB3aWR0aCA8IDUyMCA/IDQ4IDogNjI7XG4gIGNvbnN0IHBhZFJpZ2h0ID0gd2lkdGggPCA1MjAgPyAyMiA6IDMwO1xuICBjb25zdCBwYWRUb3AgPSB3aWR0aCA8IDUyMCA/IDIyIDogMjg7XG4gIGNvbnN0IHBhZEJvdHRvbSA9IHdpZHRoIDwgNTIwID8gMzggOiA0ODtcbiAgY29uc3QgdyA9IE1hdGgubWF4KDgwLCB3aWR0aCAtIHBhZExlZnQgLSBwYWRSaWdodCk7XG4gIGNvbnN0IGggPSBNYXRoLm1heCg4MCwgaGVpZ2h0IC0gcGFkVG9wIC0gcGFkQm90dG9tKTtcbiAgcmV0dXJuIHtcbiAgICBsZWZ0OiBwYWRMZWZ0LFxuICAgIHRvcDogcGFkVG9wLFxuICAgIHdpZHRoOiB3LFxuICAgIGhlaWdodDogaCxcbiAgICByaWdodDogcGFkTGVmdCArIHcsXG4gICAgYm90dG9tOiBwYWRUb3AgKyBoLFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZGF0YVRvUGl4ZWwoXG4gIHg6IG51bWJlcixcbiAgeTogbnVtYmVyLFxuICB4UmFuZ2U6IFtudW1iZXIsIG51bWJlcl0sXG4gIHlSYW5nZTogW251bWJlciwgbnVtYmVyXSxcbiAgcmVjdDogUGxvdFJlY3QsXG4pOiB7IHB4OiBudW1iZXI7IHB5OiBudW1iZXIgfSB7XG4gIGNvbnN0IHR4ID0gKHggLSB4UmFuZ2VbMF0pIC8gKHhSYW5nZVsxXSAtIHhSYW5nZVswXSk7XG4gIGNvbnN0IHR5ID0gKHkgLSB5UmFuZ2VbMF0pIC8gKHlSYW5nZVsxXSAtIHlSYW5nZVswXSk7XG4gIHJldHVybiB7XG4gICAgcHg6IHJlY3QubGVmdCArIHR4ICogcmVjdC53aWR0aCxcbiAgICBweTogcmVjdC5ib3R0b20gLSB0eSAqIHJlY3QuaGVpZ2h0LFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGl4ZWxUb0RhdGEoXG4gIHB4OiBudW1iZXIsXG4gIHB5OiBudW1iZXIsXG4gIHhSYW5nZTogW251bWJlciwgbnVtYmVyXSxcbiAgeVJhbmdlOiBbbnVtYmVyLCBudW1iZXJdLFxuICByZWN0OiBQbG90UmVjdCxcbik6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB7XG4gIGNvbnN0IHR4ID0gKHB4IC0gcmVjdC5sZWZ0KSAvIHJlY3Qud2lkdGg7XG4gIGNvbnN0IHR5ID0gKHJlY3QuYm90dG9tIC0gcHkpIC8gcmVjdC5oZWlnaHQ7XG4gIHJldHVybiB7XG4gICAgeDogeFJhbmdlWzBdICsgdHggKiAoeFJhbmdlWzFdIC0geFJhbmdlWzBdKSxcbiAgICB5OiB5UmFuZ2VbMF0gKyB0eSAqICh5UmFuZ2VbMV0gLSB5UmFuZ2VbMF0pLFxuICB9O1xufVxuXG5mdW5jdGlvbiBuaWNlVGlja3MobWluOiBudW1iZXIsIG1heDogbnVtYmVyLCBjb3VudDogbnVtYmVyKTogbnVtYmVyW10ge1xuICBjb25zdCBzcGFuID0gbWF4IC0gbWluO1xuICBpZiAoc3BhbiA8PSAwKSByZXR1cm4gW21pbl07XG4gIGNvbnN0IHJhd1N0ZXAgPSBzcGFuIC8gY291bnQ7XG4gIGNvbnN0IG1hZyA9IE1hdGgucG93KDEwLCBNYXRoLmZsb29yKE1hdGgubG9nMTAocmF3U3RlcCkpKTtcbiAgY29uc3Qgbm9ybSA9IHJhd1N0ZXAgLyBtYWc7XG4gIGxldCBzdGVwID0gbWFnO1xuICBpZiAobm9ybSA+IDUpIHN0ZXAgPSAxMCAqIG1hZztcbiAgZWxzZSBpZiAobm9ybSA+IDIpIHN0ZXAgPSA1ICogbWFnO1xuICBlbHNlIGlmIChub3JtID4gMSkgc3RlcCA9IDIgKiBtYWc7XG5cbiAgY29uc3QgZmlyc3QgPSBNYXRoLmNlaWwobWluIC8gc3RlcCkgKiBzdGVwO1xuICBjb25zdCB0aWNrczogbnVtYmVyW10gPSBbXTtcbiAgZm9yIChsZXQgdiA9IGZpcnN0OyB2IDw9IG1heCArIHN0ZXAgKiAwLjAwMTsgdiArPSBzdGVwKSB7XG4gICAgdGlja3MucHVzaChNYXRoLnJvdW5kKHYgKiAxZTYpIC8gMWU2KTtcbiAgfVxuICByZXR1cm4gdGlja3M7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZW5kZXJNYWluU2NhdHRlcnBsb3QoXG4gIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICB3aWR0aDogbnVtYmVyLFxuICBoZWlnaHQ6IG51bWJlcixcbiAgcDogTWFpblJlbmRlclBhcmFtcyxcbik6IHZvaWQge1xuICBjdHguc2F2ZSgpO1xuICBjdHguY2xlYXJSZWN0KDAsIDAsIHdpZHRoLCBoZWlnaHQpO1xuXG4gIC8vIENvbnNvbGUgYmFja2Ryb3AgZ3JhZGllbnRcbiAgY29uc3QgYmdHcmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KFxuICAgIHdpZHRoICogMC41LFxuICAgIGhlaWdodCAqIDAuNDUsXG4gICAgMjAsXG4gICAgd2lkdGggKiAwLjUsXG4gICAgaGVpZ2h0ICogMC41LFxuICAgIE1hdGgubWF4KHdpZHRoLCBoZWlnaHQpICogMC43OCxcbiAgKTtcbiAgYmdHcmFkLmFkZENvbG9yU3RvcCgwLCAnIzBmMWQzMycpO1xuICBiZ0dyYWQuYWRkQ29sb3JTdG9wKDEsICcjMDcwZTFhJyk7XG4gIGN0eC5maWxsU3R5bGUgPSBiZ0dyYWQ7XG4gIGN0eC5maWxsUmVjdCgwLCAwLCB3aWR0aCwgaGVpZ2h0KTtcblxuICBjb25zdCByZWN0ID0gZ2V0TWFpblBsb3RSZWN0KHdpZHRoLCBoZWlnaHQpO1xuICBjb25zdCBbeE1pbiwgeE1heF0gPSBwLmNhc2VEZWYueFJhbmdlO1xuICBjb25zdCBbeU1pbiwgeU1heF0gPSBwLmNhc2VEZWYueVJhbmdlO1xuXG4gIC8vIElubmVyIHBsb3QgYmFja2dyb3VuZFxuICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoNywgMTUsIDI4LCAwLjcyKSc7XG4gIGN0eC5maWxsUmVjdChyZWN0LmxlZnQsIHJlY3QudG9wLCByZWN0LndpZHRoLCByZWN0LmhlaWdodCk7XG5cbiAgLy8gU3VidGxlIHJhZGFyIHN3ZWVwIGJhbmRcbiAgY29uc3Qgc3dlZXBYID0gcmVjdC5sZWZ0ICsgKChwLnRpbWUgKiAwLjE0KSAlIDEpICogcmVjdC53aWR0aDtcbiAgY29uc3Qgc3dlZXBHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHN3ZWVwWCAtIDcwLCAwLCBzd2VlcFggKyAxMiwgMCk7XG4gIHN3ZWVwR3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMzQsIDIxMSwgMjM4LCAwKScpO1xuICBzd2VlcEdyYWQuYWRkQ29sb3JTdG9wKDAuODUsICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC4wNDUpJyk7XG4gIHN3ZWVwR3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMzQsIDIxMSwgMjM4LCAwKScpO1xuICBjdHguZmlsbFN0eWxlID0gc3dlZXBHcmFkO1xuICBjdHguZmlsbFJlY3QocmVjdC5sZWZ0LCByZWN0LnRvcCwgcmVjdC53aWR0aCwgcmVjdC5oZWlnaHQpO1xuXG4gIC8vIEdyaWRsaW5lcyAmIHRpY2tzXG4gIGNvbnN0IHhUaWNrcyA9IG5pY2VUaWNrcyh4TWluLCB4TWF4LCB3aWR0aCA8IDUyMCA/IDQgOiA2KTtcbiAgY29uc3QgeVRpY2tzID0gbmljZVRpY2tzKHlNaW4sIHlNYXgsIGhlaWdodCA8IDMyMCA/IDQgOiA1KTtcblxuICBjb25zdCBwdWxzZUJvb3N0ID0gcC5wdWxzZVdhdmUuYWN0aXZlXG4gICAgPyBNYXRoLnNpbihwLnB1bHNlV2F2ZS5wcm9ncmVzcyAqIE1hdGguUEkpICogMC40NVxuICAgIDogMDtcblxuICBjdHgubGluZVdpZHRoID0gMTtcbiAgY3R4LmZvbnQgPSBgMTFweCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcblxuICBmb3IgKGNvbnN0IHh0IG9mIHhUaWNrcykge1xuICAgIGNvbnN0IHsgcHggfSA9IGRhdGFUb1BpeGVsKHh0LCB5TWluLCBwLmNhc2VEZWYueFJhbmdlLCBwLmNhc2VEZWYueVJhbmdlLCByZWN0KTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPVxuICAgICAgcHVsc2VCb29zdCA+IDBcbiAgICAgICAgPyBgcmdiYSgxNiwgMTg1LCAxMjksICR7MC4xOCArIHB1bHNlQm9vc3QgKiAwLjR9KWBcbiAgICAgICAgOiAncmdiYSg1NiwgMTg5LCAyNDgsIDAuMTIpJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhweCwgcmVjdC50b3ApO1xuICAgIGN0eC5saW5lVG8ocHgsIHJlY3QuYm90dG9tKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJyM3ZWEzYzQnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgY3R4LmZpbGxUZXh0KGZvcm1hdE51bWJlcih4dCwgeHQgJSAxID09PSAwID8gMCA6IDEpLCBweCwgcmVjdC5ib3R0b20gKyA2KTtcbiAgfVxuXG4gIGZvciAoY29uc3QgeXQgb2YgeVRpY2tzKSB7XG4gICAgY29uc3QgeyBweSB9ID0gZGF0YVRvUGl4ZWwoeE1pbiwgeXQsIHAuY2FzZURlZi54UmFuZ2UsIHAuY2FzZURlZi55UmFuZ2UsIHJlY3QpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9XG4gICAgICBwdWxzZUJvb3N0ID4gMFxuICAgICAgICA/IGByZ2JhKDE2LCAxODUsIDEyOSwgJHswLjE4ICsgcHVsc2VCb29zdCAqIDAuNH0pYFxuICAgICAgICA6ICdyZ2JhKDU2LCAxODksIDI0OCwgMC4xMiknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHJlY3QubGVmdCwgcHkpO1xuICAgIGN0eC5saW5lVG8ocmVjdC5yaWdodCwgcHkpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzdlYTNjNCc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdyaWdodCc7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dChmb3JtYXROdW1iZXIoeXQsIHl0ICUgMSA9PT0gMCA/IDAgOiAxKSwgcmVjdC5sZWZ0IC0gOCwgcHkpO1xuICB9XG5cbiAgLy8gRXh0cmFwb2xhdGlvbiBoYXphcmQgc3RyaXAgb24gcmlnaHQgZWRnZSB3aGVuIGluIGV4dHJhcG9sYXRpb25fY2hlY2tcbiAgaWYgKHAucGhhc2UgPT09ICdleHRyYXBvbGF0aW9uX2NoZWNrJyAmJiBwLmNhc2VEZWYuZXh0cmFwb2xhdGlvbikge1xuICAgIGNvbnN0IGhhemFyZFcgPSBNYXRoLm1pbihyZWN0LndpZHRoICogMC4yNCwgMTQwKTtcbiAgICBjb25zdCBoeCA9IHJlY3QucmlnaHQgLSBoYXphcmRXO1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDI0NCwgNjMsIDk0LCAwLjE0KSc7XG4gICAgY3R4LmZpbGxSZWN0KGh4LCByZWN0LnRvcCwgaGF6YXJkVywgcmVjdC5oZWlnaHQpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI0NCwgNjMsIDk0LCAwLjY1KSc7XG4gICAgY3R4LnNldExpbmVEYXNoKFs2LCA0XSk7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhoeCwgcmVjdC50b3ApO1xuICAgIGN0eC5saW5lVG8oaHgsIHJlY3QuYm90dG9tKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnNldExpbmVEYXNoKFtdKTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZkYTRhZic7XG4gICAgY3R4LmZvbnQgPSBgNzAwIDExcHggXCJDaGFrcmEgUGV0Y2hcIiwgc2Fucy1zZXJpZmA7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBjdHguZmlsbFRleHQoJ0VYVFJBUE9MQVRJT04nLCBoeCArIGhhemFyZFcgLyAyLCByZWN0LnRvcCArIDEwKTtcbiAgICBjdHguZmlsbFRleHQoJ0hBWkFSRCBaT05FJywgaHggKyBoYXphcmRXIC8gMiwgcmVjdC50b3AgKyAyNCk7XG4gICAgY3R4LmZvbnQgPSBgMTFweCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgICBjdHguZmlsbFN0eWxlID0gJyNmYjcxODUnO1xuICAgIGN0eC5maWxsVGV4dChgeCA9ICR7cC5jYXNlRGVmLmV4dHJhcG9sYXRpb24ucXVlcnlYfSA+PmAsIGh4ICsgaGF6YXJkVyAvIDIsIHJlY3QudG9wICsgNDQpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICAvLyBQbG90IGJvcmRlciBmcmFtZVxuICBjdHguc3Ryb2tlU3R5bGUgPVxuICAgIHB1bHNlQm9vc3QgPiAwXG4gICAgICA/IGByZ2JhKDUyLCAyMTEsIDE1MywgJHswLjYgKyBwdWxzZUJvb3N0ICogMC40fSlgXG4gICAgICA6ICdyZ2JhKDU2LCAxODksIDI0OCwgMC4zNSknO1xuICBjdHgubGluZVdpZHRoID0gMS41O1xuICBjdHguc3Ryb2tlUmVjdChyZWN0LmxlZnQsIHJlY3QudG9wLCByZWN0LndpZHRoLCByZWN0LmhlaWdodCk7XG5cbiAgLy8gQXhpcyBsYWJlbHNcbiAgY3R4LmZpbGxTdHlsZSA9ICcjYThjN2UwJztcbiAgY3R4LmZvbnQgPSBgNzAwIDEycHggXCJDaGFrcmEgUGV0Y2hcIiwgc2Fucy1zZXJpZmA7XG4gIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgY3R4LnRleHRCYXNlbGluZSA9ICdib3R0b20nO1xuICBjdHguZmlsbFRleHQoXG4gICAgYCR7cC5jYXNlRGVmLnhMYWJlbC50b1VwcGVyQ2FzZSgpfSAoJHtwLmNhc2VEZWYueFVuaXR9KWAsXG4gICAgcmVjdC5sZWZ0ICsgcmVjdC53aWR0aCAvIDIsXG4gICAgaGVpZ2h0IC0gNCxcbiAgKTtcblxuICBjdHguc2F2ZSgpO1xuICBjdHgudHJhbnNsYXRlKDE0LCByZWN0LnRvcCArIHJlY3QuaGVpZ2h0IC8gMik7XG4gIGN0eC5yb3RhdGUoLU1hdGguUEkgLyAyKTtcbiAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gIGN0eC5maWxsVGV4dChgJHtwLmNhc2VEZWYueUxhYmVsLnRvVXBwZXJDYXNlKCl9ICgke3AuY2FzZURlZi55VW5pdH0pYCwgMCwgMCk7XG4gIGN0eC5yZXN0b3JlKCk7XG5cbiAgLy8gQ2xpcCBpbnRlcmlvciBmb3Igc3F1YXJlcywgbGluZXMsIHB1bHNlLCBhbmQgcG9pbnRzXG4gIGN0eC5zYXZlKCk7XG4gIGN0eC5iZWdpblBhdGgoKTtcbiAgY3R4LnJlY3QocmVjdC5sZWZ0ICsgMSwgcmVjdC50b3AgKyAxLCByZWN0LndpZHRoIC0gMiwgcmVjdC5oZWlnaHQgLSAyKTtcbiAgY3R4LmNsaXAoKTtcblxuICAvLyBFbmVyZ2V0aWMgR3JlZW4gR3JhcGggUHVsc2UgV2F2ZSFcbiAgaWYgKHAucHVsc2VXYXZlLmFjdGl2ZSkge1xuICAgIGNvbnN0IGN4ID0gcmVjdC5sZWZ0ICsgcC5wdWxzZVdhdmUub3JpZ2luWE5vcm0gKiByZWN0LndpZHRoO1xuICAgIGNvbnN0IGN5ID0gcmVjdC50b3AgKyBwLnB1bHNlV2F2ZS5vcmlnaW5ZTm9ybSAqIHJlY3QuaGVpZ2h0O1xuICAgIGNvbnN0IG1heFIgPSBNYXRoLmh5cG90KHJlY3Qud2lkdGgsIHJlY3QuaGVpZ2h0KTtcbiAgICBjb25zdCByYWRpdXMgPSBwLnB1bHNlV2F2ZS5wcm9ncmVzcyAqIG1heFI7XG4gICAgY29uc3QgYWxwaGEgPSBNYXRoLm1heCgwLCAxIC0gcC5wdWxzZVdhdmUucHJvZ3Jlc3MpO1xuXG4gICAgY29uc3Qgd2F2ZUdyYWQgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQoXG4gICAgICBjeCxcbiAgICAgIGN5LFxuICAgICAgTWF0aC5tYXgoMCwgcmFkaXVzIC0gNjUpLFxuICAgICAgY3gsXG4gICAgICBjeSxcbiAgICAgIE1hdGgubWF4KDEsIHJhZGl1cyksXG4gICAgKTtcbiAgICB3YXZlR3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMTYsIDE4NSwgMTI5LCAwKScpO1xuICAgIHdhdmVHcmFkLmFkZENvbG9yU3RvcCgwLjc1LCBgcmdiYSgxNiwgMTg1LCAxMjksICR7YWxwaGEgKiAwLjM0fSlgKTtcbiAgICB3YXZlR3JhZC5hZGRDb2xvclN0b3AoMSwgYHJnYmEoMTEwLCAyMzEsIDE4MywgJHthbHBoYSAqIDAuNzJ9KWApO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9IHdhdmVHcmFkO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKGN4LCBjeSwgcmFkaXVzLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIGN0eC5zdHJva2VTdHlsZSA9IGByZ2JhKDExMCwgMjMxLCAxODMsICR7YWxwaGEgKiAwLjl9KWA7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDM7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoY3gsIGN5LCByYWRpdXMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gIH1cblxuICAvLyBHbG93aW5nIFNxdWFyZWQtUmVzaWR1YWwgQm94ZXNcbiAgaWYgKHAuc2hvd1NxdWFyZXMpIHtcbiAgICBjb25zdCBpc09wdCA9IHAuZXZhbFJlcy5pc09wdGltYWw7XG4gICAgY29uc3QgZml0Tm9ybSA9IHAuZXZhbFJlcy5maXRQY3QgLyAxMDA7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHAuZXZhbFJlcy5yZXNpZHVhbHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IHJlcyA9IHAuZXZhbFJlcy5yZXNpZHVhbHNbaV07XG4gICAgICBjb25zdCBwdFB4ID0gZGF0YVRvUGl4ZWwocmVzLngsIHJlcy55LCBwLmNhc2VEZWYueFJhbmdlLCBwLmNhc2VEZWYueVJhbmdlLCByZWN0KTtcbiAgICAgIGNvbnN0IHByZWRQeCA9IGRhdGFUb1BpeGVsKHJlcy54LCByZXMueUhhdCwgcC5jYXNlRGVmLnhSYW5nZSwgcC5jYXNlRGVmLnlSYW5nZSwgcmVjdCk7XG4gICAgICBjb25zdCBkeVB4ID0gcHRQeC5weSAtIHByZWRQeC5weTtcbiAgICAgIGNvbnN0IHNpZGUgPSBNYXRoLmFicyhkeVB4KTtcbiAgICAgIGlmIChzaWRlIDwgMS41KSBjb250aW51ZTtcblxuICAgICAgLy8gT3JpZW50IGJveCB0byB0aGUgcmlnaHQgdW5sZXNzIG5lYXIgcmlnaHQgZWRnZSwgc28gYm94ZXMgc3RheSBpbnNpZGUgcGxvdFxuICAgICAgY29uc3QgZHJhd0xlZnQgPSBwdFB4LnB4ICsgc2lkZSA+IHJlY3QucmlnaHQgLSA2O1xuICAgICAgY29uc3QgYm94WCA9IGRyYXdMZWZ0ID8gcHRQeC5weCAtIHNpZGUgOiBwdFB4LnB4O1xuICAgICAgY29uc3QgYm94WSA9IE1hdGgubWluKHB0UHgucHksIHByZWRQeC5weSk7XG5cbiAgICAgIC8vIENvbG9yIHNoaWZ0cyBmcm9tIGFtYmVyIChsYXJnZSBlcnJvcikgLT4gY3lhbiAoY2xvc2UpIC0+IGVtZXJhbGQgKG9wdGltYWwpXG4gICAgICBsZXQgZmlsbFN0eWxlOiBzdHJpbmc7XG4gICAgICBsZXQgc3Ryb2tlU3R5bGU6IHN0cmluZztcbiAgICAgIGlmIChyZXMuaXNPdXRsaWVyKSB7XG4gICAgICAgIGZpbGxTdHlsZSA9ICdyZ2JhKDI0NCwgNjMsIDk0LCAwLjIyKSc7XG4gICAgICAgIHN0cm9rZVN0eWxlID0gJ3JnYmEoMjUxLCAxMTMsIDEzMywgMC44NSknO1xuICAgICAgfSBlbHNlIGlmIChpc09wdCB8fCBwLnB1bHNlV2F2ZS5hY3RpdmUpIHtcbiAgICAgICAgZmlsbFN0eWxlID0gJ3JnYmEoMTYsIDE4NSwgMTI5LCAwLjIwKSc7XG4gICAgICAgIHN0cm9rZVN0eWxlID0gJ3JnYmEoNTIsIDIxMSwgMTUzLCAwLjg1KSc7XG4gICAgICB9IGVsc2UgaWYgKGZpdE5vcm0gPiAwLjgyKSB7XG4gICAgICAgIGZpbGxTdHlsZSA9ICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC4xNiknO1xuICAgICAgICBzdHJva2VTdHlsZSA9ICdyZ2JhKDU2LCAxODksIDI0OCwgMC43MiknO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZmlsbFN0eWxlID0gJ3JnYmEoMjQ1LCAxNTgsIDExLCAwLjE2KSc7XG4gICAgICAgIHN0cm9rZVN0eWxlID0gJ3JnYmEoMjUxLCAxOTEsIDM2LCAwLjcyKSc7XG4gICAgICB9XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSBmaWxsU3R5bGU7XG4gICAgICBjdHguZmlsbFJlY3QoYm94WCwgYm94WSwgc2lkZSwgc2lkZSk7XG5cbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IHN0cm9rZVN0eWxlO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuMjU7XG4gICAgICBjdHguc3Ryb2tlUmVjdChib3hYLCBib3hZLCBzaWRlLCBzaWRlKTtcblxuICAgICAgLy8gQ3Jpc3AgdmVydGljYWwgcmVzaWR1YWwgc3RlbVxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gc3Ryb2tlU3R5bGU7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS42O1xuICAgICAgY3R4LnNldExpbmVEYXNoKFszLCAzXSk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHB0UHgucHgsIHB0UHgucHkpO1xuICAgICAgY3R4LmxpbmVUbyhwcmVkUHgucHgsIHByZWRQeC5weSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goW10pO1xuICAgIH1cbiAgfVxuXG4gIC8vIEluIE91dGxpZXIgTGFiLCBzaG93IGdob3N0IE9MUyBsaW5lIHJlYWN0aW5nIGxpdmUgdG8gdGhlIG91dGxpZXIhXG4gIGlmIChwLnBoYXNlID09PSAnb3V0bGllcl9sYWInKSB7XG4gICAgY29uc3Qgb2xzTGVmdCA9IGRhdGFUb1BpeGVsKFxuICAgICAgeE1pbixcbiAgICAgIHAub2xzLnNsb3BlICogeE1pbiArIHAub2xzLmludGVyY2VwdCxcbiAgICAgIHAuY2FzZURlZi54UmFuZ2UsXG4gICAgICBwLmNhc2VEZWYueVJhbmdlLFxuICAgICAgcmVjdCxcbiAgICApO1xuICAgIGNvbnN0IG9sc1JpZ2h0ID0gZGF0YVRvUGl4ZWwoXG4gICAgICB4TWF4LFxuICAgICAgcC5vbHMuc2xvcGUgKiB4TWF4ICsgcC5vbHMuaW50ZXJjZXB0LFxuICAgICAgcC5jYXNlRGVmLnhSYW5nZSxcbiAgICAgIHAuY2FzZURlZi55UmFuZ2UsXG4gICAgICByZWN0LFxuICAgICk7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBwLm91dGxpZXJBY3RpdmVcbiAgICAgID8gJ3JnYmEoMjQ0LCA2MywgOTQsIDAuODUpJ1xuICAgICAgOiAncmdiYSgxNiwgMTg1LCAxMjksIDAuOSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjY7XG4gICAgY3R4LnNldExpbmVEYXNoKFs4LCA2XSk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8ob2xzTGVmdC5weCwgb2xzTGVmdC5weSk7XG4gICAgY3R4LmxpbmVUbyhvbHNSaWdodC5weCwgb2xzUmlnaHQucHkpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguc2V0TGluZURhc2goW10pO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICAvLyBEYXRhIERyb3VnaHQgdmVydGljYWwgdGFyZ2V0IHNjYW5saW5lICYgaW50ZXJhY3RpdmUgY3Jvc3NoYWlyXG4gIGlmIChwLnBoYXNlID09PSAnZGF0YV9kcm91Z2h0JyAmJiBwLmNhc2VEZWYuZGF0YURyb3VnaHQpIHtcbiAgICBjb25zdCBkeCA9IHAuY2FzZURlZi5kYXRhRHJvdWdodC54O1xuICAgIGNvbnN0IHsgcHg6IGRyb3VnaHRQeCB9ID0gZGF0YVRvUGl4ZWwoXG4gICAgICBkeCxcbiAgICAgIHlNaW4sXG4gICAgICBwLmNhc2VEZWYueFJhbmdlLFxuICAgICAgcC5jYXNlRGVmLnlSYW5nZSxcbiAgICAgIHJlY3QsXG4gICAgKTtcblxuICAgIGNvbnN0IHB1bHNlID0gMC42NSArIDAuMzUgKiBNYXRoLnNpbihwLnRpbWUgKiA2KTtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBgcmdiYSgyNDUsIDE1OCwgMTEsICR7MC4wOCArIHB1bHNlICogMC4wNn0pYDtcbiAgICBjdHguZmlsbFJlY3QoZHJvdWdodFB4IC0gMTYsIHJlY3QudG9wLCAzMiwgcmVjdC5oZWlnaHQpO1xuXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoMjUxLCAxOTEsIDM2LCAkezAuNyArIHB1bHNlICogMC4zfSlgO1xuICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbNiwgNF0pO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGRyb3VnaHRQeCwgcmVjdC50b3ApO1xuICAgIGN0eC5saW5lVG8oZHJvdWdodFB4LCByZWN0LmJvdHRvbSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG5cbiAgICAvLyBUb3AgYmFkZ2VcbiAgICBjdHguZmlsbFN0eWxlID0gJyNmZWYzYzcnO1xuICAgIGN0eC5mb250ID0gYDcwMCAxMXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2VgO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgY3R4LmZpbGxUZXh0KGBEUk9QT1VUIHg9JHtmb3JtYXROdW1iZXIoZHgsIDIpfWAsIGRyb3VnaHRQeCwgcmVjdC50b3AgKyA4KTtcblxuICAgIC8vIExpdmUgaG92ZXIgcHJldmlld1xuICAgIGlmIChwLmRyb3VnaHRIb3ZlclkgIT09IG51bGwgJiYgIXAuZHJvdWdodFJldmVhbGVkKSB7XG4gICAgICBjb25zdCBocCA9IGRhdGFUb1BpeGVsKFxuICAgICAgICBkeCxcbiAgICAgICAgcC5kcm91Z2h0SG92ZXJZLFxuICAgICAgICBwLmNhc2VEZWYueFJhbmdlLFxuICAgICAgICBwLmNhc2VEZWYueVJhbmdlLFxuICAgICAgICByZWN0LFxuICAgICAgKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1MSwgMTkxLCAzNiwgMC41NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHJlY3QubGVmdCwgaHAucHkpO1xuICAgICAgY3R4LmxpbmVUbyhyZWN0LnJpZ2h0LCBocC5weSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZiYmYyNCc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGRyb3VnaHRQeCwgaHAucHksIDcsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmVmM2M3JztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhkcm91Z2h0UHgsIGhwLnB5LCAxMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIFJldmVhbGVkIGVzdGltYXRlIHZzIHRydWUgcG9pbnRcbiAgICBpZiAocC5kcm91Z2h0UmV2ZWFsZWQgJiYgcC5kcm91Z2h0RXN0aW1hdGVZICE9PSBudWxsKSB7XG4gICAgICBjb25zdCBlc3RQeCA9IGRhdGFUb1BpeGVsKFxuICAgICAgICBkeCxcbiAgICAgICAgcC5kcm91Z2h0RXN0aW1hdGVZLFxuICAgICAgICBwLmNhc2VEZWYueFJhbmdlLFxuICAgICAgICBwLmNhc2VEZWYueVJhbmdlLFxuICAgICAgICByZWN0LFxuICAgICAgKTtcbiAgICAgIGNvbnN0IHRydWVQeCA9IGRhdGFUb1BpeGVsKFxuICAgICAgICBkeCxcbiAgICAgICAgcC5jYXNlRGVmLmRhdGFEcm91Z2h0LnRydWVZLFxuICAgICAgICBwLmNhc2VEZWYueFJhbmdlLFxuICAgICAgICBwLmNhc2VEZWYueVJhbmdlLFxuICAgICAgICByZWN0LFxuICAgICAgKTtcblxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMzNGQzOTknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGVzdFB4LnB4LCBlc3RQeC5weSk7XG4gICAgICBjdHgubGluZVRvKHRydWVQeC5weCwgdHJ1ZVB4LnB5KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgLy8gUGxheWVyIGVzdGltYXRlIG1hcmtlclxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmJiZjI0JztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoZXN0UHgucHgsIGVzdFB4LnB5LCA2LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICAvLyBUcnVlIHJlY292ZXJlZCBwb2ludFxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMTBiOTgxJztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmModHJ1ZVB4LnB4LCB0cnVlUHgucHksIDcsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI2QxZmFlNSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIC8vIFBsYXllciBUcmVuZCBMaW5lIChkcmF3biBpbiBhbGwgcGhhc2VzIGV4Y2VwdCBvdXRsaWVyX2xhYiB3aGVyZSBnaG9zdCBPTFMgbGVhZHMpXG4gIGlmIChwLnBoYXNlICE9PSAnb3V0bGllcl9sYWInKSB7XG4gICAgY29uc3QgcExlZnQgPSBkYXRhVG9QaXhlbCh4TWluLCBwLnlMZWZ0LCBwLmNhc2VEZWYueFJhbmdlLCBwLmNhc2VEZWYueVJhbmdlLCByZWN0KTtcbiAgICBjb25zdCBwUmlnaHQgPSBkYXRhVG9QaXhlbCh4TWF4LCBwLnlSaWdodCwgcC5jYXNlRGVmLnhSYW5nZSwgcC5jYXNlRGVmLnlSYW5nZSwgcmVjdCk7XG5cbiAgICBjb25zdCBsaW5lQ29sb3IgPVxuICAgICAgcC5ldmFsUmVzLmlzT3B0aW1hbCB8fCBwLnBoYXNlICE9PSAnZml0X2xpbmUnID8gJyMxMGI5ODEnIDogJyMyMmQzZWUnO1xuICAgIGNvbnN0IGdsb3dDb2xvciA9XG4gICAgICBwLmV2YWxSZXMuaXNPcHRpbWFsIHx8IHAucGhhc2UgIT09ICdmaXRfbGluZSdcbiAgICAgICAgPyAncmdiYSgxNiwgMTg1LCAxMjksIDAuNTUpJ1xuICAgICAgICA6ICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC40NSknO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc2hhZG93Q29sb3IgPSBnbG93Q29sb3I7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSBwLmV2YWxSZXMuaXNPcHRpbWFsID8gMTggOiAxMjtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBsaW5lQ29sb3I7XG4gICAgY3R4LmxpbmVXaWR0aCA9IHAuZHJhZ1RhcmdldCA9PT0gJ2xpbmUnIHx8IHAuaG92ZXJIYW5kbGUgPT09ICdsaW5lJyA/IDQgOiAzO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHBMZWZ0LnB4LCBwTGVmdC5weSk7XG4gICAgY3R4LmxpbmVUbyhwUmlnaHQucHgsIHBSaWdodC5weSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICAvLyBEYXRhIFBvaW50c1xuICBmb3IgKGNvbnN0IHB0IG9mIHAuYWN0aXZlUG9pbnRzKSB7XG4gICAgY29uc3QgeyBweCwgcHkgfSA9IGRhdGFUb1BpeGVsKHB0LngsIHB0LnksIHAuY2FzZURlZi54UmFuZ2UsIHAuY2FzZURlZi55UmFuZ2UsIHJlY3QpO1xuICAgIGNvbnN0IGlzT3V0bGllciA9IEJvb2xlYW4ocHQuaXNPdXRsaWVyKTtcblxuICAgIGlmIChpc091dGxpZXIpIHtcbiAgICAgIGNvbnN0IHB1bHNlID0gMSArIDAuMjUgKiBNYXRoLnNpbihwLnRpbWUgKiA1LjUpO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI0NCwgNjMsIDk0LCAwLjc1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocHgsIHB5LCAxNCAqIHB1bHNlLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2Y0M2Y1ZSc7XG4gICAgICBjdHguc2hhZG93Q29sb3IgPSAncmdiYSgyNDQsIDYzLCA5NCwgMC44NSknO1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxNDtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocHgsIHB5LCA4LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI2ZmZTRlNic7XG4gICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LnNoYWRvd0JsdXIgPSAwO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmRhNGFmJztcbiAgICAgIGN0eC5mb250ID0gYDcwMCAxMHB4IFwiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWZgO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdyaWdodCc7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ2JvdHRvbSc7XG4gICAgICBjdHguZmlsbFRleHQoJ0RSQUcgT1VUTElFUicsIHB4IC0gMTIsIHB5IC0gMTApO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBwLnB1bHNlV2F2ZS5hY3RpdmUgPyAnIzZlZTdiNycgOiAnI2UwZjJmZSc7XG4gICAgICBjdHguc2hhZG93Q29sb3IgPSBwLnB1bHNlV2F2ZS5hY3RpdmVcbiAgICAgICAgPyAncmdiYSgxNiwgMTg1LCAxMjksIDAuOSknXG4gICAgICAgIDogJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjc1KSc7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IDk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHB4LCBweSwgNS4yLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBwLnB1bHNlV2F2ZS5hY3RpdmUgPyAnIzA1OTY2OScgOiAnIzAyODRjNyc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS42O1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICAvLyBRdWFyYW50aW5lZCBvciB0b2dnbGVkLW9mZiBvdXRsaWVyIGdob3N0IG1hcmtlclxuICBpZiAocC5vdXRsaWVyUG9pbnQgJiYgIXAub3V0bGllckFjdGl2ZSkge1xuICAgIGNvbnN0IHsgcHgsIHB5IH0gPSBkYXRhVG9QaXhlbChcbiAgICAgIHAub3V0bGllclBvaW50LngsXG4gICAgICBwLm91dGxpZXJQb2ludC55LFxuICAgICAgcC5jYXNlRGVmLnhSYW5nZSxcbiAgICAgIHAuY2FzZURlZi55UmFuZ2UsXG4gICAgICByZWN0LFxuICAgICk7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNDQsIDYzLCA5NCwgMC40NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgY3R4LnNldExpbmVEYXNoKFszLCAzXSk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMocHgsIHB5LCAxMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguc2V0TGluZURhc2goW10pO1xuXG4gICAgLy8gWCBjcm9zc1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHB4IC0gNSwgcHkgLSA1KTtcbiAgICBjdHgubGluZVRvKHB4ICsgNSwgcHkgKyA1KTtcbiAgICBjdHgubW92ZVRvKHB4ICsgNSwgcHkgLSA1KTtcbiAgICBjdHgubGluZVRvKHB4IC0gNSwgcHkgKyA1KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjUzLCAxNjQsIDE3NSwgMC43KSc7XG4gICAgY3R4LmZvbnQgPSBgNzAwIDEwcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdyaWdodCc7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdib3R0b20nO1xuICAgIGN0eC5maWxsVGV4dChcbiAgICAgIHAub3V0bGllclF1YXJhbnRpbmVkID8gJ1FVQVJBTlRJTkVEJyA6ICdFWENMVURFRCcsXG4gICAgICBweCAtIDEyLFxuICAgICAgcHkgLSA2LFxuICAgICk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIGN0eC5yZXN0b3JlKCk7IC8vIEVuZCBjbGlwXG5cbiAgLy8gSW50ZXJhY3RpdmUgRHJhZyBIYW5kbGVzIChkcmF3biBvdXRzaWRlIGNsaXAgc28gdGhleSBuZXZlciBnZXQgY3V0IG9mZiBhdCBlZGdlcyEpXG4gIGlmIChwLnBoYXNlID09PSAnZml0X2xpbmUnICYmICFwLmlzVGl0bGVEZW1vKSB7XG4gICAgY29uc3QgcExlZnQgPSBkYXRhVG9QaXhlbCh4TWluLCBwLnlMZWZ0LCBwLmNhc2VEZWYueFJhbmdlLCBwLmNhc2VEZWYueVJhbmdlLCByZWN0KTtcbiAgICBjb25zdCBwUmlnaHQgPSBkYXRhVG9QaXhlbCh4TWF4LCBwLnlSaWdodCwgcC5jYXNlRGVmLnhSYW5nZSwgcC5jYXNlRGVmLnlSYW5nZSwgcmVjdCk7XG5cbiAgICBkcmF3SGFuZGxlKFxuICAgICAgY3R4LFxuICAgICAgcExlZnQucHgsXG4gICAgICBwTGVmdC5weSxcbiAgICAgICdBJyxcbiAgICAgIHAuZHJhZ1RhcmdldCA9PT0gJ2xlZnQnLFxuICAgICAgcC5ob3ZlckhhbmRsZSA9PT0gJ2xlZnQnLFxuICAgICAgcC5ldmFsUmVzLmlzT3B0aW1hbCxcbiAgICAgIHAub3B0aW1hbEhvbGRQcm9ncmVzcyxcbiAgICApO1xuICAgIGRyYXdIYW5kbGUoXG4gICAgICBjdHgsXG4gICAgICBwUmlnaHQucHgsXG4gICAgICBwUmlnaHQucHksXG4gICAgICAnQicsXG4gICAgICBwLmRyYWdUYXJnZXQgPT09ICdyaWdodCcsXG4gICAgICBwLmhvdmVySGFuZGxlID09PSAncmlnaHQnLFxuICAgICAgcC5ldmFsUmVzLmlzT3B0aW1hbCxcbiAgICAgIHAub3B0aW1hbEhvbGRQcm9ncmVzcyxcbiAgICApO1xuICB9XG5cbiAgLy8gRmxvYXRpbmcgQ2FsbG91dHNcbiAgZm9yIChjb25zdCBjIG9mIHAuY2FsbG91dHMpIHtcbiAgICBjb25zdCB0ID0gYy5hZ2UgLyBjLmR1cmF0aW9uO1xuICAgIGNvbnN0IGFscGhhID0gdCA8IDAuMTUgPyB0IC8gMC4xNSA6IE1hdGgubWF4KDAsIDEgLSAodCAtIDAuNSkgLyAwLjUpO1xuICAgIGNvbnN0IGN4ID0gcmVjdC5sZWZ0ICsgYy54Tm9ybSAqIHJlY3Qud2lkdGg7XG4gICAgY29uc3QgY3kgPSByZWN0LnRvcCArIGMueU5vcm0gKiByZWN0LmhlaWdodCAtIHQgKiAzNDtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4Lmdsb2JhbEFscGhhID0gYWxwaGE7XG4gICAgY3R4LmZvbnQgPSBgNzAwIDE2cHggXCJDaGFrcmEgUGV0Y2hcIiwgc2Fucy1zZXJpZmA7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjdHguc2hhZG93Q29sb3IgPSAncmdiYSgwLCAwLCAwLCAwLjg1KSc7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSA4O1xuICAgIGN0eC5maWxsU3R5bGUgPSBjLmNvbG9yO1xuICAgIGN0eC5maWxsVGV4dChjLnRleHQsIGN4LCBjeSk7XG4gICAgaWYgKGMuc3VidGV4dCkge1xuICAgICAgY3R4LmZvbnQgPSBgNzAwIDExcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNlMmU4ZjAnO1xuICAgICAgY3R4LmZpbGxUZXh0KGMuc3VidGV4dCwgY3gsIGN5ICsgMTgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgY3R4LnJlc3RvcmUoKTtcbn1cblxuZnVuY3Rpb24gZHJhd0hhbmRsZShcbiAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gIHg6IG51bWJlcixcbiAgeTogbnVtYmVyLFxuICBsYWJlbDogc3RyaW5nLFxuICBkcmFnZ2luZzogYm9vbGVhbixcbiAgaG92ZXJlZDogYm9vbGVhbixcbiAgb3B0aW1hbDogYm9vbGVhbixcbiAgaG9sZFByb2dyZXNzOiBudW1iZXIsXG4pOiB2b2lkIHtcbiAgY29uc3QgciA9IGRyYWdnaW5nID8gMTUgOiBob3ZlcmVkID8gMTQgOiAxMjtcbiAgY29uc3Qgc3Ryb2tlID0gb3B0aW1hbCA/ICcjMzRkMzk5JyA6ICcjMzhiZGY4JztcbiAgY29uc3QgZmlsbCA9IGRyYWdnaW5nID8gKG9wdGltYWwgPyAnIzEwYjk4MScgOiAnIzBlYTVlOScpIDogJyMwYzFiMzAnO1xuXG4gIGN0eC5zYXZlKCk7XG4gIC8vIE91dGVyIGhhbG9cbiAgY3R4LmJlZ2luUGF0aCgpO1xuICBjdHguYXJjKHgsIHksIHIgKyA2LCAwLCBNYXRoLlBJICogMik7XG4gIGN0eC5maWxsU3R5bGUgPSBvcHRpbWFsXG4gICAgPyAncmdiYSgxNiwgMTg1LCAxMjksIDAuMjIpJ1xuICAgIDogJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjE4KSc7XG4gIGN0eC5maWxsKCk7XG5cbiAgLy8gT3B0aW1hbCBsb2NrIHJpbmcgcHJvZ3Jlc3NcbiAgaWYgKG9wdGltYWwgJiYgaG9sZFByb2dyZXNzID4gMCkge1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjNmVlN2I3JztcbiAgICBjdHgubGluZVdpZHRoID0gMztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhcbiAgICAgIHgsXG4gICAgICB5LFxuICAgICAgciArIDYsXG4gICAgICAtTWF0aC5QSSAvIDIsXG4gICAgICAtTWF0aC5QSSAvIDIgKyBob2xkUHJvZ3Jlc3MgKiBNYXRoLlBJICogMixcbiAgICApO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgfVxuXG4gIC8vIEhhbmRsZSBib2R5XG4gIGN0eC5iZWdpblBhdGgoKTtcbiAgY3R4LmFyYyh4LCB5LCByLCAwLCBNYXRoLlBJICogMik7XG4gIGN0eC5maWxsU3R5bGUgPSBmaWxsO1xuICBjdHguZmlsbCgpO1xuICBjdHgubGluZVdpZHRoID0gMi40O1xuICBjdHguc3Ryb2tlU3R5bGUgPSBzdHJva2U7XG4gIGN0eC5zdHJva2UoKTtcblxuICAvLyBIYW5kbGUgbGFiZWxcbiAgY3R4LmZpbGxTdHlsZSA9ICcjZjhmYWZjJztcbiAgY3R4LmZvbnQgPSBgNzAwIDExcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICBjdHguZmlsbFRleHQobGFiZWwsIHgsIHkgKyAwLjUpO1xuICBjdHgucmVzdG9yZSgpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVyUmVzaWR1YWxQbG90KFxuICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgd2lkdGg6IG51bWJlcixcbiAgaGVpZ2h0OiBudW1iZXIsXG4gIGNhc2VEZWY6IENhc2VEZWZpbml0aW9uLFxuICBldmFsUmVzOiBMaW5lRXZhbCxcbiAgaGlnaGxpZ2h0UGhhc2U6IGJvb2xlYW4sXG4pOiB2b2lkIHtcbiAgY3R4LnNhdmUoKTtcbiAgY3R4LmNsZWFyUmVjdCgwLCAwLCB3aWR0aCwgaGVpZ2h0KTtcblxuICBjdHguZmlsbFN0eWxlID0gJyMwNzBmMWMnO1xuICBjdHguZmlsbFJlY3QoMCwgMCwgd2lkdGgsIGhlaWdodCk7XG5cbiAgY29uc3QgcGFkTCA9IDM0O1xuICBjb25zdCBwYWRSID0gMTQ7XG4gIGNvbnN0IHBhZFQgPSAxNjtcbiAgY29uc3QgcGFkQiA9IDIwO1xuICBjb25zdCB3ID0gTWF0aC5tYXgoNDAsIHdpZHRoIC0gcGFkTCAtIHBhZFIpO1xuICBjb25zdCBoID0gTWF0aC5tYXgoNDAsIGhlaWdodCAtIHBhZFQgLSBwYWRCKTtcbiAgY29uc3QgbWlkWSA9IHBhZFQgKyBoIC8gMjtcblxuICAvLyBDb21wdXRlIGR5bmFtaWMgc3ltbWV0cmljIHNjYWxlIGZvciByZXNpZHVhbHNcbiAgbGV0IG1heEFicyA9IDA7XG4gIGZvciAoY29uc3QgcmVzIG9mIGV2YWxSZXMucmVzaWR1YWxzKSB7XG4gICAgbWF4QWJzID0gTWF0aC5tYXgobWF4QWJzLCBNYXRoLmFicyhyZXMucikpO1xuICB9XG4gIGNvbnN0IHlTcGFuID0gTWF0aC5tYXgobWF4QWJzICogMS4yOCwgKGNhc2VEZWYueVJhbmdlWzFdIC0gY2FzZURlZi55UmFuZ2VbMF0pICogMC4wOCk7XG5cbiAgLy8gU3VidGxlIGhvcml6b250YWwgZ3VpZGUgbGluZXNcbiAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjEpJztcbiAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gIGN0eC5iZWdpblBhdGgoKTtcbiAgY3R4Lm1vdmVUbyhwYWRMLCBwYWRUICsgaCAqIDAuMjUpO1xuICBjdHgubGluZVRvKHBhZEwgKyB3LCBwYWRUICsgaCAqIDAuMjUpO1xuICBjdHgubW92ZVRvKHBhZEwsIHBhZFQgKyBoICogMC43NSk7XG4gIGN0eC5saW5lVG8ocGFkTCArIHcsIHBhZFQgKyBoICogMC43NSk7XG4gIGN0eC5zdHJva2UoKTtcblxuICAvLyBaZXJvIGxpbmUgKGUgPSAwKVxuICBjdHguc3Ryb2tlU3R5bGUgPSBoaWdobGlnaHRQaGFzZSA/ICcjMzRkMzk5JyA6ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuNTUpJztcbiAgY3R4LmxpbmVXaWR0aCA9IDEuNDtcbiAgY3R4LnNldExpbmVEYXNoKFs0LCA0XSk7XG4gIGN0eC5iZWdpblBhdGgoKTtcbiAgY3R4Lm1vdmVUbyhwYWRMLCBtaWRZKTtcbiAgY3R4LmxpbmVUbyhwYWRMICsgdywgbWlkWSk7XG4gIGN0eC5zdHJva2UoKTtcbiAgY3R4LnNldExpbmVEYXNoKFtdKTtcblxuICAvLyBZIGxhYmVsc1xuICBjdHguZmlsbFN0eWxlID0gJyM2NDc0OGInO1xuICBjdHguZm9udCA9IGAxMHB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2VgO1xuICBjdHgudGV4dEFsaWduID0gJ3JpZ2h0JztcbiAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICBjdHguZmlsbFRleHQoJzAnLCBwYWRMIC0gNiwgbWlkWSk7XG4gIGN0eC5maWxsVGV4dChgKyR7Zm9ybWF0TnVtYmVyKHlTcGFuLCAxKX1gLCBwYWRMIC0gNiwgcGFkVCArIDQpO1xuICBjdHguZmlsbFRleHQoYC0ke2Zvcm1hdE51bWJlcih5U3BhbiwgMSl9YCwgcGFkTCAtIDYsIHBhZFQgKyBoIC0gNCk7XG5cbiAgLy8gUGxvdCByZXNpZHVhbCBzdGVtcyAmIGRvdHNcbiAgY29uc3QgW3hNaW4sIHhNYXhdID0gY2FzZURlZi54UmFuZ2U7XG4gIGZvciAoY29uc3QgcmVzIG9mIGV2YWxSZXMucmVzaWR1YWxzKSB7XG4gICAgY29uc3QgdHggPSAocmVzLnggLSB4TWluKSAvICh4TWF4IC0geE1pbik7XG4gICAgY29uc3QgcHggPSBwYWRMICsgdHggKiB3O1xuICAgIGNvbnN0IHB5ID0gbWlkWSAtIChyZXMuciAvIHlTcGFuKSAqIChoIC8gMik7XG5cbiAgICBjb25zdCBjb2xvciA9IHJlcy5pc091dGxpZXJcbiAgICAgID8gJyNmNDNmNWUnXG4gICAgICA6IHJlcy5yID49IDBcbiAgICAgICAgPyAnIzM4YmRmOCdcbiAgICAgICAgOiAnI2Y1OWUwYic7XG5cbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBjb2xvcjtcbiAgICBjdHguZ2xvYmFsQWxwaGEgPSAwLjU1O1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8ocHgsIG1pZFkpO1xuICAgIGN0eC5saW5lVG8ocHgsIHB5KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHguZ2xvYmFsQWxwaGEgPSAxO1xuICAgIGN0eC5maWxsU3R5bGUgPSBjb2xvcjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhweCwgcHksIHJlcy5pc091dGxpZXIgPyA1IDogMy44LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgfVxuXG4gIC8vIEJvcmRlclxuICBjdHguc3Ryb2tlU3R5bGUgPSBoaWdobGlnaHRQaGFzZVxuICAgID8gJ3JnYmEoNTIsIDIxMSwgMTUzLCAwLjY1KSdcbiAgICA6ICdyZ2JhKDU2LCAxODksIDI0OCwgMC4yNSknO1xuICBjdHgubGluZVdpZHRoID0gMS4yO1xuICBjdHguc3Ryb2tlUmVjdChwYWRMLCBwYWRULCB3LCBoKTtcblxuICAvLyBCb3R0b20gY2FwdGlvblxuICBjdHguZmlsbFN0eWxlID0gJyM3ZWEzYzQnO1xuICBjdHguZm9udCA9IGAxMHB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2VgO1xuICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gIGN0eC50ZXh0QmFzZWxpbmUgPSAnYm90dG9tJztcbiAgY3R4LmZpbGxUZXh0KGB4IHZzLiByZXNpZHVhbCAoeSBcdTIyMTIgXHUwMTc3KWAsIHBhZEwgKyB3IC8gMiwgaGVpZ2h0IC0gMyk7XG5cbiAgY3R4LnJlc3RvcmUoKTtcbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgTGFiQXVkaW8gfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7IENBU0VTIH0gZnJvbSAnLi9jYXNlcyc7XG5pbXBvcnQge1xuICBjb21wdXRlT0xTLFxuICBldmFsdWF0ZUxpbmUsXG4gIGZvcm1hdE51bWJlcixcbiAgZ2V0UmFua0ZvclNjb3JlLFxuICBsaW5lRnJvbUVuZHBvaW50cyxcbn0gZnJvbSAnLi9tYXRoJztcbmltcG9ydCB7XG4gIGRhdGFUb1BpeGVsLFxuICBnZXRNYWluUGxvdFJlY3QsXG4gIHBpeGVsVG9EYXRhLFxuICByZW5kZXJNYWluU2NhdHRlcnBsb3QsXG4gIHJlbmRlclJlc2lkdWFsUGxvdCxcbn0gZnJvbSAnLi9yZW5kZXJlcic7XG5pbXBvcnQgdHlwZSB7XG4gIENhc2VEZWZpbml0aW9uLFxuICBDYXNlUGhhc2UsXG4gIERhdGFQb2ludCxcbiAgRmxvYXRpbmdDYWxsb3V0LFxuICBHYW1lU3RhdGVTbmFwc2hvdCxcbiAgTGluZUV2YWwsXG4gIE9MU1Jlc3VsdCxcbiAgUHVsc2VXYXZlLFxuICBSZXNpZHVhbFBhdHRlcm4sXG4gIFNjcmVlblN0YXRlLFxufSBmcm9tICcuL3R5cGVzJztcblxuaW50ZXJmYWNlIERvbVJlZnMge1xuICB0aXRsZU92ZXJsYXk6IEhUTUxFbGVtZW50O1xuICBzdGFydEJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHRpdGxlQmVzdFNjb3JlOiBIVE1MRWxlbWVudDtcbiAgc3VtbWFyeU92ZXJsYXk6IEhUTUxFbGVtZW50O1xuICBzdW1tYXJ5QmFkZ2U6IEhUTUxFbGVtZW50O1xuICBzdW1tYXJ5VGl0bGU6IEhUTUxFbGVtZW50O1xuICBzdW1tYXJ5Qm9keTogSFRNTEVsZW1lbnQ7XG4gIHN1bW1hcnlTdGF0czogSFRNTEVsZW1lbnQ7XG4gIHN1bW1hcnlOZXh0QnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgZ2FtZW92ZXJPdmVybGF5OiBIVE1MRWxlbWVudDtcbiAgZ2FtZW92ZXJSYW5rOiBIVE1MRWxlbWVudDtcbiAgZ2FtZW92ZXJTY29yZTogSFRNTEVsZW1lbnQ7XG4gIGdhbWVvdmVyQmVzdDogSFRNTEVsZW1lbnQ7XG4gIGdhbWVvdmVyU3RhdHM6IEhUTUxFbGVtZW50O1xuICByZXN0YXJ0QnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBodWRDYXNlQmFkZ2U6IEhUTUxFbGVtZW50O1xuICBodWRDYXNlVGl0bGU6IEhUTUxFbGVtZW50O1xuICBodWRUaW1lcjogSFRNTEVsZW1lbnQ7XG4gIGh1ZFN0cmVhazogSFRNTEVsZW1lbnQ7XG4gIGh1ZFNjb3JlOiBIVE1MRWxlbWVudDtcbiAgaHVkUmFuazogSFRNTEVsZW1lbnQ7XG4gIG11dGVCdG46IEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIG1haW5DYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICByZXNpZHVhbENhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG5cbiAgclZhbHVlOiBIVE1MRWxlbWVudDtcbiAgclN0cmVuZ3RoOiBIVE1MRWxlbWVudDtcbiAgck5lZWRsZTogSFRNTEVsZW1lbnQ7XG4gIHNzclZhbHVlOiBIVE1MRWxlbWVudDtcbiAgZml0UGN0VmFsdWU6IEhUTUxFbGVtZW50O1xuICBmaXRCYXJGaWxsOiBIVE1MRWxlbWVudDtcbiAgZXFWYWx1ZTogSFRNTEVsZW1lbnQ7XG4gIHJlc2lkdWFsQmFkZ2U6IEhUTUxFbGVtZW50O1xuXG4gIGFjdGlvblByb21wdDogSFRNTEVsZW1lbnQ7XG4gIGFjdGlvbkJ1dHRvbnM6IEhUTUxFbGVtZW50O1xufVxuXG5jb25zdCBJTklUSUFMX1RJTUUgPSAxNTA7IC8vIDJtMzBzIHRvdGFsIGNvbnNvbGUgdGltZXIsIGV4dGVuZGVkIGJ5IERhdGEgRHJvdWdodCBib251c2VzXG5cbmV4cG9ydCBjbGFzcyBSZXNpZHVhbERldGVjdGl2ZUdhbWUge1xuICBwcml2YXRlIGRvbTogRG9tUmVmcztcbiAgcHJpdmF0ZSBhdWRpbzogTGFiQXVkaW87XG4gIHByaXZhdGUgbWFpbkN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIHJlc0N0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuXG4gIHByaXZhdGUgc2NyZWVuOiBTY3JlZW5TdGF0ZSA9ICd0aXRsZSc7XG4gIHByaXZhdGUgcGF1c2VkID0gZmFsc2U7XG4gIHByaXZhdGUgZWxhcHNlZCA9IDA7XG4gIHByaXZhdGUgbGFzdFJhZk1zID0gMDtcbiAgcHJpdmF0ZSByYWZJZCA9IDA7XG5cbiAgcHJpdmF0ZSBjYXNlSW5kZXggPSAwO1xuICBwcml2YXRlIHBoYXNlOiBDYXNlUGhhc2UgPSAnZml0X2xpbmUnO1xuICBwcml2YXRlIHNjb3JlID0gMDtcbiAgcHJpdmF0ZSBoaWdoU2NvcmUgPSAwO1xuICBwcml2YXRlIGxpdmVzID0gMztcbiAgcHJpdmF0ZSB0aW1lUmVtYWluaW5nID0gSU5JVElBTF9USU1FO1xuICBwcml2YXRlIHN0cmVhayA9IDA7XG4gIHByaXZhdGUgY2FzZVN0YXJ0VGltZSA9IDA7XG4gIHByaXZhdGUgY2FzZXNDbGVhcmVkID0gMDtcbiAgcHJpdmF0ZSBkcm91Z2h0Qm9udXNlcyA9IDA7XG4gIHByaXZhdGUgbGFzdENhc2VTY29yZURlbHRhID0gMDtcbiAgcHJpdmF0ZSBsYXN0Q2FzZVRha2Vhd2F5ID0gJyc7XG5cbiAgLy8gQWN0aXZlIGNhc2Ugc3RhdGVcbiAgcHJpdmF0ZSB3b3JraW5nUG9pbnRzOiBEYXRhUG9pbnRbXSA9IFtdO1xuICBwcml2YXRlIG91dGxpZXJBY3RpdmUgPSB0cnVlO1xuICBwcml2YXRlIG91dGxpZXJRdWFyYW50aW5lZCA9IGZhbHNlO1xuICBwcml2YXRlIHlMZWZ0ID0gMDtcbiAgcHJpdmF0ZSB5UmlnaHQgPSAwO1xuICBwcml2YXRlIHNob3dTcXVhcmVzID0gdHJ1ZTtcblxuICAvLyBPcHRpbWFsIGZpdCBob2xkIHRpbWVyXG4gIHByaXZhdGUgb3B0aW1hbEhvbGRUaW1lciA9IDA7XG4gIHByaXZhdGUgcmVhZG9ubHkgb3B0aW1hbEhvbGREdXJhdGlvbiA9IDAuNDU7XG4gIHByaXZhdGUgcGhhc2VMb2NrZWQgPSBmYWxzZTtcblxuICAvLyBJbnRlcmFjdGlvbiBzdGF0ZVxuICBwcml2YXRlIGhvdmVySGFuZGxlOiAnbGVmdCcgfCAncmlnaHQnIHwgJ2xpbmUnIHwgJ291dGxpZXInIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJhZ1RhcmdldDogJ2xlZnQnIHwgJ3JpZ2h0JyB8ICdsaW5lJyB8ICdvdXRsaWVyJyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyYWdPZmZzZXRZID0gMDtcbiAgcHJpdmF0ZSBhY3RpdmVQb2ludGVySWQ6IG51bWJlciB8IG51bGwgPSBudWxsO1xuXG4gIC8vIERhdGEgRHJvdWdodCBzdGF0ZVxuICBwcml2YXRlIGRyb3VnaHRIb3Zlclk6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyb3VnaHRFc3RpbWF0ZVk6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyb3VnaHRSZXZlYWxlZCA9IGZhbHNlO1xuICBwcml2YXRlIGRyb3VnaHRBZHZhbmNlVGltZXIgPSAwO1xuXG4gIC8vIFZpc3VhbCBlZmZlY3RzXG4gIHByaXZhdGUgcHVsc2VXYXZlOiBQdWxzZVdhdmUgPSB7XG4gICAgYWN0aXZlOiBmYWxzZSxcbiAgICBwcm9ncmVzczogMCxcbiAgICBvcmlnaW5YTm9ybTogMC41LFxuICAgIG9yaWdpbllOb3JtOiAwLjUsXG4gICAgY29sb3I6ICcjMTBiOTgxJyxcbiAgfTtcbiAgcHJpdmF0ZSBjYWxsb3V0czogRmxvYXRpbmdDYWxsb3V0W10gPSBbXTtcbiAgcHJpdmF0ZSBuZXh0Q2FsbG91dElkID0gMTtcblxuICAvLyBDYWNoZWQgbWV0cmljc1xuICBwcml2YXRlIGN1cnJlbnRPbHM6IE9MU1Jlc3VsdDtcbiAgcHJpdmF0ZSBjdXJyZW50RXZhbDogTGluZUV2YWw7XG4gIHByaXZhdGUgbWFpbldpZHRoID0gNjQwO1xuICBwcml2YXRlIG1haW5IZWlnaHQgPSA0MjA7XG4gIHByaXZhdGUgcmVzV2lkdGggPSAyNjA7XG4gIHByaXZhdGUgcmVzSGVpZ2h0ID0gMTQwO1xuXG4gIC8vIEtleWJvYXJkIGhlbGQgc3RhdGVcbiAgcHJpdmF0ZSBrZXlzRG93biA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBwcml2YXRlIGdhbWVwYWRMb2NrRGVib3VuY2UgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3Rvcihkb206IERvbVJlZnMsIGF1ZGlvOiBMYWJBdWRpbykge1xuICAgIHRoaXMuZG9tID0gZG9tO1xuICAgIHRoaXMuYXVkaW8gPSBhdWRpbztcblxuICAgIGNvbnN0IG1DdHggPSBkb20ubWFpbkNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgIGNvbnN0IHJDdHggPSBkb20ucmVzaWR1YWxDYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIW1DdHggfHwgIXJDdHgpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcignQ291bGQgbm90IGFjcXVpcmUgMkQgY2FudmFzIGNvbnRleHQnKTtcbiAgICB9XG4gICAgdGhpcy5tYWluQ3R4ID0gbUN0eDtcbiAgICB0aGlzLnJlc0N0eCA9IHJDdHg7XG5cbiAgICAvLyBMb2FkIGluaXRpYWwgY2FzZSBmb3IgdGl0bGUgYmFja2dyb3VuZCBhbmltYXRpb25cbiAgICB0aGlzLmxvYWRDYXNlKDAsIHRydWUpO1xuICAgIHRoaXMuY3VycmVudE9scyA9IGNvbXB1dGVPTFModGhpcy5nZXRBY3RpdmVQb2ludHMoKSk7XG4gICAgdGhpcy5jdXJyZW50RXZhbCA9IHRoaXMucmVjb21wdXRlRXZhbCgpO1xuXG4gICAgdGhpcy5iaW5kRXZlbnRzKCk7XG4gICAgdGhpcy5oYW5kbGVSZXNpemUoKTtcbiAgICB0aGlzLmh5ZHJhdGVTdG9yYWdlKCk7XG4gICAgdGhpcy5yZWdpc3RlcldpbmRvd0hhbmRsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBoeWRyYXRlU3RvcmFnZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgY29uc3Qgc2F2ZWQgPSBhd2FpdCBsb2FkU3RhdGU8bnVtYmVyPignaGlnaF9zY29yZScsIDApO1xuICAgICAgaWYgKE51bWJlci5pc0Zpbml0ZShzYXZlZCkgJiYgc2F2ZWQgPiAwKSB7XG4gICAgICAgIHRoaXMuaGlnaFNjb3JlID0gc2F2ZWQ7XG4gICAgICAgIHRoaXMuZG9tLnRpdGxlQmVzdFNjb3JlLnRleHRDb250ZW50ID0gYEJFU1QgU0NPUkU6ICR7TWF0aC5yb3VuZCh0aGlzLmhpZ2hTY29yZSkudG9Mb2NhbGVTdHJpbmcoKX1gO1xuICAgICAgICB0aGlzLmRvbS50aXRsZUJlc3RTY29yZS5zdHlsZS5kaXNwbGF5ID0gJ2lubGluZS1ibG9jayc7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBpZ25vcmUgc3RvcmFnZSBlcnJvcnNcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHBlcnNpc3RIaWdoU2NvcmUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NvcmUgPiB0aGlzLmhpZ2hTY29yZSkge1xuICAgICAgdGhpcy5oaWdoU2NvcmUgPSBNYXRoLnJvdW5kKHRoaXMuc2NvcmUpO1xuICAgICAgdm9pZCBzYXZlU3RhdGUoJ2hpZ2hfc2NvcmUnLCB0aGlzLmhpZ2hTY29yZSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBnZXRDdXJyZW50Q2FzZSgpOiBDYXNlRGVmaW5pdGlvbiB7XG4gICAgcmV0dXJuIENBU0VTW01hdGgubWluKHRoaXMuY2FzZUluZGV4LCBDQVNFUy5sZW5ndGggLSAxKV07XG4gIH1cblxuICBwcml2YXRlIGdldEFjdGl2ZVBvaW50cygpOiBEYXRhUG9pbnRbXSB7XG4gICAgcmV0dXJuIHRoaXMud29ya2luZ1BvaW50cy5maWx0ZXIoKHB0KSA9PiAhcHQuaXNPdXRsaWVyIHx8IHRoaXMub3V0bGllckFjdGl2ZSk7XG4gIH1cblxuICBwcml2YXRlIGdldE91dGxpZXJQb2ludCgpOiBEYXRhUG9pbnQgfCBudWxsIHtcbiAgICByZXR1cm4gdGhpcy53b3JraW5nUG9pbnRzLmZpbmQoKHB0KSA9PiBwdC5pc091dGxpZXIpID8/IG51bGw7XG4gIH1cblxuICBwcml2YXRlIGdldE11bHRpcGxpZXIoKTogbnVtYmVyIHtcbiAgICByZXR1cm4gTWF0aC5taW4oMy4wLCAxICsgdGhpcy5zdHJlYWsgKiAwLjI1KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVjb21wdXRlRXZhbCgpOiBMaW5lRXZhbCB7XG4gICAgY29uc3QgYyA9IHRoaXMuZ2V0Q3VycmVudENhc2UoKTtcbiAgICBjb25zdCBhY3RpdmUgPSB0aGlzLmdldEFjdGl2ZVBvaW50cygpO1xuICAgIHRoaXMuY3VycmVudE9scyA9IGNvbXB1dGVPTFMoYWN0aXZlKTtcblxuICAgIC8vIER1cmluZyBvdXRsaWVyX2xhYiwgZXZhbHVhdGUgYWdhaW5zdCB0aGUgT0xTIGxpbmUgc28gUmVzaWR1YWwgUGxvdCByZWZsZWN0cyB0aGUgb3V0bGllcidzIHB1bGxcbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ291dGxpZXJfbGFiJykge1xuICAgICAgY29uc3QgZXZhbFJlcyA9IGV2YWx1YXRlTGluZShcbiAgICAgICAgYWN0aXZlLFxuICAgICAgICB0aGlzLmN1cnJlbnRPbHMuc2xvcGUsXG4gICAgICAgIHRoaXMuY3VycmVudE9scy5pbnRlcmNlcHQsXG4gICAgICAgIHRoaXMuY3VycmVudE9scyxcbiAgICAgICk7XG4gICAgICB0aGlzLmN1cnJlbnRFdmFsID0gZXZhbFJlcztcbiAgICAgIHJldHVybiBldmFsUmVzO1xuICAgIH1cblxuICAgIGNvbnN0IHsgc2xvcGUsIGludGVyY2VwdCB9ID0gbGluZUZyb21FbmRwb2ludHMoXG4gICAgICBjLnhSYW5nZVswXSxcbiAgICAgIHRoaXMueUxlZnQsXG4gICAgICBjLnhSYW5nZVsxXSxcbiAgICAgIHRoaXMueVJpZ2h0LFxuICAgICk7XG4gICAgY29uc3QgZXZhbFJlcyA9IGV2YWx1YXRlTGluZShhY3RpdmUsIHNsb3BlLCBpbnRlcmNlcHQsIHRoaXMuY3VycmVudE9scyk7XG4gICAgdGhpcy5jdXJyZW50RXZhbCA9IGV2YWxSZXM7XG4gICAgcmV0dXJuIGV2YWxSZXM7XG4gIH1cblxuICBwcml2YXRlIGxvYWRDYXNlKGluZGV4OiBudW1iZXIsIGlzVGl0bGVEZW1vID0gZmFsc2UpOiB2b2lkIHtcbiAgICB0aGlzLmNhc2VJbmRleCA9IGluZGV4O1xuICAgIGNvbnN0IGMgPSB0aGlzLmdldEN1cnJlbnRDYXNlKCk7XG4gICAgdGhpcy53b3JraW5nUG9pbnRzID0gYy5wb2ludHMubWFwKChwdCkgPT4gKHsgLi4ucHQgfSkpO1xuICAgIHRoaXMub3V0bGllckFjdGl2ZSA9IHRydWU7XG4gICAgdGhpcy5vdXRsaWVyUXVhcmFudGluZWQgPSBmYWxzZTtcbiAgICB0aGlzLnlMZWZ0ID0gYy5pbml0aWFsTGluZS55TGVmdDtcbiAgICB0aGlzLnlSaWdodCA9IGMuaW5pdGlhbExpbmUueVJpZ2h0O1xuICAgIHRoaXMub3B0aW1hbEhvbGRUaW1lciA9IDA7XG4gICAgdGhpcy5waGFzZUxvY2tlZCA9IGZhbHNlO1xuICAgIHRoaXMuZHJvdWdodEhvdmVyWSA9IG51bGw7XG4gICAgdGhpcy5kcm91Z2h0RXN0aW1hdGVZID0gbnVsbDtcbiAgICB0aGlzLmRyb3VnaHRSZXZlYWxlZCA9IGZhbHNlO1xuICAgIHRoaXMuZHJvdWdodEFkdmFuY2VUaW1lciA9IDA7XG4gICAgdGhpcy5jYXNlU3RhcnRUaW1lID0gdGhpcy5lbGFwc2VkO1xuXG4gICAgdGhpcy5waGFzZSA9IGMuaGFzT3V0bGllckxhYiAmJiAhaXNUaXRsZURlbW8gPyAnb3V0bGllcl9sYWInIDogJ2ZpdF9saW5lJztcbiAgICB0aGlzLnJlY29tcHV0ZUV2YWwoKTtcbiAgICB0aGlzLnN5bmNBY3Rpb25VSSgpO1xuICAgIHRoaXMuc3luY1RlbGVtZXRyeVVJKCk7XG4gIH1cblxuICBwdWJsaWMgc3RhcnRHYW1lKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMuc2NvcmUgPSAwO1xuICAgIHRoaXMubGl2ZXMgPSAzO1xuICAgIHRoaXMuc3RyZWFrID0gMDtcbiAgICB0aGlzLmNhc2VzQ2xlYXJlZCA9IDA7XG4gICAgdGhpcy5kcm91Z2h0Qm9udXNlcyA9IDA7XG4gICAgdGhpcy50aW1lUmVtYWluaW5nID0gSU5JVElBTF9USU1FO1xuICAgIHRoaXMuY2FsbG91dHMgPSBbXTtcbiAgICB0aGlzLmRvbS50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5kb20uc3VtbWFyeU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5kb20uZ2FtZW92ZXJPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhcHAnKT8uY2xhc3NMaXN0LnJlbW92ZSgndGl0bGUtbW9kZScpO1xuICAgIHRoaXMuaGFuZGxlUmVzaXplKCk7XG4gICAgdGhpcy5sb2FkQ2FzZSgwLCBmYWxzZSk7XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJQdWxzZShjb2xvciA9ICcjMTBiOTgxJyk6IHZvaWQge1xuICAgIHRoaXMucHVsc2VXYXZlID0ge1xuICAgICAgYWN0aXZlOiB0cnVlLFxuICAgICAgcHJvZ3Jlc3M6IDAsXG4gICAgICBvcmlnaW5YTm9ybTogMC41LFxuICAgICAgb3JpZ2luWU5vcm06IDAuNSxcbiAgICAgIGNvbG9yLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGFkZENhbGxvdXQoXG4gICAgdGV4dDogc3RyaW5nLFxuICAgIHN1YnRleHQ6IHN0cmluZyB8IHVuZGVmaW5lZCxcbiAgICBjb2xvcjogc3RyaW5nLFxuICAgIHhOb3JtID0gMC41LFxuICAgIHlOb3JtID0gMC40MixcbiAgKTogdm9pZCB7XG4gICAgdGhpcy5jYWxsb3V0cy5wdXNoKHtcbiAgICAgIGlkOiB0aGlzLm5leHRDYWxsb3V0SWQrKyxcbiAgICAgIHRleHQsXG4gICAgICBzdWJ0ZXh0LFxuICAgICAgeE5vcm0sXG4gICAgICB5Tm9ybSxcbiAgICAgIGNvbG9yLFxuICAgICAgYWdlOiAwLFxuICAgICAgZHVyYXRpb246IDEuODUsXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHNldFBoYXNlKG5leHQ6IENhc2VQaGFzZSk6IHZvaWQge1xuICAgIHRoaXMucGhhc2UgPSBuZXh0O1xuICAgIHRoaXMub3B0aW1hbEhvbGRUaW1lciA9IDA7XG4gICAgdGhpcy5waGFzZUxvY2tlZCA9IGZhbHNlO1xuICAgIHRoaXMuZHJhZ1RhcmdldCA9IG51bGw7XG4gICAgdGhpcy5ob3ZlckhhbmRsZSA9IG51bGw7XG4gICAgdGhpcy5kcm91Z2h0SG92ZXJZID0gbnVsbDtcbiAgICB0aGlzLmRyb3VnaHRFc3RpbWF0ZVkgPSBudWxsO1xuICAgIHRoaXMuZHJvdWdodFJldmVhbGVkID0gZmFsc2U7XG4gICAgdGhpcy5kcm91Z2h0QWR2YW5jZVRpbWVyID0gMDtcblxuICAgIGlmIChuZXh0ID09PSAnZGF0YV9kcm91Z2h0Jykge1xuICAgICAgdGhpcy5hdWRpby5wbGF5RHJvdWdodEFsZXJ0KCk7XG4gICAgICB0aGlzLmFkZENhbGxvdXQoJ0RBVEEgRFJPVUdIVCBERVRFQ1RFRCcsICdJTlRFUlBPTEFURSBNSVNTSU5HIFBPSU5UJywgJyNmYmJmMjQnLCAwLjUsIDAuMjUpO1xuICAgIH1cblxuICAgIHRoaXMucmVjb21wdXRlRXZhbCgpO1xuICAgIHRoaXMuc3luY0FjdGlvblVJKCk7XG4gICAgdGhpcy5zeW5jVGVsZW1ldHJ5VUkoKTtcbiAgfVxuXG4gIHByaXZhdGUgbG9ja1RyZW5kTGluZShmb3JjZUFsbG93R29vZCA9IGZhbHNlKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdmaXRfbGluZScgfHwgdGhpcy5waGFzZUxvY2tlZCkgcmV0dXJuO1xuICAgIHRoaXMucmVjb21wdXRlRXZhbCgpO1xuXG4gICAgaWYgKCF0aGlzLmN1cnJlbnRFdmFsLmlzT3B0aW1hbCAmJiAoIWZvcmNlQWxsb3dHb29kIHx8IHRoaXMuY3VycmVudEV2YWwuZml0UGN0IDwgODgpKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlJbmNvcnJlY3QoKTtcbiAgICAgIHRoaXMuYWRkQ2FsbG91dChcbiAgICAgICAgJ1JFRklORSBGSVQnLFxuICAgICAgICBgQ3VycmVudCBmaXQgJHt0aGlzLmN1cnJlbnRFdmFsLmZpdFBjdC50b0ZpeGVkKDApfSUgXHUyMDE0IHNocmluayB0aGUgYm94ZXMgZnVydGhlciFgLFxuICAgICAgICAnI2ZiYmYyNCcsXG4gICAgICAgIDAuNSxcbiAgICAgICAgMC4zNSxcbiAgICAgICk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgdGhpcy5waGFzZUxvY2tlZCA9IHRydWU7XG4gICAgLy8gU25hcCBjbGVhbmx5IHRvIGV4YWN0IE9MUyBvbmNlIG9wdGltYWwgaXMgYWNoaWV2ZWRcbiAgICBjb25zdCBjID0gdGhpcy5nZXRDdXJyZW50Q2FzZSgpO1xuICAgIHRoaXMueUxlZnQgPSB0aGlzLmN1cnJlbnRPbHMuc2xvcGUgKiBjLnhSYW5nZVswXSArIHRoaXMuY3VycmVudE9scy5pbnRlcmNlcHQ7XG4gICAgdGhpcy55UmlnaHQgPSB0aGlzLmN1cnJlbnRPbHMuc2xvcGUgKiBjLnhSYW5nZVsxXSArIHRoaXMuY3VycmVudE9scy5pbnRlcmNlcHQ7XG4gICAgdGhpcy5yZWNvbXB1dGVFdmFsKCk7XG5cbiAgICBjb25zdCBlbGFwc2VkQ2FzZSA9IE1hdGgubWF4KDEsIHRoaXMuZWxhcHNlZCAtIHRoaXMuY2FzZVN0YXJ0VGltZSk7XG4gICAgY29uc3Qgc3BlZWRCb251cyA9IE1hdGgubWF4KDEuMCwgTWF0aC5taW4oMi4wLCAyLjEgLSBlbGFwc2VkQ2FzZSAvIDMyKSk7XG4gICAgdGhpcy5zdHJlYWsgKz0gMTtcbiAgICBjb25zdCBtdWx0ID0gdGhpcy5nZXRNdWx0aXBsaWVyKCkgKiBzcGVlZEJvbnVzO1xuICAgIGNvbnN0IGJhc2VQdHMgPSB0aGlzLmN1cnJlbnRFdmFsLmlzT3B0aW1hbCA/IDY1MCA6IDQyMDtcbiAgICBjb25zdCBnYWluZWQgPSBNYXRoLnJvdW5kKGJhc2VQdHMgKiBtdWx0KTtcbiAgICB0aGlzLnNjb3JlICs9IGdhaW5lZDtcbiAgICB0aGlzLmxhc3RDYXNlU2NvcmVEZWx0YSA9IGdhaW5lZDtcbiAgICB0aGlzLnBlcnNpc3RIaWdoU2NvcmUoKTtcblxuICAgIHRoaXMuYXVkaW8ucGxheU9wdGltYWxQdWxzZSgpO1xuICAgIHRoaXMudHJpZ2dlclB1bHNlKCcjMTBiOTgxJyk7XG4gICAgdGhpcy5hZGRDYWxsb3V0KFxuICAgICAgdGhpcy5jdXJyZW50RXZhbC5pc09wdGltYWwgPyAnT1BUSU1BTCBPTFMgRklUIScgOiAnR09PRCBGSVQgTE9DS0VEJyxcbiAgICAgIGArJHtnYWluZWQudG9Mb2NhbGVTdHJpbmcoKX0gUFRTIFx1MDBCNyAke211bHQudG9GaXhlZCgxKX14IE1VTFRJUExJRVJgLFxuICAgICAgJyMzNGQzOTknLFxuICAgICAgMC41LFxuICAgICAgMC40MixcbiAgICApO1xuXG4gICAgLy8gQWR2YW5jZSB0byBEYXRhIERyb3VnaHQgb3IgUmVzaWR1YWwgRGlhZ25vc2lzIGFmdGVyIGJyaWVmIGNlbGVicmF0aW9uXG4gICAgY29uc3QgbmV4dFBoYXNlOiBDYXNlUGhhc2UgPSBjLmRhdGFEcm91Z2h0ID8gJ2RhdGFfZHJvdWdodCcgOiAnZGlhZ25vc2VfcmVzaWR1YWwnO1xuICAgIHRoaXMuZHJvdWdodEFkdmFuY2VUaW1lciA9IDAuODU7XG4gICAgdGhpcy5wZW5kaW5nTmV4dFBoYXNlID0gbmV4dFBoYXNlO1xuICAgIHRoaXMuc3luY1RlbGVtZXRyeVVJKCk7XG4gICAgdGhpcy5zeW5jQWN0aW9uVUkoKTtcbiAgfVxuXG4gIHByaXZhdGUgcGVuZGluZ05leHRQaGFzZTogQ2FzZVBoYXNlIHwgbnVsbCA9IG51bGw7XG5cbiAgcHJpdmF0ZSBoYW5kbGVEcm91Z2h0UGxhY2VtZW50KHlWYWw6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGMgPSB0aGlzLmdldEN1cnJlbnRDYXNlKCk7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdkYXRhX2Ryb3VnaHQnIHx8ICFjLmRhdGFEcm91Z2h0IHx8IHRoaXMuZHJvdWdodFJldmVhbGVkKSByZXR1cm47XG5cbiAgICB0aGlzLmRyb3VnaHRFc3RpbWF0ZVkgPSB5VmFsO1xuICAgIHRoaXMuZHJvdWdodFJldmVhbGVkID0gdHJ1ZTtcblxuICAgIGNvbnN0IHlTcGFuID0gYy55UmFuZ2VbMV0gLSBjLnlSYW5nZVswXTtcbiAgICBjb25zdCBlcnJOb3JtID0gTWF0aC5hYnMoeVZhbCAtIGMuZGF0YURyb3VnaHQudHJ1ZVkpIC8geVNwYW47XG5cbiAgICBpZiAoZXJyTm9ybSA8PSAwLjA4NSkge1xuICAgICAgdGhpcy5zdHJlYWsgKz0gMTtcbiAgICAgIHRoaXMuZHJvdWdodEJvbnVzZXMgKz0gMTtcbiAgICAgIGNvbnN0IGJvbnVzUHRzID0gTWF0aC5yb3VuZCg1MDAgKiB0aGlzLmdldE11bHRpcGxpZXIoKSk7XG4gICAgICB0aGlzLnNjb3JlICs9IGJvbnVzUHRzO1xuICAgICAgdGhpcy5sYXN0Q2FzZVNjb3JlRGVsdGEgKz0gYm9udXNQdHM7XG4gICAgICB0aGlzLnRpbWVSZW1haW5pbmcgPSBNYXRoLm1pbigyNDAsIHRoaXMudGltZVJlbWFpbmluZyArIDEyKTtcbiAgICAgIHRoaXMucGVyc2lzdEhpZ2hTY29yZSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5T3B0aW1hbFB1bHNlKCk7XG4gICAgICB0aGlzLnRyaWdnZXJQdWxzZSgnIzEwYjk4MScpO1xuICAgICAgdGhpcy5hZGRDYWxsb3V0KFxuICAgICAgICAnUFJFQ0lTSU9OIElOVEVSUE9MQVRJT04hJyxcbiAgICAgICAgYCske2JvbnVzUHRzfSBQVFMgXHUwMEI3ICsxMnMgVElNRSBCT05VU2AsXG4gICAgICAgICcjMzRkMzk5JyxcbiAgICAgICAgMC41LFxuICAgICAgICAwLjM1LFxuICAgICAgKTtcbiAgICB9IGVsc2UgaWYgKGVyck5vcm0gPD0gMC4xOCkge1xuICAgICAgY29uc3QgYm9udXNQdHMgPSBNYXRoLnJvdW5kKDI1MCAqIHRoaXMuZ2V0TXVsdGlwbGllcigpKTtcbiAgICAgIHRoaXMuc2NvcmUgKz0gYm9udXNQdHM7XG4gICAgICB0aGlzLmxhc3RDYXNlU2NvcmVEZWx0YSArPSBib251c1B0cztcbiAgICAgIHRoaXMudGltZVJlbWFpbmluZyA9IE1hdGgubWluKDI0MCwgdGhpcy50aW1lUmVtYWluaW5nICsgNik7XG4gICAgICB0aGlzLnBlcnNpc3RIaWdoU2NvcmUoKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNvcnJlY3QoKTtcbiAgICAgIHRoaXMuYWRkQ2FsbG91dChcbiAgICAgICAgJ0NMT1NFIEVTVElNQVRFJyxcbiAgICAgICAgYCske2JvbnVzUHRzfSBQVFMgXHUwMEI3ICs2cyBUSU1FYCxcbiAgICAgICAgJyMzOGJkZjgnLFxuICAgICAgICAwLjUsXG4gICAgICAgIDAuMzUsXG4gICAgICApO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnN0cmVhayA9IDA7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlJbmNvcnJlY3QoKTtcbiAgICAgIHRoaXMuYWRkQ2FsbG91dChcbiAgICAgICAgJ0VTVElNQVRFIE9GRi1UUkVORCcsXG4gICAgICAgIGBUcnVlIHZhbHVlOiAke2Zvcm1hdE51bWJlcihjLmRhdGFEcm91Z2h0LnRydWVZLCAyKX0gJHtjLnlVbml0fWAsXG4gICAgICAgICcjZmI3MTg1JyxcbiAgICAgICAgMC41LFxuICAgICAgICAwLjM1LFxuICAgICAgKTtcbiAgICB9XG5cbiAgICB0aGlzLnBlbmRpbmdOZXh0UGhhc2UgPSAnZGlhZ25vc2VfcmVzaWR1YWwnO1xuICAgIHRoaXMuZHJvdWdodEFkdmFuY2VUaW1lciA9IDEuMjU7XG4gICAgdGhpcy5zeW5jVGVsZW1ldHJ5VUkoKTtcbiAgICB0aGlzLnN5bmNBY3Rpb25VSSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVSZXNpZHVhbERpYWdub3NpcyhjaG9pY2U6IFJlc2lkdWFsUGF0dGVybik6IHZvaWQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAnZGlhZ25vc2VfcmVzaWR1YWwnKSByZXR1cm47XG4gICAgY29uc3QgYyA9IHRoaXMuZ2V0Q3VycmVudENhc2UoKTtcbiAgICBjb25zdCBjb3JyZWN0ID0gY2hvaWNlID09PSBjLnJlc2lkdWFsUGF0dGVybjtcblxuICAgIGlmIChjb3JyZWN0KSB7XG4gICAgICB0aGlzLnN0cmVhayArPSAxO1xuICAgICAgY29uc3QgcHRzID0gTWF0aC5yb3VuZCg0NTAgKiB0aGlzLmdldE11bHRpcGxpZXIoKSk7XG4gICAgICB0aGlzLnNjb3JlICs9IHB0cztcbiAgICAgIHRoaXMubGFzdENhc2VTY29yZURlbHRhICs9IHB0cztcbiAgICAgIHRoaXMucGVyc2lzdEhpZ2hTY29yZSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q29ycmVjdCgpO1xuICAgICAgdGhpcy50cmlnZ2VyUHVsc2UoJyMxMGI5ODEnKTtcbiAgICAgIHRoaXMuYWRkQ2FsbG91dChcbiAgICAgICAgJ1JFU0lEVUFMIERJQUdOT1NJUyBDT05GSVJNRUQnLFxuICAgICAgICBgKyR7cHRzfSBQVFNgLFxuICAgICAgICAnIzM0ZDM5OScsXG4gICAgICAgIDAuNSxcbiAgICAgICAgMC4zNSxcbiAgICAgICk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc3RyZWFrID0gMDtcbiAgICAgIHRoaXMubGl2ZXMgPSBNYXRoLm1heCgwLCB0aGlzLmxpdmVzIC0gMSk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlJbmNvcnJlY3QoKTtcbiAgICAgIHRoaXMuYWRkQ2FsbG91dChcbiAgICAgICAgJ01JU0RJQUdOT1NFRCBQQVRURVJOJyxcbiAgICAgICAgYy5yZXNpZHVhbFBhdHRlcm4gPT09ICdub25saW5lYXInXG4gICAgICAgICAgPyAnTG9vayBmb3IgdGhlIGN1cnZlIGluIHRoZSBSZXNpZHVhbCBQbG90ISdcbiAgICAgICAgICA6ICdSZXNpZHVhbHMgYXJlIHJhbmRvbWx5IHNjYXR0ZXJlZCBhcm91bmQgMC4nLFxuICAgICAgICAnI2ZiNzE4NScsXG4gICAgICAgIDAuNSxcbiAgICAgICAgMC4zNSxcbiAgICAgICk7XG4gICAgICBpZiAodGhpcy5saXZlcyA8PSAwKSB7XG4gICAgICAgIHRoaXMuZW5kR2FtZShmYWxzZSk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmxhc3RDYXNlVGFrZWF3YXkgPSBjLnJlc2lkdWFsRXhwbGFuYXRpb247XG4gICAgdGhpcy5zeW5jVGVsZW1ldHJ5VUkoKTtcblxuICAgIGlmIChjLmV4dHJhcG9sYXRpb24pIHtcbiAgICAgIHRoaXMuc2V0UGhhc2UoJ2V4dHJhcG9sYXRpb25fY2hlY2snKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5jb21wbGV0ZUNhc2UoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZUV4dHJhcG9sYXRpb25DaG9pY2UoY2hvc2VSZWNrbGVzczogYm9vbGVhbik6IHZvaWQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAnZXh0cmFwb2xhdGlvbl9jaGVjaycpIHJldHVybjtcbiAgICBjb25zdCBjID0gdGhpcy5nZXRDdXJyZW50Q2FzZSgpO1xuICAgIGlmICghYy5leHRyYXBvbGF0aW9uKSB7XG4gICAgICB0aGlzLmNvbXBsZXRlQ2FzZSgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IGNvcnJlY3QgPSBjaG9zZVJlY2tsZXNzID09PSBjLmV4dHJhcG9sYXRpb24uaXNSZWNrbGVzcztcbiAgICBpZiAoY29ycmVjdCkge1xuICAgICAgdGhpcy5zdHJlYWsgKz0gMTtcbiAgICAgIGNvbnN0IHB0cyA9IE1hdGgucm91bmQoNDUwICogdGhpcy5nZXRNdWx0aXBsaWVyKCkpO1xuICAgICAgdGhpcy5zY29yZSArPSBwdHM7XG4gICAgICB0aGlzLmxhc3RDYXNlU2NvcmVEZWx0YSArPSBwdHM7XG4gICAgICB0aGlzLnBlcnNpc3RIaWdoU2NvcmUoKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNvcnJlY3QoKTtcbiAgICAgIHRoaXMudHJpZ2dlclB1bHNlKCcjMTBiOTgxJyk7XG4gICAgICB0aGlzLmFkZENhbGxvdXQoJ0VYVFJBUE9MQVRJT04gSEFaQVJEIEZMQUdHRUQhJywgYCske3B0c30gUFRTYCwgJyMzNGQzOTknLCAwLjUsIDAuMzUpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnN0cmVhayA9IDA7XG4gICAgICB0aGlzLmxpdmVzID0gTWF0aC5tYXgoMCwgdGhpcy5saXZlcyAtIDEpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5SW5jb3JyZWN0KCk7XG4gICAgICB0aGlzLmFkZENhbGxvdXQoJ0VYVFJBUE9MQVRJT04gV0FSTklORyBNSVNTRUQnLCAnLTEgSU5URUdSSVRZJywgJyNmYjcxODUnLCAwLjUsIDAuMzUpO1xuICAgICAgaWYgKHRoaXMubGl2ZXMgPD0gMCkge1xuICAgICAgICB0aGlzLmVuZEdhbWUoZmFsc2UpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy5sYXN0Q2FzZVRha2Vhd2F5ID0gYCR7Yy5yZXNpZHVhbEV4cGxhbmF0aW9ufSAke2MuZXh0cmFwb2xhdGlvbi5leHBsYW5hdGlvbn1gO1xuICAgIHRoaXMuc3luY1RlbGVtZXRyeVVJKCk7XG4gICAgdGhpcy5jb21wbGV0ZUNhc2UoKTtcbiAgfVxuXG4gIHByaXZhdGUgY29tcGxldGVDYXNlKCk6IHZvaWQge1xuICAgIHRoaXMuY2FzZXNDbGVhcmVkICs9IDE7XG4gICAgdGhpcy5wZXJzaXN0SGlnaFNjb3JlKCk7XG4gICAgdGhpcy5hdWRpby5wbGF5Q2FzZUNvbXBsZXRlKCk7XG5cbiAgICBjb25zdCBjID0gdGhpcy5nZXRDdXJyZW50Q2FzZSgpO1xuICAgIGNvbnN0IGlzTGFzdCA9IHRoaXMuY2FzZUluZGV4ID49IENBU0VTLmxlbmd0aCAtIDE7XG5cbiAgICB0aGlzLnNjcmVlbiA9ICdjYXNlX3N1bW1hcnknO1xuICAgIHRoaXMuZG9tLnN1bW1hcnlCYWRnZS50ZXh0Q29udGVudCA9IGBDQVNFICR7Yy5udW1iZXJ9LyR7Q0FTRVMubGVuZ3RofSBDT01QTEVURSBcdTAwQjcgJHtjLmNhdGVnb3J5fWA7XG4gICAgdGhpcy5kb20uc3VtbWFyeVRpdGxlLnRleHRDb250ZW50ID0gYy50aXRsZTtcbiAgICB0aGlzLmRvbS5zdW1tYXJ5Qm9keS50ZXh0Q29udGVudCA9IHRoaXMubGFzdENhc2VUYWtlYXdheSB8fCBjLnJlc2lkdWFsRXhwbGFuYXRpb247XG4gICAgdGhpcy5kb20uc3VtbWFyeVN0YXRzLmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJzdGF0LXBpbGxcIj48c3Bhbj5DQVNFIFBUUzwvc3Bhbj48c3Ryb25nPiske3RoaXMubGFzdENhc2VTY29yZURlbHRhLnRvTG9jYWxlU3RyaW5nKCl9PC9zdHJvbmc+PC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwic3RhdC1waWxsXCI+PHNwYW4+Q09SUkVMQVRJT04gcjwvc3Bhbj48c3Ryb25nPiR7dGhpcy5jdXJyZW50T2xzLnIgPj0gMCA/ICcrJyA6ICcnfSR7dGhpcy5jdXJyZW50T2xzLnIudG9GaXhlZCgyKX08L3N0cm9uZz48L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJzdGF0LXBpbGxcIj48c3Bhbj5SQU5LPC9zcGFuPjxzdHJvbmc+JHtnZXRSYW5rRm9yU2NvcmUodGhpcy5zY29yZSl9PC9zdHJvbmc+PC9kaXY+XG4gICAgYDtcbiAgICB0aGlzLmRvbS5zdW1tYXJ5TmV4dEJ0bi50ZXh0Q29udGVudCA9IGlzTGFzdCA/ICdWSUVXIEZJTkFMIFJFUE9SVCcgOiAnTkVYVCBDQVNFIEZJTEUgXHUyMTkyJztcbiAgICB0aGlzLmRvbS5zdW1tYXJ5T3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHByaXZhdGUgYWR2YW5jZUFmdGVyU3VtbWFyeSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgIHRoaXMuZG9tLnN1bW1hcnlPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIGlmICh0aGlzLmNhc2VJbmRleCA+PSBDQVNFUy5sZW5ndGggLSAxKSB7XG4gICAgICB0aGlzLmVuZEdhbWUodHJ1ZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgdGhpcy5sYXN0Q2FzZVNjb3JlRGVsdGEgPSAwO1xuICAgICAgdGhpcy5sb2FkQ2FzZSh0aGlzLmNhc2VJbmRleCArIDEsIGZhbHNlKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGVuZEdhbWUoY29tcGxldGVkQWxsOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAnZ2FtZW92ZXInO1xuICAgIHRoaXMucGVyc2lzdEhpZ2hTY29yZSgpO1xuICAgIHRoaXMuZG9tLnN1bW1hcnlPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZG9tLmdhbWVvdmVyUmFuay50ZXh0Q29udGVudCA9IGNvbXBsZXRlZEFsbFxuICAgICAgPyBnZXRSYW5rRm9yU2NvcmUodGhpcy5zY29yZSlcbiAgICAgIDogJ0NPTlNPTEUgT0ZGTElORSc7XG4gICAgdGhpcy5kb20uZ2FtZW92ZXJTY29yZS50ZXh0Q29udGVudCA9IE1hdGgucm91bmQodGhpcy5zY29yZSkudG9Mb2NhbGVTdHJpbmcoKTtcbiAgICB0aGlzLmRvbS5nYW1lb3ZlckJlc3QudGV4dENvbnRlbnQgPSBNYXRoLnJvdW5kKHRoaXMuaGlnaFNjb3JlKS50b0xvY2FsZVN0cmluZygpO1xuICAgIHRoaXMuZG9tLmdhbWVvdmVyU3RhdHMuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cInN0YXQtcGlsbFwiPjxzcGFuPkNBU0VTIFNPTFZFRDwvc3Bhbj48c3Ryb25nPiR7dGhpcy5jYXNlc0NsZWFyZWR9LyR7Q0FTRVMubGVuZ3RofTwvc3Ryb25nPjwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cInN0YXQtcGlsbFwiPjxzcGFuPkRST1VHSFQgQk9OVVNFUzwvc3Bhbj48c3Ryb25nPiR7dGhpcy5kcm91Z2h0Qm9udXNlc308L3N0cm9uZz48L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJzdGF0LXBpbGxcIj48c3Bhbj5USU1FIExFRlQ8L3NwYW4+PHN0cm9uZz4ke01hdGguY2VpbCh0aGlzLnRpbWVSZW1haW5pbmcpfXM8L3N0cm9uZz48L2Rpdj5cbiAgICBgO1xuICAgIHRoaXMuZG9tLmdhbWVvdmVyT3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHByaXZhdGUgc3luY0FjdGlvblVJKCk6IHZvaWQge1xuICAgIGNvbnN0IGMgPSB0aGlzLmdldEN1cnJlbnRDYXNlKCk7XG4gICAgY29uc3QgYnRucyA9IHRoaXMuZG9tLmFjdGlvbkJ1dHRvbnM7XG4gICAgYnRucy5pbm5lckhUTUwgPSAnJztcblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAnb3V0bGllcl9sYWInKSB7XG4gICAgICB0aGlzLmRvbS5hY3Rpb25Qcm9tcHQudGV4dENvbnRlbnQgPVxuICAgICAgICBjLm91dGxpZXJIaW50ID8/XG4gICAgICAgICdEcmFnIG9yIHRvZ2dsZSB0aGUgbWFnZW50YSBvdXRsaWVyIHRvIHNlZSBob3cgaXQgeWFua3MgciBhbmQgc2xvcGUgbSwgdGhlbiBxdWFyYW50aW5lIGl0Lic7XG5cbiAgICAgIGNvbnN0IHRvZ2dsZUJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgdG9nZ2xlQnRuLmNsYXNzTmFtZSA9ICdidG4gYnRuLXNlY29uZGFyeSc7XG4gICAgICB0b2dnbGVCdG4udGV4dENvbnRlbnQgPSB0aGlzLm91dGxpZXJBY3RpdmUgPyAnT1VUTElFUjogSU5DTFVERUQnIDogJ09VVExJRVI6IEVYQ0xVREVEJztcbiAgICAgIHRvZ2dsZUJ0bi5vbmNsaWNrID0gKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgIHRoaXMub3V0bGllckFjdGl2ZSA9ICF0aGlzLm91dGxpZXJBY3RpdmU7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheU91dGxpZXJUb2dnbGUodGhpcy5vdXRsaWVyQWN0aXZlKTtcbiAgICAgICAgdGhpcy5yZWNvbXB1dGVFdmFsKCk7XG4gICAgICAgIHRoaXMuc3luY0FjdGlvblVJKCk7XG4gICAgICAgIHRoaXMuc3luY1RlbGVtZXRyeVVJKCk7XG4gICAgICB9O1xuXG4gICAgICBjb25zdCBxdWFyYW50aW5lQnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBxdWFyYW50aW5lQnRuLmNsYXNzTmFtZSA9ICdidG4gYnRuLXByaW1hcnknO1xuICAgICAgcXVhcmFudGluZUJ0bi50ZXh0Q29udGVudCA9ICdRVUFSQU5USU5FICYgRklUIExJTkUnO1xuICAgICAgcXVhcmFudGluZUJ0bi5vbmNsaWNrID0gKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgIHRoaXMub3V0bGllckFjdGl2ZSA9IGZhbHNlO1xuICAgICAgICB0aGlzLm91dGxpZXJRdWFyYW50aW5lZCA9IHRydWU7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUNvcnJlY3QoKTtcbiAgICAgICAgdGhpcy5hZGRDYWxsb3V0KCdPVVRMSUVSIFFVQVJBTlRJTkVEJywgJ05vdyBmaXQgdGhlIGNsZWFuIHRyZW5kIGxpbmUhJywgJyMzNGQzOTknLCAwLjUsIDAuMzIpO1xuICAgICAgICB0aGlzLnNldFBoYXNlKCdmaXRfbGluZScpO1xuICAgICAgfTtcblxuICAgICAgYnRucy5hcHBlbmQodG9nZ2xlQnRuLCBxdWFyYW50aW5lQnRuKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ2ZpdF9saW5lJykge1xuICAgICAgY29uc3QgY29hcnNlID0gd2luZG93Lm1hdGNoTWVkaWE/LignKHBvaW50ZXI6IGNvYXJzZSknKS5tYXRjaGVzO1xuICAgICAgdGhpcy5kb20uYWN0aW9uUHJvbXB0LnRleHRDb250ZW50ID0gdGhpcy5jdXJyZW50RXZhbC5pc09wdGltYWxcbiAgICAgICAgPyAnT1BUSU1BTCBGSVQgQUNISUVWRUQgXHUyMDE0IEhvbGQgc3RlYWR5IG9yIHRhcCBMT0NLIEZJVCEnXG4gICAgICAgIDogY29hcnNlXG4gICAgICAgICAgPyAnRHJhZyBoYW5kbGVzIEEgJiBCIHRvIHNocmluayB0aGUgZ2xvd2luZyBzcXVhcmVkLXJlc2lkdWFsIGJveGVzLidcbiAgICAgICAgICA6ICdEcmFnIGhhbmRsZXMgQSAmIEIgKG9yIGFycm93IGtleXMpIHRvIG1pbmltaXplIHNxdWFyZWQtcmVzaWR1YWwgYm94ZXMuJztcblxuICAgICAgY29uc3Qgc3FCdG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIHNxQnRuLmNsYXNzTmFtZSA9ICdidG4gYnRuLXNlY29uZGFyeSc7XG4gICAgICBzcUJ0bi50ZXh0Q29udGVudCA9IHRoaXMuc2hvd1NxdWFyZXMgPyAnU1FVQVJFUzogT04nIDogJ1NRVUFSRVM6IE9GRic7XG4gICAgICBzcUJ0bi5vbmNsaWNrID0gKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICAgIHRoaXMuc2hvd1NxdWFyZXMgPSAhdGhpcy5zaG93U3F1YXJlcztcbiAgICAgICAgdGhpcy5zeW5jQWN0aW9uVUkoKTtcbiAgICAgIH07XG5cbiAgICAgIGNvbnN0IGxvY2tCdG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGxvY2tCdG4uY2xhc3NOYW1lID0gdGhpcy5jdXJyZW50RXZhbC5pc09wdGltYWxcbiAgICAgICAgPyAnYnRuIGJ0bi1lbWVyYWxkJ1xuICAgICAgICA6ICdidG4gYnRuLXByaW1hcnknO1xuICAgICAgbG9ja0J0bi50ZXh0Q29udGVudCA9IHRoaXMuY3VycmVudEV2YWwuaXNPcHRpbWFsID8gJ0xPQ0sgT1BUSU1BTCBGSVQnIDogJ0xPQ0sgRklUJztcbiAgICAgIGxvY2tCdG4ub25jbGljayA9ICgpID0+IHtcbiAgICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICB0aGlzLmxvY2tUcmVuZExpbmUodHJ1ZSk7XG4gICAgICB9O1xuXG4gICAgICBidG5zLmFwcGVuZChzcUJ0biwgbG9ja0J0bik7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdkYXRhX2Ryb3VnaHQnKSB7XG4gICAgICB0aGlzLmRvbS5hY3Rpb25Qcm9tcHQudGV4dENvbnRlbnQgPVxuICAgICAgICBjLmRhdGFEcm91Z2h0Py5wcm9tcHQgPz8gJ1RhcCB0aGUgYW1iZXIgdmVydGljYWwgc2NhbmxpbmUgdG8gZXN0aW1hdGUgdGhlIG1pc3NpbmcgdmFsdWUuJztcbiAgICAgIGNvbnN0IGJhZGdlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBiYWRnZS5jbGFzc05hbWUgPSAnZHJvdWdodC1waWxsJztcbiAgICAgIGJhZGdlLnRleHRDb250ZW50ID0gdGhpcy5kcm91Z2h0UmV2ZWFsZWRcbiAgICAgICAgPyAnRVNUSU1BVEUgUkVDT1JERUQnXG4gICAgICAgIDogdGhpcy5kcm91Z2h0SG92ZXJZICE9PSBudWxsXG4gICAgICAgICAgPyBgRVNUOiAke2Zvcm1hdE51bWJlcih0aGlzLmRyb3VnaHRIb3ZlclksIDIpfSAke2MueVVuaXR9YFxuICAgICAgICAgIDogJ1RBUCBHUkFQSCBUTyBJTlRFUlBPTEFURSc7XG4gICAgICBidG5zLmFwcGVuZChiYWRnZSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdkaWFnbm9zZV9yZXNpZHVhbCcpIHtcbiAgICAgIHRoaXMuZG9tLmFjdGlvblByb21wdC50ZXh0Q29udGVudCA9XG4gICAgICAgICdJbnNwZWN0IHRoZSBSZXNpZHVhbCBQbG90IG9uIHRoZSByaWdodDogaXMgdGhlIHJlc2lkdWFsIHBhdHRlcm4gcmFuZG9tIG9yIGN1cnZlZD8nO1xuXG4gICAgICBjb25zdCBsaW5CdG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGxpbkJ0bi5jbGFzc05hbWUgPSAnYnRuIGJ0bi1wcmltYXJ5JztcbiAgICAgIGxpbkJ0bi50ZXh0Q29udGVudCA9ICdMSU5FQVIgKFJBTkRPTSBTQ0FUVEVSKSc7XG4gICAgICBsaW5CdG4ub25jbGljayA9ICgpID0+IHtcbiAgICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICB0aGlzLmhhbmRsZVJlc2lkdWFsRGlhZ25vc2lzKCdsaW5lYXInKTtcbiAgICAgIH07XG5cbiAgICAgIGNvbnN0IG5vbmxpbkJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgbm9ubGluQnRuLmNsYXNzTmFtZSA9ICdidG4gYnRuLWFtYmVyJztcbiAgICAgIG5vbmxpbkJ0bi50ZXh0Q29udGVudCA9ICdOT05MSU5FQVIgKENVUlZFRCknO1xuICAgICAgbm9ubGluQnRuLm9uY2xpY2sgPSAoKSA9PiB7XG4gICAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgICAgdGhpcy5oYW5kbGVSZXNpZHVhbERpYWdub3Npcygnbm9ubGluZWFyJyk7XG4gICAgICB9O1xuXG4gICAgICBidG5zLmFwcGVuZChsaW5CdG4sIG5vbmxpbkJ0bik7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdleHRyYXBvbGF0aW9uX2NoZWNrJyAmJiBjLmV4dHJhcG9sYXRpb24pIHtcbiAgICAgIHRoaXMuZG9tLmFjdGlvblByb21wdC50ZXh0Q29udGVudCA9IGMuZXh0cmFwb2xhdGlvbi5xdWVzdGlvbjtcblxuICAgICAgY29uc3Qgc2FmZUJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgc2FmZUJ0bi5jbGFzc05hbWUgPSAnYnRuIGJ0bi1zZWNvbmRhcnknO1xuICAgICAgc2FmZUJ0bi50ZXh0Q29udGVudCA9ICdSRUxJQUJMRSBJTlRFUlBPTEFUSU9OJztcbiAgICAgIHNhZmVCdG4ub25jbGljayA9ICgpID0+IHtcbiAgICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICB0aGlzLmhhbmRsZUV4dHJhcG9sYXRpb25DaG9pY2UoZmFsc2UpO1xuICAgICAgfTtcblxuICAgICAgY29uc3QgaGF6YXJkQnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBoYXphcmRCdG4uY2xhc3NOYW1lID0gJ2J0biBidG4tZGFuZ2VyJztcbiAgICAgIGhhemFyZEJ0bi50ZXh0Q29udGVudCA9ICdSRUNLTEVTUyBFWFRSQVBPTEFUSU9OJztcbiAgICAgIGhhemFyZEJ0bi5vbmNsaWNrID0gKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgIHRoaXMuaGFuZGxlRXh0cmFwb2xhdGlvbkNob2ljZSh0cnVlKTtcbiAgICAgIH07XG5cbiAgICAgIGJ0bnMuYXBwZW5kKHNhZmVCdG4sIGhhemFyZEJ0bik7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzeW5jVGVsZW1ldHJ5VUkoKTogdm9pZCB7XG4gICAgY29uc3QgYyA9IHRoaXMuZ2V0Q3VycmVudENhc2UoKTtcbiAgICB0aGlzLmRvbS5odWRDYXNlQmFkZ2UudGV4dENvbnRlbnQgPSBgQ0FTRSAke2MubnVtYmVyfS8ke0NBU0VTLmxlbmd0aH0gXHUwMEI3ICR7Yy5jYXRlZ29yeX1gO1xuICAgIHRoaXMuZG9tLmh1ZENhc2VUaXRsZS50ZXh0Q29udGVudCA9IGMudGl0bGU7XG5cbiAgICBjb25zdCBtaW5zID0gTWF0aC5mbG9vcihNYXRoLm1heCgwLCB0aGlzLnRpbWVSZW1haW5pbmcpIC8gNjApO1xuICAgIGNvbnN0IHNlY3MgPSBNYXRoLmZsb29yKE1hdGgubWF4KDAsIHRoaXMudGltZVJlbWFpbmluZykgJSA2MCk7XG4gICAgdGhpcy5kb20uaHVkVGltZXIudGV4dENvbnRlbnQgPSBgJHtTdHJpbmcobWlucykucGFkU3RhcnQoMiwgJzAnKX06JHtTdHJpbmcoc2VjcykucGFkU3RhcnQoMiwgJzAnKX1gO1xuICAgIHRoaXMuZG9tLmh1ZFRpbWVyLmNsYXNzTGlzdC50b2dnbGUoJ2xvdy10aW1lJywgdGhpcy50aW1lUmVtYWluaW5nIDw9IDI1KTtcblxuICAgIHRoaXMuZG9tLmh1ZFN0cmVhay50ZXh0Q29udGVudCA9IGAke3RoaXMuZ2V0TXVsdGlwbGllcigpLnRvRml4ZWQoMil9eGA7XG4gICAgdGhpcy5kb20uaHVkU2NvcmUudGV4dENvbnRlbnQgPSBNYXRoLnJvdW5kKHRoaXMuc2NvcmUpLnRvTG9jYWxlU3RyaW5nKCk7XG4gICAgdGhpcy5kb20uaHVkUmFuay50ZXh0Q29udGVudCA9IGdldFJhbmtGb3JTY29yZSh0aGlzLnNjb3JlKTtcblxuICAgIC8vIENvcnJlbGF0aW9uIHIgZ2F1Z2VcbiAgICBjb25zdCByID0gdGhpcy5jdXJyZW50T2xzLnI7XG4gICAgdGhpcy5kb20uclZhbHVlLnRleHRDb250ZW50ID0gYCR7ciA+PSAwID8gJysnIDogJyd9JHtyLnRvRml4ZWQoMyl9YDtcbiAgICBjb25zdCBwY3QgPSAoKHIgKyAxKSAvIDIpICogMTAwO1xuICAgIHRoaXMuZG9tLnJOZWVkbGUuc3R5bGUubGVmdCA9IGAke01hdGgubWF4KDIsIE1hdGgubWluKDk4LCBwY3QpKX0lYDtcblxuICAgIGNvbnN0IGFic1IgPSBNYXRoLmFicyhyKTtcbiAgICBsZXQgckRlc2MgPSAnV0VBSyc7XG4gICAgaWYgKGFic1IgPj0gMC44NSkgckRlc2MgPSByID49IDAgPyAnU1RST05HIFBPU0lUSVZFJyA6ICdTVFJPTkcgTkVHQVRJVkUnO1xuICAgIGVsc2UgaWYgKGFic1IgPj0gMC42KSByRGVzYyA9IHIgPj0gMCA/ICdNT0RFUkFURSBQT1MnIDogJ01PREVSQVRFIE5FRyc7XG4gICAgZWxzZSByRGVzYyA9ICdXRUFLIC8gRElTVE9SVEVEJztcbiAgICB0aGlzLmRvbS5yU3RyZW5ndGgudGV4dENvbnRlbnQgPSByRGVzYztcbiAgICB0aGlzLmRvbS5yU3RyZW5ndGguY2xhc3NOYW1lID1cbiAgICAgIGFic1IgPj0gMC44NSA/ICdyLXN0cmVuZ3RoIHN0cm9uZycgOiBhYnNSID49IDAuNiA/ICdyLXN0cmVuZ3RoIG1vZCcgOiAnci1zdHJlbmd0aCB3ZWFrJztcblxuICAgIC8vIFNTUiAmIEZpdCAlXG4gICAgdGhpcy5kb20uc3NyVmFsdWUudGV4dENvbnRlbnQgPSBmb3JtYXROdW1iZXIodGhpcy5jdXJyZW50RXZhbC5zc3IsIDEpO1xuICAgIGNvbnN0IGZpdFBjdCA9IHRoaXMuY3VycmVudEV2YWwuZml0UGN0O1xuICAgIHRoaXMuZG9tLmZpdFBjdFZhbHVlLnRleHRDb250ZW50ID0gYCR7Zml0UGN0LnRvRml4ZWQoMSl9JWA7XG4gICAgdGhpcy5kb20uZml0QmFyRmlsbC5zdHlsZS53aWR0aCA9IGAke2ZpdFBjdH0lYDtcbiAgICB0aGlzLmRvbS5maXRCYXJGaWxsLmNsYXNzTGlzdC50b2dnbGUoJ29wdGltYWwnLCB0aGlzLmN1cnJlbnRFdmFsLmlzT3B0aW1hbCk7XG5cbiAgICAvLyBMaXZlIGVxdWF0aW9uXG4gICAgY29uc3QgYWN0aXZlU2xvcGUgPVxuICAgICAgdGhpcy5waGFzZSA9PT0gJ291dGxpZXJfbGFiJ1xuICAgICAgICA/IHRoaXMuY3VycmVudE9scy5zbG9wZVxuICAgICAgICA6IGxpbmVGcm9tRW5kcG9pbnRzKGMueFJhbmdlWzBdLCB0aGlzLnlMZWZ0LCBjLnhSYW5nZVsxXSwgdGhpcy55UmlnaHQpLnNsb3BlO1xuICAgIGNvbnN0IGFjdGl2ZUludGVyY2VwdCA9XG4gICAgICB0aGlzLnBoYXNlID09PSAnb3V0bGllcl9sYWInXG4gICAgICAgID8gdGhpcy5jdXJyZW50T2xzLmludGVyY2VwdFxuICAgICAgICA6IGxpbmVGcm9tRW5kcG9pbnRzKGMueFJhbmdlWzBdLCB0aGlzLnlMZWZ0LCBjLnhSYW5nZVsxXSwgdGhpcy55UmlnaHQpLmludGVyY2VwdDtcbiAgICBjb25zdCBzaWduID0gYWN0aXZlSW50ZXJjZXB0ID49IDAgPyAnKycgOiAnXHUyMjEyJztcbiAgICB0aGlzLmRvbS5lcVZhbHVlLnRleHRDb250ZW50ID0gYFx1MDE3NyA9ICR7Zm9ybWF0TnVtYmVyKGFjdGl2ZVNsb3BlLCAyKX14ICR7c2lnbn0gJHtmb3JtYXROdW1iZXIoTWF0aC5hYnMoYWN0aXZlSW50ZXJjZXB0KSwgMil9YDtcblxuICAgIHRoaXMuZG9tLnJlc2lkdWFsQmFkZ2UuY2xhc3NMaXN0LnRvZ2dsZShcbiAgICAgICdoaWdobGlnaHQnLFxuICAgICAgdGhpcy5waGFzZSA9PT0gJ2RpYWdub3NlX3Jlc2lkdWFsJyxcbiAgICApO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRDYW52YXNMb2NhbFBvcyhldjogUG9pbnRlckV2ZW50KTogeyBweDogbnVtYmVyOyBweTogbnVtYmVyIH0ge1xuICAgIGNvbnN0IGJvdW5kcyA9IHRoaXMuZG9tLm1haW5DYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHB4OiBldi5jbGllbnRYIC0gYm91bmRzLmxlZnQsXG4gICAgICBweTogZXYuY2xpZW50WSAtIGJvdW5kcy50b3AsXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgaGl0VGVzdE1haW4ocHg6IG51bWJlciwgcHk6IG51bWJlcik6ICdsZWZ0JyB8ICdyaWdodCcgfCAnbGluZScgfCAnb3V0bGllcicgfCBudWxsIHtcbiAgICBjb25zdCBjID0gdGhpcy5nZXRDdXJyZW50Q2FzZSgpO1xuICAgIGNvbnN0IHJlY3QgPSBnZXRNYWluUGxvdFJlY3QodGhpcy5tYWluV2lkdGgsIHRoaXMubWFpbkhlaWdodCk7XG5cbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ291dGxpZXJfbGFiJyAmJiB0aGlzLm91dGxpZXJBY3RpdmUpIHtcbiAgICAgIGNvbnN0IG91dCA9IHRoaXMuZ2V0T3V0bGllclBvaW50KCk7XG4gICAgICBpZiAob3V0KSB7XG4gICAgICAgIGNvbnN0IG9wID0gZGF0YVRvUGl4ZWwob3V0LngsIG91dC55LCBjLnhSYW5nZSwgYy55UmFuZ2UsIHJlY3QpO1xuICAgICAgICBpZiAoTWF0aC5oeXBvdChweCAtIG9wLnB4LCBweSAtIG9wLnB5KSA8PSAzNCkge1xuICAgICAgICAgIHJldHVybiAnb3V0bGllcic7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnBoYXNlICE9PSAnZml0X2xpbmUnKSByZXR1cm4gbnVsbDtcblxuICAgIGNvbnN0IHBMZWZ0ID0gZGF0YVRvUGl4ZWwoYy54UmFuZ2VbMF0sIHRoaXMueUxlZnQsIGMueFJhbmdlLCBjLnlSYW5nZSwgcmVjdCk7XG4gICAgY29uc3QgcFJpZ2h0ID0gZGF0YVRvUGl4ZWwoYy54UmFuZ2VbMV0sIHRoaXMueVJpZ2h0LCBjLnhSYW5nZSwgYy55UmFuZ2UsIHJlY3QpO1xuXG4gICAgaWYgKE1hdGguaHlwb3QocHggLSBwTGVmdC5weCwgcHkgLSBwTGVmdC5weSkgPD0gMzQpIHJldHVybiAnbGVmdCc7XG4gICAgaWYgKE1hdGguaHlwb3QocHggLSBwUmlnaHQucHgsIHB5IC0gcFJpZ2h0LnB5KSA8PSAzNCkgcmV0dXJuICdyaWdodCc7XG5cbiAgICAvLyBDaGVjayBkaXN0YW5jZSB0byBsaW5lIHNlZ21lbnRcbiAgICBjb25zdCBkeCA9IHBSaWdodC5weCAtIHBMZWZ0LnB4O1xuICAgIGNvbnN0IGR5ID0gcFJpZ2h0LnB5IC0gcExlZnQucHk7XG4gICAgY29uc3QgbGVuU3EgPSBkeCAqIGR4ICsgZHkgKiBkeTtcbiAgICBpZiAobGVuU3EgPiAxKSB7XG4gICAgICBjb25zdCB0ID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgKChweCAtIHBMZWZ0LnB4KSAqIGR4ICsgKHB5IC0gcExlZnQucHkpICogZHkpIC8gbGVuU3EpKTtcbiAgICAgIGNvbnN0IHByb2pYID0gcExlZnQucHggKyB0ICogZHg7XG4gICAgICBjb25zdCBwcm9qWSA9IHBMZWZ0LnB5ICsgdCAqIGR5O1xuICAgICAgaWYgKE1hdGguaHlwb3QocHggLSBwcm9qWCwgcHkgLSBwcm9qWSkgPD0gMjIpIHtcbiAgICAgICAgcmV0dXJuICdsaW5lJztcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cblxuICBwcml2YXRlIGJpbmRFdmVudHMoKTogdm9pZCB7XG4gICAgdGhpcy5kb20uc3RhcnRCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnN0YXJ0R2FtZSgpKTtcbiAgICB0aGlzLmRvbS5zdW1tYXJ5TmV4dEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuYWR2YW5jZUFmdGVyU3VtbWFyeSgpKTtcbiAgICB0aGlzLmRvbS5yZXN0YXJ0QnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zdGFydEdhbWUoKSk7XG5cbiAgICB0aGlzLmRvbS5tdXRlQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgbXV0ZWQgPSB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMuZG9tLm11dGVCdG4udGV4dENvbnRlbnQgPSBtdXRlZCA/ICdBVURJTzogT0ZGJyA6ICdBVURJTzogT04nO1xuICAgICAgdGhpcy5kb20ubXV0ZUJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdtdXRlZCcsIG11dGVkKTtcbiAgICB9KTtcblxuICAgIGNvbnN0IGNhbnZhcyA9IHRoaXMuZG9tLm1haW5DYW52YXM7XG4gICAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGV2KSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuXG4gICAgICBjb25zdCB7IHB4LCBweSB9ID0gdGhpcy5nZXRDYW52YXNMb2NhbFBvcyhldik7XG4gICAgICBjb25zdCBjID0gdGhpcy5nZXRDdXJyZW50Q2FzZSgpO1xuICAgICAgY29uc3QgcmVjdCA9IGdldE1haW5QbG90UmVjdCh0aGlzLm1haW5XaWR0aCwgdGhpcy5tYWluSGVpZ2h0KTtcblxuICAgICAgaWYgKHRoaXMucGhhc2UgPT09ICdkYXRhX2Ryb3VnaHQnICYmICF0aGlzLmRyb3VnaHRSZXZlYWxlZCkge1xuICAgICAgICBpZiAocHggPj0gcmVjdC5sZWZ0ICYmIHB4IDw9IHJlY3QucmlnaHQgJiYgcHkgPj0gcmVjdC50b3AgJiYgcHkgPD0gcmVjdC5ib3R0b20pIHtcbiAgICAgICAgICBjb25zdCBkID0gcGl4ZWxUb0RhdGEocHgsIHB5LCBjLnhSYW5nZSwgYy55UmFuZ2UsIHJlY3QpO1xuICAgICAgICAgIGNvbnN0IGNsYW1wZWRZID0gTWF0aC5tYXgoYy55UmFuZ2VbMF0sIE1hdGgubWluKGMueVJhbmdlWzFdLCBkLnkpKTtcbiAgICAgICAgICB0aGlzLmhhbmRsZURyb3VnaHRQbGFjZW1lbnQoY2xhbXBlZFkpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgY29uc3QgaGl0ID0gdGhpcy5oaXRUZXN0TWFpbihweCwgcHkpO1xuICAgICAgaWYgKGhpdCkge1xuICAgICAgICB0aGlzLmRyYWdUYXJnZXQgPSBoaXQ7XG4gICAgICAgIHRoaXMuYWN0aXZlUG9pbnRlcklkID0gZXYucG9pbnRlcklkO1xuICAgICAgICBjYW52YXMuc2V0UG9pbnRlckNhcHR1cmUoZXYucG9pbnRlcklkKTtcbiAgICAgICAgaWYgKGhpdCA9PT0gJ2xpbmUnKSB7XG4gICAgICAgICAgY29uc3QgZCA9IHBpeGVsVG9EYXRhKHB4LCBweSwgYy54UmFuZ2UsIGMueVJhbmdlLCByZWN0KTtcbiAgICAgICAgICB0aGlzLmRyYWdPZmZzZXRZID0gZC55O1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICBjYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCAoZXYpID0+IHtcbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICBjb25zdCB7IHB4LCBweSB9ID0gdGhpcy5nZXRDYW52YXNMb2NhbFBvcyhldik7XG4gICAgICBjb25zdCBjID0gdGhpcy5nZXRDdXJyZW50Q2FzZSgpO1xuICAgICAgY29uc3QgcmVjdCA9IGdldE1haW5QbG90UmVjdCh0aGlzLm1haW5XaWR0aCwgdGhpcy5tYWluSGVpZ2h0KTtcblxuICAgICAgaWYgKHRoaXMucGhhc2UgPT09ICdkYXRhX2Ryb3VnaHQnICYmICF0aGlzLmRyb3VnaHRSZXZlYWxlZCkge1xuICAgICAgICBpZiAocHggPj0gcmVjdC5sZWZ0ICYmIHB4IDw9IHJlY3QucmlnaHQgJiYgcHkgPj0gcmVjdC50b3AgJiYgcHkgPD0gcmVjdC5ib3R0b20pIHtcbiAgICAgICAgICBjb25zdCBkID0gcGl4ZWxUb0RhdGEocHgsIHB5LCBjLnhSYW5nZSwgYy55UmFuZ2UsIHJlY3QpO1xuICAgICAgICAgIHRoaXMuZHJvdWdodEhvdmVyWSA9IE1hdGgubWF4KGMueVJhbmdlWzBdLCBNYXRoLm1pbihjLnlSYW5nZVsxXSwgZC55KSk7XG4gICAgICAgICAgdGhpcy5zeW5jQWN0aW9uVUkoKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aGlzLmRyb3VnaHRIb3ZlclkgPSBudWxsO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgaWYgKHRoaXMuZHJhZ1RhcmdldCAmJiB0aGlzLmFjdGl2ZVBvaW50ZXJJZCA9PT0gZXYucG9pbnRlcklkKSB7XG4gICAgICAgIGNvbnN0IGQgPSBwaXhlbFRvRGF0YShweCwgcHksIGMueFJhbmdlLCBjLnlSYW5nZSwgcmVjdCk7XG4gICAgICAgIGNvbnN0IHlNaW4gPSBjLnlSYW5nZVswXTtcbiAgICAgICAgY29uc3QgeU1heCA9IGMueVJhbmdlWzFdO1xuXG4gICAgICAgIGlmICh0aGlzLmRyYWdUYXJnZXQgPT09ICdsZWZ0Jykge1xuICAgICAgICAgIHRoaXMueUxlZnQgPSBNYXRoLm1heCh5TWluLCBNYXRoLm1pbih5TWF4LCBkLnkpKTtcbiAgICAgICAgfSBlbHNlIGlmICh0aGlzLmRyYWdUYXJnZXQgPT09ICdyaWdodCcpIHtcbiAgICAgICAgICB0aGlzLnlSaWdodCA9IE1hdGgubWF4KHlNaW4sIE1hdGgubWluKHlNYXgsIGQueSkpO1xuICAgICAgICB9IGVsc2UgaWYgKHRoaXMuZHJhZ1RhcmdldCA9PT0gJ2xpbmUnKSB7XG4gICAgICAgICAgY29uc3QgZGVsdGFZID0gZC55IC0gdGhpcy5kcmFnT2Zmc2V0WTtcbiAgICAgICAgICB0aGlzLmRyYWdPZmZzZXRZID0gZC55O1xuICAgICAgICAgIHRoaXMueUxlZnQgPSBNYXRoLm1heCh5TWluLCBNYXRoLm1pbih5TWF4LCB0aGlzLnlMZWZ0ICsgZGVsdGFZKSk7XG4gICAgICAgICAgdGhpcy55UmlnaHQgPSBNYXRoLm1heCh5TWluLCBNYXRoLm1pbih5TWF4LCB0aGlzLnlSaWdodCArIGRlbHRhWSkpO1xuICAgICAgICB9IGVsc2UgaWYgKHRoaXMuZHJhZ1RhcmdldCA9PT0gJ291dGxpZXInKSB7XG4gICAgICAgICAgY29uc3Qgb3V0ID0gdGhpcy5nZXRPdXRsaWVyUG9pbnQoKTtcbiAgICAgICAgICBpZiAob3V0KSB7XG4gICAgICAgICAgICBvdXQueCA9IE1hdGgubWF4KGMueFJhbmdlWzBdLCBNYXRoLm1pbihjLnhSYW5nZVsxXSwgZC54KSk7XG4gICAgICAgICAgICBvdXQueSA9IE1hdGgubWF4KHlNaW4sIE1hdGgubWluKHlNYXgsIGQueSkpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IHByZXZPcHQgPSB0aGlzLmN1cnJlbnRFdmFsLmlzT3B0aW1hbDtcbiAgICAgICAgdGhpcy5yZWNvbXB1dGVFdmFsKCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheURyYWdUaWNrKHRoaXMuY3VycmVudEV2YWwuZml0UGN0KTtcbiAgICAgICAgdGhpcy5zeW5jVGVsZW1ldHJ5VUkoKTtcbiAgICAgICAgaWYgKHByZXZPcHQgIT09IHRoaXMuY3VycmVudEV2YWwuaXNPcHRpbWFsKSB7XG4gICAgICAgICAgdGhpcy5zeW5jQWN0aW9uVUkoKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5ob3ZlckhhbmRsZSA9IHRoaXMuaGl0VGVzdE1haW4ocHgsIHB5KTtcbiAgICAgICAgY2FudmFzLnN0eWxlLmN1cnNvciA9IHRoaXMuaG92ZXJIYW5kbGVcbiAgICAgICAgICA/ICdncmFiJ1xuICAgICAgICAgIDogdGhpcy5waGFzZSA9PT0gJ2RhdGFfZHJvdWdodCdcbiAgICAgICAgICAgID8gJ2Nyb3NzaGFpcidcbiAgICAgICAgICAgIDogJ2RlZmF1bHQnO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgY29uc3QgZW5kRHJhZyA9IChldjogUG9pbnRlckV2ZW50KSA9PiB7XG4gICAgICBpZiAodGhpcy5hY3RpdmVQb2ludGVySWQgPT09IGV2LnBvaW50ZXJJZCkge1xuICAgICAgICB0aGlzLmRyYWdUYXJnZXQgPSBudWxsO1xuICAgICAgICB0aGlzLmFjdGl2ZVBvaW50ZXJJZCA9IG51bGw7XG4gICAgICB9XG4gICAgfTtcbiAgICBjYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgZW5kRHJhZyk7XG4gICAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCBlbmREcmFnKTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGV2KSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScgJiYgKGV2LmtleSA9PT0gJ0VudGVyJyB8fCBldi5rZXkgPT09ICcgJykpIHtcbiAgICAgICAgZXYucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAnY2FzZV9zdW1tYXJ5JyAmJiAoZXYua2V5ID09PSAnRW50ZXInIHx8IGV2LmtleSA9PT0gJyAnKSkge1xuICAgICAgICBldi5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLmFkdmFuY2VBZnRlclN1bW1hcnkoKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcblxuICAgICAgdGhpcy5rZXlzRG93bi5hZGQoZXYua2V5KTtcbiAgICAgIGlmICh0aGlzLnBoYXNlID09PSAnZml0X2xpbmUnICYmIChldi5rZXkgPT09ICdFbnRlcicgfHwgZXYua2V5ID09PSAnICcpKSB7XG4gICAgICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMubG9ja1RyZW5kTGluZSh0cnVlKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXl1cCcsIChldikgPT4ge1xuICAgICAgdGhpcy5rZXlzRG93bi5kZWxldGUoZXYua2V5KTtcbiAgICB9KTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCAoKSA9PiB0aGlzLmhhbmRsZVJlc2l6ZSgpKTtcbiAgfVxuXG4gIHB1YmxpYyBoYW5kbGVSZXNpemUoKTogdm9pZCB7XG4gICAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG5cbiAgICBjb25zdCBtUmVjdCA9IHRoaXMuZG9tLm1haW5DYW52YXMucGFyZW50RWxlbWVudD8uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgaWYgKG1SZWN0ICYmIG1SZWN0LndpZHRoID4gMCAmJiBtUmVjdC5oZWlnaHQgPiAwKSB7XG4gICAgICB0aGlzLm1haW5XaWR0aCA9IE1hdGguZmxvb3IobVJlY3Qud2lkdGgpO1xuICAgICAgdGhpcy5tYWluSGVpZ2h0ID0gTWF0aC5mbG9vcihtUmVjdC5oZWlnaHQpO1xuICAgICAgdGhpcy5kb20ubWFpbkNhbnZhcy53aWR0aCA9IE1hdGguZmxvb3IodGhpcy5tYWluV2lkdGggKiBkcHIpO1xuICAgICAgdGhpcy5kb20ubWFpbkNhbnZhcy5oZWlnaHQgPSBNYXRoLmZsb29yKHRoaXMubWFpbkhlaWdodCAqIGRwcik7XG4gICAgICB0aGlzLm1haW5DdHguc2V0VHJhbnNmb3JtKGRwciwgMCwgMCwgZHByLCAwLCAwKTtcbiAgICB9XG5cbiAgICBjb25zdCByUmVjdCA9IHRoaXMuZG9tLnJlc2lkdWFsQ2FudmFzLnBhcmVudEVsZW1lbnQ/LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGlmIChyUmVjdCAmJiByUmVjdC53aWR0aCA+IDAgJiYgclJlY3QuaGVpZ2h0ID4gMCkge1xuICAgICAgdGhpcy5yZXNXaWR0aCA9IE1hdGguZmxvb3IoclJlY3Qud2lkdGgpO1xuICAgICAgdGhpcy5yZXNIZWlnaHQgPSBNYXRoLmZsb29yKHJSZWN0LmhlaWdodCk7XG4gICAgICB0aGlzLmRvbS5yZXNpZHVhbENhbnZhcy53aWR0aCA9IE1hdGguZmxvb3IodGhpcy5yZXNXaWR0aCAqIGRwcik7XG4gICAgICB0aGlzLmRvbS5yZXNpZHVhbENhbnZhcy5oZWlnaHQgPSBNYXRoLmZsb29yKHRoaXMucmVzSGVpZ2h0ICogZHByKTtcbiAgICAgIHRoaXMucmVzQ3R4LnNldFRyYW5zZm9ybShkcHIsIDAsIDAsIGRwciwgMCwgMCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBwb2xsR2FtZXBhZChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgdGhpcy5waGFzZSAhPT0gJ2ZpdF9saW5lJykgcmV0dXJuO1xuICAgIGNvbnN0IHBhZHMgPSBuYXZpZ2F0b3IuZ2V0R2FtZXBhZHM/LigpO1xuICAgIGlmICghcGFkcykgcmV0dXJuO1xuICAgIGNvbnN0IHBhZCA9IHBhZHNbMF07XG4gICAgaWYgKCFwYWQpIHJldHVybjtcblxuICAgIGNvbnN0IGMgPSB0aGlzLmdldEN1cnJlbnRDYXNlKCk7XG4gICAgY29uc3QgeVNwYW4gPSBjLnlSYW5nZVsxXSAtIGMueVJhbmdlWzBdO1xuICAgIGNvbnN0IHNwZWVkID0geVNwYW4gKiAwLjQ1ICogZHQ7XG4gICAgbGV0IGNoYW5nZWQgPSBmYWxzZTtcblxuICAgIGNvbnN0IGx5ID0gcGFkLmF4ZXNbMV0gPz8gMDtcbiAgICBjb25zdCByeSA9IHBhZC5heGVzWzNdID8/IDA7XG4gICAgaWYgKE1hdGguYWJzKGx5KSA+IDAuMTgpIHtcbiAgICAgIHRoaXMueUxlZnQgPSBNYXRoLm1heChjLnlSYW5nZVswXSwgTWF0aC5taW4oYy55UmFuZ2VbMV0sIHRoaXMueUxlZnQgLSBseSAqIHNwZWVkKSk7XG4gICAgICBjaGFuZ2VkID0gdHJ1ZTtcbiAgICB9XG4gICAgaWYgKE1hdGguYWJzKHJ5KSA+IDAuMTgpIHtcbiAgICAgIHRoaXMueVJpZ2h0ID0gTWF0aC5tYXgoYy55UmFuZ2VbMF0sIE1hdGgubWluKGMueVJhbmdlWzFdLCB0aGlzLnlSaWdodCAtIHJ5ICogc3BlZWQpKTtcbiAgICAgIGNoYW5nZWQgPSB0cnVlO1xuICAgIH1cbiAgICBpZiAoY2hhbmdlZCkge1xuICAgICAgdGhpcy5yZWNvbXB1dGVFdmFsKCk7XG4gICAgICB0aGlzLnN5bmNUZWxlbWV0cnlVSSgpO1xuICAgIH1cbiAgICBjb25zdCBhUHJlc3NlZCA9IEJvb2xlYW4ocGFkLmJ1dHRvbnNbMF0/LnByZXNzZWQpO1xuICAgIGlmIChhUHJlc3NlZCAmJiAhdGhpcy5nYW1lcGFkTG9ja0RlYm91bmNlKSB7XG4gICAgICB0aGlzLmdhbWVwYWRMb2NrRGVib3VuY2UgPSB0cnVlO1xuICAgICAgdGhpcy5sb2NrVHJlbmRMaW5lKHRydWUpO1xuICAgIH0gZWxzZSBpZiAoIWFQcmVzc2VkKSB7XG4gICAgICB0aGlzLmdhbWVwYWRMb2NrRGVib3VuY2UgPSBmYWxzZTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc3RlcChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGF1c2VkKSByZXR1cm47XG4gICAgY29uc3QgY2xhbXBlZER0ID0gTWF0aC5taW4oMC4xLCBNYXRoLm1heCgwLCBkdCkpO1xuICAgIHRoaXMuZWxhcHNlZCArPSBjbGFtcGVkRHQ7XG5cbiAgICAvLyBBbmltYXRlZCB0aXRsZSBkZW1vIHRyZW5kIGxpbmVcbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIGNvbnN0IGMgPSB0aGlzLmdldEN1cnJlbnRDYXNlKCk7XG4gICAgICBjb25zdCBvbHMgPSB0aGlzLmN1cnJlbnRPbHM7XG4gICAgICBjb25zdCBvcHRMID0gb2xzLnNsb3BlICogYy54UmFuZ2VbMF0gKyBvbHMuaW50ZXJjZXB0O1xuICAgICAgY29uc3Qgb3B0UiA9IG9scy5zbG9wZSAqIGMueFJhbmdlWzFdICsgb2xzLmludGVyY2VwdDtcbiAgICAgIGNvbnN0IHdhdmUgPSBNYXRoLnNpbih0aGlzLmVsYXBzZWQgKiAwLjkpO1xuICAgICAgY29uc3QgeVNwYW4gPSBjLnlSYW5nZVsxXSAtIGMueVJhbmdlWzBdO1xuICAgICAgdGhpcy55TGVmdCA9IG9wdEwgKyB3YXZlICogeVNwYW4gKiAwLjE0O1xuICAgICAgdGhpcy55UmlnaHQgPSBvcHRSIC0gd2F2ZSAqIHlTcGFuICogMC4xNDtcbiAgICAgIHRoaXMucmVjb21wdXRlRXZhbCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIFB1bHNlIHdhdmUgdXBkYXRlXG4gICAgaWYgKHRoaXMucHVsc2VXYXZlLmFjdGl2ZSkge1xuICAgICAgdGhpcy5wdWxzZVdhdmUucHJvZ3Jlc3MgKz0gY2xhbXBlZER0ICogMS4zNTtcbiAgICAgIGlmICh0aGlzLnB1bHNlV2F2ZS5wcm9ncmVzcyA+PSAxKSB7XG4gICAgICAgIHRoaXMucHVsc2VXYXZlLmFjdGl2ZSA9IGZhbHNlO1xuICAgICAgICB0aGlzLnB1bHNlV2F2ZS5wcm9ncmVzcyA9IDA7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gRmxvYXRpbmcgY2FsbG91dHMgdXBkYXRlXG4gICAgZm9yIChsZXQgaSA9IHRoaXMuY2FsbG91dHMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIHRoaXMuY2FsbG91dHNbaV0uYWdlICs9IGNsYW1wZWREdDtcbiAgICAgIGlmICh0aGlzLmNhbGxvdXRzW2ldLmFnZSA+PSB0aGlzLmNhbGxvdXRzW2ldLmR1cmF0aW9uKSB7XG4gICAgICAgIHRoaXMuY2FsbG91dHMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG5cbiAgICAvLyBDb3VudGRvd24gdGltZXJcbiAgICB0aGlzLnRpbWVSZW1haW5pbmcgPSBNYXRoLm1heCgwLCB0aGlzLnRpbWVSZW1haW5pbmcgLSBjbGFtcGVkRHQpO1xuICAgIGlmICh0aGlzLnRpbWVSZW1haW5pbmcgPD0gMCkge1xuICAgICAgdGhpcy5lbmRHYW1lKGZhbHNlKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBQZW5kaW5nIHBoYXNlIHRyYW5zaXRpb24gdGltZXIgKGFmdGVyIG9wdGltYWwgZml0IG9yIGRhdGEgZHJvdWdodCByZXZlYWwpXG4gICAgaWYgKHRoaXMuZHJvdWdodEFkdmFuY2VUaW1lciA+IDAgJiYgdGhpcy5wZW5kaW5nTmV4dFBoYXNlKSB7XG4gICAgICB0aGlzLmRyb3VnaHRBZHZhbmNlVGltZXIgLT0gY2xhbXBlZER0O1xuICAgICAgaWYgKHRoaXMuZHJvdWdodEFkdmFuY2VUaW1lciA8PSAwKSB7XG4gICAgICAgIGNvbnN0IG5leHQgPSB0aGlzLnBlbmRpbmdOZXh0UGhhc2U7XG4gICAgICAgIHRoaXMucGVuZGluZ05leHRQaGFzZSA9IG51bGw7XG4gICAgICAgIHRoaXMuc2V0UGhhc2UobmV4dCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gS2V5Ym9hcmQgZmluZS10dW5pbmcgZm9yIHRyZW5kIGxpbmVcbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ2ZpdF9saW5lJyAmJiAhdGhpcy5waGFzZUxvY2tlZCkge1xuICAgICAgY29uc3QgYyA9IHRoaXMuZ2V0Q3VycmVudENhc2UoKTtcbiAgICAgIGNvbnN0IHlTcGFuID0gYy55UmFuZ2VbMV0gLSBjLnlSYW5nZVswXTtcbiAgICAgIGNvbnN0IHN0ZXBZID0geVNwYW4gKiAwLjM1ICogY2xhbXBlZER0O1xuICAgICAgbGV0IG1vdmVkID0gZmFsc2U7XG5cbiAgICAgIGlmICh0aGlzLmtleXNEb3duLmhhcygnQXJyb3dVcCcpIHx8IHRoaXMua2V5c0Rvd24uaGFzKCd3JykpIHtcbiAgICAgICAgdGhpcy55TGVmdCA9IE1hdGgubWluKGMueVJhbmdlWzFdLCB0aGlzLnlMZWZ0ICsgc3RlcFkpO1xuICAgICAgICB0aGlzLnlSaWdodCA9IE1hdGgubWluKGMueVJhbmdlWzFdLCB0aGlzLnlSaWdodCArIHN0ZXBZKTtcbiAgICAgICAgbW92ZWQgPSB0cnVlO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMua2V5c0Rvd24uaGFzKCdBcnJvd0Rvd24nKSB8fCB0aGlzLmtleXNEb3duLmhhcygncycpKSB7XG4gICAgICAgIHRoaXMueUxlZnQgPSBNYXRoLm1heChjLnlSYW5nZVswXSwgdGhpcy55TGVmdCAtIHN0ZXBZKTtcbiAgICAgICAgdGhpcy55UmlnaHQgPSBNYXRoLm1heChjLnlSYW5nZVswXSwgdGhpcy55UmlnaHQgLSBzdGVwWSk7XG4gICAgICAgIG1vdmVkID0gdHJ1ZTtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLmtleXNEb3duLmhhcygnQXJyb3dMZWZ0JykgfHwgdGhpcy5rZXlzRG93bi5oYXMoJ2EnKSkge1xuICAgICAgICB0aGlzLnlMZWZ0ID0gTWF0aC5taW4oYy55UmFuZ2VbMV0sIHRoaXMueUxlZnQgKyBzdGVwWSk7XG4gICAgICAgIHRoaXMueVJpZ2h0ID0gTWF0aC5tYXgoYy55UmFuZ2VbMF0sIHRoaXMueVJpZ2h0IC0gc3RlcFkpO1xuICAgICAgICBtb3ZlZCA9IHRydWU7XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5rZXlzRG93bi5oYXMoJ0Fycm93UmlnaHQnKSB8fCB0aGlzLmtleXNEb3duLmhhcygnZCcpKSB7XG4gICAgICAgIHRoaXMueUxlZnQgPSBNYXRoLm1heChjLnlSYW5nZVswXSwgdGhpcy55TGVmdCAtIHN0ZXBZKTtcbiAgICAgICAgdGhpcy55UmlnaHQgPSBNYXRoLm1pbihjLnlSYW5nZVsxXSwgdGhpcy55UmlnaHQgKyBzdGVwWSk7XG4gICAgICAgIG1vdmVkID0gdHJ1ZTtcbiAgICAgIH1cblxuICAgICAgaWYgKG1vdmVkKSB7XG4gICAgICAgIGNvbnN0IHByZXZPcHQgPSB0aGlzLmN1cnJlbnRFdmFsLmlzT3B0aW1hbDtcbiAgICAgICAgdGhpcy5yZWNvbXB1dGVFdmFsKCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheURyYWdUaWNrKHRoaXMuY3VycmVudEV2YWwuZml0UGN0KTtcbiAgICAgICAgaWYgKHByZXZPcHQgIT09IHRoaXMuY3VycmVudEV2YWwuaXNPcHRpbWFsKSB7XG4gICAgICAgICAgdGhpcy5zeW5jQWN0aW9uVUkoKTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICB0aGlzLnBvbGxHYW1lcGFkKGNsYW1wZWREdCk7XG5cbiAgICAgIC8vIE9wdGltYWwgaG9sZCBhdXRvLWxvY2sgd2hlbiBwbGF5ZXIgaG9sZHMgc3RlYWR5IGluIHRoZSBncmVlbiB6b25lXG4gICAgICBpZiAodGhpcy5jdXJyZW50RXZhbC5pc09wdGltYWwgJiYgIXRoaXMuZHJhZ1RhcmdldCkge1xuICAgICAgICB0aGlzLm9wdGltYWxIb2xkVGltZXIgKz0gY2xhbXBlZER0O1xuICAgICAgICBpZiAodGhpcy5vcHRpbWFsSG9sZFRpbWVyID49IHRoaXMub3B0aW1hbEhvbGREdXJhdGlvbikge1xuICAgICAgICAgIHRoaXMubG9ja1RyZW5kTGluZShmYWxzZSk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAoIXRoaXMuY3VycmVudEV2YWwuaXNPcHRpbWFsKSB7XG4gICAgICAgIHRoaXMub3B0aW1hbEhvbGRUaW1lciA9IE1hdGgubWF4KDAsIHRoaXMub3B0aW1hbEhvbGRUaW1lciAtIGNsYW1wZWREdCAqIDIpO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMuc3luY1RlbGVtZXRyeVVJKCk7XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyKCk6IHZvaWQge1xuICAgIGNvbnN0IGMgPSB0aGlzLmdldEN1cnJlbnRDYXNlKCk7XG4gICAgY29uc3QgeyBzbG9wZSwgaW50ZXJjZXB0IH0gPSBsaW5lRnJvbUVuZHBvaW50cyhcbiAgICAgIGMueFJhbmdlWzBdLFxuICAgICAgdGhpcy55TGVmdCxcbiAgICAgIGMueFJhbmdlWzFdLFxuICAgICAgdGhpcy55UmlnaHQsXG4gICAgKTtcblxuICAgIHJlbmRlck1haW5TY2F0dGVycGxvdCh0aGlzLm1haW5DdHgsIHRoaXMubWFpbldpZHRoLCB0aGlzLm1haW5IZWlnaHQsIHtcbiAgICAgIHRpbWU6IHRoaXMuZWxhcHNlZCxcbiAgICAgIGNhc2VEZWY6IGMsXG4gICAgICBhY3RpdmVQb2ludHM6IHRoaXMuZ2V0QWN0aXZlUG9pbnRzKCksXG4gICAgICBvdXRsaWVyUG9pbnQ6IHRoaXMuZ2V0T3V0bGllclBvaW50KCksXG4gICAgICBvdXRsaWVyQWN0aXZlOiB0aGlzLm91dGxpZXJBY3RpdmUsXG4gICAgICBvdXRsaWVyUXVhcmFudGluZWQ6IHRoaXMub3V0bGllclF1YXJhbnRpbmVkLFxuICAgICAgcGhhc2U6IHRoaXMucGhhc2UsXG4gICAgICB5TGVmdDogdGhpcy55TGVmdCxcbiAgICAgIHlSaWdodDogdGhpcy55UmlnaHQsXG4gICAgICBzbG9wZSxcbiAgICAgIGludGVyY2VwdCxcbiAgICAgIG9sczogdGhpcy5jdXJyZW50T2xzLFxuICAgICAgZXZhbFJlczogdGhpcy5jdXJyZW50RXZhbCxcbiAgICAgIHNob3dTcXVhcmVzOiB0aGlzLnNob3dTcXVhcmVzLFxuICAgICAgaG92ZXJIYW5kbGU6IHRoaXMuaG92ZXJIYW5kbGUsXG4gICAgICBkcmFnVGFyZ2V0OiB0aGlzLmRyYWdUYXJnZXQsXG4gICAgICBvcHRpbWFsSG9sZFByb2dyZXNzOiBNYXRoLm1pbigxLCB0aGlzLm9wdGltYWxIb2xkVGltZXIgLyB0aGlzLm9wdGltYWxIb2xkRHVyYXRpb24pLFxuICAgICAgcHVsc2VXYXZlOiB0aGlzLnB1bHNlV2F2ZSxcbiAgICAgIGNhbGxvdXRzOiB0aGlzLmNhbGxvdXRzLFxuICAgICAgZHJvdWdodEhvdmVyWTogdGhpcy5kcm91Z2h0SG92ZXJZLFxuICAgICAgZHJvdWdodEVzdGltYXRlWTogdGhpcy5kcm91Z2h0RXN0aW1hdGVZLFxuICAgICAgZHJvdWdodFJldmVhbGVkOiB0aGlzLmRyb3VnaHRSZXZlYWxlZCxcbiAgICAgIGlzVGl0bGVEZW1vOiB0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJyxcbiAgICB9KTtcblxuICAgIHJlbmRlclJlc2lkdWFsUGxvdChcbiAgICAgIHRoaXMucmVzQ3R4LFxuICAgICAgdGhpcy5yZXNXaWR0aCxcbiAgICAgIHRoaXMucmVzSGVpZ2h0LFxuICAgICAgYyxcbiAgICAgIHRoaXMuY3VycmVudEV2YWwsXG4gICAgICB0aGlzLnBoYXNlID09PSAnZGlhZ25vc2VfcmVzaWR1YWwnLFxuICAgICk7XG4gIH1cblxuICBwdWJsaWMgc3RhcnRMb29wKCk6IHZvaWQge1xuICAgIHRoaXMubGFzdFJhZk1zID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgY29uc3QgdGljayA9IChub3c6IG51bWJlcikgPT4ge1xuICAgICAgY29uc3QgZHQgPSAobm93IC0gdGhpcy5sYXN0UmFmTXMpIC8gMTAwMDtcbiAgICAgIHRoaXMubGFzdFJhZk1zID0gbm93O1xuICAgICAgdGhpcy5zdGVwKGR0KTtcbiAgICAgIHRoaXMucmVuZGVyKCk7XG4gICAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRpY2spO1xuICAgIH07XG4gICAgdGhpcy5yYWZJZCA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aWNrKTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRTdGF0ZVNuYXBzaG90KCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICBjb25zdCBjID0gdGhpcy5nZXRDdXJyZW50Q2FzZSgpO1xuICAgIGNvbnN0IHsgc2xvcGUsIGludGVyY2VwdCB9ID0gbGluZUZyb21FbmRwb2ludHMoXG4gICAgICBjLnhSYW5nZVswXSxcbiAgICAgIHRoaXMueUxlZnQsXG4gICAgICBjLnhSYW5nZVsxXSxcbiAgICAgIHRoaXMueVJpZ2h0LFxuICAgICk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBzY29yZTogTWF0aC5yb3VuZCh0aGlzLnNjb3JlKSxcbiAgICAgIGhpZ2hTY29yZTogTWF0aC5yb3VuZCh0aGlzLmhpZ2hTY29yZSksXG4gICAgICBsaXZlczogdGhpcy5saXZlcyxcbiAgICAgIGNhc2VJbmRleDogdGhpcy5jYXNlSW5kZXgsXG4gICAgICB0b3RhbENhc2VzOiBDQVNFUy5sZW5ndGgsXG4gICAgICBjYXNlVGl0bGU6IGMudGl0bGUsXG4gICAgICBwaGFzZTogdGhpcy5waGFzZSxcbiAgICAgIHRpbWVSZW1haW5pbmc6IE1hdGgucm91bmQodGhpcy50aW1lUmVtYWluaW5nICogMTApIC8gMTAsXG4gICAgICBzdHJlYWs6IHRoaXMuc3RyZWFrLFxuICAgICAgbXVsdGlwbGllcjogdGhpcy5nZXRNdWx0aXBsaWVyKCksXG4gICAgICByYW5rOiBnZXRSYW5rRm9yU2NvcmUodGhpcy5zY29yZSksXG4gICAgICBmaXRQY3Q6IE1hdGgucm91bmQodGhpcy5jdXJyZW50RXZhbC5maXRQY3QgKiAxMCkgLyAxMCxcbiAgICAgIGlzT3B0aW1hbDogdGhpcy5jdXJyZW50RXZhbC5pc09wdGltYWwsXG4gICAgICByOiBNYXRoLnJvdW5kKHRoaXMuY3VycmVudE9scy5yICogMTAwMCkgLyAxMDAwLFxuICAgICAgc3NyOiBNYXRoLnJvdW5kKHRoaXMuY3VycmVudEV2YWwuc3NyICogMTAwKSAvIDEwMCxcbiAgICAgIG1pblNTUjogTWF0aC5yb3VuZCh0aGlzLmN1cnJlbnRPbHMubWluU1NSICogMTAwKSAvIDEwMCxcbiAgICAgIHNsb3BlOiBNYXRoLnJvdW5kKHNsb3BlICogMTAwMCkgLyAxMDAwLFxuICAgICAgaW50ZXJjZXB0OiBNYXRoLnJvdW5kKGludGVyY2VwdCAqIDEwMDApIC8gMTAwMCxcbiAgICAgIG91dGxpZXJBY3RpdmU6IHRoaXMub3V0bGllckFjdGl2ZSxcbiAgICAgIG91dGxpZXJRdWFyYW50aW5lZDogdGhpcy5vdXRsaWVyUXVhcmFudGluZWQsXG4gICAgICBzaG93U3F1YXJlczogdGhpcy5zaG93U3F1YXJlcyxcbiAgICAgIG11dGVkOiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKSxcbiAgICAgIHBsYXllcjoge1xuICAgICAgICB5TGVmdDogdGhpcy55TGVmdCxcbiAgICAgICAgeVJpZ2h0OiB0aGlzLnlSaWdodCxcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgcmVnaXN0ZXJXaW5kb3dIYW5kbGUoKTogdm9pZCB7XG4gICAgY29uc3Qgc2VsZiA9IHRoaXM7XG4gICAgd2luZG93LmdhbWUgPSB7XG4gICAgICBnZXQgc3RhdGUoKSB7XG4gICAgICAgIHJldHVybiBzZWxmLmdldFN0YXRlU25hcHNob3QoKTtcbiAgICAgIH0sXG4gICAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5yb3VuZChzZWNvbmRzICogNjApKTtcbiAgICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICAgIHNlbGYuc3RlcChkdCk7XG4gICAgICAgIH1cbiAgICAgICAgc2VsZi5yZW5kZXIoKTtcbiAgICAgIH0sXG4gICAgICBwYXVzZSgpIHtcbiAgICAgICAgc2VsZi5wYXVzZWQgPSB0cnVlO1xuICAgICAgfSxcbiAgICAgIHJlc3VtZSgpIHtcbiAgICAgICAgc2VsZi5wYXVzZWQgPSBmYWxzZTtcbiAgICAgIH0sXG4gICAgICBzbmFwT3B0aW1hbCgpIHtcbiAgICAgICAgY29uc3QgYyA9IHNlbGYuZ2V0Q3VycmVudENhc2UoKTtcbiAgICAgICAgc2VsZi55TGVmdCA9IHNlbGYuY3VycmVudE9scy5zbG9wZSAqIGMueFJhbmdlWzBdICsgc2VsZi5jdXJyZW50T2xzLmludGVyY2VwdDtcbiAgICAgICAgc2VsZi55UmlnaHQgPSBzZWxmLmN1cnJlbnRPbHMuc2xvcGUgKiBjLnhSYW5nZVsxXSArIHNlbGYuY3VycmVudE9scy5pbnRlcmNlcHQ7XG4gICAgICAgIHNlbGYucmVjb21wdXRlRXZhbCgpO1xuICAgICAgICBzZWxmLnN5bmNUZWxlbWV0cnlVSSgpO1xuICAgICAgICBzZWxmLnN5bmNBY3Rpb25VSSgpO1xuICAgICAgICBzZWxmLnJlbmRlcigpO1xuICAgICAgfSxcbiAgICAgIHN0YXJ0R2FtZSgpIHtcbiAgICAgICAgc2VsZi5zdGFydEdhbWUoKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxufVxuIiwgImltcG9ydCB7IExhYkF1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBSZXNpZHVhbERldGVjdGl2ZUdhbWUgfSBmcm9tICcuL2dhbWUnO1xuXG5mdW5jdGlvbiBnZXRFbDxUIGV4dGVuZHMgSFRNTEVsZW1lbnQ+KGlkOiBzdHJpbmcpOiBUIHtcbiAgY29uc3QgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCk7XG4gIGlmICghZWwpIHRocm93IG5ldyBFcnJvcihgTWlzc2luZyByZXF1aXJlZCBET00gZWxlbWVudDogIyR7aWR9YCk7XG4gIHJldHVybiBlbCBhcyBUO1xufVxuXG5hc3luYyBmdW5jdGlvbiBib290KCk6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZG9jdW1lbnQuZm9udHMgJiYgZG9jdW1lbnQuZm9udHMucmVhZHkpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgZG9jdW1lbnQuZm9udHMucmVhZHk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBwcm9jZWVkIHdpdGggZmFsbGJhY2sgZm9udFxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGF1ZGlvID0gbmV3IExhYkF1ZGlvKCk7XG4gIHZvaWQgYXVkaW8uaW5pdCgpO1xuXG4gIGNvbnN0IGdhbWUgPSBuZXcgUmVzaWR1YWxEZXRlY3RpdmVHYW1lKFxuICAgIHtcbiAgICAgIHRpdGxlT3ZlcmxheTogZ2V0RWwoJ3RpdGxlLW92ZXJsYXknKSxcbiAgICAgIHN0YXJ0QnRuOiBnZXRFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ3N0YXJ0LWJ0bicpLFxuICAgICAgdGl0bGVCZXN0U2NvcmU6IGdldEVsKCd0aXRsZS1iZXN0LXNjb3JlJyksXG4gICAgICBzdW1tYXJ5T3ZlcmxheTogZ2V0RWwoJ3N1bW1hcnktb3ZlcmxheScpLFxuICAgICAgc3VtbWFyeUJhZGdlOiBnZXRFbCgnc3VtbWFyeS1iYWRnZScpLFxuICAgICAgc3VtbWFyeVRpdGxlOiBnZXRFbCgnc3VtbWFyeS10aXRsZScpLFxuICAgICAgc3VtbWFyeUJvZHk6IGdldEVsKCdzdW1tYXJ5LWJvZHknKSxcbiAgICAgIHN1bW1hcnlTdGF0czogZ2V0RWwoJ3N1bW1hcnktc3RhdHMnKSxcbiAgICAgIHN1bW1hcnlOZXh0QnRuOiBnZXRFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ3N1bW1hcnktbmV4dC1idG4nKSxcbiAgICAgIGdhbWVvdmVyT3ZlcmxheTogZ2V0RWwoJ2dhbWVvdmVyLW92ZXJsYXknKSxcbiAgICAgIGdhbWVvdmVyUmFuazogZ2V0RWwoJ2dhbWVvdmVyLXJhbmsnKSxcbiAgICAgIGdhbWVvdmVyU2NvcmU6IGdldEVsKCdnYW1lb3Zlci1zY29yZScpLFxuICAgICAgZ2FtZW92ZXJCZXN0OiBnZXRFbCgnZ2FtZW92ZXItYmVzdCcpLFxuICAgICAgZ2FtZW92ZXJTdGF0czogZ2V0RWwoJ2dhbWVvdmVyLXN0YXRzJyksXG4gICAgICByZXN0YXJ0QnRuOiBnZXRFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ3Jlc3RhcnQtYnRuJyksXG5cbiAgICAgIGh1ZENhc2VCYWRnZTogZ2V0RWwoJ2h1ZC1jYXNlLWJhZGdlJyksXG4gICAgICBodWRDYXNlVGl0bGU6IGdldEVsKCdodWQtY2FzZS10aXRsZScpLFxuICAgICAgaHVkVGltZXI6IGdldEVsKCdodWQtdGltZXInKSxcbiAgICAgIGh1ZFN0cmVhazogZ2V0RWwoJ2h1ZC1zdHJlYWsnKSxcbiAgICAgIGh1ZFNjb3JlOiBnZXRFbCgnaHVkLXNjb3JlJyksXG4gICAgICBodWRSYW5rOiBnZXRFbCgnaHVkLXJhbmsnKSxcbiAgICAgIG11dGVCdG46IGdldEVsPEhUTUxCdXR0b25FbGVtZW50PignbXV0ZS1idG4nKSxcblxuICAgICAgbWFpbkNhbnZhczogZ2V0RWw8SFRNTENhbnZhc0VsZW1lbnQ+KCdtYWluLWNhbnZhcycpLFxuICAgICAgcmVzaWR1YWxDYW52YXM6IGdldEVsPEhUTUxDYW52YXNFbGVtZW50PigncmVzaWR1YWwtY2FudmFzJyksXG5cbiAgICAgIHJWYWx1ZTogZ2V0RWwoJ3ItdmFsdWUnKSxcbiAgICAgIHJTdHJlbmd0aDogZ2V0RWwoJ3Itc3RyZW5ndGgnKSxcbiAgICAgIHJOZWVkbGU6IGdldEVsKCdyLW5lZWRsZScpLFxuICAgICAgc3NyVmFsdWU6IGdldEVsKCdzc3ItdmFsdWUnKSxcbiAgICAgIGZpdFBjdFZhbHVlOiBnZXRFbCgnZml0LXBjdC12YWx1ZScpLFxuICAgICAgZml0QmFyRmlsbDogZ2V0RWwoJ2ZpdC1iYXItZmlsbCcpLFxuICAgICAgZXFWYWx1ZTogZ2V0RWwoJ2VxLXZhbHVlJyksXG4gICAgICByZXNpZHVhbEJhZGdlOiBnZXRFbCgncmVzaWR1YWwtYmFkZ2UnKSxcblxuICAgICAgYWN0aW9uUHJvbXB0OiBnZXRFbCgnYWN0aW9uLXByb21wdCcpLFxuICAgICAgYWN0aW9uQnV0dG9uczogZ2V0RWwoJ2FjdGlvbi1idXR0b25zJyksXG4gICAgfSxcbiAgICBhdWRpbyxcbiAgKTtcblxuICBnYW1lLnN0YXJ0TG9vcCgpO1xufVxuXG5pZiAoZG9jdW1lbnQucmVhZHlTdGF0ZSA9PT0gJ2xvYWRpbmcnKSB7XG4gIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ0RPTUNvbnRlbnRMb2FkZWQnLCAoKSA9PiB2b2lkIGJvb3QoKSk7XG59IGVsc2Uge1xuICB2b2lkIGJvb3QoKTtcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7O0FBNERBLE1BQU0sMEJBQTBCO0FBR2hDLE1BQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFdBQVMsZ0JBQThDO0FBQ3JELFdBQVEsV0FBK0M7QUFBQSxFQUN6RDtBQUVBLFdBQVMsZ0JBQ1AsU0FDQSxJQUNZO0FBQ1osUUFBSSxpQkFBaUIsSUFBSSxPQUFPLEdBQUc7QUFDakMsYUFBTyxRQUFRLE9BQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsSUFDM0Q7QUFDQSxXQUFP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QU8sQ0FBQyxJQUFJLEVBQUUsT0FBTyxDQUFDO0FBQ3RDLGNBQU0sUUFBUSxRQUFRLE9BQU87QUFDN0IsWUFBSSxRQUFRO0FBRVosWUFBSSxLQUFLLFNBQVMsSUFBSSxTQUFTLEtBQUssS0FBSyxTQUFTLElBQUksR0FBRyxHQUFHO0FBQzFELGVBQUssUUFBUSxLQUFLLElBQUksRUFBRSxPQUFPLENBQUMsR0FBRyxLQUFLLFFBQVEsS0FBSztBQUNyRCxlQUFLLFNBQVMsS0FBSyxJQUFJLEVBQUUsT0FBTyxDQUFDLEdBQUcsS0FBSyxTQUFTLEtBQUs7QUFDdkQsa0JBQVE7QUFBQSxRQUNWO0FBQ0EsWUFBSSxLQUFLLFNBQVMsSUFBSSxXQUFXLEtBQUssS0FBSyxTQUFTLElBQUksR0FBRyxHQUFHO0FBQzVELGVBQUssUUFBUSxLQUFLLElBQUksRUFBRSxPQUFPLENBQUMsR0FBRyxLQUFLLFFBQVEsS0FBSztBQUNyRCxlQUFLLFNBQVMsS0FBSyxJQUFJLEVBQUUsT0FBTyxDQUFDLEdBQUcsS0FBSyxTQUFTLEtBQUs7QUFDdkQsa0JBQVE7QUFBQSxRQUNWO0FBQ0EsWUFBSSxLQUFLLFNBQVMsSUFBSSxXQUFXLEtBQUssS0FBSyxTQUFTLElBQUksR0FBRyxHQUFHO0FBQzVELGVBQUssUUFBUSxLQUFLLElBQUksRUFBRSxPQUFPLENBQUMsR0FBRyxLQUFLLFFBQVEsS0FBSztBQUNyRCxlQUFLLFNBQVMsS0FBSyxJQUFJLEVBQUUsT0FBTyxDQUFDLEdBQUcsS0FBSyxTQUFTLEtBQUs7QUFDdkQsa0JBQVE7QUFBQSxRQUNWO0FBQ0EsWUFBSSxLQUFLLFNBQVMsSUFBSSxZQUFZLEtBQUssS0FBSyxTQUFTLElBQUksR0FBRyxHQUFHO0FBQzdELGVBQUssUUFBUSxLQUFLLElBQUksRUFBRSxPQUFPLENBQUMsR0FBRyxLQUFLLFFBQVEsS0FBSztBQUNyRCxlQUFLLFNBQVMsS0FBSyxJQUFJLEVBQUUsT0FBTyxDQUFDLEdBQUcsS0FBSyxTQUFTLEtBQUs7QUFDdkQsa0JBQVE7QUFBQSxRQUNWO0FBRUEsWUFBSSxPQUFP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
