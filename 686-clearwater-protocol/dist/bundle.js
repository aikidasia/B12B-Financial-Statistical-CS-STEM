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

  // ../tmp/pf-build-phaser-shim-0FiWV8/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-0FiWV8/phaser-global-shim.cjs"(exports, module) {
      module.exports = globalThis.Phaser;
    }
  });

  // ../home/sandbox/node_modules/eventemitter3/index.js
  var require_eventemitter3 = __commonJS({
    "../home/sandbox/node_modules/eventemitter3/index.js"(exports, module) {
      "use strict";
      var has = Object.prototype.hasOwnProperty;
      var prefix = "~";
      function Events() {
      }
      if (Object.create) {
        Events.prototype = /* @__PURE__ */ Object.create(null);
        if (!new Events().__proto__) prefix = false;
      }
      function EE(fn, context, once) {
        this.fn = fn;
        this.context = context;
        this.once = once || false;
      }
      function addListener(emitter, event, fn, context, once) {
        if (typeof fn !== "function") {
          throw new TypeError("The listener must be a function");
        }
        var listener = new EE(fn, context || emitter, once), evt = prefix ? prefix + event : event;
        if (!emitter._events[evt]) emitter._events[evt] = listener, emitter._eventsCount++;
        else if (!emitter._events[evt].fn) emitter._events[evt].push(listener);
        else emitter._events[evt] = [emitter._events[evt], listener];
        return emitter;
      }
      function clearEvent(emitter, evt) {
        if (--emitter._eventsCount === 0) emitter._events = new Events();
        else delete emitter._events[evt];
      }
      function EventEmitter2() {
        this._events = new Events();
        this._eventsCount = 0;
      }
      EventEmitter2.prototype.eventNames = function eventNames() {
        var names = [], events, name;
        if (this._eventsCount === 0) return names;
        for (name in events = this._events) {
          if (has.call(events, name)) names.push(prefix ? name.slice(1) : name);
        }
        if (Object.getOwnPropertySymbols) {
          return names.concat(Object.getOwnPropertySymbols(events));
        }
        return names;
      };
      EventEmitter2.prototype.listeners = function listeners(event) {
        var evt = prefix ? prefix + event : event, handlers = this._events[evt];
        if (!handlers) return [];
        if (handlers.fn) return [handlers.fn];
        for (var i = 0, l = handlers.length, ee = new Array(l); i < l; i++) {
          ee[i] = handlers[i].fn;
        }
        return ee;
      };
      EventEmitter2.prototype.listenerCount = function listenerCount(event) {
        var evt = prefix ? prefix + event : event, listeners = this._events[evt];
        if (!listeners) return 0;
        if (listeners.fn) return 1;
        return listeners.length;
      };
      EventEmitter2.prototype.emit = function emit(event, a1, a2, a3, a4, a5) {
        var evt = prefix ? prefix + event : event;
        if (!this._events[evt]) return false;
        var listeners = this._events[evt], len = arguments.length, args, i;
        if (listeners.fn) {
          if (listeners.once) this.removeListener(event, listeners.fn, void 0, true);
          switch (len) {
            case 1:
              return listeners.fn.call(listeners.context), true;
            case 2:
              return listeners.fn.call(listeners.context, a1), true;
            case 3:
              return listeners.fn.call(listeners.context, a1, a2), true;
            case 4:
              return listeners.fn.call(listeners.context, a1, a2, a3), true;
            case 5:
              return listeners.fn.call(listeners.context, a1, a2, a3, a4), true;
            case 6:
              return listeners.fn.call(listeners.context, a1, a2, a3, a4, a5), true;
          }
          for (i = 1, args = new Array(len - 1); i < len; i++) {
            args[i - 1] = arguments[i];
          }
          listeners.fn.apply(listeners.context, args);
        } else {
          var length = listeners.length, j;
          for (i = 0; i < length; i++) {
            if (listeners[i].once) this.removeListener(event, listeners[i].fn, void 0, true);
            switch (len) {
              case 1:
                listeners[i].fn.call(listeners[i].context);
                break;
              case 2:
                listeners[i].fn.call(listeners[i].context, a1);
                break;
              case 3:
                listeners[i].fn.call(listeners[i].context, a1, a2);
                break;
              case 4:
                listeners[i].fn.call(listeners[i].context, a1, a2, a3);
                break;
              default:
                if (!args) for (j = 1, args = new Array(len - 1); j < len; j++) {
                  args[j - 1] = arguments[j];
                }
                listeners[i].fn.apply(listeners[i].context, args);
            }
          }
        }
        return true;
      };
      EventEmitter2.prototype.on = function on(event, fn, context) {
        return addListener(this, event, fn, context, false);
      };
      EventEmitter2.prototype.once = function once(event, fn, context) {
        return addListener(this, event, fn, context, true);
      };
      EventEmitter2.prototype.removeListener = function removeListener(event, fn, context, once) {
        var evt = prefix ? prefix + event : event;
        if (!this._events[evt]) return this;
        if (!fn) {
          clearEvent(this, evt);
          return this;
        }
        var listeners = this._events[evt];
        if (listeners.fn) {
          if (listeners.fn === fn && (!once || listeners.once) && (!context || listeners.context === context)) {
            clearEvent(this, evt);
          }
        } else {
          for (var i = 0, events = [], length = listeners.length; i < length; i++) {
            if (listeners[i].fn !== fn || once && !listeners[i].once || context && listeners[i].context !== context) {
              events.push(listeners[i]);
            }
          }
          if (events.length) this._events[evt] = events.length === 1 ? events[0] : events;
          else clearEvent(this, evt);
        }
        return this;
      };
      EventEmitter2.prototype.removeAllListeners = function removeAllListeners(event) {
        var evt;
        if (event) {
          evt = prefix ? prefix + event : event;
          if (this._events[evt]) clearEvent(this, evt);
        } else {
          this._events = new Events();
          this._eventsCount = 0;
        }
        return this;
      };
      EventEmitter2.prototype.off = EventEmitter2.prototype.removeListener;
      EventEmitter2.prototype.addListener = EventEmitter2.prototype.on;
      EventEmitter2.prefixed = prefix;
      EventEmitter2.EventEmitter = EventEmitter2;
      if ("undefined" !== typeof module) {
        module.exports = EventEmitter2;
      }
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

  // ../home/sandbox/node_modules/eventemitter3/index.mjs
  var import_index = __toESM(require_eventemitter3(), 1);
  var eventemitter3_default = import_index.default;

  // src/events.ts
  var bus = new eventemitter3_default();

  // src/audio.ts
  var SFX_TRACKS = {
    bgm: "assets/audio/bgm_plant.mp3",
    ui_click: "assets/audio/ui_click.wav",
    valve_toggle: "assets/audio/valve_toggle.wav",
    drop_pipette: "assets/audio/drop_pipette.wav",
    dose_apply: "assets/audio/dose_apply.wav",
    backwash: "assets/audio/backwash.wav",
    release_success: "assets/audio/release_success.wav",
    alert_chime: "assets/audio/alert_chime.wav",
    compliance_fail: "assets/audio/compliance_fail.wav"
  };
  var AudioController = class {
    audio;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.32,
        sfxVolume: 0.72,
        muteStorageKey: "clearwater_protocol_muted",
        defaultSfxMinGapMs: 40
      });
      bus.on("sfx", (key) => {
        this.playSfx(key);
      });
    }
    async initOnGesture() {
      this.audio.unlock();
      if (!this.loaded) {
        this.loaded = true;
        await this.audio.load(SFX_TRACKS);
      }
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.32, fadeMs: 600 });
      }
    }
    playSfx(key) {
      if (!this.loaded) return;
      this.audio.playSfx(key, { jitter: 0.04 });
    }
    toggleMute() {
      const muted = this.audio.toggleMute();
      return muted;
    }
    isMuted() {
      return this.audio.isMuted();
    }
    dispose() {
      this.audio.dispose();
    }
  };

  // src/scenes/PlantScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // src/chemistry.ts
  var SAFE_LIMITS = {
    TURBIDITY_MAX: 1,
    PH_MIN: 6.5,
    PH_MAX: 8.5,
    DO_MIN: 6.5,
    CL_MIN: 0.5,
    CL_MAX: 2
  };
  function evaluateCompliance(water) {
    const turbidityOk = water.turbidity <= SAFE_LIMITS.TURBIDITY_MAX + 1e-3;
    const phOk = water.ph >= SAFE_LIMITS.PH_MIN && water.ph <= SAFE_LIMITS.PH_MAX;
    const doOk = water.dissolvedOxygen >= SAFE_LIMITS.DO_MIN - 1e-3;
    const chlorineOk = water.chlorine >= SAFE_LIMITS.CL_MIN && water.chlorine <= SAFE_LIMITS.CL_MAX;
    return {
      turbidityOk,
      phOk,
      doOk,
      chlorineOk,
      allSafe: turbidityOk && phOk && doOk && chlorineOk
    };
  }
  function computeDoseAccuracy(applied, exact) {
    if (exact <= 0) return 0;
    const relErr = Math.abs(applied - exact) / exact;
    return Math.max(0, 1 - relErr);
  }
  function getIndicatorColorCss(ph) {
    if (ph < 5.6) return "#eab308";
    if (ph < 6.5) return "#a3e635";
    if (ph <= 8.5) return "#10b981";
    if (ph <= 9.3) return "#0ea5e9";
    return "#3b82f6";
  }
  function getWaterTintHex(turbidity, ph) {
    const t = Math.min(1, Math.max(0, turbidity / 20));
    const cleanR = ph < 6.2 ? 69 : ph > 8.8 ? 59 : 22;
    const cleanG = ph < 6.2 ? 181 : ph > 8.8 ? 130 : 184;
    const cleanB = ph < 6.2 ? 146 : ph > 8.8 ? 246 : 216;
    const muddyR = 124;
    const muddyG = 92;
    const muddyB = 54;
    const r = Math.round(cleanR + (muddyR - cleanR) * t);
    const g = Math.round(cleanG + (muddyG - cleanG) * t);
    const b = Math.round(cleanB + (muddyB - cleanB) * t);
    return r << 16 | g << 8 | b;
  }
  var WAVE_PRESETS = [
    {
      name: "Morning Urban Runoff",
      description: "Mild acidic rain runoff with street silt.",
      isSurge: false,
      inflowRate: 1.5,
      volumeKL: 40,
      turbidity: 14.5,
      ph: 5.2,
      dissolvedOxygen: 4.4,
      coagM1: 2,
      coagM2: 0.04,
      coagV2: 500,
      // V1 = 10 L
      phM1: 1,
      phM2: 0.02,
      phV2: 500,
      // V1 = 10 L
      phDrops: 4,
      clC1: 100,
      clC2: 1.2,
      clV2: 500
      // V1 = 6 L
    },
    {
      name: "Industrial Park Discharge",
      description: "Alkaline washwater with elevated turbidity.",
      isSurge: false,
      inflowRate: 1.9,
      volumeKL: 55,
      turbidity: 19,
      ph: 9.8,
      dissolvedOxygen: 3.9,
      coagM1: 2.5,
      coagM2: 0.05,
      coagV2: 600,
      // V1 = 12 L
      phM1: 2,
      phM2: 0.03,
      phV2: 600,
      // V1 = 9 L
      phDrops: 6,
      clC1: 150,
      clC2: 1.5,
      clV2: 600
      // V1 = 6 L
    },
    {
      name: "Flash Storm Surge",
      description: "High-volume storm surge! Divert excess flow to the Buffer Tank.",
      isSurge: true,
      inflowRate: 3.8,
      volumeKL: 75,
      turbidity: 26,
      ph: 4.8,
      dissolvedOxygen: 3.4,
      coagM1: 4,
      coagM2: 0.06,
      coagV2: 800,
      // V1 = 12 L
      phM1: 2,
      phM2: 0.04,
      phV2: 800,
      // V1 = 16 L
      phDrops: 8,
      clC1: 200,
      clC2: 1.5,
      clV2: 800
      // V1 = 6 L
    },
    {
      name: "Agricultural BOD Spike",
      description: "Low dissolved oxygen and alkaline fertilizer runoff.",
      isSurge: false,
      inflowRate: 2.4,
      volumeKL: 85,
      turbidity: 22,
      ph: 10.2,
      dissolvedOxygen: 2.6,
      coagM1: 2.5,
      coagM2: 0.05,
      coagV2: 1e3,
      // V1 = 20 L
      phM1: 4,
      phM2: 0.06,
      phV2: 1e3,
      // V1 = 15 L
      phDrops: 7,
      clC1: 200,
      clC2: 1.4,
      clV2: 1e3
      // V1 = 7 L
    },
    {
      name: "Monsoon Overflow Event",
      description: "Severe storm surge with heavy clay silt and acidic runoff.",
      isSurge: true,
      inflowRate: 4.4,
      volumeKL: 100,
      turbidity: 32,
      ph: 4.4,
      dissolvedOxygen: 2.8,
      coagM1: 5,
      coagM2: 0.08,
      coagV2: 1e3,
      // V1 = 16 L
      phM1: 2.5,
      phM2: 0.05,
      phV2: 1e3,
      // V1 = 20 L
      phDrops: 9,
      clC1: 250,
      clC2: 1.5,
      clV2: 1e3
      // V1 = 6 L
    }
  ];
  function generateWaveConfig(waveNumber) {
    const idx = (waveNumber - 1) % WAVE_PRESETS.length;
    const cycle = Math.floor((waveNumber - 1) / WAVE_PRESETS.length);
    const preset = WAVE_PRESETS[idx];
    const isAcidic = preset.ph < 7;
    const coagV2 = preset.coagV2 + cycle * 200;
    const coagExact = round2(preset.coagM2 * coagV2 / preset.coagM1);
    const phV2 = preset.phV2 + cycle * 200;
    const phExact = round2(preset.phM2 * phV2 / preset.phM1);
    const clV2 = preset.clV2 + cycle * 200;
    const clExact = round2(preset.clC2 * clV2 / preset.clC1);
    const coag = {
      stockMolarity: preset.coagM1,
      targetMolarity: preset.coagM2,
      basinVolumeL: coagV2,
      exactVolumeL: coagExact,
      dosed: false,
      lastAccuracy: 0,
      lastDoseL: 0
    };
    const ph = {
      reagentName: isAcidic ? "NaOH (Base)" : "HCl (Acid)",
      isAcidic,
      targetDrops: preset.phDrops,
      currentDrops: 0,
      titrationDone: false,
      stockMolarity: preset.phM1,
      sampleMolarity: preset.phM2,
      basinVolumeL: phV2,
      exactVolumeL: phExact,
      dosed: false,
      lastAccuracy: 0
    };
    const chlor = {
      stockConcMgL: preset.clC1,
      targetConcMgL: preset.clC2,
      basinVolumeL: clV2,
      exactVolumeL: clExact,
      dosed: false,
      lastAccuracy: 0
    };
    return {
      waveNumber,
      name: cycle > 0 ? `${preset.name} Mk.${cycle + 1}` : preset.name,
      description: preset.description,
      isSurge: preset.isSurge || cycle > 0 && waveNumber % 2 === 1,
      inflowRate: preset.inflowRate + cycle * 0.45,
      volumeKL: preset.volumeKL + cycle * 20,
      initialWater: {
        turbidity: preset.turbidity,
        ph: preset.ph,
        dissolvedOxygen: preset.dissolvedOxygen,
        chlorine: 0
      },
      coag,
      ph,
      chlor
    };
  }
  function round2(v) {
    return Math.round(v * 100) / 100;
  }

  // src/scenes/PlantScene.ts
  var WORLD_W = 1140;
  var WORLD_H = 540;
  var PlantScene = class extends import_phaser.default.Scene {
    sim;
    floorTile;
    pipeGfx;
    flowGfx;
    fxGfx;
    stageNodes = /* @__PURE__ */ new Map();
    hoveredStage = null;
    latestState;
    pipeSegments = [];
    particles = [];
    bubbles = [];
    pulseTime = 0;
    onStateBound;
    onDoseBound;
    onReleaseBound;
    onBackwashBound;
    onResizeBound;
    constructor() {
      super({ key: "PlantScene" });
    }
    init(data) {
      this.sim = data.sim;
      this.stageNodes.clear();
      this.hoveredStage = null;
      this.pulseTime = 0;
    }
    preload() {
      this.load.image("plant_floor", "assets/backgrounds/plant_floor.png");
      this.load.image("basin_frame", "assets/sprites/basin_frame.png");
      this.load.image("buffer_tank", "assets/sprites/buffer_tank.png");
      this.load.image("filter_rack", "assets/sprites/filter_rack.png");
      this.load.image("valve_station", "assets/sprites/valve_station.png");
    }
    create() {
      this.latestState = this.sim.getSnapshot();
      this.floorTile = this.add.tileSprite(WORLD_W / 2, WORLD_H / 2, WORLD_W * 2.4, WORLD_H * 2.4, "plant_floor").setTileScale(0.32, 0.32).setAlpha(0.92).setDepth(0);
      this.pipeGfx = this.add.graphics().setDepth(2);
      this.flowGfx = this.add.graphics().setDepth(3);
      this.fxGfx = this.add.graphics().setDepth(15);
      this.buildSchematicLayout();
      this.initParticles();
      this.drawStaticPipes();
      this.input.on("pointerdown", (_ptr, currentlyOver) => {
        if (currentlyOver.length === 0 && this.latestState.screen === "playing") {
          this.sim.selectStage(null);
        }
      });
      this.onStateBound = (snap) => {
        this.latestState = snap;
        this.syncVisuals();
        this.updateCameraFraming(this.scale.width, this.scale.height);
      };
      this.onDoseBound = (stage, colorHex) => {
        this.spawnDoseRipple(stage, colorHex);
      };
      this.onReleaseBound = (success) => {
        this.spawnReleaseBurst(success);
      };
      this.onBackwashBound = () => {
        this.spawnDoseRipple("filtration", 3718648);
      };
      this.onResizeBound = (gameSize) => {
        this.updateCameraFraming(gameSize.width, gameSize.height);
      };
      bus.on("state:changed", this.onStateBound);
      bus.on("vfx:dose", this.onDoseBound);
      bus.on("vfx:release", this.onReleaseBound);
      bus.on("vfx:backwash", this.onBackwashBound);
      this.scale.on("resize", this.onResizeBound);
      this.events.once("shutdown", () => {
        bus.off("state:changed", this.onStateBound);
        bus.off("vfx:dose", this.onDoseBound);
        bus.off("vfx:release", this.onReleaseBound);
        bus.off("vfx:backwash", this.onBackwashBound);
        this.scale.off("resize", this.onResizeBound);
      });
      this.syncVisuals();
      this.updateCameraFraming(this.scale.width, this.scale.height);
    }
    buildSchematicLayout() {
      const row1Y = 146;
      const row2Y = 392;
      const col1X = 195;
      const col2X = 570;
      const col3X = 945;
      this.pipeSegments = [
        // Raw intake header entering Stage 1
        { x1: 20, y1: row1Y, x2: col1X - 88, y2: row1Y, stageForColor: "intake" },
        // Stage 1 -> Stage 2
        { x1: col1X + 88, y1: row1Y, x2: col2X - 115, y2: row1Y, stageForColor: "intake" },
        // Stage 2 -> Stage 3
        { x1: col2X + 115, y1: row1Y, x2: col3X - 102, y2: row1Y, stageForColor: "coag" },
        // Mid-channel return conduit: Stage 3 right -> down -> across -> down -> Stage 4 left
        { x1: col3X + 102, y1: row1Y, x2: 1098, y2: row1Y, stageForColor: "filter" },
        { x1: 1098, y1: row1Y, x2: 1098, y2: 268, stageForColor: "filter" },
        { x1: 1098, y1: 268, x2: 42, y2: 268, stageForColor: "filter" },
        { x1: 42, y1: 268, x2: 42, y2: row2Y, stageForColor: "filter" },
        { x1: 42, y1: row2Y, x2: col1X - 115, y2: row2Y, stageForColor: "filter" },
        // Stage 4 -> Stage 5
        { x1: col1X + 115, y1: row2Y, x2: col2X - 115, y2: row2Y, stageForColor: "ph" },
        // Stage 5 -> Stage 6
        { x1: col2X + 115, y1: row2Y, x2: col3X - 106, y2: row2Y, stageForColor: "chlor" },
        // Stage 6 -> Municipal Grid Outfall
        { x1: col3X + 106, y1: row2Y, x2: 1126, y2: row2Y, stageForColor: "release" }
      ];
      this.createStageNode({
        id: "intake",
        num: "01",
        label: "INTAKE & SURGE BUFFER",
        x: col1X,
        y: row1Y,
        spriteKey: "buffer_tank",
        scale: 0.4,
        hitW: 210,
        hitH: 185,
        hasRing: true
      });
      this.createStageNode({
        id: "coagulation",
        num: "02",
        label: "COAGULATION BASIN",
        x: col2X,
        y: row1Y,
        spriteKey: "basin_frame",
        scale: 0.52,
        hitW: 245,
        hitH: 185,
        hasWater: true
      });
      this.createStageNode({
        id: "filtration",
        num: "03",
        label: "MICROFILTRATION RACK",
        x: col3X,
        y: row1Y,
        spriteKey: "filter_rack",
        scale: 0.56,
        hitW: 235,
        hitH: 175
      });
      this.createStageNode({
        id: "ph",
        num: "04",
        label: "pH NEUTRALIZATION",
        x: col1X,
        y: row2Y,
        spriteKey: "basin_frame",
        scale: 0.52,
        hitW: 245,
        hitH: 185,
        hasWater: true
      });
      this.createStageNode({
        id: "chlorination",
        num: "05",
        label: "AERATION & CHLORINATION",
        x: col2X,
        y: row2Y,
        spriteKey: "basin_frame",
        scale: 0.52,
        hitW: 245,
        hitH: 185,
        hasWater: true
      });
      this.createStageNode({
        id: "release",
        num: "06",
        label: "MUNICIPAL GRID VALVE",
        x: col3X,
        y: row2Y,
        spriteKey: "valve_station",
        scale: 0.54,
        hitW: 235,
        hitH: 175
      });
      this.add.text(16, row1Y - 46, "RAW RUNOFF IN \u25BA", {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "12px",
        color: "#f59e0b",
        backgroundColor: "rgba(9, 20, 30, 0.88)",
        padding: { x: 6, y: 3 }
      }).setDepth(6);
      this.add.text(1124, row2Y - 54, "\u25BA MUNICIPAL GRID", {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "12px",
        color: "#34d399",
        backgroundColor: "rgba(9, 20, 30, 0.88)",
        padding: { x: 6, y: 3 }
      }).setOrigin(1, 0).setDepth(6);
    }
    createStageNode(cfg) {
      const container = this.add.container(cfg.x, cfg.y).setDepth(5);
      const selectionBox = this.add.rectangle(0, 0, cfg.hitW, cfg.hitH, 3718648, 0.06).setStrokeStyle(2, 3718648, 0.25);
      container.add(selectionBox);
      const sprite = this.add.image(0, 0, cfg.spriteKey).setScale(cfg.scale);
      container.add(sprite);
      let waterRect;
      if (cfg.hasWater) {
        waterRect = this.add.rectangle(0, 10, 146, 92, 1489112, 0.58).setStrokeStyle(1, 8246268, 0.45);
        container.add(waterRect);
      }
      let ringGfx;
      if (cfg.hasRing) {
        ringGfx = this.add.graphics();
        container.add(ringGfx);
      }
      const plate = this.add.rectangle(0, -cfg.hitH / 2 + 12, cfg.hitW - 10, 24, 595490, 0.92).setStrokeStyle(1, 3718648, 0.45);
      container.add(plate);
      const statusLed = this.add.circle(-cfg.hitW / 2 + 18, -cfg.hitH / 2 + 12, 5, 16096779);
      container.add(statusLed);
      const titleText = this.add.text(-cfg.hitW / 2 + 30, -cfg.hitH / 2 + 12, `${cfg.num} ${cfg.label}`, {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "12px",
        color: "#e6f4fa"
      }).setOrigin(0, 0.5);
      container.add(titleText);
      const metricPlate = this.add.rectangle(0, cfg.hitH / 2 - 13, cfg.hitW - 22, 22, 595490, 0.92).setStrokeStyle(1, 3718648, 0.35);
      container.add(metricPlate);
      const metricText = this.add.text(0, cfg.hitH / 2 - 13, "--", {
        fontFamily: "SpaceMono, monospace",
        fontSize: "11px",
        color: "#bae6fd"
      }).setOrigin(0.5, 0.5);
      container.add(metricText);
      const hitZone = this.add.zone(0, 0, cfg.hitW, cfg.hitH).setInteractive({ useHandCursor: true });
      container.add(hitZone);
      hitZone.on("pointerover", () => {
        if (this.latestState.screen !== "playing") return;
        this.hoveredStage = cfg.id;
        this.syncVisuals();
      });
      hitZone.on("pointerout", () => {
        if (this.hoveredStage === cfg.id) {
          this.hoveredStage = null;
          this.syncVisuals();
        }
      });
      hitZone.on("pointerdown", () => {
        if (this.latestState.screen === "playing") {
          this.sim.selectStage(cfg.id);
        }
      });
      this.stageNodes.set(cfg.id, {
        id: cfg.id,
        num: cfg.num,
        label: cfg.label,
        x: cfg.x,
        y: cfg.y,
        hitW: cfg.hitW,
        hitH: cfg.hitH,
        container,
        sprite,
        waterRect,
        ringGfx,
        statusLed,
        metricText,
        selectionBox
      });
    }
    initParticles() {
      this.particles = [];
      this.pipeSegments.forEach((seg, idx) => {
        const len = import_phaser.default.Math.Distance.Between(seg.x1, seg.y1, seg.x2, seg.y2);
        const count = Math.max(2, Math.round(len / 46));
        for (let i = 0; i < count; i++) {
          this.particles.push({
            t: i / count,
            segIndex: idx,
            speed: 72 / Math.max(40, len)
          });
        }
      });
      this.bubbles = [];
      for (let i = 0; i < 18; i++) {
        this.bubbles.push({
          x: (Math.random() - 0.5) * 126,
          y: (Math.random() - 0.5) * 74,
          r: 2 + Math.random() * 2.5,
          phase: Math.random() * Math.PI * 2,
          speed: 1.8 + Math.random() * 1.6
        });
      }
    }
    drawStaticPipes() {
      this.pipeGfx.clear();
      this.pipeGfx.lineStyle(18, 727590, 0.95);
      for (const seg of this.pipeSegments) {
        this.pipeGfx.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
      }
      this.pipeGfx.lineStyle(14, 2507865, 0.95);
      for (const seg of this.pipeSegments) {
        this.pipeGfx.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
      }
      this.pipeGfx.lineStyle(8, 994109, 0.95);
      for (const seg of this.pipeSegments) {
        this.pipeGfx.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
      }
      this.pipeGfx.fillStyle(3694200, 1);
      const elbows = [
        [1098, 146],
        [1098, 268],
        [42, 268],
        [42, 392]
      ];
      for (const [ex, ey] of elbows) {
        this.pipeGfx.fillCircle(ex, ey, 10);
        this.pipeGfx.fillStyle(994109, 1);
        this.pipeGfx.fillCircle(ex, ey, 5);
        this.pipeGfx.fillStyle(3694200, 1);
      }
    }
    syncVisuals() {
      const s = this.latestState;
      if (!s) return;
      const waterTint = getWaterTintHex(s.water.turbidity, s.water.ph);
      const coagTint = getWaterTintHex(s.water.turbidity, 7);
      const chlorTint = s.compliance.allSafe ? 1096065 : waterTint;
      for (const node of this.stageNodes.values()) {
        const selected = s.selectedStage === node.id;
        const hovered = this.hoveredStage === node.id;
        let ledColor = 16096779;
        let metric = "";
        switch (node.id) {
          case "intake": {
            const danger = s.basinFill > 80 || s.isSurge && !s.diversionOpen;
            ledColor = danger ? 15680580 : s.diversionOpen ? 3718648 : 1096065;
            metric = `LVL ${Math.round(s.basinFill)}% | BUF ${Math.round(s.bufferFill)}%`;
            if (node.ringGfx) {
              node.ringGfx.clear();
              const frac = Math.min(1, s.bufferFill / 100);
              if (frac > 0.01) {
                node.ringGfx.lineStyle(6, s.diversionOpen ? 3718648 : 16096779, 0.9);
                node.ringGfx.beginPath();
                node.ringGfx.arc(
                  0,
                  0,
                  54,
                  -Math.PI / 2,
                  -Math.PI / 2 + Math.PI * 2 * frac,
                  false
                );
                node.ringGfx.strokePath();
              }
            }
            break;
          }
          case "coagulation":
            ledColor = s.compliance.turbidityOk ? 1096065 : s.coag.dosed ? 3718648 : 16096779;
            metric = `TURB ${s.water.turbidity.toFixed(2)} NTU`;
            if (node.waterRect) {
              node.waterRect.setFillStyle(coagTint, 0.62);
            }
            break;
          case "filtration":
            ledColor = s.backwashing ? 3718648 : s.filterFouling >= 75 ? 15680580 : s.filterFouling >= 45 ? 16096779 : 1096065;
            metric = s.backwashing ? `BACKWASH ${Math.round(s.backwashProgress * 100)}%` : `FOULING ${Math.round(s.filterFouling)}%`;
            break;
          case "ph":
            ledColor = s.compliance.phOk ? 1096065 : 16096779;
            metric = `pH ${s.water.ph.toFixed(2)} (${s.compliance.phOk ? "OK" : s.water.ph < 6.5 ? "ACID" : "BASE"})`;
            if (node.waterRect) {
              node.waterRect.setFillStyle(waterTint, 0.62);
            }
            break;
          case "chlorination":
            ledColor = s.compliance.doOk && s.compliance.chlorineOk ? 1096065 : 16096779;
            metric = `DO ${s.water.dissolvedOxygen.toFixed(1)} | Cl\u2082 ${s.water.chlorine.toFixed(2)}`;
            if (node.waterRect) {
              node.waterRect.setFillStyle(chlorTint, 0.56);
            }
            break;
          case "release":
            ledColor = s.compliance.allSafe ? 1096065 : 6583435;
            metric = s.compliance.allSafe ? "READY TO RELEASE" : "AWAITING SPECS";
            break;
        }
        node.statusLed.setFillStyle(ledColor);
        node.metricText.setText(metric);
        node.metricText.setColor(ledColor === 1096065 ? "#6ee7b7" : ledColor === 15680580 ? "#fca5a5" : "#bae6fd");
        if (selected) {
          node.selectionBox.setStrokeStyle(3, 3718648, 1).setFillStyle(3718648, 0.14);
        } else if (hovered) {
          node.selectionBox.setStrokeStyle(2, 8246268, 0.8).setFillStyle(3718648, 0.08);
        } else if (node.id === "release" && s.compliance.allSafe) {
          node.selectionBox.setStrokeStyle(2.5, 1096065, 0.9).setFillStyle(1096065, 0.12);
        } else {
          node.selectionBox.setStrokeStyle(1.5, 3718648, 0.22).setFillStyle(3718648, 0.02);
        }
      }
    }
    spawnDoseRipple(stage, colorHex) {
      const node = this.stageNodes.get(stage);
      if (!node) return;
      const ring = this.add.circle(node.x, node.y, 18, colorHex, 0.25).setStrokeStyle(3, colorHex, 0.95).setDepth(18);
      this.tweens.add({
        targets: ring,
        scale: 4.5,
        alpha: 0,
        duration: 620,
        ease: "Cubic.easeOut",
        onComplete: () => ring.destroy()
      });
    }
    spawnReleaseBurst(success) {
      const node = this.stageNodes.get("release");
      if (!node) return;
      const color = success ? 1096065 : 15680580;
      for (let i = 0; i < 2; i++) {
        const ring = this.add.circle(node.x, node.y, 24, color, 0.18).setStrokeStyle(4, color, 0.95).setDepth(18);
        this.tweens.add({
          targets: ring,
          scale: 4.2 + i * 1.4,
          alpha: 0,
          delay: i * 110,
          duration: 700,
          ease: "Quad.easeOut",
          onComplete: () => ring.destroy()
        });
      }
    }
    updateCameraFraming(viewW, viewH) {
      const cam = this.cameras?.main;
      if (!cam || viewW <= 0 || viewH <= 0) return;
      const topSafe = viewH < 460 ? 52 : 68;
      const bottomSafe = viewH < 460 ? 68 : 96;
      const panelOpen = this.latestState?.selectedStage !== null && viewW >= 880;
      const rightSafe = panelOpen ? 404 : 18;
      const leftSafe = 18;
      const availW = Math.max(260, viewW - leftSafe - rightSafe);
      const availH = Math.max(180, viewH - topSafe - bottomSafe);
      const zoom = Math.min(availW / WORLD_W, availH / WORLD_H, 1.35);
      cam.setZoom(zoom);
      const centerOffsetX = (rightSafe - leftSafe) / (2 * zoom);
      const centerOffsetY = (bottomSafe - topSafe) / (2 * zoom);
      cam.centerOn(WORLD_W / 2 + centerOffsetX, WORLD_H / 2 + centerOffsetY);
    }
    update(_time, delta) {
      const dt = Math.min(0.1, delta / 1e3);
      this.pulseTime += dt;
      this.sim.step(dt);
      const s = this.latestState;
      const flowSpeedMult = s?.paused ? 0 : s?.isSurge ? 1.85 : 1;
      this.flowGfx.clear();
      for (const p of this.particles) {
        p.t = (p.t + p.speed * dt * flowSpeedMult) % 1;
        const seg = this.pipeSegments[p.segIndex];
        const px = import_phaser.default.Math.Linear(seg.x1, seg.x2, p.t);
        const py = import_phaser.default.Math.Linear(seg.y1, seg.y2, p.t);
        let color = 3718648;
        if (seg.stageForColor === "intake") {
          color = 14251782;
        } else if (seg.stageForColor === "coag") {
          color = s.water.turbidity > 5 ? 11817737 : 3718648;
        } else if (seg.stageForColor === "release") {
          color = s.compliance.allSafe ? 1096065 : 3718648;
        } else {
          color = getWaterTintHex(s.water.turbidity, s.water.ph);
        }
        this.flowGfx.fillStyle(color, 0.92);
        this.flowGfx.fillCircle(px, py, 3.6);
      }
      this.fxGfx.clear();
      if (s?.aerationOn) {
        const chlorNode = this.stageNodes.get("chlorination");
        if (chlorNode) {
          this.fxGfx.lineStyle(1.5, 14742270, 0.85);
          for (const b of this.bubbles) {
            const r = b.r * (0.7 + 0.5 * Math.sin(this.pulseTime * b.speed * 3 + b.phase));
            this.fxGfx.strokeCircle(chlorNode.x + b.x, chlorNode.y + 10 + b.y, r);
          }
        }
      }
      if (s?.backwashing) {
        const fNode = this.stageNodes.get("filtration");
        if (fNode) {
          const alpha = 0.25 + 0.2 * Math.sin(this.pulseTime * 16);
          this.fxGfx.fillStyle(3718648, alpha);
          this.fxGfx.fillRoundedRect(fNode.x - 95, fNode.y - 44, 190, 88, 10);
        }
      }
      if (s?.screen === "playing" && s.selectedStage === null) {
        const target = this.getRecommendedStage(s);
        const node = target ? this.stageNodes.get(target) : void 0;
        if (node) {
          const pulse = 0.45 + 0.45 * Math.sin(this.pulseTime * 5.2);
          const col = target === "release" ? 1096065 : target === "intake" ? 15680580 : 3718648;
          this.fxGfx.lineStyle(3, col, pulse);
          this.fxGfx.strokeRoundedRect(
            node.x - node.hitW / 2 - 4,
            node.y - node.hitH / 2 - 4,
            node.hitW + 8,
            node.hitH + 8,
            6
          );
        }
      }
    }
    getRecommendedStage(s) {
      if (s.isSurge && !s.diversionOpen && s.basinFill > 42 && s.bufferFill < 95) return "intake";
      if (s.filterFouling >= 75 && !s.backwashing) return "filtration";
      if (!s.compliance.turbidityOk) return "coagulation";
      if (!s.compliance.phOk) return "ph";
      if (!s.compliance.doOk || !s.compliance.chlorineOk) return "chlorination";
      return "release";
    }
  };

  // src/simulation.ts
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    bestFunding: 0,
    bestTreatedKL: 0,
    bestWave: 1
  };
  var PlantSimulation = class {
    screen = "title";
    paused = false;
    wave = generateWaveConfig(1);
    water = { ...this.wave.initialWater };
    funding = 0;
    waterTreatedKL = 0;
    streak = 0;
    bestStreak = 0;
    permits = 3;
    maxPermits = 3;
    basinFill = 22;
    // 0..100
    bufferFill = 0;
    // 0..100
    diversionOpen = false;
    drainingBuffer = false;
    filterFouling = 14;
    // 0..100
    backwashing = false;
    backwashTimer = 0;
    backwashDuration = 2.2;
    aerationOn = false;
    selectedStage = null;
    gameOverReason = "";
    bestFunding = 0;
    bestTreatedKL = 0;
    bestWave = 1;
    overflowWarned = false;
    foulingWarned = false;
    unregisterAutoSave = null;
    constructor() {
      this.hydrateSave();
    }
    async hydrateSave() {
      const raw = await loadState("clearwater_bests", DEFAULT_SAVE);
      if (raw && typeof raw === "object") {
        this.bestFunding = Number.isFinite(raw.bestFunding) ? raw.bestFunding : 0;
        this.bestTreatedKL = Number.isFinite(raw.bestTreatedKL) ? raw.bestTreatedKL : 0;
        this.bestWave = Number.isFinite(raw.bestWave) ? raw.bestWave : 1;
        this.emitState();
      }
      this.unregisterAutoSave = registerAutoSave(
        () => ({
          clearwater_bests: {
            schemaVersion: 1,
            bestFunding: Math.max(this.bestFunding, this.funding),
            bestTreatedKL: Math.max(this.bestTreatedKL, this.waterTreatedKL),
            bestWave: Math.max(this.bestWave, this.wave.waveNumber)
          }
        }),
        { intervalMs: 12e3 }
      );
    }
    persistBests() {
      this.bestFunding = Math.max(this.bestFunding, this.funding);
      this.bestTreatedKL = Math.max(this.bestTreatedKL, this.waterTreatedKL);
      this.bestWave = Math.max(this.bestWave, this.wave.waveNumber);
      void saveState("clearwater_bests", {
        schemaVersion: 1,
        bestFunding: this.bestFunding,
        bestTreatedKL: this.bestTreatedKL,
        bestWave: this.bestWave
      });
    }
    startNewShift() {
      this.screen = "playing";
      this.paused = false;
      this.funding = 0;
      this.waterTreatedKL = 0;
      this.streak = 0;
      this.bestStreak = 0;
      this.permits = this.maxPermits;
      this.bufferFill = 0;
      this.diversionOpen = false;
      this.drainingBuffer = false;
      this.filterFouling = 12;
      this.backwashing = false;
      this.backwashTimer = 0;
      this.aerationOn = false;
      this.selectedStage = null;
      this.gameOverReason = "";
      this.loadWave(1);
      bus.emit("sfx", "ui_click");
      this.emitState();
    }
    loadWave(waveNumber) {
      this.wave = generateWaveConfig(waveNumber);
      this.water = { ...this.wave.initialWater };
      this.basinFill = 24;
      this.overflowWarned = false;
      this.foulingWarned = false;
      this.diversionOpen = false;
      this.drainingBuffer = false;
      if (this.wave.isSurge) {
        bus.emit("sfx", "alert_chime");
        bus.emit("toast", {
          text: `STORM SURGE: ${this.wave.name}! Open Buffer Diversion!`,
          tone: "warn"
        });
      } else if (waveNumber > 1) {
        bus.emit("toast", {
          text: `Wave ${waveNumber}: ${this.wave.name}`,
          tone: "info"
        });
      }
    }
    setPaused(paused) {
      if (this.screen !== "playing") return;
      this.paused = paused;
      bus.emit("sfx", "ui_click");
      this.emitState();
    }
    togglePaused() {
      this.setPaused(!this.paused);
    }
    selectStage(stage) {
      if (this.screen !== "playing" && stage !== null) return;
      this.selectedStage = stage;
      bus.emit("stage:selected", stage);
      if (stage !== null) {
        bus.emit("sfx", "ui_click");
      }
      this.emitState();
    }
    toggleDiversion() {
      if (this.screen !== "playing") return;
      this.diversionOpen = !this.diversionOpen;
      if (this.diversionOpen) {
        this.drainingBuffer = false;
      }
      bus.emit("sfx", "valve_toggle");
      bus.emit("toast", {
        text: this.diversionOpen ? "Surge Diversion OPEN \u2014 routing excess to Buffer Tank" : "Surge Diversion CLOSED \u2014 direct intake flow",
        tone: "info"
      });
      this.emitState();
    }
    toggleDrainBuffer() {
      if (this.screen !== "playing") return;
      if (this.bufferFill <= 1) return;
      this.drainingBuffer = !this.drainingBuffer;
      if (this.drainingBuffer) {
        this.diversionOpen = false;
      }
      bus.emit("sfx", "valve_toggle");
      this.emitState();
    }
    applyCoagulationDose(volumeL) {
      if (this.screen !== "playing") return;
      const coag = this.wave.coag;
      const safeVol = Math.max(0, round2(volumeL));
      const accuracy = computeDoseAccuracy(safeVol, coag.exactVolumeL);
      coag.dosed = true;
      coag.lastAccuracy = accuracy;
      coag.lastDoseL = safeVol;
      const relDiff = (safeVol - coag.exactVolumeL) / coag.exactVolumeL;
      let reductionFactor = 0.35;
      let tone = "warn";
      let msg = "";
      if (Math.abs(relDiff) <= 0.06) {
        reductionFactor = 0.89;
        tone = "ok";
        msg = `Optimal Alum dose (${safeVol} L)! Flocculation settling turbidity.`;
      } else if (Math.abs(relDiff) <= 0.18) {
        reductionFactor = 0.72;
        tone = "info";
        msg = `Close Alum dose (${safeVol} L, exact ${coag.exactVolumeL} L). Partial settling.`;
      } else if (relDiff > 0.18) {
        reductionFactor = 0.58;
        this.water.ph = round2(Math.max(3.5, this.water.ph - 0.45));
        tone = "warn";
        msg = `Over-dosed Alum (${safeVol} L > ${coag.exactVolumeL} L)! Mild pH drop.`;
      } else {
        reductionFactor = 0.32;
        tone = "warn";
        msg = `Under-dosed Alum (${safeVol} L < ${coag.exactVolumeL} L). Re-calculate M\u2081V\u2081 = M\u2082V\u2082!`;
      }
      const baseTurb = Math.max(this.water.turbidity, this.wave.initialWater.turbidity * 0.5);
      const nextTurb = Math.max(0.65, round2(baseTurb * (1 - reductionFactor)));
      this.water.turbidity = Math.min(this.water.turbidity, nextTurb);
      bus.emit("sfx", "dose_apply");
      bus.emit("vfx:dose", "coagulation", 3718648);
      bus.emit("toast", { text: msg, tone });
      this.emitState();
    }
    startBackwash() {
      if (this.screen !== "playing" || this.backwashing) return;
      this.backwashing = true;
      this.backwashTimer = 0;
      this.foulingWarned = false;
      bus.emit("sfx", "backwash");
      bus.emit("vfx:backwash");
      bus.emit("toast", { text: "Hollow-Fiber Backwash cycle initiated...", tone: "info" });
      this.emitState();
    }
    addTitrationDrops(drops) {
      if (this.screen !== "playing") return;
      const phTask = this.wave.ph;
      phTask.currentDrops = Math.min(18, phTask.currentDrops + drops);
      bus.emit("sfx", "drop_pipette");
      if (Math.abs(phTask.currentDrops - phTask.targetDrops) <= 1) {
        if (!phTask.titrationDone) {
          phTask.titrationDone = true;
          bus.emit("toast", {
            text: `Endpoint reached at ${phTask.currentDrops} drops! Sample M\u2082 = ${phTask.sampleMolarity} M revealed.`,
            tone: "ok"
          });
        }
      } else if (phTask.currentDrops > phTask.targetDrops + 1) {
        bus.emit("toast", {
          text: "Titration overshot endpoint! Reset sample flask to retry.",
          tone: "warn"
        });
      }
      this.emitState();
    }
    resetTitration() {
      if (this.screen !== "playing") return;
      this.wave.ph.currentDrops = 0;
      bus.emit("sfx", "ui_click");
      this.emitState();
    }
    applyPhDose(volumeL) {
      if (this.screen !== "playing") return;
      const phTask = this.wave.ph;
      const safeVol = Math.max(0, round2(volumeL));
      const accuracy = computeDoseAccuracy(safeVol, phTask.exactVolumeL);
      phTask.dosed = true;
      phTask.lastAccuracy = accuracy;
      const ratio = safeVol / phTask.exactVolumeL;
      const startPh = this.wave.initialWater.ph;
      const targetPh = 7.2;
      const newPh = round2(Math.min(13.2, Math.max(1.8, startPh + (targetPh - startPh) * ratio)));
      this.water.ph = newPh;
      const ok = newPh >= SAFE_LIMITS.PH_MIN && newPh <= SAFE_LIMITS.PH_MAX;
      bus.emit("sfx", "dose_apply");
      bus.emit("vfx:dose", "ph", ok ? 1096065 : 16096779);
      bus.emit("toast", {
        text: ok ? `Basin neutralized to pH ${newPh.toFixed(2)} (SAFE)!` : `pH shifted to ${newPh.toFixed(2)} \u2014 outside 6.5\u20138.5. Adjust V\u2081!`,
        tone: ok ? "ok" : "warn"
      });
      this.emitState();
    }
    toggleAeration() {
      if (this.screen !== "playing") return;
      this.aerationOn = !this.aerationOn;
      bus.emit("sfx", "valve_toggle");
      this.emitState();
    }
    applyChlorineDose(volumeL) {
      if (this.screen !== "playing") return;
      const chlor = this.wave.chlor;
      const safeVol = Math.max(0, round2(volumeL));
      const accuracy = computeDoseAccuracy(safeVol, chlor.exactVolumeL);
      chlor.dosed = true;
      chlor.lastAccuracy = accuracy;
      const residual = round2(chlor.stockConcMgL * safeVol / chlor.basinVolumeL);
      this.water.chlorine = Math.min(6, Math.max(0, residual));
      const ok = this.water.chlorine >= SAFE_LIMITS.CL_MIN && this.water.chlorine <= SAFE_LIMITS.CL_MAX;
      bus.emit("sfx", "dose_apply");
      bus.emit("vfx:dose", "chlorination", ok ? 3718648 : 15680580);
      bus.emit("toast", {
        text: ok ? `Chlorine residual at ${this.water.chlorine.toFixed(2)} mg/L (SAFE)!` : `Chlorine at ${this.water.chlorine.toFixed(2)} mg/L \u2014 target 0.5\u20132.0 mg/L!`,
        tone: ok ? "ok" : "warn"
      });
      this.emitState();
    }
    releaseToGrid() {
      if (this.screen !== "playing") return;
      const comp = evaluateCompliance(this.water);
      if (comp.allSafe) {
        this.streak += 1;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const accuracyAvg = (this.wave.coag.lastAccuracy + this.wave.ph.lastAccuracy + this.wave.chlor.lastAccuracy) / 3;
        const baseReward = 1200 + this.wave.waveNumber * 250;
        const accuracyBonus = Math.round(accuracyAvg * 450);
        const streakMult = 1 + Math.min(1.5, (this.streak - 1) * 0.15);
        const totalReward = Math.round((baseReward + accuracyBonus) * streakMult);
        this.funding += totalReward;
        this.waterTreatedKL += this.wave.volumeKL;
        this.persistBests();
        bus.emit("sfx", "release_success");
        bus.emit("vfx:release", true);
        bus.emit("toast", {
          text: `RELEASE APPROVED! +$${totalReward.toLocaleString()} (+${this.wave.volumeKL} kL)`,
          tone: "ok"
        });
        this.selectedStage = null;
        bus.emit("stage:selected", null);
        this.loadWave(this.wave.waveNumber + 1);
        this.emitState();
      } else {
        this.streak = 0;
        this.funding = Math.max(0, this.funding - 600);
        this.permits = Math.max(0, this.permits - 1);
        bus.emit("sfx", "compliance_fail");
        bus.emit("vfx:release", false);
        const failures = [];
        if (!comp.turbidityOk) failures.push("Turbidity");
        if (!comp.phOk) failures.push("pH");
        if (!comp.doOk) failures.push("DO");
        if (!comp.chlorineOk) failures.push("Cl\u2082");
        bus.emit("toast", {
          text: `COMPLIANCE VIOLATION (${failures.join(", ")})! -$600 & -1 Permit`,
          tone: "bad"
        });
        if (this.permits <= 0) {
          this.triggerGameOver(
            `Compliance permits exhausted after releasing out-of-spec water (${failures.join(", ")}).`
          );
        } else {
          this.emitState();
        }
      }
    }
    triggerGameOver(reason) {
      this.screen = "gameover";
      this.gameOverReason = reason;
      this.selectedStage = null;
      this.persistBests();
      bus.emit("stage:selected", null);
      this.emitState();
    }
    step(rawDt) {
      if (this.screen !== "playing" || this.paused) return;
      const timeScale = this.selectedStage !== null ? 0.35 : 1;
      const dt = Math.min(0.25, Math.max(0, rawDt)) * timeScale;
      if (dt <= 0) return;
      const inflow = this.wave.inflowRate * dt;
      if (this.diversionOpen && this.bufferFill < 100) {
        const diverted = inflow * 0.78;
        this.bufferFill = Math.min(100, this.bufferFill + diverted * 1.15);
        this.basinFill = Math.min(100, this.basinFill + (inflow - diverted));
      } else {
        this.basinFill = Math.min(100, this.basinFill + inflow);
      }
      if (this.drainingBuffer && this.bufferFill > 0) {
        const drained = Math.min(this.bufferFill, 6 * dt);
        this.bufferFill = Math.max(0, this.bufferFill - drained);
        this.basinFill = Math.min(96, this.basinFill + drained * 0.35);
        if (this.bufferFill <= 0.1) {
          this.drainingBuffer = false;
        }
      }
      if (this.basinFill >= 82 && !this.overflowWarned) {
        this.overflowWarned = true;
        bus.emit("sfx", "alert_chime");
        bus.emit("toast", {
          text: "BASIN LEVEL CRITICAL (>82%)! Divert to Buffer or release batch!",
          tone: "warn"
        });
      }
      if (this.basinFill >= 100) {
        this.basinFill = 58;
        this.overflowWarned = false;
        this.streak = 0;
        this.permits = Math.max(0, this.permits - 1);
        bus.emit("sfx", "compliance_fail");
        bus.emit("toast", {
          text: "BASIN OVERFLOW! Emergency bypass triggered (-1 Permit)",
          tone: "bad"
        });
        if (this.permits <= 0) {
          this.triggerGameOver("Catastrophic storm runoff overflow exhausted plant permits.");
          return;
        }
      }
      if (this.backwashing) {
        this.backwashTimer += rawDt;
        this.filterFouling = Math.max(
          0,
          this.filterFouling * (1 - rawDt * 1.4)
        );
        if (this.backwashTimer >= this.backwashDuration) {
          this.backwashing = false;
          this.backwashTimer = 0;
          this.filterFouling = 0;
          bus.emit("toast", {
            text: "Microfiltration cartridges clean (0% fouling)!",
            tone: "ok"
          });
        }
      } else {
        const foulingRate = (this.water.turbidity > 5 ? 2.4 : 0.7) * (this.wave.isSurge ? 1.5 : 1);
        this.filterFouling = Math.min(100, this.filterFouling + foulingRate * dt);
        if (this.filterFouling >= 75 && !this.foulingWarned) {
          this.foulingWarned = true;
          bus.emit("sfx", "alert_chime");
          bus.emit("toast", {
            text: "Microfiltration membranes fouled (>75%)! Run Backwash.",
            tone: "warn"
          });
        }
        if (this.filterFouling < 75 && this.water.turbidity < 4.8 && this.water.turbidity > 0.48) {
          const polishRate = this.filterFouling < 40 ? 1.45 : 0.75;
          this.water.turbidity = round2(
            Math.max(0.48, this.water.turbidity - polishRate * dt)
          );
        }
      }
      if (this.aerationOn && this.water.dissolvedOxygen < 8.6) {
        this.water.dissolvedOxygen = round2(
          Math.min(8.6, this.water.dissolvedOxygen + 0.95 * rawDt)
        );
      }
      this.emitState();
    }
    computeObjective() {
      const comp = evaluateCompliance(this.water);
      if (this.wave.isSurge && !this.diversionOpen && this.basinFill > 42 && this.bufferFill < 95) {
        return "SURGE: Click Stage 1 (Intake) to open Buffer Diversion Valve!";
      }
      if (this.filterFouling >= 75 && !this.backwashing) {
        return "FILTER CLOGGED: Click Stage 3 (Microfiltration) to run Backwash!";
      }
      if (!comp.turbidityOk) {
        if (!this.wave.coag.dosed || this.water.turbidity >= 4.8) {
          return "Step 1: Click Stage 2 (Coagulation) & calculate Alum V\u2081";
        }
        return "Microfiltration polishing turbidity below 1.0 NTU...";
      }
      if (!comp.phOk) {
        return "Step 2: Click Stage 4 (pH Basin) to run Titration & Neutralize";
      }
      if (!comp.doOk || !comp.chlorineOk) {
        return "Step 3: Click Stage 5 (Chlorination) for Aeration & Cl\u2082 dose";
      }
      return "ALL SPECS GREEN! Click Stage 6 (Grid Valve) to release clean water!";
    }
    getSnapshot() {
      const compliance = evaluateCompliance(this.water);
      return {
        screen: this.screen,
        paused: this.paused,
        waveNumber: this.wave.waveNumber,
        waveName: this.wave.name,
        isSurge: this.wave.isSurge,
        funding: this.funding,
        score: this.funding,
        waterTreatedKL: this.waterTreatedKL,
        streak: this.streak,
        bestStreak: this.bestStreak,
        permits: this.permits,
        maxPermits: this.maxPermits,
        basinFill: round2(this.basinFill),
        bufferFill: round2(this.bufferFill),
        diversionOpen: this.diversionOpen,
        drainingBuffer: this.drainingBuffer,
        filterFouling: round2(this.filterFouling),
        backwashing: this.backwashing,
        backwashProgress: this.backwashing ? Math.min(1, this.backwashTimer / this.backwashDuration) : 0,
        aerationOn: this.aerationOn,
        selectedStage: this.selectedStage,
        water: { ...this.water },
        compliance,
        coag: { ...this.wave.coag },
        ph: { ...this.wave.ph },
        chlor: { ...this.wave.chlor },
        objectiveText: this.computeObjective(),
        gameOverReason: this.gameOverReason,
        bestFunding: this.bestFunding,
        bestTreatedKL: this.bestTreatedKL,
        player: {
          selectedStage: this.selectedStage,
          diversionOpen: this.diversionOpen,
          aerationOn: this.aerationOn
        },
        lives: this.permits
      };
    }
    emitState() {
      bus.emit("state:changed", this.getSnapshot());
    }
    dispose() {
      this.unregisterAutoSave?.();
    }
  };

  // src/ui/HudController.ts
  var HudController = class {
    sim;
    audio;
    latestState;
    renderedStage = null;
    renderedWave = 0;
    // Per-stage keypad draft values
    inputDrafts = {
      coagulation: "10",
      ph: "10",
      chlorination: "6"
    };
    // DOM references
    hudTop = document.getElementById("hud-top");
    hudBottom = document.getElementById("hud-bottom");
    surgeBanner = document.getElementById("surge-banner");
    labPanel = document.getElementById("lab-panel");
    labStageTag = document.getElementById("lab-stage-tag");
    labTitle = document.getElementById("lab-title");
    labBody = document.getElementById("lab-body");
    titleOverlay = document.getElementById("title-overlay");
    helpOverlay = document.getElementById("help-overlay");
    gameoverOverlay = document.getElementById("gameover-overlay");
    toastContainer = document.getElementById("toast-container");
    constructor(sim, audio) {
      this.sim = sim;
      this.audio = audio;
      this.latestState = sim.getSnapshot();
      this.bindStaticControls();
      bus.on("state:changed", (snap) => {
        this.latestState = snap;
        this.render(snap);
      });
      bus.on("toast", ({ text, tone }) => {
        this.showToast(text, tone);
      });
      this.render(this.latestState);
    }
    bindStaticControls() {
      const startBtn = document.getElementById("btn-start");
      const restartBtn = document.getElementById("btn-restart");
      const pauseBtn = document.getElementById("btn-pause");
      const muteBtn = document.getElementById("btn-mute");
      const helpBtn = document.getElementById("btn-help");
      const helpClose = document.getElementById("btn-help-close");
      const helpOk = document.getElementById("btn-help-ok");
      const labClose = document.getElementById("btn-lab-close");
      const quickRelease = document.getElementById("btn-quick-release");
      startBtn.addEventListener("click", () => {
        void this.audio.initOnGesture();
        this.sim.startNewShift();
      });
      restartBtn.addEventListener("click", () => {
        void this.audio.initOnGesture();
        this.sim.startNewShift();
      });
      pauseBtn.addEventListener("click", () => {
        void this.audio.initOnGesture();
        this.sim.togglePaused();
      });
      muteBtn.addEventListener("click", () => {
        void this.audio.initOnGesture();
        const muted = this.audio.toggleMute();
        document.getElementById("btn-mute-label").textContent = muted ? "MUTED" : "SFX ON";
        muteBtn.classList.toggle("active", muted);
      });
      const openHelp = () => {
        void this.audio.initOnGesture();
        this.helpOverlay.classList.remove("hidden");
        this.sim.setPaused(true);
      };
      const closeHelp = () => {
        this.helpOverlay.classList.add("hidden");
        this.sim.setPaused(false);
      };
      helpBtn.addEventListener("click", openHelp);
      helpClose.addEventListener("click", closeHelp);
      helpOk.addEventListener("click", closeHelp);
      labClose.addEventListener("click", () => {
        this.sim.selectStage(null);
      });
      quickRelease.addEventListener("click", () => {
        void this.audio.initOnGesture();
        if (this.latestState.compliance.allSafe) {
          this.sim.releaseToGrid();
        } else {
          this.sim.selectStage("release");
        }
      });
      document.querySelectorAll(".sensor-card[data-stage]").forEach((card) => {
        card.addEventListener("click", () => {
          void this.audio.initOnGesture();
          const st = card.dataset.stage;
          if (st) this.sim.selectStage(st);
        });
      });
      window.addEventListener("keydown", (ev) => {
        if (this.latestState.screen === "title" && (ev.key === "Enter" || ev.key === " ")) {
          ev.preventDefault();
          void this.audio.initOnGesture();
          this.sim.startNewShift();
          return;
        }
        if (this.latestState.screen !== "playing") return;
        if (ev.key === "Escape") {
          if (!this.helpOverlay.classList.contains("hidden")) {
            closeHelp();
          } else {
            this.sim.selectStage(null);
          }
        } else if (ev.key === "p" || ev.key === "P") {
          this.sim.togglePaused();
        } else if (ev.key >= "1" && ev.key <= "6") {
          const stages = [
            "intake",
            "coagulation",
            "filtration",
            "ph",
            "chlorination",
            "release"
          ];
          this.sim.selectStage(stages[Number(ev.key) - 1]);
        }
      });
    }
    render(s) {
      this.titleOverlay.classList.toggle("hidden", s.screen !== "title");
      this.gameoverOverlay.classList.toggle("hidden", s.screen !== "gameover");
      this.hudTop.classList.toggle("hidden", s.screen !== "playing");
      this.hudBottom.classList.toggle("hidden", s.screen !== "playing");
      if (s.screen === "title") {
        document.getElementById("title-best").textContent = `BEST FUNDING: $${s.bestFunding.toLocaleString()} // BEST VOLUME: ${s.bestTreatedKL} kL`;
        this.labPanel.classList.add("hidden");
        this.surgeBanner.classList.add("hidden");
        return;
      }
      if (s.screen === "gameover") {
        document.getElementById("gameover-reason").textContent = s.gameOverReason;
        document.getElementById("go-funding").textContent = `$${s.funding.toLocaleString()}`;
        document.getElementById("go-treated").textContent = `${s.waterTreatedKL} kL`;
        document.getElementById("go-waves").textContent = `${Math.max(0, s.waveNumber - 1)}`;
        document.getElementById("go-streak").textContent = `${s.bestStreak}\xD7`;
        this.labPanel.classList.add("hidden");
        this.surgeBanner.classList.add("hidden");
        return;
      }
      if (this.renderedWave !== s.waveNumber) {
        this.renderedWave = s.waveNumber;
        this.inputDrafts.coagulation = "0";
        this.inputDrafts.ph = "0";
        this.inputDrafts.chlorination = "0";
      }
      document.getElementById("hud-funding").textContent = `$${s.funding.toLocaleString()}`;
      document.getElementById("hud-treated").textContent = `${s.waterTreatedKL} kL`;
      document.getElementById("hud-wave").textContent = `${s.waveNumber}`;
      document.getElementById("hud-streak").textContent = `${s.streak}\xD7`;
      document.getElementById("hud-permits").textContent = "\u25CF".repeat(s.permits) + "\u25CB".repeat(Math.max(0, s.maxPermits - s.permits));
      document.getElementById("hud-objective-text").textContent = s.objectiveText;
      const pauseBtn = document.getElementById("btn-pause");
      document.getElementById("btn-pause-label").textContent = s.paused ? "RESUME" : "PAUSE";
      pauseBtn.classList.toggle("active", s.paused);
      const showSurge = s.isSurge && !s.diversionOpen && s.bufferFill < 95;
      this.surgeBanner.classList.toggle("hidden", !showSurge);
      this.updateSensorGauges(s);
      if (s.selectedStage === null) {
        this.labPanel.classList.add("hidden");
        this.renderedStage = null;
      } else {
        this.labPanel.classList.remove("hidden");
        if (this.renderedStage !== s.selectedStage) {
          this.renderedStage = s.selectedStage;
          this.mountLabStage(s);
        } else {
          this.updateLiveLabFields(s);
        }
      }
    }
    updateSensorGauges(s) {
      const c = s.compliance;
      const w = s.water;
      const turbVal = document.getElementById("gauge-turb-val");
      const turbStatus = document.getElementById("gauge-turb-status");
      const turbFill = document.getElementById("gauge-turb-fill");
      turbVal.textContent = `${w.turbidity.toFixed(2)} NTU`;
      turbStatus.textContent = c.turbidityOk ? "SAFE" : "HIGH";
      turbStatus.className = `status-tag ${c.turbidityOk ? "tag-ok" : "tag-warn"}`;
      turbFill.style.width = `${Math.min(100, w.turbidity / 25 * 100)}%`;
      turbFill.style.backgroundColor = c.turbidityOk ? "#10b981" : "#f59e0b";
      turbVal.closest(".sensor-card").classList.toggle("spec-ok", c.turbidityOk);
      turbVal.closest(".sensor-card").classList.toggle("spec-bad", !c.turbidityOk);
      const phVal = document.getElementById("gauge-ph-val");
      const phStatus = document.getElementById("gauge-ph-status");
      const phMarker = document.getElementById("gauge-ph-marker");
      phVal.textContent = `${w.ph.toFixed(2)} pH`;
      phStatus.textContent = c.phOk ? "SAFE" : w.ph < 6.5 ? "ACID" : "BASE";
      phStatus.className = `status-tag ${c.phOk ? "tag-ok" : "tag-warn"}`;
      phMarker.style.left = `${Math.min(98, Math.max(2, w.ph / 14 * 100))}%`;
      phVal.closest(".sensor-card").classList.toggle("spec-ok", c.phOk);
      phVal.closest(".sensor-card").classList.toggle("spec-bad", !c.phOk);
      const doVal = document.getElementById("gauge-do-val");
      const doStatus = document.getElementById("gauge-do-status");
      const doFill = document.getElementById("gauge-do-fill");
      doVal.textContent = `${w.dissolvedOxygen.toFixed(1)} mg/L`;
      doStatus.textContent = c.doOk ? "SAFE" : "LOW";
      doStatus.className = `status-tag ${c.doOk ? "tag-ok" : "tag-warn"}`;
      doFill.style.width = `${Math.min(100, w.dissolvedOxygen / 10 * 100)}%`;
      doFill.style.backgroundColor = c.doOk ? "#10b981" : "#38bdf8";
      doVal.closest(".sensor-card").classList.toggle("spec-ok", c.doOk);
      doVal.closest(".sensor-card").classList.toggle("spec-bad", !c.doOk);
      const clVal = document.getElementById("gauge-cl-val");
      const clStatus = document.getElementById("gauge-cl-status");
      const clFill = document.getElementById("gauge-cl-fill");
      clVal.textContent = `${w.chlorine.toFixed(2)} mg/L`;
      clStatus.textContent = c.chlorineOk ? "SAFE" : w.chlorine < 0.5 ? "LOW" : "HIGH";
      clStatus.className = `status-tag ${c.chlorineOk ? "tag-ok" : w.chlorine > 2 ? "tag-bad" : "tag-warn"}`;
      clFill.style.width = `${Math.min(100, w.chlorine / 3 * 100)}%`;
      clFill.style.backgroundColor = c.chlorineOk ? "#10b981" : w.chlorine > 2 ? "#ef4444" : "#f59e0b";
      clVal.closest(".sensor-card").classList.toggle("spec-ok", c.chlorineOk);
      clVal.closest(".sensor-card").classList.toggle("spec-bad", !c.chlorineOk);
      const releaseBtn = document.getElementById("btn-quick-release");
      const releaseSub = document.getElementById("btn-quick-release-sub");
      releaseBtn.classList.toggle("ready", c.allSafe);
      releaseSub.textContent = c.allSafe ? "RELEASE NOW" : "TREAT FIRST";
    }
    mountLabStage(s) {
      const stage = s.selectedStage;
      if (!stage) return;
      const meta = {
        intake: ["STAGE 01 // FLOW CONTROL", "Intake & Surge Buffer"],
        coagulation: ["STAGE 02 // M\u2081V\u2081 = M\u2082V\u2082", "Coagulation Basin"],
        filtration: ["STAGE 03 // HOLLOW-FIBER", "Microfiltration Rack"],
        ph: ["STAGE 04 // TITRATION", "pH Neutralization"],
        chlorination: ["STAGE 05 // DISINFECTION", "Aeration & Chlorination"],
        release: ["STAGE 06 // COMPLIANCE", "Municipal Grid Valve"]
      };
      this.labStageTag.textContent = meta[stage][0];
      this.labTitle.textContent = meta[stage][1];
      if (stage === "intake") {
        this.labBody.innerHTML = `
        <div class="lab-card">
          <div class="lab-card-title">INCOMING RUNOFF: ${s.waveName.toUpperCase()}</div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">MAIN BASIN LEVEL</span><span id="live-basin-fill" class="kv-v">${Math.round(s.basinFill)}%</span></div>
            <div class="kv-item"><span class="kv-k">BUFFER TANK</span><span id="live-buffer-fill" class="kv-v">${Math.round(s.bufferFill)}%</span></div>
          </div>
          <div class="progress-track"><div id="live-basin-bar" class="progress-fill"></div></div>
          <div class="btn-row" style="margin-top:6px;">
            <button id="btn-divert" class="action-btn" type="button"></button>
            <button id="btn-drain" class="action-btn btn-amber" type="button"></button>
          </div>
        </div>
        <div class="lab-card">
          <div class="lab-card-title">OPERATOR PROTOCOL</div>
          <div class="formula-box">
            Open the <strong>Diversion Valve</strong> during Storm Surges to route 78% of excess runoff into the Surge Buffer Tank before main basins hit 100% overflow.
          </div>
        </div>
      `;
        document.getElementById("btn-divert").addEventListener("click", () => {
          this.sim.toggleDiversion();
        });
        document.getElementById("btn-drain").addEventListener("click", () => {
          this.sim.toggleDrainBuffer();
        });
      } else if (stage === "coagulation") {
        const c = s.coag;
        this.labBody.innerHTML = `
        <div class="lab-card">
          <div class="lab-card-title">ALUM DILUTION FORMULA</div>
          <div class="formula-box">
            <div class="formula-eq">M\u2081 \xD7 V\u2081 = M\u2082 \xD7 V\u2082  \u21D2  V\u2081 = (M\u2082 \xD7 V\u2082) \xF7 M\u2081</div>
            Calculate exact stock Alum volume <strong>V\u2081 (L)</strong> to flocculate suspended silt.
          </div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">STOCK ALUM (M\u2081)</span><span class="kv-v">${c.stockMolarity} M</span></div>
            <div class="kv-item"><span class="kv-k">TARGET CONC (M\u2082)</span><span class="kv-v">${c.targetMolarity} M</span></div>
            <div class="kv-item"><span class="kv-k">BASIN VOLUME (V\u2082)</span><span class="kv-v">${c.basinVolumeL} L</span></div>
            <div class="kv-item"><span class="kv-k">LIVE TURBIDITY</span><span id="live-coag-turb" class="kv-v">${s.water.turbidity.toFixed(2)} NTU</span></div>
          </div>
        </div>
        ${this.buildDoseCalculatorMarkup("coagulation", "DOSE ALUM (V\u2081)", 0, 35, 0.5)}
      `;
        this.bindDoseCalculator("coagulation", 35, (val) => this.sim.applyCoagulationDose(val));
      } else if (stage === "filtration") {
        this.labBody.innerHTML = `
        <div class="lab-card">
          <div class="lab-card-title">HOLLOW-FIBER MEMBRANE CARTRIDGES</div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">MEMBRANE FOULING</span><span id="live-foul-pct" class="kv-v">${Math.round(s.filterFouling)}%</span></div>
            <div class="kv-item"><span class="kv-k">OUTLET TURBIDITY</span><span id="live-foul-turb" class="kv-v">${s.water.turbidity.toFixed(2)} NTU</span></div>
          </div>
          <div class="progress-track"><div id="live-foul-bar" class="progress-fill"></div></div>
          <div class="formula-box" style="margin-top:4px;">
            Microfiltration polishes settled water below <strong>1.0 NTU</strong> automatically while fouling stays under <strong>75%</strong>. Run pressurized Backwash to clear clogged fibers.
          </div>
          <button id="btn-backwash" class="action-btn btn-emerald" type="button" style="margin-top:4px;">RUN BACKWASH FLUSH</button>
        </div>
      `;
        document.getElementById("btn-backwash").addEventListener("click", () => {
          this.sim.startBackwash();
        });
      } else if (stage === "ph") {
        const p = s.ph;
        this.labBody.innerHTML = `
        <div class="lab-card">
          <div class="lab-card-title">1. INDICATOR TITRATION DROP TEST</div>
          <div class="titration-row">
            <div class="flask-visual">
              <div id="live-flask-liquid" class="flask-liquid"></div>
            </div>
            <div class="flask-meta">
              <div>Reagent: <strong>${p.reagentName}</strong></div>
              <div>Drops Added: <strong id="live-drops">${p.currentDrops}</strong></div>
              <div id="live-flask-hint" style="color:#8cb2c7;">Add drops until sample turns Neutral Green</div>
            </div>
          </div>
          <div class="btn-row">
            <button id="btn-drop-1" class="action-btn" type="button">+1 DROP</button>
            <button id="btn-drop-reset" class="action-btn btn-amber" type="button">RESET FLASK</button>
          </div>
        </div>
        <div class="lab-card">
          <div class="lab-card-title">2. BULK NEUTRALIZATION (M\u2081V\u2081 = M\u2082V\u2082)</div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">STOCK ${p.reagentName.split(" ")[0]} (M\u2081)</span><span class="kv-v">${p.stockMolarity} M</span></div>
            <div class="kv-item"><span class="kv-k">SAMPLE CONC (M\u2082)</span><span id="live-ph-m2" class="kv-v">${p.titrationDone ? `${p.sampleMolarity} M` : "RUN DROP TEST"}</span></div>
            <div class="kv-item"><span class="kv-k">BASIN VOLUME (V\u2082)</span><span class="kv-v">${p.basinVolumeL} L</span></div>
            <div class="kv-item"><span class="kv-k">LIVE BASIN pH</span><span id="live-ph-val" class="kv-v">${s.water.ph.toFixed(2)}</span></div>
          </div>
        </div>
        ${this.buildDoseCalculatorMarkup("ph", `DOSE ${p.reagentName.split(" ")[0]} (V\u2081)`, 0, 35, 0.5)}
      `;
        document.getElementById("btn-drop-1").addEventListener("click", () => {
          this.sim.addTitrationDrops(1);
        });
        document.getElementById("btn-drop-reset").addEventListener("click", () => {
          this.sim.resetTitration();
        });
        this.bindDoseCalculator("ph", 35, (val) => this.sim.applyPhDose(val));
      } else if (stage === "chlorination") {
        const cl = s.chlor;
        this.labBody.innerHTML = `
        <div class="lab-card">
          <div class="lab-card-title">1. DISSOLVED OXYGEN AERATION</div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">DISSOLVED O\u2082</span><span id="live-do-val" class="kv-v">${s.water.dissolvedOxygen.toFixed(1)} mg/L</span></div>
            <div class="kv-item"><span class="kv-k">SAFE THRESHOLD</span><span class="kv-v">\u2265 6.5 mg/L</span></div>
          </div>
          <button id="btn-aeration" class="action-btn" type="button"></button>
        </div>
        <div class="lab-card">
          <div class="lab-card-title">2. CHLORINATION DILUTION (C\u2081V\u2081 = C\u2082V\u2082)</div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">STOCK NaOCl (C\u2081)</span><span class="kv-v">${cl.stockConcMgL} mg/L</span></div>
            <div class="kv-item"><span class="kv-k">TARGET Cl\u2082 (C\u2082)</span><span class="kv-v">${cl.targetConcMgL} mg/L</span></div>
            <div class="kv-item"><span class="kv-k">BASIN VOLUME (V\u2082)</span><span class="kv-v">${cl.basinVolumeL} L</span></div>
            <div class="kv-item"><span class="kv-k">LIVE Cl\u2082</span><span id="live-cl-val" class="kv-v">${s.water.chlorine.toFixed(2)} mg/L</span></div>
          </div>
        </div>
        ${this.buildDoseCalculatorMarkup("chlorination", "DOSE NaOCl (V\u2081)", 0, 20, 0.5)}
      `;
        document.getElementById("btn-aeration").addEventListener("click", () => {
          this.sim.toggleAeration();
        });
        this.bindDoseCalculator("chlorination", 20, (val) => this.sim.applyChlorineDose(val));
      } else if (stage === "release") {
        this.labBody.innerHTML = `
        <div class="lab-card">
          <div class="lab-card-title">DRINKING WATER COMPLIANCE CHECK</div>
          <div class="kv-grid">
            <div class="kv-item"><span class="kv-k">TURBIDITY (\u2264 1.0)</span><span id="rel-turb" class="kv-v">--</span></div>
            <div class="kv-item"><span class="kv-k">pH (6.5 \u2013 8.5)</span><span id="rel-ph" class="kv-v">--</span></div>
            <div class="kv-item"><span class="kv-k">DISSOLVED O\u2082 (\u2265 6.5)</span><span id="rel-do" class="kv-v">--</span></div>
            <div class="kv-item"><span class="kv-k">Cl\u2082 (0.5 \u2013 2.0)</span><span id="rel-cl" class="kv-v">--</span></div>
          </div>
          <div class="formula-box" id="rel-summary" style="margin-top:4px;"></div>
          <button id="btn-release-valve" class="action-btn btn-emerald" type="button" style="margin-top:6px;">OPEN MUNICIPAL RELEASE VALVE</button>
        </div>
      `;
        document.getElementById("btn-release-valve").addEventListener("click", () => {
          this.sim.releaseToGrid();
        });
      }
      this.updateLiveLabFields(s);
    }
    buildDoseCalculatorMarkup(key, applyLabel, min, max, step) {
      const val = this.inputDrafts[key] || "0";
      return `
      <div class="lab-card">
        <div class="lab-card-title">LAB MIXER DOSING CONTROLLER</div>
        <div class="dose-display">
          <span class="dose-unit">V\u2081 VOLUME</span>
          <span><span id="dose-val-${key}" class="dose-val">${val}</span> <span class="dose-unit">L</span></span>
        </div>
        <input id="dose-slider-${key}" class="dose-slider" type="range" min="${min}" max="${max}" step="${step}" value="${Number(val) || 0}" />
        <div class="keypad" id="keypad-${key}">
          <button class="key-btn" data-k="7" type="button">7</button>
          <button class="key-btn" data-k="8" type="button">8</button>
          <button class="key-btn" data-k="9" type="button">9</button>
          <button class="key-btn key-fn" data-k="CLR" type="button">CLR</button>
          <button class="key-btn" data-k="4" type="button">4</button>
          <button class="key-btn" data-k="5" type="button">5</button>
          <button class="key-btn" data-k="6" type="button">6</button>
          <button class="key-btn key-fn" data-k="BKSP" type="button">\u232B</button>
          <button class="key-btn" data-k="1" type="button">1</button>
          <button class="key-btn" data-k="2" type="button">2</button>
          <button class="key-btn" data-k="3" type="button">3</button>
          <button class="key-btn" data-k="." type="button">.</button>
          <button class="key-btn" data-k="0" type="button">0</button>
          <button class="key-btn key-fn" data-k="HINT" type="button" style="grid-column: span 3;">SHOW FORMULA STEP</button>
        </div>
        <div id="dose-hint-${key}" class="formula-box hidden" style="font-size:12px;"></div>
        <button id="btn-apply-${key}" class="action-btn btn-emerald" type="button">${applyLabel}</button>
      </div>
    `;
    }
    bindDoseCalculator(key, maxVal, onApply) {
      const valEl = document.getElementById(`dose-val-${key}`);
      const slider = document.getElementById(`dose-slider-${key}`);
      const keypad = document.getElementById(`keypad-${key}`);
      const hintBox = document.getElementById(`dose-hint-${key}`);
      const applyBtn = document.getElementById(`btn-apply-${key}`);
      const syncDisplay = (str) => {
        this.inputDrafts[key] = str;
        valEl.textContent = str;
        const num = Number.parseFloat(str);
        if (Number.isFinite(num)) {
          slider.value = String(Math.min(maxVal, Math.max(0, num)));
        }
      };
      slider.addEventListener("input", () => {
        syncDisplay(slider.value);
      });
      keypad.addEventListener("click", (ev) => {
        const btn = ev.target.closest(".key-btn");
        if (!btn) return;
        const k = btn.dataset.k;
        this.audio.playSfx("ui_click");
        if (k === "CLR") {
          syncDisplay("0");
        } else if (k === "BKSP") {
          const cur = this.inputDrafts[key];
          syncDisplay(cur.length <= 1 ? "0" : cur.slice(0, -1));
        } else if (k === "HINT") {
          const s = this.latestState;
          hintBox.classList.remove("hidden");
          if (key === "coagulation") {
            hintBox.innerHTML = `V\u2081 = (${s.coag.targetMolarity} \xD7 ${s.coag.basinVolumeL}) \xF7 ${s.coag.stockMolarity} = <strong>${round2(s.coag.targetMolarity * s.coag.basinVolumeL)} \xF7 ${s.coag.stockMolarity}</strong>`;
          } else if (key === "ph") {
            hintBox.innerHTML = s.ph.titrationDone ? `V\u2081 = (${s.ph.sampleMolarity} \xD7 ${s.ph.basinVolumeL}) \xF7 ${s.ph.stockMolarity} = <strong>${round2(s.ph.sampleMolarity * s.ph.basinVolumeL)} \xF7 ${s.ph.stockMolarity}</strong>` : `Run the <strong>+1 DROP</strong> titration above first to reveal sample M\u2082!`;
          } else {
            hintBox.innerHTML = `V\u2081 = (${s.chlor.targetConcMgL} \xD7 ${s.chlor.basinVolumeL}) \xF7 ${s.chlor.stockConcMgL} = <strong>${round2(s.chlor.targetConcMgL * s.chlor.basinVolumeL)} \xF7 ${s.chlor.stockConcMgL}</strong>`;
          }
        } else if (k === ".") {
          if (!this.inputDrafts[key].includes(".")) {
            syncDisplay(`${this.inputDrafts[key]}.`);
          }
        } else {
          const cur = this.inputDrafts[key];
          const next = cur === "0" ? k : (cur + k).slice(0, 6);
          syncDisplay(next);
        }
      });
      applyBtn.addEventListener("click", () => {
        const num = Number.parseFloat(this.inputDrafts[key]);
        if (Number.isFinite(num) && num >= 0) {
          onApply(num);
        }
      });
    }
    updateLiveLabFields(s) {
      const stage = s.selectedStage;
      if (stage === "intake") {
        const basinEl = document.getElementById("live-basin-fill");
        const bufEl = document.getElementById("live-buffer-fill");
        const bar = document.getElementById("live-basin-bar");
        const divertBtn = document.getElementById("btn-divert");
        const drainBtn = document.getElementById("btn-drain");
        if (basinEl) basinEl.textContent = `${Math.round(s.basinFill)}%`;
        if (bufEl) bufEl.textContent = `${Math.round(s.bufferFill)}%`;
        if (bar) {
          bar.style.width = `${Math.min(100, s.basinFill)}%`;
          bar.style.backgroundColor = s.basinFill > 80 ? "#ef4444" : s.basinFill > 60 ? "#f59e0b" : "#38bdf8";
        }
        if (divertBtn) {
          divertBtn.textContent = s.diversionOpen ? "CLOSE DIVERSION" : "OPEN DIVERSION";
          divertBtn.className = `action-btn ${s.diversionOpen ? "btn-emerald" : ""}`;
        }
        if (drainBtn) {
          drainBtn.disabled = s.bufferFill <= 1;
          drainBtn.textContent = s.drainingBuffer ? "STOP DRAIN" : "DRAIN BUFFER";
        }
      } else if (stage === "coagulation") {
        const t = document.getElementById("live-coag-turb");
        if (t) t.textContent = `${s.water.turbidity.toFixed(2)} NTU`;
      } else if (stage === "filtration") {
        const f = document.getElementById("live-foul-pct");
        const t = document.getElementById("live-foul-turb");
        const bar = document.getElementById("live-foul-bar");
        const btn = document.getElementById("btn-backwash");
        if (f) f.textContent = `${Math.round(s.filterFouling)}%`;
        if (t) t.textContent = `${s.water.turbidity.toFixed(2)} NTU`;
        if (bar) {
          bar.style.width = `${Math.min(100, s.filterFouling)}%`;
          bar.style.backgroundColor = s.filterFouling >= 75 ? "#ef4444" : s.filterFouling >= 45 ? "#f59e0b" : "#10b981";
        }
        if (btn) {
          btn.disabled = s.backwashing;
          btn.textContent = s.backwashing ? `BACKWASHING ${Math.round(s.backwashProgress * 100)}%...` : "RUN BACKWASH FLUSH";
        }
      } else if (stage === "ph") {
        const p = s.ph;
        const dropsEl = document.getElementById("live-drops");
        const liquidEl = document.getElementById("live-flask-liquid");
        const hintEl = document.getElementById("live-flask-hint");
        const m2El = document.getElementById("live-ph-m2");
        const phValEl = document.getElementById("live-ph-val");
        const frac = p.currentDrops / Math.max(1, p.targetDrops);
        const startPh = p.isAcidic ? 4.8 : 10;
        const samplePh = startPh + (7.2 - startPh) * frac;
        if (dropsEl) dropsEl.textContent = `${p.currentDrops}`;
        if (liquidEl) liquidEl.style.backgroundColor = getIndicatorColorCss(samplePh);
        if (hintEl) {
          if (Math.abs(p.currentDrops - p.targetDrops) <= 1) {
            hintEl.textContent = "NEUTRAL GREEN! Endpoint reached.";
            hintEl.style.color = "#34d399";
          } else if (p.currentDrops > p.targetDrops + 1) {
            hintEl.textContent = "OVERSHOT! Click Reset Flask.";
            hintEl.style.color = "#f87171";
          } else {
            hintEl.textContent = "Add drops until indicator shifts to Green.";
            hintEl.style.color = "#8cb2c7";
          }
        }
        if (m2El) {
          m2El.textContent = p.titrationDone ? `${p.sampleMolarity} M` : "RUN DROP TEST";
          m2El.style.color = p.titrationDone ? "#34d399" : "#fbbf24";
        }
        if (phValEl) phValEl.textContent = s.water.ph.toFixed(2);
      } else if (stage === "chlorination") {
        const doEl = document.getElementById("live-do-val");
        const clEl = document.getElementById("live-cl-val");
        const aerBtn = document.getElementById("btn-aeration");
        if (doEl) doEl.textContent = `${s.water.dissolvedOxygen.toFixed(1)} mg/L`;
        if (clEl) clEl.textContent = `${s.water.chlorine.toFixed(2)} mg/L`;
        if (aerBtn) {
          aerBtn.textContent = s.aerationOn ? "AERATION BLOWERS: ON" : "START AERATION BLOWERS";
          aerBtn.className = `action-btn ${s.aerationOn ? "btn-emerald" : ""}`;
        }
      } else if (stage === "release") {
        const c = s.compliance;
        const w = s.water;
        const setItem = (id, text, ok) => {
          const el = document.getElementById(id);
          if (!el) return;
          el.textContent = text;
          el.style.color = ok ? "#34d399" : "#fbbf24";
        };
        setItem("rel-turb", `${w.turbidity.toFixed(2)} NTU`, c.turbidityOk);
        setItem("rel-ph", `${w.ph.toFixed(2)} pH`, c.phOk);
        setItem("rel-do", `${w.dissolvedOxygen.toFixed(1)} mg/L`, c.doOk);
        setItem("rel-cl", `${w.chlorine.toFixed(2)} mg/L`, c.chlorineOk);
        const summary = document.getElementById("rel-summary");
        const btn = document.getElementById("btn-release-valve");
        if (summary) {
          summary.innerHTML = c.allSafe ? "<strong>ALL 4 PARAMETERS COMPLIANT!</strong> Safe to release into the municipal drinking-water grid for funding bonus." : "<strong>WARNING:</strong> One or more parameters are out of spec. Releasing now will trigger a <strong>-$600 Compliance Penalty</strong> and cost 1 Permit.";
        }
        if (btn) {
          btn.className = `action-btn ${c.allSafe ? "btn-emerald" : "btn-danger"}`;
          btn.textContent = c.allSafe ? "RELEASE PURIFIED WATER TO GRID" : "FORCE RELEASE (OUT OF SPEC)";
        }
      }
    }
    showToast(text, tone) {
      const el = document.createElement("div");
      el.className = `toast ${tone}`;
      el.textContent = text;
      this.toastContainer.appendChild(el);
      window.setTimeout(() => {
        el.remove();
      }, 3200);
    }
  };

  // src/main.ts
  function enableTileSpriteHardwareRepeat(game) {
    const nodes = game.renderer?.renderNodes;
    const submitter = nodes?.getNode?.("SubmitterTileSprite");
    const texturer = nodes?.getNode?.("TexturerTileSprite");
    if (!submitter || !texturer || texturer._hwRepeatPatched) return;
    texturer._hwRepeatPatched = true;
    const origRun = texturer.run;
    texturer.run = function(ctx, go, el) {
      origRun.call(this, ctx, go, el);
      const f = this.frame;
      const glTex = f?.source?.glTexture;
      const hwRepeat = !go.isCropped && glTex?.wrapS === import_phaser2.default.Textures.WrapMode.REPEAT && glTex?.wrapT === import_phaser2.default.Textures.WrapMode.REPEAT && f?.u0 === 0 && f?.v0 === 1 && f?.u1 === 1 && f?.v1 === 0;
      submitter._renderOptions.wrapFrame = !hwRepeat;
      if (hwRepeat) {
        const q = this.uvMatrix.quad;
        q[1] = 1 - q[1];
        q[3] = 1 - q[3];
        q[5] = 1 - q[5];
        q[7] = 1 - q[7];
      }
    };
  }
  async function boot() {
    try {
      await document.fonts.ready;
    } catch {
    }
    const sim = new PlantSimulation();
    const audio = new AudioController();
    new HudController(sim, audio);
    const container = document.getElementById("canvas-container");
    const game = new import_phaser2.default.Game({
      type: import_phaser2.default.AUTO,
      parent: container,
      backgroundColor: "#09131b",
      scale: {
        mode: import_phaser2.default.Scale.RESIZE,
        width: window.innerWidth,
        height: window.innerHeight
      },
      render: {
        antialias: true,
        mipmapFilter: "LINEAR_MIPMAP_LINEAR"
      },
      callbacks: {
        postBoot: (g) => {
          enableTileSpriteHardwareRepeat(g);
          g.canvas?.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
          });
        }
      },
      scene: [PlantScene]
    });
    game.scene.start("PlantScene", { sim });
    window.game = {
      get state() {
        return sim.getSnapshot();
      },
      sim(seconds) {
        const stepSize = 1 / 60;
        const steps = Math.max(1, Math.round(seconds / stepSize));
        for (let i = 0; i < steps; i++) {
          sim.step(stepSize);
        }
      },
      pause() {
        sim.setPaused(true);
      },
      resume() {
        sim.setPaused(false);
      },
      startGame() {
        sim.startNewShift();
      },
      selectStage(stage) {
        sim.selectStage(stage);
      },
      releaseWater() {
        sim.releaseToGrid();
      }
    };
  }
  void boot();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLTBGaVdWOC9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uLy4uL2hvbWUvc2FuZGJveC9ub2RlX21vZHVsZXMvZXZlbnRlbWl0dGVyMy9pbmRleC5qcyIsICIuLi9zcmMvbWFpbi50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvYXVkaW8udHMiLCAiLi4vLi4vaG9tZS9zYW5kYm94L25vZGVfbW9kdWxlcy9ldmVudGVtaXR0ZXIzL2luZGV4Lm1qcyIsICIuLi9zcmMvZXZlbnRzLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvc2NlbmVzL1BsYW50U2NlbmUudHMiLCAiLi4vc3JjL2NoZW1pc3RyeS50cyIsICIuLi9zcmMvc2ltdWxhdGlvbi50cyIsICIuLi9zcmMvdWkvSHVkQ29udHJvbGxlci50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsibW9kdWxlLmV4cG9ydHMgPSBnbG9iYWxUaGlzLlBoYXNlcjtcbiIsICIndXNlIHN0cmljdCc7XG5cbnZhciBoYXMgPSBPYmplY3QucHJvdG90eXBlLmhhc093blByb3BlcnR5XG4gICwgcHJlZml4ID0gJ34nO1xuXG4vKipcbiAqIENvbnN0cnVjdG9yIHRvIGNyZWF0ZSBhIHN0b3JhZ2UgZm9yIG91ciBgRUVgIG9iamVjdHMuXG4gKiBBbiBgRXZlbnRzYCBpbnN0YW5jZSBpcyBhIHBsYWluIG9iamVjdCB3aG9zZSBwcm9wZXJ0aWVzIGFyZSBldmVudCBuYW1lcy5cbiAqXG4gKiBAY29uc3RydWN0b3JcbiAqIEBwcml2YXRlXG4gKi9cbmZ1bmN0aW9uIEV2ZW50cygpIHt9XG5cbi8vXG4vLyBXZSB0cnkgdG8gbm90IGluaGVyaXQgZnJvbSBgT2JqZWN0LnByb3RvdHlwZWAuIEluIHNvbWUgZW5naW5lcyBjcmVhdGluZyBhblxuLy8gaW5zdGFuY2UgaW4gdGhpcyB3YXkgaXMgZmFzdGVyIHRoYW4gY2FsbGluZyBgT2JqZWN0LmNyZWF0ZShudWxsKWAgZGlyZWN0bHkuXG4vLyBJZiBgT2JqZWN0LmNyZWF0ZShudWxsKWAgaXMgbm90IHN1cHBvcnRlZCB3ZSBwcmVmaXggdGhlIGV2ZW50IG5hbWVzIHdpdGggYVxuLy8gY2hhcmFjdGVyIHRvIG1ha2Ugc3VyZSB0aGF0IHRoZSBidWlsdC1pbiBvYmplY3QgcHJvcGVydGllcyBhcmUgbm90XG4vLyBvdmVycmlkZGVuIG9yIHVzZWQgYXMgYW4gYXR0YWNrIHZlY3Rvci5cbi8vXG5pZiAoT2JqZWN0LmNyZWF0ZSkge1xuICBFdmVudHMucHJvdG90eXBlID0gT2JqZWN0LmNyZWF0ZShudWxsKTtcblxuICAvL1xuICAvLyBUaGlzIGhhY2sgaXMgbmVlZGVkIGJlY2F1c2UgdGhlIGBfX3Byb3RvX19gIHByb3BlcnR5IGlzIHN0aWxsIGluaGVyaXRlZCBpblxuICAvLyBzb21lIG9sZCBicm93c2VycyBsaWtlIEFuZHJvaWQgNCwgaVBob25lIDUuMSwgT3BlcmEgMTEgYW5kIFNhZmFyaSA1LlxuICAvL1xuICBpZiAoIW5ldyBFdmVudHMoKS5fX3Byb3RvX18pIHByZWZpeCA9IGZhbHNlO1xufVxuXG4vKipcbiAqIFJlcHJlc2VudGF0aW9uIG9mIGEgc2luZ2xlIGV2ZW50IGxpc3RlbmVyLlxuICpcbiAqIEBwYXJhbSB7RnVuY3Rpb259IGZuIFRoZSBsaXN0ZW5lciBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gY29udGV4dCBUaGUgY29udGV4dCB0byBpbnZva2UgdGhlIGxpc3RlbmVyIHdpdGguXG4gKiBAcGFyYW0ge0Jvb2xlYW59IFtvbmNlPWZhbHNlXSBTcGVjaWZ5IGlmIHRoZSBsaXN0ZW5lciBpcyBhIG9uZS10aW1lIGxpc3RlbmVyLlxuICogQGNvbnN0cnVjdG9yXG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBFRShmbiwgY29udGV4dCwgb25jZSkge1xuICB0aGlzLmZuID0gZm47XG4gIHRoaXMuY29udGV4dCA9IGNvbnRleHQ7XG4gIHRoaXMub25jZSA9IG9uY2UgfHwgZmFsc2U7XG59XG5cbi8qKlxuICogQWRkIGEgbGlzdGVuZXIgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHtFdmVudEVtaXR0ZXJ9IGVtaXR0ZXIgUmVmZXJlbmNlIHRvIHRoZSBgRXZlbnRFbWl0dGVyYCBpbnN0YW5jZS5cbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEBwYXJhbSB7RnVuY3Rpb259IGZuIFRoZSBsaXN0ZW5lciBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gY29udGV4dCBUaGUgY29udGV4dCB0byBpbnZva2UgdGhlIGxpc3RlbmVyIHdpdGguXG4gKiBAcGFyYW0ge0Jvb2xlYW59IG9uY2UgU3BlY2lmeSBpZiB0aGUgbGlzdGVuZXIgaXMgYSBvbmUtdGltZSBsaXN0ZW5lci5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9XG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBhZGRMaXN0ZW5lcihlbWl0dGVyLCBldmVudCwgZm4sIGNvbnRleHQsIG9uY2UpIHtcbiAgaWYgKHR5cGVvZiBmbiAhPT0gJ2Z1bmN0aW9uJykge1xuICAgIHRocm93IG5ldyBUeXBlRXJyb3IoJ1RoZSBsaXN0ZW5lciBtdXN0IGJlIGEgZnVuY3Rpb24nKTtcbiAgfVxuXG4gIHZhciBsaXN0ZW5lciA9IG5ldyBFRShmbiwgY29udGV4dCB8fCBlbWl0dGVyLCBvbmNlKVxuICAgICwgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcblxuICBpZiAoIWVtaXR0ZXIuX2V2ZW50c1tldnRdKSBlbWl0dGVyLl9ldmVudHNbZXZ0XSA9IGxpc3RlbmVyLCBlbWl0dGVyLl9ldmVudHNDb3VudCsrO1xuICBlbHNlIGlmICghZW1pdHRlci5fZXZlbnRzW2V2dF0uZm4pIGVtaXR0ZXIuX2V2ZW50c1tldnRdLnB1c2gobGlzdGVuZXIpO1xuICBlbHNlIGVtaXR0ZXIuX2V2ZW50c1tldnRdID0gW2VtaXR0ZXIuX2V2ZW50c1tldnRdLCBsaXN0ZW5lcl07XG5cbiAgcmV0dXJuIGVtaXR0ZXI7XG59XG5cbi8qKlxuICogQ2xlYXIgZXZlbnQgYnkgbmFtZS5cbiAqXG4gKiBAcGFyYW0ge0V2ZW50RW1pdHRlcn0gZW1pdHRlciBSZWZlcmVuY2UgdG8gdGhlIGBFdmVudEVtaXR0ZXJgIGluc3RhbmNlLlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2dCBUaGUgRXZlbnQgbmFtZS5cbiAqIEBwcml2YXRlXG4gKi9cbmZ1bmN0aW9uIGNsZWFyRXZlbnQoZW1pdHRlciwgZXZ0KSB7XG4gIGlmICgtLWVtaXR0ZXIuX2V2ZW50c0NvdW50ID09PSAwKSBlbWl0dGVyLl9ldmVudHMgPSBuZXcgRXZlbnRzKCk7XG4gIGVsc2UgZGVsZXRlIGVtaXR0ZXIuX2V2ZW50c1tldnRdO1xufVxuXG4vKipcbiAqIE1pbmltYWwgYEV2ZW50RW1pdHRlcmAgaW50ZXJmYWNlIHRoYXQgaXMgbW9sZGVkIGFnYWluc3QgdGhlIE5vZGUuanNcbiAqIGBFdmVudEVtaXR0ZXJgIGludGVyZmFjZS5cbiAqXG4gKiBAY29uc3RydWN0b3JcbiAqIEBwdWJsaWNcbiAqL1xuZnVuY3Rpb24gRXZlbnRFbWl0dGVyKCkge1xuICB0aGlzLl9ldmVudHMgPSBuZXcgRXZlbnRzKCk7XG4gIHRoaXMuX2V2ZW50c0NvdW50ID0gMDtcbn1cblxuLyoqXG4gKiBSZXR1cm4gYW4gYXJyYXkgbGlzdGluZyB0aGUgZXZlbnRzIGZvciB3aGljaCB0aGUgZW1pdHRlciBoYXMgcmVnaXN0ZXJlZFxuICogbGlzdGVuZXJzLlxuICpcbiAqIEByZXR1cm5zIHtBcnJheX1cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5ldmVudE5hbWVzID0gZnVuY3Rpb24gZXZlbnROYW1lcygpIHtcbiAgdmFyIG5hbWVzID0gW11cbiAgICAsIGV2ZW50c1xuICAgICwgbmFtZTtcblxuICBpZiAodGhpcy5fZXZlbnRzQ291bnQgPT09IDApIHJldHVybiBuYW1lcztcblxuICBmb3IgKG5hbWUgaW4gKGV2ZW50cyA9IHRoaXMuX2V2ZW50cykpIHtcbiAgICBpZiAoaGFzLmNhbGwoZXZlbnRzLCBuYW1lKSkgbmFtZXMucHVzaChwcmVmaXggPyBuYW1lLnNsaWNlKDEpIDogbmFtZSk7XG4gIH1cblxuICBpZiAoT2JqZWN0LmdldE93blByb3BlcnR5U3ltYm9scykge1xuICAgIHJldHVybiBuYW1lcy5jb25jYXQoT2JqZWN0LmdldE93blByb3BlcnR5U3ltYm9scyhldmVudHMpKTtcbiAgfVxuXG4gIHJldHVybiBuYW1lcztcbn07XG5cbi8qKlxuICogUmV0dXJuIHRoZSBsaXN0ZW5lcnMgcmVnaXN0ZXJlZCBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcmV0dXJucyB7QXJyYXl9IFRoZSByZWdpc3RlcmVkIGxpc3RlbmVycy5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5saXN0ZW5lcnMgPSBmdW5jdGlvbiBsaXN0ZW5lcnMoZXZlbnQpIHtcbiAgdmFyIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnRcbiAgICAsIGhhbmRsZXJzID0gdGhpcy5fZXZlbnRzW2V2dF07XG5cbiAgaWYgKCFoYW5kbGVycykgcmV0dXJuIFtdO1xuICBpZiAoaGFuZGxlcnMuZm4pIHJldHVybiBbaGFuZGxlcnMuZm5dO1xuXG4gIGZvciAodmFyIGkgPSAwLCBsID0gaGFuZGxlcnMubGVuZ3RoLCBlZSA9IG5ldyBBcnJheShsKTsgaSA8IGw7IGkrKykge1xuICAgIGVlW2ldID0gaGFuZGxlcnNbaV0uZm47XG4gIH1cblxuICByZXR1cm4gZWU7XG59O1xuXG4vKipcbiAqIFJldHVybiB0aGUgbnVtYmVyIG9mIGxpc3RlbmVycyBsaXN0ZW5pbmcgdG8gYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcmV0dXJucyB7TnVtYmVyfSBUaGUgbnVtYmVyIG9mIGxpc3RlbmVycy5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5saXN0ZW5lckNvdW50ID0gZnVuY3Rpb24gbGlzdGVuZXJDb3VudChldmVudCkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudFxuICAgICwgbGlzdGVuZXJzID0gdGhpcy5fZXZlbnRzW2V2dF07XG5cbiAgaWYgKCFsaXN0ZW5lcnMpIHJldHVybiAwO1xuICBpZiAobGlzdGVuZXJzLmZuKSByZXR1cm4gMTtcbiAgcmV0dXJuIGxpc3RlbmVycy5sZW5ndGg7XG59O1xuXG4vKipcbiAqIENhbGxzIGVhY2ggb2YgdGhlIGxpc3RlbmVycyByZWdpc3RlcmVkIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtCb29sZWFufSBgdHJ1ZWAgaWYgdGhlIGV2ZW50IGhhZCBsaXN0ZW5lcnMsIGVsc2UgYGZhbHNlYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5lbWl0ID0gZnVuY3Rpb24gZW1pdChldmVudCwgYTEsIGEyLCBhMywgYTQsIGE1KSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuXG4gIGlmICghdGhpcy5fZXZlbnRzW2V2dF0pIHJldHVybiBmYWxzZTtcblxuICB2YXIgbGlzdGVuZXJzID0gdGhpcy5fZXZlbnRzW2V2dF1cbiAgICAsIGxlbiA9IGFyZ3VtZW50cy5sZW5ndGhcbiAgICAsIGFyZ3NcbiAgICAsIGk7XG5cbiAgaWYgKGxpc3RlbmVycy5mbikge1xuICAgIGlmIChsaXN0ZW5lcnMub25jZSkgdGhpcy5yZW1vdmVMaXN0ZW5lcihldmVudCwgbGlzdGVuZXJzLmZuLCB1bmRlZmluZWQsIHRydWUpO1xuXG4gICAgc3dpdGNoIChsZW4pIHtcbiAgICAgIGNhc2UgMTogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0KSwgdHJ1ZTtcbiAgICAgIGNhc2UgMjogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSksIHRydWU7XG4gICAgICBjYXNlIDM6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyKSwgdHJ1ZTtcbiAgICAgIGNhc2UgNDogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSwgYTIsIGEzKSwgdHJ1ZTtcbiAgICAgIGNhc2UgNTogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSwgYTIsIGEzLCBhNCksIHRydWU7XG4gICAgICBjYXNlIDY6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyLCBhMywgYTQsIGE1KSwgdHJ1ZTtcbiAgICB9XG5cbiAgICBmb3IgKGkgPSAxLCBhcmdzID0gbmV3IEFycmF5KGxlbiAtMSk7IGkgPCBsZW47IGkrKykge1xuICAgICAgYXJnc1tpIC0gMV0gPSBhcmd1bWVudHNbaV07XG4gICAgfVxuXG4gICAgbGlzdGVuZXJzLmZuLmFwcGx5KGxpc3RlbmVycy5jb250ZXh0LCBhcmdzKTtcbiAgfSBlbHNlIHtcbiAgICB2YXIgbGVuZ3RoID0gbGlzdGVuZXJzLmxlbmd0aFxuICAgICAgLCBqO1xuXG4gICAgZm9yIChpID0gMDsgaSA8IGxlbmd0aDsgaSsrKSB7XG4gICAgICBpZiAobGlzdGVuZXJzW2ldLm9uY2UpIHRoaXMucmVtb3ZlTGlzdGVuZXIoZXZlbnQsIGxpc3RlbmVyc1tpXS5mbiwgdW5kZWZpbmVkLCB0cnVlKTtcblxuICAgICAgc3dpdGNoIChsZW4pIHtcbiAgICAgICAgY2FzZSAxOiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCk7IGJyZWFrO1xuICAgICAgICBjYXNlIDI6IGxpc3RlbmVyc1tpXS5mbi5jYWxsKGxpc3RlbmVyc1tpXS5jb250ZXh0LCBhMSk7IGJyZWFrO1xuICAgICAgICBjYXNlIDM6IGxpc3RlbmVyc1tpXS5mbi5jYWxsKGxpc3RlbmVyc1tpXS5jb250ZXh0LCBhMSwgYTIpOyBicmVhaztcbiAgICAgICAgY2FzZSA0OiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCwgYTEsIGEyLCBhMyk7IGJyZWFrO1xuICAgICAgICBkZWZhdWx0OlxuICAgICAgICAgIGlmICghYXJncykgZm9yIChqID0gMSwgYXJncyA9IG5ldyBBcnJheShsZW4gLTEpOyBqIDwgbGVuOyBqKyspIHtcbiAgICAgICAgICAgIGFyZ3NbaiAtIDFdID0gYXJndW1lbnRzW2pdO1xuICAgICAgICAgIH1cblxuICAgICAgICAgIGxpc3RlbmVyc1tpXS5mbi5hcHBseShsaXN0ZW5lcnNbaV0uY29udGV4dCwgYXJncyk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcmV0dXJuIHRydWU7XG59O1xuXG4vKipcbiAqIEFkZCBhIGxpc3RlbmVyIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEBwYXJhbSB7RnVuY3Rpb259IGZuIFRoZSBsaXN0ZW5lciBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gW2NvbnRleHQ9dGhpc10gVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLm9uID0gZnVuY3Rpb24gb24oZXZlbnQsIGZuLCBjb250ZXh0KSB7XG4gIHJldHVybiBhZGRMaXN0ZW5lcih0aGlzLCBldmVudCwgZm4sIGNvbnRleHQsIGZhbHNlKTtcbn07XG5cbi8qKlxuICogQWRkIGEgb25lLXRpbWUgbGlzdGVuZXIgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBbY29udGV4dD10aGlzXSBUaGUgY29udGV4dCB0byBpbnZva2UgdGhlIGxpc3RlbmVyIHdpdGguXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfSBgdGhpc2AuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUub25jZSA9IGZ1bmN0aW9uIG9uY2UoZXZlbnQsIGZuLCBjb250ZXh0KSB7XG4gIHJldHVybiBhZGRMaXN0ZW5lcih0aGlzLCBldmVudCwgZm4sIGNvbnRleHQsIHRydWUpO1xufTtcblxuLyoqXG4gKiBSZW1vdmUgdGhlIGxpc3RlbmVycyBvZiBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEBwYXJhbSB7RnVuY3Rpb259IGZuIE9ubHkgcmVtb3ZlIHRoZSBsaXN0ZW5lcnMgdGhhdCBtYXRjaCB0aGlzIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBjb250ZXh0IE9ubHkgcmVtb3ZlIHRoZSBsaXN0ZW5lcnMgdGhhdCBoYXZlIHRoaXMgY29udGV4dC5cbiAqIEBwYXJhbSB7Qm9vbGVhbn0gb25jZSBPbmx5IHJlbW92ZSBvbmUtdGltZSBsaXN0ZW5lcnMuXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfSBgdGhpc2AuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUucmVtb3ZlTGlzdGVuZXIgPSBmdW5jdGlvbiByZW1vdmVMaXN0ZW5lcihldmVudCwgZm4sIGNvbnRleHQsIG9uY2UpIHtcbiAgdmFyIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnQ7XG5cbiAgaWYgKCF0aGlzLl9ldmVudHNbZXZ0XSkgcmV0dXJuIHRoaXM7XG4gIGlmICghZm4pIHtcbiAgICBjbGVhckV2ZW50KHRoaXMsIGV2dCk7XG4gICAgcmV0dXJuIHRoaXM7XG4gIH1cblxuICB2YXIgbGlzdGVuZXJzID0gdGhpcy5fZXZlbnRzW2V2dF07XG5cbiAgaWYgKGxpc3RlbmVycy5mbikge1xuICAgIGlmIChcbiAgICAgIGxpc3RlbmVycy5mbiA9PT0gZm4gJiZcbiAgICAgICghb25jZSB8fCBsaXN0ZW5lcnMub25jZSkgJiZcbiAgICAgICghY29udGV4dCB8fCBsaXN0ZW5lcnMuY29udGV4dCA9PT0gY29udGV4dClcbiAgICApIHtcbiAgICAgIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgICB9XG4gIH0gZWxzZSB7XG4gICAgZm9yICh2YXIgaSA9IDAsIGV2ZW50cyA9IFtdLCBsZW5ndGggPSBsaXN0ZW5lcnMubGVuZ3RoOyBpIDwgbGVuZ3RoOyBpKyspIHtcbiAgICAgIGlmIChcbiAgICAgICAgbGlzdGVuZXJzW2ldLmZuICE9PSBmbiB8fFxuICAgICAgICAob25jZSAmJiAhbGlzdGVuZXJzW2ldLm9uY2UpIHx8XG4gICAgICAgIChjb250ZXh0ICYmIGxpc3RlbmVyc1tpXS5jb250ZXh0ICE9PSBjb250ZXh0KVxuICAgICAgKSB7XG4gICAgICAgIGV2ZW50cy5wdXNoKGxpc3RlbmVyc1tpXSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy9cbiAgICAvLyBSZXNldCB0aGUgYXJyYXksIG9yIHJlbW92ZSBpdCBjb21wbGV0ZWx5IGlmIHdlIGhhdmUgbm8gbW9yZSBsaXN0ZW5lcnMuXG4gICAgLy9cbiAgICBpZiAoZXZlbnRzLmxlbmd0aCkgdGhpcy5fZXZlbnRzW2V2dF0gPSBldmVudHMubGVuZ3RoID09PSAxID8gZXZlbnRzWzBdIDogZXZlbnRzO1xuICAgIGVsc2UgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICB9XG5cbiAgcmV0dXJuIHRoaXM7XG59O1xuXG4vKipcbiAqIFJlbW92ZSBhbGwgbGlzdGVuZXJzLCBvciB0aG9zZSBvZiB0aGUgc3BlY2lmaWVkIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBbZXZlbnRdIFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLnJlbW92ZUFsbExpc3RlbmVycyA9IGZ1bmN0aW9uIHJlbW92ZUFsbExpc3RlbmVycyhldmVudCkge1xuICB2YXIgZXZ0O1xuXG4gIGlmIChldmVudCkge1xuICAgIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnQ7XG4gICAgaWYgKHRoaXMuX2V2ZW50c1tldnRdKSBjbGVhckV2ZW50KHRoaXMsIGV2dCk7XG4gIH0gZWxzZSB7XG4gICAgdGhpcy5fZXZlbnRzID0gbmV3IEV2ZW50cygpO1xuICAgIHRoaXMuX2V2ZW50c0NvdW50ID0gMDtcbiAgfVxuXG4gIHJldHVybiB0aGlzO1xufTtcblxuLy9cbi8vIEFsaWFzIG1ldGhvZHMgbmFtZXMgYmVjYXVzZSBwZW9wbGUgcm9sbCBsaWtlIHRoYXQuXG4vL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vZmYgPSBFdmVudEVtaXR0ZXIucHJvdG90eXBlLnJlbW92ZUxpc3RlbmVyO1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5hZGRMaXN0ZW5lciA9IEV2ZW50RW1pdHRlci5wcm90b3R5cGUub247XG5cbi8vXG4vLyBFeHBvc2UgdGhlIHByZWZpeC5cbi8vXG5FdmVudEVtaXR0ZXIucHJlZml4ZWQgPSBwcmVmaXg7XG5cbi8vXG4vLyBBbGxvdyBgRXZlbnRFbWl0dGVyYCB0byBiZSBpbXBvcnRlZCBhcyBtb2R1bGUgbmFtZXNwYWNlLlxuLy9cbkV2ZW50RW1pdHRlci5FdmVudEVtaXR0ZXIgPSBFdmVudEVtaXR0ZXI7XG5cbi8vXG4vLyBFeHBvc2UgdGhlIG1vZHVsZS5cbi8vXG5pZiAoJ3VuZGVmaW5lZCcgIT09IHR5cGVvZiBtb2R1bGUpIHtcbiAgbW9kdWxlLmV4cG9ydHMgPSBFdmVudEVtaXR0ZXI7XG59XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgQXVkaW9Db250cm9sbGVyIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBQbGFudFNjZW5lIH0gZnJvbSAnLi9zY2VuZXMvUGxhbnRTY2VuZSc7XG5pbXBvcnQgeyBQbGFudFNpbXVsYXRpb24gfSBmcm9tICcuL3NpbXVsYXRpb24nO1xuaW1wb3J0IHR5cGUgeyBTdGFnZUlkIH0gZnJvbSAnLi90eXBlcyc7XG5pbXBvcnQgeyBIdWRDb250cm9sbGVyIH0gZnJvbSAnLi91aS9IdWRDb250cm9sbGVyJztcblxuZnVuY3Rpb24gZW5hYmxlVGlsZVNwcml0ZUhhcmR3YXJlUmVwZWF0KGdhbWU6IFBoYXNlci5HYW1lKTogdm9pZCB7XG4gIGNvbnN0IG5vZGVzID0gKGdhbWUucmVuZGVyZXIgYXMgdW5rbm93biBhcyB7XG4gICAgcmVuZGVyTm9kZXM/OiB7IGdldE5vZGU/OiAobmFtZTogc3RyaW5nKSA9PiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVuZGVmaW5lZCB9O1xuICB9KT8ucmVuZGVyTm9kZXM7XG4gIGNvbnN0IHN1Ym1pdHRlciA9IG5vZGVzPy5nZXROb2RlPy4oJ1N1Ym1pdHRlclRpbGVTcHJpdGUnKSBhc1xuICAgIHwgeyBfcmVuZGVyT3B0aW9uczogeyB3cmFwRnJhbWU6IGJvb2xlYW4gfSB9XG4gICAgfCB1bmRlZmluZWQ7XG4gIGNvbnN0IHRleHR1cmVyID0gbm9kZXM/LmdldE5vZGU/LignVGV4dHVyZXJUaWxlU3ByaXRlJykgYXNcbiAgICB8IHtcbiAgICAgICAgX2h3UmVwZWF0UGF0Y2hlZD86IGJvb2xlYW47XG4gICAgICAgIHJ1bjogKGN0eDogdW5rbm93biwgZ286IHsgaXNDcm9wcGVkPzogYm9vbGVhbiB9LCBlbDogdW5rbm93bikgPT4gdm9pZDtcbiAgICAgICAgZnJhbWU/OiB7XG4gICAgICAgICAgdTA6IG51bWJlcjtcbiAgICAgICAgICB2MDogbnVtYmVyO1xuICAgICAgICAgIHUxOiBudW1iZXI7XG4gICAgICAgICAgdjE6IG51bWJlcjtcbiAgICAgICAgICBzb3VyY2U/OiB7IGdsVGV4dHVyZT86IHsgd3JhcFM6IG51bWJlcjsgd3JhcFQ6IG51bWJlciB9IH07XG4gICAgICAgIH07XG4gICAgICAgIHV2TWF0cml4OiB7IHF1YWQ6IG51bWJlcltdIH07XG4gICAgICB9XG4gICAgfCB1bmRlZmluZWQ7XG4gIGlmICghc3VibWl0dGVyIHx8ICF0ZXh0dXJlciB8fCB0ZXh0dXJlci5faHdSZXBlYXRQYXRjaGVkKSByZXR1cm47XG4gIHRleHR1cmVyLl9od1JlcGVhdFBhdGNoZWQgPSB0cnVlO1xuICBjb25zdCBvcmlnUnVuID0gdGV4dHVyZXIucnVuO1xuICB0ZXh0dXJlci5ydW4gPSBmdW5jdGlvbiAoY3R4OiB1bmtub3duLCBnbzogeyBpc0Nyb3BwZWQ/OiBib29sZWFuIH0sIGVsOiB1bmtub3duKSB7XG4gICAgb3JpZ1J1bi5jYWxsKHRoaXMsIGN0eCwgZ28sIGVsKTtcbiAgICBjb25zdCBmID0gdGhpcy5mcmFtZTtcbiAgICBjb25zdCBnbFRleCA9IGY/LnNvdXJjZT8uZ2xUZXh0dXJlO1xuICAgIGNvbnN0IGh3UmVwZWF0ID1cbiAgICAgICFnby5pc0Nyb3BwZWQgJiZcbiAgICAgIGdsVGV4Py53cmFwUyA9PT0gUGhhc2VyLlRleHR1cmVzLldyYXBNb2RlLlJFUEVBVCAmJlxuICAgICAgZ2xUZXg/LndyYXBUID09PSBQaGFzZXIuVGV4dHVyZXMuV3JhcE1vZGUuUkVQRUFUICYmXG4gICAgICBmPy51MCA9PT0gMCAmJlxuICAgICAgZj8udjAgPT09IDEgJiZcbiAgICAgIGY/LnUxID09PSAxICYmXG4gICAgICBmPy52MSA9PT0gMDtcbiAgICBzdWJtaXR0ZXIuX3JlbmRlck9wdGlvbnMud3JhcEZyYW1lID0gIWh3UmVwZWF0O1xuICAgIGlmIChod1JlcGVhdCkge1xuICAgICAgY29uc3QgcSA9IHRoaXMudXZNYXRyaXgucXVhZDtcbiAgICAgIHFbMV0gPSAxIC0gcVsxXTtcbiAgICAgIHFbM10gPSAxIC0gcVszXTtcbiAgICAgIHFbNV0gPSAxIC0gcVs1XTtcbiAgICAgIHFbN10gPSAxIC0gcVs3XTtcbiAgICB9XG4gIH07XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3QoKTogUHJvbWlzZTx2b2lkPiB7XG4gIHRyeSB7XG4gICAgYXdhaXQgZG9jdW1lbnQuZm9udHMucmVhZHk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIEZhbGxiYWNrIGlmIGZvbnRzIEFQSSB1bmF2YWlsYWJsZVxuICB9XG5cbiAgY29uc3Qgc2ltID0gbmV3IFBsYW50U2ltdWxhdGlvbigpO1xuICBjb25zdCBhdWRpbyA9IG5ldyBBdWRpb0NvbnRyb2xsZXIoKTtcbiAgbmV3IEh1ZENvbnRyb2xsZXIoc2ltLCBhdWRpbyk7XG5cbiAgY29uc3QgY29udGFpbmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NhbnZhcy1jb250YWluZXInKSE7XG4gIGNvbnN0IGdhbWUgPSBuZXcgUGhhc2VyLkdhbWUoe1xuICAgIHR5cGU6IFBoYXNlci5BVVRPLFxuICAgIHBhcmVudDogY29udGFpbmVyLFxuICAgIGJhY2tncm91bmRDb2xvcjogJyMwOTEzMWInLFxuICAgIHNjYWxlOiB7XG4gICAgICBtb2RlOiBQaGFzZXIuU2NhbGUuUkVTSVpFLFxuICAgICAgd2lkdGg6IHdpbmRvdy5pbm5lcldpZHRoLFxuICAgICAgaGVpZ2h0OiB3aW5kb3cuaW5uZXJIZWlnaHQsXG4gICAgfSxcbiAgICByZW5kZXI6IHtcbiAgICAgIGFudGlhbGlhczogdHJ1ZSxcbiAgICAgIG1pcG1hcEZpbHRlcjogJ0xJTkVBUl9NSVBNQVBfTElORUFSJyxcbiAgICB9LFxuICAgIGNhbGxiYWNrczoge1xuICAgICAgcG9zdEJvb3Q6IChnOiBQaGFzZXIuR2FtZSkgPT4ge1xuICAgICAgICBlbmFibGVUaWxlU3ByaXRlSGFyZHdhcmVSZXBlYXQoZyk7XG4gICAgICAgIGcuY2FudmFzPy5hZGRFdmVudExpc3RlbmVyKCd3ZWJnbGNvbnRleHRsb3N0JywgKGUpID0+IHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIH0pO1xuICAgICAgfSxcbiAgICB9LFxuICAgIHNjZW5lOiBbUGxhbnRTY2VuZV0sXG4gIH0pO1xuXG4gIGdhbWUuc2NlbmUuc3RhcnQoJ1BsYW50U2NlbmUnLCB7IHNpbSB9KTtcblxuICB3aW5kb3cuZ2FtZSA9IHtcbiAgICBnZXQgc3RhdGUoKSB7XG4gICAgICByZXR1cm4gc2ltLmdldFNuYXBzaG90KCk7XG4gICAgfSxcbiAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICBjb25zdCBzdGVwU2l6ZSA9IDEgLyA2MDtcbiAgICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5yb3VuZChzZWNvbmRzIC8gc3RlcFNpemUpKTtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICBzaW0uc3RlcChzdGVwU2l6ZSk7XG4gICAgICB9XG4gICAgfSxcbiAgICBwYXVzZSgpIHtcbiAgICAgIHNpbS5zZXRQYXVzZWQodHJ1ZSk7XG4gICAgfSxcbiAgICByZXN1bWUoKSB7XG4gICAgICBzaW0uc2V0UGF1c2VkKGZhbHNlKTtcbiAgICB9LFxuICAgIHN0YXJ0R2FtZSgpIHtcbiAgICAgIHNpbS5zdGFydE5ld1NoaWZ0KCk7XG4gICAgfSxcbiAgICBzZWxlY3RTdGFnZShzdGFnZTogU3RhZ2VJZCB8IG51bGwpIHtcbiAgICAgIHNpbS5zZWxlY3RTdGFnZShzdGFnZSk7XG4gICAgfSxcbiAgICByZWxlYXNlV2F0ZXIoKSB7XG4gICAgICBzaW0ucmVsZWFzZVRvR3JpZCgpO1xuICAgIH0sXG4gIH07XG59XG5cbnZvaWQgYm9vdCgpO1xuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgRXZlbnRFbWl0dGVyIGZyb20gJy4vaW5kZXguanMnXG5cbmV4cG9ydCB7IEV2ZW50RW1pdHRlciB9XG5leHBvcnQgZGVmYXVsdCBFdmVudEVtaXR0ZXJcbiIsICJpbXBvcnQgRXZlbnRFbWl0dGVyIGZyb20gJ2V2ZW50ZW1pdHRlcjMnO1xuaW1wb3J0IHR5cGUgeyBQbGFudFNuYXBzaG90LCBTdGFnZUlkIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZUV2ZW50cyB7XG4gICdzdGF0ZTpjaGFuZ2VkJzogKHNuYXBzaG90OiBQbGFudFNuYXBzaG90KSA9PiB2b2lkO1xuICAnc3RhZ2U6c2VsZWN0ZWQnOiAoc3RhZ2U6IFN0YWdlSWQgfCBudWxsKSA9PiB2b2lkO1xuICAndG9hc3QnOiAocGF5bG9hZDogeyB0ZXh0OiBzdHJpbmc7IHRvbmU6ICdpbmZvJyB8ICdvaycgfCAnd2FybicgfCAnYmFkJyB9KSA9PiB2b2lkO1xuICAndmZ4OmRvc2UnOiAoc3RhZ2U6IFN0YWdlSWQsIGNvbG9ySGV4OiBudW1iZXIpID0+IHZvaWQ7XG4gICd2Zng6cmVsZWFzZSc6IChzdWNjZXNzOiBib29sZWFuKSA9PiB2b2lkO1xuICAndmZ4OmJhY2t3YXNoJzogKCkgPT4gdm9pZDtcbiAgJ3NmeCc6IChrZXk6IHN0cmluZykgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGNvbnN0IGJ1cyA9IG5ldyBFdmVudEVtaXR0ZXI8R2FtZUV2ZW50cz4oKTtcbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgdHlwZSBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcbmltcG9ydCB7IGJ1cyB9IGZyb20gJy4vZXZlbnRzJztcblxuY29uc3QgU0ZYX1RSQUNLUzogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgYmdtOiAnYXNzZXRzL2F1ZGlvL2JnbV9wbGFudC5tcDMnLFxuICB1aV9jbGljazogJ2Fzc2V0cy9hdWRpby91aV9jbGljay53YXYnLFxuICB2YWx2ZV90b2dnbGU6ICdhc3NldHMvYXVkaW8vdmFsdmVfdG9nZ2xlLndhdicsXG4gIGRyb3BfcGlwZXR0ZTogJ2Fzc2V0cy9hdWRpby9kcm9wX3BpcGV0dGUud2F2JyxcbiAgZG9zZV9hcHBseTogJ2Fzc2V0cy9hdWRpby9kb3NlX2FwcGx5LndhdicsXG4gIGJhY2t3YXNoOiAnYXNzZXRzL2F1ZGlvL2JhY2t3YXNoLndhdicsXG4gIHJlbGVhc2Vfc3VjY2VzczogJ2Fzc2V0cy9hdWRpby9yZWxlYXNlX3N1Y2Nlc3Mud2F2JyxcbiAgYWxlcnRfY2hpbWU6ICdhc3NldHMvYXVkaW8vYWxlcnRfY2hpbWUud2F2JyxcbiAgY29tcGxpYW5jZV9mYWlsOiAnYXNzZXRzL2F1ZGlvL2NvbXBsaWFuY2VfZmFpbC53YXYnLFxufTtcblxuZXhwb3J0IGNsYXNzIEF1ZGlvQ29udHJvbGxlciB7XG4gIHByaXZhdGUgYXVkaW86IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBsb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5hdWRpbyA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4zMixcbiAgICAgIHNmeFZvbHVtZTogMC43MixcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAnY2xlYXJ3YXRlcl9wcm90b2NvbF9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDQwLFxuICAgIH0pO1xuXG4gICAgYnVzLm9uKCdzZngnLCAoa2V5OiBzdHJpbmcpID0+IHtcbiAgICAgIHRoaXMucGxheVNmeChrZXkpO1xuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgaW5pdE9uR2VzdHVyZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHtcbiAgICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICAgIGF3YWl0IHRoaXMuYXVkaW8ubG9hZChTRlhfVFJBQ0tTKTtcbiAgICB9XG4gICAgaWYgKCF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjMyLCBmYWRlTXM6IDYwMCB9KTtcbiAgICB9XG4gIH1cblxuICBwbGF5U2Z4KGtleTogc3RyaW5nKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeChrZXksIHsgaml0dGVyOiAwLjA0IH0pO1xuICB9XG5cbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgIHJldHVybiBtdXRlZDtcbiAgfVxuXG4gIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuYXVkaW8uaXNNdXRlZCgpO1xuICB9XG5cbiAgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLmRpc3Bvc2UoKTtcbiAgfVxufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IGdldFdhdGVyVGludEhleCB9IGZyb20gJy4uL2NoZW1pc3RyeSc7XG5pbXBvcnQgeyBidXMgfSBmcm9tICcuLi9ldmVudHMnO1xuaW1wb3J0IHR5cGUgeyBQbGFudFNpbXVsYXRpb24gfSBmcm9tICcuLi9zaW11bGF0aW9uJztcbmltcG9ydCB0eXBlIHsgUGxhbnRTbmFwc2hvdCwgU3RhZ2VJZCB9IGZyb20gJy4uL3R5cGVzJztcblxuaW50ZXJmYWNlIFN0YWdlTm9kZSB7XG4gIGlkOiBTdGFnZUlkO1xuICBudW06IHN0cmluZztcbiAgbGFiZWw6IHN0cmluZztcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIGhpdFc6IG51bWJlcjtcbiAgaGl0SDogbnVtYmVyO1xuICBjb250YWluZXI6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHNwcml0ZTogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICB3YXRlclJlY3Q/OiBQaGFzZXIuR2FtZU9iamVjdHMuUmVjdGFuZ2xlO1xuICByaW5nR2Z4PzogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBzdGF0dXNMZWQ6IFBoYXNlci5HYW1lT2JqZWN0cy5BcmM7XG4gIG1ldHJpY1RleHQ6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBzZWxlY3Rpb25Cb3g6IFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGU7XG59XG5cbmludGVyZmFjZSBGbG93UGFydGljbGUge1xuICB0OiBudW1iZXI7IC8vIDAuLjEgYWxvbmcgcGlwZSBzZWdtZW50XG4gIHNlZ0luZGV4OiBudW1iZXI7XG4gIHNwZWVkOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBQaXBlU2VnbWVudCB7XG4gIHgxOiBudW1iZXI7XG4gIHkxOiBudW1iZXI7XG4gIHgyOiBudW1iZXI7XG4gIHkyOiBudW1iZXI7XG4gIHN0YWdlRm9yQ29sb3I6ICdpbnRha2UnIHwgJ2NvYWcnIHwgJ2ZpbHRlcicgfCAncGgnIHwgJ2NobG9yJyB8ICdyZWxlYXNlJztcbn1cblxuY29uc3QgV09STERfVyA9IDExNDA7XG5jb25zdCBXT1JMRF9IID0gNTQwO1xuXG5leHBvcnQgY2xhc3MgUGxhbnRTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHByaXZhdGUgc2ltITogUGxhbnRTaW11bGF0aW9uO1xuICBwcml2YXRlIGZsb29yVGlsZSE6IFBoYXNlci5HYW1lT2JqZWN0cy5UaWxlU3ByaXRlO1xuICBwcml2YXRlIHBpcGVHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgZmxvd0dmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBmeEdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBzdGFnZU5vZGVzID0gbmV3IE1hcDxTdGFnZUlkLCBTdGFnZU5vZGU+KCk7XG4gIHByaXZhdGUgaG92ZXJlZFN0YWdlOiBTdGFnZUlkIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGF0ZXN0U3RhdGUhOiBQbGFudFNuYXBzaG90O1xuXG4gIHByaXZhdGUgcGlwZVNlZ21lbnRzOiBQaXBlU2VnbWVudFtdID0gW107XG4gIHByaXZhdGUgcGFydGljbGVzOiBGbG93UGFydGljbGVbXSA9IFtdO1xuICBwcml2YXRlIGJ1YmJsZXM6IEFycmF5PHsgeDogbnVtYmVyOyB5OiBudW1iZXI7IHI6IG51bWJlcjsgcGhhc2U6IG51bWJlcjsgc3BlZWQ6IG51bWJlciB9PiA9IFtdO1xuICBwcml2YXRlIHB1bHNlVGltZSA9IDA7XG5cbiAgcHJpdmF0ZSBvblN0YXRlQm91bmQhOiAoc25hcDogUGxhbnRTbmFwc2hvdCkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBvbkRvc2VCb3VuZCE6IChzdGFnZTogU3RhZ2VJZCwgY29sb3JIZXg6IG51bWJlcikgPT4gdm9pZDtcbiAgcHJpdmF0ZSBvblJlbGVhc2VCb3VuZCE6IChzdWNjZXNzOiBib29sZWFuKSA9PiB2b2lkO1xuICBwcml2YXRlIG9uQmFja3dhc2hCb3VuZCE6ICgpID0+IHZvaWQ7XG4gIHByaXZhdGUgb25SZXNpemVCb3VuZCE6IChnYW1lU2l6ZTogUGhhc2VyLlN0cnVjdHMuU2l6ZSkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcih7IGtleTogJ1BsYW50U2NlbmUnIH0pO1xuICB9XG5cbiAgaW5pdChkYXRhOiB7IHNpbTogUGxhbnRTaW11bGF0aW9uIH0pOiB2b2lkIHtcbiAgICB0aGlzLnNpbSA9IGRhdGEuc2ltO1xuICAgIHRoaXMuc3RhZ2VOb2Rlcy5jbGVhcigpO1xuICAgIHRoaXMuaG92ZXJlZFN0YWdlID0gbnVsbDtcbiAgICB0aGlzLnB1bHNlVGltZSA9IDA7XG4gIH1cblxuICBwcmVsb2FkKCk6IHZvaWQge1xuICAgIHRoaXMubG9hZC5pbWFnZSgncGxhbnRfZmxvb3InLCAnYXNzZXRzL2JhY2tncm91bmRzL3BsYW50X2Zsb29yLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnYmFzaW5fZnJhbWUnLCAnYXNzZXRzL3Nwcml0ZXMvYmFzaW5fZnJhbWUucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdidWZmZXJfdGFuaycsICdhc3NldHMvc3ByaXRlcy9idWZmZXJfdGFuay5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2ZpbHRlcl9yYWNrJywgJ2Fzc2V0cy9zcHJpdGVzL2ZpbHRlcl9yYWNrLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgndmFsdmVfc3RhdGlvbicsICdhc3NldHMvc3ByaXRlcy92YWx2ZV9zdGF0aW9uLnBuZycpO1xuICB9XG5cbiAgY3JlYXRlKCk6IHZvaWQge1xuICAgIHRoaXMubGF0ZXN0U3RhdGUgPSB0aGlzLnNpbS5nZXRTbmFwc2hvdCgpO1xuXG4gICAgLy8gVGlsZWQgYXJjaGl0ZWN0dXJhbCBlbmdpbmVlcmluZyBmbG9vclxuICAgIHRoaXMuZmxvb3JUaWxlID0gdGhpcy5hZGRcbiAgICAgIC50aWxlU3ByaXRlKFdPUkxEX1cgLyAyLCBXT1JMRF9IIC8gMiwgV09STERfVyAqIDIuNCwgV09STERfSCAqIDIuNCwgJ3BsYW50X2Zsb29yJylcbiAgICAgIC5zZXRUaWxlU2NhbGUoMC4zMiwgMC4zMilcbiAgICAgIC5zZXRBbHBoYSgwLjkyKVxuICAgICAgLnNldERlcHRoKDApO1xuXG4gICAgdGhpcy5waXBlR2Z4ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCgyKTtcbiAgICB0aGlzLmZsb3dHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDMpO1xuICAgIHRoaXMuZnhHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDE1KTtcblxuICAgIHRoaXMuYnVpbGRTY2hlbWF0aWNMYXlvdXQoKTtcbiAgICB0aGlzLmluaXRQYXJ0aWNsZXMoKTtcbiAgICB0aGlzLmRyYXdTdGF0aWNQaXBlcygpO1xuXG4gICAgLy8gQmFja2dyb3VuZCBjbGljayBjbGVhcnMgc3RhZ2Ugc2VsZWN0aW9uXG4gICAgdGhpcy5pbnB1dC5vbigncG9pbnRlcmRvd24nLCAoX3B0cjogUGhhc2VyLklucHV0LlBvaW50ZXIsIGN1cnJlbnRseU92ZXI6IFBoYXNlci5HYW1lT2JqZWN0cy5HYW1lT2JqZWN0W10pID0+IHtcbiAgICAgIGlmIChjdXJyZW50bHlPdmVyLmxlbmd0aCA9PT0gMCAmJiB0aGlzLmxhdGVzdFN0YXRlLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICAgIHRoaXMuc2ltLnNlbGVjdFN0YWdlKG51bGwpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgLy8gRXZlbnQgbGlzdGVuZXJzXG4gICAgdGhpcy5vblN0YXRlQm91bmQgPSAoc25hcDogUGxhbnRTbmFwc2hvdCkgPT4ge1xuICAgICAgdGhpcy5sYXRlc3RTdGF0ZSA9IHNuYXA7XG4gICAgICB0aGlzLnN5bmNWaXN1YWxzKCk7XG4gICAgICB0aGlzLnVwZGF0ZUNhbWVyYUZyYW1pbmcodGhpcy5zY2FsZS53aWR0aCwgdGhpcy5zY2FsZS5oZWlnaHQpO1xuICAgIH07XG4gICAgdGhpcy5vbkRvc2VCb3VuZCA9IChzdGFnZTogU3RhZ2VJZCwgY29sb3JIZXg6IG51bWJlcikgPT4ge1xuICAgICAgdGhpcy5zcGF3bkRvc2VSaXBwbGUoc3RhZ2UsIGNvbG9ySGV4KTtcbiAgICB9O1xuICAgIHRoaXMub25SZWxlYXNlQm91bmQgPSAoc3VjY2VzczogYm9vbGVhbikgPT4ge1xuICAgICAgdGhpcy5zcGF3blJlbGVhc2VCdXJzdChzdWNjZXNzKTtcbiAgICB9O1xuICAgIHRoaXMub25CYWNrd2FzaEJvdW5kID0gKCkgPT4ge1xuICAgICAgdGhpcy5zcGF3bkRvc2VSaXBwbGUoJ2ZpbHRyYXRpb24nLCAweDM4YmRmOCk7XG4gICAgfTtcbiAgICB0aGlzLm9uUmVzaXplQm91bmQgPSAoZ2FtZVNpemU6IFBoYXNlci5TdHJ1Y3RzLlNpemUpID0+IHtcbiAgICAgIHRoaXMudXBkYXRlQ2FtZXJhRnJhbWluZyhnYW1lU2l6ZS53aWR0aCwgZ2FtZVNpemUuaGVpZ2h0KTtcbiAgICB9O1xuXG4gICAgYnVzLm9uKCdzdGF0ZTpjaGFuZ2VkJywgdGhpcy5vblN0YXRlQm91bmQpO1xuICAgIGJ1cy5vbigndmZ4OmRvc2UnLCB0aGlzLm9uRG9zZUJvdW5kKTtcbiAgICBidXMub24oJ3ZmeDpyZWxlYXNlJywgdGhpcy5vblJlbGVhc2VCb3VuZCk7XG4gICAgYnVzLm9uKCd2Zng6YmFja3dhc2gnLCB0aGlzLm9uQmFja3dhc2hCb3VuZCk7XG4gICAgdGhpcy5zY2FsZS5vbigncmVzaXplJywgdGhpcy5vblJlc2l6ZUJvdW5kKTtcblxuICAgIHRoaXMuZXZlbnRzLm9uY2UoJ3NodXRkb3duJywgKCkgPT4ge1xuICAgICAgYnVzLm9mZignc3RhdGU6Y2hhbmdlZCcsIHRoaXMub25TdGF0ZUJvdW5kKTtcbiAgICAgIGJ1cy5vZmYoJ3ZmeDpkb3NlJywgdGhpcy5vbkRvc2VCb3VuZCk7XG4gICAgICBidXMub2ZmKCd2Zng6cmVsZWFzZScsIHRoaXMub25SZWxlYXNlQm91bmQpO1xuICAgICAgYnVzLm9mZigndmZ4OmJhY2t3YXNoJywgdGhpcy5vbkJhY2t3YXNoQm91bmQpO1xuICAgICAgdGhpcy5zY2FsZS5vZmYoJ3Jlc2l6ZScsIHRoaXMub25SZXNpemVCb3VuZCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnN5bmNWaXN1YWxzKCk7XG4gICAgdGhpcy51cGRhdGVDYW1lcmFGcmFtaW5nKHRoaXMuc2NhbGUud2lkdGgsIHRoaXMuc2NhbGUuaGVpZ2h0KTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRTY2hlbWF0aWNMYXlvdXQoKTogdm9pZCB7XG4gICAgLy8gMi1yb3cgTGVmdC10by1SaWdodCBzY2hlbWF0aWM6XG4gICAgLy8gUm93IDEgKHkgPSAxNDgpOiBTdGFnZSAxIEludGFrZS9CdWZmZXIgKDE5NSkgLT4gU3RhZ2UgMiBDb2FndWxhdGlvbiAoNTcwKSAtPiBTdGFnZSAzIE1pY3JvZmlsdHJhdGlvbiAoOTQ1KVxuICAgIC8vIFJvdyAyICh5ID0gMzkyKTogU3RhZ2UgNCBwSCBOZXV0cmFsaXphdGlvbiAoMTk1KSAtPiBTdGFnZSA1IENobG9yaW5hdGlvbiAoNTcwKSAtPiBTdGFnZSA2IEdyaWQgUmVsZWFzZSAoOTQ1KVxuICAgIGNvbnN0IHJvdzFZID0gMTQ2O1xuICAgIGNvbnN0IHJvdzJZID0gMzkyO1xuICAgIGNvbnN0IGNvbDFYID0gMTk1O1xuICAgIGNvbnN0IGNvbDJYID0gNTcwO1xuICAgIGNvbnN0IGNvbDNYID0gOTQ1O1xuXG4gICAgdGhpcy5waXBlU2VnbWVudHMgPSBbXG4gICAgICAvLyBSYXcgaW50YWtlIGhlYWRlciBlbnRlcmluZyBTdGFnZSAxXG4gICAgICB7IHgxOiAyMCwgeTE6IHJvdzFZLCB4MjogY29sMVggLSA4OCwgeTI6IHJvdzFZLCBzdGFnZUZvckNvbG9yOiAnaW50YWtlJyB9LFxuICAgICAgLy8gU3RhZ2UgMSAtPiBTdGFnZSAyXG4gICAgICB7IHgxOiBjb2wxWCArIDg4LCB5MTogcm93MVksIHgyOiBjb2wyWCAtIDExNSwgeTI6IHJvdzFZLCBzdGFnZUZvckNvbG9yOiAnaW50YWtlJyB9LFxuICAgICAgLy8gU3RhZ2UgMiAtPiBTdGFnZSAzXG4gICAgICB7IHgxOiBjb2wyWCArIDExNSwgeTE6IHJvdzFZLCB4MjogY29sM1ggLSAxMDIsIHkyOiByb3cxWSwgc3RhZ2VGb3JDb2xvcjogJ2NvYWcnIH0sXG4gICAgICAvLyBNaWQtY2hhbm5lbCByZXR1cm4gY29uZHVpdDogU3RhZ2UgMyByaWdodCAtPiBkb3duIC0+IGFjcm9zcyAtPiBkb3duIC0+IFN0YWdlIDQgbGVmdFxuICAgICAgeyB4MTogY29sM1ggKyAxMDIsIHkxOiByb3cxWSwgeDI6IDEwOTgsIHkyOiByb3cxWSwgc3RhZ2VGb3JDb2xvcjogJ2ZpbHRlcicgfSxcbiAgICAgIHsgeDE6IDEwOTgsIHkxOiByb3cxWSwgeDI6IDEwOTgsIHkyOiAyNjgsIHN0YWdlRm9yQ29sb3I6ICdmaWx0ZXInIH0sXG4gICAgICB7IHgxOiAxMDk4LCB5MTogMjY4LCB4MjogNDIsIHkyOiAyNjgsIHN0YWdlRm9yQ29sb3I6ICdmaWx0ZXInIH0sXG4gICAgICB7IHgxOiA0MiwgeTE6IDI2OCwgeDI6IDQyLCB5Mjogcm93MlksIHN0YWdlRm9yQ29sb3I6ICdmaWx0ZXInIH0sXG4gICAgICB7IHgxOiA0MiwgeTE6IHJvdzJZLCB4MjogY29sMVggLSAxMTUsIHkyOiByb3cyWSwgc3RhZ2VGb3JDb2xvcjogJ2ZpbHRlcicgfSxcbiAgICAgIC8vIFN0YWdlIDQgLT4gU3RhZ2UgNVxuICAgICAgeyB4MTogY29sMVggKyAxMTUsIHkxOiByb3cyWSwgeDI6IGNvbDJYIC0gMTE1LCB5Mjogcm93MlksIHN0YWdlRm9yQ29sb3I6ICdwaCcgfSxcbiAgICAgIC8vIFN0YWdlIDUgLT4gU3RhZ2UgNlxuICAgICAgeyB4MTogY29sMlggKyAxMTUsIHkxOiByb3cyWSwgeDI6IGNvbDNYIC0gMTA2LCB5Mjogcm93MlksIHN0YWdlRm9yQ29sb3I6ICdjaGxvcicgfSxcbiAgICAgIC8vIFN0YWdlIDYgLT4gTXVuaWNpcGFsIEdyaWQgT3V0ZmFsbFxuICAgICAgeyB4MTogY29sM1ggKyAxMDYsIHkxOiByb3cyWSwgeDI6IDExMjYsIHkyOiByb3cyWSwgc3RhZ2VGb3JDb2xvcjogJ3JlbGVhc2UnIH0sXG4gICAgXTtcblxuICAgIHRoaXMuY3JlYXRlU3RhZ2VOb2RlKHtcbiAgICAgIGlkOiAnaW50YWtlJyxcbiAgICAgIG51bTogJzAxJyxcbiAgICAgIGxhYmVsOiAnSU5UQUtFICYgU1VSR0UgQlVGRkVSJyxcbiAgICAgIHg6IGNvbDFYLFxuICAgICAgeTogcm93MVksXG4gICAgICBzcHJpdGVLZXk6ICdidWZmZXJfdGFuaycsXG4gICAgICBzY2FsZTogMC40LFxuICAgICAgaGl0VzogMjEwLFxuICAgICAgaGl0SDogMTg1LFxuICAgICAgaGFzUmluZzogdHJ1ZSxcbiAgICB9KTtcblxuICAgIHRoaXMuY3JlYXRlU3RhZ2VOb2RlKHtcbiAgICAgIGlkOiAnY29hZ3VsYXRpb24nLFxuICAgICAgbnVtOiAnMDInLFxuICAgICAgbGFiZWw6ICdDT0FHVUxBVElPTiBCQVNJTicsXG4gICAgICB4OiBjb2wyWCxcbiAgICAgIHk6IHJvdzFZLFxuICAgICAgc3ByaXRlS2V5OiAnYmFzaW5fZnJhbWUnLFxuICAgICAgc2NhbGU6IDAuNTIsXG4gICAgICBoaXRXOiAyNDUsXG4gICAgICBoaXRIOiAxODUsXG4gICAgICBoYXNXYXRlcjogdHJ1ZSxcbiAgICB9KTtcblxuICAgIHRoaXMuY3JlYXRlU3RhZ2VOb2RlKHtcbiAgICAgIGlkOiAnZmlsdHJhdGlvbicsXG4gICAgICBudW06ICcwMycsXG4gICAgICBsYWJlbDogJ01JQ1JPRklMVFJBVElPTiBSQUNLJyxcbiAgICAgIHg6IGNvbDNYLFxuICAgICAgeTogcm93MVksXG4gICAgICBzcHJpdGVLZXk6ICdmaWx0ZXJfcmFjaycsXG4gICAgICBzY2FsZTogMC41NixcbiAgICAgIGhpdFc6IDIzNSxcbiAgICAgIGhpdEg6IDE3NSxcbiAgICB9KTtcblxuICAgIHRoaXMuY3JlYXRlU3RhZ2VOb2RlKHtcbiAgICAgIGlkOiAncGgnLFxuICAgICAgbnVtOiAnMDQnLFxuICAgICAgbGFiZWw6ICdwSCBORVVUUkFMSVpBVElPTicsXG4gICAgICB4OiBjb2wxWCxcbiAgICAgIHk6IHJvdzJZLFxuICAgICAgc3ByaXRlS2V5OiAnYmFzaW5fZnJhbWUnLFxuICAgICAgc2NhbGU6IDAuNTIsXG4gICAgICBoaXRXOiAyNDUsXG4gICAgICBoaXRIOiAxODUsXG4gICAgICBoYXNXYXRlcjogdHJ1ZSxcbiAgICB9KTtcblxuICAgIHRoaXMuY3JlYXRlU3RhZ2VOb2RlKHtcbiAgICAgIGlkOiAnY2hsb3JpbmF0aW9uJyxcbiAgICAgIG51bTogJzA1JyxcbiAgICAgIGxhYmVsOiAnQUVSQVRJT04gJiBDSExPUklOQVRJT04nLFxuICAgICAgeDogY29sMlgsXG4gICAgICB5OiByb3cyWSxcbiAgICAgIHNwcml0ZUtleTogJ2Jhc2luX2ZyYW1lJyxcbiAgICAgIHNjYWxlOiAwLjUyLFxuICAgICAgaGl0VzogMjQ1LFxuICAgICAgaGl0SDogMTg1LFxuICAgICAgaGFzV2F0ZXI6IHRydWUsXG4gICAgfSk7XG5cbiAgICB0aGlzLmNyZWF0ZVN0YWdlTm9kZSh7XG4gICAgICBpZDogJ3JlbGVhc2UnLFxuICAgICAgbnVtOiAnMDYnLFxuICAgICAgbGFiZWw6ICdNVU5JQ0lQQUwgR1JJRCBWQUxWRScsXG4gICAgICB4OiBjb2wzWCxcbiAgICAgIHk6IHJvdzJZLFxuICAgICAgc3ByaXRlS2V5OiAndmFsdmVfc3RhdGlvbicsXG4gICAgICBzY2FsZTogMC41NCxcbiAgICAgIGhpdFc6IDIzNSxcbiAgICAgIGhpdEg6IDE3NSxcbiAgICB9KTtcblxuICAgIC8vIFNjaGVtYXRpYyBpbnRha2UgLyBvdXRmYWxsIGVuZCBsYWJlbHNcbiAgICB0aGlzLmFkZFxuICAgICAgLnRleHQoMTYsIHJvdzFZIC0gNDYsICdSQVcgUlVOT0ZGIElOIFx1MjVCQScsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ0NoYWtyYVBldGNoLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICcxMnB4JyxcbiAgICAgICAgY29sb3I6ICcjZjU5ZTBiJyxcbiAgICAgICAgYmFja2dyb3VuZENvbG9yOiAncmdiYSg5LCAyMCwgMzAsIDAuODgpJyxcbiAgICAgICAgcGFkZGluZzogeyB4OiA2LCB5OiAzIH0sXG4gICAgICB9KVxuICAgICAgLnNldERlcHRoKDYpO1xuXG4gICAgdGhpcy5hZGRcbiAgICAgIC50ZXh0KDExMjQsIHJvdzJZIC0gNTQsICdcdTI1QkEgTVVOSUNJUEFMIEdSSUQnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdDaGFrcmFQZXRjaCwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICAgIGNvbG9yOiAnIzM0ZDM5OScsXG4gICAgICAgIGJhY2tncm91bmRDb2xvcjogJ3JnYmEoOSwgMjAsIDMwLCAwLjg4KScsXG4gICAgICAgIHBhZGRpbmc6IHsgeDogNiwgeTogMyB9LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMSwgMClcbiAgICAgIC5zZXREZXB0aCg2KTtcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlU3RhZ2VOb2RlKGNmZzoge1xuICAgIGlkOiBTdGFnZUlkO1xuICAgIG51bTogc3RyaW5nO1xuICAgIGxhYmVsOiBzdHJpbmc7XG4gICAgeDogbnVtYmVyO1xuICAgIHk6IG51bWJlcjtcbiAgICBzcHJpdGVLZXk6IHN0cmluZztcbiAgICBzY2FsZTogbnVtYmVyO1xuICAgIGhpdFc6IG51bWJlcjtcbiAgICBoaXRIOiBudW1iZXI7XG4gICAgaGFzV2F0ZXI/OiBib29sZWFuO1xuICAgIGhhc1Jpbmc/OiBib29sZWFuO1xuICB9KTogdm9pZCB7XG4gICAgY29uc3QgY29udGFpbmVyID0gdGhpcy5hZGQuY29udGFpbmVyKGNmZy54LCBjZmcueSkuc2V0RGVwdGgoNSk7XG5cbiAgICBjb25zdCBzZWxlY3Rpb25Cb3ggPSB0aGlzLmFkZFxuICAgICAgLnJlY3RhbmdsZSgwLCAwLCBjZmcuaGl0VywgY2ZnLmhpdEgsIDB4MzhiZGY4LCAwLjA2KVxuICAgICAgLnNldFN0cm9rZVN0eWxlKDIsIDB4MzhiZGY4LCAwLjI1KTtcbiAgICBjb250YWluZXIuYWRkKHNlbGVjdGlvbkJveCk7XG5cbiAgICBjb25zdCBzcHJpdGUgPSB0aGlzLmFkZC5pbWFnZSgwLCAwLCBjZmcuc3ByaXRlS2V5KS5zZXRTY2FsZShjZmcuc2NhbGUpO1xuICAgIGNvbnRhaW5lci5hZGQoc3ByaXRlKTtcblxuICAgIGxldCB3YXRlclJlY3Q6IFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGUgfCB1bmRlZmluZWQ7XG4gICAgaWYgKGNmZy5oYXNXYXRlcikge1xuICAgICAgLy8gUmVjZXNzZWQgaW50ZXJpb3IgY2F2aXR5IG9mIGJhc2luX2ZyYW1lLnBuZyAoc2NhbGVkIGJ5IDAuNTIpXG4gICAgICB3YXRlclJlY3QgPSB0aGlzLmFkZFxuICAgICAgICAucmVjdGFuZ2xlKDAsIDEwLCAxNDYsIDkyLCAweDE2YjhkOCwgMC41OClcbiAgICAgICAgLnNldFN0cm9rZVN0eWxlKDEsIDB4N2RkM2ZjLCAwLjQ1KTtcbiAgICAgIGNvbnRhaW5lci5hZGQod2F0ZXJSZWN0KTtcbiAgICB9XG5cbiAgICBsZXQgcmluZ0dmeDogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzIHwgdW5kZWZpbmVkO1xuICAgIGlmIChjZmcuaGFzUmluZykge1xuICAgICAgcmluZ0dmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgICBjb250YWluZXIuYWRkKHJpbmdHZngpO1xuICAgIH1cblxuICAgIC8vIEhlYWRlciBiYWRnZSBwbGF0ZSBhYm92ZSBlcXVpcG1lbnRcbiAgICBjb25zdCBwbGF0ZSA9IHRoaXMuYWRkXG4gICAgICAucmVjdGFuZ2xlKDAsIC1jZmcuaGl0SCAvIDIgKyAxMiwgY2ZnLmhpdFcgLSAxMCwgMjQsIDB4MDkxNjIyLCAwLjkyKVxuICAgICAgLnNldFN0cm9rZVN0eWxlKDEsIDB4MzhiZGY4LCAwLjQ1KTtcbiAgICBjb250YWluZXIuYWRkKHBsYXRlKTtcblxuICAgIGNvbnN0IHN0YXR1c0xlZCA9IHRoaXMuYWRkLmNpcmNsZSgtY2ZnLmhpdFcgLyAyICsgMTgsIC1jZmcuaGl0SCAvIDIgKyAxMiwgNSwgMHhmNTllMGIpO1xuICAgIGNvbnRhaW5lci5hZGQoc3RhdHVzTGVkKTtcblxuICAgIGNvbnN0IHRpdGxlVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgtY2ZnLmhpdFcgLyAyICsgMzAsIC1jZmcuaGl0SCAvIDIgKyAxMiwgYCR7Y2ZnLm51bX0gJHtjZmcubGFiZWx9YCwge1xuICAgICAgICBmb250RmFtaWx5OiAnQ2hha3JhUGV0Y2gsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgICBjb2xvcjogJyNlNmY0ZmEnLFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMCwgMC41KTtcbiAgICBjb250YWluZXIuYWRkKHRpdGxlVGV4dCk7XG5cbiAgICAvLyBMaXZlIG1ldHJpYyByZWFkb3V0IHBsYXRlIGF0IGJvdHRvbSBvZiBlcXVpcG1lbnRcbiAgICBjb25zdCBtZXRyaWNQbGF0ZSA9IHRoaXMuYWRkXG4gICAgICAucmVjdGFuZ2xlKDAsIGNmZy5oaXRIIC8gMiAtIDEzLCBjZmcuaGl0VyAtIDIyLCAyMiwgMHgwOTE2MjIsIDAuOTIpXG4gICAgICAuc2V0U3Ryb2tlU3R5bGUoMSwgMHgzOGJkZjgsIDAuMzUpO1xuICAgIGNvbnRhaW5lci5hZGQobWV0cmljUGxhdGUpO1xuXG4gICAgY29uc3QgbWV0cmljVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCBjZmcuaGl0SCAvIDIgLSAxMywgJy0tJywge1xuICAgICAgICBmb250RmFtaWx5OiAnU3BhY2VNb25vLCBtb25vc3BhY2UnLFxuICAgICAgICBmb250U2l6ZTogJzExcHgnLFxuICAgICAgICBjb2xvcjogJyNiYWU2ZmQnLFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpO1xuICAgIGNvbnRhaW5lci5hZGQobWV0cmljVGV4dCk7XG5cbiAgICAvLyBJbnRlcmFjdGl2ZSB6b25lXG4gICAgY29uc3QgaGl0Wm9uZSA9IHRoaXMuYWRkXG4gICAgICAuem9uZSgwLCAwLCBjZmcuaGl0VywgY2ZnLmhpdEgpXG4gICAgICAuc2V0SW50ZXJhY3RpdmUoeyB1c2VIYW5kQ3Vyc29yOiB0cnVlIH0pO1xuICAgIGNvbnRhaW5lci5hZGQoaGl0Wm9uZSk7XG5cbiAgICBoaXRab25lLm9uKCdwb2ludGVyb3ZlcicsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLmxhdGVzdFN0YXRlLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICB0aGlzLmhvdmVyZWRTdGFnZSA9IGNmZy5pZDtcbiAgICAgIHRoaXMuc3luY1Zpc3VhbHMoKTtcbiAgICB9KTtcbiAgICBoaXRab25lLm9uKCdwb2ludGVyb3V0JywgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMuaG92ZXJlZFN0YWdlID09PSBjZmcuaWQpIHtcbiAgICAgICAgdGhpcy5ob3ZlcmVkU3RhZ2UgPSBudWxsO1xuICAgICAgICB0aGlzLnN5bmNWaXN1YWxzKCk7XG4gICAgICB9XG4gICAgfSk7XG4gICAgaGl0Wm9uZS5vbigncG9pbnRlcmRvd24nLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5sYXRlc3RTdGF0ZS5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgICB0aGlzLnNpbS5zZWxlY3RTdGFnZShjZmcuaWQpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgdGhpcy5zdGFnZU5vZGVzLnNldChjZmcuaWQsIHtcbiAgICAgIGlkOiBjZmcuaWQsXG4gICAgICBudW06IGNmZy5udW0sXG4gICAgICBsYWJlbDogY2ZnLmxhYmVsLFxuICAgICAgeDogY2ZnLngsXG4gICAgICB5OiBjZmcueSxcbiAgICAgIGhpdFc6IGNmZy5oaXRXLFxuICAgICAgaGl0SDogY2ZnLmhpdEgsXG4gICAgICBjb250YWluZXIsXG4gICAgICBzcHJpdGUsXG4gICAgICB3YXRlclJlY3QsXG4gICAgICByaW5nR2Z4LFxuICAgICAgc3RhdHVzTGVkLFxuICAgICAgbWV0cmljVGV4dCxcbiAgICAgIHNlbGVjdGlvbkJveCxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgaW5pdFBhcnRpY2xlcygpOiB2b2lkIHtcbiAgICB0aGlzLnBhcnRpY2xlcyA9IFtdO1xuICAgIHRoaXMucGlwZVNlZ21lbnRzLmZvckVhY2goKHNlZywgaWR4KSA9PiB7XG4gICAgICBjb25zdCBsZW4gPSBQaGFzZXIuTWF0aC5EaXN0YW5jZS5CZXR3ZWVuKHNlZy54MSwgc2VnLnkxLCBzZWcueDIsIHNlZy55Mik7XG4gICAgICBjb25zdCBjb3VudCA9IE1hdGgubWF4KDIsIE1hdGgucm91bmQobGVuIC8gNDYpKTtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgICB0OiBpIC8gY291bnQsXG4gICAgICAgICAgc2VnSW5kZXg6IGlkeCxcbiAgICAgICAgICBzcGVlZDogNzIgLyBNYXRoLm1heCg0MCwgbGVuKSxcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ1YmJsZXMgPSBbXTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDE4OyBpKyspIHtcbiAgICAgIHRoaXMuYnViYmxlcy5wdXNoKHtcbiAgICAgICAgeDogKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTI2LFxuICAgICAgICB5OiAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiA3NCxcbiAgICAgICAgcjogMiArIE1hdGgucmFuZG9tKCkgKiAyLjUsXG4gICAgICAgIHBoYXNlOiBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDIsXG4gICAgICAgIHNwZWVkOiAxLjggKyBNYXRoLnJhbmRvbSgpICogMS42LFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U3RhdGljUGlwZXMoKTogdm9pZCB7XG4gICAgdGhpcy5waXBlR2Z4LmNsZWFyKCk7XG4gICAgLy8gT3V0ZXIgZGFyayBjYXNpbmdcbiAgICB0aGlzLnBpcGVHZngubGluZVN0eWxlKDE4LCAweDBiMWEyNiwgMC45NSk7XG4gICAgZm9yIChjb25zdCBzZWcgb2YgdGhpcy5waXBlU2VnbWVudHMpIHtcbiAgICAgIHRoaXMucGlwZUdmeC5saW5lQmV0d2VlbihzZWcueDEsIHNlZy55MSwgc2VnLngyLCBzZWcueTIpO1xuICAgIH1cbiAgICAvLyBNZXRhbGxpYyBwaXBlIHJpbVxuICAgIHRoaXMucGlwZUdmeC5saW5lU3R5bGUoMTQsIDB4MjY0NDU5LCAwLjk1KTtcbiAgICBmb3IgKGNvbnN0IHNlZyBvZiB0aGlzLnBpcGVTZWdtZW50cykge1xuICAgICAgdGhpcy5waXBlR2Z4LmxpbmVCZXR3ZWVuKHNlZy54MSwgc2VnLnkxLCBzZWcueDIsIHNlZy55Mik7XG4gICAgfVxuICAgIC8vIFRyYW5zbHVjZW50IGludGVyaW9yIGJvcmVcbiAgICB0aGlzLnBpcGVHZngubGluZVN0eWxlKDgsIDB4MGYyYjNkLCAwLjk1KTtcbiAgICBmb3IgKGNvbnN0IHNlZyBvZiB0aGlzLnBpcGVTZWdtZW50cykge1xuICAgICAgdGhpcy5waXBlR2Z4LmxpbmVCZXR3ZWVuKHNlZy54MSwgc2VnLnkxLCBzZWcueDIsIHNlZy55Mik7XG4gICAgfVxuICAgIC8vIFBpcGUgZWxib3cgam9pbnRzXG4gICAgdGhpcy5waXBlR2Z4LmZpbGxTdHlsZSgweDM4NWU3OCwgMSk7XG4gICAgY29uc3QgZWxib3dzID0gW1xuICAgICAgWzEwOTgsIDE0Nl0sXG4gICAgICBbMTA5OCwgMjY4XSxcbiAgICAgIFs0MiwgMjY4XSxcbiAgICAgIFs0MiwgMzkyXSxcbiAgICBdO1xuICAgIGZvciAoY29uc3QgW2V4LCBleV0gb2YgZWxib3dzKSB7XG4gICAgICB0aGlzLnBpcGVHZnguZmlsbENpcmNsZShleCwgZXksIDEwKTtcbiAgICAgIHRoaXMucGlwZUdmeC5maWxsU3R5bGUoMHgwZjJiM2QsIDEpO1xuICAgICAgdGhpcy5waXBlR2Z4LmZpbGxDaXJjbGUoZXgsIGV5LCA1KTtcbiAgICAgIHRoaXMucGlwZUdmeC5maWxsU3R5bGUoMHgzODVlNzgsIDEpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3luY1Zpc3VhbHMoKTogdm9pZCB7XG4gICAgY29uc3QgcyA9IHRoaXMubGF0ZXN0U3RhdGU7XG4gICAgaWYgKCFzKSByZXR1cm47XG5cbiAgICBjb25zdCB3YXRlclRpbnQgPSBnZXRXYXRlclRpbnRIZXgocy53YXRlci50dXJiaWRpdHksIHMud2F0ZXIucGgpO1xuICAgIGNvbnN0IGNvYWdUaW50ID0gZ2V0V2F0ZXJUaW50SGV4KHMud2F0ZXIudHVyYmlkaXR5LCA3LjApO1xuICAgIGNvbnN0IGNobG9yVGludCA9IHMuY29tcGxpYW5jZS5hbGxTYWZlID8gMHgxMGI5ODEgOiB3YXRlclRpbnQ7XG5cbiAgICBmb3IgKGNvbnN0IG5vZGUgb2YgdGhpcy5zdGFnZU5vZGVzLnZhbHVlcygpKSB7XG4gICAgICBjb25zdCBzZWxlY3RlZCA9IHMuc2VsZWN0ZWRTdGFnZSA9PT0gbm9kZS5pZDtcbiAgICAgIGNvbnN0IGhvdmVyZWQgPSB0aGlzLmhvdmVyZWRTdGFnZSA9PT0gbm9kZS5pZDtcblxuICAgICAgbGV0IGxlZENvbG9yID0gMHhmNTllMGI7XG4gICAgICBsZXQgbWV0cmljID0gJyc7XG5cbiAgICAgIHN3aXRjaCAobm9kZS5pZCkge1xuICAgICAgICBjYXNlICdpbnRha2UnOiB7XG4gICAgICAgICAgY29uc3QgZGFuZ2VyID0gcy5iYXNpbkZpbGwgPiA4MCB8fCAocy5pc1N1cmdlICYmICFzLmRpdmVyc2lvbk9wZW4pO1xuICAgICAgICAgIGxlZENvbG9yID0gZGFuZ2VyID8gMHhlZjQ0NDQgOiBzLmRpdmVyc2lvbk9wZW4gPyAweDM4YmRmOCA6IDB4MTBiOTgxO1xuICAgICAgICAgIG1ldHJpYyA9IGBMVkwgJHtNYXRoLnJvdW5kKHMuYmFzaW5GaWxsKX0lIHwgQlVGICR7TWF0aC5yb3VuZChzLmJ1ZmZlckZpbGwpfSVgO1xuICAgICAgICAgIGlmIChub2RlLnJpbmdHZngpIHtcbiAgICAgICAgICAgIG5vZGUucmluZ0dmeC5jbGVhcigpO1xuICAgICAgICAgICAgY29uc3QgZnJhYyA9IE1hdGgubWluKDEsIHMuYnVmZmVyRmlsbCAvIDEwMCk7XG4gICAgICAgICAgICBpZiAoZnJhYyA+IDAuMDEpIHtcbiAgICAgICAgICAgICAgbm9kZS5yaW5nR2Z4LmxpbmVTdHlsZSg2LCBzLmRpdmVyc2lvbk9wZW4gPyAweDM4YmRmOCA6IDB4ZjU5ZTBiLCAwLjkpO1xuICAgICAgICAgICAgICBub2RlLnJpbmdHZnguYmVnaW5QYXRoKCk7XG4gICAgICAgICAgICAgIG5vZGUucmluZ0dmeC5hcmMoXG4gICAgICAgICAgICAgICAgMCxcbiAgICAgICAgICAgICAgICAwLFxuICAgICAgICAgICAgICAgIDU0LFxuICAgICAgICAgICAgICAgIC1NYXRoLlBJIC8gMixcbiAgICAgICAgICAgICAgICAtTWF0aC5QSSAvIDIgKyBNYXRoLlBJICogMiAqIGZyYWMsXG4gICAgICAgICAgICAgICAgZmFsc2VcbiAgICAgICAgICAgICAgKTtcbiAgICAgICAgICAgICAgbm9kZS5yaW5nR2Z4LnN0cm9rZVBhdGgoKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIH1cbiAgICAgICAgY2FzZSAnY29hZ3VsYXRpb24nOlxuICAgICAgICAgIGxlZENvbG9yID0gcy5jb21wbGlhbmNlLnR1cmJpZGl0eU9rXG4gICAgICAgICAgICA/IDB4MTBiOTgxXG4gICAgICAgICAgICA6IHMuY29hZy5kb3NlZFxuICAgICAgICAgICAgICA/IDB4MzhiZGY4XG4gICAgICAgICAgICAgIDogMHhmNTllMGI7XG4gICAgICAgICAgbWV0cmljID0gYFRVUkIgJHtzLndhdGVyLnR1cmJpZGl0eS50b0ZpeGVkKDIpfSBOVFVgO1xuICAgICAgICAgIGlmIChub2RlLndhdGVyUmVjdCkge1xuICAgICAgICAgICAgbm9kZS53YXRlclJlY3Quc2V0RmlsbFN0eWxlKGNvYWdUaW50LCAwLjYyKTtcbiAgICAgICAgICB9XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIGNhc2UgJ2ZpbHRyYXRpb24nOlxuICAgICAgICAgIGxlZENvbG9yID0gcy5iYWNrd2FzaGluZ1xuICAgICAgICAgICAgPyAweDM4YmRmOFxuICAgICAgICAgICAgOiBzLmZpbHRlckZvdWxpbmcgPj0gNzVcbiAgICAgICAgICAgICAgPyAweGVmNDQ0NFxuICAgICAgICAgICAgICA6IHMuZmlsdGVyRm91bGluZyA+PSA0NVxuICAgICAgICAgICAgICAgID8gMHhmNTllMGJcbiAgICAgICAgICAgICAgICA6IDB4MTBiOTgxO1xuICAgICAgICAgIG1ldHJpYyA9IHMuYmFja3dhc2hpbmdcbiAgICAgICAgICAgID8gYEJBQ0tXQVNIICR7TWF0aC5yb3VuZChzLmJhY2t3YXNoUHJvZ3Jlc3MgKiAxMDApfSVgXG4gICAgICAgICAgICA6IGBGT1VMSU5HICR7TWF0aC5yb3VuZChzLmZpbHRlckZvdWxpbmcpfSVgO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICBjYXNlICdwaCc6XG4gICAgICAgICAgbGVkQ29sb3IgPSBzLmNvbXBsaWFuY2UucGhPayA/IDB4MTBiOTgxIDogMHhmNTllMGI7XG4gICAgICAgICAgbWV0cmljID0gYHBIICR7cy53YXRlci5waC50b0ZpeGVkKDIpfSAoJHtzLmNvbXBsaWFuY2UucGhPayA/ICdPSycgOiBzLndhdGVyLnBoIDwgNi41ID8gJ0FDSUQnIDogJ0JBU0UnfSlgO1xuICAgICAgICAgIGlmIChub2RlLndhdGVyUmVjdCkge1xuICAgICAgICAgICAgbm9kZS53YXRlclJlY3Quc2V0RmlsbFN0eWxlKHdhdGVyVGludCwgMC42Mik7XG4gICAgICAgICAgfVxuICAgICAgICAgIGJyZWFrO1xuICAgICAgICBjYXNlICdjaGxvcmluYXRpb24nOlxuICAgICAgICAgIGxlZENvbG9yID1cbiAgICAgICAgICAgIHMuY29tcGxpYW5jZS5kb09rICYmIHMuY29tcGxpYW5jZS5jaGxvcmluZU9rID8gMHgxMGI5ODEgOiAweGY1OWUwYjtcbiAgICAgICAgICBtZXRyaWMgPSBgRE8gJHtzLndhdGVyLmRpc3NvbHZlZE94eWdlbi50b0ZpeGVkKDEpfSB8IENsXHUyMDgyICR7cy53YXRlci5jaGxvcmluZS50b0ZpeGVkKDIpfWA7XG4gICAgICAgICAgaWYgKG5vZGUud2F0ZXJSZWN0KSB7XG4gICAgICAgICAgICBub2RlLndhdGVyUmVjdC5zZXRGaWxsU3R5bGUoY2hsb3JUaW50LCAwLjU2KTtcbiAgICAgICAgICB9XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIGNhc2UgJ3JlbGVhc2UnOlxuICAgICAgICAgIGxlZENvbG9yID0gcy5jb21wbGlhbmNlLmFsbFNhZmUgPyAweDEwYjk4MSA6IDB4NjQ3NDhiO1xuICAgICAgICAgIG1ldHJpYyA9IHMuY29tcGxpYW5jZS5hbGxTYWZlID8gJ1JFQURZIFRPIFJFTEVBU0UnIDogJ0FXQUlUSU5HIFNQRUNTJztcbiAgICAgICAgICBicmVhaztcbiAgICAgIH1cblxuICAgICAgbm9kZS5zdGF0dXNMZWQuc2V0RmlsbFN0eWxlKGxlZENvbG9yKTtcbiAgICAgIG5vZGUubWV0cmljVGV4dC5zZXRUZXh0KG1ldHJpYyk7XG4gICAgICBub2RlLm1ldHJpY1RleHQuc2V0Q29sb3IobGVkQ29sb3IgPT09IDB4MTBiOTgxID8gJyM2ZWU3YjcnIDogbGVkQ29sb3IgPT09IDB4ZWY0NDQ0ID8gJyNmY2E1YTUnIDogJyNiYWU2ZmQnKTtcblxuICAgICAgaWYgKHNlbGVjdGVkKSB7XG4gICAgICAgIG5vZGUuc2VsZWN0aW9uQm94XG4gICAgICAgICAgLnNldFN0cm9rZVN0eWxlKDMsIDB4MzhiZGY4LCAxKVxuICAgICAgICAgIC5zZXRGaWxsU3R5bGUoMHgzOGJkZjgsIDAuMTQpO1xuICAgICAgfSBlbHNlIGlmIChob3ZlcmVkKSB7XG4gICAgICAgIG5vZGUuc2VsZWN0aW9uQm94XG4gICAgICAgICAgLnNldFN0cm9rZVN0eWxlKDIsIDB4N2RkM2ZjLCAwLjgpXG4gICAgICAgICAgLnNldEZpbGxTdHlsZSgweDM4YmRmOCwgMC4wOCk7XG4gICAgICB9IGVsc2UgaWYgKG5vZGUuaWQgPT09ICdyZWxlYXNlJyAmJiBzLmNvbXBsaWFuY2UuYWxsU2FmZSkge1xuICAgICAgICBub2RlLnNlbGVjdGlvbkJveFxuICAgICAgICAgIC5zZXRTdHJva2VTdHlsZSgyLjUsIDB4MTBiOTgxLCAwLjkpXG4gICAgICAgICAgLnNldEZpbGxTdHlsZSgweDEwYjk4MSwgMC4xMik7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBub2RlLnNlbGVjdGlvbkJveFxuICAgICAgICAgIC5zZXRTdHJva2VTdHlsZSgxLjUsIDB4MzhiZGY4LCAwLjIyKVxuICAgICAgICAgIC5zZXRGaWxsU3R5bGUoMHgzOGJkZjgsIDAuMDIpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25Eb3NlUmlwcGxlKHN0YWdlOiBTdGFnZUlkLCBjb2xvckhleDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgbm9kZSA9IHRoaXMuc3RhZ2VOb2Rlcy5nZXQoc3RhZ2UpO1xuICAgIGlmICghbm9kZSkgcmV0dXJuO1xuICAgIGNvbnN0IHJpbmcgPSB0aGlzLmFkZFxuICAgICAgLmNpcmNsZShub2RlLngsIG5vZGUueSwgMTgsIGNvbG9ySGV4LCAwLjI1KVxuICAgICAgLnNldFN0cm9rZVN0eWxlKDMsIGNvbG9ySGV4LCAwLjk1KVxuICAgICAgLnNldERlcHRoKDE4KTtcbiAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgdGFyZ2V0czogcmluZyxcbiAgICAgIHNjYWxlOiA0LjUsXG4gICAgICBhbHBoYTogMCxcbiAgICAgIGR1cmF0aW9uOiA2MjAsXG4gICAgICBlYXNlOiAnQ3ViaWMuZWFzZU91dCcsXG4gICAgICBvbkNvbXBsZXRlOiAoKSA9PiByaW5nLmRlc3Ryb3koKSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25SZWxlYXNlQnVyc3Qoc3VjY2VzczogYm9vbGVhbik6IHZvaWQge1xuICAgIGNvbnN0IG5vZGUgPSB0aGlzLnN0YWdlTm9kZXMuZ2V0KCdyZWxlYXNlJyk7XG4gICAgaWYgKCFub2RlKSByZXR1cm47XG4gICAgY29uc3QgY29sb3IgPSBzdWNjZXNzID8gMHgxMGI5ODEgOiAweGVmNDQ0NDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI7IGkrKykge1xuICAgICAgY29uc3QgcmluZyA9IHRoaXMuYWRkXG4gICAgICAgIC5jaXJjbGUobm9kZS54LCBub2RlLnksIDI0LCBjb2xvciwgMC4xOClcbiAgICAgICAgLnNldFN0cm9rZVN0eWxlKDQsIGNvbG9yLCAwLjk1KVxuICAgICAgICAuc2V0RGVwdGgoMTgpO1xuICAgICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgICAgdGFyZ2V0czogcmluZyxcbiAgICAgICAgc2NhbGU6IDQuMiArIGkgKiAxLjQsXG4gICAgICAgIGFscGhhOiAwLFxuICAgICAgICBkZWxheTogaSAqIDExMCxcbiAgICAgICAgZHVyYXRpb246IDcwMCxcbiAgICAgICAgZWFzZTogJ1F1YWQuZWFzZU91dCcsXG4gICAgICAgIG9uQ29tcGxldGU6ICgpID0+IHJpbmcuZGVzdHJveSgpLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVDYW1lcmFGcmFtaW5nKHZpZXdXOiBudW1iZXIsIHZpZXdIOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjYW0gPSB0aGlzLmNhbWVyYXM/Lm1haW47XG4gICAgaWYgKCFjYW0gfHwgdmlld1cgPD0gMCB8fCB2aWV3SCA8PSAwKSByZXR1cm47XG5cbiAgICBjb25zdCB0b3BTYWZlID0gdmlld0ggPCA0NjAgPyA1MiA6IDY4O1xuICAgIGNvbnN0IGJvdHRvbVNhZmUgPSB2aWV3SCA8IDQ2MCA/IDY4IDogOTY7XG4gICAgY29uc3QgcGFuZWxPcGVuID0gdGhpcy5sYXRlc3RTdGF0ZT8uc2VsZWN0ZWRTdGFnZSAhPT0gbnVsbCAmJiB2aWV3VyA+PSA4ODA7XG4gICAgY29uc3QgcmlnaHRTYWZlID0gcGFuZWxPcGVuID8gNDA0IDogMTg7XG4gICAgY29uc3QgbGVmdFNhZmUgPSAxODtcblxuICAgIGNvbnN0IGF2YWlsVyA9IE1hdGgubWF4KDI2MCwgdmlld1cgLSBsZWZ0U2FmZSAtIHJpZ2h0U2FmZSk7XG4gICAgY29uc3QgYXZhaWxIID0gTWF0aC5tYXgoMTgwLCB2aWV3SCAtIHRvcFNhZmUgLSBib3R0b21TYWZlKTtcblxuICAgIGNvbnN0IHpvb20gPSBNYXRoLm1pbihhdmFpbFcgLyBXT1JMRF9XLCBhdmFpbEggLyBXT1JMRF9ILCAxLjM1KTtcbiAgICBjYW0uc2V0Wm9vbSh6b29tKTtcblxuICAgIGNvbnN0IGNlbnRlck9mZnNldFggPSAocmlnaHRTYWZlIC0gbGVmdFNhZmUpIC8gKDIgKiB6b29tKTtcbiAgICBjb25zdCBjZW50ZXJPZmZzZXRZID0gKGJvdHRvbVNhZmUgLSB0b3BTYWZlKSAvICgyICogem9vbSk7XG4gICAgY2FtLmNlbnRlck9uKFdPUkxEX1cgLyAyICsgY2VudGVyT2Zmc2V0WCwgV09STERfSCAvIDIgKyBjZW50ZXJPZmZzZXRZKTtcbiAgfVxuXG4gIHVwZGF0ZShfdGltZTogbnVtYmVyLCBkZWx0YTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjEsIGRlbHRhIC8gMTAwMCk7XG4gICAgdGhpcy5wdWxzZVRpbWUgKz0gZHQ7XG5cbiAgICAvLyBTdGVwIHNpbXVsYXRpb25cbiAgICB0aGlzLnNpbS5zdGVwKGR0KTtcblxuICAgIC8vIEFuaW1hdGUgZmxvdyBkcm9wbGV0cyBhbG9uZyBwaXBlc1xuICAgIGNvbnN0IHMgPSB0aGlzLmxhdGVzdFN0YXRlO1xuICAgIGNvbnN0IGZsb3dTcGVlZE11bHQgPSBzPy5wYXVzZWQgPyAwIDogcz8uaXNTdXJnZSA/IDEuODUgOiAxLjA7XG5cbiAgICB0aGlzLmZsb3dHZnguY2xlYXIoKTtcbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy5wYXJ0aWNsZXMpIHtcbiAgICAgIHAudCA9IChwLnQgKyBwLnNwZWVkICogZHQgKiBmbG93U3BlZWRNdWx0KSAlIDE7XG4gICAgICBjb25zdCBzZWcgPSB0aGlzLnBpcGVTZWdtZW50c1twLnNlZ0luZGV4XTtcbiAgICAgIGNvbnN0IHB4ID0gUGhhc2VyLk1hdGguTGluZWFyKHNlZy54MSwgc2VnLngyLCBwLnQpO1xuICAgICAgY29uc3QgcHkgPSBQaGFzZXIuTWF0aC5MaW5lYXIoc2VnLnkxLCBzZWcueTIsIHAudCk7XG5cbiAgICAgIGxldCBjb2xvciA9IDB4MzhiZGY4O1xuICAgICAgaWYgKHNlZy5zdGFnZUZvckNvbG9yID09PSAnaW50YWtlJykge1xuICAgICAgICBjb2xvciA9IDB4ZDk3NzA2O1xuICAgICAgfSBlbHNlIGlmIChzZWcuc3RhZ2VGb3JDb2xvciA9PT0gJ2NvYWcnKSB7XG4gICAgICAgIGNvbG9yID0gcy53YXRlci50dXJiaWRpdHkgPiA1ID8gMHhiNDUzMDkgOiAweDM4YmRmODtcbiAgICAgIH0gZWxzZSBpZiAoc2VnLnN0YWdlRm9yQ29sb3IgPT09ICdyZWxlYXNlJykge1xuICAgICAgICBjb2xvciA9IHMuY29tcGxpYW5jZS5hbGxTYWZlID8gMHgxMGI5ODEgOiAweDM4YmRmODtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbG9yID0gZ2V0V2F0ZXJUaW50SGV4KHMud2F0ZXIudHVyYmlkaXR5LCBzLndhdGVyLnBoKTtcbiAgICAgIH1cblxuICAgICAgdGhpcy5mbG93R2Z4LmZpbGxTdHlsZShjb2xvciwgMC45Mik7XG4gICAgICB0aGlzLmZsb3dHZnguZmlsbENpcmNsZShweCwgcHksIDMuNik7XG4gICAgfVxuXG4gICAgLy8gQW5pbWF0ZSBhZXJhdGlvbiBidWJibGVzIGluIFN0YWdlIDUgJiBiYWNrd2FzaCBzaGltbWVyIGluIFN0YWdlIDNcbiAgICB0aGlzLmZ4R2Z4LmNsZWFyKCk7XG4gICAgaWYgKHM/LmFlcmF0aW9uT24pIHtcbiAgICAgIGNvbnN0IGNobG9yTm9kZSA9IHRoaXMuc3RhZ2VOb2Rlcy5nZXQoJ2NobG9yaW5hdGlvbicpO1xuICAgICAgaWYgKGNobG9yTm9kZSkge1xuICAgICAgICB0aGlzLmZ4R2Z4LmxpbmVTdHlsZSgxLjUsIDB4ZTBmMmZlLCAwLjg1KTtcbiAgICAgICAgZm9yIChjb25zdCBiIG9mIHRoaXMuYnViYmxlcykge1xuICAgICAgICAgIGNvbnN0IHIgPSBiLnIgKiAoMC43ICsgMC41ICogTWF0aC5zaW4odGhpcy5wdWxzZVRpbWUgKiBiLnNwZWVkICogMyArIGIucGhhc2UpKTtcbiAgICAgICAgICB0aGlzLmZ4R2Z4LnN0cm9rZUNpcmNsZShjaGxvck5vZGUueCArIGIueCwgY2hsb3JOb2RlLnkgKyAxMCArIGIueSwgcik7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAocz8uYmFja3dhc2hpbmcpIHtcbiAgICAgIGNvbnN0IGZOb2RlID0gdGhpcy5zdGFnZU5vZGVzLmdldCgnZmlsdHJhdGlvbicpO1xuICAgICAgaWYgKGZOb2RlKSB7XG4gICAgICAgIGNvbnN0IGFscGhhID0gMC4yNSArIDAuMiAqIE1hdGguc2luKHRoaXMucHVsc2VUaW1lICogMTYpO1xuICAgICAgICB0aGlzLmZ4R2Z4LmZpbGxTdHlsZSgweDM4YmRmOCwgYWxwaGEpO1xuICAgICAgICB0aGlzLmZ4R2Z4LmZpbGxSb3VuZGVkUmVjdChmTm9kZS54IC0gOTUsIGZOb2RlLnkgLSA0NCwgMTkwLCA4OCwgMTApO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFN1YnRsZSBhdHRlbnRpb24gcHVsc2Ugb24gbmV4dCByZWNvbW1lbmRlZCBzdGFnZVxuICAgIGlmIChzPy5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiBzLnNlbGVjdGVkU3RhZ2UgPT09IG51bGwpIHtcbiAgICAgIGNvbnN0IHRhcmdldCA9IHRoaXMuZ2V0UmVjb21tZW5kZWRTdGFnZShzKTtcbiAgICAgIGNvbnN0IG5vZGUgPSB0YXJnZXQgPyB0aGlzLnN0YWdlTm9kZXMuZ2V0KHRhcmdldCkgOiB1bmRlZmluZWQ7XG4gICAgICBpZiAobm9kZSkge1xuICAgICAgICBjb25zdCBwdWxzZSA9IDAuNDUgKyAwLjQ1ICogTWF0aC5zaW4odGhpcy5wdWxzZVRpbWUgKiA1LjIpO1xuICAgICAgICBjb25zdCBjb2wgPSB0YXJnZXQgPT09ICdyZWxlYXNlJyA/IDB4MTBiOTgxIDogdGFyZ2V0ID09PSAnaW50YWtlJyA/IDB4ZWY0NDQ0IDogMHgzOGJkZjg7XG4gICAgICAgIHRoaXMuZnhHZngubGluZVN0eWxlKDMsIGNvbCwgcHVsc2UpO1xuICAgICAgICB0aGlzLmZ4R2Z4LnN0cm9rZVJvdW5kZWRSZWN0KFxuICAgICAgICAgIG5vZGUueCAtIG5vZGUuaGl0VyAvIDIgLSA0LFxuICAgICAgICAgIG5vZGUueSAtIG5vZGUuaGl0SCAvIDIgLSA0LFxuICAgICAgICAgIG5vZGUuaGl0VyArIDgsXG4gICAgICAgICAgbm9kZS5oaXRIICsgOCxcbiAgICAgICAgICA2XG4gICAgICAgICk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBnZXRSZWNvbW1lbmRlZFN0YWdlKHM6IFBsYW50U25hcHNob3QpOiBTdGFnZUlkIHwgbnVsbCB7XG4gICAgaWYgKHMuaXNTdXJnZSAmJiAhcy5kaXZlcnNpb25PcGVuICYmIHMuYmFzaW5GaWxsID4gNDIgJiYgcy5idWZmZXJGaWxsIDwgOTUpIHJldHVybiAnaW50YWtlJztcbiAgICBpZiAocy5maWx0ZXJGb3VsaW5nID49IDc1ICYmICFzLmJhY2t3YXNoaW5nKSByZXR1cm4gJ2ZpbHRyYXRpb24nO1xuICAgIGlmICghcy5jb21wbGlhbmNlLnR1cmJpZGl0eU9rKSByZXR1cm4gJ2NvYWd1bGF0aW9uJztcbiAgICBpZiAoIXMuY29tcGxpYW5jZS5waE9rKSByZXR1cm4gJ3BoJztcbiAgICBpZiAoIXMuY29tcGxpYW5jZS5kb09rIHx8ICFzLmNvbXBsaWFuY2UuY2hsb3JpbmVPaykgcmV0dXJuICdjaGxvcmluYXRpb24nO1xuICAgIHJldHVybiAncmVsZWFzZSc7XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7XG4gIENobG9yaW5hdGlvblRhc2ssXG4gIENvYWd1bGF0aW9uVGFzayxcbiAgQ29tcGxpYW5jZVN0YXR1cyxcbiAgUGhUYXNrLFxuICBXYXRlclBhcmFtcyxcbiAgV2F2ZUNvbmZpZyxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBTQUZFX0xJTUlUUyA9IHtcbiAgVFVSQklESVRZX01BWDogMS4wLFxuICBQSF9NSU46IDYuNSxcbiAgUEhfTUFYOiA4LjUsXG4gIERPX01JTjogNi41LFxuICBDTF9NSU46IDAuNSxcbiAgQ0xfTUFYOiAyLjAsXG59IGFzIGNvbnN0O1xuXG5leHBvcnQgZnVuY3Rpb24gZXZhbHVhdGVDb21wbGlhbmNlKHdhdGVyOiBXYXRlclBhcmFtcyk6IENvbXBsaWFuY2VTdGF0dXMge1xuICBjb25zdCB0dXJiaWRpdHlPayA9IHdhdGVyLnR1cmJpZGl0eSA8PSBTQUZFX0xJTUlUUy5UVVJCSURJVFlfTUFYICsgMC4wMDE7XG4gIGNvbnN0IHBoT2sgPSB3YXRlci5waCA+PSBTQUZFX0xJTUlUUy5QSF9NSU4gJiYgd2F0ZXIucGggPD0gU0FGRV9MSU1JVFMuUEhfTUFYO1xuICBjb25zdCBkb09rID0gd2F0ZXIuZGlzc29sdmVkT3h5Z2VuID49IFNBRkVfTElNSVRTLkRPX01JTiAtIDAuMDAxO1xuICBjb25zdCBjaGxvcmluZU9rID1cbiAgICB3YXRlci5jaGxvcmluZSA+PSBTQUZFX0xJTUlUUy5DTF9NSU4gJiYgd2F0ZXIuY2hsb3JpbmUgPD0gU0FGRV9MSU1JVFMuQ0xfTUFYO1xuXG4gIHJldHVybiB7XG4gICAgdHVyYmlkaXR5T2ssXG4gICAgcGhPayxcbiAgICBkb09rLFxuICAgIGNobG9yaW5lT2ssXG4gICAgYWxsU2FmZTogdHVyYmlkaXR5T2sgJiYgcGhPayAmJiBkb09rICYmIGNobG9yaW5lT2ssXG4gIH07XG59XG5cbi8qKlxuICogQ29tcHV0ZXMgZG9zaW5nIGFjY3VyYWN5IGluIFswLCAxXSB3aGVyZSAxLjAgaXMgZXhhY3QgbWF0Y2guXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlRG9zZUFjY3VyYWN5KGFwcGxpZWQ6IG51bWJlciwgZXhhY3Q6IG51bWJlcik6IG51bWJlciB7XG4gIGlmIChleGFjdCA8PSAwKSByZXR1cm4gMDtcbiAgY29uc3QgcmVsRXJyID0gTWF0aC5hYnMoYXBwbGllZCAtIGV4YWN0KSAvIGV4YWN0O1xuICByZXR1cm4gTWF0aC5tYXgoMCwgMSAtIHJlbEVycik7XG59XG5cbi8qKlxuICogUmV0dXJucyBoZXggY29sb3IgZm9yIGJyb21vdGh5bW9sIGJsdWUgaW5kaWNhdG9yIGZsYXNrIGJhc2VkIG9uIHBILlxuICogQWNpZGljICg8Ni41KTogeWVsbG93LWFtYmVyOyBOZXV0cmFsICg2LjUtOC41KTogZW1lcmFsZCBncmVlbjsgQWxrYWxpbmUgKD44LjUpOiBkZWVwIGJsdWUuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBnZXRJbmRpY2F0b3JDb2xvckNzcyhwaDogbnVtYmVyKTogc3RyaW5nIHtcbiAgaWYgKHBoIDwgNS42KSByZXR1cm4gJyNlYWIzMDgnO1xuICBpZiAocGggPCA2LjUpIHJldHVybiAnI2EzZTYzNSc7XG4gIGlmIChwaCA8PSA4LjUpIHJldHVybiAnIzEwYjk4MSc7XG4gIGlmIChwaCA8PSA5LjMpIHJldHVybiAnIzBlYTVlOSc7XG4gIHJldHVybiAnIzNiODJmNic7XG59XG5cbi8qKlxuICogUmV0dXJucyBQaGFzZXIgMHhSUkdHQkIgdGludCBjb2xvciBmb3IgYmFzaW4gd2F0ZXIgYmFzZWQgb24gdHVyYmlkaXR5ICYgcEguXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBnZXRXYXRlclRpbnRIZXgodHVyYmlkaXR5OiBudW1iZXIsIHBoOiBudW1iZXIpOiBudW1iZXIge1xuICAvLyBJbnRlcnBvbGF0ZSBmcm9tIG11ZGR5IGJyb3duIChoaWdoIHR1cmJpZGl0eSkgdG8gY3J5c3RhbCBjeWFuLXRlYWwgKGxvdyB0dXJiaWRpdHkpXG4gIGNvbnN0IHQgPSBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB0dXJiaWRpdHkgLyAyMCkpO1xuICBjb25zdCBjbGVhblIgPSBwaCA8IDYuMiA/IDB4NDUgOiBwaCA+IDguOCA/IDB4M2IgOiAweDE2O1xuICBjb25zdCBjbGVhbkcgPSBwaCA8IDYuMiA/IDB4YjUgOiBwaCA+IDguOCA/IDB4ODIgOiAweGI4O1xuICBjb25zdCBjbGVhbkIgPSBwaCA8IDYuMiA/IDB4OTIgOiBwaCA+IDguOCA/IDB4ZjYgOiAweGQ4O1xuXG4gIGNvbnN0IG11ZGR5UiA9IDB4N2M7XG4gIGNvbnN0IG11ZGR5RyA9IDB4NWM7XG4gIGNvbnN0IG11ZGR5QiA9IDB4MzY7XG5cbiAgY29uc3QgciA9IE1hdGgucm91bmQoY2xlYW5SICsgKG11ZGR5UiAtIGNsZWFuUikgKiB0KTtcbiAgY29uc3QgZyA9IE1hdGgucm91bmQoY2xlYW5HICsgKG11ZGR5RyAtIGNsZWFuRykgKiB0KTtcbiAgY29uc3QgYiA9IE1hdGgucm91bmQoY2xlYW5CICsgKG11ZGR5QiAtIGNsZWFuQikgKiB0KTtcblxuICByZXR1cm4gKHIgPDwgMTYpIHwgKGcgPDwgOCkgfCBiO1xufVxuXG5jb25zdCBXQVZFX1BSRVNFVFM6IEFycmF5PHtcbiAgbmFtZTogc3RyaW5nO1xuICBkZXNjcmlwdGlvbjogc3RyaW5nO1xuICBpc1N1cmdlOiBib29sZWFuO1xuICBpbmZsb3dSYXRlOiBudW1iZXI7XG4gIHZvbHVtZUtMOiBudW1iZXI7XG4gIHR1cmJpZGl0eTogbnVtYmVyO1xuICBwaDogbnVtYmVyO1xuICBkaXNzb2x2ZWRPeHlnZW46IG51bWJlcjtcbiAgY29hZ00xOiBudW1iZXI7XG4gIGNvYWdNMjogbnVtYmVyO1xuICBjb2FnVjI6IG51bWJlcjtcbiAgcGhNMTogbnVtYmVyO1xuICBwaE0yOiBudW1iZXI7XG4gIHBoVjI6IG51bWJlcjtcbiAgcGhEcm9wczogbnVtYmVyO1xuICBjbEMxOiBudW1iZXI7XG4gIGNsQzI6IG51bWJlcjtcbiAgY2xWMjogbnVtYmVyO1xufT4gPSBbXG4gIHtcbiAgICBuYW1lOiAnTW9ybmluZyBVcmJhbiBSdW5vZmYnLFxuICAgIGRlc2NyaXB0aW9uOiAnTWlsZCBhY2lkaWMgcmFpbiBydW5vZmYgd2l0aCBzdHJlZXQgc2lsdC4nLFxuICAgIGlzU3VyZ2U6IGZhbHNlLFxuICAgIGluZmxvd1JhdGU6IDEuNSxcbiAgICB2b2x1bWVLTDogNDAsXG4gICAgdHVyYmlkaXR5OiAxNC41LFxuICAgIHBoOiA1LjIsXG4gICAgZGlzc29sdmVkT3h5Z2VuOiA0LjQsXG4gICAgY29hZ00xOiAyLjAsXG4gICAgY29hZ00yOiAwLjA0LFxuICAgIGNvYWdWMjogNTAwLCAvLyBWMSA9IDEwIExcbiAgICBwaE0xOiAxLjAsXG4gICAgcGhNMjogMC4wMixcbiAgICBwaFYyOiA1MDAsIC8vIFYxID0gMTAgTFxuICAgIHBoRHJvcHM6IDQsXG4gICAgY2xDMTogMTAwLFxuICAgIGNsQzI6IDEuMixcbiAgICBjbFYyOiA1MDAsIC8vIFYxID0gNiBMXG4gIH0sXG4gIHtcbiAgICBuYW1lOiAnSW5kdXN0cmlhbCBQYXJrIERpc2NoYXJnZScsXG4gICAgZGVzY3JpcHRpb246ICdBbGthbGluZSB3YXNod2F0ZXIgd2l0aCBlbGV2YXRlZCB0dXJiaWRpdHkuJyxcbiAgICBpc1N1cmdlOiBmYWxzZSxcbiAgICBpbmZsb3dSYXRlOiAxLjksXG4gICAgdm9sdW1lS0w6IDU1LFxuICAgIHR1cmJpZGl0eTogMTkuMCxcbiAgICBwaDogOS44LFxuICAgIGRpc3NvbHZlZE94eWdlbjogMy45LFxuICAgIGNvYWdNMTogMi41LFxuICAgIGNvYWdNMjogMC4wNSxcbiAgICBjb2FnVjI6IDYwMCwgLy8gVjEgPSAxMiBMXG4gICAgcGhNMTogMi4wLFxuICAgIHBoTTI6IDAuMDMsXG4gICAgcGhWMjogNjAwLCAvLyBWMSA9IDkgTFxuICAgIHBoRHJvcHM6IDYsXG4gICAgY2xDMTogMTUwLFxuICAgIGNsQzI6IDEuNSxcbiAgICBjbFYyOiA2MDAsIC8vIFYxID0gNiBMXG4gIH0sXG4gIHtcbiAgICBuYW1lOiAnRmxhc2ggU3Rvcm0gU3VyZ2UnLFxuICAgIGRlc2NyaXB0aW9uOiAnSGlnaC12b2x1bWUgc3Rvcm0gc3VyZ2UhIERpdmVydCBleGNlc3MgZmxvdyB0byB0aGUgQnVmZmVyIFRhbmsuJyxcbiAgICBpc1N1cmdlOiB0cnVlLFxuICAgIGluZmxvd1JhdGU6IDMuOCxcbiAgICB2b2x1bWVLTDogNzUsXG4gICAgdHVyYmlkaXR5OiAyNi4wLFxuICAgIHBoOiA0LjgsXG4gICAgZGlzc29sdmVkT3h5Z2VuOiAzLjQsXG4gICAgY29hZ00xOiA0LjAsXG4gICAgY29hZ00yOiAwLjA2LFxuICAgIGNvYWdWMjogODAwLCAvLyBWMSA9IDEyIExcbiAgICBwaE0xOiAyLjAsXG4gICAgcGhNMjogMC4wNCxcbiAgICBwaFYyOiA4MDAsIC8vIFYxID0gMTYgTFxuICAgIHBoRHJvcHM6IDgsXG4gICAgY2xDMTogMjAwLFxuICAgIGNsQzI6IDEuNSxcbiAgICBjbFYyOiA4MDAsIC8vIFYxID0gNiBMXG4gIH0sXG4gIHtcbiAgICBuYW1lOiAnQWdyaWN1bHR1cmFsIEJPRCBTcGlrZScsXG4gICAgZGVzY3JpcHRpb246ICdMb3cgZGlzc29sdmVkIG94eWdlbiBhbmQgYWxrYWxpbmUgZmVydGlsaXplciBydW5vZmYuJyxcbiAgICBpc1N1cmdlOiBmYWxzZSxcbiAgICBpbmZsb3dSYXRlOiAyLjQsXG4gICAgdm9sdW1lS0w6IDg1LFxuICAgIHR1cmJpZGl0eTogMjIuMCxcbiAgICBwaDogMTAuMixcbiAgICBkaXNzb2x2ZWRPeHlnZW46IDIuNixcbiAgICBjb2FnTTE6IDIuNSxcbiAgICBjb2FnTTI6IDAuMDUsXG4gICAgY29hZ1YyOiAxMDAwLCAvLyBWMSA9IDIwIExcbiAgICBwaE0xOiA0LjAsXG4gICAgcGhNMjogMC4wNixcbiAgICBwaFYyOiAxMDAwLCAvLyBWMSA9IDE1IExcbiAgICBwaERyb3BzOiA3LFxuICAgIGNsQzE6IDIwMCxcbiAgICBjbEMyOiAxLjQsXG4gICAgY2xWMjogMTAwMCwgLy8gVjEgPSA3IExcbiAgfSxcbiAge1xuICAgIG5hbWU6ICdNb25zb29uIE92ZXJmbG93IEV2ZW50JyxcbiAgICBkZXNjcmlwdGlvbjogJ1NldmVyZSBzdG9ybSBzdXJnZSB3aXRoIGhlYXZ5IGNsYXkgc2lsdCBhbmQgYWNpZGljIHJ1bm9mZi4nLFxuICAgIGlzU3VyZ2U6IHRydWUsXG4gICAgaW5mbG93UmF0ZTogNC40LFxuICAgIHZvbHVtZUtMOiAxMDAsXG4gICAgdHVyYmlkaXR5OiAzMi4wLFxuICAgIHBoOiA0LjQsXG4gICAgZGlzc29sdmVkT3h5Z2VuOiAyLjgsXG4gICAgY29hZ00xOiA1LjAsXG4gICAgY29hZ00yOiAwLjA4LFxuICAgIGNvYWdWMjogMTAwMCwgLy8gVjEgPSAxNiBMXG4gICAgcGhNMTogMi41LFxuICAgIHBoTTI6IDAuMDUsXG4gICAgcGhWMjogMTAwMCwgLy8gVjEgPSAyMCBMXG4gICAgcGhEcm9wczogOSxcbiAgICBjbEMxOiAyNTAsXG4gICAgY2xDMjogMS41LFxuICAgIGNsVjI6IDEwMDAsIC8vIFYxID0gNiBMXG4gIH0sXG5dO1xuXG5leHBvcnQgZnVuY3Rpb24gZ2VuZXJhdGVXYXZlQ29uZmlnKHdhdmVOdW1iZXI6IG51bWJlcik6IFdhdmVDb25maWcge1xuICBjb25zdCBpZHggPSAod2F2ZU51bWJlciAtIDEpICUgV0FWRV9QUkVTRVRTLmxlbmd0aDtcbiAgY29uc3QgY3ljbGUgPSBNYXRoLmZsb29yKCh3YXZlTnVtYmVyIC0gMSkgLyBXQVZFX1BSRVNFVFMubGVuZ3RoKTtcbiAgY29uc3QgcHJlc2V0ID0gV0FWRV9QUkVTRVRTW2lkeF07XG5cbiAgY29uc3QgaXNBY2lkaWMgPSBwcmVzZXQucGggPCA3LjA7XG4gIGNvbnN0IGNvYWdWMiA9IHByZXNldC5jb2FnVjIgKyBjeWNsZSAqIDIwMDtcbiAgY29uc3QgY29hZ0V4YWN0ID0gcm91bmQyKChwcmVzZXQuY29hZ00yICogY29hZ1YyKSAvIHByZXNldC5jb2FnTTEpO1xuXG4gIGNvbnN0IHBoVjIgPSBwcmVzZXQucGhWMiArIGN5Y2xlICogMjAwO1xuICBjb25zdCBwaEV4YWN0ID0gcm91bmQyKChwcmVzZXQucGhNMiAqIHBoVjIpIC8gcHJlc2V0LnBoTTEpO1xuXG4gIGNvbnN0IGNsVjIgPSBwcmVzZXQuY2xWMiArIGN5Y2xlICogMjAwO1xuICBjb25zdCBjbEV4YWN0ID0gcm91bmQyKChwcmVzZXQuY2xDMiAqIGNsVjIpIC8gcHJlc2V0LmNsQzEpO1xuXG4gIGNvbnN0IGNvYWc6IENvYWd1bGF0aW9uVGFzayA9IHtcbiAgICBzdG9ja01vbGFyaXR5OiBwcmVzZXQuY29hZ00xLFxuICAgIHRhcmdldE1vbGFyaXR5OiBwcmVzZXQuY29hZ00yLFxuICAgIGJhc2luVm9sdW1lTDogY29hZ1YyLFxuICAgIGV4YWN0Vm9sdW1lTDogY29hZ0V4YWN0LFxuICAgIGRvc2VkOiBmYWxzZSxcbiAgICBsYXN0QWNjdXJhY3k6IDAsXG4gICAgbGFzdERvc2VMOiAwLFxuICB9O1xuXG4gIGNvbnN0IHBoOiBQaFRhc2sgPSB7XG4gICAgcmVhZ2VudE5hbWU6IGlzQWNpZGljID8gJ05hT0ggKEJhc2UpJyA6ICdIQ2wgKEFjaWQpJyxcbiAgICBpc0FjaWRpYyxcbiAgICB0YXJnZXREcm9wczogcHJlc2V0LnBoRHJvcHMsXG4gICAgY3VycmVudERyb3BzOiAwLFxuICAgIHRpdHJhdGlvbkRvbmU6IGZhbHNlLFxuICAgIHN0b2NrTW9sYXJpdHk6IHByZXNldC5waE0xLFxuICAgIHNhbXBsZU1vbGFyaXR5OiBwcmVzZXQucGhNMixcbiAgICBiYXNpblZvbHVtZUw6IHBoVjIsXG4gICAgZXhhY3RWb2x1bWVMOiBwaEV4YWN0LFxuICAgIGRvc2VkOiBmYWxzZSxcbiAgICBsYXN0QWNjdXJhY3k6IDAsXG4gIH07XG5cbiAgY29uc3QgY2hsb3I6IENobG9yaW5hdGlvblRhc2sgPSB7XG4gICAgc3RvY2tDb25jTWdMOiBwcmVzZXQuY2xDMSxcbiAgICB0YXJnZXRDb25jTWdMOiBwcmVzZXQuY2xDMixcbiAgICBiYXNpblZvbHVtZUw6IGNsVjIsXG4gICAgZXhhY3RWb2x1bWVMOiBjbEV4YWN0LFxuICAgIGRvc2VkOiBmYWxzZSxcbiAgICBsYXN0QWNjdXJhY3k6IDAsXG4gIH07XG5cbiAgcmV0dXJuIHtcbiAgICB3YXZlTnVtYmVyLFxuICAgIG5hbWU6IGN5Y2xlID4gMCA/IGAke3ByZXNldC5uYW1lfSBNay4ke2N5Y2xlICsgMX1gIDogcHJlc2V0Lm5hbWUsXG4gICAgZGVzY3JpcHRpb246IHByZXNldC5kZXNjcmlwdGlvbixcbiAgICBpc1N1cmdlOiBwcmVzZXQuaXNTdXJnZSB8fCAoY3ljbGUgPiAwICYmIHdhdmVOdW1iZXIgJSAyID09PSAxKSxcbiAgICBpbmZsb3dSYXRlOiBwcmVzZXQuaW5mbG93UmF0ZSArIGN5Y2xlICogMC40NSxcbiAgICB2b2x1bWVLTDogcHJlc2V0LnZvbHVtZUtMICsgY3ljbGUgKiAyMCxcbiAgICBpbml0aWFsV2F0ZXI6IHtcbiAgICAgIHR1cmJpZGl0eTogcHJlc2V0LnR1cmJpZGl0eSxcbiAgICAgIHBoOiBwcmVzZXQucGgsXG4gICAgICBkaXNzb2x2ZWRPeHlnZW46IHByZXNldC5kaXNzb2x2ZWRPeHlnZW4sXG4gICAgICBjaGxvcmluZTogMC4wLFxuICAgIH0sXG4gICAgY29hZyxcbiAgICBwaCxcbiAgICBjaGxvcixcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJvdW5kMih2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTWF0aC5yb3VuZCh2ICogMTAwKSAvIDEwMDtcbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHJlZ2lzdGVyQXV0b1NhdmUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHtcbiAgY29tcHV0ZURvc2VBY2N1cmFjeSxcbiAgZXZhbHVhdGVDb21wbGlhbmNlLFxuICBnZW5lcmF0ZVdhdmVDb25maWcsXG4gIHJvdW5kMixcbiAgU0FGRV9MSU1JVFMsXG59IGZyb20gJy4vY2hlbWlzdHJ5JztcbmltcG9ydCB7IGJ1cyB9IGZyb20gJy4vZXZlbnRzJztcbmltcG9ydCB0eXBlIHtcbiAgUGxhbnRTbmFwc2hvdCxcbiAgU2F2ZURhdGEsXG4gIFNjcmVlbk1vZGUsXG4gIFN0YWdlSWQsXG4gIFdhdGVyUGFyYW1zLFxuICBXYXZlQ29uZmlnLFxufSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgREVGQVVMVF9TQVZFOiBTYXZlRGF0YSA9IHtcbiAgc2NoZW1hVmVyc2lvbjogMSxcbiAgYmVzdEZ1bmRpbmc6IDAsXG4gIGJlc3RUcmVhdGVkS0w6IDAsXG4gIGJlc3RXYXZlOiAxLFxufTtcblxuZXhwb3J0IGNsYXNzIFBsYW50U2ltdWxhdGlvbiB7XG4gIHByaXZhdGUgc2NyZWVuOiBTY3JlZW5Nb2RlID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBwYXVzZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSB3YXZlOiBXYXZlQ29uZmlnID0gZ2VuZXJhdGVXYXZlQ29uZmlnKDEpO1xuICBwcml2YXRlIHdhdGVyOiBXYXRlclBhcmFtcyA9IHsgLi4udGhpcy53YXZlLmluaXRpYWxXYXRlciB9O1xuXG4gIHByaXZhdGUgZnVuZGluZyA9IDA7XG4gIHByaXZhdGUgd2F0ZXJUcmVhdGVkS0wgPSAwO1xuICBwcml2YXRlIHN0cmVhayA9IDA7XG4gIHByaXZhdGUgYmVzdFN0cmVhayA9IDA7XG4gIHByaXZhdGUgcGVybWl0cyA9IDM7XG4gIHByaXZhdGUgcmVhZG9ubHkgbWF4UGVybWl0cyA9IDM7XG5cbiAgcHJpdmF0ZSBiYXNpbkZpbGwgPSAyMjsgLy8gMC4uMTAwXG4gIHByaXZhdGUgYnVmZmVyRmlsbCA9IDA7IC8vIDAuLjEwMFxuICBwcml2YXRlIGRpdmVyc2lvbk9wZW4gPSBmYWxzZTtcbiAgcHJpdmF0ZSBkcmFpbmluZ0J1ZmZlciA9IGZhbHNlO1xuXG4gIHByaXZhdGUgZmlsdGVyRm91bGluZyA9IDE0OyAvLyAwLi4xMDBcbiAgcHJpdmF0ZSBiYWNrd2FzaGluZyA9IGZhbHNlO1xuICBwcml2YXRlIGJhY2t3YXNoVGltZXIgPSAwO1xuICBwcml2YXRlIHJlYWRvbmx5IGJhY2t3YXNoRHVyYXRpb24gPSAyLjI7XG5cbiAgcHJpdmF0ZSBhZXJhdGlvbk9uID0gZmFsc2U7XG4gIHByaXZhdGUgc2VsZWN0ZWRTdGFnZTogU3RhZ2VJZCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGdhbWVPdmVyUmVhc29uID0gJyc7XG5cbiAgcHJpdmF0ZSBiZXN0RnVuZGluZyA9IDA7XG4gIHByaXZhdGUgYmVzdFRyZWF0ZWRLTCA9IDA7XG4gIHByaXZhdGUgYmVzdFdhdmUgPSAxO1xuICBwcml2YXRlIG92ZXJmbG93V2FybmVkID0gZmFsc2U7XG4gIHByaXZhdGUgZm91bGluZ1dhcm5lZCA9IGZhbHNlO1xuICBwcml2YXRlIHVucmVnaXN0ZXJBdXRvU2F2ZTogKCgpID0+IHZvaWQpIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5oeWRyYXRlU2F2ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBoeWRyYXRlU2F2ZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCByYXcgPSBhd2FpdCBsb2FkU3RhdGU8U2F2ZURhdGE+KCdjbGVhcndhdGVyX2Jlc3RzJywgREVGQVVMVF9TQVZFKTtcbiAgICBpZiAocmF3ICYmIHR5cGVvZiByYXcgPT09ICdvYmplY3QnKSB7XG4gICAgICB0aGlzLmJlc3RGdW5kaW5nID0gTnVtYmVyLmlzRmluaXRlKHJhdy5iZXN0RnVuZGluZykgPyByYXcuYmVzdEZ1bmRpbmcgOiAwO1xuICAgICAgdGhpcy5iZXN0VHJlYXRlZEtMID0gTnVtYmVyLmlzRmluaXRlKHJhdy5iZXN0VHJlYXRlZEtMKSA/IHJhdy5iZXN0VHJlYXRlZEtMIDogMDtcbiAgICAgIHRoaXMuYmVzdFdhdmUgPSBOdW1iZXIuaXNGaW5pdGUocmF3LmJlc3RXYXZlKSA/IHJhdy5iZXN0V2F2ZSA6IDE7XG4gICAgICB0aGlzLmVtaXRTdGF0ZSgpO1xuICAgIH1cbiAgICB0aGlzLnVucmVnaXN0ZXJBdXRvU2F2ZSA9IHJlZ2lzdGVyQXV0b1NhdmUoXG4gICAgICAoKSA9PiAoe1xuICAgICAgICBjbGVhcndhdGVyX2Jlc3RzOiB7XG4gICAgICAgICAgc2NoZW1hVmVyc2lvbjogMSxcbiAgICAgICAgICBiZXN0RnVuZGluZzogTWF0aC5tYXgodGhpcy5iZXN0RnVuZGluZywgdGhpcy5mdW5kaW5nKSxcbiAgICAgICAgICBiZXN0VHJlYXRlZEtMOiBNYXRoLm1heCh0aGlzLmJlc3RUcmVhdGVkS0wsIHRoaXMud2F0ZXJUcmVhdGVkS0wpLFxuICAgICAgICAgIGJlc3RXYXZlOiBNYXRoLm1heCh0aGlzLmJlc3RXYXZlLCB0aGlzLndhdmUud2F2ZU51bWJlciksXG4gICAgICAgIH0sXG4gICAgICB9KSxcbiAgICAgIHsgaW50ZXJ2YWxNczogMTIwMDAgfVxuICAgICk7XG4gIH1cblxuICBwcml2YXRlIHBlcnNpc3RCZXN0cygpOiB2b2lkIHtcbiAgICB0aGlzLmJlc3RGdW5kaW5nID0gTWF0aC5tYXgodGhpcy5iZXN0RnVuZGluZywgdGhpcy5mdW5kaW5nKTtcbiAgICB0aGlzLmJlc3RUcmVhdGVkS0wgPSBNYXRoLm1heCh0aGlzLmJlc3RUcmVhdGVkS0wsIHRoaXMud2F0ZXJUcmVhdGVkS0wpO1xuICAgIHRoaXMuYmVzdFdhdmUgPSBNYXRoLm1heCh0aGlzLmJlc3RXYXZlLCB0aGlzLndhdmUud2F2ZU51bWJlcik7XG4gICAgdm9pZCBzYXZlU3RhdGU8U2F2ZURhdGE+KCdjbGVhcndhdGVyX2Jlc3RzJywge1xuICAgICAgc2NoZW1hVmVyc2lvbjogMSxcbiAgICAgIGJlc3RGdW5kaW5nOiB0aGlzLmJlc3RGdW5kaW5nLFxuICAgICAgYmVzdFRyZWF0ZWRLTDogdGhpcy5iZXN0VHJlYXRlZEtMLFxuICAgICAgYmVzdFdhdmU6IHRoaXMuYmVzdFdhdmUsXG4gICAgfSk7XG4gIH1cblxuICBzdGFydE5ld1NoaWZ0KCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMucGF1c2VkID0gZmFsc2U7XG4gICAgdGhpcy5mdW5kaW5nID0gMDtcbiAgICB0aGlzLndhdGVyVHJlYXRlZEtMID0gMDtcbiAgICB0aGlzLnN0cmVhayA9IDA7XG4gICAgdGhpcy5iZXN0U3RyZWFrID0gMDtcbiAgICB0aGlzLnBlcm1pdHMgPSB0aGlzLm1heFBlcm1pdHM7XG4gICAgdGhpcy5idWZmZXJGaWxsID0gMDtcbiAgICB0aGlzLmRpdmVyc2lvbk9wZW4gPSBmYWxzZTtcbiAgICB0aGlzLmRyYWluaW5nQnVmZmVyID0gZmFsc2U7XG4gICAgdGhpcy5maWx0ZXJGb3VsaW5nID0gMTI7XG4gICAgdGhpcy5iYWNrd2FzaGluZyA9IGZhbHNlO1xuICAgIHRoaXMuYmFja3dhc2hUaW1lciA9IDA7XG4gICAgdGhpcy5hZXJhdGlvbk9uID0gZmFsc2U7XG4gICAgdGhpcy5zZWxlY3RlZFN0YWdlID0gbnVsbDtcbiAgICB0aGlzLmdhbWVPdmVyUmVhc29uID0gJyc7XG4gICAgdGhpcy5sb2FkV2F2ZSgxKTtcbiAgICBidXMuZW1pdCgnc2Z4JywgJ3VpX2NsaWNrJyk7XG4gICAgdGhpcy5lbWl0U3RhdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgbG9hZFdhdmUod2F2ZU51bWJlcjogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy53YXZlID0gZ2VuZXJhdGVXYXZlQ29uZmlnKHdhdmVOdW1iZXIpO1xuICAgIHRoaXMud2F0ZXIgPSB7IC4uLnRoaXMud2F2ZS5pbml0aWFsV2F0ZXIgfTtcbiAgICB0aGlzLmJhc2luRmlsbCA9IDI0O1xuICAgIHRoaXMub3ZlcmZsb3dXYXJuZWQgPSBmYWxzZTtcbiAgICB0aGlzLmZvdWxpbmdXYXJuZWQgPSBmYWxzZTtcbiAgICB0aGlzLmRpdmVyc2lvbk9wZW4gPSBmYWxzZTtcbiAgICB0aGlzLmRyYWluaW5nQnVmZmVyID0gZmFsc2U7XG4gICAgaWYgKHRoaXMud2F2ZS5pc1N1cmdlKSB7XG4gICAgICBidXMuZW1pdCgnc2Z4JywgJ2FsZXJ0X2NoaW1lJyk7XG4gICAgICBidXMuZW1pdCgndG9hc3QnLCB7XG4gICAgICAgIHRleHQ6IGBTVE9STSBTVVJHRTogJHt0aGlzLndhdmUubmFtZX0hIE9wZW4gQnVmZmVyIERpdmVyc2lvbiFgLFxuICAgICAgICB0b25lOiAnd2FybicsXG4gICAgICB9KTtcbiAgICB9IGVsc2UgaWYgKHdhdmVOdW1iZXIgPiAxKSB7XG4gICAgICBidXMuZW1pdCgndG9hc3QnLCB7XG4gICAgICAgIHRleHQ6IGBXYXZlICR7d2F2ZU51bWJlcn06ICR7dGhpcy53YXZlLm5hbWV9YCxcbiAgICAgICAgdG9uZTogJ2luZm8nLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgc2V0UGF1c2VkKHBhdXNlZDogYm9vbGVhbik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgdGhpcy5wYXVzZWQgPSBwYXVzZWQ7XG4gICAgYnVzLmVtaXQoJ3NmeCcsICd1aV9jbGljaycpO1xuICAgIHRoaXMuZW1pdFN0YXRlKCk7XG4gIH1cblxuICB0b2dnbGVQYXVzZWQoKTogdm9pZCB7XG4gICAgdGhpcy5zZXRQYXVzZWQoIXRoaXMucGF1c2VkKTtcbiAgfVxuXG4gIHNlbGVjdFN0YWdlKHN0YWdlOiBTdGFnZUlkIHwgbnVsbCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnICYmIHN0YWdlICE9PSBudWxsKSByZXR1cm47XG4gICAgdGhpcy5zZWxlY3RlZFN0YWdlID0gc3RhZ2U7XG4gICAgYnVzLmVtaXQoJ3N0YWdlOnNlbGVjdGVkJywgc3RhZ2UpO1xuICAgIGlmIChzdGFnZSAhPT0gbnVsbCkge1xuICAgICAgYnVzLmVtaXQoJ3NmeCcsICd1aV9jbGljaycpO1xuICAgIH1cbiAgICB0aGlzLmVtaXRTdGF0ZSgpO1xuICB9XG5cbiAgdG9nZ2xlRGl2ZXJzaW9uKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgdGhpcy5kaXZlcnNpb25PcGVuID0gIXRoaXMuZGl2ZXJzaW9uT3BlbjtcbiAgICBpZiAodGhpcy5kaXZlcnNpb25PcGVuKSB7XG4gICAgICB0aGlzLmRyYWluaW5nQnVmZmVyID0gZmFsc2U7XG4gICAgfVxuICAgIGJ1cy5lbWl0KCdzZngnLCAndmFsdmVfdG9nZ2xlJyk7XG4gICAgYnVzLmVtaXQoJ3RvYXN0Jywge1xuICAgICAgdGV4dDogdGhpcy5kaXZlcnNpb25PcGVuXG4gICAgICAgID8gJ1N1cmdlIERpdmVyc2lvbiBPUEVOIFx1MjAxNCByb3V0aW5nIGV4Y2VzcyB0byBCdWZmZXIgVGFuaydcbiAgICAgICAgOiAnU3VyZ2UgRGl2ZXJzaW9uIENMT1NFRCBcdTIwMTQgZGlyZWN0IGludGFrZSBmbG93JyxcbiAgICAgIHRvbmU6ICdpbmZvJyxcbiAgICB9KTtcbiAgICB0aGlzLmVtaXRTdGF0ZSgpO1xuICB9XG5cbiAgdG9nZ2xlRHJhaW5CdWZmZXIoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICBpZiAodGhpcy5idWZmZXJGaWxsIDw9IDEpIHJldHVybjtcbiAgICB0aGlzLmRyYWluaW5nQnVmZmVyID0gIXRoaXMuZHJhaW5pbmdCdWZmZXI7XG4gICAgaWYgKHRoaXMuZHJhaW5pbmdCdWZmZXIpIHtcbiAgICAgIHRoaXMuZGl2ZXJzaW9uT3BlbiA9IGZhbHNlO1xuICAgIH1cbiAgICBidXMuZW1pdCgnc2Z4JywgJ3ZhbHZlX3RvZ2dsZScpO1xuICAgIHRoaXMuZW1pdFN0YXRlKCk7XG4gIH1cblxuICBhcHBseUNvYWd1bGF0aW9uRG9zZSh2b2x1bWVMOiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IGNvYWcgPSB0aGlzLndhdmUuY29hZztcbiAgICBjb25zdCBzYWZlVm9sID0gTWF0aC5tYXgoMCwgcm91bmQyKHZvbHVtZUwpKTtcbiAgICBjb25zdCBhY2N1cmFjeSA9IGNvbXB1dGVEb3NlQWNjdXJhY3koc2FmZVZvbCwgY29hZy5leGFjdFZvbHVtZUwpO1xuICAgIGNvYWcuZG9zZWQgPSB0cnVlO1xuICAgIGNvYWcubGFzdEFjY3VyYWN5ID0gYWNjdXJhY3k7XG4gICAgY29hZy5sYXN0RG9zZUwgPSBzYWZlVm9sO1xuXG4gICAgY29uc3QgcmVsRGlmZiA9IChzYWZlVm9sIC0gY29hZy5leGFjdFZvbHVtZUwpIC8gY29hZy5leGFjdFZvbHVtZUw7XG4gICAgbGV0IHJlZHVjdGlvbkZhY3RvciA9IDAuMzU7XG4gICAgbGV0IHRvbmU6ICdvaycgfCAnd2FybicgfCAnYmFkJyA9ICd3YXJuJztcbiAgICBsZXQgbXNnID0gJyc7XG5cbiAgICBpZiAoTWF0aC5hYnMocmVsRGlmZikgPD0gMC4wNikge1xuICAgICAgcmVkdWN0aW9uRmFjdG9yID0gMC44OTtcbiAgICAgIHRvbmUgPSAnb2snO1xuICAgICAgbXNnID0gYE9wdGltYWwgQWx1bSBkb3NlICgke3NhZmVWb2x9IEwpISBGbG9jY3VsYXRpb24gc2V0dGxpbmcgdHVyYmlkaXR5LmA7XG4gICAgfSBlbHNlIGlmIChNYXRoLmFicyhyZWxEaWZmKSA8PSAwLjE4KSB7XG4gICAgICByZWR1Y3Rpb25GYWN0b3IgPSAwLjcyO1xuICAgICAgdG9uZSA9ICdpbmZvJyBhcyAnb2snO1xuICAgICAgbXNnID0gYENsb3NlIEFsdW0gZG9zZSAoJHtzYWZlVm9sfSBMLCBleGFjdCAke2NvYWcuZXhhY3RWb2x1bWVMfSBMKS4gUGFydGlhbCBzZXR0bGluZy5gO1xuICAgIH0gZWxzZSBpZiAocmVsRGlmZiA+IDAuMTgpIHtcbiAgICAgIHJlZHVjdGlvbkZhY3RvciA9IDAuNTg7XG4gICAgICB0aGlzLndhdGVyLnBoID0gcm91bmQyKE1hdGgubWF4KDMuNSwgdGhpcy53YXRlci5waCAtIDAuNDUpKTtcbiAgICAgIHRvbmUgPSAnd2Fybic7XG4gICAgICBtc2cgPSBgT3Zlci1kb3NlZCBBbHVtICgke3NhZmVWb2x9IEwgPiAke2NvYWcuZXhhY3RWb2x1bWVMfSBMKSEgTWlsZCBwSCBkcm9wLmA7XG4gICAgfSBlbHNlIHtcbiAgICAgIHJlZHVjdGlvbkZhY3RvciA9IDAuMzI7XG4gICAgICB0b25lID0gJ3dhcm4nO1xuICAgICAgbXNnID0gYFVuZGVyLWRvc2VkIEFsdW0gKCR7c2FmZVZvbH0gTCA8ICR7Y29hZy5leGFjdFZvbHVtZUx9IEwpLiBSZS1jYWxjdWxhdGUgTVx1MjA4MVZcdTIwODEgPSBNXHUyMDgyVlx1MjA4MiFgO1xuICAgIH1cblxuICAgIGNvbnN0IGJhc2VUdXJiID0gTWF0aC5tYXgodGhpcy53YXRlci50dXJiaWRpdHksIHRoaXMud2F2ZS5pbml0aWFsV2F0ZXIudHVyYmlkaXR5ICogMC41KTtcbiAgICBjb25zdCBuZXh0VHVyYiA9IE1hdGgubWF4KDAuNjUsIHJvdW5kMihiYXNlVHVyYiAqICgxIC0gcmVkdWN0aW9uRmFjdG9yKSkpO1xuICAgIHRoaXMud2F0ZXIudHVyYmlkaXR5ID0gTWF0aC5taW4odGhpcy53YXRlci50dXJiaWRpdHksIG5leHRUdXJiKTtcblxuICAgIGJ1cy5lbWl0KCdzZngnLCAnZG9zZV9hcHBseScpO1xuICAgIGJ1cy5lbWl0KCd2Zng6ZG9zZScsICdjb2FndWxhdGlvbicsIDB4MzhiZGY4KTtcbiAgICBidXMuZW1pdCgndG9hc3QnLCB7IHRleHQ6IG1zZywgdG9uZSB9KTtcbiAgICB0aGlzLmVtaXRTdGF0ZSgpO1xuICB9XG5cbiAgc3RhcnRCYWNrd2FzaCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLmJhY2t3YXNoaW5nKSByZXR1cm47XG4gICAgdGhpcy5iYWNrd2FzaGluZyA9IHRydWU7XG4gICAgdGhpcy5iYWNrd2FzaFRpbWVyID0gMDtcbiAgICB0aGlzLmZvdWxpbmdXYXJuZWQgPSBmYWxzZTtcbiAgICBidXMuZW1pdCgnc2Z4JywgJ2JhY2t3YXNoJyk7XG4gICAgYnVzLmVtaXQoJ3ZmeDpiYWNrd2FzaCcpO1xuICAgIGJ1cy5lbWl0KCd0b2FzdCcsIHsgdGV4dDogJ0hvbGxvdy1GaWJlciBCYWNrd2FzaCBjeWNsZSBpbml0aWF0ZWQuLi4nLCB0b25lOiAnaW5mbycgfSk7XG4gICAgdGhpcy5lbWl0U3RhdGUoKTtcbiAgfVxuXG4gIGFkZFRpdHJhdGlvbkRyb3BzKGRyb3BzOiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IHBoVGFzayA9IHRoaXMud2F2ZS5waDtcbiAgICBwaFRhc2suY3VycmVudERyb3BzID0gTWF0aC5taW4oMTgsIHBoVGFzay5jdXJyZW50RHJvcHMgKyBkcm9wcyk7XG4gICAgYnVzLmVtaXQoJ3NmeCcsICdkcm9wX3BpcGV0dGUnKTtcblxuICAgIGlmIChNYXRoLmFicyhwaFRhc2suY3VycmVudERyb3BzIC0gcGhUYXNrLnRhcmdldERyb3BzKSA8PSAxKSB7XG4gICAgICBpZiAoIXBoVGFzay50aXRyYXRpb25Eb25lKSB7XG4gICAgICAgIHBoVGFzay50aXRyYXRpb25Eb25lID0gdHJ1ZTtcbiAgICAgICAgYnVzLmVtaXQoJ3RvYXN0Jywge1xuICAgICAgICAgIHRleHQ6IGBFbmRwb2ludCByZWFjaGVkIGF0ICR7cGhUYXNrLmN1cnJlbnREcm9wc30gZHJvcHMhIFNhbXBsZSBNXHUyMDgyID0gJHtwaFRhc2suc2FtcGxlTW9sYXJpdHl9IE0gcmV2ZWFsZWQuYCxcbiAgICAgICAgICB0b25lOiAnb2snLFxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHBoVGFzay5jdXJyZW50RHJvcHMgPiBwaFRhc2sudGFyZ2V0RHJvcHMgKyAxKSB7XG4gICAgICBidXMuZW1pdCgndG9hc3QnLCB7XG4gICAgICAgIHRleHQ6ICdUaXRyYXRpb24gb3ZlcnNob3QgZW5kcG9pbnQhIFJlc2V0IHNhbXBsZSBmbGFzayB0byByZXRyeS4nLFxuICAgICAgICB0b25lOiAnd2FybicsXG4gICAgICB9KTtcbiAgICB9XG4gICAgdGhpcy5lbWl0U3RhdGUoKTtcbiAgfVxuXG4gIHJlc2V0VGl0cmF0aW9uKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgdGhpcy53YXZlLnBoLmN1cnJlbnREcm9wcyA9IDA7XG4gICAgYnVzLmVtaXQoJ3NmeCcsICd1aV9jbGljaycpO1xuICAgIHRoaXMuZW1pdFN0YXRlKCk7XG4gIH1cblxuICBhcHBseVBoRG9zZSh2b2x1bWVMOiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IHBoVGFzayA9IHRoaXMud2F2ZS5waDtcbiAgICBjb25zdCBzYWZlVm9sID0gTWF0aC5tYXgoMCwgcm91bmQyKHZvbHVtZUwpKTtcbiAgICBjb25zdCBhY2N1cmFjeSA9IGNvbXB1dGVEb3NlQWNjdXJhY3koc2FmZVZvbCwgcGhUYXNrLmV4YWN0Vm9sdW1lTCk7XG4gICAgcGhUYXNrLmRvc2VkID0gdHJ1ZTtcbiAgICBwaFRhc2subGFzdEFjY3VyYWN5ID0gYWNjdXJhY3k7XG5cbiAgICAvLyBDYWxjdWxhdGUgcGh5c2ljYWwgcEggc2hpZnQgcHJvcG9ydGlvbmFsIHRvIHJhdGlvIGFwcGxpZWQvZXhhY3QgZnJvbSBpbml0aWFsIHBIIHRvd2FyZCA3LjJcbiAgICBjb25zdCByYXRpbyA9IHNhZmVWb2wgLyBwaFRhc2suZXhhY3RWb2x1bWVMO1xuICAgIGNvbnN0IHN0YXJ0UGggPSB0aGlzLndhdmUuaW5pdGlhbFdhdGVyLnBoO1xuICAgIGNvbnN0IHRhcmdldFBoID0gNy4yO1xuICAgIGNvbnN0IG5ld1BoID0gcm91bmQyKE1hdGgubWluKDEzLjIsIE1hdGgubWF4KDEuOCwgc3RhcnRQaCArICh0YXJnZXRQaCAtIHN0YXJ0UGgpICogcmF0aW8pKSk7XG4gICAgdGhpcy53YXRlci5waCA9IG5ld1BoO1xuXG4gICAgY29uc3Qgb2sgPSBuZXdQaCA+PSBTQUZFX0xJTUlUUy5QSF9NSU4gJiYgbmV3UGggPD0gU0FGRV9MSU1JVFMuUEhfTUFYO1xuICAgIGJ1cy5lbWl0KCdzZngnLCAnZG9zZV9hcHBseScpO1xuICAgIGJ1cy5lbWl0KCd2Zng6ZG9zZScsICdwaCcsIG9rID8gMHgxMGI5ODEgOiAweGY1OWUwYik7XG4gICAgYnVzLmVtaXQoJ3RvYXN0Jywge1xuICAgICAgdGV4dDogb2tcbiAgICAgICAgPyBgQmFzaW4gbmV1dHJhbGl6ZWQgdG8gcEggJHtuZXdQaC50b0ZpeGVkKDIpfSAoU0FGRSkhYFxuICAgICAgICA6IGBwSCBzaGlmdGVkIHRvICR7bmV3UGgudG9GaXhlZCgyKX0gXHUyMDE0IG91dHNpZGUgNi41XHUyMDEzOC41LiBBZGp1c3QgVlx1MjA4MSFgLFxuICAgICAgdG9uZTogb2sgPyAnb2snIDogJ3dhcm4nLFxuICAgIH0pO1xuICAgIHRoaXMuZW1pdFN0YXRlKCk7XG4gIH1cblxuICB0b2dnbGVBZXJhdGlvbigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIHRoaXMuYWVyYXRpb25PbiA9ICF0aGlzLmFlcmF0aW9uT247XG4gICAgYnVzLmVtaXQoJ3NmeCcsICd2YWx2ZV90b2dnbGUnKTtcbiAgICB0aGlzLmVtaXRTdGF0ZSgpO1xuICB9XG5cbiAgYXBwbHlDaGxvcmluZURvc2Uodm9sdW1lTDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICBjb25zdCBjaGxvciA9IHRoaXMud2F2ZS5jaGxvcjtcbiAgICBjb25zdCBzYWZlVm9sID0gTWF0aC5tYXgoMCwgcm91bmQyKHZvbHVtZUwpKTtcbiAgICBjb25zdCBhY2N1cmFjeSA9IGNvbXB1dGVEb3NlQWNjdXJhY3koc2FmZVZvbCwgY2hsb3IuZXhhY3RWb2x1bWVMKTtcbiAgICBjaGxvci5kb3NlZCA9IHRydWU7XG4gICAgY2hsb3IubGFzdEFjY3VyYWN5ID0gYWNjdXJhY3k7XG5cbiAgICAvLyBFeGFjdCBkaWx1dGlvbjogQzIgPSAoQzEgKiBWMSkgLyBWMlxuICAgIGNvbnN0IHJlc2lkdWFsID0gcm91bmQyKChjaGxvci5zdG9ja0NvbmNNZ0wgKiBzYWZlVm9sKSAvIGNobG9yLmJhc2luVm9sdW1lTCk7XG4gICAgdGhpcy53YXRlci5jaGxvcmluZSA9IE1hdGgubWluKDYuMCwgTWF0aC5tYXgoMCwgcmVzaWR1YWwpKTtcblxuICAgIGNvbnN0IG9rID1cbiAgICAgIHRoaXMud2F0ZXIuY2hsb3JpbmUgPj0gU0FGRV9MSU1JVFMuQ0xfTUlOICYmXG4gICAgICB0aGlzLndhdGVyLmNobG9yaW5lIDw9IFNBRkVfTElNSVRTLkNMX01BWDtcblxuICAgIGJ1cy5lbWl0KCdzZngnLCAnZG9zZV9hcHBseScpO1xuICAgIGJ1cy5lbWl0KCd2Zng6ZG9zZScsICdjaGxvcmluYXRpb24nLCBvayA/IDB4MzhiZGY4IDogMHhlZjQ0NDQpO1xuICAgIGJ1cy5lbWl0KCd0b2FzdCcsIHtcbiAgICAgIHRleHQ6IG9rXG4gICAgICAgID8gYENobG9yaW5lIHJlc2lkdWFsIGF0ICR7dGhpcy53YXRlci5jaGxvcmluZS50b0ZpeGVkKDIpfSBtZy9MIChTQUZFKSFgXG4gICAgICAgIDogYENobG9yaW5lIGF0ICR7dGhpcy53YXRlci5jaGxvcmluZS50b0ZpeGVkKDIpfSBtZy9MIFx1MjAxNCB0YXJnZXQgMC41XHUyMDEzMi4wIG1nL0whYCxcbiAgICAgIHRvbmU6IG9rID8gJ29rJyA6ICd3YXJuJyxcbiAgICB9KTtcbiAgICB0aGlzLmVtaXRTdGF0ZSgpO1xuICB9XG5cbiAgcmVsZWFzZVRvR3JpZCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IGNvbXAgPSBldmFsdWF0ZUNvbXBsaWFuY2UodGhpcy53YXRlcik7XG5cbiAgICBpZiAoY29tcC5hbGxTYWZlKSB7XG4gICAgICB0aGlzLnN0cmVhayArPSAxO1xuICAgICAgdGhpcy5iZXN0U3RyZWFrID0gTWF0aC5tYXgodGhpcy5iZXN0U3RyZWFrLCB0aGlzLnN0cmVhayk7XG4gICAgICBjb25zdCBhY2N1cmFjeUF2ZyA9XG4gICAgICAgICh0aGlzLndhdmUuY29hZy5sYXN0QWNjdXJhY3kgK1xuICAgICAgICAgIHRoaXMud2F2ZS5waC5sYXN0QWNjdXJhY3kgK1xuICAgICAgICAgIHRoaXMud2F2ZS5jaGxvci5sYXN0QWNjdXJhY3kpIC9cbiAgICAgICAgMztcbiAgICAgIGNvbnN0IGJhc2VSZXdhcmQgPSAxMjAwICsgdGhpcy53YXZlLndhdmVOdW1iZXIgKiAyNTA7XG4gICAgICBjb25zdCBhY2N1cmFjeUJvbnVzID0gTWF0aC5yb3VuZChhY2N1cmFjeUF2ZyAqIDQ1MCk7XG4gICAgICBjb25zdCBzdHJlYWtNdWx0ID0gMSArIE1hdGgubWluKDEuNSwgKHRoaXMuc3RyZWFrIC0gMSkgKiAwLjE1KTtcbiAgICAgIGNvbnN0IHRvdGFsUmV3YXJkID0gTWF0aC5yb3VuZCgoYmFzZVJld2FyZCArIGFjY3VyYWN5Qm9udXMpICogc3RyZWFrTXVsdCk7XG5cbiAgICAgIHRoaXMuZnVuZGluZyArPSB0b3RhbFJld2FyZDtcbiAgICAgIHRoaXMud2F0ZXJUcmVhdGVkS0wgKz0gdGhpcy53YXZlLnZvbHVtZUtMO1xuICAgICAgdGhpcy5wZXJzaXN0QmVzdHMoKTtcblxuICAgICAgYnVzLmVtaXQoJ3NmeCcsICdyZWxlYXNlX3N1Y2Nlc3MnKTtcbiAgICAgIGJ1cy5lbWl0KCd2Zng6cmVsZWFzZScsIHRydWUpO1xuICAgICAgYnVzLmVtaXQoJ3RvYXN0Jywge1xuICAgICAgICB0ZXh0OiBgUkVMRUFTRSBBUFBST1ZFRCEgKyQke3RvdGFsUmV3YXJkLnRvTG9jYWxlU3RyaW5nKCl9ICgrJHt0aGlzLndhdmUudm9sdW1lS0x9IGtMKWAsXG4gICAgICAgIHRvbmU6ICdvaycsXG4gICAgICB9KTtcblxuICAgICAgdGhpcy5zZWxlY3RlZFN0YWdlID0gbnVsbDtcbiAgICAgIGJ1cy5lbWl0KCdzdGFnZTpzZWxlY3RlZCcsIG51bGwpO1xuICAgICAgdGhpcy5sb2FkV2F2ZSh0aGlzLndhdmUud2F2ZU51bWJlciArIDEpO1xuICAgICAgdGhpcy5lbWl0U3RhdGUoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zdHJlYWsgPSAwO1xuICAgICAgdGhpcy5mdW5kaW5nID0gTWF0aC5tYXgoMCwgdGhpcy5mdW5kaW5nIC0gNjAwKTtcbiAgICAgIHRoaXMucGVybWl0cyA9IE1hdGgubWF4KDAsIHRoaXMucGVybWl0cyAtIDEpO1xuICAgICAgYnVzLmVtaXQoJ3NmeCcsICdjb21wbGlhbmNlX2ZhaWwnKTtcbiAgICAgIGJ1cy5lbWl0KCd2Zng6cmVsZWFzZScsIGZhbHNlKTtcblxuICAgICAgY29uc3QgZmFpbHVyZXM6IHN0cmluZ1tdID0gW107XG4gICAgICBpZiAoIWNvbXAudHVyYmlkaXR5T2spIGZhaWx1cmVzLnB1c2goJ1R1cmJpZGl0eScpO1xuICAgICAgaWYgKCFjb21wLnBoT2spIGZhaWx1cmVzLnB1c2goJ3BIJyk7XG4gICAgICBpZiAoIWNvbXAuZG9PaykgZmFpbHVyZXMucHVzaCgnRE8nKTtcbiAgICAgIGlmICghY29tcC5jaGxvcmluZU9rKSBmYWlsdXJlcy5wdXNoKCdDbFx1MjA4MicpO1xuXG4gICAgICBidXMuZW1pdCgndG9hc3QnLCB7XG4gICAgICAgIHRleHQ6IGBDT01QTElBTkNFIFZJT0xBVElPTiAoJHtmYWlsdXJlcy5qb2luKCcsICcpfSkhIC0kNjAwICYgLTEgUGVybWl0YCxcbiAgICAgICAgdG9uZTogJ2JhZCcsXG4gICAgICB9KTtcblxuICAgICAgaWYgKHRoaXMucGVybWl0cyA8PSAwKSB7XG4gICAgICAgIHRoaXMudHJpZ2dlckdhbWVPdmVyKFxuICAgICAgICAgIGBDb21wbGlhbmNlIHBlcm1pdHMgZXhoYXVzdGVkIGFmdGVyIHJlbGVhc2luZyBvdXQtb2Ytc3BlYyB3YXRlciAoJHtmYWlsdXJlcy5qb2luKCcsICcpfSkuYFxuICAgICAgICApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5lbWl0U3RhdGUoKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJHYW1lT3ZlcihyZWFzb246IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICB0aGlzLmdhbWVPdmVyUmVhc29uID0gcmVhc29uO1xuICAgIHRoaXMuc2VsZWN0ZWRTdGFnZSA9IG51bGw7XG4gICAgdGhpcy5wZXJzaXN0QmVzdHMoKTtcbiAgICBidXMuZW1pdCgnc3RhZ2U6c2VsZWN0ZWQnLCBudWxsKTtcbiAgICB0aGlzLmVtaXRTdGF0ZSgpO1xuICB9XG5cbiAgc3RlcChyYXdEdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgdGhpcy5wYXVzZWQpIHJldHVybjtcbiAgICAvLyBHZW50bHkgc2xvdyByZWFsLXRpbWUgZmxvdyB3aGlsZSB0aGUgZW5naW5lZXIgaXMgZm9jdXNlZCBpbiBhIExhYiBQYW5lbFxuICAgIGNvbnN0IHRpbWVTY2FsZSA9IHRoaXMuc2VsZWN0ZWRTdGFnZSAhPT0gbnVsbCA/IDAuMzUgOiAxLjA7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjI1LCBNYXRoLm1heCgwLCByYXdEdCkpICogdGltZVNjYWxlO1xuICAgIGlmIChkdCA8PSAwKSByZXR1cm47XG5cbiAgICAvLyAxLiBJbmZsb3cgJiBCdWZmZXIgRGl2ZXJzaW9uXG4gICAgY29uc3QgaW5mbG93ID0gdGhpcy53YXZlLmluZmxvd1JhdGUgKiBkdDtcbiAgICBpZiAodGhpcy5kaXZlcnNpb25PcGVuICYmIHRoaXMuYnVmZmVyRmlsbCA8IDEwMCkge1xuICAgICAgY29uc3QgZGl2ZXJ0ZWQgPSBpbmZsb3cgKiAwLjc4O1xuICAgICAgdGhpcy5idWZmZXJGaWxsID0gTWF0aC5taW4oMTAwLCB0aGlzLmJ1ZmZlckZpbGwgKyBkaXZlcnRlZCAqIDEuMTUpO1xuICAgICAgdGhpcy5iYXNpbkZpbGwgPSBNYXRoLm1pbigxMDAsIHRoaXMuYmFzaW5GaWxsICsgKGluZmxvdyAtIGRpdmVydGVkKSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuYmFzaW5GaWxsID0gTWF0aC5taW4oMTAwLCB0aGlzLmJhc2luRmlsbCArIGluZmxvdyk7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuZHJhaW5pbmdCdWZmZXIgJiYgdGhpcy5idWZmZXJGaWxsID4gMCkge1xuICAgICAgY29uc3QgZHJhaW5lZCA9IE1hdGgubWluKHRoaXMuYnVmZmVyRmlsbCwgNi4wICogZHQpO1xuICAgICAgdGhpcy5idWZmZXJGaWxsID0gTWF0aC5tYXgoMCwgdGhpcy5idWZmZXJGaWxsIC0gZHJhaW5lZCk7XG4gICAgICB0aGlzLmJhc2luRmlsbCA9IE1hdGgubWluKDk2LCB0aGlzLmJhc2luRmlsbCArIGRyYWluZWQgKiAwLjM1KTtcbiAgICAgIGlmICh0aGlzLmJ1ZmZlckZpbGwgPD0gMC4xKSB7XG4gICAgICAgIHRoaXMuZHJhaW5pbmdCdWZmZXIgPSBmYWxzZTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBPdmVyZmxvdyB3YXJuaW5nICYgcGVuYWx0eVxuICAgIGlmICh0aGlzLmJhc2luRmlsbCA+PSA4MiAmJiAhdGhpcy5vdmVyZmxvd1dhcm5lZCkge1xuICAgICAgdGhpcy5vdmVyZmxvd1dhcm5lZCA9IHRydWU7XG4gICAgICBidXMuZW1pdCgnc2Z4JywgJ2FsZXJ0X2NoaW1lJyk7XG4gICAgICBidXMuZW1pdCgndG9hc3QnLCB7XG4gICAgICAgIHRleHQ6ICdCQVNJTiBMRVZFTCBDUklUSUNBTCAoPjgyJSkhIERpdmVydCB0byBCdWZmZXIgb3IgcmVsZWFzZSBiYXRjaCEnLFxuICAgICAgICB0b25lOiAnd2FybicsXG4gICAgICB9KTtcbiAgICB9XG4gICAgaWYgKHRoaXMuYmFzaW5GaWxsID49IDEwMCkge1xuICAgICAgdGhpcy5iYXNpbkZpbGwgPSA1ODtcbiAgICAgIHRoaXMub3ZlcmZsb3dXYXJuZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMuc3RyZWFrID0gMDtcbiAgICAgIHRoaXMucGVybWl0cyA9IE1hdGgubWF4KDAsIHRoaXMucGVybWl0cyAtIDEpO1xuICAgICAgYnVzLmVtaXQoJ3NmeCcsICdjb21wbGlhbmNlX2ZhaWwnKTtcbiAgICAgIGJ1cy5lbWl0KCd0b2FzdCcsIHtcbiAgICAgICAgdGV4dDogJ0JBU0lOIE9WRVJGTE9XISBFbWVyZ2VuY3kgYnlwYXNzIHRyaWdnZXJlZCAoLTEgUGVybWl0KScsXG4gICAgICAgIHRvbmU6ICdiYWQnLFxuICAgICAgfSk7XG4gICAgICBpZiAodGhpcy5wZXJtaXRzIDw9IDApIHtcbiAgICAgICAgdGhpcy50cmlnZ2VyR2FtZU92ZXIoJ0NhdGFzdHJvcGhpYyBzdG9ybSBydW5vZmYgb3ZlcmZsb3cgZXhoYXVzdGVkIHBsYW50IHBlcm1pdHMuJyk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyAyLiBNaWNyb2ZpbHRyYXRpb24gSG9sbG93LUZpYmVyIFBvbGlzaGluZyAmIEZvdWxpbmdcbiAgICBpZiAodGhpcy5iYWNrd2FzaGluZykge1xuICAgICAgdGhpcy5iYWNrd2FzaFRpbWVyICs9IHJhd0R0OyAvLyBCYWNrd2FzaCBydW5zIGF0IGZ1bGwgcmVhbC10aW1lIHNwZWVkIGZvciBzbmFwcHkgVVhcbiAgICAgIHRoaXMuZmlsdGVyRm91bGluZyA9IE1hdGgubWF4KFxuICAgICAgICAwLFxuICAgICAgICB0aGlzLmZpbHRlckZvdWxpbmcgKiAoMSAtIHJhd0R0ICogMS40KVxuICAgICAgKTtcbiAgICAgIGlmICh0aGlzLmJhY2t3YXNoVGltZXIgPj0gdGhpcy5iYWNrd2FzaER1cmF0aW9uKSB7XG4gICAgICAgIHRoaXMuYmFja3dhc2hpbmcgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5iYWNrd2FzaFRpbWVyID0gMDtcbiAgICAgICAgdGhpcy5maWx0ZXJGb3VsaW5nID0gMDtcbiAgICAgICAgYnVzLmVtaXQoJ3RvYXN0Jywge1xuICAgICAgICAgIHRleHQ6ICdNaWNyb2ZpbHRyYXRpb24gY2FydHJpZGdlcyBjbGVhbiAoMCUgZm91bGluZykhJyxcbiAgICAgICAgICB0b25lOiAnb2snLFxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgLy8gRm91bGluZyBhY2N1bXVsYXRlcyBmYXN0ZXIgd2l0aCBoaWdoIHR1cmJpZGl0eSBvciBkdXJpbmcgc3VyZ2VzXG4gICAgICBjb25zdCBmb3VsaW5nUmF0ZSA9XG4gICAgICAgICh0aGlzLndhdGVyLnR1cmJpZGl0eSA+IDUgPyAyLjQgOiAwLjcpICogKHRoaXMud2F2ZS5pc1N1cmdlID8gMS41IDogMS4wKTtcbiAgICAgIHRoaXMuZmlsdGVyRm91bGluZyA9IE1hdGgubWluKDEwMCwgdGhpcy5maWx0ZXJGb3VsaW5nICsgZm91bGluZ1JhdGUgKiBkdCk7XG5cbiAgICAgIGlmICh0aGlzLmZpbHRlckZvdWxpbmcgPj0gNzUgJiYgIXRoaXMuZm91bGluZ1dhcm5lZCkge1xuICAgICAgICB0aGlzLmZvdWxpbmdXYXJuZWQgPSB0cnVlO1xuICAgICAgICBidXMuZW1pdCgnc2Z4JywgJ2FsZXJ0X2NoaW1lJyk7XG4gICAgICAgIGJ1cy5lbWl0KCd0b2FzdCcsIHtcbiAgICAgICAgICB0ZXh0OiAnTWljcm9maWx0cmF0aW9uIG1lbWJyYW5lcyBmb3VsZWQgKD43NSUpISBSdW4gQmFja3dhc2guJyxcbiAgICAgICAgICB0b25lOiAnd2FybicsXG4gICAgICAgIH0pO1xuICAgICAgfVxuXG4gICAgICAvLyBJZiBjb2FndWxhdGlvbiBzZXR0bGVkIHR1cmJpZGl0eSB1bmRlciA0LjggTlRVIGFuZCBmaWx0ZXIgaXMgaGVhbHRoeSwgcG9saXNoIGJlbG93IDEuMCBOVFVcbiAgICAgIGlmICh0aGlzLmZpbHRlckZvdWxpbmcgPCA3NSAmJiB0aGlzLndhdGVyLnR1cmJpZGl0eSA8IDQuOCAmJiB0aGlzLndhdGVyLnR1cmJpZGl0eSA+IDAuNDgpIHtcbiAgICAgICAgY29uc3QgcG9saXNoUmF0ZSA9IHRoaXMuZmlsdGVyRm91bGluZyA8IDQwID8gMS40NSA6IDAuNzU7XG4gICAgICAgIHRoaXMud2F0ZXIudHVyYmlkaXR5ID0gcm91bmQyKFxuICAgICAgICAgIE1hdGgubWF4KDAuNDgsIHRoaXMud2F0ZXIudHVyYmlkaXR5IC0gcG9saXNoUmF0ZSAqIGR0KVxuICAgICAgICApO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDMuIERpc3NvbHZlZCBPeHlnZW4gQWVyYXRpb25cbiAgICBpZiAodGhpcy5hZXJhdGlvbk9uICYmIHRoaXMud2F0ZXIuZGlzc29sdmVkT3h5Z2VuIDwgOC42KSB7XG4gICAgICB0aGlzLndhdGVyLmRpc3NvbHZlZE94eWdlbiA9IHJvdW5kMihcbiAgICAgICAgTWF0aC5taW4oOC42LCB0aGlzLndhdGVyLmRpc3NvbHZlZE94eWdlbiArIDAuOTUgKiByYXdEdClcbiAgICAgICk7XG4gICAgfVxuXG4gICAgdGhpcy5lbWl0U3RhdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgY29tcHV0ZU9iamVjdGl2ZSgpOiBzdHJpbmcge1xuICAgIGNvbnN0IGNvbXAgPSBldmFsdWF0ZUNvbXBsaWFuY2UodGhpcy53YXRlcik7XG4gICAgaWYgKHRoaXMud2F2ZS5pc1N1cmdlICYmICF0aGlzLmRpdmVyc2lvbk9wZW4gJiYgdGhpcy5iYXNpbkZpbGwgPiA0MiAmJiB0aGlzLmJ1ZmZlckZpbGwgPCA5NSkge1xuICAgICAgcmV0dXJuICdTVVJHRTogQ2xpY2sgU3RhZ2UgMSAoSW50YWtlKSB0byBvcGVuIEJ1ZmZlciBEaXZlcnNpb24gVmFsdmUhJztcbiAgICB9XG4gICAgaWYgKHRoaXMuZmlsdGVyRm91bGluZyA+PSA3NSAmJiAhdGhpcy5iYWNrd2FzaGluZykge1xuICAgICAgcmV0dXJuICdGSUxURVIgQ0xPR0dFRDogQ2xpY2sgU3RhZ2UgMyAoTWljcm9maWx0cmF0aW9uKSB0byBydW4gQmFja3dhc2ghJztcbiAgICB9XG4gICAgaWYgKCFjb21wLnR1cmJpZGl0eU9rKSB7XG4gICAgICBpZiAoIXRoaXMud2F2ZS5jb2FnLmRvc2VkIHx8IHRoaXMud2F0ZXIudHVyYmlkaXR5ID49IDQuOCkge1xuICAgICAgICByZXR1cm4gJ1N0ZXAgMTogQ2xpY2sgU3RhZ2UgMiAoQ29hZ3VsYXRpb24pICYgY2FsY3VsYXRlIEFsdW0gVlx1MjA4MSc7XG4gICAgICB9XG4gICAgICByZXR1cm4gJ01pY3JvZmlsdHJhdGlvbiBwb2xpc2hpbmcgdHVyYmlkaXR5IGJlbG93IDEuMCBOVFUuLi4nO1xuICAgIH1cbiAgICBpZiAoIWNvbXAucGhPaykge1xuICAgICAgcmV0dXJuICdTdGVwIDI6IENsaWNrIFN0YWdlIDQgKHBIIEJhc2luKSB0byBydW4gVGl0cmF0aW9uICYgTmV1dHJhbGl6ZSc7XG4gICAgfVxuICAgIGlmICghY29tcC5kb09rIHx8ICFjb21wLmNobG9yaW5lT2spIHtcbiAgICAgIHJldHVybiAnU3RlcCAzOiBDbGljayBTdGFnZSA1IChDaGxvcmluYXRpb24pIGZvciBBZXJhdGlvbiAmIENsXHUyMDgyIGRvc2UnO1xuICAgIH1cbiAgICByZXR1cm4gJ0FMTCBTUEVDUyBHUkVFTiEgQ2xpY2sgU3RhZ2UgNiAoR3JpZCBWYWx2ZSkgdG8gcmVsZWFzZSBjbGVhbiB3YXRlciEnO1xuICB9XG5cbiAgZ2V0U25hcHNob3QoKTogUGxhbnRTbmFwc2hvdCB7XG4gICAgY29uc3QgY29tcGxpYW5jZSA9IGV2YWx1YXRlQ29tcGxpYW5jZSh0aGlzLndhdGVyKTtcbiAgICByZXR1cm4ge1xuICAgICAgc2NyZWVuOiB0aGlzLnNjcmVlbixcbiAgICAgIHBhdXNlZDogdGhpcy5wYXVzZWQsXG4gICAgICB3YXZlTnVtYmVyOiB0aGlzLndhdmUud2F2ZU51bWJlcixcbiAgICAgIHdhdmVOYW1lOiB0aGlzLndhdmUubmFtZSxcbiAgICAgIGlzU3VyZ2U6IHRoaXMud2F2ZS5pc1N1cmdlLFxuICAgICAgZnVuZGluZzogdGhpcy5mdW5kaW5nLFxuICAgICAgc2NvcmU6IHRoaXMuZnVuZGluZyxcbiAgICAgIHdhdGVyVHJlYXRlZEtMOiB0aGlzLndhdGVyVHJlYXRlZEtMLFxuICAgICAgc3RyZWFrOiB0aGlzLnN0cmVhayxcbiAgICAgIGJlc3RTdHJlYWs6IHRoaXMuYmVzdFN0cmVhayxcbiAgICAgIHBlcm1pdHM6IHRoaXMucGVybWl0cyxcbiAgICAgIG1heFBlcm1pdHM6IHRoaXMubWF4UGVybWl0cyxcbiAgICAgIGJhc2luRmlsbDogcm91bmQyKHRoaXMuYmFzaW5GaWxsKSxcbiAgICAgIGJ1ZmZlckZpbGw6IHJvdW5kMih0aGlzLmJ1ZmZlckZpbGwpLFxuICAgICAgZGl2ZXJzaW9uT3BlbjogdGhpcy5kaXZlcnNpb25PcGVuLFxuICAgICAgZHJhaW5pbmdCdWZmZXI6IHRoaXMuZHJhaW5pbmdCdWZmZXIsXG4gICAgICBmaWx0ZXJGb3VsaW5nOiByb3VuZDIodGhpcy5maWx0ZXJGb3VsaW5nKSxcbiAgICAgIGJhY2t3YXNoaW5nOiB0aGlzLmJhY2t3YXNoaW5nLFxuICAgICAgYmFja3dhc2hQcm9ncmVzczogdGhpcy5iYWNrd2FzaGluZ1xuICAgICAgICA/IE1hdGgubWluKDEsIHRoaXMuYmFja3dhc2hUaW1lciAvIHRoaXMuYmFja3dhc2hEdXJhdGlvbilcbiAgICAgICAgOiAwLFxuICAgICAgYWVyYXRpb25PbjogdGhpcy5hZXJhdGlvbk9uLFxuICAgICAgc2VsZWN0ZWRTdGFnZTogdGhpcy5zZWxlY3RlZFN0YWdlLFxuICAgICAgd2F0ZXI6IHsgLi4udGhpcy53YXRlciB9LFxuICAgICAgY29tcGxpYW5jZSxcbiAgICAgIGNvYWc6IHsgLi4udGhpcy53YXZlLmNvYWcgfSxcbiAgICAgIHBoOiB7IC4uLnRoaXMud2F2ZS5waCB9LFxuICAgICAgY2hsb3I6IHsgLi4udGhpcy53YXZlLmNobG9yIH0sXG4gICAgICBvYmplY3RpdmVUZXh0OiB0aGlzLmNvbXB1dGVPYmplY3RpdmUoKSxcbiAgICAgIGdhbWVPdmVyUmVhc29uOiB0aGlzLmdhbWVPdmVyUmVhc29uLFxuICAgICAgYmVzdEZ1bmRpbmc6IHRoaXMuYmVzdEZ1bmRpbmcsXG4gICAgICBiZXN0VHJlYXRlZEtMOiB0aGlzLmJlc3RUcmVhdGVkS0wsXG4gICAgICBwbGF5ZXI6IHtcbiAgICAgICAgc2VsZWN0ZWRTdGFnZTogdGhpcy5zZWxlY3RlZFN0YWdlLFxuICAgICAgICBkaXZlcnNpb25PcGVuOiB0aGlzLmRpdmVyc2lvbk9wZW4sXG4gICAgICAgIGFlcmF0aW9uT246IHRoaXMuYWVyYXRpb25PbixcbiAgICAgIH0sXG4gICAgICBsaXZlczogdGhpcy5wZXJtaXRzLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGVtaXRTdGF0ZSgpOiB2b2lkIHtcbiAgICBidXMuZW1pdCgnc3RhdGU6Y2hhbmdlZCcsIHRoaXMuZ2V0U25hcHNob3QoKSk7XG4gIH1cblxuICBkaXNwb3NlKCk6IHZvaWQge1xuICAgIHRoaXMudW5yZWdpc3RlckF1dG9TYXZlPy4oKTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgQXVkaW9Db250cm9sbGVyIH0gZnJvbSAnLi4vYXVkaW8nO1xuaW1wb3J0IHsgZ2V0SW5kaWNhdG9yQ29sb3JDc3MsIHJvdW5kMiB9IGZyb20gJy4uL2NoZW1pc3RyeSc7XG5pbXBvcnQgeyBidXMgfSBmcm9tICcuLi9ldmVudHMnO1xuaW1wb3J0IHR5cGUgeyBQbGFudFNpbXVsYXRpb24gfSBmcm9tICcuLi9zaW11bGF0aW9uJztcbmltcG9ydCB0eXBlIHsgUGxhbnRTbmFwc2hvdCwgU3RhZ2VJZCB9IGZyb20gJy4uL3R5cGVzJztcblxuZXhwb3J0IGNsYXNzIEh1ZENvbnRyb2xsZXIge1xuICBwcml2YXRlIHNpbTogUGxhbnRTaW11bGF0aW9uO1xuICBwcml2YXRlIGF1ZGlvOiBBdWRpb0NvbnRyb2xsZXI7XG4gIHByaXZhdGUgbGF0ZXN0U3RhdGU6IFBsYW50U25hcHNob3Q7XG4gIHByaXZhdGUgcmVuZGVyZWRTdGFnZTogU3RhZ2VJZCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHJlbmRlcmVkV2F2ZSA9IDA7XG5cbiAgLy8gUGVyLXN0YWdlIGtleXBhZCBkcmFmdCB2YWx1ZXNcbiAgcHJpdmF0ZSBpbnB1dERyYWZ0czogUmVjb3JkPCdjb2FndWxhdGlvbicgfCAncGgnIHwgJ2NobG9yaW5hdGlvbicsIHN0cmluZz4gPSB7XG4gICAgY29hZ3VsYXRpb246ICcxMCcsXG4gICAgcGg6ICcxMCcsXG4gICAgY2hsb3JpbmF0aW9uOiAnNicsXG4gIH07XG5cbiAgLy8gRE9NIHJlZmVyZW5jZXNcbiAgcHJpdmF0ZSBodWRUb3AgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXRvcCcpITtcbiAgcHJpdmF0ZSBodWRCb3R0b20gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWJvdHRvbScpITtcbiAgcHJpdmF0ZSBzdXJnZUJhbm5lciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdXJnZS1iYW5uZXInKSE7XG4gIHByaXZhdGUgbGFiUGFuZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGFiLXBhbmVsJykhO1xuICBwcml2YXRlIGxhYlN0YWdlVGFnID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xhYi1zdGFnZS10YWcnKSE7XG4gIHByaXZhdGUgbGFiVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGFiLXRpdGxlJykhO1xuICBwcml2YXRlIGxhYkJvZHkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGFiLWJvZHknKSE7XG4gIHByaXZhdGUgdGl0bGVPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLW92ZXJsYXknKSE7XG4gIHByaXZhdGUgaGVscE92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaGVscC1vdmVybGF5JykhO1xuICBwcml2YXRlIGdhbWVvdmVyT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYW1lb3Zlci1vdmVybGF5JykhO1xuICBwcml2YXRlIHRvYXN0Q29udGFpbmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RvYXN0LWNvbnRhaW5lcicpITtcblxuICBjb25zdHJ1Y3RvcihzaW06IFBsYW50U2ltdWxhdGlvbiwgYXVkaW86IEF1ZGlvQ29udHJvbGxlcikge1xuICAgIHRoaXMuc2ltID0gc2ltO1xuICAgIHRoaXMuYXVkaW8gPSBhdWRpbztcbiAgICB0aGlzLmxhdGVzdFN0YXRlID0gc2ltLmdldFNuYXBzaG90KCk7XG5cbiAgICB0aGlzLmJpbmRTdGF0aWNDb250cm9scygpO1xuXG4gICAgYnVzLm9uKCdzdGF0ZTpjaGFuZ2VkJywgKHNuYXA6IFBsYW50U25hcHNob3QpID0+IHtcbiAgICAgIHRoaXMubGF0ZXN0U3RhdGUgPSBzbmFwO1xuICAgICAgdGhpcy5yZW5kZXIoc25hcCk7XG4gICAgfSk7XG5cbiAgICBidXMub24oJ3RvYXN0JywgKHsgdGV4dCwgdG9uZSB9KSA9PiB7XG4gICAgICB0aGlzLnNob3dUb2FzdCh0ZXh0LCB0b25lKTtcbiAgICB9KTtcblxuICAgIHRoaXMucmVuZGVyKHRoaXMubGF0ZXN0U3RhdGUpO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kU3RhdGljQ29udHJvbHMoKTogdm9pZCB7XG4gICAgY29uc3Qgc3RhcnRCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0JykhO1xuICAgIGNvbnN0IHJlc3RhcnRCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJlc3RhcnQnKSE7XG4gICAgY29uc3QgcGF1c2VCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBhdXNlJykhO1xuICAgIGNvbnN0IG11dGVCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSE7XG4gICAgY29uc3QgaGVscEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taGVscCcpITtcbiAgICBjb25zdCBoZWxwQ2xvc2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWhlbHAtY2xvc2UnKSE7XG4gICAgY29uc3QgaGVscE9rID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1oZWxwLW9rJykhO1xuICAgIGNvbnN0IGxhYkNsb3NlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1sYWItY2xvc2UnKSE7XG4gICAgY29uc3QgcXVpY2tSZWxlYXNlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1xdWljay1yZWxlYXNlJykhO1xuXG4gICAgc3RhcnRCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB2b2lkIHRoaXMuYXVkaW8uaW5pdE9uR2VzdHVyZSgpO1xuICAgICAgdGhpcy5zaW0uc3RhcnROZXdTaGlmdCgpO1xuICAgIH0pO1xuXG4gICAgcmVzdGFydEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby5pbml0T25HZXN0dXJlKCk7XG4gICAgICB0aGlzLnNpbS5zdGFydE5ld1NoaWZ0KCk7XG4gICAgfSk7XG5cbiAgICBwYXVzZUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby5pbml0T25HZXN0dXJlKCk7XG4gICAgICB0aGlzLnNpbS50b2dnbGVQYXVzZWQoKTtcbiAgICB9KTtcblxuICAgIG11dGVCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB2b2lkIHRoaXMuYXVkaW8uaW5pdE9uR2VzdHVyZSgpO1xuICAgICAgY29uc3QgbXV0ZWQgPSB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZS1sYWJlbCcpIS50ZXh0Q29udGVudCA9IG11dGVkID8gJ01VVEVEJyA6ICdTRlggT04nO1xuICAgICAgbXV0ZUJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBtdXRlZCk7XG4gICAgfSk7XG5cbiAgICBjb25zdCBvcGVuSGVscCA9ICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby5pbml0T25HZXN0dXJlKCk7XG4gICAgICB0aGlzLmhlbHBPdmVybGF5LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5zaW0uc2V0UGF1c2VkKHRydWUpO1xuICAgIH07XG4gICAgY29uc3QgY2xvc2VIZWxwID0gKCkgPT4ge1xuICAgICAgdGhpcy5oZWxwT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuc2ltLnNldFBhdXNlZChmYWxzZSk7XG4gICAgfTtcblxuICAgIGhlbHBCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBvcGVuSGVscCk7XG4gICAgaGVscENsb3NlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgY2xvc2VIZWxwKTtcbiAgICBoZWxwT2suYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBjbG9zZUhlbHApO1xuXG4gICAgbGFiQ2xvc2UuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNpbS5zZWxlY3RTdGFnZShudWxsKTtcbiAgICB9KTtcblxuICAgIHF1aWNrUmVsZWFzZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby5pbml0T25HZXN0dXJlKCk7XG4gICAgICBpZiAodGhpcy5sYXRlc3RTdGF0ZS5jb21wbGlhbmNlLmFsbFNhZmUpIHtcbiAgICAgICAgdGhpcy5zaW0ucmVsZWFzZVRvR3JpZCgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5zaW0uc2VsZWN0U3RhZ2UoJ3JlbGVhc2UnKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIC8vIEJvdHRvbSBzZW5zb3IgY2FyZHMganVtcCBzdHJhaWdodCB0byB0aGUgcmVsZXZhbnQgc3RhZ2VcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLnNlbnNvci1jYXJkW2RhdGEtc3RhZ2VdJykuZm9yRWFjaCgoY2FyZCkgPT4ge1xuICAgICAgY2FyZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdm9pZCB0aGlzLmF1ZGlvLmluaXRPbkdlc3R1cmUoKTtcbiAgICAgICAgY29uc3Qgc3QgPSBjYXJkLmRhdGFzZXQuc3RhZ2UgYXMgU3RhZ2VJZCB8IHVuZGVmaW5lZDtcbiAgICAgICAgaWYgKHN0KSB0aGlzLnNpbS5zZWxlY3RTdGFnZShzdCk7XG4gICAgICB9KTtcbiAgICB9KTtcblxuICAgIC8vIEtleWJvYXJkIHNob3J0Y3V0cyAoU3BhY2UgPSBQYXVzZSwgRXNjYXBlID0gY2xvc2UgbGFiIGRyYXdlciwgMS02ID0gc2VsZWN0IHN0YWdlcylcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChldikgPT4ge1xuICAgICAgaWYgKHRoaXMubGF0ZXN0U3RhdGUuc2NyZWVuID09PSAndGl0bGUnICYmIChldi5rZXkgPT09ICdFbnRlcicgfHwgZXYua2V5ID09PSAnICcpKSB7XG4gICAgICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHZvaWQgdGhpcy5hdWRpby5pbml0T25HZXN0dXJlKCk7XG4gICAgICAgIHRoaXMuc2ltLnN0YXJ0TmV3U2hpZnQoKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMubGF0ZXN0U3RhdGUuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICAgIGlmIChldi5rZXkgPT09ICdFc2NhcGUnKSB7XG4gICAgICAgIGlmICghdGhpcy5oZWxwT3ZlcmxheS5jbGFzc0xpc3QuY29udGFpbnMoJ2hpZGRlbicpKSB7XG4gICAgICAgICAgY2xvc2VIZWxwKCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5zaW0uc2VsZWN0U3RhZ2UobnVsbCk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAoZXYua2V5ID09PSAncCcgfHwgZXYua2V5ID09PSAnUCcpIHtcbiAgICAgICAgdGhpcy5zaW0udG9nZ2xlUGF1c2VkKCk7XG4gICAgICB9IGVsc2UgaWYgKGV2LmtleSA+PSAnMScgJiYgZXYua2V5IDw9ICc2Jykge1xuICAgICAgICBjb25zdCBzdGFnZXM6IFN0YWdlSWRbXSA9IFtcbiAgICAgICAgICAnaW50YWtlJyxcbiAgICAgICAgICAnY29hZ3VsYXRpb24nLFxuICAgICAgICAgICdmaWx0cmF0aW9uJyxcbiAgICAgICAgICAncGgnLFxuICAgICAgICAgICdjaGxvcmluYXRpb24nLFxuICAgICAgICAgICdyZWxlYXNlJyxcbiAgICAgICAgXTtcbiAgICAgICAgdGhpcy5zaW0uc2VsZWN0U3RhZ2Uoc3RhZ2VzW051bWJlcihldi5rZXkpIC0gMV0pO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXIoczogUGxhbnRTbmFwc2hvdCk6IHZvaWQge1xuICAgIC8vIFNjcmVlbiBvdmVybGF5c1xuICAgIHRoaXMudGl0bGVPdmVybGF5LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHMuc2NyZWVuICE9PSAndGl0bGUnKTtcbiAgICB0aGlzLmdhbWVvdmVyT3ZlcmxheS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzLnNjcmVlbiAhPT0gJ2dhbWVvdmVyJyk7XG4gICAgdGhpcy5odWRUb3AuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgcy5zY3JlZW4gIT09ICdwbGF5aW5nJyk7XG4gICAgdGhpcy5odWRCb3R0b20uY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgcy5zY3JlZW4gIT09ICdwbGF5aW5nJyk7XG5cbiAgICBpZiAocy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1iZXN0JykhLnRleHRDb250ZW50ID1cbiAgICAgICAgYEJFU1QgRlVORElORzogJCR7cy5iZXN0RnVuZGluZy50b0xvY2FsZVN0cmluZygpfSAvLyBCRVNUIFZPTFVNRTogJHtzLmJlc3RUcmVhdGVkS0x9IGtMYDtcbiAgICAgIHRoaXMubGFiUGFuZWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnN1cmdlQmFubmVyLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmIChzLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJykge1xuICAgICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhbWVvdmVyLXJlYXNvbicpIS50ZXh0Q29udGVudCA9IHMuZ2FtZU92ZXJSZWFzb247XG4gICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ28tZnVuZGluZycpIS50ZXh0Q29udGVudCA9IGAkJHtzLmZ1bmRpbmcudG9Mb2NhbGVTdHJpbmcoKX1gO1xuICAgICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dvLXRyZWF0ZWQnKSEudGV4dENvbnRlbnQgPSBgJHtzLndhdGVyVHJlYXRlZEtMfSBrTGA7XG4gICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ28td2F2ZXMnKSEudGV4dENvbnRlbnQgPSBgJHtNYXRoLm1heCgwLCBzLndhdmVOdW1iZXIgLSAxKX1gO1xuICAgICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dvLXN0cmVhaycpIS50ZXh0Q29udGVudCA9IGAke3MuYmVzdFN0cmVha31cdTAwRDdgO1xuICAgICAgdGhpcy5sYWJQYW5lbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuc3VyZ2VCYW5uZXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gUmVzZXQgZHJhZnQgc3VnZ2VzdGlvbnMgb24gbmV3IHdhdmVcbiAgICBpZiAodGhpcy5yZW5kZXJlZFdhdmUgIT09IHMud2F2ZU51bWJlcikge1xuICAgICAgdGhpcy5yZW5kZXJlZFdhdmUgPSBzLndhdmVOdW1iZXI7XG4gICAgICB0aGlzLmlucHV0RHJhZnRzLmNvYWd1bGF0aW9uID0gJzAnO1xuICAgICAgdGhpcy5pbnB1dERyYWZ0cy5waCA9ICcwJztcbiAgICAgIHRoaXMuaW5wdXREcmFmdHMuY2hsb3JpbmF0aW9uID0gJzAnO1xuICAgIH1cblxuICAgIC8vIFRvcCB0ZWxlbWV0cnlcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWZ1bmRpbmcnKSEudGV4dENvbnRlbnQgPSBgJCR7cy5mdW5kaW5nLnRvTG9jYWxlU3RyaW5nKCl9YDtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXRyZWF0ZWQnKSEudGV4dENvbnRlbnQgPSBgJHtzLndhdGVyVHJlYXRlZEtMfSBrTGA7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC13YXZlJykhLnRleHRDb250ZW50ID0gYCR7cy53YXZlTnVtYmVyfWA7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zdHJlYWsnKSEudGV4dENvbnRlbnQgPSBgJHtzLnN0cmVha31cdTAwRDdgO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtcGVybWl0cycpIS50ZXh0Q29udGVudCA9XG4gICAgICAnXHUyNUNGJy5yZXBlYXQocy5wZXJtaXRzKSArICdcdTI1Q0InLnJlcGVhdChNYXRoLm1heCgwLCBzLm1heFBlcm1pdHMgLSBzLnBlcm1pdHMpKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLW9iamVjdGl2ZS10ZXh0JykhLnRleHRDb250ZW50ID0gcy5vYmplY3RpdmVUZXh0O1xuXG4gICAgY29uc3QgcGF1c2VCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBhdXNlJykhO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcGF1c2UtbGFiZWwnKSEudGV4dENvbnRlbnQgPSBzLnBhdXNlZCA/ICdSRVNVTUUnIDogJ1BBVVNFJztcbiAgICBwYXVzZUJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBzLnBhdXNlZCk7XG5cbiAgICAvLyBTdXJnZSBiYW5uZXJcbiAgICBjb25zdCBzaG93U3VyZ2UgPSBzLmlzU3VyZ2UgJiYgIXMuZGl2ZXJzaW9uT3BlbiAmJiBzLmJ1ZmZlckZpbGwgPCA5NTtcbiAgICB0aGlzLnN1cmdlQmFubmVyLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFzaG93U3VyZ2UpO1xuXG4gICAgLy8gQm90dG9tIGxpdmUgc2Vuc29yIGdhdWdlc1xuICAgIHRoaXMudXBkYXRlU2Vuc29yR2F1Z2VzKHMpO1xuXG4gICAgLy8gTGFiIHBhbmVsIGRyYXdlclxuICAgIGlmIChzLnNlbGVjdGVkU3RhZ2UgPT09IG51bGwpIHtcbiAgICAgIHRoaXMubGFiUGFuZWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnJlbmRlcmVkU3RhZ2UgPSBudWxsO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmxhYlBhbmVsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgaWYgKHRoaXMucmVuZGVyZWRTdGFnZSAhPT0gcy5zZWxlY3RlZFN0YWdlKSB7XG4gICAgICAgIHRoaXMucmVuZGVyZWRTdGFnZSA9IHMuc2VsZWN0ZWRTdGFnZTtcbiAgICAgICAgdGhpcy5tb3VudExhYlN0YWdlKHMpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy51cGRhdGVMaXZlTGFiRmllbGRzKHMpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlU2Vuc29yR2F1Z2VzKHM6IFBsYW50U25hcHNob3QpOiB2b2lkIHtcbiAgICBjb25zdCBjID0gcy5jb21wbGlhbmNlO1xuICAgIGNvbnN0IHcgPSBzLndhdGVyO1xuXG4gICAgLy8gVHVyYmlkaXR5XG4gICAgY29uc3QgdHVyYlZhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYXVnZS10dXJiLXZhbCcpITtcbiAgICBjb25zdCB0dXJiU3RhdHVzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhdWdlLXR1cmItc3RhdHVzJykhO1xuICAgIGNvbnN0IHR1cmJGaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhdWdlLXR1cmItZmlsbCcpITtcbiAgICB0dXJiVmFsLnRleHRDb250ZW50ID0gYCR7dy50dXJiaWRpdHkudG9GaXhlZCgyKX0gTlRVYDtcbiAgICB0dXJiU3RhdHVzLnRleHRDb250ZW50ID0gYy50dXJiaWRpdHlPayA/ICdTQUZFJyA6ICdISUdIJztcbiAgICB0dXJiU3RhdHVzLmNsYXNzTmFtZSA9IGBzdGF0dXMtdGFnICR7Yy50dXJiaWRpdHlPayA/ICd0YWctb2snIDogJ3RhZy13YXJuJ31gO1xuICAgIHR1cmJGaWxsLnN0eWxlLndpZHRoID0gYCR7TWF0aC5taW4oMTAwLCAody50dXJiaWRpdHkgLyAyNSkgKiAxMDApfSVgO1xuICAgIHR1cmJGaWxsLnN0eWxlLmJhY2tncm91bmRDb2xvciA9IGMudHVyYmlkaXR5T2sgPyAnIzEwYjk4MScgOiAnI2Y1OWUwYic7XG4gICAgdHVyYlZhbC5jbG9zZXN0KCcuc2Vuc29yLWNhcmQnKSEuY2xhc3NMaXN0LnRvZ2dsZSgnc3BlYy1vaycsIGMudHVyYmlkaXR5T2spO1xuICAgIHR1cmJWYWwuY2xvc2VzdCgnLnNlbnNvci1jYXJkJykhLmNsYXNzTGlzdC50b2dnbGUoJ3NwZWMtYmFkJywgIWMudHVyYmlkaXR5T2spO1xuXG4gICAgLy8gcEhcbiAgICBjb25zdCBwaFZhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYXVnZS1waC12YWwnKSE7XG4gICAgY29uc3QgcGhTdGF0dXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ2F1Z2UtcGgtc3RhdHVzJykhO1xuICAgIGNvbnN0IHBoTWFya2VyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhdWdlLXBoLW1hcmtlcicpITtcbiAgICBwaFZhbC50ZXh0Q29udGVudCA9IGAke3cucGgudG9GaXhlZCgyKX0gcEhgO1xuICAgIHBoU3RhdHVzLnRleHRDb250ZW50ID0gYy5waE9rID8gJ1NBRkUnIDogdy5waCA8IDYuNSA/ICdBQ0lEJyA6ICdCQVNFJztcbiAgICBwaFN0YXR1cy5jbGFzc05hbWUgPSBgc3RhdHVzLXRhZyAke2MucGhPayA/ICd0YWctb2snIDogJ3RhZy13YXJuJ31gO1xuICAgIHBoTWFya2VyLnN0eWxlLmxlZnQgPSBgJHtNYXRoLm1pbig5OCwgTWF0aC5tYXgoMiwgKHcucGggLyAxNCkgKiAxMDApKX0lYDtcbiAgICBwaFZhbC5jbG9zZXN0KCcuc2Vuc29yLWNhcmQnKSEuY2xhc3NMaXN0LnRvZ2dsZSgnc3BlYy1vaycsIGMucGhPayk7XG4gICAgcGhWYWwuY2xvc2VzdCgnLnNlbnNvci1jYXJkJykhLmNsYXNzTGlzdC50b2dnbGUoJ3NwZWMtYmFkJywgIWMucGhPayk7XG5cbiAgICAvLyBEaXNzb2x2ZWQgT3h5Z2VuXG4gICAgY29uc3QgZG9WYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ2F1Z2UtZG8tdmFsJykhO1xuICAgIGNvbnN0IGRvU3RhdHVzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhdWdlLWRvLXN0YXR1cycpITtcbiAgICBjb25zdCBkb0ZpbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ2F1Z2UtZG8tZmlsbCcpITtcbiAgICBkb1ZhbC50ZXh0Q29udGVudCA9IGAke3cuZGlzc29sdmVkT3h5Z2VuLnRvRml4ZWQoMSl9IG1nL0xgO1xuICAgIGRvU3RhdHVzLnRleHRDb250ZW50ID0gYy5kb09rID8gJ1NBRkUnIDogJ0xPVyc7XG4gICAgZG9TdGF0dXMuY2xhc3NOYW1lID0gYHN0YXR1cy10YWcgJHtjLmRvT2sgPyAndGFnLW9rJyA6ICd0YWctd2Fybid9YDtcbiAgICBkb0ZpbGwuc3R5bGUud2lkdGggPSBgJHtNYXRoLm1pbigxMDAsICh3LmRpc3NvbHZlZE94eWdlbiAvIDEwKSAqIDEwMCl9JWA7XG4gICAgZG9GaWxsLnN0eWxlLmJhY2tncm91bmRDb2xvciA9IGMuZG9PayA/ICcjMTBiOTgxJyA6ICcjMzhiZGY4JztcbiAgICBkb1ZhbC5jbG9zZXN0KCcuc2Vuc29yLWNhcmQnKSEuY2xhc3NMaXN0LnRvZ2dsZSgnc3BlYy1vaycsIGMuZG9Payk7XG4gICAgZG9WYWwuY2xvc2VzdCgnLnNlbnNvci1jYXJkJykhLmNsYXNzTGlzdC50b2dnbGUoJ3NwZWMtYmFkJywgIWMuZG9Payk7XG5cbiAgICAvLyBDaGxvcmluZSBSZXNpZHVhbFxuICAgIGNvbnN0IGNsVmFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhdWdlLWNsLXZhbCcpITtcbiAgICBjb25zdCBjbFN0YXR1cyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYXVnZS1jbC1zdGF0dXMnKSE7XG4gICAgY29uc3QgY2xGaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhdWdlLWNsLWZpbGwnKSE7XG4gICAgY2xWYWwudGV4dENvbnRlbnQgPSBgJHt3LmNobG9yaW5lLnRvRml4ZWQoMil9IG1nL0xgO1xuICAgIGNsU3RhdHVzLnRleHRDb250ZW50ID0gYy5jaGxvcmluZU9rID8gJ1NBRkUnIDogdy5jaGxvcmluZSA8IDAuNSA/ICdMT1cnIDogJ0hJR0gnO1xuICAgIGNsU3RhdHVzLmNsYXNzTmFtZSA9IGBzdGF0dXMtdGFnICR7Yy5jaGxvcmluZU9rID8gJ3RhZy1vaycgOiB3LmNobG9yaW5lID4gMi4wID8gJ3RhZy1iYWQnIDogJ3RhZy13YXJuJ31gO1xuICAgIGNsRmlsbC5zdHlsZS53aWR0aCA9IGAke01hdGgubWluKDEwMCwgKHcuY2hsb3JpbmUgLyAzLjApICogMTAwKX0lYDtcbiAgICBjbEZpbGwuc3R5bGUuYmFja2dyb3VuZENvbG9yID0gYy5jaGxvcmluZU9rXG4gICAgICA/ICcjMTBiOTgxJ1xuICAgICAgOiB3LmNobG9yaW5lID4gMi4wXG4gICAgICAgID8gJyNlZjQ0NDQnXG4gICAgICAgIDogJyNmNTllMGInO1xuICAgIGNsVmFsLmNsb3Nlc3QoJy5zZW5zb3ItY2FyZCcpIS5jbGFzc0xpc3QudG9nZ2xlKCdzcGVjLW9rJywgYy5jaGxvcmluZU9rKTtcbiAgICBjbFZhbC5jbG9zZXN0KCcuc2Vuc29yLWNhcmQnKSEuY2xhc3NMaXN0LnRvZ2dsZSgnc3BlYy1iYWQnLCAhYy5jaGxvcmluZU9rKTtcblxuICAgIC8vIFF1aWNrIFJlbGVhc2UgQ1RBXG4gICAgY29uc3QgcmVsZWFzZUJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcXVpY2stcmVsZWFzZScpITtcbiAgICBjb25zdCByZWxlYXNlU3ViID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1xdWljay1yZWxlYXNlLXN1YicpITtcbiAgICByZWxlYXNlQnRuLmNsYXNzTGlzdC50b2dnbGUoJ3JlYWR5JywgYy5hbGxTYWZlKTtcbiAgICByZWxlYXNlU3ViLnRleHRDb250ZW50ID0gYy5hbGxTYWZlID8gJ1JFTEVBU0UgTk9XJyA6ICdUUkVBVCBGSVJTVCc7XG4gIH1cblxuICBwcml2YXRlIG1vdW50TGFiU3RhZ2UoczogUGxhbnRTbmFwc2hvdCk6IHZvaWQge1xuICAgIGNvbnN0IHN0YWdlID0gcy5zZWxlY3RlZFN0YWdlO1xuICAgIGlmICghc3RhZ2UpIHJldHVybjtcblxuICAgIGNvbnN0IG1ldGE6IFJlY29yZDxTdGFnZUlkLCBbc3RyaW5nLCBzdHJpbmddPiA9IHtcbiAgICAgIGludGFrZTogWydTVEFHRSAwMSAvLyBGTE9XIENPTlRST0wnLCAnSW50YWtlICYgU3VyZ2UgQnVmZmVyJ10sXG4gICAgICBjb2FndWxhdGlvbjogWydTVEFHRSAwMiAvLyBNXHUyMDgxVlx1MjA4MSA9IE1cdTIwODJWXHUyMDgyJywgJ0NvYWd1bGF0aW9uIEJhc2luJ10sXG4gICAgICBmaWx0cmF0aW9uOiBbJ1NUQUdFIDAzIC8vIEhPTExPVy1GSUJFUicsICdNaWNyb2ZpbHRyYXRpb24gUmFjayddLFxuICAgICAgcGg6IFsnU1RBR0UgMDQgLy8gVElUUkFUSU9OJywgJ3BIIE5ldXRyYWxpemF0aW9uJ10sXG4gICAgICBjaGxvcmluYXRpb246IFsnU1RBR0UgMDUgLy8gRElTSU5GRUNUSU9OJywgJ0FlcmF0aW9uICYgQ2hsb3JpbmF0aW9uJ10sXG4gICAgICByZWxlYXNlOiBbJ1NUQUdFIDA2IC8vIENPTVBMSUFOQ0UnLCAnTXVuaWNpcGFsIEdyaWQgVmFsdmUnXSxcbiAgICB9O1xuXG4gICAgdGhpcy5sYWJTdGFnZVRhZy50ZXh0Q29udGVudCA9IG1ldGFbc3RhZ2VdWzBdO1xuICAgIHRoaXMubGFiVGl0bGUudGV4dENvbnRlbnQgPSBtZXRhW3N0YWdlXVsxXTtcblxuICAgIGlmIChzdGFnZSA9PT0gJ2ludGFrZScpIHtcbiAgICAgIHRoaXMubGFiQm9keS5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJsYWItY2FyZFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJsYWItY2FyZC10aXRsZVwiPklOQ09NSU5HIFJVTk9GRjogJHtzLndhdmVOYW1lLnRvVXBwZXJDYXNlKCl9PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImt2LWdyaWRcIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJrdi1pdGVtXCI+PHNwYW4gY2xhc3M9XCJrdi1rXCI+TUFJTiBCQVNJTiBMRVZFTDwvc3Bhbj48c3BhbiBpZD1cImxpdmUtYmFzaW4tZmlsbFwiIGNsYXNzPVwia3YtdlwiPiR7TWF0aC5yb3VuZChzLmJhc2luRmlsbCl9JTwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJrdi1pdGVtXCI+PHNwYW4gY2xhc3M9XCJrdi1rXCI+QlVGRkVSIFRBTks8L3NwYW4+PHNwYW4gaWQ9XCJsaXZlLWJ1ZmZlci1maWxsXCIgY2xhc3M9XCJrdi12XCI+JHtNYXRoLnJvdW5kKHMuYnVmZmVyRmlsbCl9JTwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwicHJvZ3Jlc3MtdHJhY2tcIj48ZGl2IGlkPVwibGl2ZS1iYXNpbi1iYXJcIiBjbGFzcz1cInByb2dyZXNzLWZpbGxcIj48L2Rpdj48L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnRuLXJvd1wiIHN0eWxlPVwibWFyZ2luLXRvcDo2cHg7XCI+XG4gICAgICAgICAgICA8YnV0dG9uIGlkPVwiYnRuLWRpdmVydFwiIGNsYXNzPVwiYWN0aW9uLWJ0blwiIHR5cGU9XCJidXR0b25cIj48L2J1dHRvbj5cbiAgICAgICAgICAgIDxidXR0b24gaWQ9XCJidG4tZHJhaW5cIiBjbGFzcz1cImFjdGlvbi1idG4gYnRuLWFtYmVyXCIgdHlwZT1cImJ1dHRvblwiPjwvYnV0dG9uPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImxhYi1jYXJkXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImxhYi1jYXJkLXRpdGxlXCI+T1BFUkFUT1IgUFJPVE9DT0w8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiZm9ybXVsYS1ib3hcIj5cbiAgICAgICAgICAgIE9wZW4gdGhlIDxzdHJvbmc+RGl2ZXJzaW9uIFZhbHZlPC9zdHJvbmc+IGR1cmluZyBTdG9ybSBTdXJnZXMgdG8gcm91dGUgNzglIG9mIGV4Y2VzcyBydW5vZmYgaW50byB0aGUgU3VyZ2UgQnVmZmVyIFRhbmsgYmVmb3JlIG1haW4gYmFzaW5zIGhpdCAxMDAlIG92ZXJmbG93LlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgIGA7XG4gICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWRpdmVydCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5zaW0udG9nZ2xlRGl2ZXJzaW9uKCk7XG4gICAgICB9KTtcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZHJhaW4nKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuc2ltLnRvZ2dsZURyYWluQnVmZmVyKCk7XG4gICAgICB9KTtcbiAgICB9IGVsc2UgaWYgKHN0YWdlID09PSAnY29hZ3VsYXRpb24nKSB7XG4gICAgICBjb25zdCBjID0gcy5jb2FnO1xuICAgICAgdGhpcy5sYWJCb2R5LmlubmVySFRNTCA9IGBcbiAgICAgICAgPGRpdiBjbGFzcz1cImxhYi1jYXJkXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImxhYi1jYXJkLXRpdGxlXCI+QUxVTSBESUxVVElPTiBGT1JNVUxBPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImZvcm11bGEtYm94XCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiZm9ybXVsYS1lcVwiPk1cdTIwODEgXHUwMEQ3IFZcdTIwODEgPSBNXHUyMDgyIFx1MDBENyBWXHUyMDgyICBcdTIxRDIgIFZcdTIwODEgPSAoTVx1MjA4MiBcdTAwRDcgVlx1MjA4MikgXHUwMEY3IE1cdTIwODE8L2Rpdj5cbiAgICAgICAgICAgIENhbGN1bGF0ZSBleGFjdCBzdG9jayBBbHVtIHZvbHVtZSA8c3Ryb25nPlZcdTIwODEgKEwpPC9zdHJvbmc+IHRvIGZsb2NjdWxhdGUgc3VzcGVuZGVkIHNpbHQuXG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImt2LWdyaWRcIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJrdi1pdGVtXCI+PHNwYW4gY2xhc3M9XCJrdi1rXCI+U1RPQ0sgQUxVTSAoTVx1MjA4MSk8L3NwYW4+PHNwYW4gY2xhc3M9XCJrdi12XCI+JHtjLnN0b2NrTW9sYXJpdHl9IE08L3NwYW4+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwia3YtaXRlbVwiPjxzcGFuIGNsYXNzPVwia3Yta1wiPlRBUkdFVCBDT05DIChNXHUyMDgyKTwvc3Bhbj48c3BhbiBjbGFzcz1cImt2LXZcIj4ke2MudGFyZ2V0TW9sYXJpdHl9IE08L3NwYW4+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwia3YtaXRlbVwiPjxzcGFuIGNsYXNzPVwia3Yta1wiPkJBU0lOIFZPTFVNRSAoVlx1MjA4Mik8L3NwYW4+PHNwYW4gY2xhc3M9XCJrdi12XCI+JHtjLmJhc2luVm9sdW1lTH0gTDwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJrdi1pdGVtXCI+PHNwYW4gY2xhc3M9XCJrdi1rXCI+TElWRSBUVVJCSURJVFk8L3NwYW4+PHNwYW4gaWQ9XCJsaXZlLWNvYWctdHVyYlwiIGNsYXNzPVwia3YtdlwiPiR7cy53YXRlci50dXJiaWRpdHkudG9GaXhlZCgyKX0gTlRVPC9zcGFuPjwvZGl2PlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgJHt0aGlzLmJ1aWxkRG9zZUNhbGN1bGF0b3JNYXJrdXAoJ2NvYWd1bGF0aW9uJywgJ0RPU0UgQUxVTSAoVlx1MjA4MSknLCAwLCAzNSwgMC41KX1cbiAgICAgIGA7XG4gICAgICB0aGlzLmJpbmREb3NlQ2FsY3VsYXRvcignY29hZ3VsYXRpb24nLCAzNSwgKHZhbCkgPT4gdGhpcy5zaW0uYXBwbHlDb2FndWxhdGlvbkRvc2UodmFsKSk7XG4gICAgfSBlbHNlIGlmIChzdGFnZSA9PT0gJ2ZpbHRyYXRpb24nKSB7XG4gICAgICB0aGlzLmxhYkJvZHkuaW5uZXJIVE1MID0gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwibGFiLWNhcmRcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwibGFiLWNhcmQtdGl0bGVcIj5IT0xMT1ctRklCRVIgTUVNQlJBTkUgQ0FSVFJJREdFUzwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJrdi1ncmlkXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwia3YtaXRlbVwiPjxzcGFuIGNsYXNzPVwia3Yta1wiPk1FTUJSQU5FIEZPVUxJTkc8L3NwYW4+PHNwYW4gaWQ9XCJsaXZlLWZvdWwtcGN0XCIgY2xhc3M9XCJrdi12XCI+JHtNYXRoLnJvdW5kKHMuZmlsdGVyRm91bGluZyl9JTwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJrdi1pdGVtXCI+PHNwYW4gY2xhc3M9XCJrdi1rXCI+T1VUTEVUIFRVUkJJRElUWTwvc3Bhbj48c3BhbiBpZD1cImxpdmUtZm91bC10dXJiXCIgY2xhc3M9XCJrdi12XCI+JHtzLndhdGVyLnR1cmJpZGl0eS50b0ZpeGVkKDIpfSBOVFU8L3NwYW4+PC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cInByb2dyZXNzLXRyYWNrXCI+PGRpdiBpZD1cImxpdmUtZm91bC1iYXJcIiBjbGFzcz1cInByb2dyZXNzLWZpbGxcIj48L2Rpdj48L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiZm9ybXVsYS1ib3hcIiBzdHlsZT1cIm1hcmdpbi10b3A6NHB4O1wiPlxuICAgICAgICAgICAgTWljcm9maWx0cmF0aW9uIHBvbGlzaGVzIHNldHRsZWQgd2F0ZXIgYmVsb3cgPHN0cm9uZz4xLjAgTlRVPC9zdHJvbmc+IGF1dG9tYXRpY2FsbHkgd2hpbGUgZm91bGluZyBzdGF5cyB1bmRlciA8c3Ryb25nPjc1JTwvc3Ryb25nPi4gUnVuIHByZXNzdXJpemVkIEJhY2t3YXNoIHRvIGNsZWFyIGNsb2dnZWQgZmliZXJzLlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxidXR0b24gaWQ9XCJidG4tYmFja3dhc2hcIiBjbGFzcz1cImFjdGlvbi1idG4gYnRuLWVtZXJhbGRcIiB0eXBlPVwiYnV0dG9uXCIgc3R5bGU9XCJtYXJnaW4tdG9wOjRweDtcIj5SVU4gQkFDS1dBU0ggRkxVU0g8L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICBgO1xuICAgICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1iYWNrd2FzaCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5zaW0uc3RhcnRCYWNrd2FzaCgpO1xuICAgICAgfSk7XG4gICAgfSBlbHNlIGlmIChzdGFnZSA9PT0gJ3BoJykge1xuICAgICAgY29uc3QgcCA9IHMucGg7XG4gICAgICB0aGlzLmxhYkJvZHkuaW5uZXJIVE1MID0gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwibGFiLWNhcmRcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwibGFiLWNhcmQtdGl0bGVcIj4xLiBJTkRJQ0FUT1IgVElUUkFUSU9OIERST1AgVEVTVDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJ0aXRyYXRpb24tcm93XCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiZmxhc2stdmlzdWFsXCI+XG4gICAgICAgICAgICAgIDxkaXYgaWQ9XCJsaXZlLWZsYXNrLWxpcXVpZFwiIGNsYXNzPVwiZmxhc2stbGlxdWlkXCI+PC9kaXY+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJmbGFzay1tZXRhXCI+XG4gICAgICAgICAgICAgIDxkaXY+UmVhZ2VudDogPHN0cm9uZz4ke3AucmVhZ2VudE5hbWV9PC9zdHJvbmc+PC9kaXY+XG4gICAgICAgICAgICAgIDxkaXY+RHJvcHMgQWRkZWQ6IDxzdHJvbmcgaWQ9XCJsaXZlLWRyb3BzXCI+JHtwLmN1cnJlbnREcm9wc308L3N0cm9uZz48L2Rpdj5cbiAgICAgICAgICAgICAgPGRpdiBpZD1cImxpdmUtZmxhc2staGludFwiIHN0eWxlPVwiY29sb3I6IzhjYjJjNztcIj5BZGQgZHJvcHMgdW50aWwgc2FtcGxlIHR1cm5zIE5ldXRyYWwgR3JlZW48L2Rpdj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJidG4tcm93XCI+XG4gICAgICAgICAgICA8YnV0dG9uIGlkPVwiYnRuLWRyb3AtMVwiIGNsYXNzPVwiYWN0aW9uLWJ0blwiIHR5cGU9XCJidXR0b25cIj4rMSBEUk9QPC9idXR0b24+XG4gICAgICAgICAgICA8YnV0dG9uIGlkPVwiYnRuLWRyb3AtcmVzZXRcIiBjbGFzcz1cImFjdGlvbi1idG4gYnRuLWFtYmVyXCIgdHlwZT1cImJ1dHRvblwiPlJFU0VUIEZMQVNLPC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwibGFiLWNhcmRcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwibGFiLWNhcmQtdGl0bGVcIj4yLiBCVUxLIE5FVVRSQUxJWkFUSU9OIChNXHUyMDgxVlx1MjA4MSA9IE1cdTIwODJWXHUyMDgyKTwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJrdi1ncmlkXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwia3YtaXRlbVwiPjxzcGFuIGNsYXNzPVwia3Yta1wiPlNUT0NLICR7cC5yZWFnZW50TmFtZS5zcGxpdCgnICcpWzBdfSAoTVx1MjA4MSk8L3NwYW4+PHNwYW4gY2xhc3M9XCJrdi12XCI+JHtwLnN0b2NrTW9sYXJpdHl9IE08L3NwYW4+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwia3YtaXRlbVwiPjxzcGFuIGNsYXNzPVwia3Yta1wiPlNBTVBMRSBDT05DIChNXHUyMDgyKTwvc3Bhbj48c3BhbiBpZD1cImxpdmUtcGgtbTJcIiBjbGFzcz1cImt2LXZcIj4ke3AudGl0cmF0aW9uRG9uZSA/IGAke3Auc2FtcGxlTW9sYXJpdHl9IE1gIDogJ1JVTiBEUk9QIFRFU1QnfTwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJrdi1pdGVtXCI+PHNwYW4gY2xhc3M9XCJrdi1rXCI+QkFTSU4gVk9MVU1FIChWXHUyMDgyKTwvc3Bhbj48c3BhbiBjbGFzcz1cImt2LXZcIj4ke3AuYmFzaW5Wb2x1bWVMfSBMPC9zcGFuPjwvZGl2PlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImt2LWl0ZW1cIj48c3BhbiBjbGFzcz1cImt2LWtcIj5MSVZFIEJBU0lOIHBIPC9zcGFuPjxzcGFuIGlkPVwibGl2ZS1waC12YWxcIiBjbGFzcz1cImt2LXZcIj4ke3Mud2F0ZXIucGgudG9GaXhlZCgyKX08L3NwYW4+PC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICAke3RoaXMuYnVpbGREb3NlQ2FsY3VsYXRvck1hcmt1cCgncGgnLCBgRE9TRSAke3AucmVhZ2VudE5hbWUuc3BsaXQoJyAnKVswXX0gKFZcdTIwODEpYCwgMCwgMzUsIDAuNSl9XG4gICAgICBgO1xuICAgICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1kcm9wLTEnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuc2ltLmFkZFRpdHJhdGlvbkRyb3BzKDEpO1xuICAgICAgfSk7XG4gICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWRyb3AtcmVzZXQnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuc2ltLnJlc2V0VGl0cmF0aW9uKCk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMuYmluZERvc2VDYWxjdWxhdG9yKCdwaCcsIDM1LCAodmFsKSA9PiB0aGlzLnNpbS5hcHBseVBoRG9zZSh2YWwpKTtcbiAgICB9IGVsc2UgaWYgKHN0YWdlID09PSAnY2hsb3JpbmF0aW9uJykge1xuICAgICAgY29uc3QgY2wgPSBzLmNobG9yO1xuICAgICAgdGhpcy5sYWJCb2R5LmlubmVySFRNTCA9IGBcbiAgICAgICAgPGRpdiBjbGFzcz1cImxhYi1jYXJkXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImxhYi1jYXJkLXRpdGxlXCI+MS4gRElTU09MVkVEIE9YWUdFTiBBRVJBVElPTjwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJrdi1ncmlkXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwia3YtaXRlbVwiPjxzcGFuIGNsYXNzPVwia3Yta1wiPkRJU1NPTFZFRCBPXHUyMDgyPC9zcGFuPjxzcGFuIGlkPVwibGl2ZS1kby12YWxcIiBjbGFzcz1cImt2LXZcIj4ke3Mud2F0ZXIuZGlzc29sdmVkT3h5Z2VuLnRvRml4ZWQoMSl9IG1nL0w8L3NwYW4+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwia3YtaXRlbVwiPjxzcGFuIGNsYXNzPVwia3Yta1wiPlNBRkUgVEhSRVNIT0xEPC9zcGFuPjxzcGFuIGNsYXNzPVwia3YtdlwiPlx1MjI2NSA2LjUgbWcvTDwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8YnV0dG9uIGlkPVwiYnRuLWFlcmF0aW9uXCIgY2xhc3M9XCJhY3Rpb24tYnRuXCIgdHlwZT1cImJ1dHRvblwiPjwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImxhYi1jYXJkXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImxhYi1jYXJkLXRpdGxlXCI+Mi4gQ0hMT1JJTkFUSU9OIERJTFVUSU9OIChDXHUyMDgxVlx1MjA4MSA9IENcdTIwODJWXHUyMDgyKTwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJrdi1ncmlkXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwia3YtaXRlbVwiPjxzcGFuIGNsYXNzPVwia3Yta1wiPlNUT0NLIE5hT0NsIChDXHUyMDgxKTwvc3Bhbj48c3BhbiBjbGFzcz1cImt2LXZcIj4ke2NsLnN0b2NrQ29uY01nTH0gbWcvTDwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJrdi1pdGVtXCI+PHNwYW4gY2xhc3M9XCJrdi1rXCI+VEFSR0VUIENsXHUyMDgyIChDXHUyMDgyKTwvc3Bhbj48c3BhbiBjbGFzcz1cImt2LXZcIj4ke2NsLnRhcmdldENvbmNNZ0x9IG1nL0w8L3NwYW4+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwia3YtaXRlbVwiPjxzcGFuIGNsYXNzPVwia3Yta1wiPkJBU0lOIFZPTFVNRSAoVlx1MjA4Mik8L3NwYW4+PHNwYW4gY2xhc3M9XCJrdi12XCI+JHtjbC5iYXNpblZvbHVtZUx9IEw8L3NwYW4+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwia3YtaXRlbVwiPjxzcGFuIGNsYXNzPVwia3Yta1wiPkxJVkUgQ2xcdTIwODI8L3NwYW4+PHNwYW4gaWQ9XCJsaXZlLWNsLXZhbFwiIGNsYXNzPVwia3YtdlwiPiR7cy53YXRlci5jaGxvcmluZS50b0ZpeGVkKDIpfSBtZy9MPC9zcGFuPjwvZGl2PlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgJHt0aGlzLmJ1aWxkRG9zZUNhbGN1bGF0b3JNYXJrdXAoJ2NobG9yaW5hdGlvbicsICdET1NFIE5hT0NsIChWXHUyMDgxKScsIDAsIDIwLCAwLjUpfVxuICAgICAgYDtcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tYWVyYXRpb24nKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuc2ltLnRvZ2dsZUFlcmF0aW9uKCk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMuYmluZERvc2VDYWxjdWxhdG9yKCdjaGxvcmluYXRpb24nLCAyMCwgKHZhbCkgPT4gdGhpcy5zaW0uYXBwbHlDaGxvcmluZURvc2UodmFsKSk7XG4gICAgfSBlbHNlIGlmIChzdGFnZSA9PT0gJ3JlbGVhc2UnKSB7XG4gICAgICB0aGlzLmxhYkJvZHkuaW5uZXJIVE1MID0gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwibGFiLWNhcmRcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwibGFiLWNhcmQtdGl0bGVcIj5EUklOS0lORyBXQVRFUiBDT01QTElBTkNFIENIRUNLPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImt2LWdyaWRcIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJrdi1pdGVtXCI+PHNwYW4gY2xhc3M9XCJrdi1rXCI+VFVSQklESVRZIChcdTIyNjQgMS4wKTwvc3Bhbj48c3BhbiBpZD1cInJlbC10dXJiXCIgY2xhc3M9XCJrdi12XCI+LS08L3NwYW4+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwia3YtaXRlbVwiPjxzcGFuIGNsYXNzPVwia3Yta1wiPnBIICg2LjUgXHUyMDEzIDguNSk8L3NwYW4+PHNwYW4gaWQ9XCJyZWwtcGhcIiBjbGFzcz1cImt2LXZcIj4tLTwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJrdi1pdGVtXCI+PHNwYW4gY2xhc3M9XCJrdi1rXCI+RElTU09MVkVEIE9cdTIwODIgKFx1MjI2NSA2LjUpPC9zcGFuPjxzcGFuIGlkPVwicmVsLWRvXCIgY2xhc3M9XCJrdi12XCI+LS08L3NwYW4+PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwia3YtaXRlbVwiPjxzcGFuIGNsYXNzPVwia3Yta1wiPkNsXHUyMDgyICgwLjUgXHUyMDEzIDIuMCk8L3NwYW4+PHNwYW4gaWQ9XCJyZWwtY2xcIiBjbGFzcz1cImt2LXZcIj4tLTwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiZm9ybXVsYS1ib3hcIiBpZD1cInJlbC1zdW1tYXJ5XCIgc3R5bGU9XCJtYXJnaW4tdG9wOjRweDtcIj48L2Rpdj5cbiAgICAgICAgICA8YnV0dG9uIGlkPVwiYnRuLXJlbGVhc2UtdmFsdmVcIiBjbGFzcz1cImFjdGlvbi1idG4gYnRuLWVtZXJhbGRcIiB0eXBlPVwiYnV0dG9uXCIgc3R5bGU9XCJtYXJnaW4tdG9wOjZweDtcIj5PUEVOIE1VTklDSVBBTCBSRUxFQVNFIFZBTFZFPC9idXR0b24+XG4gICAgICAgIDwvZGl2PlxuICAgICAgYDtcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVsZWFzZS12YWx2ZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5zaW0ucmVsZWFzZVRvR3JpZCgpO1xuICAgICAgfSk7XG4gICAgfVxuXG4gICAgdGhpcy51cGRhdGVMaXZlTGFiRmllbGRzKHMpO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZERvc2VDYWxjdWxhdG9yTWFya3VwKFxuICAgIGtleTogJ2NvYWd1bGF0aW9uJyB8ICdwaCcgfCAnY2hsb3JpbmF0aW9uJyxcbiAgICBhcHBseUxhYmVsOiBzdHJpbmcsXG4gICAgbWluOiBudW1iZXIsXG4gICAgbWF4OiBudW1iZXIsXG4gICAgc3RlcDogbnVtYmVyXG4gICk6IHN0cmluZyB7XG4gICAgY29uc3QgdmFsID0gdGhpcy5pbnB1dERyYWZ0c1trZXldIHx8ICcwJztcbiAgICByZXR1cm4gYFxuICAgICAgPGRpdiBjbGFzcz1cImxhYi1jYXJkXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJsYWItY2FyZC10aXRsZVwiPkxBQiBNSVhFUiBET1NJTkcgQ09OVFJPTExFUjwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiZG9zZS1kaXNwbGF5XCI+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJkb3NlLXVuaXRcIj5WXHUyMDgxIFZPTFVNRTwvc3Bhbj5cbiAgICAgICAgICA8c3Bhbj48c3BhbiBpZD1cImRvc2UtdmFsLSR7a2V5fVwiIGNsYXNzPVwiZG9zZS12YWxcIj4ke3ZhbH08L3NwYW4+IDxzcGFuIGNsYXNzPVwiZG9zZS11bml0XCI+TDwvc3Bhbj48L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8aW5wdXQgaWQ9XCJkb3NlLXNsaWRlci0ke2tleX1cIiBjbGFzcz1cImRvc2Utc2xpZGVyXCIgdHlwZT1cInJhbmdlXCIgbWluPVwiJHttaW59XCIgbWF4PVwiJHttYXh9XCIgc3RlcD1cIiR7c3RlcH1cIiB2YWx1ZT1cIiR7TnVtYmVyKHZhbCkgfHwgMH1cIiAvPlxuICAgICAgICA8ZGl2IGNsYXNzPVwia2V5cGFkXCIgaWQ9XCJrZXlwYWQtJHtrZXl9XCI+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImtleS1idG5cIiBkYXRhLWs9XCI3XCIgdHlwZT1cImJ1dHRvblwiPjc8L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwia2V5LWJ0blwiIGRhdGEtaz1cIjhcIiB0eXBlPVwiYnV0dG9uXCI+ODwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJrZXktYnRuXCIgZGF0YS1rPVwiOVwiIHR5cGU9XCJidXR0b25cIj45PC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImtleS1idG4ga2V5LWZuXCIgZGF0YS1rPVwiQ0xSXCIgdHlwZT1cImJ1dHRvblwiPkNMUjwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJrZXktYnRuXCIgZGF0YS1rPVwiNFwiIHR5cGU9XCJidXR0b25cIj40PC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImtleS1idG5cIiBkYXRhLWs9XCI1XCIgdHlwZT1cImJ1dHRvblwiPjU8L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwia2V5LWJ0blwiIGRhdGEtaz1cIjZcIiB0eXBlPVwiYnV0dG9uXCI+NjwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJrZXktYnRuIGtleS1mblwiIGRhdGEtaz1cIkJLU1BcIiB0eXBlPVwiYnV0dG9uXCI+XHUyMzJCPC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImtleS1idG5cIiBkYXRhLWs9XCIxXCIgdHlwZT1cImJ1dHRvblwiPjE8L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwia2V5LWJ0blwiIGRhdGEtaz1cIjJcIiB0eXBlPVwiYnV0dG9uXCI+MjwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJrZXktYnRuXCIgZGF0YS1rPVwiM1wiIHR5cGU9XCJidXR0b25cIj4zPC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImtleS1idG5cIiBkYXRhLWs9XCIuXCIgdHlwZT1cImJ1dHRvblwiPi48L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwia2V5LWJ0blwiIGRhdGEtaz1cIjBcIiB0eXBlPVwiYnV0dG9uXCI+MDwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJrZXktYnRuIGtleS1mblwiIGRhdGEtaz1cIkhJTlRcIiB0eXBlPVwiYnV0dG9uXCIgc3R5bGU9XCJncmlkLWNvbHVtbjogc3BhbiAzO1wiPlNIT1cgRk9STVVMQSBTVEVQPC9idXR0b24+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGlkPVwiZG9zZS1oaW50LSR7a2V5fVwiIGNsYXNzPVwiZm9ybXVsYS1ib3ggaGlkZGVuXCIgc3R5bGU9XCJmb250LXNpemU6MTJweDtcIj48L2Rpdj5cbiAgICAgICAgPGJ1dHRvbiBpZD1cImJ0bi1hcHBseS0ke2tleX1cIiBjbGFzcz1cImFjdGlvbi1idG4gYnRuLWVtZXJhbGRcIiB0eXBlPVwiYnV0dG9uXCI+JHthcHBseUxhYmVsfTwvYnV0dG9uPlxuICAgICAgPC9kaXY+XG4gICAgYDtcbiAgfVxuXG4gIHByaXZhdGUgYmluZERvc2VDYWxjdWxhdG9yKFxuICAgIGtleTogJ2NvYWd1bGF0aW9uJyB8ICdwaCcgfCAnY2hsb3JpbmF0aW9uJyxcbiAgICBtYXhWYWw6IG51bWJlcixcbiAgICBvbkFwcGx5OiAodmFsOiBudW1iZXIpID0+IHZvaWRcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgdmFsRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChgZG9zZS12YWwtJHtrZXl9YCkhO1xuICAgIGNvbnN0IHNsaWRlciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGBkb3NlLXNsaWRlci0ke2tleX1gKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgIGNvbnN0IGtleXBhZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGBrZXlwYWQtJHtrZXl9YCkhO1xuICAgIGNvbnN0IGhpbnRCb3ggPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChgZG9zZS1oaW50LSR7a2V5fWApITtcbiAgICBjb25zdCBhcHBseUJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGBidG4tYXBwbHktJHtrZXl9YCkhO1xuXG4gICAgY29uc3Qgc3luY0Rpc3BsYXkgPSAoc3RyOiBzdHJpbmcpID0+IHtcbiAgICAgIHRoaXMuaW5wdXREcmFmdHNba2V5XSA9IHN0cjtcbiAgICAgIHZhbEVsLnRleHRDb250ZW50ID0gc3RyO1xuICAgICAgY29uc3QgbnVtID0gTnVtYmVyLnBhcnNlRmxvYXQoc3RyKTtcbiAgICAgIGlmIChOdW1iZXIuaXNGaW5pdGUobnVtKSkge1xuICAgICAgICBzbGlkZXIudmFsdWUgPSBTdHJpbmcoTWF0aC5taW4obWF4VmFsLCBNYXRoLm1heCgwLCBudW0pKSk7XG4gICAgICB9XG4gICAgfTtcblxuICAgIHNsaWRlci5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgIHN5bmNEaXNwbGF5KHNsaWRlci52YWx1ZSk7XG4gICAgfSk7XG5cbiAgICBrZXlwYWQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZXYpID0+IHtcbiAgICAgIGNvbnN0IGJ0biA9IChldi50YXJnZXQgYXMgSFRNTEVsZW1lbnQpLmNsb3Nlc3Q8SFRNTEJ1dHRvbkVsZW1lbnQ+KCcua2V5LWJ0bicpO1xuICAgICAgaWYgKCFidG4pIHJldHVybjtcbiAgICAgIGNvbnN0IGsgPSBidG4uZGF0YXNldC5rITtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVNmeCgndWlfY2xpY2snKTtcblxuICAgICAgaWYgKGsgPT09ICdDTFInKSB7XG4gICAgICAgIHN5bmNEaXNwbGF5KCcwJyk7XG4gICAgICB9IGVsc2UgaWYgKGsgPT09ICdCS1NQJykge1xuICAgICAgICBjb25zdCBjdXIgPSB0aGlzLmlucHV0RHJhZnRzW2tleV07XG4gICAgICAgIHN5bmNEaXNwbGF5KGN1ci5sZW5ndGggPD0gMSA/ICcwJyA6IGN1ci5zbGljZSgwLCAtMSkpO1xuICAgICAgfSBlbHNlIGlmIChrID09PSAnSElOVCcpIHtcbiAgICAgICAgY29uc3QgcyA9IHRoaXMubGF0ZXN0U3RhdGU7XG4gICAgICAgIGhpbnRCb3guY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICAgIGlmIChrZXkgPT09ICdjb2FndWxhdGlvbicpIHtcbiAgICAgICAgICBoaW50Qm94LmlubmVySFRNTCA9IGBWXHUyMDgxID0gKCR7cy5jb2FnLnRhcmdldE1vbGFyaXR5fSBcdTAwRDcgJHtzLmNvYWcuYmFzaW5Wb2x1bWVMfSkgXHUwMEY3ICR7cy5jb2FnLnN0b2NrTW9sYXJpdHl9ID0gPHN0cm9uZz4ke3JvdW5kMihzLmNvYWcudGFyZ2V0TW9sYXJpdHkgKiBzLmNvYWcuYmFzaW5Wb2x1bWVMKX0gXHUwMEY3ICR7cy5jb2FnLnN0b2NrTW9sYXJpdHl9PC9zdHJvbmc+YDtcbiAgICAgICAgfSBlbHNlIGlmIChrZXkgPT09ICdwaCcpIHtcbiAgICAgICAgICBoaW50Qm94LmlubmVySFRNTCA9IHMucGgudGl0cmF0aW9uRG9uZVxuICAgICAgICAgICAgPyBgVlx1MjA4MSA9ICgke3MucGguc2FtcGxlTW9sYXJpdHl9IFx1MDBENyAke3MucGguYmFzaW5Wb2x1bWVMfSkgXHUwMEY3ICR7cy5waC5zdG9ja01vbGFyaXR5fSA9IDxzdHJvbmc+JHtyb3VuZDIocy5waC5zYW1wbGVNb2xhcml0eSAqIHMucGguYmFzaW5Wb2x1bWVMKX0gXHUwMEY3ICR7cy5waC5zdG9ja01vbGFyaXR5fTwvc3Ryb25nPmBcbiAgICAgICAgICAgIDogYFJ1biB0aGUgPHN0cm9uZz4rMSBEUk9QPC9zdHJvbmc+IHRpdHJhdGlvbiBhYm92ZSBmaXJzdCB0byByZXZlYWwgc2FtcGxlIE1cdTIwODIhYDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBoaW50Qm94LmlubmVySFRNTCA9IGBWXHUyMDgxID0gKCR7cy5jaGxvci50YXJnZXRDb25jTWdMfSBcdTAwRDcgJHtzLmNobG9yLmJhc2luVm9sdW1lTH0pIFx1MDBGNyAke3MuY2hsb3Iuc3RvY2tDb25jTWdMfSA9IDxzdHJvbmc+JHtyb3VuZDIocy5jaGxvci50YXJnZXRDb25jTWdMICogcy5jaGxvci5iYXNpblZvbHVtZUwpfSBcdTAwRjcgJHtzLmNobG9yLnN0b2NrQ29uY01nTH08L3N0cm9uZz5gO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGsgPT09ICcuJykge1xuICAgICAgICBpZiAoIXRoaXMuaW5wdXREcmFmdHNba2V5XS5pbmNsdWRlcygnLicpKSB7XG4gICAgICAgICAgc3luY0Rpc3BsYXkoYCR7dGhpcy5pbnB1dERyYWZ0c1trZXldfS5gKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgY3VyID0gdGhpcy5pbnB1dERyYWZ0c1trZXldO1xuICAgICAgICBjb25zdCBuZXh0ID0gY3VyID09PSAnMCcgPyBrIDogKGN1ciArIGspLnNsaWNlKDAsIDYpO1xuICAgICAgICBzeW5jRGlzcGxheShuZXh0KTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIGFwcGx5QnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgbnVtID0gTnVtYmVyLnBhcnNlRmxvYXQodGhpcy5pbnB1dERyYWZ0c1trZXldKTtcbiAgICAgIGlmIChOdW1iZXIuaXNGaW5pdGUobnVtKSAmJiBudW0gPj0gMCkge1xuICAgICAgICBvbkFwcGx5KG51bSk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUxpdmVMYWJGaWVsZHMoczogUGxhbnRTbmFwc2hvdCk6IHZvaWQge1xuICAgIGNvbnN0IHN0YWdlID0gcy5zZWxlY3RlZFN0YWdlO1xuICAgIGlmIChzdGFnZSA9PT0gJ2ludGFrZScpIHtcbiAgICAgIGNvbnN0IGJhc2luRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGl2ZS1iYXNpbi1maWxsJyk7XG4gICAgICBjb25zdCBidWZFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsaXZlLWJ1ZmZlci1maWxsJyk7XG4gICAgICBjb25zdCBiYXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGl2ZS1iYXNpbi1iYXInKTtcbiAgICAgIGNvbnN0IGRpdmVydEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZGl2ZXJ0Jyk7XG4gICAgICBjb25zdCBkcmFpbkJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZHJhaW4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudCB8IG51bGw7XG4gICAgICBpZiAoYmFzaW5FbCkgYmFzaW5FbC50ZXh0Q29udGVudCA9IGAke01hdGgucm91bmQocy5iYXNpbkZpbGwpfSVgO1xuICAgICAgaWYgKGJ1ZkVsKSBidWZFbC50ZXh0Q29udGVudCA9IGAke01hdGgucm91bmQocy5idWZmZXJGaWxsKX0lYDtcbiAgICAgIGlmIChiYXIpIHtcbiAgICAgICAgYmFyLnN0eWxlLndpZHRoID0gYCR7TWF0aC5taW4oMTAwLCBzLmJhc2luRmlsbCl9JWA7XG4gICAgICAgIGJhci5zdHlsZS5iYWNrZ3JvdW5kQ29sb3IgPSBzLmJhc2luRmlsbCA+IDgwID8gJyNlZjQ0NDQnIDogcy5iYXNpbkZpbGwgPiA2MCA/ICcjZjU5ZTBiJyA6ICcjMzhiZGY4JztcbiAgICAgIH1cbiAgICAgIGlmIChkaXZlcnRCdG4pIHtcbiAgICAgICAgZGl2ZXJ0QnRuLnRleHRDb250ZW50ID0gcy5kaXZlcnNpb25PcGVuID8gJ0NMT1NFIERJVkVSU0lPTicgOiAnT1BFTiBESVZFUlNJT04nO1xuICAgICAgICBkaXZlcnRCdG4uY2xhc3NOYW1lID0gYGFjdGlvbi1idG4gJHtzLmRpdmVyc2lvbk9wZW4gPyAnYnRuLWVtZXJhbGQnIDogJyd9YDtcbiAgICAgIH1cbiAgICAgIGlmIChkcmFpbkJ0bikge1xuICAgICAgICBkcmFpbkJ0bi5kaXNhYmxlZCA9IHMuYnVmZmVyRmlsbCA8PSAxO1xuICAgICAgICBkcmFpbkJ0bi50ZXh0Q29udGVudCA9IHMuZHJhaW5pbmdCdWZmZXIgPyAnU1RPUCBEUkFJTicgOiAnRFJBSU4gQlVGRkVSJztcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHN0YWdlID09PSAnY29hZ3VsYXRpb24nKSB7XG4gICAgICBjb25zdCB0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xpdmUtY29hZy10dXJiJyk7XG4gICAgICBpZiAodCkgdC50ZXh0Q29udGVudCA9IGAke3Mud2F0ZXIudHVyYmlkaXR5LnRvRml4ZWQoMil9IE5UVWA7XG4gICAgfSBlbHNlIGlmIChzdGFnZSA9PT0gJ2ZpbHRyYXRpb24nKSB7XG4gICAgICBjb25zdCBmID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xpdmUtZm91bC1wY3QnKTtcbiAgICAgIGNvbnN0IHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGl2ZS1mb3VsLXR1cmInKTtcbiAgICAgIGNvbnN0IGJhciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsaXZlLWZvdWwtYmFyJyk7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWJhY2t3YXNoJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQgfCBudWxsO1xuICAgICAgaWYgKGYpIGYudGV4dENvbnRlbnQgPSBgJHtNYXRoLnJvdW5kKHMuZmlsdGVyRm91bGluZyl9JWA7XG4gICAgICBpZiAodCkgdC50ZXh0Q29udGVudCA9IGAke3Mud2F0ZXIudHVyYmlkaXR5LnRvRml4ZWQoMil9IE5UVWA7XG4gICAgICBpZiAoYmFyKSB7XG4gICAgICAgIGJhci5zdHlsZS53aWR0aCA9IGAke01hdGgubWluKDEwMCwgcy5maWx0ZXJGb3VsaW5nKX0lYDtcbiAgICAgICAgYmFyLnN0eWxlLmJhY2tncm91bmRDb2xvciA9IHMuZmlsdGVyRm91bGluZyA+PSA3NSA/ICcjZWY0NDQ0JyA6IHMuZmlsdGVyRm91bGluZyA+PSA0NSA/ICcjZjU5ZTBiJyA6ICcjMTBiOTgxJztcbiAgICAgIH1cbiAgICAgIGlmIChidG4pIHtcbiAgICAgICAgYnRuLmRpc2FibGVkID0gcy5iYWNrd2FzaGluZztcbiAgICAgICAgYnRuLnRleHRDb250ZW50ID0gcy5iYWNrd2FzaGluZ1xuICAgICAgICAgID8gYEJBQ0tXQVNISU5HICR7TWF0aC5yb3VuZChzLmJhY2t3YXNoUHJvZ3Jlc3MgKiAxMDApfSUuLi5gXG4gICAgICAgICAgOiAnUlVOIEJBQ0tXQVNIIEZMVVNIJztcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHN0YWdlID09PSAncGgnKSB7XG4gICAgICBjb25zdCBwID0gcy5waDtcbiAgICAgIGNvbnN0IGRyb3BzRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGl2ZS1kcm9wcycpO1xuICAgICAgY29uc3QgbGlxdWlkRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGl2ZS1mbGFzay1saXF1aWQnKTtcbiAgICAgIGNvbnN0IGhpbnRFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsaXZlLWZsYXNrLWhpbnQnKTtcbiAgICAgIGNvbnN0IG0yRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGl2ZS1waC1tMicpO1xuICAgICAgY29uc3QgcGhWYWxFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsaXZlLXBoLXZhbCcpO1xuXG4gICAgICAvLyBTaW11bGF0ZWQgc2FtcGxlIGZsYXNrIHBIIGJhc2VkIG9uIGRyb3BzIGFkZGVkXG4gICAgICBjb25zdCBmcmFjID0gcC5jdXJyZW50RHJvcHMgLyBNYXRoLm1heCgxLCBwLnRhcmdldERyb3BzKTtcbiAgICAgIGNvbnN0IHN0YXJ0UGggPSBwLmlzQWNpZGljID8gNC44IDogMTAuMDtcbiAgICAgIGNvbnN0IHNhbXBsZVBoID0gc3RhcnRQaCArICg3LjIgLSBzdGFydFBoKSAqIGZyYWM7XG5cbiAgICAgIGlmIChkcm9wc0VsKSBkcm9wc0VsLnRleHRDb250ZW50ID0gYCR7cC5jdXJyZW50RHJvcHN9YDtcbiAgICAgIGlmIChsaXF1aWRFbCkgbGlxdWlkRWwuc3R5bGUuYmFja2dyb3VuZENvbG9yID0gZ2V0SW5kaWNhdG9yQ29sb3JDc3Moc2FtcGxlUGgpO1xuICAgICAgaWYgKGhpbnRFbCkge1xuICAgICAgICBpZiAoTWF0aC5hYnMocC5jdXJyZW50RHJvcHMgLSBwLnRhcmdldERyb3BzKSA8PSAxKSB7XG4gICAgICAgICAgaGludEVsLnRleHRDb250ZW50ID0gJ05FVVRSQUwgR1JFRU4hIEVuZHBvaW50IHJlYWNoZWQuJztcbiAgICAgICAgICBoaW50RWwuc3R5bGUuY29sb3IgPSAnIzM0ZDM5OSc7XG4gICAgICAgIH0gZWxzZSBpZiAocC5jdXJyZW50RHJvcHMgPiBwLnRhcmdldERyb3BzICsgMSkge1xuICAgICAgICAgIGhpbnRFbC50ZXh0Q29udGVudCA9ICdPVkVSU0hPVCEgQ2xpY2sgUmVzZXQgRmxhc2suJztcbiAgICAgICAgICBoaW50RWwuc3R5bGUuY29sb3IgPSAnI2Y4NzE3MSc7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgaGludEVsLnRleHRDb250ZW50ID0gJ0FkZCBkcm9wcyB1bnRpbCBpbmRpY2F0b3Igc2hpZnRzIHRvIEdyZWVuLic7XG4gICAgICAgICAgaGludEVsLnN0eWxlLmNvbG9yID0gJyM4Y2IyYzcnO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAobTJFbCkge1xuICAgICAgICBtMkVsLnRleHRDb250ZW50ID0gcC50aXRyYXRpb25Eb25lID8gYCR7cC5zYW1wbGVNb2xhcml0eX0gTWAgOiAnUlVOIERST1AgVEVTVCc7XG4gICAgICAgIG0yRWwuc3R5bGUuY29sb3IgPSBwLnRpdHJhdGlvbkRvbmUgPyAnIzM0ZDM5OScgOiAnI2ZiYmYyNCc7XG4gICAgICB9XG4gICAgICBpZiAocGhWYWxFbCkgcGhWYWxFbC50ZXh0Q29udGVudCA9IHMud2F0ZXIucGgudG9GaXhlZCgyKTtcbiAgICB9IGVsc2UgaWYgKHN0YWdlID09PSAnY2hsb3JpbmF0aW9uJykge1xuICAgICAgY29uc3QgZG9FbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsaXZlLWRvLXZhbCcpO1xuICAgICAgY29uc3QgY2xFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsaXZlLWNsLXZhbCcpO1xuICAgICAgY29uc3QgYWVyQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1hZXJhdGlvbicpO1xuICAgICAgaWYgKGRvRWwpIGRvRWwudGV4dENvbnRlbnQgPSBgJHtzLndhdGVyLmRpc3NvbHZlZE94eWdlbi50b0ZpeGVkKDEpfSBtZy9MYDtcbiAgICAgIGlmIChjbEVsKSBjbEVsLnRleHRDb250ZW50ID0gYCR7cy53YXRlci5jaGxvcmluZS50b0ZpeGVkKDIpfSBtZy9MYDtcbiAgICAgIGlmIChhZXJCdG4pIHtcbiAgICAgICAgYWVyQnRuLnRleHRDb250ZW50ID0gcy5hZXJhdGlvbk9uID8gJ0FFUkFUSU9OIEJMT1dFUlM6IE9OJyA6ICdTVEFSVCBBRVJBVElPTiBCTE9XRVJTJztcbiAgICAgICAgYWVyQnRuLmNsYXNzTmFtZSA9IGBhY3Rpb24tYnRuICR7cy5hZXJhdGlvbk9uID8gJ2J0bi1lbWVyYWxkJyA6ICcnfWA7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChzdGFnZSA9PT0gJ3JlbGVhc2UnKSB7XG4gICAgICBjb25zdCBjID0gcy5jb21wbGlhbmNlO1xuICAgICAgY29uc3QgdyA9IHMud2F0ZXI7XG4gICAgICBjb25zdCBzZXRJdGVtID0gKGlkOiBzdHJpbmcsIHRleHQ6IHN0cmluZywgb2s6IGJvb2xlYW4pID0+IHtcbiAgICAgICAgY29uc3QgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCk7XG4gICAgICAgIGlmICghZWwpIHJldHVybjtcbiAgICAgICAgZWwudGV4dENvbnRlbnQgPSB0ZXh0O1xuICAgICAgICBlbC5zdHlsZS5jb2xvciA9IG9rID8gJyMzNGQzOTknIDogJyNmYmJmMjQnO1xuICAgICAgfTtcbiAgICAgIHNldEl0ZW0oJ3JlbC10dXJiJywgYCR7dy50dXJiaWRpdHkudG9GaXhlZCgyKX0gTlRVYCwgYy50dXJiaWRpdHlPayk7XG4gICAgICBzZXRJdGVtKCdyZWwtcGgnLCBgJHt3LnBoLnRvRml4ZWQoMil9IHBIYCwgYy5waE9rKTtcbiAgICAgIHNldEl0ZW0oJ3JlbC1kbycsIGAke3cuZGlzc29sdmVkT3h5Z2VuLnRvRml4ZWQoMSl9IG1nL0xgLCBjLmRvT2spO1xuICAgICAgc2V0SXRlbSgncmVsLWNsJywgYCR7dy5jaGxvcmluZS50b0ZpeGVkKDIpfSBtZy9MYCwgYy5jaGxvcmluZU9rKTtcblxuICAgICAgY29uc3Qgc3VtbWFyeSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZWwtc3VtbWFyeScpO1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZWxlYXNlLXZhbHZlJyk7XG4gICAgICBpZiAoc3VtbWFyeSkge1xuICAgICAgICBzdW1tYXJ5LmlubmVySFRNTCA9IGMuYWxsU2FmZVxuICAgICAgICAgID8gJzxzdHJvbmc+QUxMIDQgUEFSQU1FVEVSUyBDT01QTElBTlQhPC9zdHJvbmc+IFNhZmUgdG8gcmVsZWFzZSBpbnRvIHRoZSBtdW5pY2lwYWwgZHJpbmtpbmctd2F0ZXIgZ3JpZCBmb3IgZnVuZGluZyBib251cy4nXG4gICAgICAgICAgOiAnPHN0cm9uZz5XQVJOSU5HOjwvc3Ryb25nPiBPbmUgb3IgbW9yZSBwYXJhbWV0ZXJzIGFyZSBvdXQgb2Ygc3BlYy4gUmVsZWFzaW5nIG5vdyB3aWxsIHRyaWdnZXIgYSA8c3Ryb25nPi0kNjAwIENvbXBsaWFuY2UgUGVuYWx0eTwvc3Ryb25nPiBhbmQgY29zdCAxIFBlcm1pdC4nO1xuICAgICAgfVxuICAgICAgaWYgKGJ0bikge1xuICAgICAgICBidG4uY2xhc3NOYW1lID0gYGFjdGlvbi1idG4gJHtjLmFsbFNhZmUgPyAnYnRuLWVtZXJhbGQnIDogJ2J0bi1kYW5nZXInfWA7XG4gICAgICAgIGJ0bi50ZXh0Q29udGVudCA9IGMuYWxsU2FmZVxuICAgICAgICAgID8gJ1JFTEVBU0UgUFVSSUZJRUQgV0FURVIgVE8gR1JJRCdcbiAgICAgICAgICA6ICdGT1JDRSBSRUxFQVNFIChPVVQgT0YgU1BFQyknO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc2hvd1RvYXN0KHRleHQ6IHN0cmluZywgdG9uZTogJ2luZm8nIHwgJ29rJyB8ICd3YXJuJyB8ICdiYWQnKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICBlbC5jbGFzc05hbWUgPSBgdG9hc3QgJHt0b25lfWA7XG4gICAgZWwudGV4dENvbnRlbnQgPSB0ZXh0O1xuICAgIHRoaXMudG9hc3RDb250YWluZXIuYXBwZW5kQ2hpbGQoZWwpO1xuICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGVsLnJlbW92ZSgpO1xuICAgIH0sIDMyMDApO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQSxhQUFPLFVBQVUsV0FBVztBQUFBO0FBQUE7OztBQ0E1QjtBQUFBO0FBQUE7QUFFQSxVQUFJLE1BQU0sT0FBTyxVQUFVO0FBQTNCLFVBQ0ksU0FBUztBQVNiLGVBQVMsU0FBUztBQUFBLE1BQUM7QUFTbkIsVUFBSSxPQUFPLFFBQVE7QUFDakIsZUFBTyxZQUFZLHVCQUFPLE9BQU8sSUFBSTtBQU1yQyxZQUFJLENBQUMsSUFBSSxPQUFPLEVBQUUsVUFBVyxVQUFTO0FBQUEsTUFDeEM7QUFXQSxlQUFTLEdBQUcsSUFBSSxTQUFTLE1BQU07QUFDN0IsYUFBSyxLQUFLO0FBQ1YsYUFBSyxVQUFVO0FBQ2YsYUFBSyxPQUFPLFFBQVE7QUFBQSxNQUN0QjtBQWFBLGVBQVMsWUFBWSxTQUFTLE9BQU8sSUFBSSxTQUFTLE1BQU07QUFDdEQsWUFBSSxPQUFPLE9BQU8sWUFBWTtBQUM1QixnQkFBTSxJQUFJLFVBQVUsaUNBQWlDO0FBQUEsUUFDdkQ7QUFFQSxZQUFJLFdBQVcsSUFBSSxHQUFHLElBQUksV0FBVyxTQUFTLElBQUksR0FDOUMsTUFBTSxTQUFTLFNBQVMsUUFBUTtBQUVwQyxZQUFJLENBQUMsUUFBUSxRQUFRLEdBQUcsRUFBRyxTQUFRLFFBQVEsR0FBRyxJQUFJLFVBQVUsUUFBUTtBQUFBLGlCQUMzRCxDQUFDLFFBQVEsUUFBUSxHQUFHLEVBQUUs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LFFBQ0osS0FBSztBQUFBLFFBQ0wsT0FBTztBQUFBLFFBQ1AsR0FBRztBQUFBLFFBQ0gsR0FBRztBQUFBLFFBQ0gsV0FBVztBQUFBLFFBQ1gsT0FBTztBQUFBLFFBQ1AsTUFBTTtBQUFBLFFBQ04sTUFBTTtBQUFBLFFBQ04sU0FBUztBQUFBLE1BQ1gsQ0FBQztBQUVELFdBQUssZ0JBQWdCO0FBQUEsUUFDbkIsSUFBSTtBQUFBLFFBQ0osS0FBSztBQUFBLFFBQ0wsT0FBTztBQUFBLFFBQ1AsR0FBRztBQUFBLFFBQ0gsR0FBRztBQUFBLFFBQ0gsV0FBVztBQUFBLFFBQ1gsT0FBTztBQUFBLFFBQ1AsTUFBTTtBQUFBLFFBQ04sTUFBTTtBQUFBLFFBQ04sVUFBVTtBQUFBLE1BQ1osQ0FBQztBQUVELFdBQUssZ0JBQWdCO0FBQUEsUUFDbkIsSUFBSTtBQUFBLFFBQ0osS0FBSztBQUFBLFFBQ0wsT0FBTztBQUFBLFFBQ1AsR0FBRztBQUFBLFFBQ0gsR0FBRztBQUFBLFFBQ0gsV0FBVztBQUFBLFFBQ1gsT0FBTztBQUFBLFFBQ1AsTUFBTTtBQUFBLFFBQ04sTUFBTTtBQUFBLE1BQ1IsQ0FBQztBQUVELFdBQUssZ0JBQWdCO0FBQUEsUUFDbkIsSUFBSTtBQUFBLFFBQ0osS0FBSztBQUFBLFFBQ0wsT0FBTztBQUFBLFFBQ1AsR0FBRztBQUFBLFFBQ0gsR0FBRztBQUFBLFFBQ0gsV0FBVztBQUFBLFFBQ1gsT0FBTztBQUFBLFFBQ1AsTUFBTTtBQUFBLFFBQ04sTUFBTTtBQUFBLFFBQ04sVUFBVTtBQUFBLE1BQ1osQ0FBQztBQUVELFdBQUssZ0JBQWdCO0FBQUEsUUFDbkIsSUFBSTtBQUFBLFFBQ0osS0FBSztBQUFBLFFBQ0wsT0FBTztBQUFBLFFBQ1AsR0FBRztBQUFBLFFBQ0gsR0FBRztBQUFBLFFBQ0gsV0FBVztBQUFBLFFBQ1gsT0FBTztBQUFBLFFBQ1AsTUFBTTtBQUFBLFFBQ04sTUFBTTtBQUFBLFFBQ04sVUFBVTtBQUFBLE1BQ1osQ0FBQztBQUVELFdBQUssZ0JBQWdCO0FBQUEsUUFDbkIsSUFBSTtBQUFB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bkIsY0FBTSxXQUFXLElBQUk7QUFDckIsY0FBTSxRQUFRLEtBQUssSUFBSSxHQUFHLEtBQUssTUFBTSxVQUFVLFFBQVEsQ0FBQztBQUN4RCxpQkFBUyxJQUFJLEdBQUcsSUFBSSxPQUFPLEtBQUs7QUFDOUIsY0FBSSxLQUFLLFFBQVE7QUFBQSxRQUNuQjtBQUFBLE1BQ0Y7QUFBQSxNQUNBLFFBQVE7QUFDTixZQUFJLFVBQVUsSUFBSTtBQUFBLE1BQ3BCO0FBQUEsTUFDQSxTQUFTO0FBQ1AsWUFBSSxVQUFVLEtBQUs7QUFBQSxNQUNyQjtBQUFBLE1BQ0EsWUFBWTtBQUNWLFlBQUksY0FBYztBQUFBLE1BQ3BCO0FBQUEsTUFDQSxZQUFZLE9BQXVCO0FBQ2pDLFlBQUksWUFBWSxLQUFLO0FBQUEsTUFDdkI7QUFBQSxNQUNBLGVBQWU7QUFDYixZQUFJLGNBQWM7QUFBQSxNQUNwQjtBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBRUEsT0FBSyxLQUFLOyIsCiAgIm5hbWVzIjogWyJFdmVudEVtaXR0ZXIiLCAiaW1wb3J0X3BoYXNlciIsICJFdmVudEVtaXR0ZXIiLCAiUGhhc2VyIiwgIlBoYXNlciJdCn0K
