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
  var StudioAudio = class {
    mgr;
    bgmStarted = false;
    loaded = false;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.65,
        muteStorageKey: "matrix_shader_bench_muted",
        defaultSfxMinGapMs: 35
      });
    }
    async preload() {
      if (this.loaded) return;
      this.loaded = true;
      await this.mgr.load({ bgm: "assets/audio/bgm_studio.mp3" });
    }
    unlockAndStartBgm() {
      void this.mgr.unlock().then(() => {
        if (!this.bgmStarted) {
          this.bgmStarted = true;
          void this.preload().then(() => {
            this.mgr.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
          });
        }
      });
    }
    isMuted() {
      return this.mgr.isMuted();
    }
    toggleMute() {
      const next = this.mgr.toggleMute();
      if (!next && !this.bgmStarted) {
        this.unlockAndStartBgm();
      }
      return next;
    }
    playClick() {
      const ctx = this.mgr.context;
      const out = this.mgr.sfxGain;
      if (!ctx || !out || this.mgr.isMuted()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 6e-3);
      gain.gain.exponentialRampToValueAtTime(1e-4, now + 0.055);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.06);
    }
    playEditTick(val) {
      const ctx = this.mgr.context;
      const out = this.mgr.sfxGain;
      if (!ctx || !out || this.mgr.isMuted()) return;
      const now = ctx.currentTime;
      const clamped = Math.max(-4, Math.min(4, val));
      const freq = 360 + (clamped + 4) * 55;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.04);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 5e-3);
      gain.gain.exponentialRampToValueAtTime(1e-4, now + 0.055);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.06);
    }
    playPresetSnap() {
      const ctx = this.mgr.context;
      const out = this.mgr.sfxGain;
      if (!ctx || !out || this.mgr.isMuted()) return;
      const now = ctx.currentTime;
      const notes = [440, 659.25];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const t0 = now + idx * 0.04;
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(1e-3, t0);
        gain.gain.linearRampToValueAtTime(0.16, t0 + 8e-3);
        gain.gain.exponentialRampToValueAtTime(1e-4, t0 + 0.12);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t0);
        osc.stop(t0 + 0.13);
      });
    }
    playOrderSwap() {
      const ctx = this.mgr.context;
      const out = this.mgr.sfxGain;
      if (!ctx || !out || this.mgr.isMuted()) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.26);
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1800, now + 0.13);
      filter.frequency.exponentialRampToValueAtTime(600, now + 0.26);
      filter.Q.value = 3.2;
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(1e-4, now + 0.28);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.3);
    }
    playCompileSuccess() {
      const ctx = this.mgr.context;
      const out = this.mgr.sfxGain;
      if (!ctx || !out || this.mgr.isMuted()) return;
      const now = ctx.currentTime;
      const freqs = [523.25, 659.25, 783.99, 987.77, 1174.66];
      freqs.forEach((f, idx) => {
        const t0 = now + idx * 0.055;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f, t0);
        gain.gain.setValueAtTime(1e-3, t0);
        gain.gain.linearRampToValueAtTime(0.2, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(1e-4, t0 + 0.42);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t0);
        osc.stop(t0 + 0.44);
      });
    }
  };

  // src/challenges.ts
  var CHALLENGES = [
    {
      id: 1,
      title: "Pixel Scale",
      description: "Stretch the sprite 2\xD7 wider and 1.5\xD7 taller to fit the glowing target box.",
      hint: "Set diagonal entries a = 2 and d = 1.5, keeping b = 0 and c = 0. Notice det(M) = 3.00.",
      target: { a: 2, b: 0, c: 0, d: 1.5 },
      editMode: "single",
      initialM: { a: 1, b: 0, c: 0, d: 1 },
      tolerance: 0.12,
      points: 100
    },
    {
      id: 2,
      title: "Quarter Turn (90\xB0 CCW)",
      description: "Rotate the sprite 90\xB0 counter-clockwise without changing its area.",
      hint: "Send \xEE to (0, 1) and \u0135 to (-1, 0), or tap the Rot 90\xB0 preset. Notice det(M) = 1.00!",
      target: { a: 0, b: -1, c: 1, d: 0 },
      editMode: "single",
      initialM: { a: 1, b: 0, c: 0, d: 1 },
      tolerance: 0.12,
      points: 150
    },
    {
      id: 3,
      title: "Speed Lean (Shear X)",
      description: "Slant the sprite horizontally while keeping its base and area unchanged.",
      hint: "Keep \xEE = (1, 0) and tilt \u0135 to (1, 1). Area stays 1.00\xD7 because det(M) = 1!",
      target: { a: 1, b: 1, c: 0, d: 1 },
      editMode: "single",
      initialM: { a: 1, b: 0, c: 0, d: 1 },
      tolerance: 0.12,
      points: 150
    },
    {
      id: 4,
      title: "Mirror Shader (det < 0)",
      description: "Flip the sprite horizontally across the Y-axis so the stylus points right.",
      hint: "Negate \xEE to (-1, 0) while keeping \u0135 = (0, 1). Negative determinant flips orientation!",
      target: { a: -1, b: 0, c: 0, d: 1 },
      editMode: "single",
      initialM: { a: 1, b: 0, c: 0, d: 1 },
      tolerance: 0.12,
      points: 200
    },
    {
      id: 5,
      title: "Order Matters! (AB \u2260 BA)",
      description: "A scales (2, 0.5) and B rotates 90\xB0. Right now B\xB7A misses\u2014swap the multiplication order!",
      hint: 'Click "SWAP" to switch from B\xB7A to A\xB7B. Scaling after rotation gives a totally different shape!',
      target: { a: 0, b: -2, c: 0.5, d: 0 },
      editMode: "compose",
      initialA: { a: 2, b: 0, c: 0, d: 0.5 },
      initialB: { a: 0, b: -1, c: 1, d: 0 },
      initialOrder: "BA",
      tolerance: 0.12,
      points: 250
    },
    {
      id: 6,
      title: "Diagonal Zoom",
      description: "Rotate 45\xB0 and scale by \u221A2 so the basis vectors land on integer grid corners.",
      hint: "Put \xEE at (1, 1) and \u0135 at (-1, 1). The unit square doubles in area: det(M) = 2.00.",
      target: { a: 1, b: -1, c: 1, d: 1 },
      editMode: "single",
      initialM: { a: 1, b: 0, c: 0, d: 1 },
      tolerance: 0.12,
      points: 250
    },
    {
      id: 7,
      title: "Shear vs. Rotate (AB \u2260 BA)",
      description: "Compose A = Rot 90\xB0 and B = Shear X in the right order to hit the tilted target.",
      hint: "Swap from B\xB7A to A\xB7B (apply Shear X first, then Rotate 90\xB0): M = [[0, -1], [1, 1]].",
      target: { a: 0, b: -1, c: 1, d: 1 },
      editMode: "compose",
      initialA: { a: 0, b: -1, c: 1, d: 0 },
      initialB: { a: 1, b: 1, c: 0, d: 1 },
      initialOrder: "BA",
      tolerance: 0.12,
      points: 300
    },
    {
      id: 8,
      title: "Shadow Collapse (det = 0)",
      description: "Collapse 2D space onto the diagonal line y = x by making \xEE and \u0135 identical.",
      hint: "Set both \xEE = (1, 1) and \u0135 = (1, 1). When columns are dependent, det(M) = 0 and area vanishes!",
      target: { a: 1, b: 1, c: 1, d: 1 },
      editMode: "single",
      initialM: { a: 1, b: 0, c: 0, d: 1 },
      tolerance: 0.12,
      points: 350
    }
  ];

  // src/math.ts
  var IDENTITY = { a: 1, b: 0, c: 0, d: 1 };
  function cloneMat2(m) {
    return { a: m.a, b: m.b, c: m.c, d: m.d };
  }
  function mulMat2(lhs, rhs) {
    return {
      a: roundClean(lhs.a * rhs.a + lhs.b * rhs.c),
      b: roundClean(lhs.a * rhs.b + lhs.b * rhs.d),
      c: roundClean(lhs.c * rhs.a + lhs.d * rhs.c),
      d: roundClean(lhs.c * rhs.b + lhs.d * rhs.d)
    };
  }
  function detMat2(m) {
    return m.a * m.d - m.b * m.c;
  }
  function lerpMat2(from, to, t) {
    return {
      a: from.a + (to.a - from.a) * t,
      b: from.b + (to.b - from.b) * t,
      c: from.c + (to.c - from.c) * t,
      d: from.d + (to.d - from.d) * t
    };
  }
  function mat2Distance(m1, m2) {
    const da = m1.a - m2.a;
    const db = m1.b - m2.b;
    const dc = m1.c - m2.c;
    const dd = m1.d - m2.d;
    return Math.sqrt(da * da + db * db + dc * dc + dd * dd);
  }
  function matricesCommute(a, b, eps = 0.02) {
    const ab = mulMat2(a, b);
    const ba = mulMat2(b, a);
    return mat2Distance(ab, ba) <= eps;
  }
  function transformPoint(m, x, y) {
    return {
      x: m.a * x + m.b * y,
      y: m.c * x + m.d * y
    };
  }
  function clampEntry(v) {
    if (!Number.isFinite(v)) return 0;
    return Math.max(-4, Math.min(4, v));
  }
  function roundClean(v) {
    const r = Math.round(v * 1e3) / 1e3;
    return Object.is(r, -0) ? 0 : r;
  }
  function fmtNum(v, decimals = 2) {
    const clean = Math.abs(v) < 5e-4 ? 0 : v;
    const s = clean.toFixed(decimals);
    return s.replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
  }
  function presetMatrix(name) {
    switch (name) {
      case "scale2":
        return { a: 2, b: 0, c: 0, d: 2 };
      case "rot90":
        return { a: 0, b: -1, c: 1, d: 0 };
      case "rot45":
        return { a: 0.71, b: -0.71, c: 0.71, d: 0.71 };
      case "shearX":
        return { a: 1, b: 1, c: 0, d: 1 };
      case "reflectY":
        return { a: -1, b: 0, c: 0, d: 1 };
      case "identity":
      default:
        return cloneMat2(IDENTITY);
    }
  }
  function warpMagnitude(m) {
    return mat2Distance(m, IDENTITY);
  }

  // src/renderer.ts
  var BenchRenderer = class {
    canvas;
    ctx;
    spriteSheet = null;
    spriteReady = false;
    width = 800;
    height = 600;
    scale = 96;
    // pixels per math unit
    panX = 0;
    // screen-space offset from center
    panY = 0;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Could not initialize 2D context");
      }
      this.ctx = ctx;
    }
    setSpriteSheet(img) {
      this.spriteSheet = img;
      this.spriteReady = img.complete && img.naturalWidth > 0;
    }
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
        this.canvas.width = Math.floor(w * dpr);
        this.canvas.height = Math.floor(h * dpr);
      }
      this.width = w;
      this.height = h;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (this.scale <= 0) {
        this.resetView();
      }
    }
    resetView() {
      const minDim = Math.min(this.width, this.height);
      this.scale = Math.max(52, Math.min(112, minDim * 0.17));
      this.panX = 0;
      this.panY = 0;
    }
    getOrigin() {
      return {
        cx: this.width * 0.5 + this.panX,
        cy: this.height * 0.52 + this.panY
      };
    }
    mathToScreen(x, y) {
      const { cx, cy } = this.getOrigin();
      return {
        sx: cx + x * this.scale,
        sy: cy - y * this.scale
      };
    }
    screenToMath(sx, sy) {
      const { cx, cy } = this.getOrigin();
      return {
        x: (sx - cx) / this.scale,
        y: (cy - sy) / this.scale
      };
    }
    hitTestBasisHandle(sx, sy, m) {
      const hitRadius = 24;
      const iTip = this.mathToScreen(m.a, m.c);
      const jTip = this.mathToScreen(m.b, m.d);
      const di = Math.hypot(sx - iTip.sx, sy - iTip.sy);
      const dj = Math.hypot(sx - jTip.sx, sy - jTip.sy);
      if (di <= hitRadius && di <= dj) return "i";
      if (dj <= hitRadius) return "j";
      return null;
    }
    render(opts) {
      const ctx = this.ctx;
      const { width, height } = this;
      const { matrix, targetMatrix, time, warpEnabled, compileFlash, particles, dragTarget, hoverTarget } = opts;
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.08,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72
      );
      bgGrad.addColorStop(0, "#10192b");
      bgGrad.addColorStop(1, "#080c15");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);
      this.drawReferenceGrid();
      if (warpEnabled) {
        this.drawWarpedGrid(matrix, time);
      }
      this.drawUnitSquareReference();
      if (targetMatrix) {
        this.drawTargetGhost(targetMatrix, time);
      }
      this.drawTransformedParallelogram(matrix);
      this.drawTransformedSprite(matrix, time, 1, false);
      this.drawBasisVector(matrix.a, matrix.c, "#22d3ee", "\xEE", dragTarget === "i" || hoverTarget === "i");
      this.drawBasisVector(matrix.b, matrix.d, "#f43f9b", "\u0135", dragTarget === "j" || hoverTarget === "j");
      const origin = this.getOrigin();
      ctx.beginPath();
      ctx.arc(origin.cx, origin.cy, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.strokeStyle = "#090d16";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      this.drawParticles(particles);
      if (compileFlash > 5e-3) {
        ctx.save();
        ctx.fillStyle = `rgba(16, 185, 129, ${compileFlash * 0.24})`;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = `rgba(52, 211, 153, ${compileFlash * 0.85})`;
        ctx.lineWidth = 4;
        ctx.strokeRect(2, 2, width - 4, height - 4);
        ctx.restore();
      }
    }
    drawReferenceGrid() {
      const ctx = this.ctx;
      const { width, height, scale } = this;
      const { cx, cy } = this.getOrigin();
      const minX = Math.floor(-cx / scale) - 1;
      const maxX = Math.ceil((width - cx) / scale) + 1;
      const minY = Math.floor((cy - height) / scale) - 1;
      const maxY = Math.ceil(cy / scale) + 1;
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.1)";
      ctx.beginPath();
      for (let x = minX; x <= maxX; x++) {
        const sx = Math.round(cx + x * scale) + 0.5;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
      }
      for (let y = minY; y <= maxY; y++) {
        const sy = Math.round(cy - y * scale) + 0.5;
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
      }
      ctx.stroke();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.32)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(width, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, height);
      ctx.stroke();
      ctx.font = '700 11px "Space Mono", monospace';
      ctx.fillStyle = "rgba(148, 163, 184, 0.58)";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let x = minX; x <= maxX; x++) {
        if (x === 0) continue;
        const sx = cx + x * scale;
        if (sx > 24 && sx < width - 24) {
          ctx.fillText(String(x), sx, Math.min(height - 18, Math.max(8, cy + 6)));
        }
      }
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let y = minY; y <= maxY; y++) {
        if (y === 0) continue;
        const sy = cy - y * scale;
        if (sy > 20 && sy < height - 20) {
          ctx.fillText(String(y), Math.min(width - 8, Math.max(24, cx - 7)), sy);
        }
      }
      ctx.restore();
    }
    drawWarpedGrid(m, time) {
      const ctx = this.ctx;
      const det = detMat2(m);
      const warp = warpMagnitude(m);
      const rippleAmp = Math.min(0.085, warp * 0.025);
      const range = 5;
      ctx.save();
      ctx.strokeStyle = Math.abs(det) < 0.02 ? "rgba(245, 158, 11, 0.25)" : "rgba(34, 211, 238, 0.16)";
      ctx.lineWidth = 1;
      for (let u = -range; u <= range; u++) {
        ctx.beginPath();
        const steps = 16;
        for (let s = 0; s <= steps; s++) {
          const v = -range + 2 * range * s / steps;
          const wave = rippleAmp > 4e-3 ? Math.sin(v * 2.4 - time * 3.6 + u * 0.9) * rippleAmp : 0;
          const pt = transformPoint(m, u + wave, v);
          const { sx, sy } = this.mathToScreen(pt.x, pt.y);
          if (s === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = Math.abs(det) < 0.02 ? "rgba(245, 158, 11, 0.25)" : "rgba(244, 63, 155, 0.15)";
      for (let v = -range; v <= range; v++) {
        ctx.beginPath();
        const steps = 16;
        for (let s = 0; s <= steps; s++) {
          const u = -range + 2 * range * s / steps;
          const wave = rippleAmp > 4e-3 ? Math.sin(u * 2.4 - time * 3.6 + v * 0.9) * rippleAmp : 0;
          const pt = transformPoint(m, u, v + wave);
          const { sx, sy } = this.mathToScreen(pt.x, pt.y);
          if (s === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    drawUnitSquareReference() {
      const ctx = this.ctx;
      const p00 = this.mathToScreen(0, 0);
      const p10 = this.mathToScreen(1, 0);
      const p11 = this.mathToScreen(1, 1);
      const p01 = this.mathToScreen(0, 1);
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.42)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(p00.sx, p00.sy);
      ctx.lineTo(p10.sx, p10.sy);
      ctx.lineTo(p11.sx, p11.sy);
      ctx.lineTo(p01.sx, p01.sy);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    drawTargetGhost(targetM, time) {
      const ctx = this.ctx;
      const pulse = 0.65 + 0.35 * Math.sin(time * 4.2);
      this.drawTransformedSprite(targetM, time, 0.28 + 0.08 * pulse, true);
      const p00 = this.mathToScreen(0, 0);
      const p10 = this.mathToScreen(targetM.a, targetM.c);
      const p11 = this.mathToScreen(targetM.a + targetM.b, targetM.c + targetM.d);
      const p01 = this.mathToScreen(targetM.b, targetM.d);
      ctx.save();
      ctx.fillStyle = `rgba(16, 185, 129, ${0.09 + 0.05 * pulse})`;
      ctx.beginPath();
      ctx.moveTo(p00.sx, p00.sy);
      ctx.lineTo(p10.sx, p10.sy);
      ctx.lineTo(p11.sx, p11.sy);
      ctx.lineTo(p01.sx, p01.sy);
      ctx.closePath();
      ctx.fill();
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -time * 18;
      ctx.strokeStyle = `rgba(52, 211, 153, ${0.65 + 0.3 * pulse})`;
      ctx.lineWidth = 2.4;
      ctx.shadowColor = "#10b981";
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;
      ctx.font = '700 11px "Space Mono", monospace';
      ctx.fillStyle = "#6ee7b7";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText("TARGET", p11.sx, p11.sy - 8);
      ctx.restore();
    }
    drawTransformedParallelogram(m) {
      const ctx = this.ctx;
      const det = detMat2(m);
      const p00 = this.mathToScreen(0, 0);
      const p10 = this.mathToScreen(m.a, m.c);
      const p11 = this.mathToScreen(m.a + m.b, m.c + m.d);
      const p01 = this.mathToScreen(m.b, m.d);
      ctx.save();
      const isNeg = det < -5e-3;
      const isZero = Math.abs(det) <= 5e-3;
      ctx.beginPath();
      ctx.moveTo(p00.sx, p00.sy);
      ctx.lineTo(p10.sx, p10.sy);
      ctx.lineTo(p11.sx, p11.sy);
      ctx.lineTo(p01.sx, p01.sy);
      ctx.closePath();
      if (isZero) {
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 3.5;
        ctx.shadowColor = "#f59e0b";
        ctx.shadowBlur = 14;
        ctx.stroke();
      } else {
        const grad = ctx.createLinearGradient(p00.sx, p00.sy, p11.sx, p11.sy);
        if (isNeg) {
          grad.addColorStop(0, "rgba(244, 63, 155, 0.24)");
          grad.addColorStop(1, "rgba(245, 158, 11, 0.16)");
        } else {
          grad.addColorStop(0, "rgba(34, 211, 238, 0.22)");
          grad.addColorStop(1, "rgba(244, 63, 155, 0.16)");
        }
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = isNeg ? "rgba(244, 63, 155, 0.7)" : "rgba(56, 189, 248, 0.65)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    }
    drawAreaBadge(m) {
      const ctx = this.ctx;
      const det = detMat2(m);
      const isNeg = det < -5e-3;
      const isZero = Math.abs(det) <= 5e-3;
      const p11 = this.mathToScreen(m.a + m.b, m.c + m.d);
      ctx.save();
      ctx.font = '700 11px "Space Mono", monospace';
      const label = isZero ? "AREA = 0" : `AREA ${fmtNum(Math.abs(det))}\xD7`;
      const tw = ctx.measureText(label).width + 12;
      const bx = Math.max(8, Math.min(this.width - tw - 8, p11.sx - tw * 0.5));
      const by = Math.max(8, Math.min(this.height - 26, p11.sy - 24));
      ctx.fillStyle = "rgba(9, 13, 22, 0.88)";
      ctx.strokeStyle = isZero ? "#f59e0b" : isNeg ? "#f43f9b" : "#22d3ee";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 20, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isZero ? "#fcd34d" : isNeg ? "#f9a8d4" : "#a5f3fc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, bx + tw * 0.5, by + 10);
      ctx.restore();
    }
    drawTransformedSprite(m, time, alpha, tintGreen) {
      const ctx = this.ctx;
      const { cx, cy } = this.getOrigin();
      const S = this.scale;
      let a = m.a;
      let b = m.b;
      let c = m.c;
      let d = m.d;
      if (Math.abs(a * d - b * c) < 8e-3) {
        if (Math.abs(a) + Math.abs(c) > 0.01) {
          d += 0.02;
          b -= 0.02;
        } else {
          a += 0.02;
          d += 0.02;
        }
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.transform(S * a, -S * c, -S * b, S * d, cx + S * b, cy - S * d);
      if (this.spriteReady && this.spriteSheet) {
        const frameCount = 4;
        const frameIdx = Math.floor(time * 7) % frameCount;
        const fw = this.spriteSheet.naturalWidth / frameCount;
        const fh = this.spriteSheet.naturalHeight;
        if (tintGreen) {
          ctx.filter = "hue-rotate(95deg) saturate(1.6) brightness(1.15)";
        }
        ctx.drawImage(this.spriteSheet, frameIdx * fw, 0, fw, fh, 0.04, 0.04, 0.92, 0.92);
      } else {
        ctx.fillStyle = tintGreen ? "#10b981" : "#38bdf8";
        ctx.fillRect(0.18, 0.18, 0.64, 0.64);
        ctx.fillStyle = "#090d16";
        ctx.fillRect(0.28, 0.3, 0.44, 0.16);
        ctx.fillStyle = "#f59e0b";
        ctx.fillRect(0.08, 0.45, 0.12, 0.35);
      }
      ctx.restore();
    }
    drawBasisVector(vx, vy, color, name, active) {
      const ctx = this.ctx;
      const o = this.getOrigin();
      const tip = this.mathToScreen(vx, vy);
      const dx = tip.sx - o.cx;
      const dy = tip.sy - o.cy;
      const len = Math.hypot(dx, dy);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = active ? 18 : 11;
      ctx.lineWidth = active ? 4 : 3;
      ctx.lineCap = "round";
      if (len > 4) {
        const angle = Math.atan2(dy, dx);
        const headLen = 13;
        const shaftEndX = tip.sx - Math.cos(angle) * (headLen * 0.7);
        const shaftEndY = tip.sy - Math.sin(angle) * (headLen * 0.7);
        ctx.beginPath();
        ctx.moveTo(o.cx, o.cy);
        ctx.lineTo(shaftEndX, shaftEndY);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tip.sx, tip.sy);
        ctx.lineTo(
          tip.sx - headLen * Math.cos(angle - Math.PI / 6),
          tip.sy - headLen * Math.sin(angle - Math.PI / 6)
        );
        ctx.lineTo(
          tip.sx - headLen * Math.cos(angle + Math.PI / 6),
          tip.sy - headLen * Math.sin(angle + Math.PI / 6)
        );
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(tip.sx, tip.sy, active ? 10 : 7, 0, Math.PI * 2);
      ctx.fillStyle = active ? color : "rgba(9, 13, 22, 0.85)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.shadowBlur = 0;
      const label = `${name} (${fmtNum(vx, 1)}, ${fmtNum(vy, 1)})`;
      ctx.font = '700 12px "Space Mono", monospace';
      const tw = ctx.measureText(label).width + 12;
      const offsetX = dx > 1 ? 14 : -tw - 14;
      const offsetY = dy <= 0 ? -24 : 12;
      const lx = Math.max(8, Math.min(this.width - tw - 8, tip.sx + offsetX));
      const ly = Math.max(8, Math.min(this.height - 26, tip.sy + offsetY));
      ctx.fillStyle = "rgba(9, 13, 22, 0.9)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(lx, ly, tw, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, lx + tw * 0.5, ly + 11);
      ctx.restore();
    }
    drawParticles(particles) {
      const ctx = this.ctx;
      ctx.save();
      for (const p of particles) {
        const t = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = t;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      }
      ctx.restore();
    }
  };

  // src/main.ts
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    completedIds: [],
    score: 0,
    currentChallengeIdx: 0
  };
  var SAVE_KEY = "matrix_shader_bench_save_v1";
  var MatrixShaderBenchApp = class {
    renderer;
    audio = new StudioAudio();
    canvas;
    screen = "title";
    mode = "challenges";
    editMode = "single";
    composeOrder = "AB";
    activeSlot = "A";
    matM = cloneMat2(IDENTITY);
    matA = { a: 2, b: 0, c: 0, d: 0.5 };
    matB = { a: 0, b: -1, c: 1, d: 0 };
    displayM = cloneMat2(IDENTITY);
    challengeIdx = 0;
    completedIds = /* @__PURE__ */ new Set();
    score = 0;
    currentCompiled = false;
    matchAccuracy = 0;
    warpEnabled = true;
    morphAnimT = -1;
    // >= 0 when playing I -> activeM morph preview
    compileFlash = 0;
    time = 0;
    paused = false;
    particles = [];
    // Pointer drag state
    dragTarget = null;
    hoverTarget = null;
    lastPointerX = 0;
    lastPointerY = 0;
    lastTickVal = Number.NaN;
    // DOM elements
    elTitleOverlay = document.getElementById("title-overlay");
    elModeChallenges = document.getElementById("mode-challenges");
    elModeSandbox = document.getElementById("mode-sandbox");
    elHudLvl = document.getElementById("hud-lvl");
    elHudScore = document.getElementById("hud-score");
    elBtnMute = document.getElementById("btn-mute");
    elBtnReset = document.getElementById("btn-reset");
    elBtnMorph = document.getElementById("btn-morph");
    elBtnWarp = document.getElementById("btn-warp");
    elBtnRecenter = document.getElementById("btn-recenter");
    elCompileBanner = document.getElementById("compile-banner");
    elCompileText = document.getElementById("compile-text");
    elBtnNextChallenge = document.getElementById("btn-next-challenge");
    elLegTarget = document.getElementById("leg-target");
    elChallengePanel = document.getElementById("challenge-panel");
    elChBadge = document.getElementById("ch-badge");
    elChTitle = document.getElementById("ch-title");
    elChDesc = document.getElementById("ch-desc");
    elChHint = document.getElementById("ch-hint");
    elMatchFill = document.getElementById("match-fill");
    elMatchPct = document.getElementById("match-pct");
    elEditSingle = document.getElementById("edit-single");
    elEditCompose = document.getElementById("edit-compose");
    elComposeControls = document.getElementById("compose-controls");
    elTabA = document.getElementById("tab-mat-a");
    elTabB = document.getElementById("tab-mat-b");
    elOrderLabel = document.getElementById("order-label");
    elProductEq = document.getElementById("product-eq");
    elCommuteBadge = document.getElementById("commute-badge");
    elInA = document.getElementById("in-a");
    elInB = document.getElementById("in-b");
    elInC = document.getElementById("in-c");
    elInD = document.getElementById("in-d");
    elColILabel = document.getElementById("col-i-label");
    elColJLabel = document.getElementById("col-j-label");
    elDetVal = document.getElementById("det-val");
    elDetEq = document.getElementById("det-eq");
    elDetArea = document.getElementById("det-area");
    elDetStatus = document.getElementById("det-status");
    elDetExplain = document.getElementById("det-explain");
    lastRafTime = 0;
    constructor() {
      this.canvas = document.getElementById("bench-canvas");
      this.renderer = new BenchRenderer(this.canvas);
      this.loadSprite();
      this.bindUI();
      this.bindPointer();
      this.bindKeyboard();
      this.exposeWindowHandle();
      window.addEventListener("resize", () => {
        this.renderer.resize();
        this.renderer.resetView();
      });
      this.renderer.resize();
      this.renderer.resetView();
      this.loadChallenge(0, false);
      this.syncUI();
      void this.hydrateSave();
      this.lastRafTime = performance.now();
      requestAnimationFrame(this.loop);
    }
    loadSprite() {
      const img = new Image();
      img.src = "assets/sprites/mascot_4x1.png";
      img.onload = () => {
        this.renderer.setSpriteSheet(img);
      };
    }
    async hydrateSave() {
      try {
        const saved = await loadState(SAVE_KEY, DEFAULT_SAVE);
        if (saved && typeof saved === "object") {
          if (Array.isArray(saved.completedIds)) {
            this.completedIds = new Set(saved.completedIds.filter((n) => Number.isFinite(n)));
          }
          if (Number.isFinite(saved.score)) {
            this.score = saved.score;
          }
          if (Number.isFinite(saved.currentChallengeIdx) && saved.currentChallengeIdx >= 0 && saved.currentChallengeIdx < CHALLENGES.length) {
            this.loadChallenge(saved.currentChallengeIdx, false);
          }
          this.syncUI();
        }
        registerAutoSave(
          () => ({
            [SAVE_KEY]: this.buildSaveSnapshot()
          }),
          { intervalMs: 12e3 }
        );
      } catch {
      }
    }
    buildSaveSnapshot() {
      return {
        schemaVersion: 1,
        completedIds: Array.from(this.completedIds),
        score: this.score,
        currentChallengeIdx: this.challengeIdx
      };
    }
    persistSave() {
      void saveState(SAVE_KEY, this.buildSaveSnapshot()).catch(() => {
      });
    }
    getEffectiveMatrix() {
      if (this.editMode === "single") {
        return this.matM;
      }
      return this.composeOrder === "AB" ? mulMat2(this.matA, this.matB) : mulMat2(this.matB, this.matA);
    }
    getEditedMatrix() {
      if (this.editMode === "single") return this.matM;
      return this.activeSlot === "A" ? this.matA : this.matB;
    }
    setEditedMatrix(next) {
      const clean = {
        a: roundClean(clampEntry(next.a)),
        b: roundClean(clampEntry(next.b)),
        c: roundClean(clampEntry(next.c)),
        d: roundClean(clampEntry(next.d))
      };
      if (this.editMode === "single") {
        this.matM = clean;
      } else if (this.activeSlot === "A") {
        this.matA = clean;
      } else {
        this.matB = clean;
      }
      this.morphAnimT = -1;
      this.checkChallengeMatch();
      this.syncUI();
    }
    startBench() {
      if (this.screen === "playing") return;
      this.screen = "playing";
      document.getElementById("app")?.classList.remove("on-title");
      this.elTitleOverlay.classList.add("hidden");
      this.audio.unlockAndStartBgm();
      this.audio.playPresetSnap();
      this.displayM = cloneMat2(this.getEffectiveMatrix());
      this.syncUI();
    }
    loadChallenge(idx, animate = true) {
      const safeIdx = (idx % CHALLENGES.length + CHALLENGES.length) % CHALLENGES.length;
      this.challengeIdx = safeIdx;
      const ch = CHALLENGES[safeIdx];
      this.editMode = ch.editMode;
      this.currentCompiled = false;
      this.elChHint.classList.add("hidden-el");
      this.elCompileBanner.classList.remove("visible");
      if (ch.editMode === "compose") {
        this.matA = cloneMat2(ch.initialA ?? { a: 2, b: 0, c: 0, d: 0.5 });
        this.matB = cloneMat2(ch.initialB ?? { a: 0, b: -1, c: 1, d: 0 });
        this.composeOrder = ch.initialOrder ?? "BA";
        this.activeSlot = "A";
      } else {
        this.matM = cloneMat2(ch.initialM ?? IDENTITY);
      }
      if (!animate) {
        this.displayM = cloneMat2(this.getEffectiveMatrix());
      }
      this.checkChallengeMatch();
      this.syncUI();
    }
    checkChallengeMatch() {
      if (this.mode !== "challenges") {
        this.matchAccuracy = 0;
        return;
      }
      const ch = CHALLENGES[this.challengeIdx];
      const eff = this.getEffectiveMatrix();
      const dist = mat2Distance(eff, ch.target);
      const acc = Math.max(0, Math.min(100, Math.round((1 - dist / 2.2) * 100)));
      this.matchAccuracy = dist <= ch.tolerance ? 100 : acc;
      if (this.screen === "playing" && !this.currentCompiled && dist <= ch.tolerance) {
        this.currentCompiled = true;
        const isNew = !this.completedIds.has(ch.id);
        if (isNew) {
          this.completedIds.add(ch.id);
          this.score += ch.points;
          this.persistSave();
        }
        this.compileFlash = 1;
        this.spawnCompileBurst();
        this.audio.playCompileSuccess();
        navigator.vibrate?.(20);
        this.elCompileText.textContent = isNew ? `COMPILED! +${ch.points} PTS` : "SHADER COMPILED!";
        this.elBtnNextChallenge.textContent = this.challengeIdx < CHALLENGES.length - 1 ? "NEXT LVL \u2192" : "ALL CLEAR \u21BA";
        this.elCompileBanner.classList.add("visible");
      }
    }
    spawnCompileBurst() {
      const eff = this.getEffectiveMatrix();
      const center = this.renderer.mathToScreen((eff.a + eff.b) * 0.5, (eff.c + eff.d) * 0.5);
      const colors = ["#10b981", "#22d3ee", "#f59e0b", "#f43f9b", "#a7f3d0"];
      for (let i = 0; i < 42; i++) {
        const ang = Math.PI * 2 * i / 42 + (Math.random() - 0.5) * 0.35;
        const speed = 75 + Math.random() * 210;
        this.particles.push({
          x: center.sx,
          y: center.sy,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          life: 0.65 + Math.random() * 0.45,
          maxLife: 1.1,
          size: 4 + Math.random() * 5,
          color: colors[i % colors.length]
        });
      }
    }
    swapOrder() {
      this.composeOrder = this.composeOrder === "AB" ? "BA" : "AB";
      this.morphAnimT = -1;
      this.audio.playOrderSwap();
      this.checkChallengeMatch();
      this.syncUI();
    }
    bindUI() {
      const btnStart = document.getElementById("btn-start");
      btnStart.addEventListener("click", () => this.startBench());
      this.elModeChallenges.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.mode = "challenges";
        this.loadChallenge(this.challengeIdx, true);
      });
      this.elModeSandbox.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.mode = "sandbox";
        this.elCompileBanner.classList.remove("visible");
        this.syncUI();
      });
      this.elBtnMute.addEventListener("click", () => {
        this.audio.toggleMute();
        this.syncUI();
      });
      this.elBtnReset.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playPresetSnap();
        this.setEditedMatrix(IDENTITY);
      });
      this.elBtnMorph.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playOrderSwap();
        this.morphAnimT = 0;
      });
      this.elBtnWarp.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.warpEnabled = !this.warpEnabled;
        this.syncUI();
      });
      this.elBtnRecenter.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.renderer.resetView();
      });
      document.getElementById("ch-prev").addEventListener("click", () => {
        this.audio.playClick();
        this.loadChallenge(this.challengeIdx - 1, true);
      });
      document.getElementById("ch-next").addEventListener("click", () => {
        this.audio.playClick();
        this.loadChallenge(this.challengeIdx + 1, true);
      });
      document.getElementById("ch-hint-btn").addEventListener("click", () => {
        this.audio.playClick();
        this.elChHint.classList.toggle("hidden-el");
      });
      this.elBtnNextChallenge.addEventListener("click", () => {
        this.audio.playClick();
        this.loadChallenge(this.challengeIdx + 1, true);
      });
      this.elEditSingle.addEventListener("click", () => {
        this.audio.playClick();
        this.editMode = "single";
        this.checkChallengeMatch();
        this.syncUI();
      });
      this.elEditCompose.addEventListener("click", () => {
        this.audio.playClick();
        this.editMode = "compose";
        this.checkChallengeMatch();
        this.syncUI();
      });
      this.elTabA.addEventListener("click", () => {
        this.audio.playClick();
        this.activeSlot = "A";
        this.syncUI();
      });
      this.elTabB.addEventListener("click", () => {
        this.audio.playClick();
        this.activeSlot = "B";
        this.syncUI();
      });
      document.getElementById("btn-swap-order").addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.swapOrder();
      });
      const entries = [
        ["a", this.elInA],
        ["b", this.elInB],
        ["c", this.elInC],
        ["d", this.elInD]
      ];
      for (const [key, input] of entries) {
        input.addEventListener("input", () => {
          const val = parseFloat(input.value);
          if (!Number.isFinite(val)) return;
          const cur = cloneMat2(this.getEditedMatrix());
          cur[key] = val;
          this.audio.playEditTick(val);
          this.setEditedMatrix(cur);
        });
      }
      document.querySelectorAll(".step-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.audio.unlockAndStartBgm();
          const key = btn.dataset.entry;
          const delta = parseFloat(btn.dataset.delta || "0.5");
          const cur = cloneMat2(this.getEditedMatrix());
          cur[key] = roundClean(clampEntry(cur[key] + delta));
          this.audio.playEditTick(cur[key]);
          this.setEditedMatrix(cur);
        });
      });
      document.querySelectorAll(".preset-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.audio.unlockAndStartBgm();
          const preset = btn.dataset.preset || "identity";
          this.audio.playPresetSnap();
          this.setEditedMatrix(presetMatrix(preset));
        });
      });
    }
    bindPointer() {
      const getPos = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        return { sx: e.clientX - rect.left, sy: e.clientY - rect.top };
      };
      this.canvas.addEventListener("pointerdown", (e) => {
        if (this.screen !== "playing") return;
        this.audio.unlockAndStartBgm();
        const { sx, sy } = getPos(e);
        const eff = this.getEffectiveMatrix();
        const hit = this.renderer.hitTestBasisHandle(sx, sy, eff);
        if (hit && this.editMode === "single") {
          this.dragTarget = hit;
        } else {
          this.dragTarget = "pan";
        }
        this.lastPointerX = sx;
        this.lastPointerY = sy;
        this.canvas.classList.add("dragging");
        this.canvas.setPointerCapture(e.pointerId);
      });
      this.canvas.addEventListener("pointermove", (e) => {
        const { sx, sy } = getPos(e);
        if (!this.dragTarget) {
          if (this.editMode === "single") {
            this.hoverTarget = this.renderer.hitTestBasisHandle(sx, sy, this.getEffectiveMatrix());
            this.canvas.style.cursor = this.hoverTarget ? "pointer" : "grab";
          } else {
            this.hoverTarget = null;
            this.canvas.style.cursor = "grab";
          }
          return;
        }
        if (this.dragTarget === "pan") {
          this.renderer.panX += sx - this.lastPointerX;
          this.renderer.panY += sy - this.lastPointerY;
          this.lastPointerX = sx;
          this.lastPointerY = sy;
          return;
        }
        const mathPt = this.renderer.screenToMath(sx, sy);
        const snap = e.shiftKey ? 0.1 : 0.5;
        const nx = roundClean(clampEntry(Math.round(mathPt.x / snap) * snap));
        const ny = roundClean(clampEntry(Math.round(mathPt.y / snap) * snap));
        const cur = cloneMat2(this.matM);
        if (this.dragTarget === "i") {
          if (cur.a !== nx || cur.c !== ny) {
            cur.a = nx;
            cur.c = ny;
            if (this.lastTickVal !== nx + ny) {
              this.lastTickVal = nx + ny;
              this.audio.playEditTick(nx + ny);
            }
            this.setEditedMatrix(cur);
          }
        } else if (this.dragTarget === "j") {
          if (cur.b !== nx || cur.d !== ny) {
            cur.b = nx;
            cur.d = ny;
            if (this.lastTickVal !== nx + ny) {
              this.lastTickVal = nx + ny;
              this.audio.playEditTick(nx + ny);
            }
            this.setEditedMatrix(cur);
          }
        }
      });
      const endDrag = () => {
        this.dragTarget = null;
        this.canvas.classList.remove("dragging");
      };
      this.canvas.addEventListener("pointerup", endDrag);
      this.canvas.addEventListener("pointercancel", endDrag);
      this.canvas.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.1 : 0.91;
          this.renderer.scale = Math.max(38, Math.min(200, this.renderer.scale * factor));
        },
        { passive: false }
      );
    }
    bindKeyboard() {
      window.addEventListener("keydown", (e) => {
        if (e.target instanceof HTMLInputElement) return;
        if (this.screen === "title" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.startBench();
          return;
        }
        if (this.screen !== "playing") return;
        if (e.key === "r" || e.key === "R") {
          this.audio.playPresetSnap();
          this.setEditedMatrix(IDENTITY);
        } else if (e.key === "s" || e.key === "S") {
          if (this.editMode === "compose") this.swapOrder();
        } else if (e.key === "m" || e.key === "M") {
          this.audio.toggleMute();
          this.syncUI();
        } else if (e.key === " ") {
          e.preventDefault();
          this.audio.playOrderSwap();
          this.morphAnimT = 0;
        }
      });
    }
    syncUI() {
      this.elModeChallenges.classList.toggle("active", this.mode === "challenges");
      this.elModeSandbox.classList.toggle("active", this.mode === "sandbox");
      this.elHudLvl.textContent = `${this.challengeIdx + 1}/${CHALLENGES.length}`;
      this.elHudScore.textContent = String(this.score);
      const muted = this.audio.isMuted();
      this.elBtnMute.textContent = muted ? "MUTED" : "SFX ON";
      this.elBtnMute.classList.toggle("muted", muted);
      this.elBtnWarp.classList.toggle("active", this.warpEnabled);
      const isChallenges = this.mode === "challenges";
      this.elChallengePanel.classList.toggle("hidden-el", !isChallenges);
      this.elLegTarget.classList.toggle("hidden-el", !isChallenges);
      if (isChallenges) {
        const ch = CHALLENGES[this.challengeIdx];
        const doneTag = this.completedIds.has(ch.id) ? " \u2713" : "";
        this.elChBadge.textContent = `CHALLENGE ${ch.id} / ${CHALLENGES.length}${doneTag}`;
        this.elChTitle.textContent = ch.title;
        this.elChDesc.textContent = ch.description;
        this.elChHint.textContent = ch.hint;
        this.elMatchFill.style.width = `${this.matchAccuracy}%`;
        this.elMatchPct.textContent = `${this.matchAccuracy}%`;
      }
      this.elEditSingle.classList.toggle("active", this.editMode === "single");
      this.elEditCompose.classList.toggle("active", this.editMode === "compose");
      this.elComposeControls.classList.toggle("hidden-el", this.editMode !== "compose");
      const edited = this.getEditedMatrix();
      const eff = this.getEffectiveMatrix();
      if (this.editMode === "compose") {
        this.elTabA.className = `mat-tab ${this.activeSlot === "A" ? "active-a" : ""}`;
        this.elTabB.className = `mat-tab ${this.activeSlot === "B" ? "active-b" : ""}`;
        this.elOrderLabel.textContent = this.composeOrder === "AB" ? "A \xB7 B" : "B \xB7 A";
        this.elProductEq.textContent = `M=${this.composeOrder === "AB" ? "A\xB7B" : "B\xB7A"}=[${fmtNum(eff.a, 1)},${fmtNum(eff.b, 1)}; ${fmtNum(eff.c, 1)},${fmtNum(eff.d, 1)}]`;
        const commutes = matricesCommute(this.matA, this.matB);
        this.elCommuteBadge.textContent = commutes ? "AB = BA" : "AB \u2260 BA";
        this.elCommuteBadge.className = `commute-pill ${commutes ? "eq" : "neq"}`;
        this.elColILabel.textContent = `${this.activeSlot} Col 1`;
        this.elColJLabel.textContent = `${this.activeSlot} Col 2`;
      } else {
        this.elColILabel.textContent = "\xEE (a, c)";
        this.elColJLabel.textContent = "\u0135 (b, d)";
      }
      if (document.activeElement !== this.elInA) this.elInA.value = fmtNum(edited.a, 2);
      if (document.activeElement !== this.elInB) this.elInB.value = fmtNum(edited.b, 2);
      if (document.activeElement !== this.elInC) this.elInC.value = fmtNum(edited.c, 2);
      if (document.activeElement !== this.elInD) this.elInD.value = fmtNum(edited.d, 2);
      const det = detMat2(eff);
      const absDet = Math.abs(det);
      this.elDetVal.textContent = fmtNum(det, 2);
      this.elDetEq.textContent = `det(M) = (${fmtNum(eff.a, 1)})(${fmtNum(eff.d, 1)}) \u2212 (${fmtNum(eff.b, 1)})(${fmtNum(eff.c, 1)})`;
      this.elDetArea.textContent = `Area \xD7${fmtNum(absDet, 2)}`;
      if (absDet < 5e-3) {
        this.elDetVal.className = "det-big zero";
        this.elDetStatus.className = "det-status zero";
        this.elDetStatus.textContent = "SINGULAR / COLLAPSED (det = 0)";
        this.elDetExplain.textContent = "Space collapses to a 1D line or point \u2014 area shrinks to 0\xD7.";
      } else if (det < 0) {
        this.elDetVal.className = "det-big neg";
        this.elDetStatus.className = "det-status neg";
        this.elDetStatus.textContent = "ORIENTATION FLIPPED (det < 0)";
        this.elDetExplain.textContent = `Mirrored! Unit square flips and scales area by ${fmtNum(absDet, 2)}\xD7.`;
      } else {
        this.elDetVal.className = "det-big";
        this.elDetStatus.className = "det-status";
        this.elDetStatus.textContent = "PRESERVES ORIENTATION";
        this.elDetExplain.textContent = `Unit square area scales by exactly |det(M)| = ${fmtNum(absDet, 2)}\xD7.`;
      }
      this.syncWindowState();
    }
    stepSimulation(dt) {
      this.time += dt;
      if (this.screen === "title") {
        const phase = this.time * 0.55;
        const s = 1.25 + 0.35 * Math.sin(phase);
        const ang = Math.sin(phase * 0.7) * 0.48;
        const sh = Math.sin(phase * 1.1) * 0.45;
        const c = Math.cos(ang);
        const sn = Math.sin(ang);
        this.displayM = {
          a: s * c,
          b: -s * sn + sh,
          c: s * sn,
          d: s * c
        };
      } else {
        const targetEff = this.getEffectiveMatrix();
        if (this.morphAnimT >= 0) {
          this.morphAnimT += dt * 1.15;
          const clamped = Math.min(1, this.morphAnimT);
          const ease = clamped * clamped * (3 - 2 * clamped);
          this.displayM = lerpMat2(IDENTITY, targetEff, ease);
          if (clamped >= 1) {
            this.morphAnimT = -1;
          }
        } else {
          const blend = 1 - Math.exp(-dt * 14);
          this.displayM = lerpMat2(this.displayM, targetEff, blend);
        }
      }
      if (this.compileFlash > 0) {
        this.compileFlash = Math.max(0, this.compileFlash - dt * 1.6);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 1 - dt * 2.5;
        p.vy *= 1 - dt * 2.5;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }
    renderFrame() {
      const targetM = this.screen === "playing" && this.mode === "challenges" ? CHALLENGES[this.challengeIdx].target : null;
      this.renderer.render({
        matrix: this.displayM,
        targetMatrix: targetM,
        time: this.time,
        warpEnabled: this.warpEnabled,
        compileFlash: this.compileFlash,
        particles: this.particles,
        dragTarget: this.dragTarget === "i" || this.dragTarget === "j" ? this.dragTarget : null,
        hoverTarget: this.hoverTarget
      });
    }
    loop = (now) => {
      const dt = Math.min(0.05, Math.max(1e-3, (now - this.lastRafTime) / 1e3));
      this.lastRafTime = now;
      if (!this.paused) {
        this.stepSimulation(dt);
      }
      this.renderFrame();
      requestAnimationFrame(this.loop);
    };
    syncWindowState() {
      if (!window.game) return;
      const eff = this.getEffectiveMatrix();
      window.game.state = {
        screen: this.screen,
        mode: this.mode,
        editMode: this.editMode,
        composeOrder: this.composeOrder,
        score: this.score,
        lives: 3,
        challengeIndex: this.challengeIdx,
        completedCount: this.completedIds.size,
        matchAccuracy: this.matchAccuracy,
        determinant: roundClean(detMat2(eff)),
        matrix: cloneMat2(eff),
        player: { x: eff.a, y: eff.c }
      };
    }
    exposeWindowHandle() {
      window.game = {
        state: {
          screen: this.screen,
          mode: this.mode,
          editMode: this.editMode,
          composeOrder: this.composeOrder,
          score: this.score,
          lives: 3,
          challengeIndex: this.challengeIdx,
          completedCount: this.completedIds.size,
          matchAccuracy: this.matchAccuracy,
          determinant: 1,
          matrix: cloneMat2(IDENTITY),
          player: { x: 1, y: 0 }
        },
        sim: (seconds) => {
          const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            this.stepSimulation(dt);
          }
          this.renderFrame();
          this.syncWindowState();
        },
        pause: () => {
          this.paused = true;
        },
        resume: () => {
          this.paused = false;
        },
        setMatrix: (m) => {
          this.setEditedMatrix(m);
        },
        swapOrder: () => {
          this.swapOrder();
        },
        startBench: () => {
          this.startBench();
        }
      };
    }
  };
  void document.fonts.ready.then(() => {
    new MatrixShaderBenchApp();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvY2hhbGxlbmdlcy50cyIsICIuLi9zcmMvbWF0aC50cyIsICIuLi9zcmMvcmVuZGVyZXIudHMiLCAiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgdHlwZSBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcblxuZXhwb3J0IGNsYXNzIFN0dWRpb0F1ZGlvIHtcbiAgcHJpdmF0ZSBtZ3I6IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5tZ3IgPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAuMjgsXG4gICAgICBzZnhWb2x1bWU6IDAuNjUsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ21hdHJpeF9zaGFkZXJfYmVuY2hfbXV0ZWQnLFxuICAgICAgZGVmYXVsdFNmeE1pbkdhcE1zOiAzNSxcbiAgICB9KTtcbiAgfVxuXG4gIGFzeW5jIHByZWxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5sb2FkZWQgPSB0cnVlO1xuICAgIGF3YWl0IHRoaXMubWdyLmxvYWQoeyBiZ206ICdhc3NldHMvYXVkaW8vYmdtX3N0dWRpby5tcDMnIH0pO1xuICB9XG5cbiAgdW5sb2NrQW5kU3RhcnRCZ20oKTogdm9pZCB7XG4gICAgdm9pZCB0aGlzLm1nci51bmxvY2soKS50aGVuKCgpID0+IHtcbiAgICAgIGlmICghdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICAgIHZvaWQgdGhpcy5wcmVsb2FkKCkudGhlbigoKSA9PiB7XG4gICAgICAgICAgdGhpcy5tZ3IucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMjgsIGZhZGVNczogNjAwIH0pO1xuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMubWdyLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgY29uc3QgbmV4dCA9IHRoaXMubWdyLnRvZ2dsZU11dGUoKTtcbiAgICBpZiAoIW5leHQgJiYgIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIH1cbiAgICByZXR1cm4gbmV4dDtcbiAgfVxuXG4gIHBsYXlDbGljaygpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1nci5jb250ZXh0O1xuICAgIGNvbnN0IG91dCA9IHRoaXMubWdyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIW91dCB8fCB0aGlzLm1nci5pc011dGVkKCkpIHJldHVybjtcblxuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3RyaWFuZ2xlJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDY4MCwgbm93KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMzIwLCBub3cgKyAwLjA0NSk7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIG5vdyk7XG4gICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMTgsIG5vdyArIDAuMDA2KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIG5vdyArIDAuMDU1KTtcblxuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydChub3cpO1xuICAgIG9zYy5zdG9wKG5vdyArIDAuMDYpO1xuICB9XG5cbiAgcGxheUVkaXRUaWNrKHZhbDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tZ3IuY29udGV4dDtcbiAgICBjb25zdCBvdXQgPSB0aGlzLm1nci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFvdXQgfHwgdGhpcy5tZ3IuaXNNdXRlZCgpKSByZXR1cm47XG5cbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWF4KC00LCBNYXRoLm1pbig0LCB2YWwpKTtcbiAgICBjb25zdCBmcmVxID0gMzYwICsgKGNsYW1wZWQgKyA0KSAqIDU1O1xuXG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGZyZXEsIG5vdyk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKGZyZXEgKiAxLjEyLCBub3cgKyAwLjA0KTtcblxuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgbm93KTtcbiAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4xNCwgbm93ICsgMC4wMDUpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAwMSwgbm93ICsgMC4wNTUpO1xuXG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgb3NjLnN0b3Aobm93ICsgMC4wNik7XG4gIH1cblxuICBwbGF5UHJlc2V0U25hcCgpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1nci5jb250ZXh0O1xuICAgIGNvbnN0IG91dCA9IHRoaXMubWdyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIW91dCB8fCB0aGlzLm1nci5pc011dGVkKCkpIHJldHVybjtcblxuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBub3RlcyA9IFs0NDAsIDY1OS4yNV07XG4gICAgbm90ZXMuZm9yRWFjaCgoZnJlcSwgaWR4KSA9PiB7XG4gICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBvc2MudHlwZSA9ICd0cmlhbmdsZSc7XG4gICAgICBjb25zdCB0MCA9IG5vdyArIGlkeCAqIDAuMDQ7XG4gICAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGZyZXEsIHQwKTtcbiAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgdDApO1xuICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMTYsIHQwICsgMC4wMDgpO1xuICAgICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDAxLCB0MCArIDAuMTIpO1xuICAgICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICAgIG9zYy5zdGFydCh0MCk7XG4gICAgICBvc2Muc3RvcCh0MCArIDAuMTMpO1xuICAgIH0pO1xuICB9XG5cbiAgcGxheU9yZGVyU3dhcCgpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1nci5jb250ZXh0O1xuICAgIGNvbnN0IG91dCA9IHRoaXMubWdyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIW91dCB8fCB0aGlzLm1nci5pc011dGVkKCkpIHJldHVybjtcblxuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAvLyBGaWx0ZXJlZCBzeW50aCBzd2VlcCB3aG9vc2ggZm9yIEFCIDwtPiBCQSBzd2FwXG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBmaWx0ZXIgPSBjdHguY3JlYXRlQmlxdWFkRmlsdGVyKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG5cbiAgICBvc2MudHlwZSA9ICdzYXd0b290aCc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgyMjAsIG5vdyk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDU4MCwgbm93ICsgMC4xNCk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDM0MCwgbm93ICsgMC4yNik7XG5cbiAgICBmaWx0ZXIudHlwZSA9ICdiYW5kcGFzcyc7XG4gICAgZmlsdGVyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg0MjAsIG5vdyk7XG4gICAgZmlsdGVyLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDE4MDAsIG5vdyArIDAuMTMpO1xuICAgIGZpbHRlci5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSg2MDAsIG5vdyArIDAuMjYpO1xuICAgIGZpbHRlci5RLnZhbHVlID0gMy4yO1xuXG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCBub3cpO1xuICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjIyLCBub3cgKyAwLjA1KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIG5vdyArIDAuMjgpO1xuXG4gICAgb3NjLmNvbm5lY3QoZmlsdGVyKTtcbiAgICBmaWx0ZXIuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQobm93KTtcbiAgICBvc2Muc3RvcChub3cgKyAwLjMpO1xuICB9XG5cbiAgcGxheUNvbXBpbGVTdWNjZXNzKCk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMubWdyLmNvbnRleHQ7XG4gICAgY29uc3Qgb3V0ID0gdGhpcy5tZ3Iuc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhb3V0IHx8IHRoaXMubWdyLmlzTXV0ZWQoKSkgcmV0dXJuO1xuXG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIC8vIEJyaWdodCBDbWFqOSBjb21waWxlIGNoaW1lIGFycGVnZ2lvXG4gICAgY29uc3QgZnJlcXMgPSBbNTIzLjI1LCA2NTkuMjUsIDc4My45OSwgOTg3Ljc3LCAxMTc0LjY2XTtcbiAgICBmcmVxcy5mb3JFYWNoKChmLCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IHQwID0gbm93ICsgaWR4ICogMC4wNTU7XG4gICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBvc2MudHlwZSA9IGlkeCAlIDIgPT09IDAgPyAndHJpYW5nbGUnIDogJ3NpbmUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmLCB0MCk7XG5cbiAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgdDApO1xuICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMiwgdDAgKyAwLjAxMik7XG4gICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIHQwICsgMC40Mik7XG5cbiAgICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgICBvc2Muc3RhcnQodDApO1xuICAgICAgb3NjLnN0b3AodDAgKyAwLjQ0KTtcbiAgICB9KTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgQ2hhbGxlbmdlRGVmIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBDSEFMTEVOR0VTOiBDaGFsbGVuZ2VEZWZbXSA9IFtcbiAge1xuICAgIGlkOiAxLFxuICAgIHRpdGxlOiAnUGl4ZWwgU2NhbGUnLFxuICAgIGRlc2NyaXB0aW9uOiAnU3RyZXRjaCB0aGUgc3ByaXRlIDJcdTAwRDcgd2lkZXIgYW5kIDEuNVx1MDBENyB0YWxsZXIgdG8gZml0IHRoZSBnbG93aW5nIHRhcmdldCBib3guJyxcbiAgICBoaW50OiAnU2V0IGRpYWdvbmFsIGVudHJpZXMgYSA9IDIgYW5kIGQgPSAxLjUsIGtlZXBpbmcgYiA9IDAgYW5kIGMgPSAwLiBOb3RpY2UgZGV0KE0pID0gMy4wMC4nLFxuICAgIHRhcmdldDogeyBhOiAyLCBiOiAwLCBjOiAwLCBkOiAxLjUgfSxcbiAgICBlZGl0TW9kZTogJ3NpbmdsZScsXG4gICAgaW5pdGlhbE06IHsgYTogMSwgYjogMCwgYzogMCwgZDogMSB9LFxuICAgIHRvbGVyYW5jZTogMC4xMixcbiAgICBwb2ludHM6IDEwMCxcbiAgfSxcbiAge1xuICAgIGlkOiAyLFxuICAgIHRpdGxlOiAnUXVhcnRlciBUdXJuICg5MFx1MDBCMCBDQ1cpJyxcbiAgICBkZXNjcmlwdGlvbjogJ1JvdGF0ZSB0aGUgc3ByaXRlIDkwXHUwMEIwIGNvdW50ZXItY2xvY2t3aXNlIHdpdGhvdXQgY2hhbmdpbmcgaXRzIGFyZWEuJyxcbiAgICBoaW50OiAnU2VuZCBcdTAwRUUgdG8gKDAsIDEpIGFuZCBcdTAxMzUgdG8gKC0xLCAwKSwgb3IgdGFwIHRoZSBSb3QgOTBcdTAwQjAgcHJlc2V0LiBOb3RpY2UgZGV0KE0pID0gMS4wMCEnLFxuICAgIHRhcmdldDogeyBhOiAwLCBiOiAtMSwgYzogMSwgZDogMCB9LFxuICAgIGVkaXRNb2RlOiAnc2luZ2xlJyxcbiAgICBpbml0aWFsTTogeyBhOiAxLCBiOiAwLCBjOiAwLCBkOiAxIH0sXG4gICAgdG9sZXJhbmNlOiAwLjEyLFxuICAgIHBvaW50czogMTUwLFxuICB9LFxuICB7XG4gICAgaWQ6IDMsXG4gICAgdGl0bGU6ICdTcGVlZCBMZWFuIChTaGVhciBYKScsXG4gICAgZGVzY3JpcHRpb246ICdTbGFudCB0aGUgc3ByaXRlIGhvcml6b250YWxseSB3aGlsZSBrZWVwaW5nIGl0cyBiYXNlIGFuZCBhcmVhIHVuY2hhbmdlZC4nLFxuICAgIGhpbnQ6ICdLZWVwIFx1MDBFRSA9ICgxLCAwKSBhbmQgdGlsdCBcdTAxMzUgdG8gKDEsIDEpLiBBcmVhIHN0YXlzIDEuMDBcdTAwRDcgYmVjYXVzZSBkZXQoTSkgPSAxIScsXG4gICAgdGFyZ2V0OiB7IGE6IDEsIGI6IDEsIGM6IDAsIGQ6IDEgfSxcbiAgICBlZGl0TW9kZTogJ3NpbmdsZScsXG4gICAgaW5pdGlhbE06IHsgYTogMSwgYjogMCwgYzogMCwgZDogMSB9LFxuICAgIHRvbGVyYW5jZTogMC4xMixcbiAgICBwb2ludHM6IDE1MCxcbiAgfSxcbiAge1xuICAgIGlkOiA0LFxuICAgIHRpdGxlOiAnTWlycm9yIFNoYWRlciAoZGV0IDwgMCknLFxuICAgIGRlc2NyaXB0aW9uOiAnRmxpcCB0aGUgc3ByaXRlIGhvcml6b250YWxseSBhY3Jvc3MgdGhlIFktYXhpcyBzbyB0aGUgc3R5bHVzIHBvaW50cyByaWdodC4nLFxuICAgIGhpbnQ6ICdOZWdhdGUgXHUwMEVFIHRvICgtMSwgMCkgd2hpbGUga2VlcGluZyBcdTAxMzUgPSAoMCwgMSkuIE5lZ2F0aXZlIGRldGVybWluYW50IGZsaXBzIG9yaWVudGF0aW9uIScsXG4gICAgdGFyZ2V0OiB7IGE6IC0xLCBiOiAwLCBjOiAwLCBkOiAxIH0sXG4gICAgZWRpdE1vZGU6ICdzaW5nbGUnLFxuICAgIGluaXRpYWxNOiB7IGE6IDEsIGI6IDAsIGM6IDAsIGQ6IDEgfSxcbiAgICB0b2xlcmFuY2U6IDAuMTIsXG4gICAgcG9pbnRzOiAyMDAsXG4gIH0sXG4gIHtcbiAgICBpZDogNSxcbiAgICB0aXRsZTogJ09yZGVyIE1hdHRlcnMhIChBQiBcdTIyNjAgQkEpJyxcbiAgICBkZXNjcmlwdGlvbjogJ0Egc2NhbGVzICgyLCAwLjUpIGFuZCBCIHJvdGF0ZXMgOTBcdTAwQjAuIFJpZ2h0IG5vdyBCXHUwMEI3QSBtaXNzZXNcdTIwMTRzd2FwIHRoZSBtdWx0aXBsaWNhdGlvbiBvcmRlciEnLFxuICAgIGhpbnQ6ICdDbGljayBcIlNXQVBcIiB0byBzd2l0Y2ggZnJvbSBCXHUwMEI3QSB0byBBXHUwMEI3Qi4gU2NhbGluZyBhZnRlciByb3RhdGlvbiBnaXZlcyBhIHRvdGFsbHkgZGlmZmVyZW50IHNoYXBlIScsXG4gICAgdGFyZ2V0OiB7IGE6IDAsIGI6IC0yLCBjOiAwLjUsIGQ6IDAgfSxcbiAgICBlZGl0TW9kZTogJ2NvbXBvc2UnLFxuICAgIGluaXRpYWxBOiB7IGE6IDIsIGI6IDAsIGM6IDAsIGQ6IDAuNSB9LFxuICAgIGluaXRpYWxCOiB7IGE6IDAsIGI6IC0xLCBjOiAxLCBkOiAwIH0sXG4gICAgaW5pdGlhbE9yZGVyOiAnQkEnLFxuICAgIHRvbGVyYW5jZTogMC4xMixcbiAgICBwb2ludHM6IDI1MCxcbiAgfSxcbiAge1xuICAgIGlkOiA2LFxuICAgIHRpdGxlOiAnRGlhZ29uYWwgWm9vbScsXG4gICAgZGVzY3JpcHRpb246ICdSb3RhdGUgNDVcdTAwQjAgYW5kIHNjYWxlIGJ5IFx1MjIxQTIgc28gdGhlIGJhc2lzIHZlY3RvcnMgbGFuZCBvbiBpbnRlZ2VyIGdyaWQgY29ybmVycy4nLFxuICAgIGhpbnQ6ICdQdXQgXHUwMEVFIGF0ICgxLCAxKSBhbmQgXHUwMTM1IGF0ICgtMSwgMSkuIFRoZSB1bml0IHNxdWFyZSBkb3VibGVzIGluIGFyZWE6IGRldChNKSA9IDIuMDAuJyxcbiAgICB0YXJnZXQ6IHsgYTogMSwgYjogLTEsIGM6IDEsIGQ6IDEgfSxcbiAgICBlZGl0TW9kZTogJ3NpbmdsZScsXG4gICAgaW5pdGlhbE06IHsgYTogMSwgYjogMCwgYzogMCwgZDogMSB9LFxuICAgIHRvbGVyYW5jZTogMC4xMixcbiAgICBwb2ludHM6IDI1MCxcbiAgfSxcbiAge1xuICAgIGlkOiA3LFxuICAgIHRpdGxlOiAnU2hlYXIgdnMuIFJvdGF0ZSAoQUIgXHUyMjYwIEJBKScsXG4gICAgZGVzY3JpcHRpb246ICdDb21wb3NlIEEgPSBSb3QgOTBcdTAwQjAgYW5kIEIgPSBTaGVhciBYIGluIHRoZSByaWdodCBvcmRlciB0byBoaXQgdGhlIHRpbHRlZCB0YXJnZXQuJyxcbiAgICBoaW50OiAnU3dhcCBmcm9tIEJcdTAwQjdBIHRvIEFcdTAwQjdCIChhcHBseSBTaGVhciBYIGZpcnN0LCB0aGVuIFJvdGF0ZSA5MFx1MDBCMCk6IE0gPSBbWzAsIC0xXSwgWzEsIDFdXS4nLFxuICAgIHRhcmdldDogeyBhOiAwLCBiOiAtMSwgYzogMSwgZDogMSB9LFxuICAgIGVkaXRNb2RlOiAnY29tcG9zZScsXG4gICAgaW5pdGlhbEE6IHsgYTogMCwgYjogLTEsIGM6IDEsIGQ6IDAgfSxcbiAgICBpbml0aWFsQjogeyBhOiAxLCBiOiAxLCBjOiAwLCBkOiAxIH0sXG4gICAgaW5pdGlhbE9yZGVyOiAnQkEnLFxuICAgIHRvbGVyYW5jZTogMC4xMixcbiAgICBwb2ludHM6IDMwMCxcbiAgfSxcbiAge1xuICAgIGlkOiA4LFxuICAgIHRpdGxlOiAnU2hhZG93IENvbGxhcHNlIChkZXQgPSAwKScsXG4gICAgZGVzY3JpcHRpb246ICdDb2xsYXBzZSAyRCBzcGFjZSBvbnRvIHRoZSBkaWFnb25hbCBsaW5lIHkgPSB4IGJ5IG1ha2luZyBcdTAwRUUgYW5kIFx1MDEzNSBpZGVudGljYWwuJyxcbiAgICBoaW50OiAnU2V0IGJvdGggXHUwMEVFID0gKDEsIDEpIGFuZCBcdTAxMzUgPSAoMSwgMSkuIFdoZW4gY29sdW1ucyBhcmUgZGVwZW5kZW50LCBkZXQoTSkgPSAwIGFuZCBhcmVhIHZhbmlzaGVzIScsXG4gICAgdGFyZ2V0OiB7IGE6IDEsIGI6IDEsIGM6IDEsIGQ6IDEgfSxcbiAgICBlZGl0TW9kZTogJ3NpbmdsZScsXG4gICAgaW5pdGlhbE06IHsgYTogMSwgYjogMCwgYzogMCwgZDogMSB9LFxuICAgIHRvbGVyYW5jZTogMC4xMixcbiAgICBwb2ludHM6IDM1MCxcbiAgfSxcbl07XG4iLCAiaW1wb3J0IHR5cGUgeyBNYXQyIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBJREVOVElUWTogTWF0MiA9IHsgYTogMSwgYjogMCwgYzogMCwgZDogMSB9O1xuXG5leHBvcnQgZnVuY3Rpb24gY2xvbmVNYXQyKG06IE1hdDIpOiBNYXQyIHtcbiAgcmV0dXJuIHsgYTogbS5hLCBiOiBtLmIsIGM6IG0uYywgZDogbS5kIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBtdWxNYXQyKGxoczogTWF0MiwgcmhzOiBNYXQyKTogTWF0MiB7XG4gIHJldHVybiB7XG4gICAgYTogcm91bmRDbGVhbihsaHMuYSAqIHJocy5hICsgbGhzLmIgKiByaHMuYyksXG4gICAgYjogcm91bmRDbGVhbihsaHMuYSAqIHJocy5iICsgbGhzLmIgKiByaHMuZCksXG4gICAgYzogcm91bmRDbGVhbihsaHMuYyAqIHJocy5hICsgbGhzLmQgKiByaHMuYyksXG4gICAgZDogcm91bmRDbGVhbihsaHMuYyAqIHJocy5iICsgbGhzLmQgKiByaHMuZCksXG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkZXRNYXQyKG06IE1hdDIpOiBudW1iZXIge1xuICByZXR1cm4gbS5hICogbS5kIC0gbS5iICogbS5jO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbGVycE1hdDIoZnJvbTogTWF0MiwgdG86IE1hdDIsIHQ6IG51bWJlcik6IE1hdDIge1xuICByZXR1cm4ge1xuICAgIGE6IGZyb20uYSArICh0by5hIC0gZnJvbS5hKSAqIHQsXG4gICAgYjogZnJvbS5iICsgKHRvLmIgLSBmcm9tLmIpICogdCxcbiAgICBjOiBmcm9tLmMgKyAodG8uYyAtIGZyb20uYykgKiB0LFxuICAgIGQ6IGZyb20uZCArICh0by5kIC0gZnJvbS5kKSAqIHQsXG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBtYXQyRGlzdGFuY2UobTE6IE1hdDIsIG0yOiBNYXQyKTogbnVtYmVyIHtcbiAgY29uc3QgZGEgPSBtMS5hIC0gbTIuYTtcbiAgY29uc3QgZGIgPSBtMS5iIC0gbTIuYjtcbiAgY29uc3QgZGMgPSBtMS5jIC0gbTIuYztcbiAgY29uc3QgZGQgPSBtMS5kIC0gbTIuZDtcbiAgcmV0dXJuIE1hdGguc3FydChkYSAqIGRhICsgZGIgKiBkYiArIGRjICogZGMgKyBkZCAqIGRkKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG1hdHJpY2VzQ29tbXV0ZShhOiBNYXQyLCBiOiBNYXQyLCBlcHMgPSAwLjAyKTogYm9vbGVhbiB7XG4gIGNvbnN0IGFiID0gbXVsTWF0MihhLCBiKTtcbiAgY29uc3QgYmEgPSBtdWxNYXQyKGIsIGEpO1xuICByZXR1cm4gbWF0MkRpc3RhbmNlKGFiLCBiYSkgPD0gZXBzO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdHJhbnNmb3JtUG9pbnQobTogTWF0MiwgeDogbnVtYmVyLCB5OiBudW1iZXIpOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0ge1xuICByZXR1cm4ge1xuICAgIHg6IG0uYSAqIHggKyBtLmIgKiB5LFxuICAgIHk6IG0uYyAqIHggKyBtLmQgKiB5LFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY2xhbXBFbnRyeSh2OiBudW1iZXIpOiBudW1iZXIge1xuICBpZiAoIU51bWJlci5pc0Zpbml0ZSh2KSkgcmV0dXJuIDA7XG4gIHJldHVybiBNYXRoLm1heCgtNCwgTWF0aC5taW4oNCwgdikpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcm91bmRDbGVhbih2OiBudW1iZXIpOiBudW1iZXIge1xuICBjb25zdCByID0gTWF0aC5yb3VuZCh2ICogMTAwMCkgLyAxMDAwO1xuICByZXR1cm4gT2JqZWN0LmlzKHIsIC0wKSA/IDAgOiByO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm10TnVtKHY6IG51bWJlciwgZGVjaW1hbHMgPSAyKTogc3RyaW5nIHtcbiAgY29uc3QgY2xlYW4gPSBNYXRoLmFicyh2KSA8IDAuMDAwNSA/IDAgOiB2O1xuICBjb25zdCBzID0gY2xlYW4udG9GaXhlZChkZWNpbWFscyk7XG4gIHJldHVybiBzLnJlcGxhY2UoL1xcLjAwJC8sICcnKS5yZXBsYWNlKC8oXFwuXFxkKTAkLywgJyQxJyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwcmVzZXRNYXRyaXgobmFtZTogc3RyaW5nKTogTWF0MiB7XG4gIHN3aXRjaCAobmFtZSkge1xuICAgIGNhc2UgJ3NjYWxlMic6XG4gICAgICByZXR1cm4geyBhOiAyLCBiOiAwLCBjOiAwLCBkOiAyIH07XG4gICAgY2FzZSAncm90OTAnOlxuICAgICAgcmV0dXJuIHsgYTogMCwgYjogLTEsIGM6IDEsIGQ6IDAgfTtcbiAgICBjYXNlICdyb3Q0NSc6XG4gICAgICByZXR1cm4geyBhOiAwLjcxLCBiOiAtMC43MSwgYzogMC43MSwgZDogMC43MSB9O1xuICAgIGNhc2UgJ3NoZWFyWCc6XG4gICAgICByZXR1cm4geyBhOiAxLCBiOiAxLCBjOiAwLCBkOiAxIH07XG4gICAgY2FzZSAncmVmbGVjdFknOlxuICAgICAgcmV0dXJuIHsgYTogLTEsIGI6IDAsIGM6IDAsIGQ6IDEgfTtcbiAgICBjYXNlICdpZGVudGl0eSc6XG4gICAgZGVmYXVsdDpcbiAgICAgIHJldHVybiBjbG9uZU1hdDIoSURFTlRJVFkpO1xuICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB3YXJwTWFnbml0dWRlKG06IE1hdDIpOiBudW1iZXIge1xuICAvLyBNZWFzdXJlIGhvdyBzdHJvbmdseSBiYXNpcyB2ZWN0b3JzIGFyZSBzdHJldGNoZWQgb3Igc2hlYXJlZCBmcm9tIGlkZW50aXR5XG4gIHJldHVybiBtYXQyRGlzdGFuY2UobSwgSURFTlRJVFkpO1xufVxuIiwgImltcG9ydCB7IGRldE1hdDIsIGZtdE51bSwgdHJhbnNmb3JtUG9pbnQsIHdhcnBNYWduaXR1ZGUgfSBmcm9tICcuL21hdGgnO1xuaW1wb3J0IHR5cGUgeyBNYXQyLCBQYXJ0aWNsZSB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJlbmRlck9wdGlvbnMge1xuICBtYXRyaXg6IE1hdDI7XG4gIHRhcmdldE1hdHJpeDogTWF0MiB8IG51bGw7XG4gIHRpbWU6IG51bWJlcjtcbiAgd2FycEVuYWJsZWQ6IGJvb2xlYW47XG4gIGNvbXBpbGVGbGFzaDogbnVtYmVyO1xuICBwYXJ0aWNsZXM6IFBhcnRpY2xlW107XG4gIGRyYWdUYXJnZXQ6ICdpJyB8ICdqJyB8IG51bGw7XG4gIGhvdmVyVGFyZ2V0OiAnaScgfCAnaicgfCBudWxsO1xufVxuXG5leHBvcnQgY2xhc3MgQmVuY2hSZW5kZXJlciB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSBzcHJpdGVTaGVldDogSFRNTEltYWdlRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNwcml0ZVJlYWR5ID0gZmFsc2U7XG5cbiAgcHVibGljIHdpZHRoID0gODAwO1xuICBwdWJsaWMgaGVpZ2h0ID0gNjAwO1xuICBwdWJsaWMgc2NhbGUgPSA5NjsgLy8gcGl4ZWxzIHBlciBtYXRoIHVuaXRcbiAgcHVibGljIHBhblggPSAwOyAvLyBzY3JlZW4tc3BhY2Ugb2Zmc2V0IGZyb20gY2VudGVyXG4gIHB1YmxpYyBwYW5ZID0gMDtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCFjdHgpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcignQ291bGQgbm90IGluaXRpYWxpemUgMkQgY29udGV4dCcpO1xuICAgIH1cbiAgICB0aGlzLmN0eCA9IGN0eDtcbiAgfVxuXG4gIHNldFNwcml0ZVNoZWV0KGltZzogSFRNTEltYWdlRWxlbWVudCk6IHZvaWQge1xuICAgIHRoaXMuc3ByaXRlU2hlZXQgPSBpbWc7XG4gICAgdGhpcy5zcHJpdGVSZWFkeSA9IGltZy5jb21wbGV0ZSAmJiBpbWcubmF0dXJhbFdpZHRoID4gMDtcbiAgfVxuXG4gIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgY29uc3QgdyA9IE1hdGgubWF4KDEsIE1hdGguZmxvb3IocmVjdC53aWR0aCkpO1xuICAgIGNvbnN0IGggPSBNYXRoLm1heCgxLCBNYXRoLmZsb29yKHJlY3QuaGVpZ2h0KSk7XG4gICAgaWYgKHRoaXMuY2FudmFzLndpZHRoICE9PSBNYXRoLmZsb29yKHcgKiBkcHIpIHx8IHRoaXMuY2FudmFzLmhlaWdodCAhPT0gTWF0aC5mbG9vcihoICogZHByKSkge1xuICAgICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLmZsb29yKHcgKiBkcHIpO1xuICAgICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5mbG9vcihoICogZHByKTtcbiAgICB9XG4gICAgdGhpcy53aWR0aCA9IHc7XG4gICAgdGhpcy5oZWlnaHQgPSBoO1xuICAgIHRoaXMuY3R4LnNldFRyYW5zZm9ybShkcHIsIDAsIDAsIGRwciwgMCwgMCk7XG4gICAgLy8gS2VlcCBhIHBsZWFzYW50IGRlZmF1bHQgdW5pdCBzY2FsZSByZWxhdGl2ZSB0byB2aWV3cG9ydCBzaXplIGlmIG5vdCBtYW51YWxseSB6b29tZWRcbiAgICBpZiAodGhpcy5zY2FsZSA8PSAwKSB7XG4gICAgICB0aGlzLnJlc2V0VmlldygpO1xuICAgIH1cbiAgfVxuXG4gIHJlc2V0VmlldygpOiB2b2lkIHtcbiAgICBjb25zdCBtaW5EaW0gPSBNYXRoLm1pbih0aGlzLndpZHRoLCB0aGlzLmhlaWdodCk7XG4gICAgdGhpcy5zY2FsZSA9IE1hdGgubWF4KDUyLCBNYXRoLm1pbigxMTIsIG1pbkRpbSAqIDAuMTcpKTtcbiAgICB0aGlzLnBhblggPSAwO1xuICAgIHRoaXMucGFuWSA9IDA7XG4gIH1cblxuICBnZXRPcmlnaW4oKTogeyBjeDogbnVtYmVyOyBjeTogbnVtYmVyIH0ge1xuICAgIHJldHVybiB7XG4gICAgICBjeDogdGhpcy53aWR0aCAqIDAuNSArIHRoaXMucGFuWCxcbiAgICAgIGN5OiB0aGlzLmhlaWdodCAqIDAuNTIgKyB0aGlzLnBhblksXG4gICAgfTtcbiAgfVxuXG4gIG1hdGhUb1NjcmVlbih4OiBudW1iZXIsIHk6IG51bWJlcik6IHsgc3g6IG51bWJlcjsgc3k6IG51bWJlciB9IHtcbiAgICBjb25zdCB7IGN4LCBjeSB9ID0gdGhpcy5nZXRPcmlnaW4oKTtcbiAgICByZXR1cm4ge1xuICAgICAgc3g6IGN4ICsgeCAqIHRoaXMuc2NhbGUsXG4gICAgICBzeTogY3kgLSB5ICogdGhpcy5zY2FsZSxcbiAgICB9O1xuICB9XG5cbiAgc2NyZWVuVG9NYXRoKHN4OiBudW1iZXIsIHN5OiBudW1iZXIpOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0ge1xuICAgIGNvbnN0IHsgY3gsIGN5IH0gPSB0aGlzLmdldE9yaWdpbigpO1xuICAgIHJldHVybiB7XG4gICAgICB4OiAoc3ggLSBjeCkgLyB0aGlzLnNjYWxlLFxuICAgICAgeTogKGN5IC0gc3kpIC8gdGhpcy5zY2FsZSxcbiAgICB9O1xuICB9XG5cbiAgaGl0VGVzdEJhc2lzSGFuZGxlKHN4OiBudW1iZXIsIHN5OiBudW1iZXIsIG06IE1hdDIpOiAnaScgfCAnaicgfCBudWxsIHtcbiAgICBjb25zdCBoaXRSYWRpdXMgPSAyNDtcbiAgICBjb25zdCBpVGlwID0gdGhpcy5tYXRoVG9TY3JlZW4obS5hLCBtLmMpO1xuICAgIGNvbnN0IGpUaXAgPSB0aGlzLm1hdGhUb1NjcmVlbihtLmIsIG0uZCk7XG4gICAgY29uc3QgZGkgPSBNYXRoLmh5cG90KHN4IC0gaVRpcC5zeCwgc3kgLSBpVGlwLnN5KTtcbiAgICBjb25zdCBkaiA9IE1hdGguaHlwb3Qoc3ggLSBqVGlwLnN4LCBzeSAtIGpUaXAuc3kpO1xuICAgIGlmIChkaSA8PSBoaXRSYWRpdXMgJiYgZGkgPD0gZGopIHJldHVybiAnaSc7XG4gICAgaWYgKGRqIDw9IGhpdFJhZGl1cykgcmV0dXJuICdqJztcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIHJlbmRlcihvcHRzOiBSZW5kZXJPcHRpb25zKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgeyB3aWR0aCwgaGVpZ2h0IH0gPSB0aGlzO1xuICAgIGNvbnN0IHsgbWF0cml4LCB0YXJnZXRNYXRyaXgsIHRpbWUsIHdhcnBFbmFibGVkLCBjb21waWxlRmxhc2gsIHBhcnRpY2xlcywgZHJhZ1RhcmdldCwgaG92ZXJUYXJnZXQgfSA9IG9wdHM7XG5cbiAgICAvLyAxLiBTbGVlayBkYXJrIHNsYXRlIGJhY2tkcm9wIHdpdGggcmFkaWFsIHZpZ25ldHRlXG4gICAgY29uc3QgYmdHcmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KFxuICAgICAgd2lkdGggKiAwLjUsXG4gICAgICBoZWlnaHQgKiAwLjUsXG4gICAgICBNYXRoLm1pbih3aWR0aCwgaGVpZ2h0KSAqIDAuMDgsXG4gICAgICB3aWR0aCAqIDAuNSxcbiAgICAgIGhlaWdodCAqIDAuNSxcbiAgICAgIE1hdGgubWF4KHdpZHRoLCBoZWlnaHQpICogMC43MlxuICAgICk7XG4gICAgYmdHcmFkLmFkZENvbG9yU3RvcCgwLCAnIzEwMTkyYicpO1xuICAgIGJnR3JhZC5hZGRDb2xvclN0b3AoMSwgJyMwODBjMTUnKTtcbiAgICBjdHguZmlsbFN0eWxlID0gYmdHcmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB3aWR0aCwgaGVpZ2h0KTtcblxuICAgIC8vIDIuIEZpeGVkIHJlZmVyZW5jZSBjb29yZGluYXRlIGdyaWRcbiAgICB0aGlzLmRyYXdSZWZlcmVuY2VHcmlkKCk7XG5cbiAgICAvLyAzLiBUcmFuc2Zvcm1lZCB3YXJwZWQgY29vcmRpbmF0ZSBncmlkIHdpdGggcmlwcGxlIHdhdmVzXG4gICAgaWYgKHdhcnBFbmFibGVkKSB7XG4gICAgICB0aGlzLmRyYXdXYXJwZWRHcmlkKG1hdHJpeCwgdGltZSk7XG4gICAgfVxuXG4gICAgLy8gNC4gT3JpZ2luYWwgZGFzaGVkIHVuaXQgc3F1YXJlIFswLDFdeFswLDFdXG4gICAgdGhpcy5kcmF3VW5pdFNxdWFyZVJlZmVyZW5jZSgpO1xuXG4gICAgLy8gNS4gVGFyZ2V0IHRyYW5zZm9ybWF0aW9uIG91dGxpbmUgJiBob2xvZ3JhbSBnaG9zdCAoaWYgaW4gY2hhbGxlbmdlIG1vZGUpXG4gICAgaWYgKHRhcmdldE1hdHJpeCkge1xuICAgICAgdGhpcy5kcmF3VGFyZ2V0R2hvc3QodGFyZ2V0TWF0cml4LCB0aW1lKTtcbiAgICB9XG5cbiAgICAvLyA2LiBUcmFuc2Zvcm1lZCB1bml0IHBhcmFsbGVsb2dyYW0gKGFyZWEgPSB8ZGV0fClcbiAgICB0aGlzLmRyYXdUcmFuc2Zvcm1lZFBhcmFsbGVsb2dyYW0obWF0cml4KTtcblxuICAgIC8vIDcuIExpdmUgYW5pbWF0ZWQgbWFzY290IHNwcml0ZSB0cmFuc2Zvcm1lZCBieSBNXG4gICAgdGhpcy5kcmF3VHJhbnNmb3JtZWRTcHJpdGUobWF0cml4LCB0aW1lLCAxLjAsIGZhbHNlKTtcblxuICAgIC8vIDguIEdsb3dpbmcgYmFzaXMgdmVjdG9ycyBpLWhhdCAmIGotaGF0XG4gICAgdGhpcy5kcmF3QmFzaXNWZWN0b3IobWF0cml4LmEsIG1hdHJpeC5jLCAnIzIyZDNlZScsICdcdTAwRUUnLCBkcmFnVGFyZ2V0ID09PSAnaScgfHwgaG92ZXJUYXJnZXQgPT09ICdpJyk7XG4gICAgdGhpcy5kcmF3QmFzaXNWZWN0b3IobWF0cml4LmIsIG1hdHJpeC5kLCAnI2Y0M2Y5YicsICdcdTAxMzUnLCBkcmFnVGFyZ2V0ID09PSAnaicgfHwgaG92ZXJUYXJnZXQgPT09ICdqJyk7XG5cbiAgICAvLyA5LiBPcmlnaW4gZG90XG4gICAgY29uc3Qgb3JpZ2luID0gdGhpcy5nZXRPcmlnaW4oKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhvcmlnaW4uY3gsIG9yaWdpbi5jeSwgNC41LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjZjhmYWZjJztcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMDkwZDE2JztcbiAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIDEwLiBQYXJ0aWNsZXNcbiAgICB0aGlzLmRyYXdQYXJ0aWNsZXMocGFydGljbGVzKTtcblxuICAgIC8vIDExLiBDb21waWxlIHN1Y2Nlc3MgZmxhc2hcbiAgICBpZiAoY29tcGlsZUZsYXNoID4gMC4wMDUpIHtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYHJnYmEoMTYsIDE4NSwgMTI5LCAke2NvbXBpbGVGbGFzaCAqIDAuMjR9KWA7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgMCwgd2lkdGgsIGhlaWdodCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSg1MiwgMjExLCAxNTMsICR7Y29tcGlsZUZsYXNoICogMC44NX0pYDtcbiAgICAgIGN0eC5saW5lV2lkdGggPSA0O1xuICAgICAgY3R4LnN0cm9rZVJlY3QoMiwgMiwgd2lkdGggLSA0LCBoZWlnaHQgLSA0KTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UmVmZXJlbmNlR3JpZCgpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjb25zdCB7IHdpZHRoLCBoZWlnaHQsIHNjYWxlIH0gPSB0aGlzO1xuICAgIGNvbnN0IHsgY3gsIGN5IH0gPSB0aGlzLmdldE9yaWdpbigpO1xuXG4gICAgY29uc3QgbWluWCA9IE1hdGguZmxvb3IoLWN4IC8gc2NhbGUpIC0gMTtcbiAgICBjb25zdCBtYXhYID0gTWF0aC5jZWlsKCh3aWR0aCAtIGN4KSAvIHNjYWxlKSArIDE7XG4gICAgY29uc3QgbWluWSA9IE1hdGguZmxvb3IoKGN5IC0gaGVpZ2h0KSAvIHNjYWxlKSAtIDE7XG4gICAgY29uc3QgbWF4WSA9IE1hdGguY2VpbChjeSAvIHNjYWxlKSArIDE7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuMSknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBmb3IgKGxldCB4ID0gbWluWDsgeCA8PSBtYXhYOyB4KyspIHtcbiAgICAgIGNvbnN0IHN4ID0gTWF0aC5yb3VuZChjeCArIHggKiBzY2FsZSkgKyAwLjU7XG4gICAgICBjdHgubW92ZVRvKHN4LCAwKTtcbiAgICAgIGN0eC5saW5lVG8oc3gsIGhlaWdodCk7XG4gICAgfVxuICAgIGZvciAobGV0IHkgPSBtaW5ZOyB5IDw9IG1heFk7IHkrKykge1xuICAgICAgY29uc3Qgc3kgPSBNYXRoLnJvdW5kKGN5IC0geSAqIHNjYWxlKSArIDAuNTtcbiAgICAgIGN0eC5tb3ZlVG8oMCwgc3kpO1xuICAgICAgY3R4LmxpbmVUbyh3aWR0aCwgc3kpO1xuICAgIH1cbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBQcmltYXJ5IGF4ZXNcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjMyKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygwLCBjeSk7XG4gICAgY3R4LmxpbmVUbyh3aWR0aCwgY3kpO1xuICAgIGN0eC5tb3ZlVG8oY3gsIDApO1xuICAgIGN0eC5saW5lVG8oY3gsIGhlaWdodCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQXhpcyBpbnRlZ2VyIGxhYmVsc1xuICAgIGN0eC5mb250ID0gJzcwMCAxMXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjU4KSc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBmb3IgKGxldCB4ID0gbWluWDsgeCA8PSBtYXhYOyB4KyspIHtcbiAgICAgIGlmICh4ID09PSAwKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHN4ID0gY3ggKyB4ICogc2NhbGU7XG4gICAgICBpZiAoc3ggPiAyNCAmJiBzeCA8IHdpZHRoIC0gMjQpIHtcbiAgICAgICAgY3R4LmZpbGxUZXh0KFN0cmluZyh4KSwgc3gsIE1hdGgubWluKGhlaWdodCAtIDE4LCBNYXRoLm1heCg4LCBjeSArIDYpKSk7XG4gICAgICB9XG4gICAgfVxuICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBmb3IgKGxldCB5ID0gbWluWTsgeSA8PSBtYXhZOyB5KyspIHtcbiAgICAgIGlmICh5ID09PSAwKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHN5ID0gY3kgLSB5ICogc2NhbGU7XG4gICAgICBpZiAoc3kgPiAyMCAmJiBzeSA8IGhlaWdodCAtIDIwKSB7XG4gICAgICAgIGN0eC5maWxsVGV4dChTdHJpbmcoeSksIE1hdGgubWluKHdpZHRoIC0gOCwgTWF0aC5tYXgoMjQsIGN4IC0gNykpLCBzeSk7XG4gICAgICB9XG4gICAgfVxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdXYXJwZWRHcmlkKG06IE1hdDIsIHRpbWU6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGNvbnN0IGRldCA9IGRldE1hdDIobSk7XG4gICAgY29uc3Qgd2FycCA9IHdhcnBNYWduaXR1ZGUobSk7XG4gICAgY29uc3QgcmlwcGxlQW1wID0gTWF0aC5taW4oMC4wODUsIHdhcnAgKiAwLjAyNSk7XG4gICAgY29uc3QgcmFuZ2UgPSA1O1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICAvLyBWZXJ0aWNhbCBmYW1pbHkgKGNvbnN0YW50IHUsIHZhcnlpbmcgdikgLT4gdGludGVkIGN5YW5cbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBNYXRoLmFicyhkZXQpIDwgMC4wMiA/ICdyZ2JhKDI0NSwgMTU4LCAxMSwgMC4yNSknIDogJ3JnYmEoMzQsIDIxMSwgMjM4LCAwLjE2KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgZm9yIChsZXQgdSA9IC1yYW5nZTsgdSA8PSByYW5nZTsgdSsrKSB7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjb25zdCBzdGVwcyA9IDE2O1xuICAgICAgZm9yIChsZXQgcyA9IDA7IHMgPD0gc3RlcHM7IHMrKykge1xuICAgICAgICBjb25zdCB2ID0gLXJhbmdlICsgKDIgKiByYW5nZSAqIHMpIC8gc3RlcHM7XG4gICAgICAgIGNvbnN0IHdhdmUgPSByaXBwbGVBbXAgPiAwLjAwNCA/IE1hdGguc2luKHYgKiAyLjQgLSB0aW1lICogMy42ICsgdSAqIDAuOSkgKiByaXBwbGVBbXAgOiAwO1xuICAgICAgICBjb25zdCBwdCA9IHRyYW5zZm9ybVBvaW50KG0sIHUgKyB3YXZlLCB2KTtcbiAgICAgICAgY29uc3QgeyBzeCwgc3kgfSA9IHRoaXMubWF0aFRvU2NyZWVuKHB0LngsIHB0LnkpO1xuICAgICAgICBpZiAocyA9PT0gMCkgY3R4Lm1vdmVUbyhzeCwgc3kpO1xuICAgICAgICBlbHNlIGN0eC5saW5lVG8oc3gsIHN5KTtcbiAgICAgIH1cbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICAvLyBIb3Jpem9udGFsIGZhbWlseSAoY29uc3RhbnQgdiwgdmFyeWluZyB1KSAtPiB0aW50ZWQgbWFnZW50YVxuICAgIGN0eC5zdHJva2VTdHlsZSA9IE1hdGguYWJzKGRldCkgPCAwLjAyID8gJ3JnYmEoMjQ1LCAxNTgsIDExLCAwLjI1KScgOiAncmdiYSgyNDQsIDYzLCAxNTUsIDAuMTUpJztcbiAgICBmb3IgKGxldCB2ID0gLXJhbmdlOyB2IDw9IHJhbmdlOyB2KyspIHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGNvbnN0IHN0ZXBzID0gMTY7XG4gICAgICBmb3IgKGxldCBzID0gMDsgcyA8PSBzdGVwczsgcysrKSB7XG4gICAgICAgIGNvbnN0IHUgPSAtcmFuZ2UgKyAoMiAqIHJhbmdlICogcykgLyBzdGVwcztcbiAgICAgICAgY29uc3Qgd2F2ZSA9IHJpcHBsZUFtcCA+IDAuMDA0ID8gTWF0aC5zaW4odSAqIDIuNCAtIHRpbWUgKiAzLjYgKyB2ICogMC45KSAqIHJpcHBsZUFtcCA6IDA7XG4gICAgICAgIGNvbnN0IHB0ID0gdHJhbnNmb3JtUG9pbnQobSwgdSwgdiArIHdhdmUpO1xuICAgICAgICBjb25zdCB7IHN4LCBzeSB9ID0gdGhpcy5tYXRoVG9TY3JlZW4ocHQueCwgcHQueSk7XG4gICAgICAgIGlmIChzID09PSAwKSBjdHgubW92ZVRvKHN4LCBzeSk7XG4gICAgICAgIGVsc2UgY3R4LmxpbmVUbyhzeCwgc3kpO1xuICAgICAgfVxuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VW5pdFNxdWFyZVJlZmVyZW5jZSgpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjb25zdCBwMDAgPSB0aGlzLm1hdGhUb1NjcmVlbigwLCAwKTtcbiAgICBjb25zdCBwMTAgPSB0aGlzLm1hdGhUb1NjcmVlbigxLCAwKTtcbiAgICBjb25zdCBwMTEgPSB0aGlzLm1hdGhUb1NjcmVlbigxLCAxKTtcbiAgICBjb25zdCBwMDEgPSB0aGlzLm1hdGhUb1NjcmVlbigwLCAxKTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnNldExpbmVEYXNoKFs1LCA1XSk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTQ4LCAxNjMsIDE4NCwgMC40MiknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjI1O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHAwMC5zeCwgcDAwLnN5KTtcbiAgICBjdHgubGluZVRvKHAxMC5zeCwgcDEwLnN5KTtcbiAgICBjdHgubGluZVRvKHAxMS5zeCwgcDExLnN5KTtcbiAgICBjdHgubGluZVRvKHAwMS5zeCwgcDAxLnN5KTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdUYXJnZXRHaG9zdCh0YXJnZXRNOiBNYXQyLCB0aW1lOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjb25zdCBwdWxzZSA9IDAuNjUgKyAwLjM1ICogTWF0aC5zaW4odGltZSAqIDQuMik7XG5cbiAgICAvLyBUYXJnZXQgc3ByaXRlIGhvbG9ncmFtXG4gICAgdGhpcy5kcmF3VHJhbnNmb3JtZWRTcHJpdGUodGFyZ2V0TSwgdGltZSwgMC4yOCArIDAuMDggKiBwdWxzZSwgdHJ1ZSk7XG5cbiAgICBjb25zdCBwMDAgPSB0aGlzLm1hdGhUb1NjcmVlbigwLCAwKTtcbiAgICBjb25zdCBwMTAgPSB0aGlzLm1hdGhUb1NjcmVlbih0YXJnZXRNLmEsIHRhcmdldE0uYyk7XG4gICAgY29uc3QgcDExID0gdGhpcy5tYXRoVG9TY3JlZW4odGFyZ2V0TS5hICsgdGFyZ2V0TS5iLCB0YXJnZXRNLmMgKyB0YXJnZXRNLmQpO1xuICAgIGNvbnN0IHAwMSA9IHRoaXMubWF0aFRvU2NyZWVuKHRhcmdldE0uYiwgdGFyZ2V0TS5kKTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGByZ2JhKDE2LCAxODUsIDEyOSwgJHswLjA5ICsgMC4wNSAqIHB1bHNlfSlgO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHAwMC5zeCwgcDAwLnN5KTtcbiAgICBjdHgubGluZVRvKHAxMC5zeCwgcDEwLnN5KTtcbiAgICBjdHgubGluZVRvKHAxMS5zeCwgcDExLnN5KTtcbiAgICBjdHgubGluZVRvKHAwMS5zeCwgcDAxLnN5KTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIGN0eC5zZXRMaW5lRGFzaChbNywgNV0pO1xuICAgIGN0eC5saW5lRGFzaE9mZnNldCA9IC10aW1lICogMTg7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoNTIsIDIxMSwgMTUzLCAkezAuNjUgKyAwLjMgKiBwdWxzZX0pYDtcbiAgICBjdHgubGluZVdpZHRoID0gMi40O1xuICAgIGN0eC5zaGFkb3dDb2xvciA9ICcjMTBiOTgxJztcbiAgICBjdHguc2hhZG93Qmx1ciA9IDEyO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFRhcmdldCBsYWJlbCBuZWFyIHRvcC1yaWdodCBjb3JuZXIgb2YgdGFyZ2V0IGJveFxuICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSAwO1xuICAgIGN0eC5mb250ID0gJzcwMCAxMXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzZlZTdiNyc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnYm90dG9tJztcbiAgICBjdHguZmlsbFRleHQoJ1RBUkdFVCcsIHAxMS5zeCwgcDExLnN5IC0gOCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1RyYW5zZm9ybWVkUGFyYWxsZWxvZ3JhbShtOiBNYXQyKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgZGV0ID0gZGV0TWF0MihtKTtcbiAgICBjb25zdCBwMDAgPSB0aGlzLm1hdGhUb1NjcmVlbigwLCAwKTtcbiAgICBjb25zdCBwMTAgPSB0aGlzLm1hdGhUb1NjcmVlbihtLmEsIG0uYyk7XG4gICAgY29uc3QgcDExID0gdGhpcy5tYXRoVG9TY3JlZW4obS5hICsgbS5iLCBtLmMgKyBtLmQpO1xuICAgIGNvbnN0IHAwMSA9IHRoaXMubWF0aFRvU2NyZWVuKG0uYiwgbS5kKTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY29uc3QgaXNOZWcgPSBkZXQgPCAtMC4wMDU7XG4gICAgY29uc3QgaXNaZXJvID0gTWF0aC5hYnMoZGV0KSA8PSAwLjAwNTtcblxuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHAwMC5zeCwgcDAwLnN5KTtcbiAgICBjdHgubGluZVRvKHAxMC5zeCwgcDEwLnN5KTtcbiAgICBjdHgubGluZVRvKHAxMS5zeCwgcDExLnN5KTtcbiAgICBjdHgubGluZVRvKHAwMS5zeCwgcDAxLnN5KTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG5cbiAgICBpZiAoaXNaZXJvKSB7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI2Y1OWUwYic7XG4gICAgICBjdHgubGluZVdpZHRoID0gMy41O1xuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gJyNmNTllMGInO1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxNDtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudChwMDAuc3gsIHAwMC5zeSwgcDExLnN4LCBwMTEuc3kpO1xuICAgICAgaWYgKGlzTmVnKSB7XG4gICAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI0NCwgNjMsIDE1NSwgMC4yNCknKTtcbiAgICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMjQ1LCAxNTgsIDExLCAwLjE2KScpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMzQsIDIxMSwgMjM4LCAwLjIyKScpO1xuICAgICAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSgyNDQsIDYzLCAxNTUsIDAuMTYpJyk7XG4gICAgICB9XG4gICAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzTmVnID8gJ3JnYmEoMjQ0LCA2MywgMTU1LCAwLjcpJyA6ICdyZ2JhKDU2LCAxODksIDI0OCwgMC42NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNjtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0FyZWFCYWRnZShtOiBNYXQyKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgZGV0ID0gZGV0TWF0MihtKTtcbiAgICBjb25zdCBpc05lZyA9IGRldCA8IC0wLjAwNTtcbiAgICBjb25zdCBpc1plcm8gPSBNYXRoLmFicyhkZXQpIDw9IDAuMDA1O1xuICAgIGNvbnN0IHAxMSA9IHRoaXMubWF0aFRvU2NyZWVuKG0uYSArIG0uYiwgbS5jICsgbS5kKTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDExcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgY29uc3QgbGFiZWwgPSBpc1plcm8gPyAnQVJFQSA9IDAnIDogYEFSRUEgJHtmbXROdW0oTWF0aC5hYnMoZGV0KSl9XHUwMEQ3YDtcbiAgICBjb25zdCB0dyA9IGN0eC5tZWFzdXJlVGV4dChsYWJlbCkud2lkdGggKyAxMjtcbiAgICBjb25zdCBieCA9IE1hdGgubWF4KDgsIE1hdGgubWluKHRoaXMud2lkdGggLSB0dyAtIDgsIHAxMS5zeCAtIHR3ICogMC41KSk7XG4gICAgY29uc3QgYnkgPSBNYXRoLm1heCg4LCBNYXRoLm1pbih0aGlzLmhlaWdodCAtIDI2LCBwMTEuc3kgLSAyNCkpO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDksIDEzLCAyMiwgMC44OCknO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzWmVybyA/ICcjZjU5ZTBiJyA6IGlzTmVnID8gJyNmNDNmOWInIDogJyMyMmQzZWUnO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucm91bmRSZWN0KGJ4LCBieSwgdHcsIDIwLCA1KTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSBpc1plcm8gPyAnI2ZjZDM0ZCcgOiBpc05lZyA/ICcjZjlhOGQ0JyA6ICcjYTVmM2ZjJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dChsYWJlbCwgYnggKyB0dyAqIDAuNSwgYnkgKyAxMCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1RyYW5zZm9ybWVkU3ByaXRlKG06IE1hdDIsIHRpbWU6IG51bWJlciwgYWxwaGE6IG51bWJlciwgdGludEdyZWVuOiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgeyBjeCwgY3kgfSA9IHRoaXMuZ2V0T3JpZ2luKCk7XG4gICAgY29uc3QgUyA9IHRoaXMuc2NhbGU7XG5cbiAgICAvLyBQcmV2ZW50IHNpbmd1bGFyIG1hdHJpeCBmcm9tIHNraXBwaW5nIENhbnZhczJEIGRyYXcgY29tcGxldGVseSBzbyBjb2xsYXBzZSBpcyB2aXNpYmxlXG4gICAgbGV0IGEgPSBtLmE7XG4gICAgbGV0IGIgPSBtLmI7XG4gICAgbGV0IGMgPSBtLmM7XG4gICAgbGV0IGQgPSBtLmQ7XG4gICAgaWYgKE1hdGguYWJzKGEgKiBkIC0gYiAqIGMpIDwgMC4wMDgpIHtcbiAgICAgIGlmIChNYXRoLmFicyhhKSArIE1hdGguYWJzKGMpID4gMC4wMSkge1xuICAgICAgICBkICs9IDAuMDI7XG4gICAgICAgIGIgLT0gMC4wMjtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGEgKz0gMC4wMjtcbiAgICAgICAgZCArPSAwLjAyO1xuICAgICAgfVxuICAgIH1cblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4Lmdsb2JhbEFscGhhID0gYWxwaGE7XG4gICAgLy8gRXhhY3QgMngyIG1hdGgtdG8tY2FudmFzIGFmZmluZSB0cmFuc2Zvcm0gbWFwcGluZyBpbWFnZSBbMCwxXXhbMCwxXSBpbnRvIHRyYW5zZm9ybWVkIHVuaXQgc3F1YXJlXG4gICAgY3R4LnRyYW5zZm9ybShTICogYSwgLVMgKiBjLCAtUyAqIGIsIFMgKiBkLCBjeCArIFMgKiBiLCBjeSAtIFMgKiBkKTtcblxuICAgIGlmICh0aGlzLnNwcml0ZVJlYWR5ICYmIHRoaXMuc3ByaXRlU2hlZXQpIHtcbiAgICAgIGNvbnN0IGZyYW1lQ291bnQgPSA0O1xuICAgICAgY29uc3QgZnJhbWVJZHggPSBNYXRoLmZsb29yKHRpbWUgKiA3KSAlIGZyYW1lQ291bnQ7XG4gICAgICBjb25zdCBmdyA9IHRoaXMuc3ByaXRlU2hlZXQubmF0dXJhbFdpZHRoIC8gZnJhbWVDb3VudDtcbiAgICAgIGNvbnN0IGZoID0gdGhpcy5zcHJpdGVTaGVldC5uYXR1cmFsSGVpZ2h0O1xuICAgICAgaWYgKHRpbnRHcmVlbikge1xuICAgICAgICBjdHguZmlsdGVyID0gJ2h1ZS1yb3RhdGUoOTVkZWcpIHNhdHVyYXRlKDEuNikgYnJpZ2h0bmVzcygxLjE1KSc7XG4gICAgICB9XG4gICAgICBjdHguZHJhd0ltYWdlKHRoaXMuc3ByaXRlU2hlZXQsIGZyYW1lSWR4ICogZncsIDAsIGZ3LCBmaCwgMC4wNCwgMC4wNCwgMC45MiwgMC45Mik7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIENyaXNwIGZhbGxiYWNrIHZlY3RvciBtYXNjb3Qgd2hpbGUgaW1hZ2UgbG9hZHNcbiAgICAgIGN0eC5maWxsU3R5bGUgPSB0aW50R3JlZW4gPyAnIzEwYjk4MScgOiAnIzM4YmRmOCc7XG4gICAgICBjdHguZmlsbFJlY3QoMC4xOCwgMC4xOCwgMC42NCwgMC42NCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyMwOTBkMTYnO1xuICAgICAgY3R4LmZpbGxSZWN0KDAuMjgsIDAuMywgMC40NCwgMC4xNik7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNmNTllMGInO1xuICAgICAgY3R4LmZpbGxSZWN0KDAuMDgsIDAuNDUsIDAuMTIsIDAuMzUpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3QmFzaXNWZWN0b3Iodng6IG51bWJlciwgdnk6IG51bWJlciwgY29sb3I6IHN0cmluZywgbmFtZTogc3RyaW5nLCBhY3RpdmU6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjb25zdCBvID0gdGhpcy5nZXRPcmlnaW4oKTtcbiAgICBjb25zdCB0aXAgPSB0aGlzLm1hdGhUb1NjcmVlbih2eCwgdnkpO1xuICAgIGNvbnN0IGR4ID0gdGlwLnN4IC0gby5jeDtcbiAgICBjb25zdCBkeSA9IHRpcC5zeSAtIG8uY3k7XG4gICAgY29uc3QgbGVuID0gTWF0aC5oeXBvdChkeCwgZHkpO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBjb2xvcjtcbiAgICBjdHguZmlsbFN0eWxlID0gY29sb3I7XG4gICAgY3R4LnNoYWRvd0NvbG9yID0gY29sb3I7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSBhY3RpdmUgPyAxOCA6IDExO1xuICAgIGN0eC5saW5lV2lkdGggPSBhY3RpdmUgPyA0IDogMztcbiAgICBjdHgubGluZUNhcCA9ICdyb3VuZCc7XG5cbiAgICBpZiAobGVuID4gNCkge1xuICAgICAgY29uc3QgYW5nbGUgPSBNYXRoLmF0YW4yKGR5LCBkeCk7XG4gICAgICBjb25zdCBoZWFkTGVuID0gMTM7XG4gICAgICBjb25zdCBzaGFmdEVuZFggPSB0aXAuc3ggLSBNYXRoLmNvcyhhbmdsZSkgKiAoaGVhZExlbiAqIDAuNyk7XG4gICAgICBjb25zdCBzaGFmdEVuZFkgPSB0aXAuc3kgLSBNYXRoLnNpbihhbmdsZSkgKiAoaGVhZExlbiAqIDAuNyk7XG5cbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oby5jeCwgby5jeSk7XG4gICAgICBjdHgubGluZVRvKHNoYWZ0RW5kWCwgc2hhZnRFbmRZKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgLy8gQXJyb3doZWFkXG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHRpcC5zeCwgdGlwLnN5KTtcbiAgICAgIGN0eC5saW5lVG8oXG4gICAgICAgIHRpcC5zeCAtIGhlYWRMZW4gKiBNYXRoLmNvcyhhbmdsZSAtIE1hdGguUEkgLyA2KSxcbiAgICAgICAgdGlwLnN5IC0gaGVhZExlbiAqIE1hdGguc2luKGFuZ2xlIC0gTWF0aC5QSSAvIDYpXG4gICAgICApO1xuICAgICAgY3R4LmxpbmVUbyhcbiAgICAgICAgdGlwLnN4IC0gaGVhZExlbiAqIE1hdGguY29zKGFuZ2xlICsgTWF0aC5QSSAvIDYpLFxuICAgICAgICB0aXAuc3kgLSBoZWFkTGVuICogTWF0aC5zaW4oYW5nbGUgKyBNYXRoLlBJIC8gNilcbiAgICAgICk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH1cblxuICAgIC8vIERyYWdnYWJsZSBoYW5kbGUgcmluZyBhdCB0aXBcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyh0aXAuc3gsIHRpcC5zeSwgYWN0aXZlID8gMTAgOiA3LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGFjdGl2ZSA/IGNvbG9yIDogJ3JnYmEoOSwgMTMsIDIyLCAwLjg1KSc7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBjb2xvcjtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBDb29yZGluYXRlIHBpbGwgbmV4dCB0byB0aXBcbiAgICBjdHguc2hhZG93Qmx1ciA9IDA7XG4gICAgY29uc3QgbGFiZWwgPSBgJHtuYW1lfSAoJHtmbXROdW0odngsIDEpfSwgJHtmbXROdW0odnksIDEpfSlgO1xuICAgIGN0eC5mb250ID0gJzcwMCAxMnB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGNvbnN0IHR3ID0gY3R4Lm1lYXN1cmVUZXh0KGxhYmVsKS53aWR0aCArIDEyO1xuICAgIGNvbnN0IG9mZnNldFggPSBkeCA+IDEgPyAxNCA6IC10dyAtIDE0O1xuICAgIGNvbnN0IG9mZnNldFkgPSBkeSA8PSAwID8gLTI0IDogMTI7XG4gICAgY29uc3QgbHggPSBNYXRoLm1heCg4LCBNYXRoLm1pbih0aGlzLndpZHRoIC0gdHcgLSA4LCB0aXAuc3ggKyBvZmZzZXRYKSk7XG4gICAgY29uc3QgbHkgPSBNYXRoLm1heCg4LCBNYXRoLm1pbih0aGlzLmhlaWdodCAtIDI2LCB0aXAuc3kgKyBvZmZzZXRZKSk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoOSwgMTMsIDIyLCAwLjkpJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBjb2xvcjtcbiAgICBjdHgubGluZVdpZHRoID0gMS4yO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucm91bmRSZWN0KGx4LCBseSwgdHcsIDIyLCA1KTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAnI2Y4ZmFmYyc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjdHguZmlsbFRleHQobGFiZWwsIGx4ICsgdHcgKiAwLjUsIGx5ICsgMTEpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdQYXJ0aWNsZXMocGFydGljbGVzOiBQYXJ0aWNsZVtdKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBmb3IgKGNvbnN0IHAgb2YgcGFydGljbGVzKSB7XG4gICAgICBjb25zdCB0ID0gTWF0aC5tYXgoMCwgcC5saWZlIC8gcC5tYXhMaWZlKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IHQ7XG4gICAgICBjdHguZmlsbFN0eWxlID0gcC5jb2xvcjtcbiAgICAgIGN0eC5zaGFkb3dDb2xvciA9IHAuY29sb3I7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IDg7XG4gICAgICBjdHguZmlsbFJlY3QocC54IC0gcC5zaXplICogMC41LCBwLnkgLSBwLnNpemUgKiAwLjUsIHAuc2l6ZSwgcC5zaXplKTtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxufVxuIiwgImltcG9ydCB7IGxvYWRTdGF0ZSwgcmVnaXN0ZXJBdXRvU2F2ZSwgc2F2ZVN0YXRlIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5pbXBvcnQgeyBTdHVkaW9BdWRpbyB9IGZyb20gJy4vYXVkaW8nO1xuaW1wb3J0IHsgQ0hBTExFTkdFUyB9IGZyb20gJy4vY2hhbGxlbmdlcyc7XG5pbXBvcnQge1xuICBJREVOVElUWSxcbiAgY2xhbXBFbnRyeSxcbiAgY2xvbmVNYXQyLFxuICBkZXRNYXQyLFxuICBmbXROdW0sXG4gIGxlcnBNYXQyLFxuICBtYXQyRGlzdGFuY2UsXG4gIG1hdHJpY2VzQ29tbXV0ZSxcbiAgbXVsTWF0MixcbiAgcHJlc2V0TWF0cml4LFxuICByb3VuZENsZWFuLFxufSBmcm9tICcuL21hdGgnO1xuaW1wb3J0IHsgQmVuY2hSZW5kZXJlciB9IGZyb20gJy4vcmVuZGVyZXInO1xuaW1wb3J0IHR5cGUge1xuICBBY3RpdmVTbG90LFxuICBDb21wb3NlT3JkZXIsXG4gIEVkaXRNb2RlLFxuICBHYW1lTW9kZSxcbiAgR2FtZVNjcmVlbixcbiAgTWF0MixcbiAgUGFydGljbGUsXG4gIFNhdmVEYXRhLFxufSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgREVGQVVMVF9TQVZFOiBTYXZlRGF0YSA9IHtcbiAgc2NoZW1hVmVyc2lvbjogMSxcbiAgY29tcGxldGVkSWRzOiBbXSxcbiAgc2NvcmU6IDAsXG4gIGN1cnJlbnRDaGFsbGVuZ2VJZHg6IDAsXG59O1xuXG5jb25zdCBTQVZFX0tFWSA9ICdtYXRyaXhfc2hhZGVyX2JlbmNoX3NhdmVfdjEnO1xuXG5jbGFzcyBNYXRyaXhTaGFkZXJCZW5jaEFwcCB7XG4gIHByaXZhdGUgcmVuZGVyZXI6IEJlbmNoUmVuZGVyZXI7XG4gIHByaXZhdGUgYXVkaW8gPSBuZXcgU3R1ZGlvQXVkaW8oKTtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuXG4gIHByaXZhdGUgc2NyZWVuOiBHYW1lU2NyZWVuID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBtb2RlOiBHYW1lTW9kZSA9ICdjaGFsbGVuZ2VzJztcbiAgcHJpdmF0ZSBlZGl0TW9kZTogRWRpdE1vZGUgPSAnc2luZ2xlJztcbiAgcHJpdmF0ZSBjb21wb3NlT3JkZXI6IENvbXBvc2VPcmRlciA9ICdBQic7XG4gIHByaXZhdGUgYWN0aXZlU2xvdDogQWN0aXZlU2xvdCA9ICdBJztcblxuICBwcml2YXRlIG1hdE06IE1hdDIgPSBjbG9uZU1hdDIoSURFTlRJVFkpO1xuICBwcml2YXRlIG1hdEE6IE1hdDIgPSB7IGE6IDIsIGI6IDAsIGM6IDAsIGQ6IDAuNSB9O1xuICBwcml2YXRlIG1hdEI6IE1hdDIgPSB7IGE6IDAsIGI6IC0xLCBjOiAxLCBkOiAwIH07XG4gIHByaXZhdGUgZGlzcGxheU06IE1hdDIgPSBjbG9uZU1hdDIoSURFTlRJVFkpO1xuXG4gIHByaXZhdGUgY2hhbGxlbmdlSWR4ID0gMDtcbiAgcHJpdmF0ZSBjb21wbGV0ZWRJZHMgPSBuZXcgU2V0PG51bWJlcj4oKTtcbiAgcHJpdmF0ZSBzY29yZSA9IDA7XG4gIHByaXZhdGUgY3VycmVudENvbXBpbGVkID0gZmFsc2U7XG4gIHByaXZhdGUgbWF0Y2hBY2N1cmFjeSA9IDA7XG5cbiAgcHJpdmF0ZSB3YXJwRW5hYmxlZCA9IHRydWU7XG4gIHByaXZhdGUgbW9ycGhBbmltVCA9IC0xOyAvLyA+PSAwIHdoZW4gcGxheWluZyBJIC0+IGFjdGl2ZU0gbW9ycGggcHJldmlld1xuICBwcml2YXRlIGNvbXBpbGVGbGFzaCA9IDA7XG4gIHByaXZhdGUgdGltZSA9IDA7XG4gIHByaXZhdGUgcGF1c2VkID0gZmFsc2U7XG4gIHByaXZhdGUgcGFydGljbGVzOiBQYXJ0aWNsZVtdID0gW107XG5cbiAgLy8gUG9pbnRlciBkcmFnIHN0YXRlXG4gIHByaXZhdGUgZHJhZ1RhcmdldDogJ2knIHwgJ2onIHwgJ3BhbicgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBob3ZlclRhcmdldDogJ2knIHwgJ2onIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGFzdFBvaW50ZXJYID0gMDtcbiAgcHJpdmF0ZSBsYXN0UG9pbnRlclkgPSAwO1xuICBwcml2YXRlIGxhc3RUaWNrVmFsID0gTnVtYmVyLk5hTjtcblxuICAvLyBET00gZWxlbWVudHNcbiAgcHJpdmF0ZSBlbFRpdGxlT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1vdmVybGF5JykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxNb2RlQ2hhbGxlbmdlcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtb2RlLWNoYWxsZW5nZXMnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbE1vZGVTYW5kYm94ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21vZGUtc2FuZGJveCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsSHVkTHZsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1sdmwnKSBhcyBIVE1MU3BhbkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxIdWRTY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc2NvcmUnKSBhcyBIVE1MU3BhbkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxCdG5NdXRlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tdXRlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxCdG5SZXNldCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVzZXQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0bk1vcnBoID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tb3JwaCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsQnRuV2FycCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4td2FycCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsQnRuUmVjZW50ZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJlY2VudGVyJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxDb21waWxlQmFubmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvbXBpbGUtYmFubmVyJykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxDb21waWxlVGV4dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb21waWxlLXRleHQnKSBhcyBIVE1MU3BhbkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxCdG5OZXh0Q2hhbGxlbmdlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1uZXh0LWNoYWxsZW5nZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsTGVnVGFyZ2V0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xlZy10YXJnZXQnKSBhcyBIVE1MU3BhbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBlbENoYWxsZW5nZVBhbmVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NoYWxsZW5nZS1wYW5lbCcpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIGVsQ2hCYWRnZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaC1iYWRnZScpIGFzIEhUTUxTcGFuRWxlbWVudDtcbiAgcHJpdmF0ZSBlbENoVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2gtdGl0bGUnKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSBlbENoRGVzYyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaC1kZXNjJykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxDaEhpbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2gtaGludCcpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIGVsTWF0Y2hGaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21hdGNoLWZpbGwnKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSBlbE1hdGNoUGN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21hdGNoLXBjdCcpIGFzIEhUTUxEaXZFbGVtZW50O1xuXG4gIHByaXZhdGUgZWxFZGl0U2luZ2xlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2VkaXQtc2luZ2xlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxFZGl0Q29tcG9zZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdlZGl0LWNvbXBvc2UnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbENvbXBvc2VDb250cm9scyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb21wb3NlLWNvbnRyb2xzJykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxUYWJBID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RhYi1tYXQtYScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsVGFiQiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0YWItbWF0LWInKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbE9yZGVyTGFiZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnb3JkZXItbGFiZWwnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFByb2R1Y3RFcSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwcm9kdWN0LWVxJykgYXMgSFRNTFNwYW5FbGVtZW50O1xuICBwcml2YXRlIGVsQ29tbXV0ZUJhZGdlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvbW11dGUtYmFkZ2UnKSBhcyBIVE1MU3BhbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBlbEluQSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdpbi1hJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSBlbEluQiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdpbi1iJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSBlbEluQyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdpbi1jJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSBlbEluRCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdpbi1kJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSBlbENvbElMYWJlbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb2wtaS1sYWJlbCcpIGFzIEhUTUxTcGFuRWxlbWVudDtcbiAgcHJpdmF0ZSBlbENvbEpMYWJlbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb2wtai1sYWJlbCcpIGFzIEhUTUxTcGFuRWxlbWVudDtcblxuICBwcml2YXRlIGVsRGV0VmFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RldC12YWwnKSBhcyBIVE1MU3BhbkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxEZXRFcSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkZXQtZXEnKSBhcyBIVE1MU3BhbkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxEZXRBcmVhID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RldC1hcmVhJykgYXMgSFRNTFNwYW5FbGVtZW50O1xuICBwcml2YXRlIGVsRGV0U3RhdHVzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RldC1zdGF0dXMnKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSBlbERldEV4cGxhaW4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGV0LWV4cGxhaW4nKSBhcyBIVE1MRGl2RWxlbWVudDtcblxuICBwcml2YXRlIGxhc3RSYWZUaW1lID0gMDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdiZW5jaC1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudDtcbiAgICB0aGlzLnJlbmRlcmVyID0gbmV3IEJlbmNoUmVuZGVyZXIodGhpcy5jYW52YXMpO1xuICAgIHRoaXMubG9hZFNwcml0ZSgpO1xuICAgIHRoaXMuYmluZFVJKCk7XG4gICAgdGhpcy5iaW5kUG9pbnRlcigpO1xuICAgIHRoaXMuYmluZEtleWJvYXJkKCk7XG4gICAgdGhpcy5leHBvc2VXaW5kb3dIYW5kbGUoKTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCAoKSA9PiB7XG4gICAgICB0aGlzLnJlbmRlcmVyLnJlc2l6ZSgpO1xuICAgICAgdGhpcy5yZW5kZXJlci5yZXNldFZpZXcoKTtcbiAgICB9KTtcblxuICAgIHRoaXMucmVuZGVyZXIucmVzaXplKCk7XG4gICAgdGhpcy5yZW5kZXJlci5yZXNldFZpZXcoKTtcbiAgICB0aGlzLmxvYWRDaGFsbGVuZ2UoMCwgZmFsc2UpO1xuICAgIHRoaXMuc3luY1VJKCk7XG4gICAgdm9pZCB0aGlzLmh5ZHJhdGVTYXZlKCk7XG5cbiAgICAvLyBTdGFydCBsb29wIGltbWVkaWF0ZWx5IHNvIGxpdmUgY2FudmFzIHJlbmRlcnMgYmVoaW5kIHRpdGxlIG92ZXJsYXlcbiAgICB0aGlzLmxhc3RSYWZUaW1lID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRoaXMubG9vcCk7XG4gIH1cblxuICBwcml2YXRlIGxvYWRTcHJpdGUoKTogdm9pZCB7XG4gICAgY29uc3QgaW1nID0gbmV3IEltYWdlKCk7XG4gICAgaW1nLnNyYyA9ICdhc3NldHMvc3ByaXRlcy9tYXNjb3RfNHgxLnBuZyc7XG4gICAgaW1nLm9ubG9hZCA9ICgpID0+IHtcbiAgICAgIHRoaXMucmVuZGVyZXIuc2V0U3ByaXRlU2hlZXQoaW1nKTtcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBoeWRyYXRlU2F2ZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgY29uc3Qgc2F2ZWQgPSBhd2FpdCBsb2FkU3RhdGU8U2F2ZURhdGE+KFNBVkVfS0VZLCBERUZBVUxUX1NBVkUpO1xuICAgICAgaWYgKHNhdmVkICYmIHR5cGVvZiBzYXZlZCA9PT0gJ29iamVjdCcpIHtcbiAgICAgICAgaWYgKEFycmF5LmlzQXJyYXkoc2F2ZWQuY29tcGxldGVkSWRzKSkge1xuICAgICAgICAgIHRoaXMuY29tcGxldGVkSWRzID0gbmV3IFNldChzYXZlZC5jb21wbGV0ZWRJZHMuZmlsdGVyKChuKSA9PiBOdW1iZXIuaXNGaW5pdGUobikpKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAoTnVtYmVyLmlzRmluaXRlKHNhdmVkLnNjb3JlKSkge1xuICAgICAgICAgIHRoaXMuc2NvcmUgPSBzYXZlZC5zY29yZTtcbiAgICAgICAgfVxuICAgICAgICBpZiAoXG4gICAgICAgICAgTnVtYmVyLmlzRmluaXRlKHNhdmVkLmN1cnJlbnRDaGFsbGVuZ2VJZHgpICYmXG4gICAgICAgICAgc2F2ZWQuY3VycmVudENoYWxsZW5nZUlkeCA+PSAwICYmXG4gICAgICAgICAgc2F2ZWQuY3VycmVudENoYWxsZW5nZUlkeCA8IENIQUxMRU5HRVMubGVuZ3RoXG4gICAgICAgICkge1xuICAgICAgICAgIHRoaXMubG9hZENoYWxsZW5nZShzYXZlZC5jdXJyZW50Q2hhbGxlbmdlSWR4LCBmYWxzZSk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgIH1cbiAgICAgIHJlZ2lzdGVyQXV0b1NhdmUoXG4gICAgICAgICgpID0+ICh7XG4gICAgICAgICAgW1NBVkVfS0VZXTogdGhpcy5idWlsZFNhdmVTbmFwc2hvdCgpLFxuICAgICAgICB9KSxcbiAgICAgICAgeyBpbnRlcnZhbE1zOiAxMjAwMCB9XG4gICAgICApO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gSWdub3JlIHN0b3JhZ2UgZXJyb3JzIGluIGlzb2xhdGVkIHByZXZpZXdzXG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBidWlsZFNhdmVTbmFwc2hvdCgpOiBTYXZlRGF0YSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjaGVtYVZlcnNpb246IDEsXG4gICAgICBjb21wbGV0ZWRJZHM6IEFycmF5LmZyb20odGhpcy5jb21wbGV0ZWRJZHMpLFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICBjdXJyZW50Q2hhbGxlbmdlSWR4OiB0aGlzLmNoYWxsZW5nZUlkeCxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBwZXJzaXN0U2F2ZSgpOiB2b2lkIHtcbiAgICB2b2lkIHNhdmVTdGF0ZShTQVZFX0tFWSwgdGhpcy5idWlsZFNhdmVTbmFwc2hvdCgpKS5jYXRjaCgoKSA9PiB7fSk7XG4gIH1cblxuICBwcml2YXRlIGdldEVmZmVjdGl2ZU1hdHJpeCgpOiBNYXQyIHtcbiAgICBpZiAodGhpcy5lZGl0TW9kZSA9PT0gJ3NpbmdsZScpIHtcbiAgICAgIHJldHVybiB0aGlzLm1hdE07XG4gICAgfVxuICAgIHJldHVybiB0aGlzLmNvbXBvc2VPcmRlciA9PT0gJ0FCJ1xuICAgICAgPyBtdWxNYXQyKHRoaXMubWF0QSwgdGhpcy5tYXRCKVxuICAgICAgOiBtdWxNYXQyKHRoaXMubWF0QiwgdGhpcy5tYXRBKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0RWRpdGVkTWF0cml4KCk6IE1hdDIge1xuICAgIGlmICh0aGlzLmVkaXRNb2RlID09PSAnc2luZ2xlJykgcmV0dXJuIHRoaXMubWF0TTtcbiAgICByZXR1cm4gdGhpcy5hY3RpdmVTbG90ID09PSAnQScgPyB0aGlzLm1hdEEgOiB0aGlzLm1hdEI7XG4gIH1cblxuICBwcml2YXRlIHNldEVkaXRlZE1hdHJpeChuZXh0OiBNYXQyKTogdm9pZCB7XG4gICAgY29uc3QgY2xlYW46IE1hdDIgPSB7XG4gICAgICBhOiByb3VuZENsZWFuKGNsYW1wRW50cnkobmV4dC5hKSksXG4gICAgICBiOiByb3VuZENsZWFuKGNsYW1wRW50cnkobmV4dC5iKSksXG4gICAgICBjOiByb3VuZENsZWFuKGNsYW1wRW50cnkobmV4dC5jKSksXG4gICAgICBkOiByb3VuZENsZWFuKGNsYW1wRW50cnkobmV4dC5kKSksXG4gICAgfTtcbiAgICBpZiAodGhpcy5lZGl0TW9kZSA9PT0gJ3NpbmdsZScpIHtcbiAgICAgIHRoaXMubWF0TSA9IGNsZWFuO1xuICAgIH0gZWxzZSBpZiAodGhpcy5hY3RpdmVTbG90ID09PSAnQScpIHtcbiAgICAgIHRoaXMubWF0QSA9IGNsZWFuO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLm1hdEIgPSBjbGVhbjtcbiAgICB9XG4gICAgdGhpcy5tb3JwaEFuaW1UID0gLTE7XG4gICAgdGhpcy5jaGVja0NoYWxsZW5nZU1hdGNoKCk7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydEJlbmNoKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2FwcCcpPy5jbGFzc0xpc3QucmVtb3ZlKCdvbi10aXRsZScpO1xuICAgIHRoaXMuZWxUaXRsZU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHRoaXMuYXVkaW8ucGxheVByZXNldFNuYXAoKTtcbiAgICB0aGlzLmRpc3BsYXlNID0gY2xvbmVNYXQyKHRoaXMuZ2V0RWZmZWN0aXZlTWF0cml4KCkpO1xuICAgIHRoaXMuc3luY1VJKCk7XG4gIH1cblxuICBwcml2YXRlIGxvYWRDaGFsbGVuZ2UoaWR4OiBudW1iZXIsIGFuaW1hdGUgPSB0cnVlKTogdm9pZCB7XG4gICAgY29uc3Qgc2FmZUlkeCA9ICgoaWR4ICUgQ0hBTExFTkdFUy5sZW5ndGgpICsgQ0hBTExFTkdFUy5sZW5ndGgpICUgQ0hBTExFTkdFUy5sZW5ndGg7XG4gICAgdGhpcy5jaGFsbGVuZ2VJZHggPSBzYWZlSWR4O1xuICAgIGNvbnN0IGNoID0gQ0hBTExFTkdFU1tzYWZlSWR4XTtcbiAgICB0aGlzLmVkaXRNb2RlID0gY2guZWRpdE1vZGU7XG4gICAgdGhpcy5jdXJyZW50Q29tcGlsZWQgPSBmYWxzZTtcbiAgICB0aGlzLmVsQ2hIaW50LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbi1lbCcpO1xuICAgIHRoaXMuZWxDb21waWxlQmFubmVyLmNsYXNzTGlzdC5yZW1vdmUoJ3Zpc2libGUnKTtcblxuICAgIGlmIChjaC5lZGl0TW9kZSA9PT0gJ2NvbXBvc2UnKSB7XG4gICAgICB0aGlzLm1hdEEgPSBjbG9uZU1hdDIoY2guaW5pdGlhbEEgPz8geyBhOiAyLCBiOiAwLCBjOiAwLCBkOiAwLjUgfSk7XG4gICAgICB0aGlzLm1hdEIgPSBjbG9uZU1hdDIoY2guaW5pdGlhbEIgPz8geyBhOiAwLCBiOiAtMSwgYzogMSwgZDogMCB9KTtcbiAgICAgIHRoaXMuY29tcG9zZU9yZGVyID0gY2guaW5pdGlhbE9yZGVyID8/ICdCQSc7XG4gICAgICB0aGlzLmFjdGl2ZVNsb3QgPSAnQSc7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMubWF0TSA9IGNsb25lTWF0MihjaC5pbml0aWFsTSA/PyBJREVOVElUWSk7XG4gICAgfVxuICAgIGlmICghYW5pbWF0ZSkge1xuICAgICAgdGhpcy5kaXNwbGF5TSA9IGNsb25lTWF0Mih0aGlzLmdldEVmZmVjdGl2ZU1hdHJpeCgpKTtcbiAgICB9XG4gICAgdGhpcy5jaGVja0NoYWxsZW5nZU1hdGNoKCk7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgfVxuXG4gIHByaXZhdGUgY2hlY2tDaGFsbGVuZ2VNYXRjaCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5tb2RlICE9PSAnY2hhbGxlbmdlcycpIHtcbiAgICAgIHRoaXMubWF0Y2hBY2N1cmFjeSA9IDA7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGNoID0gQ0hBTExFTkdFU1t0aGlzLmNoYWxsZW5nZUlkeF07XG4gICAgY29uc3QgZWZmID0gdGhpcy5nZXRFZmZlY3RpdmVNYXRyaXgoKTtcbiAgICBjb25zdCBkaXN0ID0gbWF0MkRpc3RhbmNlKGVmZiwgY2gudGFyZ2V0KTtcbiAgICBjb25zdCBhY2MgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxMDAsIE1hdGgucm91bmQoKDEgLSBkaXN0IC8gMi4yKSAqIDEwMCkpKTtcbiAgICB0aGlzLm1hdGNoQWNjdXJhY3kgPSBkaXN0IDw9IGNoLnRvbGVyYW5jZSA/IDEwMCA6IGFjYztcblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmICF0aGlzLmN1cnJlbnRDb21waWxlZCAmJiBkaXN0IDw9IGNoLnRvbGVyYW5jZSkge1xuICAgICAgdGhpcy5jdXJyZW50Q29tcGlsZWQgPSB0cnVlO1xuICAgICAgY29uc3QgaXNOZXcgPSAhdGhpcy5jb21wbGV0ZWRJZHMuaGFzKGNoLmlkKTtcbiAgICAgIGlmIChpc05ldykge1xuICAgICAgICB0aGlzLmNvbXBsZXRlZElkcy5hZGQoY2guaWQpO1xuICAgICAgICB0aGlzLnNjb3JlICs9IGNoLnBvaW50cztcbiAgICAgICAgdGhpcy5wZXJzaXN0U2F2ZSgpO1xuICAgICAgfVxuICAgICAgdGhpcy5jb21waWxlRmxhc2ggPSAxLjA7XG4gICAgICB0aGlzLnNwYXduQ29tcGlsZUJ1cnN0KCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDb21waWxlU3VjY2VzcygpO1xuICAgICAgbmF2aWdhdG9yLnZpYnJhdGU/LigyMCk7XG4gICAgICB0aGlzLmVsQ29tcGlsZVRleHQudGV4dENvbnRlbnQgPSBpc05ld1xuICAgICAgICA/IGBDT01QSUxFRCEgKyR7Y2gucG9pbnRzfSBQVFNgXG4gICAgICAgIDogJ1NIQURFUiBDT01QSUxFRCEnO1xuICAgICAgdGhpcy5lbEJ0bk5leHRDaGFsbGVuZ2UudGV4dENvbnRlbnQgPVxuICAgICAgICB0aGlzLmNoYWxsZW5nZUlkeCA8IENIQUxMRU5HRVMubGVuZ3RoIC0gMSA/ICdORVhUIExWTCBcdTIxOTInIDogJ0FMTCBDTEVBUiBcdTIxQkEnO1xuICAgICAgdGhpcy5lbENvbXBpbGVCYW5uZXIuY2xhc3NMaXN0LmFkZCgndmlzaWJsZScpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25Db21waWxlQnVyc3QoKTogdm9pZCB7XG4gICAgY29uc3QgZWZmID0gdGhpcy5nZXRFZmZlY3RpdmVNYXRyaXgoKTtcbiAgICBjb25zdCBjZW50ZXIgPSB0aGlzLnJlbmRlcmVyLm1hdGhUb1NjcmVlbigoZWZmLmEgKyBlZmYuYikgKiAwLjUsIChlZmYuYyArIGVmZi5kKSAqIDAuNSk7XG4gICAgY29uc3QgY29sb3JzID0gWycjMTBiOTgxJywgJyMyMmQzZWUnLCAnI2Y1OWUwYicsICcjZjQzZjliJywgJyNhN2YzZDAnXTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDQyOyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IChNYXRoLlBJICogMiAqIGkpIC8gNDIgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjM1O1xuICAgICAgY29uc3Qgc3BlZWQgPSA3NSArIE1hdGgucmFuZG9tKCkgKiAyMTA7XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgeDogY2VudGVyLnN4LFxuICAgICAgICB5OiBjZW50ZXIuc3ksXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmcpICogc3BlZWQsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhbmcpICogc3BlZWQsXG4gICAgICAgIGxpZmU6IDAuNjUgKyBNYXRoLnJhbmRvbSgpICogMC40NSxcbiAgICAgICAgbWF4TGlmZTogMS4xLFxuICAgICAgICBzaXplOiA0ICsgTWF0aC5yYW5kb20oKSAqIDUsXG4gICAgICAgIGNvbG9yOiBjb2xvcnNbaSAlIGNvbG9ycy5sZW5ndGhdLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHN3YXBPcmRlcigpOiB2b2lkIHtcbiAgICB0aGlzLmNvbXBvc2VPcmRlciA9IHRoaXMuY29tcG9zZU9yZGVyID09PSAnQUInID8gJ0JBJyA6ICdBQic7XG4gICAgdGhpcy5tb3JwaEFuaW1UID0gLTE7XG4gICAgdGhpcy5hdWRpby5wbGF5T3JkZXJTd2FwKCk7XG4gICAgdGhpcy5jaGVja0NoYWxsZW5nZU1hdGNoKCk7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZFVJKCk6IHZvaWQge1xuICAgIGNvbnN0IGJ0blN0YXJ0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIGJ0blN0YXJ0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zdGFydEJlbmNoKCkpO1xuXG4gICAgdGhpcy5lbE1vZGVDaGFsbGVuZ2VzLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMubW9kZSA9ICdjaGFsbGVuZ2VzJztcbiAgICAgIHRoaXMubG9hZENoYWxsZW5nZSh0aGlzLmNoYWxsZW5nZUlkeCwgdHJ1ZSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmVsTW9kZVNhbmRib3guYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5tb2RlID0gJ3NhbmRib3gnO1xuICAgICAgdGhpcy5lbENvbXBpbGVCYW5uZXIuY2xhc3NMaXN0LnJlbW92ZSgndmlzaWJsZScpO1xuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxCdG5NdXRlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLnN5bmNVSSgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbEJ0blJlc2V0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5UHJlc2V0U25hcCgpO1xuICAgICAgdGhpcy5zZXRFZGl0ZWRNYXRyaXgoSURFTlRJVFkpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbEJ0bk1vcnBoLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5T3JkZXJTd2FwKCk7XG4gICAgICB0aGlzLm1vcnBoQW5pbVQgPSAwO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbEJ0bldhcnAuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy53YXJwRW5hYmxlZCA9ICF0aGlzLndhcnBFbmFibGVkO1xuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxCdG5SZWNlbnRlci5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLnJlbmRlcmVyLnJlc2V0VmlldygpO1xuICAgIH0pO1xuXG4gICAgLy8gQ2hhbGxlbmdlIGNvbnRyb2xzXG4gICAgKGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaC1wcmV2JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMubG9hZENoYWxsZW5nZSh0aGlzLmNoYWxsZW5nZUlkeCAtIDEsIHRydWUpO1xuICAgIH0pO1xuXG4gICAgKGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaC1uZXh0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMubG9hZENoYWxsZW5nZSh0aGlzLmNoYWxsZW5nZUlkeCArIDEsIHRydWUpO1xuICAgIH0pO1xuXG4gICAgKGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaC1oaW50LWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50KS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLmVsQ2hIaW50LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbi1lbCcpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbEJ0bk5leHRDaGFsbGVuZ2UuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5sb2FkQ2hhbGxlbmdlKHRoaXMuY2hhbGxlbmdlSWR4ICsgMSwgdHJ1ZSk7XG4gICAgfSk7XG5cbiAgICAvLyBFZGl0IG1vZGUgdG9nZ2xlIChNIHZzIEFcdTAwQjdCKVxuICAgIHRoaXMuZWxFZGl0U2luZ2xlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMuZWRpdE1vZGUgPSAnc2luZ2xlJztcbiAgICAgIHRoaXMuY2hlY2tDaGFsbGVuZ2VNYXRjaCgpO1xuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxFZGl0Q29tcG9zZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLmVkaXRNb2RlID0gJ2NvbXBvc2UnO1xuICAgICAgdGhpcy5jaGVja0NoYWxsZW5nZU1hdGNoKCk7XG4gICAgICB0aGlzLnN5bmNVSSgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbFRhYkEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5hY3RpdmVTbG90ID0gJ0EnO1xuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxUYWJCLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMuYWN0aXZlU2xvdCA9ICdCJztcbiAgICAgIHRoaXMuc3luY1VJKCk7XG4gICAgfSk7XG5cbiAgICAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zd2FwLW9yZGVyJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zd2FwT3JkZXIoKTtcbiAgICB9KTtcblxuICAgIC8vIE1hdHJpeCBlbnRyeSBpbnB1dHNcbiAgICBjb25zdCBlbnRyaWVzOiBBcnJheTxba2V5b2YgTWF0MiwgSFRNTElucHV0RWxlbWVudF0+ID0gW1xuICAgICAgWydhJywgdGhpcy5lbEluQV0sXG4gICAgICBbJ2InLCB0aGlzLmVsSW5CXSxcbiAgICAgIFsnYycsIHRoaXMuZWxJbkNdLFxuICAgICAgWydkJywgdGhpcy5lbEluRF0sXG4gICAgXTtcbiAgICBmb3IgKGNvbnN0IFtrZXksIGlucHV0XSBvZiBlbnRyaWVzKSB7XG4gICAgICBpbnB1dC5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgICAgY29uc3QgdmFsID0gcGFyc2VGbG9hdChpbnB1dC52YWx1ZSk7XG4gICAgICAgIGlmICghTnVtYmVyLmlzRmluaXRlKHZhbCkpIHJldHVybjtcbiAgICAgICAgY29uc3QgY3VyID0gY2xvbmVNYXQyKHRoaXMuZ2V0RWRpdGVkTWF0cml4KCkpO1xuICAgICAgICBjdXJba2V5XSA9IHZhbDtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5RWRpdFRpY2sodmFsKTtcbiAgICAgICAgdGhpcy5zZXRFZGl0ZWRNYXRyaXgoY3VyKTtcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vICsvLSBzdGVwcGVyc1xuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCcuc3RlcC1idG4nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICBjb25zdCBrZXkgPSBidG4uZGF0YXNldC5lbnRyeSBhcyBrZXlvZiBNYXQyO1xuICAgICAgICBjb25zdCBkZWx0YSA9IHBhcnNlRmxvYXQoYnRuLmRhdGFzZXQuZGVsdGEgfHwgJzAuNScpO1xuICAgICAgICBjb25zdCBjdXIgPSBjbG9uZU1hdDIodGhpcy5nZXRFZGl0ZWRNYXRyaXgoKSk7XG4gICAgICAgIGN1cltrZXldID0gcm91bmRDbGVhbihjbGFtcEVudHJ5KGN1cltrZXldICsgZGVsdGEpKTtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5RWRpdFRpY2soY3VyW2tleV0pO1xuICAgICAgICB0aGlzLnNldEVkaXRlZE1hdHJpeChjdXIpO1xuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICAvLyBQcmVzZXRzXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJy5wcmVzZXQtYnRuJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgICAgY29uc3QgcHJlc2V0ID0gYnRuLmRhdGFzZXQucHJlc2V0IHx8ICdpZGVudGl0eSc7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheVByZXNldFNuYXAoKTtcbiAgICAgICAgdGhpcy5zZXRFZGl0ZWRNYXRyaXgocHJlc2V0TWF0cml4KHByZXNldCkpO1xuICAgICAgfSk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRQb2ludGVyKCk6IHZvaWQge1xuICAgIGNvbnN0IGdldFBvcyA9IChlOiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIHJldHVybiB7IHN4OiBlLmNsaWVudFggLSByZWN0LmxlZnQsIHN5OiBlLmNsaWVudFkgLSByZWN0LnRvcCB9O1xuICAgIH07XG5cbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgY29uc3QgeyBzeCwgc3kgfSA9IGdldFBvcyhlKTtcbiAgICAgIGNvbnN0IGVmZiA9IHRoaXMuZ2V0RWZmZWN0aXZlTWF0cml4KCk7XG4gICAgICBjb25zdCBoaXQgPSB0aGlzLnJlbmRlcmVyLmhpdFRlc3RCYXNpc0hhbmRsZShzeCwgc3ksIGVmZik7XG5cbiAgICAgIGlmIChoaXQgJiYgdGhpcy5lZGl0TW9kZSA9PT0gJ3NpbmdsZScpIHtcbiAgICAgICAgdGhpcy5kcmFnVGFyZ2V0ID0gaGl0O1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5kcmFnVGFyZ2V0ID0gJ3Bhbic7XG4gICAgICB9XG4gICAgICB0aGlzLmxhc3RQb2ludGVyWCA9IHN4O1xuICAgICAgdGhpcy5sYXN0UG9pbnRlclkgPSBzeTtcbiAgICAgIHRoaXMuY2FudmFzLmNsYXNzTGlzdC5hZGQoJ2RyYWdnaW5nJyk7XG4gICAgICB0aGlzLmNhbnZhcy5zZXRQb2ludGVyQ2FwdHVyZShlLnBvaW50ZXJJZCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgICBjb25zdCB7IHN4LCBzeSB9ID0gZ2V0UG9zKGUpO1xuICAgICAgaWYgKCF0aGlzLmRyYWdUYXJnZXQpIHtcbiAgICAgICAgaWYgKHRoaXMuZWRpdE1vZGUgPT09ICdzaW5nbGUnKSB7XG4gICAgICAgICAgdGhpcy5ob3ZlclRhcmdldCA9IHRoaXMucmVuZGVyZXIuaGl0VGVzdEJhc2lzSGFuZGxlKHN4LCBzeSwgdGhpcy5nZXRFZmZlY3RpdmVNYXRyaXgoKSk7XG4gICAgICAgICAgdGhpcy5jYW52YXMuc3R5bGUuY3Vyc29yID0gdGhpcy5ob3ZlclRhcmdldCA/ICdwb2ludGVyJyA6ICdncmFiJztcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aGlzLmhvdmVyVGFyZ2V0ID0gbnVsbDtcbiAgICAgICAgICB0aGlzLmNhbnZhcy5zdHlsZS5jdXJzb3IgPSAnZ3JhYic7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICBpZiAodGhpcy5kcmFnVGFyZ2V0ID09PSAncGFuJykge1xuICAgICAgICB0aGlzLnJlbmRlcmVyLnBhblggKz0gc3ggLSB0aGlzLmxhc3RQb2ludGVyWDtcbiAgICAgICAgdGhpcy5yZW5kZXJlci5wYW5ZICs9IHN5IC0gdGhpcy5sYXN0UG9pbnRlclk7XG4gICAgICAgIHRoaXMubGFzdFBvaW50ZXJYID0gc3g7XG4gICAgICAgIHRoaXMubGFzdFBvaW50ZXJZID0gc3k7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgLy8gRGlyZWN0IGJhc2lzIHZlY3RvciBkcmFnZ2luZyBpbiBzaW5nbGUgbW9kZVxuICAgICAgY29uc3QgbWF0aFB0ID0gdGhpcy5yZW5kZXJlci5zY3JlZW5Ub01hdGgoc3gsIHN5KTtcbiAgICAgIGNvbnN0IHNuYXAgPSBlLnNoaWZ0S2V5ID8gMC4xIDogMC41O1xuICAgICAgY29uc3QgbnggPSByb3VuZENsZWFuKGNsYW1wRW50cnkoTWF0aC5yb3VuZChtYXRoUHQueCAvIHNuYXApICogc25hcCkpO1xuICAgICAgY29uc3QgbnkgPSByb3VuZENsZWFuKGNsYW1wRW50cnkoTWF0aC5yb3VuZChtYXRoUHQueSAvIHNuYXApICogc25hcCkpO1xuICAgICAgY29uc3QgY3VyID0gY2xvbmVNYXQyKHRoaXMubWF0TSk7XG4gICAgICBpZiAodGhpcy5kcmFnVGFyZ2V0ID09PSAnaScpIHtcbiAgICAgICAgaWYgKGN1ci5hICE9PSBueCB8fCBjdXIuYyAhPT0gbnkpIHtcbiAgICAgICAgICBjdXIuYSA9IG54O1xuICAgICAgICAgIGN1ci5jID0gbnk7XG4gICAgICAgICAgaWYgKHRoaXMubGFzdFRpY2tWYWwgIT09IG54ICsgbnkpIHtcbiAgICAgICAgICAgIHRoaXMubGFzdFRpY2tWYWwgPSBueCArIG55O1xuICAgICAgICAgICAgdGhpcy5hdWRpby5wbGF5RWRpdFRpY2sobnggKyBueSk7XG4gICAgICAgICAgfVxuICAgICAgICAgIHRoaXMuc2V0RWRpdGVkTWF0cml4KGN1cik7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAodGhpcy5kcmFnVGFyZ2V0ID09PSAnaicpIHtcbiAgICAgICAgaWYgKGN1ci5iICE9PSBueCB8fCBjdXIuZCAhPT0gbnkpIHtcbiAgICAgICAgICBjdXIuYiA9IG54O1xuICAgICAgICAgIGN1ci5kID0gbnk7XG4gICAgICAgICAgaWYgKHRoaXMubGFzdFRpY2tWYWwgIT09IG54ICsgbnkpIHtcbiAgICAgICAgICAgIHRoaXMubGFzdFRpY2tWYWwgPSBueCArIG55O1xuICAgICAgICAgICAgdGhpcy5hdWRpby5wbGF5RWRpdFRpY2sobnggKyBueSk7XG4gICAgICAgICAgfVxuICAgICAgICAgIHRoaXMuc2V0RWRpdGVkTWF0cml4KGN1cik7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9KTtcblxuICAgIGNvbnN0IGVuZERyYWcgPSAoKSA9PiB7XG4gICAgICB0aGlzLmRyYWdUYXJnZXQgPSBudWxsO1xuICAgICAgdGhpcy5jYW52YXMuY2xhc3NMaXN0LnJlbW92ZSgnZHJhZ2dpbmcnKTtcbiAgICB9O1xuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIGVuZERyYWcpO1xuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCBlbmREcmFnKTtcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgICAnd2hlZWwnLFxuICAgICAgKGUpID0+IHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBjb25zdCBmYWN0b3IgPSBlLmRlbHRhWSA8IDAgPyAxLjEgOiAwLjkxO1xuICAgICAgICB0aGlzLnJlbmRlcmVyLnNjYWxlID0gTWF0aC5tYXgoMzgsIE1hdGgubWluKDIwMCwgdGhpcy5yZW5kZXJlci5zY2FsZSAqIGZhY3RvcikpO1xuICAgICAgfSxcbiAgICAgIHsgcGFzc2l2ZTogZmFsc2UgfVxuICAgICk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRLZXlib2FyZCgpOiB2b2lkIHtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAoZS50YXJnZXQgaW5zdGFuY2VvZiBIVE1MSW5wdXRFbGVtZW50KSByZXR1cm47XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScgJiYgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5zdGFydEJlbmNoKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICBpZiAoZS5rZXkgPT09ICdyJyB8fCBlLmtleSA9PT0gJ1InKSB7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheVByZXNldFNuYXAoKTtcbiAgICAgICAgdGhpcy5zZXRFZGl0ZWRNYXRyaXgoSURFTlRJVFkpO1xuICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ3MnIHx8IGUua2V5ID09PSAnUycpIHtcbiAgICAgICAgaWYgKHRoaXMuZWRpdE1vZGUgPT09ICdjb21wb3NlJykgdGhpcy5zd2FwT3JkZXIoKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdtJyB8fCBlLmtleSA9PT0gJ00nKSB7XG4gICAgICAgIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgICB0aGlzLnN5bmNVSSgpO1xuICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJyAnKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5T3JkZXJTd2FwKCk7XG4gICAgICAgIHRoaXMubW9ycGhBbmltVCA9IDA7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNVSSgpOiB2b2lkIHtcbiAgICAvLyBUb3AgYmFyXG4gICAgdGhpcy5lbE1vZGVDaGFsbGVuZ2VzLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHRoaXMubW9kZSA9PT0gJ2NoYWxsZW5nZXMnKTtcbiAgICB0aGlzLmVsTW9kZVNhbmRib3guY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgdGhpcy5tb2RlID09PSAnc2FuZGJveCcpO1xuICAgIHRoaXMuZWxIdWRMdmwudGV4dENvbnRlbnQgPSBgJHt0aGlzLmNoYWxsZW5nZUlkeCArIDF9LyR7Q0hBTExFTkdFUy5sZW5ndGh9YDtcbiAgICB0aGlzLmVsSHVkU2NvcmUudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5zY29yZSk7XG5cbiAgICBjb25zdCBtdXRlZCA9IHRoaXMuYXVkaW8uaXNNdXRlZCgpO1xuICAgIHRoaXMuZWxCdG5NdXRlLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnTVVURUQnIDogJ1NGWCBPTic7XG4gICAgdGhpcy5lbEJ0bk11dGUuY2xhc3NMaXN0LnRvZ2dsZSgnbXV0ZWQnLCBtdXRlZCk7XG4gICAgdGhpcy5lbEJ0bldhcnAuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgdGhpcy53YXJwRW5hYmxlZCk7XG5cbiAgICAvLyBDaGFsbGVuZ2UgY2FyZFxuICAgIGNvbnN0IGlzQ2hhbGxlbmdlcyA9IHRoaXMubW9kZSA9PT0gJ2NoYWxsZW5nZXMnO1xuICAgIHRoaXMuZWxDaGFsbGVuZ2VQYW5lbC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4tZWwnLCAhaXNDaGFsbGVuZ2VzKTtcbiAgICB0aGlzLmVsTGVnVGFyZ2V0LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbi1lbCcsICFpc0NoYWxsZW5nZXMpO1xuICAgIGlmIChpc0NoYWxsZW5nZXMpIHtcbiAgICAgIGNvbnN0IGNoID0gQ0hBTExFTkdFU1t0aGlzLmNoYWxsZW5nZUlkeF07XG4gICAgICBjb25zdCBkb25lVGFnID0gdGhpcy5jb21wbGV0ZWRJZHMuaGFzKGNoLmlkKSA/ICcgXHUyNzEzJyA6ICcnO1xuICAgICAgdGhpcy5lbENoQmFkZ2UudGV4dENvbnRlbnQgPSBgQ0hBTExFTkdFICR7Y2guaWR9IC8gJHtDSEFMTEVOR0VTLmxlbmd0aH0ke2RvbmVUYWd9YDtcbiAgICAgIHRoaXMuZWxDaFRpdGxlLnRleHRDb250ZW50ID0gY2gudGl0bGU7XG4gICAgICB0aGlzLmVsQ2hEZXNjLnRleHRDb250ZW50ID0gY2guZGVzY3JpcHRpb247XG4gICAgICB0aGlzLmVsQ2hIaW50LnRleHRDb250ZW50ID0gY2guaGludDtcbiAgICAgIHRoaXMuZWxNYXRjaEZpbGwuc3R5bGUud2lkdGggPSBgJHt0aGlzLm1hdGNoQWNjdXJhY3l9JWA7XG4gICAgICB0aGlzLmVsTWF0Y2hQY3QudGV4dENvbnRlbnQgPSBgJHt0aGlzLm1hdGNoQWNjdXJhY3l9JWA7XG4gICAgfVxuXG4gICAgLy8gRWRpdCBtb2RlICYgQ29tcG9zZSBjb250cm9sc1xuICAgIHRoaXMuZWxFZGl0U2luZ2xlLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHRoaXMuZWRpdE1vZGUgPT09ICdzaW5nbGUnKTtcbiAgICB0aGlzLmVsRWRpdENvbXBvc2UuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgdGhpcy5lZGl0TW9kZSA9PT0gJ2NvbXBvc2UnKTtcbiAgICB0aGlzLmVsQ29tcG9zZUNvbnRyb2xzLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbi1lbCcsIHRoaXMuZWRpdE1vZGUgIT09ICdjb21wb3NlJyk7XG5cbiAgICBjb25zdCBlZGl0ZWQgPSB0aGlzLmdldEVkaXRlZE1hdHJpeCgpO1xuICAgIGNvbnN0IGVmZiA9IHRoaXMuZ2V0RWZmZWN0aXZlTWF0cml4KCk7XG5cbiAgICBpZiAodGhpcy5lZGl0TW9kZSA9PT0gJ2NvbXBvc2UnKSB7XG4gICAgICB0aGlzLmVsVGFiQS5jbGFzc05hbWUgPSBgbWF0LXRhYiAke3RoaXMuYWN0aXZlU2xvdCA9PT0gJ0EnID8gJ2FjdGl2ZS1hJyA6ICcnfWA7XG4gICAgICB0aGlzLmVsVGFiQi5jbGFzc05hbWUgPSBgbWF0LXRhYiAke3RoaXMuYWN0aXZlU2xvdCA9PT0gJ0InID8gJ2FjdGl2ZS1iJyA6ICcnfWA7XG4gICAgICB0aGlzLmVsT3JkZXJMYWJlbC50ZXh0Q29udGVudCA9IHRoaXMuY29tcG9zZU9yZGVyID09PSAnQUInID8gJ0EgXHUwMEI3IEInIDogJ0IgXHUwMEI3IEEnO1xuICAgICAgdGhpcy5lbFByb2R1Y3RFcS50ZXh0Q29udGVudCA9IGBNPSR7dGhpcy5jb21wb3NlT3JkZXIgPT09ICdBQicgPyAnQVx1MDBCN0InIDogJ0JcdTAwQjdBJ309WyR7Zm10TnVtKGVmZi5hLCAxKX0sJHtmbXROdW0oZWZmLmIsIDEpfTsgJHtmbXROdW0oZWZmLmMsIDEpfSwke2ZtdE51bShlZmYuZCwgMSl9XWA7XG4gICAgICBjb25zdCBjb21tdXRlcyA9IG1hdHJpY2VzQ29tbXV0ZSh0aGlzLm1hdEEsIHRoaXMubWF0Qik7XG4gICAgICB0aGlzLmVsQ29tbXV0ZUJhZGdlLnRleHRDb250ZW50ID0gY29tbXV0ZXMgPyAnQUIgPSBCQScgOiAnQUIgXHUyMjYwIEJBJztcbiAgICAgIHRoaXMuZWxDb21tdXRlQmFkZ2UuY2xhc3NOYW1lID0gYGNvbW11dGUtcGlsbCAke2NvbW11dGVzID8gJ2VxJyA6ICduZXEnfWA7XG4gICAgICB0aGlzLmVsQ29sSUxhYmVsLnRleHRDb250ZW50ID0gYCR7dGhpcy5hY3RpdmVTbG90fSBDb2wgMWA7XG4gICAgICB0aGlzLmVsQ29sSkxhYmVsLnRleHRDb250ZW50ID0gYCR7dGhpcy5hY3RpdmVTbG90fSBDb2wgMmA7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZWxDb2xJTGFiZWwudGV4dENvbnRlbnQgPSAnXHUwMEVFIChhLCBjKSc7XG4gICAgICB0aGlzLmVsQ29sSkxhYmVsLnRleHRDb250ZW50ID0gJ1x1MDEzNSAoYiwgZCknO1xuICAgIH1cblxuICAgIC8vIE9ubHkgdXBkYXRlIGlucHV0cyBpZiBub3QgYWN0aXZlbHkgZm9jdXNlZCAocHJldmVudHMgdHlwaW5nIGp1bXApXG4gICAgaWYgKGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgIT09IHRoaXMuZWxJbkEpIHRoaXMuZWxJbkEudmFsdWUgPSBmbXROdW0oZWRpdGVkLmEsIDIpO1xuICAgIGlmIChkb2N1bWVudC5hY3RpdmVFbGVtZW50ICE9PSB0aGlzLmVsSW5CKSB0aGlzLmVsSW5CLnZhbHVlID0gZm10TnVtKGVkaXRlZC5iLCAyKTtcbiAgICBpZiAoZG9jdW1lbnQuYWN0aXZlRWxlbWVudCAhPT0gdGhpcy5lbEluQykgdGhpcy5lbEluQy52YWx1ZSA9IGZtdE51bShlZGl0ZWQuYywgMik7XG4gICAgaWYgKGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgIT09IHRoaXMuZWxJbkQpIHRoaXMuZWxJbkQudmFsdWUgPSBmbXROdW0oZWRpdGVkLmQsIDIpO1xuXG4gICAgLy8gRGV0ZXJtaW5hbnQgcGFuZWwgKGFsd2F5cyByZWZsZWN0cyBlZmZlY3RpdmUgbWF0cml4IE0pXG4gICAgY29uc3QgZGV0ID0gZGV0TWF0MihlZmYpO1xuICAgIGNvbnN0IGFic0RldCA9IE1hdGguYWJzKGRldCk7XG4gICAgdGhpcy5lbERldFZhbC50ZXh0Q29udGVudCA9IGZtdE51bShkZXQsIDIpO1xuICAgIHRoaXMuZWxEZXRFcS50ZXh0Q29udGVudCA9IGBkZXQoTSkgPSAoJHtmbXROdW0oZWZmLmEsIDEpfSkoJHtmbXROdW0oZWZmLmQsIDEpfSkgXHUyMjEyICgke2ZtdE51bShlZmYuYiwgMSl9KSgke2ZtdE51bShlZmYuYywgMSl9KWA7XG4gICAgdGhpcy5lbERldEFyZWEudGV4dENvbnRlbnQgPSBgQXJlYSBcdTAwRDcke2ZtdE51bShhYnNEZXQsIDIpfWA7XG5cbiAgICBpZiAoYWJzRGV0IDwgMC4wMDUpIHtcbiAgICAgIHRoaXMuZWxEZXRWYWwuY2xhc3NOYW1lID0gJ2RldC1iaWcgemVybyc7XG4gICAgICB0aGlzLmVsRGV0U3RhdHVzLmNsYXNzTmFtZSA9ICdkZXQtc3RhdHVzIHplcm8nO1xuICAgICAgdGhpcy5lbERldFN0YXR1cy50ZXh0Q29udGVudCA9ICdTSU5HVUxBUiAvIENPTExBUFNFRCAoZGV0ID0gMCknO1xuICAgICAgdGhpcy5lbERldEV4cGxhaW4udGV4dENvbnRlbnQgPSAnU3BhY2UgY29sbGFwc2VzIHRvIGEgMUQgbGluZSBvciBwb2ludCBcdTIwMTQgYXJlYSBzaHJpbmtzIHRvIDBcdTAwRDcuJztcbiAgICB9IGVsc2UgaWYgKGRldCA8IDApIHtcbiAgICAgIHRoaXMuZWxEZXRWYWwuY2xhc3NOYW1lID0gJ2RldC1iaWcgbmVnJztcbiAgICAgIHRoaXMuZWxEZXRTdGF0dXMuY2xhc3NOYW1lID0gJ2RldC1zdGF0dXMgbmVnJztcbiAgICAgIHRoaXMuZWxEZXRTdGF0dXMudGV4dENvbnRlbnQgPSAnT1JJRU5UQVRJT04gRkxJUFBFRCAoZGV0IDwgMCknO1xuICAgICAgdGhpcy5lbERldEV4cGxhaW4udGV4dENvbnRlbnQgPSBgTWlycm9yZWQhIFVuaXQgc3F1YXJlIGZsaXBzIGFuZCBzY2FsZXMgYXJlYSBieSAke2ZtdE51bShhYnNEZXQsIDIpfVx1MDBENy5gO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmVsRGV0VmFsLmNsYXNzTmFtZSA9ICdkZXQtYmlnJztcbiAgICAgIHRoaXMuZWxEZXRTdGF0dXMuY2xhc3NOYW1lID0gJ2RldC1zdGF0dXMnO1xuICAgICAgdGhpcy5lbERldFN0YXR1cy50ZXh0Q29udGVudCA9ICdQUkVTRVJWRVMgT1JJRU5UQVRJT04nO1xuICAgICAgdGhpcy5lbERldEV4cGxhaW4udGV4dENvbnRlbnQgPSBgVW5pdCBzcXVhcmUgYXJlYSBzY2FsZXMgYnkgZXhhY3RseSB8ZGV0KE0pfCA9ICR7Zm10TnVtKGFic0RldCwgMil9XHUwMEQ3LmA7XG4gICAgfVxuXG4gICAgdGhpcy5zeW5jV2luZG93U3RhdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3RlcFNpbXVsYXRpb24oZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMudGltZSArPSBkdDtcblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgICAgLy8gTGl2ZSBhbmltYXRlZCBzaG93Y2FzZSBiZWhpbmQgdGl0bGUgc2NyZWVuXG4gICAgICBjb25zdCBwaGFzZSA9IHRoaXMudGltZSAqIDAuNTU7XG4gICAgICBjb25zdCBzID0gMS4yNSArIDAuMzUgKiBNYXRoLnNpbihwaGFzZSk7XG4gICAgICBjb25zdCBhbmcgPSBNYXRoLnNpbihwaGFzZSAqIDAuNykgKiAwLjQ4O1xuICAgICAgY29uc3Qgc2ggPSBNYXRoLnNpbihwaGFzZSAqIDEuMSkgKiAwLjQ1O1xuICAgICAgY29uc3QgYyA9IE1hdGguY29zKGFuZyk7XG4gICAgICBjb25zdCBzbiA9IE1hdGguc2luKGFuZyk7XG4gICAgICB0aGlzLmRpc3BsYXlNID0ge1xuICAgICAgICBhOiBzICogYyxcbiAgICAgICAgYjogLXMgKiBzbiArIHNoLFxuICAgICAgICBjOiBzICogc24sXG4gICAgICAgIGQ6IHMgKiBjLFxuICAgICAgfTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgdGFyZ2V0RWZmID0gdGhpcy5nZXRFZmZlY3RpdmVNYXRyaXgoKTtcbiAgICAgIGlmICh0aGlzLm1vcnBoQW5pbVQgPj0gMCkge1xuICAgICAgICB0aGlzLm1vcnBoQW5pbVQgKz0gZHQgKiAxLjE1O1xuICAgICAgICBjb25zdCBjbGFtcGVkID0gTWF0aC5taW4oMSwgdGhpcy5tb3JwaEFuaW1UKTtcbiAgICAgICAgLy8gU21vb3Roc3RlcCBlYXNpbmcgZnJvbSBJIC0+IHRhcmdldEVmZlxuICAgICAgICBjb25zdCBlYXNlID0gY2xhbXBlZCAqIGNsYW1wZWQgKiAoMyAtIDIgKiBjbGFtcGVkKTtcbiAgICAgICAgdGhpcy5kaXNwbGF5TSA9IGxlcnBNYXQyKElERU5USVRZLCB0YXJnZXRFZmYsIGVhc2UpO1xuICAgICAgICBpZiAoY2xhbXBlZCA+PSAxKSB7XG4gICAgICAgICAgdGhpcy5tb3JwaEFuaW1UID0gLTE7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IGJsZW5kID0gMSAtIE1hdGguZXhwKC1kdCAqIDE0KTtcbiAgICAgICAgdGhpcy5kaXNwbGF5TSA9IGxlcnBNYXQyKHRoaXMuZGlzcGxheU0sIHRhcmdldEVmZiwgYmxlbmQpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBjb21waWxlIGZsYXNoICYgcGFydGljbGVzXG4gICAgaWYgKHRoaXMuY29tcGlsZUZsYXNoID4gMCkge1xuICAgICAgdGhpcy5jb21waWxlRmxhc2ggPSBNYXRoLm1heCgwLCB0aGlzLmNvbXBpbGVGbGFzaCAtIGR0ICogMS42KTtcbiAgICB9XG4gICAgZm9yIChsZXQgaSA9IHRoaXMucGFydGljbGVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5wYXJ0aWNsZXNbaV07XG4gICAgICBwLnggKz0gcC52eCAqIGR0O1xuICAgICAgcC55ICs9IHAudnkgKiBkdDtcbiAgICAgIHAudnggKj0gMSAtIGR0ICogMi41O1xuICAgICAgcC52eSAqPSAxIC0gZHQgKiAyLjU7XG4gICAgICBwLmxpZmUgLT0gZHQ7XG4gICAgICBpZiAocC5saWZlIDw9IDApIHtcbiAgICAgICAgdGhpcy5wYXJ0aWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyRnJhbWUoKTogdm9pZCB7XG4gICAgY29uc3QgdGFyZ2V0TSA9XG4gICAgICB0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIHRoaXMubW9kZSA9PT0gJ2NoYWxsZW5nZXMnXG4gICAgICAgID8gQ0hBTExFTkdFU1t0aGlzLmNoYWxsZW5nZUlkeF0udGFyZ2V0XG4gICAgICAgIDogbnVsbDtcbiAgICB0aGlzLnJlbmRlcmVyLnJlbmRlcih7XG4gICAgICBtYXRyaXg6IHRoaXMuZGlzcGxheU0sXG4gICAgICB0YXJnZXRNYXRyaXg6IHRhcmdldE0sXG4gICAgICB0aW1lOiB0aGlzLnRpbWUsXG4gICAgICB3YXJwRW5hYmxlZDogdGhpcy53YXJwRW5hYmxlZCxcbiAgICAgIGNvbXBpbGVGbGFzaDogdGhpcy5jb21waWxlRmxhc2gsXG4gICAgICBwYXJ0aWNsZXM6IHRoaXMucGFydGljbGVzLFxuICAgICAgZHJhZ1RhcmdldDogdGhpcy5kcmFnVGFyZ2V0ID09PSAnaScgfHwgdGhpcy5kcmFnVGFyZ2V0ID09PSAnaicgPyB0aGlzLmRyYWdUYXJnZXQgOiBudWxsLFxuICAgICAgaG92ZXJUYXJnZXQ6IHRoaXMuaG92ZXJUYXJnZXQsXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGxvb3AgPSAobm93OiBudW1iZXIpOiB2b2lkID0+IHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKDAuMDUsIE1hdGgubWF4KDAuMDAxLCAobm93IC0gdGhpcy5sYXN0UmFmVGltZSkgLyAxMDAwKSk7XG4gICAgdGhpcy5sYXN0UmFmVGltZSA9IG5vdztcbiAgICBpZiAoIXRoaXMucGF1c2VkKSB7XG4gICAgICB0aGlzLnN0ZXBTaW11bGF0aW9uKGR0KTtcbiAgICB9XG4gICAgdGhpcy5yZW5kZXJGcmFtZSgpO1xuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aGlzLmxvb3ApO1xuICB9O1xuXG4gIHByaXZhdGUgc3luY1dpbmRvd1N0YXRlKCk6IHZvaWQge1xuICAgIGlmICghd2luZG93LmdhbWUpIHJldHVybjtcbiAgICBjb25zdCBlZmYgPSB0aGlzLmdldEVmZmVjdGl2ZU1hdHJpeCgpO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlID0ge1xuICAgICAgc2NyZWVuOiB0aGlzLnNjcmVlbixcbiAgICAgIG1vZGU6IHRoaXMubW9kZSxcbiAgICAgIGVkaXRNb2RlOiB0aGlzLmVkaXRNb2RlLFxuICAgICAgY29tcG9zZU9yZGVyOiB0aGlzLmNvbXBvc2VPcmRlcixcbiAgICAgIHNjb3JlOiB0aGlzLnNjb3JlLFxuICAgICAgbGl2ZXM6IDMsXG4gICAgICBjaGFsbGVuZ2VJbmRleDogdGhpcy5jaGFsbGVuZ2VJZHgsXG4gICAgICBjb21wbGV0ZWRDb3VudDogdGhpcy5jb21wbGV0ZWRJZHMuc2l6ZSxcbiAgICAgIG1hdGNoQWNjdXJhY3k6IHRoaXMubWF0Y2hBY2N1cmFjeSxcbiAgICAgIGRldGVybWluYW50OiByb3VuZENsZWFuKGRldE1hdDIoZWZmKSksXG4gICAgICBtYXRyaXg6IGNsb25lTWF0MihlZmYpLFxuICAgICAgcGxheWVyOiB7IHg6IGVmZi5hLCB5OiBlZmYuYyB9LFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGV4cG9zZVdpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICB3aW5kb3cuZ2FtZSA9IHtcbiAgICAgIHN0YXRlOiB7XG4gICAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICAgIG1vZGU6IHRoaXMubW9kZSxcbiAgICAgICAgZWRpdE1vZGU6IHRoaXMuZWRpdE1vZGUsXG4gICAgICAgIGNvbXBvc2VPcmRlcjogdGhpcy5jb21wb3NlT3JkZXIsXG4gICAgICAgIHNjb3JlOiB0aGlzLnNjb3JlLFxuICAgICAgICBsaXZlczogMyxcbiAgICAgICAgY2hhbGxlbmdlSW5kZXg6IHRoaXMuY2hhbGxlbmdlSWR4LFxuICAgICAgICBjb21wbGV0ZWRDb3VudDogdGhpcy5jb21wbGV0ZWRJZHMuc2l6ZSxcbiAgICAgICAgbWF0Y2hBY2N1cmFjeTogdGhpcy5tYXRjaEFjY3VyYWN5LFxuICAgICAgICBkZXRlcm1pbmFudDogMSxcbiAgICAgICAgbWF0cml4OiBjbG9uZU1hdDIoSURFTlRJVFkpLFxuICAgICAgICBwbGF5ZXI6IHsgeDogMSwgeTogMCB9LFxuICAgICAgfSxcbiAgICAgIHNpbTogKHNlY29uZHM6IG51bWJlcikgPT4ge1xuICAgICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGguY2VpbChzZWNvbmRzIC8gKDEgLyA2MCkpKTtcbiAgICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICAgIHRoaXMuc3RlcFNpbXVsYXRpb24oZHQpO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMucmVuZGVyRnJhbWUoKTtcbiAgICAgICAgdGhpcy5zeW5jV2luZG93U3RhdGUoKTtcbiAgICAgIH0sXG4gICAgICBwYXVzZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lOiAoKSA9PiB7XG4gICAgICAgIHRoaXMucGF1c2VkID0gZmFsc2U7XG4gICAgICB9LFxuICAgICAgc2V0TWF0cml4OiAobTogTWF0MikgPT4ge1xuICAgICAgICB0aGlzLnNldEVkaXRlZE1hdHJpeChtKTtcbiAgICAgIH0sXG4gICAgICBzd2FwT3JkZXI6ICgpID0+IHtcbiAgICAgICAgdGhpcy5zd2FwT3JkZXIoKTtcbiAgICAgIH0sXG4gICAgICBzdGFydEJlbmNoOiAoKSA9PiB7XG4gICAgICAgIHRoaXMuc3RhcnRCZW5jaCgpO1xuICAgICAgfSxcbiAgICB9O1xuICB9XG59XG5cbnZvaWQgZG9jdW1lbnQuZm9udHMucmVhZHkudGhlbigoKSA9PiB7XG4gIG5ldyBNYXRyaXhTaGFkZXJCZW5jaEFwcCgpO1xufSk7XG4iXSwKICAibWFwcGluZ3MiOiAiOztBQTREQSxNQUFNLDBCQUEwQjtBQUdoQyxNQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxXQUFTLGdCQUE4QztBQUNyRCxXQUFRLFdBQStDO0FBQUEsRUFDekQ7QUFFQSxXQUFTLGdCQUNQLFNBQ0EsSUFDWTtBQUNaLFFBQUksaUJBQWlCLElBQUksT0FBTyxHQUFHO0FBQ2pDLGFBQU8sUUFBUSxPQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLElBQzNEO0FBQ0EsV0FBTyxJQUFJLFFBQVcsQ0FBQyxTQUFTLFdBQVc7QUFDekMsVUFBSSxVQUFVO0FBQ2QsWUFBTSxRQUFRLFdBQVcsTUFBTTtBQUM3QixZQUFJLFFBQVM7QUFDYixrQkFBVTtBQUNWLHlCQUFpQixJQUFJLE9BQU87QUFDNUIsZ0JBQVE7QUFBQSxVQUNOO0FBQUEsUUFDRjtBQUNBLGVBQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsTUFDNUMsR0FBRyx1QkFBdUI7QUFFMUIsY0FBUSxRQUFRLEVBQ2IsS0FBSyxFQUFFLEVBQ1A7QUFBQSxRQUNDLENBQUMsVUFBVTtBQUNULHVCQUFhLEtBQUs7QUFDbEIsY0FBSSxDQUFDLFNBQVM7QUFDWixzQkFBVTtBQUNWLG9CQUFRLEtBQUs7QUFBQSxVQUNmO0FBQUEsUUFDRjtBQUFBLFFBQ0EsQ0FBQyxRQUFRO0FBQ1AsdUJBQWEsS0FBSztBQUNsQixjQUFJLENBQUMsU0FBUztBQUNaLHNCQUFVO0FBQ1YsbUJBQU8sR0FBRztBQUFBLFVBQ1o7QUFBQSxRQUNGO0FBQUEsTUFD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
