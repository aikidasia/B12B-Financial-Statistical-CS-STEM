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
  var TRACKS = {
    bgm: "assets/audio/bgm_console.mp3",
    click: "assets/audio/sfx_click.wav",
    toggleOn: "assets/audio/sfx_toggle_on.wav",
    toggleOff: "assets/audio/sfx_toggle_off.wav",
    alert: "assets/audio/sfx_alert.wav",
    warning: "assets/audio/sfx_warning.wav",
    success: "assets/audio/sfx_success.wav",
    gameover: "assets/audio/sfx_gameover.wav"
  };
  var ConsoleAudio = class {
    mgr;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.55,
        muteStorageKey: "outbreak_console_muted",
        defaultSfxMinGapMs: 55
      });
    }
    async unlockAndStart() {
      this.mgr.unlock();
      if (!this.loaded) {
        this.loaded = true;
        await this.mgr.load(TRACKS);
      }
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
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
    playClick() {
      this.mgr.playSfx("click", { volume: 0.5, jitter: 0.04 });
    }
    playToggle(up) {
      this.mgr.playSfx(up ? "toggleOn" : "toggleOff", { volume: 0.55, jitter: 0.03 });
    }
    playAlert() {
      this.mgr.playSfx("alert", { volume: 0.65 });
    }
    playWarning() {
      this.mgr.playSfx("warning", { volume: 0.65 });
    }
    playEnd(victory) {
      this.mgr.playSfx(victory ? "success" : "gameover", { volume: 0.7 });
    }
  };

  // src/sim/config.ts
  var SIM_CONFIG = {
    POPULATION: 1e5,
    TOTAL_WEEKS: 26,
    DAYS_PER_WEEK: 7,
    SUBSTEPS_PER_DAY: 4,
    // Base pathogen: Novel Seasonal Flu ("H4N2 Island Strain")
    BASE_R0: 2.4,
    BASE_INFECTIOUS_DAYS: 7,
    // gamma0 = 1/7 ≈ 0.14286/day
    INITIAL_INFECTED: 220,
    INITIAL_IMMUNE: 8e3,
    // 8% prior cross-immunity
    // Hospital / ICU model
    ICU_CAPACITY: 160,
    ICU_RATE_OF_INFECTED: 0.0185,
    // ~1.85% of active infected require ICU care
    ICU_LAG_DAYS: 4,
    // exponential smoothing lag in days
    // Economy & Civic parameters
    STARTING_BUDGET: 75,
    // $75k reserve
    MAX_BUDGET: 180,
    // $180k cap
    BASE_WEEKLY_STIPEND: 46,
    // $46k/week normal economy
    RESTRICTED_STIPEND_FACTOR: 0.65,
    // 35% drop during rolling economic restrictions
    // Failure thresholds
    MAX_OVERLOAD_WEEKS: 6.5,
    // prolonged ICU collapse triggers emergency takeover
    EARLY_CONTAIN_WEEK: 12,
    EARLY_CONTAIN_INFECTED: 20,
    // Real-time pacing: at 1x speed, 1 simulated week takes 4.0 real seconds
    WEEKS_PER_REAL_SECOND_1X: 0.25
  };
  var INTERVENTIONS = [
    {
      id: "vaccination",
      name: "Vaccination Drives",
      accentClass: "accent-vax",
      tiers: [
        {
          level: 0,
          label: "Off",
          costPerWeek: 0,
          socialStrain: 0,
          betaMultiplier: 1,
          gammaMultiplier: 1,
          vaxPctPerWeek: 0,
          summary: "No active campaign. Immunity only grows via infection."
        },
        {
          level: 1,
          label: "Clinics",
          costPerWeek: 14,
          socialStrain: 0,
          betaMultiplier: 1,
          gammaMultiplier: 1,
          vaxPctPerWeek: 1.1,
          summary: "Shifts +1.1% Susceptible \u2192 Immune/wk. Calms public panic."
        },
        {
          level: 2,
          label: "Hubs",
          costPerWeek: 28,
          socialStrain: 2,
          betaMultiplier: 1,
          gammaMultiplier: 1,
          vaxPctPerWeek: 2.3,
          summary: "Shifts +2.3% Susceptible \u2192 Immune/wk. Strong herd buildup."
        },
        {
          level: 3,
          label: "Blitz",
          costPerWeek: 42,
          socialStrain: 4,
          betaMultiplier: 1,
          gammaMultiplier: 1,
          vaxPctPerWeek: 3.6,
          summary: "Shifts +3.6% Susceptible \u2192 Immune/wk. Rapid herd immunity."
        }
      ]
    },
    {
      id: "ventilation",
      name: "Ventilation Upgrades",
      accentClass: "accent-vent",
      tiers: [
        {
          level: 0,
          label: "Standard",
          costPerWeek: 0,
          socialStrain: 0,
          betaMultiplier: 1,
          gammaMultiplier: 1,
          vaxPctPerWeek: 0,
          summary: "Baseline indoor airflow in schools, transit, and offices."
        },
        {
          level: 1,
          label: "HEPA",
          costPerWeek: 12,
          socialStrain: 0,
          betaMultiplier: 0.83,
          gammaMultiplier: 1,
          vaxPctPerWeek: 0,
          summary: "Cuts indoor transmission \u03B2 by 17% with zero social strain."
        },
        {
          level: 2,
          label: "Civic Air",
          costPerWeek: 24,
          socialStrain: 0,
          betaMultiplier: 0.7,
          gammaMultiplier: 1,
          vaxPctPerWeek: 0,
          summary: "Cuts indoor transmission \u03B2 by 30% with zero social strain."
        }
      ]
    },
    {
      id: "testing",
      name: "Rapid Testing & Isolation",
      accentClass: "accent-test",
      tiers: [
        {
          level: 0,
          label: "Baseline",
          costPerWeek: 0,
          socialStrain: 0,
          betaMultiplier: 1,
          gammaMultiplier: 1,
          vaxPctPerWeek: 0,
          summary: "Symptomatic clinic testing only (7.0-day infectious period)."
        },
        {
          level: 1,
          label: "Targeted",
          costPerWeek: 11,
          socialStrain: 6,
          betaMultiplier: 1,
          gammaMultiplier: 1.24,
          vaxPctPerWeek: 0,
          summary: "Boosts isolation rate \u03B3 +24% (shortens spread window)."
        },
        {
          level: 2,
          label: "Universal",
          costPerWeek: 23,
          socialStrain: 14,
          betaMultiplier: 1,
          gammaMultiplier: 1.48,
          vaxPctPerWeek: 0,
          summary: "Boosts isolation rate \u03B3 +48%. Fast outbreak braking."
        }
      ]
    },
    {
      id: "masking",
      name: "Masking & Distancing",
      accentClass: "accent-mask",
      tiers: [
        {
          level: 0,
          label: "Advisory",
          costPerWeek: 0,
          socialStrain: 0,
          betaMultiplier: 1,
          gammaMultiplier: 1,
          vaxPctPerWeek: 0,
          summary: "Voluntary guidance only. Zero social fatigue."
        },
        {
          level: 1,
          label: "Masks",
          costPerWeek: 4,
          socialStrain: 10,
          betaMultiplier: 0.85,
          gammaMultiplier: 1,
          vaxPctPerWeek: 0,
          summary: "Cuts contact rate \u03B2 by 15% at low budget & mild strain."
        },
        {
          level: 2,
          label: "Caps",
          costPerWeek: 10,
          socialStrain: 24,
          betaMultiplier: 0.72,
          gammaMultiplier: 1,
          vaxPctPerWeek: 0,
          summary: "Cuts \u03B2 by 28%. Raises public fatigue if kept on long."
        },
        {
          level: 3,
          label: "Strict",
          costPerWeek: 16,
          socialStrain: 40,
          betaMultiplier: 0.56,
          gammaMultiplier: 1,
          vaxPctPerWeek: 0,
          summary: "Emergency -44% \u03B2 brake. Heavy social strain & panic risk."
        }
      ]
    }
  ];
  var EVENT_SHOCKS = [
    {
      id: "school_autumn",
      name: "Autumn School Term Reopens",
      shortLabel: "SCHOOL TERM",
      startWeek: 4,
      durationWeeks: 4,
      betaMultiplier: 1.28,
      description: "Indoor classroom crowding & droplet spread spikes contact rate +28% for 4 weeks."
    },
    {
      id: "ferry_festival",
      name: "Harbor Festival & Ferry Surge",
      shortLabel: "FERRY SURGE",
      startWeek: 10,
      durationWeeks: 3,
      betaMultiplier: 1.18,
      importedCases: 340,
      description: "Regional visitors import +340 cases and lift contact rate +18% for 3 weeks."
    },
    {
      id: "winter_front",
      name: "Winter Cold Front",
      shortLabel: "WINTER FRONT",
      startWeek: 15,
      durationWeeks: 4,
      betaMultiplier: 1.22,
      description: "Dry heated indoor air increases aerosol droplet transmission +22% for 4 weeks."
    },
    {
      id: "school_spring",
      name: "Spring School Term Reopens",
      shortLabel: "SPRING TERM",
      startWeek: 20,
      durationWeeks: 3,
      betaMultiplier: 1.25,
      description: "Post-break school crowding lifts contact rate +25% for 3 weeks \u2014 testing herd immunity!"
    }
  ];

  // src/render/chartCanvas.ts
  var DashboardChartRenderer = class {
    canvas;
    ctx;
    width = 600;
    height = 400;
    dpr = 1;
    hoverX = null;
    animPhase = 0;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Could not acquire 2D canvas context");
      }
      this.ctx = ctx;
      this.canvas.addEventListener("pointermove", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.hoverX = e.clientX - rect.left;
      });
      this.canvas.addEventListener("pointerleave", () => {
        this.hoverX = null;
      });
      this.canvas.addEventListener("pointerdown", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.hoverX = e.clientX - rect.left;
      });
    }
    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect.width));
      const h = Math.max(180, Math.floor(rect.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = w;
      this.height = h;
      this.canvas.width = Math.round(w * this.dpr);
      this.canvas.height = Math.round(h * this.dpr);
    }
    render(snap, dtSec) {
      this.animPhase += dtSec;
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      const W = this.width;
      const H = this.height;
      const compact = H < 290 || W < 500;
      ctx.fillStyle = "#0c1526";
      ctx.fillRect(0, 0, W, H);
      const padLeft = compact ? 40 : 52;
      const padRight = compact ? 14 : 20;
      const padTop = compact ? 22 : 28;
      const padBottom = compact ? 22 : 26;
      const gapBetween = compact ? 18 : 24;
      const innerW = Math.max(100, W - padLeft - padRight);
      const availH = Math.max(110, H - padTop - padBottom - gapBetween);
      const sirH = Math.round(availH * 0.62);
      const icuH = availH - sirH;
      const sirTop = padTop;
      const sirBottom = sirTop + sirH;
      const icuTop = sirBottom + gapBetween;
      const icuBottom = icuTop + icuH;
      const totalWeeks = snap.totalWeeks;
      const xOfWeek = (wk) => padLeft + wk / totalWeeks * innerW;
      for (const sh of EVENT_SHOCKS) {
        const x1 = xOfWeek(sh.startWeek);
        const x2 = xOfWeek(Math.min(totalWeeks, sh.startWeek + sh.durationWeeks));
        const isActive = snap.week >= sh.startWeek && snap.week < sh.startWeek + sh.durationWeeks;
        ctx.fillStyle = isActive ? "rgba(245, 158, 11, 0.14)" : "rgba(148, 163, 184, 0.055)";
        ctx.fillRect(x1, sirTop, x2 - x1, sirH);
        ctx.fillRect(x1, icuTop, x2 - x1, icuH);
        ctx.save();
        ctx.font = `700 ${compact ? 9 : 10}px "Space Mono", monospace`;
        ctx.fillStyle = isActive ? "#fcd34d" : "#64748b";
        ctx.textAlign = "center";
        ctx.fillText(sh.shortLabel, (x1 + x2) * 0.5, sirTop - 7);
        ctx.restore();
      }
      ctx.strokeStyle = "rgba(51, 75, 114, 0.45)";
      ctx.lineWidth = 1;
      ctx.font = `400 ${compact ? 9 : 10}px "Space Mono", monospace`;
      ctx.fillStyle = "#7b92b2";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const sirTicks = [0, 25, 50, 75, 100];
      for (const pct of sirTicks) {
        const y = sirBottom - pct / 100 * sirH;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + innerW, y);
        ctx.stroke();
        ctx.fillText(`${pct}%`, padLeft - 6, y);
      }
      const wkStep = compact ? 4 : 2;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let wk = 0; wk <= totalWeeks; wk += wkStep) {
        const x = xOfWeek(wk);
        ctx.beginPath();
        ctx.moveTo(x, sirTop);
        ctx.lineTo(x, sirBottom);
        ctx.moveTo(x, icuTop);
        ctx.lineTo(x, icuBottom);
        ctx.stroke();
        ctx.fillText(`W${wk}`, x, icuBottom + 6);
      }
      const herdY = sirBottom - snap.herdThresholdPct / 100 * sirH;
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = "rgba(45, 212, 191, 0.55)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(padLeft, herdY);
      ctx.lineTo(padLeft + innerW, herdY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `700 ${compact ? 9 : 10}px "Space Mono", monospace`;
      ctx.fillStyle = "rgba(94, 234, 212, 0.85)";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(`HERD IMMUNITY ${Math.round(snap.herdThresholdPct)}%`, padLeft + innerW - 4, herdY - 3);
      ctx.restore();
      const pts = snap.screen === "title" ? this.buildTitlePreviewCurves(totalWeeks) : snap.history;
      const N = snap.population;
      const yOfPct = (count) => sirBottom - Math.min(1, Math.max(0, count / N)) * sirH;
      this.drawAreaCurve(
        pts,
        (p) => xOfWeek(p.week),
        (p) => yOfPct(p.I),
        sirBottom,
        "rgba(251, 113, 133, 0.24)",
        "rgba(251, 113, 133, 0.02)"
      );
      this.drawAreaCurve(
        pts,
        (p) => xOfWeek(p.week),
        (p) => yOfPct(p.R),
        sirBottom,
        "rgba(45, 212, 191, 0.14)",
        "rgba(45, 212, 191, 0.01)"
      );
      this.drawSmoothLine(pts, (p) => xOfWeek(p.week), (p) => yOfPct(p.S), "#38bdf8", 2.2);
      this.drawSmoothLine(pts, (p) => xOfWeek(p.week), (p) => yOfPct(p.R), "#2dd4bf", 2.2);
      this.drawSmoothLine(pts, (p) => xOfWeek(p.week), (p) => yOfPct(p.I), "#fb7185", 2.8);
      if (snap.screen !== "title" && snap.forecast.length > 1) {
        ctx.save();
        ctx.setLineDash([5, 4]);
        this.drawSmoothLine(
          snap.forecast,
          (p) => xOfWeek(p.week),
          (p) => yOfPct(p.I),
          "rgba(251, 113, 133, 0.72)",
          2
        );
        ctx.restore();
      }
      const maxIcuObserved = Math.max(
        snap.icuCapacity * 1.45,
        snap.peakIcu * 1.15,
        ...snap.forecast.map((f) => f.icu * 1.1)
      );
      const icuMax = Math.ceil(maxIcuObserved / 40) * 40;
      const yOfIcu = (beds) => icuBottom - Math.min(1, Math.max(0, beds / icuMax)) * icuH;
      const capY = yOfIcu(snap.icuCapacity);
      ctx.fillStyle = "rgba(239, 68, 68, 0.09)";
      ctx.fillRect(padLeft, icuTop, innerW, Math.max(0, capY - icuTop));
      ctx.font = `700 ${compact ? 9 : 10}px "Chakra Petch", sans-serif`;
      ctx.fillStyle = "#cbd5e1";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText("ICU DEMAND vs. CAPACITY (160 BEDS)", padLeft, icuTop - 4);
      ctx.font = `400 ${compact ? 9 : 10}px "Space Mono", monospace`;
      ctx.fillStyle = "#7b92b2";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const icuTicks = [0, snap.icuCapacity, icuMax];
      for (const val of icuTicks) {
        const y = yOfIcu(val);
        ctx.strokeStyle = val === snap.icuCapacity ? "rgba(239, 68, 68, 0.85)" : "rgba(51, 75, 114, 0.45)";
        ctx.lineWidth = val === snap.icuCapacity ? 1.6 : 1;
        ctx.save();
        if (val === snap.icuCapacity) ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + innerW, y);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = val === snap.icuCapacity ? "#fca5a5" : "#7b92b2";
        ctx.fillText(`${Math.round(val)}`, padLeft - 6, y);
      }
      const icuColor = snap.rollingRestrictions ? "#ef4444" : "#f59e0b";
      this.drawAreaCurve(
        pts,
        (p) => xOfWeek(p.week),
        (p) => yOfIcu(p.icu),
        icuBottom,
        snap.rollingRestrictions ? "rgba(239, 68, 68, 0.32)" : "rgba(245, 158, 11, 0.25)",
        "rgba(245, 158, 11, 0.02)"
      );
      this.drawSmoothLine(pts, (p) => xOfWeek(p.week), (p) => yOfIcu(p.icu), icuColor, 2.4);
      if (snap.screen !== "title" && snap.forecast.length > 1) {
        ctx.save();
        ctx.setLineDash([5, 4]);
        this.drawSmoothLine(
          snap.forecast,
          (p) => xOfWeek(p.week),
          (p) => yOfIcu(p.icu),
          "rgba(245, 158, 11, 0.72)",
          1.9
        );
        ctx.restore();
      }
      if (snap.screen !== "title" && pts.length > 0) {
        const last = pts[pts.length - 1];
        const cx = xOfWeek(last.week);
        ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, sirTop);
        ctx.lineTo(cx, sirBottom);
        ctx.moveTo(cx, icuTop);
        ctx.lineTo(cx, icuBottom);
        ctx.stroke();
        this.drawDot(cx, yOfPct(last.S), "#38bdf8");
        this.drawDot(cx, yOfPct(last.R), "#2dd4bf");
        this.drawDot(cx, yOfPct(last.I), "#fb7185", true);
        this.drawDot(cx, yOfIcu(last.icu), icuColor, snap.rollingRestrictions);
      }
      if (snap.screen !== "title" && this.hoverX !== null && this.hoverX >= padLeft && this.hoverX <= padLeft + innerW && pts.length > 1) {
        const targetWeek = (this.hoverX - padLeft) / innerW * totalWeeks;
        let nearest = pts[0];
        let bestDist = Infinity;
        for (const p of pts) {
          const d = Math.abs(p.week - targetWeek);
          if (d < bestDist) {
            bestDist = d;
            nearest = p;
          }
        }
        if (bestDist <= 1.2) {
          const hx = xOfWeek(nearest.week);
          ctx.strokeStyle = "rgba(148, 163, 184, 0.5)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(hx, sirTop);
          ctx.lineTo(hx, icuBottom);
          ctx.stroke();
          const boxW = 148;
          const boxH = 74;
          const bx = hx + 12 + boxW > padLeft + innerW ? hx - boxW - 12 : hx + 12;
          const by = sirTop + 8;
          ctx.fillStyle = "rgba(13, 22, 39, 0.94)";
          ctx.strokeStyle = "#36527f";
          ctx.lineWidth = 1;
          this.roundRect(bx, by, boxW, boxH, 7);
          ctx.fill();
          ctx.stroke();
          ctx.font = '700 10px "Space Mono", monospace';
          ctx.textAlign = "left";
          ctx.textBaseline = "top";
          ctx.fillStyle = "#ecf3fc";
          ctx.fillText(`WEEK ${nearest.week.toFixed(1)} \xB7 Rt ${nearest.rt.toFixed(2)}`, bx + 9, by + 7);
          ctx.fillStyle = "#38bdf8";
          ctx.fillText(`S: ${(nearest.S / N * 100).toFixed(1)}%`, bx + 9, by + 23);
          ctx.fillStyle = "#fb7185";
          ctx.fillText(`I: ${Math.round(nearest.I).toLocaleString()} (${(nearest.I / N * 100).toFixed(1)}%)`, bx + 9, by + 37);
          ctx.fillStyle = "#2dd4bf";
          ctx.fillText(`R: ${(nearest.R / N * 100).toFixed(1)}% \xB7 ICU ${Math.round(nearest.icu)}`, bx + 9, by + 51);
        }
      }
      ctx.strokeStyle = "rgba(51, 75, 114, 0.7)";
      ctx.lineWidth = 1;
      ctx.strokeRect(padLeft, sirTop, innerW, sirH);
      ctx.strokeRect(padLeft, icuTop, innerW, icuH);
      ctx.restore();
    }
    drawSmoothLine(pts, getX, getY, color, lineWidth) {
      if (pts.length < 2) return;
      const ctx = this.ctx;
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(getX(pts[0]), getY(pts[0]));
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const mx = (getX(prev) + getX(curr)) * 0.5;
        const my = (getY(prev) + getY(curr)) * 0.5;
        ctx.quadraticCurveTo(getX(prev), getY(prev), mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(getX(last), getY(last));
      ctx.stroke();
    }
    drawAreaCurve(pts, getX, getY, baseY, topColor, bottomColor) {
      if (pts.length < 2) return;
      const ctx = this.ctx;
      const grad = ctx.createLinearGradient(0, baseY - 200, 0, baseY);
      grad.addColorStop(0, topColor);
      grad.addColorStop(1, bottomColor);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(getX(pts[0]), baseY);
      for (const p of pts) {
        ctx.lineTo(getX(p), getY(p));
      }
      ctx.lineTo(getX(pts[pts.length - 1]), baseY);
      ctx.closePath();
      ctx.fill();
    }
    drawDot(x, y, color, pulse = false) {
      const ctx = this.ctx;
      if (pulse) {
        const r = 6 + Math.sin(this.animPhase * 6) * 2;
        ctx.fillStyle = `${color}38`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#09111e";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    roundRect(x, y, w, h, r) {
      const ctx = this.ctx;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
    /** Animated live SIR curve backdrop for Title Screen */
    buildTitlePreviewCurves(totalWeeks) {
      const pts = [];
      const N = 1e5;
      const shift = Math.sin(this.animPhase * 0.7) * 0.22;
      let s = 91e3;
      let i = 350;
      let r = 8650;
      let icu = 6;
      const beta = 0.31 + shift * 0.04;
      const gamma = 0.145;
      for (let wk = 0; wk <= totalWeeks; wk += 0.5) {
        pts.push({ week: wk, S: s, I: i, R: r, icu, rt: beta / gamma * (s / N) });
        const dt = 3.5;
        const inf = beta * s * i / N;
        const rec = gamma * i;
        const vax = 260 * (s / (s + 5e3));
        s = Math.max(0, s - (inf + vax) * dt);
        i = Math.max(0, i + (inf - rec) * dt);
        r = Math.max(0, N - s - i);
        icu += (i * 0.018 - icu) * 0.45;
      }
      return pts;
    }
  };

  // src/sim/sirModel.ts
  var SirSimulation = class {
    screen = "title";
    week = 0;
    S = SIM_CONFIG.POPULATION - SIM_CONFIG.INITIAL_INFECTED - SIM_CONFIG.INITIAL_IMMUNE;
    I = SIM_CONFIG.INITIAL_INFECTED;
    R = SIM_CONFIG.INITIAL_IMMUNE;
    icu = 4;
    budget = SIM_CONFIG.STARTING_BUDGET;
    panic = 8;
    peakIcu = 4;
    overloadWeeks = 0;
    cumulativeInfected = SIM_CONFIG.INITIAL_INFECTED;
    rollingRestrictions = false;
    wasInOverload = false;
    interventions = {
      vaccination: 0,
      ventilation: 0,
      testing: 0,
      masking: 0
    };
    triggeredShocks = /* @__PURE__ */ new Set();
    history = [];
    forecast = [];
    lastSampleWeek = 0;
    paused = false;
    speed = 1;
    endReport = null;
    callbacks;
    constructor(callbacks = {}) {
      this.callbacks = callbacks;
      this.reset("title");
    }
    reset(targetScreen = "playing") {
      this.screen = targetScreen;
      this.week = 0;
      this.S = SIM_CONFIG.POPULATION - SIM_CONFIG.INITIAL_INFECTED - SIM_CONFIG.INITIAL_IMMUNE;
      this.I = SIM_CONFIG.INITIAL_INFECTED;
      this.R = SIM_CONFIG.INITIAL_IMMUNE;
      this.icu = Math.max(2, this.I * SIM_CONFIG.ICU_RATE_OF_INFECTED);
      this.budget = SIM_CONFIG.STARTING_BUDGET;
      this.panic = 8;
      this.peakIcu = this.icu;
      this.overloadWeeks = 0;
      this.cumulativeInfected = SIM_CONFIG.INITIAL_INFECTED;
      this.rollingRestrictions = false;
      this.wasInOverload = false;
      this.triggeredShocks.clear();
      this.endReport = null;
      this.paused = false;
      this.speed = 1;
      this.interventions = {
        vaccination: 0,
        ventilation: 0,
        testing: 0,
        masking: 0
      };
      const rates = this.computeRatesAt(this.week, this.S, this.interventions);
      this.history = [
        {
          week: 0,
          S: this.S,
          I: this.I,
          R: this.R,
          icu: this.icu,
          rt: rates.rt
        }
      ];
      this.lastSampleWeek = 0;
      this.recomputeForecast();
    }
    start() {
      if (this.screen === "title") {
        this.reset("playing");
      } else if (this.screen === "gameover") {
        this.reset("playing");
      }
    }
    setPaused(p) {
      this.paused = p;
    }
    togglePaused() {
      this.paused = !this.paused;
      return this.paused;
    }
    setSpeed(s) {
      this.speed = s;
    }
    setIntervention(id, level) {
      const cfg = INTERVENTIONS.find((c) => c.id === id);
      if (!cfg) return false;
      const clamped = Math.max(0, Math.min(cfg.tiers.length - 1, Math.round(level)));
      if (this.interventions[id] === clamped) return false;
      this.interventions[id] = clamped;
      this.recomputeForecast();
      return true;
    }
    getActiveShocksAt(weekVal) {
      return EVENT_SHOCKS.filter(
        (s) => weekVal >= s.startWeek && weekVal < s.startWeek + s.durationWeeks
      );
    }
    getUpcomingShock(weekVal) {
      for (const s of EVENT_SHOCKS) {
        if (s.startWeek > weekVal) return s;
      }
      return null;
    }
    getTier(id, levels) {
      const cfg = INTERVENTIONS.find((c) => c.id === id);
      return cfg.tiers[levels[id]] ?? cfg.tiers[0];
    }
    computeRatesAt(weekVal, sVal, levels) {
      const N = SIM_CONFIG.POPULATION;
      const gamma0 = 1 / SIM_CONFIG.BASE_INFECTIOUS_DAYS;
      const beta0 = SIM_CONFIG.BASE_R0 * gamma0;
      let betaMult = 1;
      let gammaMult = 1;
      let vaxPctPerWeek = 0;
      let weeklySpend = 0;
      let socialStrain = 0;
      for (const cfg of INTERVENTIONS) {
        const tier = this.getTier(cfg.id, levels);
        betaMult *= tier.betaMultiplier;
        gammaMult *= tier.gammaMultiplier;
        vaxPctPerWeek += tier.vaxPctPerWeek;
        weeklySpend += tier.costPerWeek;
        socialStrain += tier.socialStrain;
      }
      const shocks = this.getActiveShocksAt(weekVal);
      for (const sh of shocks) {
        betaMult *= sh.betaMultiplier;
      }
      const betaEff = beta0 * betaMult;
      const gammaEff = gamma0 * gammaMult;
      const r0Effective = betaEff / gammaEff;
      const rt = r0Effective * (sVal / N);
      const herdThresholdPct = Math.max(0, (1 - 1 / Math.max(1.01, SIM_CONFIG.BASE_R0)) * 100);
      return {
        betaEff,
        gammaEff,
        r0Effective,
        rt,
        vaxPctPerWeek,
        weeklySpend,
        socialStrain: Math.min(100, socialStrain),
        herdThresholdPct,
        shocks
      };
    }
    /** Advance real-time seconds according to current speed & pause state */
    update(realSeconds) {
      if (this.screen !== "playing" || this.paused) return;
      const dtWeeks = Math.max(0, realSeconds) * SIM_CONFIG.WEEKS_PER_REAL_SECOND_1X * this.speed;
      if (dtWeeks > 0) {
        this.advanceWeeks(dtWeeks);
      }
    }
    /** Advance exactly 1 simulated week regardless of pause state */
    stepOneWeek() {
      if (this.screen !== "playing") return;
      this.advanceWeeks(1);
    }
    /** Deterministic advance by a number of simulated weeks */
    advanceWeeks(deltaWeeks) {
      if (this.screen !== "playing" || deltaWeeks <= 0) return;
      const totalDays = deltaWeeks * SIM_CONFIG.DAYS_PER_WEEK;
      const subDt = 1 / SIM_CONFIG.SUBSTEPS_PER_DAY;
      let remainingDays = totalDays;
      while (remainingDays > 1e-6 && this.screen === "playing") {
        const stepDays = Math.min(subDt, remainingDays);
        this.stepDays(stepDays);
        remainingDays -= stepDays;
      }
      this.recomputeForecast();
    }
    stepDays(dtDays) {
      const N = SIM_CONFIG.POPULATION;
      const dtWeeks = dtDays / SIM_CONFIG.DAYS_PER_WEEK;
      for (const sh of EVENT_SHOCKS) {
        if (this.week >= sh.startWeek && !this.triggeredShocks.has(sh.id)) {
          this.triggeredShocks.add(sh.id);
          if (sh.importedCases && sh.importedCases > 0) {
            const imported = Math.min(this.S, sh.importedCases);
            this.S -= imported;
            this.I += imported;
            this.cumulativeInfected += imported;
          }
          this.callbacks.onShockStart?.(sh);
        }
      }
      let rates = this.computeRatesAt(this.week, this.S, this.interventions);
      const stipend = this.rollingRestrictions ? SIM_CONFIG.BASE_WEEKLY_STIPEND * SIM_CONFIG.RESTRICTED_STIPEND_FACTOR : SIM_CONFIG.BASE_WEEKLY_STIPEND;
      this.budget += (stipend - rates.weeklySpend) * dtWeeks;
      if (this.budget > SIM_CONFIG.MAX_BUDGET) {
        this.budget = SIM_CONFIG.MAX_BUDGET;
      }
      if (this.budget <= 0 && rates.weeklySpend > stipend) {
        this.budget = 0;
        const trimmed = this.trimMostExpensiveIntervention();
        if (trimmed) {
          this.callbacks.onBudgetTrim?.(trimmed);
          rates = this.computeRatesAt(this.week, this.S, this.interventions);
        }
      }
      const vaxRatePerDay = rates.vaxPctPerWeek / 100 * N / SIM_CONFIG.DAYS_PER_WEEK;
      const deriv = (s, i) => {
        const infFlow = rates.betaEff * s * i / N;
        const recFlow = rates.gammaEff * i;
        const vaxFlow = s > 1 ? Math.min(s * 0.25, vaxRatePerDay * (s / (s + 2500))) : 0;
        return {
          dS: -infFlow - vaxFlow,
          dI: infFlow - recFlow,
          dR: recFlow + vaxFlow,
          newInf: infFlow
        };
      };
      const k1 = deriv(this.S, this.I);
      const k2 = deriv(this.S + 0.5 * dtDays * k1.dS, this.I + 0.5 * dtDays * k1.dI);
      const k3 = deriv(this.S + 0.5 * dtDays * k2.dS, this.I + 0.5 * dtDays * k2.dI);
      const k4 = deriv(this.S + dtDays * k3.dS, this.I + dtDays * k3.dI);
      const dS = dtDays / 6 * (k1.dS + 2 * k2.dS + 2 * k3.dS + k4.dS);
      const dI = dtDays / 6 * (k1.dI + 2 * k2.dI + 2 * k3.dI + k4.dI);
      const dR = dtDays / 6 * (k1.dR + 2 * k2.dR + 2 * k3.dR + k4.dR);
      const newInf = dtDays / 6 * (k1.newInf + 2 * k2.newInf + 2 * k3.newInf + k4.newInf);
      this.S = Math.max(0, this.S + dS);
      this.I = Math.max(0, this.I + dI);
      this.R = Math.max(0, N - this.S - this.I);
      this.cumulativeInfected += Math.max(0, newInf);
      const targetIcu = this.I * SIM_CONFIG.ICU_RATE_OF_INFECTED;
      const icuAlpha = 1 - Math.exp(-dtDays / SIM_CONFIG.ICU_LAG_DAYS);
      this.icu += (targetIcu - this.icu) * icuAlpha;
      if (this.icu > this.peakIcu) {
        this.peakIcu = this.icu;
      }
      const overloaded = this.icu > SIM_CONFIG.ICU_CAPACITY;
      this.rollingRestrictions = overloaded;
      if (overloaded) {
        this.overloadWeeks += dtWeeks;
        if (!this.wasInOverload) {
          this.wasInOverload = true;
          this.callbacks.onIcuBreach?.(this.icu);
        }
      } else if (this.icu < SIM_CONFIG.ICU_CAPACITY * 0.92) {
        this.wasInOverload = false;
      }
      let panicDeltaPerWeek = 0;
      if (overloaded) {
        const ratio = (this.icu - SIM_CONFIG.ICU_CAPACITY) / SIM_CONFIG.ICU_CAPACITY;
        panicDeltaPerWeek += 5.5 + Math.min(10, ratio * 14);
      } else if (this.icu > SIM_CONFIG.ICU_CAPACITY * 0.78) {
        panicDeltaPerWeek += 1.4;
      } else {
        panicDeltaPerWeek -= 1.8;
      }
      if (rates.socialStrain > 22) {
        panicDeltaPerWeek += (rates.socialStrain - 22) * 0.14;
      }
      if (this.interventions.vaccination >= 1) {
        panicDeltaPerWeek -= 0.7 * this.interventions.vaccination;
      }
      if (rates.rt < 1 && !overloaded) {
        panicDeltaPerWeek -= 1.5;
      }
      this.panic = Math.max(0, Math.min(100, this.panic + panicDeltaPerWeek * dtWeeks));
      this.week = Math.min(SIM_CONFIG.TOTAL_WEEKS, this.week + dtWeeks);
      if (this.week - this.lastSampleWeek >= 0.2 || this.week >= SIM_CONFIG.TOTAL_WEEKS) {
        const latestRates = this.computeRatesAt(this.week, this.S, this.interventions);
        this.history.push({
          week: this.week,
          S: this.S,
          I: this.I,
          R: this.R,
          icu: this.icu,
          rt: latestRates.rt
        });
        this.lastSampleWeek = this.week;
      }
      this.checkEndConditions(rates.rt);
    }
    trimMostExpensiveIntervention() {
      let bestId = null;
      let bestCost = 0;
      for (const cfg2 of INTERVENTIONS) {
        const lvl = this.interventions[cfg2.id];
        if (lvl > 0) {
          const tier = cfg2.tiers[lvl];
          if (tier.costPerWeek > bestCost) {
            bestCost = tier.costPerWeek;
            bestId = cfg2.id;
          }
        }
      }
      if (!bestId) return null;
      this.interventions[bestId] -= 1;
      const cfg = INTERVENTIONS.find((c) => c.id === bestId);
      const newTier = cfg.tiers[this.interventions[bestId]];
      return `Budget depleted: ${cfg.name} scaled to ${newTier.label}`;
    }
    checkEndConditions(currentRt) {
      if (this.panic >= 100) {
        this.finishSeason("collapsed", "Civic Trust Collapsed", "Public panic hit 100% under sustained crisis pressure. Emergency federal stewards assumed control.");
        return;
      }
      if (this.overloadWeeks >= SIM_CONFIG.MAX_OVERLOAD_WEEKS) {
        this.finishSeason("collapsed", "Hospital System Overwhelmed", "ICU demand exceeded 160 beds for over 6.5 weeks, triggering island-wide emergency triage.");
        return;
      }
      if (this.week >= SIM_CONFIG.EARLY_CONTAIN_WEEK && this.I <= SIM_CONFIG.EARLY_CONTAIN_INFECTED && currentRt < 0.88 && this.icu < 15) {
        this.finishSeason("contained", "Early Outbreak Containment!", "You drove Rt well below 1.0 and extinguished local transmission ahead of schedule.");
        return;
      }
      if (this.week >= SIM_CONFIG.TOTAL_WEEKS) {
        this.finishSeason("survived", "26-Week Flu Season Complete", "You steered Harbor Isle through all seasonal waves and school-term shocks.");
      }
    }
    finishSeason(outcome, title, summary) {
      this.screen = "gameover";
      this.paused = true;
      const score = this.computeScore(outcome);
      let grade = "F";
      if (outcome === "collapsed") {
        grade = score >= 45 ? "D" : "F";
      } else if (score >= 92) {
        grade = "S";
      } else if (score >= 82) {
        grade = "A";
      } else if (score >= 70) {
        grade = "B";
      } else if (score >= 58) {
        grade = "C";
      } else {
        grade = "D";
      }
      this.endReport = {
        outcome,
        grade,
        score,
        title,
        summary,
        peakIcu: Math.round(this.peakIcu),
        overloadWeeks: Number(this.overloadWeeks.toFixed(1)),
        finalPanic: Math.round(this.panic),
        totalInfectedPct: Number((this.cumulativeInfected / SIM_CONFIG.POPULATION * 100).toFixed(1)),
        finalImmunePct: Number((this.R / SIM_CONFIG.POPULATION * 100).toFixed(1)),
        finalBudget: Math.round(this.budget)
      };
      this.callbacks.onSeasonEnd?.(this.endReport);
    }
    computeScore(outcome) {
      let score = 100;
      score -= this.overloadWeeks * 11;
      if (this.peakIcu > SIM_CONFIG.ICU_CAPACITY) {
        score -= Math.min(20, (this.peakIcu - SIM_CONFIG.ICU_CAPACITY) / SIM_CONFIG.ICU_CAPACITY * 24);
      }
      score -= Math.max(0, this.panic - 15) * 0.35;
      const infPct = this.cumulativeInfected / SIM_CONFIG.POPULATION * 100;
      score -= Math.max(0, infPct - 12) * 0.45;
      if (outcome === "contained") score += 10;
      if (outcome === "collapsed") score = Math.min(score, 48);
      return Math.max(0, Math.min(100, Math.round(score)));
    }
    /** Lightweight 4-week forward lookahead for live curve projection */
    recomputeForecast() {
      const horizonWeeks = Math.min(4.5, SIM_CONFIG.TOTAL_WEEKS - this.week);
      if (horizonWeeks <= 0.1) {
        this.forecast = [];
        return;
      }
      const N = SIM_CONFIG.POPULATION;
      let s = this.S;
      let i = this.I;
      let icu = this.icu;
      let w = this.week;
      const pts = [{ week: w, I: i, icu }];
      const stepW = 0.25;
      const steps = Math.ceil(horizonWeeks / stepW);
      for (let k = 0; k < steps; k++) {
        const dw = Math.min(stepW, SIM_CONFIG.TOTAL_WEEKS - w);
        if (dw <= 0) break;
        const dtDays = dw * SIM_CONFIG.DAYS_PER_WEEK;
        const rates = this.computeRatesAt(w, s, this.interventions);
        const vaxPerDay = rates.vaxPctPerWeek / 100 * N / SIM_CONFIG.DAYS_PER_WEEK;
        const infFlow = rates.betaEff * s * i / N;
        const recFlow = rates.gammaEff * i;
        const vaxFlow = s > 1 ? Math.min(s * 0.25, vaxPerDay * (s / (s + 2500))) : 0;
        s = Math.max(0, s + (-infFlow - vaxFlow) * dtDays);
        i = Math.max(0, i + (infFlow - recFlow) * dtDays);
        const targetIcu = i * SIM_CONFIG.ICU_RATE_OF_INFECTED;
        const alpha = 1 - Math.exp(-dtDays / SIM_CONFIG.ICU_LAG_DAYS);
        icu += (targetIcu - icu) * alpha;
        w += dw;
        pts.push({ week: w, I: i, icu });
      }
      this.forecast = pts;
    }
    getSnapshot() {
      const rates = this.computeRatesAt(this.week, this.S, this.interventions);
      const weeklyStipend = this.rollingRestrictions ? Math.round(SIM_CONFIG.BASE_WEEKLY_STIPEND * SIM_CONFIG.RESTRICTED_STIPEND_FACTOR) : SIM_CONFIG.BASE_WEEKLY_STIPEND;
      return {
        screen: this.screen,
        week: this.week,
        totalWeeks: SIM_CONFIG.TOTAL_WEEKS,
        population: SIM_CONFIG.POPULATION,
        S: this.S,
        I: this.I,
        R: this.R,
        icu: this.icu,
        icuCapacity: SIM_CONFIG.ICU_CAPACITY,
        rt: rates.rt,
        r0Effective: rates.r0Effective,
        betaEff: rates.betaEff,
        gammaEff: rates.gammaEff,
        herdThresholdPct: rates.herdThresholdPct,
        budget: this.budget,
        weeklyStipend,
        weeklySpend: rates.weeklySpend,
        rollingRestrictions: this.rollingRestrictions,
        panic: this.panic,
        socialStrain: rates.socialStrain,
        peakIcu: this.peakIcu,
        overloadWeeks: this.overloadWeeks,
        cumulativeInfected: this.cumulativeInfected,
        interventions: { ...this.interventions },
        activeShocks: rates.shocks,
        upcomingShock: this.getUpcomingShock(this.week),
        history: this.history,
        forecast: this.forecast,
        paused: this.paused,
        speed: this.speed,
        score: this.endReport ? this.endReport.score : this.computeScore(),
        endReport: this.endReport
      };
    }
  };

  // src/ui/dashboardUI.ts
  var DashboardUI = class {
    handlers;
    bannerTimeout = null;
    interventionEls = /* @__PURE__ */ new Map();
    // Cached DOM refs
    valRt = document.getElementById("val-rt");
    badgeRt = document.getElementById("badge-rt");
    kpiRtCard = document.getElementById("kpi-rt-card");
    valWeek = document.getElementById("val-week");
    valIcu = document.getElementById("val-icu");
    kpiIcuCard = document.getElementById("kpi-icu-card");
    valBudget = document.getElementById("val-budget");
    valPanic = document.getElementById("val-panic");
    barPanic = document.getElementById("bar-panic");
    kpiPanicCard = document.getElementById("kpi-panic-card");
    legS = document.getElementById("leg-s");
    legI = document.getElementById("leg-i");
    legR = document.getElementById("leg-r");
    legHerd = document.getElementById("leg-herd");
    rateReadout = document.getElementById("rate-readout");
    btnPlay = document.getElementById("btn-play");
    playIcon = document.getElementById("play-icon");
    playLabel = document.getElementById("play-label");
    btnStep = document.getElementById("btn-step");
    btnReset = document.getElementById("btn-reset");
    btnMute = document.getElementById("btn-mute");
    btnLegend = document.getElementById("btn-legend");
    btnCloseGuide = document.getElementById("btn-close-guide");
    btnStart = document.getElementById("btn-start");
    btnPlayAgain = document.getElementById("btn-play-again");
    speedBtns = Array.from(document.querySelectorAll(".speed-btn"));
    pillRestrictions = document.getElementById("pill-restrictions");
    pillNextEvent = document.getElementById("pill-next-event");
    deckStipend = document.getElementById("deck-stipend");
    valStrain = document.getElementById("val-strain");
    barStrain = document.getElementById("bar-strain");
    eventBanner = document.getElementById("event-banner");
    eventTag = document.getElementById("event-tag");
    eventText = document.getElementById("event-text");
    appShell = document.getElementById("app");
    titleOverlay = document.getElementById("title-overlay");
    guideOverlay = document.getElementById("guide-overlay");
    endOverlay = document.getElementById("end-overlay");
    endEyebrow = document.getElementById("end-eyebrow");
    endTitle = document.getElementById("end-title");
    endSummary = document.getElementById("end-summary");
    endGrade = document.getElementById("end-grade");
    endMetrics = document.getElementById("end-metrics");
    titleHint = document.getElementById("title-hint");
    lastTitleMode = null;
    constructor(handlers) {
      this.handlers = handlers;
      this.buildInterventionDeck();
      this.bindEvents();
      this.updatePointerCopy();
    }
    updatePointerCopy() {
      const isCoarse = window.matchMedia?.("(pointer: coarse)").matches;
      if (isCoarse) {
        this.titleHint.textContent = "Tap interventions to tune Rt \xB7 Tap chart to inspect weeks";
      }
    }
    buildInterventionDeck() {
      const container = document.getElementById("interventions-list");
      container.innerHTML = "";
      for (const cfg of INTERVENTIONS) {
        const card = document.createElement("div");
        card.className = `int-card ${cfg.accentClass}`;
        const top = document.createElement("div");
        top.className = "int-top";
        const name = document.createElement("div");
        name.className = "int-name";
        name.textContent = cfg.name;
        const cost = document.createElement("div");
        cost.className = "int-cost";
        cost.textContent = "$0/wk";
        top.append(name, cost);
        const effect = document.createElement("div");
        effect.className = "int-effect";
        effect.textContent = cfg.tiers[0].summary;
        const tierRow = document.createElement("div");
        tierRow.className = "tier-row";
        tierRow.style.gridTemplateColumns = `repeat(${cfg.tiers.length}, minmax(0, 1fr))`;
        const buttons = [];
        for (const tier of cfg.tiers) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `tier-btn${tier.level === 0 ? " selected" : ""}`;
          btn.textContent = tier.label;
          btn.title = `${tier.label} ($${tier.costPerWeek}k/wk): ${tier.summary}`;
          btn.addEventListener("click", () => {
            this.handlers.onSetIntervention(cfg.id, tier.level);
          });
          tierRow.appendChild(btn);
          buttons.push(btn);
        }
        card.append(top, effect, tierRow);
        container.appendChild(card);
        this.interventionEls.set(cfg.id, { card, cost, effect, buttons });
      }
    }
    bindEvents() {
      this.btnStart.addEventListener("click", () => this.handlers.onStart());
      this.btnPlayAgain.addEventListener("click", () => this.handlers.onReset());
      this.btnPlay.addEventListener("click", () => this.handlers.onPlayToggle());
      this.btnStep.addEventListener("click", () => this.handlers.onStepWeek());
      this.btnReset.addEventListener("click", () => this.handlers.onReset());
      this.btnMute.addEventListener("click", () => this.handlers.onToggleMute());
      this.btnLegend.addEventListener("click", () => {
        this.guideOverlay.classList.remove("hidden");
      });
      this.btnCloseGuide.addEventListener("click", () => {
        this.guideOverlay.classList.add("hidden");
      });
      this.guideOverlay.addEventListener("click", (e) => {
        if (e.target === this.guideOverlay) {
          this.guideOverlay.classList.add("hidden");
        }
      });
      for (const btn of this.speedBtns) {
        btn.addEventListener("click", () => {
          const spd = Number(btn.dataset.speed);
          this.handlers.onSpeedChange(spd);
        });
      }
    }
    showBanner(tag, text, tone = "warn") {
      this.eventTag.textContent = tag;
      this.eventText.textContent = text;
      this.eventBanner.classList.remove("hidden", "danger", "info");
      if (tone === "danger") this.eventBanner.classList.add("danger");
      if (tone === "info") this.eventBanner.classList.add("info");
      if (this.bannerTimeout !== null) {
        window.clearTimeout(this.bannerTimeout);
      }
      this.bannerTimeout = window.setTimeout(() => {
        this.eventBanner.classList.add("hidden");
        this.bannerTimeout = null;
      }, 5200);
    }
    setMutedLabel(muted) {
      this.btnMute.textContent = muted ? "SFX OFF" : "SFX ON";
    }
    render(snap) {
      const isTitle = snap.screen === "title";
      if (this.lastTitleMode !== isTitle) {
        this.lastTitleMode = isTitle;
        this.appShell.classList.toggle("title-mode", isTitle);
        window.dispatchEvent(new Event("resize"));
      }
      this.titleOverlay.classList.toggle("hidden", !isTitle);
      this.endOverlay.classList.toggle("hidden", snap.screen !== "gameover");
      this.valRt.textContent = snap.rt.toFixed(2);
      const shrinking = snap.rt < 1;
      this.badgeRt.textContent = shrinking ? "CONTAINING" : "GROWING";
      this.badgeRt.className = `rt-badge ${shrinking ? "shrinking" : "growing"}`;
      this.kpiRtCard.classList.toggle("alert-danger", snap.rt >= 1.6);
      this.valWeek.textContent = `${snap.week.toFixed(1)} / ${snap.totalWeeks}`;
      const icuRounded = Math.round(snap.icu);
      this.valIcu.textContent = `${icuRounded} / ${snap.icuCapacity}`;
      this.kpiIcuCard.classList.toggle("alert-danger", snap.rollingRestrictions);
      this.kpiIcuCard.classList.toggle(
        "alert-warn",
        !snap.rollingRestrictions && snap.icu >= snap.icuCapacity * 0.78
      );
      const net = snap.weeklyStipend - snap.weeklySpend;
      const netSign = net >= 0 ? "+" : "";
      this.valBudget.innerHTML = `$${Math.round(snap.budget)}k <small>(${netSign}$${net}k/w)</small>`;
      this.kpiBudgetCardWarning(snap.budget < 18 && net < 0);
      const panicPct = Math.round(snap.panic);
      this.valPanic.textContent = `${panicPct}%`;
      this.barPanic.style.width = `${panicPct}%`;
      this.barPanic.style.background = panicPct >= 70 ? "#ef4444" : panicPct >= 40 ? "#f59e0b" : "#22c55e";
      this.kpiPanicCard.classList.toggle("alert-danger", panicPct >= 75);
      this.kpiPanicCard.classList.toggle("alert-warn", panicPct >= 45 && panicPct < 75);
      const N = snap.population;
      this.legS.textContent = `${(snap.S / N * 100).toFixed(1)}%`;
      this.legI.textContent = `${(snap.I / N * 100).toFixed(1)}%`;
      this.legR.textContent = `${(snap.R / N * 100).toFixed(1)}%`;
      this.legHerd.textContent = `${Math.round(snap.herdThresholdPct)}%`;
      this.rateReadout.textContent = `\u03B2=${snap.betaEff.toFixed(3)} \xB7 \u03B3=${snap.gammaEff.toFixed(3)} \xB7 R\u2080eff=${snap.r0Effective.toFixed(2)}`;
      this.playIcon.textContent = snap.paused ? "\u25B6" : "\u275A\u275A";
      this.playLabel.textContent = snap.paused ? "PLAY" : "PAUSE";
      this.btnPlay.classList.toggle("running", !snap.paused);
      for (const btn of this.speedBtns) {
        btn.classList.toggle("active", Number(btn.dataset.speed) === snap.speed);
      }
      if (snap.rollingRestrictions) {
        this.pillRestrictions.textContent = "RESTRICTIONS (-35%)";
        this.pillRestrictions.className = "status-pill restricted";
        this.deckStipend.textContent = `+$${snap.weeklyStipend}k/wk (-35%)`;
        this.deckStipend.classList.add("cut");
      } else {
        this.pillRestrictions.textContent = "ECONOMY: NORMAL";
        this.pillRestrictions.className = "status-pill";
        this.deckStipend.textContent = `+$${snap.weeklyStipend}k/wk`;
        this.deckStipend.classList.remove("cut");
      }
      if (snap.activeShocks.length > 0) {
        const sh = snap.activeShocks[0];
        const rem = Math.max(0.1, sh.startWeek + sh.durationWeeks - snap.week);
        this.pillNextEvent.textContent = `${sh.shortLabel} (${rem.toFixed(1)}w)`;
        this.pillNextEvent.className = "status-pill shock-soon";
      } else if (snap.upcomingShock) {
        const dist = snap.upcomingShock.startWeek - snap.week;
        this.pillNextEvent.textContent = `NEXT: ${snap.upcomingShock.shortLabel} (W${snap.upcomingShock.startWeek})`;
        this.pillNextEvent.className = `status-pill${dist <= 1.5 ? " shock-soon" : ""}`;
      } else {
        this.pillNextEvent.textContent = "NO FURTHER SHOCKS";
        this.pillNextEvent.className = "status-pill";
      }
      for (const cfg of INTERVENTIONS) {
        const el = this.interventionEls.get(cfg.id);
        if (!el) continue;
        const lvl = snap.interventions[cfg.id];
        const tier = cfg.tiers[lvl];
        el.card.classList.toggle("active", lvl > 0);
        el.cost.textContent = `$${tier.costPerWeek}k/wk`;
        el.effect.textContent = tier.summary;
        el.buttons.forEach((b, idx) => {
          b.classList.toggle("selected", idx === lvl);
        });
      }
      this.valStrain.textContent = `${snap.socialStrain} / 100`;
      this.barStrain.style.width = `${snap.socialStrain}%`;
      this.barStrain.style.background = snap.socialStrain >= 40 ? "#ef4444" : snap.socialStrain >= 22 ? "#f59e0b" : "#2dd4bf";
      if (snap.screen === "gameover" && snap.endReport) {
        this.renderEndReport(snap.endReport);
      }
    }
    kpiBudgetCardWarning(low) {
      const card = document.getElementById("kpi-budget-card");
      card.classList.toggle("alert-warn", low);
    }
    renderEndReport(rep) {
      this.endEyebrow.textContent = rep.outcome === "collapsed" ? "EMERGENCY INTERVENTION" : rep.outcome === "contained" ? "EARLY CONTAINMENT ACHIEVED" : "26-WEEK SEASON COMPLETE";
      this.endTitle.textContent = rep.title;
      this.endSummary.textContent = rep.summary;
      this.endGrade.textContent = rep.grade;
      this.endGrade.className = "grade-badge";
      if (rep.grade === "F" || rep.grade === "D") {
        this.endGrade.classList.add("grade-bad");
      } else if (rep.grade === "C" || rep.grade === "B") {
        this.endGrade.classList.add("grade-mid");
      }
      this.endMetrics.innerHTML = `
      <div class="end-metric">
        <div class="end-metric-label">FINAL SCORE</div>
        <div class="end-metric-val">${rep.score} / 100</div>
      </div>
      <div class="end-metric">
        <div class="end-metric-label">PEAK ICU DEMAND</div>
        <div class="end-metric-val">${rep.peakIcu} / 160</div>
      </div>
      <div class="end-metric">
        <div class="end-metric-label">OVERLOAD WEEKS</div>
        <div class="end-metric-val">${rep.overloadWeeks} wks</div>
      </div>
      <div class="end-metric">
        <div class="end-metric-label">FINAL IMMUNITY</div>
        <div class="end-metric-val">${rep.finalImmunePct}%</div>
      </div>
      <div class="end-metric">
        <div class="end-metric-label">TOTAL INFECTED</div>
        <div class="end-metric-val">${rep.totalInfectedPct}%</div>
      </div>
      <div class="end-metric">
        <div class="end-metric-label">FINAL PANIC</div>
        <div class="end-metric-val">${rep.finalPanic}%</div>
      </div>
    `;
    }
  };

  // src/main.ts
  function bootstrap() {
    const canvas = document.getElementById("sim-canvas");
    if (!canvas) throw new Error("Missing #sim-canvas");
    const audio = new ConsoleAudio();
    const chart = new DashboardChartRenderer(canvas);
    let ui;
    const sim = new SirSimulation({
      onShockStart: (shock) => {
        audio.playAlert();
        ui.showBanner(shock.shortLabel, `${shock.name}: ${shock.description}`, "warn");
      },
      onIcuBreach: (icu) => {
        audio.playWarning();
        ui.showBanner(
          "ICU OVERLOAD",
          `ICU demand hit ${Math.round(icu)}/160 beds! Rolling economic restrictions (-35% stipend) active.`,
          "danger"
        );
      },
      onBudgetTrim: (msg) => {
        audio.playWarning();
        ui.showBanner("BUDGET", msg, "info");
      },
      onSeasonEnd: (report) => {
        audio.playEnd(report.outcome !== "collapsed");
      }
    });
    const handleStart = () => {
      void audio.unlockAndStart();
      audio.playClick();
      sim.start();
      syncUI();
    };
    const handleReset = () => {
      void audio.unlockAndStart();
      audio.playClick();
      sim.reset("playing");
      syncUI();
    };
    ui = new DashboardUI({
      onStart: handleStart,
      onPlayToggle: () => {
        void audio.unlockAndStart();
        audio.playClick();
        sim.togglePaused();
        syncUI();
      },
      onStepWeek: () => {
        void audio.unlockAndStart();
        audio.playClick();
        sim.stepOneWeek();
        syncUI();
      },
      onSpeedChange: (spd) => {
        void audio.unlockAndStart();
        audio.playClick();
        sim.setSpeed(spd);
        syncUI();
      },
      onReset: handleReset,
      onToggleMute: () => {
        const muted = audio.toggleMute();
        ui.setMutedLabel(muted);
      },
      onSetIntervention: (id, level) => {
        void audio.unlockAndStart();
        const prev = sim.getSnapshot().interventions[id];
        if (sim.setIntervention(id, level)) {
          audio.playToggle(level > prev);
          syncUI();
        }
      }
    });
    ui.setMutedLabel(audio.isMuted());
    const unlockOnce = () => {
      void audio.unlockAndStart();
      window.removeEventListener("pointerdown", unlockOnce);
      window.removeEventListener("keydown", unlockOnce);
    };
    window.addEventListener("pointerdown", unlockOnce, { passive: true });
    window.addEventListener("keydown", unlockOnce, { passive: true });
    window.addEventListener("keydown", (e) => {
      if (e.repeat) return;
      const snap = sim.getSnapshot();
      if (snap.screen === "title" && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        handleStart();
        return;
      }
      if (e.code === "Space" && snap.screen === "playing") {
        e.preventDefault();
        audio.playClick();
        sim.togglePaused();
        syncUI();
      } else if (e.code === "KeyN" && snap.screen === "playing") {
        audio.playClick();
        sim.stepOneWeek();
        syncUI();
      } else if (e.code === "Digit1") {
        sim.setSpeed(1);
        syncUI();
      } else if (e.code === "Digit2") {
        sim.setSpeed(2);
        syncUI();
      } else if (e.code === "Digit3" || e.code === "Digit4") {
        sim.setSpeed(4);
        syncUI();
      } else if (e.code === "KeyR" && snap.screen !== "title") {
        handleReset();
      } else if (e.code === "KeyM") {
        const muted = audio.toggleMute();
        ui.setMutedLabel(muted);
      }
    });
    let prevGpButtons = [];
    function pollGamepad() {
      const pads = navigator.getGamepads?.();
      if (!pads) return;
      const gp = pads[0];
      if (!gp) return;
      const pressed = (idx) => Boolean(gp.buttons[idx]?.pressed && !prevGpButtons[idx]);
      const snap = sim.getSnapshot();
      if (pressed(0)) {
        if (snap.screen === "title") handleStart();
        else if (snap.screen === "gameover") handleReset();
        else {
          sim.togglePaused();
          syncUI();
        }
      }
      if (pressed(2) && snap.screen === "playing") {
        sim.stepOneWeek();
        syncUI();
      }
      if (pressed(4)) {
        sim.setSpeed(snap.speed === 4 ? 2 : 1);
        syncUI();
      }
      if (pressed(5)) {
        sim.setSpeed(snap.speed === 1 ? 2 : 4);
        syncUI();
      }
      prevGpButtons = gp.buttons.map((b) => b.pressed);
    }
    const gameHandle = {
      state: {
        screen: "title",
        score: 100,
        lives: 3,
        week: 0,
        rt: 2.2,
        icu: 4,
        budget: 75,
        panic: 8,
        paused: false,
        player: { x: 0, y: 0 }
      },
      sim(seconds) {
        sim.update(seconds);
        syncUI();
      },
      pause() {
        sim.setPaused(true);
        syncUI();
      },
      resume() {
        sim.setPaused(false);
        syncUI();
      },
      stepWeek() {
        sim.stepOneWeek();
        syncUI();
      },
      setIntervention(id, level) {
        sim.setIntervention(id, level);
        syncUI();
      },
      start: handleStart,
      reset: handleReset
    };
    window.game = gameHandle;
    function syncStateHandle() {
      const s = sim.getSnapshot();
      gameHandle.state.screen = s.screen;
      gameHandle.state.score = s.score;
      gameHandle.state.lives = Math.max(0, Math.ceil((100 - s.panic) / 34));
      gameHandle.state.week = Number(s.week.toFixed(2));
      gameHandle.state.rt = Number(s.rt.toFixed(2));
      gameHandle.state.icu = Math.round(s.icu);
      gameHandle.state.budget = Math.round(s.budget);
      gameHandle.state.panic = Math.round(s.panic);
      gameHandle.state.paused = s.paused;
    }
    function syncUI() {
      const snap = sim.getSnapshot();
      ui.render(snap);
      syncStateHandle();
    }
    const onResize = () => {
      chart.resize();
      chart.render(sim.getSnapshot(), 0);
    };
    window.addEventListener("resize", onResize);
    chart.resize();
    syncUI();
    document.fonts?.ready.then(() => {
      chart.resize();
      chart.render(sim.getSnapshot(), 0);
    });
    let lastTs = performance.now();
    let uiAccum = 0;
    function frame(ts) {
      const rawDt = (ts - lastTs) / 1e3;
      lastTs = ts;
      const dt = Math.min(0.1, Math.max(0, rawDt));
      pollGamepad();
      sim.update(dt);
      const snap = sim.getSnapshot();
      chart.render(snap, dt);
      uiAccum += dt;
      if (uiAccum >= 0.08 || snap.screen === "gameover") {
        uiAccum = 0;
        ui.render(snap);
        syncStateHandle();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvc2ltL2NvbmZpZy50cyIsICIuLi9zcmMvcmVuZGVyL2NoYXJ0Q2FudmFzLnRzIiwgIi4uL3NyYy9zaW0vc2lyTW9kZWwudHMiLCAiLi4vc3JjL3VpL2Rhc2hib2FyZFVJLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmNvbnN0IFRSQUNLUyA9IHtcbiAgYmdtOiAnYXNzZXRzL2F1ZGlvL2JnbV9jb25zb2xlLm1wMycsXG4gIGNsaWNrOiAnYXNzZXRzL2F1ZGlvL3NmeF9jbGljay53YXYnLFxuICB0b2dnbGVPbjogJ2Fzc2V0cy9hdWRpby9zZnhfdG9nZ2xlX29uLndhdicsXG4gIHRvZ2dsZU9mZjogJ2Fzc2V0cy9hdWRpby9zZnhfdG9nZ2xlX29mZi53YXYnLFxuICBhbGVydDogJ2Fzc2V0cy9hdWRpby9zZnhfYWxlcnQud2F2JyxcbiAgd2FybmluZzogJ2Fzc2V0cy9hdWRpby9zZnhfd2FybmluZy53YXYnLFxuICBzdWNjZXNzOiAnYXNzZXRzL2F1ZGlvL3NmeF9zdWNjZXNzLndhdicsXG4gIGdhbWVvdmVyOiAnYXNzZXRzL2F1ZGlvL3NmeF9nYW1lb3Zlci53YXYnLFxufSBhcyBjb25zdDtcblxuZXhwb3J0IGNsYXNzIENvbnNvbGVBdWRpbyB7XG4gIHByaXZhdGUgbWdyOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubWdyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjI4LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjU1LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdvdXRicmVha19jb25zb2xlX211dGVkJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogNTUsXG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgdW5sb2NrQW5kU3RhcnQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5tZ3IudW5sb2NrKCk7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkge1xuICAgICAgdGhpcy5sb2FkZWQgPSB0cnVlO1xuICAgICAgYXdhaXQgdGhpcy5tZ3IubG9hZChUUkFDS1MpO1xuICAgIH1cbiAgICBpZiAoIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMubWdyLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjI4LCBmYWRlTXM6IDYwMCB9KTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5tZ3IuaXNNdXRlZCgpO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgdGhpcy5tZ3IudW5sb2NrKCk7XG4gICAgY29uc3QgbXV0ZWQgPSB0aGlzLm1nci50b2dnbGVNdXRlKCk7XG4gICAgaWYgKCFtdXRlZCAmJiAhdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB2b2lkIHRoaXMudW5sb2NrQW5kU3RhcnQoKTtcbiAgICB9XG4gICAgcmV0dXJuIG11dGVkO1xuICB9XG5cbiAgcHVibGljIHBsYXlDbGljaygpOiB2b2lkIHtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCdjbGljaycsIHsgdm9sdW1lOiAwLjUsIGppdHRlcjogMC4wNCB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5VG9nZ2xlKHVwOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IucGxheVNmeCh1cCA/ICd0b2dnbGVPbicgOiAndG9nZ2xlT2ZmJywgeyB2b2x1bWU6IDAuNTUsIGppdHRlcjogMC4wMyB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5QWxlcnQoKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IucGxheVNmeCgnYWxlcnQnLCB7IHZvbHVtZTogMC42NSB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5V2FybmluZygpOiB2b2lkIHtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCd3YXJuaW5nJywgeyB2b2x1bWU6IDAuNjUgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheUVuZCh2aWN0b3J5OiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IucGxheVNmeCh2aWN0b3J5ID8gJ3N1Y2Nlc3MnIDogJ2dhbWVvdmVyJywgeyB2b2x1bWU6IDAuNyB9KTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgRXZlbnRTaG9jaywgSW50ZXJ2ZW50aW9uQ29uZmlnIH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgU0lNX0NPTkZJRyA9IHtcbiAgUE9QVUxBVElPTjogMTAwXzAwMCxcbiAgVE9UQUxfV0VFS1M6IDI2LFxuICBEQVlTX1BFUl9XRUVLOiA3LFxuICBTVUJTVEVQU19QRVJfREFZOiA0LFxuXG4gIC8vIEJhc2UgcGF0aG9nZW46IE5vdmVsIFNlYXNvbmFsIEZsdSAoXCJINE4yIElzbGFuZCBTdHJhaW5cIilcbiAgQkFTRV9SMDogMi40MCxcbiAgQkFTRV9JTkZFQ1RJT1VTX0RBWVM6IDcuMCwgLy8gZ2FtbWEwID0gMS83IFx1MjI0OCAwLjE0Mjg2L2RheVxuICBJTklUSUFMX0lORkVDVEVEOiAyMjAsXG4gIElOSVRJQUxfSU1NVU5FOiA4XzAwMCwgLy8gOCUgcHJpb3IgY3Jvc3MtaW1tdW5pdHlcblxuICAvLyBIb3NwaXRhbCAvIElDVSBtb2RlbFxuICBJQ1VfQ0FQQUNJVFk6IDE2MCxcbiAgSUNVX1JBVEVfT0ZfSU5GRUNURUQ6IDAuMDE4NSwgLy8gfjEuODUlIG9mIGFjdGl2ZSBpbmZlY3RlZCByZXF1aXJlIElDVSBjYXJlXG4gIElDVV9MQUdfREFZUzogNC4wLCAvLyBleHBvbmVudGlhbCBzbW9vdGhpbmcgbGFnIGluIGRheXNcblxuICAvLyBFY29ub215ICYgQ2l2aWMgcGFyYW1ldGVyc1xuICBTVEFSVElOR19CVURHRVQ6IDc1LCAvLyAkNzVrIHJlc2VydmVcbiAgTUFYX0JVREdFVDogMTgwLCAvLyAkMTgwayBjYXBcbiAgQkFTRV9XRUVLTFlfU1RJUEVORDogNDYsIC8vICQ0Nmsvd2VlayBub3JtYWwgZWNvbm9teVxuICBSRVNUUklDVEVEX1NUSVBFTkRfRkFDVE9SOiAwLjY1LCAvLyAzNSUgZHJvcCBkdXJpbmcgcm9sbGluZyBlY29ub21pYyByZXN0cmljdGlvbnNcblxuICAvLyBGYWlsdXJlIHRocmVzaG9sZHNcbiAgTUFYX09WRVJMT0FEX1dFRUtTOiA2LjUsIC8vIHByb2xvbmdlZCBJQ1UgY29sbGFwc2UgdHJpZ2dlcnMgZW1lcmdlbmN5IHRha2VvdmVyXG4gIEVBUkxZX0NPTlRBSU5fV0VFSzogMTIsXG4gIEVBUkxZX0NPTlRBSU5fSU5GRUNURUQ6IDIwLFxuXG4gIC8vIFJlYWwtdGltZSBwYWNpbmc6IGF0IDF4IHNwZWVkLCAxIHNpbXVsYXRlZCB3ZWVrIHRha2VzIDQuMCByZWFsIHNlY29uZHNcbiAgV0VFS1NfUEVSX1JFQUxfU0VDT05EXzFYOiAwLjI1LFxufSBhcyBjb25zdDtcblxuZXhwb3J0IGNvbnN0IElOVEVSVkVOVElPTlM6IEludGVydmVudGlvbkNvbmZpZ1tdID0gW1xuICB7XG4gICAgaWQ6ICd2YWNjaW5hdGlvbicsXG4gICAgbmFtZTogJ1ZhY2NpbmF0aW9uIERyaXZlcycsXG4gICAgYWNjZW50Q2xhc3M6ICdhY2NlbnQtdmF4JyxcbiAgICB0aWVyczogW1xuICAgICAge1xuICAgICAgICBsZXZlbDogMCxcbiAgICAgICAgbGFiZWw6ICdPZmYnLFxuICAgICAgICBjb3N0UGVyV2VlazogMCxcbiAgICAgICAgc29jaWFsU3RyYWluOiAwLFxuICAgICAgICBiZXRhTXVsdGlwbGllcjogMS4wLFxuICAgICAgICBnYW1tYU11bHRpcGxpZXI6IDEuMCxcbiAgICAgICAgdmF4UGN0UGVyV2VlazogMCxcbiAgICAgICAgc3VtbWFyeTogJ05vIGFjdGl2ZSBjYW1wYWlnbi4gSW1tdW5pdHkgb25seSBncm93cyB2aWEgaW5mZWN0aW9uLicsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBsZXZlbDogMSxcbiAgICAgICAgbGFiZWw6ICdDbGluaWNzJyxcbiAgICAgICAgY29zdFBlcldlZWs6IDE0LFxuICAgICAgICBzb2NpYWxTdHJhaW46IDAsXG4gICAgICAgIGJldGFNdWx0aXBsaWVyOiAxLjAsXG4gICAgICAgIGdhbW1hTXVsdGlwbGllcjogMS4wLFxuICAgICAgICB2YXhQY3RQZXJXZWVrOiAxLjEsXG4gICAgICAgIHN1bW1hcnk6ICdTaGlmdHMgKzEuMSUgU3VzY2VwdGlibGUgXHUyMTkyIEltbXVuZS93ay4gQ2FsbXMgcHVibGljIHBhbmljLicsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBsZXZlbDogMixcbiAgICAgICAgbGFiZWw6ICdIdWJzJyxcbiAgICAgICAgY29zdFBlcldlZWs6IDI4LFxuICAgICAgICBzb2NpYWxTdHJhaW46IDIsXG4gICAgICAgIGJldGFNdWx0aXBsaWVyOiAxLjAsXG4gICAgICAgIGdhbW1hTXVsdGlwbGllcjogMS4wLFxuICAgICAgICB2YXhQY3RQZXJXZWVrOiAyLjMsXG4gICAgICAgIHN1bW1hcnk6ICdTaGlmdHMgKzIuMyUgU3VzY2VwdGlibGUgXHUyMTkyIEltbXVuZS93ay4gU3Ryb25nIGhlcmQgYnVpbGR1cC4nLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgbGV2ZWw6IDMsXG4gICAgICAgIGxhYmVsOiAnQmxpdHonLFxuICAgICAgICBjb3N0UGVyV2VlazogNDIsXG4gICAgICAgIHNvY2lhbFN0cmFpbjogNCxcbiAgICAgICAgYmV0YU11bHRpcGxpZXI6IDEuMCxcbiAgICAgICAgZ2FtbWFNdWx0aXBsaWVyOiAxLjAsXG4gICAgICAgIHZheFBjdFBlcldlZWs6IDMuNixcbiAgICAgICAgc3VtbWFyeTogJ1NoaWZ0cyArMy42JSBTdXNjZXB0aWJsZSBcdTIxOTIgSW1tdW5lL3drLiBSYXBpZCBoZXJkIGltbXVuaXR5LicsXG4gICAgICB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ3ZlbnRpbGF0aW9uJyxcbiAgICBuYW1lOiAnVmVudGlsYXRpb24gVXBncmFkZXMnLFxuICAgIGFjY2VudENsYXNzOiAnYWNjZW50LXZlbnQnLFxuICAgIHRpZXJzOiBbXG4gICAgICB7XG4gICAgICAgIGxldmVsOiAwLFxuICAgICAgICBsYWJlbDogJ1N0YW5kYXJkJyxcbiAgICAgICAgY29zdFBlcldlZWs6IDAsXG4gICAgICAgIHNvY2lhbFN0cmFpbjogMCxcbiAgICAgICAgYmV0YU11bHRpcGxpZXI6IDEuMCxcbiAgICAgICAgZ2FtbWFNdWx0aXBsaWVyOiAxLjAsXG4gICAgICAgIHZheFBjdFBlcldlZWs6IDAsXG4gICAgICAgIHN1bW1hcnk6ICdCYXNlbGluZSBpbmRvb3IgYWlyZmxvdyBpbiBzY2hvb2xzLCB0cmFuc2l0LCBhbmQgb2ZmaWNlcy4nLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgbGV2ZWw6IDEsXG4gICAgICAgIGxhYmVsOiAnSEVQQScsXG4gICAgICAgIGNvc3RQZXJXZWVrOiAxMixcbiAgICAgICAgc29jaWFsU3RyYWluOiAwLFxuICAgICAgICBiZXRhTXVsdGlwbGllcjogMC44MyxcbiAgICAgICAgZ2FtbWFNdWx0aXBsaWVyOiAxLjAsXG4gICAgICAgIHZheFBjdFBlcldlZWs6IDAsXG4gICAgICAgIHN1bW1hcnk6ICdDdXRzIGluZG9vciB0cmFuc21pc3Npb24gXHUwM0IyIGJ5IDE3JSB3aXRoIHplcm8gc29jaWFsIHN0cmFpbi4nLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgbGV2ZWw6IDIsXG4gICAgICAgIGxhYmVsOiAnQ2l2aWMgQWlyJyxcbiAgICAgICAgY29zdFBlcldlZWs6IDI0LFxuICAgICAgICBzb2NpYWxTdHJhaW46IDAsXG4gICAgICAgIGJldGFNdWx0aXBsaWVyOiAwLjcwLFxuICAgICAgICBnYW1tYU11bHRpcGxpZXI6IDEuMCxcbiAgICAgICAgdmF4UGN0UGVyV2VlazogMCxcbiAgICAgICAgc3VtbWFyeTogJ0N1dHMgaW5kb29yIHRyYW5zbWlzc2lvbiBcdTAzQjIgYnkgMzAlIHdpdGggemVybyBzb2NpYWwgc3RyYWluLicsXG4gICAgICB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ3Rlc3RpbmcnLFxuICAgIG5hbWU6ICdSYXBpZCBUZXN0aW5nICYgSXNvbGF0aW9uJyxcbiAgICBhY2NlbnRDbGFzczogJ2FjY2VudC10ZXN0JyxcbiAgICB0aWVyczogW1xuICAgICAge1xuICAgICAgICBsZXZlbDogMCxcbiAgICAgICAgbGFiZWw6ICdCYXNlbGluZScsXG4gICAgICAgIGNvc3RQZXJXZWVrOiAwLFxuICAgICAgICBzb2NpYWxTdHJhaW46IDAsXG4gICAgICAgIGJldGFNdWx0aXBsaWVyOiAxLjAsXG4gICAgICAgIGdhbW1hTXVsdGlwbGllcjogMS4wLFxuICAgICAgICB2YXhQY3RQZXJXZWVrOiAwLFxuICAgICAgICBzdW1tYXJ5OiAnU3ltcHRvbWF0aWMgY2xpbmljIHRlc3Rpbmcgb25seSAoNy4wLWRheSBpbmZlY3Rpb3VzIHBlcmlvZCkuJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGxldmVsOiAxLFxuICAgICAgICBsYWJlbDogJ1RhcmdldGVkJyxcbiAgICAgICAgY29zdFBlcldlZWs6IDExLFxuICAgICAgICBzb2NpYWxTdHJhaW46IDYsXG4gICAgICAgIGJldGFNdWx0aXBsaWVyOiAxLjAsXG4gICAgICAgIGdhbW1hTXVsdGlwbGllcjogMS4yNCxcbiAgICAgICAgdmF4UGN0UGVyV2VlazogMCxcbiAgICAgICAgc3VtbWFyeTogJ0Jvb3N0cyBpc29sYXRpb24gcmF0ZSBcdTAzQjMgKzI0JSAoc2hvcnRlbnMgc3ByZWFkIHdpbmRvdykuJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGxldmVsOiAyLFxuICAgICAgICBsYWJlbDogJ1VuaXZlcnNhbCcsXG4gICAgICAgIGNvc3RQZXJXZWVrOiAyMyxcbiAgICAgICAgc29jaWFsU3RyYWluOiAxNCxcbiAgICAgICAgYmV0YU11bHRpcGxpZXI6IDEuMCxcbiAgICAgICAgZ2FtbWFNdWx0aXBsaWVyOiAxLjQ4LFxuICAgICAgICB2YXhQY3RQZXJXZWVrOiAwLFxuICAgICAgICBzdW1tYXJ5OiAnQm9vc3RzIGlzb2xhdGlvbiByYXRlIFx1MDNCMyArNDglLiBGYXN0IG91dGJyZWFrIGJyYWtpbmcuJyxcbiAgICAgIH0sXG4gICAgXSxcbiAgfSxcbiAge1xuICAgIGlkOiAnbWFza2luZycsXG4gICAgbmFtZTogJ01hc2tpbmcgJiBEaXN0YW5jaW5nJyxcbiAgICBhY2NlbnRDbGFzczogJ2FjY2VudC1tYXNrJyxcbiAgICB0aWVyczogW1xuICAgICAge1xuICAgICAgICBsZXZlbDogMCxcbiAgICAgICAgbGFiZWw6ICdBZHZpc29yeScsXG4gICAgICAgIGNvc3RQZXJXZWVrOiAwLFxuICAgICAgICBzb2NpYWxTdHJhaW46IDAsXG4gICAgICAgIGJldGFNdWx0aXBsaWVyOiAxLjAsXG4gICAgICAgIGdhbW1hTXVsdGlwbGllcjogMS4wLFxuICAgICAgICB2YXhQY3RQZXJXZWVrOiAwLFxuICAgICAgICBzdW1tYXJ5OiAnVm9sdW50YXJ5IGd1aWRhbmNlIG9ubHkuIFplcm8gc29jaWFsIGZhdGlndWUuJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGxldmVsOiAxLFxuICAgICAgICBsYWJlbDogJ01hc2tzJyxcbiAgICAgICAgY29zdFBlcldlZWs6IDQsXG4gICAgICAgIHNvY2lhbFN0cmFpbjogMTAsXG4gICAgICAgIGJldGFNdWx0aXBsaWVyOiAwLjg1LFxuICAgICAgICBnYW1tYU11bHRpcGxpZXI6IDEuMCxcbiAgICAgICAgdmF4UGN0UGVyV2VlazogMCxcbiAgICAgICAgc3VtbWFyeTogJ0N1dHMgY29udGFjdCByYXRlIFx1MDNCMiBieSAxNSUgYXQgbG93IGJ1ZGdldCAmIG1pbGQgc3RyYWluLicsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBsZXZlbDogMixcbiAgICAgICAgbGFiZWw6ICdDYXBzJyxcbiAgICAgICAgY29zdFBlcldlZWs6IDEwLFxuICAgICAgICBzb2NpYWxTdHJhaW46IDI0LFxuICAgICAgICBiZXRhTXVsdGlwbGllcjogMC43MixcbiAgICAgICAgZ2FtbWFNdWx0aXBsaWVyOiAxLjAsXG4gICAgICAgIHZheFBjdFBlcldlZWs6IDAsXG4gICAgICAgIHN1bW1hcnk6ICdDdXRzIFx1MDNCMiBieSAyOCUuIFJhaXNlcyBwdWJsaWMgZmF0aWd1ZSBpZiBrZXB0IG9uIGxvbmcuJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGxldmVsOiAzLFxuICAgICAgICBsYWJlbDogJ1N0cmljdCcsXG4gICAgICAgIGNvc3RQZXJXZWVrOiAxNixcbiAgICAgICAgc29jaWFsU3RyYWluOiA0MCxcbiAgICAgICAgYmV0YU11bHRpcGxpZXI6IDAuNTYsXG4gICAgICAgIGdhbW1hTXVsdGlwbGllcjogMS4wLFxuICAgICAgICB2YXhQY3RQZXJXZWVrOiAwLFxuICAgICAgICBzdW1tYXJ5OiAnRW1lcmdlbmN5IC00NCUgXHUwM0IyIGJyYWtlLiBIZWF2eSBzb2NpYWwgc3RyYWluICYgcGFuaWMgcmlzay4nLFxuICAgICAgfSxcbiAgICBdLFxuICB9LFxuXTtcblxuZXhwb3J0IGNvbnN0IEVWRU5UX1NIT0NLUzogRXZlbnRTaG9ja1tdID0gW1xuICB7XG4gICAgaWQ6ICdzY2hvb2xfYXV0dW1uJyxcbiAgICBuYW1lOiAnQXV0dW1uIFNjaG9vbCBUZXJtIFJlb3BlbnMnLFxuICAgIHNob3J0TGFiZWw6ICdTQ0hPT0wgVEVSTScsXG4gICAgc3RhcnRXZWVrOiA0LFxuICAgIGR1cmF0aW9uV2Vla3M6IDQsXG4gICAgYmV0YU11bHRpcGxpZXI6IDEuMjgsXG4gICAgZGVzY3JpcHRpb246ICdJbmRvb3IgY2xhc3Nyb29tIGNyb3dkaW5nICYgZHJvcGxldCBzcHJlYWQgc3Bpa2VzIGNvbnRhY3QgcmF0ZSArMjglIGZvciA0IHdlZWtzLicsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2ZlcnJ5X2Zlc3RpdmFsJyxcbiAgICBuYW1lOiAnSGFyYm9yIEZlc3RpdmFsICYgRmVycnkgU3VyZ2UnLFxuICAgIHNob3J0TGFiZWw6ICdGRVJSWSBTVVJHRScsXG4gICAgc3RhcnRXZWVrOiAxMCxcbiAgICBkdXJhdGlvbldlZWtzOiAzLFxuICAgIGJldGFNdWx0aXBsaWVyOiAxLjE4LFxuICAgIGltcG9ydGVkQ2FzZXM6IDM0MCxcbiAgICBkZXNjcmlwdGlvbjogJ1JlZ2lvbmFsIHZpc2l0b3JzIGltcG9ydCArMzQwIGNhc2VzIGFuZCBsaWZ0IGNvbnRhY3QgcmF0ZSArMTglIGZvciAzIHdlZWtzLicsXG4gIH0sXG4gIHtcbiAgICBpZDogJ3dpbnRlcl9mcm9udCcsXG4gICAgbmFtZTogJ1dpbnRlciBDb2xkIEZyb250JyxcbiAgICBzaG9ydExhYmVsOiAnV0lOVEVSIEZST05UJyxcbiAgICBzdGFydFdlZWs6IDE1LFxuICAgIGR1cmF0aW9uV2Vla3M6IDQsXG4gICAgYmV0YU11bHRpcGxpZXI6IDEuMjIsXG4gICAgZGVzY3JpcHRpb246ICdEcnkgaGVhdGVkIGluZG9vciBhaXIgaW5jcmVhc2VzIGFlcm9zb2wgZHJvcGxldCB0cmFuc21pc3Npb24gKzIyJSBmb3IgNCB3ZWVrcy4nLFxuICB9LFxuICB7XG4gICAgaWQ6ICdzY2hvb2xfc3ByaW5nJyxcbiAgICBuYW1lOiAnU3ByaW5nIFNjaG9vbCBUZXJtIFJlb3BlbnMnLFxuICAgIHNob3J0TGFiZWw6ICdTUFJJTkcgVEVSTScsXG4gICAgc3RhcnRXZWVrOiAyMCxcbiAgICBkdXJhdGlvbldlZWtzOiAzLFxuICAgIGJldGFNdWx0aXBsaWVyOiAxLjI1LFxuICAgIGRlc2NyaXB0aW9uOiAnUG9zdC1icmVhayBzY2hvb2wgY3Jvd2RpbmcgbGlmdHMgY29udGFjdCByYXRlICsyNSUgZm9yIDMgd2Vla3MgXHUyMDE0IHRlc3RpbmcgaGVyZCBpbW11bml0eSEnLFxuICB9LFxuXTtcbiIsICJpbXBvcnQgeyBFVkVOVF9TSE9DS1MgfSBmcm9tICcuLi9zaW0vY29uZmlnJztcbmltcG9ydCB0eXBlIHsgU2ltUG9pbnQsIFNpbVNuYXBzaG90IH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgY2xhc3MgRGFzaGJvYXJkQ2hhcnRSZW5kZXJlciB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSB3aWR0aCA9IDYwMDtcbiAgcHJpdmF0ZSBoZWlnaHQgPSA0MDA7XG4gIHByaXZhdGUgZHByID0gMTtcbiAgcHJpdmF0ZSBob3Zlclg6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGFuaW1QaGFzZSA9IDA7XG5cbiAgY29uc3RydWN0b3IoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgIGlmICghY3R4KSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ0NvdWxkIG5vdCBhY3F1aXJlIDJEIGNhbnZhcyBjb250ZXh0Jyk7XG4gICAgfVxuICAgIHRoaXMuY3R4ID0gY3R4O1xuXG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCAoZSkgPT4ge1xuICAgICAgY29uc3QgcmVjdCA9IHRoaXMuY2FudmFzLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgdGhpcy5ob3ZlclggPSBlLmNsaWVudFggLSByZWN0LmxlZnQ7XG4gICAgfSk7XG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmxlYXZlJywgKCkgPT4ge1xuICAgICAgdGhpcy5ob3ZlclggPSBudWxsO1xuICAgIH0pO1xuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIHRoaXMuaG92ZXJYID0gZS5jbGllbnRYIC0gcmVjdC5sZWZ0O1xuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICBjb25zdCBwYXJlbnQgPSB0aGlzLmNhbnZhcy5wYXJlbnRFbGVtZW50O1xuICAgIGlmICghcGFyZW50KSByZXR1cm47XG4gICAgY29uc3QgcmVjdCA9IHBhcmVudC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCB3ID0gTWF0aC5tYXgoMjQwLCBNYXRoLmZsb29yKHJlY3Qud2lkdGgpKTtcbiAgICBjb25zdCBoID0gTWF0aC5tYXgoMTgwLCBNYXRoLmZsb29yKHJlY3QuaGVpZ2h0KSk7XG4gICAgdGhpcy5kcHIgPSBNYXRoLm1pbih3aW5kb3cuZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKTtcbiAgICB0aGlzLndpZHRoID0gdztcbiAgICB0aGlzLmhlaWdodCA9IGg7XG4gICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLnJvdW5kKHcgKiB0aGlzLmRwcik7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5yb3VuZChoICogdGhpcy5kcHIpO1xuICB9XG5cbiAgcHVibGljIHJlbmRlcihzbmFwOiBTaW1TbmFwc2hvdCwgZHRTZWM6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuYW5pbVBoYXNlICs9IGR0U2VjO1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnNjYWxlKHRoaXMuZHByLCB0aGlzLmRwcik7XG5cbiAgICBjb25zdCBXID0gdGhpcy53aWR0aDtcbiAgICBjb25zdCBIID0gdGhpcy5oZWlnaHQ7XG4gICAgY29uc3QgY29tcGFjdCA9IEggPCAyOTAgfHwgVyA8IDUwMDtcblxuICAgIC8vIEJhY2tncm91bmRcbiAgICBjdHguZmlsbFN0eWxlID0gJyMwYzE1MjYnO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCBXLCBIKTtcblxuICAgIC8vIENoYXJ0IGxheW91dDogVG9wIHBhbmVsID0gU0lSIFBvcHVsYXRpb24gQ3VydmVzLCBCb3R0b20gcGFuZWwgPSBJQ1UgRGVtYW5kIHZzIENhcGFjaXR5XG4gICAgY29uc3QgcGFkTGVmdCA9IGNvbXBhY3QgPyA0MCA6IDUyO1xuICAgIGNvbnN0IHBhZFJpZ2h0ID0gY29tcGFjdCA/IDE0IDogMjA7XG4gICAgY29uc3QgcGFkVG9wID0gY29tcGFjdCA/IDIyIDogMjg7XG4gICAgY29uc3QgcGFkQm90dG9tID0gY29tcGFjdCA/IDIyIDogMjY7XG4gICAgY29uc3QgZ2FwQmV0d2VlbiA9IGNvbXBhY3QgPyAxOCA6IDI0O1xuXG4gICAgY29uc3QgaW5uZXJXID0gTWF0aC5tYXgoMTAwLCBXIC0gcGFkTGVmdCAtIHBhZFJpZ2h0KTtcbiAgICBjb25zdCBhdmFpbEggPSBNYXRoLm1heCgxMTAsIEggLSBwYWRUb3AgLSBwYWRCb3R0b20gLSBnYXBCZXR3ZWVuKTtcbiAgICBjb25zdCBzaXJIID0gTWF0aC5yb3VuZChhdmFpbEggKiAwLjYyKTtcbiAgICBjb25zdCBpY3VIID0gYXZhaWxIIC0gc2lySDtcblxuICAgIGNvbnN0IHNpclRvcCA9IHBhZFRvcDtcbiAgICBjb25zdCBzaXJCb3R0b20gPSBzaXJUb3AgKyBzaXJIO1xuICAgIGNvbnN0IGljdVRvcCA9IHNpckJvdHRvbSArIGdhcEJldHdlZW47XG4gICAgY29uc3QgaWN1Qm90dG9tID0gaWN1VG9wICsgaWN1SDtcblxuICAgIGNvbnN0IHRvdGFsV2Vla3MgPSBzbmFwLnRvdGFsV2Vla3M7XG4gICAgY29uc3QgeE9mV2VlayA9ICh3azogbnVtYmVyKSA9PiBwYWRMZWZ0ICsgKHdrIC8gdG90YWxXZWVrcykgKiBpbm5lclc7XG5cbiAgICAvLyAxLiBEcmF3IFNjaGVkdWxlZCBFdmVudCBTaG9jayB2ZXJ0aWNhbCBiYW5kcyBhY3Jvc3MgYm90aCBwYW5lbHNcbiAgICBmb3IgKGNvbnN0IHNoIG9mIEVWRU5UX1NIT0NLUykge1xuICAgICAgY29uc3QgeDEgPSB4T2ZXZWVrKHNoLnN0YXJ0V2Vlayk7XG4gICAgICBjb25zdCB4MiA9IHhPZldlZWsoTWF0aC5taW4odG90YWxXZWVrcywgc2guc3RhcnRXZWVrICsgc2guZHVyYXRpb25XZWVrcykpO1xuICAgICAgY29uc3QgaXNBY3RpdmUgPSBzbmFwLndlZWsgPj0gc2guc3RhcnRXZWVrICYmIHNuYXAud2VlayA8IHNoLnN0YXJ0V2VlayArIHNoLmR1cmF0aW9uV2Vla3M7XG4gICAgICBjdHguZmlsbFN0eWxlID0gaXNBY3RpdmUgPyAncmdiYSgyNDUsIDE1OCwgMTEsIDAuMTQpJyA6ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuMDU1KSc7XG4gICAgICBjdHguZmlsbFJlY3QoeDEsIHNpclRvcCwgeDIgLSB4MSwgc2lySCk7XG4gICAgICBjdHguZmlsbFJlY3QoeDEsIGljdVRvcCwgeDIgLSB4MSwgaWN1SCk7XG5cbiAgICAgIC8vIFRvcCBsYWJlbCB0YWdcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZm9udCA9IGA3MDAgJHtjb21wYWN0ID8gOSA6IDEwfXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2VgO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzQWN0aXZlID8gJyNmY2QzNGQnIDogJyM2NDc0OGInO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LmZpbGxUZXh0KHNoLnNob3J0TGFiZWwsICh4MSArIHgyKSAqIDAuNSwgc2lyVG9wIC0gNyk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIDIuIEdyaWRsaW5lcyAmIEF4ZXMgZm9yIFNJUiBwYW5lbFxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDUxLCA3NSwgMTE0LCAwLjQ1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmZvbnQgPSBgNDAwICR7Y29tcGFjdCA/IDkgOiAxMH1weCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgICBjdHguZmlsbFN0eWxlID0gJyM3YjkyYjInO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcblxuICAgIGNvbnN0IHNpclRpY2tzID0gWzAsIDI1LCA1MCwgNzUsIDEwMF07XG4gICAgZm9yIChjb25zdCBwY3Qgb2Ygc2lyVGlja3MpIHtcbiAgICAgIGNvbnN0IHkgPSBzaXJCb3R0b20gLSAocGN0IC8gMTAwKSAqIHNpckg7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHBhZExlZnQsIHkpO1xuICAgICAgY3R4LmxpbmVUbyhwYWRMZWZ0ICsgaW5uZXJXLCB5KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5maWxsVGV4dChgJHtwY3R9JWAsIHBhZExlZnQgLSA2LCB5KTtcbiAgICB9XG5cbiAgICAvLyBWZXJ0aWNhbCB3ZWVrIGdyaWRsaW5lcyAoZXZlcnkgMiB3ZWVrcyBvciA0IHdlZWtzKVxuICAgIGNvbnN0IHdrU3RlcCA9IGNvbXBhY3QgPyA0IDogMjtcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICd0b3AnO1xuICAgIGZvciAobGV0IHdrID0gMDsgd2sgPD0gdG90YWxXZWVrczsgd2sgKz0gd2tTdGVwKSB7XG4gICAgICBjb25zdCB4ID0geE9mV2Vlayh3ayk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHgsIHNpclRvcCk7XG4gICAgICBjdHgubGluZVRvKHgsIHNpckJvdHRvbSk7XG4gICAgICBjdHgubW92ZVRvKHgsIGljdVRvcCk7XG4gICAgICBjdHgubGluZVRvKHgsIGljdUJvdHRvbSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguZmlsbFRleHQoYFcke3drfWAsIHgsIGljdUJvdHRvbSArIDYpO1xuICAgIH1cblxuICAgIC8vIEhlcmQgSW1tdW5pdHkgVGhyZXNob2xkIGRhc2hlZCBsaW5lIG9uIFNJUiBwYW5lbFxuICAgIGNvbnN0IGhlcmRZID0gc2lyQm90dG9tIC0gKHNuYXAuaGVyZFRocmVzaG9sZFBjdCAvIDEwMCkgKiBzaXJIO1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnNldExpbmVEYXNoKFs1LCA0XSk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNDUsIDIxMiwgMTkxLCAwLjU1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuMjU7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8ocGFkTGVmdCwgaGVyZFkpO1xuICAgIGN0eC5saW5lVG8ocGFkTGVmdCArIGlubmVyVywgaGVyZFkpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguc2V0TGluZURhc2goW10pO1xuICAgIGN0eC5mb250ID0gYDcwMCAke2NvbXBhY3QgPyA5IDogMTB9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDk0LCAyMzQsIDIxMiwgMC44NSknO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnYm90dG9tJztcbiAgICBjdHguZmlsbFRleHQoYEhFUkQgSU1NVU5JVFkgJHtNYXRoLnJvdW5kKHNuYXAuaGVyZFRocmVzaG9sZFBjdCl9JWAsIHBhZExlZnQgKyBpbm5lclcgLSA0LCBoZXJkWSAtIDMpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyAzLiBEcmF3IFNJUiBDdXJ2ZXMgKG9yIGFuaW1hdGVkIHByZXZpZXcgY3VydmVzIG9uIHRpdGxlIHNjcmVlbilcbiAgICBjb25zdCBwdHM6IFNpbVBvaW50W10gPVxuICAgICAgc25hcC5zY3JlZW4gPT09ICd0aXRsZScgPyB0aGlzLmJ1aWxkVGl0bGVQcmV2aWV3Q3VydmVzKHRvdGFsV2Vla3MpIDogc25hcC5oaXN0b3J5O1xuICAgIGNvbnN0IE4gPSBzbmFwLnBvcHVsYXRpb247XG5cbiAgICBjb25zdCB5T2ZQY3QgPSAoY291bnQ6IG51bWJlcikgPT4gc2lyQm90dG9tIC0gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgY291bnQgLyBOKSkgKiBzaXJIO1xuXG4gICAgLy8gU3VidGxlIGFyZWEgZmlsbCB1bmRlciBJbmZlY3RlZCBjdXJ2ZVxuICAgIHRoaXMuZHJhd0FyZWFDdXJ2ZShcbiAgICAgIHB0cyxcbiAgICAgIChwKSA9PiB4T2ZXZWVrKHAud2VlayksXG4gICAgICAocCkgPT4geU9mUGN0KHAuSSksXG4gICAgICBzaXJCb3R0b20sXG4gICAgICAncmdiYSgyNTEsIDExMywgMTMzLCAwLjI0KScsXG4gICAgICAncmdiYSgyNTEsIDExMywgMTMzLCAwLjAyKSdcbiAgICApO1xuXG4gICAgLy8gU3VidGxlIGFyZWEgZmlsbCB1bmRlciBSZWNvdmVyZWQvSW1tdW5lIGN1cnZlXG4gICAgdGhpcy5kcmF3QXJlYUN1cnZlKFxuICAgICAgcHRzLFxuICAgICAgKHApID0+IHhPZldlZWsocC53ZWVrKSxcbiAgICAgIChwKSA9PiB5T2ZQY3QocC5SKSxcbiAgICAgIHNpckJvdHRvbSxcbiAgICAgICdyZ2JhKDQ1LCAyMTIsIDE5MSwgMC4xNCknLFxuICAgICAgJ3JnYmEoNDUsIDIxMiwgMTkxLCAwLjAxKSdcbiAgICApO1xuXG4gICAgLy8gU3Ryb2tlIFMsIFIsIEkgY3VydmVzXG4gICAgdGhpcy5kcmF3U21vb3RoTGluZShwdHMsIChwKSA9PiB4T2ZXZWVrKHAud2VlayksIChwKSA9PiB5T2ZQY3QocC5TKSwgJyMzOGJkZjgnLCAyLjIpO1xuICAgIHRoaXMuZHJhd1Ntb290aExpbmUocHRzLCAocCkgPT4geE9mV2VlayhwLndlZWspLCAocCkgPT4geU9mUGN0KHAuUiksICcjMmRkNGJmJywgMi4yKTtcbiAgICB0aGlzLmRyYXdTbW9vdGhMaW5lKHB0cywgKHApID0+IHhPZldlZWsocC53ZWVrKSwgKHApID0+IHlPZlBjdChwLkkpLCAnI2ZiNzE4NScsIDIuOCk7XG5cbiAgICAvLyBGb3JlY2FzdCBkYXNoZWQgZXh0ZW5zaW9uIGZvciBJbmZlY3RlZCAocGxheWluZyBtb2RlKVxuICAgIGlmIChzbmFwLnNjcmVlbiAhPT0gJ3RpdGxlJyAmJiBzbmFwLmZvcmVjYXN0Lmxlbmd0aCA+IDEpIHtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goWzUsIDRdKTtcbiAgICAgIHRoaXMuZHJhd1Ntb290aExpbmUoXG4gICAgICAgIHNuYXAuZm9yZWNhc3QsXG4gICAgICAgIChwKSA9PiB4T2ZXZWVrKHAud2VlayksXG4gICAgICAgIChwKSA9PiB5T2ZQY3QocC5JKSxcbiAgICAgICAgJ3JnYmEoMjUxLCAxMTMsIDEzMywgMC43MiknLFxuICAgICAgICAyLjBcbiAgICAgICk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIDQuIElDVSBEZW1hbmQgdnMgQ2FwYWNpdHkgU3ViLUNoYXJ0XG4gICAgY29uc3QgbWF4SWN1T2JzZXJ2ZWQgPSBNYXRoLm1heChcbiAgICAgIHNuYXAuaWN1Q2FwYWNpdHkgKiAxLjQ1LFxuICAgICAgc25hcC5wZWFrSWN1ICogMS4xNSxcbiAgICAgIC4uLnNuYXAuZm9yZWNhc3QubWFwKChmKSA9PiBmLmljdSAqIDEuMSlcbiAgICApO1xuICAgIGNvbnN0IGljdU1heCA9IE1hdGguY2VpbChtYXhJY3VPYnNlcnZlZCAvIDQwKSAqIDQwO1xuICAgIGNvbnN0IHlPZkljdSA9IChiZWRzOiBudW1iZXIpID0+IGljdUJvdHRvbSAtIE1hdGgubWluKDEsIE1hdGgubWF4KDAsIGJlZHMgLyBpY3VNYXgpKSAqIGljdUg7XG4gICAgY29uc3QgY2FwWSA9IHlPZkljdShzbmFwLmljdUNhcGFjaXR5KTtcblxuICAgIC8vIERhbmdlciB6b25lIHRpbnQgYWJvdmUgSUNVIGNhcGFjaXR5XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDIzOSwgNjgsIDY4LCAwLjA5KSc7XG4gICAgY3R4LmZpbGxSZWN0KHBhZExlZnQsIGljdVRvcCwgaW5uZXJXLCBNYXRoLm1heCgwLCBjYXBZIC0gaWN1VG9wKSk7XG5cbiAgICAvLyBJQ1UgcGFuZWwgaGVhZGVyICYgWSB0aWNrc1xuICAgIGN0eC5mb250ID0gYDcwMCAke2NvbXBhY3QgPyA5IDogMTB9cHggXCJDaGFrcmEgUGV0Y2hcIiwgc2Fucy1zZXJpZmA7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjY2JkNWUxJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnYm90dG9tJztcbiAgICBjdHguZmlsbFRleHQoJ0lDVSBERU1BTkQgdnMuIENBUEFDSVRZICgxNjAgQkVEUyknLCBwYWRMZWZ0LCBpY3VUb3AgLSA0KTtcblxuICAgIGN0eC5mb250ID0gYDQwMCAke2NvbXBhY3QgPyA5IDogMTB9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjN2I5MmIyJztcbiAgICBjdHgudGV4dEFsaWduID0gJ3JpZ2h0JztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY29uc3QgaWN1VGlja3MgPSBbMCwgc25hcC5pY3VDYXBhY2l0eSwgaWN1TWF4XTtcbiAgICBmb3IgKGNvbnN0IHZhbCBvZiBpY3VUaWNrcykge1xuICAgICAgY29uc3QgeSA9IHlPZkljdSh2YWwpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID1cbiAgICAgICAgdmFsID09PSBzbmFwLmljdUNhcGFjaXR5ID8gJ3JnYmEoMjM5LCA2OCwgNjgsIDAuODUpJyA6ICdyZ2JhKDUxLCA3NSwgMTE0LCAwLjQ1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gdmFsID09PSBzbmFwLmljdUNhcGFjaXR5ID8gMS42IDogMTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBpZiAodmFsID09PSBzbmFwLmljdUNhcGFjaXR5KSBjdHguc2V0TGluZURhc2goWzYsIDRdKTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8ocGFkTGVmdCwgeSk7XG4gICAgICBjdHgubGluZVRvKHBhZExlZnQgKyBpbm5lclcsIHkpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSB2YWwgPT09IHNuYXAuaWN1Q2FwYWNpdHkgPyAnI2ZjYTVhNScgOiAnIzdiOTJiMic7XG4gICAgICBjdHguZmlsbFRleHQoYCR7TWF0aC5yb3VuZCh2YWwpfWAsIHBhZExlZnQgLSA2LCB5KTtcbiAgICB9XG5cbiAgICAvLyBJQ1UgYXJlYSBmaWxsICYgc3Ryb2tlXG4gICAgY29uc3QgaWN1Q29sb3IgPSBzbmFwLnJvbGxpbmdSZXN0cmljdGlvbnMgPyAnI2VmNDQ0NCcgOiAnI2Y1OWUwYic7XG4gICAgdGhpcy5kcmF3QXJlYUN1cnZlKFxuICAgICAgcHRzLFxuICAgICAgKHApID0+IHhPZldlZWsocC53ZWVrKSxcbiAgICAgIChwKSA9PiB5T2ZJY3UocC5pY3UpLFxuICAgICAgaWN1Qm90dG9tLFxuICAgICAgc25hcC5yb2xsaW5nUmVzdHJpY3Rpb25zID8gJ3JnYmEoMjM5LCA2OCwgNjgsIDAuMzIpJyA6ICdyZ2JhKDI0NSwgMTU4LCAxMSwgMC4yNSknLFxuICAgICAgJ3JnYmEoMjQ1LCAxNTgsIDExLCAwLjAyKSdcbiAgICApO1xuICAgIHRoaXMuZHJhd1Ntb290aExpbmUocHRzLCAocCkgPT4geE9mV2VlayhwLndlZWspLCAocCkgPT4geU9mSWN1KHAuaWN1KSwgaWN1Q29sb3IsIDIuNCk7XG5cbiAgICAvLyBJQ1UgZm9yZWNhc3QgZGFzaGVkIGV4dGVuc2lvblxuICAgIGlmIChzbmFwLnNjcmVlbiAhPT0gJ3RpdGxlJyAmJiBzbmFwLmZvcmVjYXN0Lmxlbmd0aCA+IDEpIHtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goWzUsIDRdKTtcbiAgICAgIHRoaXMuZHJhd1Ntb290aExpbmUoXG4gICAgICAgIHNuYXAuZm9yZWNhc3QsXG4gICAgICAgIChwKSA9PiB4T2ZXZWVrKHAud2VlayksXG4gICAgICAgIChwKSA9PiB5T2ZJY3UocC5pY3UpLFxuICAgICAgICAncmdiYSgyNDUsIDE1OCwgMTEsIDAuNzIpJyxcbiAgICAgICAgMS45XG4gICAgICApO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyA1LiBDdXJyZW50IFdlZWsgUGxheWhlYWQgJiBHbG93aW5nIExpdmUgRG90c1xuICAgIGlmIChzbmFwLnNjcmVlbiAhPT0gJ3RpdGxlJyAmJiBwdHMubGVuZ3RoID4gMCkge1xuICAgICAgY29uc3QgbGFzdCA9IHB0c1twdHMubGVuZ3RoIC0gMV07XG4gICAgICBjb25zdCBjeCA9IHhPZldlZWsobGFzdC53ZWVrKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDIyNiwgMjMyLCAyNDAsIDAuMzUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhjeCwgc2lyVG9wKTtcbiAgICAgIGN0eC5saW5lVG8oY3gsIHNpckJvdHRvbSk7XG4gICAgICBjdHgubW92ZVRvKGN4LCBpY3VUb3ApO1xuICAgICAgY3R4LmxpbmVUbyhjeCwgaWN1Qm90dG9tKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgdGhpcy5kcmF3RG90KGN4LCB5T2ZQY3QobGFzdC5TKSwgJyMzOGJkZjgnKTtcbiAgICAgIHRoaXMuZHJhd0RvdChjeCwgeU9mUGN0KGxhc3QuUiksICcjMmRkNGJmJyk7XG4gICAgICB0aGlzLmRyYXdEb3QoY3gsIHlPZlBjdChsYXN0LkkpLCAnI2ZiNzE4NScsIHRydWUpO1xuICAgICAgdGhpcy5kcmF3RG90KGN4LCB5T2ZJY3UobGFzdC5pY3UpLCBpY3VDb2xvciwgc25hcC5yb2xsaW5nUmVzdHJpY3Rpb25zKTtcbiAgICB9XG5cbiAgICAvLyA2LiBJbnRlcmFjdGl2ZSBIb3ZlciBTY3J1YiBUb29sdGlwIChkZXNrdG9wIC8gdGFwIGluc3BlY3QpXG4gICAgaWYgKFxuICAgICAgc25hcC5zY3JlZW4gIT09ICd0aXRsZScgJiZcbiAgICAgIHRoaXMuaG92ZXJYICE9PSBudWxsICYmXG4gICAgICB0aGlzLmhvdmVyWCA+PSBwYWRMZWZ0ICYmXG4gICAgICB0aGlzLmhvdmVyWCA8PSBwYWRMZWZ0ICsgaW5uZXJXICYmXG4gICAgICBwdHMubGVuZ3RoID4gMVxuICAgICkge1xuICAgICAgY29uc3QgdGFyZ2V0V2VlayA9ICgodGhpcy5ob3ZlclggLSBwYWRMZWZ0KSAvIGlubmVyVykgKiB0b3RhbFdlZWtzO1xuICAgICAgbGV0IG5lYXJlc3QgPSBwdHNbMF07XG4gICAgICBsZXQgYmVzdERpc3QgPSBJbmZpbml0eTtcbiAgICAgIGZvciAoY29uc3QgcCBvZiBwdHMpIHtcbiAgICAgICAgY29uc3QgZCA9IE1hdGguYWJzKHAud2VlayAtIHRhcmdldFdlZWspO1xuICAgICAgICBpZiAoZCA8IGJlc3REaXN0KSB7XG4gICAgICAgICAgYmVzdERpc3QgPSBkO1xuICAgICAgICAgIG5lYXJlc3QgPSBwO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAoYmVzdERpc3QgPD0gMS4yKSB7XG4gICAgICAgIGNvbnN0IGh4ID0geE9mV2VlayhuZWFyZXN0LndlZWspO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjUpJztcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhoeCwgc2lyVG9wKTtcbiAgICAgICAgY3R4LmxpbmVUbyhoeCwgaWN1Qm90dG9tKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAgIGNvbnN0IGJveFcgPSAxNDg7XG4gICAgICAgIGNvbnN0IGJveEggPSA3NDtcbiAgICAgICAgY29uc3QgYnggPSBoeCArIDEyICsgYm94VyA+IHBhZExlZnQgKyBpbm5lclcgPyBoeCAtIGJveFcgLSAxMiA6IGh4ICsgMTI7XG4gICAgICAgIGNvbnN0IGJ5ID0gc2lyVG9wICsgODtcblxuICAgICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTMsIDIyLCAzOSwgMC45NCknO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzM2NTI3Zic7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgICB0aGlzLnJvdW5kUmVjdChieCwgYnksIGJveFcsIGJveEgsIDcpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICAgIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gICAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZWNmM2ZjJztcbiAgICAgICAgY3R4LmZpbGxUZXh0KGBXRUVLICR7bmVhcmVzdC53ZWVrLnRvRml4ZWQoMSl9IFx1MDBCNyBSdCAke25lYXJlc3QucnQudG9GaXhlZCgyKX1gLCBieCArIDksIGJ5ICsgNyk7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzM4YmRmOCc7XG4gICAgICAgIGN0eC5maWxsVGV4dChgUzogJHsoKG5lYXJlc3QuUyAvIE4pICogMTAwKS50b0ZpeGVkKDEpfSVgLCBieCArIDksIGJ5ICsgMjMpO1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyNmYjcxODUnO1xuICAgICAgICBjdHguZmlsbFRleHQoYEk6ICR7TWF0aC5yb3VuZChuZWFyZXN0LkkpLnRvTG9jYWxlU3RyaW5nKCl9ICgkeygobmVhcmVzdC5JIC8gTikgKiAxMDApLnRvRml4ZWQoMSl9JSlgLCBieCArIDksIGJ5ICsgMzcpO1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyMyZGQ0YmYnO1xuICAgICAgICBjdHguZmlsbFRleHQoYFI6ICR7KChuZWFyZXN0LlIgLyBOKSAqIDEwMCkudG9GaXhlZCgxKX0lIFx1MDBCNyBJQ1UgJHtNYXRoLnJvdW5kKG5lYXJlc3QuaWN1KX1gLCBieCArIDksIGJ5ICsgNTEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFBhbmVsIGJvcmRlcnNcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSg1MSwgNzUsIDExNCwgMC43KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LnN0cm9rZVJlY3QocGFkTGVmdCwgc2lyVG9wLCBpbm5lclcsIHNpckgpO1xuICAgIGN0eC5zdHJva2VSZWN0KHBhZExlZnQsIGljdVRvcCwgaW5uZXJXLCBpY3VIKTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdTbW9vdGhMaW5lPFQ+KFxuICAgIHB0czogVFtdLFxuICAgIGdldFg6IChwOiBUKSA9PiBudW1iZXIsXG4gICAgZ2V0WTogKHA6IFQpID0+IG51bWJlcixcbiAgICBjb2xvcjogc3RyaW5nLFxuICAgIGxpbmVXaWR0aDogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGlmIChwdHMubGVuZ3RoIDwgMikgcmV0dXJuO1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGNvbG9yO1xuICAgIGN0eC5saW5lV2lkdGggPSBsaW5lV2lkdGg7XG4gICAgY3R4LmxpbmVKb2luID0gJ3JvdW5kJztcbiAgICBjdHgubGluZUNhcCA9ICdyb3VuZCc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oZ2V0WChwdHNbMF0pLCBnZXRZKHB0c1swXSkpO1xuICAgIGZvciAobGV0IGkgPSAxOyBpIDwgcHRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBwcmV2ID0gcHRzW2kgLSAxXTtcbiAgICAgIGNvbnN0IGN1cnIgPSBwdHNbaV07XG4gICAgICBjb25zdCBteCA9IChnZXRYKHByZXYpICsgZ2V0WChjdXJyKSkgKiAwLjU7XG4gICAgICBjb25zdCBteSA9IChnZXRZKHByZXYpICsgZ2V0WShjdXJyKSkgKiAwLjU7XG4gICAgICBjdHgucXVhZHJhdGljQ3VydmVUbyhnZXRYKHByZXYpLCBnZXRZKHByZXYpLCBteCwgbXkpO1xuICAgIH1cbiAgICBjb25zdCBsYXN0ID0gcHRzW3B0cy5sZW5ndGggLSAxXTtcbiAgICBjdHgubGluZVRvKGdldFgobGFzdCksIGdldFkobGFzdCkpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0FyZWFDdXJ2ZTxUPihcbiAgICBwdHM6IFRbXSxcbiAgICBnZXRYOiAocDogVCkgPT4gbnVtYmVyLFxuICAgIGdldFk6IChwOiBUKSA9PiBudW1iZXIsXG4gICAgYmFzZVk6IG51bWJlcixcbiAgICB0b3BDb2xvcjogc3RyaW5nLFxuICAgIGJvdHRvbUNvbG9yOiBzdHJpbmdcbiAgKTogdm9pZCB7XG4gICAgaWYgKHB0cy5sZW5ndGggPCAyKSByZXR1cm47XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCBiYXNlWSAtIDIwMCwgMCwgYmFzZVkpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsIHRvcENvbG9yKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgxLCBib3R0b21Db2xvcik7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhnZXRYKHB0c1swXSksIGJhc2VZKTtcbiAgICBmb3IgKGNvbnN0IHAgb2YgcHRzKSB7XG4gICAgICBjdHgubGluZVRvKGdldFgocCksIGdldFkocCkpO1xuICAgIH1cbiAgICBjdHgubGluZVRvKGdldFgocHRzW3B0cy5sZW5ndGggLSAxXSksIGJhc2VZKTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0RvdCh4OiBudW1iZXIsIHk6IG51bWJlciwgY29sb3I6IHN0cmluZywgcHVsc2UgPSBmYWxzZSk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGlmIChwdWxzZSkge1xuICAgICAgY29uc3QgciA9IDYgKyBNYXRoLnNpbih0aGlzLmFuaW1QaGFzZSAqIDYpICogMjtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBgJHtjb2xvcn0zOGA7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHgsIHksIHIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfVxuICAgIGN0eC5maWxsU3R5bGUgPSBjb2xvcjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyh4LCB5LCAzLjYsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMDkxMTFlJztcbiAgICBjdHgubGluZVdpZHRoID0gMS40O1xuICAgIGN0eC5zdHJva2UoKTtcbiAgfVxuXG4gIHByaXZhdGUgcm91bmRSZWN0KHg6IG51bWJlciwgeTogbnVtYmVyLCB3OiBudW1iZXIsIGg6IG51bWJlciwgcjogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oeCArIHIsIHkpO1xuICAgIGN0eC5saW5lVG8oeCArIHcgLSByLCB5KTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbyh4ICsgdywgeSwgeCArIHcsIHkgKyByKTtcbiAgICBjdHgubGluZVRvKHggKyB3LCB5ICsgaCAtIHIpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKHggKyB3LCB5ICsgaCwgeCArIHcgLSByLCB5ICsgaCk7XG4gICAgY3R4LmxpbmVUbyh4ICsgciwgeSArIGgpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKHgsIHkgKyBoLCB4LCB5ICsgaCAtIHIpO1xuICAgIGN0eC5saW5lVG8oeCwgeSArIHIpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKHgsIHksIHggKyByLCB5KTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gIH1cblxuICAvKiogQW5pbWF0ZWQgbGl2ZSBTSVIgY3VydmUgYmFja2Ryb3AgZm9yIFRpdGxlIFNjcmVlbiAqL1xuICBwcml2YXRlIGJ1aWxkVGl0bGVQcmV2aWV3Q3VydmVzKHRvdGFsV2Vla3M6IG51bWJlcik6IFNpbVBvaW50W10ge1xuICAgIGNvbnN0IHB0czogU2ltUG9pbnRbXSA9IFtdO1xuICAgIGNvbnN0IE4gPSAxMDBfMDAwO1xuICAgIGNvbnN0IHNoaWZ0ID0gTWF0aC5zaW4odGhpcy5hbmltUGhhc2UgKiAwLjcpICogMC4yMjtcbiAgICBsZXQgcyA9IDkxXzAwMDtcbiAgICBsZXQgaSA9IDM1MDtcbiAgICBsZXQgciA9IDhfNjUwO1xuICAgIGxldCBpY3UgPSA2O1xuICAgIGNvbnN0IGJldGEgPSAoMC4zMSArIHNoaWZ0ICogMC4wNCk7XG4gICAgY29uc3QgZ2FtbWEgPSAwLjE0NTtcbiAgICBmb3IgKGxldCB3ayA9IDA7IHdrIDw9IHRvdGFsV2Vla3M7IHdrICs9IDAuNSkge1xuICAgICAgcHRzLnB1c2goeyB3ZWVrOiB3aywgUzogcywgSTogaSwgUjogciwgaWN1LCBydDogKGJldGEgLyBnYW1tYSkgKiAocyAvIE4pIH0pO1xuICAgICAgY29uc3QgZHQgPSAzLjU7XG4gICAgICBjb25zdCBpbmYgPSAoYmV0YSAqIHMgKiBpKSAvIE47XG4gICAgICBjb25zdCByZWMgPSBnYW1tYSAqIGk7XG4gICAgICBjb25zdCB2YXggPSAyNjAgKiAocyAvIChzICsgNTAwMCkpO1xuICAgICAgcyA9IE1hdGgubWF4KDAsIHMgLSAoaW5mICsgdmF4KSAqIGR0KTtcbiAgICAgIGkgPSBNYXRoLm1heCgwLCBpICsgKGluZiAtIHJlYykgKiBkdCk7XG4gICAgICByID0gTWF0aC5tYXgoMCwgTiAtIHMgLSBpKTtcbiAgICAgIGljdSArPSAoaSAqIDAuMDE4IC0gaWN1KSAqIDAuNDU7XG4gICAgfVxuICAgIHJldHVybiBwdHM7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBFVkVOVF9TSE9DS1MsIElOVEVSVkVOVElPTlMsIFNJTV9DT05GSUcgfSBmcm9tICcuL2NvbmZpZyc7XG5pbXBvcnQgdHlwZSB7XG4gIEVuZFJlcG9ydCxcbiAgRXZlbnRTaG9jayxcbiAgRm9yZWNhc3RQb2ludCxcbiAgSW50ZXJ2ZW50aW9uSWQsXG4gIFNjcmVlbk1vZGUsXG4gIFNpbVBvaW50LFxuICBTaW1TbmFwc2hvdCxcbn0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNpbUNhbGxiYWNrcyB7XG4gIG9uU2hvY2tTdGFydD86IChzaG9jazogRXZlbnRTaG9jaykgPT4gdm9pZDtcbiAgb25JY3VCcmVhY2g/OiAoaWN1OiBudW1iZXIpID0+IHZvaWQ7XG4gIG9uQnVkZ2V0VHJpbT86IChtZXNzYWdlOiBzdHJpbmcpID0+IHZvaWQ7XG4gIG9uU2Vhc29uRW5kPzogKHJlcG9ydDogRW5kUmVwb3J0KSA9PiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgU2lyU2ltdWxhdGlvbiB7XG4gIHByaXZhdGUgc2NyZWVuOiBTY3JlZW5Nb2RlID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSB3ZWVrID0gMDtcbiAgcHJpdmF0ZSBTOiBudW1iZXIgPSBTSU1fQ09ORklHLlBPUFVMQVRJT04gLSBTSU1fQ09ORklHLklOSVRJQUxfSU5GRUNURUQgLSBTSU1fQ09ORklHLklOSVRJQUxfSU1NVU5FO1xuICBwcml2YXRlIEk6IG51bWJlciA9IFNJTV9DT05GSUcuSU5JVElBTF9JTkZFQ1RFRDtcbiAgcHJpdmF0ZSBSOiBudW1iZXIgPSBTSU1fQ09ORklHLklOSVRJQUxfSU1NVU5FO1xuICBwcml2YXRlIGljdSA9IDQ7XG4gIHByaXZhdGUgYnVkZ2V0OiBudW1iZXIgPSBTSU1fQ09ORklHLlNUQVJUSU5HX0JVREdFVDtcbiAgcHJpdmF0ZSBwYW5pYyA9IDg7XG4gIHByaXZhdGUgcGVha0ljdSA9IDQ7XG4gIHByaXZhdGUgb3ZlcmxvYWRXZWVrcyA9IDA7XG4gIHByaXZhdGUgY3VtdWxhdGl2ZUluZmVjdGVkOiBudW1iZXIgPSBTSU1fQ09ORklHLklOSVRJQUxfSU5GRUNURUQ7XG4gIHByaXZhdGUgcm9sbGluZ1Jlc3RyaWN0aW9ucyA9IGZhbHNlO1xuICBwcml2YXRlIHdhc0luT3ZlcmxvYWQgPSBmYWxzZTtcblxuICBwcml2YXRlIGludGVydmVudGlvbnM6IFJlY29yZDxJbnRlcnZlbnRpb25JZCwgbnVtYmVyPiA9IHtcbiAgICB2YWNjaW5hdGlvbjogMCxcbiAgICB2ZW50aWxhdGlvbjogMCxcbiAgICB0ZXN0aW5nOiAwLFxuICAgIG1hc2tpbmc6IDAsXG4gIH07XG5cbiAgcHJpdmF0ZSB0cmlnZ2VyZWRTaG9ja3MgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcHJpdmF0ZSBoaXN0b3J5OiBTaW1Qb2ludFtdID0gW107XG4gIHByaXZhdGUgZm9yZWNhc3Q6IEZvcmVjYXN0UG9pbnRbXSA9IFtdO1xuICBwcml2YXRlIGxhc3RTYW1wbGVXZWVrID0gMDtcblxuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIHNwZWVkOiAxIHwgMiB8IDQgPSAxO1xuICBwcml2YXRlIGVuZFJlcG9ydDogRW5kUmVwb3J0IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgY2FsbGJhY2tzOiBTaW1DYWxsYmFja3M7XG5cbiAgY29uc3RydWN0b3IoY2FsbGJhY2tzOiBTaW1DYWxsYmFja3MgPSB7fSkge1xuICAgIHRoaXMuY2FsbGJhY2tzID0gY2FsbGJhY2tzO1xuICAgIHRoaXMucmVzZXQoJ3RpdGxlJyk7XG4gIH1cblxuICBwdWJsaWMgcmVzZXQodGFyZ2V0U2NyZWVuOiBTY3JlZW5Nb2RlID0gJ3BsYXlpbmcnKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSB0YXJnZXRTY3JlZW47XG4gICAgdGhpcy53ZWVrID0gMDtcbiAgICB0aGlzLlMgPSBTSU1fQ09ORklHLlBPUFVMQVRJT04gLSBTSU1fQ09ORklHLklOSVRJQUxfSU5GRUNURUQgLSBTSU1fQ09ORklHLklOSVRJQUxfSU1NVU5FO1xuICAgIHRoaXMuSSA9IFNJTV9DT05GSUcuSU5JVElBTF9JTkZFQ1RFRDtcbiAgICB0aGlzLlIgPSBTSU1fQ09ORklHLklOSVRJQUxfSU1NVU5FO1xuICAgIHRoaXMuaWN1ID0gTWF0aC5tYXgoMiwgdGhpcy5JICogU0lNX0NPTkZJRy5JQ1VfUkFURV9PRl9JTkZFQ1RFRCk7XG4gICAgdGhpcy5idWRnZXQgPSBTSU1fQ09ORklHLlNUQVJUSU5HX0JVREdFVDtcbiAgICB0aGlzLnBhbmljID0gODtcbiAgICB0aGlzLnBlYWtJY3UgPSB0aGlzLmljdTtcbiAgICB0aGlzLm92ZXJsb2FkV2Vla3MgPSAwO1xuICAgIHRoaXMuY3VtdWxhdGl2ZUluZmVjdGVkID0gU0lNX0NPTkZJRy5JTklUSUFMX0lORkVDVEVEO1xuICAgIHRoaXMucm9sbGluZ1Jlc3RyaWN0aW9ucyA9IGZhbHNlO1xuICAgIHRoaXMud2FzSW5PdmVybG9hZCA9IGZhbHNlO1xuICAgIHRoaXMudHJpZ2dlcmVkU2hvY2tzLmNsZWFyKCk7XG4gICAgdGhpcy5lbmRSZXBvcnQgPSBudWxsO1xuICAgIHRoaXMucGF1c2VkID0gZmFsc2U7XG4gICAgdGhpcy5zcGVlZCA9IDE7XG5cbiAgICB0aGlzLmludGVydmVudGlvbnMgPSB7XG4gICAgICB2YWNjaW5hdGlvbjogMCxcbiAgICAgIHZlbnRpbGF0aW9uOiAwLFxuICAgICAgdGVzdGluZzogMCxcbiAgICAgIG1hc2tpbmc6IDAsXG4gICAgfTtcblxuICAgIGNvbnN0IHJhdGVzID0gdGhpcy5jb21wdXRlUmF0ZXNBdCh0aGlzLndlZWssIHRoaXMuUywgdGhpcy5pbnRlcnZlbnRpb25zKTtcbiAgICB0aGlzLmhpc3RvcnkgPSBbXG4gICAgICB7XG4gICAgICAgIHdlZWs6IDAsXG4gICAgICAgIFM6IHRoaXMuUyxcbiAgICAgICAgSTogdGhpcy5JLFxuICAgICAgICBSOiB0aGlzLlIsXG4gICAgICAgIGljdTogdGhpcy5pY3UsXG4gICAgICAgIHJ0OiByYXRlcy5ydCxcbiAgICAgIH0sXG4gICAgXTtcbiAgICB0aGlzLmxhc3RTYW1wbGVXZWVrID0gMDtcbiAgICB0aGlzLnJlY29tcHV0ZUZvcmVjYXN0KCk7XG4gIH1cblxuICBwdWJsaWMgc3RhcnQoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICB0aGlzLnJlc2V0KCdwbGF5aW5nJyk7XG4gICAgfSBlbHNlIGlmICh0aGlzLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJykge1xuICAgICAgdGhpcy5yZXNldCgncGxheWluZycpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzZXRQYXVzZWQocDogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMucGF1c2VkID0gcDtcbiAgfVxuXG4gIHB1YmxpYyB0b2dnbGVQYXVzZWQoKTogYm9vbGVhbiB7XG4gICAgdGhpcy5wYXVzZWQgPSAhdGhpcy5wYXVzZWQ7XG4gICAgcmV0dXJuIHRoaXMucGF1c2VkO1xuICB9XG5cbiAgcHVibGljIHNldFNwZWVkKHM6IDEgfCAyIHwgNCk6IHZvaWQge1xuICAgIHRoaXMuc3BlZWQgPSBzO1xuICB9XG5cbiAgcHVibGljIHNldEludGVydmVudGlvbihpZDogSW50ZXJ2ZW50aW9uSWQsIGxldmVsOiBudW1iZXIpOiBib29sZWFuIHtcbiAgICBjb25zdCBjZmcgPSBJTlRFUlZFTlRJT05TLmZpbmQoKGMpID0+IGMuaWQgPT09IGlkKTtcbiAgICBpZiAoIWNmZykgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IGNsYW1wZWQgPSBNYXRoLm1heCgwLCBNYXRoLm1pbihjZmcudGllcnMubGVuZ3RoIC0gMSwgTWF0aC5yb3VuZChsZXZlbCkpKTtcbiAgICBpZiAodGhpcy5pbnRlcnZlbnRpb25zW2lkXSA9PT0gY2xhbXBlZCkgcmV0dXJuIGZhbHNlO1xuICAgIHRoaXMuaW50ZXJ2ZW50aW9uc1tpZF0gPSBjbGFtcGVkO1xuICAgIHRoaXMucmVjb21wdXRlRm9yZWNhc3QoKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRBY3RpdmVTaG9ja3NBdCh3ZWVrVmFsOiBudW1iZXIpOiBFdmVudFNob2NrW10ge1xuICAgIHJldHVybiBFVkVOVF9TSE9DS1MuZmlsdGVyKFxuICAgICAgKHMpID0+IHdlZWtWYWwgPj0gcy5zdGFydFdlZWsgJiYgd2Vla1ZhbCA8IHMuc3RhcnRXZWVrICsgcy5kdXJhdGlvbldlZWtzXG4gICAgKTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRVcGNvbWluZ1Nob2NrKHdlZWtWYWw6IG51bWJlcik6IEV2ZW50U2hvY2sgfCBudWxsIHtcbiAgICBmb3IgKGNvbnN0IHMgb2YgRVZFTlRfU0hPQ0tTKSB7XG4gICAgICBpZiAocy5zdGFydFdlZWsgPiB3ZWVrVmFsKSByZXR1cm4gcztcbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cblxuICBwcml2YXRlIGdldFRpZXIoaWQ6IEludGVydmVudGlvbklkLCBsZXZlbHM6IFJlY29yZDxJbnRlcnZlbnRpb25JZCwgbnVtYmVyPikge1xuICAgIGNvbnN0IGNmZyA9IElOVEVSVkVOVElPTlMuZmluZCgoYykgPT4gYy5pZCA9PT0gaWQpITtcbiAgICByZXR1cm4gY2ZnLnRpZXJzW2xldmVsc1tpZF1dID8/IGNmZy50aWVyc1swXTtcbiAgfVxuXG4gIHByaXZhdGUgY29tcHV0ZVJhdGVzQXQoXG4gICAgd2Vla1ZhbDogbnVtYmVyLFxuICAgIHNWYWw6IG51bWJlcixcbiAgICBsZXZlbHM6IFJlY29yZDxJbnRlcnZlbnRpb25JZCwgbnVtYmVyPlxuICApIHtcbiAgICBjb25zdCBOID0gU0lNX0NPTkZJRy5QT1BVTEFUSU9OO1xuICAgIGNvbnN0IGdhbW1hMCA9IDEgLyBTSU1fQ09ORklHLkJBU0VfSU5GRUNUSU9VU19EQVlTO1xuICAgIGNvbnN0IGJldGEwID0gU0lNX0NPTkZJRy5CQVNFX1IwICogZ2FtbWEwO1xuXG4gICAgbGV0IGJldGFNdWx0ID0gMS4wO1xuICAgIGxldCBnYW1tYU11bHQgPSAxLjA7XG4gICAgbGV0IHZheFBjdFBlcldlZWsgPSAwO1xuICAgIGxldCB3ZWVrbHlTcGVuZCA9IDA7XG4gICAgbGV0IHNvY2lhbFN0cmFpbiA9IDA7XG5cbiAgICBmb3IgKGNvbnN0IGNmZyBvZiBJTlRFUlZFTlRJT05TKSB7XG4gICAgICBjb25zdCB0aWVyID0gdGhpcy5nZXRUaWVyKGNmZy5pZCwgbGV2ZWxzKTtcbiAgICAgIGJldGFNdWx0ICo9IHRpZXIuYmV0YU11bHRpcGxpZXI7XG4gICAgICBnYW1tYU11bHQgKj0gdGllci5nYW1tYU11bHRpcGxpZXI7XG4gICAgICB2YXhQY3RQZXJXZWVrICs9IHRpZXIudmF4UGN0UGVyV2VlaztcbiAgICAgIHdlZWtseVNwZW5kICs9IHRpZXIuY29zdFBlcldlZWs7XG4gICAgICBzb2NpYWxTdHJhaW4gKz0gdGllci5zb2NpYWxTdHJhaW47XG4gICAgfVxuXG4gICAgY29uc3Qgc2hvY2tzID0gdGhpcy5nZXRBY3RpdmVTaG9ja3NBdCh3ZWVrVmFsKTtcbiAgICBmb3IgKGNvbnN0IHNoIG9mIHNob2Nrcykge1xuICAgICAgYmV0YU11bHQgKj0gc2guYmV0YU11bHRpcGxpZXI7XG4gICAgfVxuXG4gICAgY29uc3QgYmV0YUVmZiA9IGJldGEwICogYmV0YU11bHQ7XG4gICAgY29uc3QgZ2FtbWFFZmYgPSBnYW1tYTAgKiBnYW1tYU11bHQ7XG4gICAgY29uc3QgcjBFZmZlY3RpdmUgPSBiZXRhRWZmIC8gZ2FtbWFFZmY7XG4gICAgY29uc3QgcnQgPSByMEVmZmVjdGl2ZSAqIChzVmFsIC8gTik7XG4gICAgY29uc3QgaGVyZFRocmVzaG9sZFBjdCA9IE1hdGgubWF4KDAsICgxIC0gMSAvIE1hdGgubWF4KDEuMDEsIFNJTV9DT05GSUcuQkFTRV9SMCkpICogMTAwKTtcblxuICAgIHJldHVybiB7XG4gICAgICBiZXRhRWZmLFxuICAgICAgZ2FtbWFFZmYsXG4gICAgICByMEVmZmVjdGl2ZSxcbiAgICAgIHJ0LFxuICAgICAgdmF4UGN0UGVyV2VlayxcbiAgICAgIHdlZWtseVNwZW5kLFxuICAgICAgc29jaWFsU3RyYWluOiBNYXRoLm1pbigxMDAsIHNvY2lhbFN0cmFpbiksXG4gICAgICBoZXJkVGhyZXNob2xkUGN0LFxuICAgICAgc2hvY2tzLFxuICAgIH07XG4gIH1cblxuICAvKiogQWR2YW5jZSByZWFsLXRpbWUgc2Vjb25kcyBhY2NvcmRpbmcgdG8gY3VycmVudCBzcGVlZCAmIHBhdXNlIHN0YXRlICovXG4gIHB1YmxpYyB1cGRhdGUocmVhbFNlY29uZHM6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMucGF1c2VkKSByZXR1cm47XG4gICAgY29uc3QgZHRXZWVrcyA9IE1hdGgubWF4KDAsIHJlYWxTZWNvbmRzKSAqIFNJTV9DT05GSUcuV0VFS1NfUEVSX1JFQUxfU0VDT05EXzFYICogdGhpcy5zcGVlZDtcbiAgICBpZiAoZHRXZWVrcyA+IDApIHtcbiAgICAgIHRoaXMuYWR2YW5jZVdlZWtzKGR0V2Vla3MpO1xuICAgIH1cbiAgfVxuXG4gIC8qKiBBZHZhbmNlIGV4YWN0bHkgMSBzaW11bGF0ZWQgd2VlayByZWdhcmRsZXNzIG9mIHBhdXNlIHN0YXRlICovXG4gIHB1YmxpYyBzdGVwT25lV2VlaygpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIHRoaXMuYWR2YW5jZVdlZWtzKDEuMCk7XG4gIH1cblxuICAvKiogRGV0ZXJtaW5pc3RpYyBhZHZhbmNlIGJ5IGEgbnVtYmVyIG9mIHNpbXVsYXRlZCB3ZWVrcyAqL1xuICBwdWJsaWMgYWR2YW5jZVdlZWtzKGRlbHRhV2Vla3M6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IGRlbHRhV2Vla3MgPD0gMCkgcmV0dXJuO1xuXG4gICAgY29uc3QgdG90YWxEYXlzID0gZGVsdGFXZWVrcyAqIFNJTV9DT05GSUcuREFZU19QRVJfV0VFSztcbiAgICBjb25zdCBzdWJEdCA9IDEgLyBTSU1fQ09ORklHLlNVQlNURVBTX1BFUl9EQVk7XG4gICAgbGV0IHJlbWFpbmluZ0RheXMgPSB0b3RhbERheXM7XG5cbiAgICB3aGlsZSAocmVtYWluaW5nRGF5cyA+IDFlLTYgJiYgdGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgY29uc3Qgc3RlcERheXMgPSBNYXRoLm1pbihzdWJEdCwgcmVtYWluaW5nRGF5cyk7XG4gICAgICB0aGlzLnN0ZXBEYXlzKHN0ZXBEYXlzKTtcbiAgICAgIHJlbWFpbmluZ0RheXMgLT0gc3RlcERheXM7XG4gICAgfVxuXG4gICAgdGhpcy5yZWNvbXB1dGVGb3JlY2FzdCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzdGVwRGF5cyhkdERheXM6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IE4gPSBTSU1fQ09ORklHLlBPUFVMQVRJT047XG4gICAgY29uc3QgZHRXZWVrcyA9IGR0RGF5cyAvIFNJTV9DT05GSUcuREFZU19QRVJfV0VFSztcblxuICAgIC8vIENoZWNrIG5ld2x5IHRyaWdnZXJlZCBzaG9ja3NcbiAgICBmb3IgKGNvbnN0IHNoIG9mIEVWRU5UX1NIT0NLUykge1xuICAgICAgaWYgKHRoaXMud2VlayA+PSBzaC5zdGFydFdlZWsgJiYgIXRoaXMudHJpZ2dlcmVkU2hvY2tzLmhhcyhzaC5pZCkpIHtcbiAgICAgICAgdGhpcy50cmlnZ2VyZWRTaG9ja3MuYWRkKHNoLmlkKTtcbiAgICAgICAgaWYgKHNoLmltcG9ydGVkQ2FzZXMgJiYgc2guaW1wb3J0ZWRDYXNlcyA+IDApIHtcbiAgICAgICAgICBjb25zdCBpbXBvcnRlZCA9IE1hdGgubWluKHRoaXMuUywgc2guaW1wb3J0ZWRDYXNlcyk7XG4gICAgICAgICAgdGhpcy5TIC09IGltcG9ydGVkO1xuICAgICAgICAgIHRoaXMuSSArPSBpbXBvcnRlZDtcbiAgICAgICAgICB0aGlzLmN1bXVsYXRpdmVJbmZlY3RlZCArPSBpbXBvcnRlZDtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLmNhbGxiYWNrcy5vblNob2NrU3RhcnQ/LihzaCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgbGV0IHJhdGVzID0gdGhpcy5jb21wdXRlUmF0ZXNBdCh0aGlzLndlZWssIHRoaXMuUywgdGhpcy5pbnRlcnZlbnRpb25zKTtcblxuICAgIC8vIEJ1ZGdldCAmIFJvbGxpbmcgRWNvbm9taWMgUmVzdHJpY3Rpb25zXG4gICAgY29uc3Qgc3RpcGVuZCA9IHRoaXMucm9sbGluZ1Jlc3RyaWN0aW9uc1xuICAgICAgPyBTSU1fQ09ORklHLkJBU0VfV0VFS0xZX1NUSVBFTkQgKiBTSU1fQ09ORklHLlJFU1RSSUNURURfU1RJUEVORF9GQUNUT1JcbiAgICAgIDogU0lNX0NPTkZJRy5CQVNFX1dFRUtMWV9TVElQRU5EO1xuXG4gICAgdGhpcy5idWRnZXQgKz0gKHN0aXBlbmQgLSByYXRlcy53ZWVrbHlTcGVuZCkgKiBkdFdlZWtzO1xuICAgIGlmICh0aGlzLmJ1ZGdldCA+IFNJTV9DT05GSUcuTUFYX0JVREdFVCkge1xuICAgICAgdGhpcy5idWRnZXQgPSBTSU1fQ09ORklHLk1BWF9CVURHRVQ7XG4gICAgfVxuXG4gICAgLy8gSWYgcmVzZXJ2ZSBydW5zIG91dCBhbmQgc3BlbmQgZXhjZWVkcyBzdGlwZW5kLCBhdXRvLXRyaW0gaGlnaGVzdCBjb3N0IGludGVydmVudGlvblxuICAgIGlmICh0aGlzLmJ1ZGdldCA8PSAwICYmIHJhdGVzLndlZWtseVNwZW5kID4gc3RpcGVuZCkge1xuICAgICAgdGhpcy5idWRnZXQgPSAwO1xuICAgICAgY29uc3QgdHJpbW1lZCA9IHRoaXMudHJpbU1vc3RFeHBlbnNpdmVJbnRlcnZlbnRpb24oKTtcbiAgICAgIGlmICh0cmltbWVkKSB7XG4gICAgICAgIHRoaXMuY2FsbGJhY2tzLm9uQnVkZ2V0VHJpbT8uKHRyaW1tZWQpO1xuICAgICAgICByYXRlcyA9IHRoaXMuY29tcHV0ZVJhdGVzQXQodGhpcy53ZWVrLCB0aGlzLlMsIHRoaXMuaW50ZXJ2ZW50aW9ucyk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gUks0IHN0ZXAgZm9yIFMsIEksIFJcbiAgICBjb25zdCB2YXhSYXRlUGVyRGF5ID0gKHJhdGVzLnZheFBjdFBlcldlZWsgLyAxMDApICogTiAvIFNJTV9DT05GSUcuREFZU19QRVJfV0VFSztcblxuICAgIGNvbnN0IGRlcml2ID0gKHM6IG51bWJlciwgaTogbnVtYmVyKSA9PiB7XG4gICAgICBjb25zdCBpbmZGbG93ID0gKHJhdGVzLmJldGFFZmYgKiBzICogaSkgLyBOO1xuICAgICAgY29uc3QgcmVjRmxvdyA9IHJhdGVzLmdhbW1hRWZmICogaTtcbiAgICAgIC8vIFNtb290aCBzYXR1cmF0aW9uIGFzIFMgYXBwcm9hY2hlcyAwXG4gICAgICBjb25zdCB2YXhGbG93ID0gcyA+IDEgPyBNYXRoLm1pbihzICogMC4yNSwgdmF4UmF0ZVBlckRheSAqIChzIC8gKHMgKyAyNTAwKSkpIDogMDtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIGRTOiAtaW5mRmxvdyAtIHZheEZsb3csXG4gICAgICAgIGRJOiBpbmZGbG93IC0gcmVjRmxvdyxcbiAgICAgICAgZFI6IHJlY0Zsb3cgKyB2YXhGbG93LFxuICAgICAgICBuZXdJbmY6IGluZkZsb3csXG4gICAgICB9O1xuICAgIH07XG5cbiAgICBjb25zdCBrMSA9IGRlcml2KHRoaXMuUywgdGhpcy5JKTtcbiAgICBjb25zdCBrMiA9IGRlcml2KHRoaXMuUyArIDAuNSAqIGR0RGF5cyAqIGsxLmRTLCB0aGlzLkkgKyAwLjUgKiBkdERheXMgKiBrMS5kSSk7XG4gICAgY29uc3QgazMgPSBkZXJpdih0aGlzLlMgKyAwLjUgKiBkdERheXMgKiBrMi5kUywgdGhpcy5JICsgMC41ICogZHREYXlzICogazIuZEkpO1xuICAgIGNvbnN0IGs0ID0gZGVyaXYodGhpcy5TICsgZHREYXlzICogazMuZFMsIHRoaXMuSSArIGR0RGF5cyAqIGszLmRJKTtcblxuICAgIGNvbnN0IGRTID0gKGR0RGF5cyAvIDYpICogKGsxLmRTICsgMiAqIGsyLmRTICsgMiAqIGszLmRTICsgazQuZFMpO1xuICAgIGNvbnN0IGRJID0gKGR0RGF5cyAvIDYpICogKGsxLmRJICsgMiAqIGsyLmRJICsgMiAqIGszLmRJICsgazQuZEkpO1xuICAgIGNvbnN0IGRSID0gKGR0RGF5cyAvIDYpICogKGsxLmRSICsgMiAqIGsyLmRSICsgMiAqIGszLmRSICsgazQuZFIpO1xuICAgIGNvbnN0IG5ld0luZiA9IChkdERheXMgLyA2KSAqIChrMS5uZXdJbmYgKyAyICogazIubmV3SW5mICsgMiAqIGszLm5ld0luZiArIGs0Lm5ld0luZik7XG5cbiAgICB0aGlzLlMgPSBNYXRoLm1heCgwLCB0aGlzLlMgKyBkUyk7XG4gICAgdGhpcy5JID0gTWF0aC5tYXgoMCwgdGhpcy5JICsgZEkpO1xuICAgIHRoaXMuUiA9IE1hdGgubWF4KDAsIE4gLSB0aGlzLlMgLSB0aGlzLkkpO1xuICAgIHRoaXMuY3VtdWxhdGl2ZUluZmVjdGVkICs9IE1hdGgubWF4KDAsIG5ld0luZik7XG5cbiAgICAvLyBMYWdnZWQgSUNVIGRlbWFuZFxuICAgIGNvbnN0IHRhcmdldEljdSA9IHRoaXMuSSAqIFNJTV9DT05GSUcuSUNVX1JBVEVfT0ZfSU5GRUNURUQ7XG4gICAgY29uc3QgaWN1QWxwaGEgPSAxIC0gTWF0aC5leHAoLWR0RGF5cyAvIFNJTV9DT05GSUcuSUNVX0xBR19EQVlTKTtcbiAgICB0aGlzLmljdSArPSAodGFyZ2V0SWN1IC0gdGhpcy5pY3UpICogaWN1QWxwaGE7XG4gICAgaWYgKHRoaXMuaWN1ID4gdGhpcy5wZWFrSWN1KSB7XG4gICAgICB0aGlzLnBlYWtJY3UgPSB0aGlzLmljdTtcbiAgICB9XG5cbiAgICAvLyBJQ1Ugb3ZlcmxvYWQgJiByb2xsaW5nIHJlc3RyaWN0aW9uc1xuICAgIGNvbnN0IG92ZXJsb2FkZWQgPSB0aGlzLmljdSA+IFNJTV9DT05GSUcuSUNVX0NBUEFDSVRZO1xuICAgIHRoaXMucm9sbGluZ1Jlc3RyaWN0aW9ucyA9IG92ZXJsb2FkZWQ7XG4gICAgaWYgKG92ZXJsb2FkZWQpIHtcbiAgICAgIHRoaXMub3ZlcmxvYWRXZWVrcyArPSBkdFdlZWtzO1xuICAgICAgaWYgKCF0aGlzLndhc0luT3ZlcmxvYWQpIHtcbiAgICAgICAgdGhpcy53YXNJbk92ZXJsb2FkID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5jYWxsYmFja3Mub25JY3VCcmVhY2g/Lih0aGlzLmljdSk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLmljdSA8IFNJTV9DT05GSUcuSUNVX0NBUEFDSVRZICogMC45Mikge1xuICAgICAgdGhpcy53YXNJbk92ZXJsb2FkID0gZmFsc2U7XG4gICAgfVxuXG4gICAgLy8gUHVibGljIFBhbmljIGR5bmFtaWNzIChwZXIgd2VlayByYXRlcylcbiAgICBsZXQgcGFuaWNEZWx0YVBlcldlZWsgPSAwO1xuICAgIGlmIChvdmVybG9hZGVkKSB7XG4gICAgICBjb25zdCByYXRpbyA9ICh0aGlzLmljdSAtIFNJTV9DT05GSUcuSUNVX0NBUEFDSVRZKSAvIFNJTV9DT05GSUcuSUNVX0NBUEFDSVRZO1xuICAgICAgcGFuaWNEZWx0YVBlcldlZWsgKz0gNS41ICsgTWF0aC5taW4oMTAsIHJhdGlvICogMTQpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5pY3UgPiBTSU1fQ09ORklHLklDVV9DQVBBQ0lUWSAqIDAuNzgpIHtcbiAgICAgIHBhbmljRGVsdGFQZXJXZWVrICs9IDEuNDtcbiAgICB9IGVsc2Uge1xuICAgICAgcGFuaWNEZWx0YVBlcldlZWsgLT0gMS44O1xuICAgIH1cblxuICAgIC8vIEhpZ2ggc29jaWFsIHN0cmFpbiBhZGRzIGdyYWR1YWwgZmF0aWd1ZS9wYW5pY1xuICAgIGlmIChyYXRlcy5zb2NpYWxTdHJhaW4gPiAyMikge1xuICAgICAgcGFuaWNEZWx0YVBlcldlZWsgKz0gKHJhdGVzLnNvY2lhbFN0cmFpbiAtIDIyKSAqIDAuMTQ7XG4gICAgfVxuXG4gICAgLy8gQWN0aXZlIHZhY2NpbmF0aW9uICYgUnQgPCAxIGNhbG0gdGhlIHB1YmxpY1xuICAgIGlmICh0aGlzLmludGVydmVudGlvbnMudmFjY2luYXRpb24gPj0gMSkge1xuICAgICAgcGFuaWNEZWx0YVBlcldlZWsgLT0gMC43ICogdGhpcy5pbnRlcnZlbnRpb25zLnZhY2NpbmF0aW9uO1xuICAgIH1cbiAgICBpZiAocmF0ZXMucnQgPCAxLjAgJiYgIW92ZXJsb2FkZWQpIHtcbiAgICAgIHBhbmljRGVsdGFQZXJXZWVrIC09IDEuNTtcbiAgICB9XG5cbiAgICB0aGlzLnBhbmljID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMTAwLCB0aGlzLnBhbmljICsgcGFuaWNEZWx0YVBlcldlZWsgKiBkdFdlZWtzKSk7XG5cbiAgICB0aGlzLndlZWsgPSBNYXRoLm1pbihTSU1fQ09ORklHLlRPVEFMX1dFRUtTLCB0aGlzLndlZWsgKyBkdFdlZWtzKTtcblxuICAgIC8vIFJlY29yZCBoaXN0b3J5IHNhbXBsZSBldmVyeSB+MC4yIHdlZWtzXG4gICAgaWYgKHRoaXMud2VlayAtIHRoaXMubGFzdFNhbXBsZVdlZWsgPj0gMC4yIHx8IHRoaXMud2VlayA+PSBTSU1fQ09ORklHLlRPVEFMX1dFRUtTKSB7XG4gICAgICBjb25zdCBsYXRlc3RSYXRlcyA9IHRoaXMuY29tcHV0ZVJhdGVzQXQodGhpcy53ZWVrLCB0aGlzLlMsIHRoaXMuaW50ZXJ2ZW50aW9ucyk7XG4gICAgICB0aGlzLmhpc3RvcnkucHVzaCh7XG4gICAgICAgIHdlZWs6IHRoaXMud2VlayxcbiAgICAgICAgUzogdGhpcy5TLFxuICAgICAgICBJOiB0aGlzLkksXG4gICAgICAgIFI6IHRoaXMuUixcbiAgICAgICAgaWN1OiB0aGlzLmljdSxcbiAgICAgICAgcnQ6IGxhdGVzdFJhdGVzLnJ0LFxuICAgICAgfSk7XG4gICAgICB0aGlzLmxhc3RTYW1wbGVXZWVrID0gdGhpcy53ZWVrO1xuICAgIH1cblxuICAgIC8vIENoZWNrIGVuZCBjb25kaXRpb25zXG4gICAgdGhpcy5jaGVja0VuZENvbmRpdGlvbnMocmF0ZXMucnQpO1xuICB9XG5cbiAgcHJpdmF0ZSB0cmltTW9zdEV4cGVuc2l2ZUludGVydmVudGlvbigpOiBzdHJpbmcgfCBudWxsIHtcbiAgICBsZXQgYmVzdElkOiBJbnRlcnZlbnRpb25JZCB8IG51bGwgPSBudWxsO1xuICAgIGxldCBiZXN0Q29zdCA9IDA7XG4gICAgZm9yIChjb25zdCBjZmcgb2YgSU5URVJWRU5USU9OUykge1xuICAgICAgY29uc3QgbHZsID0gdGhpcy5pbnRlcnZlbnRpb25zW2NmZy5pZF07XG4gICAgICBpZiAobHZsID4gMCkge1xuICAgICAgICBjb25zdCB0aWVyID0gY2ZnLnRpZXJzW2x2bF07XG4gICAgICAgIGlmICh0aWVyLmNvc3RQZXJXZWVrID4gYmVzdENvc3QpIHtcbiAgICAgICAgICBiZXN0Q29zdCA9IHRpZXIuY29zdFBlcldlZWs7XG4gICAgICAgICAgYmVzdElkID0gY2ZnLmlkO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICAgIGlmICghYmVzdElkKSByZXR1cm4gbnVsbDtcbiAgICB0aGlzLmludGVydmVudGlvbnNbYmVzdElkXSAtPSAxO1xuICAgIGNvbnN0IGNmZyA9IElOVEVSVkVOVElPTlMuZmluZCgoYykgPT4gYy5pZCA9PT0gYmVzdElkKSE7XG4gICAgY29uc3QgbmV3VGllciA9IGNmZy50aWVyc1t0aGlzLmludGVydmVudGlvbnNbYmVzdElkXV07XG4gICAgcmV0dXJuIGBCdWRnZXQgZGVwbGV0ZWQ6ICR7Y2ZnLm5hbWV9IHNjYWxlZCB0byAke25ld1RpZXIubGFiZWx9YDtcbiAgfVxuXG4gIHByaXZhdGUgY2hlY2tFbmRDb25kaXRpb25zKGN1cnJlbnRSdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGFuaWMgPj0gMTAwKSB7XG4gICAgICB0aGlzLmZpbmlzaFNlYXNvbignY29sbGFwc2VkJywgJ0NpdmljIFRydXN0IENvbGxhcHNlZCcsICdQdWJsaWMgcGFuaWMgaGl0IDEwMCUgdW5kZXIgc3VzdGFpbmVkIGNyaXNpcyBwcmVzc3VyZS4gRW1lcmdlbmN5IGZlZGVyYWwgc3Rld2FyZHMgYXNzdW1lZCBjb250cm9sLicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAodGhpcy5vdmVybG9hZFdlZWtzID49IFNJTV9DT05GSUcuTUFYX09WRVJMT0FEX1dFRUtTKSB7XG4gICAgICB0aGlzLmZpbmlzaFNlYXNvbignY29sbGFwc2VkJywgJ0hvc3BpdGFsIFN5c3RlbSBPdmVyd2hlbG1lZCcsICdJQ1UgZGVtYW5kIGV4Y2VlZGVkIDE2MCBiZWRzIGZvciBvdmVyIDYuNSB3ZWVrcywgdHJpZ2dlcmluZyBpc2xhbmQtd2lkZSBlbWVyZ2VuY3kgdHJpYWdlLicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoXG4gICAgICB0aGlzLndlZWsgPj0gU0lNX0NPTkZJRy5FQVJMWV9DT05UQUlOX1dFRUsgJiZcbiAgICAgIHRoaXMuSSA8PSBTSU1fQ09ORklHLkVBUkxZX0NPTlRBSU5fSU5GRUNURUQgJiZcbiAgICAgIGN1cnJlbnRSdCA8IDAuODggJiZcbiAgICAgIHRoaXMuaWN1IDwgMTVcbiAgICApIHtcbiAgICAgIHRoaXMuZmluaXNoU2Vhc29uKCdjb250YWluZWQnLCAnRWFybHkgT3V0YnJlYWsgQ29udGFpbm1lbnQhJywgJ1lvdSBkcm92ZSBSdCB3ZWxsIGJlbG93IDEuMCBhbmQgZXh0aW5ndWlzaGVkIGxvY2FsIHRyYW5zbWlzc2lvbiBhaGVhZCBvZiBzY2hlZHVsZS4nKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRoaXMud2VlayA+PSBTSU1fQ09ORklHLlRPVEFMX1dFRUtTKSB7XG4gICAgICB0aGlzLmZpbmlzaFNlYXNvbignc3Vydml2ZWQnLCAnMjYtV2VlayBGbHUgU2Vhc29uIENvbXBsZXRlJywgJ1lvdSBzdGVlcmVkIEhhcmJvciBJc2xlIHRocm91Z2ggYWxsIHNlYXNvbmFsIHdhdmVzIGFuZCBzY2hvb2wtdGVybSBzaG9ja3MuJyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBmaW5pc2hTZWFzb24oXG4gICAgb3V0Y29tZTogJ2NvbnRhaW5lZCcgfCAnc3Vydml2ZWQnIHwgJ2NvbGxhcHNlZCcsXG4gICAgdGl0bGU6IHN0cmluZyxcbiAgICBzdW1tYXJ5OiBzdHJpbmdcbiAgKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAnZ2FtZW92ZXInO1xuICAgIHRoaXMucGF1c2VkID0gdHJ1ZTtcblxuICAgIGNvbnN0IHNjb3JlID0gdGhpcy5jb21wdXRlU2NvcmUob3V0Y29tZSk7XG4gICAgbGV0IGdyYWRlOiBFbmRSZXBvcnRbJ2dyYWRlJ10gPSAnRic7XG4gICAgaWYgKG91dGNvbWUgPT09ICdjb2xsYXBzZWQnKSB7XG4gICAgICBncmFkZSA9IHNjb3JlID49IDQ1ID8gJ0QnIDogJ0YnO1xuICAgIH0gZWxzZSBpZiAoc2NvcmUgPj0gOTIpIHtcbiAgICAgIGdyYWRlID0gJ1MnO1xuICAgIH0gZWxzZSBpZiAoc2NvcmUgPj0gODIpIHtcbiAgICAgIGdyYWRlID0gJ0EnO1xuICAgIH0gZWxzZSBpZiAoc2NvcmUgPj0gNzApIHtcbiAgICAgIGdyYWRlID0gJ0InO1xuICAgIH0gZWxzZSBpZiAoc2NvcmUgPj0gNTgpIHtcbiAgICAgIGdyYWRlID0gJ0MnO1xuICAgIH0gZWxzZSB7XG4gICAgICBncmFkZSA9ICdEJztcbiAgICB9XG5cbiAgICB0aGlzLmVuZFJlcG9ydCA9IHtcbiAgICAgIG91dGNvbWUsXG4gICAgICBncmFkZSxcbiAgICAgIHNjb3JlLFxuICAgICAgdGl0bGUsXG4gICAgICBzdW1tYXJ5LFxuICAgICAgcGVha0ljdTogTWF0aC5yb3VuZCh0aGlzLnBlYWtJY3UpLFxuICAgICAgb3ZlcmxvYWRXZWVrczogTnVtYmVyKHRoaXMub3ZlcmxvYWRXZWVrcy50b0ZpeGVkKDEpKSxcbiAgICAgIGZpbmFsUGFuaWM6IE1hdGgucm91bmQodGhpcy5wYW5pYyksXG4gICAgICB0b3RhbEluZmVjdGVkUGN0OiBOdW1iZXIoKCh0aGlzLmN1bXVsYXRpdmVJbmZlY3RlZCAvIFNJTV9DT05GSUcuUE9QVUxBVElPTikgKiAxMDApLnRvRml4ZWQoMSkpLFxuICAgICAgZmluYWxJbW11bmVQY3Q6IE51bWJlcigoKHRoaXMuUiAvIFNJTV9DT05GSUcuUE9QVUxBVElPTikgKiAxMDApLnRvRml4ZWQoMSkpLFxuICAgICAgZmluYWxCdWRnZXQ6IE1hdGgucm91bmQodGhpcy5idWRnZXQpLFxuICAgIH07XG5cbiAgICB0aGlzLmNhbGxiYWNrcy5vblNlYXNvbkVuZD8uKHRoaXMuZW5kUmVwb3J0KTtcbiAgfVxuXG4gIHByaXZhdGUgY29tcHV0ZVNjb3JlKG91dGNvbWU/OiAnY29udGFpbmVkJyB8ICdzdXJ2aXZlZCcgfCAnY29sbGFwc2VkJyk6IG51bWJlciB7XG4gICAgbGV0IHNjb3JlID0gMTAwO1xuICAgIC8vIFBlbmFsaXplIElDVSBvdmVybG9hZCBoZWF2aWx5XG4gICAgc2NvcmUgLT0gdGhpcy5vdmVybG9hZFdlZWtzICogMTE7XG4gICAgaWYgKHRoaXMucGVha0ljdSA+IFNJTV9DT05GSUcuSUNVX0NBUEFDSVRZKSB7XG4gICAgICBzY29yZSAtPSBNYXRoLm1pbigyMCwgKCh0aGlzLnBlYWtJY3UgLSBTSU1fQ09ORklHLklDVV9DQVBBQ0lUWSkgLyBTSU1fQ09ORklHLklDVV9DQVBBQ0lUWSkgKiAyNCk7XG4gICAgfVxuICAgIC8vIFBlbmFsaXplIGhpZ2ggcGFuaWNcbiAgICBzY29yZSAtPSBNYXRoLm1heCgwLCB0aGlzLnBhbmljIC0gMTUpICogMC4zNTtcbiAgICAvLyBQZW5hbGl6ZSBoaWdoIGN1bXVsYXRpdmUgaW5mZWN0aW9uc1xuICAgIGNvbnN0IGluZlBjdCA9ICh0aGlzLmN1bXVsYXRpdmVJbmZlY3RlZCAvIFNJTV9DT05GSUcuUE9QVUxBVElPTikgKiAxMDA7XG4gICAgc2NvcmUgLT0gTWF0aC5tYXgoMCwgaW5mUGN0IC0gMTIpICogMC40NTtcbiAgICAvLyBCb251cyBmb3IgZWFybHkgY29udGFpbm1lbnRcbiAgICBpZiAob3V0Y29tZSA9PT0gJ2NvbnRhaW5lZCcpIHNjb3JlICs9IDEwO1xuICAgIGlmIChvdXRjb21lID09PSAnY29sbGFwc2VkJykgc2NvcmUgPSBNYXRoLm1pbihzY29yZSwgNDgpO1xuICAgIHJldHVybiBNYXRoLm1heCgwLCBNYXRoLm1pbigxMDAsIE1hdGgucm91bmQoc2NvcmUpKSk7XG4gIH1cblxuICAvKiogTGlnaHR3ZWlnaHQgNC13ZWVrIGZvcndhcmQgbG9va2FoZWFkIGZvciBsaXZlIGN1cnZlIHByb2plY3Rpb24gKi9cbiAgcHJpdmF0ZSByZWNvbXB1dGVGb3JlY2FzdCgpOiB2b2lkIHtcbiAgICBjb25zdCBob3Jpem9uV2Vla3MgPSBNYXRoLm1pbig0LjUsIFNJTV9DT05GSUcuVE9UQUxfV0VFS1MgLSB0aGlzLndlZWspO1xuICAgIGlmIChob3Jpem9uV2Vla3MgPD0gMC4xKSB7XG4gICAgICB0aGlzLmZvcmVjYXN0ID0gW107XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgTiA9IFNJTV9DT05GSUcuUE9QVUxBVElPTjtcbiAgICBsZXQgcyA9IHRoaXMuUztcbiAgICBsZXQgaSA9IHRoaXMuSTtcbiAgICBsZXQgaWN1ID0gdGhpcy5pY3U7XG4gICAgbGV0IHcgPSB0aGlzLndlZWs7XG4gICAgY29uc3QgcHRzOiBGb3JlY2FzdFBvaW50W10gPSBbeyB3ZWVrOiB3LCBJOiBpLCBpY3UgfV07XG5cbiAgICBjb25zdCBzdGVwVyA9IDAuMjU7XG4gICAgY29uc3Qgc3RlcHMgPSBNYXRoLmNlaWwoaG9yaXpvbldlZWtzIC8gc3RlcFcpO1xuXG4gICAgZm9yIChsZXQgayA9IDA7IGsgPCBzdGVwczsgaysrKSB7XG4gICAgICBjb25zdCBkdyA9IE1hdGgubWluKHN0ZXBXLCBTSU1fQ09ORklHLlRPVEFMX1dFRUtTIC0gdyk7XG4gICAgICBpZiAoZHcgPD0gMCkgYnJlYWs7XG4gICAgICBjb25zdCBkdERheXMgPSBkdyAqIFNJTV9DT05GSUcuREFZU19QRVJfV0VFSztcbiAgICAgIGNvbnN0IHJhdGVzID0gdGhpcy5jb21wdXRlUmF0ZXNBdCh3LCBzLCB0aGlzLmludGVydmVudGlvbnMpO1xuICAgICAgY29uc3QgdmF4UGVyRGF5ID0gKHJhdGVzLnZheFBjdFBlcldlZWsgLyAxMDApICogTiAvIFNJTV9DT05GSUcuREFZU19QRVJfV0VFSztcblxuICAgICAgY29uc3QgaW5mRmxvdyA9IChyYXRlcy5iZXRhRWZmICogcyAqIGkpIC8gTjtcbiAgICAgIGNvbnN0IHJlY0Zsb3cgPSByYXRlcy5nYW1tYUVmZiAqIGk7XG4gICAgICBjb25zdCB2YXhGbG93ID0gcyA+IDEgPyBNYXRoLm1pbihzICogMC4yNSwgdmF4UGVyRGF5ICogKHMgLyAocyArIDI1MDApKSkgOiAwO1xuXG4gICAgICBzID0gTWF0aC5tYXgoMCwgcyArICgtaW5mRmxvdyAtIHZheEZsb3cpICogZHREYXlzKTtcbiAgICAgIGkgPSBNYXRoLm1heCgwLCBpICsgKGluZkZsb3cgLSByZWNGbG93KSAqIGR0RGF5cyk7XG4gICAgICBjb25zdCB0YXJnZXRJY3UgPSBpICogU0lNX0NPTkZJRy5JQ1VfUkFURV9PRl9JTkZFQ1RFRDtcbiAgICAgIGNvbnN0IGFscGhhID0gMSAtIE1hdGguZXhwKC1kdERheXMgLyBTSU1fQ09ORklHLklDVV9MQUdfREFZUyk7XG4gICAgICBpY3UgKz0gKHRhcmdldEljdSAtIGljdSkgKiBhbHBoYTtcbiAgICAgIHcgKz0gZHc7XG4gICAgICBwdHMucHVzaCh7IHdlZWs6IHcsIEk6IGksIGljdSB9KTtcbiAgICB9XG5cbiAgICB0aGlzLmZvcmVjYXN0ID0gcHRzO1xuICB9XG5cbiAgcHVibGljIGdldFNuYXBzaG90KCk6IFNpbVNuYXBzaG90IHtcbiAgICBjb25zdCByYXRlcyA9IHRoaXMuY29tcHV0ZVJhdGVzQXQodGhpcy53ZWVrLCB0aGlzLlMsIHRoaXMuaW50ZXJ2ZW50aW9ucyk7XG4gICAgY29uc3Qgd2Vla2x5U3RpcGVuZCA9IHRoaXMucm9sbGluZ1Jlc3RyaWN0aW9uc1xuICAgICAgPyBNYXRoLnJvdW5kKFNJTV9DT05GSUcuQkFTRV9XRUVLTFlfU1RJUEVORCAqIFNJTV9DT05GSUcuUkVTVFJJQ1RFRF9TVElQRU5EX0ZBQ1RPUilcbiAgICAgIDogU0lNX0NPTkZJRy5CQVNFX1dFRUtMWV9TVElQRU5EO1xuXG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICB3ZWVrOiB0aGlzLndlZWssXG4gICAgICB0b3RhbFdlZWtzOiBTSU1fQ09ORklHLlRPVEFMX1dFRUtTLFxuICAgICAgcG9wdWxhdGlvbjogU0lNX0NPTkZJRy5QT1BVTEFUSU9OLFxuICAgICAgUzogdGhpcy5TLFxuICAgICAgSTogdGhpcy5JLFxuICAgICAgUjogdGhpcy5SLFxuICAgICAgaWN1OiB0aGlzLmljdSxcbiAgICAgIGljdUNhcGFjaXR5OiBTSU1fQ09ORklHLklDVV9DQVBBQ0lUWSxcbiAgICAgIHJ0OiByYXRlcy5ydCxcbiAgICAgIHIwRWZmZWN0aXZlOiByYXRlcy5yMEVmZmVjdGl2ZSxcbiAgICAgIGJldGFFZmY6IHJhdGVzLmJldGFFZmYsXG4gICAgICBnYW1tYUVmZjogcmF0ZXMuZ2FtbWFFZmYsXG4gICAgICBoZXJkVGhyZXNob2xkUGN0OiByYXRlcy5oZXJkVGhyZXNob2xkUGN0LFxuICAgICAgYnVkZ2V0OiB0aGlzLmJ1ZGdldCxcbiAgICAgIHdlZWtseVN0aXBlbmQsXG4gICAgICB3ZWVrbHlTcGVuZDogcmF0ZXMud2Vla2x5U3BlbmQsXG4gICAgICByb2xsaW5nUmVzdHJpY3Rpb25zOiB0aGlzLnJvbGxpbmdSZXN0cmljdGlvbnMsXG4gICAgICBwYW5pYzogdGhpcy5wYW5pYyxcbiAgICAgIHNvY2lhbFN0cmFpbjogcmF0ZXMuc29jaWFsU3RyYWluLFxuICAgICAgcGVha0ljdTogdGhpcy5wZWFrSWN1LFxuICAgICAgb3ZlcmxvYWRXZWVrczogdGhpcy5vdmVybG9hZFdlZWtzLFxuICAgICAgY3VtdWxhdGl2ZUluZmVjdGVkOiB0aGlzLmN1bXVsYXRpdmVJbmZlY3RlZCxcbiAgICAgIGludGVydmVudGlvbnM6IHsgLi4udGhpcy5pbnRlcnZlbnRpb25zIH0sXG4gICAgICBhY3RpdmVTaG9ja3M6IHJhdGVzLnNob2NrcyxcbiAgICAgIHVwY29taW5nU2hvY2s6IHRoaXMuZ2V0VXBjb21pbmdTaG9jayh0aGlzLndlZWspLFxuICAgICAgaGlzdG9yeTogdGhpcy5oaXN0b3J5LFxuICAgICAgZm9yZWNhc3Q6IHRoaXMuZm9yZWNhc3QsXG4gICAgICBwYXVzZWQ6IHRoaXMucGF1c2VkLFxuICAgICAgc3BlZWQ6IHRoaXMuc3BlZWQsXG4gICAgICBzY29yZTogdGhpcy5lbmRSZXBvcnQgPyB0aGlzLmVuZFJlcG9ydC5zY29yZSA6IHRoaXMuY29tcHV0ZVNjb3JlKCksXG4gICAgICBlbmRSZXBvcnQ6IHRoaXMuZW5kUmVwb3J0LFxuICAgIH07XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBJTlRFUlZFTlRJT05TIH0gZnJvbSAnLi4vc2ltL2NvbmZpZyc7XG5pbXBvcnQgdHlwZSB7IEVuZFJlcG9ydCwgSW50ZXJ2ZW50aW9uSWQsIFNpbVNuYXBzaG90IH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFVJSGFuZGxlcnMge1xuICBvblN0YXJ0OiAoKSA9PiB2b2lkO1xuICBvblBsYXlUb2dnbGU6ICgpID0+IHZvaWQ7XG4gIG9uU3RlcFdlZWs6ICgpID0+IHZvaWQ7XG4gIG9uU3BlZWRDaGFuZ2U6IChzcGVlZDogMSB8IDIgfCA0KSA9PiB2b2lkO1xuICBvblJlc2V0OiAoKSA9PiB2b2lkO1xuICBvblRvZ2dsZU11dGU6ICgpID0+IHZvaWQ7XG4gIG9uU2V0SW50ZXJ2ZW50aW9uOiAoaWQ6IEludGVydmVudGlvbklkLCBsZXZlbDogbnVtYmVyKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgRGFzaGJvYXJkVUkge1xuICBwcml2YXRlIGhhbmRsZXJzOiBVSUhhbmRsZXJzO1xuICBwcml2YXRlIGJhbm5lclRpbWVvdXQ6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGludGVydmVudGlvbkVscyA9IG5ldyBNYXA8XG4gICAgSW50ZXJ2ZW50aW9uSWQsXG4gICAgeyBjYXJkOiBIVE1MRWxlbWVudDsgY29zdDogSFRNTEVsZW1lbnQ7IGVmZmVjdDogSFRNTEVsZW1lbnQ7IGJ1dHRvbnM6IEhUTUxCdXR0b25FbGVtZW50W10gfVxuICA+KCk7XG5cbiAgLy8gQ2FjaGVkIERPTSByZWZzXG4gIHByaXZhdGUgdmFsUnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLXJ0JykhO1xuICBwcml2YXRlIGJhZGdlUnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYmFkZ2UtcnQnKSE7XG4gIHByaXZhdGUga3BpUnRDYXJkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS1ydC1jYXJkJykhO1xuICBwcml2YXRlIHZhbFdlZWsgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLXdlZWsnKSE7XG4gIHByaXZhdGUgdmFsSWN1ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1pY3UnKSE7XG4gIHByaXZhdGUga3BpSWN1Q2FyZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdrcGktaWN1LWNhcmQnKSE7XG4gIHByaXZhdGUgdmFsQnVkZ2V0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1idWRnZXQnKSE7XG4gIHByaXZhdGUgdmFsUGFuaWMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLXBhbmljJykhO1xuICBwcml2YXRlIGJhclBhbmljID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Jhci1wYW5pYycpITtcbiAgcHJpdmF0ZSBrcGlQYW5pY0NhcmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgna3BpLXBhbmljLWNhcmQnKSE7XG5cbiAgcHJpdmF0ZSBsZWdTID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xlZy1zJykhO1xuICBwcml2YXRlIGxlZ0kgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGVnLWknKSE7XG4gIHByaXZhdGUgbGVnUiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZWctcicpITtcbiAgcHJpdmF0ZSBsZWdIZXJkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xlZy1oZXJkJykhO1xuICBwcml2YXRlIHJhdGVSZWFkb3V0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JhdGUtcmVhZG91dCcpITtcblxuICBwcml2YXRlIGJ0blBsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBsYXknKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBwbGF5SWNvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwbGF5LWljb24nKSE7XG4gIHByaXZhdGUgcGxheUxhYmVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BsYXktbGFiZWwnKSE7XG4gIHByaXZhdGUgYnRuU3RlcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RlcCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0blJlc2V0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXNldCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0bk11dGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5MZWdlbmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWxlZ2VuZCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0bkNsb3NlR3VpZGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNsb3NlLWd1aWRlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuU3RhcnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuUGxheUFnYWluID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wbGF5LWFnYWluJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBzcGVlZEJ0bnMgPSBBcnJheS5mcm9tKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCcuc3BlZWQtYnRuJykpO1xuICBwcml2YXRlIHBpbGxSZXN0cmljdGlvbnMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGlsbC1yZXN0cmljdGlvbnMnKSE7XG4gIHByaXZhdGUgcGlsbE5leHRFdmVudCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwaWxsLW5leHQtZXZlbnQnKSE7XG4gIHByaXZhdGUgZGVja1N0aXBlbmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGVjay1zdGlwZW5kJykhO1xuICBwcml2YXRlIHZhbFN0cmFpbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtc3RyYWluJykhO1xuICBwcml2YXRlIGJhclN0cmFpbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdiYXItc3RyYWluJykhO1xuXG4gIHByaXZhdGUgZXZlbnRCYW5uZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZXZlbnQtYmFubmVyJykhO1xuICBwcml2YXRlIGV2ZW50VGFnID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2V2ZW50LXRhZycpITtcbiAgcHJpdmF0ZSBldmVudFRleHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZXZlbnQtdGV4dCcpITtcblxuICBwcml2YXRlIGFwcFNoZWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2FwcCcpITtcbiAgcHJpdmF0ZSB0aXRsZU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtb3ZlcmxheScpITtcbiAgcHJpdmF0ZSBndWlkZU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ3VpZGUtb3ZlcmxheScpITtcbiAgcHJpdmF0ZSBlbmRPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2VuZC1vdmVybGF5JykhO1xuICBwcml2YXRlIGVuZEV5ZWJyb3cgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kLWV5ZWJyb3cnKSE7XG4gIHByaXZhdGUgZW5kVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kLXRpdGxlJykhO1xuICBwcml2YXRlIGVuZFN1bW1hcnkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kLXN1bW1hcnknKSE7XG4gIHByaXZhdGUgZW5kR3JhZGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kLWdyYWRlJykhO1xuICBwcml2YXRlIGVuZE1ldHJpY3MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kLW1ldHJpY3MnKSE7XG4gIHByaXZhdGUgdGl0bGVIaW50ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLWhpbnQnKSE7XG4gIHByaXZhdGUgbGFzdFRpdGxlTW9kZTogYm9vbGVhbiB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKGhhbmRsZXJzOiBVSUhhbmRsZXJzKSB7XG4gICAgdGhpcy5oYW5kbGVycyA9IGhhbmRsZXJzO1xuICAgIHRoaXMuYnVpbGRJbnRlcnZlbnRpb25EZWNrKCk7XG4gICAgdGhpcy5iaW5kRXZlbnRzKCk7XG4gICAgdGhpcy51cGRhdGVQb2ludGVyQ29weSgpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVQb2ludGVyQ29weSgpOiB2b2lkIHtcbiAgICBjb25zdCBpc0NvYXJzZSA9IHdpbmRvdy5tYXRjaE1lZGlhPy4oJyhwb2ludGVyOiBjb2Fyc2UpJykubWF0Y2hlcztcbiAgICBpZiAoaXNDb2Fyc2UpIHtcbiAgICAgIHRoaXMudGl0bGVIaW50LnRleHRDb250ZW50ID0gJ1RhcCBpbnRlcnZlbnRpb25zIHRvIHR1bmUgUnQgXHUwMEI3IFRhcCBjaGFydCB0byBpbnNwZWN0IHdlZWtzJztcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkSW50ZXJ2ZW50aW9uRGVjaygpOiB2b2lkIHtcbiAgICBjb25zdCBjb250YWluZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaW50ZXJ2ZW50aW9ucy1saXN0JykhO1xuICAgIGNvbnRhaW5lci5pbm5lckhUTUwgPSAnJztcblxuICAgIGZvciAoY29uc3QgY2ZnIG9mIElOVEVSVkVOVElPTlMpIHtcbiAgICAgIGNvbnN0IGNhcmQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIGNhcmQuY2xhc3NOYW1lID0gYGludC1jYXJkICR7Y2ZnLmFjY2VudENsYXNzfWA7XG5cbiAgICAgIGNvbnN0IHRvcCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgdG9wLmNsYXNzTmFtZSA9ICdpbnQtdG9wJztcblxuICAgICAgY29uc3QgbmFtZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgbmFtZS5jbGFzc05hbWUgPSAnaW50LW5hbWUnO1xuICAgICAgbmFtZS50ZXh0Q29udGVudCA9IGNmZy5uYW1lO1xuXG4gICAgICBjb25zdCBjb3N0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBjb3N0LmNsYXNzTmFtZSA9ICdpbnQtY29zdCc7XG4gICAgICBjb3N0LnRleHRDb250ZW50ID0gJyQwL3drJztcblxuICAgICAgdG9wLmFwcGVuZChuYW1lLCBjb3N0KTtcblxuICAgICAgY29uc3QgZWZmZWN0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBlZmZlY3QuY2xhc3NOYW1lID0gJ2ludC1lZmZlY3QnO1xuICAgICAgZWZmZWN0LnRleHRDb250ZW50ID0gY2ZnLnRpZXJzWzBdLnN1bW1hcnk7XG5cbiAgICAgIGNvbnN0IHRpZXJSb3cgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIHRpZXJSb3cuY2xhc3NOYW1lID0gJ3RpZXItcm93JztcbiAgICAgIHRpZXJSb3cuc3R5bGUuZ3JpZFRlbXBsYXRlQ29sdW1ucyA9IGByZXBlYXQoJHtjZmcudGllcnMubGVuZ3RofSwgbWlubWF4KDAsIDFmcikpYDtcblxuICAgICAgY29uc3QgYnV0dG9uczogSFRNTEJ1dHRvbkVsZW1lbnRbXSA9IFtdO1xuICAgICAgZm9yIChjb25zdCB0aWVyIG9mIGNmZy50aWVycykge1xuICAgICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgICAgYnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgICAgYnRuLmNsYXNzTmFtZSA9IGB0aWVyLWJ0biR7dGllci5sZXZlbCA9PT0gMCA/ICcgc2VsZWN0ZWQnIDogJyd9YDtcbiAgICAgICAgYnRuLnRleHRDb250ZW50ID0gdGllci5sYWJlbDtcbiAgICAgICAgYnRuLnRpdGxlID0gYCR7dGllci5sYWJlbH0gKCQke3RpZXIuY29zdFBlcldlZWt9ay93ayk6ICR7dGllci5zdW1tYXJ5fWA7XG4gICAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgICB0aGlzLmhhbmRsZXJzLm9uU2V0SW50ZXJ2ZW50aW9uKGNmZy5pZCwgdGllci5sZXZlbCk7XG4gICAgICAgIH0pO1xuICAgICAgICB0aWVyUm93LmFwcGVuZENoaWxkKGJ0bik7XG4gICAgICAgIGJ1dHRvbnMucHVzaChidG4pO1xuICAgICAgfVxuXG4gICAgICBjYXJkLmFwcGVuZCh0b3AsIGVmZmVjdCwgdGllclJvdyk7XG4gICAgICBjb250YWluZXIuYXBwZW5kQ2hpbGQoY2FyZCk7XG5cbiAgICAgIHRoaXMuaW50ZXJ2ZW50aW9uRWxzLnNldChjZmcuaWQsIHsgY2FyZCwgY29zdCwgZWZmZWN0LCBidXR0b25zIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYmluZEV2ZW50cygpOiB2b2lkIHtcbiAgICB0aGlzLmJ0blN0YXJ0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5oYW5kbGVycy5vblN0YXJ0KCkpO1xuICAgIHRoaXMuYnRuUGxheUFnYWluLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5oYW5kbGVycy5vblJlc2V0KCkpO1xuICAgIHRoaXMuYnRuUGxheS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuaGFuZGxlcnMub25QbGF5VG9nZ2xlKCkpO1xuICAgIHRoaXMuYnRuU3RlcC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuaGFuZGxlcnMub25TdGVwV2VlaygpKTtcbiAgICB0aGlzLmJ0blJlc2V0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5oYW5kbGVycy5vblJlc2V0KCkpO1xuICAgIHRoaXMuYnRuTXV0ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuaGFuZGxlcnMub25Ub2dnbGVNdXRlKCkpO1xuXG4gICAgdGhpcy5idG5MZWdlbmQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmd1aWRlT3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB9KTtcbiAgICB0aGlzLmJ0bkNsb3NlR3VpZGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmd1aWRlT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9KTtcbiAgICB0aGlzLmd1aWRlT3ZlcmxheS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICBpZiAoZS50YXJnZXQgPT09IHRoaXMuZ3VpZGVPdmVybGF5KSB7XG4gICAgICAgIHRoaXMuZ3VpZGVPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgZm9yIChjb25zdCBidG4gb2YgdGhpcy5zcGVlZEJ0bnMpIHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgY29uc3Qgc3BkID0gTnVtYmVyKGJ0bi5kYXRhc2V0LnNwZWVkKSBhcyAxIHwgMiB8IDQ7XG4gICAgICAgIHRoaXMuaGFuZGxlcnMub25TcGVlZENoYW5nZShzcGQpO1xuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNob3dCYW5uZXIodGFnOiBzdHJpbmcsIHRleHQ6IHN0cmluZywgdG9uZTogJ3dhcm4nIHwgJ2RhbmdlcicgfCAnaW5mbycgPSAnd2FybicpOiB2b2lkIHtcbiAgICB0aGlzLmV2ZW50VGFnLnRleHRDb250ZW50ID0gdGFnO1xuICAgIHRoaXMuZXZlbnRUZXh0LnRleHRDb250ZW50ID0gdGV4dDtcbiAgICB0aGlzLmV2ZW50QmFubmVyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicsICdkYW5nZXInLCAnaW5mbycpO1xuICAgIGlmICh0b25lID09PSAnZGFuZ2VyJykgdGhpcy5ldmVudEJhbm5lci5jbGFzc0xpc3QuYWRkKCdkYW5nZXInKTtcbiAgICBpZiAodG9uZSA9PT0gJ2luZm8nKSB0aGlzLmV2ZW50QmFubmVyLmNsYXNzTGlzdC5hZGQoJ2luZm8nKTtcblxuICAgIGlmICh0aGlzLmJhbm5lclRpbWVvdXQgIT09IG51bGwpIHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5iYW5uZXJUaW1lb3V0KTtcbiAgICB9XG4gICAgdGhpcy5iYW5uZXJUaW1lb3V0ID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdGhpcy5ldmVudEJhbm5lci5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuYmFubmVyVGltZW91dCA9IG51bGw7XG4gICAgfSwgNTIwMCk7XG4gIH1cblxuICBwdWJsaWMgc2V0TXV0ZWRMYWJlbChtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuYnRuTXV0ZS50ZXh0Q29udGVudCA9IG11dGVkID8gJ1NGWCBPRkYnIDogJ1NGWCBPTic7XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyKHNuYXA6IFNpbVNuYXBzaG90KTogdm9pZCB7XG4gICAgLy8gU2NyZWVuIG92ZXJsYXlzICYgdGl0bGUtbW9kZSBmdWxsLWJsZWVkIGNhbnZhcyB0b2dnbGVcbiAgICBjb25zdCBpc1RpdGxlID0gc25hcC5zY3JlZW4gPT09ICd0aXRsZSc7XG4gICAgaWYgKHRoaXMubGFzdFRpdGxlTW9kZSAhPT0gaXNUaXRsZSkge1xuICAgICAgdGhpcy5sYXN0VGl0bGVNb2RlID0gaXNUaXRsZTtcbiAgICAgIHRoaXMuYXBwU2hlbGwuY2xhc3NMaXN0LnRvZ2dsZSgndGl0bGUtbW9kZScsIGlzVGl0bGUpO1xuICAgICAgd2luZG93LmRpc3BhdGNoRXZlbnQobmV3IEV2ZW50KCdyZXNpemUnKSk7XG4gICAgfVxuICAgIHRoaXMudGl0bGVPdmVybGF5LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFpc1RpdGxlKTtcbiAgICB0aGlzLmVuZE92ZXJsYXkuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgc25hcC5zY3JlZW4gIT09ICdnYW1lb3ZlcicpO1xuXG4gICAgLy8gUnQgS1BJXG4gICAgdGhpcy52YWxSdC50ZXh0Q29udGVudCA9IHNuYXAucnQudG9GaXhlZCgyKTtcbiAgICBjb25zdCBzaHJpbmtpbmcgPSBzbmFwLnJ0IDwgMS4wO1xuICAgIHRoaXMuYmFkZ2VSdC50ZXh0Q29udGVudCA9IHNocmlua2luZyA/ICdDT05UQUlOSU5HJyA6ICdHUk9XSU5HJztcbiAgICB0aGlzLmJhZGdlUnQuY2xhc3NOYW1lID0gYHJ0LWJhZGdlICR7c2hyaW5raW5nID8gJ3Nocmlua2luZycgOiAnZ3Jvd2luZyd9YDtcbiAgICB0aGlzLmtwaVJ0Q2FyZC5jbGFzc0xpc3QudG9nZ2xlKCdhbGVydC1kYW5nZXInLCBzbmFwLnJ0ID49IDEuNik7XG5cbiAgICAvLyBXZWVrXG4gICAgdGhpcy52YWxXZWVrLnRleHRDb250ZW50ID0gYCR7c25hcC53ZWVrLnRvRml4ZWQoMSl9IC8gJHtzbmFwLnRvdGFsV2Vla3N9YDtcblxuICAgIC8vIElDVVxuICAgIGNvbnN0IGljdVJvdW5kZWQgPSBNYXRoLnJvdW5kKHNuYXAuaWN1KTtcbiAgICB0aGlzLnZhbEljdS50ZXh0Q29udGVudCA9IGAke2ljdVJvdW5kZWR9IC8gJHtzbmFwLmljdUNhcGFjaXR5fWA7XG4gICAgdGhpcy5rcGlJY3VDYXJkLmNsYXNzTGlzdC50b2dnbGUoJ2FsZXJ0LWRhbmdlcicsIHNuYXAucm9sbGluZ1Jlc3RyaWN0aW9ucyk7XG4gICAgdGhpcy5rcGlJY3VDYXJkLmNsYXNzTGlzdC50b2dnbGUoXG4gICAgICAnYWxlcnQtd2FybicsXG4gICAgICAhc25hcC5yb2xsaW5nUmVzdHJpY3Rpb25zICYmIHNuYXAuaWN1ID49IHNuYXAuaWN1Q2FwYWNpdHkgKiAwLjc4XG4gICAgKTtcblxuICAgIC8vIEJ1ZGdldFxuICAgIGNvbnN0IG5ldCA9IHNuYXAud2Vla2x5U3RpcGVuZCAtIHNuYXAud2Vla2x5U3BlbmQ7XG4gICAgY29uc3QgbmV0U2lnbiA9IG5ldCA+PSAwID8gJysnIDogJyc7XG4gICAgdGhpcy52YWxCdWRnZXQuaW5uZXJIVE1MID0gYCQke01hdGgucm91bmQoc25hcC5idWRnZXQpfWsgPHNtYWxsPigke25ldFNpZ259JCR7bmV0fWsvdyk8L3NtYWxsPmA7XG4gICAgdGhpcy5rcGlCdWRnZXRDYXJkV2FybmluZyhzbmFwLmJ1ZGdldCA8IDE4ICYmIG5ldCA8IDApO1xuXG4gICAgLy8gUGFuaWNcbiAgICBjb25zdCBwYW5pY1BjdCA9IE1hdGgucm91bmQoc25hcC5wYW5pYyk7XG4gICAgdGhpcy52YWxQYW5pYy50ZXh0Q29udGVudCA9IGAke3BhbmljUGN0fSVgO1xuICAgIHRoaXMuYmFyUGFuaWMuc3R5bGUud2lkdGggPSBgJHtwYW5pY1BjdH0lYDtcbiAgICB0aGlzLmJhclBhbmljLnN0eWxlLmJhY2tncm91bmQgPVxuICAgICAgcGFuaWNQY3QgPj0gNzAgPyAnI2VmNDQ0NCcgOiBwYW5pY1BjdCA+PSA0MCA/ICcjZjU5ZTBiJyA6ICcjMjJjNTVlJztcbiAgICB0aGlzLmtwaVBhbmljQ2FyZC5jbGFzc0xpc3QudG9nZ2xlKCdhbGVydC1kYW5nZXInLCBwYW5pY1BjdCA+PSA3NSk7XG4gICAgdGhpcy5rcGlQYW5pY0NhcmQuY2xhc3NMaXN0LnRvZ2dsZSgnYWxlcnQtd2FybicsIHBhbmljUGN0ID49IDQ1ICYmIHBhbmljUGN0IDwgNzUpO1xuXG4gICAgLy8gSW5saW5lIEN1cnZlIExlZ2VuZCAmIFJhdGVzXG4gICAgY29uc3QgTiA9IHNuYXAucG9wdWxhdGlvbjtcbiAgICB0aGlzLmxlZ1MudGV4dENvbnRlbnQgPSBgJHsoKHNuYXAuUyAvIE4pICogMTAwKS50b0ZpeGVkKDEpfSVgO1xuICAgIHRoaXMubGVnSS50ZXh0Q29udGVudCA9IGAkeygoc25hcC5JIC8gTikgKiAxMDApLnRvRml4ZWQoMSl9JWA7XG4gICAgdGhpcy5sZWdSLnRleHRDb250ZW50ID0gYCR7KChzbmFwLlIgLyBOKSAqIDEwMCkudG9GaXhlZCgxKX0lYDtcbiAgICB0aGlzLmxlZ0hlcmQudGV4dENvbnRlbnQgPSBgJHtNYXRoLnJvdW5kKHNuYXAuaGVyZFRocmVzaG9sZFBjdCl9JWA7XG4gICAgdGhpcy5yYXRlUmVhZG91dC50ZXh0Q29udGVudCA9IGBcdTAzQjI9JHtzbmFwLmJldGFFZmYudG9GaXhlZCgzKX0gXHUwMEI3IFx1MDNCMz0ke3NuYXAuZ2FtbWFFZmYudG9GaXhlZCgzKX0gXHUwMEI3IFJcdTIwODBlZmY9JHtzbmFwLnIwRWZmZWN0aXZlLnRvRml4ZWQoMil9YDtcblxuICAgIC8vIFBsYXliYWNrIENvbnRyb2xzXG4gICAgdGhpcy5wbGF5SWNvbi50ZXh0Q29udGVudCA9IHNuYXAucGF1c2VkID8gJ1x1MjVCNicgOiAnXHUyNzVBXHUyNzVBJztcbiAgICB0aGlzLnBsYXlMYWJlbC50ZXh0Q29udGVudCA9IHNuYXAucGF1c2VkID8gJ1BMQVknIDogJ1BBVVNFJztcbiAgICB0aGlzLmJ0blBsYXkuY2xhc3NMaXN0LnRvZ2dsZSgncnVubmluZycsICFzbmFwLnBhdXNlZCk7XG5cbiAgICBmb3IgKGNvbnN0IGJ0biBvZiB0aGlzLnNwZWVkQnRucykge1xuICAgICAgYnRuLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIE51bWJlcihidG4uZGF0YXNldC5zcGVlZCkgPT09IHNuYXAuc3BlZWQpO1xuICAgIH1cblxuICAgIC8vIFN0YXR1cyBwaWxsc1xuICAgIGlmIChzbmFwLnJvbGxpbmdSZXN0cmljdGlvbnMpIHtcbiAgICAgIHRoaXMucGlsbFJlc3RyaWN0aW9ucy50ZXh0Q29udGVudCA9ICdSRVNUUklDVElPTlMgKC0zNSUpJztcbiAgICAgIHRoaXMucGlsbFJlc3RyaWN0aW9ucy5jbGFzc05hbWUgPSAnc3RhdHVzLXBpbGwgcmVzdHJpY3RlZCc7XG4gICAgICB0aGlzLmRlY2tTdGlwZW5kLnRleHRDb250ZW50ID0gYCskJHtzbmFwLndlZWtseVN0aXBlbmR9ay93ayAoLTM1JSlgO1xuICAgICAgdGhpcy5kZWNrU3RpcGVuZC5jbGFzc0xpc3QuYWRkKCdjdXQnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5waWxsUmVzdHJpY3Rpb25zLnRleHRDb250ZW50ID0gJ0VDT05PTVk6IE5PUk1BTCc7XG4gICAgICB0aGlzLnBpbGxSZXN0cmljdGlvbnMuY2xhc3NOYW1lID0gJ3N0YXR1cy1waWxsJztcbiAgICAgIHRoaXMuZGVja1N0aXBlbmQudGV4dENvbnRlbnQgPSBgKyQke3NuYXAud2Vla2x5U3RpcGVuZH1rL3drYDtcbiAgICAgIHRoaXMuZGVja1N0aXBlbmQuY2xhc3NMaXN0LnJlbW92ZSgnY3V0Jyk7XG4gICAgfVxuXG4gICAgaWYgKHNuYXAuYWN0aXZlU2hvY2tzLmxlbmd0aCA+IDApIHtcbiAgICAgIGNvbnN0IHNoID0gc25hcC5hY3RpdmVTaG9ja3NbMF07XG4gICAgICBjb25zdCByZW0gPSBNYXRoLm1heCgwLjEsIHNoLnN0YXJ0V2VlayArIHNoLmR1cmF0aW9uV2Vla3MgLSBzbmFwLndlZWspO1xuICAgICAgdGhpcy5waWxsTmV4dEV2ZW50LnRleHRDb250ZW50ID0gYCR7c2guc2hvcnRMYWJlbH0gKCR7cmVtLnRvRml4ZWQoMSl9dylgO1xuICAgICAgdGhpcy5waWxsTmV4dEV2ZW50LmNsYXNzTmFtZSA9ICdzdGF0dXMtcGlsbCBzaG9jay1zb29uJztcbiAgICB9IGVsc2UgaWYgKHNuYXAudXBjb21pbmdTaG9jaykge1xuICAgICAgY29uc3QgZGlzdCA9IHNuYXAudXBjb21pbmdTaG9jay5zdGFydFdlZWsgLSBzbmFwLndlZWs7XG4gICAgICB0aGlzLnBpbGxOZXh0RXZlbnQudGV4dENvbnRlbnQgPSBgTkVYVDogJHtzbmFwLnVwY29taW5nU2hvY2suc2hvcnRMYWJlbH0gKFcke3NuYXAudXBjb21pbmdTaG9jay5zdGFydFdlZWt9KWA7XG4gICAgICB0aGlzLnBpbGxOZXh0RXZlbnQuY2xhc3NOYW1lID0gYHN0YXR1cy1waWxsJHtkaXN0IDw9IDEuNSA/ICcgc2hvY2stc29vbicgOiAnJ31gO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnBpbGxOZXh0RXZlbnQudGV4dENvbnRlbnQgPSAnTk8gRlVSVEhFUiBTSE9DS1MnO1xuICAgICAgdGhpcy5waWxsTmV4dEV2ZW50LmNsYXNzTmFtZSA9ICdzdGF0dXMtcGlsbCc7XG4gICAgfVxuXG4gICAgLy8gSW50ZXJ2ZW50aW9uc1xuICAgIGZvciAoY29uc3QgY2ZnIG9mIElOVEVSVkVOVElPTlMpIHtcbiAgICAgIGNvbnN0IGVsID0gdGhpcy5pbnRlcnZlbnRpb25FbHMuZ2V0KGNmZy5pZCk7XG4gICAgICBpZiAoIWVsKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGx2bCA9IHNuYXAuaW50ZXJ2ZW50aW9uc1tjZmcuaWRdO1xuICAgICAgY29uc3QgdGllciA9IGNmZy50aWVyc1tsdmxdO1xuICAgICAgZWwuY2FyZC5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBsdmwgPiAwKTtcbiAgICAgIGVsLmNvc3QudGV4dENvbnRlbnQgPSBgJCR7dGllci5jb3N0UGVyV2Vla31rL3drYDtcbiAgICAgIGVsLmVmZmVjdC50ZXh0Q29udGVudCA9IHRpZXIuc3VtbWFyeTtcbiAgICAgIGVsLmJ1dHRvbnMuZm9yRWFjaCgoYiwgaWR4KSA9PiB7XG4gICAgICAgIGIuY2xhc3NMaXN0LnRvZ2dsZSgnc2VsZWN0ZWQnLCBpZHggPT09IGx2bCk7XG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBTb2NpYWwgc3RyYWluIG1ldGVyXG4gICAgdGhpcy52YWxTdHJhaW4udGV4dENvbnRlbnQgPSBgJHtzbmFwLnNvY2lhbFN0cmFpbn0gLyAxMDBgO1xuICAgIHRoaXMuYmFyU3RyYWluLnN0eWxlLndpZHRoID0gYCR7c25hcC5zb2NpYWxTdHJhaW59JWA7XG4gICAgdGhpcy5iYXJTdHJhaW4uc3R5bGUuYmFja2dyb3VuZCA9XG4gICAgICBzbmFwLnNvY2lhbFN0cmFpbiA+PSA0MCA/ICcjZWY0NDQ0JyA6IHNuYXAuc29jaWFsU3RyYWluID49IDIyID8gJyNmNTllMGInIDogJyMyZGQ0YmYnO1xuXG4gICAgLy8gRW5kIFJlcG9ydCBpZiBmaW5pc2hlZFxuICAgIGlmIChzbmFwLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJyAmJiBzbmFwLmVuZFJlcG9ydCkge1xuICAgICAgdGhpcy5yZW5kZXJFbmRSZXBvcnQoc25hcC5lbmRSZXBvcnQpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUga3BpQnVkZ2V0Q2FyZFdhcm5pbmcobG93OiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgY2FyZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdrcGktYnVkZ2V0LWNhcmQnKSE7XG4gICAgY2FyZC5jbGFzc0xpc3QudG9nZ2xlKCdhbGVydC13YXJuJywgbG93KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyRW5kUmVwb3J0KHJlcDogRW5kUmVwb3J0KTogdm9pZCB7XG4gICAgdGhpcy5lbmRFeWVicm93LnRleHRDb250ZW50ID1cbiAgICAgIHJlcC5vdXRjb21lID09PSAnY29sbGFwc2VkJ1xuICAgICAgICA/ICdFTUVSR0VOQ1kgSU5URVJWRU5USU9OJ1xuICAgICAgICA6IHJlcC5vdXRjb21lID09PSAnY29udGFpbmVkJ1xuICAgICAgICA/ICdFQVJMWSBDT05UQUlOTUVOVCBBQ0hJRVZFRCdcbiAgICAgICAgOiAnMjYtV0VFSyBTRUFTT04gQ09NUExFVEUnO1xuICAgIHRoaXMuZW5kVGl0bGUudGV4dENvbnRlbnQgPSByZXAudGl0bGU7XG4gICAgdGhpcy5lbmRTdW1tYXJ5LnRleHRDb250ZW50ID0gcmVwLnN1bW1hcnk7XG4gICAgdGhpcy5lbmRHcmFkZS50ZXh0Q29udGVudCA9IHJlcC5ncmFkZTtcbiAgICB0aGlzLmVuZEdyYWRlLmNsYXNzTmFtZSA9ICdncmFkZS1iYWRnZSc7XG4gICAgaWYgKHJlcC5ncmFkZSA9PT0gJ0YnIHx8IHJlcC5ncmFkZSA9PT0gJ0QnKSB7XG4gICAgICB0aGlzLmVuZEdyYWRlLmNsYXNzTGlzdC5hZGQoJ2dyYWRlLWJhZCcpO1xuICAgIH0gZWxzZSBpZiAocmVwLmdyYWRlID09PSAnQycgfHwgcmVwLmdyYWRlID09PSAnQicpIHtcbiAgICAgIHRoaXMuZW5kR3JhZGUuY2xhc3NMaXN0LmFkZCgnZ3JhZGUtbWlkJyk7XG4gICAgfVxuXG4gICAgdGhpcy5lbmRNZXRyaWNzLmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJlbmQtbWV0cmljXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJlbmQtbWV0cmljLWxhYmVsXCI+RklOQUwgU0NPUkU8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImVuZC1tZXRyaWMtdmFsXCI+JHtyZXAuc2NvcmV9IC8gMTAwPC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJlbmQtbWV0cmljXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJlbmQtbWV0cmljLWxhYmVsXCI+UEVBSyBJQ1UgREVNQU5EPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJlbmQtbWV0cmljLXZhbFwiPiR7cmVwLnBlYWtJY3V9IC8gMTYwPC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJlbmQtbWV0cmljXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJlbmQtbWV0cmljLWxhYmVsXCI+T1ZFUkxPQUQgV0VFS1M8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImVuZC1tZXRyaWMtdmFsXCI+JHtyZXAub3ZlcmxvYWRXZWVrc30gd2tzPC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJlbmQtbWV0cmljXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJlbmQtbWV0cmljLWxhYmVsXCI+RklOQUwgSU1NVU5JVFk8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImVuZC1tZXRyaWMtdmFsXCI+JHtyZXAuZmluYWxJbW11bmVQY3R9JTwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiZW5kLW1ldHJpY1wiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwiZW5kLW1ldHJpYy1sYWJlbFwiPlRPVEFMIElORkVDVEVEPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJlbmQtbWV0cmljLXZhbFwiPiR7cmVwLnRvdGFsSW5mZWN0ZWRQY3R9JTwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiZW5kLW1ldHJpY1wiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwiZW5kLW1ldHJpYy1sYWJlbFwiPkZJTkFMIFBBTklDPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJlbmQtbWV0cmljLXZhbFwiPiR7cmVwLmZpbmFsUGFuaWN9JTwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgYDtcbiAgfVxufVxuIiwgImltcG9ydCB7IENvbnNvbGVBdWRpbyB9IGZyb20gJy4vYXVkaW8nO1xuaW1wb3J0IHsgRGFzaGJvYXJkQ2hhcnRSZW5kZXJlciB9IGZyb20gJy4vcmVuZGVyL2NoYXJ0Q2FudmFzJztcbmltcG9ydCB7IFNpclNpbXVsYXRpb24gfSBmcm9tICcuL3NpbS9zaXJNb2RlbCc7XG5pbXBvcnQgeyBEYXNoYm9hcmRVSSB9IGZyb20gJy4vdWkvZGFzaGJvYXJkVUknO1xuaW1wb3J0IHR5cGUgeyBHYW1lSGFuZGxlLCBJbnRlcnZlbnRpb25JZCB9IGZyb20gJy4vdHlwZXMnO1xuXG5mdW5jdGlvbiBib290c3RyYXAoKTogdm9pZCB7XG4gIGNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzaW0tY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQgfCBudWxsO1xuICBpZiAoIWNhbnZhcykgdGhyb3cgbmV3IEVycm9yKCdNaXNzaW5nICNzaW0tY2FudmFzJyk7XG5cbiAgY29uc3QgYXVkaW8gPSBuZXcgQ29uc29sZUF1ZGlvKCk7XG4gIGNvbnN0IGNoYXJ0ID0gbmV3IERhc2hib2FyZENoYXJ0UmVuZGVyZXIoY2FudmFzKTtcblxuICBsZXQgdWk6IERhc2hib2FyZFVJO1xuXG4gIGNvbnN0IHNpbSA9IG5ldyBTaXJTaW11bGF0aW9uKHtcbiAgICBvblNob2NrU3RhcnQ6IChzaG9jaykgPT4ge1xuICAgICAgYXVkaW8ucGxheUFsZXJ0KCk7XG4gICAgICB1aS5zaG93QmFubmVyKHNob2NrLnNob3J0TGFiZWwsIGAke3Nob2NrLm5hbWV9OiAke3Nob2NrLmRlc2NyaXB0aW9ufWAsICd3YXJuJyk7XG4gICAgfSxcbiAgICBvbkljdUJyZWFjaDogKGljdSkgPT4ge1xuICAgICAgYXVkaW8ucGxheVdhcm5pbmcoKTtcbiAgICAgIHVpLnNob3dCYW5uZXIoXG4gICAgICAgICdJQ1UgT1ZFUkxPQUQnLFxuICAgICAgICBgSUNVIGRlbWFuZCBoaXQgJHtNYXRoLnJvdW5kKGljdSl9LzE2MCBiZWRzISBSb2xsaW5nIGVjb25vbWljIHJlc3RyaWN0aW9ucyAoLTM1JSBzdGlwZW5kKSBhY3RpdmUuYCxcbiAgICAgICAgJ2RhbmdlcidcbiAgICAgICk7XG4gICAgfSxcbiAgICBvbkJ1ZGdldFRyaW06IChtc2cpID0+IHtcbiAgICAgIGF1ZGlvLnBsYXlXYXJuaW5nKCk7XG4gICAgICB1aS5zaG93QmFubmVyKCdCVURHRVQnLCBtc2csICdpbmZvJyk7XG4gICAgfSxcbiAgICBvblNlYXNvbkVuZDogKHJlcG9ydCkgPT4ge1xuICAgICAgYXVkaW8ucGxheUVuZChyZXBvcnQub3V0Y29tZSAhPT0gJ2NvbGxhcHNlZCcpO1xuICAgIH0sXG4gIH0pO1xuXG4gIGNvbnN0IGhhbmRsZVN0YXJ0ID0gKCkgPT4ge1xuICAgIHZvaWQgYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICBhdWRpby5wbGF5Q2xpY2soKTtcbiAgICBzaW0uc3RhcnQoKTtcbiAgICBzeW5jVUkoKTtcbiAgfTtcblxuICBjb25zdCBoYW5kbGVSZXNldCA9ICgpID0+IHtcbiAgICB2b2lkIGF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgc2ltLnJlc2V0KCdwbGF5aW5nJyk7XG4gICAgc3luY1VJKCk7XG4gIH07XG5cbiAgdWkgPSBuZXcgRGFzaGJvYXJkVUkoe1xuICAgIG9uU3RhcnQ6IGhhbmRsZVN0YXJ0LFxuICAgIG9uUGxheVRvZ2dsZTogKCkgPT4ge1xuICAgICAgdm9pZCBhdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICBzaW0udG9nZ2xlUGF1c2VkKCk7XG4gICAgICBzeW5jVUkoKTtcbiAgICB9LFxuICAgIG9uU3RlcFdlZWs6ICgpID0+IHtcbiAgICAgIHZvaWQgYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIGF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgc2ltLnN0ZXBPbmVXZWVrKCk7XG4gICAgICBzeW5jVUkoKTtcbiAgICB9LFxuICAgIG9uU3BlZWRDaGFuZ2U6IChzcGQpID0+IHtcbiAgICAgIHZvaWQgYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIGF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgc2ltLnNldFNwZWVkKHNwZCk7XG4gICAgICBzeW5jVUkoKTtcbiAgICB9LFxuICAgIG9uUmVzZXQ6IGhhbmRsZVJlc2V0LFxuICAgIG9uVG9nZ2xlTXV0ZTogKCkgPT4ge1xuICAgICAgY29uc3QgbXV0ZWQgPSBhdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB1aS5zZXRNdXRlZExhYmVsKG11dGVkKTtcbiAgICB9LFxuICAgIG9uU2V0SW50ZXJ2ZW50aW9uOiAoaWQ6IEludGVydmVudGlvbklkLCBsZXZlbDogbnVtYmVyKSA9PiB7XG4gICAgICB2b2lkIGF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICBjb25zdCBwcmV2ID0gc2ltLmdldFNuYXBzaG90KCkuaW50ZXJ2ZW50aW9uc1tpZF07XG4gICAgICBpZiAoc2ltLnNldEludGVydmVudGlvbihpZCwgbGV2ZWwpKSB7XG4gICAgICAgIGF1ZGlvLnBsYXlUb2dnbGUobGV2ZWwgPiBwcmV2KTtcbiAgICAgICAgc3luY1VJKCk7XG4gICAgICB9XG4gICAgfSxcbiAgfSk7XG5cbiAgdWkuc2V0TXV0ZWRMYWJlbChhdWRpby5pc011dGVkKCkpO1xuXG4gIC8vIEZpcnN0LWdlc3R1cmUgYXVkaW8gdW5sb2NrIHNhZmV0eSBuZXRcbiAgY29uc3QgdW5sb2NrT25jZSA9ICgpID0+IHtcbiAgICB2b2lkIGF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdW5sb2NrT25jZSk7XG4gICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB1bmxvY2tPbmNlKTtcbiAgfTtcbiAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdW5sb2NrT25jZSwgeyBwYXNzaXZlOiB0cnVlIH0pO1xuICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHVubG9ja09uY2UsIHsgcGFzc2l2ZTogdHJ1ZSB9KTtcblxuICAvLyBLZXlib2FyZCBzaG9ydGN1dHNcbiAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgIGlmIChlLnJlcGVhdCkgcmV0dXJuO1xuICAgIGNvbnN0IHNuYXAgPSBzaW0uZ2V0U25hcHNob3QoKTtcbiAgICBpZiAoc25hcC5zY3JlZW4gPT09ICd0aXRsZScgJiYgKGUuY29kZSA9PT0gJ1NwYWNlJyB8fCBlLmNvZGUgPT09ICdFbnRlcicpKSB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICBoYW5kbGVTdGFydCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoZS5jb2RlID09PSAnU3BhY2UnICYmIHNuYXAuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgc2ltLnRvZ2dsZVBhdXNlZCgpO1xuICAgICAgc3luY1VJKCk7XG4gICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdLZXlOJyAmJiBzbmFwLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICBhdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHNpbS5zdGVwT25lV2VlaygpO1xuICAgICAgc3luY1VJKCk7XG4gICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdEaWdpdDEnKSB7XG4gICAgICBzaW0uc2V0U3BlZWQoMSk7XG4gICAgICBzeW5jVUkoKTtcbiAgICB9IGVsc2UgaWYgKGUuY29kZSA9PT0gJ0RpZ2l0MicpIHtcbiAgICAgIHNpbS5zZXRTcGVlZCgyKTtcbiAgICAgIHN5bmNVSSgpO1xuICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnRGlnaXQzJyB8fCBlLmNvZGUgPT09ICdEaWdpdDQnKSB7XG4gICAgICBzaW0uc2V0U3BlZWQoNCk7XG4gICAgICBzeW5jVUkoKTtcbiAgICB9IGVsc2UgaWYgKGUuY29kZSA9PT0gJ0tleVInICYmIHNuYXAuc2NyZWVuICE9PSAndGl0bGUnKSB7XG4gICAgICBoYW5kbGVSZXNldCgpO1xuICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnS2V5TScpIHtcbiAgICAgIGNvbnN0IG11dGVkID0gYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgdWkuc2V0TXV0ZWRMYWJlbChtdXRlZCk7XG4gICAgfVxuICB9KTtcblxuICAvLyBCYXNpYyBoYXJkd2FyZSBnYW1lcGFkIHBvbGxpbmcgKEEgPSBQbGF5L1BhdXNlIG9yIFN0YXJ0LCBYID0gKzEgV2VlaywgTEIvUkIgPSBTcGVlZClcbiAgbGV0IHByZXZHcEJ1dHRvbnM6IGJvb2xlYW5bXSA9IFtdO1xuICBmdW5jdGlvbiBwb2xsR2FtZXBhZCgpOiB2b2lkIHtcbiAgICBjb25zdCBwYWRzID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzPy4oKTtcbiAgICBpZiAoIXBhZHMpIHJldHVybjtcbiAgICBjb25zdCBncCA9IHBhZHNbMF07XG4gICAgaWYgKCFncCkgcmV0dXJuO1xuICAgIGNvbnN0IHByZXNzZWQgPSAoaWR4OiBudW1iZXIpID0+IEJvb2xlYW4oZ3AuYnV0dG9uc1tpZHhdPy5wcmVzc2VkICYmICFwcmV2R3BCdXR0b25zW2lkeF0pO1xuICAgIGNvbnN0IHNuYXAgPSBzaW0uZ2V0U25hcHNob3QoKTtcbiAgICBpZiAocHJlc3NlZCgwKSkge1xuICAgICAgaWYgKHNuYXAuc2NyZWVuID09PSAndGl0bGUnKSBoYW5kbGVTdGFydCgpO1xuICAgICAgZWxzZSBpZiAoc25hcC5zY3JlZW4gPT09ICdnYW1lb3ZlcicpIGhhbmRsZVJlc2V0KCk7XG4gICAgICBlbHNlIHtcbiAgICAgICAgc2ltLnRvZ2dsZVBhdXNlZCgpO1xuICAgICAgICBzeW5jVUkoKTtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKHByZXNzZWQoMikgJiYgc25hcC5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgc2ltLnN0ZXBPbmVXZWVrKCk7XG4gICAgICBzeW5jVUkoKTtcbiAgICB9XG4gICAgaWYgKHByZXNzZWQoNCkpIHtcbiAgICAgIHNpbS5zZXRTcGVlZChzbmFwLnNwZWVkID09PSA0ID8gMiA6IDEpO1xuICAgICAgc3luY1VJKCk7XG4gICAgfVxuICAgIGlmIChwcmVzc2VkKDUpKSB7XG4gICAgICBzaW0uc2V0U3BlZWQoc25hcC5zcGVlZCA9PT0gMSA/IDIgOiA0KTtcbiAgICAgIHN5bmNVSSgpO1xuICAgIH1cbiAgICBwcmV2R3BCdXR0b25zID0gZ3AuYnV0dG9ucy5tYXAoKGIpID0+IGIucHJlc3NlZCk7XG4gIH1cblxuICAvLyBFeHBvc2UgZGV0ZXJtaW5pc3RpYyB3aW5kb3cuZ2FtZSBoYW5kbGUgZm9yIHBsYXl0ZXN0aW5nICYgZGVidWdnaW5nXG4gIGNvbnN0IGdhbWVIYW5kbGU6IEdhbWVIYW5kbGUgPSB7XG4gICAgc3RhdGU6IHtcbiAgICAgIHNjcmVlbjogJ3RpdGxlJyxcbiAgICAgIHNjb3JlOiAxMDAsXG4gICAgICBsaXZlczogMyxcbiAgICAgIHdlZWs6IDAsXG4gICAgICBydDogMi4yLFxuICAgICAgaWN1OiA0LFxuICAgICAgYnVkZ2V0OiA3NSxcbiAgICAgIHBhbmljOiA4LFxuICAgICAgcGF1c2VkOiBmYWxzZSxcbiAgICAgIHBsYXllcjogeyB4OiAwLCB5OiAwIH0sXG4gICAgfSxcbiAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICBzaW0udXBkYXRlKHNlY29uZHMpO1xuICAgICAgc3luY1VJKCk7XG4gICAgfSxcbiAgICBwYXVzZSgpIHtcbiAgICAgIHNpbS5zZXRQYXVzZWQodHJ1ZSk7XG4gICAgICBzeW5jVUkoKTtcbiAgICB9LFxuICAgIHJlc3VtZSgpIHtcbiAgICAgIHNpbS5zZXRQYXVzZWQoZmFsc2UpO1xuICAgICAgc3luY1VJKCk7XG4gICAgfSxcbiAgICBzdGVwV2VlaygpIHtcbiAgICAgIHNpbS5zdGVwT25lV2VlaygpO1xuICAgICAgc3luY1VJKCk7XG4gICAgfSxcbiAgICBzZXRJbnRlcnZlbnRpb24oaWQ6IEludGVydmVudGlvbklkLCBsZXZlbDogbnVtYmVyKSB7XG4gICAgICBzaW0uc2V0SW50ZXJ2ZW50aW9uKGlkLCBsZXZlbCk7XG4gICAgICBzeW5jVUkoKTtcbiAgICB9LFxuICAgIHN0YXJ0OiBoYW5kbGVTdGFydCxcbiAgICByZXNldDogaGFuZGxlUmVzZXQsXG4gIH07XG4gIHdpbmRvdy5nYW1lID0gZ2FtZUhhbmRsZTtcblxuICBmdW5jdGlvbiBzeW5jU3RhdGVIYW5kbGUoKTogdm9pZCB7XG4gICAgY29uc3QgcyA9IHNpbS5nZXRTbmFwc2hvdCgpO1xuICAgIGdhbWVIYW5kbGUuc3RhdGUuc2NyZWVuID0gcy5zY3JlZW47XG4gICAgZ2FtZUhhbmRsZS5zdGF0ZS5zY29yZSA9IHMuc2NvcmU7XG4gICAgZ2FtZUhhbmRsZS5zdGF0ZS5saXZlcyA9IE1hdGgubWF4KDAsIE1hdGguY2VpbCgoMTAwIC0gcy5wYW5pYykgLyAzNCkpO1xuICAgIGdhbWVIYW5kbGUuc3RhdGUud2VlayA9IE51bWJlcihzLndlZWsudG9GaXhlZCgyKSk7XG4gICAgZ2FtZUhhbmRsZS5zdGF0ZS5ydCA9IE51bWJlcihzLnJ0LnRvRml4ZWQoMikpO1xuICAgIGdhbWVIYW5kbGUuc3RhdGUuaWN1ID0gTWF0aC5yb3VuZChzLmljdSk7XG4gICAgZ2FtZUhhbmRsZS5zdGF0ZS5idWRnZXQgPSBNYXRoLnJvdW5kKHMuYnVkZ2V0KTtcbiAgICBnYW1lSGFuZGxlLnN0YXRlLnBhbmljID0gTWF0aC5yb3VuZChzLnBhbmljKTtcbiAgICBnYW1lSGFuZGxlLnN0YXRlLnBhdXNlZCA9IHMucGF1c2VkO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY1VJKCk6IHZvaWQge1xuICAgIGNvbnN0IHNuYXAgPSBzaW0uZ2V0U25hcHNob3QoKTtcbiAgICB1aS5yZW5kZXIoc25hcCk7XG4gICAgc3luY1N0YXRlSGFuZGxlKCk7XG4gIH1cblxuICAvLyBSZXNwb25zaXZlIHJlc2l6ZVxuICBjb25zdCBvblJlc2l6ZSA9ICgpID0+IHtcbiAgICBjaGFydC5yZXNpemUoKTtcbiAgICBjaGFydC5yZW5kZXIoc2ltLmdldFNuYXBzaG90KCksIDApO1xuICB9O1xuICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgb25SZXNpemUpO1xuXG4gIC8vIFdhaXQgZm9yIGZvbnRzIHRvIGxvYWQgZm9yIGNyaXNwIGNhbnZhcyBsYWJlbHMsIHRoZW4gcnVuIGluaXRpYWwgcmVzaXplXG4gIGNoYXJ0LnJlc2l6ZSgpO1xuICBzeW5jVUkoKTtcbiAgZG9jdW1lbnQuZm9udHM/LnJlYWR5LnRoZW4oKCkgPT4ge1xuICAgIGNoYXJ0LnJlc2l6ZSgpO1xuICAgIGNoYXJ0LnJlbmRlcihzaW0uZ2V0U25hcHNob3QoKSwgMCk7XG4gIH0pO1xuXG4gIC8vIE1haW4gYW5pbWF0aW9uIGxvb3BcbiAgbGV0IGxhc3RUcyA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICBsZXQgdWlBY2N1bSA9IDA7XG5cbiAgZnVuY3Rpb24gZnJhbWUodHM6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHJhd0R0ID0gKHRzIC0gbGFzdFRzKSAvIDEwMDA7XG4gICAgbGFzdFRzID0gdHM7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjEsIE1hdGgubWF4KDAsIHJhd0R0KSk7XG5cbiAgICBwb2xsR2FtZXBhZCgpO1xuICAgIHNpbS51cGRhdGUoZHQpO1xuXG4gICAgY29uc3Qgc25hcCA9IHNpbS5nZXRTbmFwc2hvdCgpO1xuICAgIGNoYXJ0LnJlbmRlcihzbmFwLCBkdCk7XG5cbiAgICB1aUFjY3VtICs9IGR0O1xuICAgIGlmICh1aUFjY3VtID49IDAuMDggfHwgc25hcC5zY3JlZW4gPT09ICdnYW1lb3ZlcicpIHtcbiAgICAgIHVpQWNjdW0gPSAwO1xuICAgICAgdWkucmVuZGVyKHNuYXApO1xuICAgICAgc3luY1N0YXRlSGFuZGxlKCk7XG4gICAgfVxuXG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGZyYW1lKTtcbiAgfVxuXG4gIHJlcXVlc3RBbmltYXRpb25GcmFtZShmcmFtZSk7XG59XG5cbmlmIChkb2N1bWVudC5yZWFkeVN0YXRlID09PSAnbG9hZGluZycpIHtcbiAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignRE9NQ29udGVudExvYWRlZCcsIGJvb3RzdHJhcCk7XG59IGVsc2Uge1xuICBib290c3RyYXAoKTtcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7O0FBNERBLE1BQU0sMEJBQTBCO0FBR2hDLE1BQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFdBQVMsZ0JBQThDO0FBQ3JELFdBQVEsV0FBK0M7QUFBQSxFQUN6RDtBQUVBLFdBQVMsZ0JBQ1AsU0FDQSxJQUNZO0FBQ1osUUFBSSxpQkFBaUIsSUFBSSxPQUFPLEdBQUc7QUFDakMsYUFBTyxRQUFRLE9BQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsSUFDM0Q7QUFDQSxXQUFPLElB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
