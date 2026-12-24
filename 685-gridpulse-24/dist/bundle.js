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

  // ../tmp/pf-build-phaser-shim-IGGz4r/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-IGGz4r/phaser-global-shim.cjs"(exports, module) {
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
  var GridAudio = class {
    manager;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.manager = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.7,
        muteStorageKey: "gridpulse24_muted",
        defaultSfxMinGapMs: 70
      });
    }
    async init() {
      if (this.loaded) return;
      this.loaded = true;
      try {
        await this.manager.load({
          bgm: "assets/audio/bgm_control_room.mp3",
          switch_on: "assets/audio/sfx_switch_on.wav",
          switch_off: "assets/audio/sfx_switch_off.wav",
          storage_mode: "assets/audio/sfx_storage_mode.wav",
          storm_alert: "assets/audio/sfx_storm_alert.wav",
          warning: "assets/audio/sfx_warning.wav",
          upgrade: "assets/audio/sfx_upgrade.wav",
          victory: "assets/audio/sfx_victory.wav",
          blackout: "assets/audio/sfx_blackout.wav"
        });
      } catch {
      }
    }
    unlockAndPlayBgm() {
      this.manager.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.manager.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 600 });
      }
    }
    play(key, opts) {
      this.manager.playSfx(key, opts);
    }
    toggleMute() {
      this.manager.toggleMute();
      return this.manager.isMuted();
    }
    isMuted() {
      return this.manager.isMuted();
    }
  };

  // src/hud.ts
  function formatClock(hour) {
    const totalMins = Math.floor((hour % 24 + 24) % 24 * 60);
    const hh = Math.floor(totalMins / 60);
    const mm = totalMins % 60;
    return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  }
  var HudController = class {
    constructor(sim, audio, onStartDay) {
      this.sim = sim;
      this.audio = audio;
      this.onStartDay = onStartDay;
      this.bindControls();
      this.updateMuteLabel();
      if (window.matchMedia("(pointer: coarse)").matches) {
        this.hudHint.textContent = "Tap pipe switches or storage to route kW & store kWh";
      }
    }
    sim;
    audio;
    onStartDay;
    hudLayer = document.getElementById("hud-layer");
    titleOverlay = document.getElementById("title-overlay");
    summaryOverlay = document.getElementById("summary-overlay");
    elDay = document.getElementById("hud-day");
    elClock = document.getElementById("hud-clock");
    btnPause = document.getElementById("btn-pause");
    btn1x = document.getElementById("btn-1x");
    btn2x = document.getElementById("btn-2x");
    btnMute = document.getElementById("btn-mute");
    kpiSupply = document.getElementById("kpi-supply");
    kpiDemand = document.getElementById("kpi-demand");
    kpiNet = document.getElementById("kpi-net");
    kpiCurtailed = document.getElementById("kpi-curtailed");
    alertBanner = document.getElementById("alert-banner");
    hudHospPct = document.getElementById("hud-hosp-pct");
    barHospital = document.getElementById("bar-hospital");
    hudStorageKwh = document.getElementById("hud-storage-kwh");
    barStorage = document.getElementById("bar-storage");
    hudGp = document.getElementById("hud-gp");
    hudHint = document.getElementById("hud-hint");
    btnAi = document.getElementById("btn-ai-assist");
    btnInverter = document.getElementById("btn-inverter");
    btnCapBank = document.getElementById("btn-capbank");
    btnStart = document.getElementById("btn-start");
    btnNextDay = document.getElementById("btn-next-day");
    btnReplay = document.getElementById("btn-replay");
    sumEyebrow = document.getElementById("sum-eyebrow");
    sumTitle = document.getElementById("sum-title");
    sumGrade = document.getElementById("sum-grade");
    sumStability = document.getElementById("sum-stability");
    sumEfficiency = document.getElementById("sum-efficiency");
    sumCurtailed = document.getElementById("sum-curtailed");
    sumBackup = document.getElementById("sum-backup");
    curveCanvas = document.getElementById("curve-canvas");
    curveCtx = this.curveCanvas.getContext("2d");
    lastScreen = null;
    lastCurveDay = -1;
    cachedCurvePoints = null;
    bindControls() {
      this.btnStart.addEventListener("click", () => {
        this.audio.unlockAndPlayBgm();
        this.audio.play("switch_on");
        this.onStartDay(1);
      });
      this.btnNextDay.addEventListener("click", () => {
        this.audio.unlockAndPlayBgm();
        this.audio.play("switch_on");
        const nextDay = this.sim.getSnapshot().day + 1;
        this.onStartDay(nextDay);
      });
      this.btnReplay.addEventListener("click", () => {
        this.audio.unlockAndPlayBgm();
        this.audio.play("switch_on");
        this.onStartDay(this.sim.getSnapshot().day);
      });
      this.btnPause.addEventListener("click", () => {
        this.audio.unlockAndPlayBgm();
        this.sim.setSpeed(0);
        this.audio.play("switch_off");
      });
      this.btn1x.addEventListener("click", () => {
        this.audio.unlockAndPlayBgm();
        this.sim.setSpeed(1);
        this.audio.play("switch_on");
      });
      this.btn2x.addEventListener("click", () => {
        this.audio.unlockAndPlayBgm();
        this.sim.setSpeed(2);
        this.audio.play("switch_on");
      });
      this.btnMute.addEventListener("click", () => {
        this.audio.unlockAndPlayBgm();
        this.audio.toggleMute();
        this.updateMuteLabel();
      });
      this.btnAi.addEventListener("click", () => {
        this.audio.unlockAndPlayBgm();
        this.sim.buyOrToggleUpgrade("ai");
      });
      this.btnInverter.addEventListener("click", () => {
        this.audio.unlockAndPlayBgm();
        this.sim.buyOrToggleUpgrade("inverter");
      });
      this.btnCapBank.addEventListener("click", () => {
        this.audio.unlockAndPlayBgm();
        this.sim.buyOrToggleUpgrade("capbank");
      });
    }
    updateMuteLabel() {
      const muted = this.audio.isMuted();
      this.btnMute.textContent = muted ? "MUTED" : "AUDIO";
      this.btnMute.classList.toggle("active", !muted);
    }
    rebuildCurveCache(day) {
      this.lastCurveDay = day;
      const steps = 72;
      const solar = [];
      const wind = [];
      const load = [];
      for (let i = 0; i <= steps; i++) {
        const h = i / steps * 24;
        const sample = this.sim.sampleCurves(h, day);
        solar.push(sample.solarKw);
        wind.push(sample.windKw);
        load.push(sample.hospitalKw + sample.cityKw);
      }
      this.cachedCurvePoints = { solar, wind, load };
    }
    drawCurve(snap) {
      const ctx = this.curveCtx;
      if (!ctx) return;
      if (this.lastCurveDay !== snap.day || !this.cachedCurvePoints) {
        this.rebuildCurveCache(snap.day);
      }
      const pts = this.cachedCurvePoints;
      const w = this.curveCanvas.width;
      const h = this.curveCanvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 1;
      for (let q = 1; q < 4; q++) {
        const x = q / 4 * w;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (const ev of snap.cloudEvents) {
        const x0 = ev.startHour / 24 * w;
        const x1 = ev.endHour / 24 * w;
        ctx.fillStyle = "rgba(251, 191, 36, 0.14)";
        ctx.fillRect(x0, 0, Math.max(4, x1 - x0), h);
      }
      const maxKw = 520;
      const drawLine = (arr, color, width) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        for (let i = 0; i < arr.length; i++) {
          const x = i / (arr.length - 1) * w;
          const y = h - 3 - Math.min(1, arr[i] / maxKw) * (h - 6);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };
      drawLine(pts.solar, "#fbbf24", 1.8);
      drawLine(pts.wind, "#22d3ee", 1.6);
      drawLine(pts.load, "#f43f5e", 2);
      const px = snap.elapsedHours / 24 * w;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();
    }
    update(snap) {
      if (snap.screen !== this.lastScreen) {
        this.lastScreen = snap.screen;
        this.titleOverlay.classList.toggle("hud-hidden", snap.screen !== "title");
        this.hudLayer.classList.toggle("hud-hidden", snap.screen !== "playing");
        this.summaryOverlay.classList.toggle(
          "hud-hidden",
          snap.screen !== "victory" && snap.screen !== "gameover"
        );
        if (snap.screen === "victory" || snap.screen === "gameover") {
          this.populateSummary(snap);
        }
      }
      if (snap.screen !== "playing") return;
      this.elDay.textContent = `DAY ${snap.day}`;
      this.elClock.textContent = formatClock(snap.hour);
      this.btnPause.classList.toggle("active", snap.speed === 0);
      this.btn1x.classList.toggle("active", snap.speed === 1);
      this.btn2x.classList.toggle("active", snap.speed === 2);
      this.kpiSupply.textContent = `${Math.round(snap.totalSupplyKw)} kW`;
      this.kpiDemand.textContent = `${Math.round(snap.totalDemandKw)} kW`;
      const netRounded = Math.round(snap.netBalanceKw);
      this.kpiNet.textContent = `${netRounded >= 0 ? "+" : ""}${netRounded} kW`;
      this.kpiNet.className = `kpi-val ${netRounded < -12 ? "demand" : netRounded > 40 ? "solar" : "storage"}`;
      this.kpiCurtailed.textContent = `${Math.round(snap.curtailedKwh)} kWh`;
      if (snap.activeEventText) {
        this.alertBanner.textContent = snap.activeEventText;
        this.alertBanner.className = `visible ${snap.activeEventType === "storm" ? "storm" : snap.activeEventType === "info" ? "info" : ""}`;
      } else {
        this.alertBanner.className = "";
      }
      const hospPct = Math.round(snap.hospitalStability);
      this.hudHospPct.textContent = `${hospPct}%`;
      this.barHospital.style.width = `${hospPct}%`;
      const storPct = Math.round(snap.storedKwh / snap.storageCapacityKwh * 100);
      this.hudStorageKwh.textContent = `${Math.round(snap.storedKwh)} / ${snap.storageCapacityKwh}`;
      this.barStorage.style.width = `${Math.min(100, storPct)}%`;
      const gp = Math.floor(snap.gridPoints);
      this.hudGp.textContent = `${gp} GP`;
      if (snap.upgrades.aiUnlocked) {
        this.btnAi.textContent = snap.upgrades.aiEnabled ? "Grid AI: ON" : "Grid AI: OFF";
        this.btnAi.disabled = false;
        this.btnAi.classList.toggle("emerald-active", snap.upgrades.aiEnabled);
      } else {
        this.btnAi.textContent = "Grid AI (100 GP)";
        this.btnAi.disabled = gp < 100;
        this.btnAi.classList.remove("emerald-active");
      }
      if (snap.upgrades.inverterUnlocked) {
        this.btnInverter.textContent = "Inverter 95%";
        this.btnInverter.disabled = true;
        this.btnInverter.classList.add("emerald-active");
      } else {
        this.btnInverter.textContent = "Inverter 95% (80 GP)";
        this.btnInverter.disabled = gp < 80;
        this.btnInverter.classList.remove("emerald-active");
      }
      if (snap.upgrades.capBankUnlocked) {
        this.btnCapBank.textContent = "850 kWh Bank";
        this.btnCapBank.disabled = true;
        this.btnCapBank.classList.add("emerald-active");
      } else {
        this.btnCapBank.textContent = "+250 kWh (75 GP)";
        this.btnCapBank.disabled = gp < 75;
        this.btnCapBank.classList.remove("emerald-active");
      }
      this.drawCurve(snap);
    }
    populateSummary(snap) {
      const won = snap.screen === "victory";
      this.sumEyebrow.textContent = won ? `DAY ${snap.day} \u2014 24-HOUR CYCLE COMPLETE` : `DAY ${snap.day} \u2014 CRITICAL FAILURE AT ${formatClock(snap.hour)}`;
      this.sumTitle.textContent = won ? "GRID STABILIZED" : "HOSPITAL BLACKOUT";
      let grade = "F";
      if (won) {
        const composite = snap.gridStability * 0.55 + snap.renewableEfficiencyPct * 0.45;
        if (composite >= 93) grade = "S";
        else if (composite >= 84) grade = "A";
        else if (composite >= 72) grade = "B";
        else grade = "C";
      }
      this.sumGrade.textContent = grade;
      this.sumGrade.classList.toggle("fail", !won);
      this.sumStability.textContent = `${snap.gridStability}%`;
      this.sumEfficiency.textContent = `${snap.renewableEfficiencyPct}%`;
      this.sumCurtailed.textContent = `${Math.round(snap.curtailedKwh)} kWh`;
      this.sumBackup.textContent = `${Math.round(snap.backupUsedKwh)} kWh`;
      this.btnNextDay.style.display = won ? "inline-flex" : "none";
    }
  };

  // ../home/sandbox/node_modules/eventemitter3/index.mjs
  var import_index = __toESM(require_eventemitter3(), 1);

  // src/sim.ts
  var HOURS_PER_REAL_SEC = 0.2;
  var BACKUP_OUTPUT_KW = 220;
  var HUB_RATED_KW = 540;
  var GridSimulation = class extends import_index.default {
    snap;
    activeStormIndex = -1;
    warnCooldown = 0;
    aiCooldown = 0;
    constructor() {
      super();
      this.snap = this.createInitialState(1, "title");
    }
    buildCloudEvents(day) {
      if (day === 1) {
        return [
          { startHour: 11.2, endHour: 13, severity: 0.68, label: "STORM FRONT: SOLAR DROP -68%" },
          { startHour: 14.8, endHour: 16, severity: 0.56, label: "CLOUD SQUALL: SOLAR DROP -56%" }
        ];
      }
      if (day === 2) {
        return [
          { startHour: 10.3, endHour: 12.1, severity: 0.72, label: "HEAVY STORM: SOLAR DROP -72%" },
          { startHour: 13.6, endHour: 15.5, severity: 0.76, label: "SUPERCELL: SOLAR DROP -76%" }
        ];
      }
      return [
        { startHour: 9.8, endHour: 11.4, severity: 0.72, label: "SQUALL LINE: SOLAR DROP -72%" },
        { startHour: 12.6, endHour: 14.5, severity: 0.8, label: "SEVERE STORM: SOLAR DROP -80%" },
        { startHour: 15.5, endHour: 16.8, severity: 0.65, label: "AFTERSHOCK CLOUD: SOLAR -65%" }
      ];
    }
    createInitialState(day, screen) {
      const cloudEvents = this.buildCloudEvents(day);
      const snap = {
        screen,
        day,
        hour: 0,
        elapsedHours: 0,
        speed: 1,
        score: 0,
        gridPoints: day > 1 ? 40 : 0,
        solarPotentialKw: 0,
        solarActiveKw: 0,
        windPotentialKw: 185,
        windActiveKw: 185,
        backupKw: 0,
        storageFlowKw: 0,
        totalSupplyKw: 185,
        hospitalDemandKw: 105,
        hospitalSuppliedKw: 105,
        cityDemandKw: 80,
        citySuppliedKw: 80,
        totalDemandKw: 185,
        netBalanceKw: 0,
        curtailedKw: 0,
        hubThroughputKw: 185,
        storedKwh: 260,
        storageCapacityKwh: 600,
        storageEfficiency: 0.88,
        maxChargeKw: 260,
        maxDischargeKw: 280,
        curtailedKwh: 0,
        backupUsedKwh: 0,
        renewableDeliveredKwh: 0,
        totalDeliveredKwh: 0,
        hospitalStability: 100,
        cityStability: 100,
        gridStability: 100,
        renewableEfficiencyPct: 100,
        cloudFactor: 0,
        activeEventText: null,
        activeEventType: null,
        cloudEvents,
        switches: {
          solarToGrid: true,
          windToGrid: true,
          backupToGrid: false,
          storageMode: "charge",
          cityFeeder: "full",
          emergencyTie: false
        },
        upgrades: {
          aiUnlocked: false,
          aiEnabled: false,
          inverterUnlocked: false,
          capBankUnlocked: false
        },
        strains: {
          solar: false,
          wind: false,
          backup: false,
          storage: false,
          hub: false,
          hospital: false,
          city: false
        },
        flows: {
          solarToHub: 0,
          windToHub: 185,
          backupToHub: 0,
          hubToStorage: 0,
          hubToHospital: 105,
          hubToCity: 80,
          storageToHospital: 0
        }
      };
      this.recomputeInstantaneous(snap, 0);
      return snap;
    }
    getSnapshot() {
      return this.snap;
    }
    startDay(day = 1) {
      this.activeStormIndex = -1;
      this.warnCooldown = 0;
      this.aiCooldown = 0;
      this.snap = this.createInitialState(day, "playing");
    }
    setSpeed(speed) {
      if (this.snap.screen !== "playing") return;
      this.snap.speed = speed;
    }
    toggleSwitch(name) {
      if (this.snap.screen !== "playing") return;
      const sw = this.snap.switches;
      if (name === "storageMode") {
        const order = ["charge", "hold", "discharge"];
        const next = order[(order.indexOf(sw.storageMode) + 1) % order.length];
        sw.storageMode = next;
        this.emit("storageModeChanged", next);
      } else if (name === "cityFeeder") {
        const order = ["full", "eco", "off"];
        const next = order[(order.indexOf(sw.cityFeeder) + 1) % order.length];
        sw.cityFeeder = next;
        this.emit("switchChanged", name, next !== "off");
      } else {
        sw[name] = !sw[name];
        this.emit("switchChanged", name, sw[name]);
      }
      this.recomputeInstantaneous(this.snap, 0);
    }
    setStorageMode(mode) {
      if (this.snap.screen !== "playing") return;
      if (this.snap.switches.storageMode === mode) return;
      this.snap.switches.storageMode = mode;
      this.emit("storageModeChanged", mode);
      this.recomputeInstantaneous(this.snap, 0);
    }
    buyOrToggleUpgrade(kind) {
      if (this.snap.screen !== "playing") return false;
      const up = this.snap.upgrades;
      if (kind === "ai") {
        if (up.aiUnlocked) {
          up.aiEnabled = !up.aiEnabled;
          this.emit("switchChanged", "ai", up.aiEnabled);
          return true;
        }
        if (this.snap.gridPoints < 100) return false;
        this.snap.gridPoints -= 100;
        up.aiUnlocked = true;
        up.aiEnabled = true;
        this.emit("upgradeBought", "Grid AI Assist");
        return true;
      }
      if (kind === "inverter") {
        if (up.inverterUnlocked || this.snap.gridPoints < 80) return false;
        this.snap.gridPoints -= 80;
        up.inverterUnlocked = true;
        this.snap.storageEfficiency = 0.95;
        this.snap.maxDischargeKw = 340;
        this.snap.maxChargeKw = 310;
        this.emit("upgradeBought", "High-Efficiency Inverter");
        return true;
      }
      if (kind === "capbank") {
        if (up.capBankUnlocked || this.snap.gridPoints < 75) return false;
        this.snap.gridPoints -= 75;
        up.capBankUnlocked = true;
        this.snap.storageCapacityKwh = 850;
        this.emit("upgradeBought", "Capacitor Bank");
        return true;
      }
      return false;
    }
    /** Supply/demand curves at any hour 0..24 (used both by sim and live 24h chart) */
    sampleCurves(hour, day = this.snap.day) {
      const h = (hour % 24 + 24) % 24;
      const dayScale = 1 + (day - 1) * 0.08;
      let cloudFactor = 0;
      const events = this.buildCloudEvents(day);
      for (const ev of events) {
        if (h >= ev.startHour && h <= ev.endHour) {
          const rampIn = Math.min(1, (h - ev.startHour) / 0.22);
          const rampOut = Math.min(1, (ev.endHour - h) / 0.22);
          cloudFactor = Math.max(cloudFactor, ev.severity * Math.min(rampIn, rampOut));
        }
      }
      let solarRaw = 0;
      if (h > 5.5 && h < 19.5) {
        const phase = (h - 5.5) / 14 * Math.PI;
        solarRaw = Math.pow(Math.sin(phase), 1.45) * 440;
      }
      const solarKw = Math.max(0, solarRaw * (1 - cloudFactor));
      const nightWave = 0.5 + 0.5 * Math.cos((h - 23) / 24 * Math.PI * 2);
      const gust = 22 * Math.sin(h * 1.9 + day * 1.3) + 12 * Math.cos(h * 3.7);
      const windKw = Math.max(55, 85 + nightWave * 145 + gust);
      const hospitalKw = (104 + 14 * Math.sin((h - 8) / 24 * Math.PI * 2) + 12 * Math.exp(-Math.pow((h - 19.5) / 3.5, 2))) * dayScale;
      const morningBump = 72 * Math.exp(-Math.pow((h - 8.5) / 2.1, 2));
      const middayBase = 60 * Math.exp(-Math.pow((h - 13.5) / 3.2, 2));
      const eveningPeak = 225 * Math.exp(-Math.pow((h - 19.8) / 2.6, 2));
      const cityKw = (82 + morningBump + middayBase + eveningPeak) * dayScale;
      return { solarKw, windKw, hospitalKw, cityKw, cloudFactor };
    }
    /** Advance simulation by real seconds (respects speed when live; forceStep ignores pause for window.game.sim) */
    step(realSeconds, forceStep = false) {
      const s = this.snap;
      if (s.screen !== "playing") return;
      if (!forceStep && s.speed === 0) return;
      const speedMult = forceStep ? Math.max(1, s.speed) : s.speed;
      const clampedDt = Math.min(0.25, Math.max(0, realSeconds));
      const dtHours = clampedDt * HOURS_PER_REAL_SEC * speedMult;
      s.elapsedHours = Math.min(24, s.elapsedHours + dtHours);
      s.hour = s.elapsedHours % 24;
      if (this.warnCooldown > 0) this.warnCooldown = Math.max(0, this.warnCooldown - clampedDt);
      if (this.aiCooldown > 0) this.aiCooldown = Math.max(0, this.aiCooldown - clampedDt);
      this.recomputeInstantaneous(s, dtHours);
      if (s.upgrades.aiUnlocked && s.upgrades.aiEnabled && this.aiCooldown <= 0) {
        this.runGridAi(s);
        this.aiCooldown = 0.35;
      }
      let currentStormIdx = -1;
      for (let i = 0; i < s.cloudEvents.length; i++) {
        const ev = s.cloudEvents[i];
        if (s.hour >= ev.startHour && s.hour <= ev.endHour) {
          currentStormIdx = i;
          break;
        }
      }
      if (currentStormIdx !== -1 && currentStormIdx !== this.activeStormIndex) {
        this.activeStormIndex = currentStormIdx;
        this.emit("stormStart", s.cloudEvents[currentStormIdx].label);
      } else if (currentStormIdx === -1) {
        this.activeStormIndex = -1;
      }
      if (s.strains.hospital) {
        s.activeEventText = "CRITICAL: HOSPITAL UNDERPOWERED \u2014 DISCHARGE STORAGE OR BACKUP!";
        s.activeEventType = "danger";
      } else if (currentStormIdx !== -1) {
        s.activeEventText = s.cloudEvents[currentStormIdx].label;
        s.activeEventType = "storm";
      } else if (s.curtailedKw > 75) {
        s.activeEventText = "SURPLUS CURTAILMENT \u2014 SWITCH STORAGE TO CHARGE!";
        s.activeEventType = "info";
      } else if (s.strains.hub) {
        s.activeEventText = "SUBSTATION HUB NEARING THERMAL LIMIT!";
        s.activeEventType = "storm";
      } else {
        s.activeEventText = null;
        s.activeEventType = null;
      }
      if ((s.strains.hospital || s.strains.hub) && this.warnCooldown <= 0) {
        this.emit("warningPulse", s.strains.hospital ? "hospital" : "hub");
        this.warnCooldown = 2.6;
      }
      const realStep = clampedDt * speedMult;
      if (s.strains.hospital) {
        const deficitRatio = Math.max(0.15, 1 - s.hospitalSuppliedKw / Math.max(1, s.hospitalDemandKw));
        s.hospitalStability = Math.max(0, s.hospitalStability - (12 + deficitRatio * 18) * realStep);
      } else {
        s.hospitalStability = Math.min(100, s.hospitalStability + 4.5 * realStep);
      }
      if (s.strains.city) {
        s.cityStability = Math.max(0, s.cityStability - 5.5 * realStep);
      } else {
        s.cityStability = Math.min(100, s.cityStability + 3 * realStep);
      }
      s.gridStability = Math.round(s.hospitalStability * 0.7 + s.cityStability * 0.3);
      if (!s.strains.hospital) {
        let gpRate = 2.2;
        if (!s.strains.city) gpRate += 1.4;
        if (s.curtailedKw < 20) gpRate += 1.2;
        if (!s.switches.backupToGrid) gpRate += 0.9;
        s.gridPoints += gpRate * realStep;
        s.score += Math.round(gpRate * 12 * realStep);
      }
      const totalEnergyAccounted = s.totalDeliveredKwh + s.curtailedKwh;
      if (totalEnergyAccounted > 1) {
        const cleanRatio = s.renewableDeliveredKwh / totalEnergyAccounted;
        s.renewableEfficiencyPct = Math.round(Math.max(0, Math.min(100, cleanRatio * 100)));
      } else {
        s.renewableEfficiencyPct = 100;
      }
      if (s.hospitalStability <= 0) {
        s.screen = "gameover";
        this.emit("gameover", s);
        return;
      }
      if (s.elapsedHours >= 24) {
        s.screen = "victory";
        s.score += Math.round(s.gridStability * 15 + s.renewableEfficiencyPct * 20);
        this.emit("victory", s);
      }
    }
    runGridAi(s) {
      const sw = s.switches;
      const rawSupply = (sw.solarToGrid ? s.solarPotentialKw : 0) + (sw.windToGrid ? s.windPotentialKw : 0);
      const totalReq = s.hospitalDemandKw + (sw.cityFeeder === "full" ? s.cityDemandKw : sw.cityFeeder === "eco" ? s.cityDemandKw * 0.5 : 0);
      const gap = totalReq - rawSupply;
      if (gap > 10) {
        if (s.storedKwh > 18) {
          if (sw.storageMode !== "discharge") sw.storageMode = "discharge";
          if (sw.backupToGrid && s.maxDischargeKw >= gap + 20) {
            sw.backupToGrid = false;
          }
        } else if (!sw.backupToGrid) {
          sw.backupToGrid = true;
        }
        if (gap > s.maxDischargeKw + 40 && !sw.backupToGrid) {
          sw.backupToGrid = true;
        }
      } else {
        if (sw.backupToGrid) sw.backupToGrid = false;
        if (-gap > 15 && s.storedKwh < s.storageCapacityKwh - 4) {
          if (sw.storageMode !== "charge") sw.storageMode = "charge";
        } else if (sw.storageMode === "discharge") {
          sw.storageMode = "hold";
        }
      }
    }
    recomputeInstantaneous(s, dtHours) {
      const c = this.sampleCurves(s.hour, s.day);
      s.cloudFactor = c.cloudFactor;
      s.solarPotentialKw = c.solarKw;
      s.windPotentialKw = c.windKw;
      s.hospitalDemandKw = c.hospitalKw;
      s.cityDemandKw = c.cityKw;
      const sw = s.switches;
      s.solarActiveKw = sw.solarToGrid ? c.solarKw : 0;
      s.windActiveKw = sw.windToGrid ? c.windKw : 0;
      s.backupKw = sw.backupToGrid ? BACKUP_OUTPUT_KW : 0;
      const effectiveCityDemand = sw.cityFeeder === "full" ? c.cityKw : sw.cityFeeder === "eco" ? c.cityKw * 0.5 : 0;
      let tieKw = 0;
      if (sw.emergencyTie && s.storedKwh > 0.5) {
        const maxTieFromEnergy = dtHours > 0 ? s.storedKwh / dtHours : s.maxDischargeKw;
        tieKw = Math.min(c.hospitalKw, s.maxDischargeKw, maxTieFromEnergy);
      }
      const busHospitalReq = Math.max(0, c.hospitalKw - tieKw);
      const busTotalDemand = busHospitalReq + effectiveCityDemand;
      const busGenSupply = s.solarActiveKw + s.windActiveKw + s.backupKw;
      let busStorageDischargeKw = 0;
      let busStorageChargeKw = 0;
      const remainingDischargeCap = Math.max(0, s.maxDischargeKw - tieKw);
      const availableStoredKw = dtHours > 0 ? Math.max(0, s.storedKwh / dtHours - tieKw) : remainingDischargeCap;
      if (sw.storageMode === "discharge" && s.storedKwh > 0.5 && busGenSupply < busTotalDemand) {
        const deficit = busTotalDemand - busGenSupply;
        busStorageDischargeKw = Math.min(deficit, remainingDischargeCap, availableStoredKw);
      } else if (sw.storageMode === "charge" && s.storedKwh < s.storageCapacityKwh - 0.1 && busGenSupply > busTotalDemand) {
        const surplus = busGenSupply - busTotalDemand;
        const roomKw = dtHours > 0 ? (s.storageCapacityKwh - s.storedKwh) / (dtHours * s.storageEfficiency) : s.maxChargeKw;
        busStorageChargeKw = Math.min(surplus, s.maxChargeKw, roomKw);
      }
      const totalBusAvailable = busGenSupply + busStorageDischargeKw;
      const busHospitalSupplied = Math.min(busHospitalReq, totalBusAvailable);
      const afterHospital = Math.max(0, totalBusAvailable - busHospitalSupplied);
      const busCitySupplied = Math.min(effectiveCityDemand, afterHospital);
      const surplusAfterLoads = Math.max(0, afterHospital - busCitySupplied);
      const actualChargeKw = Math.min(busStorageChargeKw, surplusAfterLoads);
      const curtailedKw = Math.max(0, surplusAfterLoads - actualChargeKw);
      if (dtHours > 0) {
        const totalDischargeKw = tieKw + busStorageDischargeKw;
        if (totalDischargeKw > 0) {
          s.storedKwh = Math.max(0, s.storedKwh - totalDischargeKw * dtHours);
        }
        if (actualChargeKw > 0) {
          s.storedKwh = Math.min(
            s.storageCapacityKwh,
            s.storedKwh + actualChargeKw * dtHours * s.storageEfficiency
          );
        }
        const deliveredKw = tieKw + busHospitalSupplied + busCitySupplied;
        s.totalDeliveredKwh += deliveredKw * dtHours;
        s.curtailedKwh += curtailedKw * dtHours;
        s.backupUsedKwh += s.backupKw * dtHours;
        const renewableDeliveredKw = Math.max(0, deliveredKw - s.backupKw);
        s.renewableDeliveredKwh += renewableDeliveredKw * dtHours;
      }
      s.hospitalSuppliedKw = tieKw + busHospitalSupplied;
      s.citySuppliedKw = busCitySupplied;
      s.totalDemandKw = c.hospitalKw + c.cityKw;
      s.storageFlowKw = tieKw + busStorageDischargeKw - actualChargeKw;
      s.totalSupplyKw = busGenSupply + tieKw + busStorageDischargeKw;
      s.netBalanceKw = s.totalSupplyKw - (c.hospitalKw + effectiveCityDemand + actualChargeKw);
      s.curtailedKw = curtailedKw;
      s.hubThroughputKw = busGenSupply + busStorageDischargeKw;
      s.flows = {
        solarToHub: s.solarActiveKw,
        windToHub: s.windActiveKw,
        backupToHub: s.backupKw,
        hubToStorage: actualChargeKw > 0 ? actualChargeKw : -busStorageDischargeKw,
        hubToHospital: busHospitalSupplied,
        hubToCity: busCitySupplied,
        storageToHospital: tieKw
      };
      s.strains = {
        solar: c.cloudFactor > 0.35,
        wind: false,
        backup: sw.backupToGrid,
        storage: s.storedKwh < 45 && (sw.storageMode === "discharge" || sw.emergencyTie),
        hub: s.hubThroughputKw > HUB_RATED_KW || curtailedKw > 75,
        hospital: s.hospitalSuppliedKw < c.hospitalKw * 0.95,
        city: s.citySuppliedKw < c.cityKw * 0.85
      };
    }
  };

  // src/scenes/GridScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());
  var NODES = [
    { id: "solar", label: "SOLAR ARRAY", texture: "solar_array", nx: 0.14, ny: 0.2, color: 16498468, clickSwitch: "solarToGrid" },
    { id: "wind", label: "WIND FARM", texture: "wind_farm", nx: 0.14, ny: 0.52, color: 2282478, clickSwitch: "windToGrid" },
    { id: "backup", label: "FAST BACKUP", texture: "backup_gen", nx: 0.14, ny: 0.83, color: 16347926, clickSwitch: "backupToGrid" },
    { id: "hub", label: "MAIN SUBSTATION", texture: "substation_hub", nx: 0.5, ny: 0.44, color: 3718648 },
    { id: "storage", label: "HYDRO-BATTERY", texture: "battery_hydro", nx: 0.5, ny: 0.82, color: 3462041, clickSwitch: "storageMode" },
    { id: "hospital", label: "CRITICAL HOSPITAL", texture: "hospital", nx: 0.86, ny: 0.28, color: 16007006 },
    { id: "city", label: "CITY DISTRICT", texture: "city_district", nx: 0.86, ny: 0.72, color: 12616956, clickSwitch: "cityFeeder" }
  ];
  var PIPES = [
    {
      id: "solarToHub",
      from: "solar",
      to: "hub",
      color: 16498468,
      waypoints: (ax, ay, bx, by) => [
        { x: ax, y: ay },
        { x: ax + (bx - ax) * 0.55, y: ay },
        { x: ax + (bx - ax) * 0.55, y: by - 22 },
        { x: bx, y: by - 22 }
      ]
    },
    {
      id: "windToHub",
      from: "wind",
      to: "hub",
      color: 2282478,
      waypoints: (ax, ay, bx, by) => [
        { x: ax, y: ay },
        { x: ax + (bx - ax) * 0.5, y: ay },
        { x: ax + (bx - ax) * 0.5, y: by },
        { x: bx, y: by }
      ]
    },
    {
      id: "backupToHub",
      from: "backup",
      to: "hub",
      color: 16347926,
      waypoints: (ax, ay, bx, by) => [
        { x: ax, y: ay },
        { x: ax + (bx - ax) * 0.55, y: ay },
        { x: ax + (bx - ax) * 0.55, y: by + 22 },
        { x: bx, y: by + 22 }
      ]
    },
    {
      id: "hubToStorage",
      from: "hub",
      to: "storage",
      color: 3462041,
      waypoints: (ax, ay, bx, by) => [
        { x: ax, y: ay },
        { x: bx, y: by }
      ]
    },
    {
      id: "hubToHospital",
      from: "hub",
      to: "hospital",
      color: 16007006,
      waypoints: (ax, ay, bx, by) => [
        { x: ax, y: ay - 16 },
        { x: ax + (bx - ax) * 0.45, y: ay - 16 },
        { x: ax + (bx - ax) * 0.45, y: by },
        { x: bx, y: by }
      ]
    },
    {
      id: "hubToCity",
      from: "hub",
      to: "city",
      color: 12616956,
      waypoints: (ax, ay, bx, by) => [
        { x: ax, y: ay + 16 },
        { x: ax + (bx - ax) * 0.45, y: ay + 16 },
        { x: ax + (bx - ax) * 0.45, y: by },
        { x: bx, y: by }
      ]
    },
    {
      id: "storageToHospital",
      from: "storage",
      to: "hospital",
      color: 3462041,
      waypoints: (ax, ay, bx, by) => [
        { x: ax + 24, y: ay },
        { x: ax + (bx - ax) * 0.52, y: ay },
        { x: ax + (bx - ax) * 0.52, y: by + 26 },
        { x: bx, y: by + 26 }
      ]
    }
  ];
  var SWITCH_DEFS = [
    { key: "solarToGrid", pipeId: "solarToHub", t: 0.34 },
    { key: "windToGrid", pipeId: "windToHub", t: 0.36 },
    { key: "backupToGrid", pipeId: "backupToHub", t: 0.34 },
    { key: "storageMode", pipeId: "hubToStorage", t: 0.5 },
    { key: "cityFeeder", pipeId: "hubToCity", t: 0.68 },
    { key: "emergencyTie", pipeId: "storageToHospital", t: 0.32 }
  ];
  var GridScene = class extends import_phaser.default.Scene {
    sim;
    audio;
    onFrameUpdate;
    bgImage;
    pipeGfx;
    ringGfx;
    cloudGfx;
    warnGfx;
    nodeVisuals = /* @__PURE__ */ new Map();
    switchVisuals = /* @__PURE__ */ new Map();
    pipePaths = /* @__PURE__ */ new Map();
    animTime = 0;
    resizeHandler;
    constructor() {
      super("GridScene");
    }
    init(data) {
      this.sim = data.sim;
      this.audio = data.audio;
      this.onFrameUpdate = data.onFrameUpdate;
    }
    preload() {
      this.load.image("grid_bg", "assets/backgrounds/grid_bg.png");
      for (const n of NODES) {
        this.load.image(n.texture, `assets/sprites/${n.texture}.png`);
      }
    }
    create() {
      this.nodeVisuals.clear();
      this.switchVisuals.clear();
      this.pipePaths.clear();
      this.animTime = 0;
      this.bgImage = this.add.image(0, 0, "grid_bg").setOrigin(0.5, 0.5).setDepth(0);
      this.pipeGfx = this.add.graphics().setDepth(2);
      this.ringGfx = this.add.graphics().setDepth(4);
      this.cloudGfx = this.add.graphics().setDepth(8);
      this.warnGfx = this.add.graphics().setDepth(10);
      for (const def of NODES) {
        const sprite = this.add.image(0, 0, def.texture).setOrigin(0.5, 0.5).setDepth(5).setInteractive({ useHandCursor: Boolean(def.clickSwitch) });
        if (def.clickSwitch) {
          const swKey = def.clickSwitch;
          sprite.on("pointerdown", () => {
            this.audio.unlockAndPlayBgm();
            this.sim.toggleSwitch(swKey);
            this.tweens.add({
              targets: sprite,
              scaleX: sprite.scaleX * 0.92,
              scaleY: sprite.scaleY * 0.92,
              duration: 65,
              yoyo: true
            });
          });
        }
        const badgeBg = this.add.rectangle(0, 0, 126, 34, 594724, 0.9).setStrokeStyle(1, def.color, 0.55).setDepth(6);
        const titleText = this.add.text(0, 0, def.label, {
          fontFamily: '"Chakra Petch", sans-serif',
          fontSize: "10px",
          fontStyle: "bold",
          color: "#9fb7d4"
        }).setOrigin(0.5, 0.5).setDepth(7);
        const valueText = this.add.text(0, 0, "0 kW", {
          fontFamily: '"Space Mono", monospace',
          fontSize: "12px",
          fontStyle: "bold",
          color: "#f8fafc"
        }).setOrigin(0.5, 0.5).setDepth(7);
        this.nodeVisuals.set(def.id, {
          def,
          sprite,
          titleText,
          valueText,
          badgeBg,
          x: 0,
          y: 0,
          radius: 44
        });
      }
      for (const sdef of SWITCH_DEFS) {
        const container = this.add.container(0, 0).setDepth(9);
        const bg = this.add.rectangle(0, 0, 74, 28, 726827, 0.96).setStrokeStyle(2, 3718648, 0.85);
        const label = this.add.text(0, 0, "ON", {
          fontFamily: '"Chakra Petch", sans-serif',
          fontSize: "11px",
          fontStyle: "bold",
          color: "#f8fafc"
        }).setOrigin(0.5, 0.5);
        container.add([bg, label]);
        container.setSize(78, 34);
        container.setInteractive({ useHandCursor: true });
        container.on("pointerdown", () => {
          this.audio.unlockAndPlayBgm();
          this.sim.toggleSwitch(sdef.key);
          this.tweens.add({
            targets: container,
            scaleX: 0.9,
            scaleY: 0.9,
            duration: 60,
            yoyo: true
          });
        });
        this.switchVisuals.set(sdef.key, { def: sdef, container, bg, label });
      }
      this.layoutBoard(this.scale.width, this.scale.height);
      this.resizeHandler = (gameSize) => {
        this.layoutBoard(gameSize.width, gameSize.height);
      };
      this.scale.on("resize", this.resizeHandler);
      this.events.once("shutdown", () => {
        if (this.resizeHandler) {
          this.scale.off("resize", this.resizeHandler);
        }
      });
    }
    layoutBoard(width, height) {
      const w = Math.max(320, width);
      const h = Math.max(240, height);
      const bgScale = Math.max(w / 2048, h / 1024);
      this.bgImage.setPosition(w * 0.5, h * 0.5).setScale(bgScale);
      const compact = h < 480;
      const topSafe = compact ? 64 : 88;
      const bottomSafe = compact ? 82 : 82;
      const sideSafe = compact ? 22 : 44;
      const boardW = Math.max(260, w - sideSafe * 2);
      const boardH = Math.max(180, h - topSafe - bottomSafe);
      const spritePx = import_phaser.default.Math.Clamp(Math.min(boardW * 0.105, boardH * 0.21), 54, 108);
      const radius = spritePx * 0.56;
      const badgeW = compact ? 104 : 132;
      const badgeH = compact ? 28 : 34;
      for (const nv of this.nodeVisuals.values()) {
        nv.x = sideSafe + nv.def.nx * boardW;
        nv.y = topSafe + nv.def.ny * boardH;
        nv.radius = radius;
        nv.sprite.setPosition(nv.x, nv.y).setDisplaySize(spritePx, spritePx);
        const offset = radius + (compact ? 15 : 21);
        const badgeY = nv.def.id === "hub" ? nv.y - offset : nv.y + offset;
        nv.badgeBg.setPosition(nv.x, badgeY).setSize(badgeW, badgeH);
        nv.titleText.setPosition(nv.x, badgeY - (compact ? 6 : 8)).setFontSize(compact ? "9px" : "10px");
        nv.valueText.setPosition(nv.x, badgeY + (compact ? 6 : 8)).setFontSize(compact ? "10px" : "12px");
      }
      for (const p of PIPES) {
        const a = this.nodeVisuals.get(p.from);
        const b = this.nodeVisuals.get(p.to);
        const pts = p.waypoints(a.x, a.y, b.x, b.y);
        this.pipePaths.set(p.id, pts);
      }
      for (const sv of this.switchVisuals.values()) {
        const pts = this.pipePaths.get(sv.def.pipeId);
        if (!pts) continue;
        const pos = this.samplePolyline(pts, sv.def.t);
        sv.container.setPosition(pos.x, pos.y);
        const swScale = compact ? 0.85 : 1;
        sv.container.setScale(swScale);
      }
    }
    samplePolyline(pts, t) {
      if (pts.length === 0) return { x: 0, y: 0 };
      if (pts.length === 1) return pts[0];
      let total = 0;
      const segs = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const d = import_phaser.default.Math.Distance.Between(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
        segs.push(d);
        total += d;
      }
      if (total <= 1e-3) return pts[0];
      let target = import_phaser.default.Math.Clamp(t, 0, 1) * total;
      for (let i = 0; i < segs.length; i++) {
        if (target <= segs[i] || i === segs.length - 1) {
          const localT = segs[i] > 0 ? target / segs[i] : 0;
          return {
            x: import_phaser.default.Math.Linear(pts[i].x, pts[i + 1].x, localT),
            y: import_phaser.default.Math.Linear(pts[i].y, pts[i + 1].y, localT)
          };
        }
        target -= segs[i];
      }
      return pts[pts.length - 1];
    }
    update(_time, delta) {
      const dtSec = Math.min(0.1, delta / 1e3);
      this.animTime += dtSec;
      this.sim.step(dtSec);
      const snap = this.sim.getSnapshot();
      this.renderPipes(snap);
      this.renderNodeRingsAndLabels(snap);
      this.renderSwitches(snap);
      this.renderStormClouds(snap);
      this.renderWarnings(snap);
      this.onFrameUpdate(snap);
    }
    renderPipes(snap) {
      const g = this.pipeGfx;
      g.clear();
      const flowMap = {
        solarToHub: snap.flows.solarToHub,
        windToHub: snap.flows.windToHub,
        backupToHub: snap.flows.backupToHub,
        hubToStorage: snap.flows.hubToStorage,
        hubToHospital: snap.flows.hubToHospital,
        hubToCity: snap.flows.hubToCity,
        storageToHospital: snap.flows.storageToHospital
      };
      const enabledMap = {
        solarToHub: snap.switches.solarToGrid,
        windToHub: snap.switches.windToGrid,
        backupToHub: snap.switches.backupToGrid,
        hubToStorage: snap.switches.storageMode !== "hold",
        hubToHospital: true,
        hubToCity: snap.switches.cityFeeder !== "off",
        storageToHospital: snap.switches.emergencyTie
      };
      for (const p of PIPES) {
        const pts = this.pipePaths.get(p.id);
        if (!pts || pts.length < 2) continue;
        const rawFlow = snap.screen === "title" ? 140 : flowMap[p.id] ?? 0;
        const absFlow = Math.abs(rawFlow);
        const isEnabled = snap.screen === "title" ? true : enabledMap[p.id];
        const active = isEnabled && absFlow > 2;
        g.lineStyle(10, 726568, 0.9);
        this.strokePath(g, pts);
        if (!isEnabled) {
          g.lineStyle(2.5, 3359061, 0.45);
          this.strokePath(g, pts);
          continue;
        }
        const glowAlpha = active ? import_phaser.default.Math.Clamp(0.18 + absFlow / 340 * 0.35, 0.18, 0.55) : 0.1;
        const glowWidth = active ? import_phaser.default.Math.Clamp(7 + absFlow / 300 * 6, 7, 13) : 5;
        g.lineStyle(glowWidth, p.color, glowAlpha);
        this.strokePath(g, pts);
        g.lineStyle(active ? 3.2 : 2, p.color, active ? 0.95 : 0.35);
        this.strokePath(g, pts);
        if (active) {
          const dir = rawFlow >= 0 ? 1 : -1;
          const speed = 0.22 + Math.min(0.65, absFlow / 420);
          const count = Math.max(2, Math.min(7, Math.ceil(absFlow / 60)));
          for (let i = 0; i < count; i++) {
            let t = (this.animTime * speed * dir + i / count) % 1;
            if (t < 0) t += 1;
            const pos = this.samplePolyline(pts, t);
            g.fillStyle(p.color, 0.35);
            g.fillCircle(pos.x, pos.y, 7.5);
            g.fillStyle(16777215, 0.95);
            g.fillCircle(pos.x, pos.y, 3.6);
          }
        }
      }
    }
    strokePath(g, pts) {
      g.beginPath();
      g.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        g.lineTo(pts[i].x, pts[i].y);
      }
      g.strokePath();
    }
    renderNodeRingsAndLabels(snap) {
      const g = this.ringGfx;
      g.clear();
      const drawRing = (id, ratio, color, text) => {
        const nv = this.nodeVisuals.get(id);
        const r = nv.radius + 4;
        g.lineStyle(4, 1451325, 0.85);
        g.strokeCircle(nv.x, nv.y, r);
        const clamped = import_phaser.default.Math.Clamp(ratio, 0, 1);
        if (clamped > 0.01) {
          g.lineStyle(4, color, 0.95);
          g.beginPath();
          g.arc(nv.x, nv.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamped, false);
          g.strokePath();
        }
        nv.valueText.setText(text);
      };
      drawRing(
        "solar",
        snap.solarActiveKw / 440,
        16498468,
        `${Math.round(snap.solarActiveKw)} kW`
      );
      drawRing(
        "wind",
        snap.windActiveKw / 260,
        2282478,
        `${Math.round(snap.windActiveKw)} kW`
      );
      drawRing(
        "backup",
        snap.backupKw / 220,
        snap.backupKw > 0 ? 16347926 : 6583435,
        snap.backupKw > 0 ? `+${Math.round(snap.backupKw)} kW` : "STANDBY"
      );
      drawRing(
        "hub",
        snap.hubThroughputKw / 600,
        snap.strains.hub ? 16347926 : 3718648,
        `${Math.round(snap.hubThroughputKw)} kW BUS`
      );
      const storPct = snap.storedKwh / snap.storageCapacityKwh;
      const storFlowStr = snap.storageFlowKw > 2 ? `-${Math.round(snap.storageFlowKw)}kW` : snap.storageFlowKw < -2 ? `+${Math.round(-snap.storageFlowKw)}kW` : "IDLE";
      drawRing(
        "storage",
        storPct,
        3462041,
        `${Math.round(snap.storedKwh)}kWh ${storFlowStr}`
      );
      const hospRatio = snap.hospitalSuppliedKw / Math.max(1, snap.hospitalDemandKw);
      drawRing(
        "hospital",
        hospRatio,
        snap.strains.hospital ? 16720452 : 16007006,
        `${Math.round(snap.hospitalSuppliedKw)}/${Math.round(snap.hospitalDemandKw)} kW`
      );
      const cityRatio = snap.citySuppliedKw / Math.max(1, snap.cityDemandKw);
      drawRing(
        "city",
        cityRatio,
        snap.strains.city ? 16096779 : 12616956,
        `${Math.round(snap.citySuppliedKw)}/${Math.round(snap.cityDemandKw)} kW`
      );
    }
    renderSwitches(snap) {
      const sw = snap.switches;
      const styleSwitch = (key, text, active, accent) => {
        const sv = this.switchVisuals.get(key);
        if (!sv) return;
        sv.label.setText(text);
        sv.bg.setFillStyle(active ? 992578 : 1120295, 0.96);
        sv.bg.setStrokeStyle(2, active ? accent : 4674921, active ? 0.95 : 0.7);
        sv.label.setColor(active ? "#ffffff" : "#94a3b8");
      };
      styleSwitch("solarToGrid", sw.solarToGrid ? "SOLAR ON" : "SOLAR OFF", sw.solarToGrid, 16498468);
      styleSwitch("windToGrid", sw.windToGrid ? "WIND ON" : "WIND OFF", sw.windToGrid, 2282478);
      styleSwitch("backupToGrid", sw.backupToGrid ? "GEN ACTIVE" : "GEN OFF", sw.backupToGrid, 16347926);
      const modeLabel = sw.storageMode === "charge" ? "CHARGE" : sw.storageMode === "discharge" ? "DISCHARGE" : "HOLD";
      const modeColor = sw.storageMode === "charge" ? 3462041 : sw.storageMode === "discharge" ? 3718648 : 9741240;
      styleSwitch("storageMode", modeLabel, sw.storageMode !== "hold", modeColor);
      const cityLabel = sw.cityFeeder === "full" ? "CITY 100%" : sw.cityFeeder === "eco" ? "ECO 50%" : "CITY OFF";
      styleSwitch(
        "cityFeeder",
        cityLabel,
        sw.cityFeeder !== "off",
        sw.cityFeeder === "eco" ? 16498468 : 12616956
      );
      styleSwitch(
        "emergencyTie",
        sw.emergencyTie ? "EMERG TIE" : "TIE OFF",
        sw.emergencyTie,
        3462041
      );
    }
    renderStormClouds(snap) {
      const g = this.cloudGfx;
      g.clear();
      if (snap.cloudFactor <= 0.04) return;
      const solar = this.nodeVisuals.get("solar");
      const alpha = Math.min(0.82, snap.cloudFactor * 1.05);
      const drift = Math.sin(this.animTime * 1.6) * 14;
      g.fillStyle(1976635, alpha * 0.85);
      g.fillEllipse(solar.x + drift - 18, solar.y - 12, 92, 46);
      g.fillEllipse(solar.x + drift + 22, solar.y + 4, 84, 42);
      g.fillStyle(988970, alpha * 0.9);
      g.fillEllipse(solar.x - drift * 0.6, solar.y + 10, 74, 34);
      if (Math.sin(this.animTime * 19) > 0.86) {
        g.lineStyle(2.5, 16707722, 0.9);
        g.beginPath();
        g.moveTo(solar.x + drift, solar.y - 8);
        g.lineTo(solar.x + drift - 7, solar.y + 5);
        g.lineTo(solar.x + drift + 4, solar.y + 7);
        g.lineTo(solar.x + drift - 3, solar.y + 22);
        g.strokePath();
      }
    }
    renderWarnings(snap) {
      const g = this.warnGfx;
      g.clear();
      if (snap.screen !== "playing") return;
      const pulse = 0.55 + 0.45 * Math.sin(this.animTime * 9);
      const drawTriangle = (nodeId, color) => {
        const nv = this.nodeVisuals.get(nodeId);
        const wx = nv.x + nv.radius + 10;
        const wy = nv.y - nv.radius + 4;
        const s = 13;
        g.fillStyle(color, 0.25 + pulse * 0.7);
        g.lineStyle(2, 16777215, 0.95);
        g.beginPath();
        g.moveTo(wx, wy - s);
        g.lineTo(wx + s, wy + s * 0.85);
        g.lineTo(wx - s, wy + s * 0.85);
        g.closePath();
        g.fillPath();
        g.strokePath();
        g.fillStyle(725536, 1);
        g.fillRect(wx - 1.5, wy - 5, 3, 7);
        g.fillRect(wx - 1.5, wy + 4, 3, 3);
      };
      if (snap.strains.hospital) drawTriangle("hospital", 16007006);
      if (snap.strains.city) drawTriangle("city", 16096779);
      if (snap.strains.hub) drawTriangle("hub", 16347926);
      if (snap.strains.solar) drawTriangle("solar", 16498468);
      if (snap.strains.storage) drawTriangle("storage", 16096779);
    }
  };

  // src/main.ts
  async function boot() {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    const audio = new GridAudio();
    void audio.init();
    const sim = new GridSimulation();
    let saveData = await loadState("gridpulse24_records", {
      bestScore: 0,
      highestDay: 1
    });
    sim.on("switchChanged", (_name, active) => {
      audio.play(active ? "switch_on" : "switch_off");
    });
    sim.on("storageModeChanged", () => {
      audio.play("storage_mode");
    });
    sim.on("stormStart", () => {
      audio.play("storm_alert");
    });
    sim.on("warningPulse", () => {
      audio.play("warning", { minGapMs: 1800 });
    });
    sim.on("upgradeBought", () => {
      audio.play("upgrade");
    });
    sim.on("victory", (snap) => {
      audio.play("victory");
      const updated = {
        bestScore: Math.max(saveData.bestScore, snap.score),
        highestDay: Math.max(saveData.highestDay, snap.day + 1)
      };
      saveData = updated;
      void saveState("gridpulse24_records", updated);
    });
    sim.on("gameover", () => {
      audio.play("blackout");
    });
    const startDay = (day) => {
      sim.startDay(day);
      hud.update(sim.getSnapshot());
      syncWindowGame();
    };
    const hud = new HudController(sim, audio, startDay);
    const syncWindowGame = () => {
      const snap = sim.getSnapshot();
      if (!window.game) return;
      window.game.state = {
        screen: snap.screen,
        score: snap.score,
        lives: snap.screen === "gameover" ? 0 : 1,
        day: snap.day,
        hour: Number(snap.hour.toFixed(2)),
        storedKwh: Math.round(snap.storedKwh),
        hospitalStability: Math.round(snap.hospitalStability),
        curtailedKwh: Math.round(snap.curtailedKwh),
        totalSupplyKw: Math.round(snap.totalSupplyKw),
        totalDemandKw: Math.round(snap.totalDemandKw),
        player: { x: 0.5, y: 0.44 },
        switches: { ...snap.switches },
        upgrades: { ...snap.upgrades }
      };
    };
    window.game = {
      state: {
        screen: "title",
        score: 0,
        lives: 1,
        day: 1,
        hour: 0,
        storedKwh: 260,
        hospitalStability: 100,
        curtailedKwh: 0,
        totalSupplyKw: 0,
        totalDemandKw: 0,
        player: { x: 0.5, y: 0.44 },
        switches: { ...sim.getSnapshot().switches },
        upgrades: { ...sim.getSnapshot().upgrades }
      },
      sim(seconds) {
        const steps = Math.max(1, Math.ceil(seconds / 0.1));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          sim.step(dt, true);
        }
        hud.update(sim.getSnapshot());
        syncWindowGame();
      },
      pause() {
        sim.setSpeed(0);
        syncWindowGame();
      },
      resume() {
        sim.setSpeed(1);
        syncWindowGame();
      },
      startGame() {
        startDay(1);
      },
      toggleSwitch(name) {
        sim.toggleSwitch(name);
        hud.update(sim.getSnapshot());
        syncWindowGame();
      },
      buyUpgrade(name) {
        sim.buyOrToggleUpgrade(name);
        hud.update(sim.getSnapshot());
        syncWindowGame();
      }
    };
    const game = new import_phaser2.default.Game({
      type: import_phaser2.default.AUTO,
      parent: "game-container",
      backgroundColor: "#070d19",
      scale: {
        mode: import_phaser2.default.Scale.RESIZE,
        width: window.innerWidth,
        height: window.innerHeight
      },
      render: {
        antialias: true,
        mipmapFilter: "LINEAR_MIPMAP_LINEAR"
      },
      scene: []
    });
    game.canvas?.addEventListener("webglcontextlost", (ev) => {
      ev.preventDefault();
    });
    game.scene.add("GridScene", GridScene, true, {
      sim,
      audio,
      onFrameUpdate: (snap) => {
        hud.update(snap);
        syncWindowGame();
      }
    });
    window.addEventListener("keydown", (e) => {
      const snap = sim.getSnapshot();
      if (snap.screen !== "playing") return;
      if (e.code === "Space") {
        e.preventDefault();
        sim.setSpeed(snap.speed === 0 ? 1 : 0);
      } else if (e.key === "1") {
        sim.setSpeed(1);
      } else if (e.key === "2") {
        sim.setSpeed(2);
      } else if (e.key === "b" || e.key === "B") {
        sim.toggleSwitch("backupToGrid");
      } else if (e.key === "s" || e.key === "S") {
        sim.toggleSwitch("storageMode");
      }
    });
    hud.update(sim.getSnapshot());
    syncWindowGame();
  }
  void boot();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLUlHR3o0ci9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uLy4uL2hvbWUvc2FuZGJveC9ub2RlX21vZHVsZXMvZXZlbnRlbWl0dGVyMy9pbmRleC5qcyIsICIuLi9zcmMvbWFpbi50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvYXVkaW8udHMiLCAiLi4vc3JjL2F1ZGlvLnRzIiwgIi4uL3NyYy9odWQudHMiLCAiLi4vLi4vaG9tZS9zYW5kYm94L25vZGVfbW9kdWxlcy9ldmVudGVtaXR0ZXIzL2luZGV4Lm1qcyIsICIuLi9zcmMvc2ltLnRzIiwgIi4uL3NyYy9zY2VuZXMvR3JpZFNjZW5lLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyJtb2R1bGUuZXhwb3J0cyA9IGdsb2JhbFRoaXMuUGhhc2VyO1xuIiwgIid1c2Ugc3RyaWN0JztcblxudmFyIGhhcyA9IE9iamVjdC5wcm90b3R5cGUuaGFzT3duUHJvcGVydHlcbiAgLCBwcmVmaXggPSAnfic7XG5cbi8qKlxuICogQ29uc3RydWN0b3IgdG8gY3JlYXRlIGEgc3RvcmFnZSBmb3Igb3VyIGBFRWAgb2JqZWN0cy5cbiAqIEFuIGBFdmVudHNgIGluc3RhbmNlIGlzIGEgcGxhaW4gb2JqZWN0IHdob3NlIHByb3BlcnRpZXMgYXJlIGV2ZW50IG5hbWVzLlxuICpcbiAqIEBjb25zdHJ1Y3RvclxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gRXZlbnRzKCkge31cblxuLy9cbi8vIFdlIHRyeSB0byBub3QgaW5oZXJpdCBmcm9tIGBPYmplY3QucHJvdG90eXBlYC4gSW4gc29tZSBlbmdpbmVzIGNyZWF0aW5nIGFuXG4vLyBpbnN0YW5jZSBpbiB0aGlzIHdheSBpcyBmYXN0ZXIgdGhhbiBjYWxsaW5nIGBPYmplY3QuY3JlYXRlKG51bGwpYCBkaXJlY3RseS5cbi8vIElmIGBPYmplY3QuY3JlYXRlKG51bGwpYCBpcyBub3Qgc3VwcG9ydGVkIHdlIHByZWZpeCB0aGUgZXZlbnQgbmFtZXMgd2l0aCBhXG4vLyBjaGFyYWN0ZXIgdG8gbWFrZSBzdXJlIHRoYXQgdGhlIGJ1aWx0LWluIG9iamVjdCBwcm9wZXJ0aWVzIGFyZSBub3Rcbi8vIG92ZXJyaWRkZW4gb3IgdXNlZCBhcyBhbiBhdHRhY2sgdmVjdG9yLlxuLy9cbmlmIChPYmplY3QuY3JlYXRlKSB7XG4gIEV2ZW50cy5wcm90b3R5cGUgPSBPYmplY3QuY3JlYXRlKG51bGwpO1xuXG4gIC8vXG4gIC8vIFRoaXMgaGFjayBpcyBuZWVkZWQgYmVjYXVzZSB0aGUgYF9fcHJvdG9fX2AgcHJvcGVydHkgaXMgc3RpbGwgaW5oZXJpdGVkIGluXG4gIC8vIHNvbWUgb2xkIGJyb3dzZXJzIGxpa2UgQW5kcm9pZCA0LCBpUGhvbmUgNS4xLCBPcGVyYSAxMSBhbmQgU2FmYXJpIDUuXG4gIC8vXG4gIGlmICghbmV3IEV2ZW50cygpLl9fcHJvdG9fXykgcHJlZml4ID0gZmFsc2U7XG59XG5cbi8qKlxuICogUmVwcmVzZW50YXRpb24gb2YgYSBzaW5nbGUgZXZlbnQgbGlzdGVuZXIuXG4gKlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBjb250ZXh0IFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEBwYXJhbSB7Qm9vbGVhbn0gW29uY2U9ZmFsc2VdIFNwZWNpZnkgaWYgdGhlIGxpc3RlbmVyIGlzIGEgb25lLXRpbWUgbGlzdGVuZXIuXG4gKiBAY29uc3RydWN0b3JcbiAqIEBwcml2YXRlXG4gKi9cbmZ1bmN0aW9uIEVFKGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIHRoaXMuZm4gPSBmbjtcbiAgdGhpcy5jb250ZXh0ID0gY29udGV4dDtcbiAgdGhpcy5vbmNlID0gb25jZSB8fCBmYWxzZTtcbn1cblxuLyoqXG4gKiBBZGQgYSBsaXN0ZW5lciBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0ge0V2ZW50RW1pdHRlcn0gZW1pdHRlciBSZWZlcmVuY2UgdG8gdGhlIGBFdmVudEVtaXR0ZXJgIGluc3RhbmNlLlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBjb250ZXh0IFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEBwYXJhbSB7Qm9vbGVhbn0gb25jZSBTcGVjaWZ5IGlmIHRoZSBsaXN0ZW5lciBpcyBhIG9uZS10aW1lIGxpc3RlbmVyLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn1cbiAqIEBwcml2YXRlXG4gKi9cbmZ1bmN0aW9uIGFkZExpc3RlbmVyKGVtaXR0ZXIsIGV2ZW50LCBmbiwgY29udGV4dCwgb25jZSkge1xuICBpZiAodHlwZW9mIGZuICE9PSAnZnVuY3Rpb24nKSB7XG4gICAgdGhyb3cgbmV3IFR5cGVFcnJvcignVGhlIGxpc3RlbmVyIG11c3QgYmUgYSBmdW5jdGlvbicpO1xuICB9XG5cbiAgdmFyIGxpc3RlbmVyID0gbmV3IEVFKGZuLCBjb250ZXh0IHx8IGVtaXR0ZXIsIG9uY2UpXG4gICAgLCBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuXG4gIGlmICghZW1pdHRlci5fZXZlbnRzW2V2dF0pIGVtaXR0ZXIuX2V2ZW50c1tldnRdID0gbGlzdGVuZXIsIGVtaXR0ZXIuX2V2ZW50c0NvdW50Kys7XG4gIGVsc2UgaWYgKCFlbWl0dGVyLl9ldmVudHNbZXZ0XS5mbikgZW1pdHRlci5fZXZlbnRzW2V2dF0ucHVzaChsaXN0ZW5lcik7XG4gIGVsc2UgZW1pdHRlci5fZXZlbnRzW2V2dF0gPSBbZW1pdHRlci5fZXZlbnRzW2V2dF0sIGxpc3RlbmVyXTtcblxuICByZXR1cm4gZW1pdHRlcjtcbn1cblxuLyoqXG4gKiBDbGVhciBldmVudCBieSBuYW1lLlxuICpcbiAqIEBwYXJhbSB7RXZlbnRFbWl0dGVyfSBlbWl0dGVyIFJlZmVyZW5jZSB0byB0aGUgYEV2ZW50RW1pdHRlcmAgaW5zdGFuY2UuXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZ0IFRoZSBFdmVudCBuYW1lLlxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gY2xlYXJFdmVudChlbWl0dGVyLCBldnQpIHtcbiAgaWYgKC0tZW1pdHRlci5fZXZlbnRzQ291bnQgPT09IDApIGVtaXR0ZXIuX2V2ZW50cyA9IG5ldyBFdmVudHMoKTtcbiAgZWxzZSBkZWxldGUgZW1pdHRlci5fZXZlbnRzW2V2dF07XG59XG5cbi8qKlxuICogTWluaW1hbCBgRXZlbnRFbWl0dGVyYCBpbnRlcmZhY2UgdGhhdCBpcyBtb2xkZWQgYWdhaW5zdCB0aGUgTm9kZS5qc1xuICogYEV2ZW50RW1pdHRlcmAgaW50ZXJmYWNlLlxuICpcbiAqIEBjb25zdHJ1Y3RvclxuICogQHB1YmxpY1xuICovXG5mdW5jdGlvbiBFdmVudEVtaXR0ZXIoKSB7XG4gIHRoaXMuX2V2ZW50cyA9IG5ldyBFdmVudHMoKTtcbiAgdGhpcy5fZXZlbnRzQ291bnQgPSAwO1xufVxuXG4vKipcbiAqIFJldHVybiBhbiBhcnJheSBsaXN0aW5nIHRoZSBldmVudHMgZm9yIHdoaWNoIHRoZSBlbWl0dGVyIGhhcyByZWdpc3RlcmVkXG4gKiBsaXN0ZW5lcnMuXG4gKlxuICogQHJldHVybnMge0FycmF5fVxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmV2ZW50TmFtZXMgPSBmdW5jdGlvbiBldmVudE5hbWVzKCkge1xuICB2YXIgbmFtZXMgPSBbXVxuICAgICwgZXZlbnRzXG4gICAgLCBuYW1lO1xuXG4gIGlmICh0aGlzLl9ldmVudHNDb3VudCA9PT0gMCkgcmV0dXJuIG5hbWVzO1xuXG4gIGZvciAobmFtZSBpbiAoZXZlbnRzID0gdGhpcy5fZXZlbnRzKSkge1xuICAgIGlmIChoYXMuY2FsbChldmVudHMsIG5hbWUpKSBuYW1lcy5wdXNoKHByZWZpeCA/IG5hbWUuc2xpY2UoMSkgOiBuYW1lKTtcbiAgfVxuXG4gIGlmIChPYmplY3QuZ2V0T3duUHJvcGVydHlTeW1ib2xzKSB7XG4gICAgcmV0dXJuIG5hbWVzLmNvbmNhdChPYmplY3QuZ2V0T3duUHJvcGVydHlTeW1ib2xzKGV2ZW50cykpO1xuICB9XG5cbiAgcmV0dXJuIG5hbWVzO1xufTtcblxuLyoqXG4gKiBSZXR1cm4gdGhlIGxpc3RlbmVycyByZWdpc3RlcmVkIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtBcnJheX0gVGhlIHJlZ2lzdGVyZWQgbGlzdGVuZXJzLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmxpc3RlbmVycyA9IGZ1bmN0aW9uIGxpc3RlbmVycyhldmVudCkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudFxuICAgICwgaGFuZGxlcnMgPSB0aGlzLl9ldmVudHNbZXZ0XTtcblxuICBpZiAoIWhhbmRsZXJzKSByZXR1cm4gW107XG4gIGlmIChoYW5kbGVycy5mbikgcmV0dXJuIFtoYW5kbGVycy5mbl07XG5cbiAgZm9yICh2YXIgaSA9IDAsIGwgPSBoYW5kbGVycy5sZW5ndGgsIGVlID0gbmV3IEFycmF5KGwpOyBpIDwgbDsgaSsrKSB7XG4gICAgZWVbaV0gPSBoYW5kbGVyc1tpXS5mbjtcbiAgfVxuXG4gIHJldHVybiBlZTtcbn07XG5cbi8qKlxuICogUmV0dXJuIHRoZSBudW1iZXIgb2YgbGlzdGVuZXJzIGxpc3RlbmluZyB0byBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtOdW1iZXJ9IFRoZSBudW1iZXIgb2YgbGlzdGVuZXJzLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmxpc3RlbmVyQ291bnQgPSBmdW5jdGlvbiBsaXN0ZW5lckNvdW50KGV2ZW50KSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50XG4gICAgLCBsaXN0ZW5lcnMgPSB0aGlzLl9ldmVudHNbZXZ0XTtcblxuICBpZiAoIWxpc3RlbmVycykgcmV0dXJuIDA7XG4gIGlmIChsaXN0ZW5lcnMuZm4pIHJldHVybiAxO1xuICByZXR1cm4gbGlzdGVuZXJzLmxlbmd0aDtcbn07XG5cbi8qKlxuICogQ2FsbHMgZWFjaCBvZiB0aGUgbGlzdGVuZXJzIHJlZ2lzdGVyZWQgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge0Jvb2xlYW59IGB0cnVlYCBpZiB0aGUgZXZlbnQgaGFkIGxpc3RlbmVycywgZWxzZSBgZmFsc2VgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmVtaXQgPSBmdW5jdGlvbiBlbWl0KGV2ZW50LCBhMSwgYTIsIGEzLCBhNCwgYTUpIHtcbiAgdmFyIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnQ7XG5cbiAgaWYgKCF0aGlzLl9ldmVudHNbZXZ0XSkgcmV0dXJuIGZhbHNlO1xuXG4gIHZhciBsaXN0ZW5lcnMgPSB0aGlzLl9ldmVudHNbZXZ0XVxuICAgICwgbGVuID0gYXJndW1lbnRzLmxlbmd0aFxuICAgICwgYXJnc1xuICAgICwgaTtcblxuICBpZiAobGlzdGVuZXJzLmZuKSB7XG4gICAgaWYgKGxpc3RlbmVycy5vbmNlKSB0aGlzLnJlbW92ZUxpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnMuZm4sIHVuZGVmaW5lZCwgdHJ1ZSk7XG5cbiAgICBzd2l0Y2ggKGxlbikge1xuICAgICAgY2FzZSAxOiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQpLCB0cnVlO1xuICAgICAgY2FzZSAyOiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExKSwgdHJ1ZTtcbiAgICAgIGNhc2UgMzogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSwgYTIpLCB0cnVlO1xuICAgICAgY2FzZSA0OiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiwgYTMpLCB0cnVlO1xuICAgICAgY2FzZSA1OiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiwgYTMsIGE0KSwgdHJ1ZTtcbiAgICAgIGNhc2UgNjogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSwgYTIsIGEzLCBhNCwgYTUpLCB0cnVlO1xuICAgIH1cblxuICAgIGZvciAoaSA9IDEsIGFyZ3MgPSBuZXcgQXJyYXkobGVuIC0xKTsgaSA8IGxlbjsgaSsrKSB7XG4gICAgICBhcmdzW2kgLSAxXSA9IGFyZ3VtZW50c1tpXTtcbiAgICB9XG5cbiAgICBsaXN0ZW5lcnMuZm4uYXBwbHkobGlzdGVuZXJzLmNvbnRleHQsIGFyZ3MpO1xuICB9IGVsc2Uge1xuICAgIHZhciBsZW5ndGggPSBsaXN0ZW5lcnMubGVuZ3RoXG4gICAgICAsIGo7XG5cbiAgICBmb3IgKGkgPSAwOyBpIDwgbGVuZ3RoOyBpKyspIHtcbiAgICAgIGlmIChsaXN0ZW5lcnNbaV0ub25jZSkgdGhpcy5yZW1vdmVMaXN0ZW5lcihldmVudCwgbGlzdGVuZXJzW2ldLmZuLCB1bmRlZmluZWQsIHRydWUpO1xuXG4gICAgICBzd2l0Y2ggKGxlbikge1xuICAgICAgICBjYXNlIDE6IGxpc3RlbmVyc1tpXS5mbi5jYWxsKGxpc3RlbmVyc1tpXS5jb250ZXh0KTsgYnJlYWs7XG4gICAgICAgIGNhc2UgMjogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQsIGExKTsgYnJlYWs7XG4gICAgICAgIGNhc2UgMzogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQsIGExLCBhMik7IGJyZWFrO1xuICAgICAgICBjYXNlIDQ6IGxpc3RlbmVyc1tpXS5mbi5jYWxsKGxpc3RlbmVyc1tpXS5jb250ZXh0LCBhMSwgYTIsIGEzKTsgYnJlYWs7XG4gICAgICAgIGRlZmF1bHQ6XG4gICAgICAgICAgaWYgKCFhcmdzKSBmb3IgKGogPSAxLCBhcmdzID0gbmV3IEFycmF5KGxlbiAtMSk7IGogPCBsZW47IGorKykge1xuICAgICAgICAgICAgYXJnc1tqIC0gMV0gPSBhcmd1bWVudHNbal07XG4gICAgICAgICAgfVxuXG4gICAgICAgICAgbGlzdGVuZXJzW2ldLmZuLmFwcGx5KGxpc3RlbmVyc1tpXS5jb250ZXh0LCBhcmdzKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICByZXR1cm4gdHJ1ZTtcbn07XG5cbi8qKlxuICogQWRkIGEgbGlzdGVuZXIgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBbY29udGV4dD10aGlzXSBUaGUgY29udGV4dCB0byBpbnZva2UgdGhlIGxpc3RlbmVyIHdpdGguXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfSBgdGhpc2AuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUub24gPSBmdW5jdGlvbiBvbihldmVudCwgZm4sIGNvbnRleHQpIHtcbiAgcmV0dXJuIGFkZExpc3RlbmVyKHRoaXMsIGV2ZW50LCBmbiwgY29udGV4dCwgZmFsc2UpO1xufTtcblxuLyoqXG4gKiBBZGQgYSBvbmUtdGltZSBsaXN0ZW5lciBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IFtjb250ZXh0PXRoaXNdIFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vbmNlID0gZnVuY3Rpb24gb25jZShldmVudCwgZm4sIGNvbnRleHQpIHtcbiAgcmV0dXJuIGFkZExpc3RlbmVyKHRoaXMsIGV2ZW50LCBmbiwgY29udGV4dCwgdHJ1ZSk7XG59O1xuXG4vKipcbiAqIFJlbW92ZSB0aGUgbGlzdGVuZXJzIG9mIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gT25seSByZW1vdmUgdGhlIGxpc3RlbmVycyB0aGF0IG1hdGNoIHRoaXMgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgT25seSByZW1vdmUgdGhlIGxpc3RlbmVycyB0aGF0IGhhdmUgdGhpcyBjb250ZXh0LlxuICogQHBhcmFtIHtCb29sZWFufSBvbmNlIE9ubHkgcmVtb3ZlIG9uZS10aW1lIGxpc3RlbmVycy5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVMaXN0ZW5lciA9IGZ1bmN0aW9uIHJlbW92ZUxpc3RlbmVyKGV2ZW50LCBmbiwgY29udGV4dCwgb25jZSkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcblxuICBpZiAoIXRoaXMuX2V2ZW50c1tldnRdKSByZXR1cm4gdGhpcztcbiAgaWYgKCFmbikge1xuICAgIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgICByZXR1cm4gdGhpcztcbiAgfVxuXG4gIHZhciBsaXN0ZW5lcnMgPSB0aGlzLl9ldmVudHNbZXZ0XTtcblxuICBpZiAobGlzdGVuZXJzLmZuKSB7XG4gICAgaWYgKFxuICAgICAgbGlzdGVuZXJzLmZuID09PSBmbiAmJlxuICAgICAgKCFvbmNlIHx8IGxpc3RlbmVycy5vbmNlKSAmJlxuICAgICAgKCFjb250ZXh0IHx8IGxpc3RlbmVycy5jb250ZXh0ID09PSBjb250ZXh0KVxuICAgICkge1xuICAgICAgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICAgIH1cbiAgfSBlbHNlIHtcbiAgICBmb3IgKHZhciBpID0gMCwgZXZlbnRzID0gW10sIGxlbmd0aCA9IGxpc3RlbmVycy5sZW5ndGg7IGkgPCBsZW5ndGg7IGkrKykge1xuICAgICAgaWYgKFxuICAgICAgICBsaXN0ZW5lcnNbaV0uZm4gIT09IGZuIHx8XG4gICAgICAgIChvbmNlICYmICFsaXN0ZW5lcnNbaV0ub25jZSkgfHxcbiAgICAgICAgKGNvbnRleHQgJiYgbGlzdGVuZXJzW2ldLmNvbnRleHQgIT09IGNvbnRleHQpXG4gICAgICApIHtcbiAgICAgICAgZXZlbnRzLnB1c2gobGlzdGVuZXJzW2ldKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvL1xuICAgIC8vIFJlc2V0IHRoZSBhcnJheSwgb3IgcmVtb3ZlIGl0IGNvbXBsZXRlbHkgaWYgd2UgaGF2ZSBubyBtb3JlIGxpc3RlbmVycy5cbiAgICAvL1xuICAgIGlmIChldmVudHMubGVuZ3RoKSB0aGlzLl9ldmVudHNbZXZ0XSA9IGV2ZW50cy5sZW5ndGggPT09IDEgPyBldmVudHNbMF0gOiBldmVudHM7XG4gICAgZWxzZSBjbGVhckV2ZW50KHRoaXMsIGV2dCk7XG4gIH1cblxuICByZXR1cm4gdGhpcztcbn07XG5cbi8qKlxuICogUmVtb3ZlIGFsbCBsaXN0ZW5lcnMsIG9yIHRob3NlIG9mIHRoZSBzcGVjaWZpZWQgZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IFtldmVudF0gVGhlIGV2ZW50IG5hbWUuXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfSBgdGhpc2AuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUucmVtb3ZlQWxsTGlzdGVuZXJzID0gZnVuY3Rpb24gcmVtb3ZlQWxsTGlzdGVuZXJzKGV2ZW50KSB7XG4gIHZhciBldnQ7XG5cbiAgaWYgKGV2ZW50KSB7XG4gICAgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcbiAgICBpZiAodGhpcy5fZXZlbnRzW2V2dF0pIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgfSBlbHNlIHtcbiAgICB0aGlzLl9ldmVudHMgPSBuZXcgRXZlbnRzKCk7XG4gICAgdGhpcy5fZXZlbnRzQ291bnQgPSAwO1xuICB9XG5cbiAgcmV0dXJuIHRoaXM7XG59O1xuXG4vL1xuLy8gQWxpYXMgbWV0aG9kcyBuYW1lcyBiZWNhdXNlIHBlb3BsZSByb2xsIGxpa2UgdGhhdC5cbi8vXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLm9mZiA9IEV2ZW50RW1pdHRlci5wcm90b3R5cGUucmVtb3ZlTGlzdGVuZXI7XG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmFkZExpc3RlbmVyID0gRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vbjtcblxuLy9cbi8vIEV4cG9zZSB0aGUgcHJlZml4LlxuLy9cbkV2ZW50RW1pdHRlci5wcmVmaXhlZCA9IHByZWZpeDtcblxuLy9cbi8vIEFsbG93IGBFdmVudEVtaXR0ZXJgIHRvIGJlIGltcG9ydGVkIGFzIG1vZHVsZSBuYW1lc3BhY2UuXG4vL1xuRXZlbnRFbWl0dGVyLkV2ZW50RW1pdHRlciA9IEV2ZW50RW1pdHRlcjtcblxuLy9cbi8vIEV4cG9zZSB0aGUgbW9kdWxlLlxuLy9cbmlmICgndW5kZWZpbmVkJyAhPT0gdHlwZW9mIG1vZHVsZSkge1xuICBtb2R1bGUuZXhwb3J0cyA9IEV2ZW50RW1pdHRlcjtcbn1cbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgR3JpZEF1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBIdWRDb250cm9sbGVyIH0gZnJvbSAnLi9odWQnO1xuaW1wb3J0IHsgR3JpZFNpbXVsYXRpb24gfSBmcm9tICcuL3NpbSc7XG5pbXBvcnQgeyBHcmlkU2NlbmUgfSBmcm9tICcuL3NjZW5lcy9HcmlkU2NlbmUnO1xuaW1wb3J0IHR5cGUgeyBTYXZlRGF0YSwgU3dpdGNoU3RhdGUgfSBmcm9tICcuL3R5cGVzJztcblxuYXN5bmMgZnVuY3Rpb24gYm9vdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRvY3VtZW50LmZvbnRzPy5yZWFkeSkge1xuICAgIGF3YWl0IGRvY3VtZW50LmZvbnRzLnJlYWR5O1xuICB9XG5cbiAgY29uc3QgYXVkaW8gPSBuZXcgR3JpZEF1ZGlvKCk7XG4gIHZvaWQgYXVkaW8uaW5pdCgpO1xuXG4gIGNvbnN0IHNpbSA9IG5ldyBHcmlkU2ltdWxhdGlvbigpO1xuXG4gIGxldCBzYXZlRGF0YTogU2F2ZURhdGEgPSBhd2FpdCBsb2FkU3RhdGU8U2F2ZURhdGE+KCdncmlkcHVsc2UyNF9yZWNvcmRzJywge1xuICAgIGJlc3RTY29yZTogMCxcbiAgICBoaWdoZXN0RGF5OiAxLFxuICB9KTtcblxuICAvLyBXaXJlIGF1ZGlvICYgcGVyc2lzdGVuY2UgZXZlbnRzIGZyb20gc2ltdWxhdGlvblxuICBzaW0ub24oJ3N3aXRjaENoYW5nZWQnLCAoX25hbWUsIGFjdGl2ZSkgPT4ge1xuICAgIGF1ZGlvLnBsYXkoYWN0aXZlID8gJ3N3aXRjaF9vbicgOiAnc3dpdGNoX29mZicpO1xuICB9KTtcbiAgc2ltLm9uKCdzdG9yYWdlTW9kZUNoYW5nZWQnLCAoKSA9PiB7XG4gICAgYXVkaW8ucGxheSgnc3RvcmFnZV9tb2RlJyk7XG4gIH0pO1xuICBzaW0ub24oJ3N0b3JtU3RhcnQnLCAoKSA9PiB7XG4gICAgYXVkaW8ucGxheSgnc3Rvcm1fYWxlcnQnKTtcbiAgfSk7XG4gIHNpbS5vbignd2FybmluZ1B1bHNlJywgKCkgPT4ge1xuICAgIGF1ZGlvLnBsYXkoJ3dhcm5pbmcnLCB7IG1pbkdhcE1zOiAxODAwIH0pO1xuICB9KTtcbiAgc2ltLm9uKCd1cGdyYWRlQm91Z2h0JywgKCkgPT4ge1xuICAgIGF1ZGlvLnBsYXkoJ3VwZ3JhZGUnKTtcbiAgfSk7XG4gIHNpbS5vbigndmljdG9yeScsIChzbmFwKSA9PiB7XG4gICAgYXVkaW8ucGxheSgndmljdG9yeScpO1xuICAgIGNvbnN0IHVwZGF0ZWQ6IFNhdmVEYXRhID0ge1xuICAgICAgYmVzdFNjb3JlOiBNYXRoLm1heChzYXZlRGF0YS5iZXN0U2NvcmUsIHNuYXAuc2NvcmUpLFxuICAgICAgaGlnaGVzdERheTogTWF0aC5tYXgoc2F2ZURhdGEuaGlnaGVzdERheSwgc25hcC5kYXkgKyAxKSxcbiAgICB9O1xuICAgIHNhdmVEYXRhID0gdXBkYXRlZDtcbiAgICB2b2lkIHNhdmVTdGF0ZSgnZ3JpZHB1bHNlMjRfcmVjb3JkcycsIHVwZGF0ZWQpO1xuICB9KTtcbiAgc2ltLm9uKCdnYW1lb3ZlcicsICgpID0+IHtcbiAgICBhdWRpby5wbGF5KCdibGFja291dCcpO1xuICB9KTtcblxuICBjb25zdCBzdGFydERheSA9IChkYXk6IG51bWJlcikgPT4ge1xuICAgIHNpbS5zdGFydERheShkYXkpO1xuICAgIGh1ZC51cGRhdGUoc2ltLmdldFNuYXBzaG90KCkpO1xuICAgIHN5bmNXaW5kb3dHYW1lKCk7XG4gIH07XG5cbiAgY29uc3QgaHVkID0gbmV3IEh1ZENvbnRyb2xsZXIoc2ltLCBhdWRpbywgc3RhcnREYXkpO1xuXG4gIGNvbnN0IHN5bmNXaW5kb3dHYW1lID0gKCkgPT4ge1xuICAgIGNvbnN0IHNuYXAgPSBzaW0uZ2V0U25hcHNob3QoKTtcbiAgICBpZiAoIXdpbmRvdy5nYW1lKSByZXR1cm47XG4gICAgd2luZG93LmdhbWUuc3RhdGUgPSB7XG4gICAgICBzY3JlZW46IHNuYXAuc2NyZWVuLFxuICAgICAgc2NvcmU6IHNuYXAuc2NvcmUsXG4gICAgICBsaXZlczogc25hcC5zY3JlZW4gPT09ICdnYW1lb3ZlcicgPyAwIDogMSxcbiAgICAgIGRheTogc25hcC5kYXksXG4gICAgICBob3VyOiBOdW1iZXIoc25hcC5ob3VyLnRvRml4ZWQoMikpLFxuICAgICAgc3RvcmVkS3doOiBNYXRoLnJvdW5kKHNuYXAuc3RvcmVkS3doKSxcbiAgICAgIGhvc3BpdGFsU3RhYmlsaXR5OiBNYXRoLnJvdW5kKHNuYXAuaG9zcGl0YWxTdGFiaWxpdHkpLFxuICAgICAgY3VydGFpbGVkS3doOiBNYXRoLnJvdW5kKHNuYXAuY3VydGFpbGVkS3doKSxcbiAgICAgIHRvdGFsU3VwcGx5S3c6IE1hdGgucm91bmQoc25hcC50b3RhbFN1cHBseUt3KSxcbiAgICAgIHRvdGFsRGVtYW5kS3c6IE1hdGgucm91bmQoc25hcC50b3RhbERlbWFuZEt3KSxcbiAgICAgIHBsYXllcjogeyB4OiAwLjUsIHk6IDAuNDQgfSxcbiAgICAgIHN3aXRjaGVzOiB7IC4uLnNuYXAuc3dpdGNoZXMgfSxcbiAgICAgIHVwZ3JhZGVzOiB7IC4uLnNuYXAudXBncmFkZXMgfSxcbiAgICB9O1xuICB9O1xuXG4gIHdpbmRvdy5nYW1lID0ge1xuICAgIHN0YXRlOiB7XG4gICAgICBzY3JlZW46ICd0aXRsZScsXG4gICAgICBzY29yZTogMCxcbiAgICAgIGxpdmVzOiAxLFxuICAgICAgZGF5OiAxLFxuICAgICAgaG91cjogMCxcbiAgICAgIHN0b3JlZEt3aDogMjYwLFxuICAgICAgaG9zcGl0YWxTdGFiaWxpdHk6IDEwMCxcbiAgICAgIGN1cnRhaWxlZEt3aDogMCxcbiAgICAgIHRvdGFsU3VwcGx5S3c6IDAsXG4gICAgICB0b3RhbERlbWFuZEt3OiAwLFxuICAgICAgcGxheWVyOiB7IHg6IDAuNSwgeTogMC40NCB9LFxuICAgICAgc3dpdGNoZXM6IHsgLi4uc2ltLmdldFNuYXBzaG90KCkuc3dpdGNoZXMgfSxcbiAgICAgIHVwZ3JhZGVzOiB7IC4uLnNpbS5nZXRTbmFwc2hvdCgpLnVwZ3JhZGVzIH0sXG4gICAgfSxcbiAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGguY2VpbChzZWNvbmRzIC8gMC4xKSk7XG4gICAgICBjb25zdCBkdCA9IHNlY29uZHMgLyBzdGVwcztcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICBzaW0uc3RlcChkdCwgdHJ1ZSk7XG4gICAgICB9XG4gICAgICBodWQudXBkYXRlKHNpbS5nZXRTbmFwc2hvdCgpKTtcbiAgICAgIHN5bmNXaW5kb3dHYW1lKCk7XG4gICAgfSxcbiAgICBwYXVzZSgpIHtcbiAgICAgIHNpbS5zZXRTcGVlZCgwKTtcbiAgICAgIHN5bmNXaW5kb3dHYW1lKCk7XG4gICAgfSxcbiAgICByZXN1bWUoKSB7XG4gICAgICBzaW0uc2V0U3BlZWQoMSk7XG4gICAgICBzeW5jV2luZG93R2FtZSgpO1xuICAgIH0sXG4gICAgc3RhcnRHYW1lKCkge1xuICAgICAgc3RhcnREYXkoMSk7XG4gICAgfSxcbiAgICB0b2dnbGVTd2l0Y2gobmFtZToga2V5b2YgU3dpdGNoU3RhdGUpIHtcbiAgICAgIHNpbS50b2dnbGVTd2l0Y2gobmFtZSk7XG4gICAgICBodWQudXBkYXRlKHNpbS5nZXRTbmFwc2hvdCgpKTtcbiAgICAgIHN5bmNXaW5kb3dHYW1lKCk7XG4gICAgfSxcbiAgICBidXlVcGdyYWRlKG5hbWU6ICdhaScgfCAnaW52ZXJ0ZXInIHwgJ2NhcGJhbmsnKSB7XG4gICAgICBzaW0uYnV5T3JUb2dnbGVVcGdyYWRlKG5hbWUpO1xuICAgICAgaHVkLnVwZGF0ZShzaW0uZ2V0U25hcHNob3QoKSk7XG4gICAgICBzeW5jV2luZG93R2FtZSgpO1xuICAgIH0sXG4gIH07XG5cbiAgY29uc3QgZ2FtZSA9IG5ldyBQaGFzZXIuR2FtZSh7XG4gICAgdHlwZTogUGhhc2VyLkFVVE8sXG4gICAgcGFyZW50OiAnZ2FtZS1jb250YWluZXInLFxuICAgIGJhY2tncm91bmRDb2xvcjogJyMwNzBkMTknLFxuICAgIHNjYWxlOiB7XG4gICAgICBtb2RlOiBQaGFzZXIuU2NhbGUuUkVTSVpFLFxuICAgICAgd2lkdGg6IHdpbmRvdy5pbm5lcldpZHRoLFxuICAgICAgaGVpZ2h0OiB3aW5kb3cuaW5uZXJIZWlnaHQsXG4gICAgfSxcbiAgICByZW5kZXI6IHtcbiAgICAgIGFudGlhbGlhczogdHJ1ZSxcbiAgICAgIG1pcG1hcEZpbHRlcjogJ0xJTkVBUl9NSVBNQVBfTElORUFSJyxcbiAgICB9LFxuICAgIHNjZW5lOiBbXSxcbiAgfSk7XG5cbiAgLy8gSGFuZGxlIFdlYkdMIGNvbnRleHQgbG9zcyBncmFjZWZ1bGx5XG4gIGdhbWUuY2FudmFzPy5hZGRFdmVudExpc3RlbmVyKCd3ZWJnbGNvbnRleHRsb3N0JywgKGV2KSA9PiB7XG4gICAgZXYucHJldmVudERlZmF1bHQoKTtcbiAgfSk7XG5cbiAgZ2FtZS5zY2VuZS5hZGQoJ0dyaWRTY2VuZScsIEdyaWRTY2VuZSwgdHJ1ZSwge1xuICAgIHNpbSxcbiAgICBhdWRpbyxcbiAgICBvbkZyYW1lVXBkYXRlOiAoc25hcDogUmV0dXJuVHlwZTxHcmlkU2ltdWxhdGlvblsnZ2V0U25hcHNob3QnXT4pID0+IHtcbiAgICAgIGh1ZC51cGRhdGUoc25hcCk7XG4gICAgICBzeW5jV2luZG93R2FtZSgpO1xuICAgIH0sXG4gIH0pO1xuXG4gIC8vIEtleWJvYXJkIHNob3J0Y3V0cyBmb3IgZGVza3RvcCBkaXNwYXRjaGVycyAoU3BhY2UgPSBQYXVzZS9SZXN1bWUsIDEvMiA9IFNwZWVkLCBCID0gQmFja3VwLCBTID0gU3RvcmFnZSBDeWNsZSlcbiAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgIGNvbnN0IHNuYXAgPSBzaW0uZ2V0U25hcHNob3QoKTtcbiAgICBpZiAoc25hcC5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGlmIChlLmNvZGUgPT09ICdTcGFjZScpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHNpbS5zZXRTcGVlZChzbmFwLnNwZWVkID09PSAwID8gMSA6IDApO1xuICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICcxJykge1xuICAgICAgc2ltLnNldFNwZWVkKDEpO1xuICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICcyJykge1xuICAgICAgc2ltLnNldFNwZWVkKDIpO1xuICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdiJyB8fCBlLmtleSA9PT0gJ0InKSB7XG4gICAgICBzaW0udG9nZ2xlU3dpdGNoKCdiYWNrdXBUb0dyaWQnKTtcbiAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAncycgfHwgZS5rZXkgPT09ICdTJykge1xuICAgICAgc2ltLnRvZ2dsZVN3aXRjaCgnc3RvcmFnZU1vZGUnKTtcbiAgICB9XG4gIH0pO1xuXG4gIGh1ZC51cGRhdGUoc2ltLmdldFNuYXBzaG90KCkpO1xuICBzeW5jV2luZG93R2FtZSgpO1xufVxuXG52b2lkIGJvb3QoKTtcbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmV4cG9ydCB0eXBlIFNmeEtleSA9XG4gIHwgJ3N3aXRjaF9vbidcbiAgfCAnc3dpdGNoX29mZidcbiAgfCAnc3RvcmFnZV9tb2RlJ1xuICB8ICdzdG9ybV9hbGVydCdcbiAgfCAnd2FybmluZydcbiAgfCAndXBncmFkZSdcbiAgfCAndmljdG9yeSdcbiAgfCAnYmxhY2tvdXQnO1xuXG5leHBvcnQgY2xhc3MgR3JpZEF1ZGlvIHtcbiAgcHJpdmF0ZSByZWFkb25seSBtYW5hZ2VyOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubWFuYWdlciA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4zNCxcbiAgICAgIHNmeFZvbHVtZTogMC43LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdncmlkcHVsc2UyNF9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDcwLFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgaW5pdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IHRoaXMubWFuYWdlci5sb2FkKHtcbiAgICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL2JnbV9jb250cm9sX3Jvb20ubXAzJyxcbiAgICAgICAgc3dpdGNoX29uOiAnYXNzZXRzL2F1ZGlvL3NmeF9zd2l0Y2hfb24ud2F2JyxcbiAgICAgICAgc3dpdGNoX29mZjogJ2Fzc2V0cy9hdWRpby9zZnhfc3dpdGNoX29mZi53YXYnLFxuICAgICAgICBzdG9yYWdlX21vZGU6ICdhc3NldHMvYXVkaW8vc2Z4X3N0b3JhZ2VfbW9kZS53YXYnLFxuICAgICAgICBzdG9ybV9hbGVydDogJ2Fzc2V0cy9hdWRpby9zZnhfc3Rvcm1fYWxlcnQud2F2JyxcbiAgICAgICAgd2FybmluZzogJ2Fzc2V0cy9hdWRpby9zZnhfd2FybmluZy53YXYnLFxuICAgICAgICB1cGdyYWRlOiAnYXNzZXRzL2F1ZGlvL3NmeF91cGdyYWRlLndhdicsXG4gICAgICAgIHZpY3Rvcnk6ICdhc3NldHMvYXVkaW8vc2Z4X3ZpY3Rvcnkud2F2JyxcbiAgICAgICAgYmxhY2tvdXQ6ICdhc3NldHMvYXVkaW8vc2Z4X2JsYWNrb3V0LndhdicsXG4gICAgICB9KTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIE5vbi1mYXRhbCBpbiBoZWFkbGVzcyBvciByZXN0cmljdGVkIGF1ZGlvIGVudmlyb25tZW50c1xuICAgIH1cbiAgfVxuXG4gIHVubG9ja0FuZFBsYXlCZ20oKTogdm9pZCB7XG4gICAgdGhpcy5tYW5hZ2VyLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5tYW5hZ2VyLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjM0LCBmYWRlTXM6IDYwMCB9KTtcbiAgICB9XG4gIH1cblxuICBwbGF5KGtleTogU2Z4S2V5LCBvcHRzPzogeyB2b2x1bWU/OiBudW1iZXI7IHJhdGU/OiBudW1iZXI7IG1pbkdhcE1zPzogbnVtYmVyIH0pOiB2b2lkIHtcbiAgICB0aGlzLm1hbmFnZXIucGxheVNmeChrZXksIG9wdHMpO1xuICB9XG5cbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICB0aGlzLm1hbmFnZXIudG9nZ2xlTXV0ZSgpO1xuICAgIHJldHVybiB0aGlzLm1hbmFnZXIuaXNNdXRlZCgpO1xuICB9XG5cbiAgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgR3JpZEF1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgdHlwZSB7IEdyaWRTaW11bGF0aW9uIH0gZnJvbSAnLi9zaW0nO1xuaW1wb3J0IHR5cGUgeyBTaW1TbmFwc2hvdCB9IGZyb20gJy4vdHlwZXMnO1xuXG5mdW5jdGlvbiBmb3JtYXRDbG9jayhob3VyOiBudW1iZXIpOiBzdHJpbmcge1xuICBjb25zdCB0b3RhbE1pbnMgPSBNYXRoLmZsb29yKCgoaG91ciAlIDI0KSArIDI0KSAlIDI0ICogNjApO1xuICBjb25zdCBoaCA9IE1hdGguZmxvb3IodG90YWxNaW5zIC8gNjApO1xuICBjb25zdCBtbSA9IHRvdGFsTWlucyAlIDYwO1xuICByZXR1cm4gYCR7U3RyaW5nKGhoKS5wYWRTdGFydCgyLCAnMCcpfToke1N0cmluZyhtbSkucGFkU3RhcnQoMiwgJzAnKX1gO1xufVxuXG5leHBvcnQgY2xhc3MgSHVkQ29udHJvbGxlciB7XG4gIHByaXZhdGUgcmVhZG9ubHkgaHVkTGF5ZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWxheWVyJykhO1xuICBwcml2YXRlIHJlYWRvbmx5IHRpdGxlT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1vdmVybGF5JykhO1xuICBwcml2YXRlIHJlYWRvbmx5IHN1bW1hcnlPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktb3ZlcmxheScpITtcblxuICBwcml2YXRlIHJlYWRvbmx5IGVsRGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1kYXknKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgZWxDbG9jayA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtY2xvY2snKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgYnRuUGF1c2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBhdXNlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVhZG9ubHkgYnRuMXggPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLTF4JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVhZG9ubHkgYnRuMnggPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLTJ4JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVhZG9ubHkgYnRuTXV0ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgcmVhZG9ubHkga3BpU3VwcGx5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS1zdXBwbHknKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkga3BpRGVtYW5kID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS1kZW1hbmQnKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkga3BpTmV0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS1uZXQnKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkga3BpQ3VydGFpbGVkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS1jdXJ0YWlsZWQnKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgYWxlcnRCYW5uZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYWxlcnQtYmFubmVyJykhO1xuXG4gIHByaXZhdGUgcmVhZG9ubHkgaHVkSG9zcFBjdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtaG9zcC1wY3QnKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgYmFySG9zcGl0YWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYmFyLWhvc3BpdGFsJykhO1xuICBwcml2YXRlIHJlYWRvbmx5IGh1ZFN0b3JhZ2VLd2ggPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXN0b3JhZ2Uta3doJykhO1xuICBwcml2YXRlIHJlYWRvbmx5IGJhclN0b3JhZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYmFyLXN0b3JhZ2UnKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgaHVkR3AgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWdwJykhO1xuICBwcml2YXRlIHJlYWRvbmx5IGh1ZEhpbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWhpbnQnKSE7XG5cbiAgcHJpdmF0ZSByZWFkb25seSBidG5BaSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tYWktYXNzaXN0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVhZG9ubHkgYnRuSW52ZXJ0ZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWludmVydGVyJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVhZG9ubHkgYnRuQ2FwQmFuayA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tY2FwYmFuaycpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgcmVhZG9ubHkgYnRuU3RhcnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVhZG9ubHkgYnRuTmV4dERheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbmV4dC1kYXknKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByZWFkb25seSBidG5SZXBsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJlcGxheScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgcmVhZG9ubHkgc3VtRXllYnJvdyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tZXllYnJvdycpITtcbiAgcHJpdmF0ZSByZWFkb25seSBzdW1UaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tdGl0bGUnKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgc3VtR3JhZGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLWdyYWRlJykhO1xuICBwcml2YXRlIHJlYWRvbmx5IHN1bVN0YWJpbGl0eSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tc3RhYmlsaXR5JykhO1xuICBwcml2YXRlIHJlYWRvbmx5IHN1bUVmZmljaWVuY3kgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLWVmZmljaWVuY3knKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgc3VtQ3VydGFpbGVkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bS1jdXJ0YWlsZWQnKSE7XG4gIHByaXZhdGUgcmVhZG9ubHkgc3VtQmFja3VwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bS1iYWNrdXAnKSE7XG5cbiAgcHJpdmF0ZSByZWFkb25seSBjdXJ2ZUNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjdXJ2ZS1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSByZWFkb25seSBjdXJ2ZUN0eCA9IHRoaXMuY3VydmVDYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcblxuICBwcml2YXRlIGxhc3RTY3JlZW46IFNpbVNuYXBzaG90WydzY3JlZW4nXSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGxhc3RDdXJ2ZURheSA9IC0xO1xuICBwcml2YXRlIGNhY2hlZEN1cnZlUG9pbnRzOiB7XG4gICAgc29sYXI6IG51bWJlcltdO1xuICAgIHdpbmQ6IG51bWJlcltdO1xuICAgIGxvYWQ6IG51bWJlcltdO1xuICB9IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoXG4gICAgcHJpdmF0ZSByZWFkb25seSBzaW06IEdyaWRTaW11bGF0aW9uLFxuICAgIHByaXZhdGUgcmVhZG9ubHkgYXVkaW86IEdyaWRBdWRpbyxcbiAgICBwcml2YXRlIHJlYWRvbmx5IG9uU3RhcnREYXk6IChkYXk6IG51bWJlcikgPT4gdm9pZCxcbiAgKSB7XG4gICAgdGhpcy5iaW5kQ29udHJvbHMoKTtcbiAgICB0aGlzLnVwZGF0ZU11dGVMYWJlbCgpO1xuICAgIGlmICh3aW5kb3cubWF0Y2hNZWRpYSgnKHBvaW50ZXI6IGNvYXJzZSknKS5tYXRjaGVzKSB7XG4gICAgICB0aGlzLmh1ZEhpbnQudGV4dENvbnRlbnQgPSAnVGFwIHBpcGUgc3dpdGNoZXMgb3Igc3RvcmFnZSB0byByb3V0ZSBrVyAmIHN0b3JlIGtXaCc7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBiaW5kQ29udHJvbHMoKTogdm9pZCB7XG4gICAgdGhpcy5idG5TdGFydC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kUGxheUJnbSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5KCdzd2l0Y2hfb24nKTtcbiAgICAgIHRoaXMub25TdGFydERheSgxKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuTmV4dERheS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kUGxheUJnbSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5KCdzd2l0Y2hfb24nKTtcbiAgICAgIGNvbnN0IG5leHREYXkgPSB0aGlzLnNpbS5nZXRTbmFwc2hvdCgpLmRheSArIDE7XG4gICAgICB0aGlzLm9uU3RhcnREYXkobmV4dERheSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0blJlcGxheS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kUGxheUJnbSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5KCdzd2l0Y2hfb24nKTtcbiAgICAgIHRoaXMub25TdGFydERheSh0aGlzLnNpbS5nZXRTbmFwc2hvdCgpLmRheSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0blBhdXNlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRQbGF5QmdtKCk7XG4gICAgICB0aGlzLnNpbS5zZXRTcGVlZCgwKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheSgnc3dpdGNoX29mZicpO1xuICAgIH0pO1xuICAgIHRoaXMuYnRuMXguYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFBsYXlCZ20oKTtcbiAgICAgIHRoaXMuc2ltLnNldFNwZWVkKDEpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5KCdzd2l0Y2hfb24nKTtcbiAgICB9KTtcbiAgICB0aGlzLmJ0bjJ4LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRQbGF5QmdtKCk7XG4gICAgICB0aGlzLnNpbS5zZXRTcGVlZCgyKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheSgnc3dpdGNoX29uJyk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0bk11dGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFBsYXlCZ20oKTtcbiAgICAgIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgdGhpcy51cGRhdGVNdXRlTGFiZWwoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuQWkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFBsYXlCZ20oKTtcbiAgICAgIHRoaXMuc2ltLmJ1eU9yVG9nZ2xlVXBncmFkZSgnYWknKTtcbiAgICB9KTtcbiAgICB0aGlzLmJ0bkludmVydGVyLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRQbGF5QmdtKCk7XG4gICAgICB0aGlzLnNpbS5idXlPclRvZ2dsZVVwZ3JhZGUoJ2ludmVydGVyJyk7XG4gICAgfSk7XG4gICAgdGhpcy5idG5DYXBCYW5rLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRQbGF5QmdtKCk7XG4gICAgICB0aGlzLnNpbS5idXlPclRvZ2dsZVVwZ3JhZGUoJ2NhcGJhbmsnKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTXV0ZUxhYmVsKCk6IHZvaWQge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby5pc011dGVkKCk7XG4gICAgdGhpcy5idG5NdXRlLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnTVVURUQnIDogJ0FVRElPJztcbiAgICB0aGlzLmJ0bk11dGUuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgIW11dGVkKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVidWlsZEN1cnZlQ2FjaGUoZGF5OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmxhc3RDdXJ2ZURheSA9IGRheTtcbiAgICBjb25zdCBzdGVwcyA9IDcyO1xuICAgIGNvbnN0IHNvbGFyOiBudW1iZXJbXSA9IFtdO1xuICAgIGNvbnN0IHdpbmQ6IG51bWJlcltdID0gW107XG4gICAgY29uc3QgbG9hZDogbnVtYmVyW10gPSBbXTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8PSBzdGVwczsgaSsrKSB7XG4gICAgICBjb25zdCBoID0gKGkgLyBzdGVwcykgKiAyNDtcbiAgICAgIGNvbnN0IHNhbXBsZSA9IHRoaXMuc2ltLnNhbXBsZUN1cnZlcyhoLCBkYXkpO1xuICAgICAgc29sYXIucHVzaChzYW1wbGUuc29sYXJLdyk7XG4gICAgICB3aW5kLnB1c2goc2FtcGxlLndpbmRLdyk7XG4gICAgICBsb2FkLnB1c2goc2FtcGxlLmhvc3BpdGFsS3cgKyBzYW1wbGUuY2l0eUt3KTtcbiAgICB9XG4gICAgdGhpcy5jYWNoZWRDdXJ2ZVBvaW50cyA9IHsgc29sYXIsIHdpbmQsIGxvYWQgfTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0N1cnZlKHNuYXA6IFNpbVNuYXBzaG90KTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdXJ2ZUN0eDtcbiAgICBpZiAoIWN0eCkgcmV0dXJuO1xuICAgIGlmICh0aGlzLmxhc3RDdXJ2ZURheSAhPT0gc25hcC5kYXkgfHwgIXRoaXMuY2FjaGVkQ3VydmVQb2ludHMpIHtcbiAgICAgIHRoaXMucmVidWlsZEN1cnZlQ2FjaGUoc25hcC5kYXkpO1xuICAgIH1cbiAgICBjb25zdCBwdHMgPSB0aGlzLmNhY2hlZEN1cnZlUG9pbnRzITtcbiAgICBjb25zdCB3ID0gdGhpcy5jdXJ2ZUNhbnZhcy53aWR0aDtcbiAgICBjb25zdCBoID0gdGhpcy5jdXJ2ZUNhbnZhcy5oZWlnaHQ7XG4gICAgY3R4LmNsZWFyUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIC8vIFN1YnRsZSB0aW1lIGdyaWQgKDZoIGludGVydmFscylcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjE0KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgZm9yIChsZXQgcSA9IDE7IHEgPCA0OyBxKyspIHtcbiAgICAgIGNvbnN0IHggPSAocSAvIDQpICogdztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oeCwgMCk7XG4gICAgICBjdHgubGluZVRvKHgsIGgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIENsb3VkIGV2ZW50IHNoYWRlZCBiYW5kc1xuICAgIGZvciAoY29uc3QgZXYgb2Ygc25hcC5jbG91ZEV2ZW50cykge1xuICAgICAgY29uc3QgeDAgPSAoZXYuc3RhcnRIb3VyIC8gMjQpICogdztcbiAgICAgIGNvbnN0IHgxID0gKGV2LmVuZEhvdXIgLyAyNCkgKiB3O1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDI1MSwgMTkxLCAzNiwgMC4xNCknO1xuICAgICAgY3R4LmZpbGxSZWN0KHgwLCAwLCBNYXRoLm1heCg0LCB4MSAtIHgwKSwgaCk7XG4gICAgfVxuXG4gICAgY29uc3QgbWF4S3cgPSA1MjA7XG4gICAgY29uc3QgZHJhd0xpbmUgPSAoYXJyOiBudW1iZXJbXSwgY29sb3I6IHN0cmluZywgd2lkdGg6IG51bWJlcikgPT4ge1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gY29sb3I7XG4gICAgICBjdHgubGluZVdpZHRoID0gd2lkdGg7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGFyci5sZW5ndGg7IGkrKykge1xuICAgICAgICBjb25zdCB4ID0gKGkgLyAoYXJyLmxlbmd0aCAtIDEpKSAqIHc7XG4gICAgICAgIGNvbnN0IHkgPSBoIC0gMyAtIE1hdGgubWluKDEsIGFycltpXSAvIG1heEt3KSAqIChoIC0gNik7XG4gICAgICAgIGlmIChpID09PSAwKSBjdHgubW92ZVRvKHgsIHkpO1xuICAgICAgICBlbHNlIGN0eC5saW5lVG8oeCwgeSk7XG4gICAgICB9XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfTtcblxuICAgIGRyYXdMaW5lKHB0cy5zb2xhciwgJyNmYmJmMjQnLCAxLjgpO1xuICAgIGRyYXdMaW5lKHB0cy53aW5kLCAnIzIyZDNlZScsIDEuNik7XG4gICAgZHJhd0xpbmUocHRzLmxvYWQsICcjZjQzZjVlJywgMi4wKTtcblxuICAgIC8vIFBsYXloZWFkXG4gICAgY29uc3QgcHggPSAoc25hcC5lbGFwc2VkSG91cnMgLyAyNCkgKiB3O1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmZmZmZmJztcbiAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHB4LCAwKTtcbiAgICBjdHgubGluZVRvKHB4LCBoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gIH1cblxuICB1cGRhdGUoc25hcDogU2ltU25hcHNob3QpOiB2b2lkIHtcbiAgICAvLyBTY3JlZW4gdHJhbnNpdGlvbnNcbiAgICBpZiAoc25hcC5zY3JlZW4gIT09IHRoaXMubGFzdFNjcmVlbikge1xuICAgICAgdGhpcy5sYXN0U2NyZWVuID0gc25hcC5zY3JlZW47XG4gICAgICB0aGlzLnRpdGxlT3ZlcmxheS5jbGFzc0xpc3QudG9nZ2xlKCdodWQtaGlkZGVuJywgc25hcC5zY3JlZW4gIT09ICd0aXRsZScpO1xuICAgICAgdGhpcy5odWRMYXllci5jbGFzc0xpc3QudG9nZ2xlKCdodWQtaGlkZGVuJywgc25hcC5zY3JlZW4gIT09ICdwbGF5aW5nJyk7XG4gICAgICB0aGlzLnN1bW1hcnlPdmVybGF5LmNsYXNzTGlzdC50b2dnbGUoXG4gICAgICAgICdodWQtaGlkZGVuJyxcbiAgICAgICAgc25hcC5zY3JlZW4gIT09ICd2aWN0b3J5JyAmJiBzbmFwLnNjcmVlbiAhPT0gJ2dhbWVvdmVyJyxcbiAgICAgICk7XG4gICAgICBpZiAoc25hcC5zY3JlZW4gPT09ICd2aWN0b3J5JyB8fCBzbmFwLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJykge1xuICAgICAgICB0aGlzLnBvcHVsYXRlU3VtbWFyeShzbmFwKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAoc25hcC5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuXG4gICAgdGhpcy5lbERheS50ZXh0Q29udGVudCA9IGBEQVkgJHtzbmFwLmRheX1gO1xuICAgIHRoaXMuZWxDbG9jay50ZXh0Q29udGVudCA9IGZvcm1hdENsb2NrKHNuYXAuaG91cik7XG5cbiAgICB0aGlzLmJ0blBhdXNlLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHNuYXAuc3BlZWQgPT09IDApO1xuICAgIHRoaXMuYnRuMXguY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgc25hcC5zcGVlZCA9PT0gMSk7XG4gICAgdGhpcy5idG4yeC5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBzbmFwLnNwZWVkID09PSAyKTtcblxuICAgIHRoaXMua3BpU3VwcGx5LnRleHRDb250ZW50ID0gYCR7TWF0aC5yb3VuZChzbmFwLnRvdGFsU3VwcGx5S3cpfSBrV2A7XG4gICAgdGhpcy5rcGlEZW1hbmQudGV4dENvbnRlbnQgPSBgJHtNYXRoLnJvdW5kKHNuYXAudG90YWxEZW1hbmRLdyl9IGtXYDtcbiAgICBjb25zdCBuZXRSb3VuZGVkID0gTWF0aC5yb3VuZChzbmFwLm5ldEJhbGFuY2VLdyk7XG4gICAgdGhpcy5rcGlOZXQudGV4dENvbnRlbnQgPSBgJHtuZXRSb3VuZGVkID49IDAgPyAnKycgOiAnJ30ke25ldFJvdW5kZWR9IGtXYDtcbiAgICB0aGlzLmtwaU5ldC5jbGFzc05hbWUgPSBga3BpLXZhbCAke25ldFJvdW5kZWQgPCAtMTIgPyAnZGVtYW5kJyA6IG5ldFJvdW5kZWQgPiA0MCA/ICdzb2xhcicgOiAnc3RvcmFnZSd9YDtcbiAgICB0aGlzLmtwaUN1cnRhaWxlZC50ZXh0Q29udGVudCA9IGAke01hdGgucm91bmQoc25hcC5jdXJ0YWlsZWRLd2gpfSBrV2hgO1xuXG4gICAgLy8gQWxlcnQgYmFubmVyXG4gICAgaWYgKHNuYXAuYWN0aXZlRXZlbnRUZXh0KSB7XG4gICAgICB0aGlzLmFsZXJ0QmFubmVyLnRleHRDb250ZW50ID0gc25hcC5hY3RpdmVFdmVudFRleHQ7XG4gICAgICB0aGlzLmFsZXJ0QmFubmVyLmNsYXNzTmFtZSA9IGB2aXNpYmxlICR7c25hcC5hY3RpdmVFdmVudFR5cGUgPT09ICdzdG9ybScgPyAnc3Rvcm0nIDogc25hcC5hY3RpdmVFdmVudFR5cGUgPT09ICdpbmZvJyA/ICdpbmZvJyA6ICcnfWA7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuYWxlcnRCYW5uZXIuY2xhc3NOYW1lID0gJyc7XG4gICAgfVxuXG4gICAgLy8gQm90dG9tIG1ldGVyc1xuICAgIGNvbnN0IGhvc3BQY3QgPSBNYXRoLnJvdW5kKHNuYXAuaG9zcGl0YWxTdGFiaWxpdHkpO1xuICAgIHRoaXMuaHVkSG9zcFBjdC50ZXh0Q29udGVudCA9IGAke2hvc3BQY3R9JWA7XG4gICAgdGhpcy5iYXJIb3NwaXRhbC5zdHlsZS53aWR0aCA9IGAke2hvc3BQY3R9JWA7XG5cbiAgICBjb25zdCBzdG9yUGN0ID0gTWF0aC5yb3VuZCgoc25hcC5zdG9yZWRLd2ggLyBzbmFwLnN0b3JhZ2VDYXBhY2l0eUt3aCkgKiAxMDApO1xuICAgIHRoaXMuaHVkU3RvcmFnZUt3aC50ZXh0Q29udGVudCA9IGAke01hdGgucm91bmQoc25hcC5zdG9yZWRLd2gpfSAvICR7c25hcC5zdG9yYWdlQ2FwYWNpdHlLd2h9YDtcbiAgICB0aGlzLmJhclN0b3JhZ2Uuc3R5bGUud2lkdGggPSBgJHtNYXRoLm1pbigxMDAsIHN0b3JQY3QpfSVgO1xuXG4gICAgLy8gVXBncmFkZXMgJiBHcmlkIFBvaW50c1xuICAgIGNvbnN0IGdwID0gTWF0aC5mbG9vcihzbmFwLmdyaWRQb2ludHMpO1xuICAgIHRoaXMuaHVkR3AudGV4dENvbnRlbnQgPSBgJHtncH0gR1BgO1xuXG4gICAgaWYgKHNuYXAudXBncmFkZXMuYWlVbmxvY2tlZCkge1xuICAgICAgdGhpcy5idG5BaS50ZXh0Q29udGVudCA9IHNuYXAudXBncmFkZXMuYWlFbmFibGVkID8gJ0dyaWQgQUk6IE9OJyA6ICdHcmlkIEFJOiBPRkYnO1xuICAgICAgdGhpcy5idG5BaS5kaXNhYmxlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5idG5BaS5jbGFzc0xpc3QudG9nZ2xlKCdlbWVyYWxkLWFjdGl2ZScsIHNuYXAudXBncmFkZXMuYWlFbmFibGVkKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5idG5BaS50ZXh0Q29udGVudCA9ICdHcmlkIEFJICgxMDAgR1ApJztcbiAgICAgIHRoaXMuYnRuQWkuZGlzYWJsZWQgPSBncCA8IDEwMDtcbiAgICAgIHRoaXMuYnRuQWkuY2xhc3NMaXN0LnJlbW92ZSgnZW1lcmFsZC1hY3RpdmUnKTtcbiAgICB9XG5cbiAgICBpZiAoc25hcC51cGdyYWRlcy5pbnZlcnRlclVubG9ja2VkKSB7XG4gICAgICB0aGlzLmJ0bkludmVydGVyLnRleHRDb250ZW50ID0gJ0ludmVydGVyIDk1JSc7XG4gICAgICB0aGlzLmJ0bkludmVydGVyLmRpc2FibGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMuYnRuSW52ZXJ0ZXIuY2xhc3NMaXN0LmFkZCgnZW1lcmFsZC1hY3RpdmUnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5idG5JbnZlcnRlci50ZXh0Q29udGVudCA9ICdJbnZlcnRlciA5NSUgKDgwIEdQKSc7XG4gICAgICB0aGlzLmJ0bkludmVydGVyLmRpc2FibGVkID0gZ3AgPCA4MDtcbiAgICAgIHRoaXMuYnRuSW52ZXJ0ZXIuY2xhc3NMaXN0LnJlbW92ZSgnZW1lcmFsZC1hY3RpdmUnKTtcbiAgICB9XG5cbiAgICBpZiAoc25hcC51cGdyYWRlcy5jYXBCYW5rVW5sb2NrZWQpIHtcbiAgICAgIHRoaXMuYnRuQ2FwQmFuay50ZXh0Q29udGVudCA9ICc4NTAga1doIEJhbmsnO1xuICAgICAgdGhpcy5idG5DYXBCYW5rLmRpc2FibGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMuYnRuQ2FwQmFuay5jbGFzc0xpc3QuYWRkKCdlbWVyYWxkLWFjdGl2ZScpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmJ0bkNhcEJhbmsudGV4dENvbnRlbnQgPSAnKzI1MCBrV2ggKDc1IEdQKSc7XG4gICAgICB0aGlzLmJ0bkNhcEJhbmsuZGlzYWJsZWQgPSBncCA8IDc1O1xuICAgICAgdGhpcy5idG5DYXBCYW5rLmNsYXNzTGlzdC5yZW1vdmUoJ2VtZXJhbGQtYWN0aXZlJyk7XG4gICAgfVxuXG4gICAgdGhpcy5kcmF3Q3VydmUoc25hcCk7XG4gIH1cblxuICBwcml2YXRlIHBvcHVsYXRlU3VtbWFyeShzbmFwOiBTaW1TbmFwc2hvdCk6IHZvaWQge1xuICAgIGNvbnN0IHdvbiA9IHNuYXAuc2NyZWVuID09PSAndmljdG9yeSc7XG4gICAgdGhpcy5zdW1FeWVicm93LnRleHRDb250ZW50ID0gd29uXG4gICAgICA/IGBEQVkgJHtzbmFwLmRheX0gXHUyMDE0IDI0LUhPVVIgQ1lDTEUgQ09NUExFVEVgXG4gICAgICA6IGBEQVkgJHtzbmFwLmRheX0gXHUyMDE0IENSSVRJQ0FMIEZBSUxVUkUgQVQgJHtmb3JtYXRDbG9jayhzbmFwLmhvdXIpfWA7XG4gICAgdGhpcy5zdW1UaXRsZS50ZXh0Q29udGVudCA9IHdvbiA/ICdHUklEIFNUQUJJTElaRUQnIDogJ0hPU1BJVEFMIEJMQUNLT1VUJztcblxuICAgIGxldCBncmFkZSA9ICdGJztcbiAgICBpZiAod29uKSB7XG4gICAgICBjb25zdCBjb21wb3NpdGUgPSBzbmFwLmdyaWRTdGFiaWxpdHkgKiAwLjU1ICsgc25hcC5yZW5ld2FibGVFZmZpY2llbmN5UGN0ICogMC40NTtcbiAgICAgIGlmIChjb21wb3NpdGUgPj0gOTMpIGdyYWRlID0gJ1MnO1xuICAgICAgZWxzZSBpZiAoY29tcG9zaXRlID49IDg0KSBncmFkZSA9ICdBJztcbiAgICAgIGVsc2UgaWYgKGNvbXBvc2l0ZSA+PSA3MikgZ3JhZGUgPSAnQic7XG4gICAgICBlbHNlIGdyYWRlID0gJ0MnO1xuICAgIH1cbiAgICB0aGlzLnN1bUdyYWRlLnRleHRDb250ZW50ID0gZ3JhZGU7XG4gICAgdGhpcy5zdW1HcmFkZS5jbGFzc0xpc3QudG9nZ2xlKCdmYWlsJywgIXdvbik7XG5cbiAgICB0aGlzLnN1bVN0YWJpbGl0eS50ZXh0Q29udGVudCA9IGAke3NuYXAuZ3JpZFN0YWJpbGl0eX0lYDtcbiAgICB0aGlzLnN1bUVmZmljaWVuY3kudGV4dENvbnRlbnQgPSBgJHtzbmFwLnJlbmV3YWJsZUVmZmljaWVuY3lQY3R9JWA7XG4gICAgdGhpcy5zdW1DdXJ0YWlsZWQudGV4dENvbnRlbnQgPSBgJHtNYXRoLnJvdW5kKHNuYXAuY3VydGFpbGVkS3doKX0ga1doYDtcbiAgICB0aGlzLnN1bUJhY2t1cC50ZXh0Q29udGVudCA9IGAke01hdGgucm91bmQoc25hcC5iYWNrdXBVc2VkS3doKX0ga1doYDtcblxuICAgIHRoaXMuYnRuTmV4dERheS5zdHlsZS5kaXNwbGF5ID0gd29uID8gJ2lubGluZS1mbGV4JyA6ICdub25lJztcbiAgfVxufVxuIiwgImltcG9ydCBFdmVudEVtaXR0ZXIgZnJvbSAnLi9pbmRleC5qcydcblxuZXhwb3J0IHsgRXZlbnRFbWl0dGVyIH1cbmV4cG9ydCBkZWZhdWx0IEV2ZW50RW1pdHRlclxuIiwgImltcG9ydCB7IEV2ZW50RW1pdHRlciB9IGZyb20gJ2V2ZW50ZW1pdHRlcjMnO1xuaW1wb3J0IHR5cGUge1xuICBDaXR5RmVlZGVyTW9kZSxcbiAgQ2xvdWRFdmVudCxcbiAgU2ltU25hcHNob3QsXG4gIFN0b3JhZ2VNb2RlLFxuICBTd2l0Y2hTdGF0ZSxcbiAgVXBncmFkZVN0YXRlLFxufSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGludGVyZmFjZSBTaW1FdmVudHMge1xuICBzdG9ybVN0YXJ0OiBbbGFiZWw6IHN0cmluZ107XG4gIHdhcm5pbmdQdWxzZTogW25vZGU6IHN0cmluZ107XG4gIHVwZ3JhZGVCb3VnaHQ6IFtuYW1lOiBzdHJpbmddO1xuICBzd2l0Y2hDaGFuZ2VkOiBbbmFtZTogc3RyaW5nLCBhY3RpdmU6IGJvb2xlYW5dO1xuICBzdG9yYWdlTW9kZUNoYW5nZWQ6IFttb2RlOiBTdG9yYWdlTW9kZV07XG4gIHZpY3Rvcnk6IFtzbmFwOiBTaW1TbmFwc2hvdF07XG4gIGdhbWVvdmVyOiBbc25hcDogU2ltU25hcHNob3RdO1xufVxuXG5leHBvcnQgY29uc3QgSE9VUlNfUEVSX1JFQUxfU0VDID0gMC4yOyAvLyAyNGggY3ljbGUgPSAxMjBzIGF0IDF4LCA2MHMgYXQgMnhcbmV4cG9ydCBjb25zdCBCQUNLVVBfT1VUUFVUX0tXID0gMjIwO1xuZXhwb3J0IGNvbnN0IEhVQl9SQVRFRF9LVyA9IDU0MDtcblxuZXhwb3J0IGNsYXNzIEdyaWRTaW11bGF0aW9uIGV4dGVuZHMgRXZlbnRFbWl0dGVyPFNpbUV2ZW50cz4ge1xuICBwcml2YXRlIHNuYXA6IFNpbVNuYXBzaG90O1xuICBwcml2YXRlIGFjdGl2ZVN0b3JtSW5kZXggPSAtMTtcbiAgcHJpdmF0ZSB3YXJuQ29vbGRvd24gPSAwO1xuICBwcml2YXRlIGFpQ29vbGRvd24gPSAwO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHN1cGVyKCk7XG4gICAgdGhpcy5zbmFwID0gdGhpcy5jcmVhdGVJbml0aWFsU3RhdGUoMSwgJ3RpdGxlJyk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkQ2xvdWRFdmVudHMoZGF5OiBudW1iZXIpOiBDbG91ZEV2ZW50W10ge1xuICAgIGlmIChkYXkgPT09IDEpIHtcbiAgICAgIHJldHVybiBbXG4gICAgICAgIHsgc3RhcnRIb3VyOiAxMS4yLCBlbmRIb3VyOiAxMy4wLCBzZXZlcml0eTogMC42OCwgbGFiZWw6ICdTVE9STSBGUk9OVDogU09MQVIgRFJPUCAtNjglJyB9LFxuICAgICAgICB7IHN0YXJ0SG91cjogMTQuOCwgZW5kSG91cjogMTYuMCwgc2V2ZXJpdHk6IDAuNTYsIGxhYmVsOiAnQ0xPVUQgU1FVQUxMOiBTT0xBUiBEUk9QIC01NiUnIH0sXG4gICAgICBdO1xuICAgIH1cbiAgICBpZiAoZGF5ID09PSAyKSB7XG4gICAgICByZXR1cm4gW1xuICAgICAgICB7IHN0YXJ0SG91cjogMTAuMywgZW5kSG91cjogMTIuMSwgc2V2ZXJpdHk6IDAuNzIsIGxhYmVsOiAnSEVBVlkgU1RPUk06IFNPTEFSIERST1AgLTcyJScgfSxcbiAgICAgICAgeyBzdGFydEhvdXI6IDEzLjYsIGVuZEhvdXI6IDE1LjUsIHNldmVyaXR5OiAwLjc2LCBsYWJlbDogJ1NVUEVSQ0VMTDogU09MQVIgRFJPUCAtNzYlJyB9LFxuICAgICAgXTtcbiAgICB9XG4gICAgcmV0dXJuIFtcbiAgICAgIHsgc3RhcnRIb3VyOiA5LjgsIGVuZEhvdXI6IDExLjQsIHNldmVyaXR5OiAwLjcyLCBsYWJlbDogJ1NRVUFMTCBMSU5FOiBTT0xBUiBEUk9QIC03MiUnIH0sXG4gICAgICB7IHN0YXJ0SG91cjogMTIuNiwgZW5kSG91cjogMTQuNSwgc2V2ZXJpdHk6IDAuODAsIGxhYmVsOiAnU0VWRVJFIFNUT1JNOiBTT0xBUiBEUk9QIC04MCUnIH0sXG4gICAgICB7IHN0YXJ0SG91cjogMTUuNSwgZW5kSG91cjogMTYuOCwgc2V2ZXJpdHk6IDAuNjUsIGxhYmVsOiAnQUZURVJTSE9DSyBDTE9VRDogU09MQVIgLTY1JScgfSxcbiAgICBdO1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVJbml0aWFsU3RhdGUoZGF5OiBudW1iZXIsIHNjcmVlbjogU2ltU25hcHNob3RbJ3NjcmVlbiddKTogU2ltU25hcHNob3Qge1xuICAgIGNvbnN0IGNsb3VkRXZlbnRzID0gdGhpcy5idWlsZENsb3VkRXZlbnRzKGRheSk7XG4gICAgY29uc3Qgc25hcDogU2ltU25hcHNob3QgPSB7XG4gICAgICBzY3JlZW4sXG4gICAgICBkYXksXG4gICAgICBob3VyOiAwLFxuICAgICAgZWxhcHNlZEhvdXJzOiAwLFxuICAgICAgc3BlZWQ6IDEsXG4gICAgICBzY29yZTogMCxcbiAgICAgIGdyaWRQb2ludHM6IGRheSA+IDEgPyA0MCA6IDAsXG5cbiAgICAgIHNvbGFyUG90ZW50aWFsS3c6IDAsXG4gICAgICBzb2xhckFjdGl2ZUt3OiAwLFxuICAgICAgd2luZFBvdGVudGlhbEt3OiAxODUsXG4gICAgICB3aW5kQWN0aXZlS3c6IDE4NSxcbiAgICAgIGJhY2t1cEt3OiAwLFxuICAgICAgc3RvcmFnZUZsb3dLdzogMCxcbiAgICAgIHRvdGFsU3VwcGx5S3c6IDE4NSxcbiAgICAgIGhvc3BpdGFsRGVtYW5kS3c6IDEwNSxcbiAgICAgIGhvc3BpdGFsU3VwcGxpZWRLdzogMTA1LFxuICAgICAgY2l0eURlbWFuZEt3OiA4MCxcbiAgICAgIGNpdHlTdXBwbGllZEt3OiA4MCxcbiAgICAgIHRvdGFsRGVtYW5kS3c6IDE4NSxcbiAgICAgIG5ldEJhbGFuY2VLdzogMCxcbiAgICAgIGN1cnRhaWxlZEt3OiAwLFxuICAgICAgaHViVGhyb3VnaHB1dEt3OiAxODUsXG5cbiAgICAgIHN0b3JlZEt3aDogMjYwLFxuICAgICAgc3RvcmFnZUNhcGFjaXR5S3doOiA2MDAsXG4gICAgICBzdG9yYWdlRWZmaWNpZW5jeTogMC44OCxcbiAgICAgIG1heENoYXJnZUt3OiAyNjAsXG4gICAgICBtYXhEaXNjaGFyZ2VLdzogMjgwLFxuICAgICAgY3VydGFpbGVkS3doOiAwLFxuICAgICAgYmFja3VwVXNlZEt3aDogMCxcbiAgICAgIHJlbmV3YWJsZURlbGl2ZXJlZEt3aDogMCxcbiAgICAgIHRvdGFsRGVsaXZlcmVkS3doOiAwLFxuXG4gICAgICBob3NwaXRhbFN0YWJpbGl0eTogMTAwLFxuICAgICAgY2l0eVN0YWJpbGl0eTogMTAwLFxuICAgICAgZ3JpZFN0YWJpbGl0eTogMTAwLFxuICAgICAgcmVuZXdhYmxlRWZmaWNpZW5jeVBjdDogMTAwLFxuXG4gICAgICBjbG91ZEZhY3RvcjogMCxcbiAgICAgIGFjdGl2ZUV2ZW50VGV4dDogbnVsbCxcbiAgICAgIGFjdGl2ZUV2ZW50VHlwZTogbnVsbCxcbiAgICAgIGNsb3VkRXZlbnRzLFxuXG4gICAgICBzd2l0Y2hlczoge1xuICAgICAgICBzb2xhclRvR3JpZDogdHJ1ZSxcbiAgICAgICAgd2luZFRvR3JpZDogdHJ1ZSxcbiAgICAgICAgYmFja3VwVG9HcmlkOiBmYWxzZSxcbiAgICAgICAgc3RvcmFnZU1vZGU6ICdjaGFyZ2UnLFxuICAgICAgICBjaXR5RmVlZGVyOiAnZnVsbCcsXG4gICAgICAgIGVtZXJnZW5jeVRpZTogZmFsc2UsXG4gICAgICB9LFxuICAgICAgdXBncmFkZXM6IHtcbiAgICAgICAgYWlVbmxvY2tlZDogZmFsc2UsXG4gICAgICAgIGFpRW5hYmxlZDogZmFsc2UsXG4gICAgICAgIGludmVydGVyVW5sb2NrZWQ6IGZhbHNlLFxuICAgICAgICBjYXBCYW5rVW5sb2NrZWQ6IGZhbHNlLFxuICAgICAgfSxcbiAgICAgIHN0cmFpbnM6IHtcbiAgICAgICAgc29sYXI6IGZhbHNlLFxuICAgICAgICB3aW5kOiBmYWxzZSxcbiAgICAgICAgYmFja3VwOiBmYWxzZSxcbiAgICAgICAgc3RvcmFnZTogZmFsc2UsXG4gICAgICAgIGh1YjogZmFsc2UsXG4gICAgICAgIGhvc3BpdGFsOiBmYWxzZSxcbiAgICAgICAgY2l0eTogZmFsc2UsXG4gICAgICB9LFxuICAgICAgZmxvd3M6IHtcbiAgICAgICAgc29sYXJUb0h1YjogMCxcbiAgICAgICAgd2luZFRvSHViOiAxODUsXG4gICAgICAgIGJhY2t1cFRvSHViOiAwLFxuICAgICAgICBodWJUb1N0b3JhZ2U6IDAsXG4gICAgICAgIGh1YlRvSG9zcGl0YWw6IDEwNSxcbiAgICAgICAgaHViVG9DaXR5OiA4MCxcbiAgICAgICAgc3RvcmFnZVRvSG9zcGl0YWw6IDAsXG4gICAgICB9LFxuICAgIH07XG4gICAgdGhpcy5yZWNvbXB1dGVJbnN0YW50YW5lb3VzKHNuYXAsIDApO1xuICAgIHJldHVybiBzbmFwO1xuICB9XG5cbiAgZ2V0U25hcHNob3QoKTogU2ltU25hcHNob3Qge1xuICAgIHJldHVybiB0aGlzLnNuYXA7XG4gIH1cblxuICBzdGFydERheShkYXkgPSAxKTogdm9pZCB7XG4gICAgdGhpcy5hY3RpdmVTdG9ybUluZGV4ID0gLTE7XG4gICAgdGhpcy53YXJuQ29vbGRvd24gPSAwO1xuICAgIHRoaXMuYWlDb29sZG93biA9IDA7XG4gICAgdGhpcy5zbmFwID0gdGhpcy5jcmVhdGVJbml0aWFsU3RhdGUoZGF5LCAncGxheWluZycpO1xuICB9XG5cbiAgc2V0U3BlZWQoc3BlZWQ6IDAgfCAxIHwgMik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNuYXAuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICB0aGlzLnNuYXAuc3BlZWQgPSBzcGVlZDtcbiAgfVxuXG4gIHRvZ2dsZVN3aXRjaChuYW1lOiBrZXlvZiBTd2l0Y2hTdGF0ZSk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNuYXAuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICBjb25zdCBzdyA9IHRoaXMuc25hcC5zd2l0Y2hlcztcbiAgICBpZiAobmFtZSA9PT0gJ3N0b3JhZ2VNb2RlJykge1xuICAgICAgY29uc3Qgb3JkZXI6IFN0b3JhZ2VNb2RlW10gPSBbJ2NoYXJnZScsICdob2xkJywgJ2Rpc2NoYXJnZSddO1xuICAgICAgY29uc3QgbmV4dCA9IG9yZGVyWyhvcmRlci5pbmRleE9mKHN3LnN0b3JhZ2VNb2RlKSArIDEpICUgb3JkZXIubGVuZ3RoXTtcbiAgICAgIHN3LnN0b3JhZ2VNb2RlID0gbmV4dDtcbiAgICAgIHRoaXMuZW1pdCgnc3RvcmFnZU1vZGVDaGFuZ2VkJywgbmV4dCk7XG4gICAgfSBlbHNlIGlmIChuYW1lID09PSAnY2l0eUZlZWRlcicpIHtcbiAgICAgIGNvbnN0IG9yZGVyOiBDaXR5RmVlZGVyTW9kZVtdID0gWydmdWxsJywgJ2VjbycsICdvZmYnXTtcbiAgICAgIGNvbnN0IG5leHQgPSBvcmRlclsob3JkZXIuaW5kZXhPZihzdy5jaXR5RmVlZGVyKSArIDEpICUgb3JkZXIubGVuZ3RoXTtcbiAgICAgIHN3LmNpdHlGZWVkZXIgPSBuZXh0O1xuICAgICAgdGhpcy5lbWl0KCdzd2l0Y2hDaGFuZ2VkJywgbmFtZSwgbmV4dCAhPT0gJ29mZicpO1xuICAgIH0gZWxzZSB7XG4gICAgICBzd1tuYW1lXSA9ICFzd1tuYW1lXTtcbiAgICAgIHRoaXMuZW1pdCgnc3dpdGNoQ2hhbmdlZCcsIG5hbWUsIHN3W25hbWVdKTtcbiAgICB9XG4gICAgdGhpcy5yZWNvbXB1dGVJbnN0YW50YW5lb3VzKHRoaXMuc25hcCwgMCk7XG4gIH1cblxuICBzZXRTdG9yYWdlTW9kZShtb2RlOiBTdG9yYWdlTW9kZSk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNuYXAuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICBpZiAodGhpcy5zbmFwLnN3aXRjaGVzLnN0b3JhZ2VNb2RlID09PSBtb2RlKSByZXR1cm47XG4gICAgdGhpcy5zbmFwLnN3aXRjaGVzLnN0b3JhZ2VNb2RlID0gbW9kZTtcbiAgICB0aGlzLmVtaXQoJ3N0b3JhZ2VNb2RlQ2hhbmdlZCcsIG1vZGUpO1xuICAgIHRoaXMucmVjb21wdXRlSW5zdGFudGFuZW91cyh0aGlzLnNuYXAsIDApO1xuICB9XG5cbiAgYnV5T3JUb2dnbGVVcGdyYWRlKGtpbmQ6ICdhaScgfCAnaW52ZXJ0ZXInIHwgJ2NhcGJhbmsnKTogYm9vbGVhbiB7XG4gICAgaWYgKHRoaXMuc25hcC5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IHVwID0gdGhpcy5zbmFwLnVwZ3JhZGVzO1xuICAgIGlmIChraW5kID09PSAnYWknKSB7XG4gICAgICBpZiAodXAuYWlVbmxvY2tlZCkge1xuICAgICAgICB1cC5haUVuYWJsZWQgPSAhdXAuYWlFbmFibGVkO1xuICAgICAgICB0aGlzLmVtaXQoJ3N3aXRjaENoYW5nZWQnLCAnYWknLCB1cC5haUVuYWJsZWQpO1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnNuYXAuZ3JpZFBvaW50cyA8IDEwMCkgcmV0dXJuIGZhbHNlO1xuICAgICAgdGhpcy5zbmFwLmdyaWRQb2ludHMgLT0gMTAwO1xuICAgICAgdXAuYWlVbmxvY2tlZCA9IHRydWU7XG4gICAgICB1cC5haUVuYWJsZWQgPSB0cnVlO1xuICAgICAgdGhpcy5lbWl0KCd1cGdyYWRlQm91Z2h0JywgJ0dyaWQgQUkgQXNzaXN0Jyk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgaWYgKGtpbmQgPT09ICdpbnZlcnRlcicpIHtcbiAgICAgIGlmICh1cC5pbnZlcnRlclVubG9ja2VkIHx8IHRoaXMuc25hcC5ncmlkUG9pbnRzIDwgODApIHJldHVybiBmYWxzZTtcbiAgICAgIHRoaXMuc25hcC5ncmlkUG9pbnRzIC09IDgwO1xuICAgICAgdXAuaW52ZXJ0ZXJVbmxvY2tlZCA9IHRydWU7XG4gICAgICB0aGlzLnNuYXAuc3RvcmFnZUVmZmljaWVuY3kgPSAwLjk1O1xuICAgICAgdGhpcy5zbmFwLm1heERpc2NoYXJnZUt3ID0gMzQwO1xuICAgICAgdGhpcy5zbmFwLm1heENoYXJnZUt3ID0gMzEwO1xuICAgICAgdGhpcy5lbWl0KCd1cGdyYWRlQm91Z2h0JywgJ0hpZ2gtRWZmaWNpZW5jeSBJbnZlcnRlcicpO1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuICAgIGlmIChraW5kID09PSAnY2FwYmFuaycpIHtcbiAgICAgIGlmICh1cC5jYXBCYW5rVW5sb2NrZWQgfHwgdGhpcy5zbmFwLmdyaWRQb2ludHMgPCA3NSkgcmV0dXJuIGZhbHNlO1xuICAgICAgdGhpcy5zbmFwLmdyaWRQb2ludHMgLT0gNzU7XG4gICAgICB1cC5jYXBCYW5rVW5sb2NrZWQgPSB0cnVlO1xuICAgICAgdGhpcy5zbmFwLnN0b3JhZ2VDYXBhY2l0eUt3aCA9IDg1MDtcbiAgICAgIHRoaXMuZW1pdCgndXBncmFkZUJvdWdodCcsICdDYXBhY2l0b3IgQmFuaycpO1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuICAgIHJldHVybiBmYWxzZTtcbiAgfVxuXG4gIC8qKiBTdXBwbHkvZGVtYW5kIGN1cnZlcyBhdCBhbnkgaG91ciAwLi4yNCAodXNlZCBib3RoIGJ5IHNpbSBhbmQgbGl2ZSAyNGggY2hhcnQpICovXG4gIHNhbXBsZUN1cnZlcyhob3VyOiBudW1iZXIsIGRheSA9IHRoaXMuc25hcC5kYXkpOiB7XG4gICAgc29sYXJLdzogbnVtYmVyO1xuICAgIHdpbmRLdzogbnVtYmVyO1xuICAgIGhvc3BpdGFsS3c6IG51bWJlcjtcbiAgICBjaXR5S3c6IG51bWJlcjtcbiAgICBjbG91ZEZhY3RvcjogbnVtYmVyO1xuICB9IHtcbiAgICBjb25zdCBoID0gKChob3VyICUgMjQpICsgMjQpICUgMjQ7XG4gICAgY29uc3QgZGF5U2NhbGUgPSAxICsgKGRheSAtIDEpICogMC4wODtcblxuICAgIC8vIENsb3VkIGNvdmVyIGZhY3RvciBmcm9tIGFjdGl2ZSBzdG9ybSBldmVudHMgKHNtb290aCByYW1wIGluL291dCBvdmVyIDAuMjVoKVxuICAgIGxldCBjbG91ZEZhY3RvciA9IDA7XG4gICAgY29uc3QgZXZlbnRzID0gdGhpcy5idWlsZENsb3VkRXZlbnRzKGRheSk7XG4gICAgZm9yIChjb25zdCBldiBvZiBldmVudHMpIHtcbiAgICAgIGlmIChoID49IGV2LnN0YXJ0SG91ciAmJiBoIDw9IGV2LmVuZEhvdXIpIHtcbiAgICAgICAgY29uc3QgcmFtcEluID0gTWF0aC5taW4oMSwgKGggLSBldi5zdGFydEhvdXIpIC8gMC4yMik7XG4gICAgICAgIGNvbnN0IHJhbXBPdXQgPSBNYXRoLm1pbigxLCAoZXYuZW5kSG91ciAtIGgpIC8gMC4yMik7XG4gICAgICAgIGNsb3VkRmFjdG9yID0gTWF0aC5tYXgoY2xvdWRGYWN0b3IsIGV2LnNldmVyaXR5ICogTWF0aC5taW4ocmFtcEluLCByYW1wT3V0KSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gU29sYXI6IDA1OjMwIHRvIDE5OjMwLCBwZWFrcyBzdHJvbmdseSBhdCAxMjozMCAofjQzNSBrVylcbiAgICBsZXQgc29sYXJSYXcgPSAwO1xuICAgIGlmIChoID4gNS41ICYmIGggPCAxOS41KSB7XG4gICAgICBjb25zdCBwaGFzZSA9ICgoaCAtIDUuNSkgLyAxNC4wKSAqIE1hdGguUEk7XG4gICAgICBzb2xhclJhdyA9IE1hdGgucG93KE1hdGguc2luKHBoYXNlKSwgMS40NSkgKiA0NDA7XG4gICAgfVxuICAgIGNvbnN0IHNvbGFyS3cgPSBNYXRoLm1heCgwLCBzb2xhclJhdyAqICgxIC0gY2xvdWRGYWN0b3IpKTtcblxuICAgIC8vIFdpbmQ6IHN0cm9uZ2VyIGV2ZW5pbmcvbmlnaHQgKDE3OjAwLTA1OjAwKSwgY2FsbWVyIG1pZGRheSwgd2l0aCByZWFsaXN0aWMgZ3VzdHNcbiAgICBjb25zdCBuaWdodFdhdmUgPSAwLjUgKyAwLjUgKiBNYXRoLmNvcygoKGggLSAyMy4wKSAvIDI0KSAqIE1hdGguUEkgKiAyKTtcbiAgICBjb25zdCBndXN0ID0gMjIgKiBNYXRoLnNpbihoICogMS45ICsgZGF5ICogMS4zKSArIDEyICogTWF0aC5jb3MoaCAqIDMuNyk7XG4gICAgY29uc3Qgd2luZEt3ID0gTWF0aC5tYXgoNTUsIDg1ICsgbmlnaHRXYXZlICogMTQ1ICsgZ3VzdCk7XG5cbiAgICAvLyBIb3NwaXRhbDogc3RlYWR5IGNyaXRpY2FsIGxvYWQgMTAwLi4xMzgga1dcbiAgICBjb25zdCBob3NwaXRhbEt3ID1cbiAgICAgICgxMDQgKyAxNCAqIE1hdGguc2luKCgoaCAtIDgpIC8gMjQpICogTWF0aC5QSSAqIDIpICsgMTIgKiBNYXRoLmV4cCgtTWF0aC5wb3coKGggLSAxOS41KSAvIDMuNSwgMikpKSAqXG4gICAgICBkYXlTY2FsZTtcblxuICAgIC8vIENpdHkgRGlzdHJpY3Q6IGxvdyBvdmVybmlnaHQgKH44NSBrVyksIG1vcm5pbmcgYnVtcCAofjE1NSBrVyksIHN0cm9uZyBldmVuaW5nIHBlYWsgKH4zMDUga1cgYXQgMTk6MzApXG4gICAgY29uc3QgbW9ybmluZ0J1bXAgPSA3MiAqIE1hdGguZXhwKC1NYXRoLnBvdygoaCAtIDguNSkgLyAyLjEsIDIpKTtcbiAgICBjb25zdCBtaWRkYXlCYXNlID0gNjAgKiBNYXRoLmV4cCgtTWF0aC5wb3coKGggLSAxMy41KSAvIDMuMiwgMikpO1xuICAgIGNvbnN0IGV2ZW5pbmdQZWFrID0gMjI1ICogTWF0aC5leHAoLU1hdGgucG93KChoIC0gMTkuOCkgLyAyLjYsIDIpKTtcbiAgICBjb25zdCBjaXR5S3cgPSAoODIgKyBtb3JuaW5nQnVtcCArIG1pZGRheUJhc2UgKyBldmVuaW5nUGVhaykgKiBkYXlTY2FsZTtcblxuICAgIHJldHVybiB7IHNvbGFyS3csIHdpbmRLdywgaG9zcGl0YWxLdywgY2l0eUt3LCBjbG91ZEZhY3RvciB9O1xuICB9XG5cbiAgLyoqIEFkdmFuY2Ugc2ltdWxhdGlvbiBieSByZWFsIHNlY29uZHMgKHJlc3BlY3RzIHNwZWVkIHdoZW4gbGl2ZTsgZm9yY2VTdGVwIGlnbm9yZXMgcGF1c2UgZm9yIHdpbmRvdy5nYW1lLnNpbSkgKi9cbiAgc3RlcChyZWFsU2Vjb25kczogbnVtYmVyLCBmb3JjZVN0ZXAgPSBmYWxzZSk6IHZvaWQge1xuICAgIGNvbnN0IHMgPSB0aGlzLnNuYXA7XG4gICAgaWYgKHMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICBpZiAoIWZvcmNlU3RlcCAmJiBzLnNwZWVkID09PSAwKSByZXR1cm47XG5cbiAgICBjb25zdCBzcGVlZE11bHQgPSBmb3JjZVN0ZXAgPyBNYXRoLm1heCgxLCBzLnNwZWVkKSA6IHMuc3BlZWQ7XG4gICAgY29uc3QgY2xhbXBlZER0ID0gTWF0aC5taW4oMC4yNSwgTWF0aC5tYXgoMCwgcmVhbFNlY29uZHMpKTtcbiAgICBjb25zdCBkdEhvdXJzID0gY2xhbXBlZER0ICogSE9VUlNfUEVSX1JFQUxfU0VDICogc3BlZWRNdWx0O1xuXG4gICAgcy5lbGFwc2VkSG91cnMgPSBNYXRoLm1pbigyNCwgcy5lbGFwc2VkSG91cnMgKyBkdEhvdXJzKTtcbiAgICBzLmhvdXIgPSBzLmVsYXBzZWRIb3VycyAlIDI0O1xuXG4gICAgaWYgKHRoaXMud2FybkNvb2xkb3duID4gMCkgdGhpcy53YXJuQ29vbGRvd24gPSBNYXRoLm1heCgwLCB0aGlzLndhcm5Db29sZG93biAtIGNsYW1wZWREdCk7XG4gICAgaWYgKHRoaXMuYWlDb29sZG93biA+IDApIHRoaXMuYWlDb29sZG93biA9IE1hdGgubWF4KDAsIHRoaXMuYWlDb29sZG93biAtIGNsYW1wZWREdCk7XG5cbiAgICB0aGlzLnJlY29tcHV0ZUluc3RhbnRhbmVvdXMocywgZHRIb3Vycyk7XG5cbiAgICAvLyBHcmlkIEFJIEFzc2lzdCBhdXRvbWF0aW9uIChydW5zIGV2ZXJ5IDAuMzVzIHdoZW4gZW5hYmxlZClcbiAgICBpZiAocy51cGdyYWRlcy5haVVubG9ja2VkICYmIHMudXBncmFkZXMuYWlFbmFibGVkICYmIHRoaXMuYWlDb29sZG93biA8PSAwKSB7XG4gICAgICB0aGlzLnJ1bkdyaWRBaShzKTtcbiAgICAgIHRoaXMuYWlDb29sZG93biA9IDAuMzU7XG4gICAgfVxuXG4gICAgLy8gQ2hlY2sgc3Rvcm0gZXZlbnQgbm90aWZpY2F0aW9uc1xuICAgIGxldCBjdXJyZW50U3Rvcm1JZHggPSAtMTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHMuY2xvdWRFdmVudHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IGV2ID0gcy5jbG91ZEV2ZW50c1tpXTtcbiAgICAgIGlmIChzLmhvdXIgPj0gZXYuc3RhcnRIb3VyICYmIHMuaG91ciA8PSBldi5lbmRIb3VyKSB7XG4gICAgICAgIGN1cnJlbnRTdG9ybUlkeCA9IGk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoY3VycmVudFN0b3JtSWR4ICE9PSAtMSAmJiBjdXJyZW50U3Rvcm1JZHggIT09IHRoaXMuYWN0aXZlU3Rvcm1JbmRleCkge1xuICAgICAgdGhpcy5hY3RpdmVTdG9ybUluZGV4ID0gY3VycmVudFN0b3JtSWR4O1xuICAgICAgdGhpcy5lbWl0KCdzdG9ybVN0YXJ0Jywgcy5jbG91ZEV2ZW50c1tjdXJyZW50U3Rvcm1JZHhdLmxhYmVsKTtcbiAgICB9IGVsc2UgaWYgKGN1cnJlbnRTdG9ybUlkeCA9PT0gLTEpIHtcbiAgICAgIHRoaXMuYWN0aXZlU3Rvcm1JbmRleCA9IC0xO1xuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBhY3RpdmUgYmFubmVyXG4gICAgaWYgKHMuc3RyYWlucy5ob3NwaXRhbCkge1xuICAgICAgcy5hY3RpdmVFdmVudFRleHQgPSAnQ1JJVElDQUw6IEhPU1BJVEFMIFVOREVSUE9XRVJFRCBcdTIwMTQgRElTQ0hBUkdFIFNUT1JBR0UgT1IgQkFDS1VQISc7XG4gICAgICBzLmFjdGl2ZUV2ZW50VHlwZSA9ICdkYW5nZXInO1xuICAgIH0gZWxzZSBpZiAoY3VycmVudFN0b3JtSWR4ICE9PSAtMSkge1xuICAgICAgcy5hY3RpdmVFdmVudFRleHQgPSBzLmNsb3VkRXZlbnRzW2N1cnJlbnRTdG9ybUlkeF0ubGFiZWw7XG4gICAgICBzLmFjdGl2ZUV2ZW50VHlwZSA9ICdzdG9ybSc7XG4gICAgfSBlbHNlIGlmIChzLmN1cnRhaWxlZEt3ID4gNzUpIHtcbiAgICAgIHMuYWN0aXZlRXZlbnRUZXh0ID0gJ1NVUlBMVVMgQ1VSVEFJTE1FTlQgXHUyMDE0IFNXSVRDSCBTVE9SQUdFIFRPIENIQVJHRSEnO1xuICAgICAgcy5hY3RpdmVFdmVudFR5cGUgPSAnaW5mbyc7XG4gICAgfSBlbHNlIGlmIChzLnN0cmFpbnMuaHViKSB7XG4gICAgICBzLmFjdGl2ZUV2ZW50VGV4dCA9ICdTVUJTVEFUSU9OIEhVQiBORUFSSU5HIFRIRVJNQUwgTElNSVQhJztcbiAgICAgIHMuYWN0aXZlRXZlbnRUeXBlID0gJ3N0b3JtJztcbiAgICB9IGVsc2Uge1xuICAgICAgcy5hY3RpdmVFdmVudFRleHQgPSBudWxsO1xuICAgICAgcy5hY3RpdmVFdmVudFR5cGUgPSBudWxsO1xuICAgIH1cblxuICAgIC8vIFdhcm5pbmcgY2hpbWUgY29vbGRvd25cbiAgICBpZiAoKHMuc3RyYWlucy5ob3NwaXRhbCB8fCBzLnN0cmFpbnMuaHViKSAmJiB0aGlzLndhcm5Db29sZG93biA8PSAwKSB7XG4gICAgICB0aGlzLmVtaXQoJ3dhcm5pbmdQdWxzZScsIHMuc3RyYWlucy5ob3NwaXRhbCA/ICdob3NwaXRhbCcgOiAnaHViJyk7XG4gICAgICB0aGlzLndhcm5Db29sZG93biA9IDIuNjtcbiAgICB9XG5cbiAgICAvLyBTdGFiaWxpdHkgJiBHcmlkIFBvaW50cyBpbnRlZ3JhdGlvblxuICAgIGNvbnN0IHJlYWxTdGVwID0gY2xhbXBlZER0ICogc3BlZWRNdWx0O1xuICAgIGlmIChzLnN0cmFpbnMuaG9zcGl0YWwpIHtcbiAgICAgIGNvbnN0IGRlZmljaXRSYXRpbyA9IE1hdGgubWF4KDAuMTUsIDEgLSBzLmhvc3BpdGFsU3VwcGxpZWRLdyAvIE1hdGgubWF4KDEsIHMuaG9zcGl0YWxEZW1hbmRLdykpO1xuICAgICAgcy5ob3NwaXRhbFN0YWJpbGl0eSA9IE1hdGgubWF4KDAsIHMuaG9zcGl0YWxTdGFiaWxpdHkgLSAoMTIgKyBkZWZpY2l0UmF0aW8gKiAxOCkgKiByZWFsU3RlcCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHMuaG9zcGl0YWxTdGFiaWxpdHkgPSBNYXRoLm1pbigxMDAsIHMuaG9zcGl0YWxTdGFiaWxpdHkgKyA0LjUgKiByZWFsU3RlcCk7XG4gICAgfVxuXG4gICAgaWYgKHMuc3RyYWlucy5jaXR5KSB7XG4gICAgICBzLmNpdHlTdGFiaWxpdHkgPSBNYXRoLm1heCgwLCBzLmNpdHlTdGFiaWxpdHkgLSA1LjUgKiByZWFsU3RlcCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHMuY2l0eVN0YWJpbGl0eSA9IE1hdGgubWluKDEwMCwgcy5jaXR5U3RhYmlsaXR5ICsgMy4wICogcmVhbFN0ZXApO1xuICAgIH1cblxuICAgIHMuZ3JpZFN0YWJpbGl0eSA9IE1hdGgucm91bmQocy5ob3NwaXRhbFN0YWJpbGl0eSAqIDAuNyArIHMuY2l0eVN0YWJpbGl0eSAqIDAuMyk7XG5cbiAgICAvLyBFYXJuIEdyaWQgUG9pbnRzICYgU2NvcmUgZm9yIGNsZWFuLCBiYWxhbmNlZCBkaXNwYXRjaFxuICAgIGlmICghcy5zdHJhaW5zLmhvc3BpdGFsKSB7XG4gICAgICBsZXQgZ3BSYXRlID0gMi4yO1xuICAgICAgaWYgKCFzLnN0cmFpbnMuY2l0eSkgZ3BSYXRlICs9IDEuNDtcbiAgICAgIGlmIChzLmN1cnRhaWxlZEt3IDwgMjApIGdwUmF0ZSArPSAxLjI7XG4gICAgICBpZiAoIXMuc3dpdGNoZXMuYmFja3VwVG9HcmlkKSBncFJhdGUgKz0gMC45O1xuICAgICAgcy5ncmlkUG9pbnRzICs9IGdwUmF0ZSAqIHJlYWxTdGVwO1xuICAgICAgcy5zY29yZSArPSBNYXRoLnJvdW5kKGdwUmF0ZSAqIDEyICogcmVhbFN0ZXApO1xuICAgIH1cblxuICAgIC8vIFJlbmV3YWJsZSBFZmZpY2llbmN5ICVcbiAgICBjb25zdCB0b3RhbEVuZXJneUFjY291bnRlZCA9IHMudG90YWxEZWxpdmVyZWRLd2ggKyBzLmN1cnRhaWxlZEt3aDtcbiAgICBpZiAodG90YWxFbmVyZ3lBY2NvdW50ZWQgPiAxKSB7XG4gICAgICBjb25zdCBjbGVhblJhdGlvID0gcy5yZW5ld2FibGVEZWxpdmVyZWRLd2ggLyB0b3RhbEVuZXJneUFjY291bnRlZDtcbiAgICAgIHMucmVuZXdhYmxlRWZmaWNpZW5jeVBjdCA9IE1hdGgucm91bmQoTWF0aC5tYXgoMCwgTWF0aC5taW4oMTAwLCBjbGVhblJhdGlvICogMTAwKSkpO1xuICAgIH0gZWxzZSB7XG4gICAgICBzLnJlbmV3YWJsZUVmZmljaWVuY3lQY3QgPSAxMDA7XG4gICAgfVxuXG4gICAgLy8gQ2hlY2sgbG9zcyAvIHdpblxuICAgIGlmIChzLmhvc3BpdGFsU3RhYmlsaXR5IDw9IDApIHtcbiAgICAgIHMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICAgIHRoaXMuZW1pdCgnZ2FtZW92ZXInLCBzKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHMuZWxhcHNlZEhvdXJzID49IDI0KSB7XG4gICAgICBzLnNjcmVlbiA9ICd2aWN0b3J5JztcbiAgICAgIC8vIEJvbnVzIHNjb3JlIGZvciBoaWdoIGVmZmljaWVuY3kgYW5kIHN0YWJpbGl0eVxuICAgICAgcy5zY29yZSArPSBNYXRoLnJvdW5kKHMuZ3JpZFN0YWJpbGl0eSAqIDE1ICsgcy5yZW5ld2FibGVFZmZpY2llbmN5UGN0ICogMjApO1xuICAgICAgdGhpcy5lbWl0KCd2aWN0b3J5Jywgcyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBydW5HcmlkQWkoczogU2ltU25hcHNob3QpOiB2b2lkIHtcbiAgICBjb25zdCBzdyA9IHMuc3dpdGNoZXM7XG4gICAgY29uc3QgcmF3U3VwcGx5ID1cbiAgICAgIChzdy5zb2xhclRvR3JpZCA/IHMuc29sYXJQb3RlbnRpYWxLdyA6IDApICtcbiAgICAgIChzdy53aW5kVG9HcmlkID8gcy53aW5kUG90ZW50aWFsS3cgOiAwKTtcbiAgICBjb25zdCB0b3RhbFJlcSA9IHMuaG9zcGl0YWxEZW1hbmRLdyArIChzdy5jaXR5RmVlZGVyID09PSAnZnVsbCcgPyBzLmNpdHlEZW1hbmRLdyA6IHN3LmNpdHlGZWVkZXIgPT09ICdlY28nID8gcy5jaXR5RGVtYW5kS3cgKiAwLjUgOiAwKTtcbiAgICBjb25zdCBnYXAgPSB0b3RhbFJlcSAtIHJhd1N1cHBseTtcblxuICAgIGlmIChnYXAgPiAxMCkge1xuICAgICAgaWYgKHMuc3RvcmVkS3doID4gMTgpIHtcbiAgICAgICAgaWYgKHN3LnN0b3JhZ2VNb2RlICE9PSAnZGlzY2hhcmdlJykgc3cuc3RvcmFnZU1vZGUgPSAnZGlzY2hhcmdlJztcbiAgICAgICAgaWYgKHN3LmJhY2t1cFRvR3JpZCAmJiBzLm1heERpc2NoYXJnZUt3ID49IGdhcCArIDIwKSB7XG4gICAgICAgICAgc3cuYmFja3VwVG9HcmlkID0gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAoIXN3LmJhY2t1cFRvR3JpZCkge1xuICAgICAgICBzdy5iYWNrdXBUb0dyaWQgPSB0cnVlO1xuICAgICAgfVxuICAgICAgaWYgKGdhcCA+IHMubWF4RGlzY2hhcmdlS3cgKyA0MCAmJiAhc3cuYmFja3VwVG9HcmlkKSB7XG4gICAgICAgIHN3LmJhY2t1cFRvR3JpZCA9IHRydWU7XG4gICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIFN1cnBsdXMgcmVuZXdhYmxlc1xuICAgICAgaWYgKHN3LmJhY2t1cFRvR3JpZCkgc3cuYmFja3VwVG9HcmlkID0gZmFsc2U7XG4gICAgICBpZiAoLWdhcCA+IDE1ICYmIHMuc3RvcmVkS3doIDwgcy5zdG9yYWdlQ2FwYWNpdHlLd2ggLSA0KSB7XG4gICAgICAgIGlmIChzdy5zdG9yYWdlTW9kZSAhPT0gJ2NoYXJnZScpIHN3LnN0b3JhZ2VNb2RlID0gJ2NoYXJnZSc7XG4gICAgICB9IGVsc2UgaWYgKHN3LnN0b3JhZ2VNb2RlID09PSAnZGlzY2hhcmdlJykge1xuICAgICAgICBzdy5zdG9yYWdlTW9kZSA9ICdob2xkJztcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlY29tcHV0ZUluc3RhbnRhbmVvdXMoczogU2ltU25hcHNob3QsIGR0SG91cnM6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGMgPSB0aGlzLnNhbXBsZUN1cnZlcyhzLmhvdXIsIHMuZGF5KTtcbiAgICBzLmNsb3VkRmFjdG9yID0gYy5jbG91ZEZhY3RvcjtcbiAgICBzLnNvbGFyUG90ZW50aWFsS3cgPSBjLnNvbGFyS3c7XG4gICAgcy53aW5kUG90ZW50aWFsS3cgPSBjLndpbmRLdztcbiAgICBzLmhvc3BpdGFsRGVtYW5kS3cgPSBjLmhvc3BpdGFsS3c7XG4gICAgcy5jaXR5RGVtYW5kS3cgPSBjLmNpdHlLdztcblxuICAgIGNvbnN0IHN3ID0gcy5zd2l0Y2hlcztcbiAgICBzLnNvbGFyQWN0aXZlS3cgPSBzdy5zb2xhclRvR3JpZCA/IGMuc29sYXJLdyA6IDA7XG4gICAgcy53aW5kQWN0aXZlS3cgPSBzdy53aW5kVG9HcmlkID8gYy53aW5kS3cgOiAwO1xuICAgIHMuYmFja3VwS3cgPSBzdy5iYWNrdXBUb0dyaWQgPyBCQUNLVVBfT1VUUFVUX0tXIDogMDtcblxuICAgIGNvbnN0IGVmZmVjdGl2ZUNpdHlEZW1hbmQgPVxuICAgICAgc3cuY2l0eUZlZWRlciA9PT0gJ2Z1bGwnID8gYy5jaXR5S3cgOiBzdy5jaXR5RmVlZGVyID09PSAnZWNvJyA/IGMuY2l0eUt3ICogMC41IDogMDtcblxuICAgIC8vIERpcmVjdCBFbWVyZ2VuY3kgVGllIChTdG9yYWdlIC0+IEhvc3BpdGFsIGJ5cGFzcylcbiAgICBsZXQgdGllS3cgPSAwO1xuICAgIGlmIChzdy5lbWVyZ2VuY3lUaWUgJiYgcy5zdG9yZWRLd2ggPiAwLjUpIHtcbiAgICAgIGNvbnN0IG1heFRpZUZyb21FbmVyZ3kgPSBkdEhvdXJzID4gMCA/IHMuc3RvcmVkS3doIC8gZHRIb3VycyA6IHMubWF4RGlzY2hhcmdlS3c7XG4gICAgICB0aWVLdyA9IE1hdGgubWluKGMuaG9zcGl0YWxLdywgcy5tYXhEaXNjaGFyZ2VLdywgbWF4VGllRnJvbUVuZXJneSk7XG4gICAgfVxuXG4gICAgY29uc3QgYnVzSG9zcGl0YWxSZXEgPSBNYXRoLm1heCgwLCBjLmhvc3BpdGFsS3cgLSB0aWVLdyk7XG4gICAgY29uc3QgYnVzVG90YWxEZW1hbmQgPSBidXNIb3NwaXRhbFJlcSArIGVmZmVjdGl2ZUNpdHlEZW1hbmQ7XG4gICAgY29uc3QgYnVzR2VuU3VwcGx5ID0gcy5zb2xhckFjdGl2ZUt3ICsgcy53aW5kQWN0aXZlS3cgKyBzLmJhY2t1cEt3O1xuXG4gICAgbGV0IGJ1c1N0b3JhZ2VEaXNjaGFyZ2VLdyA9IDA7XG4gICAgbGV0IGJ1c1N0b3JhZ2VDaGFyZ2VLdyA9IDA7XG5cbiAgICBjb25zdCByZW1haW5pbmdEaXNjaGFyZ2VDYXAgPSBNYXRoLm1heCgwLCBzLm1heERpc2NoYXJnZUt3IC0gdGllS3cpO1xuICAgIGNvbnN0IGF2YWlsYWJsZVN0b3JlZEt3ID0gZHRIb3VycyA+IDAgPyBNYXRoLm1heCgwLCBzLnN0b3JlZEt3aCAvIGR0SG91cnMgLSB0aWVLdykgOiByZW1haW5pbmdEaXNjaGFyZ2VDYXA7XG5cbiAgICBpZiAoc3cuc3RvcmFnZU1vZGUgPT09ICdkaXNjaGFyZ2UnICYmIHMuc3RvcmVkS3doID4gMC41ICYmIGJ1c0dlblN1cHBseSA8IGJ1c1RvdGFsRGVtYW5kKSB7XG4gICAgICBjb25zdCBkZWZpY2l0ID0gYnVzVG90YWxEZW1hbmQgLSBidXNHZW5TdXBwbHk7XG4gICAgICBidXNTdG9yYWdlRGlzY2hhcmdlS3cgPSBNYXRoLm1pbihkZWZpY2l0LCByZW1haW5pbmdEaXNjaGFyZ2VDYXAsIGF2YWlsYWJsZVN0b3JlZEt3KTtcbiAgICB9IGVsc2UgaWYgKHN3LnN0b3JhZ2VNb2RlID09PSAnY2hhcmdlJyAmJiBzLnN0b3JlZEt3aCA8IHMuc3RvcmFnZUNhcGFjaXR5S3doIC0gMC4xICYmIGJ1c0dlblN1cHBseSA+IGJ1c1RvdGFsRGVtYW5kKSB7XG4gICAgICBjb25zdCBzdXJwbHVzID0gYnVzR2VuU3VwcGx5IC0gYnVzVG90YWxEZW1hbmQ7XG4gICAgICBjb25zdCByb29tS3cgPSBkdEhvdXJzID4gMCA/IChzLnN0b3JhZ2VDYXBhY2l0eUt3aCAtIHMuc3RvcmVkS3doKSAvIChkdEhvdXJzICogcy5zdG9yYWdlRWZmaWNpZW5jeSkgOiBzLm1heENoYXJnZUt3O1xuICAgICAgYnVzU3RvcmFnZUNoYXJnZUt3ID0gTWF0aC5taW4oc3VycGx1cywgcy5tYXhDaGFyZ2VLdywgcm9vbUt3KTtcbiAgICB9XG5cbiAgICBjb25zdCB0b3RhbEJ1c0F2YWlsYWJsZSA9IGJ1c0dlblN1cHBseSArIGJ1c1N0b3JhZ2VEaXNjaGFyZ2VLdztcblxuICAgIC8vIFByaW9yaXR5IDE6IEhvc3BpdGFsLCBQcmlvcml0eSAyOiBDaXR5IERpc3RyaWN0XG4gICAgY29uc3QgYnVzSG9zcGl0YWxTdXBwbGllZCA9IE1hdGgubWluKGJ1c0hvc3BpdGFsUmVxLCB0b3RhbEJ1c0F2YWlsYWJsZSk7XG4gICAgY29uc3QgYWZ0ZXJIb3NwaXRhbCA9IE1hdGgubWF4KDAsIHRvdGFsQnVzQXZhaWxhYmxlIC0gYnVzSG9zcGl0YWxTdXBwbGllZCk7XG4gICAgY29uc3QgYnVzQ2l0eVN1cHBsaWVkID0gTWF0aC5taW4oZWZmZWN0aXZlQ2l0eURlbWFuZCwgYWZ0ZXJIb3NwaXRhbCk7XG4gICAgY29uc3Qgc3VycGx1c0FmdGVyTG9hZHMgPSBNYXRoLm1heCgwLCBhZnRlckhvc3BpdGFsIC0gYnVzQ2l0eVN1cHBsaWVkKTtcblxuICAgIGNvbnN0IGFjdHVhbENoYXJnZUt3ID0gTWF0aC5taW4oYnVzU3RvcmFnZUNoYXJnZUt3LCBzdXJwbHVzQWZ0ZXJMb2Fkcyk7XG4gICAgY29uc3QgY3VydGFpbGVkS3cgPSBNYXRoLm1heCgwLCBzdXJwbHVzQWZ0ZXJMb2FkcyAtIGFjdHVhbENoYXJnZUt3KTtcblxuICAgIC8vIEludGVncmF0ZSBrV2ggaWYgZHRIb3VycyA+IDBcbiAgICBpZiAoZHRIb3VycyA+IDApIHtcbiAgICAgIGNvbnN0IHRvdGFsRGlzY2hhcmdlS3cgPSB0aWVLdyArIGJ1c1N0b3JhZ2VEaXNjaGFyZ2VLdztcbiAgICAgIGlmICh0b3RhbERpc2NoYXJnZUt3ID4gMCkge1xuICAgICAgICBzLnN0b3JlZEt3aCA9IE1hdGgubWF4KDAsIHMuc3RvcmVkS3doIC0gdG90YWxEaXNjaGFyZ2VLdyAqIGR0SG91cnMpO1xuICAgICAgfVxuICAgICAgaWYgKGFjdHVhbENoYXJnZUt3ID4gMCkge1xuICAgICAgICBzLnN0b3JlZEt3aCA9IE1hdGgubWluKFxuICAgICAgICAgIHMuc3RvcmFnZUNhcGFjaXR5S3doLFxuICAgICAgICAgIHMuc3RvcmVkS3doICsgYWN0dWFsQ2hhcmdlS3cgKiBkdEhvdXJzICogcy5zdG9yYWdlRWZmaWNpZW5jeSxcbiAgICAgICAgKTtcbiAgICAgIH1cblxuICAgICAgY29uc3QgZGVsaXZlcmVkS3cgPSB0aWVLdyArIGJ1c0hvc3BpdGFsU3VwcGxpZWQgKyBidXNDaXR5U3VwcGxpZWQ7XG4gICAgICBzLnRvdGFsRGVsaXZlcmVkS3doICs9IGRlbGl2ZXJlZEt3ICogZHRIb3VycztcbiAgICAgIHMuY3VydGFpbGVkS3doICs9IGN1cnRhaWxlZEt3ICogZHRIb3VycztcbiAgICAgIHMuYmFja3VwVXNlZEt3aCArPSBzLmJhY2t1cEt3ICogZHRIb3VycztcblxuICAgICAgLy8gUmVuZXdhYmxlIHBvcnRpb24gb2YgZGVsaXZlcmVkIGVuZXJneVxuICAgICAgY29uc3QgcmVuZXdhYmxlRGVsaXZlcmVkS3cgPSBNYXRoLm1heCgwLCBkZWxpdmVyZWRLdyAtIHMuYmFja3VwS3cpO1xuICAgICAgcy5yZW5ld2FibGVEZWxpdmVyZWRLd2ggKz0gcmVuZXdhYmxlRGVsaXZlcmVkS3cgKiBkdEhvdXJzO1xuICAgIH1cblxuICAgIHMuaG9zcGl0YWxTdXBwbGllZEt3ID0gdGllS3cgKyBidXNIb3NwaXRhbFN1cHBsaWVkO1xuICAgIHMuY2l0eVN1cHBsaWVkS3cgPSBidXNDaXR5U3VwcGxpZWQ7XG4gICAgcy50b3RhbERlbWFuZEt3ID0gYy5ob3NwaXRhbEt3ICsgYy5jaXR5S3c7XG4gICAgcy5zdG9yYWdlRmxvd0t3ID0gdGllS3cgKyBidXNTdG9yYWdlRGlzY2hhcmdlS3cgLSBhY3R1YWxDaGFyZ2VLdztcbiAgICBzLnRvdGFsU3VwcGx5S3cgPSBidXNHZW5TdXBwbHkgKyB0aWVLdyArIGJ1c1N0b3JhZ2VEaXNjaGFyZ2VLdztcbiAgICBzLm5ldEJhbGFuY2VLdyA9IHMudG90YWxTdXBwbHlLdyAtIChjLmhvc3BpdGFsS3cgKyBlZmZlY3RpdmVDaXR5RGVtYW5kICsgYWN0dWFsQ2hhcmdlS3cpO1xuICAgIHMuY3VydGFpbGVkS3cgPSBjdXJ0YWlsZWRLdztcbiAgICBzLmh1YlRocm91Z2hwdXRLdyA9IGJ1c0dlblN1cHBseSArIGJ1c1N0b3JhZ2VEaXNjaGFyZ2VLdztcblxuICAgIHMuZmxvd3MgPSB7XG4gICAgICBzb2xhclRvSHViOiBzLnNvbGFyQWN0aXZlS3csXG4gICAgICB3aW5kVG9IdWI6IHMud2luZEFjdGl2ZUt3LFxuICAgICAgYmFja3VwVG9IdWI6IHMuYmFja3VwS3csXG4gICAgICBodWJUb1N0b3JhZ2U6IGFjdHVhbENoYXJnZUt3ID4gMCA/IGFjdHVhbENoYXJnZUt3IDogLWJ1c1N0b3JhZ2VEaXNjaGFyZ2VLdyxcbiAgICAgIGh1YlRvSG9zcGl0YWw6IGJ1c0hvc3BpdGFsU3VwcGxpZWQsXG4gICAgICBodWJUb0NpdHk6IGJ1c0NpdHlTdXBwbGllZCxcbiAgICAgIHN0b3JhZ2VUb0hvc3BpdGFsOiB0aWVLdyxcbiAgICB9O1xuXG4gICAgcy5zdHJhaW5zID0ge1xuICAgICAgc29sYXI6IGMuY2xvdWRGYWN0b3IgPiAwLjM1LFxuICAgICAgd2luZDogZmFsc2UsXG4gICAgICBiYWNrdXA6IHN3LmJhY2t1cFRvR3JpZCxcbiAgICAgIHN0b3JhZ2U6IHMuc3RvcmVkS3doIDwgNDUgJiYgKHN3LnN0b3JhZ2VNb2RlID09PSAnZGlzY2hhcmdlJyB8fCBzdy5lbWVyZ2VuY3lUaWUpLFxuICAgICAgaHViOiBzLmh1YlRocm91Z2hwdXRLdyA+IEhVQl9SQVRFRF9LVyB8fCBjdXJ0YWlsZWRLdyA+IDc1LFxuICAgICAgaG9zcGl0YWw6IHMuaG9zcGl0YWxTdXBwbGllZEt3IDwgYy5ob3NwaXRhbEt3ICogMC45NSxcbiAgICAgIGNpdHk6IHMuY2l0eVN1cHBsaWVkS3cgPCBjLmNpdHlLdyAqIDAuODUsXG4gICAgfTtcbiAgfVxufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB0eXBlIHsgR3JpZEF1ZGlvIH0gZnJvbSAnLi4vYXVkaW8nO1xuaW1wb3J0IHR5cGUgeyBHcmlkU2ltdWxhdGlvbiB9IGZyb20gJy4uL3NpbSc7XG5pbXBvcnQgdHlwZSB7IFNpbVNuYXBzaG90LCBTd2l0Y2hTdGF0ZSB9IGZyb20gJy4uL3R5cGVzJztcblxudHlwZSBOb2RlSWQgPSAnc29sYXInIHwgJ3dpbmQnIHwgJ2JhY2t1cCcgfCAnaHViJyB8ICdzdG9yYWdlJyB8ICdob3NwaXRhbCcgfCAnY2l0eSc7XG5cbmludGVyZmFjZSBOb2RlTGF5b3V0IHtcbiAgaWQ6IE5vZGVJZDtcbiAgbGFiZWw6IHN0cmluZztcbiAgdGV4dHVyZTogc3RyaW5nO1xuICBueDogbnVtYmVyOyAvLyBub3JtYWxpemVkIDAuLjEgaW5zaWRlIHNhZmUgYm9hcmRcbiAgbnk6IG51bWJlcjtcbiAgY29sb3I6IG51bWJlcjtcbiAgY2xpY2tTd2l0Y2g/OiBrZXlvZiBTd2l0Y2hTdGF0ZTtcbn1cblxuaW50ZXJmYWNlIFN3aXRjaERlZiB7XG4gIGtleToga2V5b2YgU3dpdGNoU3RhdGU7XG4gIHBpcGVJZDogc3RyaW5nO1xuICB0OiBudW1iZXI7IC8vIDAuLjEgYWxvbmcgcGlwZSBwYXRoXG59XG5cbmludGVyZmFjZSBQaXBlRGVmIHtcbiAgaWQ6IHN0cmluZztcbiAgZnJvbTogTm9kZUlkO1xuICB0bzogTm9kZUlkO1xuICBjb2xvcjogbnVtYmVyO1xuICB3YXlwb2ludHM6IChheDogbnVtYmVyLCBheTogbnVtYmVyLCBieDogbnVtYmVyLCBieTogbnVtYmVyKSA9PiBBcnJheTx7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0+O1xufVxuXG5jb25zdCBOT0RFUzogTm9kZUxheW91dFtdID0gW1xuICB7IGlkOiAnc29sYXInLCBsYWJlbDogJ1NPTEFSIEFSUkFZJywgdGV4dHVyZTogJ3NvbGFyX2FycmF5Jywgbng6IDAuMTQsIG55OiAwLjIwLCBjb2xvcjogMHhmYmJmMjQsIGNsaWNrU3dpdGNoOiAnc29sYXJUb0dyaWQnIH0sXG4gIHsgaWQ6ICd3aW5kJywgbGFiZWw6ICdXSU5EIEZBUk0nLCB0ZXh0dXJlOiAnd2luZF9mYXJtJywgbng6IDAuMTQsIG55OiAwLjUyLCBjb2xvcjogMHgyMmQzZWUsIGNsaWNrU3dpdGNoOiAnd2luZFRvR3JpZCcgfSxcbiAgeyBpZDogJ2JhY2t1cCcsIGxhYmVsOiAnRkFTVCBCQUNLVVAnLCB0ZXh0dXJlOiAnYmFja3VwX2dlbicsIG54OiAwLjE0LCBueTogMC44MywgY29sb3I6IDB4Zjk3MzE2LCBjbGlja1N3aXRjaDogJ2JhY2t1cFRvR3JpZCcgfSxcbiAgeyBpZDogJ2h1YicsIGxhYmVsOiAnTUFJTiBTVUJTVEFUSU9OJywgdGV4dHVyZTogJ3N1YnN0YXRpb25faHViJywgbng6IDAuNTAsIG55OiAwLjQ0LCBjb2xvcjogMHgzOGJkZjggfSxcbiAgeyBpZDogJ3N0b3JhZ2UnLCBsYWJlbDogJ0hZRFJPLUJBVFRFUlknLCB0ZXh0dXJlOiAnYmF0dGVyeV9oeWRybycsIG54OiAwLjUwLCBueTogMC44MiwgY29sb3I6IDB4MzRkMzk5LCBjbGlja1N3aXRjaDogJ3N0b3JhZ2VNb2RlJyB9LFxuICB7IGlkOiAnaG9zcGl0YWwnLCBsYWJlbDogJ0NSSVRJQ0FMIEhPU1BJVEFMJywgdGV4dHVyZTogJ2hvc3BpdGFsJywgbng6IDAuODYsIG55OiAwLjI4LCBjb2xvcjogMHhmNDNmNWUgfSxcbiAgeyBpZDogJ2NpdHknLCBsYWJlbDogJ0NJVFkgRElTVFJJQ1QnLCB0ZXh0dXJlOiAnY2l0eV9kaXN0cmljdCcsIG54OiAwLjg2LCBueTogMC43MiwgY29sb3I6IDB4YzA4NGZjLCBjbGlja1N3aXRjaDogJ2NpdHlGZWVkZXInIH0sXG5dO1xuXG5jb25zdCBQSVBFUzogUGlwZURlZltdID0gW1xuICB7XG4gICAgaWQ6ICdzb2xhclRvSHViJyxcbiAgICBmcm9tOiAnc29sYXInLFxuICAgIHRvOiAnaHViJyxcbiAgICBjb2xvcjogMHhmYmJmMjQsXG4gICAgd2F5cG9pbnRzOiAoYXgsIGF5LCBieCwgYnkpID0+IFtcbiAgICAgIHsgeDogYXgsIHk6IGF5IH0sXG4gICAgICB7IHg6IGF4ICsgKGJ4IC0gYXgpICogMC41NSwgeTogYXkgfSxcbiAgICAgIHsgeDogYXggKyAoYnggLSBheCkgKiAwLjU1LCB5OiBieSAtIDIyIH0sXG4gICAgICB7IHg6IGJ4LCB5OiBieSAtIDIyIH0sXG4gICAgXSxcbiAgfSxcbiAge1xuICAgIGlkOiAnd2luZFRvSHViJyxcbiAgICBmcm9tOiAnd2luZCcsXG4gICAgdG86ICdodWInLFxuICAgIGNvbG9yOiAweDIyZDNlZSxcbiAgICB3YXlwb2ludHM6IChheCwgYXksIGJ4LCBieSkgPT4gW1xuICAgICAgeyB4OiBheCwgeTogYXkgfSxcbiAgICAgIHsgeDogYXggKyAoYnggLSBheCkgKiAwLjUsIHk6IGF5IH0sXG4gICAgICB7IHg6IGF4ICsgKGJ4IC0gYXgpICogMC41LCB5OiBieSB9LFxuICAgICAgeyB4OiBieCwgeTogYnkgfSxcbiAgICBdLFxuICB9LFxuICB7XG4gICAgaWQ6ICdiYWNrdXBUb0h1YicsXG4gICAgZnJvbTogJ2JhY2t1cCcsXG4gICAgdG86ICdodWInLFxuICAgIGNvbG9yOiAweGY5NzMxNixcbiAgICB3YXlwb2ludHM6IChheCwgYXksIGJ4LCBieSkgPT4gW1xuICAgICAgeyB4OiBheCwgeTogYXkgfSxcbiAgICAgIHsgeDogYXggKyAoYnggLSBheCkgKiAwLjU1LCB5OiBheSB9LFxuICAgICAgeyB4OiBheCArIChieCAtIGF4KSAqIDAuNTUsIHk6IGJ5ICsgMjIgfSxcbiAgICAgIHsgeDogYngsIHk6IGJ5ICsgMjIgfSxcbiAgICBdLFxuICB9LFxuICB7XG4gICAgaWQ6ICdodWJUb1N0b3JhZ2UnLFxuICAgIGZyb206ICdodWInLFxuICAgIHRvOiAnc3RvcmFnZScsXG4gICAgY29sb3I6IDB4MzRkMzk5LFxuICAgIHdheXBvaW50czogKGF4LCBheSwgYngsIGJ5KSA9PiBbXG4gICAgICB7IHg6IGF4LCB5OiBheSB9LFxuICAgICAgeyB4OiBieCwgeTogYnkgfSxcbiAgICBdLFxuICB9LFxuICB7XG4gICAgaWQ6ICdodWJUb0hvc3BpdGFsJyxcbiAgICBmcm9tOiAnaHViJyxcbiAgICB0bzogJ2hvc3BpdGFsJyxcbiAgICBjb2xvcjogMHhmNDNmNWUsXG4gICAgd2F5cG9pbnRzOiAoYXgsIGF5LCBieCwgYnkpID0+IFtcbiAgICAgIHsgeDogYXgsIHk6IGF5IC0gMTYgfSxcbiAgICAgIHsgeDogYXggKyAoYnggLSBheCkgKiAwLjQ1LCB5OiBheSAtIDE2IH0sXG4gICAgICB7IHg6IGF4ICsgKGJ4IC0gYXgpICogMC40NSwgeTogYnkgfSxcbiAgICAgIHsgeDogYngsIHk6IGJ5IH0sXG4gICAgXSxcbiAgfSxcbiAge1xuICAgIGlkOiAnaHViVG9DaXR5JyxcbiAgICBmcm9tOiAnaHViJyxcbiAgICB0bzogJ2NpdHknLFxuICAgIGNvbG9yOiAweGMwODRmYyxcbiAgICB3YXlwb2ludHM6IChheCwgYXksIGJ4LCBieSkgPT4gW1xuICAgICAgeyB4OiBheCwgeTogYXkgKyAxNiB9LFxuICAgICAgeyB4OiBheCArIChieCAtIGF4KSAqIDAuNDUsIHk6IGF5ICsgMTYgfSxcbiAgICAgIHsgeDogYXggKyAoYnggLSBheCkgKiAwLjQ1LCB5OiBieSB9LFxuICAgICAgeyB4OiBieCwgeTogYnkgfSxcbiAgICBdLFxuICB9LFxuICB7XG4gICAgaWQ6ICdzdG9yYWdlVG9Ib3NwaXRhbCcsXG4gICAgZnJvbTogJ3N0b3JhZ2UnLFxuICAgIHRvOiAnaG9zcGl0YWwnLFxuICAgIGNvbG9yOiAweDM0ZDM5OSxcbiAgICB3YXlwb2ludHM6IChheCwgYXksIGJ4LCBieSkgPT4gW1xuICAgICAgeyB4OiBheCArIDI0LCB5OiBheSB9LFxuICAgICAgeyB4OiBheCArIChieCAtIGF4KSAqIDAuNTIsIHk6IGF5IH0sXG4gICAgICB7IHg6IGF4ICsgKGJ4IC0gYXgpICogMC41MiwgeTogYnkgKyAyNiB9LFxuICAgICAgeyB4OiBieCwgeTogYnkgKyAyNiB9LFxuICAgIF0sXG4gIH0sXG5dO1xuXG5jb25zdCBTV0lUQ0hfREVGUzogU3dpdGNoRGVmW10gPSBbXG4gIHsga2V5OiAnc29sYXJUb0dyaWQnLCBwaXBlSWQ6ICdzb2xhclRvSHViJywgdDogMC4zNCB9LFxuICB7IGtleTogJ3dpbmRUb0dyaWQnLCBwaXBlSWQ6ICd3aW5kVG9IdWInLCB0OiAwLjM2IH0sXG4gIHsga2V5OiAnYmFja3VwVG9HcmlkJywgcGlwZUlkOiAnYmFja3VwVG9IdWInLCB0OiAwLjM0IH0sXG4gIHsga2V5OiAnc3RvcmFnZU1vZGUnLCBwaXBlSWQ6ICdodWJUb1N0b3JhZ2UnLCB0OiAwLjUwIH0sXG4gIHsga2V5OiAnY2l0eUZlZWRlcicsIHBpcGVJZDogJ2h1YlRvQ2l0eScsIHQ6IDAuNjggfSxcbiAgeyBrZXk6ICdlbWVyZ2VuY3lUaWUnLCBwaXBlSWQ6ICdzdG9yYWdlVG9Ib3NwaXRhbCcsIHQ6IDAuMzIgfSxcbl07XG5cbmludGVyZmFjZSBOb2RlVmlzdWFsIHtcbiAgZGVmOiBOb2RlTGF5b3V0O1xuICBzcHJpdGU6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgdGl0bGVUZXh0OiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgdmFsdWVUZXh0OiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgYmFkZ2VCZzogUGhhc2VyLkdhbWVPYmplY3RzLlJlY3RhbmdsZTtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHJhZGl1czogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgU3dpdGNoVmlzdWFsIHtcbiAgZGVmOiBTd2l0Y2hEZWY7XG4gIGNvbnRhaW5lcjogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgYmc6IFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGU7XG4gIGxhYmVsOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbn1cblxuZXhwb3J0IGNsYXNzIEdyaWRTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHByaXZhdGUgc2ltITogR3JpZFNpbXVsYXRpb247XG4gIHByaXZhdGUgYXVkaW8hOiBHcmlkQXVkaW87XG4gIHByaXZhdGUgb25GcmFtZVVwZGF0ZSE6IChzbmFwOiBTaW1TbmFwc2hvdCkgPT4gdm9pZDtcblxuICBwcml2YXRlIGJnSW1hZ2UhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgcGlwZUdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSByaW5nR2Z4ITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIGNsb3VkR2Z4ITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIHdhcm5HZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG5cbiAgcHJpdmF0ZSBub2RlVmlzdWFscyA9IG5ldyBNYXA8Tm9kZUlkLCBOb2RlVmlzdWFsPigpO1xuICBwcml2YXRlIHN3aXRjaFZpc3VhbHMgPSBuZXcgTWFwPGtleW9mIFN3aXRjaFN0YXRlLCBTd2l0Y2hWaXN1YWw+KCk7XG4gIHByaXZhdGUgcGlwZVBhdGhzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5PHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfT4+KCk7XG5cbiAgcHJpdmF0ZSBhbmltVGltZSA9IDA7XG4gIHByaXZhdGUgcmVzaXplSGFuZGxlcj86IChnYW1lU2l6ZTogUGhhc2VyLlN0cnVjdHMuU2l6ZSkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcignR3JpZFNjZW5lJyk7XG4gIH1cblxuICBpbml0KGRhdGE6IHtcbiAgICBzaW06IEdyaWRTaW11bGF0aW9uO1xuICAgIGF1ZGlvOiBHcmlkQXVkaW87XG4gICAgb25GcmFtZVVwZGF0ZTogKHNuYXA6IFNpbVNuYXBzaG90KSA9PiB2b2lkO1xuICB9KTogdm9pZCB7XG4gICAgdGhpcy5zaW0gPSBkYXRhLnNpbTtcbiAgICB0aGlzLmF1ZGlvID0gZGF0YS5hdWRpbztcbiAgICB0aGlzLm9uRnJhbWVVcGRhdGUgPSBkYXRhLm9uRnJhbWVVcGRhdGU7XG4gIH1cblxuICBwcmVsb2FkKCk6IHZvaWQge1xuICAgIHRoaXMubG9hZC5pbWFnZSgnZ3JpZF9iZycsICdhc3NldHMvYmFja2dyb3VuZHMvZ3JpZF9iZy5wbmcnKTtcbiAgICBmb3IgKGNvbnN0IG4gb2YgTk9ERVMpIHtcbiAgICAgIHRoaXMubG9hZC5pbWFnZShuLnRleHR1cmUsIGBhc3NldHMvc3ByaXRlcy8ke24udGV4dHVyZX0ucG5nYCk7XG4gICAgfVxuICB9XG5cbiAgY3JlYXRlKCk6IHZvaWQge1xuICAgIHRoaXMubm9kZVZpc3VhbHMuY2xlYXIoKTtcbiAgICB0aGlzLnN3aXRjaFZpc3VhbHMuY2xlYXIoKTtcbiAgICB0aGlzLnBpcGVQYXRocy5jbGVhcigpO1xuICAgIHRoaXMuYW5pbVRpbWUgPSAwO1xuXG4gICAgLy8gQmFja2dyb3VuZCBpbWFnZVxuICAgIHRoaXMuYmdJbWFnZSA9IHRoaXMuYWRkLmltYWdlKDAsIDAsICdncmlkX2JnJykuc2V0T3JpZ2luKDAuNSwgMC41KS5zZXREZXB0aCgwKTtcblxuICAgIC8vIExheWVyZWQgZ3JhcGhpY3NcbiAgICB0aGlzLnBpcGVHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDIpO1xuICAgIHRoaXMucmluZ0dmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoNCk7XG4gICAgdGhpcy5jbG91ZEdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoOCk7XG4gICAgdGhpcy53YXJuR2Z4ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCgxMCk7XG5cbiAgICAvLyBDcmVhdGUgZmFjaWxpdHkgbm9kZXNcbiAgICBmb3IgKGNvbnN0IGRlZiBvZiBOT0RFUykge1xuICAgICAgY29uc3Qgc3ByaXRlID0gdGhpcy5hZGRcbiAgICAgICAgLmltYWdlKDAsIDAsIGRlZi50ZXh0dXJlKVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KVxuICAgICAgICAuc2V0RGVwdGgoNSlcbiAgICAgICAgLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogQm9vbGVhbihkZWYuY2xpY2tTd2l0Y2gpIH0pO1xuXG4gICAgICBpZiAoZGVmLmNsaWNrU3dpdGNoKSB7XG4gICAgICAgIGNvbnN0IHN3S2V5ID0gZGVmLmNsaWNrU3dpdGNoO1xuICAgICAgICBzcHJpdGUub24oJ3BvaW50ZXJkb3duJywgKCkgPT4ge1xuICAgICAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kUGxheUJnbSgpO1xuICAgICAgICAgIHRoaXMuc2ltLnRvZ2dsZVN3aXRjaChzd0tleSk7XG4gICAgICAgICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgICAgICAgIHRhcmdldHM6IHNwcml0ZSxcbiAgICAgICAgICAgIHNjYWxlWDogc3ByaXRlLnNjYWxlWCAqIDAuOTIsXG4gICAgICAgICAgICBzY2FsZVk6IHNwcml0ZS5zY2FsZVkgKiAwLjkyLFxuICAgICAgICAgICAgZHVyYXRpb246IDY1LFxuICAgICAgICAgICAgeW95bzogdHJ1ZSxcbiAgICAgICAgICB9KTtcbiAgICAgICAgfSk7XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IGJhZGdlQmcgPSB0aGlzLmFkZFxuICAgICAgICAucmVjdGFuZ2xlKDAsIDAsIDEyNiwgMzQsIDB4MDkxMzI0LCAwLjkpXG4gICAgICAgIC5zZXRTdHJva2VTdHlsZSgxLCBkZWYuY29sb3IsIDAuNTUpXG4gICAgICAgIC5zZXREZXB0aCg2KTtcblxuICAgICAgY29uc3QgdGl0bGVUZXh0ID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMCwgZGVmLmxhYmVsLCB7XG4gICAgICAgICAgZm9udEZhbWlseTogJ1wiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWYnLFxuICAgICAgICAgIGZvbnRTaXplOiAnMTBweCcsXG4gICAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgICAgY29sb3I6ICcjOWZiN2Q0JyxcbiAgICAgICAgfSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSlcbiAgICAgICAgLnNldERlcHRoKDcpO1xuXG4gICAgICBjb25zdCB2YWx1ZVRleHQgPSB0aGlzLmFkZFxuICAgICAgICAudGV4dCgwLCAwLCAnMCBrVycsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiAnXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZScsXG4gICAgICAgICAgZm9udFNpemU6ICcxMnB4JyxcbiAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgICBjb2xvcjogJyNmOGZhZmMnLFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KVxuICAgICAgICAuc2V0RGVwdGgoNyk7XG5cbiAgICAgIHRoaXMubm9kZVZpc3VhbHMuc2V0KGRlZi5pZCwge1xuICAgICAgICBkZWYsXG4gICAgICAgIHNwcml0ZSxcbiAgICAgICAgdGl0bGVUZXh0LFxuICAgICAgICB2YWx1ZVRleHQsXG4gICAgICAgIGJhZGdlQmcsXG4gICAgICAgIHg6IDAsXG4gICAgICAgIHk6IDAsXG4gICAgICAgIHJhZGl1czogNDQsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBDcmVhdGUgaW50ZXJhY3RpdmUgY2lyY3VpdCBicmVha2VyIHN3aXRjaGVzIG9uIHBpcGVzXG4gICAgZm9yIChjb25zdCBzZGVmIG9mIFNXSVRDSF9ERUZTKSB7XG4gICAgICBjb25zdCBjb250YWluZXIgPSB0aGlzLmFkZC5jb250YWluZXIoMCwgMCkuc2V0RGVwdGgoOSk7XG4gICAgICBjb25zdCBiZyA9IHRoaXMuYWRkXG4gICAgICAgIC5yZWN0YW5nbGUoMCwgMCwgNzQsIDI4LCAweDBiMTcyYiwgMC45NilcbiAgICAgICAgLnNldFN0cm9rZVN0eWxlKDIsIDB4MzhiZGY4LCAwLjg1KTtcbiAgICAgIGNvbnN0IGxhYmVsID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMCwgJ09OJywge1xuICAgICAgICAgIGZvbnRGYW1pbHk6ICdcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgICBmb250U2l6ZTogJzExcHgnLFxuICAgICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICAgIGNvbG9yOiAnI2Y4ZmFmYycsXG4gICAgICAgIH0pXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpO1xuXG4gICAgICBjb250YWluZXIuYWRkKFtiZywgbGFiZWxdKTtcbiAgICAgIGNvbnRhaW5lci5zZXRTaXplKDc4LCAzNCk7XG4gICAgICBjb250YWluZXIuc2V0SW50ZXJhY3RpdmUoeyB1c2VIYW5kQ3Vyc29yOiB0cnVlIH0pO1xuICAgICAgY29udGFpbmVyLm9uKCdwb2ludGVyZG93bicsICgpID0+IHtcbiAgICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRQbGF5QmdtKCk7XG4gICAgICAgIHRoaXMuc2ltLnRvZ2dsZVN3aXRjaChzZGVmLmtleSk7XG4gICAgICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICAgICAgdGFyZ2V0czogY29udGFpbmVyLFxuICAgICAgICAgIHNjYWxlWDogMC45LFxuICAgICAgICAgIHNjYWxlWTogMC45LFxuICAgICAgICAgIGR1cmF0aW9uOiA2MCxcbiAgICAgICAgICB5b3lvOiB0cnVlLFxuICAgICAgICB9KTtcbiAgICAgIH0pO1xuXG4gICAgICB0aGlzLnN3aXRjaFZpc3VhbHMuc2V0KHNkZWYua2V5LCB7IGRlZjogc2RlZiwgY29udGFpbmVyLCBiZywgbGFiZWwgfSk7XG4gICAgfVxuXG4gICAgdGhpcy5sYXlvdXRCb2FyZCh0aGlzLnNjYWxlLndpZHRoLCB0aGlzLnNjYWxlLmhlaWdodCk7XG5cbiAgICB0aGlzLnJlc2l6ZUhhbmRsZXIgPSAoZ2FtZVNpemU6IFBoYXNlci5TdHJ1Y3RzLlNpemUpID0+IHtcbiAgICAgIHRoaXMubGF5b3V0Qm9hcmQoZ2FtZVNpemUud2lkdGgsIGdhbWVTaXplLmhlaWdodCk7XG4gICAgfTtcbiAgICB0aGlzLnNjYWxlLm9uKCdyZXNpemUnLCB0aGlzLnJlc2l6ZUhhbmRsZXIpO1xuICAgIHRoaXMuZXZlbnRzLm9uY2UoJ3NodXRkb3duJywgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMucmVzaXplSGFuZGxlcikge1xuICAgICAgICB0aGlzLnNjYWxlLm9mZigncmVzaXplJywgdGhpcy5yZXNpemVIYW5kbGVyKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgbGF5b3V0Qm9hcmQod2lkdGg6IG51bWJlciwgaGVpZ2h0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCB3ID0gTWF0aC5tYXgoMzIwLCB3aWR0aCk7XG4gICAgY29uc3QgaCA9IE1hdGgubWF4KDI0MCwgaGVpZ2h0KTtcblxuICAgIC8vIENvdmVyIGJhY2tncm91bmQgcHJvcG9ydGlvbmFsbHlcbiAgICBjb25zdCBiZ1NjYWxlID0gTWF0aC5tYXgodyAvIDIwNDgsIGggLyAxMDI0KTtcbiAgICB0aGlzLmJnSW1hZ2Uuc2V0UG9zaXRpb24odyAqIDAuNSwgaCAqIDAuNSkuc2V0U2NhbGUoYmdTY2FsZSk7XG5cbiAgICAvLyBTYWZlIGJvYXJkIHJlY3RhbmdsZSBjbGVhciBvZiB0b3AgSFVEIGFuZCBib3R0b20gZG9ja1xuICAgIGNvbnN0IGNvbXBhY3QgPSBoIDwgNDgwO1xuICAgIGNvbnN0IHRvcFNhZmUgPSBjb21wYWN0ID8gNjQgOiA4ODtcbiAgICBjb25zdCBib3R0b21TYWZlID0gY29tcGFjdCA/IDgyIDogODI7XG4gICAgY29uc3Qgc2lkZVNhZmUgPSBjb21wYWN0ID8gMjIgOiA0NDtcblxuICAgIGNvbnN0IGJvYXJkVyA9IE1hdGgubWF4KDI2MCwgdyAtIHNpZGVTYWZlICogMik7XG4gICAgY29uc3QgYm9hcmRIID0gTWF0aC5tYXgoMTgwLCBoIC0gdG9wU2FmZSAtIGJvdHRvbVNhZmUpO1xuXG4gICAgY29uc3Qgc3ByaXRlUHggPSBQaGFzZXIuTWF0aC5DbGFtcChNYXRoLm1pbihib2FyZFcgKiAwLjEwNSwgYm9hcmRIICogMC4yMSksIDU0LCAxMDgpO1xuICAgIGNvbnN0IHJhZGl1cyA9IHNwcml0ZVB4ICogMC41NjtcbiAgICBjb25zdCBiYWRnZVcgPSBjb21wYWN0ID8gMTA0IDogMTMyO1xuICAgIGNvbnN0IGJhZGdlSCA9IGNvbXBhY3QgPyAyOCA6IDM0O1xuXG4gICAgZm9yIChjb25zdCBudiBvZiB0aGlzLm5vZGVWaXN1YWxzLnZhbHVlcygpKSB7XG4gICAgICBudi54ID0gc2lkZVNhZmUgKyBudi5kZWYubnggKiBib2FyZFc7XG4gICAgICBudi55ID0gdG9wU2FmZSArIG52LmRlZi5ueSAqIGJvYXJkSDtcbiAgICAgIG52LnJhZGl1cyA9IHJhZGl1cztcblxuICAgICAgbnYuc3ByaXRlLnNldFBvc2l0aW9uKG52LngsIG52LnkpLnNldERpc3BsYXlTaXplKHNwcml0ZVB4LCBzcHJpdGVQeCk7XG4gICAgICBjb25zdCBvZmZzZXQgPSByYWRpdXMgKyAoY29tcGFjdCA/IDE1IDogMjEpO1xuICAgICAgY29uc3QgYmFkZ2VZID0gbnYuZGVmLmlkID09PSAnaHViJyA/IG52LnkgLSBvZmZzZXQgOiBudi55ICsgb2Zmc2V0O1xuICAgICAgbnYuYmFkZ2VCZy5zZXRQb3NpdGlvbihudi54LCBiYWRnZVkpLnNldFNpemUoYmFkZ2VXLCBiYWRnZUgpO1xuICAgICAgbnYudGl0bGVUZXh0XG4gICAgICAgIC5zZXRQb3NpdGlvbihudi54LCBiYWRnZVkgLSAoY29tcGFjdCA/IDYgOiA4KSlcbiAgICAgICAgLnNldEZvbnRTaXplKGNvbXBhY3QgPyAnOXB4JyA6ICcxMHB4Jyk7XG4gICAgICBudi52YWx1ZVRleHRcbiAgICAgICAgLnNldFBvc2l0aW9uKG52LngsIGJhZGdlWSArIChjb21wYWN0ID8gNiA6IDgpKVxuICAgICAgICAuc2V0Rm9udFNpemUoY29tcGFjdCA/ICcxMHB4JyA6ICcxMnB4Jyk7XG4gICAgfVxuXG4gICAgLy8gUmVjb21wdXRlIHBpcGUgd2F5cG9pbnRzICYgc3dpdGNoIHBvc2l0aW9uc1xuICAgIGZvciAoY29uc3QgcCBvZiBQSVBFUykge1xuICAgICAgY29uc3QgYSA9IHRoaXMubm9kZVZpc3VhbHMuZ2V0KHAuZnJvbSkhO1xuICAgICAgY29uc3QgYiA9IHRoaXMubm9kZVZpc3VhbHMuZ2V0KHAudG8pITtcbiAgICAgIGNvbnN0IHB0cyA9IHAud2F5cG9pbnRzKGEueCwgYS55LCBiLngsIGIueSk7XG4gICAgICB0aGlzLnBpcGVQYXRocy5zZXQocC5pZCwgcHRzKTtcbiAgICB9XG5cbiAgICBmb3IgKGNvbnN0IHN2IG9mIHRoaXMuc3dpdGNoVmlzdWFscy52YWx1ZXMoKSkge1xuICAgICAgY29uc3QgcHRzID0gdGhpcy5waXBlUGF0aHMuZ2V0KHN2LmRlZi5waXBlSWQpO1xuICAgICAgaWYgKCFwdHMpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgcG9zID0gdGhpcy5zYW1wbGVQb2x5bGluZShwdHMsIHN2LmRlZi50KTtcbiAgICAgIHN2LmNvbnRhaW5lci5zZXRQb3NpdGlvbihwb3MueCwgcG9zLnkpO1xuICAgICAgY29uc3Qgc3dTY2FsZSA9IGNvbXBhY3QgPyAwLjg1IDogMTtcbiAgICAgIHN2LmNvbnRhaW5lci5zZXRTY2FsZShzd1NjYWxlKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNhbXBsZVBvbHlsaW5lKFxuICAgIHB0czogQXJyYXk8eyB4OiBudW1iZXI7IHk6IG51bWJlciB9PixcbiAgICB0OiBudW1iZXIsXG4gICk6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB7XG4gICAgaWYgKHB0cy5sZW5ndGggPT09IDApIHJldHVybiB7IHg6IDAsIHk6IDAgfTtcbiAgICBpZiAocHRzLmxlbmd0aCA9PT0gMSkgcmV0dXJuIHB0c1swXTtcbiAgICBsZXQgdG90YWwgPSAwO1xuICAgIGNvbnN0IHNlZ3M6IG51bWJlcltdID0gW107XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBwdHMubGVuZ3RoIC0gMTsgaSsrKSB7XG4gICAgICBjb25zdCBkID0gUGhhc2VyLk1hdGguRGlzdGFuY2UuQmV0d2VlbihwdHNbaV0ueCwgcHRzW2ldLnksIHB0c1tpICsgMV0ueCwgcHRzW2kgKyAxXS55KTtcbiAgICAgIHNlZ3MucHVzaChkKTtcbiAgICAgIHRvdGFsICs9IGQ7XG4gICAgfVxuICAgIGlmICh0b3RhbCA8PSAwLjAwMSkgcmV0dXJuIHB0c1swXTtcbiAgICBsZXQgdGFyZ2V0ID0gUGhhc2VyLk1hdGguQ2xhbXAodCwgMCwgMSkgKiB0b3RhbDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHNlZ3MubGVuZ3RoOyBpKyspIHtcbiAgICAgIGlmICh0YXJnZXQgPD0gc2Vnc1tpXSB8fCBpID09PSBzZWdzLmxlbmd0aCAtIDEpIHtcbiAgICAgICAgY29uc3QgbG9jYWxUID0gc2Vnc1tpXSA+IDAgPyB0YXJnZXQgLyBzZWdzW2ldIDogMDtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICB4OiBQaGFzZXIuTWF0aC5MaW5lYXIocHRzW2ldLngsIHB0c1tpICsgMV0ueCwgbG9jYWxUKSxcbiAgICAgICAgICB5OiBQaGFzZXIuTWF0aC5MaW5lYXIocHRzW2ldLnksIHB0c1tpICsgMV0ueSwgbG9jYWxUKSxcbiAgICAgICAgfTtcbiAgICAgIH1cbiAgICAgIHRhcmdldCAtPSBzZWdzW2ldO1xuICAgIH1cbiAgICByZXR1cm4gcHRzW3B0cy5sZW5ndGggLSAxXTtcbiAgfVxuXG4gIHVwZGF0ZShfdGltZTogbnVtYmVyLCBkZWx0YTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHRTZWMgPSBNYXRoLm1pbigwLjEsIGRlbHRhIC8gMTAwMCk7XG4gICAgdGhpcy5hbmltVGltZSArPSBkdFNlYztcblxuICAgIHRoaXMuc2ltLnN0ZXAoZHRTZWMpO1xuICAgIGNvbnN0IHNuYXAgPSB0aGlzLnNpbS5nZXRTbmFwc2hvdCgpO1xuXG4gICAgdGhpcy5yZW5kZXJQaXBlcyhzbmFwKTtcbiAgICB0aGlzLnJlbmRlck5vZGVSaW5nc0FuZExhYmVscyhzbmFwKTtcbiAgICB0aGlzLnJlbmRlclN3aXRjaGVzKHNuYXApO1xuICAgIHRoaXMucmVuZGVyU3Rvcm1DbG91ZHMoc25hcCk7XG4gICAgdGhpcy5yZW5kZXJXYXJuaW5ncyhzbmFwKTtcblxuICAgIHRoaXMub25GcmFtZVVwZGF0ZShzbmFwKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyUGlwZXMoc25hcDogU2ltU25hcHNob3QpOiB2b2lkIHtcbiAgICBjb25zdCBnID0gdGhpcy5waXBlR2Z4O1xuICAgIGcuY2xlYXIoKTtcblxuICAgIGNvbnN0IGZsb3dNYXA6IFJlY29yZDxzdHJpbmcsIG51bWJlcj4gPSB7XG4gICAgICBzb2xhclRvSHViOiBzbmFwLmZsb3dzLnNvbGFyVG9IdWIsXG4gICAgICB3aW5kVG9IdWI6IHNuYXAuZmxvd3Mud2luZFRvSHViLFxuICAgICAgYmFja3VwVG9IdWI6IHNuYXAuZmxvd3MuYmFja3VwVG9IdWIsXG4gICAgICBodWJUb1N0b3JhZ2U6IHNuYXAuZmxvd3MuaHViVG9TdG9yYWdlLFxuICAgICAgaHViVG9Ib3NwaXRhbDogc25hcC5mbG93cy5odWJUb0hvc3BpdGFsLFxuICAgICAgaHViVG9DaXR5OiBzbmFwLmZsb3dzLmh1YlRvQ2l0eSxcbiAgICAgIHN0b3JhZ2VUb0hvc3BpdGFsOiBzbmFwLmZsb3dzLnN0b3JhZ2VUb0hvc3BpdGFsLFxuICAgIH07XG5cbiAgICBjb25zdCBlbmFibGVkTWFwOiBSZWNvcmQ8c3RyaW5nLCBib29sZWFuPiA9IHtcbiAgICAgIHNvbGFyVG9IdWI6IHNuYXAuc3dpdGNoZXMuc29sYXJUb0dyaWQsXG4gICAgICB3aW5kVG9IdWI6IHNuYXAuc3dpdGNoZXMud2luZFRvR3JpZCxcbiAgICAgIGJhY2t1cFRvSHViOiBzbmFwLnN3aXRjaGVzLmJhY2t1cFRvR3JpZCxcbiAgICAgIGh1YlRvU3RvcmFnZTogc25hcC5zd2l0Y2hlcy5zdG9yYWdlTW9kZSAhPT0gJ2hvbGQnLFxuICAgICAgaHViVG9Ib3NwaXRhbDogdHJ1ZSxcbiAgICAgIGh1YlRvQ2l0eTogc25hcC5zd2l0Y2hlcy5jaXR5RmVlZGVyICE9PSAnb2ZmJyxcbiAgICAgIHN0b3JhZ2VUb0hvc3BpdGFsOiBzbmFwLnN3aXRjaGVzLmVtZXJnZW5jeVRpZSxcbiAgICB9O1xuXG4gICAgZm9yIChjb25zdCBwIG9mIFBJUEVTKSB7XG4gICAgICBjb25zdCBwdHMgPSB0aGlzLnBpcGVQYXRocy5nZXQocC5pZCk7XG4gICAgICBpZiAoIXB0cyB8fCBwdHMubGVuZ3RoIDwgMikgY29udGludWU7XG5cbiAgICAgIGNvbnN0IHJhd0Zsb3cgPSBzbmFwLnNjcmVlbiA9PT0gJ3RpdGxlJyA/IDE0MCA6IGZsb3dNYXBbcC5pZF0gPz8gMDtcbiAgICAgIGNvbnN0IGFic0Zsb3cgPSBNYXRoLmFicyhyYXdGbG93KTtcbiAgICAgIGNvbnN0IGlzRW5hYmxlZCA9IHNuYXAuc2NyZWVuID09PSAndGl0bGUnID8gdHJ1ZSA6IGVuYWJsZWRNYXBbcC5pZF07XG4gICAgICBjb25zdCBhY3RpdmUgPSBpc0VuYWJsZWQgJiYgYWJzRmxvdyA+IDI7XG5cbiAgICAgIC8vIFBpcGUgY2FzaW5nXG4gICAgICBnLmxpbmVTdHlsZSgxMCwgMHgwYjE2MjgsIDAuOSk7XG4gICAgICB0aGlzLnN0cm9rZVBhdGgoZywgcHRzKTtcblxuICAgICAgaWYgKCFpc0VuYWJsZWQpIHtcbiAgICAgICAgZy5saW5lU3R5bGUoMi41LCAweDMzNDE1NSwgMC40NSk7XG4gICAgICAgIHRoaXMuc3Ryb2tlUGF0aChnLCBwdHMpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gT3V0ZXIgZ2xvd1xuICAgICAgY29uc3QgZ2xvd0FscGhhID0gYWN0aXZlID8gUGhhc2VyLk1hdGguQ2xhbXAoMC4xOCArIChhYnNGbG93IC8gMzQwKSAqIDAuMzUsIDAuMTgsIDAuNTUpIDogMC4xO1xuICAgICAgY29uc3QgZ2xvd1dpZHRoID0gYWN0aXZlID8gUGhhc2VyLk1hdGguQ2xhbXAoNyArIChhYnNGbG93IC8gMzAwKSAqIDYsIDcsIDEzKSA6IDU7XG4gICAgICBnLmxpbmVTdHlsZShnbG93V2lkdGgsIHAuY29sb3IsIGdsb3dBbHBoYSk7XG4gICAgICB0aGlzLnN0cm9rZVBhdGgoZywgcHRzKTtcblxuICAgICAgLy8gQ29yZSBjb25kdWl0IGxpbmVcbiAgICAgIGcubGluZVN0eWxlKGFjdGl2ZSA/IDMuMiA6IDIsIHAuY29sb3IsIGFjdGl2ZSA/IDAuOTUgOiAwLjM1KTtcbiAgICAgIHRoaXMuc3Ryb2tlUGF0aChnLCBwdHMpO1xuXG4gICAgICAvLyBBbmltYXRlZCBkaXJlY3Rpb25hbCBlbmVyZ3kgcHVsc2VzXG4gICAgICBpZiAoYWN0aXZlKSB7XG4gICAgICAgIGNvbnN0IGRpciA9IHJhd0Zsb3cgPj0gMCA/IDEgOiAtMTtcbiAgICAgICAgY29uc3Qgc3BlZWQgPSAwLjIyICsgTWF0aC5taW4oMC42NSwgYWJzRmxvdyAvIDQyMCk7XG4gICAgICAgIGNvbnN0IGNvdW50ID0gTWF0aC5tYXgoMiwgTWF0aC5taW4oNywgTWF0aC5jZWlsKGFic0Zsb3cgLyA2MCkpKTtcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICAgICAgbGV0IHQgPSAodGhpcy5hbmltVGltZSAqIHNwZWVkICogZGlyICsgaSAvIGNvdW50KSAlIDE7XG4gICAgICAgICAgaWYgKHQgPCAwKSB0ICs9IDE7XG4gICAgICAgICAgY29uc3QgcG9zID0gdGhpcy5zYW1wbGVQb2x5bGluZShwdHMsIHQpO1xuICAgICAgICAgIGcuZmlsbFN0eWxlKHAuY29sb3IsIDAuMzUpO1xuICAgICAgICAgIGcuZmlsbENpcmNsZShwb3MueCwgcG9zLnksIDcuNSk7XG4gICAgICAgICAgZy5maWxsU3R5bGUoMHhmZmZmZmYsIDAuOTUpO1xuICAgICAgICAgIGcuZmlsbENpcmNsZShwb3MueCwgcG9zLnksIDMuNik7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN0cm9rZVBhdGgoZzogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzLCBwdHM6IEFycmF5PHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfT4pOiB2b2lkIHtcbiAgICBnLmJlZ2luUGF0aCgpO1xuICAgIGcubW92ZVRvKHB0c1swXS54LCBwdHNbMF0ueSk7XG4gICAgZm9yIChsZXQgaSA9IDE7IGkgPCBwdHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGcubGluZVRvKHB0c1tpXS54LCBwdHNbaV0ueSk7XG4gICAgfVxuICAgIGcuc3Ryb2tlUGF0aCgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJOb2RlUmluZ3NBbmRMYWJlbHMoc25hcDogU2ltU25hcHNob3QpOiB2b2lkIHtcbiAgICBjb25zdCBnID0gdGhpcy5yaW5nR2Z4O1xuICAgIGcuY2xlYXIoKTtcblxuICAgIGNvbnN0IGRyYXdSaW5nID0gKGlkOiBOb2RlSWQsIHJhdGlvOiBudW1iZXIsIGNvbG9yOiBudW1iZXIsIHRleHQ6IHN0cmluZykgPT4ge1xuICAgICAgY29uc3QgbnYgPSB0aGlzLm5vZGVWaXN1YWxzLmdldChpZCkhO1xuICAgICAgY29uc3QgciA9IG52LnJhZGl1cyArIDQ7XG4gICAgICBnLmxpbmVTdHlsZSg0LCAweDE2MjUzZCwgMC44NSk7XG4gICAgICBnLnN0cm9rZUNpcmNsZShudi54LCBudi55LCByKTtcblxuICAgICAgY29uc3QgY2xhbXBlZCA9IFBoYXNlci5NYXRoLkNsYW1wKHJhdGlvLCAwLCAxKTtcbiAgICAgIGlmIChjbGFtcGVkID4gMC4wMSkge1xuICAgICAgICBnLmxpbmVTdHlsZSg0LCBjb2xvciwgMC45NSk7XG4gICAgICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgICAgIGcuYXJjKG52LngsIG52LnksIHIsIC1NYXRoLlBJIC8gMiwgLU1hdGguUEkgLyAyICsgTWF0aC5QSSAqIDIgKiBjbGFtcGVkLCBmYWxzZSk7XG4gICAgICAgIGcuc3Ryb2tlUGF0aCgpO1xuICAgICAgfVxuICAgICAgbnYudmFsdWVUZXh0LnNldFRleHQodGV4dCk7XG4gICAgfTtcblxuICAgIGRyYXdSaW5nKFxuICAgICAgJ3NvbGFyJyxcbiAgICAgIHNuYXAuc29sYXJBY3RpdmVLdyAvIDQ0MCxcbiAgICAgIDB4ZmJiZjI0LFxuICAgICAgYCR7TWF0aC5yb3VuZChzbmFwLnNvbGFyQWN0aXZlS3cpfSBrV2AsXG4gICAgKTtcbiAgICBkcmF3UmluZyhcbiAgICAgICd3aW5kJyxcbiAgICAgIHNuYXAud2luZEFjdGl2ZUt3IC8gMjYwLFxuICAgICAgMHgyMmQzZWUsXG4gICAgICBgJHtNYXRoLnJvdW5kKHNuYXAud2luZEFjdGl2ZUt3KX0ga1dgLFxuICAgICk7XG4gICAgZHJhd1JpbmcoXG4gICAgICAnYmFja3VwJyxcbiAgICAgIHNuYXAuYmFja3VwS3cgLyAyMjAsXG4gICAgICBzbmFwLmJhY2t1cEt3ID4gMCA/IDB4Zjk3MzE2IDogMHg2NDc0OGIsXG4gICAgICBzbmFwLmJhY2t1cEt3ID4gMCA/IGArJHtNYXRoLnJvdW5kKHNuYXAuYmFja3VwS3cpfSBrV2AgOiAnU1RBTkRCWScsXG4gICAgKTtcbiAgICBkcmF3UmluZyhcbiAgICAgICdodWInLFxuICAgICAgc25hcC5odWJUaHJvdWdocHV0S3cgLyA2MDAsXG4gICAgICBzbmFwLnN0cmFpbnMuaHViID8gMHhmOTczMTYgOiAweDM4YmRmOCxcbiAgICAgIGAke01hdGgucm91bmQoc25hcC5odWJUaHJvdWdocHV0S3cpfSBrVyBCVVNgLFxuICAgICk7XG5cbiAgICBjb25zdCBzdG9yUGN0ID0gc25hcC5zdG9yZWRLd2ggLyBzbmFwLnN0b3JhZ2VDYXBhY2l0eUt3aDtcbiAgICBjb25zdCBzdG9yRmxvd1N0ciA9XG4gICAgICBzbmFwLnN0b3JhZ2VGbG93S3cgPiAyXG4gICAgICAgID8gYC0ke01hdGgucm91bmQoc25hcC5zdG9yYWdlRmxvd0t3KX1rV2BcbiAgICAgICAgOiBzbmFwLnN0b3JhZ2VGbG93S3cgPCAtMlxuICAgICAgICAgID8gYCske01hdGgucm91bmQoLXNuYXAuc3RvcmFnZUZsb3dLdyl9a1dgXG4gICAgICAgICAgOiAnSURMRSc7XG4gICAgZHJhd1JpbmcoXG4gICAgICAnc3RvcmFnZScsXG4gICAgICBzdG9yUGN0LFxuICAgICAgMHgzNGQzOTksXG4gICAgICBgJHtNYXRoLnJvdW5kKHNuYXAuc3RvcmVkS3doKX1rV2ggJHtzdG9yRmxvd1N0cn1gLFxuICAgICk7XG5cbiAgICBjb25zdCBob3NwUmF0aW8gPSBzbmFwLmhvc3BpdGFsU3VwcGxpZWRLdyAvIE1hdGgubWF4KDEsIHNuYXAuaG9zcGl0YWxEZW1hbmRLdyk7XG4gICAgZHJhd1JpbmcoXG4gICAgICAnaG9zcGl0YWwnLFxuICAgICAgaG9zcFJhdGlvLFxuICAgICAgc25hcC5zdHJhaW5zLmhvc3BpdGFsID8gMHhmZjIyNDQgOiAweGY0M2Y1ZSxcbiAgICAgIGAke01hdGgucm91bmQoc25hcC5ob3NwaXRhbFN1cHBsaWVkS3cpfS8ke01hdGgucm91bmQoc25hcC5ob3NwaXRhbERlbWFuZEt3KX0ga1dgLFxuICAgICk7XG5cbiAgICBjb25zdCBjaXR5UmF0aW8gPSBzbmFwLmNpdHlTdXBwbGllZEt3IC8gTWF0aC5tYXgoMSwgc25hcC5jaXR5RGVtYW5kS3cpO1xuICAgIGRyYXdSaW5nKFxuICAgICAgJ2NpdHknLFxuICAgICAgY2l0eVJhdGlvLFxuICAgICAgc25hcC5zdHJhaW5zLmNpdHkgPyAweGY1OWUwYiA6IDB4YzA4NGZjLFxuICAgICAgYCR7TWF0aC5yb3VuZChzbmFwLmNpdHlTdXBwbGllZEt3KX0vJHtNYXRoLnJvdW5kKHNuYXAuY2l0eURlbWFuZEt3KX0ga1dgLFxuICAgICk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclN3aXRjaGVzKHNuYXA6IFNpbVNuYXBzaG90KTogdm9pZCB7XG4gICAgY29uc3Qgc3cgPSBzbmFwLnN3aXRjaGVzO1xuICAgIGNvbnN0IHN0eWxlU3dpdGNoID0gKGtleToga2V5b2YgU3dpdGNoU3RhdGUsIHRleHQ6IHN0cmluZywgYWN0aXZlOiBib29sZWFuLCBhY2NlbnQ6IG51bWJlcikgPT4ge1xuICAgICAgY29uc3Qgc3YgPSB0aGlzLnN3aXRjaFZpc3VhbHMuZ2V0KGtleSk7XG4gICAgICBpZiAoIXN2KSByZXR1cm47XG4gICAgICBzdi5sYWJlbC5zZXRUZXh0KHRleHQpO1xuICAgICAgc3YuYmcuc2V0RmlsbFN0eWxlKGFjdGl2ZSA/IDB4MGYyNTQyIDogMHgxMTE4MjcsIDAuOTYpO1xuICAgICAgc3YuYmcuc2V0U3Ryb2tlU3R5bGUoMiwgYWN0aXZlID8gYWNjZW50IDogMHg0NzU1NjksIGFjdGl2ZSA/IDAuOTUgOiAwLjcpO1xuICAgICAgc3YubGFiZWwuc2V0Q29sb3IoYWN0aXZlID8gJyNmZmZmZmYnIDogJyM5NGEzYjgnKTtcbiAgICB9O1xuXG4gICAgc3R5bGVTd2l0Y2goJ3NvbGFyVG9HcmlkJywgc3cuc29sYXJUb0dyaWQgPyAnU09MQVIgT04nIDogJ1NPTEFSIE9GRicsIHN3LnNvbGFyVG9HcmlkLCAweGZiYmYyNCk7XG4gICAgc3R5bGVTd2l0Y2goJ3dpbmRUb0dyaWQnLCBzdy53aW5kVG9HcmlkID8gJ1dJTkQgT04nIDogJ1dJTkQgT0ZGJywgc3cud2luZFRvR3JpZCwgMHgyMmQzZWUpO1xuICAgIHN0eWxlU3dpdGNoKCdiYWNrdXBUb0dyaWQnLCBzdy5iYWNrdXBUb0dyaWQgPyAnR0VOIEFDVElWRScgOiAnR0VOIE9GRicsIHN3LmJhY2t1cFRvR3JpZCwgMHhmOTczMTYpO1xuXG4gICAgY29uc3QgbW9kZUxhYmVsID1cbiAgICAgIHN3LnN0b3JhZ2VNb2RlID09PSAnY2hhcmdlJ1xuICAgICAgICA/ICdDSEFSR0UnXG4gICAgICAgIDogc3cuc3RvcmFnZU1vZGUgPT09ICdkaXNjaGFyZ2UnXG4gICAgICAgICAgPyAnRElTQ0hBUkdFJ1xuICAgICAgICAgIDogJ0hPTEQnO1xuICAgIGNvbnN0IG1vZGVDb2xvciA9XG4gICAgICBzdy5zdG9yYWdlTW9kZSA9PT0gJ2NoYXJnZSdcbiAgICAgICAgPyAweDM0ZDM5OVxuICAgICAgICA6IHN3LnN0b3JhZ2VNb2RlID09PSAnZGlzY2hhcmdlJ1xuICAgICAgICAgID8gMHgzOGJkZjhcbiAgICAgICAgICA6IDB4OTRhM2I4O1xuICAgIHN0eWxlU3dpdGNoKCdzdG9yYWdlTW9kZScsIG1vZGVMYWJlbCwgc3cuc3RvcmFnZU1vZGUgIT09ICdob2xkJywgbW9kZUNvbG9yKTtcblxuICAgIGNvbnN0IGNpdHlMYWJlbCA9XG4gICAgICBzdy5jaXR5RmVlZGVyID09PSAnZnVsbCcgPyAnQ0lUWSAxMDAlJyA6IHN3LmNpdHlGZWVkZXIgPT09ICdlY28nID8gJ0VDTyA1MCUnIDogJ0NJVFkgT0ZGJztcbiAgICBzdHlsZVN3aXRjaChcbiAgICAgICdjaXR5RmVlZGVyJyxcbiAgICAgIGNpdHlMYWJlbCxcbiAgICAgIHN3LmNpdHlGZWVkZXIgIT09ICdvZmYnLFxuICAgICAgc3cuY2l0eUZlZWRlciA9PT0gJ2VjbycgPyAweGZiYmYyNCA6IDB4YzA4NGZjLFxuICAgICk7XG5cbiAgICBzdHlsZVN3aXRjaChcbiAgICAgICdlbWVyZ2VuY3lUaWUnLFxuICAgICAgc3cuZW1lcmdlbmN5VGllID8gJ0VNRVJHIFRJRScgOiAnVElFIE9GRicsXG4gICAgICBzdy5lbWVyZ2VuY3lUaWUsXG4gICAgICAweDM0ZDM5OSxcbiAgICApO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJTdG9ybUNsb3VkcyhzbmFwOiBTaW1TbmFwc2hvdCk6IHZvaWQge1xuICAgIGNvbnN0IGcgPSB0aGlzLmNsb3VkR2Z4O1xuICAgIGcuY2xlYXIoKTtcbiAgICBpZiAoc25hcC5jbG91ZEZhY3RvciA8PSAwLjA0KSByZXR1cm47XG5cbiAgICBjb25zdCBzb2xhciA9IHRoaXMubm9kZVZpc3VhbHMuZ2V0KCdzb2xhcicpITtcbiAgICBjb25zdCBhbHBoYSA9IE1hdGgubWluKDAuODIsIHNuYXAuY2xvdWRGYWN0b3IgKiAxLjA1KTtcbiAgICBjb25zdCBkcmlmdCA9IE1hdGguc2luKHRoaXMuYW5pbVRpbWUgKiAxLjYpICogMTQ7XG5cbiAgICAvLyBTd2VlcGluZyBkYXJrIHN0b3JtIGNsb3VkIHNpbGhvdWV0dGVzIG92ZXIgU29sYXIgQXJyYXlcbiAgICBnLmZpbGxTdHlsZSgweDFlMjkzYiwgYWxwaGEgKiAwLjg1KTtcbiAgICBnLmZpbGxFbGxpcHNlKHNvbGFyLnggKyBkcmlmdCAtIDE4LCBzb2xhci55IC0gMTIsIDkyLCA0Nik7XG4gICAgZy5maWxsRWxsaXBzZShzb2xhci54ICsgZHJpZnQgKyAyMiwgc29sYXIueSArIDQsIDg0LCA0Mik7XG4gICAgZy5maWxsU3R5bGUoMHgwZjE3MmEsIGFscGhhICogMC45KTtcbiAgICBnLmZpbGxFbGxpcHNlKHNvbGFyLnggLSBkcmlmdCAqIDAuNiwgc29sYXIueSArIDEwLCA3NCwgMzQpO1xuXG4gICAgLy8gU3VidGxlIHN0b3JtIGxpZ2h0bmluZyBmbGlja2VyXG4gICAgaWYgKE1hdGguc2luKHRoaXMuYW5pbVRpbWUgKiAxOSkgPiAwLjg2KSB7XG4gICAgICBnLmxpbmVTdHlsZSgyLjUsIDB4ZmVmMDhhLCAwLjkpO1xuICAgICAgZy5iZWdpblBhdGgoKTtcbiAgICAgIGcubW92ZVRvKHNvbGFyLnggKyBkcmlmdCwgc29sYXIueSAtIDgpO1xuICAgICAgZy5saW5lVG8oc29sYXIueCArIGRyaWZ0IC0gNywgc29sYXIueSArIDUpO1xuICAgICAgZy5saW5lVG8oc29sYXIueCArIGRyaWZ0ICsgNCwgc29sYXIueSArIDcpO1xuICAgICAgZy5saW5lVG8oc29sYXIueCArIGRyaWZ0IC0gMywgc29sYXIueSArIDIyKTtcbiAgICAgIGcuc3Ryb2tlUGF0aCgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyV2FybmluZ3Moc25hcDogU2ltU25hcHNob3QpOiB2b2lkIHtcbiAgICBjb25zdCBnID0gdGhpcy53YXJuR2Z4O1xuICAgIGcuY2xlYXIoKTtcbiAgICBpZiAoc25hcC5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuXG4gICAgY29uc3QgcHVsc2UgPSAwLjU1ICsgMC40NSAqIE1hdGguc2luKHRoaXMuYW5pbVRpbWUgKiA5KTtcbiAgICBjb25zdCBkcmF3VHJpYW5nbGUgPSAobm9kZUlkOiBOb2RlSWQsIGNvbG9yOiBudW1iZXIpID0+IHtcbiAgICAgIGNvbnN0IG52ID0gdGhpcy5ub2RlVmlzdWFscy5nZXQobm9kZUlkKSE7XG4gICAgICBjb25zdCB3eCA9IG52LnggKyBudi5yYWRpdXMgKyAxMDtcbiAgICAgIGNvbnN0IHd5ID0gbnYueSAtIG52LnJhZGl1cyArIDQ7XG4gICAgICBjb25zdCBzID0gMTM7XG5cbiAgICAgIGcuZmlsbFN0eWxlKGNvbG9yLCAwLjI1ICsgcHVsc2UgKiAwLjcpO1xuICAgICAgZy5saW5lU3R5bGUoMiwgMHhmZmZmZmYsIDAuOTUpO1xuICAgICAgZy5iZWdpblBhdGgoKTtcbiAgICAgIGcubW92ZVRvKHd4LCB3eSAtIHMpO1xuICAgICAgZy5saW5lVG8od3ggKyBzLCB3eSArIHMgKiAwLjg1KTtcbiAgICAgIGcubGluZVRvKHd4IC0gcywgd3kgKyBzICogMC44NSk7XG4gICAgICBnLmNsb3NlUGF0aCgpO1xuICAgICAgZy5maWxsUGF0aCgpO1xuICAgICAgZy5zdHJva2VQYXRoKCk7XG5cbiAgICAgIC8vIEV4Y2xhbWF0aW9uIG1hcmsgaW5zaWRlIHRyaWFuZ2xlXG4gICAgICBnLmZpbGxTdHlsZSgweDBiMTIyMCwgMSk7XG4gICAgICBnLmZpbGxSZWN0KHd4IC0gMS41LCB3eSAtIDUsIDMsIDcpO1xuICAgICAgZy5maWxsUmVjdCh3eCAtIDEuNSwgd3kgKyA0LCAzLCAzKTtcbiAgICB9O1xuXG4gICAgaWYgKHNuYXAuc3RyYWlucy5ob3NwaXRhbCkgZHJhd1RyaWFuZ2xlKCdob3NwaXRhbCcsIDB4ZjQzZjVlKTtcbiAgICBpZiAoc25hcC5zdHJhaW5zLmNpdHkpIGRyYXdUcmlhbmdsZSgnY2l0eScsIDB4ZjU5ZTBiKTtcbiAgICBpZiAoc25hcC5zdHJhaW5zLmh1YikgZHJhd1RyaWFuZ2xlKCdodWInLCAweGY5NzMxNik7XG4gICAgaWYgKHNuYXAuc3RyYWlucy5zb2xhcikgZHJhd1RyaWFuZ2xlKCdzb2xhcicsIDB4ZmJiZjI0KTtcbiAgICBpZiAoc25hcC5zdHJhaW5zLnN0b3JhZ2UpIGRyYXdUcmlhbmdsZSgnc3RvcmFnZScsIDB4ZjU5ZTBiKTtcbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUEsYUFBTyxVQUFVLFdBQVc7QUFBQTtBQUFBOzs7QUNBNUI7QUFBQTtBQUFBO0FBRUEsVUFBSSxNQUFNLE9BQU8sVUFBVTtBQUEzQixVQUNJLFNBQVM7QUFTYixlQUFTLFNBQVM7QUFBQSxNQUFDO0FBU25CLFVBQUksT0FBTyxRQUFRO0FBQ2pCLGVBQU8sWUFBWSx1QkFBTyxPQUFPLElBQUk7QUFNckMsWUFBSSxDQUFDLElBQUksT0FBTyxFQUFFLFVBQVcsVUFBUztBQUFBLE1BQ3hDO0FBV0EsZUFBUyxHQUFHLElBQUksU0FBUyxNQUFNO0FBQzdCLGFBQUssS0FBSztBQUNWLGFBQUssVUFBVTtBQUNmLGFBQUssT0FBTyxRQUFRO0FBQUEsTUFDdEI7QUFhQSxlQUFTLFlBQVksU0FBUyxPQUFPLElBQUksU0FBUyxNQUFNO0FBQ3RELFlBQUksT0FBTyxPQUFPLFlBQVk7QUFDNUIsZ0JBQU0sSUFBSSxVQUFVLGlDQUFpQztBQUFBLFFBQ3ZEO0FBRUEsWUFBSSxXQUFXLElBQUksR0FBRyxJQUFJLFdBQVcsU0FBUyxJQUFJLEdBQzlDLE1BQU0sU0FBUyxTQUFTLFFBQVE7QUFFcEMsWUFBSSxDQUFDLFFBQVEsUUFBUSxHQUFHLEVBQUcsU0FBUSxRQUFRLEdBQUcsSUFBSSxVQUFVLFFBQVE7QUFBQSxpQkFDM0QsQ0FBQyxRQUFRLFFBQVEsR0FBRyxFQUFFLEdBQUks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LFNBQVM7QUFDdEIsVUFBRSxlQUFlO0FBQ2pCLFlBQUksU0FBUyxLQUFLLFVBQVUsSUFBSSxJQUFJLENBQUM7QUFBQSxNQUN2QyxXQUFXLEVBQUUsUUFBUSxLQUFLO0FBQ3hCLFlBQUksU0FBUyxDQUFDO0FBQUEsTUFDaEIsV0FBVyxFQUFFLFFBQVEsS0FBSztBQUN4QixZQUFJLFNBQVMsQ0FBQztBQUFBLE1BQ2hCLFdBQVcsRUFBRSxRQUFRLE9BQU8sRUFBRSxRQUFRLEtBQUs7QUFDekMsWUFBSSxhQUFhLGNBQWM7QUFBQSxNQUNqQyxXQUFXLEVBQUUsUUFBUSxPQUFPLEVBQUUsUUFBUSxLQUFLO0FBQ3pDLFlBQUksYUFBYSxhQUFhO0FBQUEsTUFDaEM7QUFBQSxJQUNGLENBQUM7QUFFRCxRQUFJLE9BQU8sSUFBSSxZQUFZLENBQUM7QUFDNUIsbUJBQWU7QUFBQSxFQUNqQjtBQUVBLE9BQUssS0FBSzsiLAogICJuYW1lcyI6IFsiRXZlbnRFbWl0dGVyIiwgImltcG9ydF9waGFzZXIiLCAiRXZlbnRFbWl0dGVyIiwgIlBoYXNlciIsICJQaGFzZXIiXQp9Cg==
