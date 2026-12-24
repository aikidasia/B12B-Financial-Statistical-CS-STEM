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

  // ../tmp/pf-build-phaser-shim-NkrdFQ/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-NkrdFQ/phaser-global-shim.cjs"(exports, module) {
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

  // ../home/sandbox/node_modules/eventemitter3/index.mjs
  var import_index = __toESM(require_eventemitter3(), 1);
  var eventemitter3_default = import_index.default;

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

  // src/scenes/BenchScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // src/tracks.ts
  function repeatingSlickZones(minX, maxX, period, offset, length) {
    const zones = [];
    const firstIdx = Math.floor((minX - offset - length) / period);
    const lastIdx = Math.ceil((maxX - offset) / period);
    for (let i = firstIdx; i <= lastIdx; i++) {
      const startX = i * period + offset;
      const endX = startX + length;
      if (endX >= minX && startX <= maxX && startX >= 220) {
        zones.push({ startX, endX });
      }
    }
    return zones;
  }
  var TRACKS = [
    {
      id: 0,
      code: "TRK-01",
      name: "Step Response",
      subtitle: "Proportional & Derivative Damping",
      hint: "High P without D causes wild overshoot. Dial P & raise D to brake smoothly.",
      forwardSpeed: 230,
      tolerancePx: 11,
      requiredLockSec: 3.4,
      initialGains: { p: 8.2, i: 0, d: 0.2 },
      targetYAt: (x) => {
        if (x < 160) return 0;
        const cycle = Math.floor((x - 160) / 760);
        return cycle % 2 === 0 ? -52 : 52;
      },
      disturbanceAt: () => 0,
      frictionAt: () => 1,
      getSlickZones: () => [],
      hasWind: false,
      hasSlick: false
    },
    {
      id: 1,
      code: "TRK-02",
      name: "Steady Drift",
      subtitle: "Integral Bias Elimination",
      hint: "Constant crosswind pushes the robot off-line. Raise I to zero out steady drift.",
      forwardSpeed: 235,
      tolerancePx: 10,
      requiredLockSec: 3.5,
      initialGains: { p: 4, i: 0, d: 2.3 },
      targetYAt: (x) => {
        if (x < 240) return 0;
        const cycle = Math.floor((x - 240) / 980);
        return cycle % 2 === 0 ? -26 : 26;
      },
      disturbanceAt: (x) => x > 100 ? 1350 : 0,
      frictionAt: () => 1,
      getSlickZones: () => [],
      hasWind: true,
      hasSlick: false
    },
    {
      id: 2,
      code: "TRK-03",
      name: "Low-Friction Drop",
      subtitle: "Traction Loss & Anti-Slip Damping",
      hint: "Slick zones slash wheel grip! Moderate P and boost D so the chassis does not slide.",
      forwardSpeed: 245,
      tolerancePx: 11,
      requiredLockSec: 3.6,
      initialGains: { p: 8.6, i: 0.5, d: 0.4 },
      targetYAt: (x) => {
        if (x < 180) return 0;
        const cycle = Math.floor((x - 180) / 820);
        return cycle % 2 === 0 ? -44 : 44;
      },
      disturbanceAt: () => 0,
      frictionAt: (x) => {
        if (x < 220) return 1;
        const mod = ((x - 320) % 620 + 620) % 620;
        return mod < 250 ? 0.3 : 1;
      },
      getSlickZones: (minX, maxX) => repeatingSlickZones(minX, maxX, 620, 320, 250),
      hasWind: false,
      hasSlick: true
    },
    {
      id: 3,
      code: "TRK-04",
      name: "Precision Slalom",
      subtitle: "Full PID + Fine Calibration",
      hint: "Tight tolerance with wind & slick patches. Engage FINE 0.1\xD7 to lock in P, I & D.",
      forwardSpeed: 250,
      tolerancePx: 8.5,
      requiredLockSec: 3.8,
      initialGains: { p: 2.1, i: 0, d: 0.4 },
      targetYAt: (x) => {
        if (x < 160) return 0;
        const s = Math.sin((x - 160) * 52e-4) * 48;
        const step = Math.floor((x - 160) / 1100) % 2 === 0 ? -12 : 12;
        return s + step;
      },
      disturbanceAt: (x) => x > 120 ? 920 : 0,
      frictionAt: (x) => {
        if (x < 260) return 1;
        const mod = ((x - 420) % 780 + 780) % 780;
        return mod < 200 ? 0.38 : 1;
      },
      getSlickZones: (minX, maxX) => repeatingSlickZones(minX, maxX, 780, 420, 200),
      hasWind: true,
      hasSlick: true
    }
  ];
  var GAIN_LIMITS = {
    p: { min: 0, max: 12, coarseStep: 0.1, fineStep: 0.01, fineHalfWindow: 0.6 },
    i: { min: 0, max: 8, coarseStep: 0.1, fineStep: 0.01, fineHalfWindow: 0.4 },
    d: { min: 0, max: 6, coarseStep: 0.1, fineStep: 0.01, fineHalfWindow: 0.3 }
  };

  // src/pid.ts
  var MAX_OSC_SAMPLES = 300;
  var MAX_PATH_POINTS = 260;
  var MAX_Y = 112;
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }
  var PidSimulation = class {
    track;
    gains;
    x = 0;
    y = 0;
    vy = 0;
    angle = 0;
    integral = 0;
    prevError = 0;
    prevTargetY = 0;
    effectiveControl = 0;
    oscEnergy = 0;
    peakOvershootPct = 0;
    lastStepSize = 52;
    lastStepSign = 1;
    maxOvershootPx = 0;
    lockSec = 0;
    stepGraceSec = 0;
    elapsedSec = 0;
    passed = false;
    uP = 0;
    uI = 0;
    uD = 0;
    uTotal = 0;
    status = "settling";
    oscSamples = [];
    pathPoints = [];
    sampleAccum = 0;
    pathAccum = 0;
    prevErrorSign = 0;
    constructor(track, gains) {
      this.track = track;
      this.gains = gains ? { ...gains } : { ...track.initialGains };
      this.reset();
    }
    setTrack(track, gains) {
      this.track = track;
      this.gains = gains ? { ...gains } : { ...track.initialGains };
      this.reset();
    }
    setGains(partial) {
      if (partial.p !== void 0 && Number.isFinite(partial.p)) {
        this.gains.p = clamp(partial.p, GAIN_LIMITS.p.min, GAIN_LIMITS.p.max);
      }
      if (partial.i !== void 0 && Number.isFinite(partial.i)) {
        this.gains.i = clamp(partial.i, GAIN_LIMITS.i.min, GAIN_LIMITS.i.max);
      }
      if (partial.d !== void 0 && Number.isFinite(partial.d)) {
        this.gains.d = clamp(partial.d, GAIN_LIMITS.d.min, GAIN_LIMITS.d.max);
      }
    }
    reset() {
      this.x = 0;
      this.y = this.track.targetYAt(0);
      this.vy = 0;
      this.angle = 0;
      this.integral = 0;
      this.prevError = 0;
      this.prevTargetY = this.y;
      this.effectiveControl = 0;
      this.oscEnergy = 0;
      this.peakOvershootPct = 0;
      this.lastStepSize = 52;
      this.lastStepSign = 1;
      this.maxOvershootPx = 0;
      this.lockSec = 0;
      this.stepGraceSec = 0;
      this.elapsedSec = 0;
      this.passed = false;
      this.uP = 0;
      this.uI = 0;
      this.uD = 0;
      this.uTotal = 0;
      this.status = "settling";
      this.oscSamples = [];
      this.pathPoints = [];
      this.sampleAccum = 0;
      this.pathAccum = 0;
      this.prevErrorSign = 0;
      this.pathPoints.push({
        x: this.x,
        y: this.y,
        targetY: this.y,
        status: "settled"
      });
    }
    step(dtRaw, canWin = true) {
      const dt = Math.min(Math.max(dtRaw, 0), 0.05);
      if (dt <= 0) return { justPassed: false, enteredSlick: false, oscAlert: false };
      const prevOnSlick = this.track.frictionAt(this.x) < 0.6;
      this.x += this.track.forwardSpeed * dt;
      this.elapsedSec += dt;
      const targetY = this.track.targetYAt(this.x);
      const targetDelta = targetY - this.prevTargetY;
      const rawTargetVy = targetDelta / dt;
      if (Math.abs(targetDelta) > 16) {
        this.lastStepSize = Math.max(24, Math.abs(targetDelta));
        this.lastStepSign = Math.sign(targetDelta);
        this.maxOvershootPx = 0;
        this.stepGraceSec = 0.68;
        this.prevErrorSign = Math.sign(targetY - this.y);
      }
      this.prevTargetY = targetY;
      const error = targetY - this.y;
      const friction = this.track.frictionAt(this.x);
      const onSlick = friction < 0.6;
      const enteredSlick = !prevOnSlick && onSlick;
      const disturbance = this.track.disturbanceAt(this.x);
      const kpScale = 22;
      const kiScale = 18;
      const kdScale = 6.8;
      this.integral = clamp(this.integral + error * dt, -140, 140);
      if (this.gains.i <= 1e-3) {
        this.integral *= Math.max(0, 1 - dt * 6);
      }
      const clampedTargetVy = clamp(rawTargetVy, -90, 90);
      const errorRate = clampedTargetVy * 0.25 - this.vy;
      this.uP = this.gains.p * kpScale * error;
      this.uI = this.gains.i * kiScale * this.integral;
      this.uD = this.gains.d * kdScale * errorRate;
      this.uTotal = clamp(this.uP + this.uI + this.uD, -3200, 3200);
      const gripResponseRate = onSlick ? 4.2 : 26;
      const tractionMult = onSlick ? 0.44 : 1;
      this.effectiveControl += (this.uTotal * tractionMult - this.effectiveControl) * Math.min(1, gripResponseRate * dt);
      let slipKick = 0;
      if (onSlick && Math.abs(this.uTotal) > 380) {
        slipKick = Math.sin(this.elapsedSec * 19) * (Math.abs(this.uTotal) - 380) * 0.32;
      }
      const naturalDrag = onSlick ? 0.14 : 0.72;
      const ay = this.effectiveControl + disturbance + slipKick - this.vy * naturalDrag;
      this.vy += ay * dt;
      this.vy = clamp(this.vy, -520, 520);
      this.y += this.vy * dt;
      if (this.y > MAX_Y) {
        this.y = MAX_Y;
        this.vy = -Math.abs(this.vy) * 0.45;
        this.oscEnergy = Math.min(1.5, this.oscEnergy + 0.35);
      } else if (this.y < -MAX_Y) {
        this.y = -MAX_Y;
        this.vy = Math.abs(this.vy) * 0.45;
        this.oscEnergy = Math.min(1.5, this.oscEnergy + 0.35);
      }
      const desiredAngle = clamp(Math.atan2(this.vy, this.track.forwardSpeed), -0.72, 0.72);
      this.angle += (desiredAngle - this.angle) * Math.min(1, 14 * dt);
      const errSign = Math.abs(error) > 4 ? Math.sign(error) : 0;
      let oscAlert = false;
      if (errSign !== 0 && this.prevErrorSign !== 0 && errSign !== this.prevErrorSign && this.stepGraceSec <= 0.15) {
        const crossingBoost = clamp(Math.abs(this.vy) / 140, 0.14, 0.65);
        this.oscEnergy = Math.min(1.5, this.oscEnergy + crossingBoost);
        if (this.oscEnergy > 0.75) {
          oscAlert = true;
        }
      }
      if (errSign !== 0) {
        this.prevErrorSign = errSign;
      }
      const oscDecay = Math.abs(error) <= this.track.tolerancePx && Math.abs(this.vy) < 40 ? 1.15 : 0.48;
      this.oscEnergy = Math.max(0, this.oscEnergy - dt * oscDecay);
      const overshootSigned = -error * this.lastStepSign;
      if (overshootSigned > this.maxOvershootPx && this.elapsedSec > 0.4) {
        this.maxOvershootPx = overshootSigned;
      }
      this.peakOvershootPct = clamp(this.maxOvershootPx / this.lastStepSize * 100, 0, 199);
      const absErr = Math.abs(error);
      const tol = this.track.tolerancePx;
      if (absErr > tol * 2.6 && this.stepGraceSec <= 0.1 || this.oscEnergy > 0.62 || onSlick && Math.abs(this.vy) > 135) {
        this.status = "oscillating";
      } else if (absErr <= tol && Math.abs(this.vy) < 62 && this.oscEnergy < 0.32) {
        this.status = "settled";
      } else {
        this.status = "settling";
      }
      if (this.stepGraceSec > 0) {
        this.stepGraceSec = Math.max(0, this.stepGraceSec - dt);
      }
      let justPassed = false;
      if (canWin && !this.passed && this.elapsedSec > 0.6) {
        if (this.status === "settled") {
          this.lockSec = Math.min(this.track.requiredLockSec, this.lockSec + dt);
        } else if (this.stepGraceSec <= 0) {
          const drainRate = this.status === "oscillating" ? 1.4 : 0.45;
          this.lockSec = Math.max(0, this.lockSec - dt * drainRate);
        }
        if (this.lockSec >= this.track.requiredLockSec) {
          this.passed = true;
          justPassed = true;
        }
      }
      this.sampleAccum += dt;
      if (this.sampleAccum >= 0.016) {
        this.sampleAccum = 0;
        this.oscSamples.push({
          t: this.elapsedSec,
          error,
          status: this.status,
          onSlick
        });
        if (this.oscSamples.length > MAX_OSC_SAMPLES) {
          this.oscSamples.shift();
        }
      }
      this.pathAccum += dt;
      if (this.pathAccum >= 0.016) {
        this.pathAccum = 0;
        this.pathPoints.push({
          x: this.x,
          y: this.y,
          targetY,
          status: this.status
        });
        if (this.pathPoints.length > MAX_PATH_POINTS) {
          this.pathPoints.shift();
        }
      }
      this.prevError = error;
      return { justPassed, enteredSlick, oscAlert };
    }
    getMetrics() {
      const targetY = this.track.targetYAt(this.x);
      const friction = this.track.frictionAt(this.x);
      return {
        x: this.x,
        y: this.y,
        vy: this.vy,
        angle: this.angle,
        targetY,
        error: targetY - this.y,
        uP: this.uP,
        uI: this.uI,
        uD: this.uD,
        uTotal: this.uTotal,
        friction,
        onSlick: friction < 0.6,
        disturbance: this.track.disturbanceAt(this.x),
        status: this.status,
        oscEnergy: this.oscEnergy,
        peakOvershootPct: this.peakOvershootPct,
        lockSec: this.lockSec,
        lockProgress: clamp(this.lockSec / this.track.requiredLockSec, 0, 1),
        elapsedSec: this.elapsedSec,
        passed: this.passed
      };
    }
    computeGrade() {
      if (this.peakOvershootPct < 14 && this.elapsedSec < 12) return "S";
      if (this.peakOvershootPct < 30 && this.elapsedSec < 22) return "A";
      return "B";
    }
  };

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
    loaded = false;
    bgmStarted = false;
    motorOsc = null;
    motorGain = null;
    motorFilter = null;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.62,
        muteStorageKey: "pid_bench_muted",
        defaultSfxMinGapMs: 32
      });
    }
    async preload() {
      if (this.loaded) return;
      this.loaded = true;
      try {
        await this.mgr.load({
          bgm: "assets/audio/lab_bgm.mp3",
          tick: "assets/audio/sfx_tick.wav",
          fine: "assets/audio/sfx_fine_toggle.wav",
          settled: "assets/audio/sfx_settled.wav",
          warn: "assets/audio/sfx_osc_warn.wav",
          reset: "assets/audio/sfx_reset.wav",
          slip: "assets/audio/sfx_slip.wav"
        });
      } catch {
      }
    }
    unlockAndStartBgm() {
      this.mgr.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
      }
      this.ensureMotorSynth();
    }
    ensureMotorSynth() {
      if (this.motorOsc || !this.mgr.context || !this.mgr.sfxGain) return;
      try {
        const ctx = this.mgr.context;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = 92;
        filter.type = "lowpass";
        filter.frequency.value = 260;
        gain.gain.value = 0;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.mgr.sfxGain);
        osc.start();
        this.motorOsc = osc;
        this.motorFilter = filter;
        this.motorGain = gain;
      } catch {
      }
    }
    updateMotorHum(absError, absVy, oscEnergy, active) {
      if (!this.motorOsc || !this.motorGain || !this.motorFilter || !this.mgr.context) return;
      const now = this.mgr.context.currentTime;
      if (!active || this.mgr.isMuted()) {
        this.motorGain.gain.setTargetAtTime(0, now, 0.08);
        return;
      }
      const load = Math.min(1, absVy / 220 + oscEnergy * 0.55);
      const freq = 82 + load * 115 + Math.min(40, absError * 0.4);
      const vol = 0.018 + load * 0.045;
      this.motorOsc.frequency.setTargetAtTime(freq, now, 0.05);
      this.motorFilter.frequency.setTargetAtTime(220 + load * 520, now, 0.06);
      this.motorGain.gain.setTargetAtTime(vol, now, 0.06);
    }
    playTick(pitch = 1) {
      this.mgr.playSfx("tick", { volume: 0.42, rate: pitch, jitter: 0.03, minGapMs: 36 });
    }
    playFineToggle(enabled) {
      this.mgr.playSfx("fine", { volume: 0.55, rate: enabled ? 1.15 : 0.88, minGapMs: 60 });
    }
    playSettled() {
      this.mgr.playSfx("settled", { volume: 0.72, minGapMs: 300 });
    }
    playOscWarn() {
      this.mgr.playSfx("warn", { volume: 0.32, minGapMs: 550 });
    }
    playReset() {
      this.mgr.playSfx("reset", { volume: 0.52, minGapMs: 120 });
    }
    playSlip() {
      this.mgr.playSfx("slip", { volume: 0.45, minGapMs: 420 });
    }
    toggleMute() {
      return this.mgr.toggleMute();
    }
    isMuted() {
      return this.mgr.isMuted();
    }
    dispose() {
      try {
        this.motorOsc?.stop();
        this.motorOsc?.disconnect();
        this.motorFilter?.disconnect();
        this.motorGain?.disconnect();
      } catch {
      }
      this.motorOsc = null;
      this.motorFilter = null;
      this.motorGain = null;
      this.mgr.dispose();
    }
  };

  // src/scenes/BenchScene.ts
  var COLOR_RED = 16722517;
  var COLOR_AMBER = 16756768;
  var COLOR_CYAN = 62880;
  var COLOR_LINE = 3729663;
  var COLOR_SLICK = 5100287;
  function statusColor(status) {
    if (status === "oscillating") return COLOR_RED;
    if (status === "settled") return COLOR_CYAN;
    return COLOR_AMBER;
  }
  var BenchScene = class extends import_phaser.default.Scene {
    sim;
    bus;
    audio;
    screen = "title";
    trackIndex = 0;
    paused = false;
    fineMode = false;
    totalScore = 0;
    floorTile;
    floorTintOverlay;
    trackGfx;
    fxGfx;
    scopeGfx;
    robotShadow;
    robotSprite;
    scopeTitleText;
    scopeStatusText;
    scopeErrText;
    scopeOvText;
    scopePidLabels = [];
    trackTagText;
    slickWarnText;
    trackRect = { x: 0, y: 54, w: 1280, h: 320 };
    scopeRect = { x: 16, y: 386, w: 1248, h: 175 };
    sideBySide = false;
    trackScaleY = 1;
    sparks = [];
    uiEmitAccum = 0;
    windPhase = 0;
    resizeHandler;
    constructor() {
      super({ key: "BenchScene" });
    }
    init(data) {
      if (data?.bus) this.bus = data.bus;
      if (data?.audio) this.audio = data.audio;
      if (typeof data?.trackIndex === "number") {
        this.trackIndex = clamp(Math.floor(data.trackIndex), 0, TRACKS.length - 1);
      }
      if (typeof data?.totalScore === "number") {
        this.totalScore = data.totalScore;
      }
      this.paused = false;
      this.sparks = [];
      this.uiEmitAccum = 0;
      this.windPhase = 0;
    }
    preload() {
      if (!this.textures.exists("lab_floor")) {
        this.load.image("lab_floor", "assets/backgrounds/lab_floor_tile.png");
      }
      if (!this.textures.exists("delivery_robot")) {
        this.load.image("delivery_robot", "assets/sprites/delivery_robot.png");
      }
    }
    create() {
      if (!this.bus) this.bus = new eventemitter3_default();
      if (!this.audio) this.audio = new LabAudio();
      this.sim = new PidSimulation(TRACKS[this.trackIndex]);
      this.floorTile = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, "lab_floor");
      this.floorTile.setOrigin(0, 0);
      this.floorTile.setTint(7243168);
      this.floorTile.setDepth(0);
      this.floorTintOverlay = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 396310, 0.52);
      this.floorTintOverlay.setOrigin(0, 0);
      this.floorTintOverlay.setDepth(1);
      this.trackGfx = this.add.graphics().setDepth(2);
      this.robotShadow = this.add.ellipse(0, 0, 74, 46, 0, 0.45).setDepth(3);
      this.robotSprite = this.add.image(0, 0, "delivery_robot").setOrigin(0.5, 0.5).setDepth(4);
      this.fxGfx = this.add.graphics().setDepth(5);
      this.scopeGfx = this.add.graphics().setDepth(10);
      const monoStyle = {
        fontFamily: '"Space Mono", monospace',
        fontSize: "12px",
        color: "#93c5fd"
      };
      this.trackTagText = this.add.text(0, 0, "", {
        fontFamily: '"Space Mono", monospace',
        fontSize: "11px",
        color: "#67e8f9",
        backgroundColor: "rgba(6, 13, 24, 0.72)",
        padding: { x: 6, y: 3 }
      }).setDepth(12);
      this.slickWarnText = this.add.text(0, 0, "LOW FRICTION", {
        fontFamily: '"Chakra Petch", sans-serif',
        fontSize: "12px",
        fontStyle: "bold",
        color: "#7dd3fc",
        backgroundColor: "rgba(8, 30, 54, 0.85)",
        padding: { x: 8, y: 3 }
      }).setOrigin(0.5, 0).setDepth(12).setVisible(false);
      this.scopeTitleText = this.add.text(0, 0, "LIVE ERROR OSCILLOSCOPE", {
        fontFamily: '"Chakra Petch", sans-serif',
        fontSize: "13px",
        fontStyle: "bold",
        color: "#cbd5e1"
      }).setDepth(12);
      this.scopeStatusText = this.add.text(0, 0, "OSCILLATING", {
        fontFamily: '"Space Mono", monospace',
        fontSize: "11px",
        fontStyle: "bold",
        color: "#ff2a55"
      }).setOrigin(1, 0).setDepth(12);
      this.scopeErrText = this.add.text(0, 0, "ERR: 0.0", monoStyle).setDepth(12);
      this.scopeOvText = this.add.text(0, 0, "OVS: 0%", monoStyle).setDepth(12);
      this.scopePidLabels = ["P", "I", "D"].map(
        (label, idx) => this.add.text(0, 0, label, {
          fontFamily: '"Space Mono", monospace',
          fontSize: "11px",
          fontStyle: "bold",
          color: idx === 0 ? "#22d3ee" : idx === 1 ? "#f59e0b" : "#a78bfa"
        }).setOrigin(0.5, 0).setDepth(12)
      );
      this.updateLayout(this.scale.width, this.scale.height);
      this.resizeHandler = (gameSize) => {
        this.updateLayout(gameSize.width, gameSize.height);
      };
      this.scale.on("resize", this.resizeHandler);
      this.events.once("shutdown", () => {
        if (this.resizeHandler) {
          this.scale.off("resize", this.resizeHandler);
          this.resizeHandler = void 0;
        }
        this.audio.updateMotorHum(0, 0, 0, false);
      });
      for (let i = 0; i < 65; i++) {
        this.sim.step(1 / 60, false);
      }
      this.bus.emit("scene:ready");
      this.emitMetrics();
    }
    updateLayout(w, h) {
      const safeW = Math.max(320, w);
      const safeH = Math.max(260, h);
      const isShortLandscape = safeH < 500 && safeW >= 580;
      this.sideBySide = isShortLandscape;
      const topBarH = isShortLandscape ? 42 : 54;
      const bottomBarH = isShortLandscape ? 104 : safeW < 640 ? 182 : 144;
      const pad = isShortLandscape ? 8 : 14;
      const availH = Math.max(120, safeH - topBarH - bottomBarH - pad * 2);
      if (isShortLandscape) {
        const gap = 10;
        const trackW = Math.floor((safeW - pad * 2 - gap) * 0.58);
        const scopeW = safeW - pad * 2 - gap - trackW;
        this.trackRect = { x: pad, y: topBarH + pad * 0.5, w: trackW, h: availH };
        this.scopeRect = { x: pad + trackW + gap, y: topBarH + pad * 0.5, w: scopeW, h: availH };
      } else {
        const gap = 10;
        const trackH = Math.floor(availH * 0.58);
        const scopeH = Math.max(100, availH - trackH - gap);
        this.trackRect = { x: pad, y: topBarH + pad * 0.5, w: safeW - pad * 2, h: trackH };
        this.scopeRect = { x: pad, y: this.trackRect.y + trackH + gap, w: safeW - pad * 2, h: scopeH };
      }
      this.trackScaleY = clamp((this.trackRect.h - 32) / 235, 0.45, 1.35);
      this.floorTile.setPosition(this.trackRect.x, this.trackRect.y);
      this.floorTile.setSize(this.trackRect.w, this.trackRect.h);
      this.floorTile.setTileScale(0.45, 0.45);
      this.floorTintOverlay.setPosition(this.trackRect.x, this.trackRect.y);
      this.floorTintOverlay.setSize(this.trackRect.w, this.trackRect.h);
      const robotScale = clamp(this.trackScaleY * 0.31, 0.17, 0.34);
      this.robotSprite.setScale(robotScale);
      this.robotShadow.setScale(robotScale * 2.75, robotScale * 2.55);
      this.trackTagText.setPosition(this.trackRect.x + 10, this.trackRect.y + 8);
      this.slickWarnText.setPosition(this.trackRect.x + this.trackRect.w * 0.5, this.trackRect.y + 8);
      const sr = this.scopeRect;
      this.scopeTitleText.setPosition(sr.x + 12, sr.y + 8);
      this.scopeTitleText.setFontSize(isShortLandscape ? "11px" : "13px");
      this.scopeStatusText.setPosition(sr.x + sr.w - 12, sr.y + 9);
      this.scopeErrText.setPosition(sr.x + 12, sr.y + sr.h - 20);
      this.scopeOvText.setPosition(sr.x + (isShortLandscape ? 118 : 140), sr.y + sr.h - 20);
      const meterAreaW = isShortLandscape ? 64 : 88;
      const meterStartX = sr.x + sr.w - meterAreaW + 8;
      const barSpacing = (meterAreaW - 16) / 3;
      this.scopePidLabels.forEach((lbl, idx) => {
        lbl.setPosition(meterStartX + idx * barSpacing + barSpacing * 0.5, sr.y + sr.h - 20);
      });
    }
    startGame() {
      this.audio.unlockAndStartBgm();
      this.screen = "playing";
      this.paused = false;
      this.selectTrack(this.trackIndex, false);
      this.bus.emit("screen:change", this.screen);
    }
    selectTrack(index, playSfx = true) {
      this.trackIndex = clamp(index, 0, TRACKS.length - 1);
      const cfg = TRACKS[this.trackIndex];
      this.sim.setTrack(cfg);
      this.sparks = [];
      if (this.screen === "cleared") {
        this.screen = "playing";
        this.bus.emit("screen:change", this.screen);
      }
      if (playSfx) this.audio.playReset();
      this.bus.emit("track:change", this.trackIndex, this.sim.gains);
      this.emitMetrics();
    }
    resetTrack(keepGains = true) {
      const prevGains = { ...this.sim.gains };
      this.sim.reset();
      if (keepGains) {
        this.sim.setGains(prevGains);
      } else {
        this.sim.setGains(TRACKS[this.trackIndex].initialGains);
      }
      this.sparks = [];
      if (this.screen === "cleared") {
        this.screen = "playing";
        this.bus.emit("screen:change", this.screen);
      }
      this.audio.playReset();
      this.bus.emit("gains:sync", { ...this.sim.gains });
      this.emitMetrics();
    }
    setGains(partial) {
      this.sim.setGains(partial);
      this.bus.emit("gains:sync", { ...this.sim.gains });
    }
    stepSimulation(dtSeconds) {
      const canWin = this.screen === "playing";
      const ev = this.sim.step(dtSeconds, canWin);
      if (this.screen === "playing") {
        if (ev.enteredSlick) {
          this.audio.playSlip();
        }
        if (ev.oscAlert) {
          this.audio.playOscWarn();
        }
        if (ev.justPassed) {
          const grade = this.sim.computeGrade();
          const pts = grade === "S" ? 1e3 : grade === "A" ? 750 : 500;
          this.totalScore += pts;
          this.screen = "cleared";
          this.audio.playSettled();
          this.bus.emit("track:cleared", {
            trackIndex: this.trackIndex,
            grade,
            scoreAwarded: pts,
            totalScore: this.totalScore,
            metrics: this.sim.getMetrics(),
            gains: { ...this.sim.gains }
          });
          this.bus.emit("screen:change", this.screen);
        }
      }
      this.windPhase += dtSeconds * 95;
      this.updateSparks(dtSeconds);
    }
    update(_time, delta) {
      const dt = Math.min(delta / 1e3, 0.05);
      if (!this.paused) {
        this.stepSimulation(dt);
      }
      const metrics = this.sim.getMetrics();
      this.audio.updateMotorHum(
        Math.abs(metrics.error),
        Math.abs(metrics.vy),
        metrics.oscEnergy,
        !this.paused && this.screen === "playing"
      );
      this.renderTrack(metrics);
      this.renderOscilloscope(metrics);
      this.uiEmitAccum += dt;
      if (this.uiEmitAccum >= 0.05) {
        this.uiEmitAccum = 0;
        this.emitMetrics();
      }
    }
    emitMetrics() {
      this.bus.emit("sim:metrics", this.sim.getMetrics(), this.trackIndex);
    }
    updateSparks(dt) {
      const m = this.sim.getMetrics();
      if (m.onSlick && Math.abs(m.vy) > 45 && this.sparks.length < 28) {
        const robotScreen = this.worldToTrackScreen(m.x, m.y);
        this.sparks.push({
          x: robotScreen.x - 14 + (Math.random() - 0.5) * 14,
          y: robotScreen.y + (Math.random() - 0.5) * 20,
          vx: -110 - Math.random() * 80,
          vy: -m.vy * 0.25 + (Math.random() - 0.5) * 50,
          life: 0.32,
          maxLife: 0.32,
          color: 8246268
        });
      }
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
        if (sp.life <= 0) {
          this.sparks.splice(i, 1);
        }
      }
    }
    worldToTrackScreen(wx, wy) {
      const tr = this.trackRect;
      const robotAnchorX = tr.x + tr.w * 0.36;
      const scaleX = this.sideBySide ? 0.58 : 0.78;
      return {
        x: robotAnchorX + (wx - this.sim.x) * scaleX,
        y: tr.y + tr.h * 0.5 + wy * this.trackScaleY
      };
    }
    renderTrack(m) {
      const tr = this.trackRect;
      const cfg = this.sim.track;
      const scaleX = this.sideBySide ? 0.58 : 0.78;
      const robotAnchorX = tr.x + tr.w * 0.36;
      const minWorldX = this.sim.x - (robotAnchorX - tr.x) / scaleX - 40;
      const maxWorldX = this.sim.x + (tr.x + tr.w - robotAnchorX) / scaleX + 40;
      this.floorTile.tilePositionX = this.sim.x * scaleX * 2.2;
      const g = this.trackGfx;
      g.clear();
      g.lineStyle(2, 1981023, 0.95);
      g.strokeRect(tr.x, tr.y, tr.w, tr.h);
      const firstTick = Math.floor(minWorldX / 120) * 120;
      g.lineStyle(1, 1981023, 0.35);
      for (let wx = firstTick; wx <= maxWorldX; wx += 120) {
        const sx = robotAnchorX + (wx - this.sim.x) * scaleX;
        if (sx < tr.x + 2 || sx > tr.x + tr.w - 2) continue;
        g.lineBetween(sx, tr.y + 2, sx, tr.y + tr.h - 2);
      }
      const midY = tr.y + tr.h * 0.5;
      g.lineStyle(1, 3359061, 0.45);
      g.lineBetween(tr.x + 2, midY, tr.x + tr.w - 2, midY);
      const slickZones = cfg.getSlickZones(minWorldX, maxWorldX);
      for (const z of slickZones) {
        const sx1 = clamp(robotAnchorX + (z.startX - this.sim.x) * scaleX, tr.x + 2, tr.x + tr.w - 2);
        const sx2 = clamp(robotAnchorX + (z.endX - this.sim.x) * scaleX, tr.x + 2, tr.x + tr.w - 2);
        const zw = sx2 - sx1;
        if (zw <= 2) continue;
        g.fillStyle(COLOR_SLICK, 0.14);
        g.fillRect(sx1, tr.y + 4, zw, tr.h - 8);
        g.lineStyle(2, 8246268, 0.25);
        for (let d = -tr.h; d < zw + tr.h; d += 22) {
          const lx1 = clamp(sx1 + d, sx1, sx2);
          const lx2 = clamp(sx1 + d + 28, sx1, sx2);
          if (lx2 > lx1) {
            g.lineBetween(lx1, tr.y + 6, lx2, tr.y + tr.h - 6);
          }
        }
        g.lineStyle(2, 3718648, 0.72);
        g.lineBetween(sx1, tr.y + 4, sx1, tr.y + tr.h - 4);
        g.lineBetween(sx2, tr.y + 4, sx2, tr.y + tr.h - 4);
      }
      if (cfg.hasWind) {
        g.lineStyle(1.5, 16096779, 0.28);
        const cols = this.sideBySide ? 6 : 10;
        const colStep = tr.w / cols;
        for (let c = 0; c < cols; c++) {
          const cx = tr.x + colStep * (c + 0.5);
          const yOff = (this.windPhase + c * 37) % (tr.h - 24) + tr.y + 12;
          g.lineBetween(cx, yOff - 10, cx, yOff + 8);
          g.lineBetween(cx - 5, yOff + 3, cx, yOff + 9);
          g.lineBetween(cx + 5, yOff + 3, cx, yOff + 9);
        }
      }
      const sampleStep = 10;
      const tolH = cfg.tolerancePx * this.trackScaleY;
      const pts = [];
      for (let sx = tr.x + 2; sx <= tr.x + tr.w - 2; sx += sampleStep) {
        const wx = this.sim.x + (sx - robotAnchorX) / scaleX;
        const ty = cfg.targetYAt(wx);
        pts.push({ sx, sy: midY + ty * this.trackScaleY });
      }
      if (pts.length > 1) {
        g.fillStyle(COLOR_LINE, 0.11);
        g.beginPath();
        g.moveTo(pts[0].sx, pts[0].sy - tolH);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].sx, pts[i].sy - tolH);
        for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i].sx, pts[i].sy + tolH);
        g.closePath();
        g.fillPath();
        g.lineStyle(6, COLOR_LINE, 0.22);
        g.beginPath();
        g.moveTo(pts[0].sx, pts[0].sy);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].sx, pts[i].sy);
        g.strokePath();
        g.lineStyle(2, 8321535, 0.92);
        g.beginPath();
        g.moveTo(pts[0].sx, pts[0].sy);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].sx, pts[i].sy);
        g.strokePath();
      }
      const path = this.sim.pathPoints;
      if (path.length > 1) {
        for (let i = 1; i < path.length; i++) {
          const p0 = path[i - 1];
          const p1 = path[i];
          const s0 = this.worldToTrackScreen(p0.x, p0.y);
          const s1 = this.worldToTrackScreen(p1.x, p1.y);
          if (s1.x < tr.x + 2 || s0.x > tr.x + tr.w - 2) continue;
          const col = statusColor(p1.status);
          const ageAlpha = clamp(i / path.length, 0.2, 1);
          g.lineStyle(5, col, 0.24 * ageAlpha);
          g.lineBetween(s0.x, s0.y, s1.x, s1.y);
          g.lineStyle(2.2, col, 0.92 * ageAlpha);
          g.lineBetween(s0.x, s0.y, s1.x, s1.y);
        }
      }
      const rPos = this.worldToTrackScreen(m.x, m.y);
      this.robotSprite.setPosition(rPos.x, rPos.y);
      this.robotSprite.setRotation(m.angle);
      this.robotShadow.setPosition(rPos.x + 3, rPos.y + 6);
      this.robotShadow.setRotation(m.angle);
      const fx = this.fxGfx;
      fx.clear();
      const targetScreenY = midY + m.targetY * this.trackScaleY;
      const stCol = statusColor(m.status);
      if (Math.abs(targetScreenY - rPos.y) > 3) {
        fx.lineStyle(1.5, stCol, 0.7);
        fx.lineBetween(rPos.x, rPos.y, rPos.x, targetScreenY);
        fx.fillStyle(stCol, 0.95);
        fx.fillCircle(rPos.x, targetScreenY, 3.5);
      }
      const thrustNorm = clamp(m.uTotal / 700, -1, 1);
      if (Math.abs(thrustNorm) > 0.08) {
        const side = thrustNorm > 0 ? -1 : 1;
        const len = 8 + Math.abs(thrustNorm) * 20;
        const perpX = -Math.sin(m.angle) * side;
        const perpY = Math.cos(m.angle) * side;
        const baseOff = 22 * this.trackScaleY;
        const sx = rPos.x + perpX * baseOff;
        const sy = rPos.y + perpY * baseOff;
        const ex = sx + perpX * len;
        const ey = sy + perpY * len;
        fx.lineStyle(5, stCol, 0.35);
        fx.lineBetween(sx, sy, ex, ey);
        fx.lineStyle(2, 16777215, 0.85);
        fx.lineBetween(sx, sy, ex, ey);
      }
      for (const sp of this.sparks) {
        const a = clamp(sp.life / sp.maxLife, 0, 1);
        fx.fillStyle(sp.color, a * 0.9);
        fx.fillCircle(sp.x, sp.y, 2.2 * a + 0.8);
      }
      const flags = [cfg.code];
      if (cfg.hasWind) flags.push("WIND +BIAS");
      if (cfg.hasSlick) flags.push("ICE ZONES");
      this.trackTagText.setText(flags.join(" \xB7 "));
      this.slickWarnText.setVisible(m.onSlick);
    }
    renderOscilloscope(m) {
      const sr = this.scopeRect;
      const g = this.scopeGfx;
      g.clear();
      g.fillStyle(396568, 0.94);
      g.fillRoundedRect(sr.x, sr.y, sr.w, sr.h, 8);
      const borderCol = m.status === "oscillating" ? COLOR_RED : m.status === "settled" ? COLOR_CYAN : 1981023;
      const borderAlpha = m.status === "oscillating" ? 0.85 : m.status === "settled" ? 0.65 : 0.9;
      g.lineStyle(m.status === "oscillating" ? 2 : 1.5, borderCol, borderAlpha);
      g.strokeRoundedRect(sr.x, sr.y, sr.w, sr.h, 8);
      const meterAreaW = this.sideBySide ? 64 : 88;
      const plotX = sr.x + 10;
      const plotY = sr.y + 28;
      const plotW = Math.max(80, sr.w - meterAreaW - 18);
      const plotH = Math.max(48, sr.h - 52);
      const plotMidY = plotY + plotH * 0.5;
      g.fillStyle(264466, 1);
      g.fillRect(plotX, plotY, plotW, plotH);
      g.lineStyle(1, 1452870, 0.55);
      const cols = 8;
      for (let c = 1; c < cols; c++) {
        const gx = plotX + plotW * c / cols;
        g.lineBetween(gx, plotY, gx, plotY + plotH);
      }
      const rows = 4;
      for (let r = 1; r < rows; r++) {
        const gy = plotY + plotH * r / rows;
        g.lineBetween(plotX, gy, plotX + plotW, gy);
      }
      const maxErrDisplay = 95;
      const errToY = (err) => clamp(plotMidY - err / maxErrDisplay * (plotH * 0.46), plotY + 2, plotY + plotH - 2);
      const tolPx = this.sim.track.tolerancePx;
      const tolTop = errToY(tolPx);
      const tolBot = errToY(-tolPx);
      g.fillStyle(COLOR_CYAN, 0.09);
      g.fillRect(plotX, tolTop, plotW, tolBot - tolTop);
      g.lineStyle(1, COLOR_CYAN, 0.35);
      g.lineBetween(plotX, tolTop, plotX + plotW, tolTop);
      g.lineBetween(plotX, tolBot, plotX + plotW, tolBot);
      g.lineStyle(1, 3718648, 0.55);
      g.lineBetween(plotX, plotMidY, plotX + plotW, plotMidY);
      const samples = this.sim.oscSamples;
      if (samples.length > 1) {
        const stepX = plotW / Math.max(1, samples.length - 1);
        for (let i = 1; i < samples.length; i++) {
          const s0 = samples[i - 1];
          const s1 = samples[i];
          const x0 = plotX + (i - 1) * stepX;
          const x1 = plotX + i * stepX;
          const y0 = errToY(s0.error);
          const y1 = errToY(s1.error);
          const col = statusColor(s1.status);
          if (s1.onSlick) {
            g.lineStyle(2, COLOR_SLICK, 0.5);
            g.lineBetween(x0, plotY + plotH - 2, x1, plotY + plotH - 2);
          }
          g.lineStyle(5, col, 0.24);
          g.lineBetween(x0, y0, x1, y1);
          g.lineStyle(2, col, 0.96);
          g.lineBetween(x0, y0, x1, y1);
        }
        const last = samples[samples.length - 1];
        const lx = plotX + plotW;
        const ly = errToY(last.error);
        const lCol = statusColor(last.status);
        g.fillStyle(lCol, 0.35);
        g.fillCircle(lx, ly, 6);
        g.fillStyle(16777215, 1);
        g.fillCircle(lx, ly, 2.5);
      }
      g.lineStyle(1, 1981023, 0.85);
      g.strokeRect(plotX, plotY, plotW, plotH);
      const meterX = sr.x + sr.w - meterAreaW + 8;
      const barW = Math.max(10, Math.floor((meterAreaW - 24) / 3));
      const barSpacing = (meterAreaW - 16) / 3;
      const barMidY = plotY + plotH * 0.5;
      const barHalfH = plotH * 0.44;
      const terms = [
        { val: m.uP, col: 2282478 },
        { val: m.uI, col: 16096779 },
        { val: m.uD, col: 10980346 }
      ];
      g.lineStyle(1, 3359061, 0.7);
      g.lineBetween(meterX - 2, barMidY, sr.x + sr.w - 8, barMidY);
      terms.forEach((t, idx) => {
        const bx = meterX + idx * barSpacing + (barSpacing - barW) * 0.5;
        g.fillStyle(726568, 0.9);
        g.fillRect(bx, plotY, barW, plotH);
        const norm = clamp(t.val / 750, -1, 1);
        const bh = Math.abs(norm) * barHalfH;
        if (bh > 1) {
          g.fillStyle(t.col, 0.85);
          if (norm >= 0) {
            g.fillRect(bx + 1, barMidY - bh, barW - 2, bh);
          } else {
            g.fillRect(bx + 1, barMidY, barW - 2, bh);
          }
        }
        g.lineStyle(1, 1981023, 0.7);
        g.strokeRect(bx, plotY, barW, plotH);
      });
      if (m.status === "oscillating") {
        this.scopeStatusText.setText("\u25CF OSCILLATING").setColor("#ff2a55");
      } else if (m.status === "settled") {
        this.scopeStatusText.setText("\u25CF SETTLED").setColor("#00f5a0");
      } else {
        this.scopeStatusText.setText("\u25CF SETTLING").setColor("#ffb020");
      }
      const errSign = m.error >= 0 ? "+" : "";
      this.scopeErrText.setText(`ERR: ${errSign}${m.error.toFixed(1)}mm`);
      this.scopeOvText.setText(`OVS: ${Math.round(m.peakOvershootPct)}%`);
    }
  };

  // src/ui.ts
  var BenchUI = class {
    scene;
    bus;
    saveData;
    onSave;
    titleOverlay;
    startBtn;
    clearedOverlay;
    clearedGradeEl;
    clearedTitleEl;
    clearedStatsEl;
    nextTrackModalBtn;
    keepTuningBtn;
    trackPillsEl;
    lockFillEl;
    lockLabelEl;
    hintBannerEl;
    muteBtn;
    resetBtn;
    nextBtn;
    fineBtn;
    consoleEl;
    sliders;
    valueEls;
    fineCenters = { p: 5, i: 1, d: 2 };
    constructor(scene, bus, saveData, onSave) {
      this.scene = scene;
      this.bus = bus;
      this.saveData = saveData;
      this.onSave = onSave;
      this.titleOverlay = document.getElementById("title-overlay");
      this.startBtn = document.getElementById("btn-start");
      this.clearedOverlay = document.getElementById("cleared-overlay");
      this.clearedGradeEl = document.getElementById("cleared-grade");
      this.clearedTitleEl = document.getElementById("cleared-title");
      this.clearedStatsEl = document.getElementById("cleared-stats");
      this.nextTrackModalBtn = document.getElementById("btn-next-modal");
      this.keepTuningBtn = document.getElementById("btn-keep-tuning");
      this.trackPillsEl = document.getElementById("track-pills");
      this.lockFillEl = document.getElementById("lock-fill");
      this.lockLabelEl = document.getElementById("lock-label");
      this.hintBannerEl = document.getElementById("track-hint");
      this.muteBtn = document.getElementById("btn-mute");
      this.resetBtn = document.getElementById("btn-reset");
      this.nextBtn = document.getElementById("btn-next");
      this.fineBtn = document.getElementById("btn-fine");
      this.consoleEl = document.getElementById("pid-console");
      this.sliders = {
        p: document.getElementById("slider-p"),
        i: document.getElementById("slider-i"),
        d: document.getElementById("slider-d")
      };
      this.valueEls = {
        p: document.getElementById("val-p"),
        i: document.getElementById("val-i"),
        d: document.getElementById("val-d")
      };
      this.buildTrackPills();
      this.bindControls();
      this.bindEvents();
      this.syncSliders(this.scene.sim?.gains ?? TRACKS[0].initialGains);
      this.updateTrackHeader(this.scene.trackIndex);
      this.updateMuteLabel();
    }
    buildTrackPills() {
      this.trackPillsEl.innerHTML = "";
      TRACKS.forEach((trk, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "track-pill";
        btn.dataset.track = String(idx);
        btn.textContent = `${idx + 1}. ${trk.name}`;
        btn.addEventListener("click", () => {
          this.scene.audio.unlockAndStartBgm();
          this.scene.selectTrack(idx);
          this.saveData.currentTrack = idx;
          this.onSave();
        });
        this.trackPillsEl.appendChild(btn);
      });
    }
    bindControls() {
      this.startBtn.addEventListener("click", () => {
        this.scene.startGame();
      });
      this.resetBtn.addEventListener("click", () => {
        this.scene.audio.unlockAndStartBgm();
        this.scene.resetTrack(false);
      });
      this.nextBtn.addEventListener("click", () => {
        this.scene.audio.unlockAndStartBgm();
        const next = (this.scene.trackIndex + 1) % TRACKS.length;
        this.scene.selectTrack(next);
        this.saveData.currentTrack = next;
        this.onSave();
      });
      this.nextTrackModalBtn.addEventListener("click", () => {
        this.scene.audio.unlockAndStartBgm();
        const next = (this.scene.trackIndex + 1) % TRACKS.length;
        this.clearedOverlay.classList.add("hidden");
        this.scene.selectTrack(next);
        this.saveData.currentTrack = next;
        this.onSave();
      });
      this.keepTuningBtn.addEventListener("click", () => {
        this.clearedOverlay.classList.add("hidden");
        this.scene.screen = "playing";
        this.bus.emit("screen:change", "playing");
      });
      this.muteBtn.addEventListener("click", () => {
        this.scene.audio.unlockAndStartBgm();
        this.scene.audio.toggleMute();
        this.updateMuteLabel();
      });
      this.fineBtn.addEventListener("click", () => {
        this.scene.audio.unlockAndStartBgm();
        this.setFineMode(!this.scene.fineMode);
      });
      ["p", "i", "d"].forEach((key) => {
        const slider = this.sliders[key];
        slider.addEventListener("input", () => {
          this.scene.audio.unlockAndStartBgm();
          const val = parseFloat(slider.value);
          this.scene.setGains({ [key]: val });
          this.valueEls[key].textContent = val.toFixed(this.scene.fineMode ? 2 : 1);
          const pitch = key === "p" ? 0.95 : key === "i" ? 1.05 : 1.15;
          this.scene.audio.playTick(pitch);
        });
        const decBtn = document.getElementById(`dec-${key}`);
        const incBtn = document.getElementById(`inc-${key}`);
        const nudge = (dir) => {
          this.scene.audio.unlockAndStartBgm();
          const step = this.scene.fineMode ? 0.02 : 0.2;
          const nextVal = this.scene.sim.gains[key] + dir * step;
          this.scene.setGains({ [key]: nextVal });
          this.scene.audio.playTick(dir > 0 ? 1.12 : 0.9);
        };
        decBtn?.addEventListener("click", () => nudge(-1));
        incBtn?.addEventListener("click", () => nudge(1));
      });
      window.addEventListener("keydown", (e) => {
        if (e.repeat && (e.key === "f" || e.key === "F" || e.key === "r" || e.key === "R")) return;
        if (this.scene.screen === "title" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.scene.startGame();
          return;
        }
        if (this.scene.screen === "cleared" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.nextTrackModalBtn.click();
          return;
        }
        if (this.scene.screen !== "playing") return;
        const step = this.scene.fineMode ? 0.02 : 0.2;
        switch (e.key) {
          case "q":
          case "Q":
            this.scene.setGains({ p: this.scene.sim.gains.p + step });
            this.scene.audio.playTick(1.05);
            break;
          case "a":
          case "A":
            this.scene.setGains({ p: this.scene.sim.gains.p - step });
            this.scene.audio.playTick(0.92);
            break;
          case "w":
          case "W":
            this.scene.setGains({ i: this.scene.sim.gains.i + step });
            this.scene.audio.playTick(1.1);
            break;
          case "s":
          case "S":
            this.scene.setGains({ i: this.scene.sim.gains.i - step });
            this.scene.audio.playTick(0.96);
            break;
          case "e":
          case "E":
            this.scene.setGains({ d: this.scene.sim.gains.d + step });
            this.scene.audio.playTick(1.15);
            break;
          case "d":
          case "D":
            this.scene.setGains({ d: this.scene.sim.gains.d - step });
            this.scene.audio.playTick(1);
            break;
          case "f":
          case "F":
            this.setFineMode(!this.scene.fineMode);
            break;
          case "r":
          case "R":
            this.scene.resetTrack(false);
            break;
        }
      });
    }
    bindEvents() {
      this.bus.on("screen:change", (screen) => {
        document.body.classList.toggle("on-title", screen === "title");
        if (screen === "title") {
          this.titleOverlay.classList.remove("hidden");
          this.clearedOverlay.classList.add("hidden");
        } else if (screen === "playing") {
          this.titleOverlay.classList.add("hidden");
          this.clearedOverlay.classList.add("hidden");
        }
      });
      this.bus.on("track:change", (idx, gains) => {
        this.updateTrackHeader(idx);
        if (this.scene.fineMode) {
          this.fineCenters = { ...gains };
        }
        this.syncSliders(gains);
        this.nextBtn.classList.remove("ready");
      });
      this.bus.on("gains:sync", (gains) => {
        this.syncSliders(gains);
      });
      this.bus.on("sim:metrics", (m) => {
        const pct = Math.round(m.lockProgress * 100);
        this.lockFillEl.style.width = `${pct}%`;
        this.lockFillEl.dataset.status = m.status;
        this.lockLabelEl.textContent = m.passed ? "LOCKED 100%" : `LOCK ${m.lockSec.toFixed(1)}/${this.scene.sim.track.requiredLockSec.toFixed(1)}s`;
      });
      this.bus.on(
        "track:cleared",
        (payload) => {
          const trk = TRACKS[payload.trackIndex];
          const prev = this.saveData.records[payload.trackIndex];
          this.saveData.records[payload.trackIndex] = {
            passed: true,
            bestGrade: prev?.bestGrade === "S" ? "S" : payload.grade,
            bestTimeSec: prev?.bestTimeSec != null ? Math.min(prev.bestTimeSec, payload.metrics.elapsedSec) : payload.metrics.elapsedSec,
            bestOvershootPct: prev?.bestOvershootPct != null ? Math.min(prev.bestOvershootPct, payload.metrics.peakOvershootPct) : payload.metrics.peakOvershootPct,
            savedGains: { ...payload.gains }
          };
          this.saveData.unlockedTrack = Math.max(
            this.saveData.unlockedTrack,
            Math.min(TRACKS.length - 1, payload.trackIndex + 1)
          );
          this.saveData.totalScore = Math.max(this.saveData.totalScore, payload.totalScore);
          this.onSave();
          this.updateTrackHeader(payload.trackIndex);
          this.clearedGradeEl.textContent = `GRADE ${payload.grade}`;
          this.clearedTitleEl.textContent = `${trk.name.toUpperCase()} CALIBRATED`;
          this.clearedStatsEl.innerHTML = `<span>P: <b>${payload.gains.p.toFixed(2)}</b></span><span>I: <b>${payload.gains.i.toFixed(2)}</b></span><span>D: <b>${payload.gains.d.toFixed(2)}</b></span><span>OVERSHOOT: <b>${Math.round(payload.metrics.peakOvershootPct)}%</b></span>`;
          const isLast = payload.trackIndex === TRACKS.length - 1;
          this.nextTrackModalBtn.textContent = isLast ? "REPLAY FROM TRACK 1" : "NEXT TRACK \u2192";
          this.nextBtn.classList.add("ready");
          this.clearedOverlay.classList.remove("hidden");
        }
      );
    }
    setFineMode(enabled) {
      this.scene.fineMode = enabled;
      this.fineCenters = { ...this.scene.sim.gains };
      this.fineBtn.classList.toggle("active", enabled);
      this.consoleEl.classList.toggle("fine-active", enabled);
      this.fineBtn.textContent = enabled ? "FINE 0.1\xD7 ON" : "FINE 0.1\xD7";
      this.syncSliders(this.scene.sim.gains);
      this.scene.audio.playFineToggle(enabled);
    }
    syncSliders(gains) {
      ["p", "i", "d"].forEach((key) => {
        const lim = GAIN_LIMITS[key];
        const slider = this.sliders[key];
        const val = gains[key];
        if (this.scene.fineMode) {
          if (Math.abs(val - this.fineCenters[key]) > lim.fineHalfWindow * 0.95) {
            this.fineCenters[key] = val;
          }
          const lo = clamp(this.fineCenters[key] - lim.fineHalfWindow, lim.min, lim.max);
          const hi = clamp(this.fineCenters[key] + lim.fineHalfWindow, lim.min, lim.max);
          slider.min = lo.toFixed(2);
          slider.max = hi.toFixed(2);
          slider.step = String(lim.fineStep);
          slider.value = val.toFixed(2);
          this.valueEls[key].textContent = val.toFixed(2);
        } else {
          slider.min = String(lim.min);
          slider.max = String(lim.max);
          slider.step = String(lim.coarseStep);
          slider.value = val.toFixed(1);
          this.valueEls[key].textContent = val.toFixed(1);
        }
      });
    }
    updateTrackHeader(idx) {
      const cfg = TRACKS[idx];
      this.hintBannerEl.textContent = cfg.hint;
      const pills = this.trackPillsEl.querySelectorAll(".track-pill");
      pills.forEach((pill, i) => {
        pill.classList.toggle("active", i === idx);
        const rec = this.saveData.records[i];
        pill.classList.toggle("passed", Boolean(rec?.passed));
      });
    }
    updateMuteLabel() {
      const muted = this.scene.audio.isMuted();
      this.muteBtn.textContent = muted ? "AUDIO OFF" : "AUDIO ON";
      this.muteBtn.classList.toggle("muted", muted);
    }
  };

  // src/main.ts
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    unlockedTrack: 0,
    currentTrack: 0,
    records: {},
    totalScore: 0
  };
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
      const hwRepeat = !go.isCropped && glTex?.wrapS === import_phaser2.default.Textures.WrapMode.REPEAT && glTex?.wrapT === import_phaser2.default.Textures.WrapMode.REPEAT && f.u0 === 0 && f.v0 === 1 && f.u1 === 1 && f.v1 === 0;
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
  function hydrateSave(raw) {
    if (!raw || typeof raw !== "object") return structuredClone(DEFAULT_SAVE);
    const currentTrack = Number.isFinite(raw.currentTrack) && raw.currentTrack >= 0 && raw.currentTrack < TRACKS.length ? Math.floor(raw.currentTrack) : 0;
    const unlockedTrack = Number.isFinite(raw.unlockedTrack) && raw.unlockedTrack >= 0 && raw.unlockedTrack < TRACKS.length ? Math.floor(raw.unlockedTrack) : 0;
    return {
      schemaVersion: 1,
      unlockedTrack,
      currentTrack,
      records: raw.records && typeof raw.records === "object" ? { ...raw.records } : {},
      totalScore: Number.isFinite(raw.totalScore) ? raw.totalScore : 0
    };
  }
  async function boot() {
    if (document.fonts?.ready) {
      try {
        await Promise.race([
          document.fonts.ready,
          new Promise((resolve) => setTimeout(resolve, 1200))
        ]);
      } catch {
      }
    }
    const rawSave = await loadState("pid_bench_save_v1", DEFAULT_SAVE);
    const saveData = hydrateSave(rawSave);
    const bus = new eventemitter3_default();
    const audio = new LabAudio();
    void audio.preload();
    const benchScene = new BenchScene();
    let ui = null;
    const persistSave = () => {
      void saveState("pid_bench_save_v1", saveData);
    };
    registerAutoSave(
      () => ({
        pid_bench_save_v1: {
          ...saveData,
          currentTrack: benchScene.trackIndex,
          totalScore: Math.max(saveData.totalScore, benchScene.totalScore)
        }
      }),
      { intervalMs: 15e3 }
    );
    const container = document.getElementById("game-container");
    const game = new import_phaser2.default.Game({
      type: import_phaser2.default.AUTO,
      parent: container,
      backgroundColor: "#050a14",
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
          g.canvas?.addEventListener("webglcontextlost", (ev) => {
            ev.preventDefault();
          });
        }
      },
      scene: [benchScene]
    });
    game.scene.start("BenchScene", {
      bus,
      audio,
      trackIndex: saveData.currentTrack,
      totalScore: saveData.totalScore
    });
    const startBtn = document.getElementById("btn-start");
    if (startBtn) startBtn.disabled = true;
    bus.once("scene:ready", () => {
      ui = new BenchUI(benchScene, bus, saveData, persistSave);
      if (startBtn) startBtn.disabled = false;
    });
    window.game = {
      get state() {
        const m = benchScene.sim?.getMetrics();
        const trk = TRACKS[benchScene.trackIndex] ?? TRACKS[0];
        return {
          screen: benchScene.screen,
          score: benchScene.totalScore,
          lives: 1,
          trackIndex: benchScene.trackIndex,
          trackName: trk.name,
          fineMode: benchScene.fineMode,
          gains: benchScene.sim ? { ...benchScene.sim.gains } : { ...trk.initialGains },
          error: m ? Number(m.error.toFixed(2)) : 0,
          status: m ? m.status : "settling",
          lockProgress: m ? Number(m.lockProgress.toFixed(3)) : 0,
          passed: m ? m.passed : false,
          player: {
            x: m ? Number(m.x.toFixed(1)) : 0,
            y: m ? Number(m.y.toFixed(1)) : 0,
            vy: m ? Number(m.vy.toFixed(1)) : 0,
            angle: m ? Number(m.angle.toFixed(3)) : 0
          }
        };
      },
      sim(seconds) {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          benchScene.stepSimulation(dt);
        }
      },
      pause() {
        benchScene.paused = true;
      },
      resume() {
        benchScene.paused = false;
      },
      startGame() {
        benchScene.startGame();
      },
      selectTrack(index) {
        benchScene.selectTrack(index, false);
      },
      resetTrack() {
        benchScene.resetTrack(false);
      },
      setGains(partial) {
        benchScene.setGains(partial);
      },
      toggleFine(force) {
        const next = typeof force === "boolean" ? force : !benchScene.fineMode;
        if (ui) {
          ui.setFineMode(next);
        } else {
          benchScene.fineMode = next;
        }
      }
    };
  }
  void boot();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLU5rcmRGUS9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uLy4uL2hvbWUvc2FuZGJveC9ub2RlX21vZHVsZXMvZXZlbnRlbWl0dGVyMy9pbmRleC5qcyIsICIuLi9zcmMvbWFpbi50cyIsICIuLi8uLi9ob21lL3NhbmRib3gvbm9kZV9tb2R1bGVzL2V2ZW50ZW1pdHRlcjMvaW5kZXgubWpzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vc3JjL3NjZW5lcy9CZW5jaFNjZW5lLnRzIiwgIi4uL3NyYy90cmFja3MudHMiLCAiLi4vc3JjL3BpZC50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvdWkudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIm1vZHVsZS5leHBvcnRzID0gZ2xvYmFsVGhpcy5QaGFzZXI7XG4iLCAiJ3VzZSBzdHJpY3QnO1xuXG52YXIgaGFzID0gT2JqZWN0LnByb3RvdHlwZS5oYXNPd25Qcm9wZXJ0eVxuICAsIHByZWZpeCA9ICd+JztcblxuLyoqXG4gKiBDb25zdHJ1Y3RvciB0byBjcmVhdGUgYSBzdG9yYWdlIGZvciBvdXIgYEVFYCBvYmplY3RzLlxuICogQW4gYEV2ZW50c2AgaW5zdGFuY2UgaXMgYSBwbGFpbiBvYmplY3Qgd2hvc2UgcHJvcGVydGllcyBhcmUgZXZlbnQgbmFtZXMuXG4gKlxuICogQGNvbnN0cnVjdG9yXG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBFdmVudHMoKSB7fVxuXG4vL1xuLy8gV2UgdHJ5IHRvIG5vdCBpbmhlcml0IGZyb20gYE9iamVjdC5wcm90b3R5cGVgLiBJbiBzb21lIGVuZ2luZXMgY3JlYXRpbmcgYW5cbi8vIGluc3RhbmNlIGluIHRoaXMgd2F5IGlzIGZhc3RlciB0aGFuIGNhbGxpbmcgYE9iamVjdC5jcmVhdGUobnVsbClgIGRpcmVjdGx5LlxuLy8gSWYgYE9iamVjdC5jcmVhdGUobnVsbClgIGlzIG5vdCBzdXBwb3J0ZWQgd2UgcHJlZml4IHRoZSBldmVudCBuYW1lcyB3aXRoIGFcbi8vIGNoYXJhY3RlciB0byBtYWtlIHN1cmUgdGhhdCB0aGUgYnVpbHQtaW4gb2JqZWN0IHByb3BlcnRpZXMgYXJlIG5vdFxuLy8gb3ZlcnJpZGRlbiBvciB1c2VkIGFzIGFuIGF0dGFjayB2ZWN0b3IuXG4vL1xuaWYgKE9iamVjdC5jcmVhdGUpIHtcbiAgRXZlbnRzLnByb3RvdHlwZSA9IE9iamVjdC5jcmVhdGUobnVsbCk7XG5cbiAgLy9cbiAgLy8gVGhpcyBoYWNrIGlzIG5lZWRlZCBiZWNhdXNlIHRoZSBgX19wcm90b19fYCBwcm9wZXJ0eSBpcyBzdGlsbCBpbmhlcml0ZWQgaW5cbiAgLy8gc29tZSBvbGQgYnJvd3NlcnMgbGlrZSBBbmRyb2lkIDQsIGlQaG9uZSA1LjEsIE9wZXJhIDExIGFuZCBTYWZhcmkgNS5cbiAgLy9cbiAgaWYgKCFuZXcgRXZlbnRzKCkuX19wcm90b19fKSBwcmVmaXggPSBmYWxzZTtcbn1cblxuLyoqXG4gKiBSZXByZXNlbnRhdGlvbiBvZiBhIHNpbmdsZSBldmVudCBsaXN0ZW5lci5cbiAqXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHBhcmFtIHtCb29sZWFufSBbb25jZT1mYWxzZV0gU3BlY2lmeSBpZiB0aGUgbGlzdGVuZXIgaXMgYSBvbmUtdGltZSBsaXN0ZW5lci5cbiAqIEBjb25zdHJ1Y3RvclxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gRUUoZm4sIGNvbnRleHQsIG9uY2UpIHtcbiAgdGhpcy5mbiA9IGZuO1xuICB0aGlzLmNvbnRleHQgPSBjb250ZXh0O1xuICB0aGlzLm9uY2UgPSBvbmNlIHx8IGZhbHNlO1xufVxuXG4vKipcbiAqIEFkZCBhIGxpc3RlbmVyIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7RXZlbnRFbWl0dGVyfSBlbWl0dGVyIFJlZmVyZW5jZSB0byB0aGUgYEV2ZW50RW1pdHRlcmAgaW5zdGFuY2UuXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHBhcmFtIHtCb29sZWFufSBvbmNlIFNwZWNpZnkgaWYgdGhlIGxpc3RlbmVyIGlzIGEgb25lLXRpbWUgbGlzdGVuZXIuXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfVxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gYWRkTGlzdGVuZXIoZW1pdHRlciwgZXZlbnQsIGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIGlmICh0eXBlb2YgZm4gIT09ICdmdW5jdGlvbicpIHtcbiAgICB0aHJvdyBuZXcgVHlwZUVycm9yKCdUaGUgbGlzdGVuZXIgbXVzdCBiZSBhIGZ1bmN0aW9uJyk7XG4gIH1cblxuICB2YXIgbGlzdGVuZXIgPSBuZXcgRUUoZm4sIGNvbnRleHQgfHwgZW1pdHRlciwgb25jZSlcbiAgICAsIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnQ7XG5cbiAgaWYgKCFlbWl0dGVyLl9ldmVudHNbZXZ0XSkgZW1pdHRlci5fZXZlbnRzW2V2dF0gPSBsaXN0ZW5lciwgZW1pdHRlci5fZXZlbnRzQ291bnQrKztcbiAgZWxzZSBpZiAoIWVtaXR0ZXIuX2V2ZW50c1tldnRdLmZuKSBlbWl0dGVyLl9ldmVudHNbZXZ0XS5wdXNoKGxpc3RlbmVyKTtcbiAgZWxzZSBlbWl0dGVyLl9ldmVudHNbZXZ0XSA9IFtlbWl0dGVyLl9ldmVudHNbZXZ0XSwgbGlzdGVuZXJdO1xuXG4gIHJldHVybiBlbWl0dGVyO1xufVxuXG4vKipcbiAqIENsZWFyIGV2ZW50IGJ5IG5hbWUuXG4gKlxuICogQHBhcmFtIHtFdmVudEVtaXR0ZXJ9IGVtaXR0ZXIgUmVmZXJlbmNlIHRvIHRoZSBgRXZlbnRFbWl0dGVyYCBpbnN0YW5jZS5cbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldnQgVGhlIEV2ZW50IG5hbWUuXG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBjbGVhckV2ZW50KGVtaXR0ZXIsIGV2dCkge1xuICBpZiAoLS1lbWl0dGVyLl9ldmVudHNDb3VudCA9PT0gMCkgZW1pdHRlci5fZXZlbnRzID0gbmV3IEV2ZW50cygpO1xuICBlbHNlIGRlbGV0ZSBlbWl0dGVyLl9ldmVudHNbZXZ0XTtcbn1cblxuLyoqXG4gKiBNaW5pbWFsIGBFdmVudEVtaXR0ZXJgIGludGVyZmFjZSB0aGF0IGlzIG1vbGRlZCBhZ2FpbnN0IHRoZSBOb2RlLmpzXG4gKiBgRXZlbnRFbWl0dGVyYCBpbnRlcmZhY2UuXG4gKlxuICogQGNvbnN0cnVjdG9yXG4gKiBAcHVibGljXG4gKi9cbmZ1bmN0aW9uIEV2ZW50RW1pdHRlcigpIHtcbiAgdGhpcy5fZXZlbnRzID0gbmV3IEV2ZW50cygpO1xuICB0aGlzLl9ldmVudHNDb3VudCA9IDA7XG59XG5cbi8qKlxuICogUmV0dXJuIGFuIGFycmF5IGxpc3RpbmcgdGhlIGV2ZW50cyBmb3Igd2hpY2ggdGhlIGVtaXR0ZXIgaGFzIHJlZ2lzdGVyZWRcbiAqIGxpc3RlbmVycy5cbiAqXG4gKiBAcmV0dXJucyB7QXJyYXl9XG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuZXZlbnROYW1lcyA9IGZ1bmN0aW9uIGV2ZW50TmFtZXMoKSB7XG4gIHZhciBuYW1lcyA9IFtdXG4gICAgLCBldmVudHNcbiAgICAsIG5hbWU7XG5cbiAgaWYgKHRoaXMuX2V2ZW50c0NvdW50ID09PSAwKSByZXR1cm4gbmFtZXM7XG5cbiAgZm9yIChuYW1lIGluIChldmVudHMgPSB0aGlzLl9ldmVudHMpKSB7XG4gICAgaWYgKGhhcy5jYWxsKGV2ZW50cywgbmFtZSkpIG5hbWVzLnB1c2gocHJlZml4ID8gbmFtZS5zbGljZSgxKSA6IG5hbWUpO1xuICB9XG5cbiAgaWYgKE9iamVjdC5nZXRPd25Qcm9wZXJ0eVN5bWJvbHMpIHtcbiAgICByZXR1cm4gbmFtZXMuY29uY2F0KE9iamVjdC5nZXRPd25Qcm9wZXJ0eVN5bWJvbHMoZXZlbnRzKSk7XG4gIH1cblxuICByZXR1cm4gbmFtZXM7XG59O1xuXG4vKipcbiAqIFJldHVybiB0aGUgbGlzdGVuZXJzIHJlZ2lzdGVyZWQgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge0FycmF5fSBUaGUgcmVnaXN0ZXJlZCBsaXN0ZW5lcnMuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUubGlzdGVuZXJzID0gZnVuY3Rpb24gbGlzdGVuZXJzKGV2ZW50KSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50XG4gICAgLCBoYW5kbGVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmICghaGFuZGxlcnMpIHJldHVybiBbXTtcbiAgaWYgKGhhbmRsZXJzLmZuKSByZXR1cm4gW2hhbmRsZXJzLmZuXTtcblxuICBmb3IgKHZhciBpID0gMCwgbCA9IGhhbmRsZXJzLmxlbmd0aCwgZWUgPSBuZXcgQXJyYXkobCk7IGkgPCBsOyBpKyspIHtcbiAgICBlZVtpXSA9IGhhbmRsZXJzW2ldLmZuO1xuICB9XG5cbiAgcmV0dXJuIGVlO1xufTtcblxuLyoqXG4gKiBSZXR1cm4gdGhlIG51bWJlciBvZiBsaXN0ZW5lcnMgbGlzdGVuaW5nIHRvIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge051bWJlcn0gVGhlIG51bWJlciBvZiBsaXN0ZW5lcnMuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUubGlzdGVuZXJDb3VudCA9IGZ1bmN0aW9uIGxpc3RlbmVyQ291bnQoZXZlbnQpIHtcbiAgdmFyIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnRcbiAgICAsIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmICghbGlzdGVuZXJzKSByZXR1cm4gMDtcbiAgaWYgKGxpc3RlbmVycy5mbikgcmV0dXJuIDE7XG4gIHJldHVybiBsaXN0ZW5lcnMubGVuZ3RoO1xufTtcblxuLyoqXG4gKiBDYWxscyBlYWNoIG9mIHRoZSBsaXN0ZW5lcnMgcmVnaXN0ZXJlZCBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcmV0dXJucyB7Qm9vbGVhbn0gYHRydWVgIGlmIHRoZSBldmVudCBoYWQgbGlzdGVuZXJzLCBlbHNlIGBmYWxzZWAuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuZW1pdCA9IGZ1bmN0aW9uIGVtaXQoZXZlbnQsIGExLCBhMiwgYTMsIGE0LCBhNSkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcblxuICBpZiAoIXRoaXMuX2V2ZW50c1tldnRdKSByZXR1cm4gZmFsc2U7XG5cbiAgdmFyIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdXG4gICAgLCBsZW4gPSBhcmd1bWVudHMubGVuZ3RoXG4gICAgLCBhcmdzXG4gICAgLCBpO1xuXG4gIGlmIChsaXN0ZW5lcnMuZm4pIHtcbiAgICBpZiAobGlzdGVuZXJzLm9uY2UpIHRoaXMucmVtb3ZlTGlzdGVuZXIoZXZlbnQsIGxpc3RlbmVycy5mbiwgdW5kZWZpbmVkLCB0cnVlKTtcblxuICAgIHN3aXRjaCAobGVuKSB7XG4gICAgICBjYXNlIDE6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCksIHRydWU7XG4gICAgICBjYXNlIDI6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEpLCB0cnVlO1xuICAgICAgY2FzZSAzOiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiksIHRydWU7XG4gICAgICBjYXNlIDQ6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyLCBhMyksIHRydWU7XG4gICAgICBjYXNlIDU6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyLCBhMywgYTQpLCB0cnVlO1xuICAgICAgY2FzZSA2OiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiwgYTMsIGE0LCBhNSksIHRydWU7XG4gICAgfVxuXG4gICAgZm9yIChpID0gMSwgYXJncyA9IG5ldyBBcnJheShsZW4gLTEpOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgIGFyZ3NbaSAtIDFdID0gYXJndW1lbnRzW2ldO1xuICAgIH1cblxuICAgIGxpc3RlbmVycy5mbi5hcHBseShsaXN0ZW5lcnMuY29udGV4dCwgYXJncyk7XG4gIH0gZWxzZSB7XG4gICAgdmFyIGxlbmd0aCA9IGxpc3RlbmVycy5sZW5ndGhcbiAgICAgICwgajtcblxuICAgIGZvciAoaSA9IDA7IGkgPCBsZW5ndGg7IGkrKykge1xuICAgICAgaWYgKGxpc3RlbmVyc1tpXS5vbmNlKSB0aGlzLnJlbW92ZUxpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnNbaV0uZm4sIHVuZGVmaW5lZCwgdHJ1ZSk7XG5cbiAgICAgIHN3aXRjaCAobGVuKSB7XG4gICAgICAgIGNhc2UgMTogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQpOyBicmVhaztcbiAgICAgICAgY2FzZSAyOiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCwgYTEpOyBicmVhaztcbiAgICAgICAgY2FzZSAzOiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCwgYTEsIGEyKTsgYnJlYWs7XG4gICAgICAgIGNhc2UgNDogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQsIGExLCBhMiwgYTMpOyBicmVhaztcbiAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICBpZiAoIWFyZ3MpIGZvciAoaiA9IDEsIGFyZ3MgPSBuZXcgQXJyYXkobGVuIC0xKTsgaiA8IGxlbjsgaisrKSB7XG4gICAgICAgICAgICBhcmdzW2ogLSAxXSA9IGFyZ3VtZW50c1tqXTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICBsaXN0ZW5lcnNbaV0uZm4uYXBwbHkobGlzdGVuZXJzW2ldLmNvbnRleHQsIGFyZ3MpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJldHVybiB0cnVlO1xufTtcblxuLyoqXG4gKiBBZGQgYSBsaXN0ZW5lciBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IFtjb250ZXh0PXRoaXNdIFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vbiA9IGZ1bmN0aW9uIG9uKGV2ZW50LCBmbiwgY29udGV4dCkge1xuICByZXR1cm4gYWRkTGlzdGVuZXIodGhpcywgZXZlbnQsIGZuLCBjb250ZXh0LCBmYWxzZSk7XG59O1xuXG4vKipcbiAqIEFkZCBhIG9uZS10aW1lIGxpc3RlbmVyIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEBwYXJhbSB7RnVuY3Rpb259IGZuIFRoZSBsaXN0ZW5lciBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gW2NvbnRleHQ9dGhpc10gVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLm9uY2UgPSBmdW5jdGlvbiBvbmNlKGV2ZW50LCBmbiwgY29udGV4dCkge1xuICByZXR1cm4gYWRkTGlzdGVuZXIodGhpcywgZXZlbnQsIGZuLCBjb250ZXh0LCB0cnVlKTtcbn07XG5cbi8qKlxuICogUmVtb3ZlIHRoZSBsaXN0ZW5lcnMgb2YgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBPbmx5IHJlbW92ZSB0aGUgbGlzdGVuZXJzIHRoYXQgbWF0Y2ggdGhpcyBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gY29udGV4dCBPbmx5IHJlbW92ZSB0aGUgbGlzdGVuZXJzIHRoYXQgaGF2ZSB0aGlzIGNvbnRleHQuXG4gKiBAcGFyYW0ge0Jvb2xlYW59IG9uY2UgT25seSByZW1vdmUgb25lLXRpbWUgbGlzdGVuZXJzLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLnJlbW92ZUxpc3RlbmVyID0gZnVuY3Rpb24gcmVtb3ZlTGlzdGVuZXIoZXZlbnQsIGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuXG4gIGlmICghdGhpcy5fZXZlbnRzW2V2dF0pIHJldHVybiB0aGlzO1xuICBpZiAoIWZuKSB7XG4gICAgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICAgIHJldHVybiB0aGlzO1xuICB9XG5cbiAgdmFyIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmIChsaXN0ZW5lcnMuZm4pIHtcbiAgICBpZiAoXG4gICAgICBsaXN0ZW5lcnMuZm4gPT09IGZuICYmXG4gICAgICAoIW9uY2UgfHwgbGlzdGVuZXJzLm9uY2UpICYmXG4gICAgICAoIWNvbnRleHQgfHwgbGlzdGVuZXJzLmNvbnRleHQgPT09IGNvbnRleHQpXG4gICAgKSB7XG4gICAgICBjbGVhckV2ZW50KHRoaXMsIGV2dCk7XG4gICAgfVxuICB9IGVsc2Uge1xuICAgIGZvciAodmFyIGkgPSAwLCBldmVudHMgPSBbXSwgbGVuZ3RoID0gbGlzdGVuZXJzLmxlbmd0aDsgaSA8IGxlbmd0aDsgaSsrKSB7XG4gICAgICBpZiAoXG4gICAgICAgIGxpc3RlbmVyc1tpXS5mbiAhPT0gZm4gfHxcbiAgICAgICAgKG9uY2UgJiYgIWxpc3RlbmVyc1tpXS5vbmNlKSB8fFxuICAgICAgICAoY29udGV4dCAmJiBsaXN0ZW5lcnNbaV0uY29udGV4dCAhPT0gY29udGV4dClcbiAgICAgICkge1xuICAgICAgICBldmVudHMucHVzaChsaXN0ZW5lcnNbaV0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vXG4gICAgLy8gUmVzZXQgdGhlIGFycmF5LCBvciByZW1vdmUgaXQgY29tcGxldGVseSBpZiB3ZSBoYXZlIG5vIG1vcmUgbGlzdGVuZXJzLlxuICAgIC8vXG4gICAgaWYgKGV2ZW50cy5sZW5ndGgpIHRoaXMuX2V2ZW50c1tldnRdID0gZXZlbnRzLmxlbmd0aCA9PT0gMSA/IGV2ZW50c1swXSA6IGV2ZW50cztcbiAgICBlbHNlIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgfVxuXG4gIHJldHVybiB0aGlzO1xufTtcblxuLyoqXG4gKiBSZW1vdmUgYWxsIGxpc3RlbmVycywgb3IgdGhvc2Ugb2YgdGhlIHNwZWNpZmllZCBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gW2V2ZW50XSBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVBbGxMaXN0ZW5lcnMgPSBmdW5jdGlvbiByZW1vdmVBbGxMaXN0ZW5lcnMoZXZlbnQpIHtcbiAgdmFyIGV2dDtcblxuICBpZiAoZXZlbnQpIHtcbiAgICBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuICAgIGlmICh0aGlzLl9ldmVudHNbZXZ0XSkgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICB9IGVsc2Uge1xuICAgIHRoaXMuX2V2ZW50cyA9IG5ldyBFdmVudHMoKTtcbiAgICB0aGlzLl9ldmVudHNDb3VudCA9IDA7XG4gIH1cblxuICByZXR1cm4gdGhpcztcbn07XG5cbi8vXG4vLyBBbGlhcyBtZXRob2RzIG5hbWVzIGJlY2F1c2UgcGVvcGxlIHJvbGwgbGlrZSB0aGF0LlxuLy9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUub2ZmID0gRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVMaXN0ZW5lcjtcbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuYWRkTGlzdGVuZXIgPSBFdmVudEVtaXR0ZXIucHJvdG90eXBlLm9uO1xuXG4vL1xuLy8gRXhwb3NlIHRoZSBwcmVmaXguXG4vL1xuRXZlbnRFbWl0dGVyLnByZWZpeGVkID0gcHJlZml4O1xuXG4vL1xuLy8gQWxsb3cgYEV2ZW50RW1pdHRlcmAgdG8gYmUgaW1wb3J0ZWQgYXMgbW9kdWxlIG5hbWVzcGFjZS5cbi8vXG5FdmVudEVtaXR0ZXIuRXZlbnRFbWl0dGVyID0gRXZlbnRFbWl0dGVyO1xuXG4vL1xuLy8gRXhwb3NlIHRoZSBtb2R1bGUuXG4vL1xuaWYgKCd1bmRlZmluZWQnICE9PSB0eXBlb2YgbW9kdWxlKSB7XG4gIG1vZHVsZS5leHBvcnRzID0gRXZlbnRFbWl0dGVyO1xufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCBFdmVudEVtaXR0ZXIgZnJvbSAnZXZlbnRlbWl0dGVyMyc7XG5pbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSwgcmVnaXN0ZXJBdXRvU2F2ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgQmVuY2hTY2VuZSB9IGZyb20gJy4vc2NlbmVzL0JlbmNoU2NlbmUnO1xuaW1wb3J0IHsgTGFiQXVkaW8gfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7IEJlbmNoVUkgfSBmcm9tICcuL3VpJztcbmltcG9ydCB7IFNhdmVEYXRhIH0gZnJvbSAnLi90eXBlcyc7XG5pbXBvcnQgeyBUUkFDS1MgfSBmcm9tICcuL3RyYWNrcyc7XG5cbmNvbnN0IERFRkFVTFRfU0FWRTogU2F2ZURhdGEgPSB7XG4gIHNjaGVtYVZlcnNpb246IDEsXG4gIHVubG9ja2VkVHJhY2s6IDAsXG4gIGN1cnJlbnRUcmFjazogMCxcbiAgcmVjb3Jkczoge30sXG4gIHRvdGFsU2NvcmU6IDAsXG59O1xuXG5mdW5jdGlvbiBlbmFibGVUaWxlU3ByaXRlSGFyZHdhcmVSZXBlYXQoZ2FtZTogUGhhc2VyLkdhbWUpOiB2b2lkIHtcbiAgY29uc3Qgbm9kZXMgPSAoZ2FtZS5yZW5kZXJlciBhcyBhbnkpPy5yZW5kZXJOb2RlcztcbiAgY29uc3Qgc3VibWl0dGVyID0gbm9kZXM/LmdldE5vZGU/LignU3VibWl0dGVyVGlsZVNwcml0ZScpO1xuICBjb25zdCB0ZXh0dXJlciA9IG5vZGVzPy5nZXROb2RlPy4oJ1RleHR1cmVyVGlsZVNwcml0ZScpO1xuICBpZiAoIXN1Ym1pdHRlciB8fCAhdGV4dHVyZXIgfHwgdGV4dHVyZXIuX2h3UmVwZWF0UGF0Y2hlZCkgcmV0dXJuO1xuICB0ZXh0dXJlci5faHdSZXBlYXRQYXRjaGVkID0gdHJ1ZTtcbiAgY29uc3Qgb3JpZ1J1biA9IHRleHR1cmVyLnJ1bjtcbiAgdGV4dHVyZXIucnVuID0gZnVuY3Rpb24gKHRoaXM6IGFueSwgY3R4OiBhbnksIGdvOiBhbnksIGVsOiBhbnkpIHtcbiAgICBvcmlnUnVuLmNhbGwodGhpcywgY3R4LCBnbywgZWwpO1xuICAgIGNvbnN0IGYgPSB0aGlzLmZyYW1lO1xuICAgIGNvbnN0IGdsVGV4ID0gZj8uc291cmNlPy5nbFRleHR1cmU7XG4gICAgY29uc3QgaHdSZXBlYXQgPVxuICAgICAgIWdvLmlzQ3JvcHBlZCAmJlxuICAgICAgZ2xUZXg/LndyYXBTID09PSBQaGFzZXIuVGV4dHVyZXMuV3JhcE1vZGUuUkVQRUFUICYmXG4gICAgICBnbFRleD8ud3JhcFQgPT09IFBoYXNlci5UZXh0dXJlcy5XcmFwTW9kZS5SRVBFQVQgJiZcbiAgICAgIGYudTAgPT09IDAgJiZcbiAgICAgIGYudjAgPT09IDEgJiZcbiAgICAgIGYudTEgPT09IDEgJiZcbiAgICAgIGYudjEgPT09IDA7XG4gICAgc3VibWl0dGVyLl9yZW5kZXJPcHRpb25zLndyYXBGcmFtZSA9ICFod1JlcGVhdDtcbiAgICBpZiAoaHdSZXBlYXQpIHtcbiAgICAgIGNvbnN0IHEgPSB0aGlzLnV2TWF0cml4LnF1YWQ7XG4gICAgICBxWzFdID0gMSAtIHFbMV07XG4gICAgICBxWzNdID0gMSAtIHFbM107XG4gICAgICBxWzVdID0gMSAtIHFbNV07XG4gICAgICBxWzddID0gMSAtIHFbN107XG4gICAgfVxuICB9O1xufVxuXG5mdW5jdGlvbiBoeWRyYXRlU2F2ZShyYXc6IFBhcnRpYWw8U2F2ZURhdGE+IHwgbnVsbCB8IHVuZGVmaW5lZCk6IFNhdmVEYXRhIHtcbiAgaWYgKCFyYXcgfHwgdHlwZW9mIHJhdyAhPT0gJ29iamVjdCcpIHJldHVybiBzdHJ1Y3R1cmVkQ2xvbmUoREVGQVVMVF9TQVZFKTtcbiAgY29uc3QgY3VycmVudFRyYWNrID1cbiAgICBOdW1iZXIuaXNGaW5pdGUocmF3LmN1cnJlbnRUcmFjaykgJiYgcmF3LmN1cnJlbnRUcmFjayEgPj0gMCAmJiByYXcuY3VycmVudFRyYWNrISA8IFRSQUNLUy5sZW5ndGhcbiAgICAgID8gTWF0aC5mbG9vcihyYXcuY3VycmVudFRyYWNrISlcbiAgICAgIDogMDtcbiAgY29uc3QgdW5sb2NrZWRUcmFjayA9XG4gICAgTnVtYmVyLmlzRmluaXRlKHJhdy51bmxvY2tlZFRyYWNrKSAmJiByYXcudW5sb2NrZWRUcmFjayEgPj0gMCAmJiByYXcudW5sb2NrZWRUcmFjayEgPCBUUkFDS1MubGVuZ3RoXG4gICAgICA/IE1hdGguZmxvb3IocmF3LnVubG9ja2VkVHJhY2shKVxuICAgICAgOiAwO1xuICByZXR1cm4ge1xuICAgIHNjaGVtYVZlcnNpb246IDEsXG4gICAgdW5sb2NrZWRUcmFjayxcbiAgICBjdXJyZW50VHJhY2ssXG4gICAgcmVjb3JkczogcmF3LnJlY29yZHMgJiYgdHlwZW9mIHJhdy5yZWNvcmRzID09PSAnb2JqZWN0JyA/IHsgLi4ucmF3LnJlY29yZHMgfSA6IHt9LFxuICAgIHRvdGFsU2NvcmU6IE51bWJlci5pc0Zpbml0ZShyYXcudG90YWxTY29yZSkgPyByYXcudG90YWxTY29yZSEgOiAwLFxuICB9O1xufVxuXG5hc3luYyBmdW5jdGlvbiBib290KCk6IFByb21pc2U8dm9pZD4ge1xuICAvLyBXYWl0IGZvciBidW5kbGVkIE9GTCBmb250cyBiZWZvcmUgcmVuZGVyaW5nIGNhbnZhcyB0ZXh0XG4gIGlmIChkb2N1bWVudC5mb250cz8ucmVhZHkpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgUHJvbWlzZS5yYWNlKFtcbiAgICAgICAgZG9jdW1lbnQuZm9udHMucmVhZHksXG4gICAgICAgIG5ldyBQcm9taXNlPHZvaWQ+KChyZXNvbHZlKSA9PiBzZXRUaW1lb3V0KHJlc29sdmUsIDEyMDApKSxcbiAgICAgIF0pO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gcHJvY2VlZCB3aXRoIGZhbGxiYWNrIGZvbnQgbWV0cmljc1xuICAgIH1cbiAgfVxuXG4gIGNvbnN0IHJhd1NhdmUgPSBhd2FpdCBsb2FkU3RhdGU8U2F2ZURhdGE+KCdwaWRfYmVuY2hfc2F2ZV92MScsIERFRkFVTFRfU0FWRSk7XG4gIGNvbnN0IHNhdmVEYXRhID0gaHlkcmF0ZVNhdmUocmF3U2F2ZSk7XG5cbiAgY29uc3QgYnVzID0gbmV3IEV2ZW50RW1pdHRlcigpO1xuICBjb25zdCBhdWRpbyA9IG5ldyBMYWJBdWRpbygpO1xuICB2b2lkIGF1ZGlvLnByZWxvYWQoKTtcblxuICBjb25zdCBiZW5jaFNjZW5lID0gbmV3IEJlbmNoU2NlbmUoKTtcbiAgbGV0IHVpOiBCZW5jaFVJIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3QgcGVyc2lzdFNhdmUgPSAoKSA9PiB7XG4gICAgdm9pZCBzYXZlU3RhdGUoJ3BpZF9iZW5jaF9zYXZlX3YxJywgc2F2ZURhdGEpO1xuICB9O1xuXG4gIHJlZ2lzdGVyQXV0b1NhdmUoXG4gICAgKCkgPT4gKHtcbiAgICAgIHBpZF9iZW5jaF9zYXZlX3YxOiB7XG4gICAgICAgIC4uLnNhdmVEYXRhLFxuICAgICAgICBjdXJyZW50VHJhY2s6IGJlbmNoU2NlbmUudHJhY2tJbmRleCxcbiAgICAgICAgdG90YWxTY29yZTogTWF0aC5tYXgoc2F2ZURhdGEudG90YWxTY29yZSwgYmVuY2hTY2VuZS50b3RhbFNjb3JlKSxcbiAgICAgIH0sXG4gICAgfSksXG4gICAgeyBpbnRlcnZhbE1zOiAxNTAwMCB9XG4gICk7XG5cbiAgY29uc3QgY29udGFpbmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhbWUtY29udGFpbmVyJykhO1xuXG4gIGNvbnN0IGdhbWUgPSBuZXcgUGhhc2VyLkdhbWUoe1xuICAgIHR5cGU6IFBoYXNlci5BVVRPLFxuICAgIHBhcmVudDogY29udGFpbmVyLFxuICAgIGJhY2tncm91bmRDb2xvcjogJyMwNTBhMTQnLFxuICAgIHNjYWxlOiB7XG4gICAgICBtb2RlOiBQaGFzZXIuU2NhbGUuUkVTSVpFLFxuICAgICAgd2lkdGg6IHdpbmRvdy5pbm5lcldpZHRoLFxuICAgICAgaGVpZ2h0OiB3aW5kb3cuaW5uZXJIZWlnaHQsXG4gICAgfSxcbiAgICByZW5kZXI6IHtcbiAgICAgIGFudGlhbGlhczogdHJ1ZSxcbiAgICAgIG1pcG1hcEZpbHRlcjogJ0xJTkVBUl9NSVBNQVBfTElORUFSJyxcbiAgICB9LFxuICAgIGNhbGxiYWNrczoge1xuICAgICAgcG9zdEJvb3Q6IChnKSA9PiB7XG4gICAgICAgIGVuYWJsZVRpbGVTcHJpdGVIYXJkd2FyZVJlcGVhdChnKTtcbiAgICAgICAgZy5jYW52YXM/LmFkZEV2ZW50TGlzdGVuZXIoJ3dlYmdsY29udGV4dGxvc3QnLCAoZXYpID0+IHtcbiAgICAgICAgICBldi5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB9KTtcbiAgICAgIH0sXG4gICAgfSxcbiAgICBzY2VuZTogW2JlbmNoU2NlbmVdLFxuICB9KTtcblxuICAvLyBTdGFydCBCZW5jaFNjZW5lIHdpdGggaW5qZWN0ZWQgZGVwZW5kZW5jaWVzXG4gIGdhbWUuc2NlbmUuc3RhcnQoJ0JlbmNoU2NlbmUnLCB7XG4gICAgYnVzLFxuICAgIGF1ZGlvLFxuICAgIHRyYWNrSW5kZXg6IHNhdmVEYXRhLmN1cnJlbnRUcmFjayxcbiAgICB0b3RhbFNjb3JlOiBzYXZlRGF0YS50b3RhbFNjb3JlLFxuICB9KTtcblxuICAvLyBFbmFibGUgdGl0bGUgQ1RBIG9ubHkgYWZ0ZXIgQmVuY2hTY2VuZSBmaW5pc2hlcyBjcmVhdGUoKVxuICBjb25zdCBzdGFydEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhcnQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudCB8IG51bGw7XG4gIGlmIChzdGFydEJ0bikgc3RhcnRCdG4uZGlzYWJsZWQgPSB0cnVlO1xuXG4gIGJ1cy5vbmNlKCdzY2VuZTpyZWFkeScsICgpID0+IHtcbiAgICB1aSA9IG5ldyBCZW5jaFVJKGJlbmNoU2NlbmUsIGJ1cywgc2F2ZURhdGEsIHBlcnNpc3RTYXZlKTtcbiAgICBpZiAoc3RhcnRCdG4pIHN0YXJ0QnRuLmRpc2FibGVkID0gZmFsc2U7XG4gIH0pO1xuXG4gIC8vIEV4cG9zZSBkZXRlcm1pbmlzdGljIHdpbmRvdy5nYW1lIGhhbmRsZSBmb3IgcGYtaW5zcGVjdCAvIHBmLXBsYXl0ZXN0XG4gIHdpbmRvdy5nYW1lID0ge1xuICAgIGdldCBzdGF0ZSgpIHtcbiAgICAgIGNvbnN0IG0gPSBiZW5jaFNjZW5lLnNpbT8uZ2V0TWV0cmljcygpO1xuICAgICAgY29uc3QgdHJrID0gVFJBQ0tTW2JlbmNoU2NlbmUudHJhY2tJbmRleF0gPz8gVFJBQ0tTWzBdO1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgc2NyZWVuOiBiZW5jaFNjZW5lLnNjcmVlbixcbiAgICAgICAgc2NvcmU6IGJlbmNoU2NlbmUudG90YWxTY29yZSxcbiAgICAgICAgbGl2ZXM6IDEsXG4gICAgICAgIHRyYWNrSW5kZXg6IGJlbmNoU2NlbmUudHJhY2tJbmRleCxcbiAgICAgICAgdHJhY2tOYW1lOiB0cmsubmFtZSxcbiAgICAgICAgZmluZU1vZGU6IGJlbmNoU2NlbmUuZmluZU1vZGUsXG4gICAgICAgIGdhaW5zOiBiZW5jaFNjZW5lLnNpbSA/IHsgLi4uYmVuY2hTY2VuZS5zaW0uZ2FpbnMgfSA6IHsgLi4udHJrLmluaXRpYWxHYWlucyB9LFxuICAgICAgICBlcnJvcjogbSA/IE51bWJlcihtLmVycm9yLnRvRml4ZWQoMikpIDogMCxcbiAgICAgICAgc3RhdHVzOiBtID8gbS5zdGF0dXMgOiAnc2V0dGxpbmcnLFxuICAgICAgICBsb2NrUHJvZ3Jlc3M6IG0gPyBOdW1iZXIobS5sb2NrUHJvZ3Jlc3MudG9GaXhlZCgzKSkgOiAwLFxuICAgICAgICBwYXNzZWQ6IG0gPyBtLnBhc3NlZCA6IGZhbHNlLFxuICAgICAgICBwbGF5ZXI6IHtcbiAgICAgICAgICB4OiBtID8gTnVtYmVyKG0ueC50b0ZpeGVkKDEpKSA6IDAsXG4gICAgICAgICAgeTogbSA/IE51bWJlcihtLnkudG9GaXhlZCgxKSkgOiAwLFxuICAgICAgICAgIHZ5OiBtID8gTnVtYmVyKG0udnkudG9GaXhlZCgxKSkgOiAwLFxuICAgICAgICAgIGFuZ2xlOiBtID8gTnVtYmVyKG0uYW5nbGUudG9GaXhlZCgzKSkgOiAwLFxuICAgICAgICB9LFxuICAgICAgfTtcbiAgICB9LFxuICAgIHNpbShzZWNvbmRzOiBudW1iZXIpIHtcbiAgICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5yb3VuZChzZWNvbmRzICogNjApKTtcbiAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgIGJlbmNoU2NlbmUuc3RlcFNpbXVsYXRpb24oZHQpO1xuICAgICAgfVxuICAgIH0sXG4gICAgcGF1c2UoKSB7XG4gICAgICBiZW5jaFNjZW5lLnBhdXNlZCA9IHRydWU7XG4gICAgfSxcbiAgICByZXN1bWUoKSB7XG4gICAgICBiZW5jaFNjZW5lLnBhdXNlZCA9IGZhbHNlO1xuICAgIH0sXG4gICAgc3RhcnRHYW1lKCkge1xuICAgICAgYmVuY2hTY2VuZS5zdGFydEdhbWUoKTtcbiAgICB9LFxuICAgIHNlbGVjdFRyYWNrKGluZGV4OiBudW1iZXIpIHtcbiAgICAgIGJlbmNoU2NlbmUuc2VsZWN0VHJhY2soaW5kZXgsIGZhbHNlKTtcbiAgICB9LFxuICAgIHJlc2V0VHJhY2soKSB7XG4gICAgICBiZW5jaFNjZW5lLnJlc2V0VHJhY2soZmFsc2UpO1xuICAgIH0sXG4gICAgc2V0R2FpbnMocGFydGlhbCkge1xuICAgICAgYmVuY2hTY2VuZS5zZXRHYWlucyhwYXJ0aWFsKTtcbiAgICB9LFxuICAgIHRvZ2dsZUZpbmUoZm9yY2U/OiBib29sZWFuKSB7XG4gICAgICBjb25zdCBuZXh0ID0gdHlwZW9mIGZvcmNlID09PSAnYm9vbGVhbicgPyBmb3JjZSA6ICFiZW5jaFNjZW5lLmZpbmVNb2RlO1xuICAgICAgaWYgKHVpKSB7XG4gICAgICAgIHVpLnNldEZpbmVNb2RlKG5leHQpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYmVuY2hTY2VuZS5maW5lTW9kZSA9IG5leHQ7XG4gICAgICB9XG4gICAgfSxcbiAgfTtcbn1cblxudm9pZCBib290KCk7XG4iLCAiaW1wb3J0IEV2ZW50RW1pdHRlciBmcm9tICcuL2luZGV4LmpzJ1xuXG5leHBvcnQgeyBFdmVudEVtaXR0ZXIgfVxuZXhwb3J0IGRlZmF1bHQgRXZlbnRFbWl0dGVyXG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IEV2ZW50RW1pdHRlciBmcm9tICdldmVudGVtaXR0ZXIzJztcbmltcG9ydCB7IFBpZFNpbXVsYXRpb24sIGNsYW1wIH0gZnJvbSAnLi4vcGlkJztcbmltcG9ydCB7IFRSQUNLUyB9IGZyb20gJy4uL3RyYWNrcyc7XG5pbXBvcnQgeyBMYWJBdWRpbyB9IGZyb20gJy4uL2F1ZGlvJztcbmltcG9ydCB7IFBpZEdhaW5zLCBTY3JlZW5TdGF0ZSwgU2ltTWV0cmljcywgV2F2ZVN0YXR1cyB9IGZyb20gJy4uL3R5cGVzJztcblxuaW50ZXJmYWNlIFJlY3Qge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdzogbnVtYmVyO1xuICBoOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBTcGFyayB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB2eDogbnVtYmVyO1xuICB2eTogbnVtYmVyO1xuICBsaWZlOiBudW1iZXI7XG4gIG1heExpZmU6IG51bWJlcjtcbiAgY29sb3I6IG51bWJlcjtcbn1cblxuY29uc3QgQ09MT1JfUkVEID0gMHhmZjJhNTU7XG5jb25zdCBDT0xPUl9BTUJFUiA9IDB4ZmZiMDIwO1xuY29uc3QgQ09MT1JfQ1lBTiA9IDB4MDBmNWEwO1xuY29uc3QgQ09MT1JfTElORSA9IDB4MzhlOGZmO1xuY29uc3QgQ09MT1JfU0xJQ0sgPSAweDRkZDJmZjtcblxuZnVuY3Rpb24gc3RhdHVzQ29sb3Ioc3RhdHVzOiBXYXZlU3RhdHVzKTogbnVtYmVyIHtcbiAgaWYgKHN0YXR1cyA9PT0gJ29zY2lsbGF0aW5nJykgcmV0dXJuIENPTE9SX1JFRDtcbiAgaWYgKHN0YXR1cyA9PT0gJ3NldHRsZWQnKSByZXR1cm4gQ09MT1JfQ1lBTjtcbiAgcmV0dXJuIENPTE9SX0FNQkVSO1xufVxuXG5leHBvcnQgY2xhc3MgQmVuY2hTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHB1YmxpYyBzaW0hOiBQaWRTaW11bGF0aW9uO1xuICBwdWJsaWMgYnVzITogRXZlbnRFbWl0dGVyO1xuICBwdWJsaWMgYXVkaW8hOiBMYWJBdWRpbztcblxuICBwdWJsaWMgc2NyZWVuOiBTY3JlZW5TdGF0ZSA9ICd0aXRsZSc7XG4gIHB1YmxpYyB0cmFja0luZGV4ID0gMDtcbiAgcHVibGljIHBhdXNlZCA9IGZhbHNlO1xuICBwdWJsaWMgZmluZU1vZGUgPSBmYWxzZTtcbiAgcHVibGljIHRvdGFsU2NvcmUgPSAwO1xuXG4gIHByaXZhdGUgZmxvb3JUaWxlITogUGhhc2VyLkdhbWVPYmplY3RzLlRpbGVTcHJpdGU7XG4gIHByaXZhdGUgZmxvb3JUaW50T3ZlcmxheSE6IFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGU7XG4gIHByaXZhdGUgdHJhY2tHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgZnhHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgc2NvcGVHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgcm9ib3RTaGFkb3chOiBQaGFzZXIuR2FtZU9iamVjdHMuRWxsaXBzZTtcbiAgcHJpdmF0ZSByb2JvdFNwcml0ZSE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcblxuICBwcml2YXRlIHNjb3BlVGl0bGVUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgc2NvcGVTdGF0dXNUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgc2NvcGVFcnJUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgc2NvcGVPdlRleHQhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBzY29wZVBpZExhYmVsczogUGhhc2VyLkdhbWVPYmplY3RzLlRleHRbXSA9IFtdO1xuICBwcml2YXRlIHRyYWNrVGFnVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIHNsaWNrV2FyblRleHQhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcblxuICBwcml2YXRlIHRyYWNrUmVjdDogUmVjdCA9IHsgeDogMCwgeTogNTQsIHc6IDEyODAsIGg6IDMyMCB9O1xuICBwcml2YXRlIHNjb3BlUmVjdDogUmVjdCA9IHsgeDogMTYsIHk6IDM4NiwgdzogMTI0OCwgaDogMTc1IH07XG4gIHByaXZhdGUgc2lkZUJ5U2lkZSA9IGZhbHNlO1xuICBwcml2YXRlIHRyYWNrU2NhbGVZID0gMTtcblxuICBwcml2YXRlIHNwYXJrczogU3BhcmtbXSA9IFtdO1xuICBwcml2YXRlIHVpRW1pdEFjY3VtID0gMDtcbiAgcHJpdmF0ZSB3aW5kUGhhc2UgPSAwO1xuICBwcml2YXRlIHJlc2l6ZUhhbmRsZXI/OiAoZ2FtZVNpemU6IFBoYXNlci5TdHJ1Y3RzLlNpemUpID0+IHZvaWQ7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgc3VwZXIoeyBrZXk6ICdCZW5jaFNjZW5lJyB9KTtcbiAgfVxuXG4gIGluaXQoZGF0YT86IHsgYnVzPzogRXZlbnRFbWl0dGVyOyBhdWRpbz86IExhYkF1ZGlvOyB0cmFja0luZGV4PzogbnVtYmVyOyB0b3RhbFNjb3JlPzogbnVtYmVyIH0pOiB2b2lkIHtcbiAgICBpZiAoZGF0YT8uYnVzKSB0aGlzLmJ1cyA9IGRhdGEuYnVzO1xuICAgIGlmIChkYXRhPy5hdWRpbykgdGhpcy5hdWRpbyA9IGRhdGEuYXVkaW87XG4gICAgaWYgKHR5cGVvZiBkYXRhPy50cmFja0luZGV4ID09PSAnbnVtYmVyJykge1xuICAgICAgdGhpcy50cmFja0luZGV4ID0gY2xhbXAoTWF0aC5mbG9vcihkYXRhLnRyYWNrSW5kZXgpLCAwLCBUUkFDS1MubGVuZ3RoIC0gMSk7XG4gICAgfVxuICAgIGlmICh0eXBlb2YgZGF0YT8udG90YWxTY29yZSA9PT0gJ251bWJlcicpIHtcbiAgICAgIHRoaXMudG90YWxTY29yZSA9IGRhdGEudG90YWxTY29yZTtcbiAgICB9XG4gICAgdGhpcy5wYXVzZWQgPSBmYWxzZTtcbiAgICB0aGlzLnNwYXJrcyA9IFtdO1xuICAgIHRoaXMudWlFbWl0QWNjdW0gPSAwO1xuICAgIHRoaXMud2luZFBoYXNlID0gMDtcbiAgfVxuXG4gIHByZWxvYWQoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnRleHR1cmVzLmV4aXN0cygnbGFiX2Zsb29yJykpIHtcbiAgICAgIHRoaXMubG9hZC5pbWFnZSgnbGFiX2Zsb29yJywgJ2Fzc2V0cy9iYWNrZ3JvdW5kcy9sYWJfZmxvb3JfdGlsZS5wbmcnKTtcbiAgICB9XG4gICAgaWYgKCF0aGlzLnRleHR1cmVzLmV4aXN0cygnZGVsaXZlcnlfcm9ib3QnKSkge1xuICAgICAgdGhpcy5sb2FkLmltYWdlKCdkZWxpdmVyeV9yb2JvdCcsICdhc3NldHMvc3ByaXRlcy9kZWxpdmVyeV9yb2JvdC5wbmcnKTtcbiAgICB9XG4gIH1cblxuICBjcmVhdGUoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmJ1cykgdGhpcy5idXMgPSBuZXcgRXZlbnRFbWl0dGVyKCk7XG4gICAgaWYgKCF0aGlzLmF1ZGlvKSB0aGlzLmF1ZGlvID0gbmV3IExhYkF1ZGlvKCk7XG5cbiAgICB0aGlzLnNpbSA9IG5ldyBQaWRTaW11bGF0aW9uKFRSQUNLU1t0aGlzLnRyYWNrSW5kZXhdKTtcblxuICAgIC8vIFJlcGVhdGluZyBsYWIgZmxvb3IgdGlsZVxuICAgIHRoaXMuZmxvb3JUaWxlID0gdGhpcy5hZGQudGlsZVNwcml0ZSgwLCAwLCB0aGlzLnNjYWxlLndpZHRoLCB0aGlzLnNjYWxlLmhlaWdodCwgJ2xhYl9mbG9vcicpO1xuICAgIHRoaXMuZmxvb3JUaWxlLnNldE9yaWdpbigwLCAwKTtcbiAgICB0aGlzLmZsb29yVGlsZS5zZXRUaW50KDB4NmU4NWEwKTtcbiAgICB0aGlzLmZsb29yVGlsZS5zZXREZXB0aCgwKTtcblxuICAgIC8vIFN1YnRsZSBkYXJrIGJsdWVwcmludCB3YXNoIG92ZXIgZmxvb3Igc28gbmVvbiBsaW5lcyBwb3BcbiAgICB0aGlzLmZsb29yVGludE92ZXJsYXkgPSB0aGlzLmFkZC5yZWN0YW5nbGUoMCwgMCwgdGhpcy5zY2FsZS53aWR0aCwgdGhpcy5zY2FsZS5oZWlnaHQsIDB4MDYwYzE2LCAwLjUyKTtcbiAgICB0aGlzLmZsb29yVGludE92ZXJsYXkuc2V0T3JpZ2luKDAsIDApO1xuICAgIHRoaXMuZmxvb3JUaW50T3ZlcmxheS5zZXREZXB0aCgxKTtcblxuICAgIC8vIFRyYWNrIHZlY3RvciBncmFwaGljcyAoY2VudGVybGluZSwgdG9sZXJhbmNlIGJhbmQsIHdpbmQsIHNsaWNrIHpvbmVzLCBwYXRoIHRyYWlsKVxuICAgIHRoaXMudHJhY2tHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDIpO1xuXG4gICAgLy8gUm9ib3Qgc2hhZG93ICYgc3ByaXRlXG4gICAgdGhpcy5yb2JvdFNoYWRvdyA9IHRoaXMuYWRkLmVsbGlwc2UoMCwgMCwgNzQsIDQ2LCAweDAwMDAwMCwgMC40NSkuc2V0RGVwdGgoMyk7XG4gICAgdGhpcy5yb2JvdFNwcml0ZSA9IHRoaXMuYWRkLmltYWdlKDAsIDAsICdkZWxpdmVyeV9yb2JvdCcpLnNldE9yaWdpbigwLjUsIDAuNSkuc2V0RGVwdGgoNCk7XG5cbiAgICAvLyBUaHJ1c3RlciAvIHNwYXJrIGVmZmVjdHMgYWJvdmUgcm9ib3RcbiAgICB0aGlzLmZ4R2Z4ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCg1KTtcblxuICAgIC8vIE9zY2lsbG9zY29wZSBncmFwaGljcyBwYW5lbFxuICAgIHRoaXMuc2NvcGVHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDEwKTtcblxuICAgIGNvbnN0IG1vbm9TdHlsZTogUGhhc2VyLlR5cGVzLkdhbWVPYmplY3RzLlRleHQuVGV4dFN0eWxlID0ge1xuICAgICAgZm9udEZhbWlseTogJ1wiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxMnB4JyxcbiAgICAgIGNvbG9yOiAnIzkzYzVmZCcsXG4gICAgfTtcblxuICAgIHRoaXMudHJhY2tUYWdUZXh0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDAsICcnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6ICcxMXB4JyxcbiAgICAgICAgY29sb3I6ICcjNjdlOGY5JyxcbiAgICAgICAgYmFja2dyb3VuZENvbG9yOiAncmdiYSg2LCAxMywgMjQsIDAuNzIpJyxcbiAgICAgICAgcGFkZGluZzogeyB4OiA2LCB5OiAzIH0sXG4gICAgICB9KVxuICAgICAgLnNldERlcHRoKDEyKTtcblxuICAgIHRoaXMuc2xpY2tXYXJuVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCAnTE9XIEZSSUNUSU9OJywge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJDaGFrcmEgUGV0Y2hcIiwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyM3ZGQzZmMnLFxuICAgICAgICBiYWNrZ3JvdW5kQ29sb3I6ICdyZ2JhKDgsIDMwLCA1NCwgMC44NSknLFxuICAgICAgICBwYWRkaW5nOiB7IHg6IDgsIHk6IDMgfSxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSwgMClcbiAgICAgIC5zZXREZXB0aCgxMilcbiAgICAgIC5zZXRWaXNpYmxlKGZhbHNlKTtcblxuICAgIHRoaXMuc2NvcGVUaXRsZVRleHQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMCwgMCwgJ0xJVkUgRVJST1IgT1NDSUxMT1NDT1BFJywge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJDaGFrcmEgUGV0Y2hcIiwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMTNweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNjYmQ1ZTEnLFxuICAgICAgfSlcbiAgICAgIC5zZXREZXB0aCgxMik7XG5cbiAgICB0aGlzLnNjb3BlU3RhdHVzVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCAnT1NDSUxMQVRJTkcnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6ICcxMXB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmMmE1NScsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigxLCAwKVxuICAgICAgLnNldERlcHRoKDEyKTtcblxuICAgIHRoaXMuc2NvcGVFcnJUZXh0ID0gdGhpcy5hZGQudGV4dCgwLCAwLCAnRVJSOiAwLjAnLCBtb25vU3R5bGUpLnNldERlcHRoKDEyKTtcbiAgICB0aGlzLnNjb3BlT3ZUZXh0ID0gdGhpcy5hZGQudGV4dCgwLCAwLCAnT1ZTOiAwJScsIG1vbm9TdHlsZSkuc2V0RGVwdGgoMTIpO1xuXG4gICAgdGhpcy5zY29wZVBpZExhYmVscyA9IFsnUCcsICdJJywgJ0QnXS5tYXAoKGxhYmVsLCBpZHgpID0+XG4gICAgICB0aGlzLmFkZFxuICAgICAgICAudGV4dCgwLCAwLCBsYWJlbCwge1xuICAgICAgICAgIGZvbnRGYW1pbHk6ICdcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJyxcbiAgICAgICAgICBmb250U2l6ZTogJzExcHgnLFxuICAgICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICAgIGNvbG9yOiBpZHggPT09IDAgPyAnIzIyZDNlZScgOiBpZHggPT09IDEgPyAnI2Y1OWUwYicgOiAnI2E3OGJmYScsXG4gICAgICAgIH0pXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAwKVxuICAgICAgICAuc2V0RGVwdGgoMTIpXG4gICAgKTtcblxuICAgIHRoaXMudXBkYXRlTGF5b3V0KHRoaXMuc2NhbGUud2lkdGgsIHRoaXMuc2NhbGUuaGVpZ2h0KTtcblxuICAgIHRoaXMucmVzaXplSGFuZGxlciA9IChnYW1lU2l6ZTogUGhhc2VyLlN0cnVjdHMuU2l6ZSkgPT4ge1xuICAgICAgdGhpcy51cGRhdGVMYXlvdXQoZ2FtZVNpemUud2lkdGgsIGdhbWVTaXplLmhlaWdodCk7XG4gICAgfTtcbiAgICB0aGlzLnNjYWxlLm9uKCdyZXNpemUnLCB0aGlzLnJlc2l6ZUhhbmRsZXIpO1xuXG4gICAgdGhpcy5ldmVudHMub25jZSgnc2h1dGRvd24nLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5yZXNpemVIYW5kbGVyKSB7XG4gICAgICAgIHRoaXMuc2NhbGUub2ZmKCdyZXNpemUnLCB0aGlzLnJlc2l6ZUhhbmRsZXIpO1xuICAgICAgICB0aGlzLnJlc2l6ZUhhbmRsZXIgPSB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICB0aGlzLmF1ZGlvLnVwZGF0ZU1vdG9ySHVtKDAsIDAsIDAsIGZhbHNlKTtcbiAgICB9KTtcblxuICAgIC8vIFNlZWQgYSBzaG9ydCB3YXJtLXVwIG9uIHRoZSB0aXRsZSBzY3JlZW4gc28gdGhlIGxpdmUgd2F2ZWZvcm0gaXMgYWxyZWFkeSBwdWxzaW5nXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA2NTsgaSsrKSB7XG4gICAgICB0aGlzLnNpbS5zdGVwKDEgLyA2MCwgZmFsc2UpO1xuICAgIH1cblxuICAgIHRoaXMuYnVzLmVtaXQoJ3NjZW5lOnJlYWR5Jyk7XG4gICAgdGhpcy5lbWl0TWV0cmljcygpO1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZUxheW91dCh3OiBudW1iZXIsIGg6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNhZmVXID0gTWF0aC5tYXgoMzIwLCB3KTtcbiAgICBjb25zdCBzYWZlSCA9IE1hdGgubWF4KDI2MCwgaCk7XG5cbiAgICBjb25zdCBpc1Nob3J0TGFuZHNjYXBlID0gc2FmZUggPCA1MDAgJiYgc2FmZVcgPj0gNTgwO1xuICAgIHRoaXMuc2lkZUJ5U2lkZSA9IGlzU2hvcnRMYW5kc2NhcGU7XG5cbiAgICBjb25zdCB0b3BCYXJIID0gaXNTaG9ydExhbmRzY2FwZSA/IDQyIDogNTQ7XG4gICAgY29uc3QgYm90dG9tQmFySCA9IGlzU2hvcnRMYW5kc2NhcGUgPyAxMDQgOiBzYWZlVyA8IDY0MCA/IDE4MiA6IDE0NDtcbiAgICBjb25zdCBwYWQgPSBpc1Nob3J0TGFuZHNjYXBlID8gOCA6IDE0O1xuICAgIGNvbnN0IGF2YWlsSCA9IE1hdGgubWF4KDEyMCwgc2FmZUggLSB0b3BCYXJIIC0gYm90dG9tQmFySCAtIHBhZCAqIDIpO1xuXG4gICAgaWYgKGlzU2hvcnRMYW5kc2NhcGUpIHtcbiAgICAgIGNvbnN0IGdhcCA9IDEwO1xuICAgICAgY29uc3QgdHJhY2tXID0gTWF0aC5mbG9vcigoc2FmZVcgLSBwYWQgKiAyIC0gZ2FwKSAqIDAuNTgpO1xuICAgICAgY29uc3Qgc2NvcGVXID0gc2FmZVcgLSBwYWQgKiAyIC0gZ2FwIC0gdHJhY2tXO1xuICAgICAgdGhpcy50cmFja1JlY3QgPSB7IHg6IHBhZCwgeTogdG9wQmFySCArIHBhZCAqIDAuNSwgdzogdHJhY2tXLCBoOiBhdmFpbEggfTtcbiAgICAgIHRoaXMuc2NvcGVSZWN0ID0geyB4OiBwYWQgKyB0cmFja1cgKyBnYXAsIHk6IHRvcEJhckggKyBwYWQgKiAwLjUsIHc6IHNjb3BlVywgaDogYXZhaWxIIH07XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IGdhcCA9IDEwO1xuICAgICAgY29uc3QgdHJhY2tIID0gTWF0aC5mbG9vcihhdmFpbEggKiAwLjU4KTtcbiAgICAgIGNvbnN0IHNjb3BlSCA9IE1hdGgubWF4KDEwMCwgYXZhaWxIIC0gdHJhY2tIIC0gZ2FwKTtcbiAgICAgIHRoaXMudHJhY2tSZWN0ID0geyB4OiBwYWQsIHk6IHRvcEJhckggKyBwYWQgKiAwLjUsIHc6IHNhZmVXIC0gcGFkICogMiwgaDogdHJhY2tIIH07XG4gICAgICB0aGlzLnNjb3BlUmVjdCA9IHsgeDogcGFkLCB5OiB0aGlzLnRyYWNrUmVjdC55ICsgdHJhY2tIICsgZ2FwLCB3OiBzYWZlVyAtIHBhZCAqIDIsIGg6IHNjb3BlSCB9O1xuICAgIH1cblxuICAgIC8vIFRyYWNrIFkgc2NhbGUgbWFwcyB3b3JsZCBbLTExNSwgKzExNV0gaW50byB0cmFja1JlY3QgaGVpZ2h0IHdpdGggY29tZm9ydGFibGUgcmFpbCBwYWRkaW5nXG4gICAgdGhpcy50cmFja1NjYWxlWSA9IGNsYW1wKCh0aGlzLnRyYWNrUmVjdC5oIC0gMzIpIC8gMjM1LCAwLjQ1LCAxLjM1KTtcblxuICAgIHRoaXMuZmxvb3JUaWxlLnNldFBvc2l0aW9uKHRoaXMudHJhY2tSZWN0LngsIHRoaXMudHJhY2tSZWN0LnkpO1xuICAgIHRoaXMuZmxvb3JUaWxlLnNldFNpemUodGhpcy50cmFja1JlY3QudywgdGhpcy50cmFja1JlY3QuaCk7XG4gICAgdGhpcy5mbG9vclRpbGUuc2V0VGlsZVNjYWxlKDAuNDUsIDAuNDUpO1xuXG4gICAgdGhpcy5mbG9vclRpbnRPdmVybGF5LnNldFBvc2l0aW9uKHRoaXMudHJhY2tSZWN0LngsIHRoaXMudHJhY2tSZWN0LnkpO1xuICAgIHRoaXMuZmxvb3JUaW50T3ZlcmxheS5zZXRTaXplKHRoaXMudHJhY2tSZWN0LncsIHRoaXMudHJhY2tSZWN0LmgpO1xuXG4gICAgY29uc3Qgcm9ib3RTY2FsZSA9IGNsYW1wKHRoaXMudHJhY2tTY2FsZVkgKiAwLjMxLCAwLjE3LCAwLjM0KTtcbiAgICB0aGlzLnJvYm90U3ByaXRlLnNldFNjYWxlKHJvYm90U2NhbGUpO1xuICAgIHRoaXMucm9ib3RTaGFkb3cuc2V0U2NhbGUocm9ib3RTY2FsZSAqIDIuNzUsIHJvYm90U2NhbGUgKiAyLjU1KTtcblxuICAgIC8vIFBvc2l0aW9uIHN0YXRpYyBIVUQgbGFiZWxzXG4gICAgdGhpcy50cmFja1RhZ1RleHQuc2V0UG9zaXRpb24odGhpcy50cmFja1JlY3QueCArIDEwLCB0aGlzLnRyYWNrUmVjdC55ICsgOCk7XG4gICAgdGhpcy5zbGlja1dhcm5UZXh0LnNldFBvc2l0aW9uKHRoaXMudHJhY2tSZWN0LnggKyB0aGlzLnRyYWNrUmVjdC53ICogMC41LCB0aGlzLnRyYWNrUmVjdC55ICsgOCk7XG5cbiAgICBjb25zdCBzciA9IHRoaXMuc2NvcGVSZWN0O1xuICAgIHRoaXMuc2NvcGVUaXRsZVRleHQuc2V0UG9zaXRpb24oc3IueCArIDEyLCBzci55ICsgOCk7XG4gICAgdGhpcy5zY29wZVRpdGxlVGV4dC5zZXRGb250U2l6ZShpc1Nob3J0TGFuZHNjYXBlID8gJzExcHgnIDogJzEzcHgnKTtcbiAgICB0aGlzLnNjb3BlU3RhdHVzVGV4dC5zZXRQb3NpdGlvbihzci54ICsgc3IudyAtIDEyLCBzci55ICsgOSk7XG4gICAgdGhpcy5zY29wZUVyclRleHQuc2V0UG9zaXRpb24oc3IueCArIDEyLCBzci55ICsgc3IuaCAtIDIwKTtcbiAgICB0aGlzLnNjb3BlT3ZUZXh0LnNldFBvc2l0aW9uKHNyLnggKyAoaXNTaG9ydExhbmRzY2FwZSA/IDExOCA6IDE0MCksIHNyLnkgKyBzci5oIC0gMjApO1xuXG4gICAgY29uc3QgbWV0ZXJBcmVhVyA9IGlzU2hvcnRMYW5kc2NhcGUgPyA2NCA6IDg4O1xuICAgIGNvbnN0IG1ldGVyU3RhcnRYID0gc3IueCArIHNyLncgLSBtZXRlckFyZWFXICsgODtcbiAgICBjb25zdCBiYXJTcGFjaW5nID0gKG1ldGVyQXJlYVcgLSAxNikgLyAzO1xuICAgIHRoaXMuc2NvcGVQaWRMYWJlbHMuZm9yRWFjaCgobGJsLCBpZHgpID0+IHtcbiAgICAgIGxibC5zZXRQb3NpdGlvbihtZXRlclN0YXJ0WCArIGlkeCAqIGJhclNwYWNpbmcgKyBiYXJTcGFjaW5nICogMC41LCBzci55ICsgc3IuaCAtIDIwKTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydEdhbWUoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMucGF1c2VkID0gZmFsc2U7XG4gICAgdGhpcy5zZWxlY3RUcmFjayh0aGlzLnRyYWNrSW5kZXgsIGZhbHNlKTtcbiAgICB0aGlzLmJ1cy5lbWl0KCdzY3JlZW46Y2hhbmdlJywgdGhpcy5zY3JlZW4pO1xuICB9XG5cbiAgcHVibGljIHNlbGVjdFRyYWNrKGluZGV4OiBudW1iZXIsIHBsYXlTZnggPSB0cnVlKTogdm9pZCB7XG4gICAgdGhpcy50cmFja0luZGV4ID0gY2xhbXAoaW5kZXgsIDAsIFRSQUNLUy5sZW5ndGggLSAxKTtcbiAgICBjb25zdCBjZmcgPSBUUkFDS1NbdGhpcy50cmFja0luZGV4XTtcbiAgICB0aGlzLnNpbS5zZXRUcmFjayhjZmcpO1xuICAgIHRoaXMuc3BhcmtzID0gW107XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAnY2xlYXJlZCcpIHtcbiAgICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgdGhpcy5idXMuZW1pdCgnc2NyZWVuOmNoYW5nZScsIHRoaXMuc2NyZWVuKTtcbiAgICB9XG4gICAgaWYgKHBsYXlTZngpIHRoaXMuYXVkaW8ucGxheVJlc2V0KCk7XG4gICAgdGhpcy5idXMuZW1pdCgndHJhY2s6Y2hhbmdlJywgdGhpcy50cmFja0luZGV4LCB0aGlzLnNpbS5nYWlucyk7XG4gICAgdGhpcy5lbWl0TWV0cmljcygpO1xuICB9XG5cbiAgcHVibGljIHJlc2V0VHJhY2soa2VlcEdhaW5zID0gdHJ1ZSk6IHZvaWQge1xuICAgIGNvbnN0IHByZXZHYWlucyA9IHsgLi4udGhpcy5zaW0uZ2FpbnMgfTtcbiAgICB0aGlzLnNpbS5yZXNldCgpO1xuICAgIGlmIChrZWVwR2FpbnMpIHtcbiAgICAgIHRoaXMuc2ltLnNldEdhaW5zKHByZXZHYWlucyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc2ltLnNldEdhaW5zKFRSQUNLU1t0aGlzLnRyYWNrSW5kZXhdLmluaXRpYWxHYWlucyk7XG4gICAgfVxuICAgIHRoaXMuc3BhcmtzID0gW107XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAnY2xlYXJlZCcpIHtcbiAgICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgdGhpcy5idXMuZW1pdCgnc2NyZWVuOmNoYW5nZScsIHRoaXMuc2NyZWVuKTtcbiAgICB9XG4gICAgdGhpcy5hdWRpby5wbGF5UmVzZXQoKTtcbiAgICB0aGlzLmJ1cy5lbWl0KCdnYWluczpzeW5jJywgeyAuLi50aGlzLnNpbS5nYWlucyB9KTtcbiAgICB0aGlzLmVtaXRNZXRyaWNzKCk7XG4gIH1cblxuICBwdWJsaWMgc2V0R2FpbnMocGFydGlhbDogUGFydGlhbDxQaWRHYWlucz4pOiB2b2lkIHtcbiAgICB0aGlzLnNpbS5zZXRHYWlucyhwYXJ0aWFsKTtcbiAgICB0aGlzLmJ1cy5lbWl0KCdnYWluczpzeW5jJywgeyAuLi50aGlzLnNpbS5nYWlucyB9KTtcbiAgfVxuXG4gIHB1YmxpYyBzdGVwU2ltdWxhdGlvbihkdFNlY29uZHM6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGNhbldpbiA9IHRoaXMuc2NyZWVuID09PSAncGxheWluZyc7XG4gICAgY29uc3QgZXYgPSB0aGlzLnNpbS5zdGVwKGR0U2Vjb25kcywgY2FuV2luKTtcblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICBpZiAoZXYuZW50ZXJlZFNsaWNrKSB7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheVNsaXAoKTtcbiAgICAgIH1cbiAgICAgIGlmIChldi5vc2NBbGVydCkge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlPc2NXYXJuKCk7XG4gICAgICB9XG4gICAgICBpZiAoZXYuanVzdFBhc3NlZCkge1xuICAgICAgICBjb25zdCBncmFkZSA9IHRoaXMuc2ltLmNvbXB1dGVHcmFkZSgpO1xuICAgICAgICBjb25zdCBwdHMgPSBncmFkZSA9PT0gJ1MnID8gMTAwMCA6IGdyYWRlID09PSAnQScgPyA3NTAgOiA1MDA7XG4gICAgICAgIHRoaXMudG90YWxTY29yZSArPSBwdHM7XG4gICAgICAgIHRoaXMuc2NyZWVuID0gJ2NsZWFyZWQnO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlTZXR0bGVkKCk7XG4gICAgICAgIHRoaXMuYnVzLmVtaXQoJ3RyYWNrOmNsZWFyZWQnLCB7XG4gICAgICAgICAgdHJhY2tJbmRleDogdGhpcy50cmFja0luZGV4LFxuICAgICAgICAgIGdyYWRlLFxuICAgICAgICAgIHNjb3JlQXdhcmRlZDogcHRzLFxuICAgICAgICAgIHRvdGFsU2NvcmU6IHRoaXMudG90YWxTY29yZSxcbiAgICAgICAgICBtZXRyaWNzOiB0aGlzLnNpbS5nZXRNZXRyaWNzKCksXG4gICAgICAgICAgZ2FpbnM6IHsgLi4udGhpcy5zaW0uZ2FpbnMgfSxcbiAgICAgICAgfSk7XG4gICAgICAgIHRoaXMuYnVzLmVtaXQoJ3NjcmVlbjpjaGFuZ2UnLCB0aGlzLnNjcmVlbik7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy53aW5kUGhhc2UgKz0gZHRTZWNvbmRzICogOTU7XG4gICAgdGhpcy51cGRhdGVTcGFya3MoZHRTZWNvbmRzKTtcbiAgfVxuXG4gIHVwZGF0ZShfdGltZTogbnVtYmVyLCBkZWx0YTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbihkZWx0YSAvIDEwMDAsIDAuMDUpO1xuXG4gICAgaWYgKCF0aGlzLnBhdXNlZCkge1xuICAgICAgdGhpcy5zdGVwU2ltdWxhdGlvbihkdCk7XG4gICAgfVxuXG4gICAgY29uc3QgbWV0cmljcyA9IHRoaXMuc2ltLmdldE1ldHJpY3MoKTtcbiAgICB0aGlzLmF1ZGlvLnVwZGF0ZU1vdG9ySHVtKFxuICAgICAgTWF0aC5hYnMobWV0cmljcy5lcnJvciksXG4gICAgICBNYXRoLmFicyhtZXRyaWNzLnZ5KSxcbiAgICAgIG1ldHJpY3Mub3NjRW5lcmd5LFxuICAgICAgIXRoaXMucGF1c2VkICYmIHRoaXMuc2NyZWVuID09PSAncGxheWluZydcbiAgICApO1xuXG4gICAgdGhpcy5yZW5kZXJUcmFjayhtZXRyaWNzKTtcbiAgICB0aGlzLnJlbmRlck9zY2lsbG9zY29wZShtZXRyaWNzKTtcblxuICAgIHRoaXMudWlFbWl0QWNjdW0gKz0gZHQ7XG4gICAgaWYgKHRoaXMudWlFbWl0QWNjdW0gPj0gMC4wNSkge1xuICAgICAgdGhpcy51aUVtaXRBY2N1bSA9IDA7XG4gICAgICB0aGlzLmVtaXRNZXRyaWNzKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBlbWl0TWV0cmljcygpOiB2b2lkIHtcbiAgICB0aGlzLmJ1cy5lbWl0KCdzaW06bWV0cmljcycsIHRoaXMuc2ltLmdldE1ldHJpY3MoKSwgdGhpcy50cmFja0luZGV4KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlU3BhcmtzKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBtID0gdGhpcy5zaW0uZ2V0TWV0cmljcygpO1xuICAgIGlmIChtLm9uU2xpY2sgJiYgTWF0aC5hYnMobS52eSkgPiA0NSAmJiB0aGlzLnNwYXJrcy5sZW5ndGggPCAyOCkge1xuICAgICAgY29uc3Qgcm9ib3RTY3JlZW4gPSB0aGlzLndvcmxkVG9UcmFja1NjcmVlbihtLngsIG0ueSk7XG4gICAgICB0aGlzLnNwYXJrcy5wdXNoKHtcbiAgICAgICAgeDogcm9ib3RTY3JlZW4ueCAtIDE0ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTQsXG4gICAgICAgIHk6IHJvYm90U2NyZWVuLnkgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAyMCxcbiAgICAgICAgdng6IC0xMTAgLSBNYXRoLnJhbmRvbSgpICogODAsXG4gICAgICAgIHZ5OiAtbS52eSAqIDAuMjUgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiA1MCxcbiAgICAgICAgbGlmZTogMC4zMixcbiAgICAgICAgbWF4TGlmZTogMC4zMixcbiAgICAgICAgY29sb3I6IDB4N2RkM2ZjLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IHRoaXMuc3BhcmtzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBzcCA9IHRoaXMuc3BhcmtzW2ldO1xuICAgICAgc3AueCArPSBzcC52eCAqIGR0O1xuICAgICAgc3AueSArPSBzcC52eSAqIGR0O1xuICAgICAgc3AubGlmZSAtPSBkdDtcbiAgICAgIGlmIChzcC5saWZlIDw9IDApIHtcbiAgICAgICAgdGhpcy5zcGFya3Muc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgd29ybGRUb1RyYWNrU2NyZWVuKHd4OiBudW1iZXIsIHd5OiBudW1iZXIpOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0ge1xuICAgIGNvbnN0IHRyID0gdGhpcy50cmFja1JlY3Q7XG4gICAgY29uc3Qgcm9ib3RBbmNob3JYID0gdHIueCArIHRyLncgKiAwLjM2O1xuICAgIGNvbnN0IHNjYWxlWCA9IHRoaXMuc2lkZUJ5U2lkZSA/IDAuNTggOiAwLjc4O1xuICAgIHJldHVybiB7XG4gICAgICB4OiByb2JvdEFuY2hvclggKyAod3ggLSB0aGlzLnNpbS54KSAqIHNjYWxlWCxcbiAgICAgIHk6IHRyLnkgKyB0ci5oICogMC41ICsgd3kgKiB0aGlzLnRyYWNrU2NhbGVZLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclRyYWNrKG06IFNpbU1ldHJpY3MpOiB2b2lkIHtcbiAgICBjb25zdCB0ciA9IHRoaXMudHJhY2tSZWN0O1xuICAgIGNvbnN0IGNmZyA9IHRoaXMuc2ltLnRyYWNrO1xuICAgIGNvbnN0IHNjYWxlWCA9IHRoaXMuc2lkZUJ5U2lkZSA/IDAuNTggOiAwLjc4O1xuICAgIGNvbnN0IHJvYm90QW5jaG9yWCA9IHRyLnggKyB0ci53ICogMC4zNjtcbiAgICBjb25zdCBtaW5Xb3JsZFggPSB0aGlzLnNpbS54IC0gKHJvYm90QW5jaG9yWCAtIHRyLngpIC8gc2NhbGVYIC0gNDA7XG4gICAgY29uc3QgbWF4V29ybGRYID0gdGhpcy5zaW0ueCArICh0ci54ICsgdHIudyAtIHJvYm90QW5jaG9yWCkgLyBzY2FsZVggKyA0MDtcblxuICAgIC8vIFNjcm9sbCBmbG9vciB0aWxlIGhvcml6b250YWxseVxuICAgIHRoaXMuZmxvb3JUaWxlLnRpbGVQb3NpdGlvblggPSB0aGlzLnNpbS54ICogc2NhbGVYICogMi4yO1xuXG4gICAgY29uc3QgZyA9IHRoaXMudHJhY2tHZng7XG4gICAgZy5jbGVhcigpO1xuXG4gICAgLy8gT3V0ZXIgbGFiIHRyYWNrIGZyYW1lICYgcmFpbHNcbiAgICBnLmxpbmVTdHlsZSgyLCAweDFlM2E1ZiwgMC45NSk7XG4gICAgZy5zdHJva2VSZWN0KHRyLngsIHRyLnksIHRyLncsIHRyLmgpO1xuXG4gICAgLy8gRGlzdGFuY2UgcnVsZXIgZ3JpZCBsaW5lcyBldmVyeSAxMjAgd29ybGQgdW5pdHNcbiAgICBjb25zdCBmaXJzdFRpY2sgPSBNYXRoLmZsb29yKG1pbldvcmxkWCAvIDEyMCkgKiAxMjA7XG4gICAgZy5saW5lU3R5bGUoMSwgMHgxZTNhNWYsIDAuMzUpO1xuICAgIGZvciAobGV0IHd4ID0gZmlyc3RUaWNrOyB3eCA8PSBtYXhXb3JsZFg7IHd4ICs9IDEyMCkge1xuICAgICAgY29uc3Qgc3ggPSByb2JvdEFuY2hvclggKyAod3ggLSB0aGlzLnNpbS54KSAqIHNjYWxlWDtcbiAgICAgIGlmIChzeCA8IHRyLnggKyAyIHx8IHN4ID4gdHIueCArIHRyLncgLSAyKSBjb250aW51ZTtcbiAgICAgIGcubGluZUJldHdlZW4oc3gsIHRyLnkgKyAyLCBzeCwgdHIueSArIHRyLmggLSAyKTtcbiAgICB9XG5cbiAgICAvLyBDZW50ZXIgcmVmZXJlbmNlIGxpbmUgKHkgPSAwKVxuICAgIGNvbnN0IG1pZFkgPSB0ci55ICsgdHIuaCAqIDAuNTtcbiAgICBnLmxpbmVTdHlsZSgxLCAweDMzNDE1NSwgMC40NSk7XG4gICAgZy5saW5lQmV0d2Vlbih0ci54ICsgMiwgbWlkWSwgdHIueCArIHRyLncgLSAyLCBtaWRZKTtcblxuICAgIC8vIExvdy1mcmljdGlvbiBzbGljayB6b25lc1xuICAgIGNvbnN0IHNsaWNrWm9uZXMgPSBjZmcuZ2V0U2xpY2tab25lcyhtaW5Xb3JsZFgsIG1heFdvcmxkWCk7XG4gICAgZm9yIChjb25zdCB6IG9mIHNsaWNrWm9uZXMpIHtcbiAgICAgIGNvbnN0IHN4MSA9IGNsYW1wKHJvYm90QW5jaG9yWCArICh6LnN0YXJ0WCAtIHRoaXMuc2ltLngpICogc2NhbGVYLCB0ci54ICsgMiwgdHIueCArIHRyLncgLSAyKTtcbiAgICAgIGNvbnN0IHN4MiA9IGNsYW1wKHJvYm90QW5jaG9yWCArICh6LmVuZFggLSB0aGlzLnNpbS54KSAqIHNjYWxlWCwgdHIueCArIDIsIHRyLnggKyB0ci53IC0gMik7XG4gICAgICBjb25zdCB6dyA9IHN4MiAtIHN4MTtcbiAgICAgIGlmICh6dyA8PSAyKSBjb250aW51ZTtcblxuICAgICAgZy5maWxsU3R5bGUoQ09MT1JfU0xJQ0ssIDAuMTQpO1xuICAgICAgZy5maWxsUmVjdChzeDEsIHRyLnkgKyA0LCB6dywgdHIuaCAtIDgpO1xuXG4gICAgICAvLyBEaWFnb25hbCBmcm9zdCBzaGVlbiBzdHJpcGVzXG4gICAgICBnLmxpbmVTdHlsZSgyLCAweDdkZDNmYywgMC4yNSk7XG4gICAgICBmb3IgKGxldCBkID0gLXRyLmg7IGQgPCB6dyArIHRyLmg7IGQgKz0gMjIpIHtcbiAgICAgICAgY29uc3QgbHgxID0gY2xhbXAoc3gxICsgZCwgc3gxLCBzeDIpO1xuICAgICAgICBjb25zdCBseDIgPSBjbGFtcChzeDEgKyBkICsgMjgsIHN4MSwgc3gyKTtcbiAgICAgICAgaWYgKGx4MiA+IGx4MSkge1xuICAgICAgICAgIGcubGluZUJldHdlZW4obHgxLCB0ci55ICsgNiwgbHgyLCB0ci55ICsgdHIuaCAtIDYpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBnLmxpbmVTdHlsZSgyLCAweDM4YmRmOCwgMC43Mik7XG4gICAgICBnLmxpbmVCZXR3ZWVuKHN4MSwgdHIueSArIDQsIHN4MSwgdHIueSArIHRyLmggLSA0KTtcbiAgICAgIGcubGluZUJldHdlZW4oc3gyLCB0ci55ICsgNCwgc3gyLCB0ci55ICsgdHIuaCAtIDQpO1xuICAgIH1cblxuICAgIC8vIENyb3Nzd2luZCBhbmltYXRlZCBjaGV2cm9ucyAoVHJhY2sgMiAmIDQpXG4gICAgaWYgKGNmZy5oYXNXaW5kKSB7XG4gICAgICBnLmxpbmVTdHlsZSgxLjUsIDB4ZjU5ZTBiLCAwLjI4KTtcbiAgICAgIGNvbnN0IGNvbHMgPSB0aGlzLnNpZGVCeVNpZGUgPyA2IDogMTA7XG4gICAgICBjb25zdCBjb2xTdGVwID0gdHIudyAvIGNvbHM7XG4gICAgICBmb3IgKGxldCBjID0gMDsgYyA8IGNvbHM7IGMrKykge1xuICAgICAgICBjb25zdCBjeCA9IHRyLnggKyBjb2xTdGVwICogKGMgKyAwLjUpO1xuICAgICAgICBjb25zdCB5T2ZmID0gKCh0aGlzLndpbmRQaGFzZSArIGMgKiAzNykgJSAodHIuaCAtIDI0KSkgKyB0ci55ICsgMTI7XG4gICAgICAgIGcubGluZUJldHdlZW4oY3gsIHlPZmYgLSAxMCwgY3gsIHlPZmYgKyA4KTtcbiAgICAgICAgZy5saW5lQmV0d2VlbihjeCAtIDUsIHlPZmYgKyAzLCBjeCwgeU9mZiArIDkpO1xuICAgICAgICBnLmxpbmVCZXR3ZWVuKGN4ICsgNSwgeU9mZiArIDMsIGN4LCB5T2ZmICsgOSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVGFyZ2V0IFRvbGVyYW5jZSBCYW5kICYgQ2VudGVybGluZVxuICAgIGNvbnN0IHNhbXBsZVN0ZXAgPSAxMDtcbiAgICBjb25zdCB0b2xIID0gY2ZnLnRvbGVyYW5jZVB4ICogdGhpcy50cmFja1NjYWxlWTtcbiAgICBjb25zdCBwdHM6IHsgc3g6IG51bWJlcjsgc3k6IG51bWJlciB9W10gPSBbXTtcblxuICAgIGZvciAobGV0IHN4ID0gdHIueCArIDI7IHN4IDw9IHRyLnggKyB0ci53IC0gMjsgc3ggKz0gc2FtcGxlU3RlcCkge1xuICAgICAgY29uc3Qgd3ggPSB0aGlzLnNpbS54ICsgKHN4IC0gcm9ib3RBbmNob3JYKSAvIHNjYWxlWDtcbiAgICAgIGNvbnN0IHR5ID0gY2ZnLnRhcmdldFlBdCh3eCk7XG4gICAgICBwdHMucHVzaCh7IHN4LCBzeTogbWlkWSArIHR5ICogdGhpcy50cmFja1NjYWxlWSB9KTtcbiAgICB9XG5cbiAgICBpZiAocHRzLmxlbmd0aCA+IDEpIHtcbiAgICAgIC8vIFRyYW5zbHVjZW50IHRvbGVyYW5jZSBiYW5kIHBvbHlnb25cbiAgICAgIGcuZmlsbFN0eWxlKENPTE9SX0xJTkUsIDAuMTEpO1xuICAgICAgZy5iZWdpblBhdGgoKTtcbiAgICAgIGcubW92ZVRvKHB0c1swXS5zeCwgcHRzWzBdLnN5IC0gdG9sSCk7XG4gICAgICBmb3IgKGxldCBpID0gMTsgaSA8IHB0cy5sZW5ndGg7IGkrKykgZy5saW5lVG8ocHRzW2ldLnN4LCBwdHNbaV0uc3kgLSB0b2xIKTtcbiAgICAgIGZvciAobGV0IGkgPSBwdHMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIGcubGluZVRvKHB0c1tpXS5zeCwgcHRzW2ldLnN5ICsgdG9sSCk7XG4gICAgICBnLmNsb3NlUGF0aCgpO1xuICAgICAgZy5maWxsUGF0aCgpO1xuXG4gICAgICAvLyBPdXRlciBnbG93IG9mIHRhcmdldCBjZW50ZXJsaW5lXG4gICAgICBnLmxpbmVTdHlsZSg2LCBDT0xPUl9MSU5FLCAwLjIyKTtcbiAgICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgICBnLm1vdmVUbyhwdHNbMF0uc3gsIHB0c1swXS5zeSk7XG4gICAgICBmb3IgKGxldCBpID0gMTsgaSA8IHB0cy5sZW5ndGg7IGkrKykgZy5saW5lVG8ocHRzW2ldLnN4LCBwdHNbaV0uc3kpO1xuICAgICAgZy5zdHJva2VQYXRoKCk7XG5cbiAgICAgIC8vIENvcmUgdGFyZ2V0IGNlbnRlcmxpbmVcbiAgICAgIGcubGluZVN0eWxlKDIsIDB4N2VmOWZmLCAwLjkyKTtcbiAgICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgICBnLm1vdmVUbyhwdHNbMF0uc3gsIHB0c1swXS5zeSk7XG4gICAgICBmb3IgKGxldCBpID0gMTsgaSA8IHB0cy5sZW5ndGg7IGkrKykgZy5saW5lVG8ocHRzW2ldLnN4LCBwdHNbaV0uc3kpO1xuICAgICAgZy5zdHJva2VQYXRoKCk7XG4gICAgfVxuXG4gICAgLy8gUmVhbC10aW1lIFJvYm90IFBhdGggVHJhaWwgKGNvbG9yLWNvZGVkIGJ5IGVycm9yIHN0YXR1cylcbiAgICBjb25zdCBwYXRoID0gdGhpcy5zaW0ucGF0aFBvaW50cztcbiAgICBpZiAocGF0aC5sZW5ndGggPiAxKSB7XG4gICAgICBmb3IgKGxldCBpID0gMTsgaSA8IHBhdGgubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgY29uc3QgcDAgPSBwYXRoW2kgLSAxXTtcbiAgICAgICAgY29uc3QgcDEgPSBwYXRoW2ldO1xuICAgICAgICBjb25zdCBzMCA9IHRoaXMud29ybGRUb1RyYWNrU2NyZWVuKHAwLngsIHAwLnkpO1xuICAgICAgICBjb25zdCBzMSA9IHRoaXMud29ybGRUb1RyYWNrU2NyZWVuKHAxLngsIHAxLnkpO1xuICAgICAgICBpZiAoczEueCA8IHRyLnggKyAyIHx8IHMwLnggPiB0ci54ICsgdHIudyAtIDIpIGNvbnRpbnVlO1xuXG4gICAgICAgIGNvbnN0IGNvbCA9IHN0YXR1c0NvbG9yKHAxLnN0YXR1cyk7XG4gICAgICAgIGNvbnN0IGFnZUFscGhhID0gY2xhbXAoaSAvIHBhdGgubGVuZ3RoLCAwLjIsIDEuMCk7XG4gICAgICAgIGcubGluZVN0eWxlKDUsIGNvbCwgMC4yNCAqIGFnZUFscGhhKTtcbiAgICAgICAgZy5saW5lQmV0d2VlbihzMC54LCBzMC55LCBzMS54LCBzMS55KTtcbiAgICAgICAgZy5saW5lU3R5bGUoMi4yLCBjb2wsIDAuOTIgKiBhZ2VBbHBoYSk7XG4gICAgICAgIGcubGluZUJldHdlZW4oczAueCwgczAueSwgczEueCwgczEueSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gUG9zaXRpb24gUm9ib3QgU3ByaXRlICYgU2hhZG93XG4gICAgY29uc3QgclBvcyA9IHRoaXMud29ybGRUb1RyYWNrU2NyZWVuKG0ueCwgbS55KTtcbiAgICB0aGlzLnJvYm90U3ByaXRlLnNldFBvc2l0aW9uKHJQb3MueCwgclBvcy55KTtcbiAgICB0aGlzLnJvYm90U3ByaXRlLnNldFJvdGF0aW9uKG0uYW5nbGUpO1xuICAgIHRoaXMucm9ib3RTaGFkb3cuc2V0UG9zaXRpb24oclBvcy54ICsgMywgclBvcy55ICsgNik7XG4gICAgdGhpcy5yb2JvdFNoYWRvdy5zZXRSb3RhdGlvbihtLmFuZ2xlKTtcblxuICAgIC8vIFN0ZWVyaW5nIHRocnVzdGVyIC8gTEVEIGdsb3cgJiBlcnJvciB2ZWN0b3IgaW5kaWNhdG9yIG9uIGZ4R2Z4XG4gICAgY29uc3QgZnggPSB0aGlzLmZ4R2Z4O1xuICAgIGZ4LmNsZWFyKCk7XG5cbiAgICAvLyBWZXJ0aWNhbCBlcnJvciB0ZXRoZXIgbGluZSBmcm9tIHJvYm90IHRvIHRhcmdldCBjZW50ZXJsaW5lXG4gICAgY29uc3QgdGFyZ2V0U2NyZWVuWSA9IG1pZFkgKyBtLnRhcmdldFkgKiB0aGlzLnRyYWNrU2NhbGVZO1xuICAgIGNvbnN0IHN0Q29sID0gc3RhdHVzQ29sb3IobS5zdGF0dXMpO1xuICAgIGlmIChNYXRoLmFicyh0YXJnZXRTY3JlZW5ZIC0gclBvcy55KSA+IDMpIHtcbiAgICAgIGZ4LmxpbmVTdHlsZSgxLjUsIHN0Q29sLCAwLjcpO1xuICAgICAgZngubGluZUJldHdlZW4oclBvcy54LCByUG9zLnksIHJQb3MueCwgdGFyZ2V0U2NyZWVuWSk7XG4gICAgICBmeC5maWxsU3R5bGUoc3RDb2wsIDAuOTUpO1xuICAgICAgZnguZmlsbENpcmNsZShyUG9zLngsIHRhcmdldFNjcmVlblksIDMuNSk7XG4gICAgfVxuXG4gICAgLy8gU2lkZSBjb3JyZWN0aW9uIHRocnVzdGVyIGdsb3cgcHJvcG9ydGlvbmFsIHRvIFBJRCBjb250cm9sIG91dHB1dFxuICAgIGNvbnN0IHRocnVzdE5vcm0gPSBjbGFtcChtLnVUb3RhbCAvIDcwMCwgLTEsIDEpO1xuICAgIGlmIChNYXRoLmFicyh0aHJ1c3ROb3JtKSA+IDAuMDgpIHtcbiAgICAgIGNvbnN0IHNpZGUgPSB0aHJ1c3ROb3JtID4gMCA/IC0xIDogMTsgLy8gZmlyZSBvcHBvc2l0ZSB0aHJ1c3RlciB0byBwdXNoIHRvd2FyZCB0YXJnZXRcbiAgICAgIGNvbnN0IGxlbiA9IDggKyBNYXRoLmFicyh0aHJ1c3ROb3JtKSAqIDIwO1xuICAgICAgY29uc3QgcGVycFggPSAtTWF0aC5zaW4obS5hbmdsZSkgKiBzaWRlO1xuICAgICAgY29uc3QgcGVycFkgPSBNYXRoLmNvcyhtLmFuZ2xlKSAqIHNpZGU7XG4gICAgICBjb25zdCBiYXNlT2ZmID0gMjIgKiB0aGlzLnRyYWNrU2NhbGVZO1xuICAgICAgY29uc3Qgc3ggPSByUG9zLnggKyBwZXJwWCAqIGJhc2VPZmY7XG4gICAgICBjb25zdCBzeSA9IHJQb3MueSArIHBlcnBZICogYmFzZU9mZjtcbiAgICAgIGNvbnN0IGV4ID0gc3ggKyBwZXJwWCAqIGxlbjtcbiAgICAgIGNvbnN0IGV5ID0gc3kgKyBwZXJwWSAqIGxlbjtcbiAgICAgIGZ4LmxpbmVTdHlsZSg1LCBzdENvbCwgMC4zNSk7XG4gICAgICBmeC5saW5lQmV0d2VlbihzeCwgc3ksIGV4LCBleSk7XG4gICAgICBmeC5saW5lU3R5bGUoMiwgMHhmZmZmZmYsIDAuODUpO1xuICAgICAgZngubGluZUJldHdlZW4oc3gsIHN5LCBleCwgZXkpO1xuICAgIH1cblxuICAgIC8vIFNsaXAgc3BhcmtzXG4gICAgZm9yIChjb25zdCBzcCBvZiB0aGlzLnNwYXJrcykge1xuICAgICAgY29uc3QgYSA9IGNsYW1wKHNwLmxpZmUgLyBzcC5tYXhMaWZlLCAwLCAxKTtcbiAgICAgIGZ4LmZpbGxTdHlsZShzcC5jb2xvciwgYSAqIDAuOSk7XG4gICAgICBmeC5maWxsQ2lyY2xlKHNwLngsIHNwLnksIDIuMiAqIGEgKyAwLjgpO1xuICAgIH1cblxuICAgIC8vIFRyYWNrIHRhZyAmIHNsaWNrIHdhcm5pbmcgYmFkZ2VcbiAgICBjb25zdCBmbGFnczogc3RyaW5nW10gPSBbY2ZnLmNvZGVdO1xuICAgIGlmIChjZmcuaGFzV2luZCkgZmxhZ3MucHVzaCgnV0lORCArQklBUycpO1xuICAgIGlmIChjZmcuaGFzU2xpY2spIGZsYWdzLnB1c2goJ0lDRSBaT05FUycpO1xuICAgIHRoaXMudHJhY2tUYWdUZXh0LnNldFRleHQoZmxhZ3Muam9pbignIFx1MDBCNyAnKSk7XG4gICAgdGhpcy5zbGlja1dhcm5UZXh0LnNldFZpc2libGUobS5vblNsaWNrKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyT3NjaWxsb3Njb3BlKG06IFNpbU1ldHJpY3MpOiB2b2lkIHtcbiAgICBjb25zdCBzciA9IHRoaXMuc2NvcGVSZWN0O1xuICAgIGNvbnN0IGcgPSB0aGlzLnNjb3BlR2Z4O1xuICAgIGcuY2xlYXIoKTtcblxuICAgIC8vIFBhbmVsIGJhY2tncm91bmRcbiAgICBnLmZpbGxTdHlsZSgweDA2MGQxOCwgMC45NCk7XG4gICAgZy5maWxsUm91bmRlZFJlY3Qoc3IueCwgc3IueSwgc3Iudywgc3IuaCwgOCk7XG5cbiAgICAvLyBCb3JkZXIgZ2xvd3MgcmVkIGR1cmluZyB3aWxkIG9zY2lsbGF0aW9uIVxuICAgIGNvbnN0IGJvcmRlckNvbCA9IG0uc3RhdHVzID09PSAnb3NjaWxsYXRpbmcnID8gQ09MT1JfUkVEIDogbS5zdGF0dXMgPT09ICdzZXR0bGVkJyA/IENPTE9SX0NZQU4gOiAweDFlM2E1ZjtcbiAgICBjb25zdCBib3JkZXJBbHBoYSA9IG0uc3RhdHVzID09PSAnb3NjaWxsYXRpbmcnID8gMC44NSA6IG0uc3RhdHVzID09PSAnc2V0dGxlZCcgPyAwLjY1IDogMC45O1xuICAgIGcubGluZVN0eWxlKG0uc3RhdHVzID09PSAnb3NjaWxsYXRpbmcnID8gMiA6IDEuNSwgYm9yZGVyQ29sLCBib3JkZXJBbHBoYSk7XG4gICAgZy5zdHJva2VSb3VuZGVkUmVjdChzci54LCBzci55LCBzci53LCBzci5oLCA4KTtcblxuICAgIGNvbnN0IG1ldGVyQXJlYVcgPSB0aGlzLnNpZGVCeVNpZGUgPyA2NCA6IDg4O1xuICAgIGNvbnN0IHBsb3RYID0gc3IueCArIDEwO1xuICAgIGNvbnN0IHBsb3RZID0gc3IueSArIDI4O1xuICAgIGNvbnN0IHBsb3RXID0gTWF0aC5tYXgoODAsIHNyLncgLSBtZXRlckFyZWFXIC0gMTgpO1xuICAgIGNvbnN0IHBsb3RIID0gTWF0aC5tYXgoNDgsIHNyLmggLSA1Mik7XG4gICAgY29uc3QgcGxvdE1pZFkgPSBwbG90WSArIHBsb3RIICogMC41O1xuXG4gICAgLy8gSW5uZXIgb3NjaWxsb3Njb3BlIHNjcmVlbiB3ZWxsXG4gICAgZy5maWxsU3R5bGUoMHgwNDA5MTIsIDEpO1xuICAgIGcuZmlsbFJlY3QocGxvdFgsIHBsb3RZLCBwbG90VywgcGxvdEgpO1xuXG4gICAgLy8gQmx1ZXByaW50IGdyYXRpY3VsZSBncmlkXG4gICAgZy5saW5lU3R5bGUoMSwgMHgxNjJiNDYsIDAuNTUpO1xuICAgIGNvbnN0IGNvbHMgPSA4O1xuICAgIGZvciAobGV0IGMgPSAxOyBjIDwgY29sczsgYysrKSB7XG4gICAgICBjb25zdCBneCA9IHBsb3RYICsgKHBsb3RXICogYykgLyBjb2xzO1xuICAgICAgZy5saW5lQmV0d2VlbihneCwgcGxvdFksIGd4LCBwbG90WSArIHBsb3RIKTtcbiAgICB9XG4gICAgY29uc3Qgcm93cyA9IDQ7XG4gICAgZm9yIChsZXQgciA9IDE7IHIgPCByb3dzOyByKyspIHtcbiAgICAgIGNvbnN0IGd5ID0gcGxvdFkgKyAocGxvdEggKiByKSAvIHJvd3M7XG4gICAgICBnLmxpbmVCZXR3ZWVuKHBsb3RYLCBneSwgcGxvdFggKyBwbG90VywgZ3kpO1xuICAgIH1cblxuICAgIC8vIEVycm9yIHNjYWxlOiBcdTAwQjE5NXB4IG1hcHMgdG8gcGxvdEgvMlxuICAgIGNvbnN0IG1heEVyckRpc3BsYXkgPSA5NTtcbiAgICBjb25zdCBlcnJUb1kgPSAoZXJyOiBudW1iZXIpOiBudW1iZXIgPT5cbiAgICAgIGNsYW1wKHBsb3RNaWRZIC0gKGVyciAvIG1heEVyckRpc3BsYXkpICogKHBsb3RIICogMC40NiksIHBsb3RZICsgMiwgcGxvdFkgKyBwbG90SCAtIDIpO1xuXG4gICAgLy8gVG9sZXJhbmNlIGJhbmQgaW5zaWRlIG9zY2lsbG9zY29wZVxuICAgIGNvbnN0IHRvbFB4ID0gdGhpcy5zaW0udHJhY2sudG9sZXJhbmNlUHg7XG4gICAgY29uc3QgdG9sVG9wID0gZXJyVG9ZKHRvbFB4KTtcbiAgICBjb25zdCB0b2xCb3QgPSBlcnJUb1koLXRvbFB4KTtcbiAgICBnLmZpbGxTdHlsZShDT0xPUl9DWUFOLCAwLjA5KTtcbiAgICBnLmZpbGxSZWN0KHBsb3RYLCB0b2xUb3AsIHBsb3RXLCB0b2xCb3QgLSB0b2xUb3ApO1xuICAgIGcubGluZVN0eWxlKDEsIENPTE9SX0NZQU4sIDAuMzUpO1xuICAgIGcubGluZUJldHdlZW4ocGxvdFgsIHRvbFRvcCwgcGxvdFggKyBwbG90VywgdG9sVG9wKTtcbiAgICBnLmxpbmVCZXR3ZWVuKHBsb3RYLCB0b2xCb3QsIHBsb3RYICsgcGxvdFcsIHRvbEJvdCk7XG5cbiAgICAvLyBaZXJvIGVycm9yIGNlbnRlcmxpbmVcbiAgICBnLmxpbmVTdHlsZSgxLCAweDM4YmRmOCwgMC41NSk7XG4gICAgZy5saW5lQmV0d2VlbihwbG90WCwgcGxvdE1pZFksIHBsb3RYICsgcGxvdFcsIHBsb3RNaWRZKTtcblxuICAgIC8vIExpdmUgRXJyb3IgV2F2ZWZvcm1cbiAgICBjb25zdCBzYW1wbGVzID0gdGhpcy5zaW0ub3NjU2FtcGxlcztcbiAgICBpZiAoc2FtcGxlcy5sZW5ndGggPiAxKSB7XG4gICAgICBjb25zdCBzdGVwWCA9IHBsb3RXIC8gTWF0aC5tYXgoMSwgc2FtcGxlcy5sZW5ndGggLSAxKTtcbiAgICAgIGZvciAobGV0IGkgPSAxOyBpIDwgc2FtcGxlcy5sZW5ndGg7IGkrKykge1xuICAgICAgICBjb25zdCBzMCA9IHNhbXBsZXNbaSAtIDFdO1xuICAgICAgICBjb25zdCBzMSA9IHNhbXBsZXNbaV07XG4gICAgICAgIGNvbnN0IHgwID0gcGxvdFggKyAoaSAtIDEpICogc3RlcFg7XG4gICAgICAgIGNvbnN0IHgxID0gcGxvdFggKyBpICogc3RlcFg7XG4gICAgICAgIGNvbnN0IHkwID0gZXJyVG9ZKHMwLmVycm9yKTtcbiAgICAgICAgY29uc3QgeTEgPSBlcnJUb1koczEuZXJyb3IpO1xuXG4gICAgICAgIGNvbnN0IGNvbCA9IHN0YXR1c0NvbG9yKHMxLnN0YXR1cyk7XG4gICAgICAgIC8vIFN1YnRsZSBzbGljayBtYXJrZXIgc3RyaXAgYXQgYm90dG9tIG9mIHNjb3BlXG4gICAgICAgIGlmIChzMS5vblNsaWNrKSB7XG4gICAgICAgICAgZy5saW5lU3R5bGUoMiwgQ09MT1JfU0xJQ0ssIDAuNSk7XG4gICAgICAgICAgZy5saW5lQmV0d2Vlbih4MCwgcGxvdFkgKyBwbG90SCAtIDIsIHgxLCBwbG90WSArIHBsb3RIIC0gMik7XG4gICAgICAgIH1cbiAgICAgICAgLy8gV2lkZSBuZW9uIGdsb3dcbiAgICAgICAgZy5saW5lU3R5bGUoNSwgY29sLCAwLjI0KTtcbiAgICAgICAgZy5saW5lQmV0d2Vlbih4MCwgeTAsIHgxLCB5MSk7XG4gICAgICAgIC8vIENyaXNwIGJyaWdodCBjb3JlXG4gICAgICAgIGcubGluZVN0eWxlKDIsIGNvbCwgMC45Nik7XG4gICAgICAgIGcubGluZUJldHdlZW4oeDAsIHkwLCB4MSwgeTEpO1xuICAgICAgfVxuXG4gICAgICAvLyBMaXZlIHRyYWNlIGRvdCBhdCByaWdodCBlZGdlXG4gICAgICBjb25zdCBsYXN0ID0gc2FtcGxlc1tzYW1wbGVzLmxlbmd0aCAtIDFdO1xuICAgICAgY29uc3QgbHggPSBwbG90WCArIHBsb3RXO1xuICAgICAgY29uc3QgbHkgPSBlcnJUb1kobGFzdC5lcnJvcik7XG4gICAgICBjb25zdCBsQ29sID0gc3RhdHVzQ29sb3IobGFzdC5zdGF0dXMpO1xuICAgICAgZy5maWxsU3R5bGUobENvbCwgMC4zNSk7XG4gICAgICBnLmZpbGxDaXJjbGUobHgsIGx5LCA2KTtcbiAgICAgIGcuZmlsbFN0eWxlKDB4ZmZmZmZmLCAxKTtcbiAgICAgIGcuZmlsbENpcmNsZShseCwgbHksIDIuNSk7XG4gICAgfVxuXG4gICAgZy5saW5lU3R5bGUoMSwgMHgxZTNhNWYsIDAuODUpO1xuICAgIGcuc3Ryb2tlUmVjdChwbG90WCwgcGxvdFksIHBsb3RXLCBwbG90SCk7XG5cbiAgICAvLyBSaWdodC1zaWRlIExpdmUgUCAvIEkgLyBEIE91dHB1dCBFZmZvcnQgQmFyc1xuICAgIGNvbnN0IG1ldGVyWCA9IHNyLnggKyBzci53IC0gbWV0ZXJBcmVhVyArIDg7XG4gICAgY29uc3QgYmFyVyA9IE1hdGgubWF4KDEwLCBNYXRoLmZsb29yKChtZXRlckFyZWFXIC0gMjQpIC8gMykpO1xuICAgIGNvbnN0IGJhclNwYWNpbmcgPSAobWV0ZXJBcmVhVyAtIDE2KSAvIDM7XG4gICAgY29uc3QgYmFyTWlkWSA9IHBsb3RZICsgcGxvdEggKiAwLjU7XG4gICAgY29uc3QgYmFySGFsZkggPSBwbG90SCAqIDAuNDQ7XG4gICAgY29uc3QgdGVybXMgPSBbXG4gICAgICB7IHZhbDogbS51UCwgY29sOiAweDIyZDNlZSB9LFxuICAgICAgeyB2YWw6IG0udUksIGNvbDogMHhmNTllMGIgfSxcbiAgICAgIHsgdmFsOiBtLnVELCBjb2w6IDB4YTc4YmZhIH0sXG4gICAgXTtcblxuICAgIC8vIFplcm8gY2VudGVyIHRpY2sgZm9yIFBJRCBiYXJzXG4gICAgZy5saW5lU3R5bGUoMSwgMHgzMzQxNTUsIDAuNyk7XG4gICAgZy5saW5lQmV0d2VlbihtZXRlclggLSAyLCBiYXJNaWRZLCBzci54ICsgc3IudyAtIDgsIGJhck1pZFkpO1xuXG4gICAgdGVybXMuZm9yRWFjaCgodCwgaWR4KSA9PiB7XG4gICAgICBjb25zdCBieCA9IG1ldGVyWCArIGlkeCAqIGJhclNwYWNpbmcgKyAoYmFyU3BhY2luZyAtIGJhclcpICogMC41O1xuICAgICAgZy5maWxsU3R5bGUoMHgwYjE2MjgsIDAuOSk7XG4gICAgICBnLmZpbGxSZWN0KGJ4LCBwbG90WSwgYmFyVywgcGxvdEgpO1xuICAgICAgY29uc3Qgbm9ybSA9IGNsYW1wKHQudmFsIC8gNzUwLCAtMSwgMSk7XG4gICAgICBjb25zdCBiaCA9IE1hdGguYWJzKG5vcm0pICogYmFySGFsZkg7XG4gICAgICBpZiAoYmggPiAxKSB7XG4gICAgICAgIGcuZmlsbFN0eWxlKHQuY29sLCAwLjg1KTtcbiAgICAgICAgaWYgKG5vcm0gPj0gMCkge1xuICAgICAgICAgIGcuZmlsbFJlY3QoYnggKyAxLCBiYXJNaWRZIC0gYmgsIGJhclcgLSAyLCBiaCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgZy5maWxsUmVjdChieCArIDEsIGJhck1pZFksIGJhclcgLSAyLCBiaCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGcubGluZVN0eWxlKDEsIDB4MWUzYTVmLCAwLjcpO1xuICAgICAgZy5zdHJva2VSZWN0KGJ4LCBwbG90WSwgYmFyVywgcGxvdEgpO1xuICAgIH0pO1xuXG4gICAgLy8gVXBkYXRlIGNyaXNwIHNjb3BlIHRlbGVtZXRyeSB0ZXh0XG4gICAgaWYgKG0uc3RhdHVzID09PSAnb3NjaWxsYXRpbmcnKSB7XG4gICAgICB0aGlzLnNjb3BlU3RhdHVzVGV4dC5zZXRUZXh0KCdcdTI1Q0YgT1NDSUxMQVRJTkcnKS5zZXRDb2xvcignI2ZmMmE1NScpO1xuICAgIH0gZWxzZSBpZiAobS5zdGF0dXMgPT09ICdzZXR0bGVkJykge1xuICAgICAgdGhpcy5zY29wZVN0YXR1c1RleHQuc2V0VGV4dCgnXHUyNUNGIFNFVFRMRUQnKS5zZXRDb2xvcignIzAwZjVhMCcpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnNjb3BlU3RhdHVzVGV4dC5zZXRUZXh0KCdcdTI1Q0YgU0VUVExJTkcnKS5zZXRDb2xvcignI2ZmYjAyMCcpO1xuICAgIH1cblxuICAgIGNvbnN0IGVyclNpZ24gPSBtLmVycm9yID49IDAgPyAnKycgOiAnJztcbiAgICB0aGlzLnNjb3BlRXJyVGV4dC5zZXRUZXh0KGBFUlI6ICR7ZXJyU2lnbn0ke20uZXJyb3IudG9GaXhlZCgxKX1tbWApO1xuICAgIHRoaXMuc2NvcGVPdlRleHQuc2V0VGV4dChgT1ZTOiAke01hdGgucm91bmQobS5wZWFrT3ZlcnNob290UGN0KX0lYCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBTbGlja1pvbmUsIFRyYWNrQ29uZmlnIH0gZnJvbSAnLi90eXBlcyc7XG5cbmZ1bmN0aW9uIHJlcGVhdGluZ1NsaWNrWm9uZXMoXG4gIG1pblg6IG51bWJlcixcbiAgbWF4WDogbnVtYmVyLFxuICBwZXJpb2Q6IG51bWJlcixcbiAgb2Zmc2V0OiBudW1iZXIsXG4gIGxlbmd0aDogbnVtYmVyXG4pOiBTbGlja1pvbmVbXSB7XG4gIGNvbnN0IHpvbmVzOiBTbGlja1pvbmVbXSA9IFtdO1xuICBjb25zdCBmaXJzdElkeCA9IE1hdGguZmxvb3IoKG1pblggLSBvZmZzZXQgLSBsZW5ndGgpIC8gcGVyaW9kKTtcbiAgY29uc3QgbGFzdElkeCA9IE1hdGguY2VpbCgobWF4WCAtIG9mZnNldCkgLyBwZXJpb2QpO1xuICBmb3IgKGxldCBpID0gZmlyc3RJZHg7IGkgPD0gbGFzdElkeDsgaSsrKSB7XG4gICAgY29uc3Qgc3RhcnRYID0gaSAqIHBlcmlvZCArIG9mZnNldDtcbiAgICBjb25zdCBlbmRYID0gc3RhcnRYICsgbGVuZ3RoO1xuICAgIGlmIChlbmRYID49IG1pblggJiYgc3RhcnRYIDw9IG1heFggJiYgc3RhcnRYID49IDIyMCkge1xuICAgICAgem9uZXMucHVzaCh7IHN0YXJ0WCwgZW5kWCB9KTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIHpvbmVzO1xufVxuXG5leHBvcnQgY29uc3QgVFJBQ0tTOiBUcmFja0NvbmZpZ1tdID0gW1xuICB7XG4gICAgaWQ6IDAsXG4gICAgY29kZTogJ1RSSy0wMScsXG4gICAgbmFtZTogJ1N0ZXAgUmVzcG9uc2UnLFxuICAgIHN1YnRpdGxlOiAnUHJvcG9ydGlvbmFsICYgRGVyaXZhdGl2ZSBEYW1waW5nJyxcbiAgICBoaW50OiAnSGlnaCBQIHdpdGhvdXQgRCBjYXVzZXMgd2lsZCBvdmVyc2hvb3QuIERpYWwgUCAmIHJhaXNlIEQgdG8gYnJha2Ugc21vb3RobHkuJyxcbiAgICBmb3J3YXJkU3BlZWQ6IDIzMCxcbiAgICB0b2xlcmFuY2VQeDogMTEsXG4gICAgcmVxdWlyZWRMb2NrU2VjOiAzLjQsXG4gICAgaW5pdGlhbEdhaW5zOiB7IHA6IDguMiwgaTogMC4wLCBkOiAwLjIgfSxcbiAgICB0YXJnZXRZQXQ6ICh4OiBudW1iZXIpOiBudW1iZXIgPT4ge1xuICAgICAgaWYgKHggPCAxNjApIHJldHVybiAwO1xuICAgICAgY29uc3QgY3ljbGUgPSBNYXRoLmZsb29yKCh4IC0gMTYwKSAvIDc2MCk7XG4gICAgICByZXR1cm4gY3ljbGUgJSAyID09PSAwID8gLTUyIDogNTI7XG4gICAgfSxcbiAgICBkaXN0dXJiYW5jZUF0OiAoKSA9PiAwLFxuICAgIGZyaWN0aW9uQXQ6ICgpID0+IDEuMCxcbiAgICBnZXRTbGlja1pvbmVzOiAoKSA9PiBbXSxcbiAgICBoYXNXaW5kOiBmYWxzZSxcbiAgICBoYXNTbGljazogZmFsc2UsXG4gIH0sXG4gIHtcbiAgICBpZDogMSxcbiAgICBjb2RlOiAnVFJLLTAyJyxcbiAgICBuYW1lOiAnU3RlYWR5IERyaWZ0JyxcbiAgICBzdWJ0aXRsZTogJ0ludGVncmFsIEJpYXMgRWxpbWluYXRpb24nLFxuICAgIGhpbnQ6ICdDb25zdGFudCBjcm9zc3dpbmQgcHVzaGVzIHRoZSByb2JvdCBvZmYtbGluZS4gUmFpc2UgSSB0byB6ZXJvIG91dCBzdGVhZHkgZHJpZnQuJyxcbiAgICBmb3J3YXJkU3BlZWQ6IDIzNSxcbiAgICB0b2xlcmFuY2VQeDogMTAsXG4gICAgcmVxdWlyZWRMb2NrU2VjOiAzLjUsXG4gICAgaW5pdGlhbEdhaW5zOiB7IHA6IDQuMCwgaTogMC4wLCBkOiAyLjMgfSxcbiAgICB0YXJnZXRZQXQ6ICh4OiBudW1iZXIpOiBudW1iZXIgPT4ge1xuICAgICAgaWYgKHggPCAyNDApIHJldHVybiAwO1xuICAgICAgY29uc3QgY3ljbGUgPSBNYXRoLmZsb29yKCh4IC0gMjQwKSAvIDk4MCk7XG4gICAgICByZXR1cm4gY3ljbGUgJSAyID09PSAwID8gLTI2IDogMjY7XG4gICAgfSxcbiAgICBkaXN0dXJiYW5jZUF0OiAoeDogbnVtYmVyKTogbnVtYmVyID0+ICh4ID4gMTAwID8gMTM1MCA6IDApLFxuICAgIGZyaWN0aW9uQXQ6ICgpID0+IDEuMCxcbiAgICBnZXRTbGlja1pvbmVzOiAoKSA9PiBbXSxcbiAgICBoYXNXaW5kOiB0cnVlLFxuICAgIGhhc1NsaWNrOiBmYWxzZSxcbiAgfSxcbiAge1xuICAgIGlkOiAyLFxuICAgIGNvZGU6ICdUUkstMDMnLFxuICAgIG5hbWU6ICdMb3ctRnJpY3Rpb24gRHJvcCcsXG4gICAgc3VidGl0bGU6ICdUcmFjdGlvbiBMb3NzICYgQW50aS1TbGlwIERhbXBpbmcnLFxuICAgIGhpbnQ6ICdTbGljayB6b25lcyBzbGFzaCB3aGVlbCBncmlwISBNb2RlcmF0ZSBQIGFuZCBib29zdCBEIHNvIHRoZSBjaGFzc2lzIGRvZXMgbm90IHNsaWRlLicsXG4gICAgZm9yd2FyZFNwZWVkOiAyNDUsXG4gICAgdG9sZXJhbmNlUHg6IDExLFxuICAgIHJlcXVpcmVkTG9ja1NlYzogMy42LFxuICAgIGluaXRpYWxHYWluczogeyBwOiA4LjYsIGk6IDAuNSwgZDogMC40IH0sXG4gICAgdGFyZ2V0WUF0OiAoeDogbnVtYmVyKTogbnVtYmVyID0+IHtcbiAgICAgIGlmICh4IDwgMTgwKSByZXR1cm4gMDtcbiAgICAgIGNvbnN0IGN5Y2xlID0gTWF0aC5mbG9vcigoeCAtIDE4MCkgLyA4MjApO1xuICAgICAgcmV0dXJuIGN5Y2xlICUgMiA9PT0gMCA/IC00NCA6IDQ0O1xuICAgIH0sXG4gICAgZGlzdHVyYmFuY2VBdDogKCkgPT4gMCxcbiAgICBmcmljdGlvbkF0OiAoeDogbnVtYmVyKTogbnVtYmVyID0+IHtcbiAgICAgIGlmICh4IDwgMjIwKSByZXR1cm4gMS4wO1xuICAgICAgY29uc3QgbW9kID0gKCgoeCAtIDMyMCkgJSA2MjApICsgNjIwKSAlIDYyMDtcbiAgICAgIHJldHVybiBtb2QgPCAyNTAgPyAwLjMgOiAxLjA7XG4gICAgfSxcbiAgICBnZXRTbGlja1pvbmVzOiAobWluWCwgbWF4WCkgPT4gcmVwZWF0aW5nU2xpY2tab25lcyhtaW5YLCBtYXhYLCA2MjAsIDMyMCwgMjUwKSxcbiAgICBoYXNXaW5kOiBmYWxzZSxcbiAgICBoYXNTbGljazogdHJ1ZSxcbiAgfSxcbiAge1xuICAgIGlkOiAzLFxuICAgIGNvZGU6ICdUUkstMDQnLFxuICAgIG5hbWU6ICdQcmVjaXNpb24gU2xhbG9tJyxcbiAgICBzdWJ0aXRsZTogJ0Z1bGwgUElEICsgRmluZSBDYWxpYnJhdGlvbicsXG4gICAgaGludDogJ1RpZ2h0IHRvbGVyYW5jZSB3aXRoIHdpbmQgJiBzbGljayBwYXRjaGVzLiBFbmdhZ2UgRklORSAwLjFcdTAwRDcgdG8gbG9jayBpbiBQLCBJICYgRC4nLFxuICAgIGZvcndhcmRTcGVlZDogMjUwLFxuICAgIHRvbGVyYW5jZVB4OiA4LjUsXG4gICAgcmVxdWlyZWRMb2NrU2VjOiAzLjgsXG4gICAgaW5pdGlhbEdhaW5zOiB7IHA6IDIuMSwgaTogMC4wLCBkOiAwLjQgfSxcbiAgICB0YXJnZXRZQXQ6ICh4OiBudW1iZXIpOiBudW1iZXIgPT4ge1xuICAgICAgaWYgKHggPCAxNjApIHJldHVybiAwO1xuICAgICAgY29uc3QgcyA9IE1hdGguc2luKCh4IC0gMTYwKSAqIDAuMDA1MikgKiA0ODtcbiAgICAgIGNvbnN0IHN0ZXAgPSBNYXRoLmZsb29yKCh4IC0gMTYwKSAvIDExMDApICUgMiA9PT0gMCA/IC0xMiA6IDEyO1xuICAgICAgcmV0dXJuIHMgKyBzdGVwO1xuICAgIH0sXG4gICAgZGlzdHVyYmFuY2VBdDogKHg6IG51bWJlcik6IG51bWJlciA9PiAoeCA+IDEyMCA/IDkyMCA6IDApLFxuICAgIGZyaWN0aW9uQXQ6ICh4OiBudW1iZXIpOiBudW1iZXIgPT4ge1xuICAgICAgaWYgKHggPCAyNjApIHJldHVybiAxLjA7XG4gICAgICBjb25zdCBtb2QgPSAoKCh4IC0gNDIwKSAlIDc4MCkgKyA3ODApICUgNzgwO1xuICAgICAgcmV0dXJuIG1vZCA8IDIwMCA/IDAuMzggOiAxLjA7XG4gICAgfSxcbiAgICBnZXRTbGlja1pvbmVzOiAobWluWCwgbWF4WCkgPT4gcmVwZWF0aW5nU2xpY2tab25lcyhtaW5YLCBtYXhYLCA3ODAsIDQyMCwgMjAwKSxcbiAgICBoYXNXaW5kOiB0cnVlLFxuICAgIGhhc1NsaWNrOiB0cnVlLFxuICB9LFxuXTtcblxuZXhwb3J0IGNvbnN0IEdBSU5fTElNSVRTID0ge1xuICBwOiB7IG1pbjogMCwgbWF4OiAxMiwgY29hcnNlU3RlcDogMC4xLCBmaW5lU3RlcDogMC4wMSwgZmluZUhhbGZXaW5kb3c6IDAuNiB9LFxuICBpOiB7IG1pbjogMCwgbWF4OiA4LCBjb2Fyc2VTdGVwOiAwLjEsIGZpbmVTdGVwOiAwLjAxLCBmaW5lSGFsZldpbmRvdzogMC40IH0sXG4gIGQ6IHsgbWluOiAwLCBtYXg6IDYsIGNvYXJzZVN0ZXA6IDAuMSwgZmluZVN0ZXA6IDAuMDEsIGZpbmVIYWxmV2luZG93OiAwLjMgfSxcbn0gYXMgY29uc3Q7XG4iLCAiaW1wb3J0IHsgT3NjU2FtcGxlLCBQYXRoUG9pbnQsIFBpZEdhaW5zLCBTaW1NZXRyaWNzLCBUcmFja0NvbmZpZywgV2F2ZVN0YXR1cyB9IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHsgR0FJTl9MSU1JVFMgfSBmcm9tICcuL3RyYWNrcyc7XG5cbmNvbnN0IE1BWF9PU0NfU0FNUExFUyA9IDMwMDtcbmNvbnN0IE1BWF9QQVRIX1BPSU5UUyA9IDI2MDtcbmNvbnN0IE1BWF9ZID0gMTEyO1xuXG5leHBvcnQgZnVuY3Rpb24gY2xhbXAodjogbnVtYmVyLCBsbzogbnVtYmVyLCBoaTogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIHYgPCBsbyA/IGxvIDogdiA+IGhpID8gaGkgOiB2O1xufVxuXG5leHBvcnQgY2xhc3MgUGlkU2ltdWxhdGlvbiB7XG4gIHRyYWNrOiBUcmFja0NvbmZpZztcbiAgZ2FpbnM6IFBpZEdhaW5zO1xuXG4gIHggPSAwO1xuICB5ID0gMDtcbiAgdnkgPSAwO1xuICBhbmdsZSA9IDA7XG4gIGludGVncmFsID0gMDtcbiAgcHJldkVycm9yID0gMDtcbiAgcHJldlRhcmdldFkgPSAwO1xuICBlZmZlY3RpdmVDb250cm9sID0gMDtcblxuICBvc2NFbmVyZ3kgPSAwO1xuICBwZWFrT3ZlcnNob290UGN0ID0gMDtcbiAgbGFzdFN0ZXBTaXplID0gNTI7XG4gIGxhc3RTdGVwU2lnbiA9IDE7XG4gIG1heE92ZXJzaG9vdFB4ID0gMDtcblxuICBsb2NrU2VjID0gMDtcbiAgc3RlcEdyYWNlU2VjID0gMDtcbiAgZWxhcHNlZFNlYyA9IDA7XG4gIHBhc3NlZCA9IGZhbHNlO1xuXG4gIHVQID0gMDtcbiAgdUkgPSAwO1xuICB1RCA9IDA7XG4gIHVUb3RhbCA9IDA7XG4gIHN0YXR1czogV2F2ZVN0YXR1cyA9ICdzZXR0bGluZyc7XG5cbiAgb3NjU2FtcGxlczogT3NjU2FtcGxlW10gPSBbXTtcbiAgcGF0aFBvaW50czogUGF0aFBvaW50W10gPSBbXTtcblxuICBwcml2YXRlIHNhbXBsZUFjY3VtID0gMDtcbiAgcHJpdmF0ZSBwYXRoQWNjdW0gPSAwO1xuICBwcml2YXRlIHByZXZFcnJvclNpZ24gPSAwO1xuXG4gIGNvbnN0cnVjdG9yKHRyYWNrOiBUcmFja0NvbmZpZywgZ2FpbnM/OiBQaWRHYWlucykge1xuICAgIHRoaXMudHJhY2sgPSB0cmFjaztcbiAgICB0aGlzLmdhaW5zID0gZ2FpbnMgPyB7IC4uLmdhaW5zIH0gOiB7IC4uLnRyYWNrLmluaXRpYWxHYWlucyB9O1xuICAgIHRoaXMucmVzZXQoKTtcbiAgfVxuXG4gIHNldFRyYWNrKHRyYWNrOiBUcmFja0NvbmZpZywgZ2FpbnM/OiBQaWRHYWlucyk6IHZvaWQge1xuICAgIHRoaXMudHJhY2sgPSB0cmFjaztcbiAgICB0aGlzLmdhaW5zID0gZ2FpbnMgPyB7IC4uLmdhaW5zIH0gOiB7IC4uLnRyYWNrLmluaXRpYWxHYWlucyB9O1xuICAgIHRoaXMucmVzZXQoKTtcbiAgfVxuXG4gIHNldEdhaW5zKHBhcnRpYWw6IFBhcnRpYWw8UGlkR2FpbnM+KTogdm9pZCB7XG4gICAgaWYgKHBhcnRpYWwucCAhPT0gdW5kZWZpbmVkICYmIE51bWJlci5pc0Zpbml0ZShwYXJ0aWFsLnApKSB7XG4gICAgICB0aGlzLmdhaW5zLnAgPSBjbGFtcChwYXJ0aWFsLnAsIEdBSU5fTElNSVRTLnAubWluLCBHQUlOX0xJTUlUUy5wLm1heCk7XG4gICAgfVxuICAgIGlmIChwYXJ0aWFsLmkgIT09IHVuZGVmaW5lZCAmJiBOdW1iZXIuaXNGaW5pdGUocGFydGlhbC5pKSkge1xuICAgICAgdGhpcy5nYWlucy5pID0gY2xhbXAocGFydGlhbC5pLCBHQUlOX0xJTUlUUy5pLm1pbiwgR0FJTl9MSU1JVFMuaS5tYXgpO1xuICAgIH1cbiAgICBpZiAocGFydGlhbC5kICE9PSB1bmRlZmluZWQgJiYgTnVtYmVyLmlzRmluaXRlKHBhcnRpYWwuZCkpIHtcbiAgICAgIHRoaXMuZ2FpbnMuZCA9IGNsYW1wKHBhcnRpYWwuZCwgR0FJTl9MSU1JVFMuZC5taW4sIEdBSU5fTElNSVRTLmQubWF4KTtcbiAgICB9XG4gIH1cblxuICByZXNldCgpOiB2b2lkIHtcbiAgICB0aGlzLnggPSAwO1xuICAgIHRoaXMueSA9IHRoaXMudHJhY2sudGFyZ2V0WUF0KDApO1xuICAgIHRoaXMudnkgPSAwO1xuICAgIHRoaXMuYW5nbGUgPSAwO1xuICAgIHRoaXMuaW50ZWdyYWwgPSAwO1xuICAgIHRoaXMucHJldkVycm9yID0gMDtcbiAgICB0aGlzLnByZXZUYXJnZXRZID0gdGhpcy55O1xuICAgIHRoaXMuZWZmZWN0aXZlQ29udHJvbCA9IDA7XG5cbiAgICB0aGlzLm9zY0VuZXJneSA9IDA7XG4gICAgdGhpcy5wZWFrT3ZlcnNob290UGN0ID0gMDtcbiAgICB0aGlzLmxhc3RTdGVwU2l6ZSA9IDUyO1xuICAgIHRoaXMubGFzdFN0ZXBTaWduID0gMTtcbiAgICB0aGlzLm1heE92ZXJzaG9vdFB4ID0gMDtcblxuICAgIHRoaXMubG9ja1NlYyA9IDA7XG4gICAgdGhpcy5zdGVwR3JhY2VTZWMgPSAwO1xuICAgIHRoaXMuZWxhcHNlZFNlYyA9IDA7XG4gICAgdGhpcy5wYXNzZWQgPSBmYWxzZTtcblxuICAgIHRoaXMudVAgPSAwO1xuICAgIHRoaXMudUkgPSAwO1xuICAgIHRoaXMudUQgPSAwO1xuICAgIHRoaXMudVRvdGFsID0gMDtcbiAgICB0aGlzLnN0YXR1cyA9ICdzZXR0bGluZyc7XG5cbiAgICB0aGlzLm9zY1NhbXBsZXMgPSBbXTtcbiAgICB0aGlzLnBhdGhQb2ludHMgPSBbXTtcbiAgICB0aGlzLnNhbXBsZUFjY3VtID0gMDtcbiAgICB0aGlzLnBhdGhBY2N1bSA9IDA7XG4gICAgdGhpcy5wcmV2RXJyb3JTaWduID0gMDtcblxuICAgIC8vIFNlZWQgaW5pdGlhbCBwYXRoIHBvaW50XG4gICAgdGhpcy5wYXRoUG9pbnRzLnB1c2goe1xuICAgICAgeDogdGhpcy54LFxuICAgICAgeTogdGhpcy55LFxuICAgICAgdGFyZ2V0WTogdGhpcy55LFxuICAgICAgc3RhdHVzOiAnc2V0dGxlZCcsXG4gICAgfSk7XG4gIH1cblxuICBzdGVwKGR0UmF3OiBudW1iZXIsIGNhbldpbiA9IHRydWUpOiB7IGp1c3RQYXNzZWQ6IGJvb2xlYW47IGVudGVyZWRTbGljazogYm9vbGVhbjsgb3NjQWxlcnQ6IGJvb2xlYW4gfSB7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbihNYXRoLm1heChkdFJhdywgMCksIDAuMDUpO1xuICAgIGlmIChkdCA8PSAwKSByZXR1cm4geyBqdXN0UGFzc2VkOiBmYWxzZSwgZW50ZXJlZFNsaWNrOiBmYWxzZSwgb3NjQWxlcnQ6IGZhbHNlIH07XG5cbiAgICBjb25zdCBwcmV2T25TbGljayA9IHRoaXMudHJhY2suZnJpY3Rpb25BdCh0aGlzLngpIDwgMC42O1xuXG4gICAgLy8gQWR2YW5jZSBmb3J3YXJkIGFsb25nIHRlc3QgdHJhY2tcbiAgICB0aGlzLnggKz0gdGhpcy50cmFjay5mb3J3YXJkU3BlZWQgKiBkdDtcbiAgICB0aGlzLmVsYXBzZWRTZWMgKz0gZHQ7XG5cbiAgICBjb25zdCB0YXJnZXRZID0gdGhpcy50cmFjay50YXJnZXRZQXQodGhpcy54KTtcbiAgICBjb25zdCB0YXJnZXREZWx0YSA9IHRhcmdldFkgLSB0aGlzLnByZXZUYXJnZXRZO1xuICAgIGNvbnN0IHJhd1RhcmdldFZ5ID0gdGFyZ2V0RGVsdGEgLyBkdDtcblxuICAgIC8vIERldGVjdCBzaGFycCBzdGVwIHRyYW5zaXRpb24gZm9yIG92ZXJzaG9vdCAmIGJyaWVmIGdyYWNlIHRyYWNraW5nXG4gICAgaWYgKE1hdGguYWJzKHRhcmdldERlbHRhKSA+IDE2KSB7XG4gICAgICB0aGlzLmxhc3RTdGVwU2l6ZSA9IE1hdGgubWF4KDI0LCBNYXRoLmFicyh0YXJnZXREZWx0YSkpO1xuICAgICAgdGhpcy5sYXN0U3RlcFNpZ24gPSBNYXRoLnNpZ24odGFyZ2V0RGVsdGEpO1xuICAgICAgdGhpcy5tYXhPdmVyc2hvb3RQeCA9IDA7XG4gICAgICB0aGlzLnN0ZXBHcmFjZVNlYyA9IDAuNjg7XG4gICAgICAvLyBJZ25vcmUgc3RlcC1lZGdlIHNpZ24gZmxpcCBhcyBhbiBvc2NpbGxhdGlvbiBjcm9zc2luZ1xuICAgICAgdGhpcy5wcmV2RXJyb3JTaWduID0gTWF0aC5zaWduKHRhcmdldFkgLSB0aGlzLnkpO1xuICAgIH1cbiAgICB0aGlzLnByZXZUYXJnZXRZID0gdGFyZ2V0WTtcblxuICAgIGNvbnN0IGVycm9yID0gdGFyZ2V0WSAtIHRoaXMueTtcbiAgICBjb25zdCBmcmljdGlvbiA9IHRoaXMudHJhY2suZnJpY3Rpb25BdCh0aGlzLngpO1xuICAgIGNvbnN0IG9uU2xpY2sgPSBmcmljdGlvbiA8IDAuNjtcbiAgICBjb25zdCBlbnRlcmVkU2xpY2sgPSAhcHJldk9uU2xpY2sgJiYgb25TbGljaztcbiAgICBjb25zdCBkaXN0dXJiYW5jZSA9IHRoaXMudHJhY2suZGlzdHVyYmFuY2VBdCh0aGlzLngpO1xuXG4gICAgLy8gUElEIENvbXB1dGF0aW9uIChjYWxpYnJhdGVkIHNvIFB+NC41LCBEfjMuMCBhY2hpZXZlcyBjcml0aWNhbCBkYW1waW5nIHpldGEgfiAxLjApXG4gICAgY29uc3Qga3BTY2FsZSA9IDIyLjA7XG4gICAgY29uc3Qga2lTY2FsZSA9IDE4LjA7XG4gICAgY29uc3Qga2RTY2FsZSA9IDYuODtcblxuICAgIC8vIEFudGktd2luZHVwIGludGVncmFsIGNsYW1waW5nXG4gICAgdGhpcy5pbnRlZ3JhbCA9IGNsYW1wKHRoaXMuaW50ZWdyYWwgKyBlcnJvciAqIGR0LCAtMTQwLCAxNDApO1xuICAgIGlmICh0aGlzLmdhaW5zLmkgPD0gMC4wMDEpIHtcbiAgICAgIHRoaXMuaW50ZWdyYWwgKj0gTWF0aC5tYXgoMCwgMSAtIGR0ICogNik7XG4gICAgfVxuXG4gICAgLy8gRGVyaXZhdGl2ZSBvbiBtZWFzdXJlbWVudCArIGNsYW1wZWQgdGFyZ2V0IHZlbG9jaXR5IChhdm9pZHMgaW5maW5pdGUgZGVyaXZhdGl2ZSBraWNrIG9uIHN0ZXAgZWRnZXMpXG4gICAgY29uc3QgY2xhbXBlZFRhcmdldFZ5ID0gY2xhbXAocmF3VGFyZ2V0VnksIC05MCwgOTApO1xuICAgIGNvbnN0IGVycm9yUmF0ZSA9IGNsYW1wZWRUYXJnZXRWeSAqIDAuMjUgLSB0aGlzLnZ5O1xuXG4gICAgdGhpcy51UCA9IHRoaXMuZ2FpbnMucCAqIGtwU2NhbGUgKiBlcnJvcjtcbiAgICB0aGlzLnVJID0gdGhpcy5nYWlucy5pICoga2lTY2FsZSAqIHRoaXMuaW50ZWdyYWw7XG4gICAgdGhpcy51RCA9IHRoaXMuZ2FpbnMuZCAqIGtkU2NhbGUgKiBlcnJvclJhdGU7XG4gICAgdGhpcy51VG90YWwgPSBjbGFtcCh0aGlzLnVQICsgdGhpcy51SSArIHRoaXMudUQsIC0zMjAwLCAzMjAwKTtcblxuICAgIC8vIFdoZWVsLWZsb29yIHRyYWN0aW9uICYgdGlyZSBzbGlwIGxhZ1xuICAgIC8vIE9uIG5vcm1hbCBmbG9vciwgdGlyZXMgdHJhbnNtaXQgc3RlZXJpbmcgcXVpY2tseTsgb24gc2xpY2sgcGF0Y2hlcyBncmlwIGRyb3BzIGFuZCBzdGVlcmluZyBsYWdzL3NsaWRlcyFcbiAgICBjb25zdCBncmlwUmVzcG9uc2VSYXRlID0gb25TbGljayA/IDQuMiA6IDI2LjA7XG4gICAgY29uc3QgdHJhY3Rpb25NdWx0ID0gb25TbGljayA/IDAuNDQgOiAxLjA7XG4gICAgdGhpcy5lZmZlY3RpdmVDb250cm9sICs9ICh0aGlzLnVUb3RhbCAqIHRyYWN0aW9uTXVsdCAtIHRoaXMuZWZmZWN0aXZlQ29udHJvbCkgKiBNYXRoLm1pbigxLCBncmlwUmVzcG9uc2VSYXRlICogZHQpO1xuXG4gICAgLy8gT24gc2xpY2sgcGF0Y2hlcywgZXhjZXNzaXZlIHN0ZWVyaW5nIGNvbW1hbmQgY2F1c2VzIHRpcmUgYnJlYWthd2F5IHNsaXAgcGVydHVyYmF0aW9uXG4gICAgbGV0IHNsaXBLaWNrID0gMDtcbiAgICBpZiAob25TbGljayAmJiBNYXRoLmFicyh0aGlzLnVUb3RhbCkgPiAzODApIHtcbiAgICAgIHNsaXBLaWNrID0gTWF0aC5zaW4odGhpcy5lbGFwc2VkU2VjICogMTkuMCkgKiAoTWF0aC5hYnModGhpcy51VG90YWwpIC0gMzgwKSAqIDAuMzI7XG4gICAgfVxuXG4gICAgLy8gTGF0ZXJhbCBkYW1waW5nIGlzIGludGVudGlvbmFsbHkgbG93IHNvIERlcml2YXRpdmUgKEQpIGlzIGNsZWFybHkgcmVxdWlyZWQgdG8gc3RvcCByaW5naW5nXG4gICAgY29uc3QgbmF0dXJhbERyYWcgPSBvblNsaWNrID8gMC4xNCA6IDAuNzI7XG4gICAgY29uc3QgYXkgPSB0aGlzLmVmZmVjdGl2ZUNvbnRyb2wgKyBkaXN0dXJiYW5jZSArIHNsaXBLaWNrIC0gdGhpcy52eSAqIG5hdHVyYWxEcmFnO1xuXG4gICAgdGhpcy52eSArPSBheSAqIGR0O1xuICAgIHRoaXMudnkgPSBjbGFtcCh0aGlzLnZ5LCAtNTIwLCA1MjApO1xuICAgIHRoaXMueSArPSB0aGlzLnZ5ICogZHQ7XG5cbiAgICAvLyBTb2Z0IHRyYWNrIHdhbGwgYnVtcGVycyAoa2VlcHMgcm9ib3QgaW5zaWRlIHRlc3QgbGFuZSlcbiAgICBpZiAodGhpcy55ID4gTUFYX1kpIHtcbiAgICAgIHRoaXMueSA9IE1BWF9ZO1xuICAgICAgdGhpcy52eSA9IC1NYXRoLmFicyh0aGlzLnZ5KSAqIDAuNDU7XG4gICAgICB0aGlzLm9zY0VuZXJneSA9IE1hdGgubWluKDEuNSwgdGhpcy5vc2NFbmVyZ3kgKyAwLjM1KTtcbiAgICB9IGVsc2UgaWYgKHRoaXMueSA8IC1NQVhfWSkge1xuICAgICAgdGhpcy55ID0gLU1BWF9ZO1xuICAgICAgdGhpcy52eSA9IE1hdGguYWJzKHRoaXMudnkpICogMC40NTtcbiAgICAgIHRoaXMub3NjRW5lcmd5ID0gTWF0aC5taW4oMS41LCB0aGlzLm9zY0VuZXJneSArIDAuMzUpO1xuICAgIH1cblxuICAgIC8vIFZpc3VhbCBoZWFkaW5nIGFuZ2xlIGZyb20gdmVsb2NpdHkgdmVjdG9yXG4gICAgY29uc3QgZGVzaXJlZEFuZ2xlID0gY2xhbXAoTWF0aC5hdGFuMih0aGlzLnZ5LCB0aGlzLnRyYWNrLmZvcndhcmRTcGVlZCksIC0wLjcyLCAwLjcyKTtcbiAgICB0aGlzLmFuZ2xlICs9IChkZXNpcmVkQW5nbGUgLSB0aGlzLmFuZ2xlKSAqIE1hdGgubWluKDEsIDE0ICogZHQpO1xuXG4gICAgLy8gT3NjaWxsYXRpb24gJiBvdmVyc2hvb3QgYW5hbHlzaXNcbiAgICBjb25zdCBlcnJTaWduID0gTWF0aC5hYnMoZXJyb3IpID4gNCA/IE1hdGguc2lnbihlcnJvcikgOiAwO1xuICAgIGxldCBvc2NBbGVydCA9IGZhbHNlO1xuICAgIGlmIChlcnJTaWduICE9PSAwICYmIHRoaXMucHJldkVycm9yU2lnbiAhPT0gMCAmJiBlcnJTaWduICE9PSB0aGlzLnByZXZFcnJvclNpZ24gJiYgdGhpcy5zdGVwR3JhY2VTZWMgPD0gMC4xNSkge1xuICAgICAgLy8gWmVybyBjcm9zc2luZyB3aXRoIHZlbG9jaXR5IGluZGljYXRlcyBvdmVyc2hvb3Qvb3NjaWxsYXRpb25cbiAgICAgIGNvbnN0IGNyb3NzaW5nQm9vc3QgPSBjbGFtcChNYXRoLmFicyh0aGlzLnZ5KSAvIDE0MCwgMC4xNCwgMC42NSk7XG4gICAgICB0aGlzLm9zY0VuZXJneSA9IE1hdGgubWluKDEuNSwgdGhpcy5vc2NFbmVyZ3kgKyBjcm9zc2luZ0Jvb3N0KTtcbiAgICAgIGlmICh0aGlzLm9zY0VuZXJneSA+IDAuNzUpIHtcbiAgICAgICAgb3NjQWxlcnQgPSB0cnVlO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoZXJyU2lnbiAhPT0gMCkge1xuICAgICAgdGhpcy5wcmV2RXJyb3JTaWduID0gZXJyU2lnbjtcbiAgICB9XG4gICAgLy8gRmFzdGVyIGRlY2F5IHdoZW4gdHJhY2tpbmcgY2FsbWx5IGluc2lkZSB0b2xlcmFuY2VcbiAgICBjb25zdCBvc2NEZWNheSA9IE1hdGguYWJzKGVycm9yKSA8PSB0aGlzLnRyYWNrLnRvbGVyYW5jZVB4ICYmIE1hdGguYWJzKHRoaXMudnkpIDwgNDAgPyAxLjE1IDogMC40ODtcbiAgICB0aGlzLm9zY0VuZXJneSA9IE1hdGgubWF4KDAsIHRoaXMub3NjRW5lcmd5IC0gZHQgKiBvc2NEZWNheSk7XG5cbiAgICAvLyBPdmVyc2hvb3QgcGFzdCB0YXJnZXQgYWZ0ZXIgYSBzdGVwXG4gICAgY29uc3Qgb3ZlcnNob290U2lnbmVkID0gLWVycm9yICogdGhpcy5sYXN0U3RlcFNpZ247XG4gICAgaWYgKG92ZXJzaG9vdFNpZ25lZCA+IHRoaXMubWF4T3ZlcnNob290UHggJiYgdGhpcy5lbGFwc2VkU2VjID4gMC40KSB7XG4gICAgICB0aGlzLm1heE92ZXJzaG9vdFB4ID0gb3ZlcnNob290U2lnbmVkO1xuICAgIH1cbiAgICB0aGlzLnBlYWtPdmVyc2hvb3RQY3QgPSBjbGFtcCgodGhpcy5tYXhPdmVyc2hvb3RQeCAvIHRoaXMubGFzdFN0ZXBTaXplKSAqIDEwMCwgMCwgMTk5KTtcblxuICAgIC8vIENsYXNzaWZ5IHN0YXR1cyBmb3Igb3NjaWxsb3Njb3BlICYgcGF0aCBjb2xvclxuICAgIGNvbnN0IGFic0VyciA9IE1hdGguYWJzKGVycm9yKTtcbiAgICBjb25zdCB0b2wgPSB0aGlzLnRyYWNrLnRvbGVyYW5jZVB4O1xuICAgIGlmICgoYWJzRXJyID4gdG9sICogMi42ICYmIHRoaXMuc3RlcEdyYWNlU2VjIDw9IDAuMSkgfHwgdGhpcy5vc2NFbmVyZ3kgPiAwLjYyIHx8IChvblNsaWNrICYmIE1hdGguYWJzKHRoaXMudnkpID4gMTM1KSkge1xuICAgICAgdGhpcy5zdGF0dXMgPSAnb3NjaWxsYXRpbmcnO1xuICAgIH0gZWxzZSBpZiAoYWJzRXJyIDw9IHRvbCAmJiBNYXRoLmFicyh0aGlzLnZ5KSA8IDYyICYmIHRoaXMub3NjRW5lcmd5IDwgMC4zMikge1xuICAgICAgdGhpcy5zdGF0dXMgPSAnc2V0dGxlZCc7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc3RhdHVzID0gJ3NldHRsaW5nJztcbiAgICB9XG5cbiAgICAvLyBTdGFiaWxpdHkgbG9jayBwcm9ncmVzc1xuICAgIGlmICh0aGlzLnN0ZXBHcmFjZVNlYyA+IDApIHtcbiAgICAgIHRoaXMuc3RlcEdyYWNlU2VjID0gTWF0aC5tYXgoMCwgdGhpcy5zdGVwR3JhY2VTZWMgLSBkdCk7XG4gICAgfVxuXG4gICAgbGV0IGp1c3RQYXNzZWQgPSBmYWxzZTtcbiAgICBpZiAoY2FuV2luICYmICF0aGlzLnBhc3NlZCAmJiB0aGlzLmVsYXBzZWRTZWMgPiAwLjYpIHtcbiAgICAgIGlmICh0aGlzLnN0YXR1cyA9PT0gJ3NldHRsZWQnKSB7XG4gICAgICAgIHRoaXMubG9ja1NlYyA9IE1hdGgubWluKHRoaXMudHJhY2sucmVxdWlyZWRMb2NrU2VjLCB0aGlzLmxvY2tTZWMgKyBkdCk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMuc3RlcEdyYWNlU2VjIDw9IDApIHtcbiAgICAgICAgY29uc3QgZHJhaW5SYXRlID0gdGhpcy5zdGF0dXMgPT09ICdvc2NpbGxhdGluZycgPyAxLjQgOiAwLjQ1O1xuICAgICAgICB0aGlzLmxvY2tTZWMgPSBNYXRoLm1heCgwLCB0aGlzLmxvY2tTZWMgLSBkdCAqIGRyYWluUmF0ZSk7XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5sb2NrU2VjID49IHRoaXMudHJhY2sucmVxdWlyZWRMb2NrU2VjKSB7XG4gICAgICAgIHRoaXMucGFzc2VkID0gdHJ1ZTtcbiAgICAgICAganVzdFBhc3NlZCA9IHRydWU7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gUmVjb3JkIG9zY2lsbG9zY29wZSAmIHBhdGggc2FtcGxlcyBhdCB+NjAgSHpcbiAgICB0aGlzLnNhbXBsZUFjY3VtICs9IGR0O1xuICAgIGlmICh0aGlzLnNhbXBsZUFjY3VtID49IDAuMDE2KSB7XG4gICAgICB0aGlzLnNhbXBsZUFjY3VtID0gMDtcbiAgICAgIHRoaXMub3NjU2FtcGxlcy5wdXNoKHtcbiAgICAgICAgdDogdGhpcy5lbGFwc2VkU2VjLFxuICAgICAgICBlcnJvcixcbiAgICAgICAgc3RhdHVzOiB0aGlzLnN0YXR1cyxcbiAgICAgICAgb25TbGljayxcbiAgICAgIH0pO1xuICAgICAgaWYgKHRoaXMub3NjU2FtcGxlcy5sZW5ndGggPiBNQVhfT1NDX1NBTVBMRVMpIHtcbiAgICAgICAgdGhpcy5vc2NTYW1wbGVzLnNoaWZ0KCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy5wYXRoQWNjdW0gKz0gZHQ7XG4gICAgaWYgKHRoaXMucGF0aEFjY3VtID49IDAuMDE2KSB7XG4gICAgICB0aGlzLnBhdGhBY2N1bSA9IDA7XG4gICAgICB0aGlzLnBhdGhQb2ludHMucHVzaCh7XG4gICAgICAgIHg6IHRoaXMueCxcbiAgICAgICAgeTogdGhpcy55LFxuICAgICAgICB0YXJnZXRZLFxuICAgICAgICBzdGF0dXM6IHRoaXMuc3RhdHVzLFxuICAgICAgfSk7XG4gICAgICBpZiAodGhpcy5wYXRoUG9pbnRzLmxlbmd0aCA+IE1BWF9QQVRIX1BPSU5UUykge1xuICAgICAgICB0aGlzLnBhdGhQb2ludHMuc2hpZnQoKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLnByZXZFcnJvciA9IGVycm9yO1xuICAgIHJldHVybiB7IGp1c3RQYXNzZWQsIGVudGVyZWRTbGljaywgb3NjQWxlcnQgfTtcbiAgfVxuXG4gIGdldE1ldHJpY3MoKTogU2ltTWV0cmljcyB7XG4gICAgY29uc3QgdGFyZ2V0WSA9IHRoaXMudHJhY2sudGFyZ2V0WUF0KHRoaXMueCk7XG4gICAgY29uc3QgZnJpY3Rpb24gPSB0aGlzLnRyYWNrLmZyaWN0aW9uQXQodGhpcy54KTtcbiAgICByZXR1cm4ge1xuICAgICAgeDogdGhpcy54LFxuICAgICAgeTogdGhpcy55LFxuICAgICAgdnk6IHRoaXMudnksXG4gICAgICBhbmdsZTogdGhpcy5hbmdsZSxcbiAgICAgIHRhcmdldFksXG4gICAgICBlcnJvcjogdGFyZ2V0WSAtIHRoaXMueSxcbiAgICAgIHVQOiB0aGlzLnVQLFxuICAgICAgdUk6IHRoaXMudUksXG4gICAgICB1RDogdGhpcy51RCxcbiAgICAgIHVUb3RhbDogdGhpcy51VG90YWwsXG4gICAgICBmcmljdGlvbixcbiAgICAgIG9uU2xpY2s6IGZyaWN0aW9uIDwgMC42LFxuICAgICAgZGlzdHVyYmFuY2U6IHRoaXMudHJhY2suZGlzdHVyYmFuY2VBdCh0aGlzLngpLFxuICAgICAgc3RhdHVzOiB0aGlzLnN0YXR1cyxcbiAgICAgIG9zY0VuZXJneTogdGhpcy5vc2NFbmVyZ3ksXG4gICAgICBwZWFrT3ZlcnNob290UGN0OiB0aGlzLnBlYWtPdmVyc2hvb3RQY3QsXG4gICAgICBsb2NrU2VjOiB0aGlzLmxvY2tTZWMsXG4gICAgICBsb2NrUHJvZ3Jlc3M6IGNsYW1wKHRoaXMubG9ja1NlYyAvIHRoaXMudHJhY2sucmVxdWlyZWRMb2NrU2VjLCAwLCAxKSxcbiAgICAgIGVsYXBzZWRTZWM6IHRoaXMuZWxhcHNlZFNlYyxcbiAgICAgIHBhc3NlZDogdGhpcy5wYXNzZWQsXG4gICAgfTtcbiAgfVxuXG4gIGNvbXB1dGVHcmFkZSgpOiAnUycgfCAnQScgfCAnQicge1xuICAgIGlmICh0aGlzLnBlYWtPdmVyc2hvb3RQY3QgPCAxNCAmJiB0aGlzLmVsYXBzZWRTZWMgPCAxMikgcmV0dXJuICdTJztcbiAgICBpZiAodGhpcy5wZWFrT3ZlcnNob290UGN0IDwgMzAgJiYgdGhpcy5lbGFwc2VkU2VjIDwgMjIpIHJldHVybiAnQSc7XG4gICAgcmV0dXJuICdCJztcbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmV4cG9ydCBjbGFzcyBMYWJBdWRpbyB7XG4gIHByaXZhdGUgbWdyOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuICBwcml2YXRlIG1vdG9yT3NjOiBPc2NpbGxhdG9yTm9kZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIG1vdG9yR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBtb3RvckZpbHRlcjogQmlxdWFkRmlsdGVyTm9kZSB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubWdyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjI4LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjYyLFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdwaWRfYmVuY2hfbXV0ZWQnLFxuICAgICAgZGVmYXVsdFNmeE1pbkdhcE1zOiAzMixcbiAgICB9KTtcbiAgfVxuXG4gIGFzeW5jIHByZWxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5sb2FkZWQgPSB0cnVlO1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCB0aGlzLm1nci5sb2FkKHtcbiAgICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL2xhYl9iZ20ubXAzJyxcbiAgICAgICAgdGljazogJ2Fzc2V0cy9hdWRpby9zZnhfdGljay53YXYnLFxuICAgICAgICBmaW5lOiAnYXNzZXRzL2F1ZGlvL3NmeF9maW5lX3RvZ2dsZS53YXYnLFxuICAgICAgICBzZXR0bGVkOiAnYXNzZXRzL2F1ZGlvL3NmeF9zZXR0bGVkLndhdicsXG4gICAgICAgIHdhcm46ICdhc3NldHMvYXVkaW8vc2Z4X29zY193YXJuLndhdicsXG4gICAgICAgIHJlc2V0OiAnYXNzZXRzL2F1ZGlvL3NmeF9yZXNldC53YXYnLFxuICAgICAgICBzbGlwOiAnYXNzZXRzL2F1ZGlvL3NmeF9zbGlwLndhdicsXG4gICAgICB9KTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEF1ZGlvIGRlY29kZSBjYW4gc2FmZWx5IGZhaWwgaW4gaGVhZGxlc3Mvb2ZmbGluZSBlbnZpcm9ubWVudHNcbiAgICB9XG4gIH1cblxuICB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgICB0aGlzLm1nci51bmxvY2soKTtcbiAgICBpZiAoIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMubWdyLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjI4LCBmYWRlTXM6IDYwMCB9KTtcbiAgICB9XG4gICAgdGhpcy5lbnN1cmVNb3RvclN5bnRoKCk7XG4gIH1cblxuICBwcml2YXRlIGVuc3VyZU1vdG9yU3ludGgoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubW90b3JPc2MgfHwgIXRoaXMubWdyLmNvbnRleHQgfHwgIXRoaXMubWdyLnNmeEdhaW4pIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgY3R4ID0gdGhpcy5tZ3IuY29udGV4dDtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBjb25zdCBmaWx0ZXIgPSBjdHguY3JlYXRlQmlxdWFkRmlsdGVyKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcblxuICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS52YWx1ZSA9IDkyO1xuXG4gICAgICBmaWx0ZXIudHlwZSA9ICdsb3dwYXNzJztcbiAgICAgIGZpbHRlci5mcmVxdWVuY3kudmFsdWUgPSAyNjA7XG5cbiAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IDAuMDtcblxuICAgICAgb3NjLmNvbm5lY3QoZmlsdGVyKTtcbiAgICAgIGZpbHRlci5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KHRoaXMubWdyLnNmeEdhaW4pO1xuICAgICAgb3NjLnN0YXJ0KCk7XG5cbiAgICAgIHRoaXMubW90b3JPc2MgPSBvc2M7XG4gICAgICB0aGlzLm1vdG9yRmlsdGVyID0gZmlsdGVyO1xuICAgICAgdGhpcy5tb3RvckdhaW4gPSBnYWluO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gSWdub3JlIFdlYkF1ZGlvIG5vZGUgY3JlYXRpb24gZXJyb3JzXG4gICAgfVxuICB9XG5cbiAgdXBkYXRlTW90b3JIdW0oYWJzRXJyb3I6IG51bWJlciwgYWJzVnk6IG51bWJlciwgb3NjRW5lcmd5OiBudW1iZXIsIGFjdGl2ZTogYm9vbGVhbik6IHZvaWQge1xuICAgIGlmICghdGhpcy5tb3Rvck9zYyB8fCAhdGhpcy5tb3RvckdhaW4gfHwgIXRoaXMubW90b3JGaWx0ZXIgfHwgIXRoaXMubWdyLmNvbnRleHQpIHJldHVybjtcbiAgICBjb25zdCBub3cgPSB0aGlzLm1nci5jb250ZXh0LmN1cnJlbnRUaW1lO1xuICAgIGlmICghYWN0aXZlIHx8IHRoaXMubWdyLmlzTXV0ZWQoKSkge1xuICAgICAgdGhpcy5tb3RvckdhaW4uZ2Fpbi5zZXRUYXJnZXRBdFRpbWUoMCwgbm93LCAwLjA4KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgbG9hZCA9IE1hdGgubWluKDEsIGFic1Z5IC8gMjIwICsgb3NjRW5lcmd5ICogMC41NSk7XG4gICAgY29uc3QgZnJlcSA9IDgyICsgbG9hZCAqIDExNSArIE1hdGgubWluKDQwLCBhYnNFcnJvciAqIDAuNCk7XG4gICAgY29uc3Qgdm9sID0gMC4wMTggKyBsb2FkICogMC4wNDU7XG4gICAgdGhpcy5tb3Rvck9zYy5mcmVxdWVuY3kuc2V0VGFyZ2V0QXRUaW1lKGZyZXEsIG5vdywgMC4wNSk7XG4gICAgdGhpcy5tb3RvckZpbHRlci5mcmVxdWVuY3kuc2V0VGFyZ2V0QXRUaW1lKDIyMCArIGxvYWQgKiA1MjAsIG5vdywgMC4wNik7XG4gICAgdGhpcy5tb3RvckdhaW4uZ2Fpbi5zZXRUYXJnZXRBdFRpbWUodm9sLCBub3csIDAuMDYpO1xuICB9XG5cbiAgcGxheVRpY2socGl0Y2ggPSAxLjApOiB2b2lkIHtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCd0aWNrJywgeyB2b2x1bWU6IDAuNDIsIHJhdGU6IHBpdGNoLCBqaXR0ZXI6IDAuMDMsIG1pbkdhcE1zOiAzNiB9KTtcbiAgfVxuXG4gIHBsYXlGaW5lVG9nZ2xlKGVuYWJsZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCdmaW5lJywgeyB2b2x1bWU6IDAuNTUsIHJhdGU6IGVuYWJsZWQgPyAxLjE1IDogMC44OCwgbWluR2FwTXM6IDYwIH0pO1xuICB9XG5cbiAgcGxheVNldHRsZWQoKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IucGxheVNmeCgnc2V0dGxlZCcsIHsgdm9sdW1lOiAwLjcyLCBtaW5HYXBNczogMzAwIH0pO1xuICB9XG5cbiAgcGxheU9zY1dhcm4oKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IucGxheVNmeCgnd2FybicsIHsgdm9sdW1lOiAwLjMyLCBtaW5HYXBNczogNTUwIH0pO1xuICB9XG5cbiAgcGxheVJlc2V0KCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ3Jlc2V0JywgeyB2b2x1bWU6IDAuNTIsIG1pbkdhcE1zOiAxMjAgfSk7XG4gIH1cblxuICBwbGF5U2xpcCgpOiB2b2lkIHtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCdzbGlwJywgeyB2b2x1bWU6IDAuNDUsIG1pbkdhcE1zOiA0MjAgfSk7XG4gIH1cblxuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLm1nci50b2dnbGVNdXRlKCk7XG4gIH1cblxuICBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLm1nci5pc011dGVkKCk7XG4gIH1cblxuICBkaXNwb3NlKCk6IHZvaWQge1xuICAgIHRyeSB7XG4gICAgICB0aGlzLm1vdG9yT3NjPy5zdG9wKCk7XG4gICAgICB0aGlzLm1vdG9yT3NjPy5kaXNjb25uZWN0KCk7XG4gICAgICB0aGlzLm1vdG9yRmlsdGVyPy5kaXNjb25uZWN0KCk7XG4gICAgICB0aGlzLm1vdG9yR2Fpbj8uZGlzY29ubmVjdCgpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gaWdub3JlXG4gICAgfVxuICAgIHRoaXMubW90b3JPc2MgPSBudWxsO1xuICAgIHRoaXMubW90b3JGaWx0ZXIgPSBudWxsO1xuICAgIHRoaXMubW90b3JHYWluID0gbnVsbDtcbiAgICB0aGlzLm1nci5kaXNwb3NlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgRXZlbnRFbWl0dGVyIGZyb20gJ2V2ZW50ZW1pdHRlcjMnO1xuaW1wb3J0IHsgQmVuY2hTY2VuZSB9IGZyb20gJy4vc2NlbmVzL0JlbmNoU2NlbmUnO1xuaW1wb3J0IHsgR0FJTl9MSU1JVFMsIFRSQUNLUyB9IGZyb20gJy4vdHJhY2tzJztcbmltcG9ydCB7IFBpZEdhaW5zLCBTYXZlRGF0YSwgU2NyZWVuU3RhdGUsIFNpbU1ldHJpY3MgfSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IGNsYW1wIH0gZnJvbSAnLi9waWQnO1xuXG50eXBlIEdhaW5LZXkgPSAncCcgfCAnaScgfCAnZCc7XG5cbmV4cG9ydCBjbGFzcyBCZW5jaFVJIHtcbiAgcHJpdmF0ZSBzY2VuZTogQmVuY2hTY2VuZTtcbiAgcHJpdmF0ZSBidXM6IEV2ZW50RW1pdHRlcjtcbiAgcHJpdmF0ZSBzYXZlRGF0YTogU2F2ZURhdGE7XG4gIHByaXZhdGUgb25TYXZlOiAoKSA9PiB2b2lkO1xuXG4gIHByaXZhdGUgdGl0bGVPdmVybGF5OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdGFydEJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgY2xlYXJlZE92ZXJsYXk6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGNsZWFyZWRHcmFkZUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjbGVhcmVkVGl0bGVFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY2xlYXJlZFN0YXRzRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG5leHRUcmFja01vZGFsQnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBrZWVwVHVuaW5nQnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBwcml2YXRlIHRyYWNrUGlsbHNFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbG9ja0ZpbGxFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbG9ja0xhYmVsRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGhpbnRCYW5uZXJFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbXV0ZUJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzZXRCdG46IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIG5leHRCdG46IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGZpbmVCdG46IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGNvbnNvbGVFbDogSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBzbGlkZXJzOiBSZWNvcmQ8R2FpbktleSwgSFRNTElucHV0RWxlbWVudD47XG4gIHByaXZhdGUgdmFsdWVFbHM6IFJlY29yZDxHYWluS2V5LCBIVE1MRWxlbWVudD47XG4gIHByaXZhdGUgZmluZUNlbnRlcnM6IFBpZEdhaW5zID0geyBwOiA1LCBpOiAxLCBkOiAyIH07XG5cbiAgY29uc3RydWN0b3Ioc2NlbmU6IEJlbmNoU2NlbmUsIGJ1czogRXZlbnRFbWl0dGVyLCBzYXZlRGF0YTogU2F2ZURhdGEsIG9uU2F2ZTogKCkgPT4gdm9pZCkge1xuICAgIHRoaXMuc2NlbmUgPSBzY2VuZTtcbiAgICB0aGlzLmJ1cyA9IGJ1cztcbiAgICB0aGlzLnNhdmVEYXRhID0gc2F2ZURhdGE7XG4gICAgdGhpcy5vblNhdmUgPSBvblNhdmU7XG5cbiAgICB0aGlzLnRpdGxlT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1vdmVybGF5JykhO1xuICAgIHRoaXMuc3RhcnRCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5jbGVhcmVkT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjbGVhcmVkLW92ZXJsYXknKSE7XG4gICAgdGhpcy5jbGVhcmVkR3JhZGVFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjbGVhcmVkLWdyYWRlJykhO1xuICAgIHRoaXMuY2xlYXJlZFRpdGxlRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2xlYXJlZC10aXRsZScpITtcbiAgICB0aGlzLmNsZWFyZWRTdGF0c0VsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NsZWFyZWQtc3RhdHMnKSE7XG4gICAgdGhpcy5uZXh0VHJhY2tNb2RhbEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbmV4dC1tb2RhbCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMua2VlcFR1bmluZ0J0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4ta2VlcC10dW5pbmcnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcblxuICAgIHRoaXMudHJhY2tQaWxsc0VsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RyYWNrLXBpbGxzJykhO1xuICAgIHRoaXMubG9ja0ZpbGxFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsb2NrLWZpbGwnKSE7XG4gICAgdGhpcy5sb2NrTGFiZWxFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsb2NrLWxhYmVsJykhO1xuICAgIHRoaXMuaGludEJhbm5lckVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RyYWNrLWhpbnQnKSE7XG4gICAgdGhpcy5tdXRlQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tdXRlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5yZXNldEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVzZXQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLm5leHRCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW5leHQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLmZpbmVCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWZpbmUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLmNvbnNvbGVFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwaWQtY29uc29sZScpITtcblxuICAgIHRoaXMuc2xpZGVycyA9IHtcbiAgICAgIHA6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzbGlkZXItcCcpIGFzIEhUTUxJbnB1dEVsZW1lbnQsXG4gICAgICBpOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2xpZGVyLWknKSBhcyBIVE1MSW5wdXRFbGVtZW50LFxuICAgICAgZDogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NsaWRlci1kJykgYXMgSFRNTElucHV0RWxlbWVudCxcbiAgICB9O1xuICAgIHRoaXMudmFsdWVFbHMgPSB7XG4gICAgICBwOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLXAnKSEsXG4gICAgICBpOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLWknKSEsXG4gICAgICBkOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLWQnKSEsXG4gICAgfTtcblxuICAgIHRoaXMuYnVpbGRUcmFja1BpbGxzKCk7XG4gICAgdGhpcy5iaW5kQ29udHJvbHMoKTtcbiAgICB0aGlzLmJpbmRFdmVudHMoKTtcbiAgICB0aGlzLnN5bmNTbGlkZXJzKHRoaXMuc2NlbmUuc2ltPy5nYWlucyA/PyBUUkFDS1NbMF0uaW5pdGlhbEdhaW5zKTtcbiAgICB0aGlzLnVwZGF0ZVRyYWNrSGVhZGVyKHRoaXMuc2NlbmUudHJhY2tJbmRleCk7XG4gICAgdGhpcy51cGRhdGVNdXRlTGFiZWwoKTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRUcmFja1BpbGxzKCk6IHZvaWQge1xuICAgIHRoaXMudHJhY2tQaWxsc0VsLmlubmVySFRNTCA9ICcnO1xuICAgIFRSQUNLUy5mb3JFYWNoKCh0cmssIGlkeCkgPT4ge1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG4udHlwZSA9ICdidXR0b24nO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9ICd0cmFjay1waWxsJztcbiAgICAgIGJ0bi5kYXRhc2V0LnRyYWNrID0gU3RyaW5nKGlkeCk7XG4gICAgICBidG4udGV4dENvbnRlbnQgPSBgJHtpZHggKyAxfS4gJHt0cmsubmFtZX1gO1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLnNjZW5lLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgIHRoaXMuc2NlbmUuc2VsZWN0VHJhY2soaWR4KTtcbiAgICAgICAgdGhpcy5zYXZlRGF0YS5jdXJyZW50VHJhY2sgPSBpZHg7XG4gICAgICAgIHRoaXMub25TYXZlKCk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMudHJhY2tQaWxsc0VsLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRDb250cm9scygpOiB2b2lkIHtcbiAgICB0aGlzLnN0YXJ0QnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zY2VuZS5zdGFydEdhbWUoKTtcbiAgICB9KTtcblxuICAgIHRoaXMucmVzZXRCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNjZW5lLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLnNjZW5lLnJlc2V0VHJhY2soZmFsc2UpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5uZXh0QnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zY2VuZS5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgY29uc3QgbmV4dCA9ICh0aGlzLnNjZW5lLnRyYWNrSW5kZXggKyAxKSAlIFRSQUNLUy5sZW5ndGg7XG4gICAgICB0aGlzLnNjZW5lLnNlbGVjdFRyYWNrKG5leHQpO1xuICAgICAgdGhpcy5zYXZlRGF0YS5jdXJyZW50VHJhY2sgPSBuZXh0O1xuICAgICAgdGhpcy5vblNhdmUoKTtcbiAgICB9KTtcblxuICAgIHRoaXMubmV4dFRyYWNrTW9kYWxCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNjZW5lLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICBjb25zdCBuZXh0ID0gKHRoaXMuc2NlbmUudHJhY2tJbmRleCArIDEpICUgVFJBQ0tTLmxlbmd0aDtcbiAgICAgIHRoaXMuY2xlYXJlZE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnNjZW5lLnNlbGVjdFRyYWNrKG5leHQpO1xuICAgICAgdGhpcy5zYXZlRGF0YS5jdXJyZW50VHJhY2sgPSBuZXh0O1xuICAgICAgdGhpcy5vblNhdmUoKTtcbiAgICB9KTtcblxuICAgIHRoaXMua2VlcFR1bmluZ0J0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2xlYXJlZE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnNjZW5lLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIHRoaXMuYnVzLmVtaXQoJ3NjcmVlbjpjaGFuZ2UnLCAncGxheWluZycpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5tdXRlQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zY2VuZS5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zY2VuZS5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLnVwZGF0ZU11dGVMYWJlbCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5maW5lQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zY2VuZS5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zZXRGaW5lTW9kZSghdGhpcy5zY2VuZS5maW5lTW9kZSk7XG4gICAgfSk7XG5cbiAgICAoWydwJywgJ2knLCAnZCddIGFzIEdhaW5LZXlbXSkuZm9yRWFjaCgoa2V5KSA9PiB7XG4gICAgICBjb25zdCBzbGlkZXIgPSB0aGlzLnNsaWRlcnNba2V5XTtcbiAgICAgIHNsaWRlci5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgICAgdGhpcy5zY2VuZS5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICBjb25zdCB2YWwgPSBwYXJzZUZsb2F0KHNsaWRlci52YWx1ZSk7XG4gICAgICAgIHRoaXMuc2NlbmUuc2V0R2FpbnMoeyBba2V5XTogdmFsIH0pO1xuICAgICAgICB0aGlzLnZhbHVlRWxzW2tleV0udGV4dENvbnRlbnQgPSB2YWwudG9GaXhlZCh0aGlzLnNjZW5lLmZpbmVNb2RlID8gMiA6IDEpO1xuICAgICAgICBjb25zdCBwaXRjaCA9IGtleSA9PT0gJ3AnID8gMC45NSA6IGtleSA9PT0gJ2knID8gMS4wNSA6IDEuMTU7XG4gICAgICAgIHRoaXMuc2NlbmUuYXVkaW8ucGxheVRpY2socGl0Y2gpO1xuICAgICAgfSk7XG5cbiAgICAgIGNvbnN0IGRlY0J0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGBkZWMtJHtrZXl9YCkgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgICBjb25zdCBpbmNCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChgaW5jLSR7a2V5fWApIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgICAgY29uc3QgbnVkZ2UgPSAoZGlyOiBudW1iZXIpID0+IHtcbiAgICAgICAgdGhpcy5zY2VuZS5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICBjb25zdCBzdGVwID0gdGhpcy5zY2VuZS5maW5lTW9kZSA/IDAuMDIgOiAwLjI7XG4gICAgICAgIGNvbnN0IG5leHRWYWwgPSB0aGlzLnNjZW5lLnNpbS5nYWluc1trZXldICsgZGlyICogc3RlcDtcbiAgICAgICAgdGhpcy5zY2VuZS5zZXRHYWlucyh7IFtrZXldOiBuZXh0VmFsIH0pO1xuICAgICAgICB0aGlzLnNjZW5lLmF1ZGlvLnBsYXlUaWNrKGRpciA+IDAgPyAxLjEyIDogMC45KTtcbiAgICAgIH07XG4gICAgICBkZWNCdG4/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gbnVkZ2UoLTEpKTtcbiAgICAgIGluY0J0bj8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBudWRnZSgxKSk7XG4gICAgfSk7XG5cbiAgICAvLyBLZXlib2FyZCBzaG9ydGN1dHMgZm9yIGRlc2t0b3AgZW5naW5lZXJzXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKGUucmVwZWF0ICYmIChlLmtleSA9PT0gJ2YnIHx8IGUua2V5ID09PSAnRicgfHwgZS5rZXkgPT09ICdyJyB8fCBlLmtleSA9PT0gJ1InKSkgcmV0dXJuO1xuICAgICAgaWYgKHRoaXMuc2NlbmUuc2NyZWVuID09PSAndGl0bGUnICYmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuc2NlbmUuc3RhcnRHYW1lKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnNjZW5lLnNjcmVlbiA9PT0gJ2NsZWFyZWQnICYmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMubmV4dFRyYWNrTW9kYWxCdG4uY2xpY2soKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuc2NlbmUuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcblxuICAgICAgY29uc3Qgc3RlcCA9IHRoaXMuc2NlbmUuZmluZU1vZGUgPyAwLjAyIDogMC4yO1xuICAgICAgc3dpdGNoIChlLmtleSkge1xuICAgICAgICBjYXNlICdxJzpcbiAgICAgICAgY2FzZSAnUSc6XG4gICAgICAgICAgdGhpcy5zY2VuZS5zZXRHYWlucyh7IHA6IHRoaXMuc2NlbmUuc2ltLmdhaW5zLnAgKyBzdGVwIH0pO1xuICAgICAgICAgIHRoaXMuc2NlbmUuYXVkaW8ucGxheVRpY2soMS4wNSk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIGNhc2UgJ2EnOlxuICAgICAgICBjYXNlICdBJzpcbiAgICAgICAgICB0aGlzLnNjZW5lLnNldEdhaW5zKHsgcDogdGhpcy5zY2VuZS5zaW0uZ2FpbnMucCAtIHN0ZXAgfSk7XG4gICAgICAgICAgdGhpcy5zY2VuZS5hdWRpby5wbGF5VGljaygwLjkyKTtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgY2FzZSAndyc6XG4gICAgICAgIGNhc2UgJ1cnOlxuICAgICAgICAgIHRoaXMuc2NlbmUuc2V0R2FpbnMoeyBpOiB0aGlzLnNjZW5lLnNpbS5nYWlucy5pICsgc3RlcCB9KTtcbiAgICAgICAgICB0aGlzLnNjZW5lLmF1ZGlvLnBsYXlUaWNrKDEuMSk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIGNhc2UgJ3MnOlxuICAgICAgICBjYXNlICdTJzpcbiAgICAgICAgICB0aGlzLnNjZW5lLnNldEdhaW5zKHsgaTogdGhpcy5zY2VuZS5zaW0uZ2FpbnMuaSAtIHN0ZXAgfSk7XG4gICAgICAgICAgdGhpcy5zY2VuZS5hdWRpby5wbGF5VGljaygwLjk2KTtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgY2FzZSAnZSc6XG4gICAgICAgIGNhc2UgJ0UnOlxuICAgICAgICAgIHRoaXMuc2NlbmUuc2V0R2FpbnMoeyBkOiB0aGlzLnNjZW5lLnNpbS5nYWlucy5kICsgc3RlcCB9KTtcbiAgICAgICAgICB0aGlzLnNjZW5lLmF1ZGlvLnBsYXlUaWNrKDEuMTUpO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICBjYXNlICdkJzpcbiAgICAgICAgY2FzZSAnRCc6XG4gICAgICAgICAgdGhpcy5zY2VuZS5zZXRHYWlucyh7IGQ6IHRoaXMuc2NlbmUuc2ltLmdhaW5zLmQgLSBzdGVwIH0pO1xuICAgICAgICAgIHRoaXMuc2NlbmUuYXVkaW8ucGxheVRpY2soMS4wKTtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgY2FzZSAnZic6XG4gICAgICAgIGNhc2UgJ0YnOlxuICAgICAgICAgIHRoaXMuc2V0RmluZU1vZGUoIXRoaXMuc2NlbmUuZmluZU1vZGUpO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICBjYXNlICdyJzpcbiAgICAgICAgY2FzZSAnUic6XG4gICAgICAgICAgdGhpcy5zY2VuZS5yZXNldFRyYWNrKGZhbHNlKTtcbiAgICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZEV2ZW50cygpOiB2b2lkIHtcbiAgICB0aGlzLmJ1cy5vbignc2NyZWVuOmNoYW5nZScsIChzY3JlZW46IFNjcmVlblN0YXRlKSA9PiB7XG4gICAgICBkb2N1bWVudC5ib2R5LmNsYXNzTGlzdC50b2dnbGUoJ29uLXRpdGxlJywgc2NyZWVuID09PSAndGl0bGUnKTtcbiAgICAgIGlmIChzY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgICAgdGhpcy50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICAgIHRoaXMuY2xlYXJlZE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB9IGVsc2UgaWYgKHNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICAgIHRoaXMudGl0bGVPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgICB0aGlzLmNsZWFyZWRPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgdGhpcy5idXMub24oJ3RyYWNrOmNoYW5nZScsIChpZHg6IG51bWJlciwgZ2FpbnM6IFBpZEdhaW5zKSA9PiB7XG4gICAgICB0aGlzLnVwZGF0ZVRyYWNrSGVhZGVyKGlkeCk7XG4gICAgICBpZiAodGhpcy5zY2VuZS5maW5lTW9kZSkge1xuICAgICAgICB0aGlzLmZpbmVDZW50ZXJzID0geyAuLi5nYWlucyB9O1xuICAgICAgfVxuICAgICAgdGhpcy5zeW5jU2xpZGVycyhnYWlucyk7XG4gICAgICB0aGlzLm5leHRCdG4uY2xhc3NMaXN0LnJlbW92ZSgncmVhZHknKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnVzLm9uKCdnYWluczpzeW5jJywgKGdhaW5zOiBQaWRHYWlucykgPT4ge1xuICAgICAgdGhpcy5zeW5jU2xpZGVycyhnYWlucyk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ1cy5vbignc2ltOm1ldHJpY3MnLCAobTogU2ltTWV0cmljcykgPT4ge1xuICAgICAgY29uc3QgcGN0ID0gTWF0aC5yb3VuZChtLmxvY2tQcm9ncmVzcyAqIDEwMCk7XG4gICAgICB0aGlzLmxvY2tGaWxsRWwuc3R5bGUud2lkdGggPSBgJHtwY3R9JWA7XG4gICAgICB0aGlzLmxvY2tGaWxsRWwuZGF0YXNldC5zdGF0dXMgPSBtLnN0YXR1cztcbiAgICAgIHRoaXMubG9ja0xhYmVsRWwudGV4dENvbnRlbnQgPSBtLnBhc3NlZFxuICAgICAgICA/ICdMT0NLRUQgMTAwJSdcbiAgICAgICAgOiBgTE9DSyAke20ubG9ja1NlYy50b0ZpeGVkKDEpfS8ke3RoaXMuc2NlbmUuc2ltLnRyYWNrLnJlcXVpcmVkTG9ja1NlYy50b0ZpeGVkKDEpfXNgO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idXMub24oXG4gICAgICAndHJhY2s6Y2xlYXJlZCcsXG4gICAgICAocGF5bG9hZDoge1xuICAgICAgICB0cmFja0luZGV4OiBudW1iZXI7XG4gICAgICAgIGdyYWRlOiAnUycgfCAnQScgfCAnQic7XG4gICAgICAgIHNjb3JlQXdhcmRlZDogbnVtYmVyO1xuICAgICAgICB0b3RhbFNjb3JlOiBudW1iZXI7XG4gICAgICAgIG1ldHJpY3M6IFNpbU1ldHJpY3M7XG4gICAgICAgIGdhaW5zOiBQaWRHYWlucztcbiAgICAgIH0pID0+IHtcbiAgICAgICAgY29uc3QgdHJrID0gVFJBQ0tTW3BheWxvYWQudHJhY2tJbmRleF07XG4gICAgICAgIGNvbnN0IHByZXYgPSB0aGlzLnNhdmVEYXRhLnJlY29yZHNbcGF5bG9hZC50cmFja0luZGV4XTtcbiAgICAgICAgdGhpcy5zYXZlRGF0YS5yZWNvcmRzW3BheWxvYWQudHJhY2tJbmRleF0gPSB7XG4gICAgICAgICAgcGFzc2VkOiB0cnVlLFxuICAgICAgICAgIGJlc3RHcmFkZTogcHJldj8uYmVzdEdyYWRlID09PSAnUycgPyAnUycgOiBwYXlsb2FkLmdyYWRlLFxuICAgICAgICAgIGJlc3RUaW1lU2VjOlxuICAgICAgICAgICAgcHJldj8uYmVzdFRpbWVTZWMgIT0gbnVsbFxuICAgICAgICAgICAgICA/IE1hdGgubWluKHByZXYuYmVzdFRpbWVTZWMsIHBheWxvYWQubWV0cmljcy5lbGFwc2VkU2VjKVxuICAgICAgICAgICAgICA6IHBheWxvYWQubWV0cmljcy5lbGFwc2VkU2VjLFxuICAgICAgICAgIGJlc3RPdmVyc2hvb3RQY3Q6XG4gICAgICAgICAgICBwcmV2Py5iZXN0T3ZlcnNob290UGN0ICE9IG51bGxcbiAgICAgICAgICAgICAgPyBNYXRoLm1pbihwcmV2LmJlc3RPdmVyc2hvb3RQY3QsIHBheWxvYWQubWV0cmljcy5wZWFrT3ZlcnNob290UGN0KVxuICAgICAgICAgICAgICA6IHBheWxvYWQubWV0cmljcy5wZWFrT3ZlcnNob290UGN0LFxuICAgICAgICAgIHNhdmVkR2FpbnM6IHsgLi4ucGF5bG9hZC5nYWlucyB9LFxuICAgICAgICB9O1xuICAgICAgICB0aGlzLnNhdmVEYXRhLnVubG9ja2VkVHJhY2sgPSBNYXRoLm1heChcbiAgICAgICAgICB0aGlzLnNhdmVEYXRhLnVubG9ja2VkVHJhY2ssXG4gICAgICAgICAgTWF0aC5taW4oVFJBQ0tTLmxlbmd0aCAtIDEsIHBheWxvYWQudHJhY2tJbmRleCArIDEpXG4gICAgICAgICk7XG4gICAgICAgIHRoaXMuc2F2ZURhdGEudG90YWxTY29yZSA9IE1hdGgubWF4KHRoaXMuc2F2ZURhdGEudG90YWxTY29yZSwgcGF5bG9hZC50b3RhbFNjb3JlKTtcbiAgICAgICAgdGhpcy5vblNhdmUoKTtcbiAgICAgICAgdGhpcy51cGRhdGVUcmFja0hlYWRlcihwYXlsb2FkLnRyYWNrSW5kZXgpO1xuXG4gICAgICAgIHRoaXMuY2xlYXJlZEdyYWRlRWwudGV4dENvbnRlbnQgPSBgR1JBREUgJHtwYXlsb2FkLmdyYWRlfWA7XG4gICAgICAgIHRoaXMuY2xlYXJlZFRpdGxlRWwudGV4dENvbnRlbnQgPSBgJHt0cmsubmFtZS50b1VwcGVyQ2FzZSgpfSBDQUxJQlJBVEVEYDtcbiAgICAgICAgdGhpcy5jbGVhcmVkU3RhdHNFbC5pbm5lckhUTUwgPVxuICAgICAgICAgIGA8c3Bhbj5QOiA8Yj4ke3BheWxvYWQuZ2FpbnMucC50b0ZpeGVkKDIpfTwvYj48L3NwYW4+YCArXG4gICAgICAgICAgYDxzcGFuPkk6IDxiPiR7cGF5bG9hZC5nYWlucy5pLnRvRml4ZWQoMil9PC9iPjwvc3Bhbj5gICtcbiAgICAgICAgICBgPHNwYW4+RDogPGI+JHtwYXlsb2FkLmdhaW5zLmQudG9GaXhlZCgyKX08L2I+PC9zcGFuPmAgK1xuICAgICAgICAgIGA8c3Bhbj5PVkVSU0hPT1Q6IDxiPiR7TWF0aC5yb3VuZChwYXlsb2FkLm1ldHJpY3MucGVha092ZXJzaG9vdFBjdCl9JTwvYj48L3NwYW4+YDtcblxuICAgICAgICBjb25zdCBpc0xhc3QgPSBwYXlsb2FkLnRyYWNrSW5kZXggPT09IFRSQUNLUy5sZW5ndGggLSAxO1xuICAgICAgICB0aGlzLm5leHRUcmFja01vZGFsQnRuLnRleHRDb250ZW50ID0gaXNMYXN0ID8gJ1JFUExBWSBGUk9NIFRSQUNLIDEnIDogJ05FWFQgVFJBQ0sgXHUyMTkyJztcbiAgICAgICAgdGhpcy5uZXh0QnRuLmNsYXNzTGlzdC5hZGQoJ3JlYWR5Jyk7XG4gICAgICAgIHRoaXMuY2xlYXJlZE92ZXJsYXkuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICB9XG4gICAgKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRGaW5lTW9kZShlbmFibGVkOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5zY2VuZS5maW5lTW9kZSA9IGVuYWJsZWQ7XG4gICAgdGhpcy5maW5lQ2VudGVycyA9IHsgLi4udGhpcy5zY2VuZS5zaW0uZ2FpbnMgfTtcbiAgICB0aGlzLmZpbmVCdG4uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgZW5hYmxlZCk7XG4gICAgdGhpcy5jb25zb2xlRWwuY2xhc3NMaXN0LnRvZ2dsZSgnZmluZS1hY3RpdmUnLCBlbmFibGVkKTtcbiAgICB0aGlzLmZpbmVCdG4udGV4dENvbnRlbnQgPSBlbmFibGVkID8gJ0ZJTkUgMC4xXHUwMEQ3IE9OJyA6ICdGSU5FIDAuMVx1MDBENyc7XG4gICAgdGhpcy5zeW5jU2xpZGVycyh0aGlzLnNjZW5lLnNpbS5nYWlucyk7XG4gICAgdGhpcy5zY2VuZS5hdWRpby5wbGF5RmluZVRvZ2dsZShlbmFibGVkKTtcbiAgfVxuXG4gIHByaXZhdGUgc3luY1NsaWRlcnMoZ2FpbnM6IFBpZEdhaW5zKTogdm9pZCB7XG4gICAgKFsncCcsICdpJywgJ2QnXSBhcyBHYWluS2V5W10pLmZvckVhY2goKGtleSkgPT4ge1xuICAgICAgY29uc3QgbGltID0gR0FJTl9MSU1JVFNba2V5XTtcbiAgICAgIGNvbnN0IHNsaWRlciA9IHRoaXMuc2xpZGVyc1trZXldO1xuICAgICAgY29uc3QgdmFsID0gZ2FpbnNba2V5XTtcblxuICAgICAgaWYgKHRoaXMuc2NlbmUuZmluZU1vZGUpIHtcbiAgICAgICAgLy8gS2VlcCBjdXJyZW50IHZhbHVlIGluc2lkZSB0aGUgcHJlY2lzaW9uIHZlcm5pZXIgd2luZG93XG4gICAgICAgIGlmIChNYXRoLmFicyh2YWwgLSB0aGlzLmZpbmVDZW50ZXJzW2tleV0pID4gbGltLmZpbmVIYWxmV2luZG93ICogMC45NSkge1xuICAgICAgICAgIHRoaXMuZmluZUNlbnRlcnNba2V5XSA9IHZhbDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBsbyA9IGNsYW1wKHRoaXMuZmluZUNlbnRlcnNba2V5XSAtIGxpbS5maW5lSGFsZldpbmRvdywgbGltLm1pbiwgbGltLm1heCk7XG4gICAgICAgIGNvbnN0IGhpID0gY2xhbXAodGhpcy5maW5lQ2VudGVyc1trZXldICsgbGltLmZpbmVIYWxmV2luZG93LCBsaW0ubWluLCBsaW0ubWF4KTtcbiAgICAgICAgc2xpZGVyLm1pbiA9IGxvLnRvRml4ZWQoMik7XG4gICAgICAgIHNsaWRlci5tYXggPSBoaS50b0ZpeGVkKDIpO1xuICAgICAgICBzbGlkZXIuc3RlcCA9IFN0cmluZyhsaW0uZmluZVN0ZXApO1xuICAgICAgICBzbGlkZXIudmFsdWUgPSB2YWwudG9GaXhlZCgyKTtcbiAgICAgICAgdGhpcy52YWx1ZUVsc1trZXldLnRleHRDb250ZW50ID0gdmFsLnRvRml4ZWQoMik7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBzbGlkZXIubWluID0gU3RyaW5nKGxpbS5taW4pO1xuICAgICAgICBzbGlkZXIubWF4ID0gU3RyaW5nKGxpbS5tYXgpO1xuICAgICAgICBzbGlkZXIuc3RlcCA9IFN0cmluZyhsaW0uY29hcnNlU3RlcCk7XG4gICAgICAgIHNsaWRlci52YWx1ZSA9IHZhbC50b0ZpeGVkKDEpO1xuICAgICAgICB0aGlzLnZhbHVlRWxzW2tleV0udGV4dENvbnRlbnQgPSB2YWwudG9GaXhlZCgxKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlVHJhY2tIZWFkZXIoaWR4OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjZmcgPSBUUkFDS1NbaWR4XTtcbiAgICB0aGlzLmhpbnRCYW5uZXJFbC50ZXh0Q29udGVudCA9IGNmZy5oaW50O1xuXG4gICAgY29uc3QgcGlsbHMgPSB0aGlzLnRyYWNrUGlsbHNFbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLnRyYWNrLXBpbGwnKTtcbiAgICBwaWxscy5mb3JFYWNoKChwaWxsLCBpKSA9PiB7XG4gICAgICBwaWxsLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIGkgPT09IGlkeCk7XG4gICAgICBjb25zdCByZWMgPSB0aGlzLnNhdmVEYXRhLnJlY29yZHNbaV07XG4gICAgICBwaWxsLmNsYXNzTGlzdC50b2dnbGUoJ3Bhc3NlZCcsIEJvb2xlYW4ocmVjPy5wYXNzZWQpKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTXV0ZUxhYmVsKCk6IHZvaWQge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5zY2VuZS5hdWRpby5pc011dGVkKCk7XG4gICAgdGhpcy5tdXRlQnRuLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnQVVESU8gT0ZGJyA6ICdBVURJTyBPTic7XG4gICAgdGhpcy5tdXRlQnRuLmNsYXNzTGlzdC50b2dnbGUoJ211dGVkJywgbXV0ZWQpO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQSxhQUFPLFVBQVUsV0FBVztBQUFBO0FBQUE7OztBQ0E1QjtBQUFBO0FBQUE7QUFFQSxVQUFJLE1BQU0sT0FBTyxVQUFVO0FBQTNCLFVBQ0ksU0FBUztBQVNiLGVBQVMsU0FBUztBQUFBLE1BQUM7QUFTbkIsVUFBSSxPQUFPLFFBQVE7QUFDakIsZUFBTyxZQUFZLHVCQUFPLE9BQU8sSUFBSTtBQU1yQyxZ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
