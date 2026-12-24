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
  var ConsoleAudio = class {
    audio;
    bgmLoaded = false;
    bgmStarted = false;
    lastPingTime = 0;
    lastShieldTime = 0;
    lastStaticTime = 0;
    lastTickTime = 0;
    lastDecayTime = 0;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.72,
        muteStorageKey: "polar_signal_sculptor_muted",
        defaultSfxMinGapMs: 40
      });
    }
    async preload() {
      try {
        const res = await this.audio.load({
          bgm: "assets/audio/bgm_sonar.mp3"
        });
        this.bgmLoaded = res.loaded.includes("bgm");
      } catch {
        this.bgmLoaded = false;
      }
    }
    unlockAndStartBgm() {
      this.audio.unlock();
      if (this.bgmLoaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 900 });
      }
    }
    toggleMute() {
      const muted = this.audio.toggleMute();
      if (!muted && this.bgmLoaded && !this.bgmStarted) {
        this.unlockAndStartBgm();
      }
      return muted;
    }
    isMuted() {
      return this.audio.isMuted();
    }
    getCtxAndBus() {
      if (this.audio.isMuted()) return null;
      const ctx = this.audio.context;
      const bus = this.audio.sfxGain;
      if (!ctx || !bus || ctx.state !== "running") return null;
      return { ctx, bus };
    }
    /**
     * Subtle sonar radar ping when the sweep arm crosses a target signal.
     */
    playSweepPing(radiusNorm, locked) {
      const nowMs = performance.now();
      if (nowMs - this.lastPingTime < 130) return;
      this.lastPingTime = nowMs;
      const nodes = this.getCtxAndBus();
      if (!nodes) return;
      const { ctx, bus } = nodes;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const baseFreq = locked ? 880 + (1 - radiusNorm) * 320 : 540 + (1 - radiusNorm) * 180;
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.03, t + 0.14);
      gain.gain.setValueAtTime(1e-4, t);
      gain.gain.linearRampToValueAtTime(locked ? 0.14 : 0.075, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(1e-4, t + 0.24);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(t);
      osc.stop(t + 0.26);
    }
    /**
     * Crisp ascending harmonic lock-on chime when a target reaches 100% capture.
     */
    playLockChime(comboCount = 1) {
      const nodes = this.getCtxAndBus();
      if (!nodes) return;
      const { ctx, bus } = nodes;
      const t = ctx.currentTime;
      const pitchBoost = Math.min(comboCount - 1, 4) * 55;
      const freqs = [587.33 + pitchBoost, 880 + pitchBoost, 1174.66 + pitchBoost];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = t + idx * 0.055;
        osc.type = idx === 2 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f, start);
        gain.gain.setValueAtTime(1e-4, start);
        gain.gain.linearRampToValueAtTime(idx === 2 ? 0.16 : 0.13, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(1e-4, start + 0.34);
        osc.connect(gain);
        gain.connect(bus);
        osc.start(start);
        osc.stop(start + 0.36);
      });
    }
    /**
     * Warm resonant shield hum + low-frequency chime confirming clean squall block.
     */
    playShieldBlock() {
      const nowMs = performance.now();
      if (nowMs - this.lastShieldTime < 900) return;
      this.lastShieldTime = nowMs;
      const nodes = this.getCtxAndBus();
      if (!nodes) return;
      const { ctx, bus } = nodes;
      const t = ctx.currentTime;
      const hum = ctx.createOscillator();
      const humGain = ctx.createGain();
      hum.type = "triangle";
      hum.frequency.setValueAtTime(110, t);
      hum.frequency.exponentialRampToValueAtTime(146.83, t + 0.28);
      humGain.gain.setValueAtTime(1e-4, t);
      humGain.gain.linearRampToValueAtTime(0.14, t + 0.04);
      humGain.gain.exponentialRampToValueAtTime(1e-4, t + 0.42);
      hum.connect(humGain);
      humGain.connect(bus);
      hum.start(t);
      hum.stop(t + 0.45);
      const chime = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chime.type = "sine";
      chime.frequency.setValueAtTime(220, t + 0.04);
      chime.frequency.exponentialRampToValueAtTime(329.63, t + 0.16);
      chimeGain.gain.setValueAtTime(1e-4, t + 0.04);
      chimeGain.gain.linearRampToValueAtTime(0.11, t + 0.06);
      chimeGain.gain.exponentialRampToValueAtTime(1e-4, t + 0.46);
      chime.connect(chimeGain);
      chimeGain.connect(bus);
      chime.start(t + 0.04);
      chime.stop(t + 0.48);
    }
    /**
     * Band-passed interference buzz when a squall overlaps the sculpted lobe.
     */
    playInterferenceBuzz() {
      const nowMs = performance.now();
      if (nowMs - this.lastStaticTime < 380) return;
      this.lastStaticTime = nowMs;
      const nodes = this.getCtxAndBus();
      if (!nodes) return;
      const { ctx, bus } = nodes;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(92, t);
      osc.frequency.linearRampToValueAtTime(74, t + 0.16);
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(420, t);
      filter.Q.setValueAtTime(2.5, t);
      gain.gain.setValueAtTime(1e-4, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(1e-4, t + 0.19);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      osc.start(t);
      osc.stop(t + 0.21);
    }
    /**
     * Subtle descending pulse when a signal fades out.
     */
    playSignalLost() {
      const nowMs = performance.now();
      if (nowMs - this.lastDecayTime < 300) return;
      this.lastDecayTime = nowMs;
      const nodes = this.getCtxAndBus();
      if (!nodes) return;
      const { ctx, bus } = nodes;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.28);
      gain.gain.setValueAtTime(1e-4, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(1e-4, t + 0.3);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(t);
      osc.stop(t + 0.32);
    }
    /**
     * Tactile soft tick for slider detents & curve toggles.
     */
    playUiTick(pitch = 680) {
      const nowMs = performance.now();
      if (nowMs - this.lastTickTime < 45) return;
      this.lastTickTime = nowMs;
      const nodes = this.getCtxAndBus();
      if (!nodes) return;
      const { ctx, bus } = nodes;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(pitch, t);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.72, t + 0.035);
      gain.gain.setValueAtTime(1e-4, t);
      gain.gain.linearRampToValueAtTime(0.06, t + 4e-3);
      gain.gain.exponentialRampToValueAtTime(1e-4, t + 0.042);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(t);
      osc.stop(t + 0.045);
    }
    /**
     * Sleek harmonic swell for upgrades and sector completion.
     */
    playUpgradeFanfare(isSectorClear = false) {
      const nodes = this.getCtxAndBus();
      if (!nodes) return;
      const { ctx, bus } = nodes;
      const t = ctx.currentTime;
      const notes = isSectorClear ? [440, 554.37, 659.25, 880] : [440, 659.25, 880];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const st = t + i * 0.065;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, st);
        gain.gain.setValueAtTime(1e-4, st);
        gain.gain.linearRampToValueAtTime(0.13, st + 0.02);
        gain.gain.exponentialRampToValueAtTime(1e-4, st + 0.42);
        osc.connect(gain);
        gain.connect(bus);
        osc.start(st);
        osc.stop(st + 0.45);
      });
    }
    dispose() {
      this.audio.dispose();
    }
  };

  // src/polarMath.ts
  var MAX_RADAR_R = 5;
  var DEG_TO_RAD = Math.PI / 180;
  var RAD_TO_DEG = 180 / Math.PI;
  function normalizeAngleDeg(deg) {
    let d = deg % 360;
    if (d < 0) d += 360;
    return d;
  }
  function normalizeAngleRad(rad) {
    const twoPi = Math.PI * 2;
    let r = rad % twoPi;
    if (r < 0) r += twoPi;
    return r;
  }
  function polarToRect(r, thetaRad) {
    return {
      x: r * Math.cos(thetaRad),
      y: r * Math.sin(thetaRad)
    };
  }
  function evalPolarR(thetaRad, params) {
    const shift = thetaRad - params.theta0Deg * DEG_TO_RAD;
    if (params.mode === "cardioid") {
      return params.a + params.b * Math.cos(shift);
    }
    return params.a * Math.sin(params.n * shift);
  }
  function effectiveLobeRadius(phiRad, params) {
    const rPos = evalPolarR(phiRad, params);
    const rNeg = -evalPolarR(phiRad + Math.PI, params);
    return Math.max(0, rPos, rNeg);
  }
  function isPointInLobe(r, thetaRad, params, tolerance = 0.08) {
    const maxR = effectiveLobeRadius(thetaRad, params);
    return maxR > 0.05 && r <= maxR + tolerance;
  }
  function checkSquallOverlap(squall, params) {
    const cx = squall.r * Math.cos(squall.thetaRad);
    const cy = squall.r * Math.sin(squall.thetaRad);
    if (isPointInLobe(squall.r, squall.thetaRad, params, -0.02)) {
      return true;
    }
    const ringSamples = 10;
    for (let i = 0; i < ringSamples; i++) {
      const a = i / ringSamples * Math.PI * 2;
      const px = cx + Math.cos(a) * squall.radius * 0.92;
      const py = cy + Math.sin(a) * squall.radius * 0.92;
      const pr = Math.hypot(px, py);
      const pt = Math.atan2(py, px);
      if (isPointInLobe(pr, pt, params, -0.02)) {
        return true;
      }
    }
    return false;
  }
  function formatEquation(params) {
    const aStr = params.a.toFixed(1);
    const deg = Math.round(normalizeAngleDeg(params.theta0Deg));
    const angleExpr = deg === 0 ? "\u03B8" : `(\u03B8 \u2212 ${deg}\xB0)`;
    if (params.mode === "cardioid") {
      const bStr = params.b.toFixed(1);
      if (params.b < 0.05) {
        return `r = ${aStr}`;
      }
      return `r = ${aStr} + ${bStr} cos${deg === 0 ? "(\u03B8)" : angleExpr}`;
    }
    return `r = ${aStr} sin(${params.n}${deg === 0 ? "\u03B8" : angleExpr})`;
  }
  function classifyCurve(params) {
    if (params.mode === "cardioid") {
      if (params.b < 0.05) return "CIRCLE";
      const ratio = params.a / params.b;
      if (Math.abs(ratio - 1) <= 0.08) return "CARDIOID";
      if (ratio < 1) return "INNER-LOOP LIMA\xC7ON";
      if (ratio < 2) return "DIMPLED LIMA\xC7ON";
      return "CONVEX LIMA\xC7ON";
    }
    const petals = params.n % 2 === 0 ? params.n * 2 : params.n;
    return `${petals}-PETAL ROSE`;
  }

  // src/radarRenderer.ts
  var RADIAN_LABELS = [
    { deg: 0, label: "0\xB0 / 0" },
    { deg: 30, label: "30\xB0" },
    { deg: 60, label: "60\xB0" },
    { deg: 90, label: "90\xB0 / \u03C0/2" },
    { deg: 120, label: "120\xB0" },
    { deg: 150, label: "150\xB0" },
    { deg: 180, label: "180\xB0 / \u03C0" },
    { deg: 210, label: "210\xB0" },
    { deg: 240, label: "240\xB0" },
    { deg: 270, label: "270\xB0 / 3\u03C0/2" },
    { deg: 300, label: "300\xB0" },
    { deg: 330, label: "330\xB0" }
  ];
  var RadarRenderer = class {
    canvas;
    ctx;
    width = 600;
    height = 600;
    cx = 300;
    cy = 300;
    radiusPx = 240;
    constructor(canvas2) {
      this.canvas = canvas2;
      const ctx = canvas2.getContext("2d");
      if (!ctx) throw new Error("2D Canvas context unavailable");
      this.ctx = ctx;
    }
    resize(cssWidth, cssHeight) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(200, Math.floor(cssWidth));
      this.height = Math.max(200, Math.floor(cssHeight));
      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cx = this.width * 0.5;
      this.cy = this.height * 0.5;
      const margin = Math.max(38, Math.min(this.width, this.height) * 0.11);
      this.radiusPx = Math.max(80, Math.min(this.width, this.height) * 0.5 - margin);
    }
    /**
     * Converts canvas CSS pixel coordinates into polar world coordinates (r, thetaRad, x, y).
     */
    screenToPolar(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const dx = px - this.cx;
      const dy = -(py - this.cy);
      const r = Math.hypot(dx, dy) / this.radiusPx * MAX_RADAR_R;
      let thetaRad = Math.atan2(dy, dx);
      if (thetaRad < 0) thetaRad += Math.PI * 2;
      return {
        r,
        thetaRad,
        x: dx / this.radiusPx * MAX_RADAR_R,
        y: dy / this.radiusPx * MAX_RADAR_R,
        inside: r <= MAX_RADAR_R * 1.08
      };
    }
    worldToScreen(wx, wy) {
      const scale = this.radiusPx / MAX_RADAR_R;
      return {
        sx: this.cx + wx * scale,
        sy: this.cy - wy * scale
      };
    }
    render(sim2, pointer2) {
      const ctx = this.ctx;
      const { width, height, cx, cy, radiusPx } = this;
      ctx.clearRect(0, 0, width, height);
      const bgGrad = ctx.createRadialGradient(cx, cy, radiusPx * 0.05, cx, cy, Math.max(width, height) * 0.72);
      bgGrad.addColorStop(0, "#072227");
      bgGrad.addColorStop(0.55, "#041419");
      bgGrad.addColorStop(1, "#020a0d");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radiusPx + 4, 0, Math.PI * 2);
      const scopeGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radiusPx);
      scopeGrad.addColorStop(0, "rgba(16, 78, 72, 0.24)");
      scopeGrad.addColorStop(0.75, "rgba(7, 36, 42, 0.22)");
      scopeGrad.addColorStop(1, "rgba(3, 18, 22, 0.55)");
      ctx.fillStyle = scopeGrad;
      ctx.fill();
      ctx.strokeStyle = sim2.interferenceFlash > 0.1 ? `rgba(255, 92, 92, ${0.45 + sim2.interferenceFlash * 0.45})` : "rgba(56, 242, 255, 0.34)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      this.drawPolarGrid(sim2);
      this.drawRadarSweep(sim2.sweepAngleRad);
      this.drawSqualls(sim2);
      this.drawSculptedLobe(sim2);
      this.drawTargets(sim2);
      this.drawEffects(sim2);
      if (pointer2.active) {
        this.drawPointerReticle(pointer2);
      }
      if (sim2.sectorBannerTimer > 0 && sim2.screen === "playing") {
        this.drawSectorBanner(sim2.sectorBannerText, Math.min(1, sim2.sectorBannerTimer));
      }
      this.drawBezelCorners();
    }
    drawPolarGrid(sim2) {
      const ctx = this.ctx;
      const { cx, cy, radiusPx } = this;
      const compact = radiusPx < 155;
      ctx.save();
      for (let r = 1; r <= MAX_RADAR_R; r++) {
        const rr = r / MAX_RADAR_R * radiusPx;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.strokeStyle = r === MAX_RADAR_R ? "rgba(52, 245, 168, 0.35)" : "rgba(52, 245, 168, 0.16)";
        ctx.lineWidth = r === MAX_RADAR_R ? 1.5 : 1;
        if (r < MAX_RADAR_R && r % 2 === 1) {
          ctx.setLineDash([4, 4]);
        } else {
          ctx.setLineDash([]);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = `600 ${compact ? 10 : 11}px "SpaceMono", monospace`;
        ctx.fillStyle = "rgba(116, 255, 214, 0.56)";
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        ctx.fillText(`r=${r}`, cx + rr - 5, cy - 3);
      }
      ctx.setLineDash([]);
      for (const item of RADIAN_LABELS) {
        const rad = item.deg * Math.PI / 180;
        const isAxis = item.deg % 90 === 0;
        const ex = cx + Math.cos(rad) * radiusPx;
        const ey = cy - Math.sin(rad) * radiusPx;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = isAxis ? "rgba(56, 242, 255, 0.28)" : "rgba(52, 245, 168, 0.12)";
        ctx.lineWidth = isAxis ? 1.2 : 0.9;
        ctx.stroke();
        if (compact && !isAxis && item.deg % 60 !== 0) continue;
        const labelDist = radiusPx + (compact ? 13 : 16);
        let lx = cx + Math.cos(rad) * labelDist;
        const ly = cy - Math.sin(rad) * labelDist;
        ctx.font = `${isAxis ? "700" : "400"} ${compact ? 10 : 11}px "SpaceMono", monospace`;
        ctx.fillStyle = isAxis ? "rgba(130, 248, 255, 0.85)" : "rgba(100, 232, 196, 0.54)";
        ctx.textBaseline = "middle";
        if (item.deg === 0) {
          ctx.textAlign = "left";
          lx = cx + radiusPx + 8;
        } else if (item.deg === 180) {
          ctx.textAlign = "right";
          lx = cx - radiusPx - 8;
        } else {
          ctx.textAlign = "center";
        }
        ctx.fillText(compact && isAxis ? `${item.deg}\xB0` : item.label, lx, ly);
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fillStyle = sim2.shieldGlow > 0.1 ? "#34f5a8" : "#38f2ff";
      ctx.fill();
      ctx.restore();
    }
    drawRadarSweep(sweepAngleRad) {
      const ctx = this.ctx;
      const { cx, cy, radiusPx } = this;
      ctx.save();
      const trailArc = 0.95;
      const steps = 18;
      for (let i = 0; i < steps; i++) {
        const f0 = i / steps;
        const f1 = (i + 1) / steps;
        const a0 = sweepAngleRad - f0 * trailArc;
        const a1 = sweepAngleRad - f1 * trailArc;
        const alpha = (1 - f0) * (1 - f0) * 0.14;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radiusPx, -a0, -a1, false);
        ctx.closePath();
        ctx.fillStyle = `rgba(52, 245, 168, ${alpha.toFixed(4)})`;
        ctx.fill();
      }
      const sx = cx + Math.cos(sweepAngleRad) * radiusPx;
      const sy = cy - Math.sin(sweepAngleRad) * radiusPx;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(sx, sy);
      ctx.strokeStyle = "rgba(110, 255, 210, 0.82)";
      ctx.lineWidth = 2;
      ctx.shadowColor = "#34f5a8";
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.restore();
    }
    drawSculptedLobe(sim2) {
      const ctx = this.ctx;
      const { cx, cy, radiusPx } = this;
      const scale = radiusPx / MAX_RADAR_R;
      const params = sim2.curve;
      const hasOverlap = sim2.squalls.some((s) => s.overlapping);
      const samples = 360;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const theta = i / samples * Math.PI * 2;
        const r = evalPolarR(theta, params);
        const clampedR = Math.max(-MAX_RADAR_R, Math.min(MAX_RADAR_R, r));
        const px = cx + clampedR * Math.cos(theta) * scale;
        const py = cy - clampedR * Math.sin(theta) * scale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      const fillGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, radiusPx * 0.92);
      if (hasOverlap) {
        fillGrad.addColorStop(0, "rgba(255, 115, 76, 0.24)");
        fillGrad.addColorStop(1, "rgba(255, 82, 82, 0.14)");
      } else if (sim2.shieldGlow > 0.15) {
        fillGrad.addColorStop(0, "rgba(52, 245, 168, 0.30)");
        fillGrad.addColorStop(1, "rgba(56, 242, 255, 0.16)");
      } else {
        fillGrad.addColorStop(0, "rgba(52, 245, 168, 0.22)");
        fillGrad.addColorStop(1, "rgba(56, 242, 255, 0.12)");
      }
      ctx.fillStyle = fillGrad;
      ctx.fill("evenodd");
      ctx.strokeStyle = hasOverlap ? "#ff7a59" : "#38f2ff";
      ctx.lineWidth = 2.6;
      ctx.shadowColor = hasOverlap ? "#ff4d4d" : "#34f5a8";
      ctx.shadowBlur = 14;
      ctx.stroke();
      const aimRad = params.theta0Deg * Math.PI / 180;
      const ax = cx + Math.cos(aimRad) * (radiusPx * 0.96);
      const ay = cy - Math.sin(aimRad) * (radiusPx * 0.96);
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ax, ay);
      ctx.strokeStyle = "rgba(56, 242, 255, 0.32)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(ax, ay, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#38f2ff";
      ctx.fill();
      ctx.restore();
    }
    drawSqualls(sim2) {
      const ctx = this.ctx;
      const scale = this.radiusPx / MAX_RADAR_R;
      for (const s of sim2.squalls) {
        const pos = polarToRect(s.r, s.thetaRad);
        const { sx, sy } = this.worldToScreen(pos.x, pos.y);
        const rPx = s.radius * scale;
        ctx.save();
        const grad = ctx.createRadialGradient(sx, sy, rPx * 0.1, sx, sy, rPx);
        if (s.overlapping) {
          grad.addColorStop(0, "rgba(255, 68, 68, 0.56)");
          grad.addColorStop(0.7, "rgba(255, 118, 48, 0.34)");
          grad.addColorStop(1, "rgba(255, 68, 68, 0.08)");
        } else {
          grad.addColorStop(0, "rgba(255, 92, 64, 0.38)");
          grad.addColorStop(0.72, "rgba(235, 86, 48, 0.22)");
          grad.addColorStop(1, "rgba(255, 92, 64, 0.04)");
        }
        ctx.beginPath();
        ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx, sy, rPx, sim2.elapsed * 1.4, sim2.elapsed * 1.4 + Math.PI * 2);
        ctx.strokeStyle = s.overlapping ? "#ff4d4d" : "rgba(255, 126, 78, 0.72)";
        ctx.lineWidth = s.overlapping ? 2.4 : 1.5;
        ctx.setLineDash([6, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        const pulseR = rPx * (0.45 + 0.12 * Math.sin(sim2.elapsed * 5 + s.id));
        ctx.beginPath();
        ctx.arc(sx, sy, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255, 165, 90, 0.45)";
        ctx.lineWidth = 1;
        ctx.stroke();
        if (s.shieldPulse > 0.05) {
          ctx.beginPath();
          ctx.arc(sx, sy, rPx + 6, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(52, 245, 168, ${s.shieldPulse * 0.9})`;
          ctx.lineWidth = 2.6;
          ctx.shadowColor = "#34f5a8";
          ctx.shadowBlur = 12;
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        ctx.font = '700 10px "SpaceMono", monospace';
        ctx.fillStyle = s.overlapping ? "#ffd2d2" : "rgba(255, 178, 138, 0.85)";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(s.overlapping ? "NOISE!" : "SQUALL", sx, sy);
        ctx.restore();
      }
    }
    drawTargets(sim2) {
      const ctx = this.ctx;
      for (const t of sim2.targets) {
        const pos = polarToRect(t.r, t.thetaRad);
        const { sx, sy } = this.worldToScreen(pos.x, pos.y);
        const healthAlpha = Math.max(0.28, t.signalHealth / 100);
        const baseColor = t.isPriority ? "#fbbf24" : "#38f2ff";
        const glowColor = t.locked ? "#34f5a8" : baseColor;
        ctx.save();
        ctx.globalAlpha = healthAlpha;
        if (t.pingFlash > 0.05) {
          const ringR = 11 + (1 - t.pingFlash) * 20;
          ctx.beginPath();
          ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = glowColor;
          ctx.globalAlpha = t.pingFlash * 0.7 * healthAlpha;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.globalAlpha = healthAlpha;
        }
        const healthArc = t.signalHealth / 100 * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 17, -Math.PI / 2, -Math.PI / 2 + healthArc);
        ctx.strokeStyle = t.signalHealth < 35 ? "#ff5c5c" : "rgba(130, 248, 255, 0.35)";
        ctx.lineWidth = 2;
        ctx.stroke();
        if (t.lockProgress > 0.5) {
          const lockArc = t.lockProgress / 100 * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(sx, sy, 12.5, -Math.PI / 2, -Math.PI / 2 + lockArc);
          ctx.strokeStyle = t.isPriority ? "#fde047" : "#34f5a8";
          ctx.lineWidth = 3.2;
          ctx.shadowColor = "#34f5a8";
          ctx.shadowBlur = 10;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(sx, sy, t.locked ? 6.5 : 5.5, 0, Math.PI * 2);
        ctx.fillStyle = t.locked ? "#e6fff9" : baseColor;
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = t.locked ? 16 : 9;
        ctx.fill();
        ctx.shadowBlur = 0;
        const deg = Math.round(t.thetaRad * 180 / Math.PI) % 360;
        const tag = `(${t.r.toFixed(1)}, ${deg}\xB0)`;
        ctx.font = '700 10px "SpaceMono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = "rgba(2, 14, 18, 0.82)";
        const tw = ctx.measureText(tag).width + 8;
        ctx.fillRect(sx - tw / 2, sy + 19, tw, 14);
        ctx.fillStyle = t.locked ? "#74ffd6" : t.signalHealth < 35 ? "#ff8a8a" : "#b8f3ff";
        ctx.fillText(tag, sx, sy + 21);
        ctx.restore();
      }
    }
    drawEffects(sim2) {
      const ctx = this.ctx;
      ctx.save();
      for (const p of sim2.particles) {
        const { sx, sy } = this.worldToScreen(p.x, p.y);
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.beginPath();
        ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '700 13px "ChakraPetch", sans-serif';
      for (const ft of sim2.floatingTexts) {
        const { sx, sy } = this.worldToScreen(ft.x, ft.y);
        ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
        ctx.fillStyle = "#021014";
        ctx.fillText(ft.text, sx + 1, sy + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, sx, sy);
      }
      ctx.restore();
    }
    drawPointerReticle(pointer2) {
      const ctx = this.ctx;
      const { sx, sy } = this.worldToScreen(pointer2.x, pointer2.y);
      ctx.save();
      ctx.strokeStyle = "rgba(56, 242, 255, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx - 8, sy);
      ctx.lineTo(sx + 8, sy);
      ctx.moveTo(sx, sy - 8);
      ctx.lineTo(sx, sy + 8);
      ctx.stroke();
      const text = `POLAR (${pointer2.r.toFixed(1)}, ${Math.round(pointer2.thetaDeg)}\xB0)  \u2194  RECT (${pointer2.x.toFixed(1)}, ${pointer2.y.toFixed(1)})`;
      ctx.font = '400 11px "SpaceMono", monospace';
      const padX = 10;
      const boxW = ctx.measureText(text).width + padX * 2;
      const bx = 14;
      const by = this.height - 32;
      ctx.fillStyle = "rgba(3, 18, 24, 0.84)";
      ctx.strokeStyle = "rgba(56, 242, 255, 0.35)";
      ctx.lineWidth = 1;
      ctx.fillRect(bx, by, boxW, 22);
      ctx.strokeRect(bx, by, boxW, 22);
      ctx.fillStyle = "#8ef9ff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(text, bx + padX, by + 11);
      ctx.restore();
    }
    drawSectorBanner(text, alpha) {
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.font = '700 13px "ChakraPetch", sans-serif';
      const w = ctx.measureText(text).width + 28;
      const x = this.cx - w / 2;
      const y = 16;
      ctx.fillStyle = "rgba(4, 24, 30, 0.9)";
      ctx.strokeStyle = "rgba(52, 245, 168, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.fillRect(x, y, w, 28);
      ctx.strokeRect(x, y, w, 28);
      ctx.fillStyle = "#74ffd6";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, this.cx, y + 14);
      ctx.restore();
    }
    drawBezelCorners() {
      const ctx = this.ctx;
      const { width, height } = this;
      const len = 18;
      const m = 10;
      ctx.save();
      ctx.strokeStyle = "rgba(56, 242, 255, 0.38)";
      ctx.lineWidth = 2;
      const corners = [
        [m, m, 1, 1],
        [width - m, m, -1, 1],
        [m, height - m, 1, -1],
        [width - m, height - m, -1, -1]
      ];
      for (const [x, y, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(x + dx * len, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y + dy * len);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  // src/simulation.ts
  var DEFAULT_RECORDS = {
    highScore: 0,
    bestSector: 1,
    totalLocked: 0
  };
  var PolarSimulation = class {
    screen = "title";
    score = 0;
    highScore = 0;
    bestSector = 1;
    lifetimeLocked = 0;
    stability = 100;
    data = 0;
    sector = 1;
    sectorLocked = 0;
    sectorQuota = 4;
    totalLocked = 0;
    sweepAngleRad = 0;
    elapsed = 0;
    sectorBannerTimer = 0;
    sectorBannerText = "";
    interferenceFlash = 0;
    shieldGlow = 0;
    curve = {
      mode: "cardioid",
      a: 1.8,
      b: 1.5,
      n: 3,
      theta0Deg: 35
    };
    upgrades = {
      amplifier: 1,
      shield: 1,
      optics: 1
    };
    targets = [];
    squalls = [];
    particles = [];
    floatingTexts = [];
    nextEntityId = 1;
    audio;
    onStateChanged;
    constructor(audio2, onStateChanged) {
      this.audio = audio2;
      this.onStateChanged = onStateChanged;
      this.setupTitleDemo();
    }
    async loadRecords() {
      try {
        const raw = await loadState("polar_records", DEFAULT_RECORDS);
        if (raw && typeof raw === "object") {
          this.highScore = Number.isFinite(raw.highScore) ? Math.max(0, Number(raw.highScore)) : 0;
          this.bestSector = Number.isFinite(raw.bestSector) ? Math.max(1, Number(raw.bestSector)) : 1;
          this.lifetimeLocked = Number.isFinite(raw.totalLocked) ? Math.max(0, Number(raw.totalLocked)) : 0;
        }
      } catch {
      }
      this.onStateChanged?.();
    }
    persistRecords() {
      const updated = this.score > this.highScore || this.sector > this.bestSector;
      this.highScore = Math.max(this.highScore, Math.floor(this.score));
      this.bestSector = Math.max(this.bestSector, this.sector);
      if (updated || this.totalLocked > 0) {
        void saveState("polar_records", {
          highScore: this.highScore,
          bestSector: this.bestSector,
          totalLocked: this.lifetimeLocked
        });
      }
    }
    setupTitleDemo() {
      this.targets = [
        this.createTarget(2.8, Math.PI * 0.22, false, 0),
        this.createTarget(3.4, Math.PI * 0.85, true, 0),
        this.createTarget(2.3, Math.PI * 1.48, false, 0)
      ];
      this.squalls = [
        this.createSquall(3.2, Math.PI * 1.15, 0.72, 0.16)
      ];
      this.curve = {
        mode: "cardioid",
        a: 1.9,
        b: 1.6,
        n: 3,
        theta0Deg: 40
      };
    }
    startGame() {
      this.screen = "playing";
      this.score = 0;
      this.stability = 100;
      this.data = 0;
      this.sector = 1;
      this.sectorLocked = 0;
      this.sectorQuota = 4;
      this.totalLocked = 0;
      this.interferenceFlash = 0;
      this.shieldGlow = 0;
      this.particles = [];
      this.floatingTexts = [];
      this.upgrades = {
        amplifier: 1,
        shield: 1,
        optics: 1
      };
      this.curve = {
        mode: "cardioid",
        a: 1.8,
        b: 1.5,
        n: 3,
        theta0Deg: 35
      };
      this.spawnSectorEntities(1);
      this.sectorBannerText = "SECTOR 1 // CALIBRATE LOBE";
      this.sectorBannerTimer = 2.6;
      this.onStateChanged?.();
    }
    pause() {
      if (this.screen === "playing") {
        this.screen = "paused";
        this.onStateChanged?.();
      }
    }
    resume() {
      if (this.screen === "paused") {
        this.screen = "playing";
        this.onStateChanged?.();
      }
    }
    getMaxSliderA() {
      if (this.curve.mode === "cardioid") {
        return 2.6 + (this.upgrades.optics - 1) * 0.4;
      }
      return 3.8 + (this.upgrades.optics - 1) * 0.5;
    }
    getMaxSliderB() {
      return 2.4 + (this.upgrades.optics - 1) * 0.4;
    }
    getMaxRoseN() {
      return 3 + this.upgrades.optics;
    }
    setCurveMode(mode) {
      if (this.curve.mode === mode) return;
      this.curve.mode = mode;
      if (mode === "rose") {
        this.curve.a = Math.min(this.getMaxSliderA(), Math.max(2.6, this.curve.a + 1.2));
        this.curve.n = Math.min(this.getMaxRoseN(), Math.max(2, this.curve.n));
      } else {
        this.curve.a = Math.min(this.getMaxSliderA(), Math.max(1.2, this.curve.a - 0.8));
        this.curve.b = Math.min(this.getMaxSliderB(), Math.max(0.8, this.curve.b));
      }
      this.audio.playUiTick(mode === "rose" ? 780 : 620);
      this.onStateChanged?.();
    }
    setCurveParams(partial, silent = false) {
      if (partial.mode && partial.mode !== this.curve.mode) {
        this.curve.mode = partial.mode;
      }
      if (typeof partial.a === "number" && Number.isFinite(partial.a)) {
        const minA = this.curve.mode === "rose" ? 1 : 0.4;
        this.curve.a = Math.max(minA, Math.min(this.getMaxSliderA(), partial.a));
      }
      if (typeof partial.b === "number" && Number.isFinite(partial.b)) {
        this.curve.b = Math.max(0, Math.min(this.getMaxSliderB(), partial.b));
      }
      if (typeof partial.n === "number" && Number.isFinite(partial.n)) {
        this.curve.n = Math.max(2, Math.min(this.getMaxRoseN(), Math.round(partial.n)));
      }
      if (typeof partial.theta0Deg === "number" && Number.isFinite(partial.theta0Deg)) {
        this.curve.theta0Deg = normalizeAngleDeg(partial.theta0Deg);
      }
      if (!silent) {
        this.audio.playUiTick(660);
      }
      this.onStateChanged?.();
    }
    getUpgradeList() {
      const ampCost = this.upgrades.amplifier >= 4 ? 0 : 40 + (this.upgrades.amplifier - 1) * 35;
      const shieldCost = this.upgrades.shield >= 4 ? 0 : 45 + (this.upgrades.shield - 1) * 35;
      const opticsCost = this.upgrades.optics >= 3 ? 0 : 55 + (this.upgrades.optics - 1) * 50;
      const repairCost = 35;
      return [
        {
          key: "amplifier",
          label: "AMP LOCK",
          desc: "+25% Lock / -15% Decay",
          level: this.upgrades.amplifier,
          maxLevel: 4,
          cost: ampCost,
          canAfford: this.upgrades.amplifier < 4 && this.data >= ampCost,
          isMax: this.upgrades.amplifier >= 4
        },
        {
          key: "shield",
          label: "NULL SHIELD",
          desc: "-20% Noise / +35% Block",
          level: this.upgrades.shield,
          maxLevel: 4,
          cost: shieldCost,
          canAfford: this.upgrades.shield < 4 && this.data >= shieldCost,
          isMax: this.upgrades.shield >= 4
        },
        {
          key: "optics",
          label: "WIDE OPTICS",
          desc: "+Range & Higher Rose n",
          level: this.upgrades.optics,
          maxLevel: 3,
          cost: opticsCost,
          canAfford: this.upgrades.optics < 3 && this.data >= opticsCost,
          isMax: this.upgrades.optics >= 3
        },
        {
          key: "repair",
          label: "STABILIZE",
          desc: "+25% Array Stability",
          level: Math.round(this.stability),
          maxLevel: 100,
          cost: repairCost,
          canAfford: this.stability < 99 && this.data >= repairCost,
          isMax: this.stability >= 99
        }
      ];
    }
    buyUpgrade(key) {
      if (this.screen !== "playing") return false;
      const item = this.getUpgradeList().find((u) => u.key === key);
      if (!item || !item.canAfford || item.isMax) return false;
      this.data -= item.cost;
      if (key === "amplifier") {
        this.upgrades.amplifier++;
        this.spawnFloatingText(0, 0.8, "AMP UPGRADED", "#38f2ff");
      } else if (key === "shield") {
        this.upgrades.shield++;
        this.spawnFloatingText(0, 0.8, "SHIELD UPGRADED", "#34f5a8");
      } else if (key === "optics") {
        this.upgrades.optics++;
        this.spawnFloatingText(0, 0.8, "OPTICS EXPANDED", "#fbbf24");
      } else if (key === "repair") {
        this.stability = Math.min(100, this.stability + 25);
        this.spawnFloatingText(0, 0.8, "+25% STABILITY", "#34f5a8");
      }
      this.audio.playUpgradeFanfare(false);
      this.onStateChanged?.();
      return true;
    }
    createTarget(r, thetaRad, isPriority, driftSpeed) {
      return {
        id: this.nextEntityId++,
        r: Math.max(0.8, Math.min(4.4, r)),
        thetaRad: normalizeAngleRad(thetaRad),
        lockProgress: 0,
        signalHealth: 100,
        locked: false,
        pingFlash: 0.6,
        age: 0,
        driftSpeed,
        isPriority
      };
    }
    createSquall(r, thetaRad, radius, angularVel) {
      return {
        id: this.nextEntityId++,
        r,
        thetaRad: normalizeAngleRad(thetaRad),
        radius,
        angularVel,
        radialBase: r,
        radialAmp: 0.25 + (this.sector > 2 ? 0.15 : 0),
        radialFreq: 0.35 + Math.random() * 0.2,
        phase: Math.random() * Math.PI * 2,
        overlapping: false,
        blockedTime: 0,
        shieldPulse: 0
      };
    }
    spawnSectorEntities(sector) {
      this.targets = [];
      this.squalls = [];
      this.sectorLocked = 0;
      this.sectorQuota = 3 + sector;
      const targetCount = Math.min(3, 1 + Math.floor((sector + 1) / 2));
      const squallCount = Math.min(3, 1 + Math.floor(sector / 2));
      if (sector === 1) {
        this.targets.push(this.createTarget(2.6, 0.72, false, 0));
        this.targets.push(this.createTarget(2.1, 0.25, false, 0));
        this.squalls.push(this.createSquall(3.2, Math.PI * 1.18, 0.72, 0.14));
        return;
      }
      const baseAngle = Math.random() * Math.PI * 2;
      const useRoseLayout = sector % 2 === 0;
      const petalStep = Math.PI * 2 / (sector === 2 ? 3 : 4);
      for (let i = 0; i < targetCount; i++) {
        const ang = useRoseLayout ? baseAngle + i * petalStep + (Math.random() - 0.5) * 0.14 : baseAngle + (i - 0.5) * 0.85 + (Math.random() - 0.5) * 0.3;
        const r = 1.6 + Math.random() * Math.min(2.3, 1.5 + this.upgrades.optics * 0.35);
        const drift = sector >= 3 ? (Math.random() < 0.5 ? 1 : -1) * (0.04 + sector * 0.012) : 0;
        this.targets.push(this.createTarget(r, ang, i === targetCount - 1 && sector >= 2, drift));
      }
      for (let i = 0; i < squallCount; i++) {
        const ang = baseAngle + Math.PI + i * (Math.PI * 1.3 / squallCount);
        const r = 2.1 + i % 2 * 1.15;
        const dir = i % 2 === 0 ? 1 : -1;
        const speed = dir * (0.14 + Math.min(0.24, sector * 0.03));
        const size = Math.min(0.92, 0.68 + sector * 0.03);
        this.squalls.push(this.createSquall(r, ang, size, speed));
      }
    }
    spawnReplacementTarget() {
      const maxR = Math.min(4.3, 2.8 + this.upgrades.optics * 0.45);
      let bestAngle = Math.random() * Math.PI * 2;
      let bestR = 1.5 + Math.random() * (maxR - 1.5);
      for (let attempt = 0; attempt < 12; attempt++) {
        const candAng = Math.random() * Math.PI * 2;
        const candR = 1.3 + Math.random() * (maxR - 1.3);
        const cp = polarToRect(candR, candAng);
        let tooClose = false;
        for (const t of this.targets) {
          const tp = polarToRect(t.r, t.thetaRad);
          if (Math.hypot(cp.x - tp.x, cp.y - tp.y) < 1.35) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) {
          for (const s of this.squalls) {
            const sp = polarToRect(s.r, s.thetaRad);
            if (Math.hypot(cp.x - sp.x, cp.y - sp.y) < s.radius + 0.85) {
              tooClose = true;
              break;
            }
          }
        }
        if (!tooClose) {
          bestAngle = candAng;
          bestR = candR;
          break;
        }
      }
      const drift = this.sector >= 3 ? (Math.random() < 0.5 ? 1 : -1) * (0.04 + this.sector * 0.01) : 0;
      const isPriority = Math.random() < 0.28 + this.sector * 0.04;
      this.targets.push(this.createTarget(bestR, bestAngle, isPriority, drift));
    }
    spawnCaptureBurst(r, thetaRad, color) {
      const { x, y } = polarToRect(r, thetaRad);
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2 + Math.random() * 0.25;
        const spd = 0.7 + Math.random() * 1.9;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          color,
          size: 2.2 + Math.random() * 2.4,
          life: 0.65 + Math.random() * 0.35,
          maxLife: 1
        });
      }
    }
    spawnFloatingText(x, y, text, color) {
      this.floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 1.35,
        maxLife: 1.35
      });
    }
    step(dtRaw) {
      const dt = Math.max(0, Math.min(dtRaw, 0.1));
      this.elapsed += dt;
      const prevSweep = this.sweepAngleRad;
      const sweepSpeed = this.screen === "playing" ? 1.55 : 0.95;
      this.sweepAngleRad = normalizeAngleRad(this.sweepAngleRad + sweepSpeed * dt);
      if (this.screen === "title") {
        this.curve.theta0Deg = normalizeAngleDeg(this.curve.theta0Deg + 14 * dt);
        this.curve.a = 1.8 + Math.sin(this.elapsed * 0.7) * 0.35;
        for (const s of this.squalls) {
          s.thetaRad = normalizeAngleRad(s.thetaRad + s.angularVel * dt);
          s.overlapping = checkSquallOverlap(s, this.curve);
        }
        for (const t of this.targets) {
          t.locked = isPointInLobe(t.r, t.thetaRad, this.curve);
          if (this.didSweepCross(prevSweep, this.sweepAngleRad, t.thetaRad)) {
            t.pingFlash = 1;
          } else {
            t.pingFlash = Math.max(0, t.pingFlash - dt * 1.4);
          }
        }
        return;
      }
      if (this.screen !== "playing") {
        return;
      }
      if (this.sectorBannerTimer > 0) {
        this.sectorBannerTimer = Math.max(0, this.sectorBannerTimer - dt);
      }
      this.interferenceFlash = Math.max(0, this.interferenceFlash - dt * 2.2);
      this.shieldGlow = Math.max(0, this.shieldGlow - dt * 1.6);
      let overlappingCount = 0;
      for (const s of this.squalls) {
        s.thetaRad = normalizeAngleRad(s.thetaRad + s.angularVel * dt);
        s.r = Math.max(
          1.1,
          Math.min(4.4, s.radialBase + Math.sin(this.elapsed * s.radialFreq + s.phase) * s.radialAmp)
        );
        s.overlapping = checkSquallOverlap(s, this.curve);
        s.shieldPulse = Math.max(0, s.shieldPulse - dt * 1.2);
        if (s.overlapping) {
          overlappingCount++;
          s.blockedTime = Math.max(0, s.blockedTime - dt * 2);
        } else {
          s.blockedTime += dt;
        }
      }
      if (overlappingCount > 0) {
        const shieldReduction = 1 - (this.upgrades.shield - 1) * 0.2;
        const drain = overlappingCount * 7.8 * shieldReduction * dt;
        this.stability = Math.max(0, this.stability - drain);
        this.interferenceFlash = Math.min(1, this.interferenceFlash + dt * 4.5);
        this.audio.playInterferenceBuzz();
      }
      let activeLocks = 0;
      for (const t of this.targets) {
        t.age += dt;
        if (t.driftSpeed !== 0) {
          t.thetaRad = normalizeAngleRad(t.thetaRad + t.driftSpeed * dt);
        }
        t.locked = isPointInLobe(t.r, t.thetaRad, this.curve);
        if (t.locked) activeLocks++;
        if (this.didSweepCross(prevSweep, this.sweepAngleRad, t.thetaRad)) {
          t.pingFlash = 1;
          this.audio.playSweepPing(t.r / MAX_RADAR_R, t.locked);
        } else {
          t.pingFlash = Math.max(0, t.pingFlash - dt * 1.6);
        }
      }
      for (const s of this.squalls) {
        if (!s.overlapping && s.blockedTime >= 3.2 && (activeLocks > 0 || s.r <= 3.8)) {
          s.blockedTime = 0;
          s.shieldPulse = 1;
          this.shieldGlow = 1;
          const shieldBonus = Math.round(5 * (1 + (this.upgrades.shield - 1) * 0.35));
          this.data += shieldBonus;
          this.score += 35 + this.sector * 10;
          this.stability = Math.min(100, this.stability + 1.5);
          const pos = polarToRect(s.r, s.thetaRad);
          this.spawnFloatingText(pos.x, pos.y + 0.35, `SHIELD +${shieldBonus} DATA`, "#34f5a8");
          this.audio.playShieldBlock();
        }
      }
      const ampLockMult = 1 + (this.upgrades.amplifier - 1) * 0.25;
      const ampDecayMult = 1 - (this.upgrades.amplifier - 1) * 0.15;
      const multiLockBonus = activeLocks >= 2 ? 1.22 : 1;
      const interferencePenalty = overlappingCount > 0 ? 0.45 : 1;
      const capturedIds = /* @__PURE__ */ new Set();
      const lostIds = /* @__PURE__ */ new Set();
      for (const t of this.targets) {
        if (t.locked) {
          const rate = (t.isPriority ? 21 : 25) * ampLockMult * multiLockBonus * interferencePenalty;
          t.lockProgress = Math.min(100, t.lockProgress + rate * dt);
          t.signalHealth = Math.min(100, t.signalHealth + 24 * dt);
          if (t.lockProgress >= 100) {
            capturedIds.add(t.id);
          }
        } else {
          const baseDecay = (4.6 + Math.min(3.5, (this.sector - 1) * 0.65)) * ampDecayMult;
          t.signalHealth = Math.max(0, t.signalHealth - baseDecay * dt);
          t.lockProgress = Math.max(0, t.lockProgress - 6.5 * dt);
          if (t.signalHealth <= 0) {
            lostIds.add(t.id);
          }
        }
      }
      if (capturedIds.size > 0) {
        for (const t of this.targets) {
          if (!capturedIds.has(t.id)) continue;
          const baseData = t.isPriority ? 35 : 22;
          const bonusData = activeLocks >= 2 ? 8 : 0;
          const gainedData = baseData + bonusData + (this.sector - 1) * 3;
          const gainedScore = (t.isPriority ? 180 : 120) * (activeLocks >= 2 ? 1.5 : 1) + this.sector * 30;
          this.data += gainedData;
          this.score += Math.round(gainedScore);
          this.sectorLocked++;
          this.totalLocked++;
          this.lifetimeLocked++;
          this.stability = Math.min(100, this.stability + 4);
          const color = t.isPriority ? "#fbbf24" : "#38f2ff";
          const pos = polarToRect(t.r, t.thetaRad);
          this.spawnCaptureBurst(t.r, t.thetaRad, color);
          this.spawnFloatingText(pos.x, pos.y + 0.25, `+${gainedData} DATA`, color);
          this.audio.playLockChime(activeLocks);
        }
        this.targets = this.targets.filter((t) => !capturedIds.has(t.id));
        this.persistRecords();
        if (this.sectorLocked >= this.sectorQuota) {
          this.advanceSector();
        } else {
          const desiredTargets = Math.min(3, 1 + Math.floor((this.sector + 1) / 2));
          while (this.targets.length < desiredTargets) {
            this.spawnReplacementTarget();
          }
        }
      }
      if (lostIds.size > 0) {
        for (const t of this.targets) {
          if (!lostIds.has(t.id)) continue;
          this.stability = Math.max(0, this.stability - 12);
          const pos = polarToRect(t.r, t.thetaRad);
          this.spawnFloatingText(pos.x, pos.y + 0.2, "SIGNAL FADED -12%", "#ff5c5c");
          this.audio.playSignalLost();
        }
        this.targets = this.targets.filter((t) => !lostIds.has(t.id));
        const desiredTargets = Math.min(3, 1 + Math.floor((this.sector + 1) / 2));
        while (this.targets.length < desiredTargets) {
          this.spawnReplacementTarget();
        }
      }
      for (const p of this.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
      }
      this.particles = this.particles.filter((p) => p.life > 0);
      for (const ft of this.floatingTexts) {
        ft.y += 0.48 * dt;
        ft.life -= dt;
      }
      this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
      if (this.stability <= 0) {
        this.stability = 0;
        this.screen = "gameover";
        this.persistRecords();
        this.audio.playSignalLost();
        this.onStateChanged?.();
      }
    }
    advanceSector() {
      const clearBonusData = 25 + this.sector * 5;
      this.data += clearBonusData;
      this.score += 250 * this.sector;
      this.stability = Math.min(100, this.stability + 15);
      this.sector++;
      this.spawnSectorEntities(this.sector);
      this.sectorBannerText = `SECTOR ${this.sector} // ${this.sector % 2 === 0 ? "MULTI-PETAL RECOMMENDED" : "NEW SIGNAL ARRAY"}`;
      this.sectorBannerTimer = 3;
      this.spawnFloatingText(0, 0.3, `SECTOR CLEAR +${clearBonusData} DATA`, "#34f5a8");
      this.audio.playUpgradeFanfare(true);
      this.persistRecords();
      this.onStateChanged?.();
    }
    didSweepCross(prevRad, nextRad, targetRad) {
      if (nextRad >= prevRad) {
        return targetRad >= prevRad && targetRad < nextRad;
      }
      return targetRad >= prevRad || targetRad < nextRad;
    }
    getSnapshot() {
      const activeLocks = this.targets.filter((t) => t.locked).length;
      const overlappingSqualls = this.squalls.filter((s) => s.overlapping).length;
      const blockedSqualls = this.squalls.length - overlappingSqualls;
      return {
        screen: this.screen,
        score: Math.floor(this.score),
        highScore: Math.max(this.highScore, Math.floor(this.score)),
        lives: Math.max(0, Math.ceil(this.stability / 20)),
        stability: Math.round(this.stability),
        data: this.data,
        sector: this.sector,
        sectorLocked: this.sectorLocked,
        sectorQuota: this.sectorQuota,
        totalLocked: this.totalLocked,
        activeLocks,
        overlappingSqualls,
        blockedSqualls,
        sweepAngleRad: this.sweepAngleRad,
        curve: { ...this.curve },
        upgrades: { ...this.upgrades },
        player: {
          mode: this.curve.mode,
          a: this.curve.a,
          b: this.curve.b,
          n: this.curve.n,
          theta0Deg: this.curve.theta0Deg
        }
      };
    }
  };

  // src/main.ts
  function mustEl(id) {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing DOM element: #${id}`);
    return el;
  }
  var canvas = mustEl("radar-canvas");
  var radarStage = mustEl("radar-stage");
  var radarHint = mustEl("radar-hint");
  var hudSector = mustEl("hud-sector");
  var hudScore = mustEl("hud-score");
  var hudData = mustEl("hud-data");
  var hudStability = mustEl("hud-stability");
  var stabilityFill = mustEl("stability-fill");
  var curveClassEl = mustEl("curve-class");
  var signalStatusEl = mustEl("signal-status");
  var equationReadoutEl = mustEl("equation-readout");
  var btnCardioid = mustEl("mode-cardioid");
  var btnRose = mustEl("mode-rose");
  var btnMute = mustEl("btn-mute");
  var btnPause = mustEl("btn-pause");
  var labelA = mustEl("label-a");
  var valA = mustEl("val-a");
  var sliderA = mustEl("slider-a");
  var labelBN = mustEl("label-bn");
  var valBN = mustEl("val-bn");
  var sliderBN = mustEl("slider-bn");
  var valTheta = mustEl("val-theta");
  var sliderTheta = mustEl("slider-theta");
  var upgradeGrid = mustEl("upgrade-grid");
  var overlayTitle = mustEl("overlay-title");
  var overlayPause = mustEl("overlay-pause");
  var overlayGameOver = mustEl("overlay-gameover");
  var btnStart = mustEl("btn-start");
  var btnResume = mustEl("btn-resume");
  var btnRestartPause = mustEl("btn-restart-pause");
  var btnRetry = mustEl("btn-retry");
  var goScore = mustEl("go-score");
  var goBest = mustEl("go-best");
  var goSector = mustEl("go-sector");
  var audio = new ConsoleAudio();
  var renderer = new RadarRenderer(canvas);
  var sim = new PolarSimulation(audio, () => syncAllUI());
  var pointer = {
    active: false,
    r: 0,
    thetaDeg: 0,
    x: 0,
    y: 0
  };
  var draggingRadar = false;
  var pressedKeys = /* @__PURE__ */ new Set();
  var prevGamepadToggle = false;
  var lastUiUpgradeHash = "";
  if (window.matchMedia?.("(pointer: coarse)").matches) {
    radarHint.textContent = "DRAG RADAR TO AIM \u03B8\u2080 \xB7 USE SLIDERS TO SCULPT";
  }
  function updateMuteButton() {
    btnMute.textContent = audio.isMuted() ? "SFX OFF" : "SFX ON";
  }
  function syncSlidersFromSim() {
    const c = sim.curve;
    const maxA = sim.getMaxSliderA();
    const minA = c.mode === "rose" ? 1 : 0.4;
    sliderA.min = minA.toFixed(1);
    sliderA.max = maxA.toFixed(1);
    sliderA.step = "0.1";
    sliderA.value = c.a.toFixed(1);
    labelA.textContent = c.mode === "cardioid" ? "Base Radius (a)" : "Petal Amplitude (a)";
    valA.textContent = c.a.toFixed(1);
    if (c.mode === "cardioid") {
      sliderBN.min = "0";
      sliderBN.max = sim.getMaxSliderB().toFixed(1);
      sliderBN.step = "0.1";
      sliderBN.value = c.b.toFixed(1);
      labelBN.textContent = "Cosine Lobe (b)";
      valBN.textContent = c.b.toFixed(1);
    } else {
      sliderBN.min = "2";
      sliderBN.max = String(sim.getMaxRoseN());
      sliderBN.step = "1";
      sliderBN.value = String(c.n);
      labelBN.textContent = "Petal Freq (n)";
      valBN.textContent = String(c.n);
    }
    const deg = Math.round(normalizeAngleDeg(c.theta0Deg));
    sliderTheta.value = String(deg);
    valTheta.textContent = `${deg}\xB0`;
    btnCardioid.classList.toggle("active", c.mode === "cardioid");
    btnRose.classList.toggle("active", c.mode === "rose");
    equationReadoutEl.textContent = formatEquation(c);
    curveClassEl.textContent = classifyCurve(c);
  }
  function renderUpgradeButtons() {
    const list = sim.getUpgradeList();
    const hash = list.map((u) => `${u.key}:${u.level}:${u.cost}:${u.canAfford}:${u.isMax}`).join("|");
    if (hash === lastUiUpgradeHash) return;
    lastUiUpgradeHash = hash;
    upgradeGrid.innerHTML = "";
    for (const item of list) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `upgrade-btn${item.canAfford ? " affordable" : ""}`;
      btn.disabled = !item.canAfford || item.isMax || sim.screen !== "playing";
      btn.dataset.upgrade = item.key;
      const lvTag = item.key === "repair" ? item.isMax ? "FULL" : `${item.cost}D` : item.isMax ? "MAX" : `${item.cost}D`;
      const subLabel = item.key === "repair" ? item.label : `${item.label} L${item.level}`;
      btn.innerHTML = `
      <div class="upg-top">
        <span>${subLabel}</span>
        <span class="upg-cost">${lvTag}</span>
      </div>
      <div class="upg-desc">${item.desc}</div>
    `;
      btn.addEventListener("click", () => {
        audio.unlockAndStartBgm();
        sim.buyUpgrade(item.key);
      });
      upgradeGrid.appendChild(btn);
    }
  }
  function syncDynamicHud() {
    const snap = sim.getSnapshot();
    hudSector.textContent = `SEC ${snap.sector} \xB7 ${snap.sectorLocked}/${snap.sectorQuota}`;
    hudScore.textContent = String(snap.score);
    hudData.textContent = String(snap.data);
    hudStability.textContent = `${snap.stability}%`;
    stabilityFill.style.width = `${snap.stability}%`;
    stabilityFill.classList.toggle("warn", snap.stability <= 35 || snap.overlappingSqualls > 0);
    if (snap.overlappingSqualls > 0) {
      signalStatusEl.textContent = "NOISE OVERLAP!";
      signalStatusEl.className = "danger";
    } else if (snap.activeLocks > 0) {
      signalStatusEl.textContent = snap.activeLocks >= 2 ? `MULTI-LOCK \xD7${snap.activeLocks}` : "LOCKING TARGET";
      signalStatusEl.className = "locked";
    } else {
      signalStatusEl.textContent = "SCANNING";
      signalStatusEl.className = "";
    }
    renderUpgradeButtons();
  }
  function syncOverlays() {
    document.body.classList.toggle("screen-title", sim.screen === "title");
    overlayTitle.classList.toggle("hidden", sim.screen !== "title");
    overlayPause.classList.toggle("hidden", sim.screen !== "paused");
    overlayGameOver.classList.toggle("hidden", sim.screen !== "gameover");
    if (sim.screen === "gameover") {
      const snap = sim.getSnapshot();
      goScore.textContent = String(snap.score);
      goBest.textContent = String(snap.highScore);
      goSector.textContent = String(snap.sector);
    }
  }
  function syncAllUI() {
    syncSlidersFromSim();
    syncDynamicHud();
    syncOverlays();
    updateMuteButton();
  }
  function handleResize() {
    const rect = radarStage.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      renderer.resize(rect.width, rect.height);
    }
  }
  window.addEventListener("resize", handleResize);
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => handleResize());
    ro.observe(radarStage);
  }
  function launchConsole() {
    audio.unlockAndStartBgm();
    sim.startGame();
    syncAllUI();
  }
  btnStart.addEventListener("click", launchConsole);
  btnRetry.addEventListener("click", launchConsole);
  btnResume.addEventListener("click", () => {
    audio.unlockAndStartBgm();
    sim.resume();
  });
  btnRestartPause.addEventListener("click", launchConsole);
  btnMute.addEventListener("click", () => {
    audio.toggleMute();
    updateMuteButton();
  });
  btnPause.addEventListener("click", () => {
    if (sim.screen === "playing") sim.pause();
    else if (sim.screen === "paused") sim.resume();
  });
  btnCardioid.addEventListener("click", () => {
    audio.unlockAndStartBgm();
    sim.setCurveMode("cardioid");
  });
  btnRose.addEventListener("click", () => {
    audio.unlockAndStartBgm();
    sim.setCurveMode("rose");
  });
  sliderA.addEventListener("input", () => {
    audio.unlockAndStartBgm();
    sim.setCurveParams({ a: parseFloat(sliderA.value) }, true);
  });
  sliderBN.addEventListener("input", () => {
    audio.unlockAndStartBgm();
    if (sim.curve.mode === "cardioid") {
      sim.setCurveParams({ b: parseFloat(sliderBN.value) }, true);
    } else {
      sim.setCurveParams({ n: parseInt(sliderBN.value, 10) }, false);
    }
  });
  sliderTheta.addEventListener("input", () => {
    audio.unlockAndStartBgm();
    sim.setCurveParams({ theta0Deg: parseFloat(sliderTheta.value) }, true);
  });
  function updatePointerFromEvent(e) {
    const p = renderer.screenToPolar(e.clientX, e.clientY);
    pointer.active = p.inside;
    pointer.r = p.r;
    pointer.thetaDeg = normalizeAngleDeg(p.thetaRad * RAD_TO_DEG);
    pointer.x = p.x;
    pointer.y = p.y;
    if (draggingRadar && sim.screen === "playing") {
      sim.setCurveParams({ theta0Deg: pointer.thetaDeg }, true);
    }
  }
  canvas.addEventListener("pointerdown", (e) => {
    audio.unlockAndStartBgm();
    if (sim.screen !== "playing") return;
    draggingRadar = true;
    canvas.setPointerCapture(e.pointerId);
    updatePointerFromEvent(e);
  });
  canvas.addEventListener("pointermove", (e) => {
    updatePointerFromEvent(e);
  });
  canvas.addEventListener("pointerup", (e) => {
    draggingRadar = false;
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  });
  canvas.addEventListener("pointerleave", () => {
    if (!draggingRadar) pointer.active = false;
  });
  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (sim.screen === "title" && (code === "Enter" || code === "Space")) {
      e.preventDefault();
      launchConsole();
      return;
    }
    if (sim.screen === "gameover" && (code === "Enter" || code === "Space")) {
      e.preventDefault();
      launchConsole();
      return;
    }
    if (code === "KeyM") {
      audio.toggleMute();
      updateMuteButton();
      return;
    }
    if (code === "KeyP" || code === "Escape") {
      if (sim.screen === "playing") sim.pause();
      else if (sim.screen === "paused") sim.resume();
      return;
    }
    if (sim.screen === "playing" && (code === "Tab" || code === "KeyC")) {
      e.preventDefault();
      sim.setCurveMode(sim.curve.mode === "cardioid" ? "rose" : "cardioid");
      return;
    }
    if (sim.screen === "playing" && sim.curve.mode === "rose") {
      if (code === "KeyQ") {
        sim.setCurveParams({ n: sim.curve.n - 1 });
        return;
      }
      if (code === "KeyE") {
        sim.setCurveParams({ n: sim.curve.n + 1 });
        return;
      }
    }
    pressedKeys.add(code);
  });
  window.addEventListener("keyup", (e) => {
    pressedKeys.delete(e.code);
  });
  function applyContinuousInput(dt) {
    if (sim.screen !== "playing") return;
    let dTheta = 0;
    let dA = 0;
    let dB = 0;
    if (pressedKeys.has("ArrowLeft") || pressedKeys.has("KeyA")) dTheta += 115 * dt;
    if (pressedKeys.has("ArrowRight") || pressedKeys.has("KeyD")) dTheta -= 115 * dt;
    if (pressedKeys.has("ArrowUp") || pressedKeys.has("KeyW")) dA += 1.4 * dt;
    if (pressedKeys.has("ArrowDown") || pressedKeys.has("KeyS")) dA -= 1.4 * dt;
    if (sim.curve.mode === "cardioid") {
      if (pressedKeys.has("KeyE")) dB += 1.4 * dt;
      if (pressedKeys.has("KeyQ")) dB -= 1.4 * dt;
    }
    const pads = navigator.getGamepads?.();
    if (pads) {
      for (const pad of pads) {
        if (!pad) continue;
        const lx = Math.abs(pad.axes[0] || 0) > 0.2 ? pad.axes[0] : 0;
        const ly = Math.abs(pad.axes[1] || 0) > 0.2 ? pad.axes[1] : 0;
        const rx = Math.abs(pad.axes[2] || 0) > 0.2 ? pad.axes[2] : 0;
        dTheta -= lx * 140 * dt;
        dA -= ly * 1.5 * dt;
        if (sim.curve.mode === "cardioid") dB += rx * 1.5 * dt;
        const togglePressed = Boolean(pad.buttons[0]?.pressed || pad.buttons[2]?.pressed);
        if (togglePressed && !prevGamepadToggle) {
          sim.setCurveMode(sim.curve.mode === "cardioid" ? "rose" : "cardioid");
        }
        prevGamepadToggle = togglePressed;
        break;
      }
    }
    if (dTheta !== 0 || dA !== 0 || dB !== 0) {
      sim.setCurveParams(
        {
          theta0Deg: sim.curve.theta0Deg + dTheta,
          a: sim.curve.a + dA,
          b: sim.curve.b + dB
        },
        true
      );
    }
  }
  window.game = {
    get state() {
      return sim.getSnapshot();
    },
    sim(seconds) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        sim.step(dt);
      }
      syncDynamicHud();
      syncSlidersFromSim();
      renderer.render(sim, pointer);
    },
    pause() {
      sim.pause();
    },
    resume() {
      sim.resume();
    },
    startGame() {
      launchConsole();
    },
    setCurveParams(partial) {
      sim.setCurveParams(partial, true);
      renderer.render(sim, pointer);
    }
  };
  var lastFrameMs = performance.now();
  function loop(nowMs) {
    const dt = Math.min(0.05, Math.max(0, (nowMs - lastFrameMs) / 1e3));
    lastFrameMs = nowMs;
    applyContinuousInput(dt);
    sim.step(dt);
    syncDynamicHud();
    if (sim.screen === "title") {
      syncSlidersFromSim();
    }
    renderer.render(sim, pointer);
    requestAnimationFrame(loop);
  }
  async function boot() {
    handleResize();
    syncAllUI();
    await Promise.allSettled([
      document.fonts?.ready ?? Promise.resolve(),
      audio.preload(),
      sim.loadRecords()
    ]);
    handleResize();
    syncAllUI();
    renderer.render(sim, pointer);
    lastFrameMs = performance.now();
    requestAnimationFrame(loop);
  }
  void boot();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvcG9sYXJNYXRoLnRzIiwgIi4uL3NyYy9yYWRhclJlbmRlcmVyLnRzIiwgIi4uL3NyYy9zaW11bGF0aW9uLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmV4cG9ydCBjbGFzcyBDb25zb2xlQXVkaW8ge1xuICBwcml2YXRlIGF1ZGlvOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgYmdtTG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGxhc3RQaW5nVGltZSA9IDA7XG4gIHByaXZhdGUgbGFzdFNoaWVsZFRpbWUgPSAwO1xuICBwcml2YXRlIGxhc3RTdGF0aWNUaW1lID0gMDtcbiAgcHJpdmF0ZSBsYXN0VGlja1RpbWUgPSAwO1xuICBwcml2YXRlIGxhc3REZWNheVRpbWUgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuYXVkaW8gPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAuMzQsXG4gICAgICBzZnhWb2x1bWU6IDAuNzIsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ3BvbGFyX3NpZ25hbF9zY3VscHRvcl9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDQwLFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgcHJlbG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcmVzID0gYXdhaXQgdGhpcy5hdWRpby5sb2FkKHtcbiAgICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL2JnbV9zb25hci5tcDMnLFxuICAgICAgfSk7XG4gICAgICB0aGlzLmJnbUxvYWRlZCA9IHJlcy5sb2FkZWQuaW5jbHVkZXMoJ2JnbScpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgdGhpcy5iZ21Mb2FkZWQgPSBmYWxzZTtcbiAgICB9XG4gIH1cblxuICB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIGlmICh0aGlzLmJnbUxvYWRlZCAmJiAhdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5hdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4zNCwgZmFkZU1zOiA5MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgIGlmICghbXV0ZWQgJiYgdGhpcy5iZ21Mb2FkZWQgJiYgIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIH1cbiAgICByZXR1cm4gbXV0ZWQ7XG4gIH1cblxuICBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0Q3R4QW5kQnVzKCk6IHsgY3R4OiBBdWRpb0NvbnRleHQ7IGJ1czogR2Fpbk5vZGUgfSB8IG51bGwge1xuICAgIGlmICh0aGlzLmF1ZGlvLmlzTXV0ZWQoKSkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5hdWRpby5jb250ZXh0O1xuICAgIGNvbnN0IGJ1cyA9IHRoaXMuYXVkaW8uc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhYnVzIHx8IGN0eC5zdGF0ZSAhPT0gJ3J1bm5pbmcnKSByZXR1cm4gbnVsbDtcbiAgICByZXR1cm4geyBjdHgsIGJ1cyB9O1xuICB9XG5cbiAgLyoqXG4gICAqIFN1YnRsZSBzb25hciByYWRhciBwaW5nIHdoZW4gdGhlIHN3ZWVwIGFybSBjcm9zc2VzIGEgdGFyZ2V0IHNpZ25hbC5cbiAgICovXG4gIHBsYXlTd2VlcFBpbmcocmFkaXVzTm9ybTogbnVtYmVyLCBsb2NrZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBjb25zdCBub3dNcyA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICAgIGlmIChub3dNcyAtIHRoaXMubGFzdFBpbmdUaW1lIDwgMTMwKSByZXR1cm47XG4gICAgdGhpcy5sYXN0UGluZ1RpbWUgPSBub3dNcztcblxuICAgIGNvbnN0IG5vZGVzID0gdGhpcy5nZXRDdHhBbmRCdXMoKTtcbiAgICBpZiAoIW5vZGVzKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIGJ1cyB9ID0gbm9kZXM7XG4gICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgY29uc3QgYmFzZUZyZXEgPSBsb2NrZWQgPyA4ODAgKyAoMSAtIHJhZGl1c05vcm0pICogMzIwIDogNTQwICsgKDEgLSByYWRpdXNOb3JtKSAqIDE4MDtcbiAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGJhc2VGcmVxLCB0KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoYmFzZUZyZXEgKiAxLjAzLCB0ICsgMC4xNCk7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDAxLCB0KTtcbiAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUobG9ja2VkID8gMC4xNCA6IDAuMDc1LCB0ICsgMC4wMSk7XG4gICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDAxLCB0ICsgMC4yNCk7XG5cbiAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3QoYnVzKTtcbiAgICBvc2Muc3RhcnQodCk7XG4gICAgb3NjLnN0b3AodCArIDAuMjYpO1xuICB9XG5cbiAgLyoqXG4gICAqIENyaXNwIGFzY2VuZGluZyBoYXJtb25pYyBsb2NrLW9uIGNoaW1lIHdoZW4gYSB0YXJnZXQgcmVhY2hlcyAxMDAlIGNhcHR1cmUuXG4gICAqL1xuICBwbGF5TG9ja0NoaW1lKGNvbWJvQ291bnQgPSAxKTogdm9pZCB7XG4gICAgY29uc3Qgbm9kZXMgPSB0aGlzLmdldEN0eEFuZEJ1cygpO1xuICAgIGlmICghbm9kZXMpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgYnVzIH0gPSBub2RlcztcbiAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IHBpdGNoQm9vc3QgPSBNYXRoLm1pbihjb21ib0NvdW50IC0gMSwgNCkgKiA1NTtcblxuICAgIGNvbnN0IGZyZXFzID0gWzU4Ny4zMyArIHBpdGNoQm9vc3QsIDg4MCArIHBpdGNoQm9vc3QsIDExNzQuNjYgKyBwaXRjaEJvb3N0XTtcbiAgICBmcmVxcy5mb3JFYWNoKChmLCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHN0YXJ0ID0gdCArIGlkeCAqIDAuMDU1O1xuICAgICAgb3NjLnR5cGUgPSBpZHggPT09IDIgPyAndHJpYW5nbGUnIDogJ3NpbmUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmLCBzdGFydCk7XG5cbiAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMDEsIHN0YXJ0KTtcbiAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZShpZHggPT09IDIgPyAwLjE2IDogMC4xMywgc3RhcnQgKyAwLjAxMik7XG4gICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIHN0YXJ0ICsgMC4zNCk7XG5cbiAgICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJ1cyk7XG4gICAgICBvc2Muc3RhcnQoc3RhcnQpO1xuICAgICAgb3NjLnN0b3Aoc3RhcnQgKyAwLjM2KTtcbiAgICB9KTtcbiAgfVxuXG4gIC8qKlxuICAgKiBXYXJtIHJlc29uYW50IHNoaWVsZCBodW0gKyBsb3ctZnJlcXVlbmN5IGNoaW1lIGNvbmZpcm1pbmcgY2xlYW4gc3F1YWxsIGJsb2NrLlxuICAgKi9cbiAgcGxheVNoaWVsZEJsb2NrKCk6IHZvaWQge1xuICAgIGNvbnN0IG5vd01zID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgaWYgKG5vd01zIC0gdGhpcy5sYXN0U2hpZWxkVGltZSA8IDkwMCkgcmV0dXJuO1xuICAgIHRoaXMubGFzdFNoaWVsZFRpbWUgPSBub3dNcztcblxuICAgIGNvbnN0IG5vZGVzID0gdGhpcy5nZXRDdHhBbmRCdXMoKTtcbiAgICBpZiAoIW5vZGVzKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIGJ1cyB9ID0gbm9kZXM7XG4gICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIC8vIExvdyByZXNvbmFudCBodW1cbiAgICBjb25zdCBodW0gPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGh1bUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIGh1bS50eXBlID0gJ3RyaWFuZ2xlJztcbiAgICBodW0uZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDExMCwgdCk7XG4gICAgaHVtLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDE0Ni44MywgdCArIDAuMjgpO1xuXG4gICAgaHVtR2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAwMSwgdCk7XG4gICAgaHVtR2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMTQsIHQgKyAwLjA0KTtcbiAgICBodW1HYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIHQgKyAwLjQyKTtcblxuICAgIGh1bS5jb25uZWN0KGh1bUdhaW4pO1xuICAgIGh1bUdhaW4uY29ubmVjdChidXMpO1xuICAgIGh1bS5zdGFydCh0KTtcbiAgICBodW0uc3RvcCh0ICsgMC40NSk7XG5cbiAgICAvLyBMb3ctZnJlcXVlbmN5IGNyeXN0YWxsaW5lIGNoaW1lIGZpZnRoXG4gICAgY29uc3QgY2hpbWUgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGNoaW1lR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgY2hpbWUudHlwZSA9ICdzaW5lJztcbiAgICBjaGltZS5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMjIwLCB0ICsgMC4wNCk7XG4gICAgY2hpbWUuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMzI5LjYzLCB0ICsgMC4xNik7XG5cbiAgICBjaGltZUdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMDEsIHQgKyAwLjA0KTtcbiAgICBjaGltZUdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjExLCB0ICsgMC4wNik7XG4gICAgY2hpbWVHYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIHQgKyAwLjQ2KTtcblxuICAgIGNoaW1lLmNvbm5lY3QoY2hpbWVHYWluKTtcbiAgICBjaGltZUdhaW4uY29ubmVjdChidXMpO1xuICAgIGNoaW1lLnN0YXJ0KHQgKyAwLjA0KTtcbiAgICBjaGltZS5zdG9wKHQgKyAwLjQ4KTtcbiAgfVxuXG4gIC8qKlxuICAgKiBCYW5kLXBhc3NlZCBpbnRlcmZlcmVuY2UgYnV6eiB3aGVuIGEgc3F1YWxsIG92ZXJsYXBzIHRoZSBzY3VscHRlZCBsb2JlLlxuICAgKi9cbiAgcGxheUludGVyZmVyZW5jZUJ1enooKTogdm9pZCB7XG4gICAgY29uc3Qgbm93TXMgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICBpZiAobm93TXMgLSB0aGlzLmxhc3RTdGF0aWNUaW1lIDwgMzgwKSByZXR1cm47XG4gICAgdGhpcy5sYXN0U3RhdGljVGltZSA9IG5vd01zO1xuXG4gICAgY29uc3Qgbm9kZXMgPSB0aGlzLmdldEN0eEFuZEJ1cygpO1xuICAgIGlmICghbm9kZXMpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgYnVzIH0gPSBub2RlcztcbiAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBmaWx0ZXIgPSBjdHguY3JlYXRlQmlxdWFkRmlsdGVyKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG5cbiAgICBvc2MudHlwZSA9ICdzYXd0b290aCc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg5MiwgdCk7XG4gICAgb3NjLmZyZXF1ZW5jeS5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSg3NCwgdCArIDAuMTYpO1xuXG4gICAgZmlsdGVyLnR5cGUgPSAnYmFuZHBhc3MnO1xuICAgIGZpbHRlci5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoNDIwLCB0KTtcbiAgICBmaWx0ZXIuUS5zZXRWYWx1ZUF0VGltZSgyLjUsIHQpO1xuXG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAwMSwgdCk7XG4gICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMSwgdCArIDAuMDIpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAwMSwgdCArIDAuMTkpO1xuXG4gICAgb3NjLmNvbm5lY3QoZmlsdGVyKTtcbiAgICBmaWx0ZXIuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3QoYnVzKTtcbiAgICBvc2Muc3RhcnQodCk7XG4gICAgb3NjLnN0b3AodCArIDAuMjEpO1xuICB9XG5cbiAgLyoqXG4gICAqIFN1YnRsZSBkZXNjZW5kaW5nIHB1bHNlIHdoZW4gYSBzaWduYWwgZmFkZXMgb3V0LlxuICAgKi9cbiAgcGxheVNpZ25hbExvc3QoKTogdm9pZCB7XG4gICAgY29uc3Qgbm93TXMgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICBpZiAobm93TXMgLSB0aGlzLmxhc3REZWNheVRpbWUgPCAzMDApIHJldHVybjtcbiAgICB0aGlzLmxhc3REZWNheVRpbWUgPSBub3dNcztcblxuICAgIGNvbnN0IG5vZGVzID0gdGhpcy5nZXRDdHhBbmRCdXMoKTtcbiAgICBpZiAoIW5vZGVzKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIGJ1cyB9ID0gbm9kZXM7XG4gICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMzQwLCB0KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMTQwLCB0ICsgMC4yOCk7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDAxLCB0KTtcbiAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4xNCwgdCArIDAuMDE1KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIHQgKyAwLjMpO1xuXG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KGJ1cyk7XG4gICAgb3NjLnN0YXJ0KHQpO1xuICAgIG9zYy5zdG9wKHQgKyAwLjMyKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBUYWN0aWxlIHNvZnQgdGljayBmb3Igc2xpZGVyIGRldGVudHMgJiBjdXJ2ZSB0b2dnbGVzLlxuICAgKi9cbiAgcGxheVVpVGljayhwaXRjaCA9IDY4MCk6IHZvaWQge1xuICAgIGNvbnN0IG5vd01zID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgaWYgKG5vd01zIC0gdGhpcy5sYXN0VGlja1RpbWUgPCA0NSkgcmV0dXJuO1xuICAgIHRoaXMubGFzdFRpY2tUaW1lID0gbm93TXM7XG5cbiAgICBjb25zdCBub2RlcyA9IHRoaXMuZ2V0Q3R4QW5kQnVzKCk7XG4gICAgaWYgKCFub2RlcykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBidXMgfSA9IG5vZGVzO1xuICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3NpbmUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUocGl0Y2gsIHQpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZShwaXRjaCAqIDAuNzIsIHQgKyAwLjAzNSk7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDAxLCB0KTtcbiAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4wNiwgdCArIDAuMDA0KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIHQgKyAwLjA0Mik7XG5cbiAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3QoYnVzKTtcbiAgICBvc2Muc3RhcnQodCk7XG4gICAgb3NjLnN0b3AodCArIDAuMDQ1KTtcbiAgfVxuXG4gIC8qKlxuICAgKiBTbGVlayBoYXJtb25pYyBzd2VsbCBmb3IgdXBncmFkZXMgYW5kIHNlY3RvciBjb21wbGV0aW9uLlxuICAgKi9cbiAgcGxheVVwZ3JhZGVGYW5mYXJlKGlzU2VjdG9yQ2xlYXIgPSBmYWxzZSk6IHZvaWQge1xuICAgIGNvbnN0IG5vZGVzID0gdGhpcy5nZXRDdHhBbmRCdXMoKTtcbiAgICBpZiAoIW5vZGVzKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIGJ1cyB9ID0gbm9kZXM7XG4gICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIGNvbnN0IG5vdGVzID0gaXNTZWN0b3JDbGVhciA/IFs0NDAsIDU1NC4zNywgNjU5LjI1LCA4ODBdIDogWzQ0MCwgNjU5LjI1LCA4ODBdO1xuICAgIG5vdGVzLmZvckVhY2goKGZyZXEsIGkpID0+IHtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHN0ID0gdCArIGkgKiAwLjA2NTtcbiAgICAgIG9zYy50eXBlID0gJ3RyaWFuZ2xlJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZnJlcSwgc3QpO1xuXG4gICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDAxLCBzdCk7XG4gICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4xMywgc3QgKyAwLjAyKTtcbiAgICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAwMSwgc3QgKyAwLjQyKTtcblxuICAgICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYnVzKTtcbiAgICAgIG9zYy5zdGFydChzdCk7XG4gICAgICBvc2Muc3RvcChzdCArIDAuNDUpO1xuICAgIH0pO1xuICB9XG5cbiAgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLmRpc3Bvc2UoKTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgQ3VydmVQYXJhbXMsIE5vaXNlU3F1YWxsIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBNQVhfUkFEQVJfUiA9IDUuMDtcbmV4cG9ydCBjb25zdCBERUdfVE9fUkFEID0gTWF0aC5QSSAvIDE4MDtcbmV4cG9ydCBjb25zdCBSQURfVE9fREVHID0gMTgwIC8gTWF0aC5QSTtcblxuZXhwb3J0IGZ1bmN0aW9uIG5vcm1hbGl6ZUFuZ2xlRGVnKGRlZzogbnVtYmVyKTogbnVtYmVyIHtcbiAgbGV0IGQgPSBkZWcgJSAzNjA7XG4gIGlmIChkIDwgMCkgZCArPSAzNjA7XG4gIHJldHVybiBkO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplQW5nbGVSYWQocmFkOiBudW1iZXIpOiBudW1iZXIge1xuICBjb25zdCB0d29QaSA9IE1hdGguUEkgKiAyO1xuICBsZXQgciA9IHJhZCAlIHR3b1BpO1xuICBpZiAociA8IDApIHIgKz0gdHdvUGk7XG4gIHJldHVybiByO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcG9sYXJUb1JlY3QocjogbnVtYmVyLCB0aGV0YVJhZDogbnVtYmVyKTogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHtcbiAgcmV0dXJuIHtcbiAgICB4OiByICogTWF0aC5jb3ModGhldGFSYWQpLFxuICAgIHk6IHIgKiBNYXRoLnNpbih0aGV0YVJhZCksXG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZWN0VG9Qb2xhcih4OiBudW1iZXIsIHk6IG51bWJlcik6IHsgcjogbnVtYmVyOyB0aGV0YVJhZDogbnVtYmVyIH0ge1xuICByZXR1cm4ge1xuICAgIHI6IE1hdGguaHlwb3QoeCwgeSksXG4gICAgdGhldGFSYWQ6IG5vcm1hbGl6ZUFuZ2xlUmFkKE1hdGguYXRhbjIoeSwgeCkpLFxuICB9O1xufVxuXG4vKipcbiAqIEV2YWx1YXRlcyB0aGUgc2lnbmVkIHBvbGFyIGVxdWF0aW9uIHIodGhldGEpIGZvciB0aGUgYWN0aXZlIGN1cnZlIG1vZGUuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBldmFsUG9sYXJSKHRoZXRhUmFkOiBudW1iZXIsIHBhcmFtczogQ3VydmVQYXJhbXMpOiBudW1iZXIge1xuICBjb25zdCBzaGlmdCA9IHRoZXRhUmFkIC0gcGFyYW1zLnRoZXRhMERlZyAqIERFR19UT19SQUQ7XG4gIGlmIChwYXJhbXMubW9kZSA9PT0gJ2NhcmRpb2lkJykge1xuICAgIHJldHVybiBwYXJhbXMuYSArIHBhcmFtcy5iICogTWF0aC5jb3Moc2hpZnQpO1xuICB9XG4gIHJldHVybiBwYXJhbXMuYSAqIE1hdGguc2luKHBhcmFtcy5uICogc2hpZnQpO1xufVxuXG4vKipcbiAqIENvbXB1dGVzIHRoZSBlZmZlY3RpdmUgbWF4aW11bSBjb3ZlcmFnZSByYWRpdXMgYWxvbmcgcmF5IGFuZ2xlIGBwaGlSYWRgLFxuICogYWNjb3VudGluZyBmb3Igc3RhbmRhcmQgbmVnYXRpdmUtciBwb2xhciBwbG90dGluZyAociA8IDAgcGxvdHMgYXQgcGhpICsgcGkpLlxuICovXG5leHBvcnQgZnVuY3Rpb24gZWZmZWN0aXZlTG9iZVJhZGl1cyhwaGlSYWQ6IG51bWJlciwgcGFyYW1zOiBDdXJ2ZVBhcmFtcyk6IG51bWJlciB7XG4gIGNvbnN0IHJQb3MgPSBldmFsUG9sYXJSKHBoaVJhZCwgcGFyYW1zKTtcbiAgY29uc3Qgck5lZyA9IC1ldmFsUG9sYXJSKHBoaVJhZCArIE1hdGguUEksIHBhcmFtcyk7XG4gIHJldHVybiBNYXRoLm1heCgwLCByUG9zLCByTmVnKTtcbn1cblxuLyoqXG4gKiBDaGVja3Mgd2hldGhlciBwb2xhciBjb29yZGluYXRlIChyLCB0aGV0YVJhZCkgaXMgZW5jbG9zZWQgaW5zaWRlIHRoZSBzY3VscHRlZCBzZW5zaXRpdml0eSBsb2JlLlxuICovXG5leHBvcnQgZnVuY3Rpb24gaXNQb2ludEluTG9iZShyOiBudW1iZXIsIHRoZXRhUmFkOiBudW1iZXIsIHBhcmFtczogQ3VydmVQYXJhbXMsIHRvbGVyYW5jZSA9IDAuMDgpOiBib29sZWFuIHtcbiAgY29uc3QgbWF4UiA9IGVmZmVjdGl2ZUxvYmVSYWRpdXModGhldGFSYWQsIHBhcmFtcyk7XG4gIHJldHVybiBtYXhSID4gMC4wNSAmJiByIDw9IG1heFIgKyB0b2xlcmFuY2U7XG59XG5cbi8qKlxuICogQ2hlY2tzIHdoZXRoZXIgYSBjaXJjdWxhciBpbnRlcmZlcmVuY2Ugc3F1YWxsIG92ZXJsYXBzIHRoZSBzY3VscHRlZCBzZW5zaXRpdml0eSBsb2JlLlxuICogU2FtcGxlcyBjZW50ZXIgYW5kIHBlcmltZXRlciBwb2ludHMgYXJvdW5kIHRoZSBzcXVhbGwgZGlzYyBmb3IgZmFzdCwgYWNjdXJhdGUgZGV0ZWN0aW9uLlxuICovXG5leHBvcnQgZnVuY3Rpb24gY2hlY2tTcXVhbGxPdmVybGFwKHNxdWFsbDogTm9pc2VTcXVhbGwsIHBhcmFtczogQ3VydmVQYXJhbXMpOiBib29sZWFuIHtcbiAgY29uc3QgY3ggPSBzcXVhbGwuciAqIE1hdGguY29zKHNxdWFsbC50aGV0YVJhZCk7XG4gIGNvbnN0IGN5ID0gc3F1YWxsLnIgKiBNYXRoLnNpbihzcXVhbGwudGhldGFSYWQpO1xuXG4gIC8vIENoZWNrIGNlbnRlciBmaXJzdFxuICBpZiAoaXNQb2ludEluTG9iZShzcXVhbGwuciwgc3F1YWxsLnRoZXRhUmFkLCBwYXJhbXMsIC0wLjAyKSkge1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgLy8gU2FtcGxlIDEwIHBlcmltZXRlciBwb2ludHMgKyA0IG1pZC1yYWRpdXMgcG9pbnRzXG4gIGNvbnN0IHJpbmdTYW1wbGVzID0gMTA7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgcmluZ1NhbXBsZXM7IGkrKykge1xuICAgIGNvbnN0IGEgPSAoaSAvIHJpbmdTYW1wbGVzKSAqIE1hdGguUEkgKiAyO1xuICAgIGNvbnN0IHB4ID0gY3ggKyBNYXRoLmNvcyhhKSAqIHNxdWFsbC5yYWRpdXMgKiAwLjkyO1xuICAgIGNvbnN0IHB5ID0gY3kgKyBNYXRoLnNpbihhKSAqIHNxdWFsbC5yYWRpdXMgKiAwLjkyO1xuICAgIGNvbnN0IHByID0gTWF0aC5oeXBvdChweCwgcHkpO1xuICAgIGNvbnN0IHB0ID0gTWF0aC5hdGFuMihweSwgcHgpO1xuICAgIGlmIChpc1BvaW50SW5Mb2JlKHByLCBwdCwgcGFyYW1zLCAtMC4wMikpIHtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgfVxuXG4gIHJldHVybiBmYWxzZTtcbn1cblxuLyoqXG4gKiBGb3JtYXRzIGEgY2xlYW4gaHVtYW4tcmVhZGFibGUgcG9sYXIgZXF1YXRpb24gc3RyaW5nIGZvciB0aGUgbGl2ZSBjb25zb2xlIEhVRC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdEVxdWF0aW9uKHBhcmFtczogQ3VydmVQYXJhbXMpOiBzdHJpbmcge1xuICBjb25zdCBhU3RyID0gcGFyYW1zLmEudG9GaXhlZCgxKTtcbiAgY29uc3QgZGVnID0gTWF0aC5yb3VuZChub3JtYWxpemVBbmdsZURlZyhwYXJhbXMudGhldGEwRGVnKSk7XG4gIGNvbnN0IGFuZ2xlRXhwciA9IGRlZyA9PT0gMCA/ICdcdTAzQjgnIDogYChcdTAzQjggXHUyMjEyICR7ZGVnfVx1MDBCMClgO1xuXG4gIGlmIChwYXJhbXMubW9kZSA9PT0gJ2NhcmRpb2lkJykge1xuICAgIGNvbnN0IGJTdHIgPSBwYXJhbXMuYi50b0ZpeGVkKDEpO1xuICAgIGlmIChwYXJhbXMuYiA8IDAuMDUpIHtcbiAgICAgIHJldHVybiBgciA9ICR7YVN0cn1gO1xuICAgIH1cbiAgICByZXR1cm4gYHIgPSAke2FTdHJ9ICsgJHtiU3RyfSBjb3Mke2RlZyA9PT0gMCA/ICcoXHUwM0I4KScgOiBhbmdsZUV4cHJ9YDtcbiAgfVxuXG4gIHJldHVybiBgciA9ICR7YVN0cn0gc2luKCR7cGFyYW1zLm59JHtkZWcgPT09IDAgPyAnXHUwM0I4JyA6IGFuZ2xlRXhwcn0pYDtcbn1cblxuLyoqXG4gKiBDbGFzc2lmaWVzIHRoZSBjdXJyZW50IHBvbGFyIGN1cnZlIHVzaW5nIHByZWNhbGN1bHVzIHRlcm1pbm9sb2d5LlxuICovXG5leHBvcnQgZnVuY3Rpb24gY2xhc3NpZnlDdXJ2ZShwYXJhbXM6IEN1cnZlUGFyYW1zKTogc3RyaW5nIHtcbiAgaWYgKHBhcmFtcy5tb2RlID09PSAnY2FyZGlvaWQnKSB7XG4gICAgaWYgKHBhcmFtcy5iIDwgMC4wNSkgcmV0dXJuICdDSVJDTEUnO1xuICAgIGNvbnN0IHJhdGlvID0gcGFyYW1zLmEgLyBwYXJhbXMuYjtcbiAgICBpZiAoTWF0aC5hYnMocmF0aW8gLSAxKSA8PSAwLjA4KSByZXR1cm4gJ0NBUkRJT0lEJztcbiAgICBpZiAocmF0aW8gPCAxKSByZXR1cm4gJ0lOTkVSLUxPT1AgTElNQVx1MDBDN09OJztcbiAgICBpZiAocmF0aW8gPCAyKSByZXR1cm4gJ0RJTVBMRUQgTElNQVx1MDBDN09OJztcbiAgICByZXR1cm4gJ0NPTlZFWCBMSU1BXHUwMEM3T04nO1xuICB9XG4gIGNvbnN0IHBldGFscyA9IHBhcmFtcy5uICUgMiA9PT0gMCA/IHBhcmFtcy5uICogMiA6IHBhcmFtcy5uO1xuICByZXR1cm4gYCR7cGV0YWxzfS1QRVRBTCBST1NFYDtcbn1cbiIsICJpbXBvcnQge1xuICBNQVhfUkFEQVJfUixcbiAgZXZhbFBvbGFyUixcbiAgcG9sYXJUb1JlY3QsXG59IGZyb20gJy4vcG9sYXJNYXRoJztcbmltcG9ydCB0eXBlIHsgUG9sYXJTaW11bGF0aW9uIH0gZnJvbSAnLi9zaW11bGF0aW9uJztcbmltcG9ydCB0eXBlIHsgUG9pbnRlclRlbGVtZXRyeSB9IGZyb20gJy4vdHlwZXMnO1xuXG5jb25zdCBSQURJQU5fTEFCRUxTOiB7IGRlZzogbnVtYmVyOyBsYWJlbDogc3RyaW5nIH1bXSA9IFtcbiAgeyBkZWc6IDAsIGxhYmVsOiAnMFx1MDBCMCAvIDAnIH0sXG4gIHsgZGVnOiAzMCwgbGFiZWw6ICczMFx1MDBCMCcgfSxcbiAgeyBkZWc6IDYwLCBsYWJlbDogJzYwXHUwMEIwJyB9LFxuICB7IGRlZzogOTAsIGxhYmVsOiAnOTBcdTAwQjAgLyBcdTAzQzAvMicgfSxcbiAgeyBkZWc6IDEyMCwgbGFiZWw6ICcxMjBcdTAwQjAnIH0sXG4gIHsgZGVnOiAxNTAsIGxhYmVsOiAnMTUwXHUwMEIwJyB9LFxuICB7IGRlZzogMTgwLCBsYWJlbDogJzE4MFx1MDBCMCAvIFx1MDNDMCcgfSxcbiAgeyBkZWc6IDIxMCwgbGFiZWw6ICcyMTBcdTAwQjAnIH0sXG4gIHsgZGVnOiAyNDAsIGxhYmVsOiAnMjQwXHUwMEIwJyB9LFxuICB7IGRlZzogMjcwLCBsYWJlbDogJzI3MFx1MDBCMCAvIDNcdTAzQzAvMicgfSxcbiAgeyBkZWc6IDMwMCwgbGFiZWw6ICczMDBcdTAwQjAnIH0sXG4gIHsgZGVnOiAzMzAsIGxhYmVsOiAnMzMwXHUwMEIwJyB9LFxuXTtcblxuZXhwb3J0IGNsYXNzIFJhZGFyUmVuZGVyZXIge1xuICBwcml2YXRlIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG4gIHByaXZhdGUgd2lkdGggPSA2MDA7XG4gIHByaXZhdGUgaGVpZ2h0ID0gNjAwO1xuICBwcml2YXRlIGN4ID0gMzAwO1xuICBwcml2YXRlIGN5ID0gMzAwO1xuICBwcml2YXRlIHJhZGl1c1B4ID0gMjQwO1xuXG4gIGNvbnN0cnVjdG9yKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCcyRCBDYW52YXMgY29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgIHRoaXMuY3R4ID0gY3R4O1xuICB9XG5cbiAgcmVzaXplKGNzc1dpZHRoOiBudW1iZXIsIGNzc0hlaWdodDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgdGhpcy53aWR0aCA9IE1hdGgubWF4KDIwMCwgTWF0aC5mbG9vcihjc3NXaWR0aCkpO1xuICAgIHRoaXMuaGVpZ2h0ID0gTWF0aC5tYXgoMjAwLCBNYXRoLmZsb29yKGNzc0hlaWdodCkpO1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5mbG9vcih0aGlzLndpZHRoICogZHByKTtcbiAgICB0aGlzLmNhbnZhcy5oZWlnaHQgPSBNYXRoLmZsb29yKHRoaXMuaGVpZ2h0ICogZHByKTtcbiAgICB0aGlzLmN0eC5zZXRUcmFuc2Zvcm0oZHByLCAwLCAwLCBkcHIsIDAsIDApO1xuXG4gICAgdGhpcy5jeCA9IHRoaXMud2lkdGggKiAwLjU7XG4gICAgdGhpcy5jeSA9IHRoaXMuaGVpZ2h0ICogMC41O1xuICAgIGNvbnN0IG1hcmdpbiA9IE1hdGgubWF4KDM4LCBNYXRoLm1pbih0aGlzLndpZHRoLCB0aGlzLmhlaWdodCkgKiAwLjExKTtcbiAgICB0aGlzLnJhZGl1c1B4ID0gTWF0aC5tYXgoODAsIE1hdGgubWluKHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KSAqIDAuNSAtIG1hcmdpbik7XG4gIH1cblxuICAvKipcbiAgICogQ29udmVydHMgY2FudmFzIENTUyBwaXhlbCBjb29yZGluYXRlcyBpbnRvIHBvbGFyIHdvcmxkIGNvb3JkaW5hdGVzIChyLCB0aGV0YVJhZCwgeCwgeSkuXG4gICAqL1xuICBzY3JlZW5Ub1BvbGFyKGNsaWVudFg6IG51bWJlciwgY2xpZW50WTogbnVtYmVyKTogeyByOiBudW1iZXI7IHRoZXRhUmFkOiBudW1iZXI7IHg6IG51bWJlcjsgeTogbnVtYmVyOyBpbnNpZGU6IGJvb2xlYW4gfSB7XG4gICAgY29uc3QgcmVjdCA9IHRoaXMuY2FudmFzLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IHB4ID0gY2xpZW50WCAtIHJlY3QubGVmdDtcbiAgICBjb25zdCBweSA9IGNsaWVudFkgLSByZWN0LnRvcDtcbiAgICBjb25zdCBkeCA9IHB4IC0gdGhpcy5jeDtcbiAgICBjb25zdCBkeSA9IC0ocHkgLSB0aGlzLmN5KTsgLy8gTWF0aCArWSBpcyB1cFxuICAgIGNvbnN0IHIgPSAoTWF0aC5oeXBvdChkeCwgZHkpIC8gdGhpcy5yYWRpdXNQeCkgKiBNQVhfUkFEQVJfUjtcbiAgICBsZXQgdGhldGFSYWQgPSBNYXRoLmF0YW4yKGR5LCBkeCk7XG4gICAgaWYgKHRoZXRhUmFkIDwgMCkgdGhldGFSYWQgKz0gTWF0aC5QSSAqIDI7XG4gICAgcmV0dXJuIHtcbiAgICAgIHIsXG4gICAgICB0aGV0YVJhZCxcbiAgICAgIHg6IChkeCAvIHRoaXMucmFkaXVzUHgpICogTUFYX1JBREFSX1IsXG4gICAgICB5OiAoZHkgLyB0aGlzLnJhZGl1c1B4KSAqIE1BWF9SQURBUl9SLFxuICAgICAgaW5zaWRlOiByIDw9IE1BWF9SQURBUl9SICogMS4wOCxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSB3b3JsZFRvU2NyZWVuKHd4OiBudW1iZXIsIHd5OiBudW1iZXIpOiB7IHN4OiBudW1iZXI7IHN5OiBudW1iZXIgfSB7XG4gICAgY29uc3Qgc2NhbGUgPSB0aGlzLnJhZGl1c1B4IC8gTUFYX1JBREFSX1I7XG4gICAgcmV0dXJuIHtcbiAgICAgIHN4OiB0aGlzLmN4ICsgd3ggKiBzY2FsZSxcbiAgICAgIHN5OiB0aGlzLmN5IC0gd3kgKiBzY2FsZSxcbiAgICB9O1xuICB9XG5cbiAgcmVuZGVyKHNpbTogUG9sYXJTaW11bGF0aW9uLCBwb2ludGVyOiBQb2ludGVyVGVsZW1ldHJ5KTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgeyB3aWR0aCwgaGVpZ2h0LCBjeCwgY3ksIHJhZGl1c1B4IH0gPSB0aGlzO1xuXG4gICAgLy8gMS4gRGVlcCBvc2NpbGxvc2NvcGUgYmFja2dyb3VuZFxuICAgIGN0eC5jbGVhclJlY3QoMCwgMCwgd2lkdGgsIGhlaWdodCk7XG4gICAgY29uc3QgYmdHcmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KGN4LCBjeSwgcmFkaXVzUHggKiAwLjA1LCBjeCwgY3ksIE1hdGgubWF4KHdpZHRoLCBoZWlnaHQpICogMC43Mik7XG4gICAgYmdHcmFkLmFkZENvbG9yU3RvcCgwLCAnIzA3MjIyNycpO1xuICAgIGJnR3JhZC5hZGRDb2xvclN0b3AoMC41NSwgJyMwNDE0MTknKTtcbiAgICBiZ0dyYWQuYWRkQ29sb3JTdG9wKDEsICcjMDIwYTBkJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGJnR3JhZDtcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgd2lkdGgsIGhlaWdodCk7XG5cbiAgICAvLyBTdWJ0bGUgY2lyY3VsYXIgc2NvcGUgYXBlcnR1cmUgZGlzY1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoY3gsIGN5LCByYWRpdXNQeCArIDQsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjb25zdCBzY29wZUdyYWQgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQoY3gsIGN5LCAwLCBjeCwgY3ksIHJhZGl1c1B4KTtcbiAgICBzY29wZUdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDE2LCA3OCwgNzIsIDAuMjQpJyk7XG4gICAgc2NvcGVHcmFkLmFkZENvbG9yU3RvcCgwLjc1LCAncmdiYSg3LCAzNiwgNDIsIDAuMjIpJyk7XG4gICAgc2NvcGVHcmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSgzLCAxOCwgMjIsIDAuNTUpJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHNjb3BlR3JhZDtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IHNpbS5pbnRlcmZlcmVuY2VGbGFzaCA+IDAuMVxuICAgICAgPyBgcmdiYSgyNTUsIDkyLCA5MiwgJHswLjQ1ICsgc2ltLmludGVyZmVyZW5jZUZsYXNoICogMC40NX0pYFxuICAgICAgOiAncmdiYSg1NiwgMjQyLCAyNTUsIDAuMzQpJztcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIDIuIFBvbGFyIEdyaWQgKGNvbmNlbnRyaWMgcmluZ3MgKyByYWRpYWwgc3Bva2VzICsgZGVncmVlL3JhZGlhbiBsYWJlbHMpXG4gICAgdGhpcy5kcmF3UG9sYXJHcmlkKHNpbSk7XG5cbiAgICAvLyAzLiBSb3RhdGluZyBSYWRhciBTd2VlcCBBcm0gKyBQaG9zcGhvciBGYWRlIENvbmVcbiAgICB0aGlzLmRyYXdSYWRhclN3ZWVwKHNpbS5zd2VlcEFuZ2xlUmFkKTtcblxuICAgIC8vIDQuIEludGVyZmVyZW5jZSBTcXVhbGxzICh1bmRlcm5lYXRoIGxvYmUgc3Ryb2tlIHNvIG92ZXJsYXBzIGFyZSB1bm1pc3Rha2FibGUpXG4gICAgdGhpcy5kcmF3U3F1YWxscyhzaW0pO1xuXG4gICAgLy8gNS4gU2N1bHB0ZWQgUG9sYXIgU2Vuc2l0aXZpdHkgTG9iZVxuICAgIHRoaXMuZHJhd1NjdWxwdGVkTG9iZShzaW0pO1xuXG4gICAgLy8gNi4gVGFyZ2V0IFNpZ25hbCBCZWFjb25zXG4gICAgdGhpcy5kcmF3VGFyZ2V0cyhzaW0pO1xuXG4gICAgLy8gNy4gQ2FwdHVyZSBQYXJ0aWNsZXMgJiBGbG9hdGluZyBEYXRhIFBvcHVwc1xuICAgIHRoaXMuZHJhd0VmZmVjdHMoc2ltKTtcblxuICAgIC8vIDguIFBvaW50ZXIgUG9sYXIgUmV0aWNsZSAmIExpdmUgKHIsIHRoZXRhKSA8LT4gKHgsIHkpIENvb3JkaW5hdGUgVGFnXG4gICAgaWYgKHBvaW50ZXIuYWN0aXZlKSB7XG4gICAgICB0aGlzLmRyYXdQb2ludGVyUmV0aWNsZShwb2ludGVyKTtcbiAgICB9XG5cbiAgICAvLyA5LiBTdWJ0bGUgU2VjdG9yIEJhbm5lciBvbiBSYWRhciBUb3BcbiAgICBpZiAoc2ltLnNlY3RvckJhbm5lclRpbWVyID4gMCAmJiBzaW0uc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgIHRoaXMuZHJhd1NlY3RvckJhbm5lcihzaW0uc2VjdG9yQmFubmVyVGV4dCwgTWF0aC5taW4oMSwgc2ltLnNlY3RvckJhbm5lclRpbWVyKSk7XG4gICAgfVxuXG4gICAgLy8gMTAuIENyaXNwIFNjb3BlIENvcm5lciBCcmFja2V0c1xuICAgIHRoaXMuZHJhd0JlemVsQ29ybmVycygpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UG9sYXJHcmlkKHNpbTogUG9sYXJTaW11bGF0aW9uKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgeyBjeCwgY3ksIHJhZGl1c1B4IH0gPSB0aGlzO1xuICAgIGNvbnN0IGNvbXBhY3QgPSByYWRpdXNQeCA8IDE1NTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgLy8gQ29uY2VudHJpYyByYW5nZSByaW5ncyByID0gMS4uNVxuICAgIGZvciAobGV0IHIgPSAxOyByIDw9IE1BWF9SQURBUl9SOyByKyspIHtcbiAgICAgIGNvbnN0IHJyID0gKHIgLyBNQVhfUkFEQVJfUikgKiByYWRpdXNQeDtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoY3gsIGN5LCByciwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gciA9PT0gTUFYX1JBREFSX1IgPyAncmdiYSg1MiwgMjQ1LCAxNjgsIDAuMzUpJyA6ICdyZ2JhKDUyLCAyNDUsIDE2OCwgMC4xNiknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IHIgPT09IE1BWF9SQURBUl9SID8gMS41IDogMTtcbiAgICAgIGlmIChyIDwgTUFYX1JBREFSX1IgJiYgciAlIDIgPT09IDEpIHtcbiAgICAgICAgY3R4LnNldExpbmVEYXNoKFs0LCA0XSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjdHguc2V0TGluZURhc2goW10pO1xuICAgICAgfVxuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBSaW5nIHJhZGl1cyBsYWJlbCBjbGVhbmx5IGluc2lkZSBlYWNoIHJpbmcgYWxvbmcgK1ggYXhpc1xuICAgICAgY3R4LnNldExpbmVEYXNoKFtdKTtcbiAgICAgIGN0eC5mb250ID0gYDYwMCAke2NvbXBhY3QgPyAxMCA6IDExfXB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTE2LCAyNTUsIDIxNCwgMC41NiknO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdyaWdodCc7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ2JvdHRvbSc7XG4gICAgICBjdHguZmlsbFRleHQoYHI9JHtyfWAsIGN4ICsgcnIgLSA1LCBjeSAtIDMpO1xuICAgIH1cblxuICAgIC8vIEFuZ3VsYXIgcmFkaWFsIGxpbmVzIGV2ZXJ5IDMwIGRlZ3JlZXNcbiAgICBjdHguc2V0TGluZURhc2goW10pO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiBSQURJQU5fTEFCRUxTKSB7XG4gICAgICBjb25zdCByYWQgPSAoaXRlbS5kZWcgKiBNYXRoLlBJKSAvIDE4MDtcbiAgICAgIGNvbnN0IGlzQXhpcyA9IGl0ZW0uZGVnICUgOTAgPT09IDA7XG4gICAgICBjb25zdCBleCA9IGN4ICsgTWF0aC5jb3MocmFkKSAqIHJhZGl1c1B4O1xuICAgICAgY29uc3QgZXkgPSBjeSAtIE1hdGguc2luKHJhZCkgKiByYWRpdXNQeDtcblxuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhjeCwgY3kpO1xuICAgICAgY3R4LmxpbmVUbyhleCwgZXkpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNBeGlzID8gJ3JnYmEoNTYsIDI0MiwgMjU1LCAwLjI4KScgOiAncmdiYSg1MiwgMjQ1LCAxNjgsIDAuMTIpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBpc0F4aXMgPyAxLjIgOiAwLjk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIFNraXAgaW50ZXJtZWRpYXRlIGFuZ2xlIGxhYmVscyBvbiB0aW55IHBob25lcyBzbyBub3RoaW5nIGNyb3dkc1xuICAgICAgaWYgKGNvbXBhY3QgJiYgIWlzQXhpcyAmJiBpdGVtLmRlZyAlIDYwICE9PSAwKSBjb250aW51ZTtcblxuICAgICAgY29uc3QgbGFiZWxEaXN0ID0gcmFkaXVzUHggKyAoY29tcGFjdCA/IDEzIDogMTYpO1xuICAgICAgbGV0IGx4ID0gY3ggKyBNYXRoLmNvcyhyYWQpICogbGFiZWxEaXN0O1xuICAgICAgY29uc3QgbHkgPSBjeSAtIE1hdGguc2luKHJhZCkgKiBsYWJlbERpc3Q7XG4gICAgICBjdHguZm9udCA9IGAke2lzQXhpcyA/ICc3MDAnIDogJzQwMCd9ICR7Y29tcGFjdCA/IDEwIDogMTF9cHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBpc0F4aXMgPyAncmdiYSgxMzAsIDI0OCwgMjU1LCAwLjg1KScgOiAncmdiYSgxMDAsIDIzMiwgMTk2LCAwLjU0KSc7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICBpZiAoaXRlbS5kZWcgPT09IDApIHtcbiAgICAgICAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgICAgICAgbHggPSBjeCArIHJhZGl1c1B4ICsgODtcbiAgICAgIH0gZWxzZSBpZiAoaXRlbS5kZWcgPT09IDE4MCkge1xuICAgICAgICBjdHgudGV4dEFsaWduID0gJ3JpZ2h0JztcbiAgICAgICAgbHggPSBjeCAtIHJhZGl1c1B4IC0gODtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIH1cbiAgICAgIGN0eC5maWxsVGV4dChjb21wYWN0ICYmIGlzQXhpcyA/IGAke2l0ZW0uZGVnfVx1MDBCMGAgOiBpdGVtLmxhYmVsLCBseCwgbHkpO1xuICAgIH1cblxuICAgIC8vIE9yaWdpbiBjcm9zc2hhaXJcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhjeCwgY3ksIDQsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbFN0eWxlID0gc2ltLnNoaWVsZEdsb3cgPiAwLjEgPyAnIzM0ZjVhOCcgOiAnIzM4ZjJmZic7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UmFkYXJTd2VlcChzd2VlcEFuZ2xlUmFkOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjb25zdCB7IGN4LCBjeSwgcmFkaXVzUHggfSA9IHRoaXM7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIC8vIFBob3NwaG9yIGZhZGUgd2VkZ2UgdHJhaWxpbmcgYmVoaW5kIHN3ZWVwQW5nbGVSYWQgKGNvdW50ZXItY2xvY2t3aXNlIG1hdGggYW5nbGUpXG4gICAgY29uc3QgdHJhaWxBcmMgPSAwLjk1OyAvLyB+NTUgZGVnXG4gICAgY29uc3Qgc3RlcHMgPSAxODtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgIGNvbnN0IGYwID0gaSAvIHN0ZXBzO1xuICAgICAgY29uc3QgZjEgPSAoaSArIDEpIC8gc3RlcHM7XG4gICAgICBjb25zdCBhMCA9IHN3ZWVwQW5nbGVSYWQgLSBmMCAqIHRyYWlsQXJjO1xuICAgICAgY29uc3QgYTEgPSBzd2VlcEFuZ2xlUmFkIC0gZjEgKiB0cmFpbEFyYztcbiAgICAgIGNvbnN0IGFscGhhID0gKDEgLSBmMCkgKiAoMSAtIGYwKSAqIDAuMTQ7XG5cbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oY3gsIGN5KTtcbiAgICAgIC8vIENhbnZhcyBhcmMgYW5nbGVzIGFyZSBjbG9ja3dpc2UgKCtZIGRvd24pLCBzbyBuZWdhdGUgbWF0aCBhbmdsZXNcbiAgICAgIGN0eC5hcmMoY3gsIGN5LCByYWRpdXNQeCwgLWEwLCAtYTEsIGZhbHNlKTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBgcmdiYSg1MiwgMjQ1LCAxNjgsICR7YWxwaGEudG9GaXhlZCg0KX0pYDtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfVxuXG4gICAgLy8gTGVhZGluZyBicmlnaHQgc3dlZXAgbmVlZGxlXG4gICAgY29uc3Qgc3ggPSBjeCArIE1hdGguY29zKHN3ZWVwQW5nbGVSYWQpICogcmFkaXVzUHg7XG4gICAgY29uc3Qgc3kgPSBjeSAtIE1hdGguc2luKHN3ZWVwQW5nbGVSYWQpICogcmFkaXVzUHg7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oY3gsIGN5KTtcbiAgICBjdHgubGluZVRvKHN4LCBzeSk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTEwLCAyNTUsIDIxMCwgMC44MiknO1xuICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgIGN0eC5zaGFkb3dDb2xvciA9ICcjMzRmNWE4JztcbiAgICBjdHguc2hhZG93Qmx1ciA9IDEwO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U2N1bHB0ZWRMb2JlKHNpbTogUG9sYXJTaW11bGF0aW9uKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgeyBjeCwgY3ksIHJhZGl1c1B4IH0gPSB0aGlzO1xuICAgIGNvbnN0IHNjYWxlID0gcmFkaXVzUHggLyBNQVhfUkFEQVJfUjtcbiAgICBjb25zdCBwYXJhbXMgPSBzaW0uY3VydmU7XG4gICAgY29uc3QgaGFzT3ZlcmxhcCA9IHNpbS5zcXVhbGxzLnNvbWUoKHMpID0+IHMub3ZlcmxhcHBpbmcpO1xuXG4gICAgY29uc3Qgc2FtcGxlcyA9IDM2MDtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8PSBzYW1wbGVzOyBpKyspIHtcbiAgICAgIGNvbnN0IHRoZXRhID0gKGkgLyBzYW1wbGVzKSAqIE1hdGguUEkgKiAyO1xuICAgICAgY29uc3QgciA9IGV2YWxQb2xhclIodGhldGEsIHBhcmFtcyk7XG4gICAgICAvLyBTdGFuZGFyZCBwb2xhciBwbG90dGluZzogeCA9IHIgY29zKHRoZXRhKSwgeSA9IHIgc2luKHRoZXRhKSBuYXR1cmFsbHkgZmxpcHMgciA8IDAgdG8gdGhldGEgKyBQSSFcbiAgICAgIGNvbnN0IGNsYW1wZWRSID0gTWF0aC5tYXgoLU1BWF9SQURBUl9SLCBNYXRoLm1pbihNQVhfUkFEQVJfUiwgcikpO1xuICAgICAgY29uc3QgcHggPSBjeCArIGNsYW1wZWRSICogTWF0aC5jb3ModGhldGEpICogc2NhbGU7XG4gICAgICBjb25zdCBweSA9IGN5IC0gY2xhbXBlZFIgKiBNYXRoLnNpbih0aGV0YSkgKiBzY2FsZTtcbiAgICAgIGlmIChpID09PSAwKSBjdHgubW92ZVRvKHB4LCBweSk7XG4gICAgICBlbHNlIGN0eC5saW5lVG8ocHgsIHB5KTtcbiAgICB9XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuXG4gICAgLy8gVHJhbnNsdWNlbnQgcGhvc3Bob3IgaW5uZXIgZmlsbFxuICAgIGNvbnN0IGZpbGxHcmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KGN4LCBjeSwgNCwgY3gsIGN5LCByYWRpdXNQeCAqIDAuOTIpO1xuICAgIGlmIChoYXNPdmVybGFwKSB7XG4gICAgICBmaWxsR3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMjU1LCAxMTUsIDc2LCAwLjI0KScpO1xuICAgICAgZmlsbEdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDI1NSwgODIsIDgyLCAwLjE0KScpO1xuICAgIH0gZWxzZSBpZiAoc2ltLnNoaWVsZEdsb3cgPiAwLjE1KSB7XG4gICAgICBmaWxsR3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoNTIsIDI0NSwgMTY4LCAwLjMwKScpO1xuICAgICAgZmlsbEdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDU2LCAyNDIsIDI1NSwgMC4xNiknKTtcbiAgICB9IGVsc2Uge1xuICAgICAgZmlsbEdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDUyLCAyNDUsIDE2OCwgMC4yMiknKTtcbiAgICAgIGZpbGxHcmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSg1NiwgMjQyLCAyNTUsIDAuMTIpJyk7XG4gICAgfVxuICAgIGN0eC5maWxsU3R5bGUgPSBmaWxsR3JhZDtcbiAgICBjdHguZmlsbCgnZXZlbm9kZCcpO1xuXG4gICAgLy8gT3V0ZXIgZ2xvd2luZyB2ZWN0b3Igc3Ryb2tlXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gaGFzT3ZlcmxhcCA/ICcjZmY3YTU5JyA6ICcjMzhmMmZmJztcbiAgICBjdHgubGluZVdpZHRoID0gMi42O1xuICAgIGN0eC5zaGFkb3dDb2xvciA9IGhhc092ZXJsYXAgPyAnI2ZmNGQ0ZCcgOiAnIzM0ZjVhOCc7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSAxNDtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBTdWJ0bGUgYWltIGF4aXMgaW5kaWNhdG9yIGZvciB0aGV0YTBcbiAgICBjb25zdCBhaW1SYWQgPSAocGFyYW1zLnRoZXRhMERlZyAqIE1hdGguUEkpIC8gMTgwO1xuICAgIGNvbnN0IGF4ID0gY3ggKyBNYXRoLmNvcyhhaW1SYWQpICogKHJhZGl1c1B4ICogMC45Nik7XG4gICAgY29uc3QgYXkgPSBjeSAtIE1hdGguc2luKGFpbVJhZCkgKiAocmFkaXVzUHggKiAwLjk2KTtcbiAgICBjdHguc2hhZG93Qmx1ciA9IDA7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oY3gsIGN5KTtcbiAgICBjdHgubGluZVRvKGF4LCBheSk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNTYsIDI0MiwgMjU1LCAwLjMyKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuMjtcbiAgICBjdHguc2V0TGluZURhc2goWzUsIDZdKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnNldExpbmVEYXNoKFtdKTtcblxuICAgIC8vIEFpbSBoYW5kbGUga25vYiBvbiBwZXJpbWV0ZXJcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhheCwgYXksIDUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJyMzOGYyZmYnO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1NxdWFsbHMoc2ltOiBQb2xhclNpbXVsYXRpb24pOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjb25zdCBzY2FsZSA9IHRoaXMucmFkaXVzUHggLyBNQVhfUkFEQVJfUjtcblxuICAgIGZvciAoY29uc3QgcyBvZiBzaW0uc3F1YWxscykge1xuICAgICAgY29uc3QgcG9zID0gcG9sYXJUb1JlY3Qocy5yLCBzLnRoZXRhUmFkKTtcbiAgICAgIGNvbnN0IHsgc3gsIHN5IH0gPSB0aGlzLndvcmxkVG9TY3JlZW4ocG9zLngsIHBvcy55KTtcbiAgICAgIGNvbnN0IHJQeCA9IHMucmFkaXVzICogc2NhbGU7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICAvLyBTdG9ybSBib2R5IGdyYWRpZW50XG4gICAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KHN4LCBzeSwgclB4ICogMC4xLCBzeCwgc3ksIHJQeCk7XG4gICAgICBpZiAocy5vdmVybGFwcGluZykge1xuICAgICAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgyNTUsIDY4LCA2OCwgMC41NiknKTtcbiAgICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMC43LCAncmdiYSgyNTUsIDExOCwgNDgsIDAuMzQpJyk7XG4gICAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDI1NSwgNjgsIDY4LCAwLjA4KScpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMjU1LCA5MiwgNjQsIDAuMzgpJyk7XG4gICAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAuNzIsICdyZ2JhKDIzNSwgODYsIDQ4LCAwLjIyKScpO1xuICAgICAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSgyNTUsIDkyLCA2NCwgMC4wNCknKTtcbiAgICAgIH1cbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoc3gsIHN5LCByUHgsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgLy8gUm90YXRpbmcgZGFzaGVkIGludGVyZmVyZW5jZSBwZXJpbWV0ZXJcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoc3gsIHN5LCByUHgsIHNpbS5lbGFwc2VkICogMS40LCBzaW0uZWxhcHNlZCAqIDEuNCArIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IHMub3ZlcmxhcHBpbmcgPyAnI2ZmNGQ0ZCcgOiAncmdiYSgyNTUsIDEyNiwgNzgsIDAuNzIpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBzLm92ZXJsYXBwaW5nID8gMi40IDogMS41O1xuICAgICAgY3R4LnNldExpbmVEYXNoKFs2LCA1XSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goW10pO1xuXG4gICAgICAvLyBJbm5lciB0dXJidWxlbmNlIHJpbmdcbiAgICAgIGNvbnN0IHB1bHNlUiA9IHJQeCAqICgwLjQ1ICsgMC4xMiAqIE1hdGguc2luKHNpbS5lbGFwc2VkICogNSArIHMuaWQpKTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoc3gsIHN5LCBwdWxzZVIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1NSwgMTY1LCA5MCwgMC40NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIENsZWFuLWJsb2NrIHNoaWVsZCBzaGltbWVyIHJpbmdcbiAgICAgIGlmIChzLnNoaWVsZFB1bHNlID4gMC4wNSkge1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMoc3gsIHN5LCByUHggKyA2LCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGByZ2JhKDUyLCAyNDUsIDE2OCwgJHtzLnNoaWVsZFB1bHNlICogMC45fSlgO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMi42O1xuICAgICAgICBjdHguc2hhZG93Q29sb3IgPSAnIzM0ZjVhOCc7XG4gICAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTI7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIH1cblxuICAgICAgLy8gQ29uY2lzZSBoYXphcmQgbGFiZWxcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gMDtcbiAgICAgIGN0eC5mb250ID0gJzcwMCAxMHB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHguZmlsbFN0eWxlID0gcy5vdmVybGFwcGluZyA/ICcjZmZkMmQyJyA6ICdyZ2JhKDI1NSwgMTc4LCAxMzgsIDAuODUpJztcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgIGN0eC5maWxsVGV4dChzLm92ZXJsYXBwaW5nID8gJ05PSVNFIScgOiAnU1FVQUxMJywgc3gsIHN5KTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VGFyZ2V0cyhzaW06IFBvbGFyU2ltdWxhdGlvbik6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuXG4gICAgZm9yIChjb25zdCB0IG9mIHNpbS50YXJnZXRzKSB7XG4gICAgICBjb25zdCBwb3MgPSBwb2xhclRvUmVjdCh0LnIsIHQudGhldGFSYWQpO1xuICAgICAgY29uc3QgeyBzeCwgc3kgfSA9IHRoaXMud29ybGRUb1NjcmVlbihwb3MueCwgcG9zLnkpO1xuICAgICAgY29uc3QgaGVhbHRoQWxwaGEgPSBNYXRoLm1heCgwLjI4LCB0LnNpZ25hbEhlYWx0aCAvIDEwMCk7XG4gICAgICBjb25zdCBiYXNlQ29sb3IgPSB0LmlzUHJpb3JpdHkgPyAnI2ZiYmYyNCcgOiAnIzM4ZjJmZic7XG4gICAgICBjb25zdCBnbG93Q29sb3IgPSB0LmxvY2tlZCA/ICcjMzRmNWE4JyA6IGJhc2VDb2xvcjtcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IGhlYWx0aEFscGhhO1xuXG4gICAgICAvLyBTd2VlcCBwaW5nIGV4cGFuZGluZyByaW5nXG4gICAgICBpZiAodC5waW5nRmxhc2ggPiAwLjA1KSB7XG4gICAgICAgIGNvbnN0IHJpbmdSID0gMTEgKyAoMSAtIHQucGluZ0ZsYXNoKSAqIDIwO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMoc3gsIHN5LCByaW5nUiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBnbG93Q29sb3I7XG4gICAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IHQucGluZ0ZsYXNoICogMC43ICogaGVhbHRoQWxwaGE7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAxLjY7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgICAgY3R4Lmdsb2JhbEFscGhhID0gaGVhbHRoQWxwaGE7XG4gICAgICB9XG5cbiAgICAgIC8vIFNpZ25hbCBkZWNheSB3YXJuaW5nIG91dGVyIHJpbmcgKHNocmlua3MgYXMgc2lnbmFsIGZhZGVzKVxuICAgICAgY29uc3QgaGVhbHRoQXJjID0gKHQuc2lnbmFsSGVhbHRoIC8gMTAwKSAqIE1hdGguUEkgKiAyO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhzeCwgc3ksIDE3LCAtTWF0aC5QSSAvIDIsIC1NYXRoLlBJIC8gMiArIGhlYWx0aEFyYyk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSB0LnNpZ25hbEhlYWx0aCA8IDM1ID8gJyNmZjVjNWMnIDogJ3JnYmEoMTMwLCAyNDgsIDI1NSwgMC4zNSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIExvY2stb24gcHJvZ3Jlc3MgYXJjIChmaWxscyBicmlnaHQgZW1lcmFsZClcbiAgICAgIGlmICh0LmxvY2tQcm9ncmVzcyA+IDAuNSkge1xuICAgICAgICBjb25zdCBsb2NrQXJjID0gKHQubG9ja1Byb2dyZXNzIC8gMTAwKSAqIE1hdGguUEkgKiAyO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMoc3gsIHN5LCAxMi41LCAtTWF0aC5QSSAvIDIsIC1NYXRoLlBJIC8gMiArIGxvY2tBcmMpO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSB0LmlzUHJpb3JpdHkgPyAnI2ZkZTA0NycgOiAnIzM0ZjVhOCc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAzLjI7XG4gICAgICAgIGN0eC5zaGFkb3dDb2xvciA9ICcjMzRmNWE4JztcbiAgICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxMDtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuXG4gICAgICAvLyBCZWFjb24gY29yZSBkaWFtb25kL2NpcmNsZVxuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhzeCwgc3ksIHQubG9ja2VkID8gNi41IDogNS41LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbFN0eWxlID0gdC5sb2NrZWQgPyAnI2U2ZmZmOScgOiBiYXNlQ29sb3I7XG4gICAgICBjdHguc2hhZG93Q29sb3IgPSBnbG93Q29sb3I7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IHQubG9ja2VkID8gMTYgOiA5O1xuICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgLy8gQ29vcmRpbmF0ZSB0YWcgKHIsIHRoZXRhKVxuICAgICAgY3R4LnNoYWRvd0JsdXIgPSAwO1xuICAgICAgY29uc3QgZGVnID0gTWF0aC5yb3VuZCgodC50aGV0YVJhZCAqIDE4MCkgLyBNYXRoLlBJKSAlIDM2MDtcbiAgICAgIGNvbnN0IHRhZyA9IGAoJHt0LnIudG9GaXhlZCgxKX0sICR7ZGVnfVx1MDBCMClgO1xuICAgICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyLCAxNCwgMTgsIDAuODIpJztcbiAgICAgIGNvbnN0IHR3ID0gY3R4Lm1lYXN1cmVUZXh0KHRhZykud2lkdGggKyA4O1xuICAgICAgY3R4LmZpbGxSZWN0KHN4IC0gdHcgLyAyLCBzeSArIDE5LCB0dywgMTQpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHQubG9ja2VkID8gJyM3NGZmZDYnIDogdC5zaWduYWxIZWFsdGggPCAzNSA/ICcjZmY4YThhJyA6ICcjYjhmM2ZmJztcbiAgICAgIGN0eC5maWxsVGV4dCh0YWcsIHN4LCBzeSArIDIxKTtcblxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdFZmZlY3RzKHNpbTogUG9sYXJTaW11bGF0aW9uKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBmb3IgKGNvbnN0IHAgb2Ygc2ltLnBhcnRpY2xlcykge1xuICAgICAgY29uc3QgeyBzeCwgc3kgfSA9IHRoaXMud29ybGRUb1NjcmVlbihwLngsIHAueSk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBNYXRoLm1heCgwLCBwLmxpZmUgLyBwLm1heExpZmUpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhzeCwgc3ksIHAuc2l6ZSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHAuY29sb3I7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH1cblxuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDEzcHggXCJDaGFrcmFQZXRjaFwiLCBzYW5zLXNlcmlmJztcbiAgICBmb3IgKGNvbnN0IGZ0IG9mIHNpbS5mbG9hdGluZ1RleHRzKSB7XG4gICAgICBjb25zdCB7IHN4LCBzeSB9ID0gdGhpcy53b3JsZFRvU2NyZWVuKGZ0LngsIGZ0LnkpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgZnQubGlmZSAvIGZ0Lm1heExpZmUpKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzAyMTAxNCc7XG4gICAgICBjdHguZmlsbFRleHQoZnQudGV4dCwgc3ggKyAxLCBzeSArIDEpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGZ0LmNvbG9yO1xuICAgICAgY3R4LmZpbGxUZXh0KGZ0LnRleHQsIHN4LCBzeSk7XG4gICAgfVxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdQb2ludGVyUmV0aWNsZShwb2ludGVyOiBQb2ludGVyVGVsZW1ldHJ5KTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgeyBzeCwgc3kgfSA9IHRoaXMud29ybGRUb1NjcmVlbihwb2ludGVyLngsIHBvaW50ZXIueSk7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDU2LCAyNDIsIDI1NSwgMC41NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHN4IC0gOCwgc3kpO1xuICAgIGN0eC5saW5lVG8oc3ggKyA4LCBzeSk7XG4gICAgY3R4Lm1vdmVUbyhzeCwgc3kgLSA4KTtcbiAgICBjdHgubGluZVRvKHN4LCBzeSArIDgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIENvbXBhY3QgcG9sYXIgPC0+IHJlY3Rhbmd1bGFyIHJlYWRvdXQgaW4gYm90dG9tLWxlZnQgb2YgcmFkYXIgY2FudmFzXG4gICAgY29uc3QgdGV4dCA9IGBQT0xBUiAoJHtwb2ludGVyLnIudG9GaXhlZCgxKX0sICR7TWF0aC5yb3VuZChwb2ludGVyLnRoZXRhRGVnKX1cdTAwQjApICBcdTIxOTQgIFJFQ1QgKCR7cG9pbnRlci54LnRvRml4ZWQoMSl9LCAke3BvaW50ZXIueS50b0ZpeGVkKDEpfSlgO1xuICAgIGN0eC5mb250ID0gJzQwMCAxMXB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgY29uc3QgcGFkWCA9IDEwO1xuICAgIGNvbnN0IGJveFcgPSBjdHgubWVhc3VyZVRleHQodGV4dCkud2lkdGggKyBwYWRYICogMjtcbiAgICBjb25zdCBieCA9IDE0O1xuICAgIGNvbnN0IGJ5ID0gdGhpcy5oZWlnaHQgLSAzMjtcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMywgMTgsIDI0LCAwLjg0KSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNTYsIDI0MiwgMjU1LCAwLjM1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmZpbGxSZWN0KGJ4LCBieSwgYm94VywgMjIpO1xuICAgIGN0eC5zdHJva2VSZWN0KGJ4LCBieSwgYm94VywgMjIpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzhlZjlmZic7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY3R4LmZpbGxUZXh0KHRleHQsIGJ4ICsgcGFkWCwgYnkgKyAxMSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1NlY3RvckJhbm5lcih0ZXh0OiBzdHJpbmcsIGFscGhhOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIGFscGhhKSk7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDEzcHggXCJDaGFrcmFQZXRjaFwiLCBzYW5zLXNlcmlmJztcbiAgICBjb25zdCB3ID0gY3R4Lm1lYXN1cmVUZXh0KHRleHQpLndpZHRoICsgMjg7XG4gICAgY29uc3QgeCA9IHRoaXMuY3ggLSB3IC8gMjtcbiAgICBjb25zdCB5ID0gMTY7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDQsIDI0LCAzMCwgMC45KSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNTIsIDI0NSwgMTY4LCAwLjY1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICBjdHguZmlsbFJlY3QoeCwgeSwgdywgMjgpO1xuICAgIGN0eC5zdHJva2VSZWN0KHgsIHksIHcsIDI4KTtcbiAgICBjdHguZmlsbFN0eWxlID0gJyM3NGZmZDYnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY3R4LmZpbGxUZXh0KHRleHQsIHRoaXMuY3gsIHkgKyAxNCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0JlemVsQ29ybmVycygpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjb25zdCB7IHdpZHRoLCBoZWlnaHQgfSA9IHRoaXM7XG4gICAgY29uc3QgbGVuID0gMTg7XG4gICAgY29uc3QgbSA9IDEwO1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNTYsIDI0MiwgMjU1LCAwLjM4KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgY29uc3QgY29ybmVyczogW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl1bXSA9IFtcbiAgICAgIFttLCBtLCAxLCAxXSxcbiAgICAgIFt3aWR0aCAtIG0sIG0sIC0xLCAxXSxcbiAgICAgIFttLCBoZWlnaHQgLSBtLCAxLCAtMV0sXG4gICAgICBbd2lkdGggLSBtLCBoZWlnaHQgLSBtLCAtMSwgLTFdLFxuICAgIF07XG4gICAgZm9yIChjb25zdCBbeCwgeSwgZHgsIGR5XSBvZiBjb3JuZXJzKSB7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHggKyBkeCAqIGxlbiwgeSk7XG4gICAgICBjdHgubGluZVRvKHgsIHkpO1xuICAgICAgY3R4LmxpbmVUbyh4LCB5ICsgZHkgKiBsZW4pO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgbG9hZFN0YXRlLCBzYXZlU3RhdGUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB0eXBlIHsgQ29uc29sZUF1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQge1xuICBNQVhfUkFEQVJfUixcbiAgY2hlY2tTcXVhbGxPdmVybGFwLFxuICBpc1BvaW50SW5Mb2JlLFxuICBub3JtYWxpemVBbmdsZURlZyxcbiAgbm9ybWFsaXplQW5nbGVSYWQsXG4gIHBvbGFyVG9SZWN0LFxufSBmcm9tICcuL3BvbGFyTWF0aCc7XG5pbXBvcnQgdHlwZSB7XG4gIEJ1cnN0UGFydGljbGUsXG4gIEN1cnZlTW9kZSxcbiAgQ3VydmVQYXJhbXMsXG4gIEZsb2F0aW5nVGV4dCxcbiAgR2FtZVNuYXBzaG90LFxuICBOb2lzZVNxdWFsbCxcbiAgUGVyc2lzdGVkUmVjb3JkcyxcbiAgU2NyZWVuU3RhdGUsXG4gIFRhcmdldFNpZ25hbCxcbiAgVXBncmFkZUtleSxcbiAgVXBncmFkZVN0YXRlLFxufSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgREVGQVVMVF9SRUNPUkRTOiBQZXJzaXN0ZWRSZWNvcmRzID0ge1xuICBoaWdoU2NvcmU6IDAsXG4gIGJlc3RTZWN0b3I6IDEsXG4gIHRvdGFsTG9ja2VkOiAwLFxufTtcblxuZXhwb3J0IGludGVyZmFjZSBVcGdyYWRlSW5mbyB7XG4gIGtleTogVXBncmFkZUtleTtcbiAgbGFiZWw6IHN0cmluZztcbiAgZGVzYzogc3RyaW5nO1xuICBsZXZlbDogbnVtYmVyO1xuICBtYXhMZXZlbDogbnVtYmVyO1xuICBjb3N0OiBudW1iZXI7XG4gIGNhbkFmZm9yZDogYm9vbGVhbjtcbiAgaXNNYXg6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBjbGFzcyBQb2xhclNpbXVsYXRpb24ge1xuICBzY3JlZW46IFNjcmVlblN0YXRlID0gJ3RpdGxlJztcbiAgc2NvcmUgPSAwO1xuICBoaWdoU2NvcmUgPSAwO1xuICBiZXN0U2VjdG9yID0gMTtcbiAgbGlmZXRpbWVMb2NrZWQgPSAwO1xuXG4gIHN0YWJpbGl0eSA9IDEwMDtcbiAgZGF0YSA9IDA7XG4gIHNlY3RvciA9IDE7XG4gIHNlY3RvckxvY2tlZCA9IDA7XG4gIHNlY3RvclF1b3RhID0gNDtcbiAgdG90YWxMb2NrZWQgPSAwO1xuXG4gIHN3ZWVwQW5nbGVSYWQgPSAwO1xuICBlbGFwc2VkID0gMDtcbiAgc2VjdG9yQmFubmVyVGltZXIgPSAwO1xuICBzZWN0b3JCYW5uZXJUZXh0ID0gJyc7XG4gIGludGVyZmVyZW5jZUZsYXNoID0gMDtcbiAgc2hpZWxkR2xvdyA9IDA7XG5cbiAgY3VydmU6IEN1cnZlUGFyYW1zID0ge1xuICAgIG1vZGU6ICdjYXJkaW9pZCcsXG4gICAgYTogMS44LFxuICAgIGI6IDEuNSxcbiAgICBuOiAzLFxuICAgIHRoZXRhMERlZzogMzUsXG4gIH07XG5cbiAgdXBncmFkZXM6IFVwZ3JhZGVTdGF0ZSA9IHtcbiAgICBhbXBsaWZpZXI6IDEsXG4gICAgc2hpZWxkOiAxLFxuICAgIG9wdGljczogMSxcbiAgfTtcblxuICB0YXJnZXRzOiBUYXJnZXRTaWduYWxbXSA9IFtdO1xuICBzcXVhbGxzOiBOb2lzZVNxdWFsbFtdID0gW107XG4gIHBhcnRpY2xlczogQnVyc3RQYXJ0aWNsZVtdID0gW107XG4gIGZsb2F0aW5nVGV4dHM6IEZsb2F0aW5nVGV4dFtdID0gW107XG5cbiAgcHJpdmF0ZSBuZXh0RW50aXR5SWQgPSAxO1xuICBwcml2YXRlIGF1ZGlvOiBDb25zb2xlQXVkaW87XG4gIHByaXZhdGUgb25TdGF0ZUNoYW5nZWQ/OiAoKSA9PiB2b2lkO1xuXG4gIGNvbnN0cnVjdG9yKGF1ZGlvOiBDb25zb2xlQXVkaW8sIG9uU3RhdGVDaGFuZ2VkPzogKCkgPT4gdm9pZCkge1xuICAgIHRoaXMuYXVkaW8gPSBhdWRpbztcbiAgICB0aGlzLm9uU3RhdGVDaGFuZ2VkID0gb25TdGF0ZUNoYW5nZWQ7XG4gICAgdGhpcy5zZXR1cFRpdGxlRGVtbygpO1xuICB9XG5cbiAgYXN5bmMgbG9hZFJlY29yZHMoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHJhdyA9IGF3YWl0IGxvYWRTdGF0ZTxQYXJ0aWFsPFBlcnNpc3RlZFJlY29yZHM+PigncG9sYXJfcmVjb3JkcycsIERFRkFVTFRfUkVDT1JEUyk7XG4gICAgICBpZiAocmF3ICYmIHR5cGVvZiByYXcgPT09ICdvYmplY3QnKSB7XG4gICAgICAgIHRoaXMuaGlnaFNjb3JlID0gTnVtYmVyLmlzRmluaXRlKHJhdy5oaWdoU2NvcmUpID8gTWF0aC5tYXgoMCwgTnVtYmVyKHJhdy5oaWdoU2NvcmUpKSA6IDA7XG4gICAgICAgIHRoaXMuYmVzdFNlY3RvciA9IE51bWJlci5pc0Zpbml0ZShyYXcuYmVzdFNlY3RvcikgPyBNYXRoLm1heCgxLCBOdW1iZXIocmF3LmJlc3RTZWN0b3IpKSA6IDE7XG4gICAgICAgIHRoaXMubGlmZXRpbWVMb2NrZWQgPSBOdW1iZXIuaXNGaW5pdGUocmF3LnRvdGFsTG9ja2VkKSA/IE1hdGgubWF4KDAsIE51bWJlcihyYXcudG90YWxMb2NrZWQpKSA6IDA7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsYmFjayB0byBkZWZhdWx0cyBpZiBzdG9yYWdlIHVuYXZhaWxhYmxlXG4gICAgfVxuICAgIHRoaXMub25TdGF0ZUNoYW5nZWQ/LigpO1xuICB9XG5cbiAgcHJpdmF0ZSBwZXJzaXN0UmVjb3JkcygpOiB2b2lkIHtcbiAgICBjb25zdCB1cGRhdGVkID1cbiAgICAgIHRoaXMuc2NvcmUgPiB0aGlzLmhpZ2hTY29yZSB8fFxuICAgICAgdGhpcy5zZWN0b3IgPiB0aGlzLmJlc3RTZWN0b3I7XG4gICAgdGhpcy5oaWdoU2NvcmUgPSBNYXRoLm1heCh0aGlzLmhpZ2hTY29yZSwgTWF0aC5mbG9vcih0aGlzLnNjb3JlKSk7XG4gICAgdGhpcy5iZXN0U2VjdG9yID0gTWF0aC5tYXgodGhpcy5iZXN0U2VjdG9yLCB0aGlzLnNlY3Rvcik7XG4gICAgaWYgKHVwZGF0ZWQgfHwgdGhpcy50b3RhbExvY2tlZCA+IDApIHtcbiAgICAgIHZvaWQgc2F2ZVN0YXRlPFBlcnNpc3RlZFJlY29yZHM+KCdwb2xhcl9yZWNvcmRzJywge1xuICAgICAgICBoaWdoU2NvcmU6IHRoaXMuaGlnaFNjb3JlLFxuICAgICAgICBiZXN0U2VjdG9yOiB0aGlzLmJlc3RTZWN0b3IsXG4gICAgICAgIHRvdGFsTG9ja2VkOiB0aGlzLmxpZmV0aW1lTG9ja2VkLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzZXR1cFRpdGxlRGVtbygpOiB2b2lkIHtcbiAgICB0aGlzLnRhcmdldHMgPSBbXG4gICAgICB0aGlzLmNyZWF0ZVRhcmdldCgyLjgsIE1hdGguUEkgKiAwLjIyLCBmYWxzZSwgMCksXG4gICAgICB0aGlzLmNyZWF0ZVRhcmdldCgzLjQsIE1hdGguUEkgKiAwLjg1LCB0cnVlLCAwKSxcbiAgICAgIHRoaXMuY3JlYXRlVGFyZ2V0KDIuMywgTWF0aC5QSSAqIDEuNDgsIGZhbHNlLCAwKSxcbiAgICBdO1xuICAgIHRoaXMuc3F1YWxscyA9IFtcbiAgICAgIHRoaXMuY3JlYXRlU3F1YWxsKDMuMiwgTWF0aC5QSSAqIDEuMTUsIDAuNzIsIDAuMTYpLFxuICAgIF07XG4gICAgdGhpcy5jdXJ2ZSA9IHtcbiAgICAgIG1vZGU6ICdjYXJkaW9pZCcsXG4gICAgICBhOiAxLjksXG4gICAgICBiOiAxLjYsXG4gICAgICBuOiAzLFxuICAgICAgdGhldGEwRGVnOiA0MCxcbiAgICB9O1xuICB9XG5cbiAgc3RhcnRHYW1lKCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMuc2NvcmUgPSAwO1xuICAgIHRoaXMuc3RhYmlsaXR5ID0gMTAwO1xuICAgIHRoaXMuZGF0YSA9IDA7XG4gICAgdGhpcy5zZWN0b3IgPSAxO1xuICAgIHRoaXMuc2VjdG9yTG9ja2VkID0gMDtcbiAgICB0aGlzLnNlY3RvclF1b3RhID0gNDtcbiAgICB0aGlzLnRvdGFsTG9ja2VkID0gMDtcbiAgICB0aGlzLmludGVyZmVyZW5jZUZsYXNoID0gMDtcbiAgICB0aGlzLnNoaWVsZEdsb3cgPSAwO1xuICAgIHRoaXMucGFydGljbGVzID0gW107XG4gICAgdGhpcy5mbG9hdGluZ1RleHRzID0gW107XG5cbiAgICB0aGlzLnVwZ3JhZGVzID0ge1xuICAgICAgYW1wbGlmaWVyOiAxLFxuICAgICAgc2hpZWxkOiAxLFxuICAgICAgb3B0aWNzOiAxLFxuICAgIH07XG5cbiAgICB0aGlzLmN1cnZlID0ge1xuICAgICAgbW9kZTogJ2NhcmRpb2lkJyxcbiAgICAgIGE6IDEuOCxcbiAgICAgIGI6IDEuNSxcbiAgICAgIG46IDMsXG4gICAgICB0aGV0YTBEZWc6IDM1LFxuICAgIH07XG5cbiAgICB0aGlzLnNwYXduU2VjdG9yRW50aXRpZXMoMSk7XG4gICAgdGhpcy5zZWN0b3JCYW5uZXJUZXh0ID0gJ1NFQ1RPUiAxIC8vIENBTElCUkFURSBMT0JFJztcbiAgICB0aGlzLnNlY3RvckJhbm5lclRpbWVyID0gMi42O1xuICAgIHRoaXMub25TdGF0ZUNoYW5nZWQ/LigpO1xuICB9XG5cbiAgcGF1c2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgIHRoaXMuc2NyZWVuID0gJ3BhdXNlZCc7XG4gICAgICB0aGlzLm9uU3RhdGVDaGFuZ2VkPy4oKTtcbiAgICB9XG4gIH1cblxuICByZXN1bWUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGF1c2VkJykge1xuICAgICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgICB0aGlzLm9uU3RhdGVDaGFuZ2VkPy4oKTtcbiAgICB9XG4gIH1cblxuICBnZXRNYXhTbGlkZXJBKCk6IG51bWJlciB7XG4gICAgaWYgKHRoaXMuY3VydmUubW9kZSA9PT0gJ2NhcmRpb2lkJykge1xuICAgICAgcmV0dXJuIDIuNiArICh0aGlzLnVwZ3JhZGVzLm9wdGljcyAtIDEpICogMC40OyAvLyAyLjYsIDMuMCwgMy40XG4gICAgfVxuICAgIHJldHVybiAzLjggKyAodGhpcy51cGdyYWRlcy5vcHRpY3MgLSAxKSAqIDAuNTsgLy8gMy44LCA0LjMsIDQuOFxuICB9XG5cbiAgZ2V0TWF4U2xpZGVyQigpOiBudW1iZXIge1xuICAgIHJldHVybiAyLjQgKyAodGhpcy51cGdyYWRlcy5vcHRpY3MgLSAxKSAqIDAuNDsgLy8gMi40LCAyLjgsIDMuMlxuICB9XG5cbiAgZ2V0TWF4Um9zZU4oKTogbnVtYmVyIHtcbiAgICByZXR1cm4gMyArIHRoaXMudXBncmFkZXMub3B0aWNzOyAvLyA0LCA1LCA2XG4gIH1cblxuICBzZXRDdXJ2ZU1vZGUobW9kZTogQ3VydmVNb2RlKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuY3VydmUubW9kZSA9PT0gbW9kZSkgcmV0dXJuO1xuICAgIHRoaXMuY3VydmUubW9kZSA9IG1vZGU7XG4gICAgaWYgKG1vZGUgPT09ICdyb3NlJykge1xuICAgICAgdGhpcy5jdXJ2ZS5hID0gTWF0aC5taW4odGhpcy5nZXRNYXhTbGlkZXJBKCksIE1hdGgubWF4KDIuNiwgdGhpcy5jdXJ2ZS5hICsgMS4yKSk7XG4gICAgICB0aGlzLmN1cnZlLm4gPSBNYXRoLm1pbih0aGlzLmdldE1heFJvc2VOKCksIE1hdGgubWF4KDIsIHRoaXMuY3VydmUubikpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmN1cnZlLmEgPSBNYXRoLm1pbih0aGlzLmdldE1heFNsaWRlckEoKSwgTWF0aC5tYXgoMS4yLCB0aGlzLmN1cnZlLmEgLSAwLjgpKTtcbiAgICAgIHRoaXMuY3VydmUuYiA9IE1hdGgubWluKHRoaXMuZ2V0TWF4U2xpZGVyQigpLCBNYXRoLm1heCgwLjgsIHRoaXMuY3VydmUuYikpO1xuICAgIH1cbiAgICB0aGlzLmF1ZGlvLnBsYXlVaVRpY2sobW9kZSA9PT0gJ3Jvc2UnID8gNzgwIDogNjIwKTtcbiAgICB0aGlzLm9uU3RhdGVDaGFuZ2VkPy4oKTtcbiAgfVxuXG4gIHNldEN1cnZlUGFyYW1zKHBhcnRpYWw6IFBhcnRpYWw8Q3VydmVQYXJhbXM+LCBzaWxlbnQgPSBmYWxzZSk6IHZvaWQge1xuICAgIGlmIChwYXJ0aWFsLm1vZGUgJiYgcGFydGlhbC5tb2RlICE9PSB0aGlzLmN1cnZlLm1vZGUpIHtcbiAgICAgIHRoaXMuY3VydmUubW9kZSA9IHBhcnRpYWwubW9kZTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiBwYXJ0aWFsLmEgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZShwYXJ0aWFsLmEpKSB7XG4gICAgICBjb25zdCBtaW5BID0gdGhpcy5jdXJ2ZS5tb2RlID09PSAncm9zZScgPyAxLjAgOiAwLjQ7XG4gICAgICB0aGlzLmN1cnZlLmEgPSBNYXRoLm1heChtaW5BLCBNYXRoLm1pbih0aGlzLmdldE1heFNsaWRlckEoKSwgcGFydGlhbC5hKSk7XG4gICAgfVxuICAgIGlmICh0eXBlb2YgcGFydGlhbC5iID09PSAnbnVtYmVyJyAmJiBOdW1iZXIuaXNGaW5pdGUocGFydGlhbC5iKSkge1xuICAgICAgdGhpcy5jdXJ2ZS5iID0gTWF0aC5tYXgoMCwgTWF0aC5taW4odGhpcy5nZXRNYXhTbGlkZXJCKCksIHBhcnRpYWwuYikpO1xuICAgIH1cbiAgICBpZiAodHlwZW9mIHBhcnRpYWwubiA9PT0gJ251bWJlcicgJiYgTnVtYmVyLmlzRmluaXRlKHBhcnRpYWwubikpIHtcbiAgICAgIHRoaXMuY3VydmUubiA9IE1hdGgubWF4KDIsIE1hdGgubWluKHRoaXMuZ2V0TWF4Um9zZU4oKSwgTWF0aC5yb3VuZChwYXJ0aWFsLm4pKSk7XG4gICAgfVxuICAgIGlmICh0eXBlb2YgcGFydGlhbC50aGV0YTBEZWcgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZShwYXJ0aWFsLnRoZXRhMERlZykpIHtcbiAgICAgIHRoaXMuY3VydmUudGhldGEwRGVnID0gbm9ybWFsaXplQW5nbGVEZWcocGFydGlhbC50aGV0YTBEZWcpO1xuICAgIH1cbiAgICBpZiAoIXNpbGVudCkge1xuICAgICAgdGhpcy5hdWRpby5wbGF5VWlUaWNrKDY2MCk7XG4gICAgfVxuICAgIHRoaXMub25TdGF0ZUNoYW5nZWQ/LigpO1xuICB9XG5cbiAgZ2V0VXBncmFkZUxpc3QoKTogVXBncmFkZUluZm9bXSB7XG4gICAgY29uc3QgYW1wQ29zdCA9IHRoaXMudXBncmFkZXMuYW1wbGlmaWVyID49IDQgPyAwIDogNDAgKyAodGhpcy51cGdyYWRlcy5hbXBsaWZpZXIgLSAxKSAqIDM1O1xuICAgIGNvbnN0IHNoaWVsZENvc3QgPSB0aGlzLnVwZ3JhZGVzLnNoaWVsZCA+PSA0ID8gMCA6IDQ1ICsgKHRoaXMudXBncmFkZXMuc2hpZWxkIC0gMSkgKiAzNTtcbiAgICBjb25zdCBvcHRpY3NDb3N0ID0gdGhpcy51cGdyYWRlcy5vcHRpY3MgPj0gMyA/IDAgOiA1NSArICh0aGlzLnVwZ3JhZGVzLm9wdGljcyAtIDEpICogNTA7XG4gICAgY29uc3QgcmVwYWlyQ29zdCA9IDM1O1xuXG4gICAgcmV0dXJuIFtcbiAgICAgIHtcbiAgICAgICAga2V5OiAnYW1wbGlmaWVyJyxcbiAgICAgICAgbGFiZWw6ICdBTVAgTE9DSycsXG4gICAgICAgIGRlc2M6ICcrMjUlIExvY2sgLyAtMTUlIERlY2F5JyxcbiAgICAgICAgbGV2ZWw6IHRoaXMudXBncmFkZXMuYW1wbGlmaWVyLFxuICAgICAgICBtYXhMZXZlbDogNCxcbiAgICAgICAgY29zdDogYW1wQ29zdCxcbiAgICAgICAgY2FuQWZmb3JkOiB0aGlzLnVwZ3JhZGVzLmFtcGxpZmllciA8IDQgJiYgdGhpcy5kYXRhID49IGFtcENvc3QsXG4gICAgICAgIGlzTWF4OiB0aGlzLnVwZ3JhZGVzLmFtcGxpZmllciA+PSA0LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAga2V5OiAnc2hpZWxkJyxcbiAgICAgICAgbGFiZWw6ICdOVUxMIFNISUVMRCcsXG4gICAgICAgIGRlc2M6ICctMjAlIE5vaXNlIC8gKzM1JSBCbG9jaycsXG4gICAgICAgIGxldmVsOiB0aGlzLnVwZ3JhZGVzLnNoaWVsZCxcbiAgICAgICAgbWF4TGV2ZWw6IDQsXG4gICAgICAgIGNvc3Q6IHNoaWVsZENvc3QsXG4gICAgICAgIGNhbkFmZm9yZDogdGhpcy51cGdyYWRlcy5zaGllbGQgPCA0ICYmIHRoaXMuZGF0YSA+PSBzaGllbGRDb3N0LFxuICAgICAgICBpc01heDogdGhpcy51cGdyYWRlcy5zaGllbGQgPj0gNCxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGtleTogJ29wdGljcycsXG4gICAgICAgIGxhYmVsOiAnV0lERSBPUFRJQ1MnLFxuICAgICAgICBkZXNjOiAnK1JhbmdlICYgSGlnaGVyIFJvc2UgbicsXG4gICAgICAgIGxldmVsOiB0aGlzLnVwZ3JhZGVzLm9wdGljcyxcbiAgICAgICAgbWF4TGV2ZWw6IDMsXG4gICAgICAgIGNvc3Q6IG9wdGljc0Nvc3QsXG4gICAgICAgIGNhbkFmZm9yZDogdGhpcy51cGdyYWRlcy5vcHRpY3MgPCAzICYmIHRoaXMuZGF0YSA+PSBvcHRpY3NDb3N0LFxuICAgICAgICBpc01heDogdGhpcy51cGdyYWRlcy5vcHRpY3MgPj0gMyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGtleTogJ3JlcGFpcicsXG4gICAgICAgIGxhYmVsOiAnU1RBQklMSVpFJyxcbiAgICAgICAgZGVzYzogJysyNSUgQXJyYXkgU3RhYmlsaXR5JyxcbiAgICAgICAgbGV2ZWw6IE1hdGgucm91bmQodGhpcy5zdGFiaWxpdHkpLFxuICAgICAgICBtYXhMZXZlbDogMTAwLFxuICAgICAgICBjb3N0OiByZXBhaXJDb3N0LFxuICAgICAgICBjYW5BZmZvcmQ6IHRoaXMuc3RhYmlsaXR5IDwgOTkgJiYgdGhpcy5kYXRhID49IHJlcGFpckNvc3QsXG4gICAgICAgIGlzTWF4OiB0aGlzLnN0YWJpbGl0eSA+PSA5OSxcbiAgICAgIH0sXG4gICAgXTtcbiAgfVxuXG4gIGJ1eVVwZ3JhZGUoa2V5OiBVcGdyYWRlS2V5KTogYm9vbGVhbiB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybiBmYWxzZTtcbiAgICBjb25zdCBpdGVtID0gdGhpcy5nZXRVcGdyYWRlTGlzdCgpLmZpbmQoKHUpID0+IHUua2V5ID09PSBrZXkpO1xuICAgIGlmICghaXRlbSB8fCAhaXRlbS5jYW5BZmZvcmQgfHwgaXRlbS5pc01heCkgcmV0dXJuIGZhbHNlO1xuXG4gICAgdGhpcy5kYXRhIC09IGl0ZW0uY29zdDtcbiAgICBpZiAoa2V5ID09PSAnYW1wbGlmaWVyJykge1xuICAgICAgdGhpcy51cGdyYWRlcy5hbXBsaWZpZXIrKztcbiAgICAgIHRoaXMuc3Bhd25GbG9hdGluZ1RleHQoMCwgMC44LCAnQU1QIFVQR1JBREVEJywgJyMzOGYyZmYnKTtcbiAgICB9IGVsc2UgaWYgKGtleSA9PT0gJ3NoaWVsZCcpIHtcbiAgICAgIHRoaXMudXBncmFkZXMuc2hpZWxkKys7XG4gICAgICB0aGlzLnNwYXduRmxvYXRpbmdUZXh0KDAsIDAuOCwgJ1NISUVMRCBVUEdSQURFRCcsICcjMzRmNWE4Jyk7XG4gICAgfSBlbHNlIGlmIChrZXkgPT09ICdvcHRpY3MnKSB7XG4gICAgICB0aGlzLnVwZ3JhZGVzLm9wdGljcysrO1xuICAgICAgdGhpcy5zcGF3bkZsb2F0aW5nVGV4dCgwLCAwLjgsICdPUFRJQ1MgRVhQQU5ERUQnLCAnI2ZiYmYyNCcpO1xuICAgIH0gZWxzZSBpZiAoa2V5ID09PSAncmVwYWlyJykge1xuICAgICAgdGhpcy5zdGFiaWxpdHkgPSBNYXRoLm1pbigxMDAsIHRoaXMuc3RhYmlsaXR5ICsgMjUpO1xuICAgICAgdGhpcy5zcGF3bkZsb2F0aW5nVGV4dCgwLCAwLjgsICcrMjUlIFNUQUJJTElUWScsICcjMzRmNWE4Jyk7XG4gICAgfVxuXG4gICAgdGhpcy5hdWRpby5wbGF5VXBncmFkZUZhbmZhcmUoZmFsc2UpO1xuICAgIHRoaXMub25TdGF0ZUNoYW5nZWQ/LigpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVUYXJnZXQocjogbnVtYmVyLCB0aGV0YVJhZDogbnVtYmVyLCBpc1ByaW9yaXR5OiBib29sZWFuLCBkcmlmdFNwZWVkOiBudW1iZXIpOiBUYXJnZXRTaWduYWwge1xuICAgIHJldHVybiB7XG4gICAgICBpZDogdGhpcy5uZXh0RW50aXR5SWQrKyxcbiAgICAgIHI6IE1hdGgubWF4KDAuOCwgTWF0aC5taW4oNC40LCByKSksXG4gICAgICB0aGV0YVJhZDogbm9ybWFsaXplQW5nbGVSYWQodGhldGFSYWQpLFxuICAgICAgbG9ja1Byb2dyZXNzOiAwLFxuICAgICAgc2lnbmFsSGVhbHRoOiAxMDAsXG4gICAgICBsb2NrZWQ6IGZhbHNlLFxuICAgICAgcGluZ0ZsYXNoOiAwLjYsXG4gICAgICBhZ2U6IDAsXG4gICAgICBkcmlmdFNwZWVkLFxuICAgICAgaXNQcmlvcml0eSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVTcXVhbGwocjogbnVtYmVyLCB0aGV0YVJhZDogbnVtYmVyLCByYWRpdXM6IG51bWJlciwgYW5ndWxhclZlbDogbnVtYmVyKTogTm9pc2VTcXVhbGwge1xuICAgIHJldHVybiB7XG4gICAgICBpZDogdGhpcy5uZXh0RW50aXR5SWQrKyxcbiAgICAgIHIsXG4gICAgICB0aGV0YVJhZDogbm9ybWFsaXplQW5nbGVSYWQodGhldGFSYWQpLFxuICAgICAgcmFkaXVzLFxuICAgICAgYW5ndWxhclZlbCxcbiAgICAgIHJhZGlhbEJhc2U6IHIsXG4gICAgICByYWRpYWxBbXA6IDAuMjUgKyAodGhpcy5zZWN0b3IgPiAyID8gMC4xNSA6IDApLFxuICAgICAgcmFkaWFsRnJlcTogMC4zNSArIE1hdGgucmFuZG9tKCkgKiAwLjIsXG4gICAgICBwaGFzZTogTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyLFxuICAgICAgb3ZlcmxhcHBpbmc6IGZhbHNlLFxuICAgICAgYmxvY2tlZFRpbWU6IDAsXG4gICAgICBzaGllbGRQdWxzZTogMCxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBzcGF3blNlY3RvckVudGl0aWVzKHNlY3RvcjogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy50YXJnZXRzID0gW107XG4gICAgdGhpcy5zcXVhbGxzID0gW107XG4gICAgdGhpcy5zZWN0b3JMb2NrZWQgPSAwO1xuICAgIHRoaXMuc2VjdG9yUXVvdGEgPSAzICsgc2VjdG9yOyAvLyA0LCA1LCA2LCA3Li4uXG5cbiAgICBjb25zdCB0YXJnZXRDb3VudCA9IE1hdGgubWluKDMsIDEgKyBNYXRoLmZsb29yKChzZWN0b3IgKyAxKSAvIDIpKTsgLy8gUzE6IDIsIFMyOiAyLCBTMys6IDNcbiAgICBjb25zdCBzcXVhbGxDb3VudCA9IE1hdGgubWluKDMsIDEgKyBNYXRoLmZsb29yKHNlY3RvciAvIDIpKTsgLy8gUzE6IDEsIFMyLTM6IDIsIFM0KzogM1xuXG4gICAgaWYgKHNlY3RvciA9PT0gMSkge1xuICAgICAgLy8gRnJpZW5kbHkgaW50cm86IHR3byB0YXJnZXRzIGNvbWZvcnRhYmx5IGluc2lkZS9uZWFyIGEgY2FyZGlvaWQgbG9iZSwgMSBzbG93IHNxdWFsbCBvcHBvc2l0ZVxuICAgICAgdGhpcy50YXJnZXRzLnB1c2godGhpcy5jcmVhdGVUYXJnZXQoMi42LCAwLjcyLCBmYWxzZSwgMCkpO1xuICAgICAgdGhpcy50YXJnZXRzLnB1c2godGhpcy5jcmVhdGVUYXJnZXQoMi4xLCAwLjI1LCBmYWxzZSwgMCkpO1xuICAgICAgdGhpcy5zcXVhbGxzLnB1c2godGhpcy5jcmVhdGVTcXVhbGwoMy4yLCBNYXRoLlBJICogMS4xOCwgMC43MiwgMC4xNCkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIEV2ZW4gc2VjdG9ycyBlbmNvdXJhZ2UgUm9zZSBzeW1tZXRyeTsgb2RkIHNlY3RvcnMgbWl4IGFzeW1tZXRyaWMgY2x1c3RlcnNcbiAgICBjb25zdCBiYXNlQW5nbGUgPSBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDI7XG4gICAgY29uc3QgdXNlUm9zZUxheW91dCA9IHNlY3RvciAlIDIgPT09IDA7XG4gICAgY29uc3QgcGV0YWxTdGVwID0gKE1hdGguUEkgKiAyKSAvIChzZWN0b3IgPT09IDIgPyAzIDogNCk7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRhcmdldENvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IHVzZVJvc2VMYXlvdXRcbiAgICAgICAgPyBiYXNlQW5nbGUgKyBpICogcGV0YWxTdGVwICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMC4xNFxuICAgICAgICA6IGJhc2VBbmdsZSArIChpIC0gMC41KSAqIDAuODUgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjM7XG4gICAgICBjb25zdCByID0gMS42ICsgTWF0aC5yYW5kb20oKSAqIE1hdGgubWluKDIuMywgMS41ICsgdGhpcy51cGdyYWRlcy5vcHRpY3MgKiAwLjM1KTtcbiAgICAgIGNvbnN0IGRyaWZ0ID0gc2VjdG9yID49IDMgPyAoTWF0aC5yYW5kb20oKSA8IDAuNSA/IDEgOiAtMSkgKiAoMC4wNCArIHNlY3RvciAqIDAuMDEyKSA6IDA7XG4gICAgICB0aGlzLnRhcmdldHMucHVzaCh0aGlzLmNyZWF0ZVRhcmdldChyLCBhbmcsIGkgPT09IHRhcmdldENvdW50IC0gMSAmJiBzZWN0b3IgPj0gMiwgZHJpZnQpKTtcbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHNxdWFsbENvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IGJhc2VBbmdsZSArIE1hdGguUEkgKyBpICogKChNYXRoLlBJICogMS4zKSAvIHNxdWFsbENvdW50KTtcbiAgICAgIGNvbnN0IHIgPSAyLjEgKyAoaSAlIDIpICogMS4xNTtcbiAgICAgIGNvbnN0IGRpciA9IGkgJSAyID09PSAwID8gMSA6IC0xO1xuICAgICAgY29uc3Qgc3BlZWQgPSBkaXIgKiAoMC4xNCArIE1hdGgubWluKDAuMjQsIHNlY3RvciAqIDAuMDMpKTtcbiAgICAgIGNvbnN0IHNpemUgPSBNYXRoLm1pbigwLjkyLCAwLjY4ICsgc2VjdG9yICogMC4wMyk7XG4gICAgICB0aGlzLnNxdWFsbHMucHVzaCh0aGlzLmNyZWF0ZVNxdWFsbChyLCBhbmcsIHNpemUsIHNwZWVkKSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzcGF3blJlcGxhY2VtZW50VGFyZ2V0KCk6IHZvaWQge1xuICAgIGNvbnN0IG1heFIgPSBNYXRoLm1pbig0LjMsIDIuOCArIHRoaXMudXBncmFkZXMub3B0aWNzICogMC40NSk7XG4gICAgbGV0IGJlc3RBbmdsZSA9IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMjtcbiAgICBsZXQgYmVzdFIgPSAxLjUgKyBNYXRoLnJhbmRvbSgpICogKG1heFIgLSAxLjUpO1xuXG4gICAgLy8gUGljayBhIHNwb3QgcmVhc29uYWJseSBzZXBhcmF0ZWQgZnJvbSBleGlzdGluZyB0YXJnZXRzIGFuZCBzcXVhbGxzXG4gICAgZm9yIChsZXQgYXR0ZW1wdCA9IDA7IGF0dGVtcHQgPCAxMjsgYXR0ZW1wdCsrKSB7XG4gICAgICBjb25zdCBjYW5kQW5nID0gTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyO1xuICAgICAgY29uc3QgY2FuZFIgPSAxLjMgKyBNYXRoLnJhbmRvbSgpICogKG1heFIgLSAxLjMpO1xuICAgICAgY29uc3QgY3AgPSBwb2xhclRvUmVjdChjYW5kUiwgY2FuZEFuZyk7XG5cbiAgICAgIGxldCB0b29DbG9zZSA9IGZhbHNlO1xuICAgICAgZm9yIChjb25zdCB0IG9mIHRoaXMudGFyZ2V0cykge1xuICAgICAgICBjb25zdCB0cCA9IHBvbGFyVG9SZWN0KHQuciwgdC50aGV0YVJhZCk7XG4gICAgICAgIGlmIChNYXRoLmh5cG90KGNwLnggLSB0cC54LCBjcC55IC0gdHAueSkgPCAxLjM1KSB7XG4gICAgICAgICAgdG9vQ2xvc2UgPSB0cnVlO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAoIXRvb0Nsb3NlKSB7XG4gICAgICAgIGZvciAoY29uc3QgcyBvZiB0aGlzLnNxdWFsbHMpIHtcbiAgICAgICAgICBjb25zdCBzcCA9IHBvbGFyVG9SZWN0KHMuciwgcy50aGV0YVJhZCk7XG4gICAgICAgICAgaWYgKE1hdGguaHlwb3QoY3AueCAtIHNwLngsIGNwLnkgLSBzcC55KSA8IHMucmFkaXVzICsgMC44NSkge1xuICAgICAgICAgICAgdG9vQ2xvc2UgPSB0cnVlO1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAoIXRvb0Nsb3NlKSB7XG4gICAgICAgIGJlc3RBbmdsZSA9IGNhbmRBbmc7XG4gICAgICAgIGJlc3RSID0gY2FuZFI7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH1cblxuICAgIGNvbnN0IGRyaWZ0ID0gdGhpcy5zZWN0b3IgPj0gMyA/IChNYXRoLnJhbmRvbSgpIDwgMC41ID8gMSA6IC0xKSAqICgwLjA0ICsgdGhpcy5zZWN0b3IgKiAwLjAxKSA6IDA7XG4gICAgY29uc3QgaXNQcmlvcml0eSA9IE1hdGgucmFuZG9tKCkgPCAwLjI4ICsgdGhpcy5zZWN0b3IgKiAwLjA0O1xuICAgIHRoaXMudGFyZ2V0cy5wdXNoKHRoaXMuY3JlYXRlVGFyZ2V0KGJlc3RSLCBiZXN0QW5nbGUsIGlzUHJpb3JpdHksIGRyaWZ0KSk7XG4gIH1cblxuICBwcml2YXRlIHNwYXduQ2FwdHVyZUJ1cnN0KHI6IG51bWJlciwgdGhldGFSYWQ6IG51bWJlciwgY29sb3I6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IHsgeCwgeSB9ID0gcG9sYXJUb1JlY3QociwgdGhldGFSYWQpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTY7IGkrKykge1xuICAgICAgY29uc3QgYSA9IChpIC8gMTYpICogTWF0aC5QSSAqIDIgKyBNYXRoLnJhbmRvbSgpICogMC4yNTtcbiAgICAgIGNvbnN0IHNwZCA9IDAuNyArIE1hdGgucmFuZG9tKCkgKiAxLjk7XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgeCxcbiAgICAgICAgeSxcbiAgICAgICAgdng6IE1hdGguY29zKGEpICogc3BkLFxuICAgICAgICB2eTogTWF0aC5zaW4oYSkgKiBzcGQsXG4gICAgICAgIGNvbG9yLFxuICAgICAgICBzaXplOiAyLjIgKyBNYXRoLnJhbmRvbSgpICogMi40LFxuICAgICAgICBsaWZlOiAwLjY1ICsgTWF0aC5yYW5kb20oKSAqIDAuMzUsXG4gICAgICAgIG1heExpZmU6IDEuMCxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25GbG9hdGluZ1RleHQoeDogbnVtYmVyLCB5OiBudW1iZXIsIHRleHQ6IHN0cmluZywgY29sb3I6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuZmxvYXRpbmdUZXh0cy5wdXNoKHtcbiAgICAgIHgsXG4gICAgICB5LFxuICAgICAgdGV4dCxcbiAgICAgIGNvbG9yLFxuICAgICAgbGlmZTogMS4zNSxcbiAgICAgIG1heExpZmU6IDEuMzUsXG4gICAgfSk7XG4gIH1cblxuICBzdGVwKGR0UmF3OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWF4KDAsIE1hdGgubWluKGR0UmF3LCAwLjEpKTtcbiAgICB0aGlzLmVsYXBzZWQgKz0gZHQ7XG5cbiAgICAvLyBSb3RhdGUgcmFkYXIgc3dlZXAgYXJtIHNtb290aGx5IChldmVuIG9uIHRpdGxlIHNjcmVlbiEpXG4gICAgY29uc3QgcHJldlN3ZWVwID0gdGhpcy5zd2VlcEFuZ2xlUmFkO1xuICAgIGNvbnN0IHN3ZWVwU3BlZWQgPSB0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnID8gMS41NSA6IDAuOTU7IC8vIHJhZC9zXG4gICAgdGhpcy5zd2VlcEFuZ2xlUmFkID0gbm9ybWFsaXplQW5nbGVSYWQodGhpcy5zd2VlcEFuZ2xlUmFkICsgc3dlZXBTcGVlZCAqIGR0KTtcblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgICAgLy8gR2VudGxlIGxpdmluZyBkZW1vIGFuaW1hdGlvbiBiZWhpbmQgdGl0bGUgb3ZlcmxheVxuICAgICAgdGhpcy5jdXJ2ZS50aGV0YTBEZWcgPSBub3JtYWxpemVBbmdsZURlZyh0aGlzLmN1cnZlLnRoZXRhMERlZyArIDE0ICogZHQpO1xuICAgICAgdGhpcy5jdXJ2ZS5hID0gMS44ICsgTWF0aC5zaW4odGhpcy5lbGFwc2VkICogMC43KSAqIDAuMzU7XG4gICAgICBmb3IgKGNvbnN0IHMgb2YgdGhpcy5zcXVhbGxzKSB7XG4gICAgICAgIHMudGhldGFSYWQgPSBub3JtYWxpemVBbmdsZVJhZChzLnRoZXRhUmFkICsgcy5hbmd1bGFyVmVsICogZHQpO1xuICAgICAgICBzLm92ZXJsYXBwaW5nID0gY2hlY2tTcXVhbGxPdmVybGFwKHMsIHRoaXMuY3VydmUpO1xuICAgICAgfVxuICAgICAgZm9yIChjb25zdCB0IG9mIHRoaXMudGFyZ2V0cykge1xuICAgICAgICB0LmxvY2tlZCA9IGlzUG9pbnRJbkxvYmUodC5yLCB0LnRoZXRhUmFkLCB0aGlzLmN1cnZlKTtcbiAgICAgICAgaWYgKHRoaXMuZGlkU3dlZXBDcm9zcyhwcmV2U3dlZXAsIHRoaXMuc3dlZXBBbmdsZVJhZCwgdC50aGV0YVJhZCkpIHtcbiAgICAgICAgICB0LnBpbmdGbGFzaCA9IDEuMDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0LnBpbmdGbGFzaCA9IE1hdGgubWF4KDAsIHQucGluZ0ZsYXNoIC0gZHQgKiAxLjQpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zZWN0b3JCYW5uZXJUaW1lciA+IDApIHtcbiAgICAgIHRoaXMuc2VjdG9yQmFubmVyVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLnNlY3RvckJhbm5lclRpbWVyIC0gZHQpO1xuICAgIH1cbiAgICB0aGlzLmludGVyZmVyZW5jZUZsYXNoID0gTWF0aC5tYXgoMCwgdGhpcy5pbnRlcmZlcmVuY2VGbGFzaCAtIGR0ICogMi4yKTtcbiAgICB0aGlzLnNoaWVsZEdsb3cgPSBNYXRoLm1heCgwLCB0aGlzLnNoaWVsZEdsb3cgLSBkdCAqIDEuNik7XG5cbiAgICAvLyAxLiBVcGRhdGUgc3F1YWxscyBhbmQgZGV0ZWN0IG92ZXJsYXAgdnMgY2xlYW4gYmxvY2tcbiAgICBsZXQgb3ZlcmxhcHBpbmdDb3VudCA9IDA7XG4gICAgZm9yIChjb25zdCBzIG9mIHRoaXMuc3F1YWxscykge1xuICAgICAgcy50aGV0YVJhZCA9IG5vcm1hbGl6ZUFuZ2xlUmFkKHMudGhldGFSYWQgKyBzLmFuZ3VsYXJWZWwgKiBkdCk7XG4gICAgICBzLnIgPSBNYXRoLm1heChcbiAgICAgICAgMS4xLFxuICAgICAgICBNYXRoLm1pbig0LjQsIHMucmFkaWFsQmFzZSArIE1hdGguc2luKHRoaXMuZWxhcHNlZCAqIHMucmFkaWFsRnJlcSArIHMucGhhc2UpICogcy5yYWRpYWxBbXApLFxuICAgICAgKTtcbiAgICAgIHMub3ZlcmxhcHBpbmcgPSBjaGVja1NxdWFsbE92ZXJsYXAocywgdGhpcy5jdXJ2ZSk7XG4gICAgICBzLnNoaWVsZFB1bHNlID0gTWF0aC5tYXgoMCwgcy5zaGllbGRQdWxzZSAtIGR0ICogMS4yKTtcblxuICAgICAgaWYgKHMub3ZlcmxhcHBpbmcpIHtcbiAgICAgICAgb3ZlcmxhcHBpbmdDb3VudCsrO1xuICAgICAgICBzLmJsb2NrZWRUaW1lID0gTWF0aC5tYXgoMCwgcy5ibG9ja2VkVGltZSAtIGR0ICogMik7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBzLmJsb2NrZWRUaW1lICs9IGR0O1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmIChvdmVybGFwcGluZ0NvdW50ID4gMCkge1xuICAgICAgY29uc3Qgc2hpZWxkUmVkdWN0aW9uID0gMSAtICh0aGlzLnVwZ3JhZGVzLnNoaWVsZCAtIDEpICogMC4yOyAvLyAxLjAsIDAuOCwgMC42LCAwLjRcbiAgICAgIGNvbnN0IGRyYWluID0gb3ZlcmxhcHBpbmdDb3VudCAqIDcuOCAqIHNoaWVsZFJlZHVjdGlvbiAqIGR0O1xuICAgICAgdGhpcy5zdGFiaWxpdHkgPSBNYXRoLm1heCgwLCB0aGlzLnN0YWJpbGl0eSAtIGRyYWluKTtcbiAgICAgIHRoaXMuaW50ZXJmZXJlbmNlRmxhc2ggPSBNYXRoLm1pbigxLCB0aGlzLmludGVyZmVyZW5jZUZsYXNoICsgZHQgKiA0LjUpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5SW50ZXJmZXJlbmNlQnV6eigpO1xuICAgIH1cblxuICAgIC8vIDIuIEV2YWx1YXRlIHRhcmdldHMgKGxvY2stb24gcHJvZ3Jlc3MsIGRlY2F5LCByYWRhciBzd2VlcCBwaW5nKVxuICAgIGxldCBhY3RpdmVMb2NrcyA9IDA7XG4gICAgZm9yIChjb25zdCB0IG9mIHRoaXMudGFyZ2V0cykge1xuICAgICAgdC5hZ2UgKz0gZHQ7XG4gICAgICBpZiAodC5kcmlmdFNwZWVkICE9PSAwKSB7XG4gICAgICAgIHQudGhldGFSYWQgPSBub3JtYWxpemVBbmdsZVJhZCh0LnRoZXRhUmFkICsgdC5kcmlmdFNwZWVkICogZHQpO1xuICAgICAgfVxuICAgICAgdC5sb2NrZWQgPSBpc1BvaW50SW5Mb2JlKHQuciwgdC50aGV0YVJhZCwgdGhpcy5jdXJ2ZSk7XG4gICAgICBpZiAodC5sb2NrZWQpIGFjdGl2ZUxvY2tzKys7XG5cbiAgICAgIGlmICh0aGlzLmRpZFN3ZWVwQ3Jvc3MocHJldlN3ZWVwLCB0aGlzLnN3ZWVwQW5nbGVSYWQsIHQudGhldGFSYWQpKSB7XG4gICAgICAgIHQucGluZ0ZsYXNoID0gMS4wO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlTd2VlcFBpbmcodC5yIC8gTUFYX1JBREFSX1IsIHQubG9ja2VkKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHQucGluZ0ZsYXNoID0gTWF0aC5tYXgoMCwgdC5waW5nRmxhc2ggLSBkdCAqIDEuNik7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gQ2xlYW4tYmxvY2sgc2hpZWxkIHJld2FyZCB3aGVuIGFjdGl2ZWx5IGxvY2tpbmcgdGFyZ2V0cyB3aGlsZSBrZWVwaW5nIHNxdWFsbHMgb3V0IVxuICAgIGZvciAoY29uc3QgcyBvZiB0aGlzLnNxdWFsbHMpIHtcbiAgICAgIGlmICghcy5vdmVybGFwcGluZyAmJiBzLmJsb2NrZWRUaW1lID49IDMuMiAmJiAoYWN0aXZlTG9ja3MgPiAwIHx8IHMuciA8PSAzLjgpKSB7XG4gICAgICAgIHMuYmxvY2tlZFRpbWUgPSAwO1xuICAgICAgICBzLnNoaWVsZFB1bHNlID0gMS4wO1xuICAgICAgICB0aGlzLnNoaWVsZEdsb3cgPSAxLjA7XG4gICAgICAgIGNvbnN0IHNoaWVsZEJvbnVzID0gTWF0aC5yb3VuZCg1ICogKDEgKyAodGhpcy51cGdyYWRlcy5zaGllbGQgLSAxKSAqIDAuMzUpKTtcbiAgICAgICAgdGhpcy5kYXRhICs9IHNoaWVsZEJvbnVzO1xuICAgICAgICB0aGlzLnNjb3JlICs9IDM1ICsgdGhpcy5zZWN0b3IgKiAxMDtcbiAgICAgICAgdGhpcy5zdGFiaWxpdHkgPSBNYXRoLm1pbigxMDAsIHRoaXMuc3RhYmlsaXR5ICsgMS41KTtcbiAgICAgICAgY29uc3QgcG9zID0gcG9sYXJUb1JlY3Qocy5yLCBzLnRoZXRhUmFkKTtcbiAgICAgICAgdGhpcy5zcGF3bkZsb2F0aW5nVGV4dChwb3MueCwgcG9zLnkgKyAwLjM1LCBgU0hJRUxEICske3NoaWVsZEJvbnVzfSBEQVRBYCwgJyMzNGY1YTgnKTtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5U2hpZWxkQmxvY2soKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBhbXBMb2NrTXVsdCA9IDEgKyAodGhpcy51cGdyYWRlcy5hbXBsaWZpZXIgLSAxKSAqIDAuMjU7XG4gICAgY29uc3QgYW1wRGVjYXlNdWx0ID0gMSAtICh0aGlzLnVwZ3JhZGVzLmFtcGxpZmllciAtIDEpICogMC4xNTtcbiAgICBjb25zdCBtdWx0aUxvY2tCb251cyA9IGFjdGl2ZUxvY2tzID49IDIgPyAxLjIyIDogMS4wO1xuICAgIGNvbnN0IGludGVyZmVyZW5jZVBlbmFsdHkgPSBvdmVybGFwcGluZ0NvdW50ID4gMCA/IDAuNDUgOiAxLjA7XG5cbiAgICBjb25zdCBjYXB0dXJlZElkcyA9IG5ldyBTZXQ8bnVtYmVyPigpO1xuICAgIGNvbnN0IGxvc3RJZHMgPSBuZXcgU2V0PG51bWJlcj4oKTtcblxuICAgIGZvciAoY29uc3QgdCBvZiB0aGlzLnRhcmdldHMpIHtcbiAgICAgIGlmICh0LmxvY2tlZCkge1xuICAgICAgICBjb25zdCByYXRlID0gKHQuaXNQcmlvcml0eSA/IDIxIDogMjUpICogYW1wTG9ja011bHQgKiBtdWx0aUxvY2tCb251cyAqIGludGVyZmVyZW5jZVBlbmFsdHk7XG4gICAgICAgIHQubG9ja1Byb2dyZXNzID0gTWF0aC5taW4oMTAwLCB0LmxvY2tQcm9ncmVzcyArIHJhdGUgKiBkdCk7XG4gICAgICAgIHQuc2lnbmFsSGVhbHRoID0gTWF0aC5taW4oMTAwLCB0LnNpZ25hbEhlYWx0aCArIDI0ICogZHQpO1xuXG4gICAgICAgIGlmICh0LmxvY2tQcm9ncmVzcyA+PSAxMDApIHtcbiAgICAgICAgICBjYXB0dXJlZElkcy5hZGQodC5pZCk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IGJhc2VEZWNheSA9ICg0LjYgKyBNYXRoLm1pbigzLjUsICh0aGlzLnNlY3RvciAtIDEpICogMC42NSkpICogYW1wRGVjYXlNdWx0O1xuICAgICAgICB0LnNpZ25hbEhlYWx0aCA9IE1hdGgubWF4KDAsIHQuc2lnbmFsSGVhbHRoIC0gYmFzZURlY2F5ICogZHQpO1xuICAgICAgICB0LmxvY2tQcm9ncmVzcyA9IE1hdGgubWF4KDAsIHQubG9ja1Byb2dyZXNzIC0gNi41ICogZHQpO1xuXG4gICAgICAgIGlmICh0LnNpZ25hbEhlYWx0aCA8PSAwKSB7XG4gICAgICAgICAgbG9zdElkcy5hZGQodC5pZCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBQcm9jZXNzIGNhcHR1cmVkIHRhcmdldHNcbiAgICBpZiAoY2FwdHVyZWRJZHMuc2l6ZSA+IDApIHtcbiAgICAgIGZvciAoY29uc3QgdCBvZiB0aGlzLnRhcmdldHMpIHtcbiAgICAgICAgaWYgKCFjYXB0dXJlZElkcy5oYXModC5pZCkpIGNvbnRpbnVlO1xuICAgICAgICBjb25zdCBiYXNlRGF0YSA9IHQuaXNQcmlvcml0eSA/IDM1IDogMjI7XG4gICAgICAgIGNvbnN0IGJvbnVzRGF0YSA9IGFjdGl2ZUxvY2tzID49IDIgPyA4IDogMDtcbiAgICAgICAgY29uc3QgZ2FpbmVkRGF0YSA9IGJhc2VEYXRhICsgYm9udXNEYXRhICsgKHRoaXMuc2VjdG9yIC0gMSkgKiAzO1xuICAgICAgICBjb25zdCBnYWluZWRTY29yZSA9ICh0LmlzUHJpb3JpdHkgPyAxODAgOiAxMjApICogKGFjdGl2ZUxvY2tzID49IDIgPyAxLjUgOiAxKSArIHRoaXMuc2VjdG9yICogMzA7XG5cbiAgICAgICAgdGhpcy5kYXRhICs9IGdhaW5lZERhdGE7XG4gICAgICAgIHRoaXMuc2NvcmUgKz0gTWF0aC5yb3VuZChnYWluZWRTY29yZSk7XG4gICAgICAgIHRoaXMuc2VjdG9yTG9ja2VkKys7XG4gICAgICAgIHRoaXMudG90YWxMb2NrZWQrKztcbiAgICAgICAgdGhpcy5saWZldGltZUxvY2tlZCsrO1xuICAgICAgICB0aGlzLnN0YWJpbGl0eSA9IE1hdGgubWluKDEwMCwgdGhpcy5zdGFiaWxpdHkgKyA0KTtcblxuICAgICAgICBjb25zdCBjb2xvciA9IHQuaXNQcmlvcml0eSA/ICcjZmJiZjI0JyA6ICcjMzhmMmZmJztcbiAgICAgICAgY29uc3QgcG9zID0gcG9sYXJUb1JlY3QodC5yLCB0LnRoZXRhUmFkKTtcbiAgICAgICAgdGhpcy5zcGF3bkNhcHR1cmVCdXJzdCh0LnIsIHQudGhldGFSYWQsIGNvbG9yKTtcbiAgICAgICAgdGhpcy5zcGF3bkZsb2F0aW5nVGV4dChwb3MueCwgcG9zLnkgKyAwLjI1LCBgKyR7Z2FpbmVkRGF0YX0gREFUQWAsIGNvbG9yKTtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5TG9ja0NoaW1lKGFjdGl2ZUxvY2tzKTtcbiAgICAgIH1cblxuICAgICAgdGhpcy50YXJnZXRzID0gdGhpcy50YXJnZXRzLmZpbHRlcigodCkgPT4gIWNhcHR1cmVkSWRzLmhhcyh0LmlkKSk7XG4gICAgICB0aGlzLnBlcnNpc3RSZWNvcmRzKCk7XG5cbiAgICAgIC8vIENoZWNrIFNlY3RvciBDbGVhclxuICAgICAgaWYgKHRoaXMuc2VjdG9yTG9ja2VkID49IHRoaXMuc2VjdG9yUXVvdGEpIHtcbiAgICAgICAgdGhpcy5hZHZhbmNlU2VjdG9yKCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBkZXNpcmVkVGFyZ2V0cyA9IE1hdGgubWluKDMsIDEgKyBNYXRoLmZsb29yKCh0aGlzLnNlY3RvciArIDEpIC8gMikpO1xuICAgICAgICB3aGlsZSAodGhpcy50YXJnZXRzLmxlbmd0aCA8IGRlc2lyZWRUYXJnZXRzKSB7XG4gICAgICAgICAgdGhpcy5zcGF3blJlcGxhY2VtZW50VGFyZ2V0KCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBQcm9jZXNzIGRlY2F5ZWQvbG9zdCB0YXJnZXRzXG4gICAgaWYgKGxvc3RJZHMuc2l6ZSA+IDApIHtcbiAgICAgIGZvciAoY29uc3QgdCBvZiB0aGlzLnRhcmdldHMpIHtcbiAgICAgICAgaWYgKCFsb3N0SWRzLmhhcyh0LmlkKSkgY29udGludWU7XG4gICAgICAgIHRoaXMuc3RhYmlsaXR5ID0gTWF0aC5tYXgoMCwgdGhpcy5zdGFiaWxpdHkgLSAxMik7XG4gICAgICAgIGNvbnN0IHBvcyA9IHBvbGFyVG9SZWN0KHQuciwgdC50aGV0YVJhZCk7XG4gICAgICAgIHRoaXMuc3Bhd25GbG9hdGluZ1RleHQocG9zLngsIHBvcy55ICsgMC4yLCAnU0lHTkFMIEZBREVEIC0xMiUnLCAnI2ZmNWM1YycpO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlTaWduYWxMb3N0KCk7XG4gICAgICB9XG4gICAgICB0aGlzLnRhcmdldHMgPSB0aGlzLnRhcmdldHMuZmlsdGVyKCh0KSA9PiAhbG9zdElkcy5oYXModC5pZCkpO1xuICAgICAgY29uc3QgZGVzaXJlZFRhcmdldHMgPSBNYXRoLm1pbigzLCAxICsgTWF0aC5mbG9vcigodGhpcy5zZWN0b3IgKyAxKSAvIDIpKTtcbiAgICAgIHdoaWxlICh0aGlzLnRhcmdldHMubGVuZ3RoIDwgZGVzaXJlZFRhcmdldHMpIHtcbiAgICAgICAgdGhpcy5zcGF3blJlcGxhY2VtZW50VGFyZ2V0KCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIHBhcnRpY2xlcyAmIGZsb2F0aW5nIHRleHRzXG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGFydGljbGVzKSB7XG4gICAgICBwLnggKz0gcC52eCAqIGR0O1xuICAgICAgcC55ICs9IHAudnkgKiBkdDtcbiAgICAgIHAudnggKj0gMC45NDtcbiAgICAgIHAudnkgKj0gMC45NDtcbiAgICAgIHAubGlmZSAtPSBkdDtcbiAgICB9XG4gICAgdGhpcy5wYXJ0aWNsZXMgPSB0aGlzLnBhcnRpY2xlcy5maWx0ZXIoKHApID0+IHAubGlmZSA+IDApO1xuXG4gICAgZm9yIChjb25zdCBmdCBvZiB0aGlzLmZsb2F0aW5nVGV4dHMpIHtcbiAgICAgIGZ0LnkgKz0gMC40OCAqIGR0O1xuICAgICAgZnQubGlmZSAtPSBkdDtcbiAgICB9XG4gICAgdGhpcy5mbG9hdGluZ1RleHRzID0gdGhpcy5mbG9hdGluZ1RleHRzLmZpbHRlcigoZnQpID0+IGZ0LmxpZmUgPiAwKTtcblxuICAgIC8vIENoZWNrIGdhbWUgb3ZlclxuICAgIGlmICh0aGlzLnN0YWJpbGl0eSA8PSAwKSB7XG4gICAgICB0aGlzLnN0YWJpbGl0eSA9IDA7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgICB0aGlzLnBlcnNpc3RSZWNvcmRzKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlTaWduYWxMb3N0KCk7XG4gICAgICB0aGlzLm9uU3RhdGVDaGFuZ2VkPy4oKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGFkdmFuY2VTZWN0b3IoKTogdm9pZCB7XG4gICAgY29uc3QgY2xlYXJCb251c0RhdGEgPSAyNSArIHRoaXMuc2VjdG9yICogNTtcbiAgICB0aGlzLmRhdGEgKz0gY2xlYXJCb251c0RhdGE7XG4gICAgdGhpcy5zY29yZSArPSAyNTAgKiB0aGlzLnNlY3RvcjtcbiAgICB0aGlzLnN0YWJpbGl0eSA9IE1hdGgubWluKDEwMCwgdGhpcy5zdGFiaWxpdHkgKyAxNSk7XG4gICAgdGhpcy5zZWN0b3IrKztcbiAgICB0aGlzLnNwYXduU2VjdG9yRW50aXRpZXModGhpcy5zZWN0b3IpO1xuICAgIHRoaXMuc2VjdG9yQmFubmVyVGV4dCA9IGBTRUNUT1IgJHt0aGlzLnNlY3Rvcn0gLy8gJHt0aGlzLnNlY3RvciAlIDIgPT09IDAgPyAnTVVMVEktUEVUQUwgUkVDT01NRU5ERUQnIDogJ05FVyBTSUdOQUwgQVJSQVknfWA7XG4gICAgdGhpcy5zZWN0b3JCYW5uZXJUaW1lciA9IDMuMDtcbiAgICB0aGlzLnNwYXduRmxvYXRpbmdUZXh0KDAsIDAuMywgYFNFQ1RPUiBDTEVBUiArJHtjbGVhckJvbnVzRGF0YX0gREFUQWAsICcjMzRmNWE4Jyk7XG4gICAgdGhpcy5hdWRpby5wbGF5VXBncmFkZUZhbmZhcmUodHJ1ZSk7XG4gICAgdGhpcy5wZXJzaXN0UmVjb3JkcygpO1xuICAgIHRoaXMub25TdGF0ZUNoYW5nZWQ/LigpO1xuICB9XG5cbiAgcHJpdmF0ZSBkaWRTd2VlcENyb3NzKHByZXZSYWQ6IG51bWJlciwgbmV4dFJhZDogbnVtYmVyLCB0YXJnZXRSYWQ6IG51bWJlcik6IGJvb2xlYW4ge1xuICAgIGlmIChuZXh0UmFkID49IHByZXZSYWQpIHtcbiAgICAgIHJldHVybiB0YXJnZXRSYWQgPj0gcHJldlJhZCAmJiB0YXJnZXRSYWQgPCBuZXh0UmFkO1xuICAgIH1cbiAgICByZXR1cm4gdGFyZ2V0UmFkID49IHByZXZSYWQgfHwgdGFyZ2V0UmFkIDwgbmV4dFJhZDtcbiAgfVxuXG4gIGdldFNuYXBzaG90KCk6IEdhbWVTbmFwc2hvdCB7XG4gICAgY29uc3QgYWN0aXZlTG9ja3MgPSB0aGlzLnRhcmdldHMuZmlsdGVyKCh0KSA9PiB0LmxvY2tlZCkubGVuZ3RoO1xuICAgIGNvbnN0IG92ZXJsYXBwaW5nU3F1YWxscyA9IHRoaXMuc3F1YWxscy5maWx0ZXIoKHMpID0+IHMub3ZlcmxhcHBpbmcpLmxlbmd0aDtcbiAgICBjb25zdCBibG9ja2VkU3F1YWxscyA9IHRoaXMuc3F1YWxscy5sZW5ndGggLSBvdmVybGFwcGluZ1NxdWFsbHM7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBzY29yZTogTWF0aC5mbG9vcih0aGlzLnNjb3JlKSxcbiAgICAgIGhpZ2hTY29yZTogTWF0aC5tYXgodGhpcy5oaWdoU2NvcmUsIE1hdGguZmxvb3IodGhpcy5zY29yZSkpLFxuICAgICAgbGl2ZXM6IE1hdGgubWF4KDAsIE1hdGguY2VpbCh0aGlzLnN0YWJpbGl0eSAvIDIwKSksXG4gICAgICBzdGFiaWxpdHk6IE1hdGgucm91bmQodGhpcy5zdGFiaWxpdHkpLFxuICAgICAgZGF0YTogdGhpcy5kYXRhLFxuICAgICAgc2VjdG9yOiB0aGlzLnNlY3RvcixcbiAgICAgIHNlY3RvckxvY2tlZDogdGhpcy5zZWN0b3JMb2NrZWQsXG4gICAgICBzZWN0b3JRdW90YTogdGhpcy5zZWN0b3JRdW90YSxcbiAgICAgIHRvdGFsTG9ja2VkOiB0aGlzLnRvdGFsTG9ja2VkLFxuICAgICAgYWN0aXZlTG9ja3MsXG4gICAgICBvdmVybGFwcGluZ1NxdWFsbHMsXG4gICAgICBibG9ja2VkU3F1YWxscyxcbiAgICAgIHN3ZWVwQW5nbGVSYWQ6IHRoaXMuc3dlZXBBbmdsZVJhZCxcbiAgICAgIGN1cnZlOiB7IC4uLnRoaXMuY3VydmUgfSxcbiAgICAgIHVwZ3JhZGVzOiB7IC4uLnRoaXMudXBncmFkZXMgfSxcbiAgICAgIHBsYXllcjoge1xuICAgICAgICBtb2RlOiB0aGlzLmN1cnZlLm1vZGUsXG4gICAgICAgIGE6IHRoaXMuY3VydmUuYSxcbiAgICAgICAgYjogdGhpcy5jdXJ2ZS5iLFxuICAgICAgICBuOiB0aGlzLmN1cnZlLm4sXG4gICAgICAgIHRoZXRhMERlZzogdGhpcy5jdXJ2ZS50aGV0YTBEZWcsXG4gICAgICB9LFxuICAgIH07XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBDb25zb2xlQXVkaW8gfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7XG4gIFJBRF9UT19ERUcsXG4gIGNsYXNzaWZ5Q3VydmUsXG4gIGZvcm1hdEVxdWF0aW9uLFxuICBub3JtYWxpemVBbmdsZURlZyxcbn0gZnJvbSAnLi9wb2xhck1hdGgnO1xuaW1wb3J0IHsgUmFkYXJSZW5kZXJlciB9IGZyb20gJy4vcmFkYXJSZW5kZXJlcic7XG5pbXBvcnQgeyBQb2xhclNpbXVsYXRpb24gfSBmcm9tICcuL3NpbXVsYXRpb24nO1xuaW1wb3J0IHR5cGUgeyBDdXJ2ZVBhcmFtcywgUG9pbnRlclRlbGVtZXRyeSwgVXBncmFkZUtleSB9IGZyb20gJy4vdHlwZXMnO1xuXG5mdW5jdGlvbiBtdXN0RWw8VCBleHRlbmRzIEhUTUxFbGVtZW50PihpZDogc3RyaW5nKTogVCB7XG4gIGNvbnN0IGVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoaWQpO1xuICBpZiAoIWVsKSB0aHJvdyBuZXcgRXJyb3IoYE1pc3NpbmcgRE9NIGVsZW1lbnQ6ICMke2lkfWApO1xuICByZXR1cm4gZWwgYXMgVDtcbn1cblxuY29uc3QgY2FudmFzID0gbXVzdEVsPEhUTUxDYW52YXNFbGVtZW50PigncmFkYXItY2FudmFzJyk7XG5jb25zdCByYWRhclN0YWdlID0gbXVzdEVsPEhUTUxFbGVtZW50PigncmFkYXItc3RhZ2UnKTtcbmNvbnN0IHJhZGFySGludCA9IG11c3RFbDxIVE1MRWxlbWVudD4oJ3JhZGFyLWhpbnQnKTtcblxuY29uc3QgaHVkU2VjdG9yID0gbXVzdEVsPEhUTUxFbGVtZW50PignaHVkLXNlY3RvcicpO1xuY29uc3QgaHVkU2NvcmUgPSBtdXN0RWw8SFRNTEVsZW1lbnQ+KCdodWQtc2NvcmUnKTtcbmNvbnN0IGh1ZERhdGEgPSBtdXN0RWw8SFRNTEVsZW1lbnQ+KCdodWQtZGF0YScpO1xuY29uc3QgaHVkU3RhYmlsaXR5ID0gbXVzdEVsPEhUTUxFbGVtZW50PignaHVkLXN0YWJpbGl0eScpO1xuY29uc3Qgc3RhYmlsaXR5RmlsbCA9IG11c3RFbDxIVE1MRWxlbWVudD4oJ3N0YWJpbGl0eS1maWxsJyk7XG5cbmNvbnN0IGN1cnZlQ2xhc3NFbCA9IG11c3RFbDxIVE1MRWxlbWVudD4oJ2N1cnZlLWNsYXNzJyk7XG5jb25zdCBzaWduYWxTdGF0dXNFbCA9IG11c3RFbDxIVE1MRWxlbWVudD4oJ3NpZ25hbC1zdGF0dXMnKTtcbmNvbnN0IGVxdWF0aW9uUmVhZG91dEVsID0gbXVzdEVsPEhUTUxFbGVtZW50PignZXF1YXRpb24tcmVhZG91dCcpO1xuXG5jb25zdCBidG5DYXJkaW9pZCA9IG11c3RFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ21vZGUtY2FyZGlvaWQnKTtcbmNvbnN0IGJ0blJvc2UgPSBtdXN0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdtb2RlLXJvc2UnKTtcbmNvbnN0IGJ0bk11dGUgPSBtdXN0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tbXV0ZScpO1xuY29uc3QgYnRuUGF1c2UgPSBtdXN0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tcGF1c2UnKTtcblxuY29uc3QgbGFiZWxBID0gbXVzdEVsPEhUTUxFbGVtZW50PignbGFiZWwtYScpO1xuY29uc3QgdmFsQSA9IG11c3RFbDxIVE1MRWxlbWVudD4oJ3ZhbC1hJyk7XG5jb25zdCBzbGlkZXJBID0gbXVzdEVsPEhUTUxJbnB1dEVsZW1lbnQ+KCdzbGlkZXItYScpO1xuXG5jb25zdCBsYWJlbEJOID0gbXVzdEVsPEhUTUxFbGVtZW50PignbGFiZWwtYm4nKTtcbmNvbnN0IHZhbEJOID0gbXVzdEVsPEhUTUxFbGVtZW50PigndmFsLWJuJyk7XG5jb25zdCBzbGlkZXJCTiA9IG11c3RFbDxIVE1MSW5wdXRFbGVtZW50Pignc2xpZGVyLWJuJyk7XG5cbmNvbnN0IHZhbFRoZXRhID0gbXVzdEVsPEhUTUxFbGVtZW50PigndmFsLXRoZXRhJyk7XG5jb25zdCBzbGlkZXJUaGV0YSA9IG11c3RFbDxIVE1MSW5wdXRFbGVtZW50Pignc2xpZGVyLXRoZXRhJyk7XG5cbmNvbnN0IHVwZ3JhZGVHcmlkID0gbXVzdEVsPEhUTUxFbGVtZW50PigndXBncmFkZS1ncmlkJyk7XG5cbmNvbnN0IG92ZXJsYXlUaXRsZSA9IG11c3RFbDxIVE1MRWxlbWVudD4oJ292ZXJsYXktdGl0bGUnKTtcbmNvbnN0IG92ZXJsYXlQYXVzZSA9IG11c3RFbDxIVE1MRWxlbWVudD4oJ292ZXJsYXktcGF1c2UnKTtcbmNvbnN0IG92ZXJsYXlHYW1lT3ZlciA9IG11c3RFbDxIVE1MRWxlbWVudD4oJ292ZXJsYXktZ2FtZW92ZXInKTtcblxuY29uc3QgYnRuU3RhcnQgPSBtdXN0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tc3RhcnQnKTtcbmNvbnN0IGJ0blJlc3VtZSA9IG11c3RFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1yZXN1bWUnKTtcbmNvbnN0IGJ0blJlc3RhcnRQYXVzZSA9IG11c3RFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1yZXN0YXJ0LXBhdXNlJyk7XG5jb25zdCBidG5SZXRyeSA9IG11c3RFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1yZXRyeScpO1xuXG5jb25zdCBnb1Njb3JlID0gbXVzdEVsPEhUTUxFbGVtZW50PignZ28tc2NvcmUnKTtcbmNvbnN0IGdvQmVzdCA9IG11c3RFbDxIVE1MRWxlbWVudD4oJ2dvLWJlc3QnKTtcbmNvbnN0IGdvU2VjdG9yID0gbXVzdEVsPEhUTUxFbGVtZW50PignZ28tc2VjdG9yJyk7XG5cbmNvbnN0IGF1ZGlvID0gbmV3IENvbnNvbGVBdWRpbygpO1xuY29uc3QgcmVuZGVyZXIgPSBuZXcgUmFkYXJSZW5kZXJlcihjYW52YXMpO1xuY29uc3Qgc2ltID0gbmV3IFBvbGFyU2ltdWxhdGlvbihhdWRpbywgKCkgPT4gc3luY0FsbFVJKCkpO1xuXG5jb25zdCBwb2ludGVyOiBQb2ludGVyVGVsZW1ldHJ5ID0ge1xuICBhY3RpdmU6IGZhbHNlLFxuICByOiAwLFxuICB0aGV0YURlZzogMCxcbiAgeDogMCxcbiAgeTogMCxcbn07XG5cbmxldCBkcmFnZ2luZ1JhZGFyID0gZmFsc2U7XG5jb25zdCBwcmVzc2VkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xubGV0IHByZXZHYW1lcGFkVG9nZ2xlID0gZmFsc2U7XG5sZXQgbGFzdFVpVXBncmFkZUhhc2ggPSAnJztcblxuLy8gQWRhcHQgaGludCB0ZXh0IGZvciB0b3VjaCBkZXZpY2VzXG5pZiAod2luZG93Lm1hdGNoTWVkaWE/LignKHBvaW50ZXI6IGNvYXJzZSknKS5tYXRjaGVzKSB7XG4gIHJhZGFySGludC50ZXh0Q29udGVudCA9ICdEUkFHIFJBREFSIFRPIEFJTSBcdTAzQjhcdTIwODAgXHUwMEI3IFVTRSBTTElERVJTIFRPIFNDVUxQVCc7XG59XG5cbmZ1bmN0aW9uIHVwZGF0ZU11dGVCdXR0b24oKTogdm9pZCB7XG4gIGJ0bk11dGUudGV4dENvbnRlbnQgPSBhdWRpby5pc011dGVkKCkgPyAnU0ZYIE9GRicgOiAnU0ZYIE9OJztcbn1cblxuZnVuY3Rpb24gc3luY1NsaWRlcnNGcm9tU2ltKCk6IHZvaWQge1xuICBjb25zdCBjID0gc2ltLmN1cnZlO1xuICBjb25zdCBtYXhBID0gc2ltLmdldE1heFNsaWRlckEoKTtcbiAgY29uc3QgbWluQSA9IGMubW9kZSA9PT0gJ3Jvc2UnID8gMS4wIDogMC40O1xuXG4gIHNsaWRlckEubWluID0gbWluQS50b0ZpeGVkKDEpO1xuICBzbGlkZXJBLm1heCA9IG1heEEudG9GaXhlZCgxKTtcbiAgc2xpZGVyQS5zdGVwID0gJzAuMSc7XG4gIHNsaWRlckEudmFsdWUgPSBjLmEudG9GaXhlZCgxKTtcbiAgbGFiZWxBLnRleHRDb250ZW50ID0gYy5tb2RlID09PSAnY2FyZGlvaWQnID8gJ0Jhc2UgUmFkaXVzIChhKScgOiAnUGV0YWwgQW1wbGl0dWRlIChhKSc7XG4gIHZhbEEudGV4dENvbnRlbnQgPSBjLmEudG9GaXhlZCgxKTtcblxuICBpZiAoYy5tb2RlID09PSAnY2FyZGlvaWQnKSB7XG4gICAgc2xpZGVyQk4ubWluID0gJzAnO1xuICAgIHNsaWRlckJOLm1heCA9IHNpbS5nZXRNYXhTbGlkZXJCKCkudG9GaXhlZCgxKTtcbiAgICBzbGlkZXJCTi5zdGVwID0gJzAuMSc7XG4gICAgc2xpZGVyQk4udmFsdWUgPSBjLmIudG9GaXhlZCgxKTtcbiAgICBsYWJlbEJOLnRleHRDb250ZW50ID0gJ0Nvc2luZSBMb2JlIChiKSc7XG4gICAgdmFsQk4udGV4dENvbnRlbnQgPSBjLmIudG9GaXhlZCgxKTtcbiAgfSBlbHNlIHtcbiAgICBzbGlkZXJCTi5taW4gPSAnMic7XG4gICAgc2xpZGVyQk4ubWF4ID0gU3RyaW5nKHNpbS5nZXRNYXhSb3NlTigpKTtcbiAgICBzbGlkZXJCTi5zdGVwID0gJzEnO1xuICAgIHNsaWRlckJOLnZhbHVlID0gU3RyaW5nKGMubik7XG4gICAgbGFiZWxCTi50ZXh0Q29udGVudCA9ICdQZXRhbCBGcmVxIChuKSc7XG4gICAgdmFsQk4udGV4dENvbnRlbnQgPSBTdHJpbmcoYy5uKTtcbiAgfVxuXG4gIGNvbnN0IGRlZyA9IE1hdGgucm91bmQobm9ybWFsaXplQW5nbGVEZWcoYy50aGV0YTBEZWcpKTtcbiAgc2xpZGVyVGhldGEudmFsdWUgPSBTdHJpbmcoZGVnKTtcbiAgdmFsVGhldGEudGV4dENvbnRlbnQgPSBgJHtkZWd9XHUwMEIwYDtcblxuICBidG5DYXJkaW9pZC5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBjLm1vZGUgPT09ICdjYXJkaW9pZCcpO1xuICBidG5Sb3NlLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIGMubW9kZSA9PT0gJ3Jvc2UnKTtcblxuICBlcXVhdGlvblJlYWRvdXRFbC50ZXh0Q29udGVudCA9IGZvcm1hdEVxdWF0aW9uKGMpO1xuICBjdXJ2ZUNsYXNzRWwudGV4dENvbnRlbnQgPSBjbGFzc2lmeUN1cnZlKGMpO1xufVxuXG5mdW5jdGlvbiByZW5kZXJVcGdyYWRlQnV0dG9ucygpOiB2b2lkIHtcbiAgY29uc3QgbGlzdCA9IHNpbS5nZXRVcGdyYWRlTGlzdCgpO1xuICBjb25zdCBoYXNoID0gbGlzdC5tYXAoKHUpID0+IGAke3Uua2V5fToke3UubGV2ZWx9OiR7dS5jb3N0fToke3UuY2FuQWZmb3JkfToke3UuaXNNYXh9YCkuam9pbignfCcpO1xuICBpZiAoaGFzaCA9PT0gbGFzdFVpVXBncmFkZUhhc2gpIHJldHVybjtcbiAgbGFzdFVpVXBncmFkZUhhc2ggPSBoYXNoO1xuXG4gIHVwZ3JhZGVHcmlkLmlubmVySFRNTCA9ICcnO1xuICBmb3IgKGNvbnN0IGl0ZW0gb2YgbGlzdCkge1xuICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgYnRuLmNsYXNzTmFtZSA9IGB1cGdyYWRlLWJ0biR7aXRlbS5jYW5BZmZvcmQgPyAnIGFmZm9yZGFibGUnIDogJyd9YDtcbiAgICBidG4uZGlzYWJsZWQgPSAhaXRlbS5jYW5BZmZvcmQgfHwgaXRlbS5pc01heCB8fCBzaW0uc2NyZWVuICE9PSAncGxheWluZyc7XG4gICAgYnRuLmRhdGFzZXQudXBncmFkZSA9IGl0ZW0ua2V5O1xuXG4gICAgY29uc3QgbHZUYWcgPSBpdGVtLmtleSA9PT0gJ3JlcGFpcidcbiAgICAgID8gKGl0ZW0uaXNNYXggPyAnRlVMTCcgOiBgJHtpdGVtLmNvc3R9RGApXG4gICAgICA6IChpdGVtLmlzTWF4ID8gJ01BWCcgOiBgJHtpdGVtLmNvc3R9RGApO1xuXG4gICAgY29uc3Qgc3ViTGFiZWwgPSBpdGVtLmtleSA9PT0gJ3JlcGFpcidcbiAgICAgID8gaXRlbS5sYWJlbFxuICAgICAgOiBgJHtpdGVtLmxhYmVsfSBMJHtpdGVtLmxldmVsfWA7XG5cbiAgICBidG4uaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cInVwZy10b3BcIj5cbiAgICAgICAgPHNwYW4+JHtzdWJMYWJlbH08L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwidXBnLWNvc3RcIj4ke2x2VGFnfTwvc3Bhbj5cbiAgICAgIDwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cInVwZy1kZXNjXCI+JHtpdGVtLmRlc2N9PC9kaXY+XG4gICAgYDtcbiAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBhdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgc2ltLmJ1eVVwZ3JhZGUoaXRlbS5rZXkgYXMgVXBncmFkZUtleSk7XG4gICAgfSk7XG4gICAgdXBncmFkZUdyaWQuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgfVxufVxuXG5mdW5jdGlvbiBzeW5jRHluYW1pY0h1ZCgpOiB2b2lkIHtcbiAgY29uc3Qgc25hcCA9IHNpbS5nZXRTbmFwc2hvdCgpO1xuICBodWRTZWN0b3IudGV4dENvbnRlbnQgPSBgU0VDICR7c25hcC5zZWN0b3J9IFx1MDBCNyAke3NuYXAuc2VjdG9yTG9ja2VkfS8ke3NuYXAuc2VjdG9yUXVvdGF9YDtcbiAgaHVkU2NvcmUudGV4dENvbnRlbnQgPSBTdHJpbmcoc25hcC5zY29yZSk7XG4gIGh1ZERhdGEudGV4dENvbnRlbnQgPSBTdHJpbmcoc25hcC5kYXRhKTtcbiAgaHVkU3RhYmlsaXR5LnRleHRDb250ZW50ID0gYCR7c25hcC5zdGFiaWxpdHl9JWA7XG4gIHN0YWJpbGl0eUZpbGwuc3R5bGUud2lkdGggPSBgJHtzbmFwLnN0YWJpbGl0eX0lYDtcbiAgc3RhYmlsaXR5RmlsbC5jbGFzc0xpc3QudG9nZ2xlKCd3YXJuJywgc25hcC5zdGFiaWxpdHkgPD0gMzUgfHwgc25hcC5vdmVybGFwcGluZ1NxdWFsbHMgPiAwKTtcblxuICBpZiAoc25hcC5vdmVybGFwcGluZ1NxdWFsbHMgPiAwKSB7XG4gICAgc2lnbmFsU3RhdHVzRWwudGV4dENvbnRlbnQgPSAnTk9JU0UgT1ZFUkxBUCEnO1xuICAgIHNpZ25hbFN0YXR1c0VsLmNsYXNzTmFtZSA9ICdkYW5nZXInO1xuICB9IGVsc2UgaWYgKHNuYXAuYWN0aXZlTG9ja3MgPiAwKSB7XG4gICAgc2lnbmFsU3RhdHVzRWwudGV4dENvbnRlbnQgPSBzbmFwLmFjdGl2ZUxvY2tzID49IDIgPyBgTVVMVEktTE9DSyBcdTAwRDcke3NuYXAuYWN0aXZlTG9ja3N9YCA6ICdMT0NLSU5HIFRBUkdFVCc7XG4gICAgc2lnbmFsU3RhdHVzRWwuY2xhc3NOYW1lID0gJ2xvY2tlZCc7XG4gIH0gZWxzZSB7XG4gICAgc2lnbmFsU3RhdHVzRWwudGV4dENvbnRlbnQgPSAnU0NBTk5JTkcnO1xuICAgIHNpZ25hbFN0YXR1c0VsLmNsYXNzTmFtZSA9ICcnO1xuICB9XG5cbiAgcmVuZGVyVXBncmFkZUJ1dHRvbnMoKTtcbn1cblxuZnVuY3Rpb24gc3luY092ZXJsYXlzKCk6IHZvaWQge1xuICBkb2N1bWVudC5ib2R5LmNsYXNzTGlzdC50b2dnbGUoJ3NjcmVlbi10aXRsZScsIHNpbS5zY3JlZW4gPT09ICd0aXRsZScpO1xuICBvdmVybGF5VGl0bGUuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgc2ltLnNjcmVlbiAhPT0gJ3RpdGxlJyk7XG4gIG92ZXJsYXlQYXVzZS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzaW0uc2NyZWVuICE9PSAncGF1c2VkJyk7XG4gIG92ZXJsYXlHYW1lT3Zlci5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzaW0uc2NyZWVuICE9PSAnZ2FtZW92ZXInKTtcblxuICBpZiAoc2ltLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJykge1xuICAgIGNvbnN0IHNuYXAgPSBzaW0uZ2V0U25hcHNob3QoKTtcbiAgICBnb1Njb3JlLnRleHRDb250ZW50ID0gU3RyaW5nKHNuYXAuc2NvcmUpO1xuICAgIGdvQmVzdC50ZXh0Q29udGVudCA9IFN0cmluZyhzbmFwLmhpZ2hTY29yZSk7XG4gICAgZ29TZWN0b3IudGV4dENvbnRlbnQgPSBTdHJpbmcoc25hcC5zZWN0b3IpO1xuICB9XG59XG5cbmZ1bmN0aW9uIHN5bmNBbGxVSSgpOiB2b2lkIHtcbiAgc3luY1NsaWRlcnNGcm9tU2ltKCk7XG4gIHN5bmNEeW5hbWljSHVkKCk7XG4gIHN5bmNPdmVybGF5cygpO1xuICB1cGRhdGVNdXRlQnV0dG9uKCk7XG59XG5cbi8vIFJlc2l6ZSBoYW5kbGVyXG5mdW5jdGlvbiBoYW5kbGVSZXNpemUoKTogdm9pZCB7XG4gIGNvbnN0IHJlY3QgPSByYWRhclN0YWdlLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICBpZiAocmVjdC53aWR0aCA+IDAgJiYgcmVjdC5oZWlnaHQgPiAwKSB7XG4gICAgcmVuZGVyZXIucmVzaXplKHJlY3Qud2lkdGgsIHJlY3QuaGVpZ2h0KTtcbiAgfVxufVxuXG53aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgaGFuZGxlUmVzaXplKTtcbmlmICh0eXBlb2YgUmVzaXplT2JzZXJ2ZXIgIT09ICd1bmRlZmluZWQnKSB7XG4gIGNvbnN0IHJvID0gbmV3IFJlc2l6ZU9ic2VydmVyKCgpID0+IGhhbmRsZVJlc2l6ZSgpKTtcbiAgcm8ub2JzZXJ2ZShyYWRhclN0YWdlKTtcbn1cblxuLy8gQnV0dG9uICYgU2xpZGVyIExpc3RlbmVyc1xuZnVuY3Rpb24gbGF1bmNoQ29uc29sZSgpOiB2b2lkIHtcbiAgYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgc2ltLnN0YXJ0R2FtZSgpO1xuICBzeW5jQWxsVUkoKTtcbn1cblxuYnRuU3RhcnQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBsYXVuY2hDb25zb2xlKTtcbmJ0blJldHJ5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgbGF1bmNoQ29uc29sZSk7XG5idG5SZXN1bWUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gIGF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gIHNpbS5yZXN1bWUoKTtcbn0pO1xuYnRuUmVzdGFydFBhdXNlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgbGF1bmNoQ29uc29sZSk7XG5cbmJ0bk11dGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gIGF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgdXBkYXRlTXV0ZUJ1dHRvbigpO1xufSk7XG5cbmJ0blBhdXNlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICBpZiAoc2ltLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSBzaW0ucGF1c2UoKTtcbiAgZWxzZSBpZiAoc2ltLnNjcmVlbiA9PT0gJ3BhdXNlZCcpIHNpbS5yZXN1bWUoKTtcbn0pO1xuXG5idG5DYXJkaW9pZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgc2ltLnNldEN1cnZlTW9kZSgnY2FyZGlvaWQnKTtcbn0pO1xuXG5idG5Sb3NlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICBhdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICBzaW0uc2V0Q3VydmVNb2RlKCdyb3NlJyk7XG59KTtcblxuc2xpZGVyQS5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgc2ltLnNldEN1cnZlUGFyYW1zKHsgYTogcGFyc2VGbG9hdChzbGlkZXJBLnZhbHVlKSB9LCB0cnVlKTtcbn0pO1xuXG5zbGlkZXJCTi5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgaWYgKHNpbS5jdXJ2ZS5tb2RlID09PSAnY2FyZGlvaWQnKSB7XG4gICAgc2ltLnNldEN1cnZlUGFyYW1zKHsgYjogcGFyc2VGbG9hdChzbGlkZXJCTi52YWx1ZSkgfSwgdHJ1ZSk7XG4gIH0gZWxzZSB7XG4gICAgc2ltLnNldEN1cnZlUGFyYW1zKHsgbjogcGFyc2VJbnQoc2xpZGVyQk4udmFsdWUsIDEwKSB9LCBmYWxzZSk7XG4gIH1cbn0pO1xuXG5zbGlkZXJUaGV0YS5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgc2ltLnNldEN1cnZlUGFyYW1zKHsgdGhldGEwRGVnOiBwYXJzZUZsb2F0KHNsaWRlclRoZXRhLnZhbHVlKSB9LCB0cnVlKTtcbn0pO1xuXG4vLyBEaXJlY3QgUmFkYXIgUG9pbnRlciBJbnRlcmFjdGlvbiAoSG92ZXIgVGVsZW1ldHJ5ICsgRHJhZy10by1BaW0gdGhldGEwKVxuZnVuY3Rpb24gdXBkYXRlUG9pbnRlckZyb21FdmVudChlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcbiAgY29uc3QgcCA9IHJlbmRlcmVyLnNjcmVlblRvUG9sYXIoZS5jbGllbnRYLCBlLmNsaWVudFkpO1xuICBwb2ludGVyLmFjdGl2ZSA9IHAuaW5zaWRlO1xuICBwb2ludGVyLnIgPSBwLnI7XG4gIHBvaW50ZXIudGhldGFEZWcgPSBub3JtYWxpemVBbmdsZURlZyhwLnRoZXRhUmFkICogUkFEX1RPX0RFRyk7XG4gIHBvaW50ZXIueCA9IHAueDtcbiAgcG9pbnRlci55ID0gcC55O1xuXG4gIGlmIChkcmFnZ2luZ1JhZGFyICYmIHNpbS5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgIHNpbS5zZXRDdXJ2ZVBhcmFtcyh7IHRoZXRhMERlZzogcG9pbnRlci50aGV0YURlZyB9LCB0cnVlKTtcbiAgfVxufVxuXG5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICBhdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICBpZiAoc2ltLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gIGRyYWdnaW5nUmFkYXIgPSB0cnVlO1xuICBjYW52YXMuc2V0UG9pbnRlckNhcHR1cmUoZS5wb2ludGVySWQpO1xuICB1cGRhdGVQb2ludGVyRnJvbUV2ZW50KGUpO1xufSk7XG5cbmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gIHVwZGF0ZVBvaW50ZXJGcm9tRXZlbnQoZSk7XG59KTtcblxuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIChlKSA9PiB7XG4gIGRyYWdnaW5nUmFkYXIgPSBmYWxzZTtcbiAgaWYgKGNhbnZhcy5oYXNQb2ludGVyQ2FwdHVyZShlLnBvaW50ZXJJZCkpIHtcbiAgICBjYW52YXMucmVsZWFzZVBvaW50ZXJDYXB0dXJlKGUucG9pbnRlcklkKTtcbiAgfVxufSk7XG5cbmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybGVhdmUnLCAoKSA9PiB7XG4gIGlmICghZHJhZ2dpbmdSYWRhcikgcG9pbnRlci5hY3RpdmUgPSBmYWxzZTtcbn0pO1xuXG4vLyBLZXlib2FyZCBDb250cm9sc1xud2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICBjb25zdCBjb2RlID0gZS5jb2RlO1xuICBpZiAoc2ltLnNjcmVlbiA9PT0gJ3RpdGxlJyAmJiAoY29kZSA9PT0gJ0VudGVyJyB8fCBjb2RlID09PSAnU3BhY2UnKSkge1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICBsYXVuY2hDb25zb2xlKCk7XG4gICAgcmV0dXJuO1xuICB9XG4gIGlmIChzaW0uc2NyZWVuID09PSAnZ2FtZW92ZXInICYmIChjb2RlID09PSAnRW50ZXInIHx8IGNvZGUgPT09ICdTcGFjZScpKSB7XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGxhdW5jaENvbnNvbGUoKTtcbiAgICByZXR1cm47XG4gIH1cbiAgaWYgKGNvZGUgPT09ICdLZXlNJykge1xuICAgIGF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICB1cGRhdGVNdXRlQnV0dG9uKCk7XG4gICAgcmV0dXJuO1xuICB9XG4gIGlmIChjb2RlID09PSAnS2V5UCcgfHwgY29kZSA9PT0gJ0VzY2FwZScpIHtcbiAgICBpZiAoc2ltLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSBzaW0ucGF1c2UoKTtcbiAgICBlbHNlIGlmIChzaW0uc2NyZWVuID09PSAncGF1c2VkJykgc2ltLnJlc3VtZSgpO1xuICAgIHJldHVybjtcbiAgfVxuICBpZiAoc2ltLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIChjb2RlID09PSAnVGFiJyB8fCBjb2RlID09PSAnS2V5QycpKSB7XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIHNpbS5zZXRDdXJ2ZU1vZGUoc2ltLmN1cnZlLm1vZGUgPT09ICdjYXJkaW9pZCcgPyAncm9zZScgOiAnY2FyZGlvaWQnKTtcbiAgICByZXR1cm47XG4gIH1cbiAgaWYgKHNpbS5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiBzaW0uY3VydmUubW9kZSA9PT0gJ3Jvc2UnKSB7XG4gICAgaWYgKGNvZGUgPT09ICdLZXlRJykge1xuICAgICAgc2ltLnNldEN1cnZlUGFyYW1zKHsgbjogc2ltLmN1cnZlLm4gLSAxIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoY29kZSA9PT0gJ0tleUUnKSB7XG4gICAgICBzaW0uc2V0Q3VydmVQYXJhbXMoeyBuOiBzaW0uY3VydmUubiArIDEgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICB9XG4gIHByZXNzZWRLZXlzLmFkZChjb2RlKTtcbn0pO1xuXG53aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5dXAnLCAoZSkgPT4ge1xuICBwcmVzc2VkS2V5cy5kZWxldGUoZS5jb2RlKTtcbn0pO1xuXG5mdW5jdGlvbiBhcHBseUNvbnRpbnVvdXNJbnB1dChkdDogbnVtYmVyKTogdm9pZCB7XG4gIGlmIChzaW0uc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcblxuICBsZXQgZFRoZXRhID0gMDtcbiAgbGV0IGRBID0gMDtcbiAgbGV0IGRCID0gMDtcblxuICBpZiAocHJlc3NlZEtleXMuaGFzKCdBcnJvd0xlZnQnKSB8fCBwcmVzc2VkS2V5cy5oYXMoJ0tleUEnKSkgZFRoZXRhICs9IDExNSAqIGR0O1xuICBpZiAocHJlc3NlZEtleXMuaGFzKCdBcnJvd1JpZ2h0JykgfHwgcHJlc3NlZEtleXMuaGFzKCdLZXlEJykpIGRUaGV0YSAtPSAxMTUgKiBkdDtcbiAgaWYgKHByZXNzZWRLZXlzLmhhcygnQXJyb3dVcCcpIHx8IHByZXNzZWRLZXlzLmhhcygnS2V5VycpKSBkQSArPSAxLjQgKiBkdDtcbiAgaWYgKHByZXNzZWRLZXlzLmhhcygnQXJyb3dEb3duJykgfHwgcHJlc3NlZEtleXMuaGFzKCdLZXlTJykpIGRBIC09IDEuNCAqIGR0O1xuICBpZiAoc2ltLmN1cnZlLm1vZGUgPT09ICdjYXJkaW9pZCcpIHtcbiAgICBpZiAocHJlc3NlZEtleXMuaGFzKCdLZXlFJykpIGRCICs9IDEuNCAqIGR0O1xuICAgIGlmIChwcmVzc2VkS2V5cy5oYXMoJ0tleVEnKSkgZEIgLT0gMS40ICogZHQ7XG4gIH1cblxuICAvLyBIYXJkd2FyZSBHYW1lcGFkIHN1cHBvcnRcbiAgY29uc3QgcGFkcyA9IG5hdmlnYXRvci5nZXRHYW1lcGFkcz8uKCk7XG4gIGlmIChwYWRzKSB7XG4gICAgZm9yIChjb25zdCBwYWQgb2YgcGFkcykge1xuICAgICAgaWYgKCFwYWQpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgbHggPSBNYXRoLmFicyhwYWQuYXhlc1swXSB8fCAwKSA+IDAuMiA/IHBhZC5heGVzWzBdIDogMDtcbiAgICAgIGNvbnN0IGx5ID0gTWF0aC5hYnMocGFkLmF4ZXNbMV0gfHwgMCkgPiAwLjIgPyBwYWQuYXhlc1sxXSA6IDA7XG4gICAgICBjb25zdCByeCA9IE1hdGguYWJzKHBhZC5heGVzWzJdIHx8IDApID4gMC4yID8gcGFkLmF4ZXNbMl0gOiAwO1xuICAgICAgZFRoZXRhIC09IGx4ICogMTQwICogZHQ7XG4gICAgICBkQSAtPSBseSAqIDEuNSAqIGR0O1xuICAgICAgaWYgKHNpbS5jdXJ2ZS5tb2RlID09PSAnY2FyZGlvaWQnKSBkQiArPSByeCAqIDEuNSAqIGR0O1xuXG4gICAgICBjb25zdCB0b2dnbGVQcmVzc2VkID0gQm9vbGVhbihwYWQuYnV0dG9uc1swXT8ucHJlc3NlZCB8fCBwYWQuYnV0dG9uc1syXT8ucHJlc3NlZCk7XG4gICAgICBpZiAodG9nZ2xlUHJlc3NlZCAmJiAhcHJldkdhbWVwYWRUb2dnbGUpIHtcbiAgICAgICAgc2ltLnNldEN1cnZlTW9kZShzaW0uY3VydmUubW9kZSA9PT0gJ2NhcmRpb2lkJyA/ICdyb3NlJyA6ICdjYXJkaW9pZCcpO1xuICAgICAgfVxuICAgICAgcHJldkdhbWVwYWRUb2dnbGUgPSB0b2dnbGVQcmVzc2VkO1xuICAgICAgYnJlYWs7XG4gICAgfVxuICB9XG5cbiAgaWYgKGRUaGV0YSAhPT0gMCB8fCBkQSAhPT0gMCB8fCBkQiAhPT0gMCkge1xuICAgIHNpbS5zZXRDdXJ2ZVBhcmFtcyhcbiAgICAgIHtcbiAgICAgICAgdGhldGEwRGVnOiBzaW0uY3VydmUudGhldGEwRGVnICsgZFRoZXRhLFxuICAgICAgICBhOiBzaW0uY3VydmUuYSArIGRBLFxuICAgICAgICBiOiBzaW0uY3VydmUuYiArIGRCLFxuICAgICAgfSxcbiAgICAgIHRydWUsXG4gICAgKTtcbiAgfVxufVxuXG4vLyBSZWdpc3RlciBkZXRlcm1pbmlzdGljIHdpbmRvdy5nYW1lIGhhbmRsZSBmb3IgcGxheXRlc3RpbmcgJiB0ZWxlbWV0cnlcbndpbmRvdy5nYW1lID0ge1xuICBnZXQgc3RhdGUoKSB7XG4gICAgcmV0dXJuIHNpbS5nZXRTbmFwc2hvdCgpO1xuICB9LFxuICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgKiA2MCkpO1xuICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgc2ltLnN0ZXAoZHQpO1xuICAgIH1cbiAgICBzeW5jRHluYW1pY0h1ZCgpO1xuICAgIHN5bmNTbGlkZXJzRnJvbVNpbSgpO1xuICAgIHJlbmRlcmVyLnJlbmRlcihzaW0sIHBvaW50ZXIpO1xuICB9LFxuICBwYXVzZSgpIHtcbiAgICBzaW0ucGF1c2UoKTtcbiAgfSxcbiAgcmVzdW1lKCkge1xuICAgIHNpbS5yZXN1bWUoKTtcbiAgfSxcbiAgc3RhcnRHYW1lKCkge1xuICAgIGxhdW5jaENvbnNvbGUoKTtcbiAgfSxcbiAgc2V0Q3VydmVQYXJhbXMocGFydGlhbDogUGFydGlhbDxDdXJ2ZVBhcmFtcz4pIHtcbiAgICBzaW0uc2V0Q3VydmVQYXJhbXMocGFydGlhbCwgdHJ1ZSk7XG4gICAgcmVuZGVyZXIucmVuZGVyKHNpbSwgcG9pbnRlcik7XG4gIH0sXG59O1xuXG4vLyBNYWluIHJBRiBsb29wXG5sZXQgbGFzdEZyYW1lTXMgPSBwZXJmb3JtYW5jZS5ub3coKTtcbmZ1bmN0aW9uIGxvb3Aobm93TXM6IG51bWJlcik6IHZvaWQge1xuICBjb25zdCBkdCA9IE1hdGgubWluKDAuMDUsIE1hdGgubWF4KDAsIChub3dNcyAtIGxhc3RGcmFtZU1zKSAvIDEwMDApKTtcbiAgbGFzdEZyYW1lTXMgPSBub3dNcztcblxuICBhcHBseUNvbnRpbnVvdXNJbnB1dChkdCk7XG4gIHNpbS5zdGVwKGR0KTtcbiAgc3luY0R5bmFtaWNIdWQoKTtcbiAgaWYgKHNpbS5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICBzeW5jU2xpZGVyc0Zyb21TaW0oKTtcbiAgfVxuICByZW5kZXJlci5yZW5kZXIoc2ltLCBwb2ludGVyKTtcbiAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGxvb3ApO1xufVxuXG4vLyBCb290IHNlcXVlbmNlXG5hc3luYyBmdW5jdGlvbiBib290KCk6IFByb21pc2U8dm9pZD4ge1xuICBoYW5kbGVSZXNpemUoKTtcbiAgc3luY0FsbFVJKCk7XG4gIGF3YWl0IFByb21pc2UuYWxsU2V0dGxlZChbXG4gICAgZG9jdW1lbnQuZm9udHM/LnJlYWR5ID8/IFByb21pc2UucmVzb2x2ZSgpLFxuICAgIGF1ZGlvLnByZWxvYWQoKSxcbiAgICBzaW0ubG9hZFJlY29yZHMoKSxcbiAgXSk7XG4gIGhhbmRsZVJlc2l6ZSgpO1xuICBzeW5jQWxsVUkoKTtcbiAgcmVuZGVyZXIucmVuZGVyKHNpbSwgcG9pbnRlcik7XG4gIGxhc3RGcmFtZU1zID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gIHJlcXVlc3RBbmltYXRpb25GcmFtZShsb29wKTtcbn1cblxudm9pZCBib290KCk7XG4iXSwKICAibWFwcGluZ3MiOiAiOztBQTREQSxNQUFNLDBCQUEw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QUFLLEtBQUssSUFBSSxNQUFNLEtBQUssSUFBSSxJQUFJLFFBQVEsZUFBZSxHQUFJLENBQUM7QUFDbkUsa0JBQWM7QUFFZCx5QkFBcUIsRUFBRTtBQUN2QixRQUFJLEtBQUssRUFBRTtBQUNYLG1CQUFlO0FBQ2YsUUFBSSxJQUFJLFdBQVcsU0FBUztBQUMxQix5QkFBbUI7QUFBQSxJQUNyQjtBQUNBLGFBQVMsT0FBTyxLQUFLLE9BQU87QUFDNUIsMEJBQXNCLElBQUk7QUFBQSxFQUM1QjtBQUdBLGlCQUFlLE9BQXNCO0FBQ25DLGlCQUFhO0FBQ2IsY0FBVTtBQUNWLFVBQU0sUUFBUSxXQUFXO0FBQUEsTUFDdkIsU0FBUyxPQUFPLFNBQVMsUUFBUSxRQUFRO0FBQUEsTUFDekMsTUFBTSxRQUFRO0FBQUEsTUFDZCxJQUFJLFlBQVk7QUFBQSxJQUNsQixDQUFDO0FBQ0QsaUJBQWE7QUFDYixjQUFVO0FBQ1YsYUFBUyxPQUFPLEtBQUssT0FBTztBQUM1QixrQkFBYyxZQUFZLElBQUk7QUFDOUIsMEJBQXNCLElBQUk7QUFBQSxFQUM1QjtBQUVBLE9BQUssS0FBSzsiLAogICJuYW1lcyI6IFsiY2FudmFzIiwgInNpbSIsICJwb2ludGVyIiwgImF1ZGlvIl0KfQo=
