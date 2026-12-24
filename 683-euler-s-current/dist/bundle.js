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

  // src/audio.ts
  var AUDIO_TRACKS = {
    bgm: "assets/audio/bgm_ocean_lab.mp3",
    buoy_drop: "assets/audio/sfx_buoy_drop.wav",
    euler_step: "assets/audio/sfx_euler_step.wav",
    step_size: "assets/audio/sfx_step_size.wav",
    eq_correct: "assets/audio/sfx_eq_correct.wav",
    eq_wrong: "assets/audio/sfx_eq_wrong.wav",
    error_warn: "assets/audio/sfx_error_warn.wav",
    reboot: "assets/audio/sfx_reboot.wav",
    laser_sweep: "assets/audio/sfx_laser_sweep.wav",
    ui_click: "assets/audio/sfx_ui_click.wav"
  };
  var SoundController = class {
    manager;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.manager = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.65,
        muteStorageKey: "eulers_current_muted",
        defaultSfxMinGapMs: 45
      });
    }
    async preload() {
      if (this.loaded) return;
      this.loaded = true;
      try {
        await this.manager.load(AUDIO_TRACKS);
      } catch {
      }
    }
    unlockAndStartBgm() {
      this.manager.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.manager.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 600 });
      }
    }
    play(key, opts) {
      this.manager.unlock();
      this.manager.playSfx(key, opts);
    }
    toggleMute() {
      this.manager.unlock();
      return this.manager.toggleMute();
    }
    isMuted() {
      return this.manager.isMuted();
    }
    dispose() {
      this.manager.dispose();
    }
  };

  // src/levels.ts
  var STEP_SIZES = [1, 0.5, 0.25, 0.1];
  var LEVELS = [
    {
      id: 1,
      code: "SECTOR 01",
      title: "Coastal Drift",
      subtitle: "Exponential current & Euler step size",
      category: "slope-field",
      equationDisplay: "dy/dx = 0.5y",
      requireMatch: true,
      equationChoices: [
        { id: "pos_y", label: "dy/dx = 0.5y", hint: "Slopes grow steeper as y rises" },
        { id: "neg_y", label: "dy/dx = -0.5y", hint: "Slopes decay toward y = 0" },
        { id: "pos_x", label: "dy/dx = 0.5x", hint: "Slopes depend only on x" }
      ],
      correctChoiceId: "pos_y",
      xMin: -0.5,
      xMax: 4.5,
      yMin: -0.5,
      yMax: 5.5,
      anchors: [
        { x: 0, y: 0.8 },
        { x: 1, y: 1.32 }
      ],
      targetX: 3,
      tolerance: 0.55,
      criticalError: 0.9,
      defaultH: 1,
      plumes: [],
      insight: "Because dy/dx = 0.5y is concave up for y > 0, Euler tangents underestimate the true curve. Shrinking h cuts drift error.",
      dydx: (_x, y) => 0.5 * y,
      exactY: (x, x0, y0) => y0 * Math.exp(0.5 * (x - x0))
    },
    {
      id: 2,
      code: "SECTOR 02",
      title: "Eddy Shear",
      subtitle: "Diagonal isoclines & oblique asymptote",
      category: "slope-field",
      equationDisplay: "dy/dx = x - y",
      requireMatch: true,
      equationChoices: [
        { id: "x_minus_y", label: "dy/dx = x - y", hint: "Zero slope along the diagonal y = x" },
        { id: "y_minus_x", label: "dy/dx = y - x", hint: "Diverges away from y = x" },
        { id: "x_plus_y", label: "dy/dx = x + y", hint: "Steeply positive in quadrant I" }
      ],
      correctChoiceId: "x_minus_y",
      xMin: -0.5,
      xMax: 4.5,
      yMin: -0.5,
      yMax: 4.5,
      anchors: [
        { x: 0, y: 2.8 },
        { x: 1, y: 1.4 }
      ],
      targetX: 3.5,
      tolerance: 0.3,
      criticalError: 0.65,
      defaultH: 0.5,
      plumes: [],
      insight: "Along y = x the current is flat (dy/dx = 0). All solutions funnel onto the straight-line asymptote y = x - 1.",
      dydx: (x, y) => x - y,
      exactY: (x, x0, y0) => x - 1 + (y0 - x0 + 1) * Math.exp(-(x - x0))
    },
    {
      id: 3,
      code: "SECTOR 03",
      title: "Gyre Vortex",
      subtitle: "Circular current & centrifugal Euler drift",
      category: "slope-field",
      equationDisplay: "dy/dx = -x / y",
      requireMatch: true,
      equationChoices: [
        { id: "neg_x_over_y", label: "dy/dx = -x / y", hint: "Concentric circular arcs around origin" },
        { id: "pos_x_over_y", label: "dy/dx = x / y", hint: "Hyperbolic curves splitting away" },
        { id: "neg_y_over_x", label: "dy/dx = -y / x", hint: "Vertical asymptote at x = 0" }
      ],
      correctChoiceId: "neg_x_over_y",
      xMin: -3.5,
      xMax: 3.5,
      yMin: 0.2,
      yMax: 5.2,
      anchors: [
        { x: -2.5, y: 3 },
        { x: -1, y: 3.77 }
      ],
      targetX: 2,
      tolerance: 0.35,
      criticalError: 0.75,
      defaultH: 0.5,
      plumes: [],
      insight: "Tangent lines to a circle always point slightly outside the arc. Large h causes outward spiral drift; small h hugs the gyre.",
      dydx: (x, y) => -x / Math.max(0.18, y),
      exactY: (x, x0, y0) => {
        const r2 = x0 * x0 + y0 * y0;
        return Math.sqrt(Math.max(0.04, r2 - x * x));
      }
    },
    {
      id: 4,
      code: "SECTOR 04",
      title: "Kelp Bloom",
      subtitle: "Logistic growth & carrying capacity K = 5",
      category: "logistic",
      equationDisplay: "dy/dx = 0.8y(1 - y/5)",
      requireMatch: true,
      equationChoices: [
        { id: "log_k5", label: "dy/dx = 0.8y(1 - y/5)", hint: "Levels off at K = 5, steepest at y = 2.5" },
        { id: "log_k3", label: "dy/dx = 0.8y(1 - y/3)", hint: "Levels off at K = 3" },
        { id: "log_neg", label: "dy/dx = -0.8y(1 - y/5)", hint: "Repels away from K = 5" }
      ],
      correctChoiceId: "log_k5",
      xMin: -0.5,
      xMax: 7,
      yMin: 0,
      yMax: 6.4,
      carryingCapacity: 5,
      anchors: [
        { x: 0, y: 0.5 },
        { x: 2, y: 1.77 }
      ],
      targetX: 6,
      tolerance: 0.26,
      criticalError: 0.65,
      defaultH: 0.5,
      plumes: [],
      insight: "Logistic populations grow fastest at y = K/2 = 2.5 and asymptotically level off at carrying capacity K = 5.0.",
      dydx: (_x, y) => 0.8 * y * (1 - y / 5),
      exactY: (x, x0, y0) => {
        const K = 5;
        const r = 0.8;
        if (y0 <= 1e-3) return 0;
        const A = (K - y0) / y0;
        return K / (1 + A * Math.exp(-r * (x - x0)));
      }
    },
    {
      id: 5,
      code: "SECTOR 05",
      title: "Toxic Plume",
      subtitle: "Plume distortion & Sensor Reboot recovery",
      category: "plume-hazard",
      equationDisplay: "dy/dx = 0.7y(1 - y/4.5)",
      requireMatch: false,
      equationChoices: [],
      correctChoiceId: "",
      xMin: -0.5,
      xMax: 7,
      yMin: 0,
      yMax: 6,
      carryingCapacity: 4.5,
      anchors: [
        { x: 0, y: 0.6 },
        { x: 2.5, y: 2.12 }
      ],
      targetX: 6,
      tolerance: 0.25,
      criticalError: 0.55,
      defaultH: 1,
      plumes: [
        {
          x: 3.1,
          y: 3.9,
          radius: 1.05,
          distortion: 1.55,
          label: "TOXIC PLUME"
        }
      ],
      insight: "Overshooting with h = 1.0 pushes the buoy into the toxic plume, warping dy/dx. Reboot to an anchor and tighten h!",
      dydx: (_x, y) => 0.7 * y * (1 - y / 4.5),
      exactY: (x, x0, y0) => {
        const K = 4.5;
        const r = 0.7;
        if (y0 <= 1e-3) return 0;
        const A = (K - y0) / y0;
        return K / (1 + A * Math.exp(-r * (x - x0)));
      }
    },
    {
      id: 6,
      code: "SECTOR 06",
      title: "Abyssal Corridor",
      subtitle: "High-rate logistic stability between dual plumes",
      category: "plume-hazard",
      equationDisplay: "dy/dx = 1.15y(1 - y/5)",
      requireMatch: false,
      equationChoices: [],
      correctChoiceId: "",
      xMin: -0.5,
      xMax: 6.8,
      yMin: 0,
      yMax: 6.4,
      carryingCapacity: 5,
      anchors: [
        { x: 0, y: 0.4 },
        { x: 2, y: 2.32 },
        { x: 4, y: 4.48 }
      ],
      targetX: 6,
      tolerance: 0.22,
      criticalError: 0.5,
      defaultH: 1,
      plumes: [
        {
          x: 2,
          y: 4.35,
          radius: 0.95,
          distortion: 1.85,
          label: "PLUME ALPHA"
        },
        {
          x: 3.5,
          y: 2.15,
          radius: 1,
          distortion: -1.65,
          label: "PLUME BETA"
        }
      ],
      insight: "High growth rate r = 1.15 causes coarse Euler steps to overshoot violently into hazards. Precision h = 0.1 threads the corridor cleanly.",
      dydx: (_x, y) => 1.15 * y * (1 - y / 5),
      exactY: (x, x0, y0) => {
        const K = 5;
        const r = 1.15;
        if (y0 <= 1e-3) return 0;
        const A = (K - y0) / y0;
        return K / (1 + A * Math.exp(-r * (x - x0)));
      }
    }
  ];
  function evaluatePlumes(plumes, x, y) {
    let deltaSlope = 0;
    let maxIntensity = 0;
    for (const p of plumes) {
      const dx = x - p.x;
      const dy = y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < p.radius) {
        const t = 1 - dist / p.radius;
        const smooth = t * t * (3 - 2 * t);
        deltaSlope += p.distortion * smooth;
        if (smooth > maxIntensity) maxIntensity = smooth;
      }
    }
    return {
      deltaSlope,
      inPlume: maxIntensity > 0.04,
      intensity: maxIntensity
    };
  }
  function evaluateEffectiveSlope(level, x, y) {
    const cleanSlope = level.dydx(x, y);
    const plume = evaluatePlumes(level.plumes, x, y);
    return {
      slope: cleanSlope + plume.deltaSlope,
      cleanSlope,
      inPlume: plume.inPlume,
      plumeIntensity: plume.intensity
    };
  }
  function findNearestAnchor(anchors, x, y) {
    let best = anchors[0];
    let bestDist = Infinity;
    for (const a of anchors) {
      const d = Math.hypot(a.x - x, a.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = a;
      }
    }
    return best;
  }

  // src/renderer.ts
  var RadarRenderer = class {
    canvas;
    ctx;
    width = 1280;
    height = 720;
    dpr = 1;
    plot = { x: 64, y: 74, w: 860, h: 580 };
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Could not initialize 2D canvas context");
      }
      this.ctx = ctx;
    }
    resize(viewportW, viewportH, isTitle) {
      this.width = Math.max(320, Math.floor(viewportW));
      this.height = Math.max(240, Math.floor(viewportH));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
      const isCompactPhone = this.width < 720;
      const isShortLandscape = this.height < 460;
      if (isTitle) {
        const padX = Math.max(36, Math.round(this.width * 0.05));
        const padY = Math.max(36, Math.round(this.height * 0.08));
        this.plot = {
          x: padX,
          y: padY,
          w: Math.max(200, this.width - padX * 2),
          h: Math.max(160, this.height - padY * 2)
        };
        return;
      }
      if (isCompactPhone) {
        const topPad = 68;
        const bottomDock = Math.min(255, Math.round(this.height * 0.36));
        this.plot = {
          x: 42,
          y: topPad,
          w: Math.max(220, this.width - 58),
          h: Math.max(180, this.height - topPad - bottomDock - 24)
        };
      } else {
        const rightDock = isShortLandscape ? 276 : Math.min(330, Math.max(280, Math.round(this.width * 0.27)));
        const topPad = isShortLandscape ? 58 : 76;
        const bottomPad = isShortLandscape ? 32 : 46;
        const leftPad = isShortLandscape ? 46 : 60;
        this.plot = {
          x: leftPad,
          y: topPad,
          w: Math.max(260, this.width - leftPad - rightDock - 22),
          h: Math.max(180, this.height - topPad - bottomPad)
        };
      }
    }
    getPlotRect() {
      return this.plot;
    }
    worldToScreen(level, wx, wy) {
      const u = (wx - level.xMin) / (level.xMax - level.xMin);
      const v = (wy - level.yMin) / (level.yMax - level.yMin);
      return {
        x: this.plot.x + u * this.plot.w,
        y: this.plot.y + (1 - v) * this.plot.h
      };
    }
    screenToWorld(level, sx, sy) {
      const u = (sx - this.plot.x) / this.plot.w;
      const v = 1 - (sy - this.plot.y) / this.plot.h;
      return {
        x: level.xMin + u * (level.xMax - level.xMin),
        y: level.yMin + v * (level.yMax - level.yMin)
      };
    }
    isInsidePlot(sx, sy) {
      const p = this.plot;
      return sx >= p.x - 16 && sx <= p.x + p.w + 16 && sy >= p.y - 16 && sy <= p.y + p.h + 16;
    }
    render(rc) {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      this.drawBackdrop(ctx, rc);
      this.drawPlotFrame(ctx, rc);
      ctx.save();
      ctx.beginPath();
      ctx.rect(this.plot.x, this.plot.y, this.plot.w, this.plot.h);
      ctx.clip();
      this.drawGrid(ctx, rc.level);
      this.drawRadarRings(ctx, rc);
      this.drawPlumes(ctx, rc.level, rc.time);
      this.drawSlopeField(ctx, rc.level, rc.time);
      if (rc.level.carryingCapacity !== void 0) {
        this.drawCarryingCapacity(ctx, rc.level, rc.level.carryingCapacity, rc.time);
      }
      if (!rc.isTitle) {
        this.drawTargetGate(ctx, rc);
        this.drawExactCurve(ctx, rc);
        this.drawAnchors(ctx, rc);
        this.drawEulerPath(ctx, rc);
        this.drawRebootPulse(ctx, rc);
        if (rc.phase === "scanning" || rc.phase === "cleared") {
          this.drawScanLaser(ctx, rc);
        }
      } else {
        this.drawTitleDemoCurves(ctx, rc.level, rc.time);
      }
      ctx.restore();
      this.drawAxisLabels(ctx, rc.level);
      if (!rc.isTitle && (rc.phase === "scanning" || rc.phase === "cleared") && rc.scanProgress >= 0.58) {
        this.drawSuccessBadge(ctx, rc);
      }
      if (rc.warningFlash > 0.01) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 62, 118, ${rc.warningFlash * 0.65})`;
        ctx.lineWidth = 6;
        ctx.strokeRect(this.plot.x + 2, this.plot.y + 2, this.plot.w - 4, this.plot.h - 4);
        ctx.restore();
      }
      ctx.restore();
    }
    drawBackdrop(ctx, rc) {
      const grad = ctx.createRadialGradient(
        this.plot.x + this.plot.w * 0.48,
        this.plot.y + this.plot.h * 0.45,
        40,
        this.width * 0.5,
        this.height * 0.5,
        Math.max(this.width, this.height) * 0.85
      );
      grad.addColorStop(0, "#091b2e");
      grad.addColorStop(0.55, "#061221");
      grad.addColorStop(1, "#030912");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.fillStyle = "rgba(0, 220, 255, 0.014)";
      for (let y = 0; y < this.height; y += 4) {
        ctx.fillRect(0, y, this.width, 1);
      }
      if (rc.isTitle) {
        ctx.strokeStyle = "rgba(34, 211, 238, 0.14)";
        ctx.lineWidth = 1;
        ctx.strokeRect(16, 16, this.width - 32, this.height - 32);
      }
    }
    drawPlotFrame(ctx, rc) {
      const p = this.plot;
      ctx.save();
      ctx.fillStyle = "rgba(4, 15, 28, 0.82)";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeStyle = rc.phase === "cleared" ? "rgba(52, 211, 153, 0.65)" : "rgba(56, 189, 248, 0.34)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      const b = 12;
      ctx.strokeStyle = rc.phase === "cleared" ? "#34d399" : "#38bdf8";
      ctx.lineWidth = 2;
      const corners = [
        [p.x, p.y, 1, 1],
        [p.x + p.w, p.y, -1, 1],
        [p.x, p.y + p.h, 1, -1],
        [p.x + p.w, p.y + p.h, -1, -1]
      ];
      for (const [cx, cy, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + dy * b);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + dx * b, cy);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawGrid(ctx, level) {
      const p = this.plot;
      const xStep = level.xMax - level.xMin > 6 ? 1 : 0.5;
      const yStep = level.yMax - level.yMin > 5.5 ? 1 : 0.5;
      ctx.save();
      ctx.lineWidth = 1;
      for (let x = Math.ceil(level.xMin / xStep) * xStep; x <= level.xMax + 1e-6; x += xStep) {
        const sx = this.worldToScreen(level, x, 0).x;
        const isMajor = Math.abs(x - Math.round(x)) < 1e-4;
        ctx.strokeStyle = isMajor ? "rgba(56, 189, 248, 0.14)" : "rgba(56, 189, 248, 0.06)";
        ctx.beginPath();
        ctx.moveTo(sx, p.y);
        ctx.lineTo(sx, p.y + p.h);
        ctx.stroke();
      }
      for (let y = Math.ceil(level.yMin / yStep) * yStep; y <= level.yMax + 1e-6; y += yStep) {
        const sy = this.worldToScreen(level, 0, y).y;
        const isMajor = Math.abs(y - Math.round(y)) < 1e-4;
        ctx.strokeStyle = isMajor ? "rgba(56, 189, 248, 0.14)" : "rgba(56, 189, 248, 0.06)";
        ctx.beginPath();
        ctx.moveTo(p.x, sy);
        ctx.lineTo(p.x + p.w, sy);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(125, 211, 252, 0.36)";
      ctx.lineWidth = 1.5;
      if (level.xMin <= 0 && level.xMax >= 0) {
        const x0 = this.worldToScreen(level, 0, 0).x;
        ctx.beginPath();
        ctx.moveTo(x0, p.y);
        ctx.lineTo(x0, p.y + p.h);
        ctx.stroke();
      }
      if (level.yMin <= 0 && level.yMax >= 0) {
        const y0 = this.worldToScreen(level, 0, 0).y;
        ctx.beginPath();
        ctx.moveTo(p.x, y0);
        ctx.lineTo(p.x + p.w, y0);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawRadarRings(ctx, rc) {
      const p = this.plot;
      const cx = p.x + p.w * 0.5;
      const cy = p.y + p.h * 0.5;
      const maxR = Math.hypot(p.w, p.h) * 0.55;
      ctx.save();
      ctx.strokeStyle = "rgba(34, 211, 238, 0.05)";
      ctx.lineWidth = 1;
      for (let r = 90; r < maxR; r += 110) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (rc.isTitle) {
        const angle = rc.time * 0.45 % (Math.PI * 2);
        const grad = ctx.createLinearGradient(
          cx,
          cy,
          cx + Math.cos(angle) * maxR,
          cy + Math.sin(angle) * maxR
        );
        grad.addColorStop(0, "rgba(34, 211, 238, 0.16)");
        grad.addColorStop(1, "rgba(34, 211, 238, 0.0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, maxR, angle - 0.35, angle);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    drawPlumes(ctx, level, time) {
      if (level.plumes.length === 0) return;
      const pxPerX = this.plot.w / (level.xMax - level.xMin);
      const pxPerY = this.plot.h / (level.yMax - level.yMin);
      for (const plume of level.plumes) {
        const center = this.worldToScreen(level, plume.x, plume.y);
        const rx = plume.radius * pxPerX;
        const ry = plume.radius * pxPerY;
        const pulse = 1 + Math.sin(time * 2.6 + plume.x) * 0.04;
        ctx.save();
        ctx.translate(center.x, center.y);
        ctx.scale(rx * pulse, ry * pulse);
        const grad = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
        grad.addColorStop(0, "rgba(255, 46, 136, 0.42)");
        grad.addColorStop(0.55, "rgba(255, 118, 48, 0.24)");
        grad.addColorStop(1, "rgba(255, 46, 136, 0.0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.setLineDash([0.08, 0.06]);
        ctx.lineDashOffset = -time * 0.15;
        ctx.strokeStyle = "rgba(255, 92, 148, 0.72)";
        ctx.lineWidth = 2 / Math.max(rx, ry);
        ctx.beginPath();
        ctx.arc(0, 0, 0.96, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(255, 179, 71, 0.36)";
        ctx.lineWidth = 1.5 / Math.max(rx, ry);
        ctx.beginPath();
        ctx.arc(0, 0, 0.56, time * 0.8, time * 0.8 + Math.PI * 1.35);
        ctx.stroke();
        ctx.restore();
        const label = plume.label || "TOXIC PLUME";
        ctx.save();
        ctx.font = '700 10px "Space Mono", monospace';
        const tw = ctx.measureText(label).width;
        const lx = center.x - tw / 2 - 6;
        const ly = center.y - ry * 0.48 - 10;
        ctx.fillStyle = "rgba(32, 6, 18, 0.82)";
        ctx.strokeStyle = "rgba(255, 92, 148, 0.75)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(lx, ly, tw + 12, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ff9bb8";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, center.x, ly + 9);
        ctx.restore();
      }
    }
    drawSlopeField(ctx, level, time) {
      const cols = this.plot.w < 460 ? 15 : 21;
      const rows = this.plot.h < 300 ? 10 : 14;
      const dx = (level.xMax - level.xMin) / (cols + 1);
      const dy = (level.yMax - level.yMin) / (rows + 1);
      const pxPerX = this.plot.w / (level.xMax - level.xMin);
      const pxPerY = this.plot.h / (level.yMax - level.yMin);
      const segHalf = Math.min(12, Math.max(7, Math.min(this.plot.w / cols, this.plot.h / rows) * 0.31));
      ctx.save();
      ctx.lineCap = "round";
      for (let i = 1; i <= cols; i++) {
        const wx = level.xMin + i * dx;
        for (let j = 1; j <= rows; j++) {
          const wy = level.yMin + j * dy;
          const { slope, inPlume, plumeIntensity } = evaluateEffectiveSlope(level, wx, wy);
          if (!Number.isFinite(slope)) continue;
          const pt = this.worldToScreen(level, wx, wy);
          const vx = pxPerX;
          const vy = -slope * pxPerY;
          const len = Math.hypot(vx, vy) || 1;
          const ux = vx / len;
          const uy = vy / len;
          const wave = 0.5 + 0.5 * Math.sin(time * 2.2 - wx * 1.15 - wy * 0.4);
          const alpha = inPlume ? 0.58 + plumeIntensity * 0.38 : 0.32 + wave * 0.28;
          if (inPlume) {
            ctx.strokeStyle = `rgba(255, 96, 152, ${alpha.toFixed(2)})`;
            ctx.lineWidth = 1.8;
          } else if (Math.abs(slope) < 0.14) {
            ctx.strokeStyle = `rgba(52, 211, 153, ${(alpha + 0.1).toFixed(2)})`;
            ctx.lineWidth = 1.6;
          } else if (slope > 0) {
            ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
            ctx.lineWidth = 1.5;
          } else {
            ctx.strokeStyle = `rgba(129, 140, 248, ${alpha.toFixed(2)})`;
            ctx.lineWidth = 1.5;
          }
          const x1 = pt.x - ux * segHalf;
          const y1 = pt.y - uy * segHalf;
          const x2 = pt.x + ux * segHalf;
          const y2 = pt.y + uy * segHalf;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          const ah = 3.6;
          const px = -uy;
          const py = ux;
          ctx.moveTo(x2 - ux * ah + px * ah * 0.6, y2 - uy * ah + py * ah * 0.6);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x2 - ux * ah - px * ah * 0.6, y2 - uy * ah - py * ah * 0.6);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    drawCarryingCapacity(ctx, level, K, time) {
      const sy = this.worldToScreen(level, level.xMin, K).y;
      const p = this.plot;
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -time * 16;
      ctx.strokeStyle = "rgba(52, 211, 153, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, sy);
      ctx.lineTo(p.x + p.w, sy);
      ctx.stroke();
      ctx.setLineDash([]);
      const label = `CARRYING CAPACITY K = ${K.toFixed(1)}`;
      ctx.font = '700 11px "Space Mono", monospace';
      const tw = ctx.measureText(label).width;
      const bx = p.x + p.w - tw - 22;
      const by = sy - 24;
      ctx.fillStyle = "rgba(4, 28, 24, 0.88)";
      ctx.strokeStyle = "rgba(52, 211, 153, 0.8)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw + 14, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#6ee7b7";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, bx + 7, by + 10);
      ctx.restore();
    }
    drawTargetGate(ctx, rc) {
      const { level, anchorUsed, time } = rc;
      const gateX = this.worldToScreen(level, level.targetX, 0).x;
      const p = this.plot;
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "rgba(52, 211, 153, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(gateX, p.y);
      ctx.lineTo(gateX, p.y + p.h);
      ctx.stroke();
      ctx.setLineDash([]);
      const refAnchor = anchorUsed || level.anchors[0];
      const targetExactY = level.exactY(level.targetX, refAnchor.x, refAnchor.y);
      const topPt = this.worldToScreen(level, level.targetX, targetExactY + level.tolerance);
      const botPt = this.worldToScreen(level, level.targetX, targetExactY - level.tolerance);
      const midPt = this.worldToScreen(level, level.targetX, targetExactY);
      const bandH = Math.max(12, botPt.y - topPt.y);
      const pulse = 0.22 + 0.1 * Math.sin(time * 3.5);
      ctx.fillStyle = `rgba(52, 211, 153, ${pulse.toFixed(2)})`;
      ctx.fillRect(gateX - 10, topPt.y, 20, bandH);
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(gateX - 12, topPt.y);
      ctx.lineTo(gateX + 12, topPt.y);
      ctx.moveTo(gateX - 12, botPt.y);
      ctx.lineTo(gateX + 12, botPt.y);
      ctx.moveTo(gateX, topPt.y);
      ctx.lineTo(gateX, botPt.y);
      ctx.stroke();
      ctx.fillStyle = "#a7f3d0";
      ctx.beginPath();
      ctx.moveTo(gateX, midPt.y - 5);
      ctx.lineTo(gateX + 5, midPt.y);
      ctx.lineTo(gateX, midPt.y + 5);
      ctx.lineTo(gateX - 5, midPt.y);
      ctx.closePath();
      ctx.fill();
      const lbl = `TARGET x=${level.targetX.toFixed(1)}`;
      ctx.font = '700 10px "Space Mono", monospace';
      const tw = ctx.measureText(lbl).width;
      const lx = Math.min(p.x + p.w - tw - 16, Math.max(p.x + 6, gateX - tw / 2 - 6));
      const ly = p.y + 8;
      ctx.fillStyle = "rgba(4, 28, 24, 0.88)";
      ctx.strokeStyle = "rgba(52, 211, 153, 0.7)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(lx, ly, tw + 12, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#6ee7b7";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(lbl, lx + 6, ly + 9);
      ctx.restore();
    }
    drawExactCurve(ctx, rc) {
      const { level, anchorUsed, phase, scanProgress } = rc;
      if (!anchorUsed) return;
      const samples = 140;
      const startX = anchorUsed.x;
      const endX = Math.min(level.xMax, level.targetX + 0.6);
      ctx.save();
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= samples; i++) {
        const wx = startX + (endX - startX) * i / samples;
        const wy = level.exactY(wx, anchorUsed.x, anchorUsed.y);
        if (!Number.isFinite(wy) || wy < level.yMin - 1 || wy > level.yMax + 1) continue;
        const pt = this.worldToScreen(level, wx, wy);
        if (!started) {
          ctx.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      const boosted = phase === "scanning" || phase === "cleared";
      ctx.strokeStyle = boosted ? `rgba(34, 211, 238, ${0.32 + 0.25 * scanProgress})` : "rgba(34, 211, 238, 0.16)";
      ctx.lineWidth = boosted ? 7 : 5;
      ctx.stroke();
      ctx.setLineDash(boosted ? [] : [6, 5]);
      ctx.strokeStyle = boosted ? "#67e8f9" : "rgba(103, 232, 249, 0.62)";
      ctx.lineWidth = boosted ? 2.6 : 1.8;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    drawAnchors(ctx, rc) {
      const { level, phase, anchorUsed, hoverAnchor, time } = rc;
      if (phase === "match") return;
      ctx.save();
      level.anchors.forEach((anchor, idx) => {
        const pt = this.worldToScreen(level, anchor.x, anchor.y);
        const isSelected = anchorUsed && Math.hypot(anchorUsed.x - anchor.x, anchorUsed.y - anchor.y) < 0.01;
        const isHover = hoverAnchor && Math.hypot(hoverAnchor.x - anchor.x, hoverAnchor.y - anchor.y) < 0.01;
        const pulse = 1 + 0.22 * Math.sin(time * 4 + idx * 1.4);
        ctx.strokeStyle = isSelected ? "rgba(56, 189, 248, 0.95)" : isHover ? "rgba(250, 204, 21, 0.95)" : "rgba(34, 211, 238, 0.72)";
        ctx.lineWidth = isHover || phase === "deploy" ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, (phase === "deploy" ? 11 : 8) * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = isSelected ? "#38bdf8" : isHover ? "#facc15" : "#22d3ee";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        ctx.fill();
        const label = idx === 0 && phase === "deploy" ? `DROP (${anchor.x}, ${anchor.y})` : `(${anchor.x}, ${anchor.y})`;
        ctx.font = '700 10px "Space Mono", monospace';
        const tw = ctx.measureText(label).width;
        const lx = Math.min(this.plot.x + this.plot.w - tw - 14, pt.x + 10);
        const ly = pt.y + 28 < this.plot.y + this.plot.h ? pt.y + 12 : pt.y - 24;
        ctx.fillStyle = "rgba(4, 18, 32, 0.88)";
        ctx.strokeStyle = isHover ? "rgba(250, 204, 21, 0.85)" : "rgba(56, 189, 248, 0.6)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(lx, ly, tw + 10, 17, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isHover ? "#fde047" : "#bae6fd";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(label, lx + 5, ly + 8.5);
      });
      ctx.restore();
    }
    drawEulerPath(ctx, rc) {
      const { level, path, h, phase, time } = rc;
      if (path.length === 0) return;
      ctx.save();
      if (path.length >= 2) {
        for (let i = 1; i < path.length; i++) {
          const a = this.worldToScreen(level, path[i - 1].x, path[i - 1].y);
          const b = this.worldToScreen(level, path[i].x, path[i].y);
          const pt = path[i];
          const color = pt.inPlume ? "#ff4d8d" : pt.driftError > level.tolerance ? "#fb923c" : "#facc15";
          ctx.strokeStyle = pt.inPlume ? "rgba(255, 77, 141, 0.35)" : "rgba(250, 204, 21, 0.25)";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      for (let i = 0; i < path.length; i++) {
        const p = path[i];
        const sp = this.worldToScreen(level, p.x, p.y);
        ctx.fillStyle = p.inPlume ? "#ff4d8d" : p.driftError > level.tolerance ? "#fb923c" : "#fde047";
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, i === path.length - 1 ? 4.5 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
      const head = path[path.length - 1];
      const headScreen = this.worldToScreen(level, head.x, head.y);
      if (head.driftError > 0.03) {
        const exactScreen = this.worldToScreen(level, head.x, head.exactY);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = head.driftError > level.tolerance ? "#ff4d8d" : "#fbbf24";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(headScreen.x, headScreen.y);
        ctx.lineTo(exactScreen.x, exactScreen.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#67e8f9";
        ctx.beginPath();
        ctx.arc(exactScreen.x, exactScreen.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (phase === "navigate" && head.x < level.targetX - 1e-4) {
        const stepH = Math.min(h, Math.max(0.05, level.targetX - head.x));
        const { slope } = evaluateEffectiveSlope(level, head.x, head.y);
        const nextX = head.x + stepH;
        const nextY = head.y + stepH * slope;
        const nextScreen = this.worldToScreen(level, nextX, nextY);
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -time * 18;
        ctx.strokeStyle = "rgba(253, 224, 71, 0.72)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(headScreen.x, headScreen.y);
        ctx.lineTo(nextScreen.x, nextScreen.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(253, 224, 71, 0.85)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(nextScreen.x, nextScreen.y, 4.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      this.drawSensorBuoy(ctx, headScreen.x, headScreen.y, head, level.tolerance, time);
      ctx.restore();
    }
    drawSensorBuoy(ctx, sx, sy, head, tolerance, time) {
      const isDanger = head.inPlume || head.driftError > tolerance;
      const coreColor = head.inPlume ? "#ff3b7f" : isDanger ? "#fb923c" : "#22d3ee";
      const ripple = time * 1.4 % 1;
      ctx.save();
      ctx.strokeStyle = head.inPlume ? `rgba(255, 59, 127, ${(1 - ripple) * 0.75})` : `rgba(34, 211, 238, ${(1 - ripple) * 0.65})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, 8 + ripple * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#071b2e";
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(sx, sy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(186, 230, 253, 0.85)";
      ctx.lineWidth = 1.4;
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a) * 5, sy + Math.sin(a) * 5);
        ctx.lineTo(sx + Math.cos(a) * 11, sy + Math.sin(a) * 11);
        ctx.stroke();
      }
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawRebootPulse(ctx, rc) {
      if (rc.rebootPulse <= 0.01 || !rc.rebootOrigin) return;
      const pt = this.worldToScreen(rc.level, rc.rebootOrigin.x, rc.rebootOrigin.y);
      const radius = (1 - rc.rebootPulse) * 120 + 12;
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${rc.rebootPulse * 0.85})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    drawScanLaser(ctx, rc) {
      const p = this.plot;
      const t = Math.min(1, Math.max(0, rc.scanProgress));
      if (t >= 1) return;
      const beamX = p.x + t * p.w;
      ctx.save();
      const trailW = Math.min(140, beamX - p.x);
      if (trailW > 2) {
        const grad = ctx.createLinearGradient(beamX - trailW, 0, beamX, 0);
        grad.addColorStop(0, "rgba(16, 185, 129, 0.0)");
        grad.addColorStop(1, "rgba(52, 211, 153, 0.34)");
        ctx.fillStyle = grad;
        ctx.fillRect(beamX - trailW, p.y, trailW, p.h);
      }
      ctx.strokeStyle = "#6ee7b7";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#10b981";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(beamX, p.y);
      ctx.lineTo(beamX, p.y + p.h);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#ecfdf5";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(beamX, p.y);
      ctx.lineTo(beamX, p.y + p.h);
      ctx.stroke();
      ctx.restore();
    }
    drawSuccessBadge(ctx, rc) {
      const p = this.plot;
      const cx = p.x + p.w * 0.5;
      const cy = p.y + Math.min(115, p.h * 0.32);
      const scale = rc.badgeScale;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.rotate(-0.045);
      const w = Math.min(310, p.w - 32);
      const h = 68;
      ctx.fillStyle = "rgba(4, 34, 24, 0.92)";
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2.6;
      ctx.shadowColor = "rgba(16, 185, 129, 0.55)";
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(110, 231, 183, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 5);
      ctx.stroke();
      ctx.fillStyle = "#6ee7b7";
      ctx.font = '700 18px "Chakra Petch", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("\u2713 VERIFIED // SECTOR CLEARED", 0, -10);
      ctx.fillStyle = "#a7f3d0";
      ctx.font = '700 12px "Space Mono", monospace';
      ctx.fillText(
        `FINAL DRIFT \u0394 = ${rc.lastDriftError.toFixed(3)}  (TOL \u2264 ${rc.level.tolerance.toFixed(2)})`,
        0,
        14
      );
      ctx.restore();
    }
    drawTitleDemoCurves(ctx, level, time) {
      const demoStarts = [0.35, 1.05, 2.2];
      ctx.save();
      for (let idx = 0; idx < demoStarts.length; idx++) {
        const y0 = demoStarts[idx];
        ctx.beginPath();
        const progress = (time * 0.22 + idx * 0.33) % 1.2;
        const maxX = level.xMin + (level.xMax - level.xMin) * Math.min(1, progress);
        let first = true;
        for (let i = 0; i <= 80; i++) {
          const wx = level.xMin + (maxX - level.xMin) * i / 80;
          const wy = level.exactY(wx, 0, y0);
          if (!Number.isFinite(wy) || wy < level.yMin || wy > level.yMax) continue;
          const pt = this.worldToScreen(level, wx, wy);
          if (first) {
            ctx.moveTo(pt.x, pt.y);
            first = false;
          } else {
            ctx.lineTo(pt.x, pt.y);
          }
        }
        ctx.strokeStyle = idx === 1 ? "rgba(52, 211, 153, 0.5)" : "rgba(56, 189, 248, 0.38)";
        ctx.lineWidth = idx === 1 ? 2.4 : 1.6;
        ctx.stroke();
      }
      ctx.restore();
    }
    drawAxisLabels(ctx, level) {
      const p = this.plot;
      const xStep = level.xMax - level.xMin > 6 ? 1 : 1;
      const yStep = level.yMax - level.yMin > 5.5 ? 1 : 1;
      ctx.save();
      ctx.font = '400 11px "Space Mono", monospace';
      ctx.fillStyle = "#7dd3fc";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let x = Math.ceil(level.xMin); x <= Math.floor(level.xMax); x += xStep) {
        const sx = this.worldToScreen(level, x, 0).x;
        if (sx < p.x + 8 || sx > p.x + p.w - 8) continue;
        ctx.fillText(String(x), sx, p.y + p.h + 6);
      }
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let y = Math.ceil(level.yMin); y <= Math.floor(level.yMax); y += yStep) {
        const sy = this.worldToScreen(level, 0, y).y;
        if (sy < p.y + 8 || sy > p.y + p.h - 8) continue;
        ctx.fillText(String(y), p.x - 8, sy);
      }
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.fillStyle = "#38bdf8";
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillText("x (TIME / DISTANCE)", p.x + p.w, p.y + p.h + 20);
      ctx.save();
      ctx.translate(p.x - 32, p.y + p.h * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("y (POPULATION / CURRENT)", 0, 0);
      ctx.restore();
      ctx.restore();
    }
  };

  // src/main.ts
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    highScore: 0,
    clearedLevels: [],
    lastLevelIndex: 0
  };
  var EulersCurrentGame = class {
    canvas;
    renderer;
    sound;
    screen = "title";
    levelIndex = 0;
    phase = "match";
    h = 1;
    score = 0;
    highScore = 0;
    clearedLevels = /* @__PURE__ */ new Set();
    anchorUsed = null;
    path = [];
    maxDriftError = 0;
    rebootsThisLevel = 0;
    wrongMatchesThisLevel = 0;
    autoRunning = false;
    autoStepAccum = 0;
    time = 0;
    scanProgress = 0;
    badgeScale = 0;
    badgeStamped = false;
    rebootPulse = 0;
    rebootOrigin = null;
    warningFlash = 0;
    hoverWorld = null;
    hoverAnchor = null;
    paused = false;
    rafId = 0;
    lastTimestamp = 0;
    prevGamepadButtons = [];
    unsubscribeAutoSave = null;
    // DOM references
    elTitleOverlay;
    elHudRoot;
    elSectorCode;
    elSectorTitle;
    elSectorEqBadge;
    elHudScore;
    elBtnMute;
    elBtnPrevSector;
    elBtnNextSector;
    elTutorialBanner;
    elWarningBanner;
    elPanelMatch;
    elEqChoices;
    elPanelNav;
    elBtnStep;
    elBtnAutoRun;
    elBtnReboot;
    elBtnClear;
    elStepBtns = [];
    elTelPos;
    elTelSlope;
    elTelH;
    elTelError;
    elTelTol;
    elErrorBarFill;
    elClearedCard;
    elClearedInsight;
    elClearedStats;
    elBtnNextMission;
    elGameoverOverlay;
    elFinalScore;
    elFinalSummary;
    elHelpModal;
    constructor() {
      const canvas = document.getElementById("game-canvas");
      if (!canvas) throw new Error("Missing #game-canvas");
      this.canvas = canvas;
      this.renderer = new RadarRenderer(canvas);
      this.sound = new SoundController();
      this.bindDom();
      this.bindEvents();
      this.registerWindowHandle();
      void this.initAsync();
    }
    get level() {
      return LEVELS[this.levelIndex] || LEVELS[0];
    }
    bindDom() {
      const q = (id) => {
        const el = document.getElementById(id);
        if (!el) throw new Error(`Missing DOM element #${id}`);
        return el;
      };
      this.elTitleOverlay = q("title-overlay");
      this.elHudRoot = q("hud-root");
      this.elSectorCode = q("sector-code");
      this.elSectorTitle = q("sector-title");
      this.elSectorEqBadge = q("sector-eq-badge");
      this.elHudScore = q("hud-score");
      this.elBtnMute = q("btn-mute");
      this.elBtnPrevSector = q("btn-prev-sector");
      this.elBtnNextSector = q("btn-next-sector");
      this.elTutorialBanner = q("tutorial-banner");
      this.elWarningBanner = q("warning-banner");
      this.elPanelMatch = q("panel-match");
      this.elEqChoices = q("eq-choices");
      this.elPanelNav = q("panel-nav");
      this.elBtnStep = q("btn-step");
      this.elBtnAutoRun = q("btn-autorun");
      this.elBtnReboot = q("btn-reboot");
      this.elBtnClear = q("btn-clear");
      this.elStepBtns = Array.from(document.querySelectorAll(".btn-h"));
      this.elTelPos = q("tel-pos");
      this.elTelSlope = q("tel-slope");
      this.elTelH = q("tel-h");
      this.elTelError = q("tel-error");
      this.elTelTol = q("tel-tol");
      this.elErrorBarFill = q("error-bar-fill");
      this.elClearedCard = q("cleared-card");
      this.elClearedInsight = q("cleared-insight");
      this.elClearedStats = q("cleared-stats");
      this.elBtnNextMission = q("btn-next-mission");
      this.elGameoverOverlay = q("gameover-overlay");
      this.elFinalScore = q("final-score");
      this.elFinalSummary = q("final-summary");
      this.elHelpModal = q("help-modal");
    }
    async initAsync() {
      if (document.fonts?.ready) {
        await document.fonts.ready.catch(() => {
        });
      }
      void this.sound.preload();
      const saved = await loadState("eulers_current_save", DEFAULT_SAVE);
      if (saved && typeof saved === "object") {
        this.highScore = Number.isFinite(saved.highScore) ? saved.highScore : 0;
        if (Array.isArray(saved.clearedLevels)) {
          for (const id of saved.clearedLevels) {
            if (Number.isFinite(id)) this.clearedLevels.add(id);
          }
        }
      }
      this.unsubscribeAutoSave = registerAutoSave(
        () => ({
          eulers_current_save: this.buildSaveSnapshot()
        }),
        { intervalMs: 12e3 }
      );
      this.updateMuteButton();
      this.loadLevel(0);
      this.handleResize();
      this.lastTimestamp = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
    buildSaveSnapshot() {
      return {
        schemaVersion: 1,
        highScore: Math.max(this.highScore, this.score),
        clearedLevels: Array.from(this.clearedLevels),
        lastLevelIndex: this.levelIndex
      };
    }
    persistProgress() {
      this.highScore = Math.max(this.highScore, this.score);
      void saveState("eulers_current_save", this.buildSaveSnapshot());
    }
    bindEvents() {
      const onResize = () => this.handleResize();
      window.addEventListener("resize", onResize);
      window.addEventListener("beforeunload", () => {
        this.unsubscribeAutoSave?.();
        cancelAnimationFrame(this.rafId);
      });
      document.getElementById("btn-launch")?.addEventListener("click", () => {
        this.startGame();
      });
      this.elBtnPrevSector.addEventListener("click", () => {
        this.sound.play("ui_click");
        const prev = (this.levelIndex - 1 + LEVELS.length) % LEVELS.length;
        this.loadLevel(prev);
      });
      this.elBtnNextSector.addEventListener("click", () => {
        this.sound.play("ui_click");
        const next = (this.levelIndex + 1) % LEVELS.length;
        this.loadLevel(next);
      });
      this.elBtnMute.addEventListener("click", () => {
        this.sound.toggleMute();
        this.updateMuteButton();
      });
      document.getElementById("btn-help")?.addEventListener("click", () => {
        this.sound.play("ui_click");
        this.elHelpModal.classList.remove("hidden");
      });
      document.getElementById("btn-close-help")?.addEventListener("click", () => {
        this.sound.play("ui_click");
        this.elHelpModal.classList.add("hidden");
      });
      this.elStepBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const val = parseFloat(btn.dataset.h || "0.5");
          this.setStepSize(val);
        });
      });
      this.elBtnStep.addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.stepEuler();
      });
      this.elBtnAutoRun.addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.toggleAutoRun();
      });
      this.elBtnReboot.addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.sensorReboot();
      });
      this.elBtnClear.addEventListener("click", () => {
        this.sound.play("ui_click");
        this.clearBuoy();
      });
      this.elBtnNextMission.addEventListener("click", () => {
        this.sound.play("ui_click");
        this.advanceToNextLevel();
      });
      document.getElementById("btn-replay-sector")?.addEventListener("click", () => {
        this.sound.play("ui_click");
        this.loadLevel(this.levelIndex);
      });
      document.getElementById("btn-play-again")?.addEventListener("click", () => {
        this.sound.play("ui_click");
        this.score = 0;
        this.screen = "playing";
        this.elGameoverOverlay.classList.add("hidden");
        this.elHudRoot.classList.remove("hidden");
        this.loadLevel(0);
        this.handleResize();
      });
      this.canvas.addEventListener("pointermove", (e) => {
        if (this.screen !== "playing") return;
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        this.updateHover(sx, sy);
      });
      this.canvas.addEventListener("pointerdown", (e) => {
        if (this.screen !== "playing") return;
        this.sound.unlockAndStartBgm();
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        this.handlePlotTap(sx, sy);
      });
      window.addEventListener("keydown", (e) => {
        if (e.repeat && e.code !== "Space" && e.code !== "ArrowRight") return;
        if (this.screen === "title") {
          if (e.code === "Enter" || e.code === "Space") {
            e.preventDefault();
            this.startGame();
          }
          return;
        }
        if (!this.elHelpModal.classList.contains("hidden")) {
          if (e.code === "Escape" || e.code === "Enter") {
            this.elHelpModal.classList.add("hidden");
          }
          return;
        }
        if (this.screen === "gameover") {
          if (e.code === "Enter" || e.code === "Space") {
            e.preventDefault();
            document.getElementById("btn-play-again")?.click();
          }
          return;
        }
        switch (e.code) {
          case "Space":
          case "ArrowRight":
            e.preventDefault();
            if (this.phase === "deploy") {
              this.deployBuoyAt(this.level.anchors[0]);
            } else if (this.phase === "navigate") {
              this.stepEuler();
            } else if (this.phase === "cleared") {
              this.advanceToNextLevel();
            }
            break;
          case "Enter":
            if (this.phase === "cleared") {
              e.preventDefault();
              this.advanceToNextLevel();
            } else if (this.phase === "deploy") {
              e.preventDefault();
              this.deployBuoyAt(this.level.anchors[0]);
            }
            break;
          case "KeyA":
            this.toggleAutoRun();
            break;
          case "KeyR":
            this.sensorReboot();
            break;
          case "KeyC":
            this.clearBuoy();
            break;
          case "KeyM":
            this.sound.toggleMute();
            this.updateMuteButton();
            break;
          case "Digit1":
            this.setStepSize(STEP_SIZES[0]);
            break;
          case "Digit2":
            this.setStepSize(STEP_SIZES[1]);
            break;
          case "Digit3":
            this.setStepSize(STEP_SIZES[2]);
            break;
          case "Digit4":
            this.setStepSize(STEP_SIZES[3]);
            break;
        }
      });
    }
    handleResize() {
      this.renderer.resize(window.innerWidth, window.innerHeight, this.screen === "title");
      this.syncPlotOverlays();
    }
    syncPlotOverlays() {
      const p = this.renderer.getPlotRect();
      this.elTutorialBanner.style.left = `${p.x + 12}px`;
      this.elTutorialBanner.style.width = `${Math.max(200, p.w - 24)}px`;
      this.elTutorialBanner.style.top = `${p.y + 32}px`;
      this.elWarningBanner.style.left = `${p.x + 12}px`;
      this.elWarningBanner.style.width = `${Math.max(200, p.w - 24)}px`;
      this.elWarningBanner.style.bottom = `${Math.max(12, window.innerHeight - (p.y + p.h) + 12)}px`;
      this.elClearedCard.style.left = `${p.x + p.w * 0.5}px`;
      this.elClearedCard.style.bottom = `${Math.max(14, window.innerHeight - (p.y + p.h) + 14)}px`;
      this.elClearedCard.style.maxWidth = `${Math.max(260, p.w - 24)}px`;
    }
    startGame() {
      this.sound.unlockAndStartBgm();
      this.sound.play("ui_click");
      this.screen = "playing";
      this.elTitleOverlay.classList.add("hidden");
      this.elGameoverOverlay.classList.add("hidden");
      this.elHudRoot.classList.remove("hidden");
      this.loadLevel(this.levelIndex);
      this.handleResize();
    }
    loadLevel(index) {
      this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
      const lvl = this.level;
      this.phase = lvl.requireMatch ? "match" : "deploy";
      this.h = lvl.defaultH;
      this.anchorUsed = null;
      this.path = [];
      this.maxDriftError = 0;
      this.rebootsThisLevel = 0;
      this.wrongMatchesThisLevel = 0;
      this.autoRunning = false;
      this.autoStepAccum = 0;
      this.scanProgress = 0;
      this.badgeScale = 0;
      this.badgeStamped = false;
      this.rebootPulse = 0;
      this.warningFlash = 0;
      this.renderEquationChoices();
      this.syncHud();
      this.syncPlotOverlays();
    }
    renderEquationChoices() {
      const lvl = this.level;
      this.elEqChoices.innerHTML = "";
      if (!lvl.requireMatch) return;
      for (const choice of lvl.equationChoices) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "eq-choice-btn";
        btn.dataset.choiceId = choice.id;
        btn.innerHTML = `<span class="eq-formula">${choice.label}</span><span class="eq-hint">${choice.hint}</span>`;
        btn.addEventListener("click", () => {
          this.sound.unlockAndStartBgm();
          this.handleEquationGuess(choice.id, btn);
        });
        this.elEqChoices.appendChild(btn);
      }
    }
    handleEquationGuess(choiceId, btn) {
      if (this.phase !== "match") return;
      if (choiceId === this.level.correctChoiceId) {
        this.sound.play("eq_correct");
        btn.classList.add("correct");
        this.phase = "deploy";
        this.syncHud();
      } else {
        this.sound.play("eq_wrong");
        this.wrongMatchesThisLevel++;
        btn.classList.add("wrong");
        btn.disabled = true;
        this.warningFlash = 0.7;
      }
    }
    updateHover(sx, sy) {
      if (!this.renderer.isInsidePlot(sx, sy)) {
        this.hoverWorld = null;
        this.hoverAnchor = null;
        this.canvas.style.cursor = "default";
        return;
      }
      const world = this.renderer.screenToWorld(this.level, sx, sy);
      this.hoverWorld = world;
      if (this.phase === "deploy" || this.phase === "navigate") {
        let nearest = null;
        let bestPx = 38;
        for (const a of this.level.anchors) {
          const sp = this.renderer.worldToScreen(this.level, a.x, a.y);
          const d = Math.hypot(sp.x - sx, sp.y - sy);
          if (d < bestPx) {
            bestPx = d;
            nearest = a;
          }
        }
        this.hoverAnchor = nearest;
        this.canvas.style.cursor = nearest || this.phase === "deploy" ? "crosshair" : "default";
      } else {
        this.hoverAnchor = null;
        this.canvas.style.cursor = "default";
      }
    }
    handlePlotTap(sx, sy) {
      if (!this.renderer.isInsidePlot(sx, sy)) return;
      if (this.phase === "match" || this.phase === "scanning" || this.phase === "cleared") return;
      const world = this.renderer.screenToWorld(this.level, sx, sy);
      let chosen = null;
      let bestPx = 46;
      for (const a of this.level.anchors) {
        const sp = this.renderer.worldToScreen(this.level, a.x, a.y);
        const d = Math.hypot(sp.x - sx, sp.y - sy);
        if (d < bestPx) {
          bestPx = d;
          chosen = a;
        }
      }
      if (chosen) {
        this.deployBuoyAt(chosen);
        return;
      }
      if (this.phase === "deploy") {
        const nearest = findNearestAnchor(this.level.anchors, world.x, world.y);
        this.deployBuoyAt(nearest);
      }
    }
    deployBuoyAt(anchor) {
      const lvl = this.level;
      const { slope, inPlume } = evaluateEffectiveSlope(lvl, anchor.x, anchor.y);
      this.anchorUsed = { x: anchor.x, y: anchor.y };
      this.path = [
        {
          x: anchor.x,
          y: anchor.y,
          exactY: anchor.y,
          slope,
          driftError: 0,
          inPlume
        }
      ];
      this.maxDriftError = 0;
      this.autoRunning = false;
      this.phase = "navigate";
      this.sound.play("buoy_drop");
      navigator.vibrate?.(12);
      this.syncHud();
    }
    setStepSize(newH) {
      if (!STEP_SIZES.includes(newH)) return;
      if (Math.abs(this.h - newH) < 1e-6) return;
      this.h = newH;
      this.sound.play("step_size");
      this.syncHud();
    }
    stepEuler() {
      if (this.phase !== "navigate" || !this.anchorUsed || this.path.length === 0) return;
      const lvl = this.level;
      const head = this.path[this.path.length - 1];
      if (head.x >= lvl.targetX - 1e-5) {
        this.evaluateCompletion();
        return;
      }
      const stepH = Math.min(this.h, Math.max(0.02, lvl.targetX - head.x));
      const { slope, inPlume } = evaluateEffectiveSlope(lvl, head.x, head.y);
      const nextX = head.x + stepH;
      const nextY = head.y + stepH * slope;
      const exactY = lvl.exactY(nextX, this.anchorUsed.x, this.anchorUsed.y);
      const driftError = Math.abs(nextY - exactY);
      const nextEval = evaluateEffectiveSlope(lvl, nextX, nextY);
      const nextPt = {
        x: nextX,
        y: nextY,
        exactY,
        slope: nextEval.slope,
        driftError,
        inPlume: inPlume || nextEval.inPlume
      };
      this.path.push(nextPt);
      if (driftError > this.maxDriftError) this.maxDriftError = driftError;
      if (nextPt.inPlume || driftError > lvl.criticalError) {
        this.sound.play("error_warn");
        this.warningFlash = 0.85;
        navigator.vibrate?.(25);
      } else {
        const pitch = 0.92 + Math.min(0.35, (nextX - lvl.xMin) / (lvl.xMax - lvl.xMin) * 0.35);
        this.sound.play("euler_step", { rate: pitch });
      }
      if (nextY < lvl.yMin - 2.5 || nextY > lvl.yMax + 2.5) {
        this.autoRunning = false;
        this.warningFlash = 1;
        this.sound.play("error_warn");
      } else if (nextX >= lvl.targetX - 1e-4) {
        this.autoRunning = false;
        this.evaluateCompletion();
      }
      this.syncHud();
    }
    evaluateCompletion() {
      const lvl = this.level;
      const head = this.path[this.path.length - 1];
      if (!head) return;
      if (head.driftError <= lvl.tolerance) {
        this.phase = "scanning";
        this.autoRunning = false;
        this.scanProgress = 0;
        this.badgeScale = 0;
        this.badgeStamped = false;
        this.sound.play("laser_sweep");
        const accuracyBonus = Math.round(Math.max(0, 1 - head.driftError / lvl.tolerance) * 350);
        const matchBonus = this.wrongMatchesThisLevel === 0 ? 150 : 50;
        const rebootPenalty = Math.min(150, this.rebootsThisLevel * 40);
        const sectorScore = Math.max(150, 250 + accuracyBonus + matchBonus - rebootPenalty);
        this.score += sectorScore;
        this.clearedLevels.add(lvl.id);
        this.persistProgress();
        this.elClearedInsight.textContent = lvl.insight;
        this.elClearedStats.textContent = `+${sectorScore} PTS  \u2022  STEP h = ${this.h}  \u2022  DRIFT \u0394 = ${head.driftError.toFixed(3)}`;
        this.elBtnNextMission.textContent = this.levelIndex < LEVELS.length - 1 ? "NEXT SECTOR \u2192" : "FINISH SURVEY \u2192";
      } else {
        this.warningFlash = 1;
        this.sound.play("error_warn");
      }
      this.syncHud();
    }
    toggleAutoRun() {
      if (this.phase === "deploy") {
        this.deployBuoyAt(this.level.anchors[0]);
      }
      if (this.phase !== "navigate") return;
      this.autoRunning = !this.autoRunning;
      this.autoStepAccum = 0;
      this.sound.play("ui_click");
      this.syncHud();
    }
    sensorReboot() {
      if (this.phase !== "navigate" && this.phase !== "deploy") return;
      const head = this.path[this.path.length - 1];
      const refPos = head ? { x: head.x, y: head.y } : this.level.anchors[0];
      const nearest = findNearestAnchor(this.level.anchors, refPos.x, refPos.y);
      this.rebootsThisLevel++;
      this.autoRunning = false;
      this.rebootOrigin = { x: nearest.x, y: nearest.y };
      this.rebootPulse = 1;
      this.warningFlash = 0;
      const idx = STEP_SIZES.indexOf(this.h);
      if (idx >= 0 && idx < STEP_SIZES.length - 1) {
        this.h = STEP_SIZES[idx + 1];
      }
      this.deployBuoyAt(nearest);
      this.sound.play("reboot");
      this.syncHud();
    }
    clearBuoy() {
      if (this.phase === "match" || this.phase === "scanning") return;
      this.anchorUsed = null;
      this.path = [];
      this.autoRunning = false;
      this.phase = "deploy";
      this.warningFlash = 0;
      this.syncHud();
    }
    advanceToNextLevel() {
      if (this.levelIndex < LEVELS.length - 1) {
        this.loadLevel(this.levelIndex + 1);
      } else {
        this.screen = "gameover";
        this.elHudRoot.classList.add("hidden");
        this.elClearedCard.classList.add("hidden");
        this.elGameoverOverlay.classList.remove("hidden");
        this.elFinalScore.textContent = String(this.score);
        this.elFinalSummary.textContent = `All ${LEVELS.length} oceanic differential-equation sectors verified. High Score: ${Math.max(this.highScore, this.score)}`;
        this.persistProgress();
      }
    }
    updateMuteButton() {
      const muted = this.sound.isMuted();
      this.elBtnMute.textContent = muted ? "AUDIO: OFF" : "AUDIO: ON";
      this.elBtnMute.classList.toggle("muted", muted);
    }
    syncHud() {
      const lvl = this.level;
      const head = this.path[this.path.length - 1] || null;
      const isCoarse = window.matchMedia?.("(pointer: coarse)").matches;
      this.elSectorCode.textContent = `${lvl.code} / 0${LEVELS.length}`;
      this.elSectorTitle.textContent = lvl.title;
      this.elSectorEqBadge.textContent = this.phase === "match" ? "dy/dx = ??? (MATCH BELOW)" : lvl.equationDisplay;
      this.elSectorEqBadge.classList.toggle("locked", this.phase !== "match");
      this.elHudScore.textContent = `SCORE ${this.score}`;
      this.elPanelMatch.classList.toggle("hidden", this.phase !== "match");
      this.elPanelNav.classList.toggle("hidden", this.phase === "match");
      this.elStepBtns.forEach((btn) => {
        const val = parseFloat(btn.dataset.h || "0");
        btn.classList.toggle("active", Math.abs(val - this.h) < 1e-5);
      });
      const canStep = this.phase === "navigate" && head !== null && head.x < lvl.targetX - 1e-4;
      this.elBtnStep.disabled = !canStep;
      this.elBtnAutoRun.disabled = this.phase !== "navigate" && this.phase !== "deploy";
      this.elBtnAutoRun.textContent = this.autoRunning ? "PAUSE [A]" : "AUTO-RUN [A]";
      this.elBtnAutoRun.classList.toggle("running", this.autoRunning);
      const needsReboot = head !== null && (head.inPlume || head.driftError > lvl.tolerance || head.x >= lvl.targetX - 1e-4 && head.driftError > lvl.tolerance);
      this.elBtnReboot.disabled = this.phase !== "navigate";
      this.elBtnReboot.classList.toggle("urgent", needsReboot);
      this.elBtnClear.disabled = this.phase !== "navigate" && this.phase !== "cleared";
      if (head) {
        this.elTelPos.textContent = `(${head.x.toFixed(2)}, ${head.y.toFixed(2)})`;
        this.elTelSlope.textContent = head.slope.toFixed(2);
        this.elTelError.textContent = head.driftError.toFixed(3);
      } else {
        this.elTelPos.textContent = "( \u2014 , \u2014 )";
        this.elTelSlope.textContent = "\u2014";
        this.elTelError.textContent = "0.000";
      }
      this.elTelH.textContent = this.h.toFixed(2);
      this.elTelTol.textContent = `\u2264 ${lvl.tolerance.toFixed(2)}`;
      const errRatio = head ? Math.min(1, head.driftError / (lvl.tolerance * 1.35)) : 0;
      this.elErrorBarFill.style.width = `${Math.round(errRatio * 100)}%`;
      this.elErrorBarFill.className = "error-bar-fill";
      if (head && (head.inPlume || head.driftError > lvl.tolerance)) {
        this.elErrorBarFill.classList.add("danger");
      } else if (head && head.driftError > lvl.tolerance * 0.65) {
        this.elErrorBarFill.classList.add("warn");
      }
      let tutorialMsg = "";
      if (this.phase === "match") {
        tutorialMsg = "STEP 1: Inspect the slope-field arrows and select the matching differential equation.";
      } else if (this.phase === "deploy") {
        tutorialMsg = isCoarse ? "STEP 2: Tap a glowing (x\u2080, y\u2080) anchor on the map to drop your sensor buoy." : "STEP 2: Click a glowing (x\u2080, y\u2080) anchor on the map (or press Space) to drop your sensor buoy.";
      } else if (this.phase === "navigate" && this.levelIndex === 0) {
        tutorialMsg = isCoarse ? "STEP 3: Tap STEP or AUTO-RUN to trace Euler\u2019s Method. Shrink h to reduce drift error!" : "STEP 3: Press STEP [Space] or AUTO-RUN [A]. Shrink step size h [1\u20134] to cut drift error!";
      } else if (this.phase === "navigate" && lvl.carryingCapacity) {
        tutorialMsg = `Trace the logistic curve to x = ${lvl.targetX.toFixed(1)} as population levels off at K = ${lvl.carryingCapacity.toFixed(1)}.`;
      }
      if (tutorialMsg && this.phase !== "cleared" && this.phase !== "scanning") {
        this.elTutorialBanner.textContent = tutorialMsg;
        this.elTutorialBanner.classList.remove("hidden");
      } else {
        this.elTutorialBanner.classList.add("hidden");
      }
      if (this.phase === "navigate" && needsReboot && head) {
        if (head.inPlume) {
          this.elWarningBanner.textContent = "\u26A0 TOXIC PLUME DISTORTION \u2014 Press SENSOR REBOOT [R] to snap back & shrink h!";
        } else if (head.x >= lvl.targetX - 1e-4) {
          this.elWarningBanner.textContent = `\u26A0 DRIFT \u0394 = ${head.driftError.toFixed(2)} EXCEEDS TOLERANCE (${lvl.tolerance.toFixed(2)}) \u2014 Press SENSOR REBOOT [R] & use smaller h!`;
        } else {
          this.elWarningBanner.textContent = "\u26A0 HIGH EULER DRIFT \u2014 Shrink h or press SENSOR REBOOT [R] to recalibrate.";
        }
        this.elWarningBanner.classList.remove("hidden");
      } else {
        this.elWarningBanner.classList.add("hidden");
      }
      this.elClearedCard.classList.toggle("hidden", this.phase !== "cleared");
    }
    pollGamepad() {
      const pads = navigator.getGamepads?.();
      if (!pads) return;
      const pad = pads[0];
      if (!pad) return;
      const pressed = (idx) => Boolean(pad.buttons[idx]?.pressed);
      const justPressed = (idx) => pressed(idx) && !this.prevGamepadButtons[idx];
      if (this.screen === "title" && (justPressed(0) || justPressed(9))) {
        this.startGame();
      } else if (this.screen === "playing") {
        if (justPressed(0)) {
          if (this.phase === "deploy") this.deployBuoyAt(this.level.anchors[0]);
          else if (this.phase === "navigate") this.stepEuler();
          else if (this.phase === "cleared") this.advanceToNextLevel();
        }
        if (justPressed(2)) this.toggleAutoRun();
        if (justPressed(3)) this.sensorReboot();
        if (justPressed(4)) {
          const idx = STEP_SIZES.indexOf(this.h);
          if (idx > 0) this.setStepSize(STEP_SIZES[idx - 1]);
        }
        if (justPressed(5)) {
          const idx = STEP_SIZES.indexOf(this.h);
          if (idx >= 0 && idx < STEP_SIZES.length - 1) this.setStepSize(STEP_SIZES[idx + 1]);
        }
      }
      this.prevGamepadButtons = pad.buttons.map((b) => Boolean(b.pressed));
    }
    stepSimulation(dt) {
      this.time += dt;
      if (this.rebootPulse > 0) {
        this.rebootPulse = Math.max(0, this.rebootPulse - dt * 2.2);
      }
      if (this.warningFlash > 0) {
        this.warningFlash = Math.max(0, this.warningFlash - dt * 1.8);
      }
      if (this.screen === "playing" && this.phase === "navigate" && this.autoRunning) {
        const interval = this.h <= 0.12 ? 0.065 : this.h <= 0.3 ? 0.13 : 0.24;
        this.autoStepAccum += dt;
        while (this.autoStepAccum >= interval && this.autoRunning && this.phase === "navigate") {
          this.autoStepAccum -= interval;
          this.stepEuler();
        }
      }
      if (this.screen === "playing" && this.phase === "scanning") {
        this.scanProgress += dt * 1.15;
        if (this.scanProgress >= 0.58) {
          const t = Math.min(1, (this.scanProgress - 0.58) / 0.22);
          this.badgeScale = t < 0.7 ? t / 0.7 * 1.12 : 1.12 - (t - 0.7) / 0.3 * 0.12;
          if (!this.badgeStamped) {
            this.badgeStamped = true;
            navigator.vibrate?.([18, 40, 25]);
          }
        }
        if (this.scanProgress >= 1) {
          this.scanProgress = 1;
          this.badgeScale = 1;
          this.phase = "cleared";
          this.syncHud();
        }
      }
    }
    renderFrame() {
      const head = this.path[this.path.length - 1];
      this.renderer.render({
        level: this.level,
        phase: this.phase,
        isTitle: this.screen === "title",
        time: this.time,
        h: this.h,
        path: this.path,
        anchorUsed: this.anchorUsed,
        hoverWorld: this.hoverWorld,
        hoverAnchor: this.hoverAnchor,
        scanProgress: this.scanProgress,
        badgeScale: this.badgeScale,
        rebootPulse: this.rebootPulse,
        rebootOrigin: this.rebootOrigin,
        warningFlash: this.warningFlash,
        lastDriftError: head ? head.driftError : 0
      });
    }
    loop = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1e3));
      this.lastTimestamp = now;
      if (!this.paused) {
        this.pollGamepad();
        this.stepSimulation(dt);
      }
      this.renderFrame();
      this.rafId = requestAnimationFrame(this.loop);
    };
    getPublicState() {
      const head = this.path[this.path.length - 1];
      return {
        screen: this.screen,
        score: this.score,
        lives: 3,
        level: this.level.id,
        phase: this.phase,
        h: this.h,
        driftError: head ? Number(head.driftError.toFixed(4)) : 0,
        maxDriftError: Number(this.maxDriftError.toFixed(4)),
        buoyPlaced: this.anchorUsed !== null,
        autoRunning: this.autoRunning,
        reboots: this.rebootsThisLevel,
        player: head ? { x: Number(head.x.toFixed(3)), y: Number(head.y.toFixed(3)) } : { x: 0, y: 0 }
      };
    }
    registerWindowHandle() {
      const self = this;
      window.game = {
        get state() {
          return self.getPublicState();
        },
        sim(seconds) {
          const steps = Math.max(1, Math.round(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            self.stepSimulation(dt);
          }
          self.renderFrame();
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
          self.lastTimestamp = performance.now();
        },
        selectLevel(idx) {
          self.loadLevel(idx);
        },
        setStepSize(h) {
          self.setStepSize(h);
        }
      };
    }
  };
  window.addEventListener("DOMContentLoaded", () => {
    new EulersCurrentGame();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvbGV2ZWxzLnRzIiwgIi4uL3NyYy9yZW5kZXJlci50cyIsICIuLi9zcmMvbWFpbi50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCB0eXBlIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG5leHBvcnQgdHlwZSBTZnhLZXkgPVxuICB8ICdidW95X2Ryb3AnXG4gIHwgJ2V1bGVyX3N0ZXAnXG4gIHwgJ3N0ZXBfc2l6ZSdcbiAgfCAnZXFfY29ycmVjdCdcbiAgfCAnZXFfd3JvbmcnXG4gIHwgJ2Vycm9yX3dhcm4nXG4gIHwgJ3JlYm9vdCdcbiAgfCAnbGFzZXJfc3dlZXAnXG4gIHwgJ3VpX2NsaWNrJztcblxuY29uc3QgQVVESU9fVFJBQ0tTOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xuICBiZ206ICdhc3NldHMvYXVkaW8vYmdtX29jZWFuX2xhYi5tcDMnLFxuICBidW95X2Ryb3A6ICdhc3NldHMvYXVkaW8vc2Z4X2J1b3lfZHJvcC53YXYnLFxuICBldWxlcl9zdGVwOiAnYXNzZXRzL2F1ZGlvL3NmeF9ldWxlcl9zdGVwLndhdicsXG4gIHN0ZXBfc2l6ZTogJ2Fzc2V0cy9hdWRpby9zZnhfc3RlcF9zaXplLndhdicsXG4gIGVxX2NvcnJlY3Q6ICdhc3NldHMvYXVkaW8vc2Z4X2VxX2NvcnJlY3Qud2F2JyxcbiAgZXFfd3Jvbmc6ICdhc3NldHMvYXVkaW8vc2Z4X2VxX3dyb25nLndhdicsXG4gIGVycm9yX3dhcm46ICdhc3NldHMvYXVkaW8vc2Z4X2Vycm9yX3dhcm4ud2F2JyxcbiAgcmVib290OiAnYXNzZXRzL2F1ZGlvL3NmeF9yZWJvb3Qud2F2JyxcbiAgbGFzZXJfc3dlZXA6ICdhc3NldHMvYXVkaW8vc2Z4X2xhc2VyX3N3ZWVwLndhdicsXG4gIHVpX2NsaWNrOiAnYXNzZXRzL2F1ZGlvL3NmeF91aV9jbGljay53YXYnLFxufTtcblxuZXhwb3J0IGNsYXNzIFNvdW5kQ29udHJvbGxlciB7XG4gIHByaXZhdGUgbWFuYWdlcjogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGxvYWRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGJnbVN0YXJ0ZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLm1hbmFnZXIgPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAuMzQsXG4gICAgICBzZnhWb2x1bWU6IDAuNjUsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ2V1bGVyc19jdXJyZW50X211dGVkJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogNDUsXG4gICAgfSk7XG4gIH1cblxuICBhc3luYyBwcmVsb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgdGhpcy5tYW5hZ2VyLmxvYWQoQVVESU9fVFJBQ0tTKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIE5vbi1mYXRhbCBpZiBhdWRpbyBkZWNvZGluZyBmYWlscyBpbiBoZWFkbGVzcyBlbnZpcm9ubWVudFxuICAgIH1cbiAgfVxuXG4gIHVubG9ja0FuZFN0YXJ0QmdtKCk6IHZvaWQge1xuICAgIHRoaXMubWFuYWdlci51bmxvY2soKTtcbiAgICBpZiAoIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMubWFuYWdlci5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4zNCwgZmFkZU1zOiA2MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgcGxheShrZXk6IFNmeEtleSwgb3B0cz86IHsgdm9sdW1lPzogbnVtYmVyOyByYXRlPzogbnVtYmVyOyBqaXR0ZXI/OiBudW1iZXIgfSk6IHZvaWQge1xuICAgIHRoaXMubWFuYWdlci51bmxvY2soKTtcbiAgICB0aGlzLm1hbmFnZXIucGxheVNmeChrZXksIG9wdHMpO1xuICB9XG5cbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICB0aGlzLm1hbmFnZXIudW5sb2NrKCk7XG4gICAgcmV0dXJuIHRoaXMubWFuYWdlci50b2dnbGVNdXRlKCk7XG4gIH1cblxuICBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLm1hbmFnZXIuaXNNdXRlZCgpO1xuICB9XG5cbiAgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLm1hbmFnZXIuZGlzcG9zZSgpO1xuICB9XG59XG4iLCAiaW1wb3J0IHR5cGUgeyBMZXZlbERlZiwgUGx1bWUsIFZlYzIgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IFNURVBfU0laRVMgPSBbMS4wLCAwLjUsIDAuMjUsIDAuMV0gYXMgY29uc3Q7XG5cbmV4cG9ydCBjb25zdCBMRVZFTFM6IExldmVsRGVmW10gPSBbXG4gIHtcbiAgICBpZDogMSxcbiAgICBjb2RlOiAnU0VDVE9SIDAxJyxcbiAgICB0aXRsZTogJ0NvYXN0YWwgRHJpZnQnLFxuICAgIHN1YnRpdGxlOiAnRXhwb25lbnRpYWwgY3VycmVudCAmIEV1bGVyIHN0ZXAgc2l6ZScsXG4gICAgY2F0ZWdvcnk6ICdzbG9wZS1maWVsZCcsXG4gICAgZXF1YXRpb25EaXNwbGF5OiAnZHkvZHggPSAwLjV5JyxcbiAgICByZXF1aXJlTWF0Y2g6IHRydWUsXG4gICAgZXF1YXRpb25DaG9pY2VzOiBbXG4gICAgICB7IGlkOiAncG9zX3knLCBsYWJlbDogJ2R5L2R4ID0gMC41eScsIGhpbnQ6ICdTbG9wZXMgZ3JvdyBzdGVlcGVyIGFzIHkgcmlzZXMnIH0sXG4gICAgICB7IGlkOiAnbmVnX3knLCBsYWJlbDogJ2R5L2R4ID0gLTAuNXknLCBoaW50OiAnU2xvcGVzIGRlY2F5IHRvd2FyZCB5ID0gMCcgfSxcbiAgICAgIHsgaWQ6ICdwb3NfeCcsIGxhYmVsOiAnZHkvZHggPSAwLjV4JywgaGludDogJ1Nsb3BlcyBkZXBlbmQgb25seSBvbiB4JyB9LFxuICAgIF0sXG4gICAgY29ycmVjdENob2ljZUlkOiAncG9zX3knLFxuICAgIHhNaW46IC0wLjUsXG4gICAgeE1heDogNC41LFxuICAgIHlNaW46IC0wLjUsXG4gICAgeU1heDogNS41LFxuICAgIGFuY2hvcnM6IFtcbiAgICAgIHsgeDogMCwgeTogMC44IH0sXG4gICAgICB7IHg6IDEsIHk6IDEuMzIgfSxcbiAgICBdLFxuICAgIHRhcmdldFg6IDMuMCxcbiAgICB0b2xlcmFuY2U6IDAuNTUsXG4gICAgY3JpdGljYWxFcnJvcjogMC45LFxuICAgIGRlZmF1bHRIOiAxLjAsXG4gICAgcGx1bWVzOiBbXSxcbiAgICBpbnNpZ2h0OiAnQmVjYXVzZSBkeS9keCA9IDAuNXkgaXMgY29uY2F2ZSB1cCBmb3IgeSA+IDAsIEV1bGVyIHRhbmdlbnRzIHVuZGVyZXN0aW1hdGUgdGhlIHRydWUgY3VydmUuIFNocmlua2luZyBoIGN1dHMgZHJpZnQgZXJyb3IuJyxcbiAgICBkeWR4OiAoX3gsIHkpID0+IDAuNSAqIHksXG4gICAgZXhhY3RZOiAoeCwgeDAsIHkwKSA9PiB5MCAqIE1hdGguZXhwKDAuNSAqICh4IC0geDApKSxcbiAgfSxcbiAge1xuICAgIGlkOiAyLFxuICAgIGNvZGU6ICdTRUNUT1IgMDInLFxuICAgIHRpdGxlOiAnRWRkeSBTaGVhcicsXG4gICAgc3VidGl0bGU6ICdEaWFnb25hbCBpc29jbGluZXMgJiBvYmxpcXVlIGFzeW1wdG90ZScsXG4gICAgY2F0ZWdvcnk6ICdzbG9wZS1maWVsZCcsXG4gICAgZXF1YXRpb25EaXNwbGF5OiAnZHkvZHggPSB4IC0geScsXG4gICAgcmVxdWlyZU1hdGNoOiB0cnVlLFxuICAgIGVxdWF0aW9uQ2hvaWNlczogW1xuICAgICAgeyBpZDogJ3hfbWludXNfeScsIGxhYmVsOiAnZHkvZHggPSB4IC0geScsIGhpbnQ6ICdaZXJvIHNsb3BlIGFsb25nIHRoZSBkaWFnb25hbCB5ID0geCcgfSxcbiAgICAgIHsgaWQ6ICd5X21pbnVzX3gnLCBsYWJlbDogJ2R5L2R4ID0geSAtIHgnLCBoaW50OiAnRGl2ZXJnZXMgYXdheSBmcm9tIHkgPSB4JyB9LFxuICAgICAgeyBpZDogJ3hfcGx1c195JywgbGFiZWw6ICdkeS9keCA9IHggKyB5JywgaGludDogJ1N0ZWVwbHkgcG9zaXRpdmUgaW4gcXVhZHJhbnQgSScgfSxcbiAgICBdLFxuICAgIGNvcnJlY3RDaG9pY2VJZDogJ3hfbWludXNfeScsXG4gICAgeE1pbjogLTAuNSxcbiAgICB4TWF4OiA0LjUsXG4gICAgeU1pbjogLTAuNSxcbiAgICB5TWF4OiA0LjUsXG4gICAgYW5jaG9yczogW1xuICAgICAgeyB4OiAwLCB5OiAyLjggfSxcbiAgICAgIHsgeDogMSwgeTogMS40IH0sXG4gICAgXSxcbiAgICB0YXJnZXRYOiAzLjUsXG4gICAgdG9sZXJhbmNlOiAwLjMwLFxuICAgIGNyaXRpY2FsRXJyb3I6IDAuNjUsXG4gICAgZGVmYXVsdEg6IDAuNSxcbiAgICBwbHVtZXM6IFtdLFxuICAgIGluc2lnaHQ6ICdBbG9uZyB5ID0geCB0aGUgY3VycmVudCBpcyBmbGF0IChkeS9keCA9IDApLiBBbGwgc29sdXRpb25zIGZ1bm5lbCBvbnRvIHRoZSBzdHJhaWdodC1saW5lIGFzeW1wdG90ZSB5ID0geCAtIDEuJyxcbiAgICBkeWR4OiAoeCwgeSkgPT4geCAtIHksXG4gICAgZXhhY3RZOiAoeCwgeDAsIHkwKSA9PiB4IC0gMSArICh5MCAtIHgwICsgMSkgKiBNYXRoLmV4cCgtKHggLSB4MCkpLFxuICB9LFxuICB7XG4gICAgaWQ6IDMsXG4gICAgY29kZTogJ1NFQ1RPUiAwMycsXG4gICAgdGl0bGU6ICdHeXJlIFZvcnRleCcsXG4gICAgc3VidGl0bGU6ICdDaXJjdWxhciBjdXJyZW50ICYgY2VudHJpZnVnYWwgRXVsZXIgZHJpZnQnLFxuICAgIGNhdGVnb3J5OiAnc2xvcGUtZmllbGQnLFxuICAgIGVxdWF0aW9uRGlzcGxheTogJ2R5L2R4ID0gLXggLyB5JyxcbiAgICByZXF1aXJlTWF0Y2g6IHRydWUsXG4gICAgZXF1YXRpb25DaG9pY2VzOiBbXG4gICAgICB7IGlkOiAnbmVnX3hfb3Zlcl95JywgbGFiZWw6ICdkeS9keCA9IC14IC8geScsIGhpbnQ6ICdDb25jZW50cmljIGNpcmN1bGFyIGFyY3MgYXJvdW5kIG9yaWdpbicgfSxcbiAgICAgIHsgaWQ6ICdwb3NfeF9vdmVyX3knLCBsYWJlbDogJ2R5L2R4ID0geCAvIHknLCBoaW50OiAnSHlwZXJib2xpYyBjdXJ2ZXMgc3BsaXR0aW5nIGF3YXknIH0sXG4gICAgICB7IGlkOiAnbmVnX3lfb3Zlcl94JywgbGFiZWw6ICdkeS9keCA9IC15IC8geCcsIGhpbnQ6ICdWZXJ0aWNhbCBhc3ltcHRvdGUgYXQgeCA9IDAnIH0sXG4gICAgXSxcbiAgICBjb3JyZWN0Q2hvaWNlSWQ6ICduZWdfeF9vdmVyX3knLFxuICAgIHhNaW46IC0zLjUsXG4gICAgeE1heDogMy41LFxuICAgIHlNaW46IDAuMixcbiAgICB5TWF4OiA1LjIsXG4gICAgYW5jaG9yczogW1xuICAgICAgeyB4OiAtMi41LCB5OiAzLjAgfSxcbiAgICAgIHsgeDogLTEuMCwgeTogMy43NyB9LFxuICAgIF0sXG4gICAgdGFyZ2V0WDogMi4wLFxuICAgIHRvbGVyYW5jZTogMC4zNSxcbiAgICBjcml0aWNhbEVycm9yOiAwLjc1LFxuICAgIGRlZmF1bHRIOiAwLjUsXG4gICAgcGx1bWVzOiBbXSxcbiAgICBpbnNpZ2h0OiAnVGFuZ2VudCBsaW5lcyB0byBhIGNpcmNsZSBhbHdheXMgcG9pbnQgc2xpZ2h0bHkgb3V0c2lkZSB0aGUgYXJjLiBMYXJnZSBoIGNhdXNlcyBvdXR3YXJkIHNwaXJhbCBkcmlmdDsgc21hbGwgaCBodWdzIHRoZSBneXJlLicsXG4gICAgZHlkeDogKHgsIHkpID0+IC14IC8gTWF0aC5tYXgoMC4xOCwgeSksXG4gICAgZXhhY3RZOiAoeCwgeDAsIHkwKSA9PiB7XG4gICAgICBjb25zdCByMiA9IHgwICogeDAgKyB5MCAqIHkwO1xuICAgICAgcmV0dXJuIE1hdGguc3FydChNYXRoLm1heCgwLjA0LCByMiAtIHggKiB4KSk7XG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiA0LFxuICAgIGNvZGU6ICdTRUNUT1IgMDQnLFxuICAgIHRpdGxlOiAnS2VscCBCbG9vbScsXG4gICAgc3VidGl0bGU6ICdMb2dpc3RpYyBncm93dGggJiBjYXJyeWluZyBjYXBhY2l0eSBLID0gNScsXG4gICAgY2F0ZWdvcnk6ICdsb2dpc3RpYycsXG4gICAgZXF1YXRpb25EaXNwbGF5OiAnZHkvZHggPSAwLjh5KDEgLSB5LzUpJyxcbiAgICByZXF1aXJlTWF0Y2g6IHRydWUsXG4gICAgZXF1YXRpb25DaG9pY2VzOiBbXG4gICAgICB7IGlkOiAnbG9nX2s1JywgbGFiZWw6ICdkeS9keCA9IDAuOHkoMSAtIHkvNSknLCBoaW50OiAnTGV2ZWxzIG9mZiBhdCBLID0gNSwgc3RlZXBlc3QgYXQgeSA9IDIuNScgfSxcbiAgICAgIHsgaWQ6ICdsb2dfazMnLCBsYWJlbDogJ2R5L2R4ID0gMC44eSgxIC0geS8zKScsIGhpbnQ6ICdMZXZlbHMgb2ZmIGF0IEsgPSAzJyB9LFxuICAgICAgeyBpZDogJ2xvZ19uZWcnLCBsYWJlbDogJ2R5L2R4ID0gLTAuOHkoMSAtIHkvNSknLCBoaW50OiAnUmVwZWxzIGF3YXkgZnJvbSBLID0gNScgfSxcbiAgICBdLFxuICAgIGNvcnJlY3RDaG9pY2VJZDogJ2xvZ19rNScsXG4gICAgeE1pbjogLTAuNSxcbiAgICB4TWF4OiA3LjAsXG4gICAgeU1pbjogMCxcbiAgICB5TWF4OiA2LjQsXG4gICAgY2FycnlpbmdDYXBhY2l0eTogNS4wLFxuICAgIGFuY2hvcnM6IFtcbiAgICAgIHsgeDogMCwgeTogMC41IH0sXG4gICAgICB7IHg6IDIuMCwgeTogMS43NyB9LFxuICAgIF0sXG4gICAgdGFyZ2V0WDogNi4wLFxuICAgIHRvbGVyYW5jZTogMC4yNixcbiAgICBjcml0aWNhbEVycm9yOiAwLjY1LFxuICAgIGRlZmF1bHRIOiAwLjUsXG4gICAgcGx1bWVzOiBbXSxcbiAgICBpbnNpZ2h0OiAnTG9naXN0aWMgcG9wdWxhdGlvbnMgZ3JvdyBmYXN0ZXN0IGF0IHkgPSBLLzIgPSAyLjUgYW5kIGFzeW1wdG90aWNhbGx5IGxldmVsIG9mZiBhdCBjYXJyeWluZyBjYXBhY2l0eSBLID0gNS4wLicsXG4gICAgZHlkeDogKF94LCB5KSA9PiAwLjggKiB5ICogKDEgLSB5IC8gNS4wKSxcbiAgICBleGFjdFk6ICh4LCB4MCwgeTApID0+IHtcbiAgICAgIGNvbnN0IEsgPSA1LjA7XG4gICAgICBjb25zdCByID0gMC44O1xuICAgICAgaWYgKHkwIDw9IDAuMDAxKSByZXR1cm4gMDtcbiAgICAgIGNvbnN0IEEgPSAoSyAtIHkwKSAvIHkwO1xuICAgICAgcmV0dXJuIEsgLyAoMSArIEEgKiBNYXRoLmV4cCgtciAqICh4IC0geDApKSk7XG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiA1LFxuICAgIGNvZGU6ICdTRUNUT1IgMDUnLFxuICAgIHRpdGxlOiAnVG94aWMgUGx1bWUnLFxuICAgIHN1YnRpdGxlOiAnUGx1bWUgZGlzdG9ydGlvbiAmIFNlbnNvciBSZWJvb3QgcmVjb3ZlcnknLFxuICAgIGNhdGVnb3J5OiAncGx1bWUtaGF6YXJkJyxcbiAgICBlcXVhdGlvbkRpc3BsYXk6ICdkeS9keCA9IDAuN3koMSAtIHkvNC41KScsXG4gICAgcmVxdWlyZU1hdGNoOiBmYWxzZSxcbiAgICBlcXVhdGlvbkNob2ljZXM6IFtdLFxuICAgIGNvcnJlY3RDaG9pY2VJZDogJycsXG4gICAgeE1pbjogLTAuNSxcbiAgICB4TWF4OiA3LjAsXG4gICAgeU1pbjogMCxcbiAgICB5TWF4OiA2LjAsXG4gICAgY2FycnlpbmdDYXBhY2l0eTogNC41LFxuICAgIGFuY2hvcnM6IFtcbiAgICAgIHsgeDogMCwgeTogMC42IH0sXG4gICAgICB7IHg6IDIuNSwgeTogMi4xMiB9LFxuICAgIF0sXG4gICAgdGFyZ2V0WDogNi4wLFxuICAgIHRvbGVyYW5jZTogMC4yNSxcbiAgICBjcml0aWNhbEVycm9yOiAwLjU1LFxuICAgIGRlZmF1bHRIOiAxLjAsXG4gICAgcGx1bWVzOiBbXG4gICAgICB7XG4gICAgICAgIHg6IDMuMSxcbiAgICAgICAgeTogMy45LFxuICAgICAgICByYWRpdXM6IDEuMDUsXG4gICAgICAgIGRpc3RvcnRpb246IDEuNTUsXG4gICAgICAgIGxhYmVsOiAnVE9YSUMgUExVTUUnLFxuICAgICAgfSxcbiAgICBdLFxuICAgIGluc2lnaHQ6ICdPdmVyc2hvb3Rpbmcgd2l0aCBoID0gMS4wIHB1c2hlcyB0aGUgYnVveSBpbnRvIHRoZSB0b3hpYyBwbHVtZSwgd2FycGluZyBkeS9keC4gUmVib290IHRvIGFuIGFuY2hvciBhbmQgdGlnaHRlbiBoIScsXG4gICAgZHlkeDogKF94LCB5KSA9PiAwLjcgKiB5ICogKDEgLSB5IC8gNC41KSxcbiAgICBleGFjdFk6ICh4LCB4MCwgeTApID0+IHtcbiAgICAgIGNvbnN0IEsgPSA0LjU7XG4gICAgICBjb25zdCByID0gMC43O1xuICAgICAgaWYgKHkwIDw9IDAuMDAxKSByZXR1cm4gMDtcbiAgICAgIGNvbnN0IEEgPSAoSyAtIHkwKSAvIHkwO1xuICAgICAgcmV0dXJuIEsgLyAoMSArIEEgKiBNYXRoLmV4cCgtciAqICh4IC0geDApKSk7XG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiA2LFxuICAgIGNvZGU6ICdTRUNUT1IgMDYnLFxuICAgIHRpdGxlOiAnQWJ5c3NhbCBDb3JyaWRvcicsXG4gICAgc3VidGl0bGU6ICdIaWdoLXJhdGUgbG9naXN0aWMgc3RhYmlsaXR5IGJldHdlZW4gZHVhbCBwbHVtZXMnLFxuICAgIGNhdGVnb3J5OiAncGx1bWUtaGF6YXJkJyxcbiAgICBlcXVhdGlvbkRpc3BsYXk6ICdkeS9keCA9IDEuMTV5KDEgLSB5LzUpJyxcbiAgICByZXF1aXJlTWF0Y2g6IGZhbHNlLFxuICAgIGVxdWF0aW9uQ2hvaWNlczogW10sXG4gICAgY29ycmVjdENob2ljZUlkOiAnJyxcbiAgICB4TWluOiAtMC41LFxuICAgIHhNYXg6IDYuOCxcbiAgICB5TWluOiAwLFxuICAgIHlNYXg6IDYuNCxcbiAgICBjYXJyeWluZ0NhcGFjaXR5OiA1LjAsXG4gICAgYW5jaG9yczogW1xuICAgICAgeyB4OiAwLCB5OiAwLjQgfSxcbiAgICAgIHsgeDogMi4wLCB5OiAyLjMyIH0sXG4gICAgICB7IHg6IDQuMCwgeTogNC40OCB9LFxuICAgIF0sXG4gICAgdGFyZ2V0WDogNi4wLFxuICAgIHRvbGVyYW5jZTogMC4yMixcbiAgICBjcml0aWNhbEVycm9yOiAwLjUwLFxuICAgIGRlZmF1bHRIOiAxLjAsXG4gICAgcGx1bWVzOiBbXG4gICAgICB7XG4gICAgICAgIHg6IDIuMCxcbiAgICAgICAgeTogNC4zNSxcbiAgICAgICAgcmFkaXVzOiAwLjk1LFxuICAgICAgICBkaXN0b3J0aW9uOiAxLjg1LFxuICAgICAgICBsYWJlbDogJ1BMVU1FIEFMUEhBJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIHg6IDMuNSxcbiAgICAgICAgeTogMi4xNSxcbiAgICAgICAgcmFkaXVzOiAxLjAsXG4gICAgICAgIGRpc3RvcnRpb246IC0xLjY1LFxuICAgICAgICBsYWJlbDogJ1BMVU1FIEJFVEEnLFxuICAgICAgfSxcbiAgICBdLFxuICAgIGluc2lnaHQ6ICdIaWdoIGdyb3d0aCByYXRlIHIgPSAxLjE1IGNhdXNlcyBjb2Fyc2UgRXVsZXIgc3RlcHMgdG8gb3ZlcnNob290IHZpb2xlbnRseSBpbnRvIGhhemFyZHMuIFByZWNpc2lvbiBoID0gMC4xIHRocmVhZHMgdGhlIGNvcnJpZG9yIGNsZWFubHkuJyxcbiAgICBkeWR4OiAoX3gsIHkpID0+IDEuMTUgKiB5ICogKDEgLSB5IC8gNS4wKSxcbiAgICBleGFjdFk6ICh4LCB4MCwgeTApID0+IHtcbiAgICAgIGNvbnN0IEsgPSA1LjA7XG4gICAgICBjb25zdCByID0gMS4xNTtcbiAgICAgIGlmICh5MCA8PSAwLjAwMSkgcmV0dXJuIDA7XG4gICAgICBjb25zdCBBID0gKEsgLSB5MCkgLyB5MDtcbiAgICAgIHJldHVybiBLIC8gKDEgKyBBICogTWF0aC5leHAoLXIgKiAoeCAtIHgwKSkpO1xuICAgIH0sXG4gIH0sXG5dO1xuXG4vKipcbiAqIENvbXB1dGVzIHBsdW1lIGRpc3RvcnRpb24gYXQgKHgsIHkpIGFuZCByZXR1cm5zIHsgZGVsdGFTbG9wZSwgaW5QbHVtZSwgaW50ZW5zaXR5IH0uXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBldmFsdWF0ZVBsdW1lcyhcbiAgcGx1bWVzOiBQbHVtZVtdLFxuICB4OiBudW1iZXIsXG4gIHk6IG51bWJlcixcbik6IHsgZGVsdGFTbG9wZTogbnVtYmVyOyBpblBsdW1lOiBib29sZWFuOyBpbnRlbnNpdHk6IG51bWJlciB9IHtcbiAgbGV0IGRlbHRhU2xvcGUgPSAwO1xuICBsZXQgbWF4SW50ZW5zaXR5ID0gMDtcbiAgZm9yIChjb25zdCBwIG9mIHBsdW1lcykge1xuICAgIGNvbnN0IGR4ID0geCAtIHAueDtcbiAgICBjb25zdCBkeSA9IHkgLSBwLnk7XG4gICAgY29uc3QgZGlzdCA9IE1hdGguaHlwb3QoZHgsIGR5KTtcbiAgICBpZiAoZGlzdCA8IHAucmFkaXVzKSB7XG4gICAgICBjb25zdCB0ID0gMSAtIGRpc3QgLyBwLnJhZGl1cztcbiAgICAgIGNvbnN0IHNtb290aCA9IHQgKiB0ICogKDMgLSAyICogdCk7XG4gICAgICBkZWx0YVNsb3BlICs9IHAuZGlzdG9ydGlvbiAqIHNtb290aDtcbiAgICAgIGlmIChzbW9vdGggPiBtYXhJbnRlbnNpdHkpIG1heEludGVuc2l0eSA9IHNtb290aDtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIHtcbiAgICBkZWx0YVNsb3BlLFxuICAgIGluUGx1bWU6IG1heEludGVuc2l0eSA+IDAuMDQsXG4gICAgaW50ZW5zaXR5OiBtYXhJbnRlbnNpdHksXG4gIH07XG59XG5cbi8qKlxuICogRXZhbHVhdGVzIGVmZmVjdGl2ZSBzbG9wZSBkeS9keCBhdCAoeCwgeSkgaW5jbHVkaW5nIGFueSB0b3hpYyBwbHVtZSBkaXN0b3J0aW9uLlxuICovXG5leHBvcnQgZnVuY3Rpb24gZXZhbHVhdGVFZmZlY3RpdmVTbG9wZShcbiAgbGV2ZWw6IExldmVsRGVmLFxuICB4OiBudW1iZXIsXG4gIHk6IG51bWJlcixcbik6IHsgc2xvcGU6IG51bWJlcjsgY2xlYW5TbG9wZTogbnVtYmVyOyBpblBsdW1lOiBib29sZWFuOyBwbHVtZUludGVuc2l0eTogbnVtYmVyIH0ge1xuICBjb25zdCBjbGVhblNsb3BlID0gbGV2ZWwuZHlkeCh4LCB5KTtcbiAgY29uc3QgcGx1bWUgPSBldmFsdWF0ZVBsdW1lcyhsZXZlbC5wbHVtZXMsIHgsIHkpO1xuICByZXR1cm4ge1xuICAgIHNsb3BlOiBjbGVhblNsb3BlICsgcGx1bWUuZGVsdGFTbG9wZSxcbiAgICBjbGVhblNsb3BlLFxuICAgIGluUGx1bWU6IHBsdW1lLmluUGx1bWUsXG4gICAgcGx1bWVJbnRlbnNpdHk6IHBsdW1lLmludGVuc2l0eSxcbiAgfTtcbn1cblxuLyoqXG4gKiBGaW5kcyB0aGUgbmVhcmVzdCB2YWxpZCBpbml0aWFsIGNvbmRpdGlvbiBhbmNob3IgdG8gKHgsIHkpLlxuICovXG5leHBvcnQgZnVuY3Rpb24gZmluZE5lYXJlc3RBbmNob3IoYW5jaG9yczogVmVjMltdLCB4OiBudW1iZXIsIHk6IG51bWJlcik6IFZlYzIge1xuICBsZXQgYmVzdCA9IGFuY2hvcnNbMF07XG4gIGxldCBiZXN0RGlzdCA9IEluZmluaXR5O1xuICBmb3IgKGNvbnN0IGEgb2YgYW5jaG9ycykge1xuICAgIGNvbnN0IGQgPSBNYXRoLmh5cG90KGEueCAtIHgsIGEueSAtIHkpO1xuICAgIGlmIChkIDwgYmVzdERpc3QpIHtcbiAgICAgIGJlc3REaXN0ID0gZDtcbiAgICAgIGJlc3QgPSBhO1xuICAgIH1cbiAgfVxuICByZXR1cm4gYmVzdDtcbn1cbiIsICJpbXBvcnQgeyBldmFsdWF0ZUVmZmVjdGl2ZVNsb3BlIH0gZnJvbSAnLi9sZXZlbHMnO1xuaW1wb3J0IHR5cGUgeyBCdW95UG9pbnQsIExldmVsRGVmLCBMZXZlbFBoYXNlLCBWZWMyIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgUGxvdFJlY3Qge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdzogbnVtYmVyO1xuICBoOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUmVuZGVyQ29udGV4dCB7XG4gIGxldmVsOiBMZXZlbERlZjtcbiAgcGhhc2U6IExldmVsUGhhc2U7XG4gIGlzVGl0bGU6IGJvb2xlYW47XG4gIHRpbWU6IG51bWJlcjtcbiAgaDogbnVtYmVyO1xuICBwYXRoOiBCdW95UG9pbnRbXTtcbiAgYW5jaG9yVXNlZDogVmVjMiB8IG51bGw7XG4gIGhvdmVyV29ybGQ6IFZlYzIgfCBudWxsO1xuICBob3ZlckFuY2hvcjogVmVjMiB8IG51bGw7XG4gIHNjYW5Qcm9ncmVzczogbnVtYmVyOyAvLyAwLi4xIGR1cmluZyBzY2FubmluZy9jbGVhcmVkXG4gIGJhZGdlU2NhbGU6IG51bWJlcjsgICAvLyAwLi4xIHN0YW1wIHBvcFxuICByZWJvb3RQdWxzZTogbnVtYmVyOyAgLy8gMC4uMSBmYWRpbmcgcmluZ1xuICByZWJvb3RPcmlnaW46IFZlYzIgfCBudWxsO1xuICB3YXJuaW5nRmxhc2g6IG51bWJlcjsgLy8gMC4uMSByZWQvYW1iZXIgZWRnZSBmbGFzaFxuICBsYXN0RHJpZnRFcnJvcjogbnVtYmVyO1xufVxuXG5leHBvcnQgY2xhc3MgUmFkYXJSZW5kZXJlciB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSB3aWR0aCA9IDEyODA7XG4gIHByaXZhdGUgaGVpZ2h0ID0gNzIwO1xuICBwcml2YXRlIGRwciA9IDE7XG4gIHByaXZhdGUgcGxvdDogUGxvdFJlY3QgPSB7IHg6IDY0LCB5OiA3NCwgdzogODYwLCBoOiA1ODAgfTtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCFjdHgpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcignQ291bGQgbm90IGluaXRpYWxpemUgMkQgY2FudmFzIGNvbnRleHQnKTtcbiAgICB9XG4gICAgdGhpcy5jdHggPSBjdHg7XG4gIH1cblxuICByZXNpemUodmlld3BvcnRXOiBudW1iZXIsIHZpZXdwb3J0SDogbnVtYmVyLCBpc1RpdGxlOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy53aWR0aCA9IE1hdGgubWF4KDMyMCwgTWF0aC5mbG9vcih2aWV3cG9ydFcpKTtcbiAgICB0aGlzLmhlaWdodCA9IE1hdGgubWF4KDI0MCwgTWF0aC5mbG9vcih2aWV3cG9ydEgpKTtcbiAgICB0aGlzLmRwciA9IE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpO1xuXG4gICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLnJvdW5kKHRoaXMud2lkdGggKiB0aGlzLmRwcik7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5yb3VuZCh0aGlzLmhlaWdodCAqIHRoaXMuZHByKTtcbiAgICB0aGlzLmNhbnZhcy5zdHlsZS53aWR0aCA9IGAke3RoaXMud2lkdGh9cHhgO1xuICAgIHRoaXMuY2FudmFzLnN0eWxlLmhlaWdodCA9IGAke3RoaXMuaGVpZ2h0fXB4YDtcblxuICAgIC8vIENvbXB1dGUgbm9uLW92ZXJsYXBwaW5nIHBsb3QgYXJlYSBiYXNlZCBvbiB2aWV3cG9ydCBhc3BlY3RcbiAgICBjb25zdCBpc0NvbXBhY3RQaG9uZSA9IHRoaXMud2lkdGggPCA3MjA7XG4gICAgY29uc3QgaXNTaG9ydExhbmRzY2FwZSA9IHRoaXMuaGVpZ2h0IDwgNDYwO1xuXG4gICAgaWYgKGlzVGl0bGUpIHtcbiAgICAgIGNvbnN0IHBhZFggPSBNYXRoLm1heCgzNiwgTWF0aC5yb3VuZCh0aGlzLndpZHRoICogMC4wNSkpO1xuICAgICAgY29uc3QgcGFkWSA9IE1hdGgubWF4KDM2LCBNYXRoLnJvdW5kKHRoaXMuaGVpZ2h0ICogMC4wOCkpO1xuICAgICAgdGhpcy5wbG90ID0ge1xuICAgICAgICB4OiBwYWRYLFxuICAgICAgICB5OiBwYWRZLFxuICAgICAgICB3OiBNYXRoLm1heCgyMDAsIHRoaXMud2lkdGggLSBwYWRYICogMiksXG4gICAgICAgIGg6IE1hdGgubWF4KDE2MCwgdGhpcy5oZWlnaHQgLSBwYWRZICogMiksXG4gICAgICB9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmIChpc0NvbXBhY3RQaG9uZSkge1xuICAgICAgY29uc3QgdG9wUGFkID0gNjg7XG4gICAgICBjb25zdCBib3R0b21Eb2NrID0gTWF0aC5taW4oMjU1LCBNYXRoLnJvdW5kKHRoaXMuaGVpZ2h0ICogMC4zNikpO1xuICAgICAgdGhpcy5wbG90ID0ge1xuICAgICAgICB4OiA0MixcbiAgICAgICAgeTogdG9wUGFkLFxuICAgICAgICB3OiBNYXRoLm1heCgyMjAsIHRoaXMud2lkdGggLSA1OCksXG4gICAgICAgIGg6IE1hdGgubWF4KDE4MCwgdGhpcy5oZWlnaHQgLSB0b3BQYWQgLSBib3R0b21Eb2NrIC0gMjQpLFxuICAgICAgfTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgcmlnaHREb2NrID0gaXNTaG9ydExhbmRzY2FwZSA/IDI3NiA6IE1hdGgubWluKDMzMCwgTWF0aC5tYXgoMjgwLCBNYXRoLnJvdW5kKHRoaXMud2lkdGggKiAwLjI3KSkpO1xuICAgICAgY29uc3QgdG9wUGFkID0gaXNTaG9ydExhbmRzY2FwZSA/IDU4IDogNzY7XG4gICAgICBjb25zdCBib3R0b21QYWQgPSBpc1Nob3J0TGFuZHNjYXBlID8gMzIgOiA0NjtcbiAgICAgIGNvbnN0IGxlZnRQYWQgPSBpc1Nob3J0TGFuZHNjYXBlID8gNDYgOiA2MDtcbiAgICAgIHRoaXMucGxvdCA9IHtcbiAgICAgICAgeDogbGVmdFBhZCxcbiAgICAgICAgeTogdG9wUGFkLFxuICAgICAgICB3OiBNYXRoLm1heCgyNjAsIHRoaXMud2lkdGggLSBsZWZ0UGFkIC0gcmlnaHREb2NrIC0gMjIpLFxuICAgICAgICBoOiBNYXRoLm1heCgxODAsIHRoaXMuaGVpZ2h0IC0gdG9wUGFkIC0gYm90dG9tUGFkKSxcbiAgICAgIH07XG4gICAgfVxuICB9XG5cbiAgZ2V0UGxvdFJlY3QoKTogUGxvdFJlY3Qge1xuICAgIHJldHVybiB0aGlzLnBsb3Q7XG4gIH1cblxuICB3b3JsZFRvU2NyZWVuKGxldmVsOiBMZXZlbERlZiwgd3g6IG51bWJlciwgd3k6IG51bWJlcik6IFZlYzIge1xuICAgIGNvbnN0IHUgPSAod3ggLSBsZXZlbC54TWluKSAvIChsZXZlbC54TWF4IC0gbGV2ZWwueE1pbik7XG4gICAgY29uc3QgdiA9ICh3eSAtIGxldmVsLnlNaW4pIC8gKGxldmVsLnlNYXggLSBsZXZlbC55TWluKTtcbiAgICByZXR1cm4ge1xuICAgICAgeDogdGhpcy5wbG90LnggKyB1ICogdGhpcy5wbG90LncsXG4gICAgICB5OiB0aGlzLnBsb3QueSArICgxIC0gdikgKiB0aGlzLnBsb3QuaCxcbiAgICB9O1xuICB9XG5cbiAgc2NyZWVuVG9Xb3JsZChsZXZlbDogTGV2ZWxEZWYsIHN4OiBudW1iZXIsIHN5OiBudW1iZXIpOiBWZWMyIHtcbiAgICBjb25zdCB1ID0gKHN4IC0gdGhpcy5wbG90LngpIC8gdGhpcy5wbG90Lnc7XG4gICAgY29uc3QgdiA9IDEgLSAoc3kgLSB0aGlzLnBsb3QueSkgLyB0aGlzLnBsb3QuaDtcbiAgICByZXR1cm4ge1xuICAgICAgeDogbGV2ZWwueE1pbiArIHUgKiAobGV2ZWwueE1heCAtIGxldmVsLnhNaW4pLFxuICAgICAgeTogbGV2ZWwueU1pbiArIHYgKiAobGV2ZWwueU1heCAtIGxldmVsLnlNaW4pLFxuICAgIH07XG4gIH1cblxuICBpc0luc2lkZVBsb3Qoc3g6IG51bWJlciwgc3k6IG51bWJlcik6IGJvb2xlYW4ge1xuICAgIGNvbnN0IHAgPSB0aGlzLnBsb3Q7XG4gICAgcmV0dXJuIHN4ID49IHAueCAtIDE2ICYmIHN4IDw9IHAueCArIHAudyArIDE2ICYmIHN5ID49IHAueSAtIDE2ICYmIHN5IDw9IHAueSArIHAuaCArIDE2O1xuICB9XG5cbiAgcmVuZGVyKHJjOiBSZW5kZXJDb250ZXh0KTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc2NhbGUodGhpcy5kcHIsIHRoaXMuZHByKTtcblxuICAgIHRoaXMuZHJhd0JhY2tkcm9wKGN0eCwgcmMpO1xuICAgIHRoaXMuZHJhd1Bsb3RGcmFtZShjdHgsIHJjKTtcblxuICAgIC8vIENsaXAgZHluYW1pYyBmaWVsZCBjb250ZW50IHRvIHBsb3QgaW50ZXJpb3JcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucmVjdCh0aGlzLnBsb3QueCwgdGhpcy5wbG90LnksIHRoaXMucGxvdC53LCB0aGlzLnBsb3QuaCk7XG4gICAgY3R4LmNsaXAoKTtcblxuICAgIHRoaXMuZHJhd0dyaWQoY3R4LCByYy5sZXZlbCk7XG4gICAgdGhpcy5kcmF3UmFkYXJSaW5ncyhjdHgsIHJjKTtcbiAgICB0aGlzLmRyYXdQbHVtZXMoY3R4LCByYy5sZXZlbCwgcmMudGltZSk7XG4gICAgdGhpcy5kcmF3U2xvcGVGaWVsZChjdHgsIHJjLmxldmVsLCByYy50aW1lKTtcblxuICAgIGlmIChyYy5sZXZlbC5jYXJyeWluZ0NhcGFjaXR5ICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIHRoaXMuZHJhd0NhcnJ5aW5nQ2FwYWNpdHkoY3R4LCByYy5sZXZlbCwgcmMubGV2ZWwuY2FycnlpbmdDYXBhY2l0eSwgcmMudGltZSk7XG4gICAgfVxuXG4gICAgaWYgKCFyYy5pc1RpdGxlKSB7XG4gICAgICB0aGlzLmRyYXdUYXJnZXRHYXRlKGN0eCwgcmMpO1xuICAgICAgdGhpcy5kcmF3RXhhY3RDdXJ2ZShjdHgsIHJjKTtcbiAgICAgIHRoaXMuZHJhd0FuY2hvcnMoY3R4LCByYyk7XG4gICAgICB0aGlzLmRyYXdFdWxlclBhdGgoY3R4LCByYyk7XG4gICAgICB0aGlzLmRyYXdSZWJvb3RQdWxzZShjdHgsIHJjKTtcbiAgICAgIGlmIChyYy5waGFzZSA9PT0gJ3NjYW5uaW5nJyB8fCByYy5waGFzZSA9PT0gJ2NsZWFyZWQnKSB7XG4gICAgICAgIHRoaXMuZHJhd1NjYW5MYXNlcihjdHgsIHJjKTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5kcmF3VGl0bGVEZW1vQ3VydmVzKGN0eCwgcmMubGV2ZWwsIHJjLnRpbWUpO1xuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBBeGlzIHRpY2tzICYgbGFiZWxzIG91dHNpZGUgY2xpcFxuICAgIHRoaXMuZHJhd0F4aXNMYWJlbHMoY3R4LCByYy5sZXZlbCk7XG5cbiAgICAvLyBHcmVlbiBzdWNjZXNzIGJhZGdlIHN0YW1wIG9uIHRvcCBvZiBwbG90XG4gICAgaWYgKCFyYy5pc1RpdGxlICYmIChyYy5waGFzZSA9PT0gJ3NjYW5uaW5nJyB8fCByYy5waGFzZSA9PT0gJ2NsZWFyZWQnKSAmJiByYy5zY2FuUHJvZ3Jlc3MgPj0gMC41OCkge1xuICAgICAgdGhpcy5kcmF3U3VjY2Vzc0JhZGdlKGN0eCwgcmMpO1xuICAgIH1cblxuICAgIC8vIFBsdW1lIC8gaGlnaC1kcmlmdCBlZGdlIHdhcm5pbmcgZmxhc2hcbiAgICBpZiAocmMud2FybmluZ0ZsYXNoID4gMC4wMSkge1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGByZ2JhKDI1NSwgNjIsIDExOCwgJHtyYy53YXJuaW5nRmxhc2ggKiAwLjY1fSlgO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDY7XG4gICAgICBjdHguc3Ryb2tlUmVjdCh0aGlzLnBsb3QueCArIDIsIHRoaXMucGxvdC55ICsgMiwgdGhpcy5wbG90LncgLSA0LCB0aGlzLnBsb3QuaCAtIDQpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3QmFja2Ryb3AoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHJjOiBSZW5kZXJDb250ZXh0KTogdm9pZCB7XG4gICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChcbiAgICAgIHRoaXMucGxvdC54ICsgdGhpcy5wbG90LncgKiAwLjQ4LFxuICAgICAgdGhpcy5wbG90LnkgKyB0aGlzLnBsb3QuaCAqIDAuNDUsXG4gICAgICA0MCxcbiAgICAgIHRoaXMud2lkdGggKiAwLjUsXG4gICAgICB0aGlzLmhlaWdodCAqIDAuNSxcbiAgICAgIE1hdGgubWF4KHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KSAqIDAuODUsXG4gICAgKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAnIzA5MWIyZScpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAuNTUsICcjMDYxMjIxJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJyMwMzA5MTInKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdGhpcy53aWR0aCwgdGhpcy5oZWlnaHQpO1xuXG4gICAgLy8gU3VidGxlIHNjYW5saW5lIHRleHR1cmVcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMCwgMjIwLCAyNTUsIDAuMDE0KSc7XG4gICAgZm9yIChsZXQgeSA9IDA7IHkgPCB0aGlzLmhlaWdodDsgeSArPSA0KSB7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgeSwgdGhpcy53aWR0aCwgMSk7XG4gICAgfVxuXG4gICAgLy8gU3VidGxlIGNvcm5lciB0ZWxlbWV0cnkgdGlja3Mgb24gdGl0bGVcbiAgICBpZiAocmMuaXNUaXRsZSkge1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMzQsIDIxMSwgMjM4LCAwLjE0KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICAgIGN0eC5zdHJva2VSZWN0KDE2LCAxNiwgdGhpcy53aWR0aCAtIDMyLCB0aGlzLmhlaWdodCAtIDMyKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdQbG90RnJhbWUoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHJjOiBSZW5kZXJDb250ZXh0KTogdm9pZCB7XG4gICAgY29uc3QgcCA9IHRoaXMucGxvdDtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg0LCAxNSwgMjgsIDAuODIpJztcbiAgICBjdHguZmlsbFJlY3QocC54LCBwLnksIHAudywgcC5oKTtcblxuICAgIGN0eC5zdHJva2VTdHlsZSA9IHJjLnBoYXNlID09PSAnY2xlYXJlZCcgPyAncmdiYSg1MiwgMjExLCAxNTMsIDAuNjUpJyA6ICdyZ2JhKDU2LCAxODksIDI0OCwgMC4zNCknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgY3R4LnN0cm9rZVJlY3QocC54LCBwLnksIHAudywgcC5oKTtcblxuICAgIC8vIENyaXNwIHNjaS1maSBjb3JuZXIgYnJhY2tldHNcbiAgICBjb25zdCBiID0gMTI7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gcmMucGhhc2UgPT09ICdjbGVhcmVkJyA/ICcjMzRkMzk5JyA6ICcjMzhiZGY4JztcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjb25zdCBjb3JuZXJzOiBbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXVtdID0gW1xuICAgICAgW3AueCwgcC55LCAxLCAxXSxcbiAgICAgIFtwLnggKyBwLncsIHAueSwgLTEsIDFdLFxuICAgICAgW3AueCwgcC55ICsgcC5oLCAxLCAtMV0sXG4gICAgICBbcC54ICsgcC53LCBwLnkgKyBwLmgsIC0xLCAtMV0sXG4gICAgXTtcbiAgICBmb3IgKGNvbnN0IFtjeCwgY3ksIGR4LCBkeV0gb2YgY29ybmVycykge1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhjeCwgY3kgKyBkeSAqIGIpO1xuICAgICAgY3R4LmxpbmVUbyhjeCwgY3kpO1xuICAgICAgY3R4LmxpbmVUbyhjeCArIGR4ICogYiwgY3kpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3R3JpZChjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgbGV2ZWw6IExldmVsRGVmKTogdm9pZCB7XG4gICAgY29uc3QgcCA9IHRoaXMucGxvdDtcbiAgICBjb25zdCB4U3RlcCA9IGxldmVsLnhNYXggLSBsZXZlbC54TWluID4gNiA/IDEgOiAwLjU7XG4gICAgY29uc3QgeVN0ZXAgPSBsZXZlbC55TWF4IC0gbGV2ZWwueU1pbiA+IDUuNSA/IDEgOiAwLjU7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIC8vIE1pbm9yIGdyaWRcbiAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICBmb3IgKGxldCB4ID0gTWF0aC5jZWlsKGxldmVsLnhNaW4gLyB4U3RlcCkgKiB4U3RlcDsgeCA8PSBsZXZlbC54TWF4ICsgMWUtNjsgeCArPSB4U3RlcCkge1xuICAgICAgY29uc3Qgc3ggPSB0aGlzLndvcmxkVG9TY3JlZW4obGV2ZWwsIHgsIDApLng7XG4gICAgICBjb25zdCBpc01ham9yID0gTWF0aC5hYnMoeCAtIE1hdGgucm91bmQoeCkpIDwgMWUtNDtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzTWFqb3IgPyAncmdiYSg1NiwgMTg5LCAyNDgsIDAuMTQpJyA6ICdyZ2JhKDU2LCAxODksIDI0OCwgMC4wNiknO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhzeCwgcC55KTtcbiAgICAgIGN0eC5saW5lVG8oc3gsIHAueSArIHAuaCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgeSA9IE1hdGguY2VpbChsZXZlbC55TWluIC8geVN0ZXApICogeVN0ZXA7IHkgPD0gbGV2ZWwueU1heCArIDFlLTY7IHkgKz0geVN0ZXApIHtcbiAgICAgIGNvbnN0IHN5ID0gdGhpcy53b3JsZFRvU2NyZWVuKGxldmVsLCAwLCB5KS55O1xuICAgICAgY29uc3QgaXNNYWpvciA9IE1hdGguYWJzKHkgLSBNYXRoLnJvdW5kKHkpKSA8IDFlLTQ7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBpc01ham9yID8gJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjE0KScgOiAncmdiYSg1NiwgMTg5LCAyNDgsIDAuMDYpJztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8ocC54LCBzeSk7XG4gICAgICBjdHgubGluZVRvKHAueCArIHAudywgc3kpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIE1haW4gYXhlcyAoeCA9IDAsIHkgPSAwKVxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDEyNSwgMjExLCAyNTIsIDAuMzYpJztcbiAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgIGlmIChsZXZlbC54TWluIDw9IDAgJiYgbGV2ZWwueE1heCA+PSAwKSB7XG4gICAgICBjb25zdCB4MCA9IHRoaXMud29ybGRUb1NjcmVlbihsZXZlbCwgMCwgMCkueDtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oeDAsIHAueSk7XG4gICAgICBjdHgubGluZVRvKHgwLCBwLnkgKyBwLmgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cbiAgICBpZiAobGV2ZWwueU1pbiA8PSAwICYmIGxldmVsLnlNYXggPj0gMCkge1xuICAgICAgY29uc3QgeTAgPSB0aGlzLndvcmxkVG9TY3JlZW4obGV2ZWwsIDAsIDApLnk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHAueCwgeTApO1xuICAgICAgY3R4LmxpbmVUbyhwLnggKyBwLncsIHkwKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1JhZGFyUmluZ3MoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHJjOiBSZW5kZXJDb250ZXh0KTogdm9pZCB7XG4gICAgY29uc3QgcCA9IHRoaXMucGxvdDtcbiAgICBjb25zdCBjeCA9IHAueCArIHAudyAqIDAuNTtcbiAgICBjb25zdCBjeSA9IHAueSArIHAuaCAqIDAuNTtcbiAgICBjb25zdCBtYXhSID0gTWF0aC5oeXBvdChwLncsIHAuaCkgKiAwLjU1O1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgzNCwgMjExLCAyMzgsIDAuMDUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICBmb3IgKGxldCByID0gOTA7IHIgPCBtYXhSOyByICs9IDExMCkge1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhjeCwgY3ksIHIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICAvLyBHZW50bGUgcm90YXRpbmcgcmFkYXIgc3dlZXAgb24gdGl0bGUgc2NyZWVuXG4gICAgaWYgKHJjLmlzVGl0bGUpIHtcbiAgICAgIGNvbnN0IGFuZ2xlID0gKHJjLnRpbWUgKiAwLjQ1KSAlIChNYXRoLlBJICogMik7XG4gICAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KFxuICAgICAgICBjeCxcbiAgICAgICAgY3ksXG4gICAgICAgIGN4ICsgTWF0aC5jb3MoYW5nbGUpICogbWF4UixcbiAgICAgICAgY3kgKyBNYXRoLnNpbihhbmdsZSkgKiBtYXhSLFxuICAgICAgKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC4xNiknKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC4wKScpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGN4LCBjeSk7XG4gICAgICBjdHguYXJjKGN4LCBjeSwgbWF4UiwgYW5nbGUgLSAwLjM1LCBhbmdsZSk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UGx1bWVzKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBsZXZlbDogTGV2ZWxEZWYsIHRpbWU6IG51bWJlcik6IHZvaWQge1xuICAgIGlmIChsZXZlbC5wbHVtZXMubGVuZ3RoID09PSAwKSByZXR1cm47XG5cbiAgICBjb25zdCBweFBlclggPSB0aGlzLnBsb3QudyAvIChsZXZlbC54TWF4IC0gbGV2ZWwueE1pbik7XG4gICAgY29uc3QgcHhQZXJZID0gdGhpcy5wbG90LmggLyAobGV2ZWwueU1heCAtIGxldmVsLnlNaW4pO1xuXG4gICAgZm9yIChjb25zdCBwbHVtZSBvZiBsZXZlbC5wbHVtZXMpIHtcbiAgICAgIGNvbnN0IGNlbnRlciA9IHRoaXMud29ybGRUb1NjcmVlbihsZXZlbCwgcGx1bWUueCwgcGx1bWUueSk7XG4gICAgICBjb25zdCByeCA9IHBsdW1lLnJhZGl1cyAqIHB4UGVyWDtcbiAgICAgIGNvbnN0IHJ5ID0gcGx1bWUucmFkaXVzICogcHhQZXJZO1xuICAgICAgY29uc3QgcHVsc2UgPSAxICsgTWF0aC5zaW4odGltZSAqIDIuNiArIHBsdW1lLngpICogMC4wNDtcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC50cmFuc2xhdGUoY2VudGVyLngsIGNlbnRlci55KTtcbiAgICAgIGN0eC5zY2FsZShyeCAqIHB1bHNlLCByeSAqIHB1bHNlKTtcblxuICAgICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudCgwLCAwLCAwLjA1LCAwLCAwLCAxKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI1NSwgNDYsIDEzNiwgMC40MiknKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAuNTUsICdyZ2JhKDI1NSwgMTE4LCA0OCwgMC4yNCknKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDI1NSwgNDYsIDEzNiwgMC4wKScpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKDAsIDAsIDEsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIC8vIERhc2hlZCBoYXphcmQgcGVyaW1ldGVyXG4gICAgICBjdHguc2V0TGluZURhc2goWzAuMDgsIDAuMDZdKTtcbiAgICAgIGN0eC5saW5lRGFzaE9mZnNldCA9IC10aW1lICogMC4xNTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1NSwgOTIsIDE0OCwgMC43MiknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDIgLyBNYXRoLm1heChyeCwgcnkpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYygwLCAwLCAwLjk2LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIElubmVyIHN3aXJsIGNvbnRvdXJcbiAgICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNTUsIDE3OSwgNzEsIDAuMzYpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjUgLyBNYXRoLm1heChyeCwgcnkpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYygwLCAwLCAwLjU2LCB0aW1lICogMC44LCB0aW1lICogMC44ICsgTWF0aC5QSSAqIDEuMzUpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcblxuICAgICAgLy8gQmFja2VkIHBsdW1lIGxhYmVsXG4gICAgICBjb25zdCBsYWJlbCA9IHBsdW1lLmxhYmVsIHx8ICdUT1hJQyBQTFVNRSc7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjb25zdCB0dyA9IGN0eC5tZWFzdXJlVGV4dChsYWJlbCkud2lkdGg7XG4gICAgICBjb25zdCBseCA9IGNlbnRlci54IC0gdHcgLyAyIC0gNjtcbiAgICAgIGNvbnN0IGx5ID0gY2VudGVyLnkgLSByeSAqIDAuNDggLSAxMDtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgzMiwgNiwgMTgsIDAuODIpJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1NSwgOTIsIDE0OCwgMC43NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgucm91bmRSZWN0KGx4LCBseSwgdHcgKyAxMiwgMTgsIDQpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmOWJiOCc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICBjdHguZmlsbFRleHQobGFiZWwsIGNlbnRlci54LCBseSArIDkpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdTbG9wZUZpZWxkKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBsZXZlbDogTGV2ZWxEZWYsIHRpbWU6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGNvbHMgPSB0aGlzLnBsb3QudyA8IDQ2MCA/IDE1IDogMjE7XG4gICAgY29uc3Qgcm93cyA9IHRoaXMucGxvdC5oIDwgMzAwID8gMTAgOiAxNDtcbiAgICBjb25zdCBkeCA9IChsZXZlbC54TWF4IC0gbGV2ZWwueE1pbikgLyAoY29scyArIDEpO1xuICAgIGNvbnN0IGR5ID0gKGxldmVsLnlNYXggLSBsZXZlbC55TWluKSAvIChyb3dzICsgMSk7XG5cbiAgICBjb25zdCBweFBlclggPSB0aGlzLnBsb3QudyAvIChsZXZlbC54TWF4IC0gbGV2ZWwueE1pbik7XG4gICAgY29uc3QgcHhQZXJZID0gdGhpcy5wbG90LmggLyAobGV2ZWwueU1heCAtIGxldmVsLnlNaW4pO1xuICAgIGNvbnN0IHNlZ0hhbGYgPSBNYXRoLm1pbigxMiwgTWF0aC5tYXgoNywgTWF0aC5taW4odGhpcy5wbG90LncgLyBjb2xzLCB0aGlzLnBsb3QuaCAvIHJvd3MpICogMC4zMSkpO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgubGluZUNhcCA9ICdyb3VuZCc7XG5cbiAgICBmb3IgKGxldCBpID0gMTsgaSA8PSBjb2xzOyBpKyspIHtcbiAgICAgIGNvbnN0IHd4ID0gbGV2ZWwueE1pbiArIGkgKiBkeDtcbiAgICAgIGZvciAobGV0IGogPSAxOyBqIDw9IHJvd3M7IGorKykge1xuICAgICAgICBjb25zdCB3eSA9IGxldmVsLnlNaW4gKyBqICogZHk7XG4gICAgICAgIGNvbnN0IHsgc2xvcGUsIGluUGx1bWUsIHBsdW1lSW50ZW5zaXR5IH0gPSBldmFsdWF0ZUVmZmVjdGl2ZVNsb3BlKGxldmVsLCB3eCwgd3kpO1xuICAgICAgICBpZiAoIU51bWJlci5pc0Zpbml0ZShzbG9wZSkpIGNvbnRpbnVlO1xuXG4gICAgICAgIGNvbnN0IHB0ID0gdGhpcy53b3JsZFRvU2NyZWVuKGxldmVsLCB3eCwgd3kpO1xuICAgICAgICAvLyBTY3JlZW4tc3BhY2UgdGFuZ2VudCBkaXJlY3Rpb24gKCt4IGlzIHJpZ2h0LCAreSBpcyBVUCBzbyBzY3JlZW4gZHkgaXMgbmVnYXRpdmUpXG4gICAgICAgIGNvbnN0IHZ4ID0gcHhQZXJYO1xuICAgICAgICBjb25zdCB2eSA9IC1zbG9wZSAqIHB4UGVyWTtcbiAgICAgICAgY29uc3QgbGVuID0gTWF0aC5oeXBvdCh2eCwgdnkpIHx8IDE7XG4gICAgICAgIGNvbnN0IHV4ID0gdnggLyBsZW47XG4gICAgICAgIGNvbnN0IHV5ID0gdnkgLyBsZW47XG5cbiAgICAgICAgLy8gU3VidGxlIHRyYXZlbGluZyBzaGltbWVyIHdhdmUgYWNyb3NzIGN1cnJlbnRcbiAgICAgICAgY29uc3Qgd2F2ZSA9IDAuNSArIDAuNSAqIE1hdGguc2luKHRpbWUgKiAyLjIgLSB3eCAqIDEuMTUgLSB3eSAqIDAuNCk7XG4gICAgICAgIGNvbnN0IGFscGhhID0gaW5QbHVtZSA/IDAuNTggKyBwbHVtZUludGVuc2l0eSAqIDAuMzggOiAwLjMyICsgd2F2ZSAqIDAuMjg7XG5cbiAgICAgICAgaWYgKGluUGx1bWUpIHtcbiAgICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgyNTUsIDk2LCAxNTIsICR7YWxwaGEudG9GaXhlZCgyKX0pYDtcbiAgICAgICAgICBjdHgubGluZVdpZHRoID0gMS44O1xuICAgICAgICB9IGVsc2UgaWYgKE1hdGguYWJzKHNsb3BlKSA8IDAuMTQpIHtcbiAgICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSg1MiwgMjExLCAxNTMsICR7KGFscGhhICsgMC4xKS50b0ZpeGVkKDIpfSlgO1xuICAgICAgICAgIGN0eC5saW5lV2lkdGggPSAxLjY7XG4gICAgICAgIH0gZWxzZSBpZiAoc2xvcGUgPiAwKSB7XG4gICAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoNTYsIDE4OSwgMjQ4LCAke2FscGhhLnRvRml4ZWQoMil9KWA7XG4gICAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgxMjksIDE0MCwgMjQ4LCAke2FscGhhLnRvRml4ZWQoMil9KWA7XG4gICAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IHgxID0gcHQueCAtIHV4ICogc2VnSGFsZjtcbiAgICAgICAgY29uc3QgeTEgPSBwdC55IC0gdXkgKiBzZWdIYWxmO1xuICAgICAgICBjb25zdCB4MiA9IHB0LnggKyB1eCAqIHNlZ0hhbGY7XG4gICAgICAgIGNvbnN0IHkyID0gcHQueSArIHV5ICogc2VnSGFsZjtcblxuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8oeDEsIHkxKTtcbiAgICAgICAgY3R4LmxpbmVUbyh4MiwgeTIpO1xuICAgICAgICAvLyBUaW55IGRpcmVjdGlvbmFsIGFycm93aGVhZCBhdCAreCB0aXBcbiAgICAgICAgY29uc3QgYWggPSAzLjY7XG4gICAgICAgIGNvbnN0IHB4ID0gLXV5O1xuICAgICAgICBjb25zdCBweSA9IHV4O1xuICAgICAgICBjdHgubW92ZVRvKHgyIC0gdXggKiBhaCArIHB4ICogYWggKiAwLjYsIHkyIC0gdXkgKiBhaCArIHB5ICogYWggKiAwLjYpO1xuICAgICAgICBjdHgubGluZVRvKHgyLCB5Mik7XG4gICAgICAgIGN0eC5saW5lVG8oeDIgLSB1eCAqIGFoIC0gcHggKiBhaCAqIDAuNiwgeTIgLSB1eSAqIGFoIC0gcHkgKiBhaCAqIDAuNik7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIH1cbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0NhcnJ5aW5nQ2FwYWNpdHkoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgbGV2ZWw6IExldmVsRGVmLFxuICAgIEs6IG51bWJlcixcbiAgICB0aW1lOiBudW1iZXIsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHN5ID0gdGhpcy53b3JsZFRvU2NyZWVuKGxldmVsLCBsZXZlbC54TWluLCBLKS55O1xuICAgIGNvbnN0IHAgPSB0aGlzLnBsb3Q7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbOCwgNl0pO1xuICAgIGN0eC5saW5lRGFzaE9mZnNldCA9IC10aW1lICogMTY7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNTIsIDIxMSwgMTUzLCAwLjg1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8ocC54LCBzeSk7XG4gICAgY3R4LmxpbmVUbyhwLnggKyBwLncsIHN5KTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnNldExpbmVEYXNoKFtdKTtcblxuICAgIC8vIExhYmVsIGJhZGdlXG4gICAgY29uc3QgbGFiZWwgPSBgQ0FSUllJTkcgQ0FQQUNJVFkgSyA9ICR7Sy50b0ZpeGVkKDEpfWA7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDExcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgY29uc3QgdHcgPSBjdHgubWVhc3VyZVRleHQobGFiZWwpLndpZHRoO1xuICAgIGNvbnN0IGJ4ID0gcC54ICsgcC53IC0gdHcgLSAyMjtcbiAgICBjb25zdCBieSA9IHN5IC0gMjQ7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDQsIDI4LCAyNCwgMC44OCknO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDUyLCAyMTEsIDE1MywgMC44KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QoYngsIGJ5LCB0dyArIDE0LCAyMCwgNCk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJyM2ZWU3YjcnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dChsYWJlbCwgYnggKyA3LCBieSArIDEwKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VGFyZ2V0R2F0ZShjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgcmM6IFJlbmRlckNvbnRleHQpOiB2b2lkIHtcbiAgICBjb25zdCB7IGxldmVsLCBhbmNob3JVc2VkLCB0aW1lIH0gPSByYztcbiAgICBjb25zdCBnYXRlWCA9IHRoaXMud29ybGRUb1NjcmVlbihsZXZlbCwgbGV2ZWwudGFyZ2V0WCwgMCkueDtcbiAgICBjb25zdCBwID0gdGhpcy5wbG90O1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICAvLyBWZXJ0aWNhbCBkYXNoZWQgdGFyZ2V0IHNjYW4gbGluZVxuICAgIGN0eC5zZXRMaW5lRGFzaChbNSwgNV0pO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDUyLCAyMTEsIDE1MywgMC40NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oZ2F0ZVgsIHAueSk7XG4gICAgY3R4LmxpbmVUbyhnYXRlWCwgcC55ICsgcC5oKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnNldExpbmVEYXNoKFtdKTtcblxuICAgIC8vIFRhcmdldCB0b2xlcmFuY2Ugd2luZG93IGFyb3VuZCBleGFjdCBzb2x1dGlvbiBhdCB0YXJnZXRYXG4gICAgY29uc3QgcmVmQW5jaG9yID0gYW5jaG9yVXNlZCB8fCBsZXZlbC5hbmNob3JzWzBdO1xuICAgIGNvbnN0IHRhcmdldEV4YWN0WSA9IGxldmVsLmV4YWN0WShsZXZlbC50YXJnZXRYLCByZWZBbmNob3IueCwgcmVmQW5jaG9yLnkpO1xuICAgIGNvbnN0IHRvcFB0ID0gdGhpcy53b3JsZFRvU2NyZWVuKGxldmVsLCBsZXZlbC50YXJnZXRYLCB0YXJnZXRFeGFjdFkgKyBsZXZlbC50b2xlcmFuY2UpO1xuICAgIGNvbnN0IGJvdFB0ID0gdGhpcy53b3JsZFRvU2NyZWVuKGxldmVsLCBsZXZlbC50YXJnZXRYLCB0YXJnZXRFeGFjdFkgLSBsZXZlbC50b2xlcmFuY2UpO1xuICAgIGNvbnN0IG1pZFB0ID0gdGhpcy53b3JsZFRvU2NyZWVuKGxldmVsLCBsZXZlbC50YXJnZXRYLCB0YXJnZXRFeGFjdFkpO1xuICAgIGNvbnN0IGJhbmRIID0gTWF0aC5tYXgoMTIsIGJvdFB0LnkgLSB0b3BQdC55KTtcblxuICAgIGNvbnN0IHB1bHNlID0gMC4yMiArIDAuMSAqIE1hdGguc2luKHRpbWUgKiAzLjUpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBgcmdiYSg1MiwgMjExLCAxNTMsICR7cHVsc2UudG9GaXhlZCgyKX0pYDtcbiAgICBjdHguZmlsbFJlY3QoZ2F0ZVggLSAxMCwgdG9wUHQueSwgMjAsIGJhbmRIKTtcblxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMzRkMzk5JztcbiAgICBjdHgubGluZVdpZHRoID0gMi4yO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAvLyBUb3AgYnJhY2tldFxuICAgIGN0eC5tb3ZlVG8oZ2F0ZVggLSAxMiwgdG9wUHQueSk7XG4gICAgY3R4LmxpbmVUbyhnYXRlWCArIDEyLCB0b3BQdC55KTtcbiAgICAvLyBCb3R0b20gYnJhY2tldFxuICAgIGN0eC5tb3ZlVG8oZ2F0ZVggLSAxMiwgYm90UHQueSk7XG4gICAgY3R4LmxpbmVUbyhnYXRlWCArIDEyLCBib3RQdC55KTtcbiAgICAvLyBDZW50ZXIgbGluZVxuICAgIGN0eC5tb3ZlVG8oZ2F0ZVgsIHRvcFB0LnkpO1xuICAgIGN0eC5saW5lVG8oZ2F0ZVgsIGJvdFB0LnkpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFRhcmdldCBjZW50ZXIgZGlhbW9uZFxuICAgIGN0eC5maWxsU3R5bGUgPSAnI2E3ZjNkMCc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oZ2F0ZVgsIG1pZFB0LnkgLSA1KTtcbiAgICBjdHgubGluZVRvKGdhdGVYICsgNSwgbWlkUHQueSk7XG4gICAgY3R4LmxpbmVUbyhnYXRlWCwgbWlkUHQueSArIDUpO1xuICAgIGN0eC5saW5lVG8oZ2F0ZVggLSA1LCBtaWRQdC55KTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIFRhcmdldCBsYWJlbFxuICAgIGNvbnN0IGxibCA9IGBUQVJHRVQgeD0ke2xldmVsLnRhcmdldFgudG9GaXhlZCgxKX1gO1xuICAgIGN0eC5mb250ID0gJzcwMCAxMHB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGNvbnN0IHR3ID0gY3R4Lm1lYXN1cmVUZXh0KGxibCkud2lkdGg7XG4gICAgY29uc3QgbHggPSBNYXRoLm1pbihwLnggKyBwLncgLSB0dyAtIDE2LCBNYXRoLm1heChwLnggKyA2LCBnYXRlWCAtIHR3IC8gMiAtIDYpKTtcbiAgICBjb25zdCBseSA9IHAueSArIDg7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDQsIDI4LCAyNCwgMC44OCknO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDUyLCAyMTEsIDE1MywgMC43KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QobHgsIGx5LCB0dyArIDEyLCAxOCwgNCk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjNmVlN2I3JztcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjdHguZmlsbFRleHQobGJsLCBseCArIDYsIGx5ICsgOSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0V4YWN0Q3VydmUoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHJjOiBSZW5kZXJDb250ZXh0KTogdm9pZCB7XG4gICAgY29uc3QgeyBsZXZlbCwgYW5jaG9yVXNlZCwgcGhhc2UsIHNjYW5Qcm9ncmVzcyB9ID0gcmM7XG4gICAgaWYgKCFhbmNob3JVc2VkKSByZXR1cm47XG5cbiAgICBjb25zdCBzYW1wbGVzID0gMTQwO1xuICAgIGNvbnN0IHN0YXJ0WCA9IGFuY2hvclVzZWQueDtcbiAgICBjb25zdCBlbmRYID0gTWF0aC5taW4obGV2ZWwueE1heCwgbGV2ZWwudGFyZ2V0WCArIDAuNik7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBsZXQgc3RhcnRlZCA9IGZhbHNlO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDw9IHNhbXBsZXM7IGkrKykge1xuICAgICAgY29uc3Qgd3ggPSBzdGFydFggKyAoKGVuZFggLSBzdGFydFgpICogaSkgLyBzYW1wbGVzO1xuICAgICAgY29uc3Qgd3kgPSBsZXZlbC5leGFjdFkod3gsIGFuY2hvclVzZWQueCwgYW5jaG9yVXNlZC55KTtcbiAgICAgIGlmICghTnVtYmVyLmlzRmluaXRlKHd5KSB8fCB3eSA8IGxldmVsLnlNaW4gLSAxIHx8IHd5ID4gbGV2ZWwueU1heCArIDEpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgcHQgPSB0aGlzLndvcmxkVG9TY3JlZW4obGV2ZWwsIHd4LCB3eSk7XG4gICAgICBpZiAoIXN0YXJ0ZWQpIHtcbiAgICAgICAgY3R4Lm1vdmVUbyhwdC54LCBwdC55KTtcbiAgICAgICAgc3RhcnRlZCA9IHRydWU7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjdHgubGluZVRvKHB0LngsIHB0LnkpO1xuICAgICAgfVxuICAgIH1cblxuICAgIGNvbnN0IGJvb3N0ZWQgPSBwaGFzZSA9PT0gJ3NjYW5uaW5nJyB8fCBwaGFzZSA9PT0gJ2NsZWFyZWQnO1xuICAgIC8vIE91dGVyIGdsb3dcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBib29zdGVkXG4gICAgICA/IGByZ2JhKDM0LCAyMTEsIDIzOCwgJHswLjMyICsgMC4yNSAqIHNjYW5Qcm9ncmVzc30pYFxuICAgICAgOiAncmdiYSgzNCwgMjExLCAyMzgsIDAuMTYpJztcbiAgICBjdHgubGluZVdpZHRoID0gYm9vc3RlZCA/IDcgOiA1O1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIENyaXNwIGNvcmUgZGFzaGVkL3NvbGlkIGN1cnZlXG4gICAgY3R4LnNldExpbmVEYXNoKGJvb3N0ZWQgPyBbXSA6IFs2LCA1XSk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gYm9vc3RlZCA/ICcjNjdlOGY5JyA6ICdyZ2JhKDEwMywgMjMyLCAyNDksIDAuNjIpJztcbiAgICBjdHgubGluZVdpZHRoID0gYm9vc3RlZCA/IDIuNiA6IDEuODtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnNldExpbmVEYXNoKFtdKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3QW5jaG9ycyhjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgcmM6IFJlbmRlckNvbnRleHQpOiB2b2lkIHtcbiAgICBjb25zdCB7IGxldmVsLCBwaGFzZSwgYW5jaG9yVXNlZCwgaG92ZXJBbmNob3IsIHRpbWUgfSA9IHJjO1xuICAgIGlmIChwaGFzZSA9PT0gJ21hdGNoJykgcmV0dXJuO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBsZXZlbC5hbmNob3JzLmZvckVhY2goKGFuY2hvciwgaWR4KSA9PiB7XG4gICAgICBjb25zdCBwdCA9IHRoaXMud29ybGRUb1NjcmVlbihsZXZlbCwgYW5jaG9yLngsIGFuY2hvci55KTtcbiAgICAgIGNvbnN0IGlzU2VsZWN0ZWQgPSBhbmNob3JVc2VkICYmIE1hdGguaHlwb3QoYW5jaG9yVXNlZC54IC0gYW5jaG9yLngsIGFuY2hvclVzZWQueSAtIGFuY2hvci55KSA8IDAuMDE7XG4gICAgICBjb25zdCBpc0hvdmVyID0gaG92ZXJBbmNob3IgJiYgTWF0aC5oeXBvdChob3ZlckFuY2hvci54IC0gYW5jaG9yLngsIGhvdmVyQW5jaG9yLnkgLSBhbmNob3IueSkgPCAwLjAxO1xuICAgICAgY29uc3QgcHVsc2UgPSAxICsgMC4yMiAqIE1hdGguc2luKHRpbWUgKiA0ICsgaWR4ICogMS40KTtcblxuICAgICAgLy8gT3V0ZXIgYmVhY29uIHJpbmdcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzU2VsZWN0ZWRcbiAgICAgICAgPyAncmdiYSg1NiwgMTg5LCAyNDgsIDAuOTUpJ1xuICAgICAgICA6IGlzSG92ZXJcbiAgICAgICAgICA/ICdyZ2JhKDI1MCwgMjA0LCAyMSwgMC45NSknXG4gICAgICAgICAgOiAncmdiYSgzNCwgMjExLCAyMzgsIDAuNzIpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBpc0hvdmVyIHx8IHBoYXNlID09PSAnZGVwbG95JyA/IDIuMiA6IDEuNTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocHQueCwgcHQueSwgKHBoYXNlID09PSAnZGVwbG95JyA/IDExIDogOCkgKiBwdWxzZSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBJbm5lciBkb3RcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBpc1NlbGVjdGVkID8gJyMzOGJkZjgnIDogaXNIb3ZlciA/ICcjZmFjYzE1JyA6ICcjMjJkM2VlJztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocHQueCwgcHQueSwgNCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgLy8gQ29vcmRpbmF0ZSBsYWJlbFxuICAgICAgY29uc3QgbGFiZWwgPSBpZHggPT09IDAgJiYgcGhhc2UgPT09ICdkZXBsb3knXG4gICAgICAgID8gYERST1AgKCR7YW5jaG9yLnh9LCAke2FuY2hvci55fSlgXG4gICAgICAgIDogYCgke2FuY2hvci54fSwgJHthbmNob3IueX0pYDtcbiAgICAgIGN0eC5mb250ID0gJzcwMCAxMHB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgY29uc3QgdHcgPSBjdHgubWVhc3VyZVRleHQobGFiZWwpLndpZHRoO1xuICAgICAgY29uc3QgbHggPSBNYXRoLm1pbih0aGlzLnBsb3QueCArIHRoaXMucGxvdC53IC0gdHcgLSAxNCwgcHQueCArIDEwKTtcbiAgICAgIGNvbnN0IGx5ID0gcHQueSArIDI4IDwgdGhpcy5wbG90LnkgKyB0aGlzLnBsb3QuaCA/IHB0LnkgKyAxMiA6IHB0LnkgLSAyNDtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg0LCAxOCwgMzIsIDAuODgpJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzSG92ZXIgPyAncmdiYSgyNTAsIDIwNCwgMjEsIDAuODUpJyA6ICdyZ2JhKDU2LCAxODksIDI0OCwgMC42KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5yb3VuZFJlY3QobHgsIGx5LCB0dyArIDEwLCAxNywgNCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzSG92ZXIgPyAnI2ZkZTA0NycgOiAnI2JhZTZmZCc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KGxhYmVsLCBseCArIDUsIGx5ICsgOC41KTtcbiAgICB9KTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3RXVsZXJQYXRoKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCByYzogUmVuZGVyQ29udGV4dCk6IHZvaWQge1xuICAgIGNvbnN0IHsgbGV2ZWwsIHBhdGgsIGgsIHBoYXNlLCB0aW1lIH0gPSByYztcbiAgICBpZiAocGF0aC5sZW5ndGggPT09IDApIHJldHVybjtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgLy8gRHJhdyBFdWxlciBwb2x5bGluZSBzZWdtZW50c1xuICAgIGlmIChwYXRoLmxlbmd0aCA+PSAyKSB7XG4gICAgICBmb3IgKGxldCBpID0gMTsgaSA8IHBhdGgubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgY29uc3QgYSA9IHRoaXMud29ybGRUb1NjcmVlbihsZXZlbCwgcGF0aFtpIC0gMV0ueCwgcGF0aFtpIC0gMV0ueSk7XG4gICAgICAgIGNvbnN0IGIgPSB0aGlzLndvcmxkVG9TY3JlZW4obGV2ZWwsIHBhdGhbaV0ueCwgcGF0aFtpXS55KTtcbiAgICAgICAgY29uc3QgcHQgPSBwYXRoW2ldO1xuICAgICAgICBjb25zdCBjb2xvciA9IHB0LmluUGx1bWVcbiAgICAgICAgICA/ICcjZmY0ZDhkJ1xuICAgICAgICAgIDogcHQuZHJpZnRFcnJvciA+IGxldmVsLnRvbGVyYW5jZVxuICAgICAgICAgICAgPyAnI2ZiOTIzYydcbiAgICAgICAgICAgIDogJyNmYWNjMTUnO1xuXG4gICAgICAgIC8vIEdsb3cgdW5kZXItc3Ryb2tlXG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9IHB0LmluUGx1bWVcbiAgICAgICAgICA/ICdyZ2JhKDI1NSwgNzcsIDE0MSwgMC4zNSknXG4gICAgICAgICAgOiAncmdiYSgyNTAsIDIwNCwgMjEsIDAuMjUpJztcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDY7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhhLngsIGEueSk7XG4gICAgICAgIGN0eC5saW5lVG8oYi54LCBiLnkpO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgICAgLy8gQ3Jpc3AgY29yZSBzZWdtZW50XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGNvbG9yO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMi40O1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8oYS54LCBhLnkpO1xuICAgICAgICBjdHgubGluZVRvKGIueCwgYi55KTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIERyYXcgc3RlcCBub2Rlc1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgcGF0aC5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgcCA9IHBhdGhbaV07XG4gICAgICBjb25zdCBzcCA9IHRoaXMud29ybGRUb1NjcmVlbihsZXZlbCwgcC54LCBwLnkpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHAuaW5QbHVtZSA/ICcjZmY0ZDhkJyA6IHAuZHJpZnRFcnJvciA+IGxldmVsLnRvbGVyYW5jZSA/ICcjZmI5MjNjJyA6ICcjZmRlMDQ3JztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoc3AueCwgc3AueSwgaSA9PT0gcGF0aC5sZW5ndGggLSAxID8gNC41IDogMywgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG5cbiAgICBjb25zdCBoZWFkID0gcGF0aFtwYXRoLmxlbmd0aCAtIDFdO1xuICAgIGNvbnN0IGhlYWRTY3JlZW4gPSB0aGlzLndvcmxkVG9TY3JlZW4obGV2ZWwsIGhlYWQueCwgaGVhZC55KTtcblxuICAgIC8vIFZlcnRpY2FsIGRyaWZ0IGVycm9yIGJyYWNrZXQgZnJvbSBleGFjdCBjdXJ2ZSB0byBFdWxlciBidW95XG4gICAgaWYgKGhlYWQuZHJpZnRFcnJvciA+IDAuMDMpIHtcbiAgICAgIGNvbnN0IGV4YWN0U2NyZWVuID0gdGhpcy53b3JsZFRvU2NyZWVuKGxldmVsLCBoZWFkLngsIGhlYWQuZXhhY3RZKTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goWzMsIDNdKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGhlYWQuZHJpZnRFcnJvciA+IGxldmVsLnRvbGVyYW5jZSA/ICcjZmY0ZDhkJyA6ICcjZmJiZjI0JztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjY7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGhlYWRTY3JlZW4ueCwgaGVhZFNjcmVlbi55KTtcbiAgICAgIGN0eC5saW5lVG8oZXhhY3RTY3JlZW4ueCwgZXhhY3RTY3JlZW4ueSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goW10pO1xuXG4gICAgICAvLyBTbWFsbCBleGFjdC1wb2ludCBtYXJrZXJcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzY3ZThmOSc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGV4YWN0U2NyZWVuLngsIGV4YWN0U2NyZWVuLnksIDMuMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gTmV4dC1zdGVwIEV1bGVyIHRhbmdlbnQgcHJldmlldyB2ZWN0b3Igd2hpbGUgbmF2aWdhdGluZ1xuICAgIGlmIChwaGFzZSA9PT0gJ25hdmlnYXRlJyAmJiBoZWFkLnggPCBsZXZlbC50YXJnZXRYIC0gMWUtNCkge1xuICAgICAgY29uc3Qgc3RlcEggPSBNYXRoLm1pbihoLCBNYXRoLm1heCgwLjA1LCBsZXZlbC50YXJnZXRYIC0gaGVhZC54KSk7XG4gICAgICBjb25zdCB7IHNsb3BlIH0gPSBldmFsdWF0ZUVmZmVjdGl2ZVNsb3BlKGxldmVsLCBoZWFkLngsIGhlYWQueSk7XG4gICAgICBjb25zdCBuZXh0WCA9IGhlYWQueCArIHN0ZXBIO1xuICAgICAgY29uc3QgbmV4dFkgPSBoZWFkLnkgKyBzdGVwSCAqIHNsb3BlO1xuICAgICAgY29uc3QgbmV4dFNjcmVlbiA9IHRoaXMud29ybGRUb1NjcmVlbihsZXZlbCwgbmV4dFgsIG5leHRZKTtcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5zZXRMaW5lRGFzaChbNCwgNF0pO1xuICAgICAgY3R4LmxpbmVEYXNoT2Zmc2V0ID0gLXRpbWUgKiAxODtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1MywgMjI0LCA3MSwgMC43MiknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuODtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oaGVhZFNjcmVlbi54LCBoZWFkU2NyZWVuLnkpO1xuICAgICAgY3R4LmxpbmVUbyhuZXh0U2NyZWVuLngsIG5leHRTY3JlZW4ueSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goW10pO1xuXG4gICAgICAvLyBQcmV2aWV3IGxhbmRpbmcgZ2hvc3QgY2lyY2xlXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNTMsIDIyNCwgNzEsIDAuODUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKG5leHRTY3JlZW4ueCwgbmV4dFNjcmVlbi55LCA0LjUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gRHJhdyBTZW5zb3IgQnVveSBhdCBjdXJyZW50IGhlYWRcbiAgICB0aGlzLmRyYXdTZW5zb3JCdW95KGN0eCwgaGVhZFNjcmVlbi54LCBoZWFkU2NyZWVuLnksIGhlYWQsIGxldmVsLnRvbGVyYW5jZSwgdGltZSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1NlbnNvckJ1b3koXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgc3g6IG51bWJlcixcbiAgICBzeTogbnVtYmVyLFxuICAgIGhlYWQ6IEJ1b3lQb2ludCxcbiAgICB0b2xlcmFuY2U6IG51bWJlcixcbiAgICB0aW1lOiBudW1iZXIsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGlzRGFuZ2VyID0gaGVhZC5pblBsdW1lIHx8IGhlYWQuZHJpZnRFcnJvciA+IHRvbGVyYW5jZTtcbiAgICBjb25zdCBjb3JlQ29sb3IgPSBoZWFkLmluUGx1bWUgPyAnI2ZmM2I3ZicgOiBpc0RhbmdlciA/ICcjZmI5MjNjJyA6ICcjMjJkM2VlJztcbiAgICBjb25zdCByaXBwbGUgPSAodGltZSAqIDEuNCkgJSAxO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICAvLyBFeHBhbmRpbmcgc29uYXIgcmlwcGxlXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gaGVhZC5pblBsdW1lXG4gICAgICA/IGByZ2JhKDI1NSwgNTksIDEyNywgJHsoMSAtIHJpcHBsZSkgKiAwLjc1fSlgXG4gICAgICA6IGByZ2JhKDM0LCAyMTEsIDIzOCwgJHsoMSAtIHJpcHBsZSkgKiAwLjY1fSlgO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjY7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoc3gsIHN5LCA4ICsgcmlwcGxlICogMTgsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBPdXRlciBtZXRhbGxpYyBidW95IGh1bGxcbiAgICBjdHguZmlsbFN0eWxlID0gJyMwNzFiMmUnO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGNvcmVDb2xvcjtcbiAgICBjdHgubGluZVdpZHRoID0gMi40O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHN4LCBzeSwgOSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQ3Jvc3NoYWlyIGZpbnNcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxODYsIDIzMCwgMjUzLCAwLjg1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNDtcbiAgICBmb3IgKGxldCBrID0gMDsgayA8IDQ7IGsrKykge1xuICAgICAgY29uc3QgYSA9IChrICogTWF0aC5QSSkgLyAyICsgTWF0aC5QSSAvIDQ7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHN4ICsgTWF0aC5jb3MoYSkgKiA1LCBzeSArIE1hdGguc2luKGEpICogNSk7XG4gICAgICBjdHgubGluZVRvKHN4ICsgTWF0aC5jb3MoYSkgKiAxMSwgc3kgKyBNYXRoLnNpbihhKSAqIDExKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICAvLyBHbG93aW5nIHNlbnNvciBMRUQgY29yZVxuICAgIGN0eC5maWxsU3R5bGUgPSBjb3JlQ29sb3I7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoc3gsIHN5LCAzLjgsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdSZWJvb3RQdWxzZShjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgcmM6IFJlbmRlckNvbnRleHQpOiB2b2lkIHtcbiAgICBpZiAocmMucmVib290UHVsc2UgPD0gMC4wMSB8fCAhcmMucmVib290T3JpZ2luKSByZXR1cm47XG4gICAgY29uc3QgcHQgPSB0aGlzLndvcmxkVG9TY3JlZW4ocmMubGV2ZWwsIHJjLnJlYm9vdE9yaWdpbi54LCByYy5yZWJvb3RPcmlnaW4ueSk7XG4gICAgY29uc3QgcmFkaXVzID0gKDEgLSByYy5yZWJvb3RQdWxzZSkgKiAxMjAgKyAxMjtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoNTYsIDE4OSwgMjQ4LCAke3JjLnJlYm9vdFB1bHNlICogMC44NX0pYDtcbiAgICBjdHgubGluZVdpZHRoID0gMztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhwdC54LCBwdC55LCByYWRpdXMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1NjYW5MYXNlcihjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgcmM6IFJlbmRlckNvbnRleHQpOiB2b2lkIHtcbiAgICBjb25zdCBwID0gdGhpcy5wbG90O1xuICAgIGNvbnN0IHQgPSBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCByYy5zY2FuUHJvZ3Jlc3MpKTtcbiAgICBpZiAodCA+PSAxKSByZXR1cm47XG5cbiAgICBjb25zdCBiZWFtWCA9IHAueCArIHQgKiBwLnc7XG4gICAgY3R4LnNhdmUoKTtcbiAgICAvLyBUcmFpbGluZyBlbWVyYWxkIGxpZ2h0IGN1cnRhaW5cbiAgICBjb25zdCB0cmFpbFcgPSBNYXRoLm1pbigxNDAsIGJlYW1YIC0gcC54KTtcbiAgICBpZiAodHJhaWxXID4gMikge1xuICAgICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudChiZWFtWCAtIHRyYWlsVywgMCwgYmVhbVgsIDApO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMTYsIDE4NSwgMTI5LCAwLjApJyk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSg1MiwgMjExLCAxNTMsIDAuMzQpJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICAgIGN0eC5maWxsUmVjdChiZWFtWCAtIHRyYWlsVywgcC55LCB0cmFpbFcsIHAuaCk7XG4gICAgfVxuXG4gICAgLy8gQ3Jpc3AgbGFzZXIgYmVhbSBjb3JlXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyM2ZWU3YjcnO1xuICAgIGN0eC5saW5lV2lkdGggPSAzO1xuICAgIGN0eC5zaGFkb3dDb2xvciA9ICcjMTBiOTgxJztcbiAgICBjdHguc2hhZG93Qmx1ciA9IDE0O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGJlYW1YLCBwLnkpO1xuICAgIGN0eC5saW5lVG8oYmVhbVgsIHAueSArIHAuaCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQnJpZ2h0IHdoaXRlIGZpbGFtZW50XG4gICAgY3R4LnNoYWRvd0JsdXIgPSAwO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZWNmZGY1JztcbiAgICBjdHgubGluZVdpZHRoID0gMS4yO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGJlYW1YLCBwLnkpO1xuICAgIGN0eC5saW5lVG8oYmVhbVgsIHAueSArIHAuaCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdTdWNjZXNzQmFkZ2UoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHJjOiBSZW5kZXJDb250ZXh0KTogdm9pZCB7XG4gICAgY29uc3QgcCA9IHRoaXMucGxvdDtcbiAgICBjb25zdCBjeCA9IHAueCArIHAudyAqIDAuNTtcbiAgICBjb25zdCBjeSA9IHAueSArIE1hdGgubWluKDExNSwgcC5oICogMC4zMik7XG4gICAgY29uc3Qgc2NhbGUgPSByYy5iYWRnZVNjYWxlO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudHJhbnNsYXRlKGN4LCBjeSk7XG4gICAgY3R4LnNjYWxlKHNjYWxlLCBzY2FsZSk7XG4gICAgY3R4LnJvdGF0ZSgtMC4wNDUpO1xuXG4gICAgY29uc3QgdyA9IE1hdGgubWluKDMxMCwgcC53IC0gMzIpO1xuICAgIGNvbnN0IGggPSA2ODtcblxuICAgIC8vIEJhY2tpbmcgcGxhdGVcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoNCwgMzQsIDI0LCAwLjkyKSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyMzNGQzOTknO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjY7XG4gICAgY3R4LnNoYWRvd0NvbG9yID0gJ3JnYmEoMTYsIDE4NSwgMTI5LCAwLjU1KSc7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSAyMjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LnJvdW5kUmVjdCgtdyAvIDIsIC1oIC8gMiwgdywgaCwgOCk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSAwO1xuXG4gICAgLy8gSW5uZXIgZG91YmxlLXN0YW1wIGJvcmRlclxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDExMCwgMjMxLCAxODMsIDAuNDUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LnJvdW5kUmVjdCgtdyAvIDIgKyA1LCAtaCAvIDIgKyA1LCB3IC0gMTAsIGggLSAxMCwgNSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjNmVlN2I3JztcbiAgICBjdHguZm9udCA9ICc3MDAgMThweCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dCgnXHUyNzEzIFZFUklGSUVEIC8vIFNFQ1RPUiBDTEVBUkVEJywgMCwgLTEwKTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAnI2E3ZjNkMCc7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDEycHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgY3R4LmZpbGxUZXh0KFxuICAgICAgYEZJTkFMIERSSUZUIFx1MDM5NCA9ICR7cmMubGFzdERyaWZ0RXJyb3IudG9GaXhlZCgzKX0gIChUT0wgXHUyMjY0ICR7cmMubGV2ZWwudG9sZXJhbmNlLnRvRml4ZWQoMil9KWAsXG4gICAgICAwLFxuICAgICAgMTQsXG4gICAgKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VGl0bGVEZW1vQ3VydmVzKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBsZXZlbDogTGV2ZWxEZWYsIHRpbWU6IG51bWJlcik6IHZvaWQge1xuICAgIC8vIERyYXcgMyBnbG93aW5nIGFtYmllbnQgc29sdXRpb24gY3VydmVzIGRyaWZ0aW5nIGFjcm9zcyB0aGUgdGl0bGUgc2xvcGUgZmllbGRcbiAgICBjb25zdCBkZW1vU3RhcnRzID0gWzAuMzUsIDEuMDUsIDIuMl07XG4gICAgY3R4LnNhdmUoKTtcbiAgICBmb3IgKGxldCBpZHggPSAwOyBpZHggPCBkZW1vU3RhcnRzLmxlbmd0aDsgaWR4KyspIHtcbiAgICAgIGNvbnN0IHkwID0gZGVtb1N0YXJ0c1tpZHhdO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY29uc3QgcHJvZ3Jlc3MgPSAoKHRpbWUgKiAwLjIyICsgaWR4ICogMC4zMykgJSAxLjIpO1xuICAgICAgY29uc3QgbWF4WCA9IGxldmVsLnhNaW4gKyAobGV2ZWwueE1heCAtIGxldmVsLnhNaW4pICogTWF0aC5taW4oMSwgcHJvZ3Jlc3MpO1xuICAgICAgbGV0IGZpcnN0ID0gdHJ1ZTtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDw9IDgwOyBpKyspIHtcbiAgICAgICAgY29uc3Qgd3ggPSBsZXZlbC54TWluICsgKChtYXhYIC0gbGV2ZWwueE1pbikgKiBpKSAvIDgwO1xuICAgICAgICBjb25zdCB3eSA9IGxldmVsLmV4YWN0WSh3eCwgMCwgeTApO1xuICAgICAgICBpZiAoIU51bWJlci5pc0Zpbml0ZSh3eSkgfHwgd3kgPCBsZXZlbC55TWluIHx8IHd5ID4gbGV2ZWwueU1heCkgY29udGludWU7XG4gICAgICAgIGNvbnN0IHB0ID0gdGhpcy53b3JsZFRvU2NyZWVuKGxldmVsLCB3eCwgd3kpO1xuICAgICAgICBpZiAoZmlyc3QpIHtcbiAgICAgICAgICBjdHgubW92ZVRvKHB0LngsIHB0LnkpO1xuICAgICAgICAgIGZpcnN0ID0gZmFsc2U7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgY3R4LmxpbmVUbyhwdC54LCBwdC55KTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaWR4ID09PSAxID8gJ3JnYmEoNTIsIDIxMSwgMTUzLCAwLjUpJyA6ICdyZ2JhKDU2LCAxODksIDI0OCwgMC4zOCknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IGlkeCA9PT0gMSA/IDIuNCA6IDEuNjtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0F4aXNMYWJlbHMoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIGxldmVsOiBMZXZlbERlZik6IHZvaWQge1xuICAgIGNvbnN0IHAgPSB0aGlzLnBsb3Q7XG4gICAgY29uc3QgeFN0ZXAgPSBsZXZlbC54TWF4IC0gbGV2ZWwueE1pbiA+IDYgPyAxIDogMTtcbiAgICBjb25zdCB5U3RlcCA9IGxldmVsLnlNYXggLSBsZXZlbC55TWluID4gNS41ID8gMSA6IDE7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5mb250ID0gJzQwMCAxMXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzdkZDNmYyc7XG5cbiAgICAvLyBYLWF4aXMgdGljayBsYWJlbHNcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICd0b3AnO1xuICAgIGZvciAobGV0IHggPSBNYXRoLmNlaWwobGV2ZWwueE1pbik7IHggPD0gTWF0aC5mbG9vcihsZXZlbC54TWF4KTsgeCArPSB4U3RlcCkge1xuICAgICAgY29uc3Qgc3ggPSB0aGlzLndvcmxkVG9TY3JlZW4obGV2ZWwsIHgsIDApLng7XG4gICAgICBpZiAoc3ggPCBwLnggKyA4IHx8IHN4ID4gcC54ICsgcC53IC0gOCkgY29udGludWU7XG4gICAgICBjdHguZmlsbFRleHQoU3RyaW5nKHgpLCBzeCwgcC55ICsgcC5oICsgNik7XG4gICAgfVxuXG4gICAgLy8gWS1heGlzIHRpY2sgbGFiZWxzXG4gICAgY3R4LnRleHRBbGlnbiA9ICdyaWdodCc7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGZvciAobGV0IHkgPSBNYXRoLmNlaWwobGV2ZWwueU1pbik7IHkgPD0gTWF0aC5mbG9vcihsZXZlbC55TWF4KTsgeSArPSB5U3RlcCkge1xuICAgICAgY29uc3Qgc3kgPSB0aGlzLndvcmxkVG9TY3JlZW4obGV2ZWwsIDAsIHkpLnk7XG4gICAgICBpZiAoc3kgPCBwLnkgKyA4IHx8IHN5ID4gcC55ICsgcC5oIC0gOCkgY29udGludWU7XG4gICAgICBjdHguZmlsbFRleHQoU3RyaW5nKHkpLCBwLnggLSA4LCBzeSk7XG4gICAgfVxuXG4gICAgLy8gQXhpcyB0aXRsZXNcbiAgICBjdHguZm9udCA9ICc3MDAgMTFweCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmJztcbiAgICBjdHguZmlsbFN0eWxlID0gJyMzOGJkZjgnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBjdHguZmlsbFRleHQoJ3ggKFRJTUUgLyBESVNUQU5DRSknLCBwLnggKyBwLncsIHAueSArIHAuaCArIDIwKTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnRyYW5zbGF0ZShwLnggLSAzMiwgcC55ICsgcC5oICogMC41KTtcbiAgICBjdHgucm90YXRlKC1NYXRoLlBJIC8gMik7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjdHguZmlsbFRleHQoJ3kgKFBPUFVMQVRJT04gLyBDVVJSRU5UKScsIDAsIDApO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgbG9hZFN0YXRlLCByZWdpc3RlckF1dG9TYXZlLCBzYXZlU3RhdGUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7IFNvdW5kQ29udHJvbGxlciB9IGZyb20gJy4vYXVkaW8nO1xuaW1wb3J0IHsgZXZhbHVhdGVFZmZlY3RpdmVTbG9wZSwgZmluZE5lYXJlc3RBbmNob3IsIExFVkVMUywgU1RFUF9TSVpFUyB9IGZyb20gJy4vbGV2ZWxzJztcbmltcG9ydCB7IFJhZGFyUmVuZGVyZXIgfSBmcm9tICcuL3JlbmRlcmVyJztcbmltcG9ydCB0eXBlIHsgQnVveVBvaW50LCBMZXZlbERlZiwgTGV2ZWxQaGFzZSwgUHVibGljR2FtZVN0YXRlLCBTYXZlRGF0YSwgU2NyZWVuU3RhdGUsIFZlYzIgfSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgREVGQVVMVF9TQVZFOiBTYXZlRGF0YSA9IHtcbiAgc2NoZW1hVmVyc2lvbjogMSxcbiAgaGlnaFNjb3JlOiAwLFxuICBjbGVhcmVkTGV2ZWxzOiBbXSxcbiAgbGFzdExldmVsSW5kZXg6IDAsXG59O1xuXG5jbGFzcyBFdWxlcnNDdXJyZW50R2FtZSB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSByZW5kZXJlcjogUmFkYXJSZW5kZXJlcjtcbiAgcHJpdmF0ZSBzb3VuZDogU291bmRDb250cm9sbGVyO1xuXG4gIHByaXZhdGUgc2NyZWVuOiBTY3JlZW5TdGF0ZSA9ICd0aXRsZSc7XG4gIHByaXZhdGUgbGV2ZWxJbmRleCA9IDA7XG4gIHByaXZhdGUgcGhhc2U6IExldmVsUGhhc2UgPSAnbWF0Y2gnO1xuICBwcml2YXRlIGggPSAxLjA7XG4gIHByaXZhdGUgc2NvcmUgPSAwO1xuICBwcml2YXRlIGhpZ2hTY29yZSA9IDA7XG4gIHByaXZhdGUgY2xlYXJlZExldmVscyA9IG5ldyBTZXQ8bnVtYmVyPigpO1xuXG4gIHByaXZhdGUgYW5jaG9yVXNlZDogVmVjMiB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHBhdGg6IEJ1b3lQb2ludFtdID0gW107XG4gIHByaXZhdGUgbWF4RHJpZnRFcnJvciA9IDA7XG4gIHByaXZhdGUgcmVib290c1RoaXNMZXZlbCA9IDA7XG4gIHByaXZhdGUgd3JvbmdNYXRjaGVzVGhpc0xldmVsID0gMDtcblxuICBwcml2YXRlIGF1dG9SdW5uaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgYXV0b1N0ZXBBY2N1bSA9IDA7XG4gIHByaXZhdGUgdGltZSA9IDA7XG4gIHByaXZhdGUgc2NhblByb2dyZXNzID0gMDtcbiAgcHJpdmF0ZSBiYWRnZVNjYWxlID0gMDtcbiAgcHJpdmF0ZSBiYWRnZVN0YW1wZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSByZWJvb3RQdWxzZSA9IDA7XG4gIHByaXZhdGUgcmVib290T3JpZ2luOiBWZWMyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgd2FybmluZ0ZsYXNoID0gMDtcblxuICBwcml2YXRlIGhvdmVyV29ybGQ6IFZlYzIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBob3ZlckFuY2hvcjogVmVjMiB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIHJhZklkID0gMDtcbiAgcHJpdmF0ZSBsYXN0VGltZXN0YW1wID0gMDtcbiAgcHJpdmF0ZSBwcmV2R2FtZXBhZEJ1dHRvbnM6IGJvb2xlYW5bXSA9IFtdO1xuICBwcml2YXRlIHVuc3Vic2NyaWJlQXV0b1NhdmU6ICgoKSA9PiB2b2lkKSB8IG51bGwgPSBudWxsO1xuXG4gIC8vIERPTSByZWZlcmVuY2VzXG4gIHByaXZhdGUgZWxUaXRsZU92ZXJsYXkhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEh1ZFJvb3QhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFNlY3RvckNvZGUhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFNlY3RvclRpdGxlITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxTZWN0b3JFcUJhZGdlITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxIdWRTY29yZSE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsQnRuTXV0ZSE6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsQnRuUHJldlNlY3RvciE6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsQnRuTmV4dFNlY3RvciE6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsVHV0b3JpYWxCYW5uZXIhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFdhcm5pbmdCYW5uZXIhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFBhbmVsTWF0Y2ghOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEVxQ2hvaWNlcyE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsUGFuZWxOYXYhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0blN0ZXAhOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0bkF1dG9SdW4hOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0blJlYm9vdCE6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsQnRuQ2xlYXIhOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFN0ZXBCdG5zOiBIVE1MQnV0dG9uRWxlbWVudFtdID0gW107XG4gIHByaXZhdGUgZWxUZWxQb3MhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFRlbFNsb3BlITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxUZWxIITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxUZWxFcnJvciE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsVGVsVG9sITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxFcnJvckJhckZpbGwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbENsZWFyZWRDYXJkITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxDbGVhcmVkSW5zaWdodCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsQ2xlYXJlZFN0YXRzITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxCdG5OZXh0TWlzc2lvbiE6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsR2FtZW92ZXJPdmVybGF5ITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxGaW5hbFNjb3JlITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxGaW5hbFN1bW1hcnkhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEhlbHBNb2RhbCE6IEhUTUxFbGVtZW50O1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIGNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYW1lLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50IHwgbnVsbDtcbiAgICBpZiAoIWNhbnZhcykgdGhyb3cgbmV3IEVycm9yKCdNaXNzaW5nICNnYW1lLWNhbnZhcycpO1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIHRoaXMucmVuZGVyZXIgPSBuZXcgUmFkYXJSZW5kZXJlcihjYW52YXMpO1xuICAgIHRoaXMuc291bmQgPSBuZXcgU291bmRDb250cm9sbGVyKCk7XG5cbiAgICB0aGlzLmJpbmREb20oKTtcbiAgICB0aGlzLmJpbmRFdmVudHMoKTtcbiAgICB0aGlzLnJlZ2lzdGVyV2luZG93SGFuZGxlKCk7XG4gICAgdm9pZCB0aGlzLmluaXRBc3luYygpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXQgbGV2ZWwoKTogTGV2ZWxEZWYge1xuICAgIHJldHVybiBMRVZFTFNbdGhpcy5sZXZlbEluZGV4XSB8fCBMRVZFTFNbMF07XG4gIH1cblxuICBwcml2YXRlIGJpbmREb20oKTogdm9pZCB7XG4gICAgY29uc3QgcSA9IDxUIGV4dGVuZHMgSFRNTEVsZW1lbnQ+KGlkOiBzdHJpbmcpOiBUID0+IHtcbiAgICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoaWQpIGFzIFQgfCBudWxsO1xuICAgICAgaWYgKCFlbCkgdGhyb3cgbmV3IEVycm9yKGBNaXNzaW5nIERPTSBlbGVtZW50ICMke2lkfWApO1xuICAgICAgcmV0dXJuIGVsO1xuICAgIH07XG5cbiAgICB0aGlzLmVsVGl0bGVPdmVybGF5ID0gcSgndGl0bGUtb3ZlcmxheScpO1xuICAgIHRoaXMuZWxIdWRSb290ID0gcSgnaHVkLXJvb3QnKTtcbiAgICB0aGlzLmVsU2VjdG9yQ29kZSA9IHEoJ3NlY3Rvci1jb2RlJyk7XG4gICAgdGhpcy5lbFNlY3RvclRpdGxlID0gcSgnc2VjdG9yLXRpdGxlJyk7XG4gICAgdGhpcy5lbFNlY3RvckVxQmFkZ2UgPSBxKCdzZWN0b3ItZXEtYmFkZ2UnKTtcbiAgICB0aGlzLmVsSHVkU2NvcmUgPSBxKCdodWQtc2NvcmUnKTtcbiAgICB0aGlzLmVsQnRuTXV0ZSA9IHEoJ2J0bi1tdXRlJyk7XG4gICAgdGhpcy5lbEJ0blByZXZTZWN0b3IgPSBxKCdidG4tcHJldi1zZWN0b3InKTtcbiAgICB0aGlzLmVsQnRuTmV4dFNlY3RvciA9IHEoJ2J0bi1uZXh0LXNlY3RvcicpO1xuICAgIHRoaXMuZWxUdXRvcmlhbEJhbm5lciA9IHEoJ3R1dG9yaWFsLWJhbm5lcicpO1xuICAgIHRoaXMuZWxXYXJuaW5nQmFubmVyID0gcSgnd2FybmluZy1iYW5uZXInKTtcbiAgICB0aGlzLmVsUGFuZWxNYXRjaCA9IHEoJ3BhbmVsLW1hdGNoJyk7XG4gICAgdGhpcy5lbEVxQ2hvaWNlcyA9IHEoJ2VxLWNob2ljZXMnKTtcbiAgICB0aGlzLmVsUGFuZWxOYXYgPSBxKCdwYW5lbC1uYXYnKTtcbiAgICB0aGlzLmVsQnRuU3RlcCA9IHEoJ2J0bi1zdGVwJyk7XG4gICAgdGhpcy5lbEJ0bkF1dG9SdW4gPSBxKCdidG4tYXV0b3J1bicpO1xuICAgIHRoaXMuZWxCdG5SZWJvb3QgPSBxKCdidG4tcmVib290Jyk7XG4gICAgdGhpcy5lbEJ0bkNsZWFyID0gcSgnYnRuLWNsZWFyJyk7XG4gICAgdGhpcy5lbFN0ZXBCdG5zID0gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLmJ0bi1oJykpO1xuICAgIHRoaXMuZWxUZWxQb3MgPSBxKCd0ZWwtcG9zJyk7XG4gICAgdGhpcy5lbFRlbFNsb3BlID0gcSgndGVsLXNsb3BlJyk7XG4gICAgdGhpcy5lbFRlbEggPSBxKCd0ZWwtaCcpO1xuICAgIHRoaXMuZWxUZWxFcnJvciA9IHEoJ3RlbC1lcnJvcicpO1xuICAgIHRoaXMuZWxUZWxUb2wgPSBxKCd0ZWwtdG9sJyk7XG4gICAgdGhpcy5lbEVycm9yQmFyRmlsbCA9IHEoJ2Vycm9yLWJhci1maWxsJyk7XG4gICAgdGhpcy5lbENsZWFyZWRDYXJkID0gcSgnY2xlYXJlZC1jYXJkJyk7XG4gICAgdGhpcy5lbENsZWFyZWRJbnNpZ2h0ID0gcSgnY2xlYXJlZC1pbnNpZ2h0Jyk7XG4gICAgdGhpcy5lbENsZWFyZWRTdGF0cyA9IHEoJ2NsZWFyZWQtc3RhdHMnKTtcbiAgICB0aGlzLmVsQnRuTmV4dE1pc3Npb24gPSBxKCdidG4tbmV4dC1taXNzaW9uJyk7XG4gICAgdGhpcy5lbEdhbWVvdmVyT3ZlcmxheSA9IHEoJ2dhbWVvdmVyLW92ZXJsYXknKTtcbiAgICB0aGlzLmVsRmluYWxTY29yZSA9IHEoJ2ZpbmFsLXNjb3JlJyk7XG4gICAgdGhpcy5lbEZpbmFsU3VtbWFyeSA9IHEoJ2ZpbmFsLXN1bW1hcnknKTtcbiAgICB0aGlzLmVsSGVscE1vZGFsID0gcSgnaGVscC1tb2RhbCcpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBpbml0QXN5bmMoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRvY3VtZW50LmZvbnRzPy5yZWFkeSkge1xuICAgICAgYXdhaXQgZG9jdW1lbnQuZm9udHMucmVhZHkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH1cbiAgICB2b2lkIHRoaXMuc291bmQucHJlbG9hZCgpO1xuXG4gICAgY29uc3Qgc2F2ZWQgPSBhd2FpdCBsb2FkU3RhdGU8U2F2ZURhdGE+KCdldWxlcnNfY3VycmVudF9zYXZlJywgREVGQVVMVF9TQVZFKTtcbiAgICBpZiAoc2F2ZWQgJiYgdHlwZW9mIHNhdmVkID09PSAnb2JqZWN0Jykge1xuICAgICAgdGhpcy5oaWdoU2NvcmUgPSBOdW1iZXIuaXNGaW5pdGUoc2F2ZWQuaGlnaFNjb3JlKSA/IHNhdmVkLmhpZ2hTY29yZSA6IDA7XG4gICAgICBpZiAoQXJyYXkuaXNBcnJheShzYXZlZC5jbGVhcmVkTGV2ZWxzKSkge1xuICAgICAgICBmb3IgKGNvbnN0IGlkIG9mIHNhdmVkLmNsZWFyZWRMZXZlbHMpIHtcbiAgICAgICAgICBpZiAoTnVtYmVyLmlzRmluaXRlKGlkKSkgdGhpcy5jbGVhcmVkTGV2ZWxzLmFkZChpZCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLnVuc3Vic2NyaWJlQXV0b1NhdmUgPSByZWdpc3RlckF1dG9TYXZlKFxuICAgICAgKCkgPT4gKHtcbiAgICAgICAgZXVsZXJzX2N1cnJlbnRfc2F2ZTogdGhpcy5idWlsZFNhdmVTbmFwc2hvdCgpLFxuICAgICAgfSksXG4gICAgICB7IGludGVydmFsTXM6IDEyMDAwIH0sXG4gICAgKTtcblxuICAgIHRoaXMudXBkYXRlTXV0ZUJ1dHRvbigpO1xuICAgIHRoaXMubG9hZExldmVsKDApO1xuICAgIHRoaXMuaGFuZGxlUmVzaXplKCk7XG4gICAgdGhpcy5sYXN0VGltZXN0YW1wID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgdGhpcy5yYWZJZCA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aGlzLmxvb3ApO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZFNhdmVTbmFwc2hvdCgpOiBTYXZlRGF0YSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjaGVtYVZlcnNpb246IDEsXG4gICAgICBoaWdoU2NvcmU6IE1hdGgubWF4KHRoaXMuaGlnaFNjb3JlLCB0aGlzLnNjb3JlKSxcbiAgICAgIGNsZWFyZWRMZXZlbHM6IEFycmF5LmZyb20odGhpcy5jbGVhcmVkTGV2ZWxzKSxcbiAgICAgIGxhc3RMZXZlbEluZGV4OiB0aGlzLmxldmVsSW5kZXgsXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgcGVyc2lzdFByb2dyZXNzKCk6IHZvaWQge1xuICAgIHRoaXMuaGlnaFNjb3JlID0gTWF0aC5tYXgodGhpcy5oaWdoU2NvcmUsIHRoaXMuc2NvcmUpO1xuICAgIHZvaWQgc2F2ZVN0YXRlKCdldWxlcnNfY3VycmVudF9zYXZlJywgdGhpcy5idWlsZFNhdmVTbmFwc2hvdCgpKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZEV2ZW50cygpOiB2b2lkIHtcbiAgICBjb25zdCBvblJlc2l6ZSA9ICgpID0+IHRoaXMuaGFuZGxlUmVzaXplKCk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIG9uUmVzaXplKTtcblxuICAgIC8vIFdlYkdML2NhbnZhcyBzYWZldHkgbGlzdGVuZXIgKG5vLW9wIGZvciAyRCwga2VwdCBjbGVhbilcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignYmVmb3JldW5sb2FkJywgKCkgPT4ge1xuICAgICAgdGhpcy51bnN1YnNjcmliZUF1dG9TYXZlPy4oKTtcbiAgICAgIGNhbmNlbEFuaW1hdGlvbkZyYW1lKHRoaXMucmFmSWQpO1xuICAgIH0pO1xuXG4gICAgLy8gVGl0bGUgTGF1bmNoIGJ1dHRvblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbGF1bmNoJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICB9KTtcblxuICAgIC8vIFNlY3RvciBuYXZpZ2F0aW9uXG4gICAgdGhpcy5lbEJ0blByZXZTZWN0b3IuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXkoJ3VpX2NsaWNrJyk7XG4gICAgICBjb25zdCBwcmV2ID0gKHRoaXMubGV2ZWxJbmRleCAtIDEgKyBMRVZFTFMubGVuZ3RoKSAlIExFVkVMUy5sZW5ndGg7XG4gICAgICB0aGlzLmxvYWRMZXZlbChwcmV2KTtcbiAgICB9KTtcbiAgICB0aGlzLmVsQnRuTmV4dFNlY3Rvci5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQucGxheSgndWlfY2xpY2snKTtcbiAgICAgIGNvbnN0IG5leHQgPSAodGhpcy5sZXZlbEluZGV4ICsgMSkgJSBMRVZFTFMubGVuZ3RoO1xuICAgICAgdGhpcy5sb2FkTGV2ZWwobmV4dCk7XG4gICAgfSk7XG5cbiAgICAvLyBBdWRpbyBtdXRlXG4gICAgdGhpcy5lbEJ0bk11dGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMudXBkYXRlTXV0ZUJ1dHRvbigpO1xuICAgIH0pO1xuXG4gICAgLy8gSGVscCBtb2RhbFxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taGVscCcpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQucGxheSgndWlfY2xpY2snKTtcbiAgICAgIHRoaXMuZWxIZWxwTW9kYWwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1jbG9zZS1oZWxwJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5KCd1aV9jbGljaycpO1xuICAgICAgdGhpcy5lbEhlbHBNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9KTtcblxuICAgIC8vIFN0ZXAgc2l6ZSBoIGJ1dHRvbnNcbiAgICB0aGlzLmVsU3RlcEJ0bnMuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIGNvbnN0IHZhbCA9IHBhcnNlRmxvYXQoYnRuLmRhdGFzZXQuaCB8fCAnMC41Jyk7XG4gICAgICAgIHRoaXMuc2V0U3RlcFNpemUodmFsKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgLy8gTmF2aWdhdGlvbiBhY3Rpb24gYnV0dG9uc1xuICAgIHRoaXMuZWxCdG5TdGVwLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zdGVwRXVsZXIoKTtcbiAgICB9KTtcbiAgICB0aGlzLmVsQnRuQXV0b1J1bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMudG9nZ2xlQXV0b1J1bigpO1xuICAgIH0pO1xuICAgIHRoaXMuZWxCdG5SZWJvb3QuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLnNlbnNvclJlYm9vdCgpO1xuICAgIH0pO1xuICAgIHRoaXMuZWxCdG5DbGVhci5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQucGxheSgndWlfY2xpY2snKTtcbiAgICAgIHRoaXMuY2xlYXJCdW95KCk7XG4gICAgfSk7XG5cbiAgICAvLyBDbGVhcmVkIGNhcmQgYWN0aW9uc1xuICAgIHRoaXMuZWxCdG5OZXh0TWlzc2lvbi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQucGxheSgndWlfY2xpY2snKTtcbiAgICAgIHRoaXMuYWR2YW5jZVRvTmV4dExldmVsKCk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXBsYXktc2VjdG9yJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5KCd1aV9jbGljaycpO1xuICAgICAgdGhpcy5sb2FkTGV2ZWwodGhpcy5sZXZlbEluZGV4KTtcbiAgICB9KTtcblxuICAgIC8vIEdhbWVvdmVyIC8gTWlzc2lvbiBDb21wbGV0ZSByZXBsYXlcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBsYXktYWdhaW4nKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXkoJ3VpX2NsaWNrJyk7XG4gICAgICB0aGlzLnNjb3JlID0gMDtcbiAgICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgdGhpcy5lbEdhbWVvdmVyT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuZWxIdWRSb290LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5sb2FkTGV2ZWwoMCk7XG4gICAgICB0aGlzLmhhbmRsZVJlc2l6ZSgpO1xuICAgIH0pO1xuXG4gICAgLy8gQ2FudmFzIHBvaW50ZXIgaW50ZXJhY3Rpb24gKGNsaWNrL3RhcCB0byBkcm9wIHNlbnNvciBidW95KVxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHtcbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCBzeCA9IGUuY2xpZW50WCAtIHJlY3QubGVmdDtcbiAgICAgIGNvbnN0IHN5ID0gZS5jbGllbnRZIC0gcmVjdC50b3A7XG4gICAgICB0aGlzLnVwZGF0ZUhvdmVyKHN4LCBzeSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgY29uc3QgcmVjdCA9IHRoaXMuY2FudmFzLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgY29uc3Qgc3ggPSBlLmNsaWVudFggLSByZWN0LmxlZnQ7XG4gICAgICBjb25zdCBzeSA9IGUuY2xpZW50WSAtIHJlY3QudG9wO1xuICAgICAgdGhpcy5oYW5kbGVQbG90VGFwKHN4LCBzeSk7XG4gICAgfSk7XG5cbiAgICAvLyBLZXlib2FyZCBzaG9ydGN1dHNcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAoZS5yZXBlYXQgJiYgZS5jb2RlICE9PSAnU3BhY2UnICYmIGUuY29kZSAhPT0gJ0Fycm93UmlnaHQnKSByZXR1cm47XG5cbiAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgICAgICBpZiAoZS5jb2RlID09PSAnRW50ZXInIHx8IGUuY29kZSA9PT0gJ1NwYWNlJykge1xuICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICB0aGlzLnN0YXJ0R2FtZSgpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgaWYgKCF0aGlzLmVsSGVscE1vZGFsLmNsYXNzTGlzdC5jb250YWlucygnaGlkZGVuJykpIHtcbiAgICAgICAgaWYgKGUuY29kZSA9PT0gJ0VzY2FwZScgfHwgZS5jb2RlID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgdGhpcy5lbEhlbHBNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm47XG4gICAgICB9XG5cbiAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJykge1xuICAgICAgICBpZiAoZS5jb2RlID09PSAnRW50ZXInIHx8IGUuY29kZSA9PT0gJ1NwYWNlJykge1xuICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBsYXktYWdhaW4nKT8uY2xpY2soKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm47XG4gICAgICB9XG5cbiAgICAgIHN3aXRjaCAoZS5jb2RlKSB7XG4gICAgICAgIGNhc2UgJ1NwYWNlJzpcbiAgICAgICAgY2FzZSAnQXJyb3dSaWdodCc6XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIGlmICh0aGlzLnBoYXNlID09PSAnZGVwbG95Jykge1xuICAgICAgICAgICAgdGhpcy5kZXBsb3lCdW95QXQodGhpcy5sZXZlbC5hbmNob3JzWzBdKTtcbiAgICAgICAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICduYXZpZ2F0ZScpIHtcbiAgICAgICAgICAgIHRoaXMuc3RlcEV1bGVyKCk7XG4gICAgICAgICAgfSBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAnY2xlYXJlZCcpIHtcbiAgICAgICAgICAgIHRoaXMuYWR2YW5jZVRvTmV4dExldmVsKCk7XG4gICAgICAgICAgfVxuICAgICAgICAgIGJyZWFrO1xuICAgICAgICBjYXNlICdFbnRlcic6XG4gICAgICAgICAgaWYgKHRoaXMucGhhc2UgPT09ICdjbGVhcmVkJykge1xuICAgICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgICAgdGhpcy5hZHZhbmNlVG9OZXh0TGV2ZWwoKTtcbiAgICAgICAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdkZXBsb3knKSB7XG4gICAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgICB0aGlzLmRlcGxveUJ1b3lBdCh0aGlzLmxldmVsLmFuY2hvcnNbMF0pO1xuICAgICAgICAgIH1cbiAgICAgICAgICBicmVhaztcbiAgICAgICAgY2FzZSAnS2V5QSc6XG4gICAgICAgICAgdGhpcy50b2dnbGVBdXRvUnVuKCk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIGNhc2UgJ0tleVInOlxuICAgICAgICAgIHRoaXMuc2Vuc29yUmVib290KCk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIGNhc2UgJ0tleUMnOlxuICAgICAgICAgIHRoaXMuY2xlYXJCdW95KCk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIGNhc2UgJ0tleU0nOlxuICAgICAgICAgIHRoaXMuc291bmQudG9nZ2xlTXV0ZSgpO1xuICAgICAgICAgIHRoaXMudXBkYXRlTXV0ZUJ1dHRvbigpO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICBjYXNlICdEaWdpdDEnOlxuICAgICAgICAgIHRoaXMuc2V0U3RlcFNpemUoU1RFUF9TSVpFU1swXSk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIGNhc2UgJ0RpZ2l0Mic6XG4gICAgICAgICAgdGhpcy5zZXRTdGVwU2l6ZShTVEVQX1NJWkVTWzFdKTtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgY2FzZSAnRGlnaXQzJzpcbiAgICAgICAgICB0aGlzLnNldFN0ZXBTaXplKFNURVBfU0laRVNbMl0pO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICBjYXNlICdEaWdpdDQnOlxuICAgICAgICAgIHRoaXMuc2V0U3RlcFNpemUoU1RFUF9TSVpFU1szXSk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZVJlc2l6ZSgpOiB2b2lkIHtcbiAgICB0aGlzLnJlbmRlcmVyLnJlc2l6ZSh3aW5kb3cuaW5uZXJXaWR0aCwgd2luZG93LmlubmVySGVpZ2h0LCB0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJyk7XG4gICAgdGhpcy5zeW5jUGxvdE92ZXJsYXlzKCk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNQbG90T3ZlcmxheXMoKTogdm9pZCB7XG4gICAgY29uc3QgcCA9IHRoaXMucmVuZGVyZXIuZ2V0UGxvdFJlY3QoKTtcbiAgICAvLyBQb3NpdGlvbiB0dXRvcmlhbCAmIHdhcm5pbmcgYmFubmVycyBjbGVhbmx5IGluc2lkZSB0b3Agb2YgcGxvdFxuICAgIHRoaXMuZWxUdXRvcmlhbEJhbm5lci5zdHlsZS5sZWZ0ID0gYCR7cC54ICsgMTJ9cHhgO1xuICAgIHRoaXMuZWxUdXRvcmlhbEJhbm5lci5zdHlsZS53aWR0aCA9IGAke01hdGgubWF4KDIwMCwgcC53IC0gMjQpfXB4YDtcbiAgICB0aGlzLmVsVHV0b3JpYWxCYW5uZXIuc3R5bGUudG9wID0gYCR7cC55ICsgMzJ9cHhgO1xuXG4gICAgdGhpcy5lbFdhcm5pbmdCYW5uZXIuc3R5bGUubGVmdCA9IGAke3AueCArIDEyfXB4YDtcbiAgICB0aGlzLmVsV2FybmluZ0Jhbm5lci5zdHlsZS53aWR0aCA9IGAke01hdGgubWF4KDIwMCwgcC53IC0gMjQpfXB4YDtcbiAgICB0aGlzLmVsV2FybmluZ0Jhbm5lci5zdHlsZS5ib3R0b20gPSBgJHtNYXRoLm1heCgxMiwgd2luZG93LmlubmVySGVpZ2h0IC0gKHAueSArIHAuaCkgKyAxMil9cHhgO1xuXG4gICAgdGhpcy5lbENsZWFyZWRDYXJkLnN0eWxlLmxlZnQgPSBgJHtwLnggKyBwLncgKiAwLjV9cHhgO1xuICAgIHRoaXMuZWxDbGVhcmVkQ2FyZC5zdHlsZS5ib3R0b20gPSBgJHtNYXRoLm1heCgxNCwgd2luZG93LmlubmVySGVpZ2h0IC0gKHAueSArIHAuaCkgKyAxNCl9cHhgO1xuICAgIHRoaXMuZWxDbGVhcmVkQ2FyZC5zdHlsZS5tYXhXaWR0aCA9IGAke01hdGgubWF4KDI2MCwgcC53IC0gMjQpfXB4YDtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydEdhbWUoKTogdm9pZCB7XG4gICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHRoaXMuc291bmQucGxheSgndWlfY2xpY2snKTtcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLmVsVGl0bGVPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZWxHYW1lb3Zlck92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5lbEh1ZFJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5sb2FkTGV2ZWwodGhpcy5sZXZlbEluZGV4KTtcbiAgICB0aGlzLmhhbmRsZVJlc2l6ZSgpO1xuICB9XG5cbiAgcHVibGljIGxvYWRMZXZlbChpbmRleDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5sZXZlbEluZGV4ID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oTEVWRUxTLmxlbmd0aCAtIDEsIGluZGV4KSk7XG4gICAgY29uc3QgbHZsID0gdGhpcy5sZXZlbDtcbiAgICB0aGlzLnBoYXNlID0gbHZsLnJlcXVpcmVNYXRjaCA/ICdtYXRjaCcgOiAnZGVwbG95JztcbiAgICB0aGlzLmggPSBsdmwuZGVmYXVsdEg7XG4gICAgdGhpcy5hbmNob3JVc2VkID0gbnVsbDtcbiAgICB0aGlzLnBhdGggPSBbXTtcbiAgICB0aGlzLm1heERyaWZ0RXJyb3IgPSAwO1xuICAgIHRoaXMucmVib290c1RoaXNMZXZlbCA9IDA7XG4gICAgdGhpcy53cm9uZ01hdGNoZXNUaGlzTGV2ZWwgPSAwO1xuICAgIHRoaXMuYXV0b1J1bm5pbmcgPSBmYWxzZTtcbiAgICB0aGlzLmF1dG9TdGVwQWNjdW0gPSAwO1xuICAgIHRoaXMuc2NhblByb2dyZXNzID0gMDtcbiAgICB0aGlzLmJhZGdlU2NhbGUgPSAwO1xuICAgIHRoaXMuYmFkZ2VTdGFtcGVkID0gZmFsc2U7XG4gICAgdGhpcy5yZWJvb3RQdWxzZSA9IDA7XG4gICAgdGhpcy53YXJuaW5nRmxhc2ggPSAwO1xuXG4gICAgdGhpcy5yZW5kZXJFcXVhdGlvbkNob2ljZXMoKTtcbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgICB0aGlzLnN5bmNQbG90T3ZlcmxheXMoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyRXF1YXRpb25DaG9pY2VzKCk6IHZvaWQge1xuICAgIGNvbnN0IGx2bCA9IHRoaXMubGV2ZWw7XG4gICAgdGhpcy5lbEVxQ2hvaWNlcy5pbm5lckhUTUwgPSAnJztcbiAgICBpZiAoIWx2bC5yZXF1aXJlTWF0Y2gpIHJldHVybjtcblxuICAgIGZvciAoY29uc3QgY2hvaWNlIG9mIGx2bC5lcXVhdGlvbkNob2ljZXMpIHtcbiAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgYnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSAnZXEtY2hvaWNlLWJ0bic7XG4gICAgICBidG4uZGF0YXNldC5jaG9pY2VJZCA9IGNob2ljZS5pZDtcbiAgICAgIGJ0bi5pbm5lckhUTUwgPSBgPHNwYW4gY2xhc3M9XCJlcS1mb3JtdWxhXCI+JHtjaG9pY2UubGFiZWx9PC9zcGFuPjxzcGFuIGNsYXNzPVwiZXEtaGludFwiPiR7Y2hvaWNlLmhpbnR9PC9zcGFuPmA7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgICAgdGhpcy5oYW5kbGVFcXVhdGlvbkd1ZXNzKGNob2ljZS5pZCwgYnRuKTtcbiAgICAgIH0pO1xuICAgICAgdGhpcy5lbEVxQ2hvaWNlcy5hcHBlbmRDaGlsZChidG4pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlRXF1YXRpb25HdWVzcyhjaG9pY2VJZDogc3RyaW5nLCBidG46IEhUTUxCdXR0b25FbGVtZW50KTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdtYXRjaCcpIHJldHVybjtcbiAgICBpZiAoY2hvaWNlSWQgPT09IHRoaXMubGV2ZWwuY29ycmVjdENob2ljZUlkKSB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXkoJ2VxX2NvcnJlY3QnKTtcbiAgICAgIGJ0bi5jbGFzc0xpc3QuYWRkKCdjb3JyZWN0Jyk7XG4gICAgICB0aGlzLnBoYXNlID0gJ2RlcGxveSc7XG4gICAgICB0aGlzLnN5bmNIdWQoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5KCdlcV93cm9uZycpO1xuICAgICAgdGhpcy53cm9uZ01hdGNoZXNUaGlzTGV2ZWwrKztcbiAgICAgIGJ0bi5jbGFzc0xpc3QuYWRkKCd3cm9uZycpO1xuICAgICAgYnRuLmRpc2FibGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMud2FybmluZ0ZsYXNoID0gMC43O1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlSG92ZXIoc3g6IG51bWJlciwgc3k6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5yZW5kZXJlci5pc0luc2lkZVBsb3Qoc3gsIHN5KSkge1xuICAgICAgdGhpcy5ob3ZlcldvcmxkID0gbnVsbDtcbiAgICAgIHRoaXMuaG92ZXJBbmNob3IgPSBudWxsO1xuICAgICAgdGhpcy5jYW52YXMuc3R5bGUuY3Vyc29yID0gJ2RlZmF1bHQnO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCB3b3JsZCA9IHRoaXMucmVuZGVyZXIuc2NyZWVuVG9Xb3JsZCh0aGlzLmxldmVsLCBzeCwgc3kpO1xuICAgIHRoaXMuaG92ZXJXb3JsZCA9IHdvcmxkO1xuXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdkZXBsb3knIHx8IHRoaXMucGhhc2UgPT09ICduYXZpZ2F0ZScpIHtcbiAgICAgIGxldCBuZWFyZXN0OiBWZWMyIHwgbnVsbCA9IG51bGw7XG4gICAgICBsZXQgYmVzdFB4ID0gMzg7XG4gICAgICBmb3IgKGNvbnN0IGEgb2YgdGhpcy5sZXZlbC5hbmNob3JzKSB7XG4gICAgICAgIGNvbnN0IHNwID0gdGhpcy5yZW5kZXJlci53b3JsZFRvU2NyZWVuKHRoaXMubGV2ZWwsIGEueCwgYS55KTtcbiAgICAgICAgY29uc3QgZCA9IE1hdGguaHlwb3Qoc3AueCAtIHN4LCBzcC55IC0gc3kpO1xuICAgICAgICBpZiAoZCA8IGJlc3RQeCkge1xuICAgICAgICAgIGJlc3RQeCA9IGQ7XG4gICAgICAgICAgbmVhcmVzdCA9IGE7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHRoaXMuaG92ZXJBbmNob3IgPSBuZWFyZXN0O1xuICAgICAgdGhpcy5jYW52YXMuc3R5bGUuY3Vyc29yID0gbmVhcmVzdCB8fCB0aGlzLnBoYXNlID09PSAnZGVwbG95JyA/ICdjcm9zc2hhaXInIDogJ2RlZmF1bHQnO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmhvdmVyQW5jaG9yID0gbnVsbDtcbiAgICAgIHRoaXMuY2FudmFzLnN0eWxlLmN1cnNvciA9ICdkZWZhdWx0JztcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZVBsb3RUYXAoc3g6IG51bWJlciwgc3k6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5yZW5kZXJlci5pc0luc2lkZVBsb3Qoc3gsIHN5KSkgcmV0dXJuO1xuICAgIGlmICh0aGlzLnBoYXNlID09PSAnbWF0Y2gnIHx8IHRoaXMucGhhc2UgPT09ICdzY2FubmluZycgfHwgdGhpcy5waGFzZSA9PT0gJ2NsZWFyZWQnKSByZXR1cm47XG5cbiAgICBjb25zdCB3b3JsZCA9IHRoaXMucmVuZGVyZXIuc2NyZWVuVG9Xb3JsZCh0aGlzLmxldmVsLCBzeCwgc3kpO1xuICAgIC8vIENoZWNrIGlmIHBsYXllciB0YXBwZWQgY2xvc2UgdG8gYSB2YWxpZCBhbmNob3JcbiAgICBsZXQgY2hvc2VuOiBWZWMyIHwgbnVsbCA9IG51bGw7XG4gICAgbGV0IGJlc3RQeCA9IDQ2O1xuICAgIGZvciAoY29uc3QgYSBvZiB0aGlzLmxldmVsLmFuY2hvcnMpIHtcbiAgICAgIGNvbnN0IHNwID0gdGhpcy5yZW5kZXJlci53b3JsZFRvU2NyZWVuKHRoaXMubGV2ZWwsIGEueCwgYS55KTtcbiAgICAgIGNvbnN0IGQgPSBNYXRoLmh5cG90KHNwLnggLSBzeCwgc3AueSAtIHN5KTtcbiAgICAgIGlmIChkIDwgYmVzdFB4KSB7XG4gICAgICAgIGJlc3RQeCA9IGQ7XG4gICAgICAgIGNob3NlbiA9IGE7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKGNob3Nlbikge1xuICAgICAgdGhpcy5kZXBsb3lCdW95QXQoY2hvc2VuKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBJbiBkZXBsb3kgcGhhc2UsIGNsaWNraW5nIGFueXdoZXJlIG9uIHRoZSBncmlkIHNuYXBzIGNsZWFubHkgdG8gdGhlIG5lYXJlc3QgdmFsaWQgaW5pdGlhbCBjb25kaXRpb24gYW5jaG9yXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdkZXBsb3knKSB7XG4gICAgICBjb25zdCBuZWFyZXN0ID0gZmluZE5lYXJlc3RBbmNob3IodGhpcy5sZXZlbC5hbmNob3JzLCB3b3JsZC54LCB3b3JsZC55KTtcbiAgICAgIHRoaXMuZGVwbG95QnVveUF0KG5lYXJlc3QpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBkZXBsb3lCdW95QXQoYW5jaG9yOiBWZWMyKTogdm9pZCB7XG4gICAgY29uc3QgbHZsID0gdGhpcy5sZXZlbDtcbiAgICBjb25zdCB7IHNsb3BlLCBpblBsdW1lIH0gPSBldmFsdWF0ZUVmZmVjdGl2ZVNsb3BlKGx2bCwgYW5jaG9yLngsIGFuY2hvci55KTtcbiAgICB0aGlzLmFuY2hvclVzZWQgPSB7IHg6IGFuY2hvci54LCB5OiBhbmNob3IueSB9O1xuICAgIHRoaXMucGF0aCA9IFtcbiAgICAgIHtcbiAgICAgICAgeDogYW5jaG9yLngsXG4gICAgICAgIHk6IGFuY2hvci55LFxuICAgICAgICBleGFjdFk6IGFuY2hvci55LFxuICAgICAgICBzbG9wZSxcbiAgICAgICAgZHJpZnRFcnJvcjogMCxcbiAgICAgICAgaW5QbHVtZSxcbiAgICAgIH0sXG4gICAgXTtcbiAgICB0aGlzLm1heERyaWZ0RXJyb3IgPSAwO1xuICAgIHRoaXMuYXV0b1J1bm5pbmcgPSBmYWxzZTtcbiAgICB0aGlzLnBoYXNlID0gJ25hdmlnYXRlJztcbiAgICB0aGlzLnNvdW5kLnBsYXkoJ2J1b3lfZHJvcCcpO1xuICAgIG5hdmlnYXRvci52aWJyYXRlPy4oMTIpO1xuICAgIHRoaXMuc3luY0h1ZCgpO1xuICB9XG5cbiAgcHVibGljIHNldFN0ZXBTaXplKG5ld0g6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghU1RFUF9TSVpFUy5pbmNsdWRlcyhuZXdIIGFzICh0eXBlb2YgU1RFUF9TSVpFUylbbnVtYmVyXSkpIHJldHVybjtcbiAgICBpZiAoTWF0aC5hYnModGhpcy5oIC0gbmV3SCkgPCAxZS02KSByZXR1cm47XG4gICAgdGhpcy5oID0gbmV3SDtcbiAgICB0aGlzLnNvdW5kLnBsYXkoJ3N0ZXBfc2l6ZScpO1xuICAgIHRoaXMuc3luY0h1ZCgpO1xuICB9XG5cbiAgcHVibGljIHN0ZXBFdWxlcigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ25hdmlnYXRlJyB8fCAhdGhpcy5hbmNob3JVc2VkIHx8IHRoaXMucGF0aC5sZW5ndGggPT09IDApIHJldHVybjtcblxuICAgIGNvbnN0IGx2bCA9IHRoaXMubGV2ZWw7XG4gICAgY29uc3QgaGVhZCA9IHRoaXMucGF0aFt0aGlzLnBhdGgubGVuZ3RoIC0gMV07XG4gICAgaWYgKGhlYWQueCA+PSBsdmwudGFyZ2V0WCAtIDFlLTUpIHtcbiAgICAgIHRoaXMuZXZhbHVhdGVDb21wbGV0aW9uKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3Qgc3RlcEggPSBNYXRoLm1pbih0aGlzLmgsIE1hdGgubWF4KDAuMDIsIGx2bC50YXJnZXRYIC0gaGVhZC54KSk7XG4gICAgY29uc3QgeyBzbG9wZSwgaW5QbHVtZSB9ID0gZXZhbHVhdGVFZmZlY3RpdmVTbG9wZShsdmwsIGhlYWQueCwgaGVhZC55KTtcbiAgICBjb25zdCBuZXh0WCA9IGhlYWQueCArIHN0ZXBIO1xuICAgIGNvbnN0IG5leHRZID0gaGVhZC55ICsgc3RlcEggKiBzbG9wZTtcbiAgICBjb25zdCBleGFjdFkgPSBsdmwuZXhhY3RZKG5leHRYLCB0aGlzLmFuY2hvclVzZWQueCwgdGhpcy5hbmNob3JVc2VkLnkpO1xuICAgIGNvbnN0IGRyaWZ0RXJyb3IgPSBNYXRoLmFicyhuZXh0WSAtIGV4YWN0WSk7XG4gICAgY29uc3QgbmV4dEV2YWwgPSBldmFsdWF0ZUVmZmVjdGl2ZVNsb3BlKGx2bCwgbmV4dFgsIG5leHRZKTtcblxuICAgIGNvbnN0IG5leHRQdDogQnVveVBvaW50ID0ge1xuICAgICAgeDogbmV4dFgsXG4gICAgICB5OiBuZXh0WSxcbiAgICAgIGV4YWN0WSxcbiAgICAgIHNsb3BlOiBuZXh0RXZhbC5zbG9wZSxcbiAgICAgIGRyaWZ0RXJyb3IsXG4gICAgICBpblBsdW1lOiBpblBsdW1lIHx8IG5leHRFdmFsLmluUGx1bWUsXG4gICAgfTtcblxuICAgIHRoaXMucGF0aC5wdXNoKG5leHRQdCk7XG4gICAgaWYgKGRyaWZ0RXJyb3IgPiB0aGlzLm1heERyaWZ0RXJyb3IpIHRoaXMubWF4RHJpZnRFcnJvciA9IGRyaWZ0RXJyb3I7XG5cbiAgICAvLyBTb3VuZCAmIGhhcHRpYyBmZWVkYmFja1xuICAgIGlmIChuZXh0UHQuaW5QbHVtZSB8fCBkcmlmdEVycm9yID4gbHZsLmNyaXRpY2FsRXJyb3IpIHtcbiAgICAgIHRoaXMuc291bmQucGxheSgnZXJyb3Jfd2FybicpO1xuICAgICAgdGhpcy53YXJuaW5nRmxhc2ggPSAwLjg1O1xuICAgICAgbmF2aWdhdG9yLnZpYnJhdGU/LigyNSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IHBpdGNoID0gMC45MiArIE1hdGgubWluKDAuMzUsICgobmV4dFggLSBsdmwueE1pbikgLyAobHZsLnhNYXggLSBsdmwueE1pbikpICogMC4zNSk7XG4gICAgICB0aGlzLnNvdW5kLnBsYXkoJ2V1bGVyX3N0ZXAnLCB7IHJhdGU6IHBpdGNoIH0pO1xuICAgIH1cblxuICAgIC8vIENoZWNrIGlmIHdlIHdlbnQgd2F5IG91dCBvZiBib3VuZHMgb3IgcmVhY2hlZCB0YXJnZXRYXG4gICAgaWYgKG5leHRZIDwgbHZsLnlNaW4gLSAyLjUgfHwgbmV4dFkgPiBsdmwueU1heCArIDIuNSkge1xuICAgICAgdGhpcy5hdXRvUnVubmluZyA9IGZhbHNlO1xuICAgICAgdGhpcy53YXJuaW5nRmxhc2ggPSAxLjA7XG4gICAgICB0aGlzLnNvdW5kLnBsYXkoJ2Vycm9yX3dhcm4nKTtcbiAgICB9IGVsc2UgaWYgKG5leHRYID49IGx2bC50YXJnZXRYIC0gMWUtNCkge1xuICAgICAgdGhpcy5hdXRvUnVubmluZyA9IGZhbHNlO1xuICAgICAgdGhpcy5ldmFsdWF0ZUNvbXBsZXRpb24oKTtcbiAgICB9XG5cbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgZXZhbHVhdGVDb21wbGV0aW9uKCk6IHZvaWQge1xuICAgIGNvbnN0IGx2bCA9IHRoaXMubGV2ZWw7XG4gICAgY29uc3QgaGVhZCA9IHRoaXMucGF0aFt0aGlzLnBhdGgubGVuZ3RoIC0gMV07XG4gICAgaWYgKCFoZWFkKSByZXR1cm47XG5cbiAgICBpZiAoaGVhZC5kcmlmdEVycm9yIDw9IGx2bC50b2xlcmFuY2UpIHtcbiAgICAgIC8vIFRyaWdnZXIgZGF0YS1zd2VlcCBsYXNlciAmIGdyZWVuIHN1Y2Nlc3MgYmFkZ2UhXG4gICAgICB0aGlzLnBoYXNlID0gJ3NjYW5uaW5nJztcbiAgICAgIHRoaXMuYXV0b1J1bm5pbmcgPSBmYWxzZTtcbiAgICAgIHRoaXMuc2NhblByb2dyZXNzID0gMDtcbiAgICAgIHRoaXMuYmFkZ2VTY2FsZSA9IDA7XG4gICAgICB0aGlzLmJhZGdlU3RhbXBlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5KCdsYXNlcl9zd2VlcCcpO1xuXG4gICAgICAvLyBBd2FyZCBzY29yZVxuICAgICAgY29uc3QgYWNjdXJhY3lCb251cyA9IE1hdGgucm91bmQoTWF0aC5tYXgoMCwgMSAtIGhlYWQuZHJpZnRFcnJvciAvIGx2bC50b2xlcmFuY2UpICogMzUwKTtcbiAgICAgIGNvbnN0IG1hdGNoQm9udXMgPSB0aGlzLndyb25nTWF0Y2hlc1RoaXNMZXZlbCA9PT0gMCA/IDE1MCA6IDUwO1xuICAgICAgY29uc3QgcmVib290UGVuYWx0eSA9IE1hdGgubWluKDE1MCwgdGhpcy5yZWJvb3RzVGhpc0xldmVsICogNDApO1xuICAgICAgY29uc3Qgc2VjdG9yU2NvcmUgPSBNYXRoLm1heCgxNTAsIDI1MCArIGFjY3VyYWN5Qm9udXMgKyBtYXRjaEJvbnVzIC0gcmVib290UGVuYWx0eSk7XG4gICAgICB0aGlzLnNjb3JlICs9IHNlY3RvclNjb3JlO1xuICAgICAgdGhpcy5jbGVhcmVkTGV2ZWxzLmFkZChsdmwuaWQpO1xuICAgICAgdGhpcy5wZXJzaXN0UHJvZ3Jlc3MoKTtcblxuICAgICAgdGhpcy5lbENsZWFyZWRJbnNpZ2h0LnRleHRDb250ZW50ID0gbHZsLmluc2lnaHQ7XG4gICAgICB0aGlzLmVsQ2xlYXJlZFN0YXRzLnRleHRDb250ZW50ID0gYCske3NlY3RvclNjb3JlfSBQVFMgIFx1MjAyMiAgU1RFUCBoID0gJHt0aGlzLmh9ICBcdTIwMjIgIERSSUZUIFx1MDM5NCA9ICR7aGVhZC5kcmlmdEVycm9yLnRvRml4ZWQoMyl9YDtcbiAgICAgIHRoaXMuZWxCdG5OZXh0TWlzc2lvbi50ZXh0Q29udGVudCA9XG4gICAgICAgIHRoaXMubGV2ZWxJbmRleCA8IExFVkVMUy5sZW5ndGggLSAxID8gJ05FWFQgU0VDVE9SIFx1MjE5MicgOiAnRklOSVNIIFNVUlZFWSBcdTIxOTInO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBEcmlmdCB0b28gaGlnaCEgUHJvbXB0IHNlbnNvciByZWJvb3QgJiBzbWFsbGVyIGhcbiAgICAgIHRoaXMud2FybmluZ0ZsYXNoID0gMS4wO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5KCdlcnJvcl93YXJuJyk7XG4gICAgfVxuICAgIHRoaXMuc3luY0h1ZCgpO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZUF1dG9SdW4oKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdkZXBsb3knKSB7XG4gICAgICB0aGlzLmRlcGxveUJ1b3lBdCh0aGlzLmxldmVsLmFuY2hvcnNbMF0pO1xuICAgIH1cbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ25hdmlnYXRlJykgcmV0dXJuO1xuICAgIHRoaXMuYXV0b1J1bm5pbmcgPSAhdGhpcy5hdXRvUnVubmluZztcbiAgICB0aGlzLmF1dG9TdGVwQWNjdW0gPSAwO1xuICAgIHRoaXMuc291bmQucGxheSgndWlfY2xpY2snKTtcbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgfVxuXG4gIHB1YmxpYyBzZW5zb3JSZWJvb3QoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICduYXZpZ2F0ZScgJiYgdGhpcy5waGFzZSAhPT0gJ2RlcGxveScpIHJldHVybjtcbiAgICBjb25zdCBoZWFkID0gdGhpcy5wYXRoW3RoaXMucGF0aC5sZW5ndGggLSAxXTtcbiAgICBjb25zdCByZWZQb3MgPSBoZWFkID8geyB4OiBoZWFkLngsIHk6IGhlYWQueSB9IDogdGhpcy5sZXZlbC5hbmNob3JzWzBdO1xuICAgIGNvbnN0IG5lYXJlc3QgPSBmaW5kTmVhcmVzdEFuY2hvcih0aGlzLmxldmVsLmFuY2hvcnMsIHJlZlBvcy54LCByZWZQb3MueSk7XG5cbiAgICB0aGlzLnJlYm9vdHNUaGlzTGV2ZWwrKztcbiAgICB0aGlzLmF1dG9SdW5uaW5nID0gZmFsc2U7XG4gICAgdGhpcy5yZWJvb3RPcmlnaW4gPSB7IHg6IG5lYXJlc3QueCwgeTogbmVhcmVzdC55IH07XG4gICAgdGhpcy5yZWJvb3RQdWxzZSA9IDEuMDtcbiAgICB0aGlzLndhcm5pbmdGbGFzaCA9IDA7XG5cbiAgICAvLyBBdXRvbWF0aWNhbGx5IHN0ZXAgZG93biBoIGlmIGl0IHdhcyBjb2Fyc2UgKGhlbHBzIHBsYXllcnMgbGVhcm4gaW1tZWRpYXRlbHkpXG4gICAgY29uc3QgaWR4ID0gU1RFUF9TSVpFUy5pbmRleE9mKHRoaXMuaCBhcyAodHlwZW9mIFNURVBfU0laRVMpW251bWJlcl0pO1xuICAgIGlmIChpZHggPj0gMCAmJiBpZHggPCBTVEVQX1NJWkVTLmxlbmd0aCAtIDEpIHtcbiAgICAgIHRoaXMuaCA9IFNURVBfU0laRVNbaWR4ICsgMV07XG4gICAgfVxuXG4gICAgdGhpcy5kZXBsb3lCdW95QXQobmVhcmVzdCk7XG4gICAgdGhpcy5zb3VuZC5wbGF5KCdyZWJvb3QnKTtcbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgfVxuXG4gIHB1YmxpYyBjbGVhckJ1b3koKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdtYXRjaCcgfHwgdGhpcy5waGFzZSA9PT0gJ3NjYW5uaW5nJykgcmV0dXJuO1xuICAgIHRoaXMuYW5jaG9yVXNlZCA9IG51bGw7XG4gICAgdGhpcy5wYXRoID0gW107XG4gICAgdGhpcy5hdXRvUnVubmluZyA9IGZhbHNlO1xuICAgIHRoaXMucGhhc2UgPSAnZGVwbG95JztcbiAgICB0aGlzLndhcm5pbmdGbGFzaCA9IDA7XG4gICAgdGhpcy5zeW5jSHVkKCk7XG4gIH1cblxuICBwcml2YXRlIGFkdmFuY2VUb05leHRMZXZlbCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5sZXZlbEluZGV4IDwgTEVWRUxTLmxlbmd0aCAtIDEpIHtcbiAgICAgIHRoaXMubG9hZExldmVsKHRoaXMubGV2ZWxJbmRleCArIDEpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgICB0aGlzLmVsSHVkUm9vdC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuZWxDbGVhcmVkQ2FyZC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuZWxHYW1lb3Zlck92ZXJsYXkuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICB0aGlzLmVsRmluYWxTY29yZS50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLnNjb3JlKTtcbiAgICAgIHRoaXMuZWxGaW5hbFN1bW1hcnkudGV4dENvbnRlbnQgPSBgQWxsICR7TEVWRUxTLmxlbmd0aH0gb2NlYW5pYyBkaWZmZXJlbnRpYWwtZXF1YXRpb24gc2VjdG9ycyB2ZXJpZmllZC4gSGlnaCBTY29yZTogJHtNYXRoLm1heCh0aGlzLmhpZ2hTY29yZSwgdGhpcy5zY29yZSl9YDtcbiAgICAgIHRoaXMucGVyc2lzdFByb2dyZXNzKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVNdXRlQnV0dG9uKCk6IHZvaWQge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5zb3VuZC5pc011dGVkKCk7XG4gICAgdGhpcy5lbEJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdBVURJTzogT0ZGJyA6ICdBVURJTzogT04nO1xuICAgIHRoaXMuZWxCdG5NdXRlLmNsYXNzTGlzdC50b2dnbGUoJ211dGVkJywgbXV0ZWQpO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jSHVkKCk6IHZvaWQge1xuICAgIGNvbnN0IGx2bCA9IHRoaXMubGV2ZWw7XG4gICAgY29uc3QgaGVhZCA9IHRoaXMucGF0aFt0aGlzLnBhdGgubGVuZ3RoIC0gMV0gfHwgbnVsbDtcbiAgICBjb25zdCBpc0NvYXJzZSA9IHdpbmRvdy5tYXRjaE1lZGlhPy4oJyhwb2ludGVyOiBjb2Fyc2UpJykubWF0Y2hlcztcblxuICAgIHRoaXMuZWxTZWN0b3JDb2RlLnRleHRDb250ZW50ID0gYCR7bHZsLmNvZGV9IC8gMCR7TEVWRUxTLmxlbmd0aH1gO1xuICAgIHRoaXMuZWxTZWN0b3JUaXRsZS50ZXh0Q29udGVudCA9IGx2bC50aXRsZTtcbiAgICB0aGlzLmVsU2VjdG9yRXFCYWRnZS50ZXh0Q29udGVudCA9XG4gICAgICB0aGlzLnBoYXNlID09PSAnbWF0Y2gnID8gJ2R5L2R4ID0gPz8/IChNQVRDSCBCRUxPVyknIDogbHZsLmVxdWF0aW9uRGlzcGxheTtcbiAgICB0aGlzLmVsU2VjdG9yRXFCYWRnZS5jbGFzc0xpc3QudG9nZ2xlKCdsb2NrZWQnLCB0aGlzLnBoYXNlICE9PSAnbWF0Y2gnKTtcbiAgICB0aGlzLmVsSHVkU2NvcmUudGV4dENvbnRlbnQgPSBgU0NPUkUgJHt0aGlzLnNjb3JlfWA7XG5cbiAgICAvLyBQYW5lbHMgdmlzaWJpbGl0eVxuICAgIHRoaXMuZWxQYW5lbE1hdGNoLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHRoaXMucGhhc2UgIT09ICdtYXRjaCcpO1xuICAgIHRoaXMuZWxQYW5lbE5hdi5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCB0aGlzLnBoYXNlID09PSAnbWF0Y2gnKTtcblxuICAgIC8vIFN0ZXAgc2l6ZSBidXR0b25zXG4gICAgdGhpcy5lbFN0ZXBCdG5zLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgY29uc3QgdmFsID0gcGFyc2VGbG9hdChidG4uZGF0YXNldC5oIHx8ICcwJyk7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgTWF0aC5hYnModmFsIC0gdGhpcy5oKSA8IDFlLTUpO1xuICAgIH0pO1xuXG4gICAgLy8gQWN0aW9uIGJ1dHRvbiBzdGF0ZXNcbiAgICBjb25zdCBjYW5TdGVwID0gdGhpcy5waGFzZSA9PT0gJ25hdmlnYXRlJyAmJiBoZWFkICE9PSBudWxsICYmIGhlYWQueCA8IGx2bC50YXJnZXRYIC0gMWUtNDtcbiAgICB0aGlzLmVsQnRuU3RlcC5kaXNhYmxlZCA9ICFjYW5TdGVwO1xuICAgIHRoaXMuZWxCdG5BdXRvUnVuLmRpc2FibGVkID0gdGhpcy5waGFzZSAhPT0gJ25hdmlnYXRlJyAmJiB0aGlzLnBoYXNlICE9PSAnZGVwbG95JztcbiAgICB0aGlzLmVsQnRuQXV0b1J1bi50ZXh0Q29udGVudCA9IHRoaXMuYXV0b1J1bm5pbmcgPyAnUEFVU0UgW0FdJyA6ICdBVVRPLVJVTiBbQV0nO1xuICAgIHRoaXMuZWxCdG5BdXRvUnVuLmNsYXNzTGlzdC50b2dnbGUoJ3J1bm5pbmcnLCB0aGlzLmF1dG9SdW5uaW5nKTtcblxuICAgIGNvbnN0IG5lZWRzUmVib290ID1cbiAgICAgIGhlYWQgIT09IG51bGwgJiZcbiAgICAgIChoZWFkLmluUGx1bWUgfHxcbiAgICAgICAgaGVhZC5kcmlmdEVycm9yID4gbHZsLnRvbGVyYW5jZSB8fFxuICAgICAgICAoaGVhZC54ID49IGx2bC50YXJnZXRYIC0gMWUtNCAmJiBoZWFkLmRyaWZ0RXJyb3IgPiBsdmwudG9sZXJhbmNlKSk7XG4gICAgdGhpcy5lbEJ0blJlYm9vdC5kaXNhYmxlZCA9IHRoaXMucGhhc2UgIT09ICduYXZpZ2F0ZSc7XG4gICAgdGhpcy5lbEJ0blJlYm9vdC5jbGFzc0xpc3QudG9nZ2xlKCd1cmdlbnQnLCBuZWVkc1JlYm9vdCk7XG4gICAgdGhpcy5lbEJ0bkNsZWFyLmRpc2FibGVkID0gdGhpcy5waGFzZSAhPT0gJ25hdmlnYXRlJyAmJiB0aGlzLnBoYXNlICE9PSAnY2xlYXJlZCc7XG5cbiAgICAvLyBUZWxlbWV0cnkgcmVhZG91dHNcbiAgICBpZiAoaGVhZCkge1xuICAgICAgdGhpcy5lbFRlbFBvcy50ZXh0Q29udGVudCA9IGAoJHtoZWFkLngudG9GaXhlZCgyKX0sICR7aGVhZC55LnRvRml4ZWQoMil9KWA7XG4gICAgICB0aGlzLmVsVGVsU2xvcGUudGV4dENvbnRlbnQgPSBoZWFkLnNsb3BlLnRvRml4ZWQoMik7XG4gICAgICB0aGlzLmVsVGVsRXJyb3IudGV4dENvbnRlbnQgPSBoZWFkLmRyaWZ0RXJyb3IudG9GaXhlZCgzKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5lbFRlbFBvcy50ZXh0Q29udGVudCA9ICcoIFx1MjAxNCAsIFx1MjAxNCApJztcbiAgICAgIHRoaXMuZWxUZWxTbG9wZS50ZXh0Q29udGVudCA9ICdcdTIwMTQnO1xuICAgICAgdGhpcy5lbFRlbEVycm9yLnRleHRDb250ZW50ID0gJzAuMDAwJztcbiAgICB9XG4gICAgdGhpcy5lbFRlbEgudGV4dENvbnRlbnQgPSB0aGlzLmgudG9GaXhlZCgyKTtcbiAgICB0aGlzLmVsVGVsVG9sLnRleHRDb250ZW50ID0gYFx1MjI2NCAke2x2bC50b2xlcmFuY2UudG9GaXhlZCgyKX1gO1xuXG4gICAgY29uc3QgZXJyUmF0aW8gPSBoZWFkID8gTWF0aC5taW4oMSwgaGVhZC5kcmlmdEVycm9yIC8gKGx2bC50b2xlcmFuY2UgKiAxLjM1KSkgOiAwO1xuICAgIHRoaXMuZWxFcnJvckJhckZpbGwuc3R5bGUud2lkdGggPSBgJHtNYXRoLnJvdW5kKGVyclJhdGlvICogMTAwKX0lYDtcbiAgICB0aGlzLmVsRXJyb3JCYXJGaWxsLmNsYXNzTmFtZSA9ICdlcnJvci1iYXItZmlsbCc7XG4gICAgaWYgKGhlYWQgJiYgKGhlYWQuaW5QbHVtZSB8fCBoZWFkLmRyaWZ0RXJyb3IgPiBsdmwudG9sZXJhbmNlKSkge1xuICAgICAgdGhpcy5lbEVycm9yQmFyRmlsbC5jbGFzc0xpc3QuYWRkKCdkYW5nZXInKTtcbiAgICB9IGVsc2UgaWYgKGhlYWQgJiYgaGVhZC5kcmlmdEVycm9yID4gbHZsLnRvbGVyYW5jZSAqIDAuNjUpIHtcbiAgICAgIHRoaXMuZWxFcnJvckJhckZpbGwuY2xhc3NMaXN0LmFkZCgnd2FybicpO1xuICAgIH1cblxuICAgIC8vIENvbnRleHR1YWwgdHV0b3JpYWwgLyBvYmplY3RpdmUgYmFubmVyXG4gICAgbGV0IHR1dG9yaWFsTXNnID0gJyc7XG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdtYXRjaCcpIHtcbiAgICAgIHR1dG9yaWFsTXNnID0gJ1NURVAgMTogSW5zcGVjdCB0aGUgc2xvcGUtZmllbGQgYXJyb3dzIGFuZCBzZWxlY3QgdGhlIG1hdGNoaW5nIGRpZmZlcmVudGlhbCBlcXVhdGlvbi4nO1xuICAgIH0gZWxzZSBpZiAodGhpcy5waGFzZSA9PT0gJ2RlcGxveScpIHtcbiAgICAgIHR1dG9yaWFsTXNnID0gaXNDb2Fyc2VcbiAgICAgICAgPyAnU1RFUCAyOiBUYXAgYSBnbG93aW5nICh4XHUyMDgwLCB5XHUyMDgwKSBhbmNob3Igb24gdGhlIG1hcCB0byBkcm9wIHlvdXIgc2Vuc29yIGJ1b3kuJ1xuICAgICAgICA6ICdTVEVQIDI6IENsaWNrIGEgZ2xvd2luZyAoeFx1MjA4MCwgeVx1MjA4MCkgYW5jaG9yIG9uIHRoZSBtYXAgKG9yIHByZXNzIFNwYWNlKSB0byBkcm9wIHlvdXIgc2Vuc29yIGJ1b3kuJztcbiAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICduYXZpZ2F0ZScgJiYgdGhpcy5sZXZlbEluZGV4ID09PSAwKSB7XG4gICAgICB0dXRvcmlhbE1zZyA9IGlzQ29hcnNlXG4gICAgICAgID8gJ1NURVAgMzogVGFwIFNURVAgb3IgQVVUTy1SVU4gdG8gdHJhY2UgRXVsZXJcdTIwMTlzIE1ldGhvZC4gU2hyaW5rIGggdG8gcmVkdWNlIGRyaWZ0IGVycm9yISdcbiAgICAgICAgOiAnU1RFUCAzOiBQcmVzcyBTVEVQIFtTcGFjZV0gb3IgQVVUTy1SVU4gW0FdLiBTaHJpbmsgc3RlcCBzaXplIGggWzFcdTIwMTM0XSB0byBjdXQgZHJpZnQgZXJyb3IhJztcbiAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICduYXZpZ2F0ZScgJiYgbHZsLmNhcnJ5aW5nQ2FwYWNpdHkpIHtcbiAgICAgIHR1dG9yaWFsTXNnID0gYFRyYWNlIHRoZSBsb2dpc3RpYyBjdXJ2ZSB0byB4ID0gJHtsdmwudGFyZ2V0WC50b0ZpeGVkKDEpfSBhcyBwb3B1bGF0aW9uIGxldmVscyBvZmYgYXQgSyA9ICR7bHZsLmNhcnJ5aW5nQ2FwYWNpdHkudG9GaXhlZCgxKX0uYDtcbiAgICB9XG5cbiAgICBpZiAodHV0b3JpYWxNc2cgJiYgdGhpcy5waGFzZSAhPT0gJ2NsZWFyZWQnICYmIHRoaXMucGhhc2UgIT09ICdzY2FubmluZycpIHtcbiAgICAgIHRoaXMuZWxUdXRvcmlhbEJhbm5lci50ZXh0Q29udGVudCA9IHR1dG9yaWFsTXNnO1xuICAgICAgdGhpcy5lbFR1dG9yaWFsQmFubmVyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmVsVHV0b3JpYWxCYW5uZXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfVxuXG4gICAgLy8gV2FybmluZyBiYW5uZXJcbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ25hdmlnYXRlJyAmJiBuZWVkc1JlYm9vdCAmJiBoZWFkKSB7XG4gICAgICBpZiAoaGVhZC5pblBsdW1lKSB7XG4gICAgICAgIHRoaXMuZWxXYXJuaW5nQmFubmVyLnRleHRDb250ZW50ID1cbiAgICAgICAgICAnXHUyNkEwIFRPWElDIFBMVU1FIERJU1RPUlRJT04gXHUyMDE0IFByZXNzIFNFTlNPUiBSRUJPT1QgW1JdIHRvIHNuYXAgYmFjayAmIHNocmluayBoISc7XG4gICAgICB9IGVsc2UgaWYgKGhlYWQueCA+PSBsdmwudGFyZ2V0WCAtIDFlLTQpIHtcbiAgICAgICAgdGhpcy5lbFdhcm5pbmdCYW5uZXIudGV4dENvbnRlbnQgPVxuICAgICAgICAgIGBcdTI2QTAgRFJJRlQgXHUwMzk0ID0gJHtoZWFkLmRyaWZ0RXJyb3IudG9GaXhlZCgyKX0gRVhDRUVEUyBUT0xFUkFOQ0UgKCR7bHZsLnRvbGVyYW5jZS50b0ZpeGVkKDIpfSkgXHUyMDE0IFByZXNzIFNFTlNPUiBSRUJPT1QgW1JdICYgdXNlIHNtYWxsZXIgaCFgO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5lbFdhcm5pbmdCYW5uZXIudGV4dENvbnRlbnQgPVxuICAgICAgICAgICdcdTI2QTAgSElHSCBFVUxFUiBEUklGVCBcdTIwMTQgU2hyaW5rIGggb3IgcHJlc3MgU0VOU09SIFJFQk9PVCBbUl0gdG8gcmVjYWxpYnJhdGUuJztcbiAgICAgIH1cbiAgICAgIHRoaXMuZWxXYXJuaW5nQmFubmVyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmVsV2FybmluZ0Jhbm5lci5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9XG5cbiAgICAvLyBDbGVhcmVkIGNhcmRcbiAgICB0aGlzLmVsQ2xlYXJlZENhcmQuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgdGhpcy5waGFzZSAhPT0gJ2NsZWFyZWQnKTtcbiAgfVxuXG4gIHByaXZhdGUgcG9sbEdhbWVwYWQoKTogdm9pZCB7XG4gICAgY29uc3QgcGFkcyA9IG5hdmlnYXRvci5nZXRHYW1lcGFkcz8uKCk7XG4gICAgaWYgKCFwYWRzKSByZXR1cm47XG4gICAgY29uc3QgcGFkID0gcGFkc1swXTtcbiAgICBpZiAoIXBhZCkgcmV0dXJuO1xuXG4gICAgY29uc3QgcHJlc3NlZCA9IChpZHg6IG51bWJlcik6IGJvb2xlYW4gPT4gQm9vbGVhbihwYWQuYnV0dG9uc1tpZHhdPy5wcmVzc2VkKTtcbiAgICBjb25zdCBqdXN0UHJlc3NlZCA9IChpZHg6IG51bWJlcik6IGJvb2xlYW4gPT4gcHJlc3NlZChpZHgpICYmICF0aGlzLnByZXZHYW1lcGFkQnV0dG9uc1tpZHhdO1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnICYmIChqdXN0UHJlc3NlZCgwKSB8fCBqdXN0UHJlc3NlZCg5KSkpIHtcbiAgICAgIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgfSBlbHNlIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICBpZiAoanVzdFByZXNzZWQoMCkpIHtcbiAgICAgICAgaWYgKHRoaXMucGhhc2UgPT09ICdkZXBsb3knKSB0aGlzLmRlcGxveUJ1b3lBdCh0aGlzLmxldmVsLmFuY2hvcnNbMF0pO1xuICAgICAgICBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAnbmF2aWdhdGUnKSB0aGlzLnN0ZXBFdWxlcigpO1xuICAgICAgICBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAnY2xlYXJlZCcpIHRoaXMuYWR2YW5jZVRvTmV4dExldmVsKCk7XG4gICAgICB9XG4gICAgICBpZiAoanVzdFByZXNzZWQoMikpIHRoaXMudG9nZ2xlQXV0b1J1bigpO1xuICAgICAgaWYgKGp1c3RQcmVzc2VkKDMpKSB0aGlzLnNlbnNvclJlYm9vdCgpO1xuICAgICAgaWYgKGp1c3RQcmVzc2VkKDQpKSB7XG4gICAgICAgIGNvbnN0IGlkeCA9IFNURVBfU0laRVMuaW5kZXhPZih0aGlzLmggYXMgKHR5cGVvZiBTVEVQX1NJWkVTKVtudW1iZXJdKTtcbiAgICAgICAgaWYgKGlkeCA+IDApIHRoaXMuc2V0U3RlcFNpemUoU1RFUF9TSVpFU1tpZHggLSAxXSk7XG4gICAgICB9XG4gICAgICBpZiAoanVzdFByZXNzZWQoNSkpIHtcbiAgICAgICAgY29uc3QgaWR4ID0gU1RFUF9TSVpFUy5pbmRleE9mKHRoaXMuaCBhcyAodHlwZW9mIFNURVBfU0laRVMpW251bWJlcl0pO1xuICAgICAgICBpZiAoaWR4ID49IDAgJiYgaWR4IDwgU1RFUF9TSVpFUy5sZW5ndGggLSAxKSB0aGlzLnNldFN0ZXBTaXplKFNURVBfU0laRVNbaWR4ICsgMV0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMucHJldkdhbWVwYWRCdXR0b25zID0gcGFkLmJ1dHRvbnMubWFwKChiKSA9PiBCb29sZWFuKGIucHJlc3NlZCkpO1xuICB9XG5cbiAgcHVibGljIHN0ZXBTaW11bGF0aW9uKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnRpbWUgKz0gZHQ7XG5cbiAgICBpZiAodGhpcy5yZWJvb3RQdWxzZSA+IDApIHtcbiAgICAgIHRoaXMucmVib290UHVsc2UgPSBNYXRoLm1heCgwLCB0aGlzLnJlYm9vdFB1bHNlIC0gZHQgKiAyLjIpO1xuICAgIH1cbiAgICBpZiAodGhpcy53YXJuaW5nRmxhc2ggPiAwKSB7XG4gICAgICB0aGlzLndhcm5pbmdGbGFzaCA9IE1hdGgubWF4KDAsIHRoaXMud2FybmluZ0ZsYXNoIC0gZHQgKiAxLjgpO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIHRoaXMucGhhc2UgPT09ICduYXZpZ2F0ZScgJiYgdGhpcy5hdXRvUnVubmluZykge1xuICAgICAgLy8gU2NhbGUgY2FkZW5jZSBzbyBzbWFsbGVyIGggcnVucyBicmlza2x5IHdoaWxlIHJlbWFpbmluZyBsZWdpYmxlXG4gICAgICBjb25zdCBpbnRlcnZhbCA9IHRoaXMuaCA8PSAwLjEyID8gMC4wNjUgOiB0aGlzLmggPD0gMC4zID8gMC4xMyA6IDAuMjQ7XG4gICAgICB0aGlzLmF1dG9TdGVwQWNjdW0gKz0gZHQ7XG4gICAgICB3aGlsZSAodGhpcy5hdXRvU3RlcEFjY3VtID49IGludGVydmFsICYmIHRoaXMuYXV0b1J1bm5pbmcgJiYgdGhpcy5waGFzZSA9PT0gJ25hdmlnYXRlJykge1xuICAgICAgICB0aGlzLmF1dG9TdGVwQWNjdW0gLT0gaW50ZXJ2YWw7XG4gICAgICAgIHRoaXMuc3RlcEV1bGVyKCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycgJiYgdGhpcy5waGFzZSA9PT0gJ3NjYW5uaW5nJykge1xuICAgICAgdGhpcy5zY2FuUHJvZ3Jlc3MgKz0gZHQgKiAxLjE1O1xuICAgICAgaWYgKHRoaXMuc2NhblByb2dyZXNzID49IDAuNTgpIHtcbiAgICAgICAgY29uc3QgdCA9IE1hdGgubWluKDEsICh0aGlzLnNjYW5Qcm9ncmVzcyAtIDAuNTgpIC8gMC4yMik7XG4gICAgICAgIC8vIE92ZXJzaG9vdCBzcHJpbmcgcG9wIGZvciBiYWRnZSBzdGFtcFxuICAgICAgICB0aGlzLmJhZGdlU2NhbGUgPSB0IDwgMC43ID8gKHQgLyAwLjcpICogMS4xMiA6IDEuMTIgLSAoKHQgLSAwLjcpIC8gMC4zKSAqIDAuMTI7XG4gICAgICAgIGlmICghdGhpcy5iYWRnZVN0YW1wZWQpIHtcbiAgICAgICAgICB0aGlzLmJhZGdlU3RhbXBlZCA9IHRydWU7XG4gICAgICAgICAgbmF2aWdhdG9yLnZpYnJhdGU/LihbMTgsIDQwLCAyNV0pO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5zY2FuUHJvZ3Jlc3MgPj0gMS4wKSB7XG4gICAgICAgIHRoaXMuc2NhblByb2dyZXNzID0gMS4wO1xuICAgICAgICB0aGlzLmJhZGdlU2NhbGUgPSAxLjA7XG4gICAgICAgIHRoaXMucGhhc2UgPSAnY2xlYXJlZCc7XG4gICAgICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyRnJhbWUoKTogdm9pZCB7XG4gICAgY29uc3QgaGVhZCA9IHRoaXMucGF0aFt0aGlzLnBhdGgubGVuZ3RoIC0gMV07XG4gICAgdGhpcy5yZW5kZXJlci5yZW5kZXIoe1xuICAgICAgbGV2ZWw6IHRoaXMubGV2ZWwsXG4gICAgICBwaGFzZTogdGhpcy5waGFzZSxcbiAgICAgIGlzVGl0bGU6IHRoaXMuc2NyZWVuID09PSAndGl0bGUnLFxuICAgICAgdGltZTogdGhpcy50aW1lLFxuICAgICAgaDogdGhpcy5oLFxuICAgICAgcGF0aDogdGhpcy5wYXRoLFxuICAgICAgYW5jaG9yVXNlZDogdGhpcy5hbmNob3JVc2VkLFxuICAgICAgaG92ZXJXb3JsZDogdGhpcy5ob3ZlcldvcmxkLFxuICAgICAgaG92ZXJBbmNob3I6IHRoaXMuaG92ZXJBbmNob3IsXG4gICAgICBzY2FuUHJvZ3Jlc3M6IHRoaXMuc2NhblByb2dyZXNzLFxuICAgICAgYmFkZ2VTY2FsZTogdGhpcy5iYWRnZVNjYWxlLFxuICAgICAgcmVib290UHVsc2U6IHRoaXMucmVib290UHVsc2UsXG4gICAgICByZWJvb3RPcmlnaW46IHRoaXMucmVib290T3JpZ2luLFxuICAgICAgd2FybmluZ0ZsYXNoOiB0aGlzLndhcm5pbmdGbGFzaCxcbiAgICAgIGxhc3REcmlmdEVycm9yOiBoZWFkID8gaGVhZC5kcmlmdEVycm9yIDogMCxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgbG9vcCA9IChub3c6IG51bWJlcik6IHZvaWQgPT4ge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oMC4wNSwgTWF0aC5tYXgoMCwgKG5vdyAtIHRoaXMubGFzdFRpbWVzdGFtcCkgLyAxMDAwKSk7XG4gICAgdGhpcy5sYXN0VGltZXN0YW1wID0gbm93O1xuXG4gICAgaWYgKCF0aGlzLnBhdXNlZCkge1xuICAgICAgdGhpcy5wb2xsR2FtZXBhZCgpO1xuICAgICAgdGhpcy5zdGVwU2ltdWxhdGlvbihkdCk7XG4gICAgfVxuICAgIHRoaXMucmVuZGVyRnJhbWUoKTtcbiAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRoaXMubG9vcCk7XG4gIH07XG5cbiAgcHJpdmF0ZSBnZXRQdWJsaWNTdGF0ZSgpOiBQdWJsaWNHYW1lU3RhdGUge1xuICAgIGNvbnN0IGhlYWQgPSB0aGlzLnBhdGhbdGhpcy5wYXRoLmxlbmd0aCAtIDFdO1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICBsaXZlczogMyxcbiAgICAgIGxldmVsOiB0aGlzLmxldmVsLmlkLFxuICAgICAgcGhhc2U6IHRoaXMucGhhc2UsXG4gICAgICBoOiB0aGlzLmgsXG4gICAgICBkcmlmdEVycm9yOiBoZWFkID8gTnVtYmVyKGhlYWQuZHJpZnRFcnJvci50b0ZpeGVkKDQpKSA6IDAsXG4gICAgICBtYXhEcmlmdEVycm9yOiBOdW1iZXIodGhpcy5tYXhEcmlmdEVycm9yLnRvRml4ZWQoNCkpLFxuICAgICAgYnVveVBsYWNlZDogdGhpcy5hbmNob3JVc2VkICE9PSBudWxsLFxuICAgICAgYXV0b1J1bm5pbmc6IHRoaXMuYXV0b1J1bm5pbmcsXG4gICAgICByZWJvb3RzOiB0aGlzLnJlYm9vdHNUaGlzTGV2ZWwsXG4gICAgICBwbGF5ZXI6IGhlYWQgPyB7IHg6IE51bWJlcihoZWFkLngudG9GaXhlZCgzKSksIHk6IE51bWJlcihoZWFkLnkudG9GaXhlZCgzKSkgfSA6IHsgeDogMCwgeTogMCB9LFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHJlZ2lzdGVyV2luZG93SGFuZGxlKCk6IHZvaWQge1xuICAgIGNvbnN0IHNlbGYgPSB0aGlzO1xuICAgIHdpbmRvdy5nYW1lID0ge1xuICAgICAgZ2V0IHN0YXRlKCk6IFB1YmxpY0dhbWVTdGF0ZSB7XG4gICAgICAgIHJldHVybiBzZWxmLmdldFB1YmxpY1N0YXRlKCk7XG4gICAgICB9LFxuICAgICAgc2ltKHNlY29uZHM6IG51bWJlcik6IHZvaWQge1xuICAgICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGgucm91bmQoc2Vjb25kcyAqIDYwKSk7XG4gICAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgICBzZWxmLnN0ZXBTaW11bGF0aW9uKGR0KTtcbiAgICAgICAgfVxuICAgICAgICBzZWxmLnJlbmRlckZyYW1lKCk7XG4gICAgICB9LFxuICAgICAgcGF1c2UoKTogdm9pZCB7XG4gICAgICAgIHNlbGYucGF1c2VkID0gdHJ1ZTtcbiAgICAgIH0sXG4gICAgICByZXN1bWUoKTogdm9pZCB7XG4gICAgICAgIHNlbGYucGF1c2VkID0gZmFsc2U7XG4gICAgICAgIHNlbGYubGFzdFRpbWVzdGFtcCA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICAgICAgfSxcbiAgICAgIHNlbGVjdExldmVsKGlkeDogbnVtYmVyKTogdm9pZCB7XG4gICAgICAgIHNlbGYubG9hZExldmVsKGlkeCk7XG4gICAgICB9LFxuICAgICAgc2V0U3RlcFNpemUoaDogbnVtYmVyKTogdm9pZCB7XG4gICAgICAgIHNlbGYuc2V0U3RlcFNpemUoaCk7XG4gICAgICB9LFxuICAgIH07XG4gIH1cbn1cblxud2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ0RPTUNvbnRlbnRMb2FkZWQnLCAoKSA9PiB7XG4gIG5ldyBFdWxlcnNDdXJyZW50R2FtZSgpO1xufSk7XG4iXSwKICAibWFwcGluZ3MiOiAiOztBQTREQSxNQUFNLDBCQUEwQjtBQUdoQyxNQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxXQUFTLGdCQUE4QztBQUNyRCxXQUFRLFdBQStDO0FBQUEsRUFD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
