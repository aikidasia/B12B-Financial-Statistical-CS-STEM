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
    lastTickTime = 0;
    lastDriftBeep = 0;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.72,
        muteStorageKey: "decade_scale_lab_muted"
      });
    }
    async init() {
      const res = await this.mgr.load({ bgm: "assets/audio/bgm_lab.mp3" });
      this.bgmLoaded = res.loaded.includes("bgm");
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
    /** Crisp detent click whose pitch scales smoothly with the decade step. */
    playSliderTick(step, maxStep) {
      const ctx = this.mgr.context;
      const out = this.mgr.sfxGain;
      if (!ctx || !out || this.mgr.isMuted()) return;
      const now = ctx.currentTime;
      if (now - this.lastTickTime < 0.03) return;
      this.lastTickTime = now;
      const frac = Math.max(0, Math.min(1, step / Math.max(1, maxStep)));
      const freq = 320 + frac * 540;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.038);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.042);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.045);
    }
    /** Mechanical latch + crystalline chime on correct lock-in. */
    playSuccess(multiplier) {
      const ctx = this.mgr.context;
      const out = this.mgr.sfxGain;
      if (!ctx || !out || this.mgr.isMuted()) return;
      const now = ctx.currentTime;
      const baseNotes = multiplier >= 3 ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
      baseNotes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        const t = now + i * 0.055;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(1e-3, t);
        gain.gain.linearRampToValueAtTime(0.2, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.28);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }
    /** Low telemetry buzz on incorrect lock-in. */
    playError() {
      const ctx = this.mgr.context;
      const out = this.mgr.sfxGain;
      if (!ctx || !out || this.mgr.isMuted()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.linearRampToValueAtTime(125, now + 0.22);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(620, now);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.25);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.26);
    }
    /** Electric static zap when a power surge hits. */
    playPowerSurge() {
      const ctx = this.mgr.context;
      const out = this.mgr.sfxGain;
      if (!ctx || !out || this.mgr.isMuted()) return;
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.24);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1600, now);
      bp.Q.setValueAtTime(1.8, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.24);
      noise.connect(bp);
      bp.connect(gain);
      gain.connect(out);
      noise.start(now);
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.18);
      og.gain.setValueAtTime(0.12, now);
      og.gain.exponentialRampToValueAtTime(1e-3, now + 0.2);
      osc.connect(og);
      og.connect(out);
      osc.start(now);
      osc.stop(now + 0.21);
    }
    /** Clean discharge ping when player stabilizes a power surge. */
    playStabilize() {
      const ctx = this.mgr.context;
      const out = this.mgr.sfxGain;
      if (!ctx || !out || this.mgr.isMuted()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(960, now + 0.14);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.18);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.19);
    }
    /** Subtle amber warning pulse when dial is slipping back. */
    playDriftPulse() {
      const ctx = this.mgr.context;
      const out = this.mgr.sfxGain;
      if (!ctx || !out || this.mgr.isMuted()) return;
      const now = ctx.currentTime;
      if (now - this.lastDriftBeep < 0.35) return;
      this.lastDriftBeep = now;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.linearRampToValueAtTime(240, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.09);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.1);
    }
    playUiClick() {
      const ctx = this.mgr.context;
      const out = this.mgr.sfxGain;
      if (!ctx || !out || this.mgr.isMuted()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.04);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.045);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.05);
    }
  };

  // src/challenges.ts
  var DOMAIN_META = {
    acoustics: {
      name: "ACOUSTICS",
      shortName: "dB",
      unit: "dB",
      accent: "#00E5FF",
      accentDim: "rgba(0, 229, 255, 0.22)",
      minStep: 0,
      maxStep: 14,
      anchors: [
        { step: 0, label: "0 dB Threshold" },
        { step: 2, label: "20 dB Whisper" },
        { step: 6, label: "60 dB Talk" },
        { step: 9, label: "90 dB Subway" },
        { step: 13, label: "130 dB Jet" }
      ],
      formatStep: (step) => `${step * 10} dB`,
      formatIntensity: (step) => `10^${step} I\u2080`
    },
    ph: {
      name: "CHEMISTRY",
      shortName: "pH",
      unit: "pH",
      accent: "#00E676",
      accentDim: "rgba(0, 230, 118, 0.22)",
      minStep: 0,
      maxStep: 14,
      anchors: [
        { step: 1, label: "pH 1 Acid" },
        { step: 3, label: "pH 3 Vinegar" },
        { step: 7, label: "pH 7 Water" },
        { step: 10, label: "pH 10 Soap" },
        { step: 13, label: "pH 13 Bleach" }
      ],
      formatStep: (step) => `pH ${step}`,
      formatIntensity: (step) => step === 0 ? "[H+] = 10^0 M (1 M)" : `[H+] = 10^-${step} M`
    },
    richter: {
      name: "SEISMOLOGY",
      shortName: "M",
      unit: "M",
      accent: "#FFB300",
      accentDim: "rgba(255, 179, 0, 0.22)",
      minStep: 0,
      maxStep: 10,
      anchors: [
        { step: 2, label: "M2 Micro" },
        { step: 4, label: "M4 Light" },
        { step: 5, label: "M5 Mod" },
        { step: 7, label: "M7 Major" },
        { step: 9, label: "M9 Mega" }
      ],
      formatStep: (step) => `M ${step}.0`,
      formatIntensity: (step) => `10^${step} A\u2080`
    }
  };
  function formatReadableMultiplier(power) {
    if (power <= 0) return "1\xD7";
    if (power === 1) return "10\xD7";
    if (power === 2) return "100\xD7";
    if (power === 3) return "1,000\xD7";
    if (power === 4) return "10,000\xD7";
    if (power === 5) return "100K\xD7";
    if (power === 6) return "1M\xD7";
    if (power === 7) return "10M\xD7";
    if (power === 8) return "100M\xD7";
    if (power === 9) return "1B\xD7";
    if (power === 10) return "10B\xD7";
    if (power === 11) return "100B\xD7";
    return `10^${power}\xD7`;
  }
  var RATIO_ANCHORS = [
    { step: 0, label: "1\xD7" },
    { step: 2, label: "100\xD7" },
    { step: 4, label: "10K\xD7" },
    { step: 6, label: "1M\xD7" },
    { step: 9, label: "1B\xD7" },
    { step: 11, label: "100B\xD7" }
  ];
  var SHIFT_BANK = [
    // 1. Acoustics — Exp <-> Log Conversion (warm-up)
    {
      id: "ac_conv_60",
      domain: "acoustics",
      kind: "conversion",
      badge: "EXP \u2194 LOG",
      prompt: "Conversation sound intensity is 10^6 \xD7 I\u2080 (1,000,000\xD7). Set the Acoustics decibel level.",
      formula: "L = 10 \xB7 log\u2081\u2080(10^6)",
      isRatioMode: false,
      minStep: 0,
      maxStep: 14,
      targetStep: 6,
      startStep: 0,
      explanation: "log\u2081\u2080(10^6) = 6 \u2192 10 \xD7 6 = 60 dB"
    },
    // 2. Chemistry — Exp <-> Log Conversion
    {
      id: "ph_conv_vinegar",
      domain: "ph",
      kind: "conversion",
      badge: "EXP \u2194 LOG",
      prompt: "Vinegar sample measures [H+] = 10^-3 M. Dial the matching pH value.",
      formula: "pH = -log\u2081\u2080(10^-3)",
      isRatioMode: false,
      minStep: 0,
      maxStep: 14,
      targetStep: 3,
      startStep: 0,
      explanation: "-log\u2081\u2080(10^-3) = pH 3 (Vinegar)"
    },
    // 3. Seismology — True Energy / Amplitude Ratio
    {
      id: "ri_ratio_7v5",
      domain: "richter",
      kind: "ratio",
      badge: "ENERGY RATIO",
      prompt: "Compare a Magnitude 7 quake to Magnitude 5. How many times greater is its wave amplitude?",
      formula: "A\u2087 / A\u2085 = 10^(7 - 5)",
      isRatioMode: true,
      minStep: 0,
      maxStep: 11,
      targetStep: 2,
      startStep: 0,
      explanation: "M7 \u2212 M5 = +2 decades \u2192 10^2 = 100\xD7 amplitude"
    },
    // 4. Acoustics — Product Rule
    {
      id: "ac_rule_prod",
      domain: "acoustics",
      kind: "log_rule",
      badge: "PRODUCT RULE",
      prompt: "Amplify a 20 dB whisper (10^2) by a 10^4\xD7 gain factor. Dial the resulting dB level.",
      formula: "log\u2081\u2080(10^2 \xB7 10^4) = 2 + 4",
      isRatioMode: false,
      minStep: 0,
      maxStep: 14,
      targetStep: 6,
      startStep: 0,
      explanation: "log(A\xB7B) = log(A)+log(B) = 6 \u2192 60 dB"
    },
    // 5. Chemistry — True Acidity Ratio
    {
      id: "ph_ratio_1v3",
      domain: "ph",
      kind: "ratio",
      badge: "ENERGY RATIO",
      prompt: "Compare Battery Acid (pH 1) to Vinegar (pH 3). How many times higher is [H+]?",
      formula: "10^(-1) / 10^(-3) = 10^(3 - 1)",
      isRatioMode: true,
      minStep: 0,
      maxStep: 11,
      targetStep: 2,
      startStep: 0,
      explanation: "2 pH steps apart \u2192 10^2 = 100\xD7 more acidic"
    },
    // 6. Seismology — Exp <-> Log Conversion
    {
      id: "ri_conv_5",
      domain: "richter",
      kind: "conversion",
      badge: "EXP \u2194 LOG",
      prompt: "Seismic wave amplitude spikes to 10^5 \xD7 A\u2080 (100,000\xD7). Set the Richter Magnitude.",
      formula: "M = log\u2081\u2080(10^5)",
      isRatioMode: false,
      minStep: 0,
      maxStep: 10,
      targetStep: 5,
      startStep: 0,
      explanation: "log\u2081\u2080(10^5) = M 5.0 (Moderate Quake)"
    },
    // 7. Acoustics — Quotient Rule
    {
      id: "ac_rule_quot",
      domain: "acoustics",
      kind: "log_rule",
      badge: "QUOTIENT RULE",
      prompt: "Soundproof a Jet Engine (130 dB, 10^13) by dividing intensity by 10^7. Set the new dB.",
      formula: "log\u2081\u2080(10^13 / 10^7) = 13 - 7",
      isRatioMode: false,
      minStep: 0,
      maxStep: 14,
      targetStep: 6,
      startStep: 0,
      explanation: "log(A/B) = 13 \u2212 7 = 6 \u2192 60 dB"
    },
    // 8. Seismology — Power Rule
    {
      id: "ri_rule_pow",
      domain: "richter",
      kind: "log_rule",
      badge: "POWER RULE",
      prompt: "Resonance raises baseline amplitude (10^2) to the 3rd power. Dial the Richter Magnitude.",
      formula: "log\u2081\u2080((10^2)^3) = 3 \xB7 log\u2081\u2080(10^2)",
      isRatioMode: false,
      minStep: 0,
      maxStep: 10,
      targetStep: 6,
      startStep: 0,
      explanation: "log(A^n) = n\xB7log(A) = 3 \xD7 2 = M 6.0"
    },
    // 9. Acoustics — True Intensity Ratio (Jet vs Talk)
    {
      id: "ac_ratio_jet_talk",
      domain: "acoustics",
      kind: "ratio",
      badge: "ENERGY RATIO",
      prompt: "Compare a Jet Engine (130 dB) to Conversation (60 dB). Predict the true intensity ratio.",
      formula: "I_jet / I_talk = 10^((130 - 60) / 10)",
      isRatioMode: true,
      minStep: 0,
      maxStep: 11,
      targetStep: 7,
      startStep: 0,
      explanation: "70 dB = +7 decades \u2192 10^7 = 10,000,000\xD7"
    },
    // 10. Chemistry — Quotient Rule (Dilution)
    {
      id: "ph_rule_dilute",
      domain: "ph",
      kind: "log_rule",
      badge: "QUOTIENT RULE",
      prompt: "Dilute an acid with [H+] = 10^-2 M by 10^4\xD7. Dial the new pH reading.",
      formula: "-log\u2081\u2080(10^-2 / 10^4) = -log\u2081\u2080(10^-6)",
      isRatioMode: false,
      minStep: 0,
      maxStep: 14,
      targetStep: 6,
      startStep: 0,
      explanation: "10^-2 / 10^4 = 10^-6 \u2192 pH 6"
    },
    // 11. Chemistry — True Acidity Ratio (Vinegar vs Water)
    {
      id: "ph_ratio_3v7",
      domain: "ph",
      kind: "ratio",
      badge: "ENERGY RATIO",
      prompt: "How many times more acidic is Vinegar (pH 3) than Pure Water (pH 7)?",
      formula: "10^(-3) / 10^(-7) = 10^(7 - 3)",
      isRatioMode: true,
      minStep: 0,
      maxStep: 11,
      targetStep: 4,
      startStep: 0,
      explanation: "4 pH steps apart \u2192 10^4 = 10,000\xD7 more acidic"
    },
    // 12. Acoustics — Whisper vs Jet Engine Finale!
    {
      id: "ac_ratio_jet_whisper",
      domain: "acoustics",
      kind: "ratio",
      badge: "ENERGY RATIO",
      prompt: "Final calibration: Jet Engine (130 dB) vs. Whisper (20 dB). Predict the intensity ratio.",
      formula: "I_jet / I_whisper = 10^((130 - 20) / 10)",
      isRatioMode: true,
      minStep: 0,
      maxStep: 11,
      targetStep: 11,
      startStep: 0,
      explanation: "110 dB = +11 decades \u2192 10^11 (100 Billion\xD7)"
    }
  ];
  function getShiftChallenges() {
    return SHIFT_BANK.map((c) => ({ ...c }));
  }
  function generateEndlessChallenge(index) {
    const domains = ["acoustics", "ph", "richter"];
    const domain = domains[index % domains.length];
    const kindIdx = (index + Math.floor(index / 3)) % 3;
    if (domain === "acoustics") {
      if (kindIdx === 0) {
        const target = 2 + index * 5 % 12;
        return {
          id: `end_ac_conv_${index}`,
          domain: "acoustics",
          kind: "conversion",
          badge: "EXP \u2194 LOG",
          prompt: `Acoustic intensity reads 10^${target} \xD7 I\u2080. Dial the matching decibel level.`,
          formula: `L = 10 \xB7 log\u2081\u2080(10^${target})`,
          isRatioMode: false,
          minStep: 0,
          maxStep: 14,
          targetStep: target,
          startStep: 0,
          explanation: `log\u2081\u2080(10^${target}) = ${target} \u2192 ${target * 10} dB`
        };
      }
      if (kindIdx === 1) {
        const sub = index % 3;
        if (sub === 0) {
          const a = 2 + index % 5;
          const b = 2 + index * 3 % 6;
          const target2 = a + b;
          return {
            id: `end_ac_prod_${index}`,
            domain: "acoustics",
            kind: "log_rule",
            badge: "PRODUCT RULE",
            prompt: `Boost a ${a * 10} dB signal (10^${a}) by 10^${b}\xD7 gain. Set the new dB level.`,
            formula: `log\u2081\u2080(10^${a} \xB7 10^${b}) = ${a} + ${b}`,
            isRatioMode: false,
            minStep: 0,
            maxStep: 14,
            targetStep: target2,
            startStep: 0,
            explanation: `${a} + ${b} = ${target2} \u2192 ${target2 * 10} dB`
          };
        }
        if (sub === 1) {
          const a = 9 + index % 5;
          const b = 2 + index * 2 % 6;
          const target2 = a - b;
          return {
            id: `end_ac_quot_${index}`,
            domain: "acoustics",
            kind: "log_rule",
            badge: "QUOTIENT RULE",
            prompt: `Attenuate a ${a * 10} dB source (10^${a}) by 10^${b}\xD7. Dial the new dB level.`,
            formula: `log\u2081\u2080(10^${a} / 10^${b}) = ${a} - ${b}`,
            isRatioMode: false,
            minStep: 0,
            maxStep: 14,
            targetStep: target2,
            startStep: 0,
            explanation: `${a} \u2212 ${b} = ${target2} \u2192 ${target2 * 10} dB`
          };
        }
        const base = 2 + index % 3;
        const pow = base === 4 ? 3 : 3 + index % 2;
        const target = base * pow;
        return {
          id: `end_ac_pow_${index}`,
          domain: "acoustics",
          kind: "log_rule",
          badge: "POWER RULE",
          prompt: `Apply power law scaling: (10^${base})^${pow}. Set the resulting dB level.`,
          formula: `log\u2081\u2080((10^${base})^${pow}) = ${pow} \xB7 ${base}`,
          isRatioMode: false,
          minStep: 0,
          maxStep: 14,
          targetStep: target,
          startStep: 0,
          explanation: `${pow} \xD7 ${base} = ${target} \u2192 ${target * 10} dB`
        };
      }
      const low = 2 + index % 4;
      const diff2 = 2 + index * 3 % 8;
      const high = low + diff2;
      return {
        id: `end_ac_rat_${index}`,
        domain: "acoustics",
        kind: "ratio",
        badge: "ENERGY RATIO",
        prompt: `Compare ${high * 10} dB to ${low * 10} dB. How many times greater is the sound intensity?`,
        formula: `I\u2082 / I\u2081 = 10^((${high * 10} - ${low * 10}) / 10)`,
        isRatioMode: true,
        minStep: 0,
        maxStep: 11,
        targetStep: diff2,
        startStep: 0,
        explanation: `${diff2 * 10} dB = +${diff2} decades \u2192 10^${diff2} (${formatReadableMultiplier(diff2)})`
      };
    }
    if (domain === "ph") {
      if (kindIdx === 0) {
        const target = 1 + index * 5 % 13;
        return {
          id: `end_ph_conv_${index}`,
          domain: "ph",
          kind: "conversion",
          badge: "EXP \u2194 LOG",
          prompt: `Solution reads [H+] = 10^-${target} M. Dial the matching pH value.`,
          formula: `pH = -log\u2081\u2080(10^-${target})`,
          isRatioMode: false,
          minStep: 0,
          maxStep: 14,
          targetStep: target,
          startStep: 0,
          explanation: `-log\u2081\u2080(10^-${target}) = pH ${target}`
        };
      }
      if (kindIdx === 1) {
        const startPh = 2 + index % 4;
        const dil = 2 + index * 3 % 6;
        const target = startPh + dil;
        return {
          id: `end_ph_quot_${index}`,
          domain: "ph",
          kind: "log_rule",
          badge: "QUOTIENT RULE",
          prompt: `Dilute [H+] = 10^-${startPh} M by a factor of 10^${dil}. Dial the new pH.`,
          formula: `-log\u2081\u2080(10^-${startPh} / 10^${dil}) = ${startPh} + ${dil}`,
          isRatioMode: false,
          minStep: 0,
          maxStep: 14,
          targetStep: target,
          startStep: 0,
          explanation: `10^-${startPh} / 10^${dil} = 10^-${target} \u2192 pH ${target}`
        };
      }
      const lowPh = 1 + index % 4;
      const diff2 = 2 + index * 3 % 7;
      const highPh = lowPh + diff2;
      return {
        id: `end_ph_rat_${index}`,
        domain: "ph",
        kind: "ratio",
        badge: "ENERGY RATIO",
        prompt: `How many times higher is [H+] in a pH ${lowPh} solution than in pH ${highPh}?`,
        formula: `10^(-${lowPh}) / 10^(-${highPh}) = 10^(${highPh} - ${lowPh})`,
        isRatioMode: true,
        minStep: 0,
        maxStep: 11,
        targetStep: diff2,
        startStep: 0,
        explanation: `${diff2} pH steps \u2192 10^${diff2} (${formatReadableMultiplier(diff2)})`
      };
    }
    if (kindIdx === 0) {
      const target = 2 + index * 3 % 8;
      return {
        id: `end_ri_conv_${index}`,
        domain: "richter",
        kind: "conversion",
        badge: "EXP \u2194 LOG",
        prompt: `Seismograph amplitude reaches 10^${target} \xD7 A\u2080. Set the Richter Magnitude.`,
        formula: `M = log\u2081\u2080(10^${target})`,
        isRatioMode: false,
        minStep: 0,
        maxStep: 10,
        targetStep: target,
        startStep: 0,
        explanation: `log\u2081\u2080(10^${target}) = M ${target}.0`
      };
    }
    if (kindIdx === 1) {
      const usePower = index % 2 === 0;
      if (usePower) {
        const base = 2 + index % 2;
        const pow = base === 2 ? 3 + index % 2 : 3;
        const target2 = base * pow;
        return {
          id: `end_ri_pow_${index}`,
          domain: "richter",
          kind: "log_rule",
          badge: "POWER RULE",
          prompt: `Amplify baseline wave (10^${base}) to power ${pow}. Set the Richter Magnitude.`,
          formula: `log\u2081\u2080((10^${base})^${pow}) = ${pow} \xB7 ${base}`,
          isRatioMode: false,
          minStep: 0,
          maxStep: 10,
          targetStep: target2,
          startStep: 0,
          explanation: `${pow} \xD7 ${base} = M ${target2}.0`
        };
      }
      const a = 3 + index % 4;
      const b = 2 + index % 3;
      const target = a + b;
      return {
        id: `end_ri_prod_${index}`,
        domain: "richter",
        kind: "log_rule",
        badge: "PRODUCT RULE",
        prompt: `Combine amplitude 10^${a} with a 10^${b}\xD7 fault surge. Dial target Magnitude.`,
        formula: `log\u2081\u2080(10^${a} \xB7 10^${b}) = ${a} + ${b}`,
        isRatioMode: false,
        minStep: 0,
        maxStep: 10,
        targetStep: target,
        startStep: 0,
        explanation: `${a} + ${b} = M ${target}.0`
      };
    }
    const lowM = 2 + index % 4;
    const diff = 2 + index * 2 % 4;
    const highM = lowM + diff;
    return {
      id: `end_ri_rat_${index}`,
      domain: "richter",
      kind: "ratio",
      badge: "ENERGY RATIO",
      prompt: `Compare a Magnitude ${highM} quake to Magnitude ${lowM}. Predict the wave amplitude ratio.`,
      formula: `A_${highM} / A_${lowM} = 10^(${highM} - ${lowM})`,
      isRatioMode: true,
      minStep: 0,
      maxStep: 11,
      targetStep: diff,
      startStep: 0,
      explanation: `M${highM} \u2212 M${lowM} = +${diff} decades \u2192 10^${diff} (${formatReadableMultiplier(diff)})`
    };
  }

  // src/visualizers.ts
  function drawSensorVisualizer(ctx, rect, domain, sliderValue, maxStep, time, surgeIntensity, isRatioMode) {
    const { x, y, w, h } = rect;
    const norm = Math.max(0, Math.min(1, sliderValue / Math.max(1, maxStep)));
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.clip();
    ctx.fillStyle = "#070B10";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 1;
    const cols = 10;
    const rows = 4;
    ctx.beginPath();
    for (let i = 1; i < cols; i++) {
      const gx = x + w * i / cols;
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + h);
    }
    for (let j = 1; j < rows; j++) {
      const gy = y + h * j / rows;
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy);
    }
    ctx.stroke();
    if (domain === "acoustics") {
      drawAcousticsWave(ctx, x, y, w, h, norm, time, surgeIntensity);
    } else if (domain === "ph") {
      drawPhChamber(ctx, x, y, w, h, sliderValue, norm, time, surgeIntensity, isRatioMode);
    } else {
      drawSeismograph(ctx, x, y, w, h, norm, time, surgeIntensity);
    }
    if (surgeIntensity > 0.05) {
      ctx.fillStyle = `rgba(255, 64, 129, ${0.14 * surgeIntensity})`;
      for (let i = 0; i < 6; i++) {
        const sy = y + (Math.sin(time * 37 + i * 19.3) * 0.5 + 0.5) * h;
        ctx.fillRect(x, sy, w, 2);
      }
    }
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, "rgba(255,255,255,0.06)");
    grad.addColorStop(0.2, "rgba(255,255,255,0)");
    grad.addColorStop(1, "rgba(0,0,0,0.35)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = surgeIntensity > 0.2 ? "rgba(255, 82, 82, 0.7)" : "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.stroke();
    ctx.restore();
  }
  function drawAcousticsWave(ctx, x, y, w, h, norm, time, surge) {
    const cy = y + h * 0.5;
    const amp = h * (0.08 + 0.36 * Math.pow(norm, 0.85));
    const freq = 0.025 + norm * 0.055;
    ctx.save();
    ctx.strokeStyle = "rgba(0, 229, 255, 0.25)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let px = 0; px <= w; px += 4) {
      const env = Math.sin(px / w * Math.PI);
      const jitter = surge > 0 ? Math.sin(px * 0.4 + time * 45) * 8 * surge : 0;
      const wy = cy + (Math.sin(px * freq - time * (5 + norm * 7)) * amp + Math.sin(px * freq * 2.1 + time * 8) * amp * 0.35 * norm) * env + jitter;
      if (px === 0) ctx.moveTo(x + px, wy);
      else ctx.lineTo(x + px, wy);
    }
    ctx.stroke();
    ctx.strokeStyle = surge > 0.2 ? "#FF80AB" : "#00E5FF";
    ctx.lineWidth = 2;
    ctx.stroke();
    const bars = 24;
    const bw = (w - 20) / bars;
    for (let i = 0; i < bars; i++) {
      const t = i / (bars - 1);
      const wave = Math.abs(Math.sin(t * 7 - time * 4 + i * 0.5));
      const bh = Math.max(3, h * 0.24 * (0.15 + norm * 0.85) * wave);
      ctx.fillStyle = norm > 0.78 ? "rgba(255, 179, 0, 0.42)" : "rgba(0, 229, 255, 0.26)";
      ctx.fillRect(x + 10 + i * bw + 1, y + h - bh - 4, Math.max(2, bw - 3), bh);
    }
    ctx.restore();
  }
  function drawPhChamber(ctx, x, y, w, h, sliderValue, norm, time, surge, isRatioMode) {
    let hue = 152;
    if (!isRatioMode) {
      if (sliderValue <= 3) hue = 12 + sliderValue * 10;
      else if (sliderValue <= 6) hue = 45 + (sliderValue - 3) * 32;
      else if (sliderValue <= 8) hue = 152;
      else hue = 190 + Math.min(85, (sliderValue - 8) * 15);
    }
    const grad = ctx.createRadialGradient(x + w * 0.5, y + h * 0.5, 6, x + w * 0.5, y + h * 0.5, w * 0.55);
    grad.addColorStop(0, `hsla(${hue}, 90%, 52%, 0.28)`);
    grad.addColorStop(1, "rgba(7, 11, 16, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    const densityFrac = isRatioMode ? norm : 1 - norm;
    const count = Math.floor(8 + densityFrac * 34);
    for (let i = 0; i < count; i++) {
      const seed = i * 13.37;
      const px = x + 12 + ((seed * 41.7 + time * (22 + i % 5 * 9)) % (w - 24) + (w - 24)) % (w - 24);
      const py = y + 12 + (Math.sin(time * 1.8 + seed) * 0.5 + 0.5) * (h - 24);
      const r = 2.2 + i % 3 * 1.1;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = surge > 0.2 ? "#FF80AB" : `hsla(${hue}, 95%, 64%, 0.85)`;
      ctx.fill();
    }
    const barY = y + h - 10;
    const barGrad = ctx.createLinearGradient(x + 10, barY, x + w - 10, barY);
    barGrad.addColorStop(0, "#FF3D00");
    barGrad.addColorStop(0.25, "#FFB300");
    barGrad.addColorStop(0.5, "#00E676");
    barGrad.addColorStop(0.75, "#00B0FF");
    barGrad.addColorStop(1, "#7C4DFF");
    ctx.fillStyle = barGrad;
    ctx.globalAlpha = 0.65;
    ctx.fillRect(x + 10, barY, w - 20, 4);
    ctx.globalAlpha = 1;
    const mx = x + 10 + norm * (w - 20);
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(mx, barY - 2);
    ctx.lineTo(mx - 4, barY - 8);
    ctx.lineTo(mx + 4, barY - 8);
    ctx.closePath();
    ctx.fill();
  }
  function drawSeismograph(ctx, x, y, w, h, norm, time, surge) {
    const cy = y + h * 0.5;
    const amp = h * (0.04 + 0.39 * Math.pow(norm, 1.15));
    ctx.save();
    ctx.strokeStyle = "rgba(255, 179, 0, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, cy);
    ctx.lineTo(x + w, cy);
    ctx.stroke();
    ctx.strokeStyle = surge > 0.2 ? "#FF5252" : "#FFB300";
    ctx.lineWidth = 2;
    ctx.beginPath();
    const scroll = time * 110;
    for (let px = 0; px <= w; px += 3) {
      const sample = px + scroll;
      const burst = 0.35 + 0.65 * Math.pow(Math.sin(sample * 0.018), 2);
      const tremor = Math.sin(sample * 0.23) * 0.55 + Math.sin(sample * 0.57) * 0.3 + Math.sin(sample * 1.13) * 0.15;
      const surgeKick = surge > 0 ? Math.sin(sample * 0.9) * 10 * surge : 0;
      const sy = cy + tremor * amp * burst + surgeKick;
      if (px === 0) ctx.moveTo(x + px, sy);
      else ctx.lineTo(x + px, sy);
    }
    ctx.stroke();
    const headX = x + w - 12;
    ctx.fillStyle = "#FFE082";
    ctx.beginPath();
    ctx.arc(headX, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // src/consoleRenderer.ts
  function computeLayout(w, h) {
    const compact = h < 500 || w < 760;
    const padX = Math.max(14, Math.min(36, w * 0.032));
    const topPad = compact ? 8 : 14;
    const hudH = compact ? 44 : 52;
    const hudLeft = Math.max(padX, 62);
    const hudBar = {
      x: hudLeft,
      y: topPad,
      w: w - hudLeft - padX,
      h: hudH
    };
    const muteSize = 44;
    const muteBtn = {
      x: hudBar.x + hudBar.w - muteSize,
      y: hudBar.y + (hudH - muteSize) / 2,
      w: muteSize,
      h: muteSize
    };
    const deckTop = hudBar.y + hudH + (compact ? 8 : 14);
    const bottomPad = compact ? 10 : 18;
    const actionH = compact ? 48 : 56;
    const gap = compact ? 8 : 14;
    const availH = Math.max(180, h - deckTop - bottomPad - actionH - gap * 2);
    const upperH = Math.floor(availH * (compact ? 0.45 : 0.46));
    const sliderH = availH - upperH;
    const deckW = Math.min(1160, w - padX * 2);
    const deckX = (w - deckW) / 2;
    const promptW = Math.floor(deckW * 0.56);
    const telemetryW = deckW - promptW - gap;
    const promptBay = {
      x: deckX,
      y: deckTop,
      w: promptW,
      h: upperH
    };
    const telemetryBay = {
      x: deckX + promptW + gap,
      y: deckTop,
      w: telemetryW,
      h: upperH
    };
    const visPad = compact ? 8 : 12;
    const visTopOffset = compact ? 46 : 62;
    const visualizerRect = {
      x: telemetryBay.x + visPad,
      y: telemetryBay.y + visTopOffset,
      w: Math.max(60, telemetryBay.w - visPad * 2),
      h: Math.max(36, telemetryBay.h - visTopOffset - visPad)
    };
    const sliderBay = {
      x: deckX,
      y: deckTop + upperH + gap,
      w: deckW,
      h: sliderH
    };
    const trackMargin = compact ? 30 : 48;
    const trackX0 = sliderBay.x + trackMargin;
    const trackX1 = sliderBay.x + sliderBay.w - trackMargin;
    const trackY = sliderBay.y + sliderBay.h * (compact ? 0.54 : 0.52);
    const actionBar = {
      x: deckX,
      y: sliderBay.y + sliderBay.h + gap,
      w: deckW,
      h: actionH
    };
    const btnW = compact ? 170 : 210;
    const btnH = Math.max(44, actionH - 2);
    const lockBtn = {
      x: deckX + deckW - btnW,
      y: actionBar.y + (actionH - btnH) / 2,
      w: btnW,
      h: btnH
    };
    const stabW = compact ? 168 : 200;
    const stabilizeBtn = {
      x: lockBtn.x - stabW - 12,
      y: lockBtn.y,
      w: stabW,
      h: btnH
    };
    return {
      w,
      h,
      compact,
      hudBar,
      muteBtn,
      promptBay,
      telemetryBay,
      visualizerRect,
      sliderBay,
      trackX0,
      trackX1,
      trackY,
      actionBar,
      lockBtn,
      stabilizeBtn
    };
  }
  function pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }
  function scrambleFormula(formula, time, intensity) {
    if (intensity <= 0.1) return formula;
    const glitchChars = "#@%&*?!^~01";
    const seedBase = Math.floor(time * 18);
    let out = "";
    for (let i = 0; i < formula.length; i++) {
      const ch = formula[i];
      if (ch === " ") {
        out += " ";
        continue;
      }
      const h = Math.sin(seedBase * 12.9898 + i * 78.233) * 43758.5453;
      const frac = h - Math.floor(h);
      if (frac < intensity * 0.55) {
        out += glitchChars[Math.floor(frac * 97) % glitchChars.length];
      } else {
        out += ch;
      }
    }
    return out;
  }
  function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = text.split(" ");
    let line = "";
    let linesDrawn = 0;
    let curY = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        linesDrawn++;
        curY += lineHeight;
        line = words[i];
        if (linesDrawn >= maxLines - 1) {
          const rest = words.slice(i).join(" ");
          ctx.fillText(rest, x, curY, maxWidth);
          return curY + lineHeight;
        }
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, curY, maxWidth);
      curY += lineHeight;
    }
    return curY;
  }
  function renderConsole(ctx, layout, assets, snap) {
    const { w, h, compact } = layout;
    const meta = DOMAIN_META[snap.challenge.domain];
    const accent = meta.accent;
    ctx.save();
    ctx.translate(snap.shakeOffset.x, snap.shakeOffset.y);
    ctx.fillStyle = "#0D1117";
    ctx.fillRect(-16, -16, w + 32, h + 32);
    if (assets.bg && assets.bg.complete && assets.bg.naturalWidth > 0) {
      const img = assets.bg;
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.globalAlpha = 0.72;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      ctx.globalAlpha = 1;
    }
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.15, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    vig.addColorStop(0, "rgba(13, 17, 23, 0.38)");
    vig.addColorStop(1, "rgba(7, 10, 15, 0.78)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
    drawHudBar(ctx, layout, snap, accent);
    drawPromptBay(ctx, layout, snap, accent, meta.name, meta.shortName);
    drawTelemetryBay(ctx, layout, assets, snap, accent, meta);
    drawSliderBay(ctx, layout, snap, accent, meta);
    drawActionBar(ctx, layout, snap, accent, compact);
    drawParticlesAndPopups(ctx, snap);
    if (snap.surgeIntensity > 0.02) {
      const pulse = 0.5 + 0.5 * Math.sin(snap.time * 18);
      const edgeAlpha = snap.surgeIntensity * (0.28 + 0.2 * pulse);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 64, 129, ${edgeAlpha})`;
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, w - 14, h - 14);
      ctx.restore();
    }
    ctx.restore();
  }
  function drawPanelBox(ctx, r, borderColor, fillTop = "rgba(22, 27, 34, 0.90)", fillBot = "rgba(13, 17, 23, 0.94)") {
    const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    g.addColorStop(0, fillTop);
    g.addColorStop(1, fillBot);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
  function drawHudBar(ctx, layout, snap, accent) {
    const { hudBar, muteBtn, compact } = layout;
    drawPanelBox(ctx, hudBar, "rgba(255, 255, 255, 0.12)", "rgba(22, 27, 34, 0.88)", "rgba(13, 17, 23, 0.92)");
    const cy = hudBar.y + hudBar.h / 2;
    const pad = compact ? 10 : 16;
    ctx.save();
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.font = `700 ${compact ? 13 : 15}px "Space Mono", monospace`;
    ctx.fillStyle = "#E6EDF3";
    const progressText = snap.mode === "shift" ? `READING ${Math.min(snap.readingIndex + 1, snap.totalReadings)}/${snap.totalReadings}` : `ENDLESS #${snap.readingIndex + 1}`;
    ctx.fillText(progressText, hudBar.x + pad, cy);
    if (snap.mode === "endless") {
      const startX = hudBar.x + pad + ctx.measureText(progressText).width + 12;
      for (let i = 0; i < 3; i++) {
        const alive = i < snap.lives;
        ctx.fillStyle = alive ? "#00E676" : "rgba(255,255,255,0.16)";
        ctx.beginPath();
        ctx.roundRect(startX + i * 16, cy - 6, 11, 12, 3);
        ctx.fill();
      }
    }
    const comboColor = snap.multiplier >= 4 ? "#FFB300" : snap.multiplier >= 2 ? "#00E676" : "#8B9BB0";
    const comboLabel = `COMBO ${snap.multiplier}\xD7`;
    ctx.font = `700 ${compact ? 12 : 14}px "Space Mono", monospace`;
    const comboW = ctx.measureText(comboLabel).width + 20;
    const scoreText = `${snap.score.toLocaleString()} DP`;
    ctx.font = `700 ${compact ? 15 : 18}px "Space Mono", monospace`;
    const scoreW = ctx.measureText(scoreText).width;
    const scoreX = muteBtn.x - 14 - scoreW;
    const comboX = scoreX - 16 - comboW;
    if (comboX > hudBar.x + 150) {
      ctx.fillStyle = snap.multiplier > 1 ? "rgba(0, 230, 118, 0.14)" : "rgba(255, 255, 255, 0.05)";
      ctx.strokeStyle = comboColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(comboX, cy - 13, comboW, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = comboColor;
      ctx.textAlign = "center";
      ctx.font = `700 ${compact ? 12 : 13}px "Space Mono", monospace`;
      ctx.fillText(comboLabel, comboX + comboW / 2, cy);
    }
    ctx.textAlign = "left";
    ctx.font = `700 ${compact ? 15 : 18}px "Space Mono", monospace`;
    ctx.fillStyle = accent;
    ctx.fillText(scoreText, scoreX, cy);
    ctx.fillStyle = snap.muted ? "rgba(255, 82, 82, 0.16)" : "rgba(255, 255, 255, 0.06)";
    ctx.strokeStyle = snap.muted ? "rgba(255, 82, 82, 0.55)" : "rgba(255, 255, 255, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(muteBtn.x + 4, muteBtn.y + 4, muteBtn.w - 8, muteBtn.h - 8, 8);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = snap.muted ? "#FF8A80" : "#E6EDF3";
    ctx.font = '700 13px "Space Mono", monospace';
    ctx.fillText(snap.muted ? "MUTE" : "SFX", muteBtn.x + muteBtn.w / 2, cy);
    ctx.restore();
  }
  function drawPromptBay(ctx, layout, snap, accent, domainName, unit) {
    const { promptBay, compact } = layout;
    const surgeBorder = snap.surgeActive ? "rgba(255, 64, 129, 0.85)" : "rgba(255, 255, 255, 0.14)";
    drawPanelBox(ctx, promptBay, surgeBorder);
    const pad = compact ? 10 : 16;
    const x0 = promptBay.x + pad;
    let y = promptBay.y + pad;
    ctx.save();
    ctx.textBaseline = "middle";
    const domText = `${domainName} \u2022 ${unit}`;
    ctx.font = `700 ${compact ? 11 : 12}px "Space Mono", monospace`;
    const domW = ctx.measureText(domText).width + 16;
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x0, y, domW, 22, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.textAlign = "center";
    ctx.fillText(domText, x0 + domW / 2, y + 11);
    const badgeText = snap.challenge.badge;
    const badgeW = ctx.measureText(badgeText).width + 16;
    const bx = x0 + domW + 8;
    ctx.fillStyle = "rgba(255, 179, 0, 0.12)";
    ctx.strokeStyle = "rgba(255, 179, 0, 0.5)";
    ctx.beginPath();
    ctx.roundRect(bx, y, badgeW, 22, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFD57A";
    ctx.fillText(badgeText, bx + badgeW / 2, y + 11);
    if (snap.surgeActive) {
      const sText = "\u26A1 SURGE";
      const sw = ctx.measureText(sText).width + 14;
      const sx = promptBay.x + promptBay.w - pad - sw;
      ctx.fillStyle = "rgba(255, 64, 129, 0.25)";
      ctx.strokeStyle = "#FF4081";
      ctx.beginPath();
      ctx.roundRect(sx, y, sw, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FF80AB";
      ctx.fillText(sText, sx + sw / 2, y + 11);
    }
    y += compact ? 30 : 36;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = `600 ${compact ? 14 : 17}px "Chakra Petch", sans-serif`;
    ctx.fillStyle = "#F0F6FC";
    const lineH = compact ? 18 : 23;
    drawWrappedText(ctx, snap.challenge.prompt, x0, y, promptBay.w - pad * 2, lineH, 3);
    const plateH = compact ? 30 : 38;
    const plateY = promptBay.y + promptBay.h - pad - plateH;
    ctx.fillStyle = snap.surgeActive ? "rgba(60, 12, 28, 0.85)" : "rgba(7, 11, 16, 0.9)";
    ctx.strokeStyle = snap.surgeActive ? "#FF4081" : "rgba(0, 229, 255, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x0, plateY, promptBay.w - pad * 2, plateH, 7);
    ctx.fill();
    ctx.stroke();
    const shownFormula = snap.surgeActive ? scrambleFormula(snap.challenge.formula, snap.time, snap.surgeIntensity) : snap.challenge.formula;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${compact ? 14 : 17}px "Space Mono", monospace`;
    ctx.fillStyle = snap.surgeActive ? "#FF80AB" : accent;
    ctx.fillText(shownFormula, x0 + (promptBay.w - pad * 2) / 2, plateY + plateH / 2, promptBay.w - pad * 2 - 16);
    ctx.restore();
  }
  function drawTelemetryBay(ctx, layout, assets, snap, accent, meta) {
    const { telemetryBay, visualizerRect, compact } = layout;
    drawPanelBox(ctx, telemetryBay, "rgba(255, 255, 255, 0.14)");
    const pad = compact ? 8 : 12;
    const iconSize = compact ? 34 : 44;
    const iconImg = assets.sensors[snap.challenge.domain];
    if (iconImg && iconImg.complete && iconImg.naturalWidth > 0) {
      ctx.drawImage(iconImg, telemetryBay.x + pad, telemetryBay.y + pad, iconSize, iconSize);
    }
    const textX = telemetryBay.x + pad + iconSize + 10;
    const step = Math.round(snap.sliderValue);
    const primaryReadout = snap.challenge.isRatioMode ? formatReadableMultiplier(step) : meta.formatStep(step);
    const secondaryReadout = snap.challenge.isRatioMode ? `RATIO = 10^${step}\xD7` : meta.formatIntensity(step);
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = `700 ${compact ? 18 : 24}px "Space Mono", monospace`;
    ctx.fillStyle = accent;
    ctx.fillText(primaryReadout, textX, telemetryBay.y + pad - 2);
    ctx.font = `400 ${compact ? 11 : 13}px "Space Mono", monospace`;
    ctx.fillStyle = "#9FB1C6";
    ctx.fillText(secondaryReadout, textX, telemetryBay.y + pad + (compact ? 21 : 28));
    ctx.restore();
    drawSensorVisualizer(
      ctx,
      visualizerRect,
      snap.challenge.domain,
      snap.displaySliderValue,
      snap.challenge.maxStep,
      snap.time,
      snap.surgeIntensity,
      snap.challenge.isRatioMode
    );
  }
  function drawSliderBay(ctx, layout, snap, accent, meta) {
    const { sliderBay, trackX0, trackX1, trackY, compact } = layout;
    const borderCol = snap.drifting ? "rgba(255, 179, 0, 0.72)" : "rgba(255, 255, 255, 0.14)";
    drawPanelBox(ctx, sliderBay, borderCol);
    const pad = compact ? 10 : 16;
    const minS = snap.challenge.minStep;
    const maxS = snap.challenge.maxStep;
    const span = Math.max(1, maxS - minS);
    const trackW = trackX1 - trackX0;
    ctx.save();
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.font = `700 ${compact ? 11 : 13}px "Space Mono", monospace`;
    ctx.fillStyle = "#9FB1C6";
    const headerTitle = snap.challenge.isRatioMode ? "COMPRESSED RATIO SLIDER  \u2022  EVERY +1 STEP = 10\xD7" : "DECADE-STEP LOG SLIDER  \u2022  EVERY +1 STEP = 10\xD7";
    ctx.fillText(headerTitle, sliderBay.x + pad, sliderBay.y + (compact ? 15 : 20));
    ctx.textAlign = "right";
    if (snap.drifting) {
      const pulse = 0.55 + 0.45 * Math.sin(snap.time * 14);
      ctx.fillStyle = `rgba(255, 179, 0, ${pulse})`;
      ctx.fillText("\u25C0 DIAL SLIPPING \u2014 LOCK IN!", sliderBay.x + sliderBay.w - pad, sliderBay.y + (compact ? 15 : 20));
    } else if (snap.feedbackTimer > 0) {
      ctx.fillStyle = snap.feedbackCorrect ? "#00E676" : "#FF5252";
      ctx.fillText(
        snap.feedbackCorrect ? "\u25CF CALIBRATION LOCKED" : "\u25CF MISMATCH DETECTED",
        sliderBay.x + sliderBay.w - pad,
        sliderBay.y + (compact ? 15 : 20)
      );
    } else {
      ctx.fillStyle = "#00E676";
      ctx.fillText("\u25CF SENSOR READY", sliderBay.x + sliderBay.w - pad, sliderBay.y + (compact ? 15 : 20));
    }
    const trackH = compact ? 10 : 12;
    ctx.fillStyle = "#070B10";
    ctx.beginPath();
    ctx.roundRect(trackX0, trackY - trackH / 2, trackW, trackH, trackH / 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();
    const normVal = Math.max(0, Math.min(1, (snap.displaySliderValue - minS) / span));
    const thumbX = trackX0 + normVal * trackW;
    if (normVal > 1e-3) {
      const fillGrad = ctx.createLinearGradient(trackX0, trackY, thumbX, trackY);
      fillGrad.addColorStop(0, meta.accentDim);
      fillGrad.addColorStop(1, snap.drifting ? "#FFB300" : accent);
      ctx.fillStyle = fillGrad;
      ctx.beginPath();
      ctx.roundRect(trackX0, trackY - trackH / 2, Math.max(trackH, thumbX - trackX0), trackH, trackH / 2);
      ctx.fill();
    }
    const currentInt = Math.round(snap.sliderValue);
    for (let s = minS; s <= maxS; s++) {
      const t = (s - minS) / span;
      const tx = trackX0 + t * trackW;
      const isSelected = s === currentInt;
      const isTargetReveal = snap.feedbackTimer > 0 && !snap.feedbackCorrect && s === snap.challenge.targetStep;
      ctx.beginPath();
      ctx.arc(tx, trackY, isSelected ? 5.5 : isTargetReveal ? 6 : 3.2, 0, Math.PI * 2);
      if (isTargetReveal) {
        ctx.fillStyle = "#00E676";
      } else if (s <= currentInt) {
        ctx.fillStyle = snap.drifting ? "#FFB300" : accent;
      } else {
        ctx.fillStyle = "rgba(159, 177, 198, 0.35)";
      }
      ctx.fill();
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.font = `${isSelected ? "700" : "400"} ${compact ? 11 : 12}px "Space Mono", monospace`;
      ctx.fillStyle = isTargetReveal ? "#00E676" : isSelected ? "#FFFFFF" : "#8B9BB0";
      const topLabel = snap.challenge.isRatioMode ? `10^${s}` : snap.challenge.domain === "acoustics" ? `${s * 10}` : `${s}`;
      ctx.fillText(topLabel, tx, trackY - (compact ? 22 : 27));
    }
    const anchors = snap.challenge.isRatioMode ? RATIO_ANCHORS : meta.anchors;
    ctx.textBaseline = "top";
    ctx.textAlign = "center";
    ctx.font = `400 ${compact ? 10 : 11}px "Space Mono", monospace`;
    for (const anc of anchors) {
      if (anc.step < minS || anc.step > maxS) continue;
      const tx = trackX0 + (anc.step - minS) / span * trackW;
      const active = Math.round(snap.sliderValue) === anc.step;
      ctx.fillStyle = active ? accent : "rgba(159, 177, 198, 0.72)";
      ctx.fillText(anc.label, tx, trackY + (compact ? 23 : 28));
    }
    const thumbW = compact ? 26 : 30;
    const thumbH = compact ? 36 : 42;
    ctx.save();
    ctx.shadowColor = snap.drifting ? "#FFB300" : accent;
    ctx.shadowBlur = snap.isDragging ? 20 : 12;
    const tGrad = ctx.createLinearGradient(thumbX, trackY - thumbH / 2, thumbX, trackY + thumbH / 2);
    tGrad.addColorStop(0, "#2B3542");
    tGrad.addColorStop(0.5, "#1B222C");
    tGrad.addColorStop(1, "#10151C");
    ctx.fillStyle = tGrad;
    ctx.strokeStyle = snap.drifting ? "#FFB300" : accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(thumbX - thumbW / 2, trackY - thumbH / 2, thumbW, thumbH, 7);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = snap.drifting ? "#FFB300" : accent;
    ctx.fillRect(thumbX - 2, trackY - thumbH * 0.28, 4, thumbH * 0.56);
    ctx.restore();
    ctx.restore();
  }
  function drawActionBar(ctx, layout, snap, accent, compact) {
    const { actionBar, lockBtn, stabilizeBtn } = layout;
    const leftRightEdge = snap.surgeActive ? stabilizeBtn.x - 12 : lockBtn.x - 12;
    const infoW = Math.max(120, leftRightEdge - actionBar.x);
    const infoRect = {
      x: actionBar.x,
      y: actionBar.y,
      w: infoW,
      h: actionBar.h
    };
    if (snap.feedbackTimer > 0) {
      const col = snap.feedbackCorrect ? "#00E676" : "#FF5252";
      drawPanelBox(
        ctx,
        infoRect,
        col,
        snap.feedbackCorrect ? "rgba(0, 230, 118, 0.14)" : "rgba(255, 82, 82, 0.14)",
        "rgba(13, 17, 23, 0.92)"
      );
      ctx.save();
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const cx = infoRect.x + 14;
      ctx.font = `700 ${compact ? 13 : 15}px "Space Mono", monospace`;
      ctx.fillStyle = col;
      ctx.fillText(snap.feedbackText, cx, infoRect.y + infoRect.h * 0.34, infoRect.w - 24);
      ctx.font = `400 ${compact ? 11 : 13}px "Space Mono", monospace`;
      ctx.fillStyle = "#E6EDF3";
      ctx.fillText(snap.feedbackExplain, cx, infoRect.y + infoRect.h * 0.7, infoRect.w - 24);
      ctx.restore();
    } else {
      drawPanelBox(ctx, infoRect, "rgba(255, 255, 255, 0.08)");
      ctx.save();
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `400 ${compact ? 12 : 13}px "Space Mono", monospace`;
      ctx.fillStyle = "#8B9BB0";
      const hint = snap.isCoarsePointer ? "Drag or tap slider notches, then tap LOCK IN." : "Drag slider or use \u2190/\u2192 keys \u2022 SPACE to Lock In";
      ctx.fillText(hint, infoRect.x + 14, infoRect.y + infoRect.h / 2, infoRect.w - 24);
      ctx.restore();
    }
    if (snap.surgeActive) {
      const pulse = 0.7 + 0.3 * Math.sin(snap.time * 16);
      ctx.save();
      ctx.shadowColor = "#FF4081";
      ctx.shadowBlur = 16 * pulse;
      const sg = ctx.createLinearGradient(stabilizeBtn.x, stabilizeBtn.y, stabilizeBtn.x, stabilizeBtn.y + stabilizeBtn.h);
      sg.addColorStop(0, "#FF4081");
      sg.addColorStop(1, "#C51162");
      ctx.fillStyle = sg;
      ctx.strokeStyle = "#FF80AB";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(stabilizeBtn.x, stabilizeBtn.y, stabilizeBtn.w, stabilizeBtn.h, 9);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 ${compact ? 13 : 15}px "Chakra Petch", sans-serif`;
      ctx.fillText("\u26A1 STABILIZE (+50)", stabilizeBtn.x + stabilizeBtn.w / 2, stabilizeBtn.y + stabilizeBtn.h / 2);
      ctx.restore();
    }
    const disabled = snap.feedbackTimer > 0;
    ctx.save();
    if (!disabled) {
      ctx.shadowColor = accent;
      ctx.shadowBlur = 14;
    }
    const lg = ctx.createLinearGradient(lockBtn.x, lockBtn.y, lockBtn.x, lockBtn.y + lockBtn.h);
    if (disabled) {
      lg.addColorStop(0, "#232B35");
      lg.addColorStop(1, "#161B22");
    } else {
      lg.addColorStop(0, accent);
      lg.addColorStop(1, "#007C91");
    }
    ctx.fillStyle = lg;
    ctx.strokeStyle = disabled ? "rgba(255,255,255,0.16)" : "#FFFFFF";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(lockBtn.x, lockBtn.y, lockBtn.w, lockBtn.h, 9);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = disabled ? "#6E7F94" : "#061017";
    ctx.font = `700 ${compact ? 16 : 18}px "Chakra Petch", sans-serif`;
    ctx.fillText(disabled ? "NEXT..." : "LOCK IN", lockBtn.x + lockBtn.w / 2, lockBtn.y + lockBtn.h / 2);
    ctx.restore();
  }
  function drawParticlesAndPopups(ctx, snap) {
    for (const p of snap.sparks) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const pop of snap.popups) {
      const a = Math.max(0, Math.min(1, pop.life / (pop.maxLife * 0.5)));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = '700 20px "Space Mono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 6;
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  // src/main.ts
  var DecadeScaleLabGame = class {
    canvas;
    ctx;
    layout;
    audio = new LabAudio();
    // DOM overlays
    titleOverlay = document.getElementById("title-overlay");
    summaryOverlay = document.getElementById("summary-overlay");
    startBtn = document.getElementById("start-btn");
    playAgainBtn = document.getElementById("play-again-btn");
    modeShiftBtn = document.getElementById("mode-shift-btn");
    modeEndlessBtn = document.getElementById("mode-endless-btn");
    titleHint = document.getElementById("title-hint");
    statScore = document.getElementById("stat-score");
    statAccuracy = document.getElementById("stat-accuracy");
    statCombo = document.getElementById("stat-combo");
    bestScoreLine = document.getElementById("best-score-line");
    summaryHeading = document.getElementById("summary-heading");
    summaryBadge = document.getElementById("summary-badge");
    summarySub = document.getElementById("summary-sub");
    assets = {
      bg: null,
      sensors: { acoustics: null, ph: null, richter: null }
    };
    // Game state
    screen = "title";
    mode = "shift";
    paused = false;
    time = 0;
    lastRafTime = 0;
    challenges = getShiftChallenges();
    readingIndex = 0;
    activeChallenge = this.challenges[0];
    score = 0;
    bestShiftScore = 0;
    bestEndlessScore = 0;
    lives = 3;
    combo = 0;
    maxCombo = 1;
    correctCount = 0;
    attemptedCount = 0;
    // Slider & dial slip state
    sliderValue = 0;
    displaySliderValue = 0;
    isDragging = false;
    activePointerId = null;
    idleSinceMove = 0;
    readingElapsed = 0;
    drifting = false;
    // Power surge state
    surgeActive = false;
    surgeTimer = 0;
    surgeCooldown = 6.5;
    surgeIntensity = 0;
    // Feedback transition between readings
    feedbackTimer = 0;
    feedbackCorrect = false;
    feedbackText = "";
    feedbackExplain = "";
    // Juice
    popups = [];
    sparks = [];
    shakeTimer = 0;
    shakeMag = 0;
    // Gamepad edge-detection
    prevGpLeft = false;
    prevGpRight = false;
    prevGpA = false;
    prevGpX = false;
    isCoarsePointer = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      const context = this.canvas.getContext("2d");
      if (!context) throw new Error("2D canvas context unavailable");
      this.ctx = context;
      this.layout = computeLayout(window.innerWidth, window.innerHeight);
      this.resize();
      this.loadAssets();
      this.bindEvents();
      this.exposeHandle();
      this.hydrateBestScores();
      if (this.isCoarsePointer && this.titleHint) {
        this.titleHint.textContent = "Drag or tap slider notches, then tap LOCK IN";
      }
      this.audio.init().catch(() => {
      });
      document.fonts?.ready.catch(() => {
      });
      this.lastRafTime = performance.now();
      requestAnimationFrame(this.loop);
    }
    async hydrateBestScores() {
      const saved = await loadState("decade_scale_lab_best", { shift: 0, endless: 0 });
      this.bestShiftScore = Number(saved?.shift) || 0;
      this.bestEndlessScore = Number(saved?.endless) || 0;
    }
    loadImage(src) {
      const img = new Image();
      img.src = src;
      return img;
    }
    loadAssets() {
      this.assets.bg = this.loadImage("assets/backgrounds/console_bg.png");
      this.assets.sensors.acoustics = this.loadImage("assets/sprites/sensor_acoustics.png");
      this.assets.sensors.ph = this.loadImage("assets/sprites/sensor_ph.png");
      this.assets.sensors.richter = this.loadImage("assets/sprites/sensor_richter.png");
    }
    resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.floor(w * dpr));
      this.canvas.height = Math.max(1, Math.floor(h * dpr));
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.layout = computeLayout(w, h);
    };
    bindEvents() {
      window.addEventListener("resize", this.resize);
      this.modeShiftBtn.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playUiClick();
        this.mode = "shift";
        this.modeShiftBtn.classList.add("active");
        this.modeEndlessBtn.classList.remove("active");
        this.startBtn.textContent = "Start Shift";
      });
      this.modeEndlessBtn.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playUiClick();
        this.mode = "endless";
        this.modeEndlessBtn.classList.add("active");
        this.modeShiftBtn.classList.remove("active");
        this.startBtn.textContent = "Start Endless";
      });
      this.startBtn.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playUiClick();
        this.startGame();
      });
      this.playAgainBtn.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playUiClick();
        this.startGame();
      });
      this.canvas.addEventListener("pointerdown", this.onPointerDown);
      window.addEventListener("pointermove", this.onPointerMove);
      window.addEventListener("pointerup", this.onPointerUp);
      window.addEventListener("pointercancel", this.onPointerUp);
      window.addEventListener("keydown", this.onKeyDown);
    }
    startGame() {
      this.screen = "playing";
      this.titleOverlay.classList.add("hidden");
      this.summaryOverlay.classList.add("hidden");
      this.score = 0;
      this.lives = 3;
      this.combo = 0;
      this.maxCombo = 1;
      this.correctCount = 0;
      this.attemptedCount = 0;
      this.readingIndex = 0;
      this.popups = [];
      this.sparks = [];
      this.feedbackTimer = 0;
      if (this.mode === "shift") {
        this.challenges = getShiftChallenges();
      } else {
        this.challenges = [generateEndlessChallenge(0)];
      }
      this.loadReading(0);
      this.syncHandle();
    }
    loadReading(idx) {
      this.readingIndex = idx;
      if (this.mode === "shift") {
        this.activeChallenge = this.challenges[idx];
      } else {
        this.activeChallenge = generateEndlessChallenge(idx);
      }
      this.sliderValue = this.activeChallenge.startStep;
      this.displaySliderValue = this.activeChallenge.startStep;
      this.idleSinceMove = 0;
      this.readingElapsed = 0;
      this.drifting = false;
      this.surgeActive = false;
      this.surgeTimer = 0;
      this.surgeIntensity = 0;
      const allowSurge = this.mode === "endless" ? idx >= 2 : idx >= 3;
      this.surgeCooldown = allowSurge ? Math.max(2.6, 5.2 - idx * 0.22) : 999;
      this.syncHandle();
    }
    getMultiplier() {
      if (this.combo >= 6) return 4;
      if (this.combo >= 4) return 3;
      if (this.combo >= 2) return 2;
      return 1;
    }
    pointerToStep(clientX) {
      const { trackX0, trackX1 } = this.layout;
      const minS = this.activeChallenge.minStep;
      const maxS = this.activeChallenge.maxStep;
      const t = Math.max(0, Math.min(1, (clientX - trackX0) / Math.max(1, trackX1 - trackX0)));
      return Math.round(minS + t * (maxS - minS));
    }
    setSliderStep(step, playSound = true) {
      const minS = this.activeChallenge.minStep;
      const maxS = this.activeChallenge.maxStep;
      const clamped = Math.max(minS, Math.min(maxS, Math.round(step)));
      if (clamped !== Math.round(this.sliderValue)) {
        this.sliderValue = clamped;
        if (playSound) {
          this.audio.playSliderTick(clamped - minS, maxS - minS);
        }
        navigator.vibrate?.(8);
      } else {
        this.sliderValue = clamped;
      }
      this.idleSinceMove = 0;
      this.drifting = false;
      this.syncHandle();
    }
    onPointerDown = (e) => {
      if (this.screen !== "playing") return;
      if (e.pointerType === "touch") this.isCoarsePointer = true;
      this.audio.unlockAndStartBgm();
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (pointInRect(px, py, this.layout.muteBtn)) {
        this.audio.toggleMute();
        return;
      }
      if (this.surgeActive && pointInRect(px, py, this.layout.stabilizeBtn)) {
        this.stabilizeSurge();
        return;
      }
      if (this.feedbackTimer <= 0 && pointInRect(px, py, this.layout.lockBtn)) {
        this.lockIn();
        return;
      }
      if (this.feedbackTimer <= 0 && pointInRect(px, py, this.layout.sliderBay)) {
        this.isDragging = true;
        this.activePointerId = e.pointerId;
        this.setSliderStep(this.pointerToStep(px), true);
      }
    };
    onPointerMove = (e) => {
      if (!this.isDragging || this.activePointerId !== e.pointerId) return;
      if (this.screen !== "playing" || this.feedbackTimer > 0) return;
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      this.setSliderStep(this.pointerToStep(px), true);
    };
    onPointerUp = (e) => {
      if (this.activePointerId === e.pointerId) {
        this.isDragging = false;
        this.activePointerId = null;
        this.idleSinceMove = 0;
      }
    };
    onKeyDown = (e) => {
      if (this.screen === "title" && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        this.audio.unlockAndStartBgm();
        this.startGame();
        return;
      }
      if (this.screen !== "playing") return;
      this.audio.unlockAndStartBgm();
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        if (this.feedbackTimer <= 0) this.setSliderStep(Math.round(this.sliderValue) + 1, true);
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        if (this.feedbackTimer <= 0) this.setSliderStep(Math.round(this.sliderValue) - 1, true);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (this.feedbackTimer <= 0) this.lockIn();
      } else if (e.key === "s" || e.key === "S" || e.key === "Shift") {
        if (this.surgeActive) this.stabilizeSurge();
      } else if (e.key === "m" || e.key === "M") {
        this.audio.toggleMute();
      }
    };
    pollGamepad() {
      if (this.screen !== "playing" || !navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      const pad = pads?.[0];
      if (!pad) return;
      const left = (pad.axes[0] ?? 0) < -0.5 || Boolean(pad.buttons[14]?.pressed);
      const right = (pad.axes[0] ?? 0) > 0.5 || Boolean(pad.buttons[15]?.pressed);
      const aBtn = Boolean(pad.buttons[0]?.pressed);
      const xBtn = Boolean(pad.buttons[2]?.pressed);
      if (left && !this.prevGpLeft && this.feedbackTimer <= 0) {
        this.setSliderStep(Math.round(this.sliderValue) - 1, true);
      }
      if (right && !this.prevGpRight && this.feedbackTimer <= 0) {
        this.setSliderStep(Math.round(this.sliderValue) + 1, true);
      }
      if (aBtn && !this.prevGpA && this.feedbackTimer <= 0) {
        this.lockIn();
      }
      if (xBtn && !this.prevGpX && this.surgeActive) {
        this.stabilizeSurge();
      }
      this.prevGpLeft = left;
      this.prevGpRight = right;
      this.prevGpA = aBtn;
      this.prevGpX = xBtn;
    }
    spawnSparks(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 190;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          size: 2 + Math.random() * 2.8,
          life: 0.35 + Math.random() * 0.3,
          maxLife: 0.65
        });
      }
    }
    addPopup(x, y, text, color) {
      this.popups.push({
        x,
        y,
        vy: -48,
        text,
        color,
        life: 1.15,
        maxLife: 1.15
      });
    }
    stabilizeSurge() {
      if (!this.surgeActive) return;
      this.surgeActive = false;
      this.surgeTimer = 0;
      this.surgeIntensity = 0;
      this.surgeCooldown = 5.5;
      this.score += 50;
      this.audio.playStabilize();
      navigator.vibrate?.(15);
      const cx = this.layout.stabilizeBtn.x + this.layout.stabilizeBtn.w / 2;
      const cy = this.layout.stabilizeBtn.y;
      this.addPopup(cx, cy, "+50 DP STABILIZED", "#00E5FF");
      this.spawnSparks(cx, cy + 20, "#00E5FF", 16);
      this.syncHandle();
    }
    lockIn() {
      if (this.screen !== "playing" || this.feedbackTimer > 0) return;
      const chosen = Math.round(this.sliderValue);
      const target = this.activeChallenge.targetStep;
      this.attemptedCount++;
      this.drifting = false;
      this.surgeActive = false;
      this.surgeIntensity = 0;
      const thumbX = this.layout.trackX0 + (chosen - this.activeChallenge.minStep) / Math.max(1, this.activeChallenge.maxStep - this.activeChallenge.minStep) * (this.layout.trackX1 - this.layout.trackX0);
      if (chosen === target) {
        this.correctCount++;
        this.combo++;
        const mult = this.getMultiplier();
        if (mult > this.maxCombo) this.maxCombo = mult;
        const speedBonus = Math.max(0, Math.round(50 - this.readingElapsed * 5));
        const gained = 100 * mult + speedBonus;
        this.score += gained;
        this.feedbackCorrect = true;
        this.feedbackText = `\u2713 CALIBRATED! +${gained} DP${mult > 1 ? ` (${mult}\xD7 COMBO)` : ""}`;
        this.feedbackExplain = this.activeChallenge.explanation;
        this.feedbackTimer = 1.35;
        this.audio.playSuccess(mult);
        navigator.vibrate?.(18);
        this.addPopup(thumbX, this.layout.trackY - 26, `+${gained} DP`, "#00E676");
        this.spawnSparks(thumbX, this.layout.trackY, DOMAIN_META[this.activeChallenge.domain].accent, 22);
      } else {
        this.combo = 0;
        if (this.mode === "endless") {
          this.lives = Math.max(0, this.lives - 1);
        }
        this.feedbackCorrect = false;
        const meta = DOMAIN_META[this.activeChallenge.domain];
        const targetStr = this.activeChallenge.isRatioMode ? `10^${target}` : meta.formatStep(target);
        this.feedbackText = `\u2715 MISMATCH \u2014 TARGET WAS ${targetStr}`;
        this.feedbackExplain = this.activeChallenge.explanation;
        this.feedbackTimer = 1.85;
        this.shakeTimer = 0.25;
        this.shakeMag = 6;
        this.audio.playError();
        navigator.vibrate?.([25, 30, 25]);
        this.addPopup(thumbX, this.layout.trackY - 26, "MISCALIBRATED", "#FF5252");
        this.spawnSparks(thumbX, this.layout.trackY, "#FF5252", 14);
      }
      this.syncHandle();
    }
    finishGame() {
      this.screen = "gameover";
      const accuracy = this.attemptedCount > 0 ? Math.round(this.correctCount / this.attemptedCount * 100) : 0;
      if (this.mode === "shift" && this.score > this.bestShiftScore) {
        this.bestShiftScore = this.score;
        saveState("decade_scale_lab_best", { shift: this.bestShiftScore, endless: this.bestEndlessScore });
      } else if (this.mode === "endless" && this.score > this.bestEndlessScore) {
        this.bestEndlessScore = this.score;
        saveState("decade_scale_lab_best", { shift: this.bestShiftScore, endless: this.bestEndlessScore });
      }
      this.statScore.textContent = this.score.toLocaleString();
      this.statAccuracy.textContent = `${accuracy}%`;
      this.statCombo.textContent = `${this.maxCombo}\xD7`;
      const bestVal = this.mode === "shift" ? this.bestShiftScore : this.bestEndlessScore;
      this.bestScoreLine.textContent = `Best ${this.mode === "shift" ? "Shift" : "Endless"}: ${bestVal.toLocaleString()} DP`;
      if (this.mode === "endless") {
        this.summaryBadge.innerHTML = '<span class="dot"></span> ENDLESS SHIFT ENDED';
        this.summaryHeading.textContent = "Console Offline";
        this.summarySub.textContent = `Completed ${this.correctCount} accurate logarithmic calibrations.`;
      } else {
        this.summaryBadge.innerHTML = '<span class="dot"></span> SHIFT COMPLETE';
        this.summaryHeading.textContent = accuracy >= 80 ? "Chief Analyst!" : "Shift Report";
        this.summarySub.textContent = "All Acoustics, pH, and Richter multi-order sensors calibrated.";
      }
      this.summaryOverlay.classList.remove("hidden");
      this.syncHandle();
    }
    step(dt) {
      this.time += dt;
      if (this.screen === "title") {
        const demoSpan = this.activeChallenge.maxStep - this.activeChallenge.minStep;
        this.displaySliderValue = (Math.sin(this.time * 0.7) * 0.5 + 0.5) * demoSpan;
        this.sliderValue = Math.round(this.displaySliderValue);
        this.syncHandle();
        return;
      }
      if (this.screen !== "playing" || this.paused) return;
      this.pollGamepad();
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const p = this.sparks[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) this.sparks.splice(i, 1);
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.y += pop.vy * dt;
        pop.life -= dt;
        if (pop.life <= 0) this.popups.splice(i, 1);
      }
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }
      this.displaySliderValue += (this.sliderValue - this.displaySliderValue) * Math.min(1, dt * 18);
      if (this.feedbackTimer > 0) {
        this.feedbackTimer -= dt;
        if (this.feedbackTimer <= 0) {
          this.feedbackTimer = 0;
          if (this.mode === "endless" && this.lives <= 0) {
            this.finishGame();
            return;
          }
          if (this.mode === "shift" && this.readingIndex + 1 >= this.challenges.length) {
            this.finishGame();
            return;
          }
          this.loadReading(this.readingIndex + 1);
        }
        this.syncHandle();
        return;
      }
      this.readingElapsed += dt;
      if (!this.isDragging && this.sliderValue > this.activeChallenge.minStep) {
        this.idleSinceMove += dt;
        const grace = Math.max(0.85, 1.45 - this.readingIndex * 0.04);
        if (this.idleSinceMove > grace) {
          this.drifting = true;
          const slipRate = 0.55 + Math.min(0.85, this.readingIndex * 0.06);
          this.sliderValue = Math.max(this.activeChallenge.minStep, this.sliderValue - slipRate * dt);
          this.audio.playDriftPulse();
        }
      } else {
        this.drifting = false;
      }
      if (this.surgeActive) {
        this.surgeTimer -= dt;
        this.surgeIntensity = Math.min(1, this.surgeTimer / 0.4);
        if (this.surgeTimer <= 0) {
          this.surgeActive = false;
          this.surgeIntensity = 0;
          this.surgeCooldown = Math.max(3.5, 6.2 - this.readingIndex * 0.2);
        }
      } else {
        this.surgeCooldown -= dt;
        if (this.surgeCooldown <= 0) {
          this.surgeActive = true;
          this.surgeTimer = 2.6;
          this.surgeIntensity = 1;
          this.shakeTimer = 0.22;
          this.shakeMag = 4;
          this.audio.playPowerSurge();
          this.spawnSparks(
            this.layout.promptBay.x + this.layout.promptBay.w * 0.5,
            this.layout.promptBay.y + this.layout.promptBay.h - 24,
            "#FF4081",
            18
          );
        }
      }
      this.syncHandle();
    }
    render() {
      const shakeOffset = this.shakeTimer > 0 ? {
        x: (Math.random() * 2 - 1) * this.shakeMag * (this.shakeTimer / 0.25),
        y: (Math.random() * 2 - 1) * this.shakeMag * (this.shakeTimer / 0.25)
      } : { x: 0, y: 0 };
      renderConsole(this.ctx, this.layout, this.assets, {
        time: this.time,
        screen: this.screen,
        mode: this.mode,
        score: this.score,
        lives: this.lives,
        combo: this.combo,
        multiplier: this.getMultiplier(),
        readingIndex: this.readingIndex,
        totalReadings: this.challenges.length,
        challenge: this.activeChallenge,
        sliderValue: this.sliderValue,
        displaySliderValue: this.displaySliderValue,
        isDragging: this.isDragging,
        drifting: this.drifting,
        driftProgress: this.drifting ? 1 : 0,
        surgeActive: this.surgeActive,
        surgeIntensity: this.surgeIntensity,
        surgeTimeLeft: this.surgeTimer,
        feedbackTimer: this.feedbackTimer,
        feedbackCorrect: this.feedbackCorrect,
        feedbackText: this.feedbackText,
        feedbackExplain: this.feedbackExplain,
        muted: this.audio.isMuted(),
        isCoarsePointer: this.isCoarsePointer,
        popups: this.popups,
        sparks: this.sparks,
        shakeOffset
      });
    }
    loop = (now) => {
      const dt = Math.min(0.05, Math.max(1e-3, (now - this.lastRafTime) / 1e3));
      this.lastRafTime = now;
      this.step(dt);
      this.render();
      requestAnimationFrame(this.loop);
    };
    exposeHandle() {
      window.game = {
        state: {
          screen: this.screen,
          mode: this.mode,
          score: this.score,
          lives: this.lives,
          combo: this.combo,
          multiplier: this.getMultiplier(),
          maxCombo: this.maxCombo,
          readingIndex: this.readingIndex,
          totalReadings: this.challenges.length,
          correctCount: this.correctCount,
          attemptedCount: this.attemptedCount,
          sliderValue: this.sliderValue,
          targetStep: this.activeChallenge.targetStep,
          domain: this.activeChallenge.domain,
          surgeActive: this.surgeActive,
          drifting: this.drifting,
          player: { x: 0, y: 0, sliderStep: Math.round(this.sliderValue) }
        },
        sim: (seconds) => {
          const steps = Math.max(1, Math.ceil(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            this.step(dt);
          }
          this.render();
        },
        pause: () => {
          this.paused = true;
        },
        resume: () => {
          this.paused = false;
        },
        setSlider: (step) => {
          this.setSliderStep(step, false);
          this.displaySliderValue = this.sliderValue;
          this.render();
        },
        lockIn: () => {
          this.lockIn();
          this.render();
        },
        stabilize: () => {
          this.stabilizeSurge();
          this.render();
        }
      };
    }
    syncHandle() {
      if (!window.game) return;
      const s = window.game.state;
      s.screen = this.screen;
      s.mode = this.mode;
      s.score = this.score;
      s.lives = this.lives;
      s.combo = this.combo;
      s.multiplier = this.getMultiplier();
      s.maxCombo = this.maxCombo;
      s.readingIndex = this.readingIndex;
      s.totalReadings = this.challenges.length;
      s.correctCount = this.correctCount;
      s.attemptedCount = this.attemptedCount;
      s.sliderValue = Number(this.sliderValue.toFixed(2));
      s.targetStep = this.activeChallenge.targetStep;
      s.domain = this.activeChallenge.domain;
      s.surgeActive = this.surgeActive;
      s.drifting = this.drifting;
      s.player.sliderStep = Math.round(this.sliderValue);
      const span = Math.max(1, this.activeChallenge.maxStep - this.activeChallenge.minStep);
      s.player.x = Math.round(
        this.layout.trackX0 + (this.displaySliderValue - this.activeChallenge.minStep) / span * (this.layout.trackX1 - this.layout.trackX0)
      );
      s.player.y = Math.round(this.layout.trackY);
    }
  };
  new DecadeScaleLabGame();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvY2hhbGxlbmdlcy50cyIsICIuLi9zcmMvdmlzdWFsaXplcnMudHMiLCAiLi4vc3JjL2NvbnNvbGVSZW5kZXJlci50cyIsICIuLi9zcmMvbWFpbi50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcblxuZXhwb3J0IGNsYXNzIExhYkF1ZGlvIHtcbiAgcHJpdmF0ZSBtZ3I6IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBiZ21Mb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG4gIHByaXZhdGUgbGFzdFRpY2tUaW1lID0gMDtcbiAgcHJpdmF0ZSBsYXN0RHJpZnRCZWVwID0gMDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLm1nciA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4yOCxcbiAgICAgIHNmeFZvbHVtZTogMC43MixcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAnZGVjYWRlX3NjYWxlX2xhYl9tdXRlZCcsXG4gICAgfSk7XG4gIH1cblxuICBhc3luYyBpbml0KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHJlcyA9IGF3YWl0IHRoaXMubWdyLmxvYWQoeyBiZ206ICdhc3NldHMvYXVkaW8vYmdtX2xhYi5tcDMnIH0pO1xuICAgIHRoaXMuYmdtTG9hZGVkID0gcmVzLmxvYWRlZC5pbmNsdWRlcygnYmdtJyk7XG4gIH1cblxuICB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgICB0aGlzLm1nci51bmxvY2soKTtcbiAgICBpZiAodGhpcy5iZ21Mb2FkZWQgJiYgIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMubWdyLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjI4LCBmYWRlTXM6IDYwMCB9KTtcbiAgICB9XG4gIH1cblxuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHRoaXMubWdyLnVubG9jaygpO1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5tZ3IudG9nZ2xlTXV0ZSgpO1xuICAgIGlmICghbXV0ZWQgJiYgdGhpcy5iZ21Mb2FkZWQgJiYgIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMubWdyLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjI4LCBmYWRlTXM6IDQwMCB9KTtcbiAgICB9XG4gICAgcmV0dXJuIG11dGVkO1xuICB9XG5cbiAgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5tZ3IuaXNNdXRlZCgpO1xuICB9XG5cbiAgLyoqIENyaXNwIGRldGVudCBjbGljayB3aG9zZSBwaXRjaCBzY2FsZXMgc21vb3RobHkgd2l0aCB0aGUgZGVjYWRlIHN0ZXAuICovXG4gIHBsYXlTbGlkZXJUaWNrKHN0ZXA6IG51bWJlciwgbWF4U3RlcDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tZ3IuY29udGV4dDtcbiAgICBjb25zdCBvdXQgPSB0aGlzLm1nci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFvdXQgfHwgdGhpcy5tZ3IuaXNNdXRlZCgpKSByZXR1cm47XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGlmIChub3cgLSB0aGlzLmxhc3RUaWNrVGltZSA8IDAuMDMpIHJldHVybjtcbiAgICB0aGlzLmxhc3RUaWNrVGltZSA9IG5vdztcblxuICAgIGNvbnN0IGZyYWMgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCBzdGVwIC8gTWF0aC5tYXgoMSwgbWF4U3RlcCkpKTtcbiAgICBjb25zdCBmcmVxID0gMzIwICsgZnJhYyAqIDU0MDtcblxuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZnJlcSwgbm93KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoZnJlcSAqIDAuNjUsIG5vdyArIDAuMDM4KTtcblxuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjE4LCBub3cpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjA0Mik7XG5cbiAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQobm93KTtcbiAgICBvc2Muc3RvcChub3cgKyAwLjA0NSk7XG4gIH1cblxuICAvKiogTWVjaGFuaWNhbCBsYXRjaCArIGNyeXN0YWxsaW5lIGNoaW1lIG9uIGNvcnJlY3QgbG9jay1pbi4gKi9cbiAgcGxheVN1Y2Nlc3MobXVsdGlwbGllcjogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tZ3IuY29udGV4dDtcbiAgICBjb25zdCBvdXQgPSB0aGlzLm1nci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFvdXQgfHwgdGhpcy5tZ3IuaXNNdXRlZCgpKSByZXR1cm47XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgY29uc3QgYmFzZU5vdGVzID0gbXVsdGlwbGllciA+PSAzID8gWzUyMy4yNSwgNjU5LjI1LCA3ODMuOTksIDEwNDYuNV0gOiBbNDQwLCA1NTQuMzcsIDY1OS4yNV07XG4gICAgYmFzZU5vdGVzLmZvckVhY2goKGZyZXEsIGkpID0+IHtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIG9zYy50eXBlID0gJ3NpbmUnO1xuICAgICAgY29uc3QgdCA9IG5vdyArIGkgKiAwLjA1NTtcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZnJlcSwgdCk7XG4gICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIHQpO1xuICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMiwgdCArIDAuMDE1KTtcbiAgICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4yOCk7XG4gICAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgICAgb3NjLnN0YXJ0KHQpO1xuICAgICAgb3NjLnN0b3AodCArIDAuMyk7XG4gICAgfSk7XG4gIH1cblxuICAvKiogTG93IHRlbGVtZXRyeSBidXp6IG9uIGluY29ycmVjdCBsb2NrLWluLiAqL1xuICBwbGF5RXJyb3IoKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tZ3IuY29udGV4dDtcbiAgICBjb25zdCBvdXQgPSB0aGlzLm1nci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFvdXQgfHwgdGhpcy5tZ3IuaXNNdXRlZCgpKSByZXR1cm47XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICdzYXd0b290aCc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxOTAsIG5vdyk7XG4gICAgb3NjLmZyZXF1ZW5jeS5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgxMjUsIG5vdyArIDAuMjIpO1xuXG4gICAgY29uc3QgZmlsdGVyID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgIGZpbHRlci50eXBlID0gJ2xvd3Bhc3MnO1xuICAgIGZpbHRlci5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoNjIwLCBub3cpO1xuXG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMjIsIG5vdyk7XG4gICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMjUpO1xuXG4gICAgb3NjLmNvbm5lY3QoZmlsdGVyKTtcbiAgICBmaWx0ZXIuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQobm93KTtcbiAgICBvc2Muc3RvcChub3cgKyAwLjI2KTtcbiAgfVxuXG4gIC8qKiBFbGVjdHJpYyBzdGF0aWMgemFwIHdoZW4gYSBwb3dlciBzdXJnZSBoaXRzLiAqL1xuICBwbGF5UG93ZXJTdXJnZSgpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1nci5jb250ZXh0O1xuICAgIGNvbnN0IG91dCA9IHRoaXMubWdyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIW91dCB8fCB0aGlzLm1nci5pc011dGVkKCkpIHJldHVybjtcbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICAvLyBTaG9ydCBmaWx0ZXJlZCBub2lzZSBidXJzdFxuICAgIGNvbnN0IGxlbiA9IE1hdGguZmxvb3IoY3R4LnNhbXBsZVJhdGUgKiAwLjI0KTtcbiAgICBjb25zdCBidWZmZXIgPSBjdHguY3JlYXRlQnVmZmVyKDEsIGxlbiwgY3R4LnNhbXBsZVJhdGUpO1xuICAgIGNvbnN0IGRhdGEgPSBidWZmZXIuZ2V0Q2hhbm5lbERhdGEoMCk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBsZW47IGkrKykge1xuICAgICAgZGF0YVtpXSA9IChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogTWF0aC5leHAoLWkgLyAobGVuICogMC40NSkpO1xuICAgIH1cbiAgICBjb25zdCBub2lzZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICBub2lzZS5idWZmZXIgPSBidWZmZXI7XG5cbiAgICBjb25zdCBicCA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICBicC50eXBlID0gJ2JhbmRwYXNzJztcbiAgICBicC5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMTYwMCwgbm93KTtcbiAgICBicC5RLnNldFZhbHVlQXRUaW1lKDEuOCwgbm93KTtcblxuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjI4LCBub3cpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjI0KTtcblxuICAgIG5vaXNlLmNvbm5lY3QoYnApO1xuICAgIGJwLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgbm9pc2Uuc3RhcnQobm93KTtcblxuICAgIC8vIERlc2NlbmRpbmcgZWxlY3RyaWMgcGl0Y2ggc3dlZXBcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IG9nID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICdzcXVhcmUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoODgwLCBub3cpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgxNjAsIG5vdyArIDAuMTgpO1xuICAgIG9nLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4xMiwgbm93KTtcbiAgICBvZy5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMik7XG4gICAgb3NjLmNvbm5lY3Qob2cpO1xuICAgIG9nLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQobm93KTtcbiAgICBvc2Muc3RvcChub3cgKyAwLjIxKTtcbiAgfVxuXG4gIC8qKiBDbGVhbiBkaXNjaGFyZ2UgcGluZyB3aGVuIHBsYXllciBzdGFiaWxpemVzIGEgcG93ZXIgc3VyZ2UuICovXG4gIHBsYXlTdGFiaWxpemUoKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tZ3IuY29udGV4dDtcbiAgICBjb25zdCBvdXQgPSB0aGlzLm1nci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFvdXQgfHwgdGhpcy5tZ3IuaXNNdXRlZCgpKSByZXR1cm47XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDQ4MCwgbm93KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoOTYwLCBub3cgKyAwLjE0KTtcbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4yLCBub3cpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjE4KTtcbiAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQobm93KTtcbiAgICBvc2Muc3RvcChub3cgKyAwLjE5KTtcbiAgfVxuXG4gIC8qKiBTdWJ0bGUgYW1iZXIgd2FybmluZyBwdWxzZSB3aGVuIGRpYWwgaXMgc2xpcHBpbmcgYmFjay4gKi9cbiAgcGxheURyaWZ0UHVsc2UoKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tZ3IuY29udGV4dDtcbiAgICBjb25zdCBvdXQgPSB0aGlzLm1nci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFvdXQgfHwgdGhpcy5tZ3IuaXNNdXRlZCgpKSByZXR1cm47XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGlmIChub3cgLSB0aGlzLmxhc3REcmlmdEJlZXAgPCAwLjM1KSByZXR1cm47XG4gICAgdGhpcy5sYXN0RHJpZnRCZWVwID0gbm93O1xuXG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDI4MCwgbm93KTtcbiAgICBvc2MuZnJlcXVlbmN5LmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDI0MCwgbm93ICsgMC4wOCk7XG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDgsIG5vdyk7XG4gICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMDkpO1xuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydChub3cpO1xuICAgIG9zYy5zdG9wKG5vdyArIDAuMSk7XG4gIH1cblxuICBwbGF5VWlDbGljaygpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1nci5jb250ZXh0O1xuICAgIGNvbnN0IG91dCA9IHRoaXMubWdyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIW91dCB8fCB0aGlzLm1nci5pc011dGVkKCkpIHJldHVybjtcbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICd0cmlhbmdsZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg2MjAsIG5vdyk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDQyMCwgbm93ICsgMC4wNCk7XG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMTQsIG5vdyk7XG4gICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMDQ1KTtcbiAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQobm93KTtcbiAgICBvc2Muc3RvcChub3cgKyAwLjA1KTtcbiAgfVxufVxuIiwgImltcG9ydCB7IENoYWxsZW5nZSwgU2NhbGVBbmNob3IsIFNlbnNvckRvbWFpbiB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgRE9NQUlOX01FVEE6IFJlY29yZDxcbiAgU2Vuc29yRG9tYWluLFxuICB7XG4gICAgbmFtZTogc3RyaW5nO1xuICAgIHNob3J0TmFtZTogc3RyaW5nO1xuICAgIHVuaXQ6IHN0cmluZztcbiAgICBhY2NlbnQ6IHN0cmluZztcbiAgICBhY2NlbnREaW06IHN0cmluZztcbiAgICBtaW5TdGVwOiBudW1iZXI7XG4gICAgbWF4U3RlcDogbnVtYmVyO1xuICAgIGFuY2hvcnM6IFNjYWxlQW5jaG9yW107XG4gICAgZm9ybWF0U3RlcDogKHN0ZXA6IG51bWJlcikgPT4gc3RyaW5nO1xuICAgIGZvcm1hdEludGVuc2l0eTogKHN0ZXA6IG51bWJlcikgPT4gc3RyaW5nO1xuICB9XG4+ID0ge1xuICBhY291c3RpY3M6IHtcbiAgICBuYW1lOiAnQUNPVVNUSUNTJyxcbiAgICBzaG9ydE5hbWU6ICdkQicsXG4gICAgdW5pdDogJ2RCJyxcbiAgICBhY2NlbnQ6ICcjMDBFNUZGJyxcbiAgICBhY2NlbnREaW06ICdyZ2JhKDAsIDIyOSwgMjU1LCAwLjIyKScsXG4gICAgbWluU3RlcDogMCxcbiAgICBtYXhTdGVwOiAxNCxcbiAgICBhbmNob3JzOiBbXG4gICAgICB7IHN0ZXA6IDAsIGxhYmVsOiAnMCBkQiBUaHJlc2hvbGQnIH0sXG4gICAgICB7IHN0ZXA6IDIsIGxhYmVsOiAnMjAgZEIgV2hpc3BlcicgfSxcbiAgICAgIHsgc3RlcDogNiwgbGFiZWw6ICc2MCBkQiBUYWxrJyB9LFxuICAgICAgeyBzdGVwOiA5LCBsYWJlbDogJzkwIGRCIFN1YndheScgfSxcbiAgICAgIHsgc3RlcDogMTMsIGxhYmVsOiAnMTMwIGRCIEpldCcgfSxcbiAgICBdLFxuICAgIGZvcm1hdFN0ZXA6IChzdGVwKSA9PiBgJHtzdGVwICogMTB9IGRCYCxcbiAgICBmb3JtYXRJbnRlbnNpdHk6IChzdGVwKSA9PiBgMTBeJHtzdGVwfSBJXHUyMDgwYCxcbiAgfSxcbiAgcGg6IHtcbiAgICBuYW1lOiAnQ0hFTUlTVFJZJyxcbiAgICBzaG9ydE5hbWU6ICdwSCcsXG4gICAgdW5pdDogJ3BIJyxcbiAgICBhY2NlbnQ6ICcjMDBFNjc2JyxcbiAgICBhY2NlbnREaW06ICdyZ2JhKDAsIDIzMCwgMTE4LCAwLjIyKScsXG4gICAgbWluU3RlcDogMCxcbiAgICBtYXhTdGVwOiAxNCxcbiAgICBhbmNob3JzOiBbXG4gICAgICB7IHN0ZXA6IDEsIGxhYmVsOiAncEggMSBBY2lkJyB9LFxuICAgICAgeyBzdGVwOiAzLCBsYWJlbDogJ3BIIDMgVmluZWdhcicgfSxcbiAgICAgIHsgc3RlcDogNywgbGFiZWw6ICdwSCA3IFdhdGVyJyB9LFxuICAgICAgeyBzdGVwOiAxMCwgbGFiZWw6ICdwSCAxMCBTb2FwJyB9LFxuICAgICAgeyBzdGVwOiAxMywgbGFiZWw6ICdwSCAxMyBCbGVhY2gnIH0sXG4gICAgXSxcbiAgICBmb3JtYXRTdGVwOiAoc3RlcCkgPT4gYHBIICR7c3RlcH1gLFxuICAgIGZvcm1hdEludGVuc2l0eTogKHN0ZXApID0+IChzdGVwID09PSAwID8gJ1tIK10gPSAxMF4wIE0gKDEgTSknIDogYFtIK10gPSAxMF4tJHtzdGVwfSBNYCksXG4gIH0sXG4gIHJpY2h0ZXI6IHtcbiAgICBuYW1lOiAnU0VJU01PTE9HWScsXG4gICAgc2hvcnROYW1lOiAnTScsXG4gICAgdW5pdDogJ00nLFxuICAgIGFjY2VudDogJyNGRkIzMDAnLFxuICAgIGFjY2VudERpbTogJ3JnYmEoMjU1LCAxNzksIDAsIDAuMjIpJyxcbiAgICBtaW5TdGVwOiAwLFxuICAgIG1heFN0ZXA6IDEwLFxuICAgIGFuY2hvcnM6IFtcbiAgICAgIHsgc3RlcDogMiwgbGFiZWw6ICdNMiBNaWNybycgfSxcbiAgICAgIHsgc3RlcDogNCwgbGFiZWw6ICdNNCBMaWdodCcgfSxcbiAgICAgIHsgc3RlcDogNSwgbGFiZWw6ICdNNSBNb2QnIH0sXG4gICAgICB7IHN0ZXA6IDcsIGxhYmVsOiAnTTcgTWFqb3InIH0sXG4gICAgICB7IHN0ZXA6IDksIGxhYmVsOiAnTTkgTWVnYScgfSxcbiAgICBdLFxuICAgIGZvcm1hdFN0ZXA6IChzdGVwKSA9PiBgTSAke3N0ZXB9LjBgLFxuICAgIGZvcm1hdEludGVuc2l0eTogKHN0ZXApID0+IGAxMF4ke3N0ZXB9IEFcdTIwODBgLFxuICB9LFxufTtcblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdFJlYWRhYmxlTXVsdGlwbGllcihwb3dlcjogbnVtYmVyKTogc3RyaW5nIHtcbiAgaWYgKHBvd2VyIDw9IDApIHJldHVybiAnMVx1MDBENyc7XG4gIGlmIChwb3dlciA9PT0gMSkgcmV0dXJuICcxMFx1MDBENyc7XG4gIGlmIChwb3dlciA9PT0gMikgcmV0dXJuICcxMDBcdTAwRDcnO1xuICBpZiAocG93ZXIgPT09IDMpIHJldHVybiAnMSwwMDBcdTAwRDcnO1xuICBpZiAocG93ZXIgPT09IDQpIHJldHVybiAnMTAsMDAwXHUwMEQ3JztcbiAgaWYgKHBvd2VyID09PSA1KSByZXR1cm4gJzEwMEtcdTAwRDcnO1xuICBpZiAocG93ZXIgPT09IDYpIHJldHVybiAnMU1cdTAwRDcnO1xuICBpZiAocG93ZXIgPT09IDcpIHJldHVybiAnMTBNXHUwMEQ3JztcbiAgaWYgKHBvd2VyID09PSA4KSByZXR1cm4gJzEwME1cdTAwRDcnO1xuICBpZiAocG93ZXIgPT09IDkpIHJldHVybiAnMUJcdTAwRDcnO1xuICBpZiAocG93ZXIgPT09IDEwKSByZXR1cm4gJzEwQlx1MDBENyc7XG4gIGlmIChwb3dlciA9PT0gMTEpIHJldHVybiAnMTAwQlx1MDBENyc7XG4gIHJldHVybiBgMTBeJHtwb3dlcn1cdTAwRDdgO1xufVxuXG5leHBvcnQgY29uc3QgUkFUSU9fQU5DSE9SUzogU2NhbGVBbmNob3JbXSA9IFtcbiAgeyBzdGVwOiAwLCBsYWJlbDogJzFcdTAwRDcnIH0sXG4gIHsgc3RlcDogMiwgbGFiZWw6ICcxMDBcdTAwRDcnIH0sXG4gIHsgc3RlcDogNCwgbGFiZWw6ICcxMEtcdTAwRDcnIH0sXG4gIHsgc3RlcDogNiwgbGFiZWw6ICcxTVx1MDBENycgfSxcbiAgeyBzdGVwOiA5LCBsYWJlbDogJzFCXHUwMEQ3JyB9LFxuICB7IHN0ZXA6IDExLCBsYWJlbDogJzEwMEJcdTAwRDcnIH0sXG5dO1xuXG4vKiogQ3VyYXRlZCAxMi1yZWFkaW5nIHNoaWZ0IHByb2dyZXNzaW5nIHRocm91Z2ggQWNvdXN0aWNzLCBwSCwgYW5kIFJpY2h0ZXIgYWNyb3NzIGFsbCAzIHNraWxsIHR5cGVzLiAqL1xuY29uc3QgU0hJRlRfQkFOSzogQ2hhbGxlbmdlW10gPSBbXG4gIC8vIDEuIEFjb3VzdGljcyBcdTIwMTQgRXhwIDwtPiBMb2cgQ29udmVyc2lvbiAod2FybS11cClcbiAge1xuICAgIGlkOiAnYWNfY29udl82MCcsXG4gICAgZG9tYWluOiAnYWNvdXN0aWNzJyxcbiAgICBraW5kOiAnY29udmVyc2lvbicsXG4gICAgYmFkZ2U6ICdFWFAgXHUyMTk0IExPRycsXG4gICAgcHJvbXB0OiAnQ29udmVyc2F0aW9uIHNvdW5kIGludGVuc2l0eSBpcyAxMF42IFx1MDBENyBJXHUyMDgwICgxLDAwMCwwMDBcdTAwRDcpLiBTZXQgdGhlIEFjb3VzdGljcyBkZWNpYmVsIGxldmVsLicsXG4gICAgZm9ybXVsYTogJ0wgPSAxMCBcdTAwQjcgbG9nXHUyMDgxXHUyMDgwKDEwXjYpJyxcbiAgICBpc1JhdGlvTW9kZTogZmFsc2UsXG4gICAgbWluU3RlcDogMCxcbiAgICBtYXhTdGVwOiAxNCxcbiAgICB0YXJnZXRTdGVwOiA2LFxuICAgIHN0YXJ0U3RlcDogMCxcbiAgICBleHBsYW5hdGlvbjogJ2xvZ1x1MjA4MVx1MjA4MCgxMF42KSA9IDYgXHUyMTkyIDEwIFx1MDBENyA2ID0gNjAgZEInLFxuICB9LFxuICAvLyAyLiBDaGVtaXN0cnkgXHUyMDE0IEV4cCA8LT4gTG9nIENvbnZlcnNpb25cbiAge1xuICAgIGlkOiAncGhfY29udl92aW5lZ2FyJyxcbiAgICBkb21haW46ICdwaCcsXG4gICAga2luZDogJ2NvbnZlcnNpb24nLFxuICAgIGJhZGdlOiAnRVhQIFx1MjE5NCBMT0cnLFxuICAgIHByb21wdDogJ1ZpbmVnYXIgc2FtcGxlIG1lYXN1cmVzIFtIK10gPSAxMF4tMyBNLiBEaWFsIHRoZSBtYXRjaGluZyBwSCB2YWx1ZS4nLFxuICAgIGZvcm11bGE6ICdwSCA9IC1sb2dcdTIwODFcdTIwODAoMTBeLTMpJyxcbiAgICBpc1JhdGlvTW9kZTogZmFsc2UsXG4gICAgbWluU3RlcDogMCxcbiAgICBtYXhTdGVwOiAxNCxcbiAgICB0YXJnZXRTdGVwOiAzLFxuICAgIHN0YXJ0U3RlcDogMCxcbiAgICBleHBsYW5hdGlvbjogJy1sb2dcdTIwODFcdTIwODAoMTBeLTMpID0gcEggMyAoVmluZWdhciknLFxuICB9LFxuICAvLyAzLiBTZWlzbW9sb2d5IFx1MjAxNCBUcnVlIEVuZXJneSAvIEFtcGxpdHVkZSBSYXRpb1xuICB7XG4gICAgaWQ6ICdyaV9yYXRpb183djUnLFxuICAgIGRvbWFpbjogJ3JpY2h0ZXInLFxuICAgIGtpbmQ6ICdyYXRpbycsXG4gICAgYmFkZ2U6ICdFTkVSR1kgUkFUSU8nLFxuICAgIHByb21wdDogJ0NvbXBhcmUgYSBNYWduaXR1ZGUgNyBxdWFrZSB0byBNYWduaXR1ZGUgNS4gSG93IG1hbnkgdGltZXMgZ3JlYXRlciBpcyBpdHMgd2F2ZSBhbXBsaXR1ZGU/JyxcbiAgICBmb3JtdWxhOiAnQVx1MjA4NyAvIEFcdTIwODUgPSAxMF4oNyAtIDUpJyxcbiAgICBpc1JhdGlvTW9kZTogdHJ1ZSxcbiAgICBtaW5TdGVwOiAwLFxuICAgIG1heFN0ZXA6IDExLFxuICAgIHRhcmdldFN0ZXA6IDIsXG4gICAgc3RhcnRTdGVwOiAwLFxuICAgIGV4cGxhbmF0aW9uOiAnTTcgXHUyMjEyIE01ID0gKzIgZGVjYWRlcyBcdTIxOTIgMTBeMiA9IDEwMFx1MDBENyBhbXBsaXR1ZGUnLFxuICB9LFxuICAvLyA0LiBBY291c3RpY3MgXHUyMDE0IFByb2R1Y3QgUnVsZVxuICB7XG4gICAgaWQ6ICdhY19ydWxlX3Byb2QnLFxuICAgIGRvbWFpbjogJ2Fjb3VzdGljcycsXG4gICAga2luZDogJ2xvZ19ydWxlJyxcbiAgICBiYWRnZTogJ1BST0RVQ1QgUlVMRScsXG4gICAgcHJvbXB0OiAnQW1wbGlmeSBhIDIwIGRCIHdoaXNwZXIgKDEwXjIpIGJ5IGEgMTBeNFx1MDBENyBnYWluIGZhY3Rvci4gRGlhbCB0aGUgcmVzdWx0aW5nIGRCIGxldmVsLicsXG4gICAgZm9ybXVsYTogJ2xvZ1x1MjA4MVx1MjA4MCgxMF4yIFx1MDBCNyAxMF40KSA9IDIgKyA0JyxcbiAgICBpc1JhdGlvTW9kZTogZmFsc2UsXG4gICAgbWluU3RlcDogMCxcbiAgICBtYXhTdGVwOiAxNCxcbiAgICB0YXJnZXRTdGVwOiA2LFxuICAgIHN0YXJ0U3RlcDogMCxcbiAgICBleHBsYW5hdGlvbjogJ2xvZyhBXHUwMEI3QikgPSBsb2coQSkrbG9nKEIpID0gNiBcdTIxOTIgNjAgZEInLFxuICB9LFxuICAvLyA1LiBDaGVtaXN0cnkgXHUyMDE0IFRydWUgQWNpZGl0eSBSYXRpb1xuICB7XG4gICAgaWQ6ICdwaF9yYXRpb18xdjMnLFxuICAgIGRvbWFpbjogJ3BoJyxcbiAgICBraW5kOiAncmF0aW8nLFxuICAgIGJhZGdlOiAnRU5FUkdZIFJBVElPJyxcbiAgICBwcm9tcHQ6ICdDb21wYXJlIEJhdHRlcnkgQWNpZCAocEggMSkgdG8gVmluZWdhciAocEggMykuIEhvdyBtYW55IHRpbWVzIGhpZ2hlciBpcyBbSCtdPycsXG4gICAgZm9ybXVsYTogJzEwXigtMSkgLyAxMF4oLTMpID0gMTBeKDMgLSAxKScsXG4gICAgaXNSYXRpb01vZGU6IHRydWUsXG4gICAgbWluU3RlcDogMCxcbiAgICBtYXhTdGVwOiAxMSxcbiAgICB0YXJnZXRTdGVwOiAyLFxuICAgIHN0YXJ0U3RlcDogMCxcbiAgICBleHBsYW5hdGlvbjogJzIgcEggc3RlcHMgYXBhcnQgXHUyMTkyIDEwXjIgPSAxMDBcdTAwRDcgbW9yZSBhY2lkaWMnLFxuICB9LFxuICAvLyA2LiBTZWlzbW9sb2d5IFx1MjAxNCBFeHAgPC0+IExvZyBDb252ZXJzaW9uXG4gIHtcbiAgICBpZDogJ3JpX2NvbnZfNScsXG4gICAgZG9tYWluOiAncmljaHRlcicsXG4gICAga2luZDogJ2NvbnZlcnNpb24nLFxuICAgIGJhZGdlOiAnRVhQIFx1MjE5NCBMT0cnLFxuICAgIHByb21wdDogJ1NlaXNtaWMgd2F2ZSBhbXBsaXR1ZGUgc3Bpa2VzIHRvIDEwXjUgXHUwMEQ3IEFcdTIwODAgKDEwMCwwMDBcdTAwRDcpLiBTZXQgdGhlIFJpY2h0ZXIgTWFnbml0dWRlLicsXG4gICAgZm9ybXVsYTogJ00gPSBsb2dcdTIwODFcdTIwODAoMTBeNSknLFxuICAgIGlzUmF0aW9Nb2RlOiBmYWxzZSxcbiAgICBtaW5TdGVwOiAwLFxuICAgIG1heFN0ZXA6IDEwLFxuICAgIHRhcmdldFN0ZXA6IDUsXG4gICAgc3RhcnRTdGVwOiAwLFxuICAgIGV4cGxhbmF0aW9uOiAnbG9nXHUyMDgxXHUyMDgwKDEwXjUpID0gTSA1LjAgKE1vZGVyYXRlIFF1YWtlKScsXG4gIH0sXG4gIC8vIDcuIEFjb3VzdGljcyBcdTIwMTQgUXVvdGllbnQgUnVsZVxuICB7XG4gICAgaWQ6ICdhY19ydWxlX3F1b3QnLFxuICAgIGRvbWFpbjogJ2Fjb3VzdGljcycsXG4gICAga2luZDogJ2xvZ19ydWxlJyxcbiAgICBiYWRnZTogJ1FVT1RJRU5UIFJVTEUnLFxuICAgIHByb21wdDogJ1NvdW5kcHJvb2YgYSBKZXQgRW5naW5lICgxMzAgZEIsIDEwXjEzKSBieSBkaXZpZGluZyBpbnRlbnNpdHkgYnkgMTBeNy4gU2V0IHRoZSBuZXcgZEIuJyxcbiAgICBmb3JtdWxhOiAnbG9nXHUyMDgxXHUyMDgwKDEwXjEzIC8gMTBeNykgPSAxMyAtIDcnLFxuICAgIGlzUmF0aW9Nb2RlOiBmYWxzZSxcbiAgICBtaW5TdGVwOiAwLFxuICAgIG1heFN0ZXA6IDE0LFxuICAgIHRhcmdldFN0ZXA6IDYsXG4gICAgc3RhcnRTdGVwOiAwLFxuICAgIGV4cGxhbmF0aW9uOiAnbG9nKEEvQikgPSAxMyBcdTIyMTIgNyA9IDYgXHUyMTkyIDYwIGRCJyxcbiAgfSxcbiAgLy8gOC4gU2Vpc21vbG9neSBcdTIwMTQgUG93ZXIgUnVsZVxuICB7XG4gICAgaWQ6ICdyaV9ydWxlX3BvdycsXG4gICAgZG9tYWluOiAncmljaHRlcicsXG4gICAga2luZDogJ2xvZ19ydWxlJyxcbiAgICBiYWRnZTogJ1BPV0VSIFJVTEUnLFxuICAgIHByb21wdDogJ1Jlc29uYW5jZSByYWlzZXMgYmFzZWxpbmUgYW1wbGl0dWRlICgxMF4yKSB0byB0aGUgM3JkIHBvd2VyLiBEaWFsIHRoZSBSaWNodGVyIE1hZ25pdHVkZS4nLFxuICAgIGZvcm11bGE6ICdsb2dcdTIwODFcdTIwODAoKDEwXjIpXjMpID0gMyBcdTAwQjcgbG9nXHUyMDgxXHUyMDgwKDEwXjIpJyxcbiAgICBpc1JhdGlvTW9kZTogZmFsc2UsXG4gICAgbWluU3RlcDogMCxcbiAgICBtYXhTdGVwOiAxMCxcbiAgICB0YXJnZXRTdGVwOiA2LFxuICAgIHN0YXJ0U3RlcDogMCxcbiAgICBleHBsYW5hdGlvbjogJ2xvZyhBXm4pID0gblx1MDBCN2xvZyhBKSA9IDMgXHUwMEQ3IDIgPSBNIDYuMCcsXG4gIH0sXG4gIC8vIDkuIEFjb3VzdGljcyBcdTIwMTQgVHJ1ZSBJbnRlbnNpdHkgUmF0aW8gKEpldCB2cyBUYWxrKVxuICB7XG4gICAgaWQ6ICdhY19yYXRpb19qZXRfdGFsaycsXG4gICAgZG9tYWluOiAnYWNvdXN0aWNzJyxcbiAgICBraW5kOiAncmF0aW8nLFxuICAgIGJhZGdlOiAnRU5FUkdZIFJBVElPJyxcbiAgICBwcm9tcHQ6ICdDb21wYXJlIGEgSmV0IEVuZ2luZSAoMTMwIGRCKSB0byBDb252ZXJzYXRpb24gKDYwIGRCKS4gUHJlZGljdCB0aGUgdHJ1ZSBpbnRlbnNpdHkgcmF0aW8uJyxcbiAgICBmb3JtdWxhOiAnSV9qZXQgLyBJX3RhbGsgPSAxMF4oKDEzMCAtIDYwKSAvIDEwKScsXG4gICAgaXNSYXRpb01vZGU6IHRydWUsXG4gICAgbWluU3RlcDogMCxcbiAgICBtYXhTdGVwOiAxMSxcbiAgICB0YXJnZXRTdGVwOiA3LFxuICAgIHN0YXJ0U3RlcDogMCxcbiAgICBleHBsYW5hdGlvbjogJzcwIGRCID0gKzcgZGVjYWRlcyBcdTIxOTIgMTBeNyA9IDEwLDAwMCwwMDBcdTAwRDcnLFxuICB9LFxuICAvLyAxMC4gQ2hlbWlzdHJ5IFx1MjAxNCBRdW90aWVudCBSdWxlIChEaWx1dGlvbilcbiAge1xuICAgIGlkOiAncGhfcnVsZV9kaWx1dGUnLFxuICAgIGRvbWFpbjogJ3BoJyxcbiAgICBraW5kOiAnbG9nX3J1bGUnLFxuICAgIGJhZGdlOiAnUVVPVElFTlQgUlVMRScsXG4gICAgcHJvbXB0OiAnRGlsdXRlIGFuIGFjaWQgd2l0aCBbSCtdID0gMTBeLTIgTSBieSAxMF40XHUwMEQ3LiBEaWFsIHRoZSBuZXcgcEggcmVhZGluZy4nLFxuICAgIGZvcm11bGE6ICctbG9nXHUyMDgxXHUyMDgwKDEwXi0yIC8gMTBeNCkgPSAtbG9nXHUyMDgxXHUyMDgwKDEwXi02KScsXG4gICAgaXNSYXRpb01vZGU6IGZhbHNlLFxuICAgIG1pblN0ZXA6IDAsXG4gICAgbWF4U3RlcDogMTQsXG4gICAgdGFyZ2V0U3RlcDogNixcbiAgICBzdGFydFN0ZXA6IDAsXG4gICAgZXhwbGFuYXRpb246ICcxMF4tMiAvIDEwXjQgPSAxMF4tNiBcdTIxOTIgcEggNicsXG4gIH0sXG4gIC8vIDExLiBDaGVtaXN0cnkgXHUyMDE0IFRydWUgQWNpZGl0eSBSYXRpbyAoVmluZWdhciB2cyBXYXRlcilcbiAge1xuICAgIGlkOiAncGhfcmF0aW9fM3Y3JyxcbiAgICBkb21haW46ICdwaCcsXG4gICAga2luZDogJ3JhdGlvJyxcbiAgICBiYWRnZTogJ0VORVJHWSBSQVRJTycsXG4gICAgcHJvbXB0OiAnSG93IG1hbnkgdGltZXMgbW9yZSBhY2lkaWMgaXMgVmluZWdhciAocEggMykgdGhhbiBQdXJlIFdhdGVyIChwSCA3KT8nLFxuICAgIGZvcm11bGE6ICcxMF4oLTMpIC8gMTBeKC03KSA9IDEwXig3IC0gMyknLFxuICAgIGlzUmF0aW9Nb2RlOiB0cnVlLFxuICAgIG1pblN0ZXA6IDAsXG4gICAgbWF4U3RlcDogMTEsXG4gICAgdGFyZ2V0U3RlcDogNCxcbiAgICBzdGFydFN0ZXA6IDAsXG4gICAgZXhwbGFuYXRpb246ICc0IHBIIHN0ZXBzIGFwYXJ0IFx1MjE5MiAxMF40ID0gMTAsMDAwXHUwMEQ3IG1vcmUgYWNpZGljJyxcbiAgfSxcbiAgLy8gMTIuIEFjb3VzdGljcyBcdTIwMTQgV2hpc3BlciB2cyBKZXQgRW5naW5lIEZpbmFsZSFcbiAge1xuICAgIGlkOiAnYWNfcmF0aW9famV0X3doaXNwZXInLFxuICAgIGRvbWFpbjogJ2Fjb3VzdGljcycsXG4gICAga2luZDogJ3JhdGlvJyxcbiAgICBiYWRnZTogJ0VORVJHWSBSQVRJTycsXG4gICAgcHJvbXB0OiAnRmluYWwgY2FsaWJyYXRpb246IEpldCBFbmdpbmUgKDEzMCBkQikgdnMuIFdoaXNwZXIgKDIwIGRCKS4gUHJlZGljdCB0aGUgaW50ZW5zaXR5IHJhdGlvLicsXG4gICAgZm9ybXVsYTogJ0lfamV0IC8gSV93aGlzcGVyID0gMTBeKCgxMzAgLSAyMCkgLyAxMCknLFxuICAgIGlzUmF0aW9Nb2RlOiB0cnVlLFxuICAgIG1pblN0ZXA6IDAsXG4gICAgbWF4U3RlcDogMTEsXG4gICAgdGFyZ2V0U3RlcDogMTEsXG4gICAgc3RhcnRTdGVwOiAwLFxuICAgIGV4cGxhbmF0aW9uOiAnMTEwIGRCID0gKzExIGRlY2FkZXMgXHUyMTkyIDEwXjExICgxMDAgQmlsbGlvblx1MDBENyknLFxuICB9LFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIGdldFNoaWZ0Q2hhbGxlbmdlcygpOiBDaGFsbGVuZ2VbXSB7XG4gIHJldHVybiBTSElGVF9CQU5LLm1hcCgoYykgPT4gKHsgLi4uYyB9KSk7XG59XG5cbi8qKiBQcm9jZWR1cmFsIGdlbmVyYXRvciBmb3IgRW5kbGVzcyBNb2RlIChhbHdheXMgZXhhY3QgaW50ZWdlciBkZWNhZGUgc3RlcHMpLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGdlbmVyYXRlRW5kbGVzc0NoYWxsZW5nZShpbmRleDogbnVtYmVyKTogQ2hhbGxlbmdlIHtcbiAgY29uc3QgZG9tYWluczogU2Vuc29yRG9tYWluW10gPSBbJ2Fjb3VzdGljcycsICdwaCcsICdyaWNodGVyJ107XG4gIGNvbnN0IGRvbWFpbiA9IGRvbWFpbnNbaW5kZXggJSBkb21haW5zLmxlbmd0aF07XG4gIGNvbnN0IGtpbmRJZHggPSAoaW5kZXggKyBNYXRoLmZsb29yKGluZGV4IC8gMykpICUgMztcblxuICBpZiAoZG9tYWluID09PSAnYWNvdXN0aWNzJykge1xuICAgIGlmIChraW5kSWR4ID09PSAwKSB7XG4gICAgICBjb25zdCB0YXJnZXQgPSAyICsgKChpbmRleCAqIDUpICUgMTIpOyAvLyAyLi4xM1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgaWQ6IGBlbmRfYWNfY29udl8ke2luZGV4fWAsXG4gICAgICAgIGRvbWFpbjogJ2Fjb3VzdGljcycsXG4gICAgICAgIGtpbmQ6ICdjb252ZXJzaW9uJyxcbiAgICAgICAgYmFkZ2U6ICdFWFAgXHUyMTk0IExPRycsXG4gICAgICAgIHByb21wdDogYEFjb3VzdGljIGludGVuc2l0eSByZWFkcyAxMF4ke3RhcmdldH0gXHUwMEQ3IElcdTIwODAuIERpYWwgdGhlIG1hdGNoaW5nIGRlY2liZWwgbGV2ZWwuYCxcbiAgICAgICAgZm9ybXVsYTogYEwgPSAxMCBcdTAwQjcgbG9nXHUyMDgxXHUyMDgwKDEwXiR7dGFyZ2V0fSlgLFxuICAgICAgICBpc1JhdGlvTW9kZTogZmFsc2UsXG4gICAgICAgIG1pblN0ZXA6IDAsXG4gICAgICAgIG1heFN0ZXA6IDE0LFxuICAgICAgICB0YXJnZXRTdGVwOiB0YXJnZXQsXG4gICAgICAgIHN0YXJ0U3RlcDogMCxcbiAgICAgICAgZXhwbGFuYXRpb246IGBsb2dcdTIwODFcdTIwODAoMTBeJHt0YXJnZXR9KSA9ICR7dGFyZ2V0fSBcdTIxOTIgJHt0YXJnZXQgKiAxMH0gZEJgLFxuICAgICAgfTtcbiAgICB9XG4gICAgaWYgKGtpbmRJZHggPT09IDEpIHtcbiAgICAgIGNvbnN0IHN1YiA9IGluZGV4ICUgMztcbiAgICAgIGlmIChzdWIgPT09IDApIHtcbiAgICAgICAgY29uc3QgYSA9IDIgKyAoaW5kZXggJSA1KTtcbiAgICAgICAgY29uc3QgYiA9IDIgKyAoKGluZGV4ICogMykgJSA2KTtcbiAgICAgICAgY29uc3QgdGFyZ2V0ID0gYSArIGI7XG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgaWQ6IGBlbmRfYWNfcHJvZF8ke2luZGV4fWAsXG4gICAgICAgICAgZG9tYWluOiAnYWNvdXN0aWNzJyxcbiAgICAgICAgICBraW5kOiAnbG9nX3J1bGUnLFxuICAgICAgICAgIGJhZGdlOiAnUFJPRFVDVCBSVUxFJyxcbiAgICAgICAgICBwcm9tcHQ6IGBCb29zdCBhICR7YSAqIDEwfSBkQiBzaWduYWwgKDEwXiR7YX0pIGJ5IDEwXiR7Yn1cdTAwRDcgZ2Fpbi4gU2V0IHRoZSBuZXcgZEIgbGV2ZWwuYCxcbiAgICAgICAgICBmb3JtdWxhOiBgbG9nXHUyMDgxXHUyMDgwKDEwXiR7YX0gXHUwMEI3IDEwXiR7Yn0pID0gJHthfSArICR7Yn1gLFxuICAgICAgICAgIGlzUmF0aW9Nb2RlOiBmYWxzZSxcbiAgICAgICAgICBtaW5TdGVwOiAwLFxuICAgICAgICAgIG1heFN0ZXA6IDE0LFxuICAgICAgICAgIHRhcmdldFN0ZXA6IHRhcmdldCxcbiAgICAgICAgICBzdGFydFN0ZXA6IDAsXG4gICAgICAgICAgZXhwbGFuYXRpb246IGAke2F9ICsgJHtifSA9ICR7dGFyZ2V0fSBcdTIxOTIgJHt0YXJnZXQgKiAxMH0gZEJgLFxuICAgICAgICB9O1xuICAgICAgfVxuICAgICAgaWYgKHN1YiA9PT0gMSkge1xuICAgICAgICBjb25zdCBhID0gOSArIChpbmRleCAlIDUpO1xuICAgICAgICBjb25zdCBiID0gMiArICgoaW5kZXggKiAyKSAlIDYpO1xuICAgICAgICBjb25zdCB0YXJnZXQgPSBhIC0gYjtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICBpZDogYGVuZF9hY19xdW90XyR7aW5kZXh9YCxcbiAgICAgICAgICBkb21haW46ICdhY291c3RpY3MnLFxuICAgICAgICAgIGtpbmQ6ICdsb2dfcnVsZScsXG4gICAgICAgICAgYmFkZ2U6ICdRVU9USUVOVCBSVUxFJyxcbiAgICAgICAgICBwcm9tcHQ6IGBBdHRlbnVhdGUgYSAke2EgKiAxMH0gZEIgc291cmNlICgxMF4ke2F9KSBieSAxMF4ke2J9XHUwMEQ3LiBEaWFsIHRoZSBuZXcgZEIgbGV2ZWwuYCxcbiAgICAgICAgICBmb3JtdWxhOiBgbG9nXHUyMDgxXHUyMDgwKDEwXiR7YX0gLyAxMF4ke2J9KSA9ICR7YX0gLSAke2J9YCxcbiAgICAgICAgICBpc1JhdGlvTW9kZTogZmFsc2UsXG4gICAgICAgICAgbWluU3RlcDogMCxcbiAgICAgICAgICBtYXhTdGVwOiAxNCxcbiAgICAgICAgICB0YXJnZXRTdGVwOiB0YXJnZXQsXG4gICAgICAgICAgc3RhcnRTdGVwOiAwLFxuICAgICAgICAgIGV4cGxhbmF0aW9uOiBgJHthfSBcdTIyMTIgJHtifSA9ICR7dGFyZ2V0fSBcdTIxOTIgJHt0YXJnZXQgKiAxMH0gZEJgLFxuICAgICAgICB9O1xuICAgICAgfVxuICAgICAgY29uc3QgYmFzZSA9IDIgKyAoaW5kZXggJSAzKTsgLy8gMi4uNFxuICAgICAgY29uc3QgcG93ID0gYmFzZSA9PT0gNCA/IDMgOiAzICsgKGluZGV4ICUgMik7XG4gICAgICBjb25zdCB0YXJnZXQgPSBiYXNlICogcG93O1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgaWQ6IGBlbmRfYWNfcG93XyR7aW5kZXh9YCxcbiAgICAgICAgZG9tYWluOiAnYWNvdXN0aWNzJyxcbiAgICAgICAga2luZDogJ2xvZ19ydWxlJyxcbiAgICAgICAgYmFkZ2U6ICdQT1dFUiBSVUxFJyxcbiAgICAgICAgcHJvbXB0OiBgQXBwbHkgcG93ZXIgbGF3IHNjYWxpbmc6ICgxMF4ke2Jhc2V9KV4ke3Bvd30uIFNldCB0aGUgcmVzdWx0aW5nIGRCIGxldmVsLmAsXG4gICAgICAgIGZvcm11bGE6IGBsb2dcdTIwODFcdTIwODAoKDEwXiR7YmFzZX0pXiR7cG93fSkgPSAke3Bvd30gXHUwMEI3ICR7YmFzZX1gLFxuICAgICAgICBpc1JhdGlvTW9kZTogZmFsc2UsXG4gICAgICAgIG1pblN0ZXA6IDAsXG4gICAgICAgIG1heFN0ZXA6IDE0LFxuICAgICAgICB0YXJnZXRTdGVwOiB0YXJnZXQsXG4gICAgICAgIHN0YXJ0U3RlcDogMCxcbiAgICAgICAgZXhwbGFuYXRpb246IGAke3Bvd30gXHUwMEQ3ICR7YmFzZX0gPSAke3RhcmdldH0gXHUyMTkyICR7dGFyZ2V0ICogMTB9IGRCYCxcbiAgICAgIH07XG4gICAgfVxuICAgIGNvbnN0IGxvdyA9IDIgKyAoaW5kZXggJSA0KTsgLy8gMjAuLjUwIGRCXG4gICAgY29uc3QgZGlmZiA9IDIgKyAoKGluZGV4ICogMykgJSA4KTsgLy8gMi4uOSBkZWNhZGVzXG4gICAgY29uc3QgaGlnaCA9IGxvdyArIGRpZmY7XG4gICAgcmV0dXJuIHtcbiAgICAgIGlkOiBgZW5kX2FjX3JhdF8ke2luZGV4fWAsXG4gICAgICBkb21haW46ICdhY291c3RpY3MnLFxuICAgICAga2luZDogJ3JhdGlvJyxcbiAgICAgIGJhZGdlOiAnRU5FUkdZIFJBVElPJyxcbiAgICAgIHByb21wdDogYENvbXBhcmUgJHtoaWdoICogMTB9IGRCIHRvICR7bG93ICogMTB9IGRCLiBIb3cgbWFueSB0aW1lcyBncmVhdGVyIGlzIHRoZSBzb3VuZCBpbnRlbnNpdHk/YCxcbiAgICAgIGZvcm11bGE6IGBJXHUyMDgyIC8gSVx1MjA4MSA9IDEwXigoJHtoaWdoICogMTB9IC0gJHtsb3cgKiAxMH0pIC8gMTApYCxcbiAgICAgIGlzUmF0aW9Nb2RlOiB0cnVlLFxuICAgICAgbWluU3RlcDogMCxcbiAgICAgIG1heFN0ZXA6IDExLFxuICAgICAgdGFyZ2V0U3RlcDogZGlmZixcbiAgICAgIHN0YXJ0U3RlcDogMCxcbiAgICAgIGV4cGxhbmF0aW9uOiBgJHtkaWZmICogMTB9IGRCID0gKyR7ZGlmZn0gZGVjYWRlcyBcdTIxOTIgMTBeJHtkaWZmfSAoJHtmb3JtYXRSZWFkYWJsZU11bHRpcGxpZXIoZGlmZil9KWAsXG4gICAgfTtcbiAgfVxuXG4gIGlmIChkb21haW4gPT09ICdwaCcpIHtcbiAgICBpZiAoa2luZElkeCA9PT0gMCkge1xuICAgICAgY29uc3QgdGFyZ2V0ID0gMSArICgoaW5kZXggKiA1KSAlIDEzKTtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIGlkOiBgZW5kX3BoX2NvbnZfJHtpbmRleH1gLFxuICAgICAgICBkb21haW46ICdwaCcsXG4gICAgICAgIGtpbmQ6ICdjb252ZXJzaW9uJyxcbiAgICAgICAgYmFkZ2U6ICdFWFAgXHUyMTk0IExPRycsXG4gICAgICAgIHByb21wdDogYFNvbHV0aW9uIHJlYWRzIFtIK10gPSAxMF4tJHt0YXJnZXR9IE0uIERpYWwgdGhlIG1hdGNoaW5nIHBIIHZhbHVlLmAsXG4gICAgICAgIGZvcm11bGE6IGBwSCA9IC1sb2dcdTIwODFcdTIwODAoMTBeLSR7dGFyZ2V0fSlgLFxuICAgICAgICBpc1JhdGlvTW9kZTogZmFsc2UsXG4gICAgICAgIG1pblN0ZXA6IDAsXG4gICAgICAgIG1heFN0ZXA6IDE0LFxuICAgICAgICB0YXJnZXRTdGVwOiB0YXJnZXQsXG4gICAgICAgIHN0YXJ0U3RlcDogMCxcbiAgICAgICAgZXhwbGFuYXRpb246IGAtbG9nXHUyMDgxXHUyMDgwKDEwXi0ke3RhcmdldH0pID0gcEggJHt0YXJnZXR9YCxcbiAgICAgIH07XG4gICAgfVxuICAgIGlmIChraW5kSWR4ID09PSAxKSB7XG4gICAgICBjb25zdCBzdGFydFBoID0gMiArIChpbmRleCAlIDQpO1xuICAgICAgY29uc3QgZGlsID0gMiArICgoaW5kZXggKiAzKSAlIDYpO1xuICAgICAgY29uc3QgdGFyZ2V0ID0gc3RhcnRQaCArIGRpbDtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIGlkOiBgZW5kX3BoX3F1b3RfJHtpbmRleH1gLFxuICAgICAgICBkb21haW46ICdwaCcsXG4gICAgICAgIGtpbmQ6ICdsb2dfcnVsZScsXG4gICAgICAgIGJhZGdlOiAnUVVPVElFTlQgUlVMRScsXG4gICAgICAgIHByb21wdDogYERpbHV0ZSBbSCtdID0gMTBeLSR7c3RhcnRQaH0gTSBieSBhIGZhY3RvciBvZiAxMF4ke2RpbH0uIERpYWwgdGhlIG5ldyBwSC5gLFxuICAgICAgICBmb3JtdWxhOiBgLWxvZ1x1MjA4MVx1MjA4MCgxMF4tJHtzdGFydFBofSAvIDEwXiR7ZGlsfSkgPSAke3N0YXJ0UGh9ICsgJHtkaWx9YCxcbiAgICAgICAgaXNSYXRpb01vZGU6IGZhbHNlLFxuICAgICAgICBtaW5TdGVwOiAwLFxuICAgICAgICBtYXhTdGVwOiAxNCxcbiAgICAgICAgdGFyZ2V0U3RlcDogdGFyZ2V0LFxuICAgICAgICBzdGFydFN0ZXA6IDAsXG4gICAgICAgIGV4cGxhbmF0aW9uOiBgMTBeLSR7c3RhcnRQaH0gLyAxMF4ke2RpbH0gPSAxMF4tJHt0YXJnZXR9IFx1MjE5MiBwSCAke3RhcmdldH1gLFxuICAgICAgfTtcbiAgICB9XG4gICAgY29uc3QgbG93UGggPSAxICsgKGluZGV4ICUgNCk7XG4gICAgY29uc3QgZGlmZiA9IDIgKyAoKGluZGV4ICogMykgJSA3KTtcbiAgICBjb25zdCBoaWdoUGggPSBsb3dQaCArIGRpZmY7XG4gICAgcmV0dXJuIHtcbiAgICAgIGlkOiBgZW5kX3BoX3JhdF8ke2luZGV4fWAsXG4gICAgICBkb21haW46ICdwaCcsXG4gICAgICBraW5kOiAncmF0aW8nLFxuICAgICAgYmFkZ2U6ICdFTkVSR1kgUkFUSU8nLFxuICAgICAgcHJvbXB0OiBgSG93IG1hbnkgdGltZXMgaGlnaGVyIGlzIFtIK10gaW4gYSBwSCAke2xvd1BofSBzb2x1dGlvbiB0aGFuIGluIHBIICR7aGlnaFBofT9gLFxuICAgICAgZm9ybXVsYTogYDEwXigtJHtsb3dQaH0pIC8gMTBeKC0ke2hpZ2hQaH0pID0gMTBeKCR7aGlnaFBofSAtICR7bG93UGh9KWAsXG4gICAgICBpc1JhdGlvTW9kZTogdHJ1ZSxcbiAgICAgIG1pblN0ZXA6IDAsXG4gICAgICBtYXhTdGVwOiAxMSxcbiAgICAgIHRhcmdldFN0ZXA6IGRpZmYsXG4gICAgICBzdGFydFN0ZXA6IDAsXG4gICAgICBleHBsYW5hdGlvbjogYCR7ZGlmZn0gcEggc3RlcHMgXHUyMTkyIDEwXiR7ZGlmZn0gKCR7Zm9ybWF0UmVhZGFibGVNdWx0aXBsaWVyKGRpZmYpfSlgLFxuICAgIH07XG4gIH1cblxuICAvLyBSaWNodGVyXG4gIGlmIChraW5kSWR4ID09PSAwKSB7XG4gICAgY29uc3QgdGFyZ2V0ID0gMiArICgoaW5kZXggKiAzKSAlIDgpOyAvLyAyLi45XG4gICAgcmV0dXJuIHtcbiAgICAgIGlkOiBgZW5kX3JpX2NvbnZfJHtpbmRleH1gLFxuICAgICAgZG9tYWluOiAncmljaHRlcicsXG4gICAgICBraW5kOiAnY29udmVyc2lvbicsXG4gICAgICBiYWRnZTogJ0VYUCBcdTIxOTQgTE9HJyxcbiAgICAgIHByb21wdDogYFNlaXNtb2dyYXBoIGFtcGxpdHVkZSByZWFjaGVzIDEwXiR7dGFyZ2V0fSBcdTAwRDcgQVx1MjA4MC4gU2V0IHRoZSBSaWNodGVyIE1hZ25pdHVkZS5gLFxuICAgICAgZm9ybXVsYTogYE0gPSBsb2dcdTIwODFcdTIwODAoMTBeJHt0YXJnZXR9KWAsXG4gICAgICBpc1JhdGlvTW9kZTogZmFsc2UsXG4gICAgICBtaW5TdGVwOiAwLFxuICAgICAgbWF4U3RlcDogMTAsXG4gICAgICB0YXJnZXRTdGVwOiB0YXJnZXQsXG4gICAgICBzdGFydFN0ZXA6IDAsXG4gICAgICBleHBsYW5hdGlvbjogYGxvZ1x1MjA4MVx1MjA4MCgxMF4ke3RhcmdldH0pID0gTSAke3RhcmdldH0uMGAsXG4gICAgfTtcbiAgfVxuICBpZiAoa2luZElkeCA9PT0gMSkge1xuICAgIGNvbnN0IHVzZVBvd2VyID0gaW5kZXggJSAyID09PSAwO1xuICAgIGlmICh1c2VQb3dlcikge1xuICAgICAgY29uc3QgYmFzZSA9IDIgKyAoaW5kZXggJSAyKTsgLy8gMiBvciAzXG4gICAgICBjb25zdCBwb3cgPSBiYXNlID09PSAyID8gMyArIChpbmRleCAlIDIpIDogMztcbiAgICAgIGNvbnN0IHRhcmdldCA9IGJhc2UgKiBwb3c7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBpZDogYGVuZF9yaV9wb3dfJHtpbmRleH1gLFxuICAgICAgICBkb21haW46ICdyaWNodGVyJyxcbiAgICAgICAga2luZDogJ2xvZ19ydWxlJyxcbiAgICAgICAgYmFkZ2U6ICdQT1dFUiBSVUxFJyxcbiAgICAgICAgcHJvbXB0OiBgQW1wbGlmeSBiYXNlbGluZSB3YXZlICgxMF4ke2Jhc2V9KSB0byBwb3dlciAke3Bvd30uIFNldCB0aGUgUmljaHRlciBNYWduaXR1ZGUuYCxcbiAgICAgICAgZm9ybXVsYTogYGxvZ1x1MjA4MVx1MjA4MCgoMTBeJHtiYXNlfSleJHtwb3d9KSA9ICR7cG93fSBcdTAwQjcgJHtiYXNlfWAsXG4gICAgICAgIGlzUmF0aW9Nb2RlOiBmYWxzZSxcbiAgICAgICAgbWluU3RlcDogMCxcbiAgICAgICAgbWF4U3RlcDogMTAsXG4gICAgICAgIHRhcmdldFN0ZXA6IHRhcmdldCxcbiAgICAgICAgc3RhcnRTdGVwOiAwLFxuICAgICAgICBleHBsYW5hdGlvbjogYCR7cG93fSBcdTAwRDcgJHtiYXNlfSA9IE0gJHt0YXJnZXR9LjBgLFxuICAgICAgfTtcbiAgICB9XG4gICAgY29uc3QgYSA9IDMgKyAoaW5kZXggJSA0KTtcbiAgICBjb25zdCBiID0gMiArIChpbmRleCAlIDMpO1xuICAgIGNvbnN0IHRhcmdldCA9IGEgKyBiO1xuICAgIHJldHVybiB7XG4gICAgICBpZDogYGVuZF9yaV9wcm9kXyR7aW5kZXh9YCxcbiAgICAgIGRvbWFpbjogJ3JpY2h0ZXInLFxuICAgICAga2luZDogJ2xvZ19ydWxlJyxcbiAgICAgIGJhZGdlOiAnUFJPRFVDVCBSVUxFJyxcbiAgICAgIHByb21wdDogYENvbWJpbmUgYW1wbGl0dWRlIDEwXiR7YX0gd2l0aCBhIDEwXiR7Yn1cdTAwRDcgZmF1bHQgc3VyZ2UuIERpYWwgdGFyZ2V0IE1hZ25pdHVkZS5gLFxuICAgICAgZm9ybXVsYTogYGxvZ1x1MjA4MVx1MjA4MCgxMF4ke2F9IFx1MDBCNyAxMF4ke2J9KSA9ICR7YX0gKyAke2J9YCxcbiAgICAgIGlzUmF0aW9Nb2RlOiBmYWxzZSxcbiAgICAgIG1pblN0ZXA6IDAsXG4gICAgICBtYXhTdGVwOiAxMCxcbiAgICAgIHRhcmdldFN0ZXA6IHRhcmdldCxcbiAgICAgIHN0YXJ0U3RlcDogMCxcbiAgICAgIGV4cGxhbmF0aW9uOiBgJHthfSArICR7Yn0gPSBNICR7dGFyZ2V0fS4wYCxcbiAgICB9O1xuICB9XG4gIGNvbnN0IGxvd00gPSAyICsgKGluZGV4ICUgNCk7IC8vIDIuLjVcbiAgY29uc3QgZGlmZiA9IDIgKyAoKGluZGV4ICogMikgJSA0KTsgLy8gMi4uNVxuICBjb25zdCBoaWdoTSA9IGxvd00gKyBkaWZmO1xuICByZXR1cm4ge1xuICAgIGlkOiBgZW5kX3JpX3JhdF8ke2luZGV4fWAsXG4gICAgZG9tYWluOiAncmljaHRlcicsXG4gICAga2luZDogJ3JhdGlvJyxcbiAgICBiYWRnZTogJ0VORVJHWSBSQVRJTycsXG4gICAgcHJvbXB0OiBgQ29tcGFyZSBhIE1hZ25pdHVkZSAke2hpZ2hNfSBxdWFrZSB0byBNYWduaXR1ZGUgJHtsb3dNfS4gUHJlZGljdCB0aGUgd2F2ZSBhbXBsaXR1ZGUgcmF0aW8uYCxcbiAgICBmb3JtdWxhOiBgQV8ke2hpZ2hNfSAvIEFfJHtsb3dNfSA9IDEwXigke2hpZ2hNfSAtICR7bG93TX0pYCxcbiAgICBpc1JhdGlvTW9kZTogdHJ1ZSxcbiAgICBtaW5TdGVwOiAwLFxuICAgIG1heFN0ZXA6IDExLFxuICAgIHRhcmdldFN0ZXA6IGRpZmYsXG4gICAgc3RhcnRTdGVwOiAwLFxuICAgIGV4cGxhbmF0aW9uOiBgTSR7aGlnaE19IFx1MjIxMiBNJHtsb3dNfSA9ICske2RpZmZ9IGRlY2FkZXMgXHUyMTkyIDEwXiR7ZGlmZn0gKCR7Zm9ybWF0UmVhZGFibGVNdWx0aXBsaWVyKGRpZmYpfSlgLFxuICB9O1xufVxuIiwgImltcG9ydCB7IFNlbnNvckRvbWFpbiB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFZpc3VhbGl6ZXJSZWN0IHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHc6IG51bWJlcjtcbiAgaDogbnVtYmVyO1xufVxuXG4vKipcbiAqIERyYXdzIHRoZSBsaXZlIHNlbnNvciB0ZWxlbWV0cnkgdmlzdWFsaXplciBpbnNpZGUgdGhlIHJlY2Vzc2VkIG9zY2lsbG9zY29wZSBiYXkuXG4gKiBSZWFjdHMgc21vb3RobHkgaW4gcmVhbCB0aW1lIHRvIHNsaWRlclZhbHVlIChsb2cgZGVjYWRlIHN0ZXApIGFuZCBwb3dlciBzdXJnZXMuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkcmF3U2Vuc29yVmlzdWFsaXplcihcbiAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gIHJlY3Q6IFZpc3VhbGl6ZXJSZWN0LFxuICBkb21haW46IFNlbnNvckRvbWFpbixcbiAgc2xpZGVyVmFsdWU6IG51bWJlcixcbiAgbWF4U3RlcDogbnVtYmVyLFxuICB0aW1lOiBudW1iZXIsXG4gIHN1cmdlSW50ZW5zaXR5OiBudW1iZXIsXG4gIGlzUmF0aW9Nb2RlOiBib29sZWFuXG4pOiB2b2lkIHtcbiAgY29uc3QgeyB4LCB5LCB3LCBoIH0gPSByZWN0O1xuICBjb25zdCBub3JtID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgc2xpZGVyVmFsdWUgLyBNYXRoLm1heCgxLCBtYXhTdGVwKSkpO1xuXG4gIGN0eC5zYXZlKCk7XG4gIC8vIENsaXAgdG8gcmVjZXNzZWQgYmF5XG4gIGN0eC5iZWdpblBhdGgoKTtcbiAgY3R4LnJvdW5kUmVjdCh4LCB5LCB3LCBoLCA4KTtcbiAgY3R4LmNsaXAoKTtcblxuICAvLyBEZWVwIGluc3RydW1lbnQgc2NyZWVuIGJhY2tncm91bmRcbiAgY3R4LmZpbGxTdHlsZSA9ICcjMDcwQjEwJztcbiAgY3R4LmZpbGxSZWN0KHgsIHksIHcsIGgpO1xuXG4gIC8vIFN1YnRsZSBvc2NpbGxvc2NvcGUgZ3JhdGljdWxlIGdyaWRcbiAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjU1LCAyNTUsIDI1NSwgMC4wNSknO1xuICBjdHgubGluZVdpZHRoID0gMTtcbiAgY29uc3QgY29scyA9IDEwO1xuICBjb25zdCByb3dzID0gNDtcbiAgY3R4LmJlZ2luUGF0aCgpO1xuICBmb3IgKGxldCBpID0gMTsgaSA8IGNvbHM7IGkrKykge1xuICAgIGNvbnN0IGd4ID0geCArICh3ICogaSkgLyBjb2xzO1xuICAgIGN0eC5tb3ZlVG8oZ3gsIHkpO1xuICAgIGN0eC5saW5lVG8oZ3gsIHkgKyBoKTtcbiAgfVxuICBmb3IgKGxldCBqID0gMTsgaiA8IHJvd3M7IGorKykge1xuICAgIGNvbnN0IGd5ID0geSArIChoICogaikgLyByb3dzO1xuICAgIGN0eC5tb3ZlVG8oeCwgZ3kpO1xuICAgIGN0eC5saW5lVG8oeCArIHcsIGd5KTtcbiAgfVxuICBjdHguc3Ryb2tlKCk7XG5cbiAgaWYgKGRvbWFpbiA9PT0gJ2Fjb3VzdGljcycpIHtcbiAgICBkcmF3QWNvdXN0aWNzV2F2ZShjdHgsIHgsIHksIHcsIGgsIG5vcm0sIHRpbWUsIHN1cmdlSW50ZW5zaXR5KTtcbiAgfSBlbHNlIGlmIChkb21haW4gPT09ICdwaCcpIHtcbiAgICBkcmF3UGhDaGFtYmVyKGN0eCwgeCwgeSwgdywgaCwgc2xpZGVyVmFsdWUsIG5vcm0sIHRpbWUsIHN1cmdlSW50ZW5zaXR5LCBpc1JhdGlvTW9kZSk7XG4gIH0gZWxzZSB7XG4gICAgZHJhd1NlaXNtb2dyYXBoKGN0eCwgeCwgeSwgdywgaCwgbm9ybSwgdGltZSwgc3VyZ2VJbnRlbnNpdHkpO1xuICB9XG5cbiAgLy8gU3VyZ2Ugc3RhdGljIHNjYW5saW5lIGludGVyZmVyZW5jZVxuICBpZiAoc3VyZ2VJbnRlbnNpdHkgPiAwLjA1KSB7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGByZ2JhKDI1NSwgNjQsIDEyOSwgJHswLjE0ICogc3VyZ2VJbnRlbnNpdHl9KWA7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA2OyBpKyspIHtcbiAgICAgIGNvbnN0IHN5ID0geSArICgoTWF0aC5zaW4odGltZSAqIDM3ICsgaSAqIDE5LjMpICogMC41ICsgMC41KSAqIGgpO1xuICAgICAgY3R4LmZpbGxSZWN0KHgsIHN5LCB3LCAyKTtcbiAgICB9XG4gIH1cblxuICAvLyBJbm5lciBnbGFzcyB2aWduZXR0ZSAmIHJlZmxlY3Rpb25cbiAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCh4LCB5LCB4LCB5ICsgaCk7XG4gIGdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI1NSwyNTUsMjU1LDAuMDYpJyk7XG4gIGdyYWQuYWRkQ29sb3JTdG9wKDAuMiwgJ3JnYmEoMjU1LDI1NSwyNTUsMCknKTtcbiAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMCwwLDAsMC4zNSknKTtcbiAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gIGN0eC5maWxsUmVjdCh4LCB5LCB3LCBoKTtcblxuICBjdHgucmVzdG9yZSgpO1xuXG4gIC8vIE91dGVyIGJheSBiZXplbFxuICBjdHguc2F2ZSgpO1xuICBjdHguc3Ryb2tlU3R5bGUgPSBzdXJnZUludGVuc2l0eSA+IDAuMiA/ICdyZ2JhKDI1NSwgODIsIDgyLCAwLjcpJyA6ICdyZ2JhKDI1NSwgMjU1LCAyNTUsIDAuMTQpJztcbiAgY3R4LmxpbmVXaWR0aCA9IDEuMjU7XG4gIGN0eC5iZWdpblBhdGgoKTtcbiAgY3R4LnJvdW5kUmVjdCh4LCB5LCB3LCBoLCA4KTtcbiAgY3R4LnN0cm9rZSgpO1xuICBjdHgucmVzdG9yZSgpO1xufVxuXG5mdW5jdGlvbiBkcmF3QWNvdXN0aWNzV2F2ZShcbiAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gIHg6IG51bWJlcixcbiAgeTogbnVtYmVyLFxuICB3OiBudW1iZXIsXG4gIGg6IG51bWJlcixcbiAgbm9ybTogbnVtYmVyLFxuICB0aW1lOiBudW1iZXIsXG4gIHN1cmdlOiBudW1iZXJcbik6IHZvaWQge1xuICBjb25zdCBjeSA9IHkgKyBoICogMC41O1xuICBjb25zdCBhbXAgPSBoICogKDAuMDggKyAwLjM2ICogTWF0aC5wb3cobm9ybSwgMC44NSkpO1xuICBjb25zdCBmcmVxID0gMC4wMjUgKyBub3JtICogMC4wNTU7XG5cbiAgLy8gRmFpbnQgaGFybW9uaWMgZ2xvdyB3YXZlXG4gIGN0eC5zYXZlKCk7XG4gIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDAsIDIyOSwgMjU1LCAwLjI1KSc7XG4gIGN0eC5saW5lV2lkdGggPSA1O1xuICBjdHguYmVnaW5QYXRoKCk7XG4gIGZvciAobGV0IHB4ID0gMDsgcHggPD0gdzsgcHggKz0gNCkge1xuICAgIGNvbnN0IGVudiA9IE1hdGguc2luKChweCAvIHcpICogTWF0aC5QSSk7XG4gICAgY29uc3Qgaml0dGVyID0gc3VyZ2UgPiAwID8gTWF0aC5zaW4ocHggKiAwLjQgKyB0aW1lICogNDUpICogOCAqIHN1cmdlIDogMDtcbiAgICBjb25zdCB3eSA9XG4gICAgICBjeSArXG4gICAgICAoTWF0aC5zaW4ocHggKiBmcmVxIC0gdGltZSAqICg1ICsgbm9ybSAqIDcpKSAqIGFtcCArXG4gICAgICAgIE1hdGguc2luKHB4ICogZnJlcSAqIDIuMSArIHRpbWUgKiA4KSAqIGFtcCAqIDAuMzUgKiBub3JtKSAqXG4gICAgICAgIGVudiArXG4gICAgICBqaXR0ZXI7XG4gICAgaWYgKHB4ID09PSAwKSBjdHgubW92ZVRvKHggKyBweCwgd3kpO1xuICAgIGVsc2UgY3R4LmxpbmVUbyh4ICsgcHgsIHd5KTtcbiAgfVxuICBjdHguc3Ryb2tlKCk7XG5cbiAgLy8gQ3Jpc3AgYnJpZ2h0IGNvcmUgdHJhY2VcbiAgY3R4LnN0cm9rZVN0eWxlID0gc3VyZ2UgPiAwLjIgPyAnI0ZGODBBQicgOiAnIzAwRTVGRic7XG4gIGN0eC5saW5lV2lkdGggPSAyO1xuICBjdHguc3Ryb2tlKCk7XG5cbiAgLy8gQmFyIHNwZWN0cnVtIHBpbGxhcnMgYWxvbmcgdGhlIGJvdHRvbVxuICBjb25zdCBiYXJzID0gMjQ7XG4gIGNvbnN0IGJ3ID0gKHcgLSAyMCkgLyBiYXJzO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IGJhcnM7IGkrKykge1xuICAgIGNvbnN0IHQgPSBpIC8gKGJhcnMgLSAxKTtcbiAgICBjb25zdCB3YXZlID0gTWF0aC5hYnMoTWF0aC5zaW4odCAqIDcgLSB0aW1lICogNCArIGkgKiAwLjUpKTtcbiAgICBjb25zdCBiaCA9IE1hdGgubWF4KDMsIChoICogMC4yNCAqICgwLjE1ICsgbm9ybSAqIDAuODUpKSAqIHdhdmUpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBub3JtID4gMC43OCA/ICdyZ2JhKDI1NSwgMTc5LCAwLCAwLjQyKScgOiAncmdiYSgwLCAyMjksIDI1NSwgMC4yNiknO1xuICAgIGN0eC5maWxsUmVjdCh4ICsgMTAgKyBpICogYncgKyAxLCB5ICsgaCAtIGJoIC0gNCwgTWF0aC5tYXgoMiwgYncgLSAzKSwgYmgpO1xuICB9XG4gIGN0eC5yZXN0b3JlKCk7XG59XG5cbmZ1bmN0aW9uIGRyYXdQaENoYW1iZXIoXG4gIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICB4OiBudW1iZXIsXG4gIHk6IG51bWJlcixcbiAgdzogbnVtYmVyLFxuICBoOiBudW1iZXIsXG4gIHNsaWRlclZhbHVlOiBudW1iZXIsXG4gIG5vcm06IG51bWJlcixcbiAgdGltZTogbnVtYmVyLFxuICBzdXJnZTogbnVtYmVyLFxuICBpc1JhdGlvTW9kZTogYm9vbGVhblxuKTogdm9pZCB7XG4gIC8vIENvbG9yaW1ldHJpYyBwSCBnbG93OiBsb3cgcEggPSBjcmltc29uL2FtYmVyIGFjaWQsIDcgPSBlbWVyYWxkIG5ldXRyYWwsIGhpZ2ggcEggPSB2aW9sZXQvYmx1ZSBiYXNlXG4gIGxldCBodWUgPSAxNTI7IC8vIGVtZXJhbGQgZGVmYXVsdFxuICBpZiAoIWlzUmF0aW9Nb2RlKSB7XG4gICAgaWYgKHNsaWRlclZhbHVlIDw9IDMpIGh1ZSA9IDEyICsgc2xpZGVyVmFsdWUgKiAxMDsgLy8gcmVkLW9yYW5nZVxuICAgIGVsc2UgaWYgKHNsaWRlclZhbHVlIDw9IDYpIGh1ZSA9IDQ1ICsgKHNsaWRlclZhbHVlIC0gMykgKiAzMjsgLy8geWVsbG93LWdyZWVuXG4gICAgZWxzZSBpZiAoc2xpZGVyVmFsdWUgPD0gOCkgaHVlID0gMTUyOyAvLyBlbWVyYWxkXG4gICAgZWxzZSBodWUgPSAxOTAgKyBNYXRoLm1pbig4NSwgKHNsaWRlclZhbHVlIC0gOCkgKiAxNSk7IC8vIGN5YW4tdmlvbGV0XG4gIH1cblxuICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KHggKyB3ICogMC41LCB5ICsgaCAqIDAuNSwgNiwgeCArIHcgKiAwLjUsIHkgKyBoICogMC41LCB3ICogMC41NSk7XG4gIGdyYWQuYWRkQ29sb3JTdG9wKDAsIGBoc2xhKCR7aHVlfSwgOTAlLCA1MiUsIDAuMjgpYCk7XG4gIGdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDcsIDExLCAxNiwgMCknKTtcbiAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gIGN0eC5maWxsUmVjdCh4LCB5LCB3LCBoKTtcblxuICAvLyBJb24gY29uY2VudHJhdGlvbiBwYXJ0aWNsZXM6IGluIG5hdGl2ZSBwSCBtb2RlLCBsb3dlciBwSCA9IG1vcmUgW0grXSBpb25zOyBpbiByYXRpbyBtb2RlLCBoaWdoZXIgc3RlcCA9IG1vcmUgaW9uc1xuICBjb25zdCBkZW5zaXR5RnJhYyA9IGlzUmF0aW9Nb2RlID8gbm9ybSA6IDEgLSBub3JtO1xuICBjb25zdCBjb3VudCA9IE1hdGguZmxvb3IoOCArIGRlbnNpdHlGcmFjICogMzQpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICBjb25zdCBzZWVkID0gaSAqIDEzLjM3O1xuICAgIGNvbnN0IHB4ID0geCArIDEyICsgKCgoc2VlZCAqIDQxLjcgKyB0aW1lICogKDIyICsgKGkgJSA1KSAqIDkpKSAlICh3IC0gMjQpICsgKHcgLSAyNCkpICUgKHcgLSAyNCkpO1xuICAgIGNvbnN0IHB5ID0geSArIDEyICsgKChNYXRoLnNpbih0aW1lICogMS44ICsgc2VlZCkgKiAwLjUgKyAwLjUpICogKGggLSAyNCkpO1xuICAgIGNvbnN0IHIgPSAyLjIgKyAoaSAlIDMpICogMS4xO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHB4LCBweSwgciwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBzdXJnZSA+IDAuMiA/ICcjRkY4MEFCJyA6IGBoc2xhKCR7aHVlfSwgOTUlLCA2NCUsIDAuODUpYDtcbiAgICBjdHguZmlsbCgpO1xuICB9XG5cbiAgLy8gQ29sb3JpbWV0cmljIHBIIGluZGljYXRvciBiYXIgYWxvbmcgYm90dG9tXG4gIGNvbnN0IGJhclkgPSB5ICsgaCAtIDEwO1xuICBjb25zdCBiYXJHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHggKyAxMCwgYmFyWSwgeCArIHcgLSAxMCwgYmFyWSk7XG4gIGJhckdyYWQuYWRkQ29sb3JTdG9wKDAsICcjRkYzRDAwJyk7XG4gIGJhckdyYWQuYWRkQ29sb3JTdG9wKDAuMjUsICcjRkZCMzAwJyk7XG4gIGJhckdyYWQuYWRkQ29sb3JTdG9wKDAuNSwgJyMwMEU2NzYnKTtcbiAgYmFyR3JhZC5hZGRDb2xvclN0b3AoMC43NSwgJyMwMEIwRkYnKTtcbiAgYmFyR3JhZC5hZGRDb2xvclN0b3AoMSwgJyM3QzRERkYnKTtcbiAgY3R4LmZpbGxTdHlsZSA9IGJhckdyYWQ7XG4gIGN0eC5nbG9iYWxBbHBoYSA9IDAuNjU7XG4gIGN0eC5maWxsUmVjdCh4ICsgMTAsIGJhclksIHcgLSAyMCwgNCk7XG4gIGN0eC5nbG9iYWxBbHBoYSA9IDE7XG5cbiAgLy8gTWFya2VyIHRyaWFuZ2xlIG9uIHBIIGJhclxuICBjb25zdCBteCA9IHggKyAxMCArIG5vcm0gKiAodyAtIDIwKTtcbiAgY3R4LmZpbGxTdHlsZSA9ICcjRkZGRkZGJztcbiAgY3R4LmJlZ2luUGF0aCgpO1xuICBjdHgubW92ZVRvKG14LCBiYXJZIC0gMik7XG4gIGN0eC5saW5lVG8obXggLSA0LCBiYXJZIC0gOCk7XG4gIGN0eC5saW5lVG8obXggKyA0LCBiYXJZIC0gOCk7XG4gIGN0eC5jbG9zZVBhdGgoKTtcbiAgY3R4LmZpbGwoKTtcbn1cblxuZnVuY3Rpb24gZHJhd1NlaXNtb2dyYXBoKFxuICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgeDogbnVtYmVyLFxuICB5OiBudW1iZXIsXG4gIHc6IG51bWJlcixcbiAgaDogbnVtYmVyLFxuICBub3JtOiBudW1iZXIsXG4gIHRpbWU6IG51bWJlcixcbiAgc3VyZ2U6IG51bWJlclxuKTogdm9pZCB7XG4gIGNvbnN0IGN5ID0geSArIGggKiAwLjU7XG4gIC8vIEV4cG9uZW50aWFsbHkgc2NhbGVkIHNlaXNtaWMgaml0dGVyIChjbGFtcGVkIGNsZWFubHkgaW5zaWRlIGJheSlcbiAgY29uc3QgYW1wID0gaCAqICgwLjA0ICsgMC4zOSAqIE1hdGgucG93KG5vcm0sIDEuMTUpKTtcblxuICBjdHguc2F2ZSgpO1xuICAvLyBCYXNlbGluZSByZWZlcmVuY2VcbiAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjU1LCAxNzksIDAsIDAuMiknO1xuICBjdHgubGluZVdpZHRoID0gMTtcbiAgY3R4LmJlZ2luUGF0aCgpO1xuICBjdHgubW92ZVRvKHgsIGN5KTtcbiAgY3R4LmxpbmVUbyh4ICsgdywgY3kpO1xuICBjdHguc3Ryb2tlKCk7XG5cbiAgLy8gU2Nyb2xsaW5nIGphZ2dlZCBzZWlzbW9ncmFwaCB0cmFjZVxuICBjdHguc3Ryb2tlU3R5bGUgPSBzdXJnZSA+IDAuMiA/ICcjRkY1MjUyJyA6ICcjRkZCMzAwJztcbiAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gIGN0eC5iZWdpblBhdGgoKTtcbiAgY29uc3Qgc2Nyb2xsID0gdGltZSAqIDExMDtcbiAgZm9yIChsZXQgcHggPSAwOyBweCA8PSB3OyBweCArPSAzKSB7XG4gICAgY29uc3Qgc2FtcGxlID0gcHggKyBzY3JvbGw7XG4gICAgLy8gRW52ZWxvcGUgYnVyc3RzIHNvIGl0IGxvb2tzIGxpa2UgcmVhbCBQLXdhdmUgLyBTLXdhdmUgc2Vpc21pYyB0cmVtb3JzXG4gICAgY29uc3QgYnVyc3QgPSAwLjM1ICsgMC42NSAqIE1hdGgucG93KE1hdGguc2luKHNhbXBsZSAqIDAuMDE4KSwgMik7XG4gICAgY29uc3QgdHJlbW9yID1cbiAgICAgIE1hdGguc2luKHNhbXBsZSAqIDAuMjMpICogMC41NSArXG4gICAgICBNYXRoLnNpbihzYW1wbGUgKiAwLjU3KSAqIDAuMyArXG4gICAgICBNYXRoLnNpbihzYW1wbGUgKiAxLjEzKSAqIDAuMTU7XG4gICAgY29uc3Qgc3VyZ2VLaWNrID0gc3VyZ2UgPiAwID8gTWF0aC5zaW4oc2FtcGxlICogMC45KSAqIDEwICogc3VyZ2UgOiAwO1xuICAgIGNvbnN0IHN5ID0gY3kgKyB0cmVtb3IgKiBhbXAgKiBidXJzdCArIHN1cmdlS2ljaztcbiAgICBpZiAocHggPT09IDApIGN0eC5tb3ZlVG8oeCArIHB4LCBzeSk7XG4gICAgZWxzZSBjdHgubGluZVRvKHggKyBweCwgc3kpO1xuICB9XG4gIGN0eC5zdHJva2UoKTtcblxuICAvLyBTdHlsdXMgaGVhZCBkb3QgYXQgcmlnaHQgZWRnZVxuICBjb25zdCBoZWFkWCA9IHggKyB3IC0gMTI7XG4gIGN0eC5maWxsU3R5bGUgPSAnI0ZGRTA4Mic7XG4gIGN0eC5iZWdpblBhdGgoKTtcbiAgY3R4LmFyYyhoZWFkWCwgY3ksIDMuNSwgMCwgTWF0aC5QSSAqIDIpO1xuICBjdHguZmlsbCgpO1xuICBjdHgucmVzdG9yZSgpO1xufVxuIiwgImltcG9ydCB7IERPTUFJTl9NRVRBLCBSQVRJT19BTkNIT1JTLCBmb3JtYXRSZWFkYWJsZU11bHRpcGxpZXIgfSBmcm9tICcuL2NoYWxsZW5nZXMnO1xuaW1wb3J0IHsgQ2hhbGxlbmdlLCBGbG9hdGluZ1BvcHVwLCBHYW1lTW9kZSwgU2Vuc29yRG9tYWluLCBTcGFya1BhcnRpY2xlIH0gZnJvbSAnLi90eXBlcyc7XG5pbXBvcnQgeyBkcmF3U2Vuc29yVmlzdWFsaXplciB9IGZyb20gJy4vdmlzdWFsaXplcnMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJlY3Qge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdzogbnVtYmVyO1xuICBoOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29uc29sZUxheW91dCB7XG4gIHc6IG51bWJlcjtcbiAgaDogbnVtYmVyO1xuICBjb21wYWN0OiBib29sZWFuO1xuICBodWRCYXI6IFJlY3Q7XG4gIG11dGVCdG46IFJlY3Q7XG4gIHByb21wdEJheTogUmVjdDtcbiAgdGVsZW1ldHJ5QmF5OiBSZWN0O1xuICB2aXN1YWxpemVyUmVjdDogUmVjdDtcbiAgc2xpZGVyQmF5OiBSZWN0O1xuICB0cmFja1gwOiBudW1iZXI7XG4gIHRyYWNrWDE6IG51bWJlcjtcbiAgdHJhY2tZOiBudW1iZXI7XG4gIGFjdGlvbkJhcjogUmVjdDtcbiAgbG9ja0J0bjogUmVjdDtcbiAgc3RhYmlsaXplQnRuOiBSZWN0O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJlbmRlckFzc2V0cyB7XG4gIGJnOiBIVE1MSW1hZ2VFbGVtZW50IHwgbnVsbDtcbiAgc2Vuc29yczogUmVjb3JkPFNlbnNvckRvbWFpbiwgSFRNTEltYWdlRWxlbWVudCB8IG51bGw+O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJlbmRlclNuYXBzaG90IHtcbiAgdGltZTogbnVtYmVyO1xuICBzY3JlZW46ICd0aXRsZScgfCAncGxheWluZycgfCAnZ2FtZW92ZXInO1xuICBtb2RlOiBHYW1lTW9kZTtcbiAgc2NvcmU6IG51bWJlcjtcbiAgbGl2ZXM6IG51bWJlcjtcbiAgY29tYm86IG51bWJlcjtcbiAgbXVsdGlwbGllcjogbnVtYmVyO1xuICByZWFkaW5nSW5kZXg6IG51bWJlcjtcbiAgdG90YWxSZWFkaW5nczogbnVtYmVyO1xuICBjaGFsbGVuZ2U6IENoYWxsZW5nZTtcbiAgc2xpZGVyVmFsdWU6IG51bWJlcjtcbiAgZGlzcGxheVNsaWRlclZhbHVlOiBudW1iZXI7XG4gIGlzRHJhZ2dpbmc6IGJvb2xlYW47XG4gIGRyaWZ0aW5nOiBib29sZWFuO1xuICBkcmlmdFByb2dyZXNzOiBudW1iZXI7IC8vIDAuLjEgd2FybmluZyBpbnRlbnNpdHlcbiAgc3VyZ2VBY3RpdmU6IGJvb2xlYW47XG4gIHN1cmdlSW50ZW5zaXR5OiBudW1iZXI7IC8vIDAuLjFcbiAgc3VyZ2VUaW1lTGVmdDogbnVtYmVyO1xuICBmZWVkYmFja1RpbWVyOiBudW1iZXI7XG4gIGZlZWRiYWNrQ29ycmVjdDogYm9vbGVhbjtcbiAgZmVlZGJhY2tUZXh0OiBzdHJpbmc7XG4gIGZlZWRiYWNrRXhwbGFpbjogc3RyaW5nO1xuICBtdXRlZDogYm9vbGVhbjtcbiAgaXNDb2Fyc2VQb2ludGVyOiBib29sZWFuO1xuICBwb3B1cHM6IEZsb2F0aW5nUG9wdXBbXTtcbiAgc3BhcmtzOiBTcGFya1BhcnRpY2xlW107XG4gIHNoYWtlT2Zmc2V0OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlTGF5b3V0KHc6IG51bWJlciwgaDogbnVtYmVyKTogQ29uc29sZUxheW91dCB7XG4gIGNvbnN0IGNvbXBhY3QgPSBoIDwgNTAwIHx8IHcgPCA3NjA7XG4gIGNvbnN0IHBhZFggPSBNYXRoLm1heCgxNCwgTWF0aC5taW4oMzYsIHcgKiAwLjAzMikpO1xuICBjb25zdCB0b3BQYWQgPSBjb21wYWN0ID8gOCA6IDE0O1xuICBjb25zdCBodWRIID0gY29tcGFjdCA/IDQ0IDogNTI7XG5cbiAgLy8gS2VlcCB0b3AtbGVmdCBjbGVhciBvZiBob3N0IFBsYXkgbWVudSBvbiBwaG9uZXMvZW1iZWRcbiAgY29uc3QgaHVkTGVmdCA9IE1hdGgubWF4KHBhZFgsIDYyKTtcbiAgY29uc3QgaHVkQmFyOiBSZWN0ID0ge1xuICAgIHg6IGh1ZExlZnQsXG4gICAgeTogdG9wUGFkLFxuICAgIHc6IHcgLSBodWRMZWZ0IC0gcGFkWCxcbiAgICBoOiBodWRILFxuICB9O1xuXG4gIGNvbnN0IG11dGVTaXplID0gNDQ7XG4gIGNvbnN0IG11dGVCdG46IFJlY3QgPSB7XG4gICAgeDogaHVkQmFyLnggKyBodWRCYXIudyAtIG11dGVTaXplLFxuICAgIHk6IGh1ZEJhci55ICsgKGh1ZEggLSBtdXRlU2l6ZSkgLyAyLFxuICAgIHc6IG11dGVTaXplLFxuICAgIGg6IG11dGVTaXplLFxuICB9O1xuXG4gIGNvbnN0IGRlY2tUb3AgPSBodWRCYXIueSArIGh1ZEggKyAoY29tcGFjdCA/IDggOiAxNCk7XG4gIGNvbnN0IGJvdHRvbVBhZCA9IGNvbXBhY3QgPyAxMCA6IDE4O1xuICBjb25zdCBhY3Rpb25IID0gY29tcGFjdCA/IDQ4IDogNTY7XG4gIGNvbnN0IGdhcCA9IGNvbXBhY3QgPyA4IDogMTQ7XG5cbiAgY29uc3QgYXZhaWxIID0gTWF0aC5tYXgoMTgwLCBoIC0gZGVja1RvcCAtIGJvdHRvbVBhZCAtIGFjdGlvbkggLSBnYXAgKiAyKTtcbiAgY29uc3QgdXBwZXJIID0gTWF0aC5mbG9vcihhdmFpbEggKiAoY29tcGFjdCA/IDAuNDUgOiAwLjQ2KSk7XG4gIGNvbnN0IHNsaWRlckggPSBhdmFpbEggLSB1cHBlckg7XG5cbiAgY29uc3QgZGVja1cgPSBNYXRoLm1pbigxMTYwLCB3IC0gcGFkWCAqIDIpO1xuICBjb25zdCBkZWNrWCA9ICh3IC0gZGVja1cpIC8gMjtcblxuICBjb25zdCBwcm9tcHRXID0gTWF0aC5mbG9vcihkZWNrVyAqIDAuNTYpO1xuICBjb25zdCB0ZWxlbWV0cnlXID0gZGVja1cgLSBwcm9tcHRXIC0gZ2FwO1xuXG4gIGNvbnN0IHByb21wdEJheTogUmVjdCA9IHtcbiAgICB4OiBkZWNrWCxcbiAgICB5OiBkZWNrVG9wLFxuICAgIHc6IHByb21wdFcsXG4gICAgaDogdXBwZXJILFxuICB9O1xuXG4gIGNvbnN0IHRlbGVtZXRyeUJheTogUmVjdCA9IHtcbiAgICB4OiBkZWNrWCArIHByb21wdFcgKyBnYXAsXG4gICAgeTogZGVja1RvcCxcbiAgICB3OiB0ZWxlbWV0cnlXLFxuICAgIGg6IHVwcGVySCxcbiAgfTtcblxuICBjb25zdCB2aXNQYWQgPSBjb21wYWN0ID8gOCA6IDEyO1xuICBjb25zdCB2aXNUb3BPZmZzZXQgPSBjb21wYWN0ID8gNDYgOiA2MjtcbiAgY29uc3QgdmlzdWFsaXplclJlY3Q6IFJlY3QgPSB7XG4gICAgeDogdGVsZW1ldHJ5QmF5LnggKyB2aXNQYWQsXG4gICAgeTogdGVsZW1ldHJ5QmF5LnkgKyB2aXNUb3BPZmZzZXQsXG4gICAgdzogTWF0aC5tYXgoNjAsIHRlbGVtZXRyeUJheS53IC0gdmlzUGFkICogMiksXG4gICAgaDogTWF0aC5tYXgoMzYsIHRlbGVtZXRyeUJheS5oIC0gdmlzVG9wT2Zmc2V0IC0gdmlzUGFkKSxcbiAgfTtcblxuICBjb25zdCBzbGlkZXJCYXk6IFJlY3QgPSB7XG4gICAgeDogZGVja1gsXG4gICAgeTogZGVja1RvcCArIHVwcGVySCArIGdhcCxcbiAgICB3OiBkZWNrVyxcbiAgICBoOiBzbGlkZXJILFxuICB9O1xuXG4gIGNvbnN0IHRyYWNrTWFyZ2luID0gY29tcGFjdCA/IDMwIDogNDg7XG4gIGNvbnN0IHRyYWNrWDAgPSBzbGlkZXJCYXkueCArIHRyYWNrTWFyZ2luO1xuICBjb25zdCB0cmFja1gxID0gc2xpZGVyQmF5LnggKyBzbGlkZXJCYXkudyAtIHRyYWNrTWFyZ2luO1xuICBjb25zdCB0cmFja1kgPSBzbGlkZXJCYXkueSArIHNsaWRlckJheS5oICogKGNvbXBhY3QgPyAwLjU0IDogMC41Mik7XG5cbiAgY29uc3QgYWN0aW9uQmFyOiBSZWN0ID0ge1xuICAgIHg6IGRlY2tYLFxuICAgIHk6IHNsaWRlckJheS55ICsgc2xpZGVyQmF5LmggKyBnYXAsXG4gICAgdzogZGVja1csXG4gICAgaDogYWN0aW9uSCxcbiAgfTtcblxuICBjb25zdCBidG5XID0gY29tcGFjdCA/IDE3MCA6IDIxMDtcbiAgY29uc3QgYnRuSCA9IE1hdGgubWF4KDQ0LCBhY3Rpb25IIC0gMik7XG4gIGNvbnN0IGxvY2tCdG46IFJlY3QgPSB7XG4gICAgeDogZGVja1ggKyBkZWNrVyAtIGJ0blcsXG4gICAgeTogYWN0aW9uQmFyLnkgKyAoYWN0aW9uSCAtIGJ0bkgpIC8gMixcbiAgICB3OiBidG5XLFxuICAgIGg6IGJ0bkgsXG4gIH07XG5cbiAgY29uc3Qgc3RhYlcgPSBjb21wYWN0ID8gMTY4IDogMjAwO1xuICBjb25zdCBzdGFiaWxpemVCdG46IFJlY3QgPSB7XG4gICAgeDogbG9ja0J0bi54IC0gc3RhYlcgLSAxMixcbiAgICB5OiBsb2NrQnRuLnksXG4gICAgdzogc3RhYlcsXG4gICAgaDogYnRuSCxcbiAgfTtcblxuICByZXR1cm4ge1xuICAgIHcsXG4gICAgaCxcbiAgICBjb21wYWN0LFxuICAgIGh1ZEJhcixcbiAgICBtdXRlQnRuLFxuICAgIHByb21wdEJheSxcbiAgICB0ZWxlbWV0cnlCYXksXG4gICAgdmlzdWFsaXplclJlY3QsXG4gICAgc2xpZGVyQmF5LFxuICAgIHRyYWNrWDAsXG4gICAgdHJhY2tYMSxcbiAgICB0cmFja1ksXG4gICAgYWN0aW9uQmFyLFxuICAgIGxvY2tCdG4sXG4gICAgc3RhYmlsaXplQnRuLFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcG9pbnRJblJlY3QocHg6IG51bWJlciwgcHk6IG51bWJlciwgcjogUmVjdCk6IGJvb2xlYW4ge1xuICByZXR1cm4gcHggPj0gci54ICYmIHB4IDw9IHIueCArIHIudyAmJiBweSA+PSByLnkgJiYgcHkgPD0gci55ICsgci5oO1xufVxuXG5mdW5jdGlvbiBzY3JhbWJsZUZvcm11bGEoZm9ybXVsYTogc3RyaW5nLCB0aW1lOiBudW1iZXIsIGludGVuc2l0eTogbnVtYmVyKTogc3RyaW5nIHtcbiAgaWYgKGludGVuc2l0eSA8PSAwLjEpIHJldHVybiBmb3JtdWxhO1xuICBjb25zdCBnbGl0Y2hDaGFycyA9ICcjQCUmKj8hXn4wMSc7XG4gIGNvbnN0IHNlZWRCYXNlID0gTWF0aC5mbG9vcih0aW1lICogMTgpO1xuICBsZXQgb3V0ID0gJyc7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgZm9ybXVsYS5sZW5ndGg7IGkrKykge1xuICAgIGNvbnN0IGNoID0gZm9ybXVsYVtpXTtcbiAgICBpZiAoY2ggPT09ICcgJykge1xuICAgICAgb3V0ICs9ICcgJztcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBoID0gTWF0aC5zaW4oc2VlZEJhc2UgKiAxMi45ODk4ICsgaSAqIDc4LjIzMykgKiA0Mzc1OC41NDUzO1xuICAgIGNvbnN0IGZyYWMgPSBoIC0gTWF0aC5mbG9vcihoKTtcbiAgICBpZiAoZnJhYyA8IGludGVuc2l0eSAqIDAuNTUpIHtcbiAgICAgIG91dCArPSBnbGl0Y2hDaGFyc1tNYXRoLmZsb29yKGZyYWMgKiA5NykgJSBnbGl0Y2hDaGFycy5sZW5ndGhdO1xuICAgIH0gZWxzZSB7XG4gICAgICBvdXQgKz0gY2g7XG4gICAgfVxuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbmZ1bmN0aW9uIGRyYXdXcmFwcGVkVGV4dChcbiAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gIHRleHQ6IHN0cmluZyxcbiAgeDogbnVtYmVyLFxuICB5OiBudW1iZXIsXG4gIG1heFdpZHRoOiBudW1iZXIsXG4gIGxpbmVIZWlnaHQ6IG51bWJlcixcbiAgbWF4TGluZXM6IG51bWJlclxuKTogbnVtYmVyIHtcbiAgY29uc3Qgd29yZHMgPSB0ZXh0LnNwbGl0KCcgJyk7XG4gIGxldCBsaW5lID0gJyc7XG4gIGxldCBsaW5lc0RyYXduID0gMDtcbiAgbGV0IGN1clkgPSB5O1xuXG4gIGZvciAobGV0IGkgPSAwOyBpIDwgd29yZHMubGVuZ3RoOyBpKyspIHtcbiAgICBjb25zdCB0ZXN0ID0gbGluZSA/IGAke2xpbmV9ICR7d29yZHNbaV19YCA6IHdvcmRzW2ldO1xuICAgIGlmIChjdHgubWVhc3VyZVRleHQodGVzdCkud2lkdGggPiBtYXhXaWR0aCAmJiBsaW5lKSB7XG4gICAgICBjdHguZmlsbFRleHQobGluZSwgeCwgY3VyWSk7XG4gICAgICBsaW5lc0RyYXduKys7XG4gICAgICBjdXJZICs9IGxpbmVIZWlnaHQ7XG4gICAgICBsaW5lID0gd29yZHNbaV07XG4gICAgICBpZiAobGluZXNEcmF3biA+PSBtYXhMaW5lcyAtIDEpIHtcbiAgICAgICAgLy8gUHV0IHJlbWFpbmluZyB3b3JkcyBvbiB0aGUgbGFzdCBsaW5lXG4gICAgICAgIGNvbnN0IHJlc3QgPSB3b3Jkcy5zbGljZShpKS5qb2luKCcgJyk7XG4gICAgICAgIGN0eC5maWxsVGV4dChyZXN0LCB4LCBjdXJZLCBtYXhXaWR0aCk7XG4gICAgICAgIHJldHVybiBjdXJZICsgbGluZUhlaWdodDtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgbGluZSA9IHRlc3Q7XG4gICAgfVxuICB9XG4gIGlmIChsaW5lKSB7XG4gICAgY3R4LmZpbGxUZXh0KGxpbmUsIHgsIGN1clksIG1heFdpZHRoKTtcbiAgICBjdXJZICs9IGxpbmVIZWlnaHQ7XG4gIH1cbiAgcmV0dXJuIGN1clk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZW5kZXJDb25zb2xlKFxuICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgbGF5b3V0OiBDb25zb2xlTGF5b3V0LFxuICBhc3NldHM6IFJlbmRlckFzc2V0cyxcbiAgc25hcDogUmVuZGVyU25hcHNob3Rcbik6IHZvaWQge1xuICBjb25zdCB7IHcsIGgsIGNvbXBhY3QgfSA9IGxheW91dDtcbiAgY29uc3QgbWV0YSA9IERPTUFJTl9NRVRBW3NuYXAuY2hhbGxlbmdlLmRvbWFpbl07XG4gIGNvbnN0IGFjY2VudCA9IG1ldGEuYWNjZW50O1xuXG4gIGN0eC5zYXZlKCk7XG4gIGN0eC50cmFuc2xhdGUoc25hcC5zaGFrZU9mZnNldC54LCBzbmFwLnNoYWtlT2Zmc2V0LnkpO1xuXG4gIC8vIDEuIEJhY2tncm91bmQgYnJ1c2hlZC1tZXRhbCBjb25zb2xlIGltYWdlIChjb3ZlciBmaXQpXG4gIGN0eC5maWxsU3R5bGUgPSAnIzBEMTExNyc7XG4gIGN0eC5maWxsUmVjdCgtMTYsIC0xNiwgdyArIDMyLCBoICsgMzIpO1xuXG4gIGlmIChhc3NldHMuYmcgJiYgYXNzZXRzLmJnLmNvbXBsZXRlICYmIGFzc2V0cy5iZy5uYXR1cmFsV2lkdGggPiAwKSB7XG4gICAgY29uc3QgaW1nID0gYXNzZXRzLmJnO1xuICAgIGNvbnN0IHNjYWxlID0gTWF0aC5tYXgodyAvIGltZy5uYXR1cmFsV2lkdGgsIGggLyBpbWcubmF0dXJhbEhlaWdodCk7XG4gICAgY29uc3QgZHcgPSBpbWcubmF0dXJhbFdpZHRoICogc2NhbGU7XG4gICAgY29uc3QgZGggPSBpbWcubmF0dXJhbEhlaWdodCAqIHNjYWxlO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuNzI7XG4gICAgY3R4LmRyYXdJbWFnZShpbWcsICh3IC0gZHcpIC8gMiwgKGggLSBkaCkgLyAyLCBkdywgZGgpO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IDE7XG4gIH1cblxuICAvLyBEYXJrZW5pbmcgdmlnbmV0dGUgb3ZlciBiYWNrZ3JvdW5kIHNvIEhVRCAmIHNsaWRlcnMgcG9wIHdpdGggaGlnaCBjb250cmFzdFxuICBjb25zdCB2aWcgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQodyAqIDAuNSwgaCAqIDAuNSwgTWF0aC5taW4odywgaCkgKiAwLjE1LCB3ICogMC41LCBoICogMC41LCBNYXRoLm1heCh3LCBoKSAqIDAuNzUpO1xuICB2aWcuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDEzLCAxNywgMjMsIDAuMzgpJyk7XG4gIHZpZy5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoNywgMTAsIDE1LCAwLjc4KScpO1xuICBjdHguZmlsbFN0eWxlID0gdmlnO1xuICBjdHguZmlsbFJlY3QoMCwgMCwgdywgaCk7XG5cbiAgLy8gMi4gVG9wIEhVRCBCYXJcbiAgZHJhd0h1ZEJhcihjdHgsIGxheW91dCwgc25hcCwgYWNjZW50KTtcblxuICAvLyAzLiBVcHBlciBMZWZ0OiBNaXNzaW9uICYgRm9ybXVsYSBCYXlcbiAgZHJhd1Byb21wdEJheShjdHgsIGxheW91dCwgc25hcCwgYWNjZW50LCBtZXRhLm5hbWUsIG1ldGEuc2hvcnROYW1lKTtcblxuICAvLyA0LiBVcHBlciBSaWdodDogU2Vuc29yIFRlbGVtZXRyeSAmIFZpc3VhbGl6ZXIgQmF5XG4gIGRyYXdUZWxlbWV0cnlCYXkoY3R4LCBsYXlvdXQsIGFzc2V0cywgc25hcCwgYWNjZW50LCBtZXRhKTtcblxuICAvLyA1LiBNaWRkbGU6IElsbHVtaW5hdGVkIERlY2FkZS1TdGVwIFNsaWRlciBCYXlcbiAgZHJhd1NsaWRlckJheShjdHgsIGxheW91dCwgc25hcCwgYWNjZW50LCBtZXRhKTtcblxuICAvLyA2LiBCb3R0b206IEFjdGlvbiBCYXIgKExPQ0sgSU4sIFNUQUJJTElaRSwgRmVlZGJhY2sgQmFubmVyKVxuICBkcmF3QWN0aW9uQmFyKGN0eCwgbGF5b3V0LCBzbmFwLCBhY2NlbnQsIGNvbXBhY3QpO1xuXG4gIC8vIDcuIFNwYXJrcyAmIEZsb2F0aW5nIFBvcHVwc1xuICBkcmF3UGFydGljbGVzQW5kUG9wdXBzKGN0eCwgc25hcCk7XG5cbiAgLy8gOC4gU2NyZWVuLWVkZ2UgcHVsc2Ugb24gUG93ZXIgU3VyZ2VcbiAgaWYgKHNuYXAuc3VyZ2VJbnRlbnNpdHkgPiAwLjAyKSB7XG4gICAgY29uc3QgcHVsc2UgPSAwLjUgKyAwLjUgKiBNYXRoLnNpbihzbmFwLnRpbWUgKiAxOCk7XG4gICAgY29uc3QgZWRnZUFscGhhID0gc25hcC5zdXJnZUludGVuc2l0eSAqICgwLjI4ICsgMC4yICogcHVsc2UpO1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoMjU1LCA2NCwgMTI5LCAke2VkZ2VBbHBoYX0pYDtcbiAgICBjdHgubGluZVdpZHRoID0gMTQ7XG4gICAgY3R4LnN0cm9rZVJlY3QoNywgNywgdyAtIDE0LCBoIC0gMTQpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBjdHgucmVzdG9yZSgpO1xufVxuXG5mdW5jdGlvbiBkcmF3UGFuZWxCb3goXG4gIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICByOiBSZWN0LFxuICBib3JkZXJDb2xvcjogc3RyaW5nLFxuICBmaWxsVG9wID0gJ3JnYmEoMjIsIDI3LCAzNCwgMC45MCknLFxuICBmaWxsQm90ID0gJ3JnYmEoMTMsIDE3LCAyMywgMC45NCknXG4pOiB2b2lkIHtcbiAgY29uc3QgZyA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudChyLngsIHIueSwgci54LCByLnkgKyByLmgpO1xuICBnLmFkZENvbG9yU3RvcCgwLCBmaWxsVG9wKTtcbiAgZy5hZGRDb2xvclN0b3AoMSwgZmlsbEJvdCk7XG4gIGN0eC5maWxsU3R5bGUgPSBnO1xuICBjdHguYmVnaW5QYXRoKCk7XG4gIGN0eC5yb3VuZFJlY3Qoci54LCByLnksIHIudywgci5oLCAxMCk7XG4gIGN0eC5maWxsKCk7XG5cbiAgY3R4LnN0cm9rZVN0eWxlID0gYm9yZGVyQ29sb3I7XG4gIGN0eC5saW5lV2lkdGggPSAxLjI1O1xuICBjdHguc3Ryb2tlKCk7XG59XG5cbmZ1bmN0aW9uIGRyYXdIdWRCYXIoXG4gIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICBsYXlvdXQ6IENvbnNvbGVMYXlvdXQsXG4gIHNuYXA6IFJlbmRlclNuYXBzaG90LFxuICBhY2NlbnQ6IHN0cmluZ1xuKTogdm9pZCB7XG4gIGNvbnN0IHsgaHVkQmFyLCBtdXRlQnRuLCBjb21wYWN0IH0gPSBsYXlvdXQ7XG4gIGRyYXdQYW5lbEJveChjdHgsIGh1ZEJhciwgJ3JnYmEoMjU1LCAyNTUsIDI1NSwgMC4xMiknLCAncmdiYSgyMiwgMjcsIDM0LCAwLjg4KScsICdyZ2JhKDEzLCAxNywgMjMsIDAuOTIpJyk7XG5cbiAgY29uc3QgY3kgPSBodWRCYXIueSArIGh1ZEJhci5oIC8gMjtcbiAgY29uc3QgcGFkID0gY29tcGFjdCA/IDEwIDogMTY7XG5cbiAgLy8gTGVmdDogUmVhZGluZyBQcm9ncmVzcyAvIEVuZGxlc3MgU2hpZWxkc1xuICBjdHguc2F2ZSgpO1xuICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gIGN0eC5mb250ID0gYDcwMCAke2NvbXBhY3QgPyAxMyA6IDE1fXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2VgO1xuICBjdHguZmlsbFN0eWxlID0gJyNFNkVERjMnO1xuXG4gIGNvbnN0IHByb2dyZXNzVGV4dCA9XG4gICAgc25hcC5tb2RlID09PSAnc2hpZnQnXG4gICAgICA/IGBSRUFESU5HICR7TWF0aC5taW4oc25hcC5yZWFkaW5nSW5kZXggKyAxLCBzbmFwLnRvdGFsUmVhZGluZ3MpfS8ke3NuYXAudG90YWxSZWFkaW5nc31gXG4gICAgICA6IGBFTkRMRVNTICMke3NuYXAucmVhZGluZ0luZGV4ICsgMX1gO1xuICBjdHguZmlsbFRleHQocHJvZ3Jlc3NUZXh0LCBodWRCYXIueCArIHBhZCwgY3kpO1xuXG4gIC8vIEVuZGxlc3MgbW9kZSBzaGllbGQgcGlwc1xuICBpZiAoc25hcC5tb2RlID09PSAnZW5kbGVzcycpIHtcbiAgICBjb25zdCBzdGFydFggPSBodWRCYXIueCArIHBhZCArIGN0eC5tZWFzdXJlVGV4dChwcm9ncmVzc1RleHQpLndpZHRoICsgMTI7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpKyspIHtcbiAgICAgIGNvbnN0IGFsaXZlID0gaSA8IHNuYXAubGl2ZXM7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYWxpdmUgPyAnIzAwRTY3NicgOiAncmdiYSgyNTUsMjU1LDI1NSwwLjE2KSc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgucm91bmRSZWN0KHN0YXJ0WCArIGkgKiAxNiwgY3kgLSA2LCAxMSwgMTIsIDMpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG4gIH1cblxuICAvLyBDZW50ZXItcmlnaHQ6IENvbWJvIE11bHRpcGxpZXIgUGlsbFxuICBjb25zdCBjb21ib0NvbG9yID0gc25hcC5tdWx0aXBsaWVyID49IDQgPyAnI0ZGQjMwMCcgOiBzbmFwLm11bHRpcGxpZXIgPj0gMiA/ICcjMDBFNjc2JyA6ICcjOEI5QkIwJztcbiAgY29uc3QgY29tYm9MYWJlbCA9IGBDT01CTyAke3NuYXAubXVsdGlwbGllcn1cdTAwRDdgO1xuICBjdHguZm9udCA9IGA3MDAgJHtjb21wYWN0ID8gMTIgOiAxNH1weCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgY29uc3QgY29tYm9XID0gY3R4Lm1lYXN1cmVUZXh0KGNvbWJvTGFiZWwpLndpZHRoICsgMjA7XG4gIGNvbnN0IHNjb3JlVGV4dCA9IGAke3NuYXAuc2NvcmUudG9Mb2NhbGVTdHJpbmcoKX0gRFBgO1xuICBjdHguZm9udCA9IGA3MDAgJHtjb21wYWN0ID8gMTUgOiAxOH1weCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgY29uc3Qgc2NvcmVXID0gY3R4Lm1lYXN1cmVUZXh0KHNjb3JlVGV4dCkud2lkdGg7XG5cbiAgY29uc3Qgc2NvcmVYID0gbXV0ZUJ0bi54IC0gMTQgLSBzY29yZVc7XG4gIGNvbnN0IGNvbWJvWCA9IHNjb3JlWCAtIDE2IC0gY29tYm9XO1xuXG4gIC8vIE9ubHkgZHJhdyBjb21ibyBwaWxsIGlmIGVub3VnaCBob3Jpem9udGFsIHJvb21cbiAgaWYgKGNvbWJvWCA+IGh1ZEJhci54ICsgMTUwKSB7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHNuYXAubXVsdGlwbGllciA+IDEgPyAncmdiYSgwLCAyMzAsIDExOCwgMC4xNCknIDogJ3JnYmEoMjU1LCAyNTUsIDI1NSwgMC4wNSknO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGNvbWJvQ29sb3I7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QoY29tYm9YLCBjeSAtIDEzLCBjb21ib1csIDI2LCA2KTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSBjb21ib0NvbG9yO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHguZm9udCA9IGA3MDAgJHtjb21wYWN0ID8gMTIgOiAxM31weCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgICBjdHguZmlsbFRleHQoY29tYm9MYWJlbCwgY29tYm9YICsgY29tYm9XIC8gMiwgY3kpO1xuICB9XG5cbiAgLy8gU2NvcmUgcmVhZG91dFxuICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICBjdHguZm9udCA9IGA3MDAgJHtjb21wYWN0ID8gMTUgOiAxOH1weCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgY3R4LmZpbGxTdHlsZSA9IGFjY2VudDtcbiAgY3R4LmZpbGxUZXh0KHNjb3JlVGV4dCwgc2NvcmVYLCBjeSk7XG5cbiAgLy8gTXV0ZSBidXR0b25cbiAgY3R4LmZpbGxTdHlsZSA9IHNuYXAubXV0ZWQgPyAncmdiYSgyNTUsIDgyLCA4MiwgMC4xNiknIDogJ3JnYmEoMjU1LCAyNTUsIDI1NSwgMC4wNiknO1xuICBjdHguc3Ryb2tlU3R5bGUgPSBzbmFwLm11dGVkID8gJ3JnYmEoMjU1LCA4MiwgODIsIDAuNTUpJyA6ICdyZ2JhKDI1NSwgMjU1LCAyNTUsIDAuMiknO1xuICBjdHgubGluZVdpZHRoID0gMTtcbiAgY3R4LmJlZ2luUGF0aCgpO1xuICBjdHgucm91bmRSZWN0KG11dGVCdG4ueCArIDQsIG11dGVCdG4ueSArIDQsIG11dGVCdG4udyAtIDgsIG11dGVCdG4uaCAtIDgsIDgpO1xuICBjdHguZmlsbCgpO1xuICBjdHguc3Ryb2tlKCk7XG5cbiAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICBjdHguZmlsbFN0eWxlID0gc25hcC5tdXRlZCA/ICcjRkY4QTgwJyA6ICcjRTZFREYzJztcbiAgY3R4LmZvbnQgPSAnNzAwIDEzcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gIGN0eC5maWxsVGV4dChzbmFwLm11dGVkID8gJ01VVEUnIDogJ1NGWCcsIG11dGVCdG4ueCArIG11dGVCdG4udyAvIDIsIGN5KTtcbiAgY3R4LnJlc3RvcmUoKTtcbn1cblxuZnVuY3Rpb24gZHJhd1Byb21wdEJheShcbiAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gIGxheW91dDogQ29uc29sZUxheW91dCxcbiAgc25hcDogUmVuZGVyU25hcHNob3QsXG4gIGFjY2VudDogc3RyaW5nLFxuICBkb21haW5OYW1lOiBzdHJpbmcsXG4gIHVuaXQ6IHN0cmluZ1xuKTogdm9pZCB7XG4gIGNvbnN0IHsgcHJvbXB0QmF5LCBjb21wYWN0IH0gPSBsYXlvdXQ7XG4gIGNvbnN0IHN1cmdlQm9yZGVyID0gc25hcC5zdXJnZUFjdGl2ZSA/ICdyZ2JhKDI1NSwgNjQsIDEyOSwgMC44NSknIDogJ3JnYmEoMjU1LCAyNTUsIDI1NSwgMC4xNCknO1xuICBkcmF3UGFuZWxCb3goY3R4LCBwcm9tcHRCYXksIHN1cmdlQm9yZGVyKTtcblxuICBjb25zdCBwYWQgPSBjb21wYWN0ID8gMTAgOiAxNjtcbiAgY29uc3QgeDAgPSBwcm9tcHRCYXkueCArIHBhZDtcbiAgbGV0IHkgPSBwcm9tcHRCYXkueSArIHBhZDtcblxuICBjdHguc2F2ZSgpO1xuICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG5cbiAgLy8gRG9tYWluIEJhZGdlXG4gIGNvbnN0IGRvbVRleHQgPSBgJHtkb21haW5OYW1lfSBcdTIwMjIgJHt1bml0fWA7XG4gIGN0eC5mb250ID0gYDcwMCAke2NvbXBhY3QgPyAxMSA6IDEyfXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2VgO1xuICBjb25zdCBkb21XID0gY3R4Lm1lYXN1cmVUZXh0KGRvbVRleHQpLndpZHRoICsgMTY7XG4gIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNTUsIDI1NSwgMjU1LCAwLjA2KSc7XG4gIGN0eC5zdHJva2VTdHlsZSA9IGFjY2VudDtcbiAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gIGN0eC5iZWdpblBhdGgoKTtcbiAgY3R4LnJvdW5kUmVjdCh4MCwgeSwgZG9tVywgMjIsIDUpO1xuICBjdHguZmlsbCgpO1xuICBjdHguc3Ryb2tlKCk7XG4gIGN0eC5maWxsU3R5bGUgPSBhY2NlbnQ7XG4gIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgY3R4LmZpbGxUZXh0KGRvbVRleHQsIHgwICsgZG9tVyAvIDIsIHkgKyAxMSk7XG5cbiAgLy8gU2tpbGwgVHlwZSBCYWRnZVxuICBjb25zdCBiYWRnZVRleHQgPSBzbmFwLmNoYWxsZW5nZS5iYWRnZTtcbiAgY29uc3QgYmFkZ2VXID0gY3R4Lm1lYXN1cmVUZXh0KGJhZGdlVGV4dCkud2lkdGggKyAxNjtcbiAgY29uc3QgYnggPSB4MCArIGRvbVcgKyA4O1xuICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjU1LCAxNzksIDAsIDAuMTIpJztcbiAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjU1LCAxNzksIDAsIDAuNSknO1xuICBjdHguYmVnaW5QYXRoKCk7XG4gIGN0eC5yb3VuZFJlY3QoYngsIHksIGJhZGdlVywgMjIsIDUpO1xuICBjdHguZmlsbCgpO1xuICBjdHguc3Ryb2tlKCk7XG4gIGN0eC5maWxsU3R5bGUgPSAnI0ZGRDU3QSc7XG4gIGN0eC5maWxsVGV4dChiYWRnZVRleHQsIGJ4ICsgYmFkZ2VXIC8gMiwgeSArIDExKTtcblxuICAvLyBTdXJnZSBBbGVydCBUYWcgb24gdG9wIHJpZ2h0IG9mIHByb21wdCBiYXlcbiAgaWYgKHNuYXAuc3VyZ2VBY3RpdmUpIHtcbiAgICBjb25zdCBzVGV4dCA9ICdcdTI2QTEgU1VSR0UnO1xuICAgIGNvbnN0IHN3ID0gY3R4Lm1lYXN1cmVUZXh0KHNUZXh0KS53aWR0aCArIDE0O1xuICAgIGNvbnN0IHN4ID0gcHJvbXB0QmF5LnggKyBwcm9tcHRCYXkudyAtIHBhZCAtIHN3O1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNTUsIDY0LCAxMjksIDAuMjUpJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI0ZGNDA4MSc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3Qoc3gsIHksIHN3LCAyMiwgNSk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRkY4MEFCJztcbiAgICBjdHguZmlsbFRleHQoc1RleHQsIHN4ICsgc3cgLyAyLCB5ICsgMTEpO1xuICB9XG5cbiAgeSArPSBjb21wYWN0ID8gMzAgOiAzNjtcblxuICAvLyBQcm9tcHQgQ29weVxuICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gIGN0eC5mb250ID0gYDYwMCAke2NvbXBhY3QgPyAxNCA6IDE3fXB4IFwiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWZgO1xuICBjdHguZmlsbFN0eWxlID0gJyNGMEY2RkMnO1xuICBjb25zdCBsaW5lSCA9IGNvbXBhY3QgPyAxOCA6IDIzO1xuICBkcmF3V3JhcHBlZFRleHQoY3R4LCBzbmFwLmNoYWxsZW5nZS5wcm9tcHQsIHgwLCB5LCBwcm9tcHRCYXkudyAtIHBhZCAqIDIsIGxpbmVILCAzKTtcblxuICAvLyBGb3JtdWxhIFJlYWRvdXQgUGxhdGUgcGlubmVkIHRvIGJvdHRvbSBvZiBwcm9tcHRCYXlcbiAgY29uc3QgcGxhdGVIID0gY29tcGFjdCA/IDMwIDogMzg7XG4gIGNvbnN0IHBsYXRlWSA9IHByb21wdEJheS55ICsgcHJvbXB0QmF5LmggLSBwYWQgLSBwbGF0ZUg7XG4gIGN0eC5maWxsU3R5bGUgPSBzbmFwLnN1cmdlQWN0aXZlID8gJ3JnYmEoNjAsIDEyLCAyOCwgMC44NSknIDogJ3JnYmEoNywgMTEsIDE2LCAwLjkpJztcbiAgY3R4LnN0cm9rZVN0eWxlID0gc25hcC5zdXJnZUFjdGl2ZSA/ICcjRkY0MDgxJyA6ICdyZ2JhKDAsIDIyOSwgMjU1LCAwLjM1KSc7XG4gIGN0eC5saW5lV2lkdGggPSAxO1xuICBjdHguYmVnaW5QYXRoKCk7XG4gIGN0eC5yb3VuZFJlY3QoeDAsIHBsYXRlWSwgcHJvbXB0QmF5LncgLSBwYWQgKiAyLCBwbGF0ZUgsIDcpO1xuICBjdHguZmlsbCgpO1xuICBjdHguc3Ryb2tlKCk7XG5cbiAgY29uc3Qgc2hvd25Gb3JtdWxhID0gc25hcC5zdXJnZUFjdGl2ZVxuICAgID8gc2NyYW1ibGVGb3JtdWxhKHNuYXAuY2hhbGxlbmdlLmZvcm11bGEsIHNuYXAudGltZSwgc25hcC5zdXJnZUludGVuc2l0eSlcbiAgICA6IHNuYXAuY2hhbGxlbmdlLmZvcm11bGE7XG5cbiAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gIGN0eC5mb250ID0gYDcwMCAke2NvbXBhY3QgPyAxNCA6IDE3fXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2VgO1xuICBjdHguZmlsbFN0eWxlID0gc25hcC5zdXJnZUFjdGl2ZSA/ICcjRkY4MEFCJyA6IGFjY2VudDtcbiAgY3R4LmZpbGxUZXh0KHNob3duRm9ybXVsYSwgeDAgKyAocHJvbXB0QmF5LncgLSBwYWQgKiAyKSAvIDIsIHBsYXRlWSArIHBsYXRlSCAvIDIsIHByb21wdEJheS53IC0gcGFkICogMiAtIDE2KTtcblxuICBjdHgucmVzdG9yZSgpO1xufVxuXG5mdW5jdGlvbiBkcmF3VGVsZW1ldHJ5QmF5KFxuICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgbGF5b3V0OiBDb25zb2xlTGF5b3V0LFxuICBhc3NldHM6IFJlbmRlckFzc2V0cyxcbiAgc25hcDogUmVuZGVyU25hcHNob3QsXG4gIGFjY2VudDogc3RyaW5nLFxuICBtZXRhOiAodHlwZW9mIERPTUFJTl9NRVRBKVtTZW5zb3JEb21haW5dXG4pOiB2b2lkIHtcbiAgY29uc3QgeyB0ZWxlbWV0cnlCYXksIHZpc3VhbGl6ZXJSZWN0LCBjb21wYWN0IH0gPSBsYXlvdXQ7XG4gIGRyYXdQYW5lbEJveChjdHgsIHRlbGVtZXRyeUJheSwgJ3JnYmEoMjU1LCAyNTUsIDI1NSwgMC4xNCknKTtcblxuICBjb25zdCBwYWQgPSBjb21wYWN0ID8gOCA6IDEyO1xuICBjb25zdCBpY29uU2l6ZSA9IGNvbXBhY3QgPyAzNCA6IDQ0O1xuICBjb25zdCBpY29uSW1nID0gYXNzZXRzLnNlbnNvcnNbc25hcC5jaGFsbGVuZ2UuZG9tYWluXTtcblxuICBpZiAoaWNvbkltZyAmJiBpY29uSW1nLmNvbXBsZXRlICYmIGljb25JbWcubmF0dXJhbFdpZHRoID4gMCkge1xuICAgIGN0eC5kcmF3SW1hZ2UoaWNvbkltZywgdGVsZW1ldHJ5QmF5LnggKyBwYWQsIHRlbGVtZXRyeUJheS55ICsgcGFkLCBpY29uU2l6ZSwgaWNvblNpemUpO1xuICB9XG5cbiAgLy8gUHJpbWFyeSAmIFNlY29uZGFyeSBMRUQgUmVhZG91dHNcbiAgY29uc3QgdGV4dFggPSB0ZWxlbWV0cnlCYXkueCArIHBhZCArIGljb25TaXplICsgMTA7XG4gIGNvbnN0IHN0ZXAgPSBNYXRoLnJvdW5kKHNuYXAuc2xpZGVyVmFsdWUpO1xuICBjb25zdCBwcmltYXJ5UmVhZG91dCA9IHNuYXAuY2hhbGxlbmdlLmlzUmF0aW9Nb2RlXG4gICAgPyBmb3JtYXRSZWFkYWJsZU11bHRpcGxpZXIoc3RlcClcbiAgICA6IG1ldGEuZm9ybWF0U3RlcChzdGVwKTtcbiAgY29uc3Qgc2Vjb25kYXJ5UmVhZG91dCA9IHNuYXAuY2hhbGxlbmdlLmlzUmF0aW9Nb2RlXG4gICAgPyBgUkFUSU8gPSAxMF4ke3N0ZXB9XHUwMEQ3YFxuICAgIDogbWV0YS5mb3JtYXRJbnRlbnNpdHkoc3RlcCk7XG5cbiAgY3R4LnNhdmUoKTtcbiAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgY3R4LnRleHRCYXNlbGluZSA9ICd0b3AnO1xuICBjdHguZm9udCA9IGA3MDAgJHtjb21wYWN0ID8gMTggOiAyNH1weCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgY3R4LmZpbGxTdHlsZSA9IGFjY2VudDtcbiAgY3R4LmZpbGxUZXh0KHByaW1hcnlSZWFkb3V0LCB0ZXh0WCwgdGVsZW1ldHJ5QmF5LnkgKyBwYWQgLSAyKTtcblxuICBjdHguZm9udCA9IGA0MDAgJHtjb21wYWN0ID8gMTEgOiAxM31weCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgY3R4LmZpbGxTdHlsZSA9ICcjOUZCMUM2JztcbiAgY3R4LmZpbGxUZXh0KHNlY29uZGFyeVJlYWRvdXQsIHRleHRYLCB0ZWxlbWV0cnlCYXkueSArIHBhZCArIChjb21wYWN0ID8gMjEgOiAyOCkpO1xuICBjdHgucmVzdG9yZSgpO1xuXG4gIC8vIExpdmUgVmlzdWFsaXplclxuICBkcmF3U2Vuc29yVmlzdWFsaXplcihcbiAgICBjdHgsXG4gICAgdmlzdWFsaXplclJlY3QsXG4gICAgc25hcC5jaGFsbGVuZ2UuZG9tYWluLFxuICAgIHNuYXAuZGlzcGxheVNsaWRlclZhbHVlLFxuICAgIHNuYXAuY2hhbGxlbmdlLm1heFN0ZXAsXG4gICAgc25hcC50aW1lLFxuICAgIHNuYXAuc3VyZ2VJbnRlbnNpdHksXG4gICAgc25hcC5jaGFsbGVuZ2UuaXNSYXRpb01vZGVcbiAgKTtcbn1cblxuZnVuY3Rpb24gZHJhd1NsaWRlckJheShcbiAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gIGxheW91dDogQ29uc29sZUxheW91dCxcbiAgc25hcDogUmVuZGVyU25hcHNob3QsXG4gIGFjY2VudDogc3RyaW5nLFxuICBtZXRhOiAodHlwZW9mIERPTUFJTl9NRVRBKVtTZW5zb3JEb21haW5dXG4pOiB2b2lkIHtcbiAgY29uc3QgeyBzbGlkZXJCYXksIHRyYWNrWDAsIHRyYWNrWDEsIHRyYWNrWSwgY29tcGFjdCB9ID0gbGF5b3V0O1xuICBjb25zdCBib3JkZXJDb2wgPSBzbmFwLmRyaWZ0aW5nID8gJ3JnYmEoMjU1LCAxNzksIDAsIDAuNzIpJyA6ICdyZ2JhKDI1NSwgMjU1LCAyNTUsIDAuMTQpJztcbiAgZHJhd1BhbmVsQm94KGN0eCwgc2xpZGVyQmF5LCBib3JkZXJDb2wpO1xuXG4gIGNvbnN0IHBhZCA9IGNvbXBhY3QgPyAxMCA6IDE2O1xuICBjb25zdCBtaW5TID0gc25hcC5jaGFsbGVuZ2UubWluU3RlcDtcbiAgY29uc3QgbWF4UyA9IHNuYXAuY2hhbGxlbmdlLm1heFN0ZXA7XG4gIGNvbnN0IHNwYW4gPSBNYXRoLm1heCgxLCBtYXhTIC0gbWluUyk7XG4gIGNvbnN0IHRyYWNrVyA9IHRyYWNrWDEgLSB0cmFja1gwO1xuXG4gIGN0eC5zYXZlKCk7XG4gIC8vIEhlYWRlciBzdHJpcCBpbnNpZGUgc2xpZGVyIGJheVxuICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gIGN0eC5mb250ID0gYDcwMCAke2NvbXBhY3QgPyAxMSA6IDEzfXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2VgO1xuICBjdHguZmlsbFN0eWxlID0gJyM5RkIxQzYnO1xuICBjb25zdCBoZWFkZXJUaXRsZSA9IHNuYXAuY2hhbGxlbmdlLmlzUmF0aW9Nb2RlXG4gICAgPyAnQ09NUFJFU1NFRCBSQVRJTyBTTElERVIgIFx1MjAyMiAgRVZFUlkgKzEgU1RFUCA9IDEwXHUwMEQ3J1xuICAgIDogJ0RFQ0FERS1TVEVQIExPRyBTTElERVIgIFx1MjAyMiAgRVZFUlkgKzEgU1RFUCA9IDEwXHUwMEQ3JztcbiAgY3R4LmZpbGxUZXh0KGhlYWRlclRpdGxlLCBzbGlkZXJCYXkueCArIHBhZCwgc2xpZGVyQmF5LnkgKyAoY29tcGFjdCA/IDE1IDogMjApKTtcblxuICAvLyBSaWdodCBzdGF0dXMgaW5kaWNhdG9yOiBEUklGVElORyB3YXJuaW5nIG9yIFJFQURZXG4gIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICBpZiAoc25hcC5kcmlmdGluZykge1xuICAgIGNvbnN0IHB1bHNlID0gMC41NSArIDAuNDUgKiBNYXRoLnNpbihzbmFwLnRpbWUgKiAxNCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGByZ2JhKDI1NSwgMTc5LCAwLCAke3B1bHNlfSlgO1xuICAgIGN0eC5maWxsVGV4dCgnXHUyNUMwIERJQUwgU0xJUFBJTkcgXHUyMDE0IExPQ0sgSU4hJywgc2xpZGVyQmF5LnggKyBzbGlkZXJCYXkudyAtIHBhZCwgc2xpZGVyQmF5LnkgKyAoY29tcGFjdCA/IDE1IDogMjApKTtcbiAgfSBlbHNlIGlmIChzbmFwLmZlZWRiYWNrVGltZXIgPiAwKSB7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHNuYXAuZmVlZGJhY2tDb3JyZWN0ID8gJyMwMEU2NzYnIDogJyNGRjUyNTInO1xuICAgIGN0eC5maWxsVGV4dChcbiAgICAgIHNuYXAuZmVlZGJhY2tDb3JyZWN0ID8gJ1x1MjVDRiBDQUxJQlJBVElPTiBMT0NLRUQnIDogJ1x1MjVDRiBNSVNNQVRDSCBERVRFQ1RFRCcsXG4gICAgICBzbGlkZXJCYXkueCArIHNsaWRlckJheS53IC0gcGFkLFxuICAgICAgc2xpZGVyQmF5LnkgKyAoY29tcGFjdCA/IDE1IDogMjApXG4gICAgKTtcbiAgfSBlbHNlIHtcbiAgICBjdHguZmlsbFN0eWxlID0gJyMwMEU2NzYnO1xuICAgIGN0eC5maWxsVGV4dCgnXHUyNUNGIFNFTlNPUiBSRUFEWScsIHNsaWRlckJheS54ICsgc2xpZGVyQmF5LncgLSBwYWQsIHNsaWRlckJheS55ICsgKGNvbXBhY3QgPyAxNSA6IDIwKSk7XG4gIH1cblxuICAvLyBSZWNlc3NlZCB0cmFjayBncm9vdmVcbiAgY29uc3QgdHJhY2tIID0gY29tcGFjdCA/IDEwIDogMTI7XG4gIGN0eC5maWxsU3R5bGUgPSAnIzA3MEIxMCc7XG4gIGN0eC5iZWdpblBhdGgoKTtcbiAgY3R4LnJvdW5kUmVjdCh0cmFja1gwLCB0cmFja1kgLSB0cmFja0ggLyAyLCB0cmFja1csIHRyYWNrSCwgdHJhY2tIIC8gMik7XG4gIGN0eC5maWxsKCk7XG4gIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1NSwyNTUsMjU1LDAuMTIpJztcbiAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gIGN0eC5zdHJva2UoKTtcblxuICAvLyBJbGx1bWluYXRlZCBmaWxsIGJhciB1cCB0byBjdXJyZW50IGRpc3BsYXlTbGlkZXJWYWx1ZVxuICBjb25zdCBub3JtVmFsID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgKHNuYXAuZGlzcGxheVNsaWRlclZhbHVlIC0gbWluUykgLyBzcGFuKSk7XG4gIGNvbnN0IHRodW1iWCA9IHRyYWNrWDAgKyBub3JtVmFsICogdHJhY2tXO1xuXG4gIGlmIChub3JtVmFsID4gMC4wMDEpIHtcbiAgICBjb25zdCBmaWxsR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCh0cmFja1gwLCB0cmFja1ksIHRodW1iWCwgdHJhY2tZKTtcbiAgICBmaWxsR3JhZC5hZGRDb2xvclN0b3AoMCwgbWV0YS5hY2NlbnREaW0pO1xuICAgIGZpbGxHcmFkLmFkZENvbG9yU3RvcCgxLCBzbmFwLmRyaWZ0aW5nID8gJyNGRkIzMDAnIDogYWNjZW50KTtcbiAgICBjdHguZmlsbFN0eWxlID0gZmlsbEdyYWQ7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QodHJhY2tYMCwgdHJhY2tZIC0gdHJhY2tIIC8gMiwgTWF0aC5tYXgodHJhY2tILCB0aHVtYlggLSB0cmFja1gwKSwgdHJhY2tILCB0cmFja0ggLyAyKTtcbiAgICBjdHguZmlsbCgpO1xuICB9XG5cbiAgLy8gRGVjYWRlLXN0ZXAgdGlja3MgJiBsYWJlbHNcbiAgY29uc3QgY3VycmVudEludCA9IE1hdGgucm91bmQoc25hcC5zbGlkZXJWYWx1ZSk7XG4gIGZvciAobGV0IHMgPSBtaW5TOyBzIDw9IG1heFM7IHMrKykge1xuICAgIGNvbnN0IHQgPSAocyAtIG1pblMpIC8gc3BhbjtcbiAgICBjb25zdCB0eCA9IHRyYWNrWDAgKyB0ICogdHJhY2tXO1xuICAgIGNvbnN0IGlzU2VsZWN0ZWQgPSBzID09PSBjdXJyZW50SW50O1xuICAgIGNvbnN0IGlzVGFyZ2V0UmV2ZWFsID0gc25hcC5mZWVkYmFja1RpbWVyID4gMCAmJiAhc25hcC5mZWVkYmFja0NvcnJlY3QgJiYgcyA9PT0gc25hcC5jaGFsbGVuZ2UudGFyZ2V0U3RlcDtcblxuICAgIC8vIEdsb3dpbmcgTEVEIHRpY2sgZG90XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmModHgsIHRyYWNrWSwgaXNTZWxlY3RlZCA/IDUuNSA6IGlzVGFyZ2V0UmV2ZWFsID8gNiA6IDMuMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGlmIChpc1RhcmdldFJldmVhbCkge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMDBFNjc2JztcbiAgICB9IGVsc2UgaWYgKHMgPD0gY3VycmVudEludCkge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHNuYXAuZHJpZnRpbmcgPyAnI0ZGQjMwMCcgOiBhY2NlbnQ7XG4gICAgfSBlbHNlIHtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxNTksIDE3NywgMTk4LCAwLjM1KSc7XG4gICAgfVxuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBUb3Agc3RlcCBudW1iZXIgbGFiZWwgKGRlY2FkZSBleHBvbmVudCBvciBuYXRpdmUgc3RlcClcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdib3R0b20nO1xuICAgIGN0eC5mb250ID0gYCR7aXNTZWxlY3RlZCA/ICc3MDAnIDogJzQwMCd9ICR7Y29tcGFjdCA/IDExIDogMTJ9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGlzVGFyZ2V0UmV2ZWFsID8gJyMwMEU2NzYnIDogaXNTZWxlY3RlZCA/ICcjRkZGRkZGJyA6ICcjOEI5QkIwJztcblxuICAgIGNvbnN0IHRvcExhYmVsID0gc25hcC5jaGFsbGVuZ2UuaXNSYXRpb01vZGVcbiAgICAgID8gYDEwXiR7c31gXG4gICAgICA6IHNuYXAuY2hhbGxlbmdlLmRvbWFpbiA9PT0gJ2Fjb3VzdGljcydcbiAgICAgICAgPyBgJHtzICogMTB9YFxuICAgICAgICA6IGAke3N9YDtcbiAgICBjdHguZmlsbFRleHQodG9wTGFiZWwsIHR4LCB0cmFja1kgLSAoY29tcGFjdCA/IDIyIDogMjcpKTtcbiAgfVxuXG4gIC8vIFJlYWwtd29ybGQgYW5jaG9yIG1hcmtlcnMgYmVsb3cgdGhlIHRyYWNrXG4gIGNvbnN0IGFuY2hvcnMgPSBzbmFwLmNoYWxsZW5nZS5pc1JhdGlvTW9kZSA/IFJBVElPX0FOQ0hPUlMgOiBtZXRhLmFuY2hvcnM7XG4gIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICBjdHguZm9udCA9IGA0MDAgJHtjb21wYWN0ID8gMTAgOiAxMX1weCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgZm9yIChjb25zdCBhbmMgb2YgYW5jaG9ycykge1xuICAgIGlmIChhbmMuc3RlcCA8IG1pblMgfHwgYW5jLnN0ZXAgPiBtYXhTKSBjb250aW51ZTtcbiAgICBjb25zdCB0eCA9IHRyYWNrWDAgKyAoKGFuYy5zdGVwIC0gbWluUykgLyBzcGFuKSAqIHRyYWNrVztcbiAgICBjb25zdCBhY3RpdmUgPSBNYXRoLnJvdW5kKHNuYXAuc2xpZGVyVmFsdWUpID09PSBhbmMuc3RlcDtcbiAgICBjdHguZmlsbFN0eWxlID0gYWN0aXZlID8gYWNjZW50IDogJ3JnYmEoMTU5LCAxNzcsIDE5OCwgMC43MiknO1xuICAgIGN0eC5maWxsVGV4dChhbmMubGFiZWwsIHR4LCB0cmFja1kgKyAoY29tcGFjdCA/IDIzIDogMjgpKTtcbiAgfVxuXG4gIC8vIFRhY3RpbGUgaWxsdW1pbmF0ZWQgc2xpZGVyIHRodW1iXG4gIGNvbnN0IHRodW1iVyA9IGNvbXBhY3QgPyAyNiA6IDMwO1xuICBjb25zdCB0aHVtYkggPSBjb21wYWN0ID8gMzYgOiA0MjtcbiAgY3R4LnNhdmUoKTtcbiAgY3R4LnNoYWRvd0NvbG9yID0gc25hcC5kcmlmdGluZyA/ICcjRkZCMzAwJyA6IGFjY2VudDtcbiAgY3R4LnNoYWRvd0JsdXIgPSBzbmFwLmlzRHJhZ2dpbmcgPyAyMCA6IDEyO1xuXG4gIGNvbnN0IHRHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHRodW1iWCwgdHJhY2tZIC0gdGh1bWJIIC8gMiwgdGh1bWJYLCB0cmFja1kgKyB0aHVtYkggLyAyKTtcbiAgdEdyYWQuYWRkQ29sb3JTdG9wKDAsICcjMkIzNTQyJyk7XG4gIHRHcmFkLmFkZENvbG9yU3RvcCgwLjUsICcjMUIyMjJDJyk7XG4gIHRHcmFkLmFkZENvbG9yU3RvcCgxLCAnIzEwMTUxQycpO1xuICBjdHguZmlsbFN0eWxlID0gdEdyYWQ7XG4gIGN0eC5zdHJva2VTdHlsZSA9IHNuYXAuZHJpZnRpbmcgPyAnI0ZGQjMwMCcgOiBhY2NlbnQ7XG4gIGN0eC5saW5lV2lkdGggPSAyO1xuICBjdHguYmVnaW5QYXRoKCk7XG4gIGN0eC5yb3VuZFJlY3QodGh1bWJYIC0gdGh1bWJXIC8gMiwgdHJhY2tZIC0gdGh1bWJIIC8gMiwgdGh1bWJXLCB0aHVtYkgsIDcpO1xuICBjdHguZmlsbCgpO1xuICBjdHguc3Ryb2tlKCk7XG5cbiAgLy8gQ2VudGVyIGdsb3dpbmcgZ3JpcCBiYXIgb24gdGh1bWJcbiAgY3R4LnNoYWRvd0JsdXIgPSAwO1xuICBjdHguZmlsbFN0eWxlID0gc25hcC5kcmlmdGluZyA/ICcjRkZCMzAwJyA6IGFjY2VudDtcbiAgY3R4LmZpbGxSZWN0KHRodW1iWCAtIDIsIHRyYWNrWSAtIHRodW1iSCAqIDAuMjgsIDQsIHRodW1iSCAqIDAuNTYpO1xuICBjdHgucmVzdG9yZSgpO1xuXG4gIGN0eC5yZXN0b3JlKCk7XG59XG5cbmZ1bmN0aW9uIGRyYXdBY3Rpb25CYXIoXG4gIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICBsYXlvdXQ6IENvbnNvbGVMYXlvdXQsXG4gIHNuYXA6IFJlbmRlclNuYXBzaG90LFxuICBhY2NlbnQ6IHN0cmluZyxcbiAgY29tcGFjdDogYm9vbGVhblxuKTogdm9pZCB7XG4gIGNvbnN0IHsgYWN0aW9uQmFyLCBsb2NrQnRuLCBzdGFiaWxpemVCdG4gfSA9IGxheW91dDtcblxuICAvLyBMZWZ0IGFyZWE6IEZlZWRiYWNrIEJhbm5lciBPUiBDb250cm9sIEhpbnRcbiAgY29uc3QgbGVmdFJpZ2h0RWRnZSA9IHNuYXAuc3VyZ2VBY3RpdmUgPyBzdGFiaWxpemVCdG4ueCAtIDEyIDogbG9ja0J0bi54IC0gMTI7XG4gIGNvbnN0IGluZm9XID0gTWF0aC5tYXgoMTIwLCBsZWZ0UmlnaHRFZGdlIC0gYWN0aW9uQmFyLngpO1xuICBjb25zdCBpbmZvUmVjdDogUmVjdCA9IHtcbiAgICB4OiBhY3Rpb25CYXIueCxcbiAgICB5OiBhY3Rpb25CYXIueSxcbiAgICB3OiBpbmZvVyxcbiAgICBoOiBhY3Rpb25CYXIuaCxcbiAgfTtcblxuICBpZiAoc25hcC5mZWVkYmFja1RpbWVyID4gMCkge1xuICAgIGNvbnN0IGNvbCA9IHNuYXAuZmVlZGJhY2tDb3JyZWN0ID8gJyMwMEU2NzYnIDogJyNGRjUyNTInO1xuICAgIGRyYXdQYW5lbEJveChcbiAgICAgIGN0eCxcbiAgICAgIGluZm9SZWN0LFxuICAgICAgY29sLFxuICAgICAgc25hcC5mZWVkYmFja0NvcnJlY3QgPyAncmdiYSgwLCAyMzAsIDExOCwgMC4xNCknIDogJ3JnYmEoMjU1LCA4MiwgODIsIDAuMTQpJyxcbiAgICAgICdyZ2JhKDEzLCAxNywgMjMsIDAuOTIpJ1xuICAgICk7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjb25zdCBjeCA9IGluZm9SZWN0LnggKyAxNDtcbiAgICBjdHguZm9udCA9IGA3MDAgJHtjb21wYWN0ID8gMTMgOiAxNX1weCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgICBjdHguZmlsbFN0eWxlID0gY29sO1xuICAgIGN0eC5maWxsVGV4dChzbmFwLmZlZWRiYWNrVGV4dCwgY3gsIGluZm9SZWN0LnkgKyBpbmZvUmVjdC5oICogMC4zNCwgaW5mb1JlY3QudyAtIDI0KTtcbiAgICBjdHguZm9udCA9IGA0MDAgJHtjb21wYWN0ID8gMTEgOiAxM31weCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgICBjdHguZmlsbFN0eWxlID0gJyNFNkVERjMnO1xuICAgIGN0eC5maWxsVGV4dChzbmFwLmZlZWRiYWNrRXhwbGFpbiwgY3gsIGluZm9SZWN0LnkgKyBpbmZvUmVjdC5oICogMC43LCBpbmZvUmVjdC53IC0gMjQpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH0gZWxzZSB7XG4gICAgZHJhd1BhbmVsQm94KGN0eCwgaW5mb1JlY3QsICdyZ2JhKDI1NSwgMjU1LCAyNTUsIDAuMDgpJyk7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjdHguZm9udCA9IGA0MDAgJHtjb21wYWN0ID8gMTIgOiAxM31weCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgICBjdHguZmlsbFN0eWxlID0gJyM4QjlCQjAnO1xuICAgIGNvbnN0IGhpbnQgPSBzbmFwLmlzQ29hcnNlUG9pbnRlclxuICAgICAgPyAnRHJhZyBvciB0YXAgc2xpZGVyIG5vdGNoZXMsIHRoZW4gdGFwIExPQ0sgSU4uJ1xuICAgICAgOiAnRHJhZyBzbGlkZXIgb3IgdXNlIFx1MjE5MC9cdTIxOTIga2V5cyBcdTIwMjIgU1BBQ0UgdG8gTG9jayBJbic7XG4gICAgY3R4LmZpbGxUZXh0KGhpbnQsIGluZm9SZWN0LnggKyAxNCwgaW5mb1JlY3QueSArIGluZm9SZWN0LmggLyAyLCBpbmZvUmVjdC53IC0gMjQpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICAvLyBPcHRpb25hbCBTVEFCSUxJWkUgYnV0dG9uIGR1cmluZyBQb3dlciBTdXJnZVxuICBpZiAoc25hcC5zdXJnZUFjdGl2ZSkge1xuICAgIGNvbnN0IHB1bHNlID0gMC43ICsgMC4zICogTWF0aC5zaW4oc25hcC50aW1lICogMTYpO1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnNoYWRvd0NvbG9yID0gJyNGRjQwODEnO1xuICAgIGN0eC5zaGFkb3dCbHVyID0gMTYgKiBwdWxzZTtcbiAgICBjb25zdCBzZyA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudChzdGFiaWxpemVCdG4ueCwgc3RhYmlsaXplQnRuLnksIHN0YWJpbGl6ZUJ0bi54LCBzdGFiaWxpemVCdG4ueSArIHN0YWJpbGl6ZUJ0bi5oKTtcbiAgICBzZy5hZGRDb2xvclN0b3AoMCwgJyNGRjQwODEnKTtcbiAgICBzZy5hZGRDb2xvclN0b3AoMSwgJyNDNTExNjInKTtcbiAgICBjdHguZmlsbFN0eWxlID0gc2c7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyNGRjgwQUInO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3Qoc3RhYmlsaXplQnRuLngsIHN0YWJpbGl6ZUJ0bi55LCBzdGFiaWxpemVCdG4udywgc3RhYmlsaXplQnRuLmgsIDkpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgY3R4LnNoYWRvd0JsdXIgPSAwO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZGRkZGJztcbiAgICBjdHguZm9udCA9IGA3MDAgJHtjb21wYWN0ID8gMTMgOiAxNX1weCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmYDtcbiAgICBjdHguZmlsbFRleHQoJ1x1MjZBMSBTVEFCSUxJWkUgKCs1MCknLCBzdGFiaWxpemVCdG4ueCArIHN0YWJpbGl6ZUJ0bi53IC8gMiwgc3RhYmlsaXplQnRuLnkgKyBzdGFiaWxpemVCdG4uaCAvIDIpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICAvLyBQcmltYXJ5IExPQ0sgSU4gYnV0dG9uXG4gIGNvbnN0IGRpc2FibGVkID0gc25hcC5mZWVkYmFja1RpbWVyID4gMDtcbiAgY3R4LnNhdmUoKTtcbiAgaWYgKCFkaXNhYmxlZCkge1xuICAgIGN0eC5zaGFkb3dDb2xvciA9IGFjY2VudDtcbiAgICBjdHguc2hhZG93Qmx1ciA9IDE0O1xuICB9XG4gIGNvbnN0IGxnID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KGxvY2tCdG4ueCwgbG9ja0J0bi55LCBsb2NrQnRuLngsIGxvY2tCdG4ueSArIGxvY2tCdG4uaCk7XG4gIGlmIChkaXNhYmxlZCkge1xuICAgIGxnLmFkZENvbG9yU3RvcCgwLCAnIzIzMkIzNScpO1xuICAgIGxnLmFkZENvbG9yU3RvcCgxLCAnIzE2MUIyMicpO1xuICB9IGVsc2Uge1xuICAgIGxnLmFkZENvbG9yU3RvcCgwLCBhY2NlbnQpO1xuICAgIGxnLmFkZENvbG9yU3RvcCgxLCAnIzAwN0M5MScpO1xuICB9XG4gIGN0eC5maWxsU3R5bGUgPSBsZztcbiAgY3R4LnN0cm9rZVN0eWxlID0gZGlzYWJsZWQgPyAncmdiYSgyNTUsMjU1LDI1NSwwLjE2KScgOiAnI0ZGRkZGRic7XG4gIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gIGN0eC5iZWdpblBhdGgoKTtcbiAgY3R4LnJvdW5kUmVjdChsb2NrQnRuLngsIGxvY2tCdG4ueSwgbG9ja0J0bi53LCBsb2NrQnRuLmgsIDkpO1xuICBjdHguZmlsbCgpO1xuICBjdHguc3Ryb2tlKCk7XG5cbiAgY3R4LnNoYWRvd0JsdXIgPSAwO1xuICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgY3R4LmZpbGxTdHlsZSA9IGRpc2FibGVkID8gJyM2RTdGOTQnIDogJyMwNjEwMTcnO1xuICBjdHguZm9udCA9IGA3MDAgJHtjb21wYWN0ID8gMTYgOiAxOH1weCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmYDtcbiAgY3R4LmZpbGxUZXh0KGRpc2FibGVkID8gJ05FWFQuLi4nIDogJ0xPQ0sgSU4nLCBsb2NrQnRuLnggKyBsb2NrQnRuLncgLyAyLCBsb2NrQnRuLnkgKyBsb2NrQnRuLmggLyAyKTtcbiAgY3R4LnJlc3RvcmUoKTtcbn1cblxuZnVuY3Rpb24gZHJhd1BhcnRpY2xlc0FuZFBvcHVwcyhjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgc25hcDogUmVuZGVyU25hcHNob3QpOiB2b2lkIHtcbiAgLy8gRWxlY3RyaWMgc3BhcmtzXG4gIGZvciAoY29uc3QgcCBvZiBzbmFwLnNwYXJrcykge1xuICAgIGNvbnN0IGEgPSBNYXRoLm1heCgwLCBwLmxpZmUgLyBwLm1heExpZmUpO1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4Lmdsb2JhbEFscGhhID0gYTtcbiAgICBjdHguZmlsbFN0eWxlID0gcC5jb2xvcjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhwLngsIHAueSwgcC5zaXplLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgLy8gRmxvYXRpbmcgK0RhdGEgUG9pbnRzIHBvcHVwc1xuICBmb3IgKGNvbnN0IHBvcCBvZiBzbmFwLnBvcHVwcykge1xuICAgIGNvbnN0IGEgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCBwb3AubGlmZSAvIChwb3AubWF4TGlmZSAqIDAuNSkpKTtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IGE7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDIwcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjdHguc2hhZG93Q29sb3IgPSAncmdiYSgwLDAsMCwwLjg1KSc7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSA2O1xuICAgIGN0eC5maWxsU3R5bGUgPSBwb3AuY29sb3I7XG4gICAgY3R4LmZpbGxUZXh0KHBvcC50ZXh0LCBwb3AueCwgcG9wLnkpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgTGFiQXVkaW8gfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7IERPTUFJTl9NRVRBLCBnZW5lcmF0ZUVuZGxlc3NDaGFsbGVuZ2UsIGdldFNoaWZ0Q2hhbGxlbmdlcyB9IGZyb20gJy4vY2hhbGxlbmdlcyc7XG5pbXBvcnQge1xuICBDb25zb2xlTGF5b3V0LFxuICBSZW5kZXJBc3NldHMsXG4gIGNvbXB1dGVMYXlvdXQsXG4gIHBvaW50SW5SZWN0LFxuICByZW5kZXJDb25zb2xlLFxufSBmcm9tICcuL2NvbnNvbGVSZW5kZXJlcic7XG5pbXBvcnQgeyBDaGFsbGVuZ2UsIEZsb2F0aW5nUG9wdXAsIEdhbWVNb2RlLCBTY3JlZW5TdGF0ZSwgU2Vuc29yRG9tYWluLCBTcGFya1BhcnRpY2xlIH0gZnJvbSAnLi90eXBlcyc7XG5cbmNsYXNzIERlY2FkZVNjYWxlTGFiR2FtZSB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSBsYXlvdXQ6IENvbnNvbGVMYXlvdXQ7XG4gIHByaXZhdGUgYXVkaW8gPSBuZXcgTGFiQXVkaW8oKTtcblxuICAvLyBET00gb3ZlcmxheXNcbiAgcHJpdmF0ZSB0aXRsZU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtb3ZlcmxheScpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIHN1bW1hcnlPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktb3ZlcmxheScpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIHN0YXJ0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0YXJ0LWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHBsYXlBZ2FpbkJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwbGF5LWFnYWluLWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIG1vZGVTaGlmdEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtb2RlLXNoaWZ0LWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIG1vZGVFbmRsZXNzQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21vZGUtZW5kbGVzcy1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSB0aXRsZUhpbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtaGludCcpIGFzIEhUTUxEaXZFbGVtZW50O1xuXG4gIHByaXZhdGUgc3RhdFNjb3JlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0YXQtc2NvcmUnKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSBzdGF0QWNjdXJhY3kgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RhdC1hY2N1cmFjeScpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIHN0YXRDb21ibyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdGF0LWNvbWJvJykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgYmVzdFNjb3JlTGluZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdiZXN0LXNjb3JlLWxpbmUnKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSBzdW1tYXJ5SGVhZGluZyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW1tYXJ5LWhlYWRpbmcnKSBhcyBIVE1MSGVhZGluZ0VsZW1lbnQ7XG4gIHByaXZhdGUgc3VtbWFyeUJhZGdlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktYmFkZ2UnKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSBzdW1tYXJ5U3ViID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktc3ViJykgYXMgSFRNTFBhcmFncmFwaEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBhc3NldHM6IFJlbmRlckFzc2V0cyA9IHtcbiAgICBiZzogbnVsbCxcbiAgICBzZW5zb3JzOiB7IGFjb3VzdGljczogbnVsbCwgcGg6IG51bGwsIHJpY2h0ZXI6IG51bGwgfSxcbiAgfTtcblxuICAvLyBHYW1lIHN0YXRlXG4gIHByaXZhdGUgc2NyZWVuOiBTY3JlZW5TdGF0ZSA9ICd0aXRsZSc7XG4gIHByaXZhdGUgbW9kZTogR2FtZU1vZGUgPSAnc2hpZnQnO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIHRpbWUgPSAwO1xuICBwcml2YXRlIGxhc3RSYWZUaW1lID0gMDtcblxuICBwcml2YXRlIGNoYWxsZW5nZXM6IENoYWxsZW5nZVtdID0gZ2V0U2hpZnRDaGFsbGVuZ2VzKCk7XG4gIHByaXZhdGUgcmVhZGluZ0luZGV4ID0gMDtcbiAgcHJpdmF0ZSBhY3RpdmVDaGFsbGVuZ2U6IENoYWxsZW5nZSA9IHRoaXMuY2hhbGxlbmdlc1swXTtcblxuICBwcml2YXRlIHNjb3JlID0gMDtcbiAgcHJpdmF0ZSBiZXN0U2hpZnRTY29yZSA9IDA7XG4gIHByaXZhdGUgYmVzdEVuZGxlc3NTY29yZSA9IDA7XG4gIHByaXZhdGUgbGl2ZXMgPSAzO1xuICBwcml2YXRlIGNvbWJvID0gMDtcbiAgcHJpdmF0ZSBtYXhDb21ibyA9IDE7XG4gIHByaXZhdGUgY29ycmVjdENvdW50ID0gMDtcbiAgcHJpdmF0ZSBhdHRlbXB0ZWRDb3VudCA9IDA7XG5cbiAgLy8gU2xpZGVyICYgZGlhbCBzbGlwIHN0YXRlXG4gIHByaXZhdGUgc2xpZGVyVmFsdWUgPSAwO1xuICBwcml2YXRlIGRpc3BsYXlTbGlkZXJWYWx1ZSA9IDA7XG4gIHByaXZhdGUgaXNEcmFnZ2luZyA9IGZhbHNlO1xuICBwcml2YXRlIGFjdGl2ZVBvaW50ZXJJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaWRsZVNpbmNlTW92ZSA9IDA7XG4gIHByaXZhdGUgcmVhZGluZ0VsYXBzZWQgPSAwO1xuICBwcml2YXRlIGRyaWZ0aW5nID0gZmFsc2U7XG5cbiAgLy8gUG93ZXIgc3VyZ2Ugc3RhdGVcbiAgcHJpdmF0ZSBzdXJnZUFjdGl2ZSA9IGZhbHNlO1xuICBwcml2YXRlIHN1cmdlVGltZXIgPSAwO1xuICBwcml2YXRlIHN1cmdlQ29vbGRvd24gPSA2LjU7XG4gIHByaXZhdGUgc3VyZ2VJbnRlbnNpdHkgPSAwO1xuXG4gIC8vIEZlZWRiYWNrIHRyYW5zaXRpb24gYmV0d2VlbiByZWFkaW5nc1xuICBwcml2YXRlIGZlZWRiYWNrVGltZXIgPSAwO1xuICBwcml2YXRlIGZlZWRiYWNrQ29ycmVjdCA9IGZhbHNlO1xuICBwcml2YXRlIGZlZWRiYWNrVGV4dCA9ICcnO1xuICBwcml2YXRlIGZlZWRiYWNrRXhwbGFpbiA9ICcnO1xuXG4gIC8vIEp1aWNlXG4gIHByaXZhdGUgcG9wdXBzOiBGbG9hdGluZ1BvcHVwW10gPSBbXTtcbiAgcHJpdmF0ZSBzcGFya3M6IFNwYXJrUGFydGljbGVbXSA9IFtdO1xuICBwcml2YXRlIHNoYWtlVGltZXIgPSAwO1xuICBwcml2YXRlIHNoYWtlTWFnID0gMDtcblxuICAvLyBHYW1lcGFkIGVkZ2UtZGV0ZWN0aW9uXG4gIHByaXZhdGUgcHJldkdwTGVmdCA9IGZhbHNlO1xuICBwcml2YXRlIHByZXZHcFJpZ2h0ID0gZmFsc2U7XG4gIHByaXZhdGUgcHJldkdwQSA9IGZhbHNlO1xuICBwcml2YXRlIHByZXZHcFggPSBmYWxzZTtcblxuICBwcml2YXRlIGlzQ29hcnNlUG9pbnRlciA9IHdpbmRvdy5tYXRjaE1lZGlhPy4oJyhwb2ludGVyOiBjb2Fyc2UpJykubWF0Y2hlcyA/PyBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYW1lLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50O1xuICAgIGNvbnN0IGNvbnRleHQgPSB0aGlzLmNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgIGlmICghY29udGV4dCkgdGhyb3cgbmV3IEVycm9yKCcyRCBjYW52YXMgY29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgIHRoaXMuY3R4ID0gY29udGV4dDtcblxuICAgIHRoaXMubGF5b3V0ID0gY29tcHV0ZUxheW91dCh3aW5kb3cuaW5uZXJXaWR0aCwgd2luZG93LmlubmVySGVpZ2h0KTtcbiAgICB0aGlzLnJlc2l6ZSgpO1xuICAgIHRoaXMubG9hZEFzc2V0cygpO1xuICAgIHRoaXMuYmluZEV2ZW50cygpO1xuICAgIHRoaXMuZXhwb3NlSGFuZGxlKCk7XG4gICAgdGhpcy5oeWRyYXRlQmVzdFNjb3JlcygpO1xuXG4gICAgaWYgKHRoaXMuaXNDb2Fyc2VQb2ludGVyICYmIHRoaXMudGl0bGVIaW50KSB7XG4gICAgICB0aGlzLnRpdGxlSGludC50ZXh0Q29udGVudCA9ICdEcmFnIG9yIHRhcCBzbGlkZXIgbm90Y2hlcywgdGhlbiB0YXAgTE9DSyBJTic7XG4gICAgfVxuXG4gICAgdGhpcy5hdWRpby5pbml0KCkuY2F0Y2goKCkgPT4ge1xuICAgICAgLy8gQXVkaW8gaW5pdCBpcyBvcHRpb25hbCBpbiBoZWFkbGVzcyBlbnZpcm9ubWVudHNcbiAgICB9KTtcblxuICAgIC8vIFdhaXQgYnJpZWZseSBmb3IgZm9udHMgdGhlbiBzdGFydCByQUYgbG9vcFxuICAgIGRvY3VtZW50LmZvbnRzPy5yZWFkeS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgdGhpcy5sYXN0UmFmVGltZSA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aGlzLmxvb3ApO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBoeWRyYXRlQmVzdFNjb3JlcygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzYXZlZCA9IGF3YWl0IGxvYWRTdGF0ZSgnZGVjYWRlX3NjYWxlX2xhYl9iZXN0JywgeyBzaGlmdDogMCwgZW5kbGVzczogMCB9KTtcbiAgICB0aGlzLmJlc3RTaGlmdFNjb3JlID0gTnVtYmVyKHNhdmVkPy5zaGlmdCkgfHwgMDtcbiAgICB0aGlzLmJlc3RFbmRsZXNzU2NvcmUgPSBOdW1iZXIoc2F2ZWQ/LmVuZGxlc3MpIHx8IDA7XG4gIH1cblxuICBwcml2YXRlIGxvYWRJbWFnZShzcmM6IHN0cmluZyk6IEhUTUxJbWFnZUVsZW1lbnQge1xuICAgIGNvbnN0IGltZyA9IG5ldyBJbWFnZSgpO1xuICAgIGltZy5zcmMgPSBzcmM7XG4gICAgcmV0dXJuIGltZztcbiAgfVxuXG4gIHByaXZhdGUgbG9hZEFzc2V0cygpOiB2b2lkIHtcbiAgICB0aGlzLmFzc2V0cy5iZyA9IHRoaXMubG9hZEltYWdlKCdhc3NldHMvYmFja2dyb3VuZHMvY29uc29sZV9iZy5wbmcnKTtcbiAgICB0aGlzLmFzc2V0cy5zZW5zb3JzLmFjb3VzdGljcyA9IHRoaXMubG9hZEltYWdlKCdhc3NldHMvc3ByaXRlcy9zZW5zb3JfYWNvdXN0aWNzLnBuZycpO1xuICAgIHRoaXMuYXNzZXRzLnNlbnNvcnMucGggPSB0aGlzLmxvYWRJbWFnZSgnYXNzZXRzL3Nwcml0ZXMvc2Vuc29yX3BoLnBuZycpO1xuICAgIHRoaXMuYXNzZXRzLnNlbnNvcnMucmljaHRlciA9IHRoaXMubG9hZEltYWdlKCdhc3NldHMvc3ByaXRlcy9zZW5zb3JfcmljaHRlci5wbmcnKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVzaXplID0gKCk6IHZvaWQgPT4ge1xuICAgIGNvbnN0IHcgPSB3aW5kb3cuaW5uZXJXaWR0aDtcbiAgICBjb25zdCBoID0gd2luZG93LmlubmVySGVpZ2h0O1xuICAgIGNvbnN0IGRwciA9IE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpO1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcih3ICogZHByKSk7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcihoICogZHByKSk7XG4gICAgdGhpcy5jdHguc2V0VHJhbnNmb3JtKGRwciwgMCwgMCwgZHByLCAwLCAwKTtcbiAgICB0aGlzLmxheW91dCA9IGNvbXB1dGVMYXlvdXQodywgaCk7XG4gIH07XG5cbiAgcHJpdmF0ZSBiaW5kRXZlbnRzKCk6IHZvaWQge1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCB0aGlzLnJlc2l6ZSk7XG5cbiAgICB0aGlzLm1vZGVTaGlmdEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVVpQ2xpY2soKTtcbiAgICAgIHRoaXMubW9kZSA9ICdzaGlmdCc7XG4gICAgICB0aGlzLm1vZGVTaGlmdEJ0bi5jbGFzc0xpc3QuYWRkKCdhY3RpdmUnKTtcbiAgICAgIHRoaXMubW9kZUVuZGxlc3NCdG4uY2xhc3NMaXN0LnJlbW92ZSgnYWN0aXZlJyk7XG4gICAgICB0aGlzLnN0YXJ0QnRuLnRleHRDb250ZW50ID0gJ1N0YXJ0IFNoaWZ0JztcbiAgICB9KTtcblxuICAgIHRoaXMubW9kZUVuZGxlc3NCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlVaUNsaWNrKCk7XG4gICAgICB0aGlzLm1vZGUgPSAnZW5kbGVzcyc7XG4gICAgICB0aGlzLm1vZGVFbmRsZXNzQnRuLmNsYXNzTGlzdC5hZGQoJ2FjdGl2ZScpO1xuICAgICAgdGhpcy5tb2RlU2hpZnRCdG4uY2xhc3NMaXN0LnJlbW92ZSgnYWN0aXZlJyk7XG4gICAgICB0aGlzLnN0YXJ0QnRuLnRleHRDb250ZW50ID0gJ1N0YXJ0IEVuZGxlc3MnO1xuICAgIH0pO1xuXG4gICAgdGhpcy5zdGFydEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVVpQ2xpY2soKTtcbiAgICAgIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnBsYXlBZ2FpbkJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVVpQ2xpY2soKTtcbiAgICAgIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgfSk7XG5cbiAgICAvLyBQb2ludGVyIC8gVG91Y2ggZXZlbnRzIG9uIENhbnZhc1xuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdGhpcy5vblBvaW50ZXJEb3duKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCB0aGlzLm9uUG9pbnRlck1vdmUpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB0aGlzLm9uUG9pbnRlclVwKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHRoaXMub25Qb2ludGVyVXApO1xuXG4gICAgLy8gS2V5Ym9hcmQgY29udHJvbHNcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMub25LZXlEb3duKTtcbiAgfVxuXG4gIHByaXZhdGUgc3RhcnRHYW1lKCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMudGl0bGVPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuc3VtbWFyeU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG5cbiAgICB0aGlzLnNjb3JlID0gMDtcbiAgICB0aGlzLmxpdmVzID0gMztcbiAgICB0aGlzLmNvbWJvID0gMDtcbiAgICB0aGlzLm1heENvbWJvID0gMTtcbiAgICB0aGlzLmNvcnJlY3RDb3VudCA9IDA7XG4gICAgdGhpcy5hdHRlbXB0ZWRDb3VudCA9IDA7XG4gICAgdGhpcy5yZWFkaW5nSW5kZXggPSAwO1xuICAgIHRoaXMucG9wdXBzID0gW107XG4gICAgdGhpcy5zcGFya3MgPSBbXTtcbiAgICB0aGlzLmZlZWRiYWNrVGltZXIgPSAwO1xuXG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ3NoaWZ0Jykge1xuICAgICAgdGhpcy5jaGFsbGVuZ2VzID0gZ2V0U2hpZnRDaGFsbGVuZ2VzKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuY2hhbGxlbmdlcyA9IFtnZW5lcmF0ZUVuZGxlc3NDaGFsbGVuZ2UoMCldO1xuICAgIH1cblxuICAgIHRoaXMubG9hZFJlYWRpbmcoMCk7XG4gICAgdGhpcy5zeW5jSGFuZGxlKCk7XG4gIH1cblxuICBwcml2YXRlIGxvYWRSZWFkaW5nKGlkeDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5yZWFkaW5nSW5kZXggPSBpZHg7XG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ3NoaWZ0Jykge1xuICAgICAgdGhpcy5hY3RpdmVDaGFsbGVuZ2UgPSB0aGlzLmNoYWxsZW5nZXNbaWR4XTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5hY3RpdmVDaGFsbGVuZ2UgPSBnZW5lcmF0ZUVuZGxlc3NDaGFsbGVuZ2UoaWR4KTtcbiAgICB9XG5cbiAgICB0aGlzLnNsaWRlclZhbHVlID0gdGhpcy5hY3RpdmVDaGFsbGVuZ2Uuc3RhcnRTdGVwO1xuICAgIHRoaXMuZGlzcGxheVNsaWRlclZhbHVlID0gdGhpcy5hY3RpdmVDaGFsbGVuZ2Uuc3RhcnRTdGVwO1xuICAgIHRoaXMuaWRsZVNpbmNlTW92ZSA9IDA7XG4gICAgdGhpcy5yZWFkaW5nRWxhcHNlZCA9IDA7XG4gICAgdGhpcy5kcmlmdGluZyA9IGZhbHNlO1xuICAgIHRoaXMuc3VyZ2VBY3RpdmUgPSBmYWxzZTtcbiAgICB0aGlzLnN1cmdlVGltZXIgPSAwO1xuICAgIHRoaXMuc3VyZ2VJbnRlbnNpdHkgPSAwO1xuICAgIC8vIFN1cmdlcyBiZWdpbiBmcm9tIHJlYWRpbmcgNCBvbndhcmQgKGVhcmxpZXIgJiBmYXN0ZXIgaW4gRW5kbGVzcylcbiAgICBjb25zdCBhbGxvd1N1cmdlID0gdGhpcy5tb2RlID09PSAnZW5kbGVzcycgPyBpZHggPj0gMiA6IGlkeCA+PSAzO1xuICAgIHRoaXMuc3VyZ2VDb29sZG93biA9IGFsbG93U3VyZ2UgPyBNYXRoLm1heCgyLjYsIDUuMiAtIGlkeCAqIDAuMjIpIDogOTk5O1xuICAgIHRoaXMuc3luY0hhbmRsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRNdWx0aXBsaWVyKCk6IG51bWJlciB7XG4gICAgaWYgKHRoaXMuY29tYm8gPj0gNikgcmV0dXJuIDQ7XG4gICAgaWYgKHRoaXMuY29tYm8gPj0gNCkgcmV0dXJuIDM7XG4gICAgaWYgKHRoaXMuY29tYm8gPj0gMikgcmV0dXJuIDI7XG4gICAgcmV0dXJuIDE7XG4gIH1cblxuICBwcml2YXRlIHBvaW50ZXJUb1N0ZXAoY2xpZW50WDogbnVtYmVyKTogbnVtYmVyIHtcbiAgICBjb25zdCB7IHRyYWNrWDAsIHRyYWNrWDEgfSA9IHRoaXMubGF5b3V0O1xuICAgIGNvbnN0IG1pblMgPSB0aGlzLmFjdGl2ZUNoYWxsZW5nZS5taW5TdGVwO1xuICAgIGNvbnN0IG1heFMgPSB0aGlzLmFjdGl2ZUNoYWxsZW5nZS5tYXhTdGVwO1xuICAgIGNvbnN0IHQgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCAoY2xpZW50WCAtIHRyYWNrWDApIC8gTWF0aC5tYXgoMSwgdHJhY2tYMSAtIHRyYWNrWDApKSk7XG4gICAgcmV0dXJuIE1hdGgucm91bmQobWluUyArIHQgKiAobWF4UyAtIG1pblMpKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0U2xpZGVyU3RlcChzdGVwOiBudW1iZXIsIHBsYXlTb3VuZCA9IHRydWUpOiB2b2lkIHtcbiAgICBjb25zdCBtaW5TID0gdGhpcy5hY3RpdmVDaGFsbGVuZ2UubWluU3RlcDtcbiAgICBjb25zdCBtYXhTID0gdGhpcy5hY3RpdmVDaGFsbGVuZ2UubWF4U3RlcDtcbiAgICBjb25zdCBjbGFtcGVkID0gTWF0aC5tYXgobWluUywgTWF0aC5taW4obWF4UywgTWF0aC5yb3VuZChzdGVwKSkpO1xuICAgIGlmIChjbGFtcGVkICE9PSBNYXRoLnJvdW5kKHRoaXMuc2xpZGVyVmFsdWUpKSB7XG4gICAgICB0aGlzLnNsaWRlclZhbHVlID0gY2xhbXBlZDtcbiAgICAgIGlmIChwbGF5U291bmQpIHtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5U2xpZGVyVGljayhjbGFtcGVkIC0gbWluUywgbWF4UyAtIG1pblMpO1xuICAgICAgfVxuICAgICAgbmF2aWdhdG9yLnZpYnJhdGU/Lig4KTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zbGlkZXJWYWx1ZSA9IGNsYW1wZWQ7XG4gICAgfVxuICAgIHRoaXMuaWRsZVNpbmNlTW92ZSA9IDA7XG4gICAgdGhpcy5kcmlmdGluZyA9IGZhbHNlO1xuICAgIHRoaXMuc3luY0hhbmRsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBvblBvaW50ZXJEb3duID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4ge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgaWYgKGUucG9pbnRlclR5cGUgPT09ICd0b3VjaCcpIHRoaXMuaXNDb2Fyc2VQb2ludGVyID0gdHJ1ZTtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG5cbiAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgcHggPSBlLmNsaWVudFggLSByZWN0LmxlZnQ7XG4gICAgY29uc3QgcHkgPSBlLmNsaWVudFkgLSByZWN0LnRvcDtcblxuICAgIC8vIE11dGUgYnV0dG9uXG4gICAgaWYgKHBvaW50SW5SZWN0KHB4LCBweSwgdGhpcy5sYXlvdXQubXV0ZUJ0bikpIHtcbiAgICAgIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIFN0YWJpbGl6ZSBzdXJnZSBidXR0b25cbiAgICBpZiAodGhpcy5zdXJnZUFjdGl2ZSAmJiBwb2ludEluUmVjdChweCwgcHksIHRoaXMubGF5b3V0LnN0YWJpbGl6ZUJ0bikpIHtcbiAgICAgIHRoaXMuc3RhYmlsaXplU3VyZ2UoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBMb2NrIEluIGJ1dHRvblxuICAgIGlmICh0aGlzLmZlZWRiYWNrVGltZXIgPD0gMCAmJiBwb2ludEluUmVjdChweCwgcHksIHRoaXMubGF5b3V0LmxvY2tCdG4pKSB7XG4gICAgICB0aGlzLmxvY2tJbigpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIFNsaWRlciBiYXkgaW50ZXJhY3Rpb24gKGdlbmVyb3VzIHZlcnRpY2FsIGdyYWIgYXJlYSlcbiAgICBpZiAodGhpcy5mZWVkYmFja1RpbWVyIDw9IDAgJiYgcG9pbnRJblJlY3QocHgsIHB5LCB0aGlzLmxheW91dC5zbGlkZXJCYXkpKSB7XG4gICAgICB0aGlzLmlzRHJhZ2dpbmcgPSB0cnVlO1xuICAgICAgdGhpcy5hY3RpdmVQb2ludGVySWQgPSBlLnBvaW50ZXJJZDtcbiAgICAgIHRoaXMuc2V0U2xpZGVyU3RlcCh0aGlzLnBvaW50ZXJUb1N0ZXAocHgpLCB0cnVlKTtcbiAgICB9XG4gIH07XG5cbiAgcHJpdmF0ZSBvblBvaW50ZXJNb3ZlID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4ge1xuICAgIGlmICghdGhpcy5pc0RyYWdnaW5nIHx8IHRoaXMuYWN0aXZlUG9pbnRlcklkICE9PSBlLnBvaW50ZXJJZCkgcmV0dXJuO1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMuZmVlZGJhY2tUaW1lciA+IDApIHJldHVybjtcbiAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgcHggPSBlLmNsaWVudFggLSByZWN0LmxlZnQ7XG4gICAgdGhpcy5zZXRTbGlkZXJTdGVwKHRoaXMucG9pbnRlclRvU3RlcChweCksIHRydWUpO1xuICB9O1xuXG4gIHByaXZhdGUgb25Qb2ludGVyVXAgPSAoZTogUG9pbnRlckV2ZW50KTogdm9pZCA9PiB7XG4gICAgaWYgKHRoaXMuYWN0aXZlUG9pbnRlcklkID09PSBlLnBvaW50ZXJJZCkge1xuICAgICAgdGhpcy5pc0RyYWdnaW5nID0gZmFsc2U7XG4gICAgICB0aGlzLmFjdGl2ZVBvaW50ZXJJZCA9IG51bGw7XG4gICAgICB0aGlzLmlkbGVTaW5jZU1vdmUgPSAwO1xuICAgIH1cbiAgfTtcblxuICBwcml2YXRlIG9uS2V5RG93biA9IChlOiBLZXlib2FyZEV2ZW50KTogdm9pZCA9PiB7XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnICYmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSkge1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcblxuICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICBpZiAoZS5rZXkgPT09ICdBcnJvd1JpZ2h0JyB8fCBlLmtleSA9PT0gJ2QnIHx8IGUua2V5ID09PSAnRCcpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGlmICh0aGlzLmZlZWRiYWNrVGltZXIgPD0gMCkgdGhpcy5zZXRTbGlkZXJTdGVwKE1hdGgucm91bmQodGhpcy5zbGlkZXJWYWx1ZSkgKyAxLCB0cnVlKTtcbiAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnQXJyb3dMZWZ0JyB8fCBlLmtleSA9PT0gJ2EnIHx8IGUua2V5ID09PSAnQScpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGlmICh0aGlzLmZlZWRiYWNrVGltZXIgPD0gMCkgdGhpcy5zZXRTbGlkZXJTdGVwKE1hdGgucm91bmQodGhpcy5zbGlkZXJWYWx1ZSkgLSAxLCB0cnVlKTtcbiAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGlmICh0aGlzLmZlZWRiYWNrVGltZXIgPD0gMCkgdGhpcy5sb2NrSW4oKTtcbiAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAncycgfHwgZS5rZXkgPT09ICdTJyB8fCBlLmtleSA9PT0gJ1NoaWZ0Jykge1xuICAgICAgaWYgKHRoaXMuc3VyZ2VBY3RpdmUpIHRoaXMuc3RhYmlsaXplU3VyZ2UoKTtcbiAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnbScgfHwgZS5rZXkgPT09ICdNJykge1xuICAgICAgdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgfVxuICB9O1xuXG4gIHByaXZhdGUgcG9sbEdhbWVwYWQoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgIW5hdmlnYXRvci5nZXRHYW1lcGFkcykgcmV0dXJuO1xuICAgIGNvbnN0IHBhZHMgPSBuYXZpZ2F0b3IuZ2V0R2FtZXBhZHMoKTtcbiAgICBjb25zdCBwYWQgPSBwYWRzPy5bMF07XG4gICAgaWYgKCFwYWQpIHJldHVybjtcblxuICAgIGNvbnN0IGxlZnQgPSAocGFkLmF4ZXNbMF0gPz8gMCkgPCAtMC41IHx8IEJvb2xlYW4ocGFkLmJ1dHRvbnNbMTRdPy5wcmVzc2VkKTtcbiAgICBjb25zdCByaWdodCA9IChwYWQuYXhlc1swXSA/PyAwKSA+IDAuNSB8fCBCb29sZWFuKHBhZC5idXR0b25zWzE1XT8ucHJlc3NlZCk7XG4gICAgY29uc3QgYUJ0biA9IEJvb2xlYW4ocGFkLmJ1dHRvbnNbMF0/LnByZXNzZWQpO1xuICAgIGNvbnN0IHhCdG4gPSBCb29sZWFuKHBhZC5idXR0b25zWzJdPy5wcmVzc2VkKTtcblxuICAgIGlmIChsZWZ0ICYmICF0aGlzLnByZXZHcExlZnQgJiYgdGhpcy5mZWVkYmFja1RpbWVyIDw9IDApIHtcbiAgICAgIHRoaXMuc2V0U2xpZGVyU3RlcChNYXRoLnJvdW5kKHRoaXMuc2xpZGVyVmFsdWUpIC0gMSwgdHJ1ZSk7XG4gICAgfVxuICAgIGlmIChyaWdodCAmJiAhdGhpcy5wcmV2R3BSaWdodCAmJiB0aGlzLmZlZWRiYWNrVGltZXIgPD0gMCkge1xuICAgICAgdGhpcy5zZXRTbGlkZXJTdGVwKE1hdGgucm91bmQodGhpcy5zbGlkZXJWYWx1ZSkgKyAxLCB0cnVlKTtcbiAgICB9XG4gICAgaWYgKGFCdG4gJiYgIXRoaXMucHJldkdwQSAmJiB0aGlzLmZlZWRiYWNrVGltZXIgPD0gMCkge1xuICAgICAgdGhpcy5sb2NrSW4oKTtcbiAgICB9XG4gICAgaWYgKHhCdG4gJiYgIXRoaXMucHJldkdwWCAmJiB0aGlzLnN1cmdlQWN0aXZlKSB7XG4gICAgICB0aGlzLnN0YWJpbGl6ZVN1cmdlKCk7XG4gICAgfVxuXG4gICAgdGhpcy5wcmV2R3BMZWZ0ID0gbGVmdDtcbiAgICB0aGlzLnByZXZHcFJpZ2h0ID0gcmlnaHQ7XG4gICAgdGhpcy5wcmV2R3BBID0gYUJ0bjtcbiAgICB0aGlzLnByZXZHcFggPSB4QnRuO1xuICB9XG5cbiAgcHJpdmF0ZSBzcGF3blNwYXJrcyh4OiBudW1iZXIsIHk6IG51bWJlciwgY29sb3I6IHN0cmluZywgY291bnQ6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3QgYW5nID0gTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyO1xuICAgICAgY29uc3Qgc3BkID0gNjAgKyBNYXRoLnJhbmRvbSgpICogMTkwO1xuICAgICAgdGhpcy5zcGFya3MucHVzaCh7XG4gICAgICAgIHgsXG4gICAgICAgIHksXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmcpICogc3BkLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nKSAqIHNwZCxcbiAgICAgICAgY29sb3IsXG4gICAgICAgIHNpemU6IDIgKyBNYXRoLnJhbmRvbSgpICogMi44LFxuICAgICAgICBsaWZlOiAwLjM1ICsgTWF0aC5yYW5kb20oKSAqIDAuMyxcbiAgICAgICAgbWF4TGlmZTogMC42NSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYWRkUG9wdXAoeDogbnVtYmVyLCB5OiBudW1iZXIsIHRleHQ6IHN0cmluZywgY29sb3I6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMucG9wdXBzLnB1c2goe1xuICAgICAgeCxcbiAgICAgIHksXG4gICAgICB2eTogLTQ4LFxuICAgICAgdGV4dCxcbiAgICAgIGNvbG9yLFxuICAgICAgbGlmZTogMS4xNSxcbiAgICAgIG1heExpZmU6IDEuMTUsXG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgc3RhYmlsaXplU3VyZ2UoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnN1cmdlQWN0aXZlKSByZXR1cm47XG4gICAgdGhpcy5zdXJnZUFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMuc3VyZ2VUaW1lciA9IDA7XG4gICAgdGhpcy5zdXJnZUludGVuc2l0eSA9IDA7XG4gICAgdGhpcy5zdXJnZUNvb2xkb3duID0gNS41O1xuICAgIHRoaXMuc2NvcmUgKz0gNTA7XG4gICAgdGhpcy5hdWRpby5wbGF5U3RhYmlsaXplKCk7XG4gICAgbmF2aWdhdG9yLnZpYnJhdGU/LigxNSk7XG5cbiAgICBjb25zdCBjeCA9IHRoaXMubGF5b3V0LnN0YWJpbGl6ZUJ0bi54ICsgdGhpcy5sYXlvdXQuc3RhYmlsaXplQnRuLncgLyAyO1xuICAgIGNvbnN0IGN5ID0gdGhpcy5sYXlvdXQuc3RhYmlsaXplQnRuLnk7XG4gICAgdGhpcy5hZGRQb3B1cChjeCwgY3ksICcrNTAgRFAgU1RBQklMSVpFRCcsICcjMDBFNUZGJyk7XG4gICAgdGhpcy5zcGF3blNwYXJrcyhjeCwgY3kgKyAyMCwgJyMwMEU1RkYnLCAxNik7XG4gICAgdGhpcy5zeW5jSGFuZGxlKCk7XG4gIH1cblxuICBwdWJsaWMgbG9ja0luKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMuZmVlZGJhY2tUaW1lciA+IDApIHJldHVybjtcblxuICAgIGNvbnN0IGNob3NlbiA9IE1hdGgucm91bmQodGhpcy5zbGlkZXJWYWx1ZSk7XG4gICAgY29uc3QgdGFyZ2V0ID0gdGhpcy5hY3RpdmVDaGFsbGVuZ2UudGFyZ2V0U3RlcDtcbiAgICB0aGlzLmF0dGVtcHRlZENvdW50Kys7XG4gICAgdGhpcy5kcmlmdGluZyA9IGZhbHNlO1xuICAgIHRoaXMuc3VyZ2VBY3RpdmUgPSBmYWxzZTtcbiAgICB0aGlzLnN1cmdlSW50ZW5zaXR5ID0gMDtcblxuICAgIGNvbnN0IHRodW1iWCA9XG4gICAgICB0aGlzLmxheW91dC50cmFja1gwICtcbiAgICAgICgoY2hvc2VuIC0gdGhpcy5hY3RpdmVDaGFsbGVuZ2UubWluU3RlcCkgL1xuICAgICAgICBNYXRoLm1heCgxLCB0aGlzLmFjdGl2ZUNoYWxsZW5nZS5tYXhTdGVwIC0gdGhpcy5hY3RpdmVDaGFsbGVuZ2UubWluU3RlcCkpICpcbiAgICAgICAgKHRoaXMubGF5b3V0LnRyYWNrWDEgLSB0aGlzLmxheW91dC50cmFja1gwKTtcblxuICAgIGlmIChjaG9zZW4gPT09IHRhcmdldCkge1xuICAgICAgdGhpcy5jb3JyZWN0Q291bnQrKztcbiAgICAgIHRoaXMuY29tYm8rKztcbiAgICAgIGNvbnN0IG11bHQgPSB0aGlzLmdldE11bHRpcGxpZXIoKTtcbiAgICAgIGlmIChtdWx0ID4gdGhpcy5tYXhDb21ibykgdGhpcy5tYXhDb21ibyA9IG11bHQ7XG5cbiAgICAgIGNvbnN0IHNwZWVkQm9udXMgPSBNYXRoLm1heCgwLCBNYXRoLnJvdW5kKDUwIC0gdGhpcy5yZWFkaW5nRWxhcHNlZCAqIDUpKTtcbiAgICAgIGNvbnN0IGdhaW5lZCA9IDEwMCAqIG11bHQgKyBzcGVlZEJvbnVzO1xuICAgICAgdGhpcy5zY29yZSArPSBnYWluZWQ7XG5cbiAgICAgIHRoaXMuZmVlZGJhY2tDb3JyZWN0ID0gdHJ1ZTtcbiAgICAgIHRoaXMuZmVlZGJhY2tUZXh0ID0gYFx1MjcxMyBDQUxJQlJBVEVEISArJHtnYWluZWR9IERQJHttdWx0ID4gMSA/IGAgKCR7bXVsdH1cdTAwRDcgQ09NQk8pYCA6ICcnfWA7XG4gICAgICB0aGlzLmZlZWRiYWNrRXhwbGFpbiA9IHRoaXMuYWN0aXZlQ2hhbGxlbmdlLmV4cGxhbmF0aW9uO1xuICAgICAgdGhpcy5mZWVkYmFja1RpbWVyID0gMS4zNTtcblxuICAgICAgdGhpcy5hdWRpby5wbGF5U3VjY2VzcyhtdWx0KTtcbiAgICAgIG5hdmlnYXRvci52aWJyYXRlPy4oMTgpO1xuICAgICAgdGhpcy5hZGRQb3B1cCh0aHVtYlgsIHRoaXMubGF5b3V0LnRyYWNrWSAtIDI2LCBgKyR7Z2FpbmVkfSBEUGAsICcjMDBFNjc2Jyk7XG4gICAgICB0aGlzLnNwYXduU3BhcmtzKHRodW1iWCwgdGhpcy5sYXlvdXQudHJhY2tZLCBET01BSU5fTUVUQVt0aGlzLmFjdGl2ZUNoYWxsZW5nZS5kb21haW5dLmFjY2VudCwgMjIpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmNvbWJvID0gMDtcbiAgICAgIGlmICh0aGlzLm1vZGUgPT09ICdlbmRsZXNzJykge1xuICAgICAgICB0aGlzLmxpdmVzID0gTWF0aC5tYXgoMCwgdGhpcy5saXZlcyAtIDEpO1xuICAgICAgfVxuXG4gICAgICB0aGlzLmZlZWRiYWNrQ29ycmVjdCA9IGZhbHNlO1xuICAgICAgY29uc3QgbWV0YSA9IERPTUFJTl9NRVRBW3RoaXMuYWN0aXZlQ2hhbGxlbmdlLmRvbWFpbl07XG4gICAgICBjb25zdCB0YXJnZXRTdHIgPSB0aGlzLmFjdGl2ZUNoYWxsZW5nZS5pc1JhdGlvTW9kZSA/IGAxMF4ke3RhcmdldH1gIDogbWV0YS5mb3JtYXRTdGVwKHRhcmdldCk7XG4gICAgICB0aGlzLmZlZWRiYWNrVGV4dCA9IGBcdTI3MTUgTUlTTUFUQ0ggXHUyMDE0IFRBUkdFVCBXQVMgJHt0YXJnZXRTdHJ9YDtcbiAgICAgIHRoaXMuZmVlZGJhY2tFeHBsYWluID0gdGhpcy5hY3RpdmVDaGFsbGVuZ2UuZXhwbGFuYXRpb247XG4gICAgICB0aGlzLmZlZWRiYWNrVGltZXIgPSAxLjg1O1xuXG4gICAgICB0aGlzLnNoYWtlVGltZXIgPSAwLjI1O1xuICAgICAgdGhpcy5zaGFrZU1hZyA9IDY7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlFcnJvcigpO1xuICAgICAgbmF2aWdhdG9yLnZpYnJhdGU/LihbMjUsIDMwLCAyNV0pO1xuICAgICAgdGhpcy5hZGRQb3B1cCh0aHVtYlgsIHRoaXMubGF5b3V0LnRyYWNrWSAtIDI2LCAnTUlTQ0FMSUJSQVRFRCcsICcjRkY1MjUyJyk7XG4gICAgICB0aGlzLnNwYXduU3BhcmtzKHRodW1iWCwgdGhpcy5sYXlvdXQudHJhY2tZLCAnI0ZGNTI1MicsIDE0KTtcbiAgICB9XG5cbiAgICB0aGlzLnN5bmNIYW5kbGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZmluaXNoR2FtZSgpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgY29uc3QgYWNjdXJhY3kgPSB0aGlzLmF0dGVtcHRlZENvdW50ID4gMCA/IE1hdGgucm91bmQoKHRoaXMuY29ycmVjdENvdW50IC8gdGhpcy5hdHRlbXB0ZWRDb3VudCkgKiAxMDApIDogMDtcblxuICAgIGlmICh0aGlzLm1vZGUgPT09ICdzaGlmdCcgJiYgdGhpcy5zY29yZSA+IHRoaXMuYmVzdFNoaWZ0U2NvcmUpIHtcbiAgICAgIHRoaXMuYmVzdFNoaWZ0U2NvcmUgPSB0aGlzLnNjb3JlO1xuICAgICAgc2F2ZVN0YXRlKCdkZWNhZGVfc2NhbGVfbGFiX2Jlc3QnLCB7IHNoaWZ0OiB0aGlzLmJlc3RTaGlmdFNjb3JlLCBlbmRsZXNzOiB0aGlzLmJlc3RFbmRsZXNzU2NvcmUgfSk7XG4gICAgfSBlbHNlIGlmICh0aGlzLm1vZGUgPT09ICdlbmRsZXNzJyAmJiB0aGlzLnNjb3JlID4gdGhpcy5iZXN0RW5kbGVzc1Njb3JlKSB7XG4gICAgICB0aGlzLmJlc3RFbmRsZXNzU2NvcmUgPSB0aGlzLnNjb3JlO1xuICAgICAgc2F2ZVN0YXRlKCdkZWNhZGVfc2NhbGVfbGFiX2Jlc3QnLCB7IHNoaWZ0OiB0aGlzLmJlc3RTaGlmdFNjb3JlLCBlbmRsZXNzOiB0aGlzLmJlc3RFbmRsZXNzU2NvcmUgfSk7XG4gICAgfVxuXG4gICAgdGhpcy5zdGF0U2NvcmUudGV4dENvbnRlbnQgPSB0aGlzLnNjb3JlLnRvTG9jYWxlU3RyaW5nKCk7XG4gICAgdGhpcy5zdGF0QWNjdXJhY3kudGV4dENvbnRlbnQgPSBgJHthY2N1cmFjeX0lYDtcbiAgICB0aGlzLnN0YXRDb21iby50ZXh0Q29udGVudCA9IGAke3RoaXMubWF4Q29tYm99XHUwMEQ3YDtcblxuICAgIGNvbnN0IGJlc3RWYWwgPSB0aGlzLm1vZGUgPT09ICdzaGlmdCcgPyB0aGlzLmJlc3RTaGlmdFNjb3JlIDogdGhpcy5iZXN0RW5kbGVzc1Njb3JlO1xuICAgIHRoaXMuYmVzdFNjb3JlTGluZS50ZXh0Q29udGVudCA9IGBCZXN0ICR7dGhpcy5tb2RlID09PSAnc2hpZnQnID8gJ1NoaWZ0JyA6ICdFbmRsZXNzJ306ICR7YmVzdFZhbC50b0xvY2FsZVN0cmluZygpfSBEUGA7XG5cbiAgICBpZiAodGhpcy5tb2RlID09PSAnZW5kbGVzcycpIHtcbiAgICAgIHRoaXMuc3VtbWFyeUJhZGdlLmlubmVySFRNTCA9ICc8c3BhbiBjbGFzcz1cImRvdFwiPjwvc3Bhbj4gRU5ETEVTUyBTSElGVCBFTkRFRCc7XG4gICAgICB0aGlzLnN1bW1hcnlIZWFkaW5nLnRleHRDb250ZW50ID0gJ0NvbnNvbGUgT2ZmbGluZSc7XG4gICAgICB0aGlzLnN1bW1hcnlTdWIudGV4dENvbnRlbnQgPSBgQ29tcGxldGVkICR7dGhpcy5jb3JyZWN0Q291bnR9IGFjY3VyYXRlIGxvZ2FyaXRobWljIGNhbGlicmF0aW9ucy5gO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnN1bW1hcnlCYWRnZS5pbm5lckhUTUwgPSAnPHNwYW4gY2xhc3M9XCJkb3RcIj48L3NwYW4+IFNISUZUIENPTVBMRVRFJztcbiAgICAgIHRoaXMuc3VtbWFyeUhlYWRpbmcudGV4dENvbnRlbnQgPSBhY2N1cmFjeSA+PSA4MCA/ICdDaGllZiBBbmFseXN0IScgOiAnU2hpZnQgUmVwb3J0JztcbiAgICAgIHRoaXMuc3VtbWFyeVN1Yi50ZXh0Q29udGVudCA9ICdBbGwgQWNvdXN0aWNzLCBwSCwgYW5kIFJpY2h0ZXIgbXVsdGktb3JkZXIgc2Vuc29ycyBjYWxpYnJhdGVkLic7XG4gICAgfVxuXG4gICAgdGhpcy5zdW1tYXJ5T3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLnN5bmNIYW5kbGUoKTtcbiAgfVxuXG4gIHB1YmxpYyBzdGVwKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnRpbWUgKz0gZHQ7XG5cbiAgICAvLyBUaXRsZSBzY3JlZW4gYW1iaWVudCBsaXZlIGFuaW1hdGlvblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgICAgY29uc3QgZGVtb1NwYW4gPSB0aGlzLmFjdGl2ZUNoYWxsZW5nZS5tYXhTdGVwIC0gdGhpcy5hY3RpdmVDaGFsbGVuZ2UubWluU3RlcDtcbiAgICAgIHRoaXMuZGlzcGxheVNsaWRlclZhbHVlID0gKE1hdGguc2luKHRoaXMudGltZSAqIDAuNykgKiAwLjUgKyAwLjUpICogZGVtb1NwYW47XG4gICAgICB0aGlzLnNsaWRlclZhbHVlID0gTWF0aC5yb3VuZCh0aGlzLmRpc3BsYXlTbGlkZXJWYWx1ZSk7XG4gICAgICB0aGlzLnN5bmNIYW5kbGUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLnBhdXNlZCkgcmV0dXJuO1xuXG4gICAgdGhpcy5wb2xsR2FtZXBhZCgpO1xuXG4gICAgLy8gVXBkYXRlIHBhcnRpY2xlcyAmIHBvcHVwc1xuICAgIGZvciAobGV0IGkgPSB0aGlzLnNwYXJrcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcCA9IHRoaXMuc3BhcmtzW2ldO1xuICAgICAgcC54ICs9IHAudnggKiBkdDtcbiAgICAgIHAueSArPSBwLnZ5ICogZHQ7XG4gICAgICBwLnZ4ICo9IDAuOTQ7XG4gICAgICBwLnZ5ICo9IDAuOTQ7XG4gICAgICBwLmxpZmUgLT0gZHQ7XG4gICAgICBpZiAocC5saWZlIDw9IDApIHRoaXMuc3BhcmtzLnNwbGljZShpLCAxKTtcbiAgICB9XG4gICAgZm9yIChsZXQgaSA9IHRoaXMucG9wdXBzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwb3AgPSB0aGlzLnBvcHVwc1tpXTtcbiAgICAgIHBvcC55ICs9IHBvcC52eSAqIGR0O1xuICAgICAgcG9wLmxpZmUgLT0gZHQ7XG4gICAgICBpZiAocG9wLmxpZmUgPD0gMCkgdGhpcy5wb3B1cHMuc3BsaWNlKGksIDEpO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnNoYWtlVGltZXIgPiAwKSB7XG4gICAgICB0aGlzLnNoYWtlVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLnNoYWtlVGltZXIgLSBkdCk7XG4gICAgfVxuXG4gICAgLy8gU21vb3RoIHZpc3VhbCBpbnRlcnBvbGF0aW9uIHRvd2FyZCBzbGlkZXJWYWx1ZVxuICAgIHRoaXMuZGlzcGxheVNsaWRlclZhbHVlICs9ICh0aGlzLnNsaWRlclZhbHVlIC0gdGhpcy5kaXNwbGF5U2xpZGVyVmFsdWUpICogTWF0aC5taW4oMSwgZHQgKiAxOCk7XG5cbiAgICAvLyBGZWVkYmFjayBwaGFzZSBiZWZvcmUgYWR2YW5jaW5nIHRvIG5leHQgcmVhZGluZ1xuICAgIGlmICh0aGlzLmZlZWRiYWNrVGltZXIgPiAwKSB7XG4gICAgICB0aGlzLmZlZWRiYWNrVGltZXIgLT0gZHQ7XG4gICAgICBpZiAodGhpcy5mZWVkYmFja1RpbWVyIDw9IDApIHtcbiAgICAgICAgdGhpcy5mZWVkYmFja1RpbWVyID0gMDtcbiAgICAgICAgaWYgKHRoaXMubW9kZSA9PT0gJ2VuZGxlc3MnICYmIHRoaXMubGl2ZXMgPD0gMCkge1xuICAgICAgICAgIHRoaXMuZmluaXNoR2FtZSgpO1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBpZiAodGhpcy5tb2RlID09PSAnc2hpZnQnICYmIHRoaXMucmVhZGluZ0luZGV4ICsgMSA+PSB0aGlzLmNoYWxsZW5nZXMubGVuZ3RoKSB7XG4gICAgICAgICAgdGhpcy5maW5pc2hHYW1lKCk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMubG9hZFJlYWRpbmcodGhpcy5yZWFkaW5nSW5kZXggKyAxKTtcbiAgICAgIH1cbiAgICAgIHRoaXMuc3luY0hhbmRsZSgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIHRoaXMucmVhZGluZ0VsYXBzZWQgKz0gZHQ7XG5cbiAgICAvLyBEaWFsIFNsaXAgbWVjaGFuaWM6IGlmIHBsYXllciByZWxlYXNlcyBkaWFsIGFib3ZlIG1pblN0ZXAgYW5kIHdhaXRzID4gMS4zcywgZGlhbCBzbG93bHkgc2xpcHMgdG93YXJkIDBcbiAgICBpZiAoIXRoaXMuaXNEcmFnZ2luZyAmJiB0aGlzLnNsaWRlclZhbHVlID4gdGhpcy5hY3RpdmVDaGFsbGVuZ2UubWluU3RlcCkge1xuICAgICAgdGhpcy5pZGxlU2luY2VNb3ZlICs9IGR0O1xuICAgICAgY29uc3QgZ3JhY2UgPSBNYXRoLm1heCgwLjg1LCAxLjQ1IC0gdGhpcy5yZWFkaW5nSW5kZXggKiAwLjA0KTtcbiAgICAgIGlmICh0aGlzLmlkbGVTaW5jZU1vdmUgPiBncmFjZSkge1xuICAgICAgICB0aGlzLmRyaWZ0aW5nID0gdHJ1ZTtcbiAgICAgICAgY29uc3Qgc2xpcFJhdGUgPSAwLjU1ICsgTWF0aC5taW4oMC44NSwgdGhpcy5yZWFkaW5nSW5kZXggKiAwLjA2KTsgLy8gc3RlcHMgcGVyIHNlY29uZFxuICAgICAgICB0aGlzLnNsaWRlclZhbHVlID0gTWF0aC5tYXgodGhpcy5hY3RpdmVDaGFsbGVuZ2UubWluU3RlcCwgdGhpcy5zbGlkZXJWYWx1ZSAtIHNsaXBSYXRlICogZHQpO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlEcmlmdFB1bHNlKCk7XG4gICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZHJpZnRpbmcgPSBmYWxzZTtcbiAgICB9XG5cbiAgICAvLyBQb3dlciBTdXJnZSBtZWNoYW5pY1xuICAgIGlmICh0aGlzLnN1cmdlQWN0aXZlKSB7XG4gICAgICB0aGlzLnN1cmdlVGltZXIgLT0gZHQ7XG4gICAgICB0aGlzLnN1cmdlSW50ZW5zaXR5ID0gTWF0aC5taW4oMSwgdGhpcy5zdXJnZVRpbWVyIC8gMC40KTtcbiAgICAgIGlmICh0aGlzLnN1cmdlVGltZXIgPD0gMCkge1xuICAgICAgICB0aGlzLnN1cmdlQWN0aXZlID0gZmFsc2U7XG4gICAgICAgIHRoaXMuc3VyZ2VJbnRlbnNpdHkgPSAwO1xuICAgICAgICB0aGlzLnN1cmdlQ29vbGRvd24gPSBNYXRoLm1heCgzLjUsIDYuMiAtIHRoaXMucmVhZGluZ0luZGV4ICogMC4yKTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zdXJnZUNvb2xkb3duIC09IGR0O1xuICAgICAgaWYgKHRoaXMuc3VyZ2VDb29sZG93biA8PSAwKSB7XG4gICAgICAgIHRoaXMuc3VyZ2VBY3RpdmUgPSB0cnVlO1xuICAgICAgICB0aGlzLnN1cmdlVGltZXIgPSAyLjY7XG4gICAgICAgIHRoaXMuc3VyZ2VJbnRlbnNpdHkgPSAxO1xuICAgICAgICB0aGlzLnNoYWtlVGltZXIgPSAwLjIyO1xuICAgICAgICB0aGlzLnNoYWtlTWFnID0gNDtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5UG93ZXJTdXJnZSgpO1xuICAgICAgICB0aGlzLnNwYXduU3BhcmtzKFxuICAgICAgICAgIHRoaXMubGF5b3V0LnByb21wdEJheS54ICsgdGhpcy5sYXlvdXQucHJvbXB0QmF5LncgKiAwLjUsXG4gICAgICAgICAgdGhpcy5sYXlvdXQucHJvbXB0QmF5LnkgKyB0aGlzLmxheW91dC5wcm9tcHRCYXkuaCAtIDI0LFxuICAgICAgICAgICcjRkY0MDgxJyxcbiAgICAgICAgICAxOFxuICAgICAgICApO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMuc3luY0hhbmRsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXIoKTogdm9pZCB7XG4gICAgY29uc3Qgc2hha2VPZmZzZXQgPVxuICAgICAgdGhpcy5zaGFrZVRpbWVyID4gMFxuICAgICAgICA/IHtcbiAgICAgICAgICAgIHg6IChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogdGhpcy5zaGFrZU1hZyAqICh0aGlzLnNoYWtlVGltZXIgLyAwLjI1KSxcbiAgICAgICAgICAgIHk6IChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogdGhpcy5zaGFrZU1hZyAqICh0aGlzLnNoYWtlVGltZXIgLyAwLjI1KSxcbiAgICAgICAgICB9XG4gICAgICAgIDogeyB4OiAwLCB5OiAwIH07XG5cbiAgICByZW5kZXJDb25zb2xlKHRoaXMuY3R4LCB0aGlzLmxheW91dCwgdGhpcy5hc3NldHMsIHtcbiAgICAgIHRpbWU6IHRoaXMudGltZSxcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBtb2RlOiB0aGlzLm1vZGUsXG4gICAgICBzY29yZTogdGhpcy5zY29yZSxcbiAgICAgIGxpdmVzOiB0aGlzLmxpdmVzLFxuICAgICAgY29tYm86IHRoaXMuY29tYm8sXG4gICAgICBtdWx0aXBsaWVyOiB0aGlzLmdldE11bHRpcGxpZXIoKSxcbiAgICAgIHJlYWRpbmdJbmRleDogdGhpcy5yZWFkaW5nSW5kZXgsXG4gICAgICB0b3RhbFJlYWRpbmdzOiB0aGlzLmNoYWxsZW5nZXMubGVuZ3RoLFxuICAgICAgY2hhbGxlbmdlOiB0aGlzLmFjdGl2ZUNoYWxsZW5nZSxcbiAgICAgIHNsaWRlclZhbHVlOiB0aGlzLnNsaWRlclZhbHVlLFxuICAgICAgZGlzcGxheVNsaWRlclZhbHVlOiB0aGlzLmRpc3BsYXlTbGlkZXJWYWx1ZSxcbiAgICAgIGlzRHJhZ2dpbmc6IHRoaXMuaXNEcmFnZ2luZyxcbiAgICAgIGRyaWZ0aW5nOiB0aGlzLmRyaWZ0aW5nLFxuICAgICAgZHJpZnRQcm9ncmVzczogdGhpcy5kcmlmdGluZyA/IDEgOiAwLFxuICAgICAgc3VyZ2VBY3RpdmU6IHRoaXMuc3VyZ2VBY3RpdmUsXG4gICAgICBzdXJnZUludGVuc2l0eTogdGhpcy5zdXJnZUludGVuc2l0eSxcbiAgICAgIHN1cmdlVGltZUxlZnQ6IHRoaXMuc3VyZ2VUaW1lcixcbiAgICAgIGZlZWRiYWNrVGltZXI6IHRoaXMuZmVlZGJhY2tUaW1lcixcbiAgICAgIGZlZWRiYWNrQ29ycmVjdDogdGhpcy5mZWVkYmFja0NvcnJlY3QsXG4gICAgICBmZWVkYmFja1RleHQ6IHRoaXMuZmVlZGJhY2tUZXh0LFxuICAgICAgZmVlZGJhY2tFeHBsYWluOiB0aGlzLmZlZWRiYWNrRXhwbGFpbixcbiAgICAgIG11dGVkOiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKSxcbiAgICAgIGlzQ29hcnNlUG9pbnRlcjogdGhpcy5pc0NvYXJzZVBvaW50ZXIsXG4gICAgICBwb3B1cHM6IHRoaXMucG9wdXBzLFxuICAgICAgc3BhcmtzOiB0aGlzLnNwYXJrcyxcbiAgICAgIHNoYWtlT2Zmc2V0LFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBsb29wID0gKG5vdzogbnVtYmVyKTogdm9pZCA9PiB7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjA1LCBNYXRoLm1heCgwLjAwMSwgKG5vdyAtIHRoaXMubGFzdFJhZlRpbWUpIC8gMTAwMCkpO1xuICAgIHRoaXMubGFzdFJhZlRpbWUgPSBub3c7XG4gICAgdGhpcy5zdGVwKGR0KTtcbiAgICB0aGlzLnJlbmRlcigpO1xuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aGlzLmxvb3ApO1xuICB9O1xuXG4gIHByaXZhdGUgZXhwb3NlSGFuZGxlKCk6IHZvaWQge1xuICAgIHdpbmRvdy5nYW1lID0ge1xuICAgICAgc3RhdGU6IHtcbiAgICAgICAgc2NyZWVuOiB0aGlzLnNjcmVlbixcbiAgICAgICAgbW9kZTogdGhpcy5tb2RlLFxuICAgICAgICBzY29yZTogdGhpcy5zY29yZSxcbiAgICAgICAgbGl2ZXM6IHRoaXMubGl2ZXMsXG4gICAgICAgIGNvbWJvOiB0aGlzLmNvbWJvLFxuICAgICAgICBtdWx0aXBsaWVyOiB0aGlzLmdldE11bHRpcGxpZXIoKSxcbiAgICAgICAgbWF4Q29tYm86IHRoaXMubWF4Q29tYm8sXG4gICAgICAgIHJlYWRpbmdJbmRleDogdGhpcy5yZWFkaW5nSW5kZXgsXG4gICAgICAgIHRvdGFsUmVhZGluZ3M6IHRoaXMuY2hhbGxlbmdlcy5sZW5ndGgsXG4gICAgICAgIGNvcnJlY3RDb3VudDogdGhpcy5jb3JyZWN0Q291bnQsXG4gICAgICAgIGF0dGVtcHRlZENvdW50OiB0aGlzLmF0dGVtcHRlZENvdW50LFxuICAgICAgICBzbGlkZXJWYWx1ZTogdGhpcy5zbGlkZXJWYWx1ZSxcbiAgICAgICAgdGFyZ2V0U3RlcDogdGhpcy5hY3RpdmVDaGFsbGVuZ2UudGFyZ2V0U3RlcCxcbiAgICAgICAgZG9tYWluOiB0aGlzLmFjdGl2ZUNoYWxsZW5nZS5kb21haW4sXG4gICAgICAgIHN1cmdlQWN0aXZlOiB0aGlzLnN1cmdlQWN0aXZlLFxuICAgICAgICBkcmlmdGluZzogdGhpcy5kcmlmdGluZyxcbiAgICAgICAgcGxheWVyOiB7IHg6IDAsIHk6IDAsIHNsaWRlclN0ZXA6IE1hdGgucm91bmQodGhpcy5zbGlkZXJWYWx1ZSkgfSxcbiAgICAgIH0sXG4gICAgICBzaW06IChzZWNvbmRzOiBudW1iZXIpID0+IHtcbiAgICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLmNlaWwoc2Vjb25kcyAqIDYwKSk7XG4gICAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgICB0aGlzLnN0ZXAoZHQpO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMucmVuZGVyKCk7XG4gICAgICB9LFxuICAgICAgcGF1c2U6ICgpID0+IHtcbiAgICAgICAgdGhpcy5wYXVzZWQgPSB0cnVlO1xuICAgICAgfSxcbiAgICAgIHJlc3VtZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgfSxcbiAgICAgIHNldFNsaWRlcjogKHN0ZXA6IG51bWJlcikgPT4ge1xuICAgICAgICB0aGlzLnNldFNsaWRlclN0ZXAoc3RlcCwgZmFsc2UpO1xuICAgICAgICB0aGlzLmRpc3BsYXlTbGlkZXJWYWx1ZSA9IHRoaXMuc2xpZGVyVmFsdWU7XG4gICAgICAgIHRoaXMucmVuZGVyKCk7XG4gICAgICB9LFxuICAgICAgbG9ja0luOiAoKSA9PiB7XG4gICAgICAgIHRoaXMubG9ja0luKCk7XG4gICAgICAgIHRoaXMucmVuZGVyKCk7XG4gICAgICB9LFxuICAgICAgc3RhYmlsaXplOiAoKSA9PiB7XG4gICAgICAgIHRoaXMuc3RhYmlsaXplU3VyZ2UoKTtcbiAgICAgICAgdGhpcy5yZW5kZXIoKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgc3luY0hhbmRsZSgpOiB2b2lkIHtcbiAgICBpZiAoIXdpbmRvdy5nYW1lKSByZXR1cm47XG4gICAgY29uc3QgcyA9IHdpbmRvdy5nYW1lLnN0YXRlO1xuICAgIHMuc2NyZWVuID0gdGhpcy5zY3JlZW47XG4gICAgcy5tb2RlID0gdGhpcy5tb2RlO1xuICAgIHMuc2NvcmUgPSB0aGlzLnNjb3JlO1xuICAgIHMubGl2ZXMgPSB0aGlzLmxpdmVzO1xuICAgIHMuY29tYm8gPSB0aGlzLmNvbWJvO1xuICAgIHMubXVsdGlwbGllciA9IHRoaXMuZ2V0TXVsdGlwbGllcigpO1xuICAgIHMubWF4Q29tYm8gPSB0aGlzLm1heENvbWJvO1xuICAgIHMucmVhZGluZ0luZGV4ID0gdGhpcy5yZWFkaW5nSW5kZXg7XG4gICAgcy50b3RhbFJlYWRpbmdzID0gdGhpcy5jaGFsbGVuZ2VzLmxlbmd0aDtcbiAgICBzLmNvcnJlY3RDb3VudCA9IHRoaXMuY29ycmVjdENvdW50O1xuICAgIHMuYXR0ZW1wdGVkQ291bnQgPSB0aGlzLmF0dGVtcHRlZENvdW50O1xuICAgIHMuc2xpZGVyVmFsdWUgPSBOdW1iZXIodGhpcy5zbGlkZXJWYWx1ZS50b0ZpeGVkKDIpKTtcbiAgICBzLnRhcmdldFN0ZXAgPSB0aGlzLmFjdGl2ZUNoYWxsZW5nZS50YXJnZXRTdGVwO1xuICAgIHMuZG9tYWluID0gdGhpcy5hY3RpdmVDaGFsbGVuZ2UuZG9tYWluO1xuICAgIHMuc3VyZ2VBY3RpdmUgPSB0aGlzLnN1cmdlQWN0aXZlO1xuICAgIHMuZHJpZnRpbmcgPSB0aGlzLmRyaWZ0aW5nO1xuICAgIHMucGxheWVyLnNsaWRlclN0ZXAgPSBNYXRoLnJvdW5kKHRoaXMuc2xpZGVyVmFsdWUpO1xuICAgIGNvbnN0IHNwYW4gPSBNYXRoLm1heCgxLCB0aGlzLmFjdGl2ZUNoYWxsZW5nZS5tYXhTdGVwIC0gdGhpcy5hY3RpdmVDaGFsbGVuZ2UubWluU3RlcCk7XG4gICAgcy5wbGF5ZXIueCA9IE1hdGgucm91bmQoXG4gICAgICB0aGlzLmxheW91dC50cmFja1gwICtcbiAgICAgICAgKCh0aGlzLmRpc3BsYXlTbGlkZXJWYWx1ZSAtIHRoaXMuYWN0aXZlQ2hhbGxlbmdlLm1pblN0ZXApIC8gc3BhbikgKlxuICAgICAgICAgICh0aGlzLmxheW91dC50cmFja1gxIC0gdGhpcy5sYXlvdXQudHJhY2tYMClcbiAgICApO1xuICAgIHMucGxheWVyLnkgPSBNYXRoLnJvdW5kKHRoaXMubGF5b3V0LnRyYWNrWSk7XG4gIH1cbn1cblxubmV3IERlY2FkZVNjYWxlTGFiR2FtZSgpO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7QUE0REEsTUFBTSwwQkFBMEI7QUFHaEMsTUFBTSxtQkFBbUIsb0JBQUksUUFBMkI7QUFFeEQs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S0FBSztBQUM5QixpQkFBSyxLQUFLLEVBQUU7QUFBQSxVQUNkO0FBQ0EsZUFBSyxPQUFPO0FBQUEsUUFDZDtBQUFBLFFBQ0EsT0FBTyxNQUFNO0FBQ1gsZUFBSyxTQUFTO0FBQUEsUUFDaEI7QUFBQSxRQUNBLFFBQVEsTUFBTTtBQUNaLGVBQUssU0FBUztBQUFBLFFBQ2hCO0FBQUEsUUFDQSxXQUFXLENBQUMsU0FBaUI7QUFDM0IsZUFBSyxjQUFjLE1BQU0sS0FBSztBQUM5QixlQUFLLHFCQUFxQixLQUFLO0FBQy9CLGVBQUssT0FBTztBQUFBLFFBQ2Q7QUFBQSxRQUNBLFFBQVEsTUFBTTtBQUNaLGVBQUssT0FBTztBQUNaLGVBQUssT0FBTztBQUFBLFFBQ2Q7QUFBQSxRQUNBLFdBQVcsTUFBTTtBQUNmLGVBQUssZUFBZTtBQUNwQixlQUFLLE9BQU87QUFBQSxRQUNkO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFBQSxJQUVRLGFBQW1CO0FBQ3pCLFVBQUksQ0FBQyxPQUFPLEtBQU07QUFDbEIsWUFBTSxJQUFJLE9BQU8sS0FBSztBQUN0QixRQUFFLFNBQVMsS0FBSztBQUNoQixRQUFFLE9BQU8sS0FBSztBQUNkLFFBQUUsUUFBUSxLQUFLO0FBQ2YsUUFBRSxRQUFRLEtBQUs7QUFDZixRQUFFLFFBQVEsS0FBSztBQUNmLFFBQUUsYUFBYSxLQUFLLGNBQWM7QUFDbEMsUUFBRSxXQUFXLEtBQUs7QUFDbEIsUUFBRSxlQUFlLEtBQUs7QUFDdEIsUUFBRSxnQkFBZ0IsS0FBSyxXQUFXO0FBQ2xDLFFBQUUsZUFBZSxLQUFLO0FBQ3RCLFFBQUUsaUJBQWlCLEtBQUs7QUFDeEIsUUFBRSxjQUFjLE9BQU8sS0FBSyxZQUFZLFFBQVEsQ0FBQyxDQUFDO0FBQ2xELFFBQUUsYUFBYSxLQUFLLGdCQUFnQjtBQUNwQyxRQUFFLFNBQVMsS0FBSyxnQkFBZ0I7QUFDaEMsUUFBRSxjQUFjLEtBQUs7QUFDckIsUUFBRSxXQUFXLEtBQUs7QUFDbEIsUUFBRSxPQUFPLGFBQWEsS0FBSyxNQUFNLEtBQUssV0FBVztBQUNqRCxZQUFNLE9BQU8sS0FBSyxJQUFJLEdBQUcsS0FBSyxnQkFBZ0IsVUFBVSxLQUFLLGdCQUFnQixPQUFPO0FBQ3BGLFFBQUUsT0FBTyxJQUFJLEtBQUs7QUFBQSxRQUNoQixLQUFLLE9BQU8sV0FDUixLQUFLLHFCQUFxQixLQUFLLGdCQUFnQixXQUFXLFFBQ3pELEtBQUssT0FBTyxVQUFVLEtBQUssT0FBTztBQUFBLE1BQ3pDO0FBQ0EsUUFBRSxPQUFPLElBQUksS0FBSyxNQUFNLEtBQUssT0FBTyxNQUFNO0FBQUEsSUFDNUM7QUFBQSxFQUNGO0FBRUEsTUFBSSxtQkFBbUI7IiwKICAibmFtZXMiOiBbInRhcmdldCIsICJkaWZmIl0KfQo=
