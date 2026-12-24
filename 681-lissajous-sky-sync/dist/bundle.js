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

  // ../tmp/pf-build-phaser-shim-fJohCl/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-fJohCl/phaser-global-shim.cjs"(exports, module) {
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

  // src/scenes/SkyShowScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // ../home/sandbox/node_modules/eventemitter3/index.mjs
  var import_index = __toESM(require_eventemitter3(), 1);
  var eventemitter3_default = import_index.default;

  // src/math/parametric.ts
  var PI = Math.PI;
  var TWO_PI = Math.PI * 2;
  var GRID_LIMIT = 5;
  function evaluateWind(t, windGusts) {
    let dx = 0;
    let dy = 0;
    let intensity = 0;
    let activeLabel = null;
    for (const gust of windGusts) {
      if (t >= gust.startT && t <= gust.endT && gust.endT > gust.startT) {
        const u = (t - gust.startT) / (gust.endT - gust.startT);
        const s = Math.sin(Math.PI * u);
        const bump = s * s;
        dx += gust.dx * bump;
        dy += gust.dy * bump;
        if (bump > intensity) {
          intensity = bump;
          activeLabel = gust.label;
        }
      }
    }
    return { dx, dy, intensity, activeLabel };
  }
  function evaluateDrone(params, t, windGusts) {
    const wind = evaluateWind(t, windGusts);
    const x = params.cx + params.ax * Math.cos(params.wx * t + params.phix) + wind.dx;
    const y = params.cy + params.ay * Math.sin(params.wy * t + params.phiy) + wind.dy;
    return { x, y };
  }
  function evaluateVelocity(params, t, windGusts) {
    const dt = 5e-3;
    const p0 = evaluateDrone(params, Math.max(0, t - dt), windGusts);
    const p1 = evaluateDrone(params, t + dt, windGusts);
    const span = t + dt - Math.max(0, t - dt);
    return {
      vx: (p1.x - p0.x) / span,
      vy: (p1.y - p0.y) / span
    };
  }
  function segmentIntersection(x1, y1, x2, y2, x3, y3, x4, y4) {
    const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(denom) < 1e-8) return null;
    const u = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
    const v = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
      return {
        u,
        v,
        x: x1 + u * (x2 - x1),
        y: y1 + u * (y2 - y1)
      };
    }
    return null;
  }
  function analyzeChoreography(level, paramsA, paramsB) {
    const N = 260;
    const T = level.duration;
    const samplesA = new Array(N + 1);
    const samplesB = new Array(N + 1);
    for (let i = 0; i <= N; i++) {
      const t = i / N * T;
      const pA = evaluateDrone(paramsA, t, level.windGusts);
      const pB = evaluateDrone(paramsB, t, level.windGusts);
      samplesA[i] = { t, x: pA.x, y: pA.y };
      samplesB[i] = { t, x: pB.x, y: pB.y };
    }
    const collisions = [];
    const colR = level.collisionRadius;
    let inCollision = false;
    let bestCol = null;
    for (let i = 0; i <= N; i++) {
      const a = samplesA[i];
      const b = samplesB[i];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < colR) {
        if (!inCollision || !bestCol || dist < bestCol.dist) {
          bestCol = {
            t: a.t,
            x: (a.x + b.x) * 0.5,
            y: (a.y + b.y) * 0.5,
            dist
          };
        }
        inCollision = true;
      } else if (inCollision && bestCol) {
        collisions.push(bestCol);
        bestCol = null;
        inCollision = false;
      }
    }
    if (inCollision && bestCol) {
      collisions.push(bestCol);
    }
    if (collisions.length > 1) {
      const first = collisions[0];
      const last = collisions[collisions.length - 1];
      if (first.t < 0.15 && T - last.t < 0.15 && Math.hypot(first.x - last.x, first.y - last.y) < colR) {
        collisions.pop();
      }
    }
    const rawCrossings = [];
    for (let i = 0; i < N; i++) {
      const a1 = samplesA[i];
      const a2 = samplesA[i + 1];
      const minAx = Math.min(a1.x, a2.x);
      const maxAx = Math.max(a1.x, a2.x);
      const minAy = Math.min(a1.y, a2.y);
      const maxAy = Math.max(a1.y, a2.y);
      for (let j = 0; j < N; j++) {
        const b1 = samplesB[j];
        const b2 = samplesB[j + 1];
        if (Math.max(b1.x, b2.x) < minAx || Math.min(b1.x, b2.x) > maxAx || Math.max(b1.y, b2.y) < minAy || Math.min(b1.y, b2.y) > maxAy) {
          continue;
        }
        const hit = segmentIntersection(a1.x, a1.y, a2.x, a2.y, b1.x, b1.y, b2.x, b2.y);
        if (hit) {
          const tA = a1.t + hit.u * (a2.t - a1.t);
          const tB = b1.t + hit.v * (b2.t - b1.t);
          const deltaT = Math.abs(tA - tB);
          const nearCol = collisions.some(
            (c) => Math.hypot(c.x - hit.x, c.y - hit.y) < colR * 1.15
          );
          const isCollision = nearCol || deltaT < 0.3;
          const duplicate = rawCrossings.find(
            (rc) => Math.hypot(rc.x - hit.x, rc.y - hit.y) < 0.42 && Math.abs(rc.tA - tA) < 0.45 && Math.abs(rc.tB - tB) < 0.45
          );
          if (!duplicate) {
            rawCrossings.push({
              id: `cross_${rawCrossings.length}`,
              x: hit.x,
              y: hit.y,
              tA,
              tB,
              deltaT,
              isCollision
            });
          }
        }
      }
    }
    const crossings = [];
    for (const rc of rawCrossings) {
      const existing = crossings.find((c) => Math.hypot(c.x - rc.x, c.y - rc.y) < 0.45);
      if (!existing) {
        crossings.push(rc);
      } else if (rc.isCollision && !existing.isCollision) {
        existing.isCollision = true;
        existing.deltaT = Math.min(existing.deltaT, rc.deltaT);
      }
    }
    const checkpointHits = {};
    let checkpointsHitCount = 0;
    for (const cp of level.checkpoints) {
      let hit = false;
      let hitT = null;
      let hitBy = null;
      for (let i = 0; i <= N; i++) {
        const a = samplesA[i];
        const b = samplesB[i];
        if ((cp.targetDrone === "A" || cp.targetDrone === "ANY") && Math.hypot(a.x - cp.x, a.y - cp.y) <= cp.radius) {
          hit = true;
          hitT = a.t;
          hitBy = "A";
          break;
        }
        if ((cp.targetDrone === "B" || cp.targetDrone === "ANY") && Math.hypot(b.x - cp.x, b.y - cp.y) <= cp.radius) {
          hit = true;
          hitT = b.t;
          hitBy = "B";
          break;
        }
      }
      checkpointHits[cp.id] = { hit, hitT, hitBy };
      if (hit) checkpointsHitCount++;
    }
    const safeCrossings = crossings.filter((c) => !c.isCollision);
    const safeCrossingsCount = safeCrossings.length;
    const totalSeparationSec = safeCrossings.reduce((acc, c) => acc + Math.min(c.deltaT, 3), 0);
    const multiplier = Math.round((1 + totalSeparationSec * 0.25) * 100) / 100;
    const basePoints = checkpointsHitCount * 250 + safeCrossingsCount * 180;
    const projectedScore = collisions.length === 0 ? Math.round(basePoints * multiplier) : 0;
    const isReadyToPass = collisions.length === 0 && checkpointsHitCount === level.checkpoints.length && safeCrossingsCount >= level.minSafeCrossings;
    return {
      samplesA,
      samplesB,
      crossings,
      collisions,
      checkpointHits,
      checkpointsHitCount,
      checkpointsTotal: level.checkpoints.length,
      safeCrossingsCount,
      totalSeparationSec,
      multiplier,
      projectedScore,
      isReadyToPass
    };
  }
  function formatPi(rad) {
    const ratio = Math.round(rad / Math.PI * 4) / 4;
    if (Math.abs(ratio) < 0.01) return "0";
    if (Math.abs(ratio - 1) < 0.01) return "\u03C0";
    if (Math.abs(ratio + 1) < 0.01) return "-\u03C0";
    if (Math.abs(ratio - 2) < 0.01) return "2\u03C0";
    if (Math.abs(ratio + 2) < 0.01) return "-2\u03C0";
    return `${ratio.toFixed(2).replace(/\.?0+$/, "")}\u03C0`;
  }
  function formatEquation(axis, params, hasWind) {
    const amp = axis === "x" ? params.ax : params.ay;
    const freq = axis === "x" ? params.wx : params.wy;
    const phi = axis === "x" ? params.phix : params.phiy;
    const offset = axis === "x" ? params.cx : params.cy;
    const fn = axis === "x" ? "cos" : "sin";
    const ampStr = amp.toFixed(1).replace(/\.0$/, "");
    const freqStr = freq === 1 ? "t" : `${freq}t`;
    const phiRatio = Math.round(phi / Math.PI * 4) / 4;
    let phaseStr = "";
    if (Math.abs(phiRatio) >= 0.01) {
      const sign = phiRatio > 0 ? " + " : " - ";
      const absStr = formatPi(Math.abs(phi));
      phaseStr = `${sign}${absStr}`;
    }
    let offStr = "";
    if (Math.abs(offset) >= 0.05) {
      const sign = offset > 0 ? " + " : " - ";
      offStr = `${sign}${Math.abs(offset).toFixed(1).replace(/\.0$/, "")}`;
    }
    const windStr = hasWind ? ` + w_${axis}(t)` : "";
    return `${axis}(t) = ${ampStr} ${fn}(${freqStr}${phaseStr})${offStr}${windStr}`;
  }

  // src/data/levels.ts
  var LEVELS = [
    {
      id: 1,
      name: "Twin Arcs",
      subtitle: "Phase Shift Sync",
      hint: "Both drones currently collide at t = 0s and t = 3.14s! Shift Drone B phase \u03C6x (try \u03C0) so it traces the ellipse out of phase and turns crossings golden.",
      duration: TWO_PI,
      collisionRadius: 0.56,
      droneA: {
        ax: 3.5,
        wx: 1,
        phix: 0,
        cx: 0,
        ay: 2.5,
        wy: 2,
        phiy: 0,
        cy: 0
      },
      droneBInitial: {
        ax: 3.5,
        wx: 1,
        phix: 0,
        cx: 0,
        ay: 2.5,
        wy: 1,
        phiy: 0,
        cy: 0
      },
      editableA: [],
      editableB: ["phix", "phiy", "ax", "ay"],
      checkpoints: [
        { id: "cp1", x: 0, y: 2.5, radius: 0.55, targetDrone: "B" },
        { id: "cp2", x: -3.5, y: 0, radius: 0.55, targetDrone: "B" },
        { id: "cp3", x: 0, y: -2.5, radius: 0.55, targetDrone: "B" }
      ],
      windGusts: [],
      minSafeCrossings: 2,
      parScore: 2200
    },
    {
      id: 2,
      name: "Harmonic Weave",
      subtitle: "Frequency & Ratio Tuning",
      hint: "Drone A weaves a 2:3 Lissajous knot. Tune Drone B frequencies \u03C9x, \u03C9y and phase \u03C6x so it sweeps all 4 cardinal beacons with golden time separation.",
      duration: TWO_PI,
      collisionRadius: 0.56,
      droneA: {
        ax: 3.6,
        wx: 2,
        phix: 0,
        cx: 0,
        ay: 2.8,
        wy: 3,
        phiy: 0,
        cy: 0
      },
      droneBInitial: {
        ax: 3.6,
        wx: 2,
        phix: 0,
        cx: 0,
        ay: 2.8,
        wy: 1,
        phiy: 0,
        cy: 0
      },
      editableA: [],
      editableB: ["wx", "wy", "phix", "phiy"],
      checkpoints: [
        { id: "cp1", x: 0, y: 2.8, radius: 0.55, targetDrone: "B" },
        { id: "cp2", x: -3.6, y: 0, radius: 0.55, targetDrone: "B" },
        { id: "cp3", x: 3.6, y: 0, radius: 0.55, targetDrone: "B" },
        { id: "cp4", x: 0, y: -2.8, radius: 0.55, targetDrone: "B" }
      ],
      windGusts: [],
      minSafeCrossings: 3,
      parScore: 3400
    },
    {
      id: 3,
      name: "Crosswind Waltz",
      subtitle: "Mid-Flight Wind Gust",
      hint: "A sudden easterly wind gust pushes both drones between t = 1.8s and 4.4s! Adjust Drone B center offset (cx, cy) and phase \u03C6x to ride the gust through all beacons.",
      duration: TWO_PI,
      collisionRadius: 0.56,
      droneA: {
        ax: 3.2,
        wx: 1,
        phix: 0,
        cx: -0.2,
        ay: 2.5,
        wy: 2,
        phiy: 0,
        cy: 0
      },
      droneBInitial: {
        ax: 3.2,
        wx: 1,
        phix: 0.25 * PI,
        cx: 0.4,
        ay: 2.5,
        wy: 1,
        phiy: 0,
        cy: 0.4
      },
      editableA: [],
      editableB: ["phix", "cx", "cy", "ax", "ay"],
      checkpoints: [
        { id: "cp1", x: -3.6, y: 0, radius: 0.62, targetDrone: "B" },
        { id: "cp2", x: -0.4, y: 2.5, radius: 0.62, targetDrone: "B" },
        { id: "cp3", x: 4, y: -0.6, radius: 0.62, targetDrone: "B" },
        { id: "cp4", x: -0.4, y: -2.5, radius: 0.62, targetDrone: "B" }
      ],
      windGusts: [
        {
          startT: 1.8,
          endT: 4.4,
          dx: 1.2,
          dy: -0.6,
          label: "SE CROSSWIND"
        }
      ],
      minSafeCrossings: 2,
      parScore: 3200
    },
    {
      id: 4,
      name: "Dual-Clock Sync",
      subtitle: "Twin Drone Calibration",
      hint: "Switch between Drone A and Drone B tabs! Both drones can be phase-tuned to survive twin wind gusts and nail their color-coded beacons.",
      duration: TWO_PI,
      collisionRadius: 0.58,
      droneA: {
        ax: 3.4,
        wx: 2,
        phix: 0,
        cx: 0,
        ay: 2.6,
        wy: 1,
        phiy: 0,
        cy: 0
      },
      droneBInitial: {
        ax: 3.4,
        wx: 2,
        phix: 0,
        cx: 0,
        ay: 2.6,
        wy: 3,
        phiy: 0,
        cy: 0
      },
      editableA: ["phix", "phiy"],
      editableB: ["phix", "phiy", "wx", "wy"],
      checkpoints: [
        { id: "cp1", x: 0, y: 2.6, radius: 0.6, targetDrone: "A" },
        { id: "cp2", x: 0, y: -2.6, radius: 0.6, targetDrone: "A" },
        { id: "cp3", x: -3.4, y: 0, radius: 0.6, targetDrone: "B" },
        { id: "cp4", x: 3.4, y: 0, radius: 0.6, targetDrone: "B" }
      ],
      windGusts: [
        {
          startT: 1.1,
          endT: 2.6,
          dx: -0.9,
          dy: 0.55,
          label: "NW SHEAR"
        },
        {
          startT: 3.8,
          endT: 5.3,
          dx: 0.9,
          dy: -0.55,
          label: "SE SHEAR"
        }
      ],
      minSafeCrossings: 3,
      parScore: 4200
    },
    {
      id: 5,
      name: "Starburst Finale",
      subtitle: "Grand Harmonic Show",
      hint: "The grand finale! Harmonize high-frequency Lissajous arcs through a powerful jetstream gust to light up 5 sky beacons and rack up golden crossing multipliers.",
      duration: TWO_PI,
      collisionRadius: 0.58,
      droneA: {
        ax: 3.6,
        wx: 3,
        phix: 0,
        cx: 0,
        ay: 2.8,
        wy: 2,
        phiy: 0,
        cy: 0
      },
      droneBInitial: {
        ax: 3.6,
        wx: 3,
        phix: 0,
        cx: 0,
        ay: 2.8,
        wy: 2,
        phiy: 0.25 * PI,
        cy: 0
      },
      editableA: ["phix"],
      editableB: ["wx", "wy", "phix", "phiy", "cx", "cy"],
      checkpoints: [
        { id: "cp1", x: 3.6, y: 0, radius: 0.62, targetDrone: "ANY" },
        { id: "cp2", x: -3.6, y: 0, radius: 0.62, targetDrone: "ANY" },
        { id: "cp3", x: 0, y: 2.8, radius: 0.62, targetDrone: "B" },
        { id: "cp4", x: 0, y: -2.8, radius: 0.62, targetDrone: "B" },
        { id: "cp5", x: 1.1, y: 0.7, radius: 0.65, targetDrone: "ANY" }
      ],
      windGusts: [
        {
          startT: 2,
          endT: 4.3,
          dx: 1.1,
          dy: 0.7,
          label: "JETSTREAM GUST"
        }
      ],
      minSafeCrossings: 4,
      parScore: 14e3
    }
  ];

  // src/scenes/SkyShowScene.ts
  var SkyShowScene = class extends import_phaser.default.Scene {
    bus = new eventemitter3_default();
    soundManager;
    screen = "title";
    mode = "scrub";
    levelIndex = 0;
    level = LEVELS[0];
    paramsA = { ...LEVELS[0].droneA };
    paramsB = { ...LEVELS[0].droneBInitial };
    analysis;
    t = 0;
    isPlaying = true;
    score = 0;
    lives = 3;
    // Layout bounds for coordinate grid in screen space
    stageCx = 440;
    stageCy = 360;
    gridScale = 52;
    // Phaser Display Objects
    bgImage;
    gridGfx;
    windGfx;
    trailGfx;
    overlayGfx;
    particleGfx;
    droneASprite;
    droneBSprite;
    droneAGlow;
    droneBGlow;
    checkpointSprites = /* @__PURE__ */ new Map();
    axisLabels = [];
    markerLabels = [];
    windBannerText;
    // Runtime VFX pools
    sparks = [];
    rings = [];
    triggeredCrossings = /* @__PURE__ */ new Set();
    triggeredCheckpoints = /* @__PURE__ */ new Set();
    triggeredCollisions = /* @__PURE__ */ new Set();
    lastWindActive = false;
    // Pointer scrubbing on canvas
    isDraggingCanvas = false;
    dragStartX = 0;
    dragStartT = 0;
    // Gamepad edge-detect
    prevGamepadButtons = [];
    resizeHandler;
    constructor() {
      super("SkyShowScene");
    }
    init(data) {
      if (data?.soundManager) {
        this.soundManager = data.soundManager;
      }
      this.sparks = [];
      this.rings = [];
      this.triggeredCrossings.clear();
      this.triggeredCheckpoints.clear();
      this.triggeredCollisions.clear();
      this.lastWindActive = false;
      this.isDraggingCanvas = false;
    }
    preload() {
      this.load.image("night_sky", "assets/backgrounds/night_sky.png");
      this.load.image("drone_cyan", "assets/sprites/drone_cyan.png");
      this.load.image("drone_magenta", "assets/sprites/drone_magenta.png");
      this.load.image("checkpoint_ring", "assets/sprites/checkpoint_ring.png");
    }
    create() {
      this.bgImage = this.add.image(0, 0, "night_sky").setOrigin(0.5, 0.5).setDepth(0);
      this.gridGfx = this.add.graphics().setDepth(2);
      this.windGfx = this.add.graphics().setDepth(3);
      this.trailGfx = this.add.graphics().setDepth(5);
      this.overlayGfx = this.add.graphics().setDepth(8);
      this.particleGfx = this.add.graphics().setDepth(12);
      this.droneAGlow = this.add.circle(0, 0, 28, 62975, 0.24).setDepth(9).setBlendMode(import_phaser.default.BlendModes.ADD);
      this.droneBGlow = this.add.circle(0, 0, 28, 16729525, 0.26).setDepth(9).setBlendMode(import_phaser.default.BlendModes.ADD);
      this.droneASprite = this.add.image(0, 0, "drone_cyan").setDepth(10);
      this.droneBSprite = this.add.image(0, 0, "drone_magenta").setDepth(10);
      this.windBannerText = this.add.text(0, 0, "", {
        fontFamily: "SpaceMono, monospace",
        fontSize: "13px",
        fontStyle: "bold",
        color: "#9ff5f8",
        backgroundColor: "rgba(8, 26, 40, 0.78)",
        padding: { x: 10, y: 4 }
      }).setOrigin(0.5, 0).setDepth(14).setVisible(false);
      this.axisLabels = [];
      for (let i = -4; i <= 4; i++) {
        if (i === 0) continue;
        const lx = this.add.text(0, 0, `${i}`, {
          fontFamily: "SpaceMono, monospace",
          fontSize: "11px",
          color: "#6b88ad"
        }).setOrigin(0.5, 0).setDepth(4);
        const ly = this.add.text(0, 0, `${i}`, {
          fontFamily: "SpaceMono, monospace",
          fontSize: "11px",
          color: "#6b88ad"
        }).setOrigin(1, 0.5).setDepth(4);
        this.axisLabels.push(lx, ly);
      }
      this.loadLevel(0, false);
      if (this.screen === "title") {
        this.paramsB.phix = Math.PI;
        this.recomputeAnalysis();
      }
      this.input.on("pointerdown", (ptr) => {
        if (this.screen !== "playing" || this.mode === "show") return;
        this.soundManager?.unlockAndStartBgm();
        this.isDraggingCanvas = true;
        this.dragStartX = ptr.x;
        this.dragStartT = this.t;
        this.isPlaying = false;
        this.bus.emit("playbackChanged", this.isPlaying);
      });
      this.input.on("pointermove", (ptr) => {
        if (!this.isDraggingCanvas || this.screen !== "playing" || this.mode === "show") return;
        const dx = ptr.x - this.dragStartX;
        const span = Math.max(240, this.scale.width * 0.45);
        let nextT = this.dragStartT + dx / span * this.level.duration;
        nextT = (nextT % this.level.duration + this.level.duration) % this.level.duration;
        this.setTime(nextT, true);
      });
      this.input.on("pointerup", () => {
        this.isDraggingCanvas = false;
      });
      this.resizeHandler = (gameSize) => {
        this.updateLayout(gameSize.width, gameSize.height);
      };
      this.scale.on("resize", this.resizeHandler);
      this.events.once("shutdown", () => {
        if (this.resizeHandler) {
          this.scale.off("resize", this.resizeHandler);
        }
      });
      this.updateLayout(this.scale.width, this.scale.height);
      this.bus.emit("sceneReady");
    }
    startFromTitle() {
      this.screen = "playing";
      this.mode = "scrub";
      this.loadLevel(this.levelIndex, true);
      this.isPlaying = true;
      this.updateLayout(this.scale.width, this.scale.height);
      this.bus.emit("stateChanged");
    }
    loadLevel(index, resetParams = true) {
      const clamped = Math.max(0, Math.min(LEVELS.length - 1, index));
      this.levelIndex = clamped;
      this.level = LEVELS[clamped];
      this.mode = "scrub";
      this.t = 0;
      if (resetParams) {
        this.paramsA = { ...this.level.droneA };
        this.paramsB = { ...this.level.droneBInitial };
      }
      this.rebuildCheckpointSprites();
      this.recomputeAnalysis();
      this.resetRunTriggers();
      this.updateLayout(this.scale.width, this.scale.height);
      this.bus.emit("levelLoaded", this.levelIndex);
      this.bus.emit("stateChanged");
    }
    resetLevel() {
      this.loadLevel(this.levelIndex, true);
      this.isPlaying = true;
      this.bus.emit("playbackChanged", this.isPlaying);
    }
    setParam(drone, key, value) {
      const target = drone === "A" ? this.paramsA : this.paramsB;
      target[key] = value;
      this.recomputeAnalysis();
      this.resetRunTriggers();
      this.bus.emit("analysisUpdated", this.analysis);
      this.bus.emit("stateChanged");
    }
    setTime(nextT, fromScrub = false) {
      const clamped = Math.max(0, Math.min(this.level.duration, nextT));
      const prevT = this.t;
      this.t = clamped;
      if (fromScrub) {
        this.checkScrubEffects(prevT, clamped);
      }
      this.bus.emit("timeUpdated", this.t);
    }
    togglePlayPause() {
      if (this.mode === "show") {
        this.abortShow();
        return;
      }
      this.isPlaying = !this.isPlaying;
      this.bus.emit("playbackChanged", this.isPlaying);
    }
    launchShow() {
      if (this.screen !== "playing") return;
      if (this.mode === "show") {
        this.abortShow();
        return;
      }
      this.soundManager?.playSfx("launch", { volume: 0.7 });
      this.mode = "show";
      this.t = 0;
      this.isPlaying = true;
      this.resetRunTriggers();
      this.bus.emit("modeChanged", this.mode);
      this.bus.emit("playbackChanged", true);
      this.bus.emit("stateChanged");
    }
    abortShow() {
      this.mode = "scrub";
      this.isPlaying = false;
      this.bus.emit("modeChanged", this.mode);
      this.bus.emit("playbackChanged", false);
      this.bus.emit("stateChanged");
    }
    returnToTuning() {
      this.mode = "scrub";
      this.isPlaying = true;
      this.resetRunTriggers();
      this.bus.emit("modeChanged", this.mode);
      this.bus.emit("playbackChanged", true);
      this.bus.emit("stateChanged");
    }
    resetRunTriggers() {
      this.triggeredCrossings.clear();
      this.triggeredCheckpoints.clear();
      this.triggeredCollisions.clear();
      this.lastWindActive = false;
    }
    rebuildCheckpointSprites() {
      for (const sp of this.checkpointSprites.values()) {
        sp.destroy();
      }
      this.checkpointSprites.clear();
      for (const cp of this.level.checkpoints) {
        const sp = this.add.image(0, 0, "checkpoint_ring").setDepth(6);
        if (cp.targetDrone === "A") {
          sp.setTint(5634047);
        } else if (cp.targetDrone === "B") {
          sp.setTint(16742348);
        } else {
          sp.setTint(16765286);
        }
        this.checkpointSprites.set(cp.id, sp);
      }
    }
    recomputeAnalysis() {
      this.analysis = analyzeChoreography(this.level, this.paramsA, this.paramsB);
      this.rebuildMarkerLabels();
    }
    rebuildMarkerLabels() {
      for (const lbl of this.markerLabels) {
        lbl.destroy();
      }
      this.markerLabels = [];
      if (!this.analysis) return;
      for (const cr of this.analysis.crossings) {
        const textStr = cr.isCollision ? `! t=${cr.tA.toFixed(2)}s` : `+${cr.deltaT.toFixed(1)}s`;
        const lbl = this.add.text(0, 0, textStr, {
          fontFamily: "SpaceMono, monospace",
          fontSize: "11px",
          fontStyle: "bold",
          color: cr.isCollision ? "#ff9eb0" : "#ffe28a",
          backgroundColor: cr.isCollision ? "rgba(70, 8, 22, 0.85)" : "rgba(42, 30, 6, 0.82)",
          padding: { x: 5, y: 2 }
        }).setOrigin(0.5, 1).setDepth(13);
        lbl.setData("worldX", cr.x);
        lbl.setData("worldY", cr.y);
        lbl.setData("offsetY", -14);
        this.markerLabels.push(lbl);
      }
    }
    updateLayout(width, height) {
      if (!this.bgImage) return;
      const bgScale = Math.max(width / this.bgImage.width, height / this.bgImage.height);
      this.bgImage.setPosition(width * 0.5, height * 0.5).setScale(bgScale);
      const isNarrow = width <= 680;
      const isShort = height <= 460;
      const topReserve = this.screen === "title" ? 24 : isShort ? 48 : 66;
      const bottomReserve = this.screen === "title" ? 24 : isShort ? 56 : 74;
      const rightReserve = this.screen === "title" ? 0 : isNarrow ? 0 : width <= 900 ? 286 : 336;
      const leftReserve = this.screen === "title" ? 0 : 16;
      const availW = Math.max(180, width - leftReserve - rightReserve);
      const availH = Math.max(180, height - topReserve - bottomReserve);
      this.stageCx = leftReserve + availW * 0.5;
      this.stageCy = topReserve + availH * 0.5;
      this.gridScale = Math.min(availW / 10.6, availH / 8.8);
      const dronePx = import_phaser.default.Math.Clamp(this.gridScale * 0.78, 26, 54);
      this.droneASprite.setScale(dronePx / 256);
      this.droneBSprite.setScale(dronePx / 256);
      this.droneAGlow.setRadius(dronePx * 0.65);
      this.droneBGlow.setRadius(dronePx * 0.65);
      this.windBannerText.setPosition(this.stageCx, topReserve + 8);
      let idx = 0;
      for (let i = -4; i <= 4; i++) {
        if (i === 0) continue;
        const lx = this.axisLabels[idx++];
        const ly = this.axisLabels[idx++];
        if (lx && ly) {
          const px = this.worldToScreen(i, 0);
          const py = this.worldToScreen(0, i);
          lx.setPosition(px.x, this.stageCy + 6);
          ly.setPosition(this.stageCx - 7, py.y);
        }
      }
      for (const cp of this.level.checkpoints) {
        const sp = this.checkpointSprites.get(cp.id);
        if (sp) {
          const pt = this.worldToScreen(cp.x, cp.y);
          sp.setPosition(pt.x, pt.y);
          const targetDiameter = cp.radius * 2 * this.gridScale;
          sp.setScale(targetDiameter / 208);
        }
      }
      this.drawStaticGrid();
    }
    worldToScreen(wx, wy) {
      return {
        x: this.stageCx + wx * this.gridScale,
        y: this.stageCy - wy * this.gridScale
      };
    }
    drawStaticGrid() {
      const g = this.gridGfx;
      g.clear();
      const halfW = GRID_LIMIT * this.gridScale;
      const halfH = 4.2 * this.gridScale;
      g.fillStyle(330264, 0.36);
      g.fillRoundedRect(
        this.stageCx - halfW - 12,
        this.stageCy - halfH - 12,
        halfW * 2 + 24,
        halfH * 2 + 24,
        14
      );
      g.lineStyle(1, 3894949, 0.25);
      g.strokeRoundedRect(
        this.stageCx - halfW - 12,
        this.stageCy - halfH - 12,
        halfW * 2 + 24,
        halfH * 2 + 24,
        14
      );
      g.lineStyle(1, 2903932, 0.18);
      for (let r = 1; r <= 4; r++) {
        g.strokeCircle(this.stageCx, this.stageCy, r * this.gridScale);
      }
      g.lineStyle(1, 2639728, 0.24);
      for (let x = -5; x <= 5; x++) {
        const sx = this.stageCx + x * this.gridScale;
        g.lineBetween(sx, this.stageCy - halfH, sx, this.stageCy + halfH);
      }
      for (let y = -4; y <= 4; y++) {
        const sy = this.stageCy - y * this.gridScale;
        g.lineBetween(this.stageCx - halfW, sy, this.stageCx + halfW, sy);
      }
      g.lineStyle(1.5, 6264276, 0.55);
      g.lineBetween(this.stageCx - halfW, this.stageCy, this.stageCx + halfW, this.stageCy);
      g.lineBetween(this.stageCx, this.stageCy - halfH, this.stageCx, this.stageCy + halfH);
    }
    stepSimulation(dtSec) {
      const dt = Math.min(dtSec, 0.08);
      this.pollGamepad(dt);
      const prevT = this.t;
      if (this.isPlaying) {
        const speed = this.mode === "show" ? 1 : 0.85;
        this.t += dt * speed;
        if (this.mode === "show") {
          this.processShowEvents(prevT, this.t);
          if (this.t >= this.level.duration && this.mode === "show") {
            this.t = this.level.duration;
            this.finishShowSuccess();
          }
        } else {
          if (this.t >= this.level.duration) {
            this.t -= this.level.duration;
            this.resetRunTriggers();
          }
          this.processPreviewEffects(prevT, this.t);
        }
        this.bus.emit("timeUpdated", this.t);
      }
      this.updateParticles(dt);
      this.renderDynamicFrame();
    }
    update(_time, delta) {
      this.stepSimulation(delta / 1e3);
    }
    pollGamepad(dt) {
      const pads = navigator.getGamepads?.();
      if (!pads) return;
      const pad = pads.find((p) => p && p.connected);
      if (!pad) return;
      const axisX = pad.axes[0] ?? 0;
      if (Math.abs(axisX) > 0.22 && this.screen === "playing" && this.mode !== "show") {
        this.isPlaying = false;
        let nextT = this.t + axisX * dt * 2.4;
        nextT = (nextT % this.level.duration + this.level.duration) % this.level.duration;
        this.setTime(nextT, true);
      }
      const btnA = Boolean(pad.buttons[0]?.pressed);
      const btnX = Boolean(pad.buttons[2]?.pressed);
      if (btnA && !this.prevGamepadButtons[0]) {
        if (this.screen === "title") {
          this.startFromTitle();
        } else {
          this.togglePlayPause();
        }
      }
      if (btnX && !this.prevGamepadButtons[2] && this.screen === "playing") {
        this.launchShow();
      }
      this.prevGamepadButtons[0] = btnA;
      this.prevGamepadButtons[2] = btnX;
    }
    checkScrubEffects(prevT, currT) {
      if (!this.analysis) return;
      for (let i = 0; i < this.analysis.collisions.length; i++) {
        const col = this.analysis.collisions[i];
        if (Math.abs(currT - col.t) < 0.08 && Math.abs(prevT - col.t) >= 0.08) {
          const pt = this.worldToScreen(col.x, col.y);
          this.spawnBurst(pt.x, pt.y, 16731501, 22, 170);
          this.rings.push({ x: pt.x, y: pt.y, radius: 6, maxRadius: 68, life: 0.4, maxLife: 0.4, color: 16731501 });
          this.soundManager?.playSfx("collision", { volume: 0.55 });
        }
      }
    }
    processPreviewEffects(prevT, currT) {
      if (!this.analysis) return;
      for (const cr of this.analysis.crossings) {
        if (cr.isCollision) continue;
        const triggerT = Math.max(cr.tA, cr.tB);
        if (!this.triggeredCrossings.has(cr.id) && prevT <= triggerT && currT >= triggerT) {
          this.triggeredCrossings.add(cr.id);
          const pt = this.worldToScreen(cr.x, cr.y);
          this.spawnBurst(pt.x, pt.y, 16765286, 20, 145);
          this.rings.push({ x: pt.x, y: pt.y, radius: 4, maxRadius: 46, life: 0.5, maxLife: 0.5, color: 16765286 });
          if (this.screen === "playing") {
            this.soundManager?.playSfx("sparkle", { volume: 0.45 });
          }
        }
      }
      for (let i = 0; i < this.analysis.collisions.length; i++) {
        const col = this.analysis.collisions[i];
        if (!this.triggeredCollisions.has(i) && prevT <= col.t && currT >= col.t) {
          this.triggeredCollisions.add(i);
          const pt = this.worldToScreen(col.x, col.y);
          this.spawnBurst(pt.x, pt.y, 16731501, 26, 180);
          this.rings.push({ x: pt.x, y: pt.y, radius: 6, maxRadius: 72, life: 0.45, maxLife: 0.45, color: 16731501 });
          if (this.screen === "playing") {
            this.soundManager?.playSfx("collision", { volume: 0.5 });
          }
        }
      }
      const wind = evaluateWind(currT, this.level.windGusts);
      if (wind.intensity > 0.15 && !this.lastWindActive && this.screen === "playing") {
        this.soundManager?.playSfx("wind", { volume: 0.45 });
      }
      this.lastWindActive = wind.intensity > 0.15;
    }
    processShowEvents(prevT, currT) {
      if (!this.analysis) return;
      for (let i = 0; i < this.analysis.collisions.length; i++) {
        const col = this.analysis.collisions[i];
        if (prevT <= col.t && currT >= col.t) {
          this.t = col.t;
          const pt = this.worldToScreen(col.x, col.y);
          this.spawnBurst(pt.x, pt.y, 16731501, 44, 240);
          this.spawnBurst(pt.x, pt.y, 16777215, 18, 180);
          this.rings.push({ x: pt.x, y: pt.y, radius: 8, maxRadius: 110, life: 0.65, maxLife: 0.65, color: 16731501 });
          this.cameras.main.shake(260, 0.012);
          this.cameras.main.flash(180, 255, 65, 95, false);
          this.soundManager?.playSfx("collision", { volume: 0.85 });
          navigator.vibrate?.(40);
          this.mode = "result";
          this.isPlaying = false;
          this.bus.emit("modeChanged", this.mode);
          this.bus.emit("showFinished", {
            won: false,
            score: 0,
            stars: 0,
            safeCrossings: this.analysis.safeCrossingsCount,
            multiplier: this.analysis.multiplier,
            collisionT: col.t,
            collisionX: col.x,
            collisionY: col.y,
            reason: `Drones collided at t = ${col.t.toFixed(2)}s near (${col.x.toFixed(1)}, ${col.y.toFixed(1)})! Adjust phase shift \u03C6 or frequency \u03C9 so they cross at different timestamps.`
          });
          return;
        }
      }
      for (const cp of this.level.checkpoints) {
        const res = this.analysis.checkpointHits[cp.id];
        if (res?.hit && res.hitT !== null && !this.triggeredCheckpoints.has(cp.id)) {
          if (prevT <= res.hitT && currT >= res.hitT) {
            this.triggeredCheckpoints.add(cp.id);
            const pt = this.worldToScreen(cp.x, cp.y);
            this.spawnBurst(pt.x, pt.y, 62975, 22, 140);
            this.rings.push({ x: pt.x, y: pt.y, radius: 8, maxRadius: 58, life: 0.45, maxLife: 0.45, color: 62975 });
            this.soundManager?.playSfx("checkpoint", { volume: 0.7 });
            navigator.vibrate?.(12);
          }
        }
      }
      for (const cr of this.analysis.crossings) {
        if (cr.isCollision) continue;
        const triggerT = Math.max(cr.tA, cr.tB);
        if (!this.triggeredCrossings.has(cr.id) && prevT <= triggerT && currT >= triggerT) {
          this.triggeredCrossings.add(cr.id);
          const pt = this.worldToScreen(cr.x, cr.y);
          this.spawnBurst(pt.x, pt.y, 16765286, 34, 190);
          this.spawnBurst(pt.x, pt.y, 16774064, 14, 120);
          this.rings.push({ x: pt.x, y: pt.y, radius: 6, maxRadius: 70, life: 0.6, maxLife: 0.6, color: 16765286 });
          this.soundManager?.playSfx("sparkle", { volume: 0.78 });
          navigator.vibrate?.(15);
        }
      }
      const wind = evaluateWind(currT, this.level.windGusts);
      if (wind.intensity > 0.15 && !this.lastWindActive) {
        this.soundManager?.playSfx("wind", { volume: 0.65 });
      }
      this.lastWindActive = wind.intensity > 0.15;
    }
    finishShowSuccess() {
      this.mode = "result";
      this.isPlaying = false;
      this.bus.emit("modeChanged", this.mode);
      const a = this.analysis;
      if (a.checkpointsHitCount < a.checkpointsTotal) {
        this.soundManager?.playSfx("collision", { volume: 0.5 });
        this.bus.emit("showFinished", {
          won: false,
          score: 0,
          stars: 0,
          safeCrossings: a.safeCrossingsCount,
          multiplier: a.multiplier,
          reason: `No collisions, but only ${a.checkpointsHitCount}/${a.checkpointsTotal} sky beacons were lit! Tune amplitude or offset to sweep every beacon.`
        });
        return;
      }
      if (a.safeCrossingsCount < this.level.minSafeCrossings) {
        this.soundManager?.playSfx("collision", { volume: 0.5 });
        this.bus.emit("showFinished", {
          won: false,
          score: 0,
          stars: 0,
          safeCrossings: a.safeCrossingsCount,
          multiplier: a.multiplier,
          reason: `All beacons lit, but the show needs at least ${this.level.minSafeCrossings} safe path crossings (you had ${a.safeCrossingsCount}).`
        });
        return;
      }
      const earned = a.projectedScore;
      this.score += earned;
      const stars = earned >= this.level.parScore * 1.15 ? 3 : earned >= this.level.parScore * 0.8 ? 2 : 1;
      this.soundManager?.playSfx("victory", { volume: 0.85 });
      this.spawnBurst(this.stageCx, this.stageCy, 16765286, 48, 260);
      this.spawnBurst(this.stageCx, this.stageCy, 62975, 26, 210);
      this.spawnBurst(this.stageCx, this.stageCy, 16729525, 26, 210);
      this.bus.emit("showFinished", {
        won: true,
        score: earned,
        stars,
        safeCrossings: a.safeCrossingsCount,
        multiplier: a.multiplier
      });
      this.bus.emit("stateChanged");
    }
    spawnBurst(x, y, color, count, maxSpeed) {
      for (let i = 0; i < count; i++) {
        const ang = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.4;
        const spd = maxSpeed * (0.28 + Math.random() * 0.72);
        const maxLife = 0.45 + Math.random() * 0.45;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: maxLife,
          maxLife,
          size: 2.2 + Math.random() * 3,
          color
        });
      }
    }
    updateParticles(dt) {
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const p = this.sparks[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.sparks.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          this.rings.splice(i, 1);
          continue;
        }
        const prog = 1 - r.life / r.maxLife;
        r.radius = r.maxRadius * prog;
      }
    }
    renderDynamicFrame() {
      if (!this.analysis) return;
      const tg = this.trailGfx;
      const og = this.overlayGfx;
      const wg = this.windGfx;
      const pg = this.particleGfx;
      tg.clear();
      og.clear();
      wg.clear();
      pg.clear();
      const wind = evaluateWind(this.t, this.level.windGusts);
      if (wind.intensity > 0.04) {
        const halfW = GRID_LIMIT * this.gridScale;
        const halfH = 4.2 * this.gridScale;
        const wAng = Math.atan2(-wind.dy, wind.dx);
        const cosA = Math.cos(wAng);
        const sinA = Math.sin(wAng);
        wg.lineStyle(2, 6087142, 0.35 * wind.intensity);
        const phase = this.time.now * 0.25 % 90;
        for (let row = -3; row <= 3; row++) {
          const bx = this.stageCx + (phase - 45) * cosA - row * 48 * sinA;
          const by = this.stageCy + (phase - 45) * sinA + row * 48 * cosA;
          const len = 54 + 40 * wind.intensity;
          const x1 = import_phaser.default.Math.Clamp(bx - cosA * len * 0.5, this.stageCx - halfW, this.stageCx + halfW);
          const y1 = import_phaser.default.Math.Clamp(by - sinA * len * 0.5, this.stageCy - halfH, this.stageCy + halfH);
          const x2 = import_phaser.default.Math.Clamp(bx + cosA * len * 0.5, this.stageCx - halfW, this.stageCx + halfW);
          const y2 = import_phaser.default.Math.Clamp(by + sinA * len * 0.5, this.stageCy - halfH, this.stageCy + halfH);
          wg.lineBetween(x1, y1, x2, y2);
        }
        if (this.screen === "playing") {
          this.windBannerText.setText(`\u2248 ${wind.activeLabel ?? "WIND GUST"} (${wind.dx >= 0 ? "+" : ""}${wind.dx.toFixed(1)}, ${wind.dy >= 0 ? "+" : ""}${wind.dy.toFixed(1)})`).setVisible(true);
        } else {
          this.windBannerText.setVisible(false);
        }
      } else {
        this.windBannerText.setVisible(false);
      }
      this.drawCurve(tg, this.analysis.samplesA, 62975, 6, 0.14);
      this.drawCurve(tg, this.analysis.samplesA, 62975, 2, 0.42);
      this.drawCurve(tg, this.analysis.samplesB, 16729525, 6, 0.14);
      this.drawCurve(tg, this.analysis.samplesB, 16740552, 2, 0.44);
      this.drawActiveTrail(tg, this.analysis.samplesA, this.t, 62975, 7, 0.25);
      this.drawActiveTrail(tg, this.analysis.samplesA, this.t, 10288383, 2.5, 0.92);
      this.drawActiveTrail(tg, this.analysis.samplesB, this.t, 16729525, 7, 0.28);
      this.drawActiveTrail(tg, this.analysis.samplesB, this.t, 16757730, 2.5, 0.94);
      for (let sec = 0; sec <= Math.floor(this.level.duration); sec++) {
        const pA = evaluateDrone(this.paramsA, sec, this.level.windGusts);
        const pB = evaluateDrone(this.paramsB, sec, this.level.windGusts);
        const sA2 = this.worldToScreen(pA.x, pA.y);
        const sB2 = this.worldToScreen(pB.x, pB.y);
        og.fillStyle(62975, 0.72);
        og.fillCircle(sA2.x, sA2.y, 3.2);
        og.fillStyle(16737988, 0.72);
        og.fillCircle(sB2.x, sB2.y, 3.2);
      }
      const pulse = 0.5 + 0.5 * Math.sin(this.time.now * 6e-3);
      for (const cr of this.analysis.crossings) {
        const pt = this.worldToScreen(cr.x, cr.y);
        if (cr.isCollision) {
          og.lineStyle(2.2, 16731501, 0.75 + 0.25 * pulse);
          og.strokeCircle(pt.x, pt.y, 11 + pulse * 4);
          og.lineBetween(pt.x - 6, pt.y - 6, pt.x + 6, pt.y + 6);
          og.lineBetween(pt.x + 6, pt.y - 6, pt.x - 6, pt.y + 6);
        } else {
          const r = 7 + pulse * 2;
          og.lineStyle(2, 16765286, 0.85);
          og.fillStyle(16765286, 0.25);
          og.beginPath();
          og.moveTo(pt.x, pt.y - r);
          og.lineTo(pt.x + r, pt.y);
          og.lineTo(pt.x, pt.y + r);
          og.lineTo(pt.x - r, pt.y);
          og.closePath();
          og.fillPath();
          og.strokePath();
        }
      }
      for (const lbl of this.markerLabels) {
        const wx = lbl.getData("worldX");
        const wy = lbl.getData("worldY");
        const offY = lbl.getData("offsetY") ?? -14;
        const pt = this.worldToScreen(wx, wy);
        lbl.setPosition(pt.x, pt.y + offY);
        lbl.setVisible(this.screen === "playing");
      }
      for (const cp of this.level.checkpoints) {
        const sp = this.checkpointSprites.get(cp.id);
        if (!sp) continue;
        sp.rotation += 8e-3;
        const hitInfo = this.analysis.checkpointHits[cp.id];
        const isLit = this.mode === "show" ? this.triggeredCheckpoints.has(cp.id) : Boolean(hitInfo?.hit);
        sp.setAlpha(isLit ? 1 : 0.45);
        if (isLit) {
          const pt = this.worldToScreen(cp.x, cp.y);
          og.lineStyle(2, 16765286, 0.55);
          og.strokeCircle(pt.x, pt.y, cp.radius * this.gridScale * 0.92);
        }
      }
      const posA = evaluateDrone(this.paramsA, this.t, this.level.windGusts);
      const posB = evaluateDrone(this.paramsB, this.t, this.level.windGusts);
      const velA = evaluateVelocity(this.paramsA, this.t, this.level.windGusts);
      const velB = evaluateVelocity(this.paramsB, this.t, this.level.windGusts);
      const sA = this.worldToScreen(posA.x, posA.y);
      const sB = this.worldToScreen(posB.x, posB.y);
      this.droneASprite.setPosition(sA.x, sA.y);
      this.droneBSprite.setPosition(sB.x, sB.y);
      this.droneAGlow.setPosition(sA.x, sA.y);
      this.droneBGlow.setPosition(sB.x, sB.y);
      if (Math.hypot(velA.vx, velA.vy) > 0.05) {
        this.droneASprite.setRotation(Math.atan2(-velA.vy, velA.vx) + Math.PI / 2);
      }
      if (Math.hypot(velB.vx, velB.vy) > 0.05) {
        this.droneBSprite.setRotation(Math.atan2(-velB.vy, velB.vx) + Math.PI / 2);
      }
      const dist = Math.hypot(posA.x - posB.x, posA.y - posB.y);
      if (dist < this.level.collisionRadius * 2.2) {
        const danger = dist < this.level.collisionRadius;
        og.lineStyle(danger ? 3 : 1.5, danger ? 16731501 : 16765286, danger ? 0.95 : 0.55);
        og.lineBetween(sA.x, sA.y, sB.x, sB.y);
        if (danger) {
          og.strokeCircle((sA.x + sB.x) * 0.5, (sA.y + sB.y) * 0.5, this.level.collisionRadius * this.gridScale * 0.65);
        }
      }
      for (const r of this.rings) {
        const alpha = Math.max(0, r.life / r.maxLife);
        pg.lineStyle(2.5, r.color, alpha * 0.85);
        pg.strokeCircle(r.x, r.y, r.radius);
      }
      for (const p of this.sparks) {
        const alpha = Math.max(0, p.life / p.maxLife);
        pg.fillStyle(p.color, alpha);
        pg.fillCircle(p.x, p.y, p.size * (0.4 + 0.6 * alpha));
      }
    }
    drawCurve(g, samples, color, width, alpha) {
      if (samples.length < 2) return;
      g.lineStyle(width, color, alpha);
      g.beginPath();
      const first = this.worldToScreen(samples[0].x, samples[0].y);
      g.moveTo(first.x, first.y);
      for (let i = 1; i < samples.length; i++) {
        const pt = this.worldToScreen(samples[i].x, samples[i].y);
        g.lineTo(pt.x, pt.y);
      }
      g.strokePath();
    }
    drawActiveTrail(g, samples, currentT, color, width, alpha) {
      if (samples.length < 2 || currentT <= 0.01) return;
      g.lineStyle(width, color, alpha);
      g.beginPath();
      let started = false;
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        if (s.t > currentT) break;
        const pt = this.worldToScreen(s.x, s.y);
        if (!started) {
          g.moveTo(pt.x, pt.y);
          started = true;
        } else {
          g.lineTo(pt.x, pt.y);
        }
      }
      if (started) {
        g.strokePath();
      }
    }
  };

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

  // src/audio/soundManager.ts
  var SoundManager = class {
    audio;
    loaded = false;
    bgmStarted = false;
    constructor(initialMuted = false) {
      this.audio = createAudio({
        bgmVolume: 0.36,
        sfxVolume: 0.72,
        muted: initialMuted,
        muteStorageKey: "lissajous_sky_sync_muted",
        defaultSfxMinGapMs: 45
      });
    }
    async preload() {
      if (this.loaded) return;
      this.loaded = true;
      try {
        await this.audio.load({
          bgm: "assets/audio/bgm_sky_sync.mp3",
          ui_click: "assets/audio/sfx_ui_click.wav",
          sparkle: "assets/audio/sfx_sparkle.wav",
          checkpoint: "assets/audio/sfx_checkpoint.wav",
          collision: "assets/audio/sfx_collision.wav",
          wind: "assets/audio/sfx_wind.wav",
          victory: "assets/audio/sfx_victory.wav",
          launch: "assets/audio/sfx_launch.wav"
        });
      } catch {
      }
    }
    unlockAndStartBgm() {
      this.audio.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.36, fadeMs: 600 });
      }
    }
    playSfx(key, opts) {
      this.audio.unlock();
      this.audio.playSfx(key, opts);
    }
    toggleMute() {
      const muted = this.audio.toggleMute();
      if (!muted && !this.bgmStarted) {
        this.unlockAndStartBgm();
      }
      return muted;
    }
    setMuted(muted) {
      this.audio.setMuted(muted);
    }
    isMuted() {
      return this.audio.isMuted();
    }
    dispose() {
      this.audio.dispose();
    }
  };

  // src/ui/hudController.ts
  var PARAM_META = {
    ax: { label: "Amp Ax", min: 1, max: 4.5, step: 0.25, format: (v) => v.toFixed(2).replace(/\.?0+$/, "") },
    ay: { label: "Amp Ay", min: 1, max: 3.8, step: 0.25, format: (v) => v.toFixed(2).replace(/\.?0+$/, "") },
    wx: { label: "Freq \u03C9x", min: 1, max: 4, step: 1, format: (v) => `${Math.round(v)}` },
    wy: { label: "Freq \u03C9y", min: 1, max: 4, step: 1, format: (v) => `${Math.round(v)}` },
    phix: { label: "Phase \u03C6x", min: -PI, max: PI, step: 0.25 * PI, format: (v) => formatPi(v) },
    phiy: { label: "Phase \u03C6y", min: -PI, max: PI, step: 0.25 * PI, format: (v) => formatPi(v) },
    cx: { label: "Offset cx", min: -2, max: 2, step: 0.2, format: (v) => v >= 0 ? `+${v.toFixed(1)}` : v.toFixed(1) },
    cy: { label: "Offset cy", min: -1.6, max: 1.6, step: 0.2, format: (v) => v >= 0 ? `+${v.toFixed(1)}` : v.toFixed(1) }
  };
  var HudController = class {
    scene;
    sound;
    save;
    onSaveChanged;
    activeTab = "B";
    // DOM refs
    titleOverlay = document.getElementById("title-overlay");
    startBtn = document.getElementById("start-btn");
    titleMeta = document.getElementById("title-meta");
    uiOverlay = document.getElementById("ui-overlay");
    prevLevelBtn = document.getElementById("prev-level-btn");
    nextLevelBtn = document.getElementById("next-level-btn");
    levelKicker = document.getElementById("level-kicker");
    levelName = document.getElementById("level-name");
    pillCheckpoints = document.getElementById("pill-checkpoints");
    pillCrossings = document.getElementById("pill-crossings");
    pillCollisions = document.getElementById("pill-collisions");
    pillMultiplier = document.getElementById("pill-multiplier");
    pillWind = document.getElementById("pill-wind");
    scoreReadout = document.getElementById("score-readout");
    deckToggleBtn = document.getElementById("deck-toggle-btn");
    equationDeck = document.getElementById("equation-deck");
    resetBtn = document.getElementById("reset-btn");
    muteBtn = document.getElementById("mute-btn");
    tabA = document.getElementById("tab-drone-a");
    tabB = document.getElementById("tab-drone-b");
    tagA = document.getElementById("tag-a");
    tagB = document.getElementById("tag-b");
    eqAX = document.getElementById("eq-a-x");
    eqAY = document.getElementById("eq-a-y");
    eqBX = document.getElementById("eq-b-x");
    eqBY = document.getElementById("eq-b-y");
    controlsList = document.getElementById("controls-list");
    hintBox = document.getElementById("hint-box");
    playPauseBtn = document.getElementById("play-pause-btn");
    clockReadout = document.getElementById("clock-readout");
    timeScrubber = document.getElementById("time-scrubber");
    scrubberMarkers = document.getElementById("scrubber-markers");
    launchBtn = document.getElementById("launch-btn");
    resultOverlay = document.getElementById("result-overlay");
    resultCard = document.getElementById("result-card");
    resultHeading = document.getElementById("result-heading");
    resultStars = document.getElementById("result-stars");
    resultBody = document.getElementById("result-body");
    statCrossings = document.getElementById("stat-crossings");
    statMult = document.getElementById("stat-mult");
    statScore = document.getElementById("stat-score");
    resultSecondaryBtn = document.getElementById("result-secondary-btn");
    resultPrimaryBtn = document.getElementById("result-primary-btn");
    lastResultWon = false;
    constructor(scene, sound, save, onSaveChanged) {
      this.scene = scene;
      this.sound = sound;
      this.save = save;
      this.onSaveChanged = onSaveChanged;
      this.bindDomEvents();
      this.bindSceneEvents();
      this.syncMuteButton();
      this.syncTitleMeta();
    }
    bindDomEvents() {
      const startAction = () => {
        if (this.scene.screen !== "title") return;
        this.sound.unlockAndStartBgm();
        this.sound.playSfx("launch", { volume: 0.65 });
        this.titleOverlay.classList.add("hidden");
        this.uiOverlay.classList.remove("hidden");
        this.scene.startFromTitle();
      };
      this.startBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        startAction();
      });
      this.titleOverlay.addEventListener("click", () => {
        startAction();
      });
      this.prevLevelBtn.addEventListener("click", () => {
        this.sound.playSfx("ui_click");
        if (this.scene.levelIndex > 0) {
          this.scene.loadLevel(this.scene.levelIndex - 1, true);
        }
      });
      this.nextLevelBtn.addEventListener("click", () => {
        this.sound.playSfx("ui_click");
        const maxIdx = Math.min(LEVELS.length - 1, Math.max(this.save.unlockedLevel, this.scene.levelIndex));
        if (this.scene.levelIndex < maxIdx) {
          this.scene.loadLevel(this.scene.levelIndex + 1, true);
        }
      });
      this.resetBtn.addEventListener("click", () => {
        this.sound.playSfx("ui_click");
        this.resultOverlay.classList.add("hidden");
        this.scene.resetLevel();
      });
      this.muteBtn.addEventListener("click", () => {
        const muted = this.sound.toggleMute();
        this.save.muted = muted;
        this.syncMuteButton();
        this.onSaveChanged();
      });
      this.deckToggleBtn.addEventListener("click", () => {
        this.sound.playSfx("ui_click");
        this.equationDeck.classList.toggle("collapsed");
      });
      this.tabA.addEventListener("click", () => {
        this.sound.playSfx("ui_click");
        this.activeTab = "A";
        this.renderControls();
      });
      this.tabB.addEventListener("click", () => {
        this.sound.playSfx("ui_click");
        this.activeTab = "B";
        this.renderControls();
      });
      this.playPauseBtn.addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.sound.playSfx("ui_click");
        this.scene.togglePlayPause();
      });
      this.timeScrubber.addEventListener("input", () => {
        if (this.scene.mode === "show") return;
        this.sound.unlockAndStartBgm();
        if (this.scene.isPlaying) {
          this.scene.isPlaying = false;
          this.syncPlaybackButton(false);
        }
        this.scene.setTime(parseFloat(this.timeScrubber.value), true);
      });
      this.launchBtn.addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.resultOverlay.classList.add("hidden");
        this.scene.launchShow();
      });
      this.resultSecondaryBtn.addEventListener("click", () => {
        this.sound.playSfx("ui_click");
        this.resultOverlay.classList.add("hidden");
        this.scene.returnToTuning();
      });
      this.resultPrimaryBtn.addEventListener("click", () => {
        this.sound.playSfx("ui_click");
        this.resultOverlay.classList.add("hidden");
        if (this.lastResultWon && this.scene.levelIndex < LEVELS.length - 1) {
          this.scene.loadLevel(this.scene.levelIndex + 1, true);
        } else {
          this.scene.returnToTuning();
        }
      });
      window.addEventListener("keydown", (e) => {
        if (e.target instanceof HTMLInputElement && e.target.type !== "range") return;
        if (this.scene.screen === "title") {
          if (e.code === "Enter" || e.code === "Space") {
            e.preventDefault();
            startAction();
          }
          return;
        }
        if (e.code === "Space") {
          e.preventDefault();
          this.scene.togglePlayPause();
        } else if (e.code === "Enter") {
          e.preventDefault();
          if (!this.resultOverlay.classList.contains("hidden")) {
            this.resultPrimaryBtn.click();
          } else {
            this.scene.launchShow();
          }
        } else if (e.code === "ArrowRight" && this.scene.mode !== "show") {
          e.preventDefault();
          this.scene.isPlaying = false;
          this.syncPlaybackButton(false);
          this.scene.setTime((this.scene.t + 0.12) % this.scene.level.duration, true);
        } else if (e.code === "ArrowLeft" && this.scene.mode !== "show") {
          e.preventDefault();
          this.scene.isPlaying = false;
          this.syncPlaybackButton(false);
          const next = this.scene.t - 0.12;
          this.scene.setTime(next < 0 ? next + this.scene.level.duration : next, true);
        } else if (e.code === "KeyR") {
          this.scene.resetLevel();
        } else if (e.code === "KeyM") {
          this.muteBtn.click();
        }
      });
    }
    bindSceneEvents() {
      this.scene.bus.on("levelLoaded", () => {
        this.activeTab = this.scene.level.editableB.length > 0 ? "B" : "A";
        this.syncLevelHeader();
        this.renderControls();
        this.syncAnalysis();
        this.syncMode(this.scene.mode);
        this.syncPlaybackButton(this.scene.isPlaying);
      });
      this.scene.bus.on("analysisUpdated", () => {
        this.syncEquations();
        this.syncAnalysis();
      });
      this.scene.bus.on("timeUpdated", (t) => {
        this.clockReadout.textContent = `t = ${t.toFixed(2)}s`;
        this.timeScrubber.value = t.toFixed(2);
      });
      this.scene.bus.on("playbackChanged", (playing) => {
        this.syncPlaybackButton(playing);
      });
      this.scene.bus.on("modeChanged", (mode) => {
        this.syncMode(mode);
      });
      this.scene.bus.on("showFinished", (payload) => {
        this.showResultModal(payload);
      });
    }
    syncTitleMeta() {
      if (this.save.highScore > 0) {
        this.titleMeta.textContent = `Best Score: ${this.save.highScore.toLocaleString()} \u2022 Shows Unlocked: ${Math.min(LEVELS.length, this.save.unlockedLevel + 1)}/${LEVELS.length}`;
      } else {
        const isCoarse = window.matchMedia?.("(pointer: coarse)").matches;
        this.titleMeta.textContent = isCoarse ? "5 Sky Shows \u2022 Drag Stage or Slider to Scrub t \u2022 Tap Launch" : "5 Sky Shows \u2022 Scrub Clock t \u2022 Space Play/Pause \u2022 Enter Launch";
      }
    }
    syncMuteButton() {
      this.muteBtn.textContent = this.sound.isMuted() ? "\u{1F507}" : "\u{1F50A}";
    }
    syncPlaybackButton(playing) {
      this.playPauseBtn.textContent = playing ? "\u275A\u275A" : "\u25B6";
    }
    syncMode(mode) {
      if (mode === "show") {
        this.launchBtn.textContent = "ABORT SHOW";
        this.launchBtn.classList.add("running");
        this.timeScrubber.disabled = true;
      } else {
        this.launchBtn.textContent = "LAUNCH SHOW";
        this.launchBtn.classList.remove("running");
        this.timeScrubber.disabled = false;
      }
    }
    syncLevelHeader() {
      const lvl = this.scene.level;
      this.levelKicker.textContent = `SHOW ${lvl.id} / ${LEVELS.length}`;
      this.levelName.textContent = lvl.name;
      this.timeScrubber.max = lvl.duration.toFixed(3);
      this.hintBox.textContent = lvl.hint;
      this.prevLevelBtn.disabled = this.scene.levelIndex <= 0;
      const maxUnlocked = Math.min(LEVELS.length - 1, Math.max(this.save.unlockedLevel, this.scene.levelIndex));
      this.nextLevelBtn.disabled = this.scene.levelIndex >= maxUnlocked;
      if (lvl.windGusts.length > 0) {
        this.pillWind.classList.remove("hidden");
        this.pillWind.textContent = `\u2248 ${lvl.windGusts.length} Gust${lvl.windGusts.length > 1 ? "s" : ""}`;
      } else {
        this.pillWind.classList.add("hidden");
      }
      this.tagA.textContent = lvl.editableA.length > 0 ? "TUNE" : "LOCKED";
      this.tagA.className = lvl.editableA.length > 0 ? "tag-editable" : "tag-locked";
      this.tagB.textContent = lvl.editableB.length > 0 ? "TUNE" : "LOCKED";
      this.tagB.className = lvl.editableB.length > 0 ? "tag-editable" : "tag-locked";
      this.syncEquations();
    }
    syncEquations() {
      const hasWind = this.scene.level.windGusts.length > 0;
      this.eqAX.textContent = formatEquation("x", this.scene.paramsA, hasWind);
      this.eqAY.textContent = formatEquation("y", this.scene.paramsA, hasWind);
      this.eqBX.textContent = formatEquation("x", this.scene.paramsB, hasWind);
      this.eqBY.textContent = formatEquation("y", this.scene.paramsB, hasWind);
    }
    renderControls() {
      const lvl = this.scene.level;
      this.tabA.className = `drone-tab ${this.activeTab === "A" ? "active-a" : ""}`;
      this.tabB.className = `drone-tab ${this.activeTab === "B" ? "active-b" : ""}`;
      const keys = this.activeTab === "A" ? lvl.editableA : lvl.editableB;
      const params = this.activeTab === "A" ? this.scene.paramsA : this.scene.paramsB;
      this.controlsList.innerHTML = "";
      if (keys.length === 0) {
        const msg = document.createElement("div");
        msg.className = "param-row";
        msg.style.color = "#96adc9";
        msg.style.fontSize = "12px";
        msg.textContent = "Drone A is locked on this show. Switch to Drone B to tune its parametric flight path!";
        this.controlsList.appendChild(msg);
        return;
      }
      for (const key of keys) {
        const meta = PARAM_META[key];
        const row = document.createElement("div");
        row.className = "param-row";
        const head = document.createElement("div");
        head.className = "param-head";
        const nameSpan = document.createElement("span");
        nameSpan.className = "param-name";
        nameSpan.textContent = meta.label;
        const valSpan = document.createElement("span");
        valSpan.className = "param-val";
        valSpan.textContent = meta.format(params[key]);
        head.append(nameSpan, valSpan);
        const ctrl = document.createElement("div");
        ctrl.className = "param-controls";
        const minusBtn = document.createElement("button");
        minusBtn.type = "button";
        minusBtn.className = "step-btn";
        minusBtn.textContent = "\u2212";
        const slider = document.createElement("input");
        slider.type = "range";
        slider.className = `param-slider ${this.activeTab === "A" ? "cyan-slider" : ""}`;
        slider.min = String(meta.min);
        slider.max = String(meta.max);
        slider.step = String(meta.step);
        slider.value = String(params[key]);
        const plusBtn = document.createElement("button");
        plusBtn.type = "button";
        plusBtn.className = "step-btn";
        plusBtn.textContent = "+";
        const applyVal = (raw) => {
          const clamped = Math.max(meta.min, Math.min(meta.max, raw));
          const snapped = Math.round(clamped / meta.step) * meta.step;
          slider.value = String(snapped);
          valSpan.textContent = meta.format(snapped);
          this.scene.setParam(this.activeTab, key, snapped);
        };
        slider.addEventListener("input", () => {
          applyVal(parseFloat(slider.value));
        });
        minusBtn.addEventListener("click", () => {
          this.sound.playSfx("ui_click", { volume: 0.45 });
          applyVal(parseFloat(slider.value) - meta.step);
        });
        plusBtn.addEventListener("click", () => {
          this.sound.playSfx("ui_click", { volume: 0.45 });
          applyVal(parseFloat(slider.value) + meta.step);
        });
        ctrl.append(minusBtn, slider, plusBtn);
        row.append(head, ctrl);
        this.controlsList.appendChild(row);
      }
    }
    syncAnalysis() {
      const a = this.scene.analysis;
      if (!a) return;
      this.pillCheckpoints.textContent = `\u2605 ${a.checkpointsHitCount}/${a.checkpointsTotal}`;
      this.pillCheckpoints.className = `pill ${a.checkpointsHitCount === a.checkpointsTotal ? "ok" : ""}`;
      this.pillCrossings.textContent = `\u2726 ${a.safeCrossingsCount} Safe`;
      this.pillCrossings.className = `pill ${a.safeCrossingsCount >= this.scene.level.minSafeCrossings ? "gold" : ""}`;
      if (a.collisions.length > 0) {
        this.pillCollisions.textContent = `\u26A0 ${a.collisions.length} Collision${a.collisions.length > 1 ? "s" : ""}`;
        this.pillCollisions.className = "pill danger";
      } else {
        this.pillCollisions.textContent = "\u2713 0 Collisions";
        this.pillCollisions.className = "pill ok";
      }
      this.pillMultiplier.textContent = `\xD7${a.multiplier.toFixed(2)}`;
      this.scoreReadout.textContent = `SCORE ${this.scene.score.toLocaleString()}`;
      this.scrubberMarkers.innerHTML = "";
      const dur = this.scene.level.duration;
      for (const gust of this.scene.level.windGusts) {
        const band = document.createElement("div");
        band.className = "wind-band";
        const leftPct = gust.startT / dur * 100;
        const widthPct = (gust.endT - gust.startT) / dur * 100;
        band.style.left = `${leftPct}%`;
        band.style.width = `${widthPct}%`;
        this.scrubberMarkers.appendChild(band);
      }
      for (const cr of a.crossings) {
        if (cr.isCollision) continue;
        const mk = document.createElement("div");
        mk.className = "t-marker safe";
        mk.style.left = `${Math.max(cr.tA, cr.tB) / dur * 100}%`;
        this.scrubberMarkers.appendChild(mk);
      }
      for (const col of a.collisions) {
        const mk = document.createElement("div");
        mk.className = "t-marker collision";
        mk.style.left = `${col.t / dur * 100}%`;
        this.scrubberMarkers.appendChild(mk);
      }
    }
    showResultModal(payload) {
      this.lastResultWon = payload.won;
      this.resultOverlay.classList.remove("hidden");
      if (payload.won) {
        this.resultCard.classList.remove("collision-card");
        this.resultHeading.textContent = this.scene.levelIndex === LEVELS.length - 1 ? "FINALE COMPLETE!" : "SHOW SYNCED!";
        this.resultHeading.className = "result-heading win";
        this.resultStars.textContent = "\u2605".repeat(payload.stars) + "\u2606".repeat(3 - payload.stars);
        this.resultBody.textContent = `Zero timestamp collisions! Every clean second of separation amplified your choreography score.`;
        const lvlId = this.scene.level.id;
        this.save.unlockedLevel = Math.max(this.save.unlockedLevel, Math.min(LEVELS.length - 1, this.scene.levelIndex + 1));
        this.save.levelBestScores[lvlId] = Math.max(this.save.levelBestScores[lvlId] ?? 0, payload.score);
        this.save.levelStars[lvlId] = Math.max(this.save.levelStars[lvlId] ?? 0, payload.stars);
        this.save.highScore = Math.max(this.save.highScore, this.scene.score, payload.score);
        this.onSaveChanged();
        this.syncLevelHeader();
        this.resultSecondaryBtn.textContent = "REPLAY";
        this.resultPrimaryBtn.textContent = this.scene.levelIndex < LEVELS.length - 1 ? "NEXT SHOW" : "FREE PLAY";
      } else {
        this.resultCard.classList.add("collision-card");
        this.resultHeading.textContent = payload.collisionT !== void 0 ? "COLLISION DETECTED!" : "SHOW INCOMPLETE";
        this.resultHeading.className = "result-heading fail";
        this.resultStars.textContent = "\u2715";
        this.resultBody.textContent = payload.reason ?? "Tune your parametric equations and try again.";
        this.resultSecondaryBtn.textContent = "RESET";
        this.resultPrimaryBtn.textContent = "RE-TUNE";
      }
      this.statCrossings.textContent = `${payload.safeCrossings}`;
      this.statMult.textContent = `\xD7${payload.multiplier.toFixed(2)}`;
      this.statScore.textContent = payload.score.toLocaleString();
      this.scoreReadout.textContent = `SCORE ${this.scene.score.toLocaleString()}`;
    }
  };

  // src/storage/saveManager.ts
  var SAVE_KEY = "lissajous_sky_sync_save_v1";
  var HIGH_SCORE_KEY = "high_score";
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    highScore: 0,
    unlockedLevel: 0,
    levelBestScores: {},
    levelStars: {},
    muted: false
  };
  async function loadPlayerSave() {
    const raw = await loadState(SAVE_KEY, null);
    const rawHigh = await loadState(HIGH_SCORE_KEY, 0);
    if (!raw || typeof raw !== "object") {
      return {
        ...DEFAULT_SAVE,
        highScore: Number.isFinite(rawHigh) ? Math.max(0, rawHigh) : 0,
        levelBestScores: {},
        levelStars: {}
      };
    }
    const bestHigh = Math.max(
      Number.isFinite(raw.highScore) ? raw.highScore : 0,
      Number.isFinite(rawHigh) ? rawHigh : 0
    );
    return {
      schemaVersion: 1,
      highScore: bestHigh,
      unlockedLevel: Number.isFinite(raw.unlockedLevel) ? Math.max(0, Math.floor(raw.unlockedLevel)) : 0,
      levelBestScores: raw.levelBestScores && typeof raw.levelBestScores === "object" ? { ...raw.levelBestScores } : {},
      levelStars: raw.levelStars && typeof raw.levelStars === "object" ? { ...raw.levelStars } : {},
      muted: Boolean(raw.muted)
    };
  }
  async function persistPlayerSave(data) {
    await Promise.all([
      saveState(SAVE_KEY, data),
      saveState(HIGH_SCORE_KEY, data.highScore)
    ]);
  }
  function bindAutoSave(getSnapshot) {
    return registerAutoSave(() => {
      const snap = getSnapshot();
      return {
        [SAVE_KEY]: snap,
        [HIGH_SCORE_KEY]: snap.highScore
      };
    }, { intervalMs: 12e3 });
  }

  // src/main.ts
  async function bootstrap() {
    if (document.fonts?.ready) {
      try {
        await document.fonts.ready;
      } catch {
      }
    }
    const saveData = await loadPlayerSave();
    const soundManager = new SoundManager(saveData.muted);
    void soundManager.preload();
    const scene = new SkyShowScene();
    scene.soundManager = soundManager;
    const game = new import_phaser2.default.Game({
      type: import_phaser2.default.AUTO,
      parent: "game-container",
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: "#050814",
      scale: {
        mode: import_phaser2.default.Scale.RESIZE,
        autoCenter: import_phaser2.default.Scale.NO_CENTER
      },
      render: {
        antialias: true,
        mipmapFilter: "LINEAR_MIPMAP_LINEAR"
      },
      scene: [scene]
    });
    game.canvas?.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
    });
    const hud = new HudController(scene, soundManager, saveData, () => {
      void persistPlayerSave(saveData);
    });
    bindAutoSave(() => saveData);
    const syncWindowGame = () => {
      const posA = evaluateDrone(scene.paramsA, scene.t, scene.level.windGusts);
      const posB = evaluateDrone(scene.paramsB, scene.t, scene.level.windGusts);
      const a = scene.analysis;
      window.game = {
        state: {
          screen: scene.screen,
          mode: scene.mode,
          score: scene.score,
          highScore: saveData.highScore,
          lives: scene.lives,
          levelIndex: scene.levelIndex,
          levelName: scene.level.name,
          t: Number(scene.t.toFixed(3)),
          duration: Number(scene.level.duration.toFixed(3)),
          isPlaying: scene.isPlaying,
          checkpointsHit: a?.checkpointsHitCount ?? 0,
          checkpointsTotal: a?.checkpointsTotal ?? 0,
          safeCrossings: a?.safeCrossingsCount ?? 0,
          collisions: a?.collisions.length ?? 0,
          multiplier: a?.multiplier ?? 1,
          player: { x: Number(posB.x.toFixed(2)), y: Number(posB.y.toFixed(2)) },
          droneA: { x: Number(posA.x.toFixed(2)), y: Number(posA.y.toFixed(2)) },
          droneB: { x: Number(posB.x.toFixed(2)), y: Number(posB.y.toFixed(2)) }
        },
        sim(seconds) {
          const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            scene.stepSimulation(dt);
          }
          syncWindowGame();
        },
        pause() {
          scene.isPlaying = false;
          syncWindowGame();
        },
        resume() {
          scene.isPlaying = true;
          syncWindowGame();
        },
        startGame() {
          const title = document.getElementById("title-overlay");
          const ui = document.getElementById("ui-overlay");
          title?.classList.add("hidden");
          ui?.classList.remove("hidden");
          scene.startFromTitle();
          syncWindowGame();
        },
        setLevel(index) {
          scene.loadLevel(index, true);
          syncWindowGame();
        },
        setTime(t) {
          scene.setTime(t, true);
          syncWindowGame();
        },
        launchShow() {
          scene.launchShow();
          syncWindowGame();
        },
        setParam(drone, key, value) {
          scene.setParam(drone, key, value);
          syncWindowGame();
        }
      };
    };
    scene.bus.on("sceneReady", () => {
      syncWindowGame();
      hud.syncTitleMeta();
    });
    scene.bus.on("stateChanged", syncWindowGame);
    scene.bus.on("timeUpdated", syncWindowGame);
    scene.bus.on("analysisUpdated", syncWindowGame);
  }
  void bootstrap();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLWZKb2hDbC9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uLy4uL2hvbWUvc2FuZGJveC9ub2RlX21vZHVsZXMvZXZlbnRlbWl0dGVyMy9pbmRleC5qcyIsICIuLi9zcmMvbWFpbi50cyIsICIuLi9zcmMvc2NlbmVzL1NreVNob3dTY2VuZS50cyIsICIuLi8uLi9ob21lL3NhbmRib3gvbm9kZV9tb2R1bGVzL2V2ZW50ZW1pdHRlcjMvaW5kZXgubWpzIiwgIi4uL3NyYy9tYXRoL3BhcmFtZXRyaWMudHMiLCAiLi4vc3JjL2RhdGEvbGV2ZWxzLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8vc291bmRNYW5hZ2VyLnRzIiwgIi4uL3NyYy91aS9odWRDb250cm9sbGVyLnRzIiwgIi4uL3NyYy9zdG9yYWdlL3NhdmVNYW5hZ2VyLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyJtb2R1bGUuZXhwb3J0cyA9IGdsb2JhbFRoaXMuUGhhc2VyO1xuIiwgIid1c2Ugc3RyaWN0JztcblxudmFyIGhhcyA9IE9iamVjdC5wcm90b3R5cGUuaGFzT3duUHJvcGVydHlcbiAgLCBwcmVmaXggPSAnfic7XG5cbi8qKlxuICogQ29uc3RydWN0b3IgdG8gY3JlYXRlIGEgc3RvcmFnZSBmb3Igb3VyIGBFRWAgb2JqZWN0cy5cbiAqIEFuIGBFdmVudHNgIGluc3RhbmNlIGlzIGEgcGxhaW4gb2JqZWN0IHdob3NlIHByb3BlcnRpZXMgYXJlIGV2ZW50IG5hbWVzLlxuICpcbiAqIEBjb25zdHJ1Y3RvclxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gRXZlbnRzKCkge31cblxuLy9cbi8vIFdlIHRyeSB0byBub3QgaW5oZXJpdCBmcm9tIGBPYmplY3QucHJvdG90eXBlYC4gSW4gc29tZSBlbmdpbmVzIGNyZWF0aW5nIGFuXG4vLyBpbnN0YW5jZSBpbiB0aGlzIHdheSBpcyBmYXN0ZXIgdGhhbiBjYWxsaW5nIGBPYmplY3QuY3JlYXRlKG51bGwpYCBkaXJlY3RseS5cbi8vIElmIGBPYmplY3QuY3JlYXRlKG51bGwpYCBpcyBub3Qgc3VwcG9ydGVkIHdlIHByZWZpeCB0aGUgZXZlbnQgbmFtZXMgd2l0aCBhXG4vLyBjaGFyYWN0ZXIgdG8gbWFrZSBzdXJlIHRoYXQgdGhlIGJ1aWx0LWluIG9iamVjdCBwcm9wZXJ0aWVzIGFyZSBub3Rcbi8vIG92ZXJyaWRkZW4gb3IgdXNlZCBhcyBhbiBhdHRhY2sgdmVjdG9yLlxuLy9cbmlmIChPYmplY3QuY3JlYXRlKSB7XG4gIEV2ZW50cy5wcm90b3R5cGUgPSBPYmplY3QuY3JlYXRlKG51bGwpO1xuXG4gIC8vXG4gIC8vIFRoaXMgaGFjayBpcyBuZWVkZWQgYmVjYXVzZSB0aGUgYF9fcHJvdG9fX2AgcHJvcGVydHkgaXMgc3RpbGwgaW5oZXJpdGVkIGluXG4gIC8vIHNvbWUgb2xkIGJyb3dzZXJzIGxpa2UgQW5kcm9pZCA0LCBpUGhvbmUgNS4xLCBPcGVyYSAxMSBhbmQgU2FmYXJpIDUuXG4gIC8vXG4gIGlmICghbmV3IEV2ZW50cygpLl9fcHJvdG9fXykgcHJlZml4ID0gZmFsc2U7XG59XG5cbi8qKlxuICogUmVwcmVzZW50YXRpb24gb2YgYSBzaW5nbGUgZXZlbnQgbGlzdGVuZXIuXG4gKlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBjb250ZXh0IFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEBwYXJhbSB7Qm9vbGVhbn0gW29uY2U9ZmFsc2VdIFNwZWNpZnkgaWYgdGhlIGxpc3RlbmVyIGlzIGEgb25lLXRpbWUgbGlzdGVuZXIuXG4gKiBAY29uc3RydWN0b3JcbiAqIEBwcml2YXRlXG4gKi9cbmZ1bmN0aW9uIEVFKGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIHRoaXMuZm4gPSBmbjtcbiAgdGhpcy5jb250ZXh0ID0gY29udGV4dDtcbiAgdGhpcy5vbmNlID0gb25jZSB8fCBmYWxzZTtcbn1cblxuLyoqXG4gKiBBZGQgYSBsaXN0ZW5lciBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0ge0V2ZW50RW1pdHRlcn0gZW1pdHRlciBSZWZlcmVuY2UgdG8gdGhlIGBFdmVudEVtaXR0ZXJgIGluc3RhbmNlLlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBjb250ZXh0IFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEBwYXJhbSB7Qm9vbGVhbn0gb25jZSBTcGVjaWZ5IGlmIHRoZSBsaXN0ZW5lciBpcyBhIG9uZS10aW1lIGxpc3RlbmVyLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn1cbiAqIEBwcml2YXRlXG4gKi9cbmZ1bmN0aW9uIGFkZExpc3RlbmVyKGVtaXR0ZXIsIGV2ZW50LCBmbiwgY29udGV4dCwgb25jZSkge1xuICBpZiAodHlwZW9mIGZuICE9PSAnZnVuY3Rpb24nKSB7XG4gICAgdGhyb3cgbmV3IFR5cGVFcnJvcignVGhlIGxpc3RlbmVyIG11c3QgYmUgYSBmdW5jdGlvbicpO1xuICB9XG5cbiAgdmFyIGxpc3RlbmVyID0gbmV3IEVFKGZuLCBjb250ZXh0IHx8IGVtaXR0ZXIsIG9uY2UpXG4gICAgLCBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuXG4gIGlmICghZW1pdHRlci5fZXZlbnRzW2V2dF0pIGVtaXR0ZXIuX2V2ZW50c1tldnRdID0gbGlzdGVuZXIsIGVtaXR0ZXIuX2V2ZW50c0NvdW50Kys7XG4gIGVsc2UgaWYgKCFlbWl0dGVyLl9ldmVudHNbZXZ0XS5mbikgZW1pdHRlci5fZXZlbnRzW2V2dF0ucHVzaChsaXN0ZW5lcik7XG4gIGVsc2UgZW1pdHRlci5fZXZlbnRzW2V2dF0gPSBbZW1pdHRlci5fZXZlbnRzW2V2dF0sIGxpc3RlbmVyXTtcblxuICByZXR1cm4gZW1pdHRlcjtcbn1cblxuLyoqXG4gKiBDbGVhciBldmVudCBieSBuYW1lLlxuICpcbiAqIEBwYXJhbSB7RXZlbnRFbWl0dGVyfSBlbWl0dGVyIFJlZmVyZW5jZSB0byB0aGUgYEV2ZW50RW1pdHRlcmAgaW5zdGFuY2UuXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZ0IFRoZSBFdmVudCBuYW1lLlxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gY2xlYXJFdmVudChlbWl0dGVyLCBldnQpIHtcbiAgaWYgKC0tZW1pdHRlci5fZXZlbnRzQ291bnQgPT09IDApIGVtaXR0ZXIuX2V2ZW50cyA9IG5ldyBFdmVudHMoKTtcbiAgZWxzZSBkZWxldGUgZW1pdHRlci5fZXZlbnRzW2V2dF07XG59XG5cbi8qKlxuICogTWluaW1hbCBgRXZlbnRFbWl0dGVyYCBpbnRlcmZhY2UgdGhhdCBpcyBtb2xkZWQgYWdhaW5zdCB0aGUgTm9kZS5qc1xuICogYEV2ZW50RW1pdHRlcmAgaW50ZXJmYWNlLlxuICpcbiAqIEBjb25zdHJ1Y3RvclxuICogQHB1YmxpY1xuICovXG5mdW5jdGlvbiBFdmVudEVtaXR0ZXIoKSB7XG4gIHRoaXMuX2V2ZW50cyA9IG5ldyBFdmVudHMoKTtcbiAgdGhpcy5fZXZlbnRzQ291bnQgPSAwO1xufVxuXG4vKipcbiAqIFJldHVybiBhbiBhcnJheSBsaXN0aW5nIHRoZSBldmVudHMgZm9yIHdoaWNoIHRoZSBlbWl0dGVyIGhhcyByZWdpc3RlcmVkXG4gKiBsaXN0ZW5lcnMuXG4gKlxuICogQHJldHVybnMge0FycmF5fVxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmV2ZW50TmFtZXMgPSBmdW5jdGlvbiBldmVudE5hbWVzKCkge1xuICB2YXIgbmFtZXMgPSBbXVxuICAgICwgZXZlbnRzXG4gICAgLCBuYW1lO1xuXG4gIGlmICh0aGlzLl9ldmVudHNDb3VudCA9PT0gMCkgcmV0dXJuIG5hbWVzO1xuXG4gIGZvciAobmFtZSBpbiAoZXZlbnRzID0gdGhpcy5fZXZlbnRzKSkge1xuICAgIGlmIChoYXMuY2FsbChldmVudHMsIG5hbWUpKSBuYW1lcy5wdXNoKHByZWZpeCA/IG5hbWUuc2xpY2UoMSkgOiBuYW1lKTtcbiAgfVxuXG4gIGlmIChPYmplY3QuZ2V0T3duUHJvcGVydHlTeW1ib2xzKSB7XG4gICAgcmV0dXJuIG5hbWVzLmNvbmNhdChPYmplY3QuZ2V0T3duUHJvcGVydHlTeW1ib2xzKGV2ZW50cykpO1xuICB9XG5cbiAgcmV0dXJuIG5hbWVzO1xufTtcblxuLyoqXG4gKiBSZXR1cm4gdGhlIGxpc3RlbmVycyByZWdpc3RlcmVkIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtBcnJheX0gVGhlIHJlZ2lzdGVyZWQgbGlzdGVuZXJzLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmxpc3RlbmVycyA9IGZ1bmN0aW9uIGxpc3RlbmVycyhldmVudCkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudFxuICAgICwgaGFuZGxlcnMgPSB0aGlzLl9ldmVudHNbZXZ0XTtcblxuICBpZiAoIWhhbmRsZXJzKSByZXR1cm4gW107XG4gIGlmIChoYW5kbGVycy5mbikgcmV0dXJuIFtoYW5kbGVycy5mbl07XG5cbiAgZm9yICh2YXIgaSA9IDAsIGwgPSBoYW5kbGVycy5sZW5ndGgsIGVlID0gbmV3IEFycmF5KGwpOyBpIDwgbDsgaSsrKSB7XG4gICAgZWVbaV0gPSBoYW5kbGVyc1tpXS5mbjtcbiAgfVxuXG4gIHJldHVybiBlZTtcbn07XG5cbi8qKlxuICogUmV0dXJuIHRoZSBudW1iZXIgb2YgbGlzdGVuZXJzIGxpc3RlbmluZyB0byBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtOdW1iZXJ9IFRoZSBudW1iZXIgb2YgbGlzdGVuZXJzLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmxpc3RlbmVyQ291bnQgPSBmdW5jdGlvbiBsaXN0ZW5lckNvdW50KGV2ZW50KSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50XG4gICAgLCBsaXN0ZW5lcnMgPSB0aGlzLl9ldmVudHNbZXZ0XTtcblxuICBpZiAoIWxpc3RlbmVycykgcmV0dXJuIDA7XG4gIGlmIChsaXN0ZW5lcnMuZm4pIHJldHVybiAxO1xuICByZXR1cm4gbGlzdGVuZXJzLmxlbmd0aDtcbn07XG5cbi8qKlxuICogQ2FsbHMgZWFjaCBvZiB0aGUgbGlzdGVuZXJzIHJlZ2lzdGVyZWQgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge0Jvb2xlYW59IGB0cnVlYCBpZiB0aGUgZXZlbnQgaGFkIGxpc3RlbmVycywgZWxzZSBgZmFsc2VgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmVtaXQgPSBmdW5jdGlvbiBlbWl0KGV2ZW50LCBhMSwgYTIsIGEzLCBhNCwgYTUpIHtcbiAgdmFyIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnQ7XG5cbiAgaWYgKCF0aGlzLl9ldmVudHNbZXZ0XSkgcmV0dXJuIGZhbHNlO1xuXG4gIHZhciBsaXN0ZW5lcnMgPSB0aGlzLl9ldmVudHNbZXZ0XVxuICAgICwgbGVuID0gYXJndW1lbnRzLmxlbmd0aFxuICAgICwgYXJnc1xuICAgICwgaTtcblxuICBpZiAobGlzdGVuZXJzLmZuKSB7XG4gICAgaWYgKGxpc3RlbmVycy5vbmNlKSB0aGlzLnJlbW92ZUxpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnMuZm4sIHVuZGVmaW5lZCwgdHJ1ZSk7XG5cbiAgICBzd2l0Y2ggKGxlbikge1xuICAgICAgY2FzZSAxOiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQpLCB0cnVlO1xuICAgICAgY2FzZSAyOiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExKSwgdHJ1ZTtcbiAgICAgIGNhc2UgMzogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSwgYTIpLCB0cnVlO1xuICAgICAgY2FzZSA0OiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiwgYTMpLCB0cnVlO1xuICAgICAgY2FzZSA1OiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiwgYTMsIGE0KSwgdHJ1ZTtcbiAgICAgIGNhc2UgNjogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSwgYTIsIGEzLCBhNCwgYTUpLCB0cnVlO1xuICAgIH1cblxuICAgIGZvciAoaSA9IDEsIGFyZ3MgPSBuZXcgQXJyYXkobGVuIC0xKTsgaSA8IGxlbjsgaSsrKSB7XG4gICAgICBhcmdzW2kgLSAxXSA9IGFyZ3VtZW50c1tpXTtcbiAgICB9XG5cbiAgICBsaXN0ZW5lcnMuZm4uYXBwbHkobGlzdGVuZXJzLmNvbnRleHQsIGFyZ3MpO1xuICB9IGVsc2Uge1xuICAgIHZhciBsZW5ndGggPSBsaXN0ZW5lcnMubGVuZ3RoXG4gICAgICAsIGo7XG5cbiAgICBmb3IgKGkgPSAwOyBpIDwgbGVuZ3RoOyBpKyspIHtcbiAgICAgIGlmIChsaXN0ZW5lcnNbaV0ub25jZSkgdGhpcy5yZW1vdmVMaXN0ZW5lcihldmVudCwgbGlzdGVuZXJzW2ldLmZuLCB1bmRlZmluZWQsIHRydWUpO1xuXG4gICAgICBzd2l0Y2ggKGxlbikge1xuICAgICAgICBjYXNlIDE6IGxpc3RlbmVyc1tpXS5mbi5jYWxsKGxpc3RlbmVyc1tpXS5jb250ZXh0KTsgYnJlYWs7XG4gICAgICAgIGNhc2UgMjogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQsIGExKTsgYnJlYWs7XG4gICAgICAgIGNhc2UgMzogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQsIGExLCBhMik7IGJyZWFrO1xuICAgICAgICBjYXNlIDQ6IGxpc3RlbmVyc1tpXS5mbi5jYWxsKGxpc3RlbmVyc1tpXS5jb250ZXh0LCBhMSwgYTIsIGEzKTsgYnJlYWs7XG4gICAgICAgIGRlZmF1bHQ6XG4gICAgICAgICAgaWYgKCFhcmdzKSBmb3IgKGogPSAxLCBhcmdzID0gbmV3IEFycmF5KGxlbiAtMSk7IGogPCBsZW47IGorKykge1xuICAgICAgICAgICAgYXJnc1tqIC0gMV0gPSBhcmd1bWVudHNbal07XG4gICAgICAgICAgfVxuXG4gICAgICAgICAgbGlzdGVuZXJzW2ldLmZuLmFwcGx5KGxpc3RlbmVyc1tpXS5jb250ZXh0LCBhcmdzKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICByZXR1cm4gdHJ1ZTtcbn07XG5cbi8qKlxuICogQWRkIGEgbGlzdGVuZXIgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBbY29udGV4dD10aGlzXSBUaGUgY29udGV4dCB0byBpbnZva2UgdGhlIGxpc3RlbmVyIHdpdGguXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfSBgdGhpc2AuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUub24gPSBmdW5jdGlvbiBvbihldmVudCwgZm4sIGNvbnRleHQpIHtcbiAgcmV0dXJuIGFkZExpc3RlbmVyKHRoaXMsIGV2ZW50LCBmbiwgY29udGV4dCwgZmFsc2UpO1xufTtcblxuLyoqXG4gKiBBZGQgYSBvbmUtdGltZSBsaXN0ZW5lciBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IFtjb250ZXh0PXRoaXNdIFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vbmNlID0gZnVuY3Rpb24gb25jZShldmVudCwgZm4sIGNvbnRleHQpIHtcbiAgcmV0dXJuIGFkZExpc3RlbmVyKHRoaXMsIGV2ZW50LCBmbiwgY29udGV4dCwgdHJ1ZSk7XG59O1xuXG4vKipcbiAqIFJlbW92ZSB0aGUgbGlzdGVuZXJzIG9mIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gT25seSByZW1vdmUgdGhlIGxpc3RlbmVycyB0aGF0IG1hdGNoIHRoaXMgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgT25seSByZW1vdmUgdGhlIGxpc3RlbmVycyB0aGF0IGhhdmUgdGhpcyBjb250ZXh0LlxuICogQHBhcmFtIHtCb29sZWFufSBvbmNlIE9ubHkgcmVtb3ZlIG9uZS10aW1lIGxpc3RlbmVycy5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVMaXN0ZW5lciA9IGZ1bmN0aW9uIHJlbW92ZUxpc3RlbmVyKGV2ZW50LCBmbiwgY29udGV4dCwgb25jZSkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcblxuICBpZiAoIXRoaXMuX2V2ZW50c1tldnRdKSByZXR1cm4gdGhpcztcbiAgaWYgKCFmbikge1xuICAgIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgICByZXR1cm4gdGhpcztcbiAgfVxuXG4gIHZhciBsaXN0ZW5lcnMgPSB0aGlzLl9ldmVudHNbZXZ0XTtcblxuICBpZiAobGlzdGVuZXJzLmZuKSB7XG4gICAgaWYgKFxuICAgICAgbGlzdGVuZXJzLmZuID09PSBmbiAmJlxuICAgICAgKCFvbmNlIHx8IGxpc3RlbmVycy5vbmNlKSAmJlxuICAgICAgKCFjb250ZXh0IHx8IGxpc3RlbmVycy5jb250ZXh0ID09PSBjb250ZXh0KVxuICAgICkge1xuICAgICAgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICAgIH1cbiAgfSBlbHNlIHtcbiAgICBmb3IgKHZhciBpID0gMCwgZXZlbnRzID0gW10sIGxlbmd0aCA9IGxpc3RlbmVycy5sZW5ndGg7IGkgPCBsZW5ndGg7IGkrKykge1xuICAgICAgaWYgKFxuICAgICAgICBsaXN0ZW5lcnNbaV0uZm4gIT09IGZuIHx8XG4gICAgICAgIChvbmNlICYmICFsaXN0ZW5lcnNbaV0ub25jZSkgfHxcbiAgICAgICAgKGNvbnRleHQgJiYgbGlzdGVuZXJzW2ldLmNvbnRleHQgIT09IGNvbnRleHQpXG4gICAgICApIHtcbiAgICAgICAgZXZlbnRzLnB1c2gobGlzdGVuZXJzW2ldKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvL1xuICAgIC8vIFJlc2V0IHRoZSBhcnJheSwgb3IgcmVtb3ZlIGl0IGNvbXBsZXRlbHkgaWYgd2UgaGF2ZSBubyBtb3JlIGxpc3RlbmVycy5cbiAgICAvL1xuICAgIGlmIChldmVudHMubGVuZ3RoKSB0aGlzLl9ldmVudHNbZXZ0XSA9IGV2ZW50cy5sZW5ndGggPT09IDEgPyBldmVudHNbMF0gOiBldmVudHM7XG4gICAgZWxzZSBjbGVhckV2ZW50KHRoaXMsIGV2dCk7XG4gIH1cblxuICByZXR1cm4gdGhpcztcbn07XG5cbi8qKlxuICogUmVtb3ZlIGFsbCBsaXN0ZW5lcnMsIG9yIHRob3NlIG9mIHRoZSBzcGVjaWZpZWQgZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IFtldmVudF0gVGhlIGV2ZW50IG5hbWUuXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfSBgdGhpc2AuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUucmVtb3ZlQWxsTGlzdGVuZXJzID0gZnVuY3Rpb24gcmVtb3ZlQWxsTGlzdGVuZXJzKGV2ZW50KSB7XG4gIHZhciBldnQ7XG5cbiAgaWYgKGV2ZW50KSB7XG4gICAgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcbiAgICBpZiAodGhpcy5fZXZlbnRzW2V2dF0pIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgfSBlbHNlIHtcbiAgICB0aGlzLl9ldmVudHMgPSBuZXcgRXZlbnRzKCk7XG4gICAgdGhpcy5fZXZlbnRzQ291bnQgPSAwO1xuICB9XG5cbiAgcmV0dXJuIHRoaXM7XG59O1xuXG4vL1xuLy8gQWxpYXMgbWV0aG9kcyBuYW1lcyBiZWNhdXNlIHBlb3BsZSByb2xsIGxpa2UgdGhhdC5cbi8vXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLm9mZiA9IEV2ZW50RW1pdHRlci5wcm90b3R5cGUucmVtb3ZlTGlzdGVuZXI7XG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmFkZExpc3RlbmVyID0gRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vbjtcblxuLy9cbi8vIEV4cG9zZSB0aGUgcHJlZml4LlxuLy9cbkV2ZW50RW1pdHRlci5wcmVmaXhlZCA9IHByZWZpeDtcblxuLy9cbi8vIEFsbG93IGBFdmVudEVtaXR0ZXJgIHRvIGJlIGltcG9ydGVkIGFzIG1vZHVsZSBuYW1lc3BhY2UuXG4vL1xuRXZlbnRFbWl0dGVyLkV2ZW50RW1pdHRlciA9IEV2ZW50RW1pdHRlcjtcblxuLy9cbi8vIEV4cG9zZSB0aGUgbW9kdWxlLlxuLy9cbmlmICgndW5kZWZpbmVkJyAhPT0gdHlwZW9mIG1vZHVsZSkge1xuICBtb2R1bGUuZXhwb3J0cyA9IEV2ZW50RW1pdHRlcjtcbn1cbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBTa3lTaG93U2NlbmUgfSBmcm9tICcuL3NjZW5lcy9Ta3lTaG93U2NlbmUnO1xuaW1wb3J0IHsgU291bmRNYW5hZ2VyIH0gZnJvbSAnLi9hdWRpby9zb3VuZE1hbmFnZXInO1xuaW1wb3J0IHsgSHVkQ29udHJvbGxlciB9IGZyb20gJy4vdWkvaHVkQ29udHJvbGxlcic7XG5pbXBvcnQgeyBiaW5kQXV0b1NhdmUsIGxvYWRQbGF5ZXJTYXZlLCBwZXJzaXN0UGxheWVyU2F2ZSB9IGZyb20gJy4vc3RvcmFnZS9zYXZlTWFuYWdlcic7XG5pbXBvcnQgeyBldmFsdWF0ZURyb25lIH0gZnJvbSAnLi9tYXRoL3BhcmFtZXRyaWMnO1xuaW1wb3J0IHsgUGFyYW1LZXkgfSBmcm9tICcuL3R5cGVzJztcblxuYXN5bmMgZnVuY3Rpb24gYm9vdHN0cmFwKCk6IFByb21pc2U8dm9pZD4ge1xuICAvLyBXYWl0IGZvciBsb2NhbCBPRkwgZm9udHMgc28gY2FudmFzIHR5cG9ncmFwaHkgcmVuZGVycyBjbGVhbmx5XG4gIGlmIChkb2N1bWVudC5mb250cz8ucmVhZHkpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgZG9jdW1lbnQuZm9udHMucmVhZHk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBpZ25vcmVcbiAgICB9XG4gIH1cblxuICBjb25zdCBzYXZlRGF0YSA9IGF3YWl0IGxvYWRQbGF5ZXJTYXZlKCk7XG4gIGNvbnN0IHNvdW5kTWFuYWdlciA9IG5ldyBTb3VuZE1hbmFnZXIoc2F2ZURhdGEubXV0ZWQpO1xuICB2b2lkIHNvdW5kTWFuYWdlci5wcmVsb2FkKCk7XG5cbiAgY29uc3Qgc2NlbmUgPSBuZXcgU2t5U2hvd1NjZW5lKCk7XG4gIHNjZW5lLnNvdW5kTWFuYWdlciA9IHNvdW5kTWFuYWdlcjtcblxuICBjb25zdCBnYW1lID0gbmV3IFBoYXNlci5HYW1lKHtcbiAgICB0eXBlOiBQaGFzZXIuQVVUTyxcbiAgICBwYXJlbnQ6ICdnYW1lLWNvbnRhaW5lcicsXG4gICAgd2lkdGg6IHdpbmRvdy5pbm5lcldpZHRoLFxuICAgIGhlaWdodDogd2luZG93LmlubmVySGVpZ2h0LFxuICAgIGJhY2tncm91bmRDb2xvcjogJyMwNTA4MTQnLFxuICAgIHNjYWxlOiB7XG4gICAgICBtb2RlOiBQaGFzZXIuU2NhbGUuUkVTSVpFLFxuICAgICAgYXV0b0NlbnRlcjogUGhhc2VyLlNjYWxlLk5PX0NFTlRFUixcbiAgICB9LFxuICAgIHJlbmRlcjoge1xuICAgICAgYW50aWFsaWFzOiB0cnVlLFxuICAgICAgbWlwbWFwRmlsdGVyOiAnTElORUFSX01JUE1BUF9MSU5FQVInLFxuICAgIH0sXG4gICAgc2NlbmU6IFtzY2VuZV0sXG4gIH0pO1xuXG4gIC8vIEhhbmRsZSBXZWJHTCBjb250ZXh0IGxvc3MgZ3JhY2VmdWxseVxuICBnYW1lLmNhbnZhcz8uYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChlKSA9PiB7XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICB9KTtcblxuICBjb25zdCBodWQgPSBuZXcgSHVkQ29udHJvbGxlcihzY2VuZSwgc291bmRNYW5hZ2VyLCBzYXZlRGF0YSwgKCkgPT4ge1xuICAgIHZvaWQgcGVyc2lzdFBsYXllclNhdmUoc2F2ZURhdGEpO1xuICB9KTtcblxuICBiaW5kQXV0b1NhdmUoKCkgPT4gc2F2ZURhdGEpO1xuXG4gIC8vIFN5bmMgd2luZG93LmdhbWUgaGFuZGxlIGZvciBkZXRlcm1pbmlzdGljIHNpbXVsYXRpb24gJiBwbGF5dGVzdGluZ1xuICBjb25zdCBzeW5jV2luZG93R2FtZSA9ICgpID0+IHtcbiAgICBjb25zdCBwb3NBID0gZXZhbHVhdGVEcm9uZShzY2VuZS5wYXJhbXNBLCBzY2VuZS50LCBzY2VuZS5sZXZlbC53aW5kR3VzdHMpO1xuICAgIGNvbnN0IHBvc0IgPSBldmFsdWF0ZURyb25lKHNjZW5lLnBhcmFtc0IsIHNjZW5lLnQsIHNjZW5lLmxldmVsLndpbmRHdXN0cyk7XG4gICAgY29uc3QgYSA9IHNjZW5lLmFuYWx5c2lzO1xuXG4gICAgd2luZG93LmdhbWUgPSB7XG4gICAgICBzdGF0ZToge1xuICAgICAgICBzY3JlZW46IHNjZW5lLnNjcmVlbixcbiAgICAgICAgbW9kZTogc2NlbmUubW9kZSxcbiAgICAgICAgc2NvcmU6IHNjZW5lLnNjb3JlLFxuICAgICAgICBoaWdoU2NvcmU6IHNhdmVEYXRhLmhpZ2hTY29yZSxcbiAgICAgICAgbGl2ZXM6IHNjZW5lLmxpdmVzLFxuICAgICAgICBsZXZlbEluZGV4OiBzY2VuZS5sZXZlbEluZGV4LFxuICAgICAgICBsZXZlbE5hbWU6IHNjZW5lLmxldmVsLm5hbWUsXG4gICAgICAgIHQ6IE51bWJlcihzY2VuZS50LnRvRml4ZWQoMykpLFxuICAgICAgICBkdXJhdGlvbjogTnVtYmVyKHNjZW5lLmxldmVsLmR1cmF0aW9uLnRvRml4ZWQoMykpLFxuICAgICAgICBpc1BsYXlpbmc6IHNjZW5lLmlzUGxheWluZyxcbiAgICAgICAgY2hlY2twb2ludHNIaXQ6IGE/LmNoZWNrcG9pbnRzSGl0Q291bnQgPz8gMCxcbiAgICAgICAgY2hlY2twb2ludHNUb3RhbDogYT8uY2hlY2twb2ludHNUb3RhbCA/PyAwLFxuICAgICAgICBzYWZlQ3Jvc3NpbmdzOiBhPy5zYWZlQ3Jvc3NpbmdzQ291bnQgPz8gMCxcbiAgICAgICAgY29sbGlzaW9uczogYT8uY29sbGlzaW9ucy5sZW5ndGggPz8gMCxcbiAgICAgICAgbXVsdGlwbGllcjogYT8ubXVsdGlwbGllciA/PyAxLFxuICAgICAgICBwbGF5ZXI6IHsgeDogTnVtYmVyKHBvc0IueC50b0ZpeGVkKDIpKSwgeTogTnVtYmVyKHBvc0IueS50b0ZpeGVkKDIpKSB9LFxuICAgICAgICBkcm9uZUE6IHsgeDogTnVtYmVyKHBvc0EueC50b0ZpeGVkKDIpKSwgeTogTnVtYmVyKHBvc0EueS50b0ZpeGVkKDIpKSB9LFxuICAgICAgICBkcm9uZUI6IHsgeDogTnVtYmVyKHBvc0IueC50b0ZpeGVkKDIpKSwgeTogTnVtYmVyKHBvc0IueS50b0ZpeGVkKDIpKSB9LFxuICAgICAgfSxcbiAgICAgIHNpbShzZWNvbmRzOiBudW1iZXIpIHtcbiAgICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLmNlaWwoc2Vjb25kcyAvICgxIC8gNjApKSk7XG4gICAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgICBzY2VuZS5zdGVwU2ltdWxhdGlvbihkdCk7XG4gICAgICAgIH1cbiAgICAgICAgc3luY1dpbmRvd0dhbWUoKTtcbiAgICAgIH0sXG4gICAgICBwYXVzZSgpIHtcbiAgICAgICAgc2NlbmUuaXNQbGF5aW5nID0gZmFsc2U7XG4gICAgICAgIHN5bmNXaW5kb3dHYW1lKCk7XG4gICAgICB9LFxuICAgICAgcmVzdW1lKCkge1xuICAgICAgICBzY2VuZS5pc1BsYXlpbmcgPSB0cnVlO1xuICAgICAgICBzeW5jV2luZG93R2FtZSgpO1xuICAgICAgfSxcbiAgICAgIHN0YXJ0R2FtZSgpIHtcbiAgICAgICAgY29uc3QgdGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtb3ZlcmxheScpO1xuICAgICAgICBjb25zdCB1aSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd1aS1vdmVybGF5Jyk7XG4gICAgICAgIHRpdGxlPy5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgICAgdWk/LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgICBzY2VuZS5zdGFydEZyb21UaXRsZSgpO1xuICAgICAgICBzeW5jV2luZG93R2FtZSgpO1xuICAgICAgfSxcbiAgICAgIHNldExldmVsKGluZGV4OiBudW1iZXIpIHtcbiAgICAgICAgc2NlbmUubG9hZExldmVsKGluZGV4LCB0cnVlKTtcbiAgICAgICAgc3luY1dpbmRvd0dhbWUoKTtcbiAgICAgIH0sXG4gICAgICBzZXRUaW1lKHQ6IG51bWJlcikge1xuICAgICAgICBzY2VuZS5zZXRUaW1lKHQsIHRydWUpO1xuICAgICAgICBzeW5jV2luZG93R2FtZSgpO1xuICAgICAgfSxcbiAgICAgIGxhdW5jaFNob3coKSB7XG4gICAgICAgIHNjZW5lLmxhdW5jaFNob3coKTtcbiAgICAgICAgc3luY1dpbmRvd0dhbWUoKTtcbiAgICAgIH0sXG4gICAgICBzZXRQYXJhbShkcm9uZTogJ0EnIHwgJ0InLCBrZXk6IFBhcmFtS2V5LCB2YWx1ZTogbnVtYmVyKSB7XG4gICAgICAgIHNjZW5lLnNldFBhcmFtKGRyb25lLCBrZXksIHZhbHVlKTtcbiAgICAgICAgc3luY1dpbmRvd0dhbWUoKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfTtcblxuICBzY2VuZS5idXMub24oJ3NjZW5lUmVhZHknLCAoKSA9PiB7XG4gICAgc3luY1dpbmRvd0dhbWUoKTtcbiAgICBodWQuc3luY1RpdGxlTWV0YSgpO1xuICB9KTtcbiAgc2NlbmUuYnVzLm9uKCdzdGF0ZUNoYW5nZWQnLCBzeW5jV2luZG93R2FtZSk7XG4gIHNjZW5lLmJ1cy5vbigndGltZVVwZGF0ZWQnLCBzeW5jV2luZG93R2FtZSk7XG4gIHNjZW5lLmJ1cy5vbignYW5hbHlzaXNVcGRhdGVkJywgc3luY1dpbmRvd0dhbWUpO1xufVxuXG52b2lkIGJvb3RzdHJhcCgpO1xuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCBFdmVudEVtaXR0ZXIgZnJvbSAnZXZlbnRlbWl0dGVyMyc7XG5pbXBvcnQge1xuICBHYW1lU2NyZWVuLFxuICBMZXZlbENvbmZpZyxcbiAgUGFyYW1LZXksXG4gIFBhcmFtZXRyaWNQYXJhbXMsXG4gIFNpbXVsYXRpb25BbmFseXNpcyxcbn0gZnJvbSAnLi4vdHlwZXMnO1xuaW1wb3J0IHsgTEVWRUxTIH0gZnJvbSAnLi4vZGF0YS9sZXZlbHMnO1xuaW1wb3J0IHtcbiAgR1JJRF9MSU1JVCxcbiAgYW5hbHl6ZUNob3Jlb2dyYXBoeSxcbiAgZXZhbHVhdGVEcm9uZSxcbiAgZXZhbHVhdGVWZWxvY2l0eSxcbiAgZXZhbHVhdGVXaW5kLFxufSBmcm9tICcuLi9tYXRoL3BhcmFtZXRyaWMnO1xuaW1wb3J0IHsgU291bmRNYW5hZ2VyIH0gZnJvbSAnLi4vYXVkaW8vc291bmRNYW5hZ2VyJztcblxuaW50ZXJmYWNlIFNwYXJrUGFydGljbGUge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG4gIHNpemU6IG51bWJlcjtcbiAgY29sb3I6IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIFNob2Nrd2F2ZVJpbmcge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgcmFkaXVzOiBudW1iZXI7XG4gIG1heFJhZGl1czogbnVtYmVyO1xuICBsaWZlOiBudW1iZXI7XG4gIG1heExpZmU6IG51bWJlcjtcbiAgY29sb3I6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTaG93UmVzdWx0UGF5bG9hZCB7XG4gIHdvbjogYm9vbGVhbjtcbiAgc2NvcmU6IG51bWJlcjtcbiAgc3RhcnM6IG51bWJlcjtcbiAgc2FmZUNyb3NzaW5nczogbnVtYmVyO1xuICBtdWx0aXBsaWVyOiBudW1iZXI7XG4gIGNvbGxpc2lvblQ/OiBudW1iZXI7XG4gIGNvbGxpc2lvblg/OiBudW1iZXI7XG4gIGNvbGxpc2lvblk/OiBudW1iZXI7XG4gIHJlYXNvbj86IHN0cmluZztcbn1cblxuZXhwb3J0IGNsYXNzIFNreVNob3dTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHB1YmxpYyBidXMgPSBuZXcgRXZlbnRFbWl0dGVyKCk7XG4gIHB1YmxpYyBzb3VuZE1hbmFnZXIhOiBTb3VuZE1hbmFnZXI7XG5cbiAgcHVibGljIHNjcmVlbjogR2FtZVNjcmVlbiA9ICd0aXRsZSc7XG4gIHB1YmxpYyBtb2RlOiAnc2NydWInIHwgJ3Nob3cnIHwgJ3Jlc3VsdCcgPSAnc2NydWInO1xuICBwdWJsaWMgbGV2ZWxJbmRleCA9IDA7XG4gIHB1YmxpYyBsZXZlbDogTGV2ZWxDb25maWcgPSBMRVZFTFNbMF07XG4gIHB1YmxpYyBwYXJhbXNBOiBQYXJhbWV0cmljUGFyYW1zID0geyAuLi5MRVZFTFNbMF0uZHJvbmVBIH07XG4gIHB1YmxpYyBwYXJhbXNCOiBQYXJhbWV0cmljUGFyYW1zID0geyAuLi5MRVZFTFNbMF0uZHJvbmVCSW5pdGlhbCB9O1xuICBwdWJsaWMgYW5hbHlzaXMhOiBTaW11bGF0aW9uQW5hbHlzaXM7XG5cbiAgcHVibGljIHQgPSAwO1xuICBwdWJsaWMgaXNQbGF5aW5nID0gdHJ1ZTtcbiAgcHVibGljIHNjb3JlID0gMDtcbiAgcHVibGljIGxpdmVzID0gMztcblxuICAvLyBMYXlvdXQgYm91bmRzIGZvciBjb29yZGluYXRlIGdyaWQgaW4gc2NyZWVuIHNwYWNlXG4gIHByaXZhdGUgc3RhZ2VDeCA9IDQ0MDtcbiAgcHJpdmF0ZSBzdGFnZUN5ID0gMzYwO1xuICBwcml2YXRlIGdyaWRTY2FsZSA9IDUyO1xuXG4gIC8vIFBoYXNlciBEaXNwbGF5IE9iamVjdHNcbiAgcHJpdmF0ZSBiZ0ltYWdlITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIGdyaWRHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgd2luZEdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSB0cmFpbEdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBvdmVybGF5R2Z4ITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIHBhcnRpY2xlR2Z4ITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuXG4gIHByaXZhdGUgZHJvbmVBU3ByaXRlITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIGRyb25lQlNwcml0ZSE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSBkcm9uZUFHbG93ITogUGhhc2VyLkdhbWVPYmplY3RzLkFyYztcbiAgcHJpdmF0ZSBkcm9uZUJHbG93ITogUGhhc2VyLkdhbWVPYmplY3RzLkFyYztcblxuICBwcml2YXRlIGNoZWNrcG9pbnRTcHJpdGVzOiBNYXA8c3RyaW5nLCBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U+ID0gbmV3IE1hcCgpO1xuICBwcml2YXRlIGF4aXNMYWJlbHM6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0W10gPSBbXTtcbiAgcHJpdmF0ZSBtYXJrZXJMYWJlbHM6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0W10gPSBbXTtcbiAgcHJpdmF0ZSB3aW5kQmFubmVyVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuXG4gIC8vIFJ1bnRpbWUgVkZYIHBvb2xzXG4gIHByaXZhdGUgc3BhcmtzOiBTcGFya1BhcnRpY2xlW10gPSBbXTtcbiAgcHJpdmF0ZSByaW5nczogU2hvY2t3YXZlUmluZ1tdID0gW107XG4gIHByaXZhdGUgdHJpZ2dlcmVkQ3Jvc3NpbmdzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIHByaXZhdGUgdHJpZ2dlcmVkQ2hlY2twb2ludHMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcHJpdmF0ZSB0cmlnZ2VyZWRDb2xsaXNpb25zID0gbmV3IFNldDxudW1iZXI+KCk7XG4gIHByaXZhdGUgbGFzdFdpbmRBY3RpdmUgPSBmYWxzZTtcblxuICAvLyBQb2ludGVyIHNjcnViYmluZyBvbiBjYW52YXNcbiAgcHJpdmF0ZSBpc0RyYWdnaW5nQ2FudmFzID0gZmFsc2U7XG4gIHByaXZhdGUgZHJhZ1N0YXJ0WCA9IDA7XG4gIHByaXZhdGUgZHJhZ1N0YXJ0VCA9IDA7XG5cbiAgLy8gR2FtZXBhZCBlZGdlLWRldGVjdFxuICBwcml2YXRlIHByZXZHYW1lcGFkQnV0dG9uczogYm9vbGVhbltdID0gW107XG5cbiAgcHJpdmF0ZSByZXNpemVIYW5kbGVyPzogKGdhbWVTaXplOiBQaGFzZXIuU3RydWN0cy5TaXplKSA9PiB2b2lkO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHN1cGVyKCdTa3lTaG93U2NlbmUnKTtcbiAgfVxuXG4gIGluaXQoZGF0YT86IHsgc291bmRNYW5hZ2VyPzogU291bmRNYW5hZ2VyIH0pOiB2b2lkIHtcbiAgICBpZiAoZGF0YT8uc291bmRNYW5hZ2VyKSB7XG4gICAgICB0aGlzLnNvdW5kTWFuYWdlciA9IGRhdGEuc291bmRNYW5hZ2VyO1xuICAgIH1cbiAgICB0aGlzLnNwYXJrcyA9IFtdO1xuICAgIHRoaXMucmluZ3MgPSBbXTtcbiAgICB0aGlzLnRyaWdnZXJlZENyb3NzaW5ncy5jbGVhcigpO1xuICAgIHRoaXMudHJpZ2dlcmVkQ2hlY2twb2ludHMuY2xlYXIoKTtcbiAgICB0aGlzLnRyaWdnZXJlZENvbGxpc2lvbnMuY2xlYXIoKTtcbiAgICB0aGlzLmxhc3RXaW5kQWN0aXZlID0gZmFsc2U7XG4gICAgdGhpcy5pc0RyYWdnaW5nQ2FudmFzID0gZmFsc2U7XG4gIH1cblxuICBwcmVsb2FkKCk6IHZvaWQge1xuICAgIHRoaXMubG9hZC5pbWFnZSgnbmlnaHRfc2t5JywgJ2Fzc2V0cy9iYWNrZ3JvdW5kcy9uaWdodF9za3kucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdkcm9uZV9jeWFuJywgJ2Fzc2V0cy9zcHJpdGVzL2Ryb25lX2N5YW4ucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdkcm9uZV9tYWdlbnRhJywgJ2Fzc2V0cy9zcHJpdGVzL2Ryb25lX21hZ2VudGEucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdjaGVja3BvaW50X3JpbmcnLCAnYXNzZXRzL3Nwcml0ZXMvY2hlY2twb2ludF9yaW5nLnBuZycpO1xuICB9XG5cbiAgY3JlYXRlKCk6IHZvaWQge1xuICAgIC8vIEJhY2tncm91bmQgaW1hZ2VcbiAgICB0aGlzLmJnSW1hZ2UgPSB0aGlzLmFkZC5pbWFnZSgwLCAwLCAnbmlnaHRfc2t5Jykuc2V0T3JpZ2luKDAuNSwgMC41KS5zZXREZXB0aCgwKTtcblxuICAgIC8vIExheWVyZWQgZ3JhcGhpY3NcbiAgICB0aGlzLmdyaWRHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDIpO1xuICAgIHRoaXMud2luZEdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoMyk7XG4gICAgdGhpcy50cmFpbEdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoNSk7XG4gICAgdGhpcy5vdmVybGF5R2Z4ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCg4KTtcbiAgICB0aGlzLnBhcnRpY2xlR2Z4ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCgxMik7XG5cbiAgICAvLyBBZGRpdGl2ZSBnbG93IGhhbG9zIGJlaGluZCBkcm9uZXNcbiAgICB0aGlzLmRyb25lQUdsb3cgPSB0aGlzLmFkZFxuICAgICAgLmNpcmNsZSgwLCAwLCAyOCwgMHgwMGY1ZmYsIDAuMjQpXG4gICAgICAuc2V0RGVwdGgoOSlcbiAgICAgIC5zZXRCbGVuZE1vZGUoUGhhc2VyLkJsZW5kTW9kZXMuQUREKTtcbiAgICB0aGlzLmRyb25lQkdsb3cgPSB0aGlzLmFkZFxuICAgICAgLmNpcmNsZSgwLCAwLCAyOCwgMHhmZjQ1YjUsIDAuMjYpXG4gICAgICAuc2V0RGVwdGgoOSlcbiAgICAgIC5zZXRCbGVuZE1vZGUoUGhhc2VyLkJsZW5kTW9kZXMuQUREKTtcblxuICAgIC8vIERyb25lIHNwcml0ZXNcbiAgICB0aGlzLmRyb25lQVNwcml0ZSA9IHRoaXMuYWRkLmltYWdlKDAsIDAsICdkcm9uZV9jeWFuJykuc2V0RGVwdGgoMTApO1xuICAgIHRoaXMuZHJvbmVCU3ByaXRlID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgJ2Ryb25lX21hZ2VudGEnKS5zZXREZXB0aCgxMCk7XG5cbiAgICAvLyBXaW5kIGluZGljYXRvciBiYW5uZXIgb24gc3RhZ2VcbiAgICB0aGlzLndpbmRCYW5uZXJUZXh0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDAsICcnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdTcGFjZU1vbm8sIG1vbm9zcGFjZScsXG4gICAgICAgIGZvbnRTaXplOiAnMTNweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyM5ZmY1ZjgnLFxuICAgICAgICBiYWNrZ3JvdW5kQ29sb3I6ICdyZ2JhKDgsIDI2LCA0MCwgMC43OCknLFxuICAgICAgICBwYWRkaW5nOiB7IHg6IDEwLCB5OiA0IH0sXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUsIDApXG4gICAgICAuc2V0RGVwdGgoMTQpXG4gICAgICAuc2V0VmlzaWJsZShmYWxzZSk7XG5cbiAgICAvLyBDcmVhdGUgYXhpcyB0aWNrIGxhYmVscyAoLTQgdG8gKzQpXG4gICAgdGhpcy5heGlzTGFiZWxzID0gW107XG4gICAgZm9yIChsZXQgaSA9IC00OyBpIDw9IDQ7IGkrKykge1xuICAgICAgaWYgKGkgPT09IDApIGNvbnRpbnVlO1xuICAgICAgY29uc3QgbHggPSB0aGlzLmFkZFxuICAgICAgICAudGV4dCgwLCAwLCBgJHtpfWAsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiAnU3BhY2VNb25vLCBtb25vc3BhY2UnLFxuICAgICAgICAgIGZvbnRTaXplOiAnMTFweCcsXG4gICAgICAgICAgY29sb3I6ICcjNmI4OGFkJyxcbiAgICAgICAgfSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUsIDApXG4gICAgICAgIC5zZXREZXB0aCg0KTtcbiAgICAgIGNvbnN0IGx5ID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMCwgYCR7aX1gLCB7XG4gICAgICAgICAgZm9udEZhbWlseTogJ1NwYWNlTW9ubywgbW9ub3NwYWNlJyxcbiAgICAgICAgICBmb250U2l6ZTogJzExcHgnLFxuICAgICAgICAgIGNvbG9yOiAnIzZiODhhZCcsXG4gICAgICAgIH0pXG4gICAgICAgIC5zZXRPcmlnaW4oMSwgMC41KVxuICAgICAgICAuc2V0RGVwdGgoNCk7XG4gICAgICB0aGlzLmF4aXNMYWJlbHMucHVzaChseCwgbHkpO1xuICAgIH1cblxuICAgIC8vIExvYWQgaW5pdGlhbCBsZXZlbCAoZm9yIHRpdGxlIGxpdmUgYXR0cmFjdCBtb2RlLCB1c2UgYSBjbGVhbiBub24tY29sbGlkaW5nIExpc3Nham91cyBwcmV2aWV3ISlcbiAgICB0aGlzLmxvYWRMZXZlbCgwLCBmYWxzZSk7XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAvLyBPbiB0aXRsZSBzY3JlZW4sIHNoaWZ0IERyb25lIEIgcGhhc2Ugc2xpZ2h0bHkgc28gYXR0cmFjdCBhbmltYXRpb24gc2hvd3MgZ29sZGVuIHNwYXJrbGVzIVxuICAgICAgdGhpcy5wYXJhbXNCLnBoaXggPSBNYXRoLlBJO1xuICAgICAgdGhpcy5yZWNvbXB1dGVBbmFseXNpcygpO1xuICAgIH1cblxuICAgIC8vIElucHV0OiBkcmFnIGhvcml6b250YWxseSBvbiBjYW52YXMgdG8gc2NydWIgdGltZSB0XG4gICAgdGhpcy5pbnB1dC5vbigncG9pbnRlcmRvd24nLCAocHRyOiBQaGFzZXIuSW5wdXQuUG9pbnRlcikgPT4ge1xuICAgICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgdGhpcy5tb2RlID09PSAnc2hvdycpIHJldHVybjtcbiAgICAgIHRoaXMuc291bmRNYW5hZ2VyPy51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5pc0RyYWdnaW5nQ2FudmFzID0gdHJ1ZTtcbiAgICAgIHRoaXMuZHJhZ1N0YXJ0WCA9IHB0ci54O1xuICAgICAgdGhpcy5kcmFnU3RhcnRUID0gdGhpcy50O1xuICAgICAgdGhpcy5pc1BsYXlpbmcgPSBmYWxzZTtcbiAgICAgIHRoaXMuYnVzLmVtaXQoJ3BsYXliYWNrQ2hhbmdlZCcsIHRoaXMuaXNQbGF5aW5nKTtcbiAgICB9KTtcblxuICAgIHRoaXMuaW5wdXQub24oJ3BvaW50ZXJtb3ZlJywgKHB0cjogUGhhc2VyLklucHV0LlBvaW50ZXIpID0+IHtcbiAgICAgIGlmICghdGhpcy5pc0RyYWdnaW5nQ2FudmFzIHx8IHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgdGhpcy5tb2RlID09PSAnc2hvdycpIHJldHVybjtcbiAgICAgIGNvbnN0IGR4ID0gcHRyLnggLSB0aGlzLmRyYWdTdGFydFg7XG4gICAgICBjb25zdCBzcGFuID0gTWF0aC5tYXgoMjQwLCB0aGlzLnNjYWxlLndpZHRoICogMC40NSk7XG4gICAgICBsZXQgbmV4dFQgPSB0aGlzLmRyYWdTdGFydFQgKyAoZHggLyBzcGFuKSAqIHRoaXMubGV2ZWwuZHVyYXRpb247XG4gICAgICBuZXh0VCA9ICgobmV4dFQgJSB0aGlzLmxldmVsLmR1cmF0aW9uKSArIHRoaXMubGV2ZWwuZHVyYXRpb24pICUgdGhpcy5sZXZlbC5kdXJhdGlvbjtcbiAgICAgIHRoaXMuc2V0VGltZShuZXh0VCwgdHJ1ZSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmlucHV0Lm9uKCdwb2ludGVydXAnLCAoKSA9PiB7XG4gICAgICB0aGlzLmlzRHJhZ2dpbmdDYW52YXMgPSBmYWxzZTtcbiAgICB9KTtcblxuICAgIC8vIFJlc3BvbnNpdmUgcmVzaXplIGhhbmRsaW5nXG4gICAgdGhpcy5yZXNpemVIYW5kbGVyID0gKGdhbWVTaXplOiBQaGFzZXIuU3RydWN0cy5TaXplKSA9PiB7XG4gICAgICB0aGlzLnVwZGF0ZUxheW91dChnYW1lU2l6ZS53aWR0aCwgZ2FtZVNpemUuaGVpZ2h0KTtcbiAgICB9O1xuICAgIHRoaXMuc2NhbGUub24oJ3Jlc2l6ZScsIHRoaXMucmVzaXplSGFuZGxlcik7XG4gICAgdGhpcy5ldmVudHMub25jZSgnc2h1dGRvd24nLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5yZXNpemVIYW5kbGVyKSB7XG4gICAgICAgIHRoaXMuc2NhbGUub2ZmKCdyZXNpemUnLCB0aGlzLnJlc2l6ZUhhbmRsZXIpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgdGhpcy51cGRhdGVMYXlvdXQodGhpcy5zY2FsZS53aWR0aCwgdGhpcy5zY2FsZS5oZWlnaHQpO1xuICAgIHRoaXMuYnVzLmVtaXQoJ3NjZW5lUmVhZHknKTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydEZyb21UaXRsZSgpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLm1vZGUgPSAnc2NydWInO1xuICAgIHRoaXMubG9hZExldmVsKHRoaXMubGV2ZWxJbmRleCwgdHJ1ZSk7XG4gICAgdGhpcy5pc1BsYXlpbmcgPSB0cnVlO1xuICAgIHRoaXMudXBkYXRlTGF5b3V0KHRoaXMuc2NhbGUud2lkdGgsIHRoaXMuc2NhbGUuaGVpZ2h0KTtcbiAgICB0aGlzLmJ1cy5lbWl0KCdzdGF0ZUNoYW5nZWQnKTtcbiAgfVxuXG4gIHB1YmxpYyBsb2FkTGV2ZWwoaW5kZXg6IG51bWJlciwgcmVzZXRQYXJhbXMgPSB0cnVlKTogdm9pZCB7XG4gICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWF4KDAsIE1hdGgubWluKExFVkVMUy5sZW5ndGggLSAxLCBpbmRleCkpO1xuICAgIHRoaXMubGV2ZWxJbmRleCA9IGNsYW1wZWQ7XG4gICAgdGhpcy5sZXZlbCA9IExFVkVMU1tjbGFtcGVkXTtcbiAgICB0aGlzLm1vZGUgPSAnc2NydWInO1xuICAgIHRoaXMudCA9IDA7XG5cbiAgICBpZiAocmVzZXRQYXJhbXMpIHtcbiAgICAgIHRoaXMucGFyYW1zQSA9IHsgLi4udGhpcy5sZXZlbC5kcm9uZUEgfTtcbiAgICAgIHRoaXMucGFyYW1zQiA9IHsgLi4udGhpcy5sZXZlbC5kcm9uZUJJbml0aWFsIH07XG4gICAgfVxuXG4gICAgdGhpcy5yZWJ1aWxkQ2hlY2twb2ludFNwcml0ZXMoKTtcbiAgICB0aGlzLnJlY29tcHV0ZUFuYWx5c2lzKCk7XG4gICAgdGhpcy5yZXNldFJ1blRyaWdnZXJzKCk7XG4gICAgdGhpcy51cGRhdGVMYXlvdXQodGhpcy5zY2FsZS53aWR0aCwgdGhpcy5zY2FsZS5oZWlnaHQpO1xuICAgIHRoaXMuYnVzLmVtaXQoJ2xldmVsTG9hZGVkJywgdGhpcy5sZXZlbEluZGV4KTtcbiAgICB0aGlzLmJ1cy5lbWl0KCdzdGF0ZUNoYW5nZWQnKTtcbiAgfVxuXG4gIHB1YmxpYyByZXNldExldmVsKCk6IHZvaWQge1xuICAgIHRoaXMubG9hZExldmVsKHRoaXMubGV2ZWxJbmRleCwgdHJ1ZSk7XG4gICAgdGhpcy5pc1BsYXlpbmcgPSB0cnVlO1xuICAgIHRoaXMuYnVzLmVtaXQoJ3BsYXliYWNrQ2hhbmdlZCcsIHRoaXMuaXNQbGF5aW5nKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRQYXJhbShkcm9uZTogJ0EnIHwgJ0InLCBrZXk6IFBhcmFtS2V5LCB2YWx1ZTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgdGFyZ2V0ID0gZHJvbmUgPT09ICdBJyA/IHRoaXMucGFyYW1zQSA6IHRoaXMucGFyYW1zQjtcbiAgICB0YXJnZXRba2V5XSA9IHZhbHVlO1xuICAgIHRoaXMucmVjb21wdXRlQW5hbHlzaXMoKTtcbiAgICB0aGlzLnJlc2V0UnVuVHJpZ2dlcnMoKTtcbiAgICB0aGlzLmJ1cy5lbWl0KCdhbmFseXNpc1VwZGF0ZWQnLCB0aGlzLmFuYWx5c2lzKTtcbiAgICB0aGlzLmJ1cy5lbWl0KCdzdGF0ZUNoYW5nZWQnKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRUaW1lKG5leHRUOiBudW1iZXIsIGZyb21TY3J1YiA9IGZhbHNlKTogdm9pZCB7XG4gICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWF4KDAsIE1hdGgubWluKHRoaXMubGV2ZWwuZHVyYXRpb24sIG5leHRUKSk7XG4gICAgY29uc3QgcHJldlQgPSB0aGlzLnQ7XG4gICAgdGhpcy50ID0gY2xhbXBlZDtcbiAgICBpZiAoZnJvbVNjcnViKSB7XG4gICAgICB0aGlzLmNoZWNrU2NydWJFZmZlY3RzKHByZXZULCBjbGFtcGVkKTtcbiAgICB9XG4gICAgdGhpcy5idXMuZW1pdCgndGltZVVwZGF0ZWQnLCB0aGlzLnQpO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZVBsYXlQYXVzZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5tb2RlID09PSAnc2hvdycpIHtcbiAgICAgIHRoaXMuYWJvcnRTaG93KCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuaXNQbGF5aW5nID0gIXRoaXMuaXNQbGF5aW5nO1xuICAgIHRoaXMuYnVzLmVtaXQoJ3BsYXliYWNrQ2hhbmdlZCcsIHRoaXMuaXNQbGF5aW5nKTtcbiAgfVxuXG4gIHB1YmxpYyBsYXVuY2hTaG93KCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ3Nob3cnKSB7XG4gICAgICB0aGlzLmFib3J0U2hvdygpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLnNvdW5kTWFuYWdlcj8ucGxheVNmeCgnbGF1bmNoJywgeyB2b2x1bWU6IDAuNyB9KTtcbiAgICB0aGlzLm1vZGUgPSAnc2hvdyc7XG4gICAgdGhpcy50ID0gMDtcbiAgICB0aGlzLmlzUGxheWluZyA9IHRydWU7XG4gICAgdGhpcy5yZXNldFJ1blRyaWdnZXJzKCk7XG4gICAgdGhpcy5idXMuZW1pdCgnbW9kZUNoYW5nZWQnLCB0aGlzLm1vZGUpO1xuICAgIHRoaXMuYnVzLmVtaXQoJ3BsYXliYWNrQ2hhbmdlZCcsIHRydWUpO1xuICAgIHRoaXMuYnVzLmVtaXQoJ3N0YXRlQ2hhbmdlZCcpO1xuICB9XG5cbiAgcHVibGljIGFib3J0U2hvdygpOiB2b2lkIHtcbiAgICB0aGlzLm1vZGUgPSAnc2NydWInO1xuICAgIHRoaXMuaXNQbGF5aW5nID0gZmFsc2U7XG4gICAgdGhpcy5idXMuZW1pdCgnbW9kZUNoYW5nZWQnLCB0aGlzLm1vZGUpO1xuICAgIHRoaXMuYnVzLmVtaXQoJ3BsYXliYWNrQ2hhbmdlZCcsIGZhbHNlKTtcbiAgICB0aGlzLmJ1cy5lbWl0KCdzdGF0ZUNoYW5nZWQnKTtcbiAgfVxuXG4gIHB1YmxpYyByZXR1cm5Ub1R1bmluZygpOiB2b2lkIHtcbiAgICB0aGlzLm1vZGUgPSAnc2NydWInO1xuICAgIHRoaXMuaXNQbGF5aW5nID0gdHJ1ZTtcbiAgICB0aGlzLnJlc2V0UnVuVHJpZ2dlcnMoKTtcbiAgICB0aGlzLmJ1cy5lbWl0KCdtb2RlQ2hhbmdlZCcsIHRoaXMubW9kZSk7XG4gICAgdGhpcy5idXMuZW1pdCgncGxheWJhY2tDaGFuZ2VkJywgdHJ1ZSk7XG4gICAgdGhpcy5idXMuZW1pdCgnc3RhdGVDaGFuZ2VkJyk7XG4gIH1cblxuICBwcml2YXRlIHJlc2V0UnVuVHJpZ2dlcnMoKTogdm9pZCB7XG4gICAgdGhpcy50cmlnZ2VyZWRDcm9zc2luZ3MuY2xlYXIoKTtcbiAgICB0aGlzLnRyaWdnZXJlZENoZWNrcG9pbnRzLmNsZWFyKCk7XG4gICAgdGhpcy50cmlnZ2VyZWRDb2xsaXNpb25zLmNsZWFyKCk7XG4gICAgdGhpcy5sYXN0V2luZEFjdGl2ZSA9IGZhbHNlO1xuICB9XG5cbiAgcHJpdmF0ZSByZWJ1aWxkQ2hlY2twb2ludFNwcml0ZXMoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBzcCBvZiB0aGlzLmNoZWNrcG9pbnRTcHJpdGVzLnZhbHVlcygpKSB7XG4gICAgICBzcC5kZXN0cm95KCk7XG4gICAgfVxuICAgIHRoaXMuY2hlY2twb2ludFNwcml0ZXMuY2xlYXIoKTtcblxuICAgIGZvciAoY29uc3QgY3Agb2YgdGhpcy5sZXZlbC5jaGVja3BvaW50cykge1xuICAgICAgY29uc3Qgc3AgPSB0aGlzLmFkZC5pbWFnZSgwLCAwLCAnY2hlY2twb2ludF9yaW5nJykuc2V0RGVwdGgoNik7XG4gICAgICBpZiAoY3AudGFyZ2V0RHJvbmUgPT09ICdBJykge1xuICAgICAgICBzcC5zZXRUaW50KDB4NTVmN2ZmKTtcbiAgICAgIH0gZWxzZSBpZiAoY3AudGFyZ2V0RHJvbmUgPT09ICdCJykge1xuICAgICAgICBzcC5zZXRUaW50KDB4ZmY3N2NjKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHNwLnNldFRpbnQoMHhmZmQxNjYpO1xuICAgICAgfVxuICAgICAgdGhpcy5jaGVja3BvaW50U3ByaXRlcy5zZXQoY3AuaWQsIHNwKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlY29tcHV0ZUFuYWx5c2lzKCk6IHZvaWQge1xuICAgIHRoaXMuYW5hbHlzaXMgPSBhbmFseXplQ2hvcmVvZ3JhcGh5KHRoaXMubGV2ZWwsIHRoaXMucGFyYW1zQSwgdGhpcy5wYXJhbXNCKTtcbiAgICB0aGlzLnJlYnVpbGRNYXJrZXJMYWJlbHMoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVidWlsZE1hcmtlckxhYmVscygpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGxibCBvZiB0aGlzLm1hcmtlckxhYmVscykge1xuICAgICAgbGJsLmRlc3Ryb3koKTtcbiAgICB9XG4gICAgdGhpcy5tYXJrZXJMYWJlbHMgPSBbXTtcblxuICAgIGlmICghdGhpcy5hbmFseXNpcykgcmV0dXJuO1xuXG4gICAgLy8gQ3Jvc3NpbmcgZGVsdGEtdCBsYWJlbHNcbiAgICBmb3IgKGNvbnN0IGNyIG9mIHRoaXMuYW5hbHlzaXMuY3Jvc3NpbmdzKSB7XG4gICAgICBjb25zdCB0ZXh0U3RyID0gY3IuaXNDb2xsaXNpb25cbiAgICAgICAgPyBgISB0PSR7Y3IudEEudG9GaXhlZCgyKX1zYFxuICAgICAgICA6IGArJHtjci5kZWx0YVQudG9GaXhlZCgxKX1zYDtcbiAgICAgIGNvbnN0IGxibCA9IHRoaXMuYWRkXG4gICAgICAgIC50ZXh0KDAsIDAsIHRleHRTdHIsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiAnU3BhY2VNb25vLCBtb25vc3BhY2UnLFxuICAgICAgICAgIGZvbnRTaXplOiAnMTFweCcsXG4gICAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgICAgY29sb3I6IGNyLmlzQ29sbGlzaW9uID8gJyNmZjllYjAnIDogJyNmZmUyOGEnLFxuICAgICAgICAgIGJhY2tncm91bmRDb2xvcjogY3IuaXNDb2xsaXNpb25cbiAgICAgICAgICAgID8gJ3JnYmEoNzAsIDgsIDIyLCAwLjg1KSdcbiAgICAgICAgICAgIDogJ3JnYmEoNDIsIDMwLCA2LCAwLjgyKScsXG4gICAgICAgICAgcGFkZGluZzogeyB4OiA1LCB5OiAyIH0sXG4gICAgICAgIH0pXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAxKVxuICAgICAgICAuc2V0RGVwdGgoMTMpO1xuICAgICAgbGJsLnNldERhdGEoJ3dvcmxkWCcsIGNyLngpO1xuICAgICAgbGJsLnNldERhdGEoJ3dvcmxkWScsIGNyLnkpO1xuICAgICAgbGJsLnNldERhdGEoJ29mZnNldFknLCAtMTQpO1xuICAgICAgdGhpcy5tYXJrZXJMYWJlbHMucHVzaChsYmwpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGVMYXlvdXQod2lkdGg6IG51bWJlciwgaGVpZ2h0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuYmdJbWFnZSkgcmV0dXJuO1xuXG4gICAgLy8gQ292ZXIgYmFja2dyb3VuZFxuICAgIGNvbnN0IGJnU2NhbGUgPSBNYXRoLm1heCh3aWR0aCAvIHRoaXMuYmdJbWFnZS53aWR0aCwgaGVpZ2h0IC8gdGhpcy5iZ0ltYWdlLmhlaWdodCk7XG4gICAgdGhpcy5iZ0ltYWdlLnNldFBvc2l0aW9uKHdpZHRoICogMC41LCBoZWlnaHQgKiAwLjUpLnNldFNjYWxlKGJnU2NhbGUpO1xuXG4gICAgLy8gUmVzZXJ2ZSBzcGFjZSBmb3IgSFVEIHBhbmVscyBkdXJpbmcgZ2FtZXBsYXlcbiAgICBjb25zdCBpc05hcnJvdyA9IHdpZHRoIDw9IDY4MDtcbiAgICBjb25zdCBpc1Nob3J0ID0gaGVpZ2h0IDw9IDQ2MDtcbiAgICBjb25zdCB0b3BSZXNlcnZlID0gdGhpcy5zY3JlZW4gPT09ICd0aXRsZScgPyAyNCA6IGlzU2hvcnQgPyA0OCA6IDY2O1xuICAgIGNvbnN0IGJvdHRvbVJlc2VydmUgPSB0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJyA/IDI0IDogaXNTaG9ydCA/IDU2IDogNzQ7XG4gICAgY29uc3QgcmlnaHRSZXNlcnZlID1cbiAgICAgIHRoaXMuc2NyZWVuID09PSAndGl0bGUnID8gMCA6IGlzTmFycm93ID8gMCA6IHdpZHRoIDw9IDkwMCA/IDI4NiA6IDMzNjtcbiAgICBjb25zdCBsZWZ0UmVzZXJ2ZSA9IHRoaXMuc2NyZWVuID09PSAndGl0bGUnID8gMCA6IDE2O1xuXG4gICAgY29uc3QgYXZhaWxXID0gTWF0aC5tYXgoMTgwLCB3aWR0aCAtIGxlZnRSZXNlcnZlIC0gcmlnaHRSZXNlcnZlKTtcbiAgICBjb25zdCBhdmFpbEggPSBNYXRoLm1heCgxODAsIGhlaWdodCAtIHRvcFJlc2VydmUgLSBib3R0b21SZXNlcnZlKTtcblxuICAgIHRoaXMuc3RhZ2VDeCA9IGxlZnRSZXNlcnZlICsgYXZhaWxXICogMC41O1xuICAgIHRoaXMuc3RhZ2VDeSA9IHRvcFJlc2VydmUgKyBhdmFpbEggKiAwLjU7XG4gICAgLy8gR3JpZCBzcGFucyBbLTUsICs1XSBob3Jpem9udGFsbHkgYW5kIFstNC4yLCArNC4yXSB2ZXJ0aWNhbGx5XG4gICAgdGhpcy5ncmlkU2NhbGUgPSBNYXRoLm1pbihhdmFpbFcgLyAxMC42LCBhdmFpbEggLyA4LjgpO1xuXG4gICAgLy8gU2NhbGUgZHJvbmVzIGNsZWFubHkgdG8gZ3JpZCBzY2FsZVxuICAgIGNvbnN0IGRyb25lUHggPSBQaGFzZXIuTWF0aC5DbGFtcCh0aGlzLmdyaWRTY2FsZSAqIDAuNzgsIDI2LCA1NCk7XG4gICAgdGhpcy5kcm9uZUFTcHJpdGUuc2V0U2NhbGUoZHJvbmVQeCAvIDI1Nik7XG4gICAgdGhpcy5kcm9uZUJTcHJpdGUuc2V0U2NhbGUoZHJvbmVQeCAvIDI1Nik7XG4gICAgdGhpcy5kcm9uZUFHbG93LnNldFJhZGl1cyhkcm9uZVB4ICogMC42NSk7XG4gICAgdGhpcy5kcm9uZUJHbG93LnNldFJhZGl1cyhkcm9uZVB4ICogMC42NSk7XG5cbiAgICB0aGlzLndpbmRCYW5uZXJUZXh0LnNldFBvc2l0aW9uKHRoaXMuc3RhZ2VDeCwgdG9wUmVzZXJ2ZSArIDgpO1xuXG4gICAgLy8gUG9zaXRpb24gYXhpcyBsYWJlbHNcbiAgICBsZXQgaWR4ID0gMDtcbiAgICBmb3IgKGxldCBpID0gLTQ7IGkgPD0gNDsgaSsrKSB7XG4gICAgICBpZiAoaSA9PT0gMCkgY29udGludWU7XG4gICAgICBjb25zdCBseCA9IHRoaXMuYXhpc0xhYmVsc1tpZHgrK107XG4gICAgICBjb25zdCBseSA9IHRoaXMuYXhpc0xhYmVsc1tpZHgrK107XG4gICAgICBpZiAobHggJiYgbHkpIHtcbiAgICAgICAgY29uc3QgcHggPSB0aGlzLndvcmxkVG9TY3JlZW4oaSwgMCk7XG4gICAgICAgIGNvbnN0IHB5ID0gdGhpcy53b3JsZFRvU2NyZWVuKDAsIGkpO1xuICAgICAgICBseC5zZXRQb3NpdGlvbihweC54LCB0aGlzLnN0YWdlQ3kgKyA2KTtcbiAgICAgICAgbHkuc2V0UG9zaXRpb24odGhpcy5zdGFnZUN4IC0gNywgcHkueSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gUG9zaXRpb24gY2hlY2twb2ludCByaW5nc1xuICAgIGZvciAoY29uc3QgY3Agb2YgdGhpcy5sZXZlbC5jaGVja3BvaW50cykge1xuICAgICAgY29uc3Qgc3AgPSB0aGlzLmNoZWNrcG9pbnRTcHJpdGVzLmdldChjcC5pZCk7XG4gICAgICBpZiAoc3ApIHtcbiAgICAgICAgY29uc3QgcHQgPSB0aGlzLndvcmxkVG9TY3JlZW4oY3AueCwgY3AueSk7XG4gICAgICAgIHNwLnNldFBvc2l0aW9uKHB0LngsIHB0LnkpO1xuICAgICAgICBjb25zdCB0YXJnZXREaWFtZXRlciA9IGNwLnJhZGl1cyAqIDIgKiB0aGlzLmdyaWRTY2FsZTtcbiAgICAgICAgc3Auc2V0U2NhbGUodGFyZ2V0RGlhbWV0ZXIgLyAyMDgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMuZHJhd1N0YXRpY0dyaWQoKTtcbiAgfVxuXG4gIHB1YmxpYyB3b3JsZFRvU2NyZWVuKHd4OiBudW1iZXIsIHd5OiBudW1iZXIpOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0ge1xuICAgIHJldHVybiB7XG4gICAgICB4OiB0aGlzLnN0YWdlQ3ggKyB3eCAqIHRoaXMuZ3JpZFNjYWxlLFxuICAgICAgeTogdGhpcy5zdGFnZUN5IC0gd3kgKiB0aGlzLmdyaWRTY2FsZSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U3RhdGljR3JpZCgpOiB2b2lkIHtcbiAgICBjb25zdCBnID0gdGhpcy5ncmlkR2Z4O1xuICAgIGcuY2xlYXIoKTtcblxuICAgIGNvbnN0IGhhbGZXID0gR1JJRF9MSU1JVCAqIHRoaXMuZ3JpZFNjYWxlO1xuICAgIGNvbnN0IGhhbGZIID0gNC4yICogdGhpcy5ncmlkU2NhbGU7XG5cbiAgICAvLyBTdWJ0bGUgZGFyayBzdGFnZSBiYWNraW5nIHZpZ25ldHRlIGZvciBjcmlzcCBjb250cmFzdFxuICAgIGcuZmlsbFN0eWxlKDB4MDUwYTE4LCAwLjM2KTtcbiAgICBnLmZpbGxSb3VuZGVkUmVjdChcbiAgICAgIHRoaXMuc3RhZ2VDeCAtIGhhbGZXIC0gMTIsXG4gICAgICB0aGlzLnN0YWdlQ3kgLSBoYWxmSCAtIDEyLFxuICAgICAgaGFsZlcgKiAyICsgMjQsXG4gICAgICBoYWxmSCAqIDIgKyAyNCxcbiAgICAgIDE0LFxuICAgICk7XG4gICAgZy5saW5lU3R5bGUoMSwgMHgzYjZlYTUsIDAuMjUpO1xuICAgIGcuc3Ryb2tlUm91bmRlZFJlY3QoXG4gICAgICB0aGlzLnN0YWdlQ3ggLSBoYWxmVyAtIDEyLFxuICAgICAgdGhpcy5zdGFnZUN5IC0gaGFsZkggLSAxMixcbiAgICAgIGhhbGZXICogMiArIDI0LFxuICAgICAgaGFsZkggKiAyICsgMjQsXG4gICAgICAxNCxcbiAgICApO1xuXG4gICAgLy8gU3VidGxlIGNvbmNlbnRyaWMgcG9sYXIgY2lyY2xlc1xuICAgIGcubGluZVN0eWxlKDEsIDB4MmM0ZjdjLCAwLjE4KTtcbiAgICBmb3IgKGxldCByID0gMTsgciA8PSA0OyByKyspIHtcbiAgICAgIGcuc3Ryb2tlQ2lyY2xlKHRoaXMuc3RhZ2VDeCwgdGhpcy5zdGFnZUN5LCByICogdGhpcy5ncmlkU2NhbGUpO1xuICAgIH1cblxuICAgIC8vIE1pbm9yIGdyaWRsaW5lc1xuICAgIGcubGluZVN0eWxlKDEsIDB4Mjg0NzcwLCAwLjI0KTtcbiAgICBmb3IgKGxldCB4ID0gLTU7IHggPD0gNTsgeCsrKSB7XG4gICAgICBjb25zdCBzeCA9IHRoaXMuc3RhZ2VDeCArIHggKiB0aGlzLmdyaWRTY2FsZTtcbiAgICAgIGcubGluZUJldHdlZW4oc3gsIHRoaXMuc3RhZ2VDeSAtIGhhbGZILCBzeCwgdGhpcy5zdGFnZUN5ICsgaGFsZkgpO1xuICAgIH1cbiAgICBmb3IgKGxldCB5ID0gLTQ7IHkgPD0gNDsgeSsrKSB7XG4gICAgICBjb25zdCBzeSA9IHRoaXMuc3RhZ2VDeSAtIHkgKiB0aGlzLmdyaWRTY2FsZTtcbiAgICAgIGcubGluZUJldHdlZW4odGhpcy5zdGFnZUN4IC0gaGFsZlcsIHN5LCB0aGlzLnN0YWdlQ3ggKyBoYWxmVywgc3kpO1xuICAgIH1cblxuICAgIC8vIFByaW1hcnkgWCBhbmQgWSBheGVzXG4gICAgZy5saW5lU3R5bGUoMS41LCAweDVmOTVkNCwgMC41NSk7XG4gICAgZy5saW5lQmV0d2Vlbih0aGlzLnN0YWdlQ3ggLSBoYWxmVywgdGhpcy5zdGFnZUN5LCB0aGlzLnN0YWdlQ3ggKyBoYWxmVywgdGhpcy5zdGFnZUN5KTtcbiAgICBnLmxpbmVCZXR3ZWVuKHRoaXMuc3RhZ2VDeCwgdGhpcy5zdGFnZUN5IC0gaGFsZkgsIHRoaXMuc3RhZ2VDeCwgdGhpcy5zdGFnZUN5ICsgaGFsZkgpO1xuICB9XG5cbiAgcHVibGljIHN0ZXBTaW11bGF0aW9uKGR0U2VjOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKGR0U2VjLCAwLjA4KTtcbiAgICB0aGlzLnBvbGxHYW1lcGFkKGR0KTtcblxuICAgIGNvbnN0IHByZXZUID0gdGhpcy50O1xuICAgIGlmICh0aGlzLmlzUGxheWluZykge1xuICAgICAgY29uc3Qgc3BlZWQgPSB0aGlzLm1vZGUgPT09ICdzaG93JyA/IDEuMCA6IDAuODU7XG4gICAgICB0aGlzLnQgKz0gZHQgKiBzcGVlZDtcblxuICAgICAgaWYgKHRoaXMubW9kZSA9PT0gJ3Nob3cnKSB7XG4gICAgICAgIHRoaXMucHJvY2Vzc1Nob3dFdmVudHMocHJldlQsIHRoaXMudCk7XG4gICAgICAgIGlmICh0aGlzLnQgPj0gdGhpcy5sZXZlbC5kdXJhdGlvbiAmJiB0aGlzLm1vZGUgPT09ICdzaG93Jykge1xuICAgICAgICAgIHRoaXMudCA9IHRoaXMubGV2ZWwuZHVyYXRpb247XG4gICAgICAgICAgdGhpcy5maW5pc2hTaG93U3VjY2VzcygpO1xuICAgICAgICB9XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBpZiAodGhpcy50ID49IHRoaXMubGV2ZWwuZHVyYXRpb24pIHtcbiAgICAgICAgICB0aGlzLnQgLT0gdGhpcy5sZXZlbC5kdXJhdGlvbjtcbiAgICAgICAgICB0aGlzLnJlc2V0UnVuVHJpZ2dlcnMoKTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLnByb2Nlc3NQcmV2aWV3RWZmZWN0cyhwcmV2VCwgdGhpcy50KTtcbiAgICAgIH1cbiAgICAgIHRoaXMuYnVzLmVtaXQoJ3RpbWVVcGRhdGVkJywgdGhpcy50KTtcbiAgICB9XG5cbiAgICB0aGlzLnVwZGF0ZVBhcnRpY2xlcyhkdCk7XG4gICAgdGhpcy5yZW5kZXJEeW5hbWljRnJhbWUoKTtcbiAgfVxuXG4gIG92ZXJyaWRlIHVwZGF0ZShfdGltZTogbnVtYmVyLCBkZWx0YTogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5zdGVwU2ltdWxhdGlvbihkZWx0YSAvIDEwMDApO1xuICB9XG5cbiAgcHJpdmF0ZSBwb2xsR2FtZXBhZChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgcGFkcyA9IG5hdmlnYXRvci5nZXRHYW1lcGFkcz8uKCk7XG4gICAgaWYgKCFwYWRzKSByZXR1cm47XG4gICAgY29uc3QgcGFkID0gcGFkcy5maW5kKChwKSA9PiBwICYmIHAuY29ubmVjdGVkKTtcbiAgICBpZiAoIXBhZCkgcmV0dXJuO1xuXG4gICAgY29uc3QgYXhpc1ggPSBwYWQuYXhlc1swXSA/PyAwO1xuICAgIGlmIChNYXRoLmFicyhheGlzWCkgPiAwLjIyICYmIHRoaXMuc2NyZWVuID09PSAncGxheWluZycgJiYgdGhpcy5tb2RlICE9PSAnc2hvdycpIHtcbiAgICAgIHRoaXMuaXNQbGF5aW5nID0gZmFsc2U7XG4gICAgICBsZXQgbmV4dFQgPSB0aGlzLnQgKyBheGlzWCAqIGR0ICogMi40O1xuICAgICAgbmV4dFQgPSAoKG5leHRUICUgdGhpcy5sZXZlbC5kdXJhdGlvbikgKyB0aGlzLmxldmVsLmR1cmF0aW9uKSAlIHRoaXMubGV2ZWwuZHVyYXRpb247XG4gICAgICB0aGlzLnNldFRpbWUobmV4dFQsIHRydWUpO1xuICAgIH1cblxuICAgIGNvbnN0IGJ0bkEgPSBCb29sZWFuKHBhZC5idXR0b25zWzBdPy5wcmVzc2VkKTtcbiAgICBjb25zdCBidG5YID0gQm9vbGVhbihwYWQuYnV0dG9uc1syXT8ucHJlc3NlZCk7XG4gICAgaWYgKGJ0bkEgJiYgIXRoaXMucHJldkdhbWVwYWRCdXR0b25zWzBdKSB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgICAgdGhpcy5zdGFydEZyb21UaXRsZSgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy50b2dnbGVQbGF5UGF1c2UoKTtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGJ0blggJiYgIXRoaXMucHJldkdhbWVwYWRCdXR0b25zWzJdICYmIHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgIHRoaXMubGF1bmNoU2hvdygpO1xuICAgIH1cbiAgICB0aGlzLnByZXZHYW1lcGFkQnV0dG9uc1swXSA9IGJ0bkE7XG4gICAgdGhpcy5wcmV2R2FtZXBhZEJ1dHRvbnNbMl0gPSBidG5YO1xuICB9XG5cbiAgcHJpdmF0ZSBjaGVja1NjcnViRWZmZWN0cyhwcmV2VDogbnVtYmVyLCBjdXJyVDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmFuYWx5c2lzKSByZXR1cm47XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aGlzLmFuYWx5c2lzLmNvbGxpc2lvbnMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IGNvbCA9IHRoaXMuYW5hbHlzaXMuY29sbGlzaW9uc1tpXTtcbiAgICAgIGlmIChNYXRoLmFicyhjdXJyVCAtIGNvbC50KSA8IDAuMDggJiYgTWF0aC5hYnMocHJldlQgLSBjb2wudCkgPj0gMC4wOCkge1xuICAgICAgICBjb25zdCBwdCA9IHRoaXMud29ybGRUb1NjcmVlbihjb2wueCwgY29sLnkpO1xuICAgICAgICB0aGlzLnNwYXduQnVyc3QocHQueCwgcHQueSwgMHhmZjRkNmQsIDIyLCAxNzApO1xuICAgICAgICB0aGlzLnJpbmdzLnB1c2goeyB4OiBwdC54LCB5OiBwdC55LCByYWRpdXM6IDYsIG1heFJhZGl1czogNjgsIGxpZmU6IDAuNCwgbWF4TGlmZTogMC40LCBjb2xvcjogMHhmZjRkNmQgfSk7XG4gICAgICAgIHRoaXMuc291bmRNYW5hZ2VyPy5wbGF5U2Z4KCdjb2xsaXNpb24nLCB7IHZvbHVtZTogMC41NSB9KTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHByb2Nlc3NQcmV2aWV3RWZmZWN0cyhwcmV2VDogbnVtYmVyLCBjdXJyVDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmFuYWx5c2lzKSByZXR1cm47XG5cbiAgICAvLyBUcmlnZ2VyIGdvbGRlbiBzcGFya2xlcyB3aGVuIHNlY29uZCBkcm9uZSBwYXNzZXMgYSBzYWZlIGNyb3NzaW5nXG4gICAgZm9yIChjb25zdCBjciBvZiB0aGlzLmFuYWx5c2lzLmNyb3NzaW5ncykge1xuICAgICAgaWYgKGNyLmlzQ29sbGlzaW9uKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHRyaWdnZXJUID0gTWF0aC5tYXgoY3IudEEsIGNyLnRCKTtcbiAgICAgIGlmICghdGhpcy50cmlnZ2VyZWRDcm9zc2luZ3MuaGFzKGNyLmlkKSAmJiBwcmV2VCA8PSB0cmlnZ2VyVCAmJiBjdXJyVCA+PSB0cmlnZ2VyVCkge1xuICAgICAgICB0aGlzLnRyaWdnZXJlZENyb3NzaW5ncy5hZGQoY3IuaWQpO1xuICAgICAgICBjb25zdCBwdCA9IHRoaXMud29ybGRUb1NjcmVlbihjci54LCBjci55KTtcbiAgICAgICAgdGhpcy5zcGF3bkJ1cnN0KHB0LngsIHB0LnksIDB4ZmZkMTY2LCAyMCwgMTQ1KTtcbiAgICAgICAgdGhpcy5yaW5ncy5wdXNoKHsgeDogcHQueCwgeTogcHQueSwgcmFkaXVzOiA0LCBtYXhSYWRpdXM6IDQ2LCBsaWZlOiAwLjUsIG1heExpZmU6IDAuNSwgY29sb3I6IDB4ZmZkMTY2IH0pO1xuICAgICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgICAgIHRoaXMuc291bmRNYW5hZ2VyPy5wbGF5U2Z4KCdzcGFya2xlJywgeyB2b2x1bWU6IDAuNDUgfSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBUcmlnZ2VyIGNvbGxpc2lvbiBzcGFya3Mgb24gcHJldmlldyBwYXNzXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aGlzLmFuYWx5c2lzLmNvbGxpc2lvbnMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IGNvbCA9IHRoaXMuYW5hbHlzaXMuY29sbGlzaW9uc1tpXTtcbiAgICAgIGlmICghdGhpcy50cmlnZ2VyZWRDb2xsaXNpb25zLmhhcyhpKSAmJiBwcmV2VCA8PSBjb2wudCAmJiBjdXJyVCA+PSBjb2wudCkge1xuICAgICAgICB0aGlzLnRyaWdnZXJlZENvbGxpc2lvbnMuYWRkKGkpO1xuICAgICAgICBjb25zdCBwdCA9IHRoaXMud29ybGRUb1NjcmVlbihjb2wueCwgY29sLnkpO1xuICAgICAgICB0aGlzLnNwYXduQnVyc3QocHQueCwgcHQueSwgMHhmZjRkNmQsIDI2LCAxODApO1xuICAgICAgICB0aGlzLnJpbmdzLnB1c2goeyB4OiBwdC54LCB5OiBwdC55LCByYWRpdXM6IDYsIG1heFJhZGl1czogNzIsIGxpZmU6IDAuNDUsIG1heExpZmU6IDAuNDUsIGNvbG9yOiAweGZmNGQ2ZCB9KTtcbiAgICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgICAgICB0aGlzLnNvdW5kTWFuYWdlcj8ucGxheVNmeCgnY29sbGlzaW9uJywgeyB2b2x1bWU6IDAuNSB9KTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFdpbmQgc291bmQgY3VlXG4gICAgY29uc3Qgd2luZCA9IGV2YWx1YXRlV2luZChjdXJyVCwgdGhpcy5sZXZlbC53aW5kR3VzdHMpO1xuICAgIGlmICh3aW5kLmludGVuc2l0eSA+IDAuMTUgJiYgIXRoaXMubGFzdFdpbmRBY3RpdmUgJiYgdGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgdGhpcy5zb3VuZE1hbmFnZXI/LnBsYXlTZngoJ3dpbmQnLCB7IHZvbHVtZTogMC40NSB9KTtcbiAgICB9XG4gICAgdGhpcy5sYXN0V2luZEFjdGl2ZSA9IHdpbmQuaW50ZW5zaXR5ID4gMC4xNTtcbiAgfVxuXG4gIHByaXZhdGUgcHJvY2Vzc1Nob3dFdmVudHMocHJldlQ6IG51bWJlciwgY3VyclQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5hbmFseXNpcykgcmV0dXJuO1xuXG4gICAgLy8gMS4gQ2hlY2sgc3RyaWN0IHRpbWVzdGFtcCBjb2xsaXNpb24hXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aGlzLmFuYWx5c2lzLmNvbGxpc2lvbnMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IGNvbCA9IHRoaXMuYW5hbHlzaXMuY29sbGlzaW9uc1tpXTtcbiAgICAgIGlmIChwcmV2VCA8PSBjb2wudCAmJiBjdXJyVCA+PSBjb2wudCkge1xuICAgICAgICB0aGlzLnQgPSBjb2wudDtcbiAgICAgICAgY29uc3QgcHQgPSB0aGlzLndvcmxkVG9TY3JlZW4oY29sLngsIGNvbC55KTtcbiAgICAgICAgdGhpcy5zcGF3bkJ1cnN0KHB0LngsIHB0LnksIDB4ZmY0ZDZkLCA0NCwgMjQwKTtcbiAgICAgICAgdGhpcy5zcGF3bkJ1cnN0KHB0LngsIHB0LnksIDB4ZmZmZmZmLCAxOCwgMTgwKTtcbiAgICAgICAgdGhpcy5yaW5ncy5wdXNoKHsgeDogcHQueCwgeTogcHQueSwgcmFkaXVzOiA4LCBtYXhSYWRpdXM6IDExMCwgbGlmZTogMC42NSwgbWF4TGlmZTogMC42NSwgY29sb3I6IDB4ZmY0ZDZkIH0pO1xuICAgICAgICB0aGlzLmNhbWVyYXMubWFpbi5zaGFrZSgyNjAsIDAuMDEyKTtcbiAgICAgICAgdGhpcy5jYW1lcmFzLm1haW4uZmxhc2goMTgwLCAyNTUsIDY1LCA5NSwgZmFsc2UpO1xuICAgICAgICB0aGlzLnNvdW5kTWFuYWdlcj8ucGxheVNmeCgnY29sbGlzaW9uJywgeyB2b2x1bWU6IDAuODUgfSk7XG4gICAgICAgIG5hdmlnYXRvci52aWJyYXRlPy4oNDApO1xuXG4gICAgICAgIHRoaXMubW9kZSA9ICdyZXN1bHQnO1xuICAgICAgICB0aGlzLmlzUGxheWluZyA9IGZhbHNlO1xuICAgICAgICB0aGlzLmJ1cy5lbWl0KCdtb2RlQ2hhbmdlZCcsIHRoaXMubW9kZSk7XG4gICAgICAgIHRoaXMuYnVzLmVtaXQoJ3Nob3dGaW5pc2hlZCcsIHtcbiAgICAgICAgICB3b246IGZhbHNlLFxuICAgICAgICAgIHNjb3JlOiAwLFxuICAgICAgICAgIHN0YXJzOiAwLFxuICAgICAgICAgIHNhZmVDcm9zc2luZ3M6IHRoaXMuYW5hbHlzaXMuc2FmZUNyb3NzaW5nc0NvdW50LFxuICAgICAgICAgIG11bHRpcGxpZXI6IHRoaXMuYW5hbHlzaXMubXVsdGlwbGllcixcbiAgICAgICAgICBjb2xsaXNpb25UOiBjb2wudCxcbiAgICAgICAgICBjb2xsaXNpb25YOiBjb2wueCxcbiAgICAgICAgICBjb2xsaXNpb25ZOiBjb2wueSxcbiAgICAgICAgICByZWFzb246IGBEcm9uZXMgY29sbGlkZWQgYXQgdCA9ICR7Y29sLnQudG9GaXhlZCgyKX1zIG5lYXIgKCR7Y29sLngudG9GaXhlZCgxKX0sICR7Y29sLnkudG9GaXhlZCgxKX0pISBBZGp1c3QgcGhhc2Ugc2hpZnQgXHUwM0M2IG9yIGZyZXF1ZW5jeSBcdTAzQzkgc28gdGhleSBjcm9zcyBhdCBkaWZmZXJlbnQgdGltZXN0YW1wcy5gLFxuICAgICAgICB9IGFzIFNob3dSZXN1bHRQYXlsb2FkKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDIuIENoZWNrcG9pbnRzIGxvY2staW4gY2hpbWUgJiBzcGFya2xlXG4gICAgZm9yIChjb25zdCBjcCBvZiB0aGlzLmxldmVsLmNoZWNrcG9pbnRzKSB7XG4gICAgICBjb25zdCByZXMgPSB0aGlzLmFuYWx5c2lzLmNoZWNrcG9pbnRIaXRzW2NwLmlkXTtcbiAgICAgIGlmIChyZXM/LmhpdCAmJiByZXMuaGl0VCAhPT0gbnVsbCAmJiAhdGhpcy50cmlnZ2VyZWRDaGVja3BvaW50cy5oYXMoY3AuaWQpKSB7XG4gICAgICAgIGlmIChwcmV2VCA8PSByZXMuaGl0VCAmJiBjdXJyVCA+PSByZXMuaGl0VCkge1xuICAgICAgICAgIHRoaXMudHJpZ2dlcmVkQ2hlY2twb2ludHMuYWRkKGNwLmlkKTtcbiAgICAgICAgICBjb25zdCBwdCA9IHRoaXMud29ybGRUb1NjcmVlbihjcC54LCBjcC55KTtcbiAgICAgICAgICB0aGlzLnNwYXduQnVyc3QocHQueCwgcHQueSwgMHgwMGY1ZmYsIDIyLCAxNDApO1xuICAgICAgICAgIHRoaXMucmluZ3MucHVzaCh7IHg6IHB0LngsIHk6IHB0LnksIHJhZGl1czogOCwgbWF4UmFkaXVzOiA1OCwgbGlmZTogMC40NSwgbWF4TGlmZTogMC40NSwgY29sb3I6IDB4MDBmNWZmIH0pO1xuICAgICAgICAgIHRoaXMuc291bmRNYW5hZ2VyPy5wbGF5U2Z4KCdjaGVja3BvaW50JywgeyB2b2x1bWU6IDAuNyB9KTtcbiAgICAgICAgICBuYXZpZ2F0b3IudmlicmF0ZT8uKDEyKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDMuIFNhZmUgY3Jvc3NpbmcgZ29sZGVuIHNwYXJrbGUgYnVyc3RzIVxuICAgIGZvciAoY29uc3QgY3Igb2YgdGhpcy5hbmFseXNpcy5jcm9zc2luZ3MpIHtcbiAgICAgIGlmIChjci5pc0NvbGxpc2lvbikgY29udGludWU7XG4gICAgICBjb25zdCB0cmlnZ2VyVCA9IE1hdGgubWF4KGNyLnRBLCBjci50Qik7XG4gICAgICBpZiAoIXRoaXMudHJpZ2dlcmVkQ3Jvc3NpbmdzLmhhcyhjci5pZCkgJiYgcHJldlQgPD0gdHJpZ2dlclQgJiYgY3VyclQgPj0gdHJpZ2dlclQpIHtcbiAgICAgICAgdGhpcy50cmlnZ2VyZWRDcm9zc2luZ3MuYWRkKGNyLmlkKTtcbiAgICAgICAgY29uc3QgcHQgPSB0aGlzLndvcmxkVG9TY3JlZW4oY3IueCwgY3IueSk7XG4gICAgICAgIHRoaXMuc3Bhd25CdXJzdChwdC54LCBwdC55LCAweGZmZDE2NiwgMzQsIDE5MCk7XG4gICAgICAgIHRoaXMuc3Bhd25CdXJzdChwdC54LCBwdC55LCAweGZmZjNiMCwgMTQsIDEyMCk7XG4gICAgICAgIHRoaXMucmluZ3MucHVzaCh7IHg6IHB0LngsIHk6IHB0LnksIHJhZGl1czogNiwgbWF4UmFkaXVzOiA3MCwgbGlmZTogMC42LCBtYXhMaWZlOiAwLjYsIGNvbG9yOiAweGZmZDE2NiB9KTtcbiAgICAgICAgdGhpcy5zb3VuZE1hbmFnZXI/LnBsYXlTZngoJ3NwYXJrbGUnLCB7IHZvbHVtZTogMC43OCB9KTtcbiAgICAgICAgbmF2aWdhdG9yLnZpYnJhdGU/LigxNSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gNC4gV2luZCBndXN0IGN1ZVxuICAgIGNvbnN0IHdpbmQgPSBldmFsdWF0ZVdpbmQoY3VyclQsIHRoaXMubGV2ZWwud2luZEd1c3RzKTtcbiAgICBpZiAod2luZC5pbnRlbnNpdHkgPiAwLjE1ICYmICF0aGlzLmxhc3RXaW5kQWN0aXZlKSB7XG4gICAgICB0aGlzLnNvdW5kTWFuYWdlcj8ucGxheVNmeCgnd2luZCcsIHsgdm9sdW1lOiAwLjY1IH0pO1xuICAgIH1cbiAgICB0aGlzLmxhc3RXaW5kQWN0aXZlID0gd2luZC5pbnRlbnNpdHkgPiAwLjE1O1xuICB9XG5cbiAgcHJpdmF0ZSBmaW5pc2hTaG93U3VjY2VzcygpOiB2b2lkIHtcbiAgICB0aGlzLm1vZGUgPSAncmVzdWx0JztcbiAgICB0aGlzLmlzUGxheWluZyA9IGZhbHNlO1xuICAgIHRoaXMuYnVzLmVtaXQoJ21vZGVDaGFuZ2VkJywgdGhpcy5tb2RlKTtcblxuICAgIGNvbnN0IGEgPSB0aGlzLmFuYWx5c2lzO1xuICAgIGlmIChhLmNoZWNrcG9pbnRzSGl0Q291bnQgPCBhLmNoZWNrcG9pbnRzVG90YWwpIHtcbiAgICAgIHRoaXMuc291bmRNYW5hZ2VyPy5wbGF5U2Z4KCdjb2xsaXNpb24nLCB7IHZvbHVtZTogMC41IH0pO1xuICAgICAgdGhpcy5idXMuZW1pdCgnc2hvd0ZpbmlzaGVkJywge1xuICAgICAgICB3b246IGZhbHNlLFxuICAgICAgICBzY29yZTogMCxcbiAgICAgICAgc3RhcnM6IDAsXG4gICAgICAgIHNhZmVDcm9zc2luZ3M6IGEuc2FmZUNyb3NzaW5nc0NvdW50LFxuICAgICAgICBtdWx0aXBsaWVyOiBhLm11bHRpcGxpZXIsXG4gICAgICAgIHJlYXNvbjogYE5vIGNvbGxpc2lvbnMsIGJ1dCBvbmx5ICR7YS5jaGVja3BvaW50c0hpdENvdW50fS8ke2EuY2hlY2twb2ludHNUb3RhbH0gc2t5IGJlYWNvbnMgd2VyZSBsaXQhIFR1bmUgYW1wbGl0dWRlIG9yIG9mZnNldCB0byBzd2VlcCBldmVyeSBiZWFjb24uYCxcbiAgICAgIH0gYXMgU2hvd1Jlc3VsdFBheWxvYWQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmIChhLnNhZmVDcm9zc2luZ3NDb3VudCA8IHRoaXMubGV2ZWwubWluU2FmZUNyb3NzaW5ncykge1xuICAgICAgdGhpcy5zb3VuZE1hbmFnZXI/LnBsYXlTZngoJ2NvbGxpc2lvbicsIHsgdm9sdW1lOiAwLjUgfSk7XG4gICAgICB0aGlzLmJ1cy5lbWl0KCdzaG93RmluaXNoZWQnLCB7XG4gICAgICAgIHdvbjogZmFsc2UsXG4gICAgICAgIHNjb3JlOiAwLFxuICAgICAgICBzdGFyczogMCxcbiAgICAgICAgc2FmZUNyb3NzaW5nczogYS5zYWZlQ3Jvc3NpbmdzQ291bnQsXG4gICAgICAgIG11bHRpcGxpZXI6IGEubXVsdGlwbGllcixcbiAgICAgICAgcmVhc29uOiBgQWxsIGJlYWNvbnMgbGl0LCBidXQgdGhlIHNob3cgbmVlZHMgYXQgbGVhc3QgJHt0aGlzLmxldmVsLm1pblNhZmVDcm9zc2luZ3N9IHNhZmUgcGF0aCBjcm9zc2luZ3MgKHlvdSBoYWQgJHthLnNhZmVDcm9zc2luZ3NDb3VudH0pLmAsXG4gICAgICB9IGFzIFNob3dSZXN1bHRQYXlsb2FkKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBlYXJuZWQgPSBhLnByb2plY3RlZFNjb3JlO1xuICAgIHRoaXMuc2NvcmUgKz0gZWFybmVkO1xuICAgIGNvbnN0IHN0YXJzID0gZWFybmVkID49IHRoaXMubGV2ZWwucGFyU2NvcmUgKiAxLjE1ID8gMyA6IGVhcm5lZCA+PSB0aGlzLmxldmVsLnBhclNjb3JlICogMC44ID8gMiA6IDE7XG5cbiAgICB0aGlzLnNvdW5kTWFuYWdlcj8ucGxheVNmeCgndmljdG9yeScsIHsgdm9sdW1lOiAwLjg1IH0pO1xuICAgIHRoaXMuc3Bhd25CdXJzdCh0aGlzLnN0YWdlQ3gsIHRoaXMuc3RhZ2VDeSwgMHhmZmQxNjYsIDQ4LCAyNjApO1xuICAgIHRoaXMuc3Bhd25CdXJzdCh0aGlzLnN0YWdlQ3gsIHRoaXMuc3RhZ2VDeSwgMHgwMGY1ZmYsIDI2LCAyMTApO1xuICAgIHRoaXMuc3Bhd25CdXJzdCh0aGlzLnN0YWdlQ3gsIHRoaXMuc3RhZ2VDeSwgMHhmZjQ1YjUsIDI2LCAyMTApO1xuXG4gICAgdGhpcy5idXMuZW1pdCgnc2hvd0ZpbmlzaGVkJywge1xuICAgICAgd29uOiB0cnVlLFxuICAgICAgc2NvcmU6IGVhcm5lZCxcbiAgICAgIHN0YXJzLFxuICAgICAgc2FmZUNyb3NzaW5nczogYS5zYWZlQ3Jvc3NpbmdzQ291bnQsXG4gICAgICBtdWx0aXBsaWVyOiBhLm11bHRpcGxpZXIsXG4gICAgfSBhcyBTaG93UmVzdWx0UGF5bG9hZCk7XG4gICAgdGhpcy5idXMuZW1pdCgnc3RhdGVDaGFuZ2VkJyk7XG4gIH1cblxuICBwcml2YXRlIHNwYXduQnVyc3QoeDogbnVtYmVyLCB5OiBudW1iZXIsIGNvbG9yOiBudW1iZXIsIGNvdW50OiBudW1iZXIsIG1heFNwZWVkOiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IChNYXRoLlBJICogMiAqIGkpIC8gY291bnQgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjQ7XG4gICAgICBjb25zdCBzcGQgPSBtYXhTcGVlZCAqICgwLjI4ICsgTWF0aC5yYW5kb20oKSAqIDAuNzIpO1xuICAgICAgY29uc3QgbWF4TGlmZSA9IDAuNDUgKyBNYXRoLnJhbmRvbSgpICogMC40NTtcbiAgICAgIHRoaXMuc3BhcmtzLnB1c2goe1xuICAgICAgICB4LFxuICAgICAgICB5LFxuICAgICAgICB2eDogTWF0aC5jb3MoYW5nKSAqIHNwZCxcbiAgICAgICAgdnk6IE1hdGguc2luKGFuZykgKiBzcGQsXG4gICAgICAgIGxpZmU6IG1heExpZmUsXG4gICAgICAgIG1heExpZmUsXG4gICAgICAgIHNpemU6IDIuMiArIE1hdGgucmFuZG9tKCkgKiAzLjAsXG4gICAgICAgIGNvbG9yLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVQYXJ0aWNsZXMoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSB0aGlzLnNwYXJrcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcCA9IHRoaXMuc3BhcmtzW2ldO1xuICAgICAgcC5saWZlIC09IGR0O1xuICAgICAgaWYgKHAubGlmZSA8PSAwKSB7XG4gICAgICAgIHRoaXMuc3BhcmtzLnNwbGljZShpLCAxKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBwLnggKz0gcC52eCAqIGR0O1xuICAgICAgcC55ICs9IHAudnkgKiBkdDtcbiAgICAgIHAudnggKj0gMC45NDtcbiAgICAgIHAudnkgKj0gMC45NDtcbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gdGhpcy5yaW5ncy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgciA9IHRoaXMucmluZ3NbaV07XG4gICAgICByLmxpZmUgLT0gZHQ7XG4gICAgICBpZiAoci5saWZlIDw9IDApIHtcbiAgICAgICAgdGhpcy5yaW5ncy5zcGxpY2UoaSwgMSk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgY29uc3QgcHJvZyA9IDEgLSByLmxpZmUgLyByLm1heExpZmU7XG4gICAgICByLnJhZGl1cyA9IHIubWF4UmFkaXVzICogcHJvZztcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckR5bmFtaWNGcmFtZSgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuYW5hbHlzaXMpIHJldHVybjtcblxuICAgIGNvbnN0IHRnID0gdGhpcy50cmFpbEdmeDtcbiAgICBjb25zdCBvZyA9IHRoaXMub3ZlcmxheUdmeDtcbiAgICBjb25zdCB3ZyA9IHRoaXMud2luZEdmeDtcbiAgICBjb25zdCBwZyA9IHRoaXMucGFydGljbGVHZng7XG4gICAgdGcuY2xlYXIoKTtcbiAgICBvZy5jbGVhcigpO1xuICAgIHdnLmNsZWFyKCk7XG4gICAgcGcuY2xlYXIoKTtcblxuICAgIC8vIDEuIFdpbmQgZ3VzdCB2aXN1YWwgcmliYm9uc1xuICAgIGNvbnN0IHdpbmQgPSBldmFsdWF0ZVdpbmQodGhpcy50LCB0aGlzLmxldmVsLndpbmRHdXN0cyk7XG4gICAgaWYgKHdpbmQuaW50ZW5zaXR5ID4gMC4wNCkge1xuICAgICAgY29uc3QgaGFsZlcgPSBHUklEX0xJTUlUICogdGhpcy5ncmlkU2NhbGU7XG4gICAgICBjb25zdCBoYWxmSCA9IDQuMiAqIHRoaXMuZ3JpZFNjYWxlO1xuICAgICAgY29uc3Qgd0FuZyA9IE1hdGguYXRhbjIoLXdpbmQuZHksIHdpbmQuZHgpO1xuICAgICAgY29uc3QgY29zQSA9IE1hdGguY29zKHdBbmcpO1xuICAgICAgY29uc3Qgc2luQSA9IE1hdGguc2luKHdBbmcpO1xuICAgICAgd2cubGluZVN0eWxlKDIsIDB4NWNlMWU2LCAwLjM1ICogd2luZC5pbnRlbnNpdHkpO1xuICAgICAgY29uc3QgcGhhc2UgPSAodGhpcy50aW1lLm5vdyAqIDAuMjUpICUgOTA7XG4gICAgICBmb3IgKGxldCByb3cgPSAtMzsgcm93IDw9IDM7IHJvdysrKSB7XG4gICAgICAgIGNvbnN0IGJ4ID0gdGhpcy5zdGFnZUN4ICsgKChwaGFzZSAtIDQ1KSAqIGNvc0EpIC0gcm93ICogNDggKiBzaW5BO1xuICAgICAgICBjb25zdCBieSA9IHRoaXMuc3RhZ2VDeSArICgocGhhc2UgLSA0NSkgKiBzaW5BKSArIHJvdyAqIDQ4ICogY29zQTtcbiAgICAgICAgY29uc3QgbGVuID0gNTQgKyA0MCAqIHdpbmQuaW50ZW5zaXR5O1xuICAgICAgICBjb25zdCB4MSA9IFBoYXNlci5NYXRoLkNsYW1wKGJ4IC0gY29zQSAqIGxlbiAqIDAuNSwgdGhpcy5zdGFnZUN4IC0gaGFsZlcsIHRoaXMuc3RhZ2VDeCArIGhhbGZXKTtcbiAgICAgICAgY29uc3QgeTEgPSBQaGFzZXIuTWF0aC5DbGFtcChieSAtIHNpbkEgKiBsZW4gKiAwLjUsIHRoaXMuc3RhZ2VDeSAtIGhhbGZILCB0aGlzLnN0YWdlQ3kgKyBoYWxmSCk7XG4gICAgICAgIGNvbnN0IHgyID0gUGhhc2VyLk1hdGguQ2xhbXAoYnggKyBjb3NBICogbGVuICogMC41LCB0aGlzLnN0YWdlQ3ggLSBoYWxmVywgdGhpcy5zdGFnZUN4ICsgaGFsZlcpO1xuICAgICAgICBjb25zdCB5MiA9IFBoYXNlci5NYXRoLkNsYW1wKGJ5ICsgc2luQSAqIGxlbiAqIDAuNSwgdGhpcy5zdGFnZUN5IC0gaGFsZkgsIHRoaXMuc3RhZ2VDeSArIGhhbGZIKTtcbiAgICAgICAgd2cubGluZUJldHdlZW4oeDEsIHkxLCB4MiwgeTIpO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgICAgdGhpcy53aW5kQmFubmVyVGV4dFxuICAgICAgICAgIC5zZXRUZXh0KGBcdTIyNDggJHt3aW5kLmFjdGl2ZUxhYmVsID8/ICdXSU5EIEdVU1QnfSAoJHt3aW5kLmR4ID49IDAgPyAnKycgOiAnJ30ke3dpbmQuZHgudG9GaXhlZCgxKX0sICR7d2luZC5keSA+PSAwID8gJysnIDogJyd9JHt3aW5kLmR5LnRvRml4ZWQoMSl9KWApXG4gICAgICAgICAgLnNldFZpc2libGUodHJ1ZSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLndpbmRCYW5uZXJUZXh0LnNldFZpc2libGUoZmFsc2UpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLndpbmRCYW5uZXJUZXh0LnNldFZpc2libGUoZmFsc2UpO1xuICAgIH1cblxuICAgIC8vIDIuIEZ1bGwgcHJldmlldyBjdXJ2ZXMgKG91dGVyIGdsb3cgKyBjcmlzcCBpbm5lciBwYXRoKVxuICAgIHRoaXMuZHJhd0N1cnZlKHRnLCB0aGlzLmFuYWx5c2lzLnNhbXBsZXNBLCAweDAwZjVmZiwgNiwgMC4xNCk7XG4gICAgdGhpcy5kcmF3Q3VydmUodGcsIHRoaXMuYW5hbHlzaXMuc2FtcGxlc0EsIDB4MDBmNWZmLCAyLCAwLjQyKTtcbiAgICB0aGlzLmRyYXdDdXJ2ZSh0ZywgdGhpcy5hbmFseXNpcy5zYW1wbGVzQiwgMHhmZjQ1YjUsIDYsIDAuMTQpO1xuICAgIHRoaXMuZHJhd0N1cnZlKHRnLCB0aGlzLmFuYWx5c2lzLnNhbXBsZXNCLCAweGZmNzBjOCwgMiwgMC40NCk7XG5cbiAgICAvLyAzLiBBY3RpdmUgbGl0IHRyYWlsIHVwIHRvIGxpdmUgdGltZXN0YW1wIHRcbiAgICB0aGlzLmRyYXdBY3RpdmVUcmFpbCh0ZywgdGhpcy5hbmFseXNpcy5zYW1wbGVzQSwgdGhpcy50LCAweDAwZjVmZiwgNywgMC4yNSk7XG4gICAgdGhpcy5kcmF3QWN0aXZlVHJhaWwodGcsIHRoaXMuYW5hbHlzaXMuc2FtcGxlc0EsIHRoaXMudCwgMHg5Y2ZjZmYsIDIuNSwgMC45Mik7XG4gICAgdGhpcy5kcmF3QWN0aXZlVHJhaWwodGcsIHRoaXMuYW5hbHlzaXMuc2FtcGxlc0IsIHRoaXMudCwgMHhmZjQ1YjUsIDcsIDAuMjgpO1xuICAgIHRoaXMuZHJhd0FjdGl2ZVRyYWlsKHRnLCB0aGlzLmFuYWx5c2lzLnNhbXBsZXNCLCB0aGlzLnQsIDB4ZmZiM2UyLCAyLjUsIDAuOTQpO1xuXG4gICAgLy8gNC4gVGltZXN0YW1wIHRpY2sgZG90cyBhbG9uZyBib3RoIGN1cnZlcyBldmVyeSAxLjBzXG4gICAgZm9yIChsZXQgc2VjID0gMDsgc2VjIDw9IE1hdGguZmxvb3IodGhpcy5sZXZlbC5kdXJhdGlvbik7IHNlYysrKSB7XG4gICAgICBjb25zdCBwQSA9IGV2YWx1YXRlRHJvbmUodGhpcy5wYXJhbXNBLCBzZWMsIHRoaXMubGV2ZWwud2luZEd1c3RzKTtcbiAgICAgIGNvbnN0IHBCID0gZXZhbHVhdGVEcm9uZSh0aGlzLnBhcmFtc0IsIHNlYywgdGhpcy5sZXZlbC53aW5kR3VzdHMpO1xuICAgICAgY29uc3Qgc0EgPSB0aGlzLndvcmxkVG9TY3JlZW4ocEEueCwgcEEueSk7XG4gICAgICBjb25zdCBzQiA9IHRoaXMud29ybGRUb1NjcmVlbihwQi54LCBwQi55KTtcbiAgICAgIG9nLmZpbGxTdHlsZSgweDAwZjVmZiwgMC43Mik7XG4gICAgICBvZy5maWxsQ2lyY2xlKHNBLngsIHNBLnksIDMuMik7XG4gICAgICBvZy5maWxsU3R5bGUoMHhmZjY2YzQsIDAuNzIpO1xuICAgICAgb2cuZmlsbENpcmNsZShzQi54LCBzQi55LCAzLjIpO1xuICAgIH1cblxuICAgIC8vIDUuIENyb3NzaW5nICYgY29sbGlzaW9uIG1hcmtlcnNcbiAgICBjb25zdCBwdWxzZSA9IDAuNSArIDAuNSAqIE1hdGguc2luKHRoaXMudGltZS5ub3cgKiAwLjAwNik7XG4gICAgZm9yIChjb25zdCBjciBvZiB0aGlzLmFuYWx5c2lzLmNyb3NzaW5ncykge1xuICAgICAgY29uc3QgcHQgPSB0aGlzLndvcmxkVG9TY3JlZW4oY3IueCwgY3IueSk7XG4gICAgICBpZiAoY3IuaXNDb2xsaXNpb24pIHtcbiAgICAgICAgb2cubGluZVN0eWxlKDIuMiwgMHhmZjRkNmQsIDAuNzUgKyAwLjI1ICogcHVsc2UpO1xuICAgICAgICBvZy5zdHJva2VDaXJjbGUocHQueCwgcHQueSwgMTEgKyBwdWxzZSAqIDQpO1xuICAgICAgICBvZy5saW5lQmV0d2VlbihwdC54IC0gNiwgcHQueSAtIDYsIHB0LnggKyA2LCBwdC55ICsgNik7XG4gICAgICAgIG9nLmxpbmVCZXR3ZWVuKHB0LnggKyA2LCBwdC55IC0gNiwgcHQueCAtIDYsIHB0LnkgKyA2KTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIEdvbGRlbiBkaWFtb25kIGZvciBzYWZlIGNyb3NzaW5nXG4gICAgICAgIGNvbnN0IHIgPSA3ICsgcHVsc2UgKiAyO1xuICAgICAgICBvZy5saW5lU3R5bGUoMiwgMHhmZmQxNjYsIDAuODUpO1xuICAgICAgICBvZy5maWxsU3R5bGUoMHhmZmQxNjYsIDAuMjUpO1xuICAgICAgICBvZy5iZWdpblBhdGgoKTtcbiAgICAgICAgb2cubW92ZVRvKHB0LngsIHB0LnkgLSByKTtcbiAgICAgICAgb2cubGluZVRvKHB0LnggKyByLCBwdC55KTtcbiAgICAgICAgb2cubGluZVRvKHB0LngsIHB0LnkgKyByKTtcbiAgICAgICAgb2cubGluZVRvKHB0LnggLSByLCBwdC55KTtcbiAgICAgICAgb2cuY2xvc2VQYXRoKCk7XG4gICAgICAgIG9nLmZpbGxQYXRoKCk7XG4gICAgICAgIG9nLnN0cm9rZVBhdGgoKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgY3Jvc3NpbmcgYmFkZ2UgbGFiZWwgc2NyZWVuIHBvc2l0aW9uc1xuICAgIGZvciAoY29uc3QgbGJsIG9mIHRoaXMubWFya2VyTGFiZWxzKSB7XG4gICAgICBjb25zdCB3eCA9IGxibC5nZXREYXRhKCd3b3JsZFgnKSBhcyBudW1iZXI7XG4gICAgICBjb25zdCB3eSA9IGxibC5nZXREYXRhKCd3b3JsZFknKSBhcyBudW1iZXI7XG4gICAgICBjb25zdCBvZmZZID0gKGxibC5nZXREYXRhKCdvZmZzZXRZJykgYXMgbnVtYmVyKSA/PyAtMTQ7XG4gICAgICBjb25zdCBwdCA9IHRoaXMud29ybGRUb1NjcmVlbih3eCwgd3kpO1xuICAgICAgbGJsLnNldFBvc2l0aW9uKHB0LngsIHB0LnkgKyBvZmZZKTtcbiAgICAgIGxibC5zZXRWaXNpYmxlKHRoaXMuc2NyZWVuID09PSAncGxheWluZycpO1xuICAgIH1cblxuICAgIC8vIDYuIEFuaW1hdGUgY2hlY2twb2ludCByaW5nc1xuICAgIGZvciAoY29uc3QgY3Agb2YgdGhpcy5sZXZlbC5jaGVja3BvaW50cykge1xuICAgICAgY29uc3Qgc3AgPSB0aGlzLmNoZWNrcG9pbnRTcHJpdGVzLmdldChjcC5pZCk7XG4gICAgICBpZiAoIXNwKSBjb250aW51ZTtcbiAgICAgIHNwLnJvdGF0aW9uICs9IDAuMDA4O1xuICAgICAgY29uc3QgaGl0SW5mbyA9IHRoaXMuYW5hbHlzaXMuY2hlY2twb2ludEhpdHNbY3AuaWRdO1xuICAgICAgY29uc3QgaXNMaXQgPVxuICAgICAgICB0aGlzLm1vZGUgPT09ICdzaG93J1xuICAgICAgICAgID8gdGhpcy50cmlnZ2VyZWRDaGVja3BvaW50cy5oYXMoY3AuaWQpXG4gICAgICAgICAgOiBCb29sZWFuKGhpdEluZm8/LmhpdCk7XG4gICAgICBzcC5zZXRBbHBoYShpc0xpdCA/IDEuMCA6IDAuNDUpO1xuICAgICAgaWYgKGlzTGl0KSB7XG4gICAgICAgIGNvbnN0IHB0ID0gdGhpcy53b3JsZFRvU2NyZWVuKGNwLngsIGNwLnkpO1xuICAgICAgICBvZy5saW5lU3R5bGUoMiwgMHhmZmQxNjYsIDAuNTUpO1xuICAgICAgICBvZy5zdHJva2VDaXJjbGUocHQueCwgcHQueSwgY3AucmFkaXVzICogdGhpcy5ncmlkU2NhbGUgKiAwLjkyKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyA3LiBQb3NpdGlvbiBkcm9uZXMgYXQgbGl2ZSB0aW1lc3RhbXAgdFxuICAgIGNvbnN0IHBvc0EgPSBldmFsdWF0ZURyb25lKHRoaXMucGFyYW1zQSwgdGhpcy50LCB0aGlzLmxldmVsLndpbmRHdXN0cyk7XG4gICAgY29uc3QgcG9zQiA9IGV2YWx1YXRlRHJvbmUodGhpcy5wYXJhbXNCLCB0aGlzLnQsIHRoaXMubGV2ZWwud2luZEd1c3RzKTtcbiAgICBjb25zdCB2ZWxBID0gZXZhbHVhdGVWZWxvY2l0eSh0aGlzLnBhcmFtc0EsIHRoaXMudCwgdGhpcy5sZXZlbC53aW5kR3VzdHMpO1xuICAgIGNvbnN0IHZlbEIgPSBldmFsdWF0ZVZlbG9jaXR5KHRoaXMucGFyYW1zQiwgdGhpcy50LCB0aGlzLmxldmVsLndpbmRHdXN0cyk7XG5cbiAgICBjb25zdCBzQSA9IHRoaXMud29ybGRUb1NjcmVlbihwb3NBLngsIHBvc0EueSk7XG4gICAgY29uc3Qgc0IgPSB0aGlzLndvcmxkVG9TY3JlZW4ocG9zQi54LCBwb3NCLnkpO1xuXG4gICAgdGhpcy5kcm9uZUFTcHJpdGUuc2V0UG9zaXRpb24oc0EueCwgc0EueSk7XG4gICAgdGhpcy5kcm9uZUJTcHJpdGUuc2V0UG9zaXRpb24oc0IueCwgc0IueSk7XG4gICAgdGhpcy5kcm9uZUFHbG93LnNldFBvc2l0aW9uKHNBLngsIHNBLnkpO1xuICAgIHRoaXMuZHJvbmVCR2xvdy5zZXRQb3NpdGlvbihzQi54LCBzQi55KTtcblxuICAgIGlmIChNYXRoLmh5cG90KHZlbEEudngsIHZlbEEudnkpID4gMC4wNSkge1xuICAgICAgdGhpcy5kcm9uZUFTcHJpdGUuc2V0Um90YXRpb24oTWF0aC5hdGFuMigtdmVsQS52eSwgdmVsQS52eCkgKyBNYXRoLlBJIC8gMik7XG4gICAgfVxuICAgIGlmIChNYXRoLmh5cG90KHZlbEIudngsIHZlbEIudnkpID4gMC4wNSkge1xuICAgICAgdGhpcy5kcm9uZUJTcHJpdGUuc2V0Um90YXRpb24oTWF0aC5hdGFuMigtdmVsQi52eSwgdmVsQi52eCkgKyBNYXRoLlBJIC8gMik7XG4gICAgfVxuXG4gICAgLy8gUHJveGltaXR5IHdhcm5pbmcgcmluZyB3aGVuIGRyb25lcyBnZXQgY2xvc2VcbiAgICBjb25zdCBkaXN0ID0gTWF0aC5oeXBvdChwb3NBLnggLSBwb3NCLngsIHBvc0EueSAtIHBvc0IueSk7XG4gICAgaWYgKGRpc3QgPCB0aGlzLmxldmVsLmNvbGxpc2lvblJhZGl1cyAqIDIuMikge1xuICAgICAgY29uc3QgZGFuZ2VyID0gZGlzdCA8IHRoaXMubGV2ZWwuY29sbGlzaW9uUmFkaXVzO1xuICAgICAgb2cubGluZVN0eWxlKGRhbmdlciA/IDMgOiAxLjUsIGRhbmdlciA/IDB4ZmY0ZDZkIDogMHhmZmQxNjYsIGRhbmdlciA/IDAuOTUgOiAwLjU1KTtcbiAgICAgIG9nLmxpbmVCZXR3ZWVuKHNBLngsIHNBLnksIHNCLngsIHNCLnkpO1xuICAgICAgaWYgKGRhbmdlcikge1xuICAgICAgICBvZy5zdHJva2VDaXJjbGUoKHNBLnggKyBzQi54KSAqIDAuNSwgKHNBLnkgKyBzQi55KSAqIDAuNSwgdGhpcy5sZXZlbC5jb2xsaXNpb25SYWRpdXMgKiB0aGlzLmdyaWRTY2FsZSAqIDAuNjUpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDguIFJlbmRlciBzcGFya2xlIHBhcnRpY2xlcyAmIHNob2Nrd2F2ZSByaW5nc1xuICAgIGZvciAoY29uc3QgciBvZiB0aGlzLnJpbmdzKSB7XG4gICAgICBjb25zdCBhbHBoYSA9IE1hdGgubWF4KDAsIHIubGlmZSAvIHIubWF4TGlmZSk7XG4gICAgICBwZy5saW5lU3R5bGUoMi41LCByLmNvbG9yLCBhbHBoYSAqIDAuODUpO1xuICAgICAgcGcuc3Ryb2tlQ2lyY2xlKHIueCwgci55LCByLnJhZGl1cyk7XG4gICAgfVxuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnNwYXJrcykge1xuICAgICAgY29uc3QgYWxwaGEgPSBNYXRoLm1heCgwLCBwLmxpZmUgLyBwLm1heExpZmUpO1xuICAgICAgcGcuZmlsbFN0eWxlKHAuY29sb3IsIGFscGhhKTtcbiAgICAgIHBnLmZpbGxDaXJjbGUocC54LCBwLnksIHAuc2l6ZSAqICgwLjQgKyAwLjYgKiBhbHBoYSkpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0N1cnZlKFxuICAgIGc6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcyxcbiAgICBzYW1wbGVzOiBBcnJheTx7IHQ6IG51bWJlcjsgeDogbnVtYmVyOyB5OiBudW1iZXIgfT4sXG4gICAgY29sb3I6IG51bWJlcixcbiAgICB3aWR0aDogbnVtYmVyLFxuICAgIGFscGhhOiBudW1iZXIsXG4gICk6IHZvaWQge1xuICAgIGlmIChzYW1wbGVzLmxlbmd0aCA8IDIpIHJldHVybjtcbiAgICBnLmxpbmVTdHlsZSh3aWR0aCwgY29sb3IsIGFscGhhKTtcbiAgICBnLmJlZ2luUGF0aCgpO1xuICAgIGNvbnN0IGZpcnN0ID0gdGhpcy53b3JsZFRvU2NyZWVuKHNhbXBsZXNbMF0ueCwgc2FtcGxlc1swXS55KTtcbiAgICBnLm1vdmVUbyhmaXJzdC54LCBmaXJzdC55KTtcbiAgICBmb3IgKGxldCBpID0gMTsgaSA8IHNhbXBsZXMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IHB0ID0gdGhpcy53b3JsZFRvU2NyZWVuKHNhbXBsZXNbaV0ueCwgc2FtcGxlc1tpXS55KTtcbiAgICAgIGcubGluZVRvKHB0LngsIHB0LnkpO1xuICAgIH1cbiAgICBnLnN0cm9rZVBhdGgoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0FjdGl2ZVRyYWlsKFxuICAgIGc6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcyxcbiAgICBzYW1wbGVzOiBBcnJheTx7IHQ6IG51bWJlcjsgeDogbnVtYmVyOyB5OiBudW1iZXIgfT4sXG4gICAgY3VycmVudFQ6IG51bWJlcixcbiAgICBjb2xvcjogbnVtYmVyLFxuICAgIHdpZHRoOiBudW1iZXIsXG4gICAgYWxwaGE6IG51bWJlcixcbiAgKTogdm9pZCB7XG4gICAgaWYgKHNhbXBsZXMubGVuZ3RoIDwgMiB8fCBjdXJyZW50VCA8PSAwLjAxKSByZXR1cm47XG4gICAgZy5saW5lU3R5bGUod2lkdGgsIGNvbG9yLCBhbHBoYSk7XG4gICAgZy5iZWdpblBhdGgoKTtcbiAgICBsZXQgc3RhcnRlZCA9IGZhbHNlO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc2FtcGxlcy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgcyA9IHNhbXBsZXNbaV07XG4gICAgICBpZiAocy50ID4gY3VycmVudFQpIGJyZWFrO1xuICAgICAgY29uc3QgcHQgPSB0aGlzLndvcmxkVG9TY3JlZW4ocy54LCBzLnkpO1xuICAgICAgaWYgKCFzdGFydGVkKSB7XG4gICAgICAgIGcubW92ZVRvKHB0LngsIHB0LnkpO1xuICAgICAgICBzdGFydGVkID0gdHJ1ZTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGcubGluZVRvKHB0LngsIHB0LnkpO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoc3RhcnRlZCkge1xuICAgICAgZy5zdHJva2VQYXRoKCk7XG4gICAgfVxuICB9XG59XG4iLCAiaW1wb3J0IEV2ZW50RW1pdHRlciBmcm9tICcuL2luZGV4LmpzJ1xuXG5leHBvcnQgeyBFdmVudEVtaXR0ZXIgfVxuZXhwb3J0IGRlZmF1bHQgRXZlbnRFbWl0dGVyXG4iLCAiaW1wb3J0IHtcbiAgQ2hlY2twb2ludFJlc3VsdCxcbiAgQ29sbGlzaW9uRXZlbnQsXG4gIENyb3NzaW5nUG9pbnQsXG4gIExldmVsQ29uZmlnLFxuICBQYXJhbWV0cmljUGFyYW1zLFxuICBTYW1wbGVQb2ludCxcbiAgU2ltdWxhdGlvbkFuYWx5c2lzLFxuICBXaW5kR3VzdCxcbn0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgUEkgPSBNYXRoLlBJO1xuZXhwb3J0IGNvbnN0IFRXT19QSSA9IE1hdGguUEkgKiAyO1xuZXhwb3J0IGNvbnN0IEdSSURfTElNSVQgPSA1LjA7XG5cbmV4cG9ydCBmdW5jdGlvbiBldmFsdWF0ZVdpbmQoXG4gIHQ6IG51bWJlcixcbiAgd2luZEd1c3RzOiBXaW5kR3VzdFtdLFxuKTogeyBkeDogbnVtYmVyOyBkeTogbnVtYmVyOyBpbnRlbnNpdHk6IG51bWJlcjsgYWN0aXZlTGFiZWw6IHN0cmluZyB8IG51bGwgfSB7XG4gIGxldCBkeCA9IDA7XG4gIGxldCBkeSA9IDA7XG4gIGxldCBpbnRlbnNpdHkgPSAwO1xuICBsZXQgYWN0aXZlTGFiZWw6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXG4gIGZvciAoY29uc3QgZ3VzdCBvZiB3aW5kR3VzdHMpIHtcbiAgICBpZiAodCA+PSBndXN0LnN0YXJ0VCAmJiB0IDw9IGd1c3QuZW5kVCAmJiBndXN0LmVuZFQgPiBndXN0LnN0YXJ0VCkge1xuICAgICAgY29uc3QgdSA9ICh0IC0gZ3VzdC5zdGFydFQpIC8gKGd1c3QuZW5kVCAtIGd1c3Quc3RhcnRUKTtcbiAgICAgIGNvbnN0IHMgPSBNYXRoLnNpbihNYXRoLlBJICogdSk7XG4gICAgICBjb25zdCBidW1wID0gcyAqIHM7XG4gICAgICBkeCArPSBndXN0LmR4ICogYnVtcDtcbiAgICAgIGR5ICs9IGd1c3QuZHkgKiBidW1wO1xuICAgICAgaWYgKGJ1bXAgPiBpbnRlbnNpdHkpIHtcbiAgICAgICAgaW50ZW5zaXR5ID0gYnVtcDtcbiAgICAgICAgYWN0aXZlTGFiZWwgPSBndXN0LmxhYmVsO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJldHVybiB7IGR4LCBkeSwgaW50ZW5zaXR5LCBhY3RpdmVMYWJlbCB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZXZhbHVhdGVEcm9uZShcbiAgcGFyYW1zOiBQYXJhbWV0cmljUGFyYW1zLFxuICB0OiBudW1iZXIsXG4gIHdpbmRHdXN0czogV2luZEd1c3RbXSxcbik6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB7XG4gIGNvbnN0IHdpbmQgPSBldmFsdWF0ZVdpbmQodCwgd2luZEd1c3RzKTtcbiAgY29uc3QgeCA9IHBhcmFtcy5jeCArIHBhcmFtcy5heCAqIE1hdGguY29zKHBhcmFtcy53eCAqIHQgKyBwYXJhbXMucGhpeCkgKyB3aW5kLmR4O1xuICBjb25zdCB5ID0gcGFyYW1zLmN5ICsgcGFyYW1zLmF5ICogTWF0aC5zaW4ocGFyYW1zLnd5ICogdCArIHBhcmFtcy5waGl5KSArIHdpbmQuZHk7XG4gIHJldHVybiB7IHgsIHkgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGV2YWx1YXRlVmVsb2NpdHkoXG4gIHBhcmFtczogUGFyYW1ldHJpY1BhcmFtcyxcbiAgdDogbnVtYmVyLFxuICB3aW5kR3VzdHM6IFdpbmRHdXN0W10sXG4pOiB7IHZ4OiBudW1iZXI7IHZ5OiBudW1iZXIgfSB7XG4gIGNvbnN0IGR0ID0gMC4wMDU7XG4gIGNvbnN0IHAwID0gZXZhbHVhdGVEcm9uZShwYXJhbXMsIE1hdGgubWF4KDAsIHQgLSBkdCksIHdpbmRHdXN0cyk7XG4gIGNvbnN0IHAxID0gZXZhbHVhdGVEcm9uZShwYXJhbXMsIHQgKyBkdCwgd2luZEd1c3RzKTtcbiAgY29uc3Qgc3BhbiA9IHQgKyBkdCAtIE1hdGgubWF4KDAsIHQgLSBkdCk7XG4gIHJldHVybiB7XG4gICAgdng6IChwMS54IC0gcDAueCkgLyBzcGFuLFxuICAgIHZ5OiAocDEueSAtIHAwLnkpIC8gc3BhbixcbiAgfTtcbn1cblxuZnVuY3Rpb24gc2VnbWVudEludGVyc2VjdGlvbihcbiAgeDE6IG51bWJlcixcbiAgeTE6IG51bWJlcixcbiAgeDI6IG51bWJlcixcbiAgeTI6IG51bWJlcixcbiAgeDM6IG51bWJlcixcbiAgeTM6IG51bWJlcixcbiAgeDQ6IG51bWJlcixcbiAgeTQ6IG51bWJlcixcbik6IHsgdTogbnVtYmVyOyB2OiBudW1iZXI7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsIHtcbiAgY29uc3QgZGVub20gPSAoeDEgLSB4MikgKiAoeTMgLSB5NCkgLSAoeTEgLSB5MikgKiAoeDMgLSB4NCk7XG4gIGlmIChNYXRoLmFicyhkZW5vbSkgPCAxZS04KSByZXR1cm4gbnVsbDtcbiAgY29uc3QgdSA9ICgoeDEgLSB4MykgKiAoeTMgLSB5NCkgLSAoeTEgLSB5MykgKiAoeDMgLSB4NCkpIC8gZGVub207XG4gIGNvbnN0IHYgPSAtKCh4MSAtIHgyKSAqICh5MSAtIHkzKSAtICh5MSAtIHkyKSAqICh4MSAtIHgzKSkgLyBkZW5vbTtcbiAgaWYgKHUgPj0gMCAmJiB1IDw9IDEgJiYgdiA+PSAwICYmIHYgPD0gMSkge1xuICAgIHJldHVybiB7XG4gICAgICB1LFxuICAgICAgdixcbiAgICAgIHg6IHgxICsgdSAqICh4MiAtIHgxKSxcbiAgICAgIHk6IHkxICsgdSAqICh5MiAtIHkxKSxcbiAgICB9O1xuICB9XG4gIHJldHVybiBudWxsO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gYW5hbHl6ZUNob3Jlb2dyYXBoeShcbiAgbGV2ZWw6IExldmVsQ29uZmlnLFxuICBwYXJhbXNBOiBQYXJhbWV0cmljUGFyYW1zLFxuICBwYXJhbXNCOiBQYXJhbWV0cmljUGFyYW1zLFxuKTogU2ltdWxhdGlvbkFuYWx5c2lzIHtcbiAgY29uc3QgTiA9IDI2MDtcbiAgY29uc3QgVCA9IGxldmVsLmR1cmF0aW9uO1xuICBjb25zdCBzYW1wbGVzQTogU2FtcGxlUG9pbnRbXSA9IG5ldyBBcnJheShOICsgMSk7XG4gIGNvbnN0IHNhbXBsZXNCOiBTYW1wbGVQb2ludFtdID0gbmV3IEFycmF5KE4gKyAxKTtcblxuICBmb3IgKGxldCBpID0gMDsgaSA8PSBOOyBpKyspIHtcbiAgICBjb25zdCB0ID0gKGkgLyBOKSAqIFQ7XG4gICAgY29uc3QgcEEgPSBldmFsdWF0ZURyb25lKHBhcmFtc0EsIHQsIGxldmVsLndpbmRHdXN0cyk7XG4gICAgY29uc3QgcEIgPSBldmFsdWF0ZURyb25lKHBhcmFtc0IsIHQsIGxldmVsLndpbmRHdXN0cyk7XG4gICAgc2FtcGxlc0FbaV0gPSB7IHQsIHg6IHBBLngsIHk6IHBBLnkgfTtcbiAgICBzYW1wbGVzQltpXSA9IHsgdCwgeDogcEIueCwgeTogcEIueSB9O1xuICB9XG5cbiAgLy8gMS4gRGV0ZWN0IHNhbWUtdGltZXN0YW1wIGNvbGxpc2lvbnNcbiAgY29uc3QgY29sbGlzaW9uczogQ29sbGlzaW9uRXZlbnRbXSA9IFtdO1xuICBjb25zdCBjb2xSID0gbGV2ZWwuY29sbGlzaW9uUmFkaXVzO1xuICBsZXQgaW5Db2xsaXNpb24gPSBmYWxzZTtcbiAgbGV0IGJlc3RDb2w6IENvbGxpc2lvbkV2ZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgZm9yIChsZXQgaSA9IDA7IGkgPD0gTjsgaSsrKSB7XG4gICAgY29uc3QgYSA9IHNhbXBsZXNBW2ldO1xuICAgIGNvbnN0IGIgPSBzYW1wbGVzQltpXTtcbiAgICBjb25zdCBkaXN0ID0gTWF0aC5oeXBvdChhLnggLSBiLngsIGEueSAtIGIueSk7XG4gICAgaWYgKGRpc3QgPCBjb2xSKSB7XG4gICAgICBpZiAoIWluQ29sbGlzaW9uIHx8ICFiZXN0Q29sIHx8IGRpc3QgPCBiZXN0Q29sLmRpc3QpIHtcbiAgICAgICAgYmVzdENvbCA9IHtcbiAgICAgICAgICB0OiBhLnQsXG4gICAgICAgICAgeDogKGEueCArIGIueCkgKiAwLjUsXG4gICAgICAgICAgeTogKGEueSArIGIueSkgKiAwLjUsXG4gICAgICAgICAgZGlzdCxcbiAgICAgICAgfTtcbiAgICAgIH1cbiAgICAgIGluQ29sbGlzaW9uID0gdHJ1ZTtcbiAgICB9IGVsc2UgaWYgKGluQ29sbGlzaW9uICYmIGJlc3RDb2wpIHtcbiAgICAgIGNvbGxpc2lvbnMucHVzaChiZXN0Q29sKTtcbiAgICAgIGJlc3RDb2wgPSBudWxsO1xuICAgICAgaW5Db2xsaXNpb24gPSBmYWxzZTtcbiAgICB9XG4gIH1cbiAgaWYgKGluQ29sbGlzaW9uICYmIGJlc3RDb2wpIHtcbiAgICBjb2xsaXNpb25zLnB1c2goYmVzdENvbCk7XG4gIH1cblxuICAvLyBNZXJnZSB3cmFwLWFyb3VuZCBjb2xsaXNpb24gaWYgYm90aCB0PTAgYW5kIHQ9VCBhcmUgdGhlIHNhbWUgY29sbGlzaW9uXG4gIGlmIChjb2xsaXNpb25zLmxlbmd0aCA+IDEpIHtcbiAgICBjb25zdCBmaXJzdCA9IGNvbGxpc2lvbnNbMF07XG4gICAgY29uc3QgbGFzdCA9IGNvbGxpc2lvbnNbY29sbGlzaW9ucy5sZW5ndGggLSAxXTtcbiAgICBpZiAoZmlyc3QudCA8IDAuMTUgJiYgVCAtIGxhc3QudCA8IDAuMTUgJiYgTWF0aC5oeXBvdChmaXJzdC54IC0gbGFzdC54LCBmaXJzdC55IC0gbGFzdC55KSA8IGNvbFIpIHtcbiAgICAgIGNvbGxpc2lvbnMucG9wKCk7XG4gICAgfVxuICB9XG5cbiAgLy8gMi4gRGV0ZWN0IGdlb21ldHJpYyBwYXRoIGNyb3NzaW5ncyAod2hlcmUgRHJvbmUgQSdzIGN1cnZlIGludGVyc2VjdHMgRHJvbmUgQidzIGN1cnZlKVxuICBjb25zdCByYXdDcm9zc2luZ3M6IENyb3NzaW5nUG9pbnRbXSA9IFtdO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IE47IGkrKykge1xuICAgIGNvbnN0IGExID0gc2FtcGxlc0FbaV07XG4gICAgY29uc3QgYTIgPSBzYW1wbGVzQVtpICsgMV07XG4gICAgY29uc3QgbWluQXggPSBNYXRoLm1pbihhMS54LCBhMi54KTtcbiAgICBjb25zdCBtYXhBeCA9IE1hdGgubWF4KGExLngsIGEyLngpO1xuICAgIGNvbnN0IG1pbkF5ID0gTWF0aC5taW4oYTEueSwgYTIueSk7XG4gICAgY29uc3QgbWF4QXkgPSBNYXRoLm1heChhMS55LCBhMi55KTtcblxuICAgIGZvciAobGV0IGogPSAwOyBqIDwgTjsgaisrKSB7XG4gICAgICBjb25zdCBiMSA9IHNhbXBsZXNCW2pdO1xuICAgICAgY29uc3QgYjIgPSBzYW1wbGVzQltqICsgMV07XG4gICAgICBpZiAoXG4gICAgICAgIE1hdGgubWF4KGIxLngsIGIyLngpIDwgbWluQXggfHxcbiAgICAgICAgTWF0aC5taW4oYjEueCwgYjIueCkgPiBtYXhBeCB8fFxuICAgICAgICBNYXRoLm1heChiMS55LCBiMi55KSA8IG1pbkF5IHx8XG4gICAgICAgIE1hdGgubWluKGIxLnksIGIyLnkpID4gbWF4QXlcbiAgICAgICkge1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgY29uc3QgaGl0ID0gc2VnbWVudEludGVyc2VjdGlvbihhMS54LCBhMS55LCBhMi54LCBhMi55LCBiMS54LCBiMS55LCBiMi54LCBiMi55KTtcbiAgICAgIGlmIChoaXQpIHtcbiAgICAgICAgY29uc3QgdEEgPSBhMS50ICsgaGl0LnUgKiAoYTIudCAtIGExLnQpO1xuICAgICAgICBjb25zdCB0QiA9IGIxLnQgKyBoaXQudiAqIChiMi50IC0gYjEudCk7XG4gICAgICAgIGNvbnN0IGRlbHRhVCA9IE1hdGguYWJzKHRBIC0gdEIpO1xuICAgICAgICAvLyBDaGVjayBpZiBhY3R1YWwgZHJvbmVzIGNvbGxpZGUgbmVhciBlaXRoZXIgdGltZXN0YW1wXG4gICAgICAgIGNvbnN0IG5lYXJDb2wgPSBjb2xsaXNpb25zLnNvbWUoXG4gICAgICAgICAgKGMpID0+IE1hdGguaHlwb3QoYy54IC0gaGl0LngsIGMueSAtIGhpdC55KSA8IGNvbFIgKiAxLjE1LFxuICAgICAgICApO1xuICAgICAgICBjb25zdCBpc0NvbGxpc2lvbiA9IG5lYXJDb2wgfHwgZGVsdGFUIDwgMC4zO1xuXG4gICAgICAgIC8vIERlZHVwbGljYXRlIHNwYXRpYWxseSBjbG9zZSBjcm9zc2luZ3Mgd2l0aCBzaW1pbGFyIHRpbWVzdGFtcHNcbiAgICAgICAgY29uc3QgZHVwbGljYXRlID0gcmF3Q3Jvc3NpbmdzLmZpbmQoXG4gICAgICAgICAgKHJjKSA9PlxuICAgICAgICAgICAgTWF0aC5oeXBvdChyYy54IC0gaGl0LngsIHJjLnkgLSBoaXQueSkgPCAwLjQyICYmXG4gICAgICAgICAgICBNYXRoLmFicyhyYy50QSAtIHRBKSA8IDAuNDUgJiZcbiAgICAgICAgICAgIE1hdGguYWJzKHJjLnRCIC0gdEIpIDwgMC40NSxcbiAgICAgICAgKTtcbiAgICAgICAgaWYgKCFkdXBsaWNhdGUpIHtcbiAgICAgICAgICByYXdDcm9zc2luZ3MucHVzaCh7XG4gICAgICAgICAgICBpZDogYGNyb3NzXyR7cmF3Q3Jvc3NpbmdzLmxlbmd0aH1gLFxuICAgICAgICAgICAgeDogaGl0LngsXG4gICAgICAgICAgICB5OiBoaXQueSxcbiAgICAgICAgICAgIHRBLFxuICAgICAgICAgICAgdEIsXG4gICAgICAgICAgICBkZWx0YVQsXG4gICAgICAgICAgICBpc0NvbGxpc2lvbixcbiAgICAgICAgICB9KTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIC8vIENhcCBzcGF0aWFsIGR1cGxpY2F0ZXMgZXZlbiBpZiBsb29wIHJldmlzaXRzIHNhbWUgY3Jvc3NpbmdcbiAgY29uc3QgY3Jvc3NpbmdzOiBDcm9zc2luZ1BvaW50W10gPSBbXTtcbiAgZm9yIChjb25zdCByYyBvZiByYXdDcm9zc2luZ3MpIHtcbiAgICBjb25zdCBleGlzdGluZyA9IGNyb3NzaW5ncy5maW5kKChjKSA9PiBNYXRoLmh5cG90KGMueCAtIHJjLngsIGMueSAtIHJjLnkpIDwgMC40NSk7XG4gICAgaWYgKCFleGlzdGluZykge1xuICAgICAgY3Jvc3NpbmdzLnB1c2gocmMpO1xuICAgIH0gZWxzZSBpZiAocmMuaXNDb2xsaXNpb24gJiYgIWV4aXN0aW5nLmlzQ29sbGlzaW9uKSB7XG4gICAgICBleGlzdGluZy5pc0NvbGxpc2lvbiA9IHRydWU7XG4gICAgICBleGlzdGluZy5kZWx0YVQgPSBNYXRoLm1pbihleGlzdGluZy5kZWx0YVQsIHJjLmRlbHRhVCk7XG4gICAgfVxuICB9XG5cbiAgLy8gMy4gRXZhbHVhdGUgY2hlY2twb2ludHNcbiAgY29uc3QgY2hlY2twb2ludEhpdHM6IFJlY29yZDxzdHJpbmcsIENoZWNrcG9pbnRSZXN1bHQ+ID0ge307XG4gIGxldCBjaGVja3BvaW50c0hpdENvdW50ID0gMDtcblxuICBmb3IgKGNvbnN0IGNwIG9mIGxldmVsLmNoZWNrcG9pbnRzKSB7XG4gICAgbGV0IGhpdCA9IGZhbHNlO1xuICAgIGxldCBoaXRUOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgICBsZXQgaGl0Qnk6ICdBJyB8ICdCJyB8IG51bGwgPSBudWxsO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPD0gTjsgaSsrKSB7XG4gICAgICBjb25zdCBhID0gc2FtcGxlc0FbaV07XG4gICAgICBjb25zdCBiID0gc2FtcGxlc0JbaV07XG4gICAgICBpZiAoKGNwLnRhcmdldERyb25lID09PSAnQScgfHwgY3AudGFyZ2V0RHJvbmUgPT09ICdBTlknKSAmJiBNYXRoLmh5cG90KGEueCAtIGNwLngsIGEueSAtIGNwLnkpIDw9IGNwLnJhZGl1cykge1xuICAgICAgICBoaXQgPSB0cnVlO1xuICAgICAgICBoaXRUID0gYS50O1xuICAgICAgICBoaXRCeSA9ICdBJztcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgICBpZiAoKGNwLnRhcmdldERyb25lID09PSAnQicgfHwgY3AudGFyZ2V0RHJvbmUgPT09ICdBTlknKSAmJiBNYXRoLmh5cG90KGIueCAtIGNwLngsIGIueSAtIGNwLnkpIDw9IGNwLnJhZGl1cykge1xuICAgICAgICBoaXQgPSB0cnVlO1xuICAgICAgICBoaXRUID0gYi50O1xuICAgICAgICBoaXRCeSA9ICdCJztcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgfVxuXG4gICAgY2hlY2twb2ludEhpdHNbY3AuaWRdID0geyBoaXQsIGhpdFQsIGhpdEJ5IH07XG4gICAgaWYgKGhpdCkgY2hlY2twb2ludHNIaXRDb3VudCsrO1xuICB9XG5cbiAgLy8gNC4gU2NvcmUgJiBzZXBhcmF0aW9uIG11bHRpcGxpZXIgY2FsY3VsYXRpb25cbiAgY29uc3Qgc2FmZUNyb3NzaW5ncyA9IGNyb3NzaW5ncy5maWx0ZXIoKGMpID0+ICFjLmlzQ29sbGlzaW9uKTtcbiAgY29uc3Qgc2FmZUNyb3NzaW5nc0NvdW50ID0gc2FmZUNyb3NzaW5ncy5sZW5ndGg7XG4gIGNvbnN0IHRvdGFsU2VwYXJhdGlvblNlYyA9IHNhZmVDcm9zc2luZ3MucmVkdWNlKChhY2MsIGMpID0+IGFjYyArIE1hdGgubWluKGMuZGVsdGFULCAzLjApLCAwKTtcbiAgLy8gQm9udXMgc2NvcmUgbXVsdGlwbGllciBmb3IgZXZlcnkgY2xlYW4gc2Vjb25kIG9mIHNlcGFyYXRpb25cbiAgY29uc3QgbXVsdGlwbGllciA9IE1hdGgucm91bmQoKDEgKyB0b3RhbFNlcGFyYXRpb25TZWMgKiAwLjI1KSAqIDEwMCkgLyAxMDA7XG4gIGNvbnN0IGJhc2VQb2ludHMgPSBjaGVja3BvaW50c0hpdENvdW50ICogMjUwICsgc2FmZUNyb3NzaW5nc0NvdW50ICogMTgwO1xuICBjb25zdCBwcm9qZWN0ZWRTY29yZSA9IGNvbGxpc2lvbnMubGVuZ3RoID09PSAwID8gTWF0aC5yb3VuZChiYXNlUG9pbnRzICogbXVsdGlwbGllcikgOiAwO1xuXG4gIGNvbnN0IGlzUmVhZHlUb1Bhc3MgPVxuICAgIGNvbGxpc2lvbnMubGVuZ3RoID09PSAwICYmXG4gICAgY2hlY2twb2ludHNIaXRDb3VudCA9PT0gbGV2ZWwuY2hlY2twb2ludHMubGVuZ3RoICYmXG4gICAgc2FmZUNyb3NzaW5nc0NvdW50ID49IGxldmVsLm1pblNhZmVDcm9zc2luZ3M7XG5cbiAgcmV0dXJuIHtcbiAgICBzYW1wbGVzQSxcbiAgICBzYW1wbGVzQixcbiAgICBjcm9zc2luZ3MsXG4gICAgY29sbGlzaW9ucyxcbiAgICBjaGVja3BvaW50SGl0cyxcbiAgICBjaGVja3BvaW50c0hpdENvdW50LFxuICAgIGNoZWNrcG9pbnRzVG90YWw6IGxldmVsLmNoZWNrcG9pbnRzLmxlbmd0aCxcbiAgICBzYWZlQ3Jvc3NpbmdzQ291bnQsXG4gICAgdG90YWxTZXBhcmF0aW9uU2VjLFxuICAgIG11bHRpcGxpZXIsXG4gICAgcHJvamVjdGVkU2NvcmUsXG4gICAgaXNSZWFkeVRvUGFzcyxcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdFBpKHJhZDogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3QgcmF0aW8gPSBNYXRoLnJvdW5kKChyYWQgLyBNYXRoLlBJKSAqIDQpIC8gNDtcbiAgaWYgKE1hdGguYWJzKHJhdGlvKSA8IDAuMDEpIHJldHVybiAnMCc7XG4gIGlmIChNYXRoLmFicyhyYXRpbyAtIDEpIDwgMC4wMSkgcmV0dXJuICdcdTAzQzAnO1xuICBpZiAoTWF0aC5hYnMocmF0aW8gKyAxKSA8IDAuMDEpIHJldHVybiAnLVx1MDNDMCc7XG4gIGlmIChNYXRoLmFicyhyYXRpbyAtIDIpIDwgMC4wMSkgcmV0dXJuICcyXHUwM0MwJztcbiAgaWYgKE1hdGguYWJzKHJhdGlvICsgMikgPCAwLjAxKSByZXR1cm4gJy0yXHUwM0MwJztcbiAgcmV0dXJuIGAke3JhdGlvLnRvRml4ZWQoMikucmVwbGFjZSgvXFwuPzArJC8sICcnKX1cdTAzQzBgO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybWF0RXF1YXRpb24oXG4gIGF4aXM6ICd4JyB8ICd5JyxcbiAgcGFyYW1zOiBQYXJhbWV0cmljUGFyYW1zLFxuICBoYXNXaW5kOiBib29sZWFuLFxuKTogc3RyaW5nIHtcbiAgY29uc3QgYW1wID0gYXhpcyA9PT0gJ3gnID8gcGFyYW1zLmF4IDogcGFyYW1zLmF5O1xuICBjb25zdCBmcmVxID0gYXhpcyA9PT0gJ3gnID8gcGFyYW1zLnd4IDogcGFyYW1zLnd5O1xuICBjb25zdCBwaGkgPSBheGlzID09PSAneCcgPyBwYXJhbXMucGhpeCA6IHBhcmFtcy5waGl5O1xuICBjb25zdCBvZmZzZXQgPSBheGlzID09PSAneCcgPyBwYXJhbXMuY3ggOiBwYXJhbXMuY3k7XG4gIGNvbnN0IGZuID0gYXhpcyA9PT0gJ3gnID8gJ2NvcycgOiAnc2luJztcblxuICBjb25zdCBhbXBTdHIgPSBhbXAudG9GaXhlZCgxKS5yZXBsYWNlKC9cXC4wJC8sICcnKTtcbiAgY29uc3QgZnJlcVN0ciA9IGZyZXEgPT09IDEgPyAndCcgOiBgJHtmcmVxfXRgO1xuICBjb25zdCBwaGlSYXRpbyA9IE1hdGgucm91bmQoKHBoaSAvIE1hdGguUEkpICogNCkgLyA0O1xuICBsZXQgcGhhc2VTdHIgPSAnJztcbiAgaWYgKE1hdGguYWJzKHBoaVJhdGlvKSA+PSAwLjAxKSB7XG4gICAgY29uc3Qgc2lnbiA9IHBoaVJhdGlvID4gMCA/ICcgKyAnIDogJyAtICc7XG4gICAgY29uc3QgYWJzU3RyID0gZm9ybWF0UGkoTWF0aC5hYnMocGhpKSk7XG4gICAgcGhhc2VTdHIgPSBgJHtzaWdufSR7YWJzU3RyfWA7XG4gIH1cblxuICBsZXQgb2ZmU3RyID0gJyc7XG4gIGlmIChNYXRoLmFicyhvZmZzZXQpID49IDAuMDUpIHtcbiAgICBjb25zdCBzaWduID0gb2Zmc2V0ID4gMCA/ICcgKyAnIDogJyAtICc7XG4gICAgb2ZmU3RyID0gYCR7c2lnbn0ke01hdGguYWJzKG9mZnNldCkudG9GaXhlZCgxKS5yZXBsYWNlKC9cXC4wJC8sICcnKX1gO1xuICB9XG5cbiAgY29uc3Qgd2luZFN0ciA9IGhhc1dpbmQgPyBgICsgd18ke2F4aXN9KHQpYCA6ICcnO1xuICByZXR1cm4gYCR7YXhpc30odCkgPSAke2FtcFN0cn0gJHtmbn0oJHtmcmVxU3RyfSR7cGhhc2VTdHJ9KSR7b2ZmU3RyfSR7d2luZFN0cn1gO1xufVxuIiwgImltcG9ydCB7IExldmVsQ29uZmlnIH0gZnJvbSAnLi4vdHlwZXMnO1xuaW1wb3J0IHsgUEksIFRXT19QSSB9IGZyb20gJy4uL21hdGgvcGFyYW1ldHJpYyc7XG5cbmV4cG9ydCBjb25zdCBMRVZFTFM6IExldmVsQ29uZmlnW10gPSBbXG4gIHtcbiAgICBpZDogMSxcbiAgICBuYW1lOiAnVHdpbiBBcmNzJyxcbiAgICBzdWJ0aXRsZTogJ1BoYXNlIFNoaWZ0IFN5bmMnLFxuICAgIGhpbnQ6ICdCb3RoIGRyb25lcyBjdXJyZW50bHkgY29sbGlkZSBhdCB0ID0gMHMgYW5kIHQgPSAzLjE0cyEgU2hpZnQgRHJvbmUgQiBwaGFzZSBcdTAzQzZ4ICh0cnkgXHUwM0MwKSBzbyBpdCB0cmFjZXMgdGhlIGVsbGlwc2Ugb3V0IG9mIHBoYXNlIGFuZCB0dXJucyBjcm9zc2luZ3MgZ29sZGVuLicsXG4gICAgZHVyYXRpb246IFRXT19QSSxcbiAgICBjb2xsaXNpb25SYWRpdXM6IDAuNTYsXG4gICAgZHJvbmVBOiB7XG4gICAgICBheDogMy41LFxuICAgICAgd3g6IDEsXG4gICAgICBwaGl4OiAwLFxuICAgICAgY3g6IDAsXG4gICAgICBheTogMi41LFxuICAgICAgd3k6IDIsXG4gICAgICBwaGl5OiAwLFxuICAgICAgY3k6IDAsXG4gICAgfSxcbiAgICBkcm9uZUJJbml0aWFsOiB7XG4gICAgICBheDogMy41LFxuICAgICAgd3g6IDEsXG4gICAgICBwaGl4OiAwLFxuICAgICAgY3g6IDAsXG4gICAgICBheTogMi41LFxuICAgICAgd3k6IDEsXG4gICAgICBwaGl5OiAwLFxuICAgICAgY3k6IDAsXG4gICAgfSxcbiAgICBlZGl0YWJsZUE6IFtdLFxuICAgIGVkaXRhYmxlQjogWydwaGl4JywgJ3BoaXknLCAnYXgnLCAnYXknXSxcbiAgICBjaGVja3BvaW50czogW1xuICAgICAgeyBpZDogJ2NwMScsIHg6IDAsIHk6IDIuNSwgcmFkaXVzOiAwLjU1LCB0YXJnZXREcm9uZTogJ0InIH0sXG4gICAgICB7IGlkOiAnY3AyJywgeDogLTMuNSwgeTogMCwgcmFkaXVzOiAwLjU1LCB0YXJnZXREcm9uZTogJ0InIH0sXG4gICAgICB7IGlkOiAnY3AzJywgeDogMCwgeTogLTIuNSwgcmFkaXVzOiAwLjU1LCB0YXJnZXREcm9uZTogJ0InIH0sXG4gICAgXSxcbiAgICB3aW5kR3VzdHM6IFtdLFxuICAgIG1pblNhZmVDcm9zc2luZ3M6IDIsXG4gICAgcGFyU2NvcmU6IDIyMDAsXG4gIH0sXG4gIHtcbiAgICBpZDogMixcbiAgICBuYW1lOiAnSGFybW9uaWMgV2VhdmUnLFxuICAgIHN1YnRpdGxlOiAnRnJlcXVlbmN5ICYgUmF0aW8gVHVuaW5nJyxcbiAgICBoaW50OiAnRHJvbmUgQSB3ZWF2ZXMgYSAyOjMgTGlzc2Fqb3VzIGtub3QuIFR1bmUgRHJvbmUgQiBmcmVxdWVuY2llcyBcdTAzQzl4LCBcdTAzQzl5IGFuZCBwaGFzZSBcdTAzQzZ4IHNvIGl0IHN3ZWVwcyBhbGwgNCBjYXJkaW5hbCBiZWFjb25zIHdpdGggZ29sZGVuIHRpbWUgc2VwYXJhdGlvbi4nLFxuICAgIGR1cmF0aW9uOiBUV09fUEksXG4gICAgY29sbGlzaW9uUmFkaXVzOiAwLjU2LFxuICAgIGRyb25lQToge1xuICAgICAgYXg6IDMuNixcbiAgICAgIHd4OiAyLFxuICAgICAgcGhpeDogMCxcbiAgICAgIGN4OiAwLFxuICAgICAgYXk6IDIuOCxcbiAgICAgIHd5OiAzLFxuICAgICAgcGhpeTogMCxcbiAgICAgIGN5OiAwLFxuICAgIH0sXG4gICAgZHJvbmVCSW5pdGlhbDoge1xuICAgICAgYXg6IDMuNixcbiAgICAgIHd4OiAyLFxuICAgICAgcGhpeDogMCxcbiAgICAgIGN4OiAwLFxuICAgICAgYXk6IDIuOCxcbiAgICAgIHd5OiAxLFxuICAgICAgcGhpeTogMCxcbiAgICAgIGN5OiAwLFxuICAgIH0sXG4gICAgZWRpdGFibGVBOiBbXSxcbiAgICBlZGl0YWJsZUI6IFsnd3gnLCAnd3knLCAncGhpeCcsICdwaGl5J10sXG4gICAgY2hlY2twb2ludHM6IFtcbiAgICAgIHsgaWQ6ICdjcDEnLCB4OiAwLCB5OiAyLjgsIHJhZGl1czogMC41NSwgdGFyZ2V0RHJvbmU6ICdCJyB9LFxuICAgICAgeyBpZDogJ2NwMicsIHg6IC0zLjYsIHk6IDAsIHJhZGl1czogMC41NSwgdGFyZ2V0RHJvbmU6ICdCJyB9LFxuICAgICAgeyBpZDogJ2NwMycsIHg6IDMuNiwgeTogMCwgcmFkaXVzOiAwLjU1LCB0YXJnZXREcm9uZTogJ0InIH0sXG4gICAgICB7IGlkOiAnY3A0JywgeDogMCwgeTogLTIuOCwgcmFkaXVzOiAwLjU1LCB0YXJnZXREcm9uZTogJ0InIH0sXG4gICAgXSxcbiAgICB3aW5kR3VzdHM6IFtdLFxuICAgIG1pblNhZmVDcm9zc2luZ3M6IDMsXG4gICAgcGFyU2NvcmU6IDM0MDAsXG4gIH0sXG4gIHtcbiAgICBpZDogMyxcbiAgICBuYW1lOiAnQ3Jvc3N3aW5kIFdhbHR6JyxcbiAgICBzdWJ0aXRsZTogJ01pZC1GbGlnaHQgV2luZCBHdXN0JyxcbiAgICBoaW50OiAnQSBzdWRkZW4gZWFzdGVybHkgd2luZCBndXN0IHB1c2hlcyBib3RoIGRyb25lcyBiZXR3ZWVuIHQgPSAxLjhzIGFuZCA0LjRzISBBZGp1c3QgRHJvbmUgQiBjZW50ZXIgb2Zmc2V0IChjeCwgY3kpIGFuZCBwaGFzZSBcdTAzQzZ4IHRvIHJpZGUgdGhlIGd1c3QgdGhyb3VnaCBhbGwgYmVhY29ucy4nLFxuICAgIGR1cmF0aW9uOiBUV09fUEksXG4gICAgY29sbGlzaW9uUmFkaXVzOiAwLjU2LFxuICAgIGRyb25lQToge1xuICAgICAgYXg6IDMuMixcbiAgICAgIHd4OiAxLFxuICAgICAgcGhpeDogMCxcbiAgICAgIGN4OiAtMC4yLFxuICAgICAgYXk6IDIuNSxcbiAgICAgIHd5OiAyLFxuICAgICAgcGhpeTogMCxcbiAgICAgIGN5OiAwLFxuICAgIH0sXG4gICAgZHJvbmVCSW5pdGlhbDoge1xuICAgICAgYXg6IDMuMixcbiAgICAgIHd4OiAxLFxuICAgICAgcGhpeDogMC4yNSAqIFBJLFxuICAgICAgY3g6IDAuNCxcbiAgICAgIGF5OiAyLjUsXG4gICAgICB3eTogMSxcbiAgICAgIHBoaXk6IDAsXG4gICAgICBjeTogMC40LFxuICAgIH0sXG4gICAgZWRpdGFibGVBOiBbXSxcbiAgICBlZGl0YWJsZUI6IFsncGhpeCcsICdjeCcsICdjeScsICdheCcsICdheSddLFxuICAgIGNoZWNrcG9pbnRzOiBbXG4gICAgICB7IGlkOiAnY3AxJywgeDogLTMuNiwgeTogMC4wLCByYWRpdXM6IDAuNjIsIHRhcmdldERyb25lOiAnQicgfSxcbiAgICAgIHsgaWQ6ICdjcDInLCB4OiAtMC40LCB5OiAyLjUsIHJhZGl1czogMC42MiwgdGFyZ2V0RHJvbmU6ICdCJyB9LFxuICAgICAgeyBpZDogJ2NwMycsIHg6IDQuMCwgeTogLTAuNiwgcmFkaXVzOiAwLjYyLCB0YXJnZXREcm9uZTogJ0InIH0sXG4gICAgICB7IGlkOiAnY3A0JywgeDogLTAuNCwgeTogLTIuNSwgcmFkaXVzOiAwLjYyLCB0YXJnZXREcm9uZTogJ0InIH0sXG4gICAgXSxcbiAgICB3aW5kR3VzdHM6IFtcbiAgICAgIHtcbiAgICAgICAgc3RhcnRUOiAxLjgsXG4gICAgICAgIGVuZFQ6IDQuNCxcbiAgICAgICAgZHg6IDEuMixcbiAgICAgICAgZHk6IC0wLjYsXG4gICAgICAgIGxhYmVsOiAnU0UgQ1JPU1NXSU5EJyxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBtaW5TYWZlQ3Jvc3NpbmdzOiAyLFxuICAgIHBhclNjb3JlOiAzMjAwLFxuICB9LFxuICB7XG4gICAgaWQ6IDQsXG4gICAgbmFtZTogJ0R1YWwtQ2xvY2sgU3luYycsXG4gICAgc3VidGl0bGU6ICdUd2luIERyb25lIENhbGlicmF0aW9uJyxcbiAgICBoaW50OiAnU3dpdGNoIGJldHdlZW4gRHJvbmUgQSBhbmQgRHJvbmUgQiB0YWJzISBCb3RoIGRyb25lcyBjYW4gYmUgcGhhc2UtdHVuZWQgdG8gc3Vydml2ZSB0d2luIHdpbmQgZ3VzdHMgYW5kIG5haWwgdGhlaXIgY29sb3ItY29kZWQgYmVhY29ucy4nLFxuICAgIGR1cmF0aW9uOiBUV09fUEksXG4gICAgY29sbGlzaW9uUmFkaXVzOiAwLjU4LFxuICAgIGRyb25lQToge1xuICAgICAgYXg6IDMuNCxcbiAgICAgIHd4OiAyLFxuICAgICAgcGhpeDogMCxcbiAgICAgIGN4OiAwLFxuICAgICAgYXk6IDIuNixcbiAgICAgIHd5OiAxLFxuICAgICAgcGhpeTogMCxcbiAgICAgIGN5OiAwLFxuICAgIH0sXG4gICAgZHJvbmVCSW5pdGlhbDoge1xuICAgICAgYXg6IDMuNCxcbiAgICAgIHd4OiAyLFxuICAgICAgcGhpeDogMCxcbiAgICAgIGN4OiAwLFxuICAgICAgYXk6IDIuNixcbiAgICAgIHd5OiAzLFxuICAgICAgcGhpeTogMCxcbiAgICAgIGN5OiAwLFxuICAgIH0sXG4gICAgZWRpdGFibGVBOiBbJ3BoaXgnLCAncGhpeSddLFxuICAgIGVkaXRhYmxlQjogWydwaGl4JywgJ3BoaXknLCAnd3gnLCAnd3knXSxcbiAgICBjaGVja3BvaW50czogW1xuICAgICAgeyBpZDogJ2NwMScsIHg6IDAsIHk6IDIuNiwgcmFkaXVzOiAwLjYsIHRhcmdldERyb25lOiAnQScgfSxcbiAgICAgIHsgaWQ6ICdjcDInLCB4OiAwLCB5OiAtMi42LCByYWRpdXM6IDAuNiwgdGFyZ2V0RHJvbmU6ICdBJyB9LFxuICAgICAgeyBpZDogJ2NwMycsIHg6IC0zLjQsIHk6IDAsIHJhZGl1czogMC42LCB0YXJnZXREcm9uZTogJ0InIH0sXG4gICAgICB7IGlkOiAnY3A0JywgeDogMy40LCB5OiAwLCByYWRpdXM6IDAuNiwgdGFyZ2V0RHJvbmU6ICdCJyB9LFxuICAgIF0sXG4gICAgd2luZEd1c3RzOiBbXG4gICAgICB7XG4gICAgICAgIHN0YXJ0VDogMS4xLFxuICAgICAgICBlbmRUOiAyLjYsXG4gICAgICAgIGR4OiAtMC45LFxuICAgICAgICBkeTogMC41NSxcbiAgICAgICAgbGFiZWw6ICdOVyBTSEVBUicsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBzdGFydFQ6IDMuOCxcbiAgICAgICAgZW5kVDogNS4zLFxuICAgICAgICBkeDogMC45LFxuICAgICAgICBkeTogLTAuNTUsXG4gICAgICAgIGxhYmVsOiAnU0UgU0hFQVInLFxuICAgICAgfSxcbiAgICBdLFxuICAgIG1pblNhZmVDcm9zc2luZ3M6IDMsXG4gICAgcGFyU2NvcmU6IDQyMDAsXG4gIH0sXG4gIHtcbiAgICBpZDogNSxcbiAgICBuYW1lOiAnU3RhcmJ1cnN0IEZpbmFsZScsXG4gICAgc3VidGl0bGU6ICdHcmFuZCBIYXJtb25pYyBTaG93JyxcbiAgICBoaW50OiAnVGhlIGdyYW5kIGZpbmFsZSEgSGFybW9uaXplIGhpZ2gtZnJlcXVlbmN5IExpc3Nham91cyBhcmNzIHRocm91Z2ggYSBwb3dlcmZ1bCBqZXRzdHJlYW0gZ3VzdCB0byBsaWdodCB1cCA1IHNreSBiZWFjb25zIGFuZCByYWNrIHVwIGdvbGRlbiBjcm9zc2luZyBtdWx0aXBsaWVycy4nLFxuICAgIGR1cmF0aW9uOiBUV09fUEksXG4gICAgY29sbGlzaW9uUmFkaXVzOiAwLjU4LFxuICAgIGRyb25lQToge1xuICAgICAgYXg6IDMuNixcbiAgICAgIHd4OiAzLFxuICAgICAgcGhpeDogMCxcbiAgICAgIGN4OiAwLFxuICAgICAgYXk6IDIuOCxcbiAgICAgIHd5OiAyLFxuICAgICAgcGhpeTogMCxcbiAgICAgIGN5OiAwLFxuICAgIH0sXG4gICAgZHJvbmVCSW5pdGlhbDoge1xuICAgICAgYXg6IDMuNixcbiAgICAgIHd4OiAzLFxuICAgICAgcGhpeDogMCxcbiAgICAgIGN4OiAwLFxuICAgICAgYXk6IDIuOCxcbiAgICAgIHd5OiAyLFxuICAgICAgcGhpeTogMC4yNSAqIFBJLFxuICAgICAgY3k6IDAsXG4gICAgfSxcbiAgICBlZGl0YWJsZUE6IFsncGhpeCddLFxuICAgIGVkaXRhYmxlQjogWyd3eCcsICd3eScsICdwaGl4JywgJ3BoaXknLCAnY3gnLCAnY3knXSxcbiAgICBjaGVja3BvaW50czogW1xuICAgICAgeyBpZDogJ2NwMScsIHg6IDMuNiwgeTogMCwgcmFkaXVzOiAwLjYyLCB0YXJnZXREcm9uZTogJ0FOWScgfSxcbiAgICAgIHsgaWQ6ICdjcDInLCB4OiAtMy42LCB5OiAwLCByYWRpdXM6IDAuNjIsIHRhcmdldERyb25lOiAnQU5ZJyB9LFxuICAgICAgeyBpZDogJ2NwMycsIHg6IDAsIHk6IDIuOCwgcmFkaXVzOiAwLjYyLCB0YXJnZXREcm9uZTogJ0InIH0sXG4gICAgICB7IGlkOiAnY3A0JywgeDogMCwgeTogLTIuOCwgcmFkaXVzOiAwLjYyLCB0YXJnZXREcm9uZTogJ0InIH0sXG4gICAgICB7IGlkOiAnY3A1JywgeDogMS4xLCB5OiAwLjcsIHJhZGl1czogMC42NSwgdGFyZ2V0RHJvbmU6ICdBTlknIH0sXG4gICAgXSxcbiAgICB3aW5kR3VzdHM6IFtcbiAgICAgIHtcbiAgICAgICAgc3RhcnRUOiAyLjAsXG4gICAgICAgIGVuZFQ6IDQuMyxcbiAgICAgICAgZHg6IDEuMSxcbiAgICAgICAgZHk6IDAuNyxcbiAgICAgICAgbGFiZWw6ICdKRVRTVFJFQU0gR1VTVCcsXG4gICAgICB9LFxuICAgIF0sXG4gICAgbWluU2FmZUNyb3NzaW5nczogNCxcbiAgICBwYXJTY29yZTogMTQwMDAsXG4gIH0sXG5dO1xuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgdHlwZSBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcblxuZXhwb3J0IHR5cGUgU2Z4S2V5ID1cbiAgfCAndWlfY2xpY2snXG4gIHwgJ3NwYXJrbGUnXG4gIHwgJ2NoZWNrcG9pbnQnXG4gIHwgJ2NvbGxpc2lvbidcbiAgfCAnd2luZCdcbiAgfCAndmljdG9yeSdcbiAgfCAnbGF1bmNoJztcblxuZXhwb3J0IGNsYXNzIFNvdW5kTWFuYWdlciB7XG4gIHByaXZhdGUgYXVkaW86IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBsb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoaW5pdGlhbE11dGVkID0gZmFsc2UpIHtcbiAgICB0aGlzLmF1ZGlvID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjM2LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjcyLFxuICAgICAgbXV0ZWQ6IGluaXRpYWxNdXRlZCxcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAnbGlzc2Fqb3VzX3NreV9zeW5jX211dGVkJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogNDUsXG4gICAgfSk7XG4gIH1cblxuICBhc3luYyBwcmVsb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgdGhpcy5hdWRpby5sb2FkKHtcbiAgICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL2JnbV9za3lfc3luYy5tcDMnLFxuICAgICAgICB1aV9jbGljazogJ2Fzc2V0cy9hdWRpby9zZnhfdWlfY2xpY2sud2F2JyxcbiAgICAgICAgc3BhcmtsZTogJ2Fzc2V0cy9hdWRpby9zZnhfc3BhcmtsZS53YXYnLFxuICAgICAgICBjaGVja3BvaW50OiAnYXNzZXRzL2F1ZGlvL3NmeF9jaGVja3BvaW50LndhdicsXG4gICAgICAgIGNvbGxpc2lvbjogJ2Fzc2V0cy9hdWRpby9zZnhfY29sbGlzaW9uLndhdicsXG4gICAgICAgIHdpbmQ6ICdhc3NldHMvYXVkaW8vc2Z4X3dpbmQud2F2JyxcbiAgICAgICAgdmljdG9yeTogJ2Fzc2V0cy9hdWRpby9zZnhfdmljdG9yeS53YXYnLFxuICAgICAgICBsYXVuY2g6ICdhc3NldHMvYXVkaW8vc2Z4X2xhdW5jaC53YXYnLFxuICAgICAgfSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBOb24tZmF0YWwgaWYgYXVkaW8gZGVjb2RlIGZhaWxzIGluIGhlYWRsZXNzIGVudmlyb25tZW50c1xuICAgIH1cbiAgfVxuXG4gIHVubG9ja0FuZFN0YXJ0QmdtKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgaWYgKCF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjM2LCBmYWRlTXM6IDYwMCB9KTtcbiAgICB9XG4gIH1cblxuICBwbGF5U2Z4KGtleTogU2Z4S2V5LCBvcHRzPzogeyB2b2x1bWU/OiBudW1iZXI7IHJhdGU/OiBudW1iZXI7IGppdHRlcj86IG51bWJlciB9KTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoa2V5LCBvcHRzKTtcbiAgfVxuXG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgY29uc3QgbXV0ZWQgPSB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICBpZiAoIW11dGVkICYmICF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB9XG4gICAgcmV0dXJuIG11dGVkO1xuICB9XG5cbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnNldE11dGVkKG11dGVkKTtcbiAgfVxuXG4gIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuYXVkaW8uaXNNdXRlZCgpO1xuICB9XG5cbiAgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLmRpc3Bvc2UoKTtcbiAgfVxufVxuIiwgImltcG9ydCB7IFBhcmFtS2V5LCBTYXZlRGF0YSB9IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB7IExFVkVMUyB9IGZyb20gJy4uL2RhdGEvbGV2ZWxzJztcbmltcG9ydCB7IGZvcm1hdEVxdWF0aW9uLCBmb3JtYXRQaSwgUEkgfSBmcm9tICcuLi9tYXRoL3BhcmFtZXRyaWMnO1xuaW1wb3J0IHsgU2hvd1Jlc3VsdFBheWxvYWQsIFNreVNob3dTY2VuZSB9IGZyb20gJy4uL3NjZW5lcy9Ta3lTaG93U2NlbmUnO1xuaW1wb3J0IHsgU291bmRNYW5hZ2VyIH0gZnJvbSAnLi4vYXVkaW8vc291bmRNYW5hZ2VyJztcblxuaW50ZXJmYWNlIFBhcmFtTWV0YSB7XG4gIGxhYmVsOiBzdHJpbmc7XG4gIG1pbjogbnVtYmVyO1xuICBtYXg6IG51bWJlcjtcbiAgc3RlcDogbnVtYmVyO1xuICBmb3JtYXQ6ICh2OiBudW1iZXIpID0+IHN0cmluZztcbn1cblxuY29uc3QgUEFSQU1fTUVUQTogUmVjb3JkPFBhcmFtS2V5LCBQYXJhbU1ldGE+ID0ge1xuICBheDogeyBsYWJlbDogJ0FtcCBBeCcsIG1pbjogMS4wLCBtYXg6IDQuNSwgc3RlcDogMC4yNSwgZm9ybWF0OiAodikgPT4gdi50b0ZpeGVkKDIpLnJlcGxhY2UoL1xcLj8wKyQvLCAnJykgfSxcbiAgYXk6IHsgbGFiZWw6ICdBbXAgQXknLCBtaW46IDEuMCwgbWF4OiAzLjgsIHN0ZXA6IDAuMjUsIGZvcm1hdDogKHYpID0+IHYudG9GaXhlZCgyKS5yZXBsYWNlKC9cXC4/MCskLywgJycpIH0sXG4gIHd4OiB7IGxhYmVsOiAnRnJlcSBcdTAzQzl4JywgbWluOiAxLCBtYXg6IDQsIHN0ZXA6IDEsIGZvcm1hdDogKHYpID0+IGAke01hdGgucm91bmQodil9YCB9LFxuICB3eTogeyBsYWJlbDogJ0ZyZXEgXHUwM0M5eScsIG1pbjogMSwgbWF4OiA0LCBzdGVwOiAxLCBmb3JtYXQ6ICh2KSA9PiBgJHtNYXRoLnJvdW5kKHYpfWAgfSxcbiAgcGhpeDogeyBsYWJlbDogJ1BoYXNlIFx1MDNDNngnLCBtaW46IC1QSSwgbWF4OiBQSSwgc3RlcDogMC4yNSAqIFBJLCBmb3JtYXQ6ICh2KSA9PiBmb3JtYXRQaSh2KSB9LFxuICBwaGl5OiB7IGxhYmVsOiAnUGhhc2UgXHUwM0M2eScsIG1pbjogLVBJLCBtYXg6IFBJLCBzdGVwOiAwLjI1ICogUEksIGZvcm1hdDogKHYpID0+IGZvcm1hdFBpKHYpIH0sXG4gIGN4OiB7IGxhYmVsOiAnT2Zmc2V0IGN4JywgbWluOiAtMi4wLCBtYXg6IDIuMCwgc3RlcDogMC4yLCBmb3JtYXQ6ICh2KSA9PiAodiA+PSAwID8gYCske3YudG9GaXhlZCgxKX1gIDogdi50b0ZpeGVkKDEpKSB9LFxuICBjeTogeyBsYWJlbDogJ09mZnNldCBjeScsIG1pbjogLTEuNiwgbWF4OiAxLjYsIHN0ZXA6IDAuMiwgZm9ybWF0OiAodikgPT4gKHYgPj0gMCA/IGArJHt2LnRvRml4ZWQoMSl9YCA6IHYudG9GaXhlZCgxKSkgfSxcbn07XG5cbmV4cG9ydCBjbGFzcyBIdWRDb250cm9sbGVyIHtcbiAgcHJpdmF0ZSBzY2VuZTogU2t5U2hvd1NjZW5lO1xuICBwcml2YXRlIHNvdW5kOiBTb3VuZE1hbmFnZXI7XG4gIHByaXZhdGUgc2F2ZTogU2F2ZURhdGE7XG4gIHByaXZhdGUgb25TYXZlQ2hhbmdlZDogKCkgPT4gdm9pZDtcblxuICBwcml2YXRlIGFjdGl2ZVRhYjogJ0EnIHwgJ0InID0gJ0InO1xuXG4gIC8vIERPTSByZWZzXG4gIHByaXZhdGUgdGl0bGVPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLW92ZXJsYXknKSE7XG4gIHByaXZhdGUgc3RhcnRCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RhcnQtYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgdGl0bGVNZXRhID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLW1ldGEnKSE7XG4gIHByaXZhdGUgdWlPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3VpLW92ZXJsYXknKSE7XG5cbiAgcHJpdmF0ZSBwcmV2TGV2ZWxCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncHJldi1sZXZlbC1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBuZXh0TGV2ZWxCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbmV4dC1sZXZlbC1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBsZXZlbEtpY2tlciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZXZlbC1raWNrZXInKSE7XG4gIHByaXZhdGUgbGV2ZWxOYW1lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xldmVsLW5hbWUnKSE7XG5cbiAgcHJpdmF0ZSBwaWxsQ2hlY2twb2ludHMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGlsbC1jaGVja3BvaW50cycpITtcbiAgcHJpdmF0ZSBwaWxsQ3Jvc3NpbmdzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BpbGwtY3Jvc3NpbmdzJykhO1xuICBwcml2YXRlIHBpbGxDb2xsaXNpb25zID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BpbGwtY29sbGlzaW9ucycpITtcbiAgcHJpdmF0ZSBwaWxsTXVsdGlwbGllciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwaWxsLW11bHRpcGxpZXInKSE7XG4gIHByaXZhdGUgcGlsbFdpbmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGlsbC13aW5kJykhO1xuICBwcml2YXRlIHNjb3JlUmVhZG91dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzY29yZS1yZWFkb3V0JykhO1xuXG4gIHByaXZhdGUgZGVja1RvZ2dsZUJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkZWNrLXRvZ2dsZS1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlcXVhdGlvbkRlY2sgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZXF1YXRpb24tZGVjaycpITtcbiAgcHJpdmF0ZSByZXNldEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXNldC1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBtdXRlQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ211dGUtYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSB0YWJBID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RhYi1kcm9uZS1hJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgdGFiQiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0YWItZHJvbmUtYicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHRhZ0EgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGFnLWEnKSE7XG4gIHByaXZhdGUgdGFnQiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0YWctYicpITtcbiAgcHJpdmF0ZSBlcUFYID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2VxLWEteCcpITtcbiAgcHJpdmF0ZSBlcUFZID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2VxLWEteScpITtcbiAgcHJpdmF0ZSBlcUJYID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2VxLWIteCcpITtcbiAgcHJpdmF0ZSBlcUJZID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2VxLWIteScpITtcbiAgcHJpdmF0ZSBjb250cm9sc0xpc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY29udHJvbHMtbGlzdCcpITtcbiAgcHJpdmF0ZSBoaW50Qm94ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2hpbnQtYm94JykhO1xuXG4gIHByaXZhdGUgcGxheVBhdXNlQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BsYXktcGF1c2UtYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgY2xvY2tSZWFkb3V0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Nsb2NrLXJlYWRvdXQnKSE7XG4gIHByaXZhdGUgdGltZVNjcnViYmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpbWUtc2NydWJiZXInKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICBwcml2YXRlIHNjcnViYmVyTWFya2VycyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzY3J1YmJlci1tYXJrZXJzJykhO1xuICBwcml2YXRlIGxhdW5jaEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsYXVuY2gtYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSByZXN1bHRPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdC1vdmVybGF5JykhO1xuICBwcml2YXRlIHJlc3VsdENhcmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzdWx0LWNhcmQnKSE7XG4gIHByaXZhdGUgcmVzdWx0SGVhZGluZyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXN1bHQtaGVhZGluZycpITtcbiAgcHJpdmF0ZSByZXN1bHRTdGFycyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXN1bHQtc3RhcnMnKSE7XG4gIHByaXZhdGUgcmVzdWx0Qm9keSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXN1bHQtYm9keScpITtcbiAgcHJpdmF0ZSBzdGF0Q3Jvc3NpbmdzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0YXQtY3Jvc3NpbmdzJykhO1xuICBwcml2YXRlIHN0YXRNdWx0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0YXQtbXVsdCcpITtcbiAgcHJpdmF0ZSBzdGF0U2NvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RhdC1zY29yZScpITtcbiAgcHJpdmF0ZSByZXN1bHRTZWNvbmRhcnlCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzdWx0LXNlY29uZGFyeS1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByZXN1bHRQcmltYXJ5QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdC1wcmltYXJ5LWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgbGFzdFJlc3VsdFdvbiA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKFxuICAgIHNjZW5lOiBTa3lTaG93U2NlbmUsXG4gICAgc291bmQ6IFNvdW5kTWFuYWdlcixcbiAgICBzYXZlOiBTYXZlRGF0YSxcbiAgICBvblNhdmVDaGFuZ2VkOiAoKSA9PiB2b2lkLFxuICApIHtcbiAgICB0aGlzLnNjZW5lID0gc2NlbmU7XG4gICAgdGhpcy5zb3VuZCA9IHNvdW5kO1xuICAgIHRoaXMuc2F2ZSA9IHNhdmU7XG4gICAgdGhpcy5vblNhdmVDaGFuZ2VkID0gb25TYXZlQ2hhbmdlZDtcblxuICAgIHRoaXMuYmluZERvbUV2ZW50cygpO1xuICAgIHRoaXMuYmluZFNjZW5lRXZlbnRzKCk7XG4gICAgdGhpcy5zeW5jTXV0ZUJ1dHRvbigpO1xuICAgIHRoaXMuc3luY1RpdGxlTWV0YSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kRG9tRXZlbnRzKCk6IHZvaWQge1xuICAgIGNvbnN0IHN0YXJ0QWN0aW9uID0gKCkgPT4ge1xuICAgICAgaWYgKHRoaXMuc2NlbmUuc2NyZWVuICE9PSAndGl0bGUnKSByZXR1cm47XG4gICAgICB0aGlzLnNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlTZngoJ2xhdW5jaCcsIHsgdm9sdW1lOiAwLjY1IH0pO1xuICAgICAgdGhpcy50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnVpT3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuc2NlbmUuc3RhcnRGcm9tVGl0bGUoKTtcbiAgICB9O1xuXG4gICAgdGhpcy5zdGFydEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgc3RhcnRBY3Rpb24oKTtcbiAgICB9KTtcblxuICAgIHRoaXMudGl0bGVPdmVybGF5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgc3RhcnRBY3Rpb24oKTtcbiAgICB9KTtcblxuICAgIHRoaXMucHJldkxldmVsQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5U2Z4KCd1aV9jbGljaycpO1xuICAgICAgaWYgKHRoaXMuc2NlbmUubGV2ZWxJbmRleCA+IDApIHtcbiAgICAgICAgdGhpcy5zY2VuZS5sb2FkTGV2ZWwodGhpcy5zY2VuZS5sZXZlbEluZGV4IC0gMSwgdHJ1ZSk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLm5leHRMZXZlbEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQucGxheVNmeCgndWlfY2xpY2snKTtcbiAgICAgIGNvbnN0IG1heElkeCA9IE1hdGgubWluKExFVkVMUy5sZW5ndGggLSAxLCBNYXRoLm1heCh0aGlzLnNhdmUudW5sb2NrZWRMZXZlbCwgdGhpcy5zY2VuZS5sZXZlbEluZGV4KSk7XG4gICAgICBpZiAodGhpcy5zY2VuZS5sZXZlbEluZGV4IDwgbWF4SWR4KSB7XG4gICAgICAgIHRoaXMuc2NlbmUubG9hZExldmVsKHRoaXMuc2NlbmUubGV2ZWxJbmRleCArIDEsIHRydWUpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgdGhpcy5yZXNldEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQucGxheVNmeCgndWlfY2xpY2snKTtcbiAgICAgIHRoaXMucmVzdWx0T3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuc2NlbmUucmVzZXRMZXZlbCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5tdXRlQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgbXV0ZWQgPSB0aGlzLnNvdW5kLnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMuc2F2ZS5tdXRlZCA9IG11dGVkO1xuICAgICAgdGhpcy5zeW5jTXV0ZUJ1dHRvbigpO1xuICAgICAgdGhpcy5vblNhdmVDaGFuZ2VkKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmRlY2tUb2dnbGVCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlTZngoJ3VpX2NsaWNrJyk7XG4gICAgICB0aGlzLmVxdWF0aW9uRGVjay5jbGFzc0xpc3QudG9nZ2xlKCdjb2xsYXBzZWQnKTtcbiAgICB9KTtcblxuICAgIHRoaXMudGFiQS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQucGxheVNmeCgndWlfY2xpY2snKTtcbiAgICAgIHRoaXMuYWN0aXZlVGFiID0gJ0EnO1xuICAgICAgdGhpcy5yZW5kZXJDb250cm9scygpO1xuICAgIH0pO1xuXG4gICAgdGhpcy50YWJCLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5U2Z4KCd1aV9jbGljaycpO1xuICAgICAgdGhpcy5hY3RpdmVUYWIgPSAnQic7XG4gICAgICB0aGlzLnJlbmRlckNvbnRyb2xzKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnBsYXlQYXVzZUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuc291bmQucGxheVNmeCgndWlfY2xpY2snKTtcbiAgICAgIHRoaXMuc2NlbmUudG9nZ2xlUGxheVBhdXNlKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnRpbWVTY3J1YmJlci5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLnNjZW5lLm1vZGUgPT09ICdzaG93JykgcmV0dXJuO1xuICAgICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgaWYgKHRoaXMuc2NlbmUuaXNQbGF5aW5nKSB7XG4gICAgICAgIHRoaXMuc2NlbmUuaXNQbGF5aW5nID0gZmFsc2U7XG4gICAgICAgIHRoaXMuc3luY1BsYXliYWNrQnV0dG9uKGZhbHNlKTtcbiAgICAgIH1cbiAgICAgIHRoaXMuc2NlbmUuc2V0VGltZShwYXJzZUZsb2F0KHRoaXMudGltZVNjcnViYmVyLnZhbHVlKSwgdHJ1ZSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmxhdW5jaEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMucmVzdWx0T3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuc2NlbmUubGF1bmNoU2hvdygpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5yZXN1bHRTZWNvbmRhcnlCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlTZngoJ3VpX2NsaWNrJyk7XG4gICAgICB0aGlzLnJlc3VsdE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnNjZW5lLnJldHVyblRvVHVuaW5nKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnJlc3VsdFByaW1hcnlCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlTZngoJ3VpX2NsaWNrJyk7XG4gICAgICB0aGlzLnJlc3VsdE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICBpZiAodGhpcy5sYXN0UmVzdWx0V29uICYmIHRoaXMuc2NlbmUubGV2ZWxJbmRleCA8IExFVkVMUy5sZW5ndGggLSAxKSB7XG4gICAgICAgIHRoaXMuc2NlbmUubG9hZExldmVsKHRoaXMuc2NlbmUubGV2ZWxJbmRleCArIDEsIHRydWUpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5zY2VuZS5yZXR1cm5Ub1R1bmluZygpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgLy8gS2V5Ym9hcmQgc2hvcnRjdXRzXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKGUudGFyZ2V0IGluc3RhbmNlb2YgSFRNTElucHV0RWxlbWVudCAmJiBlLnRhcmdldC50eXBlICE9PSAncmFuZ2UnKSByZXR1cm47XG4gICAgICBpZiAodGhpcy5zY2VuZS5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgICAgaWYgKGUuY29kZSA9PT0gJ0VudGVyJyB8fCBlLmNvZGUgPT09ICdTcGFjZScpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgc3RhcnRBY3Rpb24oKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm47XG4gICAgICB9XG5cbiAgICAgIGlmIChlLmNvZGUgPT09ICdTcGFjZScpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLnNjZW5lLnRvZ2dsZVBsYXlQYXVzZSgpO1xuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdFbnRlcicpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBpZiAoIXRoaXMucmVzdWx0T3ZlcmxheS5jbGFzc0xpc3QuY29udGFpbnMoJ2hpZGRlbicpKSB7XG4gICAgICAgICAgdGhpcy5yZXN1bHRQcmltYXJ5QnRuLmNsaWNrKCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5zY2VuZS5sYXVuY2hTaG93KCk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnQXJyb3dSaWdodCcgJiYgdGhpcy5zY2VuZS5tb2RlICE9PSAnc2hvdycpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLnNjZW5lLmlzUGxheWluZyA9IGZhbHNlO1xuICAgICAgICB0aGlzLnN5bmNQbGF5YmFja0J1dHRvbihmYWxzZSk7XG4gICAgICAgIHRoaXMuc2NlbmUuc2V0VGltZSgodGhpcy5zY2VuZS50ICsgMC4xMikgJSB0aGlzLnNjZW5lLmxldmVsLmR1cmF0aW9uLCB0cnVlKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnQXJyb3dMZWZ0JyAmJiB0aGlzLnNjZW5lLm1vZGUgIT09ICdzaG93Jykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuc2NlbmUuaXNQbGF5aW5nID0gZmFsc2U7XG4gICAgICAgIHRoaXMuc3luY1BsYXliYWNrQnV0dG9uKGZhbHNlKTtcbiAgICAgICAgY29uc3QgbmV4dCA9IHRoaXMuc2NlbmUudCAtIDAuMTI7XG4gICAgICAgIHRoaXMuc2NlbmUuc2V0VGltZShuZXh0IDwgMCA/IG5leHQgKyB0aGlzLnNjZW5lLmxldmVsLmR1cmF0aW9uIDogbmV4dCwgdHJ1ZSk7XG4gICAgICB9IGVsc2UgaWYgKGUuY29kZSA9PT0gJ0tleVInKSB7XG4gICAgICAgIHRoaXMuc2NlbmUucmVzZXRMZXZlbCgpO1xuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdLZXlNJykge1xuICAgICAgICB0aGlzLm11dGVCdG4uY2xpY2soKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZFNjZW5lRXZlbnRzKCk6IHZvaWQge1xuICAgIHRoaXMuc2NlbmUuYnVzLm9uKCdsZXZlbExvYWRlZCcsICgpID0+IHtcbiAgICAgIHRoaXMuYWN0aXZlVGFiID0gdGhpcy5zY2VuZS5sZXZlbC5lZGl0YWJsZUIubGVuZ3RoID4gMCA/ICdCJyA6ICdBJztcbiAgICAgIHRoaXMuc3luY0xldmVsSGVhZGVyKCk7XG4gICAgICB0aGlzLnJlbmRlckNvbnRyb2xzKCk7XG4gICAgICB0aGlzLnN5bmNBbmFseXNpcygpO1xuICAgICAgdGhpcy5zeW5jTW9kZSh0aGlzLnNjZW5lLm1vZGUpO1xuICAgICAgdGhpcy5zeW5jUGxheWJhY2tCdXR0b24odGhpcy5zY2VuZS5pc1BsYXlpbmcpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5zY2VuZS5idXMub24oJ2FuYWx5c2lzVXBkYXRlZCcsICgpID0+IHtcbiAgICAgIHRoaXMuc3luY0VxdWF0aW9ucygpO1xuICAgICAgdGhpcy5zeW5jQW5hbHlzaXMoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuc2NlbmUuYnVzLm9uKCd0aW1lVXBkYXRlZCcsICh0OiBudW1iZXIpID0+IHtcbiAgICAgIHRoaXMuY2xvY2tSZWFkb3V0LnRleHRDb250ZW50ID0gYHQgPSAke3QudG9GaXhlZCgyKX1zYDtcbiAgICAgIHRoaXMudGltZVNjcnViYmVyLnZhbHVlID0gdC50b0ZpeGVkKDIpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5zY2VuZS5idXMub24oJ3BsYXliYWNrQ2hhbmdlZCcsIChwbGF5aW5nOiBib29sZWFuKSA9PiB7XG4gICAgICB0aGlzLnN5bmNQbGF5YmFja0J1dHRvbihwbGF5aW5nKTtcbiAgICB9KTtcblxuICAgIHRoaXMuc2NlbmUuYnVzLm9uKCdtb2RlQ2hhbmdlZCcsIChtb2RlOiAnc2NydWInIHwgJ3Nob3cnIHwgJ3Jlc3VsdCcpID0+IHtcbiAgICAgIHRoaXMuc3luY01vZGUobW9kZSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnNjZW5lLmJ1cy5vbignc2hvd0ZpbmlzaGVkJywgKHBheWxvYWQ6IFNob3dSZXN1bHRQYXlsb2FkKSA9PiB7XG4gICAgICB0aGlzLnNob3dSZXN1bHRNb2RhbChwYXlsb2FkKTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBzeW5jVGl0bGVNZXRhKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNhdmUuaGlnaFNjb3JlID4gMCkge1xuICAgICAgdGhpcy50aXRsZU1ldGEudGV4dENvbnRlbnQgPSBgQmVzdCBTY29yZTogJHt0aGlzLnNhdmUuaGlnaFNjb3JlLnRvTG9jYWxlU3RyaW5nKCl9IFx1MjAyMiBTaG93cyBVbmxvY2tlZDogJHtNYXRoLm1pbihMRVZFTFMubGVuZ3RoLCB0aGlzLnNhdmUudW5sb2NrZWRMZXZlbCArIDEpfS8ke0xFVkVMUy5sZW5ndGh9YDtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgaXNDb2Fyc2UgPSB3aW5kb3cubWF0Y2hNZWRpYT8uKCcocG9pbnRlcjogY29hcnNlKScpLm1hdGNoZXM7XG4gICAgICB0aGlzLnRpdGxlTWV0YS50ZXh0Q29udGVudCA9IGlzQ29hcnNlXG4gICAgICAgID8gJzUgU2t5IFNob3dzIFx1MjAyMiBEcmFnIFN0YWdlIG9yIFNsaWRlciB0byBTY3J1YiB0IFx1MjAyMiBUYXAgTGF1bmNoJ1xuICAgICAgICA6ICc1IFNreSBTaG93cyBcdTIwMjIgU2NydWIgQ2xvY2sgdCBcdTIwMjIgU3BhY2UgUGxheS9QYXVzZSBcdTIwMjIgRW50ZXIgTGF1bmNoJztcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN5bmNNdXRlQnV0dG9uKCk6IHZvaWQge1xuICAgIHRoaXMubXV0ZUJ0bi50ZXh0Q29udGVudCA9IHRoaXMuc291bmQuaXNNdXRlZCgpID8gJ1x1RDgzRFx1REQwNycgOiAnXHVEODNEXHVERDBBJztcbiAgfVxuXG4gIHByaXZhdGUgc3luY1BsYXliYWNrQnV0dG9uKHBsYXlpbmc6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLnBsYXlQYXVzZUJ0bi50ZXh0Q29udGVudCA9IHBsYXlpbmcgPyAnXHUyNzVBXHUyNzVBJyA6ICdcdTI1QjYnO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jTW9kZShtb2RlOiAnc2NydWInIHwgJ3Nob3cnIHwgJ3Jlc3VsdCcpOiB2b2lkIHtcbiAgICBpZiAobW9kZSA9PT0gJ3Nob3cnKSB7XG4gICAgICB0aGlzLmxhdW5jaEJ0bi50ZXh0Q29udGVudCA9ICdBQk9SVCBTSE9XJztcbiAgICAgIHRoaXMubGF1bmNoQnRuLmNsYXNzTGlzdC5hZGQoJ3J1bm5pbmcnKTtcbiAgICAgIHRoaXMudGltZVNjcnViYmVyLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5sYXVuY2hCdG4udGV4dENvbnRlbnQgPSAnTEFVTkNIIFNIT1cnO1xuICAgICAgdGhpcy5sYXVuY2hCdG4uY2xhc3NMaXN0LnJlbW92ZSgncnVubmluZycpO1xuICAgICAgdGhpcy50aW1lU2NydWJiZXIuZGlzYWJsZWQgPSBmYWxzZTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN5bmNMZXZlbEhlYWRlcigpOiB2b2lkIHtcbiAgICBjb25zdCBsdmwgPSB0aGlzLnNjZW5lLmxldmVsO1xuICAgIHRoaXMubGV2ZWxLaWNrZXIudGV4dENvbnRlbnQgPSBgU0hPVyAke2x2bC5pZH0gLyAke0xFVkVMUy5sZW5ndGh9YDtcbiAgICB0aGlzLmxldmVsTmFtZS50ZXh0Q29udGVudCA9IGx2bC5uYW1lO1xuICAgIHRoaXMudGltZVNjcnViYmVyLm1heCA9IGx2bC5kdXJhdGlvbi50b0ZpeGVkKDMpO1xuICAgIHRoaXMuaGludEJveC50ZXh0Q29udGVudCA9IGx2bC5oaW50O1xuXG4gICAgdGhpcy5wcmV2TGV2ZWxCdG4uZGlzYWJsZWQgPSB0aGlzLnNjZW5lLmxldmVsSW5kZXggPD0gMDtcbiAgICBjb25zdCBtYXhVbmxvY2tlZCA9IE1hdGgubWluKExFVkVMUy5sZW5ndGggLSAxLCBNYXRoLm1heCh0aGlzLnNhdmUudW5sb2NrZWRMZXZlbCwgdGhpcy5zY2VuZS5sZXZlbEluZGV4KSk7XG4gICAgdGhpcy5uZXh0TGV2ZWxCdG4uZGlzYWJsZWQgPSB0aGlzLnNjZW5lLmxldmVsSW5kZXggPj0gbWF4VW5sb2NrZWQ7XG5cbiAgICBpZiAobHZsLndpbmRHdXN0cy5sZW5ndGggPiAwKSB7XG4gICAgICB0aGlzLnBpbGxXaW5kLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5waWxsV2luZC50ZXh0Q29udGVudCA9IGBcdTIyNDggJHtsdmwud2luZEd1c3RzLmxlbmd0aH0gR3VzdCR7bHZsLndpbmRHdXN0cy5sZW5ndGggPiAxID8gJ3MnIDogJyd9YDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5waWxsV2luZC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9XG5cbiAgICB0aGlzLnRhZ0EudGV4dENvbnRlbnQgPSBsdmwuZWRpdGFibGVBLmxlbmd0aCA+IDAgPyAnVFVORScgOiAnTE9DS0VEJztcbiAgICB0aGlzLnRhZ0EuY2xhc3NOYW1lID0gbHZsLmVkaXRhYmxlQS5sZW5ndGggPiAwID8gJ3RhZy1lZGl0YWJsZScgOiAndGFnLWxvY2tlZCc7XG4gICAgdGhpcy50YWdCLnRleHRDb250ZW50ID0gbHZsLmVkaXRhYmxlQi5sZW5ndGggPiAwID8gJ1RVTkUnIDogJ0xPQ0tFRCc7XG4gICAgdGhpcy50YWdCLmNsYXNzTmFtZSA9IGx2bC5lZGl0YWJsZUIubGVuZ3RoID4gMCA/ICd0YWctZWRpdGFibGUnIDogJ3RhZy1sb2NrZWQnO1xuXG4gICAgdGhpcy5zeW5jRXF1YXRpb25zKCk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNFcXVhdGlvbnMoKTogdm9pZCB7XG4gICAgY29uc3QgaGFzV2luZCA9IHRoaXMuc2NlbmUubGV2ZWwud2luZEd1c3RzLmxlbmd0aCA+IDA7XG4gICAgdGhpcy5lcUFYLnRleHRDb250ZW50ID0gZm9ybWF0RXF1YXRpb24oJ3gnLCB0aGlzLnNjZW5lLnBhcmFtc0EsIGhhc1dpbmQpO1xuICAgIHRoaXMuZXFBWS50ZXh0Q29udGVudCA9IGZvcm1hdEVxdWF0aW9uKCd5JywgdGhpcy5zY2VuZS5wYXJhbXNBLCBoYXNXaW5kKTtcbiAgICB0aGlzLmVxQlgudGV4dENvbnRlbnQgPSBmb3JtYXRFcXVhdGlvbigneCcsIHRoaXMuc2NlbmUucGFyYW1zQiwgaGFzV2luZCk7XG4gICAgdGhpcy5lcUJZLnRleHRDb250ZW50ID0gZm9ybWF0RXF1YXRpb24oJ3knLCB0aGlzLnNjZW5lLnBhcmFtc0IsIGhhc1dpbmQpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJDb250cm9scygpOiB2b2lkIHtcbiAgICBjb25zdCBsdmwgPSB0aGlzLnNjZW5lLmxldmVsO1xuICAgIHRoaXMudGFiQS5jbGFzc05hbWUgPSBgZHJvbmUtdGFiICR7dGhpcy5hY3RpdmVUYWIgPT09ICdBJyA/ICdhY3RpdmUtYScgOiAnJ31gO1xuICAgIHRoaXMudGFiQi5jbGFzc05hbWUgPSBgZHJvbmUtdGFiICR7dGhpcy5hY3RpdmVUYWIgPT09ICdCJyA/ICdhY3RpdmUtYicgOiAnJ31gO1xuXG4gICAgY29uc3Qga2V5cyA9IHRoaXMuYWN0aXZlVGFiID09PSAnQScgPyBsdmwuZWRpdGFibGVBIDogbHZsLmVkaXRhYmxlQjtcbiAgICBjb25zdCBwYXJhbXMgPSB0aGlzLmFjdGl2ZVRhYiA9PT0gJ0EnID8gdGhpcy5zY2VuZS5wYXJhbXNBIDogdGhpcy5zY2VuZS5wYXJhbXNCO1xuICAgIHRoaXMuY29udHJvbHNMaXN0LmlubmVySFRNTCA9ICcnO1xuXG4gICAgaWYgKGtleXMubGVuZ3RoID09PSAwKSB7XG4gICAgICBjb25zdCBtc2cgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIG1zZy5jbGFzc05hbWUgPSAncGFyYW0tcm93JztcbiAgICAgIG1zZy5zdHlsZS5jb2xvciA9ICcjOTZhZGM5JztcbiAgICAgIG1zZy5zdHlsZS5mb250U2l6ZSA9ICcxMnB4JztcbiAgICAgIG1zZy50ZXh0Q29udGVudCA9ICdEcm9uZSBBIGlzIGxvY2tlZCBvbiB0aGlzIHNob3cuIFN3aXRjaCB0byBEcm9uZSBCIHRvIHR1bmUgaXRzIHBhcmFtZXRyaWMgZmxpZ2h0IHBhdGghJztcbiAgICAgIHRoaXMuY29udHJvbHNMaXN0LmFwcGVuZENoaWxkKG1zZyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgZm9yIChjb25zdCBrZXkgb2Yga2V5cykge1xuICAgICAgY29uc3QgbWV0YSA9IFBBUkFNX01FVEFba2V5XTtcbiAgICAgIGNvbnN0IHJvdyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgcm93LmNsYXNzTmFtZSA9ICdwYXJhbS1yb3cnO1xuXG4gICAgICBjb25zdCBoZWFkID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBoZWFkLmNsYXNzTmFtZSA9ICdwYXJhbS1oZWFkJztcbiAgICAgIGNvbnN0IG5hbWVTcGFuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgICAgbmFtZVNwYW4uY2xhc3NOYW1lID0gJ3BhcmFtLW5hbWUnO1xuICAgICAgbmFtZVNwYW4udGV4dENvbnRlbnQgPSBtZXRhLmxhYmVsO1xuICAgICAgY29uc3QgdmFsU3BhbiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIHZhbFNwYW4uY2xhc3NOYW1lID0gJ3BhcmFtLXZhbCc7XG4gICAgICB2YWxTcGFuLnRleHRDb250ZW50ID0gbWV0YS5mb3JtYXQocGFyYW1zW2tleV0pO1xuICAgICAgaGVhZC5hcHBlbmQobmFtZVNwYW4sIHZhbFNwYW4pO1xuXG4gICAgICBjb25zdCBjdHJsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBjdHJsLmNsYXNzTmFtZSA9ICdwYXJhbS1jb250cm9scyc7XG5cbiAgICAgIGNvbnN0IG1pbnVzQnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBtaW51c0J0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICBtaW51c0J0bi5jbGFzc05hbWUgPSAnc3RlcC1idG4nO1xuICAgICAgbWludXNCdG4udGV4dENvbnRlbnQgPSAnXHUyMjEyJztcblxuICAgICAgY29uc3Qgc2xpZGVyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnaW5wdXQnKTtcbiAgICAgIHNsaWRlci50eXBlID0gJ3JhbmdlJztcbiAgICAgIHNsaWRlci5jbGFzc05hbWUgPSBgcGFyYW0tc2xpZGVyICR7dGhpcy5hY3RpdmVUYWIgPT09ICdBJyA/ICdjeWFuLXNsaWRlcicgOiAnJ31gO1xuICAgICAgc2xpZGVyLm1pbiA9IFN0cmluZyhtZXRhLm1pbik7XG4gICAgICBzbGlkZXIubWF4ID0gU3RyaW5nKG1ldGEubWF4KTtcbiAgICAgIHNsaWRlci5zdGVwID0gU3RyaW5nKG1ldGEuc3RlcCk7XG4gICAgICBzbGlkZXIudmFsdWUgPSBTdHJpbmcocGFyYW1zW2tleV0pO1xuXG4gICAgICBjb25zdCBwbHVzQnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBwbHVzQnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgIHBsdXNCdG4uY2xhc3NOYW1lID0gJ3N0ZXAtYnRuJztcbiAgICAgIHBsdXNCdG4udGV4dENvbnRlbnQgPSAnKyc7XG5cbiAgICAgIGNvbnN0IGFwcGx5VmFsID0gKHJhdzogbnVtYmVyKSA9PiB7XG4gICAgICAgIGNvbnN0IGNsYW1wZWQgPSBNYXRoLm1heChtZXRhLm1pbiwgTWF0aC5taW4obWV0YS5tYXgsIHJhdykpO1xuICAgICAgICBjb25zdCBzbmFwcGVkID0gTWF0aC5yb3VuZChjbGFtcGVkIC8gbWV0YS5zdGVwKSAqIG1ldGEuc3RlcDtcbiAgICAgICAgc2xpZGVyLnZhbHVlID0gU3RyaW5nKHNuYXBwZWQpO1xuICAgICAgICB2YWxTcGFuLnRleHRDb250ZW50ID0gbWV0YS5mb3JtYXQoc25hcHBlZCk7XG4gICAgICAgIHRoaXMuc2NlbmUuc2V0UGFyYW0odGhpcy5hY3RpdmVUYWIsIGtleSwgc25hcHBlZCk7XG4gICAgICB9O1xuXG4gICAgICBzbGlkZXIuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICAgIGFwcGx5VmFsKHBhcnNlRmxvYXQoc2xpZGVyLnZhbHVlKSk7XG4gICAgICB9KTtcbiAgICAgIG1pbnVzQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLnNvdW5kLnBsYXlTZngoJ3VpX2NsaWNrJywgeyB2b2x1bWU6IDAuNDUgfSk7XG4gICAgICAgIGFwcGx5VmFsKHBhcnNlRmxvYXQoc2xpZGVyLnZhbHVlKSAtIG1ldGEuc3RlcCk7XG4gICAgICB9KTtcbiAgICAgIHBsdXNCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuc291bmQucGxheVNmeCgndWlfY2xpY2snLCB7IHZvbHVtZTogMC40NSB9KTtcbiAgICAgICAgYXBwbHlWYWwocGFyc2VGbG9hdChzbGlkZXIudmFsdWUpICsgbWV0YS5zdGVwKTtcbiAgICAgIH0pO1xuXG4gICAgICBjdHJsLmFwcGVuZChtaW51c0J0biwgc2xpZGVyLCBwbHVzQnRuKTtcbiAgICAgIHJvdy5hcHBlbmQoaGVhZCwgY3RybCk7XG4gICAgICB0aGlzLmNvbnRyb2xzTGlzdC5hcHBlbmRDaGlsZChyb3cpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3luY0FuYWx5c2lzKCk6IHZvaWQge1xuICAgIGNvbnN0IGEgPSB0aGlzLnNjZW5lLmFuYWx5c2lzO1xuICAgIGlmICghYSkgcmV0dXJuO1xuXG4gICAgdGhpcy5waWxsQ2hlY2twb2ludHMudGV4dENvbnRlbnQgPSBgXHUyNjA1ICR7YS5jaGVja3BvaW50c0hpdENvdW50fS8ke2EuY2hlY2twb2ludHNUb3RhbH1gO1xuICAgIHRoaXMucGlsbENoZWNrcG9pbnRzLmNsYXNzTmFtZSA9IGBwaWxsICR7YS5jaGVja3BvaW50c0hpdENvdW50ID09PSBhLmNoZWNrcG9pbnRzVG90YWwgPyAnb2snIDogJyd9YDtcblxuICAgIHRoaXMucGlsbENyb3NzaW5ncy50ZXh0Q29udGVudCA9IGBcdTI3MjYgJHthLnNhZmVDcm9zc2luZ3NDb3VudH0gU2FmZWA7XG4gICAgdGhpcy5waWxsQ3Jvc3NpbmdzLmNsYXNzTmFtZSA9IGBwaWxsICR7YS5zYWZlQ3Jvc3NpbmdzQ291bnQgPj0gdGhpcy5zY2VuZS5sZXZlbC5taW5TYWZlQ3Jvc3NpbmdzID8gJ2dvbGQnIDogJyd9YDtcblxuICAgIGlmIChhLmNvbGxpc2lvbnMubGVuZ3RoID4gMCkge1xuICAgICAgdGhpcy5waWxsQ29sbGlzaW9ucy50ZXh0Q29udGVudCA9IGBcdTI2QTAgJHthLmNvbGxpc2lvbnMubGVuZ3RofSBDb2xsaXNpb24ke2EuY29sbGlzaW9ucy5sZW5ndGggPiAxID8gJ3MnIDogJyd9YDtcbiAgICAgIHRoaXMucGlsbENvbGxpc2lvbnMuY2xhc3NOYW1lID0gJ3BpbGwgZGFuZ2VyJztcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5waWxsQ29sbGlzaW9ucy50ZXh0Q29udGVudCA9ICdcdTI3MTMgMCBDb2xsaXNpb25zJztcbiAgICAgIHRoaXMucGlsbENvbGxpc2lvbnMuY2xhc3NOYW1lID0gJ3BpbGwgb2snO1xuICAgIH1cblxuICAgIHRoaXMucGlsbE11bHRpcGxpZXIudGV4dENvbnRlbnQgPSBgXHUwMEQ3JHthLm11bHRpcGxpZXIudG9GaXhlZCgyKX1gO1xuICAgIHRoaXMuc2NvcmVSZWFkb3V0LnRleHRDb250ZW50ID0gYFNDT1JFICR7dGhpcy5zY2VuZS5zY29yZS50b0xvY2FsZVN0cmluZygpfWA7XG5cbiAgICAvLyBSZW5kZXIgc2NydWJiZXIgdGltZWxpbmUgbWFya2VycyAod2luZCBndXN0cywgY29sbGlzaW9ucywgc2FmZSBjcm9zc2luZ3MpXG4gICAgdGhpcy5zY3J1YmJlck1hcmtlcnMuaW5uZXJIVE1MID0gJyc7XG4gICAgY29uc3QgZHVyID0gdGhpcy5zY2VuZS5sZXZlbC5kdXJhdGlvbjtcblxuICAgIGZvciAoY29uc3QgZ3VzdCBvZiB0aGlzLnNjZW5lLmxldmVsLndpbmRHdXN0cykge1xuICAgICAgY29uc3QgYmFuZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgYmFuZC5jbGFzc05hbWUgPSAnd2luZC1iYW5kJztcbiAgICAgIGNvbnN0IGxlZnRQY3QgPSAoZ3VzdC5zdGFydFQgLyBkdXIpICogMTAwO1xuICAgICAgY29uc3Qgd2lkdGhQY3QgPSAoKGd1c3QuZW5kVCAtIGd1c3Quc3RhcnRUKSAvIGR1cikgKiAxMDA7XG4gICAgICBiYW5kLnN0eWxlLmxlZnQgPSBgJHtsZWZ0UGN0fSVgO1xuICAgICAgYmFuZC5zdHlsZS53aWR0aCA9IGAke3dpZHRoUGN0fSVgO1xuICAgICAgdGhpcy5zY3J1YmJlck1hcmtlcnMuYXBwZW5kQ2hpbGQoYmFuZCk7XG4gICAgfVxuXG4gICAgZm9yIChjb25zdCBjciBvZiBhLmNyb3NzaW5ncykge1xuICAgICAgaWYgKGNyLmlzQ29sbGlzaW9uKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IG1rID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBtay5jbGFzc05hbWUgPSAndC1tYXJrZXIgc2FmZSc7XG4gICAgICBtay5zdHlsZS5sZWZ0ID0gYCR7KE1hdGgubWF4KGNyLnRBLCBjci50QikgLyBkdXIpICogMTAwfSVgO1xuICAgICAgdGhpcy5zY3J1YmJlck1hcmtlcnMuYXBwZW5kQ2hpbGQobWspO1xuICAgIH1cblxuICAgIGZvciAoY29uc3QgY29sIG9mIGEuY29sbGlzaW9ucykge1xuICAgICAgY29uc3QgbWsgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIG1rLmNsYXNzTmFtZSA9ICd0LW1hcmtlciBjb2xsaXNpb24nO1xuICAgICAgbWsuc3R5bGUubGVmdCA9IGAkeyhjb2wudCAvIGR1cikgKiAxMDB9JWA7XG4gICAgICB0aGlzLnNjcnViYmVyTWFya2Vycy5hcHBlbmRDaGlsZChtayk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzaG93UmVzdWx0TW9kYWwocGF5bG9hZDogU2hvd1Jlc3VsdFBheWxvYWQpOiB2b2lkIHtcbiAgICB0aGlzLmxhc3RSZXN1bHRXb24gPSBwYXlsb2FkLndvbjtcbiAgICB0aGlzLnJlc3VsdE92ZXJsYXkuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG5cbiAgICBpZiAocGF5bG9hZC53b24pIHtcbiAgICAgIHRoaXMucmVzdWx0Q2FyZC5jbGFzc0xpc3QucmVtb3ZlKCdjb2xsaXNpb24tY2FyZCcpO1xuICAgICAgdGhpcy5yZXN1bHRIZWFkaW5nLnRleHRDb250ZW50ID1cbiAgICAgICAgdGhpcy5zY2VuZS5sZXZlbEluZGV4ID09PSBMRVZFTFMubGVuZ3RoIC0gMSA/ICdGSU5BTEUgQ09NUExFVEUhJyA6ICdTSE9XIFNZTkNFRCEnO1xuICAgICAgdGhpcy5yZXN1bHRIZWFkaW5nLmNsYXNzTmFtZSA9ICdyZXN1bHQtaGVhZGluZyB3aW4nO1xuICAgICAgdGhpcy5yZXN1bHRTdGFycy50ZXh0Q29udGVudCA9ICdcdTI2MDUnLnJlcGVhdChwYXlsb2FkLnN0YXJzKSArICdcdTI2MDYnLnJlcGVhdCgzIC0gcGF5bG9hZC5zdGFycyk7XG4gICAgICB0aGlzLnJlc3VsdEJvZHkudGV4dENvbnRlbnQgPSBgWmVybyB0aW1lc3RhbXAgY29sbGlzaW9ucyEgRXZlcnkgY2xlYW4gc2Vjb25kIG9mIHNlcGFyYXRpb24gYW1wbGlmaWVkIHlvdXIgY2hvcmVvZ3JhcGh5IHNjb3JlLmA7XG5cbiAgICAgIC8vIFVwZGF0ZSBzYXZlIHByb2dyZXNzXG4gICAgICBjb25zdCBsdmxJZCA9IHRoaXMuc2NlbmUubGV2ZWwuaWQ7XG4gICAgICB0aGlzLnNhdmUudW5sb2NrZWRMZXZlbCA9IE1hdGgubWF4KHRoaXMuc2F2ZS51bmxvY2tlZExldmVsLCBNYXRoLm1pbihMRVZFTFMubGVuZ3RoIC0gMSwgdGhpcy5zY2VuZS5sZXZlbEluZGV4ICsgMSkpO1xuICAgICAgdGhpcy5zYXZlLmxldmVsQmVzdFNjb3Jlc1tsdmxJZF0gPSBNYXRoLm1heCh0aGlzLnNhdmUubGV2ZWxCZXN0U2NvcmVzW2x2bElkXSA/PyAwLCBwYXlsb2FkLnNjb3JlKTtcbiAgICAgIHRoaXMuc2F2ZS5sZXZlbFN0YXJzW2x2bElkXSA9IE1hdGgubWF4KHRoaXMuc2F2ZS5sZXZlbFN0YXJzW2x2bElkXSA/PyAwLCBwYXlsb2FkLnN0YXJzKTtcbiAgICAgIHRoaXMuc2F2ZS5oaWdoU2NvcmUgPSBNYXRoLm1heCh0aGlzLnNhdmUuaGlnaFNjb3JlLCB0aGlzLnNjZW5lLnNjb3JlLCBwYXlsb2FkLnNjb3JlKTtcbiAgICAgIHRoaXMub25TYXZlQ2hhbmdlZCgpO1xuICAgICAgdGhpcy5zeW5jTGV2ZWxIZWFkZXIoKTtcblxuICAgICAgdGhpcy5yZXN1bHRTZWNvbmRhcnlCdG4udGV4dENvbnRlbnQgPSAnUkVQTEFZJztcbiAgICAgIHRoaXMucmVzdWx0UHJpbWFyeUJ0bi50ZXh0Q29udGVudCA9XG4gICAgICAgIHRoaXMuc2NlbmUubGV2ZWxJbmRleCA8IExFVkVMUy5sZW5ndGggLSAxID8gJ05FWFQgU0hPVycgOiAnRlJFRSBQTEFZJztcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5yZXN1bHRDYXJkLmNsYXNzTGlzdC5hZGQoJ2NvbGxpc2lvbi1jYXJkJyk7XG4gICAgICB0aGlzLnJlc3VsdEhlYWRpbmcudGV4dENvbnRlbnQgPSBwYXlsb2FkLmNvbGxpc2lvblQgIT09IHVuZGVmaW5lZCA/ICdDT0xMSVNJT04gREVURUNURUQhJyA6ICdTSE9XIElOQ09NUExFVEUnO1xuICAgICAgdGhpcy5yZXN1bHRIZWFkaW5nLmNsYXNzTmFtZSA9ICdyZXN1bHQtaGVhZGluZyBmYWlsJztcbiAgICAgIHRoaXMucmVzdWx0U3RhcnMudGV4dENvbnRlbnQgPSAnXHUyNzE1JztcbiAgICAgIHRoaXMucmVzdWx0Qm9keS50ZXh0Q29udGVudCA9IHBheWxvYWQucmVhc29uID8/ICdUdW5lIHlvdXIgcGFyYW1ldHJpYyBlcXVhdGlvbnMgYW5kIHRyeSBhZ2Fpbi4nO1xuXG4gICAgICB0aGlzLnJlc3VsdFNlY29uZGFyeUJ0bi50ZXh0Q29udGVudCA9ICdSRVNFVCc7XG4gICAgICB0aGlzLnJlc3VsdFByaW1hcnlCdG4udGV4dENvbnRlbnQgPSAnUkUtVFVORSc7XG4gICAgfVxuXG4gICAgdGhpcy5zdGF0Q3Jvc3NpbmdzLnRleHRDb250ZW50ID0gYCR7cGF5bG9hZC5zYWZlQ3Jvc3NpbmdzfWA7XG4gICAgdGhpcy5zdGF0TXVsdC50ZXh0Q29udGVudCA9IGBcdTAwRDcke3BheWxvYWQubXVsdGlwbGllci50b0ZpeGVkKDIpfWA7XG4gICAgdGhpcy5zdGF0U2NvcmUudGV4dENvbnRlbnQgPSBwYXlsb2FkLnNjb3JlLnRvTG9jYWxlU3RyaW5nKCk7XG4gICAgdGhpcy5zY29yZVJlYWRvdXQudGV4dENvbnRlbnQgPSBgU0NPUkUgJHt0aGlzLnNjZW5lLnNjb3JlLnRvTG9jYWxlU3RyaW5nKCl9YDtcbiAgfVxufVxuIiwgImltcG9ydCB7IGxvYWRTdGF0ZSwgcmVnaXN0ZXJBdXRvU2F2ZSwgc2F2ZVN0YXRlIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5pbXBvcnQgeyBTYXZlRGF0YSB9IGZyb20gJy4uL3R5cGVzJztcblxuY29uc3QgU0FWRV9LRVkgPSAnbGlzc2Fqb3VzX3NreV9zeW5jX3NhdmVfdjEnO1xuY29uc3QgSElHSF9TQ09SRV9LRVkgPSAnaGlnaF9zY29yZSc7XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX1NBVkU6IFNhdmVEYXRhID0ge1xuICBzY2hlbWFWZXJzaW9uOiAxLFxuICBoaWdoU2NvcmU6IDAsXG4gIHVubG9ja2VkTGV2ZWw6IDAsXG4gIGxldmVsQmVzdFNjb3Jlczoge30sXG4gIGxldmVsU3RhcnM6IHt9LFxuICBtdXRlZDogZmFsc2UsXG59O1xuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFBsYXllclNhdmUoKTogUHJvbWlzZTxTYXZlRGF0YT4ge1xuICBjb25zdCByYXcgPSBhd2FpdCBsb2FkU3RhdGU8UGFydGlhbDxTYXZlRGF0YT4gfCBudWxsPihTQVZFX0tFWSwgbnVsbCk7XG4gIGNvbnN0IHJhd0hpZ2ggPSBhd2FpdCBsb2FkU3RhdGU8bnVtYmVyPihISUdIX1NDT1JFX0tFWSwgMCk7XG4gIGlmICghcmF3IHx8IHR5cGVvZiByYXcgIT09ICdvYmplY3QnKSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIC4uLkRFRkFVTFRfU0FWRSxcbiAgICAgIGhpZ2hTY29yZTogTnVtYmVyLmlzRmluaXRlKHJhd0hpZ2gpID8gTWF0aC5tYXgoMCwgcmF3SGlnaCkgOiAwLFxuICAgICAgbGV2ZWxCZXN0U2NvcmVzOiB7fSxcbiAgICAgIGxldmVsU3RhcnM6IHt9LFxuICAgIH07XG4gIH1cblxuICBjb25zdCBiZXN0SGlnaCA9IE1hdGgubWF4KFxuICAgIE51bWJlci5pc0Zpbml0ZShyYXcuaGlnaFNjb3JlKSA/IChyYXcuaGlnaFNjb3JlIGFzIG51bWJlcikgOiAwLFxuICAgIE51bWJlci5pc0Zpbml0ZShyYXdIaWdoKSA/IHJhd0hpZ2ggOiAwLFxuICApO1xuXG4gIHJldHVybiB7XG4gICAgc2NoZW1hVmVyc2lvbjogMSxcbiAgICBoaWdoU2NvcmU6IGJlc3RIaWdoLFxuICAgIHVubG9ja2VkTGV2ZWw6IE51bWJlci5pc0Zpbml0ZShyYXcudW5sb2NrZWRMZXZlbClcbiAgICAgID8gTWF0aC5tYXgoMCwgTWF0aC5mbG9vcihyYXcudW5sb2NrZWRMZXZlbCBhcyBudW1iZXIpKVxuICAgICAgOiAwLFxuICAgIGxldmVsQmVzdFNjb3JlczpcbiAgICAgIHJhdy5sZXZlbEJlc3RTY29yZXMgJiYgdHlwZW9mIHJhdy5sZXZlbEJlc3RTY29yZXMgPT09ICdvYmplY3QnXG4gICAgICAgID8geyAuLi5yYXcubGV2ZWxCZXN0U2NvcmVzIH1cbiAgICAgICAgOiB7fSxcbiAgICBsZXZlbFN0YXJzOlxuICAgICAgcmF3LmxldmVsU3RhcnMgJiYgdHlwZW9mIHJhdy5sZXZlbFN0YXJzID09PSAnb2JqZWN0J1xuICAgICAgICA/IHsgLi4ucmF3LmxldmVsU3RhcnMgfVxuICAgICAgICA6IHt9LFxuICAgIG11dGVkOiBCb29sZWFuKHJhdy5tdXRlZCksXG4gIH07XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBwZXJzaXN0UGxheWVyU2F2ZShkYXRhOiBTYXZlRGF0YSk6IFByb21pc2U8dm9pZD4ge1xuICBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgc2F2ZVN0YXRlKFNBVkVfS0VZLCBkYXRhKSxcbiAgICBzYXZlU3RhdGUoSElHSF9TQ09SRV9LRVksIGRhdGEuaGlnaFNjb3JlKSxcbiAgXSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBiaW5kQXV0b1NhdmUoZ2V0U25hcHNob3Q6ICgpID0+IFNhdmVEYXRhKTogKCkgPT4gdm9pZCB7XG4gIHJldHVybiByZWdpc3RlckF1dG9TYXZlKCgpID0+IHtcbiAgICBjb25zdCBzbmFwID0gZ2V0U25hcHNob3QoKTtcbiAgICByZXR1cm4ge1xuICAgICAgW1NBVkVfS0VZXTogc25hcCxcbiAgICAgIFtISUdIX1NDT1JFX0tFWV06IHNuYXAuaGlnaFNjb3JlLFxuICAgIH07XG4gIH0sIHsgaW50ZXJ2YWxNczogMTIwMDAgfSk7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQSxhQUFPLFVBQVUsV0FBVztBQUFBO0FBQUE7OztBQ0E1QjtBQUFBO0FBQUE7QUFFQSxVQUFJLE1BQU0sT0FBTyxVQUFVO0FBQTNCLFVBQ0ksU0FBUztBQVNiLGVBQVMsU0FBUztBQUFBLE1BQUM7QUFTbkIsVUFBSSxPQUFPLFFBQVE7QUFDakIsZUFBTyxZQUFZLHVCQUFPLE9BQU8sSUFBSTtBQU1yQyxZQUFJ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
