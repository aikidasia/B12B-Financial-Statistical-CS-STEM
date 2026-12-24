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
  var CHIME_SCALE = [
    293.66,
    // D4
    329.63,
    // E4
    369.99,
    // F#4
    440,
    // A4
    493.88,
    // B4
    587.33,
    // D5
    659.25,
    // E5
    739.99,
    // F#5
    880,
    // A5
    987.77,
    // B5
    1174.66,
    // D6
    1318.51,
    // E6
    1479.98
    // F#6
  ];
  var StudioAudio = class {
    manager;
    bgmLoaded = false;
    bgmStarted = false;
    unlocked = false;
    constructor() {
      this.manager = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.65,
        muteStorageKey: "infinite_mosaic_lab_muted",
        defaultSfxMinGapMs: 28
      });
    }
    async preload() {
      try {
        const res = await this.manager.load({
          studio_bgm: "assets/audio/studio_bgm.mp3"
        });
        this.bgmLoaded = res.loaded.includes("studio_bgm");
      } catch {
        this.bgmLoaded = false;
      }
    }
    unlockAndStartBgm() {
      if (!this.unlocked) {
        this.manager.unlock();
        this.unlocked = true;
      }
      if (!this.bgmStarted && this.bgmLoaded && !this.manager.isMuted()) {
        this.bgmStarted = true;
        this.manager.playBgm("studio_bgm", { loop: true, volume: 0.34, fadeMs: 900 });
      }
    }
    isMuted() {
      return this.manager.isMuted();
    }
    toggleMute() {
      this.manager.unlock();
      this.unlocked = true;
      const muted = this.manager.toggleMute();
      if (!muted && !this.bgmStarted && this.bgmLoaded) {
        this.bgmStarted = true;
        this.manager.playBgm("studio_bgm", { loop: true, volume: 0.34, fadeMs: 600 });
      }
      return muted;
    }
    playClick(high = false) {
      const ctx = this.manager.context;
      const dest = this.manager.sfxGain;
      if (!ctx || !dest || this.manager.isMuted()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(high ? 920 : 640, now);
      osc.frequency.exponentialRampToValueAtTime(high ? 520 : 340, now + 0.045);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(1e-4, now + 0.05);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.055);
    }
    playTileChime(termIndex, isNegative = false) {
      const ctx = this.manager.context;
      const dest = this.manager.sfxGain;
      if (!ctx || !dest || this.manager.isMuted()) return;
      const now = ctx.currentTime;
      const noteIdx = Math.min(CHIME_SCALE.length - 1, Math.max(0, termIndex - 1));
      const baseFreq = CHIME_SCALE[noteIdx] * (isNegative ? 0.94387 : 1);
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(baseFreq, now);
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(baseFreq * 2, now);
      const amp = Math.max(0.055, 0.16 - termIndex * 6e-3);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(1e-4, now + 0.36);
      const g2 = ctx.createGain();
      g2.gain.value = 0.22;
      osc1.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(dest);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.38);
      osc2.stop(now + 0.38);
    }
    playConvergeChord() {
      const ctx = this.manager.context;
      const dest = this.manager.sfxGain;
      if (!ctx || !dest || this.manager.isMuted()) return;
      const now = ctx.currentTime;
      const freqs = [293.66, 369.99, 440, 554.37, 659.25];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        const start = now + idx * 0.045;
        osc.frequency.setValueAtTime(f, start);
        gain.gain.setValueAtTime(1e-4, start);
        gain.gain.linearRampToValueAtTime(0.09, start + 0.04);
        gain.gain.exponentialRampToValueAtTime(1e-4, start + 1.25);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(start);
        osc.stop(start + 1.3);
      });
    }
    playExplosion() {
      const ctx = this.manager.context;
      const dest = this.manager.sfxGain;
      if (!ctx || !dest || this.manager.isMuted()) return;
      const now = ctx.currentTime;
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = "sawtooth";
      sub.frequency.setValueAtTime(115, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.65);
      const subFilter = ctx.createBiquadFilter();
      subFilter.type = "lowpass";
      subFilter.frequency.setValueAtTime(280, now);
      subGain.gain.setValueAtTime(0.28, now);
      subGain.gain.exponentialRampToValueAtTime(1e-4, now + 0.72);
      sub.connect(subFilter);
      subFilter.connect(subGain);
      subGain.connect(dest);
      sub.start(now);
      sub.stop(now + 0.75);
      const bufLen = Math.floor(ctx.sampleRate * 0.55);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.14));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.setValueAtTime(2200, now);
      band.Q.value = 1.4;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.26, now);
      nGain.gain.exponentialRampToValueAtTime(1e-4, now + 0.55);
      noise.connect(band);
      band.connect(nGain);
      nGain.connect(dest);
      noise.start(now);
      [1380, 1790, 2310, 995].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const t0 = now + i * 0.03;
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.78, t0 + 0.22);
        g.gain.setValueAtTime(0.075, t0);
        g.gain.exponentialRampToValueAtTime(1e-4, t0 + 0.25);
        osc.connect(g);
        g.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.26);
      });
    }
  };

  // src/challenges.ts
  var CHALLENGES = [
    {
      id: 1,
      title: "Classic Halving Mosaic",
      prompt: "Tile 1/2 + 1/4 + 1/8 + \u2026 to fill the entire 1\xD71 frame cleanly. Keep r = 0.50 and tune a\u2081 to reach S\u221E = 1.00.",
      targetLimit: 1,
      tolerance: 0.015,
      lockedR: 0.5,
      startA1: 0.25,
      startR: 0.5,
      preferredStyle: "squares",
      indexBase: 1
    },
    {
      id: 2,
      title: "Half-Frame Convergence",
      prompt: "Decode \u03A3(n=1\u2192\u221E) a\u2081\xB7(0.5)\u207F\u207B\xB9 so the mosaic halts exactly at the glowing limit line S\u221E = 0.50.",
      targetLimit: 0.5,
      tolerance: 0.015,
      lockedR: 0.5,
      startA1: 0.45,
      startR: 0.5,
      preferredStyle: "squares",
      indexBase: 1
    },
    {
      id: 3,
      title: "Tune the Common Ratio",
      prompt: "First term is locked at a\u2081 = 0.60. Tune common ratio r so the series converges cleanly to S\u221E = 0.75.",
      targetLimit: 0.75,
      tolerance: 0.015,
      lockedA1: 0.6,
      startA1: 0.6,
      startR: 0.5,
      preferredStyle: "squares",
      indexBase: 1
    },
    {
      id: 4,
      title: "Fractal Snowflake Bloom",
      prompt: "Switch to Snowflake crystals! Set a\u2081 and r so the recursive petals converge right onto the S\u221E = 0.80 limit ring.",
      targetLimit: 0.8,
      tolerance: 0.015,
      startA1: 0.2,
      startR: 0.4,
      preferredStyle: "snowflake",
      indexBase: 1
    },
    {
      id: 5,
      title: "Zero-Indexed Sigma",
      prompt: "Decode \u03A3(k=0\u2192\u221E) 0.25 \xB7 r\u1D4F = 1.00. Notice k=0 means the first term is a\u2081 = 0.25! Find r to fill the 1\xD71 frame.",
      targetLimit: 1,
      tolerance: 0.015,
      lockedA1: 0.25,
      startA1: 0.25,
      startR: 0.4,
      preferredStyle: "squares",
      indexBase: 0
    },
    {
      id: 6,
      title: "Tame the Divergent Grid",
      prompt: "WARNING: r = 1.10 diverges and will shatter the frame! Stabilize |r| < 1 and tune a\u2081 to converge at S\u221E = 0.60.",
      targetLimit: 0.6,
      tolerance: 0.015,
      startA1: 0.45,
      startR: 1.1,
      preferredStyle: "squares",
      indexBase: 1
    },
    {
      id: 7,
      title: "Alternating Convergence",
      prompt: "With negative ratio r = \u22120.50, partial sums oscillate around the limit! Tune a\u2081 so the series settles at S\u221E = 0.50.",
      targetLimit: 0.5,
      tolerance: 0.015,
      lockedR: -0.5,
      startA1: 0.45,
      startR: -0.5,
      preferredStyle: "squares",
      indexBase: 1
    },
    {
      id: 8,
      title: "Crystalline Snowflake Ratio",
      prompt: "First term is locked at a\u2081 = 0.30. Tune r so the infinite snowflake fills the exact 1\xD71 boundary (S\u221E = 1.00).",
      targetLimit: 1,
      tolerance: 0.015,
      lockedA1: 0.3,
      startA1: 0.3,
      startR: 0.35,
      preferredStyle: "snowflake",
      indexBase: 1
    },
    {
      id: 9,
      title: "Damped Oscillation",
      prompt: "Use a negative common ratio (r < 0) with a\u2081 = 0.90 so the alternating tiles converge precisely to S\u221E = 0.60.",
      targetLimit: 0.6,
      tolerance: 0.015,
      lockedA1: 0.9,
      startA1: 0.9,
      startR: -0.15,
      preferredStyle: "squares",
      indexBase: 1
    },
    {
      id: 10,
      title: "Precision Asymptote",
      prompt: "Free tuning: Choose any convergent pair (a\u2081, r) with |r| < 1 that lands cleanly on S\u221E = 0.70 without overshooting.",
      targetLimit: 0.7,
      tolerance: 0.015,
      startA1: 0.2,
      startR: 0.2,
      preferredStyle: "squares",
      indexBase: 1
    },
    {
      id: 11,
      title: "High-Ratio Snowflake",
      prompt: "High ratios converge slowly! Lock a\u2081 = 0.20 and find r so the infinite snowflake converges to S\u221E = 1.00.",
      targetLimit: 1,
      tolerance: 0.015,
      lockedA1: 0.2,
      startA1: 0.2,
      startR: 0.5,
      preferredStyle: "snowflake",
      indexBase: 1
    },
    {
      id: 12,
      title: "Master Geometer Finale",
      prompt: "Starts divergent at r = 1.15! Rescue the mosaic and hit S\u221E = 0.80 with precision.",
      targetLimit: 0.8,
      tolerance: 0.015,
      startA1: 0.4,
      startR: 1.15,
      preferredStyle: "snowflake",
      indexBase: 1
    }
  ];
  var ENDLESS_TARGETS = [
    { a1: 0.45, r: 0.25, target: 0.6 },
    { a1: 0.35, r: 0.5, target: 0.7 },
    { a1: 0.6, r: 0.2, target: 0.75 },
    { a1: 0.4, r: 0.5, target: 0.8 },
    { a1: 0.45, r: 0.5, target: 0.9 },
    { a1: 0.3, r: 0.7, target: 1 },
    { a1: 0.75, r: -0.5, target: 0.5 },
    { a1: 0.9, r: -0.5, target: 0.6 }
  ];
  function getChallenge(index) {
    if (index < CHALLENGES.length) {
      return CHALLENGES[index];
    }
    const spec = ENDLESS_TARGETS[index % ENDLESS_TARGETS.length];
    const lockA1 = index % 2 === 0;
    return {
      id: index + 1,
      title: `Master Series #${index + 1}`,
      prompt: lockA1 ? `First term is locked at a\u2081 = ${spec.a1.toFixed(2)}. Tune r to converge cleanly at S\u221E = ${spec.target.toFixed(2)}.` : `Common ratio is locked at r = ${spec.r.toFixed(2)}. Tune a\u2081 to converge cleanly at S\u221E = ${spec.target.toFixed(2)}.`,
      targetLimit: spec.target,
      tolerance: 0.015,
      lockedA1: lockA1 ? spec.a1 : void 0,
      lockedR: lockA1 ? void 0 : spec.r,
      startA1: lockA1 ? spec.a1 : 0.25,
      startR: lockA1 ? 0.35 : spec.r,
      preferredStyle: index % 3 === 0 ? "snowflake" : "squares",
      indexBase: 1
    };
  }

  // src/math.ts
  var JEWEL_PALETTE = [
    { fill: "#2c8cff", accent: "#80c8ff" },
    // Sapphire
    { fill: "#22c997", accent: "#7cf5cd" },
    // Emerald
    { fill: "#8e63ff", accent: "#c9b0ff" },
    // Amethyst
    { fill: "#e5a93c", accent: "#ffe18c" },
    // Amber Gold
    { fill: "#20bfd8", accent: "#85f0ff" },
    // Turquoise
    { fill: "#e85d88", accent: "#ffa3bf" },
    // Ruby Rose
    { fill: "#4f7cff", accent: "#9cb8ff" },
    // Cobalt
    { fill: "#4bd46b", accent: "#a2f5b4" }
    // Jade
  ];
  var KNOWN_FRACTIONS = [
    [0.03125, "1/32"],
    [0.05, "1/20"],
    [0.0625, "1/16"],
    [0.1, "1/10"],
    [0.125, "1/8"],
    [0.15, "3/20"],
    [0.2, "1/5"],
    [0.25, "1/4"],
    [0.3, "3/10"],
    [0.3333, "1/3"],
    [0.35, "7/20"],
    [0.4, "2/5"],
    [0.45, "9/20"],
    [0.5, "1/2"],
    [0.55, "11/20"],
    [0.6, "3/5"],
    [0.65, "13/20"],
    [0.6667, "2/3"],
    [0.7, "7/10"],
    [0.75, "3/4"],
    [0.8, "4/5"],
    [0.85, "17/20"],
    [0.9, "9/10"],
    [0.95, "19/20"],
    [1, "1"],
    [1.05, "21/20"],
    [1.1, "11/10"],
    [1.2, "6/5"],
    [1.25, "5/4"]
  ];
  function formatFraction(val) {
    const sign = val < -1e-6 ? "\u2212" : "";
    const abs = Math.abs(val);
    for (const [num, label] of KNOWN_FRACTIONS) {
      if (Math.abs(abs - num) < 25e-4) {
        return `${sign}${label}`;
      }
    }
    return `${sign}${abs.toFixed(2)}`;
  }
  function formatValueWithFraction(val) {
    const clean = Math.abs(val) < 1e-6 ? 0 : val;
    const dec = clean.toFixed(2);
    const frac = formatFraction(clean);
    if (frac.includes("/")) {
      return `${dec} (${frac})`;
    }
    return dec;
  }
  function computeLimit(a1, r) {
    if (Math.abs(r) >= 1 - 1e-9) return null;
    return a1 / (1 - r);
  }
  function classifySeries(a1, r) {
    if (Math.abs(r) >= 1 - 1e-9) return "diverges";
    const limit = a1 / (1 - r);
    if (limit > 1.005 || limit < -5e-3) return "overflow";
    if (a1 > 1.005) return "overflow";
    return "converges";
  }
  function computeTerms(a1, r, count) {
    const terms = [];
    let sum = 0;
    for (let i = 1; i <= count; i++) {
      const val = a1 * Math.pow(r, i - 1);
      sum += val;
      terms.push({ index: i, value: val, partialSum: sum });
    }
    return terms;
  }
  function buildSquareTiles(a1, r, count) {
    const terms = computeTerms(a1, r, count);
    const status = classifySeries(a1, r);
    const tiles = [];
    if (status === "converges" && r >= 0) {
      const limit = Math.max(1e-3, a1 / (1 - r));
      let rx = 0;
      let ry = 0;
      let rw = limit;
      let rh = 1;
      for (let i = 0; i < terms.length; i++) {
        const t = terms[i];
        const pal = JEWEL_PALETTE[i % JEWEL_PALETTE.length];
        const sliceFrac = 1 - r;
        let tx;
        let ty;
        let tw;
        let th;
        const cutVertical = i === 0 ? true : rw >= rh;
        if (cutVertical) {
          tx = rx;
          ty = ry;
          tw = rw * sliceFrac;
          th = rh;
          rx += tw;
          rw -= tw;
        } else {
          tx = rx;
          ty = ry;
          tw = rw;
          th = rh * sliceFrac;
          ry += th;
          rh -= th;
        }
        tiles.push({
          index: t.index,
          x: tx,
          y: ty,
          w: Math.max(0, tw),
          h: Math.max(0, th),
          value: t.value,
          partialSum: t.partialSum,
          isNegative: false,
          overflowed: false,
          color: pal.fill,
          accent: pal.accent
        });
      }
      return tiles;
    }
    if (status === "converges" && r < 0) {
      let cursor2 = 0;
      const bandCount = Math.min(terms.length, 10);
      for (let i = 0; i < terms.length; i++) {
        const t = terms[i];
        const isNeg = t.value < 0;
        const nextCursor = cursor2 + t.value;
        const left = Math.min(cursor2, nextCursor);
        const width = Math.abs(t.value);
        const bandY = i < bandCount ? i / bandCount * 0.88 + 0.06 : 0.45;
        const bandH = i < bandCount ? Math.max(0.06, 0.84 / bandCount) : 0.08;
        const pal = isNeg ? { fill: "#e85d88", accent: "#ff9eb8" } : JEWEL_PALETTE[Math.floor(i / 2) % JEWEL_PALETTE.length];
        tiles.push({
          index: t.index,
          x: left,
          y: bandY,
          w: width,
          h: bandH,
          value: t.value,
          partialSum: t.partialSum,
          isNegative: isNeg,
          overflowed: nextCursor > 1.005 || nextCursor < -5e-3,
          color: pal.fill,
          accent: pal.accent
        });
        cursor2 = nextCursor;
      }
      return tiles;
    }
    let cursor = 0;
    for (let i = 0; i < terms.length; i++) {
      const t = terms[i];
      const isNeg = t.value < 0;
      const width = Math.min(Math.abs(t.value), 1.4);
      const startX = isNeg ? cursor - width : cursor;
      const nextCursor = cursor + t.value;
      const pal = JEWEL_PALETTE[i % JEWEL_PALETTE.length];
      const overflowed = nextCursor > 1.005 || startX < -5e-3 || Math.abs(r) >= 1;
      const inset = overflowed ? Math.min(0.18, i * 0.018) : 0;
      tiles.push({
        index: t.index,
        x: startX,
        y: inset * 0.5,
        w: width,
        h: Math.max(0.25, 1 - inset),
        value: t.value,
        partialSum: t.partialSum,
        isNegative: isNeg,
        overflowed,
        color: overflowed ? "#ff4d6d" : pal.fill,
        accent: overflowed ? "#ffd166" : pal.accent
      });
      cursor = nextCursor;
      if (Math.abs(cursor) > 2.4) break;
    }
    return tiles;
  }
  function buildSnowflakeLayers(a1, r, count) {
    const terms = computeTerms(a1, r, count);
    const layers = [];
    for (let i = 0; i < terms.length; i++) {
      const t = terms[i];
      const pal = JEWEL_PALETTE[i % JEWEL_PALETTE.length];
      const clampedSum = Math.max(0.02, Math.abs(t.partialSum));
      const radius = Math.sqrt(clampedSum);
      const overflowed = t.partialSum > 1.005 || Math.abs(r) >= 1;
      layers.push({
        index: t.index,
        radius,
        value: t.value,
        partialSum: t.partialSum,
        isNegative: t.value < 0,
        overflowed,
        petals: 6 * Math.min(4, 1 + Math.floor(i / 2)),
        rotation: i * Math.PI / 6,
        color: overflowed ? "#ff4d6d" : pal.fill,
        accent: overflowed ? "#ffd166" : pal.accent
      });
    }
    return layers;
  }

  // src/renderer.ts
  var StudioRenderer = class {
    canvas;
    ctx;
    bgImg;
    bgReady = false;
    width = 800;
    height = 600;
    dpr = 1;
    layout = { x: 100, y: 80, size: 400, meterY: 500, meterH: 22 };
    cachedTiles = [];
    cachedLayers = [];
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not initialize 2D canvas context");
      this.ctx = ctx;
      this.bgImg = new Image();
      this.bgImg.onload = () => {
        this.bgReady = true;
      };
      this.bgImg.src = "assets/bg_studio.png";
    }
    resize() {
      const rect = this.canvas.parentElement?.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect?.width ?? window.innerWidth));
      const h = Math.max(240, Math.floor(rect?.height ?? window.innerHeight));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = w;
      this.height = h;
      this.canvas.width = Math.floor(w * this.dpr);
      this.canvas.height = Math.floor(h * this.dpr);
      this.computeLayout();
    }
    computeLayout() {
      const topSafe = this.height < 450 ? 60 : 66;
      const bottomSafe = this.height < 450 ? 54 : 82;
      const sidePad = this.width < 520 ? 26 : 48;
      const availW = Math.max(140, this.width - sidePad * 2);
      const availH = Math.max(140, this.height - topSafe - bottomSafe);
      const size = Math.floor(Math.min(availW, availH, 540));
      const x = Math.floor((this.width - size) * 0.5);
      const y = Math.floor(topSafe + (availH - size) * 0.44);
      const meterH = this.height < 450 ? 16 : 20;
      const meterY = y + size + (this.height < 450 ? 22 : 30);
      this.layout = { x, y, size, meterY, meterH };
    }
    getFrameLayout() {
      return this.layout;
    }
    hitTestTile(clientX, clientY, style) {
      const rect = this.canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const { x, y, size } = this.layout;
      if (style === "squares") {
        const nx = (px - x) / size;
        const ny = (py - y) / size;
        for (let i = this.cachedTiles.length - 1; i >= 0; i--) {
          const t = this.cachedTiles[i];
          if (nx >= t.x && nx <= t.x + t.w && ny >= t.y && ny <= t.y + t.h) {
            return t.index;
          }
        }
        return null;
      } else {
        const cx = x + size * 0.5;
        const cy = y + size * 0.5;
        const dist = Math.hypot(px - cx, py - cy) / (size * 0.46);
        let bestIdx = null;
        let bestDiff = 0.14;
        for (const layer of this.cachedLayers) {
          const diff = Math.abs(dist - layer.radius);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestIdx = layer.index;
          }
        }
        return bestIdx;
      }
    }
    render(state) {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      this.drawBackdrop(ctx, state.time);
      if (state.shakeIntensity > 0.1) {
        const sx = (Math.random() - 0.5) * 2 * state.shakeIntensity;
        const sy = (Math.random() - 0.5) * 2 * state.shakeIntensity;
        ctx.translate(sx, sy);
      }
      const { x, y, size } = this.layout;
      const status = classifySeries(state.a1, state.r);
      const limit = computeLimit(state.a1, state.r);
      const intVisible = Math.min(state.n, Math.ceil(state.visibleTerms));
      this.drawStudioFrameBase(ctx, x, y, size, status, state.explodeFlash, state.convergeGlow);
      if (!state.exploded) {
        if (state.visualStyle === "squares") {
          this.cachedTiles = buildSquareTiles(state.a1, state.r, intVisible);
          this.cachedLayers = [];
          this.drawShrinkingSquares(ctx, x, y, size, this.cachedTiles, state);
        } else {
          this.cachedLayers = buildSnowflakeLayers(state.a1, state.r, intVisible);
          this.cachedTiles = [];
          this.drawFractalSnowflake(ctx, x, y, size, this.cachedLayers, state);
        }
      } else {
        this.cachedTiles = [];
        this.cachedLayers = [];
        this.drawShatteredFrameCracks(ctx, x, y, size, state.explodeFlash);
      }
      this.drawLimitLines(ctx, x, y, size, state, limit, status);
      this.drawFrameOverlayTicks(ctx, x, y, size, status, state.explodeFlash, state.convergeGlow);
      this.drawConvergenceMeter(ctx, state, limit, status);
      this.drawSparks(ctx, state.sparks);
      this.drawShards(ctx, state.shards);
      if (!state.exploded && state.hoveredIndex !== null) {
        this.drawInspectionTooltip(ctx, state);
      }
      ctx.restore();
    }
    drawBackdrop(ctx, time) {
      const w = this.width;
      const h = this.height;
      ctx.fillStyle = "#090e1c";
      ctx.fillRect(0, 0, w, h);
      if (this.bgReady) {
        const imgRatio = this.bgImg.width / this.bgImg.height;
        const viewRatio = w / h;
        let dw = w;
        let dh = h;
        let dx = 0;
        let dy = 0;
        if (viewRatio > imgRatio) {
          dh = w / imgRatio;
          dy = (h - dh) * 0.5;
        } else {
          dw = h * imgRatio;
          dx = (w - dw) * 0.5;
        }
        ctx.save();
        ctx.globalAlpha = 0.52;
        ctx.drawImage(this.bgImg, dx, dy, dw, dh);
        ctx.restore();
      }
      const cx = this.layout.x + this.layout.size * 0.5;
      const cy = this.layout.y + this.layout.size * 0.5;
      const pulse = 0.85 + Math.sin(time * 1.1) * 0.15;
      const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, this.layout.size * 0.95);
      grad.addColorStop(0, `rgba(60, 130, 210, ${0.11 * pulse})`);
      grad.addColorStop(0.6, "rgba(12, 18, 36, 0.25)");
      grad.addColorStop(1, "rgba(6, 9, 18, 0.72)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
    drawStudioFrameBase(ctx, x, y, size, status, explodeFlash, convergeGlow) {
      ctx.save();
      ctx.shadowColor = explodeFlash > 0.05 ? `rgba(255, 77, 109, ${0.65 * explodeFlash})` : convergeGlow > 0.05 ? `rgba(68, 229, 168, ${0.55 * convergeGlow})` : "rgba(0, 0, 0, 0.65)";
      ctx.shadowBlur = explodeFlash > 0.05 || convergeGlow > 0.05 ? 36 : 24;
      ctx.fillStyle = "rgba(9, 14, 28, 0.86)";
      ctx.fillRect(x, y, size, size);
      ctx.restore();
      ctx.save();
      for (let i = 1; i < 8; i++) {
        const pos = i / 8 * size;
        const major = i % 2 === 0;
        ctx.strokeStyle = major ? "rgba(130, 175, 230, 0.16)" : "rgba(130, 175, 230, 0.07)";
        ctx.lineWidth = major ? 1 : 0.75;
        ctx.beginPath();
        ctx.moveTo(x + pos, y);
        ctx.lineTo(x + pos, y + size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y + pos);
        ctx.lineTo(x + size, y + pos);
        ctx.stroke();
      }
      if (status !== "converges") {
        ctx.fillStyle = "rgba(255, 75, 105, 0.055)";
        ctx.fillRect(x, y, size, size);
      }
      ctx.restore();
    }
    drawShrinkingSquares(ctx, fx, fy, size, tiles, state) {
      for (let i = 0; i < tiles.length; i++) {
        const t = tiles[i];
        const appear = Math.max(0, Math.min(1, state.visibleTerms - i));
        if (appear <= 1e-3) continue;
        const ease = 1 - Math.pow(1 - appear, 3);
        const px = fx + t.x * size;
        const py = fy + t.y * size;
        const pw = t.w * size;
        const ph = t.h * size;
        const pad = Math.min(2.2, Math.min(pw, ph) * 0.06);
        const cx = px + pw * 0.5;
        const cy = py + ph * 0.5;
        const drawW = Math.max(1, (pw - pad * 2) * (0.82 + 0.18 * ease));
        const drawH = Math.max(1, (ph - pad * 2) * (0.82 + 0.18 * ease));
        const rx = cx - drawW * 0.5;
        const ry = cy - drawH * 0.5;
        ctx.save();
        ctx.globalAlpha = (t.isNegative ? 0.72 : 0.9) * ease;
        const grad = ctx.createLinearGradient(rx, ry, rx + drawW, ry + drawH);
        grad.addColorStop(0, t.accent);
        grad.addColorStop(0.28, t.color);
        grad.addColorStop(1, "#101a36");
        ctx.fillStyle = grad;
        ctx.fillRect(rx, ry, drawW, drawH);
        ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + drawW, ry);
        ctx.lineTo(rx, ry + drawH * 0.65);
        ctx.closePath();
        ctx.fill();
        const isHovered = state.hoveredIndex === t.index;
        ctx.strokeStyle = isHovered ? "#ffffff" : t.overflowed ? "#ffd166" : "rgba(235, 245, 255, 0.55)";
        ctx.lineWidth = isHovered ? 2.5 : 1.1;
        ctx.strokeRect(rx + 0.5, ry + 0.5, Math.max(0, drawW - 1), Math.max(0, drawH - 1));
        if (drawW >= 42 && drawH >= 28) {
          ctx.globalAlpha = ease * 0.95;
          ctx.fillStyle = "#ffffff";
          ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
          ctx.shadowBlur = 4;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const fontSize = Math.min(15, Math.max(10, Math.floor(Math.min(drawW * 0.22, drawH * 0.28))));
          ctx.font = `700 ${fontSize}px "Space Mono", monospace`;
          ctx.fillText(`a${this.toSubscript(t.index)}`, cx, cy - (drawH >= 52 ? 8 : 0));
          if (drawW >= 58 && drawH >= 52) {
            ctx.font = `400 ${Math.max(10, fontSize - 2)}px "Space Mono", monospace`;
            ctx.fillStyle = "rgba(240, 248, 255, 0.88)";
            ctx.fillText(formatFraction(t.value), cx, cy + 10);
          }
        }
        ctx.restore();
      }
    }
    drawFractalSnowflake(ctx, fx, fy, size, layers, state) {
      const cx = fx + size * 0.5;
      const cy = fy + size * 0.5;
      const maxR = size * 0.46;
      ctx.save();
      ctx.strokeStyle = "rgba(130, 180, 240, 0.28)";
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      for (let i = layers.length - 1; i >= 0; i--) {
        const layer = layers[i];
        const appear = Math.max(0, Math.min(1, state.visibleTerms - i));
        if (appear <= 1e-3) continue;
        const ease = 1 - Math.pow(1 - appear, 3);
        const r = layer.radius * maxR * (0.7 + 0.3 * ease);
        const innerR = r * (0.64 + 0.12 * Math.sin(state.time * 0.8 + i));
        const points = layer.petals;
        const rot = layer.rotation + state.time * (0.04 * (i % 2 === 0 ? 1 : -1));
        const isHovered = state.hoveredIndex === layer.index;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.globalAlpha = (isHovered ? 0.95 : 0.72) * ease;
        ctx.beginPath();
        for (let p = 0; p < points * 2; p++) {
          const angle = p * Math.PI / points;
          const rad = p % 2 === 0 ? r : innerR;
          const vx = Math.cos(angle) * rad;
          const vy = Math.sin(angle) * rad;
          if (p === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
        grad.addColorStop(0, layer.accent);
        grad.addColorStop(0.55, layer.color);
        grad.addColorStop(1, "rgba(12, 22, 48, 0.82)");
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = isHovered ? "#ffffff" : layer.accent;
        ctx.lineWidth = isHovered ? 2.4 : 1.15;
        ctx.stroke();
        if (i < 4) {
          ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
          ctx.lineWidth = 0.8;
          for (let s = 0; s < 6; s++) {
            const a = s * Math.PI / 3;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }
    drawLimitLines(ctx, fx, fy, size, state, limit, status) {
      const pulse = 0.75 + Math.sin(state.time * 3.2) * 0.25;
      if (state.visualStyle === "squares") {
        if (state.mode === "challenge" && state.targetLimit !== null) {
          const tx = fx + state.targetLimit * size;
          ctx.save();
          ctx.strokeStyle = "rgba(240, 201, 110, 0.92)";
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 5]);
          ctx.shadowColor = "rgba(240, 201, 110, 0.75)";
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.moveTo(tx, fy - 8);
          ctx.lineTo(tx, fy + size + 8);
          ctx.stroke();
          ctx.setLineDash([]);
          this.drawPillLabel(
            ctx,
            `TARGET ${state.targetLimit.toFixed(2)}`,
            Math.max(fx + 52, Math.min(fx + size - 52, tx)),
            fy - 16,
            "#f0c96e",
            "#0a1020"
          );
          ctx.restore();
        }
        if (limit !== null && limit >= 0 && limit <= 1.12) {
          const lx = fx + limit * size;
          const isOverflow = status !== "converges";
          const col = isOverflow ? "#ff5b73" : "#5be4ff";
          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.4;
          ctx.shadowColor = col;
          ctx.shadowBlur = 16 * pulse;
          ctx.beginPath();
          ctx.moveTo(lx, fy - 4);
          ctx.lineTo(lx, fy + size + 4);
          ctx.stroke();
          ctx.fillStyle = col;
          this.drawDiamond(ctx, lx, fy, 4.5);
          this.drawDiamond(ctx, lx, fy + size, 4.5);
          const labelX = Math.max(fx + 44, Math.min(fx + size - 44, lx));
          this.drawPillLabel(
            ctx,
            `S\u221E=${limit.toFixed(2)}`,
            labelX,
            fy + size - 14,
            col,
            "#081122"
          );
          ctx.restore();
        }
      } else {
        const cx = fx + size * 0.5;
        const cy = fy + size * 0.5;
        const maxR = size * 0.46;
        if (state.mode === "challenge" && state.targetLimit !== null) {
          const tr = Math.sqrt(Math.max(0.01, state.targetLimit)) * maxR;
          ctx.save();
          ctx.strokeStyle = "rgba(240, 201, 110, 0.95)";
          ctx.lineWidth = 2.2;
          ctx.setLineDash([7, 5]);
          ctx.shadowColor = "rgba(240, 201, 110, 0.75)";
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(cx, cy, tr, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          this.drawPillLabel(ctx, `TARGET ${state.targetLimit.toFixed(2)}`, cx, fy - 16, "#f0c96e", "#0a1020");
          ctx.restore();
        }
        if (limit !== null && limit > 0 && limit <= 1.25) {
          const lr = Math.sqrt(limit) * maxR;
          const col = status !== "converges" ? "#ff5b73" : "#5be4ff";
          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.2;
          ctx.shadowColor = col;
          ctx.shadowBlur = 14 * pulse;
          ctx.beginPath();
          ctx.arc(cx, cy, lr, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    drawFrameOverlayTicks(ctx, x, y, size, status, explodeFlash, convergeGlow) {
      ctx.save();
      const borderCol = explodeFlash > 0.05 ? "#ff5b73" : convergeGlow > 0.05 ? "#44e5a8" : status !== "converges" ? "rgba(255, 91, 115, 0.72)" : "rgba(240, 201, 110, 0.65)";
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, size, size);
      ctx.strokeStyle = "rgba(130, 175, 230, 0.22)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 5, y - 5, size + 10, size + 10);
      ctx.fillStyle = "rgba(180, 200, 235, 0.78)";
      ctx.font = '400 10.5px "Space Mono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("0", x, y + size + 8);
      ctx.fillText("0.5", x + size * 0.5, y + size + 8);
      ctx.fillText("1.0", x + size, y + size + 8);
      ctx.save();
      ctx.translate(x - 16, y + size * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = "rgba(158, 176, 209, 0.65)";
      ctx.font = '700 10px "Chakra Petch", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("1 \xD7 1 FINITE STUDIO FRAME", 0, 0);
      ctx.restore();
      ctx.restore();
    }
    drawConvergenceMeter(ctx, state, limit, status) {
      const { x, size, meterY, meterH } = this.layout;
      if (meterY + meterH + 14 > this.height) return;
      const termsCount = Math.min(state.n, Math.max(1, Math.floor(state.visibleTerms)));
      let partial = 0;
      for (let i = 0; i < termsCount; i++) {
        partial += state.a1 * Math.pow(state.r, i);
      }
      ctx.save();
      ctx.fillStyle = "rgba(8, 13, 27, 0.85)";
      ctx.strokeStyle = "rgba(120, 170, 225, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, meterY, size, meterH, 6);
      ctx.fill();
      ctx.stroke();
      const fillFrac = Math.max(0, Math.min(1.06, partial));
      const fillW = Math.min(size, fillFrac * size);
      const barGrad = ctx.createLinearGradient(x, meterY, x + size, meterY);
      if (status !== "converges" || partial > 1.005) {
        barGrad.addColorStop(0, "#ff5b73");
        barGrad.addColorStop(1, "#ffb703");
      } else {
        barGrad.addColorStop(0, "#2c8cff");
        barGrad.addColorStop(0.55, "#22c997");
        barGrad.addColorStop(1, "#5be4ff");
      }
      ctx.fillStyle = barGrad;
      ctx.beginPath();
      ctx.roundRect(x + 1, meterY + 1, Math.max(0, fillW - 2), meterH - 2, 5);
      ctx.fill();
      if (state.mode === "challenge" && state.targetLimit !== null) {
        const tx = x + Math.min(1, state.targetLimit) * size;
        ctx.strokeStyle = "#f0c96e";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(tx, meterY - 3);
        ctx.lineTo(tx, meterY + meterH + 3);
        ctx.stroke();
      }
      if (limit !== null && limit >= 0 && limit <= 1.02) {
        const lx = x + Math.min(1, limit) * size;
        ctx.strokeStyle = "#5be4ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lx, meterY - 2);
        ctx.lineTo(lx, meterY + meterH + 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
      ctx.shadowBlur = 4;
      ctx.font = '700 11px "Space Mono", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`S${this.toSubscript(termsCount)} = ${partial.toFixed(4)}`, x + 10, meterY + meterH * 0.5);
      ctx.textAlign = "right";
      const rightTxt = status === "diverges" ? "DIVERGES (|r| \u2265 1)" : status === "overflow" ? `OVERFLOW (S\u221E = ${limit?.toFixed(2)})` : `S\u221E = ${limit?.toFixed(4)}`;
      ctx.fillStyle = status !== "converges" ? "#ffd166" : "#d8f6ff";
      ctx.fillText(rightTxt, x + size - 10, meterY + meterH * 0.5);
      ctx.restore();
    }
    drawShatteredFrameCracks(ctx, x, y, size, flash) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 65, 95, ${0.14 + 0.16 * flash})`;
      ctx.fillRect(x, y, size, size);
      const cx = x + size * 0.5;
      const cy = y + size * 0.5;
      ctx.strokeStyle = `rgba(255, 160, 175, ${0.45 + 0.4 * flash})`;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + 0.25;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a + 0.08) * size * 0.25, cy + Math.sin(a + 0.08) * size * 0.25);
        ctx.lineTo(cx + Math.cos(a) * size * 0.52, cy + Math.sin(a) * size * 0.52);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffd9df";
      ctx.font = '700 18px "Chakra Petch", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("GRID OVERFILLED \u2014 DIVERGENT!", cx, cy - 10);
      ctx.font = '400 12.5px "Space Mono", monospace';
      ctx.fillStyle = "#f0c96e";
      ctx.fillText("Keep |r| < 1 and S\u221E \u2264 1.00", cx, cy + 16);
      ctx.restore();
    }
    drawSparks(ctx, sparks) {
      for (const s of sparks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.fillStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    drawShards(ctx, shards) {
      for (const sh of shards) {
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.angle);
        ctx.globalAlpha = Math.max(0, sh.alpha);
        ctx.fillStyle = sh.color;
        ctx.strokeStyle = "#fff3d1";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < sh.sides; i++) {
          const a = i * Math.PI * 2 / sh.sides;
          const px = Math.cos(a) * sh.size;
          const py = Math.sin(a) * sh.size;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    drawInspectionTooltip(ctx, state) {
      const idx = state.hoveredIndex;
      if (!idx) return;
      const val = state.a1 * Math.pow(state.r, idx - 1);
      let partial = 0;
      for (let i = 0; i < idx; i++) partial += state.a1 * Math.pow(state.r, i);
      const text = `Term n=${idx}  |  a${this.toSubscript(idx)} = ${val.toFixed(4)} (${formatFraction(val)})  |  S${this.toSubscript(idx)} = ${partial.toFixed(4)}`;
      ctx.save();
      ctx.font = '700 11.5px "Space Mono", monospace';
      const w = ctx.measureText(text).width + 22;
      const h = 26;
      const tx = Math.max(12, Math.min(this.width - w - 12, this.layout.x + (this.layout.size - w) * 0.5));
      const ty = Math.max(52, this.layout.y + 10);
      ctx.fillStyle = "rgba(8, 13, 27, 0.92)";
      ctx.strokeStyle = "rgba(91, 228, 255, 0.7)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(tx, ty, w, h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#eaf6ff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, tx + w * 0.5, ty + h * 0.5);
      ctx.restore();
    }
    drawPillLabel(ctx, text, cx, cy, bg, fg) {
      ctx.save();
      ctx.font = '700 10.5px "Space Mono", monospace';
      const w = ctx.measureText(text).width + 12;
      const h = 18;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, 5);
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, cx, cy + 0.5);
      ctx.restore();
    }
    drawDiamond(ctx, x, y, r) {
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
      ctx.closePath();
      ctx.fill();
    }
    toSubscript(num) {
      const subs = "\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089";
      return String(num).split("").map((ch) => subs[Number(ch)] ?? ch).join("");
    }
  };

  // src/ui.ts
  var StudioUI = class {
    els;
    bannerTimer = null;
    constructor(handlers) {
      const q = (id) => {
        const el = document.getElementById(id);
        if (!el) throw new Error(`Missing DOM element #${id}`);
        return el;
      };
      this.els = {
        titleOverlay: q("title-overlay"),
        gameoverOverlay: q("gameover-overlay"),
        btnStartChallenge: q("btn-start-challenge"),
        btnStartSandbox: q("btn-start-sandbox"),
        btnRetryChallenge: q("btn-retry-challenge"),
        btnGoSandbox: q("btn-go-sandbox"),
        btnModeChallenge: q("btn-mode-challenge"),
        btnModeSandbox: q("btn-mode-sandbox"),
        btnMute: q("btn-mute"),
        challengeHudChips: q("challenge-hud-chips"),
        sandboxHudChip: q("sandbox-hud-chip"),
        hudScore: q("hud-score"),
        hudStreak: q("hud-streak"),
        hudLives: q("hud-lives"),
        feedbackBanner: q("feedback-banner"),
        challengeCard: q("challenge-card"),
        sandboxPresetsCard: q("sandbox-presets-card"),
        challengeStageLbl: q("challenge-stage-lbl"),
        challengeTargetLbl: q("challenge-target-lbl"),
        challengeTitle: q("challenge-title"),
        challengePrompt: q("challenge-prompt"),
        sigmaUpper: q("sigma-upper"),
        sigmaLower: q("sigma-lower"),
        sigmaTerm: q("sigma-term"),
        convergenceBadge: q("convergence-badge"),
        partialSumLbl: q("partial-sum-lbl"),
        partialSumVal: q("partial-sum-val"),
        limitSumVal: q("limit-sum-val"),
        sliderA1: q("slider-a1"),
        sliderR: q("slider-r"),
        sliderN: q("slider-n"),
        a1Dec: q("a1-dec"),
        a1Inc: q("a1-inc"),
        rDec: q("r-dec"),
        rInc: q("r-inc"),
        nDec: q("n-dec"),
        nInc: q("n-inc"),
        valA1: q("val-a1"),
        valR: q("val-r"),
        valN: q("val-n"),
        lockA1Tag: q("lock-a1-tag"),
        lockRTag: q("lock-r-tag"),
        termsControlGroup: q("terms-control-group"),
        btnStyleSquares: q("btn-style-squares"),
        btnStyleSnowflake: q("btn-style-snowflake"),
        btnPrimaryAction: q("btn-primary-action"),
        btnSecondaryAction: q("btn-secondary-action"),
        goScore: q("go-score"),
        goStreak: q("go-streak"),
        goHigh: q("go-high"),
        gameoverReason: q("gameover-reason")
      };
      this.els.btnStartChallenge.addEventListener("click", () => handlers.onStartChallenge());
      this.els.btnStartSandbox.addEventListener("click", () => handlers.onStartSandbox());
      this.els.btnRetryChallenge.addEventListener("click", () => handlers.onStartChallenge());
      this.els.btnGoSandbox.addEventListener("click", () => handlers.onStartSandbox());
      this.els.btnModeChallenge.addEventListener("click", () => handlers.onSwitchMode("challenge"));
      this.els.btnModeSandbox.addEventListener("click", () => handlers.onSwitchMode("sandbox"));
      this.els.btnMute.addEventListener("click", () => handlers.onToggleMute());
      this.els.sliderA1.addEventListener("input", () => {
        handlers.onChangeA1(Number(this.els.sliderA1.value));
      });
      this.els.sliderR.addEventListener("input", () => {
        handlers.onChangeR(Number(this.els.sliderR.value));
      });
      this.els.sliderN.addEventListener("input", () => {
        handlers.onChangeN(Number(this.els.sliderN.value));
      });
      this.els.a1Dec.addEventListener("click", () => {
        const next = Math.max(0.05, Math.round((Number(this.els.sliderA1.value) - 0.05) * 100) / 100);
        handlers.onChangeA1(next);
      });
      this.els.a1Inc.addEventListener("click", () => {
        const next = Math.min(1, Math.round((Number(this.els.sliderA1.value) + 0.05) * 100) / 100);
        handlers.onChangeA1(next);
      });
      this.els.rDec.addEventListener("click", () => {
        const next = Math.max(-0.95, Math.round((Number(this.els.sliderR.value) - 0.05) * 100) / 100);
        handlers.onChangeR(next);
      });
      this.els.rInc.addEventListener("click", () => {
        const next = Math.min(1.25, Math.round((Number(this.els.sliderR.value) + 0.05) * 100) / 100);
        handlers.onChangeR(next);
      });
      this.els.nDec.addEventListener("click", () => {
        const next = Math.max(1, Number(this.els.sliderN.value) - 1);
        handlers.onChangeN(next);
      });
      this.els.nInc.addEventListener("click", () => {
        const next = Math.min(20, Number(this.els.sliderN.value) + 1);
        handlers.onChangeN(next);
      });
      this.els.btnStyleSquares.addEventListener("click", () => handlers.onChangeStyle("squares"));
      this.els.btnStyleSnowflake.addEventListener("click", () => handlers.onChangeStyle("snowflake"));
      this.els.btnPrimaryAction.addEventListener("click", () => handlers.onPrimaryAction());
      this.els.btnSecondaryAction.addEventListener("click", () => handlers.onSecondaryAction());
      document.querySelectorAll("[data-preset]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const key = btn.dataset.preset;
          if (key) handlers.onSelectPreset(key);
        });
      });
    }
    syncScreen(screen) {
      const app2 = document.getElementById("app");
      if (app2) {
        app2.classList.toggle("screen-title", screen === "title");
      }
      this.els.titleOverlay.classList.toggle("hidden", screen !== "title");
      this.els.gameoverOverlay.classList.toggle("hidden", screen !== "gameover");
    }
    syncMode(mode, isAnimatingSandbox) {
      const isChallenge = mode === "challenge";
      this.els.btnModeChallenge.classList.toggle("active", isChallenge);
      this.els.btnModeChallenge.setAttribute("aria-selected", String(isChallenge));
      this.els.btnModeSandbox.classList.toggle("active", !isChallenge);
      this.els.btnModeSandbox.setAttribute("aria-selected", String(!isChallenge));
      this.els.challengeCard.classList.toggle("hidden-el", !isChallenge);
      this.els.sandboxPresetsCard.classList.toggle("hidden-el", isChallenge);
      this.els.challengeHudChips.classList.toggle("hidden-el", !isChallenge);
      this.els.sandboxHudChip.classList.toggle("hidden-el", isChallenge);
      this.els.termsControlGroup.classList.toggle("hidden-el", isChallenge);
      this.els.btnPrimaryAction.textContent = isChallenge ? "Tile & Verify" : isAnimatingSandbox ? "Pause Tiling" : "Animate Series";
      this.els.btnSecondaryAction.textContent = isChallenge ? "Reset" : "Reset";
    }
    syncStyle(style) {
      this.els.btnStyleSquares.classList.toggle("active", style === "squares");
      this.els.btnStyleSnowflake.classList.toggle("active", style === "snowflake");
    }
    syncMute(muted) {
      this.els.btnMute.textContent = muted ? "\u{1F507}" : "\u{1F50A}";
    }
    syncChallenge(challenge, index, totalHandcrafted) {
      const stageStr = index < totalHandcrafted ? `Challenge ${index + 1} / ${totalHandcrafted}` : `Endless #${index + 1}`;
      this.els.challengeStageLbl.textContent = stageStr;
      this.els.challengeTargetLbl.textContent = `Target S\u221E = ${challenge.targetLimit.toFixed(2)}`;
      this.els.challengeTitle.textContent = challenge.title;
      this.els.challengePrompt.textContent = challenge.prompt;
      const a1Locked = challenge.lockedA1 !== void 0;
      const rLocked = challenge.lockedR !== void 0;
      this.els.sliderA1.disabled = a1Locked;
      this.els.a1Dec.disabled = a1Locked;
      this.els.a1Inc.disabled = a1Locked;
      this.els.lockA1Tag.textContent = a1Locked ? "(Locked)" : "";
      this.els.sliderR.disabled = rLocked;
      this.els.rDec.disabled = rLocked;
      this.els.rInc.disabled = rLocked;
      this.els.lockRTag.textContent = rLocked ? "(Locked)" : "";
    }
    unlockAllSliders() {
      this.els.sliderA1.disabled = false;
      this.els.a1Dec.disabled = false;
      this.els.a1Inc.disabled = false;
      this.els.lockA1Tag.textContent = "";
      this.els.sliderR.disabled = false;
      this.els.rDec.disabled = false;
      this.els.rInc.disabled = false;
      this.els.lockRTag.textContent = "";
    }
    syncHud(score, streak, lives) {
      this.els.hudScore.textContent = String(score);
      const mult = Math.min(5, 1 + Math.floor(streak / 2));
      this.els.hudStreak.textContent = streak > 0 ? `\xD7${mult} (${streak})` : "\xD71";
      const gems = this.els.hudLives.querySelectorAll(".life-gem");
      gems.forEach((gem, i) => {
        gem.classList.toggle("lost", i >= lives);
      });
    }
    syncParams(a1, r, n, partialSum, mode, indexBase = 1) {
      this.els.sliderA1.value = a1.toFixed(2);
      this.els.sliderR.value = r.toFixed(2);
      this.els.sliderN.value = String(n);
      this.els.valA1.textContent = formatValueWithFraction(a1);
      this.els.valR.textContent = formatValueWithFraction(r);
      this.els.valN.textContent = String(n);
      const status = classifySeries(a1, r);
      const limit = computeLimit(a1, r);
      this.els.valR.classList.toggle("danger", Math.abs(r) >= 1 - 1e-6);
      this.els.sigmaUpper.textContent = mode === "sandbox" ? String(n) : "\u221E";
      this.els.sigmaLower.textContent = indexBase === 0 ? "k=0" : "n=1";
      const rStr = r < 0 ? `\u2212${Math.abs(r).toFixed(2)}` : r.toFixed(2);
      const expStr = indexBase === 0 ? "\u1D4F" : "\u207F\u207B\xB9";
      this.els.sigmaTerm.textContent = `${a1.toFixed(2)} \xB7 (${rStr})${expStr}`;
      this.els.convergenceBadge.classList.toggle("danger", status !== "converges");
      if (status === "diverges") {
        this.els.convergenceBadge.textContent = "DIVERGES";
      } else if (status === "overflow") {
        this.els.convergenceBadge.textContent = "OVERFLOW";
      } else {
        this.els.convergenceBadge.textContent = "CONVERGES";
      }
      this.els.partialSumLbl.textContent = `Partial Sum S${this.toSubscript(n)}`;
      this.els.partialSumVal.textContent = Math.abs(partialSum) > 999 ? "\u221E" : partialSum.toFixed(4);
      this.els.partialSumVal.className = `readout-value ${status !== "converges" ? "crimson" : ""}`;
      if (limit === null) {
        this.els.limitSumVal.textContent = "\u221E (Diverges)";
        this.els.limitSumVal.className = "readout-value crimson";
      } else {
        this.els.limitSumVal.textContent = limit.toFixed(4);
        this.els.limitSumVal.className = `readout-value ${status === "overflow" ? "crimson" : "gold"}`;
      }
    }
    showBanner(message, tone = "neutral", durationMs = 2800) {
      const el = this.els.feedbackBanner;
      el.textContent = message;
      el.classList.remove("success", "danger", "visible");
      if (tone === "success") el.classList.add("success");
      if (tone === "danger") el.classList.add("danger");
      void el.offsetWidth;
      el.classList.add("visible");
      if (this.bannerTimer !== null) {
        window.clearTimeout(this.bannerTimer);
      }
      this.bannerTimer = window.setTimeout(() => {
        el.classList.remove("visible");
        this.bannerTimer = null;
      }, durationMs);
    }
    syncGameOver(score, bestStreak, highScore, reason) {
      this.els.goScore.textContent = String(score);
      this.els.goStreak.textContent = String(bestStreak);
      this.els.goHigh.textContent = String(highScore);
      this.els.gameoverReason.textContent = reason;
    }
    toSubscript(num) {
      const subs = "\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089";
      return String(num).split("").map((ch) => subs[Number(ch)] ?? ch).join("");
    }
  };

  // src/main.ts
  var DEFAULT_SAVE = {
    highScore: 0,
    bestStreak: 0,
    challengesCleared: 0
  };
  var MAX_LIVES = 3;
  var InfiniteMosaicLab = class {
    renderer;
    ui;
    audio;
    screen = "title";
    mode = "challenge";
    visualStyle = "squares";
    a1 = 0.5;
    r = 0.5;
    n = 12;
    score = 0;
    highScore = 0;
    streak = 0;
    bestStreak = 0;
    lives = MAX_LIVES;
    challengeIndex = 0;
    currentChallenge = getChallenge(0);
    time = 0;
    paused = false;
    lastRafTime = 0;
    // Animation state
    visibleTerms = 12;
    animatingTerms = false;
    verifyingChallenge = false;
    lastChimedTerm = 0;
    sandboxAutoPlay = false;
    // Juice & feedback state
    exploded = false;
    explodeFlash = 0;
    convergeGlow = 0;
    shakeIntensity = 0;
    nextChallengeTimer = 0;
    hoveredIndex = null;
    shards = [];
    sparks = [];
    constructor() {
      const canvas = document.getElementById("studio-canvas");
      this.renderer = new StudioRenderer(canvas);
      this.audio = new StudioAudio();
      this.ui = new StudioUI({
        onStartChallenge: () => this.startChallengeRun(),
        onStartSandbox: () => this.startSandbox(),
        onSwitchMode: (m) => this.switchMode(m),
        onToggleMute: () => {
          const muted = this.audio.toggleMute();
          this.ui.syncMute(muted);
        },
        onChangeA1: (val) => this.handleParamChange(val, this.r, this.n),
        onChangeR: (val) => this.handleParamChange(this.a1, val, this.n),
        onChangeN: (val) => this.handleParamChange(this.a1, this.r, val),
        onChangeStyle: (style) => {
          this.audio.unlockAndStartBgm();
          this.audio.playClick(true);
          this.visualStyle = style;
          this.ui.syncStyle(style);
        },
        onPrimaryAction: () => this.handlePrimaryAction(),
        onSecondaryAction: () => this.handleSecondaryAction(),
        onSelectPreset: (preset) => this.applySandboxPreset(preset)
      });
      this.bindInputEvents(canvas);
      this.registerWindowHandle();
    }
    async init() {
      this.renderer.resize();
      window.addEventListener("resize", () => this.renderer.resize());
      if (document.fonts?.ready) {
        await Promise.race([
          document.fonts.ready,
          new Promise((resolve) => setTimeout(resolve, 600))
        ]);
      }
      const saved = await loadState("mosaic_records", DEFAULT_SAVE);
      this.highScore = Number.isFinite(saved.highScore) ? saved.highScore : 0;
      this.bestStreak = Number.isFinite(saved.bestStreak) ? saved.bestStreak : 0;
      registerAutoSave(() => ({
        mosaic_records: {
          highScore: this.highScore,
          bestStreak: this.bestStreak,
          challengesCleared: this.challengeIndex
        }
      }));
      void this.audio.preload();
      this.ui.syncMute(this.audio.isMuted());
      this.a1 = 0.5;
      this.r = 0.5;
      this.n = 12;
      this.visibleTerms = 0;
      this.animatingTerms = true;
      this.syncAllUI();
      this.lastRafTime = performance.now();
      requestAnimationFrame((now) => this.loop(now));
    }
    bindInputEvents(canvas) {
      const unlockOnce = () => this.audio.unlockAndStartBgm();
      window.addEventListener("pointerdown", unlockOnce, { passive: true });
      window.addEventListener("keydown", unlockOnce, { passive: true });
      canvas.addEventListener("pointermove", (e) => {
        if (this.screen !== "playing" || this.exploded) {
          this.hoveredIndex = null;
          return;
        }
        this.hoveredIndex = this.renderer.hitTestTile(e.clientX, e.clientY, this.visualStyle);
      });
      canvas.addEventListener("pointerleave", () => {
        this.hoveredIndex = null;
      });
      canvas.addEventListener("pointerdown", (e) => {
        if (this.screen !== "playing" || this.exploded) return;
        const hit = this.renderer.hitTestTile(e.clientX, e.clientY, this.visualStyle);
        this.hoveredIndex = hit;
        if (hit !== null) {
          this.audio.playTileChime(hit, this.r < 0 && hit % 2 === 0);
        }
      });
      window.addEventListener("keydown", (e) => {
        if (e.key === "m" || e.key === "M") {
          const muted = this.audio.toggleMute();
          this.ui.syncMute(muted);
        } else if ((e.key === "Enter" || e.key === " ") && this.screen === "playing") {
          const tag = e.target?.tagName;
          if (tag !== "BUTTON" && tag !== "INPUT") {
            e.preventDefault();
            this.handlePrimaryAction();
          }
        }
      });
    }
    startChallengeRun() {
      this.audio.unlockAndStartBgm();
      this.audio.playClick(true);
      this.screen = "playing";
      this.mode = "challenge";
      this.score = 0;
      this.streak = 0;
      this.lives = MAX_LIVES;
      this.challengeIndex = 0;
      this.sandboxAutoPlay = false;
      this.loadChallenge(0);
      this.syncAllUI();
    }
    startSandbox() {
      this.audio.unlockAndStartBgm();
      this.audio.playClick(true);
      this.screen = "playing";
      this.mode = "sandbox";
      this.exploded = false;
      this.verifyingChallenge = false;
      this.nextChallengeTimer = 0;
      this.shards = [];
      this.sparks = [];
      this.a1 = 0.5;
      this.r = 0.5;
      this.n = 12;
      this.visibleTerms = 0;
      this.animatingTerms = true;
      this.lastChimedTerm = 0;
      this.sandboxAutoPlay = false;
      this.ui.unlockAllSliders();
      this.syncAllUI();
      this.ui.showBanner("Sandbox ready \u2014 adjust a\u2081, r, and N freely to explore convergence!", "neutral", 2400);
    }
    switchMode(newMode) {
      this.audio.unlockAndStartBgm();
      this.audio.playClick(true);
      if (this.screen === "title") {
        if (newMode === "challenge") this.startChallengeRun();
        else this.startSandbox();
        return;
      }
      if (newMode === this.mode && this.screen === "playing") return;
      if (newMode === "challenge") {
        this.startChallengeRun();
      } else {
        this.startSandbox();
      }
    }
    loadChallenge(idx) {
      this.challengeIndex = idx;
      this.currentChallenge = getChallenge(idx);
      this.a1 = this.currentChallenge.startA1;
      this.r = this.currentChallenge.startR;
      this.n = 12;
      this.visualStyle = this.currentChallenge.preferredStyle ?? "squares";
      this.exploded = false;
      this.verifyingChallenge = false;
      this.nextChallengeTimer = 0;
      this.visibleTerms = 4;
      this.animatingTerms = false;
      this.lastChimedTerm = 0;
      this.shards = [];
      this.ui.syncChallenge(this.currentChallenge, idx, CHALLENGES.length);
      this.ui.syncStyle(this.visualStyle);
      this.syncAllUI();
    }
    handleParamChange(a1, r, n) {
      this.audio.unlockAndStartBgm();
      const clampedA1 = Math.max(0.05, Math.min(1, Math.round(a1 * 100) / 100));
      const clampedR = Math.max(-0.95, Math.min(1.25, Math.round(r * 100) / 100));
      const clampedN = Math.max(1, Math.min(20, Math.round(n)));
      if (clampedA1 !== this.a1 || clampedR !== this.r || clampedN !== this.n) {
        this.audio.playClick(false);
      }
      this.a1 = clampedA1;
      this.r = clampedR;
      this.n = clampedN;
      this.exploded = false;
      this.verifyingChallenge = false;
      this.nextChallengeTimer = 0;
      this.shards = [];
      if (this.mode === "sandbox") {
        this.visibleTerms = this.n;
        this.animatingTerms = false;
      } else {
        this.visibleTerms = 5;
        this.animatingTerms = false;
      }
      this.syncAllUI();
    }
    handlePrimaryAction() {
      this.audio.unlockAndStartBgm();
      this.audio.playClick(true);
      if (this.mode === "challenge") {
        if (this.verifyingChallenge) return;
        if (this.nextChallengeTimer > 0) {
          this.nextChallengeTimer = 0;
          this.loadChallenge(this.challengeIndex + 1);
          return;
        }
        this.exploded = false;
        this.shards = [];
        this.visibleTerms = 0;
        this.lastChimedTerm = 0;
        this.animatingTerms = true;
        this.verifyingChallenge = true;
      } else {
        if (this.exploded) {
          this.exploded = false;
          this.shards = [];
        }
        if (this.sandboxAutoPlay) {
          this.sandboxAutoPlay = false;
          this.animatingTerms = false;
        } else {
          this.visibleTerms = 0;
          this.lastChimedTerm = 0;
          this.sandboxAutoPlay = true;
          this.animatingTerms = true;
        }
        this.ui.syncMode(this.mode, this.sandboxAutoPlay);
      }
    }
    handleSecondaryAction() {
      this.audio.unlockAndStartBgm();
      this.audio.playClick(false);
      if (this.mode === "challenge") {
        this.loadChallenge(this.challengeIndex);
      } else {
        this.sandboxAutoPlay = false;
        this.exploded = false;
        this.shards = [];
        this.a1 = 0.5;
        this.r = 0.5;
        this.n = 12;
        this.visibleTerms = 12;
        this.animatingTerms = false;
        this.syncAllUI();
      }
    }
    applySandboxPreset(preset) {
      this.audio.unlockAndStartBgm();
      this.audio.playClick(true);
      this.exploded = false;
      this.shards = [];
      this.sandboxAutoPlay = true;
      this.animatingTerms = true;
      this.visibleTerms = 0;
      this.lastChimedTerm = 0;
      switch (preset) {
        case "halving":
          this.a1 = 0.5;
          this.r = 0.5;
          this.n = 12;
          this.visualStyle = "squares";
          break;
        case "thirds":
          this.a1 = 0.6;
          this.r = 0.2;
          this.n = 10;
          this.visualStyle = "squares";
          break;
        case "alternating":
          this.a1 = 0.75;
          this.r = -0.5;
          this.n = 12;
          this.visualStyle = "squares";
          break;
        case "diverge":
          this.a1 = 0.35;
          this.r = 1.1;
          this.n = 10;
          break;
      }
      this.ui.syncStyle(this.visualStyle);
      this.syncAllUI();
    }
    triggerGridExplosion(reason, penalizeChallenge) {
      if (this.exploded) return;
      this.exploded = true;
      this.animatingTerms = false;
      this.verifyingChallenge = false;
      this.sandboxAutoPlay = false;
      this.explodeFlash = 1;
      this.shakeIntensity = 14;
      this.audio.playExplosion();
      if (navigator.vibrate) {
        navigator.vibrate([25, 35, 45]);
      }
      const layout = this.renderer.getFrameLayout();
      const cx = layout.x + layout.size * 0.5;
      const cy = layout.y + layout.size * 0.5;
      this.shards = [];
      for (let i = 0; i < 52; i++) {
        const angle = Math.PI * 2 * i / 52 + (Math.random() - 0.5) * 0.4;
        const speed = 130 + Math.random() * 340;
        const pal = JEWEL_PALETTE[i % JEWEL_PALETTE.length];
        this.shards.push({
          x: cx + (Math.random() - 0.5) * layout.size * 0.75,
          y: cy + (Math.random() - 0.5) * layout.size * 0.75,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          size: 8 + Math.random() * 18,
          angle: Math.random() * Math.PI * 2,
          vAngle: (Math.random() - 0.5) * 9,
          sides: i % 3 === 0 ? 4 : i % 3 === 1 ? 3 : 6,
          color: i % 4 === 0 ? "#ff5b73" : pal.fill,
          alpha: 1,
          life: 0,
          maxLife: 1.3 + Math.random() * 0.9
        });
      }
      if (penalizeChallenge && this.mode === "challenge") {
        this.streak = 0;
        this.lives = Math.max(0, this.lives - 1);
        this.ui.syncHud(this.score, this.streak, this.lives);
        this.ui.showBanner(reason, "danger", 3400);
        if (this.lives <= 0) {
          this.screen = "gameover";
          this.highScore = Math.max(this.highScore, this.score);
          this.persistRecords();
          this.ui.syncGameOver(this.score, this.bestStreak, this.highScore, reason);
          this.ui.syncScreen("gameover");
        }
      } else {
        this.ui.showBanner(reason, "danger", 3200);
        this.ui.syncMode(this.mode, false);
      }
    }
    evaluateChallengeCompletion() {
      this.verifyingChallenge = false;
      const status = classifySeries(this.a1, this.r);
      const limit = computeLimit(this.a1, this.r);
      if (status === "diverges") {
        this.triggerGridExplosion("DIVERGENT! |r| \u2265 1 \u2014 terms never shrink to 0. Streak reset!", true);
        return;
      }
      if (status === "overflow" || limit === null) {
        this.triggerGridExplosion(
          `OVERFLOW! S\u221E = ${limit?.toFixed(2) ?? "\u221E"} exceeds the 1\xD71 frame. Streak reset!`,
          true
        );
        return;
      }
      const diff = Math.abs(limit - this.currentChallenge.targetLimit);
      if (diff <= this.currentChallenge.tolerance) {
        this.streak += 1;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const mult = Math.min(5, 1 + Math.floor(this.streak / 2));
        const isExact = diff <= 25e-4;
        const pts = (isExact ? 150 : 100) * mult;
        this.score += pts;
        this.highScore = Math.max(this.highScore, this.score);
        this.convergeGlow = 1;
        this.audio.playConvergeChord();
        if (navigator.vibrate) navigator.vibrate(15);
        this.spawnConvergenceSparks();
        this.persistRecords();
        this.ui.syncHud(this.score, this.streak, this.lives);
        this.ui.showBanner(
          `${isExact ? "EXACT CONVERGENCE!" : "CONVERGED!"} S\u221E = ${limit.toFixed(2)} \xB7 +${pts} pts (\xD7${mult} streak)`,
          "success",
          2600
        );
        this.nextChallengeTimer = 1.75;
      } else {
        this.streak = 0;
        this.ui.syncHud(this.score, this.streak, this.lives);
        const dir = limit < this.currentChallenge.targetLimit ? "short of" : "past";
        this.ui.showBanner(
          `Settled at S\u221E = ${limit.toFixed(2)} \u2014 ${dir} target ${this.currentChallenge.targetLimit.toFixed(2)}. Adjust & retry!`,
          "neutral",
          3e3
        );
      }
    }
    spawnConvergenceSparks() {
      const layout = this.renderer.getFrameLayout();
      const limit = computeLimit(this.a1, this.r) ?? 1;
      const lx = this.visualStyle === "squares" ? layout.x + Math.min(1, limit) * layout.size : layout.x + layout.size * 0.5;
      for (let i = 0; i < 36; i++) {
        const sy = this.visualStyle === "squares" ? layout.y + Math.random() * layout.size : layout.y + layout.size * 0.5;
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * 140;
        this.sparks.push({
          x: lx,
          y: sy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          radius: 2 + Math.random() * 3,
          color: i % 2 === 0 ? "#5be4ff" : "#f0c96e",
          alpha: 1,
          life: 0,
          maxLife: 0.7 + Math.random() * 0.55
        });
      }
    }
    persistRecords() {
      void saveState("mosaic_records", {
        highScore: this.highScore,
        bestStreak: this.bestStreak,
        challengesCleared: this.challengeIndex
      });
    }
    syncAllUI() {
      this.ui.syncScreen(this.screen);
      this.renderer.resize();
      this.ui.syncMode(this.mode, this.sandboxAutoPlay);
      this.ui.syncHud(this.score, this.streak, this.lives);
      const terms = computeTerms(this.a1, this.r, this.n);
      const partial = terms.length > 0 ? terms[terms.length - 1].partialSum : 0;
      const indexBase = this.mode === "challenge" ? this.currentChallenge.indexBase ?? 1 : 1;
      this.ui.syncParams(this.a1, this.r, this.n, partial, this.mode, indexBase);
    }
    step(dt) {
      const clampedDt = Math.min(dt, 0.05);
      this.time += clampedDt;
      this.explodeFlash = Math.max(0, this.explodeFlash - clampedDt * 1.4);
      this.convergeGlow = Math.max(0, this.convergeGlow - clampedDt * 0.9);
      this.shakeIntensity = Math.max(0, this.shakeIntensity - clampedDt * 34);
      if (this.screen === "title") {
        this.visibleTerms += clampedDt * 2.2;
        if (this.visibleTerms > this.n + 3.5) {
          this.visibleTerms = 0;
          this.visualStyle = this.visualStyle === "squares" ? "snowflake" : "squares";
        }
      }
      if (this.screen === "playing" && this.animatingTerms && !this.exploded) {
        const rate = this.mode === "challenge" ? 5.8 : 3.2;
        this.visibleTerms += clampedDt * rate;
        const currentInt = Math.min(this.n, Math.floor(this.visibleTerms));
        if (currentInt > this.lastChimedTerm && currentInt >= 1) {
          this.lastChimedTerm = currentInt;
          this.audio.playTileChime(currentInt, this.r < 0 && currentInt % 2 === 0);
          const terms = computeTerms(this.a1, this.r, currentInt);
          const curSum = terms[terms.length - 1]?.partialSum ?? 0;
          const status = classifySeries(this.a1, this.r);
          if (status === "diverges" && currentInt >= 4 || curSum > 1.015 && currentInt >= 2) {
            const msg = status === "diverges" ? "DIVERGENT EXPLOSION! |r| \u2265 1 \u2014 terms never shrink to zero!" : `GRID OVERFLOW! Partial sum S${currentInt} = ${curSum.toFixed(2)} breached the 1\xD71 frame!`;
            this.triggerGridExplosion(msg, this.mode === "challenge");
          }
        }
        if (this.visibleTerms >= this.n && !this.exploded) {
          this.visibleTerms = this.n;
          this.animatingTerms = false;
          if (this.verifyingChallenge) {
            this.evaluateChallengeCompletion();
          } else if (this.sandboxAutoPlay) {
            this.sandboxAutoPlay = false;
            this.ui.syncMode(this.mode, false);
            if (classifySeries(this.a1, this.r) === "converges") {
              this.convergeGlow = 0.7;
              this.audio.playConvergeChord();
            }
          }
        }
      }
      if (this.nextChallengeTimer > 0 && this.screen === "playing") {
        this.nextChallengeTimer -= clampedDt;
        if (this.nextChallengeTimer <= 0) {
          this.nextChallengeTimer = 0;
          this.loadChallenge(this.challengeIndex + 1);
        }
      }
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const sh = this.shards[i];
        sh.life += clampedDt;
        sh.x += sh.vx * clampedDt;
        sh.y += sh.vy * clampedDt;
        sh.vy += 260 * clampedDt;
        sh.angle += sh.vAngle * clampedDt;
        sh.alpha = Math.max(0, 1 - sh.life / sh.maxLife);
        if (sh.life >= sh.maxLife) {
          this.shards.splice(i, 1);
        }
      }
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.life += clampedDt;
        sp.x += sp.vx * clampedDt;
        sp.y += sp.vy * clampedDt;
        sp.vx *= 0.96;
        sp.vy *= 0.96;
        sp.alpha = Math.max(0, 1 - sp.life / sp.maxLife);
        if (sp.life >= sp.maxLife) {
          this.sparks.splice(i, 1);
        }
      }
    }
    render() {
      this.renderer.render({
        mode: this.mode,
        visualStyle: this.visualStyle,
        a1: this.a1,
        r: this.r,
        n: this.n,
        visibleTerms: this.visibleTerms,
        targetLimit: this.mode === "challenge" ? this.currentChallenge.targetLimit : null,
        exploded: this.exploded,
        explodeFlash: this.explodeFlash,
        convergeGlow: this.convergeGlow,
        shakeIntensity: this.shakeIntensity,
        time: this.time,
        hoveredIndex: this.hoveredIndex,
        shards: this.shards,
        sparks: this.sparks
      });
    }
    loop(now) {
      const dt = (now - this.lastRafTime) / 1e3;
      this.lastRafTime = now;
      if (!this.paused) {
        this.step(dt);
      }
      this.render();
      requestAnimationFrame((t) => this.loop(t));
    }
    registerWindowHandle() {
      const self = this;
      window.game = {
        get state() {
          const terms = computeTerms(self.a1, self.r, self.n);
          const partialSum = terms.length > 0 ? terms[terms.length - 1].partialSum : 0;
          return {
            screen: self.screen,
            mode: self.mode,
            visualStyle: self.visualStyle,
            score: self.score,
            highScore: self.highScore,
            streak: self.streak,
            lives: self.lives,
            challengeIndex: self.challengeIndex,
            a1: self.a1,
            r: self.r,
            n: self.n,
            partialSum,
            limitSum: computeLimit(self.a1, self.r),
            status: classifySeries(self.a1, self.r),
            exploded: self.exploded,
            player: { x: self.a1, y: self.r }
          };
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
          self.lastRafTime = performance.now();
        },
        startChallenge() {
          self.startChallengeRun();
        },
        startSandbox() {
          self.startSandbox();
        },
        setParams(a1, r, n) {
          self.handleParamChange(a1, r, n ?? self.n);
        },
        triggerVerify() {
          self.handlePrimaryAction();
        }
      };
    }
  };
  var app = new InfiniteMosaicLab();
  void app.init();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvY2hhbGxlbmdlcy50cyIsICIuLi9zcmMvbWF0aC50cyIsICIuLi9zcmMvcmVuZGVyZXIudHMiLCAiLi4vc3JjL3VpLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbi8vIEQgbWFqb3IgcGVudGF0b25pYyBmcmVxdWVuY2llcyBmb3IgbHVtaW5vdXMgYXNjZW5kaW5nIGNyeXN0YWxsaW5lIGNoaW1lc1xuY29uc3QgQ0hJTUVfU0NBTEUgPSBbXG4gIDI5My42NiwgLy8gRDRcbiAgMzI5LjYzLCAvLyBFNFxuICAzNjkuOTksIC8vIEYjNFxuICA0NDAuMCwgIC8vIEE0XG4gIDQ5My44OCwgLy8gQjRcbiAgNTg3LjMzLCAvLyBENVxuICA2NTkuMjUsIC8vIEU1XG4gIDczOS45OSwgLy8gRiM1XG4gIDg4MC4wLCAgLy8gQTVcbiAgOTg3Ljc3LCAvLyBCNVxuICAxMTc0LjY2LCAvLyBENlxuICAxMzE4LjUxLCAvLyBFNlxuICAxNDc5Ljk4LCAvLyBGIzZcbl07XG5cbmV4cG9ydCBjbGFzcyBTdHVkaW9BdWRpbyB7XG4gIHByaXZhdGUgbWFuYWdlcjogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGJnbUxvYWRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGJnbVN0YXJ0ZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSB1bmxvY2tlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubWFuYWdlciA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4zNCxcbiAgICAgIHNmeFZvbHVtZTogMC42NSxcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAnaW5maW5pdGVfbW9zYWljX2xhYl9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDI4LFxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIHByZWxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IHRoaXMubWFuYWdlci5sb2FkKHtcbiAgICAgICAgc3R1ZGlvX2JnbTogJ2Fzc2V0cy9hdWRpby9zdHVkaW9fYmdtLm1wMycsXG4gICAgICB9KTtcbiAgICAgIHRoaXMuYmdtTG9hZGVkID0gcmVzLmxvYWRlZC5pbmNsdWRlcygnc3R1ZGlvX2JnbScpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgdGhpcy5iZ21Mb2FkZWQgPSBmYWxzZTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgdW5sb2NrQW5kU3RhcnRCZ20oKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnVubG9ja2VkKSB7XG4gICAgICB0aGlzLm1hbmFnZXIudW5sb2NrKCk7XG4gICAgICB0aGlzLnVubG9ja2VkID0gdHJ1ZTtcbiAgICB9XG4gICAgaWYgKCF0aGlzLmJnbVN0YXJ0ZWQgJiYgdGhpcy5iZ21Mb2FkZWQgJiYgIXRoaXMubWFuYWdlci5pc011dGVkKCkpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLm1hbmFnZXIucGxheUJnbSgnc3R1ZGlvX2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjM0LCBmYWRlTXM6IDkwMCB9KTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIHB1YmxpYyB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHRoaXMubWFuYWdlci51bmxvY2soKTtcbiAgICB0aGlzLnVubG9ja2VkID0gdHJ1ZTtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMubWFuYWdlci50b2dnbGVNdXRlKCk7XG4gICAgaWYgKCFtdXRlZCAmJiAhdGhpcy5iZ21TdGFydGVkICYmIHRoaXMuYmdtTG9hZGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5tYW5hZ2VyLnBsYXlCZ20oJ3N0dWRpb19iZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4zNCwgZmFkZU1zOiA2MDAgfSk7XG4gICAgfVxuICAgIHJldHVybiBtdXRlZDtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5Q2xpY2soaGlnaCA9IGZhbHNlKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tYW5hZ2VyLmNvbnRleHQ7XG4gICAgY29uc3QgZGVzdCA9IHRoaXMubWFuYWdlci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFkZXN0IHx8IHRoaXMubWFuYWdlci5pc011dGVkKCkpIHJldHVybjtcblxuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuXG4gICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoaGlnaCA/IDkyMCA6IDY0MCwgbm93KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoaGlnaCA/IDUyMCA6IDM0MCwgbm93ICsgMC4wNDUpO1xuXG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMTEsIG5vdyk7XG4gICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDAxLCBub3cgKyAwLjA1KTtcblxuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChkZXN0KTtcbiAgICBvc2Muc3RhcnQobm93KTtcbiAgICBvc2Muc3RvcChub3cgKyAwLjA1NSk7XG4gIH1cblxuICBwdWJsaWMgcGxheVRpbGVDaGltZSh0ZXJtSW5kZXg6IG51bWJlciwgaXNOZWdhdGl2ZSA9IGZhbHNlKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tYW5hZ2VyLmNvbnRleHQ7XG4gICAgY29uc3QgZGVzdCA9IHRoaXMubWFuYWdlci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFkZXN0IHx8IHRoaXMubWFuYWdlci5pc011dGVkKCkpIHJldHVybjtcblxuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBub3RlSWR4ID0gTWF0aC5taW4oQ0hJTUVfU0NBTEUubGVuZ3RoIC0gMSwgTWF0aC5tYXgoMCwgdGVybUluZGV4IC0gMSkpO1xuICAgIGNvbnN0IGJhc2VGcmVxID0gQ0hJTUVfU0NBTEVbbm90ZUlkeF0gKiAoaXNOZWdhdGl2ZSA/IDAuOTQzODcgOiAxLjApOyAvLyBzdWJ0bGUgc2VtaXRvbmUgdGludCBmb3IgbmVnYXRpdmUgdGVybXNcblxuICAgIC8vIFByaW1hcnkgY3J5c3RhbGxpbmUgc2luZVxuICAgIGNvbnN0IG9zYzEgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IG9zYzIgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuXG4gICAgb3NjMS50eXBlID0gJ3NpbmUnO1xuICAgIG9zYzEuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGJhc2VGcmVxLCBub3cpO1xuXG4gICAgb3NjMi50eXBlID0gJ3RyaWFuZ2xlJztcbiAgICBvc2MyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShiYXNlRnJlcSAqIDIsIG5vdyk7XG5cbiAgICBjb25zdCBhbXAgPSBNYXRoLm1heCgwLjA1NSwgMC4xNiAtIHRlcm1JbmRleCAqIDAuMDA2KTtcbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIG5vdyk7XG4gICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKGFtcCwgbm93ICsgMC4wMTIpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAwMSwgbm93ICsgMC4zNik7XG5cbiAgICBjb25zdCBnMiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgZzIuZ2Fpbi52YWx1ZSA9IDAuMjI7XG5cbiAgICBvc2MxLmNvbm5lY3QoZ2Fpbik7XG4gICAgb3NjMi5jb25uZWN0KGcyKTtcbiAgICBnMi5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChkZXN0KTtcblxuICAgIG9zYzEuc3RhcnQobm93KTtcbiAgICBvc2MyLnN0YXJ0KG5vdyk7XG4gICAgb3NjMS5zdG9wKG5vdyArIDAuMzgpO1xuICAgIG9zYzIuc3RvcChub3cgKyAwLjM4KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5Q29udmVyZ2VDaG9yZCgpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1hbmFnZXIuY29udGV4dDtcbiAgICBjb25zdCBkZXN0ID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIWRlc3QgfHwgdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKSkgcmV0dXJuO1xuXG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIC8vIFdhcm0gRCBtYWpvciA5dGggY2hvcmQgKEQ0LCBGIzQsIEE0LCBDIzUsIEU1KVxuICAgIGNvbnN0IGZyZXFzID0gWzI5My42NiwgMzY5Ljk5LCA0NDAuMCwgNTU0LjM3LCA2NTkuMjVdO1xuICAgIGZyZXFzLmZvckVhY2goKGYsIGlkeCkgPT4ge1xuICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgb3NjLnR5cGUgPSBpZHggJSAyID09PSAwID8gJ3NpbmUnIDogJ3RyaWFuZ2xlJztcbiAgICAgIGNvbnN0IHN0YXJ0ID0gbm93ICsgaWR4ICogMC4wNDU7XG4gICAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGYsIHN0YXJ0KTtcblxuICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAwMSwgc3RhcnQpO1xuICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMDksIHN0YXJ0ICsgMC4wNCk7XG4gICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIHN0YXJ0ICsgMS4yNSk7XG5cbiAgICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGRlc3QpO1xuICAgICAgb3NjLnN0YXJ0KHN0YXJ0KTtcbiAgICAgIG9zYy5zdG9wKHN0YXJ0ICsgMS4zKTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5RXhwbG9zaW9uKCk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMubWFuYWdlci5jb250ZXh0O1xuICAgIGNvbnN0IGRlc3QgPSB0aGlzLm1hbmFnZXIuc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhZGVzdCB8fCB0aGlzLm1hbmFnZXIuaXNNdXRlZCgpKSByZXR1cm47XG5cbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICAvLyAxLiBTdWItYmFzcyBpbXBhY3QgcnVtYmxlXG4gICAgY29uc3Qgc3ViID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBzdWJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBzdWIudHlwZSA9ICdzYXd0b290aCc7XG4gICAgc3ViLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxMTUsIG5vdyk7XG4gICAgc3ViLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDI4LCBub3cgKyAwLjY1KTtcblxuICAgIGNvbnN0IHN1YkZpbHRlciA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICBzdWJGaWx0ZXIudHlwZSA9ICdsb3dwYXNzJztcbiAgICBzdWJGaWx0ZXIuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDI4MCwgbm93KTtcblxuICAgIHN1YkdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjI4LCBub3cpO1xuICAgIHN1YkdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAwMSwgbm93ICsgMC43Mik7XG5cbiAgICBzdWIuY29ubmVjdChzdWJGaWx0ZXIpO1xuICAgIHN1YkZpbHRlci5jb25uZWN0KHN1YkdhaW4pO1xuICAgIHN1YkdhaW4uY29ubmVjdChkZXN0KTtcbiAgICBzdWIuc3RhcnQobm93KTtcbiAgICBzdWIuc3RvcChub3cgKyAwLjc1KTtcblxuICAgIC8vIDIuIENyeXN0YWxsaW5lIGdsYXNzIHNoYXR0ZXIgbm9pc2UgYnVyc3RcbiAgICBjb25zdCBidWZMZW4gPSBNYXRoLmZsb29yKGN0eC5zYW1wbGVSYXRlICogMC41NSk7XG4gICAgY29uc3QgYnVmID0gY3R4LmNyZWF0ZUJ1ZmZlcigxLCBidWZMZW4sIGN0eC5zYW1wbGVSYXRlKTtcbiAgICBjb25zdCBkYXRhID0gYnVmLmdldENoYW5uZWxEYXRhKDApO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgYnVmTGVuOyBpKyspIHtcbiAgICAgIGRhdGFbaV0gPSAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIE1hdGguZXhwKC1pIC8gKGN0eC5zYW1wbGVSYXRlICogMC4xNCkpO1xuICAgIH1cbiAgICBjb25zdCBub2lzZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICBub2lzZS5idWZmZXIgPSBidWY7XG5cbiAgICBjb25zdCBiYW5kID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgIGJhbmQudHlwZSA9ICdiYW5kcGFzcyc7XG4gICAgYmFuZC5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMjIwMCwgbm93KTtcbiAgICBiYW5kLlEudmFsdWUgPSAxLjQ7XG5cbiAgICBjb25zdCBuR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgbkdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjI2LCBub3cpO1xuICAgIG5HYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIG5vdyArIDAuNTUpO1xuXG4gICAgbm9pc2UuY29ubmVjdChiYW5kKTtcbiAgICBiYW5kLmNvbm5lY3QobkdhaW4pO1xuICAgIG5HYWluLmNvbm5lY3QoZGVzdCk7XG4gICAgbm9pc2Uuc3RhcnQobm93KTtcblxuICAgIC8vIDMuIERpc3NvbmFudCBtZXRhbGxpYyBzaGFyZCBwaW5nc1xuICAgIFsxMzgwLCAxNzkwLCAyMzEwLCA5OTVdLmZvckVhY2goKGZyZXEsIGkpID0+IHtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBjb25zdCBnID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHQwID0gbm93ICsgaSAqIDAuMDM7XG4gICAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZnJlcSwgdDApO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKGZyZXEgKiAwLjc4LCB0MCArIDAuMjIpO1xuICAgICAgZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDc1LCB0MCk7XG4gICAgICBnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIHQwICsgMC4yNSk7XG4gICAgICBvc2MuY29ubmVjdChnKTtcbiAgICAgIGcuY29ubmVjdChkZXN0KTtcbiAgICAgIG9zYy5zdGFydCh0MCk7XG4gICAgICBvc2Muc3RvcCh0MCArIDAuMjYpO1xuICAgIH0pO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgQ2hhbGxlbmdlIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBDSEFMTEVOR0VTOiBSZWFkb25seUFycmF5PENoYWxsZW5nZT4gPSBbXG4gIHtcbiAgICBpZDogMSxcbiAgICB0aXRsZTogJ0NsYXNzaWMgSGFsdmluZyBNb3NhaWMnLFxuICAgIHByb21wdDogJ1RpbGUgMS8yICsgMS80ICsgMS84ICsgXHUyMDI2IHRvIGZpbGwgdGhlIGVudGlyZSAxXHUwMEQ3MSBmcmFtZSBjbGVhbmx5LiBLZWVwIHIgPSAwLjUwIGFuZCB0dW5lIGFcdTIwODEgdG8gcmVhY2ggU1x1MjIxRSA9IDEuMDAuJyxcbiAgICB0YXJnZXRMaW1pdDogMS4wLFxuICAgIHRvbGVyYW5jZTogMC4wMTUsXG4gICAgbG9ja2VkUjogMC41LFxuICAgIHN0YXJ0QTE6IDAuMjUsXG4gICAgc3RhcnRSOiAwLjUsXG4gICAgcHJlZmVycmVkU3R5bGU6ICdzcXVhcmVzJyxcbiAgICBpbmRleEJhc2U6IDEsXG4gIH0sXG4gIHtcbiAgICBpZDogMixcbiAgICB0aXRsZTogJ0hhbGYtRnJhbWUgQ29udmVyZ2VuY2UnLFxuICAgIHByb21wdDogJ0RlY29kZSBcdTAzQTMobj0xXHUyMTkyXHUyMjFFKSBhXHUyMDgxXHUwMEI3KDAuNSlcdTIwN0ZcdTIwN0JcdTAwQjkgc28gdGhlIG1vc2FpYyBoYWx0cyBleGFjdGx5IGF0IHRoZSBnbG93aW5nIGxpbWl0IGxpbmUgU1x1MjIxRSA9IDAuNTAuJyxcbiAgICB0YXJnZXRMaW1pdDogMC41LFxuICAgIHRvbGVyYW5jZTogMC4wMTUsXG4gICAgbG9ja2VkUjogMC41LFxuICAgIHN0YXJ0QTE6IDAuNDUsXG4gICAgc3RhcnRSOiAwLjUsXG4gICAgcHJlZmVycmVkU3R5bGU6ICdzcXVhcmVzJyxcbiAgICBpbmRleEJhc2U6IDEsXG4gIH0sXG4gIHtcbiAgICBpZDogMyxcbiAgICB0aXRsZTogJ1R1bmUgdGhlIENvbW1vbiBSYXRpbycsXG4gICAgcHJvbXB0OiAnRmlyc3QgdGVybSBpcyBsb2NrZWQgYXQgYVx1MjA4MSA9IDAuNjAuIFR1bmUgY29tbW9uIHJhdGlvIHIgc28gdGhlIHNlcmllcyBjb252ZXJnZXMgY2xlYW5seSB0byBTXHUyMjFFID0gMC43NS4nLFxuICAgIHRhcmdldExpbWl0OiAwLjc1LFxuICAgIHRvbGVyYW5jZTogMC4wMTUsXG4gICAgbG9ja2VkQTE6IDAuNixcbiAgICBzdGFydEExOiAwLjYsXG4gICAgc3RhcnRSOiAwLjUsXG4gICAgcHJlZmVycmVkU3R5bGU6ICdzcXVhcmVzJyxcbiAgICBpbmRleEJhc2U6IDEsXG4gIH0sXG4gIHtcbiAgICBpZDogNCxcbiAgICB0aXRsZTogJ0ZyYWN0YWwgU25vd2ZsYWtlIEJsb29tJyxcbiAgICBwcm9tcHQ6ICdTd2l0Y2ggdG8gU25vd2ZsYWtlIGNyeXN0YWxzISBTZXQgYVx1MjA4MSBhbmQgciBzbyB0aGUgcmVjdXJzaXZlIHBldGFscyBjb252ZXJnZSByaWdodCBvbnRvIHRoZSBTXHUyMjFFID0gMC44MCBsaW1pdCByaW5nLicsXG4gICAgdGFyZ2V0TGltaXQ6IDAuOCxcbiAgICB0b2xlcmFuY2U6IDAuMDE1LFxuICAgIHN0YXJ0QTE6IDAuMixcbiAgICBzdGFydFI6IDAuNCxcbiAgICBwcmVmZXJyZWRTdHlsZTogJ3Nub3dmbGFrZScsXG4gICAgaW5kZXhCYXNlOiAxLFxuICB9LFxuICB7XG4gICAgaWQ6IDUsXG4gICAgdGl0bGU6ICdaZXJvLUluZGV4ZWQgU2lnbWEnLFxuICAgIHByb21wdDogJ0RlY29kZSBcdTAzQTMoaz0wXHUyMTkyXHUyMjFFKSAwLjI1IFx1MDBCNyByXHUxRDRGID0gMS4wMC4gTm90aWNlIGs9MCBtZWFucyB0aGUgZmlyc3QgdGVybSBpcyBhXHUyMDgxID0gMC4yNSEgRmluZCByIHRvIGZpbGwgdGhlIDFcdTAwRDcxIGZyYW1lLicsXG4gICAgdGFyZ2V0TGltaXQ6IDEuMCxcbiAgICB0b2xlcmFuY2U6IDAuMDE1LFxuICAgIGxvY2tlZEExOiAwLjI1LFxuICAgIHN0YXJ0QTE6IDAuMjUsXG4gICAgc3RhcnRSOiAwLjQsXG4gICAgcHJlZmVycmVkU3R5bGU6ICdzcXVhcmVzJyxcbiAgICBpbmRleEJhc2U6IDAsXG4gIH0sXG4gIHtcbiAgICBpZDogNixcbiAgICB0aXRsZTogJ1RhbWUgdGhlIERpdmVyZ2VudCBHcmlkJyxcbiAgICBwcm9tcHQ6ICdXQVJOSU5HOiByID0gMS4xMCBkaXZlcmdlcyBhbmQgd2lsbCBzaGF0dGVyIHRoZSBmcmFtZSEgU3RhYmlsaXplIHxyfCA8IDEgYW5kIHR1bmUgYVx1MjA4MSB0byBjb252ZXJnZSBhdCBTXHUyMjFFID0gMC42MC4nLFxuICAgIHRhcmdldExpbWl0OiAwLjYsXG4gICAgdG9sZXJhbmNlOiAwLjAxNSxcbiAgICBzdGFydEExOiAwLjQ1LFxuICAgIHN0YXJ0UjogMS4xLFxuICAgIHByZWZlcnJlZFN0eWxlOiAnc3F1YXJlcycsXG4gICAgaW5kZXhCYXNlOiAxLFxuICB9LFxuICB7XG4gICAgaWQ6IDcsXG4gICAgdGl0bGU6ICdBbHRlcm5hdGluZyBDb252ZXJnZW5jZScsXG4gICAgcHJvbXB0OiAnV2l0aCBuZWdhdGl2ZSByYXRpbyByID0gXHUyMjEyMC41MCwgcGFydGlhbCBzdW1zIG9zY2lsbGF0ZSBhcm91bmQgdGhlIGxpbWl0ISBUdW5lIGFcdTIwODEgc28gdGhlIHNlcmllcyBzZXR0bGVzIGF0IFNcdTIyMUUgPSAwLjUwLicsXG4gICAgdGFyZ2V0TGltaXQ6IDAuNSxcbiAgICB0b2xlcmFuY2U6IDAuMDE1LFxuICAgIGxvY2tlZFI6IC0wLjUsXG4gICAgc3RhcnRBMTogMC40NSxcbiAgICBzdGFydFI6IC0wLjUsXG4gICAgcHJlZmVycmVkU3R5bGU6ICdzcXVhcmVzJyxcbiAgICBpbmRleEJhc2U6IDEsXG4gIH0sXG4gIHtcbiAgICBpZDogOCxcbiAgICB0aXRsZTogJ0NyeXN0YWxsaW5lIFNub3dmbGFrZSBSYXRpbycsXG4gICAgcHJvbXB0OiAnRmlyc3QgdGVybSBpcyBsb2NrZWQgYXQgYVx1MjA4MSA9IDAuMzAuIFR1bmUgciBzbyB0aGUgaW5maW5pdGUgc25vd2ZsYWtlIGZpbGxzIHRoZSBleGFjdCAxXHUwMEQ3MSBib3VuZGFyeSAoU1x1MjIxRSA9IDEuMDApLicsXG4gICAgdGFyZ2V0TGltaXQ6IDEuMCxcbiAgICB0b2xlcmFuY2U6IDAuMDE1LFxuICAgIGxvY2tlZEExOiAwLjMsXG4gICAgc3RhcnRBMTogMC4zLFxuICAgIHN0YXJ0UjogMC4zNSxcbiAgICBwcmVmZXJyZWRTdHlsZTogJ3Nub3dmbGFrZScsXG4gICAgaW5kZXhCYXNlOiAxLFxuICB9LFxuICB7XG4gICAgaWQ6IDksXG4gICAgdGl0bGU6ICdEYW1wZWQgT3NjaWxsYXRpb24nLFxuICAgIHByb21wdDogJ1VzZSBhIG5lZ2F0aXZlIGNvbW1vbiByYXRpbyAociA8IDApIHdpdGggYVx1MjA4MSA9IDAuOTAgc28gdGhlIGFsdGVybmF0aW5nIHRpbGVzIGNvbnZlcmdlIHByZWNpc2VseSB0byBTXHUyMjFFID0gMC42MC4nLFxuICAgIHRhcmdldExpbWl0OiAwLjYsXG4gICAgdG9sZXJhbmNlOiAwLjAxNSxcbiAgICBsb2NrZWRBMTogMC45LFxuICAgIHN0YXJ0QTE6IDAuOSxcbiAgICBzdGFydFI6IC0wLjE1LFxuICAgIHByZWZlcnJlZFN0eWxlOiAnc3F1YXJlcycsXG4gICAgaW5kZXhCYXNlOiAxLFxuICB9LFxuICB7XG4gICAgaWQ6IDEwLFxuICAgIHRpdGxlOiAnUHJlY2lzaW9uIEFzeW1wdG90ZScsXG4gICAgcHJvbXB0OiAnRnJlZSB0dW5pbmc6IENob29zZSBhbnkgY29udmVyZ2VudCBwYWlyIChhXHUyMDgxLCByKSB3aXRoIHxyfCA8IDEgdGhhdCBsYW5kcyBjbGVhbmx5IG9uIFNcdTIyMUUgPSAwLjcwIHdpdGhvdXQgb3ZlcnNob290aW5nLicsXG4gICAgdGFyZ2V0TGltaXQ6IDAuNyxcbiAgICB0b2xlcmFuY2U6IDAuMDE1LFxuICAgIHN0YXJ0QTE6IDAuMixcbiAgICBzdGFydFI6IDAuMixcbiAgICBwcmVmZXJyZWRTdHlsZTogJ3NxdWFyZXMnLFxuICAgIGluZGV4QmFzZTogMSxcbiAgfSxcbiAge1xuICAgIGlkOiAxMSxcbiAgICB0aXRsZTogJ0hpZ2gtUmF0aW8gU25vd2ZsYWtlJyxcbiAgICBwcm9tcHQ6ICdIaWdoIHJhdGlvcyBjb252ZXJnZSBzbG93bHkhIExvY2sgYVx1MjA4MSA9IDAuMjAgYW5kIGZpbmQgciBzbyB0aGUgaW5maW5pdGUgc25vd2ZsYWtlIGNvbnZlcmdlcyB0byBTXHUyMjFFID0gMS4wMC4nLFxuICAgIHRhcmdldExpbWl0OiAxLjAsXG4gICAgdG9sZXJhbmNlOiAwLjAxNSxcbiAgICBsb2NrZWRBMTogMC4yLFxuICAgIHN0YXJ0QTE6IDAuMixcbiAgICBzdGFydFI6IDAuNSxcbiAgICBwcmVmZXJyZWRTdHlsZTogJ3Nub3dmbGFrZScsXG4gICAgaW5kZXhCYXNlOiAxLFxuICB9LFxuICB7XG4gICAgaWQ6IDEyLFxuICAgIHRpdGxlOiAnTWFzdGVyIEdlb21ldGVyIEZpbmFsZScsXG4gICAgcHJvbXB0OiAnU3RhcnRzIGRpdmVyZ2VudCBhdCByID0gMS4xNSEgUmVzY3VlIHRoZSBtb3NhaWMgYW5kIGhpdCBTXHUyMjFFID0gMC44MCB3aXRoIHByZWNpc2lvbi4nLFxuICAgIHRhcmdldExpbWl0OiAwLjgsXG4gICAgdG9sZXJhbmNlOiAwLjAxNSxcbiAgICBzdGFydEExOiAwLjQsXG4gICAgc3RhcnRSOiAxLjE1LFxuICAgIHByZWZlcnJlZFN0eWxlOiAnc25vd2ZsYWtlJyxcbiAgICBpbmRleEJhc2U6IDEsXG4gIH0sXG5dO1xuXG4vLyBDbGVhbiBleGFjdCBwYWlycyBmb3IgZW5kbGVzcyBjaGFsbGVuZ2VzIGJleW9uZCAjMTJcbmNvbnN0IEVORExFU1NfVEFSR0VUUzogUmVhZG9ubHlBcnJheTx7IGExOiBudW1iZXI7IHI6IG51bWJlcjsgdGFyZ2V0OiBudW1iZXIgfT4gPSBbXG4gIHsgYTE6IDAuNDUsIHI6IDAuMjUsIHRhcmdldDogMC42IH0sXG4gIHsgYTE6IDAuMzUsIHI6IDAuNSwgdGFyZ2V0OiAwLjcgfSxcbiAgeyBhMTogMC42LCByOiAwLjIsIHRhcmdldDogMC43NSB9LFxuICB7IGExOiAwLjQsIHI6IDAuNSwgdGFyZ2V0OiAwLjggfSxcbiAgeyBhMTogMC40NSwgcjogMC41LCB0YXJnZXQ6IDAuOSB9LFxuICB7IGExOiAwLjMsIHI6IDAuNywgdGFyZ2V0OiAxLjAgfSxcbiAgeyBhMTogMC43NSwgcjogLTAuNSwgdGFyZ2V0OiAwLjUgfSxcbiAgeyBhMTogMC45LCByOiAtMC41LCB0YXJnZXQ6IDAuNiB9LFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIGdldENoYWxsZW5nZShpbmRleDogbnVtYmVyKTogQ2hhbGxlbmdlIHtcbiAgaWYgKGluZGV4IDwgQ0hBTExFTkdFUy5sZW5ndGgpIHtcbiAgICByZXR1cm4gQ0hBTExFTkdFU1tpbmRleF07XG4gIH1cbiAgY29uc3Qgc3BlYyA9IEVORExFU1NfVEFSR0VUU1tpbmRleCAlIEVORExFU1NfVEFSR0VUUy5sZW5ndGhdO1xuICBjb25zdCBsb2NrQTEgPSBpbmRleCAlIDIgPT09IDA7XG4gIHJldHVybiB7XG4gICAgaWQ6IGluZGV4ICsgMSxcbiAgICB0aXRsZTogYE1hc3RlciBTZXJpZXMgIyR7aW5kZXggKyAxfWAsXG4gICAgcHJvbXB0OiBsb2NrQTFcbiAgICAgID8gYEZpcnN0IHRlcm0gaXMgbG9ja2VkIGF0IGFcdTIwODEgPSAke3NwZWMuYTEudG9GaXhlZCgyKX0uIFR1bmUgciB0byBjb252ZXJnZSBjbGVhbmx5IGF0IFNcdTIyMUUgPSAke3NwZWMudGFyZ2V0LnRvRml4ZWQoMil9LmBcbiAgICAgIDogYENvbW1vbiByYXRpbyBpcyBsb2NrZWQgYXQgciA9ICR7c3BlYy5yLnRvRml4ZWQoMil9LiBUdW5lIGFcdTIwODEgdG8gY29udmVyZ2UgY2xlYW5seSBhdCBTXHUyMjFFID0gJHtzcGVjLnRhcmdldC50b0ZpeGVkKDIpfS5gLFxuICAgIHRhcmdldExpbWl0OiBzcGVjLnRhcmdldCxcbiAgICB0b2xlcmFuY2U6IDAuMDE1LFxuICAgIGxvY2tlZEExOiBsb2NrQTEgPyBzcGVjLmExIDogdW5kZWZpbmVkLFxuICAgIGxvY2tlZFI6IGxvY2tBMSA/IHVuZGVmaW5lZCA6IHNwZWMucixcbiAgICBzdGFydEExOiBsb2NrQTEgPyBzcGVjLmExIDogMC4yNSxcbiAgICBzdGFydFI6IGxvY2tBMSA/IDAuMzUgOiBzcGVjLnIsXG4gICAgcHJlZmVycmVkU3R5bGU6IGluZGV4ICUgMyA9PT0gMCA/ICdzbm93Zmxha2UnIDogJ3NxdWFyZXMnLFxuICAgIGluZGV4QmFzZTogMSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBDb252ZXJnZW5jZVN0YXR1cywgU25vd2ZsYWtlTGF5ZXIsIFRlcm1JbmZvLCBUaWxlUmVjdCB9IGZyb20gJy4vdHlwZXMnO1xuXG4vLyBKZXdlbC10b25lZCBnZW9tZXRyaWMgbW9zYWljIHBhbGV0dGVcbmV4cG9ydCBjb25zdCBKRVdFTF9QQUxFVFRFOiBSZWFkb25seUFycmF5PHsgZmlsbDogc3RyaW5nOyBhY2NlbnQ6IHN0cmluZyB9PiA9IFtcbiAgeyBmaWxsOiAnIzJjOGNmZicsIGFjY2VudDogJyM4MGM4ZmYnIH0sIC8vIFNhcHBoaXJlXG4gIHsgZmlsbDogJyMyMmM5OTcnLCBhY2NlbnQ6ICcjN2NmNWNkJyB9LCAvLyBFbWVyYWxkXG4gIHsgZmlsbDogJyM4ZTYzZmYnLCBhY2NlbnQ6ICcjYzliMGZmJyB9LCAvLyBBbWV0aHlzdFxuICB7IGZpbGw6ICcjZTVhOTNjJywgYWNjZW50OiAnI2ZmZTE4YycgfSwgLy8gQW1iZXIgR29sZFxuICB7IGZpbGw6ICcjMjBiZmQ4JywgYWNjZW50OiAnIzg1ZjBmZicgfSwgLy8gVHVycXVvaXNlXG4gIHsgZmlsbDogJyNlODVkODgnLCBhY2NlbnQ6ICcjZmZhM2JmJyB9LCAvLyBSdWJ5IFJvc2VcbiAgeyBmaWxsOiAnIzRmN2NmZicsIGFjY2VudDogJyM5Y2I4ZmYnIH0sIC8vIENvYmFsdFxuICB7IGZpbGw6ICcjNGJkNDZiJywgYWNjZW50OiAnI2EyZjViNCcgfSwgLy8gSmFkZVxuXTtcblxuY29uc3QgS05PV05fRlJBQ1RJT05TOiBSZWFkb25seUFycmF5PFtudW1iZXIsIHN0cmluZ10+ID0gW1xuICBbMC4wMzEyNSwgJzEvMzInXSxcbiAgWzAuMDUsICcxLzIwJ10sXG4gIFswLjA2MjUsICcxLzE2J10sXG4gIFswLjEsICcxLzEwJ10sXG4gIFswLjEyNSwgJzEvOCddLFxuICBbMC4xNSwgJzMvMjAnXSxcbiAgWzAuMiwgJzEvNSddLFxuICBbMC4yNSwgJzEvNCddLFxuICBbMC4zLCAnMy8xMCddLFxuICBbMC4zMzMzLCAnMS8zJ10sXG4gIFswLjM1LCAnNy8yMCddLFxuICBbMC40LCAnMi81J10sXG4gIFswLjQ1LCAnOS8yMCddLFxuICBbMC41LCAnMS8yJ10sXG4gIFswLjU1LCAnMTEvMjAnXSxcbiAgWzAuNiwgJzMvNSddLFxuICBbMC42NSwgJzEzLzIwJ10sXG4gIFswLjY2NjcsICcyLzMnXSxcbiAgWzAuNywgJzcvMTAnXSxcbiAgWzAuNzUsICczLzQnXSxcbiAgWzAuOCwgJzQvNSddLFxuICBbMC44NSwgJzE3LzIwJ10sXG4gIFswLjksICc5LzEwJ10sXG4gIFswLjk1LCAnMTkvMjAnXSxcbiAgWzEuMCwgJzEnXSxcbiAgWzEuMDUsICcyMS8yMCddLFxuICBbMS4xLCAnMTEvMTAnXSxcbiAgWzEuMiwgJzYvNSddLFxuICBbMS4yNSwgJzUvNCddLFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdEZyYWN0aW9uKHZhbDogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3Qgc2lnbiA9IHZhbCA8IC0xZS02ID8gJ1x1MjIxMicgOiAnJztcbiAgY29uc3QgYWJzID0gTWF0aC5hYnModmFsKTtcbiAgZm9yIChjb25zdCBbbnVtLCBsYWJlbF0gb2YgS05PV05fRlJBQ1RJT05TKSB7XG4gICAgaWYgKE1hdGguYWJzKGFicyAtIG51bSkgPCAwLjAwMjUpIHtcbiAgICAgIHJldHVybiBgJHtzaWdufSR7bGFiZWx9YDtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGAke3NpZ259JHthYnMudG9GaXhlZCgyKX1gO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybWF0VmFsdWVXaXRoRnJhY3Rpb24odmFsOiBudW1iZXIpOiBzdHJpbmcge1xuICBjb25zdCBjbGVhbiA9IE1hdGguYWJzKHZhbCkgPCAxZS02ID8gMCA6IHZhbDtcbiAgY29uc3QgZGVjID0gY2xlYW4udG9GaXhlZCgyKTtcbiAgY29uc3QgZnJhYyA9IGZvcm1hdEZyYWN0aW9uKGNsZWFuKTtcbiAgaWYgKGZyYWMuaW5jbHVkZXMoJy8nKSkge1xuICAgIHJldHVybiBgJHtkZWN9ICgke2ZyYWN9KWA7XG4gIH1cbiAgcmV0dXJuIGRlYztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNvbXB1dGVMaW1pdChhMTogbnVtYmVyLCByOiBudW1iZXIpOiBudW1iZXIgfCBudWxsIHtcbiAgaWYgKE1hdGguYWJzKHIpID49IDEgLSAxZS05KSByZXR1cm4gbnVsbDtcbiAgcmV0dXJuIGExIC8gKDEgLSByKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNsYXNzaWZ5U2VyaWVzKGExOiBudW1iZXIsIHI6IG51bWJlcik6IENvbnZlcmdlbmNlU3RhdHVzIHtcbiAgaWYgKE1hdGguYWJzKHIpID49IDEgLSAxZS05KSByZXR1cm4gJ2RpdmVyZ2VzJztcbiAgY29uc3QgbGltaXQgPSBhMSAvICgxIC0gcik7XG4gIGlmIChsaW1pdCA+IDEuMDA1IHx8IGxpbWl0IDwgLTAuMDA1KSByZXR1cm4gJ292ZXJmbG93JztcbiAgLy8gQWxzbyBjaGVjayBmaXJzdCB0ZXJtIGRvZXNuJ3QgZXhjZWVkIDEuMDA1XG4gIGlmIChhMSA+IDEuMDA1KSByZXR1cm4gJ292ZXJmbG93JztcbiAgcmV0dXJuICdjb252ZXJnZXMnO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY29tcHV0ZVRlcm1zKGExOiBudW1iZXIsIHI6IG51bWJlciwgY291bnQ6IG51bWJlcik6IFRlcm1JbmZvW10ge1xuICBjb25zdCB0ZXJtczogVGVybUluZm9bXSA9IFtdO1xuICBsZXQgc3VtID0gMDtcbiAgZm9yIChsZXQgaSA9IDE7IGkgPD0gY291bnQ7IGkrKykge1xuICAgIGNvbnN0IHZhbCA9IGExICogTWF0aC5wb3cociwgaSAtIDEpO1xuICAgIHN1bSArPSB2YWw7XG4gICAgdGVybXMucHVzaCh7IGluZGV4OiBpLCB2YWx1ZTogdmFsLCBwYXJ0aWFsU3VtOiBzdW0gfSk7XG4gIH1cbiAgcmV0dXJuIHRlcm1zO1xufVxuXG4vKipcbiAqIEdlbmVyYXRlcyBtYXRoZW1hdGljYWxseSBleGFjdCBhcmVhLXByZXNlcnZpbmcgc2hyaW5raW5nIHNxdWFyZXMvcmVjdGFuZ2xlc1xuICogaW5zaWRlIHRoZSAxeDEgZnJhbWUgWzAsIDFdIHggWzAsIDFdLlxuICpcbiAqIFdoZW4gciA+PSAwIGFuZCBjb252ZXJnZXMgKFNfaW5mIDw9IDEpOlxuICogICBXZSBwYXJ0aXRpb24gdGhlIGV4YWN0IHJlY3RhbmdsZSBbMCwgU19pbmZdIHggWzAsIDFdIChhcmVhID0gU19pbmYpLlxuICogICBBdCBlYWNoIHN0ZXAgbiwgdGVybSBhX24gZXF1YWxzICgxIC0gcikgb2YgdGhlIHJlbWFpbmluZyBhcmVhIVxuICogICBBbHRlcm5hdGluZyB2ZXJ0aWNhbCBhbmQgaG9yaXpvbnRhbCBzbGljZXMgcHJvZHVjZXMgYW4gaWNvbmljIHNocmlua2luZy1zcXVhcmVcbiAqICAgbW9zYWljIHdob3NlIHRvdGFsIGZpbGxlZCBhcmVhIGVxdWFscyBTX04gYW5kIGFzeW1wdG90aWNhbGx5IGZpbGxzIHJpZ2h0IHVwXG4gKiAgIHRvIHRoZSBnbG93aW5nIHZlcnRpY2FsIGxpbWl0IGxpbmUgYXQgeCA9IFNfaW5mLlxuICpcbiAqIFdoZW4gLTEgPCByIDwgMCAoYWx0ZXJuYXRpbmcgc2VyaWVzKTpcbiAqICAgUG9zaXRpdmUgdGVybXMgZXh0ZW5kIHJpZ2h0IGFsb25nIHRoZSAxeDEgZnJhbWUsIG5lZ2F0aXZlIHRlcm1zIGZvbGQgYmFjayBsZWZ0XG4gKiAgIGFzIHRyYW5zbHVjZW50IHJ1YnkvYW1iZXIgc3VidHJhY3RpdmUgb3ZlcmxheXMsIHZpc3VhbGx5IG9zY2lsbGF0aW5nIGFyb3VuZCBTX2luZi5cbiAqXG4gKiBXaGVuIGRpdmVyZ2VudCAofHJ8ID49IDEpIG9yIG92ZXJmbG93aW5nIChTX2luZiA+IDEpOlxuICogICBUZXJtcyB0aWxlIGxlZnQtdG8tcmlnaHQgYW5kIHZpc2libHkgYnJlYWNoIHggPiAxLjAgdG8gaWxsdXN0cmF0ZSBvdmVyZmxvdy9leHBsb3Npb24uXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBidWlsZFNxdWFyZVRpbGVzKGExOiBudW1iZXIsIHI6IG51bWJlciwgY291bnQ6IG51bWJlcik6IFRpbGVSZWN0W10ge1xuICBjb25zdCB0ZXJtcyA9IGNvbXB1dGVUZXJtcyhhMSwgciwgY291bnQpO1xuICBjb25zdCBzdGF0dXMgPSBjbGFzc2lmeVNlcmllcyhhMSwgcik7XG4gIGNvbnN0IHRpbGVzOiBUaWxlUmVjdFtdID0gW107XG5cbiAgaWYgKHN0YXR1cyA9PT0gJ2NvbnZlcmdlcycgJiYgciA+PSAwKSB7XG4gICAgY29uc3QgbGltaXQgPSBNYXRoLm1heCgwLjAwMSwgYTEgLyAoMSAtIHIpKTtcbiAgICBsZXQgcnggPSAwO1xuICAgIGxldCByeSA9IDA7XG4gICAgbGV0IHJ3ID0gbGltaXQ7XG4gICAgbGV0IHJoID0gMS4wO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0ZXJtcy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgdCA9IHRlcm1zW2ldO1xuICAgICAgY29uc3QgcGFsID0gSkVXRUxfUEFMRVRURVtpICUgSkVXRUxfUEFMRVRURS5sZW5ndGhdO1xuICAgICAgY29uc3Qgc2xpY2VGcmFjID0gMSAtIHI7IC8vIGV4YWN0IHByb3BvcnRpb24gb2YgcmVtYWluaW5nIGJveCFcblxuICAgICAgbGV0IHR4OiBudW1iZXI7XG4gICAgICBsZXQgdHk6IG51bWJlcjtcbiAgICAgIGxldCB0dzogbnVtYmVyO1xuICAgICAgbGV0IHRoOiBudW1iZXI7XG5cbiAgICAgIC8vIEFsdGVybmF0ZSB2ZXJ0aWNhbCBhbmQgaG9yaXpvbnRhbCBjdXRzIChrZWVwaW5nIGFzcGVjdCByYXRpb3MgcGxlYXNpbmdseSBzcXVhcmUtbGlrZSlcbiAgICAgIGNvbnN0IGN1dFZlcnRpY2FsID0gaSA9PT0gMCA/IHRydWUgOiBydyA+PSByaDtcbiAgICAgIGlmIChjdXRWZXJ0aWNhbCkge1xuICAgICAgICB0eCA9IHJ4O1xuICAgICAgICB0eSA9IHJ5O1xuICAgICAgICB0dyA9IHJ3ICogc2xpY2VGcmFjO1xuICAgICAgICB0aCA9IHJoO1xuICAgICAgICByeCArPSB0dztcbiAgICAgICAgcncgLT0gdHc7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0eCA9IHJ4O1xuICAgICAgICB0eSA9IHJ5O1xuICAgICAgICB0dyA9IHJ3O1xuICAgICAgICB0aCA9IHJoICogc2xpY2VGcmFjO1xuICAgICAgICByeSArPSB0aDtcbiAgICAgICAgcmggLT0gdGg7XG4gICAgICB9XG5cbiAgICAgIHRpbGVzLnB1c2goe1xuICAgICAgICBpbmRleDogdC5pbmRleCxcbiAgICAgICAgeDogdHgsXG4gICAgICAgIHk6IHR5LFxuICAgICAgICB3OiBNYXRoLm1heCgwLCB0dyksXG4gICAgICAgIGg6IE1hdGgubWF4KDAsIHRoKSxcbiAgICAgICAgdmFsdWU6IHQudmFsdWUsXG4gICAgICAgIHBhcnRpYWxTdW06IHQucGFydGlhbFN1bSxcbiAgICAgICAgaXNOZWdhdGl2ZTogZmFsc2UsXG4gICAgICAgIG92ZXJmbG93ZWQ6IGZhbHNlLFxuICAgICAgICBjb2xvcjogcGFsLmZpbGwsXG4gICAgICAgIGFjY2VudDogcGFsLmFjY2VudCxcbiAgICAgIH0pO1xuICAgIH1cbiAgICByZXR1cm4gdGlsZXM7XG4gIH1cblxuICBpZiAoc3RhdHVzID09PSAnY29udmVyZ2VzJyAmJiByIDwgMCkge1xuICAgIC8vIEFsdGVybmF0aW5nIGNvbnZlcmdlbnQgc2VyaWVzOiBzaG93IG9zY2lsbGF0b3J5IHN0ZXBwaW5nIHN0cmlwcyBjb252ZXJnaW5nIHRvIHggPSBTX2luZlxuICAgIGxldCBjdXJzb3IgPSAwO1xuICAgIGNvbnN0IGJhbmRDb3VudCA9IE1hdGgubWluKHRlcm1zLmxlbmd0aCwgMTApO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGVybXMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IHQgPSB0ZXJtc1tpXTtcbiAgICAgIGNvbnN0IGlzTmVnID0gdC52YWx1ZSA8IDA7XG4gICAgICBjb25zdCBuZXh0Q3Vyc29yID0gY3Vyc29yICsgdC52YWx1ZTtcbiAgICAgIGNvbnN0IGxlZnQgPSBNYXRoLm1pbihjdXJzb3IsIG5leHRDdXJzb3IpO1xuICAgICAgY29uc3Qgd2lkdGggPSBNYXRoLmFicyh0LnZhbHVlKTtcbiAgICAgIGNvbnN0IGJhbmRZID0gaSA8IGJhbmRDb3VudCA/IChpIC8gYmFuZENvdW50KSAqIDAuODggKyAwLjA2IDogMC40NTtcbiAgICAgIGNvbnN0IGJhbmRIID0gaSA8IGJhbmRDb3VudCA/IE1hdGgubWF4KDAuMDYsIDAuODQgLyBiYW5kQ291bnQpIDogMC4wODtcbiAgICAgIGNvbnN0IHBhbCA9IGlzTmVnXG4gICAgICAgID8geyBmaWxsOiAnI2U4NWQ4OCcsIGFjY2VudDogJyNmZjllYjgnIH1cbiAgICAgICAgOiBKRVdFTF9QQUxFVFRFWyhNYXRoLmZsb29yKGkgLyAyKSkgJSBKRVdFTF9QQUxFVFRFLmxlbmd0aF07XG5cbiAgICAgIHRpbGVzLnB1c2goe1xuICAgICAgICBpbmRleDogdC5pbmRleCxcbiAgICAgICAgeDogbGVmdCxcbiAgICAgICAgeTogYmFuZFksXG4gICAgICAgIHc6IHdpZHRoLFxuICAgICAgICBoOiBiYW5kSCxcbiAgICAgICAgdmFsdWU6IHQudmFsdWUsXG4gICAgICAgIHBhcnRpYWxTdW06IHQucGFydGlhbFN1bSxcbiAgICAgICAgaXNOZWdhdGl2ZTogaXNOZWcsXG4gICAgICAgIG92ZXJmbG93ZWQ6IG5leHRDdXJzb3IgPiAxLjAwNSB8fCBuZXh0Q3Vyc29yIDwgLTAuMDA1LFxuICAgICAgICBjb2xvcjogcGFsLmZpbGwsXG4gICAgICAgIGFjY2VudDogcGFsLmFjY2VudCxcbiAgICAgIH0pO1xuICAgICAgY3Vyc29yID0gbmV4dEN1cnNvcjtcbiAgICB9XG4gICAgcmV0dXJuIHRpbGVzO1xuICB9XG5cbiAgLy8gRGl2ZXJnZW50ICh8cnwgPj0gMSkgb3IgT3ZlcmZsb3cgKFNfaW5mID4gMSk6IHRpbGUgc2VxdWVudGlhbGx5IHNvIGJyZWFjaCBwYXN0IHg9MSBpcyBkcmFtYXRpY1xuICBsZXQgY3Vyc29yID0gMDtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCB0ZXJtcy5sZW5ndGg7IGkrKykge1xuICAgIGNvbnN0IHQgPSB0ZXJtc1tpXTtcbiAgICBjb25zdCBpc05lZyA9IHQudmFsdWUgPCAwO1xuICAgIGNvbnN0IHdpZHRoID0gTWF0aC5taW4oTWF0aC5hYnModC52YWx1ZSksIDEuNCk7XG4gICAgY29uc3Qgc3RhcnRYID0gaXNOZWcgPyBjdXJzb3IgLSB3aWR0aCA6IGN1cnNvcjtcbiAgICBjb25zdCBuZXh0Q3Vyc29yID0gY3Vyc29yICsgdC52YWx1ZTtcbiAgICBjb25zdCBwYWwgPSBKRVdFTF9QQUxFVFRFW2kgJSBKRVdFTF9QQUxFVFRFLmxlbmd0aF07XG4gICAgY29uc3Qgb3ZlcmZsb3dlZCA9IG5leHRDdXJzb3IgPiAxLjAwNSB8fCBzdGFydFggPCAtMC4wMDUgfHwgTWF0aC5hYnMocikgPj0gMTtcblxuICAgIC8vIFNsaWdodCBzdGFnZ2VyZWQgdmVydGljYWwgaW5zZXQgb24gbGF0ZXIgb3ZlcmZsb3dpbmcgdGVybXMgZm9yIGRyYW1hdGljIG1vc2FpYyBwaWxldXBcbiAgICBjb25zdCBpbnNldCA9IG92ZXJmbG93ZWQgPyBNYXRoLm1pbigwLjE4LCBpICogMC4wMTgpIDogMDtcbiAgICB0aWxlcy5wdXNoKHtcbiAgICAgIGluZGV4OiB0LmluZGV4LFxuICAgICAgeDogc3RhcnRYLFxuICAgICAgeTogaW5zZXQgKiAwLjUsXG4gICAgICB3OiB3aWR0aCxcbiAgICAgIGg6IE1hdGgubWF4KDAuMjUsIDEuMCAtIGluc2V0KSxcbiAgICAgIHZhbHVlOiB0LnZhbHVlLFxuICAgICAgcGFydGlhbFN1bTogdC5wYXJ0aWFsU3VtLFxuICAgICAgaXNOZWdhdGl2ZTogaXNOZWcsXG4gICAgICBvdmVyZmxvd2VkLFxuICAgICAgY29sb3I6IG92ZXJmbG93ZWQgPyAnI2ZmNGQ2ZCcgOiBwYWwuZmlsbCxcbiAgICAgIGFjY2VudDogb3ZlcmZsb3dlZCA/ICcjZmZkMTY2JyA6IHBhbC5hY2NlbnQsXG4gICAgfSk7XG4gICAgY3Vyc29yID0gbmV4dEN1cnNvcjtcbiAgICBpZiAoTWF0aC5hYnMoY3Vyc29yKSA+IDIuNCkgYnJlYWs7XG4gIH1cblxuICByZXR1cm4gdGlsZXM7XG59XG5cbi8qKlxuICogR2VuZXJhdGVzIHJlY3Vyc2l2ZSBnZW9tZXRyaWMgc25vd2ZsYWtlIGxheWVycyB3aG9zZSBjdW11bGF0aXZlIGFyZWFcbiAqIG1pcnJvcnMgdGhlIGdlb21ldHJpYyBzZXJpZXMgcGFydGlhbCBzdW1zIFNfTi5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGJ1aWxkU25vd2ZsYWtlTGF5ZXJzKGExOiBudW1iZXIsIHI6IG51bWJlciwgY291bnQ6IG51bWJlcik6IFNub3dmbGFrZUxheWVyW10ge1xuICBjb25zdCB0ZXJtcyA9IGNvbXB1dGVUZXJtcyhhMSwgciwgY291bnQpO1xuICBjb25zdCBsYXllcnM6IFNub3dmbGFrZUxheWVyW10gPSBbXTtcblxuICBmb3IgKGxldCBpID0gMDsgaSA8IHRlcm1zLmxlbmd0aDsgaSsrKSB7XG4gICAgY29uc3QgdCA9IHRlcm1zW2ldO1xuICAgIGNvbnN0IHBhbCA9IEpFV0VMX1BBTEVUVEVbaSAlIEpFV0VMX1BBTEVUVEUubGVuZ3RoXTtcbiAgICAvLyBSYWRpdXMgcHJvcG9ydGlvbmFsIHRvIHNxcnQocGFydGlhbFN1bSkgc28gYXJlYSBpbnNpZGUgY29udGFpbm1lbnQgY2lyY2xlID0gU19OIVxuICAgIGNvbnN0IGNsYW1wZWRTdW0gPSBNYXRoLm1heCgwLjAyLCBNYXRoLmFicyh0LnBhcnRpYWxTdW0pKTtcbiAgICBjb25zdCByYWRpdXMgPSBNYXRoLnNxcnQoY2xhbXBlZFN1bSk7XG4gICAgY29uc3Qgb3ZlcmZsb3dlZCA9IHQucGFydGlhbFN1bSA+IDEuMDA1IHx8IE1hdGguYWJzKHIpID49IDE7XG5cbiAgICBsYXllcnMucHVzaCh7XG4gICAgICBpbmRleDogdC5pbmRleCxcbiAgICAgIHJhZGl1cyxcbiAgICAgIHZhbHVlOiB0LnZhbHVlLFxuICAgICAgcGFydGlhbFN1bTogdC5wYXJ0aWFsU3VtLFxuICAgICAgaXNOZWdhdGl2ZTogdC52YWx1ZSA8IDAsXG4gICAgICBvdmVyZmxvd2VkLFxuICAgICAgcGV0YWxzOiA2ICogTWF0aC5taW4oNCwgMSArIE1hdGguZmxvb3IoaSAvIDIpKSxcbiAgICAgIHJvdGF0aW9uOiAoaSAqIE1hdGguUEkpIC8gNixcbiAgICAgIGNvbG9yOiBvdmVyZmxvd2VkID8gJyNmZjRkNmQnIDogcGFsLmZpbGwsXG4gICAgICBhY2NlbnQ6IG92ZXJmbG93ZWQgPyAnI2ZmZDE2NicgOiBwYWwuYWNjZW50LFxuICAgIH0pO1xuICB9XG5cbiAgcmV0dXJuIGxheWVycztcbn1cbiIsICJpbXBvcnQge1xuICBidWlsZFNub3dmbGFrZUxheWVycyxcbiAgYnVpbGRTcXVhcmVUaWxlcyxcbiAgY2xhc3NpZnlTZXJpZXMsXG4gIGNvbXB1dGVMaW1pdCxcbiAgZm9ybWF0RnJhY3Rpb24sXG59IGZyb20gJy4vbWF0aCc7XG5pbXBvcnQge1xuICBFeHBsb3Npb25TaGFyZCxcbiAgR2FtZU1vZGUsXG4gIFNub3dmbGFrZUxheWVyLFxuICBTcGFya1BhcnRpY2xlLFxuICBUaWxlUmVjdCxcbiAgVmlzdWFsU3R5bGUsXG59IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJlbmRlclN0YXRlIHtcbiAgbW9kZTogR2FtZU1vZGU7XG4gIHZpc3VhbFN0eWxlOiBWaXN1YWxTdHlsZTtcbiAgYTE6IG51bWJlcjtcbiAgcjogbnVtYmVyO1xuICBuOiBudW1iZXI7XG4gIHZpc2libGVUZXJtczogbnVtYmVyOyAvLyBzbW9vdGhseSBhbmltYXRlZCB0ZXJtIGNvdW50IChmbG9hdCwgZS5nLiAwLi5OKVxuICB0YXJnZXRMaW1pdDogbnVtYmVyIHwgbnVsbDsgLy8gc2V0IGluIGNoYWxsZW5nZSBtb2RlXG4gIGV4cGxvZGVkOiBib29sZWFuO1xuICBleHBsb2RlRmxhc2g6IG51bWJlcjsgLy8gMC4uMVxuICBjb252ZXJnZUdsb3c6IG51bWJlcjsgLy8gMC4uMVxuICBzaGFrZUludGVuc2l0eTogbnVtYmVyO1xuICB0aW1lOiBudW1iZXI7XG4gIGhvdmVyZWRJbmRleDogbnVtYmVyIHwgbnVsbDsgLy8gMS1iYXNlZCB0ZXJtIGluZGV4XG4gIHNoYXJkczogRXhwbG9zaW9uU2hhcmRbXTtcbiAgc3BhcmtzOiBTcGFya1BhcnRpY2xlW107XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgRnJhbWVMYXlvdXQge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgc2l6ZTogbnVtYmVyO1xuICBtZXRlclk6IG51bWJlcjtcbiAgbWV0ZXJIOiBudW1iZXI7XG59XG5cbmV4cG9ydCBjbGFzcyBTdHVkaW9SZW5kZXJlciB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSBiZ0ltZzogSFRNTEltYWdlRWxlbWVudDtcbiAgcHJpdmF0ZSBiZ1JlYWR5ID0gZmFsc2U7XG4gIHByaXZhdGUgd2lkdGggPSA4MDA7XG4gIHByaXZhdGUgaGVpZ2h0ID0gNjAwO1xuICBwcml2YXRlIGRwciA9IDE7XG4gIHByaXZhdGUgbGF5b3V0OiBGcmFtZUxheW91dCA9IHsgeDogMTAwLCB5OiA4MCwgc2l6ZTogNDAwLCBtZXRlclk6IDUwMCwgbWV0ZXJIOiAyMiB9O1xuICBwcml2YXRlIGNhY2hlZFRpbGVzOiBUaWxlUmVjdFtdID0gW107XG4gIHByaXZhdGUgY2FjaGVkTGF5ZXJzOiBTbm93Zmxha2VMYXllcltdID0gW107XG5cbiAgY29uc3RydWN0b3IoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgIGlmICghY3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0NvdWxkIG5vdCBpbml0aWFsaXplIDJEIGNhbnZhcyBjb250ZXh0Jyk7XG4gICAgdGhpcy5jdHggPSBjdHg7XG5cbiAgICB0aGlzLmJnSW1nID0gbmV3IEltYWdlKCk7XG4gICAgdGhpcy5iZ0ltZy5vbmxvYWQgPSAoKSA9PiB7XG4gICAgICB0aGlzLmJnUmVhZHkgPSB0cnVlO1xuICAgIH07XG4gICAgdGhpcy5iZ0ltZy5zcmMgPSAnYXNzZXRzL2JnX3N0dWRpby5wbmcnO1xuICB9XG5cbiAgcHVibGljIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMucGFyZW50RWxlbWVudD8uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgdyA9IE1hdGgubWF4KDI0MCwgTWF0aC5mbG9vcihyZWN0Py53aWR0aCA/PyB3aW5kb3cuaW5uZXJXaWR0aCkpO1xuICAgIGNvbnN0IGggPSBNYXRoLm1heCgyNDAsIE1hdGguZmxvb3IocmVjdD8uaGVpZ2h0ID8/IHdpbmRvdy5pbm5lckhlaWdodCkpO1xuICAgIHRoaXMuZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgdGhpcy53aWR0aCA9IHc7XG4gICAgdGhpcy5oZWlnaHQgPSBoO1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5mbG9vcih3ICogdGhpcy5kcHIpO1xuICAgIHRoaXMuY2FudmFzLmhlaWdodCA9IE1hdGguZmxvb3IoaCAqIHRoaXMuZHByKTtcbiAgICB0aGlzLmNvbXB1dGVMYXlvdXQoKTtcbiAgfVxuXG4gIHByaXZhdGUgY29tcHV0ZUxheW91dCgpOiB2b2lkIHtcbiAgICBjb25zdCB0b3BTYWZlID0gdGhpcy5oZWlnaHQgPCA0NTAgPyA2MCA6IDY2O1xuICAgIGNvbnN0IGJvdHRvbVNhZmUgPSB0aGlzLmhlaWdodCA8IDQ1MCA/IDU0IDogODI7XG4gICAgY29uc3Qgc2lkZVBhZCA9IHRoaXMud2lkdGggPCA1MjAgPyAyNiA6IDQ4O1xuXG4gICAgY29uc3QgYXZhaWxXID0gTWF0aC5tYXgoMTQwLCB0aGlzLndpZHRoIC0gc2lkZVBhZCAqIDIpO1xuICAgIGNvbnN0IGF2YWlsSCA9IE1hdGgubWF4KDE0MCwgdGhpcy5oZWlnaHQgLSB0b3BTYWZlIC0gYm90dG9tU2FmZSk7XG4gICAgY29uc3Qgc2l6ZSA9IE1hdGguZmxvb3IoTWF0aC5taW4oYXZhaWxXLCBhdmFpbEgsIDU0MCkpO1xuXG4gICAgY29uc3QgeCA9IE1hdGguZmxvb3IoKHRoaXMud2lkdGggLSBzaXplKSAqIDAuNSk7XG4gICAgY29uc3QgeSA9IE1hdGguZmxvb3IodG9wU2FmZSArIChhdmFpbEggLSBzaXplKSAqIDAuNDQpO1xuICAgIGNvbnN0IG1ldGVySCA9IHRoaXMuaGVpZ2h0IDwgNDUwID8gMTYgOiAyMDtcbiAgICBjb25zdCBtZXRlclkgPSB5ICsgc2l6ZSArICh0aGlzLmhlaWdodCA8IDQ1MCA/IDIyIDogMzApO1xuXG4gICAgdGhpcy5sYXlvdXQgPSB7IHgsIHksIHNpemUsIG1ldGVyWSwgbWV0ZXJIIH07XG4gIH1cblxuICBwdWJsaWMgZ2V0RnJhbWVMYXlvdXQoKTogRnJhbWVMYXlvdXQge1xuICAgIHJldHVybiB0aGlzLmxheW91dDtcbiAgfVxuXG4gIHB1YmxpYyBoaXRUZXN0VGlsZShjbGllbnRYOiBudW1iZXIsIGNsaWVudFk6IG51bWJlciwgc3R5bGU6IFZpc3VhbFN0eWxlKTogbnVtYmVyIHwgbnVsbCB7XG4gICAgY29uc3QgcmVjdCA9IHRoaXMuY2FudmFzLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IHB4ID0gY2xpZW50WCAtIHJlY3QubGVmdDtcbiAgICBjb25zdCBweSA9IGNsaWVudFkgLSByZWN0LnRvcDtcbiAgICBjb25zdCB7IHgsIHksIHNpemUgfSA9IHRoaXMubGF5b3V0O1xuXG4gICAgaWYgKHN0eWxlID09PSAnc3F1YXJlcycpIHtcbiAgICAgIGNvbnN0IG54ID0gKHB4IC0geCkgLyBzaXplO1xuICAgICAgY29uc3QgbnkgPSAocHkgLSB5KSAvIHNpemU7XG4gICAgICAvLyBTZWFyY2ggdG9wLW1vc3QgZmlyc3RcbiAgICAgIGZvciAobGV0IGkgPSB0aGlzLmNhY2hlZFRpbGVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICAgIGNvbnN0IHQgPSB0aGlzLmNhY2hlZFRpbGVzW2ldO1xuICAgICAgICBpZiAobnggPj0gdC54ICYmIG54IDw9IHQueCArIHQudyAmJiBueSA+PSB0LnkgJiYgbnkgPD0gdC55ICsgdC5oKSB7XG4gICAgICAgICAgcmV0dXJuIHQuaW5kZXg7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHJldHVybiBudWxsO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zdCBjeCA9IHggKyBzaXplICogMC41O1xuICAgICAgY29uc3QgY3kgPSB5ICsgc2l6ZSAqIDAuNTtcbiAgICAgIGNvbnN0IGRpc3QgPSBNYXRoLmh5cG90KHB4IC0gY3gsIHB5IC0gY3kpIC8gKHNpemUgKiAwLjQ2KTtcbiAgICAgIC8vIE1hdGNoIG5lYXJlc3QgbGF5ZXIgcmluZ1xuICAgICAgbGV0IGJlc3RJZHg6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICAgICAgbGV0IGJlc3REaWZmID0gMC4xNDtcbiAgICAgIGZvciAoY29uc3QgbGF5ZXIgb2YgdGhpcy5jYWNoZWRMYXllcnMpIHtcbiAgICAgICAgY29uc3QgZGlmZiA9IE1hdGguYWJzKGRpc3QgLSBsYXllci5yYWRpdXMpO1xuICAgICAgICBpZiAoZGlmZiA8IGJlc3REaWZmKSB7XG4gICAgICAgICAgYmVzdERpZmYgPSBkaWZmO1xuICAgICAgICAgIGJlc3RJZHggPSBsYXllci5pbmRleDtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgcmV0dXJuIGJlc3RJZHg7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHJlbmRlcihzdGF0ZTogUmVuZGVyU3RhdGUpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zY2FsZSh0aGlzLmRwciwgdGhpcy5kcHIpO1xuXG4gICAgLy8gMS4gU3R1ZGlvIGJhY2tncm91bmRcbiAgICB0aGlzLmRyYXdCYWNrZHJvcChjdHgsIHN0YXRlLnRpbWUpO1xuXG4gICAgLy8gQ2FtZXJhIHNoYWtlIG9uIGV4cGxvc2lvblxuICAgIGlmIChzdGF0ZS5zaGFrZUludGVuc2l0eSA+IDAuMSkge1xuICAgICAgY29uc3Qgc3ggPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAyICogc3RhdGUuc2hha2VJbnRlbnNpdHk7XG4gICAgICBjb25zdCBzeSA9IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDIgKiBzdGF0ZS5zaGFrZUludGVuc2l0eTtcbiAgICAgIGN0eC50cmFuc2xhdGUoc3gsIHN5KTtcbiAgICB9XG5cbiAgICBjb25zdCB7IHgsIHksIHNpemUgfSA9IHRoaXMubGF5b3V0O1xuICAgIGNvbnN0IHN0YXR1cyA9IGNsYXNzaWZ5U2VyaWVzKHN0YXRlLmExLCBzdGF0ZS5yKTtcbiAgICBjb25zdCBsaW1pdCA9IGNvbXB1dGVMaW1pdChzdGF0ZS5hMSwgc3RhdGUucik7XG4gICAgY29uc3QgaW50VmlzaWJsZSA9IE1hdGgubWluKHN0YXRlLm4sIE1hdGguY2VpbChzdGF0ZS52aXNpYmxlVGVybXMpKTtcblxuICAgIC8vIDIuIDF4MSBGaW5pdGUgU3R1ZGlvIEZyYW1lIEJhc2UgJiBHcmlkIExpbmVzXG4gICAgdGhpcy5kcmF3U3R1ZGlvRnJhbWVCYXNlKGN0eCwgeCwgeSwgc2l6ZSwgc3RhdHVzLCBzdGF0ZS5leHBsb2RlRmxhc2gsIHN0YXRlLmNvbnZlcmdlR2xvdyk7XG5cbiAgICAvLyAzLiBHZW9tZXRyaWMgTW9zYWljIENvbnRlbnQgKFNocmlua2luZyBTcXVhcmVzIE9SIEZyYWN0YWwgU25vd2ZsYWtlcylcbiAgICBpZiAoIXN0YXRlLmV4cGxvZGVkKSB7XG4gICAgICBpZiAoc3RhdGUudmlzdWFsU3R5bGUgPT09ICdzcXVhcmVzJykge1xuICAgICAgICB0aGlzLmNhY2hlZFRpbGVzID0gYnVpbGRTcXVhcmVUaWxlcyhzdGF0ZS5hMSwgc3RhdGUuciwgaW50VmlzaWJsZSk7XG4gICAgICAgIHRoaXMuY2FjaGVkTGF5ZXJzID0gW107XG4gICAgICAgIHRoaXMuZHJhd1Nocmlua2luZ1NxdWFyZXMoY3R4LCB4LCB5LCBzaXplLCB0aGlzLmNhY2hlZFRpbGVzLCBzdGF0ZSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLmNhY2hlZExheWVycyA9IGJ1aWxkU25vd2ZsYWtlTGF5ZXJzKHN0YXRlLmExLCBzdGF0ZS5yLCBpbnRWaXNpYmxlKTtcbiAgICAgICAgdGhpcy5jYWNoZWRUaWxlcyA9IFtdO1xuICAgICAgICB0aGlzLmRyYXdGcmFjdGFsU25vd2ZsYWtlKGN0eCwgeCwgeSwgc2l6ZSwgdGhpcy5jYWNoZWRMYXllcnMsIHN0YXRlKTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5jYWNoZWRUaWxlcyA9IFtdO1xuICAgICAgdGhpcy5jYWNoZWRMYXllcnMgPSBbXTtcbiAgICAgIHRoaXMuZHJhd1NoYXR0ZXJlZEZyYW1lQ3JhY2tzKGN0eCwgeCwgeSwgc2l6ZSwgc3RhdGUuZXhwbG9kZUZsYXNoKTtcbiAgICB9XG5cbiAgICAvLyA0LiBBc3ltcHRvdGljIExpbWl0IExpbmUgJiBUYXJnZXQgTGluZSBpbnNpZGUgdGhlIDF4MSBmcmFtZVxuICAgIHRoaXMuZHJhd0xpbWl0TGluZXMoY3R4LCB4LCB5LCBzaXplLCBzdGF0ZSwgbGltaXQsIHN0YXR1cyk7XG5cbiAgICAvLyA1LiBDcmlzcCBGb3JlZ3JvdW5kIEZyYW1lIEJvcmRlciAmIEF4aXMgVGlja3NcbiAgICB0aGlzLmRyYXdGcmFtZU92ZXJsYXlUaWNrcyhjdHgsIHgsIHksIHNpemUsIHN0YXR1cywgc3RhdGUuZXhwbG9kZUZsYXNoLCBzdGF0ZS5jb252ZXJnZUdsb3cpO1xuXG4gICAgLy8gNi4gQ29udmVyZ2VuY2UgTWV0ZXIgQmFyIGJlbG93IHRoZSAxeDEgZnJhbWUgKFNfTiB2cyBTX2luZiB2cyAxLjApXG4gICAgdGhpcy5kcmF3Q29udmVyZ2VuY2VNZXRlcihjdHgsIHN0YXRlLCBsaW1pdCwgc3RhdHVzKTtcblxuICAgIC8vIDcuIFNwYXJrcyAmIEV4cGxvc2lvbiBTaGFyZHNcbiAgICB0aGlzLmRyYXdTcGFya3MoY3R4LCBzdGF0ZS5zcGFya3MpO1xuICAgIHRoaXMuZHJhd1NoYXJkcyhjdHgsIHN0YXRlLnNoYXJkcyk7XG5cbiAgICAvLyA4LiBUaWxlIEluc3BlY3Rpb24gQ2FsbG91dFxuICAgIGlmICghc3RhdGUuZXhwbG9kZWQgJiYgc3RhdGUuaG92ZXJlZEluZGV4ICE9PSBudWxsKSB7XG4gICAgICB0aGlzLmRyYXdJbnNwZWN0aW9uVG9vbHRpcChjdHgsIHN0YXRlKTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3QmFja2Ryb3AoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHRpbWU6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHcgPSB0aGlzLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLmhlaWdodDtcbiAgICBjdHguZmlsbFN0eWxlID0gJyMwOTBlMWMnO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIGlmICh0aGlzLmJnUmVhZHkpIHtcbiAgICAgIGNvbnN0IGltZ1JhdGlvID0gdGhpcy5iZ0ltZy53aWR0aCAvIHRoaXMuYmdJbWcuaGVpZ2h0O1xuICAgICAgY29uc3Qgdmlld1JhdGlvID0gdyAvIGg7XG4gICAgICBsZXQgZHcgPSB3O1xuICAgICAgbGV0IGRoID0gaDtcbiAgICAgIGxldCBkeCA9IDA7XG4gICAgICBsZXQgZHkgPSAwO1xuICAgICAgaWYgKHZpZXdSYXRpbyA+IGltZ1JhdGlvKSB7XG4gICAgICAgIGRoID0gdyAvIGltZ1JhdGlvO1xuICAgICAgICBkeSA9IChoIC0gZGgpICogMC41O1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZHcgPSBoICogaW1nUmF0aW87XG4gICAgICAgIGR4ID0gKHcgLSBkdykgKiAwLjU7XG4gICAgICB9XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gMC41MjtcbiAgICAgIGN0eC5kcmF3SW1hZ2UodGhpcy5iZ0ltZywgZHgsIGR5LCBkdywgZGgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyBTdWJ0bGUgYnJlYXRoaW5nIHJhZGlhbCBzdHVkaW8gZ2xvdyBjZW50ZXJlZCBvbiB0aGUgMXgxIGZyYW1lXG4gICAgY29uc3QgY3ggPSB0aGlzLmxheW91dC54ICsgdGhpcy5sYXlvdXQuc2l6ZSAqIDAuNTtcbiAgICBjb25zdCBjeSA9IHRoaXMubGF5b3V0LnkgKyB0aGlzLmxheW91dC5zaXplICogMC41O1xuICAgIGNvbnN0IHB1bHNlID0gMC44NSArIE1hdGguc2luKHRpbWUgKiAxLjEpICogMC4xNTtcbiAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KGN4LCBjeSwgMTAsIGN4LCBjeSwgdGhpcy5sYXlvdXQuc2l6ZSAqIDAuOTUpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsIGByZ2JhKDYwLCAxMzAsIDIxMCwgJHswLjExICogcHVsc2V9KWApO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAuNiwgJ3JnYmEoMTIsIDE4LCAzNiwgMC4yNSknKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSg2LCA5LCAxOCwgMC43MiknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdywgaCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdTdHVkaW9GcmFtZUJhc2UoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgeDogbnVtYmVyLFxuICAgIHk6IG51bWJlcixcbiAgICBzaXplOiBudW1iZXIsXG4gICAgc3RhdHVzOiBzdHJpbmcsXG4gICAgZXhwbG9kZUZsYXNoOiBudW1iZXIsXG4gICAgY29udmVyZ2VHbG93OiBudW1iZXIsXG4gICk6IHZvaWQge1xuICAgIGN0eC5zYXZlKCk7XG5cbiAgICAvLyBTb2Z0IG91dGVyIGFtYmllbnQgc2hhZG93XG4gICAgY3R4LnNoYWRvd0NvbG9yID1cbiAgICAgIGV4cGxvZGVGbGFzaCA+IDAuMDVcbiAgICAgICAgPyBgcmdiYSgyNTUsIDc3LCAxMDksICR7MC42NSAqIGV4cGxvZGVGbGFzaH0pYFxuICAgICAgICA6IGNvbnZlcmdlR2xvdyA+IDAuMDVcbiAgICAgICAgICA/IGByZ2JhKDY4LCAyMjksIDE2OCwgJHswLjU1ICogY29udmVyZ2VHbG93fSlgXG4gICAgICAgICAgOiAncmdiYSgwLCAwLCAwLCAwLjY1KSc7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSBleHBsb2RlRmxhc2ggPiAwLjA1IHx8IGNvbnZlcmdlR2xvdyA+IDAuMDUgPyAzNiA6IDI0O1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDksIDE0LCAyOCwgMC44NiknO1xuICAgIGN0eC5maWxsUmVjdCh4LCB5LCBzaXplLCBzaXplKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gU3VidGxlIGludGVybmFsIDEvNCBhbmQgMS84IGFyY2hpdGVjdHVyYWwgZ3JpZCBsaW5lc1xuICAgIGN0eC5zYXZlKCk7XG4gICAgZm9yIChsZXQgaSA9IDE7IGkgPCA4OyBpKyspIHtcbiAgICAgIGNvbnN0IHBvcyA9IChpIC8gOCkgKiBzaXplO1xuICAgICAgY29uc3QgbWFqb3IgPSBpICUgMiA9PT0gMDtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IG1ham9yID8gJ3JnYmEoMTMwLCAxNzUsIDIzMCwgMC4xNiknIDogJ3JnYmEoMTMwLCAxNzUsIDIzMCwgMC4wNyknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IG1ham9yID8gMSA6IDAuNzU7XG5cbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oeCArIHBvcywgeSk7XG4gICAgICBjdHgubGluZVRvKHggKyBwb3MsIHkgKyBzaXplKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyh4LCB5ICsgcG9zKTtcbiAgICAgIGN0eC5saW5lVG8oeCArIHNpemUsIHkgKyBwb3MpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIERhbmdlciB0aW50IGlmIGRpdmVyZ2VudFxuICAgIGlmIChzdGF0dXMgIT09ICdjb252ZXJnZXMnKSB7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjU1LCA3NSwgMTA1LCAwLjA1NSknO1xuICAgICAgY3R4LmZpbGxSZWN0KHgsIHksIHNpemUsIHNpemUpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U2hyaW5raW5nU3F1YXJlcyhcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBmeDogbnVtYmVyLFxuICAgIGZ5OiBudW1iZXIsXG4gICAgc2l6ZTogbnVtYmVyLFxuICAgIHRpbGVzOiBUaWxlUmVjdFtdLFxuICAgIHN0YXRlOiBSZW5kZXJTdGF0ZSxcbiAgKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aWxlcy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgdCA9IHRpbGVzW2ldO1xuICAgICAgY29uc3QgYXBwZWFyID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgc3RhdGUudmlzaWJsZVRlcm1zIC0gaSkpO1xuICAgICAgaWYgKGFwcGVhciA8PSAwLjAwMSkgY29udGludWU7XG5cbiAgICAgIC8vIFNtb290aCBlYXNlT3V0QmFjay1saWtlIHBvcCBmb3IgaW5jb21pbmcgdGlsZXNcbiAgICAgIGNvbnN0IGVhc2UgPSAxIC0gTWF0aC5wb3coMSAtIGFwcGVhciwgMyk7XG4gICAgICBjb25zdCBweCA9IGZ4ICsgdC54ICogc2l6ZTtcbiAgICAgIGNvbnN0IHB5ID0gZnkgKyB0LnkgKiBzaXplO1xuICAgICAgY29uc3QgcHcgPSB0LncgKiBzaXplO1xuICAgICAgY29uc3QgcGggPSB0LmggKiBzaXplO1xuXG4gICAgICBjb25zdCBwYWQgPSBNYXRoLm1pbigyLjIsIE1hdGgubWluKHB3LCBwaCkgKiAwLjA2KTtcbiAgICAgIGNvbnN0IGN4ID0gcHggKyBwdyAqIDAuNTtcbiAgICAgIGNvbnN0IGN5ID0gcHkgKyBwaCAqIDAuNTtcbiAgICAgIGNvbnN0IGRyYXdXID0gTWF0aC5tYXgoMSwgKHB3IC0gcGFkICogMikgKiAoMC44MiArIDAuMTggKiBlYXNlKSk7XG4gICAgICBjb25zdCBkcmF3SCA9IE1hdGgubWF4KDEsIChwaCAtIHBhZCAqIDIpICogKDAuODIgKyAwLjE4ICogZWFzZSkpO1xuICAgICAgY29uc3QgcnggPSBjeCAtIGRyYXdXICogMC41O1xuICAgICAgY29uc3QgcnkgPSBjeSAtIGRyYXdIICogMC41O1xuXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gKHQuaXNOZWdhdGl2ZSA/IDAuNzIgOiAwLjkpICogZWFzZTtcblxuICAgICAgLy8gSmV3ZWwtdG9uZWQgZ3JhZGllbnQgZmlsbFxuICAgICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudChyeCwgcnksIHJ4ICsgZHJhd1csIHJ5ICsgZHJhd0gpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgdC5hY2NlbnQpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMC4yOCwgdC5jb2xvcik7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAnIzEwMWEzNicpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgICBjdHguZmlsbFJlY3QocngsIHJ5LCBkcmF3VywgZHJhd0gpO1xuXG4gICAgICAvLyBTdWJ0bGUgbW9zYWljIGRpYWdvbmFsIGZhY2V0IHNoZWVuXG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjU1LCAyNTUsIDI1NSwgMC4wOCknO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhyeCwgcnkpO1xuICAgICAgY3R4LmxpbmVUbyhyeCArIGRyYXdXLCByeSk7XG4gICAgICBjdHgubGluZVRvKHJ4LCByeSArIGRyYXdIICogMC42NSk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICAvLyBDcmlzcCBnaWxkZWQvY3lhbiB0aWxlIHJpbVxuICAgICAgY29uc3QgaXNIb3ZlcmVkID0gc3RhdGUuaG92ZXJlZEluZGV4ID09PSB0LmluZGV4O1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNIb3ZlcmVkXG4gICAgICAgID8gJyNmZmZmZmYnXG4gICAgICAgIDogdC5vdmVyZmxvd2VkXG4gICAgICAgICAgPyAnI2ZmZDE2NidcbiAgICAgICAgICA6ICdyZ2JhKDIzNSwgMjQ1LCAyNTUsIDAuNTUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBpc0hvdmVyZWQgPyAyLjUgOiAxLjE7XG4gICAgICBjdHguc3Ryb2tlUmVjdChyeCArIDAuNSwgcnkgKyAwLjUsIE1hdGgubWF4KDAsIGRyYXdXIC0gMSksIE1hdGgubWF4KDAsIGRyYXdIIC0gMSkpO1xuXG4gICAgICAvLyBUZXJtIGxhYmVsIGluc2lkZSBsYXJnZXIgdGlsZXNcbiAgICAgIGlmIChkcmF3VyA+PSA0MiAmJiBkcmF3SCA+PSAyOCkge1xuICAgICAgICBjdHguZ2xvYmFsQWxwaGEgPSBlYXNlICogMC45NTtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZmZmZmJztcbiAgICAgICAgY3R4LnNoYWRvd0NvbG9yID0gJ3JnYmEoMCwgMCwgMCwgMC43NSknO1xuICAgICAgICBjdHguc2hhZG93Qmx1ciA9IDQ7XG4gICAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuXG4gICAgICAgIGNvbnN0IGZvbnRTaXplID0gTWF0aC5taW4oMTUsIE1hdGgubWF4KDEwLCBNYXRoLmZsb29yKE1hdGgubWluKGRyYXdXICogMC4yMiwgZHJhd0ggKiAwLjI4KSkpKTtcbiAgICAgICAgY3R4LmZvbnQgPSBgNzAwICR7Zm9udFNpemV9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgICAgIGN0eC5maWxsVGV4dChgYSR7dGhpcy50b1N1YnNjcmlwdCh0LmluZGV4KX1gLCBjeCwgY3kgLSAoZHJhd0ggPj0gNTIgPyA4IDogMCkpO1xuXG4gICAgICAgIGlmIChkcmF3VyA+PSA1OCAmJiBkcmF3SCA+PSA1Mikge1xuICAgICAgICAgIGN0eC5mb250ID0gYDQwMCAke01hdGgubWF4KDEwLCBmb250U2l6ZSAtIDIpfXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2VgO1xuICAgICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNDAsIDI0OCwgMjU1LCAwLjg4KSc7XG4gICAgICAgICAgY3R4LmZpbGxUZXh0KGZvcm1hdEZyYWN0aW9uKHQudmFsdWUpLCBjeCwgY3kgKyAxMCk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdGcmFjdGFsU25vd2ZsYWtlKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIGZ4OiBudW1iZXIsXG4gICAgZnk6IG51bWJlcixcbiAgICBzaXplOiBudW1iZXIsXG4gICAgbGF5ZXJzOiBTbm93Zmxha2VMYXllcltdLFxuICAgIHN0YXRlOiBSZW5kZXJTdGF0ZSxcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgY3ggPSBmeCArIHNpemUgKiAwLjU7XG4gICAgY29uc3QgY3kgPSBmeSArIHNpemUgKiAwLjU7XG4gICAgY29uc3QgbWF4UiA9IHNpemUgKiAwLjQ2O1xuXG4gICAgLy8gVW5pdCBjb250YWlubWVudCBjaXJjbGUgKEFyZWEgPSAxLjApXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxMzAsIDE4MCwgMjQwLCAwLjI4KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuMjU7XG4gICAgY3R4LnNldExpbmVEYXNoKFs1LCA1XSk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoY3gsIGN5LCBtYXhSLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIERyYXcgc25vd2ZsYWtlIGNyeXN0YWwgbGF5ZXJzIGZyb20gb3V0ZXJtb3N0IHRvIGlubmVybW9zdCBzbyBlYWNoIGNvbmNlbnRyaWMgZnJhY3RhbCByaW5nIHJlYWRzIGNsZWFybHlcbiAgICBmb3IgKGxldCBpID0gbGF5ZXJzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBsYXllciA9IGxheWVyc1tpXTtcbiAgICAgIGNvbnN0IGFwcGVhciA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIHN0YXRlLnZpc2libGVUZXJtcyAtIGkpKTtcbiAgICAgIGlmIChhcHBlYXIgPD0gMC4wMDEpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgZWFzZSA9IDEgLSBNYXRoLnBvdygxIC0gYXBwZWFyLCAzKTtcbiAgICAgIGNvbnN0IHIgPSBsYXllci5yYWRpdXMgKiBtYXhSICogKDAuNyArIDAuMyAqIGVhc2UpO1xuICAgICAgY29uc3QgaW5uZXJSID0gciAqICgwLjY0ICsgMC4xMiAqIE1hdGguc2luKHN0YXRlLnRpbWUgKiAwLjggKyBpKSk7XG4gICAgICBjb25zdCBwb2ludHMgPSBsYXllci5wZXRhbHM7XG4gICAgICBjb25zdCByb3QgPSBsYXllci5yb3RhdGlvbiArIHN0YXRlLnRpbWUgKiAoMC4wNCAqIChpICUgMiA9PT0gMCA/IDEgOiAtMSkpO1xuICAgICAgY29uc3QgaXNIb3ZlcmVkID0gc3RhdGUuaG92ZXJlZEluZGV4ID09PSBsYXllci5pbmRleDtcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC50cmFuc2xhdGUoY3gsIGN5KTtcbiAgICAgIGN0eC5yb3RhdGUocm90KTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IChpc0hvdmVyZWQgPyAwLjk1IDogMC43MikgKiBlYXNlO1xuXG4gICAgICAvLyBTdGFyIC8gS29jaCBzbm93Zmxha2UgcG9seWdvblxuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgZm9yIChsZXQgcCA9IDA7IHAgPCBwb2ludHMgKiAyOyBwKyspIHtcbiAgICAgICAgY29uc3QgYW5nbGUgPSAocCAqIE1hdGguUEkpIC8gcG9pbnRzO1xuICAgICAgICBjb25zdCByYWQgPSBwICUgMiA9PT0gMCA/IHIgOiBpbm5lclI7XG4gICAgICAgIGNvbnN0IHZ4ID0gTWF0aC5jb3MoYW5nbGUpICogcmFkO1xuICAgICAgICBjb25zdCB2eSA9IE1hdGguc2luKGFuZ2xlKSAqIHJhZDtcbiAgICAgICAgaWYgKHAgPT09IDApIGN0eC5tb3ZlVG8odngsIHZ5KTtcbiAgICAgICAgZWxzZSBjdHgubGluZVRvKHZ4LCB2eSk7XG4gICAgICB9XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG5cbiAgICAgIGNvbnN0IGdyYWQgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQoMCwgMCwgciAqIDAuMSwgMCwgMCwgcik7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgwLCBsYXllci5hY2NlbnQpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMC41NSwgbGF5ZXIuY29sb3IpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMTIsIDIyLCA0OCwgMC44MiknKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNIb3ZlcmVkID8gJyNmZmZmZmYnIDogbGF5ZXIuYWNjZW50O1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IGlzSG92ZXJlZCA/IDIuNCA6IDEuMTU7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIERlbGljYXRlIGNyeXN0YWxsaW5lIHNwb2tlcyBvbiBmaXJzdCA0IGxheWVyc1xuICAgICAgaWYgKGkgPCA0KSB7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1NSwgMjU1LCAyNTUsIDAuMjIpJztcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDAuODtcbiAgICAgICAgZm9yIChsZXQgcyA9IDA7IHMgPCA2OyBzKyspIHtcbiAgICAgICAgICBjb25zdCBhID0gKHMgKiBNYXRoLlBJKSAvIDM7XG4gICAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICAgIGN0eC5tb3ZlVG8oMCwgMCk7XG4gICAgICAgICAgY3R4LmxpbmVUbyhNYXRoLmNvcyhhKSAqIHIsIE1hdGguc2luKGEpICogcik7XG4gICAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3TGltaXRMaW5lcyhcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBmeDogbnVtYmVyLFxuICAgIGZ5OiBudW1iZXIsXG4gICAgc2l6ZTogbnVtYmVyLFxuICAgIHN0YXRlOiBSZW5kZXJTdGF0ZSxcbiAgICBsaW1pdDogbnVtYmVyIHwgbnVsbCxcbiAgICBzdGF0dXM6IHN0cmluZyxcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgcHVsc2UgPSAwLjc1ICsgTWF0aC5zaW4oc3RhdGUudGltZSAqIDMuMikgKiAwLjI1O1xuXG4gICAgaWYgKHN0YXRlLnZpc3VhbFN0eWxlID09PSAnc3F1YXJlcycpIHtcbiAgICAgIC8vIENoYWxsZW5nZSB0YXJnZXQgdmVydGljYWwgbGltaXQgbGluZSAoZ29sZCBkYXNoZWQpXG4gICAgICBpZiAoc3RhdGUubW9kZSA9PT0gJ2NoYWxsZW5nZScgJiYgc3RhdGUudGFyZ2V0TGltaXQgIT09IG51bGwpIHtcbiAgICAgICAgY29uc3QgdHggPSBmeCArIHN0YXRlLnRhcmdldExpbWl0ICogc2l6ZTtcbiAgICAgICAgY3R4LnNhdmUoKTtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjQwLCAyMDEsIDExMCwgMC45MiknO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgICAgY3R4LnNldExpbmVEYXNoKFs3LCA1XSk7XG4gICAgICAgIGN0eC5zaGFkb3dDb2xvciA9ICdyZ2JhKDI0MCwgMjAxLCAxMTAsIDAuNzUpJztcbiAgICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxMjtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHgubW92ZVRvKHR4LCBmeSAtIDgpO1xuICAgICAgICBjdHgubGluZVRvKHR4LCBmeSArIHNpemUgKyA4KTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgICBjdHguc2V0TGluZURhc2goW10pO1xuXG4gICAgICAgIC8vIFRhcmdldCB0YWcgYWJvdmUgZnJhbWVcbiAgICAgICAgdGhpcy5kcmF3UGlsbExhYmVsKFxuICAgICAgICAgIGN0eCxcbiAgICAgICAgICBgVEFSR0VUICR7c3RhdGUudGFyZ2V0TGltaXQudG9GaXhlZCgyKX1gLFxuICAgICAgICAgIE1hdGgubWF4KGZ4ICsgNTIsIE1hdGgubWluKGZ4ICsgc2l6ZSAtIDUyLCB0eCkpLFxuICAgICAgICAgIGZ5IC0gMTYsXG4gICAgICAgICAgJyNmMGM5NmUnLFxuICAgICAgICAgICcjMGExMDIwJyxcbiAgICAgICAgKTtcbiAgICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICAgIH1cblxuICAgICAgLy8gTGl2ZSBnbG93aW5nIGFzeW1wdG90aWMgbGltaXQgbGluZSBTX2luZlxuICAgICAgaWYgKGxpbWl0ICE9PSBudWxsICYmIGxpbWl0ID49IDAgJiYgbGltaXQgPD0gMS4xMikge1xuICAgICAgICBjb25zdCBseCA9IGZ4ICsgbGltaXQgKiBzaXplO1xuICAgICAgICBjb25zdCBpc092ZXJmbG93ID0gc3RhdHVzICE9PSAnY29udmVyZ2VzJztcbiAgICAgICAgY29uc3QgY29sID0gaXNPdmVyZmxvdyA/ICcjZmY1YjczJyA6ICcjNWJlNGZmJztcbiAgICAgICAgY3R4LnNhdmUoKTtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gY29sO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMi40O1xuICAgICAgICBjdHguc2hhZG93Q29sb3IgPSBjb2w7XG4gICAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTYgKiBwdWxzZTtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHgubW92ZVRvKGx4LCBmeSAtIDQpO1xuICAgICAgICBjdHgubGluZVRvKGx4LCBmeSArIHNpemUgKyA0KTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAgIC8vIFNtYWxsIGdsb3dpbmcgZGlhbW9uZCBub2RlcyBhdCB0b3AgYW5kIGJvdHRvbSBvZiBsaW1pdCBsaW5lXG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBjb2w7XG4gICAgICAgIHRoaXMuZHJhd0RpYW1vbmQoY3R4LCBseCwgZnksIDQuNSk7XG4gICAgICAgIHRoaXMuZHJhd0RpYW1vbmQoY3R4LCBseCwgZnkgKyBzaXplLCA0LjUpO1xuXG4gICAgICAgIC8vIExhYmVsIHR1Y2tlZCBjbGVhbmx5IGluc2lkZSB0aGUgYm90dG9tIGVkZ2Ugb2YgdGhlIGZyYW1lIHNvIGl0IG5ldmVyIGNvbGxpZGVzIHdpdGggMCAvIDAuNSAvIDEuMCB0aWNrc1xuICAgICAgICBjb25zdCBsYWJlbFggPSBNYXRoLm1heChmeCArIDQ0LCBNYXRoLm1pbihmeCArIHNpemUgLSA0NCwgbHgpKTtcbiAgICAgICAgdGhpcy5kcmF3UGlsbExhYmVsKFxuICAgICAgICAgIGN0eCxcbiAgICAgICAgICBgU1x1MjIxRT0ke2xpbWl0LnRvRml4ZWQoMil9YCxcbiAgICAgICAgICBsYWJlbFgsXG4gICAgICAgICAgZnkgKyBzaXplIC0gMTQsXG4gICAgICAgICAgY29sLFxuICAgICAgICAgICcjMDgxMTIyJyxcbiAgICAgICAgKTtcbiAgICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgLy8gU25vd2ZsYWtlIG1vZGU6IGNvbmNlbnRyaWMgZ2xvd2luZyB0YXJnZXQgJiBhc3ltcHRvdGljIGxpbWl0IHJpbmdzXG4gICAgICBjb25zdCBjeCA9IGZ4ICsgc2l6ZSAqIDAuNTtcbiAgICAgIGNvbnN0IGN5ID0gZnkgKyBzaXplICogMC41O1xuICAgICAgY29uc3QgbWF4UiA9IHNpemUgKiAwLjQ2O1xuXG4gICAgICBpZiAoc3RhdGUubW9kZSA9PT0gJ2NoYWxsZW5nZScgJiYgc3RhdGUudGFyZ2V0TGltaXQgIT09IG51bGwpIHtcbiAgICAgICAgY29uc3QgdHIgPSBNYXRoLnNxcnQoTWF0aC5tYXgoMC4wMSwgc3RhdGUudGFyZ2V0TGltaXQpKSAqIG1heFI7XG4gICAgICAgIGN0eC5zYXZlKCk7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI0MCwgMjAxLCAxMTAsIDAuOTUpJztcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuMjtcbiAgICAgICAgY3R4LnNldExpbmVEYXNoKFs3LCA1XSk7XG4gICAgICAgIGN0eC5zaGFkb3dDb2xvciA9ICdyZ2JhKDI0MCwgMjAxLCAxMTAsIDAuNzUpJztcbiAgICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxMjtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKGN4LCBjeSwgdHIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgICBjdHguc2V0TGluZURhc2goW10pO1xuICAgICAgICB0aGlzLmRyYXdQaWxsTGFiZWwoY3R4LCBgVEFSR0VUICR7c3RhdGUudGFyZ2V0TGltaXQudG9GaXhlZCgyKX1gLCBjeCwgZnkgLSAxNiwgJyNmMGM5NmUnLCAnIzBhMTAyMCcpO1xuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfVxuXG4gICAgICBpZiAobGltaXQgIT09IG51bGwgJiYgbGltaXQgPiAwICYmIGxpbWl0IDw9IDEuMjUpIHtcbiAgICAgICAgY29uc3QgbHIgPSBNYXRoLnNxcnQobGltaXQpICogbWF4UjtcbiAgICAgICAgY29uc3QgY29sID0gc3RhdHVzICE9PSAnY29udmVyZ2VzJyA/ICcjZmY1YjczJyA6ICcjNWJlNGZmJztcbiAgICAgICAgY3R4LnNhdmUoKTtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gY29sO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMi4yO1xuICAgICAgICBjdHguc2hhZG93Q29sb3IgPSBjb2w7XG4gICAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTQgKiBwdWxzZTtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKGN4LCBjeSwgbHIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0ZyYW1lT3ZlcmxheVRpY2tzKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgc2l6ZTogbnVtYmVyLFxuICAgIHN0YXR1czogc3RyaW5nLFxuICAgIGV4cGxvZGVGbGFzaDogbnVtYmVyLFxuICAgIGNvbnZlcmdlR2xvdzogbnVtYmVyLFxuICApOiB2b2lkIHtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGNvbnN0IGJvcmRlckNvbCA9XG4gICAgICBleHBsb2RlRmxhc2ggPiAwLjA1XG4gICAgICAgID8gJyNmZjViNzMnXG4gICAgICAgIDogY29udmVyZ2VHbG93ID4gMC4wNVxuICAgICAgICAgID8gJyM0NGU1YTgnXG4gICAgICAgICAgOiBzdGF0dXMgIT09ICdjb252ZXJnZXMnXG4gICAgICAgICAgICA/ICdyZ2JhKDI1NSwgOTEsIDExNSwgMC43MiknXG4gICAgICAgICAgICA6ICdyZ2JhKDI0MCwgMjAxLCAxMTAsIDAuNjUpJztcblxuICAgIGN0eC5zdHJva2VTdHlsZSA9IGJvcmRlckNvbDtcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguc3Ryb2tlUmVjdCh4LCB5LCBzaXplLCBzaXplKTtcblxuICAgIC8vIFN1YnRsZSBvdXRlciBoYWlybGluZSBhcmNoaXRlY3R1cmFsIGRvdWJsZS1ib3JkZXJcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxMzAsIDE3NSwgMjMwLCAwLjIyKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LnN0cm9rZVJlY3QoeCAtIDUsIHkgLSA1LCBzaXplICsgMTAsIHNpemUgKyAxMCk7XG5cbiAgICAvLyBDb3JuZXIgdGlja3MgJiBheGlzIGxhYmVscyAoMCwgMC41LCAxLjApXG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDE4MCwgMjAwLCAyMzUsIDAuNzgpJztcbiAgICBjdHguZm9udCA9ICc0MDAgMTAuNXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgY3R4LmZpbGxUZXh0KCcwJywgeCwgeSArIHNpemUgKyA4KTtcbiAgICBjdHguZmlsbFRleHQoJzAuNScsIHggKyBzaXplICogMC41LCB5ICsgc2l6ZSArIDgpO1xuICAgIGN0eC5maWxsVGV4dCgnMS4wJywgeCArIHNpemUsIHkgKyBzaXplICsgOCk7XG5cbiAgICAvLyBGcmFtZSB0aXRsZSBvbiBsZWZ0IHZlcnRpY2FsIG1hcmdpblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnRyYW5zbGF0ZSh4IC0gMTYsIHkgKyBzaXplICogMC41KTtcbiAgICBjdHgucm90YXRlKC1NYXRoLlBJIC8gMik7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDE1OCwgMTc2LCAyMDksIDAuNjUpJztcbiAgICBjdHguZm9udCA9ICc3MDAgMTBweCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dCgnMSBcdTAwRDcgMSBGSU5JVEUgU1RVRElPIEZSQU1FJywgMCwgMCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdDb252ZXJnZW5jZU1ldGVyKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHN0YXRlOiBSZW5kZXJTdGF0ZSxcbiAgICBsaW1pdDogbnVtYmVyIHwgbnVsbCxcbiAgICBzdGF0dXM6IHN0cmluZyxcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgeyB4LCBzaXplLCBtZXRlclksIG1ldGVySCB9ID0gdGhpcy5sYXlvdXQ7XG4gICAgaWYgKG1ldGVyWSArIG1ldGVySCArIDE0ID4gdGhpcy5oZWlnaHQpIHJldHVybjtcblxuICAgIC8vIENvbXB1dGUgY3VycmVudCB2aXNpYmxlIHBhcnRpYWwgc3VtIFNfTlxuICAgIGNvbnN0IHRlcm1zQ291bnQgPSBNYXRoLm1pbihzdGF0ZS5uLCBNYXRoLm1heCgxLCBNYXRoLmZsb29yKHN0YXRlLnZpc2libGVUZXJtcykpKTtcbiAgICBsZXQgcGFydGlhbCA9IDA7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0ZXJtc0NvdW50OyBpKyspIHtcbiAgICAgIHBhcnRpYWwgKz0gc3RhdGUuYTEgKiBNYXRoLnBvdyhzdGF0ZS5yLCBpKTtcbiAgICB9XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIC8vIEJhciB0cmFja1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg4LCAxMywgMjcsIDAuODUpJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxMjAsIDE3MCwgMjI1LCAwLjI4KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QoeCwgbWV0ZXJZLCBzaXplLCBtZXRlckgsIDYpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gRmlsbGVkIFNfTiBiYXJcbiAgICBjb25zdCBmaWxsRnJhYyA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEuMDYsIHBhcnRpYWwpKTtcbiAgICBjb25zdCBmaWxsVyA9IE1hdGgubWluKHNpemUsIGZpbGxGcmFjICogc2l6ZSk7XG4gICAgY29uc3QgYmFyR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCh4LCBtZXRlclksIHggKyBzaXplLCBtZXRlclkpO1xuICAgIGlmIChzdGF0dXMgIT09ICdjb252ZXJnZXMnIHx8IHBhcnRpYWwgPiAxLjAwNSkge1xuICAgICAgYmFyR3JhZC5hZGRDb2xvclN0b3AoMCwgJyNmZjViNzMnKTtcbiAgICAgIGJhckdyYWQuYWRkQ29sb3JTdG9wKDEsICcjZmZiNzAzJyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGJhckdyYWQuYWRkQ29sb3JTdG9wKDAsICcjMmM4Y2ZmJyk7XG4gICAgICBiYXJHcmFkLmFkZENvbG9yU3RvcCgwLjU1LCAnIzIyYzk5NycpO1xuICAgICAgYmFyR3JhZC5hZGRDb2xvclN0b3AoMSwgJyM1YmU0ZmYnKTtcbiAgICB9XG4gICAgY3R4LmZpbGxTdHlsZSA9IGJhckdyYWQ7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QoeCArIDEsIG1ldGVyWSArIDEsIE1hdGgubWF4KDAsIGZpbGxXIC0gMiksIG1ldGVySCAtIDIsIDUpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBUYXJnZXQgbGltaXQgbmVlZGxlIGluIENoYWxsZW5nZSBtb2RlXG4gICAgaWYgKHN0YXRlLm1vZGUgPT09ICdjaGFsbGVuZ2UnICYmIHN0YXRlLnRhcmdldExpbWl0ICE9PSBudWxsKSB7XG4gICAgICBjb25zdCB0eCA9IHggKyBNYXRoLm1pbigxLCBzdGF0ZS50YXJnZXRMaW1pdCkgKiBzaXplO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyNmMGM5NmUnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuNTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8odHgsIG1ldGVyWSAtIDMpO1xuICAgICAgY3R4LmxpbmVUbyh0eCwgbWV0ZXJZICsgbWV0ZXJIICsgMyk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgLy8gQXN5bXB0b3RpYyBsaW1pdCBuZWVkbGUgU19pbmZcbiAgICBpZiAobGltaXQgIT09IG51bGwgJiYgbGltaXQgPj0gMCAmJiBsaW1pdCA8PSAxLjAyKSB7XG4gICAgICBjb25zdCBseCA9IHggKyBNYXRoLm1pbigxLCBsaW1pdCkgKiBzaXplO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyM1YmU0ZmYnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGx4LCBtZXRlclkgLSAyKTtcbiAgICAgIGN0eC5saW5lVG8obHgsIG1ldGVyWSArIG1ldGVySCArIDIpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIE1ldGVyIHRleHQgaW5zaWRlIGJhclxuICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmZmZmZic7XG4gICAgY3R4LnNoYWRvd0NvbG9yID0gJ3JnYmEoMCwgMCwgMCwgMC44KSc7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSA0O1xuICAgIGN0eC5mb250ID0gJzcwMCAxMXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dChgUyR7dGhpcy50b1N1YnNjcmlwdCh0ZXJtc0NvdW50KX0gPSAke3BhcnRpYWwudG9GaXhlZCg0KX1gLCB4ICsgMTAsIG1ldGVyWSArIG1ldGVySCAqIDAuNSk7XG5cbiAgICBjdHgudGV4dEFsaWduID0gJ3JpZ2h0JztcbiAgICBjb25zdCByaWdodFR4dCA9XG4gICAgICBzdGF0dXMgPT09ICdkaXZlcmdlcydcbiAgICAgICAgPyAnRElWRVJHRVMgKHxyfCBcdTIyNjUgMSknXG4gICAgICAgIDogc3RhdHVzID09PSAnb3ZlcmZsb3cnXG4gICAgICAgICAgPyBgT1ZFUkZMT1cgKFNcdTIyMUUgPSAke2xpbWl0Py50b0ZpeGVkKDIpfSlgXG4gICAgICAgICAgOiBgU1x1MjIxRSA9ICR7bGltaXQ/LnRvRml4ZWQoNCl9YDtcbiAgICBjdHguZmlsbFN0eWxlID0gc3RhdHVzICE9PSAnY29udmVyZ2VzJyA/ICcjZmZkMTY2JyA6ICcjZDhmNmZmJztcbiAgICBjdHguZmlsbFRleHQocmlnaHRUeHQsIHggKyBzaXplIC0gMTAsIG1ldGVyWSArIG1ldGVySCAqIDAuNSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1NoYXR0ZXJlZEZyYW1lQ3JhY2tzKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgc2l6ZTogbnVtYmVyLFxuICAgIGZsYXNoOiBudW1iZXIsXG4gICk6IHZvaWQge1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGByZ2JhKDI1NSwgNjUsIDk1LCAkezAuMTQgKyAwLjE2ICogZmxhc2h9KWA7XG4gICAgY3R4LmZpbGxSZWN0KHgsIHksIHNpemUsIHNpemUpO1xuXG4gICAgLy8gSmFnZ2VkIGZyYWN0dXJlIGxpbmVzIHJhZGlhdGluZyBmcm9tIGNlbnRlclxuICAgIGNvbnN0IGN4ID0geCArIHNpemUgKiAwLjU7XG4gICAgY29uc3QgY3kgPSB5ICsgc2l6ZSAqIDAuNTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgyNTUsIDE2MCwgMTc1LCAkezAuNDUgKyAwLjQgKiBmbGFzaH0pYDtcbiAgICBjdHgubGluZVdpZHRoID0gMS42O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgODsgaSsrKSB7XG4gICAgICBjb25zdCBhID0gKGkgKiBNYXRoLlBJKSAvIDQgKyAwLjI1O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhjeCwgY3kpO1xuICAgICAgY3R4LmxpbmVUbyhjeCArIE1hdGguY29zKGEgKyAwLjA4KSAqIHNpemUgKiAwLjI1LCBjeSArIE1hdGguc2luKGEgKyAwLjA4KSAqIHNpemUgKiAwLjI1KTtcbiAgICAgIGN0eC5saW5lVG8oY3ggKyBNYXRoLmNvcyhhKSAqIHNpemUgKiAwLjUyLCBjeSArIE1hdGguc2luKGEpICogc2l6ZSAqIDAuNTIpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmZDlkZic7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDE4cHggXCJDaGFrcmEgUGV0Y2hcIiwgc2Fucy1zZXJpZic7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjdHguZmlsbFRleHQoJ0dSSUQgT1ZFUkZJTExFRCBcdTIwMTQgRElWRVJHRU5UIScsIGN4LCBjeSAtIDEwKTtcbiAgICBjdHguZm9udCA9ICc0MDAgMTIuNXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI2YwYzk2ZSc7XG4gICAgY3R4LmZpbGxUZXh0KCdLZWVwIHxyfCA8IDEgYW5kIFNcdTIyMUUgXHUyMjY0IDEuMDAnLCBjeCwgY3kgKyAxNik7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1NwYXJrcyhjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgc3BhcmtzOiBTcGFya1BhcnRpY2xlW10pOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IHMgb2Ygc3BhcmtzKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gTWF0aC5tYXgoMCwgcy5hbHBoYSk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gcy5jb2xvcjtcbiAgICAgIGN0eC5zaGFkb3dDb2xvciA9IHMuY29sb3I7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IDg7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHMueCwgcy55LCBzLnJhZGl1cywgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U2hhcmRzKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBzaGFyZHM6IEV4cGxvc2lvblNoYXJkW10pOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IHNoIG9mIHNoYXJkcykge1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC50cmFuc2xhdGUoc2gueCwgc2gueSk7XG4gICAgICBjdHgucm90YXRlKHNoLmFuZ2xlKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IE1hdGgubWF4KDAsIHNoLmFscGhhKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBzaC5jb2xvcjtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmZmM2QxJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzaC5zaWRlczsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGEgPSAoaSAqIE1hdGguUEkgKiAyKSAvIHNoLnNpZGVzO1xuICAgICAgICBjb25zdCBweCA9IE1hdGguY29zKGEpICogc2guc2l6ZTtcbiAgICAgICAgY29uc3QgcHkgPSBNYXRoLnNpbihhKSAqIHNoLnNpemU7XG4gICAgICAgIGlmIChpID09PSAwKSBjdHgubW92ZVRvKHB4LCBweSk7XG4gICAgICAgIGVsc2UgY3R4LmxpbmVUbyhweCwgcHkpO1xuICAgICAgfVxuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3SW5zcGVjdGlvblRvb2x0aXAoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHN0YXRlOiBSZW5kZXJTdGF0ZSk6IHZvaWQge1xuICAgIGNvbnN0IGlkeCA9IHN0YXRlLmhvdmVyZWRJbmRleDtcbiAgICBpZiAoIWlkeCkgcmV0dXJuO1xuICAgIGNvbnN0IHZhbCA9IHN0YXRlLmExICogTWF0aC5wb3coc3RhdGUuciwgaWR4IC0gMSk7XG4gICAgbGV0IHBhcnRpYWwgPSAwO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgaWR4OyBpKyspIHBhcnRpYWwgKz0gc3RhdGUuYTEgKiBNYXRoLnBvdyhzdGF0ZS5yLCBpKTtcblxuICAgIGNvbnN0IHRleHQgPSBgVGVybSBuPSR7aWR4fSAgfCAgYSR7dGhpcy50b1N1YnNjcmlwdChpZHgpfSA9ICR7dmFsLnRvRml4ZWQoNCl9ICgke2Zvcm1hdEZyYWN0aW9uKHZhbCl9KSAgfCAgUyR7dGhpcy50b1N1YnNjcmlwdChpZHgpfSA9ICR7cGFydGlhbC50b0ZpeGVkKDQpfWA7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguZm9udCA9ICc3MDAgMTEuNXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGNvbnN0IHcgPSBjdHgubWVhc3VyZVRleHQodGV4dCkud2lkdGggKyAyMjtcbiAgICBjb25zdCBoID0gMjY7XG4gICAgY29uc3QgdHggPSBNYXRoLm1heCgxMiwgTWF0aC5taW4odGhpcy53aWR0aCAtIHcgLSAxMiwgdGhpcy5sYXlvdXQueCArICh0aGlzLmxheW91dC5zaXplIC0gdykgKiAwLjUpKTtcbiAgICBjb25zdCB0eSA9IE1hdGgubWF4KDUyLCB0aGlzLmxheW91dC55ICsgMTApO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDgsIDEzLCAyNywgMC45MiknO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDkxLCAyMjgsIDI1NSwgMC43KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuMjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LnJvdW5kUmVjdCh0eCwgdHksIHcsIGgsIDgpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjZWFmNmZmJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dCh0ZXh0LCB0eCArIHcgKiAwLjUsIHR5ICsgaCAqIDAuNSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BpbGxMYWJlbChcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICB0ZXh0OiBzdHJpbmcsXG4gICAgY3g6IG51bWJlcixcbiAgICBjeTogbnVtYmVyLFxuICAgIGJnOiBzdHJpbmcsXG4gICAgZmc6IHN0cmluZyxcbiAgKTogdm9pZCB7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguZm9udCA9ICc3MDAgMTAuNXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGNvbnN0IHcgPSBjdHgubWVhc3VyZVRleHQodGV4dCkud2lkdGggKyAxMjtcbiAgICBjb25zdCBoID0gMTg7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGJnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucm91bmRSZWN0KGN4IC0gdyAqIDAuNSwgY3kgLSBoICogMC41LCB3LCBoLCA1KTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9IGZnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY3R4LmZpbGxUZXh0KHRleHQsIGN4LCBjeSArIDAuNSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0RpYW1vbmQoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHg6IG51bWJlciwgeTogbnVtYmVyLCByOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyh4LCB5IC0gcik7XG4gICAgY3R4LmxpbmVUbyh4ICsgciwgeSk7XG4gICAgY3R4LmxpbmVUbyh4LCB5ICsgcik7XG4gICAgY3R4LmxpbmVUbyh4IC0gciwgeSk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG4gIH1cblxuICBwcml2YXRlIHRvU3Vic2NyaXB0KG51bTogbnVtYmVyKTogc3RyaW5nIHtcbiAgICBjb25zdCBzdWJzID0gJ1x1MjA4MFx1MjA4MVx1MjA4Mlx1MjA4M1x1MjA4NFx1MjA4NVx1MjA4Nlx1MjA4N1x1MjA4OFx1MjA4OSc7XG4gICAgcmV0dXJuIFN0cmluZyhudW0pXG4gICAgICAuc3BsaXQoJycpXG4gICAgICAubWFwKChjaCkgPT4gc3Vic1tOdW1iZXIoY2gpXSA/PyBjaClcbiAgICAgIC5qb2luKCcnKTtcbiAgfVxufVxuIiwgImltcG9ydCB7IGNsYXNzaWZ5U2VyaWVzLCBjb21wdXRlTGltaXQsIGZvcm1hdFZhbHVlV2l0aEZyYWN0aW9uIH0gZnJvbSAnLi9tYXRoJztcbmltcG9ydCB7IENoYWxsZW5nZSwgR2FtZU1vZGUsIFNjcmVlblN0YXRlLCBWaXN1YWxTdHlsZSB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFVJSGFuZGxlcnMge1xuICBvblN0YXJ0Q2hhbGxlbmdlOiAoKSA9PiB2b2lkO1xuICBvblN0YXJ0U2FuZGJveDogKCkgPT4gdm9pZDtcbiAgb25Td2l0Y2hNb2RlOiAobW9kZTogR2FtZU1vZGUpID0+IHZvaWQ7XG4gIG9uVG9nZ2xlTXV0ZTogKCkgPT4gdm9pZDtcbiAgb25DaGFuZ2VBMTogKHZhbDogbnVtYmVyKSA9PiB2b2lkO1xuICBvbkNoYW5nZVI6ICh2YWw6IG51bWJlcikgPT4gdm9pZDtcbiAgb25DaGFuZ2VOOiAodmFsOiBudW1iZXIpID0+IHZvaWQ7XG4gIG9uQ2hhbmdlU3R5bGU6IChzdHlsZTogVmlzdWFsU3R5bGUpID0+IHZvaWQ7XG4gIG9uUHJpbWFyeUFjdGlvbjogKCkgPT4gdm9pZDtcbiAgb25TZWNvbmRhcnlBY3Rpb246ICgpID0+IHZvaWQ7XG4gIG9uU2VsZWN0UHJlc2V0OiAocHJlc2V0OiBzdHJpbmcpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBTdHVkaW9VSSB7XG4gIHByaXZhdGUgZWxzOiB7XG4gICAgdGl0bGVPdmVybGF5OiBIVE1MRWxlbWVudDtcbiAgICBnYW1lb3Zlck92ZXJsYXk6IEhUTUxFbGVtZW50O1xuICAgIGJ0blN0YXJ0Q2hhbGxlbmdlOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICBidG5TdGFydFNhbmRib3g6IEhUTUxCdXR0b25FbGVtZW50O1xuICAgIGJ0blJldHJ5Q2hhbGxlbmdlOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICBidG5Hb1NhbmRib3g6IEhUTUxCdXR0b25FbGVtZW50O1xuICAgIGJ0bk1vZGVDaGFsbGVuZ2U6IEhUTUxCdXR0b25FbGVtZW50O1xuICAgIGJ0bk1vZGVTYW5kYm94OiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICBidG5NdXRlOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICBjaGFsbGVuZ2VIdWRDaGlwczogSFRNTEVsZW1lbnQ7XG4gICAgc2FuZGJveEh1ZENoaXA6IEhUTUxFbGVtZW50O1xuICAgIGh1ZFNjb3JlOiBIVE1MRWxlbWVudDtcbiAgICBodWRTdHJlYWs6IEhUTUxFbGVtZW50O1xuICAgIGh1ZExpdmVzOiBIVE1MRWxlbWVudDtcbiAgICBmZWVkYmFja0Jhbm5lcjogSFRNTEVsZW1lbnQ7XG4gICAgY2hhbGxlbmdlQ2FyZDogSFRNTEVsZW1lbnQ7XG4gICAgc2FuZGJveFByZXNldHNDYXJkOiBIVE1MRWxlbWVudDtcbiAgICBjaGFsbGVuZ2VTdGFnZUxibDogSFRNTEVsZW1lbnQ7XG4gICAgY2hhbGxlbmdlVGFyZ2V0TGJsOiBIVE1MRWxlbWVudDtcbiAgICBjaGFsbGVuZ2VUaXRsZTogSFRNTEVsZW1lbnQ7XG4gICAgY2hhbGxlbmdlUHJvbXB0OiBIVE1MRWxlbWVudDtcbiAgICBzaWdtYVVwcGVyOiBIVE1MRWxlbWVudDtcbiAgICBzaWdtYUxvd2VyOiBIVE1MRWxlbWVudDtcbiAgICBzaWdtYVRlcm06IEhUTUxFbGVtZW50O1xuICAgIGNvbnZlcmdlbmNlQmFkZ2U6IEhUTUxFbGVtZW50O1xuICAgIHBhcnRpYWxTdW1MYmw6IEhUTUxFbGVtZW50O1xuICAgIHBhcnRpYWxTdW1WYWw6IEhUTUxFbGVtZW50O1xuICAgIGxpbWl0U3VtVmFsOiBIVE1MRWxlbWVudDtcbiAgICBzbGlkZXJBMTogSFRNTElucHV0RWxlbWVudDtcbiAgICBzbGlkZXJSOiBIVE1MSW5wdXRFbGVtZW50O1xuICAgIHNsaWRlck46IEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgYTFEZWM6IEhUTUxCdXR0b25FbGVtZW50O1xuICAgIGExSW5jOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICByRGVjOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICBySW5jOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICBuRGVjOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICBuSW5jOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB2YWxBMTogSFRNTEVsZW1lbnQ7XG4gICAgdmFsUjogSFRNTEVsZW1lbnQ7XG4gICAgdmFsTjogSFRNTEVsZW1lbnQ7XG4gICAgbG9ja0ExVGFnOiBIVE1MRWxlbWVudDtcbiAgICBsb2NrUlRhZzogSFRNTEVsZW1lbnQ7XG4gICAgdGVybXNDb250cm9sR3JvdXA6IEhUTUxFbGVtZW50O1xuICAgIGJ0blN0eWxlU3F1YXJlczogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgYnRuU3R5bGVTbm93Zmxha2U6IEhUTUxCdXR0b25FbGVtZW50O1xuICAgIGJ0blByaW1hcnlBY3Rpb246IEhUTUxCdXR0b25FbGVtZW50O1xuICAgIGJ0blNlY29uZGFyeUFjdGlvbjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgZ29TY29yZTogSFRNTEVsZW1lbnQ7XG4gICAgZ29TdHJlYWs6IEhUTUxFbGVtZW50O1xuICAgIGdvSGlnaDogSFRNTEVsZW1lbnQ7XG4gICAgZ2FtZW92ZXJSZWFzb246IEhUTUxFbGVtZW50O1xuICB9O1xuXG4gIHByaXZhdGUgYmFubmVyVGltZXI6IG51bWJlciB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKGhhbmRsZXJzOiBVSUhhbmRsZXJzKSB7XG4gICAgY29uc3QgcSA9IDxUIGV4dGVuZHMgSFRNTEVsZW1lbnQ+KGlkOiBzdHJpbmcpOiBUID0+IHtcbiAgICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoaWQpO1xuICAgICAgaWYgKCFlbCkgdGhyb3cgbmV3IEVycm9yKGBNaXNzaW5nIERPTSBlbGVtZW50ICMke2lkfWApO1xuICAgICAgcmV0dXJuIGVsIGFzIFQ7XG4gICAgfTtcblxuICAgIHRoaXMuZWxzID0ge1xuICAgICAgdGl0bGVPdmVybGF5OiBxKCd0aXRsZS1vdmVybGF5JyksXG4gICAgICBnYW1lb3Zlck92ZXJsYXk6IHEoJ2dhbWVvdmVyLW92ZXJsYXknKSxcbiAgICAgIGJ0blN0YXJ0Q2hhbGxlbmdlOiBxKCdidG4tc3RhcnQtY2hhbGxlbmdlJyksXG4gICAgICBidG5TdGFydFNhbmRib3g6IHEoJ2J0bi1zdGFydC1zYW5kYm94JyksXG4gICAgICBidG5SZXRyeUNoYWxsZW5nZTogcSgnYnRuLXJldHJ5LWNoYWxsZW5nZScpLFxuICAgICAgYnRuR29TYW5kYm94OiBxKCdidG4tZ28tc2FuZGJveCcpLFxuICAgICAgYnRuTW9kZUNoYWxsZW5nZTogcSgnYnRuLW1vZGUtY2hhbGxlbmdlJyksXG4gICAgICBidG5Nb2RlU2FuZGJveDogcSgnYnRuLW1vZGUtc2FuZGJveCcpLFxuICAgICAgYnRuTXV0ZTogcSgnYnRuLW11dGUnKSxcbiAgICAgIGNoYWxsZW5nZUh1ZENoaXBzOiBxKCdjaGFsbGVuZ2UtaHVkLWNoaXBzJyksXG4gICAgICBzYW5kYm94SHVkQ2hpcDogcSgnc2FuZGJveC1odWQtY2hpcCcpLFxuICAgICAgaHVkU2NvcmU6IHEoJ2h1ZC1zY29yZScpLFxuICAgICAgaHVkU3RyZWFrOiBxKCdodWQtc3RyZWFrJyksXG4gICAgICBodWRMaXZlczogcSgnaHVkLWxpdmVzJyksXG4gICAgICBmZWVkYmFja0Jhbm5lcjogcSgnZmVlZGJhY2stYmFubmVyJyksXG4gICAgICBjaGFsbGVuZ2VDYXJkOiBxKCdjaGFsbGVuZ2UtY2FyZCcpLFxuICAgICAgc2FuZGJveFByZXNldHNDYXJkOiBxKCdzYW5kYm94LXByZXNldHMtY2FyZCcpLFxuICAgICAgY2hhbGxlbmdlU3RhZ2VMYmw6IHEoJ2NoYWxsZW5nZS1zdGFnZS1sYmwnKSxcbiAgICAgIGNoYWxsZW5nZVRhcmdldExibDogcSgnY2hhbGxlbmdlLXRhcmdldC1sYmwnKSxcbiAgICAgIGNoYWxsZW5nZVRpdGxlOiBxKCdjaGFsbGVuZ2UtdGl0bGUnKSxcbiAgICAgIGNoYWxsZW5nZVByb21wdDogcSgnY2hhbGxlbmdlLXByb21wdCcpLFxuICAgICAgc2lnbWFVcHBlcjogcSgnc2lnbWEtdXBwZXInKSxcbiAgICAgIHNpZ21hTG93ZXI6IHEoJ3NpZ21hLWxvd2VyJyksXG4gICAgICBzaWdtYVRlcm06IHEoJ3NpZ21hLXRlcm0nKSxcbiAgICAgIGNvbnZlcmdlbmNlQmFkZ2U6IHEoJ2NvbnZlcmdlbmNlLWJhZGdlJyksXG4gICAgICBwYXJ0aWFsU3VtTGJsOiBxKCdwYXJ0aWFsLXN1bS1sYmwnKSxcbiAgICAgIHBhcnRpYWxTdW1WYWw6IHEoJ3BhcnRpYWwtc3VtLXZhbCcpLFxuICAgICAgbGltaXRTdW1WYWw6IHEoJ2xpbWl0LXN1bS12YWwnKSxcbiAgICAgIHNsaWRlckExOiBxKCdzbGlkZXItYTEnKSxcbiAgICAgIHNsaWRlclI6IHEoJ3NsaWRlci1yJyksXG4gICAgICBzbGlkZXJOOiBxKCdzbGlkZXItbicpLFxuICAgICAgYTFEZWM6IHEoJ2ExLWRlYycpLFxuICAgICAgYTFJbmM6IHEoJ2ExLWluYycpLFxuICAgICAgckRlYzogcSgnci1kZWMnKSxcbiAgICAgIHJJbmM6IHEoJ3ItaW5jJyksXG4gICAgICBuRGVjOiBxKCduLWRlYycpLFxuICAgICAgbkluYzogcSgnbi1pbmMnKSxcbiAgICAgIHZhbEExOiBxKCd2YWwtYTEnKSxcbiAgICAgIHZhbFI6IHEoJ3ZhbC1yJyksXG4gICAgICB2YWxOOiBxKCd2YWwtbicpLFxuICAgICAgbG9ja0ExVGFnOiBxKCdsb2NrLWExLXRhZycpLFxuICAgICAgbG9ja1JUYWc6IHEoJ2xvY2stci10YWcnKSxcbiAgICAgIHRlcm1zQ29udHJvbEdyb3VwOiBxKCd0ZXJtcy1jb250cm9sLWdyb3VwJyksXG4gICAgICBidG5TdHlsZVNxdWFyZXM6IHEoJ2J0bi1zdHlsZS1zcXVhcmVzJyksXG4gICAgICBidG5TdHlsZVNub3dmbGFrZTogcSgnYnRuLXN0eWxlLXNub3dmbGFrZScpLFxuICAgICAgYnRuUHJpbWFyeUFjdGlvbjogcSgnYnRuLXByaW1hcnktYWN0aW9uJyksXG4gICAgICBidG5TZWNvbmRhcnlBY3Rpb246IHEoJ2J0bi1zZWNvbmRhcnktYWN0aW9uJyksXG4gICAgICBnb1Njb3JlOiBxKCdnby1zY29yZScpLFxuICAgICAgZ29TdHJlYWs6IHEoJ2dvLXN0cmVhaycpLFxuICAgICAgZ29IaWdoOiBxKCdnby1oaWdoJyksXG4gICAgICBnYW1lb3ZlclJlYXNvbjogcSgnZ2FtZW92ZXItcmVhc29uJyksXG4gICAgfTtcblxuICAgIHRoaXMuZWxzLmJ0blN0YXJ0Q2hhbGxlbmdlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gaGFuZGxlcnMub25TdGFydENoYWxsZW5nZSgpKTtcbiAgICB0aGlzLmVscy5idG5TdGFydFNhbmRib3guYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBoYW5kbGVycy5vblN0YXJ0U2FuZGJveCgpKTtcbiAgICB0aGlzLmVscy5idG5SZXRyeUNoYWxsZW5nZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IGhhbmRsZXJzLm9uU3RhcnRDaGFsbGVuZ2UoKSk7XG4gICAgdGhpcy5lbHMuYnRuR29TYW5kYm94LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gaGFuZGxlcnMub25TdGFydFNhbmRib3goKSk7XG5cbiAgICB0aGlzLmVscy5idG5Nb2RlQ2hhbGxlbmdlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gaGFuZGxlcnMub25Td2l0Y2hNb2RlKCdjaGFsbGVuZ2UnKSk7XG4gICAgdGhpcy5lbHMuYnRuTW9kZVNhbmRib3guYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBoYW5kbGVycy5vblN3aXRjaE1vZGUoJ3NhbmRib3gnKSk7XG4gICAgdGhpcy5lbHMuYnRuTXV0ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IGhhbmRsZXJzLm9uVG9nZ2xlTXV0ZSgpKTtcblxuICAgIHRoaXMuZWxzLnNsaWRlckExLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgaGFuZGxlcnMub25DaGFuZ2VBMShOdW1iZXIodGhpcy5lbHMuc2xpZGVyQTEudmFsdWUpKTtcbiAgICB9KTtcbiAgICB0aGlzLmVscy5zbGlkZXJSLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgaGFuZGxlcnMub25DaGFuZ2VSKE51bWJlcih0aGlzLmVscy5zbGlkZXJSLnZhbHVlKSk7XG4gICAgfSk7XG4gICAgdGhpcy5lbHMuc2xpZGVyTi5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgIGhhbmRsZXJzLm9uQ2hhbmdlTihOdW1iZXIodGhpcy5lbHMuc2xpZGVyTi52YWx1ZSkpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbHMuYTFEZWMuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBuZXh0ID0gTWF0aC5tYXgoMC4wNSwgTWF0aC5yb3VuZCgoTnVtYmVyKHRoaXMuZWxzLnNsaWRlckExLnZhbHVlKSAtIDAuMDUpICogMTAwKSAvIDEwMCk7XG4gICAgICBoYW5kbGVycy5vbkNoYW5nZUExKG5leHQpO1xuICAgIH0pO1xuICAgIHRoaXMuZWxzLmExSW5jLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgbmV4dCA9IE1hdGgubWluKDEuMCwgTWF0aC5yb3VuZCgoTnVtYmVyKHRoaXMuZWxzLnNsaWRlckExLnZhbHVlKSArIDAuMDUpICogMTAwKSAvIDEwMCk7XG4gICAgICBoYW5kbGVycy5vbkNoYW5nZUExKG5leHQpO1xuICAgIH0pO1xuICAgIHRoaXMuZWxzLnJEZWMuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBuZXh0ID0gTWF0aC5tYXgoLTAuOTUsIE1hdGgucm91bmQoKE51bWJlcih0aGlzLmVscy5zbGlkZXJSLnZhbHVlKSAtIDAuMDUpICogMTAwKSAvIDEwMCk7XG4gICAgICBoYW5kbGVycy5vbkNoYW5nZVIobmV4dCk7XG4gICAgfSk7XG4gICAgdGhpcy5lbHMuckluYy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IG5leHQgPSBNYXRoLm1pbigxLjI1LCBNYXRoLnJvdW5kKChOdW1iZXIodGhpcy5lbHMuc2xpZGVyUi52YWx1ZSkgKyAwLjA1KSAqIDEwMCkgLyAxMDApO1xuICAgICAgaGFuZGxlcnMub25DaGFuZ2VSKG5leHQpO1xuICAgIH0pO1xuICAgIHRoaXMuZWxzLm5EZWMuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBuZXh0ID0gTWF0aC5tYXgoMSwgTnVtYmVyKHRoaXMuZWxzLnNsaWRlck4udmFsdWUpIC0gMSk7XG4gICAgICBoYW5kbGVycy5vbkNoYW5nZU4obmV4dCk7XG4gICAgfSk7XG4gICAgdGhpcy5lbHMubkluYy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IG5leHQgPSBNYXRoLm1pbigyMCwgTnVtYmVyKHRoaXMuZWxzLnNsaWRlck4udmFsdWUpICsgMSk7XG4gICAgICBoYW5kbGVycy5vbkNoYW5nZU4obmV4dCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmVscy5idG5TdHlsZVNxdWFyZXMuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBoYW5kbGVycy5vbkNoYW5nZVN0eWxlKCdzcXVhcmVzJykpO1xuICAgIHRoaXMuZWxzLmJ0blN0eWxlU25vd2ZsYWtlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gaGFuZGxlcnMub25DaGFuZ2VTdHlsZSgnc25vd2ZsYWtlJykpO1xuICAgIHRoaXMuZWxzLmJ0blByaW1hcnlBY3Rpb24uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBoYW5kbGVycy5vblByaW1hcnlBY3Rpb24oKSk7XG4gICAgdGhpcy5lbHMuYnRuU2Vjb25kYXJ5QWN0aW9uLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gaGFuZGxlcnMub25TZWNvbmRhcnlBY3Rpb24oKSk7XG5cbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtcHJlc2V0XScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICBjb25zdCBrZXkgPSBidG4uZGF0YXNldC5wcmVzZXQ7XG4gICAgICAgIGlmIChrZXkpIGhhbmRsZXJzLm9uU2VsZWN0UHJlc2V0KGtleSk7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBzeW5jU2NyZWVuKHNjcmVlbjogU2NyZWVuU3RhdGUpOiB2b2lkIHtcbiAgICBjb25zdCBhcHAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYXBwJyk7XG4gICAgaWYgKGFwcCkge1xuICAgICAgYXBwLmNsYXNzTGlzdC50b2dnbGUoJ3NjcmVlbi10aXRsZScsIHNjcmVlbiA9PT0gJ3RpdGxlJyk7XG4gICAgfVxuICAgIHRoaXMuZWxzLnRpdGxlT3ZlcmxheS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzY3JlZW4gIT09ICd0aXRsZScpO1xuICAgIHRoaXMuZWxzLmdhbWVvdmVyT3ZlcmxheS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzY3JlZW4gIT09ICdnYW1lb3ZlcicpO1xuICB9XG5cbiAgcHVibGljIHN5bmNNb2RlKG1vZGU6IEdhbWVNb2RlLCBpc0FuaW1hdGluZ1NhbmRib3g6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBjb25zdCBpc0NoYWxsZW5nZSA9IG1vZGUgPT09ICdjaGFsbGVuZ2UnO1xuICAgIHRoaXMuZWxzLmJ0bk1vZGVDaGFsbGVuZ2UuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgaXNDaGFsbGVuZ2UpO1xuICAgIHRoaXMuZWxzLmJ0bk1vZGVDaGFsbGVuZ2Uuc2V0QXR0cmlidXRlKCdhcmlhLXNlbGVjdGVkJywgU3RyaW5nKGlzQ2hhbGxlbmdlKSk7XG4gICAgdGhpcy5lbHMuYnRuTW9kZVNhbmRib3guY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgIWlzQ2hhbGxlbmdlKTtcbiAgICB0aGlzLmVscy5idG5Nb2RlU2FuZGJveC5zZXRBdHRyaWJ1dGUoJ2FyaWEtc2VsZWN0ZWQnLCBTdHJpbmcoIWlzQ2hhbGxlbmdlKSk7XG5cbiAgICB0aGlzLmVscy5jaGFsbGVuZ2VDYXJkLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbi1lbCcsICFpc0NoYWxsZW5nZSk7XG4gICAgdGhpcy5lbHMuc2FuZGJveFByZXNldHNDYXJkLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbi1lbCcsIGlzQ2hhbGxlbmdlKTtcbiAgICB0aGlzLmVscy5jaGFsbGVuZ2VIdWRDaGlwcy5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4tZWwnLCAhaXNDaGFsbGVuZ2UpO1xuICAgIHRoaXMuZWxzLnNhbmRib3hIdWRDaGlwLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbi1lbCcsIGlzQ2hhbGxlbmdlKTtcbiAgICB0aGlzLmVscy50ZXJtc0NvbnRyb2xHcm91cC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4tZWwnLCBpc0NoYWxsZW5nZSk7XG5cbiAgICB0aGlzLmVscy5idG5QcmltYXJ5QWN0aW9uLnRleHRDb250ZW50ID0gaXNDaGFsbGVuZ2VcbiAgICAgID8gJ1RpbGUgJiBWZXJpZnknXG4gICAgICA6IGlzQW5pbWF0aW5nU2FuZGJveFxuICAgICAgICA/ICdQYXVzZSBUaWxpbmcnXG4gICAgICAgIDogJ0FuaW1hdGUgU2VyaWVzJztcbiAgICB0aGlzLmVscy5idG5TZWNvbmRhcnlBY3Rpb24udGV4dENvbnRlbnQgPSBpc0NoYWxsZW5nZSA/ICdSZXNldCcgOiAnUmVzZXQnO1xuICB9XG5cbiAgcHVibGljIHN5bmNTdHlsZShzdHlsZTogVmlzdWFsU3R5bGUpOiB2b2lkIHtcbiAgICB0aGlzLmVscy5idG5TdHlsZVNxdWFyZXMuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgc3R5bGUgPT09ICdzcXVhcmVzJyk7XG4gICAgdGhpcy5lbHMuYnRuU3R5bGVTbm93Zmxha2UuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgc3R5bGUgPT09ICdzbm93Zmxha2UnKTtcbiAgfVxuXG4gIHB1YmxpYyBzeW5jTXV0ZShtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuZWxzLmJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdcdUQ4M0RcdUREMDcnIDogJ1x1RDgzRFx1REQwQSc7XG4gIH1cblxuICBwdWJsaWMgc3luY0NoYWxsZW5nZShjaGFsbGVuZ2U6IENoYWxsZW5nZSwgaW5kZXg6IG51bWJlciwgdG90YWxIYW5kY3JhZnRlZDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgc3RhZ2VTdHIgPVxuICAgICAgaW5kZXggPCB0b3RhbEhhbmRjcmFmdGVkID8gYENoYWxsZW5nZSAke2luZGV4ICsgMX0gLyAke3RvdGFsSGFuZGNyYWZ0ZWR9YCA6IGBFbmRsZXNzICMke2luZGV4ICsgMX1gO1xuICAgIHRoaXMuZWxzLmNoYWxsZW5nZVN0YWdlTGJsLnRleHRDb250ZW50ID0gc3RhZ2VTdHI7XG4gICAgdGhpcy5lbHMuY2hhbGxlbmdlVGFyZ2V0TGJsLnRleHRDb250ZW50ID0gYFRhcmdldCBTXHUyMjFFID0gJHtjaGFsbGVuZ2UudGFyZ2V0TGltaXQudG9GaXhlZCgyKX1gO1xuICAgIHRoaXMuZWxzLmNoYWxsZW5nZVRpdGxlLnRleHRDb250ZW50ID0gY2hhbGxlbmdlLnRpdGxlO1xuICAgIHRoaXMuZWxzLmNoYWxsZW5nZVByb21wdC50ZXh0Q29udGVudCA9IGNoYWxsZW5nZS5wcm9tcHQ7XG5cbiAgICBjb25zdCBhMUxvY2tlZCA9IGNoYWxsZW5nZS5sb2NrZWRBMSAhPT0gdW5kZWZpbmVkO1xuICAgIGNvbnN0IHJMb2NrZWQgPSBjaGFsbGVuZ2UubG9ja2VkUiAhPT0gdW5kZWZpbmVkO1xuXG4gICAgdGhpcy5lbHMuc2xpZGVyQTEuZGlzYWJsZWQgPSBhMUxvY2tlZDtcbiAgICB0aGlzLmVscy5hMURlYy5kaXNhYmxlZCA9IGExTG9ja2VkO1xuICAgIHRoaXMuZWxzLmExSW5jLmRpc2FibGVkID0gYTFMb2NrZWQ7XG4gICAgdGhpcy5lbHMubG9ja0ExVGFnLnRleHRDb250ZW50ID0gYTFMb2NrZWQgPyAnKExvY2tlZCknIDogJyc7XG5cbiAgICB0aGlzLmVscy5zbGlkZXJSLmRpc2FibGVkID0gckxvY2tlZDtcbiAgICB0aGlzLmVscy5yRGVjLmRpc2FibGVkID0gckxvY2tlZDtcbiAgICB0aGlzLmVscy5ySW5jLmRpc2FibGVkID0gckxvY2tlZDtcbiAgICB0aGlzLmVscy5sb2NrUlRhZy50ZXh0Q29udGVudCA9IHJMb2NrZWQgPyAnKExvY2tlZCknIDogJyc7XG4gIH1cblxuICBwdWJsaWMgdW5sb2NrQWxsU2xpZGVycygpOiB2b2lkIHtcbiAgICB0aGlzLmVscy5zbGlkZXJBMS5kaXNhYmxlZCA9IGZhbHNlO1xuICAgIHRoaXMuZWxzLmExRGVjLmRpc2FibGVkID0gZmFsc2U7XG4gICAgdGhpcy5lbHMuYTFJbmMuZGlzYWJsZWQgPSBmYWxzZTtcbiAgICB0aGlzLmVscy5sb2NrQTFUYWcudGV4dENvbnRlbnQgPSAnJztcblxuICAgIHRoaXMuZWxzLnNsaWRlclIuZGlzYWJsZWQgPSBmYWxzZTtcbiAgICB0aGlzLmVscy5yRGVjLmRpc2FibGVkID0gZmFsc2U7XG4gICAgdGhpcy5lbHMuckluYy5kaXNhYmxlZCA9IGZhbHNlO1xuICAgIHRoaXMuZWxzLmxvY2tSVGFnLnRleHRDb250ZW50ID0gJyc7XG4gIH1cblxuICBwdWJsaWMgc3luY0h1ZChzY29yZTogbnVtYmVyLCBzdHJlYWs6IG51bWJlciwgbGl2ZXM6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuZWxzLmh1ZFNjb3JlLnRleHRDb250ZW50ID0gU3RyaW5nKHNjb3JlKTtcbiAgICBjb25zdCBtdWx0ID0gTWF0aC5taW4oNSwgMSArIE1hdGguZmxvb3Ioc3RyZWFrIC8gMikpO1xuICAgIHRoaXMuZWxzLmh1ZFN0cmVhay50ZXh0Q29udGVudCA9IHN0cmVhayA+IDAgPyBgXHUwMEQ3JHttdWx0fSAoJHtzdHJlYWt9KWAgOiAnXHUwMEQ3MSc7XG5cbiAgICBjb25zdCBnZW1zID0gdGhpcy5lbHMuaHVkTGl2ZXMucXVlcnlTZWxlY3RvckFsbCgnLmxpZmUtZ2VtJyk7XG4gICAgZ2Vtcy5mb3JFYWNoKChnZW0sIGkpID0+IHtcbiAgICAgIGdlbS5jbGFzc0xpc3QudG9nZ2xlKCdsb3N0JywgaSA+PSBsaXZlcyk7XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgc3luY1BhcmFtcyhcbiAgICBhMTogbnVtYmVyLFxuICAgIHI6IG51bWJlcixcbiAgICBuOiBudW1iZXIsXG4gICAgcGFydGlhbFN1bTogbnVtYmVyLFxuICAgIG1vZGU6IEdhbWVNb2RlLFxuICAgIGluZGV4QmFzZTogMCB8IDEgPSAxLFxuICApOiB2b2lkIHtcbiAgICB0aGlzLmVscy5zbGlkZXJBMS52YWx1ZSA9IGExLnRvRml4ZWQoMik7XG4gICAgdGhpcy5lbHMuc2xpZGVyUi52YWx1ZSA9IHIudG9GaXhlZCgyKTtcbiAgICB0aGlzLmVscy5zbGlkZXJOLnZhbHVlID0gU3RyaW5nKG4pO1xuXG4gICAgdGhpcy5lbHMudmFsQTEudGV4dENvbnRlbnQgPSBmb3JtYXRWYWx1ZVdpdGhGcmFjdGlvbihhMSk7XG4gICAgdGhpcy5lbHMudmFsUi50ZXh0Q29udGVudCA9IGZvcm1hdFZhbHVlV2l0aEZyYWN0aW9uKHIpO1xuICAgIHRoaXMuZWxzLnZhbE4udGV4dENvbnRlbnQgPSBTdHJpbmcobik7XG5cbiAgICBjb25zdCBzdGF0dXMgPSBjbGFzc2lmeVNlcmllcyhhMSwgcik7XG4gICAgY29uc3QgbGltaXQgPSBjb21wdXRlTGltaXQoYTEsIHIpO1xuXG4gICAgdGhpcy5lbHMudmFsUi5jbGFzc0xpc3QudG9nZ2xlKCdkYW5nZXInLCBNYXRoLmFicyhyKSA+PSAxIC0gMWUtNik7XG5cbiAgICAvLyBTaWdtYSBub3RhdGlvbiBkaXNwbGF5XG4gICAgdGhpcy5lbHMuc2lnbWFVcHBlci50ZXh0Q29udGVudCA9IG1vZGUgPT09ICdzYW5kYm94JyA/IFN0cmluZyhuKSA6ICdcdTIyMUUnO1xuICAgIHRoaXMuZWxzLnNpZ21hTG93ZXIudGV4dENvbnRlbnQgPSBpbmRleEJhc2UgPT09IDAgPyAnaz0wJyA6ICduPTEnO1xuICAgIGNvbnN0IHJTdHIgPSByIDwgMCA/IGBcdTIyMTIke01hdGguYWJzKHIpLnRvRml4ZWQoMil9YCA6IHIudG9GaXhlZCgyKTtcbiAgICBjb25zdCBleHBTdHIgPSBpbmRleEJhc2UgPT09IDAgPyAnXHUxRDRGJyA6ICdcdTIwN0ZcdTIwN0JcdTAwQjknO1xuICAgIHRoaXMuZWxzLnNpZ21hVGVybS50ZXh0Q29udGVudCA9IGAke2ExLnRvRml4ZWQoMil9IFx1MDBCNyAoJHtyU3RyfSkke2V4cFN0cn1gO1xuXG4gICAgLy8gQ29udmVyZ2VuY2UgYmFkZ2VcbiAgICB0aGlzLmVscy5jb252ZXJnZW5jZUJhZGdlLmNsYXNzTGlzdC50b2dnbGUoJ2RhbmdlcicsIHN0YXR1cyAhPT0gJ2NvbnZlcmdlcycpO1xuICAgIGlmIChzdGF0dXMgPT09ICdkaXZlcmdlcycpIHtcbiAgICAgIHRoaXMuZWxzLmNvbnZlcmdlbmNlQmFkZ2UudGV4dENvbnRlbnQgPSAnRElWRVJHRVMnO1xuICAgIH0gZWxzZSBpZiAoc3RhdHVzID09PSAnb3ZlcmZsb3cnKSB7XG4gICAgICB0aGlzLmVscy5jb252ZXJnZW5jZUJhZGdlLnRleHRDb250ZW50ID0gJ09WRVJGTE9XJztcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5lbHMuY29udmVyZ2VuY2VCYWRnZS50ZXh0Q29udGVudCA9ICdDT05WRVJHRVMnO1xuICAgIH1cblxuICAgIC8vIFBhcnRpYWwgJiBMaW1pdCByZWFkb3V0c1xuICAgIHRoaXMuZWxzLnBhcnRpYWxTdW1MYmwudGV4dENvbnRlbnQgPSBgUGFydGlhbCBTdW0gUyR7dGhpcy50b1N1YnNjcmlwdChuKX1gO1xuICAgIHRoaXMuZWxzLnBhcnRpYWxTdW1WYWwudGV4dENvbnRlbnQgPVxuICAgICAgTWF0aC5hYnMocGFydGlhbFN1bSkgPiA5OTkgPyAnXHUyMjFFJyA6IHBhcnRpYWxTdW0udG9GaXhlZCg0KTtcbiAgICB0aGlzLmVscy5wYXJ0aWFsU3VtVmFsLmNsYXNzTmFtZSA9IGByZWFkb3V0LXZhbHVlICR7c3RhdHVzICE9PSAnY29udmVyZ2VzJyA/ICdjcmltc29uJyA6ICcnfWA7XG5cbiAgICBpZiAobGltaXQgPT09IG51bGwpIHtcbiAgICAgIHRoaXMuZWxzLmxpbWl0U3VtVmFsLnRleHRDb250ZW50ID0gJ1x1MjIxRSAoRGl2ZXJnZXMpJztcbiAgICAgIHRoaXMuZWxzLmxpbWl0U3VtVmFsLmNsYXNzTmFtZSA9ICdyZWFkb3V0LXZhbHVlIGNyaW1zb24nO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmVscy5saW1pdFN1bVZhbC50ZXh0Q29udGVudCA9IGxpbWl0LnRvRml4ZWQoNCk7XG4gICAgICB0aGlzLmVscy5saW1pdFN1bVZhbC5jbGFzc05hbWUgPSBgcmVhZG91dC12YWx1ZSAke3N0YXR1cyA9PT0gJ292ZXJmbG93JyA/ICdjcmltc29uJyA6ICdnb2xkJ31gO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzaG93QmFubmVyKG1lc3NhZ2U6IHN0cmluZywgdG9uZTogJ25ldXRyYWwnIHwgJ3N1Y2Nlc3MnIHwgJ2RhbmdlcicgPSAnbmV1dHJhbCcsIGR1cmF0aW9uTXMgPSAyODAwKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmVscy5mZWVkYmFja0Jhbm5lcjtcbiAgICBlbC50ZXh0Q29udGVudCA9IG1lc3NhZ2U7XG4gICAgZWwuY2xhc3NMaXN0LnJlbW92ZSgnc3VjY2VzcycsICdkYW5nZXInLCAndmlzaWJsZScpO1xuICAgIGlmICh0b25lID09PSAnc3VjY2VzcycpIGVsLmNsYXNzTGlzdC5hZGQoJ3N1Y2Nlc3MnKTtcbiAgICBpZiAodG9uZSA9PT0gJ2RhbmdlcicpIGVsLmNsYXNzTGlzdC5hZGQoJ2RhbmdlcicpO1xuICAgIHZvaWQgZWwub2Zmc2V0V2lkdGg7XG4gICAgZWwuY2xhc3NMaXN0LmFkZCgndmlzaWJsZScpO1xuXG4gICAgaWYgKHRoaXMuYmFubmVyVGltZXIgIT09IG51bGwpIHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5iYW5uZXJUaW1lcik7XG4gICAgfVxuICAgIHRoaXMuYmFubmVyVGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBlbC5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgICB0aGlzLmJhbm5lclRpbWVyID0gbnVsbDtcbiAgICB9LCBkdXJhdGlvbk1zKTtcbiAgfVxuXG4gIHB1YmxpYyBzeW5jR2FtZU92ZXIoc2NvcmU6IG51bWJlciwgYmVzdFN0cmVhazogbnVtYmVyLCBoaWdoU2NvcmU6IG51bWJlciwgcmVhc29uOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLmVscy5nb1Njb3JlLnRleHRDb250ZW50ID0gU3RyaW5nKHNjb3JlKTtcbiAgICB0aGlzLmVscy5nb1N0cmVhay50ZXh0Q29udGVudCA9IFN0cmluZyhiZXN0U3RyZWFrKTtcbiAgICB0aGlzLmVscy5nb0hpZ2gudGV4dENvbnRlbnQgPSBTdHJpbmcoaGlnaFNjb3JlKTtcbiAgICB0aGlzLmVscy5nYW1lb3ZlclJlYXNvbi50ZXh0Q29udGVudCA9IHJlYXNvbjtcbiAgfVxuXG4gIHByaXZhdGUgdG9TdWJzY3JpcHQobnVtOiBudW1iZXIpOiBzdHJpbmcge1xuICAgIGNvbnN0IHN1YnMgPSAnXHUyMDgwXHUyMDgxXHUyMDgyXHUyMDgzXHUyMDg0XHUyMDg1XHUyMDg2XHUyMDg3XHUyMDg4XHUyMDg5JztcbiAgICByZXR1cm4gU3RyaW5nKG51bSlcbiAgICAgIC5zcGxpdCgnJylcbiAgICAgIC5tYXAoKGNoKSA9PiBzdWJzW051bWJlcihjaCldID8/IGNoKVxuICAgICAgLmpvaW4oJycpO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgbG9hZFN0YXRlLCByZWdpc3RlckF1dG9TYXZlLCBzYXZlU3RhdGUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7IFN0dWRpb0F1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBDSEFMTEVOR0VTLCBnZXRDaGFsbGVuZ2UgfSBmcm9tICcuL2NoYWxsZW5nZXMnO1xuaW1wb3J0IHsgY2xhc3NpZnlTZXJpZXMsIGNvbXB1dGVMaW1pdCwgY29tcHV0ZVRlcm1zLCBKRVdFTF9QQUxFVFRFIH0gZnJvbSAnLi9tYXRoJztcbmltcG9ydCB7IFN0dWRpb1JlbmRlcmVyIH0gZnJvbSAnLi9yZW5kZXJlcic7XG5pbXBvcnQge1xuICBDaGFsbGVuZ2UsXG4gIEV4cGxvc2lvblNoYXJkLFxuICBHYW1lTW9kZSxcbiAgU2F2ZURhdGEsXG4gIFNjcmVlblN0YXRlLFxuICBTcGFya1BhcnRpY2xlLFxuICBWaXN1YWxTdHlsZSxcbn0gZnJvbSAnLi90eXBlcyc7XG5pbXBvcnQgeyBTdHVkaW9VSSB9IGZyb20gJy4vdWknO1xuXG5jb25zdCBERUZBVUxUX1NBVkU6IFNhdmVEYXRhID0ge1xuICBoaWdoU2NvcmU6IDAsXG4gIGJlc3RTdHJlYWs6IDAsXG4gIGNoYWxsZW5nZXNDbGVhcmVkOiAwLFxufTtcblxuY29uc3QgTUFYX0xJVkVTID0gMztcblxuY2xhc3MgSW5maW5pdGVNb3NhaWNMYWIge1xuICBwcml2YXRlIHJlbmRlcmVyOiBTdHVkaW9SZW5kZXJlcjtcbiAgcHJpdmF0ZSB1aTogU3R1ZGlvVUk7XG4gIHByaXZhdGUgYXVkaW86IFN0dWRpb0F1ZGlvO1xuXG4gIHByaXZhdGUgc2NyZWVuOiBTY3JlZW5TdGF0ZSA9ICd0aXRsZSc7XG4gIHByaXZhdGUgbW9kZTogR2FtZU1vZGUgPSAnY2hhbGxlbmdlJztcbiAgcHJpdmF0ZSB2aXN1YWxTdHlsZTogVmlzdWFsU3R5bGUgPSAnc3F1YXJlcyc7XG5cbiAgcHJpdmF0ZSBhMSA9IDAuNTtcbiAgcHJpdmF0ZSByID0gMC41O1xuICBwcml2YXRlIG4gPSAxMjtcblxuICBwcml2YXRlIHNjb3JlID0gMDtcbiAgcHJpdmF0ZSBoaWdoU2NvcmUgPSAwO1xuICBwcml2YXRlIHN0cmVhayA9IDA7XG4gIHByaXZhdGUgYmVzdFN0cmVhayA9IDA7XG4gIHByaXZhdGUgbGl2ZXMgPSBNQVhfTElWRVM7XG4gIHByaXZhdGUgY2hhbGxlbmdlSW5kZXggPSAwO1xuICBwcml2YXRlIGN1cnJlbnRDaGFsbGVuZ2U6IENoYWxsZW5nZSA9IGdldENoYWxsZW5nZSgwKTtcblxuICBwcml2YXRlIHRpbWUgPSAwO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIGxhc3RSYWZUaW1lID0gMDtcblxuICAvLyBBbmltYXRpb24gc3RhdGVcbiAgcHJpdmF0ZSB2aXNpYmxlVGVybXMgPSAxMjtcbiAgcHJpdmF0ZSBhbmltYXRpbmdUZXJtcyA9IGZhbHNlO1xuICBwcml2YXRlIHZlcmlmeWluZ0NoYWxsZW5nZSA9IGZhbHNlO1xuICBwcml2YXRlIGxhc3RDaGltZWRUZXJtID0gMDtcbiAgcHJpdmF0ZSBzYW5kYm94QXV0b1BsYXkgPSBmYWxzZTtcblxuICAvLyBKdWljZSAmIGZlZWRiYWNrIHN0YXRlXG4gIHByaXZhdGUgZXhwbG9kZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBleHBsb2RlRmxhc2ggPSAwO1xuICBwcml2YXRlIGNvbnZlcmdlR2xvdyA9IDA7XG4gIHByaXZhdGUgc2hha2VJbnRlbnNpdHkgPSAwO1xuICBwcml2YXRlIG5leHRDaGFsbGVuZ2VUaW1lciA9IDA7XG4gIHByaXZhdGUgaG92ZXJlZEluZGV4OiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzaGFyZHM6IEV4cGxvc2lvblNoYXJkW10gPSBbXTtcbiAgcHJpdmF0ZSBzcGFya3M6IFNwYXJrUGFydGljbGVbXSA9IFtdO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIGNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdHVkaW8tY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gICAgdGhpcy5yZW5kZXJlciA9IG5ldyBTdHVkaW9SZW5kZXJlcihjYW52YXMpO1xuICAgIHRoaXMuYXVkaW8gPSBuZXcgU3R1ZGlvQXVkaW8oKTtcblxuICAgIHRoaXMudWkgPSBuZXcgU3R1ZGlvVUkoe1xuICAgICAgb25TdGFydENoYWxsZW5nZTogKCkgPT4gdGhpcy5zdGFydENoYWxsZW5nZVJ1bigpLFxuICAgICAgb25TdGFydFNhbmRib3g6ICgpID0+IHRoaXMuc3RhcnRTYW5kYm94KCksXG4gICAgICBvblN3aXRjaE1vZGU6IChtKSA9PiB0aGlzLnN3aXRjaE1vZGUobSksXG4gICAgICBvblRvZ2dsZU11dGU6ICgpID0+IHtcbiAgICAgICAgY29uc3QgbXV0ZWQgPSB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgICAgdGhpcy51aS5zeW5jTXV0ZShtdXRlZCk7XG4gICAgICB9LFxuICAgICAgb25DaGFuZ2VBMTogKHZhbCkgPT4gdGhpcy5oYW5kbGVQYXJhbUNoYW5nZSh2YWwsIHRoaXMuciwgdGhpcy5uKSxcbiAgICAgIG9uQ2hhbmdlUjogKHZhbCkgPT4gdGhpcy5oYW5kbGVQYXJhbUNoYW5nZSh0aGlzLmExLCB2YWwsIHRoaXMubiksXG4gICAgICBvbkNoYW5nZU46ICh2YWwpID0+IHRoaXMuaGFuZGxlUGFyYW1DaGFuZ2UodGhpcy5hMSwgdGhpcy5yLCB2YWwpLFxuICAgICAgb25DaGFuZ2VTdHlsZTogKHN0eWxlKSA9PiB7XG4gICAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2sodHJ1ZSk7XG4gICAgICAgIHRoaXMudmlzdWFsU3R5bGUgPSBzdHlsZTtcbiAgICAgICAgdGhpcy51aS5zeW5jU3R5bGUoc3R5bGUpO1xuICAgICAgfSxcbiAgICAgIG9uUHJpbWFyeUFjdGlvbjogKCkgPT4gdGhpcy5oYW5kbGVQcmltYXJ5QWN0aW9uKCksXG4gICAgICBvblNlY29uZGFyeUFjdGlvbjogKCkgPT4gdGhpcy5oYW5kbGVTZWNvbmRhcnlBY3Rpb24oKSxcbiAgICAgIG9uU2VsZWN0UHJlc2V0OiAocHJlc2V0KSA9PiB0aGlzLmFwcGx5U2FuZGJveFByZXNldChwcmVzZXQpLFxuICAgIH0pO1xuXG4gICAgdGhpcy5iaW5kSW5wdXRFdmVudHMoY2FudmFzKTtcbiAgICB0aGlzLnJlZ2lzdGVyV2luZG93SGFuZGxlKCk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgaW5pdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnJlbmRlcmVyLnJlc2l6ZSgpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCAoKSA9PiB0aGlzLnJlbmRlcmVyLnJlc2l6ZSgpKTtcblxuICAgIC8vIFdhaXQgZm9yIE9GTCBzdHVkaW8gZm9udHMgaWYgYXZhaWxhYmxlXG4gICAgaWYgKGRvY3VtZW50LmZvbnRzPy5yZWFkeSkge1xuICAgICAgYXdhaXQgUHJvbWlzZS5yYWNlKFtcbiAgICAgICAgZG9jdW1lbnQuZm9udHMucmVhZHksXG4gICAgICAgIG5ldyBQcm9taXNlKChyZXNvbHZlKSA9PiBzZXRUaW1lb3V0KHJlc29sdmUsIDYwMCkpLFxuICAgICAgXSk7XG4gICAgfVxuXG4gICAgLy8gSHlkcmF0ZSBsaWZldGltZSByZWNvcmRzIHNhZmVseVxuICAgIGNvbnN0IHNhdmVkID0gYXdhaXQgbG9hZFN0YXRlPFNhdmVEYXRhPignbW9zYWljX3JlY29yZHMnLCBERUZBVUxUX1NBVkUpO1xuICAgIHRoaXMuaGlnaFNjb3JlID0gTnVtYmVyLmlzRmluaXRlKHNhdmVkLmhpZ2hTY29yZSkgPyBzYXZlZC5oaWdoU2NvcmUgOiAwO1xuICAgIHRoaXMuYmVzdFN0cmVhayA9IE51bWJlci5pc0Zpbml0ZShzYXZlZC5iZXN0U3RyZWFrKSA/IHNhdmVkLmJlc3RTdHJlYWsgOiAwO1xuXG4gICAgcmVnaXN0ZXJBdXRvU2F2ZSgoKSA9PiAoe1xuICAgICAgbW9zYWljX3JlY29yZHM6IHtcbiAgICAgICAgaGlnaFNjb3JlOiB0aGlzLmhpZ2hTY29yZSxcbiAgICAgICAgYmVzdFN0cmVhazogdGhpcy5iZXN0U3RyZWFrLFxuICAgICAgICBjaGFsbGVuZ2VzQ2xlYXJlZDogdGhpcy5jaGFsbGVuZ2VJbmRleCxcbiAgICAgIH0sXG4gICAgfSkpO1xuXG4gICAgdm9pZCB0aGlzLmF1ZGlvLnByZWxvYWQoKTtcbiAgICB0aGlzLnVpLnN5bmNNdXRlKHRoaXMuYXVkaW8uaXNNdXRlZCgpKTtcblxuICAgIC8vIExpdmUgYW5pbWF0ZWQgdGl0bGUgYmFja2Ryb3Agc2hvd2Nhc2VcbiAgICB0aGlzLmExID0gMC41O1xuICAgIHRoaXMuciA9IDAuNTtcbiAgICB0aGlzLm4gPSAxMjtcbiAgICB0aGlzLnZpc2libGVUZXJtcyA9IDA7XG4gICAgdGhpcy5hbmltYXRpbmdUZXJtcyA9IHRydWU7XG4gICAgdGhpcy5zeW5jQWxsVUkoKTtcblxuICAgIHRoaXMubGFzdFJhZlRpbWUgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKG5vdykgPT4gdGhpcy5sb29wKG5vdykpO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kSW5wdXRFdmVudHMoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IHVubG9ja09uY2UgPSAoKSA9PiB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdW5sb2NrT25jZSwgeyBwYXNzaXZlOiB0cnVlIH0pO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdW5sb2NrT25jZSwgeyBwYXNzaXZlOiB0cnVlIH0pO1xuXG4gICAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHtcbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMuZXhwbG9kZWQpIHtcbiAgICAgICAgdGhpcy5ob3ZlcmVkSW5kZXggPSBudWxsO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB0aGlzLmhvdmVyZWRJbmRleCA9IHRoaXMucmVuZGVyZXIuaGl0VGVzdFRpbGUoZS5jbGllbnRYLCBlLmNsaWVudFksIHRoaXMudmlzdWFsU3R5bGUpO1xuICAgIH0pO1xuXG4gICAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJsZWF2ZScsICgpID0+IHtcbiAgICAgIHRoaXMuaG92ZXJlZEluZGV4ID0gbnVsbDtcbiAgICB9KTtcblxuICAgIGNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLmV4cGxvZGVkKSByZXR1cm47XG4gICAgICBjb25zdCBoaXQgPSB0aGlzLnJlbmRlcmVyLmhpdFRlc3RUaWxlKGUuY2xpZW50WCwgZS5jbGllbnRZLCB0aGlzLnZpc3VhbFN0eWxlKTtcbiAgICAgIHRoaXMuaG92ZXJlZEluZGV4ID0gaGl0O1xuICAgICAgaWYgKGhpdCAhPT0gbnVsbCkge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlUaWxlQ2hpbWUoaGl0LCB0aGlzLnIgPCAwICYmIGhpdCAlIDIgPT09IDApO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKGUua2V5ID09PSAnbScgfHwgZS5rZXkgPT09ICdNJykge1xuICAgICAgICBjb25zdCBtdXRlZCA9IHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgICB0aGlzLnVpLnN5bmNNdXRlKG11dGVkKTtcbiAgICAgIH0gZWxzZSBpZiAoKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpICYmIHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgICAgY29uc3QgdGFnID0gKGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50IHwgbnVsbCk/LnRhZ05hbWU7XG4gICAgICAgIGlmICh0YWcgIT09ICdCVVRUT04nICYmIHRhZyAhPT0gJ0lOUFVUJykge1xuICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICB0aGlzLmhhbmRsZVByaW1hcnlBY3Rpb24oKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHN0YXJ0Q2hhbGxlbmdlUnVuKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlDbGljayh0cnVlKTtcblxuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMubW9kZSA9ICdjaGFsbGVuZ2UnO1xuICAgIHRoaXMuc2NvcmUgPSAwO1xuICAgIHRoaXMuc3RyZWFrID0gMDtcbiAgICB0aGlzLmxpdmVzID0gTUFYX0xJVkVTO1xuICAgIHRoaXMuY2hhbGxlbmdlSW5kZXggPSAwO1xuICAgIHRoaXMuc2FuZGJveEF1dG9QbGF5ID0gZmFsc2U7XG4gICAgdGhpcy5sb2FkQ2hhbGxlbmdlKDApO1xuICAgIHRoaXMuc3luY0FsbFVJKCk7XG4gIH1cblxuICBwdWJsaWMgc3RhcnRTYW5kYm94KCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlDbGljayh0cnVlKTtcblxuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMubW9kZSA9ICdzYW5kYm94JztcbiAgICB0aGlzLmV4cGxvZGVkID0gZmFsc2U7XG4gICAgdGhpcy52ZXJpZnlpbmdDaGFsbGVuZ2UgPSBmYWxzZTtcbiAgICB0aGlzLm5leHRDaGFsbGVuZ2VUaW1lciA9IDA7XG4gICAgdGhpcy5zaGFyZHMgPSBbXTtcbiAgICB0aGlzLnNwYXJrcyA9IFtdO1xuICAgIHRoaXMuYTEgPSAwLjU7XG4gICAgdGhpcy5yID0gMC41O1xuICAgIHRoaXMubiA9IDEyO1xuICAgIHRoaXMudmlzaWJsZVRlcm1zID0gMDtcbiAgICB0aGlzLmFuaW1hdGluZ1Rlcm1zID0gdHJ1ZTtcbiAgICB0aGlzLmxhc3RDaGltZWRUZXJtID0gMDtcbiAgICB0aGlzLnNhbmRib3hBdXRvUGxheSA9IGZhbHNlO1xuICAgIHRoaXMudWkudW5sb2NrQWxsU2xpZGVycygpO1xuICAgIHRoaXMuc3luY0FsbFVJKCk7XG4gICAgdGhpcy51aS5zaG93QmFubmVyKCdTYW5kYm94IHJlYWR5IFx1MjAxNCBhZGp1c3QgYVx1MjA4MSwgciwgYW5kIE4gZnJlZWx5IHRvIGV4cGxvcmUgY29udmVyZ2VuY2UhJywgJ25ldXRyYWwnLCAyNDAwKTtcbiAgfVxuXG4gIHByaXZhdGUgc3dpdGNoTW9kZShuZXdNb2RlOiBHYW1lTW9kZSk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlDbGljayh0cnVlKTtcbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIGlmIChuZXdNb2RlID09PSAnY2hhbGxlbmdlJykgdGhpcy5zdGFydENoYWxsZW5nZVJ1bigpO1xuICAgICAgZWxzZSB0aGlzLnN0YXJ0U2FuZGJveCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAobmV3TW9kZSA9PT0gdGhpcy5tb2RlICYmIHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHJldHVybjtcbiAgICBpZiAobmV3TW9kZSA9PT0gJ2NoYWxsZW5nZScpIHtcbiAgICAgIHRoaXMuc3RhcnRDaGFsbGVuZ2VSdW4oKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zdGFydFNhbmRib3goKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGxvYWRDaGFsbGVuZ2UoaWR4OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmNoYWxsZW5nZUluZGV4ID0gaWR4O1xuICAgIHRoaXMuY3VycmVudENoYWxsZW5nZSA9IGdldENoYWxsZW5nZShpZHgpO1xuICAgIHRoaXMuYTEgPSB0aGlzLmN1cnJlbnRDaGFsbGVuZ2Uuc3RhcnRBMTtcbiAgICB0aGlzLnIgPSB0aGlzLmN1cnJlbnRDaGFsbGVuZ2Uuc3RhcnRSO1xuICAgIHRoaXMubiA9IDEyO1xuICAgIHRoaXMudmlzdWFsU3R5bGUgPSB0aGlzLmN1cnJlbnRDaGFsbGVuZ2UucHJlZmVycmVkU3R5bGUgPz8gJ3NxdWFyZXMnO1xuICAgIHRoaXMuZXhwbG9kZWQgPSBmYWxzZTtcbiAgICB0aGlzLnZlcmlmeWluZ0NoYWxsZW5nZSA9IGZhbHNlO1xuICAgIHRoaXMubmV4dENoYWxsZW5nZVRpbWVyID0gMDtcbiAgICB0aGlzLnZpc2libGVUZXJtcyA9IDQ7IC8vIHN1YnRsZSBwcmV2aWV3IG9mIGluaXRpYWwgc3RhdGVcbiAgICB0aGlzLmFuaW1hdGluZ1Rlcm1zID0gZmFsc2U7XG4gICAgdGhpcy5sYXN0Q2hpbWVkVGVybSA9IDA7XG4gICAgdGhpcy5zaGFyZHMgPSBbXTtcbiAgICB0aGlzLnVpLnN5bmNDaGFsbGVuZ2UodGhpcy5jdXJyZW50Q2hhbGxlbmdlLCBpZHgsIENIQUxMRU5HRVMubGVuZ3RoKTtcbiAgICB0aGlzLnVpLnN5bmNTdHlsZSh0aGlzLnZpc3VhbFN0eWxlKTtcbiAgICB0aGlzLnN5bmNBbGxVSSgpO1xuICB9XG5cbiAgcHVibGljIGhhbmRsZVBhcmFtQ2hhbmdlKGExOiBudW1iZXIsIHI6IG51bWJlciwgbjogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIGNvbnN0IGNsYW1wZWRBMSA9IE1hdGgubWF4KDAuMDUsIE1hdGgubWluKDEuMCwgTWF0aC5yb3VuZChhMSAqIDEwMCkgLyAxMDApKTtcbiAgICBjb25zdCBjbGFtcGVkUiA9IE1hdGgubWF4KC0wLjk1LCBNYXRoLm1pbigxLjI1LCBNYXRoLnJvdW5kKHIgKiAxMDApIC8gMTAwKSk7XG4gICAgY29uc3QgY2xhbXBlZE4gPSBNYXRoLm1heCgxLCBNYXRoLm1pbigyMCwgTWF0aC5yb3VuZChuKSkpO1xuXG4gICAgaWYgKGNsYW1wZWRBMSAhPT0gdGhpcy5hMSB8fCBjbGFtcGVkUiAhPT0gdGhpcy5yIHx8IGNsYW1wZWROICE9PSB0aGlzLm4pIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKGZhbHNlKTtcbiAgICB9XG5cbiAgICB0aGlzLmExID0gY2xhbXBlZEExO1xuICAgIHRoaXMuciA9IGNsYW1wZWRSO1xuICAgIHRoaXMubiA9IGNsYW1wZWROO1xuICAgIHRoaXMuZXhwbG9kZWQgPSBmYWxzZTtcbiAgICB0aGlzLnZlcmlmeWluZ0NoYWxsZW5nZSA9IGZhbHNlO1xuICAgIHRoaXMubmV4dENoYWxsZW5nZVRpbWVyID0gMDtcbiAgICB0aGlzLnNoYXJkcyA9IFtdO1xuXG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ3NhbmRib3gnKSB7XG4gICAgICB0aGlzLnZpc2libGVUZXJtcyA9IHRoaXMubjtcbiAgICAgIHRoaXMuYW5pbWF0aW5nVGVybXMgPSBmYWxzZTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gTGl2ZSBwcmV2aWV3IHVwIHRvIDUgdGVybXMgd2hpbGUgdHVuaW5nIGluIENoYWxsZW5nZSBNb2RlXG4gICAgICB0aGlzLnZpc2libGVUZXJtcyA9IDU7XG4gICAgICB0aGlzLmFuaW1hdGluZ1Rlcm1zID0gZmFsc2U7XG4gICAgfVxuXG4gICAgdGhpcy5zeW5jQWxsVUkoKTtcbiAgfVxuXG4gIHB1YmxpYyBoYW5kbGVQcmltYXJ5QWN0aW9uKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlDbGljayh0cnVlKTtcblxuICAgIGlmICh0aGlzLm1vZGUgPT09ICdjaGFsbGVuZ2UnKSB7XG4gICAgICBpZiAodGhpcy52ZXJpZnlpbmdDaGFsbGVuZ2UpIHJldHVybjtcbiAgICAgIGlmICh0aGlzLm5leHRDaGFsbGVuZ2VUaW1lciA+IDApIHtcbiAgICAgICAgdGhpcy5uZXh0Q2hhbGxlbmdlVGltZXIgPSAwO1xuICAgICAgICB0aGlzLmxvYWRDaGFsbGVuZ2UodGhpcy5jaGFsbGVuZ2VJbmRleCArIDEpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB0aGlzLmV4cGxvZGVkID0gZmFsc2U7XG4gICAgICB0aGlzLnNoYXJkcyA9IFtdO1xuICAgICAgdGhpcy52aXNpYmxlVGVybXMgPSAwO1xuICAgICAgdGhpcy5sYXN0Q2hpbWVkVGVybSA9IDA7XG4gICAgICB0aGlzLmFuaW1hdGluZ1Rlcm1zID0gdHJ1ZTtcbiAgICAgIHRoaXMudmVyaWZ5aW5nQ2hhbGxlbmdlID0gdHJ1ZTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gU2FuZGJveDogdG9nZ2xlIGFuaW1hdGVkIHN0ZXAtdGhyb3VnaCB0aWxpbmdcbiAgICAgIGlmICh0aGlzLmV4cGxvZGVkKSB7XG4gICAgICAgIHRoaXMuZXhwbG9kZWQgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5zaGFyZHMgPSBbXTtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnNhbmRib3hBdXRvUGxheSkge1xuICAgICAgICB0aGlzLnNhbmRib3hBdXRvUGxheSA9IGZhbHNlO1xuICAgICAgICB0aGlzLmFuaW1hdGluZ1Rlcm1zID0gZmFsc2U7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnZpc2libGVUZXJtcyA9IDA7XG4gICAgICAgIHRoaXMubGFzdENoaW1lZFRlcm0gPSAwO1xuICAgICAgICB0aGlzLnNhbmRib3hBdXRvUGxheSA9IHRydWU7XG4gICAgICAgIHRoaXMuYW5pbWF0aW5nVGVybXMgPSB0cnVlO1xuICAgICAgfVxuICAgICAgdGhpcy51aS5zeW5jTW9kZSh0aGlzLm1vZGUsIHRoaXMuc2FuZGJveEF1dG9QbGF5KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZVNlY29uZGFyeUFjdGlvbigpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soZmFsc2UpO1xuICAgIGlmICh0aGlzLm1vZGUgPT09ICdjaGFsbGVuZ2UnKSB7XG4gICAgICB0aGlzLmxvYWRDaGFsbGVuZ2UodGhpcy5jaGFsbGVuZ2VJbmRleCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc2FuZGJveEF1dG9QbGF5ID0gZmFsc2U7XG4gICAgICB0aGlzLmV4cGxvZGVkID0gZmFsc2U7XG4gICAgICB0aGlzLnNoYXJkcyA9IFtdO1xuICAgICAgdGhpcy5hMSA9IDAuNTtcbiAgICAgIHRoaXMuciA9IDAuNTtcbiAgICAgIHRoaXMubiA9IDEyO1xuICAgICAgdGhpcy52aXNpYmxlVGVybXMgPSAxMjtcbiAgICAgIHRoaXMuYW5pbWF0aW5nVGVybXMgPSBmYWxzZTtcbiAgICAgIHRoaXMuc3luY0FsbFVJKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBhcHBseVNhbmRib3hQcmVzZXQocHJlc2V0OiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgdGhpcy5hdWRpby5wbGF5Q2xpY2sodHJ1ZSk7XG4gICAgdGhpcy5leHBsb2RlZCA9IGZhbHNlO1xuICAgIHRoaXMuc2hhcmRzID0gW107XG4gICAgdGhpcy5zYW5kYm94QXV0b1BsYXkgPSB0cnVlO1xuICAgIHRoaXMuYW5pbWF0aW5nVGVybXMgPSB0cnVlO1xuICAgIHRoaXMudmlzaWJsZVRlcm1zID0gMDtcbiAgICB0aGlzLmxhc3RDaGltZWRUZXJtID0gMDtcblxuICAgIHN3aXRjaCAocHJlc2V0KSB7XG4gICAgICBjYXNlICdoYWx2aW5nJzpcbiAgICAgICAgdGhpcy5hMSA9IDAuNTtcbiAgICAgICAgdGhpcy5yID0gMC41O1xuICAgICAgICB0aGlzLm4gPSAxMjtcbiAgICAgICAgdGhpcy52aXN1YWxTdHlsZSA9ICdzcXVhcmVzJztcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICd0aGlyZHMnOlxuICAgICAgICB0aGlzLmExID0gMC42O1xuICAgICAgICB0aGlzLnIgPSAwLjI7XG4gICAgICAgIHRoaXMubiA9IDEwO1xuICAgICAgICB0aGlzLnZpc3VhbFN0eWxlID0gJ3NxdWFyZXMnO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2FsdGVybmF0aW5nJzpcbiAgICAgICAgdGhpcy5hMSA9IDAuNzU7XG4gICAgICAgIHRoaXMuciA9IC0wLjU7XG4gICAgICAgIHRoaXMubiA9IDEyO1xuICAgICAgICB0aGlzLnZpc3VhbFN0eWxlID0gJ3NxdWFyZXMnO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2RpdmVyZ2UnOlxuICAgICAgICB0aGlzLmExID0gMC4zNTtcbiAgICAgICAgdGhpcy5yID0gMS4xO1xuICAgICAgICB0aGlzLm4gPSAxMDtcbiAgICAgICAgYnJlYWs7XG4gICAgfVxuICAgIHRoaXMudWkuc3luY1N0eWxlKHRoaXMudmlzdWFsU3R5bGUpO1xuICAgIHRoaXMuc3luY0FsbFVJKCk7XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJHcmlkRXhwbG9zaW9uKHJlYXNvbjogc3RyaW5nLCBwZW5hbGl6ZUNoYWxsZW5nZTogYm9vbGVhbik6IHZvaWQge1xuICAgIGlmICh0aGlzLmV4cGxvZGVkKSByZXR1cm47XG4gICAgdGhpcy5leHBsb2RlZCA9IHRydWU7XG4gICAgdGhpcy5hbmltYXRpbmdUZXJtcyA9IGZhbHNlO1xuICAgIHRoaXMudmVyaWZ5aW5nQ2hhbGxlbmdlID0gZmFsc2U7XG4gICAgdGhpcy5zYW5kYm94QXV0b1BsYXkgPSBmYWxzZTtcbiAgICB0aGlzLmV4cGxvZGVGbGFzaCA9IDEuMDtcbiAgICB0aGlzLnNoYWtlSW50ZW5zaXR5ID0gMTQ7XG4gICAgdGhpcy5hdWRpby5wbGF5RXhwbG9zaW9uKCk7XG5cbiAgICBpZiAobmF2aWdhdG9yLnZpYnJhdGUpIHtcbiAgICAgIG5hdmlnYXRvci52aWJyYXRlKFsyNSwgMzUsIDQ1XSk7XG4gICAgfVxuXG4gICAgLy8gU3Bhd24gNTIgY2hhb3RpYyBtb3NhaWMgc2hhcmRzIGJ1cnN0aW5nIG91dHdhcmQgZnJvbSB0aGUgMXgxIGZyYW1lXG4gICAgY29uc3QgbGF5b3V0ID0gdGhpcy5yZW5kZXJlci5nZXRGcmFtZUxheW91dCgpO1xuICAgIGNvbnN0IGN4ID0gbGF5b3V0LnggKyBsYXlvdXQuc2l6ZSAqIDAuNTtcbiAgICBjb25zdCBjeSA9IGxheW91dC55ICsgbGF5b3V0LnNpemUgKiAwLjU7XG4gICAgdGhpcy5zaGFyZHMgPSBbXTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDUyOyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZ2xlID0gKE1hdGguUEkgKiAyICogaSkgLyA1MiArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuNDtcbiAgICAgIGNvbnN0IHNwZWVkID0gMTMwICsgTWF0aC5yYW5kb20oKSAqIDM0MDtcbiAgICAgIGNvbnN0IHBhbCA9IEpFV0VMX1BBTEVUVEVbaSAlIEpFV0VMX1BBTEVUVEUubGVuZ3RoXTtcbiAgICAgIHRoaXMuc2hhcmRzLnB1c2goe1xuICAgICAgICB4OiBjeCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIGxheW91dC5zaXplICogMC43NSxcbiAgICAgICAgeTogY3kgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiBsYXlvdXQuc2l6ZSAqIDAuNzUsXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmdsZSkgKiBzcGVlZCxcbiAgICAgICAgdnk6IE1hdGguc2luKGFuZ2xlKSAqIHNwZWVkIC0gNDAsXG4gICAgICAgIHNpemU6IDggKyBNYXRoLnJhbmRvbSgpICogMTgsXG4gICAgICAgIGFuZ2xlOiBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDIsXG4gICAgICAgIHZBbmdsZTogKE1hdGgucmFuZG9tKCkgLSAwLjUpICogOSxcbiAgICAgICAgc2lkZXM6IGkgJSAzID09PSAwID8gNCA6IGkgJSAzID09PSAxID8gMyA6IDYsXG4gICAgICAgIGNvbG9yOiBpICUgNCA9PT0gMCA/ICcjZmY1YjczJyA6IHBhbC5maWxsLFxuICAgICAgICBhbHBoYTogMSxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMS4zICsgTWF0aC5yYW5kb20oKSAqIDAuOSxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIGlmIChwZW5hbGl6ZUNoYWxsZW5nZSAmJiB0aGlzLm1vZGUgPT09ICdjaGFsbGVuZ2UnKSB7XG4gICAgICB0aGlzLnN0cmVhayA9IDA7XG4gICAgICB0aGlzLmxpdmVzID0gTWF0aC5tYXgoMCwgdGhpcy5saXZlcyAtIDEpO1xuICAgICAgdGhpcy51aS5zeW5jSHVkKHRoaXMuc2NvcmUsIHRoaXMuc3RyZWFrLCB0aGlzLmxpdmVzKTtcbiAgICAgIHRoaXMudWkuc2hvd0Jhbm5lcihyZWFzb24sICdkYW5nZXInLCAzNDAwKTtcblxuICAgICAgaWYgKHRoaXMubGl2ZXMgPD0gMCkge1xuICAgICAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgICAgIHRoaXMuaGlnaFNjb3JlID0gTWF0aC5tYXgodGhpcy5oaWdoU2NvcmUsIHRoaXMuc2NvcmUpO1xuICAgICAgICB0aGlzLnBlcnNpc3RSZWNvcmRzKCk7XG4gICAgICAgIHRoaXMudWkuc3luY0dhbWVPdmVyKHRoaXMuc2NvcmUsIHRoaXMuYmVzdFN0cmVhaywgdGhpcy5oaWdoU2NvcmUsIHJlYXNvbik7XG4gICAgICAgIHRoaXMudWkuc3luY1NjcmVlbignZ2FtZW92ZXInKTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy51aS5zaG93QmFubmVyKHJlYXNvbiwgJ2RhbmdlcicsIDMyMDApO1xuICAgICAgdGhpcy51aS5zeW5jTW9kZSh0aGlzLm1vZGUsIGZhbHNlKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGV2YWx1YXRlQ2hhbGxlbmdlQ29tcGxldGlvbigpOiB2b2lkIHtcbiAgICB0aGlzLnZlcmlmeWluZ0NoYWxsZW5nZSA9IGZhbHNlO1xuICAgIGNvbnN0IHN0YXR1cyA9IGNsYXNzaWZ5U2VyaWVzKHRoaXMuYTEsIHRoaXMucik7XG4gICAgY29uc3QgbGltaXQgPSBjb21wdXRlTGltaXQodGhpcy5hMSwgdGhpcy5yKTtcblxuICAgIGlmIChzdGF0dXMgPT09ICdkaXZlcmdlcycpIHtcbiAgICAgIHRoaXMudHJpZ2dlckdyaWRFeHBsb3Npb24oJ0RJVkVSR0VOVCEgfHJ8IFx1MjI2NSAxIFx1MjAxNCB0ZXJtcyBuZXZlciBzaHJpbmsgdG8gMC4gU3RyZWFrIHJlc2V0IScsIHRydWUpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoc3RhdHVzID09PSAnb3ZlcmZsb3cnIHx8IGxpbWl0ID09PSBudWxsKSB7XG4gICAgICB0aGlzLnRyaWdnZXJHcmlkRXhwbG9zaW9uKFxuICAgICAgICBgT1ZFUkZMT1chIFNcdTIyMUUgPSAke2xpbWl0Py50b0ZpeGVkKDIpID8/ICdcdTIyMUUnfSBleGNlZWRzIHRoZSAxXHUwMEQ3MSBmcmFtZS4gU3RyZWFrIHJlc2V0IWAsXG4gICAgICAgIHRydWUsXG4gICAgICApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IGRpZmYgPSBNYXRoLmFicyhsaW1pdCAtIHRoaXMuY3VycmVudENoYWxsZW5nZS50YXJnZXRMaW1pdCk7XG4gICAgaWYgKGRpZmYgPD0gdGhpcy5jdXJyZW50Q2hhbGxlbmdlLnRvbGVyYW5jZSkge1xuICAgICAgdGhpcy5zdHJlYWsgKz0gMTtcbiAgICAgIHRoaXMuYmVzdFN0cmVhayA9IE1hdGgubWF4KHRoaXMuYmVzdFN0cmVhaywgdGhpcy5zdHJlYWspO1xuICAgICAgY29uc3QgbXVsdCA9IE1hdGgubWluKDUsIDEgKyBNYXRoLmZsb29yKHRoaXMuc3RyZWFrIC8gMikpO1xuICAgICAgY29uc3QgaXNFeGFjdCA9IGRpZmYgPD0gMC4wMDI1O1xuICAgICAgY29uc3QgcHRzID0gKGlzRXhhY3QgPyAxNTAgOiAxMDApICogbXVsdDtcbiAgICAgIHRoaXMuc2NvcmUgKz0gcHRzO1xuICAgICAgdGhpcy5oaWdoU2NvcmUgPSBNYXRoLm1heCh0aGlzLmhpZ2hTY29yZSwgdGhpcy5zY29yZSk7XG4gICAgICB0aGlzLmNvbnZlcmdlR2xvdyA9IDEuMDtcblxuICAgICAgdGhpcy5hdWRpby5wbGF5Q29udmVyZ2VDaG9yZCgpO1xuICAgICAgaWYgKG5hdmlnYXRvci52aWJyYXRlKSBuYXZpZ2F0b3IudmlicmF0ZSgxNSk7XG4gICAgICB0aGlzLnNwYXduQ29udmVyZ2VuY2VTcGFya3MoKTtcbiAgICAgIHRoaXMucGVyc2lzdFJlY29yZHMoKTtcblxuICAgICAgdGhpcy51aS5zeW5jSHVkKHRoaXMuc2NvcmUsIHRoaXMuc3RyZWFrLCB0aGlzLmxpdmVzKTtcbiAgICAgIHRoaXMudWkuc2hvd0Jhbm5lcihcbiAgICAgICAgYCR7aXNFeGFjdCA/ICdFWEFDVCBDT05WRVJHRU5DRSEnIDogJ0NPTlZFUkdFRCEnfSBTXHUyMjFFID0gJHtsaW1pdC50b0ZpeGVkKDIpfSBcdTAwQjcgKyR7cHRzfSBwdHMgKFx1MDBENyR7bXVsdH0gc3RyZWFrKWAsXG4gICAgICAgICdzdWNjZXNzJyxcbiAgICAgICAgMjYwMCxcbiAgICAgICk7XG5cbiAgICAgIHRoaXMubmV4dENoYWxsZW5nZVRpbWVyID0gMS43NTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gQ29udmVyZ2VkIGluc2lkZSB0aGUgZnJhbWUsIGJ1dCBtaXNzZWQgdGhlIHRhcmdldCBsaW1pdCBsaW5lXG4gICAgICB0aGlzLnN0cmVhayA9IDA7XG4gICAgICB0aGlzLnVpLnN5bmNIdWQodGhpcy5zY29yZSwgdGhpcy5zdHJlYWssIHRoaXMubGl2ZXMpO1xuICAgICAgY29uc3QgZGlyID0gbGltaXQgPCB0aGlzLmN1cnJlbnRDaGFsbGVuZ2UudGFyZ2V0TGltaXQgPyAnc2hvcnQgb2YnIDogJ3Bhc3QnO1xuICAgICAgdGhpcy51aS5zaG93QmFubmVyKFxuICAgICAgICBgU2V0dGxlZCBhdCBTXHUyMjFFID0gJHtsaW1pdC50b0ZpeGVkKDIpfSBcdTIwMTQgJHtkaXJ9IHRhcmdldCAke3RoaXMuY3VycmVudENoYWxsZW5nZS50YXJnZXRMaW1pdC50b0ZpeGVkKDIpfS4gQWRqdXN0ICYgcmV0cnkhYCxcbiAgICAgICAgJ25ldXRyYWwnLFxuICAgICAgICAzMDAwLFxuICAgICAgKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNwYXduQ29udmVyZ2VuY2VTcGFya3MoKTogdm9pZCB7XG4gICAgY29uc3QgbGF5b3V0ID0gdGhpcy5yZW5kZXJlci5nZXRGcmFtZUxheW91dCgpO1xuICAgIGNvbnN0IGxpbWl0ID0gY29tcHV0ZUxpbWl0KHRoaXMuYTEsIHRoaXMucikgPz8gMTtcbiAgICBjb25zdCBseCA9XG4gICAgICB0aGlzLnZpc3VhbFN0eWxlID09PSAnc3F1YXJlcydcbiAgICAgICAgPyBsYXlvdXQueCArIE1hdGgubWluKDEsIGxpbWl0KSAqIGxheW91dC5zaXplXG4gICAgICAgIDogbGF5b3V0LnggKyBsYXlvdXQuc2l6ZSAqIDAuNTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM2OyBpKyspIHtcbiAgICAgIGNvbnN0IHN5ID1cbiAgICAgICAgdGhpcy52aXN1YWxTdHlsZSA9PT0gJ3NxdWFyZXMnXG4gICAgICAgICAgPyBsYXlvdXQueSArIE1hdGgucmFuZG9tKCkgKiBsYXlvdXQuc2l6ZVxuICAgICAgICAgIDogbGF5b3V0LnkgKyBsYXlvdXQuc2l6ZSAqIDAuNTtcbiAgICAgIGNvbnN0IGEgPSBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDI7XG4gICAgICBjb25zdCBzcCA9IDQwICsgTWF0aC5yYW5kb20oKSAqIDE0MDtcbiAgICAgIHRoaXMuc3BhcmtzLnB1c2goe1xuICAgICAgICB4OiBseCxcbiAgICAgICAgeTogc3ksXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhKSAqIHNwLFxuICAgICAgICB2eTogTWF0aC5zaW4oYSkgKiBzcCxcbiAgICAgICAgcmFkaXVzOiAyICsgTWF0aC5yYW5kb20oKSAqIDMsXG4gICAgICAgIGNvbG9yOiBpICUgMiA9PT0gMCA/ICcjNWJlNGZmJyA6ICcjZjBjOTZlJyxcbiAgICAgICAgYWxwaGE6IDEsXG4gICAgICAgIGxpZmU6IDAsXG4gICAgICAgIG1heExpZmU6IDAuNyArIE1hdGgucmFuZG9tKCkgKiAwLjU1LFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBwZXJzaXN0UmVjb3JkcygpOiB2b2lkIHtcbiAgICB2b2lkIHNhdmVTdGF0ZTxTYXZlRGF0YT4oJ21vc2FpY19yZWNvcmRzJywge1xuICAgICAgaGlnaFNjb3JlOiB0aGlzLmhpZ2hTY29yZSxcbiAgICAgIGJlc3RTdHJlYWs6IHRoaXMuYmVzdFN0cmVhayxcbiAgICAgIGNoYWxsZW5nZXNDbGVhcmVkOiB0aGlzLmNoYWxsZW5nZUluZGV4LFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jQWxsVUkoKTogdm9pZCB7XG4gICAgdGhpcy51aS5zeW5jU2NyZWVuKHRoaXMuc2NyZWVuKTtcbiAgICB0aGlzLnJlbmRlcmVyLnJlc2l6ZSgpO1xuICAgIHRoaXMudWkuc3luY01vZGUodGhpcy5tb2RlLCB0aGlzLnNhbmRib3hBdXRvUGxheSk7XG4gICAgdGhpcy51aS5zeW5jSHVkKHRoaXMuc2NvcmUsIHRoaXMuc3RyZWFrLCB0aGlzLmxpdmVzKTtcblxuICAgIGNvbnN0IHRlcm1zID0gY29tcHV0ZVRlcm1zKHRoaXMuYTEsIHRoaXMuciwgdGhpcy5uKTtcbiAgICBjb25zdCBwYXJ0aWFsID0gdGVybXMubGVuZ3RoID4gMCA/IHRlcm1zW3Rlcm1zLmxlbmd0aCAtIDFdLnBhcnRpYWxTdW0gOiAwO1xuICAgIGNvbnN0IGluZGV4QmFzZSA9IHRoaXMubW9kZSA9PT0gJ2NoYWxsZW5nZScgPyAodGhpcy5jdXJyZW50Q2hhbGxlbmdlLmluZGV4QmFzZSA/PyAxKSA6IDE7XG4gICAgdGhpcy51aS5zeW5jUGFyYW1zKHRoaXMuYTEsIHRoaXMuciwgdGhpcy5uLCBwYXJ0aWFsLCB0aGlzLm1vZGUsIGluZGV4QmFzZSk7XG4gIH1cblxuICBwdWJsaWMgc3RlcChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY2xhbXBlZER0ID0gTWF0aC5taW4oZHQsIDAuMDUpO1xuICAgIHRoaXMudGltZSArPSBjbGFtcGVkRHQ7XG5cbiAgICAvLyBEZWNheSB2aXN1YWwgZmVlZGJhY2sgdGltZXJzXG4gICAgdGhpcy5leHBsb2RlRmxhc2ggPSBNYXRoLm1heCgwLCB0aGlzLmV4cGxvZGVGbGFzaCAtIGNsYW1wZWREdCAqIDEuNCk7XG4gICAgdGhpcy5jb252ZXJnZUdsb3cgPSBNYXRoLm1heCgwLCB0aGlzLmNvbnZlcmdlR2xvdyAtIGNsYW1wZWREdCAqIDAuOSk7XG4gICAgdGhpcy5zaGFrZUludGVuc2l0eSA9IE1hdGgubWF4KDAsIHRoaXMuc2hha2VJbnRlbnNpdHkgLSBjbGFtcGVkRHQgKiAzNCk7XG5cbiAgICAvLyBUaXRsZSBzY3JlZW4gZ2VudGxlIGxvb3Bpbmcgc2hvd2Nhc2VcbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIHRoaXMudmlzaWJsZVRlcm1zICs9IGNsYW1wZWREdCAqIDIuMjtcbiAgICAgIGlmICh0aGlzLnZpc2libGVUZXJtcyA+IHRoaXMubiArIDMuNSkge1xuICAgICAgICB0aGlzLnZpc2libGVUZXJtcyA9IDA7XG4gICAgICAgIHRoaXMudmlzdWFsU3R5bGUgPSB0aGlzLnZpc3VhbFN0eWxlID09PSAnc3F1YXJlcycgPyAnc25vd2ZsYWtlJyA6ICdzcXVhcmVzJztcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBBY3RpdmUgdGlsaW5nIGFuaW1hdGlvblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIHRoaXMuYW5pbWF0aW5nVGVybXMgJiYgIXRoaXMuZXhwbG9kZWQpIHtcbiAgICAgIGNvbnN0IHJhdGUgPSB0aGlzLm1vZGUgPT09ICdjaGFsbGVuZ2UnID8gNS44IDogMy4yO1xuICAgICAgdGhpcy52aXNpYmxlVGVybXMgKz0gY2xhbXBlZER0ICogcmF0ZTtcblxuICAgICAgY29uc3QgY3VycmVudEludCA9IE1hdGgubWluKHRoaXMubiwgTWF0aC5mbG9vcih0aGlzLnZpc2libGVUZXJtcykpO1xuICAgICAgaWYgKGN1cnJlbnRJbnQgPiB0aGlzLmxhc3RDaGltZWRUZXJtICYmIGN1cnJlbnRJbnQgPj0gMSkge1xuICAgICAgICB0aGlzLmxhc3RDaGltZWRUZXJtID0gY3VycmVudEludDtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5VGlsZUNoaW1lKGN1cnJlbnRJbnQsIHRoaXMuciA8IDAgJiYgY3VycmVudEludCAlIDIgPT09IDApO1xuXG4gICAgICAgIC8vIENoZWNrIG1pZC1hbmltYXRpb24gYnJlYWNoIGZvciBkcmFtYXRpYyBleHBsb3Npb24hXG4gICAgICAgIGNvbnN0IHRlcm1zID0gY29tcHV0ZVRlcm1zKHRoaXMuYTEsIHRoaXMuciwgY3VycmVudEludCk7XG4gICAgICAgIGNvbnN0IGN1clN1bSA9IHRlcm1zW3Rlcm1zLmxlbmd0aCAtIDFdPy5wYXJ0aWFsU3VtID8/IDA7XG4gICAgICAgIGNvbnN0IHN0YXR1cyA9IGNsYXNzaWZ5U2VyaWVzKHRoaXMuYTEsIHRoaXMucik7XG4gICAgICAgIGlmIChcbiAgICAgICAgICAoc3RhdHVzID09PSAnZGl2ZXJnZXMnICYmIGN1cnJlbnRJbnQgPj0gNCkgfHxcbiAgICAgICAgICAoY3VyU3VtID4gMS4wMTUgJiYgY3VycmVudEludCA+PSAyKVxuICAgICAgICApIHtcbiAgICAgICAgICBjb25zdCBtc2cgPVxuICAgICAgICAgICAgc3RhdHVzID09PSAnZGl2ZXJnZXMnXG4gICAgICAgICAgICAgID8gJ0RJVkVSR0VOVCBFWFBMT1NJT04hIHxyfCBcdTIyNjUgMSBcdTIwMTQgdGVybXMgbmV2ZXIgc2hyaW5rIHRvIHplcm8hJ1xuICAgICAgICAgICAgICA6IGBHUklEIE9WRVJGTE9XISBQYXJ0aWFsIHN1bSBTJHtjdXJyZW50SW50fSA9ICR7Y3VyU3VtLnRvRml4ZWQoMil9IGJyZWFjaGVkIHRoZSAxXHUwMEQ3MSBmcmFtZSFgO1xuICAgICAgICAgIHRoaXMudHJpZ2dlckdyaWRFeHBsb3Npb24obXNnLCB0aGlzLm1vZGUgPT09ICdjaGFsbGVuZ2UnKTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICBpZiAodGhpcy52aXNpYmxlVGVybXMgPj0gdGhpcy5uICYmICF0aGlzLmV4cGxvZGVkKSB7XG4gICAgICAgIHRoaXMudmlzaWJsZVRlcm1zID0gdGhpcy5uO1xuICAgICAgICB0aGlzLmFuaW1hdGluZ1Rlcm1zID0gZmFsc2U7XG4gICAgICAgIGlmICh0aGlzLnZlcmlmeWluZ0NoYWxsZW5nZSkge1xuICAgICAgICAgIHRoaXMuZXZhbHVhdGVDaGFsbGVuZ2VDb21wbGV0aW9uKCk7XG4gICAgICAgIH0gZWxzZSBpZiAodGhpcy5zYW5kYm94QXV0b1BsYXkpIHtcbiAgICAgICAgICB0aGlzLnNhbmRib3hBdXRvUGxheSA9IGZhbHNlO1xuICAgICAgICAgIHRoaXMudWkuc3luY01vZGUodGhpcy5tb2RlLCBmYWxzZSk7XG4gICAgICAgICAgaWYgKGNsYXNzaWZ5U2VyaWVzKHRoaXMuYTEsIHRoaXMucikgPT09ICdjb252ZXJnZXMnKSB7XG4gICAgICAgICAgICB0aGlzLmNvbnZlcmdlR2xvdyA9IDAuNztcbiAgICAgICAgICAgIHRoaXMuYXVkaW8ucGxheUNvbnZlcmdlQ2hvcmQoKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBBdXRvLWFkdmFuY2UgYWZ0ZXIgY2hhbGxlbmdlIHdpblxuICAgIGlmICh0aGlzLm5leHRDaGFsbGVuZ2VUaW1lciA+IDAgJiYgdGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgdGhpcy5uZXh0Q2hhbGxlbmdlVGltZXIgLT0gY2xhbXBlZER0O1xuICAgICAgaWYgKHRoaXMubmV4dENoYWxsZW5nZVRpbWVyIDw9IDApIHtcbiAgICAgICAgdGhpcy5uZXh0Q2hhbGxlbmdlVGltZXIgPSAwO1xuICAgICAgICB0aGlzLmxvYWRDaGFsbGVuZ2UodGhpcy5jaGFsbGVuZ2VJbmRleCArIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBleHBsb3Npb24gc2hhcmRzXG4gICAgZm9yIChsZXQgaSA9IHRoaXMuc2hhcmRzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBzaCA9IHRoaXMuc2hhcmRzW2ldO1xuICAgICAgc2gubGlmZSArPSBjbGFtcGVkRHQ7XG4gICAgICBzaC54ICs9IHNoLnZ4ICogY2xhbXBlZER0O1xuICAgICAgc2gueSArPSBzaC52eSAqIGNsYW1wZWREdDtcbiAgICAgIHNoLnZ5ICs9IDI2MCAqIGNsYW1wZWREdDsgLy8gc3VidGxlIGdyYXZpdHlcbiAgICAgIHNoLmFuZ2xlICs9IHNoLnZBbmdsZSAqIGNsYW1wZWREdDtcbiAgICAgIHNoLmFscGhhID0gTWF0aC5tYXgoMCwgMSAtIHNoLmxpZmUgLyBzaC5tYXhMaWZlKTtcbiAgICAgIGlmIChzaC5saWZlID49IHNoLm1heExpZmUpIHtcbiAgICAgICAgdGhpcy5zaGFyZHMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBjb252ZXJnZW5jZSBzcGFya3NcbiAgICBmb3IgKGxldCBpID0gdGhpcy5zcGFya3MubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHNwID0gdGhpcy5zcGFya3NbaV07XG4gICAgICBzcC5saWZlICs9IGNsYW1wZWREdDtcbiAgICAgIHNwLnggKz0gc3AudnggKiBjbGFtcGVkRHQ7XG4gICAgICBzcC55ICs9IHNwLnZ5ICogY2xhbXBlZER0O1xuICAgICAgc3AudnggKj0gMC45NjtcbiAgICAgIHNwLnZ5ICo9IDAuOTY7XG4gICAgICBzcC5hbHBoYSA9IE1hdGgubWF4KDAsIDEgLSBzcC5saWZlIC8gc3AubWF4TGlmZSk7XG4gICAgICBpZiAoc3AubGlmZSA+PSBzcC5tYXhMaWZlKSB7XG4gICAgICAgIHRoaXMuc3BhcmtzLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlcigpOiB2b2lkIHtcbiAgICB0aGlzLnJlbmRlcmVyLnJlbmRlcih7XG4gICAgICBtb2RlOiB0aGlzLm1vZGUsXG4gICAgICB2aXN1YWxTdHlsZTogdGhpcy52aXN1YWxTdHlsZSxcbiAgICAgIGExOiB0aGlzLmExLFxuICAgICAgcjogdGhpcy5yLFxuICAgICAgbjogdGhpcy5uLFxuICAgICAgdmlzaWJsZVRlcm1zOiB0aGlzLnZpc2libGVUZXJtcyxcbiAgICAgIHRhcmdldExpbWl0OiB0aGlzLm1vZGUgPT09ICdjaGFsbGVuZ2UnID8gdGhpcy5jdXJyZW50Q2hhbGxlbmdlLnRhcmdldExpbWl0IDogbnVsbCxcbiAgICAgIGV4cGxvZGVkOiB0aGlzLmV4cGxvZGVkLFxuICAgICAgZXhwbG9kZUZsYXNoOiB0aGlzLmV4cGxvZGVGbGFzaCxcbiAgICAgIGNvbnZlcmdlR2xvdzogdGhpcy5jb252ZXJnZUdsb3csXG4gICAgICBzaGFrZUludGVuc2l0eTogdGhpcy5zaGFrZUludGVuc2l0eSxcbiAgICAgIHRpbWU6IHRoaXMudGltZSxcbiAgICAgIGhvdmVyZWRJbmRleDogdGhpcy5ob3ZlcmVkSW5kZXgsXG4gICAgICBzaGFyZHM6IHRoaXMuc2hhcmRzLFxuICAgICAgc3BhcmtzOiB0aGlzLnNwYXJrcyxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgbG9vcChub3c6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGR0ID0gKG5vdyAtIHRoaXMubGFzdFJhZlRpbWUpIC8gMTAwMDtcbiAgICB0aGlzLmxhc3RSYWZUaW1lID0gbm93O1xuICAgIGlmICghdGhpcy5wYXVzZWQpIHtcbiAgICAgIHRoaXMuc3RlcChkdCk7XG4gICAgfVxuICAgIHRoaXMucmVuZGVyKCk7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCh0KSA9PiB0aGlzLmxvb3AodCkpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWdpc3RlcldpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICBjb25zdCBzZWxmID0gdGhpcztcbiAgICB3aW5kb3cuZ2FtZSA9IHtcbiAgICAgIGdldCBzdGF0ZSgpIHtcbiAgICAgICAgY29uc3QgdGVybXMgPSBjb21wdXRlVGVybXMoc2VsZi5hMSwgc2VsZi5yLCBzZWxmLm4pO1xuICAgICAgICBjb25zdCBwYXJ0aWFsU3VtID0gdGVybXMubGVuZ3RoID4gMCA/IHRlcm1zW3Rlcm1zLmxlbmd0aCAtIDFdLnBhcnRpYWxTdW0gOiAwO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgIHNjcmVlbjogc2VsZi5zY3JlZW4sXG4gICAgICAgICAgbW9kZTogc2VsZi5tb2RlLFxuICAgICAgICAgIHZpc3VhbFN0eWxlOiBzZWxmLnZpc3VhbFN0eWxlLFxuICAgICAgICAgIHNjb3JlOiBzZWxmLnNjb3JlLFxuICAgICAgICAgIGhpZ2hTY29yZTogc2VsZi5oaWdoU2NvcmUsXG4gICAgICAgICAgc3RyZWFrOiBzZWxmLnN0cmVhayxcbiAgICAgICAgICBsaXZlczogc2VsZi5saXZlcyxcbiAgICAgICAgICBjaGFsbGVuZ2VJbmRleDogc2VsZi5jaGFsbGVuZ2VJbmRleCxcbiAgICAgICAgICBhMTogc2VsZi5hMSxcbiAgICAgICAgICByOiBzZWxmLnIsXG4gICAgICAgICAgbjogc2VsZi5uLFxuICAgICAgICAgIHBhcnRpYWxTdW0sXG4gICAgICAgICAgbGltaXRTdW06IGNvbXB1dGVMaW1pdChzZWxmLmExLCBzZWxmLnIpLFxuICAgICAgICAgIHN0YXR1czogY2xhc3NpZnlTZXJpZXMoc2VsZi5hMSwgc2VsZi5yKSxcbiAgICAgICAgICBleHBsb2RlZDogc2VsZi5leHBsb2RlZCxcbiAgICAgICAgICBwbGF5ZXI6IHsgeDogc2VsZi5hMSwgeTogc2VsZi5yIH0sXG4gICAgICAgIH07XG4gICAgICB9LFxuICAgICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGgucm91bmQoc2Vjb25kcyAqIDYwKSk7XG4gICAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgICBzZWxmLnN0ZXAoZHQpO1xuICAgICAgICB9XG4gICAgICAgIHNlbGYucmVuZGVyKCk7XG4gICAgICB9LFxuICAgICAgcGF1c2UoKSB7XG4gICAgICAgIHNlbGYucGF1c2VkID0gdHJ1ZTtcbiAgICAgIH0sXG4gICAgICByZXN1bWUoKSB7XG4gICAgICAgIHNlbGYucGF1c2VkID0gZmFsc2U7XG4gICAgICAgIHNlbGYubGFzdFJhZlRpbWUgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICAgIH0sXG4gICAgICBzdGFydENoYWxsZW5nZSgpIHtcbiAgICAgICAgc2VsZi5zdGFydENoYWxsZW5nZVJ1bigpO1xuICAgICAgfSxcbiAgICAgIHN0YXJ0U2FuZGJveCgpIHtcbiAgICAgICAgc2VsZi5zdGFydFNhbmRib3goKTtcbiAgICAgIH0sXG4gICAgICBzZXRQYXJhbXMoYTE6IG51bWJlciwgcjogbnVtYmVyLCBuPzogbnVtYmVyKSB7XG4gICAgICAgIHNlbGYuaGFuZGxlUGFyYW1DaGFuZ2UoYTEsIHIsIG4gPz8gc2VsZi5uKTtcbiAgICAgIH0sXG4gICAgICB0cmlnZ2VyVmVyaWZ5KCkge1xuICAgICAgICBzZWxmLmhhbmRsZVByaW1hcnlBY3Rpb24oKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxufVxuXG5jb25zdCBhcHAgPSBuZXcgSW5maW5pdGVNb3NhaWNMYWIoKTtcbnZvaWQgYXBwLmluaXQoKTtcbiJdLAogICJtYXBwaW5ncyI6ICI7O0FBNERBLE1BQU0sMEJBQTBCO0FBR2hDLE1BQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFdBQVMsZ0JBQThDO0FBQ3JELFdBQVEsV0FBK0M7QUFBQSxFQUN6RDtBQUVBLFdBQVMsZ0JBQ1AsU0FDQSxJQUNZO0FBQ1osUUFBSSxpQkFBaUIsSUFBSSxPQUFPLEdBQUc7QUFDakMsYUFBTyxRQUFRLE9BQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsSUFDM0Q7QUFDQSxXQUFPLElBQUksUUFBVyxDQUFDLFNBQVMsV0FBVztBQUN6QyxVQUFJLFVBQVU7QUFDZCxZQUFNLFFBQVEsV0FBVyxNQUFNO0FBQzdCLFlBQUksUUFBUztBQUNiLGtCQUFVO0FBQ1YseUJBQWlCLElBQUksT0FBTztBQUM1QixnQkFBUTtBQUFBLFVBQ047QUFBQSxRQUNGO0FBQ0EsZUFBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxNQUM1QyxHQUFHLHVCQUF1QjtBQUUxQixjQUFRLFFBQVEsRUFDYixLQUFLLEVBQUUsRUFDUDtBQUFBLFFBQ0MsQ0FBQyxVQUFVO0FBQ1QsdUJBQWEsS0FBSztBQUNsQixjQUFJLENBQUMsU0FBUztBQUNaLHNCQUFVO0FBQ1Ysb0JBQVEsS0FBSztBQUFBLFVBQ2Y7QUFBQSxRQUNGO0FBQUEsUUFDQSxDQUFDLFFBQVE7QUFDUCx1QkFBYSxLQUFLO0FBQ2xCLGNBQUksQ0FBQyxTQUFTO0FBQ1osc0JBQVU7QUFDVixtQkFBTyxHQUFHO0FBQUEsVUFDWjtBQUFBLFFBQ0Y7QUFBQSxNQUNGO0FBQUEsSUFDSixDQUFDO0FBQUEsRUFDSDtBQUVBLFdBQVMsaUJBQW9CLEtBQWEsY0FBb0I7QUFDNUQsUUFBSTtBQUNGLFlBQU0sTUFBTSxXQUFXLGNBQWMsUUFBUSxHQUFHO0FBQ2hELFVBQUksUUFBUSxRQUFRLFFBQVEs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
