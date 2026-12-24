(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // ../tmp/pf-build-phaser-shim-mlJUXG/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-mlJUXG/phaser-global-shim.cjs"(exports, module) {
      module.exports = globalThis.Phaser;
    }
  });

  // src/main.ts
  var import_phaser2 = __toESM(require_phaser_global_shim());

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
  var RadarAudio = class {
    mgr;
    bgmLoaded = false;
    bgmStarted = false;
    lastTickTime = 0;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.42,
        sfxVolume: 0.72,
        muteStorageKey: "crosswind_vector_pilot_muted",
        defaultSfxMinGapMs: 40
      });
    }
    async preload() {
      try {
        const res = await this.mgr.load({
          bgm: "assets/audio/radar_ambient.mp3"
        });
        this.bgmLoaded = res.loaded.includes("bgm");
      } catch {
        this.bgmLoaded = false;
      }
    }
    unlockAndStartBgm() {
      this.mgr.unlock();
      if (this.bgmLoaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm("bgm", { loop: true, volume: 0.42, fadeMs: 600 });
      }
    }
    isMuted() {
      return this.mgr.isMuted();
    }
    toggleMute() {
      this.mgr.unlock();
      return this.mgr.toggleMute();
    }
    getNodes() {
      const ctx = this.mgr.context;
      const out = this.mgr.sfxGain;
      if (!ctx || !out || this.mgr.isMuted()) return null;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {
        });
      }
      return { ctx, out };
    }
    /** Subtle radar sonar ping */
    playRadarPing() {
      const n = this.getNodes();
      if (!n) return;
      const { ctx, out } = n;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.22);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.34);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.36);
    }
    /** Crisp tactical vector dial tick while aiming */
    playVectorTick(alignment) {
      const nowMs = performance.now();
      if (nowMs - this.lastTickTime < 65) return;
      this.lastTickTime = nowMs;
      const n = this.getNodes();
      if (!n) return;
      const { ctx, out } = n;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      const baseFreq = 520 + Math.max(-1, Math.min(1, alignment)) * 180;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.15, now + 0.035);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 6e-3);
      gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.045);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.05);
    }
    /** Engine thrust engage whoosh + lock chime */
    playLaunch(isFerry) {
      const n = this.getNodes();
      if (!n) return;
      const { ctx, out } = n;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isFerry ? "sawtooth" : "triangle";
      const startHz = isFerry ? 82 : 135;
      const endHz = isFerry ? 148 : 290;
      osc.frequency.setValueAtTime(startHz, now);
      osc.frequency.exponentialRampToValueAtTime(endHz, now + 0.32);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(650, now);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.42);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.45);
      const chirp = ctx.createOscillator();
      const cGain = ctx.createGain();
      chirp.type = "sine";
      chirp.frequency.setValueAtTime(660, now);
      chirp.frequency.setValueAtTime(990, now + 0.06);
      cGain.gain.setValueAtTime(1e-3, now);
      cGain.gain.linearRampToValueAtTime(0.12, now + 0.015);
      cGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.18);
      chirp.connect(cGain);
      cGain.connect(out);
      chirp.start(now);
      chirp.stop(now + 0.2);
    }
    /** Wind shear amber/red warning double-beep */
    playShearWarning() {
      const n = this.getNodes();
      if (!n) return;
      const { ctx, out } = n;
      const now = ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.16;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(840, t);
        osc.frequency.setValueAtTime(620, t + 0.07);
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(900, t);
        gain.gain.setValueAtTime(1e-3, t);
        gain.gain.linearRampToValueAtTime(0.15, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.13);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.14);
      }
    }
    /** Gust impact whoosh when wind shear shifts */
    playGustShift() {
      const n = this.getNodes();
      if (!n) return;
      const { ctx, out } = n;
      const now = ctx.currentTime;
      const bufferSize = Math.floor(ctx.sampleRate * 0.35);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin(i / bufferSize * Math.PI);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(320, now);
      filter.frequency.exponentialRampToValueAtTime(1100, now + 0.18);
      filter.frequency.exponentialRampToValueAtTime(260, now + 0.35);
      filter.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.35);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      noise.start(now);
    }
    /** Clean precision touchdown harmonic chord */
    playTouchdown(precisionPct) {
      const n = this.getNodes();
      if (!n) return;
      const { ctx, out } = n;
      const now = ctx.currentTime;
      const notes = precisionPct >= 85 ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.055;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(1e-3, t);
        gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(8e-4, t + 0.55);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.58);
      });
    }
    /** Off-course / ridge collision alarm */
    playFail() {
      const n = this.getNodes();
      if (!n) return;
      const { ctx, out } = n;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.38);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.42);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.45);
    }
    dispose() {
      this.mgr.dispose();
    }
  };

  // src/scenes/RadarScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // src/missions.ts
  var VIRTUAL_WIDTH = 1280;
  var VIRTUAL_HEIGHT = 720;
  var KNOT_TO_PX_PER_SEC = 1.65;
  var MISSIONS = [
    {
      id: 1,
      code: "SECTOR 01",
      name: "Calm Crosswind",
      subtitle: "Bush Plane \xB7 Steady North Crosswind",
      craft: "plane",
      start: { x: 210, y: 380 },
      target: { x: 890, y: 380 },
      targetAngleDeg: 0,
      wind: { x: 0, y: 38 },
      defaultHeading: { x: 115, y: 0 },
      fuelSeconds: 11,
      minThrust: 60,
      maxThrust: 150,
      obstacles: [],
      shears: [],
      hint: "Aim south of the strip (negative vy) to cancel the +38 kt crosswind."
    },
    {
      id: 2,
      code: "SECTOR 02",
      name: "Tailwind Corridor",
      subtitle: "Bush Plane \xB7 Maximize Dot Product Efficiency",
      craft: "plane",
      start: { x: 195, y: 500 },
      target: { x: 910, y: 230 },
      targetAngleDeg: -20,
      wind: { x: 46, y: 28 },
      defaultHeading: { x: 100, y: 20 },
      fuelSeconds: 9.5,
      minThrust: 60,
      maxThrust: 150,
      obstacles: [{ x: 560, y: 470, radius: 52 }],
      shears: [],
      hint: "Align Vh with the tailwind (Vh \xB7 Vw > 0) for maximum groundspeed bonus."
    },
    {
      id: 3,
      code: "SECTOR 03",
      name: "River Ferry Crossing",
      subtitle: "River Ferry \xB7 Strong Downstream Current",
      craft: "ferry",
      start: { x: 220, y: 225 },
      target: { x: 880, y: 495 },
      targetAngleDeg: 180,
      wind: { x: 18, y: -56 },
      defaultHeading: { x: 95, y: -10 },
      fuelSeconds: 12,
      minThrust: 55,
      maxThrust: 135,
      obstacles: [{ x: 540, y: 250, radius: 48 }],
      shears: [],
      hint: "Counter the strong -56 kt river current so Vr points straight into the dock slip."
    },
    {
      id: 4,
      code: "SECTOR 04",
      name: "Mountain Gusts",
      subtitle: "Bush Plane \xB7 Mid-Flight Wind Shear Alert",
      craft: "plane",
      start: { x: 195, y: 430 },
      target: { x: 915, y: 270 },
      targetAngleDeg: -10,
      wind: { x: -22, y: 36 },
      defaultHeading: { x: 120, y: 10 },
      fuelSeconds: 11.5,
      minThrust: 65,
      maxThrust: 155,
      obstacles: [
        { x: 485, y: 230, radius: 52 },
        { x: 650, y: 485, radius: 56 }
      ],
      shears: [
        {
          warnAt: 1.5,
          warnDuration: 1.8,
          newWind: { x: 24, y: -58 },
          callout: "GUST SHIFTING SOUTH (-58 KT)"
        }
      ],
      hint: "Watch for flashing red wind vectors \u2014 drag mid-flight to re-aim when shear hits!"
    },
    {
      id: 5,
      code: "SECTOR 05",
      name: "Rapids & Eddy",
      subtitle: "River Ferry \xB7 Shifting Channel Current",
      craft: "ferry",
      start: { x: 205, y: 520 },
      target: { x: 905, y: 240 },
      targetAngleDeg: 180,
      wind: { x: -26, y: 48 },
      defaultHeading: { x: 110, y: 10 },
      fuelSeconds: 12.5,
      minThrust: 55,
      maxThrust: 140,
      obstacles: [
        { x: 465, y: 390, radius: 48 },
        { x: 695, y: 315, radius: 48 }
      ],
      shears: [
        {
          warnAt: 1.8,
          warnDuration: 1.8,
          newWind: { x: 35, y: -44 },
          callout: "EDDY REVERSAL \u2014 CURRENT SHIFTING SE"
        }
      ],
      hint: "Thread between the river outcrops and compensate when the eddy reverses mid-channel."
    },
    {
      id: 6,
      code: "SECTOR 06",
      name: "Storm Front Shear",
      subtitle: "Bush Plane \xB7 Dual Wind Shear Finale",
      craft: "plane",
      start: { x: 185, y: 375 },
      target: { x: 925, y: 365 },
      targetAngleDeg: 0,
      wind: { x: -34, y: -52 },
      defaultHeading: { x: 130, y: 45 },
      fuelSeconds: 13,
      minThrust: 65,
      maxThrust: 160,
      obstacles: [
        { x: 460, y: 225, radius: 52 },
        { x: 585, y: 515, radius: 52 },
        { x: 745, y: 235, radius: 48 }
      ],
      shears: [
        {
          warnAt: 1.2,
          warnDuration: 1.6,
          newWind: { x: 42, y: 64 },
          callout: "SEVERE UPDRAFT (+64 KT NORTH)"
        },
        {
          warnAt: 4.3,
          warnDuration: 1.5,
          newWind: { x: -25, y: -60 },
          callout: "DOWNBURST SHEAR (-60 KT SOUTH)"
        }
      ],
      hint: "Two severe shear fronts ahead. Keep Vr locked onto the emerald centerline!"
    }
  ];

  // src/scenes/RadarScene.ts
  var MAX_LIVES = 3;
  var VEC_DISPLAY_SCALE = 1.45;
  var RadarScene = class extends import_phaser.default.Scene {
    audio;
    ui;
    onSaveBest;
    // Game state
    screenMode = "title";
    phase = "aiming";
    missionIndex = 0;
    score = 0;
    bestScore = 0;
    lives = MAX_LIVES;
    // Craft & physics state in virtual 1280x720 radar space
    craftPos = { x: 210, y: 380 };
    headingVec = { x: 115, y: 0 };
    // math coords (+x right, +y up)
    currentWind = { x: 0, y: 38 };
    flightElapsed = 0;
    fuelRemaining = 11;
    dotSampleSum = 0;
    dotSampleCount = 0;
    // Wind shear state
    triggeredShears = /* @__PURE__ */ new Set();
    warnedShears = /* @__PURE__ */ new Set();
    activeShearWarning = false;
    activeShearCountdown = 0;
    activeShearCallout = "";
    // Radar animation & visual state
    radarAngle = 0;
    pulseTime = 0;
    isPointerAiming = false;
    isPaused = false;
    windParticles = [];
    trailDots = [];
    burstParticles = [];
    attractTime = 0;
    // Phaser Display Objects
    bgImage;
    gridGfx;
    targetSprite;
    obstacleSprites = [];
    craftSprite;
    vectorGfx;
    fxGfx;
    labelVh;
    labelVw;
    labelVr;
    labelTarget;
    // Input
    cursors;
    keyW;
    keyA;
    keyS;
    keyD;
    keySpace;
    keyEnter;
    keyR;
    gamepadBtnLatch = false;
    // Responsive viewport transform (virtual 1280x720 -> canvas)
    viewScale = 1;
    viewOffsetX = 0;
    viewOffsetY = 0;
    resizeHandler;
    constructor() {
      super({ key: "RadarScene" });
    }
    configure(deps) {
      this.audio = deps.audio;
      this.ui = deps.ui;
      this.bestScore = deps.bestScore;
      this.onSaveBest = deps.onSaveBest;
    }
    preload() {
      this.load.image("radar_terrain", "assets/backgrounds/radar_terrain.png");
      this.load.image("bush_plane", "assets/sprites/bush_plane.png");
      this.load.image("river_ferry", "assets/sprites/river_ferry.png");
      this.load.image("airstrip", "assets/sprites/airstrip.png");
      this.load.image("river_dock", "assets/sprites/river_dock.png");
      this.load.image("ridge_hazard", "assets/sprites/ridge_hazard.png");
    }
    create() {
      this.screenMode = "title";
      this.phase = "aiming";
      this.missionIndex = 0;
      this.score = 0;
      this.lives = MAX_LIVES;
      this.isPointerAiming = false;
      this.isPaused = false;
      this.obstacleSprites = [];
      this.trailDots = [];
      this.burstParticles = [];
      this.initWindParticles();
      this.bgImage = this.add.image(0, 0, "radar_terrain").setOrigin(0.5, 0.5).setDepth(0);
      this.bgImage.setAlpha(0.76);
      this.gridGfx = this.add.graphics().setDepth(1);
      this.targetSprite = this.add.image(0, 0, "airstrip").setOrigin(0.5, 0.5).setDepth(3);
      this.craftSprite = this.add.image(0, 0, "bush_plane").setOrigin(0.5, 0.5).setDepth(6);
      this.vectorGfx = this.add.graphics().setDepth(5);
      this.fxGfx = this.add.graphics().setDepth(7);
      const tagStyle = (color) => ({
        fontFamily: "SpaceMono, monospace",
        fontSize: "12px",
        fontStyle: "bold",
        color,
        backgroundColor: "rgba(5, 14, 26, 0.78)",
        padding: { x: 4, y: 2 }
      });
      this.labelVh = this.add.text(0, 0, "Vh", tagStyle("#38e8ff")).setOrigin(0.5).setDepth(8);
      this.labelVw = this.add.text(0, 0, "Vw", tagStyle("#fbbf24")).setOrigin(0.5).setDepth(8);
      this.labelVr = this.add.text(0, 0, "Vr", tagStyle("#34f5a8")).setOrigin(0.5).setDepth(8);
      this.labelTarget = this.add.text(0, 0, "TARGET LZ", {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "12px",
        color: "#34f5a8",
        backgroundColor: "rgba(5, 14, 26, 0.75)",
        padding: { x: 5, y: 2 }
      }).setOrigin(0.5).setDepth(8);
      if (this.input.keyboard) {
        this.cursors = this.input.keyboard.createCursorKeys();
        this.keyW = this.input.keyboard.addKey(import_phaser.default.Input.Keyboard.KeyCodes.W);
        this.keyA = this.input.keyboard.addKey(import_phaser.default.Input.Keyboard.KeyCodes.A);
        this.keyS = this.input.keyboard.addKey(import_phaser.default.Input.Keyboard.KeyCodes.S);
        this.keyD = this.input.keyboard.addKey(import_phaser.default.Input.Keyboard.KeyCodes.D);
        this.keySpace = this.input.keyboard.addKey(import_phaser.default.Input.Keyboard.KeyCodes.SPACE);
        this.keyEnter = this.input.keyboard.addKey(import_phaser.default.Input.Keyboard.KeyCodes.ENTER);
        this.keyR = this.input.keyboard.addKey(import_phaser.default.Input.Keyboard.KeyCodes.R);
      }
      this.input.on("pointerdown", (pointer) => {
        this.audio.unlockAndStartBgm();
        if (this.screenMode !== "playing") return;
        if (this.phase !== "aiming" && this.phase !== "flying") return;
        this.isPointerAiming = true;
        this.aimHeadingFromScreenPoint(pointer.x, pointer.y);
      });
      this.input.on("pointermove", (pointer) => {
        if (!this.isPointerAiming || this.screenMode !== "playing") return;
        if (this.phase !== "aiming" && this.phase !== "flying") return;
        this.aimHeadingFromScreenPoint(pointer.x, pointer.y);
      });
      this.input.on("pointerup", () => {
        this.isPointerAiming = false;
      });
      this.updateViewportLayout(this.scale.width, this.scale.height);
      this.resizeHandler = (gameSize) => {
        this.updateViewportLayout(gameSize.width, gameSize.height);
      };
      this.scale.on("resize", this.resizeHandler);
      this.events.once("shutdown", () => {
        if (this.resizeHandler) {
          this.scale.off("resize", this.resizeHandler);
        }
      });
      this.loadMission(0);
      this.ui.markSceneReady(this.bestScore);
      this.ui.showTitle();
    }
    initWindParticles() {
      this.windParticles = [];
      for (let i = 0; i < 42; i++) {
        this.windParticles.push({
          x: Math.random() * VIRTUAL_WIDTH,
          y: Math.random() * VIRTUAL_HEIGHT,
          life: Math.random() * 2.2,
          maxLife: 1.6 + Math.random() * 1.4
        });
      }
    }
    updateViewportLayout(width, height) {
      const safeW = Math.max(320, width);
      const safeH = Math.max(240, height);
      this.viewScale = Math.min(safeW / VIRTUAL_WIDTH, safeH / VIRTUAL_HEIGHT);
      this.viewOffsetX = (safeW - VIRTUAL_WIDTH * this.viewScale) * 0.5;
      this.viewOffsetY = (safeH - VIRTUAL_HEIGHT * this.viewScale) * 0.5;
      if (this.bgImage) {
        const bgScale = Math.max(safeW / 2048, safeH / 1024);
        this.bgImage.setPosition(safeW * 0.5, safeH * 0.5).setScale(bgScale);
      }
    }
    worldToScreen(wx, wy) {
      return {
        x: this.viewOffsetX + wx * this.viewScale,
        y: this.viewOffsetY + wy * this.viewScale
      };
    }
    screenToWorld(sx, sy) {
      return {
        x: (sx - this.viewOffsetX) / this.viewScale,
        y: (sy - this.viewOffsetY) / this.viewScale
      };
    }
    // Public API invoked from UI & window.game
    startNewCampaign() {
      this.audio.unlockAndStartBgm();
      this.audio.playRadarPing();
      this.score = 0;
      this.lives = MAX_LIVES;
      this.missionIndex = 0;
      this.screenMode = "playing";
      this.loadMission(0);
      this.ui.showPlaying();
    }
    launchFlight() {
      if (this.screenMode !== "playing" || this.phase !== "aiming") return;
      this.audio.unlockAndStartBgm();
      this.phase = "flying";
      this.flightElapsed = 0;
      this.dotSampleSum = 0;
      this.dotSampleCount = 0;
      this.trailDots = [];
      this.triggeredShears.clear();
      this.warnedShears.clear();
      this.activeShearWarning = false;
      this.ui.setFlightMode(true);
      this.audio.playLaunch(this.getMission().craft === "ferry");
    }
    retryCurrentMission() {
      if (this.screenMode === "gameover") {
        this.startNewCampaign();
        return;
      }
      this.audio.unlockAndStartBgm();
      this.audio.playRadarPing();
      this.screenMode = "playing";
      this.loadMission(this.missionIndex);
      this.ui.showPlaying();
    }
    advanceOrFinish() {
      if (this.screenMode === "gameover") {
        this.startNewCampaign();
        return;
      }
      if (this.phase === "failed") {
        this.retryCurrentMission();
        return;
      }
      if (this.phase === "landed") {
        if (this.missionIndex + 1 < MISSIONS.length) {
          this.missionIndex += 1;
          this.loadMission(this.missionIndex);
          this.ui.showPlaying();
          this.audio.playRadarPing();
        } else {
          this.startNewCampaign();
        }
        return;
      }
      if (this.phase === "victory") {
        this.startNewCampaign();
      }
    }
    setPaused(paused) {
      this.isPaused = paused;
    }
    getMission() {
      return MISSIONS[this.missionIndex] ?? MISSIONS[0];
    }
    loadMission(index) {
      this.missionIndex = Math.max(0, Math.min(MISSIONS.length - 1, index));
      const m = this.getMission();
      this.phase = "aiming";
      this.craftPos = { x: m.start.x, y: m.start.y };
      this.headingVec = { x: m.defaultHeading.x, y: m.defaultHeading.y };
      this.currentWind = { x: m.wind.x, y: m.wind.y };
      this.fuelRemaining = m.fuelSeconds;
      this.flightElapsed = 0;
      this.dotSampleSum = 0;
      this.dotSampleCount = 0;
      this.trailDots = [];
      this.burstParticles = [];
      this.triggeredShears.clear();
      this.warnedShears.clear();
      this.activeShearWarning = false;
      this.activeShearCountdown = 0;
      this.activeShearCallout = "";
      this.craftSprite.setTexture(m.craft === "ferry" ? "river_ferry" : "bush_plane");
      this.targetSprite.setTexture(m.craft === "ferry" ? "river_dock" : "airstrip");
      this.labelTarget.setText(m.craft === "ferry" ? "FERRY DOCK" : "LANDING STRIP");
      for (const obs of this.obstacleSprites) {
        obs.destroy();
      }
      this.obstacleSprites = m.obstacles.map(
        () => this.add.image(0, 0, "ridge_hazard").setOrigin(0.5, 0.5).setDepth(3)
      );
      this.ui.setMission(m, this.score, this.lives, MAX_LIVES);
      this.ui.setFlightMode(false);
      this.ui.updateTelemetry(this.computeTelemetry());
    }
    aimHeadingFromScreenPoint(sx, sy) {
      const worldPt = this.screenToWorld(sx, sy);
      const dx = worldPt.x - this.craftPos.x;
      const dyScreen = worldPt.y - this.craftPos.y;
      const dyMath = -dyScreen;
      const rawDistPx = Math.hypot(dx, dyMath);
      if (rawDistPx < 6) return;
      const m = this.getMission();
      const speedKnots = import_phaser.default.Math.Clamp(rawDistPx / VEC_DISPLAY_SCALE, m.minThrust, m.maxThrust);
      const angle = Math.atan2(dyMath, dx);
      this.headingVec.x = Math.cos(angle) * speedKnots;
      this.headingVec.y = Math.sin(angle) * speedKnots;
      const tele = this.computeTelemetry();
      this.audio.playVectorTick(tele.alignment);
    }
    computeTelemetry() {
      const vx = this.headingVec.x;
      const vy = this.headingVec.y;
      const wx = this.currentWind.x;
      const wy = this.currentWind.y;
      const rx = vx + wx;
      const ry = vy + wy;
      const resultantSpeed = Math.hypot(rx, ry);
      const bearingDeg = Math.atan2(ry, rx) * 180 / Math.PI;
      const dotProduct = vx * wx + vy * wy;
      const hMag = Math.hypot(vx, vy);
      const wMag = Math.hypot(wx, wy);
      const alignment = hMag > 0.01 && wMag > 0.01 ? dotProduct / (hMag * wMag) : 0;
      let windRelation = "CROSSWIND";
      if (alignment > 0.22) windRelation = "TAILWIND";
      else if (alignment < -0.22) windRelation = "HEADWIND";
      const m = this.getMission();
      return {
        vx,
        vy,
        wx,
        wy,
        rx,
        ry,
        resultantSpeed,
        bearingDeg,
        dotProduct,
        alignment,
        windRelation,
        fuelRatio: m.fuelSeconds > 0 ? this.fuelRemaining / m.fuelSeconds : 0,
        shearWarning: this.activeShearWarning,
        shearCountdown: this.activeShearCountdown,
        shearCallout: this.activeShearCallout
      };
    }
    getStateSnapshot() {
      const rx = this.headingVec.x + this.currentWind.x;
      const ry = this.headingVec.y + this.currentWind.y;
      return {
        screen: this.screenMode,
        phase: this.phase,
        missionIndex: this.missionIndex,
        missionCount: MISSIONS.length,
        score: this.score,
        bestScore: this.bestScore,
        lives: this.lives,
        player: {
          x: Math.round(this.craftPos.x),
          y: Math.round(this.craftPos.y),
          vx: Math.round(this.headingVec.x),
          vy: Math.round(this.headingVec.y),
          rx: Math.round(rx),
          ry: Math.round(ry),
          fuel: Number(this.fuelRemaining.toFixed(2)),
          craft: this.getMission().craft
        },
        wind: { x: Math.round(this.currentWind.x), y: Math.round(this.currentWind.y) },
        shearWarning: this.activeShearWarning
      };
    }
    /** Deterministic step function callable from update() or window.game.sim(seconds) */
    stepSimulation(dt) {
      if (this.isPaused) return;
      this.pulseTime += dt;
      this.radarAngle = (this.radarAngle + dt * 0.72) % (Math.PI * 2);
      for (const p of this.windParticles) {
        p.x += this.currentWind.x * KNOT_TO_PX_PER_SEC * dt * 1.15;
        p.y -= this.currentWind.y * KNOT_TO_PX_PER_SEC * dt * 1.15;
        p.life += dt;
        if (p.life >= p.maxLife || p.x < 0 || p.x > VIRTUAL_WIDTH || p.y < 0 || p.y > VIRTUAL_HEIGHT) {
          p.x = Math.random() * VIRTUAL_WIDTH;
          p.y = Math.random() * VIRTUAL_HEIGHT;
          p.life = 0;
        }
      }
      for (let i = this.burstParticles.length - 1; i >= 0; i--) {
        const b = this.burstParticles[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life += dt;
        if (b.life >= b.maxLife) {
          this.burstParticles.splice(i, 1);
        }
      }
      if (this.screenMode === "title") {
        this.attractTime += dt;
        const angle = Math.sin(this.attractTime * 0.85) * 0.34 - 0.16;
        const spd = 115 + Math.sin(this.attractTime * 1.4) * 14;
        this.headingVec.x = Math.cos(angle) * spd;
        this.headingVec.y = Math.sin(angle) * spd;
        this.renderRadarFrame();
        return;
      }
      if (this.screenMode !== "playing") {
        this.renderRadarFrame();
        return;
      }
      this.handleDiscreteInputs(dt);
      if (this.phase === "flying") {
        this.stepFlight(dt);
      }
      this.ui.updateTelemetry(this.computeTelemetry());
      this.renderRadarFrame();
    }
    handleDiscreteInputs(dt) {
      const m = this.getMission();
      if (this.keySpace && import_phaser.default.Input.Keyboard.JustDown(this.keySpace) || this.keyEnter && import_phaser.default.Input.Keyboard.JustDown(this.keyEnter)) {
        if (this.phase === "aiming") {
          this.launchFlight();
        } else if (this.phase === "landed" || this.phase === "failed" || this.phase === "victory") {
          this.advanceOrFinish();
        }
      }
      if (this.keyR && import_phaser.default.Input.Keyboard.JustDown(this.keyR)) {
        this.retryCurrentMission();
      }
      const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads?.[0];
      if (pad) {
        const btnA = pad.buttons[0]?.pressed ?? false;
        if (btnA && !this.gamepadBtnLatch) {
          this.gamepadBtnLatch = true;
          if (this.phase === "aiming") this.launchFlight();
          else if (this.phase === "landed" || this.phase === "failed" || this.phase === "victory") {
            this.advanceOrFinish();
          }
        } else if (!btnA) {
          this.gamepadBtnLatch = false;
        }
      }
      if (this.phase !== "aiming" && this.phase !== "flying") return;
      let angleDelta = 0;
      let speedDelta = 0;
      if (this.cursors?.left.isDown || this.keyA?.isDown) angleDelta += 1.45 * dt;
      if (this.cursors?.right.isDown || this.keyD?.isDown) angleDelta -= 1.45 * dt;
      if (this.cursors?.up.isDown || this.keyW?.isDown) speedDelta += 85 * dt;
      if (this.cursors?.down.isDown || this.keyS?.isDown) speedDelta -= 85 * dt;
      if (pad) {
        const ax = pad.axes[0] ?? 0;
        const ay = pad.axes[1] ?? 0;
        const mag = Math.hypot(ax, ay);
        if (mag > 0.22) {
          const targetAng = Math.atan2(-ay, ax);
          const curSpeed = Math.hypot(this.headingVec.x, this.headingVec.y);
          const desiredSpeed = import_phaser.default.Math.Clamp(
            m.minThrust + (m.maxThrust - m.minThrust) * Math.min(1, (mag - 0.2) / 0.8),
            m.minThrust,
            m.maxThrust
          );
          const blendedSpeed = import_phaser.default.Math.Linear(curSpeed, desiredSpeed, Math.min(1, dt * 8));
          this.headingVec.x = Math.cos(targetAng) * blendedSpeed;
          this.headingVec.y = Math.sin(targetAng) * blendedSpeed;
        }
      }
      if (angleDelta !== 0 || speedDelta !== 0) {
        const curAngle = Math.atan2(this.headingVec.y, this.headingVec.x) + angleDelta;
        const curSpeed = import_phaser.default.Math.Clamp(
          Math.hypot(this.headingVec.x, this.headingVec.y) + speedDelta,
          m.minThrust,
          m.maxThrust
        );
        this.headingVec.x = Math.cos(curAngle) * curSpeed;
        this.headingVec.y = Math.sin(curAngle) * curSpeed;
      }
    }
    stepFlight(dt) {
      const m = this.getMission();
      this.flightElapsed += dt;
      this.fuelRemaining = Math.max(0, this.fuelRemaining - dt);
      this.activeShearWarning = false;
      this.activeShearCountdown = 0;
      this.activeShearCallout = "";
      for (let i = 0; i < m.shears.length; i++) {
        const ev = m.shears[i];
        const shiftAt = ev.warnAt + ev.warnDuration;
        if (this.flightElapsed >= ev.warnAt && this.flightElapsed < shiftAt) {
          this.activeShearWarning = true;
          this.activeShearCountdown = shiftAt - this.flightElapsed;
          this.activeShearCallout = ev.callout;
          if (!this.warnedShears.has(i)) {
            this.warnedShears.add(i);
            this.audio.playShearWarning();
          }
        } else if (this.flightElapsed >= shiftAt && !this.triggeredShears.has(i)) {
          this.triggeredShears.add(i);
          this.currentWind = { x: ev.newWind.x, y: ev.newWind.y };
          this.audio.playGustShift();
          this.spawnBurst(this.craftPos.x, this.craftPos.y, 16498468, 16);
        }
      }
      const rx = this.headingVec.x + this.currentWind.x;
      const ry = this.headingVec.y + this.currentWind.y;
      this.craftPos.x += rx * KNOT_TO_PX_PER_SEC * dt;
      this.craftPos.y -= ry * KNOT_TO_PX_PER_SEC * dt;
      const tele = this.computeTelemetry();
      this.dotSampleSum += tele.alignment;
      this.dotSampleCount += 1;
      if (this.trailDots.length === 0 || Math.hypot(
        this.craftPos.x - this.trailDots[this.trailDots.length - 1].x,
        this.craftPos.y - this.trailDots[this.trailDots.length - 1].y
      ) > 12) {
        this.trailDots.push({ x: this.craftPos.x, y: this.craftPos.y, alpha: 0.9 });
        if (this.trailDots.length > 90) this.trailDots.shift();
      }
      const toTargetX = m.target.x - this.craftPos.x;
      const toTargetY = m.target.y - this.craftPos.y;
      const distToTarget = Math.hypot(toTargetX, toTargetY);
      const landingRadius = m.craft === "ferry" ? 54 : 52;
      const velScreenX = rx * KNOT_TO_PX_PER_SEC;
      const velScreenY = -ry * KNOT_TO_PX_PER_SEC;
      const approaching = toTargetX * velScreenX + toTargetY * velScreenY > 0;
      if (distToTarget <= 14 || distToTarget <= landingRadius && !approaching) {
        this.handleTouchdown(distToTarget, landingRadius);
        return;
      }
      for (const obs of m.obstacles) {
        const distObs = Math.hypot(this.craftPos.x - obs.x, this.craftPos.y - obs.y);
        if (distObs <= obs.radius * 0.78 + 14) {
          this.handleFailure(
            m.craft === "ferry" ? "HULL STRIKE" : "TERRAIN IMPACT",
            m.craft === "ferry" ? "The ferry struck a river rock outcrop. Adjust your vector to clear hazards." : "Craft clipped a backcountry mountain ridge. Re-route your resultant vector."
          );
          return;
        }
      }
      if (this.craftPos.x < 32 || this.craftPos.x > VIRTUAL_WIDTH - 32 || this.craftPos.y < 32 || this.craftPos.y > VIRTUAL_HEIGHT - 32) {
        this.handleFailure(
          "OFF RADAR COURSE",
          "Crosswind drift carried your craft out of the radar sector. Compensate Vh into the wind."
        );
        return;
      }
      if (this.fuelRemaining <= 0) {
        this.handleFailure(
          "FUEL DEPLETED",
          "Fuel ran dry before touchdown. Increase thrust or use tailwind alignment (Vh \xB7 Vw > 0)."
        );
      }
    }
    handleTouchdown(distToCenter, landingRadius) {
      const m = this.getMission();
      const precisionRatio = Math.max(0, 1 - distToCenter / landingRadius);
      const precisionPct = Math.round(50 + precisionRatio * 50);
      const centerBonus = Math.round(300 + precisionRatio * 700);
      const avgAlignment = this.dotSampleCount > 0 ? this.dotSampleSum / this.dotSampleCount : 0;
      const tailwindBonus = Math.max(0, Math.round(avgAlignment * 320));
      const fuelBonus = Math.round(this.fuelRemaining / m.fuelSeconds * 250);
      const totalMissionScore = centerBonus + tailwindBonus + fuelBonus;
      this.score += totalMissionScore;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        this.onSaveBest(this.bestScore, this.missionIndex + 1);
      }
      const grade = precisionPct >= 88 ? "DEAD-CENTER ACE" : precisionPct >= 72 ? "CLEAN TOUCHDOWN" : "ROUGH LANDING";
      const hasNext = this.missionIndex + 1 < MISSIONS.length;
      this.phase = hasNext ? "landed" : "victory";
      this.activeShearWarning = false;
      this.ui.setFlightMode(false);
      this.ui.updateStats(this.score, this.lives, MAX_LIVES);
      this.audio.playTouchdown(precisionPct);
      this.spawnBurst(m.target.x, m.target.y, 3470760, 28);
      const result = {
        success: true,
        reason: precisionPct >= 88 ? "Textbook vector decomposition \u2014 right on the emerald centerline!" : "Safe arrival on the strip. Tighten Vr alignment for an Ace bonus.",
        grade,
        precisionPct,
        centerBonus,
        tailwindBonus,
        fuelBonus,
        totalMissionScore
      };
      this.ui.showLandingDebrief(result, hasNext, this.score);
    }
    handleFailure(grade, reason) {
      this.lives = Math.max(0, this.lives - 1);
      this.activeShearWarning = false;
      this.ui.setFlightMode(false);
      this.ui.updateStats(this.score, this.lives, MAX_LIVES);
      this.audio.playFail();
      this.spawnBurst(this.craftPos.x, this.craftPos.y, 16731482, 26);
      if (this.lives <= 0) {
        this.screenMode = "gameover";
        this.phase = "failed";
        this.ui.showGameOver(this.score, this.bestScore, reason);
      } else {
        this.phase = "failed";
        this.ui.showLandingDebrief(
          {
            success: false,
            reason,
            grade,
            precisionPct: 0,
            centerBonus: 0,
            tailwindBonus: 0,
            fuelBonus: 0,
            totalMissionScore: 0
          },
          false,
          this.score
        );
      }
    }
    spawnBurst(wx, wy, color, count) {
      for (let i = 0; i < count; i++) {
        const ang = Math.PI * 2 * i / count + Math.random() * 0.35;
        const spd = 45 + Math.random() * 145;
        this.burstParticles.push({
          x: wx,
          y: wy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.35,
          color,
          radius: 2 + Math.random() * 2.5
        });
      }
    }
    renderRadarFrame() {
      const m = this.getMission();
      const s = this.viewScale;
      this.gridGfx.clear();
      this.vectorGfx.clear();
      this.fxGfx.clear();
      this.gridGfx.lineStyle(1, 1985899, 0.24);
      const step = 80;
      for (let x = 0; x <= VIRTUAL_WIDTH; x += step) {
        const p1 = this.worldToScreen(x, 0);
        const p2 = this.worldToScreen(x, VIRTUAL_HEIGHT);
        this.gridGfx.lineBetween(p1.x, p1.y, p2.x, p2.y);
      }
      for (let y = 0; y <= VIRTUAL_HEIGHT; y += step) {
        const p1 = this.worldToScreen(0, y);
        const p2 = this.worldToScreen(VIRTUAL_WIDTH, y);
        this.gridGfx.lineBetween(p1.x, p1.y, p2.x, p2.y);
      }
      const center = this.worldToScreen(VIRTUAL_WIDTH * 0.46, VIRTUAL_HEIGHT * 0.5);
      for (let r = 140; r <= 560; r += 140) {
        this.gridGfx.lineStyle(1, 3729663, 0.14);
        this.gridGfx.strokeCircle(center.x, center.y, r * s);
      }
      const sweepRadius = 600 * s;
      this.gridGfx.fillStyle(3729663, 0.045);
      this.gridGfx.slice(
        center.x,
        center.y,
        sweepRadius,
        this.radarAngle - 0.38,
        this.radarAngle,
        false
      );
      this.gridGfx.fillPath();
      this.gridGfx.lineStyle(1.5, 3729663, 0.35);
      this.gridGfx.lineBetween(
        center.x,
        center.y,
        center.x + Math.cos(this.radarAngle) * sweepRadius,
        center.y + Math.sin(this.radarAngle) * sweepRadius
      );
      const shearFlashRed = this.activeShearWarning && Math.floor(this.pulseTime * 9) % 2 === 0;
      const windColor = shearFlashRed ? 16731482 : 16498468;
      const windAlpha = this.activeShearWarning ? 0.62 : 0.3;
      const wAngScreen = Math.atan2(-this.currentWind.y, this.currentWind.x);
      const wLenPx = import_phaser.default.Math.Clamp(Math.hypot(this.currentWind.x, this.currentWind.y) * 0.55, 14, 42) * s;
      for (const p of this.windParticles) {
        const sp = this.worldToScreen(p.x, p.y);
        const fade = Math.sin(p.life / p.maxLife * Math.PI);
        const ex = sp.x + Math.cos(wAngScreen) * wLenPx;
        const ey = sp.y + Math.sin(wAngScreen) * wLenPx;
        this.gridGfx.lineStyle(1.6, windColor, windAlpha * fade);
        this.gridGfx.lineBetween(sp.x, sp.y, ex, ey);
        const head = 5 * s;
        this.gridGfx.lineBetween(
          ex,
          ey,
          ex - Math.cos(wAngScreen - 0.55) * head,
          ey - Math.sin(wAngScreen - 0.55) * head
        );
        this.gridGfx.lineBetween(
          ex,
          ey,
          ex - Math.cos(wAngScreen + 0.55) * head,
          ey - Math.sin(wAngScreen + 0.55) * head
        );
      }
      m.obstacles.forEach((obs, idx) => {
        const spr = this.obstacleSprites[idx];
        if (!spr) return;
        const sp = this.worldToScreen(obs.x, obs.y);
        spr.setPosition(sp.x, sp.y);
        const targetDim = obs.radius * 2.15 * s;
        spr.setScale(targetDim / 256);
        this.gridGfx.lineStyle(1.5, 16498468, 0.35 + Math.sin(this.pulseTime * 3 + idx) * 0.12);
        this.gridGfx.strokeCircle(sp.x, sp.y, obs.radius * 0.85 * s);
      });
      const tPos = this.worldToScreen(m.target.x, m.target.y);
      this.targetSprite.setPosition(tPos.x, tPos.y);
      this.targetSprite.setRotation(import_phaser.default.Math.DegToRad(m.targetAngleDeg));
      const stripScale = (m.craft === "ferry" ? 120 / 512 : 138 / 512) * s;
      this.targetSprite.setScale(stripScale);
      const pulseR = (26 + Math.sin(this.pulseTime * 4.2) * 5) * s;
      this.vectorGfx.lineStyle(2, 3470760, 0.72);
      this.vectorGfx.strokeCircle(tPos.x, tPos.y, pulseR);
      this.vectorGfx.lineStyle(1.2, 3470760, 0.36);
      this.vectorGfx.strokeCircle(tPos.x, tPos.y, 52 * s);
      this.labelTarget.setPosition(tPos.x, tPos.y - 44 * s);
      for (let i = 0; i < this.trailDots.length; i++) {
        const td = this.trailDots[i];
        const sp = this.worldToScreen(td.x, td.y);
        const frac = (i + 1) / this.trailDots.length;
        this.vectorGfx.fillStyle(3470760, frac * 0.55);
        this.vectorGfx.fillCircle(sp.x, sp.y, 2.6 * s);
      }
      const cPos = this.worldToScreen(this.craftPos.x, this.craftPos.y);
      const headingScreenAngle = Math.atan2(-this.headingVec.y, this.headingVec.x);
      this.craftSprite.setPosition(cPos.x, cPos.y);
      this.craftSprite.setRotation(headingScreenAngle);
      const craftScale = (m.craft === "ferry" ? 68 / 256 : 74 / 256) * s;
      this.craftSprite.setScale(craftScale);
      const vhTipWorld = {
        x: this.craftPos.x + this.headingVec.x * VEC_DISPLAY_SCALE,
        y: this.craftPos.y - this.headingVec.y * VEC_DISPLAY_SCALE
      };
      const rx = this.headingVec.x + this.currentWind.x;
      const ry = this.headingVec.y + this.currentWind.y;
      const vrTipWorld = {
        x: this.craftPos.x + rx * VEC_DISPLAY_SCALE,
        y: this.craftPos.y - ry * VEC_DISPLAY_SCALE
      };
      const vhTip = this.worldToScreen(vhTipWorld.x, vhTipWorld.y);
      const vrTip = this.worldToScreen(vrTipWorld.x, vrTipWorld.y);
      const vrSpeed = Math.hypot(rx, ry);
      if (vrSpeed > 1) {
        const ux = rx / vrSpeed;
        const uy = -ry / vrSpeed;
        this.drawDashedLine(
          this.vectorGfx,
          cPos.x,
          cPos.y,
          cPos.x + ux * 950 * s,
          cPos.y + uy * 950 * s,
          10 * s,
          8 * s,
          3470760,
          0.48
        );
      }
      this.drawArrow(this.vectorGfx, cPos.x, cPos.y, vhTip.x, vhTip.y, 3729663, 3.2, 11 * s);
      const vwArrowColor = shearFlashRed ? 16731482 : 16498468;
      this.drawArrow(this.vectorGfx, vhTip.x, vhTip.y, vrTip.x, vrTip.y, vwArrowColor, 2.8, 10 * s);
      this.drawArrow(this.vectorGfx, cPos.x, cPos.y, vrTip.x, vrTip.y, 3470760, 3.6, 12 * s);
      if (this.phase === "aiming" || this.phase === "flying") {
        this.vectorGfx.lineStyle(2, 3729663, 0.85);
        this.vectorGfx.strokeCircle(vhTip.x, vhTip.y, 7 * s);
      }
      const triCenterX = (cPos.x + vhTip.x + vrTip.x) / 3;
      const triCenterY = (cPos.y + vhTip.y + vrTip.y) / 3;
      const placeOutside = (ax, ay, bx, by, dist) => {
        const mx = (ax + bx) * 0.5;
        const my = (ay + by) * 0.5;
        let ox = mx - triCenterX;
        let oy = my - triCenterY;
        const len = Math.hypot(ox, oy);
        if (len < 1) {
          ox = 0;
          oy = -1;
        } else {
          ox /= len;
          oy /= len;
        }
        return { x: mx + ox * dist, y: my + oy * dist };
      };
      const posVh = placeOutside(cPos.x, cPos.y, vhTip.x, vhTip.y, 20 * s);
      this.labelVh.setPosition(posVh.x, posVh.y);
      this.labelVh.setText(`Vh(${Math.round(this.headingVec.x)},${Math.round(this.headingVec.y)})`);
      const posVw = placeOutside(vhTip.x, vhTip.y, vrTip.x, vrTip.y, 26 * s);
      this.labelVw.setPosition(posVw.x, posVw.y);
      this.labelVw.setText(`Vw(${Math.round(this.currentWind.x)},${Math.round(this.currentWind.y)})`);
      this.labelVw.setColor(shearFlashRed ? "#ff4d5a" : "#fbbf24");
      const posVr = placeOutside(cPos.x, cPos.y, vrTip.x, vrTip.y, 20 * s);
      this.labelVr.setPosition(posVr.x, posVr.y);
      this.labelVr.setText(`Vr ${Math.round(vrSpeed)}kt`);
      const showLabels = this.screenMode === "playing";
      this.labelVh.setVisible(showLabels);
      this.labelVw.setVisible(showLabels);
      this.labelVr.setVisible(showLabels);
      this.labelTarget.setVisible(showLabels);
      for (const b of this.burstParticles) {
        const sp = this.worldToScreen(b.x, b.y);
        const alpha = Math.max(0, 1 - b.life / b.maxLife);
        this.fxGfx.fillStyle(b.color, alpha);
        this.fxGfx.fillCircle(sp.x, sp.y, b.radius * s);
      }
    }
    drawArrow(gfx, x1, y1, x2, y2, color, lineWidth, headLen) {
      const dist = Math.hypot(x2 - x1, y2 - y1);
      if (dist < 2) return;
      const ang = Math.atan2(y2 - y1, x2 - x1);
      gfx.lineStyle(lineWidth + 4, color, 0.22);
      gfx.lineBetween(x1, y1, x2, y2);
      gfx.lineStyle(lineWidth, color, 0.96);
      gfx.lineBetween(x1, y1, x2, y2);
      const h1x = x2 - Math.cos(ang - 0.44) * headLen;
      const h1y = y2 - Math.sin(ang - 0.44) * headLen;
      const h2x = x2 - Math.cos(ang + 0.44) * headLen;
      const h2y = y2 - Math.sin(ang + 0.44) * headLen;
      gfx.fillStyle(color, 0.98);
      gfx.fillTriangle(x2, y2, h1x, h1y, h2x, h2y);
    }
    drawDashedLine(gfx, x1, y1, x2, y2, dashLen, gapLen, color, alpha) {
      const total = Math.hypot(x2 - x1, y2 - y1);
      if (total < 1) return;
      const dx = (x2 - x1) / total;
      const dy = (y2 - y1) / total;
      gfx.lineStyle(1.6, color, alpha);
      for (let d = 0; d < total; d += dashLen + gapLen) {
        const end = Math.min(total, d + dashLen);
        gfx.lineBetween(x1 + dx * d, y1 + dy * d, x1 + dx * end, y1 + dy * end);
      }
    }
    update(_time, delta) {
      const dt = Math.min(delta / 1e3, 0.05);
      this.stepSimulation(dt);
    }
  };

  // src/ui.ts
  function fmtSigned(n) {
    const r = Math.round(n);
    return r >= 0 ? `+${r}` : `${r}`;
  }
  var RadarUI = class {
    constructor(cb) {
      this.cb = cb;
      this.isTouchDevice = typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window);
      this.hudControls.textContent = this.isTouchDevice ? "DRAG RADAR TO AIM Vh \xB7 TAP ENGAGE \xB7 DRAG MID-FLIGHT TO RECALCULATE" : "DRAG RADAR TO AIM \xB7 ARROWS/WASD FINE-TUNE \xB7 SPACE ENGAGE \xB7 R RETRY";
      this.btnStart.addEventListener("click", () => {
        if (!this.btnStart.disabled) this.cb.onStart();
      });
      this.btnEngage.addEventListener("click", () => this.cb.onEngage());
      this.btnRetryHud.addEventListener("click", () => this.cb.onRetry());
      this.btnDebriefPrimary.addEventListener("click", () => this.cb.onDebriefPrimary());
      this.btnDebriefSecondary.addEventListener("click", () => this.cb.onDebriefSecondary());
      this.btnMute.addEventListener("click", () => {
        const muted = this.cb.onToggleMute();
        this.setMutedLabel(muted);
      });
    }
    cb;
    uiLayer = document.getElementById("ui-layer");
    titleOverlay = document.getElementById("title-overlay");
    debriefOverlay = document.getElementById("debrief-overlay");
    shearBanner = document.getElementById("shear-banner");
    shearDetail = document.getElementById("shear-detail");
    btnStart = document.getElementById("btn-start");
    btnEngage = document.getElementById("btn-engage");
    btnRetryHud = document.getElementById("btn-retry-hud");
    btnMute = document.getElementById("btn-mute");
    btnDebriefPrimary = document.getElementById("btn-debrief-primary");
    btnDebriefSecondary = document.getElementById("btn-debrief-secondary");
    hudSector = document.getElementById("hud-sector");
    hudMissionName = document.getElementById("hud-mission-name");
    hudMissionSub = document.getElementById("hud-mission-sub");
    hudScore = document.getElementById("hud-score");
    hudHulls = document.getElementById("hud-hulls");
    hudFuelFill = document.getElementById("hud-fuel-fill");
    hudHint = document.getElementById("hud-hint");
    hudControls = document.getElementById("hud-controls");
    teleCraftTag = document.getElementById("tele-craft-tag");
    teleVh = document.getElementById("tele-vh");
    teleVwLabel = document.getElementById("tele-vw-label");
    teleVw = document.getElementById("tele-vw");
    teleVr = document.getElementById("tele-vr");
    teleVrFormula = document.getElementById("tele-vr-formula");
    teleVrComp = document.getElementById("tele-vr-comp");
    teleDot = document.getElementById("tele-dot");
    teleDotFill = document.getElementById("tele-dot-fill");
    titleBest = document.getElementById("title-best");
    debriefKicker = document.getElementById("debrief-kicker");
    debriefTitle = document.getElementById("debrief-title");
    debriefDesc = document.getElementById("debrief-desc");
    debriefGrid = document.getElementById("debrief-grid");
    isTouchDevice;
    markSceneReady(bestScore) {
      this.btnStart.disabled = false;
      this.btnStart.textContent = "LAUNCH SORTIE";
      this.updateBestScore(bestScore);
    }
    updateBestScore(bestScore) {
      this.titleBest.textContent = bestScore > 0 ? `BEST CAREER SCORE: ${bestScore.toLocaleString()}` : "";
    }
    setMutedLabel(muted) {
      this.btnMute.textContent = muted ? "SFX OFF" : "SFX ON";
    }
    showTitle() {
      this.uiLayer.classList.add("hidden");
      this.debriefOverlay.classList.add("hidden");
      this.shearBanner.classList.add("hidden");
      this.titleOverlay.classList.remove("hidden");
    }
    showPlaying() {
      this.titleOverlay.classList.add("hidden");
      this.debriefOverlay.classList.add("hidden");
      this.uiLayer.classList.remove("hidden");
    }
    setMission(mission, score, lives, maxLives) {
      this.hudSector.textContent = mission.code;
      this.hudMissionName.textContent = mission.name;
      this.hudMissionSub.textContent = mission.subtitle;
      this.hudHint.textContent = mission.hint;
      this.teleCraftTag.textContent = mission.craft === "ferry" ? "RIVER FERRY" : "BUSH PLANE";
      this.teleVwLabel.textContent = mission.craft === "ferry" ? "Vw CURRENT" : "Vw WIND";
      this.updateStats(score, lives, maxLives);
    }
    updateStats(score, lives, maxLives) {
      this.hudScore.textContent = score.toLocaleString();
      let dots = "";
      for (let i = 0; i < maxLives; i++) {
        dots += `<span class="hull-dot${i >= lives ? " lost" : ""}"></span>`;
      }
      this.hudHulls.innerHTML = dots;
    }
    setFlightMode(isFlying) {
      if (isFlying) {
        this.btnEngage.textContent = "IN FLIGHT";
        this.btnEngage.classList.add("flying-mode");
      } else {
        this.btnEngage.textContent = "ENGAGE";
        this.btnEngage.classList.remove("flying-mode");
      }
    }
    updateTelemetry(t) {
      this.teleVh.textContent = `(${fmtSigned(t.vx)}, ${fmtSigned(t.vy)}) kt`;
      this.teleVw.textContent = `(${fmtSigned(t.wx)}, ${fmtSigned(t.wy)}) kt`;
      if (t.shearWarning) {
        this.teleVw.classList.remove("c-amber");
        this.teleVw.classList.add("c-red");
        this.teleVwLabel.classList.remove("c-amber");
        this.teleVwLabel.classList.add("c-red");
        this.shearBanner.classList.remove("hidden");
        this.shearDetail.textContent = `${t.shearCallout} (${t.shearCountdown.toFixed(1)}s)`;
      } else {
        this.teleVw.classList.add("c-amber");
        this.teleVw.classList.remove("c-red");
        this.teleVwLabel.classList.add("c-amber");
        this.teleVwLabel.classList.remove("c-red");
        this.shearBanner.classList.add("hidden");
      }
      const rx = Math.round(t.rx);
      const ry = Math.round(t.ry);
      const spd = Math.round(t.resultantSpeed);
      const brg = Math.round(t.bearingDeg);
      this.teleVr.textContent = `${spd} kt \xB7 ${brg}\xB0`;
      this.teleVrFormula.textContent = `|V|=\u221A(${rx}\xB2+${ry}\xB2)`;
      this.teleVrComp.textContent = `(${fmtSigned(rx)}, ${fmtSigned(ry)})`;
      const dotInt = Math.round(t.dotProduct);
      this.teleDot.textContent = `${dotInt >= 0 ? "+" : ""}${dotInt} \xB7 ${t.windRelation}`;
      if (t.windRelation === "TAILWIND") {
        this.teleDot.style.color = "var(--emerald)";
      } else if (t.windRelation === "HEADWIND") {
        this.teleDot.style.color = "var(--red)";
      } else {
        this.teleDot.style.color = "var(--amber)";
      }
      const pct = Math.min(50, Math.abs(t.alignment) * 50);
      if (t.alignment >= 0) {
        this.teleDotFill.style.left = "50%";
        this.teleDotFill.style.width = `${pct.toFixed(1)}%`;
        this.teleDotFill.style.backgroundColor = "var(--emerald)";
      } else {
        this.teleDotFill.style.left = `${(50 - pct).toFixed(1)}%`;
        this.teleDotFill.style.width = `${pct.toFixed(1)}%`;
        this.teleDotFill.style.backgroundColor = "var(--red)";
      }
      this.hudFuelFill.style.width = `${Math.max(0, Math.min(100, t.fuelRatio * 100)).toFixed(1)}%`;
    }
    showLandingDebrief(result, hasNextMission, totalScore) {
      this.shearBanner.classList.add("hidden");
      this.debriefOverlay.classList.remove("hidden");
      if (result.success) {
        this.debriefKicker.textContent = hasNextMission ? "TOUCHDOWN CONFIRMED" : "ALL SECTORS CLEARED";
        this.debriefTitle.textContent = result.grade;
        this.debriefTitle.style.color = "var(--emerald)";
        this.debriefDesc.textContent = result.reason;
        this.debriefGrid.innerHTML = `
        <span>Centerline Precision (${result.precisionPct}%)</span><span class="val c-emerald">+${result.centerBonus}</span>
        <span>Tailwind Dot-Product Bonus</span><span class="val c-cyan">+${result.tailwindBonus}</span>
        <span>Fuel Efficiency Reserve</span><span class="val c-amber">+${result.fuelBonus}</span>
        <span class="debrief-total">MISSION TOTAL</span><span class="val debrief-total">+${result.totalMissionScore}</span>
        <span style="color: var(--text-muted)">CAREER SCORE</span><span class="val">${totalScore.toLocaleString()}</span>
      `;
        this.btnDebriefPrimary.textContent = hasNextMission ? "NEXT SECTOR" : "NEW CAMPAIGN";
        this.btnDebriefSecondary.textContent = "REPLAY SECTOR";
        this.btnDebriefSecondary.classList.remove("hidden");
      } else {
        this.debriefKicker.textContent = "VECTOR LOST";
        this.debriefTitle.textContent = result.grade;
        this.debriefTitle.style.color = "var(--red)";
        this.debriefDesc.textContent = result.reason;
        this.debriefGrid.innerHTML = `
        <span>Career Score</span><span class="val">${totalScore.toLocaleString()}</span>
      `;
        this.btnDebriefPrimary.textContent = "RETRY SECTOR";
        this.btnDebriefSecondary.classList.add("hidden");
      }
    }
    showGameOver(totalScore, bestScore, reason) {
      this.shearBanner.classList.add("hidden");
      this.debriefOverlay.classList.remove("hidden");
      this.debriefKicker.textContent = "FLEET SIGNAL LOST";
      this.debriefTitle.textContent = "SORTIE FAILED";
      this.debriefTitle.style.color = "var(--red)";
      this.debriefDesc.textContent = reason;
      this.debriefGrid.innerHTML = `
      <span>Final Score</span><span class="val c-cyan">${totalScore.toLocaleString()}</span>
      <span>Best Career Score</span><span class="val c-emerald">${bestScore.toLocaleString()}</span>
    `;
      this.btnDebriefPrimary.textContent = "NEW CAMPAIGN";
      this.btnDebriefSecondary.classList.add("hidden");
    }
  };

  // src/main.ts
  var SAVE_KEY = "crosswind_vector_pilot_v1";
  async function boot() {
    if (document.fonts?.ready) {
      try {
        await document.fonts.ready;
      } catch {
      }
    }
    const saved = await loadState(SAVE_KEY, { bestScore: 0, highestSector: 1 });
    const audio = new RadarAudio();
    void audio.preload();
    const scene = new RadarScene();
    const ui = new RadarUI({
      onStart: () => scene.startNewCampaign(),
      onEngage: () => scene.launchFlight(),
      onRetry: () => scene.retryCurrentMission(),
      onDebriefPrimary: () => scene.advanceOrFinish(),
      onDebriefSecondary: () => scene.retryCurrentMission(),
      onToggleMute: () => audio.toggleMute()
    });
    ui.setMutedLabel(audio.isMuted());
    scene.configure({
      audio,
      ui,
      bestScore: saved.bestScore,
      onSaveBest: (bestScore, highestSector) => {
        ui.updateBestScore(bestScore);
        void saveState(SAVE_KEY, {
          bestScore,
          highestSector: Math.max(saved.highestSector, highestSector)
        });
      }
    });
    const config = {
      type: import_phaser2.default.AUTO,
      parent: "game-root",
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: "#050d18",
      scale: {
        mode: import_phaser2.default.Scale.RESIZE,
        autoCenter: import_phaser2.default.Scale.NO_CENTER
      },
      render: {
        antialias: true,
        mipmapFilter: "LINEAR_MIPMAP_LINEAR"
      },
      scene: [scene]
    };
    const phaserGame = new import_phaser2.default.Game(config);
    phaserGame.events.once("ready", () => {
      const canvas = phaserGame.canvas;
      if (canvas) {
        canvas.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          scene.setPaused(true);
        });
        canvas.addEventListener("webglcontextrestored", () => {
          scene.setPaused(false);
        });
      }
    });
    const handle = {
      get state() {
        return scene.getStateSnapshot();
      },
      sim(seconds) {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          scene.stepSimulation(dt);
        }
      },
      pause() {
        scene.setPaused(true);
      },
      resume() {
        scene.setPaused(false);
      },
      startGame() {
        scene.startNewCampaign();
      },
      launchFlight() {
        scene.launchFlight();
      },
      retryMission() {
        scene.retryCurrentMission();
      },
      nextMission() {
        scene.advanceOrFinish();
      }
    };
    window.game = handle;
  }
  void boot();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLW1sSlVYRy9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uL3NyYy9tYWluLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8udHMiLCAiLi4vc3JjL3NjZW5lcy9SYWRhclNjZW5lLnRzIiwgIi4uL3NyYy9taXNzaW9ucy50cyIsICIuLi9zcmMvdWkudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIm1vZHVsZS5leHBvcnRzID0gZ2xvYmFsVGhpcy5QaGFzZXI7XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgbG9hZFN0YXRlLCBzYXZlU3RhdGUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7IFJhZGFyQXVkaW8gfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7IFJhZGFyU2NlbmUgfSBmcm9tICcuL3NjZW5lcy9SYWRhclNjZW5lJztcbmltcG9ydCB7IFJhZGFyVUkgfSBmcm9tICcuL3VpJztcbmltcG9ydCB0eXBlIHsgR2FtZUhhbmRsZSwgU2F2ZURhdGEgfSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgU0FWRV9LRVkgPSAnY3Jvc3N3aW5kX3ZlY3Rvcl9waWxvdF92MSc7XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3QoKTogUHJvbWlzZTx2b2lkPiB7XG4gIC8vIEVuc3VyZSBjdXJhdGVkIG9mZmxpbmUgZm9udHMgYXJlIHJlYWR5IGJlZm9yZSBQaGFzZXIgcmVuZGVycyBjYW52YXMgdGV4dFxuICBpZiAoZG9jdW1lbnQuZm9udHM/LnJlYWR5KSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGRvY3VtZW50LmZvbnRzLnJlYWR5O1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gUHJvY2VlZCBldmVuIGlmIGZvbnQgcmVhZGluZXNzIHJlamVjdHNcbiAgICB9XG4gIH1cblxuICBjb25zdCBzYXZlZCA9IGF3YWl0IGxvYWRTdGF0ZTxTYXZlRGF0YT4oU0FWRV9LRVksIHsgYmVzdFNjb3JlOiAwLCBoaWdoZXN0U2VjdG9yOiAxIH0pO1xuICBjb25zdCBhdWRpbyA9IG5ldyBSYWRhckF1ZGlvKCk7XG4gIHZvaWQgYXVkaW8ucHJlbG9hZCgpO1xuXG4gIGNvbnN0IHNjZW5lID0gbmV3IFJhZGFyU2NlbmUoKTtcblxuICBjb25zdCB1aSA9IG5ldyBSYWRhclVJKHtcbiAgICBvblN0YXJ0OiAoKSA9PiBzY2VuZS5zdGFydE5ld0NhbXBhaWduKCksXG4gICAgb25FbmdhZ2U6ICgpID0+IHNjZW5lLmxhdW5jaEZsaWdodCgpLFxuICAgIG9uUmV0cnk6ICgpID0+IHNjZW5lLnJldHJ5Q3VycmVudE1pc3Npb24oKSxcbiAgICBvbkRlYnJpZWZQcmltYXJ5OiAoKSA9PiBzY2VuZS5hZHZhbmNlT3JGaW5pc2goKSxcbiAgICBvbkRlYnJpZWZTZWNvbmRhcnk6ICgpID0+IHNjZW5lLnJldHJ5Q3VycmVudE1pc3Npb24oKSxcbiAgICBvblRvZ2dsZU11dGU6ICgpID0+IGF1ZGlvLnRvZ2dsZU11dGUoKSxcbiAgfSk7XG4gIHVpLnNldE11dGVkTGFiZWwoYXVkaW8uaXNNdXRlZCgpKTtcblxuICBzY2VuZS5jb25maWd1cmUoe1xuICAgIGF1ZGlvLFxuICAgIHVpLFxuICAgIGJlc3RTY29yZTogc2F2ZWQuYmVzdFNjb3JlLFxuICAgIG9uU2F2ZUJlc3Q6IChiZXN0U2NvcmUsIGhpZ2hlc3RTZWN0b3IpID0+IHtcbiAgICAgIHVpLnVwZGF0ZUJlc3RTY29yZShiZXN0U2NvcmUpO1xuICAgICAgdm9pZCBzYXZlU3RhdGU8U2F2ZURhdGE+KFNBVkVfS0VZLCB7XG4gICAgICAgIGJlc3RTY29yZSxcbiAgICAgICAgaGlnaGVzdFNlY3RvcjogTWF0aC5tYXgoc2F2ZWQuaGlnaGVzdFNlY3RvciwgaGlnaGVzdFNlY3RvciksXG4gICAgICB9KTtcbiAgICB9LFxuICB9KTtcblxuICBjb25zdCBjb25maWc6IFBoYXNlci5UeXBlcy5Db3JlLkdhbWVDb25maWcgPSB7XG4gICAgdHlwZTogUGhhc2VyLkFVVE8sXG4gICAgcGFyZW50OiAnZ2FtZS1yb290JyxcbiAgICB3aWR0aDogd2luZG93LmlubmVyV2lkdGgsXG4gICAgaGVpZ2h0OiB3aW5kb3cuaW5uZXJIZWlnaHQsXG4gICAgYmFja2dyb3VuZENvbG9yOiAnIzA1MGQxOCcsXG4gICAgc2NhbGU6IHtcbiAgICAgIG1vZGU6IFBoYXNlci5TY2FsZS5SRVNJWkUsXG4gICAgICBhdXRvQ2VudGVyOiBQaGFzZXIuU2NhbGUuTk9fQ0VOVEVSLFxuICAgIH0sXG4gICAgcmVuZGVyOiB7XG4gICAgICBhbnRpYWxpYXM6IHRydWUsXG4gICAgICBtaXBtYXBGaWx0ZXI6ICdMSU5FQVJfTUlQTUFQX0xJTkVBUicsXG4gICAgfSxcbiAgICBzY2VuZTogW3NjZW5lXSxcbiAgfTtcblxuICBjb25zdCBwaGFzZXJHYW1lID0gbmV3IFBoYXNlci5HYW1lKGNvbmZpZyk7XG5cbiAgLy8gSGFuZGxlIFdlYkdMIGNvbnRleHQgbG9zcyBncmFjZWZ1bGx5XG4gIHBoYXNlckdhbWUuZXZlbnRzLm9uY2UoJ3JlYWR5JywgKCkgPT4ge1xuICAgIGNvbnN0IGNhbnZhcyA9IHBoYXNlckdhbWUuY2FudmFzO1xuICAgIGlmIChjYW52YXMpIHtcbiAgICAgIGNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCd3ZWJnbGNvbnRleHRsb3N0JywgKGUpID0+IHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBzY2VuZS5zZXRQYXVzZWQodHJ1ZSk7XG4gICAgICB9KTtcbiAgICAgIGNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCd3ZWJnbGNvbnRleHRyZXN0b3JlZCcsICgpID0+IHtcbiAgICAgICAgc2NlbmUuc2V0UGF1c2VkKGZhbHNlKTtcbiAgICAgIH0pO1xuICAgIH1cbiAgfSk7XG5cbiAgLy8gRXhwb3NlIGRldGVybWluaXN0aWMgaGFuZGxlIGZvciBhdXRvbWF0ZWQgdmVyaWZpY2F0aW9uICYgdHVuaW5nXG4gIGNvbnN0IGhhbmRsZTogR2FtZUhhbmRsZSA9IHtcbiAgICBnZXQgc3RhdGUoKSB7XG4gICAgICByZXR1cm4gc2NlbmUuZ2V0U3RhdGVTbmFwc2hvdCgpO1xuICAgIH0sXG4gICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgKiA2MCkpO1xuICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgc2NlbmUuc3RlcFNpbXVsYXRpb24oZHQpO1xuICAgICAgfVxuICAgIH0sXG4gICAgcGF1c2UoKSB7XG4gICAgICBzY2VuZS5zZXRQYXVzZWQodHJ1ZSk7XG4gICAgfSxcbiAgICByZXN1bWUoKSB7XG4gICAgICBzY2VuZS5zZXRQYXVzZWQoZmFsc2UpO1xuICAgIH0sXG4gICAgc3RhcnRHYW1lKCkge1xuICAgICAgc2NlbmUuc3RhcnROZXdDYW1wYWlnbigpO1xuICAgIH0sXG4gICAgbGF1bmNoRmxpZ2h0KCkge1xuICAgICAgc2NlbmUubGF1bmNoRmxpZ2h0KCk7XG4gICAgfSxcbiAgICByZXRyeU1pc3Npb24oKSB7XG4gICAgICBzY2VuZS5yZXRyeUN1cnJlbnRNaXNzaW9uKCk7XG4gICAgfSxcbiAgICBuZXh0TWlzc2lvbigpIHtcbiAgICAgIHNjZW5lLmFkdmFuY2VPckZpbmlzaCgpO1xuICAgIH0sXG4gIH07XG4gIHdpbmRvdy5nYW1lID0gaGFuZGxlO1xufVxuXG52b2lkIGJvb3QoKTtcbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbi8qKlxuICogQXZpYXRpb24gcmFkYXIgYXVkaW8gY29udHJvbGxlcjpcbiAqIC0gTG9hZHMgZ2VuZXJhdGVkIGFtYmllbnQgQkdNIChgYXNzZXRzL2F1ZGlvL3JhZGFyX2FtYmllbnQubXAzYClcbiAqIC0gU3ludGhlc2l6ZXMgY3Jpc3AgY29ja3BpdC9yYWRhciBTRlggZGlyZWN0bHkgb250byBgYXVkaW8uc2Z4R2FpbmBcbiAqICAgc28gbXV0ZSBwZXJzaXN0ZW5jZSwgdm9sdW1lIGJ1c2VzLCBhbmQgaU9TIGdlc3R1cmUgdW5sb2NrIHdvcmsgc2VhbWxlc3NseS5cbiAqL1xuZXhwb3J0IGNsYXNzIFJhZGFyQXVkaW8ge1xuICBwcml2YXRlIHJlYWRvbmx5IG1ncjogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGJnbUxvYWRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGJnbVN0YXJ0ZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBsYXN0VGlja1RpbWUgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubWdyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjQyLFxuICAgICAgc2Z4Vm9sdW1lOiAwLjcyLFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdjcm9zc3dpbmRfdmVjdG9yX3BpbG90X211dGVkJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogNDAsXG4gICAgfSk7XG4gIH1cblxuICBhc3luYyBwcmVsb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCByZXMgPSBhd2FpdCB0aGlzLm1nci5sb2FkKHtcbiAgICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL3JhZGFyX2FtYmllbnQubXAzJyxcbiAgICAgIH0pO1xuICAgICAgdGhpcy5iZ21Mb2FkZWQgPSByZXMubG9hZGVkLmluY2x1ZGVzKCdiZ20nKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHRoaXMuYmdtTG9hZGVkID0gZmFsc2U7XG4gICAgfVxuICB9XG5cbiAgdW5sb2NrQW5kU3RhcnRCZ20oKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IudW5sb2NrKCk7XG4gICAgaWYgKHRoaXMuYmdtTG9hZGVkICYmICF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLm1nci5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC40MiwgZmFkZU1zOiA2MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5tZ3IuaXNNdXRlZCgpO1xuICB9XG5cbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICB0aGlzLm1nci51bmxvY2soKTtcbiAgICByZXR1cm4gdGhpcy5tZ3IudG9nZ2xlTXV0ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXROb2RlcygpOiB7IGN0eDogQXVkaW9Db250ZXh0OyBvdXQ6IEdhaW5Ob2RlIH0gfCBudWxsIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1nci5jb250ZXh0O1xuICAgIGNvbnN0IG91dCA9IHRoaXMubWdyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIW91dCB8fCB0aGlzLm1nci5pc011dGVkKCkpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBjdHgucmVzdW1lKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH1cbiAgICByZXR1cm4geyBjdHgsIG91dCB9O1xuICB9XG5cbiAgLyoqIFN1YnRsZSByYWRhciBzb25hciBwaW5nICovXG4gIHBsYXlSYWRhclBpbmcoKTogdm9pZCB7XG4gICAgY29uc3QgbiA9IHRoaXMuZ2V0Tm9kZXMoKTtcbiAgICBpZiAoIW4pIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBuO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAnc2luZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxMTgwLCBub3cpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSg4ODAsIG5vdyArIDAuMjIpO1xuXG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCBub3cpO1xuICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjExLCBub3cgKyAwLjAxMik7XG4gICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDA4LCBub3cgKyAwLjM0KTtcblxuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydChub3cpO1xuICAgIG9zYy5zdG9wKG5vdyArIDAuMzYpO1xuICB9XG5cbiAgLyoqIENyaXNwIHRhY3RpY2FsIHZlY3RvciBkaWFsIHRpY2sgd2hpbGUgYWltaW5nICovXG4gIHBsYXlWZWN0b3JUaWNrKGFsaWdubWVudDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgbm93TXMgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICBpZiAobm93TXMgLSB0aGlzLmxhc3RUaWNrVGltZSA8IDY1KSByZXR1cm47XG4gICAgdGhpcy5sYXN0VGlja1RpbWUgPSBub3dNcztcblxuICAgIGNvbnN0IG4gPSB0aGlzLmdldE5vZGVzKCk7XG4gICAgaWYgKCFuKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gbjtcbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3RyaWFuZ2xlJztcbiAgICBjb25zdCBiYXNlRnJlcSA9IDUyMCArIE1hdGgubWF4KC0xLCBNYXRoLm1pbigxLCBhbGlnbm1lbnQpKSAqIDE4MDtcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGJhc2VGcmVxLCBub3cpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZShiYXNlRnJlcSAqIDEuMTUsIG5vdyArIDAuMDM1KTtcblxuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgbm93KTtcbiAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4wNiwgbm93ICsgMC4wMDYpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAwOCwgbm93ICsgMC4wNDUpO1xuXG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgb3NjLnN0b3Aobm93ICsgMC4wNSk7XG4gIH1cblxuICAvKiogRW5naW5lIHRocnVzdCBlbmdhZ2Ugd2hvb3NoICsgbG9jayBjaGltZSAqL1xuICBwbGF5TGF1bmNoKGlzRmVycnk6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBjb25zdCBuID0gdGhpcy5nZXROb2RlcygpO1xuICAgIGlmICghbikgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IG47XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgLy8gTG93IGVuZ2luZSBzcG9vbFxuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSBpc0ZlcnJ5ID8gJ3Nhd3Rvb3RoJyA6ICd0cmlhbmdsZSc7XG4gICAgY29uc3Qgc3RhcnRIeiA9IGlzRmVycnkgPyA4MiA6IDEzNTtcbiAgICBjb25zdCBlbmRIeiA9IGlzRmVycnkgPyAxNDggOiAyOTA7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShzdGFydEh6LCBub3cpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZShlbmRIeiwgbm93ICsgMC4zMik7XG5cbiAgICBjb25zdCBmaWx0ZXIgPSBjdHguY3JlYXRlQmlxdWFkRmlsdGVyKCk7XG4gICAgZmlsdGVyLnR5cGUgPSAnbG93cGFzcyc7XG4gICAgZmlsdGVyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg2NTAsIG5vdyk7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIG5vdyk7XG4gICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMTgsIG5vdyArIDAuMDQpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjQyKTtcblxuICAgIG9zYy5jb25uZWN0KGZpbHRlcik7XG4gICAgZmlsdGVyLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgb3NjLnN0b3Aobm93ICsgMC40NSk7XG5cbiAgICAvLyBDcmlzcCB2ZWN0b3ItbG9jayBjaGlycFxuICAgIGNvbnN0IGNoaXJwID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBjR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgY2hpcnAudHlwZSA9ICdzaW5lJztcbiAgICBjaGlycC5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoNjYwLCBub3cpO1xuICAgIGNoaXJwLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg5OTAsIG5vdyArIDAuMDYpO1xuICAgIGNHYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIG5vdyk7XG4gICAgY0dhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjEyLCBub3cgKyAwLjAxNSk7XG4gICAgY0dhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjE4KTtcbiAgICBjaGlycC5jb25uZWN0KGNHYWluKTtcbiAgICBjR2Fpbi5jb25uZWN0KG91dCk7XG4gICAgY2hpcnAuc3RhcnQobm93KTtcbiAgICBjaGlycC5zdG9wKG5vdyArIDAuMik7XG4gIH1cblxuICAvKiogV2luZCBzaGVhciBhbWJlci9yZWQgd2FybmluZyBkb3VibGUtYmVlcCAqL1xuICBwbGF5U2hlYXJXYXJuaW5nKCk6IHZvaWQge1xuICAgIGNvbnN0IG4gPSB0aGlzLmdldE5vZGVzKCk7XG4gICAgaWYgKCFuKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gbjtcbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI7IGkrKykge1xuICAgICAgY29uc3QgdCA9IG5vdyArIGkgKiAwLjE2O1xuICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgb3NjLnR5cGUgPSAnc3F1YXJlJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoODQwLCB0KTtcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoNjIwLCB0ICsgMC4wNyk7XG5cbiAgICAgIGNvbnN0IGZpbHRlciA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICAgIGZpbHRlci50eXBlID0gJ2JhbmRwYXNzJztcbiAgICAgIGZpbHRlci5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoOTAwLCB0KTtcblxuICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCB0KTtcbiAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjE1LCB0ICsgMC4wMTIpO1xuICAgICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIHQgKyAwLjEzKTtcblxuICAgICAgb3NjLmNvbm5lY3QoZmlsdGVyKTtcbiAgICAgIGZpbHRlci5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgICBvc2Muc3RhcnQodCk7XG4gICAgICBvc2Muc3RvcCh0ICsgMC4xNCk7XG4gICAgfVxuICB9XG5cbiAgLyoqIEd1c3QgaW1wYWN0IHdob29zaCB3aGVuIHdpbmQgc2hlYXIgc2hpZnRzICovXG4gIHBsYXlHdXN0U2hpZnQoKTogdm9pZCB7XG4gICAgY29uc3QgbiA9IHRoaXMuZ2V0Tm9kZXMoKTtcbiAgICBpZiAoIW4pIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBuO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIGNvbnN0IGJ1ZmZlclNpemUgPSBNYXRoLmZsb29yKGN0eC5zYW1wbGVSYXRlICogMC4zNSk7XG4gICAgY29uc3QgYnVmZmVyID0gY3R4LmNyZWF0ZUJ1ZmZlcigxLCBidWZmZXJTaXplLCBjdHguc2FtcGxlUmF0ZSk7XG4gICAgY29uc3QgZGF0YSA9IGJ1ZmZlci5nZXRDaGFubmVsRGF0YSgwKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGJ1ZmZlclNpemU7IGkrKykge1xuICAgICAgZGF0YVtpXSA9IChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogTWF0aC5zaW4oKGkgLyBidWZmZXJTaXplKSAqIE1hdGguUEkpO1xuICAgIH1cblxuICAgIGNvbnN0IG5vaXNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgIG5vaXNlLmJ1ZmZlciA9IGJ1ZmZlcjtcblxuICAgIGNvbnN0IGZpbHRlciA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICBmaWx0ZXIudHlwZSA9ICdiYW5kcGFzcyc7XG4gICAgZmlsdGVyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgzMjAsIG5vdyk7XG4gICAgZmlsdGVyLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDExMDAsIG5vdyArIDAuMTgpO1xuICAgIGZpbHRlci5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgyNjAsIG5vdyArIDAuMzUpO1xuICAgIGZpbHRlci5RLnZhbHVlID0gMS42O1xuXG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMjIsIG5vdyk7XG4gICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMzUpO1xuXG4gICAgbm9pc2UuY29ubmVjdChmaWx0ZXIpO1xuICAgIGZpbHRlci5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIG5vaXNlLnN0YXJ0KG5vdyk7XG4gIH1cblxuICAvKiogQ2xlYW4gcHJlY2lzaW9uIHRvdWNoZG93biBoYXJtb25pYyBjaG9yZCAqL1xuICBwbGF5VG91Y2hkb3duKHByZWNpc2lvblBjdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgbiA9IHRoaXMuZ2V0Tm9kZXMoKTtcbiAgICBpZiAoIW4pIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBuO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIGNvbnN0IG5vdGVzID0gcHJlY2lzaW9uUGN0ID49IDg1ID8gWzUyMy4yNSwgNjU5LjI1LCA3ODMuOTksIDEwNDYuNV0gOiBbNDQwLCA1NTQuMzcsIDY1OS4yNV07XG4gICAgbm90ZXMuZm9yRWFjaCgoZnJlcSwgaWR4KSA9PiB7XG4gICAgICBjb25zdCB0ID0gbm93ICsgaWR4ICogMC4wNTU7XG4gICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZnJlcSwgdCk7XG5cbiAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgdCk7XG4gICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4xNCwgdCArIDAuMDIpO1xuICAgICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDA4LCB0ICsgMC41NSk7XG5cbiAgICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgICBvc2Muc3RhcnQodCk7XG4gICAgICBvc2Muc3RvcCh0ICsgMC41OCk7XG4gICAgfSk7XG4gIH1cblxuICAvKiogT2ZmLWNvdXJzZSAvIHJpZGdlIGNvbGxpc2lvbiBhbGFybSAqL1xuICBwbGF5RmFpbCgpOiB2b2lkIHtcbiAgICBjb25zdCBuID0gdGhpcy5nZXROb2RlcygpO1xuICAgIGlmICghbikgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IG47XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICdzYXd0b290aCc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgyNDAsIG5vdyk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDk1LCBub3cgKyAwLjM4KTtcblxuICAgIGNvbnN0IGZpbHRlciA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICBmaWx0ZXIudHlwZSA9ICdsb3dwYXNzJztcbiAgICBmaWx0ZXIuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDUyMCwgbm93KTtcblxuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgbm93KTtcbiAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4xOCwgbm93ICsgMC4wMik7XG4gICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuNDIpO1xuXG4gICAgb3NjLmNvbm5lY3QoZmlsdGVyKTtcbiAgICBmaWx0ZXIuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQobm93KTtcbiAgICBvc2Muc3RvcChub3cgKyAwLjQ1KTtcbiAgfVxuXG4gIGRpc3Bvc2UoKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IuZGlzcG9zZSgpO1xuICB9XG59XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgS05PVF9UT19QWF9QRVJfU0VDLCBNSVNTSU9OUywgVklSVFVBTF9IRUlHSFQsIFZJUlRVQUxfV0lEVEggfSBmcm9tICcuLi9taXNzaW9ucyc7XG5pbXBvcnQgdHlwZSB7IFJhZGFyQXVkaW8gfSBmcm9tICcuLi9hdWRpbyc7XG5pbXBvcnQgdHlwZSB7XG4gIEZsaWdodFBoYXNlLFxuICBHYW1lU3RhdGVTbmFwc2hvdCxcbiAgTGFuZGluZ1Jlc3VsdCxcbiAgTWlzc2lvbkRlZixcbiAgU2NyZWVuTW9kZSxcbiAgVGVsZW1ldHJ5U25hcHNob3QsXG4gIFZlYzIsXG59IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB0eXBlIHsgUmFkYXJVSSB9IGZyb20gJy4uL3VpJztcblxuY29uc3QgTUFYX0xJVkVTID0gMztcbi8qKiBWZWN0b3IgZGlzcGxheSBzY2FsZTogcGl4ZWxzIHBlciBrbm90IGZvciBoZWFkaW5nL3dpbmQvcmVzdWx0YW50IGFycm93cyAqL1xuY29uc3QgVkVDX0RJU1BMQVlfU0NBTEUgPSAxLjQ1O1xuXG5pbnRlcmZhY2UgV2luZFBhcnRpY2xlIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgVHJhaWxEb3Qge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgYWxwaGE6IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIEJ1cnN0UGFydGljbGUge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG4gIGNvbG9yOiBudW1iZXI7XG4gIHJhZGl1czogbnVtYmVyO1xufVxuXG5leHBvcnQgY2xhc3MgUmFkYXJTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHByaXZhdGUgYXVkaW8hOiBSYWRhckF1ZGlvO1xuICBwcml2YXRlIHVpITogUmFkYXJVSTtcbiAgcHJpdmF0ZSBvblNhdmVCZXN0ITogKHNjb3JlOiBudW1iZXIsIHNlY3RvcjogbnVtYmVyKSA9PiB2b2lkO1xuXG4gIC8vIEdhbWUgc3RhdGVcbiAgcHJpdmF0ZSBzY3JlZW5Nb2RlOiBTY3JlZW5Nb2RlID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBwaGFzZTogRmxpZ2h0UGhhc2UgPSAnYWltaW5nJztcbiAgcHJpdmF0ZSBtaXNzaW9uSW5kZXggPSAwO1xuICBwcml2YXRlIHNjb3JlID0gMDtcbiAgcHJpdmF0ZSBiZXN0U2NvcmUgPSAwO1xuICBwcml2YXRlIGxpdmVzID0gTUFYX0xJVkVTO1xuXG4gIC8vIENyYWZ0ICYgcGh5c2ljcyBzdGF0ZSBpbiB2aXJ0dWFsIDEyODB4NzIwIHJhZGFyIHNwYWNlXG4gIHByaXZhdGUgY3JhZnRQb3M6IFZlYzIgPSB7IHg6IDIxMCwgeTogMzgwIH07XG4gIHByaXZhdGUgaGVhZGluZ1ZlYzogVmVjMiA9IHsgeDogMTE1LCB5OiAwIH07IC8vIG1hdGggY29vcmRzICgreCByaWdodCwgK3kgdXApXG4gIHByaXZhdGUgY3VycmVudFdpbmQ6IFZlYzIgPSB7IHg6IDAsIHk6IDM4IH07XG4gIHByaXZhdGUgZmxpZ2h0RWxhcHNlZCA9IDA7XG4gIHByaXZhdGUgZnVlbFJlbWFpbmluZyA9IDExO1xuICBwcml2YXRlIGRvdFNhbXBsZVN1bSA9IDA7XG4gIHByaXZhdGUgZG90U2FtcGxlQ291bnQgPSAwO1xuXG4gIC8vIFdpbmQgc2hlYXIgc3RhdGVcbiAgcHJpdmF0ZSB0cmlnZ2VyZWRTaGVhcnM6IFNldDxudW1iZXI+ID0gbmV3IFNldCgpO1xuICBwcml2YXRlIHdhcm5lZFNoZWFyczogU2V0PG51bWJlcj4gPSBuZXcgU2V0KCk7XG4gIHByaXZhdGUgYWN0aXZlU2hlYXJXYXJuaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgYWN0aXZlU2hlYXJDb3VudGRvd24gPSAwO1xuICBwcml2YXRlIGFjdGl2ZVNoZWFyQ2FsbG91dCA9ICcnO1xuXG4gIC8vIFJhZGFyIGFuaW1hdGlvbiAmIHZpc3VhbCBzdGF0ZVxuICBwcml2YXRlIHJhZGFyQW5nbGUgPSAwO1xuICBwcml2YXRlIHB1bHNlVGltZSA9IDA7XG4gIHByaXZhdGUgaXNQb2ludGVyQWltaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgaXNQYXVzZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSB3aW5kUGFydGljbGVzOiBXaW5kUGFydGljbGVbXSA9IFtdO1xuICBwcml2YXRlIHRyYWlsRG90czogVHJhaWxEb3RbXSA9IFtdO1xuICBwcml2YXRlIGJ1cnN0UGFydGljbGVzOiBCdXJzdFBhcnRpY2xlW10gPSBbXTtcbiAgcHJpdmF0ZSBhdHRyYWN0VGltZSA9IDA7XG5cbiAgLy8gUGhhc2VyIERpc3BsYXkgT2JqZWN0c1xuICBwcml2YXRlIGJnSW1hZ2UhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgZ3JpZEdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSB0YXJnZXRTcHJpdGUhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgb2JzdGFjbGVTcHJpdGVzOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2VbXSA9IFtdO1xuICBwcml2YXRlIGNyYWZ0U3ByaXRlITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIHZlY3RvckdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBmeEdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBsYWJlbFZoITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgbGFiZWxWdyE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIGxhYmVsVnIhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBsYWJlbFRhcmdldCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuXG4gIC8vIElucHV0XG4gIHByaXZhdGUgY3Vyc29ycyE6IFBoYXNlci5UeXBlcy5JbnB1dC5LZXlib2FyZC5DdXJzb3JLZXlzO1xuICBwcml2YXRlIGtleVchOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5O1xuICBwcml2YXRlIGtleUEhOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5O1xuICBwcml2YXRlIGtleVMhOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5O1xuICBwcml2YXRlIGtleUQhOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5O1xuICBwcml2YXRlIGtleVNwYWNlITogUGhhc2VyLklucHV0LktleWJvYXJkLktleTtcbiAgcHJpdmF0ZSBrZXlFbnRlciE6IFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXk7XG4gIHByaXZhdGUga2V5UiE6IFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXk7XG4gIHByaXZhdGUgZ2FtZXBhZEJ0bkxhdGNoID0gZmFsc2U7XG5cbiAgLy8gUmVzcG9uc2l2ZSB2aWV3cG9ydCB0cmFuc2Zvcm0gKHZpcnR1YWwgMTI4MHg3MjAgLT4gY2FudmFzKVxuICBwcml2YXRlIHZpZXdTY2FsZSA9IDE7XG4gIHByaXZhdGUgdmlld09mZnNldFggPSAwO1xuICBwcml2YXRlIHZpZXdPZmZzZXRZID0gMDtcbiAgcHJpdmF0ZSByZXNpemVIYW5kbGVyPzogKGdhbWVTaXplOiBQaGFzZXIuU3RydWN0cy5TaXplKSA9PiB2b2lkO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHN1cGVyKHsga2V5OiAnUmFkYXJTY2VuZScgfSk7XG4gIH1cblxuICBjb25maWd1cmUoZGVwczoge1xuICAgIGF1ZGlvOiBSYWRhckF1ZGlvO1xuICAgIHVpOiBSYWRhclVJO1xuICAgIGJlc3RTY29yZTogbnVtYmVyO1xuICAgIG9uU2F2ZUJlc3Q6IChzY29yZTogbnVtYmVyLCBzZWN0b3I6IG51bWJlcikgPT4gdm9pZDtcbiAgfSk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8gPSBkZXBzLmF1ZGlvO1xuICAgIHRoaXMudWkgPSBkZXBzLnVpO1xuICAgIHRoaXMuYmVzdFNjb3JlID0gZGVwcy5iZXN0U2NvcmU7XG4gICAgdGhpcy5vblNhdmVCZXN0ID0gZGVwcy5vblNhdmVCZXN0O1xuICB9XG5cbiAgcHJlbG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ3JhZGFyX3RlcnJhaW4nLCAnYXNzZXRzL2JhY2tncm91bmRzL3JhZGFyX3RlcnJhaW4ucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdidXNoX3BsYW5lJywgJ2Fzc2V0cy9zcHJpdGVzL2J1c2hfcGxhbmUucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdyaXZlcl9mZXJyeScsICdhc3NldHMvc3ByaXRlcy9yaXZlcl9mZXJyeS5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2FpcnN0cmlwJywgJ2Fzc2V0cy9zcHJpdGVzL2FpcnN0cmlwLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgncml2ZXJfZG9jaycsICdhc3NldHMvc3ByaXRlcy9yaXZlcl9kb2NrLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgncmlkZ2VfaGF6YXJkJywgJ2Fzc2V0cy9zcHJpdGVzL3JpZGdlX2hhemFyZC5wbmcnKTtcbiAgfVxuXG4gIGNyZWF0ZSgpOiB2b2lkIHtcbiAgICAvLyBSZXNldCBzaW5nbGV0b24gc2NlbmUgc3RhdGUgY2xlYW5seVxuICAgIHRoaXMuc2NyZWVuTW9kZSA9ICd0aXRsZSc7XG4gICAgdGhpcy5waGFzZSA9ICdhaW1pbmcnO1xuICAgIHRoaXMubWlzc2lvbkluZGV4ID0gMDtcbiAgICB0aGlzLnNjb3JlID0gMDtcbiAgICB0aGlzLmxpdmVzID0gTUFYX0xJVkVTO1xuICAgIHRoaXMuaXNQb2ludGVyQWltaW5nID0gZmFsc2U7XG4gICAgdGhpcy5pc1BhdXNlZCA9IGZhbHNlO1xuICAgIHRoaXMub2JzdGFjbGVTcHJpdGVzID0gW107XG4gICAgdGhpcy50cmFpbERvdHMgPSBbXTtcbiAgICB0aGlzLmJ1cnN0UGFydGljbGVzID0gW107XG4gICAgdGhpcy5pbml0V2luZFBhcnRpY2xlcygpO1xuXG4gICAgLy8gQmFja2dyb3VuZCBpbWFnZVxuICAgIHRoaXMuYmdJbWFnZSA9IHRoaXMuYWRkLmltYWdlKDAsIDAsICdyYWRhcl90ZXJyYWluJykuc2V0T3JpZ2luKDAuNSwgMC41KS5zZXREZXB0aCgwKTtcbiAgICB0aGlzLmJnSW1hZ2Uuc2V0QWxwaGEoMC43Nik7XG5cbiAgICAvLyBSYWRhciBncmlkICsgc3dlZXAgKyBmaWVsZCB3aW5kIGFycm93c1xuICAgIHRoaXMuZ3JpZEdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoMSk7XG5cbiAgICAvLyBUYXJnZXQgYWlyc3RyaXAgLyBkb2NrXG4gICAgdGhpcy50YXJnZXRTcHJpdGUgPSB0aGlzLmFkZC5pbWFnZSgwLCAwLCAnYWlyc3RyaXAnKS5zZXRPcmlnaW4oMC41LCAwLjUpLnNldERlcHRoKDMpO1xuXG4gICAgLy8gQ3JhZnQgc3ByaXRlXG4gICAgdGhpcy5jcmFmdFNwcml0ZSA9IHRoaXMuYWRkLmltYWdlKDAsIDAsICdidXNoX3BsYW5lJykuc2V0T3JpZ2luKDAuNSwgMC41KS5zZXREZXB0aCg2KTtcblxuICAgIC8vIFZlY3RvciBhcnJvd3MgJiBwcmVkaWN0ZWQgZmxpZ2h0IHBhdGhcbiAgICB0aGlzLnZlY3RvckdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoNSk7XG4gICAgdGhpcy5meEdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoNyk7XG5cbiAgICAvLyBGbG9hdGluZyB2ZWN0b3IgdGFncyBvbiByYWRhclxuICAgIGNvbnN0IHRhZ1N0eWxlID0gKGNvbG9yOiBzdHJpbmcpOiBQaGFzZXIuVHlwZXMuR2FtZU9iamVjdHMuVGV4dC5UZXh0U3R5bGUgPT4gKHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTcGFjZU1vbm8sIG1vbm9zcGFjZScsXG4gICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICBjb2xvcixcbiAgICAgIGJhY2tncm91bmRDb2xvcjogJ3JnYmEoNSwgMTQsIDI2LCAwLjc4KScsXG4gICAgICBwYWRkaW5nOiB7IHg6IDQsIHk6IDIgfSxcbiAgICB9KTtcbiAgICB0aGlzLmxhYmVsVmggPSB0aGlzLmFkZC50ZXh0KDAsIDAsICdWaCcsIHRhZ1N0eWxlKCcjMzhlOGZmJykpLnNldE9yaWdpbigwLjUpLnNldERlcHRoKDgpO1xuICAgIHRoaXMubGFiZWxWdyA9IHRoaXMuYWRkLnRleHQoMCwgMCwgJ1Z3JywgdGFnU3R5bGUoJyNmYmJmMjQnKSkuc2V0T3JpZ2luKDAuNSkuc2V0RGVwdGgoOCk7XG4gICAgdGhpcy5sYWJlbFZyID0gdGhpcy5hZGQudGV4dCgwLCAwLCAnVnInLCB0YWdTdHlsZSgnIzM0ZjVhOCcpKS5zZXRPcmlnaW4oMC41KS5zZXREZXB0aCg4KTtcbiAgICB0aGlzLmxhYmVsVGFyZ2V0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDAsICdUQVJHRVQgTFonLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdDaGFrcmFQZXRjaCwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICAgIGNvbG9yOiAnIzM0ZjVhOCcsXG4gICAgICAgIGJhY2tncm91bmRDb2xvcjogJ3JnYmEoNSwgMTQsIDI2LCAwLjc1KScsXG4gICAgICAgIHBhZGRpbmc6IHsgeDogNSwgeTogMiB9LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDgpO1xuXG4gICAgLy8gS2V5Ym9hcmQgYmluZGluZ3NcbiAgICBpZiAodGhpcy5pbnB1dC5rZXlib2FyZCkge1xuICAgICAgdGhpcy5jdXJzb3JzID0gdGhpcy5pbnB1dC5rZXlib2FyZC5jcmVhdGVDdXJzb3JLZXlzKCk7XG4gICAgICB0aGlzLmtleVcgPSB0aGlzLmlucHV0LmtleWJvYXJkLmFkZEtleShQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuVyk7XG4gICAgICB0aGlzLmtleUEgPSB0aGlzLmlucHV0LmtleWJvYXJkLmFkZEtleShQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuQSk7XG4gICAgICB0aGlzLmtleVMgPSB0aGlzLmlucHV0LmtleWJvYXJkLmFkZEtleShQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuUyk7XG4gICAgICB0aGlzLmtleUQgPSB0aGlzLmlucHV0LmtleWJvYXJkLmFkZEtleShQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuRCk7XG4gICAgICB0aGlzLmtleVNwYWNlID0gdGhpcy5pbnB1dC5rZXlib2FyZC5hZGRLZXkoUGhhc2VyLklucHV0LktleWJvYXJkLktleUNvZGVzLlNQQUNFKTtcbiAgICAgIHRoaXMua2V5RW50ZXIgPSB0aGlzLmlucHV0LmtleWJvYXJkLmFkZEtleShQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuRU5URVIpO1xuICAgICAgdGhpcy5rZXlSID0gdGhpcy5pbnB1dC5rZXlib2FyZC5hZGRLZXkoUGhhc2VyLklucHV0LktleWJvYXJkLktleUNvZGVzLlIpO1xuICAgIH1cblxuICAgIC8vIERpcmVjdCBwb2ludGVyL3RvdWNoIGFpbWluZyBvbiByYWRhciBjYW52YXNcbiAgICB0aGlzLmlucHV0Lm9uKCdwb2ludGVyZG93bicsIChwb2ludGVyOiBQaGFzZXIuSW5wdXQuUG9pbnRlcikgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgaWYgKHRoaXMuc2NyZWVuTW9kZSAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICBpZiAodGhpcy5waGFzZSAhPT0gJ2FpbWluZycgJiYgdGhpcy5waGFzZSAhPT0gJ2ZseWluZycpIHJldHVybjtcbiAgICAgIHRoaXMuaXNQb2ludGVyQWltaW5nID0gdHJ1ZTtcbiAgICAgIHRoaXMuYWltSGVhZGluZ0Zyb21TY3JlZW5Qb2ludChwb2ludGVyLngsIHBvaW50ZXIueSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmlucHV0Lm9uKCdwb2ludGVybW92ZScsIChwb2ludGVyOiBQaGFzZXIuSW5wdXQuUG9pbnRlcikgPT4ge1xuICAgICAgaWYgKCF0aGlzLmlzUG9pbnRlckFpbWluZyB8fCB0aGlzLnNjcmVlbk1vZGUgIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgICAgaWYgKHRoaXMucGhhc2UgIT09ICdhaW1pbmcnICYmIHRoaXMucGhhc2UgIT09ICdmbHlpbmcnKSByZXR1cm47XG4gICAgICB0aGlzLmFpbUhlYWRpbmdGcm9tU2NyZWVuUG9pbnQocG9pbnRlci54LCBwb2ludGVyLnkpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5pbnB1dC5vbigncG9pbnRlcnVwJywgKCkgPT4ge1xuICAgICAgdGhpcy5pc1BvaW50ZXJBaW1pbmcgPSBmYWxzZTtcbiAgICB9KTtcblxuICAgIC8vIFJlc3BvbnNpdmUgbGF5b3V0XG4gICAgdGhpcy51cGRhdGVWaWV3cG9ydExheW91dCh0aGlzLnNjYWxlLndpZHRoLCB0aGlzLnNjYWxlLmhlaWdodCk7XG4gICAgdGhpcy5yZXNpemVIYW5kbGVyID0gKGdhbWVTaXplOiBQaGFzZXIuU3RydWN0cy5TaXplKSA9PiB7XG4gICAgICB0aGlzLnVwZGF0ZVZpZXdwb3J0TGF5b3V0KGdhbWVTaXplLndpZHRoLCBnYW1lU2l6ZS5oZWlnaHQpO1xuICAgIH07XG4gICAgdGhpcy5zY2FsZS5vbigncmVzaXplJywgdGhpcy5yZXNpemVIYW5kbGVyKTtcbiAgICB0aGlzLmV2ZW50cy5vbmNlKCdzaHV0ZG93bicsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLnJlc2l6ZUhhbmRsZXIpIHtcbiAgICAgICAgdGhpcy5zY2FsZS5vZmYoJ3Jlc2l6ZScsIHRoaXMucmVzaXplSGFuZGxlcik7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICAvLyBMb2FkIHNlY3RvciAwIGludG8gYmFja2dyb3VuZCBhdHRyYWN0IG1vZGVcbiAgICB0aGlzLmxvYWRNaXNzaW9uKDApO1xuICAgIHRoaXMudWkubWFya1NjZW5lUmVhZHkodGhpcy5iZXN0U2NvcmUpO1xuICAgIHRoaXMudWkuc2hvd1RpdGxlKCk7XG4gIH1cblxuICBwcml2YXRlIGluaXRXaW5kUGFydGljbGVzKCk6IHZvaWQge1xuICAgIHRoaXMud2luZFBhcnRpY2xlcyA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNDI7IGkrKykge1xuICAgICAgdGhpcy53aW5kUGFydGljbGVzLnB1c2goe1xuICAgICAgICB4OiBNYXRoLnJhbmRvbSgpICogVklSVFVBTF9XSURUSCxcbiAgICAgICAgeTogTWF0aC5yYW5kb20oKSAqIFZJUlRVQUxfSEVJR0hULFxuICAgICAgICBsaWZlOiBNYXRoLnJhbmRvbSgpICogMi4yLFxuICAgICAgICBtYXhMaWZlOiAxLjYgKyBNYXRoLnJhbmRvbSgpICogMS40LFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVWaWV3cG9ydExheW91dCh3aWR0aDogbnVtYmVyLCBoZWlnaHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNhZmVXID0gTWF0aC5tYXgoMzIwLCB3aWR0aCk7XG4gICAgY29uc3Qgc2FmZUggPSBNYXRoLm1heCgyNDAsIGhlaWdodCk7XG4gICAgdGhpcy52aWV3U2NhbGUgPSBNYXRoLm1pbihzYWZlVyAvIFZJUlRVQUxfV0lEVEgsIHNhZmVIIC8gVklSVFVBTF9IRUlHSFQpO1xuICAgIHRoaXMudmlld09mZnNldFggPSAoc2FmZVcgLSBWSVJUVUFMX1dJRFRIICogdGhpcy52aWV3U2NhbGUpICogMC41O1xuICAgIHRoaXMudmlld09mZnNldFkgPSAoc2FmZUggLSBWSVJUVUFMX0hFSUdIVCAqIHRoaXMudmlld1NjYWxlKSAqIDAuNTtcblxuICAgIC8vIENvdmVyIGJhY2tncm91bmQgc2VhbWxlc3NseSBhY3Jvc3MgdGhlIHdob2xlIHZpZXdwb3J0XG4gICAgaWYgKHRoaXMuYmdJbWFnZSkge1xuICAgICAgY29uc3QgYmdTY2FsZSA9IE1hdGgubWF4KHNhZmVXIC8gMjA0OCwgc2FmZUggLyAxMDI0KTtcbiAgICAgIHRoaXMuYmdJbWFnZS5zZXRQb3NpdGlvbihzYWZlVyAqIDAuNSwgc2FmZUggKiAwLjUpLnNldFNjYWxlKGJnU2NhbGUpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgd29ybGRUb1NjcmVlbih3eDogbnVtYmVyLCB3eTogbnVtYmVyKTogVmVjMiB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IHRoaXMudmlld09mZnNldFggKyB3eCAqIHRoaXMudmlld1NjYWxlLFxuICAgICAgeTogdGhpcy52aWV3T2Zmc2V0WSArIHd5ICogdGhpcy52aWV3U2NhbGUsXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgc2NyZWVuVG9Xb3JsZChzeDogbnVtYmVyLCBzeTogbnVtYmVyKTogVmVjMiB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IChzeCAtIHRoaXMudmlld09mZnNldFgpIC8gdGhpcy52aWV3U2NhbGUsXG4gICAgICB5OiAoc3kgLSB0aGlzLnZpZXdPZmZzZXRZKSAvIHRoaXMudmlld1NjYWxlLFxuICAgIH07XG4gIH1cblxuICAvLyBQdWJsaWMgQVBJIGludm9rZWQgZnJvbSBVSSAmIHdpbmRvdy5nYW1lXG4gIHN0YXJ0TmV3Q2FtcGFpZ24oKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHRoaXMuYXVkaW8ucGxheVJhZGFyUGluZygpO1xuICAgIHRoaXMuc2NvcmUgPSAwO1xuICAgIHRoaXMubGl2ZXMgPSBNQVhfTElWRVM7XG4gICAgdGhpcy5taXNzaW9uSW5kZXggPSAwO1xuICAgIHRoaXMuc2NyZWVuTW9kZSA9ICdwbGF5aW5nJztcbiAgICB0aGlzLmxvYWRNaXNzaW9uKDApO1xuICAgIHRoaXMudWkuc2hvd1BsYXlpbmcoKTtcbiAgfVxuXG4gIGxhdW5jaEZsaWdodCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW5Nb2RlICE9PSAncGxheWluZycgfHwgdGhpcy5waGFzZSAhPT0gJ2FpbWluZycpIHJldHVybjtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgdGhpcy5waGFzZSA9ICdmbHlpbmcnO1xuICAgIHRoaXMuZmxpZ2h0RWxhcHNlZCA9IDA7XG4gICAgdGhpcy5kb3RTYW1wbGVTdW0gPSAwO1xuICAgIHRoaXMuZG90U2FtcGxlQ291bnQgPSAwO1xuICAgIHRoaXMudHJhaWxEb3RzID0gW107XG4gICAgdGhpcy50cmlnZ2VyZWRTaGVhcnMuY2xlYXIoKTtcbiAgICB0aGlzLndhcm5lZFNoZWFycy5jbGVhcigpO1xuICAgIHRoaXMuYWN0aXZlU2hlYXJXYXJuaW5nID0gZmFsc2U7XG4gICAgdGhpcy51aS5zZXRGbGlnaHRNb2RlKHRydWUpO1xuICAgIHRoaXMuYXVkaW8ucGxheUxhdW5jaCh0aGlzLmdldE1pc3Npb24oKS5jcmFmdCA9PT0gJ2ZlcnJ5Jyk7XG4gIH1cblxuICByZXRyeUN1cnJlbnRNaXNzaW9uKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbk1vZGUgPT09ICdnYW1lb3ZlcicpIHtcbiAgICAgIHRoaXMuc3RhcnROZXdDYW1wYWlnbigpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgdGhpcy5hdWRpby5wbGF5UmFkYXJQaW5nKCk7XG4gICAgdGhpcy5zY3JlZW5Nb2RlID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMubG9hZE1pc3Npb24odGhpcy5taXNzaW9uSW5kZXgpO1xuICAgIHRoaXMudWkuc2hvd1BsYXlpbmcoKTtcbiAgfVxuXG4gIGFkdmFuY2VPckZpbmlzaCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW5Nb2RlID09PSAnZ2FtZW92ZXInKSB7XG4gICAgICB0aGlzLnN0YXJ0TmV3Q2FtcGFpZ24oKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdmYWlsZWQnKSB7XG4gICAgICB0aGlzLnJldHJ5Q3VycmVudE1pc3Npb24oKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdsYW5kZWQnKSB7XG4gICAgICBpZiAodGhpcy5taXNzaW9uSW5kZXggKyAxIDwgTUlTU0lPTlMubGVuZ3RoKSB7XG4gICAgICAgIHRoaXMubWlzc2lvbkluZGV4ICs9IDE7XG4gICAgICAgIHRoaXMubG9hZE1pc3Npb24odGhpcy5taXNzaW9uSW5kZXgpO1xuICAgICAgICB0aGlzLnVpLnNob3dQbGF5aW5nKCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheVJhZGFyUGluZygpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5zdGFydE5ld0NhbXBhaWduKCk7XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0aGlzLnBoYXNlID09PSAndmljdG9yeScpIHtcbiAgICAgIHRoaXMuc3RhcnROZXdDYW1wYWlnbigpO1xuICAgIH1cbiAgfVxuXG4gIHNldFBhdXNlZChwYXVzZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmlzUGF1c2VkID0gcGF1c2VkO1xuICB9XG5cbiAgZ2V0TWlzc2lvbigpOiBNaXNzaW9uRGVmIHtcbiAgICByZXR1cm4gTUlTU0lPTlNbdGhpcy5taXNzaW9uSW5kZXhdID8/IE1JU1NJT05TWzBdO1xuICB9XG5cbiAgcHJpdmF0ZSBsb2FkTWlzc2lvbihpbmRleDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5taXNzaW9uSW5kZXggPSBNYXRoLm1heCgwLCBNYXRoLm1pbihNSVNTSU9OUy5sZW5ndGggLSAxLCBpbmRleCkpO1xuICAgIGNvbnN0IG0gPSB0aGlzLmdldE1pc3Npb24oKTtcblxuICAgIHRoaXMucGhhc2UgPSAnYWltaW5nJztcbiAgICB0aGlzLmNyYWZ0UG9zID0geyB4OiBtLnN0YXJ0LngsIHk6IG0uc3RhcnQueSB9O1xuICAgIHRoaXMuaGVhZGluZ1ZlYyA9IHsgeDogbS5kZWZhdWx0SGVhZGluZy54LCB5OiBtLmRlZmF1bHRIZWFkaW5nLnkgfTtcbiAgICB0aGlzLmN1cnJlbnRXaW5kID0geyB4OiBtLndpbmQueCwgeTogbS53aW5kLnkgfTtcbiAgICB0aGlzLmZ1ZWxSZW1haW5pbmcgPSBtLmZ1ZWxTZWNvbmRzO1xuICAgIHRoaXMuZmxpZ2h0RWxhcHNlZCA9IDA7XG4gICAgdGhpcy5kb3RTYW1wbGVTdW0gPSAwO1xuICAgIHRoaXMuZG90U2FtcGxlQ291bnQgPSAwO1xuICAgIHRoaXMudHJhaWxEb3RzID0gW107XG4gICAgdGhpcy5idXJzdFBhcnRpY2xlcyA9IFtdO1xuICAgIHRoaXMudHJpZ2dlcmVkU2hlYXJzLmNsZWFyKCk7XG4gICAgdGhpcy53YXJuZWRTaGVhcnMuY2xlYXIoKTtcbiAgICB0aGlzLmFjdGl2ZVNoZWFyV2FybmluZyA9IGZhbHNlO1xuICAgIHRoaXMuYWN0aXZlU2hlYXJDb3VudGRvd24gPSAwO1xuICAgIHRoaXMuYWN0aXZlU2hlYXJDYWxsb3V0ID0gJyc7XG5cbiAgICAvLyBTd2FwIGNyYWZ0ICYgdGFyZ2V0IHRleHR1cmVzXG4gICAgdGhpcy5jcmFmdFNwcml0ZS5zZXRUZXh0dXJlKG0uY3JhZnQgPT09ICdmZXJyeScgPyAncml2ZXJfZmVycnknIDogJ2J1c2hfcGxhbmUnKTtcbiAgICB0aGlzLnRhcmdldFNwcml0ZS5zZXRUZXh0dXJlKG0uY3JhZnQgPT09ICdmZXJyeScgPyAncml2ZXJfZG9jaycgOiAnYWlyc3RyaXAnKTtcbiAgICB0aGlzLmxhYmVsVGFyZ2V0LnNldFRleHQobS5jcmFmdCA9PT0gJ2ZlcnJ5JyA/ICdGRVJSWSBET0NLJyA6ICdMQU5ESU5HIFNUUklQJyk7XG5cbiAgICAvLyBSZWJ1aWxkIG9ic3RhY2xlIHNwcml0ZXNcbiAgICBmb3IgKGNvbnN0IG9icyBvZiB0aGlzLm9ic3RhY2xlU3ByaXRlcykge1xuICAgICAgb2JzLmRlc3Ryb3koKTtcbiAgICB9XG4gICAgdGhpcy5vYnN0YWNsZVNwcml0ZXMgPSBtLm9ic3RhY2xlcy5tYXAoKCkgPT5cbiAgICAgIHRoaXMuYWRkLmltYWdlKDAsIDAsICdyaWRnZV9oYXphcmQnKS5zZXRPcmlnaW4oMC41LCAwLjUpLnNldERlcHRoKDMpXG4gICAgKTtcblxuICAgIHRoaXMudWkuc2V0TWlzc2lvbihtLCB0aGlzLnNjb3JlLCB0aGlzLmxpdmVzLCBNQVhfTElWRVMpO1xuICAgIHRoaXMudWkuc2V0RmxpZ2h0TW9kZShmYWxzZSk7XG4gICAgdGhpcy51aS51cGRhdGVUZWxlbWV0cnkodGhpcy5jb21wdXRlVGVsZW1ldHJ5KCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBhaW1IZWFkaW5nRnJvbVNjcmVlblBvaW50KHN4OiBudW1iZXIsIHN5OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCB3b3JsZFB0ID0gdGhpcy5zY3JlZW5Ub1dvcmxkKHN4LCBzeSk7XG4gICAgY29uc3QgZHggPSB3b3JsZFB0LnggLSB0aGlzLmNyYWZ0UG9zLng7XG4gICAgY29uc3QgZHlTY3JlZW4gPSB3b3JsZFB0LnkgLSB0aGlzLmNyYWZ0UG9zLnk7XG4gICAgY29uc3QgZHlNYXRoID0gLWR5U2NyZWVuOyAvLyAreSBpcyBOb3J0aC9VcCBpbiBtYXRoIGNvb3JkaW5hdGVzXG5cbiAgICBjb25zdCByYXdEaXN0UHggPSBNYXRoLmh5cG90KGR4LCBkeU1hdGgpO1xuICAgIGlmIChyYXdEaXN0UHggPCA2KSByZXR1cm47XG5cbiAgICBjb25zdCBtID0gdGhpcy5nZXRNaXNzaW9uKCk7XG4gICAgY29uc3Qgc3BlZWRLbm90cyA9IFBoYXNlci5NYXRoLkNsYW1wKHJhd0Rpc3RQeCAvIFZFQ19ESVNQTEFZX1NDQUxFLCBtLm1pblRocnVzdCwgbS5tYXhUaHJ1c3QpO1xuICAgIGNvbnN0IGFuZ2xlID0gTWF0aC5hdGFuMihkeU1hdGgsIGR4KTtcblxuICAgIHRoaXMuaGVhZGluZ1ZlYy54ID0gTWF0aC5jb3MoYW5nbGUpICogc3BlZWRLbm90cztcbiAgICB0aGlzLmhlYWRpbmdWZWMueSA9IE1hdGguc2luKGFuZ2xlKSAqIHNwZWVkS25vdHM7XG5cbiAgICBjb25zdCB0ZWxlID0gdGhpcy5jb21wdXRlVGVsZW1ldHJ5KCk7XG4gICAgdGhpcy5hdWRpby5wbGF5VmVjdG9yVGljayh0ZWxlLmFsaWdubWVudCk7XG4gIH1cblxuICBwcml2YXRlIGNvbXB1dGVUZWxlbWV0cnkoKTogVGVsZW1ldHJ5U25hcHNob3Qge1xuICAgIGNvbnN0IHZ4ID0gdGhpcy5oZWFkaW5nVmVjLng7XG4gICAgY29uc3QgdnkgPSB0aGlzLmhlYWRpbmdWZWMueTtcbiAgICBjb25zdCB3eCA9IHRoaXMuY3VycmVudFdpbmQueDtcbiAgICBjb25zdCB3eSA9IHRoaXMuY3VycmVudFdpbmQueTtcbiAgICBjb25zdCByeCA9IHZ4ICsgd3g7XG4gICAgY29uc3QgcnkgPSB2eSArIHd5O1xuXG4gICAgY29uc3QgcmVzdWx0YW50U3BlZWQgPSBNYXRoLmh5cG90KHJ4LCByeSk7XG4gICAgY29uc3QgYmVhcmluZ0RlZyA9IChNYXRoLmF0YW4yKHJ5LCByeCkgKiAxODApIC8gTWF0aC5QSTtcbiAgICBjb25zdCBkb3RQcm9kdWN0ID0gdnggKiB3eCArIHZ5ICogd3k7XG5cbiAgICBjb25zdCBoTWFnID0gTWF0aC5oeXBvdCh2eCwgdnkpO1xuICAgIGNvbnN0IHdNYWcgPSBNYXRoLmh5cG90KHd4LCB3eSk7XG4gICAgY29uc3QgYWxpZ25tZW50ID0gaE1hZyA+IDAuMDEgJiYgd01hZyA+IDAuMDEgPyBkb3RQcm9kdWN0IC8gKGhNYWcgKiB3TWFnKSA6IDA7XG5cbiAgICBsZXQgd2luZFJlbGF0aW9uOiAnVEFJTFdJTkQnIHwgJ0NST1NTV0lORCcgfCAnSEVBRFdJTkQnID0gJ0NST1NTV0lORCc7XG4gICAgaWYgKGFsaWdubWVudCA+IDAuMjIpIHdpbmRSZWxhdGlvbiA9ICdUQUlMV0lORCc7XG4gICAgZWxzZSBpZiAoYWxpZ25tZW50IDwgLTAuMjIpIHdpbmRSZWxhdGlvbiA9ICdIRUFEV0lORCc7XG5cbiAgICBjb25zdCBtID0gdGhpcy5nZXRNaXNzaW9uKCk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHZ4LFxuICAgICAgdnksXG4gICAgICB3eCxcbiAgICAgIHd5LFxuICAgICAgcngsXG4gICAgICByeSxcbiAgICAgIHJlc3VsdGFudFNwZWVkLFxuICAgICAgYmVhcmluZ0RlZyxcbiAgICAgIGRvdFByb2R1Y3QsXG4gICAgICBhbGlnbm1lbnQsXG4gICAgICB3aW5kUmVsYXRpb24sXG4gICAgICBmdWVsUmF0aW86IG0uZnVlbFNlY29uZHMgPiAwID8gdGhpcy5mdWVsUmVtYWluaW5nIC8gbS5mdWVsU2Vjb25kcyA6IDAsXG4gICAgICBzaGVhcldhcm5pbmc6IHRoaXMuYWN0aXZlU2hlYXJXYXJuaW5nLFxuICAgICAgc2hlYXJDb3VudGRvd246IHRoaXMuYWN0aXZlU2hlYXJDb3VudGRvd24sXG4gICAgICBzaGVhckNhbGxvdXQ6IHRoaXMuYWN0aXZlU2hlYXJDYWxsb3V0LFxuICAgIH07XG4gIH1cblxuICBnZXRTdGF0ZVNuYXBzaG90KCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICBjb25zdCByeCA9IHRoaXMuaGVhZGluZ1ZlYy54ICsgdGhpcy5jdXJyZW50V2luZC54O1xuICAgIGNvbnN0IHJ5ID0gdGhpcy5oZWFkaW5nVmVjLnkgKyB0aGlzLmN1cnJlbnRXaW5kLnk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW5Nb2RlLFxuICAgICAgcGhhc2U6IHRoaXMucGhhc2UsXG4gICAgICBtaXNzaW9uSW5kZXg6IHRoaXMubWlzc2lvbkluZGV4LFxuICAgICAgbWlzc2lvbkNvdW50OiBNSVNTSU9OUy5sZW5ndGgsXG4gICAgICBzY29yZTogdGhpcy5zY29yZSxcbiAgICAgIGJlc3RTY29yZTogdGhpcy5iZXN0U2NvcmUsXG4gICAgICBsaXZlczogdGhpcy5saXZlcyxcbiAgICAgIHBsYXllcjoge1xuICAgICAgICB4OiBNYXRoLnJvdW5kKHRoaXMuY3JhZnRQb3MueCksXG4gICAgICAgIHk6IE1hdGgucm91bmQodGhpcy5jcmFmdFBvcy55KSxcbiAgICAgICAgdng6IE1hdGgucm91bmQodGhpcy5oZWFkaW5nVmVjLngpLFxuICAgICAgICB2eTogTWF0aC5yb3VuZCh0aGlzLmhlYWRpbmdWZWMueSksXG4gICAgICAgIHJ4OiBNYXRoLnJvdW5kKHJ4KSxcbiAgICAgICAgcnk6IE1hdGgucm91bmQocnkpLFxuICAgICAgICBmdWVsOiBOdW1iZXIodGhpcy5mdWVsUmVtYWluaW5nLnRvRml4ZWQoMikpLFxuICAgICAgICBjcmFmdDogdGhpcy5nZXRNaXNzaW9uKCkuY3JhZnQsXG4gICAgICB9LFxuICAgICAgd2luZDogeyB4OiBNYXRoLnJvdW5kKHRoaXMuY3VycmVudFdpbmQueCksIHk6IE1hdGgucm91bmQodGhpcy5jdXJyZW50V2luZC55KSB9LFxuICAgICAgc2hlYXJXYXJuaW5nOiB0aGlzLmFjdGl2ZVNoZWFyV2FybmluZyxcbiAgICB9O1xuICB9XG5cbiAgLyoqIERldGVybWluaXN0aWMgc3RlcCBmdW5jdGlvbiBjYWxsYWJsZSBmcm9tIHVwZGF0ZSgpIG9yIHdpbmRvdy5nYW1lLnNpbShzZWNvbmRzKSAqL1xuICBzdGVwU2ltdWxhdGlvbihkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuaXNQYXVzZWQpIHJldHVybjtcblxuICAgIHRoaXMucHVsc2VUaW1lICs9IGR0O1xuICAgIHRoaXMucmFkYXJBbmdsZSA9ICh0aGlzLnJhZGFyQW5nbGUgKyBkdCAqIDAuNzIpICUgKE1hdGguUEkgKiAyKTtcblxuICAgIC8vIFVwZGF0ZSBhbWJpZW50IHdpbmQgcGFydGljbGVzXG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMud2luZFBhcnRpY2xlcykge1xuICAgICAgcC54ICs9IHRoaXMuY3VycmVudFdpbmQueCAqIEtOT1RfVE9fUFhfUEVSX1NFQyAqIGR0ICogMS4xNTtcbiAgICAgIHAueSAtPSB0aGlzLmN1cnJlbnRXaW5kLnkgKiBLTk9UX1RPX1BYX1BFUl9TRUMgKiBkdCAqIDEuMTU7XG4gICAgICBwLmxpZmUgKz0gZHQ7XG4gICAgICBpZiAocC5saWZlID49IHAubWF4TGlmZSB8fCBwLnggPCAwIHx8IHAueCA+IFZJUlRVQUxfV0lEVEggfHwgcC55IDwgMCB8fCBwLnkgPiBWSVJUVUFMX0hFSUdIVCkge1xuICAgICAgICBwLnggPSBNYXRoLnJhbmRvbSgpICogVklSVFVBTF9XSURUSDtcbiAgICAgICAgcC55ID0gTWF0aC5yYW5kb20oKSAqIFZJUlRVQUxfSEVJR0hUO1xuICAgICAgICBwLmxpZmUgPSAwO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBidXJzdCBwYXJ0aWNsZXNcbiAgICBmb3IgKGxldCBpID0gdGhpcy5idXJzdFBhcnRpY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgYiA9IHRoaXMuYnVyc3RQYXJ0aWNsZXNbaV07XG4gICAgICBiLnggKz0gYi52eCAqIGR0O1xuICAgICAgYi55ICs9IGIudnkgKiBkdDtcbiAgICAgIGIubGlmZSArPSBkdDtcbiAgICAgIGlmIChiLmxpZmUgPj0gYi5tYXhMaWZlKSB7XG4gICAgICAgIHRoaXMuYnVyc3RQYXJ0aWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIExpdmUgYW5pbWF0ZWQgdGl0bGUgYXR0cmFjdCBzd2VlcFxuICAgIGlmICh0aGlzLnNjcmVlbk1vZGUgPT09ICd0aXRsZScpIHtcbiAgICAgIHRoaXMuYXR0cmFjdFRpbWUgKz0gZHQ7XG4gICAgICBjb25zdCBhbmdsZSA9IE1hdGguc2luKHRoaXMuYXR0cmFjdFRpbWUgKiAwLjg1KSAqIDAuMzQgLSAwLjE2O1xuICAgICAgY29uc3Qgc3BkID0gMTE1ICsgTWF0aC5zaW4odGhpcy5hdHRyYWN0VGltZSAqIDEuNCkgKiAxNDtcbiAgICAgIHRoaXMuaGVhZGluZ1ZlYy54ID0gTWF0aC5jb3MoYW5nbGUpICogc3BkO1xuICAgICAgdGhpcy5oZWFkaW5nVmVjLnkgPSBNYXRoLnNpbihhbmdsZSkgKiBzcGQ7XG4gICAgICB0aGlzLnJlbmRlclJhZGFyRnJhbWUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zY3JlZW5Nb2RlICE9PSAncGxheWluZycpIHtcbiAgICAgIHRoaXMucmVuZGVyUmFkYXJGcmFtZSgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIEhhbmRsZSBrZXlib2FyZCAmIGdhbWVwYWQgY29udHJvbHNcbiAgICB0aGlzLmhhbmRsZURpc2NyZXRlSW5wdXRzKGR0KTtcblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAnZmx5aW5nJykge1xuICAgICAgdGhpcy5zdGVwRmxpZ2h0KGR0KTtcbiAgICB9XG5cbiAgICB0aGlzLnVpLnVwZGF0ZVRlbGVtZXRyeSh0aGlzLmNvbXB1dGVUZWxlbWV0cnkoKSk7XG4gICAgdGhpcy5yZW5kZXJSYWRhckZyYW1lKCk7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZURpc2NyZXRlSW5wdXRzKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBtID0gdGhpcy5nZXRNaXNzaW9uKCk7XG5cbiAgICAvLyBMYXVuY2ggLyBBZHZhbmNlIG9uIFNwYWNlIG9yIEVudGVyXG4gICAgaWYgKFxuICAgICAgKHRoaXMua2V5U3BhY2UgJiYgUGhhc2VyLklucHV0LktleWJvYXJkLkp1c3REb3duKHRoaXMua2V5U3BhY2UpKSB8fFxuICAgICAgKHRoaXMua2V5RW50ZXIgJiYgUGhhc2VyLklucHV0LktleWJvYXJkLkp1c3REb3duKHRoaXMua2V5RW50ZXIpKVxuICAgICkge1xuICAgICAgaWYgKHRoaXMucGhhc2UgPT09ICdhaW1pbmcnKSB7XG4gICAgICAgIHRoaXMubGF1bmNoRmxpZ2h0KCk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdsYW5kZWQnIHx8IHRoaXMucGhhc2UgPT09ICdmYWlsZWQnIHx8IHRoaXMucGhhc2UgPT09ICd2aWN0b3J5Jykge1xuICAgICAgICB0aGlzLmFkdmFuY2VPckZpbmlzaCgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmICh0aGlzLmtleVIgJiYgUGhhc2VyLklucHV0LktleWJvYXJkLkp1c3REb3duKHRoaXMua2V5UikpIHtcbiAgICAgIHRoaXMucmV0cnlDdXJyZW50TWlzc2lvbigpO1xuICAgIH1cblxuICAgIGNvbnN0IHBhZHMgPSB0eXBlb2YgbmF2aWdhdG9yICE9PSAndW5kZWZpbmVkJyAmJiBuYXZpZ2F0b3IuZ2V0R2FtZXBhZHMgPyBuYXZpZ2F0b3IuZ2V0R2FtZXBhZHMoKSA6IFtdO1xuICAgIGNvbnN0IHBhZCA9IHBhZHM/LlswXTtcbiAgICBpZiAocGFkKSB7XG4gICAgICBjb25zdCBidG5BID0gcGFkLmJ1dHRvbnNbMF0/LnByZXNzZWQgPz8gZmFsc2U7XG4gICAgICBpZiAoYnRuQSAmJiAhdGhpcy5nYW1lcGFkQnRuTGF0Y2gpIHtcbiAgICAgICAgdGhpcy5nYW1lcGFkQnRuTGF0Y2ggPSB0cnVlO1xuICAgICAgICBpZiAodGhpcy5waGFzZSA9PT0gJ2FpbWluZycpIHRoaXMubGF1bmNoRmxpZ2h0KCk7XG4gICAgICAgIGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdsYW5kZWQnIHx8IHRoaXMucGhhc2UgPT09ICdmYWlsZWQnIHx8IHRoaXMucGhhc2UgPT09ICd2aWN0b3J5Jykge1xuICAgICAgICAgIHRoaXMuYWR2YW5jZU9yRmluaXNoKCk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAoIWJ0bkEpIHtcbiAgICAgICAgdGhpcy5nYW1lcGFkQnRuTGF0Y2ggPSBmYWxzZTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ2FpbWluZycgJiYgdGhpcy5waGFzZSAhPT0gJ2ZseWluZycpIHJldHVybjtcblxuICAgIC8vIEtleWJvYXJkIGhlYWRpbmcgYW5nbGUgJiB0aHJ1c3QgYWRqdXN0bWVudHNcbiAgICBsZXQgYW5nbGVEZWx0YSA9IDA7XG4gICAgbGV0IHNwZWVkRGVsdGEgPSAwO1xuICAgIGlmICh0aGlzLmN1cnNvcnM/LmxlZnQuaXNEb3duIHx8IHRoaXMua2V5QT8uaXNEb3duKSBhbmdsZURlbHRhICs9IDEuNDUgKiBkdDtcbiAgICBpZiAodGhpcy5jdXJzb3JzPy5yaWdodC5pc0Rvd24gfHwgdGhpcy5rZXlEPy5pc0Rvd24pIGFuZ2xlRGVsdGEgLT0gMS40NSAqIGR0O1xuICAgIGlmICh0aGlzLmN1cnNvcnM/LnVwLmlzRG93biB8fCB0aGlzLmtleVc/LmlzRG93bikgc3BlZWREZWx0YSArPSA4NSAqIGR0O1xuICAgIGlmICh0aGlzLmN1cnNvcnM/LmRvd24uaXNEb3duIHx8IHRoaXMua2V5Uz8uaXNEb3duKSBzcGVlZERlbHRhIC09IDg1ICogZHQ7XG5cbiAgICAvLyBIYXJkd2FyZSBHYW1lcGFkIGFuYWxvZyBzdGljayBhaW1pbmdcbiAgICBpZiAocGFkKSB7XG4gICAgICBjb25zdCBheCA9IHBhZC5heGVzWzBdID8/IDA7XG4gICAgICBjb25zdCBheSA9IHBhZC5heGVzWzFdID8/IDA7XG4gICAgICBjb25zdCBtYWcgPSBNYXRoLmh5cG90KGF4LCBheSk7XG4gICAgICBpZiAobWFnID4gMC4yMikge1xuICAgICAgICBjb25zdCB0YXJnZXRBbmcgPSBNYXRoLmF0YW4yKC1heSwgYXgpO1xuICAgICAgICBjb25zdCBjdXJTcGVlZCA9IE1hdGguaHlwb3QodGhpcy5oZWFkaW5nVmVjLngsIHRoaXMuaGVhZGluZ1ZlYy55KTtcbiAgICAgICAgY29uc3QgZGVzaXJlZFNwZWVkID0gUGhhc2VyLk1hdGguQ2xhbXAoXG4gICAgICAgICAgbS5taW5UaHJ1c3QgKyAobS5tYXhUaHJ1c3QgLSBtLm1pblRocnVzdCkgKiBNYXRoLm1pbigxLCAobWFnIC0gMC4yKSAvIDAuOCksXG4gICAgICAgICAgbS5taW5UaHJ1c3QsXG4gICAgICAgICAgbS5tYXhUaHJ1c3RcbiAgICAgICAgKTtcbiAgICAgICAgY29uc3QgYmxlbmRlZFNwZWVkID0gUGhhc2VyLk1hdGguTGluZWFyKGN1clNwZWVkLCBkZXNpcmVkU3BlZWQsIE1hdGgubWluKDEsIGR0ICogOCkpO1xuICAgICAgICB0aGlzLmhlYWRpbmdWZWMueCA9IE1hdGguY29zKHRhcmdldEFuZykgKiBibGVuZGVkU3BlZWQ7XG4gICAgICAgIHRoaXMuaGVhZGluZ1ZlYy55ID0gTWF0aC5zaW4odGFyZ2V0QW5nKSAqIGJsZW5kZWRTcGVlZDtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAoYW5nbGVEZWx0YSAhPT0gMCB8fCBzcGVlZERlbHRhICE9PSAwKSB7XG4gICAgICBjb25zdCBjdXJBbmdsZSA9IE1hdGguYXRhbjIodGhpcy5oZWFkaW5nVmVjLnksIHRoaXMuaGVhZGluZ1ZlYy54KSArIGFuZ2xlRGVsdGE7XG4gICAgICBjb25zdCBjdXJTcGVlZCA9IFBoYXNlci5NYXRoLkNsYW1wKFxuICAgICAgICBNYXRoLmh5cG90KHRoaXMuaGVhZGluZ1ZlYy54LCB0aGlzLmhlYWRpbmdWZWMueSkgKyBzcGVlZERlbHRhLFxuICAgICAgICBtLm1pblRocnVzdCxcbiAgICAgICAgbS5tYXhUaHJ1c3RcbiAgICAgICk7XG4gICAgICB0aGlzLmhlYWRpbmdWZWMueCA9IE1hdGguY29zKGN1ckFuZ2xlKSAqIGN1clNwZWVkO1xuICAgICAgdGhpcy5oZWFkaW5nVmVjLnkgPSBNYXRoLnNpbihjdXJBbmdsZSkgKiBjdXJTcGVlZDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN0ZXBGbGlnaHQoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IG0gPSB0aGlzLmdldE1pc3Npb24oKTtcbiAgICB0aGlzLmZsaWdodEVsYXBzZWQgKz0gZHQ7XG4gICAgdGhpcy5mdWVsUmVtYWluaW5nID0gTWF0aC5tYXgoMCwgdGhpcy5mdWVsUmVtYWluaW5nIC0gZHQpO1xuXG4gICAgLy8gQ2hlY2sgd2luZCBzaGVhciBzY2hlZHVsZVxuICAgIHRoaXMuYWN0aXZlU2hlYXJXYXJuaW5nID0gZmFsc2U7XG4gICAgdGhpcy5hY3RpdmVTaGVhckNvdW50ZG93biA9IDA7XG4gICAgdGhpcy5hY3RpdmVTaGVhckNhbGxvdXQgPSAnJztcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbS5zaGVhcnMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IGV2ID0gbS5zaGVhcnNbaV07XG4gICAgICBjb25zdCBzaGlmdEF0ID0gZXYud2FybkF0ICsgZXYud2FybkR1cmF0aW9uO1xuXG4gICAgICBpZiAodGhpcy5mbGlnaHRFbGFwc2VkID49IGV2Lndhcm5BdCAmJiB0aGlzLmZsaWdodEVsYXBzZWQgPCBzaGlmdEF0KSB7XG4gICAgICAgIHRoaXMuYWN0aXZlU2hlYXJXYXJuaW5nID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5hY3RpdmVTaGVhckNvdW50ZG93biA9IHNoaWZ0QXQgLSB0aGlzLmZsaWdodEVsYXBzZWQ7XG4gICAgICAgIHRoaXMuYWN0aXZlU2hlYXJDYWxsb3V0ID0gZXYuY2FsbG91dDtcbiAgICAgICAgaWYgKCF0aGlzLndhcm5lZFNoZWFycy5oYXMoaSkpIHtcbiAgICAgICAgICB0aGlzLndhcm5lZFNoZWFycy5hZGQoaSk7XG4gICAgICAgICAgdGhpcy5hdWRpby5wbGF5U2hlYXJXYXJuaW5nKCk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAodGhpcy5mbGlnaHRFbGFwc2VkID49IHNoaWZ0QXQgJiYgIXRoaXMudHJpZ2dlcmVkU2hlYXJzLmhhcyhpKSkge1xuICAgICAgICB0aGlzLnRyaWdnZXJlZFNoZWFycy5hZGQoaSk7XG4gICAgICAgIHRoaXMuY3VycmVudFdpbmQgPSB7IHg6IGV2Lm5ld1dpbmQueCwgeTogZXYubmV3V2luZC55IH07XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUd1c3RTaGlmdCgpO1xuICAgICAgICB0aGlzLnNwYXduQnVyc3QodGhpcy5jcmFmdFBvcy54LCB0aGlzLmNyYWZ0UG9zLnksIDB4ZmJiZjI0LCAxNik7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gSW50ZWdyYXRlIHJlc3VsdGFudCB2ZWxvY2l0eSBWciA9IFZoICsgVndcbiAgICBjb25zdCByeCA9IHRoaXMuaGVhZGluZ1ZlYy54ICsgdGhpcy5jdXJyZW50V2luZC54O1xuICAgIGNvbnN0IHJ5ID0gdGhpcy5oZWFkaW5nVmVjLnkgKyB0aGlzLmN1cnJlbnRXaW5kLnk7XG5cbiAgICB0aGlzLmNyYWZ0UG9zLnggKz0gcnggKiBLTk9UX1RPX1BYX1BFUl9TRUMgKiBkdDtcbiAgICB0aGlzLmNyYWZ0UG9zLnkgLT0gcnkgKiBLTk9UX1RPX1BYX1BFUl9TRUMgKiBkdDsgLy8gK3kgbWF0aCBpcyB1cCAtPiAteSBzY3JlZW5cblxuICAgIC8vIFNhbXBsZSB0YWlsd2luZCBhbGlnbm1lbnRcbiAgICBjb25zdCB0ZWxlID0gdGhpcy5jb21wdXRlVGVsZW1ldHJ5KCk7XG4gICAgdGhpcy5kb3RTYW1wbGVTdW0gKz0gdGVsZS5hbGlnbm1lbnQ7XG4gICAgdGhpcy5kb3RTYW1wbGVDb3VudCArPSAxO1xuXG4gICAgLy8gQnJlYWRjcnVtYiB0cmFpbFxuICAgIGlmIChcbiAgICAgIHRoaXMudHJhaWxEb3RzLmxlbmd0aCA9PT0gMCB8fFxuICAgICAgTWF0aC5oeXBvdChcbiAgICAgICAgdGhpcy5jcmFmdFBvcy54IC0gdGhpcy50cmFpbERvdHNbdGhpcy50cmFpbERvdHMubGVuZ3RoIC0gMV0ueCxcbiAgICAgICAgdGhpcy5jcmFmdFBvcy55IC0gdGhpcy50cmFpbERvdHNbdGhpcy50cmFpbERvdHMubGVuZ3RoIC0gMV0ueVxuICAgICAgKSA+IDEyXG4gICAgKSB7XG4gICAgICB0aGlzLnRyYWlsRG90cy5wdXNoKHsgeDogdGhpcy5jcmFmdFBvcy54LCB5OiB0aGlzLmNyYWZ0UG9zLnksIGFscGhhOiAwLjkgfSk7XG4gICAgICBpZiAodGhpcy50cmFpbERvdHMubGVuZ3RoID4gOTApIHRoaXMudHJhaWxEb3RzLnNoaWZ0KCk7XG4gICAgfVxuXG4gICAgLy8gQ2hlY2sgdGFyZ2V0IGxhbmRpbmcgc3RyaXAgLyBkb2NrIHRvdWNoZG93bjpcbiAgICAvLyBUcmlnZ2VyIGF0IGRlYWQtY2VudGVyIGNvcmUgKDw9IDE0cHgpIG9yIGF0IGNsb3Nlc3QgcG9pbnQgb2YgYXBwcm9hY2ggaW5zaWRlIHRoZSBsYW5kaW5nIHpvbmVcbiAgICBjb25zdCB0b1RhcmdldFggPSBtLnRhcmdldC54IC0gdGhpcy5jcmFmdFBvcy54O1xuICAgIGNvbnN0IHRvVGFyZ2V0WSA9IG0udGFyZ2V0LnkgLSB0aGlzLmNyYWZ0UG9zLnk7XG4gICAgY29uc3QgZGlzdFRvVGFyZ2V0ID0gTWF0aC5oeXBvdCh0b1RhcmdldFgsIHRvVGFyZ2V0WSk7XG4gICAgY29uc3QgbGFuZGluZ1JhZGl1cyA9IG0uY3JhZnQgPT09ICdmZXJyeScgPyA1NCA6IDUyO1xuICAgIGNvbnN0IHZlbFNjcmVlblggPSByeCAqIEtOT1RfVE9fUFhfUEVSX1NFQztcbiAgICBjb25zdCB2ZWxTY3JlZW5ZID0gLXJ5ICogS05PVF9UT19QWF9QRVJfU0VDO1xuICAgIGNvbnN0IGFwcHJvYWNoaW5nID0gdG9UYXJnZXRYICogdmVsU2NyZWVuWCArIHRvVGFyZ2V0WSAqIHZlbFNjcmVlblkgPiAwO1xuICAgIGlmIChkaXN0VG9UYXJnZXQgPD0gMTQgfHwgKGRpc3RUb1RhcmdldCA8PSBsYW5kaW5nUmFkaXVzICYmICFhcHByb2FjaGluZykpIHtcbiAgICAgIHRoaXMuaGFuZGxlVG91Y2hkb3duKGRpc3RUb1RhcmdldCwgbGFuZGluZ1JhZGl1cyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gQ2hlY2sgb2JzdGFjbGUgY29sbGlzaW9uXG4gICAgZm9yIChjb25zdCBvYnMgb2YgbS5vYnN0YWNsZXMpIHtcbiAgICAgIGNvbnN0IGRpc3RPYnMgPSBNYXRoLmh5cG90KHRoaXMuY3JhZnRQb3MueCAtIG9icy54LCB0aGlzLmNyYWZ0UG9zLnkgLSBvYnMueSk7XG4gICAgICBpZiAoZGlzdE9icyA8PSBvYnMucmFkaXVzICogMC43OCArIDE0KSB7XG4gICAgICAgIHRoaXMuaGFuZGxlRmFpbHVyZShcbiAgICAgICAgICBtLmNyYWZ0ID09PSAnZmVycnknID8gJ0hVTEwgU1RSSUtFJyA6ICdURVJSQUlOIElNUEFDVCcsXG4gICAgICAgICAgbS5jcmFmdCA9PT0gJ2ZlcnJ5J1xuICAgICAgICAgICAgPyAnVGhlIGZlcnJ5IHN0cnVjayBhIHJpdmVyIHJvY2sgb3V0Y3JvcC4gQWRqdXN0IHlvdXIgdmVjdG9yIHRvIGNsZWFyIGhhemFyZHMuJ1xuICAgICAgICAgICAgOiAnQ3JhZnQgY2xpcHBlZCBhIGJhY2tjb3VudHJ5IG1vdW50YWluIHJpZGdlLiBSZS1yb3V0ZSB5b3VyIHJlc3VsdGFudCB2ZWN0b3IuJ1xuICAgICAgICApO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gQ2hlY2sgb3V0IG9mIHJhZGFyIGJvdW5kc1xuICAgIGlmIChcbiAgICAgIHRoaXMuY3JhZnRQb3MueCA8IDMyIHx8XG4gICAgICB0aGlzLmNyYWZ0UG9zLnggPiBWSVJUVUFMX1dJRFRIIC0gMzIgfHxcbiAgICAgIHRoaXMuY3JhZnRQb3MueSA8IDMyIHx8XG4gICAgICB0aGlzLmNyYWZ0UG9zLnkgPiBWSVJUVUFMX0hFSUdIVCAtIDMyXG4gICAgKSB7XG4gICAgICB0aGlzLmhhbmRsZUZhaWx1cmUoXG4gICAgICAgICdPRkYgUkFEQVIgQ09VUlNFJyxcbiAgICAgICAgJ0Nyb3Nzd2luZCBkcmlmdCBjYXJyaWVkIHlvdXIgY3JhZnQgb3V0IG9mIHRoZSByYWRhciBzZWN0b3IuIENvbXBlbnNhdGUgVmggaW50byB0aGUgd2luZC4nXG4gICAgICApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIENoZWNrIGZ1ZWwgZXhoYXVzdGlvblxuICAgIGlmICh0aGlzLmZ1ZWxSZW1haW5pbmcgPD0gMCkge1xuICAgICAgdGhpcy5oYW5kbGVGYWlsdXJlKFxuICAgICAgICAnRlVFTCBERVBMRVRFRCcsXG4gICAgICAgICdGdWVsIHJhbiBkcnkgYmVmb3JlIHRvdWNoZG93bi4gSW5jcmVhc2UgdGhydXN0IG9yIHVzZSB0YWlsd2luZCBhbGlnbm1lbnQgKFZoIFx1MDBCNyBWdyA+IDApLidcbiAgICAgICk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVUb3VjaGRvd24oZGlzdFRvQ2VudGVyOiBudW1iZXIsIGxhbmRpbmdSYWRpdXM6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IG0gPSB0aGlzLmdldE1pc3Npb24oKTtcbiAgICBjb25zdCBwcmVjaXNpb25SYXRpbyA9IE1hdGgubWF4KDAsIDEgLSBkaXN0VG9DZW50ZXIgLyBsYW5kaW5nUmFkaXVzKTtcbiAgICBjb25zdCBwcmVjaXNpb25QY3QgPSBNYXRoLnJvdW5kKDUwICsgcHJlY2lzaW9uUmF0aW8gKiA1MCk7XG4gICAgY29uc3QgY2VudGVyQm9udXMgPSBNYXRoLnJvdW5kKDMwMCArIHByZWNpc2lvblJhdGlvICogNzAwKTtcblxuICAgIGNvbnN0IGF2Z0FsaWdubWVudCA9IHRoaXMuZG90U2FtcGxlQ291bnQgPiAwID8gdGhpcy5kb3RTYW1wbGVTdW0gLyB0aGlzLmRvdFNhbXBsZUNvdW50IDogMDtcbiAgICBjb25zdCB0YWlsd2luZEJvbnVzID0gTWF0aC5tYXgoMCwgTWF0aC5yb3VuZChhdmdBbGlnbm1lbnQgKiAzMjApKTtcbiAgICBjb25zdCBmdWVsQm9udXMgPSBNYXRoLnJvdW5kKCh0aGlzLmZ1ZWxSZW1haW5pbmcgLyBtLmZ1ZWxTZWNvbmRzKSAqIDI1MCk7XG4gICAgY29uc3QgdG90YWxNaXNzaW9uU2NvcmUgPSBjZW50ZXJCb251cyArIHRhaWx3aW5kQm9udXMgKyBmdWVsQm9udXM7XG5cbiAgICB0aGlzLnNjb3JlICs9IHRvdGFsTWlzc2lvblNjb3JlO1xuICAgIGlmICh0aGlzLnNjb3JlID4gdGhpcy5iZXN0U2NvcmUpIHtcbiAgICAgIHRoaXMuYmVzdFNjb3JlID0gdGhpcy5zY29yZTtcbiAgICAgIHRoaXMub25TYXZlQmVzdCh0aGlzLmJlc3RTY29yZSwgdGhpcy5taXNzaW9uSW5kZXggKyAxKTtcbiAgICB9XG5cbiAgICBjb25zdCBncmFkZSA9XG4gICAgICBwcmVjaXNpb25QY3QgPj0gODhcbiAgICAgICAgPyAnREVBRC1DRU5URVIgQUNFJ1xuICAgICAgICA6IHByZWNpc2lvblBjdCA+PSA3MlxuICAgICAgICAgID8gJ0NMRUFOIFRPVUNIRE9XTidcbiAgICAgICAgICA6ICdST1VHSCBMQU5ESU5HJztcblxuICAgIGNvbnN0IGhhc05leHQgPSB0aGlzLm1pc3Npb25JbmRleCArIDEgPCBNSVNTSU9OUy5sZW5ndGg7XG4gICAgdGhpcy5waGFzZSA9IGhhc05leHQgPyAnbGFuZGVkJyA6ICd2aWN0b3J5JztcbiAgICB0aGlzLmFjdGl2ZVNoZWFyV2FybmluZyA9IGZhbHNlO1xuICAgIHRoaXMudWkuc2V0RmxpZ2h0TW9kZShmYWxzZSk7XG4gICAgdGhpcy51aS51cGRhdGVTdGF0cyh0aGlzLnNjb3JlLCB0aGlzLmxpdmVzLCBNQVhfTElWRVMpO1xuICAgIHRoaXMuYXVkaW8ucGxheVRvdWNoZG93bihwcmVjaXNpb25QY3QpO1xuICAgIHRoaXMuc3Bhd25CdXJzdChtLnRhcmdldC54LCBtLnRhcmdldC55LCAweDM0ZjVhOCwgMjgpO1xuXG4gICAgY29uc3QgcmVzdWx0OiBMYW5kaW5nUmVzdWx0ID0ge1xuICAgICAgc3VjY2VzczogdHJ1ZSxcbiAgICAgIHJlYXNvbjpcbiAgICAgICAgcHJlY2lzaW9uUGN0ID49IDg4XG4gICAgICAgICAgPyAnVGV4dGJvb2sgdmVjdG9yIGRlY29tcG9zaXRpb24gXHUyMDE0IHJpZ2h0IG9uIHRoZSBlbWVyYWxkIGNlbnRlcmxpbmUhJ1xuICAgICAgICAgIDogJ1NhZmUgYXJyaXZhbCBvbiB0aGUgc3RyaXAuIFRpZ2h0ZW4gVnIgYWxpZ25tZW50IGZvciBhbiBBY2UgYm9udXMuJyxcbiAgICAgIGdyYWRlLFxuICAgICAgcHJlY2lzaW9uUGN0LFxuICAgICAgY2VudGVyQm9udXMsXG4gICAgICB0YWlsd2luZEJvbnVzLFxuICAgICAgZnVlbEJvbnVzLFxuICAgICAgdG90YWxNaXNzaW9uU2NvcmUsXG4gICAgfTtcbiAgICB0aGlzLnVpLnNob3dMYW5kaW5nRGVicmllZihyZXN1bHQsIGhhc05leHQsIHRoaXMuc2NvcmUpO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVGYWlsdXJlKGdyYWRlOiBzdHJpbmcsIHJlYXNvbjogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5saXZlcyA9IE1hdGgubWF4KDAsIHRoaXMubGl2ZXMgLSAxKTtcbiAgICB0aGlzLmFjdGl2ZVNoZWFyV2FybmluZyA9IGZhbHNlO1xuICAgIHRoaXMudWkuc2V0RmxpZ2h0TW9kZShmYWxzZSk7XG4gICAgdGhpcy51aS51cGRhdGVTdGF0cyh0aGlzLnNjb3JlLCB0aGlzLmxpdmVzLCBNQVhfTElWRVMpO1xuICAgIHRoaXMuYXVkaW8ucGxheUZhaWwoKTtcbiAgICB0aGlzLnNwYXduQnVyc3QodGhpcy5jcmFmdFBvcy54LCB0aGlzLmNyYWZ0UG9zLnksIDB4ZmY0ZDVhLCAyNik7XG5cbiAgICBpZiAodGhpcy5saXZlcyA8PSAwKSB7XG4gICAgICB0aGlzLnNjcmVlbk1vZGUgPSAnZ2FtZW92ZXInO1xuICAgICAgdGhpcy5waGFzZSA9ICdmYWlsZWQnO1xuICAgICAgdGhpcy51aS5zaG93R2FtZU92ZXIodGhpcy5zY29yZSwgdGhpcy5iZXN0U2NvcmUsIHJlYXNvbik7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMucGhhc2UgPSAnZmFpbGVkJztcbiAgICAgIHRoaXMudWkuc2hvd0xhbmRpbmdEZWJyaWVmKFxuICAgICAgICB7XG4gICAgICAgICAgc3VjY2VzczogZmFsc2UsXG4gICAgICAgICAgcmVhc29uLFxuICAgICAgICAgIGdyYWRlLFxuICAgICAgICAgIHByZWNpc2lvblBjdDogMCxcbiAgICAgICAgICBjZW50ZXJCb251czogMCxcbiAgICAgICAgICB0YWlsd2luZEJvbnVzOiAwLFxuICAgICAgICAgIGZ1ZWxCb251czogMCxcbiAgICAgICAgICB0b3RhbE1pc3Npb25TY29yZTogMCxcbiAgICAgICAgfSxcbiAgICAgICAgZmFsc2UsXG4gICAgICAgIHRoaXMuc2NvcmVcbiAgICAgICk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzcGF3bkJ1cnN0KHd4OiBudW1iZXIsIHd5OiBudW1iZXIsIGNvbG9yOiBudW1iZXIsIGNvdW50OiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IChNYXRoLlBJICogMiAqIGkpIC8gY291bnQgKyBNYXRoLnJhbmRvbSgpICogMC4zNTtcbiAgICAgIGNvbnN0IHNwZCA9IDQ1ICsgTWF0aC5yYW5kb20oKSAqIDE0NTtcbiAgICAgIHRoaXMuYnVyc3RQYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHg6IHd4LFxuICAgICAgICB5OiB3eSxcbiAgICAgICAgdng6IE1hdGguY29zKGFuZykgKiBzcGQsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhbmcpICogc3BkLFxuICAgICAgICBsaWZlOiAwLFxuICAgICAgICBtYXhMaWZlOiAwLjQ1ICsgTWF0aC5yYW5kb20oKSAqIDAuMzUsXG4gICAgICAgIGNvbG9yLFxuICAgICAgICByYWRpdXM6IDIgKyBNYXRoLnJhbmRvbSgpICogMi41LFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJSYWRhckZyYW1lKCk6IHZvaWQge1xuICAgIGNvbnN0IG0gPSB0aGlzLmdldE1pc3Npb24oKTtcbiAgICBjb25zdCBzID0gdGhpcy52aWV3U2NhbGU7XG5cbiAgICB0aGlzLmdyaWRHZnguY2xlYXIoKTtcbiAgICB0aGlzLnZlY3RvckdmeC5jbGVhcigpO1xuICAgIHRoaXMuZnhHZnguY2xlYXIoKTtcblxuICAgIC8vIDEuIFN1YnRsZSBDYXJ0ZXNpYW4gcmFkYXIgZ3JpZFxuICAgIHRoaXMuZ3JpZEdmeC5saW5lU3R5bGUoMSwgMHgxZTRkNmIsIDAuMjQpO1xuICAgIGNvbnN0IHN0ZXAgPSA4MDtcbiAgICBmb3IgKGxldCB4ID0gMDsgeCA8PSBWSVJUVUFMX1dJRFRIOyB4ICs9IHN0ZXApIHtcbiAgICAgIGNvbnN0IHAxID0gdGhpcy53b3JsZFRvU2NyZWVuKHgsIDApO1xuICAgICAgY29uc3QgcDIgPSB0aGlzLndvcmxkVG9TY3JlZW4oeCwgVklSVFVBTF9IRUlHSFQpO1xuICAgICAgdGhpcy5ncmlkR2Z4LmxpbmVCZXR3ZWVuKHAxLngsIHAxLnksIHAyLngsIHAyLnkpO1xuICAgIH1cbiAgICBmb3IgKGxldCB5ID0gMDsgeSA8PSBWSVJUVUFMX0hFSUdIVDsgeSArPSBzdGVwKSB7XG4gICAgICBjb25zdCBwMSA9IHRoaXMud29ybGRUb1NjcmVlbigwLCB5KTtcbiAgICAgIGNvbnN0IHAyID0gdGhpcy53b3JsZFRvU2NyZWVuKFZJUlRVQUxfV0lEVEgsIHkpO1xuICAgICAgdGhpcy5ncmlkR2Z4LmxpbmVCZXR3ZWVuKHAxLngsIHAxLnksIHAyLngsIHAyLnkpO1xuICAgIH1cblxuICAgIC8vIDIuIFBvbGFyIHJhbmdlIHJpbmdzIGNlbnRlcmVkIG9uIHJhZGFyIGFyZW5hXG4gICAgY29uc3QgY2VudGVyID0gdGhpcy53b3JsZFRvU2NyZWVuKFZJUlRVQUxfV0lEVEggKiAwLjQ2LCBWSVJUVUFMX0hFSUdIVCAqIDAuNSk7XG4gICAgZm9yIChsZXQgciA9IDE0MDsgciA8PSA1NjA7IHIgKz0gMTQwKSB7XG4gICAgICB0aGlzLmdyaWRHZngubGluZVN0eWxlKDEsIDB4MzhlOGZmLCAwLjE0KTtcbiAgICAgIHRoaXMuZ3JpZEdmeC5zdHJva2VDaXJjbGUoY2VudGVyLngsIGNlbnRlci55LCByICogcyk7XG4gICAgfVxuXG4gICAgLy8gMy4gUm90YXRpbmcgcmFkYXIgc3dlZXAgY29uZVxuICAgIGNvbnN0IHN3ZWVwUmFkaXVzID0gNjAwICogcztcbiAgICB0aGlzLmdyaWRHZnguZmlsbFN0eWxlKDB4MzhlOGZmLCAwLjA0NSk7XG4gICAgdGhpcy5ncmlkR2Z4LnNsaWNlKFxuICAgICAgY2VudGVyLngsXG4gICAgICBjZW50ZXIueSxcbiAgICAgIHN3ZWVwUmFkaXVzLFxuICAgICAgdGhpcy5yYWRhckFuZ2xlIC0gMC4zOCxcbiAgICAgIHRoaXMucmFkYXJBbmdsZSxcbiAgICAgIGZhbHNlXG4gICAgKTtcbiAgICB0aGlzLmdyaWRHZnguZmlsbFBhdGgoKTtcbiAgICB0aGlzLmdyaWRHZngubGluZVN0eWxlKDEuNSwgMHgzOGU4ZmYsIDAuMzUpO1xuICAgIHRoaXMuZ3JpZEdmeC5saW5lQmV0d2VlbihcbiAgICAgIGNlbnRlci54LFxuICAgICAgY2VudGVyLnksXG4gICAgICBjZW50ZXIueCArIE1hdGguY29zKHRoaXMucmFkYXJBbmdsZSkgKiBzd2VlcFJhZGl1cyxcbiAgICAgIGNlbnRlci55ICsgTWF0aC5zaW4odGhpcy5yYWRhckFuZ2xlKSAqIHN3ZWVwUmFkaXVzXG4gICAgKTtcblxuICAgIC8vIDQuIEFtYmllbnQgZmllbGQgd2luZCAvIGN1cnJlbnQgdmVjdG9yIGFycm93c1xuICAgIGNvbnN0IHNoZWFyRmxhc2hSZWQgPSB0aGlzLmFjdGl2ZVNoZWFyV2FybmluZyAmJiBNYXRoLmZsb29yKHRoaXMucHVsc2VUaW1lICogOSkgJSAyID09PSAwO1xuICAgIGNvbnN0IHdpbmRDb2xvciA9IHNoZWFyRmxhc2hSZWQgPyAweGZmNGQ1YSA6IDB4ZmJiZjI0O1xuICAgIGNvbnN0IHdpbmRBbHBoYSA9IHRoaXMuYWN0aXZlU2hlYXJXYXJuaW5nID8gMC42MiA6IDAuMztcbiAgICBjb25zdCB3QW5nU2NyZWVuID0gTWF0aC5hdGFuMigtdGhpcy5jdXJyZW50V2luZC55LCB0aGlzLmN1cnJlbnRXaW5kLngpO1xuICAgIGNvbnN0IHdMZW5QeCA9IFBoYXNlci5NYXRoLkNsYW1wKE1hdGguaHlwb3QodGhpcy5jdXJyZW50V2luZC54LCB0aGlzLmN1cnJlbnRXaW5kLnkpICogMC41NSwgMTQsIDQyKSAqIHM7XG5cbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy53aW5kUGFydGljbGVzKSB7XG4gICAgICBjb25zdCBzcCA9IHRoaXMud29ybGRUb1NjcmVlbihwLngsIHAueSk7XG4gICAgICBjb25zdCBmYWRlID0gTWF0aC5zaW4oKHAubGlmZSAvIHAubWF4TGlmZSkgKiBNYXRoLlBJKTtcbiAgICAgIGNvbnN0IGV4ID0gc3AueCArIE1hdGguY29zKHdBbmdTY3JlZW4pICogd0xlblB4O1xuICAgICAgY29uc3QgZXkgPSBzcC55ICsgTWF0aC5zaW4od0FuZ1NjcmVlbikgKiB3TGVuUHg7XG4gICAgICB0aGlzLmdyaWRHZngubGluZVN0eWxlKDEuNiwgd2luZENvbG9yLCB3aW5kQWxwaGEgKiBmYWRlKTtcbiAgICAgIHRoaXMuZ3JpZEdmeC5saW5lQmV0d2VlbihzcC54LCBzcC55LCBleCwgZXkpO1xuICAgICAgLy8gU21hbGwgY2hldnJvbiB0aXBcbiAgICAgIGNvbnN0IGhlYWQgPSA1ICogcztcbiAgICAgIHRoaXMuZ3JpZEdmeC5saW5lQmV0d2VlbihcbiAgICAgICAgZXgsXG4gICAgICAgIGV5LFxuICAgICAgICBleCAtIE1hdGguY29zKHdBbmdTY3JlZW4gLSAwLjU1KSAqIGhlYWQsXG4gICAgICAgIGV5IC0gTWF0aC5zaW4od0FuZ1NjcmVlbiAtIDAuNTUpICogaGVhZFxuICAgICAgKTtcbiAgICAgIHRoaXMuZ3JpZEdmeC5saW5lQmV0d2VlbihcbiAgICAgICAgZXgsXG4gICAgICAgIGV5LFxuICAgICAgICBleCAtIE1hdGguY29zKHdBbmdTY3JlZW4gKyAwLjU1KSAqIGhlYWQsXG4gICAgICAgIGV5IC0gTWF0aC5zaW4od0FuZ1NjcmVlbiArIDAuNTUpICogaGVhZFxuICAgICAgKTtcbiAgICB9XG5cbiAgICAvLyA1LiBPYnN0YWNsZXMgKG1vdW50YWluIHBlYWtzIC8gcml2ZXIgcm9ja3MpIHdpdGggYW1iZXIgZGFuZ2VyIHJpbmdzXG4gICAgbS5vYnN0YWNsZXMuZm9yRWFjaCgob2JzLCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IHNwciA9IHRoaXMub2JzdGFjbGVTcHJpdGVzW2lkeF07XG4gICAgICBpZiAoIXNwcikgcmV0dXJuO1xuICAgICAgY29uc3Qgc3AgPSB0aGlzLndvcmxkVG9TY3JlZW4ob2JzLngsIG9icy55KTtcbiAgICAgIHNwci5zZXRQb3NpdGlvbihzcC54LCBzcC55KTtcbiAgICAgIGNvbnN0IHRhcmdldERpbSA9IG9icy5yYWRpdXMgKiAyLjE1ICogcztcbiAgICAgIHNwci5zZXRTY2FsZSh0YXJnZXREaW0gLyAyNTYpO1xuXG4gICAgICB0aGlzLmdyaWRHZngubGluZVN0eWxlKDEuNSwgMHhmYmJmMjQsIDAuMzUgKyBNYXRoLnNpbih0aGlzLnB1bHNlVGltZSAqIDMgKyBpZHgpICogMC4xMik7XG4gICAgICB0aGlzLmdyaWRHZnguc3Ryb2tlQ2lyY2xlKHNwLngsIHNwLnksIG9icy5yYWRpdXMgKiAwLjg1ICogcyk7XG4gICAgfSk7XG5cbiAgICAvLyA2LiBUYXJnZXQgQWlyc3RyaXAgLyBSaXZlciBEb2NrICsgcHVsc2luZyBlbWVyYWxkIGJ1bGxzZXllXG4gICAgY29uc3QgdFBvcyA9IHRoaXMud29ybGRUb1NjcmVlbihtLnRhcmdldC54LCBtLnRhcmdldC55KTtcbiAgICB0aGlzLnRhcmdldFNwcml0ZS5zZXRQb3NpdGlvbih0UG9zLngsIHRQb3MueSk7XG4gICAgdGhpcy50YXJnZXRTcHJpdGUuc2V0Um90YXRpb24oUGhhc2VyLk1hdGguRGVnVG9SYWQobS50YXJnZXRBbmdsZURlZykpO1xuICAgIGNvbnN0IHN0cmlwU2NhbGUgPSAobS5jcmFmdCA9PT0gJ2ZlcnJ5JyA/IDEyMCAvIDUxMiA6IDEzOCAvIDUxMikgKiBzO1xuICAgIHRoaXMudGFyZ2V0U3ByaXRlLnNldFNjYWxlKHN0cmlwU2NhbGUpO1xuXG4gICAgY29uc3QgcHVsc2VSID0gKDI2ICsgTWF0aC5zaW4odGhpcy5wdWxzZVRpbWUgKiA0LjIpICogNSkgKiBzO1xuICAgIHRoaXMudmVjdG9yR2Z4LmxpbmVTdHlsZSgyLCAweDM0ZjVhOCwgMC43Mik7XG4gICAgdGhpcy52ZWN0b3JHZnguc3Ryb2tlQ2lyY2xlKHRQb3MueCwgdFBvcy55LCBwdWxzZVIpO1xuICAgIHRoaXMudmVjdG9yR2Z4LmxpbmVTdHlsZSgxLjIsIDB4MzRmNWE4LCAwLjM2KTtcbiAgICB0aGlzLnZlY3RvckdmeC5zdHJva2VDaXJjbGUodFBvcy54LCB0UG9zLnksIDUyICogcyk7XG4gICAgdGhpcy5sYWJlbFRhcmdldC5zZXRQb3NpdGlvbih0UG9zLngsIHRQb3MueSAtIDQ0ICogcyk7XG5cbiAgICAvLyA3LiBGbGlnaHQgYnJlYWRjcnVtYiB0cmFpbFxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy50cmFpbERvdHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IHRkID0gdGhpcy50cmFpbERvdHNbaV07XG4gICAgICBjb25zdCBzcCA9IHRoaXMud29ybGRUb1NjcmVlbih0ZC54LCB0ZC55KTtcbiAgICAgIGNvbnN0IGZyYWMgPSAoaSArIDEpIC8gdGhpcy50cmFpbERvdHMubGVuZ3RoO1xuICAgICAgdGhpcy52ZWN0b3JHZnguZmlsbFN0eWxlKDB4MzRmNWE4LCBmcmFjICogMC41NSk7XG4gICAgICB0aGlzLnZlY3RvckdmeC5maWxsQ2lyY2xlKHNwLngsIHNwLnksIDIuNiAqIHMpO1xuICAgIH1cblxuICAgIC8vIDguIENyYWZ0IHNwcml0ZSBvcmllbnRlZCBhbG9uZyBIZWFkaW5nIFZlY3RvciAoVmgpXG4gICAgY29uc3QgY1BvcyA9IHRoaXMud29ybGRUb1NjcmVlbih0aGlzLmNyYWZ0UG9zLngsIHRoaXMuY3JhZnRQb3MueSk7XG4gICAgY29uc3QgaGVhZGluZ1NjcmVlbkFuZ2xlID0gTWF0aC5hdGFuMigtdGhpcy5oZWFkaW5nVmVjLnksIHRoaXMuaGVhZGluZ1ZlYy54KTtcbiAgICB0aGlzLmNyYWZ0U3ByaXRlLnNldFBvc2l0aW9uKGNQb3MueCwgY1Bvcy55KTtcbiAgICB0aGlzLmNyYWZ0U3ByaXRlLnNldFJvdGF0aW9uKGhlYWRpbmdTY3JlZW5BbmdsZSk7XG4gICAgY29uc3QgY3JhZnRTY2FsZSA9IChtLmNyYWZ0ID09PSAnZmVycnknID8gNjggLyAyNTYgOiA3NCAvIDI1NikgKiBzO1xuICAgIHRoaXMuY3JhZnRTcHJpdGUuc2V0U2NhbGUoY3JhZnRTY2FsZSk7XG5cbiAgICAvLyA5LiBWZWN0b3IgQWRkaXRpb24gVHJpYW5nbGUgKFZoICsgVncgPSBWcikgJiBEYXNoZWQgUHJlZGljdGVkIFRyYWplY3RvcnlcbiAgICBjb25zdCB2aFRpcFdvcmxkOiBWZWMyID0ge1xuICAgICAgeDogdGhpcy5jcmFmdFBvcy54ICsgdGhpcy5oZWFkaW5nVmVjLnggKiBWRUNfRElTUExBWV9TQ0FMRSxcbiAgICAgIHk6IHRoaXMuY3JhZnRQb3MueSAtIHRoaXMuaGVhZGluZ1ZlYy55ICogVkVDX0RJU1BMQVlfU0NBTEUsXG4gICAgfTtcbiAgICBjb25zdCByeCA9IHRoaXMuaGVhZGluZ1ZlYy54ICsgdGhpcy5jdXJyZW50V2luZC54O1xuICAgIGNvbnN0IHJ5ID0gdGhpcy5oZWFkaW5nVmVjLnkgKyB0aGlzLmN1cnJlbnRXaW5kLnk7XG4gICAgY29uc3QgdnJUaXBXb3JsZDogVmVjMiA9IHtcbiAgICAgIHg6IHRoaXMuY3JhZnRQb3MueCArIHJ4ICogVkVDX0RJU1BMQVlfU0NBTEUsXG4gICAgICB5OiB0aGlzLmNyYWZ0UG9zLnkgLSByeSAqIFZFQ19ESVNQTEFZX1NDQUxFLFxuICAgIH07XG5cbiAgICBjb25zdCB2aFRpcCA9IHRoaXMud29ybGRUb1NjcmVlbih2aFRpcFdvcmxkLngsIHZoVGlwV29ybGQueSk7XG4gICAgY29uc3QgdnJUaXAgPSB0aGlzLndvcmxkVG9TY3JlZW4odnJUaXBXb3JsZC54LCB2clRpcFdvcmxkLnkpO1xuXG4gICAgLy8gRGFzaGVkIHByZWRpY3RlZCB0cmFqZWN0b3J5IHJheSBhbG9uZyBWclxuICAgIGNvbnN0IHZyU3BlZWQgPSBNYXRoLmh5cG90KHJ4LCByeSk7XG4gICAgaWYgKHZyU3BlZWQgPiAxKSB7XG4gICAgICBjb25zdCB1eCA9IHJ4IC8gdnJTcGVlZDtcbiAgICAgIGNvbnN0IHV5ID0gLXJ5IC8gdnJTcGVlZDtcbiAgICAgIHRoaXMuZHJhd0Rhc2hlZExpbmUoXG4gICAgICAgIHRoaXMudmVjdG9yR2Z4LFxuICAgICAgICBjUG9zLngsXG4gICAgICAgIGNQb3MueSxcbiAgICAgICAgY1Bvcy54ICsgdXggKiA5NTAgKiBzLFxuICAgICAgICBjUG9zLnkgKyB1eSAqIDk1MCAqIHMsXG4gICAgICAgIDEwICogcyxcbiAgICAgICAgOCAqIHMsXG4gICAgICAgIDB4MzRmNWE4LFxuICAgICAgICAwLjQ4XG4gICAgICApO1xuICAgIH1cblxuICAgIC8vIEhlYWRpbmcgVmVjdG9yIFZoIChHbG93aW5nIEN5YW4pXG4gICAgdGhpcy5kcmF3QXJyb3codGhpcy52ZWN0b3JHZngsIGNQb3MueCwgY1Bvcy55LCB2aFRpcC54LCB2aFRpcC55LCAweDM4ZThmZiwgMy4yLCAxMSAqIHMpO1xuXG4gICAgLy8gV2luZCBWZWN0b3IgVncgaGVhZC10by10YWlsIGZyb20gdGlwIG9mIFZoIC0+IHRpcCBvZiBWciAoQW1iZXIgLyBGbGFzaGluZyBSZWQpXG4gICAgY29uc3QgdndBcnJvd0NvbG9yID0gc2hlYXJGbGFzaFJlZCA/IDB4ZmY0ZDVhIDogMHhmYmJmMjQ7XG4gICAgdGhpcy5kcmF3QXJyb3codGhpcy52ZWN0b3JHZngsIHZoVGlwLngsIHZoVGlwLnksIHZyVGlwLngsIHZyVGlwLnksIHZ3QXJyb3dDb2xvciwgMi44LCAxMCAqIHMpO1xuXG4gICAgLy8gUmVzdWx0YW50IFZlbG9jaXR5IFZlY3RvciBWciBmcm9tIGNyYWZ0IC0+IHRpcCBvZiBWciAoQnJpZ2h0IEVtZXJhbGQpXG4gICAgdGhpcy5kcmF3QXJyb3codGhpcy52ZWN0b3JHZngsIGNQb3MueCwgY1Bvcy55LCB2clRpcC54LCB2clRpcC55LCAweDM0ZjVhOCwgMy42LCAxMiAqIHMpO1xuXG4gICAgLy8gQWltIGhhbmRsZSByaW5nIGF0IHRpcCBvZiBWaFxuICAgIGlmICh0aGlzLnBoYXNlID09PSAnYWltaW5nJyB8fCB0aGlzLnBoYXNlID09PSAnZmx5aW5nJykge1xuICAgICAgdGhpcy52ZWN0b3JHZngubGluZVN0eWxlKDIsIDB4MzhlOGZmLCAwLjg1KTtcbiAgICAgIHRoaXMudmVjdG9yR2Z4LnN0cm9rZUNpcmNsZSh2aFRpcC54LCB2aFRpcC55LCA3ICogcyk7XG4gICAgfVxuXG4gICAgLy8gUG9zaXRpb24gY3Jpc3AgdmVjdG9yIGxhYmVscyBjbGVhbmx5IE9VVFNJREUgdGhlIFZoLVZ3LVZyIHRyaWFuZ2xlIHNvIHRoZXkgbmV2ZXIgb3ZlcmxhcFxuICAgIGNvbnN0IHRyaUNlbnRlclggPSAoY1Bvcy54ICsgdmhUaXAueCArIHZyVGlwLngpIC8gMztcbiAgICBjb25zdCB0cmlDZW50ZXJZID0gKGNQb3MueSArIHZoVGlwLnkgKyB2clRpcC55KSAvIDM7XG4gICAgY29uc3QgcGxhY2VPdXRzaWRlID0gKGF4OiBudW1iZXIsIGF5OiBudW1iZXIsIGJ4OiBudW1iZXIsIGJ5OiBudW1iZXIsIGRpc3Q6IG51bWJlcik6IFZlYzIgPT4ge1xuICAgICAgY29uc3QgbXggPSAoYXggKyBieCkgKiAwLjU7XG4gICAgICBjb25zdCBteSA9IChheSArIGJ5KSAqIDAuNTtcbiAgICAgIGxldCBveCA9IG14IC0gdHJpQ2VudGVyWDtcbiAgICAgIGxldCBveSA9IG15IC0gdHJpQ2VudGVyWTtcbiAgICAgIGNvbnN0IGxlbiA9IE1hdGguaHlwb3Qob3gsIG95KTtcbiAgICAgIGlmIChsZW4gPCAxKSB7XG4gICAgICAgIG94ID0gMDtcbiAgICAgICAgb3kgPSAtMTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIG94IC89IGxlbjtcbiAgICAgICAgb3kgLz0gbGVuO1xuICAgICAgfVxuICAgICAgcmV0dXJuIHsgeDogbXggKyBveCAqIGRpc3QsIHk6IG15ICsgb3kgKiBkaXN0IH07XG4gICAgfTtcblxuICAgIGNvbnN0IHBvc1ZoID0gcGxhY2VPdXRzaWRlKGNQb3MueCwgY1Bvcy55LCB2aFRpcC54LCB2aFRpcC55LCAyMCAqIHMpO1xuICAgIHRoaXMubGFiZWxWaC5zZXRQb3NpdGlvbihwb3NWaC54LCBwb3NWaC55KTtcbiAgICB0aGlzLmxhYmVsVmguc2V0VGV4dChgVmgoJHtNYXRoLnJvdW5kKHRoaXMuaGVhZGluZ1ZlYy54KX0sJHtNYXRoLnJvdW5kKHRoaXMuaGVhZGluZ1ZlYy55KX0pYCk7XG5cbiAgICBjb25zdCBwb3NWdyA9IHBsYWNlT3V0c2lkZSh2aFRpcC54LCB2aFRpcC55LCB2clRpcC54LCB2clRpcC55LCAyNiAqIHMpO1xuICAgIHRoaXMubGFiZWxWdy5zZXRQb3NpdGlvbihwb3NWdy54LCBwb3NWdy55KTtcbiAgICB0aGlzLmxhYmVsVncuc2V0VGV4dChgVncoJHtNYXRoLnJvdW5kKHRoaXMuY3VycmVudFdpbmQueCl9LCR7TWF0aC5yb3VuZCh0aGlzLmN1cnJlbnRXaW5kLnkpfSlgKTtcbiAgICB0aGlzLmxhYmVsVncuc2V0Q29sb3Ioc2hlYXJGbGFzaFJlZCA/ICcjZmY0ZDVhJyA6ICcjZmJiZjI0Jyk7XG5cbiAgICBjb25zdCBwb3NWciA9IHBsYWNlT3V0c2lkZShjUG9zLngsIGNQb3MueSwgdnJUaXAueCwgdnJUaXAueSwgMjAgKiBzKTtcbiAgICB0aGlzLmxhYmVsVnIuc2V0UG9zaXRpb24ocG9zVnIueCwgcG9zVnIueSk7XG4gICAgdGhpcy5sYWJlbFZyLnNldFRleHQoYFZyICR7TWF0aC5yb3VuZCh2clNwZWVkKX1rdGApO1xuXG4gICAgLy8gSGlkZSBmbG9hdGluZyBsYWJlbHMgZHVyaW5nIHRpdGxlIG92ZXJsYXkgc28gdGhleSBkb24ndCBjbHV0dGVyIHRoZSB0aXRsZSBjYXJkXG4gICAgY29uc3Qgc2hvd0xhYmVscyA9IHRoaXMuc2NyZWVuTW9kZSA9PT0gJ3BsYXlpbmcnO1xuICAgIHRoaXMubGFiZWxWaC5zZXRWaXNpYmxlKHNob3dMYWJlbHMpO1xuICAgIHRoaXMubGFiZWxWdy5zZXRWaXNpYmxlKHNob3dMYWJlbHMpO1xuICAgIHRoaXMubGFiZWxWci5zZXRWaXNpYmxlKHNob3dMYWJlbHMpO1xuICAgIHRoaXMubGFiZWxUYXJnZXQuc2V0VmlzaWJsZShzaG93TGFiZWxzKTtcblxuICAgIC8vIDEwLiBCdXJzdCBwYXJ0aWNsZXNcbiAgICBmb3IgKGNvbnN0IGIgb2YgdGhpcy5idXJzdFBhcnRpY2xlcykge1xuICAgICAgY29uc3Qgc3AgPSB0aGlzLndvcmxkVG9TY3JlZW4oYi54LCBiLnkpO1xuICAgICAgY29uc3QgYWxwaGEgPSBNYXRoLm1heCgwLCAxIC0gYi5saWZlIC8gYi5tYXhMaWZlKTtcbiAgICAgIHRoaXMuZnhHZnguZmlsbFN0eWxlKGIuY29sb3IsIGFscGhhKTtcbiAgICAgIHRoaXMuZnhHZnguZmlsbENpcmNsZShzcC54LCBzcC55LCBiLnJhZGl1cyAqIHMpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0Fycm93KFxuICAgIGdmeDogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzLFxuICAgIHgxOiBudW1iZXIsXG4gICAgeTE6IG51bWJlcixcbiAgICB4MjogbnVtYmVyLFxuICAgIHkyOiBudW1iZXIsXG4gICAgY29sb3I6IG51bWJlcixcbiAgICBsaW5lV2lkdGg6IG51bWJlcixcbiAgICBoZWFkTGVuOiBudW1iZXJcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgZGlzdCA9IE1hdGguaHlwb3QoeDIgLSB4MSwgeTIgLSB5MSk7XG4gICAgaWYgKGRpc3QgPCAyKSByZXR1cm47XG4gICAgY29uc3QgYW5nID0gTWF0aC5hdGFuMih5MiAtIHkxLCB4MiAtIHgxKTtcblxuICAgIC8vIFNvZnQgb3V0ZXIgZ2xvdyBzdHJva2VcbiAgICBnZngubGluZVN0eWxlKGxpbmVXaWR0aCArIDQsIGNvbG9yLCAwLjIyKTtcbiAgICBnZngubGluZUJldHdlZW4oeDEsIHkxLCB4MiwgeTIpO1xuXG4gICAgLy8gQ3Jpc3AgY29yZSBzaGFmdFxuICAgIGdmeC5saW5lU3R5bGUobGluZVdpZHRoLCBjb2xvciwgMC45Nik7XG4gICAgZ2Z4LmxpbmVCZXR3ZWVuKHgxLCB5MSwgeDIsIHkyKTtcblxuICAgIC8vIEZpbGxlZCB0cmlhbmd1bGFyIGFycm93aGVhZFxuICAgIGNvbnN0IGgxeCA9IHgyIC0gTWF0aC5jb3MoYW5nIC0gMC40NCkgKiBoZWFkTGVuO1xuICAgIGNvbnN0IGgxeSA9IHkyIC0gTWF0aC5zaW4oYW5nIC0gMC40NCkgKiBoZWFkTGVuO1xuICAgIGNvbnN0IGgyeCA9IHgyIC0gTWF0aC5jb3MoYW5nICsgMC40NCkgKiBoZWFkTGVuO1xuICAgIGNvbnN0IGgyeSA9IHkyIC0gTWF0aC5zaW4oYW5nICsgMC40NCkgKiBoZWFkTGVuO1xuICAgIGdmeC5maWxsU3R5bGUoY29sb3IsIDAuOTgpO1xuICAgIGdmeC5maWxsVHJpYW5nbGUoeDIsIHkyLCBoMXgsIGgxeSwgaDJ4LCBoMnkpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3RGFzaGVkTGluZShcbiAgICBnZng6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcyxcbiAgICB4MTogbnVtYmVyLFxuICAgIHkxOiBudW1iZXIsXG4gICAgeDI6IG51bWJlcixcbiAgICB5MjogbnVtYmVyLFxuICAgIGRhc2hMZW46IG51bWJlcixcbiAgICBnYXBMZW46IG51bWJlcixcbiAgICBjb2xvcjogbnVtYmVyLFxuICAgIGFscGhhOiBudW1iZXJcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgdG90YWwgPSBNYXRoLmh5cG90KHgyIC0geDEsIHkyIC0geTEpO1xuICAgIGlmICh0b3RhbCA8IDEpIHJldHVybjtcbiAgICBjb25zdCBkeCA9ICh4MiAtIHgxKSAvIHRvdGFsO1xuICAgIGNvbnN0IGR5ID0gKHkyIC0geTEpIC8gdG90YWw7XG4gICAgZ2Z4LmxpbmVTdHlsZSgxLjYsIGNvbG9yLCBhbHBoYSk7XG4gICAgZm9yIChsZXQgZCA9IDA7IGQgPCB0b3RhbDsgZCArPSBkYXNoTGVuICsgZ2FwTGVuKSB7XG4gICAgICBjb25zdCBlbmQgPSBNYXRoLm1pbih0b3RhbCwgZCArIGRhc2hMZW4pO1xuICAgICAgZ2Z4LmxpbmVCZXR3ZWVuKHgxICsgZHggKiBkLCB5MSArIGR5ICogZCwgeDEgKyBkeCAqIGVuZCwgeTEgKyBkeSAqIGVuZCk7XG4gICAgfVxuICB9XG5cbiAgdXBkYXRlKF90aW1lOiBudW1iZXIsIGRlbHRhOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKGRlbHRhIC8gMTAwMCwgMC4wNSk7XG4gICAgdGhpcy5zdGVwU2ltdWxhdGlvbihkdCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7IE1pc3Npb25EZWYgfSBmcm9tICcuL3R5cGVzJztcblxuLyoqXG4gKiBWaXJ0dWFsIHJhZGFyIGFyZW5hIGlzIDEyODAgeCA3MjAuXG4gKiBTYWZlIHBsYXlhYmxlIGFyZWEgc3RheXMgd2l0aGluIHg6IFsxNDAuLjEwNDBdLCB5OiBbMTIwLi42MTBdIHNvIEhVRCBwYW5lbHNcbiAqIG9uIHRvcC9yaWdodC9ib3R0b20gbmV2ZXIgb2JzY3VyZSB0aGUgY3JhZnQgb3IgbGFuZGluZyBzdHJpcC5cbiAqXG4gKiBNYXRoIGNvbnZlbnRpb24gZm9yIHZlY3RvcnM6XG4gKiAgICt4ID0gRWFzdCAocmlnaHQpXG4gKiAgICt5ID0gTm9ydGggKHVwKVxuICogU2NyZWVuLXNwYWNlIGR5IGlzIG5lZ2F0ZWQgKC12eSkgd2hlbiBpbnRlZ3JhdGluZyBwb3NpdGlvbi5cbiAqL1xuZXhwb3J0IGNvbnN0IFZJUlRVQUxfV0lEVEggPSAxMjgwO1xuZXhwb3J0IGNvbnN0IFZJUlRVQUxfSEVJR0hUID0gNzIwO1xuXG4vKiogUGl4ZWxzIHBlciBzZWNvbmQgcGVyIGtub3Qgb2YgcmVzdWx0YW50IHZlbG9jaXR5ICovXG5leHBvcnQgY29uc3QgS05PVF9UT19QWF9QRVJfU0VDID0gMS42NTtcblxuZXhwb3J0IGNvbnN0IE1JU1NJT05TOiBNaXNzaW9uRGVmW10gPSBbXG4gIHtcbiAgICBpZDogMSxcbiAgICBjb2RlOiAnU0VDVE9SIDAxJyxcbiAgICBuYW1lOiAnQ2FsbSBDcm9zc3dpbmQnLFxuICAgIHN1YnRpdGxlOiAnQnVzaCBQbGFuZSBcdTAwQjcgU3RlYWR5IE5vcnRoIENyb3Nzd2luZCcsXG4gICAgY3JhZnQ6ICdwbGFuZScsXG4gICAgc3RhcnQ6IHsgeDogMjEwLCB5OiAzODAgfSxcbiAgICB0YXJnZXQ6IHsgeDogODkwLCB5OiAzODAgfSxcbiAgICB0YXJnZXRBbmdsZURlZzogMCxcbiAgICB3aW5kOiB7IHg6IDAsIHk6IDM4IH0sXG4gICAgZGVmYXVsdEhlYWRpbmc6IHsgeDogMTE1LCB5OiAwIH0sXG4gICAgZnVlbFNlY29uZHM6IDExLFxuICAgIG1pblRocnVzdDogNjAsXG4gICAgbWF4VGhydXN0OiAxNTAsXG4gICAgb2JzdGFjbGVzOiBbXSxcbiAgICBzaGVhcnM6IFtdLFxuICAgIGhpbnQ6ICdBaW0gc291dGggb2YgdGhlIHN0cmlwIChuZWdhdGl2ZSB2eSkgdG8gY2FuY2VsIHRoZSArMzgga3QgY3Jvc3N3aW5kLicsXG4gIH0sXG4gIHtcbiAgICBpZDogMixcbiAgICBjb2RlOiAnU0VDVE9SIDAyJyxcbiAgICBuYW1lOiAnVGFpbHdpbmQgQ29ycmlkb3InLFxuICAgIHN1YnRpdGxlOiAnQnVzaCBQbGFuZSBcdTAwQjcgTWF4aW1pemUgRG90IFByb2R1Y3QgRWZmaWNpZW5jeScsXG4gICAgY3JhZnQ6ICdwbGFuZScsXG4gICAgc3RhcnQ6IHsgeDogMTk1LCB5OiA1MDAgfSxcbiAgICB0YXJnZXQ6IHsgeDogOTEwLCB5OiAyMzAgfSxcbiAgICB0YXJnZXRBbmdsZURlZzogLTIwLFxuICAgIHdpbmQ6IHsgeDogNDYsIHk6IDI4IH0sXG4gICAgZGVmYXVsdEhlYWRpbmc6IHsgeDogMTAwLCB5OiAyMCB9LFxuICAgIGZ1ZWxTZWNvbmRzOiA5LjUsXG4gICAgbWluVGhydXN0OiA2MCxcbiAgICBtYXhUaHJ1c3Q6IDE1MCxcbiAgICBvYnN0YWNsZXM6IFt7IHg6IDU2MCwgeTogNDcwLCByYWRpdXM6IDUyIH1dLFxuICAgIHNoZWFyczogW10sXG4gICAgaGludDogJ0FsaWduIFZoIHdpdGggdGhlIHRhaWx3aW5kIChWaCBcdTAwQjcgVncgPiAwKSBmb3IgbWF4aW11bSBncm91bmRzcGVlZCBib251cy4nLFxuICB9LFxuICB7XG4gICAgaWQ6IDMsXG4gICAgY29kZTogJ1NFQ1RPUiAwMycsXG4gICAgbmFtZTogJ1JpdmVyIEZlcnJ5IENyb3NzaW5nJyxcbiAgICBzdWJ0aXRsZTogJ1JpdmVyIEZlcnJ5IFx1MDBCNyBTdHJvbmcgRG93bnN0cmVhbSBDdXJyZW50JyxcbiAgICBjcmFmdDogJ2ZlcnJ5JyxcbiAgICBzdGFydDogeyB4OiAyMjAsIHk6IDIyNSB9LFxuICAgIHRhcmdldDogeyB4OiA4ODAsIHk6IDQ5NSB9LFxuICAgIHRhcmdldEFuZ2xlRGVnOiAxODAsXG4gICAgd2luZDogeyB4OiAxOCwgeTogLTU2IH0sXG4gICAgZGVmYXVsdEhlYWRpbmc6IHsgeDogOTUsIHk6IC0xMCB9LFxuICAgIGZ1ZWxTZWNvbmRzOiAxMixcbiAgICBtaW5UaHJ1c3Q6IDU1LFxuICAgIG1heFRocnVzdDogMTM1LFxuICAgIG9ic3RhY2xlczogW3sgeDogNTQwLCB5OiAyNTAsIHJhZGl1czogNDggfV0sXG4gICAgc2hlYXJzOiBbXSxcbiAgICBoaW50OiAnQ291bnRlciB0aGUgc3Ryb25nIC01NiBrdCByaXZlciBjdXJyZW50IHNvIFZyIHBvaW50cyBzdHJhaWdodCBpbnRvIHRoZSBkb2NrIHNsaXAuJyxcbiAgfSxcbiAge1xuICAgIGlkOiA0LFxuICAgIGNvZGU6ICdTRUNUT1IgMDQnLFxuICAgIG5hbWU6ICdNb3VudGFpbiBHdXN0cycsXG4gICAgc3VidGl0bGU6ICdCdXNoIFBsYW5lIFx1MDBCNyBNaWQtRmxpZ2h0IFdpbmQgU2hlYXIgQWxlcnQnLFxuICAgIGNyYWZ0OiAncGxhbmUnLFxuICAgIHN0YXJ0OiB7IHg6IDE5NSwgeTogNDMwIH0sXG4gICAgdGFyZ2V0OiB7IHg6IDkxNSwgeTogMjcwIH0sXG4gICAgdGFyZ2V0QW5nbGVEZWc6IC0xMCxcbiAgICB3aW5kOiB7IHg6IC0yMiwgeTogMzYgfSxcbiAgICBkZWZhdWx0SGVhZGluZzogeyB4OiAxMjAsIHk6IDEwIH0sXG4gICAgZnVlbFNlY29uZHM6IDExLjUsXG4gICAgbWluVGhydXN0OiA2NSxcbiAgICBtYXhUaHJ1c3Q6IDE1NSxcbiAgICBvYnN0YWNsZXM6IFtcbiAgICAgIHsgeDogNDg1LCB5OiAyMzAsIHJhZGl1czogNTIgfSxcbiAgICAgIHsgeDogNjUwLCB5OiA0ODUsIHJhZGl1czogNTYgfSxcbiAgICBdLFxuICAgIHNoZWFyczogW1xuICAgICAge1xuICAgICAgICB3YXJuQXQ6IDEuNSxcbiAgICAgICAgd2FybkR1cmF0aW9uOiAxLjgsXG4gICAgICAgIG5ld1dpbmQ6IHsgeDogMjQsIHk6IC01OCB9LFxuICAgICAgICBjYWxsb3V0OiAnR1VTVCBTSElGVElORyBTT1VUSCAoLTU4IEtUKScsXG4gICAgICB9LFxuICAgIF0sXG4gICAgaGludDogJ1dhdGNoIGZvciBmbGFzaGluZyByZWQgd2luZCB2ZWN0b3JzIFx1MjAxNCBkcmFnIG1pZC1mbGlnaHQgdG8gcmUtYWltIHdoZW4gc2hlYXIgaGl0cyEnLFxuICB9LFxuICB7XG4gICAgaWQ6IDUsXG4gICAgY29kZTogJ1NFQ1RPUiAwNScsXG4gICAgbmFtZTogJ1JhcGlkcyAmIEVkZHknLFxuICAgIHN1YnRpdGxlOiAnUml2ZXIgRmVycnkgXHUwMEI3IFNoaWZ0aW5nIENoYW5uZWwgQ3VycmVudCcsXG4gICAgY3JhZnQ6ICdmZXJyeScsXG4gICAgc3RhcnQ6IHsgeDogMjA1LCB5OiA1MjAgfSxcbiAgICB0YXJnZXQ6IHsgeDogOTA1LCB5OiAyNDAgfSxcbiAgICB0YXJnZXRBbmdsZURlZzogMTgwLFxuICAgIHdpbmQ6IHsgeDogLTI2LCB5OiA0OCB9LFxuICAgIGRlZmF1bHRIZWFkaW5nOiB7IHg6IDExMCwgeTogMTAgfSxcbiAgICBmdWVsU2Vjb25kczogMTIuNSxcbiAgICBtaW5UaHJ1c3Q6IDU1LFxuICAgIG1heFRocnVzdDogMTQwLFxuICAgIG9ic3RhY2xlczogW1xuICAgICAgeyB4OiA0NjUsIHk6IDM5MCwgcmFkaXVzOiA0OCB9LFxuICAgICAgeyB4OiA2OTUsIHk6IDMxNSwgcmFkaXVzOiA0OCB9LFxuICAgIF0sXG4gICAgc2hlYXJzOiBbXG4gICAgICB7XG4gICAgICAgIHdhcm5BdDogMS44LFxuICAgICAgICB3YXJuRHVyYXRpb246IDEuOCxcbiAgICAgICAgbmV3V2luZDogeyB4OiAzNSwgeTogLTQ0IH0sXG4gICAgICAgIGNhbGxvdXQ6ICdFRERZIFJFVkVSU0FMIFx1MjAxNCBDVVJSRU5UIFNISUZUSU5HIFNFJyxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBoaW50OiAnVGhyZWFkIGJldHdlZW4gdGhlIHJpdmVyIG91dGNyb3BzIGFuZCBjb21wZW5zYXRlIHdoZW4gdGhlIGVkZHkgcmV2ZXJzZXMgbWlkLWNoYW5uZWwuJyxcbiAgfSxcbiAge1xuICAgIGlkOiA2LFxuICAgIGNvZGU6ICdTRUNUT1IgMDYnLFxuICAgIG5hbWU6ICdTdG9ybSBGcm9udCBTaGVhcicsXG4gICAgc3VidGl0bGU6ICdCdXNoIFBsYW5lIFx1MDBCNyBEdWFsIFdpbmQgU2hlYXIgRmluYWxlJyxcbiAgICBjcmFmdDogJ3BsYW5lJyxcbiAgICBzdGFydDogeyB4OiAxODUsIHk6IDM3NSB9LFxuICAgIHRhcmdldDogeyB4OiA5MjUsIHk6IDM2NSB9LFxuICAgIHRhcmdldEFuZ2xlRGVnOiAwLFxuICAgIHdpbmQ6IHsgeDogLTM0LCB5OiAtNTIgfSxcbiAgICBkZWZhdWx0SGVhZGluZzogeyB4OiAxMzAsIHk6IDQ1IH0sXG4gICAgZnVlbFNlY29uZHM6IDEzLFxuICAgIG1pblRocnVzdDogNjUsXG4gICAgbWF4VGhydXN0OiAxNjAsXG4gICAgb2JzdGFjbGVzOiBbXG4gICAgICB7IHg6IDQ2MCwgeTogMjI1LCByYWRpdXM6IDUyIH0sXG4gICAgICB7IHg6IDU4NSwgeTogNTE1LCByYWRpdXM6IDUyIH0sXG4gICAgICB7IHg6IDc0NSwgeTogMjM1LCByYWRpdXM6IDQ4IH0sXG4gICAgXSxcbiAgICBzaGVhcnM6IFtcbiAgICAgIHtcbiAgICAgICAgd2FybkF0OiAxLjIsXG4gICAgICAgIHdhcm5EdXJhdGlvbjogMS42LFxuICAgICAgICBuZXdXaW5kOiB7IHg6IDQyLCB5OiA2NCB9LFxuICAgICAgICBjYWxsb3V0OiAnU0VWRVJFIFVQRFJBRlQgKCs2NCBLVCBOT1JUSCknLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgd2FybkF0OiA0LjMsXG4gICAgICAgIHdhcm5EdXJhdGlvbjogMS41LFxuICAgICAgICBuZXdXaW5kOiB7IHg6IC0yNSwgeTogLTYwIH0sXG4gICAgICAgIGNhbGxvdXQ6ICdET1dOQlVSU1QgU0hFQVIgKC02MCBLVCBTT1VUSCknLFxuICAgICAgfSxcbiAgICBdLFxuICAgIGhpbnQ6ICdUd28gc2V2ZXJlIHNoZWFyIGZyb250cyBhaGVhZC4gS2VlcCBWciBsb2NrZWQgb250byB0aGUgZW1lcmFsZCBjZW50ZXJsaW5lIScsXG4gIH0sXG5dO1xuIiwgImltcG9ydCB0eXBlIHsgTGFuZGluZ1Jlc3VsdCwgTWlzc2lvbkRlZiwgVGVsZW1ldHJ5U25hcHNob3QgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGludGVyZmFjZSBVSUNhbGxiYWNrcyB7XG4gIG9uU3RhcnQ6ICgpID0+IHZvaWQ7XG4gIG9uRW5nYWdlOiAoKSA9PiB2b2lkO1xuICBvblJldHJ5OiAoKSA9PiB2b2lkO1xuICBvbkRlYnJpZWZQcmltYXJ5OiAoKSA9PiB2b2lkO1xuICBvbkRlYnJpZWZTZWNvbmRhcnk6ICgpID0+IHZvaWQ7XG4gIG9uVG9nZ2xlTXV0ZTogKCkgPT4gYm9vbGVhbjtcbn1cblxuZnVuY3Rpb24gZm10U2lnbmVkKG46IG51bWJlcik6IHN0cmluZyB7XG4gIGNvbnN0IHIgPSBNYXRoLnJvdW5kKG4pO1xuICByZXR1cm4gciA+PSAwID8gYCske3J9YCA6IGAke3J9YDtcbn1cblxuZXhwb3J0IGNsYXNzIFJhZGFyVUkge1xuICBwcml2YXRlIHJlYWRvbmx5IHVpTGF5ZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndWktbGF5ZXInKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgdGl0bGVPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLW92ZXJsYXknKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgZGVicmllZk92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGVicmllZi1vdmVybGF5JykhO1xuICBwcml2YXRlIHJlYWRvbmx5IHNoZWFyQmFubmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NoZWFyLWJhbm5lcicpITtcbiAgcHJpdmF0ZSByZWFkb25seSBzaGVhckRldGFpbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzaGVhci1kZXRhaWwnKSE7XG5cbiAgcHJpdmF0ZSByZWFkb25seSBidG5TdGFydCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhcnQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByZWFkb25seSBidG5FbmdhZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWVuZ2FnZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHJlYWRvbmx5IGJ0blJldHJ5SHVkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXRyeS1odWQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByZWFkb25seSBidG5NdXRlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tdXRlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVhZG9ubHkgYnRuRGVicmllZlByaW1hcnkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWRlYnJpZWYtcHJpbWFyeScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHJlYWRvbmx5IGJ0bkRlYnJpZWZTZWNvbmRhcnkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWRlYnJpZWYtc2Vjb25kYXJ5JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSByZWFkb25seSBodWRTZWN0b3IgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXNlY3RvcicpITtcbiAgcHJpdmF0ZSByZWFkb25seSBodWRNaXNzaW9uTmFtZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtbWlzc2lvbi1uYW1lJykhO1xuICBwcml2YXRlIHJlYWRvbmx5IGh1ZE1pc3Npb25TdWIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLW1pc3Npb24tc3ViJykhO1xuICBwcml2YXRlIHJlYWRvbmx5IGh1ZFNjb3JlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zY29yZScpITtcbiAgcHJpdmF0ZSByZWFkb25seSBodWRIdWxscyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtaHVsbHMnKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgaHVkRnVlbEZpbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWZ1ZWwtZmlsbCcpITtcbiAgcHJpdmF0ZSByZWFkb25seSBodWRIaW50ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1oaW50JykhO1xuICBwcml2YXRlIHJlYWRvbmx5IGh1ZENvbnRyb2xzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1jb250cm9scycpITtcblxuICBwcml2YXRlIHJlYWRvbmx5IHRlbGVDcmFmdFRhZyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0ZWxlLWNyYWZ0LXRhZycpITtcbiAgcHJpdmF0ZSByZWFkb25seSB0ZWxlVmggPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGVsZS12aCcpITtcbiAgcHJpdmF0ZSByZWFkb25seSB0ZWxlVndMYWJlbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0ZWxlLXZ3LWxhYmVsJykhO1xuICBwcml2YXRlIHJlYWRvbmx5IHRlbGVWdyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0ZWxlLXZ3JykhO1xuICBwcml2YXRlIHJlYWRvbmx5IHRlbGVWciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0ZWxlLXZyJykhO1xuICBwcml2YXRlIHJlYWRvbmx5IHRlbGVWckZvcm11bGEgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGVsZS12ci1mb3JtdWxhJykhO1xuICBwcml2YXRlIHJlYWRvbmx5IHRlbGVWckNvbXAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGVsZS12ci1jb21wJykhO1xuICBwcml2YXRlIHJlYWRvbmx5IHRlbGVEb3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGVsZS1kb3QnKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgdGVsZURvdEZpbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGVsZS1kb3QtZmlsbCcpITtcblxuICBwcml2YXRlIHJlYWRvbmx5IHRpdGxlQmVzdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1iZXN0JykhO1xuICBwcml2YXRlIHJlYWRvbmx5IGRlYnJpZWZLaWNrZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGVicmllZi1raWNrZXInKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgZGVicmllZlRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RlYnJpZWYtdGl0bGUnKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgZGVicmllZkRlc2MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGVicmllZi1kZXNjJykhO1xuICBwcml2YXRlIHJlYWRvbmx5IGRlYnJpZWZHcmlkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RlYnJpZWYtZ3JpZCcpITtcblxuICBwcml2YXRlIHJlYWRvbmx5IGlzVG91Y2hEZXZpY2U6IGJvb2xlYW47XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSByZWFkb25seSBjYjogVUlDYWxsYmFja3MpIHtcbiAgICB0aGlzLmlzVG91Y2hEZXZpY2UgPVxuICAgICAgdHlwZW9mIHdpbmRvdyAhPT0gJ3VuZGVmaW5lZCcgJiZcbiAgICAgICh3aW5kb3cubWF0Y2hNZWRpYT8uKCcocG9pbnRlcjogY29hcnNlKScpLm1hdGNoZXMgfHwgJ29udG91Y2hzdGFydCcgaW4gd2luZG93KTtcblxuICAgIHRoaXMuaHVkQ29udHJvbHMudGV4dENvbnRlbnQgPSB0aGlzLmlzVG91Y2hEZXZpY2VcbiAgICAgID8gJ0RSQUcgUkFEQVIgVE8gQUlNIFZoIFx1MDBCNyBUQVAgRU5HQUdFIFx1MDBCNyBEUkFHIE1JRC1GTElHSFQgVE8gUkVDQUxDVUxBVEUnXG4gICAgICA6ICdEUkFHIFJBREFSIFRPIEFJTSBcdTAwQjcgQVJST1dTL1dBU0QgRklORS1UVU5FIFx1MDBCNyBTUEFDRSBFTkdBR0UgXHUwMEI3IFIgUkVUUlknO1xuXG4gICAgdGhpcy5idG5TdGFydC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGlmICghdGhpcy5idG5TdGFydC5kaXNhYmxlZCkgdGhpcy5jYi5vblN0YXJ0KCk7XG4gICAgfSk7XG4gICAgdGhpcy5idG5FbmdhZ2UuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmNiLm9uRW5nYWdlKCkpO1xuICAgIHRoaXMuYnRuUmV0cnlIdWQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmNiLm9uUmV0cnkoKSk7XG4gICAgdGhpcy5idG5EZWJyaWVmUHJpbWFyeS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2Iub25EZWJyaWVmUHJpbWFyeSgpKTtcbiAgICB0aGlzLmJ0bkRlYnJpZWZTZWNvbmRhcnkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmNiLm9uRGVicmllZlNlY29uZGFyeSgpKTtcbiAgICB0aGlzLmJ0bk11dGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBtdXRlZCA9IHRoaXMuY2Iub25Ub2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLnNldE11dGVkTGFiZWwobXV0ZWQpO1xuICAgIH0pO1xuICB9XG5cbiAgbWFya1NjZW5lUmVhZHkoYmVzdFNjb3JlOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmJ0blN0YXJ0LmRpc2FibGVkID0gZmFsc2U7XG4gICAgdGhpcy5idG5TdGFydC50ZXh0Q29udGVudCA9ICdMQVVOQ0ggU09SVElFJztcbiAgICB0aGlzLnVwZGF0ZUJlc3RTY29yZShiZXN0U2NvcmUpO1xuICB9XG5cbiAgdXBkYXRlQmVzdFNjb3JlKGJlc3RTY29yZTogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy50aXRsZUJlc3QudGV4dENvbnRlbnQgPSBiZXN0U2NvcmUgPiAwID8gYEJFU1QgQ0FSRUVSIFNDT1JFOiAke2Jlc3RTY29yZS50b0xvY2FsZVN0cmluZygpfWAgOiAnJztcbiAgfVxuXG4gIHNldE11dGVkTGFiZWwobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdTRlggT0ZGJyA6ICdTRlggT04nO1xuICB9XG5cbiAgc2hvd1RpdGxlKCk6IHZvaWQge1xuICAgIHRoaXMudWlMYXllci5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmRlYnJpZWZPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuc2hlYXJCYW5uZXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gIH1cblxuICBzaG93UGxheWluZygpOiB2b2lkIHtcbiAgICB0aGlzLnRpdGxlT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmRlYnJpZWZPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMudWlMYXllci5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHNldE1pc3Npb24obWlzc2lvbjogTWlzc2lvbkRlZiwgc2NvcmU6IG51bWJlciwgbGl2ZXM6IG51bWJlciwgbWF4TGl2ZXM6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuaHVkU2VjdG9yLnRleHRDb250ZW50ID0gbWlzc2lvbi5jb2RlO1xuICAgIHRoaXMuaHVkTWlzc2lvbk5hbWUudGV4dENvbnRlbnQgPSBtaXNzaW9uLm5hbWU7XG4gICAgdGhpcy5odWRNaXNzaW9uU3ViLnRleHRDb250ZW50ID0gbWlzc2lvbi5zdWJ0aXRsZTtcbiAgICB0aGlzLmh1ZEhpbnQudGV4dENvbnRlbnQgPSBtaXNzaW9uLmhpbnQ7XG4gICAgdGhpcy50ZWxlQ3JhZnRUYWcudGV4dENvbnRlbnQgPSBtaXNzaW9uLmNyYWZ0ID09PSAnZmVycnknID8gJ1JJVkVSIEZFUlJZJyA6ICdCVVNIIFBMQU5FJztcbiAgICB0aGlzLnRlbGVWd0xhYmVsLnRleHRDb250ZW50ID0gbWlzc2lvbi5jcmFmdCA9PT0gJ2ZlcnJ5JyA/ICdWdyBDVVJSRU5UJyA6ICdWdyBXSU5EJztcbiAgICB0aGlzLnVwZGF0ZVN0YXRzKHNjb3JlLCBsaXZlcywgbWF4TGl2ZXMpO1xuICB9XG5cbiAgdXBkYXRlU3RhdHMoc2NvcmU6IG51bWJlciwgbGl2ZXM6IG51bWJlciwgbWF4TGl2ZXM6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuaHVkU2NvcmUudGV4dENvbnRlbnQgPSBzY29yZS50b0xvY2FsZVN0cmluZygpO1xuICAgIGxldCBkb3RzID0gJyc7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBtYXhMaXZlczsgaSsrKSB7XG4gICAgICBkb3RzICs9IGA8c3BhbiBjbGFzcz1cImh1bGwtZG90JHtpID49IGxpdmVzID8gJyBsb3N0JyA6ICcnfVwiPjwvc3Bhbj5gO1xuICAgIH1cbiAgICB0aGlzLmh1ZEh1bGxzLmlubmVySFRNTCA9IGRvdHM7XG4gIH1cblxuICBzZXRGbGlnaHRNb2RlKGlzRmx5aW5nOiBib29sZWFuKTogdm9pZCB7XG4gICAgaWYgKGlzRmx5aW5nKSB7XG4gICAgICB0aGlzLmJ0bkVuZ2FnZS50ZXh0Q29udGVudCA9ICdJTiBGTElHSFQnO1xuICAgICAgdGhpcy5idG5FbmdhZ2UuY2xhc3NMaXN0LmFkZCgnZmx5aW5nLW1vZGUnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5idG5FbmdhZ2UudGV4dENvbnRlbnQgPSAnRU5HQUdFJztcbiAgICAgIHRoaXMuYnRuRW5nYWdlLmNsYXNzTGlzdC5yZW1vdmUoJ2ZseWluZy1tb2RlJyk7XG4gICAgfVxuICB9XG5cbiAgdXBkYXRlVGVsZW1ldHJ5KHQ6IFRlbGVtZXRyeVNuYXBzaG90KTogdm9pZCB7XG4gICAgdGhpcy50ZWxlVmgudGV4dENvbnRlbnQgPSBgKCR7Zm10U2lnbmVkKHQudngpfSwgJHtmbXRTaWduZWQodC52eSl9KSBrdGA7XG4gICAgdGhpcy50ZWxlVncudGV4dENvbnRlbnQgPSBgKCR7Zm10U2lnbmVkKHQud3gpfSwgJHtmbXRTaWduZWQodC53eSl9KSBrdGA7XG5cbiAgICBpZiAodC5zaGVhcldhcm5pbmcpIHtcbiAgICAgIHRoaXMudGVsZVZ3LmNsYXNzTGlzdC5yZW1vdmUoJ2MtYW1iZXInKTtcbiAgICAgIHRoaXMudGVsZVZ3LmNsYXNzTGlzdC5hZGQoJ2MtcmVkJyk7XG4gICAgICB0aGlzLnRlbGVWd0xhYmVsLmNsYXNzTGlzdC5yZW1vdmUoJ2MtYW1iZXInKTtcbiAgICAgIHRoaXMudGVsZVZ3TGFiZWwuY2xhc3NMaXN0LmFkZCgnYy1yZWQnKTtcbiAgICAgIHRoaXMuc2hlYXJCYW5uZXIuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnNoZWFyRGV0YWlsLnRleHRDb250ZW50ID0gYCR7dC5zaGVhckNhbGxvdXR9ICgke3Quc2hlYXJDb3VudGRvd24udG9GaXhlZCgxKX1zKWA7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMudGVsZVZ3LmNsYXNzTGlzdC5hZGQoJ2MtYW1iZXInKTtcbiAgICAgIHRoaXMudGVsZVZ3LmNsYXNzTGlzdC5yZW1vdmUoJ2MtcmVkJyk7XG4gICAgICB0aGlzLnRlbGVWd0xhYmVsLmNsYXNzTGlzdC5hZGQoJ2MtYW1iZXInKTtcbiAgICAgIHRoaXMudGVsZVZ3TGFiZWwuY2xhc3NMaXN0LnJlbW92ZSgnYy1yZWQnKTtcbiAgICAgIHRoaXMuc2hlYXJCYW5uZXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfVxuXG4gICAgY29uc3QgcnggPSBNYXRoLnJvdW5kKHQucngpO1xuICAgIGNvbnN0IHJ5ID0gTWF0aC5yb3VuZCh0LnJ5KTtcbiAgICBjb25zdCBzcGQgPSBNYXRoLnJvdW5kKHQucmVzdWx0YW50U3BlZWQpO1xuICAgIGNvbnN0IGJyZyA9IE1hdGgucm91bmQodC5iZWFyaW5nRGVnKTtcbiAgICB0aGlzLnRlbGVWci50ZXh0Q29udGVudCA9IGAke3NwZH0ga3QgXHUwMEI3ICR7YnJnfVx1MDBCMGA7XG4gICAgdGhpcy50ZWxlVnJGb3JtdWxhLnRleHRDb250ZW50ID0gYHxWfD1cdTIyMUEoJHtyeH1cdTAwQjIrJHtyeX1cdTAwQjIpYDtcbiAgICB0aGlzLnRlbGVWckNvbXAudGV4dENvbnRlbnQgPSBgKCR7Zm10U2lnbmVkKHJ4KX0sICR7Zm10U2lnbmVkKHJ5KX0pYDtcblxuICAgIGNvbnN0IGRvdEludCA9IE1hdGgucm91bmQodC5kb3RQcm9kdWN0KTtcbiAgICB0aGlzLnRlbGVEb3QudGV4dENvbnRlbnQgPSBgJHtkb3RJbnQgPj0gMCA/ICcrJyA6ICcnfSR7ZG90SW50fSBcdTAwQjcgJHt0LndpbmRSZWxhdGlvbn1gO1xuICAgIGlmICh0LndpbmRSZWxhdGlvbiA9PT0gJ1RBSUxXSU5EJykge1xuICAgICAgdGhpcy50ZWxlRG90LnN0eWxlLmNvbG9yID0gJ3ZhcigtLWVtZXJhbGQpJztcbiAgICB9IGVsc2UgaWYgKHQud2luZFJlbGF0aW9uID09PSAnSEVBRFdJTkQnKSB7XG4gICAgICB0aGlzLnRlbGVEb3Quc3R5bGUuY29sb3IgPSAndmFyKC0tcmVkKSc7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMudGVsZURvdC5zdHlsZS5jb2xvciA9ICd2YXIoLS1hbWJlciknO1xuICAgIH1cblxuICAgIC8vIEJpcG9sYXIgYmFyIGNlbnRlcmVkIGF0IDUwJVxuICAgIGNvbnN0IHBjdCA9IE1hdGgubWluKDUwLCBNYXRoLmFicyh0LmFsaWdubWVudCkgKiA1MCk7XG4gICAgaWYgKHQuYWxpZ25tZW50ID49IDApIHtcbiAgICAgIHRoaXMudGVsZURvdEZpbGwuc3R5bGUubGVmdCA9ICc1MCUnO1xuICAgICAgdGhpcy50ZWxlRG90RmlsbC5zdHlsZS53aWR0aCA9IGAke3BjdC50b0ZpeGVkKDEpfSVgO1xuICAgICAgdGhpcy50ZWxlRG90RmlsbC5zdHlsZS5iYWNrZ3JvdW5kQ29sb3IgPSAndmFyKC0tZW1lcmFsZCknO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnRlbGVEb3RGaWxsLnN0eWxlLmxlZnQgPSBgJHsoNTAgLSBwY3QpLnRvRml4ZWQoMSl9JWA7XG4gICAgICB0aGlzLnRlbGVEb3RGaWxsLnN0eWxlLndpZHRoID0gYCR7cGN0LnRvRml4ZWQoMSl9JWA7XG4gICAgICB0aGlzLnRlbGVEb3RGaWxsLnN0eWxlLmJhY2tncm91bmRDb2xvciA9ICd2YXIoLS1yZWQpJztcbiAgICB9XG5cbiAgICB0aGlzLmh1ZEZ1ZWxGaWxsLnN0eWxlLndpZHRoID0gYCR7TWF0aC5tYXgoMCwgTWF0aC5taW4oMTAwLCB0LmZ1ZWxSYXRpbyAqIDEwMCkpLnRvRml4ZWQoMSl9JWA7XG4gIH1cblxuICBzaG93TGFuZGluZ0RlYnJpZWYocmVzdWx0OiBMYW5kaW5nUmVzdWx0LCBoYXNOZXh0TWlzc2lvbjogYm9vbGVhbiwgdG90YWxTY29yZTogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5zaGVhckJhbm5lci5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmRlYnJpZWZPdmVybGF5LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuXG4gICAgaWYgKHJlc3VsdC5zdWNjZXNzKSB7XG4gICAgICB0aGlzLmRlYnJpZWZLaWNrZXIudGV4dENvbnRlbnQgPSBoYXNOZXh0TWlzc2lvbiA/ICdUT1VDSERPV04gQ09ORklSTUVEJyA6ICdBTEwgU0VDVE9SUyBDTEVBUkVEJztcbiAgICAgIHRoaXMuZGVicmllZlRpdGxlLnRleHRDb250ZW50ID0gcmVzdWx0LmdyYWRlO1xuICAgICAgdGhpcy5kZWJyaWVmVGl0bGUuc3R5bGUuY29sb3IgPSAndmFyKC0tZW1lcmFsZCknO1xuICAgICAgdGhpcy5kZWJyaWVmRGVzYy50ZXh0Q29udGVudCA9IHJlc3VsdC5yZWFzb247XG4gICAgICB0aGlzLmRlYnJpZWZHcmlkLmlubmVySFRNTCA9IGBcbiAgICAgICAgPHNwYW4+Q2VudGVybGluZSBQcmVjaXNpb24gKCR7cmVzdWx0LnByZWNpc2lvblBjdH0lKTwvc3Bhbj48c3BhbiBjbGFzcz1cInZhbCBjLWVtZXJhbGRcIj4rJHtyZXN1bHQuY2VudGVyQm9udXN9PC9zcGFuPlxuICAgICAgICA8c3Bhbj5UYWlsd2luZCBEb3QtUHJvZHVjdCBCb251czwvc3Bhbj48c3BhbiBjbGFzcz1cInZhbCBjLWN5YW5cIj4rJHtyZXN1bHQudGFpbHdpbmRCb251c308L3NwYW4+XG4gICAgICAgIDxzcGFuPkZ1ZWwgRWZmaWNpZW5jeSBSZXNlcnZlPC9zcGFuPjxzcGFuIGNsYXNzPVwidmFsIGMtYW1iZXJcIj4rJHtyZXN1bHQuZnVlbEJvbnVzfTwvc3Bhbj5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCJkZWJyaWVmLXRvdGFsXCI+TUlTU0lPTiBUT1RBTDwvc3Bhbj48c3BhbiBjbGFzcz1cInZhbCBkZWJyaWVmLXRvdGFsXCI+KyR7cmVzdWx0LnRvdGFsTWlzc2lvblNjb3JlfTwvc3Bhbj5cbiAgICAgICAgPHNwYW4gc3R5bGU9XCJjb2xvcjogdmFyKC0tdGV4dC1tdXRlZClcIj5DQVJFRVIgU0NPUkU8L3NwYW4+PHNwYW4gY2xhc3M9XCJ2YWxcIj4ke3RvdGFsU2NvcmUudG9Mb2NhbGVTdHJpbmcoKX08L3NwYW4+XG4gICAgICBgO1xuICAgICAgdGhpcy5idG5EZWJyaWVmUHJpbWFyeS50ZXh0Q29udGVudCA9IGhhc05leHRNaXNzaW9uID8gJ05FWFQgU0VDVE9SJyA6ICdORVcgQ0FNUEFJR04nO1xuICAgICAgdGhpcy5idG5EZWJyaWVmU2Vjb25kYXJ5LnRleHRDb250ZW50ID0gJ1JFUExBWSBTRUNUT1InO1xuICAgICAgdGhpcy5idG5EZWJyaWVmU2Vjb25kYXJ5LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmRlYnJpZWZLaWNrZXIudGV4dENvbnRlbnQgPSAnVkVDVE9SIExPU1QnO1xuICAgICAgdGhpcy5kZWJyaWVmVGl0bGUudGV4dENvbnRlbnQgPSByZXN1bHQuZ3JhZGU7XG4gICAgICB0aGlzLmRlYnJpZWZUaXRsZS5zdHlsZS5jb2xvciA9ICd2YXIoLS1yZWQpJztcbiAgICAgIHRoaXMuZGVicmllZkRlc2MudGV4dENvbnRlbnQgPSByZXN1bHQucmVhc29uO1xuICAgICAgdGhpcy5kZWJyaWVmR3JpZC5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxzcGFuPkNhcmVlciBTY29yZTwvc3Bhbj48c3BhbiBjbGFzcz1cInZhbFwiPiR7dG90YWxTY29yZS50b0xvY2FsZVN0cmluZygpfTwvc3Bhbj5cbiAgICAgIGA7XG4gICAgICB0aGlzLmJ0bkRlYnJpZWZQcmltYXJ5LnRleHRDb250ZW50ID0gJ1JFVFJZIFNFQ1RPUic7XG4gICAgICB0aGlzLmJ0bkRlYnJpZWZTZWNvbmRhcnkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfVxuICB9XG5cbiAgc2hvd0dhbWVPdmVyKHRvdGFsU2NvcmU6IG51bWJlciwgYmVzdFNjb3JlOiBudW1iZXIsIHJlYXNvbjogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5zaGVhckJhbm5lci5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmRlYnJpZWZPdmVybGF5LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIHRoaXMuZGVicmllZktpY2tlci50ZXh0Q29udGVudCA9ICdGTEVFVCBTSUdOQUwgTE9TVCc7XG4gICAgdGhpcy5kZWJyaWVmVGl0bGUudGV4dENvbnRlbnQgPSAnU09SVElFIEZBSUxFRCc7XG4gICAgdGhpcy5kZWJyaWVmVGl0bGUuc3R5bGUuY29sb3IgPSAndmFyKC0tcmVkKSc7XG4gICAgdGhpcy5kZWJyaWVmRGVzYy50ZXh0Q29udGVudCA9IHJlYXNvbjtcbiAgICB0aGlzLmRlYnJpZWZHcmlkLmlubmVySFRNTCA9IGBcbiAgICAgIDxzcGFuPkZpbmFsIFNjb3JlPC9zcGFuPjxzcGFuIGNsYXNzPVwidmFsIGMtY3lhblwiPiR7dG90YWxTY29yZS50b0xvY2FsZVN0cmluZygpfTwvc3Bhbj5cbiAgICAgIDxzcGFuPkJlc3QgQ2FyZWVyIFNjb3JlPC9zcGFuPjxzcGFuIGNsYXNzPVwidmFsIGMtZW1lcmFsZFwiPiR7YmVzdFNjb3JlLnRvTG9jYWxlU3RyaW5nKCl9PC9zcGFuPlxuICAgIGA7XG4gICAgdGhpcy5idG5EZWJyaWVmUHJpbWFyeS50ZXh0Q29udGVudCA9ICdORVcgQ0FNUEFJR04nO1xuICAgIHRoaXMuYnRuRGVicmllZlNlY29uZGFyeS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUEsYUFBTyxVQUFVLFdBQVc7QUFBQTtBQUFBOzs7QUNBNUIsTUFBQUEsaUJBQW1COzs7QUM0RG5CLE1BQU0sMEJBQTBCO0FBR2hDLE1BQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFdBQVMsZ0JBQThDO0FBQ3JELFdBQVEsV0FBK0M7QUFBQSxFQUN6RDtBQUVBLFdBQVMsZ0JBQ1AsU0FDQSxJQUNZO0FBQ1osUUFBSSxpQkFBaUIsSUFBSSxPQUFPLEdBQUc7QUFDakMsYUFBTyxRQUFRLE9BQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsSUFDM0Q7QUFDQSxXQUFPLElBQUksUUFBVyxDQUFDLFNBQVMsV0FBVztBQUN6QyxVQUFJLFVBQVU7QUFDZCxZQUFNLFFBQVEsV0FBVyxNQUFNO0FBQzdCLFlBQUksUUFBUztBQUNiLGtCQUFVO0FBQ1YseUJBQWlCLElBQUksT0FBTztBQUM1QixnQkFBUTtBQUFBLFVBQ047QUFBQSxRQUNGO0FBQ0EsZUFBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxNQUM1QyxHQUFHLHVCQUF1QjtBQUUxQixjQUFRLFFBQVEsRUFDYixLQUFLLEVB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
