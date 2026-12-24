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
        const loaded2 = [];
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
                  loaded2.push(key);
                  return;
                } catch {
                  failed.push(key);
                  return;
                }
              }
              rawBytes.set(key, bytes);
              loaded2.push(key);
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
        return { loaded: loaded2, failed };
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
  var audio = createAudio({
    bgmVolume: 0.28,
    sfxVolume: 0.65,
    muteStorageKey: "paycheck_balance_muted",
    defaultSfxMinGapMs: 35
  });
  var loaded = false;
  var unlocked = false;
  async function initAudio() {
    if (loaded) return;
    loaded = true;
    try {
      await audio.load({
        bgm: "assets/audio/bgm_lofi.mp3",
        tick: "assets/audio/slider_tick.wav",
        click: "assets/audio/ui_click.wav",
        coin: "assets/audio/coin_chime.wav",
        alert: "assets/audio/alert_bill.wav",
        monthDone: "assets/audio/month_complete.wav",
        win: "assets/audio/fanfare_win.wav",
        fail: "assets/audio/overdraft_fail.wav"
      });
    } catch {
    }
  }
  function unlockAndStartBgm() {
    if (!unlocked) {
      unlocked = true;
      audio.unlock();
      audio.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
    }
  }
  function isMuted() {
    return audio.isMuted();
  }
  function toggleMute() {
    unlockAndStartBgm();
    const next = !audio.isMuted();
    audio.setMuted(next);
    return next;
  }
  function playTick() {
    if (!unlocked) return;
    audio.playSfx("tick", { volume: 0.35, rate: 1, jitter: 0.06, minGapMs: 45 });
  }
  function playClick() {
    if (!unlocked) return;
    audio.playSfx("click", { volume: 0.55, jitter: 0.04 });
  }
  function playCoin() {
    if (!unlocked) return;
    audio.playSfx("coin", { volume: 0.72 });
  }
  function playAlert() {
    if (!unlocked) return;
    audio.playSfx("alert", { volume: 0.75 });
  }
  function playMonthDone() {
    if (!unlocked) return;
    audio.playSfx("monthDone", { volume: 0.68 });
  }
  function playWin() {
    if (!unlocked) return;
    audio.playSfx("win", { volume: 0.8 });
  }
  function playFail() {
    if (!unlocked) return;
    audio.playSfx("fail", { volume: 0.72 });
  }

  // src/data.ts
  var TOTAL_MONTHS = 6;
  var SAVINGS_GOAL = 3600;
  var STARTING_SAVINGS = 300;
  var STARTING_CHECKING = 150;
  var MIN_GROCERIES = 250;
  var SLIDER_STEP = 10;
  var MILESTONE_THRESHOLDS = [
    { amount: 1e3, title: "$1K Safety Net" },
    { amount: 2400, title: "$2.4K Cushion" },
    { amount: 3600, title: "$3.6K Freedom" }
  ];
  var PAYCHECK = {
    grossPay: 4e3,
    deductions: [
      { label: "Federal Income Tax", amount: 480, pctLabel: "12%" },
      { label: "State Income Tax", amount: 160, pctLabel: "4%" },
      { label: "FICA (Soc. Sec. & Med.)", amount: 220, pctLabel: "5.5%" },
      { label: "Health & Dental Benefits", amount: 140, pctLabel: "3.5%" }
    ],
    totalDeductions: 1e3,
    netPay: 3e3
  };
  var COMMITMENT_CATEGORIES = [
    {
      key: "housing",
      title: "Housing (Fixed Need)",
      bucket: "needs",
      choices: [
        { id: "studio", label: "Solo Studio", cost: 1150, note: "Private space" },
        { id: "roommate", label: "Roommate 2BR", cost: 920, note: "Saves $230/mo", isSaver: true }
      ]
    },
    {
      key: "transit",
      title: "Commute (Fixed Need)",
      bucket: "needs",
      choices: [
        { id: "car", label: "Car + Parking", cost: 250, note: "Flexible drive" },
        { id: "metro", label: "Metro Rail Pass", cost: 130, note: "Saves $120/mo", isSaver: true }
      ]
    },
    {
      key: "subscriptions",
      title: "Subscriptions (Fixed Want)",
      bucket: "wants",
      choices: [
        { id: "all", label: "All Apps + Gym", cost: 140, note: "Full bundle" },
        { id: "lean", label: "Essentials Only", cost: 50, note: "Saves $90/mo", isSaver: true }
      ]
    }
  ];
  var MONTH_THEMES = [
    { month: 1, name: "Month 1", subtitle: "First Full-Time Paycheck" },
    { month: 2, name: "Month 2", subtitle: "Commute Curveball" },
    { month: 3, name: "Month 3", subtitle: "Mid-Quarter Rhythm" },
    { month: 4, name: "Month 4", subtitle: "Health & Dental Check" },
    { month: 5, name: "Month 5", subtitle: "Seasonal Utility Spike" },
    { month: 6, name: "Month 6", subtitle: "Final Sprint to Goal" }
  ];
  var SURPRISE_BILLS = {
    2: {
      id: "car_repair",
      month: 2,
      day: 21,
      title: "Unexpected Car Repair",
      description: "Worn brake pads & belt squeal need immediate shop service before your commute.",
      baseCost: 420,
      discountKey: "transit",
      discountChoiceId: "metro",
      discountedCost: 160,
      discountNote: "Metro Rail Pass avoided major car wear \u2014 only a quick bike/transit gear fix ($160)!"
    },
    3: {
      id: "phone_screen",
      month: 3,
      day: 19,
      title: "Cracked Phone Screen",
      description: "Your phone slipped on the sidewalk and needs a same-day screen replacement for work 2FA.",
      baseCost: 180
    },
    4: {
      id: "dental_copay",
      month: 4,
      day: 22,
      title: "Urgent Dental Copay",
      description: "Unexpected chipped tooth repair \u2014 your health plan covered most, leaving a copay balance.",
      baseCost: 340
    },
    5: {
      id: "utility_spike",
      month: 5,
      day: 23,
      title: "Cold-Snap Utility Spike",
      description: "A freezing week doubled heating & electric usage on this month\u2019s bill.",
      baseCost: 440,
      discountKey: "housing",
      discountChoiceId: "roommate",
      discountedCost: 240,
      discountNote: "Splitting utilities with your roommate cut this spike nearly in half ($240)!"
    },
    6: {
      id: "auto_reg",
      month: 6,
      day: 20,
      title: "Annual Inspection & Fees",
      description: "State vehicle inspection, registration renewal, and tire rotation came due.",
      baseCost: 240,
      discountKey: "transit",
      discountChoiceId: "metro",
      discountedCost: 90,
      discountNote: "No car registration needed on Metro Rail \u2014 just an annual transit card renewal ($90)!"
    }
  };

  // ../home/sandbox/node_modules/eventemitter3/index.mjs
  var import_index = __toESM(require_eventemitter3(), 1);
  var eventemitter3_default = import_index.default;

  // src/engine.ts
  var BudgetEngine = class extends eventemitter3_default {
    phase = "title";
    month = 1;
    simDay = 1;
    checking = STARTING_CHECKING;
    savings = STARTING_SAVINGS;
    overdraftCount = 0;
    commitments = {
      housing: "studio",
      transit: "car",
      subscriptions: "all"
    };
    allocation = {
      needs: 1650,
      wants: 750,
      savings: 600
    };
    ledger = [];
    activeSurprise = null;
    history = [];
    unlockedMilestones = [];
    lastMonthSaved = 0;
    overdraftShortfall = 0;
    overdraftCause = "";
    simTimer = 0;
    scheduled = [];
    wantsSecondHalfAmount = 0;
    wantsSecondHalfCut = false;
    monthSurprisePaid = 0;
    paused = false;
    constructor() {
      super();
      this.resetInternal("title");
    }
    resetInternal(initialPhase) {
      this.phase = initialPhase;
      this.month = 1;
      this.simDay = 1;
      this.checking = STARTING_CHECKING;
      this.savings = STARTING_SAVINGS;
      this.overdraftCount = 0;
      this.commitments = {
        housing: "studio",
        transit: "car",
        subscriptions: "all"
      };
      this.allocation = {
        needs: this.getMinNeedsTotal(),
        wants: PAYCHECK.netPay - this.getMinNeedsTotal() - 600,
        savings: 600
      };
      this.ledger = [];
      this.activeSurprise = null;
      this.history = [];
      this.unlockedMilestones = [];
      this.lastMonthSaved = 0;
      this.overdraftShortfall = 0;
      this.overdraftCause = "";
      this.scheduled = [];
      this.simTimer = 0;
      this.wantsSecondHalfAmount = 0;
      this.wantsSecondHalfCut = false;
      this.monthSurprisePaid = 0;
      this.paused = false;
      this.emitChange();
    }
    startGame() {
      this.resetInternal("allocate");
      this.emit("started");
    }
    restartGame() {
      this.resetInternal("allocate");
      this.emit("started");
    }
    setPaused(p) {
      this.paused = p;
    }
    getCommitmentCost(key) {
      const cat = COMMITMENT_CATEGORIES.find((c) => c.key === key);
      if (!cat) return 0;
      const choice = cat.choices.find((ch) => ch.id === this.commitments[key]);
      return choice ? choice.cost : cat.choices[0].cost;
    }
    getFixedNeeds() {
      return this.getCommitmentCost("housing") + this.getCommitmentCost("transit");
    }
    getMinNeedsTotal() {
      return this.getFixedNeeds() + MIN_GROCERIES;
    }
    getFixedWants() {
      return this.getCommitmentCost("subscriptions");
    }
    getRemainingToAllocate() {
      return PAYCHECK.netPay - (this.allocation.needs + this.allocation.wants + this.allocation.savings);
    }
    setCommitment(key, choiceId) {
      if (this.phase !== "allocate") return;
      if (this.commitments[key] === choiceId) return;
      const prevFixedNeeds = this.getFixedNeeds();
      const prevFixedWants = this.getFixedWants();
      this.commitments[key] = choiceId;
      const nextMinNeeds = this.getMinNeedsTotal();
      const nextFixedWants = this.getFixedWants();
      const needsDelta = this.getFixedNeeds() - prevFixedNeeds;
      const wantsDelta = nextFixedWants - prevFixedWants;
      if (needsDelta < 0) {
        this.allocation.needs = Math.max(nextMinNeeds, this.allocation.needs + needsDelta);
      } else if (this.allocation.needs < nextMinNeeds) {
        this.allocation.needs = nextMinNeeds;
      }
      if (wantsDelta < 0) {
        this.allocation.wants = Math.max(nextFixedWants, this.allocation.wants + wantsDelta);
      } else if (this.allocation.wants < nextFixedWants) {
        this.allocation.wants = nextFixedWants;
      }
      this.emitChange();
    }
    setBucket(bucket, rawValue) {
      if (this.phase !== "allocate") return;
      const snapped = Math.round(rawValue / SLIDER_STEP) * SLIDER_STEP;
      const minVal = bucket === "needs" ? this.getMinNeedsTotal() : bucket === "wants" ? this.getFixedWants() : 0;
      const clamped = Math.max(minVal, Math.min(PAYCHECK.netPay, snapped));
      if (this.allocation[bucket] === clamped) return;
      this.allocation[bucket] = clamped;
      this.emit("allocationTick");
      this.emitChange();
    }
    balanceIntoSavings() {
      if (this.phase !== "allocate") return;
      const rem = this.getRemainingToAllocate();
      if (rem === 0) return;
      if (rem > 0) {
        this.allocation.savings += rem;
      } else {
        let excess = -rem;
        const trimSav = Math.min(this.allocation.savings, excess);
        this.allocation.savings -= trimSav;
        excess -= trimSav;
        if (excess > 0) {
          const varWants = Math.max(0, this.allocation.wants - this.getFixedWants());
          const trimWants = Math.min(varWants, excess);
          this.allocation.wants -= trimWants;
          excess -= trimWants;
        }
        if (excess > 0) {
          const varNeeds = Math.max(0, this.allocation.needs - this.getMinNeedsTotal());
          const trimNeeds = Math.min(varNeeds, excess);
          this.allocation.needs -= trimNeeds;
        }
      }
      this.emitChange();
    }
    snap503020() {
      if (this.phase !== "allocate") return;
      const minNeeds = this.getMinNeedsTotal();
      const minWants = this.getFixedWants();
      const targetNeeds = Math.max(minNeeds, Math.round(PAYCHECK.netPay * 0.5 / SLIDER_STEP) * SLIDER_STEP);
      const targetSavings = Math.round(PAYCHECK.netPay * 0.2 / SLIDER_STEP) * SLIDER_STEP;
      let targetWants = PAYCHECK.netPay - targetNeeds - targetSavings;
      if (targetWants < minWants) {
        targetWants = minWants;
        const remSavings = Math.max(0, PAYCHECK.netPay - targetNeeds - targetWants);
        this.allocation = { needs: targetNeeds, wants: targetWants, savings: remSavings };
      } else {
        this.allocation = { needs: targetNeeds, wants: targetWants, savings: targetSavings };
      }
      this.emitChange();
    }
    runMonth() {
      if (this.phase !== "allocate") return;
      if (this.getRemainingToAllocate() !== 0) return;
      this.phase = "simulating";
      this.simDay = 1;
      this.simTimer = 0;
      this.ledger = [];
      this.activeSurprise = null;
      this.monthSurprisePaid = 0;
      this.wantsSecondHalfCut = false;
      const fixedNeeds = this.getFixedNeeds();
      const varNeeds = Math.max(0, this.allocation.needs - fixedNeeds);
      const fixedWants = this.getFixedWants();
      const varWants = Math.max(0, this.allocation.wants - fixedWants);
      const wantsFirstHalf = Math.round(varWants * 0.5);
      this.wantsSecondHalfAmount = varWants - wantsFirstHalf;
      const plannedSavings = this.allocation.savings;
      const events = [
        {
          day: 1,
          triggered: false,
          run: () => {
            this.checking += PAYCHECK.netPay;
            this.pushLedger(1, "Paycheck Deposited (Net Take-Home)", PAYCHECK.netPay, "income");
          }
        },
        {
          day: 3,
          triggered: false,
          run: () => {
            this.checking -= fixedNeeds;
            this.pushLedger(3, "Fixed Needs (Rent & Commute)", -fixedNeeds, "fixed");
          }
        },
        {
          day: 7,
          triggered: false,
          run: () => {
            this.checking -= fixedWants;
            this.pushLedger(7, "Fixed Wants (Subscriptions)", -fixedWants, "fixed");
          }
        },
        {
          day: 12,
          triggered: false,
          run: () => {
            this.checking -= varNeeds;
            this.pushLedger(12, "Groceries & Household Essentials", -varNeeds, "variable");
          }
        },
        {
          day: 15,
          triggered: false,
          run: () => {
            if (wantsFirstHalf > 0) {
              this.checking -= wantsFirstHalf;
              this.pushLedger(15, "Dining & Entertainment (1st Half)", -wantsFirstHalf, "variable");
            }
          }
        }
      ];
      const surprise = SURPRISE_BILLS[this.month];
      if (surprise) {
        const discountApplied = Boolean(
          surprise.discountKey && surprise.discountChoiceId && this.commitments[surprise.discountKey] === surprise.discountChoiceId && surprise.discountedCost !== void 0
        );
        const actualCost = discountApplied ? surprise.discountedCost : surprise.baseCost;
        events.push({
          day: surprise.day,
          triggered: false,
          run: () => {
            this.activeSurprise = { bill: surprise, actualCost, discountApplied };
            this.pushLedger(surprise.day, `ALERT: ${surprise.title}`, -actualCost, "surprise");
            this.phase = "surprise";
            this.emit("surpriseAlert", this.activeSurprise);
          }
        });
      }
      events.push(
        {
          day: 26,
          triggered: false,
          run: () => {
            if (this.wantsSecondHalfCut) {
              this.pushLedger(26, "Dining & Fun (Trimmed for Emergency)", 0, "variable");
            } else if (this.wantsSecondHalfAmount > 0) {
              this.checking -= this.wantsSecondHalfAmount;
              this.pushLedger(26, "Dining & Entertainment (2nd Half)", -this.wantsSecondHalfAmount, "variable");
            }
          }
        },
        {
          day: 29,
          triggered: false,
          run: () => {
            const transfer = Math.min(plannedSavings, Math.max(0, this.checking));
            this.checking -= transfer;
            this.savings += transfer;
            this.lastMonthSaved = transfer;
            this.pushLedger(29, "Monthly Transfer to Savings Piggy", transfer, "savings");
            this.checkMilestones();
            this.emit("savingsDeposit", transfer);
          }
        },
        {
          day: 30,
          triggered: false,
          run: () => {
            this.finishMonth();
          }
        }
      );
      this.scheduled = events.sort((a, b) => a.day - b.day);
      this.processDueEvents();
      this.emitChange();
    }
    getSurpriseOptions() {
      const cost = this.activeSurprise?.actualCost ?? 0;
      const availableCheckingPlusWants = Math.max(0, this.checking - this.allocation.savings);
      const canBuffer = this.savings >= cost;
      const canWantsCut = availableCheckingPlusWants >= cost;
      const totalAvailable = availableCheckingPlusWants + this.savings;
      const canSplit = !canBuffer && !canWantsCut && totalAvailable >= cost;
      const mustOverdraft = totalAvailable < cost;
      const splitCheckingPart = Math.min(availableCheckingPlusWants, cost);
      const splitBufferPart = Math.max(0, cost - splitCheckingPart);
      return {
        canBuffer,
        canWantsCut,
        canSplit,
        mustOverdraft,
        availableCheckingPlusWants,
        splitCheckingPart,
        splitBufferPart,
        cost
      };
    }
    resolveSurprise(method) {
      if (this.phase !== "surprise" || !this.activeSurprise) return;
      const opts = this.getSurpriseOptions();
      const { bill, actualCost } = this.activeSurprise;
      if (method === "buffer" && opts.canBuffer) {
        this.savings -= actualCost;
        this.monthSurprisePaid = actualCost;
        this.pushLedger(bill.day, `Paid from Emergency Buffer`, 0, "fixed");
      } else if (method === "wants_cut" && opts.canWantsCut) {
        this.wantsSecondHalfCut = true;
        this.checking -= actualCost;
        this.monthSurprisePaid = actualCost;
        this.pushLedger(bill.day, `Paid via Checking & Trimmed Wants`, 0, "fixed");
      } else if (method === "split" && (opts.canSplit || opts.availableCheckingPlusWants + this.savings >= actualCost)) {
        this.wantsSecondHalfCut = true;
        this.checking -= opts.splitCheckingPart;
        this.savings -= opts.splitBufferPart;
        this.monthSurprisePaid = actualCost;
        this.pushLedger(
          bill.day,
          `Split: $${opts.splitCheckingPart} Checking + $${opts.splitBufferPart} Buffer`,
          0,
          "fixed"
        );
      } else {
        const totalAvail = opts.availableCheckingPlusWants + this.savings;
        this.overdraftShortfall = Math.max(1, actualCost - totalAvail);
        this.overdraftCause = `${bill.title} ($${actualCost})`;
        this.overdraftCount += 1;
        this.checking -= actualCost;
        this.phase = "overdraft";
        this.emit("overdraft");
        this.emitChange();
        return;
      }
      this.activeSurprise = null;
      this.phase = "simulating";
      this.emit("surpriseResolved");
      this.emitChange();
    }
    checkMilestones() {
      let newlyUnlocked = false;
      for (const m of MILESTONE_THRESHOLDS) {
        if (this.savings >= m.amount && !this.unlockedMilestones.includes(m.amount)) {
          this.unlockedMilestones.push(m.amount);
          newlyUnlocked = true;
        }
      }
      if (newlyUnlocked) {
        this.emit("milestoneUnlocked", this.unlockedMilestones);
      }
    }
    finishMonth() {
      this.history.push({
        month: this.month,
        saved: this.lastMonthSaved,
        surprisePaid: this.monthSurprisePaid,
        endedChecking: this.checking,
        endedSavings: this.savings
      });
      if (this.month >= TOTAL_MONTHS) {
        this.phase = "victory";
        this.emit("gameComplete", this.savings >= SAVINGS_GOAL);
      } else {
        this.phase = "month_summary";
        this.emit("monthComplete", this.month);
      }
      this.emitChange();
    }
    nextMonth() {
      if (this.phase !== "month_summary") return;
      this.month += 1;
      this.simDay = 1;
      this.ledger = [];
      this.phase = "allocate";
      this.emitChange();
    }
    step(dt) {
      if (this.paused || this.phase !== "simulating") return;
      const clamped = Math.min(Math.max(dt, 0), 0.1);
      this.simTimer += clamped * 14;
      const nextDay = Math.min(30, 1 + Math.floor(this.simTimer));
      if (nextDay !== this.simDay) {
        this.simDay = nextDay;
        this.processDueEvents();
        this.emitChange();
      }
    }
    processDueEvents() {
      for (const ev of this.scheduled) {
        if (!ev.triggered && ev.day <= this.simDay) {
          ev.triggered = true;
          ev.run();
          if (this.phase !== "simulating") {
            break;
          }
        }
      }
    }
    pushLedger(day, label, amount, kind) {
      this.ledger.push({
        id: `m${this.month}_d${day}_${this.ledger.length}`,
        day,
        label,
        amount,
        kind
      });
    }
    getSnapshot() {
      const screen = this.phase === "title" ? "title" : this.phase === "victory" || this.phase === "overdraft" ? "gameover" : "playing";
      return {
        screen,
        phase: this.phase,
        score: this.savings,
        lives: this.overdraftCount === 0 ? 1 : 0,
        month: this.month,
        totalMonths: TOTAL_MONTHS,
        simDay: this.simDay,
        checking: this.checking,
        savings: this.savings,
        savingsGoal: SAVINGS_GOAL,
        overdraftCount: this.overdraftCount,
        allocation: { ...this.allocation },
        commitments: { ...this.commitments },
        fixedNeeds: this.getFixedNeeds(),
        minGroceries: MIN_GROCERIES,
        minNeedsTotal: this.getMinNeedsTotal(),
        fixedWants: this.getFixedWants(),
        remainingToAllocate: this.getRemainingToAllocate(),
        ledger: this.ledger.slice(),
        activeSurprise: this.activeSurprise,
        history: this.history.slice(),
        unlockedMilestones: this.unlockedMilestones.slice(),
        lastMonthSaved: this.lastMonthSaved,
        overdraftShortfall: this.overdraftShortfall,
        overdraftCause: this.overdraftCause,
        player: {
          month: this.month,
          savings: this.savings,
          checking: this.checking,
          phase: this.phase
        }
      };
    }
    emitChange() {
      this.emit("change", this.getSnapshot());
    }
  };

  // src/fx.ts
  var CONFETTI_COLORS = ["#10b981", "#0284c7", "#eab308", "#f97316", "#8b5cf6", "#ec4899"];
  var FxCanvas = class {
    canvas;
    ctx;
    particles = [];
    alertFlash = 0;
    width = 1280;
    height = 720;
    onResizeBound;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Could not initialize 2D context for FX canvas");
      }
      this.ctx = ctx;
      this.onResizeBound = () => this.resize();
      this.resize();
      window.addEventListener("resize", this.onResizeBound);
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
      this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    burstCoins(x, y, count = 14) {
      const cx = x ?? this.width * 0.78;
      const cy = y ?? this.height * 0.45;
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
        const speed = 170 + Math.random() * 220;
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 30,
          y: cy + (Math.random() - 0.5) * 16,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          size: 9 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8,
          color: "#facc15",
          alpha: 1,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.45,
          kind: "coin"
        });
      }
    }
    burstConfetti(count = 85) {
      for (let i = 0; i < count; i++) {
        const fromLeft = i % 2 === 0;
        const startX = fromLeft ? this.width * 0.18 : this.width * 0.82;
        const startY = this.height * 0.65;
        const spread = (Math.random() - 0.5) * 0.9;
        const baseAngle = fromLeft ? -Math.PI * 0.34 : -Math.PI * 0.66;
        const speed = 340 + Math.random() * 380;
        this.particles.push({
          x: startX + (Math.random() - 0.5) * 60,
          y: startY + (Math.random() - 0.5) * 40,
          vx: Math.cos(baseAngle + spread) * speed,
          vy: Math.sin(baseAngle + spread) * speed - 120,
          size: 6 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 12,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          alpha: 1,
          life: 0,
          maxLife: 2 + Math.random() * 1.3,
          kind: "confetti"
        });
      }
    }
    pulseAlert() {
      this.alertFlash = 1;
    }
    step(dt) {
      const clamped = Math.min(Math.max(dt, 0), 0.05);
      if (this.alertFlash > 0) {
        this.alertFlash = Math.max(0, this.alertFlash - clamped * 2.2);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += clamped;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        const gravity = p.kind === "coin" ? 680 : 420;
        p.vy += gravity * clamped;
        p.vx *= p.kind === "confetti" ? 0.992 : 0.996;
        p.x += p.vx * clamped;
        p.y += p.vy * clamped;
        p.rot += p.vrot * clamped;
        const t = p.life / p.maxLife;
        p.alpha = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
      }
      this.render();
    }
    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);
      if (this.alertFlash > 0) {
        const grad = ctx.createRadialGradient(
          this.width * 0.5,
          this.height * 0.5,
          Math.min(this.width, this.height) * 0.25,
          this.width * 0.5,
          this.height * 0.5,
          Math.max(this.width, this.height) * 0.65
        );
        grad.addColorStop(0, "rgba(220, 38, 38, 0)");
        grad.addColorStop(1, `rgba(220, 38, 38, ${(this.alertFlash * 0.28).toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
      }
      for (const p of this.particles) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.kind === "coin") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fillStyle = "#facc15";
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = "#ca8a04";
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else {
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
        }
        ctx.restore();
      }
    }
    dispose() {
      window.removeEventListener("resize", this.onResizeBound);
    }
  };

  // src/main.ts
  function fmt(amount) {
    const sign = amount < 0 ? "-" : "";
    return `${sign}$${Math.abs(Math.round(amount)).toLocaleString("en-US")}`;
  }
  function pct(amount) {
    return Math.round(amount / PAYCHECK.netPay * 100);
  }
  var PaycheckBalanceApp = class {
    root;
    engine;
    fx;
    lastPhase = null;
    lastMonth = 0;
    lastTime = performance.now();
    rafId = 0;
    constructor(root, canvas) {
      this.root = root;
      this.engine = new BudgetEngine();
      this.fx = new FxCanvas(canvas);
      this.bindEngineEvents();
      this.registerWindowHandle();
      this.renderFull(this.engine.getSnapshot());
      void initAudio();
      window.addEventListener("keydown", (e) => {
        const snap = this.engine.getSnapshot();
        if (e.key === "m" || e.key === "M") {
          toggleMute();
          this.updateMuteButton();
        } else if (e.key === "Enter" || e.key === " ") {
          if (snap.phase === "title") {
            e.preventDefault();
            this.handleStart();
          } else if (snap.phase === "allocate" && snap.remainingToAllocate === 0 && e.key === "Enter") {
            e.preventDefault();
            unlockAndStartBgm();
            playClick();
            this.engine.runMonth();
          } else if (snap.phase === "month_summary") {
            e.preventDefault();
            this.handleNextMonth();
          }
        } else if (snap.phase === "allocate") {
          if (e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "d" || e.key === "D" || e.key === "w" || e.key === "W") {
            if (snap.allocation.wants - SLIDER_STEP >= snap.fixedWants) {
              this.engine.setBucket("wants", snap.allocation.wants - SLIDER_STEP);
              this.engine.setBucket("savings", snap.allocation.savings + SLIDER_STEP);
            }
          } else if (e.key === "ArrowLeft" || e.key === "ArrowDown" || e.key === "a" || e.key === "A" || e.key === "s" || e.key === "S") {
            if (snap.allocation.savings - SLIDER_STEP >= 0) {
              this.engine.setBucket("savings", snap.allocation.savings - SLIDER_STEP);
              this.engine.setBucket("wants", snap.allocation.wants + SLIDER_STEP);
            }
          }
        }
      });
      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
    bindEngineEvents() {
      this.engine.on("change", (snap) => {
        if (window.game) {
          window.game.state = snap;
        }
        if (snap.phase === "allocate" && this.lastPhase === "allocate" && snap.month === this.lastMonth) {
          this.patchAllocateUI(snap);
        } else {
          this.renderFull(snap);
        }
      });
      this.engine.on("allocationTick", () => {
        playTick();
      });
      this.engine.on("surpriseAlert", () => {
        playAlert();
        this.fx.pulseAlert();
      });
      this.engine.on("savingsDeposit", (amount) => {
        if (amount > 0) {
          playCoin();
          const piggyEl = this.root.querySelector(".piggy-img");
          if (piggyEl) {
            const rect = piggyEl.getBoundingClientRect();
            this.fx.burstCoins(rect.left + rect.width * 0.5, rect.top + rect.height * 0.35, 16);
          } else {
            this.fx.burstCoins();
          }
        }
      });
      this.engine.on("milestoneUnlocked", () => {
        this.fx.burstConfetti(55);
      });
      this.engine.on("monthComplete", () => {
        playMonthDone();
      });
      this.engine.on("gameComplete", (hitGoal) => {
        if (hitGoal) {
          playWin();
          this.fx.burstConfetti(110);
        } else {
          playMonthDone();
        }
      });
      this.engine.on("overdraft", () => {
        playFail();
        this.fx.pulseAlert();
      });
    }
    registerWindowHandle() {
      window.game = {
        state: this.engine.getSnapshot(),
        sim: (seconds) => {
          const steps = Math.max(1, Math.ceil(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            this.engine.step(dt);
            this.fx.step(dt);
          }
          if (window.game) {
            window.game.state = this.engine.getSnapshot();
          }
        },
        pause: () => this.engine.setPaused(true),
        resume: () => this.engine.setPaused(false),
        startGame: () => this.handleStart(),
        snap503020: () => {
          this.engine.snap503020();
        },
        runMonth: () => {
          this.engine.runMonth();
        },
        resolveSurprise: (method) => {
          this.engine.resolveSurprise(method);
        },
        nextMonth: () => {
          this.engine.nextMonth();
        }
      };
    }
    loop(now) {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1e3));
      this.lastTime = now;
      this.engine.step(dt);
      this.fx.step(dt);
      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
    handleStart() {
      unlockAndStartBgm();
      playClick();
      this.engine.startGame();
    }
    handleRestart() {
      unlockAndStartBgm();
      playClick();
      this.engine.restartGame();
    }
    handleNextMonth() {
      unlockAndStartBgm();
      playClick();
      this.engine.nextMonth();
    }
    getPiggyMood(snap) {
      if (snap.phase === "overdraft") {
        return {
          img: "assets/sprites/piggy_worried.png",
          bubble: "Oh no! Overdraft triggered. Keep a stronger Emergency Buffer next run!",
          warn: true
        };
      }
      if (snap.phase === "surprise") {
        return {
          img: "assets/sprites/piggy_worried.png",
          bubble: "Surprise bill alert! Use your Emergency Buffer or trim Wants to avoid overdraft.",
          warn: true
        };
      }
      if (snap.savings >= SAVINGS_GOAL || snap.phase === "victory") {
        return {
          img: "assets/sprites/piggy_celebrate.png",
          bubble: "Financial Freedom Goal unlocked! Your savings cushion is unstoppable!",
          warn: false
        };
      }
      const savPct = pct(snap.allocation.savings);
      if (snap.phase === "allocate" && savPct < 12) {
        return {
          img: "assets/sprites/piggy_worried.png",
          bubble: "Savings is under 12%! Try optimizing Rent or Commute to build your buffer.",
          warn: true
        };
      }
      if (snap.unlockedMilestones.length >= 2 || savPct >= 25) {
        return {
          img: "assets/sprites/piggy_celebrate.png",
          bubble: "Awesome savings rate! You are right on track for the 6-month trophy.",
          warn: false
        };
      }
      return {
        img: "assets/sprites/piggy_happy.png",
        bubble: "Aim for 50% Needs, 30% Wants, and 20%+ Savings with $0 left unallocated!",
        warn: false
      };
    }
    renderTopBar(snap) {
      const pips = MONTH_THEMES.map((m) => {
        const isDone = m.month < snap.month || snap.phase === "victory" && m.month <= snap.month;
        const isActive = m.month === snap.month && snap.phase !== "victory";
        const isAlert = isActive && (snap.phase === "surprise" || snap.phase === "overdraft");
        const cls = isAlert ? "alert" : isActive ? "active" : isDone ? "done" : "";
        const icon = isAlert ? "!" : isDone ? "\u2713" : "";
        return `<div class="month-pip ${cls}" title="${m.name}: ${m.subtitle}">M${m.month}${icon ? ` <span>${icon}</span>` : ""}</div>`;
      }).join("");
      const muted = isMuted();
      return `
      <header class="top-bar">
        <div class="brand-group">
          <span class="brand-title display-font">Paycheck Balance</span>
          <span class="tag teal">Month ${snap.month}/${snap.totalMonths}</span>
        </div>
        <div class="month-strip" aria-label="6-Month Calendar Progress">${pips}</div>
        <div class="hud-stats">
          <div class="stat-chip">
            <span class="stat-label">Checking</span>
            <span class="stat-val mono" data-bind="checking">${fmt(snap.checking)}</span>
          </div>
          <div class="stat-chip savings-chip">
            <span class="stat-label">Buffer / Goal</span>
            <span class="stat-val mono" data-bind="savings">${fmt(snap.savings)} / ${fmt(snap.savingsGoal)}</span>
          </div>
          <button class="icon-btn" id="btn-mute" title="Toggle Sound (M)" aria-label="Toggle Sound">
            ${muted ? "\u{1F507}" : "\u{1F50A}"}
          </button>
        </div>
      </header>
    `;
    }
    renderLeftColumn(snap) {
      const deductRows = PAYCHECK.deductions.map(
        (d) => `
        <div class="stub-row deduct">
          <span>${d.label} (${d.pctLabel})</span>
          <span class="mono">-${fmt(d.amount)}</span>
        </div>`
      ).join("");
      const canEditCommit = snap.phase === "allocate";
      const commitCards = COMMITMENT_CATEGORIES.map((cat) => {
        const selectedId = snap.commitments[cat.key];
        const buttons = cat.choices.map((ch) => {
          const sel = ch.id === selectedId ? "selected" : "";
          const saver = ch.isSaver ? "saving-opt" : "";
          return `
            <button
              type="button"
              class="commit-opt ${sel} ${saver}"
              data-commit-key="${cat.key}"
              data-commit-id="${ch.id}"
              ${canEditCommit ? "" : "disabled"}
            >
              <strong>${ch.label}</strong>
              <span class="opt-price mono">${fmt(ch.cost)}/mo</span>
              <span>${ch.note}</span>
            </button>
          `;
        }).join("");
        return `
        <div class="commit-item">
          <div class="commit-top">
            <span>${cat.title}</span>
            <span class="tag ${cat.bucket === "needs" ? "teal" : "amber"}">${cat.bucket === "needs" ? "Needs" : "Wants"}</span>
          </div>
          <div class="commit-toggle-row">${buttons}</div>
        </div>
      `;
      }).join("");
      return `
      <div class="left-col">
        <section class="card paystub-card">
          <div class="card-head">
            <h2 class="card-title">Paycheck Stub</h2>
            <span class="tag green">Gross \u2192 Net</span>
          </div>
          <div class="stub-rows">
            <div class="stub-row gross">
              <span>Monthly Gross Pay</span>
              <span class="mono">${fmt(PAYCHECK.grossPay)}</span>
            </div>
            ${deductRows}
            <div class="stub-row net">
              <span>Net Take-Home Pay</span>
              <span class="mono">${fmt(PAYCHECK.netPay)}</span>
            </div>
          </div>
        </section>

        <section class="card commitments-card">
          <div class="card-head">
            <h2 class="card-title">Fixed Commitments</h2>
            <span class="tag ${canEditCommit ? "teal" : ""}">${canEditCommit ? "Optimize" : "Locked"}</span>
          </div>
          <div class="commit-list">${commitCards}</div>
        </section>
      </div>
    `;
    }
    renderSliderRow(key, title, targetPct, value, minVal, subLeft, subRight) {
      const floorPct = Math.round(minVal / PAYCHECK.netPay * 100);
      return `
      <div class="bucket-box ${key}">
        <div class="bucket-top">
          <span class="bucket-name">${title}</span>
          <div class="bucket-nums">
            <span class="bucket-dollar mono" data-dollar="${key}">${fmt(value)}</span>
            <span class="bucket-pct mono" data-pct="${key}">${pct(value)}%</span>
          </div>
        </div>
        <div class="bucket-sub">
          <span data-sub-left="${key}">${subLeft}</span>
          <span data-sub-right="${key}">${subRight}</span>
        </div>
        <div class="slider-track-wrap">
          ${floorPct > 0 ? `<div class="floor-zone" data-floor="${key}" style="width:${floorPct}%"></div>` : ""}
          <div class="target-marker" style="left:${targetPct}%">
            <span class="target-label">${targetPct}%</span>
          </div>
          <input
            type="range"
            class="bucket-slider ${key}"
            data-slider="${key}"
            min="0"
            max="${PAYCHECK.netPay}"
            step="${SLIDER_STEP}"
            value="${value}"
            aria-label="${title} Allocation"
          />
        </div>
      </div>
    `;
    }
    renderCenterColumn(snap) {
      const theme = MONTH_THEMES[Math.min(MONTH_THEMES.length - 1, snap.month - 1)];
      if (snap.phase === "allocate") {
        const rem = snap.remainingToAllocate;
        const barCls = rem === 0 ? "balanced" : rem > 0 ? "unallocated" : "over";
        const zeroText = rem === 0 ? "Remaining: $0 \u2014 Balanced!" : rem > 0 ? `Remaining to Allocate: ${fmt(rem)}` : `Over-Allocated by ${fmt(-rem)}`;
        const zeroHint = rem === 0 ? "Every dollar of your $3,000 net pay has a job." : rem > 0 ? "Assign every leftover dollar before running the month." : "Lower a slider or tap Auto-Balance to fit your $3,000 net pay.";
        const varGroceries = Math.max(0, snap.allocation.needs - snap.fixedNeeds);
        const varWants = Math.max(0, snap.allocation.wants - snap.fixedWants);
        return `
        <div class="center-col">
          <section class="card allocator-card">
            <div class="card-head">
              <h2 class="card-title">${theme.name}: ${theme.subtitle}</h2>
              <span class="tag teal">50 / 30 / 20 Rule</span>
            </div>

            <div class="zero-bar ${barCls}" data-bind="zero-bar">
              <div class="zero-status">
                <span class="zero-main mono" data-bind="zero-main">${zeroText}</span>
                <span class="zero-hint" data-bind="zero-hint">${zeroHint}</span>
              </div>
              <div class="quick-actions">
                <button type="button" class="btn-secondary" id="btn-snap-503020">Snap 50/30/20</button>
                <button type="button" class="btn-secondary" id="btn-balance-savings" ${rem === 0 ? "disabled" : ""}>
                  ${rem >= 0 ? "Put Rest in Savings" : "Auto-Trim"}
                </button>
              </div>
            </div>

            <div class="buckets-wrap">
              ${this.renderSliderRow(
          "needs",
          "Needs (Target 50%)",
          50,
          snap.allocation.needs,
          snap.minNeedsTotal,
          `Fixed ${fmt(snap.fixedNeeds)} + Groceries ${fmt(varGroceries)}`,
          `Min ${fmt(snap.minNeedsTotal)}`
        )}
              ${this.renderSliderRow(
          "wants",
          "Wants (Target 30%)",
          30,
          snap.allocation.wants,
          snap.fixedWants,
          `Subscriptions ${fmt(snap.fixedWants)} + Fun ${fmt(varWants)}`,
          `Min ${fmt(snap.fixedWants)}`
        )}
              ${this.renderSliderRow(
          "savings",
          "Savings & Emergency Buffer (Target 20%+)",
          20,
          snap.allocation.savings,
          0,
          `Projected Buffer: ${fmt(snap.savings + snap.allocation.savings)}`,
          `Goal ${fmt(snap.savingsGoal)}`
        )}
            </div>

            <div class="allocator-footer">
              <p class="footer-tip">Tip: Optimize Housing, Commute, or Subscriptions on the left to lower fixed floors and boost savings!</p>
              <button type="button" class="btn-primary" id="btn-run-month" ${rem !== 0 ? "disabled" : ""}>
                Run Month ${snap.month} \u2192
              </button>
            </div>
          </section>
        </div>
      `;
      }
      const dayPct = Math.round(snap.simDay / 30 * 100);
      const ledgerHtml = snap.ledger.map((row) => {
        const cls = row.kind === "income" ? "income" : row.kind === "savings" ? "savings-in" : row.kind === "surprise" ? "surprise" : "";
        const amtCls = row.kind === "surprise" ? "danger" : row.amount > 0 ? "pos" : "neg";
        const amtStr = row.amount === 0 ? "COVERED" : `${row.amount > 0 ? "+" : ""}${fmt(row.amount)}`;
        return `
          <div class="ledger-row ${cls}">
            <div class="ledger-left">
              <span class="ledger-day mono">Day ${row.day}</span>
              <span>${row.label}</span>
            </div>
            <span class="ledger-amt mono ${amtCls}">${amtStr}</span>
          </div>
        `;
      }).join("");
      let actionPanel = "";
      if (snap.phase === "surprise" && snap.activeSurprise) {
        const opts = this.engine.getSurpriseOptions();
        const { bill, actualCost, discountApplied } = snap.activeSurprise;
        const discountLine = discountApplied && bill.discountNote ? `<br/><strong>Smart Plan Bonus:</strong> ${bill.discountNote}` : "";
        actionPanel = `
        <div class="surprise-panel" role="alert">
          <div class="surprise-title">
            <span>\u{1F6A8} Red Ledger Alert: ${bill.title}</span>
            <span class="mono">${fmt(actualCost)}</span>
          </div>
          <p class="surprise-desc">${bill.description}${discountLine}</p>
          <div class="surprise-actions">
            ${opts.canBuffer ? `<button type="button" class="surprise-btn recommended" data-resolve="buffer">
                    <span>Pay from Emergency Buffer</span>
                    <small>Buffer left: ${fmt(snap.savings - actualCost)} \u2022 Keeps Wants & Savings</small>
                  </button>` : ""}
            ${opts.canWantsCut ? `<button type="button" class="surprise-btn" data-resolve="wants_cut">
                    <span>Cut Wants & Use Checking</span>
                    <small>Keeps Emergency Buffer untouched (${fmt(snap.savings)})</small>
                  </button>` : ""}
            ${opts.canSplit ? `<button type="button" class="surprise-btn recommended" data-resolve="split">
                    <span>Split: Checking + Buffer</span>
                    <small>${fmt(opts.splitCheckingPart)} Checking + ${fmt(opts.splitBufferPart)} Buffer</small>
                  </button>` : ""}
            ${opts.mustOverdraft ? `<button type="button" class="surprise-btn overdraft-opt" data-resolve="overdraft">
                    <span>Overdraft Account (Insufficient Funds)</span>
                    <small>Short by ${fmt(actualCost - (opts.availableCheckingPlusWants + snap.savings))}</small>
                  </button>` : ""}
          </div>
        </div>
      `;
      } else if (snap.phase === "month_summary") {
        actionPanel = `
        <div class="summary-panel">
          <div class="summary-text">
            <h4>Month ${snap.month} Complete \u2014 $0 Overdraft!</h4>
            <p>Added <strong class="mono">+${fmt(snap.lastMonthSaved)}</strong> to Savings. Emergency Buffer is now <strong class="mono">${fmt(snap.savings)}</strong>.</p>
          </div>
          <button type="button" class="btn-primary" id="btn-next-month">
            Next: Month ${snap.month + 1} \u2192
          </button>
        </div>
      `;
      }
      return `
      <div class="center-col">
        <section class="card allocator-card">
          <div class="sim-header">
            <h2 class="card-title">${theme.name} Cash-Flow Ledger</h2>
            <span class="tag ${snap.phase === "surprise" ? "red" : "teal"} mono">Day ${snap.simDay} / 30</span>
          </div>
          <div class="day-progress-track">
            <div class="day-progress-fill" style="width:${dayPct}%"></div>
          </div>
          <div class="ledger-list" id="ledger-list">${ledgerHtml}</div>
          ${actionPanel}
        </section>
      </div>
    `;
    }
    renderRightColumn(snap) {
      const mood = this.getPiggyMood(snap);
      const goalPct = Math.min(100, Math.round(snap.savings / snap.savingsGoal * 100));
      const milestonesHtml = MILESTONE_THRESHOLDS.map((m) => {
        const unlocked2 = snap.unlockedMilestones.includes(m.amount);
        return `
        <div class="milestone-slot ${unlocked2 ? "unlocked" : ""}">
          <img src="assets/sprites/badge_milestone.png" alt="${m.title}" />
          <span>${m.title}</span>
        </div>
      `;
      }).join("");
      return `
      <div class="right-col">
        <section class="card piggy-card">
          <div class="card-head" style="width:100%">
            <h2 class="card-title">Savings Piggy</h2>
            <span class="tag green mono">${goalPct}%</span>
          </div>

          <div class="piggy-stage">
            <img class="piggy-img" data-bind="piggy-img" src="${mood.img}" alt="Savings Piggy Mascot" />
            <div class="piggy-bubble ${mood.warn ? "warn" : ""}" data-bind="piggy-bubble">${mood.bubble}</div>
          </div>

          <div class="goal-block">
            <div class="goal-row">
              <span>6-Month Goal</span>
              <span class="mono" data-bind="goal-text">${fmt(snap.savings)} / ${fmt(snap.savingsGoal)}</span>
            </div>
            <div class="goal-bar">
              <div class="goal-fill" data-bind="goal-fill" style="width:${goalPct}%"></div>
            </div>
          </div>

          <div class="milestones-grid" aria-label="Savings Milestone Badges">
            ${milestonesHtml}
          </div>
        </section>
      </div>
    `;
    }
    renderTitleOverlay() {
      return `
      <div class="title-screen" id="title-overlay">
        <div class="title-card">
          <span class="title-badge">Financial Literacy \u2022 50/30/20 Console</span>
          <div class="title-art-row">
            <img class="title-piggy" src="assets/sprites/piggy_happy.png" alt="Smiling Savings Piggy" />
            <img class="title-trophy" src="assets/sprites/trophy.png" alt="Financial Freedom Trophy" />
          </div>
          <h1 class="title-heading display-font">Paycheck Balance</h1>
          <p class="title-sub">
            Your first graduate paycheck has arrived! Inspect your Gross-to-Net tax withholdings,
            allocate 100% of your <strong>$3,000</strong> take-home pay into Needs, Wants, and Savings,
            and survive 6 months of surprise bills to hit your <strong>$3,600</strong> savings goal with zero overdrafts.
          </p>
          <div class="title-pills">
            <span class="title-pill">\u{1F4C4} Gross vs. Net Paystub</span>
            <span class="title-pill">\u{1F39A}\uFE0F Zero-Based 50/30/20 Sliders</span>
            <span class="title-pill">\u{1F6A8} Emergency Buffer Alerts</span>
          </div>
          <button type="button" class="btn-primary" id="btn-start-game">Start Budgeting</button>
        </div>
      </div>
    `;
    }
    renderEndModal(snap) {
      if (snap.phase === "victory") {
        const hitGoal = snap.savings >= snap.savingsGoal;
        const grade = snap.savings >= 4200 ? "A+ Budget Master" : hitGoal ? "A Financial Pro" : "B+ Debt-Free Survivor";
        return `
        <div class="modal-backdrop">
          <div class="modal-card">
            <span class="title-badge">${grade}</span>
            <div class="modal-hero-row">
              <img class="modal-hero-img" src="assets/sprites/piggy_celebrate.png" alt="Celebrating Piggy" />
              <img class="modal-hero-img" src="${hitGoal ? "assets/sprites/trophy.png" : "assets/sprites/badge_milestone.png"}" alt="Trophy" />
            </div>
            <h2 class="modal-title display-font">
              ${hitGoal ? "Financial Freedom Unlocked!" : "6 Months Completed!"}
            </h2>
            <p class="modal-sub">
              ${hitGoal ? `You navigated all 6 months with zero overdrafts and crushed your ${fmt(snap.savingsGoal)} savings goal! Your smiling savings piggy unlocked the Financial Freedom Trophy.` : `You finished all 6 months without overdrafting, reaching ${fmt(snap.savings)} of your ${fmt(snap.savingsGoal)} goal. Optimize Rent or Commute early to unlock the golden trophy!`}
            </p>
            <div class="modal-stats">
              <div class="modal-stat">
                <span class="modal-stat-label">Final Savings</span>
                <span class="modal-stat-val mono" style="color:#047857">${fmt(snap.savings)}</span>
              </div>
              <div class="modal-stat">
                <span class="modal-stat-label">Overdrafts</span>
                <span class="modal-stat-val mono">0</span>
              </div>
              <div class="modal-stat">
                <span class="modal-stat-label">Badges</span>
                <span class="modal-stat-val mono">${snap.unlockedMilestones.length} / 3</span>
              </div>
            </div>
            <button type="button" class="btn-primary" id="btn-play-again">Play Again</button>
          </div>
        </div>
      `;
      }
      if (snap.phase === "overdraft") {
        return `
        <div class="modal-backdrop">
          <div class="modal-card loss">
            <span class="tag red">OVERDRAFT ALERT \u2022 MONTH ${snap.month}</span>
            <div class="modal-hero-row">
              <img class="modal-hero-img" src="assets/sprites/piggy_worried.png" alt="Worried Piggy" />
            </div>
            <h2 class="modal-title display-font">Account Overdrawn</h2>
            <p class="modal-sub">
              <strong>${snap.overdraftCause}</strong> exceeded your available Checking and Emergency Buffer by
              <strong class="mono">${fmt(snap.overdraftShortfall)}</strong>.
              Tip: Build your Emergency Buffer in Month 1 and trim fixed commitments to absorb surprise bills!
            </p>
            <div class="modal-stats">
              <div class="modal-stat">
                <span class="modal-stat-label">Reached</span>
                <span class="modal-stat-val mono">Month ${snap.month}</span>
              </div>
              <div class="modal-stat">
                <span class="modal-stat-label">Shortfall</span>
                <span class="modal-stat-val mono" style="color:#dc2626">-${fmt(snap.overdraftShortfall)}</span>
              </div>
              <div class="modal-stat">
                <span class="modal-stat-label">Goal</span>
                <span class="modal-stat-val mono">${fmt(snap.savingsGoal)}</span>
              </div>
            </div>
            <button type="button" class="btn-danger" id="btn-play-again">Try Again</button>
          </div>
        </div>
      `;
      }
      return "";
    }
    renderFull(snap) {
      this.lastPhase = snap.phase;
      this.lastMonth = snap.month;
      if (snap.phase === "title") {
        this.root.innerHTML = this.renderTitleOverlay();
        this.wireInteractiveEvents(snap);
        return;
      }
      const endModal = this.renderEndModal(snap);
      this.root.innerHTML = `
      ${this.renderTopBar(snap)}
      <main class="console-grid">
        ${this.renderLeftColumn(snap)}
        ${this.renderCenterColumn(snap)}
        ${this.renderRightColumn(snap)}
      </main>
      ${endModal}
    `;
      this.wireInteractiveEvents(snap);
      const ledgerEl = this.root.querySelector("#ledger-list");
      if (ledgerEl) {
        ledgerEl.scrollTop = ledgerEl.scrollHeight;
      }
    }
    patchAllocateUI(snap) {
      const rem = snap.remainingToAllocate;
      const bar = this.root.querySelector('[data-bind="zero-bar"]');
      if (bar) {
        bar.className = `zero-bar ${rem === 0 ? "balanced" : rem > 0 ? "unallocated" : "over"}`;
      }
      const zeroMain = this.root.querySelector('[data-bind="zero-main"]');
      if (zeroMain) {
        zeroMain.textContent = rem === 0 ? "Remaining: $0 \u2014 Balanced!" : rem > 0 ? `Remaining to Allocate: ${fmt(rem)}` : `Over-Allocated by ${fmt(-rem)}`;
      }
      const zeroHint = this.root.querySelector('[data-bind="zero-hint"]');
      if (zeroHint) {
        zeroHint.textContent = rem === 0 ? "Every dollar of your $3,000 net pay has a job." : rem > 0 ? "Assign every leftover dollar before running the month." : "Lower a slider or tap Auto-Balance to fit your $3,000 net pay.";
      }
      const balBtn = this.root.querySelector("#btn-balance-savings");
      if (balBtn) {
        balBtn.disabled = rem === 0;
        balBtn.textContent = rem >= 0 ? "Put Rest in Savings" : "Auto-Trim";
      }
      const runBtn = this.root.querySelector("#btn-run-month");
      if (runBtn) {
        runBtn.disabled = rem !== 0;
      }
      const keys = ["needs", "wants", "savings"];
      for (const k of keys) {
        const val = snap.allocation[k];
        const dollarEl = this.root.querySelector(`[data-dollar="${k}"]`);
        if (dollarEl) dollarEl.textContent = fmt(val);
        const pctEl = this.root.querySelector(`[data-pct="${k}"]`);
        if (pctEl) pctEl.textContent = `${pct(val)}%`;
        const slider = this.root.querySelector(`[data-slider="${k}"]`);
        if (slider) {
          slider.min = "0";
          if (Number(slider.value) !== val) {
            slider.value = String(val);
          }
        }
        const floorEl = this.root.querySelector(`[data-floor="${k}"]`);
        if (floorEl) {
          const minVal = k === "needs" ? snap.minNeedsTotal : k === "wants" ? snap.fixedWants : 0;
          floorEl.style.width = `${Math.round(minVal / PAYCHECK.netPay * 100)}%`;
        }
      }
      const varGroceries = Math.max(0, snap.allocation.needs - snap.fixedNeeds);
      const varWants = Math.max(0, snap.allocation.wants - snap.fixedWants);
      const setSub = (sel, text) => {
        const el = this.root.querySelector(sel);
        if (el) el.textContent = text;
      };
      setSub('[data-sub-left="needs"]', `Fixed ${fmt(snap.fixedNeeds)} + Groceries ${fmt(varGroceries)}`);
      setSub('[data-sub-right="needs"]', `Min ${fmt(snap.minNeedsTotal)}`);
      setSub('[data-sub-left="wants"]', `Subscriptions ${fmt(snap.fixedWants)} + Fun ${fmt(varWants)}`);
      setSub('[data-sub-right="wants"]', `Min ${fmt(snap.fixedWants)}`);
      setSub('[data-sub-left="savings"]', `Projected Buffer: ${fmt(snap.savings + snap.allocation.savings)}`);
      this.root.querySelectorAll("[data-commit-key]").forEach((btn) => {
        const key = btn.dataset.commitKey;
        const id = btn.dataset.commitId;
        btn.classList.toggle("selected", snap.commitments[key] === id);
      });
      const mood = this.getPiggyMood(snap);
      const piggyImg = this.root.querySelector('[data-bind="piggy-img"]');
      if (piggyImg && !piggyImg.src.endsWith(mood.img)) {
        piggyImg.src = mood.img;
      }
      const piggyBubble = this.root.querySelector('[data-bind="piggy-bubble"]');
      if (piggyBubble) {
        piggyBubble.textContent = mood.bubble;
        piggyBubble.className = `piggy-bubble ${mood.warn ? "warn" : ""}`;
      }
    }
    updateMuteButton() {
      const btn = this.root.querySelector("#btn-mute");
      if (btn) {
        btn.textContent = isMuted() ? "\u{1F507}" : "\u{1F50A}";
      }
    }
    wireInteractiveEvents(snap) {
      const muteBtn = this.root.querySelector("#btn-mute");
      muteBtn?.addEventListener("click", () => {
        toggleMute();
        this.updateMuteButton();
      });
      const startBtn = this.root.querySelector("#btn-start-game");
      startBtn?.addEventListener("click", () => this.handleStart());
      const playAgainBtn = this.root.querySelector("#btn-play-again");
      playAgainBtn?.addEventListener("click", () => this.handleRestart());
      const nextMonthBtn = this.root.querySelector("#btn-next-month");
      nextMonthBtn?.addEventListener("click", () => this.handleNextMonth());
      if (snap.phase === "allocate") {
        this.root.querySelectorAll("[data-slider]").forEach((input) => {
          const key = input.dataset.slider;
          input.addEventListener("input", () => {
            unlockAndStartBgm();
            this.engine.setBucket(key, Number(input.value));
            const clamped = this.engine.getSnapshot().allocation[key];
            if (Number(input.value) !== clamped) {
              input.value = String(clamped);
            }
          });
        });
        this.root.querySelectorAll("[data-commit-key]").forEach((btn) => {
          btn.addEventListener("click", () => {
            unlockAndStartBgm();
            playClick();
            const key = btn.dataset.commitKey;
            const id = btn.dataset.commitId;
            this.engine.setCommitment(key, id);
          });
        });
        this.root.querySelector("#btn-snap-503020")?.addEventListener("click", () => {
          unlockAndStartBgm();
          playClick();
          this.engine.snap503020();
        });
        this.root.querySelector("#btn-balance-savings")?.addEventListener("click", () => {
          unlockAndStartBgm();
          playClick();
          this.engine.balanceIntoSavings();
        });
        this.root.querySelector("#btn-run-month")?.addEventListener("click", () => {
          unlockAndStartBgm();
          playClick();
          this.engine.runMonth();
        });
      }
      if (snap.phase === "surprise") {
        this.root.querySelectorAll("[data-resolve]").forEach((btn) => {
          btn.addEventListener("click", () => {
            unlockAndStartBgm();
            playClick();
            const method = btn.dataset.resolve;
            this.engine.resolveSurprise(method);
          });
        });
      }
    }
  };
  async function boot() {
    try {
      await document.fonts.ready;
    } catch {
    }
    const root = document.getElementById("app");
    const canvas = document.getElementById("fx-canvas");
    if (root && canvas) {
      new PaycheckBalanceApp(root, canvas);
    }
  }
  void boot();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vaG9tZS9zYW5kYm94L25vZGVfbW9kdWxlcy9ldmVudGVtaXR0ZXIzL2luZGV4LmpzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8udHMiLCAiLi4vc3JjL2RhdGEudHMiLCAiLi4vLi4vaG9tZS9zYW5kYm94L25vZGVfbW9kdWxlcy9ldmVudGVtaXR0ZXIzL2luZGV4Lm1qcyIsICIuLi9zcmMvZW5naW5lLnRzIiwgIi4uL3NyYy9meC50cyIsICIuLi9zcmMvbWFpbi50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiJ3VzZSBzdHJpY3QnO1xuXG52YXIgaGFzID0gT2JqZWN0LnByb3RvdHlwZS5oYXNPd25Qcm9wZXJ0eVxuICAsIHByZWZpeCA9ICd+JztcblxuLyoqXG4gKiBDb25zdHJ1Y3RvciB0byBjcmVhdGUgYSBzdG9yYWdlIGZvciBvdXIgYEVFYCBvYmplY3RzLlxuICogQW4gYEV2ZW50c2AgaW5zdGFuY2UgaXMgYSBwbGFpbiBvYmplY3Qgd2hvc2UgcHJvcGVydGllcyBhcmUgZXZlbnQgbmFtZXMuXG4gKlxuICogQGNvbnN0cnVjdG9yXG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBFdmVudHMoKSB7fVxuXG4vL1xuLy8gV2UgdHJ5IHRvIG5vdCBpbmhlcml0IGZyb20gYE9iamVjdC5wcm90b3R5cGVgLiBJbiBzb21lIGVuZ2luZXMgY3JlYXRpbmcgYW5cbi8vIGluc3RhbmNlIGluIHRoaXMgd2F5IGlzIGZhc3RlciB0aGFuIGNhbGxpbmcgYE9iamVjdC5jcmVhdGUobnVsbClgIGRpcmVjdGx5LlxuLy8gSWYgYE9iamVjdC5jcmVhdGUobnVsbClgIGlzIG5vdCBzdXBwb3J0ZWQgd2UgcHJlZml4IHRoZSBldmVudCBuYW1lcyB3aXRoIGFcbi8vIGNoYXJhY3RlciB0byBtYWtlIHN1cmUgdGhhdCB0aGUgYnVpbHQtaW4gb2JqZWN0IHByb3BlcnRpZXMgYXJlIG5vdFxuLy8gb3ZlcnJpZGRlbiBvciB1c2VkIGFzIGFuIGF0dGFjayB2ZWN0b3IuXG4vL1xuaWYgKE9iamVjdC5jcmVhdGUpIHtcbiAgRXZlbnRzLnByb3RvdHlwZSA9IE9iamVjdC5jcmVhdGUobnVsbCk7XG5cbiAgLy9cbiAgLy8gVGhpcyBoYWNrIGlzIG5lZWRlZCBiZWNhdXNlIHRoZSBgX19wcm90b19fYCBwcm9wZXJ0eSBpcyBzdGlsbCBpbmhlcml0ZWQgaW5cbiAgLy8gc29tZSBvbGQgYnJvd3NlcnMgbGlrZSBBbmRyb2lkIDQsIGlQaG9uZSA1LjEsIE9wZXJhIDExIGFuZCBTYWZhcmkgNS5cbiAgLy9cbiAgaWYgKCFuZXcgRXZlbnRzKCkuX19wcm90b19fKSBwcmVmaXggPSBmYWxzZTtcbn1cblxuLyoqXG4gKiBSZXByZXNlbnRhdGlvbiBvZiBhIHNpbmdsZSBldmVudCBsaXN0ZW5lci5cbiAqXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHBhcmFtIHtCb29sZWFufSBbb25jZT1mYWxzZV0gU3BlY2lmeSBpZiB0aGUgbGlzdGVuZXIgaXMgYSBvbmUtdGltZSBsaXN0ZW5lci5cbiAqIEBjb25zdHJ1Y3RvclxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gRUUoZm4sIGNvbnRleHQsIG9uY2UpIHtcbiAgdGhpcy5mbiA9IGZuO1xuICB0aGlzLmNvbnRleHQgPSBjb250ZXh0O1xuICB0aGlzLm9uY2UgPSBvbmNlIHx8IGZhbHNlO1xufVxuXG4vKipcbiAqIEFkZCBhIGxpc3RlbmVyIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7RXZlbnRFbWl0dGVyfSBlbWl0dGVyIFJlZmVyZW5jZSB0byB0aGUgYEV2ZW50RW1pdHRlcmAgaW5zdGFuY2UuXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHBhcmFtIHtCb29sZWFufSBvbmNlIFNwZWNpZnkgaWYgdGhlIGxpc3RlbmVyIGlzIGEgb25lLXRpbWUgbGlzdGVuZXIuXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfVxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gYWRkTGlzdGVuZXIoZW1pdHRlciwgZXZlbnQsIGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIGlmICh0eXBlb2YgZm4gIT09ICdmdW5jdGlvbicpIHtcbiAgICB0aHJvdyBuZXcgVHlwZUVycm9yKCdUaGUgbGlzdGVuZXIgbXVzdCBiZSBhIGZ1bmN0aW9uJyk7XG4gIH1cblxuICB2YXIgbGlzdGVuZXIgPSBuZXcgRUUoZm4sIGNvbnRleHQgfHwgZW1pdHRlciwgb25jZSlcbiAgICAsIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnQ7XG5cbiAgaWYgKCFlbWl0dGVyLl9ldmVudHNbZXZ0XSkgZW1pdHRlci5fZXZlbnRzW2V2dF0gPSBsaXN0ZW5lciwgZW1pdHRlci5fZXZlbnRzQ291bnQrKztcbiAgZWxzZSBpZiAoIWVtaXR0ZXIuX2V2ZW50c1tldnRdLmZuKSBlbWl0dGVyLl9ldmVudHNbZXZ0XS5wdXNoKGxpc3RlbmVyKTtcbiAgZWxzZSBlbWl0dGVyLl9ldmVudHNbZXZ0XSA9IFtlbWl0dGVyLl9ldmVudHNbZXZ0XSwgbGlzdGVuZXJdO1xuXG4gIHJldHVybiBlbWl0dGVyO1xufVxuXG4vKipcbiAqIENsZWFyIGV2ZW50IGJ5IG5hbWUuXG4gKlxuICogQHBhcmFtIHtFdmVudEVtaXR0ZXJ9IGVtaXR0ZXIgUmVmZXJlbmNlIHRvIHRoZSBgRXZlbnRFbWl0dGVyYCBpbnN0YW5jZS5cbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldnQgVGhlIEV2ZW50IG5hbWUuXG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBjbGVhckV2ZW50KGVtaXR0ZXIsIGV2dCkge1xuICBpZiAoLS1lbWl0dGVyLl9ldmVudHNDb3VudCA9PT0gMCkgZW1pdHRlci5fZXZlbnRzID0gbmV3IEV2ZW50cygpO1xuICBlbHNlIGRlbGV0ZSBlbWl0dGVyLl9ldmVudHNbZXZ0XTtcbn1cblxuLyoqXG4gKiBNaW5pbWFsIGBFdmVudEVtaXR0ZXJgIGludGVyZmFjZSB0aGF0IGlzIG1vbGRlZCBhZ2FpbnN0IHRoZSBOb2RlLmpzXG4gKiBgRXZlbnRFbWl0dGVyYCBpbnRlcmZhY2UuXG4gKlxuICogQGNvbnN0cnVjdG9yXG4gKiBAcHVibGljXG4gKi9cbmZ1bmN0aW9uIEV2ZW50RW1pdHRlcigpIHtcbiAgdGhpcy5fZXZlbnRzID0gbmV3IEV2ZW50cygpO1xuICB0aGlzLl9ldmVudHNDb3VudCA9IDA7XG59XG5cbi8qKlxuICogUmV0dXJuIGFuIGFycmF5IGxpc3RpbmcgdGhlIGV2ZW50cyBmb3Igd2hpY2ggdGhlIGVtaXR0ZXIgaGFzIHJlZ2lzdGVyZWRcbiAqIGxpc3RlbmVycy5cbiAqXG4gKiBAcmV0dXJucyB7QXJyYXl9XG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuZXZlbnROYW1lcyA9IGZ1bmN0aW9uIGV2ZW50TmFtZXMoKSB7XG4gIHZhciBuYW1lcyA9IFtdXG4gICAgLCBldmVudHNcbiAgICAsIG5hbWU7XG5cbiAgaWYgKHRoaXMuX2V2ZW50c0NvdW50ID09PSAwKSByZXR1cm4gbmFtZXM7XG5cbiAgZm9yIChuYW1lIGluIChldmVudHMgPSB0aGlzLl9ldmVudHMpKSB7XG4gICAgaWYgKGhhcy5jYWxsKGV2ZW50cywgbmFtZSkpIG5hbWVzLnB1c2gocHJlZml4ID8gbmFtZS5zbGljZSgxKSA6IG5hbWUpO1xuICB9XG5cbiAgaWYgKE9iamVjdC5nZXRPd25Qcm9wZXJ0eVN5bWJvbHMpIHtcbiAgICByZXR1cm4gbmFtZXMuY29uY2F0KE9iamVjdC5nZXRPd25Qcm9wZXJ0eVN5bWJvbHMoZXZlbnRzKSk7XG4gIH1cblxuICByZXR1cm4gbmFtZXM7XG59O1xuXG4vKipcbiAqIFJldHVybiB0aGUgbGlzdGVuZXJzIHJlZ2lzdGVyZWQgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge0FycmF5fSBUaGUgcmVnaXN0ZXJlZCBsaXN0ZW5lcnMuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUubGlzdGVuZXJzID0gZnVuY3Rpb24gbGlzdGVuZXJzKGV2ZW50KSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50XG4gICAgLCBoYW5kbGVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmICghaGFuZGxlcnMpIHJldHVybiBbXTtcbiAgaWYgKGhhbmRsZXJzLmZuKSByZXR1cm4gW2hhbmRsZXJzLmZuXTtcblxuICBmb3IgKHZhciBpID0gMCwgbCA9IGhhbmRsZXJzLmxlbmd0aCwgZWUgPSBuZXcgQXJyYXkobCk7IGkgPCBsOyBpKyspIHtcbiAgICBlZVtpXSA9IGhhbmRsZXJzW2ldLmZuO1xuICB9XG5cbiAgcmV0dXJuIGVlO1xufTtcblxuLyoqXG4gKiBSZXR1cm4gdGhlIG51bWJlciBvZiBsaXN0ZW5lcnMgbGlzdGVuaW5nIHRvIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge051bWJlcn0gVGhlIG51bWJlciBvZiBsaXN0ZW5lcnMuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUubGlzdGVuZXJDb3VudCA9IGZ1bmN0aW9uIGxpc3RlbmVyQ291bnQoZXZlbnQpIHtcbiAgdmFyIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnRcbiAgICAsIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmICghbGlzdGVuZXJzKSByZXR1cm4gMDtcbiAgaWYgKGxpc3RlbmVycy5mbikgcmV0dXJuIDE7XG4gIHJldHVybiBsaXN0ZW5lcnMubGVuZ3RoO1xufTtcblxuLyoqXG4gKiBDYWxscyBlYWNoIG9mIHRoZSBsaXN0ZW5lcnMgcmVnaXN0ZXJlZCBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcmV0dXJucyB7Qm9vbGVhbn0gYHRydWVgIGlmIHRoZSBldmVudCBoYWQgbGlzdGVuZXJzLCBlbHNlIGBmYWxzZWAuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuZW1pdCA9IGZ1bmN0aW9uIGVtaXQoZXZlbnQsIGExLCBhMiwgYTMsIGE0LCBhNSkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcblxuICBpZiAoIXRoaXMuX2V2ZW50c1tldnRdKSByZXR1cm4gZmFsc2U7XG5cbiAgdmFyIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdXG4gICAgLCBsZW4gPSBhcmd1bWVudHMubGVuZ3RoXG4gICAgLCBhcmdzXG4gICAgLCBpO1xuXG4gIGlmIChsaXN0ZW5lcnMuZm4pIHtcbiAgICBpZiAobGlzdGVuZXJzLm9uY2UpIHRoaXMucmVtb3ZlTGlzdGVuZXIoZXZlbnQsIGxpc3RlbmVycy5mbiwgdW5kZWZpbmVkLCB0cnVlKTtcblxuICAgIHN3aXRjaCAobGVuKSB7XG4gICAgICBjYXNlIDE6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCksIHRydWU7XG4gICAgICBjYXNlIDI6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEpLCB0cnVlO1xuICAgICAgY2FzZSAzOiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiksIHRydWU7XG4gICAgICBjYXNlIDQ6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyLCBhMyksIHRydWU7XG4gICAgICBjYXNlIDU6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyLCBhMywgYTQpLCB0cnVlO1xuICAgICAgY2FzZSA2OiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiwgYTMsIGE0LCBhNSksIHRydWU7XG4gICAgfVxuXG4gICAgZm9yIChpID0gMSwgYXJncyA9IG5ldyBBcnJheShsZW4gLTEpOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgIGFyZ3NbaSAtIDFdID0gYXJndW1lbnRzW2ldO1xuICAgIH1cblxuICAgIGxpc3RlbmVycy5mbi5hcHBseShsaXN0ZW5lcnMuY29udGV4dCwgYXJncyk7XG4gIH0gZWxzZSB7XG4gICAgdmFyIGxlbmd0aCA9IGxpc3RlbmVycy5sZW5ndGhcbiAgICAgICwgajtcblxuICAgIGZvciAoaSA9IDA7IGkgPCBsZW5ndGg7IGkrKykge1xuICAgICAgaWYgKGxpc3RlbmVyc1tpXS5vbmNlKSB0aGlzLnJlbW92ZUxpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnNbaV0uZm4sIHVuZGVmaW5lZCwgdHJ1ZSk7XG5cbiAgICAgIHN3aXRjaCAobGVuKSB7XG4gICAgICAgIGNhc2UgMTogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQpOyBicmVhaztcbiAgICAgICAgY2FzZSAyOiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCwgYTEpOyBicmVhaztcbiAgICAgICAgY2FzZSAzOiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCwgYTEsIGEyKTsgYnJlYWs7XG4gICAgICAgIGNhc2UgNDogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQsIGExLCBhMiwgYTMpOyBicmVhaztcbiAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICBpZiAoIWFyZ3MpIGZvciAoaiA9IDEsIGFyZ3MgPSBuZXcgQXJyYXkobGVuIC0xKTsgaiA8IGxlbjsgaisrKSB7XG4gICAgICAgICAgICBhcmdzW2ogLSAxXSA9IGFyZ3VtZW50c1tqXTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICBsaXN0ZW5lcnNbaV0uZm4uYXBwbHkobGlzdGVuZXJzW2ldLmNvbnRleHQsIGFyZ3MpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJldHVybiB0cnVlO1xufTtcblxuLyoqXG4gKiBBZGQgYSBsaXN0ZW5lciBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IFtjb250ZXh0PXRoaXNdIFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vbiA9IGZ1bmN0aW9uIG9uKGV2ZW50LCBmbiwgY29udGV4dCkge1xuICByZXR1cm4gYWRkTGlzdGVuZXIodGhpcywgZXZlbnQsIGZuLCBjb250ZXh0LCBmYWxzZSk7XG59O1xuXG4vKipcbiAqIEFkZCBhIG9uZS10aW1lIGxpc3RlbmVyIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEBwYXJhbSB7RnVuY3Rpb259IGZuIFRoZSBsaXN0ZW5lciBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gW2NvbnRleHQ9dGhpc10gVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLm9uY2UgPSBmdW5jdGlvbiBvbmNlKGV2ZW50LCBmbiwgY29udGV4dCkge1xuICByZXR1cm4gYWRkTGlzdGVuZXIodGhpcywgZXZlbnQsIGZuLCBjb250ZXh0LCB0cnVlKTtcbn07XG5cbi8qKlxuICogUmVtb3ZlIHRoZSBsaXN0ZW5lcnMgb2YgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBPbmx5IHJlbW92ZSB0aGUgbGlzdGVuZXJzIHRoYXQgbWF0Y2ggdGhpcyBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gY29udGV4dCBPbmx5IHJlbW92ZSB0aGUgbGlzdGVuZXJzIHRoYXQgaGF2ZSB0aGlzIGNvbnRleHQuXG4gKiBAcGFyYW0ge0Jvb2xlYW59IG9uY2UgT25seSByZW1vdmUgb25lLXRpbWUgbGlzdGVuZXJzLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLnJlbW92ZUxpc3RlbmVyID0gZnVuY3Rpb24gcmVtb3ZlTGlzdGVuZXIoZXZlbnQsIGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuXG4gIGlmICghdGhpcy5fZXZlbnRzW2V2dF0pIHJldHVybiB0aGlzO1xuICBpZiAoIWZuKSB7XG4gICAgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICAgIHJldHVybiB0aGlzO1xuICB9XG5cbiAgdmFyIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmIChsaXN0ZW5lcnMuZm4pIHtcbiAgICBpZiAoXG4gICAgICBsaXN0ZW5lcnMuZm4gPT09IGZuICYmXG4gICAgICAoIW9uY2UgfHwgbGlzdGVuZXJzLm9uY2UpICYmXG4gICAgICAoIWNvbnRleHQgfHwgbGlzdGVuZXJzLmNvbnRleHQgPT09IGNvbnRleHQpXG4gICAgKSB7XG4gICAgICBjbGVhckV2ZW50KHRoaXMsIGV2dCk7XG4gICAgfVxuICB9IGVsc2Uge1xuICAgIGZvciAodmFyIGkgPSAwLCBldmVudHMgPSBbXSwgbGVuZ3RoID0gbGlzdGVuZXJzLmxlbmd0aDsgaSA8IGxlbmd0aDsgaSsrKSB7XG4gICAgICBpZiAoXG4gICAgICAgIGxpc3RlbmVyc1tpXS5mbiAhPT0gZm4gfHxcbiAgICAgICAgKG9uY2UgJiYgIWxpc3RlbmVyc1tpXS5vbmNlKSB8fFxuICAgICAgICAoY29udGV4dCAmJiBsaXN0ZW5lcnNbaV0uY29udGV4dCAhPT0gY29udGV4dClcbiAgICAgICkge1xuICAgICAgICBldmVudHMucHVzaChsaXN0ZW5lcnNbaV0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vXG4gICAgLy8gUmVzZXQgdGhlIGFycmF5LCBvciByZW1vdmUgaXQgY29tcGxldGVseSBpZiB3ZSBoYXZlIG5vIG1vcmUgbGlzdGVuZXJzLlxuICAgIC8vXG4gICAgaWYgKGV2ZW50cy5sZW5ndGgpIHRoaXMuX2V2ZW50c1tldnRdID0gZXZlbnRzLmxlbmd0aCA9PT0gMSA/IGV2ZW50c1swXSA6IGV2ZW50cztcbiAgICBlbHNlIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgfVxuXG4gIHJldHVybiB0aGlzO1xufTtcblxuLyoqXG4gKiBSZW1vdmUgYWxsIGxpc3RlbmVycywgb3IgdGhvc2Ugb2YgdGhlIHNwZWNpZmllZCBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gW2V2ZW50XSBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVBbGxMaXN0ZW5lcnMgPSBmdW5jdGlvbiByZW1vdmVBbGxMaXN0ZW5lcnMoZXZlbnQpIHtcbiAgdmFyIGV2dDtcblxuICBpZiAoZXZlbnQpIHtcbiAgICBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuICAgIGlmICh0aGlzLl9ldmVudHNbZXZ0XSkgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICB9IGVsc2Uge1xuICAgIHRoaXMuX2V2ZW50cyA9IG5ldyBFdmVudHMoKTtcbiAgICB0aGlzLl9ldmVudHNDb3VudCA9IDA7XG4gIH1cblxuICByZXR1cm4gdGhpcztcbn07XG5cbi8vXG4vLyBBbGlhcyBtZXRob2RzIG5hbWVzIGJlY2F1c2UgcGVvcGxlIHJvbGwgbGlrZSB0aGF0LlxuLy9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUub2ZmID0gRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVMaXN0ZW5lcjtcbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuYWRkTGlzdGVuZXIgPSBFdmVudEVtaXR0ZXIucHJvdG90eXBlLm9uO1xuXG4vL1xuLy8gRXhwb3NlIHRoZSBwcmVmaXguXG4vL1xuRXZlbnRFbWl0dGVyLnByZWZpeGVkID0gcHJlZml4O1xuXG4vL1xuLy8gQWxsb3cgYEV2ZW50RW1pdHRlcmAgdG8gYmUgaW1wb3J0ZWQgYXMgbW9kdWxlIG5hbWVzcGFjZS5cbi8vXG5FdmVudEVtaXR0ZXIuRXZlbnRFbWl0dGVyID0gRXZlbnRFbWl0dGVyO1xuXG4vL1xuLy8gRXhwb3NlIHRoZSBtb2R1bGUuXG4vL1xuaWYgKCd1bmRlZmluZWQnICE9PSB0eXBlb2YgbW9kdWxlKSB7XG4gIG1vZHVsZS5leHBvcnRzID0gRXZlbnRFbWl0dGVyO1xufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbyB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG5jb25zdCBhdWRpbyA9IGNyZWF0ZUF1ZGlvKHtcbiAgYmdtVm9sdW1lOiAwLjI4LFxuICBzZnhWb2x1bWU6IDAuNjUsXG4gIG11dGVTdG9yYWdlS2V5OiAncGF5Y2hlY2tfYmFsYW5jZV9tdXRlZCcsXG4gIGRlZmF1bHRTZnhNaW5HYXBNczogMzUsXG59KTtcblxubGV0IGxvYWRlZCA9IGZhbHNlO1xubGV0IHVubG9ja2VkID0gZmFsc2U7XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBpbml0QXVkaW8oKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChsb2FkZWQpIHJldHVybjtcbiAgbG9hZGVkID0gdHJ1ZTtcbiAgdHJ5IHtcbiAgICBhd2FpdCBhdWRpby5sb2FkKHtcbiAgICAgIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fbG9maS5tcDMnLFxuICAgICAgdGljazogJ2Fzc2V0cy9hdWRpby9zbGlkZXJfdGljay53YXYnLFxuICAgICAgY2xpY2s6ICdhc3NldHMvYXVkaW8vdWlfY2xpY2sud2F2JyxcbiAgICAgIGNvaW46ICdhc3NldHMvYXVkaW8vY29pbl9jaGltZS53YXYnLFxuICAgICAgYWxlcnQ6ICdhc3NldHMvYXVkaW8vYWxlcnRfYmlsbC53YXYnLFxuICAgICAgbW9udGhEb25lOiAnYXNzZXRzL2F1ZGlvL21vbnRoX2NvbXBsZXRlLndhdicsXG4gICAgICB3aW46ICdhc3NldHMvYXVkaW8vZmFuZmFyZV93aW4ud2F2JyxcbiAgICAgIGZhaWw6ICdhc3NldHMvYXVkaW8vb3ZlcmRyYWZ0X2ZhaWwud2F2JyxcbiAgICB9KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gR3JhY2VmdWwgZmFsbGJhY2sgaWYgYXVkaW8gYXNzZXRzIGZhaWwgdG8gZGVjb2RlIGluIGhlYWRsZXNzIGVudlxuICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgaWYgKCF1bmxvY2tlZCkge1xuICAgIHVubG9ja2VkID0gdHJ1ZTtcbiAgICBhdWRpby51bmxvY2soKTtcbiAgICBhdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yOCwgZmFkZU1zOiA2MDAgfSk7XG4gIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gIHJldHVybiBhdWRpby5pc011dGVkKCk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICB1bmxvY2tBbmRTdGFydEJnbSgpO1xuICBjb25zdCBuZXh0ID0gIWF1ZGlvLmlzTXV0ZWQoKTtcbiAgYXVkaW8uc2V0TXV0ZWQobmV4dCk7XG4gIHJldHVybiBuZXh0O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGxheVRpY2soKTogdm9pZCB7XG4gIGlmICghdW5sb2NrZWQpIHJldHVybjtcbiAgYXVkaW8ucGxheVNmeCgndGljaycsIHsgdm9sdW1lOiAwLjM1LCByYXRlOiAxLjAsIGppdHRlcjogMC4wNiwgbWluR2FwTXM6IDQ1IH0pO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGxheUNsaWNrKCk6IHZvaWQge1xuICBpZiAoIXVubG9ja2VkKSByZXR1cm47XG4gIGF1ZGlvLnBsYXlTZngoJ2NsaWNrJywgeyB2b2x1bWU6IDAuNTUsIGppdHRlcjogMC4wNCB9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBsYXlDb2luKCk6IHZvaWQge1xuICBpZiAoIXVubG9ja2VkKSByZXR1cm47XG4gIGF1ZGlvLnBsYXlTZngoJ2NvaW4nLCB7IHZvbHVtZTogMC43MiB9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBsYXlBbGVydCgpOiB2b2lkIHtcbiAgaWYgKCF1bmxvY2tlZCkgcmV0dXJuO1xuICBhdWRpby5wbGF5U2Z4KCdhbGVydCcsIHsgdm9sdW1lOiAwLjc1IH0pO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGxheU1vbnRoRG9uZSgpOiB2b2lkIHtcbiAgaWYgKCF1bmxvY2tlZCkgcmV0dXJuO1xuICBhdWRpby5wbGF5U2Z4KCdtb250aERvbmUnLCB7IHZvbHVtZTogMC42OCB9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBsYXlXaW4oKTogdm9pZCB7XG4gIGlmICghdW5sb2NrZWQpIHJldHVybjtcbiAgYXVkaW8ucGxheVNmeCgnd2luJywgeyB2b2x1bWU6IDAuOCB9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBsYXlGYWlsKCk6IHZvaWQge1xuICBpZiAoIXVubG9ja2VkKSByZXR1cm47XG4gIGF1ZGlvLnBsYXlTZngoJ2ZhaWwnLCB7IHZvbHVtZTogMC43MiB9KTtcbn1cbiIsICJpbXBvcnQgeyBDb21taXRtZW50Q2F0ZWdvcnksIFBheWNoZWNrRGF0YSwgU3VycHJpc2VCaWxsIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBUT1RBTF9NT05USFMgPSA2O1xuZXhwb3J0IGNvbnN0IFNBVklOR1NfR09BTCA9IDM2MDA7XG5leHBvcnQgY29uc3QgU1RBUlRJTkdfU0FWSU5HUyA9IDMwMDtcbmV4cG9ydCBjb25zdCBTVEFSVElOR19DSEVDS0lORyA9IDE1MDtcbmV4cG9ydCBjb25zdCBNSU5fR1JPQ0VSSUVTID0gMjUwO1xuZXhwb3J0IGNvbnN0IFNMSURFUl9TVEVQID0gMTA7XG5cbmV4cG9ydCBjb25zdCBNSUxFU1RPTkVfVEhSRVNIT0xEUyA9IFtcbiAgeyBhbW91bnQ6IDEwMDAsIHRpdGxlOiAnJDFLIFNhZmV0eSBOZXQnIH0sXG4gIHsgYW1vdW50OiAyNDAwLCB0aXRsZTogJyQyLjRLIEN1c2hpb24nIH0sXG4gIHsgYW1vdW50OiAzNjAwLCB0aXRsZTogJyQzLjZLIEZyZWVkb20nIH0sXG5dIGFzIGNvbnN0O1xuXG5leHBvcnQgY29uc3QgUEFZQ0hFQ0s6IFBheWNoZWNrRGF0YSA9IHtcbiAgZ3Jvc3NQYXk6IDQwMDAsXG4gIGRlZHVjdGlvbnM6IFtcbiAgICB7IGxhYmVsOiAnRmVkZXJhbCBJbmNvbWUgVGF4JywgYW1vdW50OiA0ODAsIHBjdExhYmVsOiAnMTIlJyB9LFxuICAgIHsgbGFiZWw6ICdTdGF0ZSBJbmNvbWUgVGF4JywgYW1vdW50OiAxNjAsIHBjdExhYmVsOiAnNCUnIH0sXG4gICAgeyBsYWJlbDogJ0ZJQ0EgKFNvYy4gU2VjLiAmIE1lZC4pJywgYW1vdW50OiAyMjAsIHBjdExhYmVsOiAnNS41JScgfSxcbiAgICB7IGxhYmVsOiAnSGVhbHRoICYgRGVudGFsIEJlbmVmaXRzJywgYW1vdW50OiAxNDAsIHBjdExhYmVsOiAnMy41JScgfSxcbiAgXSxcbiAgdG90YWxEZWR1Y3Rpb25zOiAxMDAwLFxuICBuZXRQYXk6IDMwMDAsXG59O1xuXG5leHBvcnQgY29uc3QgQ09NTUlUTUVOVF9DQVRFR09SSUVTOiBDb21taXRtZW50Q2F0ZWdvcnlbXSA9IFtcbiAge1xuICAgIGtleTogJ2hvdXNpbmcnLFxuICAgIHRpdGxlOiAnSG91c2luZyAoRml4ZWQgTmVlZCknLFxuICAgIGJ1Y2tldDogJ25lZWRzJyxcbiAgICBjaG9pY2VzOiBbXG4gICAgICB7IGlkOiAnc3R1ZGlvJywgbGFiZWw6ICdTb2xvIFN0dWRpbycsIGNvc3Q6IDExNTAsIG5vdGU6ICdQcml2YXRlIHNwYWNlJyB9LFxuICAgICAgeyBpZDogJ3Jvb21tYXRlJywgbGFiZWw6ICdSb29tbWF0ZSAyQlInLCBjb3N0OiA5MjAsIG5vdGU6ICdTYXZlcyAkMjMwL21vJywgaXNTYXZlcjogdHJ1ZSB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBrZXk6ICd0cmFuc2l0JyxcbiAgICB0aXRsZTogJ0NvbW11dGUgKEZpeGVkIE5lZWQpJyxcbiAgICBidWNrZXQ6ICduZWVkcycsXG4gICAgY2hvaWNlczogW1xuICAgICAgeyBpZDogJ2NhcicsIGxhYmVsOiAnQ2FyICsgUGFya2luZycsIGNvc3Q6IDI1MCwgbm90ZTogJ0ZsZXhpYmxlIGRyaXZlJyB9LFxuICAgICAgeyBpZDogJ21ldHJvJywgbGFiZWw6ICdNZXRybyBSYWlsIFBhc3MnLCBjb3N0OiAxMzAsIG5vdGU6ICdTYXZlcyAkMTIwL21vJywgaXNTYXZlcjogdHJ1ZSB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBrZXk6ICdzdWJzY3JpcHRpb25zJyxcbiAgICB0aXRsZTogJ1N1YnNjcmlwdGlvbnMgKEZpeGVkIFdhbnQpJyxcbiAgICBidWNrZXQ6ICd3YW50cycsXG4gICAgY2hvaWNlczogW1xuICAgICAgeyBpZDogJ2FsbCcsIGxhYmVsOiAnQWxsIEFwcHMgKyBHeW0nLCBjb3N0OiAxNDAsIG5vdGU6ICdGdWxsIGJ1bmRsZScgfSxcbiAgICAgIHsgaWQ6ICdsZWFuJywgbGFiZWw6ICdFc3NlbnRpYWxzIE9ubHknLCBjb3N0OiA1MCwgbm90ZTogJ1NhdmVzICQ5MC9tbycsIGlzU2F2ZXI6IHRydWUgfSxcbiAgICBdLFxuICB9LFxuXTtcblxuZXhwb3J0IGNvbnN0IE1PTlRIX1RIRU1FUyA9IFtcbiAgeyBtb250aDogMSwgbmFtZTogJ01vbnRoIDEnLCBzdWJ0aXRsZTogJ0ZpcnN0IEZ1bGwtVGltZSBQYXljaGVjaycgfSxcbiAgeyBtb250aDogMiwgbmFtZTogJ01vbnRoIDInLCBzdWJ0aXRsZTogJ0NvbW11dGUgQ3VydmViYWxsJyB9LFxuICB7IG1vbnRoOiAzLCBuYW1lOiAnTW9udGggMycsIHN1YnRpdGxlOiAnTWlkLVF1YXJ0ZXIgUmh5dGhtJyB9LFxuICB7IG1vbnRoOiA0LCBuYW1lOiAnTW9udGggNCcsIHN1YnRpdGxlOiAnSGVhbHRoICYgRGVudGFsIENoZWNrJyB9LFxuICB7IG1vbnRoOiA1LCBuYW1lOiAnTW9udGggNScsIHN1YnRpdGxlOiAnU2Vhc29uYWwgVXRpbGl0eSBTcGlrZScgfSxcbiAgeyBtb250aDogNiwgbmFtZTogJ01vbnRoIDYnLCBzdWJ0aXRsZTogJ0ZpbmFsIFNwcmludCB0byBHb2FsJyB9LFxuXSBhcyBjb25zdDtcblxuZXhwb3J0IGNvbnN0IFNVUlBSSVNFX0JJTExTOiBSZWNvcmQ8bnVtYmVyLCBTdXJwcmlzZUJpbGw+ID0ge1xuICAyOiB7XG4gICAgaWQ6ICdjYXJfcmVwYWlyJyxcbiAgICBtb250aDogMixcbiAgICBkYXk6IDIxLFxuICAgIHRpdGxlOiAnVW5leHBlY3RlZCBDYXIgUmVwYWlyJyxcbiAgICBkZXNjcmlwdGlvbjogJ1dvcm4gYnJha2UgcGFkcyAmIGJlbHQgc3F1ZWFsIG5lZWQgaW1tZWRpYXRlIHNob3Agc2VydmljZSBiZWZvcmUgeW91ciBjb21tdXRlLicsXG4gICAgYmFzZUNvc3Q6IDQyMCxcbiAgICBkaXNjb3VudEtleTogJ3RyYW5zaXQnLFxuICAgIGRpc2NvdW50Q2hvaWNlSWQ6ICdtZXRybycsXG4gICAgZGlzY291bnRlZENvc3Q6IDE2MCxcbiAgICBkaXNjb3VudE5vdGU6ICdNZXRybyBSYWlsIFBhc3MgYXZvaWRlZCBtYWpvciBjYXIgd2VhciBcdTIwMTQgb25seSBhIHF1aWNrIGJpa2UvdHJhbnNpdCBnZWFyIGZpeCAoJDE2MCkhJyxcbiAgfSxcbiAgMzoge1xuICAgIGlkOiAncGhvbmVfc2NyZWVuJyxcbiAgICBtb250aDogMyxcbiAgICBkYXk6IDE5LFxuICAgIHRpdGxlOiAnQ3JhY2tlZCBQaG9uZSBTY3JlZW4nLFxuICAgIGRlc2NyaXB0aW9uOiAnWW91ciBwaG9uZSBzbGlwcGVkIG9uIHRoZSBzaWRld2FsayBhbmQgbmVlZHMgYSBzYW1lLWRheSBzY3JlZW4gcmVwbGFjZW1lbnQgZm9yIHdvcmsgMkZBLicsXG4gICAgYmFzZUNvc3Q6IDE4MCxcbiAgfSxcbiAgNDoge1xuICAgIGlkOiAnZGVudGFsX2NvcGF5JyxcbiAgICBtb250aDogNCxcbiAgICBkYXk6IDIyLFxuICAgIHRpdGxlOiAnVXJnZW50IERlbnRhbCBDb3BheScsXG4gICAgZGVzY3JpcHRpb246ICdVbmV4cGVjdGVkIGNoaXBwZWQgdG9vdGggcmVwYWlyIFx1MjAxNCB5b3VyIGhlYWx0aCBwbGFuIGNvdmVyZWQgbW9zdCwgbGVhdmluZyBhIGNvcGF5IGJhbGFuY2UuJyxcbiAgICBiYXNlQ29zdDogMzQwLFxuICB9LFxuICA1OiB7XG4gICAgaWQ6ICd1dGlsaXR5X3NwaWtlJyxcbiAgICBtb250aDogNSxcbiAgICBkYXk6IDIzLFxuICAgIHRpdGxlOiAnQ29sZC1TbmFwIFV0aWxpdHkgU3Bpa2UnLFxuICAgIGRlc2NyaXB0aW9uOiAnQSBmcmVlemluZyB3ZWVrIGRvdWJsZWQgaGVhdGluZyAmIGVsZWN0cmljIHVzYWdlIG9uIHRoaXMgbW9udGhcdTIwMTlzIGJpbGwuJyxcbiAgICBiYXNlQ29zdDogNDQwLFxuICAgIGRpc2NvdW50S2V5OiAnaG91c2luZycsXG4gICAgZGlzY291bnRDaG9pY2VJZDogJ3Jvb21tYXRlJyxcbiAgICBkaXNjb3VudGVkQ29zdDogMjQwLFxuICAgIGRpc2NvdW50Tm90ZTogJ1NwbGl0dGluZyB1dGlsaXRpZXMgd2l0aCB5b3VyIHJvb21tYXRlIGN1dCB0aGlzIHNwaWtlIG5lYXJseSBpbiBoYWxmICgkMjQwKSEnLFxuICB9LFxuICA2OiB7XG4gICAgaWQ6ICdhdXRvX3JlZycsXG4gICAgbW9udGg6IDYsXG4gICAgZGF5OiAyMCxcbiAgICB0aXRsZTogJ0FubnVhbCBJbnNwZWN0aW9uICYgRmVlcycsXG4gICAgZGVzY3JpcHRpb246ICdTdGF0ZSB2ZWhpY2xlIGluc3BlY3Rpb24sIHJlZ2lzdHJhdGlvbiByZW5ld2FsLCBhbmQgdGlyZSByb3RhdGlvbiBjYW1lIGR1ZS4nLFxuICAgIGJhc2VDb3N0OiAyNDAsXG4gICAgZGlzY291bnRLZXk6ICd0cmFuc2l0JyxcbiAgICBkaXNjb3VudENob2ljZUlkOiAnbWV0cm8nLFxuICAgIGRpc2NvdW50ZWRDb3N0OiA5MCxcbiAgICBkaXNjb3VudE5vdGU6ICdObyBjYXIgcmVnaXN0cmF0aW9uIG5lZWRlZCBvbiBNZXRybyBSYWlsIFx1MjAxNCBqdXN0IGFuIGFubnVhbCB0cmFuc2l0IGNhcmQgcmVuZXdhbCAoJDkwKSEnLFxuICB9LFxufTtcbiIsICJpbXBvcnQgRXZlbnRFbWl0dGVyIGZyb20gJy4vaW5kZXguanMnXG5cbmV4cG9ydCB7IEV2ZW50RW1pdHRlciB9XG5leHBvcnQgZGVmYXVsdCBFdmVudEVtaXR0ZXJcbiIsICJpbXBvcnQgRXZlbnRFbWl0dGVyIGZyb20gJ2V2ZW50ZW1pdHRlcjMnO1xuaW1wb3J0IHtcbiAgQ09NTUlUTUVOVF9DQVRFR09SSUVTLFxuICBNSUxFU1RPTkVfVEhSRVNIT0xEUyxcbiAgTUlOX0dST0NFUklFUyxcbiAgUEFZQ0hFQ0ssXG4gIFNBVklOR1NfR09BTCxcbiAgU0xJREVSX1NURVAsXG4gIFNUQVJUSU5HX0NIRUNLSU5HLFxuICBTVEFSVElOR19TQVZJTkdTLFxuICBTVVJQUklTRV9CSUxMUyxcbiAgVE9UQUxfTU9OVEhTLFxufSBmcm9tICcuL2RhdGEnO1xuaW1wb3J0IHtcbiAgQWN0aXZlU3VycHJpc2UsXG4gIEFsbG9jYXRpb24sXG4gIENvbW1pdG1lbnRzU3RhdGUsXG4gIEdhbWVQaGFzZSxcbiAgR2FtZVN0YXRlU25hcHNob3QsXG4gIExlZGdlckVudHJ5LFxuICBNb250aFJlY29yZCxcbiAgU2NyZWVuVHlwZSxcbiAgU3VycHJpc2VSZXNvbHV0aW9uLFxufSBmcm9tICcuL3R5cGVzJztcblxuaW50ZXJmYWNlIFNjaGVkdWxlZEV2ZW50IHtcbiAgZGF5OiBudW1iZXI7XG4gIHRyaWdnZXJlZDogYm9vbGVhbjtcbiAgcnVuOiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgQnVkZ2V0RW5naW5lIGV4dGVuZHMgRXZlbnRFbWl0dGVyIHtcbiAgcHJpdmF0ZSBwaGFzZTogR2FtZVBoYXNlID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBtb250aCA9IDE7XG4gIHByaXZhdGUgc2ltRGF5ID0gMTtcbiAgcHJpdmF0ZSBjaGVja2luZyA9IFNUQVJUSU5HX0NIRUNLSU5HO1xuICBwcml2YXRlIHNhdmluZ3MgPSBTVEFSVElOR19TQVZJTkdTO1xuICBwcml2YXRlIG92ZXJkcmFmdENvdW50ID0gMDtcbiAgcHJpdmF0ZSBjb21taXRtZW50czogQ29tbWl0bWVudHNTdGF0ZSA9IHtcbiAgICBob3VzaW5nOiAnc3R1ZGlvJyxcbiAgICB0cmFuc2l0OiAnY2FyJyxcbiAgICBzdWJzY3JpcHRpb25zOiAnYWxsJyxcbiAgfTtcbiAgcHJpdmF0ZSBhbGxvY2F0aW9uOiBBbGxvY2F0aW9uID0ge1xuICAgIG5lZWRzOiAxNjUwLFxuICAgIHdhbnRzOiA3NTAsXG4gICAgc2F2aW5nczogNjAwLFxuICB9O1xuICBwcml2YXRlIGxlZGdlcjogTGVkZ2VyRW50cnlbXSA9IFtdO1xuICBwcml2YXRlIGFjdGl2ZVN1cnByaXNlOiBBY3RpdmVTdXJwcmlzZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGhpc3Rvcnk6IE1vbnRoUmVjb3JkW10gPSBbXTtcbiAgcHJpdmF0ZSB1bmxvY2tlZE1pbGVzdG9uZXM6IG51bWJlcltdID0gW107XG4gIHByaXZhdGUgbGFzdE1vbnRoU2F2ZWQgPSAwO1xuICBwcml2YXRlIG92ZXJkcmFmdFNob3J0ZmFsbCA9IDA7XG4gIHByaXZhdGUgb3ZlcmRyYWZ0Q2F1c2UgPSAnJztcblxuICBwcml2YXRlIHNpbVRpbWVyID0gMDtcbiAgcHJpdmF0ZSBzY2hlZHVsZWQ6IFNjaGVkdWxlZEV2ZW50W10gPSBbXTtcbiAgcHJpdmF0ZSB3YW50c1NlY29uZEhhbGZBbW91bnQgPSAwO1xuICBwcml2YXRlIHdhbnRzU2Vjb25kSGFsZkN1dCA9IGZhbHNlO1xuICBwcml2YXRlIG1vbnRoU3VycHJpc2VQYWlkID0gMDtcbiAgcHJpdmF0ZSBwYXVzZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcigpO1xuICAgIHRoaXMucmVzZXRJbnRlcm5hbCgndGl0bGUnKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVzZXRJbnRlcm5hbChpbml0aWFsUGhhc2U6IEdhbWVQaGFzZSk6IHZvaWQge1xuICAgIHRoaXMucGhhc2UgPSBpbml0aWFsUGhhc2U7XG4gICAgdGhpcy5tb250aCA9IDE7XG4gICAgdGhpcy5zaW1EYXkgPSAxO1xuICAgIHRoaXMuY2hlY2tpbmcgPSBTVEFSVElOR19DSEVDS0lORztcbiAgICB0aGlzLnNhdmluZ3MgPSBTVEFSVElOR19TQVZJTkdTO1xuICAgIHRoaXMub3ZlcmRyYWZ0Q291bnQgPSAwO1xuICAgIHRoaXMuY29tbWl0bWVudHMgPSB7XG4gICAgICBob3VzaW5nOiAnc3R1ZGlvJyxcbiAgICAgIHRyYW5zaXQ6ICdjYXInLFxuICAgICAgc3Vic2NyaXB0aW9uczogJ2FsbCcsXG4gICAgfTtcbiAgICB0aGlzLmFsbG9jYXRpb24gPSB7XG4gICAgICBuZWVkczogdGhpcy5nZXRNaW5OZWVkc1RvdGFsKCksXG4gICAgICB3YW50czogUEFZQ0hFQ0submV0UGF5IC0gdGhpcy5nZXRNaW5OZWVkc1RvdGFsKCkgLSA2MDAsXG4gICAgICBzYXZpbmdzOiA2MDAsXG4gICAgfTtcbiAgICB0aGlzLmxlZGdlciA9IFtdO1xuICAgIHRoaXMuYWN0aXZlU3VycHJpc2UgPSBudWxsO1xuICAgIHRoaXMuaGlzdG9yeSA9IFtdO1xuICAgIHRoaXMudW5sb2NrZWRNaWxlc3RvbmVzID0gW107XG4gICAgdGhpcy5sYXN0TW9udGhTYXZlZCA9IDA7XG4gICAgdGhpcy5vdmVyZHJhZnRTaG9ydGZhbGwgPSAwO1xuICAgIHRoaXMub3ZlcmRyYWZ0Q2F1c2UgPSAnJztcbiAgICB0aGlzLnNjaGVkdWxlZCA9IFtdO1xuICAgIHRoaXMuc2ltVGltZXIgPSAwO1xuICAgIHRoaXMud2FudHNTZWNvbmRIYWxmQW1vdW50ID0gMDtcbiAgICB0aGlzLndhbnRzU2Vjb25kSGFsZkN1dCA9IGZhbHNlO1xuICAgIHRoaXMubW9udGhTdXJwcmlzZVBhaWQgPSAwO1xuICAgIHRoaXMucGF1c2VkID0gZmFsc2U7XG4gICAgdGhpcy5lbWl0Q2hhbmdlKCk7XG4gIH1cblxuICBwdWJsaWMgc3RhcnRHYW1lKCk6IHZvaWQge1xuICAgIHRoaXMucmVzZXRJbnRlcm5hbCgnYWxsb2NhdGUnKTtcbiAgICB0aGlzLmVtaXQoJ3N0YXJ0ZWQnKTtcbiAgfVxuXG4gIHB1YmxpYyByZXN0YXJ0R2FtZSgpOiB2b2lkIHtcbiAgICB0aGlzLnJlc2V0SW50ZXJuYWwoJ2FsbG9jYXRlJyk7XG4gICAgdGhpcy5lbWl0KCdzdGFydGVkJyk7XG4gIH1cblxuICBwdWJsaWMgc2V0UGF1c2VkKHA6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLnBhdXNlZCA9IHA7XG4gIH1cblxuICBwdWJsaWMgZ2V0Q29tbWl0bWVudENvc3Qoa2V5OiBrZXlvZiBDb21taXRtZW50c1N0YXRlKTogbnVtYmVyIHtcbiAgICBjb25zdCBjYXQgPSBDT01NSVRNRU5UX0NBVEVHT1JJRVMuZmluZCgoYykgPT4gYy5rZXkgPT09IGtleSk7XG4gICAgaWYgKCFjYXQpIHJldHVybiAwO1xuICAgIGNvbnN0IGNob2ljZSA9IGNhdC5jaG9pY2VzLmZpbmQoKGNoKSA9PiBjaC5pZCA9PT0gdGhpcy5jb21taXRtZW50c1trZXldKTtcbiAgICByZXR1cm4gY2hvaWNlID8gY2hvaWNlLmNvc3QgOiBjYXQuY2hvaWNlc1swXS5jb3N0O1xuICB9XG5cbiAgcHVibGljIGdldEZpeGVkTmVlZHMoKTogbnVtYmVyIHtcbiAgICByZXR1cm4gdGhpcy5nZXRDb21taXRtZW50Q29zdCgnaG91c2luZycpICsgdGhpcy5nZXRDb21taXRtZW50Q29zdCgndHJhbnNpdCcpO1xuICB9XG5cbiAgcHVibGljIGdldE1pbk5lZWRzVG90YWwoKTogbnVtYmVyIHtcbiAgICByZXR1cm4gdGhpcy5nZXRGaXhlZE5lZWRzKCkgKyBNSU5fR1JPQ0VSSUVTO1xuICB9XG5cbiAgcHVibGljIGdldEZpeGVkV2FudHMoKTogbnVtYmVyIHtcbiAgICByZXR1cm4gdGhpcy5nZXRDb21taXRtZW50Q29zdCgnc3Vic2NyaXB0aW9ucycpO1xuICB9XG5cbiAgcHVibGljIGdldFJlbWFpbmluZ1RvQWxsb2NhdGUoKTogbnVtYmVyIHtcbiAgICByZXR1cm4gUEFZQ0hFQ0submV0UGF5IC0gKHRoaXMuYWxsb2NhdGlvbi5uZWVkcyArIHRoaXMuYWxsb2NhdGlvbi53YW50cyArIHRoaXMuYWxsb2NhdGlvbi5zYXZpbmdzKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRDb21taXRtZW50KGtleToga2V5b2YgQ29tbWl0bWVudHNTdGF0ZSwgY2hvaWNlSWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAnYWxsb2NhdGUnKSByZXR1cm47XG4gICAgaWYgKHRoaXMuY29tbWl0bWVudHNba2V5XSA9PT0gY2hvaWNlSWQpIHJldHVybjtcblxuICAgIGNvbnN0IHByZXZGaXhlZE5lZWRzID0gdGhpcy5nZXRGaXhlZE5lZWRzKCk7XG4gICAgY29uc3QgcHJldkZpeGVkV2FudHMgPSB0aGlzLmdldEZpeGVkV2FudHMoKTtcblxuICAgIHRoaXMuY29tbWl0bWVudHNba2V5XSA9IGNob2ljZUlkO1xuXG4gICAgY29uc3QgbmV4dE1pbk5lZWRzID0gdGhpcy5nZXRNaW5OZWVkc1RvdGFsKCk7XG4gICAgY29uc3QgbmV4dEZpeGVkV2FudHMgPSB0aGlzLmdldEZpeGVkV2FudHMoKTtcbiAgICBjb25zdCBuZWVkc0RlbHRhID0gdGhpcy5nZXRGaXhlZE5lZWRzKCkgLSBwcmV2Rml4ZWROZWVkcztcbiAgICBjb25zdCB3YW50c0RlbHRhID0gbmV4dEZpeGVkV2FudHMgLSBwcmV2Rml4ZWRXYW50cztcblxuICAgIGlmIChuZWVkc0RlbHRhIDwgMCkge1xuICAgICAgLy8gTG93ZXJpbmcgZml4ZWQgbmVlZHMgZnJlZXMgbW9uZXkgaW50byB1bmFsbG9jYXRlZCBwb29sXG4gICAgICB0aGlzLmFsbG9jYXRpb24ubmVlZHMgPSBNYXRoLm1heChuZXh0TWluTmVlZHMsIHRoaXMuYWxsb2NhdGlvbi5uZWVkcyArIG5lZWRzRGVsdGEpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5hbGxvY2F0aW9uLm5lZWRzIDwgbmV4dE1pbk5lZWRzKSB7XG4gICAgICB0aGlzLmFsbG9jYXRpb24ubmVlZHMgPSBuZXh0TWluTmVlZHM7XG4gICAgfVxuXG4gICAgaWYgKHdhbnRzRGVsdGEgPCAwKSB7XG4gICAgICB0aGlzLmFsbG9jYXRpb24ud2FudHMgPSBNYXRoLm1heChuZXh0Rml4ZWRXYW50cywgdGhpcy5hbGxvY2F0aW9uLndhbnRzICsgd2FudHNEZWx0YSk7XG4gICAgfSBlbHNlIGlmICh0aGlzLmFsbG9jYXRpb24ud2FudHMgPCBuZXh0Rml4ZWRXYW50cykge1xuICAgICAgdGhpcy5hbGxvY2F0aW9uLndhbnRzID0gbmV4dEZpeGVkV2FudHM7XG4gICAgfVxuXG4gICAgdGhpcy5lbWl0Q2hhbmdlKCk7XG4gIH1cblxuICBwdWJsaWMgc2V0QnVja2V0KGJ1Y2tldDoga2V5b2YgQWxsb2NhdGlvbiwgcmF3VmFsdWU6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAnYWxsb2NhdGUnKSByZXR1cm47XG4gICAgY29uc3Qgc25hcHBlZCA9IE1hdGgucm91bmQocmF3VmFsdWUgLyBTTElERVJfU1RFUCkgKiBTTElERVJfU1RFUDtcbiAgICBjb25zdCBtaW5WYWwgPVxuICAgICAgYnVja2V0ID09PSAnbmVlZHMnXG4gICAgICAgID8gdGhpcy5nZXRNaW5OZWVkc1RvdGFsKClcbiAgICAgICAgOiBidWNrZXQgPT09ICd3YW50cydcbiAgICAgICAgICA/IHRoaXMuZ2V0Rml4ZWRXYW50cygpXG4gICAgICAgICAgOiAwO1xuICAgIGNvbnN0IGNsYW1wZWQgPSBNYXRoLm1heChtaW5WYWwsIE1hdGgubWluKFBBWUNIRUNLLm5ldFBheSwgc25hcHBlZCkpO1xuICAgIGlmICh0aGlzLmFsbG9jYXRpb25bYnVja2V0XSA9PT0gY2xhbXBlZCkgcmV0dXJuO1xuICAgIHRoaXMuYWxsb2NhdGlvbltidWNrZXRdID0gY2xhbXBlZDtcbiAgICB0aGlzLmVtaXQoJ2FsbG9jYXRpb25UaWNrJyk7XG4gICAgdGhpcy5lbWl0Q2hhbmdlKCk7XG4gIH1cblxuICBwdWJsaWMgYmFsYW5jZUludG9TYXZpbmdzKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAnYWxsb2NhdGUnKSByZXR1cm47XG4gICAgY29uc3QgcmVtID0gdGhpcy5nZXRSZW1haW5pbmdUb0FsbG9jYXRlKCk7XG4gICAgaWYgKHJlbSA9PT0gMCkgcmV0dXJuO1xuXG4gICAgaWYgKHJlbSA+IDApIHtcbiAgICAgIHRoaXMuYWxsb2NhdGlvbi5zYXZpbmdzICs9IHJlbTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gT3Zlci1hbGxvY2F0ZWQ6IHRyaW0gc2F2aW5ncyBmaXJzdCwgdGhlbiB2YXJpYWJsZSB3YW50cywgdGhlbiB2YXJpYWJsZSBuZWVkc1xuICAgICAgbGV0IGV4Y2VzcyA9IC1yZW07XG4gICAgICBjb25zdCB0cmltU2F2ID0gTWF0aC5taW4odGhpcy5hbGxvY2F0aW9uLnNhdmluZ3MsIGV4Y2Vzcyk7XG4gICAgICB0aGlzLmFsbG9jYXRpb24uc2F2aW5ncyAtPSB0cmltU2F2O1xuICAgICAgZXhjZXNzIC09IHRyaW1TYXY7XG5cbiAgICAgIGlmIChleGNlc3MgPiAwKSB7XG4gICAgICAgIGNvbnN0IHZhcldhbnRzID0gTWF0aC5tYXgoMCwgdGhpcy5hbGxvY2F0aW9uLndhbnRzIC0gdGhpcy5nZXRGaXhlZFdhbnRzKCkpO1xuICAgICAgICBjb25zdCB0cmltV2FudHMgPSBNYXRoLm1pbih2YXJXYW50cywgZXhjZXNzKTtcbiAgICAgICAgdGhpcy5hbGxvY2F0aW9uLndhbnRzIC09IHRyaW1XYW50cztcbiAgICAgICAgZXhjZXNzIC09IHRyaW1XYW50cztcbiAgICAgIH1cblxuICAgICAgaWYgKGV4Y2VzcyA+IDApIHtcbiAgICAgICAgY29uc3QgdmFyTmVlZHMgPSBNYXRoLm1heCgwLCB0aGlzLmFsbG9jYXRpb24ubmVlZHMgLSB0aGlzLmdldE1pbk5lZWRzVG90YWwoKSk7XG4gICAgICAgIGNvbnN0IHRyaW1OZWVkcyA9IE1hdGgubWluKHZhck5lZWRzLCBleGNlc3MpO1xuICAgICAgICB0aGlzLmFsbG9jYXRpb24ubmVlZHMgLT0gdHJpbU5lZWRzO1xuICAgICAgfVxuICAgIH1cbiAgICB0aGlzLmVtaXRDaGFuZ2UoKTtcbiAgfVxuXG4gIHB1YmxpYyBzbmFwNTAzMDIwKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAnYWxsb2NhdGUnKSByZXR1cm47XG4gICAgY29uc3QgbWluTmVlZHMgPSB0aGlzLmdldE1pbk5lZWRzVG90YWwoKTtcbiAgICBjb25zdCBtaW5XYW50cyA9IHRoaXMuZ2V0Rml4ZWRXYW50cygpO1xuICAgIGNvbnN0IHRhcmdldE5lZWRzID0gTWF0aC5tYXgobWluTmVlZHMsIE1hdGgucm91bmQoKFBBWUNIRUNLLm5ldFBheSAqIDAuNSkgLyBTTElERVJfU1RFUCkgKiBTTElERVJfU1RFUCk7XG4gICAgY29uc3QgdGFyZ2V0U2F2aW5ncyA9IE1hdGgucm91bmQoKFBBWUNIRUNLLm5ldFBheSAqIDAuMikgLyBTTElERVJfU1RFUCkgKiBTTElERVJfU1RFUDtcbiAgICBsZXQgdGFyZ2V0V2FudHMgPSBQQVlDSEVDSy5uZXRQYXkgLSB0YXJnZXROZWVkcyAtIHRhcmdldFNhdmluZ3M7XG5cbiAgICBpZiAodGFyZ2V0V2FudHMgPCBtaW5XYW50cykge1xuICAgICAgdGFyZ2V0V2FudHMgPSBtaW5XYW50cztcbiAgICAgIGNvbnN0IHJlbVNhdmluZ3MgPSBNYXRoLm1heCgwLCBQQVlDSEVDSy5uZXRQYXkgLSB0YXJnZXROZWVkcyAtIHRhcmdldFdhbnRzKTtcbiAgICAgIHRoaXMuYWxsb2NhdGlvbiA9IHsgbmVlZHM6IHRhcmdldE5lZWRzLCB3YW50czogdGFyZ2V0V2FudHMsIHNhdmluZ3M6IHJlbVNhdmluZ3MgfTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5hbGxvY2F0aW9uID0geyBuZWVkczogdGFyZ2V0TmVlZHMsIHdhbnRzOiB0YXJnZXRXYW50cywgc2F2aW5nczogdGFyZ2V0U2F2aW5ncyB9O1xuICAgIH1cbiAgICB0aGlzLmVtaXRDaGFuZ2UoKTtcbiAgfVxuXG4gIHB1YmxpYyBydW5Nb250aCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ2FsbG9jYXRlJykgcmV0dXJuO1xuICAgIGlmICh0aGlzLmdldFJlbWFpbmluZ1RvQWxsb2NhdGUoKSAhPT0gMCkgcmV0dXJuO1xuXG4gICAgdGhpcy5waGFzZSA9ICdzaW11bGF0aW5nJztcbiAgICB0aGlzLnNpbURheSA9IDE7XG4gICAgdGhpcy5zaW1UaW1lciA9IDA7XG4gICAgdGhpcy5sZWRnZXIgPSBbXTtcbiAgICB0aGlzLmFjdGl2ZVN1cnByaXNlID0gbnVsbDtcbiAgICB0aGlzLm1vbnRoU3VycHJpc2VQYWlkID0gMDtcbiAgICB0aGlzLndhbnRzU2Vjb25kSGFsZkN1dCA9IGZhbHNlO1xuXG4gICAgY29uc3QgZml4ZWROZWVkcyA9IHRoaXMuZ2V0Rml4ZWROZWVkcygpO1xuICAgIGNvbnN0IHZhck5lZWRzID0gTWF0aC5tYXgoMCwgdGhpcy5hbGxvY2F0aW9uLm5lZWRzIC0gZml4ZWROZWVkcyk7XG4gICAgY29uc3QgZml4ZWRXYW50cyA9IHRoaXMuZ2V0Rml4ZWRXYW50cygpO1xuICAgIGNvbnN0IHZhcldhbnRzID0gTWF0aC5tYXgoMCwgdGhpcy5hbGxvY2F0aW9uLndhbnRzIC0gZml4ZWRXYW50cyk7XG4gICAgY29uc3Qgd2FudHNGaXJzdEhhbGYgPSBNYXRoLnJvdW5kKHZhcldhbnRzICogMC41KTtcbiAgICB0aGlzLndhbnRzU2Vjb25kSGFsZkFtb3VudCA9IHZhcldhbnRzIC0gd2FudHNGaXJzdEhhbGY7XG4gICAgY29uc3QgcGxhbm5lZFNhdmluZ3MgPSB0aGlzLmFsbG9jYXRpb24uc2F2aW5ncztcblxuICAgIGNvbnN0IGV2ZW50czogU2NoZWR1bGVkRXZlbnRbXSA9IFtcbiAgICAgIHtcbiAgICAgICAgZGF5OiAxLFxuICAgICAgICB0cmlnZ2VyZWQ6IGZhbHNlLFxuICAgICAgICBydW46ICgpID0+IHtcbiAgICAgICAgICB0aGlzLmNoZWNraW5nICs9IFBBWUNIRUNLLm5ldFBheTtcbiAgICAgICAgICB0aGlzLnB1c2hMZWRnZXIoMSwgJ1BheWNoZWNrIERlcG9zaXRlZCAoTmV0IFRha2UtSG9tZSknLCBQQVlDSEVDSy5uZXRQYXksICdpbmNvbWUnKTtcbiAgICAgICAgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGRheTogMyxcbiAgICAgICAgdHJpZ2dlcmVkOiBmYWxzZSxcbiAgICAgICAgcnVuOiAoKSA9PiB7XG4gICAgICAgICAgdGhpcy5jaGVja2luZyAtPSBmaXhlZE5lZWRzO1xuICAgICAgICAgIHRoaXMucHVzaExlZGdlcigzLCAnRml4ZWQgTmVlZHMgKFJlbnQgJiBDb21tdXRlKScsIC1maXhlZE5lZWRzLCAnZml4ZWQnKTtcbiAgICAgICAgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGRheTogNyxcbiAgICAgICAgdHJpZ2dlcmVkOiBmYWxzZSxcbiAgICAgICAgcnVuOiAoKSA9PiB7XG4gICAgICAgICAgdGhpcy5jaGVja2luZyAtPSBmaXhlZFdhbnRzO1xuICAgICAgICAgIHRoaXMucHVzaExlZGdlcig3LCAnRml4ZWQgV2FudHMgKFN1YnNjcmlwdGlvbnMpJywgLWZpeGVkV2FudHMsICdmaXhlZCcpO1xuICAgICAgICB9LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgZGF5OiAxMixcbiAgICAgICAgdHJpZ2dlcmVkOiBmYWxzZSxcbiAgICAgICAgcnVuOiAoKSA9PiB7XG4gICAgICAgICAgdGhpcy5jaGVja2luZyAtPSB2YXJOZWVkcztcbiAgICAgICAgICB0aGlzLnB1c2hMZWRnZXIoMTIsICdHcm9jZXJpZXMgJiBIb3VzZWhvbGQgRXNzZW50aWFscycsIC12YXJOZWVkcywgJ3ZhcmlhYmxlJyk7XG4gICAgICAgIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBkYXk6IDE1LFxuICAgICAgICB0cmlnZ2VyZWQ6IGZhbHNlLFxuICAgICAgICBydW46ICgpID0+IHtcbiAgICAgICAgICBpZiAod2FudHNGaXJzdEhhbGYgPiAwKSB7XG4gICAgICAgICAgICB0aGlzLmNoZWNraW5nIC09IHdhbnRzRmlyc3RIYWxmO1xuICAgICAgICAgICAgdGhpcy5wdXNoTGVkZ2VyKDE1LCAnRGluaW5nICYgRW50ZXJ0YWlubWVudCAoMXN0IEhhbGYpJywgLXdhbnRzRmlyc3RIYWxmLCAndmFyaWFibGUnKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICB9LFxuICAgIF07XG5cbiAgICBjb25zdCBzdXJwcmlzZSA9IFNVUlBSSVNFX0JJTExTW3RoaXMubW9udGhdO1xuICAgIGlmIChzdXJwcmlzZSkge1xuICAgICAgY29uc3QgZGlzY291bnRBcHBsaWVkID0gQm9vbGVhbihcbiAgICAgICAgc3VycHJpc2UuZGlzY291bnRLZXkgJiZcbiAgICAgICAgc3VycHJpc2UuZGlzY291bnRDaG9pY2VJZCAmJlxuICAgICAgICB0aGlzLmNvbW1pdG1lbnRzW3N1cnByaXNlLmRpc2NvdW50S2V5XSA9PT0gc3VycHJpc2UuZGlzY291bnRDaG9pY2VJZCAmJlxuICAgICAgICBzdXJwcmlzZS5kaXNjb3VudGVkQ29zdCAhPT0gdW5kZWZpbmVkXG4gICAgICApO1xuICAgICAgY29uc3QgYWN0dWFsQ29zdCA9IGRpc2NvdW50QXBwbGllZCA/IChzdXJwcmlzZS5kaXNjb3VudGVkQ29zdCBhcyBudW1iZXIpIDogc3VycHJpc2UuYmFzZUNvc3Q7XG5cbiAgICAgIGV2ZW50cy5wdXNoKHtcbiAgICAgICAgZGF5OiBzdXJwcmlzZS5kYXksXG4gICAgICAgIHRyaWdnZXJlZDogZmFsc2UsXG4gICAgICAgIHJ1bjogKCkgPT4ge1xuICAgICAgICAgIHRoaXMuYWN0aXZlU3VycHJpc2UgPSB7IGJpbGw6IHN1cnByaXNlLCBhY3R1YWxDb3N0LCBkaXNjb3VudEFwcGxpZWQgfTtcbiAgICAgICAgICB0aGlzLnB1c2hMZWRnZXIoc3VycHJpc2UuZGF5LCBgQUxFUlQ6ICR7c3VycHJpc2UudGl0bGV9YCwgLWFjdHVhbENvc3QsICdzdXJwcmlzZScpO1xuICAgICAgICAgIHRoaXMucGhhc2UgPSAnc3VycHJpc2UnO1xuICAgICAgICAgIHRoaXMuZW1pdCgnc3VycHJpc2VBbGVydCcsIHRoaXMuYWN0aXZlU3VycHJpc2UpO1xuICAgICAgICB9LFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgZXZlbnRzLnB1c2goXG4gICAgICB7XG4gICAgICAgIGRheTogMjYsXG4gICAgICAgIHRyaWdnZXJlZDogZmFsc2UsXG4gICAgICAgIHJ1bjogKCkgPT4ge1xuICAgICAgICAgIGlmICh0aGlzLndhbnRzU2Vjb25kSGFsZkN1dCkge1xuICAgICAgICAgICAgdGhpcy5wdXNoTGVkZ2VyKDI2LCAnRGluaW5nICYgRnVuIChUcmltbWVkIGZvciBFbWVyZ2VuY3kpJywgMCwgJ3ZhcmlhYmxlJyk7XG4gICAgICAgICAgfSBlbHNlIGlmICh0aGlzLndhbnRzU2Vjb25kSGFsZkFtb3VudCA+IDApIHtcbiAgICAgICAgICAgIHRoaXMuY2hlY2tpbmcgLT0gdGhpcy53YW50c1NlY29uZEhhbGZBbW91bnQ7XG4gICAgICAgICAgICB0aGlzLnB1c2hMZWRnZXIoMjYsICdEaW5pbmcgJiBFbnRlcnRhaW5tZW50ICgybmQgSGFsZiknLCAtdGhpcy53YW50c1NlY29uZEhhbGZBbW91bnQsICd2YXJpYWJsZScpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGRheTogMjksXG4gICAgICAgIHRyaWdnZXJlZDogZmFsc2UsXG4gICAgICAgIHJ1bjogKCkgPT4ge1xuICAgICAgICAgIC8vIFRyYW5zZmVyIHBsYW5uZWQgc2F2aW5ncyAoY2xhbXBlZCB0byBjaGVja2luZyA+PSAwIHNvIHdlIG5ldmVyIHNlbGYtb3ZlcmRyYWZ0IG9uIHRyYW5zZmVyKVxuICAgICAgICAgIGNvbnN0IHRyYW5zZmVyID0gTWF0aC5taW4ocGxhbm5lZFNhdmluZ3MsIE1hdGgubWF4KDAsIHRoaXMuY2hlY2tpbmcpKTtcbiAgICAgICAgICB0aGlzLmNoZWNraW5nIC09IHRyYW5zZmVyO1xuICAgICAgICAgIHRoaXMuc2F2aW5ncyArPSB0cmFuc2ZlcjtcbiAgICAgICAgICB0aGlzLmxhc3RNb250aFNhdmVkID0gdHJhbnNmZXI7XG4gICAgICAgICAgdGhpcy5wdXNoTGVkZ2VyKDI5LCAnTW9udGhseSBUcmFuc2ZlciB0byBTYXZpbmdzIFBpZ2d5JywgdHJhbnNmZXIsICdzYXZpbmdzJyk7XG4gICAgICAgICAgdGhpcy5jaGVja01pbGVzdG9uZXMoKTtcbiAgICAgICAgICB0aGlzLmVtaXQoJ3NhdmluZ3NEZXBvc2l0JywgdHJhbnNmZXIpO1xuICAgICAgICB9LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgZGF5OiAzMCxcbiAgICAgICAgdHJpZ2dlcmVkOiBmYWxzZSxcbiAgICAgICAgcnVuOiAoKSA9PiB7XG4gICAgICAgICAgdGhpcy5maW5pc2hNb250aCgpO1xuICAgICAgICB9LFxuICAgICAgfVxuICAgICk7XG5cbiAgICB0aGlzLnNjaGVkdWxlZCA9IGV2ZW50cy5zb3J0KChhLCBiKSA9PiBhLmRheSAtIGIuZGF5KTtcbiAgICAvLyBUcmlnZ2VyIERheSAxIGltbWVkaWF0ZWx5IHNvIGZlZWRiYWNrIGlzIGluc3RhbnRcbiAgICB0aGlzLnByb2Nlc3NEdWVFdmVudHMoKTtcbiAgICB0aGlzLmVtaXRDaGFuZ2UoKTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRTdXJwcmlzZU9wdGlvbnMoKToge1xuICAgIGNhbkJ1ZmZlcjogYm9vbGVhbjtcbiAgICBjYW5XYW50c0N1dDogYm9vbGVhbjtcbiAgICBjYW5TcGxpdDogYm9vbGVhbjtcbiAgICBtdXN0T3ZlcmRyYWZ0OiBib29sZWFuO1xuICAgIGF2YWlsYWJsZUNoZWNraW5nUGx1c1dhbnRzOiBudW1iZXI7XG4gICAgc3BsaXRDaGVja2luZ1BhcnQ6IG51bWJlcjtcbiAgICBzcGxpdEJ1ZmZlclBhcnQ6IG51bWJlcjtcbiAgICBjb3N0OiBudW1iZXI7XG4gIH0ge1xuICAgIGNvbnN0IGNvc3QgPSB0aGlzLmFjdGl2ZVN1cnByaXNlPy5hY3R1YWxDb3N0ID8/IDA7XG4gICAgLy8gQ2hlY2tpbmcgY3VycmVudGx5IGhvbGRzOiBzdGFydGluZ0NoZWNraW5nICsgdW5zcGVudCB3YW50c1NlY29uZEhhbGYgKyBwbGFubmVkU2F2aW5nc1xuICAgIC8vIFNwZW5kaW5nIGZyb20gY2hlY2tpbmcgd2l0aG91dCB0b3VjaGluZyBwbGFubmVkU2F2aW5ncyBsZWF2ZXMgcGxhbm5lZFNhdmluZ3MgaW50YWN0IGlmIHBvc3NpYmxlLlxuICAgIGNvbnN0IGF2YWlsYWJsZUNoZWNraW5nUGx1c1dhbnRzID0gTWF0aC5tYXgoMCwgdGhpcy5jaGVja2luZyAtIHRoaXMuYWxsb2NhdGlvbi5zYXZpbmdzKTtcbiAgICBjb25zdCBjYW5CdWZmZXIgPSB0aGlzLnNhdmluZ3MgPj0gY29zdDtcbiAgICBjb25zdCBjYW5XYW50c0N1dCA9IGF2YWlsYWJsZUNoZWNraW5nUGx1c1dhbnRzID49IGNvc3Q7XG4gICAgY29uc3QgdG90YWxBdmFpbGFibGUgPSBhdmFpbGFibGVDaGVja2luZ1BsdXNXYW50cyArIHRoaXMuc2F2aW5ncztcbiAgICBjb25zdCBjYW5TcGxpdCA9ICFjYW5CdWZmZXIgJiYgIWNhbldhbnRzQ3V0ICYmIHRvdGFsQXZhaWxhYmxlID49IGNvc3Q7XG4gICAgY29uc3QgbXVzdE92ZXJkcmFmdCA9IHRvdGFsQXZhaWxhYmxlIDwgY29zdDtcbiAgICBjb25zdCBzcGxpdENoZWNraW5nUGFydCA9IE1hdGgubWluKGF2YWlsYWJsZUNoZWNraW5nUGx1c1dhbnRzLCBjb3N0KTtcbiAgICBjb25zdCBzcGxpdEJ1ZmZlclBhcnQgPSBNYXRoLm1heCgwLCBjb3N0IC0gc3BsaXRDaGVja2luZ1BhcnQpO1xuXG4gICAgcmV0dXJuIHtcbiAgICAgIGNhbkJ1ZmZlcixcbiAgICAgIGNhbldhbnRzQ3V0LFxuICAgICAgY2FuU3BsaXQsXG4gICAgICBtdXN0T3ZlcmRyYWZ0LFxuICAgICAgYXZhaWxhYmxlQ2hlY2tpbmdQbHVzV2FudHMsXG4gICAgICBzcGxpdENoZWNraW5nUGFydCxcbiAgICAgIHNwbGl0QnVmZmVyUGFydCxcbiAgICAgIGNvc3QsXG4gICAgfTtcbiAgfVxuXG4gIHB1YmxpYyByZXNvbHZlU3VycHJpc2UobWV0aG9kOiBTdXJwcmlzZVJlc29sdXRpb24pOiB2b2lkIHtcbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ3N1cnByaXNlJyB8fCAhdGhpcy5hY3RpdmVTdXJwcmlzZSkgcmV0dXJuO1xuICAgIGNvbnN0IG9wdHMgPSB0aGlzLmdldFN1cnByaXNlT3B0aW9ucygpO1xuICAgIGNvbnN0IHsgYmlsbCwgYWN0dWFsQ29zdCB9ID0gdGhpcy5hY3RpdmVTdXJwcmlzZTtcblxuICAgIGlmIChtZXRob2QgPT09ICdidWZmZXInICYmIG9wdHMuY2FuQnVmZmVyKSB7XG4gICAgICB0aGlzLnNhdmluZ3MgLT0gYWN0dWFsQ29zdDtcbiAgICAgIHRoaXMubW9udGhTdXJwcmlzZVBhaWQgPSBhY3R1YWxDb3N0O1xuICAgICAgdGhpcy5wdXNoTGVkZ2VyKGJpbGwuZGF5LCBgUGFpZCBmcm9tIEVtZXJnZW5jeSBCdWZmZXJgLCAwLCAnZml4ZWQnKTtcbiAgICB9IGVsc2UgaWYgKG1ldGhvZCA9PT0gJ3dhbnRzX2N1dCcgJiYgb3B0cy5jYW5XYW50c0N1dCkge1xuICAgICAgdGhpcy53YW50c1NlY29uZEhhbGZDdXQgPSB0cnVlO1xuICAgICAgdGhpcy5jaGVja2luZyAtPSBhY3R1YWxDb3N0O1xuICAgICAgdGhpcy5tb250aFN1cnByaXNlUGFpZCA9IGFjdHVhbENvc3Q7XG4gICAgICB0aGlzLnB1c2hMZWRnZXIoYmlsbC5kYXksIGBQYWlkIHZpYSBDaGVja2luZyAmIFRyaW1tZWQgV2FudHNgLCAwLCAnZml4ZWQnKTtcbiAgICB9IGVsc2UgaWYgKG1ldGhvZCA9PT0gJ3NwbGl0JyAmJiAob3B0cy5jYW5TcGxpdCB8fCBvcHRzLmF2YWlsYWJsZUNoZWNraW5nUGx1c1dhbnRzICsgdGhpcy5zYXZpbmdzID49IGFjdHVhbENvc3QpKSB7XG4gICAgICB0aGlzLndhbnRzU2Vjb25kSGFsZkN1dCA9IHRydWU7XG4gICAgICB0aGlzLmNoZWNraW5nIC09IG9wdHMuc3BsaXRDaGVja2luZ1BhcnQ7XG4gICAgICB0aGlzLnNhdmluZ3MgLT0gb3B0cy5zcGxpdEJ1ZmZlclBhcnQ7XG4gICAgICB0aGlzLm1vbnRoU3VycHJpc2VQYWlkID0gYWN0dWFsQ29zdDtcbiAgICAgIHRoaXMucHVzaExlZGdlcihcbiAgICAgICAgYmlsbC5kYXksXG4gICAgICAgIGBTcGxpdDogJCR7b3B0cy5zcGxpdENoZWNraW5nUGFydH0gQ2hlY2tpbmcgKyAkJHtvcHRzLnNwbGl0QnVmZmVyUGFydH0gQnVmZmVyYCxcbiAgICAgICAgMCxcbiAgICAgICAgJ2ZpeGVkJ1xuICAgICAgKTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gT3ZlcmRyYWZ0IGxvc3MhXG4gICAgICBjb25zdCB0b3RhbEF2YWlsID0gb3B0cy5hdmFpbGFibGVDaGVja2luZ1BsdXNXYW50cyArIHRoaXMuc2F2aW5ncztcbiAgICAgIHRoaXMub3ZlcmRyYWZ0U2hvcnRmYWxsID0gTWF0aC5tYXgoMSwgYWN0dWFsQ29zdCAtIHRvdGFsQXZhaWwpO1xuICAgICAgdGhpcy5vdmVyZHJhZnRDYXVzZSA9IGAke2JpbGwudGl0bGV9ICgkJHthY3R1YWxDb3N0fSlgO1xuICAgICAgdGhpcy5vdmVyZHJhZnRDb3VudCArPSAxO1xuICAgICAgdGhpcy5jaGVja2luZyAtPSBhY3R1YWxDb3N0O1xuICAgICAgdGhpcy5waGFzZSA9ICdvdmVyZHJhZnQnO1xuICAgICAgdGhpcy5lbWl0KCdvdmVyZHJhZnQnKTtcbiAgICAgIHRoaXMuZW1pdENoYW5nZSgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIHRoaXMuYWN0aXZlU3VycHJpc2UgPSBudWxsO1xuICAgIHRoaXMucGhhc2UgPSAnc2ltdWxhdGluZyc7XG4gICAgdGhpcy5lbWl0KCdzdXJwcmlzZVJlc29sdmVkJyk7XG4gICAgdGhpcy5lbWl0Q2hhbmdlKCk7XG4gIH1cblxuICBwcml2YXRlIGNoZWNrTWlsZXN0b25lcygpOiB2b2lkIHtcbiAgICBsZXQgbmV3bHlVbmxvY2tlZCA9IGZhbHNlO1xuICAgIGZvciAoY29uc3QgbSBvZiBNSUxFU1RPTkVfVEhSRVNIT0xEUykge1xuICAgICAgaWYgKHRoaXMuc2F2aW5ncyA+PSBtLmFtb3VudCAmJiAhdGhpcy51bmxvY2tlZE1pbGVzdG9uZXMuaW5jbHVkZXMobS5hbW91bnQpKSB7XG4gICAgICAgIHRoaXMudW5sb2NrZWRNaWxlc3RvbmVzLnB1c2gobS5hbW91bnQpO1xuICAgICAgICBuZXdseVVubG9ja2VkID0gdHJ1ZTtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKG5ld2x5VW5sb2NrZWQpIHtcbiAgICAgIHRoaXMuZW1pdCgnbWlsZXN0b25lVW5sb2NrZWQnLCB0aGlzLnVubG9ja2VkTWlsZXN0b25lcyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBmaW5pc2hNb250aCgpOiB2b2lkIHtcbiAgICB0aGlzLmhpc3RvcnkucHVzaCh7XG4gICAgICBtb250aDogdGhpcy5tb250aCxcbiAgICAgIHNhdmVkOiB0aGlzLmxhc3RNb250aFNhdmVkLFxuICAgICAgc3VycHJpc2VQYWlkOiB0aGlzLm1vbnRoU3VycHJpc2VQYWlkLFxuICAgICAgZW5kZWRDaGVja2luZzogdGhpcy5jaGVja2luZyxcbiAgICAgIGVuZGVkU2F2aW5nczogdGhpcy5zYXZpbmdzLFxuICAgIH0pO1xuXG4gICAgaWYgKHRoaXMubW9udGggPj0gVE9UQUxfTU9OVEhTKSB7XG4gICAgICB0aGlzLnBoYXNlID0gJ3ZpY3RvcnknO1xuICAgICAgdGhpcy5lbWl0KCdnYW1lQ29tcGxldGUnLCB0aGlzLnNhdmluZ3MgPj0gU0FWSU5HU19HT0FMKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5waGFzZSA9ICdtb250aF9zdW1tYXJ5JztcbiAgICAgIHRoaXMuZW1pdCgnbW9udGhDb21wbGV0ZScsIHRoaXMubW9udGgpO1xuICAgIH1cbiAgICB0aGlzLmVtaXRDaGFuZ2UoKTtcbiAgfVxuXG4gIHB1YmxpYyBuZXh0TW9udGgoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdtb250aF9zdW1tYXJ5JykgcmV0dXJuO1xuICAgIHRoaXMubW9udGggKz0gMTtcbiAgICB0aGlzLnNpbURheSA9IDE7XG4gICAgdGhpcy5sZWRnZXIgPSBbXTtcbiAgICB0aGlzLnBoYXNlID0gJ2FsbG9jYXRlJztcbiAgICB0aGlzLmVtaXRDaGFuZ2UoKTtcbiAgfVxuXG4gIHB1YmxpYyBzdGVwKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5wYXVzZWQgfHwgdGhpcy5waGFzZSAhPT0gJ3NpbXVsYXRpbmcnKSByZXR1cm47XG4gICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWluKE1hdGgubWF4KGR0LCAwKSwgMC4xKTtcbiAgICAvLyB+MTQgc2ltdWxhdGVkIGRheXMgcGVyIHJlYWwgc2Vjb25kID0+IH4yLjFzIGZ1bGwgbW9udGggcGxheWJhY2tcbiAgICB0aGlzLnNpbVRpbWVyICs9IGNsYW1wZWQgKiAxNC4wO1xuICAgIGNvbnN0IG5leHREYXkgPSBNYXRoLm1pbigzMCwgMSArIE1hdGguZmxvb3IodGhpcy5zaW1UaW1lcikpO1xuICAgIGlmIChuZXh0RGF5ICE9PSB0aGlzLnNpbURheSkge1xuICAgICAgdGhpcy5zaW1EYXkgPSBuZXh0RGF5O1xuICAgICAgdGhpcy5wcm9jZXNzRHVlRXZlbnRzKCk7XG4gICAgICB0aGlzLmVtaXRDaGFuZ2UoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHByb2Nlc3NEdWVFdmVudHMoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBldiBvZiB0aGlzLnNjaGVkdWxlZCkge1xuICAgICAgaWYgKCFldi50cmlnZ2VyZWQgJiYgZXYuZGF5IDw9IHRoaXMuc2ltRGF5KSB7XG4gICAgICAgIGV2LnRyaWdnZXJlZCA9IHRydWU7XG4gICAgICAgIGV2LnJ1bigpO1xuICAgICAgICBpZiAodGhpcy5waGFzZSAhPT0gJ3NpbXVsYXRpbmcnKSB7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHB1c2hMZWRnZXIoZGF5OiBudW1iZXIsIGxhYmVsOiBzdHJpbmcsIGFtb3VudDogbnVtYmVyLCBraW5kOiBMZWRnZXJFbnRyeVsna2luZCddKTogdm9pZCB7XG4gICAgdGhpcy5sZWRnZXIucHVzaCh7XG4gICAgICBpZDogYG0ke3RoaXMubW9udGh9X2Qke2RheX1fJHt0aGlzLmxlZGdlci5sZW5ndGh9YCxcbiAgICAgIGRheSxcbiAgICAgIGxhYmVsLFxuICAgICAgYW1vdW50LFxuICAgICAga2luZCxcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRTbmFwc2hvdCgpOiBHYW1lU3RhdGVTbmFwc2hvdCB7XG4gICAgY29uc3Qgc2NyZWVuOiBTY3JlZW5UeXBlID1cbiAgICAgIHRoaXMucGhhc2UgPT09ICd0aXRsZSdcbiAgICAgICAgPyAndGl0bGUnXG4gICAgICAgIDogdGhpcy5waGFzZSA9PT0gJ3ZpY3RvcnknIHx8IHRoaXMucGhhc2UgPT09ICdvdmVyZHJhZnQnXG4gICAgICAgICAgPyAnZ2FtZW92ZXInXG4gICAgICAgICAgOiAncGxheWluZyc7XG5cbiAgICByZXR1cm4ge1xuICAgICAgc2NyZWVuLFxuICAgICAgcGhhc2U6IHRoaXMucGhhc2UsXG4gICAgICBzY29yZTogdGhpcy5zYXZpbmdzLFxuICAgICAgbGl2ZXM6IHRoaXMub3ZlcmRyYWZ0Q291bnQgPT09IDAgPyAxIDogMCxcbiAgICAgIG1vbnRoOiB0aGlzLm1vbnRoLFxuICAgICAgdG90YWxNb250aHM6IFRPVEFMX01PTlRIUyxcbiAgICAgIHNpbURheTogdGhpcy5zaW1EYXksXG4gICAgICBjaGVja2luZzogdGhpcy5jaGVja2luZyxcbiAgICAgIHNhdmluZ3M6IHRoaXMuc2F2aW5ncyxcbiAgICAgIHNhdmluZ3NHb2FsOiBTQVZJTkdTX0dPQUwsXG4gICAgICBvdmVyZHJhZnRDb3VudDogdGhpcy5vdmVyZHJhZnRDb3VudCxcbiAgICAgIGFsbG9jYXRpb246IHsgLi4udGhpcy5hbGxvY2F0aW9uIH0sXG4gICAgICBjb21taXRtZW50czogeyAuLi50aGlzLmNvbW1pdG1lbnRzIH0sXG4gICAgICBmaXhlZE5lZWRzOiB0aGlzLmdldEZpeGVkTmVlZHMoKSxcbiAgICAgIG1pbkdyb2NlcmllczogTUlOX0dST0NFUklFUyxcbiAgICAgIG1pbk5lZWRzVG90YWw6IHRoaXMuZ2V0TWluTmVlZHNUb3RhbCgpLFxuICAgICAgZml4ZWRXYW50czogdGhpcy5nZXRGaXhlZFdhbnRzKCksXG4gICAgICByZW1haW5pbmdUb0FsbG9jYXRlOiB0aGlzLmdldFJlbWFpbmluZ1RvQWxsb2NhdGUoKSxcbiAgICAgIGxlZGdlcjogdGhpcy5sZWRnZXIuc2xpY2UoKSxcbiAgICAgIGFjdGl2ZVN1cnByaXNlOiB0aGlzLmFjdGl2ZVN1cnByaXNlLFxuICAgICAgaGlzdG9yeTogdGhpcy5oaXN0b3J5LnNsaWNlKCksXG4gICAgICB1bmxvY2tlZE1pbGVzdG9uZXM6IHRoaXMudW5sb2NrZWRNaWxlc3RvbmVzLnNsaWNlKCksXG4gICAgICBsYXN0TW9udGhTYXZlZDogdGhpcy5sYXN0TW9udGhTYXZlZCxcbiAgICAgIG92ZXJkcmFmdFNob3J0ZmFsbDogdGhpcy5vdmVyZHJhZnRTaG9ydGZhbGwsXG4gICAgICBvdmVyZHJhZnRDYXVzZTogdGhpcy5vdmVyZHJhZnRDYXVzZSxcbiAgICAgIHBsYXllcjoge1xuICAgICAgICBtb250aDogdGhpcy5tb250aCxcbiAgICAgICAgc2F2aW5nczogdGhpcy5zYXZpbmdzLFxuICAgICAgICBjaGVja2luZzogdGhpcy5jaGVja2luZyxcbiAgICAgICAgcGhhc2U6IHRoaXMucGhhc2UsXG4gICAgICB9LFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGVtaXRDaGFuZ2UoKTogdm9pZCB7XG4gICAgdGhpcy5lbWl0KCdjaGFuZ2UnLCB0aGlzLmdldFNuYXBzaG90KCkpO1xuICB9XG59XG4iLCAiaW50ZXJmYWNlIFBhcnRpY2xlIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHZ4OiBudW1iZXI7XG4gIHZ5OiBudW1iZXI7XG4gIHNpemU6IG51bWJlcjtcbiAgcm90OiBudW1iZXI7XG4gIHZyb3Q6IG51bWJlcjtcbiAgY29sb3I6IHN0cmluZztcbiAgYWxwaGE6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG4gIGtpbmQ6ICdjb25mZXR0aScgfCAnY29pbic7XG59XG5cbmNvbnN0IENPTkZFVFRJX0NPTE9SUyA9IFsnIzEwYjk4MScsICcjMDI4NGM3JywgJyNlYWIzMDgnLCAnI2Y5NzMxNicsICcjOGI1Y2Y2JywgJyNlYzQ4OTknXTtcblxuZXhwb3J0IGNsYXNzIEZ4Q2FudmFzIHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIHBhcnRpY2xlczogUGFydGljbGVbXSA9IFtdO1xuICBwcml2YXRlIGFsZXJ0Rmxhc2ggPSAwO1xuICBwcml2YXRlIHdpZHRoID0gMTI4MDtcbiAgcHJpdmF0ZSBoZWlnaHQgPSA3MjA7XG4gIHByaXZhdGUgb25SZXNpemVCb3VuZDogKCkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCFjdHgpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcignQ291bGQgbm90IGluaXRpYWxpemUgMkQgY29udGV4dCBmb3IgRlggY2FudmFzJyk7XG4gICAgfVxuICAgIHRoaXMuY3R4ID0gY3R4O1xuICAgIHRoaXMub25SZXNpemVCb3VuZCA9ICgpID0+IHRoaXMucmVzaXplKCk7XG4gICAgdGhpcy5yZXNpemUoKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgdGhpcy5vblJlc2l6ZUJvdW5kKTtcbiAgfVxuXG4gIHB1YmxpYyByZXNpemUoKTogdm9pZCB7XG4gICAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgdGhpcy53aWR0aCA9IHdpbmRvdy5pbm5lcldpZHRoO1xuICAgIHRoaXMuaGVpZ2h0ID0gd2luZG93LmlubmVySGVpZ2h0O1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcih0aGlzLndpZHRoICogZHByKSk7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcih0aGlzLmhlaWdodCAqIGRwcikpO1xuICAgIHRoaXMuY3R4LnNldFRyYW5zZm9ybShkcHIsIDAsIDAsIGRwciwgMCwgMCk7XG4gIH1cblxuICBwdWJsaWMgYnVyc3RDb2lucyh4PzogbnVtYmVyLCB5PzogbnVtYmVyLCBjb3VudCA9IDE0KTogdm9pZCB7XG4gICAgY29uc3QgY3ggPSB4ID8/IHRoaXMud2lkdGggKiAwLjc4O1xuICAgIGNvbnN0IGN5ID0geSA/PyB0aGlzLmhlaWdodCAqIDAuNDU7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCBhbmdsZSA9IC1NYXRoLlBJICogMC41ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMS40O1xuICAgICAgY29uc3Qgc3BlZWQgPSAxNzAgKyBNYXRoLnJhbmRvbSgpICogMjIwO1xuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHg6IGN4ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMzAsXG4gICAgICAgIHk6IGN5ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTYsXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmdsZSkgKiBzcGVlZCxcbiAgICAgICAgdnk6IE1hdGguc2luKGFuZ2xlKSAqIHNwZWVkIC0gNjAsXG4gICAgICAgIHNpemU6IDkgKyBNYXRoLnJhbmRvbSgpICogNSxcbiAgICAgICAgcm90OiBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDIsXG4gICAgICAgIHZyb3Q6IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDgsXG4gICAgICAgIGNvbG9yOiAnI2ZhY2MxNScsXG4gICAgICAgIGFscGhhOiAxLFxuICAgICAgICBsaWZlOiAwLFxuICAgICAgICBtYXhMaWZlOiAwLjkgKyBNYXRoLnJhbmRvbSgpICogMC40NSxcbiAgICAgICAga2luZDogJ2NvaW4nLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGJ1cnN0Q29uZmV0dGkoY291bnQgPSA4NSk6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3QgZnJvbUxlZnQgPSBpICUgMiA9PT0gMDtcbiAgICAgIGNvbnN0IHN0YXJ0WCA9IGZyb21MZWZ0ID8gdGhpcy53aWR0aCAqIDAuMTggOiB0aGlzLndpZHRoICogMC44MjtcbiAgICAgIGNvbnN0IHN0YXJ0WSA9IHRoaXMuaGVpZ2h0ICogMC42NTtcbiAgICAgIGNvbnN0IHNwcmVhZCA9IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuOTtcbiAgICAgIGNvbnN0IGJhc2VBbmdsZSA9IGZyb21MZWZ0ID8gLU1hdGguUEkgKiAwLjM0IDogLU1hdGguUEkgKiAwLjY2O1xuICAgICAgY29uc3Qgc3BlZWQgPSAzNDAgKyBNYXRoLnJhbmRvbSgpICogMzgwO1xuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHg6IHN0YXJ0WCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDYwLFxuICAgICAgICB5OiBzdGFydFkgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiA0MCxcbiAgICAgICAgdng6IE1hdGguY29zKGJhc2VBbmdsZSArIHNwcmVhZCkgKiBzcGVlZCxcbiAgICAgICAgdnk6IE1hdGguc2luKGJhc2VBbmdsZSArIHNwcmVhZCkgKiBzcGVlZCAtIDEyMCxcbiAgICAgICAgc2l6ZTogNiArIE1hdGgucmFuZG9tKCkgKiA2LFxuICAgICAgICByb3Q6IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMixcbiAgICAgICAgdnJvdDogKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTIsXG4gICAgICAgIGNvbG9yOiBDT05GRVRUSV9DT0xPUlNbaSAlIENPTkZFVFRJX0NPTE9SUy5sZW5ndGhdLFxuICAgICAgICBhbHBoYTogMSxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMi4wICsgTWF0aC5yYW5kb20oKSAqIDEuMyxcbiAgICAgICAga2luZDogJ2NvbmZldHRpJyxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBwdWxzZUFsZXJ0KCk6IHZvaWQge1xuICAgIHRoaXMuYWxlcnRGbGFzaCA9IDEuMDtcbiAgfVxuXG4gIHB1YmxpYyBzdGVwKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjbGFtcGVkID0gTWF0aC5taW4oTWF0aC5tYXgoZHQsIDApLCAwLjA1KTtcbiAgICBpZiAodGhpcy5hbGVydEZsYXNoID4gMCkge1xuICAgICAgdGhpcy5hbGVydEZsYXNoID0gTWF0aC5tYXgoMCwgdGhpcy5hbGVydEZsYXNoIC0gY2xhbXBlZCAqIDIuMik7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IHRoaXMucGFydGljbGVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5wYXJ0aWNsZXNbaV07XG4gICAgICBwLmxpZmUgKz0gY2xhbXBlZDtcbiAgICAgIGlmIChwLmxpZmUgPj0gcC5tYXhMaWZlKSB7XG4gICAgICAgIHRoaXMucGFydGljbGVzLnNwbGljZShpLCAxKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBjb25zdCBncmF2aXR5ID0gcC5raW5kID09PSAnY29pbicgPyA2ODAgOiA0MjA7XG4gICAgICBwLnZ5ICs9IGdyYXZpdHkgKiBjbGFtcGVkO1xuICAgICAgcC52eCAqPSBwLmtpbmQgPT09ICdjb25mZXR0aScgPyAwLjk5MiA6IDAuOTk2O1xuICAgICAgcC54ICs9IHAudnggKiBjbGFtcGVkO1xuICAgICAgcC55ICs9IHAudnkgKiBjbGFtcGVkO1xuICAgICAgcC5yb3QgKz0gcC52cm90ICogY2xhbXBlZDtcbiAgICAgIGNvbnN0IHQgPSBwLmxpZmUgLyBwLm1heExpZmU7XG4gICAgICBwLmFscGhhID0gdCA+IDAuNzIgPyBNYXRoLm1heCgwLCAxIC0gKHQgLSAwLjcyKSAvIDAuMjgpIDogMTtcbiAgICB9XG5cbiAgICB0aGlzLnJlbmRlcigpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXIoKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY3R4LmNsZWFyUmVjdCgwLCAwLCB0aGlzLndpZHRoLCB0aGlzLmhlaWdodCk7XG5cbiAgICBpZiAodGhpcy5hbGVydEZsYXNoID4gMCkge1xuICAgICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChcbiAgICAgICAgdGhpcy53aWR0aCAqIDAuNSxcbiAgICAgICAgdGhpcy5oZWlnaHQgKiAwLjUsXG4gICAgICAgIE1hdGgubWluKHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KSAqIDAuMjUsXG4gICAgICAgIHRoaXMud2lkdGggKiAwLjUsXG4gICAgICAgIHRoaXMuaGVpZ2h0ICogMC41LFxuICAgICAgICBNYXRoLm1heCh0aGlzLndpZHRoLCB0aGlzLmhlaWdodCkgKiAwLjY1XG4gICAgICApO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMjIwLCAzOCwgMzgsIDApJyk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgxLCBgcmdiYSgyMjAsIDM4LCAzOCwgJHsodGhpcy5hbGVydEZsYXNoICogMC4yOCkudG9GaXhlZCgzKX0pYCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICAgIGN0eC5maWxsUmVjdCgwLCAwLCB0aGlzLndpZHRoLCB0aGlzLmhlaWdodCk7XG4gICAgfVxuXG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGFydGljbGVzKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gcC5hbHBoYTtcbiAgICAgIGN0eC50cmFuc2xhdGUocC54LCBwLnkpO1xuICAgICAgY3R4LnJvdGF0ZShwLnJvdCk7XG4gICAgICBpZiAocC5raW5kID09PSAnY29pbicpIHtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKDAsIDAsIHAuc2l6ZSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyNmYWNjMTUnO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyNjYThhMDQnO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYygwLCAwLCBwLnNpemUgKiAwLjU1LCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmVmMDhhJztcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IHAuY29sb3I7XG4gICAgICAgIGN0eC5maWxsUmVjdCgtcC5zaXplICogMC42LCAtcC5zaXplICogMC4zNSwgcC5zaXplICogMS4yLCBwLnNpemUgKiAwLjcpO1xuICAgICAgfVxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncmVzaXplJywgdGhpcy5vblJlc2l6ZUJvdW5kKTtcbiAgfVxufVxuIiwgImltcG9ydCB7XG4gIGluaXRBdWRpbyxcbiAgaXNNdXRlZCxcbiAgcGxheUFsZXJ0LFxuICBwbGF5Q2xpY2ssXG4gIHBsYXlDb2luLFxuICBwbGF5RmFpbCxcbiAgcGxheU1vbnRoRG9uZSxcbiAgcGxheVRpY2ssXG4gIHBsYXlXaW4sXG4gIHRvZ2dsZU11dGUsXG4gIHVubG9ja0FuZFN0YXJ0QmdtLFxufSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7XG4gIENPTU1JVE1FTlRfQ0FURUdPUklFUyxcbiAgTUlMRVNUT05FX1RIUkVTSE9MRFMsXG4gIE1PTlRIX1RIRU1FUyxcbiAgUEFZQ0hFQ0ssXG4gIFNBVklOR1NfR09BTCxcbiAgU0xJREVSX1NURVAsXG59IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgeyBCdWRnZXRFbmdpbmUgfSBmcm9tICcuL2VuZ2luZSc7XG5pbXBvcnQgeyBGeENhbnZhcyB9IGZyb20gJy4vZngnO1xuaW1wb3J0IHsgQWxsb2NhdGlvbiwgQ29tbWl0bWVudHNTdGF0ZSwgR2FtZVBoYXNlLCBHYW1lU3RhdGVTbmFwc2hvdCwgU3VycHJpc2VSZXNvbHV0aW9uIH0gZnJvbSAnLi90eXBlcyc7XG5cbmZ1bmN0aW9uIGZtdChhbW91bnQ6IG51bWJlcik6IHN0cmluZyB7XG4gIGNvbnN0IHNpZ24gPSBhbW91bnQgPCAwID8gJy0nIDogJyc7XG4gIHJldHVybiBgJHtzaWdufSQke01hdGguYWJzKE1hdGgucm91bmQoYW1vdW50KSkudG9Mb2NhbGVTdHJpbmcoJ2VuLVVTJyl9YDtcbn1cblxuZnVuY3Rpb24gcGN0KGFtb3VudDogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE1hdGgucm91bmQoKGFtb3VudCAvIFBBWUNIRUNLLm5ldFBheSkgKiAxMDApO1xufVxuXG5jbGFzcyBQYXljaGVja0JhbGFuY2VBcHAge1xuICBwcml2YXRlIHJvb3Q6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVuZ2luZTogQnVkZ2V0RW5naW5lO1xuICBwcml2YXRlIGZ4OiBGeENhbnZhcztcbiAgcHJpdmF0ZSBsYXN0UGhhc2U6IEdhbWVQaGFzZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGxhc3RNb250aCA9IDA7XG4gIHByaXZhdGUgbGFzdFRpbWUgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgcHJpdmF0ZSByYWZJZCA9IDA7XG5cbiAgY29uc3RydWN0b3Iocm9vdDogSFRNTEVsZW1lbnQsIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICB0aGlzLnJvb3QgPSByb290O1xuICAgIHRoaXMuZW5naW5lID0gbmV3IEJ1ZGdldEVuZ2luZSgpO1xuICAgIHRoaXMuZnggPSBuZXcgRnhDYW52YXMoY2FudmFzKTtcblxuICAgIHRoaXMuYmluZEVuZ2luZUV2ZW50cygpO1xuICAgIHRoaXMucmVnaXN0ZXJXaW5kb3dIYW5kbGUoKTtcbiAgICB0aGlzLnJlbmRlckZ1bGwodGhpcy5lbmdpbmUuZ2V0U25hcHNob3QoKSk7XG4gICAgdm9pZCBpbml0QXVkaW8oKTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICAgIGNvbnN0IHNuYXAgPSB0aGlzLmVuZ2luZS5nZXRTbmFwc2hvdCgpO1xuICAgICAgaWYgKGUua2V5ID09PSAnbScgfHwgZS5rZXkgPT09ICdNJykge1xuICAgICAgICB0b2dnbGVNdXRlKCk7XG4gICAgICAgIHRoaXMudXBkYXRlTXV0ZUJ1dHRvbigpO1xuICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSB7XG4gICAgICAgIGlmIChzbmFwLnBoYXNlID09PSAndGl0bGUnKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIHRoaXMuaGFuZGxlU3RhcnQoKTtcbiAgICAgICAgfSBlbHNlIGlmIChzbmFwLnBoYXNlID09PSAnYWxsb2NhdGUnICYmIHNuYXAucmVtYWluaW5nVG9BbGxvY2F0ZSA9PT0gMCAmJiBlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICB1bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICAgIHBsYXlDbGljaygpO1xuICAgICAgICAgIHRoaXMuZW5naW5lLnJ1bk1vbnRoKCk7XG4gICAgICAgIH0gZWxzZSBpZiAoc25hcC5waGFzZSA9PT0gJ21vbnRoX3N1bW1hcnknKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIHRoaXMuaGFuZGxlTmV4dE1vbnRoKCk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAoc25hcC5waGFzZSA9PT0gJ2FsbG9jYXRlJykge1xuICAgICAgICBpZiAoZS5rZXkgPT09ICdBcnJvd1JpZ2h0JyB8fCBlLmtleSA9PT0gJ0Fycm93VXAnIHx8IGUua2V5ID09PSAnZCcgfHwgZS5rZXkgPT09ICdEJyB8fCBlLmtleSA9PT0gJ3cnIHx8IGUua2V5ID09PSAnVycpIHtcbiAgICAgICAgICBpZiAoc25hcC5hbGxvY2F0aW9uLndhbnRzIC0gU0xJREVSX1NURVAgPj0gc25hcC5maXhlZFdhbnRzKSB7XG4gICAgICAgICAgICB0aGlzLmVuZ2luZS5zZXRCdWNrZXQoJ3dhbnRzJywgc25hcC5hbGxvY2F0aW9uLndhbnRzIC0gU0xJREVSX1NURVApO1xuICAgICAgICAgICAgdGhpcy5lbmdpbmUuc2V0QnVja2V0KCdzYXZpbmdzJywgc25hcC5hbGxvY2F0aW9uLnNhdmluZ3MgKyBTTElERVJfU1RFUCk7XG4gICAgICAgICAgfVxuICAgICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnQXJyb3dMZWZ0JyB8fCBlLmtleSA9PT0gJ0Fycm93RG93bicgfHwgZS5rZXkgPT09ICdhJyB8fCBlLmtleSA9PT0gJ0EnIHx8IGUua2V5ID09PSAncycgfHwgZS5rZXkgPT09ICdTJykge1xuICAgICAgICAgIGlmIChzbmFwLmFsbG9jYXRpb24uc2F2aW5ncyAtIFNMSURFUl9TVEVQID49IDApIHtcbiAgICAgICAgICAgIHRoaXMuZW5naW5lLnNldEJ1Y2tldCgnc2F2aW5ncycsIHNuYXAuYWxsb2NhdGlvbi5zYXZpbmdzIC0gU0xJREVSX1NURVApO1xuICAgICAgICAgICAgdGhpcy5lbmdpbmUuc2V0QnVja2V0KCd3YW50cycsIHNuYXAuYWxsb2NhdGlvbi53YW50cyArIFNMSURFUl9TVEVQKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKHQpID0+IHRoaXMubG9vcCh0KSk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRFbmdpbmVFdmVudHMoKTogdm9pZCB7XG4gICAgdGhpcy5lbmdpbmUub24oJ2NoYW5nZScsIChzbmFwOiBHYW1lU3RhdGVTbmFwc2hvdCkgPT4ge1xuICAgICAgaWYgKHdpbmRvdy5nYW1lKSB7XG4gICAgICAgIHdpbmRvdy5nYW1lLnN0YXRlID0gc25hcDtcbiAgICAgIH1cbiAgICAgIGlmIChzbmFwLnBoYXNlID09PSAnYWxsb2NhdGUnICYmIHRoaXMubGFzdFBoYXNlID09PSAnYWxsb2NhdGUnICYmIHNuYXAubW9udGggPT09IHRoaXMubGFzdE1vbnRoKSB7XG4gICAgICAgIHRoaXMucGF0Y2hBbGxvY2F0ZVVJKHNuYXApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5yZW5kZXJGdWxsKHNuYXApO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgdGhpcy5lbmdpbmUub24oJ2FsbG9jYXRpb25UaWNrJywgKCkgPT4ge1xuICAgICAgcGxheVRpY2soKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZW5naW5lLm9uKCdzdXJwcmlzZUFsZXJ0JywgKCkgPT4ge1xuICAgICAgcGxheUFsZXJ0KCk7XG4gICAgICB0aGlzLmZ4LnB1bHNlQWxlcnQoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZW5naW5lLm9uKCdzYXZpbmdzRGVwb3NpdCcsIChhbW91bnQ6IG51bWJlcikgPT4ge1xuICAgICAgaWYgKGFtb3VudCA+IDApIHtcbiAgICAgICAgcGxheUNvaW4oKTtcbiAgICAgICAgY29uc3QgcGlnZ3lFbCA9IHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKCcucGlnZ3ktaW1nJykgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgICAgICBpZiAocGlnZ3lFbCkge1xuICAgICAgICAgIGNvbnN0IHJlY3QgPSBwaWdneUVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgICAgIHRoaXMuZnguYnVyc3RDb2lucyhyZWN0LmxlZnQgKyByZWN0LndpZHRoICogMC41LCByZWN0LnRvcCArIHJlY3QuaGVpZ2h0ICogMC4zNSwgMTYpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRoaXMuZnguYnVyc3RDb2lucygpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmVuZ2luZS5vbignbWlsZXN0b25lVW5sb2NrZWQnLCAoKSA9PiB7XG4gICAgICB0aGlzLmZ4LmJ1cnN0Q29uZmV0dGkoNTUpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbmdpbmUub24oJ21vbnRoQ29tcGxldGUnLCAoKSA9PiB7XG4gICAgICBwbGF5TW9udGhEb25lKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmVuZ2luZS5vbignZ2FtZUNvbXBsZXRlJywgKGhpdEdvYWw6IGJvb2xlYW4pID0+IHtcbiAgICAgIGlmIChoaXRHb2FsKSB7XG4gICAgICAgIHBsYXlXaW4oKTtcbiAgICAgICAgdGhpcy5meC5idXJzdENvbmZldHRpKDExMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBwbGF5TW9udGhEb25lKCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmVuZ2luZS5vbignb3ZlcmRyYWZ0JywgKCkgPT4ge1xuICAgICAgcGxheUZhaWwoKTtcbiAgICAgIHRoaXMuZngucHVsc2VBbGVydCgpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZWdpc3RlcldpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICB3aW5kb3cuZ2FtZSA9IHtcbiAgICAgIHN0YXRlOiB0aGlzLmVuZ2luZS5nZXRTbmFwc2hvdCgpLFxuICAgICAgc2ltOiAoc2Vjb25kczogbnVtYmVyKSA9PiB7XG4gICAgICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5jZWlsKHNlY29uZHMgKiA2MCkpO1xuICAgICAgICBjb25zdCBkdCA9IHNlY29uZHMgLyBzdGVwcztcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgICAgdGhpcy5lbmdpbmUuc3RlcChkdCk7XG4gICAgICAgICAgdGhpcy5meC5zdGVwKGR0KTtcbiAgICAgICAgfVxuICAgICAgICBpZiAod2luZG93LmdhbWUpIHtcbiAgICAgICAgICB3aW5kb3cuZ2FtZS5zdGF0ZSA9IHRoaXMuZW5naW5lLmdldFNuYXBzaG90KCk7XG4gICAgICAgIH1cbiAgICAgIH0sXG4gICAgICBwYXVzZTogKCkgPT4gdGhpcy5lbmdpbmUuc2V0UGF1c2VkKHRydWUpLFxuICAgICAgcmVzdW1lOiAoKSA9PiB0aGlzLmVuZ2luZS5zZXRQYXVzZWQoZmFsc2UpLFxuICAgICAgc3RhcnRHYW1lOiAoKSA9PiB0aGlzLmhhbmRsZVN0YXJ0KCksXG4gICAgICBzbmFwNTAzMDIwOiAoKSA9PiB7XG4gICAgICAgIHRoaXMuZW5naW5lLnNuYXA1MDMwMjAoKTtcbiAgICAgIH0sXG4gICAgICBydW5Nb250aDogKCkgPT4ge1xuICAgICAgICB0aGlzLmVuZ2luZS5ydW5Nb250aCgpO1xuICAgICAgfSxcbiAgICAgIHJlc29sdmVTdXJwcmlzZTogKG1ldGhvZDogU3VycHJpc2VSZXNvbHV0aW9uKSA9PiB7XG4gICAgICAgIHRoaXMuZW5naW5lLnJlc29sdmVTdXJwcmlzZShtZXRob2QpO1xuICAgICAgfSxcbiAgICAgIG5leHRNb250aDogKCkgPT4ge1xuICAgICAgICB0aGlzLmVuZ2luZS5uZXh0TW9udGgoKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgbG9vcChub3c6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oMC4wNSwgTWF0aC5tYXgoMCwgKG5vdyAtIHRoaXMubGFzdFRpbWUpIC8gMTAwMCkpO1xuICAgIHRoaXMubGFzdFRpbWUgPSBub3c7XG4gICAgdGhpcy5lbmdpbmUuc3RlcChkdCk7XG4gICAgdGhpcy5meC5zdGVwKGR0KTtcbiAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCh0KSA9PiB0aGlzLmxvb3AodCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVTdGFydCgpOiB2b2lkIHtcbiAgICB1bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHBsYXlDbGljaygpO1xuICAgIHRoaXMuZW5naW5lLnN0YXJ0R2FtZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVSZXN0YXJ0KCk6IHZvaWQge1xuICAgIHVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgcGxheUNsaWNrKCk7XG4gICAgdGhpcy5lbmdpbmUucmVzdGFydEdhbWUoKTtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlTmV4dE1vbnRoKCk6IHZvaWQge1xuICAgIHVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgcGxheUNsaWNrKCk7XG4gICAgdGhpcy5lbmdpbmUubmV4dE1vbnRoKCk7XG4gIH1cblxuICBwcml2YXRlIGdldFBpZ2d5TW9vZChzbmFwOiBHYW1lU3RhdGVTbmFwc2hvdCk6IHtcbiAgICBpbWc6IHN0cmluZztcbiAgICBidWJibGU6IHN0cmluZztcbiAgICB3YXJuOiBib29sZWFuO1xuICB9IHtcbiAgICBpZiAoc25hcC5waGFzZSA9PT0gJ292ZXJkcmFmdCcpIHtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIGltZzogJ2Fzc2V0cy9zcHJpdGVzL3BpZ2d5X3dvcnJpZWQucG5nJyxcbiAgICAgICAgYnViYmxlOiAnT2ggbm8hIE92ZXJkcmFmdCB0cmlnZ2VyZWQuIEtlZXAgYSBzdHJvbmdlciBFbWVyZ2VuY3kgQnVmZmVyIG5leHQgcnVuIScsXG4gICAgICAgIHdhcm46IHRydWUsXG4gICAgICB9O1xuICAgIH1cbiAgICBpZiAoc25hcC5waGFzZSA9PT0gJ3N1cnByaXNlJykge1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgaW1nOiAnYXNzZXRzL3Nwcml0ZXMvcGlnZ3lfd29ycmllZC5wbmcnLFxuICAgICAgICBidWJibGU6ICdTdXJwcmlzZSBiaWxsIGFsZXJ0ISBVc2UgeW91ciBFbWVyZ2VuY3kgQnVmZmVyIG9yIHRyaW0gV2FudHMgdG8gYXZvaWQgb3ZlcmRyYWZ0LicsXG4gICAgICAgIHdhcm46IHRydWUsXG4gICAgICB9O1xuICAgIH1cbiAgICBpZiAoc25hcC5zYXZpbmdzID49IFNBVklOR1NfR09BTCB8fCBzbmFwLnBoYXNlID09PSAndmljdG9yeScpIHtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIGltZzogJ2Fzc2V0cy9zcHJpdGVzL3BpZ2d5X2NlbGVicmF0ZS5wbmcnLFxuICAgICAgICBidWJibGU6ICdGaW5hbmNpYWwgRnJlZWRvbSBHb2FsIHVubG9ja2VkISBZb3VyIHNhdmluZ3MgY3VzaGlvbiBpcyB1bnN0b3BwYWJsZSEnLFxuICAgICAgICB3YXJuOiBmYWxzZSxcbiAgICAgIH07XG4gICAgfVxuICAgIGNvbnN0IHNhdlBjdCA9IHBjdChzbmFwLmFsbG9jYXRpb24uc2F2aW5ncyk7XG4gICAgaWYgKHNuYXAucGhhc2UgPT09ICdhbGxvY2F0ZScgJiYgc2F2UGN0IDwgMTIpIHtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIGltZzogJ2Fzc2V0cy9zcHJpdGVzL3BpZ2d5X3dvcnJpZWQucG5nJyxcbiAgICAgICAgYnViYmxlOiAnU2F2aW5ncyBpcyB1bmRlciAxMiUhIFRyeSBvcHRpbWl6aW5nIFJlbnQgb3IgQ29tbXV0ZSB0byBidWlsZCB5b3VyIGJ1ZmZlci4nLFxuICAgICAgICB3YXJuOiB0cnVlLFxuICAgICAgfTtcbiAgICB9XG4gICAgaWYgKHNuYXAudW5sb2NrZWRNaWxlc3RvbmVzLmxlbmd0aCA+PSAyIHx8IHNhdlBjdCA+PSAyNSkge1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgaW1nOiAnYXNzZXRzL3Nwcml0ZXMvcGlnZ3lfY2VsZWJyYXRlLnBuZycsXG4gICAgICAgIGJ1YmJsZTogJ0F3ZXNvbWUgc2F2aW5ncyByYXRlISBZb3UgYXJlIHJpZ2h0IG9uIHRyYWNrIGZvciB0aGUgNi1tb250aCB0cm9waHkuJyxcbiAgICAgICAgd2FybjogZmFsc2UsXG4gICAgICB9O1xuICAgIH1cbiAgICByZXR1cm4ge1xuICAgICAgaW1nOiAnYXNzZXRzL3Nwcml0ZXMvcGlnZ3lfaGFwcHkucG5nJyxcbiAgICAgIGJ1YmJsZTogJ0FpbSBmb3IgNTAlIE5lZWRzLCAzMCUgV2FudHMsIGFuZCAyMCUrIFNhdmluZ3Mgd2l0aCAkMCBsZWZ0IHVuYWxsb2NhdGVkIScsXG4gICAgICB3YXJuOiBmYWxzZSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJUb3BCYXIoc25hcDogR2FtZVN0YXRlU25hcHNob3QpOiBzdHJpbmcge1xuICAgIGNvbnN0IHBpcHMgPSBNT05USF9USEVNRVMubWFwKChtKSA9PiB7XG4gICAgICBjb25zdCBpc0RvbmUgPSBtLm1vbnRoIDwgc25hcC5tb250aCB8fCAoc25hcC5waGFzZSA9PT0gJ3ZpY3RvcnknICYmIG0ubW9udGggPD0gc25hcC5tb250aCk7XG4gICAgICBjb25zdCBpc0FjdGl2ZSA9IG0ubW9udGggPT09IHNuYXAubW9udGggJiYgc25hcC5waGFzZSAhPT0gJ3ZpY3RvcnknO1xuICAgICAgY29uc3QgaXNBbGVydCA9IGlzQWN0aXZlICYmIChzbmFwLnBoYXNlID09PSAnc3VycHJpc2UnIHx8IHNuYXAucGhhc2UgPT09ICdvdmVyZHJhZnQnKTtcbiAgICAgIGNvbnN0IGNscyA9IGlzQWxlcnQgPyAnYWxlcnQnIDogaXNBY3RpdmUgPyAnYWN0aXZlJyA6IGlzRG9uZSA/ICdkb25lJyA6ICcnO1xuICAgICAgY29uc3QgaWNvbiA9IGlzQWxlcnQgPyAnIScgOiBpc0RvbmUgPyAnXHUyNzEzJyA6ICcnO1xuICAgICAgcmV0dXJuIGA8ZGl2IGNsYXNzPVwibW9udGgtcGlwICR7Y2xzfVwiIHRpdGxlPVwiJHttLm5hbWV9OiAke20uc3VidGl0bGV9XCI+TSR7bS5tb250aH0ke2ljb24gPyBgIDxzcGFuPiR7aWNvbn08L3NwYW4+YCA6ICcnfTwvZGl2PmA7XG4gICAgfSkuam9pbignJyk7XG5cbiAgICBjb25zdCBtdXRlZCA9IGlzTXV0ZWQoKTtcbiAgICByZXR1cm4gYFxuICAgICAgPGhlYWRlciBjbGFzcz1cInRvcC1iYXJcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJyYW5kLWdyb3VwXCI+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJicmFuZC10aXRsZSBkaXNwbGF5LWZvbnRcIj5QYXljaGVjayBCYWxhbmNlPC9zcGFuPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwidGFnIHRlYWxcIj5Nb250aCAke3NuYXAubW9udGh9LyR7c25hcC50b3RhbE1vbnRoc308L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwibW9udGgtc3RyaXBcIiBhcmlhLWxhYmVsPVwiNi1Nb250aCBDYWxlbmRhciBQcm9ncmVzc1wiPiR7cGlwc308L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImh1ZC1zdGF0c1wiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzdGF0LWNoaXBcIj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwic3RhdC1sYWJlbFwiPkNoZWNraW5nPC9zcGFuPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJzdGF0LXZhbCBtb25vXCIgZGF0YS1iaW5kPVwiY2hlY2tpbmdcIj4ke2ZtdChzbmFwLmNoZWNraW5nKX08L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cInN0YXQtY2hpcCBzYXZpbmdzLWNoaXBcIj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwic3RhdC1sYWJlbFwiPkJ1ZmZlciAvIEdvYWw8L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInN0YXQtdmFsIG1vbm9cIiBkYXRhLWJpbmQ9XCJzYXZpbmdzXCI+JHtmbXQoc25hcC5zYXZpbmdzKX0gLyAke2ZtdChzbmFwLnNhdmluZ3NHb2FsKX08L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImljb24tYnRuXCIgaWQ9XCJidG4tbXV0ZVwiIHRpdGxlPVwiVG9nZ2xlIFNvdW5kIChNKVwiIGFyaWEtbGFiZWw9XCJUb2dnbGUgU291bmRcIj5cbiAgICAgICAgICAgICR7bXV0ZWQgPyAnXHVEODNEXHVERDA3JyA6ICdcdUQ4M0RcdUREMEEnfVxuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvaGVhZGVyPlxuICAgIGA7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckxlZnRDb2x1bW4oc25hcDogR2FtZVN0YXRlU25hcHNob3QpOiBzdHJpbmcge1xuICAgIGNvbnN0IGRlZHVjdFJvd3MgPSBQQVlDSEVDSy5kZWR1Y3Rpb25zXG4gICAgICAubWFwKFxuICAgICAgICAoZCkgPT4gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwic3R1Yi1yb3cgZGVkdWN0XCI+XG4gICAgICAgICAgPHNwYW4+JHtkLmxhYmVsfSAoJHtkLnBjdExhYmVsfSk8L3NwYW4+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJtb25vXCI+LSR7Zm10KGQuYW1vdW50KX08L3NwYW4+XG4gICAgICAgIDwvZGl2PmBcbiAgICAgIClcbiAgICAgIC5qb2luKCcnKTtcblxuICAgIGNvbnN0IGNhbkVkaXRDb21taXQgPSBzbmFwLnBoYXNlID09PSAnYWxsb2NhdGUnO1xuICAgIGNvbnN0IGNvbW1pdENhcmRzID0gQ09NTUlUTUVOVF9DQVRFR09SSUVTLm1hcCgoY2F0KSA9PiB7XG4gICAgICBjb25zdCBzZWxlY3RlZElkID0gc25hcC5jb21taXRtZW50c1tjYXQua2V5XTtcbiAgICAgIGNvbnN0IGJ1dHRvbnMgPSBjYXQuY2hvaWNlc1xuICAgICAgICAubWFwKChjaCkgPT4ge1xuICAgICAgICAgIGNvbnN0IHNlbCA9IGNoLmlkID09PSBzZWxlY3RlZElkID8gJ3NlbGVjdGVkJyA6ICcnO1xuICAgICAgICAgIGNvbnN0IHNhdmVyID0gY2guaXNTYXZlciA/ICdzYXZpbmctb3B0JyA6ICcnO1xuICAgICAgICAgIHJldHVybiBgXG4gICAgICAgICAgICA8YnV0dG9uXG4gICAgICAgICAgICAgIHR5cGU9XCJidXR0b25cIlxuICAgICAgICAgICAgICBjbGFzcz1cImNvbW1pdC1vcHQgJHtzZWx9ICR7c2F2ZXJ9XCJcbiAgICAgICAgICAgICAgZGF0YS1jb21taXQta2V5PVwiJHtjYXQua2V5fVwiXG4gICAgICAgICAgICAgIGRhdGEtY29tbWl0LWlkPVwiJHtjaC5pZH1cIlxuICAgICAgICAgICAgICAke2NhbkVkaXRDb21taXQgPyAnJyA6ICdkaXNhYmxlZCd9XG4gICAgICAgICAgICA+XG4gICAgICAgICAgICAgIDxzdHJvbmc+JHtjaC5sYWJlbH08L3N0cm9uZz5cbiAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJvcHQtcHJpY2UgbW9ub1wiPiR7Zm10KGNoLmNvc3QpfS9tbzwvc3Bhbj5cbiAgICAgICAgICAgICAgPHNwYW4+JHtjaC5ub3RlfTwvc3Bhbj5cbiAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgIGA7XG4gICAgICAgIH0pXG4gICAgICAgIC5qb2luKCcnKTtcblxuICAgICAgcmV0dXJuIGBcbiAgICAgICAgPGRpdiBjbGFzcz1cImNvbW1pdC1pdGVtXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImNvbW1pdC10b3BcIj5cbiAgICAgICAgICAgIDxzcGFuPiR7Y2F0LnRpdGxlfTwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidGFnICR7Y2F0LmJ1Y2tldCA9PT0gJ25lZWRzJyA/ICd0ZWFsJyA6ICdhbWJlcid9XCI+JHtjYXQuYnVja2V0ID09PSAnbmVlZHMnID8gJ05lZWRzJyA6ICdXYW50cyd9PC9zcGFuPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJjb21taXQtdG9nZ2xlLXJvd1wiPiR7YnV0dG9uc308L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICBgO1xuICAgIH0pLmpvaW4oJycpO1xuXG4gICAgcmV0dXJuIGBcbiAgICAgIDxkaXYgY2xhc3M9XCJsZWZ0LWNvbFwiPlxuICAgICAgICA8c2VjdGlvbiBjbGFzcz1cImNhcmQgcGF5c3R1Yi1jYXJkXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImNhcmQtaGVhZFwiPlxuICAgICAgICAgICAgPGgyIGNsYXNzPVwiY2FyZC10aXRsZVwiPlBheWNoZWNrIFN0dWI8L2gyPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJ0YWcgZ3JlZW5cIj5Hcm9zcyBcdTIxOTIgTmV0PC9zcGFuPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzdHViLXJvd3NcIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJzdHViLXJvdyBncm9zc1wiPlxuICAgICAgICAgICAgICA8c3Bhbj5Nb250aGx5IEdyb3NzIFBheTwvc3Bhbj5cbiAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJtb25vXCI+JHtmbXQoUEFZQ0hFQ0suZ3Jvc3NQYXkpfTwvc3Bhbj5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgJHtkZWR1Y3RSb3dzfVxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cInN0dWItcm93IG5ldFwiPlxuICAgICAgICAgICAgICA8c3Bhbj5OZXQgVGFrZS1Ib21lIFBheTwvc3Bhbj5cbiAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJtb25vXCI+JHtmbXQoUEFZQ0hFQ0submV0UGF5KX08L3NwYW4+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9zZWN0aW9uPlxuXG4gICAgICAgIDxzZWN0aW9uIGNsYXNzPVwiY2FyZCBjb21taXRtZW50cy1jYXJkXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImNhcmQtaGVhZFwiPlxuICAgICAgICAgICAgPGgyIGNsYXNzPVwiY2FyZC10aXRsZVwiPkZpeGVkIENvbW1pdG1lbnRzPC9oMj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidGFnICR7Y2FuRWRpdENvbW1pdCA/ICd0ZWFsJyA6ICcnfVwiPiR7Y2FuRWRpdENvbW1pdCA/ICdPcHRpbWl6ZScgOiAnTG9ja2VkJ308L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImNvbW1pdC1saXN0XCI+JHtjb21taXRDYXJkc308L2Rpdj5cbiAgICAgICAgPC9zZWN0aW9uPlxuICAgICAgPC9kaXY+XG4gICAgYDtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyU2xpZGVyUm93KFxuICAgIGtleToga2V5b2YgQWxsb2NhdGlvbixcbiAgICB0aXRsZTogc3RyaW5nLFxuICAgIHRhcmdldFBjdDogbnVtYmVyLFxuICAgIHZhbHVlOiBudW1iZXIsXG4gICAgbWluVmFsOiBudW1iZXIsXG4gICAgc3ViTGVmdDogc3RyaW5nLFxuICAgIHN1YlJpZ2h0OiBzdHJpbmdcbiAgKTogc3RyaW5nIHtcbiAgICBjb25zdCBmbG9vclBjdCA9IE1hdGgucm91bmQoKG1pblZhbCAvIFBBWUNIRUNLLm5ldFBheSkgKiAxMDApO1xuICAgIHJldHVybiBgXG4gICAgICA8ZGl2IGNsYXNzPVwiYnVja2V0LWJveCAke2tleX1cIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJ1Y2tldC10b3BcIj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ1Y2tldC1uYW1lXCI+JHt0aXRsZX08L3NwYW4+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ1Y2tldC1udW1zXCI+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ1Y2tldC1kb2xsYXIgbW9ub1wiIGRhdGEtZG9sbGFyPVwiJHtrZXl9XCI+JHtmbXQodmFsdWUpfTwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYnVja2V0LXBjdCBtb25vXCIgZGF0YS1wY3Q9XCIke2tleX1cIj4ke3BjdCh2YWx1ZSl9JTwvc3Bhbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJidWNrZXQtc3ViXCI+XG4gICAgICAgICAgPHNwYW4gZGF0YS1zdWItbGVmdD1cIiR7a2V5fVwiPiR7c3ViTGVmdH08L3NwYW4+XG4gICAgICAgICAgPHNwYW4gZGF0YS1zdWItcmlnaHQ9XCIke2tleX1cIj4ke3N1YlJpZ2h0fTwvc3Bhbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJzbGlkZXItdHJhY2std3JhcFwiPlxuICAgICAgICAgICR7Zmxvb3JQY3QgPiAwID8gYDxkaXYgY2xhc3M9XCJmbG9vci16b25lXCIgZGF0YS1mbG9vcj1cIiR7a2V5fVwiIHN0eWxlPVwid2lkdGg6JHtmbG9vclBjdH0lXCI+PC9kaXY+YCA6ICcnfVxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJ0YXJnZXQtbWFya2VyXCIgc3R5bGU9XCJsZWZ0OiR7dGFyZ2V0UGN0fSVcIj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidGFyZ2V0LWxhYmVsXCI+JHt0YXJnZXRQY3R9JTwvc3Bhbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8aW5wdXRcbiAgICAgICAgICAgIHR5cGU9XCJyYW5nZVwiXG4gICAgICAgICAgICBjbGFzcz1cImJ1Y2tldC1zbGlkZXIgJHtrZXl9XCJcbiAgICAgICAgICAgIGRhdGEtc2xpZGVyPVwiJHtrZXl9XCJcbiAgICAgICAgICAgIG1pbj1cIjBcIlxuICAgICAgICAgICAgbWF4PVwiJHtQQVlDSEVDSy5uZXRQYXl9XCJcbiAgICAgICAgICAgIHN0ZXA9XCIke1NMSURFUl9TVEVQfVwiXG4gICAgICAgICAgICB2YWx1ZT1cIiR7dmFsdWV9XCJcbiAgICAgICAgICAgIGFyaWEtbGFiZWw9XCIke3RpdGxlfSBBbGxvY2F0aW9uXCJcbiAgICAgICAgICAvPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckNlbnRlckNvbHVtbihzbmFwOiBHYW1lU3RhdGVTbmFwc2hvdCk6IHN0cmluZyB7XG4gICAgY29uc3QgdGhlbWUgPSBNT05USF9USEVNRVNbTWF0aC5taW4oTU9OVEhfVEhFTUVTLmxlbmd0aCAtIDEsIHNuYXAubW9udGggLSAxKV07XG5cbiAgICBpZiAoc25hcC5waGFzZSA9PT0gJ2FsbG9jYXRlJykge1xuICAgICAgY29uc3QgcmVtID0gc25hcC5yZW1haW5pbmdUb0FsbG9jYXRlO1xuICAgICAgY29uc3QgYmFyQ2xzID0gcmVtID09PSAwID8gJ2JhbGFuY2VkJyA6IHJlbSA+IDAgPyAndW5hbGxvY2F0ZWQnIDogJ292ZXInO1xuICAgICAgY29uc3QgemVyb1RleHQgPVxuICAgICAgICByZW0gPT09IDBcbiAgICAgICAgICA/ICdSZW1haW5pbmc6ICQwIFx1MjAxNCBCYWxhbmNlZCEnXG4gICAgICAgICAgOiByZW0gPiAwXG4gICAgICAgICAgICA/IGBSZW1haW5pbmcgdG8gQWxsb2NhdGU6ICR7Zm10KHJlbSl9YFxuICAgICAgICAgICAgOiBgT3Zlci1BbGxvY2F0ZWQgYnkgJHtmbXQoLXJlbSl9YDtcbiAgICAgIGNvbnN0IHplcm9IaW50ID1cbiAgICAgICAgcmVtID09PSAwXG4gICAgICAgICAgPyAnRXZlcnkgZG9sbGFyIG9mIHlvdXIgJDMsMDAwIG5ldCBwYXkgaGFzIGEgam9iLidcbiAgICAgICAgICA6IHJlbSA+IDBcbiAgICAgICAgICAgID8gJ0Fzc2lnbiBldmVyeSBsZWZ0b3ZlciBkb2xsYXIgYmVmb3JlIHJ1bm5pbmcgdGhlIG1vbnRoLidcbiAgICAgICAgICAgIDogJ0xvd2VyIGEgc2xpZGVyIG9yIHRhcCBBdXRvLUJhbGFuY2UgdG8gZml0IHlvdXIgJDMsMDAwIG5ldCBwYXkuJztcblxuICAgICAgY29uc3QgdmFyR3JvY2VyaWVzID0gTWF0aC5tYXgoMCwgc25hcC5hbGxvY2F0aW9uLm5lZWRzIC0gc25hcC5maXhlZE5lZWRzKTtcbiAgICAgIGNvbnN0IHZhcldhbnRzID0gTWF0aC5tYXgoMCwgc25hcC5hbGxvY2F0aW9uLndhbnRzIC0gc25hcC5maXhlZFdhbnRzKTtcblxuICAgICAgcmV0dXJuIGBcbiAgICAgICAgPGRpdiBjbGFzcz1cImNlbnRlci1jb2xcIj5cbiAgICAgICAgICA8c2VjdGlvbiBjbGFzcz1cImNhcmQgYWxsb2NhdG9yLWNhcmRcIj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJjYXJkLWhlYWRcIj5cbiAgICAgICAgICAgICAgPGgyIGNsYXNzPVwiY2FyZC10aXRsZVwiPiR7dGhlbWUubmFtZX06ICR7dGhlbWUuc3VidGl0bGV9PC9oMj5cbiAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJ0YWcgdGVhbFwiPjUwIC8gMzAgLyAyMCBSdWxlPC9zcGFuPlxuICAgICAgICAgICAgPC9kaXY+XG5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJ6ZXJvLWJhciAke2JhckNsc31cIiBkYXRhLWJpbmQ9XCJ6ZXJvLWJhclwiPlxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiemVyby1zdGF0dXNcIj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cInplcm8tbWFpbiBtb25vXCIgZGF0YS1iaW5kPVwiemVyby1tYWluXCI+JHt6ZXJvVGV4dH08L3NwYW4+XG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJ6ZXJvLWhpbnRcIiBkYXRhLWJpbmQ9XCJ6ZXJvLWhpbnRcIj4ke3plcm9IaW50fTwvc3Bhbj5cbiAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJxdWljay1hY3Rpb25zXCI+XG4gICAgICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG4tc2Vjb25kYXJ5XCIgaWQ9XCJidG4tc25hcC01MDMwMjBcIj5TbmFwIDUwLzMwLzIwPC9idXR0b24+XG4gICAgICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG4tc2Vjb25kYXJ5XCIgaWQ9XCJidG4tYmFsYW5jZS1zYXZpbmdzXCIgJHtyZW0gPT09IDAgPyAnZGlzYWJsZWQnIDogJyd9PlxuICAgICAgICAgICAgICAgICAgJHtyZW0gPj0gMCA/ICdQdXQgUmVzdCBpbiBTYXZpbmdzJyA6ICdBdXRvLVRyaW0nfVxuICAgICAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDwvZGl2PlxuXG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnVja2V0cy13cmFwXCI+XG4gICAgICAgICAgICAgICR7dGhpcy5yZW5kZXJTbGlkZXJSb3coXG4gICAgICAgICAgICAgICAgJ25lZWRzJyxcbiAgICAgICAgICAgICAgICAnTmVlZHMgKFRhcmdldCA1MCUpJyxcbiAgICAgICAgICAgICAgICA1MCxcbiAgICAgICAgICAgICAgICBzbmFwLmFsbG9jYXRpb24ubmVlZHMsXG4gICAgICAgICAgICAgICAgc25hcC5taW5OZWVkc1RvdGFsLFxuICAgICAgICAgICAgICAgIGBGaXhlZCAke2ZtdChzbmFwLmZpeGVkTmVlZHMpfSArIEdyb2NlcmllcyAke2ZtdCh2YXJHcm9jZXJpZXMpfWAsXG4gICAgICAgICAgICAgICAgYE1pbiAke2ZtdChzbmFwLm1pbk5lZWRzVG90YWwpfWBcbiAgICAgICAgICAgICAgKX1cbiAgICAgICAgICAgICAgJHt0aGlzLnJlbmRlclNsaWRlclJvdyhcbiAgICAgICAgICAgICAgICAnd2FudHMnLFxuICAgICAgICAgICAgICAgICdXYW50cyAoVGFyZ2V0IDMwJSknLFxuICAgICAgICAgICAgICAgIDMwLFxuICAgICAgICAgICAgICAgIHNuYXAuYWxsb2NhdGlvbi53YW50cyxcbiAgICAgICAgICAgICAgICBzbmFwLmZpeGVkV2FudHMsXG4gICAgICAgICAgICAgICAgYFN1YnNjcmlwdGlvbnMgJHtmbXQoc25hcC5maXhlZFdhbnRzKX0gKyBGdW4gJHtmbXQodmFyV2FudHMpfWAsXG4gICAgICAgICAgICAgICAgYE1pbiAke2ZtdChzbmFwLmZpeGVkV2FudHMpfWBcbiAgICAgICAgICAgICAgKX1cbiAgICAgICAgICAgICAgJHt0aGlzLnJlbmRlclNsaWRlclJvdyhcbiAgICAgICAgICAgICAgICAnc2F2aW5ncycsXG4gICAgICAgICAgICAgICAgJ1NhdmluZ3MgJiBFbWVyZ2VuY3kgQnVmZmVyIChUYXJnZXQgMjAlKyknLFxuICAgICAgICAgICAgICAgIDIwLFxuICAgICAgICAgICAgICAgIHNuYXAuYWxsb2NhdGlvbi5zYXZpbmdzLFxuICAgICAgICAgICAgICAgIDAsXG4gICAgICAgICAgICAgICAgYFByb2plY3RlZCBCdWZmZXI6ICR7Zm10KHNuYXAuc2F2aW5ncyArIHNuYXAuYWxsb2NhdGlvbi5zYXZpbmdzKX1gLFxuICAgICAgICAgICAgICAgIGBHb2FsICR7Zm10KHNuYXAuc2F2aW5nc0dvYWwpfWBcbiAgICAgICAgICAgICAgKX1cbiAgICAgICAgICAgIDwvZGl2PlxuXG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYWxsb2NhdG9yLWZvb3RlclwiPlxuICAgICAgICAgICAgICA8cCBjbGFzcz1cImZvb3Rlci10aXBcIj5UaXA6IE9wdGltaXplIEhvdXNpbmcsIENvbW11dGUsIG9yIFN1YnNjcmlwdGlvbnMgb24gdGhlIGxlZnQgdG8gbG93ZXIgZml4ZWQgZmxvb3JzIGFuZCBib29zdCBzYXZpbmdzITwvcD5cbiAgICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG4tcHJpbWFyeVwiIGlkPVwiYnRuLXJ1bi1tb250aFwiICR7cmVtICE9PSAwID8gJ2Rpc2FibGVkJyA6ICcnfT5cbiAgICAgICAgICAgICAgICBSdW4gTW9udGggJHtzbmFwLm1vbnRofSBcdTIxOTJcbiAgICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8L3NlY3Rpb24+XG4gICAgICAgIDwvZGl2PlxuICAgICAgYDtcbiAgICB9XG5cbiAgICAvLyBTaW11bGF0aW5nLCBTdXJwcmlzZSBBbGVydCwgb3IgTW9udGggU3VtbWFyeSB2aWV3XG4gICAgY29uc3QgZGF5UGN0ID0gTWF0aC5yb3VuZCgoc25hcC5zaW1EYXkgLyAzMCkgKiAxMDApO1xuICAgIGNvbnN0IGxlZGdlckh0bWwgPSBzbmFwLmxlZGdlclxuICAgICAgLm1hcCgocm93KSA9PiB7XG4gICAgICAgIGNvbnN0IGNscyA9XG4gICAgICAgICAgcm93LmtpbmQgPT09ICdpbmNvbWUnXG4gICAgICAgICAgICA/ICdpbmNvbWUnXG4gICAgICAgICAgICA6IHJvdy5raW5kID09PSAnc2F2aW5ncydcbiAgICAgICAgICAgICAgPyAnc2F2aW5ncy1pbidcbiAgICAgICAgICAgICAgOiByb3cua2luZCA9PT0gJ3N1cnByaXNlJ1xuICAgICAgICAgICAgICAgID8gJ3N1cnByaXNlJ1xuICAgICAgICAgICAgICAgIDogJyc7XG4gICAgICAgIGNvbnN0IGFtdENscyA9IHJvdy5raW5kID09PSAnc3VycHJpc2UnID8gJ2RhbmdlcicgOiByb3cuYW1vdW50ID4gMCA/ICdwb3MnIDogJ25lZyc7XG4gICAgICAgIGNvbnN0IGFtdFN0ciA9IHJvdy5hbW91bnQgPT09IDAgPyAnQ09WRVJFRCcgOiBgJHtyb3cuYW1vdW50ID4gMCA/ICcrJyA6ICcnfSR7Zm10KHJvdy5hbW91bnQpfWA7XG4gICAgICAgIHJldHVybiBgXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImxlZGdlci1yb3cgJHtjbHN9XCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwibGVkZ2VyLWxlZnRcIj5cbiAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJsZWRnZXItZGF5IG1vbm9cIj5EYXkgJHtyb3cuZGF5fTwvc3Bhbj5cbiAgICAgICAgICAgICAgPHNwYW4+JHtyb3cubGFiZWx9PC9zcGFuPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImxlZGdlci1hbXQgbW9ubyAke2FtdENsc31cIj4ke2FtdFN0cn08L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIGA7XG4gICAgICB9KVxuICAgICAgLmpvaW4oJycpO1xuXG4gICAgbGV0IGFjdGlvblBhbmVsID0gJyc7XG4gICAgaWYgKHNuYXAucGhhc2UgPT09ICdzdXJwcmlzZScgJiYgc25hcC5hY3RpdmVTdXJwcmlzZSkge1xuICAgICAgY29uc3Qgb3B0cyA9IHRoaXMuZW5naW5lLmdldFN1cnByaXNlT3B0aW9ucygpO1xuICAgICAgY29uc3QgeyBiaWxsLCBhY3R1YWxDb3N0LCBkaXNjb3VudEFwcGxpZWQgfSA9IHNuYXAuYWN0aXZlU3VycHJpc2U7XG4gICAgICBjb25zdCBkaXNjb3VudExpbmUgPSBkaXNjb3VudEFwcGxpZWQgJiYgYmlsbC5kaXNjb3VudE5vdGUgPyBgPGJyLz48c3Ryb25nPlNtYXJ0IFBsYW4gQm9udXM6PC9zdHJvbmc+ICR7YmlsbC5kaXNjb3VudE5vdGV9YCA6ICcnO1xuICAgICAgYWN0aW9uUGFuZWwgPSBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJzdXJwcmlzZS1wYW5lbFwiIHJvbGU9XCJhbGVydFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzdXJwcmlzZS10aXRsZVwiPlxuICAgICAgICAgICAgPHNwYW4+XHVEODNEXHVERUE4IFJlZCBMZWRnZXIgQWxlcnQ6ICR7YmlsbC50aXRsZX08L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cIm1vbm9cIj4ke2ZtdChhY3R1YWxDb3N0KX08L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPHAgY2xhc3M9XCJzdXJwcmlzZS1kZXNjXCI+JHtiaWxsLmRlc2NyaXB0aW9ufSR7ZGlzY291bnRMaW5lfTwvcD5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwic3VycHJpc2UtYWN0aW9uc1wiPlxuICAgICAgICAgICAgJHtcbiAgICAgICAgICAgICAgb3B0cy5jYW5CdWZmZXJcbiAgICAgICAgICAgICAgICA/IGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cInN1cnByaXNlLWJ0biByZWNvbW1lbmRlZFwiIGRhdGEtcmVzb2x2ZT1cImJ1ZmZlclwiPlxuICAgICAgICAgICAgICAgICAgICA8c3Bhbj5QYXkgZnJvbSBFbWVyZ2VuY3kgQnVmZmVyPC9zcGFuPlxuICAgICAgICAgICAgICAgICAgICA8c21hbGw+QnVmZmVyIGxlZnQ6ICR7Zm10KHNuYXAuc2F2aW5ncyAtIGFjdHVhbENvc3QpfSBcdTIwMjIgS2VlcHMgV2FudHMgJiBTYXZpbmdzPC9zbWFsbD5cbiAgICAgICAgICAgICAgICAgIDwvYnV0dG9uPmBcbiAgICAgICAgICAgICAgICA6ICcnXG4gICAgICAgICAgICB9XG4gICAgICAgICAgICAke1xuICAgICAgICAgICAgICBvcHRzLmNhbldhbnRzQ3V0XG4gICAgICAgICAgICAgICAgPyBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJzdXJwcmlzZS1idG5cIiBkYXRhLXJlc29sdmU9XCJ3YW50c19jdXRcIj5cbiAgICAgICAgICAgICAgICAgICAgPHNwYW4+Q3V0IFdhbnRzICYgVXNlIENoZWNraW5nPC9zcGFuPlxuICAgICAgICAgICAgICAgICAgICA8c21hbGw+S2VlcHMgRW1lcmdlbmN5IEJ1ZmZlciB1bnRvdWNoZWQgKCR7Zm10KHNuYXAuc2F2aW5ncyl9KTwvc21hbGw+XG4gICAgICAgICAgICAgICAgICA8L2J1dHRvbj5gXG4gICAgICAgICAgICAgICAgOiAnJ1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgJHtcbiAgICAgICAgICAgICAgb3B0cy5jYW5TcGxpdFxuICAgICAgICAgICAgICAgID8gYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwic3VycHJpc2UtYnRuIHJlY29tbWVuZGVkXCIgZGF0YS1yZXNvbHZlPVwic3BsaXRcIj5cbiAgICAgICAgICAgICAgICAgICAgPHNwYW4+U3BsaXQ6IENoZWNraW5nICsgQnVmZmVyPC9zcGFuPlxuICAgICAgICAgICAgICAgICAgICA8c21hbGw+JHtmbXQob3B0cy5zcGxpdENoZWNraW5nUGFydCl9IENoZWNraW5nICsgJHtmbXQob3B0cy5zcGxpdEJ1ZmZlclBhcnQpfSBCdWZmZXI8L3NtYWxsPlxuICAgICAgICAgICAgICAgICAgPC9idXR0b24+YFxuICAgICAgICAgICAgICAgIDogJydcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgICR7XG4gICAgICAgICAgICAgIG9wdHMubXVzdE92ZXJkcmFmdFxuICAgICAgICAgICAgICAgID8gYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwic3VycHJpc2UtYnRuIG92ZXJkcmFmdC1vcHRcIiBkYXRhLXJlc29sdmU9XCJvdmVyZHJhZnRcIj5cbiAgICAgICAgICAgICAgICAgICAgPHNwYW4+T3ZlcmRyYWZ0IEFjY291bnQgKEluc3VmZmljaWVudCBGdW5kcyk8L3NwYW4+XG4gICAgICAgICAgICAgICAgICAgIDxzbWFsbD5TaG9ydCBieSAke2ZtdChhY3R1YWxDb3N0IC0gKG9wdHMuYXZhaWxhYmxlQ2hlY2tpbmdQbHVzV2FudHMgKyBzbmFwLnNhdmluZ3MpKX08L3NtYWxsPlxuICAgICAgICAgICAgICAgICAgPC9idXR0b24+YFxuICAgICAgICAgICAgICAgIDogJydcbiAgICAgICAgICAgIH1cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICBgO1xuICAgIH0gZWxzZSBpZiAoc25hcC5waGFzZSA9PT0gJ21vbnRoX3N1bW1hcnknKSB7XG4gICAgICBhY3Rpb25QYW5lbCA9IGBcbiAgICAgICAgPGRpdiBjbGFzcz1cInN1bW1hcnktcGFuZWxcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwic3VtbWFyeS10ZXh0XCI+XG4gICAgICAgICAgICA8aDQ+TW9udGggJHtzbmFwLm1vbnRofSBDb21wbGV0ZSBcdTIwMTQgJDAgT3ZlcmRyYWZ0ITwvaDQ+XG4gICAgICAgICAgICA8cD5BZGRlZCA8c3Ryb25nIGNsYXNzPVwibW9ub1wiPiske2ZtdChzbmFwLmxhc3RNb250aFNhdmVkKX08L3N0cm9uZz4gdG8gU2F2aW5ncy4gRW1lcmdlbmN5IEJ1ZmZlciBpcyBub3cgPHN0cm9uZyBjbGFzcz1cIm1vbm9cIj4ke2ZtdChzbmFwLnNhdmluZ3MpfTwvc3Ryb25nPi48L3A+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG4tcHJpbWFyeVwiIGlkPVwiYnRuLW5leHQtbW9udGhcIj5cbiAgICAgICAgICAgIE5leHQ6IE1vbnRoICR7c25hcC5tb250aCArIDF9IFx1MjE5MlxuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIGA7XG4gICAgfVxuXG4gICAgcmV0dXJuIGBcbiAgICAgIDxkaXYgY2xhc3M9XCJjZW50ZXItY29sXCI+XG4gICAgICAgIDxzZWN0aW9uIGNsYXNzPVwiY2FyZCBhbGxvY2F0b3ItY2FyZFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzaW0taGVhZGVyXCI+XG4gICAgICAgICAgICA8aDIgY2xhc3M9XCJjYXJkLXRpdGxlXCI+JHt0aGVtZS5uYW1lfSBDYXNoLUZsb3cgTGVkZ2VyPC9oMj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidGFnICR7c25hcC5waGFzZSA9PT0gJ3N1cnByaXNlJyA/ICdyZWQnIDogJ3RlYWwnfSBtb25vXCI+RGF5ICR7c25hcC5zaW1EYXl9IC8gMzA8L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImRheS1wcm9ncmVzcy10cmFja1wiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImRheS1wcm9ncmVzcy1maWxsXCIgc3R5bGU9XCJ3aWR0aDoke2RheVBjdH0lXCI+PC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImxlZGdlci1saXN0XCIgaWQ9XCJsZWRnZXItbGlzdFwiPiR7bGVkZ2VySHRtbH08L2Rpdj5cbiAgICAgICAgICAke2FjdGlvblBhbmVsfVxuICAgICAgICA8L3NlY3Rpb24+XG4gICAgICA8L2Rpdj5cbiAgICBgO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJSaWdodENvbHVtbihzbmFwOiBHYW1lU3RhdGVTbmFwc2hvdCk6IHN0cmluZyB7XG4gICAgY29uc3QgbW9vZCA9IHRoaXMuZ2V0UGlnZ3lNb29kKHNuYXApO1xuICAgIGNvbnN0IGdvYWxQY3QgPSBNYXRoLm1pbigxMDAsIE1hdGgucm91bmQoKHNuYXAuc2F2aW5ncyAvIHNuYXAuc2F2aW5nc0dvYWwpICogMTAwKSk7XG5cbiAgICBjb25zdCBtaWxlc3RvbmVzSHRtbCA9IE1JTEVTVE9ORV9USFJFU0hPTERTLm1hcCgobSkgPT4ge1xuICAgICAgY29uc3QgdW5sb2NrZWQgPSBzbmFwLnVubG9ja2VkTWlsZXN0b25lcy5pbmNsdWRlcyhtLmFtb3VudCk7XG4gICAgICByZXR1cm4gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwibWlsZXN0b25lLXNsb3QgJHt1bmxvY2tlZCA/ICd1bmxvY2tlZCcgOiAnJ31cIj5cbiAgICAgICAgICA8aW1nIHNyYz1cImFzc2V0cy9zcHJpdGVzL2JhZGdlX21pbGVzdG9uZS5wbmdcIiBhbHQ9XCIke20udGl0bGV9XCIgLz5cbiAgICAgICAgICA8c3Bhbj4ke20udGl0bGV9PC9zcGFuPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIGA7XG4gICAgfSkuam9pbignJyk7XG5cbiAgICByZXR1cm4gYFxuICAgICAgPGRpdiBjbGFzcz1cInJpZ2h0LWNvbFwiPlxuICAgICAgICA8c2VjdGlvbiBjbGFzcz1cImNhcmQgcGlnZ3ktY2FyZFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJjYXJkLWhlYWRcIiBzdHlsZT1cIndpZHRoOjEwMCVcIj5cbiAgICAgICAgICAgIDxoMiBjbGFzcz1cImNhcmQtdGl0bGVcIj5TYXZpbmdzIFBpZ2d5PC9oMj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidGFnIGdyZWVuIG1vbm9cIj4ke2dvYWxQY3R9JTwvc3Bhbj5cbiAgICAgICAgICA8L2Rpdj5cblxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJwaWdneS1zdGFnZVwiPlxuICAgICAgICAgICAgPGltZyBjbGFzcz1cInBpZ2d5LWltZ1wiIGRhdGEtYmluZD1cInBpZ2d5LWltZ1wiIHNyYz1cIiR7bW9vZC5pbWd9XCIgYWx0PVwiU2F2aW5ncyBQaWdneSBNYXNjb3RcIiAvPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cInBpZ2d5LWJ1YmJsZSAke21vb2Qud2FybiA/ICd3YXJuJyA6ICcnfVwiIGRhdGEtYmluZD1cInBpZ2d5LWJ1YmJsZVwiPiR7bW9vZC5idWJibGV9PC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiZ29hbC1ibG9ja1wiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImdvYWwtcm93XCI+XG4gICAgICAgICAgICAgIDxzcGFuPjYtTW9udGggR29hbDwvc3Bhbj5cbiAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJtb25vXCIgZGF0YS1iaW5kPVwiZ29hbC10ZXh0XCI+JHtmbXQoc25hcC5zYXZpbmdzKX0gLyAke2ZtdChzbmFwLnNhdmluZ3NHb2FsKX08L3NwYW4+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJnb2FsLWJhclwiPlxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiZ29hbC1maWxsXCIgZGF0YS1iaW5kPVwiZ29hbC1maWxsXCIgc3R5bGU9XCJ3aWR0aDoke2dvYWxQY3R9JVwiPjwvZGl2PlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwibWlsZXN0b25lcy1ncmlkXCIgYXJpYS1sYWJlbD1cIlNhdmluZ3MgTWlsZXN0b25lIEJhZGdlc1wiPlxuICAgICAgICAgICAgJHttaWxlc3RvbmVzSHRtbH1cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9zZWN0aW9uPlxuICAgICAgPC9kaXY+XG4gICAgYDtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyVGl0bGVPdmVybGF5KCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGBcbiAgICAgIDxkaXYgY2xhc3M9XCJ0aXRsZS1zY3JlZW5cIiBpZD1cInRpdGxlLW92ZXJsYXlcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInRpdGxlLWNhcmRcIj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cInRpdGxlLWJhZGdlXCI+RmluYW5jaWFsIExpdGVyYWN5IFx1MjAyMiA1MC8zMC8yMCBDb25zb2xlPC9zcGFuPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJ0aXRsZS1hcnQtcm93XCI+XG4gICAgICAgICAgICA8aW1nIGNsYXNzPVwidGl0bGUtcGlnZ3lcIiBzcmM9XCJhc3NldHMvc3ByaXRlcy9waWdneV9oYXBweS5wbmdcIiBhbHQ9XCJTbWlsaW5nIFNhdmluZ3MgUGlnZ3lcIiAvPlxuICAgICAgICAgICAgPGltZyBjbGFzcz1cInRpdGxlLXRyb3BoeVwiIHNyYz1cImFzc2V0cy9zcHJpdGVzL3Ryb3BoeS5wbmdcIiBhbHQ9XCJGaW5hbmNpYWwgRnJlZWRvbSBUcm9waHlcIiAvPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxoMSBjbGFzcz1cInRpdGxlLWhlYWRpbmcgZGlzcGxheS1mb250XCI+UGF5Y2hlY2sgQmFsYW5jZTwvaDE+XG4gICAgICAgICAgPHAgY2xhc3M9XCJ0aXRsZS1zdWJcIj5cbiAgICAgICAgICAgIFlvdXIgZmlyc3QgZ3JhZHVhdGUgcGF5Y2hlY2sgaGFzIGFycml2ZWQhIEluc3BlY3QgeW91ciBHcm9zcy10by1OZXQgdGF4IHdpdGhob2xkaW5ncyxcbiAgICAgICAgICAgIGFsbG9jYXRlIDEwMCUgb2YgeW91ciA8c3Ryb25nPiQzLDAwMDwvc3Ryb25nPiB0YWtlLWhvbWUgcGF5IGludG8gTmVlZHMsIFdhbnRzLCBhbmQgU2F2aW5ncyxcbiAgICAgICAgICAgIGFuZCBzdXJ2aXZlIDYgbW9udGhzIG9mIHN1cnByaXNlIGJpbGxzIHRvIGhpdCB5b3VyIDxzdHJvbmc+JDMsNjAwPC9zdHJvbmc+IHNhdmluZ3MgZ29hbCB3aXRoIHplcm8gb3ZlcmRyYWZ0cy5cbiAgICAgICAgICA8L3A+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cInRpdGxlLXBpbGxzXCI+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInRpdGxlLXBpbGxcIj5cdUQ4M0RcdURDQzQgR3Jvc3MgdnMuIE5ldCBQYXlzdHViPC9zcGFuPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJ0aXRsZS1waWxsXCI+XHVEODNDXHVERjlBXHVGRTBGIFplcm8tQmFzZWQgNTAvMzAvMjAgU2xpZGVyczwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidGl0bGUtcGlsbFwiPlx1RDgzRFx1REVBOCBFbWVyZ2VuY3kgQnVmZmVyIEFsZXJ0czwvc3Bhbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ0bi1wcmltYXJ5XCIgaWQ9XCJidG4tc3RhcnQtZ2FtZVwiPlN0YXJ0IEJ1ZGdldGluZzwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckVuZE1vZGFsKHNuYXA6IEdhbWVTdGF0ZVNuYXBzaG90KTogc3RyaW5nIHtcbiAgICBpZiAoc25hcC5waGFzZSA9PT0gJ3ZpY3RvcnknKSB7XG4gICAgICBjb25zdCBoaXRHb2FsID0gc25hcC5zYXZpbmdzID49IHNuYXAuc2F2aW5nc0dvYWw7XG4gICAgICBjb25zdCBncmFkZSA9XG4gICAgICAgIHNuYXAuc2F2aW5ncyA+PSA0MjAwXG4gICAgICAgICAgPyAnQSsgQnVkZ2V0IE1hc3RlcidcbiAgICAgICAgICA6IGhpdEdvYWxcbiAgICAgICAgICAgID8gJ0EgRmluYW5jaWFsIFBybydcbiAgICAgICAgICAgIDogJ0IrIERlYnQtRnJlZSBTdXJ2aXZvcic7XG5cbiAgICAgIHJldHVybiBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1iYWNrZHJvcFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1jYXJkXCI+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInRpdGxlLWJhZGdlXCI+JHtncmFkZX08L3NwYW4+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtaGVyby1yb3dcIj5cbiAgICAgICAgICAgICAgPGltZyBjbGFzcz1cIm1vZGFsLWhlcm8taW1nXCIgc3JjPVwiYXNzZXRzL3Nwcml0ZXMvcGlnZ3lfY2VsZWJyYXRlLnBuZ1wiIGFsdD1cIkNlbGVicmF0aW5nIFBpZ2d5XCIgLz5cbiAgICAgICAgICAgICAgPGltZyBjbGFzcz1cIm1vZGFsLWhlcm8taW1nXCIgc3JjPVwiJHtoaXRHb2FsID8gJ2Fzc2V0cy9zcHJpdGVzL3Ryb3BoeS5wbmcnIDogJ2Fzc2V0cy9zcHJpdGVzL2JhZGdlX21pbGVzdG9uZS5wbmcnfVwiIGFsdD1cIlRyb3BoeVwiIC8+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxoMiBjbGFzcz1cIm1vZGFsLXRpdGxlIGRpc3BsYXktZm9udFwiPlxuICAgICAgICAgICAgICAke2hpdEdvYWwgPyAnRmluYW5jaWFsIEZyZWVkb20gVW5sb2NrZWQhJyA6ICc2IE1vbnRocyBDb21wbGV0ZWQhJ31cbiAgICAgICAgICAgIDwvaDI+XG4gICAgICAgICAgICA8cCBjbGFzcz1cIm1vZGFsLXN1YlwiPlxuICAgICAgICAgICAgICAke1xuICAgICAgICAgICAgICAgIGhpdEdvYWxcbiAgICAgICAgICAgICAgICAgID8gYFlvdSBuYXZpZ2F0ZWQgYWxsIDYgbW9udGhzIHdpdGggemVybyBvdmVyZHJhZnRzIGFuZCBjcnVzaGVkIHlvdXIgJHtmbXQoc25hcC5zYXZpbmdzR29hbCl9IHNhdmluZ3MgZ29hbCEgWW91ciBzbWlsaW5nIHNhdmluZ3MgcGlnZ3kgdW5sb2NrZWQgdGhlIEZpbmFuY2lhbCBGcmVlZG9tIFRyb3BoeS5gXG4gICAgICAgICAgICAgICAgICA6IGBZb3UgZmluaXNoZWQgYWxsIDYgbW9udGhzIHdpdGhvdXQgb3ZlcmRyYWZ0aW5nLCByZWFjaGluZyAke2ZtdChzbmFwLnNhdmluZ3MpfSBvZiB5b3VyICR7Zm10KHNuYXAuc2F2aW5nc0dvYWwpfSBnb2FsLiBPcHRpbWl6ZSBSZW50IG9yIENvbW11dGUgZWFybHkgdG8gdW5sb2NrIHRoZSBnb2xkZW4gdHJvcGh5IWBcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgPC9wPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm1vZGFsLXN0YXRzXCI+XG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1zdGF0XCI+XG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJtb2RhbC1zdGF0LWxhYmVsXCI+RmluYWwgU2F2aW5nczwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cIm1vZGFsLXN0YXQtdmFsIG1vbm9cIiBzdHlsZT1cImNvbG9yOiMwNDc4NTdcIj4ke2ZtdChzbmFwLnNhdmluZ3MpfTwvc3Bhbj5cbiAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1zdGF0XCI+XG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJtb2RhbC1zdGF0LWxhYmVsXCI+T3ZlcmRyYWZ0czwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cIm1vZGFsLXN0YXQtdmFsIG1vbm9cIj4wPC9zcGFuPlxuICAgICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm1vZGFsLXN0YXRcIj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cIm1vZGFsLXN0YXQtbGFiZWxcIj5CYWRnZXM8L3NwYW4+XG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJtb2RhbC1zdGF0LXZhbCBtb25vXCI+JHtzbmFwLnVubG9ja2VkTWlsZXN0b25lcy5sZW5ndGh9IC8gMzwvc3Bhbj5cbiAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnRuLXByaW1hcnlcIiBpZD1cImJ0bi1wbGF5LWFnYWluXCI+UGxheSBBZ2FpbjwvYnV0dG9uPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgIGA7XG4gICAgfVxuXG4gICAgaWYgKHNuYXAucGhhc2UgPT09ICdvdmVyZHJhZnQnKSB7XG4gICAgICByZXR1cm4gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtYmFja2Ryb3BcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtY2FyZCBsb3NzXCI+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInRhZyByZWRcIj5PVkVSRFJBRlQgQUxFUlQgXHUyMDIyIE1PTlRIICR7c25hcC5tb250aH08L3NwYW4+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtaGVyby1yb3dcIj5cbiAgICAgICAgICAgICAgPGltZyBjbGFzcz1cIm1vZGFsLWhlcm8taW1nXCIgc3JjPVwiYXNzZXRzL3Nwcml0ZXMvcGlnZ3lfd29ycmllZC5wbmdcIiBhbHQ9XCJXb3JyaWVkIFBpZ2d5XCIgLz5cbiAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPGgyIGNsYXNzPVwibW9kYWwtdGl0bGUgZGlzcGxheS1mb250XCI+QWNjb3VudCBPdmVyZHJhd248L2gyPlxuICAgICAgICAgICAgPHAgY2xhc3M9XCJtb2RhbC1zdWJcIj5cbiAgICAgICAgICAgICAgPHN0cm9uZz4ke3NuYXAub3ZlcmRyYWZ0Q2F1c2V9PC9zdHJvbmc+IGV4Y2VlZGVkIHlvdXIgYXZhaWxhYmxlIENoZWNraW5nIGFuZCBFbWVyZ2VuY3kgQnVmZmVyIGJ5XG4gICAgICAgICAgICAgIDxzdHJvbmcgY2xhc3M9XCJtb25vXCI+JHtmbXQoc25hcC5vdmVyZHJhZnRTaG9ydGZhbGwpfTwvc3Ryb25nPi5cbiAgICAgICAgICAgICAgVGlwOiBCdWlsZCB5b3VyIEVtZXJnZW5jeSBCdWZmZXIgaW4gTW9udGggMSBhbmQgdHJpbSBmaXhlZCBjb21taXRtZW50cyB0byBhYnNvcmIgc3VycHJpc2UgYmlsbHMhXG4gICAgICAgICAgICA8L3A+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtc3RhdHNcIj5cbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cIm1vZGFsLXN0YXRcIj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cIm1vZGFsLXN0YXQtbGFiZWxcIj5SZWFjaGVkPC9zcGFuPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwibW9kYWwtc3RhdC12YWwgbW9ub1wiPk1vbnRoICR7c25hcC5tb250aH08L3NwYW4+XG4gICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtc3RhdFwiPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwibW9kYWwtc3RhdC1sYWJlbFwiPlNob3J0ZmFsbDwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cIm1vZGFsLXN0YXQtdmFsIG1vbm9cIiBzdHlsZT1cImNvbG9yOiNkYzI2MjZcIj4tJHtmbXQoc25hcC5vdmVyZHJhZnRTaG9ydGZhbGwpfTwvc3Bhbj5cbiAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJtb2RhbC1zdGF0XCI+XG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJtb2RhbC1zdGF0LWxhYmVsXCI+R29hbDwvc3Bhbj5cbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzcz1cIm1vZGFsLXN0YXQtdmFsIG1vbm9cIj4ke2ZtdChzbmFwLnNhdmluZ3NHb2FsKX08L3NwYW4+XG4gICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ0bi1kYW5nZXJcIiBpZD1cImJ0bi1wbGF5LWFnYWluXCI+VHJ5IEFnYWluPC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgYDtcbiAgICB9XG5cbiAgICByZXR1cm4gJyc7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckZ1bGwoc25hcDogR2FtZVN0YXRlU25hcHNob3QpOiB2b2lkIHtcbiAgICB0aGlzLmxhc3RQaGFzZSA9IHNuYXAucGhhc2U7XG4gICAgdGhpcy5sYXN0TW9udGggPSBzbmFwLm1vbnRoO1xuXG4gICAgaWYgKHNuYXAucGhhc2UgPT09ICd0aXRsZScpIHtcbiAgICAgIHRoaXMucm9vdC5pbm5lckhUTUwgPSB0aGlzLnJlbmRlclRpdGxlT3ZlcmxheSgpO1xuICAgICAgdGhpcy53aXJlSW50ZXJhY3RpdmVFdmVudHMoc25hcCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgZW5kTW9kYWwgPSB0aGlzLnJlbmRlckVuZE1vZGFsKHNuYXApO1xuXG4gICAgdGhpcy5yb290LmlubmVySFRNTCA9IGBcbiAgICAgICR7dGhpcy5yZW5kZXJUb3BCYXIoc25hcCl9XG4gICAgICA8bWFpbiBjbGFzcz1cImNvbnNvbGUtZ3JpZFwiPlxuICAgICAgICAke3RoaXMucmVuZGVyTGVmdENvbHVtbihzbmFwKX1cbiAgICAgICAgJHt0aGlzLnJlbmRlckNlbnRlckNvbHVtbihzbmFwKX1cbiAgICAgICAgJHt0aGlzLnJlbmRlclJpZ2h0Q29sdW1uKHNuYXApfVxuICAgICAgPC9tYWluPlxuICAgICAgJHtlbmRNb2RhbH1cbiAgICBgO1xuXG4gICAgdGhpcy53aXJlSW50ZXJhY3RpdmVFdmVudHMoc25hcCk7XG5cbiAgICBjb25zdCBsZWRnZXJFbCA9IHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKCcjbGVkZ2VyLWxpc3QnKTtcbiAgICBpZiAobGVkZ2VyRWwpIHtcbiAgICAgIGxlZGdlckVsLnNjcm9sbFRvcCA9IGxlZGdlckVsLnNjcm9sbEhlaWdodDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHBhdGNoQWxsb2NhdGVVSShzbmFwOiBHYW1lU3RhdGVTbmFwc2hvdCk6IHZvaWQge1xuICAgIGNvbnN0IHJlbSA9IHNuYXAucmVtYWluaW5nVG9BbGxvY2F0ZTtcbiAgICBjb25zdCBiYXIgPSB0aGlzLnJvb3QucXVlcnlTZWxlY3RvcignW2RhdGEtYmluZD1cInplcm8tYmFyXCJdJyk7XG4gICAgaWYgKGJhcikge1xuICAgICAgYmFyLmNsYXNzTmFtZSA9IGB6ZXJvLWJhciAke3JlbSA9PT0gMCA/ICdiYWxhbmNlZCcgOiByZW0gPiAwID8gJ3VuYWxsb2NhdGVkJyA6ICdvdmVyJ31gO1xuICAgIH1cbiAgICBjb25zdCB6ZXJvTWFpbiA9IHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKCdbZGF0YS1iaW5kPVwiemVyby1tYWluXCJdJyk7XG4gICAgaWYgKHplcm9NYWluKSB7XG4gICAgICB6ZXJvTWFpbi50ZXh0Q29udGVudCA9XG4gICAgICAgIHJlbSA9PT0gMFxuICAgICAgICAgID8gJ1JlbWFpbmluZzogJDAgXHUyMDE0IEJhbGFuY2VkISdcbiAgICAgICAgICA6IHJlbSA+IDBcbiAgICAgICAgICAgID8gYFJlbWFpbmluZyB0byBBbGxvY2F0ZTogJHtmbXQocmVtKX1gXG4gICAgICAgICAgICA6IGBPdmVyLUFsbG9jYXRlZCBieSAke2ZtdCgtcmVtKX1gO1xuICAgIH1cbiAgICBjb25zdCB6ZXJvSGludCA9IHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKCdbZGF0YS1iaW5kPVwiemVyby1oaW50XCJdJyk7XG4gICAgaWYgKHplcm9IaW50KSB7XG4gICAgICB6ZXJvSGludC50ZXh0Q29udGVudCA9XG4gICAgICAgIHJlbSA9PT0gMFxuICAgICAgICAgID8gJ0V2ZXJ5IGRvbGxhciBvZiB5b3VyICQzLDAwMCBuZXQgcGF5IGhhcyBhIGpvYi4nXG4gICAgICAgICAgOiByZW0gPiAwXG4gICAgICAgICAgICA/ICdBc3NpZ24gZXZlcnkgbGVmdG92ZXIgZG9sbGFyIGJlZm9yZSBydW5uaW5nIHRoZSBtb250aC4nXG4gICAgICAgICAgICA6ICdMb3dlciBhIHNsaWRlciBvciB0YXAgQXV0by1CYWxhbmNlIHRvIGZpdCB5b3VyICQzLDAwMCBuZXQgcGF5Lic7XG4gICAgfVxuXG4gICAgY29uc3QgYmFsQnRuID0gdGhpcy5yb290LnF1ZXJ5U2VsZWN0b3IoJyNidG4tYmFsYW5jZS1zYXZpbmdzJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQgfCBudWxsO1xuICAgIGlmIChiYWxCdG4pIHtcbiAgICAgIGJhbEJ0bi5kaXNhYmxlZCA9IHJlbSA9PT0gMDtcbiAgICAgIGJhbEJ0bi50ZXh0Q29udGVudCA9IHJlbSA+PSAwID8gJ1B1dCBSZXN0IGluIFNhdmluZ3MnIDogJ0F1dG8tVHJpbSc7XG4gICAgfVxuXG4gICAgY29uc3QgcnVuQnRuID0gdGhpcy5yb290LnF1ZXJ5U2VsZWN0b3IoJyNidG4tcnVuLW1vbnRoJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQgfCBudWxsO1xuICAgIGlmIChydW5CdG4pIHtcbiAgICAgIHJ1bkJ0bi5kaXNhYmxlZCA9IHJlbSAhPT0gMDtcbiAgICB9XG5cbiAgICBjb25zdCBrZXlzOiAoa2V5b2YgQWxsb2NhdGlvbilbXSA9IFsnbmVlZHMnLCAnd2FudHMnLCAnc2F2aW5ncyddO1xuICAgIGZvciAoY29uc3QgayBvZiBrZXlzKSB7XG4gICAgICBjb25zdCB2YWwgPSBzbmFwLmFsbG9jYXRpb25ba107XG4gICAgICBjb25zdCBkb2xsYXJFbCA9IHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKGBbZGF0YS1kb2xsYXI9XCIke2t9XCJdYCk7XG4gICAgICBpZiAoZG9sbGFyRWwpIGRvbGxhckVsLnRleHRDb250ZW50ID0gZm10KHZhbCk7XG4gICAgICBjb25zdCBwY3RFbCA9IHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKGBbZGF0YS1wY3Q9XCIke2t9XCJdYCk7XG4gICAgICBpZiAocGN0RWwpIHBjdEVsLnRleHRDb250ZW50ID0gYCR7cGN0KHZhbCl9JWA7XG5cbiAgICAgIGNvbnN0IHNsaWRlciA9IHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKGBbZGF0YS1zbGlkZXI9XCIke2t9XCJdYCkgYXMgSFRNTElucHV0RWxlbWVudCB8IG51bGw7XG4gICAgICBpZiAoc2xpZGVyKSB7XG4gICAgICAgIHNsaWRlci5taW4gPSAnMCc7XG4gICAgICAgIGlmIChOdW1iZXIoc2xpZGVyLnZhbHVlKSAhPT0gdmFsKSB7XG4gICAgICAgICAgc2xpZGVyLnZhbHVlID0gU3RyaW5nKHZhbCk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgY29uc3QgZmxvb3JFbCA9IHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKGBbZGF0YS1mbG9vcj1cIiR7a31cIl1gKSBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgICBpZiAoZmxvb3JFbCkge1xuICAgICAgICBjb25zdCBtaW5WYWwgPSBrID09PSAnbmVlZHMnID8gc25hcC5taW5OZWVkc1RvdGFsIDogayA9PT0gJ3dhbnRzJyA/IHNuYXAuZml4ZWRXYW50cyA6IDA7XG4gICAgICAgIGZsb29yRWwuc3R5bGUud2lkdGggPSBgJHtNYXRoLnJvdW5kKChtaW5WYWwgLyBQQVlDSEVDSy5uZXRQYXkpICogMTAwKX0lYDtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCB2YXJHcm9jZXJpZXMgPSBNYXRoLm1heCgwLCBzbmFwLmFsbG9jYXRpb24ubmVlZHMgLSBzbmFwLmZpeGVkTmVlZHMpO1xuICAgIGNvbnN0IHZhcldhbnRzID0gTWF0aC5tYXgoMCwgc25hcC5hbGxvY2F0aW9uLndhbnRzIC0gc25hcC5maXhlZFdhbnRzKTtcblxuICAgIGNvbnN0IHNldFN1YiA9IChzZWw6IHN0cmluZywgdGV4dDogc3RyaW5nKSA9PiB7XG4gICAgICBjb25zdCBlbCA9IHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKHNlbCk7XG4gICAgICBpZiAoZWwpIGVsLnRleHRDb250ZW50ID0gdGV4dDtcbiAgICB9O1xuICAgIHNldFN1YignW2RhdGEtc3ViLWxlZnQ9XCJuZWVkc1wiXScsIGBGaXhlZCAke2ZtdChzbmFwLmZpeGVkTmVlZHMpfSArIEdyb2NlcmllcyAke2ZtdCh2YXJHcm9jZXJpZXMpfWApO1xuICAgIHNldFN1YignW2RhdGEtc3ViLXJpZ2h0PVwibmVlZHNcIl0nLCBgTWluICR7Zm10KHNuYXAubWluTmVlZHNUb3RhbCl9YCk7XG4gICAgc2V0U3ViKCdbZGF0YS1zdWItbGVmdD1cIndhbnRzXCJdJywgYFN1YnNjcmlwdGlvbnMgJHtmbXQoc25hcC5maXhlZFdhbnRzKX0gKyBGdW4gJHtmbXQodmFyV2FudHMpfWApO1xuICAgIHNldFN1YignW2RhdGEtc3ViLXJpZ2h0PVwid2FudHNcIl0nLCBgTWluICR7Zm10KHNuYXAuZml4ZWRXYW50cyl9YCk7XG4gICAgc2V0U3ViKCdbZGF0YS1zdWItbGVmdD1cInNhdmluZ3NcIl0nLCBgUHJvamVjdGVkIEJ1ZmZlcjogJHtmbXQoc25hcC5zYXZpbmdzICsgc25hcC5hbGxvY2F0aW9uLnNhdmluZ3MpfWApO1xuXG4gICAgLy8gVXBkYXRlIGNvbW1pdG1lbnQgYWN0aXZlIGNsYXNzZXNcbiAgICB0aGlzLnJvb3QucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLWNvbW1pdC1rZXldJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBjb25zdCBrZXkgPSBidG4uZGF0YXNldC5jb21taXRLZXkgYXMga2V5b2YgQ29tbWl0bWVudHNTdGF0ZTtcbiAgICAgIGNvbnN0IGlkID0gYnRuLmRhdGFzZXQuY29tbWl0SWQ7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnc2VsZWN0ZWQnLCBzbmFwLmNvbW1pdG1lbnRzW2tleV0gPT09IGlkKTtcbiAgICB9KTtcblxuICAgIC8vIFVwZGF0ZSBwaWdneSBleHByZXNzaW9uIGxpdmVcbiAgICBjb25zdCBtb29kID0gdGhpcy5nZXRQaWdneU1vb2Qoc25hcCk7XG4gICAgY29uc3QgcGlnZ3lJbWcgPSB0aGlzLnJvb3QucXVlcnlTZWxlY3RvcignW2RhdGEtYmluZD1cInBpZ2d5LWltZ1wiXScpIGFzIEhUTUxJbWFnZUVsZW1lbnQgfCBudWxsO1xuICAgIGlmIChwaWdneUltZyAmJiAhcGlnZ3lJbWcuc3JjLmVuZHNXaXRoKG1vb2QuaW1nKSkge1xuICAgICAgcGlnZ3lJbWcuc3JjID0gbW9vZC5pbWc7XG4gICAgfVxuICAgIGNvbnN0IHBpZ2d5QnViYmxlID0gdGhpcy5yb290LnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLWJpbmQ9XCJwaWdneS1idWJibGVcIl0nKTtcbiAgICBpZiAocGlnZ3lCdWJibGUpIHtcbiAgICAgIHBpZ2d5QnViYmxlLnRleHRDb250ZW50ID0gbW9vZC5idWJibGU7XG4gICAgICBwaWdneUJ1YmJsZS5jbGFzc05hbWUgPSBgcGlnZ3ktYnViYmxlICR7bW9vZC53YXJuID8gJ3dhcm4nIDogJyd9YDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZU11dGVCdXR0b24oKTogdm9pZCB7XG4gICAgY29uc3QgYnRuID0gdGhpcy5yb290LnF1ZXJ5U2VsZWN0b3IoJyNidG4tbXV0ZScpO1xuICAgIGlmIChidG4pIHtcbiAgICAgIGJ0bi50ZXh0Q29udGVudCA9IGlzTXV0ZWQoKSA/ICdcdUQ4M0RcdUREMDcnIDogJ1x1RDgzRFx1REQwQSc7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB3aXJlSW50ZXJhY3RpdmVFdmVudHMoc25hcDogR2FtZVN0YXRlU25hcHNob3QpOiB2b2lkIHtcbiAgICBjb25zdCBtdXRlQnRuID0gdGhpcy5yb290LnF1ZXJ5U2VsZWN0b3IoJyNidG4tbXV0ZScpO1xuICAgIG11dGVCdG4/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdG9nZ2xlTXV0ZSgpO1xuICAgICAgdGhpcy51cGRhdGVNdXRlQnV0dG9uKCk7XG4gICAgfSk7XG5cbiAgICBjb25zdCBzdGFydEJ0biA9IHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yKCcjYnRuLXN0YXJ0LWdhbWUnKTtcbiAgICBzdGFydEJ0bj8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmhhbmRsZVN0YXJ0KCkpO1xuXG4gICAgY29uc3QgcGxheUFnYWluQnRuID0gdGhpcy5yb290LnF1ZXJ5U2VsZWN0b3IoJyNidG4tcGxheS1hZ2FpbicpO1xuICAgIHBsYXlBZ2FpbkJ0bj8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmhhbmRsZVJlc3RhcnQoKSk7XG5cbiAgICBjb25zdCBuZXh0TW9udGhCdG4gPSB0aGlzLnJvb3QucXVlcnlTZWxlY3RvcignI2J0bi1uZXh0LW1vbnRoJyk7XG4gICAgbmV4dE1vbnRoQnRuPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuaGFuZGxlTmV4dE1vbnRoKCkpO1xuXG4gICAgaWYgKHNuYXAucGhhc2UgPT09ICdhbGxvY2F0ZScpIHtcbiAgICAgIHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxJbnB1dEVsZW1lbnQ+KCdbZGF0YS1zbGlkZXJdJykuZm9yRWFjaCgoaW5wdXQpID0+IHtcbiAgICAgICAgY29uc3Qga2V5ID0gaW5wdXQuZGF0YXNldC5zbGlkZXIgYXMga2V5b2YgQWxsb2NhdGlvbjtcbiAgICAgICAgaW5wdXQuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICAgICAgdW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgICAgICB0aGlzLmVuZ2luZS5zZXRCdWNrZXQoa2V5LCBOdW1iZXIoaW5wdXQudmFsdWUpKTtcbiAgICAgICAgICBjb25zdCBjbGFtcGVkID0gdGhpcy5lbmdpbmUuZ2V0U25hcHNob3QoKS5hbGxvY2F0aW9uW2tleV07XG4gICAgICAgICAgaWYgKE51bWJlcihpbnB1dC52YWx1ZSkgIT09IGNsYW1wZWQpIHtcbiAgICAgICAgICAgIGlucHV0LnZhbHVlID0gU3RyaW5nKGNsYW1wZWQpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSk7XG4gICAgICB9KTtcblxuICAgICAgdGhpcy5yb290LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdbZGF0YS1jb21taXQta2V5XScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgICAgdW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgICAgICBwbGF5Q2xpY2soKTtcbiAgICAgICAgICBjb25zdCBrZXkgPSBidG4uZGF0YXNldC5jb21taXRLZXkgYXMga2V5b2YgQ29tbWl0bWVudHNTdGF0ZTtcbiAgICAgICAgICBjb25zdCBpZCA9IGJ0bi5kYXRhc2V0LmNvbW1pdElkIGFzIHN0cmluZztcbiAgICAgICAgICB0aGlzLmVuZ2luZS5zZXRDb21taXRtZW50KGtleSwgaWQpO1xuICAgICAgICB9KTtcbiAgICAgIH0pO1xuXG4gICAgICB0aGlzLnJvb3QucXVlcnlTZWxlY3RvcignI2J0bi1zbmFwLTUwMzAyMCcpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgICAgcGxheUNsaWNrKCk7XG4gICAgICAgIHRoaXMuZW5naW5lLnNuYXA1MDMwMjAoKTtcbiAgICAgIH0pO1xuXG4gICAgICB0aGlzLnJvb3QucXVlcnlTZWxlY3RvcignI2J0bi1iYWxhbmNlLXNhdmluZ3MnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgIHBsYXlDbGljaygpO1xuICAgICAgICB0aGlzLmVuZ2luZS5iYWxhbmNlSW50b1NhdmluZ3MoKTtcbiAgICAgIH0pO1xuXG4gICAgICB0aGlzLnJvb3QucXVlcnlTZWxlY3RvcignI2J0bi1ydW4tbW9udGgnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgIHBsYXlDbGljaygpO1xuICAgICAgICB0aGlzLmVuZ2luZS5ydW5Nb250aCgpO1xuICAgICAgfSk7XG4gICAgfVxuXG4gICAgaWYgKHNuYXAucGhhc2UgPT09ICdzdXJwcmlzZScpIHtcbiAgICAgIHRoaXMucm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtcmVzb2x2ZV0nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICAgIHVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgICAgcGxheUNsaWNrKCk7XG4gICAgICAgICAgY29uc3QgbWV0aG9kID0gYnRuLmRhdGFzZXQucmVzb2x2ZSBhcyBTdXJwcmlzZVJlc29sdXRpb247XG4gICAgICAgICAgdGhpcy5lbmdpbmUucmVzb2x2ZVN1cnByaXNlKG1ldGhvZCk7XG4gICAgICAgIH0pO1xuICAgICAgfSk7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3QoKTogUHJvbWlzZTx2b2lkPiB7XG4gIHRyeSB7XG4gICAgYXdhaXQgZG9jdW1lbnQuZm9udHMucmVhZHk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIENvbnRpbnVlIGV2ZW4gaWYgZm9udCByZWFkaW5lc3MgY2hlY2sgaXNuJ3Qgc3VwcG9ydGVkXG4gIH1cbiAgY29uc3Qgcm9vdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhcHAnKTtcbiAgY29uc3QgY2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Z4LWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50IHwgbnVsbDtcbiAgaWYgKHJvb3QgJiYgY2FudmFzKSB7XG4gICAgbmV3IFBheWNoZWNrQmFsYW5jZUFwcChyb290LCBjYW52YXMpO1xuICB9XG59XG5cbnZvaWQgYm9vdCgpO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFFQSxVQUFJLE1BQU0sT0FBTyxVQUFVO0FBQTNCLFVBQ0ksU0FBUztBQVNiLGVBQVMsU0FBUztBQUFBLE1BQUM7QUFTbkIsVUFBSSxPQUFPLFFBQVE7QUFDakIsZUFBTyxZQUFZLHVCQUFPLE9BQU8sSUFBSTtBQU1yQyxZQUFJLENBQUMsSUFBSSxPQUFPLEVBQUUsVUFBVyxVQUFTO0FBQUEsTUFDeEM7QUFXQSxlQUFTLEdBQUcsSUFBSSxTQUFTLE1BQU07QUFDN0IsYUFBSyxLQUFLO0FBQ1YsYUFBSyxVQUFVO0FBQ2YsYUFBSyxPQUFPLFFBQVE7QUFBQSxNQUN0QjtBQWFBLGVBQVMsWUFBWSxTQUFTLE9BQU8sSUFBSSxTQUFTLE1BQU07QUFDdEQsWUFBSSxPQUFPLE9BQU8sWUFBWTtBQUM1QixnQkFBTSxJQUFJLFVBQVUsaUNBQWlDO0FBQUEsUUFDdkQ7QUFFQSxZQUFJLFdBQVcsSUFBSSxHQUFHLElBQUksV0FBVyxTQUFTLElBQUksR0FDOUMsTUFBTSxTQUFTLFNBQVMsUUFBUTtBQUVwQyxZQUFJLENBQUMsUUFBUSxRQUFRLEdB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QUM3QixhQUFLLEtBQUssaUJBQW9DLGdCQUFnQixFQUFFLFFBQVEsQ0FBQyxRQUFRO0FBQy9FLGNBQUksaUJBQWlCLFNBQVMsTUFBTTtBQUNsQyw4QkFBa0I7QUFDbEIsc0JBQVU7QUFDVixrQkFBTSxTQUFTLElBQUksUUFBUTtBQUMzQixpQkFBSyxPQUFPLGdCQUFnQixNQUFNO0FBQUEsVUFDcEMsQ0FBQztBQUFBLFFBQ0gsQ0FBQztBQUFBLE1BQ0g7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUVBLGlCQUFlLE9BQXNCO0FBQ25DLFFBQUk7QUFDRixZQUFNLFNBQVMsTUFBTTtBQUFBLElBQ3ZCLFFBQVE7QUFBQSxJQUVSO0FBQ0EsVUFBTSxPQUFPLFNBQVMsZUFBZSxLQUFLO0FBQzFDLFVBQU0sU0FBUyxTQUFTLGVBQWUsV0FBVztBQUNsRCxRQUFJLFFBQVEsUUFBUTtBQUNsQixVQUFJLG1CQUFtQixNQUFNLE1BQU07QUFBQSxJQUNyQztBQUFBLEVBQ0Y7QUFFQSxPQUFLLEtBQUs7IiwKICAibmFtZXMiOiBbIkV2ZW50RW1pdHRlciIsICJsb2FkZWQiLCAiRXZlbnRFbWl0dGVyIiwgInVubG9ja2VkIl0KfQo=
