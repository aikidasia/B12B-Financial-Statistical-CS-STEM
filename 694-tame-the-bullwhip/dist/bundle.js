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

  // ../tmp/pf-build-phaser-shim-cE9gWK/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-cE9gWK/phaser-global-shim.cjs"(exports, module) {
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

  // src/scenes/LogisticsScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // src/sim.ts
  var TOTAL_WEEKS = 28;
  var TARGET_FULFILLMENT = 95;
  var TIER_CONFIGS = [
    {
      id: 0,
      name: "Retailer",
      shortName: "RET",
      color: "#34d399",
      colorHex: 3462041,
      spriteKey: "retailer_store",
      leadTime: 2,
      holdingCostPerUnit: 1,
      stockoutCostPerUnit: 4,
      overstockThreshold: 140
    },
    {
      id: 1,
      name: "Wholesaler",
      shortName: "WHL",
      color: "#60a5fa",
      colorHex: 6333946,
      spriteKey: "wholesaler_hub",
      leadTime: 2,
      holdingCostPerUnit: 0.8,
      stockoutCostPerUnit: 3.2,
      overstockThreshold: 150
    },
    {
      id: 2,
      name: "Distributor",
      shortName: "DST",
      color: "#a78bfa",
      colorHex: 10980346,
      spriteKey: "distributor_depot",
      leadTime: 2,
      holdingCostPerUnit: 0.6,
      stockoutCostPerUnit: 2.5,
      overstockThreshold: 160
    },
    {
      id: 3,
      name: "Factory",
      shortName: "FAC",
      color: "#fb923c",
      colorHex: 16486972,
      spriteKey: "factory_plant",
      leadTime: 2,
      holdingCostPerUnit: 0.5,
      stockoutCostPerUnit: 2,
      overstockThreshold: 170
    }
  ];
  function createDefaultSettings() {
    const defaultTier = () => ({ reorderPoint: 180, safetyStock: 50 });
    return {
      posSharing: false,
      maWindow: 1,
      rationing: "unrationed",
      tiers: [defaultTier(), defaultTier(), defaultTier(), defaultTier()]
    };
  }
  function getScheduleForWeek(week) {
    if (week <= 4) {
      return {
        demand: 100,
        rawCap: null,
        eventText: week === 4 ? "Week 4: Equilibrium holding at 100 u/wk. Market shift expected next week!" : `Week ${week}: Baseline steady customer demand (100 u/wk).`,
        eventSeverity: "info"
      };
    }
    if (week === 5) {
      return {
        demand: 105,
        rawCap: null,
        eventText: "Week 5: +5% Customer Demand Bump (100 -> 105 u/wk)! Watch upstream orders!",
        eventSeverity: "warn"
      };
    }
    if (week <= 9) {
      return {
        demand: 105,
        rawCap: null,
        eventText: `Week ${week}: Demand steady at 105 u/wk. Observe lead-time feedback waves.`,
        eventSeverity: "info"
      };
    }
    if (week === 10) {
      return {
        demand: 110,
        rawCap: null,
        eventText: "Week 10: Minor Retail Demand Ripple (110 u/wk). Smooth forecasts with Moving Avg!",
        eventSeverity: "warn"
      };
    }
    if (week === 11) {
      return {
        demand: 112,
        rawCap: null,
        eventText: "Week 11: Demand Ripple Peak (112 u/wk). Avoid panic over-ordering!",
        eventSeverity: "warn"
      };
    }
    if (week === 12) {
      return {
        demand: 107,
        rawCap: null,
        eventText: "Week 12: Demand easing back to 107 u/wk.",
        eventSeverity: "info"
      };
    }
    if (week <= 14) {
      return {
        demand: 105,
        rawCap: null,
        eventText: week === 14 ? "Week 14: Advisory \u2014 Upstream raw material supplier slowdown incoming next week!" : "Week 13: Demand steady at 105 u/wk.",
        eventSeverity: week === 14 ? "warn" : "info"
      };
    }
    if (week >= 15 && week <= 17) {
      return {
        demand: 105,
        rawCap: 82,
        eventText: `Week ${week}: RAW MATERIAL BOTTLENECK! Factory capped at 82 u/wk \u2014 ration stock!`,
        eventSeverity: "alert"
      };
    }
    if (week === 18) {
      return {
        demand: 105,
        rawCap: null,
        eventText: "Week 18: Raw material supply restored! Clear backlogs without over-shooting.",
        eventSeverity: "info"
      };
    }
    if (week <= 20) {
      return {
        demand: 106,
        rawCap: null,
        eventText: `Week ${week}: Post-bottleneck recovery at 106 u/wk.`,
        eventSeverity: "info"
      };
    }
    if (week === 21) {
      return {
        demand: 112,
        rawCap: null,
        eventText: "Week 21: Seasonal Demand Pulse (112 u/wk). Keep buffers balanced!",
        eventSeverity: "warn"
      };
    }
    if (week === 22) {
      return {
        demand: 114,
        rawCap: null,
        eventText: "Week 22: Seasonal Pulse Peak (114 u/wk).",
        eventSeverity: "warn"
      };
    }
    if (week === 23) {
      return {
        demand: 108,
        rawCap: null,
        eventText: "Week 23: Seasonal pulse subsiding (108 u/wk).",
        eventSeverity: "info"
      };
    }
    return {
      demand: 105,
      rawCap: null,
      eventText: week === TOTAL_WEEKS ? "Week 28: Final week complete! Auditing supply-chain performance." : `Week ${week}: Final stabilization sprint (105 u/wk).`,
      eventSeverity: "info"
    };
  }
  var SupplyChainSim = class _SupplyChainSim {
    week = 0;
    settings;
    tiers;
    history = [];
    totalCost = 0;
    totalCustomerDemand = 0;
    totalCustomerFulfilled = 0;
    customerDemandHistory = [100, 100, 100, 100];
    latestEventText = "Steady demand (100 u/wk). Prepare for Week 5 demand shift!";
    latestEventSeverity = "info";
    currentRawCap = null;
    baseline;
    constructor(settings, skipBaseline = false) {
      this.settings = settings ? structuredClone(settings) : createDefaultSettings();
      this.tiers = this.createInitialTiers();
      this.baseline = skipBaseline ? { totalCost: 18e3, fulfillmentRate: 84, bullwhipIndex: 5, targetCost: 11500 } : _SupplyChainSim.computeBaseline();
      this.recordInitialSnapshot();
    }
    createInitialTiers() {
      const makeTier = (id) => ({
        id,
        inventory: 70,
        backlog: 0,
        pipeline: [100, 100],
        infoDelayQueue: [100],
        demandHistory: [100, 100, 100, 100],
        forecast: 100,
        lastIncomingDemand: 100,
        lastShipped: 100,
        lastOrderPlaced: 100,
        weeklyHoldingCost: 0,
        weeklyStockoutCost: 0,
        alert: "normal"
      });
      return [makeTier(0), makeTier(1), makeTier(2), makeTier(3)];
    }
    recordInitialSnapshot() {
      this.history = [
        {
          week: 0,
          customerDemand: 100,
          rawMaterialCap: null,
          orders: [100, 100, 100, 100],
          inventories: [70, 70, 70, 70],
          backlogs: [0, 0, 0, 0],
          shipments: [100, 100, 100, 100],
          totalCostCumulative: 0,
          fulfillmentRate: 100,
          bullwhipIndex: 1,
          eventText: this.latestEventText,
          eventSeverity: "info"
        }
      ];
    }
    reset(preserveSettings = false) {
      if (!preserveSettings) {
        this.settings = createDefaultSettings();
      }
      this.week = 0;
      this.tiers = this.createInitialTiers();
      this.totalCost = 0;
      this.totalCustomerDemand = 0;
      this.totalCustomerFulfilled = 0;
      this.customerDemandHistory = [100, 100, 100, 100];
      this.latestEventText = "Steady demand (100 u/wk). Prepare for Week 5 demand shift!";
      this.latestEventSeverity = "info";
      this.currentRawCap = null;
      this.recordInitialSnapshot();
    }
    isComplete() {
      return this.week >= TOTAL_WEEKS;
    }
    getFulfillmentRate() {
      if (this.totalCustomerDemand <= 0) return 100;
      return Math.min(100, this.totalCustomerFulfilled / this.totalCustomerDemand * 100);
    }
    /**
     * Computes Bullwhip Index: ratio of upstream Factory order standard deviation
     * to Customer demand standard deviation (clamped gracefully when variance is tiny).
     */
    getBullwhipIndex() {
      if (this.history.length <= 2) return 1;
      const cust = this.history.slice(1).map((h) => h.customerDemand);
      const fac = this.history.slice(1).map((h) => h.orders[3]);
      const stdCust = stdDev(cust);
      const stdFac = stdDev(fac);
      if (stdCust < 0.5) {
        return Math.max(1, Math.round((1 + stdFac / 15) * 10) / 10);
      }
      return Math.max(0.5, Math.min(25, Math.round(stdFac / stdCust * 10) / 10));
    }
    stepWeek() {
      if (this.week >= TOTAL_WEEKS) {
        return this.history[this.history.length - 1];
      }
      this.week += 1;
      const sched = getScheduleForWeek(this.week);
      const customerDemand = sched.demand;
      this.currentRawCap = sched.rawCap;
      this.latestEventText = sched.eventText;
      this.latestEventSeverity = sched.eventSeverity;
      this.customerDemandHistory.push(customerDemand);
      for (let i = 0; i < 4; i++) {
        const tier = this.tiers[i];
        const arriving = tier.pipeline.shift() ?? 100;
        tier.inventory += arriving;
      }
      const shipments = [0, 0, 0, 0];
      const incomingList = [customerDemand, 0, 0, 0];
      for (let i = 0; i < 4; i++) {
        const tier = this.tiers[i];
        const policy = this.settings.tiers[i];
        let incoming = customerDemand;
        if (i > 0) {
          const downstreamOrder = this.tiers[i - 1].lastOrderPlaced;
          if (this.settings.posSharing) {
            incoming = downstreamOrder;
          } else {
            tier.infoDelayQueue.push(downstreamOrder);
            incoming = tier.infoDelayQueue.shift() ?? downstreamOrder;
          }
        }
        incomingList[i] = incoming;
        tier.lastIncomingDemand = incoming;
        const totalObligation = incoming + tier.backlog;
        let maxShippable = tier.inventory;
        const inShortage = tier.inventory < totalObligation || this.currentRawCap !== null;
        if (inShortage && this.settings.rationing === "reserve") {
          const reserveFloor = Math.round(policy.safetyStock * 0.25);
          maxShippable = Math.max(0, tier.inventory - reserveFloor);
        } else if (inShortage && this.settings.rationing === "fair_share") {
          maxShippable = tier.inventory < totalObligation ? Math.round(tier.inventory * 0.92) : tier.inventory;
        }
        const shipped = Math.min(totalObligation, maxShippable);
        tier.inventory -= shipped;
        tier.backlog = Math.max(0, totalObligation - shipped);
        tier.lastShipped = shipped;
        shipments[i] = shipped;
        if (i === 0) {
          this.totalCustomerDemand += customerDemand;
          this.totalCustomerFulfilled += Math.min(customerDemand, shipped);
        } else {
          this.tiers[i - 1].pipeline.push(shipped);
        }
      }
      for (let i = 0; i < 4; i++) {
        const tier = this.tiers[i];
        const cfg = TIER_CONFIGS[i];
        const policy = this.settings.tiers[i];
        const observedForForecast = this.settings.posSharing ? customerDemand : incomingList[i];
        tier.demandHistory.push(observedForForecast);
        const win = this.settings.maWindow;
        const slice = tier.demandHistory.slice(-win);
        const avgForecast = slice.reduce((a, b) => a + b, 0) / slice.length;
        tier.forecast = Math.round(avgForecast * 10) / 10;
        const onOrder = tier.pipeline.reduce((a, b) => a + b, 0);
        const effectiveLead = i === 3 ? cfg.leadTime - 1 : cfg.leadTime;
        const eqOnOrder = effectiveLead * 100;
        const ropOffset = (policy.reorderPoint - 180) * 0.6;
        const targetPos = avgForecast * effectiveLead + policy.safetyStock + 20 + ropOffset;
        let orderQty;
        if (this.settings.posSharing) {
          const inventoryPos = tier.inventory + onOrder - tier.backlog;
          const gap = targetPos - inventoryPos;
          const smoothingAlpha = win >= 4 ? 0.35 : win === 2 ? 0.45 : 0.55;
          orderQty = Math.round(avgForecast + gap * smoothingAlpha);
        } else {
          const perceivedOnOrder = eqOnOrder + (onOrder - eqOnOrder) * 0.25;
          const perceivedPos = tier.inventory + perceivedOnOrder - tier.backlog * 1.4;
          const gap = targetPos - perceivedPos;
          const reactiveGain = win === 1 ? 0.92 : win === 2 ? 0.72 : win === 4 ? 0.55 : 0.42;
          let panicBoost = 0;
          if (tier.backlog > 0) {
            if (this.settings.rationing === "unrationed") {
              panicBoost = Math.round(tier.backlog * 0.32 + 12);
            } else if (this.settings.rationing === "fair_share") {
              panicBoost = Math.round(tier.backlog * 0.08);
            } else {
              panicBoost = Math.round(tier.backlog * 0.16);
            }
          }
          orderQty = Math.round(avgForecast + gap * reactiveGain + panicBoost);
        }
        orderQty = Math.max(0, Math.min(260, orderQty));
        tier.lastOrderPlaced = orderQty;
      }
      const factory = this.tiers[3];
      const factoryProduction = this.currentRawCap !== null ? Math.min(factory.lastOrderPlaced, this.currentRawCap) : factory.lastOrderPlaced;
      factory.pipeline.push(factoryProduction);
      let weekCost = 0;
      for (let i = 0; i < 4; i++) {
        const tier = this.tiers[i];
        const cfg = TIER_CONFIGS[i];
        const policy = this.settings.tiers[i];
        tier.weeklyHoldingCost = Math.round(tier.inventory * cfg.holdingCostPerUnit);
        tier.weeklyStockoutCost = Math.round(tier.backlog * cfg.stockoutCostPerUnit);
        weekCost += tier.weeklyHoldingCost + tier.weeklyStockoutCost;
        if (tier.backlog > 0 || tier.inventory <= 0) {
          tier.alert = "stockout";
        } else if (tier.inventory > policy.safetyStock + cfg.overstockThreshold) {
          tier.alert = "overstock";
        } else {
          tier.alert = "normal";
        }
      }
      this.totalCost += weekCost;
      const snapshot = {
        week: this.week,
        customerDemand,
        rawMaterialCap: this.currentRawCap,
        orders: [
          this.tiers[0].lastOrderPlaced,
          this.tiers[1].lastOrderPlaced,
          this.tiers[2].lastOrderPlaced,
          this.tiers[3].lastOrderPlaced
        ],
        inventories: [
          this.tiers[0].inventory,
          this.tiers[1].inventory,
          this.tiers[2].inventory,
          this.tiers[3].inventory
        ],
        backlogs: [
          this.tiers[0].backlog,
          this.tiers[1].backlog,
          this.tiers[2].backlog,
          this.tiers[3].backlog
        ],
        shipments,
        totalCostCumulative: this.totalCost,
        fulfillmentRate: Math.round(this.getFulfillmentRate() * 10) / 10,
        bullwhipIndex: this.getBullwhipIndex(),
        eventText: this.latestEventText,
        eventSeverity: this.latestEventSeverity
      };
      this.history.push(snapshot);
      return snapshot;
    }
    evaluateRun() {
      const fulfillmentRate = Math.round(this.getFulfillmentRate() * 10) / 10;
      const bullwhipIndex = this.getBullwhipIndex();
      const targetCost = this.baseline.targetCost;
      const baselineCost = this.baseline.totalCost;
      const savingsPct = Math.round((baselineCost - this.totalCost) / Math.max(1, baselineCost) * 100);
      const passed = fulfillmentRate >= TARGET_FULFILLMENT && this.totalCost <= targetCost;
      let grade = "F";
      if (passed) {
        if (fulfillmentRate >= 98.5 && this.totalCost <= targetCost * 0.78 && bullwhipIndex <= 1.6) {
          grade = "S";
        } else if (fulfillmentRate >= 97 && this.totalCost <= targetCost * 0.88) {
          grade = "A";
        } else if (fulfillmentRate >= 95.5) {
          grade = "B";
        } else {
          grade = "C";
        }
      } else if (fulfillmentRate >= 90 && this.totalCost <= baselineCost * 0.9) {
        grade = "C";
      }
      let summaryText;
      if (passed) {
        summaryText = `Excellent stabilization! You beat the $${targetCost.toLocaleString()} target while keeping fulfillment at ${fulfillmentRate}% and cutting costs by ${Math.max(0, savingsPct)}% versus an unmanaged no-sharing chain.`;
      } else if (fulfillmentRate < TARGET_FULFILLMENT) {
        summaryText = `Fulfillment fell to ${fulfillmentRate}% (target >= ${TARGET_FULFILLMENT}%). Try enabling POS Data Sharing, raising Safety Stock slightly before Week 15, and using Fair-Share rationing during the bottleneck.`;
      } else {
        summaryText = `Fulfillment was strong (${fulfillmentRate}%), but total cost ($${this.totalCost.toLocaleString()}) exceeded the $${targetCost.toLocaleString()} target. Lower excess Safety Stock/ROP or widen the Moving Average to cut overstock fees.`;
      }
      return {
        passed,
        grade,
        totalCost: this.totalCost,
        targetCost,
        baselineCost,
        savingsPct,
        fulfillmentRate,
        bullwhipIndex,
        summaryText
      };
    }
    static computeBaseline() {
      const sim = new _SupplyChainSim(createDefaultSettings(), true);
      for (let w = 0; w < TOTAL_WEEKS; w++) {
        sim.stepWeek();
      }
      const totalCost = sim.totalCost;
      const targetCost = Math.round(totalCost * 0.62 / 250) * 250;
      return {
        totalCost,
        fulfillmentRate: Math.round(sim.getFulfillmentRate() * 10) / 10,
        bullwhipIndex: sim.getBullwhipIndex(),
        targetCost: Math.max(6500, targetCost)
      };
    }
  };
  function stdDev(values) {
    if (values.length <= 1) return 0;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, v) => sum + (v - mean) * (v - mean), 0) / values.length;
    return Math.sqrt(variance);
  }

  // src/scenes/LogisticsScene.ts
  var LogisticsScene = class extends import_phaser.default.Scene {
    sim;
    onSelectTier;
    onReady;
    bgImage;
    roadGfx;
    posArcGfx;
    customerGfx;
    rawGfx;
    customerLabel;
    customerDemandText;
    rawLabel;
    rawStatusText;
    flowHintText;
    tierVisuals = [];
    trucks = [];
    packets = [];
    selectedTier = "all";
    elapsed = 0;
    // Dynamic layout coordinates
    customerX = 80;
    rawX = 1200;
    centerY = 300;
    cardW = 160;
    cardH = 190;
    topSafe = 54;
    bottomSafe = 194;
    constructor() {
      super({ key: "LogisticsScene" });
    }
    bind(sim, onSelectTier, onReady) {
      this.sim = sim;
      this.onSelectTier = onSelectTier;
      this.onReady = onReady;
    }
    preload() {
      this.load.image("logistics_map", "assets/backgrounds/logistics_map.png");
      this.load.image("retailer_store", "assets/sprites/retailer_store.png");
      this.load.image("wholesaler_hub", "assets/sprites/wholesaler_hub.png");
      this.load.image("distributor_depot", "assets/sprites/distributor_depot.png");
      this.load.image("factory_plant", "assets/sprites/factory_plant.png");
      this.load.image("cargo_truck", "assets/sprites/cargo_truck.png");
    }
    create() {
      this.tierVisuals = [];
      this.trucks = [];
      this.packets = [];
      this.elapsed = 0;
      this.bgImage = this.add.image(0, 0, "logistics_map").setOrigin(0.5, 0.5).setDepth(0);
      this.bgImage.setAlpha(0.75);
      this.roadGfx = this.add.graphics().setDepth(2);
      this.posArcGfx = this.add.graphics().setDepth(3);
      this.customerGfx = this.add.graphics().setDepth(4);
      this.customerLabel = this.add.text(0, 0, "CUSTOMER", {
        fontFamily: '"Chakra Petch", sans-serif',
        fontSize: "12px",
        fontStyle: "bold",
        color: "#38bdf8"
      }).setOrigin(0.5).setDepth(6);
      this.customerDemandText = this.add.text(0, 0, "100\nu/wk", {
        fontFamily: '"Space Mono", monospace',
        fontSize: "14px",
        fontStyle: "bold",
        color: "#f8fafc",
        align: "center"
      }).setOrigin(0.5).setDepth(6);
      this.rawGfx = this.add.graphics().setDepth(4);
      this.rawLabel = this.add.text(0, 0, "RAW MAT", {
        fontFamily: '"Chakra Petch", sans-serif',
        fontSize: "12px",
        fontStyle: "bold",
        color: "#94a3b8"
      }).setOrigin(0.5).setDepth(6);
      this.rawStatusText = this.add.text(0, 0, "OPEN\n100%", {
        fontFamily: '"Space Mono", monospace',
        fontSize: "12px",
        fontStyle: "bold",
        color: "#34d399",
        align: "center"
      }).setOrigin(0.5).setDepth(6);
      this.flowHintText = this.add.text(0, 0, "ORDERS  -->   |   <--  SHIPMENTS (2W LEAD TIME)", {
        fontFamily: '"Space Mono", monospace',
        fontSize: "11px",
        color: "#64748b"
      }).setOrigin(0.5).setDepth(5);
      for (let i = 0; i < 4; i++) {
        const cfg = TIER_CONFIGS[i];
        const cardBg = this.add.graphics().setDepth(4);
        const sprite = this.add.image(0, 0, cfg.spriteKey).setOrigin(0.5).setDepth(6);
        const gaugeGfx = this.add.graphics().setDepth(7);
        const beaconGfx = this.add.graphics().setDepth(8);
        const titleText = this.add.text(0, 0, cfg.name.toUpperCase(), {
          fontFamily: '"Chakra Petch", sans-serif',
          fontSize: "13px",
          fontStyle: "bold",
          color: cfg.color
        }).setOrigin(0.5).setDepth(8);
        const invText = this.add.text(0, 0, "110 u", {
          fontFamily: '"Space Mono", monospace',
          fontSize: "12px",
          fontStyle: "bold",
          color: "#f8fafc"
        }).setOrigin(0.5).setDepth(8);
        const statsText = this.add.text(0, 0, "ORD 100 | SHP 100", {
          fontFamily: '"Space Mono", monospace',
          fontSize: "10px",
          color: "#cbd5e1"
        }).setOrigin(0.5).setDepth(8);
        const alertText = this.add.text(0, 0, "", {
          fontFamily: '"Space Mono", monospace',
          fontSize: "10px",
          fontStyle: "bold",
          color: "#fecaca"
        }).setOrigin(0.5).setDepth(9);
        const hitZone = this.add.zone(0, 0, 140, 170).setInteractive({ useHandCursor: true }).setDepth(10);
        hitZone.on("pointerdown", () => {
          this.onSelectTier?.(cfg.id);
        });
        this.tierVisuals.push({
          id: cfg.id,
          x: 0,
          y: 0,
          sprite,
          cardBg,
          gaugeGfx,
          beaconGfx,
          titleText,
          invText,
          statsText,
          alertText,
          hitZone,
          displayInv: 110
        });
      }
      this.layout();
      const handleResize = () => this.layout();
      this.scale.on("resize", handleResize);
      this.events.once("shutdown", () => {
        this.scale.off("resize", handleResize);
        this.clearTransits();
      });
      this.onReady?.();
    }
    setSelectedTier(tier) {
      this.selectedTier = tier;
    }
    triggerWeekVisuals(snapshot) {
      if (!this.scene || !this.scene.isActive()) return;
      const laneOrderY = this.centerY - this.cardH * 0.34;
      const laneShipY = this.centerY + this.cardH * 0.36;
      for (let i = 0; i < 3; i++) {
        const fromX = this.tierVisuals[i].x + this.cardW * 0.42;
        const toX = this.tierVisuals[i + 1].x - this.cardW * 0.42;
        const qty = snapshot.orders[i];
        this.spawnOrderPacket(fromX, toX, laneOrderY, qty, TIER_CONFIGS[i].colorHex);
      }
      for (let i = 3; i >= 0; i--) {
        const fromX = this.tierVisuals[i].x - this.cardW * 0.4;
        const toX = i === 0 ? this.customerX + 34 : this.tierVisuals[i - 1].x + this.cardW * 0.4;
        const qty = snapshot.shipments[i];
        if (qty > 0) {
          this.spawnTruck(fromX, toX, laneShipY, qty);
        }
      }
    }
    spawnTruck(startX, endX, y, qty) {
      const compact = this.scale.width < 920 || this.scale.height < 460;
      const sprite = this.add.image(startX, y, "cargo_truck").setScale(compact ? 0.16 : 0.21).setDepth(12);
      const label = this.add.text(startX, y - (compact ? 14 : 18), `${qty}`, {
        fontFamily: '"Space Mono", monospace',
        fontSize: compact ? "9px" : "10px",
        fontStyle: "bold",
        color: "#e0f2fe",
        backgroundColor: "rgba(15,23,42,0.82)",
        padding: { x: 3, y: 1 }
      }).setOrigin(0.5).setDepth(13);
      this.trucks.push({
        sprite,
        label,
        startX,
        endX,
        y,
        progress: 0,
        duration: 0.72
      });
    }
    spawnOrderPacket(startX, endX, y, qty, colorHex) {
      const gfx = this.add.graphics().setDepth(11);
      const label = this.add.text(startX, y, `O:${qty}`, {
        fontFamily: '"Space Mono", monospace',
        fontSize: "9px",
        fontStyle: "bold",
        color: "#0b1320"
      }).setOrigin(0.5).setDepth(12);
      this.packets.push({
        gfx,
        label,
        startX,
        endX,
        y,
        progress: 0,
        duration: 0.58,
        colorHex
      });
    }
    clearTransits() {
      for (const t of this.trucks) {
        t.sprite.destroy();
        t.label.destroy();
      }
      this.trucks = [];
      for (const p of this.packets) {
        p.gfx.destroy();
        p.label.destroy();
      }
      this.packets = [];
    }
    layout() {
      const w = this.scale.width;
      const h = this.scale.height;
      const compactW = w < 920;
      const compactH = h < 460;
      this.topSafe = compactH ? 64 : compactW ? 76 : 92;
      this.bottomSafe = compactH ? 132 : compactW ? 162 : 192;
      const availH = Math.max(120, h - this.topSafe - this.bottomSafe);
      this.centerY = this.topSafe + availH * 0.52;
      if (this.bgImage) {
        this.bgImage.setPosition(w / 2, h / 2);
        const scaleX = w / this.bgImage.width;
        const scaleY = h / this.bgImage.height;
        this.bgImage.setScale(Math.max(scaleX, scaleY));
      }
      const sideMargin = compactW ? 44 : 68;
      this.customerX = sideMargin;
      this.rawX = w - sideMargin;
      const usableW = Math.max(320, this.rawX - this.customerX - (compactW ? 88 : 136));
      const slotW = usableW / 4;
      this.cardW = Math.min(compactW ? 132 : 186, slotW * 0.82);
      this.cardH = Math.min(compactH ? 148 : 210, availH * 0.84);
      const startX = this.customerX + (compactW ? 44 : 68) + slotW * 0.5;
      for (let i = 0; i < 4; i++) {
        const tv = this.tierVisuals[i];
        tv.x = startX + i * slotW;
        tv.y = this.centerY;
        const spriteSize = Math.min(this.cardW * 0.48, this.cardH * 0.44);
        const spriteScale = spriteSize / 256;
        tv.sprite.setPosition(tv.x - this.cardW * 0.16, tv.y - this.cardH * 0.04);
        tv.sprite.setScale(spriteScale);
        tv.titleText.setPosition(tv.x - this.cardW * 0.12, tv.y - this.cardH * 0.4).setFontSize(compactH ? "10px" : compactW ? "11px" : "13px");
        tv.invText.setPosition(tv.x + this.cardW * 0.25, tv.y + this.cardH * 0.27).setFontSize(compactH ? "10px" : "11px");
        tv.statsText.setPosition(tv.x, tv.y + this.cardH * 0.41).setFontSize(compactH ? "8px" : compactW ? "9px" : "10px");
        tv.alertText.setPosition(tv.x - this.cardW * 0.16, tv.y + this.cardH * 0.24).setFontSize(compactH ? "9px" : "10px");
        tv.hitZone.setPosition(tv.x, tv.y).setSize(this.cardW, this.cardH);
      }
      this.customerLabel?.setPosition(this.customerX, this.centerY - (compactH ? 24 : 32)).setFontSize(compactW ? "10px" : "12px");
      this.customerDemandText?.setPosition(this.customerX, this.centerY + 6).setFontSize(compactW ? "12px" : "14px");
      this.rawLabel?.setPosition(this.rawX, this.centerY - (compactH ? 24 : 32)).setFontSize(compactW ? "10px" : "12px");
      this.rawStatusText?.setPosition(this.rawX, this.centerY + 6).setFontSize(compactW ? "10px" : "12px");
      this.flowHintText?.setPosition(w * 0.5, this.centerY + this.cardH * 0.5 + (compactH ? 10 : 15)).setVisible(!compactH);
      this.drawStaticRoads();
    }
    drawStaticRoads() {
      const g = this.roadGfx;
      if (!g || this.tierVisuals.length < 4) return;
      g.clear();
      const laneOrderY = this.centerY - this.cardH * 0.34;
      const laneShipY = this.centerY + this.cardH * 0.36;
      g.lineStyle(3, 1976635, 0.9);
      g.beginPath();
      g.moveTo(this.customerX + 30, laneShipY);
      g.lineTo(this.rawX - 30, laneShipY);
      g.strokePath();
      g.lineStyle(2, 3718648, 0.25);
      g.beginPath();
      g.moveTo(this.customerX + 30, laneOrderY);
      g.lineTo(this.rawX - 30, laneOrderY);
      g.strokePath();
      for (let i = 0; i < 3; i++) {
        const midX = (this.tierVisuals[i].x + this.tierVisuals[i + 1].x) * 0.5;
        g.lineStyle(2, 3718648, 0.55);
        g.beginPath();
        g.moveTo(midX - 5, laneOrderY - 4);
        g.lineTo(midX + 3, laneOrderY);
        g.lineTo(midX - 5, laneOrderY + 4);
        g.strokePath();
        g.lineStyle(2, 3462041, 0.65);
        g.beginPath();
        g.moveTo(midX + 5, laneShipY - 4);
        g.lineTo(midX - 3, laneShipY);
        g.lineTo(midX + 5, laneShipY + 4);
        g.strokePath();
      }
    }
    update(_time, delta) {
      if (!this.sim || this.tierVisuals.length < 4) return;
      const dt = Math.min(0.05, delta / 1e3);
      this.elapsed += dt;
      this.updateTransits(dt);
      this.drawSideNodes();
      this.drawPosArcs();
      this.drawTierCardsAndGauges(dt);
    }
    updateTransits(dt) {
      for (let i = this.trucks.length - 1; i >= 0; i--) {
        const tr = this.trucks[i];
        tr.progress += dt / tr.duration;
        if (tr.progress >= 1) {
          tr.sprite.destroy();
          tr.label.destroy();
          this.trucks.splice(i, 1);
        } else {
          const eased = tr.progress;
          const x = import_phaser.default.Math.Linear(tr.startX, tr.endX, eased);
          const bob = Math.sin(tr.progress * Math.PI * 6) * 1.4;
          tr.sprite.setPosition(x, tr.y + bob);
          tr.label.setPosition(x, tr.y - 16 + bob);
        }
      }
      for (let i = this.packets.length - 1; i >= 0; i--) {
        const pk = this.packets[i];
        pk.progress += dt / pk.duration;
        if (pk.progress >= 1) {
          pk.gfx.destroy();
          pk.label.destroy();
          this.packets.splice(i, 1);
        } else {
          const x = import_phaser.default.Math.Linear(pk.startX, pk.endX, pk.progress);
          pk.gfx.clear();
          pk.gfx.fillStyle(pk.colorHex, 0.95);
          pk.gfx.fillRoundedRect(x - 17, pk.y - 8, 34, 16, 6);
          pk.label.setPosition(x, pk.y);
        }
      }
    }
    drawSideNodes() {
      const cg = this.customerGfx;
      const rg = this.rawGfx;
      if (!cg || !rg) return;
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 4);
      const boxW = this.scale.width < 920 ? 64 : 84;
      const boxH = this.scale.height < 460 ? 78 : 102;
      cg.clear();
      cg.fillStyle(988970, 0.9);
      cg.fillRoundedRect(this.customerX - boxW / 2, this.centerY - boxH / 2, boxW, boxH, 10);
      cg.lineStyle(2, 3718648, 0.65 + pulse * 0.25);
      cg.strokeRoundedRect(this.customerX - boxW / 2, this.centerY - boxH / 2, boxW, boxH, 10);
      const lastSnap = this.sim.history[this.sim.history.length - 1];
      const demand = lastSnap ? lastSnap.customerDemand : 100;
      this.customerDemandText?.setText(`${demand}
u/wk`);
      const bottleneck = this.sim.currentRawCap !== null;
      rg.clear();
      rg.fillStyle(bottleneck ? 4524554 : 988970, 0.92);
      rg.fillRoundedRect(this.rawX - boxW / 2, this.centerY - boxH / 2, boxW, boxH, 10);
      rg.lineStyle(2, bottleneck ? 15680580 : 6583435, bottleneck ? 0.55 + pulse * 0.45 : 0.65);
      rg.strokeRoundedRect(this.rawX - boxW / 2, this.centerY - boxH / 2, boxW, boxH, 10);
      if (bottleneck) {
        this.rawStatusText?.setText(`CAP
${this.sim.currentRawCap} u`).setColor("#fca5a5");
      } else {
        this.rawStatusText?.setText("OPEN\n100%").setColor("#34d399");
      }
    }
    drawPosArcs() {
      const g = this.posArcGfx;
      if (!g) return;
      g.clear();
      if (!this.sim.settings.posSharing) return;
      const topY = this.centerY - this.cardH * 0.54;
      const pulse = 0.55 + 0.45 * Math.sin(this.elapsed * 5);
      for (let i = 0; i < 4; i++) {
        const tx = this.tierVisuals[i].x;
        const archLift = 12 + i * 7;
        g.lineStyle(2, 3718648, 0.35 + pulse * 0.35);
        const steps = 16;
        g.beginPath();
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const px = import_phaser.default.Math.Linear(this.customerX, tx, t);
          const py = topY - Math.sin(t * Math.PI) * archLift;
          if (s === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.strokePath();
        const dotT = (this.elapsed * 0.65 + i * 0.22) % 1;
        const dx = import_phaser.default.Math.Linear(this.customerX, tx, dotT);
        const dy = topY - Math.sin(dotT * Math.PI) * archLift;
        g.fillStyle(8246268, 0.95);
        g.fillCircle(dx, dy, 3.2);
      }
    }
    drawTierCardsAndGauges(dt) {
      const redFlash = 0.35 + 0.65 * Math.abs(Math.sin(this.elapsed * 7.5));
      const amberPulse = 0.45 + 0.55 * Math.abs(Math.sin(this.elapsed * 3.8));
      for (let i = 0; i < 4; i++) {
        const tv = this.tierVisuals[i];
        const state = this.sim.tiers[i];
        const cfg = TIER_CONFIGS[i];
        const policy = this.sim.settings.tiers[i];
        tv.displayInv = import_phaser.default.Math.Linear(tv.displayInv, state.inventory, Math.min(1, dt * 8));
        const x0 = tv.x - this.cardW / 2;
        const y0 = tv.y - this.cardH / 2;
        const isSelected = this.selectedTier === i;
        tv.cardBg.clear();
        tv.cardBg.fillStyle(857897, 0.88);
        tv.cardBg.fillRoundedRect(x0, y0, this.cardW, this.cardH, 10);
        let borderColor = isSelected ? 3718648 : cfg.colorHex;
        let borderAlpha = isSelected ? 0.95 : 0.45;
        let borderW = isSelected ? 2.5 : 1.5;
        if (state.alert === "stockout") {
          borderColor = 15680580;
          borderAlpha = redFlash;
          borderW = 2.6;
        } else if (state.alert === "overstock") {
          borderColor = 16096779;
          borderAlpha = amberPulse;
          borderW = 2.2;
        }
        tv.cardBg.lineStyle(borderW, borderColor, borderAlpha);
        tv.cardBg.strokeRoundedRect(x0, y0, this.cardW, this.cardH, 10);
        const gaugeW = Math.max(16, this.cardW * 0.14);
        const gaugeH = this.cardH * 0.5;
        const gx = tv.x + this.cardW * 0.25 - gaugeW / 2;
        const gy = tv.y - gaugeH * 0.58;
        const maxCap = 260;
        tv.gaugeGfx.clear();
        tv.gaugeGfx.fillStyle(462104, 0.95);
        tv.gaugeGfx.fillRoundedRect(gx, gy, gaugeW, gaugeH, 4);
        tv.gaugeGfx.lineStyle(1, 3359061, 0.9);
        tv.gaugeGfx.strokeRoundedRect(gx, gy, gaugeW, gaugeH, 4);
        const fillFrac = import_phaser.default.Math.Clamp(tv.displayInv / maxCap, 0, 1);
        const fillH = Math.max(0, (gaugeH - 4) * fillFrac);
        let fillColor = 3462041;
        let fillAlpha = 0.92;
        if (state.alert === "stockout") {
          fillColor = 15680580;
          fillAlpha = redFlash;
        } else if (state.alert === "overstock") {
          fillColor = 16096779;
          fillAlpha = amberPulse;
        } else if (state.inventory < policy.safetyStock) {
          fillColor = 16347926;
        }
        if (fillH > 1) {
          tv.gaugeGfx.fillStyle(fillColor, fillAlpha);
          tv.gaugeGfx.fillRoundedRect(gx + 2, gy + gaugeH - 2 - fillH, gaugeW - 4, fillH, 3);
        }
        const ssFrac = import_phaser.default.Math.Clamp(policy.safetyStock / maxCap, 0, 1);
        const ssY = gy + gaugeH - gaugeH * ssFrac;
        tv.gaugeGfx.lineStyle(2, 3718648, 0.95);
        tv.gaugeGfx.beginPath();
        tv.gaugeGfx.moveTo(gx - 3, ssY);
        tv.gaugeGfx.lineTo(gx + gaugeW + 3, ssY);
        tv.gaugeGfx.strokePath();
        const ropFrac = import_phaser.default.Math.Clamp(policy.reorderPoint / maxCap, 0, 1);
        const ropY = gy + gaugeH - gaugeH * ropFrac;
        tv.gaugeGfx.lineStyle(2, 16498468, 0.9);
        tv.gaugeGfx.beginPath();
        tv.gaugeGfx.moveTo(gx - 4, ropY);
        tv.gaugeGfx.lineTo(gx + gaugeW + 4, ropY);
        tv.gaugeGfx.strokePath();
        const bx = x0 + this.cardW - 14;
        const by = y0 + 14;
        tv.beaconGfx.clear();
        if (state.alert === "stockout") {
          tv.beaconGfx.fillStyle(15680580, redFlash * 0.35);
          tv.beaconGfx.fillCircle(bx, by, 10);
          tv.beaconGfx.fillStyle(15680580, 0.4 + redFlash * 0.6);
          tv.beaconGfx.fillCircle(bx, by, 5.2);
        } else if (state.alert === "overstock") {
          tv.beaconGfx.fillStyle(16096779, amberPulse * 0.32);
          tv.beaconGfx.fillCircle(bx, by, 9);
          tv.beaconGfx.fillStyle(16096779, 0.45 + amberPulse * 0.55);
          tv.beaconGfx.fillCircle(bx, by, 5);
        } else {
          tv.beaconGfx.fillStyle(3462041, 0.85);
          tv.beaconGfx.fillCircle(bx, by, 4);
        }
        tv.invText.setText(`${Math.round(state.inventory)}u`);
        tv.statsText.setText(`O:${state.lastOrderPlaced} S:${state.lastShipped}`);
        if (state.alert === "stockout") {
          tv.alertText.setText(`SHORT -${state.backlog}`).setColor("#fca5a5").setVisible(true);
        } else if (state.alert === "overstock") {
          tv.alertText.setText("OVERSTOCK").setColor("#fcd34d").setVisible(true);
        } else {
          tv.alertText.setVisible(false);
        }
      }
    }
  };

  // ../home/sandbox/node_modules/eventemitter3/index.mjs
  var import_index = __toESM(require_eventemitter3(), 1);
  var eventemitter3_default = import_index.default;

  // src/chart.ts
  var BullwhipChart = class {
    canvas;
    ctx;
    mode = "orders";
    lastHistory = [];
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not acquire 2D context for bullwhip chart");
      this.ctx = ctx;
    }
    setMode(mode) {
      this.mode = mode;
      this.render(this.lastHistory);
    }
    getMode() {
      return this.mode;
    }
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(10, Math.floor(rect.width * dpr));
      const h = Math.max(10, Math.floor(rect.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.render(this.lastHistory);
    }
    render(history) {
      this.lastHistory = history;
      const ctx = this.ctx;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = this.canvas.width;
      const h = this.canvas.height;
      if (w < 20 || h < 20) return;
      ctx.save();
      ctx.clearRect(0, 0, w, h);
      const padL = 32 * dpr;
      const padR = 10 * dpr;
      const padT = 8 * dpr;
      const padB = 18 * dpr;
      const plotW = Math.max(10, w - padL - padR);
      const plotH = Math.max(10, h - padT - padB);
      let maxVal = this.mode === "orders" ? 180 : 240;
      for (const snap of history) {
        if (this.mode === "orders") {
          maxVal = Math.max(maxVal, snap.customerDemand + 20);
          for (const o of snap.orders) maxVal = Math.max(maxVal, o + 20);
        } else {
          for (const inv of snap.inventories) maxVal = Math.max(maxVal, inv + 25);
        }
      }
      maxVal = Math.ceil(maxVal / 40) * 40;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 1 * dpr;
      ctx.fillStyle = "#94a3b8";
      ctx.font = `${9 * dpr}px "Space Mono", monospace`;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const ySteps = 3;
      for (let i = 0; i <= ySteps; i++) {
        const frac = i / ySteps;
        const y = padT + plotH * (1 - frac);
        const val = Math.round(maxVal * frac);
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();
        ctx.fillText(String(val), padL - 5 * dpr, y);
      }
      const xForWeek = (wk) => padL + wk / TOTAL_WEEKS * plotW;
      const yForVal = (v) => padT + plotH * (1 - Math.max(0, Math.min(1, v / maxVal)));
      const bx0 = xForWeek(14.6);
      const bx1 = xForWeek(17.4);
      ctx.fillStyle = "rgba(239, 68, 68, 0.10)";
      ctx.fillRect(bx0, padT, bx1 - bx0, plotH);
      ctx.fillStyle = "#64748b";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (const wk of [0, 5, 10, 15, 20, 25, 28]) {
        const x = xForWeek(wk);
        ctx.fillText(`W${wk}`, x, padT + plotH + 4 * dpr);
      }
      if (history.length > 0) {
        for (let t = 3; t >= 0; t--) {
          ctx.strokeStyle = TIER_CONFIGS[t].color;
          ctx.lineWidth = (t === 3 ? 2.2 : 1.7) * dpr;
          ctx.lineJoin = "round";
          ctx.beginPath();
          for (let i = 0; i < history.length; i++) {
            const snap = history[i];
            const val = this.mode === "orders" ? snap.orders[t] : snap.inventories[t];
            const x = xForWeek(snap.week);
            const y = yForVal(val);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        if (this.mode === "orders") {
          ctx.save();
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 2 * dpr;
          ctx.setLineDash([4 * dpr, 3 * dpr]);
          ctx.beginPath();
          for (let i = 0; i < history.length; i++) {
            const snap = history[i];
            const x = xForWeek(snap.week);
            const y = yForVal(snap.customerDemand);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();
        }
        const last = history[history.length - 1];
        const cx = xForWeek(last.week);
        ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
        ctx.lineWidth = 1 * dpr;
        ctx.beginPath();
        ctx.moveTo(cx, padT);
        ctx.lineTo(cx, padT + plotH);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  // src/ui.ts
  var UIController = class extends eventemitter3_default {
    chart;
    selectedTier = "all";
    elWeek;
    elPlayBtn;
    elSpeedBtn;
    elMuteBtn;
    elCost;
    elFulfill;
    elBullwhip;
    elBanner;
    elPosBtn;
    elPosText;
    elSliderRop;
    elSliderSs;
    elRopVal;
    elSsVal;
    elTitleOverlay;
    elTitleBaseline;
    elHelpModal;
    elSummaryModal;
    maButtons;
    rationButtons;
    tierButtons;
    constructor() {
      super();
      const chartCanvas = document.getElementById("bullwhip-chart");
      this.chart = new BullwhipChart(chartCanvas);
      this.elWeek = document.getElementById("week-pill");
      this.elPlayBtn = document.getElementById("btn-play");
      this.elSpeedBtn = document.getElementById("btn-speed");
      this.elMuteBtn = document.getElementById("btn-mute");
      this.elCost = document.getElementById("kpi-cost");
      this.elFulfill = document.getElementById("kpi-fulfill");
      this.elBullwhip = document.getElementById("kpi-bullwhip");
      this.elBanner = document.getElementById("event-banner");
      this.elPosBtn = document.getElementById("btn-pos");
      this.elPosText = document.getElementById("pos-text");
      this.elSliderRop = document.getElementById("slider-rop");
      this.elSliderSs = document.getElementById("slider-ss");
      this.elRopVal = document.getElementById("rop-val");
      this.elSsVal = document.getElementById("ss-val");
      this.elTitleOverlay = document.getElementById("title-overlay");
      this.elTitleBaseline = document.getElementById("title-baseline");
      this.elHelpModal = document.getElementById("help-modal");
      this.elSummaryModal = document.getElementById("summary-modal");
      this.maButtons = Array.from(document.querySelectorAll("#ma-group .seg-btn"));
      this.rationButtons = Array.from(document.querySelectorAll("#ration-group .seg-btn"));
      this.tierButtons = Array.from(document.querySelectorAll("#tier-tabs .tier-tab"));
      this.bindEvents();
    }
    bindEvents() {
      document.getElementById("btn-start")?.addEventListener("click", () => this.emit("start"));
      this.elPlayBtn.addEventListener("click", () => this.emit("togglePlay"));
      document.getElementById("btn-step")?.addEventListener("click", () => this.emit("step"));
      this.elSpeedBtn.addEventListener("click", () => this.emit("toggleSpeed"));
      document.getElementById("btn-reset")?.addEventListener("click", () => this.emit("reset"));
      this.elMuteBtn.addEventListener("click", () => this.emit("toggleMute"));
      document.getElementById("btn-help")?.addEventListener("click", () => {
        this.elHelpModal.classList.remove("hidden");
      });
      document.getElementById("btn-close-help")?.addEventListener("click", () => {
        this.elHelpModal.classList.add("hidden");
      });
      document.getElementById("btn-play-again")?.addEventListener("click", () => {
        this.elSummaryModal.classList.add("hidden");
        this.emit("reset");
      });
      document.getElementById("btn-inspect-board")?.addEventListener("click", () => {
        this.elSummaryModal.classList.add("hidden");
      });
      const btnOrders = document.getElementById("chart-mode-orders");
      const btnInv = document.getElementById("chart-mode-inv");
      btnOrders.addEventListener("click", () => {
        btnOrders.classList.add("active");
        btnInv.classList.remove("active");
        this.chart.setMode("orders");
      });
      btnInv.addEventListener("click", () => {
        btnInv.classList.add("active");
        btnOrders.classList.remove("active");
        this.chart.setMode("inventory");
      });
      this.elPosBtn.addEventListener("click", () => this.emit("togglePos"));
      for (const btn of this.maButtons) {
        btn.addEventListener("click", () => {
          const val = Number(btn.dataset.ma);
          this.emit("setMa", val);
        });
      }
      for (const btn of this.rationButtons) {
        btn.addEventListener("click", () => {
          const mode = btn.dataset.ration;
          this.emit("setRationing", mode);
        });
      }
      for (const btn of this.tierButtons) {
        btn.addEventListener("click", () => {
          const raw = btn.dataset.tier;
          const t = raw === "all" ? "all" : Number(raw);
          this.emit("selectTier", t);
        });
      }
      this.elSliderRop.addEventListener("input", () => {
        const val = Number(this.elSliderRop.value);
        this.elRopVal.textContent = `${val} u`;
        this.emit("setRop", val);
      });
      this.elSliderSs.addEventListener("input", () => {
        const val = Number(this.elSliderSs.value);
        this.elSsVal.textContent = `${val} u`;
        this.emit("setSafetyStock", val);
      });
      window.addEventListener("resize", () => this.chart.resize());
    }
    resizeChart() {
      this.chart.resize();
    }
    showTitle(visible) {
      this.elTitleOverlay.classList.toggle("hidden", !visible);
      document.getElementById("hud-root")?.classList.toggle("hidden", visible);
      if (!visible) {
        this.chart.resize();
      }
    }
    setTitleBaseline(sim, records) {
      const baseStr = `$${sim.baseline.totalCost.toLocaleString()}`;
      const bestStr = records.bestCost !== null ? ` | Best: $${records.bestCost.toLocaleString()}` : "";
      this.elTitleBaseline.textContent = `${baseStr} (Target <= $${sim.baseline.targetCost.toLocaleString()})${bestStr}`;
    }
    setSelectedTier(tier, sim) {
      this.selectedTier = tier;
      for (const btn of this.tierButtons) {
        const match = String(tier) === btn.dataset.tier;
        btn.classList.toggle("active", match);
      }
      this.syncSliders(sim);
    }
    syncSliders(sim) {
      const idx = this.selectedTier === "all" ? 0 : this.selectedTier;
      const policy = sim.settings.tiers[idx];
      this.elSliderRop.value = String(policy.reorderPoint);
      this.elRopVal.textContent = `${policy.reorderPoint} u`;
      this.elSliderSs.value = String(policy.safetyStock);
      this.elSsVal.textContent = `${policy.safetyStock} u`;
    }
    syncPlayback(isPlaying, speed) {
      this.elPlayBtn.innerHTML = isPlaying ? "&#10074;&#10074; Pause" : "&#9654; Play";
      this.elPlayBtn.classList.toggle("btn-primary", !isPlaying);
      this.elPlayBtn.classList.toggle("btn-amber", isPlaying);
      this.elSpeedBtn.textContent = `${speed}x`;
      this.elSpeedBtn.classList.toggle("btn-active", speed === 2);
    }
    syncMute(muted) {
      this.elMuteBtn.textContent = muted ? "Muted" : "SFX On";
      this.elMuteBtn.classList.toggle("btn-amber", muted);
    }
    syncControls(sim) {
      const pos = sim.settings.posSharing;
      this.elPosBtn.classList.toggle("on", pos);
      this.elPosText.textContent = pos ? "POS Sharing: ON" : "POS Sharing: OFF";
      for (const btn of this.maButtons) {
        btn.classList.toggle("active", Number(btn.dataset.ma) === sim.settings.maWindow);
      }
      for (const btn of this.rationButtons) {
        btn.classList.toggle("active", btn.dataset.ration === sim.settings.rationing);
      }
      this.syncSliders(sim);
    }
    updateTelemetry(sim) {
      const wkStr = String(sim.week).padStart(2, "0");
      this.elWeek.textContent = `W${wkStr} / ${TOTAL_WEEKS}`;
      const targetCost = sim.baseline.targetCost;
      const costCls = sim.totalCost <= targetCost * 0.85 ? "val-good" : sim.totalCost <= targetCost ? "val-warn" : "val-bad";
      this.elCost.innerHTML = `<span class="${costCls}">$${sim.totalCost.toLocaleString()}</span><span class="kpi-sub">/ $${(targetCost / 1e3).toFixed(1)}k</span>`;
      const fulfill = Math.round(sim.getFulfillmentRate() * 10) / 10;
      this.elFulfill.textContent = `${fulfill.toFixed(1)}%`;
      this.elFulfill.className = `kpi-val ${fulfill >= 95 ? "val-good" : fulfill >= 88 ? "val-warn" : "val-bad"}`;
      const bw = sim.getBullwhipIndex();
      this.elBullwhip.textContent = `${bw.toFixed(1)}x`;
      this.elBullwhip.className = `kpi-val ${bw <= 1.8 ? "val-good" : bw <= 3.2 ? "val-warn" : "val-bad"}`;
      this.elBanner.textContent = sim.latestEventText;
      this.elBanner.classList.remove("banner-warn", "banner-alert");
      if (sim.latestEventSeverity === "warn") this.elBanner.classList.add("banner-warn");
      if (sim.latestEventSeverity === "alert") this.elBanner.classList.add("banner-alert");
      this.chart.render(sim.history);
    }
    showSummary(result) {
      const title = document.getElementById("summary-title");
      const grade = document.getElementById("summary-grade");
      const desc = document.getElementById("summary-desc");
      const cost = document.getElementById("sum-cost");
      const savings = document.getElementById("sum-savings");
      const fulfill = document.getElementById("sum-fulfill");
      const bw = document.getElementById("sum-bullwhip");
      title.textContent = result.passed ? "Supply Chain Stabilized!" : "Bullwhip Overwhelmed Network";
      grade.textContent = result.grade;
      grade.className = `grade-badge${result.passed ? "" : " fail"}`;
      desc.textContent = result.summaryText;
      cost.textContent = `$${result.totalCost.toLocaleString()}`;
      cost.className = `big ${result.totalCost <= result.targetCost ? "val-good" : "val-bad"}`;
      savings.textContent = result.savingsPct >= 0 ? `-${result.savingsPct}% vs $${result.baselineCost.toLocaleString()} base` : `+${Math.abs(result.savingsPct)}% vs baseline`;
      fulfill.textContent = `${result.fulfillmentRate.toFixed(1)}%`;
      fulfill.className = `big ${result.fulfillmentRate >= 95 ? "val-good" : "val-bad"}`;
      bw.textContent = `${result.bullwhipIndex.toFixed(1)}x`;
      bw.className = `big ${result.bullwhipIndex <= 1.8 ? "val-good" : result.bullwhipIndex <= 3.2 ? "val-warn" : "val-bad"}`;
      this.elSummaryModal.classList.remove("hidden");
    }
    hideSummary() {
      this.elSummaryModal.classList.add("hidden");
    }
  };

  // src/main.ts
  var DEFAULT_RECORDS = {
    bestCost: null,
    bestFulfillment: 0,
    runsCompleted: 0,
    runsPassed: 0
  };
  async function bootstrap() {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const sim = new SupplyChainSim();
    const ui = new UIController();
    const audio = createAudio({
      bgmVolume: 0.32,
      sfxVolume: 0.65,
      muteStorageKey: "bullwhip_muted"
    });
    let records = await loadState("bullwhip_records", DEFAULT_RECORDS);
    if (!records || typeof records !== "object") {
      records = { ...DEFAULT_RECORDS };
    }
    let screen = "title";
    let isPlaying = false;
    let speed = 1;
    let selectedTier = "all";
    let stepAccumulator = 0;
    let audioLoaded = false;
    const scene = new LogisticsScene();
    const startAudioOnce = async () => {
      audio.unlock();
      if (!audioLoaded) {
        audioLoaded = true;
        await audio.load({
          bgm: "assets/audio/bgm_logistics.mp3",
          tick: "assets/audio/sfx_tick.wav",
          dispatch: "assets/audio/sfx_dispatch.wav",
          toggle: "assets/audio/sfx_toggle.wav",
          amber: "assets/audio/sfx_amber.wav",
          alert: "assets/audio/sfx_alert.wav",
          victory: "assets/audio/sfx_victory.wav",
          fail: "assets/audio/sfx_fail.wav"
        });
      }
      audio.playBgm("bgm", { loop: true, volume: 0.3, fadeMs: 600 });
    };
    const syncWindowGame = () => {
      if (!window.game) return;
      window.game.state = {
        screen,
        week: sim.week,
        maxWeeks: TOTAL_WEEKS,
        score: Math.max(0, Math.round(sim.baseline.totalCost - sim.totalCost)),
        lives: sim.tiers.filter((t) => t.alert !== "stockout").length,
        totalCost: sim.totalCost,
        targetCost: sim.baseline.targetCost,
        fulfillmentRate: Math.round(sim.getFulfillmentRate() * 10) / 10,
        bullwhipIndex: sim.getBullwhipIndex(),
        posSharing: sim.settings.posSharing,
        maWindow: sim.settings.maWindow,
        rationing: sim.settings.rationing,
        isPlaying,
        player: { x: 640, y: 360 }
      };
    };
    const advanceOneWeek = () => {
      if (sim.isComplete()) return;
      const snap = sim.stepWeek();
      ui.updateTelemetry(sim);
      scene.triggerWeekVisuals(snap);
      const hasStockout = sim.tiers.some((t) => t.alert === "stockout");
      const hasOverstock = sim.tiers.some((t) => t.alert === "overstock");
      if (hasStockout) {
        audio.playSfx("alert", { volume: 0.55, minGapMs: 250 });
      } else if (hasOverstock) {
        audio.playSfx("amber", { volume: 0.45, minGapMs: 250 });
      } else {
        audio.playSfx("tick", { volume: 0.4, minGapMs: 120 });
      }
      if (sim.isComplete()) {
        isPlaying = false;
        screen = "gameover";
        ui.syncPlayback(isPlaying, speed);
        const result = sim.evaluateRun();
        audio.playSfx(result.passed ? "victory" : "fail", { volume: 0.75 });
        ui.showSummary(result);
        records.runsCompleted += 1;
        if (result.passed) {
          records.runsPassed += 1;
          if (records.bestCost === null || result.totalCost < records.bestCost) {
            records.bestCost = result.totalCost;
          }
        }
        records.bestFulfillment = Math.max(records.bestFulfillment, result.fulfillmentRate);
        void saveState("bullwhip_records", records);
        ui.setTitleBaseline(sim, records);
      }
      syncWindowGame();
    };
    const startRun = () => {
      void startAudioOnce();
      audio.playSfx("toggle", { volume: 0.6 });
      screen = "playing";
      isPlaying = true;
      stepAccumulator = 0;
      ui.showTitle(false);
      ui.hideSummary();
      ui.syncPlayback(isPlaying, speed);
      ui.resizeChart();
      ui.updateTelemetry(sim);
      syncWindowGame();
    };
    const resetRun = () => {
      audio.playSfx("toggle", { volume: 0.5 });
      sim.reset(true);
      scene.clearTransits();
      screen = "playing";
      isPlaying = false;
      stepAccumulator = 0;
      ui.hideSummary();
      ui.syncPlayback(isPlaying, speed);
      ui.syncControls(sim);
      ui.updateTelemetry(sim);
      syncWindowGame();
    };
    const selectTier = (tier) => {
      selectedTier = tier;
      scene.setSelectedTier(tier);
      ui.setSelectedTier(tier, sim);
      audio.playSfx("tick", { volume: 0.35, minGapMs: 60 });
    };
    scene.bind(
      sim,
      (tierId) => selectTier(tierId),
      () => {
        ui.setTitleBaseline(sim, records);
        ui.syncControls(sim);
        ui.syncPlayback(isPlaying, speed);
        ui.syncMute(audio.isMuted());
        ui.resizeChart();
        ui.updateTelemetry(sim);
        syncWindowGame();
      }
    );
    ui.on("start", startRun);
    ui.on("togglePlay", () => {
      void startAudioOnce();
      if (screen === "title") {
        startRun();
        return;
      }
      if (sim.isComplete()) {
        resetRun();
        isPlaying = true;
        ui.syncPlayback(isPlaying, speed);
        syncWindowGame();
        return;
      }
      isPlaying = !isPlaying;
      audio.playSfx("toggle", { volume: 0.45 });
      ui.syncPlayback(isPlaying, speed);
      syncWindowGame();
    });
    ui.on("step", () => {
      void startAudioOnce();
      if (screen === "title") {
        screen = "playing";
        ui.showTitle(false);
      }
      isPlaying = false;
      ui.syncPlayback(isPlaying, speed);
      advanceOneWeek();
    });
    ui.on("toggleSpeed", () => {
      speed = speed === 1 ? 2 : 1;
      audio.playSfx("tick", { volume: 0.4 });
      ui.syncPlayback(isPlaying, speed);
    });
    ui.on("reset", resetRun);
    ui.on("toggleMute", () => {
      void startAudioOnce();
      audio.toggleMute();
      ui.syncMute(audio.isMuted());
    });
    ui.on("togglePos", () => {
      void startAudioOnce();
      sim.settings.posSharing = !sim.settings.posSharing;
      audio.playSfx("toggle", { volume: 0.65 });
      ui.syncControls(sim);
      syncWindowGame();
    });
    ui.on("setMa", (ma) => {
      void startAudioOnce();
      sim.settings.maWindow = ma;
      audio.playSfx("tick", { volume: 0.45 });
      ui.syncControls(sim);
      syncWindowGame();
    });
    ui.on("setRationing", (mode) => {
      void startAudioOnce();
      sim.settings.rationing = mode;
      audio.playSfx("toggle", { volume: 0.5 });
      ui.syncControls(sim);
      syncWindowGame();
    });
    ui.on("selectTier", (tier) => selectTier(tier));
    ui.on("setRop", (val) => {
      if (selectedTier === "all") {
        for (const t of sim.settings.tiers) t.reorderPoint = val;
      } else {
        sim.settings.tiers[selectedTier].reorderPoint = val;
      }
      syncWindowGame();
    });
    ui.on("setSafetyStock", (val) => {
      if (selectedTier === "all") {
        for (const t of sim.settings.tiers) t.safetyStock = val;
      } else {
        sim.settings.tiers[selectedTier].safetyStock = val;
      }
      syncWindowGame();
    });
    window.addEventListener("keydown", (ev) => {
      if (ev.target instanceof HTMLInputElement) return;
      if (ev.code === "Space") {
        ev.preventDefault();
        ui.emit("togglePlay");
      } else if (ev.code === "ArrowRight") {
        ev.preventDefault();
        ui.emit("step");
      } else if (ev.code === "KeyP") {
        ui.emit("togglePos");
      } else if (ev.code === "KeyM") {
        ui.emit("toggleMute");
      }
    });
    const phaserGame = new import_phaser2.default.Game({
      type: import_phaser2.default.AUTO,
      parent: "game-container",
      backgroundColor: "#0b1320",
      scale: {
        mode: import_phaser2.default.Scale.RESIZE,
        width: window.innerWidth,
        height: window.innerHeight
      },
      render: {
        antialias: true,
        mipmapFilter: "LINEAR_MIPMAP_LINEAR"
      },
      scene: [scene]
    });
    phaserGame.canvas?.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      isPlaying = false;
      ui.syncPlayback(isPlaying, speed);
    });
    const tickSimulation = (dtSeconds) => {
      if (screen !== "playing" || !isPlaying || sim.isComplete()) return;
      const weekInterval = speed === 2 ? 0.6 : 1.15;
      stepAccumulator += dtSeconds;
      while (stepAccumulator >= weekInterval && !sim.isComplete()) {
        stepAccumulator -= weekInterval;
        advanceOneWeek();
      }
    };
    phaserGame.events.on("step", (_time, delta) => {
      tickSimulation(Math.min(0.1, delta / 1e3));
    });
    const handle = {
      state: {
        screen,
        week: sim.week,
        maxWeeks: TOTAL_WEEKS,
        score: 0,
        lives: 4,
        totalCost: sim.totalCost,
        targetCost: sim.baseline.targetCost,
        fulfillmentRate: 100,
        bullwhipIndex: 1,
        posSharing: sim.settings.posSharing,
        maWindow: sim.settings.maWindow,
        rationing: sim.settings.rationing,
        isPlaying,
        player: { x: 640, y: 360 }
      },
      sim(seconds) {
        const steps = Math.max(1, Math.ceil(seconds / 0.1));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          tickSimulation(dt);
        }
        syncWindowGame();
      },
      stepWeek() {
        advanceOneWeek();
      },
      pause() {
        isPlaying = false;
        ui.syncPlayback(isPlaying, speed);
        syncWindowGame();
      },
      resume() {
        isPlaying = true;
        ui.syncPlayback(isPlaying, speed);
        syncWindowGame();
      },
      setPosSharing(enabled) {
        sim.settings.posSharing = enabled;
        ui.syncControls(sim);
        syncWindowGame();
      },
      setMaWindow(win) {
        sim.settings.maWindow = win;
        ui.syncControls(sim);
        syncWindowGame();
      },
      setRationing(mode) {
        sim.settings.rationing = mode;
        ui.syncControls(sim);
        syncWindowGame();
      },
      startRun,
      resetRun
    };
    window.game = handle;
    syncWindowGame();
  }
  void bootstrap();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLWNFOWdXSy9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uLy4uL2hvbWUvc2FuZGJveC9ub2RlX21vZHVsZXMvZXZlbnRlbWl0dGVyMy9pbmRleC5qcyIsICIuLi9zcmMvbWFpbi50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvYXVkaW8udHMiLCAiLi4vc3JjL3NjZW5lcy9Mb2dpc3RpY3NTY2VuZS50cyIsICIuLi9zcmMvc2ltLnRzIiwgIi4uLy4uL2hvbWUvc2FuZGJveC9ub2RlX21vZHVsZXMvZXZlbnRlbWl0dGVyMy9pbmRleC5tanMiLCAiLi4vc3JjL2NoYXJ0LnRzIiwgIi4uL3NyYy91aS50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsibW9kdWxlLmV4cG9ydHMgPSBnbG9iYWxUaGlzLlBoYXNlcjtcbiIsICIndXNlIHN0cmljdCc7XG5cbnZhciBoYXMgPSBPYmplY3QucHJvdG90eXBlLmhhc093blByb3BlcnR5XG4gICwgcHJlZml4ID0gJ34nO1xuXG4vKipcbiAqIENvbnN0cnVjdG9yIHRvIGNyZWF0ZSBhIHN0b3JhZ2UgZm9yIG91ciBgRUVgIG9iamVjdHMuXG4gKiBBbiBgRXZlbnRzYCBpbnN0YW5jZSBpcyBhIHBsYWluIG9iamVjdCB3aG9zZSBwcm9wZXJ0aWVzIGFyZSBldmVudCBuYW1lcy5cbiAqXG4gKiBAY29uc3RydWN0b3JcbiAqIEBwcml2YXRlXG4gKi9cbmZ1bmN0aW9uIEV2ZW50cygpIHt9XG5cbi8vXG4vLyBXZSB0cnkgdG8gbm90IGluaGVyaXQgZnJvbSBgT2JqZWN0LnByb3RvdHlwZWAuIEluIHNvbWUgZW5naW5lcyBjcmVhdGluZyBhblxuLy8gaW5zdGFuY2UgaW4gdGhpcyB3YXkgaXMgZmFzdGVyIHRoYW4gY2FsbGluZyBgT2JqZWN0LmNyZWF0ZShudWxsKWAgZGlyZWN0bHkuXG4vLyBJZiBgT2JqZWN0LmNyZWF0ZShudWxsKWAgaXMgbm90IHN1cHBvcnRlZCB3ZSBwcmVmaXggdGhlIGV2ZW50IG5hbWVzIHdpdGggYVxuLy8gY2hhcmFjdGVyIHRvIG1ha2Ugc3VyZSB0aGF0IHRoZSBidWlsdC1pbiBvYmplY3QgcHJvcGVydGllcyBhcmUgbm90XG4vLyBvdmVycmlkZGVuIG9yIHVzZWQgYXMgYW4gYXR0YWNrIHZlY3Rvci5cbi8vXG5pZiAoT2JqZWN0LmNyZWF0ZSkge1xuICBFdmVudHMucHJvdG90eXBlID0gT2JqZWN0LmNyZWF0ZShudWxsKTtcblxuICAvL1xuICAvLyBUaGlzIGhhY2sgaXMgbmVlZGVkIGJlY2F1c2UgdGhlIGBfX3Byb3RvX19gIHByb3BlcnR5IGlzIHN0aWxsIGluaGVyaXRlZCBpblxuICAvLyBzb21lIG9sZCBicm93c2VycyBsaWtlIEFuZHJvaWQgNCwgaVBob25lIDUuMSwgT3BlcmEgMTEgYW5kIFNhZmFyaSA1LlxuICAvL1xuICBpZiAoIW5ldyBFdmVudHMoKS5fX3Byb3RvX18pIHByZWZpeCA9IGZhbHNlO1xufVxuXG4vKipcbiAqIFJlcHJlc2VudGF0aW9uIG9mIGEgc2luZ2xlIGV2ZW50IGxpc3RlbmVyLlxuICpcbiAqIEBwYXJhbSB7RnVuY3Rpb259IGZuIFRoZSBsaXN0ZW5lciBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gY29udGV4dCBUaGUgY29udGV4dCB0byBpbnZva2UgdGhlIGxpc3RlbmVyIHdpdGguXG4gKiBAcGFyYW0ge0Jvb2xlYW59IFtvbmNlPWZhbHNlXSBTcGVjaWZ5IGlmIHRoZSBsaXN0ZW5lciBpcyBhIG9uZS10aW1lIGxpc3RlbmVyLlxuICogQGNvbnN0cnVjdG9yXG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBFRShmbiwgY29udGV4dCwgb25jZSkge1xuICB0aGlzLmZuID0gZm47XG4gIHRoaXMuY29udGV4dCA9IGNvbnRleHQ7XG4gIHRoaXMub25jZSA9IG9uY2UgfHwgZmFsc2U7XG59XG5cbi8qKlxuICogQWRkIGEgbGlzdGVuZXIgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHtFdmVudEVtaXR0ZXJ9IGVtaXR0ZXIgUmVmZXJlbmNlIHRvIHRoZSBgRXZlbnRFbWl0dGVyYCBpbnN0YW5jZS5cbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEBwYXJhbSB7RnVuY3Rpb259IGZuIFRoZSBsaXN0ZW5lciBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gY29udGV4dCBUaGUgY29udGV4dCB0byBpbnZva2UgdGhlIGxpc3RlbmVyIHdpdGguXG4gKiBAcGFyYW0ge0Jvb2xlYW59IG9uY2UgU3BlY2lmeSBpZiB0aGUgbGlzdGVuZXIgaXMgYSBvbmUtdGltZSBsaXN0ZW5lci5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9XG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBhZGRMaXN0ZW5lcihlbWl0dGVyLCBldmVudCwgZm4sIGNvbnRleHQsIG9uY2UpIHtcbiAgaWYgKHR5cGVvZiBmbiAhPT0gJ2Z1bmN0aW9uJykge1xuICAgIHRocm93IG5ldyBUeXBlRXJyb3IoJ1RoZSBsaXN0ZW5lciBtdXN0IGJlIGEgZnVuY3Rpb24nKTtcbiAgfVxuXG4gIHZhciBsaXN0ZW5lciA9IG5ldyBFRShmbiwgY29udGV4dCB8fCBlbWl0dGVyLCBvbmNlKVxuICAgICwgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcblxuICBpZiAoIWVtaXR0ZXIuX2V2ZW50c1tldnRdKSBlbWl0dGVyLl9ldmVudHNbZXZ0XSA9IGxpc3RlbmVyLCBlbWl0dGVyLl9ldmVudHNDb3VudCsrO1xuICBlbHNlIGlmICghZW1pdHRlci5fZXZlbnRzW2V2dF0uZm4pIGVtaXR0ZXIuX2V2ZW50c1tldnRdLnB1c2gobGlzdGVuZXIpO1xuICBlbHNlIGVtaXR0ZXIuX2V2ZW50c1tldnRdID0gW2VtaXR0ZXIuX2V2ZW50c1tldnRdLCBsaXN0ZW5lcl07XG5cbiAgcmV0dXJuIGVtaXR0ZXI7XG59XG5cbi8qKlxuICogQ2xlYXIgZXZlbnQgYnkgbmFtZS5cbiAqXG4gKiBAcGFyYW0ge0V2ZW50RW1pdHRlcn0gZW1pdHRlciBSZWZlcmVuY2UgdG8gdGhlIGBFdmVudEVtaXR0ZXJgIGluc3RhbmNlLlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2dCBUaGUgRXZlbnQgbmFtZS5cbiAqIEBwcml2YXRlXG4gKi9cbmZ1bmN0aW9uIGNsZWFyRXZlbnQoZW1pdHRlciwgZXZ0KSB7XG4gIGlmICgtLWVtaXR0ZXIuX2V2ZW50c0NvdW50ID09PSAwKSBlbWl0dGVyLl9ldmVudHMgPSBuZXcgRXZlbnRzKCk7XG4gIGVsc2UgZGVsZXRlIGVtaXR0ZXIuX2V2ZW50c1tldnRdO1xufVxuXG4vKipcbiAqIE1pbmltYWwgYEV2ZW50RW1pdHRlcmAgaW50ZXJmYWNlIHRoYXQgaXMgbW9sZGVkIGFnYWluc3QgdGhlIE5vZGUuanNcbiAqIGBFdmVudEVtaXR0ZXJgIGludGVyZmFjZS5cbiAqXG4gKiBAY29uc3RydWN0b3JcbiAqIEBwdWJsaWNcbiAqL1xuZnVuY3Rpb24gRXZlbnRFbWl0dGVyKCkge1xuICB0aGlzLl9ldmVudHMgPSBuZXcgRXZlbnRzKCk7XG4gIHRoaXMuX2V2ZW50c0NvdW50ID0gMDtcbn1cblxuLyoqXG4gKiBSZXR1cm4gYW4gYXJyYXkgbGlzdGluZyB0aGUgZXZlbnRzIGZvciB3aGljaCB0aGUgZW1pdHRlciBoYXMgcmVnaXN0ZXJlZFxuICogbGlzdGVuZXJzLlxuICpcbiAqIEByZXR1cm5zIHtBcnJheX1cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5ldmVudE5hbWVzID0gZnVuY3Rpb24gZXZlbnROYW1lcygpIHtcbiAgdmFyIG5hbWVzID0gW11cbiAgICAsIGV2ZW50c1xuICAgICwgbmFtZTtcblxuICBpZiAodGhpcy5fZXZlbnRzQ291bnQgPT09IDApIHJldHVybiBuYW1lcztcblxuICBmb3IgKG5hbWUgaW4gKGV2ZW50cyA9IHRoaXMuX2V2ZW50cykpIHtcbiAgICBpZiAoaGFzLmNhbGwoZXZlbnRzLCBuYW1lKSkgbmFtZXMucHVzaChwcmVmaXggPyBuYW1lLnNsaWNlKDEpIDogbmFtZSk7XG4gIH1cblxuICBpZiAoT2JqZWN0LmdldE93blByb3BlcnR5U3ltYm9scykge1xuICAgIHJldHVybiBuYW1lcy5jb25jYXQoT2JqZWN0LmdldE93blByb3BlcnR5U3ltYm9scyhldmVudHMpKTtcbiAgfVxuXG4gIHJldHVybiBuYW1lcztcbn07XG5cbi8qKlxuICogUmV0dXJuIHRoZSBsaXN0ZW5lcnMgcmVnaXN0ZXJlZCBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcmV0dXJucyB7QXJyYXl9IFRoZSByZWdpc3RlcmVkIGxpc3RlbmVycy5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5saXN0ZW5lcnMgPSBmdW5jdGlvbiBsaXN0ZW5lcnMoZXZlbnQpIHtcbiAgdmFyIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnRcbiAgICAsIGhhbmRsZXJzID0gdGhpcy5fZXZlbnRzW2V2dF07XG5cbiAgaWYgKCFoYW5kbGVycykgcmV0dXJuIFtdO1xuICBpZiAoaGFuZGxlcnMuZm4pIHJldHVybiBbaGFuZGxlcnMuZm5dO1xuXG4gIGZvciAodmFyIGkgPSAwLCBsID0gaGFuZGxlcnMubGVuZ3RoLCBlZSA9IG5ldyBBcnJheShsKTsgaSA8IGw7IGkrKykge1xuICAgIGVlW2ldID0gaGFuZGxlcnNbaV0uZm47XG4gIH1cblxuICByZXR1cm4gZWU7XG59O1xuXG4vKipcbiAqIFJldHVybiB0aGUgbnVtYmVyIG9mIGxpc3RlbmVycyBsaXN0ZW5pbmcgdG8gYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcmV0dXJucyB7TnVtYmVyfSBUaGUgbnVtYmVyIG9mIGxpc3RlbmVycy5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5saXN0ZW5lckNvdW50ID0gZnVuY3Rpb24gbGlzdGVuZXJDb3VudChldmVudCkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudFxuICAgICwgbGlzdGVuZXJzID0gdGhpcy5fZXZlbnRzW2V2dF07XG5cbiAgaWYgKCFsaXN0ZW5lcnMpIHJldHVybiAwO1xuICBpZiAobGlzdGVuZXJzLmZuKSByZXR1cm4gMTtcbiAgcmV0dXJuIGxpc3RlbmVycy5sZW5ndGg7XG59O1xuXG4vKipcbiAqIENhbGxzIGVhY2ggb2YgdGhlIGxpc3RlbmVycyByZWdpc3RlcmVkIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtCb29sZWFufSBgdHJ1ZWAgaWYgdGhlIGV2ZW50IGhhZCBsaXN0ZW5lcnMsIGVsc2UgYGZhbHNlYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5lbWl0ID0gZnVuY3Rpb24gZW1pdChldmVudCwgYTEsIGEyLCBhMywgYTQsIGE1KSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuXG4gIGlmICghdGhpcy5fZXZlbnRzW2V2dF0pIHJldHVybiBmYWxzZTtcblxuICB2YXIgbGlzdGVuZXJzID0gdGhpcy5fZXZlbnRzW2V2dF1cbiAgICAsIGxlbiA9IGFyZ3VtZW50cy5sZW5ndGhcbiAgICAsIGFyZ3NcbiAgICAsIGk7XG5cbiAgaWYgKGxpc3RlbmVycy5mbikge1xuICAgIGlmIChsaXN0ZW5lcnMub25jZSkgdGhpcy5yZW1vdmVMaXN0ZW5lcihldmVudCwgbGlzdGVuZXJzLmZuLCB1bmRlZmluZWQsIHRydWUpO1xuXG4gICAgc3dpdGNoIChsZW4pIHtcbiAgICAgIGNhc2UgMTogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0KSwgdHJ1ZTtcbiAgICAgIGNhc2UgMjogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSksIHRydWU7XG4gICAgICBjYXNlIDM6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyKSwgdHJ1ZTtcbiAgICAgIGNhc2UgNDogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSwgYTIsIGEzKSwgdHJ1ZTtcbiAgICAgIGNhc2UgNTogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSwgYTIsIGEzLCBhNCksIHRydWU7XG4gICAgICBjYXNlIDY6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyLCBhMywgYTQsIGE1KSwgdHJ1ZTtcbiAgICB9XG5cbiAgICBmb3IgKGkgPSAxLCBhcmdzID0gbmV3IEFycmF5KGxlbiAtMSk7IGkgPCBsZW47IGkrKykge1xuICAgICAgYXJnc1tpIC0gMV0gPSBhcmd1bWVudHNbaV07XG4gICAgfVxuXG4gICAgbGlzdGVuZXJzLmZuLmFwcGx5KGxpc3RlbmVycy5jb250ZXh0LCBhcmdzKTtcbiAgfSBlbHNlIHtcbiAgICB2YXIgbGVuZ3RoID0gbGlzdGVuZXJzLmxlbmd0aFxuICAgICAgLCBqO1xuXG4gICAgZm9yIChpID0gMDsgaSA8IGxlbmd0aDsgaSsrKSB7XG4gICAgICBpZiAobGlzdGVuZXJzW2ldLm9uY2UpIHRoaXMucmVtb3ZlTGlzdGVuZXIoZXZlbnQsIGxpc3RlbmVyc1tpXS5mbiwgdW5kZWZpbmVkLCB0cnVlKTtcblxuICAgICAgc3dpdGNoIChsZW4pIHtcbiAgICAgICAgY2FzZSAxOiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCk7IGJyZWFrO1xuICAgICAgICBjYXNlIDI6IGxpc3RlbmVyc1tpXS5mbi5jYWxsKGxpc3RlbmVyc1tpXS5jb250ZXh0LCBhMSk7IGJyZWFrO1xuICAgICAgICBjYXNlIDM6IGxpc3RlbmVyc1tpXS5mbi5jYWxsKGxpc3RlbmVyc1tpXS5jb250ZXh0LCBhMSwgYTIpOyBicmVhaztcbiAgICAgICAgY2FzZSA0OiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCwgYTEsIGEyLCBhMyk7IGJyZWFrO1xuICAgICAgICBkZWZhdWx0OlxuICAgICAgICAgIGlmICghYXJncykgZm9yIChqID0gMSwgYXJncyA9IG5ldyBBcnJheShsZW4gLTEpOyBqIDwgbGVuOyBqKyspIHtcbiAgICAgICAgICAgIGFyZ3NbaiAtIDFdID0gYXJndW1lbnRzW2pdO1xuICAgICAgICAgIH1cblxuICAgICAgICAgIGxpc3RlbmVyc1tpXS5mbi5hcHBseShsaXN0ZW5lcnNbaV0uY29udGV4dCwgYXJncyk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcmV0dXJuIHRydWU7XG59O1xuXG4vKipcbiAqIEFkZCBhIGxpc3RlbmVyIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEBwYXJhbSB7RnVuY3Rpb259IGZuIFRoZSBsaXN0ZW5lciBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gW2NvbnRleHQ9dGhpc10gVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLm9uID0gZnVuY3Rpb24gb24oZXZlbnQsIGZuLCBjb250ZXh0KSB7XG4gIHJldHVybiBhZGRMaXN0ZW5lcih0aGlzLCBldmVudCwgZm4sIGNvbnRleHQsIGZhbHNlKTtcbn07XG5cbi8qKlxuICogQWRkIGEgb25lLXRpbWUgbGlzdGVuZXIgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBbY29udGV4dD10aGlzXSBUaGUgY29udGV4dCB0byBpbnZva2UgdGhlIGxpc3RlbmVyIHdpdGguXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfSBgdGhpc2AuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUub25jZSA9IGZ1bmN0aW9uIG9uY2UoZXZlbnQsIGZuLCBjb250ZXh0KSB7XG4gIHJldHVybiBhZGRMaXN0ZW5lcih0aGlzLCBldmVudCwgZm4sIGNvbnRleHQsIHRydWUpO1xufTtcblxuLyoqXG4gKiBSZW1vdmUgdGhlIGxpc3RlbmVycyBvZiBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEBwYXJhbSB7RnVuY3Rpb259IGZuIE9ubHkgcmVtb3ZlIHRoZSBsaXN0ZW5lcnMgdGhhdCBtYXRjaCB0aGlzIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBjb250ZXh0IE9ubHkgcmVtb3ZlIHRoZSBsaXN0ZW5lcnMgdGhhdCBoYXZlIHRoaXMgY29udGV4dC5cbiAqIEBwYXJhbSB7Qm9vbGVhbn0gb25jZSBPbmx5IHJlbW92ZSBvbmUtdGltZSBsaXN0ZW5lcnMuXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfSBgdGhpc2AuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUucmVtb3ZlTGlzdGVuZXIgPSBmdW5jdGlvbiByZW1vdmVMaXN0ZW5lcihldmVudCwgZm4sIGNvbnRleHQsIG9uY2UpIHtcbiAgdmFyIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnQ7XG5cbiAgaWYgKCF0aGlzLl9ldmVudHNbZXZ0XSkgcmV0dXJuIHRoaXM7XG4gIGlmICghZm4pIHtcbiAgICBjbGVhckV2ZW50KHRoaXMsIGV2dCk7XG4gICAgcmV0dXJuIHRoaXM7XG4gIH1cblxuICB2YXIgbGlzdGVuZXJzID0gdGhpcy5fZXZlbnRzW2V2dF07XG5cbiAgaWYgKGxpc3RlbmVycy5mbikge1xuICAgIGlmIChcbiAgICAgIGxpc3RlbmVycy5mbiA9PT0gZm4gJiZcbiAgICAgICghb25jZSB8fCBsaXN0ZW5lcnMub25jZSkgJiZcbiAgICAgICghY29udGV4dCB8fCBsaXN0ZW5lcnMuY29udGV4dCA9PT0gY29udGV4dClcbiAgICApIHtcbiAgICAgIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgICB9XG4gIH0gZWxzZSB7XG4gICAgZm9yICh2YXIgaSA9IDAsIGV2ZW50cyA9IFtdLCBsZW5ndGggPSBsaXN0ZW5lcnMubGVuZ3RoOyBpIDwgbGVuZ3RoOyBpKyspIHtcbiAgICAgIGlmIChcbiAgICAgICAgbGlzdGVuZXJzW2ldLmZuICE9PSBmbiB8fFxuICAgICAgICAob25jZSAmJiAhbGlzdGVuZXJzW2ldLm9uY2UpIHx8XG4gICAgICAgIChjb250ZXh0ICYmIGxpc3RlbmVyc1tpXS5jb250ZXh0ICE9PSBjb250ZXh0KVxuICAgICAgKSB7XG4gICAgICAgIGV2ZW50cy5wdXNoKGxpc3RlbmVyc1tpXSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy9cbiAgICAvLyBSZXNldCB0aGUgYXJyYXksIG9yIHJlbW92ZSBpdCBjb21wbGV0ZWx5IGlmIHdlIGhhdmUgbm8gbW9yZSBsaXN0ZW5lcnMuXG4gICAgLy9cbiAgICBpZiAoZXZlbnRzLmxlbmd0aCkgdGhpcy5fZXZlbnRzW2V2dF0gPSBldmVudHMubGVuZ3RoID09PSAxID8gZXZlbnRzWzBdIDogZXZlbnRzO1xuICAgIGVsc2UgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICB9XG5cbiAgcmV0dXJuIHRoaXM7XG59O1xuXG4vKipcbiAqIFJlbW92ZSBhbGwgbGlzdGVuZXJzLCBvciB0aG9zZSBvZiB0aGUgc3BlY2lmaWVkIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBbZXZlbnRdIFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLnJlbW92ZUFsbExpc3RlbmVycyA9IGZ1bmN0aW9uIHJlbW92ZUFsbExpc3RlbmVycyhldmVudCkge1xuICB2YXIgZXZ0O1xuXG4gIGlmIChldmVudCkge1xuICAgIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnQ7XG4gICAgaWYgKHRoaXMuX2V2ZW50c1tldnRdKSBjbGVhckV2ZW50KHRoaXMsIGV2dCk7XG4gIH0gZWxzZSB7XG4gICAgdGhpcy5fZXZlbnRzID0gbmV3IEV2ZW50cygpO1xuICAgIHRoaXMuX2V2ZW50c0NvdW50ID0gMDtcbiAgfVxuXG4gIHJldHVybiB0aGlzO1xufTtcblxuLy9cbi8vIEFsaWFzIG1ldGhvZHMgbmFtZXMgYmVjYXVzZSBwZW9wbGUgcm9sbCBsaWtlIHRoYXQuXG4vL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vZmYgPSBFdmVudEVtaXR0ZXIucHJvdG90eXBlLnJlbW92ZUxpc3RlbmVyO1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5hZGRMaXN0ZW5lciA9IEV2ZW50RW1pdHRlci5wcm90b3R5cGUub247XG5cbi8vXG4vLyBFeHBvc2UgdGhlIHByZWZpeC5cbi8vXG5FdmVudEVtaXR0ZXIucHJlZml4ZWQgPSBwcmVmaXg7XG5cbi8vXG4vLyBBbGxvdyBgRXZlbnRFbWl0dGVyYCB0byBiZSBpbXBvcnRlZCBhcyBtb2R1bGUgbmFtZXNwYWNlLlxuLy9cbkV2ZW50RW1pdHRlci5FdmVudEVtaXR0ZXIgPSBFdmVudEVtaXR0ZXI7XG5cbi8vXG4vLyBFeHBvc2UgdGhlIG1vZHVsZS5cbi8vXG5pZiAoJ3VuZGVmaW5lZCcgIT09IHR5cGVvZiBtb2R1bGUpIHtcbiAgbW9kdWxlLmV4cG9ydHMgPSBFdmVudEVtaXR0ZXI7XG59XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgY3JlYXRlQXVkaW8gfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcbmltcG9ydCB7IGxvYWRTdGF0ZSwgc2F2ZVN0YXRlIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5pbXBvcnQgeyBMb2dpc3RpY3NTY2VuZSB9IGZyb20gJy4vc2NlbmVzL0xvZ2lzdGljc1NjZW5lJztcbmltcG9ydCB7IFN1cHBseUNoYWluU2ltLCBUT1RBTF9XRUVLUyB9IGZyb20gJy4vc2ltJztcbmltcG9ydCB7IFVJQ29udHJvbGxlciB9IGZyb20gJy4vdWknO1xuaW1wb3J0IHR5cGUgeyBHYW1lSGFuZGxlLCBSYXRpb25pbmdNb2RlLCBTYXZlZFJlY29yZHMsIFRpZXJJZCB9IGZyb20gJy4vdHlwZXMnO1xuXG5jb25zdCBERUZBVUxUX1JFQ09SRFM6IFNhdmVkUmVjb3JkcyA9IHtcbiAgYmVzdENvc3Q6IG51bGwsXG4gIGJlc3RGdWxmaWxsbWVudDogMCxcbiAgcnVuc0NvbXBsZXRlZDogMCxcbiAgcnVuc1Bhc3NlZDogMCxcbn07XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3RzdHJhcCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgLy8gV2FpdCBmb3IgYnVuZGxlZCBPRkwgZm9udHMgYmVmb3JlIHJlbmRlcmluZyBjYW52YXMgdGV4dFxuICBpZiAoZG9jdW1lbnQuZm9udHMgJiYgZG9jdW1lbnQuZm9udHMucmVhZHkpIHtcbiAgICBhd2FpdCBkb2N1bWVudC5mb250cy5yZWFkeTtcbiAgfVxuXG4gIGNvbnN0IHNpbSA9IG5ldyBTdXBwbHlDaGFpblNpbSgpO1xuICBjb25zdCB1aSA9IG5ldyBVSUNvbnRyb2xsZXIoKTtcbiAgY29uc3QgYXVkaW8gPSBjcmVhdGVBdWRpbyh7XG4gICAgYmdtVm9sdW1lOiAwLjMyLFxuICAgIHNmeFZvbHVtZTogMC42NSxcbiAgICBtdXRlU3RvcmFnZUtleTogJ2J1bGx3aGlwX211dGVkJyxcbiAgfSk7XG5cbiAgbGV0IHJlY29yZHM6IFNhdmVkUmVjb3JkcyA9IGF3YWl0IGxvYWRTdGF0ZTxTYXZlZFJlY29yZHM+KCdidWxsd2hpcF9yZWNvcmRzJywgREVGQVVMVF9SRUNPUkRTKTtcbiAgaWYgKCFyZWNvcmRzIHx8IHR5cGVvZiByZWNvcmRzICE9PSAnb2JqZWN0Jykge1xuICAgIHJlY29yZHMgPSB7IC4uLkRFRkFVTFRfUkVDT1JEUyB9O1xuICB9XG5cbiAgbGV0IHNjcmVlbjogJ3RpdGxlJyB8ICdwbGF5aW5nJyB8ICdnYW1lb3ZlcicgPSAndGl0bGUnO1xuICBsZXQgaXNQbGF5aW5nID0gZmFsc2U7XG4gIGxldCBzcGVlZDogMSB8IDIgPSAxO1xuICBsZXQgc2VsZWN0ZWRUaWVyOiBUaWVySWQgfCAnYWxsJyA9ICdhbGwnO1xuICBsZXQgc3RlcEFjY3VtdWxhdG9yID0gMDtcbiAgbGV0IGF1ZGlvTG9hZGVkID0gZmFsc2U7XG5cbiAgY29uc3Qgc2NlbmUgPSBuZXcgTG9naXN0aWNzU2NlbmUoKTtcblxuICBjb25zdCBzdGFydEF1ZGlvT25jZSA9IGFzeW5jICgpID0+IHtcbiAgICBhdWRpby51bmxvY2soKTtcbiAgICBpZiAoIWF1ZGlvTG9hZGVkKSB7XG4gICAgICBhdWRpb0xvYWRlZCA9IHRydWU7XG4gICAgICBhd2FpdCBhdWRpby5sb2FkKHtcbiAgICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL2JnbV9sb2dpc3RpY3MubXAzJyxcbiAgICAgICAgdGljazogJ2Fzc2V0cy9hdWRpby9zZnhfdGljay53YXYnLFxuICAgICAgICBkaXNwYXRjaDogJ2Fzc2V0cy9hdWRpby9zZnhfZGlzcGF0Y2gud2F2JyxcbiAgICAgICAgdG9nZ2xlOiAnYXNzZXRzL2F1ZGlvL3NmeF90b2dnbGUud2F2JyxcbiAgICAgICAgYW1iZXI6ICdhc3NldHMvYXVkaW8vc2Z4X2FtYmVyLndhdicsXG4gICAgICAgIGFsZXJ0OiAnYXNzZXRzL2F1ZGlvL3NmeF9hbGVydC53YXYnLFxuICAgICAgICB2aWN0b3J5OiAnYXNzZXRzL2F1ZGlvL3NmeF92aWN0b3J5LndhdicsXG4gICAgICAgIGZhaWw6ICdhc3NldHMvYXVkaW8vc2Z4X2ZhaWwud2F2JyxcbiAgICAgIH0pO1xuICAgIH1cbiAgICBhdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4zLCBmYWRlTXM6IDYwMCB9KTtcbiAgfTtcblxuICBjb25zdCBzeW5jV2luZG93R2FtZSA9ICgpID0+IHtcbiAgICBpZiAoIXdpbmRvdy5nYW1lKSByZXR1cm47XG4gICAgd2luZG93LmdhbWUuc3RhdGUgPSB7XG4gICAgICBzY3JlZW4sXG4gICAgICB3ZWVrOiBzaW0ud2VlayxcbiAgICAgIG1heFdlZWtzOiBUT1RBTF9XRUVLUyxcbiAgICAgIHNjb3JlOiBNYXRoLm1heCgwLCBNYXRoLnJvdW5kKHNpbS5iYXNlbGluZS50b3RhbENvc3QgLSBzaW0udG90YWxDb3N0KSksXG4gICAgICBsaXZlczogc2ltLnRpZXJzLmZpbHRlcigodCkgPT4gdC5hbGVydCAhPT0gJ3N0b2Nrb3V0JykubGVuZ3RoLFxuICAgICAgdG90YWxDb3N0OiBzaW0udG90YWxDb3N0LFxuICAgICAgdGFyZ2V0Q29zdDogc2ltLmJhc2VsaW5lLnRhcmdldENvc3QsXG4gICAgICBmdWxmaWxsbWVudFJhdGU6IE1hdGgucm91bmQoc2ltLmdldEZ1bGZpbGxtZW50UmF0ZSgpICogMTApIC8gMTAsXG4gICAgICBidWxsd2hpcEluZGV4OiBzaW0uZ2V0QnVsbHdoaXBJbmRleCgpLFxuICAgICAgcG9zU2hhcmluZzogc2ltLnNldHRpbmdzLnBvc1NoYXJpbmcsXG4gICAgICBtYVdpbmRvdzogc2ltLnNldHRpbmdzLm1hV2luZG93LFxuICAgICAgcmF0aW9uaW5nOiBzaW0uc2V0dGluZ3MucmF0aW9uaW5nLFxuICAgICAgaXNQbGF5aW5nLFxuICAgICAgcGxheWVyOiB7IHg6IDY0MCwgeTogMzYwIH0sXG4gICAgfTtcbiAgfTtcblxuICBjb25zdCBhZHZhbmNlT25lV2VlayA9ICgpID0+IHtcbiAgICBpZiAoc2ltLmlzQ29tcGxldGUoKSkgcmV0dXJuO1xuICAgIGNvbnN0IHNuYXAgPSBzaW0uc3RlcFdlZWsoKTtcbiAgICB1aS51cGRhdGVUZWxlbWV0cnkoc2ltKTtcbiAgICBzY2VuZS50cmlnZ2VyV2Vla1Zpc3VhbHMoc25hcCk7XG5cbiAgICAvLyBUcmlnZ2VyIGNvbnRleHR1YWwgYXVkaW8gZmVlZGJhY2tcbiAgICBjb25zdCBoYXNTdG9ja291dCA9IHNpbS50aWVycy5zb21lKCh0KSA9PiB0LmFsZXJ0ID09PSAnc3RvY2tvdXQnKTtcbiAgICBjb25zdCBoYXNPdmVyc3RvY2sgPSBzaW0udGllcnMuc29tZSgodCkgPT4gdC5hbGVydCA9PT0gJ292ZXJzdG9jaycpO1xuICAgIGlmIChoYXNTdG9ja291dCkge1xuICAgICAgYXVkaW8ucGxheVNmeCgnYWxlcnQnLCB7IHZvbHVtZTogMC41NSwgbWluR2FwTXM6IDI1MCB9KTtcbiAgICB9IGVsc2UgaWYgKGhhc092ZXJzdG9jaykge1xuICAgICAgYXVkaW8ucGxheVNmeCgnYW1iZXInLCB7IHZvbHVtZTogMC40NSwgbWluR2FwTXM6IDI1MCB9KTtcbiAgICB9IGVsc2Uge1xuICAgICAgYXVkaW8ucGxheVNmeCgndGljaycsIHsgdm9sdW1lOiAwLjQsIG1pbkdhcE1zOiAxMjAgfSk7XG4gICAgfVxuXG4gICAgaWYgKHNpbS5pc0NvbXBsZXRlKCkpIHtcbiAgICAgIGlzUGxheWluZyA9IGZhbHNlO1xuICAgICAgc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICAgIHVpLnN5bmNQbGF5YmFjayhpc1BsYXlpbmcsIHNwZWVkKTtcbiAgICAgIGNvbnN0IHJlc3VsdCA9IHNpbS5ldmFsdWF0ZVJ1bigpO1xuICAgICAgYXVkaW8ucGxheVNmeChyZXN1bHQucGFzc2VkID8gJ3ZpY3RvcnknIDogJ2ZhaWwnLCB7IHZvbHVtZTogMC43NSB9KTtcbiAgICAgIHVpLnNob3dTdW1tYXJ5KHJlc3VsdCk7XG5cbiAgICAgIC8vIFBlcnNpc3QgYmVzdCBydW4gc3RhdHNcbiAgICAgIHJlY29yZHMucnVuc0NvbXBsZXRlZCArPSAxO1xuICAgICAgaWYgKHJlc3VsdC5wYXNzZWQpIHtcbiAgICAgICAgcmVjb3Jkcy5ydW5zUGFzc2VkICs9IDE7XG4gICAgICAgIGlmIChyZWNvcmRzLmJlc3RDb3N0ID09PSBudWxsIHx8IHJlc3VsdC50b3RhbENvc3QgPCByZWNvcmRzLmJlc3RDb3N0KSB7XG4gICAgICAgICAgcmVjb3Jkcy5iZXN0Q29zdCA9IHJlc3VsdC50b3RhbENvc3Q7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHJlY29yZHMuYmVzdEZ1bGZpbGxtZW50ID0gTWF0aC5tYXgocmVjb3Jkcy5iZXN0RnVsZmlsbG1lbnQsIHJlc3VsdC5mdWxmaWxsbWVudFJhdGUpO1xuICAgICAgdm9pZCBzYXZlU3RhdGUoJ2J1bGx3aGlwX3JlY29yZHMnLCByZWNvcmRzKTtcbiAgICAgIHVpLnNldFRpdGxlQmFzZWxpbmUoc2ltLCByZWNvcmRzKTtcbiAgICB9XG5cbiAgICBzeW5jV2luZG93R2FtZSgpO1xuICB9O1xuXG4gIGNvbnN0IHN0YXJ0UnVuID0gKCkgPT4ge1xuICAgIHZvaWQgc3RhcnRBdWRpb09uY2UoKTtcbiAgICBhdWRpby5wbGF5U2Z4KCd0b2dnbGUnLCB7IHZvbHVtZTogMC42IH0pO1xuICAgIHNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICBpc1BsYXlpbmcgPSB0cnVlO1xuICAgIHN0ZXBBY2N1bXVsYXRvciA9IDA7XG4gICAgdWkuc2hvd1RpdGxlKGZhbHNlKTtcbiAgICB1aS5oaWRlU3VtbWFyeSgpO1xuICAgIHVpLnN5bmNQbGF5YmFjayhpc1BsYXlpbmcsIHNwZWVkKTtcbiAgICB1aS5yZXNpemVDaGFydCgpO1xuICAgIHVpLnVwZGF0ZVRlbGVtZXRyeShzaW0pO1xuICAgIHN5bmNXaW5kb3dHYW1lKCk7XG4gIH07XG5cbiAgY29uc3QgcmVzZXRSdW4gPSAoKSA9PiB7XG4gICAgYXVkaW8ucGxheVNmeCgndG9nZ2xlJywgeyB2b2x1bWU6IDAuNSB9KTtcbiAgICBzaW0ucmVzZXQodHJ1ZSk7XG4gICAgc2NlbmUuY2xlYXJUcmFuc2l0cygpO1xuICAgIHNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICBpc1BsYXlpbmcgPSBmYWxzZTtcbiAgICBzdGVwQWNjdW11bGF0b3IgPSAwO1xuICAgIHVpLmhpZGVTdW1tYXJ5KCk7XG4gICAgdWkuc3luY1BsYXliYWNrKGlzUGxheWluZywgc3BlZWQpO1xuICAgIHVpLnN5bmNDb250cm9scyhzaW0pO1xuICAgIHVpLnVwZGF0ZVRlbGVtZXRyeShzaW0pO1xuICAgIHN5bmNXaW5kb3dHYW1lKCk7XG4gIH07XG5cbiAgY29uc3Qgc2VsZWN0VGllciA9ICh0aWVyOiBUaWVySWQgfCAnYWxsJykgPT4ge1xuICAgIHNlbGVjdGVkVGllciA9IHRpZXI7XG4gICAgc2NlbmUuc2V0U2VsZWN0ZWRUaWVyKHRpZXIpO1xuICAgIHVpLnNldFNlbGVjdGVkVGllcih0aWVyLCBzaW0pO1xuICAgIGF1ZGlvLnBsYXlTZngoJ3RpY2snLCB7IHZvbHVtZTogMC4zNSwgbWluR2FwTXM6IDYwIH0pO1xuICB9O1xuXG4gIHNjZW5lLmJpbmQoXG4gICAgc2ltLFxuICAgICh0aWVySWQpID0+IHNlbGVjdFRpZXIodGllcklkKSxcbiAgICAoKSA9PiB7XG4gICAgICB1aS5zZXRUaXRsZUJhc2VsaW5lKHNpbSwgcmVjb3Jkcyk7XG4gICAgICB1aS5zeW5jQ29udHJvbHMoc2ltKTtcbiAgICAgIHVpLnN5bmNQbGF5YmFjayhpc1BsYXlpbmcsIHNwZWVkKTtcbiAgICAgIHVpLnN5bmNNdXRlKGF1ZGlvLmlzTXV0ZWQoKSk7XG4gICAgICB1aS5yZXNpemVDaGFydCgpO1xuICAgICAgdWkudXBkYXRlVGVsZW1ldHJ5KHNpbSk7XG4gICAgICBzeW5jV2luZG93R2FtZSgpO1xuICAgIH1cbiAgKTtcblxuICAvLyBXaXJlIFVJIEV2ZW50c1xuICB1aS5vbignc3RhcnQnLCBzdGFydFJ1bik7XG4gIHVpLm9uKCd0b2dnbGVQbGF5JywgKCkgPT4ge1xuICAgIHZvaWQgc3RhcnRBdWRpb09uY2UoKTtcbiAgICBpZiAoc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICBzdGFydFJ1bigpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoc2ltLmlzQ29tcGxldGUoKSkge1xuICAgICAgcmVzZXRSdW4oKTtcbiAgICAgIGlzUGxheWluZyA9IHRydWU7XG4gICAgICB1aS5zeW5jUGxheWJhY2soaXNQbGF5aW5nLCBzcGVlZCk7XG4gICAgICBzeW5jV2luZG93R2FtZSgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpc1BsYXlpbmcgPSAhaXNQbGF5aW5nO1xuICAgIGF1ZGlvLnBsYXlTZngoJ3RvZ2dsZScsIHsgdm9sdW1lOiAwLjQ1IH0pO1xuICAgIHVpLnN5bmNQbGF5YmFjayhpc1BsYXlpbmcsIHNwZWVkKTtcbiAgICBzeW5jV2luZG93R2FtZSgpO1xuICB9KTtcblxuICB1aS5vbignc3RlcCcsICgpID0+IHtcbiAgICB2b2lkIHN0YXJ0QXVkaW9PbmNlKCk7XG4gICAgaWYgKHNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgICAgc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgdWkuc2hvd1RpdGxlKGZhbHNlKTtcbiAgICB9XG4gICAgaXNQbGF5aW5nID0gZmFsc2U7XG4gICAgdWkuc3luY1BsYXliYWNrKGlzUGxheWluZywgc3BlZWQpO1xuICAgIGFkdmFuY2VPbmVXZWVrKCk7XG4gIH0pO1xuXG4gIHVpLm9uKCd0b2dnbGVTcGVlZCcsICgpID0+IHtcbiAgICBzcGVlZCA9IHNwZWVkID09PSAxID8gMiA6IDE7XG4gICAgYXVkaW8ucGxheVNmeCgndGljaycsIHsgdm9sdW1lOiAwLjQgfSk7XG4gICAgdWkuc3luY1BsYXliYWNrKGlzUGxheWluZywgc3BlZWQpO1xuICB9KTtcblxuICB1aS5vbigncmVzZXQnLCByZXNldFJ1bik7XG5cbiAgdWkub24oJ3RvZ2dsZU11dGUnLCAoKSA9PiB7XG4gICAgdm9pZCBzdGFydEF1ZGlvT25jZSgpO1xuICAgIGF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICB1aS5zeW5jTXV0ZShhdWRpby5pc011dGVkKCkpO1xuICB9KTtcblxuICB1aS5vbigndG9nZ2xlUG9zJywgKCkgPT4ge1xuICAgIHZvaWQgc3RhcnRBdWRpb09uY2UoKTtcbiAgICBzaW0uc2V0dGluZ3MucG9zU2hhcmluZyA9ICFzaW0uc2V0dGluZ3MucG9zU2hhcmluZztcbiAgICBhdWRpby5wbGF5U2Z4KCd0b2dnbGUnLCB7IHZvbHVtZTogMC42NSB9KTtcbiAgICB1aS5zeW5jQ29udHJvbHMoc2ltKTtcbiAgICBzeW5jV2luZG93R2FtZSgpO1xuICB9KTtcblxuICB1aS5vbignc2V0TWEnLCAobWEpID0+IHtcbiAgICB2b2lkIHN0YXJ0QXVkaW9PbmNlKCk7XG4gICAgc2ltLnNldHRpbmdzLm1hV2luZG93ID0gbWE7XG4gICAgYXVkaW8ucGxheVNmeCgndGljaycsIHsgdm9sdW1lOiAwLjQ1IH0pO1xuICAgIHVpLnN5bmNDb250cm9scyhzaW0pO1xuICAgIHN5bmNXaW5kb3dHYW1lKCk7XG4gIH0pO1xuXG4gIHVpLm9uKCdzZXRSYXRpb25pbmcnLCAobW9kZSkgPT4ge1xuICAgIHZvaWQgc3RhcnRBdWRpb09uY2UoKTtcbiAgICBzaW0uc2V0dGluZ3MucmF0aW9uaW5nID0gbW9kZTtcbiAgICBhdWRpby5wbGF5U2Z4KCd0b2dnbGUnLCB7IHZvbHVtZTogMC41IH0pO1xuICAgIHVpLnN5bmNDb250cm9scyhzaW0pO1xuICAgIHN5bmNXaW5kb3dHYW1lKCk7XG4gIH0pO1xuXG4gIHVpLm9uKCdzZWxlY3RUaWVyJywgKHRpZXIpID0+IHNlbGVjdFRpZXIodGllcikpO1xuXG4gIHVpLm9uKCdzZXRSb3AnLCAodmFsKSA9PiB7XG4gICAgaWYgKHNlbGVjdGVkVGllciA9PT0gJ2FsbCcpIHtcbiAgICAgIGZvciAoY29uc3QgdCBvZiBzaW0uc2V0dGluZ3MudGllcnMpIHQucmVvcmRlclBvaW50ID0gdmFsO1xuICAgIH0gZWxzZSB7XG4gICAgICBzaW0uc2V0dGluZ3MudGllcnNbc2VsZWN0ZWRUaWVyXS5yZW9yZGVyUG9pbnQgPSB2YWw7XG4gICAgfVxuICAgIHN5bmNXaW5kb3dHYW1lKCk7XG4gIH0pO1xuXG4gIHVpLm9uKCdzZXRTYWZldHlTdG9jaycsICh2YWwpID0+IHtcbiAgICBpZiAoc2VsZWN0ZWRUaWVyID09PSAnYWxsJykge1xuICAgICAgZm9yIChjb25zdCB0IG9mIHNpbS5zZXR0aW5ncy50aWVycykgdC5zYWZldHlTdG9jayA9IHZhbDtcbiAgICB9IGVsc2Uge1xuICAgICAgc2ltLnNldHRpbmdzLnRpZXJzW3NlbGVjdGVkVGllcl0uc2FmZXR5U3RvY2sgPSB2YWw7XG4gICAgfVxuICAgIHN5bmNXaW5kb3dHYW1lKCk7XG4gIH0pO1xuXG4gIC8vIEtleWJvYXJkIHNob3J0Y3V0c1xuICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChldikgPT4ge1xuICAgIGlmIChldi50YXJnZXQgaW5zdGFuY2VvZiBIVE1MSW5wdXRFbGVtZW50KSByZXR1cm47XG4gICAgaWYgKGV2LmNvZGUgPT09ICdTcGFjZScpIHtcbiAgICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB1aS5lbWl0KCd0b2dnbGVQbGF5Jyk7XG4gICAgfSBlbHNlIGlmIChldi5jb2RlID09PSAnQXJyb3dSaWdodCcpIHtcbiAgICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB1aS5lbWl0KCdzdGVwJyk7XG4gICAgfSBlbHNlIGlmIChldi5jb2RlID09PSAnS2V5UCcpIHtcbiAgICAgIHVpLmVtaXQoJ3RvZ2dsZVBvcycpO1xuICAgIH0gZWxzZSBpZiAoZXYuY29kZSA9PT0gJ0tleU0nKSB7XG4gICAgICB1aS5lbWl0KCd0b2dnbGVNdXRlJyk7XG4gICAgfVxuICB9KTtcblxuICAvLyBCb290IFBoYXNlciA0IEdhbWVcbiAgY29uc3QgcGhhc2VyR2FtZSA9IG5ldyBQaGFzZXIuR2FtZSh7XG4gICAgdHlwZTogUGhhc2VyLkFVVE8sXG4gICAgcGFyZW50OiAnZ2FtZS1jb250YWluZXInLFxuICAgIGJhY2tncm91bmRDb2xvcjogJyMwYjEzMjAnLFxuICAgIHNjYWxlOiB7XG4gICAgICBtb2RlOiBQaGFzZXIuU2NhbGUuUkVTSVpFLFxuICAgICAgd2lkdGg6IHdpbmRvdy5pbm5lcldpZHRoLFxuICAgICAgaGVpZ2h0OiB3aW5kb3cuaW5uZXJIZWlnaHQsXG4gICAgfSxcbiAgICByZW5kZXI6IHtcbiAgICAgIGFudGlhbGlhczogdHJ1ZSxcbiAgICAgIG1pcG1hcEZpbHRlcjogJ0xJTkVBUl9NSVBNQVBfTElORUFSJyxcbiAgICB9LFxuICAgIHNjZW5lOiBbc2NlbmVdLFxuICB9KTtcblxuICAvLyBIYW5kbGUgV2ViR0wgY29udGV4dCBsb3NzIGdyYWNlZnVsbHlcbiAgcGhhc2VyR2FtZS5jYW52YXM/LmFkZEV2ZW50TGlzdGVuZXIoJ3dlYmdsY29udGV4dGxvc3QnLCAoZSkgPT4ge1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICBpc1BsYXlpbmcgPSBmYWxzZTtcbiAgICB1aS5zeW5jUGxheWJhY2soaXNQbGF5aW5nLCBzcGVlZCk7XG4gIH0pO1xuXG4gIC8vIFdlZWtseSBzaW11bGF0aW9uIGxvb3AgZHJpdmVuIGJ5IFBoYXNlciBzdGVwIGRlbHRhXG4gIGNvbnN0IHRpY2tTaW11bGF0aW9uID0gKGR0U2Vjb25kczogbnVtYmVyKSA9PiB7XG4gICAgaWYgKHNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8ICFpc1BsYXlpbmcgfHwgc2ltLmlzQ29tcGxldGUoKSkgcmV0dXJuO1xuICAgIGNvbnN0IHdlZWtJbnRlcnZhbCA9IHNwZWVkID09PSAyID8gMC42IDogMS4xNTtcbiAgICBzdGVwQWNjdW11bGF0b3IgKz0gZHRTZWNvbmRzO1xuICAgIHdoaWxlIChzdGVwQWNjdW11bGF0b3IgPj0gd2Vla0ludGVydmFsICYmICFzaW0uaXNDb21wbGV0ZSgpKSB7XG4gICAgICBzdGVwQWNjdW11bGF0b3IgLT0gd2Vla0ludGVydmFsO1xuICAgICAgYWR2YW5jZU9uZVdlZWsoKTtcbiAgICB9XG4gIH07XG5cbiAgcGhhc2VyR2FtZS5ldmVudHMub24oJ3N0ZXAnLCAoX3RpbWU6IG51bWJlciwgZGVsdGE6IG51bWJlcikgPT4ge1xuICAgIHRpY2tTaW11bGF0aW9uKE1hdGgubWluKDAuMSwgZGVsdGEgLyAxMDAwKSk7XG4gIH0pO1xuXG4gIC8vIEV4cG9zZSBkZXRlcm1pbmlzdGljIHdpbmRvdy5nYW1lIGhhbmRsZSBmb3IgcGYtaW5zcGVjdCAvIHBmLXBsYXl0ZXN0XG4gIGNvbnN0IGhhbmRsZTogR2FtZUhhbmRsZSA9IHtcbiAgICBzdGF0ZToge1xuICAgICAgc2NyZWVuLFxuICAgICAgd2Vlazogc2ltLndlZWssXG4gICAgICBtYXhXZWVrczogVE9UQUxfV0VFS1MsXG4gICAgICBzY29yZTogMCxcbiAgICAgIGxpdmVzOiA0LFxuICAgICAgdG90YWxDb3N0OiBzaW0udG90YWxDb3N0LFxuICAgICAgdGFyZ2V0Q29zdDogc2ltLmJhc2VsaW5lLnRhcmdldENvc3QsXG4gICAgICBmdWxmaWxsbWVudFJhdGU6IDEwMCxcbiAgICAgIGJ1bGx3aGlwSW5kZXg6IDEuMCxcbiAgICAgIHBvc1NoYXJpbmc6IHNpbS5zZXR0aW5ncy5wb3NTaGFyaW5nLFxuICAgICAgbWFXaW5kb3c6IHNpbS5zZXR0aW5ncy5tYVdpbmRvdyxcbiAgICAgIHJhdGlvbmluZzogc2ltLnNldHRpbmdzLnJhdGlvbmluZyxcbiAgICAgIGlzUGxheWluZyxcbiAgICAgIHBsYXllcjogeyB4OiA2NDAsIHk6IDM2MCB9LFxuICAgIH0sXG4gICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLmNlaWwoc2Vjb25kcyAvIDAuMSkpO1xuICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgdGlja1NpbXVsYXRpb24oZHQpO1xuICAgICAgfVxuICAgICAgc3luY1dpbmRvd0dhbWUoKTtcbiAgICB9LFxuICAgIHN0ZXBXZWVrKCkge1xuICAgICAgYWR2YW5jZU9uZVdlZWsoKTtcbiAgICB9LFxuICAgIHBhdXNlKCkge1xuICAgICAgaXNQbGF5aW5nID0gZmFsc2U7XG4gICAgICB1aS5zeW5jUGxheWJhY2soaXNQbGF5aW5nLCBzcGVlZCk7XG4gICAgICBzeW5jV2luZG93R2FtZSgpO1xuICAgIH0sXG4gICAgcmVzdW1lKCkge1xuICAgICAgaXNQbGF5aW5nID0gdHJ1ZTtcbiAgICAgIHVpLnN5bmNQbGF5YmFjayhpc1BsYXlpbmcsIHNwZWVkKTtcbiAgICAgIHN5bmNXaW5kb3dHYW1lKCk7XG4gICAgfSxcbiAgICBzZXRQb3NTaGFyaW5nKGVuYWJsZWQ6IGJvb2xlYW4pIHtcbiAgICAgIHNpbS5zZXR0aW5ncy5wb3NTaGFyaW5nID0gZW5hYmxlZDtcbiAgICAgIHVpLnN5bmNDb250cm9scyhzaW0pO1xuICAgICAgc3luY1dpbmRvd0dhbWUoKTtcbiAgICB9LFxuICAgIHNldE1hV2luZG93KHdpbjogMSB8IDIgfCA0IHwgOCkge1xuICAgICAgc2ltLnNldHRpbmdzLm1hV2luZG93ID0gd2luO1xuICAgICAgdWkuc3luY0NvbnRyb2xzKHNpbSk7XG4gICAgICBzeW5jV2luZG93R2FtZSgpO1xuICAgIH0sXG4gICAgc2V0UmF0aW9uaW5nKG1vZGU6IFJhdGlvbmluZ01vZGUpIHtcbiAgICAgIHNpbS5zZXR0aW5ncy5yYXRpb25pbmcgPSBtb2RlO1xuICAgICAgdWkuc3luY0NvbnRyb2xzKHNpbSk7XG4gICAgICBzeW5jV2luZG93R2FtZSgpO1xuICAgIH0sXG4gICAgc3RhcnRSdW4sXG4gICAgcmVzZXRSdW4sXG4gIH07XG5cbiAgd2luZG93LmdhbWUgPSBoYW5kbGU7XG4gIHN5bmNXaW5kb3dHYW1lKCk7XG59XG5cbnZvaWQgYm9vdHN0cmFwKCk7XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IFRJRVJfQ09ORklHUyB9IGZyb20gJy4uL3NpbSc7XG5pbXBvcnQgdHlwZSB7IFN1cHBseUNoYWluU2ltIH0gZnJvbSAnLi4vc2ltJztcbmltcG9ydCB0eXBlIHsgVGllcklkLCBXZWVrU25hcHNob3QgfSBmcm9tICcuLi90eXBlcyc7XG5cbmludGVyZmFjZSBUaWVyVmlzdWFsIHtcbiAgaWQ6IFRpZXJJZDtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHNwcml0ZTogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBjYXJkQmc6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgZ2F1Z2VHZng6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgYmVhY29uR2Z4OiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHRpdGxlVGV4dDogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIGludlRleHQ6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBzdGF0c1RleHQ6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBhbGVydFRleHQ6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBoaXRab25lOiBQaGFzZXIuR2FtZU9iamVjdHMuWm9uZTtcbiAgZGlzcGxheUludjogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgTW92aW5nVHJ1Y2sge1xuICBzcHJpdGU6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgbGFiZWw6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBzdGFydFg6IG51bWJlcjtcbiAgZW5kWDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHByb2dyZXNzOiBudW1iZXI7XG4gIGR1cmF0aW9uOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBNb3ZpbmdPcmRlclBhY2tldCB7XG4gIGdmeDogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBsYWJlbDogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHN0YXJ0WDogbnVtYmVyO1xuICBlbmRYOiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgcHJvZ3Jlc3M6IG51bWJlcjtcbiAgZHVyYXRpb246IG51bWJlcjtcbiAgY29sb3JIZXg6IG51bWJlcjtcbn1cblxuZXhwb3J0IGNsYXNzIExvZ2lzdGljc1NjZW5lIGV4dGVuZHMgUGhhc2VyLlNjZW5lIHtcbiAgcHJpdmF0ZSBzaW0hOiBTdXBwbHlDaGFpblNpbTtcbiAgcHJpdmF0ZSBvblNlbGVjdFRpZXI/OiAodGllcjogVGllcklkKSA9PiB2b2lkO1xuICBwcml2YXRlIG9uUmVhZHk/OiAoKSA9PiB2b2lkO1xuXG4gIHByaXZhdGUgYmdJbWFnZT86IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSByb2FkR2Z4PzogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIHBvc0FyY0dmeD86IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBjdXN0b21lckdmeD86IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSByYXdHZng/OiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG5cbiAgcHJpdmF0ZSBjdXN0b21lckxhYmVsPzogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgY3VzdG9tZXJEZW1hbmRUZXh0PzogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgcmF3TGFiZWw/OiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSByYXdTdGF0dXNUZXh0PzogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgZmxvd0hpbnRUZXh0PzogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG5cbiAgcHJpdmF0ZSB0aWVyVmlzdWFsczogVGllclZpc3VhbFtdID0gW107XG4gIHByaXZhdGUgdHJ1Y2tzOiBNb3ZpbmdUcnVja1tdID0gW107XG4gIHByaXZhdGUgcGFja2V0czogTW92aW5nT3JkZXJQYWNrZXRbXSA9IFtdO1xuXG4gIHByaXZhdGUgc2VsZWN0ZWRUaWVyOiBUaWVySWQgfCAnYWxsJyA9ICdhbGwnO1xuICBwcml2YXRlIGVsYXBzZWQgPSAwO1xuXG4gIC8vIER5bmFtaWMgbGF5b3V0IGNvb3JkaW5hdGVzXG4gIHByaXZhdGUgY3VzdG9tZXJYID0gODA7XG4gIHByaXZhdGUgcmF3WCA9IDEyMDA7XG4gIHByaXZhdGUgY2VudGVyWSA9IDMwMDtcbiAgcHJpdmF0ZSBjYXJkVyA9IDE2MDtcbiAgcHJpdmF0ZSBjYXJkSCA9IDE5MDtcbiAgcHJpdmF0ZSB0b3BTYWZlID0gNTQ7XG4gIHByaXZhdGUgYm90dG9tU2FmZSA9IDE5NDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcih7IGtleTogJ0xvZ2lzdGljc1NjZW5lJyB9KTtcbiAgfVxuXG4gIHB1YmxpYyBiaW5kKHNpbTogU3VwcGx5Q2hhaW5TaW0sIG9uU2VsZWN0VGllcjogKHRpZXI6IFRpZXJJZCkgPT4gdm9pZCwgb25SZWFkeTogKCkgPT4gdm9pZCk6IHZvaWQge1xuICAgIHRoaXMuc2ltID0gc2ltO1xuICAgIHRoaXMub25TZWxlY3RUaWVyID0gb25TZWxlY3RUaWVyO1xuICAgIHRoaXMub25SZWFkeSA9IG9uUmVhZHk7XG4gIH1cblxuICBwdWJsaWMgcHJlbG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2xvZ2lzdGljc19tYXAnLCAnYXNzZXRzL2JhY2tncm91bmRzL2xvZ2lzdGljc19tYXAucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdyZXRhaWxlcl9zdG9yZScsICdhc3NldHMvc3ByaXRlcy9yZXRhaWxlcl9zdG9yZS5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ3dob2xlc2FsZXJfaHViJywgJ2Fzc2V0cy9zcHJpdGVzL3dob2xlc2FsZXJfaHViLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnZGlzdHJpYnV0b3JfZGVwb3QnLCAnYXNzZXRzL3Nwcml0ZXMvZGlzdHJpYnV0b3JfZGVwb3QucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdmYWN0b3J5X3BsYW50JywgJ2Fzc2V0cy9zcHJpdGVzL2ZhY3RvcnlfcGxhbnQucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdjYXJnb190cnVjaycsICdhc3NldHMvc3ByaXRlcy9jYXJnb190cnVjay5wbmcnKTtcbiAgfVxuXG4gIHB1YmxpYyBjcmVhdGUoKTogdm9pZCB7XG4gICAgdGhpcy50aWVyVmlzdWFscyA9IFtdO1xuICAgIHRoaXMudHJ1Y2tzID0gW107XG4gICAgdGhpcy5wYWNrZXRzID0gW107XG4gICAgdGhpcy5lbGFwc2VkID0gMDtcblxuICAgIC8vIDEuIEJhY2tncm91bmQgYmx1ZXByaW50IG1hcFxuICAgIHRoaXMuYmdJbWFnZSA9IHRoaXMuYWRkLmltYWdlKDAsIDAsICdsb2dpc3RpY3NfbWFwJykuc2V0T3JpZ2luKDAuNSwgMC41KS5zZXREZXB0aCgwKTtcbiAgICB0aGlzLmJnSW1hZ2Uuc2V0QWxwaGEoMC43NSk7XG5cbiAgICAvLyAyLiBUcmFkZSBjb3JyaWRvcnMgJiBQT1MgdGVsZW1ldHJ5IGFyY3NcbiAgICB0aGlzLnJvYWRHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDIpO1xuICAgIHRoaXMucG9zQXJjR2Z4ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCgzKTtcblxuICAgIC8vIDMuIEN1c3RvbWVyIG5vZGUgKGZhciBsZWZ0KSAmIFJhdyBNYXRlcmlhbCBub2RlIChmYXIgcmlnaHQpXG4gICAgdGhpcy5jdXN0b21lckdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoNCk7XG4gICAgdGhpcy5jdXN0b21lckxhYmVsID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDAsICdDVVNUT01FUicsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1wiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3I6ICcjMzhiZGY4JyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgIC5zZXREZXB0aCg2KTtcblxuICAgIHRoaXMuY3VzdG9tZXJEZW1hbmRUZXh0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDAsICcxMDBcXG51L3drJywge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZScsXG4gICAgICAgIGZvbnRTaXplOiAnMTRweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmOGZhZmMnLFxuICAgICAgICBhbGlnbjogJ2NlbnRlcicsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAuc2V0RGVwdGgoNik7XG5cbiAgICB0aGlzLnJhd0dmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoNCk7XG4gICAgdGhpcy5yYXdMYWJlbCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCAnUkFXIE1BVCcsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1wiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3I6ICcjOTRhM2I4JyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgIC5zZXREZXB0aCg2KTtcblxuICAgIHRoaXMucmF3U3RhdHVzVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCAnT1BFTlxcbjEwMCUnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6ICcxMnB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnIzM0ZDM5OScsXG4gICAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgIC5zZXREZXB0aCg2KTtcblxuICAgIHRoaXMuZmxvd0hpbnRUZXh0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDAsICdPUkRFUlMgIC0tPiAgIHwgICA8LS0gIFNISVBNRU5UUyAoMlcgTEVBRCBUSU1FKScsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1wiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnLFxuICAgICAgICBmb250U2l6ZTogJzExcHgnLFxuICAgICAgICBjb2xvcjogJyM2NDc0OGInLFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDUpO1xuXG4gICAgLy8gNC4gQ3JlYXRlIHRoZSA0IFRpZXIgVmlzdWFsc1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSB7XG4gICAgICBjb25zdCBjZmcgPSBUSUVSX0NPTkZJR1NbaV07XG4gICAgICBjb25zdCBjYXJkQmcgPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDQpO1xuICAgICAgY29uc3Qgc3ByaXRlID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgY2ZnLnNwcml0ZUtleSkuc2V0T3JpZ2luKDAuNSkuc2V0RGVwdGgoNik7XG4gICAgICBjb25zdCBnYXVnZUdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoNyk7XG4gICAgICBjb25zdCBiZWFjb25HZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDgpO1xuXG4gICAgICBjb25zdCB0aXRsZVRleHQgPSB0aGlzLmFkZFxuICAgICAgICAudGV4dCgwLCAwLCBjZmcubmFtZS50b1VwcGVyQ2FzZSgpLCB7XG4gICAgICAgICAgZm9udEZhbWlseTogJ1wiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWYnLFxuICAgICAgICAgIGZvbnRTaXplOiAnMTNweCcsXG4gICAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgICAgY29sb3I6IGNmZy5jb2xvcixcbiAgICAgICAgfSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAgIC5zZXREZXB0aCg4KTtcblxuICAgICAgY29uc3QgaW52VGV4dCA9IHRoaXMuYWRkXG4gICAgICAgIC50ZXh0KDAsIDAsICcxMTAgdScsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiAnXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZScsXG4gICAgICAgICAgZm9udFNpemU6ICcxMnB4JyxcbiAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgICBjb2xvcjogJyNmOGZhZmMnLFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgICAgLnNldERlcHRoKDgpO1xuXG4gICAgICBjb25zdCBzdGF0c1RleHQgPSB0aGlzLmFkZFxuICAgICAgICAudGV4dCgwLCAwLCAnT1JEIDEwMCB8IFNIUCAxMDAnLCB7XG4gICAgICAgICAgZm9udEZhbWlseTogJ1wiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnLFxuICAgICAgICAgIGZvbnRTaXplOiAnMTBweCcsXG4gICAgICAgICAgY29sb3I6ICcjY2JkNWUxJyxcbiAgICAgICAgfSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAgIC5zZXREZXB0aCg4KTtcblxuICAgICAgY29uc3QgYWxlcnRUZXh0ID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMCwgJycsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiAnXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZScsXG4gICAgICAgICAgZm9udFNpemU6ICcxMHB4JyxcbiAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgICBjb2xvcjogJyNmZWNhY2EnLFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgICAgLnNldERlcHRoKDkpO1xuXG4gICAgICBjb25zdCBoaXRab25lID0gdGhpcy5hZGQuem9uZSgwLCAwLCAxNDAsIDE3MCkuc2V0SW50ZXJhY3RpdmUoeyB1c2VIYW5kQ3Vyc29yOiB0cnVlIH0pLnNldERlcHRoKDEwKTtcbiAgICAgIGhpdFpvbmUub24oJ3BvaW50ZXJkb3duJywgKCkgPT4ge1xuICAgICAgICB0aGlzLm9uU2VsZWN0VGllcj8uKGNmZy5pZCk7XG4gICAgICB9KTtcblxuICAgICAgdGhpcy50aWVyVmlzdWFscy5wdXNoKHtcbiAgICAgICAgaWQ6IGNmZy5pZCxcbiAgICAgICAgeDogMCxcbiAgICAgICAgeTogMCxcbiAgICAgICAgc3ByaXRlLFxuICAgICAgICBjYXJkQmcsXG4gICAgICAgIGdhdWdlR2Z4LFxuICAgICAgICBiZWFjb25HZngsXG4gICAgICAgIHRpdGxlVGV4dCxcbiAgICAgICAgaW52VGV4dCxcbiAgICAgICAgc3RhdHNUZXh0LFxuICAgICAgICBhbGVydFRleHQsXG4gICAgICAgIGhpdFpvbmUsXG4gICAgICAgIGRpc3BsYXlJbnY6IDExMCxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIHRoaXMubGF5b3V0KCk7XG5cbiAgICBjb25zdCBoYW5kbGVSZXNpemUgPSAoKSA9PiB0aGlzLmxheW91dCgpO1xuICAgIHRoaXMuc2NhbGUub24oJ3Jlc2l6ZScsIGhhbmRsZVJlc2l6ZSk7XG4gICAgdGhpcy5ldmVudHMub25jZSgnc2h1dGRvd24nLCAoKSA9PiB7XG4gICAgICB0aGlzLnNjYWxlLm9mZigncmVzaXplJywgaGFuZGxlUmVzaXplKTtcbiAgICAgIHRoaXMuY2xlYXJUcmFuc2l0cygpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5vblJlYWR5Py4oKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRTZWxlY3RlZFRpZXIodGllcjogVGllcklkIHwgJ2FsbCcpOiB2b2lkIHtcbiAgICB0aGlzLnNlbGVjdGVkVGllciA9IHRpZXI7XG4gIH1cblxuICBwdWJsaWMgdHJpZ2dlcldlZWtWaXN1YWxzKHNuYXBzaG90OiBXZWVrU25hcHNob3QpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuc2NlbmUgfHwgIXRoaXMuc2NlbmUuaXNBY3RpdmUoKSkgcmV0dXJuO1xuXG4gICAgY29uc3QgbGFuZU9yZGVyWSA9IHRoaXMuY2VudGVyWSAtIHRoaXMuY2FyZEggKiAwLjM0O1xuICAgIGNvbnN0IGxhbmVTaGlwWSA9IHRoaXMuY2VudGVyWSArIHRoaXMuY2FyZEggKiAwLjM2O1xuXG4gICAgLy8gU3Bhd24gdXBzdHJlYW0gb3JkZXIgcGFja2V0cyAoTGVmdCAtPiBSaWdodClcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykge1xuICAgICAgY29uc3QgZnJvbVggPSB0aGlzLnRpZXJWaXN1YWxzW2ldLnggKyB0aGlzLmNhcmRXICogMC40MjtcbiAgICAgIGNvbnN0IHRvWCA9IHRoaXMudGllclZpc3VhbHNbaSArIDFdLnggLSB0aGlzLmNhcmRXICogMC40MjtcbiAgICAgIGNvbnN0IHF0eSA9IHNuYXBzaG90Lm9yZGVyc1tpXTtcbiAgICAgIHRoaXMuc3Bhd25PcmRlclBhY2tldChmcm9tWCwgdG9YLCBsYW5lT3JkZXJZLCBxdHksIFRJRVJfQ09ORklHU1tpXS5jb2xvckhleCk7XG4gICAgfVxuXG4gICAgLy8gU3Bhd24gZG93bnN0cmVhbSBjYXJnbyB0cnVja3MgKFJpZ2h0IC0+IExlZnQpXG4gICAgLy8gRmFjdG9yeSAtPiBEaXN0cmlidXRvciAtPiBXaG9sZXNhbGVyIC0+IFJldGFpbGVyIC0+IEN1c3RvbWVyXG4gICAgZm9yIChsZXQgaSA9IDM7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBmcm9tWCA9IHRoaXMudGllclZpc3VhbHNbaV0ueCAtIHRoaXMuY2FyZFcgKiAwLjQ7XG4gICAgICBjb25zdCB0b1ggPSBpID09PSAwID8gdGhpcy5jdXN0b21lclggKyAzNCA6IHRoaXMudGllclZpc3VhbHNbaSAtIDFdLnggKyB0aGlzLmNhcmRXICogMC40O1xuICAgICAgY29uc3QgcXR5ID0gc25hcHNob3Quc2hpcG1lbnRzW2ldO1xuICAgICAgaWYgKHF0eSA+IDApIHtcbiAgICAgICAgdGhpcy5zcGF3blRydWNrKGZyb21YLCB0b1gsIGxhbmVTaGlwWSwgcXR5KTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNwYXduVHJ1Y2soc3RhcnRYOiBudW1iZXIsIGVuZFg6IG51bWJlciwgeTogbnVtYmVyLCBxdHk6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGNvbXBhY3QgPSB0aGlzLnNjYWxlLndpZHRoIDwgOTIwIHx8IHRoaXMuc2NhbGUuaGVpZ2h0IDwgNDYwO1xuICAgIGNvbnN0IHNwcml0ZSA9IHRoaXMuYWRkXG4gICAgICAuaW1hZ2Uoc3RhcnRYLCB5LCAnY2FyZ29fdHJ1Y2snKVxuICAgICAgLnNldFNjYWxlKGNvbXBhY3QgPyAwLjE2IDogMC4yMSlcbiAgICAgIC5zZXREZXB0aCgxMik7XG4gICAgY29uc3QgbGFiZWwgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoc3RhcnRYLCB5IC0gKGNvbXBhY3QgPyAxNCA6IDE4KSwgYCR7cXR5fWAsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1wiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnLFxuICAgICAgICBmb250U2l6ZTogY29tcGFjdCA/ICc5cHgnIDogJzEwcHgnLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3I6ICcjZTBmMmZlJyxcbiAgICAgICAgYmFja2dyb3VuZENvbG9yOiAncmdiYSgxNSwyMyw0MiwwLjgyKScsXG4gICAgICAgIHBhZGRpbmc6IHsgeDogMywgeTogMSB9LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDEzKTtcblxuICAgIHRoaXMudHJ1Y2tzLnB1c2goe1xuICAgICAgc3ByaXRlLFxuICAgICAgbGFiZWwsXG4gICAgICBzdGFydFgsXG4gICAgICBlbmRYLFxuICAgICAgeSxcbiAgICAgIHByb2dyZXNzOiAwLFxuICAgICAgZHVyYXRpb246IDAuNzIsXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHNwYXduT3JkZXJQYWNrZXQoXG4gICAgc3RhcnRYOiBudW1iZXIsXG4gICAgZW5kWDogbnVtYmVyLFxuICAgIHk6IG51bWJlcixcbiAgICBxdHk6IG51bWJlcixcbiAgICBjb2xvckhleDogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoMTEpO1xuICAgIGNvbnN0IGxhYmVsID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KHN0YXJ0WCwgeSwgYE86JHtxdHl9YCwge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZScsXG4gICAgICAgIGZvbnRTaXplOiAnOXB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnIzBiMTMyMCcsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAuc2V0RGVwdGgoMTIpO1xuXG4gICAgdGhpcy5wYWNrZXRzLnB1c2goe1xuICAgICAgZ2Z4LFxuICAgICAgbGFiZWwsXG4gICAgICBzdGFydFgsXG4gICAgICBlbmRYLFxuICAgICAgeSxcbiAgICAgIHByb2dyZXNzOiAwLFxuICAgICAgZHVyYXRpb246IDAuNTgsXG4gICAgICBjb2xvckhleCxcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBjbGVhclRyYW5zaXRzKCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgdCBvZiB0aGlzLnRydWNrcykge1xuICAgICAgdC5zcHJpdGUuZGVzdHJveSgpO1xuICAgICAgdC5sYWJlbC5kZXN0cm95KCk7XG4gICAgfVxuICAgIHRoaXMudHJ1Y2tzID0gW107XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGFja2V0cykge1xuICAgICAgcC5nZnguZGVzdHJveSgpO1xuICAgICAgcC5sYWJlbC5kZXN0cm95KCk7XG4gICAgfVxuICAgIHRoaXMucGFja2V0cyA9IFtdO1xuICB9XG5cbiAgcHJpdmF0ZSBsYXlvdXQoKTogdm9pZCB7XG4gICAgY29uc3QgdyA9IHRoaXMuc2NhbGUud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuc2NhbGUuaGVpZ2h0O1xuXG4gICAgY29uc3QgY29tcGFjdFcgPSB3IDwgOTIwO1xuICAgIGNvbnN0IGNvbXBhY3RIID0gaCA8IDQ2MDtcbiAgICB0aGlzLnRvcFNhZmUgPSBjb21wYWN0SCA/IDY0IDogY29tcGFjdFcgPyA3NiA6IDkyO1xuICAgIHRoaXMuYm90dG9tU2FmZSA9IGNvbXBhY3RIID8gMTMyIDogY29tcGFjdFcgPyAxNjIgOiAxOTI7XG5cbiAgICBjb25zdCBhdmFpbEggPSBNYXRoLm1heCgxMjAsIGggLSB0aGlzLnRvcFNhZmUgLSB0aGlzLmJvdHRvbVNhZmUpO1xuICAgIHRoaXMuY2VudGVyWSA9IHRoaXMudG9wU2FmZSArIGF2YWlsSCAqIDAuNTI7XG5cbiAgICBpZiAodGhpcy5iZ0ltYWdlKSB7XG4gICAgICB0aGlzLmJnSW1hZ2Uuc2V0UG9zaXRpb24odyAvIDIsIGggLyAyKTtcbiAgICAgIGNvbnN0IHNjYWxlWCA9IHcgLyB0aGlzLmJnSW1hZ2Uud2lkdGg7XG4gICAgICBjb25zdCBzY2FsZVkgPSBoIC8gdGhpcy5iZ0ltYWdlLmhlaWdodDtcbiAgICAgIHRoaXMuYmdJbWFnZS5zZXRTY2FsZShNYXRoLm1heChzY2FsZVgsIHNjYWxlWSkpO1xuICAgIH1cblxuICAgIGNvbnN0IHNpZGVNYXJnaW4gPSBjb21wYWN0VyA/IDQ0IDogNjg7XG4gICAgdGhpcy5jdXN0b21lclggPSBzaWRlTWFyZ2luO1xuICAgIHRoaXMucmF3WCA9IHcgLSBzaWRlTWFyZ2luO1xuXG4gICAgY29uc3QgdXNhYmxlVyA9IE1hdGgubWF4KDMyMCwgdGhpcy5yYXdYIC0gdGhpcy5jdXN0b21lclggLSAoY29tcGFjdFcgPyA4OCA6IDEzNikpO1xuICAgIGNvbnN0IHNsb3RXID0gdXNhYmxlVyAvIDQ7XG5cbiAgICB0aGlzLmNhcmRXID0gTWF0aC5taW4oY29tcGFjdFcgPyAxMzIgOiAxODYsIHNsb3RXICogMC44Mik7XG4gICAgdGhpcy5jYXJkSCA9IE1hdGgubWluKGNvbXBhY3RIID8gMTQ4IDogMjEwLCBhdmFpbEggKiAwLjg0KTtcblxuICAgIGNvbnN0IHN0YXJ0WCA9IHRoaXMuY3VzdG9tZXJYICsgKGNvbXBhY3RXID8gNDQgOiA2OCkgKyBzbG90VyAqIDAuNTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDQ7IGkrKykge1xuICAgICAgY29uc3QgdHYgPSB0aGlzLnRpZXJWaXN1YWxzW2ldO1xuICAgICAgdHYueCA9IHN0YXJ0WCArIGkgKiBzbG90VztcbiAgICAgIHR2LnkgPSB0aGlzLmNlbnRlclk7XG5cbiAgICAgIGNvbnN0IHNwcml0ZVNpemUgPSBNYXRoLm1pbih0aGlzLmNhcmRXICogMC40OCwgdGhpcy5jYXJkSCAqIDAuNDQpO1xuICAgICAgY29uc3Qgc3ByaXRlU2NhbGUgPSBzcHJpdGVTaXplIC8gMjU2O1xuICAgICAgdHYuc3ByaXRlLnNldFBvc2l0aW9uKHR2LnggLSB0aGlzLmNhcmRXICogMC4xNiwgdHYueSAtIHRoaXMuY2FyZEggKiAwLjA0KTtcbiAgICAgIHR2LnNwcml0ZS5zZXRTY2FsZShzcHJpdGVTY2FsZSk7XG5cbiAgICAgIHR2LnRpdGxlVGV4dFxuICAgICAgICAuc2V0UG9zaXRpb24odHYueCAtIHRoaXMuY2FyZFcgKiAwLjEyLCB0di55IC0gdGhpcy5jYXJkSCAqIDAuNClcbiAgICAgICAgLnNldEZvbnRTaXplKGNvbXBhY3RIID8gJzEwcHgnIDogY29tcGFjdFcgPyAnMTFweCcgOiAnMTNweCcpO1xuXG4gICAgICB0di5pbnZUZXh0XG4gICAgICAgIC5zZXRQb3NpdGlvbih0di54ICsgdGhpcy5jYXJkVyAqIDAuMjUsIHR2LnkgKyB0aGlzLmNhcmRIICogMC4yNylcbiAgICAgICAgLnNldEZvbnRTaXplKGNvbXBhY3RIID8gJzEwcHgnIDogJzExcHgnKTtcblxuICAgICAgdHYuc3RhdHNUZXh0XG4gICAgICAgIC5zZXRQb3NpdGlvbih0di54LCB0di55ICsgdGhpcy5jYXJkSCAqIDAuNDEpXG4gICAgICAgIC5zZXRGb250U2l6ZShjb21wYWN0SCA/ICc4cHgnIDogY29tcGFjdFcgPyAnOXB4JyA6ICcxMHB4Jyk7XG5cbiAgICAgIHR2LmFsZXJ0VGV4dFxuICAgICAgICAuc2V0UG9zaXRpb24odHYueCAtIHRoaXMuY2FyZFcgKiAwLjE2LCB0di55ICsgdGhpcy5jYXJkSCAqIDAuMjQpXG4gICAgICAgIC5zZXRGb250U2l6ZShjb21wYWN0SCA/ICc5cHgnIDogJzEwcHgnKTtcblxuICAgICAgdHYuaGl0Wm9uZS5zZXRQb3NpdGlvbih0di54LCB0di55KS5zZXRTaXplKHRoaXMuY2FyZFcsIHRoaXMuY2FyZEgpO1xuICAgIH1cblxuICAgIHRoaXMuY3VzdG9tZXJMYWJlbFxuICAgICAgPy5zZXRQb3NpdGlvbih0aGlzLmN1c3RvbWVyWCwgdGhpcy5jZW50ZXJZIC0gKGNvbXBhY3RIID8gMjQgOiAzMikpXG4gICAgICAuc2V0Rm9udFNpemUoY29tcGFjdFcgPyAnMTBweCcgOiAnMTJweCcpO1xuICAgIHRoaXMuY3VzdG9tZXJEZW1hbmRUZXh0XG4gICAgICA/LnNldFBvc2l0aW9uKHRoaXMuY3VzdG9tZXJYLCB0aGlzLmNlbnRlclkgKyA2KVxuICAgICAgLnNldEZvbnRTaXplKGNvbXBhY3RXID8gJzEycHgnIDogJzE0cHgnKTtcblxuICAgIHRoaXMucmF3TGFiZWxcbiAgICAgID8uc2V0UG9zaXRpb24odGhpcy5yYXdYLCB0aGlzLmNlbnRlclkgLSAoY29tcGFjdEggPyAyNCA6IDMyKSlcbiAgICAgIC5zZXRGb250U2l6ZShjb21wYWN0VyA/ICcxMHB4JyA6ICcxMnB4Jyk7XG4gICAgdGhpcy5yYXdTdGF0dXNUZXh0XG4gICAgICA/LnNldFBvc2l0aW9uKHRoaXMucmF3WCwgdGhpcy5jZW50ZXJZICsgNilcbiAgICAgIC5zZXRGb250U2l6ZShjb21wYWN0VyA/ICcxMHB4JyA6ICcxMnB4Jyk7XG5cbiAgICB0aGlzLmZsb3dIaW50VGV4dFxuICAgICAgPy5zZXRQb3NpdGlvbih3ICogMC41LCB0aGlzLmNlbnRlclkgKyB0aGlzLmNhcmRIICogMC41ICsgKGNvbXBhY3RIID8gMTAgOiAxNSkpXG4gICAgICAuc2V0VmlzaWJsZSghY29tcGFjdEgpO1xuXG4gICAgdGhpcy5kcmF3U3RhdGljUm9hZHMoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1N0YXRpY1JvYWRzKCk6IHZvaWQge1xuICAgIGNvbnN0IGcgPSB0aGlzLnJvYWRHZng7XG4gICAgaWYgKCFnIHx8IHRoaXMudGllclZpc3VhbHMubGVuZ3RoIDwgNCkgcmV0dXJuO1xuICAgIGcuY2xlYXIoKTtcblxuICAgIGNvbnN0IGxhbmVPcmRlclkgPSB0aGlzLmNlbnRlclkgLSB0aGlzLmNhcmRIICogMC4zNDtcbiAgICBjb25zdCBsYW5lU2hpcFkgPSB0aGlzLmNlbnRlclkgKyB0aGlzLmNhcmRIICogMC4zNjtcblxuICAgIC8vIEhvcml6b250YWwgbWFpbiBsb2dpc3RpY3MgdHJhY2tzXG4gICAgZy5saW5lU3R5bGUoMywgMHgxZTI5M2IsIDAuOSk7XG4gICAgZy5iZWdpblBhdGgoKTtcbiAgICBnLm1vdmVUbyh0aGlzLmN1c3RvbWVyWCArIDMwLCBsYW5lU2hpcFkpO1xuICAgIGcubGluZVRvKHRoaXMucmF3WCAtIDMwLCBsYW5lU2hpcFkpO1xuICAgIGcuc3Ryb2tlUGF0aCgpO1xuXG4gICAgZy5saW5lU3R5bGUoMiwgMHgzOGJkZjgsIDAuMjUpO1xuICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgZy5tb3ZlVG8odGhpcy5jdXN0b21lclggKyAzMCwgbGFuZU9yZGVyWSk7XG4gICAgZy5saW5lVG8odGhpcy5yYXdYIC0gMzAsIGxhbmVPcmRlclkpO1xuICAgIGcuc3Ryb2tlUGF0aCgpO1xuXG4gICAgLy8gRGlyZWN0aW9uYWwgY2hldnJvbiBhcnJvd3MgYmV0d2VlbiB0aWVyc1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSsrKSB7XG4gICAgICBjb25zdCBtaWRYID0gKHRoaXMudGllclZpc3VhbHNbaV0ueCArIHRoaXMudGllclZpc3VhbHNbaSArIDFdLngpICogMC41O1xuICAgICAgLy8gT3JkZXIgYXJyb3cgKC0+KVxuICAgICAgZy5saW5lU3R5bGUoMiwgMHgzOGJkZjgsIDAuNTUpO1xuICAgICAgZy5iZWdpblBhdGgoKTtcbiAgICAgIGcubW92ZVRvKG1pZFggLSA1LCBsYW5lT3JkZXJZIC0gNCk7XG4gICAgICBnLmxpbmVUbyhtaWRYICsgMywgbGFuZU9yZGVyWSk7XG4gICAgICBnLmxpbmVUbyhtaWRYIC0gNSwgbGFuZU9yZGVyWSArIDQpO1xuICAgICAgZy5zdHJva2VQYXRoKCk7XG5cbiAgICAgIC8vIFNoaXBtZW50IGFycm93ICg8LSlcbiAgICAgIGcubGluZVN0eWxlKDIsIDB4MzRkMzk5LCAwLjY1KTtcbiAgICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgICBnLm1vdmVUbyhtaWRYICsgNSwgbGFuZVNoaXBZIC0gNCk7XG4gICAgICBnLmxpbmVUbyhtaWRYIC0gMywgbGFuZVNoaXBZKTtcbiAgICAgIGcubGluZVRvKG1pZFggKyA1LCBsYW5lU2hpcFkgKyA0KTtcbiAgICAgIGcuc3Ryb2tlUGF0aCgpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGUoX3RpbWU6IG51bWJlciwgZGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5zaW0gfHwgdGhpcy50aWVyVmlzdWFscy5sZW5ndGggPCA0KSByZXR1cm47XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjA1LCBkZWx0YSAvIDEwMDApO1xuICAgIHRoaXMuZWxhcHNlZCArPSBkdDtcblxuICAgIHRoaXMudXBkYXRlVHJhbnNpdHMoZHQpO1xuICAgIHRoaXMuZHJhd1NpZGVOb2RlcygpO1xuICAgIHRoaXMuZHJhd1Bvc0FyY3MoKTtcbiAgICB0aGlzLmRyYXdUaWVyQ2FyZHNBbmRHYXVnZXMoZHQpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVUcmFuc2l0cyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IHRoaXMudHJ1Y2tzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCB0ciA9IHRoaXMudHJ1Y2tzW2ldO1xuICAgICAgdHIucHJvZ3Jlc3MgKz0gZHQgLyB0ci5kdXJhdGlvbjtcbiAgICAgIGlmICh0ci5wcm9ncmVzcyA+PSAxKSB7XG4gICAgICAgIHRyLnNwcml0ZS5kZXN0cm95KCk7XG4gICAgICAgIHRyLmxhYmVsLmRlc3Ryb3koKTtcbiAgICAgICAgdGhpcy50cnVja3Muc3BsaWNlKGksIDEpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgZWFzZWQgPSB0ci5wcm9ncmVzcztcbiAgICAgICAgY29uc3QgeCA9IFBoYXNlci5NYXRoLkxpbmVhcih0ci5zdGFydFgsIHRyLmVuZFgsIGVhc2VkKTtcbiAgICAgICAgY29uc3QgYm9iID0gTWF0aC5zaW4odHIucHJvZ3Jlc3MgKiBNYXRoLlBJICogNikgKiAxLjQ7XG4gICAgICAgIHRyLnNwcml0ZS5zZXRQb3NpdGlvbih4LCB0ci55ICsgYm9iKTtcbiAgICAgICAgdHIubGFiZWwuc2V0UG9zaXRpb24oeCwgdHIueSAtIDE2ICsgYm9iKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gdGhpcy5wYWNrZXRzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwayA9IHRoaXMucGFja2V0c1tpXTtcbiAgICAgIHBrLnByb2dyZXNzICs9IGR0IC8gcGsuZHVyYXRpb247XG4gICAgICBpZiAocGsucHJvZ3Jlc3MgPj0gMSkge1xuICAgICAgICBway5nZnguZGVzdHJveSgpO1xuICAgICAgICBway5sYWJlbC5kZXN0cm95KCk7XG4gICAgICAgIHRoaXMucGFja2V0cy5zcGxpY2UoaSwgMSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCB4ID0gUGhhc2VyLk1hdGguTGluZWFyKHBrLnN0YXJ0WCwgcGsuZW5kWCwgcGsucHJvZ3Jlc3MpO1xuICAgICAgICBway5nZnguY2xlYXIoKTtcbiAgICAgICAgcGsuZ2Z4LmZpbGxTdHlsZShway5jb2xvckhleCwgMC45NSk7XG4gICAgICAgIHBrLmdmeC5maWxsUm91bmRlZFJlY3QoeCAtIDE3LCBway55IC0gOCwgMzQsIDE2LCA2KTtcbiAgICAgICAgcGsubGFiZWwuc2V0UG9zaXRpb24oeCwgcGsueSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U2lkZU5vZGVzKCk6IHZvaWQge1xuICAgIGNvbnN0IGNnID0gdGhpcy5jdXN0b21lckdmeDtcbiAgICBjb25zdCByZyA9IHRoaXMucmF3R2Z4O1xuICAgIGlmICghY2cgfHwgIXJnKSByZXR1cm47XG5cbiAgICBjb25zdCBwdWxzZSA9IDAuNSArIDAuNSAqIE1hdGguc2luKHRoaXMuZWxhcHNlZCAqIDQpO1xuICAgIGNvbnN0IGJveFcgPSB0aGlzLnNjYWxlLndpZHRoIDwgOTIwID8gNjQgOiA4NDtcbiAgICBjb25zdCBib3hIID0gdGhpcy5zY2FsZS5oZWlnaHQgPCA0NjAgPyA3OCA6IDEwMjtcblxuICAgIC8vIEN1c3RvbWVyIE5vZGVcbiAgICBjZy5jbGVhcigpO1xuICAgIGNnLmZpbGxTdHlsZSgweDBmMTcyYSwgMC45KTtcbiAgICBjZy5maWxsUm91bmRlZFJlY3QodGhpcy5jdXN0b21lclggLSBib3hXIC8gMiwgdGhpcy5jZW50ZXJZIC0gYm94SCAvIDIsIGJveFcsIGJveEgsIDEwKTtcbiAgICBjZy5saW5lU3R5bGUoMiwgMHgzOGJkZjgsIDAuNjUgKyBwdWxzZSAqIDAuMjUpO1xuICAgIGNnLnN0cm9rZVJvdW5kZWRSZWN0KHRoaXMuY3VzdG9tZXJYIC0gYm94VyAvIDIsIHRoaXMuY2VudGVyWSAtIGJveEggLyAyLCBib3hXLCBib3hILCAxMCk7XG5cbiAgICBjb25zdCBsYXN0U25hcCA9IHRoaXMuc2ltLmhpc3RvcnlbdGhpcy5zaW0uaGlzdG9yeS5sZW5ndGggLSAxXTtcbiAgICBjb25zdCBkZW1hbmQgPSBsYXN0U25hcCA/IGxhc3RTbmFwLmN1c3RvbWVyRGVtYW5kIDogMTAwO1xuICAgIHRoaXMuY3VzdG9tZXJEZW1hbmRUZXh0Py5zZXRUZXh0KGAke2RlbWFuZH1cXG51L3drYCk7XG5cbiAgICAvLyBSYXcgTWF0ZXJpYWwgU3VwcGxpZXIgTm9kZVxuICAgIGNvbnN0IGJvdHRsZW5lY2sgPSB0aGlzLnNpbS5jdXJyZW50UmF3Q2FwICE9PSBudWxsO1xuICAgIHJnLmNsZWFyKCk7XG4gICAgcmcuZmlsbFN0eWxlKGJvdHRsZW5lY2sgPyAweDQ1MGEwYSA6IDB4MGYxNzJhLCAwLjkyKTtcbiAgICByZy5maWxsUm91bmRlZFJlY3QodGhpcy5yYXdYIC0gYm94VyAvIDIsIHRoaXMuY2VudGVyWSAtIGJveEggLyAyLCBib3hXLCBib3hILCAxMCk7XG4gICAgcmcubGluZVN0eWxlKDIsIGJvdHRsZW5lY2sgPyAweGVmNDQ0NCA6IDB4NjQ3NDhiLCBib3R0bGVuZWNrID8gMC41NSArIHB1bHNlICogMC40NSA6IDAuNjUpO1xuICAgIHJnLnN0cm9rZVJvdW5kZWRSZWN0KHRoaXMucmF3WCAtIGJveFcgLyAyLCB0aGlzLmNlbnRlclkgLSBib3hIIC8gMiwgYm94VywgYm94SCwgMTApO1xuXG4gICAgaWYgKGJvdHRsZW5lY2spIHtcbiAgICAgIHRoaXMucmF3U3RhdHVzVGV4dD8uc2V0VGV4dChgQ0FQXFxuJHt0aGlzLnNpbS5jdXJyZW50UmF3Q2FwfSB1YCkuc2V0Q29sb3IoJyNmY2E1YTUnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5yYXdTdGF0dXNUZXh0Py5zZXRUZXh0KCdPUEVOXFxuMTAwJScpLnNldENvbG9yKCcjMzRkMzk5Jyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UG9zQXJjcygpOiB2b2lkIHtcbiAgICBjb25zdCBnID0gdGhpcy5wb3NBcmNHZng7XG4gICAgaWYgKCFnKSByZXR1cm47XG4gICAgZy5jbGVhcigpO1xuICAgIGlmICghdGhpcy5zaW0uc2V0dGluZ3MucG9zU2hhcmluZykgcmV0dXJuO1xuXG4gICAgY29uc3QgdG9wWSA9IHRoaXMuY2VudGVyWSAtIHRoaXMuY2FyZEggKiAwLjU0O1xuICAgIGNvbnN0IHB1bHNlID0gMC41NSArIDAuNDUgKiBNYXRoLnNpbih0aGlzLmVsYXBzZWQgKiA1KTtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSB7XG4gICAgICBjb25zdCB0eCA9IHRoaXMudGllclZpc3VhbHNbaV0ueDtcbiAgICAgIGNvbnN0IGFyY2hMaWZ0ID0gMTIgKyBpICogNztcbiAgICAgIGcubGluZVN0eWxlKDIsIDB4MzhiZGY4LCAwLjM1ICsgcHVsc2UgKiAwLjM1KTtcblxuICAgICAgLy8gRHJhdyBjbGVhbiBxdWFkcmF0aWMtbGlrZSBzZWdtZW50ZWQgdGVsZW1ldHJ5IGFyYyBmcm9tIEN1c3RvbWVyIHRvIGVhY2ggdGllclxuICAgICAgY29uc3Qgc3RlcHMgPSAxNjtcbiAgICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgICBmb3IgKGxldCBzID0gMDsgcyA8PSBzdGVwczsgcysrKSB7XG4gICAgICAgIGNvbnN0IHQgPSBzIC8gc3RlcHM7XG4gICAgICAgIGNvbnN0IHB4ID0gUGhhc2VyLk1hdGguTGluZWFyKHRoaXMuY3VzdG9tZXJYLCB0eCwgdCk7XG4gICAgICAgIGNvbnN0IHB5ID0gdG9wWSAtIE1hdGguc2luKHQgKiBNYXRoLlBJKSAqIGFyY2hMaWZ0O1xuICAgICAgICBpZiAocyA9PT0gMCkgZy5tb3ZlVG8ocHgsIHB5KTtcbiAgICAgICAgZWxzZSBnLmxpbmVUbyhweCwgcHkpO1xuICAgICAgfVxuICAgICAgZy5zdHJva2VQYXRoKCk7XG5cbiAgICAgIC8vIFRyYXZlbGluZyBjeWFuIGRhdGEgcHVsc2UgZG90IGFsb25nIHRoZSBhcmNcbiAgICAgIGNvbnN0IGRvdFQgPSAodGhpcy5lbGFwc2VkICogMC42NSArIGkgKiAwLjIyKSAlIDE7XG4gICAgICBjb25zdCBkeCA9IFBoYXNlci5NYXRoLkxpbmVhcih0aGlzLmN1c3RvbWVyWCwgdHgsIGRvdFQpO1xuICAgICAgY29uc3QgZHkgPSB0b3BZIC0gTWF0aC5zaW4oZG90VCAqIE1hdGguUEkpICogYXJjaExpZnQ7XG4gICAgICBnLmZpbGxTdHlsZSgweDdkZDNmYywgMC45NSk7XG4gICAgICBnLmZpbGxDaXJjbGUoZHgsIGR5LCAzLjIpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1RpZXJDYXJkc0FuZEdhdWdlcyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgcmVkRmxhc2ggPSAwLjM1ICsgMC42NSAqIE1hdGguYWJzKE1hdGguc2luKHRoaXMuZWxhcHNlZCAqIDcuNSkpO1xuICAgIGNvbnN0IGFtYmVyUHVsc2UgPSAwLjQ1ICsgMC41NSAqIE1hdGguYWJzKE1hdGguc2luKHRoaXMuZWxhcHNlZCAqIDMuOCkpO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA0OyBpKyspIHtcbiAgICAgIGNvbnN0IHR2ID0gdGhpcy50aWVyVmlzdWFsc1tpXTtcbiAgICAgIGNvbnN0IHN0YXRlID0gdGhpcy5zaW0udGllcnNbaV07XG4gICAgICBjb25zdCBjZmcgPSBUSUVSX0NPTkZJR1NbaV07XG4gICAgICBjb25zdCBwb2xpY3kgPSB0aGlzLnNpbS5zZXR0aW5ncy50aWVyc1tpXTtcblxuICAgICAgLy8gU21vb3RobHkgaW50ZXJwb2xhdGUgdmlzdWFsIGludmVudG9yeSBsZXZlbFxuICAgICAgdHYuZGlzcGxheUludiA9IFBoYXNlci5NYXRoLkxpbmVhcih0di5kaXNwbGF5SW52LCBzdGF0ZS5pbnZlbnRvcnksIE1hdGgubWluKDEsIGR0ICogOCkpO1xuXG4gICAgICBjb25zdCB4MCA9IHR2LnggLSB0aGlzLmNhcmRXIC8gMjtcbiAgICAgIGNvbnN0IHkwID0gdHYueSAtIHRoaXMuY2FyZEggLyAyO1xuICAgICAgY29uc3QgaXNTZWxlY3RlZCA9IHRoaXMuc2VsZWN0ZWRUaWVyID09PSBpO1xuXG4gICAgICAvLyBDYXJkIGJhY2tncm91bmQgJiBhbGVydCBib3JkZXJcbiAgICAgIHR2LmNhcmRCZy5jbGVhcigpO1xuICAgICAgdHYuY2FyZEJnLmZpbGxTdHlsZSgweDBkMTcyOSwgMC44OCk7XG4gICAgICB0di5jYXJkQmcuZmlsbFJvdW5kZWRSZWN0KHgwLCB5MCwgdGhpcy5jYXJkVywgdGhpcy5jYXJkSCwgMTApO1xuXG4gICAgICBsZXQgYm9yZGVyQ29sb3IgPSBpc1NlbGVjdGVkID8gMHgzOGJkZjggOiBjZmcuY29sb3JIZXg7XG4gICAgICBsZXQgYm9yZGVyQWxwaGEgPSBpc1NlbGVjdGVkID8gMC45NSA6IDAuNDU7XG4gICAgICBsZXQgYm9yZGVyVyA9IGlzU2VsZWN0ZWQgPyAyLjUgOiAxLjU7XG5cbiAgICAgIGlmIChzdGF0ZS5hbGVydCA9PT0gJ3N0b2Nrb3V0Jykge1xuICAgICAgICBib3JkZXJDb2xvciA9IDB4ZWY0NDQ0O1xuICAgICAgICBib3JkZXJBbHBoYSA9IHJlZEZsYXNoO1xuICAgICAgICBib3JkZXJXID0gMi42O1xuICAgICAgfSBlbHNlIGlmIChzdGF0ZS5hbGVydCA9PT0gJ292ZXJzdG9jaycpIHtcbiAgICAgICAgYm9yZGVyQ29sb3IgPSAweGY1OWUwYjtcbiAgICAgICAgYm9yZGVyQWxwaGEgPSBhbWJlclB1bHNlO1xuICAgICAgICBib3JkZXJXID0gMi4yO1xuICAgICAgfVxuXG4gICAgICB0di5jYXJkQmcubGluZVN0eWxlKGJvcmRlclcsIGJvcmRlckNvbG9yLCBib3JkZXJBbHBoYSk7XG4gICAgICB0di5jYXJkQmcuc3Ryb2tlUm91bmRlZFJlY3QoeDAsIHkwLCB0aGlzLmNhcmRXLCB0aGlzLmNhcmRILCAxMCk7XG5cbiAgICAgIC8vIFN5bmNocm9uaXplZCBWZXJ0aWNhbCBXYXJlaG91c2UgTGV2ZWwgR2F1Z2UgKHJpZ2h0IHNpZGUgaW5zaWRlIGNhcmQpXG4gICAgICBjb25zdCBnYXVnZVcgPSBNYXRoLm1heCgxNiwgdGhpcy5jYXJkVyAqIDAuMTQpO1xuICAgICAgY29uc3QgZ2F1Z2VIID0gdGhpcy5jYXJkSCAqIDAuNTtcbiAgICAgIGNvbnN0IGd4ID0gdHYueCArIHRoaXMuY2FyZFcgKiAwLjI1IC0gZ2F1Z2VXIC8gMjtcbiAgICAgIGNvbnN0IGd5ID0gdHYueSAtIGdhdWdlSCAqIDAuNTg7XG4gICAgICBjb25zdCBtYXhDYXAgPSAyNjA7XG5cbiAgICAgIHR2LmdhdWdlR2Z4LmNsZWFyKCk7XG4gICAgICAvLyBHYXVnZSB0cmFja1xuICAgICAgdHYuZ2F1Z2VHZnguZmlsbFN0eWxlKDB4MDcwZDE4LCAwLjk1KTtcbiAgICAgIHR2LmdhdWdlR2Z4LmZpbGxSb3VuZGVkUmVjdChneCwgZ3ksIGdhdWdlVywgZ2F1Z2VILCA0KTtcbiAgICAgIHR2LmdhdWdlR2Z4LmxpbmVTdHlsZSgxLCAweDMzNDE1NSwgMC45KTtcbiAgICAgIHR2LmdhdWdlR2Z4LnN0cm9rZVJvdW5kZWRSZWN0KGd4LCBneSwgZ2F1Z2VXLCBnYXVnZUgsIDQpO1xuXG4gICAgICAvLyBHYXVnZSBmaWxsIGJhclxuICAgICAgY29uc3QgZmlsbEZyYWMgPSBQaGFzZXIuTWF0aC5DbGFtcCh0di5kaXNwbGF5SW52IC8gbWF4Q2FwLCAwLCAxKTtcbiAgICAgIGNvbnN0IGZpbGxIID0gTWF0aC5tYXgoMCwgKGdhdWdlSCAtIDQpICogZmlsbEZyYWMpO1xuICAgICAgbGV0IGZpbGxDb2xvciA9IDB4MzRkMzk5O1xuICAgICAgbGV0IGZpbGxBbHBoYSA9IDAuOTI7XG4gICAgICBpZiAoc3RhdGUuYWxlcnQgPT09ICdzdG9ja291dCcpIHtcbiAgICAgICAgZmlsbENvbG9yID0gMHhlZjQ0NDQ7XG4gICAgICAgIGZpbGxBbHBoYSA9IHJlZEZsYXNoO1xuICAgICAgfSBlbHNlIGlmIChzdGF0ZS5hbGVydCA9PT0gJ292ZXJzdG9jaycpIHtcbiAgICAgICAgZmlsbENvbG9yID0gMHhmNTllMGI7XG4gICAgICAgIGZpbGxBbHBoYSA9IGFtYmVyUHVsc2U7XG4gICAgICB9IGVsc2UgaWYgKHN0YXRlLmludmVudG9yeSA8IHBvbGljeS5zYWZldHlTdG9jaykge1xuICAgICAgICBmaWxsQ29sb3IgPSAweGY5NzMxNjtcbiAgICAgIH1cblxuICAgICAgaWYgKGZpbGxIID4gMSkge1xuICAgICAgICB0di5nYXVnZUdmeC5maWxsU3R5bGUoZmlsbENvbG9yLCBmaWxsQWxwaGEpO1xuICAgICAgICB0di5nYXVnZUdmeC5maWxsUm91bmRlZFJlY3QoZ3ggKyAyLCBneSArIGdhdWdlSCAtIDIgLSBmaWxsSCwgZ2F1Z2VXIC0gNCwgZmlsbEgsIDMpO1xuICAgICAgfVxuXG4gICAgICAvLyBTYWZldHkgU3RvY2sgbWFya2VyIHRpY2sgKGN5YW4gaG9yaXpvbnRhbCBsaW5lKVxuICAgICAgY29uc3Qgc3NGcmFjID0gUGhhc2VyLk1hdGguQ2xhbXAocG9saWN5LnNhZmV0eVN0b2NrIC8gbWF4Q2FwLCAwLCAxKTtcbiAgICAgIGNvbnN0IHNzWSA9IGd5ICsgZ2F1Z2VIIC0gZ2F1Z2VIICogc3NGcmFjO1xuICAgICAgdHYuZ2F1Z2VHZngubGluZVN0eWxlKDIsIDB4MzhiZGY4LCAwLjk1KTtcbiAgICAgIHR2LmdhdWdlR2Z4LmJlZ2luUGF0aCgpO1xuICAgICAgdHYuZ2F1Z2VHZngubW92ZVRvKGd4IC0gMywgc3NZKTtcbiAgICAgIHR2LmdhdWdlR2Z4LmxpbmVUbyhneCArIGdhdWdlVyArIDMsIHNzWSk7XG4gICAgICB0di5nYXVnZUdmeC5zdHJva2VQYXRoKCk7XG5cbiAgICAgIC8vIFJlb3JkZXIgUG9pbnQgKFJPUCkgbWFya2VyIHRpY2sgKGFtYmVyIGRhc2hlZC9zb2xpZCBsaW5lKVxuICAgICAgY29uc3Qgcm9wRnJhYyA9IFBoYXNlci5NYXRoLkNsYW1wKHBvbGljeS5yZW9yZGVyUG9pbnQgLyBtYXhDYXAsIDAsIDEpO1xuICAgICAgY29uc3Qgcm9wWSA9IGd5ICsgZ2F1Z2VIIC0gZ2F1Z2VIICogcm9wRnJhYztcbiAgICAgIHR2LmdhdWdlR2Z4LmxpbmVTdHlsZSgyLCAweGZiYmYyNCwgMC45KTtcbiAgICAgIHR2LmdhdWdlR2Z4LmJlZ2luUGF0aCgpO1xuICAgICAgdHYuZ2F1Z2VHZngubW92ZVRvKGd4IC0gNCwgcm9wWSk7XG4gICAgICB0di5nYXVnZUdmeC5saW5lVG8oZ3ggKyBnYXVnZVcgKyA0LCByb3BZKTtcbiAgICAgIHR2LmdhdWdlR2Z4LnN0cm9rZVBhdGgoKTtcblxuICAgICAgLy8gRmxhc2hpbmcgQWxlcnQgQmVhY29uIExpZ2h0ICh0b3AtcmlnaHQgY29ybmVyIG9mIGNhcmQpXG4gICAgICBjb25zdCBieCA9IHgwICsgdGhpcy5jYXJkVyAtIDE0O1xuICAgICAgY29uc3QgYnkgPSB5MCArIDE0O1xuICAgICAgdHYuYmVhY29uR2Z4LmNsZWFyKCk7XG4gICAgICBpZiAoc3RhdGUuYWxlcnQgPT09ICdzdG9ja291dCcpIHtcbiAgICAgICAgdHYuYmVhY29uR2Z4LmZpbGxTdHlsZSgweGVmNDQ0NCwgcmVkRmxhc2ggKiAwLjM1KTtcbiAgICAgICAgdHYuYmVhY29uR2Z4LmZpbGxDaXJjbGUoYngsIGJ5LCAxMCk7XG4gICAgICAgIHR2LmJlYWNvbkdmeC5maWxsU3R5bGUoMHhlZjQ0NDQsIDAuNCArIHJlZEZsYXNoICogMC42KTtcbiAgICAgICAgdHYuYmVhY29uR2Z4LmZpbGxDaXJjbGUoYngsIGJ5LCA1LjIpO1xuICAgICAgfSBlbHNlIGlmIChzdGF0ZS5hbGVydCA9PT0gJ292ZXJzdG9jaycpIHtcbiAgICAgICAgdHYuYmVhY29uR2Z4LmZpbGxTdHlsZSgweGY1OWUwYiwgYW1iZXJQdWxzZSAqIDAuMzIpO1xuICAgICAgICB0di5iZWFjb25HZnguZmlsbENpcmNsZShieCwgYnksIDkpO1xuICAgICAgICB0di5iZWFjb25HZnguZmlsbFN0eWxlKDB4ZjU5ZTBiLCAwLjQ1ICsgYW1iZXJQdWxzZSAqIDAuNTUpO1xuICAgICAgICB0di5iZWFjb25HZnguZmlsbENpcmNsZShieCwgYnksIDUpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdHYuYmVhY29uR2Z4LmZpbGxTdHlsZSgweDM0ZDM5OSwgMC44NSk7XG4gICAgICAgIHR2LmJlYWNvbkdmeC5maWxsQ2lyY2xlKGJ4LCBieSwgNCk7XG4gICAgICB9XG5cbiAgICAgIC8vIFRleHQgcmVhZG91dHNcbiAgICAgIHR2LmludlRleHQuc2V0VGV4dChgJHtNYXRoLnJvdW5kKHN0YXRlLmludmVudG9yeSl9dWApO1xuICAgICAgdHYuc3RhdHNUZXh0LnNldFRleHQoYE86JHtzdGF0ZS5sYXN0T3JkZXJQbGFjZWR9IFM6JHtzdGF0ZS5sYXN0U2hpcHBlZH1gKTtcblxuICAgICAgaWYgKHN0YXRlLmFsZXJ0ID09PSAnc3RvY2tvdXQnKSB7XG4gICAgICAgIHR2LmFsZXJ0VGV4dC5zZXRUZXh0KGBTSE9SVCAtJHtzdGF0ZS5iYWNrbG9nfWApLnNldENvbG9yKCcjZmNhNWE1Jykuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICAgIH0gZWxzZSBpZiAoc3RhdGUuYWxlcnQgPT09ICdvdmVyc3RvY2snKSB7XG4gICAgICAgIHR2LmFsZXJ0VGV4dC5zZXRUZXh0KCdPVkVSU1RPQ0snKS5zZXRDb2xvcignI2ZjZDM0ZCcpLnNldFZpc2libGUodHJ1ZSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0di5hbGVydFRleHQuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgICB9XG4gICAgfVxuICB9XG59XG4iLCAiaW1wb3J0IHR5cGUge1xuICBBbGVydFN0YXR1cyxcbiAgQmFzZWxpbmVTdW1tYXJ5LFxuICBSYXRpb25pbmdNb2RlLFxuICBSdW5SZXN1bHQsXG4gIFNpbVNldHRpbmdzLFxuICBUaWVyQ29uZmlnLFxuICBUaWVySWQsXG4gIFRpZXJQb2xpY3ksXG4gIFRpZXJTdGF0ZSxcbiAgV2Vla1NuYXBzaG90LFxufSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IFRPVEFMX1dFRUtTID0gMjg7XG5leHBvcnQgY29uc3QgVEFSR0VUX0ZVTEZJTExNRU5UID0gOTUuMDtcblxuZXhwb3J0IGNvbnN0IFRJRVJfQ09ORklHUzogcmVhZG9ubHkgVGllckNvbmZpZ1tdID0gW1xuICB7XG4gICAgaWQ6IDAsXG4gICAgbmFtZTogJ1JldGFpbGVyJyxcbiAgICBzaG9ydE5hbWU6ICdSRVQnLFxuICAgIGNvbG9yOiAnIzM0ZDM5OScsXG4gICAgY29sb3JIZXg6IDB4MzRkMzk5LFxuICAgIHNwcml0ZUtleTogJ3JldGFpbGVyX3N0b3JlJyxcbiAgICBsZWFkVGltZTogMixcbiAgICBob2xkaW5nQ29zdFBlclVuaXQ6IDEuMCxcbiAgICBzdG9ja291dENvc3RQZXJVbml0OiA0LjAsXG4gICAgb3ZlcnN0b2NrVGhyZXNob2xkOiAxNDAsXG4gIH0sXG4gIHtcbiAgICBpZDogMSxcbiAgICBuYW1lOiAnV2hvbGVzYWxlcicsXG4gICAgc2hvcnROYW1lOiAnV0hMJyxcbiAgICBjb2xvcjogJyM2MGE1ZmEnLFxuICAgIGNvbG9ySGV4OiAweDYwYTVmYSxcbiAgICBzcHJpdGVLZXk6ICd3aG9sZXNhbGVyX2h1YicsXG4gICAgbGVhZFRpbWU6IDIsXG4gICAgaG9sZGluZ0Nvc3RQZXJVbml0OiAwLjgsXG4gICAgc3RvY2tvdXRDb3N0UGVyVW5pdDogMy4yLFxuICAgIG92ZXJzdG9ja1RocmVzaG9sZDogMTUwLFxuICB9LFxuICB7XG4gICAgaWQ6IDIsXG4gICAgbmFtZTogJ0Rpc3RyaWJ1dG9yJyxcbiAgICBzaG9ydE5hbWU6ICdEU1QnLFxuICAgIGNvbG9yOiAnI2E3OGJmYScsXG4gICAgY29sb3JIZXg6IDB4YTc4YmZhLFxuICAgIHNwcml0ZUtleTogJ2Rpc3RyaWJ1dG9yX2RlcG90JyxcbiAgICBsZWFkVGltZTogMixcbiAgICBob2xkaW5nQ29zdFBlclVuaXQ6IDAuNixcbiAgICBzdG9ja291dENvc3RQZXJVbml0OiAyLjUsXG4gICAgb3ZlcnN0b2NrVGhyZXNob2xkOiAxNjAsXG4gIH0sXG4gIHtcbiAgICBpZDogMyxcbiAgICBuYW1lOiAnRmFjdG9yeScsXG4gICAgc2hvcnROYW1lOiAnRkFDJyxcbiAgICBjb2xvcjogJyNmYjkyM2MnLFxuICAgIGNvbG9ySGV4OiAweGZiOTIzYyxcbiAgICBzcHJpdGVLZXk6ICdmYWN0b3J5X3BsYW50JyxcbiAgICBsZWFkVGltZTogMixcbiAgICBob2xkaW5nQ29zdFBlclVuaXQ6IDAuNSxcbiAgICBzdG9ja291dENvc3RQZXJVbml0OiAyLjAsXG4gICAgb3ZlcnN0b2NrVGhyZXNob2xkOiAxNzAsXG4gIH0sXG5dIGFzIGNvbnN0O1xuXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlRGVmYXVsdFNldHRpbmdzKCk6IFNpbVNldHRpbmdzIHtcbiAgY29uc3QgZGVmYXVsdFRpZXIgPSAoKTogVGllclBvbGljeSA9PiAoeyByZW9yZGVyUG9pbnQ6IDE4MCwgc2FmZXR5U3RvY2s6IDUwIH0pO1xuICByZXR1cm4ge1xuICAgIHBvc1NoYXJpbmc6IGZhbHNlLFxuICAgIG1hV2luZG93OiAxLFxuICAgIHJhdGlvbmluZzogJ3VucmF0aW9uZWQnLFxuICAgIHRpZXJzOiBbZGVmYXVsdFRpZXIoKSwgZGVmYXVsdFRpZXIoKSwgZGVmYXVsdFRpZXIoKSwgZGVmYXVsdFRpZXIoKV0sXG4gIH07XG59XG5cbi8qKlxuICogRGV0ZXJtaW5pc3RpYyAyOC13ZWVrIGN1c3RvbWVyIGRlbWFuZCAmIHVwc3RyZWFtIHJhdy1tYXRlcmlhbCBldmVudCBzY2hlZHVsZS5cbiAqIFdlZWtzIDEtNDogU3RlYWR5IDEwMCB1L3drIGVxdWlsaWJyaXVtLlxuICogV2VlayA1OiBDbGFzc2ljICs1JSBjdXN0b21lciBkZW1hbmQgYnVtcCAoMTAwIC0+IDEwNSkuXG4gKiBXZWVrcyAxMC0xMjogTWlsZCBtYXJrZXQgZGVtYW5kIHJpcHBsZS5cbiAqIFdlZWtzIDE1LTE3OiBVcHN0cmVhbSBSYXcgTWF0ZXJpYWwgQm90dGxlbmVjayAoODIgdS93ayBjYXApLlxuICogV2Vla3MgMjEtMjM6IExhdGUtcXVhcnRlciBkZW1hbmQgcHVsc2UuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBnZXRTY2hlZHVsZUZvcldlZWsod2VlazogbnVtYmVyKToge1xuICBkZW1hbmQ6IG51bWJlcjtcbiAgcmF3Q2FwOiBudW1iZXIgfCBudWxsO1xuICBldmVudFRleHQ6IHN0cmluZztcbiAgZXZlbnRTZXZlcml0eTogJ2luZm8nIHwgJ3dhcm4nIHwgJ2FsZXJ0Jztcbn0ge1xuICBpZiAod2VlayA8PSA0KSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIGRlbWFuZDogMTAwLFxuICAgICAgcmF3Q2FwOiBudWxsLFxuICAgICAgZXZlbnRUZXh0OlxuICAgICAgICB3ZWVrID09PSA0XG4gICAgICAgICAgPyAnV2VlayA0OiBFcXVpbGlicml1bSBob2xkaW5nIGF0IDEwMCB1L3drLiBNYXJrZXQgc2hpZnQgZXhwZWN0ZWQgbmV4dCB3ZWVrISdcbiAgICAgICAgICA6IGBXZWVrICR7d2Vla306IEJhc2VsaW5lIHN0ZWFkeSBjdXN0b21lciBkZW1hbmQgKDEwMCB1L3drKS5gLFxuICAgICAgZXZlbnRTZXZlcml0eTogJ2luZm8nLFxuICAgIH07XG4gIH1cbiAgaWYgKHdlZWsgPT09IDUpIHtcbiAgICByZXR1cm4ge1xuICAgICAgZGVtYW5kOiAxMDUsXG4gICAgICByYXdDYXA6IG51bGwsXG4gICAgICBldmVudFRleHQ6ICdXZWVrIDU6ICs1JSBDdXN0b21lciBEZW1hbmQgQnVtcCAoMTAwIC0+IDEwNSB1L3drKSEgV2F0Y2ggdXBzdHJlYW0gb3JkZXJzIScsXG4gICAgICBldmVudFNldmVyaXR5OiAnd2FybicsXG4gICAgfTtcbiAgfVxuICBpZiAod2VlayA8PSA5KSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIGRlbWFuZDogMTA1LFxuICAgICAgcmF3Q2FwOiBudWxsLFxuICAgICAgZXZlbnRUZXh0OiBgV2VlayAke3dlZWt9OiBEZW1hbmQgc3RlYWR5IGF0IDEwNSB1L3drLiBPYnNlcnZlIGxlYWQtdGltZSBmZWVkYmFjayB3YXZlcy5gLFxuICAgICAgZXZlbnRTZXZlcml0eTogJ2luZm8nLFxuICAgIH07XG4gIH1cbiAgaWYgKHdlZWsgPT09IDEwKSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIGRlbWFuZDogMTEwLFxuICAgICAgcmF3Q2FwOiBudWxsLFxuICAgICAgZXZlbnRUZXh0OiAnV2VlayAxMDogTWlub3IgUmV0YWlsIERlbWFuZCBSaXBwbGUgKDExMCB1L3drKS4gU21vb3RoIGZvcmVjYXN0cyB3aXRoIE1vdmluZyBBdmchJyxcbiAgICAgIGV2ZW50U2V2ZXJpdHk6ICd3YXJuJyxcbiAgICB9O1xuICB9XG4gIGlmICh3ZWVrID09PSAxMSkge1xuICAgIHJldHVybiB7XG4gICAgICBkZW1hbmQ6IDExMixcbiAgICAgIHJhd0NhcDogbnVsbCxcbiAgICAgIGV2ZW50VGV4dDogJ1dlZWsgMTE6IERlbWFuZCBSaXBwbGUgUGVhayAoMTEyIHUvd2spLiBBdm9pZCBwYW5pYyBvdmVyLW9yZGVyaW5nIScsXG4gICAgICBldmVudFNldmVyaXR5OiAnd2FybicsXG4gICAgfTtcbiAgfVxuICBpZiAod2VlayA9PT0gMTIpIHtcbiAgICByZXR1cm4ge1xuICAgICAgZGVtYW5kOiAxMDcsXG4gICAgICByYXdDYXA6IG51bGwsXG4gICAgICBldmVudFRleHQ6ICdXZWVrIDEyOiBEZW1hbmQgZWFzaW5nIGJhY2sgdG8gMTA3IHUvd2suJyxcbiAgICAgIGV2ZW50U2V2ZXJpdHk6ICdpbmZvJyxcbiAgICB9O1xuICB9XG4gIGlmICh3ZWVrIDw9IDE0KSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIGRlbWFuZDogMTA1LFxuICAgICAgcmF3Q2FwOiBudWxsLFxuICAgICAgZXZlbnRUZXh0OlxuICAgICAgICB3ZWVrID09PSAxNFxuICAgICAgICAgID8gJ1dlZWsgMTQ6IEFkdmlzb3J5IFx1MjAxNCBVcHN0cmVhbSByYXcgbWF0ZXJpYWwgc3VwcGxpZXIgc2xvd2Rvd24gaW5jb21pbmcgbmV4dCB3ZWVrISdcbiAgICAgICAgICA6ICdXZWVrIDEzOiBEZW1hbmQgc3RlYWR5IGF0IDEwNSB1L3drLicsXG4gICAgICBldmVudFNldmVyaXR5OiB3ZWVrID09PSAxNCA/ICd3YXJuJyA6ICdpbmZvJyxcbiAgICB9O1xuICB9XG4gIGlmICh3ZWVrID49IDE1ICYmIHdlZWsgPD0gMTcpIHtcbiAgICByZXR1cm4ge1xuICAgICAgZGVtYW5kOiAxMDUsXG4gICAgICByYXdDYXA6IDgyLFxuICAgICAgZXZlbnRUZXh0OiBgV2VlayAke3dlZWt9OiBSQVcgTUFURVJJQUwgQk9UVExFTkVDSyEgRmFjdG9yeSBjYXBwZWQgYXQgODIgdS93ayBcdTIwMTQgcmF0aW9uIHN0b2NrIWAsXG4gICAgICBldmVudFNldmVyaXR5OiAnYWxlcnQnLFxuICAgIH07XG4gIH1cbiAgaWYgKHdlZWsgPT09IDE4KSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIGRlbWFuZDogMTA1LFxuICAgICAgcmF3Q2FwOiBudWxsLFxuICAgICAgZXZlbnRUZXh0OiAnV2VlayAxODogUmF3IG1hdGVyaWFsIHN1cHBseSByZXN0b3JlZCEgQ2xlYXIgYmFja2xvZ3Mgd2l0aG91dCBvdmVyLXNob290aW5nLicsXG4gICAgICBldmVudFNldmVyaXR5OiAnaW5mbycsXG4gICAgfTtcbiAgfVxuICBpZiAod2VlayA8PSAyMCkge1xuICAgIHJldHVybiB7XG4gICAgICBkZW1hbmQ6IDEwNixcbiAgICAgIHJhd0NhcDogbnVsbCxcbiAgICAgIGV2ZW50VGV4dDogYFdlZWsgJHt3ZWVrfTogUG9zdC1ib3R0bGVuZWNrIHJlY292ZXJ5IGF0IDEwNiB1L3drLmAsXG4gICAgICBldmVudFNldmVyaXR5OiAnaW5mbycsXG4gICAgfTtcbiAgfVxuICBpZiAod2VlayA9PT0gMjEpIHtcbiAgICByZXR1cm4ge1xuICAgICAgZGVtYW5kOiAxMTIsXG4gICAgICByYXdDYXA6IG51bGwsXG4gICAgICBldmVudFRleHQ6ICdXZWVrIDIxOiBTZWFzb25hbCBEZW1hbmQgUHVsc2UgKDExMiB1L3drKS4gS2VlcCBidWZmZXJzIGJhbGFuY2VkIScsXG4gICAgICBldmVudFNldmVyaXR5OiAnd2FybicsXG4gICAgfTtcbiAgfVxuICBpZiAod2VlayA9PT0gMjIpIHtcbiAgICByZXR1cm4ge1xuICAgICAgZGVtYW5kOiAxMTQsXG4gICAgICByYXdDYXA6IG51bGwsXG4gICAgICBldmVudFRleHQ6ICdXZWVrIDIyOiBTZWFzb25hbCBQdWxzZSBQZWFrICgxMTQgdS93aykuJyxcbiAgICAgIGV2ZW50U2V2ZXJpdHk6ICd3YXJuJyxcbiAgICB9O1xuICB9XG4gIGlmICh3ZWVrID09PSAyMykge1xuICAgIHJldHVybiB7XG4gICAgICBkZW1hbmQ6IDEwOCxcbiAgICAgIHJhd0NhcDogbnVsbCxcbiAgICAgIGV2ZW50VGV4dDogJ1dlZWsgMjM6IFNlYXNvbmFsIHB1bHNlIHN1YnNpZGluZyAoMTA4IHUvd2spLicsXG4gICAgICBldmVudFNldmVyaXR5OiAnaW5mbycsXG4gICAgfTtcbiAgfVxuICByZXR1cm4ge1xuICAgIGRlbWFuZDogMTA1LFxuICAgIHJhd0NhcDogbnVsbCxcbiAgICBldmVudFRleHQ6XG4gICAgICB3ZWVrID09PSBUT1RBTF9XRUVLU1xuICAgICAgICA/ICdXZWVrIDI4OiBGaW5hbCB3ZWVrIGNvbXBsZXRlISBBdWRpdGluZyBzdXBwbHktY2hhaW4gcGVyZm9ybWFuY2UuJ1xuICAgICAgICA6IGBXZWVrICR7d2Vla306IEZpbmFsIHN0YWJpbGl6YXRpb24gc3ByaW50ICgxMDUgdS93aykuYCxcbiAgICBldmVudFNldmVyaXR5OiAnaW5mbycsXG4gIH07XG59XG5cbmV4cG9ydCBjbGFzcyBTdXBwbHlDaGFpblNpbSB7XG4gIHB1YmxpYyB3ZWVrID0gMDtcbiAgcHVibGljIHNldHRpbmdzOiBTaW1TZXR0aW5ncztcbiAgcHVibGljIHRpZXJzOiBbVGllclN0YXRlLCBUaWVyU3RhdGUsIFRpZXJTdGF0ZSwgVGllclN0YXRlXTtcbiAgcHVibGljIGhpc3Rvcnk6IFdlZWtTbmFwc2hvdFtdID0gW107XG4gIHB1YmxpYyB0b3RhbENvc3QgPSAwO1xuICBwdWJsaWMgdG90YWxDdXN0b21lckRlbWFuZCA9IDA7XG4gIHB1YmxpYyB0b3RhbEN1c3RvbWVyRnVsZmlsbGVkID0gMDtcbiAgcHVibGljIGN1c3RvbWVyRGVtYW5kSGlzdG9yeTogbnVtYmVyW10gPSBbMTAwLCAxMDAsIDEwMCwgMTAwXTtcbiAgcHVibGljIGxhdGVzdEV2ZW50VGV4dCA9ICdTdGVhZHkgZGVtYW5kICgxMDAgdS93aykuIFByZXBhcmUgZm9yIFdlZWsgNSBkZW1hbmQgc2hpZnQhJztcbiAgcHVibGljIGxhdGVzdEV2ZW50U2V2ZXJpdHk6ICdpbmZvJyB8ICd3YXJuJyB8ICdhbGVydCcgPSAnaW5mbyc7XG4gIHB1YmxpYyBjdXJyZW50UmF3Q2FwOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHVibGljIGJhc2VsaW5lOiBCYXNlbGluZVN1bW1hcnk7XG5cbiAgY29uc3RydWN0b3Ioc2V0dGluZ3M/OiBTaW1TZXR0aW5ncywgc2tpcEJhc2VsaW5lID0gZmFsc2UpIHtcbiAgICB0aGlzLnNldHRpbmdzID0gc2V0dGluZ3MgPyBzdHJ1Y3R1cmVkQ2xvbmUoc2V0dGluZ3MpIDogY3JlYXRlRGVmYXVsdFNldHRpbmdzKCk7XG4gICAgdGhpcy50aWVycyA9IHRoaXMuY3JlYXRlSW5pdGlhbFRpZXJzKCk7XG4gICAgdGhpcy5iYXNlbGluZSA9IHNraXBCYXNlbGluZVxuICAgICAgPyB7IHRvdGFsQ29zdDogMTgwMDAsIGZ1bGZpbGxtZW50UmF0ZTogODQsIGJ1bGx3aGlwSW5kZXg6IDUuMCwgdGFyZ2V0Q29zdDogMTE1MDAgfVxuICAgICAgOiBTdXBwbHlDaGFpblNpbS5jb21wdXRlQmFzZWxpbmUoKTtcbiAgICB0aGlzLnJlY29yZEluaXRpYWxTbmFwc2hvdCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVJbml0aWFsVGllcnMoKTogW1RpZXJTdGF0ZSwgVGllclN0YXRlLCBUaWVyU3RhdGUsIFRpZXJTdGF0ZV0ge1xuICAgIGNvbnN0IG1ha2VUaWVyID0gKGlkOiBUaWVySWQpOiBUaWVyU3RhdGUgPT4gKHtcbiAgICAgIGlkLFxuICAgICAgaW52ZW50b3J5OiA3MCxcbiAgICAgIGJhY2tsb2c6IDAsXG4gICAgICBwaXBlbGluZTogWzEwMCwgMTAwXSxcbiAgICAgIGluZm9EZWxheVF1ZXVlOiBbMTAwXSxcbiAgICAgIGRlbWFuZEhpc3Rvcnk6IFsxMDAsIDEwMCwgMTAwLCAxMDBdLFxuICAgICAgZm9yZWNhc3Q6IDEwMCxcbiAgICAgIGxhc3RJbmNvbWluZ0RlbWFuZDogMTAwLFxuICAgICAgbGFzdFNoaXBwZWQ6IDEwMCxcbiAgICAgIGxhc3RPcmRlclBsYWNlZDogMTAwLFxuICAgICAgd2Vla2x5SG9sZGluZ0Nvc3Q6IDAsXG4gICAgICB3ZWVrbHlTdG9ja291dENvc3Q6IDAsXG4gICAgICBhbGVydDogJ25vcm1hbCcsXG4gICAgfSk7XG4gICAgcmV0dXJuIFttYWtlVGllcigwKSwgbWFrZVRpZXIoMSksIG1ha2VUaWVyKDIpLCBtYWtlVGllcigzKV07XG4gIH1cblxuICBwcml2YXRlIHJlY29yZEluaXRpYWxTbmFwc2hvdCgpOiB2b2lkIHtcbiAgICB0aGlzLmhpc3RvcnkgPSBbXG4gICAgICB7XG4gICAgICAgIHdlZWs6IDAsXG4gICAgICAgIGN1c3RvbWVyRGVtYW5kOiAxMDAsXG4gICAgICAgIHJhd01hdGVyaWFsQ2FwOiBudWxsLFxuICAgICAgICBvcmRlcnM6IFsxMDAsIDEwMCwgMTAwLCAxMDBdLFxuICAgICAgICBpbnZlbnRvcmllczogWzcwLCA3MCwgNzAsIDcwXSxcbiAgICAgICAgYmFja2xvZ3M6IFswLCAwLCAwLCAwXSxcbiAgICAgICAgc2hpcG1lbnRzOiBbMTAwLCAxMDAsIDEwMCwgMTAwXSxcbiAgICAgICAgdG90YWxDb3N0Q3VtdWxhdGl2ZTogMCxcbiAgICAgICAgZnVsZmlsbG1lbnRSYXRlOiAxMDAsXG4gICAgICAgIGJ1bGx3aGlwSW5kZXg6IDEuMCxcbiAgICAgICAgZXZlbnRUZXh0OiB0aGlzLmxhdGVzdEV2ZW50VGV4dCxcbiAgICAgICAgZXZlbnRTZXZlcml0eTogJ2luZm8nLFxuICAgICAgfSxcbiAgICBdO1xuICB9XG5cbiAgcHVibGljIHJlc2V0KHByZXNlcnZlU2V0dGluZ3MgPSBmYWxzZSk6IHZvaWQge1xuICAgIGlmICghcHJlc2VydmVTZXR0aW5ncykge1xuICAgICAgdGhpcy5zZXR0aW5ncyA9IGNyZWF0ZURlZmF1bHRTZXR0aW5ncygpO1xuICAgIH1cbiAgICB0aGlzLndlZWsgPSAwO1xuICAgIHRoaXMudGllcnMgPSB0aGlzLmNyZWF0ZUluaXRpYWxUaWVycygpO1xuICAgIHRoaXMudG90YWxDb3N0ID0gMDtcbiAgICB0aGlzLnRvdGFsQ3VzdG9tZXJEZW1hbmQgPSAwO1xuICAgIHRoaXMudG90YWxDdXN0b21lckZ1bGZpbGxlZCA9IDA7XG4gICAgdGhpcy5jdXN0b21lckRlbWFuZEhpc3RvcnkgPSBbMTAwLCAxMDAsIDEwMCwgMTAwXTtcbiAgICB0aGlzLmxhdGVzdEV2ZW50VGV4dCA9ICdTdGVhZHkgZGVtYW5kICgxMDAgdS93aykuIFByZXBhcmUgZm9yIFdlZWsgNSBkZW1hbmQgc2hpZnQhJztcbiAgICB0aGlzLmxhdGVzdEV2ZW50U2V2ZXJpdHkgPSAnaW5mbyc7XG4gICAgdGhpcy5jdXJyZW50UmF3Q2FwID0gbnVsbDtcbiAgICB0aGlzLnJlY29yZEluaXRpYWxTbmFwc2hvdCgpO1xuICB9XG5cbiAgcHVibGljIGlzQ29tcGxldGUoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMud2VlayA+PSBUT1RBTF9XRUVLUztcbiAgfVxuXG4gIHB1YmxpYyBnZXRGdWxmaWxsbWVudFJhdGUoKTogbnVtYmVyIHtcbiAgICBpZiAodGhpcy50b3RhbEN1c3RvbWVyRGVtYW5kIDw9IDApIHJldHVybiAxMDA7XG4gICAgcmV0dXJuIE1hdGgubWluKDEwMCwgKHRoaXMudG90YWxDdXN0b21lckZ1bGZpbGxlZCAvIHRoaXMudG90YWxDdXN0b21lckRlbWFuZCkgKiAxMDApO1xuICB9XG5cbiAgLyoqXG4gICAqIENvbXB1dGVzIEJ1bGx3aGlwIEluZGV4OiByYXRpbyBvZiB1cHN0cmVhbSBGYWN0b3J5IG9yZGVyIHN0YW5kYXJkIGRldmlhdGlvblxuICAgKiB0byBDdXN0b21lciBkZW1hbmQgc3RhbmRhcmQgZGV2aWF0aW9uIChjbGFtcGVkIGdyYWNlZnVsbHkgd2hlbiB2YXJpYW5jZSBpcyB0aW55KS5cbiAgICovXG4gIHB1YmxpYyBnZXRCdWxsd2hpcEluZGV4KCk6IG51bWJlciB7XG4gICAgaWYgKHRoaXMuaGlzdG9yeS5sZW5ndGggPD0gMikgcmV0dXJuIDEuMDtcbiAgICBjb25zdCBjdXN0ID0gdGhpcy5oaXN0b3J5LnNsaWNlKDEpLm1hcCgoaCkgPT4gaC5jdXN0b21lckRlbWFuZCk7XG4gICAgY29uc3QgZmFjID0gdGhpcy5oaXN0b3J5LnNsaWNlKDEpLm1hcCgoaCkgPT4gaC5vcmRlcnNbM10pO1xuICAgIGNvbnN0IHN0ZEN1c3QgPSBzdGREZXYoY3VzdCk7XG4gICAgY29uc3Qgc3RkRmFjID0gc3RkRGV2KGZhYyk7XG4gICAgaWYgKHN0ZEN1c3QgPCAwLjUpIHtcbiAgICAgIHJldHVybiBNYXRoLm1heCgxLjAsIE1hdGgucm91bmQoKDEgKyBzdGRGYWMgLyAxNSkgKiAxMCkgLyAxMCk7XG4gICAgfVxuICAgIHJldHVybiBNYXRoLm1heCgwLjUsIE1hdGgubWluKDI1LjAsIE1hdGgucm91bmQoKHN0ZEZhYyAvIHN0ZEN1c3QpICogMTApIC8gMTApKTtcbiAgfVxuXG4gIHB1YmxpYyBzdGVwV2VlaygpOiBXZWVrU25hcHNob3Qge1xuICAgIGlmICh0aGlzLndlZWsgPj0gVE9UQUxfV0VFS1MpIHtcbiAgICAgIHJldHVybiB0aGlzLmhpc3RvcnlbdGhpcy5oaXN0b3J5Lmxlbmd0aCAtIDFdO1xuICAgIH1cblxuICAgIHRoaXMud2VlayArPSAxO1xuICAgIGNvbnN0IHNjaGVkID0gZ2V0U2NoZWR1bGVGb3JXZWVrKHRoaXMud2Vlayk7XG4gICAgY29uc3QgY3VzdG9tZXJEZW1hbmQgPSBzY2hlZC5kZW1hbmQ7XG4gICAgdGhpcy5jdXJyZW50UmF3Q2FwID0gc2NoZWQucmF3Q2FwO1xuICAgIHRoaXMubGF0ZXN0RXZlbnRUZXh0ID0gc2NoZWQuZXZlbnRUZXh0O1xuICAgIHRoaXMubGF0ZXN0RXZlbnRTZXZlcml0eSA9IHNjaGVkLmV2ZW50U2V2ZXJpdHk7XG4gICAgdGhpcy5jdXN0b21lckRlbWFuZEhpc3RvcnkucHVzaChjdXN0b21lckRlbWFuZCk7XG5cbiAgICAvLyAxLiBSZWNlaXZlIGFycml2aW5nIHNoaXBtZW50cyBmcm9tIGluYm91bmQgcGlwZWxpbmVzXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA0OyBpKyspIHtcbiAgICAgIGNvbnN0IHRpZXIgPSB0aGlzLnRpZXJzW2ldO1xuICAgICAgY29uc3QgYXJyaXZpbmcgPSB0aWVyLnBpcGVsaW5lLnNoaWZ0KCkgPz8gMTAwO1xuICAgICAgdGllci5pbnZlbnRvcnkgKz0gYXJyaXZpbmc7XG4gICAgfVxuXG4gICAgLy8gMi4gRnVsZmlsbCBvcmRlcnMgJiBwdXNoIG91dGJvdW5kIHNoaXBtZW50cyBpbnRvIGRvd25zdHJlYW0gcGlwZWxpbmVzIChhbGwgNCB0aWVycyBmaXJzdClcbiAgICBjb25zdCBzaGlwbWVudHM6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdID0gWzAsIDAsIDAsIDBdO1xuICAgIGNvbnN0IGluY29taW5nTGlzdDogW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl0gPSBbY3VzdG9tZXJEZW1hbmQsIDAsIDAsIDBdO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA0OyBpKyspIHtcbiAgICAgIGNvbnN0IHRpZXIgPSB0aGlzLnRpZXJzW2ldO1xuICAgICAgY29uc3QgcG9saWN5ID0gdGhpcy5zZXR0aW5ncy50aWVyc1tpXTtcblxuICAgICAgbGV0IGluY29taW5nID0gY3VzdG9tZXJEZW1hbmQ7XG4gICAgICBpZiAoaSA+IDApIHtcbiAgICAgICAgY29uc3QgZG93bnN0cmVhbU9yZGVyID0gdGhpcy50aWVyc1tpIC0gMV0ubGFzdE9yZGVyUGxhY2VkO1xuICAgICAgICBpZiAodGhpcy5zZXR0aW5ncy5wb3NTaGFyaW5nKSB7XG4gICAgICAgICAgaW5jb21pbmcgPSBkb3duc3RyZWFtT3JkZXI7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGllci5pbmZvRGVsYXlRdWV1ZS5wdXNoKGRvd25zdHJlYW1PcmRlcik7XG4gICAgICAgICAgaW5jb21pbmcgPSB0aWVyLmluZm9EZWxheVF1ZXVlLnNoaWZ0KCkgPz8gZG93bnN0cmVhbU9yZGVyO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGluY29taW5nTGlzdFtpXSA9IGluY29taW5nO1xuICAgICAgdGllci5sYXN0SW5jb21pbmdEZW1hbmQgPSBpbmNvbWluZztcblxuICAgICAgY29uc3QgdG90YWxPYmxpZ2F0aW9uID0gaW5jb21pbmcgKyB0aWVyLmJhY2tsb2c7XG5cbiAgICAgIGxldCBtYXhTaGlwcGFibGUgPSB0aWVyLmludmVudG9yeTtcbiAgICAgIGNvbnN0IGluU2hvcnRhZ2UgPSB0aWVyLmludmVudG9yeSA8IHRvdGFsT2JsaWdhdGlvbiB8fCB0aGlzLmN1cnJlbnRSYXdDYXAgIT09IG51bGw7XG4gICAgICBpZiAoaW5TaG9ydGFnZSAmJiB0aGlzLnNldHRpbmdzLnJhdGlvbmluZyA9PT0gJ3Jlc2VydmUnKSB7XG4gICAgICAgIGNvbnN0IHJlc2VydmVGbG9vciA9IE1hdGgucm91bmQocG9saWN5LnNhZmV0eVN0b2NrICogMC4yNSk7XG4gICAgICAgIG1heFNoaXBwYWJsZSA9IE1hdGgubWF4KDAsIHRpZXIuaW52ZW50b3J5IC0gcmVzZXJ2ZUZsb29yKTtcbiAgICAgIH0gZWxzZSBpZiAoaW5TaG9ydGFnZSAmJiB0aGlzLnNldHRpbmdzLnJhdGlvbmluZyA9PT0gJ2ZhaXJfc2hhcmUnKSB7XG4gICAgICAgIG1heFNoaXBwYWJsZSA9XG4gICAgICAgICAgdGllci5pbnZlbnRvcnkgPCB0b3RhbE9ibGlnYXRpb25cbiAgICAgICAgICAgID8gTWF0aC5yb3VuZCh0aWVyLmludmVudG9yeSAqIDAuOTIpXG4gICAgICAgICAgICA6IHRpZXIuaW52ZW50b3J5O1xuICAgICAgfVxuXG4gICAgICBjb25zdCBzaGlwcGVkID0gTWF0aC5taW4odG90YWxPYmxpZ2F0aW9uLCBtYXhTaGlwcGFibGUpO1xuICAgICAgdGllci5pbnZlbnRvcnkgLT0gc2hpcHBlZDtcbiAgICAgIHRpZXIuYmFja2xvZyA9IE1hdGgubWF4KDAsIHRvdGFsT2JsaWdhdGlvbiAtIHNoaXBwZWQpO1xuICAgICAgdGllci5sYXN0U2hpcHBlZCA9IHNoaXBwZWQ7XG4gICAgICBzaGlwbWVudHNbaV0gPSBzaGlwcGVkO1xuXG4gICAgICBpZiAoaSA9PT0gMCkge1xuICAgICAgICB0aGlzLnRvdGFsQ3VzdG9tZXJEZW1hbmQgKz0gY3VzdG9tZXJEZW1hbmQ7XG4gICAgICAgIHRoaXMudG90YWxDdXN0b21lckZ1bGZpbGxlZCArPSBNYXRoLm1pbihjdXN0b21lckRlbWFuZCwgc2hpcHBlZCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnRpZXJzW2kgLSAxXS5waXBlbGluZS5wdXNoKHNoaXBwZWQpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDMuIEZvcmVjYXN0IGRlbWFuZCAmIGNvbXB1dGUgbmV3IG9yZGVyIHF1YW50aXRpZXMgKG5vdyB0aGF0IGluYm91bmQgcGlwZWxpbmVzIGFyZSB1cCB0byBkYXRlKVxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSB7XG4gICAgICBjb25zdCB0aWVyID0gdGhpcy50aWVyc1tpXTtcbiAgICAgIGNvbnN0IGNmZyA9IFRJRVJfQ09ORklHU1tpXTtcbiAgICAgIGNvbnN0IHBvbGljeSA9IHRoaXMuc2V0dGluZ3MudGllcnNbaV07XG5cbiAgICAgIGNvbnN0IG9ic2VydmVkRm9yRm9yZWNhc3QgPSB0aGlzLnNldHRpbmdzLnBvc1NoYXJpbmcgPyBjdXN0b21lckRlbWFuZCA6IGluY29taW5nTGlzdFtpXTtcbiAgICAgIHRpZXIuZGVtYW5kSGlzdG9yeS5wdXNoKG9ic2VydmVkRm9yRm9yZWNhc3QpO1xuICAgICAgY29uc3Qgd2luID0gdGhpcy5zZXR0aW5ncy5tYVdpbmRvdztcbiAgICAgIGNvbnN0IHNsaWNlID0gdGllci5kZW1hbmRIaXN0b3J5LnNsaWNlKC13aW4pO1xuICAgICAgY29uc3QgYXZnRm9yZWNhc3QgPSBzbGljZS5yZWR1Y2UoKGEsIGIpID0+IGEgKyBiLCAwKSAvIHNsaWNlLmxlbmd0aDtcbiAgICAgIHRpZXIuZm9yZWNhc3QgPSBNYXRoLnJvdW5kKGF2Z0ZvcmVjYXN0ICogMTApIC8gMTA7XG5cbiAgICAgIC8vIEF0IGVxdWlsaWJyaXVtOiB0aWVycyAwLTIgaGF2ZSAyIHNoaXBtZW50cyBpbiBwaXBlbGluZSAob25PcmRlcj0yMDApO1xuICAgICAgLy8gRmFjdG9yeSAoaT0zKSBoYXMgMSBiYXRjaCBpbiBwaXBlbGluZSBiZWZvcmUgcGxhY2luZyBpdHMgbmV3IG9yZGVyIChvbk9yZGVyPTEwMCkuXG4gICAgICBjb25zdCBvbk9yZGVyID0gdGllci5waXBlbGluZS5yZWR1Y2UoKGEsIGIpID0+IGEgKyBiLCAwKTtcbiAgICAgIGNvbnN0IGVmZmVjdGl2ZUxlYWQgPSBpID09PSAzID8gY2ZnLmxlYWRUaW1lIC0gMSA6IGNmZy5sZWFkVGltZTtcbiAgICAgIGNvbnN0IGVxT25PcmRlciA9IGVmZmVjdGl2ZUxlYWQgKiAxMDA7XG4gICAgICBjb25zdCByb3BPZmZzZXQgPSAocG9saWN5LnJlb3JkZXJQb2ludCAtIDE4MCkgKiAwLjY7XG4gICAgICBjb25zdCB0YXJnZXRQb3MgPSBhdmdGb3JlY2FzdCAqIGVmZmVjdGl2ZUxlYWQgKyBwb2xpY3kuc2FmZXR5U3RvY2sgKyAyMCArIHJvcE9mZnNldDtcblxuICAgICAgbGV0IG9yZGVyUXR5OiBudW1iZXI7XG4gICAgICBpZiAodGhpcy5zZXR0aW5ncy5wb3NTaGFyaW5nKSB7XG4gICAgICAgIGNvbnN0IGludmVudG9yeVBvcyA9IHRpZXIuaW52ZW50b3J5ICsgb25PcmRlciAtIHRpZXIuYmFja2xvZztcbiAgICAgICAgY29uc3QgZ2FwID0gdGFyZ2V0UG9zIC0gaW52ZW50b3J5UG9zO1xuICAgICAgICBjb25zdCBzbW9vdGhpbmdBbHBoYSA9IHdpbiA+PSA0ID8gMC4zNSA6IHdpbiA9PT0gMiA/IDAuNDUgOiAwLjU1O1xuICAgICAgICBvcmRlclF0eSA9IE1hdGgucm91bmQoYXZnRm9yZWNhc3QgKyBnYXAgKiBzbW9vdGhpbmdBbHBoYSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICAvLyBDbGFzc2ljIFN0ZXJtYW4gQmVlci1HYW1lIEJ1bGx3aGlwIGR5bmFtaWNzOlxuICAgICAgICAvLyBFeGFjdCBlcXVpbGlicml1bSBvbiBXZWVrcyAxLTQ7IGFtcGxpZmllcyBXZWVrIDUgKzUlIGJ1bXAgdXBzdHJlYW0hXG4gICAgICAgIGNvbnN0IHBlcmNlaXZlZE9uT3JkZXIgPSBlcU9uT3JkZXIgKyAob25PcmRlciAtIGVxT25PcmRlcikgKiAwLjI1O1xuICAgICAgICBjb25zdCBwZXJjZWl2ZWRQb3MgPSB0aWVyLmludmVudG9yeSArIHBlcmNlaXZlZE9uT3JkZXIgLSB0aWVyLmJhY2tsb2cgKiAxLjQ7XG4gICAgICAgIGNvbnN0IGdhcCA9IHRhcmdldFBvcyAtIHBlcmNlaXZlZFBvcztcbiAgICAgICAgY29uc3QgcmVhY3RpdmVHYWluID0gd2luID09PSAxID8gMC45MiA6IHdpbiA9PT0gMiA/IDAuNzIgOiB3aW4gPT09IDQgPyAwLjU1IDogMC40MjtcbiAgICAgICAgbGV0IHBhbmljQm9vc3QgPSAwO1xuICAgICAgICBpZiAodGllci5iYWNrbG9nID4gMCkge1xuICAgICAgICAgIGlmICh0aGlzLnNldHRpbmdzLnJhdGlvbmluZyA9PT0gJ3VucmF0aW9uZWQnKSB7XG4gICAgICAgICAgICBwYW5pY0Jvb3N0ID0gTWF0aC5yb3VuZCh0aWVyLmJhY2tsb2cgKiAwLjMyICsgMTIpO1xuICAgICAgICAgIH0gZWxzZSBpZiAodGhpcy5zZXR0aW5ncy5yYXRpb25pbmcgPT09ICdmYWlyX3NoYXJlJykge1xuICAgICAgICAgICAgcGFuaWNCb29zdCA9IE1hdGgucm91bmQodGllci5iYWNrbG9nICogMC4wOCk7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIHBhbmljQm9vc3QgPSBNYXRoLnJvdW5kKHRpZXIuYmFja2xvZyAqIDAuMTYpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBvcmRlclF0eSA9IE1hdGgucm91bmQoYXZnRm9yZWNhc3QgKyBnYXAgKiByZWFjdGl2ZUdhaW4gKyBwYW5pY0Jvb3N0KTtcbiAgICAgIH1cblxuICAgICAgb3JkZXJRdHkgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigyNjAsIG9yZGVyUXR5KSk7XG4gICAgICB0aWVyLmxhc3RPcmRlclBsYWNlZCA9IG9yZGVyUXR5O1xuICAgIH1cblxuICAgIC8vIDUuIEZhY3RvcnkgcmVjZWl2ZXMgcHJvZHVjdGlvbiBpbnRvIGl0cyBwaXBlbGluZSAoc3ViamVjdCB0byBSYXcgTWF0ZXJpYWwgQm90dGxlbmVjayEpXG4gICAgY29uc3QgZmFjdG9yeSA9IHRoaXMudGllcnNbM107XG4gICAgY29uc3QgZmFjdG9yeVByb2R1Y3Rpb24gPVxuICAgICAgdGhpcy5jdXJyZW50UmF3Q2FwICE9PSBudWxsXG4gICAgICAgID8gTWF0aC5taW4oZmFjdG9yeS5sYXN0T3JkZXJQbGFjZWQsIHRoaXMuY3VycmVudFJhd0NhcClcbiAgICAgICAgOiBmYWN0b3J5Lmxhc3RPcmRlclBsYWNlZDtcbiAgICBmYWN0b3J5LnBpcGVsaW5lLnB1c2goZmFjdG9yeVByb2R1Y3Rpb24pO1xuXG4gICAgLy8gNi4gQ29tcHV0ZSB3ZWVrbHkgY29zdHMgYW5kIGFsZXJ0IHN0YXR1c2VzXG4gICAgbGV0IHdlZWtDb3N0ID0gMDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDQ7IGkrKykge1xuICAgICAgY29uc3QgdGllciA9IHRoaXMudGllcnNbaV07XG4gICAgICBjb25zdCBjZmcgPSBUSUVSX0NPTkZJR1NbaV07XG4gICAgICBjb25zdCBwb2xpY3kgPSB0aGlzLnNldHRpbmdzLnRpZXJzW2ldO1xuICAgICAgdGllci53ZWVrbHlIb2xkaW5nQ29zdCA9IE1hdGgucm91bmQodGllci5pbnZlbnRvcnkgKiBjZmcuaG9sZGluZ0Nvc3RQZXJVbml0KTtcbiAgICAgIHRpZXIud2Vla2x5U3RvY2tvdXRDb3N0ID0gTWF0aC5yb3VuZCh0aWVyLmJhY2tsb2cgKiBjZmcuc3RvY2tvdXRDb3N0UGVyVW5pdCk7XG4gICAgICB3ZWVrQ29zdCArPSB0aWVyLndlZWtseUhvbGRpbmdDb3N0ICsgdGllci53ZWVrbHlTdG9ja291dENvc3Q7XG5cbiAgICAgIGlmICh0aWVyLmJhY2tsb2cgPiAwIHx8IHRpZXIuaW52ZW50b3J5IDw9IDApIHtcbiAgICAgICAgdGllci5hbGVydCA9ICdzdG9ja291dCc7XG4gICAgICB9IGVsc2UgaWYgKHRpZXIuaW52ZW50b3J5ID4gcG9saWN5LnNhZmV0eVN0b2NrICsgY2ZnLm92ZXJzdG9ja1RocmVzaG9sZCkge1xuICAgICAgICB0aWVyLmFsZXJ0ID0gJ292ZXJzdG9jayc7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aWVyLmFsZXJ0ID0gJ25vcm1hbCc7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy50b3RhbENvc3QgKz0gd2Vla0Nvc3Q7XG5cbiAgICBjb25zdCBzbmFwc2hvdDogV2Vla1NuYXBzaG90ID0ge1xuICAgICAgd2VlazogdGhpcy53ZWVrLFxuICAgICAgY3VzdG9tZXJEZW1hbmQsXG4gICAgICByYXdNYXRlcmlhbENhcDogdGhpcy5jdXJyZW50UmF3Q2FwLFxuICAgICAgb3JkZXJzOiBbXG4gICAgICAgIHRoaXMudGllcnNbMF0ubGFzdE9yZGVyUGxhY2VkLFxuICAgICAgICB0aGlzLnRpZXJzWzFdLmxhc3RPcmRlclBsYWNlZCxcbiAgICAgICAgdGhpcy50aWVyc1syXS5sYXN0T3JkZXJQbGFjZWQsXG4gICAgICAgIHRoaXMudGllcnNbM10ubGFzdE9yZGVyUGxhY2VkLFxuICAgICAgXSxcbiAgICAgIGludmVudG9yaWVzOiBbXG4gICAgICAgIHRoaXMudGllcnNbMF0uaW52ZW50b3J5LFxuICAgICAgICB0aGlzLnRpZXJzWzFdLmludmVudG9yeSxcbiAgICAgICAgdGhpcy50aWVyc1syXS5pbnZlbnRvcnksXG4gICAgICAgIHRoaXMudGllcnNbM10uaW52ZW50b3J5LFxuICAgICAgXSxcbiAgICAgIGJhY2tsb2dzOiBbXG4gICAgICAgIHRoaXMudGllcnNbMF0uYmFja2xvZyxcbiAgICAgICAgdGhpcy50aWVyc1sxXS5iYWNrbG9nLFxuICAgICAgICB0aGlzLnRpZXJzWzJdLmJhY2tsb2csXG4gICAgICAgIHRoaXMudGllcnNbM10uYmFja2xvZyxcbiAgICAgIF0sXG4gICAgICBzaGlwbWVudHMsXG4gICAgICB0b3RhbENvc3RDdW11bGF0aXZlOiB0aGlzLnRvdGFsQ29zdCxcbiAgICAgIGZ1bGZpbGxtZW50UmF0ZTogTWF0aC5yb3VuZCh0aGlzLmdldEZ1bGZpbGxtZW50UmF0ZSgpICogMTApIC8gMTAsXG4gICAgICBidWxsd2hpcEluZGV4OiB0aGlzLmdldEJ1bGx3aGlwSW5kZXgoKSxcbiAgICAgIGV2ZW50VGV4dDogdGhpcy5sYXRlc3RFdmVudFRleHQsXG4gICAgICBldmVudFNldmVyaXR5OiB0aGlzLmxhdGVzdEV2ZW50U2V2ZXJpdHksXG4gICAgfTtcblxuICAgIHRoaXMuaGlzdG9yeS5wdXNoKHNuYXBzaG90KTtcbiAgICByZXR1cm4gc25hcHNob3Q7XG4gIH1cblxuICBwdWJsaWMgZXZhbHVhdGVSdW4oKTogUnVuUmVzdWx0IHtcbiAgICBjb25zdCBmdWxmaWxsbWVudFJhdGUgPSBNYXRoLnJvdW5kKHRoaXMuZ2V0RnVsZmlsbG1lbnRSYXRlKCkgKiAxMCkgLyAxMDtcbiAgICBjb25zdCBidWxsd2hpcEluZGV4ID0gdGhpcy5nZXRCdWxsd2hpcEluZGV4KCk7XG4gICAgY29uc3QgdGFyZ2V0Q29zdCA9IHRoaXMuYmFzZWxpbmUudGFyZ2V0Q29zdDtcbiAgICBjb25zdCBiYXNlbGluZUNvc3QgPSB0aGlzLmJhc2VsaW5lLnRvdGFsQ29zdDtcbiAgICBjb25zdCBzYXZpbmdzUGN0ID0gTWF0aC5yb3VuZCgoKGJhc2VsaW5lQ29zdCAtIHRoaXMudG90YWxDb3N0KSAvIE1hdGgubWF4KDEsIGJhc2VsaW5lQ29zdCkpICogMTAwKTtcblxuICAgIGNvbnN0IHBhc3NlZCA9IGZ1bGZpbGxtZW50UmF0ZSA+PSBUQVJHRVRfRlVMRklMTE1FTlQgJiYgdGhpcy50b3RhbENvc3QgPD0gdGFyZ2V0Q29zdDtcbiAgICBsZXQgZ3JhZGU6IFJ1blJlc3VsdFsnZ3JhZGUnXSA9ICdGJztcbiAgICBpZiAocGFzc2VkKSB7XG4gICAgICBpZiAoZnVsZmlsbG1lbnRSYXRlID49IDk4LjUgJiYgdGhpcy50b3RhbENvc3QgPD0gdGFyZ2V0Q29zdCAqIDAuNzggJiYgYnVsbHdoaXBJbmRleCA8PSAxLjYpIHtcbiAgICAgICAgZ3JhZGUgPSAnUyc7XG4gICAgICB9IGVsc2UgaWYgKGZ1bGZpbGxtZW50UmF0ZSA+PSA5NyAmJiB0aGlzLnRvdGFsQ29zdCA8PSB0YXJnZXRDb3N0ICogMC44OCkge1xuICAgICAgICBncmFkZSA9ICdBJztcbiAgICAgIH0gZWxzZSBpZiAoZnVsZmlsbG1lbnRSYXRlID49IDk1LjUpIHtcbiAgICAgICAgZ3JhZGUgPSAnQic7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBncmFkZSA9ICdDJztcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKGZ1bGZpbGxtZW50UmF0ZSA+PSA5MCAmJiB0aGlzLnRvdGFsQ29zdCA8PSBiYXNlbGluZUNvc3QgKiAwLjkpIHtcbiAgICAgIGdyYWRlID0gJ0MnO1xuICAgIH1cblxuICAgIGxldCBzdW1tYXJ5VGV4dDogc3RyaW5nO1xuICAgIGlmIChwYXNzZWQpIHtcbiAgICAgIHN1bW1hcnlUZXh0ID0gYEV4Y2VsbGVudCBzdGFiaWxpemF0aW9uISBZb3UgYmVhdCB0aGUgJCR7dGFyZ2V0Q29zdC50b0xvY2FsZVN0cmluZygpfSB0YXJnZXQgd2hpbGUga2VlcGluZyBmdWxmaWxsbWVudCBhdCAke2Z1bGZpbGxtZW50UmF0ZX0lIGFuZCBjdXR0aW5nIGNvc3RzIGJ5ICR7TWF0aC5tYXgoMCwgc2F2aW5nc1BjdCl9JSB2ZXJzdXMgYW4gdW5tYW5hZ2VkIG5vLXNoYXJpbmcgY2hhaW4uYDtcbiAgICB9IGVsc2UgaWYgKGZ1bGZpbGxtZW50UmF0ZSA8IFRBUkdFVF9GVUxGSUxMTUVOVCkge1xuICAgICAgc3VtbWFyeVRleHQgPSBgRnVsZmlsbG1lbnQgZmVsbCB0byAke2Z1bGZpbGxtZW50UmF0ZX0lICh0YXJnZXQgPj0gJHtUQVJHRVRfRlVMRklMTE1FTlR9JSkuIFRyeSBlbmFibGluZyBQT1MgRGF0YSBTaGFyaW5nLCByYWlzaW5nIFNhZmV0eSBTdG9jayBzbGlnaHRseSBiZWZvcmUgV2VlayAxNSwgYW5kIHVzaW5nIEZhaXItU2hhcmUgcmF0aW9uaW5nIGR1cmluZyB0aGUgYm90dGxlbmVjay5gO1xuICAgIH0gZWxzZSB7XG4gICAgICBzdW1tYXJ5VGV4dCA9IGBGdWxmaWxsbWVudCB3YXMgc3Ryb25nICgke2Z1bGZpbGxtZW50UmF0ZX0lKSwgYnV0IHRvdGFsIGNvc3QgKCQke3RoaXMudG90YWxDb3N0LnRvTG9jYWxlU3RyaW5nKCl9KSBleGNlZWRlZCB0aGUgJCR7dGFyZ2V0Q29zdC50b0xvY2FsZVN0cmluZygpfSB0YXJnZXQuIExvd2VyIGV4Y2VzcyBTYWZldHkgU3RvY2svUk9QIG9yIHdpZGVuIHRoZSBNb3ZpbmcgQXZlcmFnZSB0byBjdXQgb3ZlcnN0b2NrIGZlZXMuYDtcbiAgICB9XG5cbiAgICByZXR1cm4ge1xuICAgICAgcGFzc2VkLFxuICAgICAgZ3JhZGUsXG4gICAgICB0b3RhbENvc3Q6IHRoaXMudG90YWxDb3N0LFxuICAgICAgdGFyZ2V0Q29zdCxcbiAgICAgIGJhc2VsaW5lQ29zdCxcbiAgICAgIHNhdmluZ3NQY3QsXG4gICAgICBmdWxmaWxsbWVudFJhdGUsXG4gICAgICBidWxsd2hpcEluZGV4LFxuICAgICAgc3VtbWFyeVRleHQsXG4gICAgfTtcbiAgfVxuXG4gIHB1YmxpYyBzdGF0aWMgY29tcHV0ZUJhc2VsaW5lKCk6IEJhc2VsaW5lU3VtbWFyeSB7XG4gICAgY29uc3Qgc2ltID0gbmV3IFN1cHBseUNoYWluU2ltKGNyZWF0ZURlZmF1bHRTZXR0aW5ncygpLCB0cnVlKTtcbiAgICBmb3IgKGxldCB3ID0gMDsgdyA8IFRPVEFMX1dFRUtTOyB3KyspIHtcbiAgICAgIHNpbS5zdGVwV2VlaygpO1xuICAgIH1cbiAgICBjb25zdCB0b3RhbENvc3QgPSBzaW0udG90YWxDb3N0O1xuICAgIC8vIFRhcmdldCBjb3N0IGlzIH42MiUgb2YgdGhlIHVubWFuYWdlZCBuby1zaGFyaW5nIGJhc2VsaW5lLCByb3VuZGVkIHRvIG5lYXJlc3QgJDI1MFxuICAgIGNvbnN0IHRhcmdldENvc3QgPSBNYXRoLnJvdW5kKCh0b3RhbENvc3QgKiAwLjYyKSAvIDI1MCkgKiAyNTA7XG4gICAgcmV0dXJuIHtcbiAgICAgIHRvdGFsQ29zdCxcbiAgICAgIGZ1bGZpbGxtZW50UmF0ZTogTWF0aC5yb3VuZChzaW0uZ2V0RnVsZmlsbG1lbnRSYXRlKCkgKiAxMCkgLyAxMCxcbiAgICAgIGJ1bGx3aGlwSW5kZXg6IHNpbS5nZXRCdWxsd2hpcEluZGV4KCksXG4gICAgICB0YXJnZXRDb3N0OiBNYXRoLm1heCg2NTAwLCB0YXJnZXRDb3N0KSxcbiAgICB9O1xuICB9XG59XG5cbmZ1bmN0aW9uIHN0ZERldih2YWx1ZXM6IG51bWJlcltdKTogbnVtYmVyIHtcbiAgaWYgKHZhbHVlcy5sZW5ndGggPD0gMSkgcmV0dXJuIDA7XG4gIGNvbnN0IG1lYW4gPSB2YWx1ZXMucmVkdWNlKChhLCBiKSA9PiBhICsgYiwgMCkgLyB2YWx1ZXMubGVuZ3RoO1xuICBjb25zdCB2YXJpYW5jZSA9IHZhbHVlcy5yZWR1Y2UoKHN1bSwgdikgPT4gc3VtICsgKHYgLSBtZWFuKSAqICh2IC0gbWVhbiksIDApIC8gdmFsdWVzLmxlbmd0aDtcbiAgcmV0dXJuIE1hdGguc3FydCh2YXJpYW5jZSk7XG59XG4iLCAiaW1wb3J0IEV2ZW50RW1pdHRlciBmcm9tICcuL2luZGV4LmpzJ1xuXG5leHBvcnQgeyBFdmVudEVtaXR0ZXIgfVxuZXhwb3J0IGRlZmF1bHQgRXZlbnRFbWl0dGVyXG4iLCAiaW1wb3J0IHsgVElFUl9DT05GSUdTLCBUT1RBTF9XRUVLUyB9IGZyb20gJy4vc2ltJztcbmltcG9ydCB0eXBlIHsgV2Vla1NuYXBzaG90IH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCB0eXBlIENoYXJ0TW9kZSA9ICdvcmRlcnMnIHwgJ2ludmVudG9yeSc7XG5cbmV4cG9ydCBjbGFzcyBCdWxsd2hpcENoYXJ0IHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIG1vZGU6IENoYXJ0TW9kZSA9ICdvcmRlcnMnO1xuICBwcml2YXRlIGxhc3RIaXN0b3J5OiBXZWVrU25hcHNob3RbXSA9IFtdO1xuXG4gIGNvbnN0cnVjdG9yKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCdDb3VsZCBub3QgYWNxdWlyZSAyRCBjb250ZXh0IGZvciBidWxsd2hpcCBjaGFydCcpO1xuICAgIHRoaXMuY3R4ID0gY3R4O1xuICB9XG5cbiAgcHVibGljIHNldE1vZGUobW9kZTogQ2hhcnRNb2RlKTogdm9pZCB7XG4gICAgdGhpcy5tb2RlID0gbW9kZTtcbiAgICB0aGlzLnJlbmRlcih0aGlzLmxhc3RIaXN0b3J5KTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRNb2RlKCk6IENoYXJ0TW9kZSB7XG4gICAgcmV0dXJuIHRoaXMubW9kZTtcbiAgfVxuXG4gIHB1YmxpYyByZXNpemUoKTogdm9pZCB7XG4gICAgY29uc3QgcmVjdCA9IHRoaXMuY2FudmFzLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IGRwciA9IE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpO1xuICAgIGNvbnN0IHcgPSBNYXRoLm1heCgxMCwgTWF0aC5mbG9vcihyZWN0LndpZHRoICogZHByKSk7XG4gICAgY29uc3QgaCA9IE1hdGgubWF4KDEwLCBNYXRoLmZsb29yKHJlY3QuaGVpZ2h0ICogZHByKSk7XG4gICAgaWYgKHRoaXMuY2FudmFzLndpZHRoICE9PSB3IHx8IHRoaXMuY2FudmFzLmhlaWdodCAhPT0gaCkge1xuICAgICAgdGhpcy5jYW52YXMud2lkdGggPSB3O1xuICAgICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gaDtcbiAgICB9XG4gICAgdGhpcy5yZW5kZXIodGhpcy5sYXN0SGlzdG9yeSk7XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyKGhpc3Rvcnk6IFdlZWtTbmFwc2hvdFtdKTogdm9pZCB7XG4gICAgdGhpcy5sYXN0SGlzdG9yeSA9IGhpc3Rvcnk7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgY29uc3QgdyA9IHRoaXMuY2FudmFzLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLmNhbnZhcy5oZWlnaHQ7XG4gICAgaWYgKHcgPCAyMCB8fCBoIDwgMjApIHJldHVybjtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmNsZWFyUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIGNvbnN0IHBhZEwgPSAzMiAqIGRwcjtcbiAgICBjb25zdCBwYWRSID0gMTAgKiBkcHI7XG4gICAgY29uc3QgcGFkVCA9IDggKiBkcHI7XG4gICAgY29uc3QgcGFkQiA9IDE4ICogZHByO1xuICAgIGNvbnN0IHBsb3RXID0gTWF0aC5tYXgoMTAsIHcgLSBwYWRMIC0gcGFkUik7XG4gICAgY29uc3QgcGxvdEggPSBNYXRoLm1heCgxMCwgaCAtIHBhZFQgLSBwYWRCKTtcblxuICAgIC8vIERldGVybWluZSBZIHJhbmdlIGR5bmFtaWNhbGx5IHdpdGggY2xlYW4gZmxvb3IvY2VpbGluZ1xuICAgIGxldCBtYXhWYWwgPSB0aGlzLm1vZGUgPT09ICdvcmRlcnMnID8gMTgwIDogMjQwO1xuICAgIGZvciAoY29uc3Qgc25hcCBvZiBoaXN0b3J5KSB7XG4gICAgICBpZiAodGhpcy5tb2RlID09PSAnb3JkZXJzJykge1xuICAgICAgICBtYXhWYWwgPSBNYXRoLm1heChtYXhWYWwsIHNuYXAuY3VzdG9tZXJEZW1hbmQgKyAyMCk7XG4gICAgICAgIGZvciAoY29uc3QgbyBvZiBzbmFwLm9yZGVycykgbWF4VmFsID0gTWF0aC5tYXgobWF4VmFsLCBvICsgMjApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZm9yIChjb25zdCBpbnYgb2Ygc25hcC5pbnZlbnRvcmllcykgbWF4VmFsID0gTWF0aC5tYXgobWF4VmFsLCBpbnYgKyAyNSk7XG4gICAgICB9XG4gICAgfVxuICAgIG1heFZhbCA9IE1hdGguY2VpbChtYXhWYWwgLyA0MCkgKiA0MDtcblxuICAgIC8vIFN1YnRsZSBiYWNrZ3JvdW5kIGdyaWRcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjE0KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEgKiBkcHI7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjOTRhM2I4JztcbiAgICBjdHguZm9udCA9IGAkezkgKiBkcHJ9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdyaWdodCc7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuXG4gICAgY29uc3QgeVN0ZXBzID0gMztcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8PSB5U3RlcHM7IGkrKykge1xuICAgICAgY29uc3QgZnJhYyA9IGkgLyB5U3RlcHM7XG4gICAgICBjb25zdCB5ID0gcGFkVCArIHBsb3RIICogKDEgLSBmcmFjKTtcbiAgICAgIGNvbnN0IHZhbCA9IE1hdGgucm91bmQobWF4VmFsICogZnJhYyk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHBhZEwsIHkpO1xuICAgICAgY3R4LmxpbmVUbyhwYWRMICsgcGxvdFcsIHkpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LmZpbGxUZXh0KFN0cmluZyh2YWwpLCBwYWRMIC0gNSAqIGRwciwgeSk7XG4gICAgfVxuXG4gICAgLy8gSGlnaGxpZ2h0IFdlZWsgMTUtMTcgYm90dGxlbmVjayB3aW5kb3cgc29mdGx5XG4gICAgY29uc3QgeEZvcldlZWsgPSAod2s6IG51bWJlcikgPT4gcGFkTCArICh3ayAvIFRPVEFMX1dFRUtTKSAqIHBsb3RXO1xuICAgIGNvbnN0IHlGb3JWYWwgPSAodjogbnVtYmVyKSA9PiBwYWRUICsgcGxvdEggKiAoMSAtIE1hdGgubWF4KDAsIE1hdGgubWluKDEsIHYgLyBtYXhWYWwpKSk7XG5cbiAgICBjb25zdCBieDAgPSB4Rm9yV2VlaygxNC42KTtcbiAgICBjb25zdCBieDEgPSB4Rm9yV2VlaygxNy40KTtcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjM5LCA2OCwgNjgsIDAuMTApJztcbiAgICBjdHguZmlsbFJlY3QoYngwLCBwYWRULCBieDEgLSBieDAsIHBsb3RIKTtcblxuICAgIC8vIFgtYXhpcyBsYWJlbHNcbiAgICBjdHguZmlsbFN0eWxlID0gJyM2NDc0OGInO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgZm9yIChjb25zdCB3ayBvZiBbMCwgNSwgMTAsIDE1LCAyMCwgMjUsIDI4XSkge1xuICAgICAgY29uc3QgeCA9IHhGb3JXZWVrKHdrKTtcbiAgICAgIGN0eC5maWxsVGV4dChgVyR7d2t9YCwgeCwgcGFkVCArIHBsb3RIICsgNCAqIGRwcik7XG4gICAgfVxuXG4gICAgaWYgKGhpc3RvcnkubGVuZ3RoID4gMCkge1xuICAgICAgLy8gRHJhdyA0IHRpZXIgc2VyaWVzIChGYWN0b3J5IGZpcnN0IHNvIFJldGFpbGVyIHN0YXlzIGNyaXNwIG9uIHRvcClcbiAgICAgIGZvciAobGV0IHQgPSAzOyB0ID49IDA7IHQtLSkge1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBUSUVSX0NPTkZJR1NbdF0uY29sb3I7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAodCA9PT0gMyA/IDIuMiA6IDEuNykgKiBkcHI7XG4gICAgICAgIGN0eC5saW5lSm9pbiA9ICdyb3VuZCc7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBoaXN0b3J5Lmxlbmd0aDsgaSsrKSB7XG4gICAgICAgICAgY29uc3Qgc25hcCA9IGhpc3RvcnlbaV07XG4gICAgICAgICAgY29uc3QgdmFsID0gdGhpcy5tb2RlID09PSAnb3JkZXJzJyA/IHNuYXAub3JkZXJzW3RdIDogc25hcC5pbnZlbnRvcmllc1t0XTtcbiAgICAgICAgICBjb25zdCB4ID0geEZvcldlZWsoc25hcC53ZWVrKTtcbiAgICAgICAgICBjb25zdCB5ID0geUZvclZhbCh2YWwpO1xuICAgICAgICAgIGlmIChpID09PSAwKSBjdHgubW92ZVRvKHgsIHkpO1xuICAgICAgICAgIGVsc2UgY3R4LmxpbmVUbyh4LCB5KTtcbiAgICAgICAgfVxuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9XG5cbiAgICAgIC8vIEN1c3RvbWVyIERlbWFuZCByZWZlcmVuY2UgbGluZSBpbiBPcmRlcnMgbW9kZVxuICAgICAgaWYgKHRoaXMubW9kZSA9PT0gJ29yZGVycycpIHtcbiAgICAgICAgY3R4LnNhdmUoKTtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMzOGJkZjgnO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMiAqIGRwcjtcbiAgICAgICAgY3R4LnNldExpbmVEYXNoKFs0ICogZHByLCAzICogZHByXSk7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBoaXN0b3J5Lmxlbmd0aDsgaSsrKSB7XG4gICAgICAgICAgY29uc3Qgc25hcCA9IGhpc3RvcnlbaV07XG4gICAgICAgICAgY29uc3QgeCA9IHhGb3JXZWVrKHNuYXAud2Vlayk7XG4gICAgICAgICAgY29uc3QgeSA9IHlGb3JWYWwoc25hcC5jdXN0b21lckRlbWFuZCk7XG4gICAgICAgICAgaWYgKGkgPT09IDApIGN0eC5tb3ZlVG8oeCwgeSk7XG4gICAgICAgICAgZWxzZSBjdHgubGluZVRvKHgsIHkpO1xuICAgICAgICB9XG4gICAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICAgIH1cblxuICAgICAgLy8gQ3VycmVudCB3ZWVrIHZlcnRpY2FsIGluZGljYXRvclxuICAgICAgY29uc3QgbGFzdCA9IGhpc3RvcnlbaGlzdG9yeS5sZW5ndGggLSAxXTtcbiAgICAgIGNvbnN0IGN4ID0geEZvcldlZWsobGFzdC53ZWVrKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDIyNiwgMjMyLCAyNDAsIDAuMzUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxICogZHByO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhjeCwgcGFkVCk7XG4gICAgICBjdHgubGluZVRvKGN4LCBwYWRUICsgcGxvdEgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgRXZlbnRFbWl0dGVyIGZyb20gJ2V2ZW50ZW1pdHRlcjMnO1xuaW1wb3J0IHsgQnVsbHdoaXBDaGFydCB9IGZyb20gJy4vY2hhcnQnO1xuaW1wb3J0IHsgVE9UQUxfV0VFS1MgfSBmcm9tICcuL3NpbSc7XG5pbXBvcnQgdHlwZSB7IFN1cHBseUNoYWluU2ltIH0gZnJvbSAnLi9zaW0nO1xuaW1wb3J0IHR5cGUgeyBSYXRpb25pbmdNb2RlLCBSdW5SZXN1bHQsIFNhdmVkUmVjb3JkcywgVGllcklkIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVUlFdmVudHMge1xuICBzdGFydDogKCkgPT4gdm9pZDtcbiAgdG9nZ2xlUGxheTogKCkgPT4gdm9pZDtcbiAgc3RlcDogKCkgPT4gdm9pZDtcbiAgdG9nZ2xlU3BlZWQ6ICgpID0+IHZvaWQ7XG4gIHJlc2V0OiAoKSA9PiB2b2lkO1xuICB0b2dnbGVNdXRlOiAoKSA9PiB2b2lkO1xuICB0b2dnbGVQb3M6ICgpID0+IHZvaWQ7XG4gIHNldE1hOiAobWE6IDEgfCAyIHwgNCB8IDgpID0+IHZvaWQ7XG4gIHNldFJhdGlvbmluZzogKG1vZGU6IFJhdGlvbmluZ01vZGUpID0+IHZvaWQ7XG4gIHNlbGVjdFRpZXI6ICh0aWVyOiBUaWVySWQgfCAnYWxsJykgPT4gdm9pZDtcbiAgc2V0Um9wOiAodmFsOiBudW1iZXIpID0+IHZvaWQ7XG4gIHNldFNhZmV0eVN0b2NrOiAodmFsOiBudW1iZXIpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBVSUNvbnRyb2xsZXIgZXh0ZW5kcyBFdmVudEVtaXR0ZXI8VUlFdmVudHM+IHtcbiAgcHJpdmF0ZSBjaGFydDogQnVsbHdoaXBDaGFydDtcbiAgcHJpdmF0ZSBzZWxlY3RlZFRpZXI6IFRpZXJJZCB8ICdhbGwnID0gJ2FsbCc7XG5cbiAgcHJpdmF0ZSBlbFdlZWs6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsUGxheUJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxTcGVlZEJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxNdXRlQnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbENvc3Q6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsRnVsZmlsbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxCdWxsd2hpcDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxCYW5uZXI6IEhUTUxFbGVtZW50O1xuXG4gIHByaXZhdGUgZWxQb3NCdG46IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsUG9zVGV4dDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxTbGlkZXJSb3A6IEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxTbGlkZXJTczogSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSBlbFJvcFZhbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxTc1ZhbDogSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBlbFRpdGxlT3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxUaXRsZUJhc2VsaW5lOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEhlbHBNb2RhbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxTdW1tYXJ5TW9kYWw6IEhUTUxFbGVtZW50O1xuXG4gIHByaXZhdGUgbWFCdXR0b25zOiBIVE1MQnV0dG9uRWxlbWVudFtdO1xuICBwcml2YXRlIHJhdGlvbkJ1dHRvbnM6IEhUTUxCdXR0b25FbGVtZW50W107XG4gIHByaXZhdGUgdGllckJ1dHRvbnM6IEhUTUxCdXR0b25FbGVtZW50W107XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgc3VwZXIoKTtcblxuICAgIGNvbnN0IGNoYXJ0Q2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J1bGx3aGlwLWNoYXJ0JykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gICAgdGhpcy5jaGFydCA9IG5ldyBCdWxsd2hpcENoYXJ0KGNoYXJ0Q2FudmFzKTtcblxuICAgIHRoaXMuZWxXZWVrID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3dlZWstcGlsbCcpITtcbiAgICB0aGlzLmVsUGxheUJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcGxheScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuZWxTcGVlZEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3BlZWQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLmVsTXV0ZUJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuZWxDb3N0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS1jb3N0JykhO1xuICAgIHRoaXMuZWxGdWxmaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS1mdWxmaWxsJykhO1xuICAgIHRoaXMuZWxCdWxsd2hpcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdrcGktYnVsbHdoaXAnKSE7XG4gICAgdGhpcy5lbEJhbm5lciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdldmVudC1iYW5uZXInKSE7XG5cbiAgICB0aGlzLmVsUG9zQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wb3MnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLmVsUG9zVGV4dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwb3MtdGV4dCcpITtcbiAgICB0aGlzLmVsU2xpZGVyUm9wID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NsaWRlci1yb3AnKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgIHRoaXMuZWxTbGlkZXJTcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzbGlkZXItc3MnKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgIHRoaXMuZWxSb3BWYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncm9wLXZhbCcpITtcbiAgICB0aGlzLmVsU3NWYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3MtdmFsJykhO1xuXG4gICAgdGhpcy5lbFRpdGxlT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1vdmVybGF5JykhO1xuICAgIHRoaXMuZWxUaXRsZUJhc2VsaW5lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLWJhc2VsaW5lJykhO1xuICAgIHRoaXMuZWxIZWxwTW9kYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaGVscC1tb2RhbCcpITtcbiAgICB0aGlzLmVsU3VtbWFyeU1vZGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktbW9kYWwnKSE7XG5cbiAgICB0aGlzLm1hQnV0dG9ucyA9IEFycmF5LmZyb20oZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI21hLWdyb3VwIC5zZWctYnRuJykpO1xuICAgIHRoaXMucmF0aW9uQnV0dG9ucyA9IEFycmF5LmZyb20oZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI3JhdGlvbi1ncm91cCAuc2VnLWJ0bicpKTtcbiAgICB0aGlzLnRpZXJCdXR0b25zID0gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjdGllci10YWJzIC50aWVyLXRhYicpKTtcblxuICAgIHRoaXMuYmluZEV2ZW50cygpO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kRXZlbnRzKCk6IHZvaWQge1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhcnQnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmVtaXQoJ3N0YXJ0JykpO1xuICAgIHRoaXMuZWxQbGF5QnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5lbWl0KCd0b2dnbGVQbGF5JykpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RlcCcpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuZW1pdCgnc3RlcCcpKTtcbiAgICB0aGlzLmVsU3BlZWRCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmVtaXQoJ3RvZ2dsZVNwZWVkJykpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVzZXQnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmVtaXQoJ3Jlc2V0JykpO1xuICAgIHRoaXMuZWxNdXRlQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5lbWl0KCd0b2dnbGVNdXRlJykpO1xuXG4gICAgLy8gSGVscCBtb2RhbFxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taGVscCcpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuZWxIZWxwTW9kYWwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1jbG9zZS1oZWxwJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5lbEhlbHBNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9KTtcblxuICAgIC8vIFN1bW1hcnkgbW9kYWxcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBsYXktYWdhaW4nKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmVsU3VtbWFyeU1vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5lbWl0KCdyZXNldCcpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taW5zcGVjdC1ib2FyZCcpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuZWxTdW1tYXJ5TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfSk7XG5cbiAgICAvLyBDaGFydCBtb2RlIHRvZ2dsZVxuICAgIGNvbnN0IGJ0bk9yZGVycyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaGFydC1tb2RlLW9yZGVycycpITtcbiAgICBjb25zdCBidG5JbnYgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2hhcnQtbW9kZS1pbnYnKSE7XG4gICAgYnRuT3JkZXJzLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgYnRuT3JkZXJzLmNsYXNzTGlzdC5hZGQoJ2FjdGl2ZScpO1xuICAgICAgYnRuSW52LmNsYXNzTGlzdC5yZW1vdmUoJ2FjdGl2ZScpO1xuICAgICAgdGhpcy5jaGFydC5zZXRNb2RlKCdvcmRlcnMnKTtcbiAgICB9KTtcbiAgICBidG5JbnYuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBidG5JbnYuY2xhc3NMaXN0LmFkZCgnYWN0aXZlJyk7XG4gICAgICBidG5PcmRlcnMuY2xhc3NMaXN0LnJlbW92ZSgnYWN0aXZlJyk7XG4gICAgICB0aGlzLmNoYXJ0LnNldE1vZGUoJ2ludmVudG9yeScpO1xuICAgIH0pO1xuXG4gICAgLy8gUE9TIFNoYXJpbmcgdG9nZ2xlXG4gICAgdGhpcy5lbFBvc0J0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuZW1pdCgndG9nZ2xlUG9zJykpO1xuXG4gICAgLy8gTW92aW5nIEF2ZXJhZ2UgYnV0dG9uc1xuICAgIGZvciAoY29uc3QgYnRuIG9mIHRoaXMubWFCdXR0b25zKSB7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIGNvbnN0IHZhbCA9IE51bWJlcihidG4uZGF0YXNldC5tYSkgYXMgMSB8IDIgfCA0IHwgODtcbiAgICAgICAgdGhpcy5lbWl0KCdzZXRNYScsIHZhbCk7XG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBSYXRpb25pbmcgbW9kZSBidXR0b25zXG4gICAgZm9yIChjb25zdCBidG4gb2YgdGhpcy5yYXRpb25CdXR0b25zKSB7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIGNvbnN0IG1vZGUgPSBidG4uZGF0YXNldC5yYXRpb24gYXMgUmF0aW9uaW5nTW9kZTtcbiAgICAgICAgdGhpcy5lbWl0KCdzZXRSYXRpb25pbmcnLCBtb2RlKTtcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIFRpZXIgc2VsZWN0b3IgdGFic1xuICAgIGZvciAoY29uc3QgYnRuIG9mIHRoaXMudGllckJ1dHRvbnMpIHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgY29uc3QgcmF3ID0gYnRuLmRhdGFzZXQudGllcjtcbiAgICAgICAgY29uc3QgdCA9IHJhdyA9PT0gJ2FsbCcgPyAnYWxsJyA6IChOdW1iZXIocmF3KSBhcyBUaWVySWQpO1xuICAgICAgICB0aGlzLmVtaXQoJ3NlbGVjdFRpZXInLCB0KTtcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIFNsaWRlcnNcbiAgICB0aGlzLmVsU2xpZGVyUm9wLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgY29uc3QgdmFsID0gTnVtYmVyKHRoaXMuZWxTbGlkZXJSb3AudmFsdWUpO1xuICAgICAgdGhpcy5lbFJvcFZhbC50ZXh0Q29udGVudCA9IGAke3ZhbH0gdWA7XG4gICAgICB0aGlzLmVtaXQoJ3NldFJvcCcsIHZhbCk7XG4gICAgfSk7XG4gICAgdGhpcy5lbFNsaWRlclNzLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgY29uc3QgdmFsID0gTnVtYmVyKHRoaXMuZWxTbGlkZXJTcy52YWx1ZSk7XG4gICAgICB0aGlzLmVsU3NWYWwudGV4dENvbnRlbnQgPSBgJHt2YWx9IHVgO1xuICAgICAgdGhpcy5lbWl0KCdzZXRTYWZldHlTdG9jaycsIHZhbCk7XG4gICAgfSk7XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgKCkgPT4gdGhpcy5jaGFydC5yZXNpemUoKSk7XG4gIH1cblxuICBwdWJsaWMgcmVzaXplQ2hhcnQoKTogdm9pZCB7XG4gICAgdGhpcy5jaGFydC5yZXNpemUoKTtcbiAgfVxuXG4gIHB1YmxpYyBzaG93VGl0bGUodmlzaWJsZTogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuZWxUaXRsZU92ZXJsYXkuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgIXZpc2libGUpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtcm9vdCcpPy5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCB2aXNpYmxlKTtcbiAgICBpZiAoIXZpc2libGUpIHtcbiAgICAgIHRoaXMuY2hhcnQucmVzaXplKCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNldFRpdGxlQmFzZWxpbmUoc2ltOiBTdXBwbHlDaGFpblNpbSwgcmVjb3JkczogU2F2ZWRSZWNvcmRzKTogdm9pZCB7XG4gICAgY29uc3QgYmFzZVN0ciA9IGAkJHtzaW0uYmFzZWxpbmUudG90YWxDb3N0LnRvTG9jYWxlU3RyaW5nKCl9YDtcbiAgICBjb25zdCBiZXN0U3RyID0gcmVjb3Jkcy5iZXN0Q29zdCAhPT0gbnVsbCA/IGAgfCBCZXN0OiAkJHtyZWNvcmRzLmJlc3RDb3N0LnRvTG9jYWxlU3RyaW5nKCl9YCA6ICcnO1xuICAgIHRoaXMuZWxUaXRsZUJhc2VsaW5lLnRleHRDb250ZW50ID0gYCR7YmFzZVN0cn0gKFRhcmdldCA8PSAkJHtzaW0uYmFzZWxpbmUudGFyZ2V0Q29zdC50b0xvY2FsZVN0cmluZygpfSkke2Jlc3RTdHJ9YDtcbiAgfVxuXG4gIHB1YmxpYyBzZXRTZWxlY3RlZFRpZXIodGllcjogVGllcklkIHwgJ2FsbCcsIHNpbTogU3VwcGx5Q2hhaW5TaW0pOiB2b2lkIHtcbiAgICB0aGlzLnNlbGVjdGVkVGllciA9IHRpZXI7XG4gICAgZm9yIChjb25zdCBidG4gb2YgdGhpcy50aWVyQnV0dG9ucykge1xuICAgICAgY29uc3QgbWF0Y2ggPSBTdHJpbmcodGllcikgPT09IGJ0bi5kYXRhc2V0LnRpZXI7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgbWF0Y2gpO1xuICAgIH1cbiAgICB0aGlzLnN5bmNTbGlkZXJzKHNpbSk7XG4gIH1cblxuICBwdWJsaWMgc3luY1NsaWRlcnMoc2ltOiBTdXBwbHlDaGFpblNpbSk6IHZvaWQge1xuICAgIGNvbnN0IGlkeCA9IHRoaXMuc2VsZWN0ZWRUaWVyID09PSAnYWxsJyA/IDAgOiB0aGlzLnNlbGVjdGVkVGllcjtcbiAgICBjb25zdCBwb2xpY3kgPSBzaW0uc2V0dGluZ3MudGllcnNbaWR4XTtcbiAgICB0aGlzLmVsU2xpZGVyUm9wLnZhbHVlID0gU3RyaW5nKHBvbGljeS5yZW9yZGVyUG9pbnQpO1xuICAgIHRoaXMuZWxSb3BWYWwudGV4dENvbnRlbnQgPSBgJHtwb2xpY3kucmVvcmRlclBvaW50fSB1YDtcbiAgICB0aGlzLmVsU2xpZGVyU3MudmFsdWUgPSBTdHJpbmcocG9saWN5LnNhZmV0eVN0b2NrKTtcbiAgICB0aGlzLmVsU3NWYWwudGV4dENvbnRlbnQgPSBgJHtwb2xpY3kuc2FmZXR5U3RvY2t9IHVgO1xuICB9XG5cbiAgcHVibGljIHN5bmNQbGF5YmFjayhpc1BsYXlpbmc6IGJvb2xlYW4sIHNwZWVkOiAxIHwgMik6IHZvaWQge1xuICAgIHRoaXMuZWxQbGF5QnRuLmlubmVySFRNTCA9IGlzUGxheWluZyA/ICcmIzEwMDc0OyYjMTAwNzQ7IFBhdXNlJyA6ICcmIzk2NTQ7IFBsYXknO1xuICAgIHRoaXMuZWxQbGF5QnRuLmNsYXNzTGlzdC50b2dnbGUoJ2J0bi1wcmltYXJ5JywgIWlzUGxheWluZyk7XG4gICAgdGhpcy5lbFBsYXlCdG4uY2xhc3NMaXN0LnRvZ2dsZSgnYnRuLWFtYmVyJywgaXNQbGF5aW5nKTtcbiAgICB0aGlzLmVsU3BlZWRCdG4udGV4dENvbnRlbnQgPSBgJHtzcGVlZH14YDtcbiAgICB0aGlzLmVsU3BlZWRCdG4uY2xhc3NMaXN0LnRvZ2dsZSgnYnRuLWFjdGl2ZScsIHNwZWVkID09PSAyKTtcbiAgfVxuXG4gIHB1YmxpYyBzeW5jTXV0ZShtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuZWxNdXRlQnRuLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnTXV0ZWQnIDogJ1NGWCBPbic7XG4gICAgdGhpcy5lbE11dGVCdG4uY2xhc3NMaXN0LnRvZ2dsZSgnYnRuLWFtYmVyJywgbXV0ZWQpO1xuICB9XG5cbiAgcHVibGljIHN5bmNDb250cm9scyhzaW06IFN1cHBseUNoYWluU2ltKTogdm9pZCB7XG4gICAgY29uc3QgcG9zID0gc2ltLnNldHRpbmdzLnBvc1NoYXJpbmc7XG4gICAgdGhpcy5lbFBvc0J0bi5jbGFzc0xpc3QudG9nZ2xlKCdvbicsIHBvcyk7XG4gICAgdGhpcy5lbFBvc1RleHQudGV4dENvbnRlbnQgPSBwb3MgPyAnUE9TIFNoYXJpbmc6IE9OJyA6ICdQT1MgU2hhcmluZzogT0ZGJztcblxuICAgIGZvciAoY29uc3QgYnRuIG9mIHRoaXMubWFCdXR0b25zKSB7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgTnVtYmVyKGJ0bi5kYXRhc2V0Lm1hKSA9PT0gc2ltLnNldHRpbmdzLm1hV2luZG93KTtcbiAgICB9XG5cbiAgICBmb3IgKGNvbnN0IGJ0biBvZiB0aGlzLnJhdGlvbkJ1dHRvbnMpIHtcbiAgICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBidG4uZGF0YXNldC5yYXRpb24gPT09IHNpbS5zZXR0aW5ncy5yYXRpb25pbmcpO1xuICAgIH1cblxuICAgIHRoaXMuc3luY1NsaWRlcnMoc2ltKTtcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGVUZWxlbWV0cnkoc2ltOiBTdXBwbHlDaGFpblNpbSk6IHZvaWQge1xuICAgIGNvbnN0IHdrU3RyID0gU3RyaW5nKHNpbS53ZWVrKS5wYWRTdGFydCgyLCAnMCcpO1xuICAgIHRoaXMuZWxXZWVrLnRleHRDb250ZW50ID0gYFcke3drU3RyfSAvICR7VE9UQUxfV0VFS1N9YDtcblxuICAgIGNvbnN0IHRhcmdldENvc3QgPSBzaW0uYmFzZWxpbmUudGFyZ2V0Q29zdDtcbiAgICBjb25zdCBjb3N0Q2xzID1cbiAgICAgIHNpbS50b3RhbENvc3QgPD0gdGFyZ2V0Q29zdCAqIDAuODVcbiAgICAgICAgPyAndmFsLWdvb2QnXG4gICAgICAgIDogc2ltLnRvdGFsQ29zdCA8PSB0YXJnZXRDb3N0XG4gICAgICAgICAgPyAndmFsLXdhcm4nXG4gICAgICAgICAgOiAndmFsLWJhZCc7XG4gICAgdGhpcy5lbENvc3QuaW5uZXJIVE1MID0gYDxzcGFuIGNsYXNzPVwiJHtjb3N0Q2xzfVwiPiQke3NpbS50b3RhbENvc3QudG9Mb2NhbGVTdHJpbmcoKX08L3NwYW4+PHNwYW4gY2xhc3M9XCJrcGktc3ViXCI+LyAkJHsodGFyZ2V0Q29zdCAvIDEwMDApLnRvRml4ZWQoMSl9azwvc3Bhbj5gO1xuXG4gICAgY29uc3QgZnVsZmlsbCA9IE1hdGgucm91bmQoc2ltLmdldEZ1bGZpbGxtZW50UmF0ZSgpICogMTApIC8gMTA7XG4gICAgdGhpcy5lbEZ1bGZpbGwudGV4dENvbnRlbnQgPSBgJHtmdWxmaWxsLnRvRml4ZWQoMSl9JWA7XG4gICAgdGhpcy5lbEZ1bGZpbGwuY2xhc3NOYW1lID0gYGtwaS12YWwgJHtmdWxmaWxsID49IDk1ID8gJ3ZhbC1nb29kJyA6IGZ1bGZpbGwgPj0gODggPyAndmFsLXdhcm4nIDogJ3ZhbC1iYWQnfWA7XG5cbiAgICBjb25zdCBidyA9IHNpbS5nZXRCdWxsd2hpcEluZGV4KCk7XG4gICAgdGhpcy5lbEJ1bGx3aGlwLnRleHRDb250ZW50ID0gYCR7YncudG9GaXhlZCgxKX14YDtcbiAgICB0aGlzLmVsQnVsbHdoaXAuY2xhc3NOYW1lID0gYGtwaS12YWwgJHtidyA8PSAxLjggPyAndmFsLWdvb2QnIDogYncgPD0gMy4yID8gJ3ZhbC13YXJuJyA6ICd2YWwtYmFkJ31gO1xuXG4gICAgdGhpcy5lbEJhbm5lci50ZXh0Q29udGVudCA9IHNpbS5sYXRlc3RFdmVudFRleHQ7XG4gICAgdGhpcy5lbEJhbm5lci5jbGFzc0xpc3QucmVtb3ZlKCdiYW5uZXItd2FybicsICdiYW5uZXItYWxlcnQnKTtcbiAgICBpZiAoc2ltLmxhdGVzdEV2ZW50U2V2ZXJpdHkgPT09ICd3YXJuJykgdGhpcy5lbEJhbm5lci5jbGFzc0xpc3QuYWRkKCdiYW5uZXItd2FybicpO1xuICAgIGlmIChzaW0ubGF0ZXN0RXZlbnRTZXZlcml0eSA9PT0gJ2FsZXJ0JykgdGhpcy5lbEJhbm5lci5jbGFzc0xpc3QuYWRkKCdiYW5uZXItYWxlcnQnKTtcblxuICAgIHRoaXMuY2hhcnQucmVuZGVyKHNpbS5oaXN0b3J5KTtcbiAgfVxuXG4gIHB1YmxpYyBzaG93U3VtbWFyeShyZXN1bHQ6IFJ1blJlc3VsdCk6IHZvaWQge1xuICAgIGNvbnN0IHRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktdGl0bGUnKSE7XG4gICAgY29uc3QgZ3JhZGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtbWFyeS1ncmFkZScpITtcbiAgICBjb25zdCBkZXNjID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktZGVzYycpITtcbiAgICBjb25zdCBjb3N0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bS1jb3N0JykhO1xuICAgIGNvbnN0IHNhdmluZ3MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLXNhdmluZ3MnKSE7XG4gICAgY29uc3QgZnVsZmlsbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tZnVsZmlsbCcpITtcbiAgICBjb25zdCBidyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tYnVsbHdoaXAnKSE7XG5cbiAgICB0aXRsZS50ZXh0Q29udGVudCA9IHJlc3VsdC5wYXNzZWQgPyAnU3VwcGx5IENoYWluIFN0YWJpbGl6ZWQhJyA6ICdCdWxsd2hpcCBPdmVyd2hlbG1lZCBOZXR3b3JrJztcbiAgICBncmFkZS50ZXh0Q29udGVudCA9IHJlc3VsdC5ncmFkZTtcbiAgICBncmFkZS5jbGFzc05hbWUgPSBgZ3JhZGUtYmFkZ2Uke3Jlc3VsdC5wYXNzZWQgPyAnJyA6ICcgZmFpbCd9YDtcbiAgICBkZXNjLnRleHRDb250ZW50ID0gcmVzdWx0LnN1bW1hcnlUZXh0O1xuXG4gICAgY29zdC50ZXh0Q29udGVudCA9IGAkJHtyZXN1bHQudG90YWxDb3N0LnRvTG9jYWxlU3RyaW5nKCl9YDtcbiAgICBjb3N0LmNsYXNzTmFtZSA9IGBiaWcgJHtyZXN1bHQudG90YWxDb3N0IDw9IHJlc3VsdC50YXJnZXRDb3N0ID8gJ3ZhbC1nb29kJyA6ICd2YWwtYmFkJ31gO1xuICAgIHNhdmluZ3MudGV4dENvbnRlbnQgPVxuICAgICAgcmVzdWx0LnNhdmluZ3NQY3QgPj0gMFxuICAgICAgICA/IGAtJHtyZXN1bHQuc2F2aW5nc1BjdH0lIHZzICQke3Jlc3VsdC5iYXNlbGluZUNvc3QudG9Mb2NhbGVTdHJpbmcoKX0gYmFzZWBcbiAgICAgICAgOiBgKyR7TWF0aC5hYnMocmVzdWx0LnNhdmluZ3NQY3QpfSUgdnMgYmFzZWxpbmVgO1xuXG4gICAgZnVsZmlsbC50ZXh0Q29udGVudCA9IGAke3Jlc3VsdC5mdWxmaWxsbWVudFJhdGUudG9GaXhlZCgxKX0lYDtcbiAgICBmdWxmaWxsLmNsYXNzTmFtZSA9IGBiaWcgJHtyZXN1bHQuZnVsZmlsbG1lbnRSYXRlID49IDk1ID8gJ3ZhbC1nb29kJyA6ICd2YWwtYmFkJ31gO1xuXG4gICAgYncudGV4dENvbnRlbnQgPSBgJHtyZXN1bHQuYnVsbHdoaXBJbmRleC50b0ZpeGVkKDEpfXhgO1xuICAgIGJ3LmNsYXNzTmFtZSA9IGBiaWcgJHtyZXN1bHQuYnVsbHdoaXBJbmRleCA8PSAxLjggPyAndmFsLWdvb2QnIDogcmVzdWx0LmJ1bGx3aGlwSW5kZXggPD0gMy4yID8gJ3ZhbC13YXJuJyA6ICd2YWwtYmFkJ31gO1xuXG4gICAgdGhpcy5lbFN1bW1hcnlNb2RhbC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHB1YmxpYyBoaWRlU3VtbWFyeSgpOiB2b2lkIHtcbiAgICB0aGlzLmVsU3VtbWFyeU1vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQSxhQUFPLFVBQVUsV0FBVztBQUFBO0FBQUE7OztBQ0E1QjtBQUFBO0FBQUE7QUFFQSxVQUFJLE1BQU0sT0FBTyxVQUFVO0FBQTNCLFVBQ0ksU0FBUztBQVNiLGVBQVMsU0FBUztBQUFBLE1BQUM7QUFTbkIsVUFBSSxPQUFPLFFBQVE7QUFDakIsZUFBTyxZQUFZLHVCQUFPLE9BQU8sSUFBSTtBQU1yQyxZQUFJLENBQUMsSUFBSSxPQUFPLEVBQUUsVUFBVyxVQUFTO0FBQUEsTUFDeEM7QUFXQSxlQUFTLEdBQUcsSUFBSSxTQUFTLE1BQU07QUFDN0IsYUFBSyxLQUFLO0FBQ1YsYUFBSyxVQUFVO0FBQ2YsYUFBSyxPQUFPLFFBQVE7QUFBQSxNQUN0QjtBQWFBLGVBQVMsWUFBWSxTQUFTLE9BQU8sSUFBSSxTQUFTLE1BQU07QUFDdEQsWUFBSSxPQUFPLE9BQU8sWUFBWTtBQUM1QixnQkFBTSxJQUFJLFVBQVUsaUNBQWlDO0FBQUEsUUFDdkQ7QUFFQSxZQUFJLFdBQVcsSUFBSSxHQUFHLElBQUksV0FBVyxTQUFTLElBQUksR0FDOUMsTUFBTSxTQUFTLFNBQVMsUUFBUTtBQUVwQyxZQUFJLENBQUMsUUFBUSxRQUFRLEdBQUcsRUFBRyxTQUFRLFFBQVEsR0FBRyxJQUFJLFVBQVUsUUFBUTtBQUFBLGlCQUMzRCxDQUFDLFFBQVEsUUFBUSxHQUFHLEVBQUUsR0FBSSxTQUFRLFFBQVEsR0FBRyxFQUFFLEtBQUssUUFBUTtBQUFBLFlBQ2hFLFNBQVEsUUFBUSxHQUFHLElBQUksQ0FBQyxRQUFRLFFBQVEsR0FBRyxHQUFHLFFBQVE7QUFFM0QsZUFBTztBQUFBLE1BQ1Q7QUFTQSxlQUFTLFdBQVcsU0FBUyxLQUFLO0FBQ2hDLFlBQUksRUFBRSxRQUFRLGlCQUFpQixFQUFHLFNBQVEsVUFBVSxJQUFJLE9BQU87QUFBQSxZQUMxRCxRQUFPLFFBQVEsUUFBUSxHQUFHO0FBQUEsTUFDakM7QUFTQSxlQUFTQSxnQkFBZTtBQUN0QixhQUFLLFVBQVUsSUFBSSxPQUFPO0FBQzFCLGFBQUssZUFBZTtBQUFBLE1BQ3RCO0FBU0EsTUFBQUEsY0FBYSxVQUFVLGFBQWEsU0FBUyxhQUFhO0FBQ3hELFlBQUksUUFBUSxDQUFDLEdBQ1QsUUFDQTtBQUVKLFlBQUksS0FBSyxpQkFBaUIsRUFBRyxRQUFPO0FBRXBDLGFBQUssUUFBUyxTQUFTLEtBQUssU0FBVTtBQUNwQyxjQUFJLElBQUksS0FBSyxRQUFRLElBQUksRUFBRyxPQUFNLEtBQUssU0FBUyxLQUFLLE1BQU0sQ0FBQyxJQUFJLElBQUk7QUFBQSxRQUN0RTtBQUVBLFlBQUksT0FBTyx1QkFBdUI7QUFDaEMsaUJBQU8sTUFBTSxPQUFPLE9BQU8sc0JBQXNCLE1BQU0sQ0FBQztBQUFBLFFBQzFEO0FBRUEsZUFBTztBQUFBLE1BQ1Q7QUFTQSxNQUFBQSxjQUFhLFVBQVUsWUFBWSxTQUFTLFVBQVUsT0FBTztBQUMzRCxZQUFJLE1BQU0sU0FBUyxTQUFTLFFBQVEsT0FDaEMsV0FBVyxLQUFLLFFBQVEsR0FBRztBQUUvQixZQUFJLENBQUMsU0FBVSxRQUFPLENBQUM7QUFDdkIsWUFBSSxTQUFTLEdBQUksUUFBTyxDQUFDLFNBQVMsRUFBRTtBQUVwQyxpQkFBUyxJQUFJLEdBQUcsSUFBSSxTQUFTLFFBQVEsS0FBSyxJQUFJLE1BQU0sQ0FBQyxHQUFHLElBQUksR0FBRyxLQUFLO0FBQ2xFLGFBQUcsQ0FBQyxJQUFJLFNBQVMsQ0FBQyxFQUFFO0FBQUEsUUFDdEI7QUFFQSxlQUFPO0FBQUEsTUFDVDtBQVNBLE1BQUFBLGNBQWEsVUFBVSxnQkFBZ0IsU0FBUyxjQUFjLE9BQU87QUFDbkUsWUFBSSxNQUFNLFNBQVMsU0FBUyxRQUFRLE9BQ2hDLFlBQVksS0FBSyxRQUFRLEdBQUc7QUFFaEMsWUFBSSxDQUFDLFVBQVcsUUFBTztBQUN2QixZQUFJLFVBQVUsR0FBSSxRQUFPO0FBQ3pCLGVBQU8sVUFBVTtBQUFBLE1BQ25CO0FBU0EsTUFBQUEsY0FBYSxVQUFVLE9BQU8sU0FBUyxLQUFLLE9BQU8sSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJO0FBQ3JFLFlBQUksTUFBTSxTQUFTLFNBQVMsUUFBUTtBQUVwQyxZQUFJLENBQUMsS0FBSyxRQUFRLEdBQUcsRUFBRyxRQUFPO0FBRS9CLFlBQUksWUFBWSxLQUFLLFFBQVEsR0FBRyxHQUM1QixNQUFNLFVBQVUsUUFDaEIsTUFDQTtBQUVKLFlBQUksVUFBVSxJQUFJO0FBQ2hCLGNBQUksVUFBVSxLQUFNLE1BQUssZUFBZSxPQUFPLFVBQVUsSUFBSSxRQUFXLElBQUk7QUFFNUUsa0JBQVEsS0FBSztBQUFBLFlBQ1gsS0FBSztBQUFHLHFCQUFPLFVBQVUsR0FBRyxLQUFLLFVBQVUsT0FBTyxHQUFHO0FBQUEsWUFDckQsS0FBSztBQUFHLHFCQUFPLFVBQVUsR0FBRyxLQUFLLFVBQVUsU0FBUyxFQUFFLEdBQUc7QUFBQSxZQUN6RCxLQUFLO0FBQUcscUJBQU8sVUFBVSxHQUFHLEtBQUssVUFBVSxTQUFTLElBQUksRUFBRSxHQUFHO0FBQUEsWUFDN0QsS0FBSztBQUFHLHFCQUFPLFVBQVUsR0FBRyxLQUFLLFVBQVUsU0FBUyxJQUFJLElBQUksRUFBRSxHQUFHO0FBQUEsWUFDakUsS0FBSztBQUFHLHFCQUFPLFVBQVUsR0FBRyxLQUFLLFVBQVUsU0FBUyxJQUFJLElBQUksSUFBSSxFQUFFLEdBQUc7QUFBQSxZQUNyRSxLQUFLO0FBQUcscUJBQU8sVUFBVSxHQUFHLEtBQUssVUFBVSxTQUFTLElBQUksSUFBSSxJQUFJLElBQUksRUFBRSxHQUFHO0FBQUEsVUFDM0U7QUFFQSxlQUFLLElBQUksR0FBRyxPQUFPLElBQUksTUFBTSxNQUFLLENBQUMsR0FBRyxJQUFJLEtBQUssS0FBSztBQUNsRCxpQkFBSyxJQUFJLENBQUMsSUFBSSxVQUFVLENBQUM7QUFBQSxVQUMzQjtBQUVBLG9CQUFVLEdBQUcsTUFBTSxVQUFVLFNBQVMsSUFBSTtBQUFBLFFBQzVDLE9BQU87QUFDTCxjQUFJLFNBQVMsVUFBVSxRQUNuQjtBQUVKLGVBQUssSUFBSSxHQUFHLElBQUksUUFBUSxLQUFLO0FBQzNCLGdCQUFJLFVBQVUsQ0FBQyxFQUFFLEtBQU0sTUFBSyxlQUFlLE9BQU8sVUFBVSxDQUFDLEVBQUUsSUFBSSxRQUFXLElBQUk7QUFFbEYsb0JBQVEsS0FBSztBQUFBLGNBQ1gsS0FBSztBQUFHLDBCQUFVLENBQUMsRUFBRSxHQUFHLEtBQUssVUFBVSxDQUFDLEVBQUUsT0FBTztBQUFHO0FBQUEsY0FDcEQsS0FBSztBQUFHLDBCQUFVLENBQUMsRUFBRSxHQUFHLEtBQUssVUFBVSxDQUFDLEVBQUUsU0FBUyxFQUFFO0FBQUc7QUFBQSxjQUN4RCxLQUFLO0FBQUcsMEJBQVUsQ0FBQyxFQUFFLEdBQUcsS0FBSyxVQUFVLENBQUMsRUFBRSxTQUFTLElBQUksRUFBRTtBQUFHO0FBQUEsY0FDNUQsS0FBSztBQUFHLDBCQUFVLENBQUMsRUFBRSxHQUFHLEtBQUssVUFBVSxDQUFDLEVBQUUsU0FBUyxJQUFJLElBQUksRUFBRTtBQUFHO0FBQUEsY0FDaEU7QUFDRSxvQkFBSSxDQUFDLEtBQU0sTUFBSyxJQUFJLEdBQUcsT0FBTyxJQUFJLE1BQU0sTUFBSyxDQUFDLEdBQUcsSUFBSSxLQUFLLEtBQUs7QUFDN0QsdUJBQUssSUFBSSxDQUFDLElBQUksVUFBVSxDQUFDO0FBQUEsZ0JBQzNCO0FBRUEsMEJBQVUsQ0FBQyxFQUFFLEdBQUcsTUFBTSxVQUFVLENBQUMsRUFBRSxTQUFTLElBQUk7QUFBQSxZQUNwRDtBQUFBLFVBQ0Y7QUFBQSxRQUNGO0FBRUEsZUFBTztBQUFBLE1BQ1Q7QUFXQSxNQUFBQSxjQUFhLFVBQVUsS0FBSyxTQUFTLEdBQUcsT0FBTyxJQUFJLFNBQVM7QUFDMUQsZUFBTyxZQUFZLE1BQU0sT0FBTyxJQUFJLFNBQVMsS0FBSztBQUFBLE1BQ3BEO0FBV0EsTUFBQUEsY0FBYSxVQUFVLE9BQU8sU0FBUyxLQUFLLE9BQU8sSUFBSSxTQUFTO0FBQzlELGVBQU8sWUFBWSxNQUFNLE9BQU8sSUFBSSxTQUFTLElBQUk7QUFBQSxNQUNuRDtBQVlBLE1BQUFBLGNBQWEsVUFBVSxpQkFBaUIsU0FBUyxlQUFlLE9BQU8sSUFBSSxTQUFTLE1BQU07QUFDeEYsWUFBSSxNQUFNLFNBQVMsU0FBUyxRQUFRO0FBRXBDLFlBQUksQ0FBQyxLQUFLLFFBQVEsR0FBRyxFQUFHLFFBQU87QUFDL0IsWUFBSSxDQUFDLElBQUk7QUFDUCxxQkFBVyxNQUFNLEdBQUc7QUFDcEIsaUJBQU87QUFBQSxRQUNUO0FBRUEsWUFBSSxZQUFZLEtBQUssUUFBUSxHQUFHO0FBRWhDLFlBQUksVUFBVSxJQUFJO0FBQ2hCLGNBQ0UsVUFBVSxPQUFPLE9BQ2hCLENBQUMsUUFBUSxVQUFVLFVBQ25CLENBQUMsV0FBVyxVQUFVLFlBQVksVUFDbkM7QUFDQSx1QkFBVyxNQUFNLEdBQUc7QUFBQSxVQUN0QjtBQUFBLFFBQ0YsT0FBTztBQUNMLG1CQUFTLElBQUksR0FBRyxTQUFTLENBQUMsR0FBRyxTQUFTLFVBQVUsUUFBUSxJQUFJLFFBQVEsS0FBSztBQUN2RSxnQkFDRSxVQUFVLENBQUMsRUFBRSxPQUFPLE1BQ25CLFFBQVEsQ0FBQyxVQUFVLENBQUMsRUFBRSxRQUN0QixXQUFXLFVBQVUsQ0FBQyxFQUFFLFlBQVksU0FDckM7QUFDQSxxQkFBTyxLQUFLLFVBQVUsQ0FBQyxDQUFDO0FBQUEsWUFDMUI7QUFBQSxVQUNGO0FBS0EsY0FBSSxPQUFPLE9BQVEsTUFBSyxRQUFRLEdBQUcsSUFBSSxPQUFPLFdBQVcsSUFBSSxPQUFPLENBQUMsSUFBSTtBQUFBLGNBQ3BFLFlBQVcsTUFBTSxHQUFHO0FBQUEsUUFDM0I7QUFFQSxlQUFPO0FBQUEsTUFDVDtBQVNBLE1BQUFBLGNBQWEsVUFBVSxxQkFBcUIsU0FBUyxtQkFBbUIsT0FBTztBQUM3RSxZQUFJO0FBRUosWUFBSSxPQUFPO0FBQ1QsZ0JBQU0sU0FBUyxTQUFTLFFBQVE7QUFDaEMsY0FBSSxLQUFLLFFBQVEsR0FBRyxFQUFHLFlBQVcsTUFBTSxHQUFHO0FBQUEsUUFDN0MsT0FBTztBQUNMLGVBQUssVUFBVSxJQUFJLE9BQU87QUFDMUIsZUFBSyxlQUFlO0FBQUEsUUFDdEI7QUFFQSxlQUFPO0FBQUEsTUFDVDtBQUtBLE1BQUFBLGNBQWEsVUFBVSxNQUFNQSxjQUFhLFVBQVU7QUFDcEQsTUFBQUEsY0FBYSxVQUFVLGNBQWNBLGNBQWEsVUFBVTtBQUs1RCxNQUFBQSxjQUFhLFdBQVc7QUFLeEIsTUFBQUEsY0FBYSxlQUFlQTtBQUs1QixVQUFJLGdCQUFnQixPQUFPLFFBQVE7QUFDakMsZUFBTyxVQUFVQTtBQUFBLE1BQ25CO0FBQUE7QUFBQTs7O0FDL1VBLE1BQUFDLGlCQUFtQjs7O0FDNERuQixNQUFNLDBCQUEwQjtBQUdoQyxNQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxXQUFTLGdCQUE4QztBQUNyRCxXQUFRLFdBQStDO0FBQUEsRUFDekQ7QUFFQSxXQUFTLGdCQUNQLFNBQ0EsSUFDWTtBQUNaLFFBQUksaUJBQWlCLElBQUksT0FBTyxHQUFHO0FBQ2pDLGFBQU8sUUFBUSxPQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLElBQzNEO0FBQ0EsV0FBTyxJQUFJLFFBQVcsQ0FBQyxTQUFTLFdBQVc7QUFDekMsVUFBSSxVQUFVO0FBQ2QsWUFBTSxRQUFRLFdBQVcsTUFBTTtBQUM3QixZQUFJLFFBQVM7QUFDYixrQkFBVTtBQUNWLHlCQUFpQixJQUFJLE9BQU87QUFDNUIsZ0JBQVE7QUFBQSxVQUNOO0FBQUEsUUFDRjtBQUNBLGVBQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsTUFDNUMsR0FBRyx1QkFBdUI7QUFFMUIsY0FBUSxRQUFRLEVBQ2IsS0FBSyxFQUFFLEVBQ1A7QUFBQSxRQUNDLENBQUMsVUFBVTtBQUNULHVCQUFhLEtBQUs7QUFDbEIsY0FBSSxDQUFDLFNBQVM7QUFDWixzQkFBVTtBQUNWLG9CQUFRLEtBQUs7QUFBQSxVQUNmO0FBQUEsUUFDRjtBQUFBLFFBQ0EsQ0FBQyxRQUFRO0FBQ1AsdUJBQWEsS0FBSztBQUNsQixjQUFJLENBQUMsU0FBUztBQUNaLHNCQUFVO0FBQ1YsbUJBQU8sR0FBRztBQUFBLFVBQ1o7QUFBQSxRQUNGO0FBQUEsTUFDRjtBQUFBLElBQ0osQ0FBQztBQUFBLEVBQ0g7QUFFQSxXQUFTLGlCQUFvQixLQUFhLGNBQW9CO0FBQzVELFFBQUk7QUFDRixZQUFNLE1BQU0sV0FBVyxjQUFjLFFBQVEsR0FBRztBQUNoRCxVQUFJLFFBQVEsUUFBUSxRQUFRLE9BQVcsUUFBTztBQUM5QyxhQUFPLEtBQUssTUFBTSxHQUFHO0FBQUEsSUFDdkIsUUFBUTtBQUNOLGFBQU87QUFBQSxJQUNUO0FBQUEsRUFDRjtBQUVBLFdBQVMsa0JBQWtCLEtBQWEsT0FBc0I7QUFDNUQsUUFBSTtBQUNGLFVBQUksVUFBVSxRQUFXO0FBQ3ZCLG1CQUFXLGNBQWMsV0FBVyxHQUFHO0FBQ3ZDO0FBQUEsTUFDRjtBQUNBLFlBQU0sYUFBYSxLQUFLLFVBQVUsS0FBSztBQUN2QyxVQUFJLGVBQWUsUUFBVztBQUM1QixtQkFBVyxjQUFjLFFBQVEsS0FBSyxVQUFVO0FBQUEsTUFDbEQ7QUFBQSxJQUNGLFFBQVE7QUFBQSxJQUVSO0FBQUEsRUFDRjtBQU1BLGlCQUFzQixVQUFhLEtBQWEsY0FBNkI7QUFDM0UsVUFBTSxVQUFVLGNBQWMsR0FBRztBQUNqQyxRQUFJLFNBQVMsS0FBSztBQUNoQixVQUFJO0FBQ0YsY0FBTSxRQUFRLE1BQU07QUFBQSxVQUFnQjtBQUFBLFVBQVMsTUFDM0MsUUFBUSxJQUFPLEtBQUssWUFBWTtBQUFBLFFBQ2xDO0FBQ0EsZUFBTyxVQUFVLFFBQVEsVUFBVSxTQUFZLGVBQWU7QUFBQSxNQUNoRSxRQUFRO0FBQUEsTUFFUjtBQUFBLElBQ0Y7QUFDQSxXQUFPLGlCQUFpQixLQUFLLFlBQVk7QUFBQSxFQUMzQztBQU1BLGlCQUFzQixVQUFhLEtBQWEsT0FBc0I7QUFDcEUsVUFBTSxVQUFVLGNBQWMsR0FBRztBQUNqQyxRQUFJLFNBQVMsS0FBSztBQUNoQixVQUFJO0FBQ0YsZUFBTyxNQUFNLGdCQUFnQixTQUFTLE1BQU0sUUFBUSxJQUFJLEtBQUssS0FBSyxDQUFDO0FBQUEsTUFDckUsUUFBUTtBQUFBLE1BRVI7QUFBQSxJQUNGO0FBQ0Esc0JBQWtCLEtBQUssS0FBSztBQUM1QixXQUFPO0FBQUEsRUFDVDs7O0FDeEZBLFdBQVMsUUFBUSxHQUFtQjtBQUNsQyxXQUFPLE9BQU8sU0FBUyxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFJLEdBQUcsQ0FBQyxDQUFDLElBQUk7QUFBQSxFQUM1RDtBQUVBLGlCQUFlLGNBQWMsS0FBc0M7QUFDakUsVUFBTSxNQUFNLE1BQU0sVUFBMEIsS0FBSyxJQUFJO0FBQ3JELFdBQU8sT0FBTyxRQUFRLFlBQVksTUFBTTtBQUFBLEVBQzFDO0FBRUEsV0FBUyxlQUFlLEtBQWEsT0FBc0I7QUFDekQsU0FBSyxVQUFVLEtBQUssS0FBSztBQUFBLEVBQzNCO0FBR08sV0FBUyxZQUFZLFVBQXdCLENBQUMsR0FBaUI7QUFDcEUsUUFBSSxZQUFZLFFBQVEsUUFBUSxhQUFhLEdBQUc7QUFDaEQsUUFBSSxZQUFZLFFBQVEsUUFBUSxhQUFhLEdBQUc7QUFDaEQsUUFBSSxRQUFRLFFBQVEsUUFBUSxTQUFTLEtBQUs7QUFDMUMsVUFBTSxpQkFBaUIsUUFBUTtBQUMvQixVQUFNLHFCQUFxQixLQUFLLElBQUksR0FBRyxRQUFRLHNCQUFzQixFQUFFO0FBQ3ZFLFVBQU0sTUFBTSxRQUFRLFFBQVEsTUFBTSxZQUFZLElBQUk7QUFFbEQsUUFBSSxNQUEyQjtBQUMvQixRQUFJLGFBQThCO0FBQ2xDLFFBQUksVUFBMkI7QUFDL0IsUUFBSSxVQUEyQjtBQUMvQixRQUFJLFdBQVc7QUFDZixRQUFJLG9CQUFvQjtBQUV4QixVQUFNLFdBQVcsb0JBQUksSUFBeUI7QUFDOUMsVUFBTSxVQUFVLG9CQUFJLElBQXlCO0FBQzdDLFVBQU0sZUFBZSxvQkFBSSxJQUEyQjtBQUNwRCxVQUFNLGlCQUFpQixvQkFBSSxJQUFZO0FBQ3ZDLFVBQU0saUJBQWlCLG9CQUFJLElBQXlDO0FBQ3BFLFVBQU0sWUFBWSxvQkFBSSxJQUFvQjtBQUUxQyxRQUFJLGFBSU87QUFDWCxRQUFJLGFBQXlEO0FBQzdELFFBQUksZ0JBQStCO0FBQ25DLFFBQUksZ0JBQWdCO0FBRXBCLFFBQUksZ0JBQWdCO0FBQ2xCLFdBQUssY0FBYyxjQUFjLEVBQUUsS0FBSyxDQUFDLFVBQVU7QUFDakQsWUFBSSxDQUFDLFlBQVksQ0FBQyxxQkFBcUIsVUFBVSxNQUFNO0FBQ3JELGtCQUFRO0FBQ1Isb0JBQVU7QUFBQSxRQUNaO0FBQUEsTUFDRixDQUFDO0FBQUEsSUFDSDtBQUVBLGFBQVMsWUFBa0I7QUFDekIsVUFBSSxXQUFZLFlBQVcsS0FBSyxRQUFRLFFBQVEsSUFBSTtBQUNwRCxVQUFJLFFBQVMsU0FBUSxLQUFLLFFBQVE7QUFDbEMsVUFBSSxRQUFTLFNBQVEsS0FBSyxRQUFRO0FBQUEsSUFDcEM7QUFFQSxhQUFTLGdCQUFxQztBQUM1QyxVQUFJLFNBQVUsUUFBTztBQUNyQixVQUFJLElBQUssUUFBTztBQUNoQixZQUFNLE9BQ0osUUFBUSxrQkFDUCxNQUFNO0FBQ0wsY0FBTSxXQUNKLFdBQVcsZ0JBQ1YsV0FDRTtBQUNMLFlBQUksQ0FBQyxTQUFVLE9BQU0sSUFBSSxNQUFNLDBCQUEwQjtBQUN6RCxlQUFPLElBQUksU0FBUztBQUFBLE1BQ3RCO0FBQ0YsVUFBSTtBQUNGLGNBQU0sS0FBSztBQUNYLHFCQUFhLElBQUksV0FBVztBQUM1QixrQkFBVSxJQUFJLFdBQVc7QUFDekIsa0JBQVUsSUFBSSxXQUFXO0FBQ3pCLGdCQUFRLFFBQVEsVUFBVTtBQUMxQixnQkFBUSxRQUFRLFVBQVU7QUFDMUIsbUJBQVcsUUFBUSxJQUFJLFdBQVc7QUFDbEMsa0JBQVU7QUFDVixlQUFPO0FBQUEsTUFDVCxRQUFRO0FBQ04sY0FBTTtBQUNOLGVBQU87QUFBQSxNQUNUO0FBQUEsSUFDRjtBQUVBLG1CQUFlLFdBQVcsS0FBZ0Q7QUFDeEUsVUFBSTtBQUVGLGNBQU0sTUFBTSxNQUFNLE1BQU0sT0FBTyxHQUFHLENBQUM7QUFDbkMsWUFBSSxDQUFDLElBQUksR0FBSSxRQUFPO0FBQ3BCLGVBQU8sTUFBTSxJQUFJLFlBQVk7QUFBQSxNQUMvQixRQUFRO0FBQ04sZUFBTztBQUFBLE1BQ1Q7QUFBQSxJQUNGO0FBRUEsbUJBQWUsY0FBYyxVQUErQztBQUMxRSxVQUFJLFNBQVUsUUFBTztBQUNyQixZQUFNLFNBQVMsUUFBUSxJQUFJLFFBQVE7QUFDbkMsVUFBSSxPQUFRLFFBQU87QUFDbkIsWUFBTSxXQUFXLGVBQWUsSUFBSSxRQUFRO0FBQzVDLFVBQUksU0FBVSxRQUFPO0FBRXJCLFlBQU0sUUFBUSxZQUFZO0FBQ3hCLFlBQUk7QUFDRixnQkFBTSxjQUFjLGFBQWEsSUFBSSxRQUFRO0FBQzdDLGNBQUksYUFBYTtBQUNmLGtCQUFNO0FBQ04sZ0JBQUksU0FBVSxRQUFPO0FBQ3JCLGtCQUFNLFlBQVksUUFBUSxJQUFJLFFBQVE7QUFDdEMsZ0JBQUksVUFBVyxRQUFPO0FBQUEsVUFDeEI7QUFDQSxnQkFBTSxXQUFXLGNBQWM7QUFDL0IsY0FBSSxDQUFDLFNBQVUsUUFBTztBQUN0QixjQUFJLFFBQVEsU0FBUyxJQUFJLFFBQVE7QUFDakMsY0FBSSxDQUFDLE9BQU87QUFDVixnQkFBSSxlQUFlLElBQUksUUFBUSxFQUFHLFFBQU87QUFDekMsa0JBQU0sVUFBVSxNQUFNLFdBQVcsUUFBUTtBQUN6QyxnQkFBSSxDQUFDLFdBQVcsU0FBVSxRQUFPO0FBQ2pDLG9CQUFRO0FBQUEsVUFDVjtBQUVBLGdCQUFNLE1BQU0sTUFBTSxTQUFTLGdCQUFnQixNQUFNLE1BQU0sQ0FBQyxDQUFDO0FBQ3pELGNBQUksU0FBVSxRQUFPO0FBQ3JCLG1CQUFTLE9BQU8sUUFBUTtBQUN4QixrQkFBUSxJQUFJLFVBQVUsR0FBRztBQUN6QixpQkFBTztBQUFBLFFBQ1QsUUFBUTtBQUNOLG1CQUFTLE9BQU8sUUFBUTtBQUN4QixpQkFBTztBQUFBLFFBQ1QsVUFBRTtBQUNBLHlCQUFlLE9BQU8sUUFBUTtBQUFBLFFBQ2hDO0FBQUEsTUFDRixHQUFHO0FBQ0gscUJBQWUsSUFBSSxVQUFVLElBQUk7QUFDakMsYUFBTztBQUFBLElBQ1Q7QUFFQSxhQUFTLFFBQVEsU0FBUyxHQUFTO0FBQ2pDO0FBQ0EsbUJBQWE7QUFDYixzQkFBZ0I7QUFDaEIsVUFBSSxDQUFDLFdBQVk7QUFDakIsWUFBTSxTQUFTO0FBQ2YsbUJBQWE7QUFDYixVQUFJO0FBQ0YsWUFBSSxTQUFTLEtBQUssT0FBTyxPQUFPLEtBQUssS0FBSyx5QkFBeUI7QUFDakUsZ0JBQU0sSUFBSSxJQUFJO0FBQ2QsaUJBQU8sS0FBSyxLQUFLLHdCQUF3QixDQUFDO0FBQzFDLGlCQUFPLEtBQUssS0FBSyxpQkFBaUIsT0FBTyxLQUFLLEtBQUssT0FBTyxDQUFDO0FBQzNELGlCQUFPLEtBQUssS0FBSyx3QkFBd0IsR0FBRyxJQUFJLFNBQVMsR0FBSTtBQUM3RCxpQkFBTyxPQUFPLEtBQUssSUFBSSxTQUFTLEdBQUk7QUFBQSxRQUN0QyxPQUFPO0FBQ0wsaUJBQU8sT0FBTyxLQUFLO0FBQUEsUUFDckI7QUFBQSxNQUNGLFFBQVE7QUFBQSxNQUVSO0FBQUEsSUFDRjtBQUVBLGFBQVMsWUFBWSxLQUFhLE1BQXNCLEtBQW1CO0FBQ3pFLHNCQUFnQjtBQUNoQixXQUFLLGNBQWMsR0FBRyxFQUFFLEtBQUssQ0FBQyxXQUFXO0FBQ3ZDLFlBQUksUUFBUSxpQkFBaUIsa0JBQWtCLEtBQUs7QUFDbEQsMEJBQWdCO0FBQUEsUUFDbEI7QUFDQSxZQUFJLFlBQVksUUFBUSxpQkFBaUIsQ0FBQyxVQUFVLENBQUMsT0FBTyxDQUFDLFNBQVM7QUFDcEU7QUFBQSxRQUNGO0FBQ0EsWUFBSSxJQUFJLFVBQVUsYUFBYTtBQUM3Qix1QkFBYSxFQUFDLEtBQUssS0FBSTtBQUN2QjtBQUFBLFFBQ0Y7QUFDQSxjQUFNLFNBQVMsSUFBSSxtQkFBbUI7QUFDdEMsY0FBTSxPQUFPLElBQUksV0FBVztBQUM1QixjQUFNLFlBQVksUUFBUSxLQUFLLFVBQVUsQ0FBQztBQUMxQyxlQUFPLFNBQVM7QUFDaEIsZUFBTyxPQUFPLEtBQUssUUFBUTtBQUMzQixlQUFPLFFBQVEsSUFBSTtBQUNuQixhQUFLLFFBQVEsT0FBTztBQUNwQixjQUFNLFNBQVMsS0FBSyxJQUFJLEdBQUcsS0FBSyxVQUFVLENBQUM7QUFDM0MsWUFBSSxTQUFTLEtBQUssS0FBSyxLQUFLLHlCQUF5QjtBQUNuRCxnQkFBTSxJQUFJLElBQUk7QUFDZCxlQUFLLEtBQUssaUJBQWlCLEdBQUcsQ0FBQztBQUMvQixlQUFLLEtBQUssd0JBQXdCLFdBQVcsSUFBSSxTQUFTLEdBQUk7QUFBQSxRQUNoRSxPQUFPO0FBQ0wsZUFBSyxLQUFLLFFBQVE7QUFBQSxRQUNwQjtBQUNBLGVBQU8sVUFBVSxNQUFNO0FBQ3JCLGNBQUksWUFBWSxXQUFXLFFBQVE7QUFDakMseUJBQWE7QUFBQSxVQUNmO0FBQUEsUUFDRjtBQUNBLGVBQU8sTUFBTTtBQUNiLHFCQUFhLEVBQUMsS0FBSyxRQUFRLEtBQUk7QUFBQSxNQUNqQyxDQUFDO0FBQUEsSUFDSDtBQUVBLGFBQVMsUUFBUSxVQUFrQixPQUF1QixDQUFDLEdBQVM7QUFDbEUsVUFBSSxTQUFVO0FBQ2QsVUFBSSxZQUFZLFFBQVEsWUFBWSxrQkFBa0IsU0FBVTtBQUNoRSxjQUFRLEtBQUssVUFBVSxDQUFDO0FBQ3hCLFlBQU0sTUFBTSxFQUFFO0FBQ2QsWUFBTSxXQUFXLGNBQWM7QUFDL0IsVUFBSSxDQUFDLFlBQVksU0FBUyxVQUFVLGFBQWE7QUFDL0MscUJBQWEsRUFBQyxLQUFLLFVBQVUsS0FBSTtBQUNqQztBQUFBLE1BQ0Y7QUFDQSxrQkFBWSxVQUFVLE1BQU0sR0FBRztBQUFBLElBQ2pDO0FBRUEsbUJBQWUsU0FBd0I7QUFDckMsVUFBSSxTQUFVO0FBQ2QsWUFBTSxXQUFXLGNBQWM7QUFDL0IsVUFBSSxDQUFDLFNBQVU7QUFDZixVQUFJLFNBQVMsVUFBVSxhQUFhO0FBQ2xDLFlBQUk7QUFDRixnQkFBTSxTQUFTLE9BQU87QUFBQSxRQUN4QixRQUFRO0FBQ047QUFBQSxRQUNGO0FBQUEsTUFDRjtBQUNBLFVBQUksU0FBUyxVQUFVLFdBQVc7QUFDaEMsY0FBTSxNQUFNO0FBQ1osWUFBSSxjQUFjLENBQUMsVUFBVTtBQUMzQixnQkFBTSxFQUFDLEtBQUssS0FBSSxJQUFJO0FBQ3BCLHVCQUFhO0FBQ2Isc0JBQVksS0FBSyxNQUFNLGFBQWE7QUFBQSxRQUN0QztBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBRUEsVUFBTSxRQUFRLElBQUksZ0JBQWdCO0FBQ2xDLFVBQU0sTUFBTyxXQUFpQztBQUM5QyxRQUFJLEtBQUssa0JBQWtCO0FBQ3pCLFlBQU0sWUFBWSxNQUFNO0FBQ3RCLGFBQUssT0FBTztBQUFBLE1BQ2Q7QUFDQSxVQUFJLGlCQUFpQixlQUFlLFdBQVcsRUFBQyxRQUFRLE1BQU0sT0FBTSxDQUFDO0FBQ3JFLFVBQUksaUJBQWlCLFdBQVcsV0FBVyxFQUFDLFFBQVEsTUFBTSxPQUFNLENBQUM7QUFBQSxJQUNuRTtBQUVBLFdBQU87QUFBQSxNQUNMLElBQUksVUFBVTtBQUNaLGVBQU87QUFBQSxNQUNUO0FBQUEsTUFDQSxJQUFJLFVBQVU7QUFDWixlQUFPO0FBQUEsTUFDVDtBQUFBLE1BQ0EsSUFBSSxVQUFVO0FBQ1osZUFBTztBQUFBLE1BQ1Q7QUFBQSxNQUNBO0FBQUEsTUFDQSxNQUFNLEtBQUssUUFBUTtBQUNqQixZQUFJLFNBQVUsUUFBTyxFQUFDLFFBQVEsQ0FBQyxHQUFHLFFBQVEsT0FBTyxLQUFLLE1BQU0sRUFBQztBQUM3RCxjQUFNLFNBQW1CLENBQUM7QUFDMUIsY0FBTSxTQUFtQixDQUFDO0FBQzFCLGNBQU0sUUFBUTtBQUFBLFVBQ1osT0FBTyxRQUFRLE1BQU0sRUFBRSxJQUFJLENBQUMsQ0FBQyxLQUFLLEdBQUcsTUFBTTtBQUN6QywyQkFBZSxJQUFJLEdBQUc7QUFDdEIsa0JBQU0sUUFBUSxZQUFZO0FBQ3hCLG9CQUFNLFFBQVEsTUFBTSxXQUFXLEdBQUc7QUFDbEMsa0JBQUksQ0FBQyxTQUFTLFVBQVU7QUFDdEIsdUJBQU8sS0FBSyxHQUFHO0FBQ2Y7QUFBQSxjQUNGO0FBQ0Esa0JBQUksS0FBSztBQUNQLG9CQUFJO0FBQ0Ysd0JBQU0sTUFBTSxNQUFNLElBQUksZ0JBQWdCLE1BQU0sTUFBTSxDQUFDLENBQUM7QUFDcEQsc0JBQUksVUFBVTtBQUNaLDJCQUFPLEtBQUssR0FBRztBQUNmO0FBQUEsa0JBQ0Y7QUFDQSwwQkFBUSxJQUFJLEtBQUssR0FBRztBQUNwQix5QkFBTyxLQUFLLEdBQUc7QUFDZjtBQUFBLGdCQUNGLFFBQVE7QUFDTix5QkFBTyxLQUFLLEdBQUc7QUFDZjtBQUFBLGdCQUNGO0FBQUEsY0FDRjtBQUNBLHVCQUFTLElBQUksS0FBSyxLQUFLO0FBQ3ZCLHFCQUFPLEtBQUssR0FBRztBQUFBLFlBQ2pCLEdBQUc7QUFDSCxrQkFBTSxVQUFVLEtBQUssUUFBUSxNQUFNO0FBQ2pDLGtCQUFJLGFBQWEsSUFBSSxHQUFHLE1BQU0sU0FBUztBQUNyQyw2QkFBYSxPQUFPLEdBQUc7QUFBQSxjQUN6QjtBQUFBLFlBQ0YsQ0FBQztBQUNELHlCQUFhLElBQUksS0FBSyxPQUFPO0FBQzdCLG1CQUFPO0FBQUEsVUFDVCxDQUFDO0FBQUEsUUFDSDtBQUNBLGVBQU8sRUFBQyxRQUFRLE9BQU07QUFBQSxNQUN4QjtBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsTUFDQSxRQUFRLFVBQVUsT0FBTyxDQUFDLEdBQUc7QUFDM0IsWUFBSSxZQUFZLE1BQU87QUFDdkIsY0FBTSxXQUFXLGNBQWM7QUFDL0IsWUFBSSxDQUFDLFlBQVksU0FBUyxVQUFVLGVBQWUsQ0FBQyxRQUFTO0FBQzdELGNBQU0sU0FBUyxLQUFLLFlBQVk7QUFDaEMsY0FBTSxJQUFJLElBQUk7QUFDZCxjQUFNLE9BQU8sVUFBVSxJQUFJLFFBQVE7QUFDbkMsWUFBSSxTQUFTLEtBQUssU0FBUyxVQUFhLElBQUksT0FBTyxPQUFRO0FBQzNELGtCQUFVLElBQUksVUFBVSxDQUFDO0FBRXpCLGFBQUssY0FBYyxRQUFRLEVBQUUsS0FBSyxDQUFDLFdBQVc7QUFDNUMsY0FBSSxZQUFZLFNBQVMsQ0FBQyxVQUFVLENBQUMsT0FBTyxDQUFDLFFBQVM7QUFDdEQsZ0JBQU0sU0FBUyxJQUFJLG1CQUFtQjtBQUN0QyxnQkFBTSxPQUFPLElBQUksV0FBVztBQUM1QixpQkFBTyxTQUFTO0FBQ2hCLGdCQUFNLFdBQVcsS0FBSyxRQUFRO0FBQzlCLGdCQUFNLFNBQVMsS0FBSyxVQUFVO0FBQzlCLGNBQUksT0FBTyxjQUFjO0FBQ3ZCLG1CQUFPLGFBQWEsUUFDbEIsU0FBUyxJQUNMLEtBQUssSUFBSSxNQUFNLFlBQVksS0FBSyxPQUFPLElBQUksSUFBSSxLQUFLLE1BQU0sSUFDMUQ7QUFBQSxVQUNSO0FBQ0EsZUFBSyxLQUFLLFFBQVEsUUFBUSxLQUFLLFVBQVUsQ0FBQztBQUMxQyxpQkFBTyxRQUFRLElBQUk7QUFDbkIsZUFBSyxRQUFRLE9BQU87QUFDcEIsaUJBQU8sTUFBTTtBQUFBLFFBQ2YsQ0FBQztBQUFBLE1BQ0g7QUFBQSxNQUNBLFNBQVMsTUFBTTtBQUNiLDRCQUFvQjtBQUNwQixnQkFBUSxRQUFRLElBQUk7QUFDcEIsa0JBQVU7QUFDVixZQUFJLGVBQWdCLGdCQUFlLGdCQUFnQixLQUFLO0FBQUEsTUFDMUQ7QUFBQSxNQUNBLGFBQWE7QUFDWCw0QkFBb0I7QUFDcEIsZ0JBQVEsQ0FBQztBQUNULGtCQUFVO0FBQ1YsWUFBSSxlQUFnQixnQkFBZSxnQkFBZ0IsS0FBSztBQUN4RCxlQUFPO0FBQUEsTUFDVDtBQUFBLE1BQ0EsU0FBUyxNQUFNO0FBQUEsTUFDZixhQUFhLFFBQVE7QUFDbkIsb0JBQVksUUFBUSxNQUFNO0FBQzFCLGtCQUFVO0FBQUEsTUFDWjtBQUFBLE1BQ0EsYUFBYSxRQUFRO0FBQ25CLG9CQUFZLFFBQVEsTUFBTTtBQUMxQixrQkFBVTtBQUFBLE1BQ1o7QUFBQSxNQUNBLFVBQVU7QUFDUixtQkFBVztBQUNYLGdCQUFRO0FBQ1IsY0FBTSxNQUFNO0FBQ1osY0FBTSxVQUFVO0FBQ2hCLGNBQU07QUFDTixxQkFBYTtBQUNiLGtCQUFVO0FBQ1Ysa0JBQVU7QUFDVixhQUFLLFNBQVMsUUFBUSxFQUFFLE1BQU0sTUFBTTtBQUFBLFFBQUMsQ0FBQztBQUFBLE1BQ3hDO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7OztBQzViQSxzQkFBbUI7OztBQ2FaLE1BQU0sY0FBYztBQUNwQixNQUFNLHFCQUFxQjtBQUUzQixNQUFNLGVBQXNDO0FBQUEsSUFDakQ7QUFBQSxNQUNFLElBQUk7QUFBQSxNQUNKLE1BQU07QUFBQSxNQUNOLFdBQVc7QUFBQSxNQUNYLE9BQU87QUFBQSxNQUNQLFVBQVU7QUFBQSxNQUNWLFdBQVc7QUFBQSxNQUNYLFVBQVU7QUFBQSxNQUNWLG9CQUFvQjtBQUFBLE1BQ3BCLHFCQUFxQjtBQUFBLE1BQ3JCLG9CQUFvQjtBQUFBLElBQ3RCO0FBQUEsSUFDQTtBQUFBLE1BQ0UsSUFBSTtBQUFBLE1BQ0osTUFBTTtBQUFBLE1BQ04sV0FBVztBQUFBLE1BQ1gsT0FBTztBQUFBLE1BQ1AsVUFBVTtBQUFBLE1BQ1YsV0FBVztBQUFBLE1BQ1gsVUFBVTtBQUFBLE1BQ1Ysb0JBQW9CO0FBQUEsTUFDcEIscUJBQXFCO0FBQUEsTUFDckIsb0JBQW9CO0FBQUEsSUFDdEI7QUFBQSxJQUNBO0FBQUEsTUFDRSxJQUFJO0FBQUEsTUFDSixNQUFNO0FBQUEsTUFDTixXQUFXO0FBQUEsTUFDWCxPQUFPO0FBQUEsTUFDUCxVQUFVO0FBQUEsTUFDVixXQUFXO0FBQUEsTUFDWCxVQUFVO0FBQUEsTUFDVixvQkFBb0I7QUFBQSxNQUNwQixxQkFBcUI7QUFBQSxNQUNyQixvQkFBb0I7QUFBQSxJQUN0QjtBQUFBLElBQ0E7QUFBQSxNQUNFLElBQUk7QUFBQSxNQUNKLE1BQU07QUFBQSxNQUNOLFdBQVc7QUFBQSxNQUNYLE9BQU87QUFBQSxNQUNQLFVBQVU7QUFBQSxNQUNWLFdBQVc7QUFBQSxNQUNYLFVBQVU7QUFBQSxNQUNWLG9CQUFvQjtBQUFBLE1BQ3BCLHFCQUFxQjtBQUFBLE1BQ3JCLG9CQUFvQjtBQUFBLElBQ3RCO0FBQUEsRUFDRjtBQUVPLFdBQVMsd0JBQXFDO0FBQ25ELFVBQU0sY0FBYyxPQUFtQixFQUFFLGNBQWMsS0FBSyxhQUFhLEdBQUc7QUFDNUUsV0FBTztBQUFBLE1BQ0wsWUFBWTtBQUFBLE1BQ1osVUFBVTtBQUFBLE1BQ1YsV0FBVztBQUFBLE1BQ1gsT0FBTyxDQUFDLFlBQVksR0FBRyxZQUFZLEdBQUcsWUFBWSxHQUFHLFlBQVksQ0FBQztBQUFBLElBQ3BFO0FBQUEsRUFDRjtBQVVPLFdBQVMsbUJBQW1CLE1BS2pDO0FBQ0EsUUFBSSxRQUFRLEdBQUc7QUFDYixhQUFPO0FBQUEsUUFDTCxRQUFRO0FBQUEsUUFDUixRQUFRO0FBQUEsUUFDUixXQUNFLFNBQVMsSUFDTCw4RUFDQSxRQUFRLElBQUk7QUFBQSxRQUNsQixlQUFlO0FBQUEsTUFDakI7QUFBQSxJQUNGO0FBQ0EsUUFBSSxTQUFTLEdBQUc7QUFDZCxhQUFPO0FBQUEsUUFDTCxRQUFRO0FBQUEsUUFDUixRQUFRO0FBQUEsUUFDUixXQUFXO0FBQUEsUUFDWCxlQUFlO0FBQUEsTUFDakI7QUFBQSxJQUNGO0FBQ0EsUUFBSSxRQUFRLEdBQUc7QUFDYixhQUFPO0FBQUEsUUFDTCxRQUFRO0FBQUEsUUFDUixRQUFRO0FBQUEsUUFDUixXQUFXLFFBQVEsSUFBSTtBQUFBLFFBQ3ZCLGVBQWU7QUFBQSxNQUNqQjtBQUFBLElBQ0Y7QUFDQSxRQUFJLFNBQVMsSUFBSTtBQUNmLGFBQU87QUFBQSxRQUNMLFFBQVE7QUFBQSxRQUNSLFFBQVE7QUFBQSxRQUNSLFdBQVc7QUFBQSxRQUNYLGVBQWU7QUFBQSxNQUNqQjtBQUFBLElBQ0Y7QUFDQSxRQUFJLFNBQVMsSUFBSTtBQUNmLGFBQU87QUFBQSxRQUNMLFFBQVE7QUFBQSxRQUNSLFFBQVE7QUFBQSxRQUNSLFdBQVc7QUFBQSxRQUNYLGVBQWU7QUFBQSxNQUNqQjtBQUFBLElBQ0Y7QUFDQSxRQUFJLFNBQVMsSUFBSTtBQUNmLGFBQU87QUFBQSxRQUNMLFFBQVE7QUFBQSxRQUNSLFFBQVE7QUFBQSxRQUNSLFdBQVc7QUFBQSxRQUNYLGVBQWU7QUFBQSxNQUNqQjtBQUFBLElBQ0Y7QUFDQSxRQUFJLFFBQVEsSUFBSTtBQUNkLGFBQU87QUFBQSxRQUNMLFFBQVE7QUFBQSxRQUNSLFFBQVE7QUFBQSxRQUNSLFdBQ0UsU0FBUyxLQUNMLHlGQUNBO0FBQUEsUUFDTixlQUFlLFNBQVMsS0FBSyxTQUFTO0FBQUEsTUFDeEM7QUFBQSxJQUNGO0FBQ0EsUUFBSSxRQUFRLE1BQU0sUUFBUSxJQUFJO0FBQzVCLGFBQU87QUFBQSxRQUNMLFFBQVE7QUFBQSxRQUNSLFFBQVE7QUFBQSxRQUNSLFdBQVcsUUFBUSxJQUFJO0FBQUEsUUFDdkIsZUFBZTtBQUFBLE1BQ2pCO0FBQUEsSUFDRjtBQUNBLFFBQUksU0FBUyxJQUFJO0FBQ2YsYUFBTztBQUFBLFFBQ0wsUUFBUTtBQUFBLFFBQ1IsUUFBUTtBQUFBLFFBQ1IsV0FBVztBQUFBLFFBQ1gsZUFBZTtBQUFBLE1BQ2pCO0FBQUEsSUFDRjtBQUNBLFFBQUksUUFBUSxJQUFJO0FBQ2QsYUFBTztBQUFBLFFBQ0wsUUFBUTtBQUFBLFFBQ1IsUUFBUTtBQUFBLFFBQ1IsV0FBVyxRQUFRLElBQUk7QUFBQSxRQUN2QixlQUFlO0FBQUEsTUFDakI7QUFBQSxJQUNGO0FBQ0EsUUFBSSxTQUFTLElBQUk7QUFDZixhQUFPO0FBQUEsUUFDTCxRQUFRO0FBQUEsUUFDUixRQUFRO0FBQUEsUUFDUixXQUFXO0FBQUEsUUFDWCxlQUFlO0FBQUEsTUFDakI7QUFBQSxJQUNGO0FBQ0EsUUFBSSxTQUFTLElBQUk7QUFDZixhQUFPO0FBQUEsUUFDTCxRQUFRO0FBQUEsUUFDUixRQUFRO0FBQUEsUUFDUixXQUFXO0FBQUEsUUFDWCxlQUFlO0FBQUEsTUFDakI7QUFBQSxJQUNGO0FBQ0EsUUFBSSxTQUFTLElBQUk7QUFDZixhQUFPO0FBQUEsUUFDTCxRQUFRO0FBQUEsUUFDUixRQUFRO0FBQUEsUUFDUixXQUFXO0FBQUEsUUFDWCxlQUFlO0FBQUEsTUFDakI7QUFBQSxJQUNGO0FBQ0EsV0FBTztBQUFBLE1BQ0wsUUFBUTtBQUFBLE1BQ1IsUUFBUTtBQUFBLE1BQ1IsV0FDRSxTQUFTLGNBQ0wscUVBQ0EsUUFBUSxJQUFJO0FBQUEsTUFDbEIsZUFBZTtBQUFBLElBQ2pCO0FBQUEsRUFDRjtBQUVPLE1BQU0saUJBQU4sTUFBTSxnQkFBZTtBQUFBLElBQ25CLE9BQU87QUFBQSxJQUNQO0FBQUEsSUFDQTtBQUFBLElBQ0EsVUFBMEIsQ0FBQztBQUFBLElBQzNCLFlBQVk7QUFBQSxJQUNaLHNCQUFzQjtBQUFBLElBQ3RCLHlCQUF5QjtBQUFBLElBQ3pCLHdCQUFrQyxDQUFDLEtBQUssS0FBSyxLQUFLLEdBQUc7QUFBQSxJQUNyRCxrQkFBa0I7QUFBQSxJQUNsQixzQkFBaUQ7QUFBQSxJQUNqRCxnQkFBK0I7QUFBQSxJQUMvQjtBQUFBLElBRVAsWUFBWSxVQUF3QixlQUFlLE9BQU87QUFDeEQsV0FBSyxXQUFXLFdBQVcsZ0JBQWdCLFFBQVEsSUFBSSxzQkFBc0I7QUFDN0UsV0FBSyxRQUFRLEtBQUssbUJBQW1CO0FBQ3JDLFdBQUssV0FBVyxlQUNaLEVBQUUsV0FBVyxNQUFPLGlCQUFpQixJQUFJLGVBQWUsR0FBSyxZQUFZLE1BQU0sSUFDL0UsZ0JBQWUsZ0JBQWdCO0FBQ25DLFdBQUssc0JBQXNCO0FBQUEsSUFDN0I7QUFBQSxJQUVRLHFCQUFtRTtBQUN6RSxZQUFNLFdBQVcsQ0FBQyxRQUEyQjtBQUFBLFFBQzNDO0FBQUEsUUFDQSxXQUFXO0FBQUEsUUFDWCxTQUFTO0FBQUEsUUFDVCxVQUFVLENBQUMsS0FBSyxHQUFHO0FBQUEsUUFDbkIsZ0JBQWdCLENBQUMsR0FBRztBQUFBLFFBQ3BCLGVBQWUsQ0FBQyxLQUFLLEtBQUssS0FBSyxHQUFHO0FBQUEsUUFDbEMsVUFBVTtBQUFBLFFBQ1Ysb0JBQW9CO0FBQUEsUUFDcEIsYUFBYTtBQUFBLFFBQ2IsaUJBQWlCO0FBQUEsUUFDakIsbUJBQW1CO0FBQUEsUUFDbkIsb0JBQW9CO0FBQUEsUUFDcEIsT0FBTztBQUFBLE1BQ1Q7QUFDQSxhQUFPLENBQUMsU0FBUyxDQUFDLEdBQUcsU0FBUyxDQUFDLEdBQUcsU0FBUyxDQUFDLEdBQUcsU0FBUyxDQUFDLENBQUM7QUFBQSxJQUM1RDtBQUFBLElBRVEsd0JBQThCO0FBQ3BDLFdBQUssVUFBVTtBQUFBLFFBQ2I7QUFBQSxVQUNFLE1BQU07QUFBQSxVQUNOLGdCQUFnQjtBQUFBLFVBQ2hCLGdCQUFnQjtBQUFBLFVBQ2hCLFFBQVEsQ0FBQyxLQUFLLEtBQUssS0FBSyxHQUFHO0FBQUEsVUFDM0IsYUFBYSxDQUFDLElBQUksSUFBSSxJQUFJLEVBQUU7QUFBQSxVQUM1QixVQUFVLENBQUMsR0FBRyxHQUFHLEdBQUcsQ0FBQztBQUFBLFVBQ3JCLFdBQVcsQ0FBQyxLQUFLLEtBQUssS0FBSyxHQUFHO0FBQUEsVUFDOUIscUJBQXFCO0FBQUEsVUFDckIsaUJBQWlCO0FBQUEsVUFDakIsZUFBZTtBQUFBLFVBQ2YsV0FBVyxLQUFLO0FBQUEsVUFDaEIsZUFBZTtBQUFBLFFBQ2pCO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFBQSxJQUVPLE1BQU0sbUJBQW1CLE9BQWE7QUFDM0MsVUFBSSxDQUFDLGtCQUFrQjtBQUNyQixhQUFLLFdBQVcsc0JBQXNCO0FBQUEsTUFDeEM7QUFDQSxXQUFLLE9BQU87QUFDWixXQUFLLFFBQVEsS0FBSyxtQkFBbUI7QUFDckMsV0FBSyxZQUFZO0FBQ2pCLFdBQUssc0JBQXNCO0FBQzNCLFdBQUsseUJBQXlCO0FBQzlCLFdBQUssd0JBQXdCLENBQUMsS0FBSyxLQUFLLEtBQUssR0FBRztBQUNoRCxXQUFLLGtCQUFrQjtBQUN2QixXQUFLLHNCQUFzQjtBQUMzQixXQUFLLGdCQUFnQjtBQUNyQixXQUFLLHNCQUFzQjtBQUFBLElBQzdCO0FBQUEsSUFFTyxhQUFzQjtBQUMzQixhQUFPLEtBQUssUUFBUTtBQUFBLElBQ3RCO0FBQUEsSUFFTyxxQkFBNkI7QUFDbEMsVUFBSSxLQUFLLHVCQUF1QixFQUFHLFFBQU87QUFDMUMsYUFBTyxLQUFLLElBQUksS0FBTSxLQUFLLHlCQUF5QixLQUFLLHNCQUF1QixHQUFHO0FBQUEsSUFDckY7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLElBTU8sbUJBQTJCO0FBQ2hDLFVBQUksS0FBSyxRQUFRLFVBQVUsRUFBRyxRQUFPO0FBQ3JDLFlBQU0sT0FBTyxLQUFLLFFBQVEsTUFBTSxDQUFDLEVBQUUsSUFBSSxDQUFDLE1BQU0sRUFBRSxjQUFjO0FBQzlELFlBQU0sTUFBTSxLQUFLLFFBQVEsTUFBTSxDQUFDLEVBQUUsSUFBSSxDQUFDLE1BQU0sRUFBRSxPQUFPLENBQUMsQ0FBQztBQUN4RCxZQUFNLFVBQVUsT0FBTyxJQUFJO0FBQzNCLFlBQU0sU0FBUyxPQUFPLEdBQUc7QUFDekIsVUFBSSxVQUFVLEtBQUs7QUFDakIsZUFBTyxLQUFLLElBQUksR0FBSyxLQUFLLE9BQU8sSUFBSSxTQUFTLE1BQU0sRUFBRSxJQUFJLEVBQUU7QUFBQSxNQUM5RDtBQUNBLGFBQU8sS0FBSyxJQUFJLEtBQUssS0FBSyxJQUFJLElBQU0sS0FBSyxNQUFPLFNBQVMsVUFBVyxFQUFFLElBQUksRUFBRSxDQUFDO0FBQUEsSUFDL0U7QUFBQSxJQUVPLFdBQXlCO0FBQzlCLFVBQUksS0FBSyxRQUFRLGFBQWE7QUFDNUIsZUFBTyxLQUFLLFFBQVEsS0FBSyxRQUFRLFNBQVMsQ0FBQztBQUFBLE1BQzdDO0FBRUEsV0FBSyxRQUFRO0FBQ2IsWUFBTSxRQUFRLG1CQUFtQixLQUFLLElBQUk7QUFDMUMsWUFBTSxpQkFBaUIsTUFBTTtBQUM3QixXQUFLLGdCQUFnQixNQUFNO0FBQzNCLFdBQUssa0JBQWtCLE1BQU07QUFDN0IsV0FBSyxzQkFBc0IsTUFBTTtBQUNqQyxXQUFLLHNCQUFzQixLQUFLLGNBQWM7QUFHOUMsZUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFDMUIsY0FBTSxPQUFPLEtBQUssTUFBTSxDQUFDO0FBQ3pCLGNBQU0sV0FBVyxLQUFLLFNBQVMsTUFBTSxLQUFLO0FBQzFDLGFBQUssYUFBYTtBQUFBLE1BQ3BCO0FBR0EsWUFBTSxZQUE4QyxDQUFDLEdBQUcsR0FBRyxHQUFHLENBQUM7QUFDL0QsWUFBTSxlQUFpRCxDQUFDLGdCQUFnQixHQUFHLEdBQUcsQ0FBQztBQUUvRSxlQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUMxQixjQUFNLE9BQU8sS0FBSyxNQUFNLENBQUM7QUFDekIsY0FBTSxTQUFTLEtBQUssU0FBUyxNQUFNLENBQUM7QUFFcEMsWUFBSSxXQUFXO0FBQ2YsWUFBSSxJQUFJLEdBQUc7QUFDVCxnQkFBTSxrQkFBa0IsS0FBSyxNQUFNLElBQUksQ0FBQyxFQUFFO0FBQzFDLGNBQUksS0FBSyxTQUFTLFlBQVk7QUFDNUIsdUJBQVc7QUFBQSxVQUNiLE9BQU87QUFDTCxpQkFBSyxlQUFlLEtBQUssZUFBZTtBQUN4Qyx1QkFBVyxLQUFLLGVBQWUsTUFBTSxLQUFLO0FBQUEsVUFDNUM7QUFBQSxRQUNGO0FBRUEscUJBQWEsQ0FBQyxJQUFJO0FBQ2xCLGFBQUsscUJBQXFCO0FBRTFCLGNBQU0sa0JBQWtCLFdBQVcsS0FBSztBQUV4QyxZQUFJLGVBQWUsS0FBSztBQUN4QixjQUFNLGFBQWEsS0FBSyxZQUFZLG1CQUFtQixLQUFLLGtCQUFrQjtBQUM5RSxZQUFJLGNBQWMsS0FBSyxTQUFTLGNBQWMsV0FBVztBQUN2RCxnQkFBTSxlQUFlLEtBQUssTUFBTSxPQUFPLGNBQWMsSUFBSTtBQUN6RCx5QkFBZSxLQUFLLElBQUksR0FBRyxLQUFLLFlBQVksWUFBWTtBQUFBLFFBQzFELFdBQVcsY0FBYyxLQUFLLFNBQVMsY0FBYyxjQUFjO0FBQ2pFLHlCQUNFLEtBQUssWUFBWSxrQkFDYixLQUFLLE1BQU0sS0FBSyxZQUFZLElBQUksSUFDaEMsS0FBSztBQUFBLFFBQ2I7QUFFQSxjQUFNLFVBQVUsS0FBSyxJQUFJLGlCQUFpQixZQUFZO0FBQ3RELGFBQUssYUFBYTtBQUNsQixhQUFLLFVBQVUsS0FBSyxJQUFJLEdBQUcsa0JBQWtCLE9BQU87QUFDcEQsYUFBSyxjQUFjO0FBQ25CLGtCQUFVLENBQUMsSUFBSTtBQUVmLFlBQUksTUFBTSxHQUFHO0FBQ1gsZUFBSyx1QkFBdUI7QUFDNUIsZUFBSywwQkFBMEIsS0FBSyxJQUFJLGdCQUFnQixPQUFPO0FBQUEsUUFDakUsT0FBTztBQUNMLGVBQUssTUFBTSxJQUFJLENBQUMsRUFBRSxTQUFTLEtBQUssT0FBTztBQUFBLFFBQ3pDO0FBQUEsTUFDRjtBQUdBLGVBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQzFCLGNBQU0sT0FBTyxLQUFLLE1BQU0sQ0FBQztBQUN6QixjQUFNLE1BQU0sYUFBYSxDQUFDO0FBQzFCLGNBQU0sU0FBUyxLQUFLLFNBQVMsTUFBTSxDQUFDO0FBRXBDLGNBQU0sc0JBQXNCLEtBQUssU0FBUyxhQUFhLGlCQUFpQixhQUFhLENBQUM7QUFDdEYsYUFBSyxjQUFjLEtBQUssbUJBQW1CO0FBQzNDLGNBQU0sTUFBTSxLQUFLLFNBQVM7QUFDMUIsY0FBTSxRQUFRLEtBQUssY0FBYyxNQUFNLENBQUMsR0FBRztBQUMzQyxjQUFNLGNBQWMsTUFBTSxPQUFPLENBQUMsR0FBRyxNQUFNLElBQUksR0FBRyxDQUFDLElBQUksTUFBTTtBQUM3RCxhQUFLLFdBQVcsS0FBSyxNQUFNLGNBQWMsRUFBRSxJQUFJO0FBSS9DLGNBQU0sVUFBVSxLQUFLLFNBQVMsT0FBTyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsQ0FBQztBQUN2RCxjQUFNLGdCQUFnQixNQUFNLElBQUksSUFBSSxXQUFXLElBQUksSUFBSTtBQUN2RCxjQUFNLFlBQVksZ0JBQWdCO0FBQ2xDLGNBQU0sYUFBYSxPQUFPLGVBQWUsT0FBTztBQUNoRCxjQUFNLFlBQVksY0FBYyxnQkFBZ0IsT0FBTyxjQUFjLEtBQUs7QUFFMUUsWUFBSTtBQUNKLFlBQUksS0FBSyxTQUFTLFlBQVk7QUFDNUIsZ0JBQU0sZUFBZSxLQUFLLFlBQVksVUFBVSxLQUFLO0FBQ3JELGdCQUFNLE1BQU0sWUFBWTtBQUN4QixnQkFBTSxpQkFBaUIsT0FBTyxJQUFJLE9BQU8sUUFBUSxJQUFJLE9BQU87QUFDNUQscUJBQVcsS0FBSyxNQUFNLGNBQWMsTUFBTSxjQUFjO0FBQUEsUUFDMUQsT0FBTztBQUdMLGdCQUFNLG1CQUFtQixhQUFhLFVBQVUsYUFBYTtBQUM3RCxnQkFBTSxlQUFlLEtBQUssWUFBWSxtQkFBbUIsS0FBSyxVQUFVO0FBQ3hFLGdCQUFNLE1BQU0sWUFBWTtBQUN4QixnQkFBTSxlQUFlLFFBQVEsSUFBSSxPQUFPLFFBQVEsSUFBSSxPQUFPLFFBQVEsSUFBSSxPQUFPO0FBQzlFLGNBQUksYUFBYTtBQUNqQixjQUFJLEtBQUssVUFBVSxHQUFHO0FBQ3BCLGdCQUFJLEtBQUssU0FBUyxjQUFjLGNBQWM7QUFDNUMsMkJBQWEsS0FBSyxNQUFNLEtBQUssVUFBVSxPQUFPLEVBQUU7QUFBQSxZQUNsRCxXQUFXLEtBQUssU0FBUyxjQUFjLGNBQWM7QUFDbkQsMkJBQWEsS0FBSyxNQUFNLEtBQUssVUFBVSxJQUFJO0FBQUEsWUFDN0MsT0FBTztBQUNMLDJCQUFhLEtBQUssTUFBTSxLQUFLLFVBQVUsSUFBSTtBQUFBLFlBQzdDO0FBQUEsVUFDRjtBQUNBLHFCQUFXLEtBQUssTUFBTSxjQUFjLE1BQU0sZUFBZSxVQUFVO0FBQUEsUUFDckU7QUFFQSxtQkFBVyxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksS0FBSyxRQUFRLENBQUM7QUFDOUMsYUFBSyxrQkFBa0I7QUFBQSxNQUN6QjtBQUdBLFlBQU0sVUFBVSxLQUFLLE1BQU0sQ0FBQztBQUM1QixZQUFNLG9CQUNKLEtBQUssa0JBQWtCLE9BQ25CLEtBQUssSUFBSSxRQUFRLGlCQUFpQixLQUFLLGFBQWEsSUFDcEQsUUFBUTtBQUNkLGNBQVEsU0FBUyxLQUFLLGlCQUFpQjtBQUd2QyxVQUFJLFdBQVc7QUFDZixlQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUMxQixjQUFNLE9BQU8sS0FBSyxNQUFNLENBQUM7QUFDekIsY0FBTSxNQUFNLGFBQWEsQ0FBQztBQUMxQixjQUFNLFNBQVMsS0FBSyxTQUFTLE1BQU0sQ0FBQztBQUNwQyxhQUFLLG9CQUFvQixLQUFLLE1BQU0sS0FBSyxZQUFZLElBQUksa0JBQWtCO0FBQzNFLGFBQUsscUJBQXFCLEtBQUssTUFBTSxLQUFLLFVBQVUsSUFBSSxtQkFBbUI7QUFDM0Usb0JBQVksS0FBSyxvQkFBb0IsS0FBSztBQUUxQyxZQUFJLEtBQUssVUFBVSxLQUFLLEtBQUssYUFBYSxHQUFHO0FBQzNDLGVBQUssUUFBUTtBQUFBLFFBQ2YsV0FBVyxLQUFLLFlBQVksT0FBTyxjQUFjLElBQUksb0JBQW9CO0FBQ3ZFLGVBQUssUUFBUTtBQUFBLFFBQ2YsT0FBTztBQUNMLGVBQUssUUFBUTtBQUFBLFFBQ2Y7QUFBQSxNQUNGO0FBRUEsV0FBSyxhQUFhO0FBRWxCLFlBQU0sV0FBeUI7QUFBQSxRQUM3QixNQUFNLEtBQUs7QUFBQSxRQUNYO0FBQUEsUUFDQSxnQkFBZ0IsS0FBSztBQUFBLFFBQ3JCLFFBQVE7QUFBQSxVQUNOLEtBQUssTUFBTSxDQUFDLEVBQUU7QUFBQSxVQUNkLEtBQUssTUFBTSxDQUFDLEVBQUU7QUFBQSxVQUNkLEtBQUssTUFBTSxDQUFDLEVBQUU7QUFBQSxVQUNkLEtBQUssTUFBTSxDQUFDLEVBQUU7QUFBQSxRQUNoQjtBQUFBLFFBQ0EsYUFBYTtBQUFBLFVBQ1gsS0FBSyxNQUFNLENBQUMsRUFBRTtBQUFBLFVBQ2QsS0FBSyxNQUFNLENBQUMsRUFBRTtBQUFBLFVBQ2QsS0FBSyxNQUFNLENBQUMsRUFBRTtBQUFBLFVBQ2QsS0FBSyxNQUFNLENBQUMsRUFBRTtBQUFBLFFBQ2hCO0FBQUEsUUFDQSxVQUFVO0FBQUEsVUFDUixLQUFLLE1BQU0sQ0FBQyxFQUFFO0FBQUEsVUFDZCxLQUFLLE1BQU0sQ0FBQyxFQUFFO0FBQUEsVUFDZCxLQUFLLE1BQU0sQ0FBQyxFQUFFO0FBQUEsVUFDZCxLQUFLLE1BQU0sQ0FBQyxFQUFFO0FBQUEsUUFDaEI7QUFBQSxRQUNBO0FBQUEsUUFDQSxxQkFBcUIsS0FBSztBQUFBLFFBQzFCLGlCQUFpQixLQUFLLE1BQU0sS0FBSyxtQkFBbUIsSUFBSSxFQUFFLElBQUk7QUFBQSxRQUM5RCxlQUFlLEtBQUssaUJBQWlCO0FBQUEsUUFDckMsV0FBVyxLQUFLO0FBQUEsUUFDaEIsZUFBZSxLQUFLO0FBQUEsTUFDdEI7QUFFQSxXQUFLLFFBQVEsS0FBSyxRQUFRO0FBQzFCLGFBQU87QUFBQSxJQUNUO0FBQUEsSUFFTyxjQUF5QjtBQUM5QixZQUFNLGtCQUFrQixLQUFLLE1BQU0sS0FBSyxtQkFBbUIsSUFBSSxFQUFFLElBQUk7QUFDckUsWUFBTSxnQkFBZ0IsS0FBSyxpQkFBaUI7QUFDNUMsWUFBTSxhQUFhLEtBQUssU0FBUztBQUNqQyxZQUFNLGVBQWUsS0FBSyxTQUFTO0FBQ25DLFlBQU0sYUFBYSxLQUFLLE9BQVEsZUFBZSxLQUFLLGFBQWEsS0FBSyxJQUFJLEdBQUcsWUFBWSxJQUFLLEdBQUc7QUFFakcsWUFBTSxTQUFTLG1CQUFtQixzQkFBc0IsS0FBSyxhQUFhO0FBQzFFLFVBQUksUUFBNEI7QUFDaEMsVUFBSSxRQUFRO0FBQ1YsWUFBSSxtQkFBbUIsUUFBUSxLQUFLLGFBQWEsYUFBYSxRQUFRLGlCQUFpQixLQUFLO0FBQzFGLGtCQUFRO0FBQUEsUUFDVixXQUFXLG1CQUFtQixNQUFNLEtBQUssYUFBYSxhQUFhLE1BQU07QUFDdkUsa0JBQVE7QUFBQSxRQUNWLFdBQVcsbUJBQW1CLE1BQU07QUFDbEMsa0JBQVE7QUFBQSxRQUNWLE9BQU87QUFDTCxrQkFBUTtBQUFBLFFBQ1Y7QUFBQSxNQUNGLFdBQVcsbUJBQW1CLE1BQU0sS0FBSyxhQUFhLGVBQWUsS0FBSztBQUN4RSxnQkFBUTtBQUFBLE1BQ1Y7QUFFQSxVQUFJO0FBQ0osVUFBSSxRQUFRO0FBQ1Ysc0JBQWMsMENBQTBDLFdBQVcsZUFBZSxDQUFDLHdDQUF3QyxlQUFlLDBCQUEwQixLQUFLLElBQUksR0FBRyxVQUFVLENBQUM7QUFBQSxNQUM3TCxXQUFXLGtCQUFrQixvQkFBb0I7QUFDL0Msc0JBQWMsdUJBQXVCLGVBQWUsZ0JBQWdCLGtCQUFrQjtBQUFBLE1BQ3hGLE9BQU87QUFDTCxzQkFBYywyQkFBMkIsZUFBZSx3QkFBd0IsS0FBSyxVQUFVLGVBQWUsQ0FBQyxtQkFBbUIsV0FBVyxlQUFlLENBQUM7QUFBQSxNQUMvSjtBQUVBLGFBQU87QUFBQSxRQUNMO0FBQUEsUUFDQTtBQUFBLFFBQ0EsV0FBVyxLQUFLO0FBQUEsUUFDaEI7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQUEsSUFFQSxPQUFjLGtCQUFtQztBQUMvQyxZQUFNLE1BQU0sSUFBSSxnQkFBZSxzQkFBc0IsR0FBRyxJQUFJO0FBQzVELGVBQVMsSUFBSSxHQUFHLElBQUksYUFBYSxLQUFLO0FBQ3BDLFlBQUksU0FBUztBQUFBLE1BQ2Y7QUFDQSxZQUFNLFlBQVksSUFBSTtBQUV0QixZQUFNLGFBQWEsS0FBSyxNQUFPLFlBQVksT0FBUSxHQUFHLElBQUk7QUFDMUQsYUFBTztBQUFBLFFBQ0w7QUFBQSxRQUNBLGlCQUFpQixLQUFLLE1BQU0sSUFBSSxtQkFBbUIsSUFBSSxFQUFFLElBQUk7QUFBQSxRQUM3RCxlQUFlLElBQUksaUJBQWlCO0FBQUEsUUFDcEMsWUFBWSxLQUFLLElBQUksTUFBTSxVQUFVO0FBQUEsTUFDdkM7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUVBLFdBQVMsT0FBTyxRQUEwQjtBQUN4QyxRQUFJLE9BQU8sVUFBVSxFQUFHLFFBQU87QUFDL0IsVUFBTSxPQUFPLE9BQU8sT0FBTyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsQ0FBQyxJQUFJLE9BQU87QUFDeEQsVUFBTSxXQUFXLE9BQU8sT0FBTyxDQUFDLEtBQUssTUFBTSxPQUFPLElBQUksU0FBUyxJQUFJLE9BQU8sQ0FBQyxJQUFJLE9BQU87QUFDdEYsV0FBTyxLQUFLLEtBQUssUUFBUTtBQUFBLEVBQzNCOzs7QUQzZ0JPLE1BQU0saUJBQU4sY0FBNkIsY0FBQUMsUUFBTyxNQUFNO0FBQUEsSUFDdkM7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBRUE7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFFQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUVBLGNBQTRCLENBQUM7QUFBQSxJQUM3QixTQUF3QixDQUFDO0FBQUEsSUFDekIsVUFBK0IsQ0FBQztBQUFBLElBRWhDLGVBQStCO0FBQUEsSUFDL0IsVUFBVTtBQUFBO0FBQUEsSUFHVixZQUFZO0FBQUEsSUFDWixPQUFPO0FBQUEsSUFDUCxVQUFVO0FBQUEsSUFDVixRQUFRO0FBQUEsSUFDUixRQUFRO0FBQUEsSUFDUixVQUFVO0FBQUEsSUFDVixhQUFhO0FBQUEsSUFFckIsY0FBYztBQUNaLFlBQU0sRUFBRSxLQUFLLGlCQUFpQixDQUFDO0FBQUEsSUFDakM7QUFBQSxJQUVPLEtBQUssS0FBcUIsY0FBc0MsU0FBMkI7QUFDaEcsV0FBSyxNQUFNO0FBQ1gsV0FBSyxlQUFlO0FBQ3BCLFdBQUssVUFBVTtBQUFBLElBQ2pCO0FBQUEsSUFFTyxVQUFnQjtBQUNyQixXQUFLLEtBQUssTUFBTSxpQkFBaUIsc0NBQXNDO0FBQ3ZFLFdBQUssS0FBSyxNQUFNLGtCQUFrQixtQ0FBbUM7QUFDckUsV0FBSyxLQUFLLE1BQU0sa0JBQWtCLG1DQUFtQztBQUNyRSxXQUFLLEtBQUssTUFBTSxxQkFBcUIsc0NBQXNDO0FBQzNFLFdBQUssS0FBSyxNQUFNLGlCQUFpQixrQ0FBa0M7QUFDbkUsV0FBSyxLQUFLLE1BQU0sZUFBZSxnQ0FBZ0M7QUFBQSxJQUNqRTtBQUFBLElBRU8sU0FBZTtBQUNwQixXQUFLLGNBQWMsQ0FBQztBQUNwQixXQUFLLFNBQVMsQ0FBQztBQUNmLFdBQUssVUFBVSxDQUFDO0FBQ2hCLFdBQUssVUFBVTtBQUdmLFdBQUssVUFBVSxLQUFLLElBQUksTUFBTSxHQUFHLEdBQUcsZUFBZSxFQUFFLFVBQVUsS0FBSyxHQUFHLEVBQUUsU0FBUyxDQUFDO0FBQ25GLFdBQUssUUFBUSxTQUFTLElBQUk7QUFHMUIsV0FBSyxVQUFVLEtBQUssSUFBSSxTQUFTLEVBQUUsU0FBUyxDQUFDO0FBQzdDLFdBQUssWUFBWSxLQUFLLElBQUksU0FBUyxFQUFFLFNBQVMsQ0FBQztBQUcvQyxXQUFLLGNBQWMsS0FBSyxJQUFJLFNBQVMsRUFBRSxTQUFTLENBQUM7QUFDakQsV0FBSyxnQkFBZ0IsS0FBSyxJQUN2QixLQUFLLEdBQUcsR0FBRyxZQUFZO0FBQUEsUUFDdEIsWUFBWTtBQUFBLFFBQ1osVUFBVTtBQUFBLFFBQ1YsV0FBVztBQUFBLFFBQ1gsT0FBTztBQUFBLE1BQ1QsQ0FBQyxFQUNBLFVBQVUsR0FBRyxFQUNiLFNBQVMsQ0FBQztBQUViLFdBQUsscUJBQXFCLEtBQUssSUFDNUIsS0FBSyxHQUFHLEdBQUcsYUFBYTtBQUFBLFFBQ3ZCLFlBQVk7QUFBQSxRQUNaLFVBQVU7QUFBQSxRQUNWLFdBQVc7QUFBQSxRQUNYLE9BQU87QUFBQSxRQUNQLE9BQU87QUFBQSxNQUNULENBQUMsRUFDQSxVQUFVLEdBQUcsRUFDYixTQUFTLENBQUM7QUFFYixXQUFLLFNBQVMsS0FBSyxJQUFJLFNBQVMsRUFBRSxTQUFTLENBQUM7QUFDNUMsV0FBSyxXQUFXLEtBQUssSUFDbEIsS0FBSyxHQUFHLEdBQUcsV0FBVztBQUFBLFFBQ3JCLFlBQVk7QUFBQSxRQUNaLFVBQVU7QUFBQSxRQUNWLFdBQVc7QUFBQSxRQUNYLE9BQU87QUFBQSxNQUNULENBQUMsRUFDQSxVQUFVLEdBQUcsRUFDYixTQUFTLENBQUM7QUFFYixXQUFLLGdCQUFnQixLQUFLLElBQ3ZCLEtBQUssR0FBRyxHQUFHLGNBQWM7QUFBQSxRQUN4QixZQUFZO0FBQUEsUUFDWixVQUFVO0FBQUEsUUFDVixXQUFXO0FBQUEsUUFDWCxPQUFPO0FBQUEsUUFDUCxPQUFPO0FBQUEsTUFDVCxDQUFDLEVBQ0EsVUFBVSxHQUFHLEVBQ2IsU0FBUyxDQUFDO0FBRWIsV0FBSyxlQUFlLEtBQUssSUFDdEIsS0FBSyxHQUFHLEdBQUcsbURBQW1EO0FBQUEsUUFDN0QsWUFBWTtBQUFBLFFBQ1osVUFBVTtBQUFBLFFBQ1YsT0FBTztBQUFBLE1BQ1QsQ0FBQyxFQUNBLFVBQVUsR0FBRyxFQUNiLFNBQVMsQ0FBQztBQUdiLGVBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQzFCLGNBQU0sTUFBTSxhQUFhLENBQUM7QUFDMUIsY0FBTSxTQUFTLEtBQUssSUFBSSxTQUFTLEVBQUUsU0FBUyxDQUFDO0FBQzdDLGNBQU0sU0FBUyxLQUFLLElBQUksTUFBTSxHQUFHLEdBQUcsSUFBSSxTQUFTLEVBQUUsVUFBVSxHQUFHLEVBQUUsU0FBUyxDQUFDO0FBQzVFLGNBQU0sV0FBVyxLQUFLLElBQUksU0FBUyxFQUFFLFNBQVMsQ0FBQztBQUMvQyxjQUFNLFlBQVksS0FBSyxJQUFJLFNBQVMsRUFBRSxTQUFTLENBQUM7QUFFaEQsY0FBTSxZQUFZLEtBQUssSUFDcEIsS0FBSyxHQUFHLEdBQUcsSUFBSSxLQUFLLFlBQVksR0FBRztBQUFBLFVBQ2xDLFlBQVk7QUFBQSxVQUNaLFVBQVU7QUFBQSxVQUNWLFdBQVc7QUFBQSxVQUNYLE9BQU8sSUFBSTtBQUFBLFFBQ2IsQ0FBQyxFQUNBLFVBQVUsR0FBRyxFQUNiLFNBQVMsQ0FBQztBQUViLGNBQU0sVUFBVSxLQUFLLElBQ2xCLEtBQUssR0FBRyxHQUFHLFNBQVM7QUFBQSxVQUNuQixZQUFZO0FBQUEsVUFDWixVQUFVO0FBQUEsVUFDVixXQUFXO0FBQUEsVUFDWCxPQUFPO0FBQUEsUUFDVCxDQUFDLEVBQ0EsVUFBVSxHQUFHLEVBQ2IsU0FBUyxDQUFDO0FBRWIsY0FBTSxZQUFZLEtBQUssSUFDcEIsS0FBSyxHQUFHLEdBQUcscUJBQXFCO0FBQUEsVUFDL0IsWUFBWTtBQUFBLFVBQ1osVUFBVTtBQUFBLFVBQ1YsT0FBTztBQUFBLFFBQ1QsQ0FBQyxFQUNBLFVBQVUsR0FBRyxFQUNiLFNBQVMsQ0FBQztBQUViLGNBQU0sWUFBWSxLQUFLLElBQ3BCLEtBQUssR0FBRyxHQUFHLElBQUk7QUFBQSxVQUNkLFlBQVk7QUFBQSxVQUNaLFVBQVU7QUFBQSxVQUNWLFdBQVc7QUFBQSxVQUNYLE9BQU87QUFBQSxRQUNULENBQUMsRUFDQSxVQUFVLEdBQUcsRUFDYixTQUFTLENBQUM7QUFFYixjQUFNLFVBQVUsS0FBSyxJQUFJLEtBQUssR0FBRyxHQUFHLEtBQUssR0FBRyxFQUFFLGVBQWUsRUFBRSxlQUFlLEtBQUssQ0FBQyxFQUFFLFNBQVMsRUFBRTtBQUNqRyxnQkFBUSxHQUFHLGVBQWUsTUFBTTtBQUM5QixlQUFLLGVBQWUsSUFBSSxFQUFFO0FBQUEsUUFDNUIsQ0FBQztBQUVELGFBQUssWUFBWSxLQUFLO0FBQUEsVUFDcEIsSUFBSSxJQUFJO0FBQUEsVUFDUixHQUFHO0FBQUEsVUFDSCxHQUFHO0FBQUEsVUFDSDtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQSxZQUFZO0FBQUEsUUFDZCxDQUFDO0FBQUEsTUFDSDtBQUVBLFdBQUssT0FBTztBQUVaLFlBQU0sZUFBZSxNQUFNLEtBQUssT0FBTztBQUN2QyxXQUFLLE1BQU0sR0FBRyxVQUFVLFlBQVk7QUFDcEMsV0FBSyxPQUFPLEtBQUssWUFBWSxNQUFNO0FBQ2pDLGFBQUssTUFBTSxJQUFJLFVBQVUsWUFBWTtBQUNyQyxhQUFLLGNBQWM7QUFBQSxNQUNyQixDQUFDO0FBRUQsV0FBSyxVQUFVO0FBQUEsSUFDakI7QUFBQSxJQUVPLGdCQUFnQixNQUE0QjtBQUNqRCxXQUFLLGVBQWU7QUFBQSxJQUN0QjtBQUFBLElBRU8sbUJBQW1CLFVBQThCO0FBQ3RELFVBQUksQ0FBQyxLQUFLLFNBQVMsQ0FBQyxLQUFLLE1BQU0sU0FBUyxFQUFHO0FBRTNDLFlBQU0sYUFBYSxLQUFLLFVBQVUsS0FBSyxRQUFRO0FBQy9DLFlBQU0sWUFBWSxLQUFLLFVBQVUsS0FBSyxRQUFRO0FBRzlDLGVBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQzFCLGNBQU0sUUFBUSxLQUFLLFlBQVksQ0FBQyxFQUFFLElBQUksS0FBSyxRQUFRO0FBQ25ELGNBQU0sTUFBTSxLQUFLLFlBQVksSUFBSSxDQUFDLEVBQUUsSUFBSSxLQUFLLFFBQVE7QUFDckQsY0FBTSxNQUFNLFNBQVMsT0FBTyxDQUFDO0FBQzdCLGFBQUssaUJBQWlCLE9BQU8sS0FBSyxZQUFZLEtBQUssYUFBYSxDQUFDLEVBQUUsUUFBUTtBQUFBLE1BQzdFO0FBSUEsZUFBUyxJQUFJLEdBQUcsS0FBSyxHQUFHLEtBQUs7QUFDM0IsY0FBTSxRQUFRLEtBQUssWUFBWSxDQUFDLEVBQUUsSUFBSSxLQUFLLFFBQVE7QUFDbkQsY0FBTSxNQUFNLE1BQU0sSUFBSSxLQUFLLFlBQVksS0FBSyxLQUFLLFlBQVksSUFBSSxDQUFDLEVBQUUsSUFBSSxLQUFLLFFBQVE7QUFDckYsY0FBTSxNQUFNLFNBQVMsVUFBVSxDQUFDO0FBQ2hDLFlBQUksTUFBTSxHQUFHO0FBQ1gsZUFBSyxXQUFXLE9BQU8sS0FBSyxXQUFXLEdBQUc7QUFBQSxRQUM1QztBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQUEsSUFFUSxXQUFXLFFBQWdCLE1BQWMsR0FBVyxLQUFtQjtBQUM3RSxZQUFNLFVBQVUsS0FBSyxNQUFNLFFBQVEsT0FBTyxLQUFLLE1BQU0sU0FBUztBQUM5RCxZQUFNLFNBQVMsS0FBSyxJQUNqQixNQUFNLFFBQVEsR0FBRyxhQUFhLEVBQzlCLFNBQVMsVUFBVSxPQUFPLElBQUksRUFDOUIsU0FBUyxFQUFFO0FBQ2QsWUFBTSxRQUFRLEtBQUssSUFDaEIsS0FBSyxRQUFRLEtBQUssVUFBVSxLQUFLLEtBQUssR0FBRyxHQUFHLElBQUk7QUFBQSxRQUMvQyxZQUFZO0FBQUEsUUFDWixVQUFVLFVBQVUsUUFBUTtBQUFBLFFBQzVCLFdBQVc7QUFBQSxRQUNYLE9BQU87QUFBQSxRQUNQLGlCQUFpQjtBQUFBLFFBQ2pCLFNBQVMsRUFBRSxHQUFHLEdBQUcsR0FBRyxFQUFFO0FBQUEsTUFDeEIsQ0FBQyxFQUNBLFVBQVUsR0FBRyxFQUNiLFNBQVMsRUFBRTtBQUVkLFdBQUssT0FBTyxLQUFLO0FBQUEsUUFDZjtBQUFBLFFBQ0E7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxRQUNBLFVBQVU7QUFBQSxRQUNWLFVBQVU7QUFBQSxNQUNaLENBQUM7QUFBQSxJQUNIO0FBQUEsSUFFUSxpQkFDTixRQUNBLE1BQ0EsR0FDQSxLQUNBLFVBQ007QUFDTixZQUFNLE1BQU0sS0FBSyxJQUFJLFNBQVMsRUFBRSxTQUFTLEVBQUU7QUFDM0MsWUFBTSxRQUFRLEtBQUssSUFDaEIsS0FBSyxRQUFRLEdBQUcsS0FBSyxHQUFHLElBQUk7QUFBQSxRQUMzQixZQUFZO0FBQUEsUUFDWixVQUFVO0FBQUEsUUFDVixXQUFXO0FBQUEsUUFDWCxPQUFPO0FBQUEsTUFDVCxDQUFDLEVBQ0EsVUFBVSxHQUFHLEVBQ2IsU0FBUyxFQUFFO0FBRWQsV0FBSyxRQUFRLEtBQUs7QUFBQSxRQUNoQjtBQUFBLFFBQ0E7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxRQUNBLFVBQVU7QUFBQSxRQUNWLFVBQVU7QUFBQSxRQUNWO0FBQUEsTUFDRixDQUFDO0FBQUEsSUFDSDtBQUFBLElBRU8sZ0JBQXNCO0FBQzNCLGlCQUFXLEtBQUssS0FBSyxRQUFRO0FBQzNCLFVBQUUsT0FBTyxRQUFRO0FBQ2pCLFVBQUUsTUFBTSxRQUFRO0FBQUEsTUFDbEI7QUFDQSxXQUFLLFNBQVMsQ0FBQztBQUNmLGlCQUFXLEtBQUssS0FBSyxTQUFTO0FBQzVCLFVBQUUsSUFBSSxRQUFRO0FBQ2QsVUFBRSxNQUFNLFFBQVE7QUFBQSxNQUNsQjtBQUNBLFdBQUssVUFBVSxDQUFDO0FBQUEsSUFDbEI7QUFBQSxJQUVRLFNBQWU7QUFDckIsWUFBTSxJQUFJLEtBQUssTUFBTTtBQUNyQixZQUFNLElBQUksS0FBSyxNQUFNO0FBRXJCLFlBQU0sV0FBVyxJQUFJO0FBQ3JCLFlBQU0sV0FBVyxJQUFJO0FBQ3JCLFdBQUssVUFBVSxXQUFXLEtBQUssV0FBVyxLQUFLO0FBQy9DLFdBQUssYUFBYSxXQUFXLE1BQU0sV0FBVyxNQUFNO0FBRXBELFlBQU0sU0FBUyxLQUFLLElBQUksS0FBSyxJQUFJLEtBQUssVUFBVSxLQUFLLFVBQVU7QUFDL0QsV0FBSyxVQUFVLEtBQUssVUFBVSxTQUFTO0FBRXZDLFVBQUksS0FBSyxTQUFTO0FBQ2hCLGFBQUssUUFBUSxZQUFZLElBQUksR0FBRyxJQUFJLENBQUM7QUFDckMsY0FBTSxTQUFTLElBQUksS0FBSyxRQUFRO0FBQ2hDLGNBQU0sU0FBUyxJQUFJLEtBQUssUUFBUTtBQUNoQyxhQUFLLFFBQVEsU0FBUyxLQUFLLElBQUksUUFBUSxNQUFNLENBQUM7QUFBQSxNQUNoRDtBQUVBLFlBQU0sYUFBYSxXQUFXLEtBQUs7QUFDbkMsV0FBSyxZQUFZO0FBQ2pCLFdBQUssT0FBTyxJQUFJO0FBRWhCLFlBQU0sVUFBVSxLQUFLLElBQUksS0FBSyxLQUFLLE9BQU8sS0FBSyxhQUFhLFdBQVcsS0FBSyxJQUFJO0FBQ2hGLFlBQU0sUUFBUSxVQUFVO0FBRXhCLFdBQUssUUFBUSxLQUFLLElBQUksV0FBVyxNQUFNLEtBQUssUUFBUSxJQUFJO0FBQ3hELFdBQUssUUFBUSxLQUFLLElBQUksV0FBVyxNQUFNLEtBQUssU0FBUyxJQUFJO0FBRXpELFlBQU0sU0FBUyxLQUFLLGFBQWEsV0FBVyxLQUFLLE1BQU0sUUFBUTtBQUMvRCxlQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUMxQixjQUFNLEtBQUssS0FBSyxZQUFZLENBQUM7QUFDN0IsV0FBRyxJQUFJLFNBQVMsSUFBSTtBQUNwQixXQUFHLElBQUksS0FBSztBQUVaLGNBQU0sYUFBYSxLQUFLLElBQUksS0FBSyxRQUFRLE1BQU0sS0FBSyxRQUFRLElBQUk7QUFDaEUsY0FBTSxjQUFjLGFBQWE7QUFDakMsV0FBRyxPQUFPLFlBQVksR0FBRyxJQUFJLEtBQUssUUFBUSxNQUFNLEdBQUcsSUFBSSxLQUFLLFFBQVEsSUFBSTtBQUN4RSxXQUFHLE9BQU8sU0FBUyxXQUFXO0FBRTlCLFdBQUcsVUFDQSxZQUFZLEdBQUcsSUFBSSxLQUFLLFFBQVEsTUFBTSxHQUFHLElBQUksS0FBSyxRQUFRLEdBQUcsRUFDN0QsWUFBWSxXQUFXLFNBQVMsV0FBVyxTQUFTLE1BQU07QUFFN0QsV0FBRyxRQUNBLFlBQVksR0FBRyxJQUFJLEtBQUssUUFBUSxNQUFNLEdBQUcsSUFBSSxLQUFLLFFBQVEsSUFBSSxFQUM5RCxZQUFZLFdBQVcsU0FBUyxNQUFNO0FBRXpDLFdBQUcsVUFDQSxZQUFZLEdBQUcsR0FBRyxHQUFHLElBQUksS0FBSyxRQUFRLElBQUksRUFDMUMsWUFBWSxXQUFXLFFBQVEsV0FBVyxRQUFRLE1BQU07QUFFM0QsV0FBRyxVQUNBLFlBQVksR0FBRyxJQUFJLEtBQUssUUFBUSxNQUFNLEdBQUcsSUFBSSxLQUFLLFFBQVEsSUFBSSxFQUM5RCxZQUFZLFdBQVcsUUFBUSxNQUFNO0FBRXhDLFdBQUcsUUFBUSxZQUFZLEdBQUcsR0FBRyxHQUFHLENBQUMsRUFBRSxRQUFRLEtBQUssT0FBTyxLQUFLLEtBQUs7QUFBQSxNQUNuRTtBQUVBLFdBQUssZUFDRCxZQUFZLEtBQUssV0FBVyxLQUFLLFdBQVcsV0FBVyxLQUFLLEdBQUcsRUFDaEUsWUFBWSxXQUFXLFNBQVMsTUFBTTtBQUN6QyxXQUFLLG9CQUNELFlBQVksS0FBSyxXQUFXLEtBQUssVUFBVSxDQUFDLEVBQzdDLFlBQVksV0FBVyxTQUFTLE1BQU07QUFFekMsV0FBSyxVQUNELFlBQVksS0FBSyxNQUFNLEtBQUssV0FBVyxXQUFXLEtBQUssR0FBRyxFQUMzRCxZQUFZLFdBQVcsU0FBUyxNQUFNO0FBQ3pDLFdBQUssZUFDRCxZQUFZLEtBQUssTUFBTSxLQUFLLFVBQVUsQ0FBQyxFQUN4QyxZQUFZLFdBQVcsU0FBUyxNQUFNO0FBRXpDLFdBQUssY0FDRCxZQUFZLElBQUksS0FBSyxLQUFLLFVBQVUsS0FBSyxRQUFRLE9BQU8sV0FBVyxLQUFLLEdBQUcsRUFDNUUsV0FBVyxDQUFDLFFBQVE7QUFFdkIsV0FBSyxnQkFBZ0I7QUFBQSxJQUN2QjtBQUFBLElBRVEsa0JBQXdCO0FBQzlCLFlBQU0sSUFBSSxLQUFLO0FBQ2YsVUFBSSxDQUFDLEtBQUssS0FBSyxZQUFZLFNBQVMsRUFBRztBQUN2QyxRQUFFLE1BQU07QUFFUixZQUFNLGFBQWEsS0FBSyxVQUFVLEtBQUssUUFBUTtBQUMvQyxZQUFNLFlBQVksS0FBSyxVQUFVLEtBQUssUUFBUTtBQUc5QyxRQUFFLFVBQVUsR0FBRyxTQUFVLEdBQUc7QUFDNUIsUUFBRSxVQUFVO0FBQ1osUUFBRSxPQUFPLEtBQUssWUFBWSxJQUFJLFNBQVM7QUFDdkMsUUFBRSxPQUFPLEtBQUssT0FBTyxJQUFJLFNBQVM7QUFDbEMsUUFBRSxXQUFXO0FBRWIsUUFBRSxVQUFVLEdBQUcsU0FBVSxJQUFJO0FBQzdCLFFBQUUsVUFBVTtBQUNaLFFBQUUsT0FBTyxLQUFLLFlBQVksSUFBSSxVQUFVO0FBQ3hDLFFBQUUsT0FBTyxLQUFLLE9BQU8sSUFBSSxVQUFVO0FBQ25DLFFBQUUsV0FBVztBQUdiLGVBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQzFCLGNBQU0sUUFBUSxLQUFLLFlBQVksQ0FBQyxFQUFFLElBQUksS0FBSyxZQUFZLElBQUksQ0FBQyxFQUFFLEtBQUs7QUFFbkUsVUFBRSxVQUFVLEdBQUcsU0FBVSxJQUFJO0FBQzdCLFVBQUUsVUFBVTtBQUNaLFVBQUUsT0FBTyxPQUFPLEdBQUcsYUFBYSxDQUFDO0FBQ2pDLFVBQUUsT0FBTyxPQUFPLEdBQUcsVUFBVTtBQUM3QixVQUFFLE9BQU8sT0FBTyxHQUFHLGFBQWEsQ0FBQztBQUNqQyxVQUFFLFdBQVc7QUFHYixVQUFFLFVBQVUsR0FBRyxTQUFVLElBQUk7QUFDN0IsVUFBRSxVQUFVO0FBQ1osVUFBRSxPQUFPLE9BQU8sR0FBRyxZQUFZLENBQUM7QUFDaEMsVUFBRSxPQUFPLE9BQU8sR0FBRyxTQUFTO0FBQzVCLFVBQUUsT0FBTyxPQUFPLEdBQUcsWUFBWSxDQUFDO0FBQ2hDLFVBQUUsV0FBVztBQUFBLE1BQ2Y7QUFBQSxJQUNGO0FBQUEsSUFFTyxPQUFPLE9BQWUsT0FBcUI7QUFDaEQsVUFBSSxDQUFDLEtBQUssT0FBTyxLQUFLLFlBQVksU0FBUyxFQUFHO0FBQzlDLFlBQU0sS0FBSyxLQUFLLElBQUksTUFBTSxRQUFRLEdBQUk7QUFDdEMsV0FBSyxXQUFXO0FBRWhCLFdBQUssZUFBZSxFQUFFO0FBQ3RCLFdBQUssY0FBYztBQUNuQixXQUFLLFlBQVk7QUFDakIsV0FBSyx1QkFBdUIsRUFBRTtBQUFBLElBQ2hDO0FBQUEsSUFFUSxlQUFlLElBQWtCO0FBQ3ZDLGVBQVMsSUFBSSxLQUFLLE9BQU8sU0FBUyxHQUFHLEtBQUssR0FBRyxLQUFLO0FBQ2hELGNBQU0sS0FBSyxLQUFLLE9BQU8sQ0FBQztBQUN4QixXQUFHLFlBQVksS0FBSyxHQUFHO0FBQ3ZCLFlBQUksR0FBRyxZQUFZLEdBQUc7QUFDcEIsYUFBRyxPQUFPLFFBQVE7QUFDbEIsYUFBRyxNQUFNLFFBQVE7QUFDakIsZUFBSyxPQUFPLE9BQU8sR0FBRyxDQUFDO0FBQUEsUUFDekIsT0FBTztBQUNMLGdCQUFNLFFBQVEsR0FBRztBQUNqQixnQkFBTSxJQUFJLGNBQUFBLFFBQU8sS0FBSyxPQUFPLEdBQUcsUUFBUSxHQUFHLE1BQU0sS0FBSztBQUN0RCxnQkFBTSxNQUFNLEtBQUssSUFBSSxHQUFHLFdBQVcsS0FBSyxLQUFLLENBQUMsSUFBSTtBQUNsRCxhQUFHLE9BQU8sWUFBWSxHQUFHLEdBQUcsSUFBSSxHQUFHO0FBQ25DLGFBQUcsTUFBTSxZQUFZLEdBQUcsR0FBRyxJQUFJLEtBQUssR0FBRztBQUFBLFFBQ3pDO0FBQUEsTUFDRjtBQUVBLGVBQVMsSUFBSSxLQUFLLFFBQVEsU0FBUyxHQUFHLEtBQUssR0FBRyxLQUFLO0FBQ2pELGNBQU0sS0FBSyxLQUFLLFFBQVEsQ0FBQztBQUN6QixXQUFHLFlBQVksS0FBSyxHQUFHO0FBQ3ZCLFlBQUksR0FBRyxZQUFZLEdBQUc7QUFDcEIsYUFBRyxJQUFJLFFBQVE7QUFDZixhQUFHLE1BQU0sUUFBUTtBQUNqQixlQUFLLFFBQVEsT0FBTyxHQUFHLENBQUM7QUFBQSxRQUMxQixPQUFPO0FBQ0wsZ0JBQU0sSUFBSSxjQUFBQSxRQUFPLEtBQUssT0FBTyxHQUFHLFFBQVEsR0FBRyxNQUFNLEdBQUcsUUFBUTtBQUM1RCxhQUFHLElBQUksTUFBTTtBQUNiLGFBQUcsSUFBSSxVQUFVLEdBQUcsVUFBVSxJQUFJO0FBQ2xDLGFBQUcsSUFBSSxnQkFBZ0IsSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUksSUFBSSxDQUFDO0FBQ2xELGFBQUcsTUFBTSxZQUFZLEdBQUcsR0FBRyxDQUFDO0FBQUEsUUFDOUI7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLElBRVEsZ0JBQXNCO0FBQzVCLFlBQU0sS0FBSyxLQUFLO0FBQ2hCLFlBQU0sS0FBSyxLQUFLO0FBQ2hCLFVBQUksQ0FBQyxNQUFNLENBQUMsR0FBSTtBQUVoQixZQUFNLFFBQVEsTUFBTSxNQUFNLEtBQUssSUFBSSxLQUFLLFVBQVUsQ0FBQztBQUNuRCxZQUFNLE9BQU8sS0FBSyxNQUFNLFFBQVEsTUFBTSxLQUFLO0FBQzNDLFlBQU0sT0FBTyxLQUFLLE1BQU0sU0FBUyxNQUFNLEtBQUs7QUFHNUMsU0FBRyxNQUFNO0FBQ1QsU0FBRyxVQUFVLFFBQVUsR0FBRztBQUMxQixTQUFHLGdCQUFnQixLQUFLLFlBQVksT0FBTyxHQUFHLEtBQUssVUFBVSxPQUFPLEdBQUcsTUFBTSxNQUFNLEVBQUU7QUFDckYsU0FBRyxVQUFVLEdBQUcsU0FBVSxPQUFPLFFBQVEsSUFBSTtBQUM3QyxTQUFHLGtCQUFrQixLQUFLLFlBQVksT0FBTyxHQUFHLEtBQUssVUFBVSxPQUFPLEdBQUcsTUFBTSxNQUFNLEVBQUU7QUFFdkYsWUFBTSxXQUFXLEtBQUssSUFBSSxRQUFRLEtBQUssSUFBSSxRQUFRLFNBQVMsQ0FBQztBQUM3RCxZQUFNLFNBQVMsV0FBVyxTQUFTLGlCQUFpQjtBQUNwRCxXQUFLLG9CQUFvQixRQUFRLEdBQUcsTUFBTTtBQUFBLEtBQVE7QUFHbEQsWUFBTSxhQUFhLEtBQUssSUFBSSxrQkFBa0I7QUFDOUMsU0FBRyxNQUFNO0FBQ1QsU0FBRyxVQUFVLGFBQWEsVUFBVyxRQUFVLElBQUk7QUFDbkQsU0FBRyxnQkFBZ0IsS0FBSyxPQUFPLE9BQU8sR0FBRyxLQUFLLFVBQVUsT0FBTyxHQUFHLE1BQU0sTUFBTSxFQUFFO0FBQ2hGLFNBQUcsVUFBVSxHQUFHLGFBQWEsV0FBVyxTQUFVLGFBQWEsT0FBTyxRQUFRLE9BQU8sSUFBSTtBQUN6RixTQUFHLGtCQUFrQixLQUFLLE9BQU8sT0FBTyxHQUFHLEtBQUssVUFBVSxPQUFPLEdBQUcsTUFBTSxNQUFNLEVBQUU7QUFFbEYsVUFBSSxZQUFZO0FBQ2QsYUFBSyxlQUFlLFFBQVE7QUFBQSxFQUFRLEtBQUssSUFBSSxhQUFhLElBQUksRUFBRSxTQUFTLFNBQVM7QUFBQSxNQUNwRixPQUFPO0FBQ0wsYUFBSyxlQUFlLFFBQVEsWUFBWSxFQUFFLFNBQVMsU0FBUztBQUFBLE1BQzlEO0FBQUEsSUFDRjtBQUFBLElBRVEsY0FBb0I7QUFDMUIsWUFBTSxJQUFJLEtBQUs7QUFDZixVQUFJLENBQUMsRUFBRztBQUNSLFFBQUUsTUFBTTtBQUNSLFVBQUksQ0FBQyxLQUFLLElBQUksU0FBUyxXQUFZO0FBRW5DLFlBQU0sT0FBTyxLQUFLLFVBQVUsS0FBSyxRQUFRO0FBQ3pDLFlBQU0sUUFBUSxPQUFPLE9BQU8sS0FBSyxJQUFJLEtBQUssVUFBVSxDQUFDO0FBRXJELGVBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQzFCLGNBQU0sS0FBSyxLQUFLLFlBQVksQ0FBQyxFQUFFO0FBQy9CLGNBQU0sV0FBVyxLQUFLLElBQUk7QUFDMUIsVUFBRSxVQUFVLEdBQUcsU0FBVSxPQUFPLFFBQVEsSUFBSTtBQUc1QyxjQUFNLFFBQVE7QUFDZCxVQUFFLFVBQVU7QUFDWixpQkFBUyxJQUFJLEdBQUcsS0FBSyxPQUFPLEtBQUs7QUFDL0IsZ0JBQU0sSUFBSSxJQUFJO0FBQ2QsZ0JBQU0sS0FBSyxjQUFBQSxRQUFPLEtBQUssT0FBTyxLQUFLLFdBQVcsSUFBSSxDQUFDO0FBQ25ELGdCQUFNLEtBQUssT0FBTyxLQUFLLElBQUksSUFBSSxLQUFLLEVBQUUsSUFBSTtBQUMxQyxjQUFJLE1BQU0sRUFBRyxHQUFFLE9BQU8sSUFBSSxFQUFFO0FBQUEsY0FDdkIsR0FBRSxPQUFPLElBQUksRUFBRTtBQUFBLFFBQ3RCO0FBQ0EsVUFBRSxXQUFXO0FBR2IsY0FBTSxRQUFRLEtBQUssVUFBVSxPQUFPLElBQUksUUFBUTtBQUNoRCxjQUFNLEtBQUssY0FBQUEsUUFBTyxLQUFLLE9BQU8sS0FBSyxXQUFXLElBQUksSUFBSTtBQUN0RCxjQUFNLEtBQUssT0FBTyxLQUFLLElBQUksT0FBTyxLQUFLLEVBQUUsSUFBSTtBQUM3QyxVQUFFLFVBQVUsU0FBVSxJQUFJO0FBQzFCLFVBQUUsV0FBVyxJQUFJLElBQUksR0FBRztBQUFBLE1BQzFCO0FBQUEsSUFDRjtBQUFBLElBRVEsdUJBQXVCLElBQWtCO0FBQy9DLFlBQU0sV0FBVyxPQUFPLE9BQU8sS0FBSyxJQUFJLEtBQUssSUFBSSxLQUFLLFVBQVUsR0FBRyxDQUFDO0FBQ3BFLFlBQU0sYUFBYSxPQUFPLE9BQU8sS0FBSyxJQUFJLEtBQUssSUFBSSxLQUFLLFVBQVUsR0FBRyxDQUFDO0FBRXRFLGVBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQzFCLGNBQU0sS0FBSyxLQUFLLFlBQVksQ0FBQztBQUM3QixjQUFNLFFBQVEsS0FBSyxJQUFJLE1BQU0sQ0FBQztBQUM5QixjQUFNLE1BQU0sYUFBYSxDQUFDO0FBQzFCLGNBQU0sU0FBUyxLQUFLLElBQUksU0FBUyxNQUFNLENBQUM7QUFHeEMsV0FBRyxhQUFhLGNBQUFBLFFBQU8sS0FBSyxPQUFPLEdBQUcsWUFBWSxNQUFNLFdBQVcsS0FBSyxJQUFJLEdBQUcsS0FBSyxDQUFDLENBQUM7QUFFdEYsY0FBTSxLQUFLLEdBQUcsSUFBSSxLQUFLLFFBQVE7QUFDL0IsY0FBTSxLQUFLLEdBQUcsSUFBSSxLQUFLLFFBQVE7QUFDL0IsY0FBTSxhQUFhLEtBQUssaUJBQWlCO0FBR3pDLFdBQUcsT0FBTyxNQUFNO0FBQ2hCLFdBQUcsT0FBTyxVQUFVLFFBQVUsSUFBSTtBQUNsQyxXQUFHLE9BQU8sZ0JBQWdCLElBQUksSUFBSSxLQUFLLE9BQU8sS0FBSyxPQUFPLEVBQUU7QUFFNUQsWUFBSSxjQUFjLGFBQWEsVUFBVyxJQUFJO0FBQzlDLFlBQUksY0FBYyxhQUFhLE9BQU87QUFDdEMsWUFBSSxVQUFVLGFBQWEsTUFBTTtBQUVqQyxZQUFJLE1BQU0sVUFBVSxZQUFZO0FBQzlCLHdCQUFjO0FBQ2Qsd0JBQWM7QUFDZCxvQkFBVTtBQUFBLFFBQ1osV0FBVyxNQUFNLFVBQVUsYUFBYTtBQUN0Qyx3QkFBYztBQUNkLHdCQUFjO0FBQ2Qsb0JBQVU7QUFBQSxRQUNaO0FBRUEsV0FBRyxPQUFPLFVBQVUsU0FBUyxhQUFhLFdBQVc7QUFDckQsV0FBRyxPQUFPLGtCQUFrQixJQUFJLElBQUksS0FBSyxPQUFPLEtBQUssT0FBTyxFQUFFO0FBRzlELGNBQU0sU0FBUyxLQUFLLElBQUksSUFBSSxLQUFLLFFBQVEsSUFBSTtBQUM3QyxjQUFNLFNBQVMsS0FBSyxRQUFRO0FBQzVCLGNBQU0sS0FBSyxHQUFHLElBQUksS0FBSyxRQUFRLE9BQU8sU0FBUztBQUMvQyxjQUFNLEtBQUssR0FBRyxJQUFJLFNBQVM7QUFDM0IsY0FBTSxTQUFTO0FBRWYsV0FBRyxTQUFTLE1BQU07QUFFbEIsV0FBRyxTQUFTLFVBQVUsUUFBVSxJQUFJO0FBQ3BDLFdBQUcsU0FBUyxnQkFBZ0IsSUFBSSxJQUFJLFFBQVEsUUFBUSxDQUFDO0FBQ3JELFdBQUcsU0FBUyxVQUFVLEdBQUcsU0FBVSxHQUFHO0FBQ3RDLFdBQUcsU0FBUyxrQkFBa0IsSUFBSSxJQUFJLFFBQVEsUUFBUSxDQUFDO0FBR3ZELGNBQU0sV0FBVyxjQUFBQSxRQUFPLEtBQUssTUFBTSxHQUFHLGFBQWEsUUFBUSxHQUFHLENBQUM7QUFDL0QsY0FBTSxRQUFRLEtBQUssSUFBSSxJQUFJLFNBQVMsS0FBSyxRQUFRO0FBQ2pELFlBQUksWUFBWTtBQUNoQixZQUFJLFlBQVk7QUFDaEIsWUFBSSxNQUFNLFVBQVUsWUFBWTtBQUM5QixzQkFBWTtBQUNaLHNCQUFZO0FBQUEsUUFDZCxXQUFXLE1BQU0sVUFBVSxhQUFhO0FBQ3RDLHNCQUFZO0FBQ1osc0JBQVk7QUFBQSxRQUNkLFdBQVcsTUFBTSxZQUFZLE9BQU8sYUFBYTtBQUMvQyxzQkFBWTtBQUFBLFFBQ2Q7QUFFQSxZQUFJLFFBQVEsR0FBRztBQUNiLGFBQUcsU0FBUyxVQUFVLFdBQVcsU0FBUztBQUMxQyxhQUFHLFNBQVMsZ0JBQWdCLEtBQUssR0FBRyxLQUFLLFNBQVMsSUFBSSxPQUFPLFNBQVMsR0FBRyxPQUFPLENBQUM7QUFBQSxRQUNuRjtBQUdBLGNBQU0sU0FBUyxjQUFBQSxRQUFPLEtBQUssTUFBTSxPQUFPLGNBQWMsUUFBUSxHQUFHLENBQUM7QUFDbEUsY0FBTSxNQUFNLEtBQUssU0FBUyxTQUFTO0FBQ25DLFdBQUcsU0FBUyxVQUFVLEdBQUcsU0FBVSxJQUFJO0FBQ3ZDLFdBQUcsU0FBUyxVQUFVO0FBQ3RCLFdBQUcsU0FBUyxPQUFPLEtBQUssR0FBRyxHQUFHO0FBQzlCLFdBQUcsU0FBUyxPQUFPLEtBQUssU0FBUyxHQUFHLEdBQUc7QUFDdkMsV0FBRyxTQUFTLFdBQVc7QUFHdkIsY0FBTSxVQUFVLGNBQUFBLFFBQU8sS0FBSyxNQUFNLE9BQU8sZUFBZSxRQUFRLEdBQUcsQ0FBQztBQUNwRSxjQUFNLE9BQU8sS0FBSyxTQUFTLFNBQVM7QUFDcEMsV0FBRyxTQUFTLFVBQVUsR0FBRyxVQUFVLEdBQUc7QUFDdEMsV0FBRyxTQUFTLFVBQVU7QUFDdEIsV0FBRyxTQUFTLE9BQU8sS0FBSyxHQUFHLElBQUk7QUFDL0IsV0FBRyxTQUFTLE9BQU8sS0FBSyxTQUFTLEdBQUcsSUFBSTtBQUN4QyxXQUFHLFNBQVMsV0FBVztBQUd2QixjQUFNLEtBQUssS0FBSyxLQUFLLFFBQVE7QUFDN0IsY0FBTSxLQUFLLEtBQUs7QUFDaEIsV0FBRyxVQUFVLE1BQU07QUFDbkIsWUFBSSxNQUFNLFVBQVUsWUFBWTtBQUM5QixhQUFHLFVBQVUsVUFBVSxVQUFVLFdBQVcsSUFBSTtBQUNoRCxhQUFHLFVBQVUsV0FBVyxJQUFJLElBQUksRUFBRTtBQUNsQyxhQUFHLFVBQVUsVUFBVSxVQUFVLE1BQU0sV0FBVyxHQUFHO0FBQ3JELGFBQUcsVUFBVSxXQUFXLElBQUksSUFBSSxHQUFHO0FBQUEsUUFDckMsV0FBVyxNQUFNLFVBQVUsYUFBYTtBQUN0QyxhQUFHLFVBQVUsVUFBVSxVQUFVLGFBQWEsSUFBSTtBQUNsRCxhQUFHLFVBQVUsV0FBVyxJQUFJLElBQUksQ0FBQztBQUNqQyxhQUFHLFVBQVUsVUFBVSxVQUFVLE9BQU8sYUFBYSxJQUFJO0FBQ3pELGFBQUcsVUFBVSxXQUFXLElBQUksSUFBSSxDQUFDO0FBQUEsUUFDbkMsT0FBTztBQUNMLGFBQUcsVUFBVSxVQUFVLFNBQVUsSUFBSTtBQUNyQyxhQUFHLFVBQVUsV0FBVyxJQUFJLElBQUksQ0FBQztBQUFBLFFBQ25DO0FBR0EsV0FBRyxRQUFRLFFBQVEsR0FBRyxLQUFLLE1BQU0sTUFBTSxTQUFTLENBQUMsR0FBRztBQUNwRCxXQUFHLFVBQVUsUUFBUSxLQUFLLE1BQU0sZUFBZSxNQUFNLE1BQU0sV0FBVyxFQUFFO0FBRXhFLFlBQUksTUFBTSxVQUFVLFlBQVk7QUFDOUIsYUFBRyxVQUFVLFFBQVEsVUFBVSxNQUFNLE9BQU8sRUFBRSxFQUFFLFNBQVMsU0FBUyxFQUFFLFdBQVcsSUFBSTtBQUFBLFFBQ3JGLFdBQVcsTUFBTSxVQUFVLGFBQWE7QUFDdEMsYUFBRyxVQUFVLFFBQVEsV0FBVyxFQUFFLFNBQVMsU0FBUyxFQUFFLFdBQVcsSUFBSTtBQUFBLFFBQ3ZFLE9BQU87QUFDTCxhQUFHLFVBQVUsV0FBVyxLQUFLO0FBQUEsUUFDL0I7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7OztBRWpzQkEscUJBQXlCO0FBR3pCLE1BQU8sd0JBQVEsYUFBQUM7OztBQ0VSLE1BQU0sZ0JBQU4sTUFBb0I7QUFBQSxJQUNqQjtBQUFBLElBQ0E7QUFBQSxJQUNBLE9BQWtCO0FBQUEsSUFDbEIsY0FBOEIsQ0FBQztBQUFBLElBRXZDLFlBQVksUUFBMkI7QUFDckMsV0FBSyxTQUFTO0FBQ2QsWUFBTSxNQUFNLE9BQU8sV0FBVyxJQUFJO0FBQ2xDLFVBQUksQ0FBQyxJQUFLLE9BQU0sSUFBSSxNQUFNLGlEQUFpRDtBQUMzRSxXQUFLLE1BQU07QUFBQSxJQUNiO0FBQUEsSUFFTyxRQUFRLE1BQXVCO0FBQ3BDLFdBQUssT0FBTztBQUNaLFdBQUssT0FBTyxLQUFLLFdBQVc7QUFBQSxJQUM5QjtBQUFBLElBRU8sVUFBcUI7QUFDMUIsYUFBTyxLQUFLO0FBQUEsSUFDZDtBQUFBLElBRU8sU0FBZTtBQUNwQixZQUFNLE9BQU8sS0FBSyxPQUFPLHNCQUFzQjtBQUMvQyxZQUFNLE1BQU0sS0FBSyxJQUFJLE9BQU8sb0JBQW9CLEdBQUcsQ0FBQztBQUNwRCxZQUFNLElBQUksS0FBSyxJQUFJLElBQUksS0FBSyxNQUFNLEtBQUssUUFBUSxHQUFHLENBQUM7QUFDbkQsWUFBTSxJQUFJLEtBQUssSUFBSSxJQUFJLEtBQUssTUFBTSxLQUFLLFNBQVMsR0FBRyxDQUFDO0FBQ3BELFVBQUksS0FBSyxPQUFPLFVBQVUsS0FBSyxLQUFLLE9BQU8sV0FBVyxHQUFHO0FBQ3ZELGFBQUssT0FBTyxRQUFRO0FBQ3BCLGFBQUssT0FBTyxTQUFTO0FBQUEsTUFDdkI7QUFDQSxXQUFLLE9BQU8sS0FBSyxXQUFXO0FBQUEsSUFDOUI7QUFBQSxJQUVPLE9BQU8sU0FBK0I7QUFDM0MsV0FBSyxjQUFjO0FBQ25CLFlBQU0sTUFBTSxLQUFLO0FBQ2pCLFlBQU0sTUFBTSxLQUFLLElBQUksT0FBTyxvQkFBb0IsR0FBRyxDQUFDO0FBQ3BELFlBQU0sSUFBSSxLQUFLLE9BQU87QUFDdEIsWUFBTSxJQUFJLEtBQUssT0FBTztBQUN0QixVQUFJLElBQUksTUFBTSxJQUFJLEdBQUk7QUFFdEIsVUFBSSxLQUFLO0FBQ1QsVUFBSSxVQUFVLEdBQUcsR0FBRyxHQUFHLENBQUM7QUFFeEIsWUFBTSxPQUFPLEtBQUs7QUFDbEIsWUFBTSxPQUFPLEtBQUs7QUFDbEIsWUFBTSxPQUFPLElBQUk7QUFDakIsWUFBTSxPQUFPLEtBQUs7QUFDbEIsWUFBTSxRQUFRLEtBQUssSUFBSSxJQUFJLElBQUksT0FBTyxJQUFJO0FBQzFDLFlBQU0sUUFBUSxLQUFLLElBQUksSUFBSSxJQUFJLE9BQU8sSUFBSTtBQUcxQyxVQUFJLFNBQVMsS0FBSyxTQUFTLFdBQVcsTUFBTTtBQUM1QyxpQkFBVyxRQUFRLFNBQVM7QUFDMUIsWUFBSSxLQUFLLFNBQVMsVUFBVTtBQUMxQixtQkFBUyxLQUFLLElBQUksUUFBUSxLQUFLLGlCQUFpQixFQUFFO0FBQ2xELHFCQUFXLEtBQUssS0FBSyxPQUFRLFVBQVMsS0FBSyxJQUFJLFFBQVEsSUFBSSxFQUFFO0FBQUEsUUFDL0QsT0FBTztBQUNMLHFCQUFXLE9BQU8sS0FBSyxZQUFhLFVBQVMsS0FBSyxJQUFJLFFBQVEsTUFBTSxFQUFFO0FBQUEsUUFDeEU7QUFBQSxNQUNGO0FBQ0EsZUFBUyxLQUFLLEtBQUssU0FBUyxFQUFFLElBQUk7QUFHbEMsVUFBSSxjQUFjO0FBQ2xCLFVBQUksWUFBWSxJQUFJO0FBQ3BCLFVBQUksWUFBWTtBQUNoQixVQUFJLE9BQU8sR0FBRyxJQUFJLEdBQUc7QUFDckIsVUFBSSxZQUFZO0FBQ2hCLFVBQUksZUFBZTtBQUVuQixZQUFNLFNBQVM7QUFDZixlQUFTLElBQUksR0FBRyxLQUFLLFFBQVEsS0FBSztBQUNoQyxjQUFNLE9BQU8sSUFBSTtBQUNqQixjQUFNLElBQUksT0FBTyxTQUFTLElBQUk7QUFDOUIsY0FBTSxNQUFNLEtBQUssTUFBTSxTQUFTLElBQUk7QUFDcEMsWUFBSSxVQUFVO0FBQ2QsWUFBSSxPQUFPLE1BQU0sQ0FBQztBQUNsQixZQUFJLE9BQU8sT0FBTyxPQUFPLENBQUM7QUFDMUIsWUFBSSxPQUFPO0FBQ1gsWUFBSSxTQUFTLE9BQU8sR0FBRyxHQUFHLE9BQU8sSUFBSSxLQUFLLENBQUM7QUFBQSxNQUM3QztBQUdBLFlBQU0sV0FBVyxDQUFDLE9BQWUsT0FBUSxLQUFLLGNBQWU7QUFDN0QsWUFBTSxVQUFVLENBQUMsTUFBYyxPQUFPLFNBQVMsSUFBSSxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksR0FBRyxJQUFJLE1BQU0sQ0FBQztBQUV0RixZQUFNLE1BQU0sU0FBUyxJQUFJO0FBQ3pCLFlBQU0sTUFBTSxTQUFTLElBQUk7QUFDekIsVUFBSSxZQUFZO0FBQ2hCLFVBQUksU0FBUyxLQUFLLE1BQU0sTUFBTSxLQUFLLEtBQUs7QUFHeEMsVUFBSSxZQUFZO0FBQ2hCLFVBQUksWUFBWTtBQUNoQixVQUFJLGVBQWU7QUFDbkIsaUJBQVcsTUFBTSxDQUFDLEdBQUcsR0FBRyxJQUFJLElBQUksSUFBSSxJQUFJLEVBQUUsR0FBRztBQUMzQyxjQUFNLElBQUksU0FBUyxFQUFFO0FBQ3JCLFlBQUksU0FBUyxJQUFJLEVBQUUsSUFBSSxHQUFHLE9BQU8sUUFBUSxJQUFJLEdBQUc7QUFBQSxNQUNsRDtBQUVBLFVBQUksUUFBUSxTQUFTLEdBQUc7QUFFdEIsaUJBQVMsSUFBSSxHQUFHLEtBQUssR0FBRyxLQUFLO0FBQzNCLGNBQUksY0FBYyxhQUFhLENBQUMsRUFBRTtBQUNsQyxjQUFJLGFBQWEsTUFBTSxJQUFJLE1BQU0sT0FBTztBQUN4QyxjQUFJLFdBQVc7QUFDZixjQUFJLFVBQVU7QUFDZCxtQkFBUyxJQUFJLEdBQUcsSUFBSSxRQUFRLFFBQVEsS0FBSztBQUN2QyxrQkFBTSxPQUFPLFFBQVEsQ0FBQztBQUN0QixrQkFBTSxNQUFNLEtBQUssU0FBUyxXQUFXLEtBQUssT0FBTyxDQUFDLElBQUksS0FBSyxZQUFZLENBQUM7QUFDeEUsa0JBQU0sSUFBSSxTQUFTLEtBQUssSUFBSTtBQUM1QixrQkFBTSxJQUFJLFFBQVEsR0FBRztBQUNyQixnQkFBSSxNQUFNLEVBQUcsS0FBSSxPQUFPLEdBQUcsQ0FBQztBQUFBLGdCQUN2QixLQUFJLE9BQU8sR0FBRyxDQUFDO0FBQUEsVUFDdEI7QUFDQSxjQUFJLE9BQU87QUFBQSxRQUNiO0FBR0EsWUFBSSxLQUFLLFNBQVMsVUFBVTtBQUMxQixjQUFJLEtBQUs7QUFDVCxjQUFJLGNBQWM7QUFDbEIsY0FBSSxZQUFZLElBQUk7QUFDcEIsY0FBSSxZQUFZLENBQUMsSUFBSSxLQUFLLElBQUksR0FBRyxDQUFDO0FBQ2xDLGNBQUksVUFBVTtBQUNkLG1CQUFTLElBQUksR0FBRyxJQUFJLFFBQVEsUUFBUSxLQUFLO0FBQ3ZDLGtCQUFNLE9BQU8sUUFBUSxDQUFDO0FBQ3RCLGtCQUFNLElBQUksU0FBUyxLQUFLLElBQUk7QUFDNUIsa0JBQU0sSUFBSSxRQUFRLEtBQUssY0FBYztBQUNyQyxnQkFBSSxNQUFNLEVBQUcsS0FBSSxPQUFPLEdBQUcsQ0FBQztBQUFBLGdCQUN2QixLQUFJLE9BQU8sR0FBRyxDQUFDO0FBQUEsVUFDdEI7QUFDQSxjQUFJLE9BQU87QUFDWCxjQUFJLFFBQVE7QUFBQSxRQUNkO0FBR0EsY0FBTSxPQUFPLFFBQVEsUUFBUSxTQUFTLENBQUM7QUFDdkMsY0FBTSxLQUFLLFNBQVMsS0FBSyxJQUFJO0FBQzdCLFlBQUksY0FBYztBQUNsQixZQUFJLFlBQVksSUFBSTtBQUNwQixZQUFJLFVBQVU7QUFDZCxZQUFJLE9BQU8sSUFBSSxJQUFJO0FBQ25CLFlBQUksT0FBTyxJQUFJLE9BQU8sS0FBSztBQUMzQixZQUFJLE9BQU87QUFBQSxNQUNiO0FBRUEsVUFBSSxRQUFRO0FBQUEsSUFDZDtBQUFBLEVBQ0Y7OztBQ3ZJTyxNQUFNLGVBQU4sY0FBMkIsc0JBQXVCO0FBQUEsSUFDL0M7QUFBQSxJQUNBLGVBQStCO0FBQUEsSUFFL0I7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFFQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFFQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBRUE7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBRVIsY0FBYztBQUNaLFlBQU07QUFFTixZQUFNLGNBQWMsU0FBUyxlQUFlLGdCQUFnQjtBQUM1RCxXQUFLLFFBQVEsSUFBSSxjQUFjLFdBQVc7QUFFMUMsV0FBSyxTQUFTLFNBQVMsZUFBZSxXQUFXO0FBQ2pELFdBQUssWUFBWSxTQUFTLGVBQWUsVUFBVTtBQUNuRCxXQUFLLGFBQWEsU0FBUyxlQUFlLFdBQVc7QUFDckQsV0FBSyxZQUFZLFNBQVMsZUFBZSxVQUFVO0FBQ25ELFdBQUssU0FBUyxTQUFTLGVBQWUsVUFBVTtBQUNoRCxXQUFLLFlBQVksU0FBUyxlQUFlLGFBQWE7QUFDdEQsV0FBSyxhQUFhLFNBQVMsZUFBZSxjQUFjO0FBQ3hELFdBQUssV0FBVyxTQUFTLGVBQWUsY0FBYztBQUV0RCxXQUFLLFdBQVcsU0FBUyxlQUFlLFNBQVM7QUFDakQsV0FBSyxZQUFZLFNBQVMsZUFBZSxVQUFVO0FBQ25ELFdBQUssY0FBYyxTQUFTLGVBQWUsWUFBWTtBQUN2RCxXQUFLLGFBQWEsU0FBUyxlQUFlLFdBQVc7QUFDckQsV0FBSyxXQUFXLFNBQVMsZUFBZSxTQUFTO0FBQ2pELFdBQUssVUFBVSxTQUFTLGVBQWUsUUFBUTtBQUUvQyxXQUFLLGlCQUFpQixTQUFTLGVBQWUsZUFBZTtBQUM3RCxXQUFLLGtCQUFrQixTQUFTLGVBQWUsZ0JBQWdCO0FBQy9ELFdBQUssY0FBYyxTQUFTLGVBQWUsWUFBWTtBQUN2RCxXQUFLLGlCQUFpQixTQUFTLGVBQWUsZUFBZTtBQUU3RCxXQUFLLFlBQVksTUFBTSxLQUFLLFNBQVMsaUJBQWlCLG9CQUFvQixDQUFDO0FBQzNFLFdBQUssZ0JBQWdCLE1BQU0sS0FBSyxTQUFTLGlCQUFpQix3QkFBd0IsQ0FBQztBQUNuRixXQUFLLGNBQWMsTUFBTSxLQUFLLFNBQVMsaUJBQWlCLHNCQUFzQixDQUFDO0FBRS9FLFdBQUssV0FBVztBQUFBLElBQ2xCO0FBQUEsSUFFUSxhQUFtQjtBQUN6QixlQUFTLGVBQWUsV0FBVyxHQUFHLGlCQUFpQixTQUFTLE1BQU0sS0FBSyxLQUFLLE9BQU8sQ0FBQztBQUN4RixXQUFLLFVBQVUsaUJBQWlCLFNBQVMsTUFBTSxLQUFLLEtBQUssWUFBWSxDQUFDO0FBQ3RFLGVBQVMsZUFBZSxVQUFVLEdBQUcsaUJBQWlCLFNBQVMsTUFBTSxLQUFLLEtBQUssTUFBTSxDQUFDO0FBQ3RGLFdBQUssV0FBVyxpQkFBaUIsU0FBUyxNQUFNLEtBQUssS0FBSyxhQUFhLENBQUM7QUFDeEUsZUFBUyxlQUFlLFdBQVcsR0FBRyxpQkFBaUIsU0FBUyxNQUFNLEtBQUssS0FBSyxPQUFPLENBQUM7QUFDeEYsV0FBSyxVQUFVLGlCQUFpQixTQUFTLE1BQU0sS0FBSyxLQUFLLFlBQVksQ0FBQztBQUd0RSxlQUFTLGVBQWUsVUFBVSxHQUFHLGlCQUFpQixTQUFTLE1BQU07QUFDbkUsYUFBSyxZQUFZLFVBQVUsT0FBTyxRQUFRO0FBQUEsTUFDNUMsQ0FBQztBQUNELGVBQVMsZUFBZSxnQkFBZ0IsR0FBRyxpQkFBaUIsU0FBUyxNQUFNO0FBQ3pFLGFBQUssWUFBWSxVQUFVLElBQUksUUFBUTtBQUFBLE1BQ3pDLENBQUM7QUFHRCxlQUFTLGVBQWUsZ0JBQWdCLEdBQUcsaUJBQWlCLFNBQVMsTUFBTTtBQUN6RSxhQUFLLGVBQWUsVUFBVSxJQUFJLFFBQVE7QUFDMUMsYUFBSyxLQUFLLE9BQU87QUFBQSxNQUNuQixDQUFDO0FBQ0QsZUFBUyxlQUFlLG1CQUFtQixHQUFHLGlCQUFpQixTQUFTLE1BQU07QUFDNUUsYUFBSyxlQUFlLFVBQVUsSUFBSSxRQUFRO0FBQUEsTUFDNUMsQ0FBQztBQUdELFlBQU0sWUFBWSxTQUFTLGVBQWUsbUJBQW1CO0FBQzdELFlBQU0sU0FBUyxTQUFTLGVBQWUsZ0JBQWdCO0FBQ3ZELGdCQUFVLGlCQUFpQixTQUFTLE1BQU07QUFDeEMsa0JBQVUsVUFBVSxJQUFJLFFBQVE7QUFDaEMsZUFBTyxVQUFVLE9BQU8sUUFBUTtBQUNoQyxhQUFLLE1BQU0sUUFBUSxRQUFRO0FBQUEsTUFDN0IsQ0FBQztBQUNELGFBQU8saUJBQWlCLFNBQVMsTUFBTTtBQUNyQyxlQUFPLFVBQVUsSUFBSSxRQUFRO0FBQzdCLGtCQUFVLFVBQVUsT0FBTyxRQUFRO0FBQ25DLGFBQUssTUFBTSxRQUFRLFdBQVc7QUFBQSxNQUNoQyxDQUFDO0FBR0QsV0FBSyxTQUFTLGlCQUFpQixTQUFTLE1BQU0sS0FBSyxLQUFLLFdBQVcsQ0FBQztBQUdwRSxpQkFBVyxPQUFPLEtBQUssV0FBVztBQUNoQyxZQUFJLGlCQUFpQixTQUFTLE1BQU07QUFDbEMsZ0JBQU0sTUFBTSxPQUFPLElBQUksUUFBUSxFQUFFO0FBQ2pDLGVBQUssS0FBSyxTQUFTLEdBQUc7QUFBQSxRQUN4QixDQUFDO0FBQUEsTUFDSDtBQUdBLGlCQUFXLE9BQU8sS0FBSyxlQUFlO0FBQ3BDLFlBQUksaUJBQWlCLFNBQVMsTUFBTTtBQUNsQyxnQkFBTSxPQUFPLElBQUksUUFBUTtBQUN6QixlQUFLLEtBQUssZ0JBQWdCLElBQUk7QUFBQSxRQUNoQyxDQUFDO0FBQUEsTUFDSDtBQUdBLGlCQUFXLE9BQU8sS0FBSyxhQUFhO0FBQ2xDLFlBQUksaUJBQWlCLFNBQVMsTUFBTTtBQUNsQyxnQkFBTSxNQUFNLElBQUksUUFBUTtBQUN4QixnQkFBTSxJQUFJLFFBQVEsUUFBUSxRQUFTLE9BQU8sR0FBRztBQUM3QyxlQUFLLEtBQUssY0FBYyxDQUFDO0FBQUEsUUFDM0IsQ0FBQztBQUFBLE1BQ0g7QUFHQSxXQUFLLFlBQVksaUJBQWlCLFNBQVMsTUFBTTtBQUMvQyxjQUFNLE1BQU0sT0FBTyxLQUFLLFlBQVksS0FBSztBQUN6QyxhQUFLLFNBQVMsY0FBYyxHQUFHLEdBQUc7QUFDbEMsYUFBSyxLQUFLLFVBQVUsR0FBRztBQUFBLE1BQ3pCLENBQUM7QUFDRCxXQUFLLFdBQVcsaUJBQWlCLFNBQVMsTUFBTTtBQUM5QyxjQUFNLE1BQU0sT0FBTyxLQUFLLFdBQVcsS0FBSztBQUN4QyxhQUFLLFFBQVEsY0FBYyxHQUFHLEdBQUc7QUFDakMsYUFBSyxLQUFLLGtCQUFrQixHQUFHO0FBQUEsTUFDakMsQ0FBQztBQUVELGFBQU8saUJBQWlCLFVBQVUsTUFBTSxLQUFLLE1BQU0sT0FBTyxDQUFDO0FBQUEsSUFDN0Q7QUFBQSxJQUVPLGNBQW9CO0FBQ3pCLFdBQUssTUFBTSxPQUFPO0FBQUEsSUFDcEI7QUFBQSxJQUVPLFVBQVUsU0FBd0I7QUFDdkMsV0FBSyxlQUFlLFVBQVUsT0FBTyxVQUFVLENBQUMsT0FBTztBQUN2RCxlQUFTLGVBQWUsVUFBVSxHQUFHLFVBQVUsT0FBTyxVQUFVLE9BQU87QUFDdkUsVUFBSSxDQUFDLFNBQVM7QUFDWixhQUFLLE1BQU0sT0FBTztBQUFBLE1BQ3BCO0FBQUEsSUFDRjtBQUFBLElBRU8saUJBQWlCLEtBQXFCLFNBQTZCO0FBQ3hFLFlBQU0sVUFBVSxJQUFJLElBQUksU0FBUyxVQUFVLGVBQWUsQ0FBQztBQUMzRCxZQUFNLFVBQVUsUUFBUSxhQUFhLE9BQU8sYUFBYSxRQUFRLFNBQVMsZUFBZSxDQUFDLEtBQUs7QUFDL0YsV0FBSyxnQkFBZ0IsY0FBYyxHQUFHLE9BQU8sZ0JBQWdCLElBQUksU0FBUyxXQUFXLGVBQWUsQ0FBQyxJQUFJLE9BQU87QUFBQSxJQUNsSDtBQUFBLElBRU8sZ0JBQWdCLE1BQXNCLEtBQTJCO0FBQ3RFLFdBQUssZUFBZTtBQUNwQixpQkFBVyxPQUFPLEtBQUssYUFBYTtBQUNsQyxjQUFNLFFBQVEsT0FBTyxJQUFJLE1BQU0sSUFBSSxRQUFRO0FBQzNDLFlBQUksVUFBVSxPQUFPLFVBQVUsS0FBSztBQUFBLE1BQ3RDO0FBQ0EsV0FBSyxZQUFZLEdBQUc7QUFBQSxJQUN0QjtBQUFBLElBRU8sWUFBWSxLQUEyQjtBQUM1QyxZQUFNLE1BQU0sS0FBSyxpQkFBaUIsUUFBUSxJQUFJLEtBQUs7QUFDbkQsWUFBTSxTQUFTLElBQUksU0FBUyxNQUFNLEdBQUc7QUFDckMsV0FBSyxZQUFZLFFBQVEsT0FBTyxPQUFPLFlBQVk7QUFDbkQsV0FBSyxTQUFTLGNBQWMsR0FBRyxPQUFPLFlBQVk7QUFDbEQsV0FBSyxXQUFXLFFBQVEsT0FBTyxPQUFPLFdBQVc7QUFDakQsV0FBSyxRQUFRLGNBQWMsR0FBRyxPQUFPLFdBQVc7QUFBQSxJQUNsRDtBQUFBLElBRU8sYUFBYSxXQUFvQixPQUFvQjtBQUMxRCxXQUFLLFVBQVUsWUFBWSxZQUFZLDJCQUEyQjtBQUNsRSxXQUFLLFVBQVUsVUFBVSxPQUFPLGVBQWUsQ0FBQyxTQUFTO0FBQ3pELFdBQUssVUFBVSxVQUFVLE9BQU8sYUFBYSxTQUFTO0FBQ3RELFdBQUssV0FBVyxjQUFjLEdBQUcsS0FBSztBQUN0QyxXQUFLLFdBQVcsVUFBVSxPQUFPLGNBQWMsVUFBVSxDQUFDO0FBQUEsSUFDNUQ7QUFBQSxJQUVPLFNBQVMsT0FBc0I7QUFDcEMsV0FBSyxVQUFVLGNBQWMsUUFBUSxVQUFVO0FBQy9DLFdBQUssVUFBVSxVQUFVLE9BQU8sYUFBYSxLQUFLO0FBQUEsSUFDcEQ7QUFBQSxJQUVPLGFBQWEsS0FBMkI7QUFDN0MsWUFBTSxNQUFNLElBQUksU0FBUztBQUN6QixXQUFLLFNBQVMsVUFBVSxPQUFPLE1BQU0sR0FBRztBQUN4QyxXQUFLLFVBQVUsY0FBYyxNQUFNLG9CQUFvQjtBQUV2RCxpQkFBVyxPQUFPLEtBQUssV0FBVztBQUNoQyxZQUFJLFVBQVUsT0FBTyxVQUFVLE9BQU8sSUFBSSxRQUFRLEVBQUUsTUFBTSxJQUFJLFNBQVMsUUFBUTtBQUFBLE1BQ2pGO0FBRUEsaUJBQVcsT0FBTyxLQUFLLGVBQWU7QUFDcEMsWUFBSSxVQUFVLE9BQU8sVUFBVSxJQUFJLFFBQVEsV0FBVyxJQUFJLFNBQVMsU0FBUztBQUFBLE1BQzlFO0FBRUEsV0FBSyxZQUFZLEdBQUc7QUFBQSxJQUN0QjtBQUFBLElBRU8sZ0JBQWdCLEtBQTJCO0FBQ2hELFlBQU0sUUFBUSxPQUFPLElBQUksSUFBSSxFQUFFLFNBQVMsR0FBRyxHQUFHO0FBQzlDLFdBQUssT0FBTyxjQUFjLElBQUksS0FBSyxNQUFNLFdBQVc7QUFFcEQsWUFBTSxhQUFhLElBQUksU0FBUztBQUNoQyxZQUFNLFVBQ0osSUFBSSxhQUFhLGFBQWEsT0FDMUIsYUFDQSxJQUFJLGFBQWEsYUFDZixhQUNBO0FBQ1IsV0FBSyxPQUFPLFlBQVksZ0JBQWdCLE9BQU8sTUFBTSxJQUFJLFVBQVUsZUFBZSxDQUFDLG9DQUFvQyxhQUFhLEtBQU0sUUFBUSxDQUFDLENBQUM7QUFFcEosWUFBTSxVQUFVLEtBQUssTUFBTSxJQUFJLG1CQUFtQixJQUFJLEVBQUUsSUFBSTtBQUM1RCxXQUFLLFVBQVUsY0FBYyxHQUFHLFFBQVEsUUFBUSxDQUFDLENBQUM7QUFDbEQsV0FBSyxVQUFVLFlBQVksV0FBVyxXQUFXLEtBQUssYUFBYSxXQUFXLEtBQUssYUFBYSxTQUFTO0FBRXpHLFlBQU0sS0FBSyxJQUFJLGlCQUFpQjtBQUNoQyxXQUFLLFdBQVcsY0FBYyxHQUFHLEdBQUcsUUFBUSxDQUFDLENBQUM7QUFDOUMsV0FBSyxXQUFXLFlBQVksV0FBVyxNQUFNLE1BQU0sYUFBYSxNQUFNLE1BQU0sYUFBYSxTQUFTO0FBRWxHLFdBQUssU0FBUyxjQUFjLElBQUk7QUFDaEMsV0FBSyxTQUFTLFVBQVUsT0FBTyxlQUFlLGNBQWM7QUFDNUQsVUFBSSxJQUFJLHdCQUF3QixPQUFRLE1BQUssU0FBUyxVQUFVLElBQUksYUFBYTtBQUNqRixVQUFJLElBQUksd0JBQXdCLFFBQVMsTUFBSyxTQUFTLFVBQVUsSUFBSSxjQUFjO0FBRW5GLFdBQUssTUFBTSxPQUFPLElBQUksT0FBTztBQUFBLElBQy9CO0FBQUEsSUFFTyxZQUFZLFFBQXlCO0FBQzFDLFlBQU0sUUFBUSxTQUFTLGVBQWUsZUFBZTtBQUNyRCxZQUFNLFFBQVEsU0FBUyxlQUFlLGVBQWU7QUFDckQsWUFBTSxPQUFPLFNBQVMsZUFBZSxjQUFjO0FBQ25ELFlBQU0sT0FBTyxTQUFTLGVBQWUsVUFBVTtBQUMvQyxZQUFNLFVBQVUsU0FBUyxlQUFlLGFBQWE7QUFDckQsWUFBTSxVQUFVLFNBQVMsZUFBZSxhQUFhO0FBQ3JELFlBQU0sS0FBSyxTQUFTLGVBQWUsY0FBYztBQUVqRCxZQUFNLGNBQWMsT0FBTyxTQUFTLDZCQUE2QjtBQUNqRSxZQUFNLGNBQWMsT0FBTztBQUMzQixZQUFNLFlBQVksY0FBYyxPQUFPLFNBQVMsS0FBSyxPQUFPO0FBQzVELFdBQUssY0FBYyxPQUFPO0FBRTFCLFdBQUssY0FBYyxJQUFJLE9BQU8sVUFBVSxlQUFlLENBQUM7QUFDeEQsV0FBSyxZQUFZLE9BQU8sT0FBTyxhQUFhLE9BQU8sYUFBYSxhQUFhLFNBQVM7QUFDdEYsY0FBUSxjQUNOLE9BQU8sY0FBYyxJQUNqQixJQUFJLE9BQU8sVUFBVSxTQUFTLE9BQU8sYUFBYSxlQUFlLENBQUMsVUFDbEUsSUFBSSxLQUFLLElBQUksT0FBTyxVQUFVLENBQUM7QUFFckMsY0FBUSxjQUFjLEdBQUcsT0FBTyxnQkFBZ0IsUUFBUSxDQUFDLENBQUM7QUFDMUQsY0FBUSxZQUFZLE9BQU8sT0FBTyxtQkFBbUIsS0FBSyxhQUFhLFNBQVM7QUFFaEYsU0FBRyxjQUFjLEdBQUcsT0FBTyxjQUFjLFFBQVEsQ0FBQyxDQUFDO0FBQ25ELFNBQUcsWUFBWSxPQUFPLE9BQU8saUJBQWlCLE1BQU0sYUFBYSxPQUFPLGlCQUFpQixNQUFNLGFBQWEsU0FBUztBQUVySCxXQUFLLGVBQWUsVUFBVSxPQUFPLFFBQVE7QUFBQSxJQUMvQztBQUFBLElBRU8sY0FBb0I7QUFDekIsV0FBSyxlQUFlLFVBQVUsSUFBSSxRQUFRO0FBQUEsSUFDNUM7QUFBQSxFQUNGOzs7QVA3UkEsTUFBTSxrQkFBZ0M7QUFBQSxJQUNwQyxVQUFVO0FBQUEsSUFDVixpQkFBaUI7QUFBQSxJQUNqQixlQUFlO0FBQUEsSUFDZixZQUFZO0FBQUEsRUFDZDtBQUVBLGlCQUFlLFlBQTJCO0FBRXhDLFFBQUksU0FBUyxTQUFTLFNBQVMsTUFBTSxPQUFPO0FBQzFDLFlBQU0sU0FBUyxNQUFNO0FBQUEsSUFDdkI7QUFFQSxVQUFNLE1BQU0sSUFBSSxlQUFlO0FBQy9CLFVBQU0sS0FBSyxJQUFJLGFBQWE7QUFDNUIsVUFBTSxRQUFRLFlBQVk7QUFBQSxNQUN4QixXQUFXO0FBQUEsTUFDWCxXQUFXO0FBQUEsTUFDWCxnQkFBZ0I7QUFBQSxJQUNsQixDQUFDO0FBRUQsUUFBSSxVQUF3QixNQUFNLFVBQXdCLG9CQUFvQixlQUFlO0FBQzdGLFFBQUksQ0FBQyxXQUFXLE9BQU8sWUFBWSxVQUFVO0FBQzNDLGdCQUFVLEVBQUUsR0FBRyxnQkFBZ0I7QUFBQSxJQUNqQztBQUVBLFFBQUksU0FBMkM7QUFDL0MsUUFBSSxZQUFZO0FBQ2hCLFFBQUksUUFBZTtBQUNuQixRQUFJLGVBQStCO0FBQ25DLFFBQUksa0JBQWtCO0FBQ3RCLFFBQUksY0FBYztBQUVsQixVQUFNLFFBQVEsSUFBSSxlQUFlO0FBRWpDLFVBQU0saUJBQWlCLFlBQVk7QUFDakMsWUFBTSxPQUFPO0FBQ2IsVUFBSSxDQUFDLGFBQWE7QUFDaEIsc0JBQWM7QUFDZCxjQUFNLE1BQU0sS0FBSztBQUFBLFVBQ2YsS0FBSztBQUFBLFVBQ0wsTUFBTTtBQUFBLFVBQ04sVUFBVTtBQUFBLFVBQ1YsUUFBUTtBQUFBLFVBQ1IsT0FBTztBQUFBLFVBQ1AsT0FBTztBQUFBLFVBQ1AsU0FBUztBQUFBLFVBQ1QsTUFBTTtBQUFBLFFBQ1IsQ0FBQztBQUFBLE1BQ0g7QUFDQSxZQUFNLFFBQVEsT0FBTyxFQUFFLE1BQU0sTUFBTSxRQUFRLEtBQUssUUFBUSxJQUFJLENBQUM7QUFBQSxJQUMvRDtBQUVBLFVBQU0saUJBQWlCLE1BQU07QUFDM0IsVUFBSSxDQUFDLE9BQU8sS0FBTTtBQUNsQixhQUFPLEtBQUssUUFBUTtBQUFBLFFBQ2xCO0FBQUEsUUFDQSxNQUFNLElBQUk7QUFBQSxRQUNWLFVBQVU7QUFBQSxRQUNWLE9BQU8sS0FBSyxJQUFJLEdBQUcsS0FBSyxNQUFNLElBQUksU0FBUyxZQUFZLElBQUksU0FBUyxDQUFDO0FBQUEsUUFDckUsT0FBTyxJQUFJLE1BQU0sT0FBTyxDQUFDLE1BQU0sRUFBRSxVQUFVLFVBQVUsRUFBRTtBQUFBLFFBQ3ZELFdBQVcsSUFBSTtBQUFBLFFBQ2YsWUFBWSxJQUFJLFNBQVM7QUFBQSxRQUN6QixpQkFBaUIsS0FBSyxNQUFNLElBQUksbUJBQW1CLElBQUksRUFBRSxJQUFJO0FBQUEsUUFDN0QsZUFBZSxJQUFJLGlCQUFpQjtBQUFBLFFBQ3BDLFlBQVksSUFBSSxTQUFTO0FBQUEsUUFDekIsVUFBVSxJQUFJLFNBQVM7QUFBQSxRQUN2QixXQUFXLElBQUksU0FBUztBQUFBLFFBQ3hCO0FBQUEsUUFDQSxRQUFRLEVBQUUsR0FBRyxLQUFLLEdBQUcsSUFBSTtBQUFBLE1BQzNCO0FBQUEsSUFDRjtBQUVBLFVBQU0saUJBQWlCLE1BQU07QUFDM0IsVUFBSSxJQUFJLFdBQVcsRUFBRztBQUN0QixZQUFNLE9BQU8sSUFBSSxTQUFTO0FBQzFCLFNBQUcsZ0JBQWdCLEdBQUc7QUFDdEIsWUFBTSxtQkFBbUIsSUFBSTtBQUc3QixZQUFNLGNBQWMsSUFBSSxNQUFNLEtBQUssQ0FBQyxNQUFNLEVBQUUsVUFBVSxVQUFVO0FBQ2hFLFlBQU0sZUFBZSxJQUFJLE1BQU0sS0FBSyxDQUFDLE1BQU0sRUFBRSxVQUFVLFdBQVc7QUFDbEUsVUFBSSxhQUFhO0FBQ2YsY0FBTSxRQUFRLFNBQVMsRUFBRSxRQUFRLE1BQU0sVUFBVSxJQUFJLENBQUM7QUFBQSxNQUN4RCxXQUFXLGNBQWM7QUFDdkIsY0FBTSxRQUFRLFNBQVMsRUFBRSxRQUFRLE1BQU0sVUFBVSxJQUFJLENBQUM7QUFBQSxNQUN4RCxPQUFPO0FBQ0wsY0FBTSxRQUFRLFFBQVEsRUFBRSxRQUFRLEtBQUssVUFBVSxJQUFJLENBQUM7QUFBQSxNQUN0RDtBQUVBLFVBQUksSUFBSSxXQUFXLEdBQUc7QUFDcEIsb0JBQVk7QUFDWixpQkFBUztBQUNULFdBQUcsYUFBYSxXQUFXLEtBQUs7QUFDaEMsY0FBTSxTQUFTLElBQUksWUFBWTtBQUMvQixjQUFNLFFBQVEsT0FBTyxTQUFTLFlBQVksUUFBUSxFQUFFLFFBQVEsS0FBSyxDQUFDO0FBQ2xFLFdBQUcsWUFBWSxNQUFNO0FBR3JCLGdCQUFRLGlCQUFpQjtBQUN6QixZQUFJLE9BQU8sUUFBUTtBQUNqQixrQkFBUSxjQUFjO0FBQ3RCLGNBQUksUUFBUSxhQUFhLFFBQVEsT0FBTyxZQUFZLFFBQVEsVUFBVTtBQUNwRSxvQkFBUSxXQUFXLE9BQU87QUFBQSxVQUM1QjtBQUFBLFFBQ0Y7QUFDQSxnQkFBUSxrQkFBa0IsS0FBSyxJQUFJLFFBQVEsaUJBQWlCLE9BQU8sZUFBZTtBQUNsRixhQUFLLFVBQVUsb0JBQW9CLE9BQU87QUFDMUMsV0FBRyxpQkFBaUIsS0FBSyxPQUFPO0FBQUEsTUFDbEM7QUFFQSxxQkFBZTtBQUFBLElBQ2pCO0FBRUEsVUFBTSxXQUFXLE1BQU07QUFDckIsV0FBSyxlQUFlO0FBQ3BCLFlBQU0sUUFBUSxVQUFVLEVBQUUsUUFBUSxJQUFJLENBQUM7QUFDdkMsZUFBUztBQUNULGtCQUFZO0FBQ1osd0JBQWtCO0FBQ2xCLFNBQUcsVUFBVSxLQUFLO0FBQ2xCLFNBQUcsWUFBWTtBQUNmLFNBQUcsYUFBYSxXQUFXLEtBQUs7QUFDaEMsU0FBRyxZQUFZO0FBQ2YsU0FBRyxnQkFBZ0IsR0FBRztBQUN0QixxQkFBZTtBQUFBLElBQ2pCO0FBRUEsVUFBTSxXQUFXLE1BQU07QUFDckIsWUFBTSxRQUFRLFVBQVUsRUFBRSxRQUFRLElBQUksQ0FBQztBQUN2QyxVQUFJLE1BQU0sSUFBSTtBQUNkLFlBQU0sY0FBYztBQUNwQixlQUFTO0FBQ1Qsa0JBQVk7QUFDWix3QkFBa0I7QUFDbEIsU0FBRyxZQUFZO0FBQ2YsU0FBRyxhQUFhLFdBQVcsS0FBSztBQUNoQyxTQUFHLGFBQWEsR0FBRztBQUNuQixTQUFHLGdCQUFnQixHQUFHO0FBQ3RCLHFCQUFlO0FBQUEsSUFDakI7QUFFQSxVQUFNLGFBQWEsQ0FBQyxTQUF5QjtBQUMzQyxxQkFBZTtBQUNmLFlBQU0sZ0JBQWdCLElBQUk7QUFDMUIsU0FBRyxnQkFBZ0IsTUFBTSxHQUFHO0FBQzVCLFlBQU0sUUFBUSxRQUFRLEVBQUUsUUFBUSxNQUFNLFVBQVUsR0FBRyxDQUFDO0FBQUEsSUFDdEQ7QUFFQSxVQUFNO0FBQUEsTUFDSjtBQUFBLE1BQ0EsQ0FBQyxXQUFXLFdBQVcsTUFBTTtBQUFBLE1BQzdCLE1BQU07QUFDSixXQUFHLGlCQUFpQixLQUFLLE9BQU87QUFDaEMsV0FBRyxhQUFhLEdBQUc7QUFDbkIsV0FBRyxhQUFhLFdBQVcsS0FBSztBQUNoQyxXQUFHLFNBQVMsTUFBTSxRQUFRLENBQUM7QUFDM0IsV0FBRyxZQUFZO0FBQ2YsV0FBRyxnQkFBZ0IsR0FBRztBQUN0Qix1QkFBZTtBQUFBLE1BQ2pCO0FBQUEsSUFDRjtBQUdBLE9BQUcsR0FBRyxTQUFTLFFBQVE7QUFDdkIsT0FBRyxHQUFHLGNBQWMsTUFBTTtBQUN4QixXQUFLLGVBQWU7QUFDcEIsVUFBSSxXQUFXLFNBQVM7QUFDdEIsaUJBQVM7QUFDVDtBQUFBLE1BQ0Y7QUFDQSxVQUFJLElBQUksV0FBVyxHQUFHO0FBQ3BCLGlCQUFTO0FBQ1Qsb0JBQVk7QUFDWixXQUFHLGFBQWEsV0FBVyxLQUFLO0FBQ2hDLHVCQUFlO0FBQ2Y7QUFBQSxNQUNGO0FBQ0Esa0JBQVksQ0FBQztBQUNiLFlBQU0sUUFBUSxVQUFVLEVBQUUsUUFBUSxLQUFLLENBQUM7QUFDeEMsU0FBRyxhQUFhLFdBQVcsS0FBSztBQUNoQyxxQkFBZTtBQUFBLElBQ2pCLENBQUM7QUFFRCxPQUFHLEdBQUcsUUFBUSxNQUFNO0FBQ2xCLFdBQUssZUFBZTtBQUNwQixVQUFJLFdBQVcsU0FBUztBQUN0QixpQkFBUztBQUNULFdBQUcsVUFBVSxLQUFLO0FBQUEsTUFDcEI7QUFDQSxrQkFBWTtBQUNaLFNBQUcsYUFBYSxXQUFXLEtBQUs7QUFDaEMscUJBQWU7QUFBQSxJQUNqQixDQUFDO0FBRUQsT0FBRyxHQUFHLGVBQWUsTUFBTTtBQUN6QixjQUFRLFVBQVUsSUFBSSxJQUFJO0FBQzFCLFlBQU0sUUFBUSxRQUFRLEVBQUUsUUFBUSxJQUFJLENBQUM7QUFDckMsU0FBRyxhQUFhLFdBQVcsS0FBSztBQUFBLElBQ2xDLENBQUM7QUFFRCxPQUFHLEdBQUcsU0FBUyxRQUFRO0FBRXZCLE9BQUcsR0FBRyxjQUFjLE1BQU07QUFDeEIsV0FBSyxlQUFlO0FBQ3BCLFlBQU0sV0FBVztBQUNqQixTQUFHLFNBQVMsTUFBTSxRQUFRLENBQUM7QUFBQSxJQUM3QixDQUFDO0FBRUQsT0FBRyxHQUFHLGFBQWEsTUFBTTtBQUN2QixXQUFLLGVBQWU7QUFDcEIsVUFBSSxTQUFTLGFBQWEsQ0FBQyxJQUFJLFNBQVM7QUFDeEMsWUFBTSxRQUFRLFVBQVUsRUFBRSxRQUFRLEtBQUssQ0FBQztBQUN4QyxTQUFHLGFBQWEsR0FBRztBQUNuQixxQkFBZTtBQUFBLElBQ2pCLENBQUM7QUFFRCxPQUFHLEdBQUcsU0FBUyxDQUFDLE9BQU87QUFDckIsV0FBSyxlQUFlO0FBQ3BCLFVBQUksU0FBUyxXQUFXO0FBQ3hCLFlBQU0sUUFBUSxRQUFRLEVBQUUsUUFBUSxLQUFLLENBQUM7QUFDdEMsU0FBRyxhQUFhLEdBQUc7QUFDbkIscUJBQWU7QUFBQSxJQUNqQixDQUFDO0FBRUQsT0FBRyxHQUFHLGdCQUFnQixDQUFDLFNBQVM7QUFDOUIsV0FBSyxlQUFlO0FBQ3BCLFVBQUksU0FBUyxZQUFZO0FBQ3pCLFlBQU0sUUFBUSxVQUFVLEVBQUUsUUFBUSxJQUFJLENBQUM7QUFDdkMsU0FBRyxhQUFhLEdBQUc7QUFDbkIscUJBQWU7QUFBQSxJQUNqQixDQUFDO0FBRUQsT0FBRyxHQUFHLGNBQWMsQ0FBQyxTQUFTLFdBQVcsSUFBSSxDQUFDO0FBRTlDLE9BQUcsR0FBRyxVQUFVLENBQUMsUUFBUTtBQUN2QixVQUFJLGlCQUFpQixPQUFPO0FBQzFCLG1CQUFXLEtBQUssSUFBSSxTQUFTLE1BQU8sR0FBRSxlQUFlO0FBQUEsTUFDdkQsT0FBTztBQUNMLFlBQUksU0FBUyxNQUFNLFlBQVksRUFBRSxlQUFlO0FBQUEsTUFDbEQ7QUFDQSxxQkFBZTtBQUFBLElBQ2pCLENBQUM7QUFFRCxPQUFHLEdBQUcsa0JBQWtCLENBQUMsUUFBUTtBQUMvQixVQUFJLGlCQUFpQixPQUFPO0FBQzFCLG1CQUFXLEtBQUssSUFBSSxTQUFTLE1BQU8sR0FBRSxjQUFjO0FBQUEsTUFDdEQsT0FBTztBQUNMLFlBQUksU0FBUyxNQUFNLFlBQVksRUFBRSxjQUFjO0FBQUEsTUFDakQ7QUFDQSxxQkFBZTtBQUFBLElBQ2pCLENBQUM7QUFHRCxXQUFPLGlCQUFpQixXQUFXLENBQUMsT0FBTztBQUN6QyxVQUFJLEdBQUcsa0JBQWtCLGlCQUFrQjtBQUMzQyxVQUFJLEdBQUcsU0FBUyxTQUFTO0FBQ3ZCLFdBQUcsZUFBZTtBQUNsQixXQUFHLEtBQUssWUFBWTtBQUFBLE1BQ3RCLFdBQVcsR0FBRyxTQUFTLGNBQWM7QUFDbkMsV0FBRyxlQUFlO0FBQ2xCLFdBQUcsS0FBSyxNQUFNO0FBQUEsTUFDaEIsV0FBVyxHQUFHLFNBQVMsUUFBUTtBQUM3QixXQUFHLEtBQUssV0FBVztBQUFBLE1BQ3JCLFdBQVcsR0FBRyxTQUFTLFFBQVE7QUFDN0IsV0FBRyxLQUFLLFlBQVk7QUFBQSxNQUN0QjtBQUFBLElBQ0YsQ0FBQztBQUdELFVBQU0sYUFBYSxJQUFJLGVBQUFDLFFBQU8sS0FBSztBQUFBLE1BQ2pDLE1BQU0sZUFBQUEsUUFBTztBQUFBLE1BQ2IsUUFBUTtBQUFBLE1BQ1IsaUJBQWlCO0FBQUEsTUFDakIsT0FBTztBQUFBLFFBQ0wsTUFBTSxlQUFBQSxRQUFPLE1BQU07QUFBQSxRQUNuQixPQUFPLE9BQU87QUFBQSxRQUNkLFFBQVEsT0FBTztBQUFBLE1BQ2pCO0FBQUEsTUFDQSxRQUFRO0FBQUEsUUFDTixXQUFXO0FBQUEsUUFDWCxjQUFjO0FBQUEsTUFDaEI7QUFBQSxNQUNBLE9BQU8sQ0FBQyxLQUFLO0FBQUEsSUFDZixDQUFDO0FBR0QsZUFBVyxRQUFRLGlCQUFpQixvQkFBb0IsQ0FBQyxNQUFNO0FBQzdELFFBQUUsZUFBZTtBQUNqQixrQkFBWTtBQUNaLFNBQUcsYUFBYSxXQUFXLEtBQUs7QUFBQSxJQUNsQyxDQUFDO0FBR0QsVUFBTSxpQkFBaUIsQ0FBQyxjQUFzQjtBQUM1QyxVQUFJLFdBQVcsYUFBYSxDQUFDLGFBQWEsSUFBSSxXQUFXLEVBQUc7QUFDNUQsWUFBTSxlQUFlLFVBQVUsSUFBSSxNQUFNO0FBQ3pDLHlCQUFtQjtBQUNuQixhQUFPLG1CQUFtQixnQkFBZ0IsQ0FBQyxJQUFJLFdBQVcsR0FBRztBQUMzRCwyQkFBbUI7QUFDbkIsdUJBQWU7QUFBQSxNQUNqQjtBQUFBLElBQ0Y7QUFFQSxlQUFXLE9BQU8sR0FBRyxRQUFRLENBQUMsT0FBZSxVQUFrQjtBQUM3RCxxQkFBZSxLQUFLLElBQUksS0FBSyxRQUFRLEdBQUksQ0FBQztBQUFBLElBQzVDLENBQUM7QUFHRCxVQUFNLFNBQXFCO0FBQUEsTUFDekIsT0FBTztBQUFBLFFBQ0w7QUFBQSxRQUNBLE1BQU0sSUFBSTtBQUFBLFFBQ1YsVUFBVTtBQUFBLFFBQ1YsT0FBTztBQUFBLFFBQ1AsT0FBTztBQUFBLFFBQ1AsV0FBVyxJQUFJO0FBQUEsUUFDZixZQUFZLElBQUksU0FBUztBQUFBLFFBQ3pCLGlCQUFpQjtBQUFBLFFBQ2pCLGVBQWU7QUFBQSxRQUNmLFlBQVksSUFBSSxTQUFTO0FBQUEsUUFDekIsVUFBVSxJQUFJLFNBQVM7QUFBQSxRQUN2QixXQUFXLElBQUksU0FBUztBQUFBLFFBQ3hCO0FBQUEsUUFDQSxRQUFRLEVBQUUsR0FBRyxLQUFLLEdBQUcsSUFBSTtBQUFBLE1BQzNCO0FBQUEsTUFDQSxJQUFJLFNBQWlCO0FBQ25CLGNBQU0sUUFBUSxLQUFLLElBQUksR0FBRyxLQUFLLEtBQUssVUFBVSxHQUFHLENBQUM7QUFDbEQsY0FBTSxLQUFLLFVBQVU7QUFDckIsaUJBQVMsSUFBSSxHQUFHLElBQUksT0FBTyxLQUFLO0FBQzlCLHlCQUFlLEVBQUU7QUFBQSxRQUNuQjtBQUNBLHVCQUFlO0FBQUEsTUFDakI7QUFBQSxNQUNBLFdBQVc7QUFDVCx1QkFBZTtBQUFBLE1BQ2pCO0FBQUEsTUFDQSxRQUFRO0FBQ04sb0JBQVk7QUFDWixXQUFHLGFBQWEsV0FBVyxLQUFLO0FBQ2hDLHVCQUFlO0FBQUEsTUFDakI7QUFBQSxNQUNBLFNBQVM7QUFDUCxvQkFBWTtBQUNaLFdBQUcsYUFBYSxXQUFXLEtBQUs7QUFDaEMsdUJBQWU7QUFBQSxNQUNqQjtBQUFBLE1BQ0EsY0FBYyxTQUFrQjtBQUM5QixZQUFJLFNBQVMsYUFBYTtBQUMxQixXQUFHLGFBQWEsR0FBRztBQUNuQix1QkFBZTtBQUFBLE1BQ2pCO0FBQUEsTUFDQSxZQUFZLEtBQW9CO0FBQzlCLFlBQUksU0FBUyxXQUFXO0FBQ3hCLFdBQUcsYUFBYSxHQUFHO0FBQ25CLHVCQUFlO0FBQUEsTUFDakI7QUFBQSxNQUNBLGFBQWEsTUFBcUI7QUFDaEMsWUFBSSxTQUFTLFlBQVk7QUFDekIsV0FBRyxhQUFhLEdBQUc7QUFDbkIsdUJBQWU7QUFBQSxNQUNqQjtBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsSUFDRjtBQUVBLFdBQU8sT0FBTztBQUNkLG1CQUFlO0FBQUEsRUFDakI7QUFFQSxPQUFLLFVBQVU7IiwKICAibmFtZXMiOiBbIkV2ZW50RW1pdHRlciIsICJpbXBvcnRfcGhhc2VyIiwgIlBoYXNlciIsICJFdmVudEVtaXR0ZXIiLCAiUGhhc2VyIl0KfQo=
