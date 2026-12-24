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
  var StationAudio = class {
    audio;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.38,
        sfxVolume: 0.72,
        muteStorageKey: "sfw_muted",
        defaultSfxMinGapMs: 45
      });
    }
    async preload() {
      if (this.loaded) return;
      this.loaded = true;
      await this.audio.load({
        bgm: "assets/audio/orbital_bgm.mp3",
        click: "assets/audio/sfx_click.wav",
        filter: "assets/audio/sfx_filter.wav",
        scan: "assets/audio/sfx_scan.wav",
        correct: "assets/audio/sfx_correct.wav",
        error: "assets/audio/sfx_error.wav",
        flare: "assets/audio/sfx_flare.wav",
        signal_lock: "assets/audio/sfx_signal_lock.wav",
        mission_complete: "assets/audio/sfx_mission_complete.wav"
      });
    }
    unlockAndStartBgm() {
      this.audio.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.36, fadeMs: 900 });
      }
    }
    play(key, opts) {
      this.audio.unlock();
      this.audio.playSfx(key, opts);
    }
    toggleMute() {
      const next = this.audio.toggleMute();
      return next;
    }
    isMuted() {
      return this.audio.isMuted();
    }
  };

  // src/flarePuzzle.ts
  var FlarePuzzle = class {
    canvas;
    ctx;
    freqInput;
    ampInput;
    phaseInput;
    freqValEl;
    ampValEl;
    phaseValEl;
    lockPctEl;
    lockFillEl;
    lockBtn;
    target = { freq: 3, amp: 0.75, phase: 1.6 };
    current = { freq: 1.5, amp: 0.45, phase: 0.2 };
    lockPct = 0;
    holdLockTimer = 0;
    solved = false;
    onSolved;
    onSliderMove;
    constructor(onSolved, onSliderMove) {
      this.onSolved = onSolved;
      this.onSliderMove = onSliderMove;
      this.canvas = document.getElementById("flare-canvas");
      const ctx = this.canvas.getContext("2d");
      if (!ctx) throw new Error("Could not initialize flare canvas");
      this.ctx = ctx;
      this.freqInput = document.getElementById("slider-freq");
      this.ampInput = document.getElementById("slider-amp");
      this.phaseInput = document.getElementById("slider-phase");
      this.freqValEl = document.getElementById("val-freq");
      this.ampValEl = document.getElementById("val-amp");
      this.phaseValEl = document.getElementById("val-phase");
      this.lockPctEl = document.getElementById("flare-lock-pct");
      this.lockFillEl = document.getElementById("flare-lock-fill");
      this.lockBtn = document.getElementById("btn-flare-lock");
      const handleInput = () => {
        this.current.freq = parseFloat(this.freqInput.value);
        this.current.amp = parseFloat(this.ampInput.value);
        this.current.phase = parseFloat(this.phaseInput.value);
        this.syncLabels();
        this.updateLockMetric();
        this.onSliderMove();
      };
      this.freqInput.addEventListener("input", handleInput);
      this.ampInput.addEventListener("input", handleInput);
      this.phaseInput.addEventListener("input", handleInput);
      this.lockBtn.addEventListener("click", () => {
        if (this.lockPct >= 90 && !this.solved) {
          this.completeSolve();
        }
      });
    }
    configure(target) {
      this.target = { ...target };
      this.solved = false;
      this.holdLockTimer = 0;
      this.current = {
        freq: target.freq > 3 ? 1.6 : 4.2,
        amp: target.amp > 0.65 ? 0.4 : 0.9,
        phase: Number(((target.phase + 2.4) % 6.2).toFixed(1))
      };
      this.freqInput.value = String(this.current.freq);
      this.ampInput.value = String(this.current.amp);
      this.phaseInput.value = String(this.current.phase);
      this.syncLabels();
      this.updateLockMetric();
    }
    solveImmediately() {
      this.current = { ...this.target };
      this.freqInput.value = String(this.current.freq);
      this.ampInput.value = String(this.current.amp);
      this.phaseInput.value = String(this.current.phase);
      this.syncLabels();
      this.updateLockMetric();
      this.completeSolve();
    }
    getLockPct() {
      return Math.round(this.lockPct);
    }
    syncLabels() {
      this.freqValEl.textContent = this.current.freq.toFixed(1);
      this.ampValEl.textContent = this.current.amp.toFixed(2);
      this.phaseValEl.textContent = this.current.phase.toFixed(1);
    }
    updateLockMetric() {
      const df = Math.abs(this.current.freq - this.target.freq) / 2.2;
      const da = Math.abs(this.current.amp - this.target.amp) / 0.55;
      let dPhase = Math.abs(this.current.phase - this.target.phase) % (Math.PI * 2);
      if (dPhase > Math.PI) dPhase = Math.PI * 2 - dPhase;
      const dp = dPhase / 2.4;
      const err = Math.sqrt(df * df * 0.45 + da * da * 0.25 + dp * dp * 0.3);
      this.lockPct = Math.max(0, Math.min(100, Math.round((1 - err) * 100)));
      this.lockPctEl.textContent = `${this.lockPct}%`;
      this.lockFillEl.style.width = `${this.lockPct}%`;
      this.lockPctEl.style.color = this.lockPct >= 90 ? "#34d399" : this.lockPct >= 70 ? "#22d3ee" : "#f59e0b";
      this.lockBtn.disabled = this.lockPct < 90;
    }
    completeSolve() {
      if (this.solved) return;
      this.solved = true;
      this.lockPct = 100;
      this.lockPctEl.textContent = "100% LOCKED";
      this.lockFillEl.style.width = "100%";
      this.onSolved();
    }
    updateAndRender(dt, time) {
      if (!this.solved && this.lockPct >= 95) {
        this.holdLockTimer += dt;
        if (this.holdLockTimer >= 0.35) {
          this.completeSolve();
        }
      } else {
        this.holdLockTimer = 0;
      }
      const w = this.canvas.width;
      const h = this.canvas.height;
      const midY = h / 2;
      const maxAmpPx = h * 0.37;
      const { ctx } = this;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#040b14";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(34, 211, 238, 0.14)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += w / 10) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += h / 4) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(34, 211, 238, 0.35)";
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();
      const scroll = time * 2.2;
      const residualScale = Math.max(0.03, (100 - this.lockPct) / 100);
      ctx.save();
      ctx.strokeStyle = `rgba(245, 158, 11, ${0.22 + residualScale * 0.45})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const nx = x / w * Math.PI * 2;
        const yT = Math.sin(nx * this.target.freq + this.target.phase + scroll) * this.target.amp;
        const yC = Math.sin(nx * this.current.freq + this.current.phase + scroll) * this.current.amp;
        const y = midY - (yT - yC) * maxAmpPx * 0.7;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const nx = x / w * Math.PI * 2;
        const y = midY - Math.sin(nx * this.target.freq + this.target.phase + scroll) * this.target.amp * maxAmpPx;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = this.lockPct >= 90 ? "#6ee7b7" : "#22d3ee";
      ctx.lineWidth = 3;
      ctx.shadowColor = this.lockPct >= 90 ? "#34d399" : "#22d3ee";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const nx = x / w * Math.PI * 2;
        const y = midY - Math.sin(nx * this.current.freq + this.current.phase + scroll) * this.current.amp * maxAmpPx;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  // src/missions.ts
  var COL_LABELS = "ABCDEFGHIJ";
  function round2(n) {
    return Math.round(n * 100) / 100;
  }
  function computeNdvi(red, nir) {
    const denom = nir + red;
    if (denom <= 1e-4) return 0;
    return round2((nir - red) / denom);
  }
  function makeSample(zoneClass, seed, exactPair) {
    if (exactPair) {
      const [red2, nir2] = exactPair;
      return {
        red: round2(red2),
        nir: round2(nir2),
        ndvi: computeNdvi(red2, nir2),
        zoneClass
      };
    }
    const jitter = (Math.sin(seed * 12.9898) * 43758.5453 % 1 + 1) % 1;
    const jitter2 = (Math.sin(seed * 78.233 + 1.7) * 24634.6345 % 1 + 1) % 1;
    if (zoneClass === "water") {
      const red2 = round2(0.14 + jitter * 0.06);
      const nir2 = round2(0.05 + jitter2 * 0.04);
      return { red: red2, nir: nir2, ndvi: computeNdvi(red2, nir2), zoneClass: "water" };
    }
    if (zoneClass === "healthy") {
      const red2 = round2(0.08 + jitter * 0.06);
      const nir2 = round2(0.68 + jitter2 * 0.16);
      return { red: red2, nir: nir2, ndvi: computeNdvi(red2, nir2), zoneClass: "healthy" };
    }
    if (zoneClass === "drought") {
      const red2 = round2(0.24 + jitter * 0.08);
      const nir2 = round2(0.5 + jitter2 * 0.1);
      return { red: red2, nir: nir2, ndvi: computeNdvi(red2, nir2), zoneClass: "drought" };
    }
    const red = round2(0.36 + jitter * 0.08);
    const nir = round2(0.41 + jitter2 * 0.07);
    return { red, nir, ndvi: computeNdvi(red, nir), zoneClass: "logging" };
  }
  var BLUEPRINTS = [
    {
      id: "emerald_basin",
      index: 0,
      name: "Emerald Basin",
      regionSubtitle: "Tropical Rainforest \u2014 Logging Patrol",
      imagePath: "assets/backgrounds/biome_amazon.png",
      cellAreaKm2: 1,
      year1Label: "2024",
      year2Label: "2025",
      // Diagonal river matching biome_amazon.png (bottom-left to top-right)
      waterCoords: [
        "A10",
        "B9",
        "B10",
        "C8",
        "C9",
        "D7",
        "D8",
        "E6",
        "E7",
        "F5",
        "F6",
        "G4",
        "G5",
        "H3",
        "H4",
        "I2",
        "J1",
        "J2"
      ],
      pass1Drought: ["B3", "C3", "B4"],
      // 3 cells stressed in Yr 1; B4 & C3 recover in Yr 2!
      pass1Logging: ["G8", "H8"],
      // Pre-existing clearing in Yr 1
      // Year 2: 4 NEW logging cells (F8, F9, G9, H9), 3 NEW drought cells (A2, B2, C2), 2 REGROWTH cells (B4, C3)
      pass2Drought: ["B3", "A2", "B2", "C2"],
      pass2Logging: ["G8", "H8", "F8", "F9", "G9", "H9"],
      flaggedPairs: {
        // (0.40 - 0.34) / (0.40 + 0.34) = 0.06 / 0.74 = 0.08 -> Illegal Logging
        F8: { red: 0.34, nir: 0.4, cls: "logging" },
        // (0.56 - 0.24) / (0.56 + 0.24) = 0.32 / 0.80 = 0.40 -> Drought Stress
        B2: { red: 0.24, nir: 0.56, cls: "drought" },
        // (0.76 - 0.14) / (0.76 + 0.14) = 0.62 / 0.90 = 0.69 -> Healthy Canopy / Regrowth
        C3: { red: 0.14, nir: 0.76, cls: "healthy" }
      },
      flareTriggerAfterVerified: 1,
      flareTarget: { freq: 3, amp: 0.75, phase: 1.6 }
    },
    {
      id: "estuary_delta",
      index: 1,
      name: "Estuary Delta",
      regionSubtitle: "Coastal Mangrove \u2014 Regrowth Survey",
      imagePath: "assets/backgrounds/biome_mangrove.png",
      cellAreaKm2: 2,
      year1Label: "2024",
      year2Label: "2025",
      // Coastal ocean along right side + estuary channels matching biome_mangrove.png
      waterCoords: [
        "I1",
        "J1",
        "I2",
        "J2",
        "I3",
        "J3",
        "I4",
        "J4",
        "I5",
        "J5",
        "I6",
        "J6",
        "I7",
        "J7",
        "I8",
        "J8",
        "I9",
        "J9",
        "I10",
        "J10",
        "H5",
        "H6",
        "G6",
        "F7",
        "E8"
      ],
      // Yr 1 had 5 degraded/cleared coastal plots & 2 drought plots
      pass1Drought: ["C2", "D2", "C3", "D3"],
      pass1Logging: ["B7", "B8", "C8", "F4"],
      // Yr 2: 3 NEW logging (A4, A5, B5), 2 NEW drought (E2, E3), 4 REGROWTH (C2, D2, C3, F4)
      pass2Drought: ["D3", "E2", "E3"],
      pass2Logging: ["B7", "B8", "C8", "A4", "A5", "B5"],
      flaggedPairs: {
        // (0.45 - 0.35) / (0.45 + 0.35) = 0.10 / 0.80 = 0.13 -> Illegal Logging
        A4: { red: 0.35, nir: 0.45, cls: "logging" },
        // (0.54 - 0.26) / (0.54 + 0.26) = 0.28 / 0.80 = 0.35 -> Drought Stress
        E2: { red: 0.26, nir: 0.54, cls: "drought" },
        // (0.80 - 0.10) / (0.80 + 0.10) = 0.70 / 0.90 = 0.78 -> Mangrove Regrowth
        F4: { red: 0.1, nir: 0.8, cls: "healthy" },
        // (0.72 - 0.18) / (0.72 + 0.18) = 0.54 / 0.90 = 0.60 -> Mangrove Regrowth
        C2: { red: 0.18, nir: 0.72, cls: "healthy" }
      },
      flareTriggerAfterVerified: 2,
      flareTarget: { freq: 3.8, amp: 0.65, phase: 3.1 }
    },
    {
      id: "highland_watershed",
      index: 2,
      name: "Highland Watershed",
      regionSubtitle: "Montane Conifers \u2014 Drought Watch",
      imagePath: "assets/backgrounds/biome_highland.png",
      cellAreaKm2: 2,
      year1Label: "2024",
      year2Label: "2025",
      // Winding alpine streams
      waterCoords: [
        "A5",
        "B5",
        "C6",
        "D6",
        "E7",
        "F6",
        "G5",
        "H4",
        "I4",
        "J3"
      ],
      pass1Drought: ["C2", "D2", "E2"],
      pass1Logging: ["H8", "I8"],
      // Yr 2: 3 NEW logging (G8, G9, H9), 4 NEW drought (B8, C8, D8, E8), 3 REGROWTH (C2, D2, E2)
      pass2Drought: ["B8", "C8", "D8", "E8"],
      pass2Logging: ["H8", "I8", "G8", "G9", "H9"],
      flaggedPairs: {
        // (0.42 - 0.38) / (0.42 + 0.38) = 0.04 / 0.80 = 0.05 -> Illegal Logging
        G8: { red: 0.38, nir: 0.42, cls: "logging" },
        // (0.50 - 0.25) / (0.50 + 0.25) = 0.25 / 0.75 = 0.33 -> Drought Stress
        C8: { red: 0.25, nir: 0.5, cls: "drought" },
        // (0.60 - 0.30) / (0.60 + 0.30) = 0.30 / 0.90 = 0.33 -> Drought Stress
        E8: { red: 0.3, nir: 0.6, cls: "drought" },
        // (0.75 - 0.15) / (0.75 + 0.15) = 0.60 / 0.90 = 0.67 -> Healthy Canopy / Regrowth
        D2: { red: 0.15, nir: 0.75, cls: "healthy" }
      },
      flareTriggerAfterVerified: 2,
      flareTarget: { freq: 2.4, amp: 0.85, phase: 4.5 }
    }
  ];
  function buildMission(index) {
    const bp = BLUEPRINTS[index % BLUEPRINTS.length];
    const gridSize = 10;
    const waterSet = new Set(bp.waterCoords);
    const p1Drought = new Set(bp.pass1Drought);
    const p1Logging = new Set(bp.pass1Logging);
    const p2Drought = new Set(bp.pass2Drought);
    const p2Logging = new Set(bp.pass2Logging);
    const cells = [];
    let newLoggingCells = 0;
    let newDroughtCells = 0;
    let regrowthCells = 0;
    for (let row = 0; row < gridSize; row++) {
      for (let col = 0; col < gridSize; col++) {
        const coord = `${COL_LABELS[col]}${row + 1}`;
        const seed = (bp.index + 1) * 131 + row * 17 + col * 7;
        const isWater = waterSet.has(coord);
        const cls1 = isWater ? "water" : p1Logging.has(coord) ? "logging" : p1Drought.has(coord) ? "drought" : "healthy";
        const flaggedInfo = bp.flaggedPairs[coord];
        const cls2 = flaggedInfo ? flaggedInfo.cls : isWater ? "water" : p2Logging.has(coord) ? "logging" : p2Drought.has(coord) ? "drought" : "healthy";
        const pass1 = makeSample(cls1, seed);
        const pass2 = flaggedInfo ? makeSample(cls2, seed + 50, [flaggedInfo.red, flaggedInfo.nir]) : makeSample(cls2, seed + 50);
        let changeType = "none";
        if (cls1 !== cls2 && !isWater) {
          if (cls2 === "logging") {
            changeType = "logging";
            newLoggingCells++;
          } else if (cls2 === "drought") {
            changeType = "drought";
            newDroughtCells++;
          } else if (cls2 === "healthy") {
            changeType = "regrowth";
            regrowthCells++;
          }
        }
        cells.push({
          col,
          row,
          coord,
          pass1,
          pass2,
          flagged: Boolean(flaggedInfo),
          verified: false,
          changeType
        });
      }
    }
    return {
      id: bp.id,
      index: bp.index,
      name: bp.name,
      regionSubtitle: bp.regionSubtitle,
      imagePath: bp.imagePath,
      cellAreaKm2: bp.cellAreaKm2,
      year1Label: bp.year1Label,
      year2Label: bp.year2Label,
      gridSize,
      cells,
      expectedChangesKm2: {
        logging: newLoggingCells * bp.cellAreaKm2,
        drought: newDroughtCells * bp.cellAreaKm2,
        regrowth: regrowthCells * bp.cellAreaKm2
      },
      flareTriggerAfterVerified: bp.flareTriggerAfterVerified,
      flareTarget: { ...bp.flareTarget }
    };
  }
  var TOTAL_MISSIONS = BLUEPRINTS.length;

  // src/radarCanvas.ts
  var COL_LABELS2 = "ABCDEFGHIJ";
  var RadarCanvas = class {
    canvas;
    ctx;
    stageEl;
    imageCache = /* @__PURE__ */ new Map();
    cssSize = 520;
    gutter = 24;
    gridPixels = 490;
    onCellClick;
    lastState = null;
    constructor(canvas, stageEl, onCellClick) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not initialize 2D context for radar canvas");
      this.ctx = ctx;
      this.stageEl = stageEl;
      this.onCellClick = onCellClick;
      this.canvas.addEventListener("pointerdown", this.handlePointerDown);
      window.addEventListener("resize", this.resize);
      this.resize();
    }
    preloadImage(path) {
      if (this.imageCache.has(path)) return;
      const img = new Image();
      img.src = path;
      this.imageCache.set(path, img);
    }
    resize = () => {
      const rect = this.stageEl.getBoundingClientRect();
      const availW = Math.max(240, rect.width - 16);
      const availH = Math.max(240, rect.height - 16);
      const side = Math.floor(Math.min(availW, availH));
      this.cssSize = side;
      this.gutter = side < 360 ? 20 : 26;
      this.gridPixels = side - this.gutter - 4;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(side * dpr);
      this.canvas.height = Math.floor(side * dpr);
      this.canvas.style.width = `${side}px`;
      this.canvas.style.height = `${side}px`;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (this.lastState) {
        this.render(this.lastState);
      }
    };
    handlePointerDown = (e) => {
      if (!this.lastState) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left - this.gutter;
      const y = e.clientY - rect.top - this.gutter;
      if (x < 0 || y < 0 || x >= this.gridPixels || y >= this.gridPixels) return;
      const n = this.lastState.mission.gridSize;
      const col = Math.min(n - 1, Math.max(0, Math.floor(x / this.gridPixels * n)));
      const row = Math.min(n - 1, Math.max(0, Math.floor(y / this.gridPixels * n)));
      const cell = this.lastState.mission.cells[row * n + col];
      if (cell) {
        this.onCellClick(cell);
      }
    };
    render(state) {
      this.lastState = state;
      const { ctx } = this;
      const { mission, band, pass, diffOverlay, selectedCoord, flareActive, time } = state;
      const n = mission.gridSize;
      const g0 = this.gutter;
      const gp = this.gridPixels;
      const cellSize = gp / n;
      ctx.clearRect(0, 0, this.cssSize, this.cssSize);
      ctx.fillStyle = "#050c17";
      ctx.fillRect(0, 0, this.cssSize, this.cssSize);
      ctx.font = `700 ${this.cssSize < 360 ? 10 : 12}px "Space Mono", monospace`;
      ctx.fillStyle = "#7cb3cc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < n; i++) {
        const cx = g0 + (i + 0.5) * cellSize;
        const cy = g0 + (i + 0.5) * cellSize;
        ctx.fillText(COL_LABELS2[i], cx, g0 * 0.52);
        ctx.fillText(String(i + 1), g0 * 0.48, cy);
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(g0, g0, gp, gp);
      ctx.clip();
      const img = this.imageCache.get(mission.imagePath);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, g0, g0, gp, gp);
      } else {
        ctx.fillStyle = "#0b2233";
        ctx.fillRect(g0, g0, gp, gp);
      }
      if (band === "RED") {
        ctx.fillStyle = "rgba(18, 6, 10, 0.72)";
        ctx.fillRect(g0, g0, gp, gp);
      } else if (band === "NIR") {
        ctx.fillStyle = "rgba(4, 14, 28, 0.74)";
        ctx.fillRect(g0, g0, gp, gp);
      } else if (band === "NDVI") {
        ctx.fillStyle = "rgba(4, 12, 22, 0.42)";
        ctx.fillRect(g0, g0, gp, gp);
      }
      for (const cell of mission.cells) {
        const sample = pass === 1 ? cell.pass1 : cell.pass2;
        const x = g0 + cell.col * cellSize;
        const y = g0 + cell.row * cellSize;
        if (band === "RGB") {
          if (sample.zoneClass === "logging") {
            ctx.fillStyle = "rgba(116, 76, 52, 0.64)";
            ctx.fillRect(x, y, cellSize, cellSize);
          } else if (sample.zoneClass === "drought") {
            ctx.fillStyle = "rgba(154, 128, 52, 0.36)";
            ctx.fillRect(x, y, cellSize, cellSize);
          } else if (sample.zoneClass === "healthy" && cell.changeType === "regrowth" && pass === 2) {
            ctx.fillStyle = "rgba(16, 185, 129, 0.22)";
            ctx.fillRect(x, y, cellSize, cellSize);
          }
        } else if (band === "RED") {
          const v = Math.min(1, Math.max(0, sample.red * 2.1));
          const r = Math.round(70 + v * 185);
          const g = Math.round(16 + v * 95);
          const b = Math.round(24 + v * 85);
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.76)`;
          ctx.fillRect(x, y, cellSize, cellSize);
        } else if (band === "NIR") {
          const v = Math.min(1, Math.max(0, sample.nir));
          const r = Math.round(12 + v * 165);
          const g = Math.round(35 + v * 215);
          const b = Math.round(58 + v * 195);
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.78)`;
          ctx.fillRect(x, y, cellSize, cellSize);
        } else {
          if (sample.zoneClass === "water") {
            ctx.fillStyle = "rgba(10, 34, 62, 0.76)";
          } else if (sample.zoneClass === "healthy") {
            const intensity = Math.min(1, Math.max(0, (sample.ndvi - 0.52) / 0.35));
            const g = Math.round(158 + intensity * 62);
            ctx.fillStyle = `rgba(16, ${g}, 125, 0.60)`;
          } else if (sample.zoneClass === "drought") {
            ctx.fillStyle = "rgba(245, 158, 11, 0.66)";
          } else {
            ctx.fillStyle = "rgba(239, 68, 68, 0.72)";
          }
          ctx.fillRect(x, y, cellSize, cellSize);
        }
      }
      ctx.strokeStyle = "rgba(34, 211, 238, 0.24)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= n; i++) {
        const px = Math.round(g0 + i * cellSize) + 0.5;
        const py = Math.round(g0 + i * cellSize) + 0.5;
        ctx.beginPath();
        ctx.moveTo(px, g0);
        ctx.lineTo(px, g0 + gp);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(g0, py);
        ctx.lineTo(g0 + gp, py);
        ctx.stroke();
      }
      if (diffOverlay) {
        for (const cell of mission.cells) {
          if (cell.changeType === "none") continue;
          const x = g0 + cell.col * cellSize;
          const y = g0 + cell.row * cellSize;
          const pad = 3;
          const color = cell.changeType === "logging" ? "#ff4d6d" : cell.changeType === "drought" ? "#fbbf24" : "#34d399";
          const tag = cell.changeType === "logging" ? "\u2212" : cell.changeType === "drought" ? "!" : "+";
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x + pad, y + pad, cellSize - pad * 2, cellSize - pad * 2);
          ctx.fillStyle = "rgba(5, 12, 23, 0.86)";
          ctx.fillRect(x + cellSize - 17, y + 3, 14, 14);
          ctx.fillStyle = color;
          ctx.font = '700 11px "Space Mono", monospace';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(tag, x + cellSize - 10, y + 10);
        }
      }
      for (const cell of mission.cells) {
        if (!cell.flagged) continue;
        const cx = g0 + (cell.col + 0.5) * cellSize;
        const cy = g0 + (cell.row + 0.5) * cellSize;
        if (cell.verified) {
          ctx.fillStyle = "rgba(5, 22, 18, 0.85)";
          ctx.beginPath();
          ctx.arc(cx, cy, cellSize * 0.24, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#34d399";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = "#34d399";
          ctx.font = `700 ${Math.max(10, Math.round(cellSize * 0.28))}px "Chakra Petch", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("\u2713", cx, cy + 0.5);
        } else {
          const pulse = 0.5 + 0.5 * Math.sin(time * 4.5 + cell.col + cell.row);
          const radius = cellSize * (0.28 + pulse * 0.1);
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.65 + pulse * 0.35})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.stroke();
          const half = cellSize * 0.36;
          const tick = cellSize * 0.14;
          ctx.strokeStyle = "#fbbf24";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(cx - half, cy - half + tick);
          ctx.lineTo(cx - half, cy - half);
          ctx.lineTo(cx - half + tick, cy - half);
          ctx.moveTo(cx + half - tick, cy - half);
          ctx.lineTo(cx + half, cy - half);
          ctx.lineTo(cx + half, cy - half + tick);
          ctx.moveTo(cx - half, cy + half - tick);
          ctx.lineTo(cx - half, cy + half);
          ctx.lineTo(cx - half + tick, cy + half);
          ctx.moveTo(cx + half - tick, cy + half);
          ctx.lineTo(cx + half, cy + half);
          ctx.lineTo(cx + half, cy + half - tick);
          ctx.stroke();
        }
      }
      const sel = mission.cells.find((c) => c.coord === selectedCoord);
      if (sel) {
        const sx = g0 + sel.col * cellSize;
        const sy = g0 + sel.row * cellSize;
        ctx.strokeStyle = "#22d3ee";
        ctx.lineWidth = 3;
        ctx.strokeRect(sx + 1.5, sy + 1.5, cellSize - 3, cellSize - 3);
      }
      const sweepY = g0 + time * 48 % gp;
      const grad = ctx.createLinearGradient(0, sweepY - 36, 0, sweepY + 4);
      grad.addColorStop(0, "rgba(34, 211, 238, 0)");
      grad.addColorStop(0.85, "rgba(34, 211, 238, 0.14)");
      grad.addColorStop(1, "rgba(34, 211, 238, 0.38)");
      ctx.fillStyle = grad;
      ctx.fillRect(g0, sweepY - 36, gp, 40);
      if (flareActive) {
        ctx.fillStyle = "rgba(20, 10, 14, 0.45)";
        ctx.fillRect(g0, g0, gp, gp);
        for (let i = 0; i < 18; i++) {
          const y = g0 + (Math.sin(time * 19 + i * 7.3) * 0.5 + 0.5) * gp % gp;
          const h = 3 + i * 5 % 10;
          ctx.fillStyle = i % 2 === 0 ? "rgba(245, 158, 11, 0.32)" : "rgba(34, 211, 238, 0.28)";
          ctx.fillRect(g0, y, gp, h);
        }
      }
      ctx.restore();
      ctx.strokeStyle = flareActive ? "#f59e0b" : "rgba(34, 211, 238, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(g0, g0, gp, gp);
    }
  };

  // src/main.ts
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    highScore: 0,
    completedMissions: []
  };
  var SpectralForestWatchGame = class {
    audio = new StationAudio();
    radar;
    flarePuzzle;
    screen = "title";
    paused = false;
    simTime = 0;
    lastRafMs = 0;
    missionIndex = 0;
    mission = buildMission(0);
    activeBand = "NDVI";
    activePass = 2;
    diffOverlay = false;
    selectedCoord = "F8";
    selectedClass = null;
    ndviInputVal = 0.5;
    hintUsedForCell = false;
    flareActive = false;
    flareResolved = false;
    flareModalOpen = false;
    reportValues = { logging: 0, drought: 0, regrowth: 0 };
    score = 0;
    missionScore = 0;
    highScore = 0;
    completedMissions = /* @__PURE__ */ new Set();
    lives = 3;
    // DOM Elements
    titleScreen = document.getElementById("title-screen");
    titleBestScore = document.getElementById("title-best-score");
    hudMissionName = document.getElementById("hud-mission-name");
    hudZones = document.getElementById("hud-zones");
    hudFlareStatus = document.getElementById("hud-flare-status");
    hudScore = document.getElementById("hud-score");
    hudGridScale = document.getElementById("hud-grid-scale");
    btnMute = document.getElementById("btn-mute");
    btnDiffOverlay = document.getElementById("btn-diff-overlay");
    flareAlertBanner = document.getElementById("flare-alert-banner");
    tabScanner = document.getElementById("tab-scanner");
    tabReport = document.getElementById("tab-report");
    reportReadyBadge = document.getElementById("report-ready-badge");
    panelScanner = document.getElementById("panel-scanner");
    panelReport = document.getElementById("panel-report");
    flaggedQueue = document.getElementById("flagged-queue");
    cellCoordEl = document.getElementById("cell-coord");
    valRedEl = document.getElementById("val-red");
    valNirEl = document.getElementById("val-nir");
    formulaDisplay = document.getElementById("formula-display");
    ndviCalcControls = document.getElementById("ndvi-calc-controls");
    ndviSlider = document.getElementById("ndvi-slider");
    ndviSliderVal = document.getElementById("ndvi-slider-val");
    cellVerifiedBox = document.getElementById("cell-verified-box");
    verifiedNdviEl = document.getElementById("verified-ndvi");
    verifiedStatusEl = document.getElementById("verified-status");
    scannerFeedback = document.getElementById("scanner-feedback");
    reportCellAreaEl = document.getElementById("report-cell-area");
    repLoggingEl = document.getElementById("rep-logging");
    repDroughtEl = document.getElementById("rep-drought");
    repRegrowthEl = document.getElementById("rep-regrowth");
    reportFeedback = document.getElementById("report-feedback");
    flareModal = document.getElementById("flare-modal");
    missionModal = document.getElementById("mission-modal");
    missionModalTitle = document.getElementById("mission-modal-title");
    missionModalDesc = document.getElementById("mission-modal-desc");
    sumMissionScore = document.getElementById("sum-mission-score");
    sumTotalScore = document.getElementById("sum-total-score");
    sumRank = document.getElementById("sum-rank");
    btnNextMission = document.getElementById("btn-next-mission");
    constructor() {
      const radarCanvas = document.getElementById("radar-canvas");
      const radarStage = document.getElementById("radar-stage");
      this.radar = new RadarCanvas(radarCanvas, radarStage, (cell) => this.handleCellSelect(cell));
      this.flarePuzzle = new FlarePuzzle(
        () => this.handleFlareSolved(),
        () => this.audio.play("click", { volume: 0.25 })
      );
      this.bindUI();
      this.registerWindowHandle();
      this.hydrateSave();
      for (let i = 0; i < TOTAL_MISSIONS; i++) {
        this.radar.preloadImage(buildMission(i).imagePath);
      }
      void this.audio.preload();
      this.loadMission(0, false);
      void document.fonts?.ready.then(() => {
        this.radar.resize();
      });
      this.lastRafMs = performance.now();
      requestAnimationFrame(this.loop);
    }
    async hydrateSave() {
      const raw = await loadState("sfw_save_v1", DEFAULT_SAVE);
      if (raw && typeof raw === "object") {
        this.highScore = Number.isFinite(raw.highScore) ? raw.highScore : 0;
        if (Array.isArray(raw.completedMissions)) {
          raw.completedMissions.forEach((id) => this.completedMissions.add(id));
        }
        this.titleBestScore.textContent = `BEST ANALYST SCORE: ${this.highScore} PTS`;
      }
      registerAutoSave(
        () => ({
          sfw_save_v1: {
            schemaVersion: 1,
            highScore: Math.max(this.highScore, this.score),
            completedMissions: Array.from(this.completedMissions)
          }
        }),
        { intervalMs: 12e3 }
      );
    }
    persistSave() {
      this.highScore = Math.max(this.highScore, this.score);
      this.titleBestScore.textContent = `BEST ANALYST SCORE: ${this.highScore} PTS`;
      void saveState("sfw_save_v1", {
        schemaVersion: 1,
        highScore: this.highScore,
        completedMissions: Array.from(this.completedMissions)
      });
    }
    bindUI() {
      const startBtn = document.getElementById("btn-start-mission");
      startBtn.addEventListener("click", () => this.startGame());
      this.btnMute.addEventListener("click", () => {
        const muted = this.audio.toggleMute();
        this.btnMute.textContent = muted ? "AUDIO: OFF" : "AUDIO: ON";
      });
      document.querySelectorAll("[data-band]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const band = btn.dataset.band;
          this.setBand(band);
        });
      });
      document.querySelectorAll("[data-pass]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pass = Number(btn.dataset.pass);
          this.setPass(pass);
        });
      });
      this.btnDiffOverlay.addEventListener("click", () => {
        this.toggleDiffOverlay();
      });
      document.getElementById("btn-toggle-diff-from-report")?.addEventListener("click", () => {
        this.toggleDiffOverlay();
      });
      this.tabScanner.addEventListener("click", () => this.switchTab("scanner"));
      this.tabReport.addEventListener("click", () => this.switchTab("report"));
      this.ndviSlider.addEventListener("input", () => {
        this.ndviInputVal = parseFloat(this.ndviSlider.value);
        this.ndviSliderVal.textContent = this.ndviInputVal.toFixed(2);
      });
      document.getElementById("btn-ndvi-dec")?.addEventListener("click", () => {
        this.adjustNdvi(-0.01);
      });
      document.getElementById("btn-ndvi-inc")?.addEventListener("click", () => {
        this.adjustNdvi(0.01);
      });
      document.querySelectorAll(".class-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.audio.play("click");
          this.selectedClass = btn.dataset.class;
          this.refreshClassButtons();
        });
      });
      document.getElementById("btn-hint")?.addEventListener("click", () => this.showNdviHint());
      document.getElementById("btn-verify-zone")?.addEventListener("click", () => this.verifyCurrentZone());
      document.querySelectorAll(".report-step").forEach((btn) => {
        btn.addEventListener("click", () => {
          const field = btn.dataset.field;
          const dir = Number(btn.dataset.dir);
          const step = this.mission.cellAreaKm2;
          this.reportValues[field] = Math.max(0, Math.min(40, this.reportValues[field] + dir * step));
          this.audio.play("click");
          this.refreshReportUI();
        });
      });
      document.getElementById("btn-submit-report")?.addEventListener("click", () => this.submitReport());
      document.getElementById("btn-open-flare")?.addEventListener("click", () => {
        this.openFlareModal();
      });
      this.btnNextMission.addEventListener("click", () => {
        this.audio.play("click");
        this.missionModal.classList.add("hidden");
        if (this.missionIndex + 1 < TOTAL_MISSIONS) {
          this.loadMission(this.missionIndex + 1, true);
        } else {
          this.score = 0;
          this.loadMission(0, true);
        }
      });
      window.addEventListener("keydown", (e) => {
        if (this.screen === "title" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.startGame();
          return;
        }
        if (this.screen !== "playing" || this.flareModalOpen) return;
        if (e.key === "1") this.setBand("RGB");
        else if (e.key === "2") this.setBand("RED");
        else if (e.key === "3") this.setBand("NIR");
        else if (e.key === "4") this.setBand("NDVI");
        else if (e.key === "y" || e.key === "Y") this.setPass(this.activePass === 1 ? 2 : 1);
        else if (e.key === "d" || e.key === "D") this.toggleDiffOverlay();
        else if (e.key === "m" || e.key === "M") {
          const muted = this.audio.toggleMute();
          this.btnMute.textContent = muted ? "AUDIO: OFF" : "AUDIO: ON";
        }
      });
    }
    startGame() {
      this.audio.unlockAndStartBgm();
      this.audio.play("filter");
      this.screen = "playing";
      this.titleScreen.classList.add("hidden");
      document.getElementById("app-shell")?.classList.remove("hidden");
      this.radar.resize();
    }
    loadMission(index, resetFeedback) {
      this.missionIndex = index;
      this.mission = buildMission(index);
      this.missionScore = 0;
      this.activeBand = "NDVI";
      this.activePass = 2;
      this.diffOverlay = false;
      this.flareActive = false;
      this.flareResolved = false;
      this.flareModalOpen = false;
      this.flareAlertBanner.classList.add("hidden");
      this.flareModal.classList.add("hidden");
      this.reportValues = { logging: 0, drought: 0, regrowth: 0 };
      const firstFlagged = this.mission.cells.find((c) => c.flagged);
      this.selectedCoord = firstFlagged ? firstFlagged.coord : "E5";
      this.selectedClass = null;
      this.ndviInputVal = 0.5;
      this.ndviSlider.value = "0.50";
      this.ndviSliderVal.textContent = "0.50";
      this.hintUsedForCell = false;
      this.hudMissionName.textContent = `MISSION ${index + 1}/${TOTAL_MISSIONS}: ${this.mission.name.toUpperCase()}`;
      this.hudGridScale.innerHTML = `CELL = ${this.mission.cellAreaKm2} km&sup2;`;
      this.reportCellAreaEl.innerHTML = `${this.mission.cellAreaKm2} km&sup2;/cell`;
      this.switchTab("scanner");
      this.syncBandAndPassButtons();
      this.refreshQueue();
      this.refreshInspector();
      this.refreshReportUI();
      this.refreshTopHud();
      if (resetFeedback) {
        this.setFeedback(
          this.scannerFeedback,
          `Mission ${index + 1} (${this.mission.regionSubtitle}) loaded. Inspect each pulsing flagged zone in Year 2.`,
          "neutral"
        );
      }
    }
    setBand(band) {
      if (this.activeBand === band) return;
      this.activeBand = band;
      this.audio.play("filter");
      this.syncBandAndPassButtons();
    }
    setPass(pass) {
      if (this.activePass === pass) return;
      this.activePass = pass;
      this.audio.play("click");
      this.syncBandAndPassButtons();
      this.refreshInspector();
    }
    toggleDiffOverlay() {
      this.diffOverlay = !this.diffOverlay;
      this.audio.play("click");
      this.btnDiffOverlay.classList.toggle("active-diff", this.diffOverlay);
    }
    syncBandAndPassButtons() {
      document.querySelectorAll("[data-band]").forEach((btn) => {
        const b = btn.dataset.band;
        btn.classList.remove("active", "active-ndvi");
        if (b === this.activeBand) {
          btn.classList.add(b === "NDVI" ? "active-ndvi" : "active");
        }
      });
      document.querySelectorAll("[data-pass]").forEach((btn) => {
        const p = Number(btn.dataset.pass);
        btn.classList.toggle("active", p === this.activePass);
      });
      this.btnDiffOverlay.classList.toggle("active-diff", this.diffOverlay);
    }
    switchTab(tab) {
      const isScanner = tab === "scanner";
      this.tabScanner.classList.toggle("active", isScanner);
      this.tabReport.classList.toggle("active", !isScanner);
      this.panelScanner.classList.toggle("hidden", !isScanner);
      this.panelReport.classList.toggle("hidden", isScanner);
    }
    handleCellSelect(cell) {
      if (this.flareActive) {
        this.openFlareModal();
        return;
      }
      this.selectedCoord = cell.coord;
      this.selectedClass = null;
      this.hintUsedForCell = false;
      this.ndviInputVal = 0.5;
      this.ndviSlider.value = "0.50";
      this.ndviSliderVal.textContent = "0.50";
      this.audio.play("scan");
      this.refreshQueue();
      this.refreshInspector();
    }
    adjustNdvi(delta) {
      this.ndviInputVal = Math.max(-0.2, Math.min(1, Math.round((this.ndviInputVal + delta) * 100) / 100));
      this.ndviSlider.value = this.ndviInputVal.toFixed(2);
      this.ndviSliderVal.textContent = this.ndviInputVal.toFixed(2);
      this.audio.play("click", { volume: 0.35 });
    }
    refreshClassButtons() {
      document.querySelectorAll(".class-btn").forEach((btn) => {
        btn.classList.remove("selected-healthy", "selected-drought", "selected-logging");
        const cls = btn.dataset.class;
        if (cls === this.selectedClass) {
          btn.classList.add(`selected-${cls}`);
        }
      });
    }
    refreshQueue() {
      const flagged = this.mission.cells.filter((c) => c.flagged);
      this.flaggedQueue.innerHTML = "";
      for (const cell of flagged) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = `queue-chip${cell.verified ? " done" : ""}${cell.coord === this.selectedCoord ? " active" : ""}`;
        chip.textContent = cell.verified ? `${cell.coord} \u2713` : cell.coord;
        chip.addEventListener("click", () => {
          if (this.activePass !== 2) this.setPass(2);
          this.handleCellSelect(cell);
        });
        this.flaggedQueue.appendChild(chip);
      }
    }
    refreshInspector() {
      const cell = this.mission.cells.find((c) => c.coord === this.selectedCoord);
      if (!cell) return;
      const sample = this.activePass === 1 ? cell.pass1 : cell.pass2;
      this.cellCoordEl.textContent = `${cell.coord} \xB7 Yr ${this.activePass}`;
      this.valRedEl.textContent = sample.red.toFixed(2);
      this.valNirEl.textContent = sample.nir.toFixed(2);
      const diff = (sample.nir - sample.red).toFixed(2);
      const sum = (sample.nir + sample.red).toFixed(2);
      this.formulaDisplay.innerHTML = this.hintUsedForCell ? `NDVI = (${sample.nir.toFixed(2)} &minus; ${sample.red.toFixed(2)}) / (${sample.nir.toFixed(2)} + ${sample.red.toFixed(2)})<br />= <strong>${diff} / ${sum}</strong>` : `NDVI = (NIR &minus; Red) / (NIR + Red)<br />= (${sample.nir.toFixed(2)} &minus; ${sample.red.toFixed(2)}) / (${sample.nir.toFixed(2)} + ${sample.red.toFixed(2)})`;
      const needsCalc = cell.flagged && !cell.verified && this.activePass === 2;
      this.ndviCalcControls.classList.toggle("hidden", !needsCalc);
      this.cellVerifiedBox.classList.toggle("hidden", needsCalc);
      this.refreshClassButtons();
      if (!needsCalc) {
        this.verifiedNdviEl.textContent = sample.ndvi.toFixed(2);
        const labelMap = {
          healthy: "Healthy Canopy / Regrowth",
          drought: "Drought Stress",
          logging: "Illegal Logging / Cleared",
          water: "River / Coastal Water"
        };
        this.verifiedStatusEl.textContent = cell.flagged && cell.verified ? `Verified: ${labelMap[sample.zoneClass]}` : `Status: ${labelMap[sample.zoneClass]}${cell.flagged && this.activePass === 1 ? " (Switch to Yr 2 to verify)" : ""}`;
      }
    }
    showNdviHint() {
      this.hintUsedForCell = true;
      this.audio.play("click");
      this.refreshInspector();
      const cell = this.mission.cells.find((c) => c.coord === this.selectedCoord);
      if (cell) {
        const s = cell.pass2;
        const diff = (s.nir - s.red).toFixed(2);
        const sum = (s.nir + s.red).toFixed(2);
        this.setFeedback(
          this.scannerFeedback,
          `Hint: Divide ${diff} by ${sum}, then match the NDVI threshold below.`,
          "neutral"
        );
      }
    }
    verifyCurrentZone() {
      const cell = this.mission.cells.find((c) => c.coord === this.selectedCoord);
      if (!cell || !cell.flagged || cell.verified) return;
      if (!this.selectedClass) {
        this.audio.play("error");
        this.setFeedback(this.scannerFeedback, "Select a canopy classification before verifying.", "err");
        return;
      }
      const actualNdvi = cell.pass2.ndvi;
      const ndviOk = Math.abs(this.ndviInputVal - actualNdvi) <= 0.04;
      const classOk = this.selectedClass === cell.pass2.zoneClass;
      if (!ndviOk) {
        this.audio.play("error");
        this.setFeedback(
          this.scannerFeedback,
          `NDVI mismatch (${this.ndviInputVal.toFixed(2)}). Check (${cell.pass2.nir.toFixed(2)} \u2212 ${cell.pass2.red.toFixed(2)}) / (${cell.pass2.nir.toFixed(2)} + ${cell.pass2.red.toFixed(2)}) or tap Hint.`,
          "err"
        );
        return;
      }
      if (!classOk) {
        this.audio.play("error");
        this.setFeedback(
          this.scannerFeedback,
          `NDVI ${actualNdvi.toFixed(2)} is accurate, but the classification threshold doesn't match. Check the ranges!`,
          "err"
        );
        return;
      }
      cell.verified = true;
      const pts = this.hintUsedForCell ? 100 : 150;
      this.score += pts;
      this.missionScore += pts;
      this.audio.play("correct");
      const verifiedCount = this.mission.cells.filter((c) => c.flagged && c.verified).length;
      const flaggedTotal = this.mission.cells.filter((c) => c.flagged).length;
      this.setFeedback(
        this.scannerFeedback,
        `Zone ${cell.coord} verified! NDVI = ${actualNdvi.toFixed(2)} (+${pts} pts).`,
        "ok"
      );
      this.refreshQueue();
      this.refreshInspector();
      this.refreshTopHud();
      this.persistSave();
      if (!this.flareResolved && verifiedCount >= this.mission.flareTriggerAfterVerified) {
        this.triggerSolarFlare();
        return;
      }
      const nextCell = this.mission.cells.find((c) => c.flagged && !c.verified);
      if (nextCell) {
        this.selectedCoord = nextCell.coord;
        this.selectedClass = null;
        this.hintUsedForCell = false;
        this.refreshQueue();
        this.refreshInspector();
      } else if (verifiedCount === flaggedTotal) {
        this.reportReadyBadge.classList.remove("hidden");
        this.setFeedback(
          this.scannerFeedback,
          "All flagged zones verified! Switch to the Area Report tab to quantify annual km\xB2 canopy changes.",
          "ok"
        );
      }
    }
    triggerSolarFlare() {
      this.flareActive = true;
      this.flarePuzzle.configure(this.mission.flareTarget);
      this.flareAlertBanner.classList.remove("hidden");
      this.audio.play("flare");
      this.refreshTopHud();
    }
    openFlareModal() {
      if (!this.flareActive) return;
      this.flareModalOpen = true;
      this.flareModal.classList.remove("hidden");
      this.audio.play("click");
    }
    handleFlareSolved() {
      this.flareActive = false;
      this.flareResolved = true;
      this.flareModalOpen = false;
      this.flareAlertBanner.classList.add("hidden");
      this.flareModal.classList.add("hidden");
      this.score += 200;
      this.missionScore += 200;
      this.audio.play("signal_lock");
      this.refreshTopHud();
      this.persistSave();
      this.setFeedback(
        this.scannerFeedback,
        "Solar flare interference cleared! Satellite feed restored (+200 pts).",
        "ok"
      );
      const nextCell = this.mission.cells.find((c) => c.flagged && !c.verified);
      if (nextCell) {
        this.selectedCoord = nextCell.coord;
        this.selectedClass = null;
        this.refreshQueue();
        this.refreshInspector();
      }
    }
    refreshReportUI() {
      this.repLoggingEl.innerHTML = `${this.reportValues.logging} km&sup2;`;
      this.repDroughtEl.innerHTML = `${this.reportValues.drought} km&sup2;`;
      this.repRegrowthEl.innerHTML = `${this.reportValues.regrowth} km&sup2;`;
    }
    submitReport() {
      const flagged = this.mission.cells.filter((c) => c.flagged);
      const verifiedCount = flagged.filter((c) => c.verified).length;
      if (verifiedCount < flagged.length) {
        this.audio.play("error");
        this.setFeedback(
          this.reportFeedback,
          `Verify all ${flagged.length} flagged zones in NDVI Scanner first (${verifiedCount}/${flagged.length} done).`,
          "err"
        );
        return;
      }
      if (this.flareActive) {
        this.openFlareModal();
        return;
      }
      const exp = this.mission.expectedChangesKm2;
      const wrongFields = [];
      if (this.reportValues.logging !== exp.logging) wrongFields.push("Illegal Logging");
      if (this.reportValues.drought !== exp.drought) wrongFields.push("Drought Stress");
      if (this.reportValues.regrowth !== exp.regrowth) wrongFields.push("Regrowth");
      if (wrongFields.length > 0) {
        this.audio.play("error");
        const hintSuffix = !this.diffOverlay ? ' Tip: Tap "Highlight \u0394" to spot changed cells!' : "";
        this.setFeedback(
          this.reportFeedback,
          `Recheck ${wrongFields.join(", ")} (remember: each cell = ${this.mission.cellAreaKm2} km\xB2).${hintSuffix}`,
          "err"
        );
        return;
      }
      const reportBonus = 250;
      this.score += reportBonus;
      this.missionScore += reportBonus;
      this.completedMissions.add(this.mission.id);
      this.persistSave();
      this.audio.play("mission_complete");
      this.refreshTopHud();
      const isLast = this.missionIndex + 1 >= TOTAL_MISSIONS;
      this.missionModalTitle.textContent = isLast ? "Orbital Campaign Complete!" : `Mission ${this.missionIndex + 1} Complete`;
      this.missionModalDesc.textContent = isLast ? `All ${TOTAL_MISSIONS} regional forest & mangrove conservation reports transmitted. Outstanding remote-sensing analysis!` : `${this.mission.name} conservation report verified (${exp.logging} km\xB2 logging, ${exp.drought} km\xB2 drought, ${exp.regrowth} km\xB2 regrowth). Ready for next orbital pass.`;
      this.sumMissionScore.textContent = `+${this.missionScore}`;
      this.sumTotalScore.textContent = String(this.score);
      this.sumRank.textContent = this.missionScore >= 750 ? "S" : this.missionScore >= 550 ? "A" : "B";
      this.btnNextMission.textContent = isLast ? "Start New Orbital Patrol" : "Next Orbital Pass";
      this.missionModal.classList.remove("hidden");
    }
    refreshTopHud() {
      const flagged = this.mission.cells.filter((c) => c.flagged);
      const verified = flagged.filter((c) => c.verified).length;
      this.hudZones.textContent = `${verified}/${flagged.length}`;
      this.hudScore.textContent = String(this.score);
      this.hudFlareStatus.textContent = this.flareActive ? "ALERT!" : this.flareResolved ? "LOCKED" : "CLEAR";
      this.hudFlareStatus.style.color = this.flareActive ? "#ef4444" : this.flareResolved ? "#34d399" : "#f59e0b";
      this.reportReadyBadge.classList.toggle("hidden", verified < flagged.length);
    }
    setFeedback(el, text, kind) {
      el.textContent = text;
      el.classList.remove("ok", "err");
      if (kind === "ok") el.classList.add("ok");
      else if (kind === "err") el.classList.add("err");
    }
    step(dt) {
      if (this.paused) return;
      this.simTime += dt;
      this.radar.render({
        mission: this.mission,
        band: this.activeBand,
        pass: this.activePass,
        diffOverlay: this.diffOverlay,
        selectedCoord: this.selectedCoord,
        flareActive: this.flareActive,
        time: this.simTime
      });
      if (this.flareModalOpen) {
        this.flarePuzzle.updateAndRender(dt, this.simTime);
      }
    }
    loop = (nowMs) => {
      const dt = Math.min(0.05, Math.max(1e-3, (nowMs - this.lastRafMs) / 1e3));
      this.lastRafMs = nowMs;
      this.step(dt);
      requestAnimationFrame(this.loop);
    };
    registerWindowHandle() {
      const self = this;
      window.game = {
        get state() {
          const flagged = self.mission.cells.filter((c) => c.flagged);
          const sel = self.mission.cells.find((c) => c.coord === self.selectedCoord);
          return {
            screen: self.screen,
            score: self.score,
            lives: self.lives,
            missionIndex: self.missionIndex,
            missionName: self.mission.name,
            activeBand: self.activeBand,
            activePass: self.activePass,
            diffOverlay: self.diffOverlay,
            selectedCoord: self.selectedCoord,
            verifiedCount: flagged.filter((c) => c.verified).length,
            flaggedTotal: flagged.length,
            flareActive: self.flareActive,
            flareModalOpen: self.flareModalOpen,
            flareLockPct: self.flarePuzzle.getLockPct(),
            player: { x: sel ? sel.col : 0, y: sel ? sel.row : 0 }
          };
        },
        sim(seconds) {
          const steps = Math.max(1, Math.round(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            self.step(dt);
          }
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
        },
        setBand(band) {
          self.setBand(band);
        },
        setPass(pass) {
          self.setPass(pass);
        },
        selectCoord(coord) {
          const cell = self.mission.cells.find((c) => c.coord === coord);
          if (cell) self.handleCellSelect(cell);
        },
        triggerFlareNow() {
          self.triggerSolarFlare();
          self.openFlareModal();
        },
        solveFlareNow() {
          self.flarePuzzle.solveImmediately();
        }
      };
    }
  };
  window.addEventListener("DOMContentLoaded", () => {
    new SpectralForestWatchGame();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvZmxhcmVQdXp6bGUudHMiLCAiLi4vc3JjL21pc3Npb25zLnRzIiwgIi4uL3NyYy9yYWRhckNhbnZhcy50cyIsICIuLi9zcmMvbWFpbi50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCB0eXBlIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG5leHBvcnQgdHlwZSBTZnhLZXkgPVxuICB8ICdjbGljaydcbiAgfCAnZmlsdGVyJ1xuICB8ICdzY2FuJ1xuICB8ICdjb3JyZWN0J1xuICB8ICdlcnJvcidcbiAgfCAnZmxhcmUnXG4gIHwgJ3NpZ25hbF9sb2NrJ1xuICB8ICdtaXNzaW9uX2NvbXBsZXRlJztcblxuZXhwb3J0IGNsYXNzIFN0YXRpb25BdWRpbyB7XG4gIHByaXZhdGUgYXVkaW86IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBsb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5hdWRpbyA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4zOCxcbiAgICAgIHNmeFZvbHVtZTogMC43MixcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAnc2Z3X211dGVkJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogNDUsXG4gICAgfSk7XG4gIH1cblxuICBhc3luYyBwcmVsb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICBhd2FpdCB0aGlzLmF1ZGlvLmxvYWQoe1xuICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL29yYml0YWxfYmdtLm1wMycsXG4gICAgICBjbGljazogJ2Fzc2V0cy9hdWRpby9zZnhfY2xpY2sud2F2JyxcbiAgICAgIGZpbHRlcjogJ2Fzc2V0cy9hdWRpby9zZnhfZmlsdGVyLndhdicsXG4gICAgICBzY2FuOiAnYXNzZXRzL2F1ZGlvL3NmeF9zY2FuLndhdicsXG4gICAgICBjb3JyZWN0OiAnYXNzZXRzL2F1ZGlvL3NmeF9jb3JyZWN0LndhdicsXG4gICAgICBlcnJvcjogJ2Fzc2V0cy9hdWRpby9zZnhfZXJyb3Iud2F2JyxcbiAgICAgIGZsYXJlOiAnYXNzZXRzL2F1ZGlvL3NmeF9mbGFyZS53YXYnLFxuICAgICAgc2lnbmFsX2xvY2s6ICdhc3NldHMvYXVkaW8vc2Z4X3NpZ25hbF9sb2NrLndhdicsXG4gICAgICBtaXNzaW9uX2NvbXBsZXRlOiAnYXNzZXRzL2F1ZGlvL3NmeF9taXNzaW9uX2NvbXBsZXRlLndhdicsXG4gICAgfSk7XG4gIH1cblxuICB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5hdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4zNiwgZmFkZU1zOiA5MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgcGxheShrZXk6IFNmeEtleSwgb3B0cz86IHsgdm9sdW1lPzogbnVtYmVyOyByYXRlPzogbnVtYmVyIH0pOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeChrZXksIG9wdHMpO1xuICB9XG5cbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICBjb25zdCBuZXh0ID0gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgcmV0dXJuIG5leHQ7XG4gIH1cblxuICBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgU29sYXJXYXZlVGFyZ2V0IH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjbGFzcyBGbGFyZVB1enpsZSB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSBmcmVxSW5wdXQ6IEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgYW1wSW5wdXQ6IEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgcGhhc2VJbnB1dDogSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSBmcmVxVmFsRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGFtcFZhbEVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBwaGFzZVZhbEVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBsb2NrUGN0RWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGxvY2tGaWxsRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGxvY2tCdG46IEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgdGFyZ2V0OiBTb2xhcldhdmVUYXJnZXQgPSB7IGZyZXE6IDMuMCwgYW1wOiAwLjc1LCBwaGFzZTogMS42IH07XG4gIHByaXZhdGUgY3VycmVudDogU29sYXJXYXZlVGFyZ2V0ID0geyBmcmVxOiAxLjUsIGFtcDogMC40NSwgcGhhc2U6IDAuMiB9O1xuICBwcml2YXRlIGxvY2tQY3QgPSAwO1xuICBwcml2YXRlIGhvbGRMb2NrVGltZXIgPSAwO1xuICBwcml2YXRlIHNvbHZlZCA9IGZhbHNlO1xuICBwcml2YXRlIG9uU29sdmVkOiAoKSA9PiB2b2lkO1xuICBwcml2YXRlIG9uU2xpZGVyTW92ZTogKCkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcihvblNvbHZlZDogKCkgPT4gdm9pZCwgb25TbGlkZXJNb3ZlOiAoKSA9PiB2b2lkKSB7XG4gICAgdGhpcy5vblNvbHZlZCA9IG9uU29sdmVkO1xuICAgIHRoaXMub25TbGlkZXJNb3ZlID0gb25TbGlkZXJNb3ZlO1xuXG4gICAgdGhpcy5jYW52YXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmxhcmUtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCdDb3VsZCBub3QgaW5pdGlhbGl6ZSBmbGFyZSBjYW52YXMnKTtcbiAgICB0aGlzLmN0eCA9IGN0eDtcblxuICAgIHRoaXMuZnJlcUlucHV0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NsaWRlci1mcmVxJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICB0aGlzLmFtcElucHV0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NsaWRlci1hbXAnKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgIHRoaXMucGhhc2VJbnB1dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzbGlkZXItcGhhc2UnKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgIHRoaXMuZnJlcVZhbEVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1mcmVxJykgYXMgSFRNTEVsZW1lbnQ7XG4gICAgdGhpcy5hbXBWYWxFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtYW1wJykgYXMgSFRNTEVsZW1lbnQ7XG4gICAgdGhpcy5waGFzZVZhbEVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1waGFzZScpIGFzIEhUTUxFbGVtZW50O1xuICAgIHRoaXMubG9ja1BjdEVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZsYXJlLWxvY2stcGN0JykgYXMgSFRNTEVsZW1lbnQ7XG4gICAgdGhpcy5sb2NrRmlsbEVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZsYXJlLWxvY2stZmlsbCcpIGFzIEhUTUxFbGVtZW50O1xuICAgIHRoaXMubG9ja0J0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZmxhcmUtbG9jaycpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gICAgY29uc3QgaGFuZGxlSW5wdXQgPSAoKTogdm9pZCA9PiB7XG4gICAgICB0aGlzLmN1cnJlbnQuZnJlcSA9IHBhcnNlRmxvYXQodGhpcy5mcmVxSW5wdXQudmFsdWUpO1xuICAgICAgdGhpcy5jdXJyZW50LmFtcCA9IHBhcnNlRmxvYXQodGhpcy5hbXBJbnB1dC52YWx1ZSk7XG4gICAgICB0aGlzLmN1cnJlbnQucGhhc2UgPSBwYXJzZUZsb2F0KHRoaXMucGhhc2VJbnB1dC52YWx1ZSk7XG4gICAgICB0aGlzLnN5bmNMYWJlbHMoKTtcbiAgICAgIHRoaXMudXBkYXRlTG9ja01ldHJpYygpO1xuICAgICAgdGhpcy5vblNsaWRlck1vdmUoKTtcbiAgICB9O1xuXG4gICAgdGhpcy5mcmVxSW5wdXQuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCBoYW5kbGVJbnB1dCk7XG4gICAgdGhpcy5hbXBJbnB1dC5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsIGhhbmRsZUlucHV0KTtcbiAgICB0aGlzLnBoYXNlSW5wdXQuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCBoYW5kbGVJbnB1dCk7XG4gICAgdGhpcy5sb2NrQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMubG9ja1BjdCA+PSA5MCAmJiAhdGhpcy5zb2x2ZWQpIHtcbiAgICAgICAgdGhpcy5jb21wbGV0ZVNvbHZlKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBjb25maWd1cmUodGFyZ2V0OiBTb2xhcldhdmVUYXJnZXQpOiB2b2lkIHtcbiAgICB0aGlzLnRhcmdldCA9IHsgLi4udGFyZ2V0IH07XG4gICAgdGhpcy5zb2x2ZWQgPSBmYWxzZTtcbiAgICB0aGlzLmhvbGRMb2NrVGltZXIgPSAwO1xuICAgIC8vIFN0YXJ0IHZpc2libHkgbWlzYWxpZ25lZCBmcm9tIHRhcmdldFxuICAgIHRoaXMuY3VycmVudCA9IHtcbiAgICAgIGZyZXE6IHRhcmdldC5mcmVxID4gMy4wID8gMS42IDogNC4yLFxuICAgICAgYW1wOiB0YXJnZXQuYW1wID4gMC42NSA/IDAuNCA6IDAuOSxcbiAgICAgIHBoYXNlOiBOdW1iZXIoKCh0YXJnZXQucGhhc2UgKyAyLjQpICUgNi4yKS50b0ZpeGVkKDEpKSxcbiAgICB9O1xuICAgIHRoaXMuZnJlcUlucHV0LnZhbHVlID0gU3RyaW5nKHRoaXMuY3VycmVudC5mcmVxKTtcbiAgICB0aGlzLmFtcElucHV0LnZhbHVlID0gU3RyaW5nKHRoaXMuY3VycmVudC5hbXApO1xuICAgIHRoaXMucGhhc2VJbnB1dC52YWx1ZSA9IFN0cmluZyh0aGlzLmN1cnJlbnQucGhhc2UpO1xuICAgIHRoaXMuc3luY0xhYmVscygpO1xuICAgIHRoaXMudXBkYXRlTG9ja01ldHJpYygpO1xuICB9XG5cbiAgc29sdmVJbW1lZGlhdGVseSgpOiB2b2lkIHtcbiAgICB0aGlzLmN1cnJlbnQgPSB7IC4uLnRoaXMudGFyZ2V0IH07XG4gICAgdGhpcy5mcmVxSW5wdXQudmFsdWUgPSBTdHJpbmcodGhpcy5jdXJyZW50LmZyZXEpO1xuICAgIHRoaXMuYW1wSW5wdXQudmFsdWUgPSBTdHJpbmcodGhpcy5jdXJyZW50LmFtcCk7XG4gICAgdGhpcy5waGFzZUlucHV0LnZhbHVlID0gU3RyaW5nKHRoaXMuY3VycmVudC5waGFzZSk7XG4gICAgdGhpcy5zeW5jTGFiZWxzKCk7XG4gICAgdGhpcy51cGRhdGVMb2NrTWV0cmljKCk7XG4gICAgdGhpcy5jb21wbGV0ZVNvbHZlKCk7XG4gIH1cblxuICBnZXRMb2NrUGN0KCk6IG51bWJlciB7XG4gICAgcmV0dXJuIE1hdGgucm91bmQodGhpcy5sb2NrUGN0KTtcbiAgfVxuXG4gIHByaXZhdGUgc3luY0xhYmVscygpOiB2b2lkIHtcbiAgICB0aGlzLmZyZXFWYWxFbC50ZXh0Q29udGVudCA9IHRoaXMuY3VycmVudC5mcmVxLnRvRml4ZWQoMSk7XG4gICAgdGhpcy5hbXBWYWxFbC50ZXh0Q29udGVudCA9IHRoaXMuY3VycmVudC5hbXAudG9GaXhlZCgyKTtcbiAgICB0aGlzLnBoYXNlVmFsRWwudGV4dENvbnRlbnQgPSB0aGlzLmN1cnJlbnQucGhhc2UudG9GaXhlZCgxKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTG9ja01ldHJpYygpOiB2b2lkIHtcbiAgICBjb25zdCBkZiA9IE1hdGguYWJzKHRoaXMuY3VycmVudC5mcmVxIC0gdGhpcy50YXJnZXQuZnJlcSkgLyAyLjI7XG4gICAgY29uc3QgZGEgPSBNYXRoLmFicyh0aGlzLmN1cnJlbnQuYW1wIC0gdGhpcy50YXJnZXQuYW1wKSAvIDAuNTU7XG4gICAgbGV0IGRQaGFzZSA9IE1hdGguYWJzKHRoaXMuY3VycmVudC5waGFzZSAtIHRoaXMudGFyZ2V0LnBoYXNlKSAlIChNYXRoLlBJICogMik7XG4gICAgaWYgKGRQaGFzZSA+IE1hdGguUEkpIGRQaGFzZSA9IE1hdGguUEkgKiAyIC0gZFBoYXNlO1xuICAgIGNvbnN0IGRwID0gZFBoYXNlIC8gMi40O1xuXG4gICAgY29uc3QgZXJyID0gTWF0aC5zcXJ0KGRmICogZGYgKiAwLjQ1ICsgZGEgKiBkYSAqIDAuMjUgKyBkcCAqIGRwICogMC4zMCk7XG4gICAgdGhpcy5sb2NrUGN0ID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMTAwLCBNYXRoLnJvdW5kKCgxIC0gZXJyKSAqIDEwMCkpKTtcblxuICAgIHRoaXMubG9ja1BjdEVsLnRleHRDb250ZW50ID0gYCR7dGhpcy5sb2NrUGN0fSVgO1xuICAgIHRoaXMubG9ja0ZpbGxFbC5zdHlsZS53aWR0aCA9IGAke3RoaXMubG9ja1BjdH0lYDtcbiAgICB0aGlzLmxvY2tQY3RFbC5zdHlsZS5jb2xvciA9XG4gICAgICB0aGlzLmxvY2tQY3QgPj0gOTAgPyAnIzM0ZDM5OScgOiB0aGlzLmxvY2tQY3QgPj0gNzAgPyAnIzIyZDNlZScgOiAnI2Y1OWUwYic7XG4gICAgdGhpcy5sb2NrQnRuLmRpc2FibGVkID0gdGhpcy5sb2NrUGN0IDwgOTA7XG4gIH1cblxuICBwcml2YXRlIGNvbXBsZXRlU29sdmUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc29sdmVkKSByZXR1cm47XG4gICAgdGhpcy5zb2x2ZWQgPSB0cnVlO1xuICAgIHRoaXMubG9ja1BjdCA9IDEwMDtcbiAgICB0aGlzLmxvY2tQY3RFbC50ZXh0Q29udGVudCA9ICcxMDAlIExPQ0tFRCc7XG4gICAgdGhpcy5sb2NrRmlsbEVsLnN0eWxlLndpZHRoID0gJzEwMCUnO1xuICAgIHRoaXMub25Tb2x2ZWQoKTtcbiAgfVxuXG4gIHVwZGF0ZUFuZFJlbmRlcihkdDogbnVtYmVyLCB0aW1lOiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuc29sdmVkICYmIHRoaXMubG9ja1BjdCA+PSA5NSkge1xuICAgICAgdGhpcy5ob2xkTG9ja1RpbWVyICs9IGR0O1xuICAgICAgaWYgKHRoaXMuaG9sZExvY2tUaW1lciA+PSAwLjM1KSB7XG4gICAgICAgIHRoaXMuY29tcGxldGVTb2x2ZSgpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmhvbGRMb2NrVGltZXIgPSAwO1xuICAgIH1cblxuICAgIGNvbnN0IHcgPSB0aGlzLmNhbnZhcy53aWR0aDtcbiAgICBjb25zdCBoID0gdGhpcy5jYW52YXMuaGVpZ2h0O1xuICAgIGNvbnN0IG1pZFkgPSBoIC8gMjtcbiAgICBjb25zdCBtYXhBbXBQeCA9IGggKiAwLjM3O1xuICAgIGNvbnN0IHsgY3R4IH0gPSB0aGlzO1xuXG4gICAgY3R4LmNsZWFyUmVjdCgwLCAwLCB3LCBoKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJyMwNDBiMTQnO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIC8vIE9zY2lsbG9zY29wZSBncmlkXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMzQsIDIxMSwgMjM4LCAwLjE0KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgZm9yIChsZXQgeCA9IDA7IHggPD0gdzsgeCArPSB3IC8gMTApIHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oeCwgMCk7XG4gICAgICBjdHgubGluZVRvKHgsIGgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cbiAgICBmb3IgKGxldCB5ID0gMDsgeSA8PSBoOyB5ICs9IGggLyA0KSB7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKDAsIHkpO1xuICAgICAgY3R4LmxpbmVUbyh3LCB5KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICAvLyBDZW50ZXIgYXhpc1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC4zNSknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKDAsIG1pZFkpO1xuICAgIGN0eC5saW5lVG8odywgbWlkWSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgY29uc3Qgc2Nyb2xsID0gdGltZSAqIDIuMjtcblxuICAgIC8vIDEuIEludGVyZmVyZW5jZSByZXNpZHVhbCB3YXZlIChhbWJlci9tYWdlbnRhKVxuICAgIGNvbnN0IHJlc2lkdWFsU2NhbGUgPSBNYXRoLm1heCgwLjAzLCAoMTAwIC0gdGhpcy5sb2NrUGN0KSAvIDEwMCk7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgyNDUsIDE1OCwgMTEsICR7MC4yMiArIHJlc2lkdWFsU2NhbGUgKiAwLjQ1fSlgO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjY7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAobGV0IHggPSAwOyB4IDw9IHc7IHggKz0gMykge1xuICAgICAgY29uc3QgbnggPSAoeCAvIHcpICogTWF0aC5QSSAqIDI7XG4gICAgICBjb25zdCB5VCA9IE1hdGguc2luKG54ICogdGhpcy50YXJnZXQuZnJlcSArIHRoaXMudGFyZ2V0LnBoYXNlICsgc2Nyb2xsKSAqIHRoaXMudGFyZ2V0LmFtcDtcbiAgICAgIGNvbnN0IHlDID0gTWF0aC5zaW4obnggKiB0aGlzLmN1cnJlbnQuZnJlcSArIHRoaXMuY3VycmVudC5waGFzZSArIHNjcm9sbCkgKiB0aGlzLmN1cnJlbnQuYW1wO1xuICAgICAgY29uc3QgeSA9IG1pZFkgLSAoeVQgLSB5QykgKiBtYXhBbXBQeCAqIDAuNztcbiAgICAgIGlmICh4ID09PSAwKSBjdHgubW92ZVRvKHgsIHkpO1xuICAgICAgZWxzZSBjdHgubGluZVRvKHgsIHkpO1xuICAgIH1cbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIDIuIFJlZmVyZW5jZSBvcmJpdGFsIGNhcnJpZXIgd2F2ZSAoZW1lcmFsZCBkYXNoZWQpXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzM0ZDM5OSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDIuNjtcbiAgICBjdHguc2V0TGluZURhc2goWzcsIDVdKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgZm9yIChsZXQgeCA9IDA7IHggPD0gdzsgeCArPSAzKSB7XG4gICAgICBjb25zdCBueCA9ICh4IC8gdykgKiBNYXRoLlBJICogMjtcbiAgICAgIGNvbnN0IHkgPVxuICAgICAgICBtaWRZIC1cbiAgICAgICAgTWF0aC5zaW4obnggKiB0aGlzLnRhcmdldC5mcmVxICsgdGhpcy50YXJnZXQucGhhc2UgKyBzY3JvbGwpICogdGhpcy50YXJnZXQuYW1wICogbWF4QW1wUHg7XG4gICAgICBpZiAoeCA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgIGVsc2UgY3R4LmxpbmVUbyh4LCB5KTtcbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyAzLiBQbGF5ZXIgc2Vuc29yIHdhdmUgKGdsb3dpbmcgY3lhbiBzb2xpZClcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IHRoaXMubG9ja1BjdCA+PSA5MCA/ICcjNmVlN2I3JyA6ICcjMjJkM2VlJztcbiAgICBjdHgubGluZVdpZHRoID0gMztcbiAgICBjdHguc2hhZG93Q29sb3IgPSB0aGlzLmxvY2tQY3QgPj0gOTAgPyAnIzM0ZDM5OScgOiAnIzIyZDNlZSc7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSAxMDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgZm9yIChsZXQgeCA9IDA7IHggPD0gdzsgeCArPSAzKSB7XG4gICAgICBjb25zdCBueCA9ICh4IC8gdykgKiBNYXRoLlBJICogMjtcbiAgICAgIGNvbnN0IHkgPVxuICAgICAgICBtaWRZIC1cbiAgICAgICAgTWF0aC5zaW4obnggKiB0aGlzLmN1cnJlbnQuZnJlcSArIHRoaXMuY3VycmVudC5waGFzZSArIHNjcm9sbCkgKiB0aGlzLmN1cnJlbnQuYW1wICogbWF4QW1wUHg7XG4gICAgICBpZiAoeCA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgIGVsc2UgY3R4LmxpbmVUbyh4LCB5KTtcbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7IENlbGxTYW1wbGUsIEdyaWRDZWxsLCBNaXNzaW9uQ29uZmlnLCBab25lQ2xhc3MgfSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgQ09MX0xBQkVMUyA9ICdBQkNERUZHSElKJztcblxuZnVuY3Rpb24gcm91bmQyKG46IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBNYXRoLnJvdW5kKG4gKiAxMDApIC8gMTAwO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY29tcHV0ZU5kdmkocmVkOiBudW1iZXIsIG5pcjogbnVtYmVyKTogbnVtYmVyIHtcbiAgY29uc3QgZGVub20gPSBuaXIgKyByZWQ7XG4gIGlmIChkZW5vbSA8PSAwLjAwMDEpIHJldHVybiAwO1xuICByZXR1cm4gcm91bmQyKChuaXIgLSByZWQpIC8gZGVub20pO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY2xhc3NpZnlOZHZpKG5kdmk6IG51bWJlciwgaXNXYXRlcjogYm9vbGVhbik6IFpvbmVDbGFzcyB7XG4gIGlmIChpc1dhdGVyKSByZXR1cm4gJ3dhdGVyJztcbiAgaWYgKG5kdmkgPj0gMC41NSkgcmV0dXJuICdoZWFsdGh5JztcbiAgaWYgKG5kdmkgPj0gMC4yMCkgcmV0dXJuICdkcm91Z2h0JztcbiAgcmV0dXJuICdsb2dnaW5nJztcbn1cblxuZnVuY3Rpb24gbWFrZVNhbXBsZSh6b25lQ2xhc3M6IFpvbmVDbGFzcywgc2VlZDogbnVtYmVyLCBleGFjdFBhaXI/OiBbbnVtYmVyLCBudW1iZXJdKTogQ2VsbFNhbXBsZSB7XG4gIGlmIChleGFjdFBhaXIpIHtcbiAgICBjb25zdCBbcmVkLCBuaXJdID0gZXhhY3RQYWlyO1xuICAgIHJldHVybiB7XG4gICAgICByZWQ6IHJvdW5kMihyZWQpLFxuICAgICAgbmlyOiByb3VuZDIobmlyKSxcbiAgICAgIG5kdmk6IGNvbXB1dGVOZHZpKHJlZCwgbmlyKSxcbiAgICAgIHpvbmVDbGFzcyxcbiAgICB9O1xuICB9XG4gIC8vIERldGVybWluaXN0aWMgc3VidGxlIHZhcmlhdGlvbiBwZXIgY2VsbFxuICBjb25zdCBqaXR0ZXIgPSAoKE1hdGguc2luKHNlZWQgKiAxMi45ODk4KSAqIDQzNzU4LjU0NTMpICUgMSArIDEpICUgMTtcbiAgY29uc3Qgaml0dGVyMiA9ICgoTWF0aC5zaW4oc2VlZCAqIDc4LjIzMyArIDEuNykgKiAyNDYzNC42MzQ1KSAlIDEgKyAxKSAlIDE7XG5cbiAgaWYgKHpvbmVDbGFzcyA9PT0gJ3dhdGVyJykge1xuICAgIGNvbnN0IHJlZCA9IHJvdW5kMigwLjE0ICsgaml0dGVyICogMC4wNik7XG4gICAgY29uc3QgbmlyID0gcm91bmQyKDAuMDUgKyBqaXR0ZXIyICogMC4wNCk7XG4gICAgcmV0dXJuIHsgcmVkLCBuaXIsIG5kdmk6IGNvbXB1dGVOZHZpKHJlZCwgbmlyKSwgem9uZUNsYXNzOiAnd2F0ZXInIH07XG4gIH1cbiAgaWYgKHpvbmVDbGFzcyA9PT0gJ2hlYWx0aHknKSB7XG4gICAgY29uc3QgcmVkID0gcm91bmQyKDAuMDggKyBqaXR0ZXIgKiAwLjA2KTtcbiAgICBjb25zdCBuaXIgPSByb3VuZDIoMC42OCArIGppdHRlcjIgKiAwLjE2KTtcbiAgICByZXR1cm4geyByZWQsIG5pciwgbmR2aTogY29tcHV0ZU5kdmkocmVkLCBuaXIpLCB6b25lQ2xhc3M6ICdoZWFsdGh5JyB9O1xuICB9XG4gIGlmICh6b25lQ2xhc3MgPT09ICdkcm91Z2h0Jykge1xuICAgIGNvbnN0IHJlZCA9IHJvdW5kMigwLjI0ICsgaml0dGVyICogMC4wOCk7XG4gICAgY29uc3QgbmlyID0gcm91bmQyKDAuNTAgKyBqaXR0ZXIyICogMC4xMCk7XG4gICAgcmV0dXJuIHsgcmVkLCBuaXIsIG5kdmk6IGNvbXB1dGVOZHZpKHJlZCwgbmlyKSwgem9uZUNsYXNzOiAnZHJvdWdodCcgfTtcbiAgfVxuICAvLyBsb2dnaW5nIC8gY2xlYXJlZCBzb2lsXG4gIGNvbnN0IHJlZCA9IHJvdW5kMigwLjM2ICsgaml0dGVyICogMC4wOCk7XG4gIGNvbnN0IG5pciA9IHJvdW5kMigwLjQxICsgaml0dGVyMiAqIDAuMDcpO1xuICByZXR1cm4geyByZWQsIG5pciwgbmR2aTogY29tcHV0ZU5kdmkocmVkLCBuaXIpLCB6b25lQ2xhc3M6ICdsb2dnaW5nJyB9O1xufVxuXG5pbnRlcmZhY2UgTWlzc2lvbkJsdWVwcmludCB7XG4gIGlkOiBzdHJpbmc7XG4gIGluZGV4OiBudW1iZXI7XG4gIG5hbWU6IHN0cmluZztcbiAgcmVnaW9uU3VidGl0bGU6IHN0cmluZztcbiAgaW1hZ2VQYXRoOiBzdHJpbmc7XG4gIGNlbGxBcmVhS20yOiBudW1iZXI7XG4gIHllYXIxTGFiZWw6IHN0cmluZztcbiAgeWVhcjJMYWJlbDogc3RyaW5nO1xuICB3YXRlckNvb3Jkczogc3RyaW5nW107XG4gIC8vIFllYXIgMSBub24taGVhbHRoeSBvdmVycmlkZXNcbiAgcGFzczFEcm91Z2h0OiBzdHJpbmdbXTtcbiAgcGFzczFMb2dnaW5nOiBzdHJpbmdbXTtcbiAgLy8gWWVhciAyIG5vbi1oZWFsdGh5IG92ZXJyaWRlcyAoY2hhbmdlcyByZWxhdGl2ZSB0byBZZWFyIDEgYXJlIGF1dG8tZGVyaXZlZClcbiAgcGFzczJEcm91Z2h0OiBzdHJpbmdbXTtcbiAgcGFzczJMb2dnaW5nOiBzdHJpbmdbXTtcbiAgLy8gRmxhZ2dlZCBZZWFyIDIgem9uZXMgd2l0aCBleGFjdCBjbGVhbiBSZWQvTklSIHBhaXJzIGZvciBjcmlzcCBtYXRoXG4gIGZsYWdnZWRQYWlyczogUmVjb3JkPHN0cmluZywgeyByZWQ6IG51bWJlcjsgbmlyOiBudW1iZXI7IGNsczogWm9uZUNsYXNzIH0+O1xuICBmbGFyZVRyaWdnZXJBZnRlclZlcmlmaWVkOiBudW1iZXI7XG4gIGZsYXJlVGFyZ2V0OiB7IGZyZXE6IG51bWJlcjsgYW1wOiBudW1iZXI7IHBoYXNlOiBudW1iZXIgfTtcbn1cblxuY29uc3QgQkxVRVBSSU5UUzogTWlzc2lvbkJsdWVwcmludFtdID0gW1xuICB7XG4gICAgaWQ6ICdlbWVyYWxkX2Jhc2luJyxcbiAgICBpbmRleDogMCxcbiAgICBuYW1lOiAnRW1lcmFsZCBCYXNpbicsXG4gICAgcmVnaW9uU3VidGl0bGU6ICdUcm9waWNhbCBSYWluZm9yZXN0IFx1MjAxNCBMb2dnaW5nIFBhdHJvbCcsXG4gICAgaW1hZ2VQYXRoOiAnYXNzZXRzL2JhY2tncm91bmRzL2Jpb21lX2FtYXpvbi5wbmcnLFxuICAgIGNlbGxBcmVhS20yOiAxLFxuICAgIHllYXIxTGFiZWw6ICcyMDI0JyxcbiAgICB5ZWFyMkxhYmVsOiAnMjAyNScsXG4gICAgLy8gRGlhZ29uYWwgcml2ZXIgbWF0Y2hpbmcgYmlvbWVfYW1hem9uLnBuZyAoYm90dG9tLWxlZnQgdG8gdG9wLXJpZ2h0KVxuICAgIHdhdGVyQ29vcmRzOiBbXG4gICAgICAnQTEwJywgJ0I5JywgJ0IxMCcsICdDOCcsICdDOScsICdENycsICdEOCcsICdFNicsICdFNycsXG4gICAgICAnRjUnLCAnRjYnLCAnRzQnLCAnRzUnLCAnSDMnLCAnSDQnLCAnSTInLCAnSjEnLCAnSjInLFxuICAgIF0sXG4gICAgcGFzczFEcm91Z2h0OiBbJ0IzJywgJ0MzJywgJ0I0J10sIC8vIDMgY2VsbHMgc3RyZXNzZWQgaW4gWXIgMTsgQjQgJiBDMyByZWNvdmVyIGluIFlyIDIhXG4gICAgcGFzczFMb2dnaW5nOiBbJ0c4JywgJ0g4J10sIC8vIFByZS1leGlzdGluZyBjbGVhcmluZyBpbiBZciAxXG4gICAgLy8gWWVhciAyOiA0IE5FVyBsb2dnaW5nIGNlbGxzIChGOCwgRjksIEc5LCBIOSksIDMgTkVXIGRyb3VnaHQgY2VsbHMgKEEyLCBCMiwgQzIpLCAyIFJFR1JPV1RIIGNlbGxzIChCNCwgQzMpXG4gICAgcGFzczJEcm91Z2h0OiBbJ0IzJywgJ0EyJywgJ0IyJywgJ0MyJ10sXG4gICAgcGFzczJMb2dnaW5nOiBbJ0c4JywgJ0g4JywgJ0Y4JywgJ0Y5JywgJ0c5JywgJ0g5J10sXG4gICAgZmxhZ2dlZFBhaXJzOiB7XG4gICAgICAvLyAoMC40MCAtIDAuMzQpIC8gKDAuNDAgKyAwLjM0KSA9IDAuMDYgLyAwLjc0ID0gMC4wOCAtPiBJbGxlZ2FsIExvZ2dpbmdcbiAgICAgIEY4OiB7IHJlZDogMC4zNCwgbmlyOiAwLjQwLCBjbHM6ICdsb2dnaW5nJyB9LFxuICAgICAgLy8gKDAuNTYgLSAwLjI0KSAvICgwLjU2ICsgMC4yNCkgPSAwLjMyIC8gMC44MCA9IDAuNDAgLT4gRHJvdWdodCBTdHJlc3NcbiAgICAgIEIyOiB7IHJlZDogMC4yNCwgbmlyOiAwLjU2LCBjbHM6ICdkcm91Z2h0JyB9LFxuICAgICAgLy8gKDAuNzYgLSAwLjE0KSAvICgwLjc2ICsgMC4xNCkgPSAwLjYyIC8gMC45MCA9IDAuNjkgLT4gSGVhbHRoeSBDYW5vcHkgLyBSZWdyb3d0aFxuICAgICAgQzM6IHsgcmVkOiAwLjE0LCBuaXI6IDAuNzYsIGNsczogJ2hlYWx0aHknIH0sXG4gICAgfSxcbiAgICBmbGFyZVRyaWdnZXJBZnRlclZlcmlmaWVkOiAxLFxuICAgIGZsYXJlVGFyZ2V0OiB7IGZyZXE6IDMuMCwgYW1wOiAwLjc1LCBwaGFzZTogMS42IH0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ2VzdHVhcnlfZGVsdGEnLFxuICAgIGluZGV4OiAxLFxuICAgIG5hbWU6ICdFc3R1YXJ5IERlbHRhJyxcbiAgICByZWdpb25TdWJ0aXRsZTogJ0NvYXN0YWwgTWFuZ3JvdmUgXHUyMDE0IFJlZ3Jvd3RoIFN1cnZleScsXG4gICAgaW1hZ2VQYXRoOiAnYXNzZXRzL2JhY2tncm91bmRzL2Jpb21lX21hbmdyb3ZlLnBuZycsXG4gICAgY2VsbEFyZWFLbTI6IDIsXG4gICAgeWVhcjFMYWJlbDogJzIwMjQnLFxuICAgIHllYXIyTGFiZWw6ICcyMDI1JyxcbiAgICAvLyBDb2FzdGFsIG9jZWFuIGFsb25nIHJpZ2h0IHNpZGUgKyBlc3R1YXJ5IGNoYW5uZWxzIG1hdGNoaW5nIGJpb21lX21hbmdyb3ZlLnBuZ1xuICAgIHdhdGVyQ29vcmRzOiBbXG4gICAgICAnSTEnLCAnSjEnLCAnSTInLCAnSjInLCAnSTMnLCAnSjMnLCAnSTQnLCAnSjQnLCAnSTUnLCAnSjUnLFxuICAgICAgJ0k2JywgJ0o2JywgJ0k3JywgJ0o3JywgJ0k4JywgJ0o4JywgJ0k5JywgJ0o5JywgJ0kxMCcsICdKMTAnLFxuICAgICAgJ0g1JywgJ0g2JywgJ0c2JywgJ0Y3JywgJ0U4JyxcbiAgICBdLFxuICAgIC8vIFlyIDEgaGFkIDUgZGVncmFkZWQvY2xlYXJlZCBjb2FzdGFsIHBsb3RzICYgMiBkcm91Z2h0IHBsb3RzXG4gICAgcGFzczFEcm91Z2h0OiBbJ0MyJywgJ0QyJywgJ0MzJywgJ0QzJ10sXG4gICAgcGFzczFMb2dnaW5nOiBbJ0I3JywgJ0I4JywgJ0M4JywgJ0Y0J10sXG4gICAgLy8gWXIgMjogMyBORVcgbG9nZ2luZyAoQTQsIEE1LCBCNSksIDIgTkVXIGRyb3VnaHQgKEUyLCBFMyksIDQgUkVHUk9XVEggKEMyLCBEMiwgQzMsIEY0KVxuICAgIHBhc3MyRHJvdWdodDogWydEMycsICdFMicsICdFMyddLFxuICAgIHBhc3MyTG9nZ2luZzogWydCNycsICdCOCcsICdDOCcsICdBNCcsICdBNScsICdCNSddLFxuICAgIGZsYWdnZWRQYWlyczoge1xuICAgICAgLy8gKDAuNDUgLSAwLjM1KSAvICgwLjQ1ICsgMC4zNSkgPSAwLjEwIC8gMC44MCA9IDAuMTMgLT4gSWxsZWdhbCBMb2dnaW5nXG4gICAgICBBNDogeyByZWQ6IDAuMzUsIG5pcjogMC40NSwgY2xzOiAnbG9nZ2luZycgfSxcbiAgICAgIC8vICgwLjU0IC0gMC4yNikgLyAoMC41NCArIDAuMjYpID0gMC4yOCAvIDAuODAgPSAwLjM1IC0+IERyb3VnaHQgU3RyZXNzXG4gICAgICBFMjogeyByZWQ6IDAuMjYsIG5pcjogMC41NCwgY2xzOiAnZHJvdWdodCcgfSxcbiAgICAgIC8vICgwLjgwIC0gMC4xMCkgLyAoMC44MCArIDAuMTApID0gMC43MCAvIDAuOTAgPSAwLjc4IC0+IE1hbmdyb3ZlIFJlZ3Jvd3RoXG4gICAgICBGNDogeyByZWQ6IDAuMTAsIG5pcjogMC44MCwgY2xzOiAnaGVhbHRoeScgfSxcbiAgICAgIC8vICgwLjcyIC0gMC4xOCkgLyAoMC43MiArIDAuMTgpID0gMC41NCAvIDAuOTAgPSAwLjYwIC0+IE1hbmdyb3ZlIFJlZ3Jvd3RoXG4gICAgICBDMjogeyByZWQ6IDAuMTgsIG5pcjogMC43MiwgY2xzOiAnaGVhbHRoeScgfSxcbiAgICB9LFxuICAgIGZsYXJlVHJpZ2dlckFmdGVyVmVyaWZpZWQ6IDIsXG4gICAgZmxhcmVUYXJnZXQ6IHsgZnJlcTogMy44LCBhbXA6IDAuNjUsIHBoYXNlOiAzLjEgfSxcbiAgfSxcbiAge1xuICAgIGlkOiAnaGlnaGxhbmRfd2F0ZXJzaGVkJyxcbiAgICBpbmRleDogMixcbiAgICBuYW1lOiAnSGlnaGxhbmQgV2F0ZXJzaGVkJyxcbiAgICByZWdpb25TdWJ0aXRsZTogJ01vbnRhbmUgQ29uaWZlcnMgXHUyMDE0IERyb3VnaHQgV2F0Y2gnLFxuICAgIGltYWdlUGF0aDogJ2Fzc2V0cy9iYWNrZ3JvdW5kcy9iaW9tZV9oaWdobGFuZC5wbmcnLFxuICAgIGNlbGxBcmVhS20yOiAyLFxuICAgIHllYXIxTGFiZWw6ICcyMDI0JyxcbiAgICB5ZWFyMkxhYmVsOiAnMjAyNScsXG4gICAgLy8gV2luZGluZyBhbHBpbmUgc3RyZWFtc1xuICAgIHdhdGVyQ29vcmRzOiBbXG4gICAgICAnQTUnLCAnQjUnLCAnQzYnLCAnRDYnLCAnRTcnLCAnRjYnLCAnRzUnLCAnSDQnLCAnSTQnLCAnSjMnLFxuICAgIF0sXG4gICAgcGFzczFEcm91Z2h0OiBbJ0MyJywgJ0QyJywgJ0UyJ10sXG4gICAgcGFzczFMb2dnaW5nOiBbJ0g4JywgJ0k4J10sXG4gICAgLy8gWXIgMjogMyBORVcgbG9nZ2luZyAoRzgsIEc5LCBIOSksIDQgTkVXIGRyb3VnaHQgKEI4LCBDOCwgRDgsIEU4KSwgMyBSRUdST1dUSCAoQzIsIEQyLCBFMilcbiAgICBwYXNzMkRyb3VnaHQ6IFsnQjgnLCAnQzgnLCAnRDgnLCAnRTgnXSxcbiAgICBwYXNzMkxvZ2dpbmc6IFsnSDgnLCAnSTgnLCAnRzgnLCAnRzknLCAnSDknXSxcbiAgICBmbGFnZ2VkUGFpcnM6IHtcbiAgICAgIC8vICgwLjQyIC0gMC4zOCkgLyAoMC40MiArIDAuMzgpID0gMC4wNCAvIDAuODAgPSAwLjA1IC0+IElsbGVnYWwgTG9nZ2luZ1xuICAgICAgRzg6IHsgcmVkOiAwLjM4LCBuaXI6IDAuNDIsIGNsczogJ2xvZ2dpbmcnIH0sXG4gICAgICAvLyAoMC41MCAtIDAuMjUpIC8gKDAuNTAgKyAwLjI1KSA9IDAuMjUgLyAwLjc1ID0gMC4zMyAtPiBEcm91Z2h0IFN0cmVzc1xuICAgICAgQzg6IHsgcmVkOiAwLjI1LCBuaXI6IDAuNTAsIGNsczogJ2Ryb3VnaHQnIH0sXG4gICAgICAvLyAoMC42MCAtIDAuMzApIC8gKDAuNjAgKyAwLjMwKSA9IDAuMzAgLyAwLjkwID0gMC4zMyAtPiBEcm91Z2h0IFN0cmVzc1xuICAgICAgRTg6IHsgcmVkOiAwLjMwLCBuaXI6IDAuNjAsIGNsczogJ2Ryb3VnaHQnIH0sXG4gICAgICAvLyAoMC43NSAtIDAuMTUpIC8gKDAuNzUgKyAwLjE1KSA9IDAuNjAgLyAwLjkwID0gMC42NyAtPiBIZWFsdGh5IENhbm9weSAvIFJlZ3Jvd3RoXG4gICAgICBEMjogeyByZWQ6IDAuMTUsIG5pcjogMC43NSwgY2xzOiAnaGVhbHRoeScgfSxcbiAgICB9LFxuICAgIGZsYXJlVHJpZ2dlckFmdGVyVmVyaWZpZWQ6IDIsXG4gICAgZmxhcmVUYXJnZXQ6IHsgZnJlcTogMi40LCBhbXA6IDAuODUsIHBoYXNlOiA0LjUgfSxcbiAgfSxcbl07XG5cbmV4cG9ydCBmdW5jdGlvbiBidWlsZE1pc3Npb24oaW5kZXg6IG51bWJlcik6IE1pc3Npb25Db25maWcge1xuICBjb25zdCBicCA9IEJMVUVQUklOVFNbaW5kZXggJSBCTFVFUFJJTlRTLmxlbmd0aF07XG4gIGNvbnN0IGdyaWRTaXplID0gMTA7XG4gIGNvbnN0IHdhdGVyU2V0ID0gbmV3IFNldChicC53YXRlckNvb3Jkcyk7XG4gIGNvbnN0IHAxRHJvdWdodCA9IG5ldyBTZXQoYnAucGFzczFEcm91Z2h0KTtcbiAgY29uc3QgcDFMb2dnaW5nID0gbmV3IFNldChicC5wYXNzMUxvZ2dpbmcpO1xuICBjb25zdCBwMkRyb3VnaHQgPSBuZXcgU2V0KGJwLnBhc3MyRHJvdWdodCk7XG4gIGNvbnN0IHAyTG9nZ2luZyA9IG5ldyBTZXQoYnAucGFzczJMb2dnaW5nKTtcblxuICBjb25zdCBjZWxsczogR3JpZENlbGxbXSA9IFtdO1xuICBsZXQgbmV3TG9nZ2luZ0NlbGxzID0gMDtcbiAgbGV0IG5ld0Ryb3VnaHRDZWxscyA9IDA7XG4gIGxldCByZWdyb3d0aENlbGxzID0gMDtcblxuICBmb3IgKGxldCByb3cgPSAwOyByb3cgPCBncmlkU2l6ZTsgcm93KyspIHtcbiAgICBmb3IgKGxldCBjb2wgPSAwOyBjb2wgPCBncmlkU2l6ZTsgY29sKyspIHtcbiAgICAgIGNvbnN0IGNvb3JkID0gYCR7Q09MX0xBQkVMU1tjb2xdfSR7cm93ICsgMX1gO1xuICAgICAgY29uc3Qgc2VlZCA9IChicC5pbmRleCArIDEpICogMTMxICsgcm93ICogMTcgKyBjb2wgKiA3O1xuXG4gICAgICBjb25zdCBpc1dhdGVyID0gd2F0ZXJTZXQuaGFzKGNvb3JkKTtcbiAgICAgIGNvbnN0IGNsczE6IFpvbmVDbGFzcyA9IGlzV2F0ZXJcbiAgICAgICAgPyAnd2F0ZXInXG4gICAgICAgIDogcDFMb2dnaW5nLmhhcyhjb29yZClcbiAgICAgICAgICA/ICdsb2dnaW5nJ1xuICAgICAgICAgIDogcDFEcm91Z2h0Lmhhcyhjb29yZClcbiAgICAgICAgICAgID8gJ2Ryb3VnaHQnXG4gICAgICAgICAgICA6ICdoZWFsdGh5JztcblxuICAgICAgY29uc3QgZmxhZ2dlZEluZm8gPSBicC5mbGFnZ2VkUGFpcnNbY29vcmRdO1xuICAgICAgY29uc3QgY2xzMjogWm9uZUNsYXNzID0gZmxhZ2dlZEluZm9cbiAgICAgICAgPyBmbGFnZ2VkSW5mby5jbHNcbiAgICAgICAgOiBpc1dhdGVyXG4gICAgICAgICAgPyAnd2F0ZXInXG4gICAgICAgICAgOiBwMkxvZ2dpbmcuaGFzKGNvb3JkKVxuICAgICAgICAgICAgPyAnbG9nZ2luZydcbiAgICAgICAgICAgIDogcDJEcm91Z2h0Lmhhcyhjb29yZClcbiAgICAgICAgICAgICAgPyAnZHJvdWdodCdcbiAgICAgICAgICAgICAgOiAnaGVhbHRoeSc7XG5cbiAgICAgIGNvbnN0IHBhc3MxID0gbWFrZVNhbXBsZShjbHMxLCBzZWVkKTtcbiAgICAgIGNvbnN0IHBhc3MyID0gZmxhZ2dlZEluZm9cbiAgICAgICAgPyBtYWtlU2FtcGxlKGNsczIsIHNlZWQgKyA1MCwgW2ZsYWdnZWRJbmZvLnJlZCwgZmxhZ2dlZEluZm8ubmlyXSlcbiAgICAgICAgOiBtYWtlU2FtcGxlKGNsczIsIHNlZWQgKyA1MCk7XG5cbiAgICAgIGxldCBjaGFuZ2VUeXBlOiBHcmlkQ2VsbFsnY2hhbmdlVHlwZSddID0gJ25vbmUnO1xuICAgICAgaWYgKGNsczEgIT09IGNsczIgJiYgIWlzV2F0ZXIpIHtcbiAgICAgICAgaWYgKGNsczIgPT09ICdsb2dnaW5nJykge1xuICAgICAgICAgIGNoYW5nZVR5cGUgPSAnbG9nZ2luZyc7XG4gICAgICAgICAgbmV3TG9nZ2luZ0NlbGxzKys7XG4gICAgICAgIH0gZWxzZSBpZiAoY2xzMiA9PT0gJ2Ryb3VnaHQnKSB7XG4gICAgICAgICAgY2hhbmdlVHlwZSA9ICdkcm91Z2h0JztcbiAgICAgICAgICBuZXdEcm91Z2h0Q2VsbHMrKztcbiAgICAgICAgfSBlbHNlIGlmIChjbHMyID09PSAnaGVhbHRoeScpIHtcbiAgICAgICAgICBjaGFuZ2VUeXBlID0gJ3JlZ3Jvd3RoJztcbiAgICAgICAgICByZWdyb3d0aENlbGxzKys7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgY2VsbHMucHVzaCh7XG4gICAgICAgIGNvbCxcbiAgICAgICAgcm93LFxuICAgICAgICBjb29yZCxcbiAgICAgICAgcGFzczEsXG4gICAgICAgIHBhc3MyLFxuICAgICAgICBmbGFnZ2VkOiBCb29sZWFuKGZsYWdnZWRJbmZvKSxcbiAgICAgICAgdmVyaWZpZWQ6IGZhbHNlLFxuICAgICAgICBjaGFuZ2VUeXBlLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBpZDogYnAuaWQsXG4gICAgaW5kZXg6IGJwLmluZGV4LFxuICAgIG5hbWU6IGJwLm5hbWUsXG4gICAgcmVnaW9uU3VidGl0bGU6IGJwLnJlZ2lvblN1YnRpdGxlLFxuICAgIGltYWdlUGF0aDogYnAuaW1hZ2VQYXRoLFxuICAgIGNlbGxBcmVhS20yOiBicC5jZWxsQXJlYUttMixcbiAgICB5ZWFyMUxhYmVsOiBicC55ZWFyMUxhYmVsLFxuICAgIHllYXIyTGFiZWw6IGJwLnllYXIyTGFiZWwsXG4gICAgZ3JpZFNpemUsXG4gICAgY2VsbHMsXG4gICAgZXhwZWN0ZWRDaGFuZ2VzS20yOiB7XG4gICAgICBsb2dnaW5nOiBuZXdMb2dnaW5nQ2VsbHMgKiBicC5jZWxsQXJlYUttMixcbiAgICAgIGRyb3VnaHQ6IG5ld0Ryb3VnaHRDZWxscyAqIGJwLmNlbGxBcmVhS20yLFxuICAgICAgcmVncm93dGg6IHJlZ3Jvd3RoQ2VsbHMgKiBicC5jZWxsQXJlYUttMixcbiAgICB9LFxuICAgIGZsYXJlVHJpZ2dlckFmdGVyVmVyaWZpZWQ6IGJwLmZsYXJlVHJpZ2dlckFmdGVyVmVyaWZpZWQsXG4gICAgZmxhcmVUYXJnZXQ6IHsgLi4uYnAuZmxhcmVUYXJnZXQgfSxcbiAgfTtcbn1cblxuZXhwb3J0IGNvbnN0IFRPVEFMX01JU1NJT05TID0gQkxVRVBSSU5UUy5sZW5ndGg7XG4iLCAiaW1wb3J0IHR5cGUgeyBHcmlkQ2VsbCwgTWlzc2lvbkNvbmZpZywgUGFzc1llYXIsIFNwZWN0cmFsQmFuZCB9IGZyb20gJy4vdHlwZXMnO1xuXG5jb25zdCBDT0xfTEFCRUxTID0gJ0FCQ0RFRkdISUonO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJhZGFyUmVuZGVyU3RhdGUge1xuICBtaXNzaW9uOiBNaXNzaW9uQ29uZmlnO1xuICBiYW5kOiBTcGVjdHJhbEJhbmQ7XG4gIHBhc3M6IFBhc3NZZWFyO1xuICBkaWZmT3ZlcmxheTogYm9vbGVhbjtcbiAgc2VsZWN0ZWRDb29yZDogc3RyaW5nO1xuICBmbGFyZUFjdGl2ZTogYm9vbGVhbjtcbiAgdGltZTogbnVtYmVyO1xufVxuXG5leHBvcnQgY2xhc3MgUmFkYXJDYW52YXMge1xuICBwcml2YXRlIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG4gIHByaXZhdGUgc3RhZ2VFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaW1hZ2VDYWNoZSA9IG5ldyBNYXA8c3RyaW5nLCBIVE1MSW1hZ2VFbGVtZW50PigpO1xuICBwcml2YXRlIGNzc1NpemUgPSA1MjA7XG4gIHByaXZhdGUgZ3V0dGVyID0gMjQ7XG4gIHByaXZhdGUgZ3JpZFBpeGVscyA9IDQ5MDtcbiAgcHJpdmF0ZSBvbkNlbGxDbGljazogKGNlbGw6IEdyaWRDZWxsKSA9PiB2b2lkO1xuICBwcml2YXRlIGxhc3RTdGF0ZTogUmFkYXJSZW5kZXJTdGF0ZSB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKFxuICAgIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQsXG4gICAgc3RhZ2VFbDogSFRNTEVsZW1lbnQsXG4gICAgb25DZWxsQ2xpY2s6IChjZWxsOiBHcmlkQ2VsbCkgPT4gdm9pZFxuICApIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCdDb3VsZCBub3QgaW5pdGlhbGl6ZSAyRCBjb250ZXh0IGZvciByYWRhciBjYW52YXMnKTtcbiAgICB0aGlzLmN0eCA9IGN0eDtcbiAgICB0aGlzLnN0YWdlRWwgPSBzdGFnZUVsO1xuICAgIHRoaXMub25DZWxsQ2xpY2sgPSBvbkNlbGxDbGljaztcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdGhpcy5oYW5kbGVQb2ludGVyRG93bik7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMucmVzaXplKTtcbiAgICB0aGlzLnJlc2l6ZSgpO1xuICB9XG5cbiAgcHJlbG9hZEltYWdlKHBhdGg6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICh0aGlzLmltYWdlQ2FjaGUuaGFzKHBhdGgpKSByZXR1cm47XG4gICAgY29uc3QgaW1nID0gbmV3IEltYWdlKCk7XG4gICAgaW1nLnNyYyA9IHBhdGg7XG4gICAgdGhpcy5pbWFnZUNhY2hlLnNldChwYXRoLCBpbWcpO1xuICB9XG5cbiAgcmVzaXplID0gKCk6IHZvaWQgPT4ge1xuICAgIGNvbnN0IHJlY3QgPSB0aGlzLnN0YWdlRWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgYXZhaWxXID0gTWF0aC5tYXgoMjQwLCByZWN0LndpZHRoIC0gMTYpO1xuICAgIGNvbnN0IGF2YWlsSCA9IE1hdGgubWF4KDI0MCwgcmVjdC5oZWlnaHQgLSAxNik7XG4gICAgY29uc3Qgc2lkZSA9IE1hdGguZmxvb3IoTWF0aC5taW4oYXZhaWxXLCBhdmFpbEgpKTtcbiAgICB0aGlzLmNzc1NpemUgPSBzaWRlO1xuICAgIHRoaXMuZ3V0dGVyID0gc2lkZSA8IDM2MCA/IDIwIDogMjY7XG4gICAgdGhpcy5ncmlkUGl4ZWxzID0gc2lkZSAtIHRoaXMuZ3V0dGVyIC0gNDtcblxuICAgIGNvbnN0IGRwciA9IE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpO1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5mbG9vcihzaWRlICogZHByKTtcbiAgICB0aGlzLmNhbnZhcy5oZWlnaHQgPSBNYXRoLmZsb29yKHNpZGUgKiBkcHIpO1xuICAgIHRoaXMuY2FudmFzLnN0eWxlLndpZHRoID0gYCR7c2lkZX1weGA7XG4gICAgdGhpcy5jYW52YXMuc3R5bGUuaGVpZ2h0ID0gYCR7c2lkZX1weGA7XG4gICAgdGhpcy5jdHguc2V0VHJhbnNmb3JtKGRwciwgMCwgMCwgZHByLCAwLCAwKTtcblxuICAgIGlmICh0aGlzLmxhc3RTdGF0ZSkge1xuICAgICAgdGhpcy5yZW5kZXIodGhpcy5sYXN0U3RhdGUpO1xuICAgIH1cbiAgfTtcblxuICBwcml2YXRlIGhhbmRsZVBvaW50ZXJEb3duID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4ge1xuICAgIGlmICghdGhpcy5sYXN0U3RhdGUpIHJldHVybjtcbiAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgeCA9IGUuY2xpZW50WCAtIHJlY3QubGVmdCAtIHRoaXMuZ3V0dGVyO1xuICAgIGNvbnN0IHkgPSBlLmNsaWVudFkgLSByZWN0LnRvcCAtIHRoaXMuZ3V0dGVyO1xuICAgIGlmICh4IDwgMCB8fCB5IDwgMCB8fCB4ID49IHRoaXMuZ3JpZFBpeGVscyB8fCB5ID49IHRoaXMuZ3JpZFBpeGVscykgcmV0dXJuO1xuXG4gICAgY29uc3QgbiA9IHRoaXMubGFzdFN0YXRlLm1pc3Npb24uZ3JpZFNpemU7XG4gICAgY29uc3QgY29sID0gTWF0aC5taW4obiAtIDEsIE1hdGgubWF4KDAsIE1hdGguZmxvb3IoKHggLyB0aGlzLmdyaWRQaXhlbHMpICogbikpKTtcbiAgICBjb25zdCByb3cgPSBNYXRoLm1pbihuIC0gMSwgTWF0aC5tYXgoMCwgTWF0aC5mbG9vcigoeSAvIHRoaXMuZ3JpZFBpeGVscykgKiBuKSkpO1xuICAgIGNvbnN0IGNlbGwgPSB0aGlzLmxhc3RTdGF0ZS5taXNzaW9uLmNlbGxzW3JvdyAqIG4gKyBjb2xdO1xuICAgIGlmIChjZWxsKSB7XG4gICAgICB0aGlzLm9uQ2VsbENsaWNrKGNlbGwpO1xuICAgIH1cbiAgfTtcblxuICByZW5kZXIoc3RhdGU6IFJhZGFyUmVuZGVyU3RhdGUpOiB2b2lkIHtcbiAgICB0aGlzLmxhc3RTdGF0ZSA9IHN0YXRlO1xuICAgIGNvbnN0IHsgY3R4IH0gPSB0aGlzO1xuICAgIGNvbnN0IHsgbWlzc2lvbiwgYmFuZCwgcGFzcywgZGlmZk92ZXJsYXksIHNlbGVjdGVkQ29vcmQsIGZsYXJlQWN0aXZlLCB0aW1lIH0gPSBzdGF0ZTtcbiAgICBjb25zdCBuID0gbWlzc2lvbi5ncmlkU2l6ZTtcbiAgICBjb25zdCBnMCA9IHRoaXMuZ3V0dGVyO1xuICAgIGNvbnN0IGdwID0gdGhpcy5ncmlkUGl4ZWxzO1xuICAgIGNvbnN0IGNlbGxTaXplID0gZ3AgLyBuO1xuXG4gICAgLy8gQ2xlYXIgY2FudmFzXG4gICAgY3R4LmNsZWFyUmVjdCgwLCAwLCB0aGlzLmNzc1NpemUsIHRoaXMuY3NzU2l6ZSk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMDUwYzE3JztcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdGhpcy5jc3NTaXplLCB0aGlzLmNzc1NpemUpO1xuXG4gICAgLy8gQ29vcmRpbmF0ZSBsYWJlbHNcbiAgICBjdHguZm9udCA9IGA3MDAgJHt0aGlzLmNzc1NpemUgPCAzNjAgPyAxMCA6IDEyfXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2VgO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzdjYjNjYyc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykge1xuICAgICAgY29uc3QgY3ggPSBnMCArIChpICsgMC41KSAqIGNlbGxTaXplO1xuICAgICAgY29uc3QgY3kgPSBnMCArIChpICsgMC41KSAqIGNlbGxTaXplO1xuICAgICAgY3R4LmZpbGxUZXh0KENPTF9MQUJFTFNbaV0sIGN4LCBnMCAqIDAuNTIpO1xuICAgICAgY3R4LmZpbGxUZXh0KFN0cmluZyhpICsgMSksIGcwICogMC40OCwgY3kpO1xuICAgIH1cblxuICAgIC8vIENsaXAgdG8gc2F0ZWxsaXRlIHZpZXdwb3J0XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LnJlY3QoZzAsIGcwLCBncCwgZ3ApO1xuICAgIGN0eC5jbGlwKCk7XG5cbiAgICAvLyBCYXNlIHNhdGVsbGl0ZSBpbWFnZXJ5XG4gICAgY29uc3QgaW1nID0gdGhpcy5pbWFnZUNhY2hlLmdldChtaXNzaW9uLmltYWdlUGF0aCk7XG4gICAgaWYgKGltZyAmJiBpbWcuY29tcGxldGUgJiYgaW1nLm5hdHVyYWxXaWR0aCA+IDApIHtcbiAgICAgIGN0eC5kcmF3SW1hZ2UoaW1nLCBnMCwgZzAsIGdwLCBncCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzBiMjIzMyc7XG4gICAgICBjdHguZmlsbFJlY3QoZzAsIGcwLCBncCwgZ3ApO1xuICAgIH1cblxuICAgIC8vIERhcmtlbi9kZXNhdHVyYXRlIGJhc2Ugc2xpZ2h0bHkgZm9yIG5vbi1SR0Igc3BlY3RyYWwgYmFuZHMgc28gZmFsc2UtY29sb3IgaXMgY3Jpc3BcbiAgICBpZiAoYmFuZCA9PT0gJ1JFRCcpIHtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxOCwgNiwgMTAsIDAuNzIpJztcbiAgICAgIGN0eC5maWxsUmVjdChnMCwgZzAsIGdwLCBncCk7XG4gICAgfSBlbHNlIGlmIChiYW5kID09PSAnTklSJykge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDQsIDE0LCAyOCwgMC43NCknO1xuICAgICAgY3R4LmZpbGxSZWN0KGcwLCBnMCwgZ3AsIGdwKTtcbiAgICB9IGVsc2UgaWYgKGJhbmQgPT09ICdORFZJJykge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDQsIDEyLCAyMiwgMC40MiknO1xuICAgICAgY3R4LmZpbGxSZWN0KGcwLCBnMCwgZ3AsIGdwKTtcbiAgICB9XG5cbiAgICAvLyBQZXItY2VsbCBzcGVjdHJhbCBvdmVybGF5c1xuICAgIGZvciAoY29uc3QgY2VsbCBvZiBtaXNzaW9uLmNlbGxzKSB7XG4gICAgICBjb25zdCBzYW1wbGUgPSBwYXNzID09PSAxID8gY2VsbC5wYXNzMSA6IGNlbGwucGFzczI7XG4gICAgICBjb25zdCB4ID0gZzAgKyBjZWxsLmNvbCAqIGNlbGxTaXplO1xuICAgICAgY29uc3QgeSA9IGcwICsgY2VsbC5yb3cgKiBjZWxsU2l6ZTtcblxuICAgICAgaWYgKGJhbmQgPT09ICdSR0InKSB7XG4gICAgICAgIGlmIChzYW1wbGUuem9uZUNsYXNzID09PSAnbG9nZ2luZycpIHtcbiAgICAgICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTE2LCA3NiwgNTIsIDAuNjQpJztcbiAgICAgICAgICBjdHguZmlsbFJlY3QoeCwgeSwgY2VsbFNpemUsIGNlbGxTaXplKTtcbiAgICAgICAgfSBlbHNlIGlmIChzYW1wbGUuem9uZUNsYXNzID09PSAnZHJvdWdodCcpIHtcbiAgICAgICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTU0LCAxMjgsIDUyLCAwLjM2KSc7XG4gICAgICAgICAgY3R4LmZpbGxSZWN0KHgsIHksIGNlbGxTaXplLCBjZWxsU2l6ZSk7XG4gICAgICAgIH0gZWxzZSBpZiAoc2FtcGxlLnpvbmVDbGFzcyA9PT0gJ2hlYWx0aHknICYmIGNlbGwuY2hhbmdlVHlwZSA9PT0gJ3JlZ3Jvd3RoJyAmJiBwYXNzID09PSAyKSB7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDE2LCAxODUsIDEyOSwgMC4yMiknO1xuICAgICAgICAgIGN0eC5maWxsUmVjdCh4LCB5LCBjZWxsU2l6ZSwgY2VsbFNpemUpO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGJhbmQgPT09ICdSRUQnKSB7XG4gICAgICAgIC8vIEhpZ2ggUmVkIHJlZmxlY3RhbmNlID0gYmFyZSBzb2lsL2xvZ2dpbmcgKGJyaWdodCBjcmltc29uLXdoaXRlKTsgbG93IFJlZCA9IGhlYWx0aHkgY2hsb3JvcGh5bGwgKGRhcmspXG4gICAgICAgIGNvbnN0IHYgPSBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCBzYW1wbGUucmVkICogMi4xKSk7XG4gICAgICAgIGNvbnN0IHIgPSBNYXRoLnJvdW5kKDcwICsgdiAqIDE4NSk7XG4gICAgICAgIGNvbnN0IGcgPSBNYXRoLnJvdW5kKDE2ICsgdiAqIDk1KTtcbiAgICAgICAgY29uc3QgYiA9IE1hdGgucm91bmQoMjQgKyB2ICogODUpO1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gYHJnYmEoJHtyfSwgJHtnfSwgJHtifSwgMC43NilgO1xuICAgICAgICBjdHguZmlsbFJlY3QoeCwgeSwgY2VsbFNpemUsIGNlbGxTaXplKTtcbiAgICAgIH0gZWxzZSBpZiAoYmFuZCA9PT0gJ05JUicpIHtcbiAgICAgICAgLy8gSGlnaCBOSVIgcmVmbGVjdGFuY2UgPSBsdXNoIGZvbGlhZ2UgKGdsb3dpbmcgY3lhbi13aGl0ZSk7IGxvdyBOSVIgPSB3YXRlci9jbGVhcmVkIChkYXJrIG5hdnkpXG4gICAgICAgIGNvbnN0IHYgPSBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCBzYW1wbGUubmlyKSk7XG4gICAgICAgIGNvbnN0IHIgPSBNYXRoLnJvdW5kKDEyICsgdiAqIDE2NSk7XG4gICAgICAgIGNvbnN0IGcgPSBNYXRoLnJvdW5kKDM1ICsgdiAqIDIxNSk7XG4gICAgICAgIGNvbnN0IGIgPSBNYXRoLnJvdW5kKDU4ICsgdiAqIDE5NSk7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBgcmdiYSgke3J9LCAke2d9LCAke2J9LCAwLjc4KWA7XG4gICAgICAgIGN0eC5maWxsUmVjdCh4LCB5LCBjZWxsU2l6ZSwgY2VsbFNpemUpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gTkRWSSBGYWxzZS1Db2xvciBIZWF0bWFwXG4gICAgICAgIGlmIChzYW1wbGUuem9uZUNsYXNzID09PSAnd2F0ZXInKSB7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDEwLCAzNCwgNjIsIDAuNzYpJztcbiAgICAgICAgfSBlbHNlIGlmIChzYW1wbGUuem9uZUNsYXNzID09PSAnaGVhbHRoeScpIHtcbiAgICAgICAgICBjb25zdCBpbnRlbnNpdHkgPSBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCAoc2FtcGxlLm5kdmkgLSAwLjUyKSAvIDAuMzUpKTtcbiAgICAgICAgICBjb25zdCBnID0gTWF0aC5yb3VuZCgxNTggKyBpbnRlbnNpdHkgKiA2Mik7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGByZ2JhKDE2LCAke2d9LCAxMjUsIDAuNjApYDtcbiAgICAgICAgfSBlbHNlIGlmIChzYW1wbGUuem9uZUNsYXNzID09PSAnZHJvdWdodCcpIHtcbiAgICAgICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjQ1LCAxNTgsIDExLCAwLjY2KSc7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDIzOSwgNjgsIDY4LCAwLjcyKSc7XG4gICAgICAgIH1cbiAgICAgICAgY3R4LmZpbGxSZWN0KHgsIHksIGNlbGxTaXplLCBjZWxsU2l6ZSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gU3VidGxlIGNvb3JkaW5hdGUgZ3JpZCBsaW5lc1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC4yNCknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDw9IG47IGkrKykge1xuICAgICAgY29uc3QgcHggPSBNYXRoLnJvdW5kKGcwICsgaSAqIGNlbGxTaXplKSArIDAuNTtcbiAgICAgIGNvbnN0IHB5ID0gTWF0aC5yb3VuZChnMCArIGkgKiBjZWxsU2l6ZSkgKyAwLjU7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHB4LCBnMCk7XG4gICAgICBjdHgubGluZVRvKHB4LCBnMCArIGdwKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhnMCwgcHkpO1xuICAgICAgY3R4LmxpbmVUbyhnMCArIGdwLCBweSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgLy8gQW5udWFsIENoYW5nZSBEZWx0YSBPdmVybGF5XG4gICAgaWYgKGRpZmZPdmVybGF5KSB7XG4gICAgICBmb3IgKGNvbnN0IGNlbGwgb2YgbWlzc2lvbi5jZWxscykge1xuICAgICAgICBpZiAoY2VsbC5jaGFuZ2VUeXBlID09PSAnbm9uZScpIGNvbnRpbnVlO1xuICAgICAgICBjb25zdCB4ID0gZzAgKyBjZWxsLmNvbCAqIGNlbGxTaXplO1xuICAgICAgICBjb25zdCB5ID0gZzAgKyBjZWxsLnJvdyAqIGNlbGxTaXplO1xuICAgICAgICBjb25zdCBwYWQgPSAzO1xuICAgICAgICBjb25zdCBjb2xvciA9XG4gICAgICAgICAgY2VsbC5jaGFuZ2VUeXBlID09PSAnbG9nZ2luZydcbiAgICAgICAgICAgID8gJyNmZjRkNmQnXG4gICAgICAgICAgICA6IGNlbGwuY2hhbmdlVHlwZSA9PT0gJ2Ryb3VnaHQnXG4gICAgICAgICAgICAgID8gJyNmYmJmMjQnXG4gICAgICAgICAgICAgIDogJyMzNGQzOTknO1xuICAgICAgICBjb25zdCB0YWcgPVxuICAgICAgICAgIGNlbGwuY2hhbmdlVHlwZSA9PT0gJ2xvZ2dpbmcnID8gJ1x1MjIxMicgOiBjZWxsLmNoYW5nZVR5cGUgPT09ICdkcm91Z2h0JyA/ICchJyA6ICcrJztcblxuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBjb2xvcjtcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuNTtcbiAgICAgICAgY3R4LnN0cm9rZVJlY3QoeCArIHBhZCwgeSArIHBhZCwgY2VsbFNpemUgLSBwYWQgKiAyLCBjZWxsU2l6ZSAtIHBhZCAqIDIpO1xuXG4gICAgICAgIC8vIFNtYWxsIGhpZ2gtY29udHJhc3QgYmFkZ2UgaW4gdG9wLXJpZ2h0IGNvcm5lciBvZiBjZWxsXG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg1LCAxMiwgMjMsIDAuODYpJztcbiAgICAgICAgY3R4LmZpbGxSZWN0KHggKyBjZWxsU2l6ZSAtIDE3LCB5ICsgMywgMTQsIDE0KTtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGNvbG9yO1xuICAgICAgICBjdHguZm9udCA9ICc3MDAgMTFweCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICAgIGN0eC5maWxsVGV4dCh0YWcsIHggKyBjZWxsU2l6ZSAtIDEwLCB5ICsgMTApO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIEZsYWdnZWQgYW5vbWFseSBtYXJrZXJzICYgdmVyaWZpZWQgYmFkZ2VzXG4gICAgZm9yIChjb25zdCBjZWxsIG9mIG1pc3Npb24uY2VsbHMpIHtcbiAgICAgIGlmICghY2VsbC5mbGFnZ2VkKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGN4ID0gZzAgKyAoY2VsbC5jb2wgKyAwLjUpICogY2VsbFNpemU7XG4gICAgICBjb25zdCBjeSA9IGcwICsgKGNlbGwucm93ICsgMC41KSAqIGNlbGxTaXplO1xuXG4gICAgICBpZiAoY2VsbC52ZXJpZmllZCkge1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoNSwgMjIsIDE4LCAwLjg1KSc7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhjeCwgY3ksIGNlbGxTaXplICogMC4yNCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzM0ZDM5OSc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMzRkMzk5JztcbiAgICAgICAgY3R4LmZvbnQgPSBgNzAwICR7TWF0aC5tYXgoMTAsIE1hdGgucm91bmQoY2VsbFNpemUgKiAwLjI4KSl9cHggXCJDaGFrcmEgUGV0Y2hcIiwgc2Fucy1zZXJpZmA7XG4gICAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgICBjdHguZmlsbFRleHQoJ1x1MjcxMycsIGN4LCBjeSArIDAuNSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBwdWxzZSA9IDAuNSArIDAuNSAqIE1hdGguc2luKHRpbWUgKiA0LjUgKyBjZWxsLmNvbCArIGNlbGwucm93KTtcbiAgICAgICAgY29uc3QgcmFkaXVzID0gY2VsbFNpemUgKiAoMC4yOCArIHB1bHNlICogMC4xKTtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoMjU1LCAyNTUsIDI1NSwgJHswLjY1ICsgcHVsc2UgKiAwLjM1fSlgO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKGN4LCBjeSwgcmFkaXVzLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgICAvLyBDb3JuZXIgdGFyZ2V0IHRpY2tzXG4gICAgICAgIGNvbnN0IGhhbGYgPSBjZWxsU2l6ZSAqIDAuMzY7XG4gICAgICAgIGNvbnN0IHRpY2sgPSBjZWxsU2l6ZSAqIDAuMTQ7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmJiZjI0JztcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuMjtcbiAgICAgICAgLy8gVG9wLWxlZnRcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHgubW92ZVRvKGN4IC0gaGFsZiwgY3kgLSBoYWxmICsgdGljayk7XG4gICAgICAgIGN0eC5saW5lVG8oY3ggLSBoYWxmLCBjeSAtIGhhbGYpO1xuICAgICAgICBjdHgubGluZVRvKGN4IC0gaGFsZiArIHRpY2ssIGN5IC0gaGFsZik7XG4gICAgICAgIC8vIFRvcC1yaWdodFxuICAgICAgICBjdHgubW92ZVRvKGN4ICsgaGFsZiAtIHRpY2ssIGN5IC0gaGFsZik7XG4gICAgICAgIGN0eC5saW5lVG8oY3ggKyBoYWxmLCBjeSAtIGhhbGYpO1xuICAgICAgICBjdHgubGluZVRvKGN4ICsgaGFsZiwgY3kgLSBoYWxmICsgdGljayk7XG4gICAgICAgIC8vIEJvdHRvbS1sZWZ0XG4gICAgICAgIGN0eC5tb3ZlVG8oY3ggLSBoYWxmLCBjeSArIGhhbGYgLSB0aWNrKTtcbiAgICAgICAgY3R4LmxpbmVUbyhjeCAtIGhhbGYsIGN5ICsgaGFsZik7XG4gICAgICAgIGN0eC5saW5lVG8oY3ggLSBoYWxmICsgdGljaywgY3kgKyBoYWxmKTtcbiAgICAgICAgLy8gQm90dG9tLXJpZ2h0XG4gICAgICAgIGN0eC5tb3ZlVG8oY3ggKyBoYWxmIC0gdGljaywgY3kgKyBoYWxmKTtcbiAgICAgICAgY3R4LmxpbmVUbyhjeCArIGhhbGYsIGN5ICsgaGFsZik7XG4gICAgICAgIGN0eC5saW5lVG8oY3ggKyBoYWxmLCBjeSArIGhhbGYgLSB0aWNrKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFNlbGVjdGVkIGNlbGwgaGlnaGxpZ2h0IGNyb3NzaGFpclxuICAgIGNvbnN0IHNlbCA9IG1pc3Npb24uY2VsbHMuZmluZCgoYykgPT4gYy5jb29yZCA9PT0gc2VsZWN0ZWRDb29yZCk7XG4gICAgaWYgKHNlbCkge1xuICAgICAgY29uc3Qgc3ggPSBnMCArIHNlbC5jb2wgKiBjZWxsU2l6ZTtcbiAgICAgIGNvbnN0IHN5ID0gZzAgKyBzZWwucm93ICogY2VsbFNpemU7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzIyZDNlZSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMztcbiAgICAgIGN0eC5zdHJva2VSZWN0KHN4ICsgMS41LCBzeSArIDEuNSwgY2VsbFNpemUgLSAzLCBjZWxsU2l6ZSAtIDMpO1xuICAgIH1cblxuICAgIC8vIFN1YnRsZSBvcmJpdGFsIHJhZGFyIHN3ZWVwIGJlYW1cbiAgICBjb25zdCBzd2VlcFkgPSBnMCArICgodGltZSAqIDQ4KSAlIGdwKTtcbiAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIHN3ZWVwWSAtIDM2LCAwLCBzd2VlcFkgKyA0KTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgzNCwgMjExLCAyMzgsIDApJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMC44NSwgJ3JnYmEoMzQsIDIxMSwgMjM4LCAwLjE0KScpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC4zOCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICBjdHguZmlsbFJlY3QoZzAsIHN3ZWVwWSAtIDM2LCBncCwgNDApO1xuXG4gICAgLy8gU29sYXIgZmxhcmUgZWxlY3Ryb21hZ25ldGljIHN0YXRpYyBzY3JhbWJsZVxuICAgIGlmIChmbGFyZUFjdGl2ZSkge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDIwLCAxMCwgMTQsIDAuNDUpJztcbiAgICAgIGN0eC5maWxsUmVjdChnMCwgZzAsIGdwLCBncCk7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDE4OyBpKyspIHtcbiAgICAgICAgY29uc3QgeSA9IGcwICsgKCgoTWF0aC5zaW4odGltZSAqIDE5ICsgaSAqIDcuMykgKiAwLjUgKyAwLjUpICogZ3ApICUgZ3ApO1xuICAgICAgICBjb25zdCBoID0gMyArICgoaSAqIDUpICUgMTApO1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gaSAlIDIgPT09IDAgPyAncmdiYSgyNDUsIDE1OCwgMTEsIDAuMzIpJyA6ICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC4yOCknO1xuICAgICAgICBjdHguZmlsbFJlY3QoZzAsIHksIGdwLCBoKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gT3V0ZXIgZnJhbWUgYm9yZGVyXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gZmxhcmVBY3RpdmUgPyAnI2Y1OWUwYicgOiAncmdiYSgzNCwgMjExLCAyMzgsIDAuNjUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgIGN0eC5zdHJva2VSZWN0KGcwLCBnMCwgZ3AsIGdwKTtcbiAgfVxufVxuIiwgImltcG9ydCB7IGxvYWRTdGF0ZSwgc2F2ZVN0YXRlLCByZWdpc3RlckF1dG9TYXZlIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5pbXBvcnQgeyBTdGF0aW9uQXVkaW8gfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7IEZsYXJlUHV6emxlIH0gZnJvbSAnLi9mbGFyZVB1enpsZSc7XG5pbXBvcnQgeyBidWlsZE1pc3Npb24sIFRPVEFMX01JU1NJT05TIH0gZnJvbSAnLi9taXNzaW9ucyc7XG5pbXBvcnQgeyBSYWRhckNhbnZhcyB9IGZyb20gJy4vcmFkYXJDYW52YXMnO1xuaW1wb3J0IHR5cGUge1xuICBDbGFzc2lmaWFibGVab25lLFxuICBHcmlkQ2VsbCxcbiAgTWlzc2lvbkNvbmZpZyxcbiAgUGFzc1llYXIsXG4gIFJlcG9ydFZhbHVlcyxcbiAgU2F2ZURhdGEsXG4gIFNjcmVlblN0YXRlLFxuICBTcGVjdHJhbEJhbmQsXG59IGZyb20gJy4vdHlwZXMnO1xuXG5jb25zdCBERUZBVUxUX1NBVkU6IFNhdmVEYXRhID0ge1xuICBzY2hlbWFWZXJzaW9uOiAxLFxuICBoaWdoU2NvcmU6IDAsXG4gIGNvbXBsZXRlZE1pc3Npb25zOiBbXSxcbn07XG5cbmNsYXNzIFNwZWN0cmFsRm9yZXN0V2F0Y2hHYW1lIHtcbiAgcHJpdmF0ZSBhdWRpbyA9IG5ldyBTdGF0aW9uQXVkaW8oKTtcbiAgcHJpdmF0ZSByYWRhcjogUmFkYXJDYW52YXM7XG4gIHByaXZhdGUgZmxhcmVQdXp6bGU6IEZsYXJlUHV6emxlO1xuXG4gIHByaXZhdGUgc2NyZWVuOiBTY3JlZW5TdGF0ZSA9ICd0aXRsZSc7XG4gIHByaXZhdGUgcGF1c2VkID0gZmFsc2U7XG4gIHByaXZhdGUgc2ltVGltZSA9IDA7XG4gIHByaXZhdGUgbGFzdFJhZk1zID0gMDtcblxuICBwcml2YXRlIG1pc3Npb25JbmRleCA9IDA7XG4gIHByaXZhdGUgbWlzc2lvbjogTWlzc2lvbkNvbmZpZyA9IGJ1aWxkTWlzc2lvbigwKTtcbiAgcHJpdmF0ZSBhY3RpdmVCYW5kOiBTcGVjdHJhbEJhbmQgPSAnTkRWSSc7XG4gIHByaXZhdGUgYWN0aXZlUGFzczogUGFzc1llYXIgPSAyO1xuICBwcml2YXRlIGRpZmZPdmVybGF5ID0gZmFsc2U7XG4gIHByaXZhdGUgc2VsZWN0ZWRDb29yZCA9ICdGOCc7XG4gIHByaXZhdGUgc2VsZWN0ZWRDbGFzczogQ2xhc3NpZmlhYmxlWm9uZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIG5kdmlJbnB1dFZhbCA9IDAuNTtcbiAgcHJpdmF0ZSBoaW50VXNlZEZvckNlbGwgPSBmYWxzZTtcblxuICBwcml2YXRlIGZsYXJlQWN0aXZlID0gZmFsc2U7XG4gIHByaXZhdGUgZmxhcmVSZXNvbHZlZCA9IGZhbHNlO1xuICBwcml2YXRlIGZsYXJlTW9kYWxPcGVuID0gZmFsc2U7XG5cbiAgcHJpdmF0ZSByZXBvcnRWYWx1ZXM6IFJlcG9ydFZhbHVlcyA9IHsgbG9nZ2luZzogMCwgZHJvdWdodDogMCwgcmVncm93dGg6IDAgfTtcbiAgcHJpdmF0ZSBzY29yZSA9IDA7XG4gIHByaXZhdGUgbWlzc2lvblNjb3JlID0gMDtcbiAgcHJpdmF0ZSBoaWdoU2NvcmUgPSAwO1xuICBwcml2YXRlIGNvbXBsZXRlZE1pc3Npb25zID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIHByaXZhdGUgbGl2ZXMgPSAzO1xuXG4gIC8vIERPTSBFbGVtZW50c1xuICBwcml2YXRlIHRpdGxlU2NyZWVuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLXNjcmVlbicpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHRpdGxlQmVzdFNjb3JlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLWJlc3Qtc2NvcmUnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBodWRNaXNzaW9uTmFtZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtbWlzc2lvbi1uYW1lJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkWm9uZXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXpvbmVzJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkRmxhcmVTdGF0dXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWZsYXJlLXN0YXR1cycpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZFNjb3JlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zY29yZScpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZEdyaWRTY2FsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtZ3JpZC1zY2FsZScpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGJ0bk11dGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5EaWZmT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZGlmZi1vdmVybGF5JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgZmxhcmVBbGVydEJhbm5lciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmbGFyZS1hbGVydC1iYW5uZXInKSBhcyBIVE1MRWxlbWVudDtcblxuICBwcml2YXRlIHRhYlNjYW5uZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGFiLXNjYW5uZXInKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSB0YWJSZXBvcnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGFiLXJlcG9ydCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHJlcG9ydFJlYWR5QmFkZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVwb3J0LXJlYWR5LWJhZGdlJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcGFuZWxTY2FubmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BhbmVsLXNjYW5uZXInKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBwYW5lbFJlcG9ydCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwYW5lbC1yZXBvcnQnKSBhcyBIVE1MRWxlbWVudDtcblxuICBwcml2YXRlIGZsYWdnZWRRdWV1ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmbGFnZ2VkLXF1ZXVlJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY2VsbENvb3JkRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2VsbC1jb29yZCcpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHZhbFJlZEVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1yZWQnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB2YWxOaXJFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtbmlyJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZm9ybXVsYURpc3BsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZm9ybXVsYS1kaXNwbGF5JykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbmR2aUNhbGNDb250cm9scyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCduZHZpLWNhbGMtY29udHJvbHMnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBuZHZpU2xpZGVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ25kdmktc2xpZGVyJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSBuZHZpU2xpZGVyVmFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ25kdmktc2xpZGVyLXZhbCcpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGNlbGxWZXJpZmllZEJveCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjZWxsLXZlcmlmaWVkLWJveCcpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHZlcmlmaWVkTmR2aUVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZlcmlmaWVkLW5kdmknKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB2ZXJpZmllZFN0YXR1c0VsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZlcmlmaWVkLXN0YXR1cycpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHNjYW5uZXJGZWVkYmFjayA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzY2FubmVyLWZlZWRiYWNrJykgYXMgSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSByZXBvcnRDZWxsQXJlYUVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JlcG9ydC1jZWxsLWFyZWEnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXBMb2dnaW5nRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVwLWxvZ2dpbmcnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXBEcm91Z2h0RWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVwLWRyb3VnaHQnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXBSZWdyb3d0aEVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JlcC1yZWdyb3d0aCcpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlcG9ydEZlZWRiYWNrID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JlcG9ydC1mZWVkYmFjaycpIGFzIEhUTUxFbGVtZW50O1xuXG4gIHByaXZhdGUgZmxhcmVNb2RhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmbGFyZS1tb2RhbCcpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG1pc3Npb25Nb2RhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtaXNzaW9uLW1vZGFsJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbWlzc2lvbk1vZGFsVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbWlzc2lvbi1tb2RhbC10aXRsZScpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG1pc3Npb25Nb2RhbERlc2MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbWlzc2lvbi1tb2RhbC1kZXNjJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3VtTWlzc2lvblNjb3JlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bS1taXNzaW9uLXNjb3JlJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3VtVG90YWxTY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tdG90YWwtc2NvcmUnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdW1SYW5rID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bS1yYW5rJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuTmV4dE1pc3Npb24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW5leHQtbWlzc2lvbicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIGNvbnN0IHJhZGFyQ2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JhZGFyLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50O1xuICAgIGNvbnN0IHJhZGFyU3RhZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmFkYXItc3RhZ2UnKSBhcyBIVE1MRWxlbWVudDtcblxuICAgIHRoaXMucmFkYXIgPSBuZXcgUmFkYXJDYW52YXMocmFkYXJDYW52YXMsIHJhZGFyU3RhZ2UsIChjZWxsKSA9PiB0aGlzLmhhbmRsZUNlbGxTZWxlY3QoY2VsbCkpO1xuICAgIHRoaXMuZmxhcmVQdXp6bGUgPSBuZXcgRmxhcmVQdXp6bGUoXG4gICAgICAoKSA9PiB0aGlzLmhhbmRsZUZsYXJlU29sdmVkKCksXG4gICAgICAoKSA9PiB0aGlzLmF1ZGlvLnBsYXkoJ2NsaWNrJywgeyB2b2x1bWU6IDAuMjUgfSlcbiAgICApO1xuXG4gICAgdGhpcy5iaW5kVUkoKTtcbiAgICB0aGlzLnJlZ2lzdGVyV2luZG93SGFuZGxlKCk7XG4gICAgdGhpcy5oeWRyYXRlU2F2ZSgpO1xuXG4gICAgLy8gUHJlbG9hZCBtaXNzaW9uIGltYWdlcnkgJiBhdWRpb1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgVE9UQUxfTUlTU0lPTlM7IGkrKykge1xuICAgICAgdGhpcy5yYWRhci5wcmVsb2FkSW1hZ2UoYnVpbGRNaXNzaW9uKGkpLmltYWdlUGF0aCk7XG4gICAgfVxuICAgIHZvaWQgdGhpcy5hdWRpby5wcmVsb2FkKCk7XG5cbiAgICB0aGlzLmxvYWRNaXNzaW9uKDAsIGZhbHNlKTtcblxuICAgIC8vIEVuc3VyZSBmb250cyBhcmUgbG9hZGVkIGJlZm9yZSBjcmlzcCBjYW52YXMgcmVkcmF3XG4gICAgdm9pZCBkb2N1bWVudC5mb250cz8ucmVhZHkudGhlbigoKSA9PiB7XG4gICAgICB0aGlzLnJhZGFyLnJlc2l6ZSgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5sYXN0UmFmTXMgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGhpcy5sb29wKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgaHlkcmF0ZVNhdmUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgcmF3ID0gYXdhaXQgbG9hZFN0YXRlPFNhdmVEYXRhPignc2Z3X3NhdmVfdjEnLCBERUZBVUxUX1NBVkUpO1xuICAgIGlmIChyYXcgJiYgdHlwZW9mIHJhdyA9PT0gJ29iamVjdCcpIHtcbiAgICAgIHRoaXMuaGlnaFNjb3JlID0gTnVtYmVyLmlzRmluaXRlKHJhdy5oaWdoU2NvcmUpID8gcmF3LmhpZ2hTY29yZSA6IDA7XG4gICAgICBpZiAoQXJyYXkuaXNBcnJheShyYXcuY29tcGxldGVkTWlzc2lvbnMpKSB7XG4gICAgICAgIHJhdy5jb21wbGV0ZWRNaXNzaW9ucy5mb3JFYWNoKChpZCkgPT4gdGhpcy5jb21wbGV0ZWRNaXNzaW9ucy5hZGQoaWQpKTtcbiAgICAgIH1cbiAgICAgIHRoaXMudGl0bGVCZXN0U2NvcmUudGV4dENvbnRlbnQgPSBgQkVTVCBBTkFMWVNUIFNDT1JFOiAke3RoaXMuaGlnaFNjb3JlfSBQVFNgO1xuICAgIH1cbiAgICByZWdpc3RlckF1dG9TYXZlKFxuICAgICAgKCkgPT4gKHtcbiAgICAgICAgc2Z3X3NhdmVfdjE6IHtcbiAgICAgICAgICBzY2hlbWFWZXJzaW9uOiAxLFxuICAgICAgICAgIGhpZ2hTY29yZTogTWF0aC5tYXgodGhpcy5oaWdoU2NvcmUsIHRoaXMuc2NvcmUpLFxuICAgICAgICAgIGNvbXBsZXRlZE1pc3Npb25zOiBBcnJheS5mcm9tKHRoaXMuY29tcGxldGVkTWlzc2lvbnMpLFxuICAgICAgICB9LFxuICAgICAgfSksXG4gICAgICB7IGludGVydmFsTXM6IDEyMDAwIH1cbiAgICApO1xuICB9XG5cbiAgcHJpdmF0ZSBwZXJzaXN0U2F2ZSgpOiB2b2lkIHtcbiAgICB0aGlzLmhpZ2hTY29yZSA9IE1hdGgubWF4KHRoaXMuaGlnaFNjb3JlLCB0aGlzLnNjb3JlKTtcbiAgICB0aGlzLnRpdGxlQmVzdFNjb3JlLnRleHRDb250ZW50ID0gYEJFU1QgQU5BTFlTVCBTQ09SRTogJHt0aGlzLmhpZ2hTY29yZX0gUFRTYDtcbiAgICB2b2lkIHNhdmVTdGF0ZTxTYXZlRGF0YT4oJ3Nmd19zYXZlX3YxJywge1xuICAgICAgc2NoZW1hVmVyc2lvbjogMSxcbiAgICAgIGhpZ2hTY29yZTogdGhpcy5oaWdoU2NvcmUsXG4gICAgICBjb21wbGV0ZWRNaXNzaW9uczogQXJyYXkuZnJvbSh0aGlzLmNvbXBsZXRlZE1pc3Npb25zKSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZFVJKCk6IHZvaWQge1xuICAgIGNvbnN0IHN0YXJ0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydC1taXNzaW9uJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgc3RhcnRCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnN0YXJ0R2FtZSgpKTtcblxuICAgIHRoaXMuYnRuTXV0ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLmJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdBVURJTzogT0ZGJyA6ICdBVURJTzogT04nO1xuICAgIH0pO1xuXG4gICAgLy8gU3BlY3RyYWwgYmFuZCBidXR0b25zXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLWJhbmRdJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIGNvbnN0IGJhbmQgPSBidG4uZGF0YXNldC5iYW5kIGFzIFNwZWN0cmFsQmFuZDtcbiAgICAgICAgdGhpcy5zZXRCYW5kKGJhbmQpO1xuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICAvLyBBbm51YWwgcGFzcyBidXR0b25zXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXBhc3NdJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIGNvbnN0IHBhc3MgPSBOdW1iZXIoYnRuLmRhdGFzZXQucGFzcykgYXMgUGFzc1llYXI7XG4gICAgICAgIHRoaXMuc2V0UGFzcyhwYXNzKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5EaWZmT3ZlcmxheS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMudG9nZ2xlRGlmZk92ZXJsYXkoKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tdG9nZ2xlLWRpZmYtZnJvbS1yZXBvcnQnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnRvZ2dsZURpZmZPdmVybGF5KCk7XG4gICAgfSk7XG5cbiAgICAvLyBUYWJzXG4gICAgdGhpcy50YWJTY2FubmVyLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zd2l0Y2hUYWIoJ3NjYW5uZXInKSk7XG4gICAgdGhpcy50YWJSZXBvcnQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnN3aXRjaFRhYigncmVwb3J0JykpO1xuXG4gICAgLy8gTkRWSSBzbGlkZXIgKyBzdGVwcGVyc1xuICAgIHRoaXMubmR2aVNsaWRlci5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgIHRoaXMubmR2aUlucHV0VmFsID0gcGFyc2VGbG9hdCh0aGlzLm5kdmlTbGlkZXIudmFsdWUpO1xuICAgICAgdGhpcy5uZHZpU2xpZGVyVmFsLnRleHRDb250ZW50ID0gdGhpcy5uZHZpSW5wdXRWYWwudG9GaXhlZCgyKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbmR2aS1kZWMnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmFkanVzdE5kdmkoLTAuMDEpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbmR2aS1pbmMnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmFkanVzdE5kdmkoMC4wMSk7XG4gICAgfSk7XG5cbiAgICAvLyBDbGFzc2lmaWNhdGlvbiBidXR0b25zXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJy5jbGFzcy1idG4nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdjbGljaycpO1xuICAgICAgICB0aGlzLnNlbGVjdGVkQ2xhc3MgPSBidG4uZGF0YXNldC5jbGFzcyBhcyBDbGFzc2lmaWFibGVab25lO1xuICAgICAgICB0aGlzLnJlZnJlc2hDbGFzc0J1dHRvbnMoKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgLy8gSGludCAmIFZlcmlmeVxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taGludCcpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc2hvd05kdmlIaW50KCkpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tdmVyaWZ5LXpvbmUnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnZlcmlmeUN1cnJlbnRab25lKCkpO1xuXG4gICAgLy8gUmVwb3J0IHN0ZXBwZXJzXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJy5yZXBvcnQtc3RlcCcpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICBjb25zdCBmaWVsZCA9IGJ0bi5kYXRhc2V0LmZpZWxkIGFzIGtleW9mIFJlcG9ydFZhbHVlcztcbiAgICAgICAgY29uc3QgZGlyID0gTnVtYmVyKGJ0bi5kYXRhc2V0LmRpcik7XG4gICAgICAgIGNvbnN0IHN0ZXAgPSB0aGlzLm1pc3Npb24uY2VsbEFyZWFLbTI7XG4gICAgICAgIHRoaXMucmVwb3J0VmFsdWVzW2ZpZWxkXSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDQwLCB0aGlzLnJlcG9ydFZhbHVlc1tmaWVsZF0gKyBkaXIgKiBzdGVwKSk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheSgnY2xpY2snKTtcbiAgICAgICAgdGhpcy5yZWZyZXNoUmVwb3J0VUkoKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdWJtaXQtcmVwb3J0Jyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zdWJtaXRSZXBvcnQoKSk7XG5cbiAgICAvLyBTb2xhciBmbGFyZSBvcGVuIGJ1dHRvblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tb3Blbi1mbGFyZScpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMub3BlbkZsYXJlTW9kYWwoKTtcbiAgICB9KTtcblxuICAgIC8vIE5leHQgbWlzc2lvbiBidXR0b25cbiAgICB0aGlzLmJ0bk5leHRNaXNzaW9uLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5KCdjbGljaycpO1xuICAgICAgdGhpcy5taXNzaW9uTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICBpZiAodGhpcy5taXNzaW9uSW5kZXggKyAxIDwgVE9UQUxfTUlTU0lPTlMpIHtcbiAgICAgICAgdGhpcy5sb2FkTWlzc2lvbih0aGlzLm1pc3Npb25JbmRleCArIDEsIHRydWUpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gUmVzdGFydCBjYW1wYWlnbiBjbGVhbmx5IGZyb20gTWlzc2lvbiAxXG4gICAgICAgIHRoaXMuc2NvcmUgPSAwO1xuICAgICAgICB0aGlzLmxvYWRNaXNzaW9uKDAsIHRydWUpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgLy8gS2V5Ym9hcmQgc2hvcnRjdXRzXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnICYmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMuZmxhcmVNb2RhbE9wZW4pIHJldHVybjtcbiAgICAgIGlmIChlLmtleSA9PT0gJzEnKSB0aGlzLnNldEJhbmQoJ1JHQicpO1xuICAgICAgZWxzZSBpZiAoZS5rZXkgPT09ICcyJykgdGhpcy5zZXRCYW5kKCdSRUQnKTtcbiAgICAgIGVsc2UgaWYgKGUua2V5ID09PSAnMycpIHRoaXMuc2V0QmFuZCgnTklSJyk7XG4gICAgICBlbHNlIGlmIChlLmtleSA9PT0gJzQnKSB0aGlzLnNldEJhbmQoJ05EVkknKTtcbiAgICAgIGVsc2UgaWYgKGUua2V5ID09PSAneScgfHwgZS5rZXkgPT09ICdZJykgdGhpcy5zZXRQYXNzKHRoaXMuYWN0aXZlUGFzcyA9PT0gMSA/IDIgOiAxKTtcbiAgICAgIGVsc2UgaWYgKGUua2V5ID09PSAnZCcgfHwgZS5rZXkgPT09ICdEJykgdGhpcy50b2dnbGVEaWZmT3ZlcmxheSgpO1xuICAgICAgZWxzZSBpZiAoZS5rZXkgPT09ICdtJyB8fCBlLmtleSA9PT0gJ00nKSB7XG4gICAgICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICAgIHRoaXMuYnRuTXV0ZS50ZXh0Q29udGVudCA9IG11dGVkID8gJ0FVRElPOiBPRkYnIDogJ0FVRElPOiBPTic7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHN0YXJ0R2FtZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgdGhpcy5hdWRpby5wbGF5KCdmaWx0ZXInKTtcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLnRpdGxlU2NyZWVuLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhcHAtc2hlbGwnKT8uY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5yYWRhci5yZXNpemUoKTtcbiAgfVxuXG4gIHByaXZhdGUgbG9hZE1pc3Npb24oaW5kZXg6IG51bWJlciwgcmVzZXRGZWVkYmFjazogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMubWlzc2lvbkluZGV4ID0gaW5kZXg7XG4gICAgdGhpcy5taXNzaW9uID0gYnVpbGRNaXNzaW9uKGluZGV4KTtcbiAgICB0aGlzLm1pc3Npb25TY29yZSA9IDA7XG4gICAgdGhpcy5hY3RpdmVCYW5kID0gJ05EVkknO1xuICAgIHRoaXMuYWN0aXZlUGFzcyA9IDI7XG4gICAgdGhpcy5kaWZmT3ZlcmxheSA9IGZhbHNlO1xuICAgIHRoaXMuZmxhcmVBY3RpdmUgPSBmYWxzZTtcbiAgICB0aGlzLmZsYXJlUmVzb2x2ZWQgPSBmYWxzZTtcbiAgICB0aGlzLmZsYXJlTW9kYWxPcGVuID0gZmFsc2U7XG4gICAgdGhpcy5mbGFyZUFsZXJ0QmFubmVyLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZmxhcmVNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLnJlcG9ydFZhbHVlcyA9IHsgbG9nZ2luZzogMCwgZHJvdWdodDogMCwgcmVncm93dGg6IDAgfTtcblxuICAgIGNvbnN0IGZpcnN0RmxhZ2dlZCA9IHRoaXMubWlzc2lvbi5jZWxscy5maW5kKChjKSA9PiBjLmZsYWdnZWQpO1xuICAgIHRoaXMuc2VsZWN0ZWRDb29yZCA9IGZpcnN0RmxhZ2dlZCA/IGZpcnN0RmxhZ2dlZC5jb29yZCA6ICdFNSc7XG4gICAgdGhpcy5zZWxlY3RlZENsYXNzID0gbnVsbDtcbiAgICB0aGlzLm5kdmlJbnB1dFZhbCA9IDAuNTtcbiAgICB0aGlzLm5kdmlTbGlkZXIudmFsdWUgPSAnMC41MCc7XG4gICAgdGhpcy5uZHZpU2xpZGVyVmFsLnRleHRDb250ZW50ID0gJzAuNTAnO1xuICAgIHRoaXMuaGludFVzZWRGb3JDZWxsID0gZmFsc2U7XG5cbiAgICB0aGlzLmh1ZE1pc3Npb25OYW1lLnRleHRDb250ZW50ID0gYE1JU1NJT04gJHtpbmRleCArIDF9LyR7VE9UQUxfTUlTU0lPTlN9OiAke3RoaXMubWlzc2lvbi5uYW1lLnRvVXBwZXJDYXNlKCl9YDtcbiAgICB0aGlzLmh1ZEdyaWRTY2FsZS5pbm5lckhUTUwgPSBgQ0VMTCA9ICR7dGhpcy5taXNzaW9uLmNlbGxBcmVhS20yfSBrbSZzdXAyO2A7XG4gICAgdGhpcy5yZXBvcnRDZWxsQXJlYUVsLmlubmVySFRNTCA9IGAke3RoaXMubWlzc2lvbi5jZWxsQXJlYUttMn0ga20mc3VwMjsvY2VsbGA7XG5cbiAgICB0aGlzLnN3aXRjaFRhYignc2Nhbm5lcicpO1xuICAgIHRoaXMuc3luY0JhbmRBbmRQYXNzQnV0dG9ucygpO1xuICAgIHRoaXMucmVmcmVzaFF1ZXVlKCk7XG4gICAgdGhpcy5yZWZyZXNoSW5zcGVjdG9yKCk7XG4gICAgdGhpcy5yZWZyZXNoUmVwb3J0VUkoKTtcbiAgICB0aGlzLnJlZnJlc2hUb3BIdWQoKTtcblxuICAgIGlmIChyZXNldEZlZWRiYWNrKSB7XG4gICAgICB0aGlzLnNldEZlZWRiYWNrKFxuICAgICAgICB0aGlzLnNjYW5uZXJGZWVkYmFjayxcbiAgICAgICAgYE1pc3Npb24gJHtpbmRleCArIDF9ICgke3RoaXMubWlzc2lvbi5yZWdpb25TdWJ0aXRsZX0pIGxvYWRlZC4gSW5zcGVjdCBlYWNoIHB1bHNpbmcgZmxhZ2dlZCB6b25lIGluIFllYXIgMi5gLFxuICAgICAgICAnbmV1dHJhbCdcbiAgICAgICk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzZXRCYW5kKGJhbmQ6IFNwZWN0cmFsQmFuZCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmFjdGl2ZUJhbmQgPT09IGJhbmQpIHJldHVybjtcbiAgICB0aGlzLmFjdGl2ZUJhbmQgPSBiYW5kO1xuICAgIHRoaXMuYXVkaW8ucGxheSgnZmlsdGVyJyk7XG4gICAgdGhpcy5zeW5jQmFuZEFuZFBhc3NCdXR0b25zKCk7XG4gIH1cblxuICBwcml2YXRlIHNldFBhc3MocGFzczogUGFzc1llYXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5hY3RpdmVQYXNzID09PSBwYXNzKSByZXR1cm47XG4gICAgdGhpcy5hY3RpdmVQYXNzID0gcGFzcztcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NsaWNrJyk7XG4gICAgdGhpcy5zeW5jQmFuZEFuZFBhc3NCdXR0b25zKCk7XG4gICAgdGhpcy5yZWZyZXNoSW5zcGVjdG9yKCk7XG4gIH1cblxuICBwcml2YXRlIHRvZ2dsZURpZmZPdmVybGF5KCk6IHZvaWQge1xuICAgIHRoaXMuZGlmZk92ZXJsYXkgPSAhdGhpcy5kaWZmT3ZlcmxheTtcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NsaWNrJyk7XG4gICAgdGhpcy5idG5EaWZmT3ZlcmxheS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUtZGlmZicsIHRoaXMuZGlmZk92ZXJsYXkpO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jQmFuZEFuZFBhc3NCdXR0b25zKCk6IHZvaWQge1xuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdbZGF0YS1iYW5kXScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgY29uc3QgYiA9IGJ0bi5kYXRhc2V0LmJhbmQgYXMgU3BlY3RyYWxCYW5kO1xuICAgICAgYnRuLmNsYXNzTGlzdC5yZW1vdmUoJ2FjdGl2ZScsICdhY3RpdmUtbmR2aScpO1xuICAgICAgaWYgKGIgPT09IHRoaXMuYWN0aXZlQmFuZCkge1xuICAgICAgICBidG4uY2xhc3NMaXN0LmFkZChiID09PSAnTkRWSScgPyAnYWN0aXZlLW5kdmknIDogJ2FjdGl2ZScpO1xuICAgICAgfVxuICAgIH0pO1xuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdbZGF0YS1wYXNzXScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgY29uc3QgcCA9IE51bWJlcihidG4uZGF0YXNldC5wYXNzKSBhcyBQYXNzWWVhcjtcbiAgICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBwID09PSB0aGlzLmFjdGl2ZVBhc3MpO1xuICAgIH0pO1xuICAgIHRoaXMuYnRuRGlmZk92ZXJsYXkuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlLWRpZmYnLCB0aGlzLmRpZmZPdmVybGF5KTtcbiAgfVxuXG4gIHByaXZhdGUgc3dpdGNoVGFiKHRhYjogJ3NjYW5uZXInIHwgJ3JlcG9ydCcpOiB2b2lkIHtcbiAgICBjb25zdCBpc1NjYW5uZXIgPSB0YWIgPT09ICdzY2FubmVyJztcbiAgICB0aGlzLnRhYlNjYW5uZXIuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgaXNTY2FubmVyKTtcbiAgICB0aGlzLnRhYlJlcG9ydC5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCAhaXNTY2FubmVyKTtcbiAgICB0aGlzLnBhbmVsU2Nhbm5lci5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhaXNTY2FubmVyKTtcbiAgICB0aGlzLnBhbmVsUmVwb3J0LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIGlzU2Nhbm5lcik7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZUNlbGxTZWxlY3QoY2VsbDogR3JpZENlbGwpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5mbGFyZUFjdGl2ZSkge1xuICAgICAgdGhpcy5vcGVuRmxhcmVNb2RhbCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLnNlbGVjdGVkQ29vcmQgPSBjZWxsLmNvb3JkO1xuICAgIHRoaXMuc2VsZWN0ZWRDbGFzcyA9IG51bGw7XG4gICAgdGhpcy5oaW50VXNlZEZvckNlbGwgPSBmYWxzZTtcbiAgICB0aGlzLm5kdmlJbnB1dFZhbCA9IDAuNTtcbiAgICB0aGlzLm5kdmlTbGlkZXIudmFsdWUgPSAnMC41MCc7XG4gICAgdGhpcy5uZHZpU2xpZGVyVmFsLnRleHRDb250ZW50ID0gJzAuNTAnO1xuICAgIHRoaXMuYXVkaW8ucGxheSgnc2NhbicpO1xuICAgIHRoaXMucmVmcmVzaFF1ZXVlKCk7XG4gICAgdGhpcy5yZWZyZXNoSW5zcGVjdG9yKCk7XG4gIH1cblxuICBwcml2YXRlIGFkanVzdE5kdmkoZGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMubmR2aUlucHV0VmFsID0gTWF0aC5tYXgoLTAuMiwgTWF0aC5taW4oMS4wLCBNYXRoLnJvdW5kKCh0aGlzLm5kdmlJbnB1dFZhbCArIGRlbHRhKSAqIDEwMCkgLyAxMDApKTtcbiAgICB0aGlzLm5kdmlTbGlkZXIudmFsdWUgPSB0aGlzLm5kdmlJbnB1dFZhbC50b0ZpeGVkKDIpO1xuICAgIHRoaXMubmR2aVNsaWRlclZhbC50ZXh0Q29udGVudCA9IHRoaXMubmR2aUlucHV0VmFsLnRvRml4ZWQoMik7XG4gICAgdGhpcy5hdWRpby5wbGF5KCdjbGljaycsIHsgdm9sdW1lOiAwLjM1IH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZWZyZXNoQ2xhc3NCdXR0b25zKCk6IHZvaWQge1xuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCcuY2xhc3MtYnRuJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uY2xhc3NMaXN0LnJlbW92ZSgnc2VsZWN0ZWQtaGVhbHRoeScsICdzZWxlY3RlZC1kcm91Z2h0JywgJ3NlbGVjdGVkLWxvZ2dpbmcnKTtcbiAgICAgIGNvbnN0IGNscyA9IGJ0bi5kYXRhc2V0LmNsYXNzIGFzIENsYXNzaWZpYWJsZVpvbmU7XG4gICAgICBpZiAoY2xzID09PSB0aGlzLnNlbGVjdGVkQ2xhc3MpIHtcbiAgICAgICAgYnRuLmNsYXNzTGlzdC5hZGQoYHNlbGVjdGVkLSR7Y2xzfWApO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZWZyZXNoUXVldWUoKTogdm9pZCB7XG4gICAgY29uc3QgZmxhZ2dlZCA9IHRoaXMubWlzc2lvbi5jZWxscy5maWx0ZXIoKGMpID0+IGMuZmxhZ2dlZCk7XG4gICAgdGhpcy5mbGFnZ2VkUXVldWUuaW5uZXJIVE1MID0gJyc7XG4gICAgZm9yIChjb25zdCBjZWxsIG9mIGZsYWdnZWQpIHtcbiAgICAgIGNvbnN0IGNoaXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGNoaXAudHlwZSA9ICdidXR0b24nO1xuICAgICAgY2hpcC5jbGFzc05hbWUgPSBgcXVldWUtY2hpcCR7Y2VsbC52ZXJpZmllZCA/ICcgZG9uZScgOiAnJ30ke2NlbGwuY29vcmQgPT09IHRoaXMuc2VsZWN0ZWRDb29yZCA/ICcgYWN0aXZlJyA6ICcnfWA7XG4gICAgICBjaGlwLnRleHRDb250ZW50ID0gY2VsbC52ZXJpZmllZCA/IGAke2NlbGwuY29vcmR9IFx1MjcxM2AgOiBjZWxsLmNvb3JkO1xuICAgICAgY2hpcC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgaWYgKHRoaXMuYWN0aXZlUGFzcyAhPT0gMikgdGhpcy5zZXRQYXNzKDIpO1xuICAgICAgICB0aGlzLmhhbmRsZUNlbGxTZWxlY3QoY2VsbCk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMuZmxhZ2dlZFF1ZXVlLmFwcGVuZENoaWxkKGNoaXApO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVmcmVzaEluc3BlY3RvcigpOiB2b2lkIHtcbiAgICBjb25zdCBjZWxsID0gdGhpcy5taXNzaW9uLmNlbGxzLmZpbmQoKGMpID0+IGMuY29vcmQgPT09IHRoaXMuc2VsZWN0ZWRDb29yZCk7XG4gICAgaWYgKCFjZWxsKSByZXR1cm47XG5cbiAgICBjb25zdCBzYW1wbGUgPSB0aGlzLmFjdGl2ZVBhc3MgPT09IDEgPyBjZWxsLnBhc3MxIDogY2VsbC5wYXNzMjtcbiAgICB0aGlzLmNlbGxDb29yZEVsLnRleHRDb250ZW50ID0gYCR7Y2VsbC5jb29yZH0gXHUwMEI3IFlyICR7dGhpcy5hY3RpdmVQYXNzfWA7XG4gICAgdGhpcy52YWxSZWRFbC50ZXh0Q29udGVudCA9IHNhbXBsZS5yZWQudG9GaXhlZCgyKTtcbiAgICB0aGlzLnZhbE5pckVsLnRleHRDb250ZW50ID0gc2FtcGxlLm5pci50b0ZpeGVkKDIpO1xuXG4gICAgY29uc3QgZGlmZiA9IChzYW1wbGUubmlyIC0gc2FtcGxlLnJlZCkudG9GaXhlZCgyKTtcbiAgICBjb25zdCBzdW0gPSAoc2FtcGxlLm5pciArIHNhbXBsZS5yZWQpLnRvRml4ZWQoMik7XG4gICAgdGhpcy5mb3JtdWxhRGlzcGxheS5pbm5lckhUTUwgPSB0aGlzLmhpbnRVc2VkRm9yQ2VsbFxuICAgICAgPyBgTkRWSSA9ICgke3NhbXBsZS5uaXIudG9GaXhlZCgyKX0gJm1pbnVzOyAke3NhbXBsZS5yZWQudG9GaXhlZCgyKX0pIC8gKCR7c2FtcGxlLm5pci50b0ZpeGVkKDIpfSArICR7c2FtcGxlLnJlZC50b0ZpeGVkKDIpfSk8YnIgLz49IDxzdHJvbmc+JHtkaWZmfSAvICR7c3VtfTwvc3Ryb25nPmBcbiAgICAgIDogYE5EVkkgPSAoTklSICZtaW51czsgUmVkKSAvIChOSVIgKyBSZWQpPGJyIC8+PSAoJHtzYW1wbGUubmlyLnRvRml4ZWQoMil9ICZtaW51czsgJHtzYW1wbGUucmVkLnRvRml4ZWQoMil9KSAvICgke3NhbXBsZS5uaXIudG9GaXhlZCgyKX0gKyAke3NhbXBsZS5yZWQudG9GaXhlZCgyKX0pYDtcblxuICAgIGNvbnN0IG5lZWRzQ2FsYyA9IGNlbGwuZmxhZ2dlZCAmJiAhY2VsbC52ZXJpZmllZCAmJiB0aGlzLmFjdGl2ZVBhc3MgPT09IDI7XG4gICAgdGhpcy5uZHZpQ2FsY0NvbnRyb2xzLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFuZWVkc0NhbGMpO1xuICAgIHRoaXMuY2VsbFZlcmlmaWVkQm94LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIG5lZWRzQ2FsYyk7XG4gICAgdGhpcy5yZWZyZXNoQ2xhc3NCdXR0b25zKCk7XG5cbiAgICBpZiAoIW5lZWRzQ2FsYykge1xuICAgICAgdGhpcy52ZXJpZmllZE5kdmlFbC50ZXh0Q29udGVudCA9IHNhbXBsZS5uZHZpLnRvRml4ZWQoMik7XG4gICAgICBjb25zdCBsYWJlbE1hcCA9IHtcbiAgICAgICAgaGVhbHRoeTogJ0hlYWx0aHkgQ2Fub3B5IC8gUmVncm93dGgnLFxuICAgICAgICBkcm91Z2h0OiAnRHJvdWdodCBTdHJlc3MnLFxuICAgICAgICBsb2dnaW5nOiAnSWxsZWdhbCBMb2dnaW5nIC8gQ2xlYXJlZCcsXG4gICAgICAgIHdhdGVyOiAnUml2ZXIgLyBDb2FzdGFsIFdhdGVyJyxcbiAgICAgIH07XG4gICAgICB0aGlzLnZlcmlmaWVkU3RhdHVzRWwudGV4dENvbnRlbnQgPSBjZWxsLmZsYWdnZWQgJiYgY2VsbC52ZXJpZmllZFxuICAgICAgICA/IGBWZXJpZmllZDogJHtsYWJlbE1hcFtzYW1wbGUuem9uZUNsYXNzXX1gXG4gICAgICAgIDogYFN0YXR1czogJHtsYWJlbE1hcFtzYW1wbGUuem9uZUNsYXNzXX0ke2NlbGwuZmxhZ2dlZCAmJiB0aGlzLmFjdGl2ZVBhc3MgPT09IDEgPyAnIChTd2l0Y2ggdG8gWXIgMiB0byB2ZXJpZnkpJyA6ICcnfWA7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzaG93TmR2aUhpbnQoKTogdm9pZCB7XG4gICAgdGhpcy5oaW50VXNlZEZvckNlbGwgPSB0cnVlO1xuICAgIHRoaXMuYXVkaW8ucGxheSgnY2xpY2snKTtcbiAgICB0aGlzLnJlZnJlc2hJbnNwZWN0b3IoKTtcbiAgICBjb25zdCBjZWxsID0gdGhpcy5taXNzaW9uLmNlbGxzLmZpbmQoKGMpID0+IGMuY29vcmQgPT09IHRoaXMuc2VsZWN0ZWRDb29yZCk7XG4gICAgaWYgKGNlbGwpIHtcbiAgICAgIGNvbnN0IHMgPSBjZWxsLnBhc3MyO1xuICAgICAgY29uc3QgZGlmZiA9IChzLm5pciAtIHMucmVkKS50b0ZpeGVkKDIpO1xuICAgICAgY29uc3Qgc3VtID0gKHMubmlyICsgcy5yZWQpLnRvRml4ZWQoMik7XG4gICAgICB0aGlzLnNldEZlZWRiYWNrKFxuICAgICAgICB0aGlzLnNjYW5uZXJGZWVkYmFjayxcbiAgICAgICAgYEhpbnQ6IERpdmlkZSAke2RpZmZ9IGJ5ICR7c3VtfSwgdGhlbiBtYXRjaCB0aGUgTkRWSSB0aHJlc2hvbGQgYmVsb3cuYCxcbiAgICAgICAgJ25ldXRyYWwnXG4gICAgICApO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdmVyaWZ5Q3VycmVudFpvbmUoKTogdm9pZCB7XG4gICAgY29uc3QgY2VsbCA9IHRoaXMubWlzc2lvbi5jZWxscy5maW5kKChjKSA9PiBjLmNvb3JkID09PSB0aGlzLnNlbGVjdGVkQ29vcmQpO1xuICAgIGlmICghY2VsbCB8fCAhY2VsbC5mbGFnZ2VkIHx8IGNlbGwudmVyaWZpZWQpIHJldHVybjtcblxuICAgIGlmICghdGhpcy5zZWxlY3RlZENsYXNzKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2Vycm9yJyk7XG4gICAgICB0aGlzLnNldEZlZWRiYWNrKHRoaXMuc2Nhbm5lckZlZWRiYWNrLCAnU2VsZWN0IGEgY2Fub3B5IGNsYXNzaWZpY2F0aW9uIGJlZm9yZSB2ZXJpZnlpbmcuJywgJ2VycicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IGFjdHVhbE5kdmkgPSBjZWxsLnBhc3MyLm5kdmk7XG4gICAgY29uc3QgbmR2aU9rID0gTWF0aC5hYnModGhpcy5uZHZpSW5wdXRWYWwgLSBhY3R1YWxOZHZpKSA8PSAwLjA0O1xuICAgIGNvbnN0IGNsYXNzT2sgPSB0aGlzLnNlbGVjdGVkQ2xhc3MgPT09IGNlbGwucGFzczIuem9uZUNsYXNzO1xuXG4gICAgaWYgKCFuZHZpT2spIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheSgnZXJyb3InKTtcbiAgICAgIHRoaXMuc2V0RmVlZGJhY2soXG4gICAgICAgIHRoaXMuc2Nhbm5lckZlZWRiYWNrLFxuICAgICAgICBgTkRWSSBtaXNtYXRjaCAoJHt0aGlzLm5kdmlJbnB1dFZhbC50b0ZpeGVkKDIpfSkuIENoZWNrICgke2NlbGwucGFzczIubmlyLnRvRml4ZWQoMil9IFx1MjIxMiAke2NlbGwucGFzczIucmVkLnRvRml4ZWQoMil9KSAvICgke2NlbGwucGFzczIubmlyLnRvRml4ZWQoMil9ICsgJHtjZWxsLnBhc3MyLnJlZC50b0ZpeGVkKDIpfSkgb3IgdGFwIEhpbnQuYCxcbiAgICAgICAgJ2VycidcbiAgICAgICk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKCFjbGFzc09rKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2Vycm9yJyk7XG4gICAgICB0aGlzLnNldEZlZWRiYWNrKFxuICAgICAgICB0aGlzLnNjYW5uZXJGZWVkYmFjayxcbiAgICAgICAgYE5EVkkgJHthY3R1YWxOZHZpLnRvRml4ZWQoMil9IGlzIGFjY3VyYXRlLCBidXQgdGhlIGNsYXNzaWZpY2F0aW9uIHRocmVzaG9sZCBkb2Vzbid0IG1hdGNoLiBDaGVjayB0aGUgcmFuZ2VzIWAsXG4gICAgICAgICdlcnInXG4gICAgICApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIFZlcmlmaWVkIVxuICAgIGNlbGwudmVyaWZpZWQgPSB0cnVlO1xuICAgIGNvbnN0IHB0cyA9IHRoaXMuaGludFVzZWRGb3JDZWxsID8gMTAwIDogMTUwO1xuICAgIHRoaXMuc2NvcmUgKz0gcHRzO1xuICAgIHRoaXMubWlzc2lvblNjb3JlICs9IHB0cztcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NvcnJlY3QnKTtcblxuICAgIGNvbnN0IHZlcmlmaWVkQ291bnQgPSB0aGlzLm1pc3Npb24uY2VsbHMuZmlsdGVyKChjKSA9PiBjLmZsYWdnZWQgJiYgYy52ZXJpZmllZCkubGVuZ3RoO1xuICAgIGNvbnN0IGZsYWdnZWRUb3RhbCA9IHRoaXMubWlzc2lvbi5jZWxscy5maWx0ZXIoKGMpID0+IGMuZmxhZ2dlZCkubGVuZ3RoO1xuXG4gICAgdGhpcy5zZXRGZWVkYmFjayhcbiAgICAgIHRoaXMuc2Nhbm5lckZlZWRiYWNrLFxuICAgICAgYFpvbmUgJHtjZWxsLmNvb3JkfSB2ZXJpZmllZCEgTkRWSSA9ICR7YWN0dWFsTmR2aS50b0ZpeGVkKDIpfSAoKyR7cHRzfSBwdHMpLmAsXG4gICAgICAnb2snXG4gICAgKTtcblxuICAgIHRoaXMucmVmcmVzaFF1ZXVlKCk7XG4gICAgdGhpcy5yZWZyZXNoSW5zcGVjdG9yKCk7XG4gICAgdGhpcy5yZWZyZXNoVG9wSHVkKCk7XG4gICAgdGhpcy5wZXJzaXN0U2F2ZSgpO1xuXG4gICAgLy8gVHJpZ2dlciBzb2xhciBmbGFyZSBpbnRlcmZlcmVuY2UgYXQgdGhlIG1pc3Npb24ncyBzY2hlZHVsZWQgYmVhdFxuICAgIGlmICghdGhpcy5mbGFyZVJlc29sdmVkICYmIHZlcmlmaWVkQ291bnQgPj0gdGhpcy5taXNzaW9uLmZsYXJlVHJpZ2dlckFmdGVyVmVyaWZpZWQpIHtcbiAgICAgIHRoaXMudHJpZ2dlclNvbGFyRmxhcmUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBBdXRvLXNlbGVjdCBuZXh0IHVudmVyaWZpZWQgem9uZSBvciBwcm9tcHQgQXJlYSBSZXBvcnRcbiAgICBjb25zdCBuZXh0Q2VsbCA9IHRoaXMubWlzc2lvbi5jZWxscy5maW5kKChjKSA9PiBjLmZsYWdnZWQgJiYgIWMudmVyaWZpZWQpO1xuICAgIGlmIChuZXh0Q2VsbCkge1xuICAgICAgdGhpcy5zZWxlY3RlZENvb3JkID0gbmV4dENlbGwuY29vcmQ7XG4gICAgICB0aGlzLnNlbGVjdGVkQ2xhc3MgPSBudWxsO1xuICAgICAgdGhpcy5oaW50VXNlZEZvckNlbGwgPSBmYWxzZTtcbiAgICAgIHRoaXMucmVmcmVzaFF1ZXVlKCk7XG4gICAgICB0aGlzLnJlZnJlc2hJbnNwZWN0b3IoKTtcbiAgICB9IGVsc2UgaWYgKHZlcmlmaWVkQ291bnQgPT09IGZsYWdnZWRUb3RhbCkge1xuICAgICAgdGhpcy5yZXBvcnRSZWFkeUJhZGdlLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5zZXRGZWVkYmFjayhcbiAgICAgICAgdGhpcy5zY2FubmVyRmVlZGJhY2ssXG4gICAgICAgICdBbGwgZmxhZ2dlZCB6b25lcyB2ZXJpZmllZCEgU3dpdGNoIHRvIHRoZSBBcmVhIFJlcG9ydCB0YWIgdG8gcXVhbnRpZnkgYW5udWFsIGttXHUwMEIyIGNhbm9weSBjaGFuZ2VzLicsXG4gICAgICAgICdvaydcbiAgICAgICk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB0cmlnZ2VyU29sYXJGbGFyZSgpOiB2b2lkIHtcbiAgICB0aGlzLmZsYXJlQWN0aXZlID0gdHJ1ZTtcbiAgICB0aGlzLmZsYXJlUHV6emxlLmNvbmZpZ3VyZSh0aGlzLm1pc3Npb24uZmxhcmVUYXJnZXQpO1xuICAgIHRoaXMuZmxhcmVBbGVydEJhbm5lci5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ2ZsYXJlJyk7XG4gICAgdGhpcy5yZWZyZXNoVG9wSHVkKCk7XG4gIH1cblxuICBwcml2YXRlIG9wZW5GbGFyZU1vZGFsKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5mbGFyZUFjdGl2ZSkgcmV0dXJuO1xuICAgIHRoaXMuZmxhcmVNb2RhbE9wZW4gPSB0cnVlO1xuICAgIHRoaXMuZmxhcmVNb2RhbC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NsaWNrJyk7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZUZsYXJlU29sdmVkKCk6IHZvaWQge1xuICAgIHRoaXMuZmxhcmVBY3RpdmUgPSBmYWxzZTtcbiAgICB0aGlzLmZsYXJlUmVzb2x2ZWQgPSB0cnVlO1xuICAgIHRoaXMuZmxhcmVNb2RhbE9wZW4gPSBmYWxzZTtcbiAgICB0aGlzLmZsYXJlQWxlcnRCYW5uZXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5mbGFyZU1vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuc2NvcmUgKz0gMjAwO1xuICAgIHRoaXMubWlzc2lvblNjb3JlICs9IDIwMDtcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ3NpZ25hbF9sb2NrJyk7XG4gICAgdGhpcy5yZWZyZXNoVG9wSHVkKCk7XG4gICAgdGhpcy5wZXJzaXN0U2F2ZSgpO1xuXG4gICAgdGhpcy5zZXRGZWVkYmFjayhcbiAgICAgIHRoaXMuc2Nhbm5lckZlZWRiYWNrLFxuICAgICAgJ1NvbGFyIGZsYXJlIGludGVyZmVyZW5jZSBjbGVhcmVkISBTYXRlbGxpdGUgZmVlZCByZXN0b3JlZCAoKzIwMCBwdHMpLicsXG4gICAgICAnb2snXG4gICAgKTtcblxuICAgIGNvbnN0IG5leHRDZWxsID0gdGhpcy5taXNzaW9uLmNlbGxzLmZpbmQoKGMpID0+IGMuZmxhZ2dlZCAmJiAhYy52ZXJpZmllZCk7XG4gICAgaWYgKG5leHRDZWxsKSB7XG4gICAgICB0aGlzLnNlbGVjdGVkQ29vcmQgPSBuZXh0Q2VsbC5jb29yZDtcbiAgICAgIHRoaXMuc2VsZWN0ZWRDbGFzcyA9IG51bGw7XG4gICAgICB0aGlzLnJlZnJlc2hRdWV1ZSgpO1xuICAgICAgdGhpcy5yZWZyZXNoSW5zcGVjdG9yKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZWZyZXNoUmVwb3J0VUkoKTogdm9pZCB7XG4gICAgdGhpcy5yZXBMb2dnaW5nRWwuaW5uZXJIVE1MID0gYCR7dGhpcy5yZXBvcnRWYWx1ZXMubG9nZ2luZ30ga20mc3VwMjtgO1xuICAgIHRoaXMucmVwRHJvdWdodEVsLmlubmVySFRNTCA9IGAke3RoaXMucmVwb3J0VmFsdWVzLmRyb3VnaHR9IGttJnN1cDI7YDtcbiAgICB0aGlzLnJlcFJlZ3Jvd3RoRWwuaW5uZXJIVE1MID0gYCR7dGhpcy5yZXBvcnRWYWx1ZXMucmVncm93dGh9IGttJnN1cDI7YDtcbiAgfVxuXG4gIHByaXZhdGUgc3VibWl0UmVwb3J0KCk6IHZvaWQge1xuICAgIGNvbnN0IGZsYWdnZWQgPSB0aGlzLm1pc3Npb24uY2VsbHMuZmlsdGVyKChjKSA9PiBjLmZsYWdnZWQpO1xuICAgIGNvbnN0IHZlcmlmaWVkQ291bnQgPSBmbGFnZ2VkLmZpbHRlcigoYykgPT4gYy52ZXJpZmllZCkubGVuZ3RoO1xuICAgIGlmICh2ZXJpZmllZENvdW50IDwgZmxhZ2dlZC5sZW5ndGgpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheSgnZXJyb3InKTtcbiAgICAgIHRoaXMuc2V0RmVlZGJhY2soXG4gICAgICAgIHRoaXMucmVwb3J0RmVlZGJhY2ssXG4gICAgICAgIGBWZXJpZnkgYWxsICR7ZmxhZ2dlZC5sZW5ndGh9IGZsYWdnZWQgem9uZXMgaW4gTkRWSSBTY2FubmVyIGZpcnN0ICgke3ZlcmlmaWVkQ291bnR9LyR7ZmxhZ2dlZC5sZW5ndGh9IGRvbmUpLmAsXG4gICAgICAgICdlcnInXG4gICAgICApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLmZsYXJlQWN0aXZlKSB7XG4gICAgICB0aGlzLm9wZW5GbGFyZU1vZGFsKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgZXhwID0gdGhpcy5taXNzaW9uLmV4cGVjdGVkQ2hhbmdlc0ttMjtcbiAgICBjb25zdCB3cm9uZ0ZpZWxkczogc3RyaW5nW10gPSBbXTtcbiAgICBpZiAodGhpcy5yZXBvcnRWYWx1ZXMubG9nZ2luZyAhPT0gZXhwLmxvZ2dpbmcpIHdyb25nRmllbGRzLnB1c2goJ0lsbGVnYWwgTG9nZ2luZycpO1xuICAgIGlmICh0aGlzLnJlcG9ydFZhbHVlcy5kcm91Z2h0ICE9PSBleHAuZHJvdWdodCkgd3JvbmdGaWVsZHMucHVzaCgnRHJvdWdodCBTdHJlc3MnKTtcbiAgICBpZiAodGhpcy5yZXBvcnRWYWx1ZXMucmVncm93dGggIT09IGV4cC5yZWdyb3d0aCkgd3JvbmdGaWVsZHMucHVzaCgnUmVncm93dGgnKTtcblxuICAgIGlmICh3cm9uZ0ZpZWxkcy5sZW5ndGggPiAwKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2Vycm9yJyk7XG4gICAgICBjb25zdCBoaW50U3VmZml4ID0gIXRoaXMuZGlmZk92ZXJsYXkgPyAnIFRpcDogVGFwIFwiSGlnaGxpZ2h0IFx1MDM5NFwiIHRvIHNwb3QgY2hhbmdlZCBjZWxscyEnIDogJyc7XG4gICAgICB0aGlzLnNldEZlZWRiYWNrKFxuICAgICAgICB0aGlzLnJlcG9ydEZlZWRiYWNrLFxuICAgICAgICBgUmVjaGVjayAke3dyb25nRmllbGRzLmpvaW4oJywgJyl9IChyZW1lbWJlcjogZWFjaCBjZWxsID0gJHt0aGlzLm1pc3Npb24uY2VsbEFyZWFLbTJ9IGttXHUwMEIyKS4ke2hpbnRTdWZmaXh9YCxcbiAgICAgICAgJ2VycidcbiAgICAgICk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gUmVwb3J0IGFjY2VwdGVkIVxuICAgIGNvbnN0IHJlcG9ydEJvbnVzID0gMjUwO1xuICAgIHRoaXMuc2NvcmUgKz0gcmVwb3J0Qm9udXM7XG4gICAgdGhpcy5taXNzaW9uU2NvcmUgKz0gcmVwb3J0Qm9udXM7XG4gICAgdGhpcy5jb21wbGV0ZWRNaXNzaW9ucy5hZGQodGhpcy5taXNzaW9uLmlkKTtcbiAgICB0aGlzLnBlcnNpc3RTYXZlKCk7XG4gICAgdGhpcy5hdWRpby5wbGF5KCdtaXNzaW9uX2NvbXBsZXRlJyk7XG4gICAgdGhpcy5yZWZyZXNoVG9wSHVkKCk7XG5cbiAgICBjb25zdCBpc0xhc3QgPSB0aGlzLm1pc3Npb25JbmRleCArIDEgPj0gVE9UQUxfTUlTU0lPTlM7XG4gICAgdGhpcy5taXNzaW9uTW9kYWxUaXRsZS50ZXh0Q29udGVudCA9IGlzTGFzdFxuICAgICAgPyAnT3JiaXRhbCBDYW1wYWlnbiBDb21wbGV0ZSEnXG4gICAgICA6IGBNaXNzaW9uICR7dGhpcy5taXNzaW9uSW5kZXggKyAxfSBDb21wbGV0ZWA7XG4gICAgdGhpcy5taXNzaW9uTW9kYWxEZXNjLnRleHRDb250ZW50ID0gaXNMYXN0XG4gICAgICA/IGBBbGwgJHtUT1RBTF9NSVNTSU9OU30gcmVnaW9uYWwgZm9yZXN0ICYgbWFuZ3JvdmUgY29uc2VydmF0aW9uIHJlcG9ydHMgdHJhbnNtaXR0ZWQuIE91dHN0YW5kaW5nIHJlbW90ZS1zZW5zaW5nIGFuYWx5c2lzIWBcbiAgICAgIDogYCR7dGhpcy5taXNzaW9uLm5hbWV9IGNvbnNlcnZhdGlvbiByZXBvcnQgdmVyaWZpZWQgKCR7ZXhwLmxvZ2dpbmd9IGttXHUwMEIyIGxvZ2dpbmcsICR7ZXhwLmRyb3VnaHR9IGttXHUwMEIyIGRyb3VnaHQsICR7ZXhwLnJlZ3Jvd3RofSBrbVx1MDBCMiByZWdyb3d0aCkuIFJlYWR5IGZvciBuZXh0IG9yYml0YWwgcGFzcy5gO1xuXG4gICAgdGhpcy5zdW1NaXNzaW9uU2NvcmUudGV4dENvbnRlbnQgPSBgKyR7dGhpcy5taXNzaW9uU2NvcmV9YDtcbiAgICB0aGlzLnN1bVRvdGFsU2NvcmUudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5zY29yZSk7XG4gICAgdGhpcy5zdW1SYW5rLnRleHRDb250ZW50ID0gdGhpcy5taXNzaW9uU2NvcmUgPj0gNzUwID8gJ1MnIDogdGhpcy5taXNzaW9uU2NvcmUgPj0gNTUwID8gJ0EnIDogJ0InO1xuICAgIHRoaXMuYnRuTmV4dE1pc3Npb24udGV4dENvbnRlbnQgPSBpc0xhc3QgPyAnU3RhcnQgTmV3IE9yYml0YWwgUGF0cm9sJyA6ICdOZXh0IE9yYml0YWwgUGFzcyc7XG4gICAgdGhpcy5taXNzaW9uTW9kYWwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gIH1cblxuICBwcml2YXRlIHJlZnJlc2hUb3BIdWQoKTogdm9pZCB7XG4gICAgY29uc3QgZmxhZ2dlZCA9IHRoaXMubWlzc2lvbi5jZWxscy5maWx0ZXIoKGMpID0+IGMuZmxhZ2dlZCk7XG4gICAgY29uc3QgdmVyaWZpZWQgPSBmbGFnZ2VkLmZpbHRlcigoYykgPT4gYy52ZXJpZmllZCkubGVuZ3RoO1xuICAgIHRoaXMuaHVkWm9uZXMudGV4dENvbnRlbnQgPSBgJHt2ZXJpZmllZH0vJHtmbGFnZ2VkLmxlbmd0aH1gO1xuICAgIHRoaXMuaHVkU2NvcmUudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5zY29yZSk7XG4gICAgdGhpcy5odWRGbGFyZVN0YXR1cy50ZXh0Q29udGVudCA9IHRoaXMuZmxhcmVBY3RpdmVcbiAgICAgID8gJ0FMRVJUISdcbiAgICAgIDogdGhpcy5mbGFyZVJlc29sdmVkXG4gICAgICAgID8gJ0xPQ0tFRCdcbiAgICAgICAgOiAnQ0xFQVInO1xuICAgIHRoaXMuaHVkRmxhcmVTdGF0dXMuc3R5bGUuY29sb3IgPSB0aGlzLmZsYXJlQWN0aXZlXG4gICAgICA/ICcjZWY0NDQ0J1xuICAgICAgOiB0aGlzLmZsYXJlUmVzb2x2ZWRcbiAgICAgICAgPyAnIzM0ZDM5OSdcbiAgICAgICAgOiAnI2Y1OWUwYic7XG4gICAgdGhpcy5yZXBvcnRSZWFkeUJhZGdlLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHZlcmlmaWVkIDwgZmxhZ2dlZC5sZW5ndGgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRGZWVkYmFjayhlbDogSFRNTEVsZW1lbnQsIHRleHQ6IHN0cmluZywga2luZDogJ25ldXRyYWwnIHwgJ29rJyB8ICdlcnInKTogdm9pZCB7XG4gICAgZWwudGV4dENvbnRlbnQgPSB0ZXh0O1xuICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoJ29rJywgJ2VycicpO1xuICAgIGlmIChraW5kID09PSAnb2snKSBlbC5jbGFzc0xpc3QuYWRkKCdvaycpO1xuICAgIGVsc2UgaWYgKGtpbmQgPT09ICdlcnInKSBlbC5jbGFzc0xpc3QuYWRkKCdlcnInKTtcbiAgfVxuXG4gIHByaXZhdGUgc3RlcChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGF1c2VkKSByZXR1cm47XG4gICAgdGhpcy5zaW1UaW1lICs9IGR0O1xuXG4gICAgdGhpcy5yYWRhci5yZW5kZXIoe1xuICAgICAgbWlzc2lvbjogdGhpcy5taXNzaW9uLFxuICAgICAgYmFuZDogdGhpcy5hY3RpdmVCYW5kLFxuICAgICAgcGFzczogdGhpcy5hY3RpdmVQYXNzLFxuICAgICAgZGlmZk92ZXJsYXk6IHRoaXMuZGlmZk92ZXJsYXksXG4gICAgICBzZWxlY3RlZENvb3JkOiB0aGlzLnNlbGVjdGVkQ29vcmQsXG4gICAgICBmbGFyZUFjdGl2ZTogdGhpcy5mbGFyZUFjdGl2ZSxcbiAgICAgIHRpbWU6IHRoaXMuc2ltVGltZSxcbiAgICB9KTtcblxuICAgIGlmICh0aGlzLmZsYXJlTW9kYWxPcGVuKSB7XG4gICAgICB0aGlzLmZsYXJlUHV6emxlLnVwZGF0ZUFuZFJlbmRlcihkdCwgdGhpcy5zaW1UaW1lKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGxvb3AgPSAobm93TXM6IG51bWJlcik6IHZvaWQgPT4ge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oMC4wNSwgTWF0aC5tYXgoMC4wMDEsIChub3dNcyAtIHRoaXMubGFzdFJhZk1zKSAvIDEwMDApKTtcbiAgICB0aGlzLmxhc3RSYWZNcyA9IG5vd01zO1xuICAgIHRoaXMuc3RlcChkdCk7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRoaXMubG9vcCk7XG4gIH07XG5cbiAgcHJpdmF0ZSByZWdpc3RlcldpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICBjb25zdCBzZWxmID0gdGhpcztcbiAgICB3aW5kb3cuZ2FtZSA9IHtcbiAgICAgIGdldCBzdGF0ZSgpIHtcbiAgICAgICAgY29uc3QgZmxhZ2dlZCA9IHNlbGYubWlzc2lvbi5jZWxscy5maWx0ZXIoKGMpID0+IGMuZmxhZ2dlZCk7XG4gICAgICAgIGNvbnN0IHNlbCA9IHNlbGYubWlzc2lvbi5jZWxscy5maW5kKChjKSA9PiBjLmNvb3JkID09PSBzZWxmLnNlbGVjdGVkQ29vcmQpO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgIHNjcmVlbjogc2VsZi5zY3JlZW4sXG4gICAgICAgICAgc2NvcmU6IHNlbGYuc2NvcmUsXG4gICAgICAgICAgbGl2ZXM6IHNlbGYubGl2ZXMsXG4gICAgICAgICAgbWlzc2lvbkluZGV4OiBzZWxmLm1pc3Npb25JbmRleCxcbiAgICAgICAgICBtaXNzaW9uTmFtZTogc2VsZi5taXNzaW9uLm5hbWUsXG4gICAgICAgICAgYWN0aXZlQmFuZDogc2VsZi5hY3RpdmVCYW5kLFxuICAgICAgICAgIGFjdGl2ZVBhc3M6IHNlbGYuYWN0aXZlUGFzcyxcbiAgICAgICAgICBkaWZmT3ZlcmxheTogc2VsZi5kaWZmT3ZlcmxheSxcbiAgICAgICAgICBzZWxlY3RlZENvb3JkOiBzZWxmLnNlbGVjdGVkQ29vcmQsXG4gICAgICAgICAgdmVyaWZpZWRDb3VudDogZmxhZ2dlZC5maWx0ZXIoKGMpID0+IGMudmVyaWZpZWQpLmxlbmd0aCxcbiAgICAgICAgICBmbGFnZ2VkVG90YWw6IGZsYWdnZWQubGVuZ3RoLFxuICAgICAgICAgIGZsYXJlQWN0aXZlOiBzZWxmLmZsYXJlQWN0aXZlLFxuICAgICAgICAgIGZsYXJlTW9kYWxPcGVuOiBzZWxmLmZsYXJlTW9kYWxPcGVuLFxuICAgICAgICAgIGZsYXJlTG9ja1BjdDogc2VsZi5mbGFyZVB1enpsZS5nZXRMb2NrUGN0KCksXG4gICAgICAgICAgcGxheWVyOiB7IHg6IHNlbCA/IHNlbC5jb2wgOiAwLCB5OiBzZWwgPyBzZWwucm93IDogMCB9LFxuICAgICAgICB9O1xuICAgICAgfSxcbiAgICAgIHNpbShzZWNvbmRzOiBudW1iZXIpIHtcbiAgICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgKiA2MCkpO1xuICAgICAgICBjb25zdCBkdCA9IHNlY29uZHMgLyBzdGVwcztcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgICAgc2VsZi5zdGVwKGR0KTtcbiAgICAgICAgfVxuICAgICAgfSxcbiAgICAgIHBhdXNlKCkge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lKCkge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgfSxcbiAgICAgIHNldEJhbmQoYmFuZDogU3BlY3RyYWxCYW5kKSB7XG4gICAgICAgIHNlbGYuc2V0QmFuZChiYW5kKTtcbiAgICAgIH0sXG4gICAgICBzZXRQYXNzKHBhc3M6IFBhc3NZZWFyKSB7XG4gICAgICAgIHNlbGYuc2V0UGFzcyhwYXNzKTtcbiAgICAgIH0sXG4gICAgICBzZWxlY3RDb29yZChjb29yZDogc3RyaW5nKSB7XG4gICAgICAgIGNvbnN0IGNlbGwgPSBzZWxmLm1pc3Npb24uY2VsbHMuZmluZCgoYykgPT4gYy5jb29yZCA9PT0gY29vcmQpO1xuICAgICAgICBpZiAoY2VsbCkgc2VsZi5oYW5kbGVDZWxsU2VsZWN0KGNlbGwpO1xuICAgICAgfSxcbiAgICAgIHRyaWdnZXJGbGFyZU5vdygpIHtcbiAgICAgICAgc2VsZi50cmlnZ2VyU29sYXJGbGFyZSgpO1xuICAgICAgICBzZWxmLm9wZW5GbGFyZU1vZGFsKCk7XG4gICAgICB9LFxuICAgICAgc29sdmVGbGFyZU5vdygpIHtcbiAgICAgICAgc2VsZi5mbGFyZVB1enpsZS5zb2x2ZUltbWVkaWF0ZWx5KCk7XG4gICAgICB9LFxuICAgIH07XG4gIH1cbn1cblxud2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ0RPTUNvbnRlbnRMb2FkZWQnLCAoKSA9PiB7XG4gIG5ldyBTcGVjdHJhbEZvcmVzdFdhdGNoR2FtZSgpO1xufSk7XG4iXSwKICAibWFwcGluZ3MiOiAiOztBQTREQSxNQUFNLDBCQUEwQjtBQUdoQyxNQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxXQUFTLGdCQUE4QztBQUNyRCxXQUFRLFdBQStDO0FBQUEsRUFDekQ7QUFFQSxXQUFTLGdCQUNQLFNBQ0EsSUFDWTtBQUNaLFFBQUksaUJBQWlCLElBQUksT0FBTyxHQUFHO0FBQ2pDLGFBQU8sUUFBUSxPQUFPLElBQUksTUFBTSx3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LFFBQ1osSUFBSSxRQUFRO0FBQ1YsZ0JBQU0sVUFBVSxLQUFLLFFBQVEsTUFBTSxPQUFPLENBQUMsTUFBTSxFQUFFLE9BQU87QUFDMUQsZ0JBQU0sTUFBTSxLQUFLLFFBQVEsTUFBTSxLQUFLLENBQUMsTUFBTSxFQUFFLFVBQVUsS0FBSyxhQUFhO0FBQ3pFLGlCQUFPO0FBQUEsWUFDTCxRQUFRLEtBQUs7QUFBQSxZQUNiLE9BQU8sS0FBSztBQUFBLFlBQ1osT0FBTyxLQUFLO0FBQUEsWUFDWixjQUFjLEtBQUs7QUFBQSxZQUNuQixhQUFhLEtBQUssUUFBUTtBQUFBLFlBQzFCLFlBQVksS0FBSztBQUFBLFlBQ2pCLFlBQVksS0FBSztBQUFBLFlBQ2pCLGFBQWEsS0FBSztBQUFBLFlBQ2xCLGVBQWUsS0FBSztBQUFBLFlBQ3BCLGVBQWUsUUFBUSxPQUFPLENBQUMsTUFBTSxFQUFFLFFBQVEsRUFBRTtBQUFBLFlBQ2pELGNBQWMsUUFBUTtBQUFBLFlBQ3RCLGFBQWEsS0FBSztBQUFBLFlBQ2xCLGdCQUFnQixLQUFLO0FBQUEsWUFDckIsY0FBYyxLQUFLLFlBQVksV0FBVztBQUFBLFlBQzFDLFFBQVEsRUFBRSxHQUFHLE1BQU0sSUFBSSxNQUFNLEdBQUcsR0FBRyxNQUFNLElBQUksTUFBTSxFQUFFO0FBQUEsVUFDdkQ7QUFBQSxRQUNGO0FBQUEsUUFDQSxJQUFJLFNBQWlCO0FBQ25CLGdCQUFNLFFBQVEsS0FBSyxJQUFJLEdBQUcsS0FBSyxNQUFNLFVBQVUsRUFBRSxDQUFDO0FBQ2xELGdCQUFNLEtBQUssVUFBVTtBQUNyQixtQkFBUyxJQUFJLEdBQUcsSUFBSSxPQUFPLEtBQUs7QUFDOUIsaUJBQUssS0FBSyxFQUFFO0FBQUEsVUFDZDtBQUFBLFFBQ0Y7QUFBQSxRQUNBLFFBQVE7QUFDTixlQUFLLFNBQVM7QUFBQSxRQUNoQjtBQUFBLFFBQ0EsU0FBUztBQUNQLGVBQUssU0FBUztBQUFBLFFBQ2hCO0FBQUEsUUFDQSxRQUFRLE1BQW9CO0FBQzFCLGVBQUssUUFBUSxJQUFJO0FBQUEsUUFDbkI7QUFBQSxRQUNBLFFBQVEsTUFBZ0I7QUFDdEIsZUFBSyxRQUFRLElBQUk7QUFBQSxRQUNuQjtBQUFBLFFBQ0EsWUFBWSxPQUFlO0FBQ3pCLGdCQUFNLE9BQU8sS0FBSyxRQUFRLE1BQU0sS0FBSyxDQUFDLE1BQU0sRUFBRSxVQUFVLEtBQUs7QUFDN0QsY0FBSSxLQUFNLE1BQUssaUJBQWlCLElBQUk7QUFBQSxRQUN0QztBQUFBLFFBQ0Esa0JBQWtCO0FBQ2hCLGVBQUssa0JBQWtCO0FBQ3ZCLGVBQUssZUFBZTtBQUFBLFFBQ3RCO0FBQUEsUUFDQSxnQkFBZ0I7QUFDZCxlQUFLLFlBQVksaUJBQWlCO0FBQUEsUUFDcEM7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFFQSxTQUFPLGlCQUFpQixvQkFBb0IsTUFBTTtBQUNoRCxRQUFJLHdCQUF3QjtBQUFBLEVBQzlCLENBQUM7IiwKICAibmFtZXMiOiBbInJlZCIsICJuaXIiLCAiQ09MX0xBQkVMUyJdCn0K
