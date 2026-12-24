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
  var ObservatoryAudio = class {
    audio;
    unlocked = false;
    bgmLoaded = false;
    bgmStarted = false;
    lastTickAt = 0;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.55,
        muteStorageKey: "portfolio_storm_watch_mute"
      });
    }
    async preload() {
      try {
        const res = await this.audio.load({
          bgm: "assets/audio/observatory_bgm.mp3"
        });
        this.bgmLoaded = res.loaded.includes("bgm");
      } catch {
        this.bgmLoaded = false;
      }
    }
    unlockAndStartBgm() {
      this.audio.unlock();
      this.unlocked = true;
      if (this.bgmLoaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 1200 });
      }
    }
    toggleMute() {
      this.audio.toggleMute();
      return this.audio.isMuted();
    }
    isMuted() {
      return this.audio.isMuted();
    }
    withSfxContext(fn) {
      if (this.audio.isMuted()) return;
      if (!this.unlocked) {
        this.audio.unlock();
        this.unlocked = true;
      }
      const ctx = this.audio.context;
      const dest = this.audio.sfxGain;
      if (!ctx || !dest) return;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {
        });
      }
      fn(ctx, dest, ctx.currentTime);
    }
    playSliderTick(pitchFactor = 1) {
      const nowMs = performance.now();
      if (nowMs - this.lastTickAt < 45) return;
      this.lastTickAt = nowMs;
      this.withSfxContext((ctx, dest, now) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const freq = 520 + pitchFactor * 260;
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.035);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.04);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + 0.045);
      });
    }
    playClick() {
      this.withSfxContext((ctx, dest, now) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(440, now + 0.055);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.06);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + 0.065);
      });
    }
    playBullChime() {
      this.withSfxContext((ctx, dest, now) => {
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          const t = now + idx * 0.07;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(1e-3, t);
          gain.gain.linearRampToValueAtTime(0.1, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.36);
          osc.connect(gain);
          gain.connect(dest);
          osc.start(t);
          osc.stop(t + 0.38);
        });
      });
    }
    playStormAlert() {
      this.withSfxContext((ctx, dest, now) => {
        const bufferSize = Math.floor(ctx.sampleRate * 0.6);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.22));
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(280, now);
        filter.frequency.exponentialRampToValueAtTime(75, now + 0.55);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.32, now);
        nGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.58);
        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(dest);
        noise.start(now);
        const osc = ctx.createOscillator();
        const oGain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(210, now + 0.28);
        oGain.gain.setValueAtTime(0.09, now);
        oGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.3);
        osc.connect(oGain);
        oGain.connect(dest);
        osc.start(now);
        osc.stop(now + 0.32);
      });
    }
    playPanicLock() {
      this.withSfxContext((ctx, dest, now) => {
        const freqs = [880, 587.33];
        freqs.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "square";
          const t = now + i * 0.08;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.075, t);
          gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.14);
          osc.connect(gain);
          gain.connect(dest);
          osc.start(t);
          osc.stop(t + 0.16);
        });
      });
    }
    playRebalance() {
      this.withSfxContext((ctx, dest, now) => {
        const notes = [440, 554.37, 659.25, 880];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          const t = now + i * 0.055;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.09, t);
          gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.24);
          osc.connect(gain);
          gain.connect(dest);
          osc.start(t);
          osc.stop(t + 0.26);
        });
      });
    }
    playVictoryFanfare() {
      this.withSfxContext((ctx, dest, now) => {
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          const t = now + i * 0.08;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(1e-3, t);
          gain.gain.linearRampToValueAtTime(0.11, t + 0.03);
          gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.75);
          osc.connect(gain);
          gain.connect(dest);
          osc.start(t);
          osc.stop(t + 0.78);
        });
      });
    }
    dispose() {
      this.audio.dispose();
    }
  };

  // src/simulation.ts
  var STARTING_CAPITAL = 1e5;
  var TOTAL_YEARS = 20;
  var QUARTERS_PER_YEAR = 4;
  var TOTAL_QUARTERS = TOTAL_YEARS * QUARTERS_PER_YEAR;
  var ASSET_KEYS = ["cash", "singleStock", "bonds", "indexFund"];
  var ASSET_META = {
    cash: {
      key: "cash",
      label: "Cash (Under Mattress)",
      shortLabel: "Cash",
      color: "#94a3b8",
      glow: "rgba(148, 163, 184, 0.45)",
      riskTag: "Inflation Risk",
      summary: "0% nominal return. Feels safe, but inflation silently erodes purchasing power."
    },
    singleStock: {
      key: "singleStock",
      label: "Single-Stock Gamble",
      shortLabel: "Single Stock",
      color: "#f43f5e",
      glow: "rgba(244, 63, 94, 0.5)",
      riskTag: "Extreme Risk",
      summary: "Explosive upside in booms, but catastrophic drawdown risk in crashes or company shocks."
    },
    bonds: {
      key: "bonds",
      label: "Bond-Heavy Shield",
      shortLabel: "Bonds",
      color: "#38bdf8",
      glow: "rgba(56, 189, 248, 0.5)",
      riskTag: "Rate Sensitive",
      summary: "Steady yield that cushions stock crashes, but dips during sudden interest rate spikes."
    },
    indexFund: {
      key: "indexFund",
      label: "Diversified Index Mix",
      shortLabel: "Index Fund",
      color: "#10b981",
      glow: "rgba(16, 185, 129, 0.5)",
      riskTag: "Balanced Growth",
      summary: "Broad market ownership with moderate volatility and resilient long-term compounding."
    }
  };
  var PORTFOLIO_PRESETS = [
    {
      id: "cash_mattress",
      name: "Cash Mattress",
      shortName: "Cash",
      tagline: "100% Cash \u2014 zero volatility, steady inflation erosion",
      allocation: { cash: 100, singleStock: 0, bonds: 0, indexFund: 0 },
      color: "#94a3b8"
    },
    {
      id: "single_stock",
      name: "Single-Stock Gamble",
      shortName: "Single Stock",
      tagline: "85% Single Stock, 15% Cash \u2014 boom-or-bust volatility",
      allocation: { cash: 15, singleStock: 85, bonds: 0, indexFund: 0 },
      color: "#f43f5e"
    },
    {
      id: "bond_shield",
      name: "Bond Shield",
      shortName: "Bond Shield",
      tagline: "75% Bonds, 15% Index, 10% Cash \u2014 defensive cushion",
      allocation: { cash: 10, singleStock: 0, bonds: 75, indexFund: 15 },
      color: "#38bdf8"
    },
    {
      id: "diversified_index",
      name: "Diversified Index",
      shortName: "Index Mix",
      tagline: "70% Index, 20% Bonds, 10% Cash \u2014 resilient compounding",
      allocation: { cash: 10, singleStock: 0, bonds: 20, indexFund: 70 },
      color: "#10b981"
    }
  ];
  var LIFE_STAGES = {
    age25: {
      id: "age25",
      startAge: 25,
      endAge: 45,
      label: "Age 25 \u2014 Long Horizon",
      shortLabel: "Age 25 \u2192 45",
      annualCashflowReal: 2400,
      // +$600/qtr real savings contribution
      description: "Accumulation phase (+$2.4k/yr real savings). Time is on your side to ride out crashes."
    },
    age60: {
      id: "age60",
      startAge: 60,
      endAge: 80,
      label: "Age 60 \u2014 Near Retirement",
      shortLabel: "Age 60 \u2192 80",
      annualCashflowReal: -3600,
      // -$900/qtr real living withdrawal
      description: "Withdrawal phase (-$3.6k/yr real). Early crashes hurt more\u2014sequence-of-returns risk matters."
    }
  };
  var REGIME_META = {
    calm: {
      label: "Steady Trade Winds",
      color: "#38bdf8",
      bg: "rgba(56, 189, 248, 0.14)",
      icon: "\u25CE"
    },
    bull: {
      label: "Emerald Bull Breeze",
      color: "#10b981",
      bg: "rgba(16, 185, 129, 0.16)",
      icon: "\u25B2"
    },
    inflation: {
      label: "Amber Inflation Haze",
      color: "#f59e0b",
      bg: "rgba(245, 158, 11, 0.16)",
      icon: "\u2600"
    },
    rate_shock: {
      label: "Icy Rate Shock",
      color: "#60a5fa",
      bg: "rgba(96, 165, 250, 0.18)",
      icon: "\u2744"
    },
    crash: {
      label: "Crimson Crash Storm",
      color: "#f43f5e",
      bg: "rgba(244, 63, 94, 0.2)",
      icon: "\u26A1"
    }
  };
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }
  function cloneAllocation(a) {
    return {
      cash: a.cash,
      singleStock: a.singleStock,
      bonds: a.bonds,
      indexFund: a.indexFund
    };
  }
  function rebalanceAllocationSlider(current, changedKey, newValue) {
    const targetVal = Math.round(clamp(newValue, 0, 100));
    const others = ASSET_KEYS.filter((k) => k !== changedKey);
    const remaining = 100 - targetVal;
    const otherSum = others.reduce((acc, k) => acc + current[k], 0);
    const next = cloneAllocation(current);
    next[changedKey] = targetVal;
    if (remaining === 0) {
      for (const k of others) next[k] = 0;
      return next;
    }
    if (otherSum <= 0) {
      const base = Math.floor(remaining / others.length);
      let leftover = remaining - base * others.length;
      for (const k of others) {
        next[k] = base + (leftover > 0 ? 1 : 0);
        if (leftover > 0) leftover--;
      }
      return next;
    }
    const exact = others.map((k) => ({
      key: k,
      raw: current[k] / otherSum * remaining
    }));
    let floorSum = 0;
    for (const item of exact) {
      const fl = Math.floor(item.raw);
      next[item.key] = fl;
      floorSum += fl;
    }
    let diff = remaining - floorSum;
    exact.sort((a, b) => b.raw - Math.floor(b.raw) - (a.raw - Math.floor(a.raw)));
    for (let i = 0; i < diff; i++) {
      next[exact[i % exact.length].key] += 1;
    }
    return next;
  }
  function matchPresetId(alloc) {
    for (const p of PORTFOLIO_PRESETS) {
      if (Math.abs(p.allocation.cash - alloc.cash) <= 1 && Math.abs(p.allocation.singleStock - alloc.singleStock) <= 1 && Math.abs(p.allocation.bonds - alloc.bonds) <= 1 && Math.abs(p.allocation.indexFund - alloc.indexFund) <= 1) {
        return p.id;
      }
    }
    return null;
  }
  function generateWeatherTimeline(seed) {
    const rng = mulberry32(seed);
    const randRange = (lo, hi) => lo + rng() * (hi - lo);
    const timeline = [];
    const crash1Start = 12 + Math.floor(rng() * 4);
    const inflationStart = 28 + Math.floor(rng() * 4);
    const rateShockStart = inflationStart + 5;
    const crash2Start = 52 + Math.floor(rng() * 5);
    for (let q = 0; q < TOTAL_QUARTERS; q++) {
      const year = Math.floor(q / QUARTERS_PER_YEAR) + 1;
      const quarter = q % QUARTERS_PER_YEAR + 1;
      let regime = "calm";
      let headline = "Steady Market Currents";
      let subtitle = "Moderate economic growth with normal inflation (~2.5%).";
      let annualInf = randRange(0.021, 0.031);
      let rCash = 0;
      let rSingle = randRange(-0.04, 0.085);
      let rBonds = randRange(7e-3, 0.015);
      let rIndex = randRange(0.012, 0.034);
      let isStormTrigger = false;
      let stormTitle;
      let stormPrompt;
      let stormType;
      if (q >= 4 && q < crash1Start) {
        regime = "bull";
        headline = "Emerald Bull Market Breeze";
        subtitle = "Strong earnings momentum lifts equities; single stocks surge.";
        annualInf = randRange(0.022, 0.034);
        rSingle = randRange(0.05, 0.14);
        rBonds = randRange(6e-3, 0.014);
        rIndex = randRange(0.028, 0.056);
      } else if (q >= crash1Start && q < crash1Start + 4) {
        regime = "crash";
        headline = "Crimson Market Crash";
        subtitle = "Credit freeze triggers a sharp selloff; investors flee to bonds.";
        annualInf = randRange(0.012, 0.022);
        rSingle = randRange(-0.24, -0.14);
        rBonds = randRange(0.018, 0.036);
        rIndex = randRange(-0.11, -0.065);
        if (q === crash1Start + 1) {
          isStormTrigger = true;
          stormType = "crash";
          stormTitle = "STORM ALERT: Tech & Credit Crash";
          stormPrompt = "Equities are tumbling fast as panic spreads across the trading floor. Bonds are holding steady. How do you respond?";
        }
      } else if (q >= crash1Start + 4 && q < inflationStart) {
        regime = "bull";
        headline = "Post-Storm Recovery Rally";
        subtitle = "Discounted equities rebound strongly as confidence returns.";
        annualInf = randRange(0.02, 0.032);
        rSingle = randRange(0.04, 0.13);
        rBonds = randRange(6e-3, 0.015);
        rIndex = randRange(0.032, 0.062);
      } else if (q >= inflationStart && q < rateShockStart) {
        regime = "inflation";
        headline = "Amber Inflation Spike";
        subtitle = "Consumer prices surge above 7%/yr\u2014cash purchasing power shrinks rapidly!";
        annualInf = randRange(0.068, 0.092);
        rSingle = randRange(-0.05, 0.07);
        rBonds = randRange(-0.018, 4e-3);
        rIndex = randRange(5e-3, 0.032);
      } else if (q >= rateShockStart && q < rateShockStart + 4) {
        regime = "rate_shock";
        headline = "Icy Interest Rate Shock";
        subtitle = "Central bank hikes rates aggressively to cool inflation; bond prices dip.";
        annualInf = randRange(0.045, 0.064);
        rSingle = randRange(-0.14, -0.04);
        rBonds = randRange(-0.048, -0.026);
        rIndex = randRange(-0.055, -0.015);
        if (q === rateShockStart + 1) {
          isStormTrigger = true;
          stormType = "rate_shock";
          stormTitle = "STORM ALERT: Interest Rate Shock";
          stormPrompt = "Rapid central bank rate hikes are pressuring both bonds and high-valuation stocks while inflation stays elevated. What is your move?";
        }
      } else if (q >= crash2Start && q < crash2Start + 4) {
        regime = "crash";
        headline = "Global Recession & Earnings Shock";
        subtitle = "Single-stock flagship suffers an earnings collapse amid broad recession.";
        annualInf = randRange(0.018, 0.032);
        rSingle = randRange(-0.28, -0.16);
        rBonds = randRange(0.02, 0.038);
        rIndex = randRange(-0.105, -0.058);
        if (q === crash2Start + 1) {
          isStormTrigger = true;
          stormType = "crash";
          stormTitle = "STORM ALERT: Recession & Stock Shock";
          stormPrompt = "A severe recession plus a flagship company scandal is hammering concentrated stocks. Will you panic-sell to cash, hold steady, or buy the dip?";
        }
      } else if (q >= crash2Start + 4 && q < crash2Start + 12) {
        regime = "bull";
        headline = "Long-Horizon Expansion";
        subtitle = "Broad innovation cycle rewards diversified portfolios with steady compounding.";
        annualInf = randRange(0.022, 0.032);
        rSingle = randRange(0.02, 0.11);
        rBonds = randRange(9e-3, 0.017);
        rIndex = randRange(0.028, 0.054);
      }
      timeline.push({
        quarterIndex: q,
        year,
        quarter,
        regime,
        headline,
        subtitle,
        annualizedInflation: annualInf,
        returns: {
          cash: rCash,
          singleStock: rSingle,
          bonds: rBonds,
          indexFund: rIndex
        },
        isStormTrigger,
        stormTitle,
        stormPrompt,
        stormType
      });
    }
    return timeline;
  }
  function createTracker(alloc, capital) {
    return {
      holdings: {
        cash: alloc.cash / 100 * capital,
        singleStock: alloc.singleStock / 100 * capital,
        bonds: alloc.bonds / 100 * capital,
        indexFund: alloc.indexFund / 100 * capital
      },
      peakReal: capital,
      maxDrawdownPct: 0
    };
  }
  function totalNominal(holdings) {
    return holdings.cash + holdings.singleStock + holdings.bonds + holdings.indexFund;
  }
  function allocationFromHoldings(holdings) {
    const tot = totalNominal(holdings);
    if (tot <= 0.01) {
      return { cash: 100, singleStock: 0, bonds: 0, indexFund: 0 };
    }
    const raw = ASSET_KEYS.map((k) => ({ key: k, val: holdings[k] / tot * 100 }));
    const res = { cash: 0, singleStock: 0, bonds: 0, indexFund: 0 };
    let sum = 0;
    for (const item of raw) {
      res[item.key] = Math.floor(item.val);
      sum += res[item.key];
    }
    raw.sort((a, b) => b.val - Math.floor(b.val) - (a.val - Math.floor(a.val)));
    for (let i = 0; i < 100 - sum; i++) {
      res[raw[i].key] += 1;
    }
    return res;
  }
  function applyQuarterToTracker(tracker, weather, cpiAfter, quarterlyRealCashflow, rebalanceTarget) {
    for (const k of ASSET_KEYS) {
      tracker.holdings[k] = Math.max(0, tracker.holdings[k] * (1 + weather.returns[k]));
    }
    const nominalCashflow = quarterlyRealCashflow * cpiAfter;
    const currentTotal = totalNominal(tracker.holdings);
    if (nominalCashflow > 0) {
      const weights = rebalanceTarget ?? allocationFromHoldings(tracker.holdings);
      for (const k of ASSET_KEYS) {
        tracker.holdings[k] += nominalCashflow * (weights[k] / 100);
      }
    } else if (nominalCashflow < 0 && currentTotal > 0) {
      const withdrawAmt = Math.min(currentTotal, Math.abs(nominalCashflow));
      const scale = (currentTotal - withdrawAmt) / currentTotal;
      for (const k of ASSET_KEYS) {
        tracker.holdings[k] *= scale;
      }
    }
    if (rebalanceTarget) {
      const tot = totalNominal(tracker.holdings);
      for (const k of ASSET_KEYS) {
        tracker.holdings[k] = tot * (rebalanceTarget[k] / 100);
      }
    }
    const nom = totalNominal(tracker.holdings);
    const real = nom / cpiAfter;
    if (real > tracker.peakReal) {
      tracker.peakReal = real;
    }
    if (tracker.peakReal > 0) {
      const dd = (tracker.peakReal - real) / tracker.peakReal * 100;
      if (dd > tracker.maxDrawdownPct) {
        tracker.maxDrawdownPct = dd;
      }
    }
    return { nominal: nom, real };
  }
  var MarketSimulator = class {
    seed;
    screen = "title";
    lifeStage = "age25";
    timeline = [];
    quarterIndex = 0;
    isPlaying = false;
    speed = 1;
    cpi = 1;
    targetAllocation = cloneAllocation(PORTFOLIO_PRESETS[3].allocation);
    playerTracker = createTracker(this.targetAllocation, STARTING_CAPITAL);
    benchmarkTrackers = {};
    history = [];
    decisions = [];
    panicSoldCount = 0;
    rebalancedCount = 0;
    accumulatorSec = 0;
    constructor(seed = 202604) {
      this.seed = seed;
      this.reset(this.lifeStage, this.targetAllocation, seed, "title");
    }
    reset(stage = this.lifeStage, allocation = this.targetAllocation, newSeed, nextScreen = "playing") {
      if (newSeed !== void 0) {
        this.seed = newSeed;
      }
      this.lifeStage = stage;
      this.screen = nextScreen;
      this.timeline = generateWeatherTimeline(this.seed);
      this.quarterIndex = 0;
      this.isPlaying = false;
      this.cpi = 1;
      this.accumulatorSec = 0;
      this.targetAllocation = cloneAllocation(allocation);
      this.playerTracker = createTracker(this.targetAllocation, STARTING_CAPITAL);
      this.decisions = [];
      this.panicSoldCount = 0;
      this.rebalancedCount = 0;
      this.benchmarkTrackers = {};
      for (const preset of PORTFOLIO_PRESETS) {
        this.benchmarkTrackers[preset.id] = createTracker(preset.allocation, STARTING_CAPITAL);
      }
      const startAge = LIFE_STAGES[this.lifeStage].startAge;
      this.history = [
        {
          quarterIndex: 0,
          yearFraction: 0,
          age: startAge,
          nominal: STARTING_CAPITAL,
          real: STARTING_CAPITAL,
          cpi: 1,
          regime: "calm"
        }
      ];
    }
    setLifeStage(stage) {
      if (this.quarterIndex === 0) {
        this.lifeStage = stage;
        this.history[0].age = LIFE_STAGES[stage].startAge;
      } else {
        this.reset(stage, this.targetAllocation, this.seed, this.screen === "title" ? "title" : "playing");
      }
    }
    startFromTitle(stage) {
      if (stage) {
        this.lifeStage = stage;
      }
      this.reset(this.lifeStage, this.targetAllocation, this.seed, "playing");
      this.isPlaying = true;
    }
    setTargetAllocation(alloc, applyImmediately = true) {
      this.targetAllocation = cloneAllocation(alloc);
      if (applyImmediately) {
        const tot = totalNominal(this.playerTracker.holdings);
        for (const k of ASSET_KEYS) {
          this.playerTracker.holdings[k] = tot * (this.targetAllocation[k] / 100);
        }
      }
    }
    applyPreset(presetId) {
      const found = PORTFOLIO_PRESETS.find((p) => p.id === presetId);
      if (!found) return;
      this.setTargetAllocation(found.allocation, true);
    }
    setPlaying(playing) {
      if (this.screen === "gameover" || this.screen === "storm") {
        this.isPlaying = false;
        return;
      }
      this.isPlaying = playing;
    }
    setSpeed(speed) {
      this.speed = speed;
    }
    tick(dtSeconds) {
      if (this.screen !== "playing" || !this.isPlaying) {
        return { advancedQuarter: false, triggeredStorm: false, finished: false, regimeChanged: null };
      }
      const secPerQuarter = this.speed === 2 ? 0.32 : 0.65;
      this.accumulatorSec += dtSeconds;
      let advancedQuarter = false;
      let triggeredStorm = false;
      let finished = false;
      let regimeChanged = null;
      while (this.accumulatorSec >= secPerQuarter && this.screen === "playing" && this.isPlaying) {
        this.accumulatorSec -= secPerQuarter;
        const stepRes = this.advanceQuarter();
        if (stepRes.advanced) advancedQuarter = true;
        if (stepRes.regimeChanged) regimeChanged = stepRes.regimeChanged;
        if (stepRes.triggeredStorm) {
          triggeredStorm = true;
          break;
        }
        if (stepRes.finished) {
          finished = true;
          break;
        }
      }
      return { advancedQuarter, triggeredStorm, finished, regimeChanged };
    }
    stepOneYear() {
      if (this.screen === "title") {
        this.screen = "playing";
      }
      if (this.screen !== "playing") {
        return { triggeredStorm: false, finished: false, regimeChanged: null };
      }
      let triggeredStorm = false;
      let finished = false;
      let regimeChanged = null;
      for (let i = 0; i < QUARTERS_PER_YEAR; i++) {
        const res = this.advanceQuarter();
        if (res.regimeChanged) regimeChanged = res.regimeChanged;
        if (res.triggeredStorm) {
          triggeredStorm = true;
          break;
        }
        if (res.finished) {
          finished = true;
          break;
        }
      }
      return { triggeredStorm, finished, regimeChanged };
    }
    advanceQuarter() {
      if (this.quarterIndex >= TOTAL_QUARTERS) {
        this.screen = "gameover";
        this.isPlaying = false;
        return { advanced: false, triggeredStorm: false, finished: true, regimeChanged: null };
      }
      const prevRegime = this.quarterIndex > 0 ? this.timeline[this.quarterIndex - 1].regime : "calm";
      const weather = this.timeline[this.quarterIndex];
      const quarterlyInflation = Math.pow(1 + weather.annualizedInflation, 0.25) - 1;
      this.cpi *= 1 + quarterlyInflation;
      const stageCfg = LIFE_STAGES[this.lifeStage];
      const quarterlyRealCashflow = stageCfg.annualCashflowReal / QUARTERS_PER_YEAR;
      const playerRes = applyQuarterToTracker(
        this.playerTracker,
        weather,
        this.cpi,
        quarterlyRealCashflow
      );
      const isYearEnd = (this.quarterIndex + 1) % QUARTERS_PER_YEAR === 0;
      for (const preset of PORTFOLIO_PRESETS) {
        applyQuarterToTracker(
          this.benchmarkTrackers[preset.id],
          weather,
          this.cpi,
          quarterlyRealCashflow,
          isYearEnd ? preset.allocation : void 0
        );
      }
      this.quarterIndex += 1;
      const yearFraction = this.quarterIndex / QUARTERS_PER_YEAR;
      const age = stageCfg.startAge + yearFraction;
      this.history.push({
        quarterIndex: this.quarterIndex,
        yearFraction,
        age,
        nominal: playerRes.nominal,
        real: playerRes.real,
        cpi: this.cpi,
        regime: weather.regime,
        stormEvent: weather.isStormTrigger
      });
      const regimeChanged = weather.regime !== prevRegime ? weather.regime : null;
      if (this.quarterIndex >= TOTAL_QUARTERS) {
        this.screen = "gameover";
        this.isPlaying = false;
        return { advanced: true, triggeredStorm: false, finished: true, regimeChanged };
      }
      if (weather.isStormTrigger) {
        this.screen = "storm";
        this.isPlaying = false;
        return { advanced: true, triggeredStorm: true, finished: false, regimeChanged };
      }
      return { advanced: true, triggeredStorm: false, finished: false, regimeChanged };
    }
    resolveStorm(choice) {
      if (this.screen !== "storm") return;
      const lastIdx = Math.max(0, this.quarterIndex - 1);
      const weather = this.timeline[lastIdx];
      const stageCfg = LIFE_STAGES[this.lifeStage];
      const currentAge = Math.floor(stageCfg.startAge + this.quarterIndex / QUARTERS_PER_YEAR);
      const currentReal = totalNominal(this.playerTracker.holdings) / this.cpi;
      if (choice === "panic_sell") {
        this.panicSoldCount += 1;
        const cashOnly = { cash: 100, singleStock: 0, bonds: 0, indexFund: 0 };
        this.setTargetAllocation(cashOnly, true);
      } else if (choice === "rebalance") {
        this.rebalancedCount += 1;
        if (this.targetAllocation.cash >= 95) {
          this.setTargetAllocation(PORTFOLIO_PRESETS[3].allocation, true);
        } else {
          this.setTargetAllocation(this.targetAllocation, true);
        }
      }
      const lastPoint = this.history[this.history.length - 1];
      if (lastPoint) {
        lastPoint.decision = choice;
      }
      this.decisions.push({
        year: weather.year,
        age: currentAge,
        stormTitle: weather.stormTitle ?? weather.headline,
        choice,
        realValueAtDecision: currentReal
      });
      this.screen = "playing";
      this.isPlaying = true;
    }
    getSnapshot() {
      const stageCfg = LIFE_STAGES[this.lifeStage];
      const currentIdx = clamp(this.quarterIndex === 0 ? 0 : this.quarterIndex - 1, 0, TOTAL_QUARTERS - 1);
      const currentWeather = this.timeline[currentIdx];
      const nom = totalNominal(this.playerTracker.holdings);
      const real = nom / this.cpi;
      const realReturnPct = (real - STARTING_CAPITAL) / STARTING_CAPITAL * 100;
      const currentAlloc = allocationFromHoldings(this.playerTracker.holdings);
      const benchmarks = PORTFOLIO_PRESETS.map((preset) => {
        const tr = this.benchmarkTrackers[preset.id];
        const bNom = totalNominal(tr.holdings);
        const bReal = bNom / this.cpi;
        return {
          presetId: preset.id,
          name: preset.name,
          color: preset.color,
          finalNominal: bNom,
          finalReal: bReal,
          realReturnPct: (bReal - STARTING_CAPITAL) / STARTING_CAPITAL * 100,
          maxDrawdownPct: tr.maxDrawdownPct
        };
      });
      return {
        screen: this.screen,
        lifeStage: this.lifeStage,
        startAge: stageCfg.startAge,
        currentAge: stageCfg.startAge + this.quarterIndex / QUARTERS_PER_YEAR,
        quarterIndex: this.quarterIndex,
        totalQuarters: TOTAL_QUARTERS,
        year: Math.min(TOTAL_YEARS, Math.floor(this.quarterIndex / QUARTERS_PER_YEAR)),
        isPlaying: this.isPlaying,
        speed: this.speed,
        startingCapital: STARTING_CAPITAL,
        nominalValue: nom,
        realValue: real,
        realReturnPct,
        cpi: this.cpi,
        cumulativeInflationPct: (this.cpi - 1) * 100,
        annualizedInflationPct: currentWeather.annualizedInflation * 100,
        maxDrawdownPct: this.playerTracker.maxDrawdownPct,
        peakRealValue: this.playerTracker.peakReal,
        currentAllocation: currentAlloc,
        targetAllocation: cloneAllocation(this.targetAllocation),
        activePresetId: matchPresetId(this.targetAllocation),
        currentWeather,
        history: this.history,
        decisions: this.decisions,
        panicSoldCount: this.panicSoldCount,
        rebalancedCount: this.rebalancedCount,
        benchmarks,
        seed: this.seed
      };
    }
  };

  // src/chartCanvas.ts
  function formatMoneyShort(v) {
    if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
    if (v >= 1e3) return `$${Math.round(v / 1e3)}k`;
    return `$${Math.round(v)}`;
  }
  function formatMoneyFull(v) {
    return `$${Math.round(v).toLocaleString("en-US")}`;
  }
  var DualLineChartRenderer = class {
    canvas;
    ctx;
    width = 640;
    height = 280;
    hoverIndex = null;
    lastSnapshot = null;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not initialize 2D context for chart canvas");
      this.ctx = ctx;
      this.canvas.addEventListener("pointermove", this.onPointerMove);
      this.canvas.addEventListener("pointerdown", this.onPointerMove);
      this.canvas.addEventListener("pointerleave", this.onPointerLeave);
    }
    dispose() {
      this.canvas.removeEventListener("pointermove", this.onPointerMove);
      this.canvas.removeEventListener("pointerdown", this.onPointerMove);
      this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
    }
    onPointerMove = (e) => {
      if (!this.lastSnapshot || this.lastSnapshot.history.length < 2) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const padL = 56;
      const padR = 34;
      const plotW = Math.max(10, rect.width - padL - padR);
      const frac = Math.max(0, Math.min(1, (x - padL) / plotW));
      const targetYear = frac * TOTAL_YEARS;
      let bestIdx = 0;
      let bestDist = Infinity;
      const hist = this.lastSnapshot.history;
      for (let i = 0; i < hist.length; i++) {
        const d = Math.abs(hist[i].yearFraction - targetYear);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      this.hoverIndex = bestIdx;
      this.render(this.lastSnapshot);
    };
    onPointerLeave = () => {
      if (this.hoverIndex !== null) {
        this.hoverIndex = null;
        if (this.lastSnapshot) this.render(this.lastSnapshot);
      }
    };
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(220, Math.floor(rect.width));
      const h = Math.max(140, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = w;
      this.height = h;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (this.lastSnapshot) {
        this.render(this.lastSnapshot);
      }
    }
    render(snap) {
      this.lastSnapshot = snap;
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const hist = snap.history;
      ctx.clearRect(0, 0, w, h);
      const padL = 56;
      const padR = 34;
      const padT = 18;
      const padB = 30;
      const plotW = Math.max(40, w - padL - padR);
      const plotH = Math.max(40, h - padT - padB);
      let maxVal = STARTING_CAPITAL * 1.45;
      let minVal = STARTING_CAPITAL * 0.4;
      for (const pt of hist) {
        if (pt.nominal > maxVal) maxVal = pt.nominal;
        if (pt.real > maxVal) maxVal = pt.real;
        if (pt.real < minVal) minVal = pt.real;
        if (pt.nominal < minVal) minVal = pt.nominal;
      }
      maxVal = Math.ceil(maxVal * 1.1 / 25e3) * 25e3;
      minVal = Math.max(0, Math.floor(minVal * 0.85 / 25e3) * 25e3);
      const spanY = Math.max(25e3, maxVal - minVal);
      const xForYear = (yr) => padL + yr / TOTAL_YEARS * plotW;
      const yForVal = (val) => padT + plotH - (val - minVal) / spanY * plotH;
      if (hist.length > 1) {
        let segStart = 0;
        for (let i = 1; i <= hist.length; i++) {
          const curRegime = i < hist.length ? hist[i].regime : null;
          if (curRegime !== hist[segStart].regime || i === hist.length) {
            const rMeta = REGIME_META[hist[segStart].regime];
            if (hist[segStart].regime !== "calm") {
              const x0 = xForYear(hist[segStart].yearFraction);
              const x1 = xForYear(hist[Math.min(i, hist.length - 1)].yearFraction);
              ctx.fillStyle = rMeta.bg;
              ctx.fillRect(x0, padT, Math.max(1, x1 - x0), plotH);
            }
            segStart = i;
          }
        }
      }
      ctx.save();
      ctx.font = '700 11px "Space Mono", monospace';
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const gridSteps = 4;
      for (let i = 0; i <= gridSteps; i++) {
        const val = minVal + spanY * i / gridSteps;
        const y = yForVal(val);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();
        ctx.fillStyle = "rgba(186, 206, 232, 0.78)";
        ctx.fillText(formatMoneyShort(val), padL - 8, y);
      }
      const baseLineY = yForVal(STARTING_CAPITAL);
      if (baseLineY >= padT && baseLineY <= padT + plotH) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "rgba(250, 204, 21, 0.42)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(padL, baseLineY);
        ctx.lineTo(padL + plotW, baseLineY);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "rgba(250, 204, 21, 0.8)";
        ctx.textAlign = "left";
        ctx.font = '700 10px "Space Mono", monospace';
        ctx.fillText("Year 0 ($100k)", padL + 6, baseLineY - 8);
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.font = '700 11px "Space Mono", monospace';
      for (let yr = 0; yr <= TOTAL_YEARS; yr += 5) {
        const x = xForYear(yr);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + plotH);
        ctx.stroke();
        ctx.fillStyle = "rgba(186, 206, 232, 0.78)";
        const ageLabel = snap.startAge + yr;
        ctx.fillText(`Y${yr} (${ageLabel})`, x, padT + plotH + 8);
      }
      ctx.restore();
      if (hist.length < 1) return;
      if (hist.length > 1) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < hist.length; i++) {
          const x = xForYear(hist[i].yearFraction);
          const y = yForVal(hist[i].nominal);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let i = hist.length - 1; i >= 0; i--) {
          const x = xForYear(hist[i].yearFraction);
          const y = yForVal(hist[i].real);
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = "rgba(245, 158, 11, 0.13)";
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = "rgba(148, 197, 255, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      hist.forEach((pt, idx) => {
        const x = xForYear(pt.yearFraction);
        const y = yForVal(pt.nominal);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
      ctx.save();
      const lastPt = hist[hist.length - 1];
      const isUp = lastPt.real >= STARTING_CAPITAL;
      const realStroke = isUp ? "#10b981" : "#f43f5e";
      const realGlow = isUp ? "rgba(16, 185, 129, 0.55)" : "rgba(244, 63, 94, 0.55)";
      if (hist.length > 1) {
        const areaGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
        areaGrad.addColorStop(0, isUp ? "rgba(16, 185, 129, 0.24)" : "rgba(244, 63, 94, 0.22)");
        areaGrad.addColorStop(1, "rgba(7, 15, 28, 0.0)");
        ctx.beginPath();
        hist.forEach((pt, idx) => {
          const x = xForYear(pt.yearFraction);
          const y = yForVal(pt.real);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.lineTo(xForYear(lastPt.yearFraction), padT + plotH);
        ctx.lineTo(xForYear(hist[0].yearFraction), padT + plotH);
        ctx.closePath();
        ctx.fillStyle = areaGrad;
        ctx.fill();
      }
      ctx.strokeStyle = realStroke;
      ctx.lineWidth = 3;
      ctx.shadowColor = realGlow;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      hist.forEach((pt, idx) => {
        const x = xForYear(pt.yearFraction);
        const y = yForVal(pt.real);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
      for (const pt of hist) {
        if (pt.decision || pt.stormEvent) {
          const x = xForYear(pt.yearFraction);
          const y = yForVal(pt.real);
          ctx.save();
          let dotColor = "#f43f5e";
          if (pt.decision === "rebalance") dotColor = "#10b981";
          else if (pt.decision === "ride_out") dotColor = "#38bdf8";
          else if (pt.decision === "panic_sell") dotColor = "#f59e0b";
          ctx.fillStyle = dotColor;
          ctx.strokeStyle = "#07111f";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
      const endX = xForYear(lastPt.yearFraction);
      const endY = yForVal(lastPt.real);
      ctx.save();
      ctx.fillStyle = realStroke;
      ctx.shadowColor = realGlow;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(endX, endY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (this.hoverIndex !== null && hist[this.hoverIndex]) {
        this.drawTooltip(ctx, hist[this.hoverIndex], xForYear, yForVal, padT, plotH, w);
      }
    }
    drawTooltip(ctx, pt, xForYear, yForVal, padT, plotH, canvasW) {
      const x = xForYear(pt.yearFraction);
      const yReal = yForVal(pt.real);
      ctx.save();
      ctx.strokeStyle = "rgba(226, 232, 240, 0.38)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, yReal, 4.5, 0, Math.PI * 2);
      ctx.fill();
      const boxW = 166;
      const boxH = 66;
      const bx = x + 12 + boxW > canvasW ? x - boxW - 12 : x + 12;
      const by = Math.max(padT + 4, Math.min(padT + plotH - boxH - 4, yReal - boxH / 2));
      ctx.fillStyle = "rgba(7, 17, 31, 0.94)";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 8);
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 11px "Space Mono", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(`Yr ${pt.yearFraction.toFixed(1)} \xB7 Age ${Math.floor(pt.age)}`, bx + 10, by + 8);
      ctx.fillStyle = "#34d399";
      ctx.fillText(`Real: ${formatMoneyFull(pt.real)}`, bx + 10, by + 27);
      ctx.fillStyle = "#93c5fd";
      ctx.fillText(`Nom:  ${formatMoneyFull(pt.nominal)}`, bx + 10, by + 44);
      ctx.restore();
    }
  };

  // src/pieChart.ts
  var PieChartRenderer = class {
    canvas;
    ctx;
    size = 148;
    highlighted = null;
    lastAllocation = null;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not initialize 2D context for pie chart");
      this.ctx = ctx;
      this.resize();
    }
    setHighlight(key) {
      this.highlighted = key;
      if (this.lastAllocation) {
        this.render(this.lastAllocation);
      }
    }
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const s = Math.max(96, Math.floor(Math.min(rect.width || 148, rect.height || 148)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.size = s;
      this.canvas.width = Math.round(s * dpr);
      this.canvas.height = Math.round(s * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (this.lastAllocation) {
        this.render(this.lastAllocation);
      }
    }
    render(allocation) {
      this.lastAllocation = allocation;
      const ctx = this.ctx;
      const s = this.size;
      const cx = s / 2;
      const cy = s / 2;
      const outerR = s * 0.45;
      const innerR = s * 0.27;
      ctx.clearRect(0, 0, s, s);
      ctx.save();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      let startAngle = -Math.PI / 2;
      for (const key of ASSET_KEYS) {
        const pct = allocation[key];
        if (pct <= 0) continue;
        const sweep = pct / 100 * Math.PI * 2;
        const endAngle = startAngle + sweep;
        const meta = ASSET_META[key];
        const isHi = this.highlighted === key;
        ctx.save();
        const radiusBoost = isHi ? 4 : 0;
        ctx.beginPath();
        ctx.arc(cx, cy, outerR + radiusBoost, startAngle, endAngle);
        ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
        ctx.closePath();
        ctx.fillStyle = meta.color;
        if (isHi) {
          ctx.shadowColor = meta.glow;
          ctx.shadowBlur = 14;
        }
        ctx.fill();
        ctx.strokeStyle = "#07111f";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
        startAngle = endAngle;
      }
      ctx.save();
      ctx.fillStyle = "rgba(7, 17, 31, 0.9)";
      ctx.beginPath();
      ctx.arc(cx, cy, innerR - 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (this.highlighted) {
        const m = ASSET_META[this.highlighted];
        ctx.font = '700 16px "Space Mono", monospace';
        ctx.fillStyle = m.color;
        ctx.fillText(`${allocation[this.highlighted]}%`, cx, cy - 6);
        ctx.font = '600 10px "Chakra Petch", sans-serif';
        ctx.fillStyle = "#cbd5e1";
        ctx.fillText(m.shortLabel, cx, cy + 11);
      } else {
        let topKey = "indexFund";
        for (const k of ASSET_KEYS) {
          if (allocation[k] > allocation[topKey]) topKey = k;
        }
        ctx.font = '700 15px "Space Mono", monospace';
        ctx.fillStyle = ASSET_META[topKey].color;
        ctx.fillText(`${allocation[topKey]}%`, cx, cy - 6);
        ctx.font = '600 10px "Chakra Petch", sans-serif';
        ctx.fillStyle = "#cbd5e1";
        ctx.fillText(ASSET_META[topKey].shortLabel, cx, cy + 11);
      }
      ctx.restore();
    }
  };

  // src/weatherCanvas.ts
  var REGIME_PALETTES = {
    calm: {
      tint: [14, 34, 58],
      ribbonA: [56, 189, 248],
      ribbonB: [99, 102, 241],
      ribbonC: [45, 212, 191],
      speed: 0.75,
      turbulence: 0.35
    },
    bull: {
      tint: [10, 44, 42],
      ribbonA: [16, 185, 129],
      ribbonB: [52, 211, 153],
      ribbonC: [250, 204, 21],
      speed: 1.15,
      turbulence: 0.45
    },
    inflation: {
      tint: [54, 32, 14],
      ribbonA: [245, 158, 11],
      ribbonB: [249, 115, 22],
      ribbonC: [253, 224, 71],
      speed: 1,
      turbulence: 0.7
    },
    rate_shock: {
      tint: [16, 36, 68],
      ribbonA: [96, 165, 250],
      ribbonB: [186, 230, 253],
      ribbonC: [129, 140, 248],
      speed: 1.35,
      turbulence: 0.85
    },
    crash: {
      tint: [58, 14, 28],
      ribbonA: [244, 63, 94],
      ribbonB: [225, 29, 72],
      ribbonC: [168, 85, 247],
      speed: 2,
      turbulence: 1.35
    }
  };
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function lerpRgb(a, b, t) {
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }
  var WeatherCanvasRenderer = class {
    canvas;
    ctx;
    bgImage;
    bgLoaded = false;
    width = 1280;
    height = 720;
    time = 0;
    targetRegime = "calm";
    curTint = [...REGIME_PALETTES.calm.tint];
    curA = [...REGIME_PALETTES.calm.ribbonA];
    curB = [...REGIME_PALETTES.calm.ribbonB];
    curC = [...REGIME_PALETTES.calm.ribbonC];
    curSpeed = REGIME_PALETTES.calm.speed;
    curTurb = REGIME_PALETTES.calm.turbulence;
    lightningAlpha = 0;
    nextLightningIn = 1.6;
    particles = [];
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not initialize 2D context for weather canvas");
      this.ctx = ctx;
      this.bgImage = new Image();
      this.bgImage.onload = () => {
        this.bgLoaded = true;
      };
      this.bgImage.src = "assets/backgrounds/observatory_bg.png";
      for (let i = 0; i < 42; i++) {
        this.particles.push({
          x: Math.random(),
          y: Math.random(),
          vx: 0.015 + Math.random() * 0.04,
          vy: -8e-3 + Math.random() * 0.016,
          size: 1.2 + Math.random() * 2.4,
          alpha: 0.25 + Math.random() * 0.55,
          phase: Math.random() * Math.PI * 2
        });
      }
      this.resize();
    }
    setRegime(regime) {
      if (regime === "crash" && this.targetRegime !== "crash") {
        this.lightningAlpha = 0.55;
        this.nextLightningIn = 1.2;
      }
      this.targetRegime = regime;
    }
    triggerLightningFlash() {
      this.lightningAlpha = 0.65;
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, window.innerWidth);
      const h = Math.max(240, window.innerHeight);
      this.width = w;
      this.height = h;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    updateAndRender(dt) {
      const safeDt = Math.min(dt, 0.05);
      const blend = Math.min(1, safeDt * 2.8);
      const pal = REGIME_PALETTES[this.targetRegime];
      this.curTint = lerpRgb(this.curTint, pal.tint, blend);
      this.curA = lerpRgb(this.curA, pal.ribbonA, blend);
      this.curB = lerpRgb(this.curB, pal.ribbonB, blend);
      this.curC = lerpRgb(this.curC, pal.ribbonC, blend);
      this.curSpeed = lerp(this.curSpeed, pal.speed, blend);
      this.curTurb = lerp(this.curTurb, pal.turbulence, blend);
      this.time += safeDt * this.curSpeed;
      if (this.targetRegime === "crash") {
        this.nextLightningIn -= safeDt;
        if (this.nextLightningIn <= 0) {
          this.lightningAlpha = 0.35 + Math.random() * 0.32;
          this.nextLightningIn = 1.4 + Math.random() * 2.4;
        }
      }
      if (this.lightningAlpha > 0) {
        this.lightningAlpha = Math.max(0, this.lightningAlpha - safeDt * 1.9);
      }
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      ctx.fillStyle = "#060e1c";
      ctx.fillRect(0, 0, w, h);
      if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
        const iw = this.bgImage.naturalWidth;
        const ih = this.bgImage.naturalHeight;
        const scale = Math.max(w / iw, h / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        const dx = (w - dw) * 0.5;
        const dy = (h - dh) * 0.5;
        ctx.save();
        ctx.globalAlpha = 0.52;
        ctx.drawImage(this.bgImage, dx, dy, dw, dh);
        ctx.restore();
      }
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(
        0,
        `rgba(${Math.round(this.curTint[0])}, ${Math.round(this.curTint[1])}, ${Math.round(
          this.curTint[2]
        )}, 0.72)`
      );
      grad.addColorStop(0.55, "rgba(7, 15, 28, 0.58)");
      grad.addColorStop(1, "rgba(4, 10, 20, 0.82)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      this.drawWeatherRibbon(ctx, w, h, h * 0.14, 24, 42e-4, 1, this.curA, 0.24, 38);
      this.drawWeatherRibbon(ctx, w, h, h * 0.22, 32, 31e-4, -0.82, this.curB, 0.18, 48);
      this.drawWeatherRibbon(ctx, w, h, h * 0.34, 18, 52e-4, 1.35, this.curC, 0.13, 28);
      this.updateAndDrawParticles(ctx, w, h, safeDt);
      if (this.lightningAlpha > 0.01) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 228, 236, ${this.lightningAlpha * 0.26})`;
        ctx.fillRect(0, 0, w, h);
        if (this.lightningAlpha > 0.22) {
          const bx = w * (0.28 + Math.sin(this.time * 7.3) * 0.22);
          ctx.strokeStyle = `rgba(255, 210, 224, ${this.lightningAlpha * 0.9})`;
          ctx.lineWidth = 2.2;
          ctx.shadowColor = "rgba(244, 63, 94, 0.9)";
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.moveTo(bx, 0);
          let cx = bx;
          let cy = 0;
          for (let i = 0; i < 6; i++) {
            cx += (i % 2 === 0 ? 1 : -1) * (16 + i * 11 % 20);
            cy += h * 0.095;
            ctx.lineTo(cx, cy);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    drawWeatherRibbon(ctx, w, _h, baseY, amp, freq, speedMul, rgb, alpha, bandThickness) {
      const r = Math.round(rgb[0]);
      const g = Math.round(rgb[1]);
      const b = Math.round(rgb[2]);
      const steps = 42;
      const dx = w / steps;
      const t = this.time * speedMul;
      const turb = this.curTurb;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const x = i * dx;
        const y = baseY + Math.sin(x * freq + t * 1.4) * amp * (0.7 + turb * 0.5) + Math.cos(x * freq * 2.1 - t * 1.9) * (amp * 0.35 * turb);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const x = i * dx;
        const thick = bandThickness * (0.65 + 0.35 * Math.sin(x * 6e-3 + t));
        const y = baseY + thick + Math.sin(x * freq + t * 1.4 + 0.45) * amp * (0.7 + turb * 0.5) + Math.cos(x * freq * 2.1 - t * 1.9) * (amp * 0.3 * turb);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const ribbonGrad = ctx.createLinearGradient(0, baseY - amp, 0, baseY + bandThickness + amp);
      ribbonGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
      ribbonGrad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${alpha})`);
      ribbonGrad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${alpha * 1.15})`);
      ribbonGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = ribbonGrad;
      ctx.fill();
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const x = i * dx;
        const y = baseY + bandThickness * 0.45 + Math.sin(x * freq + t * 1.4 + 0.2) * amp * (0.7 + turb * 0.5) + Math.cos(x * freq * 2.1 - t * 1.9) * (amp * 0.32 * turb);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.75, alpha * 2.4)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
    updateAndDrawParticles(ctx, w, h, dt) {
      const r = Math.round(this.curA[0]);
      const g = Math.round(this.curA[1]);
      const b = Math.round(this.curA[2]);
      ctx.save();
      for (const p of this.particles) {
        if (this.targetRegime === "crash") {
          p.x -= dt * 0.24;
          p.y += dt * 0.55;
        } else if (this.targetRegime === "bull") {
          p.x += p.vx * dt * 1.1;
          p.y -= dt * 0.06;
        } else if (this.targetRegime === "inflation") {
          p.x += Math.sin(this.time * 2 + p.phase) * dt * 0.025;
          p.y -= dt * 0.045;
        } else if (this.targetRegime === "rate_shock") {
          p.x += p.vx * dt * 1.6;
          p.y += dt * 0.035;
        } else {
          p.x += p.vx * dt * 0.6;
          p.y += p.vy * dt * 0.5;
        }
        if (p.x > 1.05) p.x = -0.05;
        if (p.x < -0.05) p.x = 1.05;
        if (p.y > 1.05) p.y = -0.05;
        if (p.y < -0.05) p.y = 1.05;
        const px = p.x * w;
        const py = p.y * h;
        if (this.targetRegime === "crash") {
          ctx.strokeStyle = `rgba(251, 113, 133, ${p.alpha * 0.55})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + 9, py - 18);
          ctx.stroke();
        } else {
          const pulse = 0.65 + 0.35 * Math.sin(this.time * 2.5 + p.phase);
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${p.alpha * pulse * 0.65})`;
          ctx.beginPath();
          ctx.arc(px, py, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  };

  // src/main.ts
  function fmtMoney(v) {
    return `$${Math.round(v).toLocaleString("en-US")}`;
  }
  function fmtSignedPct(v) {
    const sign = v >= 0 ? "+" : "";
    return `${sign}${v.toFixed(1)}%`;
  }
  var PortfolioStormWatchApp = class {
    sim;
    audio;
    weatherRenderer;
    chartRenderer;
    pieRenderer;
    selectedTitleStage = "age25";
    rafId = 0;
    lastFrameMs = 0;
    runCount = 1;
    // Cached DOM references
    titleModal = document.getElementById("title-modal");
    stormModal = document.getElementById("storm-modal");
    reportModal = document.getElementById("report-modal");
    btnStart = document.getElementById("btn-start");
    btnPlay = document.getElementById("btn-play");
    btnSpeed = document.getElementById("btn-speed");
    btnStep = document.getElementById("btn-step");
    btnReset = document.getElementById("btn-reset");
    btnMute = document.getElementById("btn-mute");
    btnStage25 = document.getElementById("btn-stage-25");
    btnStage60 = document.getElementById("btn-stage-60");
    titleStage25 = document.getElementById("title-stage-25");
    titleStage60 = document.getElementById("title-stage-60");
    hudYear = document.getElementById("hud-year");
    hudAge = document.getElementById("hud-age");
    hudProgress = document.getElementById("hud-progress");
    hudInflation = document.getElementById("hud-inflation");
    weatherBanner = document.getElementById("weather-banner");
    weatherIcon = document.getElementById("weather-icon");
    weatherHeadline = document.getElementById("weather-headline");
    weatherSubtitle = document.getElementById("weather-subtitle");
    kpiReal = document.getElementById("kpi-real");
    kpiNominal = document.getElementById("kpi-nominal");
    kpiCpiSub = document.getElementById("kpi-cpi-sub");
    kpiReturn = document.getElementById("kpi-return");
    kpiDrawdown = document.getElementById("kpi-drawdown");
    stageNote = document.getElementById("stage-note");
    presetsGrid = document.getElementById("presets-grid");
    slidersList = document.getElementById("sliders-list");
    // Storm modal DOM
    stormBadge = document.getElementById("storm-badge");
    stormTitle = document.getElementById("storm-title");
    stormPrompt = document.getElementById("storm-prompt");
    btnStormPanic = document.getElementById("btn-storm-panic");
    btnStormHold = document.getElementById("btn-storm-hold");
    btnStormRebalance = document.getElementById("btn-storm-rebalance");
    // Report modal DOM
    reportEyebrow = document.getElementById("report-eyebrow");
    reportHeadline = document.getElementById("report-headline");
    repReal = document.getElementById("rep-real");
    repReturn = document.getElementById("rep-return");
    repNominal = document.getElementById("rep-nominal");
    repDrawdown = document.getElementById("rep-drawdown");
    reportInsight = document.getElementById("report-insight");
    benchList = document.getElementById("bench-list");
    btnPlayAgain = document.getElementById("btn-play-again");
    btnTryOtherStage = document.getElementById("btn-try-other-stage");
    sliderInputs = {};
    sliderPctLabels = {};
    presetButtons = /* @__PURE__ */ new Map();
    constructor() {
      this.sim = new MarketSimulator(202604);
      this.audio = new ObservatoryAudio();
      this.audio.preload();
      const weatherCanvas = document.getElementById("weather-canvas");
      const chartCanvas = document.getElementById("dual-chart");
      const pieCanvas = document.getElementById("pie-canvas");
      this.weatherRenderer = new WeatherCanvasRenderer(weatherCanvas);
      this.chartRenderer = new DualLineChartRenderer(chartCanvas);
      this.pieRenderer = new PieChartRenderer(pieCanvas);
      this.buildPresetButtons();
      this.buildAllocationSliders();
      this.bindEvents();
      this.registerWindowGameHandle();
      document.fonts.ready.then(() => {
        this.handleResize();
        this.syncUI();
      });
      this.handleResize();
      this.syncUI();
      this.lastFrameMs = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
    buildPresetButtons() {
      this.presetsGrid.innerHTML = "";
      for (const preset of PORTFOLIO_PRESETS) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "preset-btn";
        btn.title = preset.tagline;
        btn.innerHTML = `<span class="preset-dot" style="background:${preset.color}"></span><span>${preset.shortName}</span>`;
        btn.addEventListener("click", () => {
          this.audio.unlockAndStartBgm();
          this.audio.playClick();
          this.sim.applyPreset(preset.id);
          this.syncUI();
        });
        this.presetsGrid.appendChild(btn);
        this.presetButtons.set(preset.id, btn);
      }
    }
    buildAllocationSliders() {
      this.slidersList.innerHTML = "";
      for (const key of ASSET_KEYS) {
        const meta = ASSET_META[key];
        const row = document.createElement("div");
        row.className = "asset-row";
        row.title = meta.summary;
        row.addEventListener("pointerenter", () => this.pieRenderer.setHighlight(key));
        row.addEventListener("pointerleave", () => this.pieRenderer.setHighlight(null));
        const top = document.createElement("div");
        top.className = "asset-row-top";
        const nameWrap = document.createElement("div");
        nameWrap.className = "asset-name-wrap";
        nameWrap.innerHTML = `
        <span class="preset-dot" style="background:${meta.color}"></span>
        <span class="asset-name">${meta.shortLabel}</span>
        <span class="asset-risk">${meta.riskTag}</span>
      `;
        const pctLabel = document.createElement("span");
        pctLabel.className = "asset-pct";
        pctLabel.textContent = "0%";
        this.sliderPctLabels[key] = pctLabel;
        top.appendChild(nameWrap);
        top.appendChild(pctLabel);
        const controls = document.createElement("div");
        controls.className = "asset-controls";
        const minusBtn = document.createElement("button");
        minusBtn.type = "button";
        minusBtn.className = "step-btn";
        minusBtn.textContent = "\u2212";
        minusBtn.setAttribute("aria-label", `Decrease ${meta.shortLabel}`);
        minusBtn.addEventListener("click", () => this.adjustAsset(key, -5));
        const slider = document.createElement("input");
        slider.type = "range";
        slider.min = "0";
        slider.max = "100";
        slider.step = "1";
        slider.className = "asset-slider";
        slider.setAttribute("aria-label", `${meta.label} percentage`);
        slider.addEventListener("input", () => {
          this.audio.unlockAndStartBgm();
          const val = Number(slider.value);
          this.audio.playSliderTick(val / 100);
          const snap = this.sim.getSnapshot();
          const nextAlloc = rebalanceAllocationSlider(snap.currentAllocation, key, val);
          this.sim.setTargetAllocation(nextAlloc, true);
          this.syncUI();
        });
        this.sliderInputs[key] = slider;
        const plusBtn = document.createElement("button");
        plusBtn.type = "button";
        plusBtn.className = "step-btn";
        plusBtn.textContent = "+";
        plusBtn.setAttribute("aria-label", `Increase ${meta.shortLabel}`);
        plusBtn.addEventListener("click", () => this.adjustAsset(key, 5));
        controls.appendChild(minusBtn);
        controls.appendChild(slider);
        controls.appendChild(plusBtn);
        row.appendChild(top);
        row.appendChild(controls);
        this.slidersList.appendChild(row);
      }
    }
    adjustAsset(key, delta) {
      this.audio.unlockAndStartBgm();
      const snap = this.sim.getSnapshot();
      const nextVal = Math.max(0, Math.min(100, snap.currentAllocation[key] + delta));
      this.audio.playSliderTick(nextVal / 100);
      const nextAlloc = rebalanceAllocationSlider(snap.currentAllocation, key, nextVal);
      this.sim.setTargetAllocation(nextAlloc, true);
      this.syncUI();
    }
    bindEvents() {
      window.addEventListener("resize", this.handleResize);
      const selectTitleStage = (stage) => {
        this.selectedTitleStage = stage;
        this.titleStage25.classList.toggle("active", stage === "age25");
        this.titleStage60.classList.toggle("active", stage === "age60");
        this.sim.setLifeStage(stage);
        this.audio.playClick();
        this.syncUI();
      };
      this.titleStage25.addEventListener("click", () => selectTitleStage("age25"));
      this.titleStage60.addEventListener("click", () => selectTitleStage("age60"));
      this.btnStart.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playRebalance();
        this.sim.startFromTitle(this.selectedTitleStage);
        this.syncUI();
      });
      const switchHeaderStage = (stage) => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.selectedTitleStage = stage;
        this.sim.setLifeStage(stage);
        this.syncUI();
      };
      this.btnStage25.addEventListener("click", () => switchHeaderStage("age25"));
      this.btnStage60.addEventListener("click", () => switchHeaderStage("age60"));
      this.btnPlay.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        const snap = this.sim.getSnapshot();
        if (snap.screen === "title") {
          this.sim.startFromTitle(this.selectedTitleStage);
        } else {
          this.sim.setPlaying(!snap.isPlaying);
        }
        this.syncUI();
      });
      this.btnSpeed.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        const snap = this.sim.getSnapshot();
        this.sim.setSpeed(snap.speed === 1 ? 2 : 1);
        this.syncUI();
      });
      this.btnStep.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        const res = this.sim.stepOneYear();
        this.handleSimEvents(res.triggeredStorm, res.finished, res.regimeChanged);
        this.syncUI();
      });
      this.btnReset.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        const snap = this.sim.getSnapshot();
        this.sim.reset(snap.lifeStage, snap.targetAllocation, snap.seed, "playing");
        this.syncUI();
      });
      this.btnMute.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        const muted = this.audio.toggleMute();
        this.btnMute.textContent = muted ? "Audio: OFF" : "Audio: ON";
      });
      this.btnStormPanic.addEventListener("click", () => this.onStormDecision("panic_sell"));
      this.btnStormHold.addEventListener("click", () => this.onStormDecision("ride_out"));
      this.btnStormRebalance.addEventListener("click", () => this.onStormDecision("rebalance"));
      this.btnPlayAgain.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playRebalance();
        this.runCount += 1;
        const snap = this.sim.getSnapshot();
        this.sim.reset(snap.lifeStage, snap.targetAllocation, 202604 + this.runCount * 7919, "playing");
        this.sim.setPlaying(true);
        this.syncUI();
      });
      this.btnTryOtherStage.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playRebalance();
        const snap = this.sim.getSnapshot();
        const nextStage = snap.lifeStage === "age25" ? "age60" : "age25";
        this.selectedTitleStage = nextStage;
        this.sim.reset(nextStage, snap.targetAllocation, snap.seed, "playing");
        this.sim.setPlaying(true);
        this.syncUI();
      });
      window.addEventListener("keydown", (e) => {
        const snap = this.sim.getSnapshot();
        if (snap.screen === "title" && (e.code === "Space" || e.code === "Enter")) {
          e.preventDefault();
          this.btnStart.click();
          return;
        }
        if (snap.screen === "storm") {
          if (e.key === "1") this.onStormDecision("panic_sell");
          else if (e.key === "2") this.onStormDecision("ride_out");
          else if (e.key === "3") this.onStormDecision("rebalance");
          return;
        }
        if (snap.screen === "playing") {
          if (e.code === "Space") {
            e.preventDefault();
            this.btnPlay.click();
          } else if (e.code === "ArrowRight") {
            e.preventDefault();
            this.btnStep.click();
          }
        }
      });
    }
    onStormDecision(choice) {
      this.audio.unlockAndStartBgm();
      if (choice === "panic_sell") this.audio.playPanicLock();
      else if (choice === "rebalance") this.audio.playRebalance();
      else this.audio.playClick();
      this.sim.resolveStorm(choice);
      this.syncUI();
    }
    handleSimEvents(triggeredStorm, finished, regimeChanged) {
      if (triggeredStorm) {
        this.weatherRenderer.triggerLightningFlash();
        this.audio.playStormAlert();
      } else if (finished) {
        this.audio.playVictoryFanfare();
      } else if (regimeChanged === "bull") {
        this.audio.playBullChime();
      } else if (regimeChanged === "crash" || regimeChanged === "rate_shock") {
        this.audio.playStormAlert();
      }
    }
    handleResize = () => {
      this.weatherRenderer.resize();
      this.chartRenderer.resize();
      this.pieRenderer.resize();
    };
    loop = (nowMs) => {
      const dt = Math.min(0.05, Math.max(0, (nowMs - this.lastFrameMs) / 1e3));
      this.lastFrameMs = nowMs;
      const tickRes = this.sim.tick(dt);
      if (tickRes.advancedQuarter || tickRes.triggeredStorm || tickRes.finished) {
        this.handleSimEvents(tickRes.triggeredStorm, tickRes.finished, tickRes.regimeChanged);
        this.syncUI();
      }
      this.weatherRenderer.updateAndRender(dt);
      this.syncWindowGameState();
      this.rafId = requestAnimationFrame(this.loop);
    };
    syncUI() {
      const snap = this.sim.getSnapshot();
      const regimeMeta = REGIME_META[snap.currentWeather.regime];
      const stageCfg = LIFE_STAGES[snap.lifeStage];
      this.weatherRenderer.setRegime(snap.currentWeather.regime);
      const yrStr = String(snap.year).padStart(2, "0");
      this.hudYear.textContent = `YR ${yrStr} / 20`;
      this.hudAge.textContent = `AGE ${Math.floor(snap.currentAge)}`;
      this.hudProgress.style.width = `${snap.quarterIndex / snap.totalQuarters * 100}%`;
      this.btnStage25.classList.toggle("active", snap.lifeStage === "age25");
      this.btnStage60.classList.toggle("active", snap.lifeStage === "age60");
      this.btnPlay.textContent = snap.isPlaying ? "\u275A\u275A Pause" : "\u25B6 Play";
      this.btnSpeed.textContent = `${snap.speed}\xD7`;
      this.btnSpeed.classList.toggle("active-speed", snap.speed === 2);
      this.weatherBanner.style.borderLeftColor = regimeMeta.color;
      this.weatherIcon.textContent = regimeMeta.icon;
      this.weatherIcon.style.color = regimeMeta.color;
      this.weatherIcon.style.background = regimeMeta.bg;
      this.weatherHeadline.textContent = snap.quarterIndex === 0 ? "Observatory Ready \u2014 Steady Winds" : snap.currentWeather.headline;
      this.weatherSubtitle.textContent = snap.quarterIndex === 0 ? "Pick a preset or drag allocation sliders, then press Play or Step +1Y." : snap.currentWeather.subtitle;
      this.hudInflation.textContent = `${snap.annualizedInflationPct.toFixed(1)}%/yr`;
      this.hudInflation.style.color = snap.annualizedInflationPct >= 5.5 ? "#fb7185" : "#fbbf24";
      this.kpiReal.textContent = fmtMoney(snap.realValue);
      this.kpiReal.className = `kpi-value ${snap.realValue >= STARTING_CAPITAL ? "emerald" : "crimson"}`;
      this.kpiNominal.textContent = fmtMoney(snap.nominalValue);
      this.kpiCpiSub.textContent = `CPI: ${snap.cpi.toFixed(2)}\xD7 (+${snap.cumulativeInflationPct.toFixed(0)}%)`;
      this.kpiReturn.textContent = fmtSignedPct(snap.realReturnPct);
      this.kpiReturn.className = `kpi-value ${snap.realReturnPct >= 0 ? "emerald" : "crimson"}`;
      this.kpiDrawdown.textContent = `-${snap.maxDrawdownPct.toFixed(1)}%`;
      this.stageNote.innerHTML = `<strong>${stageCfg.label}</strong>${stageCfg.description}`;
      for (const [id, btn] of this.presetButtons.entries()) {
        btn.classList.toggle("active", snap.activePresetId === id);
      }
      for (const key of ASSET_KEYS) {
        const pct = snap.currentAllocation[key];
        this.sliderInputs[key].value = String(pct);
        this.sliderPctLabels[key].textContent = `${pct}%`;
      }
      this.pieRenderer.render(snap.currentAllocation);
      this.chartRenderer.render(snap);
      const appShell = document.getElementById("app-shell");
      if (appShell) {
        appShell.classList.toggle("title-open", snap.screen === "title");
      }
      this.titleModal.classList.toggle("hidden", snap.screen !== "title");
      this.stormModal.classList.toggle("hidden", snap.screen !== "storm");
      this.reportModal.classList.toggle("hidden", snap.screen !== "gameover");
      if (snap.screen === "storm") {
        this.stormBadge.textContent = `\u26A1 YEAR ${snap.currentWeather.year} \xB7 AGE ${Math.floor(
          snap.currentAge
        )} \xB7 MARKET STORM`;
        this.stormTitle.textContent = snap.currentWeather.stormTitle ?? "Market Storm Alert";
        this.stormPrompt.textContent = `${snap.currentWeather.stormPrompt ?? ""} Current real purchasing power: ${fmtMoney(
          snap.realValue
        )}.`;
      }
      if (snap.screen === "gameover") {
        this.renderReport(snap);
      }
      this.syncWindowGameState();
    }
    renderReport(snap) {
      const stageCfg = LIFE_STAGES[snap.lifeStage];
      this.reportEyebrow.textContent = `20-YEAR OBSERVATORY REPORT \xB7 ${stageCfg.shortLabel.toUpperCase()}`;
      let headline = "Steady Purchasing Power";
      if (snap.realReturnPct >= 90) headline = "Master of Long-Horizon Compounding!";
      else if (snap.realReturnPct >= 35) headline = "Strong Inflation-Beating Growth!";
      else if (snap.realReturnPct >= 0) headline = "Purchasing Power Preserved";
      else headline = "Purchasing Power Eroded by Storms & Inflation";
      this.reportHeadline.textContent = headline;
      this.repReal.textContent = fmtMoney(snap.realValue);
      this.repReal.className = `kpi-value ${snap.realValue >= STARTING_CAPITAL ? "emerald" : "crimson"}`;
      this.repReturn.textContent = fmtSignedPct(snap.realReturnPct);
      this.repReturn.className = `kpi-value ${snap.realReturnPct >= 0 ? "emerald" : "crimson"}`;
      this.repNominal.textContent = fmtMoney(snap.nominalValue);
      this.repDrawdown.textContent = `-${snap.maxDrawdownPct.toFixed(1)}%`;
      const indexBench = snap.benchmarks.find((b) => b.presetId === "diversified_index");
      const cashBench = snap.benchmarks.find((b) => b.presetId === "cash_mattress");
      let insight = "";
      if (snap.panicSoldCount > 0) {
        insight = `You panic-sold ${snap.panicSoldCount} time${snap.panicSoldCount > 1 ? "s" : ""}, locking in losses in Cash while markets later recovered. Notice how Cash lost purchasing power to +${snap.cumulativeInflationPct.toFixed(
          0
        )}% cumulative inflation.`;
      } else if (snap.currentAllocation.cash >= 80) {
        insight = `Holding mostly Cash avoided market volatility, but +${snap.cumulativeInflationPct.toFixed(
          0
        )}% cumulative inflation silently eroded your real purchasing power to ${fmtMoney(snap.realValue)}.`;
      } else if (snap.rebalancedCount > 0) {
        insight = `Great discipline! By rebalancing into discounted assets ${snap.rebalancedCount} time${snap.rebalancedCount > 1 ? "s" : ""} during market storms instead of panic-selling, you harnessed long-term compounding.`;
      } else if (indexBench && cashBench) {
        insight = `Over these 20 years (+${snap.cumulativeInflationPct.toFixed(
          0
        )}% cumulative inflation), a Diversified Index Mix reached ${fmtMoney(
          indexBench.finalReal
        )} real value vs. ${fmtMoney(cashBench.finalReal)} for Cash under a mattress.`;
      }
      this.reportInsight.textContent = insight;
      const rows = [
        {
          name: "Your Portfolio",
          color: "#10b981",
          real: snap.realValue,
          isPlayer: true
        },
        ...snap.benchmarks.map((b) => ({
          name: b.name,
          color: b.color,
          real: b.finalReal,
          isPlayer: false
        }))
      ];
      const maxReal = Math.max(STARTING_CAPITAL * 1.2, ...rows.map((r) => r.real));
      this.benchList.innerHTML = "";
      for (const r of rows) {
        const pctWidth = Math.max(4, Math.min(100, r.real / maxReal * 100));
        const rowEl = document.createElement("div");
        rowEl.className = `bench-row ${r.isPlayer ? "player-row" : ""}`;
        rowEl.innerHTML = `
        <span style="font-weight:${r.isPlayer ? "700" : "400"};color:${r.isPlayer ? "#6ee7b7" : "#e2e8f0"}">${r.name}</span>
        <div class="bench-bar-track">
          <div class="bench-bar-fill" style="width:${pctWidth.toFixed(1)}%;background:${r.color}"></div>
        </div>
        <span class="bench-val">${fmtMoney(r.real)}</span>
      `;
        this.benchList.appendChild(rowEl);
      }
      this.btnTryOtherStage.textContent = snap.lifeStage === "age25" ? "Try Age 60 \u2192 80" : "Try Age 25 \u2192 45";
    }
    registerWindowGameHandle() {
      const snap = this.sim.getSnapshot();
      window.game = {
        state: {
          screen: snap.screen === "storm" ? "playing" : snap.screen,
          score: Math.round(snap.realValue),
          lives: Math.max(0, 3 - snap.panicSoldCount),
          player: {
            age: Math.floor(snap.currentAge),
            realValue: Math.round(snap.realValue),
            nominalValue: Math.round(snap.nominalValue),
            allocation: snap.currentAllocation
          },
          year: snap.year,
          quarterIndex: snap.quarterIndex,
          regime: snap.currentWeather.regime,
          stormActive: snap.screen === "storm"
        },
        sim: (seconds) => {
          const steps = Math.max(1, Math.ceil(seconds / 0.05));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            this.sim.tick(dt);
            this.weatherRenderer.updateAndRender(dt);
          }
          this.syncUI();
        },
        pause: () => {
          this.sim.setPlaying(false);
          this.syncUI();
        },
        resume: () => {
          this.sim.setPlaying(true);
          this.syncUI();
        },
        startRun: (stage) => {
          this.sim.startFromTitle(stage ?? this.selectedTitleStage);
          this.syncUI();
        },
        chooseStorm: (choice) => {
          this.onStormDecision(choice);
        },
        stepYear: () => {
          this.sim.stepOneYear();
          this.syncUI();
        }
      };
    }
    syncWindowGameState() {
      if (!window.game) return;
      const snap = this.sim.getSnapshot();
      window.game.state.screen = snap.screen === "storm" ? "playing" : snap.screen;
      window.game.state.score = Math.round(snap.realValue);
      window.game.state.lives = Math.max(0, 3 - snap.panicSoldCount);
      window.game.state.player = {
        age: Math.floor(snap.currentAge),
        realValue: Math.round(snap.realValue),
        nominalValue: Math.round(snap.nominalValue),
        allocation: snap.currentAllocation
      };
      window.game.state.year = snap.year;
      window.game.state.quarterIndex = snap.quarterIndex;
      window.game.state.regime = snap.currentWeather.regime;
      window.game.state.stormActive = snap.screen === "storm";
    }
  };
  window.addEventListener("DOMContentLoaded", () => {
    new PortfolioStormWatchApp();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvc2ltdWxhdGlvbi50cyIsICIuLi9zcmMvY2hhcnRDYW52YXMudHMiLCAiLi4vc3JjL3BpZUNoYXJ0LnRzIiwgIi4uL3NyYy93ZWF0aGVyQ2FudmFzLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmV4cG9ydCBjbGFzcyBPYnNlcnZhdG9yeUF1ZGlvIHtcbiAgcHJpdmF0ZSBhdWRpbzogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIHVubG9ja2VkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtTG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGxhc3RUaWNrQXQgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuYXVkaW8gPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAuMjgsXG4gICAgICBzZnhWb2x1bWU6IDAuNTUsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ3BvcnRmb2xpb19zdG9ybV93YXRjaF9tdXRlJyxcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBhc3luYyBwcmVsb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCByZXMgPSBhd2FpdCB0aGlzLmF1ZGlvLmxvYWQoe1xuICAgICAgICBiZ206ICdhc3NldHMvYXVkaW8vb2JzZXJ2YXRvcnlfYmdtLm1wMycsXG4gICAgICB9KTtcbiAgICAgIHRoaXMuYmdtTG9hZGVkID0gcmVzLmxvYWRlZC5pbmNsdWRlcygnYmdtJyk7XG4gICAgfSBjYXRjaCB7XG4gICAgICB0aGlzLmJnbUxvYWRlZCA9IGZhbHNlO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIHRoaXMudW5sb2NrZWQgPSB0cnVlO1xuICAgIGlmICh0aGlzLmJnbUxvYWRlZCAmJiAhdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5hdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yOCwgZmFkZU1zOiAxMjAwIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIHB1YmxpYyBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgd2l0aFNmeENvbnRleHQoZm46IChjdHg6IEF1ZGlvQ29udGV4dCwgZGVzdDogR2Fpbk5vZGUsIG5vdzogbnVtYmVyKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuYXVkaW8uaXNNdXRlZCgpKSByZXR1cm47XG4gICAgaWYgKCF0aGlzLnVubG9ja2VkKSB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgICAgdGhpcy51bmxvY2tlZCA9IHRydWU7XG4gICAgfVxuICAgIGNvbnN0IGN0eCA9IHRoaXMuYXVkaW8uY29udGV4dDtcbiAgICBjb25zdCBkZXN0ID0gdGhpcy5hdWRpby5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFkZXN0KSByZXR1cm47XG4gICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIGN0eC5yZXN1bWUoKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfVxuICAgIGZuKGN0eCwgZGVzdCwgY3R4LmN1cnJlbnRUaW1lKTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5U2xpZGVyVGljayhwaXRjaEZhY3RvciA9IDEpOiB2b2lkIHtcbiAgICBjb25zdCBub3dNcyA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICAgIGlmIChub3dNcyAtIHRoaXMubGFzdFRpY2tBdCA8IDQ1KSByZXR1cm47XG4gICAgdGhpcy5sYXN0VGlja0F0ID0gbm93TXM7XG5cbiAgICB0aGlzLndpdGhTZnhDb250ZXh0KChjdHgsIGRlc3QsIG5vdykgPT4ge1xuICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgY29uc3QgZnJlcSA9IDUyMCArIHBpdGNoRmFjdG9yICogMjYwO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmcmVxLCBub3cpO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKGZyZXEgKiAxLjE1LCBub3cgKyAwLjAzNSk7XG4gICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wOCwgbm93KTtcbiAgICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAwOCwgbm93ICsgMC4wNCk7XG4gICAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChkZXN0KTtcbiAgICAgIG9zYy5zdGFydChub3cpO1xuICAgICAgb3NjLnN0b3Aobm93ICsgMC4wNDUpO1xuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlDbGljaygpOiB2b2lkIHtcbiAgICB0aGlzLndpdGhTZnhDb250ZXh0KChjdHgsIGRlc3QsIG5vdykgPT4ge1xuICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgb3NjLnR5cGUgPSAnc2luZSc7XG4gICAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDY2MCwgbm93KTtcbiAgICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSg0NDAsIG5vdyArIDAuMDU1KTtcbiAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjExLCBub3cpO1xuICAgICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMDYpO1xuICAgICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoZGVzdCk7XG4gICAgICBvc2Muc3RhcnQobm93KTtcbiAgICAgIG9zYy5zdG9wKG5vdyArIDAuMDY1KTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5QnVsbENoaW1lKCk6IHZvaWQge1xuICAgIHRoaXMud2l0aFNmeENvbnRleHQoKGN0eCwgZGVzdCwgbm93KSA9PiB7XG4gICAgICBjb25zdCBub3RlcyA9IFs1MjMuMjUsIDY1OS4yNSwgNzgzLjk5XTtcbiAgICAgIG5vdGVzLmZvckVhY2goKGZyZXEsIGlkeCkgPT4ge1xuICAgICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgb3NjLnR5cGUgPSAnc2luZSc7XG4gICAgICAgIGNvbnN0IHQgPSBub3cgKyBpZHggKiAwLjA3O1xuICAgICAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGZyZXEsIHQpO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4xLCB0ICsgMC4wMik7XG4gICAgICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4zNik7XG4gICAgICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3QoZGVzdCk7XG4gICAgICAgIG9zYy5zdGFydCh0KTtcbiAgICAgICAgb3NjLnN0b3AodCArIDAuMzgpO1xuICAgICAgfSk7XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheVN0b3JtQWxlcnQoKTogdm9pZCB7XG4gICAgdGhpcy53aXRoU2Z4Q29udGV4dCgoY3R4LCBkZXN0LCBub3cpID0+IHtcbiAgICAgIC8vIExvdyBiYXJvbWV0cmljIHRodW5kZXIgcnVtYmxlICsgZGVzY2VuZGluZyB3YXJuaW5nIHBpbmdcbiAgICAgIGNvbnN0IGJ1ZmZlclNpemUgPSBNYXRoLmZsb29yKGN0eC5zYW1wbGVSYXRlICogMC42KTtcbiAgICAgIGNvbnN0IGJ1ZmZlciA9IGN0eC5jcmVhdGVCdWZmZXIoMSwgYnVmZmVyU2l6ZSwgY3R4LnNhbXBsZVJhdGUpO1xuICAgICAgY29uc3QgZGF0YSA9IGJ1ZmZlci5nZXRDaGFubmVsRGF0YSgwKTtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgYnVmZmVyU2l6ZTsgaSsrKSB7XG4gICAgICAgIGRhdGFbaV0gPSAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIE1hdGguZXhwKC1pIC8gKGN0eC5zYW1wbGVSYXRlICogMC4yMikpO1xuICAgICAgfVxuICAgICAgY29uc3Qgbm9pc2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBub2lzZS5idWZmZXIgPSBidWZmZXI7XG5cbiAgICAgIGNvbnN0IGZpbHRlciA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICAgIGZpbHRlci50eXBlID0gJ2xvd3Bhc3MnO1xuICAgICAgZmlsdGVyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgyODAsIG5vdyk7XG4gICAgICBmaWx0ZXIuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoNzUsIG5vdyArIDAuNTUpO1xuXG4gICAgICBjb25zdCBuR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBuR2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMzIsIG5vdyk7XG4gICAgICBuR2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuNTgpO1xuXG4gICAgICBub2lzZS5jb25uZWN0KGZpbHRlcik7XG4gICAgICBmaWx0ZXIuY29ubmVjdChuR2Fpbik7XG4gICAgICBuR2Fpbi5jb25uZWN0KGRlc3QpO1xuICAgICAgbm9pc2Uuc3RhcnQobm93KTtcblxuICAgICAgLy8gQWxlcnQgc29uYXIgdG9uZVxuICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIGNvbnN0IG9HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIG9zYy50eXBlID0gJ3Nhd3Rvb3RoJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoNDIwLCBub3cpO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDIxMCwgbm93ICsgMC4yOCk7XG4gICAgICBvR2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDksIG5vdyk7XG4gICAgICBvR2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMyk7XG4gICAgICBvc2MuY29ubmVjdChvR2Fpbik7XG4gICAgICBvR2Fpbi5jb25uZWN0KGRlc3QpO1xuICAgICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgICBvc2Muc3RvcChub3cgKyAwLjMyKTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5UGFuaWNMb2NrKCk6IHZvaWQge1xuICAgIC8vIENyaXNwIG1ldGFsbGljIGNhc2gtcmVnaXN0ZXIgLyBsb2NrLWluIHNvdW5kXG4gICAgdGhpcy53aXRoU2Z4Q29udGV4dCgoY3R4LCBkZXN0LCBub3cpID0+IHtcbiAgICAgIGNvbnN0IGZyZXFzID0gWzg4MCwgNTg3LjMzXTtcbiAgICAgIGZyZXFzLmZvckVhY2goKGZyZXEsIGkpID0+IHtcbiAgICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIG9zYy50eXBlID0gJ3NxdWFyZSc7XG4gICAgICAgIGNvbnN0IHQgPSBub3cgKyBpICogMC4wODtcbiAgICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmcmVxLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDc1LCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIHQgKyAwLjE0KTtcbiAgICAgICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChkZXN0KTtcbiAgICAgICAgb3NjLnN0YXJ0KHQpO1xuICAgICAgICBvc2Muc3RvcCh0ICsgMC4xNik7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5UmViYWxhbmNlKCk6IHZvaWQge1xuICAgIHRoaXMud2l0aFNmeENvbnRleHQoKGN0eCwgZGVzdCwgbm93KSA9PiB7XG4gICAgICBjb25zdCBub3RlcyA9IFs0NDAsIDU1NC4zNywgNjU5LjI1LCA4ODBdO1xuICAgICAgbm90ZXMuZm9yRWFjaCgoZnJlcSwgaSkgPT4ge1xuICAgICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgICBjb25zdCB0ID0gbm93ICsgaSAqIDAuMDU1O1xuICAgICAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGZyZXEsIHQpO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wOSwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4yNCk7XG4gICAgICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3QoZGVzdCk7XG4gICAgICAgIG9zYy5zdGFydCh0KTtcbiAgICAgICAgb3NjLnN0b3AodCArIDAuMjYpO1xuICAgICAgfSk7XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheVZpY3RvcnlGYW5mYXJlKCk6IHZvaWQge1xuICAgIHRoaXMud2l0aFNmeENvbnRleHQoKGN0eCwgZGVzdCwgbm93KSA9PiB7XG4gICAgICBjb25zdCBjaG9yZCA9IFs1MjMuMjUsIDY1OS4yNSwgNzgzLjk5LCAxMDQ2LjVdO1xuICAgICAgY2hvcmQuZm9yRWFjaCgoZnJlcSwgaSkgPT4ge1xuICAgICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgICBjb25zdCB0ID0gbm93ICsgaSAqIDAuMDg7XG4gICAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZnJlcSwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjExLCB0ICsgMC4wMyk7XG4gICAgICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC43NSk7XG4gICAgICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3QoZGVzdCk7XG4gICAgICAgIG9zYy5zdGFydCh0KTtcbiAgICAgICAgb3NjLnN0b3AodCArIDAuNzgpO1xuICAgICAgfSk7XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLmRpc3Bvc2UoKTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHtcbiAgQWxsb2NhdGlvbixcbiAgQXNzZXRLZXksXG4gIEFzc2V0TWV0YSxcbiAgQmVuY2htYXJrUmVzdWx0LFxuICBEZWNpc2lvblJlY29yZCxcbiAgSGlzdG9yeVBvaW50LFxuICBMaWZlU3RhZ2VDb25maWcsXG4gIExpZmVTdGFnZUlkLFxuICBQb3J0Zm9saW9QcmVzZXQsXG4gIFF1YXJ0ZXJXZWF0aGVyLFxuICBTY3JlZW5TdGF0ZSxcbiAgU2ltdWxhdGlvblNuYXBzaG90LFxuICBTdG9ybURlY2lzaW9uVHlwZSxcbiAgV2VhdGhlclJlZ2ltZSxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBTVEFSVElOR19DQVBJVEFMID0gMTAwXzAwMDtcbmV4cG9ydCBjb25zdCBUT1RBTF9ZRUFSUyA9IDIwO1xuZXhwb3J0IGNvbnN0IFFVQVJURVJTX1BFUl9ZRUFSID0gNDtcbmV4cG9ydCBjb25zdCBUT1RBTF9RVUFSVEVSUyA9IFRPVEFMX1lFQVJTICogUVVBUlRFUlNfUEVSX1lFQVI7IC8vIDgwXG5cbmV4cG9ydCBjb25zdCBBU1NFVF9LRVlTOiBBc3NldEtleVtdID0gWydjYXNoJywgJ3NpbmdsZVN0b2NrJywgJ2JvbmRzJywgJ2luZGV4RnVuZCddO1xuXG5leHBvcnQgY29uc3QgQVNTRVRfTUVUQTogUmVjb3JkPEFzc2V0S2V5LCBBc3NldE1ldGE+ID0ge1xuICBjYXNoOiB7XG4gICAga2V5OiAnY2FzaCcsXG4gICAgbGFiZWw6ICdDYXNoIChVbmRlciBNYXR0cmVzcyknLFxuICAgIHNob3J0TGFiZWw6ICdDYXNoJyxcbiAgICBjb2xvcjogJyM5NGEzYjgnLFxuICAgIGdsb3c6ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuNDUpJyxcbiAgICByaXNrVGFnOiAnSW5mbGF0aW9uIFJpc2snLFxuICAgIHN1bW1hcnk6ICcwJSBub21pbmFsIHJldHVybi4gRmVlbHMgc2FmZSwgYnV0IGluZmxhdGlvbiBzaWxlbnRseSBlcm9kZXMgcHVyY2hhc2luZyBwb3dlci4nLFxuICB9LFxuICBzaW5nbGVTdG9jazoge1xuICAgIGtleTogJ3NpbmdsZVN0b2NrJyxcbiAgICBsYWJlbDogJ1NpbmdsZS1TdG9jayBHYW1ibGUnLFxuICAgIHNob3J0TGFiZWw6ICdTaW5nbGUgU3RvY2snLFxuICAgIGNvbG9yOiAnI2Y0M2Y1ZScsXG4gICAgZ2xvdzogJ3JnYmEoMjQ0LCA2MywgOTQsIDAuNSknLFxuICAgIHJpc2tUYWc6ICdFeHRyZW1lIFJpc2snLFxuICAgIHN1bW1hcnk6ICdFeHBsb3NpdmUgdXBzaWRlIGluIGJvb21zLCBidXQgY2F0YXN0cm9waGljIGRyYXdkb3duIHJpc2sgaW4gY3Jhc2hlcyBvciBjb21wYW55IHNob2Nrcy4nLFxuICB9LFxuICBib25kczoge1xuICAgIGtleTogJ2JvbmRzJyxcbiAgICBsYWJlbDogJ0JvbmQtSGVhdnkgU2hpZWxkJyxcbiAgICBzaG9ydExhYmVsOiAnQm9uZHMnLFxuICAgIGNvbG9yOiAnIzM4YmRmOCcsXG4gICAgZ2xvdzogJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjUpJyxcbiAgICByaXNrVGFnOiAnUmF0ZSBTZW5zaXRpdmUnLFxuICAgIHN1bW1hcnk6ICdTdGVhZHkgeWllbGQgdGhhdCBjdXNoaW9ucyBzdG9jayBjcmFzaGVzLCBidXQgZGlwcyBkdXJpbmcgc3VkZGVuIGludGVyZXN0IHJhdGUgc3Bpa2VzLicsXG4gIH0sXG4gIGluZGV4RnVuZDoge1xuICAgIGtleTogJ2luZGV4RnVuZCcsXG4gICAgbGFiZWw6ICdEaXZlcnNpZmllZCBJbmRleCBNaXgnLFxuICAgIHNob3J0TGFiZWw6ICdJbmRleCBGdW5kJyxcbiAgICBjb2xvcjogJyMxMGI5ODEnLFxuICAgIGdsb3c6ICdyZ2JhKDE2LCAxODUsIDEyOSwgMC41KScsXG4gICAgcmlza1RhZzogJ0JhbGFuY2VkIEdyb3d0aCcsXG4gICAgc3VtbWFyeTogJ0Jyb2FkIG1hcmtldCBvd25lcnNoaXAgd2l0aCBtb2RlcmF0ZSB2b2xhdGlsaXR5IGFuZCByZXNpbGllbnQgbG9uZy10ZXJtIGNvbXBvdW5kaW5nLicsXG4gIH0sXG59O1xuXG5leHBvcnQgY29uc3QgUE9SVEZPTElPX1BSRVNFVFM6IFBvcnRmb2xpb1ByZXNldFtdID0gW1xuICB7XG4gICAgaWQ6ICdjYXNoX21hdHRyZXNzJyxcbiAgICBuYW1lOiAnQ2FzaCBNYXR0cmVzcycsXG4gICAgc2hvcnROYW1lOiAnQ2FzaCcsXG4gICAgdGFnbGluZTogJzEwMCUgQ2FzaCBcdTIwMTQgemVybyB2b2xhdGlsaXR5LCBzdGVhZHkgaW5mbGF0aW9uIGVyb3Npb24nLFxuICAgIGFsbG9jYXRpb246IHsgY2FzaDogMTAwLCBzaW5nbGVTdG9jazogMCwgYm9uZHM6IDAsIGluZGV4RnVuZDogMCB9LFxuICAgIGNvbG9yOiAnIzk0YTNiOCcsXG4gIH0sXG4gIHtcbiAgICBpZDogJ3NpbmdsZV9zdG9jaycsXG4gICAgbmFtZTogJ1NpbmdsZS1TdG9jayBHYW1ibGUnLFxuICAgIHNob3J0TmFtZTogJ1NpbmdsZSBTdG9jaycsXG4gICAgdGFnbGluZTogJzg1JSBTaW5nbGUgU3RvY2ssIDE1JSBDYXNoIFx1MjAxNCBib29tLW9yLWJ1c3Qgdm9sYXRpbGl0eScsXG4gICAgYWxsb2NhdGlvbjogeyBjYXNoOiAxNSwgc2luZ2xlU3RvY2s6IDg1LCBib25kczogMCwgaW5kZXhGdW5kOiAwIH0sXG4gICAgY29sb3I6ICcjZjQzZjVlJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnYm9uZF9zaGllbGQnLFxuICAgIG5hbWU6ICdCb25kIFNoaWVsZCcsXG4gICAgc2hvcnROYW1lOiAnQm9uZCBTaGllbGQnLFxuICAgIHRhZ2xpbmU6ICc3NSUgQm9uZHMsIDE1JSBJbmRleCwgMTAlIENhc2ggXHUyMDE0IGRlZmVuc2l2ZSBjdXNoaW9uJyxcbiAgICBhbGxvY2F0aW9uOiB7IGNhc2g6IDEwLCBzaW5nbGVTdG9jazogMCwgYm9uZHM6IDc1LCBpbmRleEZ1bmQ6IDE1IH0sXG4gICAgY29sb3I6ICcjMzhiZGY4JyxcbiAgfSxcbiAge1xuICAgIGlkOiAnZGl2ZXJzaWZpZWRfaW5kZXgnLFxuICAgIG5hbWU6ICdEaXZlcnNpZmllZCBJbmRleCcsXG4gICAgc2hvcnROYW1lOiAnSW5kZXggTWl4JyxcbiAgICB0YWdsaW5lOiAnNzAlIEluZGV4LCAyMCUgQm9uZHMsIDEwJSBDYXNoIFx1MjAxNCByZXNpbGllbnQgY29tcG91bmRpbmcnLFxuICAgIGFsbG9jYXRpb246IHsgY2FzaDogMTAsIHNpbmdsZVN0b2NrOiAwLCBib25kczogMjAsIGluZGV4RnVuZDogNzAgfSxcbiAgICBjb2xvcjogJyMxMGI5ODEnLFxuICB9LFxuXTtcblxuZXhwb3J0IGNvbnN0IExJRkVfU1RBR0VTOiBSZWNvcmQ8TGlmZVN0YWdlSWQsIExpZmVTdGFnZUNvbmZpZz4gPSB7XG4gIGFnZTI1OiB7XG4gICAgaWQ6ICdhZ2UyNScsXG4gICAgc3RhcnRBZ2U6IDI1LFxuICAgIGVuZEFnZTogNDUsXG4gICAgbGFiZWw6ICdBZ2UgMjUgXHUyMDE0IExvbmcgSG9yaXpvbicsXG4gICAgc2hvcnRMYWJlbDogJ0FnZSAyNSBcdTIxOTIgNDUnLFxuICAgIGFubnVhbENhc2hmbG93UmVhbDogMjQwMCwgLy8gKyQ2MDAvcXRyIHJlYWwgc2F2aW5ncyBjb250cmlidXRpb25cbiAgICBkZXNjcmlwdGlvbjogJ0FjY3VtdWxhdGlvbiBwaGFzZSAoKyQyLjRrL3lyIHJlYWwgc2F2aW5ncykuIFRpbWUgaXMgb24geW91ciBzaWRlIHRvIHJpZGUgb3V0IGNyYXNoZXMuJyxcbiAgfSxcbiAgYWdlNjA6IHtcbiAgICBpZDogJ2FnZTYwJyxcbiAgICBzdGFydEFnZTogNjAsXG4gICAgZW5kQWdlOiA4MCxcbiAgICBsYWJlbDogJ0FnZSA2MCBcdTIwMTQgTmVhciBSZXRpcmVtZW50JyxcbiAgICBzaG9ydExhYmVsOiAnQWdlIDYwIFx1MjE5MiA4MCcsXG4gICAgYW5udWFsQ2FzaGZsb3dSZWFsOiAtMzYwMCwgLy8gLSQ5MDAvcXRyIHJlYWwgbGl2aW5nIHdpdGhkcmF3YWxcbiAgICBkZXNjcmlwdGlvbjogJ1dpdGhkcmF3YWwgcGhhc2UgKC0kMy42ay95ciByZWFsKS4gRWFybHkgY3Jhc2hlcyBodXJ0IG1vcmVcdTIwMTRzZXF1ZW5jZS1vZi1yZXR1cm5zIHJpc2sgbWF0dGVycy4nLFxuICB9LFxufTtcblxuZXhwb3J0IGNvbnN0IFJFR0lNRV9NRVRBOiBSZWNvcmQ8XG4gIFdlYXRoZXJSZWdpbWUsXG4gIHsgbGFiZWw6IHN0cmluZzsgY29sb3I6IHN0cmluZzsgYmc6IHN0cmluZzsgaWNvbjogc3RyaW5nIH1cbj4gPSB7XG4gIGNhbG06IHtcbiAgICBsYWJlbDogJ1N0ZWFkeSBUcmFkZSBXaW5kcycsXG4gICAgY29sb3I6ICcjMzhiZGY4JyxcbiAgICBiZzogJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjE0KScsXG4gICAgaWNvbjogJ1x1MjVDRScsXG4gIH0sXG4gIGJ1bGw6IHtcbiAgICBsYWJlbDogJ0VtZXJhbGQgQnVsbCBCcmVlemUnLFxuICAgIGNvbG9yOiAnIzEwYjk4MScsXG4gICAgYmc6ICdyZ2JhKDE2LCAxODUsIDEyOSwgMC4xNiknLFxuICAgIGljb246ICdcdTI1QjInLFxuICB9LFxuICBpbmZsYXRpb246IHtcbiAgICBsYWJlbDogJ0FtYmVyIEluZmxhdGlvbiBIYXplJyxcbiAgICBjb2xvcjogJyNmNTllMGInLFxuICAgIGJnOiAncmdiYSgyNDUsIDE1OCwgMTEsIDAuMTYpJyxcbiAgICBpY29uOiAnXHUyNjAwJyxcbiAgfSxcbiAgcmF0ZV9zaG9jazoge1xuICAgIGxhYmVsOiAnSWN5IFJhdGUgU2hvY2snLFxuICAgIGNvbG9yOiAnIzYwYTVmYScsXG4gICAgYmc6ICdyZ2JhKDk2LCAxNjUsIDI1MCwgMC4xOCknLFxuICAgIGljb246ICdcdTI3NDQnLFxuICB9LFxuICBjcmFzaDoge1xuICAgIGxhYmVsOiAnQ3JpbXNvbiBDcmFzaCBTdG9ybScsXG4gICAgY29sb3I6ICcjZjQzZjVlJyxcbiAgICBiZzogJ3JnYmEoMjQ0LCA2MywgOTQsIDAuMiknLFxuICAgIGljb246ICdcdTI2QTEnLFxuICB9LFxufTtcblxuZnVuY3Rpb24gbXVsYmVycnkzMihzZWVkOiBudW1iZXIpOiAoKSA9PiBudW1iZXIge1xuICBsZXQgYSA9IHNlZWQgPj4+IDA7XG4gIHJldHVybiAoKSA9PiB7XG4gICAgYSB8PSAwO1xuICAgIGEgPSAoYSArIDB4NmQyYjc5ZjUpIHwgMDtcbiAgICBsZXQgdCA9IE1hdGguaW11bChhIF4gKGEgPj4+IDE1KSwgMSB8IGEpO1xuICAgIHQgPSAodCArIE1hdGguaW11bCh0IF4gKHQgPj4+IDcpLCA2MSB8IHQpKSBeIHQ7XG4gICAgcmV0dXJuICgodCBeICh0ID4+PiAxNCkpID4+PiAwKSAvIDQyOTQ5NjcyOTY7XG4gIH07XG59XG5cbmZ1bmN0aW9uIGNsYW1wKHY6IG51bWJlciwgbG86IG51bWJlciwgaGk6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBNYXRoLm1heChsbywgTWF0aC5taW4oaGksIHYpKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNsb25lQWxsb2NhdGlvbihhOiBBbGxvY2F0aW9uKTogQWxsb2NhdGlvbiB7XG4gIHJldHVybiB7XG4gICAgY2FzaDogYS5jYXNoLFxuICAgIHNpbmdsZVN0b2NrOiBhLnNpbmdsZVN0b2NrLFxuICAgIGJvbmRzOiBhLmJvbmRzLFxuICAgIGluZGV4RnVuZDogYS5pbmRleEZ1bmQsXG4gIH07XG59XG5cbi8qKlxuICogQWRqdXN0cyBvbmUgYXNzZXQgc2xpY2UgdG8gYG5ld1ZhbHVlYCAoMC4uMTAwKSBhbmQgcHJvcG9ydGlvbmFsbHkgcmVkaXN0cmlidXRlc1xuICogdGhlIHJlbWFpbmluZyBwZXJjZW50YWdlIGFjcm9zcyB0aGUgb3RoZXIgMyBzbGljZXMgc28gdGhlIHN1bSBpcyBhbHdheXMgZXhhY3RseSAxMDAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWJhbGFuY2VBbGxvY2F0aW9uU2xpZGVyKFxuICBjdXJyZW50OiBBbGxvY2F0aW9uLFxuICBjaGFuZ2VkS2V5OiBBc3NldEtleSxcbiAgbmV3VmFsdWU6IG51bWJlclxuKTogQWxsb2NhdGlvbiB7XG4gIGNvbnN0IHRhcmdldFZhbCA9IE1hdGgucm91bmQoY2xhbXAobmV3VmFsdWUsIDAsIDEwMCkpO1xuICBjb25zdCBvdGhlcnMgPSBBU1NFVF9LRVlTLmZpbHRlcigoaykgPT4gayAhPT0gY2hhbmdlZEtleSk7XG4gIGNvbnN0IHJlbWFpbmluZyA9IDEwMCAtIHRhcmdldFZhbDtcbiAgY29uc3Qgb3RoZXJTdW0gPSBvdGhlcnMucmVkdWNlKChhY2MsIGspID0+IGFjYyArIGN1cnJlbnRba10sIDApO1xuXG4gIGNvbnN0IG5leHQgPSBjbG9uZUFsbG9jYXRpb24oY3VycmVudCk7XG4gIG5leHRbY2hhbmdlZEtleV0gPSB0YXJnZXRWYWw7XG5cbiAgaWYgKHJlbWFpbmluZyA9PT0gMCkge1xuICAgIGZvciAoY29uc3QgayBvZiBvdGhlcnMpIG5leHRba10gPSAwO1xuICAgIHJldHVybiBuZXh0O1xuICB9XG5cbiAgaWYgKG90aGVyU3VtIDw9IDApIHtcbiAgICAvLyBEaXN0cmlidXRlIGV2ZW5seSBhbW9uZyBvdGhlciBzbGljZXNcbiAgICBjb25zdCBiYXNlID0gTWF0aC5mbG9vcihyZW1haW5pbmcgLyBvdGhlcnMubGVuZ3RoKTtcbiAgICBsZXQgbGVmdG92ZXIgPSByZW1haW5pbmcgLSBiYXNlICogb3RoZXJzLmxlbmd0aDtcbiAgICBmb3IgKGNvbnN0IGsgb2Ygb3RoZXJzKSB7XG4gICAgICBuZXh0W2tdID0gYmFzZSArIChsZWZ0b3ZlciA+IDAgPyAxIDogMCk7XG4gICAgICBpZiAobGVmdG92ZXIgPiAwKSBsZWZ0b3Zlci0tO1xuICAgIH1cbiAgICByZXR1cm4gbmV4dDtcbiAgfVxuXG4gIC8vIFByb3BvcnRpb25hbCBzY2FsaW5nIHdpdGggbGFyZ2VzdC1yZW1haW5kZXIgcm91bmRpbmdcbiAgY29uc3QgZXhhY3QgPSBvdGhlcnMubWFwKChrKSA9PiAoe1xuICAgIGtleTogayxcbiAgICByYXc6IChjdXJyZW50W2tdIC8gb3RoZXJTdW0pICogcmVtYWluaW5nLFxuICB9KSk7XG4gIGxldCBmbG9vclN1bSA9IDA7XG4gIGZvciAoY29uc3QgaXRlbSBvZiBleGFjdCkge1xuICAgIGNvbnN0IGZsID0gTWF0aC5mbG9vcihpdGVtLnJhdyk7XG4gICAgbmV4dFtpdGVtLmtleV0gPSBmbDtcbiAgICBmbG9vclN1bSArPSBmbDtcbiAgfVxuICBsZXQgZGlmZiA9IHJlbWFpbmluZyAtIGZsb29yU3VtO1xuICBleGFjdC5zb3J0KChhLCBiKSA9PiAoYi5yYXcgLSBNYXRoLmZsb29yKGIucmF3KSkgLSAoYS5yYXcgLSBNYXRoLmZsb29yKGEucmF3KSkpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IGRpZmY7IGkrKykge1xuICAgIG5leHRbZXhhY3RbaSAlIGV4YWN0Lmxlbmd0aF0ua2V5XSArPSAxO1xuICB9XG4gIHJldHVybiBuZXh0O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbWF0Y2hQcmVzZXRJZChhbGxvYzogQWxsb2NhdGlvbik6IHN0cmluZyB8IG51bGwge1xuICBmb3IgKGNvbnN0IHAgb2YgUE9SVEZPTElPX1BSRVNFVFMpIHtcbiAgICBpZiAoXG4gICAgICBNYXRoLmFicyhwLmFsbG9jYXRpb24uY2FzaCAtIGFsbG9jLmNhc2gpIDw9IDEgJiZcbiAgICAgIE1hdGguYWJzKHAuYWxsb2NhdGlvbi5zaW5nbGVTdG9jayAtIGFsbG9jLnNpbmdsZVN0b2NrKSA8PSAxICYmXG4gICAgICBNYXRoLmFicyhwLmFsbG9jYXRpb24uYm9uZHMgLSBhbGxvYy5ib25kcykgPD0gMSAmJlxuICAgICAgTWF0aC5hYnMocC5hbGxvY2F0aW9uLmluZGV4RnVuZCAtIGFsbG9jLmluZGV4RnVuZCkgPD0gMVxuICAgICkge1xuICAgICAgcmV0dXJuIHAuaWQ7XG4gICAgfVxuICB9XG4gIHJldHVybiBudWxsO1xufVxuXG4vKipcbiAqIEdlbmVyYXRlcyBhbiBlbmdhZ2luZywgZWR1Y2F0aW9uYWxseSBzb3VuZCAyMC15ZWFyICg4MC1xdWFydGVyKSBtYXJrZXQtd2VhdGhlciBzZXF1ZW5jZVxuICogZmVhdHVyaW5nIGRpc3RpbmN0IHJlZ2ltZXM6IEJ1bGwgQm9vbXMsIEluZmxhdGlvbiBTcGlrZXMsIEludGVyZXN0IFJhdGUgU2hvY2tzLCBhbmQgTWFya2V0IENyYXNoZXMuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBnZW5lcmF0ZVdlYXRoZXJUaW1lbGluZShzZWVkOiBudW1iZXIpOiBRdWFydGVyV2VhdGhlcltdIHtcbiAgY29uc3Qgcm5nID0gbXVsYmVycnkzMihzZWVkKTtcbiAgY29uc3QgcmFuZFJhbmdlID0gKGxvOiBudW1iZXIsIGhpOiBudW1iZXIpID0+IGxvICsgcm5nKCkgKiAoaGkgLSBsbyk7XG5cbiAgLy8gU2NyaXB0ZWQgbWFjcm8td2VhdGhlciBhcmNzIG92ZXIgODAgcXVhcnRlcnMgd2l0aCBzZWVkZWQgdmFyaWF0aW9uIGluIHRpbWluZyAmIG1hZ25pdHVkZVxuICBjb25zdCB0aW1lbGluZTogUXVhcnRlcldlYXRoZXJbXSA9IFtdO1xuXG4gIC8vIFNsaWdodGx5IHZhcnkgZXZlbnQgc3RhcnQgcXVhcnRlcnMgYmFzZWQgb24gc2VlZCBzbyByZXBsYXlzIGZlZWwgZnJlc2hcbiAgY29uc3QgY3Jhc2gxU3RhcnQgPSAxMiArIE1hdGguZmxvb3Iocm5nKCkgKiA0KTsgLy8gflllYXIgNFxuICBjb25zdCBpbmZsYXRpb25TdGFydCA9IDI4ICsgTWF0aC5mbG9vcihybmcoKSAqIDQpOyAvLyB+WWVhciA4XG4gIGNvbnN0IHJhdGVTaG9ja1N0YXJ0ID0gaW5mbGF0aW9uU3RhcnQgKyA1OyAvLyB+WWVhciA5LTEwXG4gIGNvbnN0IGNyYXNoMlN0YXJ0ID0gNTIgKyBNYXRoLmZsb29yKHJuZygpICogNSk7IC8vIH5ZZWFyIDE0XG5cbiAgZm9yIChsZXQgcSA9IDA7IHEgPCBUT1RBTF9RVUFSVEVSUzsgcSsrKSB7XG4gICAgY29uc3QgeWVhciA9IE1hdGguZmxvb3IocSAvIFFVQVJURVJTX1BFUl9ZRUFSKSArIDE7XG4gICAgY29uc3QgcXVhcnRlciA9IChxICUgUVVBUlRFUlNfUEVSX1lFQVIpICsgMTtcblxuICAgIGxldCByZWdpbWU6IFdlYXRoZXJSZWdpbWUgPSAnY2FsbSc7XG4gICAgbGV0IGhlYWRsaW5lID0gJ1N0ZWFkeSBNYXJrZXQgQ3VycmVudHMnO1xuICAgIGxldCBzdWJ0aXRsZSA9ICdNb2RlcmF0ZSBlY29ub21pYyBncm93dGggd2l0aCBub3JtYWwgaW5mbGF0aW9uICh+Mi41JSkuJztcbiAgICBsZXQgYW5udWFsSW5mID0gcmFuZFJhbmdlKDAuMDIxLCAwLjAzMSk7XG4gICAgbGV0IHJDYXNoID0gMDtcbiAgICBsZXQgclNpbmdsZSA9IHJhbmRSYW5nZSgtMC4wNCwgMC4wODUpO1xuICAgIGxldCByQm9uZHMgPSByYW5kUmFuZ2UoMC4wMDcsIDAuMDE1KTtcbiAgICBsZXQgckluZGV4ID0gcmFuZFJhbmdlKDAuMDEyLCAwLjAzNCk7XG4gICAgbGV0IGlzU3Rvcm1UcmlnZ2VyID0gZmFsc2U7XG4gICAgbGV0IHN0b3JtVGl0bGU6IHN0cmluZyB8IHVuZGVmaW5lZDtcbiAgICBsZXQgc3Rvcm1Qcm9tcHQ6IHN0cmluZyB8IHVuZGVmaW5lZDtcbiAgICBsZXQgc3Rvcm1UeXBlOiAnY3Jhc2gnIHwgJ2luZmxhdGlvbicgfCAncmF0ZV9zaG9jaycgfCB1bmRlZmluZWQ7XG5cbiAgICBpZiAocSA+PSA0ICYmIHEgPCBjcmFzaDFTdGFydCkge1xuICAgICAgcmVnaW1lID0gJ2J1bGwnO1xuICAgICAgaGVhZGxpbmUgPSAnRW1lcmFsZCBCdWxsIE1hcmtldCBCcmVlemUnO1xuICAgICAgc3VidGl0bGUgPSAnU3Ryb25nIGVhcm5pbmdzIG1vbWVudHVtIGxpZnRzIGVxdWl0aWVzOyBzaW5nbGUgc3RvY2tzIHN1cmdlLic7XG4gICAgICBhbm51YWxJbmYgPSByYW5kUmFuZ2UoMC4wMjIsIDAuMDM0KTtcbiAgICAgIHJTaW5nbGUgPSByYW5kUmFuZ2UoMC4wNSwgMC4xNCk7XG4gICAgICByQm9uZHMgPSByYW5kUmFuZ2UoMC4wMDYsIDAuMDE0KTtcbiAgICAgIHJJbmRleCA9IHJhbmRSYW5nZSgwLjAyOCwgMC4wNTYpO1xuICAgIH0gZWxzZSBpZiAocSA+PSBjcmFzaDFTdGFydCAmJiBxIDwgY3Jhc2gxU3RhcnQgKyA0KSB7XG4gICAgICByZWdpbWUgPSAnY3Jhc2gnO1xuICAgICAgaGVhZGxpbmUgPSAnQ3JpbXNvbiBNYXJrZXQgQ3Jhc2gnO1xuICAgICAgc3VidGl0bGUgPSAnQ3JlZGl0IGZyZWV6ZSB0cmlnZ2VycyBhIHNoYXJwIHNlbGxvZmY7IGludmVzdG9ycyBmbGVlIHRvIGJvbmRzLic7XG4gICAgICBhbm51YWxJbmYgPSByYW5kUmFuZ2UoMC4wMTIsIDAuMDIyKTtcbiAgICAgIHJTaW5nbGUgPSByYW5kUmFuZ2UoLTAuMjQsIC0wLjE0KTtcbiAgICAgIHJCb25kcyA9IHJhbmRSYW5nZSgwLjAxOCwgMC4wMzYpO1xuICAgICAgckluZGV4ID0gcmFuZFJhbmdlKC0wLjExLCAtMC4wNjUpO1xuICAgICAgaWYgKHEgPT09IGNyYXNoMVN0YXJ0ICsgMSkge1xuICAgICAgICBpc1N0b3JtVHJpZ2dlciA9IHRydWU7XG4gICAgICAgIHN0b3JtVHlwZSA9ICdjcmFzaCc7XG4gICAgICAgIHN0b3JtVGl0bGUgPSAnU1RPUk0gQUxFUlQ6IFRlY2ggJiBDcmVkaXQgQ3Jhc2gnO1xuICAgICAgICBzdG9ybVByb21wdCA9XG4gICAgICAgICAgJ0VxdWl0aWVzIGFyZSB0dW1ibGluZyBmYXN0IGFzIHBhbmljIHNwcmVhZHMgYWNyb3NzIHRoZSB0cmFkaW5nIGZsb29yLiBCb25kcyBhcmUgaG9sZGluZyBzdGVhZHkuIEhvdyBkbyB5b3UgcmVzcG9uZD8nO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAocSA+PSBjcmFzaDFTdGFydCArIDQgJiYgcSA8IGluZmxhdGlvblN0YXJ0KSB7XG4gICAgICByZWdpbWUgPSAnYnVsbCc7XG4gICAgICBoZWFkbGluZSA9ICdQb3N0LVN0b3JtIFJlY292ZXJ5IFJhbGx5JztcbiAgICAgIHN1YnRpdGxlID0gJ0Rpc2NvdW50ZWQgZXF1aXRpZXMgcmVib3VuZCBzdHJvbmdseSBhcyBjb25maWRlbmNlIHJldHVybnMuJztcbiAgICAgIGFubnVhbEluZiA9IHJhbmRSYW5nZSgwLjAyLCAwLjAzMik7XG4gICAgICByU2luZ2xlID0gcmFuZFJhbmdlKDAuMDQsIDAuMTMpO1xuICAgICAgckJvbmRzID0gcmFuZFJhbmdlKDAuMDA2LCAwLjAxNSk7XG4gICAgICBySW5kZXggPSByYW5kUmFuZ2UoMC4wMzIsIDAuMDYyKTtcbiAgICB9IGVsc2UgaWYgKHEgPj0gaW5mbGF0aW9uU3RhcnQgJiYgcSA8IHJhdGVTaG9ja1N0YXJ0KSB7XG4gICAgICByZWdpbWUgPSAnaW5mbGF0aW9uJztcbiAgICAgIGhlYWRsaW5lID0gJ0FtYmVyIEluZmxhdGlvbiBTcGlrZSc7XG4gICAgICBzdWJ0aXRsZSA9ICdDb25zdW1lciBwcmljZXMgc3VyZ2UgYWJvdmUgNyUveXJcdTIwMTRjYXNoIHB1cmNoYXNpbmcgcG93ZXIgc2hyaW5rcyByYXBpZGx5ISc7XG4gICAgICBhbm51YWxJbmYgPSByYW5kUmFuZ2UoMC4wNjgsIDAuMDkyKTtcbiAgICAgIHJTaW5nbGUgPSByYW5kUmFuZ2UoLTAuMDUsIDAuMDcpO1xuICAgICAgckJvbmRzID0gcmFuZFJhbmdlKC0wLjAxOCwgMC4wMDQpO1xuICAgICAgckluZGV4ID0gcmFuZFJhbmdlKDAuMDA1LCAwLjAzMik7XG4gICAgfSBlbHNlIGlmIChxID49IHJhdGVTaG9ja1N0YXJ0ICYmIHEgPCByYXRlU2hvY2tTdGFydCArIDQpIHtcbiAgICAgIHJlZ2ltZSA9ICdyYXRlX3Nob2NrJztcbiAgICAgIGhlYWRsaW5lID0gJ0ljeSBJbnRlcmVzdCBSYXRlIFNob2NrJztcbiAgICAgIHN1YnRpdGxlID0gJ0NlbnRyYWwgYmFuayBoaWtlcyByYXRlcyBhZ2dyZXNzaXZlbHkgdG8gY29vbCBpbmZsYXRpb247IGJvbmQgcHJpY2VzIGRpcC4nO1xuICAgICAgYW5udWFsSW5mID0gcmFuZFJhbmdlKDAuMDQ1LCAwLjA2NCk7XG4gICAgICByU2luZ2xlID0gcmFuZFJhbmdlKC0wLjE0LCAtMC4wNCk7XG4gICAgICByQm9uZHMgPSByYW5kUmFuZ2UoLTAuMDQ4LCAtMC4wMjYpO1xuICAgICAgckluZGV4ID0gcmFuZFJhbmdlKC0wLjA1NSwgLTAuMDE1KTtcbiAgICAgIGlmIChxID09PSByYXRlU2hvY2tTdGFydCArIDEpIHtcbiAgICAgICAgaXNTdG9ybVRyaWdnZXIgPSB0cnVlO1xuICAgICAgICBzdG9ybVR5cGUgPSAncmF0ZV9zaG9jayc7XG4gICAgICAgIHN0b3JtVGl0bGUgPSAnU1RPUk0gQUxFUlQ6IEludGVyZXN0IFJhdGUgU2hvY2snO1xuICAgICAgICBzdG9ybVByb21wdCA9XG4gICAgICAgICAgJ1JhcGlkIGNlbnRyYWwgYmFuayByYXRlIGhpa2VzIGFyZSBwcmVzc3VyaW5nIGJvdGggYm9uZHMgYW5kIGhpZ2gtdmFsdWF0aW9uIHN0b2NrcyB3aGlsZSBpbmZsYXRpb24gc3RheXMgZWxldmF0ZWQuIFdoYXQgaXMgeW91ciBtb3ZlPyc7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChxID49IGNyYXNoMlN0YXJ0ICYmIHEgPCBjcmFzaDJTdGFydCArIDQpIHtcbiAgICAgIHJlZ2ltZSA9ICdjcmFzaCc7XG4gICAgICBoZWFkbGluZSA9ICdHbG9iYWwgUmVjZXNzaW9uICYgRWFybmluZ3MgU2hvY2snO1xuICAgICAgc3VidGl0bGUgPSAnU2luZ2xlLXN0b2NrIGZsYWdzaGlwIHN1ZmZlcnMgYW4gZWFybmluZ3MgY29sbGFwc2UgYW1pZCBicm9hZCByZWNlc3Npb24uJztcbiAgICAgIGFubnVhbEluZiA9IHJhbmRSYW5nZSgwLjAxOCwgMC4wMzIpO1xuICAgICAgclNpbmdsZSA9IHJhbmRSYW5nZSgtMC4yOCwgLTAuMTYpO1xuICAgICAgckJvbmRzID0gcmFuZFJhbmdlKDAuMDIsIDAuMDM4KTtcbiAgICAgIHJJbmRleCA9IHJhbmRSYW5nZSgtMC4xMDUsIC0wLjA1OCk7XG4gICAgICBpZiAocSA9PT0gY3Jhc2gyU3RhcnQgKyAxKSB7XG4gICAgICAgIGlzU3Rvcm1UcmlnZ2VyID0gdHJ1ZTtcbiAgICAgICAgc3Rvcm1UeXBlID0gJ2NyYXNoJztcbiAgICAgICAgc3Rvcm1UaXRsZSA9ICdTVE9STSBBTEVSVDogUmVjZXNzaW9uICYgU3RvY2sgU2hvY2snO1xuICAgICAgICBzdG9ybVByb21wdCA9XG4gICAgICAgICAgJ0Egc2V2ZXJlIHJlY2Vzc2lvbiBwbHVzIGEgZmxhZ3NoaXAgY29tcGFueSBzY2FuZGFsIGlzIGhhbW1lcmluZyBjb25jZW50cmF0ZWQgc3RvY2tzLiBXaWxsIHlvdSBwYW5pYy1zZWxsIHRvIGNhc2gsIGhvbGQgc3RlYWR5LCBvciBidXkgdGhlIGRpcD8nO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAocSA+PSBjcmFzaDJTdGFydCArIDQgJiYgcSA8IGNyYXNoMlN0YXJ0ICsgMTIpIHtcbiAgICAgIHJlZ2ltZSA9ICdidWxsJztcbiAgICAgIGhlYWRsaW5lID0gJ0xvbmctSG9yaXpvbiBFeHBhbnNpb24nO1xuICAgICAgc3VidGl0bGUgPSAnQnJvYWQgaW5ub3ZhdGlvbiBjeWNsZSByZXdhcmRzIGRpdmVyc2lmaWVkIHBvcnRmb2xpb3Mgd2l0aCBzdGVhZHkgY29tcG91bmRpbmcuJztcbiAgICAgIGFubnVhbEluZiA9IHJhbmRSYW5nZSgwLjAyMiwgMC4wMzIpO1xuICAgICAgclNpbmdsZSA9IHJhbmRSYW5nZSgwLjAyLCAwLjExKTtcbiAgICAgIHJCb25kcyA9IHJhbmRSYW5nZSgwLjAwOSwgMC4wMTcpO1xuICAgICAgckluZGV4ID0gcmFuZFJhbmdlKDAuMDI4LCAwLjA1NCk7XG4gICAgfVxuXG4gICAgdGltZWxpbmUucHVzaCh7XG4gICAgICBxdWFydGVySW5kZXg6IHEsXG4gICAgICB5ZWFyLFxuICAgICAgcXVhcnRlcixcbiAgICAgIHJlZ2ltZSxcbiAgICAgIGhlYWRsaW5lLFxuICAgICAgc3VidGl0bGUsXG4gICAgICBhbm51YWxpemVkSW5mbGF0aW9uOiBhbm51YWxJbmYsXG4gICAgICByZXR1cm5zOiB7XG4gICAgICAgIGNhc2g6IHJDYXNoLFxuICAgICAgICBzaW5nbGVTdG9jazogclNpbmdsZSxcbiAgICAgICAgYm9uZHM6IHJCb25kcyxcbiAgICAgICAgaW5kZXhGdW5kOiBySW5kZXgsXG4gICAgICB9LFxuICAgICAgaXNTdG9ybVRyaWdnZXIsXG4gICAgICBzdG9ybVRpdGxlLFxuICAgICAgc3Rvcm1Qcm9tcHQsXG4gICAgICBzdG9ybVR5cGUsXG4gICAgfSk7XG4gIH1cblxuICByZXR1cm4gdGltZWxpbmU7XG59XG5cbmludGVyZmFjZSBQb3J0Zm9saW9UcmFja2VyIHtcbiAgaG9sZGluZ3M6IFJlY29yZDxBc3NldEtleSwgbnVtYmVyPjtcbiAgcGVha1JlYWw6IG51bWJlcjtcbiAgbWF4RHJhd2Rvd25QY3Q6IG51bWJlcjtcbn1cblxuZnVuY3Rpb24gY3JlYXRlVHJhY2tlcihhbGxvYzogQWxsb2NhdGlvbiwgY2FwaXRhbDogbnVtYmVyKTogUG9ydGZvbGlvVHJhY2tlciB7XG4gIHJldHVybiB7XG4gICAgaG9sZGluZ3M6IHtcbiAgICAgIGNhc2g6IChhbGxvYy5jYXNoIC8gMTAwKSAqIGNhcGl0YWwsXG4gICAgICBzaW5nbGVTdG9jazogKGFsbG9jLnNpbmdsZVN0b2NrIC8gMTAwKSAqIGNhcGl0YWwsXG4gICAgICBib25kczogKGFsbG9jLmJvbmRzIC8gMTAwKSAqIGNhcGl0YWwsXG4gICAgICBpbmRleEZ1bmQ6IChhbGxvYy5pbmRleEZ1bmQgLyAxMDApICogY2FwaXRhbCxcbiAgICB9LFxuICAgIHBlYWtSZWFsOiBjYXBpdGFsLFxuICAgIG1heERyYXdkb3duUGN0OiAwLFxuICB9O1xufVxuXG5mdW5jdGlvbiB0b3RhbE5vbWluYWwoaG9sZGluZ3M6IFJlY29yZDxBc3NldEtleSwgbnVtYmVyPik6IG51bWJlciB7XG4gIHJldHVybiBob2xkaW5ncy5jYXNoICsgaG9sZGluZ3Muc2luZ2xlU3RvY2sgKyBob2xkaW5ncy5ib25kcyArIGhvbGRpbmdzLmluZGV4RnVuZDtcbn1cblxuZnVuY3Rpb24gYWxsb2NhdGlvbkZyb21Ib2xkaW5ncyhob2xkaW5nczogUmVjb3JkPEFzc2V0S2V5LCBudW1iZXI+KTogQWxsb2NhdGlvbiB7XG4gIGNvbnN0IHRvdCA9IHRvdGFsTm9taW5hbChob2xkaW5ncyk7XG4gIGlmICh0b3QgPD0gMC4wMSkge1xuICAgIHJldHVybiB7IGNhc2g6IDEwMCwgc2luZ2xlU3RvY2s6IDAsIGJvbmRzOiAwLCBpbmRleEZ1bmQ6IDAgfTtcbiAgfVxuICBjb25zdCByYXcgPSBBU1NFVF9LRVlTLm1hcCgoaykgPT4gKHsga2V5OiBrLCB2YWw6IChob2xkaW5nc1trXSAvIHRvdCkgKiAxMDAgfSkpO1xuICBjb25zdCByZXM6IEFsbG9jYXRpb24gPSB7IGNhc2g6IDAsIHNpbmdsZVN0b2NrOiAwLCBib25kczogMCwgaW5kZXhGdW5kOiAwIH07XG4gIGxldCBzdW0gPSAwO1xuICBmb3IgKGNvbnN0IGl0ZW0gb2YgcmF3KSB7XG4gICAgcmVzW2l0ZW0ua2V5XSA9IE1hdGguZmxvb3IoaXRlbS52YWwpO1xuICAgIHN1bSArPSByZXNbaXRlbS5rZXldO1xuICB9XG4gIHJhdy5zb3J0KChhLCBiKSA9PiAoYi52YWwgLSBNYXRoLmZsb29yKGIudmFsKSkgLSAoYS52YWwgLSBNYXRoLmZsb29yKGEudmFsKSkpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IDEwMCAtIHN1bTsgaSsrKSB7XG4gICAgcmVzW3Jhd1tpXS5rZXldICs9IDE7XG4gIH1cbiAgcmV0dXJuIHJlcztcbn1cblxuZnVuY3Rpb24gYXBwbHlRdWFydGVyVG9UcmFja2VyKFxuICB0cmFja2VyOiBQb3J0Zm9saW9UcmFja2VyLFxuICB3ZWF0aGVyOiBRdWFydGVyV2VhdGhlcixcbiAgY3BpQWZ0ZXI6IG51bWJlcixcbiAgcXVhcnRlcmx5UmVhbENhc2hmbG93OiBudW1iZXIsXG4gIHJlYmFsYW5jZVRhcmdldD86IEFsbG9jYXRpb25cbik6IHsgbm9taW5hbDogbnVtYmVyOyByZWFsOiBudW1iZXIgfSB7XG4gIC8vIDEuIEFwcGx5IHF1YXJ0ZXJseSBhc3NldCByZXR1cm5zXG4gIGZvciAoY29uc3QgayBvZiBBU1NFVF9LRVlTKSB7XG4gICAgdHJhY2tlci5ob2xkaW5nc1trXSA9IE1hdGgubWF4KDAsIHRyYWNrZXIuaG9sZGluZ3Nba10gKiAoMSArIHdlYXRoZXIucmV0dXJuc1trXSkpO1xuICB9XG5cbiAgLy8gMi4gQXBwbHkgbGlmZS1zdGFnZSBjYXNoZmxvdyAoaW5mbGF0aW9uLWFkanVzdGVkIGNvbnRyaWJ1dGlvbiBvciByZXRpcmVtZW50IHdpdGhkcmF3YWwpXG4gIGNvbnN0IG5vbWluYWxDYXNoZmxvdyA9IHF1YXJ0ZXJseVJlYWxDYXNoZmxvdyAqIGNwaUFmdGVyO1xuICBjb25zdCBjdXJyZW50VG90YWwgPSB0b3RhbE5vbWluYWwodHJhY2tlci5ob2xkaW5ncyk7XG5cbiAgaWYgKG5vbWluYWxDYXNoZmxvdyA+IDApIHtcbiAgICAvLyBDb250cmlidXRlIGFjY29yZGluZyB0byB0YXJnZXQgKG9yIGN1cnJlbnQgd2VpZ2h0cylcbiAgICBjb25zdCB3ZWlnaHRzID0gcmViYWxhbmNlVGFyZ2V0ID8/IGFsbG9jYXRpb25Gcm9tSG9sZGluZ3ModHJhY2tlci5ob2xkaW5ncyk7XG4gICAgZm9yIChjb25zdCBrIG9mIEFTU0VUX0tFWVMpIHtcbiAgICAgIHRyYWNrZXIuaG9sZGluZ3Nba10gKz0gbm9taW5hbENhc2hmbG93ICogKHdlaWdodHNba10gLyAxMDApO1xuICAgIH1cbiAgfSBlbHNlIGlmIChub21pbmFsQ2FzaGZsb3cgPCAwICYmIGN1cnJlbnRUb3RhbCA+IDApIHtcbiAgICAvLyBXaXRoZHJhdyBwcm9wb3J0aW9uYWxseSBhY3Jvc3MgaG9sZGluZ3NcbiAgICBjb25zdCB3aXRoZHJhd0FtdCA9IE1hdGgubWluKGN1cnJlbnRUb3RhbCwgTWF0aC5hYnMobm9taW5hbENhc2hmbG93KSk7XG4gICAgY29uc3Qgc2NhbGUgPSAoY3VycmVudFRvdGFsIC0gd2l0aGRyYXdBbXQpIC8gY3VycmVudFRvdGFsO1xuICAgIGZvciAoY29uc3QgayBvZiBBU1NFVF9LRVlTKSB7XG4gICAgICB0cmFja2VyLmhvbGRpbmdzW2tdICo9IHNjYWxlO1xuICAgIH1cbiAgfVxuXG4gIC8vIDMuIE9wdGlvbmFsIHBlcmlvZGljIHJlYmFsYW5jZSAodXNlZCBmb3IgYmVuY2htYXJrIGRpdmVyc2lmaWVkL2JvbmQgcG9ydGZvbGlvcyBhbm51YWxseSlcbiAgaWYgKHJlYmFsYW5jZVRhcmdldCkge1xuICAgIGNvbnN0IHRvdCA9IHRvdGFsTm9taW5hbCh0cmFja2VyLmhvbGRpbmdzKTtcbiAgICBmb3IgKGNvbnN0IGsgb2YgQVNTRVRfS0VZUykge1xuICAgICAgdHJhY2tlci5ob2xkaW5nc1trXSA9IHRvdCAqIChyZWJhbGFuY2VUYXJnZXRba10gLyAxMDApO1xuICAgIH1cbiAgfVxuXG4gIGNvbnN0IG5vbSA9IHRvdGFsTm9taW5hbCh0cmFja2VyLmhvbGRpbmdzKTtcbiAgY29uc3QgcmVhbCA9IG5vbSAvIGNwaUFmdGVyO1xuICBpZiAocmVhbCA+IHRyYWNrZXIucGVha1JlYWwpIHtcbiAgICB0cmFja2VyLnBlYWtSZWFsID0gcmVhbDtcbiAgfVxuICBpZiAodHJhY2tlci5wZWFrUmVhbCA+IDApIHtcbiAgICBjb25zdCBkZCA9ICgodHJhY2tlci5wZWFrUmVhbCAtIHJlYWwpIC8gdHJhY2tlci5wZWFrUmVhbCkgKiAxMDA7XG4gICAgaWYgKGRkID4gdHJhY2tlci5tYXhEcmF3ZG93blBjdCkge1xuICAgICAgdHJhY2tlci5tYXhEcmF3ZG93blBjdCA9IGRkO1xuICAgIH1cbiAgfVxuICByZXR1cm4geyBub21pbmFsOiBub20sIHJlYWwgfTtcbn1cblxuZXhwb3J0IGNsYXNzIE1hcmtldFNpbXVsYXRvciB7XG4gIHByaXZhdGUgc2VlZDogbnVtYmVyO1xuICBwcml2YXRlIHNjcmVlbjogU2NyZWVuU3RhdGUgPSAndGl0bGUnO1xuICBwcml2YXRlIGxpZmVTdGFnZTogTGlmZVN0YWdlSWQgPSAnYWdlMjUnO1xuICBwcml2YXRlIHRpbWVsaW5lOiBRdWFydGVyV2VhdGhlcltdID0gW107XG4gIHByaXZhdGUgcXVhcnRlckluZGV4ID0gMDtcbiAgcHJpdmF0ZSBpc1BsYXlpbmcgPSBmYWxzZTtcbiAgcHJpdmF0ZSBzcGVlZDogMSB8IDIgPSAxO1xuICBwcml2YXRlIGNwaSA9IDEuMDtcblxuICBwcml2YXRlIHRhcmdldEFsbG9jYXRpb246IEFsbG9jYXRpb24gPSBjbG9uZUFsbG9jYXRpb24oUE9SVEZPTElPX1BSRVNFVFNbM10uYWxsb2NhdGlvbik7XG4gIHByaXZhdGUgcGxheWVyVHJhY2tlcjogUG9ydGZvbGlvVHJhY2tlciA9IGNyZWF0ZVRyYWNrZXIodGhpcy50YXJnZXRBbGxvY2F0aW9uLCBTVEFSVElOR19DQVBJVEFMKTtcbiAgcHJpdmF0ZSBiZW5jaG1hcmtUcmFja2VyczogUmVjb3JkPHN0cmluZywgUG9ydGZvbGlvVHJhY2tlcj4gPSB7fTtcblxuICBwcml2YXRlIGhpc3Rvcnk6IEhpc3RvcnlQb2ludFtdID0gW107XG4gIHByaXZhdGUgZGVjaXNpb25zOiBEZWNpc2lvblJlY29yZFtdID0gW107XG4gIHByaXZhdGUgcGFuaWNTb2xkQ291bnQgPSAwO1xuICBwcml2YXRlIHJlYmFsYW5jZWRDb3VudCA9IDA7XG4gIHByaXZhdGUgYWNjdW11bGF0b3JTZWMgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKHNlZWQgPSAyMDI2MDQpIHtcbiAgICB0aGlzLnNlZWQgPSBzZWVkO1xuICAgIHRoaXMucmVzZXQodGhpcy5saWZlU3RhZ2UsIHRoaXMudGFyZ2V0QWxsb2NhdGlvbiwgc2VlZCwgJ3RpdGxlJyk7XG4gIH1cblxuICBwdWJsaWMgcmVzZXQoXG4gICAgc3RhZ2U6IExpZmVTdGFnZUlkID0gdGhpcy5saWZlU3RhZ2UsXG4gICAgYWxsb2NhdGlvbjogQWxsb2NhdGlvbiA9IHRoaXMudGFyZ2V0QWxsb2NhdGlvbixcbiAgICBuZXdTZWVkPzogbnVtYmVyLFxuICAgIG5leHRTY3JlZW46IFNjcmVlblN0YXRlID0gJ3BsYXlpbmcnXG4gICk6IHZvaWQge1xuICAgIGlmIChuZXdTZWVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIHRoaXMuc2VlZCA9IG5ld1NlZWQ7XG4gICAgfVxuICAgIHRoaXMubGlmZVN0YWdlID0gc3RhZ2U7XG4gICAgdGhpcy5zY3JlZW4gPSBuZXh0U2NyZWVuO1xuICAgIHRoaXMudGltZWxpbmUgPSBnZW5lcmF0ZVdlYXRoZXJUaW1lbGluZSh0aGlzLnNlZWQpO1xuICAgIHRoaXMucXVhcnRlckluZGV4ID0gMDtcbiAgICB0aGlzLmlzUGxheWluZyA9IGZhbHNlO1xuICAgIHRoaXMuY3BpID0gMS4wO1xuICAgIHRoaXMuYWNjdW11bGF0b3JTZWMgPSAwO1xuICAgIHRoaXMudGFyZ2V0QWxsb2NhdGlvbiA9IGNsb25lQWxsb2NhdGlvbihhbGxvY2F0aW9uKTtcbiAgICB0aGlzLnBsYXllclRyYWNrZXIgPSBjcmVhdGVUcmFja2VyKHRoaXMudGFyZ2V0QWxsb2NhdGlvbiwgU1RBUlRJTkdfQ0FQSVRBTCk7XG4gICAgdGhpcy5kZWNpc2lvbnMgPSBbXTtcbiAgICB0aGlzLnBhbmljU29sZENvdW50ID0gMDtcbiAgICB0aGlzLnJlYmFsYW5jZWRDb3VudCA9IDA7XG5cbiAgICB0aGlzLmJlbmNobWFya1RyYWNrZXJzID0ge307XG4gICAgZm9yIChjb25zdCBwcmVzZXQgb2YgUE9SVEZPTElPX1BSRVNFVFMpIHtcbiAgICAgIHRoaXMuYmVuY2htYXJrVHJhY2tlcnNbcHJlc2V0LmlkXSA9IGNyZWF0ZVRyYWNrZXIocHJlc2V0LmFsbG9jYXRpb24sIFNUQVJUSU5HX0NBUElUQUwpO1xuICAgIH1cblxuICAgIGNvbnN0IHN0YXJ0QWdlID0gTElGRV9TVEFHRVNbdGhpcy5saWZlU3RhZ2VdLnN0YXJ0QWdlO1xuICAgIHRoaXMuaGlzdG9yeSA9IFtcbiAgICAgIHtcbiAgICAgICAgcXVhcnRlckluZGV4OiAwLFxuICAgICAgICB5ZWFyRnJhY3Rpb246IDAsXG4gICAgICAgIGFnZTogc3RhcnRBZ2UsXG4gICAgICAgIG5vbWluYWw6IFNUQVJUSU5HX0NBUElUQUwsXG4gICAgICAgIHJlYWw6IFNUQVJUSU5HX0NBUElUQUwsXG4gICAgICAgIGNwaTogMS4wLFxuICAgICAgICByZWdpbWU6ICdjYWxtJyxcbiAgICAgIH0sXG4gICAgXTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRMaWZlU3RhZ2Uoc3RhZ2U6IExpZmVTdGFnZUlkKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucXVhcnRlckluZGV4ID09PSAwKSB7XG4gICAgICB0aGlzLmxpZmVTdGFnZSA9IHN0YWdlO1xuICAgICAgdGhpcy5oaXN0b3J5WzBdLmFnZSA9IExJRkVfU1RBR0VTW3N0YWdlXS5zdGFydEFnZTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5yZXNldChzdGFnZSwgdGhpcy50YXJnZXRBbGxvY2F0aW9uLCB0aGlzLnNlZWQsIHRoaXMuc2NyZWVuID09PSAndGl0bGUnID8gJ3RpdGxlJyA6ICdwbGF5aW5nJyk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHN0YXJ0RnJvbVRpdGxlKHN0YWdlPzogTGlmZVN0YWdlSWQpOiB2b2lkIHtcbiAgICBpZiAoc3RhZ2UpIHtcbiAgICAgIHRoaXMubGlmZVN0YWdlID0gc3RhZ2U7XG4gICAgfVxuICAgIHRoaXMucmVzZXQodGhpcy5saWZlU3RhZ2UsIHRoaXMudGFyZ2V0QWxsb2NhdGlvbiwgdGhpcy5zZWVkLCAncGxheWluZycpO1xuICAgIHRoaXMuaXNQbGF5aW5nID0gdHJ1ZTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRUYXJnZXRBbGxvY2F0aW9uKGFsbG9jOiBBbGxvY2F0aW9uLCBhcHBseUltbWVkaWF0ZWx5ID0gdHJ1ZSk6IHZvaWQge1xuICAgIHRoaXMudGFyZ2V0QWxsb2NhdGlvbiA9IGNsb25lQWxsb2NhdGlvbihhbGxvYyk7XG4gICAgaWYgKGFwcGx5SW1tZWRpYXRlbHkpIHtcbiAgICAgIGNvbnN0IHRvdCA9IHRvdGFsTm9taW5hbCh0aGlzLnBsYXllclRyYWNrZXIuaG9sZGluZ3MpO1xuICAgICAgZm9yIChjb25zdCBrIG9mIEFTU0VUX0tFWVMpIHtcbiAgICAgICAgdGhpcy5wbGF5ZXJUcmFja2VyLmhvbGRpbmdzW2tdID0gdG90ICogKHRoaXMudGFyZ2V0QWxsb2NhdGlvbltrXSAvIDEwMCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGFwcGx5UHJlc2V0KHByZXNldElkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBjb25zdCBmb3VuZCA9IFBPUlRGT0xJT19QUkVTRVRTLmZpbmQoKHApID0+IHAuaWQgPT09IHByZXNldElkKTtcbiAgICBpZiAoIWZvdW5kKSByZXR1cm47XG4gICAgdGhpcy5zZXRUYXJnZXRBbGxvY2F0aW9uKGZvdW5kLmFsbG9jYXRpb24sIHRydWUpO1xuICB9XG5cbiAgcHVibGljIHNldFBsYXlpbmcocGxheWluZzogYm9vbGVhbik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJyB8fCB0aGlzLnNjcmVlbiA9PT0gJ3N0b3JtJykge1xuICAgICAgdGhpcy5pc1BsYXlpbmcgPSBmYWxzZTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5pc1BsYXlpbmcgPSBwbGF5aW5nO1xuICB9XG5cbiAgcHVibGljIHNldFNwZWVkKHNwZWVkOiAxIHwgMik6IHZvaWQge1xuICAgIHRoaXMuc3BlZWQgPSBzcGVlZDtcbiAgfVxuXG4gIHB1YmxpYyB0aWNrKGR0U2Vjb25kczogbnVtYmVyKToge1xuICAgIGFkdmFuY2VkUXVhcnRlcjogYm9vbGVhbjtcbiAgICB0cmlnZ2VyZWRTdG9ybTogYm9vbGVhbjtcbiAgICBmaW5pc2hlZDogYm9vbGVhbjtcbiAgICByZWdpbWVDaGFuZ2VkOiBXZWF0aGVyUmVnaW1lIHwgbnVsbDtcbiAgfSB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgIXRoaXMuaXNQbGF5aW5nKSB7XG4gICAgICByZXR1cm4geyBhZHZhbmNlZFF1YXJ0ZXI6IGZhbHNlLCB0cmlnZ2VyZWRTdG9ybTogZmFsc2UsIGZpbmlzaGVkOiBmYWxzZSwgcmVnaW1lQ2hhbmdlZDogbnVsbCB9O1xuICAgIH1cbiAgICAvLyAxeCA9IDAuNjVzIHBlciBxdWFydGVyICh+Mi42cy95ciwgfjUycyBmdWxsIDIwLXllYXIgcnVuKSwgMnggPSAwLjMycyBwZXIgcXVhcnRlclxuICAgIGNvbnN0IHNlY1BlclF1YXJ0ZXIgPSB0aGlzLnNwZWVkID09PSAyID8gMC4zMiA6IDAuNjU7XG4gICAgdGhpcy5hY2N1bXVsYXRvclNlYyArPSBkdFNlY29uZHM7XG5cbiAgICBsZXQgYWR2YW5jZWRRdWFydGVyID0gZmFsc2U7XG4gICAgbGV0IHRyaWdnZXJlZFN0b3JtID0gZmFsc2U7XG4gICAgbGV0IGZpbmlzaGVkID0gZmFsc2U7XG4gICAgbGV0IHJlZ2ltZUNoYW5nZWQ6IFdlYXRoZXJSZWdpbWUgfCBudWxsID0gbnVsbDtcblxuICAgIHdoaWxlICh0aGlzLmFjY3VtdWxhdG9yU2VjID49IHNlY1BlclF1YXJ0ZXIgJiYgdGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiB0aGlzLmlzUGxheWluZykge1xuICAgICAgdGhpcy5hY2N1bXVsYXRvclNlYyAtPSBzZWNQZXJRdWFydGVyO1xuICAgICAgY29uc3Qgc3RlcFJlcyA9IHRoaXMuYWR2YW5jZVF1YXJ0ZXIoKTtcbiAgICAgIGlmIChzdGVwUmVzLmFkdmFuY2VkKSBhZHZhbmNlZFF1YXJ0ZXIgPSB0cnVlO1xuICAgICAgaWYgKHN0ZXBSZXMucmVnaW1lQ2hhbmdlZCkgcmVnaW1lQ2hhbmdlZCA9IHN0ZXBSZXMucmVnaW1lQ2hhbmdlZDtcbiAgICAgIGlmIChzdGVwUmVzLnRyaWdnZXJlZFN0b3JtKSB7XG4gICAgICAgIHRyaWdnZXJlZFN0b3JtID0gdHJ1ZTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgICBpZiAoc3RlcFJlcy5maW5pc2hlZCkge1xuICAgICAgICBmaW5pc2hlZCA9IHRydWU7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4geyBhZHZhbmNlZFF1YXJ0ZXIsIHRyaWdnZXJlZFN0b3JtLCBmaW5pc2hlZCwgcmVnaW1lQ2hhbmdlZCB9O1xuICB9XG5cbiAgcHVibGljIHN0ZXBPbmVZZWFyKCk6IHtcbiAgICB0cmlnZ2VyZWRTdG9ybTogYm9vbGVhbjtcbiAgICBmaW5pc2hlZDogYm9vbGVhbjtcbiAgICByZWdpbWVDaGFuZ2VkOiBXZWF0aGVyUmVnaW1lIHwgbnVsbDtcbiAgfSB7XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB9XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHtcbiAgICAgIHJldHVybiB7IHRyaWdnZXJlZFN0b3JtOiBmYWxzZSwgZmluaXNoZWQ6IGZhbHNlLCByZWdpbWVDaGFuZ2VkOiBudWxsIH07XG4gICAgfVxuICAgIGxldCB0cmlnZ2VyZWRTdG9ybSA9IGZhbHNlO1xuICAgIGxldCBmaW5pc2hlZCA9IGZhbHNlO1xuICAgIGxldCByZWdpbWVDaGFuZ2VkOiBXZWF0aGVyUmVnaW1lIHwgbnVsbCA9IG51bGw7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBRVUFSVEVSU19QRVJfWUVBUjsgaSsrKSB7XG4gICAgICBjb25zdCByZXMgPSB0aGlzLmFkdmFuY2VRdWFydGVyKCk7XG4gICAgICBpZiAocmVzLnJlZ2ltZUNoYW5nZWQpIHJlZ2ltZUNoYW5nZWQgPSByZXMucmVnaW1lQ2hhbmdlZDtcbiAgICAgIGlmIChyZXMudHJpZ2dlcmVkU3Rvcm0pIHtcbiAgICAgICAgdHJpZ2dlcmVkU3Rvcm0gPSB0cnVlO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICAgIGlmIChyZXMuZmluaXNoZWQpIHtcbiAgICAgICAgZmluaXNoZWQgPSB0cnVlO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIHsgdHJpZ2dlcmVkU3Rvcm0sIGZpbmlzaGVkLCByZWdpbWVDaGFuZ2VkIH07XG4gIH1cblxuICBwcml2YXRlIGFkdmFuY2VRdWFydGVyKCk6IHtcbiAgICBhZHZhbmNlZDogYm9vbGVhbjtcbiAgICB0cmlnZ2VyZWRTdG9ybTogYm9vbGVhbjtcbiAgICBmaW5pc2hlZDogYm9vbGVhbjtcbiAgICByZWdpbWVDaGFuZ2VkOiBXZWF0aGVyUmVnaW1lIHwgbnVsbDtcbiAgfSB7XG4gICAgaWYgKHRoaXMucXVhcnRlckluZGV4ID49IFRPVEFMX1FVQVJURVJTKSB7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgICB0aGlzLmlzUGxheWluZyA9IGZhbHNlO1xuICAgICAgcmV0dXJuIHsgYWR2YW5jZWQ6IGZhbHNlLCB0cmlnZ2VyZWRTdG9ybTogZmFsc2UsIGZpbmlzaGVkOiB0cnVlLCByZWdpbWVDaGFuZ2VkOiBudWxsIH07XG4gICAgfVxuXG4gICAgY29uc3QgcHJldlJlZ2ltZSA9XG4gICAgICB0aGlzLnF1YXJ0ZXJJbmRleCA+IDAgPyB0aGlzLnRpbWVsaW5lW3RoaXMucXVhcnRlckluZGV4IC0gMV0ucmVnaW1lIDogJ2NhbG0nO1xuICAgIGNvbnN0IHdlYXRoZXIgPSB0aGlzLnRpbWVsaW5lW3RoaXMucXVhcnRlckluZGV4XTtcbiAgICBjb25zdCBxdWFydGVybHlJbmZsYXRpb24gPSBNYXRoLnBvdygxICsgd2VhdGhlci5hbm51YWxpemVkSW5mbGF0aW9uLCAwLjI1KSAtIDE7XG4gICAgdGhpcy5jcGkgKj0gMSArIHF1YXJ0ZXJseUluZmxhdGlvbjtcblxuICAgIGNvbnN0IHN0YWdlQ2ZnID0gTElGRV9TVEFHRVNbdGhpcy5saWZlU3RhZ2VdO1xuICAgIGNvbnN0IHF1YXJ0ZXJseVJlYWxDYXNoZmxvdyA9IHN0YWdlQ2ZnLmFubnVhbENhc2hmbG93UmVhbCAvIFFVQVJURVJTX1BFUl9ZRUFSO1xuXG4gICAgLy8gQWR2YW5jZSBwbGF5ZXIgcG9ydGZvbGlvIChubyBhdXRvbWF0aWMgcmViYWxhbmNlIFx1MjAxNCBwbGF5ZXIgY29udHJvbHMgcmViYWxhbmNpbmchKVxuICAgIGNvbnN0IHBsYXllclJlcyA9IGFwcGx5UXVhcnRlclRvVHJhY2tlcihcbiAgICAgIHRoaXMucGxheWVyVHJhY2tlcixcbiAgICAgIHdlYXRoZXIsXG4gICAgICB0aGlzLmNwaSxcbiAgICAgIHF1YXJ0ZXJseVJlYWxDYXNoZmxvd1xuICAgICk7XG5cbiAgICAvLyBBZHZhbmNlIGFsbCA0IGJlbmNobWFyayBhcmNoZXR5cGVzIG92ZXIgdGhlIGV4YWN0IHNhbWUgd2VhdGhlciBxdWFydGVyXG4gICAgY29uc3QgaXNZZWFyRW5kID0gKHRoaXMucXVhcnRlckluZGV4ICsgMSkgJSBRVUFSVEVSU19QRVJfWUVBUiA9PT0gMDtcbiAgICBmb3IgKGNvbnN0IHByZXNldCBvZiBQT1JURk9MSU9fUFJFU0VUUykge1xuICAgICAgYXBwbHlRdWFydGVyVG9UcmFja2VyKFxuICAgICAgICB0aGlzLmJlbmNobWFya1RyYWNrZXJzW3ByZXNldC5pZF0sXG4gICAgICAgIHdlYXRoZXIsXG4gICAgICAgIHRoaXMuY3BpLFxuICAgICAgICBxdWFydGVybHlSZWFsQ2FzaGZsb3csXG4gICAgICAgIGlzWWVhckVuZCA/IHByZXNldC5hbGxvY2F0aW9uIDogdW5kZWZpbmVkXG4gICAgICApO1xuICAgIH1cblxuICAgIHRoaXMucXVhcnRlckluZGV4ICs9IDE7XG4gICAgY29uc3QgeWVhckZyYWN0aW9uID0gdGhpcy5xdWFydGVySW5kZXggLyBRVUFSVEVSU19QRVJfWUVBUjtcbiAgICBjb25zdCBhZ2UgPSBzdGFnZUNmZy5zdGFydEFnZSArIHllYXJGcmFjdGlvbjtcblxuICAgIHRoaXMuaGlzdG9yeS5wdXNoKHtcbiAgICAgIHF1YXJ0ZXJJbmRleDogdGhpcy5xdWFydGVySW5kZXgsXG4gICAgICB5ZWFyRnJhY3Rpb24sXG4gICAgICBhZ2UsXG4gICAgICBub21pbmFsOiBwbGF5ZXJSZXMubm9taW5hbCxcbiAgICAgIHJlYWw6IHBsYXllclJlcy5yZWFsLFxuICAgICAgY3BpOiB0aGlzLmNwaSxcbiAgICAgIHJlZ2ltZTogd2VhdGhlci5yZWdpbWUsXG4gICAgICBzdG9ybUV2ZW50OiB3ZWF0aGVyLmlzU3Rvcm1UcmlnZ2VyLFxuICAgIH0pO1xuXG4gICAgY29uc3QgcmVnaW1lQ2hhbmdlZCA9IHdlYXRoZXIucmVnaW1lICE9PSBwcmV2UmVnaW1lID8gd2VhdGhlci5yZWdpbWUgOiBudWxsO1xuXG4gICAgaWYgKHRoaXMucXVhcnRlckluZGV4ID49IFRPVEFMX1FVQVJURVJTKSB7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgICB0aGlzLmlzUGxheWluZyA9IGZhbHNlO1xuICAgICAgcmV0dXJuIHsgYWR2YW5jZWQ6IHRydWUsIHRyaWdnZXJlZFN0b3JtOiBmYWxzZSwgZmluaXNoZWQ6IHRydWUsIHJlZ2ltZUNoYW5nZWQgfTtcbiAgICB9XG5cbiAgICBpZiAod2VhdGhlci5pc1N0b3JtVHJpZ2dlcikge1xuICAgICAgdGhpcy5zY3JlZW4gPSAnc3Rvcm0nO1xuICAgICAgdGhpcy5pc1BsYXlpbmcgPSBmYWxzZTtcbiAgICAgIHJldHVybiB7IGFkdmFuY2VkOiB0cnVlLCB0cmlnZ2VyZWRTdG9ybTogdHJ1ZSwgZmluaXNoZWQ6IGZhbHNlLCByZWdpbWVDaGFuZ2VkIH07XG4gICAgfVxuXG4gICAgcmV0dXJuIHsgYWR2YW5jZWQ6IHRydWUsIHRyaWdnZXJlZFN0b3JtOiBmYWxzZSwgZmluaXNoZWQ6IGZhbHNlLCByZWdpbWVDaGFuZ2VkIH07XG4gIH1cblxuICBwdWJsaWMgcmVzb2x2ZVN0b3JtKGNob2ljZTogU3Rvcm1EZWNpc2lvblR5cGUpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdzdG9ybScpIHJldHVybjtcblxuICAgIGNvbnN0IGxhc3RJZHggPSBNYXRoLm1heCgwLCB0aGlzLnF1YXJ0ZXJJbmRleCAtIDEpO1xuICAgIGNvbnN0IHdlYXRoZXIgPSB0aGlzLnRpbWVsaW5lW2xhc3RJZHhdO1xuICAgIGNvbnN0IHN0YWdlQ2ZnID0gTElGRV9TVEFHRVNbdGhpcy5saWZlU3RhZ2VdO1xuICAgIGNvbnN0IGN1cnJlbnRBZ2UgPSBNYXRoLmZsb29yKHN0YWdlQ2ZnLnN0YXJ0QWdlICsgdGhpcy5xdWFydGVySW5kZXggLyBRVUFSVEVSU19QRVJfWUVBUik7XG4gICAgY29uc3QgY3VycmVudFJlYWwgPSB0b3RhbE5vbWluYWwodGhpcy5wbGF5ZXJUcmFja2VyLmhvbGRpbmdzKSAvIHRoaXMuY3BpO1xuXG4gICAgaWYgKGNob2ljZSA9PT0gJ3BhbmljX3NlbGwnKSB7XG4gICAgICB0aGlzLnBhbmljU29sZENvdW50ICs9IDE7XG4gICAgICBjb25zdCBjYXNoT25seTogQWxsb2NhdGlvbiA9IHsgY2FzaDogMTAwLCBzaW5nbGVTdG9jazogMCwgYm9uZHM6IDAsIGluZGV4RnVuZDogMCB9O1xuICAgICAgdGhpcy5zZXRUYXJnZXRBbGxvY2F0aW9uKGNhc2hPbmx5LCB0cnVlKTtcbiAgICB9IGVsc2UgaWYgKGNob2ljZSA9PT0gJ3JlYmFsYW5jZScpIHtcbiAgICAgIHRoaXMucmViYWxhbmNlZENvdW50ICs9IDE7XG4gICAgICAvLyBJZiBwbGF5ZXIgd2FzIDEwMCUgY2FzaCwgcmViYWxhbmNpbmcgc2hpZnRzIGludG8gYSBkaXNjaXBsaW5lZCBkaXZlcnNpZmllZCBtaXg7IG90aGVyd2lzZSBiYWNrIHRvIHRhcmdldEFsbG9jYXRpb25cbiAgICAgIGlmICh0aGlzLnRhcmdldEFsbG9jYXRpb24uY2FzaCA+PSA5NSkge1xuICAgICAgICB0aGlzLnNldFRhcmdldEFsbG9jYXRpb24oUE9SVEZPTElPX1BSRVNFVFNbM10uYWxsb2NhdGlvbiwgdHJ1ZSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnNldFRhcmdldEFsbG9jYXRpb24odGhpcy50YXJnZXRBbGxvY2F0aW9uLCB0cnVlKTtcbiAgICAgIH1cbiAgICB9XG4gICAgLy8gJ3JpZGVfb3V0JyBsZWF2ZXMgZHJpZnRlZCBob2xkaW5ncyB1bnRvdWNoZWRcblxuICAgIGNvbnN0IGxhc3RQb2ludCA9IHRoaXMuaGlzdG9yeVt0aGlzLmhpc3RvcnkubGVuZ3RoIC0gMV07XG4gICAgaWYgKGxhc3RQb2ludCkge1xuICAgICAgbGFzdFBvaW50LmRlY2lzaW9uID0gY2hvaWNlO1xuICAgIH1cblxuICAgIHRoaXMuZGVjaXNpb25zLnB1c2goe1xuICAgICAgeWVhcjogd2VhdGhlci55ZWFyLFxuICAgICAgYWdlOiBjdXJyZW50QWdlLFxuICAgICAgc3Rvcm1UaXRsZTogd2VhdGhlci5zdG9ybVRpdGxlID8/IHdlYXRoZXIuaGVhZGxpbmUsXG4gICAgICBjaG9pY2UsXG4gICAgICByZWFsVmFsdWVBdERlY2lzaW9uOiBjdXJyZW50UmVhbCxcbiAgICB9KTtcblxuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMuaXNQbGF5aW5nID0gdHJ1ZTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRTbmFwc2hvdCgpOiBTaW11bGF0aW9uU25hcHNob3Qge1xuICAgIGNvbnN0IHN0YWdlQ2ZnID0gTElGRV9TVEFHRVNbdGhpcy5saWZlU3RhZ2VdO1xuICAgIGNvbnN0IGN1cnJlbnRJZHggPSBjbGFtcCh0aGlzLnF1YXJ0ZXJJbmRleCA9PT0gMCA/IDAgOiB0aGlzLnF1YXJ0ZXJJbmRleCAtIDEsIDAsIFRPVEFMX1FVQVJURVJTIC0gMSk7XG4gICAgY29uc3QgY3VycmVudFdlYXRoZXIgPSB0aGlzLnRpbWVsaW5lW2N1cnJlbnRJZHhdO1xuICAgIGNvbnN0IG5vbSA9IHRvdGFsTm9taW5hbCh0aGlzLnBsYXllclRyYWNrZXIuaG9sZGluZ3MpO1xuICAgIGNvbnN0IHJlYWwgPSBub20gLyB0aGlzLmNwaTtcbiAgICBjb25zdCByZWFsUmV0dXJuUGN0ID0gKChyZWFsIC0gU1RBUlRJTkdfQ0FQSVRBTCkgLyBTVEFSVElOR19DQVBJVEFMKSAqIDEwMDtcbiAgICBjb25zdCBjdXJyZW50QWxsb2MgPSBhbGxvY2F0aW9uRnJvbUhvbGRpbmdzKHRoaXMucGxheWVyVHJhY2tlci5ob2xkaW5ncyk7XG5cbiAgICBjb25zdCBiZW5jaG1hcmtzOiBCZW5jaG1hcmtSZXN1bHRbXSA9IFBPUlRGT0xJT19QUkVTRVRTLm1hcCgocHJlc2V0KSA9PiB7XG4gICAgICBjb25zdCB0ciA9IHRoaXMuYmVuY2htYXJrVHJhY2tlcnNbcHJlc2V0LmlkXTtcbiAgICAgIGNvbnN0IGJOb20gPSB0b3RhbE5vbWluYWwodHIuaG9sZGluZ3MpO1xuICAgICAgY29uc3QgYlJlYWwgPSBiTm9tIC8gdGhpcy5jcGk7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBwcmVzZXRJZDogcHJlc2V0LmlkLFxuICAgICAgICBuYW1lOiBwcmVzZXQubmFtZSxcbiAgICAgICAgY29sb3I6IHByZXNldC5jb2xvcixcbiAgICAgICAgZmluYWxOb21pbmFsOiBiTm9tLFxuICAgICAgICBmaW5hbFJlYWw6IGJSZWFsLFxuICAgICAgICByZWFsUmV0dXJuUGN0OiAoKGJSZWFsIC0gU1RBUlRJTkdfQ0FQSVRBTCkgLyBTVEFSVElOR19DQVBJVEFMKSAqIDEwMCxcbiAgICAgICAgbWF4RHJhd2Rvd25QY3Q6IHRyLm1heERyYXdkb3duUGN0LFxuICAgICAgfTtcbiAgICB9KTtcblxuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgbGlmZVN0YWdlOiB0aGlzLmxpZmVTdGFnZSxcbiAgICAgIHN0YXJ0QWdlOiBzdGFnZUNmZy5zdGFydEFnZSxcbiAgICAgIGN1cnJlbnRBZ2U6IHN0YWdlQ2ZnLnN0YXJ0QWdlICsgdGhpcy5xdWFydGVySW5kZXggLyBRVUFSVEVSU19QRVJfWUVBUixcbiAgICAgIHF1YXJ0ZXJJbmRleDogdGhpcy5xdWFydGVySW5kZXgsXG4gICAgICB0b3RhbFF1YXJ0ZXJzOiBUT1RBTF9RVUFSVEVSUyxcbiAgICAgIHllYXI6IE1hdGgubWluKFRPVEFMX1lFQVJTLCBNYXRoLmZsb29yKHRoaXMucXVhcnRlckluZGV4IC8gUVVBUlRFUlNfUEVSX1lFQVIpKSxcbiAgICAgIGlzUGxheWluZzogdGhpcy5pc1BsYXlpbmcsXG4gICAgICBzcGVlZDogdGhpcy5zcGVlZCxcbiAgICAgIHN0YXJ0aW5nQ2FwaXRhbDogU1RBUlRJTkdfQ0FQSVRBTCxcbiAgICAgIG5vbWluYWxWYWx1ZTogbm9tLFxuICAgICAgcmVhbFZhbHVlOiByZWFsLFxuICAgICAgcmVhbFJldHVyblBjdCxcbiAgICAgIGNwaTogdGhpcy5jcGksXG4gICAgICBjdW11bGF0aXZlSW5mbGF0aW9uUGN0OiAodGhpcy5jcGkgLSAxKSAqIDEwMCxcbiAgICAgIGFubnVhbGl6ZWRJbmZsYXRpb25QY3Q6IGN1cnJlbnRXZWF0aGVyLmFubnVhbGl6ZWRJbmZsYXRpb24gKiAxMDAsXG4gICAgICBtYXhEcmF3ZG93blBjdDogdGhpcy5wbGF5ZXJUcmFja2VyLm1heERyYXdkb3duUGN0LFxuICAgICAgcGVha1JlYWxWYWx1ZTogdGhpcy5wbGF5ZXJUcmFja2VyLnBlYWtSZWFsLFxuICAgICAgY3VycmVudEFsbG9jYXRpb246IGN1cnJlbnRBbGxvYyxcbiAgICAgIHRhcmdldEFsbG9jYXRpb246IGNsb25lQWxsb2NhdGlvbih0aGlzLnRhcmdldEFsbG9jYXRpb24pLFxuICAgICAgYWN0aXZlUHJlc2V0SWQ6IG1hdGNoUHJlc2V0SWQodGhpcy50YXJnZXRBbGxvY2F0aW9uKSxcbiAgICAgIGN1cnJlbnRXZWF0aGVyLFxuICAgICAgaGlzdG9yeTogdGhpcy5oaXN0b3J5LFxuICAgICAgZGVjaXNpb25zOiB0aGlzLmRlY2lzaW9ucyxcbiAgICAgIHBhbmljU29sZENvdW50OiB0aGlzLnBhbmljU29sZENvdW50LFxuICAgICAgcmViYWxhbmNlZENvdW50OiB0aGlzLnJlYmFsYW5jZWRDb3VudCxcbiAgICAgIGJlbmNobWFya3MsXG4gICAgICBzZWVkOiB0aGlzLnNlZWQsXG4gICAgfTtcbiAgfVxufVxuIiwgImltcG9ydCB7IFJFR0lNRV9NRVRBLCBTVEFSVElOR19DQVBJVEFMLCBUT1RBTF9ZRUFSUyB9IGZyb20gJy4vc2ltdWxhdGlvbic7XG5pbXBvcnQgdHlwZSB7IEhpc3RvcnlQb2ludCwgU2ltdWxhdGlvblNuYXBzaG90LCBXZWF0aGVyUmVnaW1lIH0gZnJvbSAnLi90eXBlcyc7XG5cbmZ1bmN0aW9uIGZvcm1hdE1vbmV5U2hvcnQodjogbnVtYmVyKTogc3RyaW5nIHtcbiAgaWYgKHYgPj0gMV8wMDBfMDAwKSByZXR1cm4gYCQkeyh2IC8gMV8wMDBfMDAwKS50b0ZpeGVkKDIpfU1gO1xuICBpZiAodiA+PSAxMDAwKSByZXR1cm4gYCQke01hdGgucm91bmQodiAvIDEwMDApfWtgO1xuICByZXR1cm4gYCQke01hdGgucm91bmQodil9YDtcbn1cblxuZnVuY3Rpb24gZm9ybWF0TW9uZXlGdWxsKHY6IG51bWJlcik6IHN0cmluZyB7XG4gIHJldHVybiBgJCR7TWF0aC5yb3VuZCh2KS50b0xvY2FsZVN0cmluZygnZW4tVVMnKX1gO1xufVxuXG5leHBvcnQgY2xhc3MgRHVhbExpbmVDaGFydFJlbmRlcmVyIHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIHdpZHRoID0gNjQwO1xuICBwcml2YXRlIGhlaWdodCA9IDI4MDtcbiAgcHJpdmF0ZSBob3ZlckluZGV4OiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBsYXN0U25hcHNob3Q6IFNpbXVsYXRpb25TbmFwc2hvdCB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCdDb3VsZCBub3QgaW5pdGlhbGl6ZSAyRCBjb250ZXh0IGZvciBjaGFydCBjYW52YXMnKTtcbiAgICB0aGlzLmN0eCA9IGN0eDtcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgdGhpcy5vblBvaW50ZXJNb3ZlKTtcbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIHRoaXMub25Qb2ludGVyTW92ZSk7XG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmxlYXZlJywgdGhpcy5vblBvaW50ZXJMZWF2ZSk7XG4gIH1cblxuICBwdWJsaWMgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNhbnZhcy5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIHRoaXMub25Qb2ludGVyTW92ZSk7XG4gICAgdGhpcy5jYW52YXMucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCB0aGlzLm9uUG9pbnRlck1vdmUpO1xuICAgIHRoaXMuY2FudmFzLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJsZWF2ZScsIHRoaXMub25Qb2ludGVyTGVhdmUpO1xuICB9XG5cbiAgcHJpdmF0ZSBvblBvaW50ZXJNb3ZlID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4ge1xuICAgIGlmICghdGhpcy5sYXN0U25hcHNob3QgfHwgdGhpcy5sYXN0U25hcHNob3QuaGlzdG9yeS5sZW5ndGggPCAyKSByZXR1cm47XG4gICAgY29uc3QgcmVjdCA9IHRoaXMuY2FudmFzLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IHggPSBlLmNsaWVudFggLSByZWN0LmxlZnQ7XG4gICAgY29uc3QgcGFkTCA9IDU2O1xuICAgIGNvbnN0IHBhZFIgPSAzNDtcbiAgICBjb25zdCBwbG90VyA9IE1hdGgubWF4KDEwLCByZWN0LndpZHRoIC0gcGFkTCAtIHBhZFIpO1xuICAgIGNvbnN0IGZyYWMgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCAoeCAtIHBhZEwpIC8gcGxvdFcpKTtcbiAgICBjb25zdCB0YXJnZXRZZWFyID0gZnJhYyAqIFRPVEFMX1lFQVJTO1xuXG4gICAgbGV0IGJlc3RJZHggPSAwO1xuICAgIGxldCBiZXN0RGlzdCA9IEluZmluaXR5O1xuICAgIGNvbnN0IGhpc3QgPSB0aGlzLmxhc3RTbmFwc2hvdC5oaXN0b3J5O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgaGlzdC5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgZCA9IE1hdGguYWJzKGhpc3RbaV0ueWVhckZyYWN0aW9uIC0gdGFyZ2V0WWVhcik7XG4gICAgICBpZiAoZCA8IGJlc3REaXN0KSB7XG4gICAgICAgIGJlc3REaXN0ID0gZDtcbiAgICAgICAgYmVzdElkeCA9IGk7XG4gICAgICB9XG4gICAgfVxuICAgIHRoaXMuaG92ZXJJbmRleCA9IGJlc3RJZHg7XG4gICAgdGhpcy5yZW5kZXIodGhpcy5sYXN0U25hcHNob3QpO1xuICB9O1xuXG4gIHByaXZhdGUgb25Qb2ludGVyTGVhdmUgPSAoKTogdm9pZCA9PiB7XG4gICAgaWYgKHRoaXMuaG92ZXJJbmRleCAhPT0gbnVsbCkge1xuICAgICAgdGhpcy5ob3ZlckluZGV4ID0gbnVsbDtcbiAgICAgIGlmICh0aGlzLmxhc3RTbmFwc2hvdCkgdGhpcy5yZW5kZXIodGhpcy5sYXN0U25hcHNob3QpO1xuICAgIH1cbiAgfTtcblxuICBwdWJsaWMgcmVzaXplKCk6IHZvaWQge1xuICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCB3ID0gTWF0aC5tYXgoMjIwLCBNYXRoLmZsb29yKHJlY3Qud2lkdGgpKTtcbiAgICBjb25zdCBoID0gTWF0aC5tYXgoMTQwLCBNYXRoLmZsb29yKHJlY3QuaGVpZ2h0KSk7XG4gICAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgdGhpcy53aWR0aCA9IHc7XG4gICAgdGhpcy5oZWlnaHQgPSBoO1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5yb3VuZCh3ICogZHByKTtcbiAgICB0aGlzLmNhbnZhcy5oZWlnaHQgPSBNYXRoLnJvdW5kKGggKiBkcHIpO1xuICAgIHRoaXMuY3R4LnNldFRyYW5zZm9ybShkcHIsIDAsIDAsIGRwciwgMCwgMCk7XG4gICAgaWYgKHRoaXMubGFzdFNuYXBzaG90KSB7XG4gICAgICB0aGlzLnJlbmRlcih0aGlzLmxhc3RTbmFwc2hvdCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHJlbmRlcihzbmFwOiBTaW11bGF0aW9uU25hcHNob3QpOiB2b2lkIHtcbiAgICB0aGlzLmxhc3RTbmFwc2hvdCA9IHNuYXA7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgdyA9IHRoaXMud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuaGVpZ2h0O1xuICAgIGNvbnN0IGhpc3QgPSBzbmFwLmhpc3Rvcnk7XG5cbiAgICBjdHguY2xlYXJSZWN0KDAsIDAsIHcsIGgpO1xuXG4gICAgY29uc3QgcGFkTCA9IDU2O1xuICAgIGNvbnN0IHBhZFIgPSAzNDtcbiAgICBjb25zdCBwYWRUID0gMTg7XG4gICAgY29uc3QgcGFkQiA9IDMwO1xuICAgIGNvbnN0IHBsb3RXID0gTWF0aC5tYXgoNDAsIHcgLSBwYWRMIC0gcGFkUik7XG4gICAgY29uc3QgcGxvdEggPSBNYXRoLm1heCg0MCwgaCAtIHBhZFQgLSBwYWRCKTtcblxuICAgIC8vIERldGVybWluZSBZLWF4aXMgYm91bmRzIGR5bmFtaWNhbGx5IHdpdGggY2xlYW4gZmxvb3IvY2VpbGluZ1xuICAgIGxldCBtYXhWYWwgPSBTVEFSVElOR19DQVBJVEFMICogMS40NTtcbiAgICBsZXQgbWluVmFsID0gU1RBUlRJTkdfQ0FQSVRBTCAqIDAuNDtcbiAgICBmb3IgKGNvbnN0IHB0IG9mIGhpc3QpIHtcbiAgICAgIGlmIChwdC5ub21pbmFsID4gbWF4VmFsKSBtYXhWYWwgPSBwdC5ub21pbmFsO1xuICAgICAgaWYgKHB0LnJlYWwgPiBtYXhWYWwpIG1heFZhbCA9IHB0LnJlYWw7XG4gICAgICBpZiAocHQucmVhbCA8IG1pblZhbCkgbWluVmFsID0gcHQucmVhbDtcbiAgICAgIGlmIChwdC5ub21pbmFsIDwgbWluVmFsKSBtaW5WYWwgPSBwdC5ub21pbmFsO1xuICAgIH1cbiAgICBtYXhWYWwgPSBNYXRoLmNlaWwoKG1heFZhbCAqIDEuMSkgLyAyNTAwMCkgKiAyNTAwMDtcbiAgICBtaW5WYWwgPSBNYXRoLm1heCgwLCBNYXRoLmZsb29yKChtaW5WYWwgKiAwLjg1KSAvIDI1MDAwKSAqIDI1MDAwKTtcbiAgICBjb25zdCBzcGFuWSA9IE1hdGgubWF4KDI1MDAwLCBtYXhWYWwgLSBtaW5WYWwpO1xuXG4gICAgY29uc3QgeEZvclllYXIgPSAoeXI6IG51bWJlcikgPT4gcGFkTCArICh5ciAvIFRPVEFMX1lFQVJTKSAqIHBsb3RXO1xuICAgIGNvbnN0IHlGb3JWYWwgPSAodmFsOiBudW1iZXIpID0+IHBhZFQgKyBwbG90SCAtICgodmFsIC0gbWluVmFsKSAvIHNwYW5ZKSAqIHBsb3RIO1xuXG4gICAgLy8gMS4gU2hhZGVkIHdlYXRoZXIgcmVnaW1lIGJhbmRzIGFsb25nIGVsYXBzZWQgdGltZWxpbmVcbiAgICBpZiAoaGlzdC5sZW5ndGggPiAxKSB7XG4gICAgICBsZXQgc2VnU3RhcnQgPSAwO1xuICAgICAgZm9yIChsZXQgaSA9IDE7IGkgPD0gaGlzdC5sZW5ndGg7IGkrKykge1xuICAgICAgICBjb25zdCBjdXJSZWdpbWU6IFdlYXRoZXJSZWdpbWUgfCBudWxsID0gaSA8IGhpc3QubGVuZ3RoID8gaGlzdFtpXS5yZWdpbWUgOiBudWxsO1xuICAgICAgICBpZiAoY3VyUmVnaW1lICE9PSBoaXN0W3NlZ1N0YXJ0XS5yZWdpbWUgfHwgaSA9PT0gaGlzdC5sZW5ndGgpIHtcbiAgICAgICAgICBjb25zdCByTWV0YSA9IFJFR0lNRV9NRVRBW2hpc3Rbc2VnU3RhcnRdLnJlZ2ltZV07XG4gICAgICAgICAgaWYgKGhpc3Rbc2VnU3RhcnRdLnJlZ2ltZSAhPT0gJ2NhbG0nKSB7XG4gICAgICAgICAgICBjb25zdCB4MCA9IHhGb3JZZWFyKGhpc3Rbc2VnU3RhcnRdLnllYXJGcmFjdGlvbik7XG4gICAgICAgICAgICBjb25zdCB4MSA9IHhGb3JZZWFyKGhpc3RbTWF0aC5taW4oaSwgaGlzdC5sZW5ndGggLSAxKV0ueWVhckZyYWN0aW9uKTtcbiAgICAgICAgICAgIGN0eC5maWxsU3R5bGUgPSByTWV0YS5iZztcbiAgICAgICAgICAgIGN0eC5maWxsUmVjdCh4MCwgcGFkVCwgTWF0aC5tYXgoMSwgeDEgLSB4MCksIHBsb3RIKTtcbiAgICAgICAgICB9XG4gICAgICAgICAgc2VnU3RhcnQgPSBpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gMi4gSG9yaXpvbnRhbCBncmlkIGxpbmVzICYgWSBsYWJlbHNcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5mb250ID0gJzcwMCAxMXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjb25zdCBncmlkU3RlcHMgPSA0O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDw9IGdyaWRTdGVwczsgaSsrKSB7XG4gICAgICBjb25zdCB2YWwgPSBtaW5WYWwgKyAoc3BhblkgKiBpKSAvIGdyaWRTdGVwcztcbiAgICAgIGNvbnN0IHkgPSB5Rm9yVmFsKHZhbCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjE0KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8ocGFkTCwgeSk7XG4gICAgICBjdHgubGluZVRvKHBhZEwgKyBwbG90VywgeSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxODYsIDIwNiwgMjMyLCAwLjc4KSc7XG4gICAgICBjdHguZmlsbFRleHQoZm9ybWF0TW9uZXlTaG9ydCh2YWwpLCBwYWRMIC0gOCwgeSk7XG4gICAgfVxuXG4gICAgLy8gMy4gJDEwMGsgU3RhcnRpbmcgUHVyY2hhc2luZyBQb3dlciBiYXNlbGluZVxuICAgIGNvbnN0IGJhc2VMaW5lWSA9IHlGb3JWYWwoU1RBUlRJTkdfQ0FQSVRBTCk7XG4gICAgaWYgKGJhc2VMaW5lWSA+PSBwYWRUICYmIGJhc2VMaW5lWSA8PSBwYWRUICsgcGxvdEgpIHtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goWzQsIDRdKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1MCwgMjA0LCAyMSwgMC40MiknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuMjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8ocGFkTCwgYmFzZUxpbmVZKTtcbiAgICAgIGN0eC5saW5lVG8ocGFkTCArIHBsb3RXLCBiYXNlTGluZVkpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDI1MCwgMjA0LCAyMSwgMC44KSc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHguZmlsbFRleHQoJ1llYXIgMCAoJDEwMGspJywgcGFkTCArIDYsIGJhc2VMaW5lWSAtIDgpO1xuICAgIH1cblxuICAgIC8vIDQuIFgtYXhpcyBsYWJlbHMgKFllYXJzICYgQWdlcylcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICd0b3AnO1xuICAgIGN0eC5mb250ID0gJzcwMCAxMXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGZvciAobGV0IHlyID0gMDsgeXIgPD0gVE9UQUxfWUVBUlM7IHlyICs9IDUpIHtcbiAgICAgIGNvbnN0IHggPSB4Rm9yWWVhcih5cik7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjEyKSc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHgsIHBhZFQpO1xuICAgICAgY3R4LmxpbmVUbyh4LCBwYWRUICsgcGxvdEgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTg2LCAyMDYsIDIzMiwgMC43OCknO1xuICAgICAgY29uc3QgYWdlTGFiZWwgPSBzbmFwLnN0YXJ0QWdlICsgeXI7XG4gICAgICBjdHguZmlsbFRleHQoYFkke3lyfSAoJHthZ2VMYWJlbH0pYCwgeCwgcGFkVCArIHBsb3RIICsgOCk7XG4gICAgfVxuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICBpZiAoaGlzdC5sZW5ndGggPCAxKSByZXR1cm47XG5cbiAgICAvLyA1LiBTaGFkZWQgXCJJbmZsYXRpb24gRXJvc2lvbiBHYXBcIiBiZXR3ZWVuIE5vbWluYWwgYW5kIFJlYWwgbGluZXNcbiAgICBpZiAoaGlzdC5sZW5ndGggPiAxKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBoaXN0Lmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHggPSB4Rm9yWWVhcihoaXN0W2ldLnllYXJGcmFjdGlvbik7XG4gICAgICAgIGNvbnN0IHkgPSB5Rm9yVmFsKGhpc3RbaV0ubm9taW5hbCk7XG4gICAgICAgIGlmIChpID09PSAwKSBjdHgubW92ZVRvKHgsIHkpO1xuICAgICAgICBlbHNlIGN0eC5saW5lVG8oeCwgeSk7XG4gICAgICB9XG4gICAgICBmb3IgKGxldCBpID0gaGlzdC5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgICBjb25zdCB4ID0geEZvclllYXIoaGlzdFtpXS55ZWFyRnJhY3Rpb24pO1xuICAgICAgICBjb25zdCB5ID0geUZvclZhbChoaXN0W2ldLnJlYWwpO1xuICAgICAgICBjdHgubGluZVRvKHgsIHkpO1xuICAgICAgfVxuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDI0NSwgMTU4LCAxMSwgMC4xMyknO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gNi4gTm9taW5hbCBWYWx1ZSBsaW5lIChkYXNoZWQgc2t5LXNpbHZlcilcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbNiwgNF0pO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE0OCwgMTk3LCAyNTUsIDAuODUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgaGlzdC5mb3JFYWNoKChwdCwgaWR4KSA9PiB7XG4gICAgICBjb25zdCB4ID0geEZvclllYXIocHQueWVhckZyYWN0aW9uKTtcbiAgICAgIGNvbnN0IHkgPSB5Rm9yVmFsKHB0Lm5vbWluYWwpO1xuICAgICAgaWYgKGlkeCA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgIGVsc2UgY3R4LmxpbmVUbyh4LCB5KTtcbiAgICB9KTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIDcuIEluZmxhdGlvbi1BZGp1c3RlZCBQdXJjaGFzaW5nIFBvd2VyIChSZWFsKSBnbG93aW5nIHByaW1hcnkgbGluZVxuICAgIGN0eC5zYXZlKCk7XG4gICAgY29uc3QgbGFzdFB0ID0gaGlzdFtoaXN0Lmxlbmd0aCAtIDFdO1xuICAgIGNvbnN0IGlzVXAgPSBsYXN0UHQucmVhbCA+PSBTVEFSVElOR19DQVBJVEFMO1xuICAgIGNvbnN0IHJlYWxTdHJva2UgPSBpc1VwID8gJyMxMGI5ODEnIDogJyNmNDNmNWUnO1xuICAgIGNvbnN0IHJlYWxHbG93ID0gaXNVcCA/ICdyZ2JhKDE2LCAxODUsIDEyOSwgMC41NSknIDogJ3JnYmEoMjQ0LCA2MywgOTQsIDAuNTUpJztcblxuICAgIC8vIEFyZWEgZmlsbCB1bmRlciBSZWFsIGxpbmVcbiAgICBpZiAoaGlzdC5sZW5ndGggPiAxKSB7XG4gICAgICBjb25zdCBhcmVhR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCBwYWRULCAwLCBwYWRUICsgcGxvdEgpO1xuICAgICAgYXJlYUdyYWQuYWRkQ29sb3JTdG9wKDAsIGlzVXAgPyAncmdiYSgxNiwgMTg1LCAxMjksIDAuMjQpJyA6ICdyZ2JhKDI0NCwgNjMsIDk0LCAwLjIyKScpO1xuICAgICAgYXJlYUdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDcsIDE1LCAyOCwgMC4wKScpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgaGlzdC5mb3JFYWNoKChwdCwgaWR4KSA9PiB7XG4gICAgICAgIGNvbnN0IHggPSB4Rm9yWWVhcihwdC55ZWFyRnJhY3Rpb24pO1xuICAgICAgICBjb25zdCB5ID0geUZvclZhbChwdC5yZWFsKTtcbiAgICAgICAgaWYgKGlkeCA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgICAgZWxzZSBjdHgubGluZVRvKHgsIHkpO1xuICAgICAgfSk7XG4gICAgICBjdHgubGluZVRvKHhGb3JZZWFyKGxhc3RQdC55ZWFyRnJhY3Rpb24pLCBwYWRUICsgcGxvdEgpO1xuICAgICAgY3R4LmxpbmVUbyh4Rm9yWWVhcihoaXN0WzBdLnllYXJGcmFjdGlvbiksIHBhZFQgKyBwbG90SCk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYXJlYUdyYWQ7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH1cblxuICAgIGN0eC5zdHJva2VTdHlsZSA9IHJlYWxTdHJva2U7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDM7XG4gICAgY3R4LnNoYWRvd0NvbG9yID0gcmVhbEdsb3c7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSAxMjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgaGlzdC5mb3JFYWNoKChwdCwgaWR4KSA9PiB7XG4gICAgICBjb25zdCB4ID0geEZvclllYXIocHQueWVhckZyYWN0aW9uKTtcbiAgICAgIGNvbnN0IHkgPSB5Rm9yVmFsKHB0LnJlYWwpO1xuICAgICAgaWYgKGlkeCA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgIGVsc2UgY3R4LmxpbmVUbyh4LCB5KTtcbiAgICB9KTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIDguIFN0b3JtICYgZGVjaXNpb24gbWFya2Vyc1xuICAgIGZvciAoY29uc3QgcHQgb2YgaGlzdCkge1xuICAgICAgaWYgKHB0LmRlY2lzaW9uIHx8IHB0LnN0b3JtRXZlbnQpIHtcbiAgICAgICAgY29uc3QgeCA9IHhGb3JZZWFyKHB0LnllYXJGcmFjdGlvbik7XG4gICAgICAgIGNvbnN0IHkgPSB5Rm9yVmFsKHB0LnJlYWwpO1xuICAgICAgICBjdHguc2F2ZSgpO1xuICAgICAgICBsZXQgZG90Q29sb3IgPSAnI2Y0M2Y1ZSc7XG4gICAgICAgIGlmIChwdC5kZWNpc2lvbiA9PT0gJ3JlYmFsYW5jZScpIGRvdENvbG9yID0gJyMxMGI5ODEnO1xuICAgICAgICBlbHNlIGlmIChwdC5kZWNpc2lvbiA9PT0gJ3JpZGVfb3V0JykgZG90Q29sb3IgPSAnIzM4YmRmOCc7XG4gICAgICAgIGVsc2UgaWYgKHB0LmRlY2lzaW9uID09PSAncGFuaWNfc2VsbCcpIGRvdENvbG9yID0gJyNmNTllMGInO1xuXG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBkb3RDb2xvcjtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMwNzExMWYnO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKHgsIHksIDUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDkuIExpdmUgZ2xvd2luZyBlbmRwb2ludCBiZWFjb25cbiAgICBjb25zdCBlbmRYID0geEZvclllYXIobGFzdFB0LnllYXJGcmFjdGlvbik7XG4gICAgY29uc3QgZW5kWSA9IHlGb3JWYWwobGFzdFB0LnJlYWwpO1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHJlYWxTdHJva2U7XG4gICAgY3R4LnNoYWRvd0NvbG9yID0gcmVhbEdsb3c7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSAxNDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhlbmRYLCBlbmRZLCA0LjUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyAxMC4gSW50ZXJhY3RpdmUgSG92ZXIgLyBUYXAgVG9vbHRpcFxuICAgIGlmICh0aGlzLmhvdmVySW5kZXggIT09IG51bGwgJiYgaGlzdFt0aGlzLmhvdmVySW5kZXhdKSB7XG4gICAgICB0aGlzLmRyYXdUb29sdGlwKGN0eCwgaGlzdFt0aGlzLmhvdmVySW5kZXhdLCB4Rm9yWWVhciwgeUZvclZhbCwgcGFkVCwgcGxvdEgsIHcpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1Rvb2x0aXAoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgcHQ6IEhpc3RvcnlQb2ludCxcbiAgICB4Rm9yWWVhcjogKHlyOiBudW1iZXIpID0+IG51bWJlcixcbiAgICB5Rm9yVmFsOiAodjogbnVtYmVyKSA9PiBudW1iZXIsXG4gICAgcGFkVDogbnVtYmVyLFxuICAgIHBsb3RIOiBudW1iZXIsXG4gICAgY2FudmFzVzogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHggPSB4Rm9yWWVhcihwdC55ZWFyRnJhY3Rpb24pO1xuICAgIGNvbnN0IHlSZWFsID0geUZvclZhbChwdC5yZWFsKTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjI2LCAyMzIsIDI0MCwgMC4zOCknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHgsIHBhZFQpO1xuICAgIGN0eC5saW5lVG8oeCwgcGFkVCArIHBsb3RIKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJyNmZmZmZmYnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHgsIHlSZWFsLCA0LjUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgY29uc3QgYm94VyA9IDE2NjtcbiAgICBjb25zdCBib3hIID0gNjY7XG4gICAgY29uc3QgYnggPSB4ICsgMTIgKyBib3hXID4gY2FudmFzVyA/IHggLSBib3hXIC0gMTIgOiB4ICsgMTI7XG4gICAgY29uc3QgYnkgPSBNYXRoLm1heChwYWRUICsgNCwgTWF0aC5taW4ocGFkVCArIHBsb3RIIC0gYm94SCAtIDQsIHlSZWFsIC0gYm94SCAvIDIpKTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg3LCAxNywgMzEsIDAuOTQpJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjQ1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QoYngsIGJ5LCBib3hXLCBib3hILCA4KTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIGN0eC5mb250ID0gJzcwMCAxMXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICd0b3AnO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI2UyZThmMCc7XG4gICAgY3R4LmZpbGxUZXh0KGBZciAke3B0LnllYXJGcmFjdGlvbi50b0ZpeGVkKDEpfSBcdTAwQjcgQWdlICR7TWF0aC5mbG9vcihwdC5hZ2UpfWAsIGJ4ICsgMTAsIGJ5ICsgOCk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJyMzNGQzOTknO1xuICAgIGN0eC5maWxsVGV4dChgUmVhbDogJHtmb3JtYXRNb25leUZ1bGwocHQucmVhbCl9YCwgYnggKyAxMCwgYnkgKyAyNyk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJyM5M2M1ZmQnO1xuICAgIGN0eC5maWxsVGV4dChgTm9tOiAgJHtmb3JtYXRNb25leUZ1bGwocHQubm9taW5hbCl9YCwgYnggKyAxMCwgYnkgKyA0NCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxufVxuIiwgImltcG9ydCB7IEFTU0VUX0tFWVMsIEFTU0VUX01FVEEgfSBmcm9tICcuL3NpbXVsYXRpb24nO1xuaW1wb3J0IHR5cGUgeyBBbGxvY2F0aW9uLCBBc3NldEtleSB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgY2xhc3MgUGllQ2hhcnRSZW5kZXJlciB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSBzaXplID0gMTQ4O1xuICBwcml2YXRlIGhpZ2hsaWdodGVkOiBBc3NldEtleSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGxhc3RBbGxvY2F0aW9uOiBBbGxvY2F0aW9uIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgIGlmICghY3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0NvdWxkIG5vdCBpbml0aWFsaXplIDJEIGNvbnRleHQgZm9yIHBpZSBjaGFydCcpO1xuICAgIHRoaXMuY3R4ID0gY3R4O1xuICAgIHRoaXMucmVzaXplKCk7XG4gIH1cblxuICBwdWJsaWMgc2V0SGlnaGxpZ2h0KGtleTogQXNzZXRLZXkgfCBudWxsKTogdm9pZCB7XG4gICAgdGhpcy5oaWdobGlnaHRlZCA9IGtleTtcbiAgICBpZiAodGhpcy5sYXN0QWxsb2NhdGlvbikge1xuICAgICAgdGhpcy5yZW5kZXIodGhpcy5sYXN0QWxsb2NhdGlvbik7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgcyA9IE1hdGgubWF4KDk2LCBNYXRoLmZsb29yKE1hdGgubWluKHJlY3Qud2lkdGggfHwgMTQ4LCByZWN0LmhlaWdodCB8fCAxNDgpKSk7XG4gICAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgdGhpcy5zaXplID0gcztcbiAgICB0aGlzLmNhbnZhcy53aWR0aCA9IE1hdGgucm91bmQocyAqIGRwcik7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5yb3VuZChzICogZHByKTtcbiAgICB0aGlzLmN0eC5zZXRUcmFuc2Zvcm0oZHByLCAwLCAwLCBkcHIsIDAsIDApO1xuICAgIGlmICh0aGlzLmxhc3RBbGxvY2F0aW9uKSB7XG4gICAgICB0aGlzLnJlbmRlcih0aGlzLmxhc3RBbGxvY2F0aW9uKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyKGFsbG9jYXRpb246IEFsbG9jYXRpb24pOiB2b2lkIHtcbiAgICB0aGlzLmxhc3RBbGxvY2F0aW9uID0gYWxsb2NhdGlvbjtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjb25zdCBzID0gdGhpcy5zaXplO1xuICAgIGNvbnN0IGN4ID0gcyAvIDI7XG4gICAgY29uc3QgY3kgPSBzIC8gMjtcbiAgICBjb25zdCBvdXRlclIgPSBzICogMC40NTtcbiAgICBjb25zdCBpbm5lclIgPSBzICogMC4yNztcblxuICAgIGN0eC5jbGVhclJlY3QoMCwgMCwgcywgcyk7XG5cbiAgICAvLyBTdWJ0bGUgb3V0ZXIgb2JzZXJ2YXRvcnkgdGVsZW1ldHJ5IHJpbmdcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuMiknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKGN4LCBjeSwgb3V0ZXJSICsgNCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgbGV0IHN0YXJ0QW5nbGUgPSAtTWF0aC5QSSAvIDI7XG4gICAgZm9yIChjb25zdCBrZXkgb2YgQVNTRVRfS0VZUykge1xuICAgICAgY29uc3QgcGN0ID0gYWxsb2NhdGlvbltrZXldO1xuICAgICAgaWYgKHBjdCA8PSAwKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHN3ZWVwID0gKHBjdCAvIDEwMCkgKiBNYXRoLlBJICogMjtcbiAgICAgIGNvbnN0IGVuZEFuZ2xlID0gc3RhcnRBbmdsZSArIHN3ZWVwO1xuICAgICAgY29uc3QgbWV0YSA9IEFTU0VUX01FVEFba2V5XTtcbiAgICAgIGNvbnN0IGlzSGkgPSB0aGlzLmhpZ2hsaWdodGVkID09PSBrZXk7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjb25zdCByYWRpdXNCb29zdCA9IGlzSGkgPyA0IDogMDtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoY3gsIGN5LCBvdXRlclIgKyByYWRpdXNCb29zdCwgc3RhcnRBbmdsZSwgZW5kQW5nbGUpO1xuICAgICAgY3R4LmFyYyhjeCwgY3ksIGlubmVyUiwgZW5kQW5nbGUsIHN0YXJ0QW5nbGUsIHRydWUpO1xuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gbWV0YS5jb2xvcjtcbiAgICAgIGlmIChpc0hpKSB7XG4gICAgICAgIGN0eC5zaGFkb3dDb2xvciA9IG1ldGEuZ2xvdztcbiAgICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxNDtcbiAgICAgIH1cbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMDcxMTFmJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcblxuICAgICAgc3RhcnRBbmdsZSA9IGVuZEFuZ2xlO1xuICAgIH1cblxuICAgIC8vIENlbnRlciBkYXJrIG9ic2VydmF0b3J5IGNvcmVcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg3LCAxNywgMzEsIDAuOSknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKGN4LCBjeSwgaW5uZXJSIC0gMSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBEb21pbmFudCBzbGljZSBvciAxMDAlIGxhYmVsIGluIGNlbnRlclxuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgaWYgKHRoaXMuaGlnaGxpZ2h0ZWQpIHtcbiAgICAgIGNvbnN0IG0gPSBBU1NFVF9NRVRBW3RoaXMuaGlnaGxpZ2h0ZWRdO1xuICAgICAgY3R4LmZvbnQgPSAnNzAwIDE2cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHguZmlsbFN0eWxlID0gbS5jb2xvcjtcbiAgICAgIGN0eC5maWxsVGV4dChgJHthbGxvY2F0aW9uW3RoaXMuaGlnaGxpZ2h0ZWRdfSVgLCBjeCwgY3kgLSA2KTtcbiAgICAgIGN0eC5mb250ID0gJzYwMCAxMHB4IFwiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWYnO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjY2JkNWUxJztcbiAgICAgIGN0eC5maWxsVGV4dChtLnNob3J0TGFiZWwsIGN4LCBjeSArIDExKTtcbiAgICB9IGVsc2Uge1xuICAgICAgbGV0IHRvcEtleTogQXNzZXRLZXkgPSAnaW5kZXhGdW5kJztcbiAgICAgIGZvciAoY29uc3QgayBvZiBBU1NFVF9LRVlTKSB7XG4gICAgICAgIGlmIChhbGxvY2F0aW9uW2tdID4gYWxsb2NhdGlvblt0b3BLZXldKSB0b3BLZXkgPSBrO1xuICAgICAgfVxuICAgICAgY3R4LmZvbnQgPSAnNzAwIDE1cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHguZmlsbFN0eWxlID0gQVNTRVRfTUVUQVt0b3BLZXldLmNvbG9yO1xuICAgICAgY3R4LmZpbGxUZXh0KGAke2FsbG9jYXRpb25bdG9wS2V5XX0lYCwgY3gsIGN5IC0gNik7XG4gICAgICBjdHguZm9udCA9ICc2MDAgMTBweCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmJztcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2NiZDVlMSc7XG4gICAgICBjdHguZmlsbFRleHQoQVNTRVRfTUVUQVt0b3BLZXldLnNob3J0TGFiZWwsIGN4LCBjeSArIDExKTtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgV2VhdGhlclJlZ2ltZSB9IGZyb20gJy4vdHlwZXMnO1xuXG5pbnRlcmZhY2UgUmliYm9uUGFydGljbGUge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgc2l6ZTogbnVtYmVyO1xuICBhbHBoYTogbnVtYmVyO1xuICBwaGFzZTogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgUmVnaW1lUGFsZXR0ZSB7XG4gIHRpbnQ6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXTtcbiAgcmliYm9uQTogW251bWJlciwgbnVtYmVyLCBudW1iZXJdO1xuICByaWJib25COiBbbnVtYmVyLCBudW1iZXIsIG51bWJlcl07XG4gIHJpYmJvbkM6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXTtcbiAgc3BlZWQ6IG51bWJlcjtcbiAgdHVyYnVsZW5jZTogbnVtYmVyO1xufVxuXG5jb25zdCBSRUdJTUVfUEFMRVRURVM6IFJlY29yZDxXZWF0aGVyUmVnaW1lLCBSZWdpbWVQYWxldHRlPiA9IHtcbiAgY2FsbToge1xuICAgIHRpbnQ6IFsxNCwgMzQsIDU4XSxcbiAgICByaWJib25BOiBbNTYsIDE4OSwgMjQ4XSxcbiAgICByaWJib25COiBbOTksIDEwMiwgMjQxXSxcbiAgICByaWJib25DOiBbNDUsIDIxMiwgMTkxXSxcbiAgICBzcGVlZDogMC43NSxcbiAgICB0dXJidWxlbmNlOiAwLjM1LFxuICB9LFxuICBidWxsOiB7XG4gICAgdGludDogWzEwLCA0NCwgNDJdLFxuICAgIHJpYmJvbkE6IFsxNiwgMTg1LCAxMjldLFxuICAgIHJpYmJvbkI6IFs1MiwgMjExLCAxNTNdLFxuICAgIHJpYmJvbkM6IFsyNTAsIDIwNCwgMjFdLFxuICAgIHNwZWVkOiAxLjE1LFxuICAgIHR1cmJ1bGVuY2U6IDAuNDUsXG4gIH0sXG4gIGluZmxhdGlvbjoge1xuICAgIHRpbnQ6IFs1NCwgMzIsIDE0XSxcbiAgICByaWJib25BOiBbMjQ1LCAxNTgsIDExXSxcbiAgICByaWJib25COiBbMjQ5LCAxMTUsIDIyXSxcbiAgICByaWJib25DOiBbMjUzLCAyMjQsIDcxXSxcbiAgICBzcGVlZDogMS4wLFxuICAgIHR1cmJ1bGVuY2U6IDAuNyxcbiAgfSxcbiAgcmF0ZV9zaG9jazoge1xuICAgIHRpbnQ6IFsxNiwgMzYsIDY4XSxcbiAgICByaWJib25BOiBbOTYsIDE2NSwgMjUwXSxcbiAgICByaWJib25COiBbMTg2LCAyMzAsIDI1M10sXG4gICAgcmliYm9uQzogWzEyOSwgMTQwLCAyNDhdLFxuICAgIHNwZWVkOiAxLjM1LFxuICAgIHR1cmJ1bGVuY2U6IDAuODUsXG4gIH0sXG4gIGNyYXNoOiB7XG4gICAgdGludDogWzU4LCAxNCwgMjhdLFxuICAgIHJpYmJvbkE6IFsyNDQsIDYzLCA5NF0sXG4gICAgcmliYm9uQjogWzIyNSwgMjksIDcyXSxcbiAgICByaWJib25DOiBbMTY4LCA4NSwgMjQ3XSxcbiAgICBzcGVlZDogMi4wLFxuICAgIHR1cmJ1bGVuY2U6IDEuMzUsXG4gIH0sXG59O1xuXG5mdW5jdGlvbiBsZXJwKGE6IG51bWJlciwgYjogbnVtYmVyLCB0OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gYSArIChiIC0gYSkgKiB0O1xufVxuXG5mdW5jdGlvbiBsZXJwUmdiKFxuICBhOiBbbnVtYmVyLCBudW1iZXIsIG51bWJlcl0sXG4gIGI6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXSxcbiAgdDogbnVtYmVyXG4pOiBbbnVtYmVyLCBudW1iZXIsIG51bWJlcl0ge1xuICByZXR1cm4gW2xlcnAoYVswXSwgYlswXSwgdCksIGxlcnAoYVsxXSwgYlsxXSwgdCksIGxlcnAoYVsyXSwgYlsyXSwgdCldO1xufVxuXG5leHBvcnQgY2xhc3MgV2VhdGhlckNhbnZhc1JlbmRlcmVyIHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIGJnSW1hZ2U6IEhUTUxJbWFnZUVsZW1lbnQ7XG4gIHByaXZhdGUgYmdMb2FkZWQgPSBmYWxzZTtcblxuICBwcml2YXRlIHdpZHRoID0gMTI4MDtcbiAgcHJpdmF0ZSBoZWlnaHQgPSA3MjA7XG4gIHByaXZhdGUgdGltZSA9IDA7XG5cbiAgcHJpdmF0ZSB0YXJnZXRSZWdpbWU6IFdlYXRoZXJSZWdpbWUgPSAnY2FsbSc7XG4gIHByaXZhdGUgY3VyVGludDogW251bWJlciwgbnVtYmVyLCBudW1iZXJdID0gWy4uLlJFR0lNRV9QQUxFVFRFUy5jYWxtLnRpbnRdO1xuICBwcml2YXRlIGN1ckE6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXSA9IFsuLi5SRUdJTUVfUEFMRVRURVMuY2FsbS5yaWJib25BXTtcbiAgcHJpdmF0ZSBjdXJCOiBbbnVtYmVyLCBudW1iZXIsIG51bWJlcl0gPSBbLi4uUkVHSU1FX1BBTEVUVEVTLmNhbG0ucmliYm9uQl07XG4gIHByaXZhdGUgY3VyQzogW251bWJlciwgbnVtYmVyLCBudW1iZXJdID0gWy4uLlJFR0lNRV9QQUxFVFRFUy5jYWxtLnJpYmJvbkNdO1xuICBwcml2YXRlIGN1clNwZWVkID0gUkVHSU1FX1BBTEVUVEVTLmNhbG0uc3BlZWQ7XG4gIHByaXZhdGUgY3VyVHVyYiA9IFJFR0lNRV9QQUxFVFRFUy5jYWxtLnR1cmJ1bGVuY2U7XG5cbiAgcHJpdmF0ZSBsaWdodG5pbmdBbHBoYSA9IDA7XG4gIHByaXZhdGUgbmV4dExpZ2h0bmluZ0luID0gMS42O1xuICBwcml2YXRlIHBhcnRpY2xlczogUmliYm9uUGFydGljbGVbXSA9IFtdO1xuXG4gIGNvbnN0cnVjdG9yKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCdDb3VsZCBub3QgaW5pdGlhbGl6ZSAyRCBjb250ZXh0IGZvciB3ZWF0aGVyIGNhbnZhcycpO1xuICAgIHRoaXMuY3R4ID0gY3R4O1xuXG4gICAgdGhpcy5iZ0ltYWdlID0gbmV3IEltYWdlKCk7XG4gICAgdGhpcy5iZ0ltYWdlLm9ubG9hZCA9ICgpID0+IHtcbiAgICAgIHRoaXMuYmdMb2FkZWQgPSB0cnVlO1xuICAgIH07XG4gICAgdGhpcy5iZ0ltYWdlLnNyYyA9ICdhc3NldHMvYmFja2dyb3VuZHMvb2JzZXJ2YXRvcnlfYmcucG5nJztcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNDI7IGkrKykge1xuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHg6IE1hdGgucmFuZG9tKCksXG4gICAgICAgIHk6IE1hdGgucmFuZG9tKCksXG4gICAgICAgIHZ4OiAwLjAxNSArIE1hdGgucmFuZG9tKCkgKiAwLjA0LFxuICAgICAgICB2eTogLTAuMDA4ICsgTWF0aC5yYW5kb20oKSAqIDAuMDE2LFxuICAgICAgICBzaXplOiAxLjIgKyBNYXRoLnJhbmRvbSgpICogMi40LFxuICAgICAgICBhbHBoYTogMC4yNSArIE1hdGgucmFuZG9tKCkgKiAwLjU1LFxuICAgICAgICBwaGFzZTogTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgdGhpcy5yZXNpemUoKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRSZWdpbWUocmVnaW1lOiBXZWF0aGVyUmVnaW1lKTogdm9pZCB7XG4gICAgaWYgKHJlZ2ltZSA9PT0gJ2NyYXNoJyAmJiB0aGlzLnRhcmdldFJlZ2ltZSAhPT0gJ2NyYXNoJykge1xuICAgICAgdGhpcy5saWdodG5pbmdBbHBoYSA9IDAuNTU7XG4gICAgICB0aGlzLm5leHRMaWdodG5pbmdJbiA9IDEuMjtcbiAgICB9XG4gICAgdGhpcy50YXJnZXRSZWdpbWUgPSByZWdpbWU7XG4gIH1cblxuICBwdWJsaWMgdHJpZ2dlckxpZ2h0bmluZ0ZsYXNoKCk6IHZvaWQge1xuICAgIHRoaXMubGlnaHRuaW5nQWxwaGEgPSAwLjY1O1xuICB9XG5cbiAgcHVibGljIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICBjb25zdCBkcHIgPSBNYXRoLm1pbih3aW5kb3cuZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKTtcbiAgICBjb25zdCB3ID0gTWF0aC5tYXgoMzIwLCB3aW5kb3cuaW5uZXJXaWR0aCk7XG4gICAgY29uc3QgaCA9IE1hdGgubWF4KDI0MCwgd2luZG93LmlubmVySGVpZ2h0KTtcbiAgICB0aGlzLndpZHRoID0gdztcbiAgICB0aGlzLmhlaWdodCA9IGg7XG4gICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLnJvdW5kKHcgKiBkcHIpO1xuICAgIHRoaXMuY2FudmFzLmhlaWdodCA9IE1hdGgucm91bmQoaCAqIGRwcik7XG4gICAgdGhpcy5jdHguc2V0VHJhbnNmb3JtKGRwciwgMCwgMCwgZHByLCAwLCAwKTtcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGVBbmRSZW5kZXIoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNhZmVEdCA9IE1hdGgubWluKGR0LCAwLjA1KTtcbiAgICBjb25zdCBibGVuZCA9IE1hdGgubWluKDEsIHNhZmVEdCAqIDIuOCk7XG4gICAgY29uc3QgcGFsID0gUkVHSU1FX1BBTEVUVEVTW3RoaXMudGFyZ2V0UmVnaW1lXTtcblxuICAgIHRoaXMuY3VyVGludCA9IGxlcnBSZ2IodGhpcy5jdXJUaW50LCBwYWwudGludCwgYmxlbmQpO1xuICAgIHRoaXMuY3VyQSA9IGxlcnBSZ2IodGhpcy5jdXJBLCBwYWwucmliYm9uQSwgYmxlbmQpO1xuICAgIHRoaXMuY3VyQiA9IGxlcnBSZ2IodGhpcy5jdXJCLCBwYWwucmliYm9uQiwgYmxlbmQpO1xuICAgIHRoaXMuY3VyQyA9IGxlcnBSZ2IodGhpcy5jdXJDLCBwYWwucmliYm9uQywgYmxlbmQpO1xuICAgIHRoaXMuY3VyU3BlZWQgPSBsZXJwKHRoaXMuY3VyU3BlZWQsIHBhbC5zcGVlZCwgYmxlbmQpO1xuICAgIHRoaXMuY3VyVHVyYiA9IGxlcnAodGhpcy5jdXJUdXJiLCBwYWwudHVyYnVsZW5jZSwgYmxlbmQpO1xuXG4gICAgdGhpcy50aW1lICs9IHNhZmVEdCAqIHRoaXMuY3VyU3BlZWQ7XG5cbiAgICBpZiAodGhpcy50YXJnZXRSZWdpbWUgPT09ICdjcmFzaCcpIHtcbiAgICAgIHRoaXMubmV4dExpZ2h0bmluZ0luIC09IHNhZmVEdDtcbiAgICAgIGlmICh0aGlzLm5leHRMaWdodG5pbmdJbiA8PSAwKSB7XG4gICAgICAgIHRoaXMubGlnaHRuaW5nQWxwaGEgPSAwLjM1ICsgTWF0aC5yYW5kb20oKSAqIDAuMzI7XG4gICAgICAgIHRoaXMubmV4dExpZ2h0bmluZ0luID0gMS40ICsgTWF0aC5yYW5kb20oKSAqIDIuNDtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKHRoaXMubGlnaHRuaW5nQWxwaGEgPiAwKSB7XG4gICAgICB0aGlzLmxpZ2h0bmluZ0FscGhhID0gTWF0aC5tYXgoMCwgdGhpcy5saWdodG5pbmdBbHBoYSAtIHNhZmVEdCAqIDEuOSk7XG4gICAgfVxuXG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgdyA9IHRoaXMud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuaGVpZ2h0O1xuXG4gICAgLy8gMS4gQmFzZSBvYnNlcnZhdG9yeSBiYWNrZHJvcCAoY292ZXIgZml0KVxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzA2MGUxYyc7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIHcsIGgpO1xuXG4gICAgaWYgKHRoaXMuYmdMb2FkZWQgJiYgdGhpcy5iZ0ltYWdlLm5hdHVyYWxXaWR0aCA+IDApIHtcbiAgICAgIGNvbnN0IGl3ID0gdGhpcy5iZ0ltYWdlLm5hdHVyYWxXaWR0aDtcbiAgICAgIGNvbnN0IGloID0gdGhpcy5iZ0ltYWdlLm5hdHVyYWxIZWlnaHQ7XG4gICAgICBjb25zdCBzY2FsZSA9IE1hdGgubWF4KHcgLyBpdywgaCAvIGloKTtcbiAgICAgIGNvbnN0IGR3ID0gaXcgKiBzY2FsZTtcbiAgICAgIGNvbnN0IGRoID0gaWggKiBzY2FsZTtcbiAgICAgIGNvbnN0IGR4ID0gKHcgLSBkdykgKiAwLjU7XG4gICAgICBjb25zdCBkeSA9IChoIC0gZGgpICogMC41O1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuNTI7XG4gICAgICBjdHguZHJhd0ltYWdlKHRoaXMuYmdJbWFnZSwgZHgsIGR5LCBkdywgZGgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyAyLiBBdG1vc3BoZXJpYyByZWdpbWUgdGludCBncmFkaWVudFxuICAgIGNvbnN0IGdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgMCwgMCwgaCk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoXG4gICAgICAwLFxuICAgICAgYHJnYmEoJHtNYXRoLnJvdW5kKHRoaXMuY3VyVGludFswXSl9LCAke01hdGgucm91bmQodGhpcy5jdXJUaW50WzFdKX0sICR7TWF0aC5yb3VuZChcbiAgICAgICAgdGhpcy5jdXJUaW50WzJdXG4gICAgICApfSwgMC43MilgXG4gICAgKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLjU1LCAncmdiYSg3LCAxNSwgMjgsIDAuNTgpJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoNCwgMTAsIDIwLCAwLjgyKScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIC8vIDMuIEFuaW1hdGVkIE1hcmtldC1DeWNsZSBXZWF0aGVyIFJpYmJvbnMgYWNyb3NzIHVwcGVyICYgbWlkIHNreVxuICAgIHRoaXMuZHJhd1dlYXRoZXJSaWJib24oY3R4LCB3LCBoLCBoICogMC4xNCwgMjQsIDAuMDA0MiwgMS4wLCB0aGlzLmN1ckEsIDAuMjQsIDM4KTtcbiAgICB0aGlzLmRyYXdXZWF0aGVyUmliYm9uKGN0eCwgdywgaCwgaCAqIDAuMjIsIDMyLCAwLjAwMzEsIC0wLjgyLCB0aGlzLmN1ckIsIDAuMTgsIDQ4KTtcbiAgICB0aGlzLmRyYXdXZWF0aGVyUmliYm9uKGN0eCwgdywgaCwgaCAqIDAuMzQsIDE4LCAwLjAwNTIsIDEuMzUsIHRoaXMuY3VyQywgMC4xMywgMjgpO1xuXG4gICAgLy8gNC4gUmVnaW1lLXNwZWNpZmljIGF0bW9zcGhlcmljIHBhcnRpY2xlc1xuICAgIHRoaXMudXBkYXRlQW5kRHJhd1BhcnRpY2xlcyhjdHgsIHcsIGgsIHNhZmVEdCk7XG5cbiAgICAvLyA1LiBDcmFzaCBzdG9ybSBsaWdodG5pbmcgYm9sdCArIGZsYXNoXG4gICAgaWYgKHRoaXMubGlnaHRuaW5nQWxwaGEgPiAwLjAxKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGByZ2JhKDI1NSwgMjI4LCAyMzYsICR7dGhpcy5saWdodG5pbmdBbHBoYSAqIDAuMjZ9KWA7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgMCwgdywgaCk7XG5cbiAgICAgIGlmICh0aGlzLmxpZ2h0bmluZ0FscGhhID4gMC4yMikge1xuICAgICAgICBjb25zdCBieCA9IHcgKiAoMC4yOCArIE1hdGguc2luKHRoaXMudGltZSAqIDcuMykgKiAwLjIyKTtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoMjU1LCAyMTAsIDIyNCwgJHt0aGlzLmxpZ2h0bmluZ0FscGhhICogMC45fSlgO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMi4yO1xuICAgICAgICBjdHguc2hhZG93Q29sb3IgPSAncmdiYSgyNDQsIDYzLCA5NCwgMC45KSc7XG4gICAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTY7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhieCwgMCk7XG4gICAgICAgIGxldCBjeCA9IGJ4O1xuICAgICAgICBsZXQgY3kgPSAwO1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDY7IGkrKykge1xuICAgICAgICAgIGN4ICs9IChpICUgMiA9PT0gMCA/IDEgOiAtMSkgKiAoMTYgKyAoKGkgKiAxMSkgJSAyMCkpO1xuICAgICAgICAgIGN5ICs9IGggKiAwLjA5NTtcbiAgICAgICAgICBjdHgubGluZVRvKGN4LCBjeSk7XG4gICAgICAgIH1cbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdXZWF0aGVyUmliYm9uKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHc6IG51bWJlcixcbiAgICBfaDogbnVtYmVyLFxuICAgIGJhc2VZOiBudW1iZXIsXG4gICAgYW1wOiBudW1iZXIsXG4gICAgZnJlcTogbnVtYmVyLFxuICAgIHNwZWVkTXVsOiBudW1iZXIsXG4gICAgcmdiOiBbbnVtYmVyLCBudW1iZXIsIG51bWJlcl0sXG4gICAgYWxwaGE6IG51bWJlcixcbiAgICBiYW5kVGhpY2tuZXNzOiBudW1iZXJcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgciA9IE1hdGgucm91bmQocmdiWzBdKTtcbiAgICBjb25zdCBnID0gTWF0aC5yb3VuZChyZ2JbMV0pO1xuICAgIGNvbnN0IGIgPSBNYXRoLnJvdW5kKHJnYlsyXSk7XG4gICAgY29uc3Qgc3RlcHMgPSA0MjtcbiAgICBjb25zdCBkeCA9IHcgLyBzdGVwcztcbiAgICBjb25zdCB0ID0gdGhpcy50aW1lICogc3BlZWRNdWw7XG4gICAgY29uc3QgdHVyYiA9IHRoaXMuY3VyVHVyYjtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDw9IHN0ZXBzOyBpKyspIHtcbiAgICAgIGNvbnN0IHggPSBpICogZHg7XG4gICAgICBjb25zdCB5ID1cbiAgICAgICAgYmFzZVkgK1xuICAgICAgICBNYXRoLnNpbih4ICogZnJlcSArIHQgKiAxLjQpICogYW1wICogKDAuNyArIHR1cmIgKiAwLjUpICtcbiAgICAgICAgTWF0aC5jb3MoeCAqIGZyZXEgKiAyLjEgLSB0ICogMS45KSAqIChhbXAgKiAwLjM1ICogdHVyYik7XG4gICAgICBpZiAoaSA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgIGVsc2UgY3R4LmxpbmVUbyh4LCB5KTtcbiAgICB9XG4gICAgZm9yIChsZXQgaSA9IHN0ZXBzOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgeCA9IGkgKiBkeDtcbiAgICAgIGNvbnN0IHRoaWNrID0gYmFuZFRoaWNrbmVzcyAqICgwLjY1ICsgMC4zNSAqIE1hdGguc2luKHggKiAwLjAwNiArIHQpKTtcbiAgICAgIGNvbnN0IHkgPVxuICAgICAgICBiYXNlWSArXG4gICAgICAgIHRoaWNrICtcbiAgICAgICAgTWF0aC5zaW4oeCAqIGZyZXEgKyB0ICogMS40ICsgMC40NSkgKiBhbXAgKiAoMC43ICsgdHVyYiAqIDAuNSkgK1xuICAgICAgICBNYXRoLmNvcyh4ICogZnJlcSAqIDIuMSAtIHQgKiAxLjkpICogKGFtcCAqIDAuMyAqIHR1cmIpO1xuICAgICAgY3R4LmxpbmVUbyh4LCB5KTtcbiAgICB9XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuXG4gICAgY29uc3QgcmliYm9uR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCBiYXNlWSAtIGFtcCwgMCwgYmFzZVkgKyBiYW5kVGhpY2tuZXNzICsgYW1wKTtcbiAgICByaWJib25HcmFkLmFkZENvbG9yU3RvcCgwLCBgcmdiYSgke3J9LCAke2d9LCAke2J9LCAwKWApO1xuICAgIHJpYmJvbkdyYWQuYWRkQ29sb3JTdG9wKDAuNDUsIGByZ2JhKCR7cn0sICR7Z30sICR7Yn0sICR7YWxwaGF9KWApO1xuICAgIHJpYmJvbkdyYWQuYWRkQ29sb3JTdG9wKDAuNTUsIGByZ2JhKCR7cn0sICR7Z30sICR7Yn0sICR7YWxwaGEgKiAxLjE1fSlgKTtcbiAgICByaWJib25HcmFkLmFkZENvbG9yU3RvcCgxLCBgcmdiYSgke3J9LCAke2d9LCAke2J9LCAwKWApO1xuICAgIGN0eC5maWxsU3R5bGUgPSByaWJib25HcmFkO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBDcmlzcCBsdW1pbm91cyBzcGluZSBsaW5lXG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDw9IHN0ZXBzOyBpKyspIHtcbiAgICAgIGNvbnN0IHggPSBpICogZHg7XG4gICAgICBjb25zdCB5ID1cbiAgICAgICAgYmFzZVkgK1xuICAgICAgICBiYW5kVGhpY2tuZXNzICogMC40NSArXG4gICAgICAgIE1hdGguc2luKHggKiBmcmVxICsgdCAqIDEuNCArIDAuMikgKiBhbXAgKiAoMC43ICsgdHVyYiAqIDAuNSkgK1xuICAgICAgICBNYXRoLmNvcyh4ICogZnJlcSAqIDIuMSAtIHQgKiAxLjkpICogKGFtcCAqIDAuMzIgKiB0dXJiKTtcbiAgICAgIGlmIChpID09PSAwKSBjdHgubW92ZVRvKHgsIHkpO1xuICAgICAgZWxzZSBjdHgubGluZVRvKHgsIHkpO1xuICAgIH1cbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgke3J9LCAke2d9LCAke2J9LCAke01hdGgubWluKDAuNzUsIGFscGhhICogMi40KX0pYDtcbiAgICBjdHgubGluZVdpZHRoID0gMS42O1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVBbmREcmF3UGFydGljbGVzKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHc6IG51bWJlcixcbiAgICBoOiBudW1iZXIsXG4gICAgZHQ6IG51bWJlclxuICApOiB2b2lkIHtcbiAgICBjb25zdCByID0gTWF0aC5yb3VuZCh0aGlzLmN1ckFbMF0pO1xuICAgIGNvbnN0IGcgPSBNYXRoLnJvdW5kKHRoaXMuY3VyQVsxXSk7XG4gICAgY29uc3QgYiA9IE1hdGgucm91bmQodGhpcy5jdXJBWzJdKTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGFydGljbGVzKSB7XG4gICAgICBpZiAodGhpcy50YXJnZXRSZWdpbWUgPT09ICdjcmFzaCcpIHtcbiAgICAgICAgLy8gRGlhZ29uYWwgc3Rvcm0gcmFpbiBzdHJlYWtzXG4gICAgICAgIHAueCAtPSBkdCAqIDAuMjQ7XG4gICAgICAgIHAueSArPSBkdCAqIDAuNTU7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMudGFyZ2V0UmVnaW1lID09PSAnYnVsbCcpIHtcbiAgICAgICAgLy8gUmlzaW5nIGVtZXJhbGQvZ29sZCB1cGRyYWZ0c1xuICAgICAgICBwLnggKz0gcC52eCAqIGR0ICogMS4xO1xuICAgICAgICBwLnkgLT0gZHQgKiAwLjA2O1xuICAgICAgfSBlbHNlIGlmICh0aGlzLnRhcmdldFJlZ2ltZSA9PT0gJ2luZmxhdGlvbicpIHtcbiAgICAgICAgLy8gU2hpbW1lcmluZyByaXNpbmcgaGVhdCBlbWJlcnNcbiAgICAgICAgcC54ICs9IE1hdGguc2luKHRoaXMudGltZSAqIDIgKyBwLnBoYXNlKSAqIGR0ICogMC4wMjU7XG4gICAgICAgIHAueSAtPSBkdCAqIDAuMDQ1O1xuICAgICAgfSBlbHNlIGlmICh0aGlzLnRhcmdldFJlZ2ltZSA9PT0gJ3JhdGVfc2hvY2snKSB7XG4gICAgICAgIC8vIENyaXNwIGRyaWZ0aW5nIGljZSBzaGFyZHNcbiAgICAgICAgcC54ICs9IHAudnggKiBkdCAqIDEuNjtcbiAgICAgICAgcC55ICs9IGR0ICogMC4wMzU7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBwLnggKz0gcC52eCAqIGR0ICogMC42O1xuICAgICAgICBwLnkgKz0gcC52eSAqIGR0ICogMC41O1xuICAgICAgfVxuXG4gICAgICBpZiAocC54ID4gMS4wNSkgcC54ID0gLTAuMDU7XG4gICAgICBpZiAocC54IDwgLTAuMDUpIHAueCA9IDEuMDU7XG4gICAgICBpZiAocC55ID4gMS4wNSkgcC55ID0gLTAuMDU7XG4gICAgICBpZiAocC55IDwgLTAuMDUpIHAueSA9IDEuMDU7XG5cbiAgICAgIGNvbnN0IHB4ID0gcC54ICogdztcbiAgICAgIGNvbnN0IHB5ID0gcC55ICogaDtcblxuICAgICAgaWYgKHRoaXMudGFyZ2V0UmVnaW1lID09PSAnY3Jhc2gnKSB7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGByZ2JhKDI1MSwgMTEzLCAxMzMsICR7cC5hbHBoYSAqIDAuNTV9KWA7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAxLjI7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhweCwgcHkpO1xuICAgICAgICBjdHgubGluZVRvKHB4ICsgOSwgcHkgLSAxOCk7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IHB1bHNlID0gMC42NSArIDAuMzUgKiBNYXRoLnNpbih0aGlzLnRpbWUgKiAyLjUgKyBwLnBoYXNlKTtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGByZ2JhKCR7cn0sICR7Z30sICR7Yn0sICR7cC5hbHBoYSAqIHB1bHNlICogMC42NX0pYDtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKHB4LCBweSwgcC5zaXplLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICB9XG4gICAgfVxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBPYnNlcnZhdG9yeUF1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBEdWFsTGluZUNoYXJ0UmVuZGVyZXIgfSBmcm9tICcuL2NoYXJ0Q2FudmFzJztcbmltcG9ydCB7IFBpZUNoYXJ0UmVuZGVyZXIgfSBmcm9tICcuL3BpZUNoYXJ0JztcbmltcG9ydCB7XG4gIEFTU0VUX0tFWVMsXG4gIEFTU0VUX01FVEEsXG4gIExJRkVfU1RBR0VTLFxuICBNYXJrZXRTaW11bGF0b3IsXG4gIFBPUlRGT0xJT19QUkVTRVRTLFxuICByZWJhbGFuY2VBbGxvY2F0aW9uU2xpZGVyLFxuICBSRUdJTUVfTUVUQSxcbiAgU1RBUlRJTkdfQ0FQSVRBTCxcbn0gZnJvbSAnLi9zaW11bGF0aW9uJztcbmltcG9ydCB0eXBlIHtcbiAgQXNzZXRLZXksXG4gIExpZmVTdGFnZUlkLFxuICBTaW11bGF0aW9uU25hcHNob3QsXG4gIFN0b3JtRGVjaXNpb25UeXBlLFxufSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IFdlYXRoZXJDYW52YXNSZW5kZXJlciB9IGZyb20gJy4vd2VhdGhlckNhbnZhcyc7XG5cbmZ1bmN0aW9uIGZtdE1vbmV5KHY6IG51bWJlcik6IHN0cmluZyB7XG4gIHJldHVybiBgJCR7TWF0aC5yb3VuZCh2KS50b0xvY2FsZVN0cmluZygnZW4tVVMnKX1gO1xufVxuXG5mdW5jdGlvbiBmbXRTaWduZWRQY3QodjogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3Qgc2lnbiA9IHYgPj0gMCA/ICcrJyA6ICcnO1xuICByZXR1cm4gYCR7c2lnbn0ke3YudG9GaXhlZCgxKX0lYDtcbn1cblxuY2xhc3MgUG9ydGZvbGlvU3Rvcm1XYXRjaEFwcCB7XG4gIHByaXZhdGUgc2ltOiBNYXJrZXRTaW11bGF0b3I7XG4gIHByaXZhdGUgYXVkaW86IE9ic2VydmF0b3J5QXVkaW87XG4gIHByaXZhdGUgd2VhdGhlclJlbmRlcmVyOiBXZWF0aGVyQ2FudmFzUmVuZGVyZXI7XG4gIHByaXZhdGUgY2hhcnRSZW5kZXJlcjogRHVhbExpbmVDaGFydFJlbmRlcmVyO1xuICBwcml2YXRlIHBpZVJlbmRlcmVyOiBQaWVDaGFydFJlbmRlcmVyO1xuXG4gIHByaXZhdGUgc2VsZWN0ZWRUaXRsZVN0YWdlOiBMaWZlU3RhZ2VJZCA9ICdhZ2UyNSc7XG4gIHByaXZhdGUgcmFmSWQgPSAwO1xuICBwcml2YXRlIGxhc3RGcmFtZU1zID0gMDtcbiAgcHJpdmF0ZSBydW5Db3VudCA9IDE7XG5cbiAgLy8gQ2FjaGVkIERPTSByZWZlcmVuY2VzXG4gIHByaXZhdGUgdGl0bGVNb2RhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1tb2RhbCcpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIHN0b3JtTW9kYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3Rvcm0tbW9kYWwnKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSByZXBvcnRNb2RhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXBvcnQtbW9kYWwnKSBhcyBIVE1MRGl2RWxlbWVudDtcblxuICBwcml2YXRlIGJ0blN0YXJ0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0blBsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBsYXknKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5TcGVlZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3BlZWQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5TdGVwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGVwJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuUmVzZXQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJlc2V0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuTXV0ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgYnRuU3RhZ2UyNSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhZ2UtMjUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5TdGFnZTYwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFnZS02MCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHRpdGxlU3RhZ2UyNSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1zdGFnZS0yNScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHRpdGxlU3RhZ2U2MCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1zdGFnZS02MCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgaHVkWWVhciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQteWVhcicpIGFzIEhUTUxTcGFuRWxlbWVudDtcbiAgcHJpdmF0ZSBodWRBZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWFnZScpIGFzIEhUTUxTcGFuRWxlbWVudDtcbiAgcHJpdmF0ZSBodWRQcm9ncmVzcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtcHJvZ3Jlc3MnKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSBodWRJbmZsYXRpb24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWluZmxhdGlvbicpIGFzIEhUTUxTcGFuRWxlbWVudDtcblxuICBwcml2YXRlIHdlYXRoZXJCYW5uZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnd2VhdGhlci1iYW5uZXInKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSB3ZWF0aGVySWNvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd3ZWF0aGVyLWljb24nKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSB3ZWF0aGVySGVhZGxpbmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnd2VhdGhlci1oZWFkbGluZScpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIHdlYXRoZXJTdWJ0aXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd3ZWF0aGVyLXN1YnRpdGxlJykgYXMgSFRNTERpdkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBrcGlSZWFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS1yZWFsJykgYXMgSFRNTFNwYW5FbGVtZW50O1xuICBwcml2YXRlIGtwaU5vbWluYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgna3BpLW5vbWluYWwnKSBhcyBIVE1MU3BhbkVsZW1lbnQ7XG4gIHByaXZhdGUga3BpQ3BpU3ViID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS1jcGktc3ViJykgYXMgSFRNTFNwYW5FbGVtZW50O1xuICBwcml2YXRlIGtwaVJldHVybiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdrcGktcmV0dXJuJykgYXMgSFRNTFNwYW5FbGVtZW50O1xuICBwcml2YXRlIGtwaURyYXdkb3duID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS1kcmF3ZG93bicpIGFzIEhUTUxTcGFuRWxlbWVudDtcblxuICBwcml2YXRlIHN0YWdlTm90ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdGFnZS1ub3RlJykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgcHJlc2V0c0dyaWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncHJlc2V0cy1ncmlkJykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgc2xpZGVyc0xpc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2xpZGVycy1saXN0JykgYXMgSFRNTERpdkVsZW1lbnQ7XG5cbiAgLy8gU3Rvcm0gbW9kYWwgRE9NXG4gIHByaXZhdGUgc3Rvcm1CYWRnZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdG9ybS1iYWRnZScpIGFzIEhUTUxTcGFuRWxlbWVudDtcbiAgcHJpdmF0ZSBzdG9ybVRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0b3JtLXRpdGxlJykgYXMgSFRNTEhlYWRpbmdFbGVtZW50O1xuICBwcml2YXRlIHN0b3JtUHJvbXB0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0b3JtLXByb21wdCcpIGFzIEhUTUxQYXJhZ3JhcGhFbGVtZW50O1xuICBwcml2YXRlIGJ0blN0b3JtUGFuaWMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0b3JtLXBhbmljJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuU3Rvcm1Ib2xkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdG9ybS1ob2xkJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuU3Rvcm1SZWJhbGFuY2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0b3JtLXJlYmFsYW5jZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIC8vIFJlcG9ydCBtb2RhbCBET01cbiAgcHJpdmF0ZSByZXBvcnRFeWVicm93ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JlcG9ydC1leWVicm93JykgYXMgSFRNTFNwYW5FbGVtZW50O1xuICBwcml2YXRlIHJlcG9ydEhlYWRsaW5lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JlcG9ydC1oZWFkbGluZScpIGFzIEhUTUxIZWFkaW5nRWxlbWVudDtcbiAgcHJpdmF0ZSByZXBSZWFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JlcC1yZWFsJykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVwUmV0dXJuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JlcC1yZXR1cm4nKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSByZXBOb21pbmFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JlcC1ub21pbmFsJykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVwRHJhd2Rvd24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVwLWRyYXdkb3duJykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVwb3J0SW5zaWdodCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXBvcnQtaW5zaWdodCcpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIGJlbmNoTGlzdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdiZW5jaC1saXN0JykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuUGxheUFnYWluID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wbGF5LWFnYWluJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuVHJ5T3RoZXJTdGFnZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tdHJ5LW90aGVyLXN0YWdlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBzbGlkZXJJbnB1dHM6IFJlY29yZDxBc3NldEtleSwgSFRNTElucHV0RWxlbWVudD4gPSB7fSBhcyBSZWNvcmQ8QXNzZXRLZXksIEhUTUxJbnB1dEVsZW1lbnQ+O1xuICBwcml2YXRlIHNsaWRlclBjdExhYmVsczogUmVjb3JkPEFzc2V0S2V5LCBIVE1MU3BhbkVsZW1lbnQ+ID0ge30gYXMgUmVjb3JkPEFzc2V0S2V5LCBIVE1MU3BhbkVsZW1lbnQ+O1xuICBwcml2YXRlIHByZXNldEJ1dHRvbnM6IE1hcDxzdHJpbmcsIEhUTUxCdXR0b25FbGVtZW50PiA9IG5ldyBNYXAoKTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLnNpbSA9IG5ldyBNYXJrZXRTaW11bGF0b3IoMjAyNjA0KTtcbiAgICB0aGlzLmF1ZGlvID0gbmV3IE9ic2VydmF0b3J5QXVkaW8oKTtcbiAgICB0aGlzLmF1ZGlvLnByZWxvYWQoKTtcblxuICAgIGNvbnN0IHdlYXRoZXJDYW52YXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnd2VhdGhlci1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudDtcbiAgICBjb25zdCBjaGFydENhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkdWFsLWNoYXJ0JykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gICAgY29uc3QgcGllQ2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BpZS1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudDtcblxuICAgIHRoaXMud2VhdGhlclJlbmRlcmVyID0gbmV3IFdlYXRoZXJDYW52YXNSZW5kZXJlcih3ZWF0aGVyQ2FudmFzKTtcbiAgICB0aGlzLmNoYXJ0UmVuZGVyZXIgPSBuZXcgRHVhbExpbmVDaGFydFJlbmRlcmVyKGNoYXJ0Q2FudmFzKTtcbiAgICB0aGlzLnBpZVJlbmRlcmVyID0gbmV3IFBpZUNoYXJ0UmVuZGVyZXIocGllQ2FudmFzKTtcblxuICAgIHRoaXMuYnVpbGRQcmVzZXRCdXR0b25zKCk7XG4gICAgdGhpcy5idWlsZEFsbG9jYXRpb25TbGlkZXJzKCk7XG4gICAgdGhpcy5iaW5kRXZlbnRzKCk7XG4gICAgdGhpcy5yZWdpc3RlcldpbmRvd0dhbWVIYW5kbGUoKTtcblxuICAgIC8vIEVuc3VyZSBmb250cyBhcmUgbG9hZGVkIGJlZm9yZSBmaXJzdCBjYW52YXMgcGFpbnRcbiAgICBkb2N1bWVudC5mb250cy5yZWFkeS50aGVuKCgpID0+IHtcbiAgICAgIHRoaXMuaGFuZGxlUmVzaXplKCk7XG4gICAgICB0aGlzLnN5bmNVSSgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5oYW5kbGVSZXNpemUoKTtcbiAgICB0aGlzLnN5bmNVSSgpO1xuICAgIHRoaXMubGFzdEZyYW1lTXMgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRoaXMubG9vcCk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkUHJlc2V0QnV0dG9ucygpOiB2b2lkIHtcbiAgICB0aGlzLnByZXNldHNHcmlkLmlubmVySFRNTCA9ICcnO1xuICAgIGZvciAoY29uc3QgcHJlc2V0IG9mIFBPUlRGT0xJT19QUkVTRVRTKSB7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICBidG4uY2xhc3NOYW1lID0gJ3ByZXNldC1idG4nO1xuICAgICAgYnRuLnRpdGxlID0gcHJlc2V0LnRhZ2xpbmU7XG4gICAgICBidG4uaW5uZXJIVE1MID0gYDxzcGFuIGNsYXNzPVwicHJlc2V0LWRvdFwiIHN0eWxlPVwiYmFja2dyb3VuZDoke3ByZXNldC5jb2xvcn1cIj48L3NwYW4+PHNwYW4+JHtwcmVzZXQuc2hvcnROYW1lfTwvc3Bhbj5gO1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICAgIHRoaXMuc2ltLmFwcGx5UHJlc2V0KHByZXNldC5pZCk7XG4gICAgICAgIHRoaXMuc3luY1VJKCk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMucHJlc2V0c0dyaWQuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICAgIHRoaXMucHJlc2V0QnV0dG9ucy5zZXQocHJlc2V0LmlkLCBidG4pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRBbGxvY2F0aW9uU2xpZGVycygpOiB2b2lkIHtcbiAgICB0aGlzLnNsaWRlcnNMaXN0LmlubmVySFRNTCA9ICcnO1xuICAgIGZvciAoY29uc3Qga2V5IG9mIEFTU0VUX0tFWVMpIHtcbiAgICAgIGNvbnN0IG1ldGEgPSBBU1NFVF9NRVRBW2tleV07XG4gICAgICBjb25zdCByb3cgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIHJvdy5jbGFzc05hbWUgPSAnYXNzZXQtcm93JztcbiAgICAgIHJvdy50aXRsZSA9IG1ldGEuc3VtbWFyeTtcbiAgICAgIHJvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZW50ZXInLCAoKSA9PiB0aGlzLnBpZVJlbmRlcmVyLnNldEhpZ2hsaWdodChrZXkpKTtcbiAgICAgIHJvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybGVhdmUnLCAoKSA9PiB0aGlzLnBpZVJlbmRlcmVyLnNldEhpZ2hsaWdodChudWxsKSk7XG5cbiAgICAgIGNvbnN0IHRvcCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgdG9wLmNsYXNzTmFtZSA9ICdhc3NldC1yb3ctdG9wJztcblxuICAgICAgY29uc3QgbmFtZVdyYXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIG5hbWVXcmFwLmNsYXNzTmFtZSA9ICdhc3NldC1uYW1lLXdyYXAnO1xuICAgICAgbmFtZVdyYXAuaW5uZXJIVE1MID0gYFxuICAgICAgICA8c3BhbiBjbGFzcz1cInByZXNldC1kb3RcIiBzdHlsZT1cImJhY2tncm91bmQ6JHttZXRhLmNvbG9yfVwiPjwvc3Bhbj5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCJhc3NldC1uYW1lXCI+JHttZXRhLnNob3J0TGFiZWx9PC9zcGFuPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImFzc2V0LXJpc2tcIj4ke21ldGEucmlza1RhZ308L3NwYW4+XG4gICAgICBgO1xuXG4gICAgICBjb25zdCBwY3RMYWJlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIHBjdExhYmVsLmNsYXNzTmFtZSA9ICdhc3NldC1wY3QnO1xuICAgICAgcGN0TGFiZWwudGV4dENvbnRlbnQgPSAnMCUnO1xuICAgICAgdGhpcy5zbGlkZXJQY3RMYWJlbHNba2V5XSA9IHBjdExhYmVsO1xuXG4gICAgICB0b3AuYXBwZW5kQ2hpbGQobmFtZVdyYXApO1xuICAgICAgdG9wLmFwcGVuZENoaWxkKHBjdExhYmVsKTtcblxuICAgICAgY29uc3QgY29udHJvbHMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIGNvbnRyb2xzLmNsYXNzTmFtZSA9ICdhc3NldC1jb250cm9scyc7XG5cbiAgICAgIGNvbnN0IG1pbnVzQnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBtaW51c0J0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICBtaW51c0J0bi5jbGFzc05hbWUgPSAnc3RlcC1idG4nO1xuICAgICAgbWludXNCdG4udGV4dENvbnRlbnQgPSAnXHUyMjEyJztcbiAgICAgIG1pbnVzQnRuLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIGBEZWNyZWFzZSAke21ldGEuc2hvcnRMYWJlbH1gKTtcbiAgICAgIG1pbnVzQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5hZGp1c3RBc3NldChrZXksIC01KSk7XG5cbiAgICAgIGNvbnN0IHNsaWRlciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2lucHV0Jyk7XG4gICAgICBzbGlkZXIudHlwZSA9ICdyYW5nZSc7XG4gICAgICBzbGlkZXIubWluID0gJzAnO1xuICAgICAgc2xpZGVyLm1heCA9ICcxMDAnO1xuICAgICAgc2xpZGVyLnN0ZXAgPSAnMSc7XG4gICAgICBzbGlkZXIuY2xhc3NOYW1lID0gJ2Fzc2V0LXNsaWRlcic7XG4gICAgICBzbGlkZXIuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgYCR7bWV0YS5sYWJlbH0gcGVyY2VudGFnZWApO1xuICAgICAgc2xpZGVyLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgIGNvbnN0IHZhbCA9IE51bWJlcihzbGlkZXIudmFsdWUpO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlTbGlkZXJUaWNrKHZhbCAvIDEwMCk7XG4gICAgICAgIGNvbnN0IHNuYXAgPSB0aGlzLnNpbS5nZXRTbmFwc2hvdCgpO1xuICAgICAgICBjb25zdCBuZXh0QWxsb2MgPSByZWJhbGFuY2VBbGxvY2F0aW9uU2xpZGVyKHNuYXAuY3VycmVudEFsbG9jYXRpb24sIGtleSwgdmFsKTtcbiAgICAgICAgdGhpcy5zaW0uc2V0VGFyZ2V0QWxsb2NhdGlvbihuZXh0QWxsb2MsIHRydWUpO1xuICAgICAgICB0aGlzLnN5bmNVSSgpO1xuICAgICAgfSk7XG4gICAgICB0aGlzLnNsaWRlcklucHV0c1trZXldID0gc2xpZGVyO1xuXG4gICAgICBjb25zdCBwbHVzQnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBwbHVzQnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgIHBsdXNCdG4uY2xhc3NOYW1lID0gJ3N0ZXAtYnRuJztcbiAgICAgIHBsdXNCdG4udGV4dENvbnRlbnQgPSAnKyc7XG4gICAgICBwbHVzQnRuLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIGBJbmNyZWFzZSAke21ldGEuc2hvcnRMYWJlbH1gKTtcbiAgICAgIHBsdXNCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmFkanVzdEFzc2V0KGtleSwgNSkpO1xuXG4gICAgICBjb250cm9scy5hcHBlbmRDaGlsZChtaW51c0J0bik7XG4gICAgICBjb250cm9scy5hcHBlbmRDaGlsZChzbGlkZXIpO1xuICAgICAgY29udHJvbHMuYXBwZW5kQ2hpbGQocGx1c0J0bik7XG5cbiAgICAgIHJvdy5hcHBlbmRDaGlsZCh0b3ApO1xuICAgICAgcm93LmFwcGVuZENoaWxkKGNvbnRyb2xzKTtcbiAgICAgIHRoaXMuc2xpZGVyc0xpc3QuYXBwZW5kQ2hpbGQocm93KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGFkanVzdEFzc2V0KGtleTogQXNzZXRLZXksIGRlbHRhOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgY29uc3Qgc25hcCA9IHRoaXMuc2ltLmdldFNuYXBzaG90KCk7XG4gICAgY29uc3QgbmV4dFZhbCA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEwMCwgc25hcC5jdXJyZW50QWxsb2NhdGlvbltrZXldICsgZGVsdGEpKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTbGlkZXJUaWNrKG5leHRWYWwgLyAxMDApO1xuICAgIGNvbnN0IG5leHRBbGxvYyA9IHJlYmFsYW5jZUFsbG9jYXRpb25TbGlkZXIoc25hcC5jdXJyZW50QWxsb2NhdGlvbiwga2V5LCBuZXh0VmFsKTtcbiAgICB0aGlzLnNpbS5zZXRUYXJnZXRBbGxvY2F0aW9uKG5leHRBbGxvYywgdHJ1ZSk7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZEV2ZW50cygpOiB2b2lkIHtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgdGhpcy5oYW5kbGVSZXNpemUpO1xuXG4gICAgLy8gVGl0bGUgc3RhZ2Ugc2VsZWN0aW9uXG4gICAgY29uc3Qgc2VsZWN0VGl0bGVTdGFnZSA9IChzdGFnZTogTGlmZVN0YWdlSWQpID0+IHtcbiAgICAgIHRoaXMuc2VsZWN0ZWRUaXRsZVN0YWdlID0gc3RhZ2U7XG4gICAgICB0aGlzLnRpdGxlU3RhZ2UyNS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBzdGFnZSA9PT0gJ2FnZTI1Jyk7XG4gICAgICB0aGlzLnRpdGxlU3RhZ2U2MC5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBzdGFnZSA9PT0gJ2FnZTYwJyk7XG4gICAgICB0aGlzLnNpbS5zZXRMaWZlU3RhZ2Uoc3RhZ2UpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMuc3luY1VJKCk7XG4gICAgfTtcbiAgICB0aGlzLnRpdGxlU3RhZ2UyNS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHNlbGVjdFRpdGxlU3RhZ2UoJ2FnZTI1JykpO1xuICAgIHRoaXMudGl0bGVTdGFnZTYwLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gc2VsZWN0VGl0bGVTdGFnZSgnYWdlNjAnKSk7XG5cbiAgICAvLyBTdGFydCBDVEFcbiAgICB0aGlzLmJ0blN0YXJ0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5UmViYWxhbmNlKCk7XG4gICAgICB0aGlzLnNpbS5zdGFydEZyb21UaXRsZSh0aGlzLnNlbGVjdGVkVGl0bGVTdGFnZSk7XG4gICAgICB0aGlzLnN5bmNVSSgpO1xuICAgIH0pO1xuXG4gICAgLy8gSGVhZGVyIExpZmUtU3RhZ2Ugc3dpdGNoZXJcbiAgICBjb25zdCBzd2l0Y2hIZWFkZXJTdGFnZSA9IChzdGFnZTogTGlmZVN0YWdlSWQpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLnNlbGVjdGVkVGl0bGVTdGFnZSA9IHN0YWdlO1xuICAgICAgdGhpcy5zaW0uc2V0TGlmZVN0YWdlKHN0YWdlKTtcbiAgICAgIHRoaXMuc3luY1VJKCk7XG4gICAgfTtcbiAgICB0aGlzLmJ0blN0YWdlMjUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBzd2l0Y2hIZWFkZXJTdGFnZSgnYWdlMjUnKSk7XG4gICAgdGhpcy5idG5TdGFnZTYwLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gc3dpdGNoSGVhZGVyU3RhZ2UoJ2FnZTYwJykpO1xuXG4gICAgLy8gVHJhbnNwb3J0IGJ1dHRvbnNcbiAgICB0aGlzLmJ0blBsYXkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgY29uc3Qgc25hcCA9IHRoaXMuc2ltLmdldFNuYXBzaG90KCk7XG4gICAgICBpZiAoc25hcC5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgICAgdGhpcy5zaW0uc3RhcnRGcm9tVGl0bGUodGhpcy5zZWxlY3RlZFRpdGxlU3RhZ2UpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5zaW0uc2V0UGxheWluZyghc25hcC5pc1BsYXlpbmcpO1xuICAgICAgfVxuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuU3BlZWQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgY29uc3Qgc25hcCA9IHRoaXMuc2ltLmdldFNuYXBzaG90KCk7XG4gICAgICB0aGlzLnNpbS5zZXRTcGVlZChzbmFwLnNwZWVkID09PSAxID8gMiA6IDEpO1xuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuU3RlcC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICBjb25zdCByZXMgPSB0aGlzLnNpbS5zdGVwT25lWWVhcigpO1xuICAgICAgdGhpcy5oYW5kbGVTaW1FdmVudHMocmVzLnRyaWdnZXJlZFN0b3JtLCByZXMuZmluaXNoZWQsIHJlcy5yZWdpbWVDaGFuZ2VkKTtcbiAgICAgIHRoaXMuc3luY1VJKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0blJlc2V0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIGNvbnN0IHNuYXAgPSB0aGlzLnNpbS5nZXRTbmFwc2hvdCgpO1xuICAgICAgdGhpcy5zaW0ucmVzZXQoc25hcC5saWZlU3RhZ2UsIHNuYXAudGFyZ2V0QWxsb2NhdGlvbiwgc25hcC5zZWVkLCAncGxheWluZycpO1xuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuTXV0ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLmJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdBdWRpbzogT0ZGJyA6ICdBdWRpbzogT04nO1xuICAgIH0pO1xuXG4gICAgLy8gU3Rvcm0gdGFjdGljYWwgZGVjaXNpb25zXG4gICAgdGhpcy5idG5TdG9ybVBhbmljLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5vblN0b3JtRGVjaXNpb24oJ3BhbmljX3NlbGwnKSk7XG4gICAgdGhpcy5idG5TdG9ybUhvbGQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLm9uU3Rvcm1EZWNpc2lvbigncmlkZV9vdXQnKSk7XG4gICAgdGhpcy5idG5TdG9ybVJlYmFsYW5jZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMub25TdG9ybURlY2lzaW9uKCdyZWJhbGFuY2UnKSk7XG5cbiAgICAvLyBSZXBvcnQgQ1RBc1xuICAgIHRoaXMuYnRuUGxheUFnYWluLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5UmViYWxhbmNlKCk7XG4gICAgICB0aGlzLnJ1bkNvdW50ICs9IDE7XG4gICAgICBjb25zdCBzbmFwID0gdGhpcy5zaW0uZ2V0U25hcHNob3QoKTtcbiAgICAgIHRoaXMuc2ltLnJlc2V0KHNuYXAubGlmZVN0YWdlLCBzbmFwLnRhcmdldEFsbG9jYXRpb24sIDIwMjYwNCArIHRoaXMucnVuQ291bnQgKiA3OTE5LCAncGxheWluZycpO1xuICAgICAgdGhpcy5zaW0uc2V0UGxheWluZyh0cnVlKTtcbiAgICAgIHRoaXMuc3luY1VJKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0blRyeU90aGVyU3RhZ2UuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlSZWJhbGFuY2UoKTtcbiAgICAgIGNvbnN0IHNuYXAgPSB0aGlzLnNpbS5nZXRTbmFwc2hvdCgpO1xuICAgICAgY29uc3QgbmV4dFN0YWdlOiBMaWZlU3RhZ2VJZCA9IHNuYXAubGlmZVN0YWdlID09PSAnYWdlMjUnID8gJ2FnZTYwJyA6ICdhZ2UyNSc7XG4gICAgICB0aGlzLnNlbGVjdGVkVGl0bGVTdGFnZSA9IG5leHRTdGFnZTtcbiAgICAgIHRoaXMuc2ltLnJlc2V0KG5leHRTdGFnZSwgc25hcC50YXJnZXRBbGxvY2F0aW9uLCBzbmFwLnNlZWQsICdwbGF5aW5nJyk7XG4gICAgICB0aGlzLnNpbS5zZXRQbGF5aW5nKHRydWUpO1xuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICB9KTtcblxuICAgIC8vIEtleWJvYXJkIHNob3J0Y3V0cyAoU3BhY2UgPSBwbGF5L3BhdXNlIG9yIHN0YXJ0LCBFbnRlciA9IHN0YXJ0LCBSaWdodCA9IHN0ZXAgKzFZLCAxLzIvMyBkdXJpbmcgc3Rvcm0pXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgY29uc3Qgc25hcCA9IHRoaXMuc2ltLmdldFNuYXBzaG90KCk7XG4gICAgICBpZiAoc25hcC5zY3JlZW4gPT09ICd0aXRsZScgJiYgKGUuY29kZSA9PT0gJ1NwYWNlJyB8fCBlLmNvZGUgPT09ICdFbnRlcicpKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5idG5TdGFydC5jbGljaygpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoc25hcC5zY3JlZW4gPT09ICdzdG9ybScpIHtcbiAgICAgICAgaWYgKGUua2V5ID09PSAnMScpIHRoaXMub25TdG9ybURlY2lzaW9uKCdwYW5pY19zZWxsJyk7XG4gICAgICAgIGVsc2UgaWYgKGUua2V5ID09PSAnMicpIHRoaXMub25TdG9ybURlY2lzaW9uKCdyaWRlX291dCcpO1xuICAgICAgICBlbHNlIGlmIChlLmtleSA9PT0gJzMnKSB0aGlzLm9uU3Rvcm1EZWNpc2lvbigncmViYWxhbmNlJyk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChzbmFwLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICAgIGlmIChlLmNvZGUgPT09ICdTcGFjZScpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy5idG5QbGF5LmNsaWNrKCk7XG4gICAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnQXJyb3dSaWdodCcpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy5idG5TdGVwLmNsaWNrKCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgb25TdG9ybURlY2lzaW9uKGNob2ljZTogU3Rvcm1EZWNpc2lvblR5cGUpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgaWYgKGNob2ljZSA9PT0gJ3BhbmljX3NlbGwnKSB0aGlzLmF1ZGlvLnBsYXlQYW5pY0xvY2soKTtcbiAgICBlbHNlIGlmIChjaG9pY2UgPT09ICdyZWJhbGFuY2UnKSB0aGlzLmF1ZGlvLnBsYXlSZWJhbGFuY2UoKTtcbiAgICBlbHNlIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG5cbiAgICB0aGlzLnNpbS5yZXNvbHZlU3Rvcm0oY2hvaWNlKTtcbiAgICB0aGlzLnN5bmNVSSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVTaW1FdmVudHMoXG4gICAgdHJpZ2dlcmVkU3Rvcm06IGJvb2xlYW4sXG4gICAgZmluaXNoZWQ6IGJvb2xlYW4sXG4gICAgcmVnaW1lQ2hhbmdlZDogc3RyaW5nIHwgbnVsbFxuICApOiB2b2lkIHtcbiAgICBpZiAodHJpZ2dlcmVkU3Rvcm0pIHtcbiAgICAgIHRoaXMud2VhdGhlclJlbmRlcmVyLnRyaWdnZXJMaWdodG5pbmdGbGFzaCgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5U3Rvcm1BbGVydCgpO1xuICAgIH0gZWxzZSBpZiAoZmluaXNoZWQpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVZpY3RvcnlGYW5mYXJlKCk7XG4gICAgfSBlbHNlIGlmIChyZWdpbWVDaGFuZ2VkID09PSAnYnVsbCcpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUJ1bGxDaGltZSgpO1xuICAgIH0gZWxzZSBpZiAocmVnaW1lQ2hhbmdlZCA9PT0gJ2NyYXNoJyB8fCByZWdpbWVDaGFuZ2VkID09PSAncmF0ZV9zaG9jaycpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVN0b3JtQWxlcnQoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZVJlc2l6ZSA9ICgpOiB2b2lkID0+IHtcbiAgICB0aGlzLndlYXRoZXJSZW5kZXJlci5yZXNpemUoKTtcbiAgICB0aGlzLmNoYXJ0UmVuZGVyZXIucmVzaXplKCk7XG4gICAgdGhpcy5waWVSZW5kZXJlci5yZXNpemUoKTtcbiAgfTtcblxuICBwcml2YXRlIGxvb3AgPSAobm93TXM6IG51bWJlcik6IHZvaWQgPT4ge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oMC4wNSwgTWF0aC5tYXgoMCwgKG5vd01zIC0gdGhpcy5sYXN0RnJhbWVNcykgLyAxMDAwKSk7XG4gICAgdGhpcy5sYXN0RnJhbWVNcyA9IG5vd01zO1xuXG4gICAgY29uc3QgdGlja1JlcyA9IHRoaXMuc2ltLnRpY2soZHQpO1xuICAgIGlmICh0aWNrUmVzLmFkdmFuY2VkUXVhcnRlciB8fCB0aWNrUmVzLnRyaWdnZXJlZFN0b3JtIHx8IHRpY2tSZXMuZmluaXNoZWQpIHtcbiAgICAgIHRoaXMuaGFuZGxlU2ltRXZlbnRzKHRpY2tSZXMudHJpZ2dlcmVkU3Rvcm0sIHRpY2tSZXMuZmluaXNoZWQsIHRpY2tSZXMucmVnaW1lQ2hhbmdlZCk7XG4gICAgICB0aGlzLnN5bmNVSSgpO1xuICAgIH1cblxuICAgIHRoaXMud2VhdGhlclJlbmRlcmVyLnVwZGF0ZUFuZFJlbmRlcihkdCk7XG4gICAgdGhpcy5zeW5jV2luZG93R2FtZVN0YXRlKCk7XG5cbiAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRoaXMubG9vcCk7XG4gIH07XG5cbiAgcHJpdmF0ZSBzeW5jVUkoKTogdm9pZCB7XG4gICAgY29uc3Qgc25hcCA9IHRoaXMuc2ltLmdldFNuYXBzaG90KCk7XG4gICAgY29uc3QgcmVnaW1lTWV0YSA9IFJFR0lNRV9NRVRBW3NuYXAuY3VycmVudFdlYXRoZXIucmVnaW1lXTtcbiAgICBjb25zdCBzdGFnZUNmZyA9IExJRkVfU1RBR0VTW3NuYXAubGlmZVN0YWdlXTtcblxuICAgIC8vIFdlYXRoZXIgY2FudmFzIHJlZ2ltZVxuICAgIHRoaXMud2VhdGhlclJlbmRlcmVyLnNldFJlZ2ltZShzbmFwLmN1cnJlbnRXZWF0aGVyLnJlZ2ltZSk7XG5cbiAgICAvLyBIZWFkZXJcbiAgICBjb25zdCB5clN0ciA9IFN0cmluZyhzbmFwLnllYXIpLnBhZFN0YXJ0KDIsICcwJyk7XG4gICAgdGhpcy5odWRZZWFyLnRleHRDb250ZW50ID0gYFlSICR7eXJTdHJ9IC8gMjBgO1xuICAgIHRoaXMuaHVkQWdlLnRleHRDb250ZW50ID0gYEFHRSAke01hdGguZmxvb3Ioc25hcC5jdXJyZW50QWdlKX1gO1xuICAgIHRoaXMuaHVkUHJvZ3Jlc3Muc3R5bGUud2lkdGggPSBgJHsoc25hcC5xdWFydGVySW5kZXggLyBzbmFwLnRvdGFsUXVhcnRlcnMpICogMTAwfSVgO1xuXG4gICAgdGhpcy5idG5TdGFnZTI1LmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHNuYXAubGlmZVN0YWdlID09PSAnYWdlMjUnKTtcbiAgICB0aGlzLmJ0blN0YWdlNjAuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgc25hcC5saWZlU3RhZ2UgPT09ICdhZ2U2MCcpO1xuXG4gICAgdGhpcy5idG5QbGF5LnRleHRDb250ZW50ID0gc25hcC5pc1BsYXlpbmcgPyAnXHUyNzVBXHUyNzVBIFBhdXNlJyA6ICdcdTI1QjYgUGxheSc7XG4gICAgdGhpcy5idG5TcGVlZC50ZXh0Q29udGVudCA9IGAke3NuYXAuc3BlZWR9XHUwMEQ3YDtcbiAgICB0aGlzLmJ0blNwZWVkLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZS1zcGVlZCcsIHNuYXAuc3BlZWQgPT09IDIpO1xuXG4gICAgLy8gV2VhdGhlciBiYW5uZXJcbiAgICB0aGlzLndlYXRoZXJCYW5uZXIuc3R5bGUuYm9yZGVyTGVmdENvbG9yID0gcmVnaW1lTWV0YS5jb2xvcjtcbiAgICB0aGlzLndlYXRoZXJJY29uLnRleHRDb250ZW50ID0gcmVnaW1lTWV0YS5pY29uO1xuICAgIHRoaXMud2VhdGhlckljb24uc3R5bGUuY29sb3IgPSByZWdpbWVNZXRhLmNvbG9yO1xuICAgIHRoaXMud2VhdGhlckljb24uc3R5bGUuYmFja2dyb3VuZCA9IHJlZ2ltZU1ldGEuYmc7XG4gICAgdGhpcy53ZWF0aGVySGVhZGxpbmUudGV4dENvbnRlbnQgPVxuICAgICAgc25hcC5xdWFydGVySW5kZXggPT09IDAgPyAnT2JzZXJ2YXRvcnkgUmVhZHkgXHUyMDE0IFN0ZWFkeSBXaW5kcycgOiBzbmFwLmN1cnJlbnRXZWF0aGVyLmhlYWRsaW5lO1xuICAgIHRoaXMud2VhdGhlclN1YnRpdGxlLnRleHRDb250ZW50ID1cbiAgICAgIHNuYXAucXVhcnRlckluZGV4ID09PSAwXG4gICAgICAgID8gJ1BpY2sgYSBwcmVzZXQgb3IgZHJhZyBhbGxvY2F0aW9uIHNsaWRlcnMsIHRoZW4gcHJlc3MgUGxheSBvciBTdGVwICsxWS4nXG4gICAgICAgIDogc25hcC5jdXJyZW50V2VhdGhlci5zdWJ0aXRsZTtcbiAgICB0aGlzLmh1ZEluZmxhdGlvbi50ZXh0Q29udGVudCA9IGAke3NuYXAuYW5udWFsaXplZEluZmxhdGlvblBjdC50b0ZpeGVkKDEpfSUveXJgO1xuICAgIHRoaXMuaHVkSW5mbGF0aW9uLnN0eWxlLmNvbG9yID0gc25hcC5hbm51YWxpemVkSW5mbGF0aW9uUGN0ID49IDUuNSA/ICcjZmI3MTg1JyA6ICcjZmJiZjI0JztcblxuICAgIC8vIEtQSXNcbiAgICB0aGlzLmtwaVJlYWwudGV4dENvbnRlbnQgPSBmbXRNb25leShzbmFwLnJlYWxWYWx1ZSk7XG4gICAgdGhpcy5rcGlSZWFsLmNsYXNzTmFtZSA9IGBrcGktdmFsdWUgJHtzbmFwLnJlYWxWYWx1ZSA+PSBTVEFSVElOR19DQVBJVEFMID8gJ2VtZXJhbGQnIDogJ2NyaW1zb24nfWA7XG4gICAgdGhpcy5rcGlOb21pbmFsLnRleHRDb250ZW50ID0gZm10TW9uZXkoc25hcC5ub21pbmFsVmFsdWUpO1xuICAgIHRoaXMua3BpQ3BpU3ViLnRleHRDb250ZW50ID0gYENQSTogJHtzbmFwLmNwaS50b0ZpeGVkKDIpfVx1MDBENyAoKyR7c25hcC5jdW11bGF0aXZlSW5mbGF0aW9uUGN0LnRvRml4ZWQoMCl9JSlgO1xuICAgIHRoaXMua3BpUmV0dXJuLnRleHRDb250ZW50ID0gZm10U2lnbmVkUGN0KHNuYXAucmVhbFJldHVyblBjdCk7XG4gICAgdGhpcy5rcGlSZXR1cm4uY2xhc3NOYW1lID0gYGtwaS12YWx1ZSAke3NuYXAucmVhbFJldHVyblBjdCA+PSAwID8gJ2VtZXJhbGQnIDogJ2NyaW1zb24nfWA7XG4gICAgdGhpcy5rcGlEcmF3ZG93bi50ZXh0Q29udGVudCA9IGAtJHtzbmFwLm1heERyYXdkb3duUGN0LnRvRml4ZWQoMSl9JWA7XG5cbiAgICAvLyBTdGFnZSBOb3RlXG4gICAgdGhpcy5zdGFnZU5vdGUuaW5uZXJIVE1MID0gYDxzdHJvbmc+JHtzdGFnZUNmZy5sYWJlbH08L3N0cm9uZz4ke3N0YWdlQ2ZnLmRlc2NyaXB0aW9ufWA7XG5cbiAgICAvLyBQcmVzZXRzIGFjdGl2ZSBzdGF0ZVxuICAgIGZvciAoY29uc3QgW2lkLCBidG5dIG9mIHRoaXMucHJlc2V0QnV0dG9ucy5lbnRyaWVzKCkpIHtcbiAgICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBzbmFwLmFjdGl2ZVByZXNldElkID09PSBpZCk7XG4gICAgfVxuXG4gICAgLy8gQWxsb2NhdGlvbiBzbGlkZXJzICYgUGllIGNoYXJ0XG4gICAgZm9yIChjb25zdCBrZXkgb2YgQVNTRVRfS0VZUykge1xuICAgICAgY29uc3QgcGN0ID0gc25hcC5jdXJyZW50QWxsb2NhdGlvbltrZXldO1xuICAgICAgdGhpcy5zbGlkZXJJbnB1dHNba2V5XS52YWx1ZSA9IFN0cmluZyhwY3QpO1xuICAgICAgdGhpcy5zbGlkZXJQY3RMYWJlbHNba2V5XS50ZXh0Q29udGVudCA9IGAke3BjdH0lYDtcbiAgICB9XG4gICAgdGhpcy5waWVSZW5kZXJlci5yZW5kZXIoc25hcC5jdXJyZW50QWxsb2NhdGlvbik7XG5cbiAgICAvLyBEdWFsLWxpbmUgY2hhcnRcbiAgICB0aGlzLmNoYXJ0UmVuZGVyZXIucmVuZGVyKHNuYXApO1xuXG4gICAgLy8gTW9kYWxzIHZpc2liaWxpdHlcbiAgICBjb25zdCBhcHBTaGVsbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhcHAtc2hlbGwnKTtcbiAgICBpZiAoYXBwU2hlbGwpIHtcbiAgICAgIGFwcFNoZWxsLmNsYXNzTGlzdC50b2dnbGUoJ3RpdGxlLW9wZW4nLCBzbmFwLnNjcmVlbiA9PT0gJ3RpdGxlJyk7XG4gICAgfVxuICAgIHRoaXMudGl0bGVNb2RhbC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzbmFwLnNjcmVlbiAhPT0gJ3RpdGxlJyk7XG4gICAgdGhpcy5zdG9ybU1vZGFsLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHNuYXAuc2NyZWVuICE9PSAnc3Rvcm0nKTtcbiAgICB0aGlzLnJlcG9ydE1vZGFsLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHNuYXAuc2NyZWVuICE9PSAnZ2FtZW92ZXInKTtcblxuICAgIGlmIChzbmFwLnNjcmVlbiA9PT0gJ3N0b3JtJykge1xuICAgICAgdGhpcy5zdG9ybUJhZGdlLnRleHRDb250ZW50ID0gYFx1MjZBMSBZRUFSICR7c25hcC5jdXJyZW50V2VhdGhlci55ZWFyfSBcdTAwQjcgQUdFICR7TWF0aC5mbG9vcihcbiAgICAgICAgc25hcC5jdXJyZW50QWdlXG4gICAgICApfSBcdTAwQjcgTUFSS0VUIFNUT1JNYDtcbiAgICAgIHRoaXMuc3Rvcm1UaXRsZS50ZXh0Q29udGVudCA9IHNuYXAuY3VycmVudFdlYXRoZXIuc3Rvcm1UaXRsZSA/PyAnTWFya2V0IFN0b3JtIEFsZXJ0JztcbiAgICAgIHRoaXMuc3Rvcm1Qcm9tcHQudGV4dENvbnRlbnQgPSBgJHtzbmFwLmN1cnJlbnRXZWF0aGVyLnN0b3JtUHJvbXB0ID8/ICcnfSBDdXJyZW50IHJlYWwgcHVyY2hhc2luZyBwb3dlcjogJHtmbXRNb25leShcbiAgICAgICAgc25hcC5yZWFsVmFsdWVcbiAgICAgICl9LmA7XG4gICAgfVxuXG4gICAgaWYgKHNuYXAuc2NyZWVuID09PSAnZ2FtZW92ZXInKSB7XG4gICAgICB0aGlzLnJlbmRlclJlcG9ydChzbmFwKTtcbiAgICB9XG5cbiAgICB0aGlzLnN5bmNXaW5kb3dHYW1lU3RhdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyUmVwb3J0KHNuYXA6IFNpbXVsYXRpb25TbmFwc2hvdCk6IHZvaWQge1xuICAgIGNvbnN0IHN0YWdlQ2ZnID0gTElGRV9TVEFHRVNbc25hcC5saWZlU3RhZ2VdO1xuICAgIHRoaXMucmVwb3J0RXllYnJvdy50ZXh0Q29udGVudCA9IGAyMC1ZRUFSIE9CU0VSVkFUT1JZIFJFUE9SVCBcdTAwQjcgJHtzdGFnZUNmZy5zaG9ydExhYmVsLnRvVXBwZXJDYXNlKCl9YDtcblxuICAgIGxldCBoZWFkbGluZSA9ICdTdGVhZHkgUHVyY2hhc2luZyBQb3dlcic7XG4gICAgaWYgKHNuYXAucmVhbFJldHVyblBjdCA+PSA5MCkgaGVhZGxpbmUgPSAnTWFzdGVyIG9mIExvbmctSG9yaXpvbiBDb21wb3VuZGluZyEnO1xuICAgIGVsc2UgaWYgKHNuYXAucmVhbFJldHVyblBjdCA+PSAzNSkgaGVhZGxpbmUgPSAnU3Ryb25nIEluZmxhdGlvbi1CZWF0aW5nIEdyb3d0aCEnO1xuICAgIGVsc2UgaWYgKHNuYXAucmVhbFJldHVyblBjdCA+PSAwKSBoZWFkbGluZSA9ICdQdXJjaGFzaW5nIFBvd2VyIFByZXNlcnZlZCc7XG4gICAgZWxzZSBoZWFkbGluZSA9ICdQdXJjaGFzaW5nIFBvd2VyIEVyb2RlZCBieSBTdG9ybXMgJiBJbmZsYXRpb24nO1xuICAgIHRoaXMucmVwb3J0SGVhZGxpbmUudGV4dENvbnRlbnQgPSBoZWFkbGluZTtcblxuICAgIHRoaXMucmVwUmVhbC50ZXh0Q29udGVudCA9IGZtdE1vbmV5KHNuYXAucmVhbFZhbHVlKTtcbiAgICB0aGlzLnJlcFJlYWwuY2xhc3NOYW1lID0gYGtwaS12YWx1ZSAke3NuYXAucmVhbFZhbHVlID49IFNUQVJUSU5HX0NBUElUQUwgPyAnZW1lcmFsZCcgOiAnY3JpbXNvbid9YDtcbiAgICB0aGlzLnJlcFJldHVybi50ZXh0Q29udGVudCA9IGZtdFNpZ25lZFBjdChzbmFwLnJlYWxSZXR1cm5QY3QpO1xuICAgIHRoaXMucmVwUmV0dXJuLmNsYXNzTmFtZSA9IGBrcGktdmFsdWUgJHtzbmFwLnJlYWxSZXR1cm5QY3QgPj0gMCA/ICdlbWVyYWxkJyA6ICdjcmltc29uJ31gO1xuICAgIHRoaXMucmVwTm9taW5hbC50ZXh0Q29udGVudCA9IGZtdE1vbmV5KHNuYXAubm9taW5hbFZhbHVlKTtcbiAgICB0aGlzLnJlcERyYXdkb3duLnRleHRDb250ZW50ID0gYC0ke3NuYXAubWF4RHJhd2Rvd25QY3QudG9GaXhlZCgxKX0lYDtcblxuICAgIC8vIFRhaWxvcmVkIGVkdWNhdGlvbmFsIHRha2Vhd2F5XG4gICAgY29uc3QgaW5kZXhCZW5jaCA9IHNuYXAuYmVuY2htYXJrcy5maW5kKChiKSA9PiBiLnByZXNldElkID09PSAnZGl2ZXJzaWZpZWRfaW5kZXgnKTtcbiAgICBjb25zdCBjYXNoQmVuY2ggPSBzbmFwLmJlbmNobWFya3MuZmluZCgoYikgPT4gYi5wcmVzZXRJZCA9PT0gJ2Nhc2hfbWF0dHJlc3MnKTtcbiAgICBsZXQgaW5zaWdodCA9ICcnO1xuICAgIGlmIChzbmFwLnBhbmljU29sZENvdW50ID4gMCkge1xuICAgICAgaW5zaWdodCA9IGBZb3UgcGFuaWMtc29sZCAke3NuYXAucGFuaWNTb2xkQ291bnR9IHRpbWUke3NuYXAucGFuaWNTb2xkQ291bnQgPiAxID8gJ3MnIDogJyd9LCBsb2NraW5nIGluIGxvc3NlcyBpbiBDYXNoIHdoaWxlIG1hcmtldHMgbGF0ZXIgcmVjb3ZlcmVkLiBOb3RpY2UgaG93IENhc2ggbG9zdCBwdXJjaGFzaW5nIHBvd2VyIHRvICske3NuYXAuY3VtdWxhdGl2ZUluZmxhdGlvblBjdC50b0ZpeGVkKFxuICAgICAgICAwXG4gICAgICApfSUgY3VtdWxhdGl2ZSBpbmZsYXRpb24uYDtcbiAgICB9IGVsc2UgaWYgKHNuYXAuY3VycmVudEFsbG9jYXRpb24uY2FzaCA+PSA4MCkge1xuICAgICAgaW5zaWdodCA9IGBIb2xkaW5nIG1vc3RseSBDYXNoIGF2b2lkZWQgbWFya2V0IHZvbGF0aWxpdHksIGJ1dCArJHtzbmFwLmN1bXVsYXRpdmVJbmZsYXRpb25QY3QudG9GaXhlZChcbiAgICAgICAgMFxuICAgICAgKX0lIGN1bXVsYXRpdmUgaW5mbGF0aW9uIHNpbGVudGx5IGVyb2RlZCB5b3VyIHJlYWwgcHVyY2hhc2luZyBwb3dlciB0byAke2ZtdE1vbmV5KHNuYXAucmVhbFZhbHVlKX0uYDtcbiAgICB9IGVsc2UgaWYgKHNuYXAucmViYWxhbmNlZENvdW50ID4gMCkge1xuICAgICAgaW5zaWdodCA9IGBHcmVhdCBkaXNjaXBsaW5lISBCeSByZWJhbGFuY2luZyBpbnRvIGRpc2NvdW50ZWQgYXNzZXRzICR7c25hcC5yZWJhbGFuY2VkQ291bnR9IHRpbWUke1xuICAgICAgICBzbmFwLnJlYmFsYW5jZWRDb3VudCA+IDEgPyAncycgOiAnJ1xuICAgICAgfSBkdXJpbmcgbWFya2V0IHN0b3JtcyBpbnN0ZWFkIG9mIHBhbmljLXNlbGxpbmcsIHlvdSBoYXJuZXNzZWQgbG9uZy10ZXJtIGNvbXBvdW5kaW5nLmA7XG4gICAgfSBlbHNlIGlmIChpbmRleEJlbmNoICYmIGNhc2hCZW5jaCkge1xuICAgICAgaW5zaWdodCA9IGBPdmVyIHRoZXNlIDIwIHllYXJzICgrJHtzbmFwLmN1bXVsYXRpdmVJbmZsYXRpb25QY3QudG9GaXhlZChcbiAgICAgICAgMFxuICAgICAgKX0lIGN1bXVsYXRpdmUgaW5mbGF0aW9uKSwgYSBEaXZlcnNpZmllZCBJbmRleCBNaXggcmVhY2hlZCAke2ZtdE1vbmV5KFxuICAgICAgICBpbmRleEJlbmNoLmZpbmFsUmVhbFxuICAgICAgKX0gcmVhbCB2YWx1ZSB2cy4gJHtmbXRNb25leShjYXNoQmVuY2guZmluYWxSZWFsKX0gZm9yIENhc2ggdW5kZXIgYSBtYXR0cmVzcy5gO1xuICAgIH1cbiAgICB0aGlzLnJlcG9ydEluc2lnaHQudGV4dENvbnRlbnQgPSBpbnNpZ2h0O1xuXG4gICAgLy8gQXJjaGV0eXBlIGNvbXBhcmlzb24gYmFycyAocGxheWVyICsgNCBhcmNoZXR5cGVzKVxuICAgIGNvbnN0IHJvd3MgPSBbXG4gICAgICB7XG4gICAgICAgIG5hbWU6ICdZb3VyIFBvcnRmb2xpbycsXG4gICAgICAgIGNvbG9yOiAnIzEwYjk4MScsXG4gICAgICAgIHJlYWw6IHNuYXAucmVhbFZhbHVlLFxuICAgICAgICBpc1BsYXllcjogdHJ1ZSxcbiAgICAgIH0sXG4gICAgICAuLi5zbmFwLmJlbmNobWFya3MubWFwKChiKSA9PiAoe1xuICAgICAgICBuYW1lOiBiLm5hbWUsXG4gICAgICAgIGNvbG9yOiBiLmNvbG9yLFxuICAgICAgICByZWFsOiBiLmZpbmFsUmVhbCxcbiAgICAgICAgaXNQbGF5ZXI6IGZhbHNlLFxuICAgICAgfSkpLFxuICAgIF07XG5cbiAgICBjb25zdCBtYXhSZWFsID0gTWF0aC5tYXgoU1RBUlRJTkdfQ0FQSVRBTCAqIDEuMiwgLi4ucm93cy5tYXAoKHIpID0+IHIucmVhbCkpO1xuICAgIHRoaXMuYmVuY2hMaXN0LmlubmVySFRNTCA9ICcnO1xuICAgIGZvciAoY29uc3QgciBvZiByb3dzKSB7XG4gICAgICBjb25zdCBwY3RXaWR0aCA9IE1hdGgubWF4KDQsIE1hdGgubWluKDEwMCwgKHIucmVhbCAvIG1heFJlYWwpICogMTAwKSk7XG4gICAgICBjb25zdCByb3dFbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgcm93RWwuY2xhc3NOYW1lID0gYGJlbmNoLXJvdyAke3IuaXNQbGF5ZXIgPyAncGxheWVyLXJvdycgOiAnJ31gO1xuICAgICAgcm93RWwuaW5uZXJIVE1MID0gYFxuICAgICAgICA8c3BhbiBzdHlsZT1cImZvbnQtd2VpZ2h0OiR7ci5pc1BsYXllciA/ICc3MDAnIDogJzQwMCd9O2NvbG9yOiR7ci5pc1BsYXllciA/ICcjNmVlN2I3JyA6ICcjZTJlOGYwJ31cIj4ke3IubmFtZX08L3NwYW4+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJiZW5jaC1iYXItdHJhY2tcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYmVuY2gtYmFyLWZpbGxcIiBzdHlsZT1cIndpZHRoOiR7cGN0V2lkdGgudG9GaXhlZCgxKX0lO2JhY2tncm91bmQ6JHtyLmNvbG9yfVwiPjwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCJiZW5jaC12YWxcIj4ke2ZtdE1vbmV5KHIucmVhbCl9PC9zcGFuPlxuICAgICAgYDtcbiAgICAgIHRoaXMuYmVuY2hMaXN0LmFwcGVuZENoaWxkKHJvd0VsKTtcbiAgICB9XG5cbiAgICB0aGlzLmJ0blRyeU90aGVyU3RhZ2UudGV4dENvbnRlbnQgPVxuICAgICAgc25hcC5saWZlU3RhZ2UgPT09ICdhZ2UyNScgPyAnVHJ5IEFnZSA2MCBcdTIxOTIgODAnIDogJ1RyeSBBZ2UgMjUgXHUyMTkyIDQ1JztcbiAgfVxuXG4gIHByaXZhdGUgcmVnaXN0ZXJXaW5kb3dHYW1lSGFuZGxlKCk6IHZvaWQge1xuICAgIGNvbnN0IHNuYXAgPSB0aGlzLnNpbS5nZXRTbmFwc2hvdCgpO1xuICAgIHdpbmRvdy5nYW1lID0ge1xuICAgICAgc3RhdGU6IHtcbiAgICAgICAgc2NyZWVuOiBzbmFwLnNjcmVlbiA9PT0gJ3N0b3JtJyA/ICdwbGF5aW5nJyA6IHNuYXAuc2NyZWVuLFxuICAgICAgICBzY29yZTogTWF0aC5yb3VuZChzbmFwLnJlYWxWYWx1ZSksXG4gICAgICAgIGxpdmVzOiBNYXRoLm1heCgwLCAzIC0gc25hcC5wYW5pY1NvbGRDb3VudCksXG4gICAgICAgIHBsYXllcjoge1xuICAgICAgICAgIGFnZTogTWF0aC5mbG9vcihzbmFwLmN1cnJlbnRBZ2UpLFxuICAgICAgICAgIHJlYWxWYWx1ZTogTWF0aC5yb3VuZChzbmFwLnJlYWxWYWx1ZSksXG4gICAgICAgICAgbm9taW5hbFZhbHVlOiBNYXRoLnJvdW5kKHNuYXAubm9taW5hbFZhbHVlKSxcbiAgICAgICAgICBhbGxvY2F0aW9uOiBzbmFwLmN1cnJlbnRBbGxvY2F0aW9uLFxuICAgICAgICB9LFxuICAgICAgICB5ZWFyOiBzbmFwLnllYXIsXG4gICAgICAgIHF1YXJ0ZXJJbmRleDogc25hcC5xdWFydGVySW5kZXgsXG4gICAgICAgIHJlZ2ltZTogc25hcC5jdXJyZW50V2VhdGhlci5yZWdpbWUsXG4gICAgICAgIHN0b3JtQWN0aXZlOiBzbmFwLnNjcmVlbiA9PT0gJ3N0b3JtJyxcbiAgICAgIH0sXG4gICAgICBzaW06IChzZWNvbmRzOiBudW1iZXIpID0+IHtcbiAgICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLmNlaWwoc2Vjb25kcyAvIDAuMDUpKTtcbiAgICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICAgIHRoaXMuc2ltLnRpY2soZHQpO1xuICAgICAgICAgIHRoaXMud2VhdGhlclJlbmRlcmVyLnVwZGF0ZUFuZFJlbmRlcihkdCk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgIH0sXG4gICAgICBwYXVzZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnNpbS5zZXRQbGF5aW5nKGZhbHNlKTtcbiAgICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgIH0sXG4gICAgICByZXN1bWU6ICgpID0+IHtcbiAgICAgICAgdGhpcy5zaW0uc2V0UGxheWluZyh0cnVlKTtcbiAgICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgIH0sXG4gICAgICBzdGFydFJ1bjogKHN0YWdlPzogTGlmZVN0YWdlSWQpID0+IHtcbiAgICAgICAgdGhpcy5zaW0uc3RhcnRGcm9tVGl0bGUoc3RhZ2UgPz8gdGhpcy5zZWxlY3RlZFRpdGxlU3RhZ2UpO1xuICAgICAgICB0aGlzLnN5bmNVSSgpO1xuICAgICAgfSxcbiAgICAgIGNob29zZVN0b3JtOiAoY2hvaWNlOiBTdG9ybURlY2lzaW9uVHlwZSkgPT4ge1xuICAgICAgICB0aGlzLm9uU3Rvcm1EZWNpc2lvbihjaG9pY2UpO1xuICAgICAgfSxcbiAgICAgIHN0ZXBZZWFyOiAoKSA9PiB7XG4gICAgICAgIHRoaXMuc2ltLnN0ZXBPbmVZZWFyKCk7XG4gICAgICAgIHRoaXMuc3luY1VJKCk7XG4gICAgICB9LFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHN5bmNXaW5kb3dHYW1lU3RhdGUoKTogdm9pZCB7XG4gICAgaWYgKCF3aW5kb3cuZ2FtZSkgcmV0dXJuO1xuICAgIGNvbnN0IHNuYXAgPSB0aGlzLnNpbS5nZXRTbmFwc2hvdCgpO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLnNjcmVlbiA9IHNuYXAuc2NyZWVuID09PSAnc3Rvcm0nID8gJ3BsYXlpbmcnIDogc25hcC5zY3JlZW47XG4gICAgd2luZG93LmdhbWUuc3RhdGUuc2NvcmUgPSBNYXRoLnJvdW5kKHNuYXAucmVhbFZhbHVlKTtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5saXZlcyA9IE1hdGgubWF4KDAsIDMgLSBzbmFwLnBhbmljU29sZENvdW50KTtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5wbGF5ZXIgPSB7XG4gICAgICBhZ2U6IE1hdGguZmxvb3Ioc25hcC5jdXJyZW50QWdlKSxcbiAgICAgIHJlYWxWYWx1ZTogTWF0aC5yb3VuZChzbmFwLnJlYWxWYWx1ZSksXG4gICAgICBub21pbmFsVmFsdWU6IE1hdGgucm91bmQoc25hcC5ub21pbmFsVmFsdWUpLFxuICAgICAgYWxsb2NhdGlvbjogc25hcC5jdXJyZW50QWxsb2NhdGlvbixcbiAgICB9O1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLnllYXIgPSBzbmFwLnllYXI7XG4gICAgd2luZG93LmdhbWUuc3RhdGUucXVhcnRlckluZGV4ID0gc25hcC5xdWFydGVySW5kZXg7XG4gICAgd2luZG93LmdhbWUuc3RhdGUucmVnaW1lID0gc25hcC5jdXJyZW50V2VhdGhlci5yZWdpbWU7XG4gICAgd2luZG93LmdhbWUuc3RhdGUuc3Rvcm1BY3RpdmUgPSBzbmFwLnNjcmVlbiA9PT0gJ3N0b3JtJztcbiAgfVxufVxuXG53aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignRE9NQ29udGVudExvYWRlZCcsICgpID0+IHtcbiAgbmV3IFBvcnRmb2xpb1N0b3JtV2F0Y2hBcHAoKTtcbn0pO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7QUE0REEsTUFBTSwwQkFBMEI7QUFHaEMsTUFBTSxtQkFBbUIsb0JBQUksUUFBMkI7QUFFeEQsV0FBUyxnQkFBOEM7QUFDckQsV0FBUSxXQUErQztBQUFBLEVBQ3pEO0FBRUEsV0FBUyxnQkFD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SSxPQUFPLEtBQUs7QUFDOUIsaUJBQUssSUFBSSxLQUFLLEVBQUU7QUFDaEIsaUJBQUssZ0JBQWdCLGdCQUFnQixFQUFFO0FBQUEsVUFDekM7QUFDQSxlQUFLLE9BQU87QUFBQSxRQUNkO0FBQUEsUUFDQSxPQUFPLE1BQU07QUFDWCxlQUFLLElBQUksV0FBVyxLQUFLO0FBQ3pCLGVBQUssT0FBTztBQUFBLFFBQ2Q7QUFBQSxRQUNBLFFBQVEsTUFBTTtBQUNaLGVBQUssSUFBSSxXQUFXLElBQUk7QUFDeEIsZUFBSyxPQUFPO0FBQUEsUUFDZDtBQUFBLFFBQ0EsVUFBVSxDQUFDLFVBQXdCO0FBQ2pDLGVBQUssSUFBSSxlQUFlLFNBQVMsS0FBSyxrQkFBa0I7QUFDeEQsZUFBSyxPQUFPO0FBQUEsUUFDZDtBQUFBLFFBQ0EsYUFBYSxDQUFDLFdBQThCO0FBQzFDLGVBQUssZ0JBQWdCLE1BQU07QUFBQSxRQUM3QjtBQUFBLFFBQ0EsVUFBVSxNQUFNO0FBQ2QsZUFBSyxJQUFJLFlBQVk7QUFDckIsZUFBSyxPQUFPO0FBQUEsUUFDZDtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQUEsSUFFUSxzQkFBNEI7QUFDbEMsVUFBSSxDQUFDLE9BQU8sS0FBTTtBQUNsQixZQUFNLE9BQU8sS0FBSyxJQUFJLFlBQVk7QUFDbEMsYUFBTyxLQUFLLE1BQU0sU0FBUyxLQUFLLFdBQVcsVUFBVSxZQUFZLEtBQUs7QUFDdEUsYUFBTyxLQUFLLE1BQU0sUUFBUSxLQUFLLE1BQU0sS0FBSyxTQUFTO0FBQ25ELGFBQU8sS0FBSyxNQUFNLFFBQVEsS0FBSyxJQUFJLEdBQUcsSUFBSSxLQUFLLGNBQWM7QUFDN0QsYUFBTyxLQUFLLE1BQU0sU0FBUztBQUFBLFFBQ3pCLEtBQUssS0FBSyxNQUFNLEtBQUssVUFBVTtBQUFBLFFBQy9CLFdBQVcsS0FBSyxNQUFNLEtBQUssU0FBUztBQUFBLFFBQ3BDLGNBQWMsS0FBSyxNQUFNLEtBQUssWUFBWTtBQUFBLFFBQzFDLFlBQVksS0FBSztBQUFBLE1BQ25CO0FBQ0EsYUFBTyxLQUFLLE1BQU0sT0FBTyxLQUFLO0FBQzlCLGFBQU8sS0FBSyxNQUFNLGVBQWUsS0FBSztBQUN0QyxhQUFPLEtBQUssTUFBTSxTQUFTLEtBQUssZUFBZTtBQUMvQyxhQUFPLEtBQUssTUFBTSxjQUFjLEtBQUssV0FBVztBQUFBLElBQ2xEO0FBQUEsRUFDRjtBQUVBLFNBQU8saUJBQWlCLG9CQUFvQixNQUFNO0FBQ2hELFFBQUksdUJBQXVCO0FBQUEsRUFDN0IsQ0FBQzsiLAogICJuYW1lcyI6IFtdCn0K
