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

  // ../tmp/pf-build-phaser-shim-BnfHy4/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-BnfHy4/phaser-global-shim.cjs"(exports, module) {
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

  // src/levels.ts
  var SECTORS = [
    {
      index: 0,
      code: "SECTOR 1 / 4",
      name: "Midtown Spine",
      subtitle: "Align the 3-junction green wave along Central Ave to clear rush-hour queues.",
      worldWidth: 1120,
      worldHeight: 560,
      cycleDuration: 12,
      targetPph: 3600,
      targetRating: 75,
      stabilizeSeconds: 10,
      maxBusLanes: 2,
      maxRoundabouts: 1,
      gridlockThreshold: 9,
      junctions: [
        {
          id: "J1",
          label: "J1 \xB7 Central & 1st",
          x: 260,
          y: 280,
          initialOffset: 0,
          initialEwSplit: 0.45,
          initialMode: "signal",
          nsDemand: 0.22,
          nsBusRatio: 0.08,
          idealWaveNote: "Anchor junction: Try 0s offset & 60% E-W split."
        },
        {
          id: "J2",
          label: "J2 \xB7 Central & 2nd",
          x: 560,
          y: 280,
          initialOffset: 7,
          initialEwSplit: 0.4,
          initialMode: "signal",
          nsDemand: 0.28,
          nsBusRatio: 0.1,
          idealWaveNote: "300px east of J1 (~2s\u20133s travel). Sync offset +2s from J1."
        },
        {
          id: "J3",
          label: "J3 \xB7 Central & 3rd",
          x: 860,
          y: 280,
          initialOffset: 1,
          initialEwSplit: 0.45,
          initialMode: "signal",
          nsDemand: 0.22,
          nsBusRatio: 0.08,
          idealWaveNote: "300px east of J2 (~2s\u20133s travel). Sync offset +2s from J2."
        }
      ],
      segments: [
        { id: "S1", label: "BRT J1\u2013J2", fromId: "J1", toId: "J2", axis: "H", initialBusLane: false },
        { id: "S2", label: "BRT J2\u2013J3", fromId: "J2", toId: "J3", axis: "H", initialBusLane: false }
      ],
      corridors: [
        {
          id: "C_MAIN",
          axis: "H",
          coord: 280,
          junctionIds: ["J1", "J2", "J3"],
          demandForward: 0.56,
          demandBackward: 0.46,
          busRatio: 0.24
        }
      ]
    },
    {
      index: 1,
      code: "SECTOR 2 / 4",
      name: "Crosstown Express",
      subtitle: "Heavy commuter bus demand is trapped behind cars. Activate Dedicated Bus Lanes and sync 4 junctions.",
      worldWidth: 1240,
      worldHeight: 560,
      cycleDuration: 12,
      targetPph: 5e3,
      targetRating: 78,
      stabilizeSeconds: 12,
      maxBusLanes: 3,
      maxRoundabouts: 1,
      gridlockThreshold: 9,
      junctions: [
        {
          id: "J1",
          label: "J1 \xB7 Market & West",
          x: 200,
          y: 280,
          initialOffset: 0,
          initialEwSplit: 0.45,
          initialMode: "signal",
          nsDemand: 0.24,
          nsBusRatio: 0.1,
          idealWaveNote: "Corridor entry: Keep 0s offset & 60%+ E-W green."
        },
        {
          id: "J2",
          label: "J2 \xB7 Market & Plaza",
          x: 480,
          y: 280,
          initialOffset: 6,
          initialEwSplit: 0.35,
          initialMode: "signal",
          nsDemand: 0.36,
          nsBusRatio: 0.12,
          idealWaveNote: "Heavy cross-street! Sync +2s or convert to Roundabout."
        },
        {
          id: "J3",
          label: "J3 \xB7 Market & Civic",
          x: 760,
          y: 280,
          initialOffset: 10,
          initialEwSplit: 0.4,
          initialMode: "signal",
          nsDemand: 0.32,
          nsBusRatio: 0.12,
          idealWaveNote: "280px east of J2. Sync +2s from J2 & enable BRT."
        },
        {
          id: "J4",
          label: "J4 \xB7 Market & East",
          x: 1040,
          y: 280,
          initialOffset: 2,
          initialEwSplit: 0.45,
          initialMode: "signal",
          nsDemand: 0.24,
          nsBusRatio: 0.1,
          idealWaveNote: "Final wave gate: Sync +2s from J3 for full express flow."
        }
      ],
      segments: [
        { id: "S1", label: "BRT J1\u2013J2", fromId: "J1", toId: "J2", axis: "H", initialBusLane: false },
        { id: "S2", label: "BRT J2\u2013J3", fromId: "J2", toId: "J3", axis: "H", initialBusLane: false },
        { id: "S3", label: "BRT J3\u2013J4", fromId: "J3", toId: "J4", axis: "H", initialBusLane: false }
      ],
      corridors: [
        {
          id: "C_MAIN",
          axis: "H",
          coord: 280,
          junctionIds: ["J1", "J2", "J3", "J4"],
          demandForward: 0.72,
          demandBackward: 0.62,
          busRatio: 0.3
        }
      ]
    },
    {
      index: 2,
      code: "SECTOR 3 / 4",
      name: "Civic Plaza Grid",
      subtitle: "Chaotic 2\xD72 downtown arterial grid! Convert high-conflict cross junctions into Roundabouts.",
      worldWidth: 1120,
      worldHeight: 620,
      cycleDuration: 12,
      targetPph: 6800,
      targetRating: 78,
      stabilizeSeconds: 13,
      maxBusLanes: 2,
      maxRoundabouts: 2,
      gridlockThreshold: 10,
      junctions: [
        {
          id: "J1",
          label: "J1 \xB7 North & Oak",
          x: 360,
          y: 205,
          initialOffset: 0,
          initialEwSplit: 0.45,
          initialMode: "signal",
          nsDemand: 0.34,
          nsBusRatio: 0.16,
          idealWaveNote: "NW Hub: High N-S & E-W conflict. Great Roundabout candidate."
        },
        {
          id: "J2",
          label: "J2 \xB7 North & Pine",
          x: 760,
          y: 205,
          initialOffset: 6,
          initialEwSplit: 0.4,
          initialMode: "signal",
          nsDemand: 0.32,
          nsBusRatio: 0.16,
          idealWaveNote: "400px east of J1 (~3s travel). Sync +3s from J1."
        },
        {
          id: "J3",
          label: "J3 \xB7 South & Oak",
          x: 360,
          y: 415,
          initialOffset: 7,
          initialEwSplit: 0.4,
          initialMode: "signal",
          nsDemand: 0.34,
          nsBusRatio: 0.16,
          idealWaveNote: "SW Hub: Balance 50/50 split or upgrade to Turbo Roundabout."
        },
        {
          id: "J4",
          label: "J4 \xB7 South & Pine",
          x: 760,
          y: 415,
          initialOffset: 1,
          initialEwSplit: 0.45,
          initialMode: "signal",
          nsDemand: 0.32,
          nsBusRatio: 0.16,
          idealWaveNote: "400px east of J3 (~3s travel). Sync +3s from J3."
        }
      ],
      segments: [
        { id: "S1", label: "BRT North", fromId: "J1", toId: "J2", axis: "H", initialBusLane: false },
        { id: "S2", label: "BRT South", fromId: "J3", toId: "J4", axis: "H", initialBusLane: false }
      ],
      corridors: [
        {
          id: "C_NORTH",
          axis: "H",
          coord: 205,
          junctionIds: ["J1", "J2"],
          demandForward: 0.54,
          demandBackward: 0.48,
          busRatio: 0.28
        },
        {
          id: "C_SOUTH",
          axis: "H",
          coord: 415,
          junctionIds: ["J3", "J4"],
          demandForward: 0.54,
          demandBackward: 0.48,
          busRatio: 0.28
        }
      ]
    },
    {
      index: 3,
      code: "SECTOR 4 / 4",
      name: "Metro Nexus Rush",
      subtitle: "Six interlocking 4-way downtown junctions at peak rush hour. Combine Green Waves, BRT & Turbo Roundabouts.",
      worldWidth: 1240,
      worldHeight: 620,
      cycleDuration: 12,
      targetPph: 9e3,
      targetRating: 80,
      stabilizeSeconds: 14,
      maxBusLanes: 4,
      maxRoundabouts: 3,
      gridlockThreshold: 10,
      junctions: [
        {
          id: "J1",
          label: "J1 \xB7 Uptown West",
          x: 280,
          y: 205,
          initialOffset: 0,
          initialEwSplit: 0.45,
          initialMode: "signal",
          nsDemand: 0.28,
          nsBusRatio: 0.15,
          idealWaveNote: "North Corridor anchor: 0s offset, 60% E-W."
        },
        {
          id: "J2",
          label: "J2 \xB7 Uptown Core",
          x: 620,
          y: 205,
          initialOffset: 7,
          initialEwSplit: 0.35,
          initialMode: "signal",
          nsDemand: 0.4,
          nsBusRatio: 0.18,
          idealWaveNote: "Primary northern bottleneck! Turbo Roundabout shines here."
        },
        {
          id: "J3",
          label: "J3 \xB7 Uptown East",
          x: 960,
          y: 205,
          initialOffset: 2,
          initialEwSplit: 0.45,
          initialMode: "signal",
          nsDemand: 0.28,
          nsBusRatio: 0.15,
          idealWaveNote: "340px east of J2 (~3s travel). Sync offset +3s."
        },
        {
          id: "J4",
          label: "J4 \xB7 Midtown West",
          x: 280,
          y: 415,
          initialOffset: 5,
          initialEwSplit: 0.45,
          initialMode: "signal",
          nsDemand: 0.28,
          nsBusRatio: 0.15,
          idealWaveNote: "South Corridor anchor: 0s offset, 60% E-W."
        },
        {
          id: "J5",
          label: "J5 \xB7 Midtown Core",
          x: 620,
          y: 415,
          initialOffset: 11,
          initialEwSplit: 0.35,
          initialMode: "signal",
          nsDemand: 0.4,
          nsBusRatio: 0.18,
          idealWaveNote: "Primary southern bottleneck! Convert to Roundabout."
        },
        {
          id: "J6",
          label: "J6 \xB7 Midtown East",
          x: 960,
          y: 415,
          initialOffset: 4,
          initialEwSplit: 0.45,
          initialMode: "signal",
          nsDemand: 0.28,
          nsBusRatio: 0.15,
          idealWaveNote: "340px east of J5 (~3s travel). Sync offset +3s."
        }
      ],
      segments: [
        { id: "S1", label: "BRT N1\u20132", fromId: "J1", toId: "J2", axis: "H", initialBusLane: false },
        { id: "S2", label: "BRT N2\u20133", fromId: "J2", toId: "J3", axis: "H", initialBusLane: false },
        { id: "S3", label: "BRT S4\u20135", fromId: "J4", toId: "J5", axis: "H", initialBusLane: false },
        { id: "S4", label: "BRT S5\u20136", fromId: "J5", toId: "J6", axis: "H", initialBusLane: false }
      ],
      corridors: [
        {
          id: "C_NORTH",
          axis: "H",
          coord: 205,
          junctionIds: ["J1", "J2", "J3"],
          demandForward: 0.62,
          demandBackward: 0.54,
          busRatio: 0.3
        },
        {
          id: "C_SOUTH",
          axis: "H",
          coord: 415,
          junctionIds: ["J4", "J5", "J6"],
          demandForward: 0.62,
          demandBackward: 0.54,
          busRatio: 0.3
        }
      ]
    }
  ];

  // src/simulation.ts
  var YELLOW_DURATION = 1.1;
  var LANE_OFFSET_CAR = 14;
  var LANE_OFFSET_BRT = 31;
  var CAR_SPEED = 135;
  var BUS_SPEED = 118;
  var BUS_BRT_SPEED = 158;
  var PPH_SCALE = 780;
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var TrafficSimulation = class {
    events = new eventemitter3_default();
    screen = "title";
    sectorIndex = 0;
    sector = SECTORS[0];
    junctions = [];
    segments = [];
    vehicles = [];
    pulses = [];
    selectedJunctionId = "J1";
    simTime = 0;
    paused = false;
    speedMult = 1;
    pph = 0;
    peakPph = 0;
    paxPerLaneMin = 0;
    busPaxShare = 0;
    rating = 85;
    stabilizeProgress = 0;
    gridlockCount = 0;
    bottleneckJunctionId = null;
    rng = mulberry32(101);
    nextVehicleId = 1;
    nextPulseId = 1;
    spawnAccumulators = /* @__PURE__ */ new Map();
    exitRecords = [];
    junctionRecords = [];
    flushTimers = /* @__PURE__ */ new Map();
    prevPhases = /* @__PURE__ */ new Map();
    prevGridlockSet = /* @__PURE__ */ new Set();
    uiEmitAccum = 0;
    constructor() {
      this.loadSector(0, "title");
    }
    loadSector(index, nextScreen = "playing") {
      const clamped = Math.max(0, Math.min(SECTORS.length - 1, index));
      this.sectorIndex = clamped;
      this.sector = SECTORS[clamped];
      this.screen = nextScreen;
      this.simTime = 0;
      this.paused = false;
      this.rng = mulberry32(1337 + clamped * 97);
      this.nextVehicleId = 1;
      this.nextPulseId = 1;
      this.spawnAccumulators.clear();
      this.exitRecords = [];
      this.junctionRecords = [];
      this.flushTimers.clear();
      this.prevPhases.clear();
      this.prevGridlockSet.clear();
      this.pph = 0;
      this.peakPph = 0;
      this.paxPerLaneMin = 0;
      this.busPaxShare = 0;
      this.rating = 86;
      this.stabilizeProgress = 0;
      this.gridlockCount = 0;
      this.bottleneckJunctionId = null;
      this.junctions = this.sector.junctions.map((jc) => ({
        id: jc.id,
        label: jc.label,
        x: jc.x,
        y: jc.y,
        mode: jc.initialMode,
        offset: jc.initialOffset,
        ewSplit: jc.initialEwSplit,
        phase: "EW_GREEN",
        phaseProgress: 0,
        queueCount: 0,
        queueEw: 0,
        queueNs: 0,
        gridlocked: false,
        gridlockTimer: 0,
        isBottleneck: false,
        paxPerLaneMin: 0,
        clearedPaxWindow: 0,
        roundaboutCooldown: 0,
        idealWaveNote: jc.idealWaveNote
      }));
      const jMap = new Map(this.junctions.map((j) => [j.id, j]));
      this.segments = this.sector.segments.map((sc) => {
        const a = jMap.get(sc.fromId);
        const b = jMap.get(sc.toId);
        return {
          id: sc.id,
          label: sc.label,
          fromId: sc.fromId,
          toId: sc.toId,
          axis: sc.axis,
          busLane: sc.initialBusLane,
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y
        };
      });
      this.vehicles = [];
      this.pulses = [];
      this.selectedJunctionId = this.junctions[0]?.id ?? "J1";
      this.updateSignals(0);
      for (let i = 0; i < 150; i++) {
        this.stepFixed(1 / 15, true);
      }
      this.rating = 84;
      this.stabilizeProgress = 0;
      this.peakPph = this.pph;
      this.events.emit("sectorLoaded", this.getSnapshot());
    }
    startGame() {
      if (this.screen === "title") {
        this.screen = "playing";
        this.rating = 86;
        this.stabilizeProgress = 0;
        this.events.emit("stateChanged", this.getSnapshot());
      }
    }
    selectJunction(id) {
      if (this.junctions.some((j) => j.id === id)) {
        this.selectedJunctionId = id;
        this.events.emit("selectionChanged", id);
      }
    }
    getJunction(id) {
      return this.junctions.find((j) => j.id === id);
    }
    getUsedBusLanes() {
      return this.segments.filter((s) => s.busLane).length;
    }
    getUsedRoundabouts() {
      return this.junctions.filter((j) => j.mode !== "signal").length;
    }
    setJunctionOffset(id, offset) {
      const j = this.getJunction(id);
      if (!j) return;
      const cycle = this.sector.cycleDuration;
      j.offset = (Math.round(offset) % cycle + cycle) % cycle;
      this.grantReliefIfGridlocked(j);
      this.events.emit("configChanged", this.getSnapshot());
    }
    setJunctionSplit(id, ewSplit) {
      const j = this.getJunction(id);
      if (!j) return;
      j.ewSplit = Math.max(0.3, Math.min(0.75, Math.round(ewSplit * 20) / 20));
      this.grantReliefIfGridlocked(j);
      this.events.emit("configChanged", this.getSnapshot());
    }
    setJunctionMode(id, mode) {
      const j = this.getJunction(id);
      if (!j || j.mode === mode) return false;
      const currentlyRoundabout = j.mode !== "signal";
      const targetRoundabout = mode !== "signal";
      if (!currentlyRoundabout && targetRoundabout) {
        if (this.getUsedRoundabouts() >= this.sector.maxRoundabouts) {
          return false;
        }
      }
      j.mode = mode;
      this.grantReliefIfGridlocked(j);
      this.events.emit("configChanged", this.getSnapshot());
      return true;
    }
    toggleBusLane(segId) {
      const seg = this.segments.find((s) => s.id === segId);
      if (!seg) return false;
      if (!seg.busLane && this.getUsedBusLanes() >= this.sector.maxBusLanes) {
        return false;
      }
      seg.busLane = !seg.busLane;
      if (seg.busLane) {
        const a = this.getJunction(seg.fromId);
        const b = this.getJunction(seg.toId);
        if (a) this.grantReliefIfGridlocked(a);
        if (b) this.grantReliefIfGridlocked(b);
      }
      this.events.emit("configChanged", this.getSnapshot());
      return true;
    }
    grantReliefIfGridlocked(j) {
      if (j.gridlocked) {
        j.gridlocked = false;
        j.gridlockTimer = 0;
        this.flushTimers.set(j.id, 4.5);
      }
    }
    step(dtSeconds) {
      if (this.paused) return;
      if (this.screen === "clear" || this.screen === "gameover") return;
      const clamped = Math.min(dtSeconds, 0.1) * this.speedMult;
      const fixedDt = 1 / 60;
      let remaining = clamped;
      while (remaining > 1e-6) {
        const slice = Math.min(remaining, fixedDt);
        this.stepFixed(slice, this.screen === "title");
        remaining -= slice;
      }
      this.uiEmitAccum += dtSeconds;
      if (this.uiEmitAccum >= 0.12) {
        this.uiEmitAccum = 0;
        this.events.emit("tick", this.getSnapshot());
      }
    }
    /** Deterministic headless advance for automated playtesting (`window.game.sim`) */
    sim(seconds) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        if (this.screen === "clear" || this.screen === "gameover") break;
        this.stepFixed(dt, this.screen === "title");
      }
      this.events.emit("tick", this.getSnapshot());
    }
    stepFixed(dt, demoMode) {
      this.simTime += dt;
      for (const [id, t] of this.flushTimers.entries()) {
        if (t <= dt) this.flushTimers.delete(id);
        else this.flushTimers.set(id, t - dt);
      }
      this.updateSignals(dt);
      this.spawnVehicles(dt);
      this.updateVehicles(dt, demoMode);
      this.updateQueuesAndMetrics(dt, demoMode);
      this.updatePulses(dt);
    }
    updateSignals(dt) {
      const cycle = this.sector.cycleDuration;
      for (const j of this.junctions) {
        if (j.roundaboutCooldown > 0) {
          j.roundaboutCooldown = Math.max(0, j.roundaboutCooldown - dt);
        }
        const t = ((this.simTime - j.offset) % cycle + cycle) % cycle;
        const ewTotal = cycle * j.ewSplit;
        const ewGreenEnd = Math.max(1.2, ewTotal - YELLOW_DURATION);
        const nsGreenEnd = Math.max(ewTotal + 1.2, cycle - YELLOW_DURATION);
        let phase;
        let progress;
        if (t < ewGreenEnd) {
          phase = "EW_GREEN";
          progress = t / ewGreenEnd;
        } else if (t < ewTotal) {
          phase = "EW_YELLOW";
          progress = (t - ewGreenEnd) / Math.max(0.1, ewTotal - ewGreenEnd);
        } else if (t < nsGreenEnd) {
          phase = "NS_GREEN";
          progress = (t - ewTotal) / Math.max(0.1, nsGreenEnd - ewTotal);
        } else {
          phase = "NS_YELLOW";
          progress = (t - nsGreenEnd) / Math.max(0.1, cycle - nsGreenEnd);
        }
        const prev = this.prevPhases.get(j.id);
        if (prev && prev !== phase && j.mode === "signal" && this.screen === "playing") {
          if (phase === "EW_GREEN" || phase === "NS_GREEN") {
            this.events.emit("phaseTick", j.id);
          }
        }
        this.prevPhases.set(j.id, phase);
        j.phase = phase;
        j.phaseProgress = progress;
      }
    }
    spawnVehicles(dt) {
      if (this.vehicles.length > 155) return;
      const rushMult = 1.2;
      for (const c of this.sector.corridors) {
        this.trySpawnOnEdge(
          `C_${c.id}_E`,
          c.demandForward * rushMult * dt,
          () => this.spawnVehicle("E", c.coord, c.busRatio)
        );
        this.trySpawnOnEdge(
          `C_${c.id}_W`,
          c.demandBackward * rushMult * dt,
          () => this.spawnVehicle("W", c.coord, c.busRatio)
        );
      }
      const seenX = /* @__PURE__ */ new Map();
      for (const jc of this.sector.junctions) {
        const existing = seenX.get(jc.x);
        if (!existing || jc.nsDemand > existing.demand) {
          seenX.set(jc.x, { demand: jc.nsDemand, busRatio: jc.nsBusRatio });
        }
      }
      for (const [xCoord, info] of seenX.entries()) {
        this.trySpawnOnEdge(
          `V_${xCoord}_S`,
          info.demand * rushMult * dt,
          () => this.spawnVehicle("S", xCoord, info.busRatio)
        );
        this.trySpawnOnEdge(
          `V_${xCoord}_N`,
          info.demand * rushMult * dt,
          () => this.spawnVehicle("N", xCoord, info.busRatio)
        );
      }
    }
    trySpawnOnEdge(key, delta, spawner) {
      const acc = (this.spawnAccumulators.get(key) ?? this.rng() * 0.6) + delta;
      if (acc >= 1) {
        this.spawnAccumulators.set(key, acc - 1 + (this.rng() - 0.5) * 0.25);
        spawner();
      } else {
        this.spawnAccumulators.set(key, acc);
      }
    }
    spawnVehicle(dir, corridorCoord, busRatio) {
      const isBus = this.rng() < busRatio;
      const kind = isBus ? "bus" : this.rng() < 0.58 ? "sedan" : "compact";
      const passengers = isBus ? 35 : 1.35;
      const axis = dir === "E" || dir === "W" ? "H" : "V";
      const laneOffset = dir === "E" || dir === "N" ? LANE_OFFSET_CAR : -LANE_OFFSET_CAR;
      let x = 0;
      let y = 0;
      if (dir === "E") {
        x = -36;
        y = corridorCoord + laneOffset;
      } else if (dir === "W") {
        x = this.sector.worldWidth + 36;
        y = corridorCoord + laneOffset;
      } else if (dir === "S") {
        x = corridorCoord + laneOffset;
        y = -36;
      } else {
        x = corridorCoord + laneOffset;
        y = this.sector.worldHeight + 36;
      }
      for (const v of this.vehicles) {
        if (v.dir === dir && Math.abs(v.corridorCoord - corridorCoord) < 2) {
          const dist = Math.hypot(v.x - x, v.y - y);
          if (dist < 54) return;
        }
      }
      this.vehicles.push({
        id: this.nextVehicleId++,
        kind,
        passengers,
        dir,
        axis,
        corridorCoord,
        laneOffset,
        x,
        y,
        speed: isBus ? BUS_SPEED : CAR_SPEED,
        maxSpeed: isBus ? BUS_SPEED : CAR_SPEED,
        length: isBus ? 40 : 25,
        waiting: false,
        waitTime: 0,
        inBusLane: false,
        orbitingJunctionId: null,
        orbitAngle: 0,
        orbitProgress: 0,
        exited: false,
        clearedJunctionIds: /* @__PURE__ */ new Set()
      });
    }
    isInActiveBusLane(v) {
      if (v.kind !== "bus" || v.axis !== "H") return false;
      for (const seg of this.segments) {
        if (!seg.busLane || seg.axis !== "H") continue;
        if (Math.abs(seg.y1 - v.corridorCoord) > 6) continue;
        const minX = Math.min(seg.x1, seg.x2) - 95;
        const maxX = Math.max(seg.x1, seg.x2) + 95;
        if (v.x >= minX && v.x <= maxX) {
          return true;
        }
      }
      return false;
    }
    updateVehicles(dt, demoMode) {
      const w = this.sector.worldWidth;
      const h = this.sector.worldHeight;
      for (const v of this.vehicles) {
        const inBrt = this.isInActiveBusLane(v);
        v.inBusLane = inBrt;
        const targetOffset = v.dir === "E" ? inBrt ? LANE_OFFSET_BRT : LANE_OFFSET_CAR : v.dir === "W" ? inBrt ? -LANE_OFFSET_BRT : -LANE_OFFSET_CAR : v.dir === "N" ? LANE_OFFSET_CAR : -LANE_OFFSET_CAR;
        v.laneOffset += (targetOffset - v.laneOffset) * Math.min(1, dt * 10);
        v.maxSpeed = v.kind === "bus" ? inBrt ? BUS_BRT_SPEED : BUS_SPEED : CAR_SPEED;
        let targetSpeed = v.maxSpeed;
        const minGap = v.length * 0.5 + 22;
        for (const other of this.vehicles) {
          if (other.id === v.id || other.dir !== v.dir) continue;
          if (Math.abs(other.corridorCoord - v.corridorCoord) > 6) continue;
          if (Math.abs(other.laneOffset - v.laneOffset) > 10) continue;
          const aheadDist = this.signedForwardDist(v, other.x, other.y);
          if (aheadDist > 0 && aheadDist < minGap + other.length * 0.5 + 14) {
            const stopDist = minGap + other.length * 0.5;
            if (aheadDist <= stopDist) {
              targetSpeed = 0;
              break;
            } else {
              const ratio = (aheadDist - stopDist) / 14;
              targetSpeed = Math.min(targetSpeed, other.speed + (v.maxSpeed - other.speed) * ratio);
            }
          }
        }
        for (const j of this.junctions) {
          const crossDist = v.axis === "H" ? Math.abs(j.y - v.corridorCoord) : Math.abs(j.x - v.corridorCoord);
          if (crossDist > 12) continue;
          const distToCenter = this.signedForwardDist(v, j.x, j.y);
          if (distToCenter < -24 && !v.clearedJunctionIds.has(j.id)) {
            v.clearedJunctionIds.add(j.id);
            this.junctionRecords.push({
              time: this.simTime,
              pax: v.passengers,
              isBus: v.kind === "bus",
              junctionId: j.id
            });
            if (v.kind === "bus" && !demoMode) {
              this.pulses.push({
                id: this.nextPulseId++,
                x: j.x,
                y: j.y - 26,
                color: 1096065,
                text: "+35 PAX",
                age: 0,
                duration: 0.95
              });
              this.events.emit("busCleared", j.id);
            }
          }
          if (j.gridlocked && distToCenter > -36 && distToCenter < 95) {
            targetSpeed = 0;
            break;
          }
          const stopLine = j.mode === "signal" ? 45 : 50;
          if (distToCenter > stopLine - 10 && distToCenter < stopLine + 24) {
            if (j.mode === "signal") {
              const isGreen = v.axis === "H" ? j.phase === "EW_GREEN" || inBrt && j.phase === "EW_YELLOW" && j.phaseProgress < 0.5 : j.phase === "NS_GREEN";
              if (!isGreen) {
                targetSpeed = 0;
                break;
              }
            } else {
              if (j.roundaboutCooldown > 0 && !inBrt) {
                targetSpeed = 0;
                break;
              } else if (distToCenter < stopLine + 8 && j.roundaboutCooldown <= 0) {
                j.roundaboutCooldown = j.mode === "roundabout_turbo" ? 0.11 : 0.22;
              }
            }
          }
          if (j.mode !== "signal" && Math.abs(distToCenter) < 38) {
            const capBoost = j.mode === "roundabout_turbo" ? 0.92 : 0.78;
            targetSpeed = Math.min(targetSpeed, v.maxSpeed * capBoost);
          }
        }
        const accel = targetSpeed > v.speed ? 260 : 480;
        if (v.speed < targetSpeed) {
          v.speed = Math.min(targetSpeed, v.speed + accel * dt);
        } else {
          v.speed = Math.max(targetSpeed, v.speed - accel * dt);
        }
        v.waiting = v.speed < 12;
        if (v.waiting) v.waitTime += dt;
        const stepDist = v.speed * dt;
        if (v.dir === "E") {
          v.x += stepDist;
          v.y = v.corridorCoord + v.laneOffset;
        } else if (v.dir === "W") {
          v.x -= stepDist;
          v.y = v.corridorCoord + v.laneOffset;
        } else if (v.dir === "S") {
          v.y += stepDist;
          v.x = v.corridorCoord + v.laneOffset;
        } else {
          v.y -= stepDist;
          v.x = v.corridorCoord + v.laneOffset;
        }
        for (const j of this.junctions) {
          if (j.mode === "signal") continue;
          const d = Math.hypot(v.x - j.x, v.y - j.y);
          if (d < 36) {
            const bulge = Math.sin((1 - d / 36) * Math.PI) * 9;
            if (v.dir === "E") v.y += bulge;
            else if (v.dir === "W") v.y -= bulge;
            else if (v.dir === "S") v.x -= bulge;
            else v.x += bulge;
          }
        }
        if (v.x < -64 || v.x > w + 64 || v.y < -64 || v.y > h + 64) {
          v.exited = true;
          this.exitRecords.push({
            time: this.simTime,
            pax: v.passengers,
            isBus: v.kind === "bus"
          });
        }
      }
      this.vehicles = this.vehicles.filter((v) => !v.exited);
    }
    signedForwardDist(v, tx, ty) {
      if (v.dir === "E") return tx - v.x;
      if (v.dir === "W") return v.x - tx;
      if (v.dir === "S") return ty - v.y;
      return v.y - ty;
    }
    updateQueuesAndMetrics(dt, demoMode) {
      const windowSec = 10;
      const cutoff = this.simTime - windowSec;
      while (this.exitRecords.length > 0 && this.exitRecords[0].time < cutoff) {
        this.exitRecords.shift();
      }
      while (this.junctionRecords.length > 0 && this.junctionRecords[0].time < cutoff) {
        this.junctionRecords.shift();
      }
      let worstScore = -1;
      let worstId = null;
      let activeGridlocks = 0;
      for (const j of this.junctions) {
        let qEw = 0;
        let qNs = 0;
        for (const v of this.vehicles) {
          if (!v.waiting) continue;
          const crossDist = v.axis === "H" ? Math.abs(j.y - v.corridorCoord) : Math.abs(j.x - v.corridorCoord);
          if (crossDist > 12) continue;
          const d = this.signedForwardDist(v, j.x, j.y);
          if (d > 10 && d < 210) {
            if (v.axis === "H") qEw++;
            else qNs++;
          }
        }
        j.queueEw = qEw;
        j.queueNs = qNs;
        j.queueCount = qEw + qNs;
        const isFlushing = this.flushTimers.has(j.id);
        if (!demoMode && !isFlushing && j.queueCount >= this.sector.gridlockThreshold) {
          j.gridlocked = true;
          j.gridlockTimer += dt;
        } else if (j.gridlocked && j.queueCount <= Math.max(2, this.sector.gridlockThreshold - 3)) {
          j.gridlocked = false;
          j.gridlockTimer = 0;
        }
        if (j.gridlocked) {
          activeGridlocks++;
          if (!this.prevGridlockSet.has(j.id)) {
            this.prevGridlockSet.add(j.id);
            this.events.emit("gridlock", j.id);
          }
        } else {
          this.prevGridlockSet.delete(j.id);
        }
        let jPax = 0;
        for (const r of this.junctionRecords) {
          if (r.junctionId === j.id) jPax += r.pax;
        }
        j.clearedPaxWindow = jPax;
        const elapsed2 = Math.min(windowSec, Math.max(2.5, this.simTime));
        j.paxPerLaneMin = jPax / elapsed2 * (60 / 4) * 0.6;
        const pressure = j.queueCount + (j.gridlocked ? 10 : 0);
        if (pressure > worstScore && pressure >= 3) {
          worstScore = pressure;
          worstId = j.id;
        }
      }
      this.gridlockCount = activeGridlocks;
      this.bottleneckJunctionId = worstId;
      for (const j of this.junctions) {
        j.isBottleneck = j.id === worstId;
      }
      const elapsed = Math.min(windowSec, Math.max(3, this.simTime));
      let exitPax = 0;
      let exitBusPax = 0;
      for (const r of this.exitRecords) {
        exitPax += r.pax;
        if (r.isBus) exitBusPax += r.pax;
      }
      let juncPax = 0;
      let juncBusPax = 0;
      for (const r of this.junctionRecords) {
        juncPax += r.pax;
        if (r.isBus) juncBusPax += r.pax;
      }
      const effectivePax = exitPax * 0.55 + juncPax / Math.max(1, this.junctions.length) * 0.95;
      const effectiveBusPax = exitBusPax * 0.55 + juncBusPax / Math.max(1, this.junctions.length) * 0.95;
      const rawPph = effectivePax / elapsed * PPH_SCALE;
      this.pph = Math.round(this.pph + (rawPph - this.pph) * Math.min(1, dt * 3.5));
      if (!demoMode && this.pph > this.peakPph) {
        this.peakPph = this.pph;
      }
      const totalLanes = this.sector.corridors.length * 2 + this.junctions.length * 2 + this.getUsedBusLanes() * 2;
      this.paxPerLaneMin = Number((this.pph / (60 * Math.max(4, totalLanes))).toFixed(1));
      this.busPaxShare = effectivePax > 0 ? Math.round(effectiveBusPax / effectivePax * 100) : 0;
      if (demoMode) return;
      const totalQueued = this.junctions.reduce((sum, j) => sum + j.queueCount, 0);
      if (activeGridlocks > 0) {
        this.rating = Math.max(0, this.rating - (6.5 + activeGridlocks * 3.5) * dt);
      } else {
        const targetFlowRating = this.pph >= this.sector.targetPph ? 96 : Math.max(45, Math.min(92, this.pph / this.sector.targetPph * 90 - totalQueued * 0.6));
        const rate = targetFlowRating > this.rating ? 2.4 : 1.8;
        this.rating = Math.max(0, Math.min(100, this.rating + (targetFlowRating - this.rating) * Math.min(1, dt * rate * 0.35)));
      }
      if (this.rating <= 0.4) {
        this.rating = 0;
        this.screen = "gameover";
        this.events.emit("gameover", this.getSnapshot());
        return;
      }
      const meetingGoal = this.pph >= this.sector.targetPph && this.rating >= this.sector.targetRating && this.gridlockCount === 0;
      if (meetingGoal) {
        this.stabilizeProgress = Math.min(100, this.stabilizeProgress + 100 / this.sector.stabilizeSeconds * dt);
        if (this.stabilizeProgress >= 100) {
          this.screen = "clear";
          this.events.emit("sectorClear", this.getSnapshot());
        }
      } else {
        const decay = this.gridlockCount > 0 ? 18 : 5;
        this.stabilizeProgress = Math.max(0, this.stabilizeProgress - decay * dt);
      }
    }
    updatePulses(dt) {
      for (const p of this.pulses) {
        p.age += dt;
        p.y -= 16 * dt;
      }
      this.pulses = this.pulses.filter((p) => p.age < p.duration);
    }
    getSnapshot() {
      return {
        screen: this.screen,
        sectorIndex: this.sectorIndex,
        sectorCount: SECTORS.length,
        sectorName: this.sector.name,
        pph: this.pph,
        peakPph: this.peakPph,
        targetPph: this.sector.targetPph,
        paxPerLaneMin: this.paxPerLaneMin,
        busPaxShare: this.busPaxShare,
        rating: Math.round(this.rating),
        targetRating: this.sector.targetRating,
        stabilizeProgress: Math.round(this.stabilizeProgress),
        gridlockCount: this.gridlockCount,
        bottleneckJunctionId: this.bottleneckJunctionId,
        usedBusLanes: this.getUsedBusLanes(),
        maxBusLanes: this.sector.maxBusLanes,
        usedRoundabouts: this.getUsedRoundabouts(),
        maxRoundabouts: this.sector.maxRoundabouts,
        simTime: this.simTime,
        paused: this.paused,
        speedMult: this.speedMult
      };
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
  var AudioController = class {
    audio;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.65,
        muteStorageKey: "green_wave_transit_muted",
        defaultSfxMinGapMs: 60
      });
    }
    async preload() {
      if (this.loaded) return;
      this.loaded = true;
      try {
        await this.audio.load({
          bgm: "assets/audio/bgm_transit.mp3",
          click: "assets/audio/sfx_click.wav",
          tick: "assets/audio/sfx_phase_tick.wav",
          bus: "assets/audio/sfx_bus_chime.wav",
          upgrade: "assets/audio/sfx_upgrade.wav",
          gridlock: "assets/audio/sfx_gridlock.wav",
          clear: "assets/audio/sfx_clear.wav"
        });
      } catch {
      }
    }
    unlockAndStartBgm() {
      this.audio.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 600 });
      }
    }
    playClick() {
      this.audio.playSfx("click", { volume: 0.55, jitter: 0.04, minGapMs: 45 });
    }
    playPhaseTick() {
      this.audio.playSfx("tick", { volume: 0.22, minGapMs: 180 });
    }
    playBusChime() {
      this.audio.playSfx("bus", { volume: 0.38, jitter: 0.03, minGapMs: 450 });
    }
    playUpgrade() {
      this.audio.playSfx("upgrade", { volume: 0.6, minGapMs: 120 });
    }
    playGridlock() {
      this.audio.playSfx("gridlock", { volume: 0.65, minGapMs: 1600 });
    }
    playClear() {
      this.audio.playSfx("clear", { volume: 0.72, minGapMs: 500 });
    }
    toggleMute() {
      return this.audio.toggleMute();
    }
    isMuted() {
      return this.audio.isMuted();
    }
    dispose() {
      this.audio.dispose();
    }
  };

  // src/hud.ts
  var HudController = class {
    sim;
    audio;
    // Top HUD
    hudTop = document.getElementById("hud-top");
    hudBottom = document.getElementById("hud-bottom");
    alertBanner = document.getElementById("alert-banner");
    elSectorTag = document.getElementById("hud-sector-tag");
    elSectorName = document.getElementById("hud-sector-name");
    elPph = document.getElementById("hud-pph");
    elPphTarget = document.getElementById("hud-pph-target");
    elPlm = document.getElementById("hud-plm");
    elBusShare = document.getElementById("hud-bus-share");
    elRating = document.getElementById("hud-rating");
    elRatingTarget = document.getElementById("hud-rating-target");
    elProgPct = document.getElementById("hud-progress-pct");
    elProgFill = document.getElementById("hud-progress-fill");
    // Top controls
    btnSpeed = document.getElementById("btn-speed");
    btnPause = document.getElementById("btn-pause");
    btnMute = document.getElementById("btn-mute");
    btnReset = document.getElementById("btn-reset");
    // Quick Dock
    dockJunctions = document.getElementById("dock-junctions");
    dockSegments = document.getElementById("dock-segments");
    // Inspector
    elInspTitle = document.getElementById("insp-title");
    elInspStatus = document.getElementById("insp-status");
    elInspQueue = document.getElementById("insp-queue");
    elInspPlm = document.getElementById("insp-plm");
    elInspBudget = document.getElementById("insp-budget");
    elInspModeLabel = document.getElementById("insp-mode-label");
    btnModeSignal = document.getElementById("btn-mode-signal");
    btnModeRdb1 = document.getElementById("btn-mode-rdb1");
    btnModeRdb2 = document.getElementById("btn-mode-rdb2");
    elSignalControls = document.getElementById("signal-controls");
    elRoundaboutInfo = document.getElementById("roundabout-info");
    elValOffset = document.getElementById("val-offset");
    elValSplit = document.getElementById("val-split");
    elHintWave = document.getElementById("hint-wave");
    sliderOffset = document.getElementById("slider-offset");
    sliderSplit = document.getElementById("slider-split");
    btnOffsetDec = document.getElementById("btn-offset-dec");
    btnOffsetInc = document.getElementById("btn-offset-inc");
    btnSplitDec = document.getElementById("btn-split-dec");
    btnSplitInc = document.getElementById("btn-split-inc");
    // Modals
    titleModal = document.getElementById("title-modal");
    btnStart = document.getElementById("btn-start");
    clearModal = document.getElementById("clear-modal");
    elClearKicker = document.getElementById("clear-kicker");
    elClearTitle = document.getElementById("clear-title");
    elClearDesc = document.getElementById("clear-desc");
    elClearPph = document.getElementById("clear-pph");
    elClearPlm = document.getElementById("clear-plm");
    elClearRating = document.getElementById("clear-rating");
    btnNextSector = document.getElementById("btn-next-sector");
    gameoverModal = document.getElementById("gameover-modal");
    elGoPph = document.getElementById("go-pph");
    elGoBottleneck = document.getElementById("go-bottleneck");
    btnRetry = document.getElementById("btn-retry");
    constructor(sim, audio) {
      this.sim = sim;
      this.audio = audio;
      this.bindEvents();
      this.rebuildDock();
      this.render(this.sim.getSnapshot());
    }
    markSceneReady() {
      this.btnStart.disabled = false;
      this.btnStart.textContent = "LAUNCH CORRIDOR";
    }
    bindEvents() {
      const launch = () => {
        if (this.btnStart.disabled) return;
        this.audio.unlockAndStartBgm();
        this.audio.playUpgrade();
        this.sim.startGame();
        this.render(this.sim.getSnapshot());
      };
      this.btnStart.addEventListener("click", launch);
      this.btnSpeed.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.sim.speedMult = this.sim.speedMult === 1 ? 2 : 1;
        this.btnSpeed.textContent = `${this.sim.speedMult}\xD7`;
        this.btnSpeed.classList.toggle("active", this.sim.speedMult > 1);
      });
      this.btnPause.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.sim.paused = !this.sim.paused;
        this.btnPause.textContent = this.sim.paused ? "PLAY" : "PAUSE";
        this.btnPause.classList.toggle("active", this.sim.paused);
      });
      this.btnMute.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        const muted = this.audio.toggleMute();
        this.btnMute.textContent = muted ? "MUTED" : "SFX ON";
        this.btnMute.classList.toggle("active", muted);
      });
      this.btnReset.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.sim.loadSector(this.sim.sectorIndex, "playing");
      });
      const setMode = (mode) => {
        this.audio.unlockAndStartBgm();
        const ok = this.sim.setJunctionMode(this.sim.selectedJunctionId, mode);
        if (ok) this.audio.playUpgrade();
        else this.audio.playClick();
        this.render(this.sim.getSnapshot());
      };
      this.btnModeSignal.addEventListener("click", () => setMode("signal"));
      this.btnModeRdb1.addEventListener("click", () => setMode("roundabout_std"));
      this.btnModeRdb2.addEventListener("click", () => setMode("roundabout_turbo"));
      const applyOffset = (val) => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.sim.setJunctionOffset(this.sim.selectedJunctionId, val);
        this.renderInspector();
      };
      this.sliderOffset.addEventListener("input", () => applyOffset(Number(this.sliderOffset.value)));
      this.btnOffsetDec.addEventListener("click", () => {
        const j = this.sim.getJunction(this.sim.selectedJunctionId);
        if (j) applyOffset(j.offset - 1);
      });
      this.btnOffsetInc.addEventListener("click", () => {
        const j = this.sim.getJunction(this.sim.selectedJunctionId);
        if (j) applyOffset(j.offset + 1);
      });
      const applySplit = (pct) => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.sim.setJunctionSplit(this.sim.selectedJunctionId, pct / 100);
        this.renderInspector();
      };
      this.sliderSplit.addEventListener("input", () => applySplit(Number(this.sliderSplit.value)));
      this.btnSplitDec.addEventListener("click", () => {
        const j = this.sim.getJunction(this.sim.selectedJunctionId);
        if (j) applySplit(Math.round(j.ewSplit * 100) - 5);
      });
      this.btnSplitInc.addEventListener("click", () => {
        const j = this.sim.getJunction(this.sim.selectedJunctionId);
        if (j) applySplit(Math.round(j.ewSplit * 100) + 5);
      });
      this.btnNextSector.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playUpgrade();
        const next = (this.sim.sectorIndex + 1) % SECTORS.length;
        this.sim.loadSector(next, "playing");
      });
      this.btnRetry.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.sim.loadSector(this.sim.sectorIndex, "playing");
      });
      this.sim.events.on("sectorLoaded", (snap) => {
        this.rebuildDock();
        this.render(snap);
      });
      this.sim.events.on("stateChanged", (snap) => this.render(snap));
      this.sim.events.on("configChanged", (snap) => {
        this.updateDockStates();
        this.render(snap);
      });
      this.sim.events.on("selectionChanged", () => {
        this.updateDockStates();
        this.renderInspector();
      });
      this.sim.events.on("tick", (snap) => this.render(snap));
      this.sim.events.on("phaseTick", () => this.audio.playPhaseTick());
      this.sim.events.on("busCleared", () => this.audio.playBusChime());
      this.sim.events.on("gridlock", () => this.audio.playGridlock());
      this.sim.events.on("sectorClear", (snap) => {
        this.audio.playClear();
        this.render(snap);
      });
      this.sim.events.on("gameover", (snap) => {
        this.audio.playGridlock();
        this.render(snap);
      });
      window.addEventListener("keydown", (e) => {
        if (this.sim.screen === "title" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          launch();
          return;
        }
        if (this.sim.screen !== "playing") return;
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < this.sim.junctions.length) {
          this.audio.unlockAndStartBgm();
          this.audio.playClick();
          this.sim.selectJunction(this.sim.junctions[idx].id);
          return;
        }
        const j = this.sim.getJunction(this.sim.selectedJunctionId);
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
          if (j && j.mode === "signal") applyOffset(j.offset - 1);
        } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
          if (j && j.mode === "signal") applyOffset(j.offset + 1);
        } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
          if (j && j.mode === "signal") applySplit(Math.round(j.ewSplit * 100) + 5);
        } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
          if (j && j.mode === "signal") applySplit(Math.round(j.ewSplit * 100) - 5);
        } else if (e.key === " ") {
          e.preventDefault();
          this.btnPause.click();
        } else if (e.key === "m" || e.key === "M") {
          this.btnMute.click();
        }
      });
    }
    rebuildDock() {
      this.dockJunctions.innerHTML = '<span class="dock-title">Junctions</span>';
      for (const j of this.sim.junctions) {
        const btn = document.createElement("button");
        btn.className = "chip-btn";
        btn.dataset.jid = j.id;
        btn.innerHTML = `<span class="status-dot"></span><span>${j.id}</span>`;
        btn.addEventListener("click", () => {
          this.audio.unlockAndStartBgm();
          this.audio.playClick();
          this.sim.selectJunction(j.id);
        });
        this.dockJunctions.appendChild(btn);
      }
      this.dockSegments.innerHTML = '<span class="dock-title">Bus Lanes</span>';
      for (const seg of this.sim.segments) {
        const btn = document.createElement("button");
        btn.className = "chip-btn";
        btn.dataset.segid = seg.id;
        btn.textContent = seg.label;
        btn.addEventListener("click", () => {
          this.audio.unlockAndStartBgm();
          const ok = this.sim.toggleBusLane(seg.id);
          if (ok) this.audio.playUpgrade();
          else this.audio.playClick();
        });
        this.dockSegments.appendChild(btn);
      }
      this.updateDockStates();
    }
    updateDockStates() {
      const jBtns = this.dockJunctions.querySelectorAll("[data-jid]");
      jBtns.forEach((btn) => {
        const j = this.sim.getJunction(btn.dataset.jid);
        if (!j) return;
        btn.classList.toggle("selected", j.id === this.sim.selectedJunctionId);
        const dot = btn.querySelector(".status-dot");
        if (dot) {
          dot.classList.toggle("danger", j.gridlocked);
          dot.classList.toggle("warn", !j.gridlocked && (j.isBottleneck || j.queueCount >= 4));
        }
      });
      const sBtns = this.dockSegments.querySelectorAll("[data-segid]");
      sBtns.forEach((btn) => {
        const seg = this.sim.segments.find((s) => s.id === btn.dataset.segid);
        if (!seg) return;
        btn.classList.toggle("brt-on", seg.busLane);
        btn.textContent = seg.busLane ? `${seg.label} ON` : seg.label;
      });
    }
    render(snap) {
      const isPlaying = snap.screen === "playing";
      this.titleModal.classList.toggle("hidden", snap.screen !== "title");
      this.clearModal.classList.toggle("hidden", snap.screen !== "clear");
      this.gameoverModal.classList.toggle("hidden", snap.screen !== "gameover");
      this.hudTop.classList.toggle("hidden", snap.screen === "title");
      this.hudBottom.classList.toggle("hidden", !isPlaying);
      this.alertBanner.classList.toggle("hidden", !isPlaying || snap.gridlockCount === 0);
      this.elSectorTag.textContent = this.sim.sector.code;
      this.elSectorName.textContent = snap.sectorName;
      this.elPph.textContent = snap.pph.toLocaleString();
      this.elPph.className = `metric-val ${snap.pph >= snap.targetPph ? "good" : snap.pph >= snap.targetPph * 0.78 ? "warn" : ""}`;
      this.elPphTarget.textContent = `Goal ${snap.targetPph.toLocaleString()}`;
      this.elPlm.textContent = snap.paxPerLaneMin.toFixed(1);
      this.elBusShare.textContent = `Bus ${snap.busPaxShare}%`;
      this.elRating.textContent = `${snap.rating}%`;
      this.elRating.className = `metric-val ${snap.rating >= snap.targetRating ? "good" : snap.rating >= 45 ? "warn" : "danger"}`;
      this.elRatingTarget.textContent = `Min ${snap.targetRating}%`;
      this.elProgPct.textContent = `${snap.stabilizeProgress}%`;
      this.elProgFill.style.width = `${snap.stabilizeProgress}%`;
      if (snap.screen === "clear") {
        const isFinal = snap.sectorIndex >= snap.sectorCount - 1;
        this.elClearKicker.textContent = isFinal ? "ALL SECTORS MASTERED" : "SECTOR OPTIMIZED";
        this.elClearTitle.textContent = isFinal ? "CITY TRANSIT MASTERED" : `${snap.sectorName.toUpperCase()} CLEARED`;
        this.elClearDesc.textContent = isFinal ? "You eliminated rush-hour gridlock across every downtown corridor and maximized commuter throughput." : "Bottlenecks cleared and commuter throughput stabilized! Unlock the next four-way junction layout.";
        this.elClearPph.textContent = snap.peakPph.toLocaleString();
        this.elClearPlm.textContent = snap.paxPerLaneMin.toFixed(1);
        this.elClearRating.textContent = `${snap.rating}%`;
        this.btnNextSector.textContent = isFinal ? "REPLAY FROM SECTOR 1" : "UNLOCK NEXT SECTOR";
      } else if (snap.screen === "gameover") {
        this.elGoPph.textContent = snap.peakPph.toLocaleString();
        this.elGoBottleneck.textContent = snap.bottleneckJunctionId ?? "ALL";
      }
      this.updateDockStates();
      this.renderInspector();
    }
    renderInspector() {
      const j = this.sim.getJunction(this.sim.selectedJunctionId);
      if (!j) return;
      this.elInspTitle.textContent = j.label;
      if (j.gridlocked) {
        this.elInspStatus.textContent = "GRIDLOCK";
        this.elInspStatus.className = "status-badge danger";
      } else if (j.isBottleneck) {
        this.elInspStatus.textContent = "BOTTLENECK";
        this.elInspStatus.className = "status-badge warn";
      } else {
        this.elInspStatus.textContent = "FLOWING";
        this.elInspStatus.className = "status-badge";
      }
      this.elInspQueue.textContent = `${j.queueCount} / ${this.sim.sector.gridlockThreshold}`;
      this.elInspPlm.textContent = j.paxPerLaneMin.toFixed(1);
      const remBrt = this.sim.sector.maxBusLanes - this.sim.getUsedBusLanes();
      const remRdb = this.sim.sector.maxRoundabouts - this.sim.getUsedRoundabouts();
      this.elInspBudget.textContent = `${remBrt} BRT \xB7 ${remRdb} RDB`;
      const isSignal = j.mode === "signal";
      this.elInspModeLabel.textContent = j.mode === "signal" ? "Signalized" : j.mode === "roundabout_std" ? "1-Lane RDB" : "2-Lane Turbo";
      const canAddRdb = !isSignal || remRdb > 0;
      this.btnModeSignal.classList.toggle("active", j.mode === "signal");
      this.btnModeRdb1.classList.toggle("active", j.mode === "roundabout_std");
      this.btnModeRdb2.classList.toggle("active", j.mode === "roundabout_turbo");
      this.btnModeRdb1.disabled = !canAddRdb;
      this.btnModeRdb2.disabled = !canAddRdb;
      this.elSignalControls.classList.toggle("hidden", !isSignal);
      this.elRoundaboutInfo.classList.toggle("hidden", isSignal);
      if (isSignal) {
        this.sliderOffset.max = String(this.sim.sector.cycleDuration - 1);
        this.sliderOffset.value = String(j.offset);
        this.elValOffset.textContent = `${j.offset}s / ${this.sim.sector.cycleDuration}s`;
        const ewPct = Math.round(j.ewSplit * 100);
        this.sliderSplit.value = String(ewPct);
        this.elValSplit.textContent = `${ewPct}% E-W / ${100 - ewPct}% N-S`;
        this.elHintWave.textContent = j.idealWaveNote;
      }
    }
  };

  // src/scenes/TransitScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());
  var TransitScene = class extends import_phaser.default.Scene {
    sim;
    audio;
    onReadyCallback;
    bgTile;
    roadGraphics;
    dynamicGraphics;
    vehicleSprites = /* @__PURE__ */ new Map();
    warningSprites = /* @__PURE__ */ new Map();
    junctionLabels = /* @__PURE__ */ new Map();
    pulseTexts = /* @__PURE__ */ new Map();
    hitZones = [];
    hoveredJunctionId = null;
    hoveredSegmentId = null;
    sectorLoadedHandler;
    resizeHandler;
    constructor() {
      super({ key: "TransitScene" });
    }
    bindSystems(sim, audio, onReady) {
      this.sim = sim;
      this.audio = audio;
      this.onReadyCallback = onReady;
    }
    preload() {
      this.load.image("city_grid_bg", "assets/backgrounds/city_grid_bg.png");
      this.load.image("car_sedan", "assets/sprites/car_sedan.png");
      this.load.image("car_compact", "assets/sprites/car_compact.png");
      this.load.image("bus_transit", "assets/sprites/bus_transit.png");
      this.load.image("warning_triangle", "assets/sprites/warning_triangle.png");
    }
    create() {
      this.cameras.main.setBackgroundColor("#0a101b");
      this.bgTile = this.add.tileSprite(0, 0, 2400, 1400, "city_grid_bg").setOrigin(0.5, 0.5).setAlpha(0.32).setDepth(0);
      this.roadGraphics = this.add.graphics().setDepth(2);
      this.dynamicGraphics = this.add.graphics().setDepth(6);
      this.rebuildSectorObjects();
      this.sectorLoadedHandler = () => {
        this.rebuildSectorObjects();
        this.updateCameraLayout();
      };
      this.sim.events.on("sectorLoaded", this.sectorLoadedHandler);
      this.resizeHandler = () => this.updateCameraLayout();
      this.scale.on("resize", this.resizeHandler);
      this.updateCameraLayout();
      this.events.once("shutdown", () => {
        if (this.sectorLoadedHandler) {
          this.sim.events.off("sectorLoaded", this.sectorLoadedHandler);
        }
        if (this.resizeHandler) {
          this.scale.off("resize", this.resizeHandler);
        }
        this.clearDynamicEntities();
      });
      if (this.onReadyCallback) {
        this.onReadyCallback();
      }
    }
    clearDynamicEntities() {
      for (const s of this.vehicleSprites.values()) s.destroy();
      this.vehicleSprites.clear();
      for (const w of this.warningSprites.values()) w.destroy();
      this.warningSprites.clear();
      for (const t of this.junctionLabels.values()) t.destroy();
      this.junctionLabels.clear();
      for (const p of this.pulseTexts.values()) p.destroy();
      this.pulseTexts.clear();
      for (const z of this.hitZones) z.destroy();
      this.hitZones = [];
    }
    rebuildSectorObjects() {
      this.clearDynamicEntities();
      const w = this.sim.sector.worldWidth;
      const h = this.sim.sector.worldHeight;
      this.bgTile.setPosition(w / 2, h / 2);
      this.bgTile.setSize(w + 900, h + 700);
      for (const seg of this.sim.segments) {
        const cx = (seg.x1 + seg.x2) / 2;
        const cy = (seg.y1 + seg.y2) / 2;
        const len = Math.max(40, Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1) - 104);
        const zone = this.add.zone(cx, cy, seg.axis === "H" ? len : 72, seg.axis === "H" ? 72 : len).setInteractive({ useHandCursor: true }).setDepth(14);
        zone.on("pointerover", () => {
          this.hoveredSegmentId = seg.id;
        });
        zone.on("pointerout", () => {
          if (this.hoveredSegmentId === seg.id) this.hoveredSegmentId = null;
        });
        zone.on("pointerdown", () => {
          if (this.sim.screen !== "playing") return;
          this.audio.unlockAndStartBgm();
          const changed = this.sim.toggleBusLane(seg.id);
          if (changed) this.audio.playUpgrade();
          else this.audio.playClick();
        });
        this.hitZones.push(zone);
      }
      for (const j of this.sim.junctions) {
        const zone = this.add.zone(j.x, j.y, 96, 96).setInteractive({ useHandCursor: true }).setDepth(16);
        zone.on("pointerover", () => {
          this.hoveredJunctionId = j.id;
        });
        zone.on("pointerout", () => {
          if (this.hoveredJunctionId === j.id) this.hoveredJunctionId = null;
        });
        zone.on("pointerdown", () => {
          if (this.sim.screen !== "playing") return;
          this.audio.unlockAndStartBgm();
          this.audio.playClick();
          this.sim.selectJunction(j.id);
        });
        this.hitZones.push(zone);
        const label = this.add.text(j.x, j.y - 54, j.id, {
          fontFamily: "SpaceMono, monospace",
          fontSize: "13px",
          color: "#e2e8f0",
          backgroundColor: "rgba(10, 16, 27, 0.85)",
          padding: { x: 6, y: 2 }
        }).setOrigin(0.5, 0.5).setDepth(15);
        this.junctionLabels.set(j.id, label);
        const warn = this.add.image(j.x, j.y - 4, "warning_triangle").setDisplaySize(54, 54).setDepth(18).setVisible(false);
        this.warningSprites.set(j.id, warn);
      }
      this.drawStaticRoads();
    }
    updateCameraLayout() {
      const cam = this.cameras?.main;
      if (!cam || !this.sim) return;
      const vw = this.scale.width;
      const vh = this.scale.height;
      const worldW = this.sim.sector.worldWidth;
      const worldH = this.sim.sector.worldHeight;
      const topPad = vh < 500 ? 60 : 78;
      const bottomPad = vh < 500 ? 150 : 255;
      const sidePad = vw < 900 ? 24 : 48;
      const availW = Math.max(240, vw - sidePad * 2);
      const availH = Math.max(160, vh - topPad - bottomPad);
      const zoom = Math.min(availW / worldW, availH / worldH, 1.18);
      cam.setZoom(zoom);
      const yOffsetWorld = (bottomPad - topPad) / (2 * zoom);
      cam.centerOn(worldW / 2, worldH / 2 + yOffsetWorld);
    }
    update(_time, delta) {
      if (!this.sim) return;
      this.sim.step(delta / 1e3);
      this.drawStaticRoads();
      this.drawDynamicOverlay();
      this.syncVehicleSprites();
      this.syncPulseTexts();
    }
    drawStaticRoads() {
      const g = this.roadGraphics;
      g.clear();
      const w = this.sim.sector.worldWidth;
      const h = this.sim.sector.worldHeight;
      const drawnX = /* @__PURE__ */ new Set();
      for (const j of this.sim.junctions) {
        if (drawnX.has(j.x)) continue;
        drawnX.add(j.x);
        g.fillStyle(1450291, 0.96);
        g.fillRect(j.x - 28, -80, 56, h + 160);
        g.lineStyle(2, 3359061, 0.9);
        g.lineBetween(j.x - 28, -80, j.x - 28, h + 80);
        g.lineBetween(j.x + 28, -80, j.x + 28, h + 80);
        g.lineStyle(1.5, 6583435, 0.65);
        for (let y = -60; y < h + 60; y += 22) {
          g.lineBetween(j.x, y, j.x, y + 10);
        }
      }
      for (const c of this.sim.sector.corridors) {
        g.fillStyle(1647928, 0.98);
        g.fillRect(-80, c.coord - 40, w + 160, 80);
        g.lineStyle(2, 3718648, 0.35);
        g.lineBetween(-80, c.coord - 40, w + 80, c.coord - 40);
        g.lineBetween(-80, c.coord + 40, w + 80, c.coord + 40);
        g.lineStyle(1, 4674921, 0.5);
        g.lineBetween(-80, c.coord - 23, w + 80, c.coord - 23);
        g.lineBetween(-80, c.coord + 23, w + 80, c.coord + 23);
        g.lineStyle(1.5, 16096779, 0.55);
        g.lineBetween(-80, c.coord - 1.5, w + 80, c.coord - 1.5);
        g.lineBetween(-80, c.coord + 1.5, w + 80, c.coord + 1.5);
      }
      const pulseShift = this.sim.simTime * 48 % 28;
      for (const seg of this.sim.segments) {
        const minX = Math.min(seg.x1, seg.x2) + 38;
        const maxX = Math.max(seg.x1, seg.x2) - 38;
        const hovered = this.hoveredSegmentId === seg.id;
        if (seg.busLane) {
          g.fillStyle(1096065, 0.28);
          g.fillRect(minX, seg.y1 - 39, maxX - minX, 16);
          g.fillRect(minX, seg.y1 + 23, maxX - minX, 16);
          g.lineStyle(2, 3462041, 0.9);
          g.lineBetween(minX, seg.y1 - 23, maxX, seg.y1 - 23);
          g.lineBetween(minX, seg.y1 + 23, maxX, seg.y1 + 23);
          g.lineStyle(2, 7268279, 0.8);
          for (let x = minX + pulseShift; x < maxX - 10; x += 28) {
            g.lineBetween(x - 4, seg.y1 + 27, x + 2, seg.y1 + 31);
            g.lineBetween(x - 4, seg.y1 + 35, x + 2, seg.y1 + 31);
          }
          for (let x = maxX - pulseShift; x > minX + 10; x -= 28) {
            g.lineBetween(x + 4, seg.y1 - 35, x - 2, seg.y1 - 31);
            g.lineBetween(x + 4, seg.y1 - 27, x - 2, seg.y1 - 31);
          }
        } else if (hovered) {
          g.fillStyle(3718648, 0.14);
          g.fillRect(minX, seg.y1 - 39, maxX - minX, 16);
          g.fillRect(minX, seg.y1 + 23, maxX - minX, 16);
        }
      }
    }
    drawDynamicOverlay() {
      const g = this.dynamicGraphics;
      g.clear();
      const t = this.sim.simTime;
      for (const seg of this.sim.segments) {
        const fromJ = this.sim.getJunction(seg.fromId);
        const toJ = this.sim.getJunction(seg.toId);
        if (!fromJ || !toJ) continue;
        const waveActive = (fromJ.mode !== "signal" || fromJ.phase === "EW_GREEN") && (toJ.mode !== "signal" || toJ.phase === "EW_GREEN") && !fromJ.gridlocked && !toJ.gridlocked;
        if (waveActive) {
          const waveFrac = t * 0.75 % 1;
          const px = import_phaser.default.Math.Linear(seg.x1 + 42, seg.x2 - 42, waveFrac);
          g.lineStyle(3, 1096065, 0.55);
          g.lineBetween(px - 16, seg.y1, px + 16, seg.y1);
        }
      }
      for (const j of this.sim.junctions) {
        this.drawJunction(g, j, t);
      }
      for (const v of this.sim.vehicles) {
        if (v.kind === "bus") {
          const pulseR = 19 + Math.sin(t * 7 + v.id) * 2.5;
          g.lineStyle(2, v.inBusLane ? 3462041 : 1096065, v.inBusLane ? 0.65 : 0.32);
          g.strokeCircle(v.x, v.y, pulseR);
        }
      }
    }
    drawJunction(g, j, t) {
      const selected = this.sim.selectedJunctionId === j.id;
      const hovered = this.hoveredJunctionId === j.id;
      g.fillStyle(1976635, 0.98);
      g.fillRect(j.x - 38, j.y - 38, 76, 76);
      if (j.gridlocked) {
        const flash = 0.45 + 0.5 * Math.abs(Math.sin(t * 8));
        g.lineStyle(4, 15680580, flash);
        g.strokeCircle(j.x, j.y, 50);
        g.fillStyle(15680580, 0.18 * flash);
        g.fillCircle(j.x, j.y, 48);
      } else if (j.isBottleneck) {
        const pulse = 0.55 + 0.35 * Math.sin(t * 5);
        g.lineStyle(3, 16096779, pulse);
        g.strokeCircle(j.x, j.y, 48);
      }
      if (selected) {
        g.lineStyle(3, 3718648, 0.95);
        g.strokeCircle(j.x, j.y, 44);
      } else if (hovered) {
        g.lineStyle(2, 3718648, 0.55);
        g.strokeCircle(j.x, j.y, 44);
      }
      if (j.mode === "signal") {
        const ewColor = j.phase === "EW_GREEN" ? 1096065 : j.phase === "EW_YELLOW" ? 16096779 : 15680580;
        const nsColor = j.phase === "NS_GREEN" ? 1096065 : j.phase === "NS_YELLOW" ? 16096779 : 15680580;
        g.lineStyle(4, ewColor, 0.95);
        g.lineBetween(j.x - 41, j.y + 4, j.x - 41, j.y + 36);
        g.lineBetween(j.x + 41, j.y - 36, j.x + 41, j.y - 4);
        g.lineStyle(4, nsColor, 0.95);
        g.lineBetween(j.x - 24, j.y - 41, j.x - 4, j.y - 41);
        g.lineBetween(j.x + 4, j.y + 41, j.x + 24, j.y + 41);
        g.fillStyle(988970, 0.95);
        g.fillCircle(j.x, j.y, 17);
        g.lineStyle(2, 3359061, 0.9);
        g.strokeCircle(j.x, j.y, 17);
        const activeColor = j.phase === "EW_GREEN" || j.phase === "NS_GREEN" ? 1096065 : 16096779;
        const startAngle = -Math.PI / 2;
        const endAngle = startAngle + (1 - j.phaseProgress) * Math.PI * 2;
        g.lineStyle(3.5, activeColor, 0.95);
        g.beginPath();
        g.arc(j.x, j.y, 13, startAngle, endAngle, false);
        g.strokePath();
        g.lineStyle(2.5, j.phase.startsWith("EW") ? ewColor : nsColor, 1);
        if (j.phase.startsWith("EW")) {
          g.lineBetween(j.x - 6, j.y, j.x + 6, j.y);
        } else {
          g.lineBetween(j.x, j.y - 6, j.x, j.y + 6);
        }
      } else {
        const isTurbo = j.mode === "roundabout_turbo";
        const outerR = isTurbo ? 39 : 34;
        const innerR = isTurbo ? 16 : 14;
        g.fillStyle(1450291, 1);
        g.fillCircle(j.x, j.y, outerR);
        g.lineStyle(2.5, isTurbo ? 3718648 : 1096065, 0.85);
        g.strokeCircle(j.x, j.y, outerR);
        if (isTurbo) {
          g.lineStyle(1.5, 9741240, 0.55);
          g.strokeCircle(j.x, j.y, (outerR + innerR) / 2);
        }
        g.fillStyle(isTurbo ? 959977 : 1096065, 0.25);
        g.fillCircle(j.x, j.y, innerR);
        g.lineStyle(2, isTurbo ? 3718648 : 3462041, 0.95);
        g.strokeCircle(j.x, j.y, innerR);
        const spin = t * (isTurbo ? 2.4 : 1.5) % (Math.PI * 2);
        g.lineStyle(2.5, isTurbo ? 8246268 : 7268279, 0.85);
        g.beginPath();
        g.arc(j.x, j.y, innerR + 6, spin, spin + Math.PI * 0.75, false);
        g.strokePath();
      }
      const label = this.junctionLabels.get(j.id);
      if (label) {
        const modeTag = j.mode === "signal" ? `+${j.offset}s` : j.mode === "roundabout_turbo" ? "TURBO" : "RDB";
        const statusTag = j.gridlocked ? " [LOCK]" : j.isBottleneck ? " [!]" : "";
        label.setText(`${j.id} ${modeTag}${statusTag}`);
        label.setColor(j.gridlocked ? "#fca5a5" : j.isBottleneck ? "#fcd34d" : selected ? "#38bdf8" : "#e2e8f0");
      }
      const warn = this.warningSprites.get(j.id);
      if (warn) {
        warn.setVisible(j.gridlocked);
        if (j.gridlocked) {
          const blink = 0.65 + 0.35 * Math.sin(t * 11);
          const bob = Math.sin(t * 7) * 3;
          warn.setAlpha(blink);
          warn.setPosition(j.x, j.y - 4 + bob);
          const s = 0.21 + 0.025 * Math.sin(t * 11);
          warn.setScale(s);
        }
      }
    }
    syncVehicleSprites() {
      const activeIds = /* @__PURE__ */ new Set();
      for (const v of this.sim.vehicles) {
        activeIds.add(v.id);
        let sprite = this.vehicleSprites.get(v.id);
        if (!sprite) {
          const key = v.kind === "bus" ? "bus_transit" : v.kind === "sedan" ? "car_sedan" : "car_compact";
          sprite = this.add.image(v.x, v.y, key).setDepth(v.kind === "bus" ? 10 : 8);
          const scale = v.kind === "bus" ? 0.088 : v.kind === "sedan" ? 0.058 : 0.053;
          sprite.setScale(scale);
          this.vehicleSprites.set(v.id, sprite);
        }
        sprite.setPosition(v.x, v.y);
        sprite.setRotation(this.dirToAngle(v.dir));
      }
      for (const [id, sprite] of this.vehicleSprites.entries()) {
        if (!activeIds.has(id)) {
          sprite.destroy();
          this.vehicleSprites.delete(id);
        }
      }
    }
    syncPulseTexts() {
      const activeIds = /* @__PURE__ */ new Set();
      for (const p of this.sim.pulses) {
        activeIds.add(p.id);
        let txt = this.pulseTexts.get(p.id);
        if (!txt) {
          txt = this.add.text(p.x, p.y, p.text, {
            fontFamily: "SpaceMono, monospace",
            fontSize: "12px",
            color: "#6ee7b7",
            stroke: "#06101a",
            strokeThickness: 3
          }).setOrigin(0.5, 0.5).setDepth(17);
          this.pulseTexts.set(p.id, txt);
        }
        txt.setPosition(p.x, p.y);
        txt.setAlpha(Math.max(0, 1 - p.age / p.duration));
      }
      for (const [id, txt] of this.pulseTexts.entries()) {
        if (!activeIds.has(id)) {
          txt.destroy();
          this.pulseTexts.delete(id);
        }
      }
    }
    dirToAngle(dir) {
      switch (dir) {
        case "E":
          return 0;
        case "S":
          return Math.PI / 2;
        case "W":
          return Math.PI;
        case "N":
          return -Math.PI / 2;
      }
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
  async function bootstrap() {
    try {
      await document.fonts.ready;
    } catch {
    }
    const sim = new TrafficSimulation();
    const audio = new AudioController();
    void audio.preload();
    const hud = new HudController(sim, audio);
    const transitScene = new TransitScene();
    transitScene.bindSystems(sim, audio, () => {
      hud.markSceneReady();
    });
    const game = new import_phaser2.default.Game({
      type: import_phaser2.default.AUTO,
      parent: "game-container",
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: "#0a101b",
      render: {
        antialias: true,
        mipmapFilter: "LINEAR_MIPMAP_LINEAR"
      },
      scale: {
        mode: import_phaser2.default.Scale.RESIZE,
        autoCenter: import_phaser2.default.Scale.NO_CENTER
      },
      scene: [transitScene],
      callbacks: {
        postBoot: (g) => {
          enableTileSpriteHardwareRepeat(g);
          const canvas = g.canvas;
          if (canvas) {
            canvas.addEventListener("webglcontextlost", (ev) => {
              ev.preventDefault();
              sim.paused = true;
            });
            canvas.addEventListener("webglcontextrestored", () => {
              sim.paused = false;
            });
          }
        }
      }
    });
    const handle = {
      get state() {
        const snap = sim.getSnapshot();
        return {
          screen: snap.screen,
          score: snap.pph,
          lives: snap.rating,
          player: {
            sectorIndex: snap.sectorIndex,
            selectedJunctionId: sim.selectedJunctionId,
            pph: snap.pph,
            rating: snap.rating,
            stabilizeProgress: snap.stabilizeProgress
          },
          gridlockCount: snap.gridlockCount,
          paxPerLaneMin: snap.paxPerLaneMin
        };
      },
      sim(seconds) {
        sim.sim(seconds);
      },
      pause() {
        sim.paused = true;
      },
      resume() {
        sim.paused = false;
      },
      selectSector(index) {
        sim.loadSector(index, "playing");
      },
      selectJunction(id) {
        sim.selectJunction(id);
      },
      toggleBusLane(segId) {
        sim.toggleBusLane(segId);
      },
      setJunctionMode(id, mode) {
        sim.setJunctionMode(id, mode);
      },
      setJunctionOffset(id, offset) {
        sim.setJunctionOffset(id, offset);
      },
      setJunctionSplit(id, split) {
        sim.setJunctionSplit(id, split);
      }
    };
    window.game = handle;
    let lastPadTime = 0;
    const pollGamepad = (now) => {
      if (sim.screen === "playing" && now - lastPadTime > 180) {
        const pads = navigator.getGamepads?.() ?? [];
        const pad = pads[0];
        if (pad) {
          const idx = sim.junctions.findIndex((j) => j.id === sim.selectedJunctionId);
          if (pad.buttons[4]?.pressed && idx >= 0) {
            sim.selectJunction(sim.junctions[(idx - 1 + sim.junctions.length) % sim.junctions.length].id);
            lastPadTime = now;
          } else if (pad.buttons[5]?.pressed && idx >= 0) {
            sim.selectJunction(sim.junctions[(idx + 1) % sim.junctions.length].id);
            lastPadTime = now;
          } else if (pad.buttons[14]?.pressed) {
            const j = sim.getJunction(sim.selectedJunctionId);
            if (j) sim.setJunctionOffset(j.id, j.offset - 1);
            lastPadTime = now;
          } else if (pad.buttons[15]?.pressed) {
            const j = sim.getJunction(sim.selectedJunctionId);
            if (j) sim.setJunctionOffset(j.id, j.offset + 1);
            lastPadTime = now;
          }
        }
      }
      requestAnimationFrame(pollGamepad);
    };
    requestAnimationFrame(pollGamepad);
    window.addEventListener("beforeunload", () => {
      audio.dispose();
      game.destroy(true);
    });
  }
  void bootstrap();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLUJuZkh5NC9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uLy4uL2hvbWUvc2FuZGJveC9ub2RlX21vZHVsZXMvZXZlbnRlbWl0dGVyMy9pbmRleC5qcyIsICIuLi9zcmMvbWFpbi50cyIsICIuLi8uLi9ob21lL3NhbmRib3gvbm9kZV9tb2R1bGVzL2V2ZW50ZW1pdHRlcjMvaW5kZXgubWpzIiwgIi4uL3NyYy9sZXZlbHMudHMiLCAiLi4vc3JjL3NpbXVsYXRpb24udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvaHVkLnRzIiwgIi4uL3NyYy9zY2VuZXMvVHJhbnNpdFNjZW5lLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyJtb2R1bGUuZXhwb3J0cyA9IGdsb2JhbFRoaXMuUGhhc2VyO1xuIiwgIid1c2Ugc3RyaWN0JztcblxudmFyIGhhcyA9IE9iamVjdC5wcm90b3R5cGUuaGFzT3duUHJvcGVydHlcbiAgLCBwcmVmaXggPSAnfic7XG5cbi8qKlxuICogQ29uc3RydWN0b3IgdG8gY3JlYXRlIGEgc3RvcmFnZSBmb3Igb3VyIGBFRWAgb2JqZWN0cy5cbiAqIEFuIGBFdmVudHNgIGluc3RhbmNlIGlzIGEgcGxhaW4gb2JqZWN0IHdob3NlIHByb3BlcnRpZXMgYXJlIGV2ZW50IG5hbWVzLlxuICpcbiAqIEBjb25zdHJ1Y3RvclxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gRXZlbnRzKCkge31cblxuLy9cbi8vIFdlIHRyeSB0byBub3QgaW5oZXJpdCBmcm9tIGBPYmplY3QucHJvdG90eXBlYC4gSW4gc29tZSBlbmdpbmVzIGNyZWF0aW5nIGFuXG4vLyBpbnN0YW5jZSBpbiB0aGlzIHdheSBpcyBmYXN0ZXIgdGhhbiBjYWxsaW5nIGBPYmplY3QuY3JlYXRlKG51bGwpYCBkaXJlY3RseS5cbi8vIElmIGBPYmplY3QuY3JlYXRlKG51bGwpYCBpcyBub3Qgc3VwcG9ydGVkIHdlIHByZWZpeCB0aGUgZXZlbnQgbmFtZXMgd2l0aCBhXG4vLyBjaGFyYWN0ZXIgdG8gbWFrZSBzdXJlIHRoYXQgdGhlIGJ1aWx0LWluIG9iamVjdCBwcm9wZXJ0aWVzIGFyZSBub3Rcbi8vIG92ZXJyaWRkZW4gb3IgdXNlZCBhcyBhbiBhdHRhY2sgdmVjdG9yLlxuLy9cbmlmIChPYmplY3QuY3JlYXRlKSB7XG4gIEV2ZW50cy5wcm90b3R5cGUgPSBPYmplY3QuY3JlYXRlKG51bGwpO1xuXG4gIC8vXG4gIC8vIFRoaXMgaGFjayBpcyBuZWVkZWQgYmVjYXVzZSB0aGUgYF9fcHJvdG9fX2AgcHJvcGVydHkgaXMgc3RpbGwgaW5oZXJpdGVkIGluXG4gIC8vIHNvbWUgb2xkIGJyb3dzZXJzIGxpa2UgQW5kcm9pZCA0LCBpUGhvbmUgNS4xLCBPcGVyYSAxMSBhbmQgU2FmYXJpIDUuXG4gIC8vXG4gIGlmICghbmV3IEV2ZW50cygpLl9fcHJvdG9fXykgcHJlZml4ID0gZmFsc2U7XG59XG5cbi8qKlxuICogUmVwcmVzZW50YXRpb24gb2YgYSBzaW5nbGUgZXZlbnQgbGlzdGVuZXIuXG4gKlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBjb250ZXh0IFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEBwYXJhbSB7Qm9vbGVhbn0gW29uY2U9ZmFsc2VdIFNwZWNpZnkgaWYgdGhlIGxpc3RlbmVyIGlzIGEgb25lLXRpbWUgbGlzdGVuZXIuXG4gKiBAY29uc3RydWN0b3JcbiAqIEBwcml2YXRlXG4gKi9cbmZ1bmN0aW9uIEVFKGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIHRoaXMuZm4gPSBmbjtcbiAgdGhpcy5jb250ZXh0ID0gY29udGV4dDtcbiAgdGhpcy5vbmNlID0gb25jZSB8fCBmYWxzZTtcbn1cblxuLyoqXG4gKiBBZGQgYSBsaXN0ZW5lciBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0ge0V2ZW50RW1pdHRlcn0gZW1pdHRlciBSZWZlcmVuY2UgdG8gdGhlIGBFdmVudEVtaXR0ZXJgIGluc3RhbmNlLlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBjb250ZXh0IFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEBwYXJhbSB7Qm9vbGVhbn0gb25jZSBTcGVjaWZ5IGlmIHRoZSBsaXN0ZW5lciBpcyBhIG9uZS10aW1lIGxpc3RlbmVyLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn1cbiAqIEBwcml2YXRlXG4gKi9cbmZ1bmN0aW9uIGFkZExpc3RlbmVyKGVtaXR0ZXIsIGV2ZW50LCBmbiwgY29udGV4dCwgb25jZSkge1xuICBpZiAodHlwZW9mIGZuICE9PSAnZnVuY3Rpb24nKSB7XG4gICAgdGhyb3cgbmV3IFR5cGVFcnJvcignVGhlIGxpc3RlbmVyIG11c3QgYmUgYSBmdW5jdGlvbicpO1xuICB9XG5cbiAgdmFyIGxpc3RlbmVyID0gbmV3IEVFKGZuLCBjb250ZXh0IHx8IGVtaXR0ZXIsIG9uY2UpXG4gICAgLCBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuXG4gIGlmICghZW1pdHRlci5fZXZlbnRzW2V2dF0pIGVtaXR0ZXIuX2V2ZW50c1tldnRdID0gbGlzdGVuZXIsIGVtaXR0ZXIuX2V2ZW50c0NvdW50Kys7XG4gIGVsc2UgaWYgKCFlbWl0dGVyLl9ldmVudHNbZXZ0XS5mbikgZW1pdHRlci5fZXZlbnRzW2V2dF0ucHVzaChsaXN0ZW5lcik7XG4gIGVsc2UgZW1pdHRlci5fZXZlbnRzW2V2dF0gPSBbZW1pdHRlci5fZXZlbnRzW2V2dF0sIGxpc3RlbmVyXTtcblxuICByZXR1cm4gZW1pdHRlcjtcbn1cblxuLyoqXG4gKiBDbGVhciBldmVudCBieSBuYW1lLlxuICpcbiAqIEBwYXJhbSB7RXZlbnRFbWl0dGVyfSBlbWl0dGVyIFJlZmVyZW5jZSB0byB0aGUgYEV2ZW50RW1pdHRlcmAgaW5zdGFuY2UuXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZ0IFRoZSBFdmVudCBuYW1lLlxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gY2xlYXJFdmVudChlbWl0dGVyLCBldnQpIHtcbiAgaWYgKC0tZW1pdHRlci5fZXZlbnRzQ291bnQgPT09IDApIGVtaXR0ZXIuX2V2ZW50cyA9IG5ldyBFdmVudHMoKTtcbiAgZWxzZSBkZWxldGUgZW1pdHRlci5fZXZlbnRzW2V2dF07XG59XG5cbi8qKlxuICogTWluaW1hbCBgRXZlbnRFbWl0dGVyYCBpbnRlcmZhY2UgdGhhdCBpcyBtb2xkZWQgYWdhaW5zdCB0aGUgTm9kZS5qc1xuICogYEV2ZW50RW1pdHRlcmAgaW50ZXJmYWNlLlxuICpcbiAqIEBjb25zdHJ1Y3RvclxuICogQHB1YmxpY1xuICovXG5mdW5jdGlvbiBFdmVudEVtaXR0ZXIoKSB7XG4gIHRoaXMuX2V2ZW50cyA9IG5ldyBFdmVudHMoKTtcbiAgdGhpcy5fZXZlbnRzQ291bnQgPSAwO1xufVxuXG4vKipcbiAqIFJldHVybiBhbiBhcnJheSBsaXN0aW5nIHRoZSBldmVudHMgZm9yIHdoaWNoIHRoZSBlbWl0dGVyIGhhcyByZWdpc3RlcmVkXG4gKiBsaXN0ZW5lcnMuXG4gKlxuICogQHJldHVybnMge0FycmF5fVxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmV2ZW50TmFtZXMgPSBmdW5jdGlvbiBldmVudE5hbWVzKCkge1xuICB2YXIgbmFtZXMgPSBbXVxuICAgICwgZXZlbnRzXG4gICAgLCBuYW1lO1xuXG4gIGlmICh0aGlzLl9ldmVudHNDb3VudCA9PT0gMCkgcmV0dXJuIG5hbWVzO1xuXG4gIGZvciAobmFtZSBpbiAoZXZlbnRzID0gdGhpcy5fZXZlbnRzKSkge1xuICAgIGlmIChoYXMuY2FsbChldmVudHMsIG5hbWUpKSBuYW1lcy5wdXNoKHByZWZpeCA/IG5hbWUuc2xpY2UoMSkgOiBuYW1lKTtcbiAgfVxuXG4gIGlmIChPYmplY3QuZ2V0T3duUHJvcGVydHlTeW1ib2xzKSB7XG4gICAgcmV0dXJuIG5hbWVzLmNvbmNhdChPYmplY3QuZ2V0T3duUHJvcGVydHlTeW1ib2xzKGV2ZW50cykpO1xuICB9XG5cbiAgcmV0dXJuIG5hbWVzO1xufTtcblxuLyoqXG4gKiBSZXR1cm4gdGhlIGxpc3RlbmVycyByZWdpc3RlcmVkIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtBcnJheX0gVGhlIHJlZ2lzdGVyZWQgbGlzdGVuZXJzLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmxpc3RlbmVycyA9IGZ1bmN0aW9uIGxpc3RlbmVycyhldmVudCkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudFxuICAgICwgaGFuZGxlcnMgPSB0aGlzLl9ldmVudHNbZXZ0XTtcblxuICBpZiAoIWhhbmRsZXJzKSByZXR1cm4gW107XG4gIGlmIChoYW5kbGVycy5mbikgcmV0dXJuIFtoYW5kbGVycy5mbl07XG5cbiAgZm9yICh2YXIgaSA9IDAsIGwgPSBoYW5kbGVycy5sZW5ndGgsIGVlID0gbmV3IEFycmF5KGwpOyBpIDwgbDsgaSsrKSB7XG4gICAgZWVbaV0gPSBoYW5kbGVyc1tpXS5mbjtcbiAgfVxuXG4gIHJldHVybiBlZTtcbn07XG5cbi8qKlxuICogUmV0dXJuIHRoZSBudW1iZXIgb2YgbGlzdGVuZXJzIGxpc3RlbmluZyB0byBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtOdW1iZXJ9IFRoZSBudW1iZXIgb2YgbGlzdGVuZXJzLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmxpc3RlbmVyQ291bnQgPSBmdW5jdGlvbiBsaXN0ZW5lckNvdW50KGV2ZW50KSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50XG4gICAgLCBsaXN0ZW5lcnMgPSB0aGlzLl9ldmVudHNbZXZ0XTtcblxuICBpZiAoIWxpc3RlbmVycykgcmV0dXJuIDA7XG4gIGlmIChsaXN0ZW5lcnMuZm4pIHJldHVybiAxO1xuICByZXR1cm4gbGlzdGVuZXJzLmxlbmd0aDtcbn07XG5cbi8qKlxuICogQ2FsbHMgZWFjaCBvZiB0aGUgbGlzdGVuZXJzIHJlZ2lzdGVyZWQgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge0Jvb2xlYW59IGB0cnVlYCBpZiB0aGUgZXZlbnQgaGFkIGxpc3RlbmVycywgZWxzZSBgZmFsc2VgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmVtaXQgPSBmdW5jdGlvbiBlbWl0KGV2ZW50LCBhMSwgYTIsIGEzLCBhNCwgYTUpIHtcbiAgdmFyIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnQ7XG5cbiAgaWYgKCF0aGlzLl9ldmVudHNbZXZ0XSkgcmV0dXJuIGZhbHNlO1xuXG4gIHZhciBsaXN0ZW5lcnMgPSB0aGlzLl9ldmVudHNbZXZ0XVxuICAgICwgbGVuID0gYXJndW1lbnRzLmxlbmd0aFxuICAgICwgYXJnc1xuICAgICwgaTtcblxuICBpZiAobGlzdGVuZXJzLmZuKSB7XG4gICAgaWYgKGxpc3RlbmVycy5vbmNlKSB0aGlzLnJlbW92ZUxpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnMuZm4sIHVuZGVmaW5lZCwgdHJ1ZSk7XG5cbiAgICBzd2l0Y2ggKGxlbikge1xuICAgICAgY2FzZSAxOiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQpLCB0cnVlO1xuICAgICAgY2FzZSAyOiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExKSwgdHJ1ZTtcbiAgICAgIGNhc2UgMzogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSwgYTIpLCB0cnVlO1xuICAgICAgY2FzZSA0OiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiwgYTMpLCB0cnVlO1xuICAgICAgY2FzZSA1OiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiwgYTMsIGE0KSwgdHJ1ZTtcbiAgICAgIGNhc2UgNjogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSwgYTIsIGEzLCBhNCwgYTUpLCB0cnVlO1xuICAgIH1cblxuICAgIGZvciAoaSA9IDEsIGFyZ3MgPSBuZXcgQXJyYXkobGVuIC0xKTsgaSA8IGxlbjsgaSsrKSB7XG4gICAgICBhcmdzW2kgLSAxXSA9IGFyZ3VtZW50c1tpXTtcbiAgICB9XG5cbiAgICBsaXN0ZW5lcnMuZm4uYXBwbHkobGlzdGVuZXJzLmNvbnRleHQsIGFyZ3MpO1xuICB9IGVsc2Uge1xuICAgIHZhciBsZW5ndGggPSBsaXN0ZW5lcnMubGVuZ3RoXG4gICAgICAsIGo7XG5cbiAgICBmb3IgKGkgPSAwOyBpIDwgbGVuZ3RoOyBpKyspIHtcbiAgICAgIGlmIChsaXN0ZW5lcnNbaV0ub25jZSkgdGhpcy5yZW1vdmVMaXN0ZW5lcihldmVudCwgbGlzdGVuZXJzW2ldLmZuLCB1bmRlZmluZWQsIHRydWUpO1xuXG4gICAgICBzd2l0Y2ggKGxlbikge1xuICAgICAgICBjYXNlIDE6IGxpc3RlbmVyc1tpXS5mbi5jYWxsKGxpc3RlbmVyc1tpXS5jb250ZXh0KTsgYnJlYWs7XG4gICAgICAgIGNhc2UgMjogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQsIGExKTsgYnJlYWs7XG4gICAgICAgIGNhc2UgMzogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQsIGExLCBhMik7IGJyZWFrO1xuICAgICAgICBjYXNlIDQ6IGxpc3RlbmVyc1tpXS5mbi5jYWxsKGxpc3RlbmVyc1tpXS5jb250ZXh0LCBhMSwgYTIsIGEzKTsgYnJlYWs7XG4gICAgICAgIGRlZmF1bHQ6XG4gICAgICAgICAgaWYgKCFhcmdzKSBmb3IgKGogPSAxLCBhcmdzID0gbmV3IEFycmF5KGxlbiAtMSk7IGogPCBsZW47IGorKykge1xuICAgICAgICAgICAgYXJnc1tqIC0gMV0gPSBhcmd1bWVudHNbal07XG4gICAgICAgICAgfVxuXG4gICAgICAgICAgbGlzdGVuZXJzW2ldLmZuLmFwcGx5KGxpc3RlbmVyc1tpXS5jb250ZXh0LCBhcmdzKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICByZXR1cm4gdHJ1ZTtcbn07XG5cbi8qKlxuICogQWRkIGEgbGlzdGVuZXIgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBbY29udGV4dD10aGlzXSBUaGUgY29udGV4dCB0byBpbnZva2UgdGhlIGxpc3RlbmVyIHdpdGguXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfSBgdGhpc2AuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUub24gPSBmdW5jdGlvbiBvbihldmVudCwgZm4sIGNvbnRleHQpIHtcbiAgcmV0dXJuIGFkZExpc3RlbmVyKHRoaXMsIGV2ZW50LCBmbiwgY29udGV4dCwgZmFsc2UpO1xufTtcblxuLyoqXG4gKiBBZGQgYSBvbmUtdGltZSBsaXN0ZW5lciBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IFtjb250ZXh0PXRoaXNdIFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vbmNlID0gZnVuY3Rpb24gb25jZShldmVudCwgZm4sIGNvbnRleHQpIHtcbiAgcmV0dXJuIGFkZExpc3RlbmVyKHRoaXMsIGV2ZW50LCBmbiwgY29udGV4dCwgdHJ1ZSk7XG59O1xuXG4vKipcbiAqIFJlbW92ZSB0aGUgbGlzdGVuZXJzIG9mIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gT25seSByZW1vdmUgdGhlIGxpc3RlbmVycyB0aGF0IG1hdGNoIHRoaXMgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgT25seSByZW1vdmUgdGhlIGxpc3RlbmVycyB0aGF0IGhhdmUgdGhpcyBjb250ZXh0LlxuICogQHBhcmFtIHtCb29sZWFufSBvbmNlIE9ubHkgcmVtb3ZlIG9uZS10aW1lIGxpc3RlbmVycy5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVMaXN0ZW5lciA9IGZ1bmN0aW9uIHJlbW92ZUxpc3RlbmVyKGV2ZW50LCBmbiwgY29udGV4dCwgb25jZSkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcblxuICBpZiAoIXRoaXMuX2V2ZW50c1tldnRdKSByZXR1cm4gdGhpcztcbiAgaWYgKCFmbikge1xuICAgIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgICByZXR1cm4gdGhpcztcbiAgfVxuXG4gIHZhciBsaXN0ZW5lcnMgPSB0aGlzLl9ldmVudHNbZXZ0XTtcblxuICBpZiAobGlzdGVuZXJzLmZuKSB7XG4gICAgaWYgKFxuICAgICAgbGlzdGVuZXJzLmZuID09PSBmbiAmJlxuICAgICAgKCFvbmNlIHx8IGxpc3RlbmVycy5vbmNlKSAmJlxuICAgICAgKCFjb250ZXh0IHx8IGxpc3RlbmVycy5jb250ZXh0ID09PSBjb250ZXh0KVxuICAgICkge1xuICAgICAgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICAgIH1cbiAgfSBlbHNlIHtcbiAgICBmb3IgKHZhciBpID0gMCwgZXZlbnRzID0gW10sIGxlbmd0aCA9IGxpc3RlbmVycy5sZW5ndGg7IGkgPCBsZW5ndGg7IGkrKykge1xuICAgICAgaWYgKFxuICAgICAgICBsaXN0ZW5lcnNbaV0uZm4gIT09IGZuIHx8XG4gICAgICAgIChvbmNlICYmICFsaXN0ZW5lcnNbaV0ub25jZSkgfHxcbiAgICAgICAgKGNvbnRleHQgJiYgbGlzdGVuZXJzW2ldLmNvbnRleHQgIT09IGNvbnRleHQpXG4gICAgICApIHtcbiAgICAgICAgZXZlbnRzLnB1c2gobGlzdGVuZXJzW2ldKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvL1xuICAgIC8vIFJlc2V0IHRoZSBhcnJheSwgb3IgcmVtb3ZlIGl0IGNvbXBsZXRlbHkgaWYgd2UgaGF2ZSBubyBtb3JlIGxpc3RlbmVycy5cbiAgICAvL1xuICAgIGlmIChldmVudHMubGVuZ3RoKSB0aGlzLl9ldmVudHNbZXZ0XSA9IGV2ZW50cy5sZW5ndGggPT09IDEgPyBldmVudHNbMF0gOiBldmVudHM7XG4gICAgZWxzZSBjbGVhckV2ZW50KHRoaXMsIGV2dCk7XG4gIH1cblxuICByZXR1cm4gdGhpcztcbn07XG5cbi8qKlxuICogUmVtb3ZlIGFsbCBsaXN0ZW5lcnMsIG9yIHRob3NlIG9mIHRoZSBzcGVjaWZpZWQgZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IFtldmVudF0gVGhlIGV2ZW50IG5hbWUuXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfSBgdGhpc2AuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUucmVtb3ZlQWxsTGlzdGVuZXJzID0gZnVuY3Rpb24gcmVtb3ZlQWxsTGlzdGVuZXJzKGV2ZW50KSB7XG4gIHZhciBldnQ7XG5cbiAgaWYgKGV2ZW50KSB7XG4gICAgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcbiAgICBpZiAodGhpcy5fZXZlbnRzW2V2dF0pIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgfSBlbHNlIHtcbiAgICB0aGlzLl9ldmVudHMgPSBuZXcgRXZlbnRzKCk7XG4gICAgdGhpcy5fZXZlbnRzQ291bnQgPSAwO1xuICB9XG5cbiAgcmV0dXJuIHRoaXM7XG59O1xuXG4vL1xuLy8gQWxpYXMgbWV0aG9kcyBuYW1lcyBiZWNhdXNlIHBlb3BsZSByb2xsIGxpa2UgdGhhdC5cbi8vXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLm9mZiA9IEV2ZW50RW1pdHRlci5wcm90b3R5cGUucmVtb3ZlTGlzdGVuZXI7XG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmFkZExpc3RlbmVyID0gRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vbjtcblxuLy9cbi8vIEV4cG9zZSB0aGUgcHJlZml4LlxuLy9cbkV2ZW50RW1pdHRlci5wcmVmaXhlZCA9IHByZWZpeDtcblxuLy9cbi8vIEFsbG93IGBFdmVudEVtaXR0ZXJgIHRvIGJlIGltcG9ydGVkIGFzIG1vZHVsZSBuYW1lc3BhY2UuXG4vL1xuRXZlbnRFbWl0dGVyLkV2ZW50RW1pdHRlciA9IEV2ZW50RW1pdHRlcjtcblxuLy9cbi8vIEV4cG9zZSB0aGUgbW9kdWxlLlxuLy9cbmlmICgndW5kZWZpbmVkJyAhPT0gdHlwZW9mIG1vZHVsZSkge1xuICBtb2R1bGUuZXhwb3J0cyA9IEV2ZW50RW1pdHRlcjtcbn1cbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBUcmFmZmljU2ltdWxhdGlvbiB9IGZyb20gJy4vc2ltdWxhdGlvbic7XG5pbXBvcnQgeyBBdWRpb0NvbnRyb2xsZXIgfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7IEh1ZENvbnRyb2xsZXIgfSBmcm9tICcuL2h1ZCc7XG5pbXBvcnQgeyBUcmFuc2l0U2NlbmUgfSBmcm9tICcuL3NjZW5lcy9UcmFuc2l0U2NlbmUnO1xuaW1wb3J0IHR5cGUgeyBHYW1lSGFuZGxlLCBKdW5jdGlvbk1vZGUgfSBmcm9tICcuL3R5cGVzJztcblxuZnVuY3Rpb24gZW5hYmxlVGlsZVNwcml0ZUhhcmR3YXJlUmVwZWF0KGdhbWU6IFBoYXNlci5HYW1lKTogdm9pZCB7XG4gIGNvbnN0IG5vZGVzID0gKGdhbWUucmVuZGVyZXIgYXMgdW5rbm93biBhcyB7IHJlbmRlck5vZGVzPzogeyBnZXROb2RlPzogKGs6IHN0cmluZykgPT4gYW55IH0gfSk/LnJlbmRlck5vZGVzO1xuICBjb25zdCBzdWJtaXR0ZXIgPSBub2Rlcz8uZ2V0Tm9kZT8uKCdTdWJtaXR0ZXJUaWxlU3ByaXRlJyk7XG4gIGNvbnN0IHRleHR1cmVyID0gbm9kZXM/LmdldE5vZGU/LignVGV4dHVyZXJUaWxlU3ByaXRlJyk7XG4gIGlmICghc3VibWl0dGVyIHx8ICF0ZXh0dXJlciB8fCB0ZXh0dXJlci5faHdSZXBlYXRQYXRjaGVkKSByZXR1cm47XG4gIHRleHR1cmVyLl9od1JlcGVhdFBhdGNoZWQgPSB0cnVlO1xuICBjb25zdCBvcmlnUnVuID0gdGV4dHVyZXIucnVuO1xuICB0ZXh0dXJlci5ydW4gPSBmdW5jdGlvbiAodGhpczogYW55LCBjdHg6IGFueSwgZ286IGFueSwgZWw6IGFueSkge1xuICAgIG9yaWdSdW4uY2FsbCh0aGlzLCBjdHgsIGdvLCBlbCk7XG4gICAgY29uc3QgZiA9IHRoaXMuZnJhbWU7XG4gICAgY29uc3QgZ2xUZXggPSBmPy5zb3VyY2U/LmdsVGV4dHVyZTtcbiAgICBjb25zdCBod1JlcGVhdCA9XG4gICAgICAhZ28uaXNDcm9wcGVkICYmXG4gICAgICBnbFRleD8ud3JhcFMgPT09IFBoYXNlci5UZXh0dXJlcy5XcmFwTW9kZS5SRVBFQVQgJiZcbiAgICAgIGdsVGV4Py53cmFwVCA9PT0gUGhhc2VyLlRleHR1cmVzLldyYXBNb2RlLlJFUEVBVCAmJlxuICAgICAgZi51MCA9PT0gMCAmJlxuICAgICAgZi52MCA9PT0gMSAmJlxuICAgICAgZi51MSA9PT0gMSAmJlxuICAgICAgZi52MSA9PT0gMDtcbiAgICBzdWJtaXR0ZXIuX3JlbmRlck9wdGlvbnMud3JhcEZyYW1lID0gIWh3UmVwZWF0O1xuICAgIGlmIChod1JlcGVhdCkge1xuICAgICAgY29uc3QgcSA9IHRoaXMudXZNYXRyaXgucXVhZDtcbiAgICAgIHFbMV0gPSAxIC0gcVsxXTtcbiAgICAgIHFbM10gPSAxIC0gcVszXTtcbiAgICAgIHFbNV0gPSAxIC0gcVs1XTtcbiAgICAgIHFbN10gPSAxIC0gcVs3XTtcbiAgICB9XG4gIH07XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3RzdHJhcCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgdHJ5IHtcbiAgICBhd2FpdCBkb2N1bWVudC5mb250cy5yZWFkeTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gUHJvY2VlZCBjbGVhbmx5IGlmIGZvbnRzIEFQSSB1bmF2YWlsYWJsZVxuICB9XG5cbiAgY29uc3Qgc2ltID0gbmV3IFRyYWZmaWNTaW11bGF0aW9uKCk7XG4gIGNvbnN0IGF1ZGlvID0gbmV3IEF1ZGlvQ29udHJvbGxlcigpO1xuICB2b2lkIGF1ZGlvLnByZWxvYWQoKTtcblxuICBjb25zdCBodWQgPSBuZXcgSHVkQ29udHJvbGxlcihzaW0sIGF1ZGlvKTtcbiAgY29uc3QgdHJhbnNpdFNjZW5lID0gbmV3IFRyYW5zaXRTY2VuZSgpO1xuICB0cmFuc2l0U2NlbmUuYmluZFN5c3RlbXMoc2ltLCBhdWRpbywgKCkgPT4ge1xuICAgIGh1ZC5tYXJrU2NlbmVSZWFkeSgpO1xuICB9KTtcblxuICBjb25zdCBnYW1lID0gbmV3IFBoYXNlci5HYW1lKHtcbiAgICB0eXBlOiBQaGFzZXIuQVVUTyxcbiAgICBwYXJlbnQ6ICdnYW1lLWNvbnRhaW5lcicsXG4gICAgd2lkdGg6IHdpbmRvdy5pbm5lcldpZHRoLFxuICAgIGhlaWdodDogd2luZG93LmlubmVySGVpZ2h0LFxuICAgIGJhY2tncm91bmRDb2xvcjogJyMwYTEwMWInLFxuICAgIHJlbmRlcjoge1xuICAgICAgYW50aWFsaWFzOiB0cnVlLFxuICAgICAgbWlwbWFwRmlsdGVyOiAnTElORUFSX01JUE1BUF9MSU5FQVInXG4gICAgfSxcbiAgICBzY2FsZToge1xuICAgICAgbW9kZTogUGhhc2VyLlNjYWxlLlJFU0laRSxcbiAgICAgIGF1dG9DZW50ZXI6IFBoYXNlci5TY2FsZS5OT19DRU5URVJcbiAgICB9LFxuICAgIHNjZW5lOiBbdHJhbnNpdFNjZW5lXSxcbiAgICBjYWxsYmFja3M6IHtcbiAgICAgIHBvc3RCb290OiAoZykgPT4ge1xuICAgICAgICBlbmFibGVUaWxlU3ByaXRlSGFyZHdhcmVSZXBlYXQoZyk7XG4gICAgICAgIGNvbnN0IGNhbnZhcyA9IGcuY2FudmFzO1xuICAgICAgICBpZiAoY2FudmFzKSB7XG4gICAgICAgICAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3dlYmdsY29udGV4dGxvc3QnLCAoZXYpID0+IHtcbiAgICAgICAgICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgICBzaW0ucGF1c2VkID0gdHJ1ZTtcbiAgICAgICAgICB9KTtcbiAgICAgICAgICBjYW52YXMuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0cmVzdG9yZWQnLCAoKSA9PiB7XG4gICAgICAgICAgICBzaW0ucGF1c2VkID0gZmFsc2U7XG4gICAgICAgICAgfSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gIH0pO1xuXG4gIC8vIEV4cG9zZSBkZXRlcm1pbmlzdGljIGhhbmRsZSBmb3IgcGxheXRlc3RpbmcgYW5kIGluc3BlY3Rpb25cbiAgY29uc3QgaGFuZGxlOiBHYW1lSGFuZGxlID0ge1xuICAgIGdldCBzdGF0ZSgpIHtcbiAgICAgIGNvbnN0IHNuYXAgPSBzaW0uZ2V0U25hcHNob3QoKTtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHNjcmVlbjogc25hcC5zY3JlZW4sXG4gICAgICAgIHNjb3JlOiBzbmFwLnBwaCxcbiAgICAgICAgbGl2ZXM6IHNuYXAucmF0aW5nLFxuICAgICAgICBwbGF5ZXI6IHtcbiAgICAgICAgICBzZWN0b3JJbmRleDogc25hcC5zZWN0b3JJbmRleCxcbiAgICAgICAgICBzZWxlY3RlZEp1bmN0aW9uSWQ6IHNpbS5zZWxlY3RlZEp1bmN0aW9uSWQsXG4gICAgICAgICAgcHBoOiBzbmFwLnBwaCxcbiAgICAgICAgICByYXRpbmc6IHNuYXAucmF0aW5nLFxuICAgICAgICAgIHN0YWJpbGl6ZVByb2dyZXNzOiBzbmFwLnN0YWJpbGl6ZVByb2dyZXNzXG4gICAgICAgIH0sXG4gICAgICAgIGdyaWRsb2NrQ291bnQ6IHNuYXAuZ3JpZGxvY2tDb3VudCxcbiAgICAgICAgcGF4UGVyTGFuZU1pbjogc25hcC5wYXhQZXJMYW5lTWluXG4gICAgICB9O1xuICAgIH0sXG4gICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgc2ltLnNpbShzZWNvbmRzKTtcbiAgICB9LFxuICAgIHBhdXNlKCkge1xuICAgICAgc2ltLnBhdXNlZCA9IHRydWU7XG4gICAgfSxcbiAgICByZXN1bWUoKSB7XG4gICAgICBzaW0ucGF1c2VkID0gZmFsc2U7XG4gICAgfSxcbiAgICBzZWxlY3RTZWN0b3IoaW5kZXg6IG51bWJlcikge1xuICAgICAgc2ltLmxvYWRTZWN0b3IoaW5kZXgsICdwbGF5aW5nJyk7XG4gICAgfSxcbiAgICBzZWxlY3RKdW5jdGlvbihpZDogc3RyaW5nKSB7XG4gICAgICBzaW0uc2VsZWN0SnVuY3Rpb24oaWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlQnVzTGFuZShzZWdJZDogc3RyaW5nKSB7XG4gICAgICBzaW0udG9nZ2xlQnVzTGFuZShzZWdJZCk7XG4gICAgfSxcbiAgICBzZXRKdW5jdGlvbk1vZGUoaWQ6IHN0cmluZywgbW9kZTogSnVuY3Rpb25Nb2RlKSB7XG4gICAgICBzaW0uc2V0SnVuY3Rpb25Nb2RlKGlkLCBtb2RlKTtcbiAgICB9LFxuICAgIHNldEp1bmN0aW9uT2Zmc2V0KGlkOiBzdHJpbmcsIG9mZnNldDogbnVtYmVyKSB7XG4gICAgICBzaW0uc2V0SnVuY3Rpb25PZmZzZXQoaWQsIG9mZnNldCk7XG4gICAgfSxcbiAgICBzZXRKdW5jdGlvblNwbGl0KGlkOiBzdHJpbmcsIHNwbGl0OiBudW1iZXIpIHtcbiAgICAgIHNpbS5zZXRKdW5jdGlvblNwbGl0KGlkLCBzcGxpdCk7XG4gICAgfVxuICB9O1xuXG4gIHdpbmRvdy5nYW1lID0gaGFuZGxlO1xuXG4gIC8vIEhhcmR3YXJlIGdhbWVwYWQgcG9sbGluZyBmb3IganVuY3Rpb24gY3ljbGluZyAmIG9mZnNldCB0dW5pbmdcbiAgbGV0IGxhc3RQYWRUaW1lID0gMDtcbiAgY29uc3QgcG9sbEdhbWVwYWQgPSAobm93OiBudW1iZXIpID0+IHtcbiAgICBpZiAoc2ltLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIG5vdyAtIGxhc3RQYWRUaW1lID4gMTgwKSB7XG4gICAgICBjb25zdCBwYWRzID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzPy4oKSA/PyBbXTtcbiAgICAgIGNvbnN0IHBhZCA9IHBhZHNbMF07XG4gICAgICBpZiAocGFkKSB7XG4gICAgICAgIGNvbnN0IGlkeCA9IHNpbS5qdW5jdGlvbnMuZmluZEluZGV4KChqKSA9PiBqLmlkID09PSBzaW0uc2VsZWN0ZWRKdW5jdGlvbklkKTtcbiAgICAgICAgaWYgKHBhZC5idXR0b25zWzRdPy5wcmVzc2VkICYmIGlkeCA+PSAwKSB7XG4gICAgICAgICAgc2ltLnNlbGVjdEp1bmN0aW9uKHNpbS5qdW5jdGlvbnNbKGlkeCAtIDEgKyBzaW0uanVuY3Rpb25zLmxlbmd0aCkgJSBzaW0uanVuY3Rpb25zLmxlbmd0aF0uaWQpO1xuICAgICAgICAgIGxhc3RQYWRUaW1lID0gbm93O1xuICAgICAgICB9IGVsc2UgaWYgKHBhZC5idXR0b25zWzVdPy5wcmVzc2VkICYmIGlkeCA+PSAwKSB7XG4gICAgICAgICAgc2ltLnNlbGVjdEp1bmN0aW9uKHNpbS5qdW5jdGlvbnNbKGlkeCArIDEpICUgc2ltLmp1bmN0aW9ucy5sZW5ndGhdLmlkKTtcbiAgICAgICAgICBsYXN0UGFkVGltZSA9IG5vdztcbiAgICAgICAgfSBlbHNlIGlmIChwYWQuYnV0dG9uc1sxNF0/LnByZXNzZWQpIHtcbiAgICAgICAgICBjb25zdCBqID0gc2ltLmdldEp1bmN0aW9uKHNpbS5zZWxlY3RlZEp1bmN0aW9uSWQpO1xuICAgICAgICAgIGlmIChqKSBzaW0uc2V0SnVuY3Rpb25PZmZzZXQoai5pZCwgai5vZmZzZXQgLSAxKTtcbiAgICAgICAgICBsYXN0UGFkVGltZSA9IG5vdztcbiAgICAgICAgfSBlbHNlIGlmIChwYWQuYnV0dG9uc1sxNV0/LnByZXNzZWQpIHtcbiAgICAgICAgICBjb25zdCBqID0gc2ltLmdldEp1bmN0aW9uKHNpbS5zZWxlY3RlZEp1bmN0aW9uSWQpO1xuICAgICAgICAgIGlmIChqKSBzaW0uc2V0SnVuY3Rpb25PZmZzZXQoai5pZCwgai5vZmZzZXQgKyAxKTtcbiAgICAgICAgICBsYXN0UGFkVGltZSA9IG5vdztcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUocG9sbEdhbWVwYWQpO1xuICB9O1xuICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUocG9sbEdhbWVwYWQpO1xuXG4gIC8vIENsZWFuIHVwIG9uIHBhZ2UgdW5sb2FkXG4gIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdiZWZvcmV1bmxvYWQnLCAoKSA9PiB7XG4gICAgYXVkaW8uZGlzcG9zZSgpO1xuICAgIGdhbWUuZGVzdHJveSh0cnVlKTtcbiAgfSk7XG59XG5cbnZvaWQgYm9vdHN0cmFwKCk7XG4iLCAiaW1wb3J0IEV2ZW50RW1pdHRlciBmcm9tICcuL2luZGV4LmpzJ1xuXG5leHBvcnQgeyBFdmVudEVtaXR0ZXIgfVxuZXhwb3J0IGRlZmF1bHQgRXZlbnRFbWl0dGVyXG4iLCAiaW1wb3J0IHR5cGUgeyBTZWN0b3JDb25maWcgfSBmcm9tICcuL3R5cGVzJztcblxuLyoqXG4gKiBGb3VyIHByb2dyZXNzaXZlIGRvd250b3duIGNvcnJpZG9yIHNlY3RvcnMuXG4gKiBUcmF2ZWwgc3BlZWQgZm9yIGNhcnMvYnVzZXMgb24gbWFpbiBjb3JyaWRvcnMgaXMgfjEzNSBweC9zLCBzbyAyNzAgcHggc3BhY2luZ1xuICogY29ycmVzcG9uZHMgdG8gfjJzXHUyMDEzM3MgZ3JlZW4td2F2ZSBvZmZzZXQgc3RlcHMhXG4gKi9cbmV4cG9ydCBjb25zdCBTRUNUT1JTOiBTZWN0b3JDb25maWdbXSA9IFtcbiAge1xuICAgIGluZGV4OiAwLFxuICAgIGNvZGU6ICdTRUNUT1IgMSAvIDQnLFxuICAgIG5hbWU6ICdNaWR0b3duIFNwaW5lJyxcbiAgICBzdWJ0aXRsZTogJ0FsaWduIHRoZSAzLWp1bmN0aW9uIGdyZWVuIHdhdmUgYWxvbmcgQ2VudHJhbCBBdmUgdG8gY2xlYXIgcnVzaC1ob3VyIHF1ZXVlcy4nLFxuICAgIHdvcmxkV2lkdGg6IDExMjAsXG4gICAgd29ybGRIZWlnaHQ6IDU2MCxcbiAgICBjeWNsZUR1cmF0aW9uOiAxMixcbiAgICB0YXJnZXRQcGg6IDM2MDAsXG4gICAgdGFyZ2V0UmF0aW5nOiA3NSxcbiAgICBzdGFiaWxpemVTZWNvbmRzOiAxMCxcbiAgICBtYXhCdXNMYW5lczogMixcbiAgICBtYXhSb3VuZGFib3V0czogMSxcbiAgICBncmlkbG9ja1RocmVzaG9sZDogOSxcbiAgICBqdW5jdGlvbnM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdKMScsXG4gICAgICAgIGxhYmVsOiAnSjEgXHUwMEI3IENlbnRyYWwgJiAxc3QnLFxuICAgICAgICB4OiAyNjAsXG4gICAgICAgIHk6IDI4MCxcbiAgICAgICAgaW5pdGlhbE9mZnNldDogMCxcbiAgICAgICAgaW5pdGlhbEV3U3BsaXQ6IDAuNDUsXG4gICAgICAgIGluaXRpYWxNb2RlOiAnc2lnbmFsJyxcbiAgICAgICAgbnNEZW1hbmQ6IDAuMjIsXG4gICAgICAgIG5zQnVzUmF0aW86IDAuMDgsXG4gICAgICAgIGlkZWFsV2F2ZU5vdGU6ICdBbmNob3IganVuY3Rpb246IFRyeSAwcyBvZmZzZXQgJiA2MCUgRS1XIHNwbGl0LidcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnSjInLFxuICAgICAgICBsYWJlbDogJ0oyIFx1MDBCNyBDZW50cmFsICYgMm5kJyxcbiAgICAgICAgeDogNTYwLFxuICAgICAgICB5OiAyODAsXG4gICAgICAgIGluaXRpYWxPZmZzZXQ6IDcsXG4gICAgICAgIGluaXRpYWxFd1NwbGl0OiAwLjQsXG4gICAgICAgIGluaXRpYWxNb2RlOiAnc2lnbmFsJyxcbiAgICAgICAgbnNEZW1hbmQ6IDAuMjgsXG4gICAgICAgIG5zQnVzUmF0aW86IDAuMSxcbiAgICAgICAgaWRlYWxXYXZlTm90ZTogJzMwMHB4IGVhc3Qgb2YgSjEgKH4yc1x1MjAxMzNzIHRyYXZlbCkuIFN5bmMgb2Zmc2V0ICsycyBmcm9tIEoxLidcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnSjMnLFxuICAgICAgICBsYWJlbDogJ0ozIFx1MDBCNyBDZW50cmFsICYgM3JkJyxcbiAgICAgICAgeDogODYwLFxuICAgICAgICB5OiAyODAsXG4gICAgICAgIGluaXRpYWxPZmZzZXQ6IDEsXG4gICAgICAgIGluaXRpYWxFd1NwbGl0OiAwLjQ1LFxuICAgICAgICBpbml0aWFsTW9kZTogJ3NpZ25hbCcsXG4gICAgICAgIG5zRGVtYW5kOiAwLjIyLFxuICAgICAgICBuc0J1c1JhdGlvOiAwLjA4LFxuICAgICAgICBpZGVhbFdhdmVOb3RlOiAnMzAwcHggZWFzdCBvZiBKMiAofjJzXHUyMDEzM3MgdHJhdmVsKS4gU3luYyBvZmZzZXQgKzJzIGZyb20gSjIuJ1xuICAgICAgfVxuICAgIF0sXG4gICAgc2VnbWVudHM6IFtcbiAgICAgIHsgaWQ6ICdTMScsIGxhYmVsOiAnQlJUIEoxXHUyMDEzSjInLCBmcm9tSWQ6ICdKMScsIHRvSWQ6ICdKMicsIGF4aXM6ICdIJywgaW5pdGlhbEJ1c0xhbmU6IGZhbHNlIH0sXG4gICAgICB7IGlkOiAnUzInLCBsYWJlbDogJ0JSVCBKMlx1MjAxM0ozJywgZnJvbUlkOiAnSjInLCB0b0lkOiAnSjMnLCBheGlzOiAnSCcsIGluaXRpYWxCdXNMYW5lOiBmYWxzZSB9XG4gICAgXSxcbiAgICBjb3JyaWRvcnM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdDX01BSU4nLFxuICAgICAgICBheGlzOiAnSCcsXG4gICAgICAgIGNvb3JkOiAyODAsXG4gICAgICAgIGp1bmN0aW9uSWRzOiBbJ0oxJywgJ0oyJywgJ0ozJ10sXG4gICAgICAgIGRlbWFuZEZvcndhcmQ6IDAuNTYsXG4gICAgICAgIGRlbWFuZEJhY2t3YXJkOiAwLjQ2LFxuICAgICAgICBidXNSYXRpbzogMC4yNFxuICAgICAgfVxuICAgIF1cbiAgfSxcbiAge1xuICAgIGluZGV4OiAxLFxuICAgIGNvZGU6ICdTRUNUT1IgMiAvIDQnLFxuICAgIG5hbWU6ICdDcm9zc3Rvd24gRXhwcmVzcycsXG4gICAgc3VidGl0bGU6ICdIZWF2eSBjb21tdXRlciBidXMgZGVtYW5kIGlzIHRyYXBwZWQgYmVoaW5kIGNhcnMuIEFjdGl2YXRlIERlZGljYXRlZCBCdXMgTGFuZXMgYW5kIHN5bmMgNCBqdW5jdGlvbnMuJyxcbiAgICB3b3JsZFdpZHRoOiAxMjQwLFxuICAgIHdvcmxkSGVpZ2h0OiA1NjAsXG4gICAgY3ljbGVEdXJhdGlvbjogMTIsXG4gICAgdGFyZ2V0UHBoOiA1MDAwLFxuICAgIHRhcmdldFJhdGluZzogNzgsXG4gICAgc3RhYmlsaXplU2Vjb25kczogMTIsXG4gICAgbWF4QnVzTGFuZXM6IDMsXG4gICAgbWF4Um91bmRhYm91dHM6IDEsXG4gICAgZ3JpZGxvY2tUaHJlc2hvbGQ6IDksXG4gICAganVuY3Rpb25zOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnSjEnLFxuICAgICAgICBsYWJlbDogJ0oxIFx1MDBCNyBNYXJrZXQgJiBXZXN0JyxcbiAgICAgICAgeDogMjAwLFxuICAgICAgICB5OiAyODAsXG4gICAgICAgIGluaXRpYWxPZmZzZXQ6IDAsXG4gICAgICAgIGluaXRpYWxFd1NwbGl0OiAwLjQ1LFxuICAgICAgICBpbml0aWFsTW9kZTogJ3NpZ25hbCcsXG4gICAgICAgIG5zRGVtYW5kOiAwLjI0LFxuICAgICAgICBuc0J1c1JhdGlvOiAwLjEsXG4gICAgICAgIGlkZWFsV2F2ZU5vdGU6ICdDb3JyaWRvciBlbnRyeTogS2VlcCAwcyBvZmZzZXQgJiA2MCUrIEUtVyBncmVlbi4nXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ0oyJyxcbiAgICAgICAgbGFiZWw6ICdKMiBcdTAwQjcgTWFya2V0ICYgUGxhemEnLFxuICAgICAgICB4OiA0ODAsXG4gICAgICAgIHk6IDI4MCxcbiAgICAgICAgaW5pdGlhbE9mZnNldDogNixcbiAgICAgICAgaW5pdGlhbEV3U3BsaXQ6IDAuMzUsXG4gICAgICAgIGluaXRpYWxNb2RlOiAnc2lnbmFsJyxcbiAgICAgICAgbnNEZW1hbmQ6IDAuMzYsXG4gICAgICAgIG5zQnVzUmF0aW86IDAuMTIsXG4gICAgICAgIGlkZWFsV2F2ZU5vdGU6ICdIZWF2eSBjcm9zcy1zdHJlZXQhIFN5bmMgKzJzIG9yIGNvbnZlcnQgdG8gUm91bmRhYm91dC4nXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ0ozJyxcbiAgICAgICAgbGFiZWw6ICdKMyBcdTAwQjcgTWFya2V0ICYgQ2l2aWMnLFxuICAgICAgICB4OiA3NjAsXG4gICAgICAgIHk6IDI4MCxcbiAgICAgICAgaW5pdGlhbE9mZnNldDogMTAsXG4gICAgICAgIGluaXRpYWxFd1NwbGl0OiAwLjQsXG4gICAgICAgIGluaXRpYWxNb2RlOiAnc2lnbmFsJyxcbiAgICAgICAgbnNEZW1hbmQ6IDAuMzIsXG4gICAgICAgIG5zQnVzUmF0aW86IDAuMTIsXG4gICAgICAgIGlkZWFsV2F2ZU5vdGU6ICcyODBweCBlYXN0IG9mIEoyLiBTeW5jICsycyBmcm9tIEoyICYgZW5hYmxlIEJSVC4nXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ0o0JyxcbiAgICAgICAgbGFiZWw6ICdKNCBcdTAwQjcgTWFya2V0ICYgRWFzdCcsXG4gICAgICAgIHg6IDEwNDAsXG4gICAgICAgIHk6IDI4MCxcbiAgICAgICAgaW5pdGlhbE9mZnNldDogMixcbiAgICAgICAgaW5pdGlhbEV3U3BsaXQ6IDAuNDUsXG4gICAgICAgIGluaXRpYWxNb2RlOiAnc2lnbmFsJyxcbiAgICAgICAgbnNEZW1hbmQ6IDAuMjQsXG4gICAgICAgIG5zQnVzUmF0aW86IDAuMSxcbiAgICAgICAgaWRlYWxXYXZlTm90ZTogJ0ZpbmFsIHdhdmUgZ2F0ZTogU3luYyArMnMgZnJvbSBKMyBmb3IgZnVsbCBleHByZXNzIGZsb3cuJ1xuICAgICAgfVxuICAgIF0sXG4gICAgc2VnbWVudHM6IFtcbiAgICAgIHsgaWQ6ICdTMScsIGxhYmVsOiAnQlJUIEoxXHUyMDEzSjInLCBmcm9tSWQ6ICdKMScsIHRvSWQ6ICdKMicsIGF4aXM6ICdIJywgaW5pdGlhbEJ1c0xhbmU6IGZhbHNlIH0sXG4gICAgICB7IGlkOiAnUzInLCBsYWJlbDogJ0JSVCBKMlx1MjAxM0ozJywgZnJvbUlkOiAnSjInLCB0b0lkOiAnSjMnLCBheGlzOiAnSCcsIGluaXRpYWxCdXNMYW5lOiBmYWxzZSB9LFxuICAgICAgeyBpZDogJ1MzJywgbGFiZWw6ICdCUlQgSjNcdTIwMTNKNCcsIGZyb21JZDogJ0ozJywgdG9JZDogJ0o0JywgYXhpczogJ0gnLCBpbml0aWFsQnVzTGFuZTogZmFsc2UgfVxuICAgIF0sXG4gICAgY29ycmlkb3JzOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnQ19NQUlOJyxcbiAgICAgICAgYXhpczogJ0gnLFxuICAgICAgICBjb29yZDogMjgwLFxuICAgICAgICBqdW5jdGlvbklkczogWydKMScsICdKMicsICdKMycsICdKNCddLFxuICAgICAgICBkZW1hbmRGb3J3YXJkOiAwLjcyLFxuICAgICAgICBkZW1hbmRCYWNrd2FyZDogMC42MixcbiAgICAgICAgYnVzUmF0aW86IDAuM1xuICAgICAgfVxuICAgIF1cbiAgfSxcbiAge1xuICAgIGluZGV4OiAyLFxuICAgIGNvZGU6ICdTRUNUT1IgMyAvIDQnLFxuICAgIG5hbWU6ICdDaXZpYyBQbGF6YSBHcmlkJyxcbiAgICBzdWJ0aXRsZTogJ0NoYW90aWMgMlx1MDBENzIgZG93bnRvd24gYXJ0ZXJpYWwgZ3JpZCEgQ29udmVydCBoaWdoLWNvbmZsaWN0IGNyb3NzIGp1bmN0aW9ucyBpbnRvIFJvdW5kYWJvdXRzLicsXG4gICAgd29ybGRXaWR0aDogMTEyMCxcbiAgICB3b3JsZEhlaWdodDogNjIwLFxuICAgIGN5Y2xlRHVyYXRpb246IDEyLFxuICAgIHRhcmdldFBwaDogNjgwMCxcbiAgICB0YXJnZXRSYXRpbmc6IDc4LFxuICAgIHN0YWJpbGl6ZVNlY29uZHM6IDEzLFxuICAgIG1heEJ1c0xhbmVzOiAyLFxuICAgIG1heFJvdW5kYWJvdXRzOiAyLFxuICAgIGdyaWRsb2NrVGhyZXNob2xkOiAxMCxcbiAgICBqdW5jdGlvbnM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdKMScsXG4gICAgICAgIGxhYmVsOiAnSjEgXHUwMEI3IE5vcnRoICYgT2FrJyxcbiAgICAgICAgeDogMzYwLFxuICAgICAgICB5OiAyMDUsXG4gICAgICAgIGluaXRpYWxPZmZzZXQ6IDAsXG4gICAgICAgIGluaXRpYWxFd1NwbGl0OiAwLjQ1LFxuICAgICAgICBpbml0aWFsTW9kZTogJ3NpZ25hbCcsXG4gICAgICAgIG5zRGVtYW5kOiAwLjM0LFxuICAgICAgICBuc0J1c1JhdGlvOiAwLjE2LFxuICAgICAgICBpZGVhbFdhdmVOb3RlOiAnTlcgSHViOiBIaWdoIE4tUyAmIEUtVyBjb25mbGljdC4gR3JlYXQgUm91bmRhYm91dCBjYW5kaWRhdGUuJ1xuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdKMicsXG4gICAgICAgIGxhYmVsOiAnSjIgXHUwMEI3IE5vcnRoICYgUGluZScsXG4gICAgICAgIHg6IDc2MCxcbiAgICAgICAgeTogMjA1LFxuICAgICAgICBpbml0aWFsT2Zmc2V0OiA2LFxuICAgICAgICBpbml0aWFsRXdTcGxpdDogMC40LFxuICAgICAgICBpbml0aWFsTW9kZTogJ3NpZ25hbCcsXG4gICAgICAgIG5zRGVtYW5kOiAwLjMyLFxuICAgICAgICBuc0J1c1JhdGlvOiAwLjE2LFxuICAgICAgICBpZGVhbFdhdmVOb3RlOiAnNDAwcHggZWFzdCBvZiBKMSAofjNzIHRyYXZlbCkuIFN5bmMgKzNzIGZyb20gSjEuJ1xuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdKMycsXG4gICAgICAgIGxhYmVsOiAnSjMgXHUwMEI3IFNvdXRoICYgT2FrJyxcbiAgICAgICAgeDogMzYwLFxuICAgICAgICB5OiA0MTUsXG4gICAgICAgIGluaXRpYWxPZmZzZXQ6IDcsXG4gICAgICAgIGluaXRpYWxFd1NwbGl0OiAwLjQsXG4gICAgICAgIGluaXRpYWxNb2RlOiAnc2lnbmFsJyxcbiAgICAgICAgbnNEZW1hbmQ6IDAuMzQsXG4gICAgICAgIG5zQnVzUmF0aW86IDAuMTYsXG4gICAgICAgIGlkZWFsV2F2ZU5vdGU6ICdTVyBIdWI6IEJhbGFuY2UgNTAvNTAgc3BsaXQgb3IgdXBncmFkZSB0byBUdXJibyBSb3VuZGFib3V0LidcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnSjQnLFxuICAgICAgICBsYWJlbDogJ0o0IFx1MDBCNyBTb3V0aCAmIFBpbmUnLFxuICAgICAgICB4OiA3NjAsXG4gICAgICAgIHk6IDQxNSxcbiAgICAgICAgaW5pdGlhbE9mZnNldDogMSxcbiAgICAgICAgaW5pdGlhbEV3U3BsaXQ6IDAuNDUsXG4gICAgICAgIGluaXRpYWxNb2RlOiAnc2lnbmFsJyxcbiAgICAgICAgbnNEZW1hbmQ6IDAuMzIsXG4gICAgICAgIG5zQnVzUmF0aW86IDAuMTYsXG4gICAgICAgIGlkZWFsV2F2ZU5vdGU6ICc0MDBweCBlYXN0IG9mIEozICh+M3MgdHJhdmVsKS4gU3luYyArM3MgZnJvbSBKMy4nXG4gICAgICB9XG4gICAgXSxcbiAgICBzZWdtZW50czogW1xuICAgICAgeyBpZDogJ1MxJywgbGFiZWw6ICdCUlQgTm9ydGgnLCBmcm9tSWQ6ICdKMScsIHRvSWQ6ICdKMicsIGF4aXM6ICdIJywgaW5pdGlhbEJ1c0xhbmU6IGZhbHNlIH0sXG4gICAgICB7IGlkOiAnUzInLCBsYWJlbDogJ0JSVCBTb3V0aCcsIGZyb21JZDogJ0ozJywgdG9JZDogJ0o0JywgYXhpczogJ0gnLCBpbml0aWFsQnVzTGFuZTogZmFsc2UgfVxuICAgIF0sXG4gICAgY29ycmlkb3JzOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnQ19OT1JUSCcsXG4gICAgICAgIGF4aXM6ICdIJyxcbiAgICAgICAgY29vcmQ6IDIwNSxcbiAgICAgICAganVuY3Rpb25JZHM6IFsnSjEnLCAnSjInXSxcbiAgICAgICAgZGVtYW5kRm9yd2FyZDogMC41NCxcbiAgICAgICAgZGVtYW5kQmFja3dhcmQ6IDAuNDgsXG4gICAgICAgIGJ1c1JhdGlvOiAwLjI4XG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ0NfU09VVEgnLFxuICAgICAgICBheGlzOiAnSCcsXG4gICAgICAgIGNvb3JkOiA0MTUsXG4gICAgICAgIGp1bmN0aW9uSWRzOiBbJ0ozJywgJ0o0J10sXG4gICAgICAgIGRlbWFuZEZvcndhcmQ6IDAuNTQsXG4gICAgICAgIGRlbWFuZEJhY2t3YXJkOiAwLjQ4LFxuICAgICAgICBidXNSYXRpbzogMC4yOFxuICAgICAgfVxuICAgIF1cbiAgfSxcbiAge1xuICAgIGluZGV4OiAzLFxuICAgIGNvZGU6ICdTRUNUT1IgNCAvIDQnLFxuICAgIG5hbWU6ICdNZXRybyBOZXh1cyBSdXNoJyxcbiAgICBzdWJ0aXRsZTogJ1NpeCBpbnRlcmxvY2tpbmcgNC13YXkgZG93bnRvd24ganVuY3Rpb25zIGF0IHBlYWsgcnVzaCBob3VyLiBDb21iaW5lIEdyZWVuIFdhdmVzLCBCUlQgJiBUdXJibyBSb3VuZGFib3V0cy4nLFxuICAgIHdvcmxkV2lkdGg6IDEyNDAsXG4gICAgd29ybGRIZWlnaHQ6IDYyMCxcbiAgICBjeWNsZUR1cmF0aW9uOiAxMixcbiAgICB0YXJnZXRQcGg6IDkwMDAsXG4gICAgdGFyZ2V0UmF0aW5nOiA4MCxcbiAgICBzdGFiaWxpemVTZWNvbmRzOiAxNCxcbiAgICBtYXhCdXNMYW5lczogNCxcbiAgICBtYXhSb3VuZGFib3V0czogMyxcbiAgICBncmlkbG9ja1RocmVzaG9sZDogMTAsXG4gICAganVuY3Rpb25zOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnSjEnLFxuICAgICAgICBsYWJlbDogJ0oxIFx1MDBCNyBVcHRvd24gV2VzdCcsXG4gICAgICAgIHg6IDI4MCxcbiAgICAgICAgeTogMjA1LFxuICAgICAgICBpbml0aWFsT2Zmc2V0OiAwLFxuICAgICAgICBpbml0aWFsRXdTcGxpdDogMC40NSxcbiAgICAgICAgaW5pdGlhbE1vZGU6ICdzaWduYWwnLFxuICAgICAgICBuc0RlbWFuZDogMC4yOCxcbiAgICAgICAgbnNCdXNSYXRpbzogMC4xNSxcbiAgICAgICAgaWRlYWxXYXZlTm90ZTogJ05vcnRoIENvcnJpZG9yIGFuY2hvcjogMHMgb2Zmc2V0LCA2MCUgRS1XLidcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnSjInLFxuICAgICAgICBsYWJlbDogJ0oyIFx1MDBCNyBVcHRvd24gQ29yZScsXG4gICAgICAgIHg6IDYyMCxcbiAgICAgICAgeTogMjA1LFxuICAgICAgICBpbml0aWFsT2Zmc2V0OiA3LFxuICAgICAgICBpbml0aWFsRXdTcGxpdDogMC4zNSxcbiAgICAgICAgaW5pdGlhbE1vZGU6ICdzaWduYWwnLFxuICAgICAgICBuc0RlbWFuZDogMC40LFxuICAgICAgICBuc0J1c1JhdGlvOiAwLjE4LFxuICAgICAgICBpZGVhbFdhdmVOb3RlOiAnUHJpbWFyeSBub3J0aGVybiBib3R0bGVuZWNrISBUdXJibyBSb3VuZGFib3V0IHNoaW5lcyBoZXJlLidcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnSjMnLFxuICAgICAgICBsYWJlbDogJ0ozIFx1MDBCNyBVcHRvd24gRWFzdCcsXG4gICAgICAgIHg6IDk2MCxcbiAgICAgICAgeTogMjA1LFxuICAgICAgICBpbml0aWFsT2Zmc2V0OiAyLFxuICAgICAgICBpbml0aWFsRXdTcGxpdDogMC40NSxcbiAgICAgICAgaW5pdGlhbE1vZGU6ICdzaWduYWwnLFxuICAgICAgICBuc0RlbWFuZDogMC4yOCxcbiAgICAgICAgbnNCdXNSYXRpbzogMC4xNSxcbiAgICAgICAgaWRlYWxXYXZlTm90ZTogJzM0MHB4IGVhc3Qgb2YgSjIgKH4zcyB0cmF2ZWwpLiBTeW5jIG9mZnNldCArM3MuJ1xuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdKNCcsXG4gICAgICAgIGxhYmVsOiAnSjQgXHUwMEI3IE1pZHRvd24gV2VzdCcsXG4gICAgICAgIHg6IDI4MCxcbiAgICAgICAgeTogNDE1LFxuICAgICAgICBpbml0aWFsT2Zmc2V0OiA1LFxuICAgICAgICBpbml0aWFsRXdTcGxpdDogMC40NSxcbiAgICAgICAgaW5pdGlhbE1vZGU6ICdzaWduYWwnLFxuICAgICAgICBuc0RlbWFuZDogMC4yOCxcbiAgICAgICAgbnNCdXNSYXRpbzogMC4xNSxcbiAgICAgICAgaWRlYWxXYXZlTm90ZTogJ1NvdXRoIENvcnJpZG9yIGFuY2hvcjogMHMgb2Zmc2V0LCA2MCUgRS1XLidcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnSjUnLFxuICAgICAgICBsYWJlbDogJ0o1IFx1MDBCNyBNaWR0b3duIENvcmUnLFxuICAgICAgICB4OiA2MjAsXG4gICAgICAgIHk6IDQxNSxcbiAgICAgICAgaW5pdGlhbE9mZnNldDogMTEsXG4gICAgICAgIGluaXRpYWxFd1NwbGl0OiAwLjM1LFxuICAgICAgICBpbml0aWFsTW9kZTogJ3NpZ25hbCcsXG4gICAgICAgIG5zRGVtYW5kOiAwLjQsXG4gICAgICAgIG5zQnVzUmF0aW86IDAuMTgsXG4gICAgICAgIGlkZWFsV2F2ZU5vdGU6ICdQcmltYXJ5IHNvdXRoZXJuIGJvdHRsZW5lY2shIENvbnZlcnQgdG8gUm91bmRhYm91dC4nXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ0o2JyxcbiAgICAgICAgbGFiZWw6ICdKNiBcdTAwQjcgTWlkdG93biBFYXN0JyxcbiAgICAgICAgeDogOTYwLFxuICAgICAgICB5OiA0MTUsXG4gICAgICAgIGluaXRpYWxPZmZzZXQ6IDQsXG4gICAgICAgIGluaXRpYWxFd1NwbGl0OiAwLjQ1LFxuICAgICAgICBpbml0aWFsTW9kZTogJ3NpZ25hbCcsXG4gICAgICAgIG5zRGVtYW5kOiAwLjI4LFxuICAgICAgICBuc0J1c1JhdGlvOiAwLjE1LFxuICAgICAgICBpZGVhbFdhdmVOb3RlOiAnMzQwcHggZWFzdCBvZiBKNSAofjNzIHRyYXZlbCkuIFN5bmMgb2Zmc2V0ICszcy4nXG4gICAgICB9XG4gICAgXSxcbiAgICBzZWdtZW50czogW1xuICAgICAgeyBpZDogJ1MxJywgbGFiZWw6ICdCUlQgTjFcdTIwMTMyJywgZnJvbUlkOiAnSjEnLCB0b0lkOiAnSjInLCBheGlzOiAnSCcsIGluaXRpYWxCdXNMYW5lOiBmYWxzZSB9LFxuICAgICAgeyBpZDogJ1MyJywgbGFiZWw6ICdCUlQgTjJcdTIwMTMzJywgZnJvbUlkOiAnSjInLCB0b0lkOiAnSjMnLCBheGlzOiAnSCcsIGluaXRpYWxCdXNMYW5lOiBmYWxzZSB9LFxuICAgICAgeyBpZDogJ1MzJywgbGFiZWw6ICdCUlQgUzRcdTIwMTM1JywgZnJvbUlkOiAnSjQnLCB0b0lkOiAnSjUnLCBheGlzOiAnSCcsIGluaXRpYWxCdXNMYW5lOiBmYWxzZSB9LFxuICAgICAgeyBpZDogJ1M0JywgbGFiZWw6ICdCUlQgUzVcdTIwMTM2JywgZnJvbUlkOiAnSjUnLCB0b0lkOiAnSjYnLCBheGlzOiAnSCcsIGluaXRpYWxCdXNMYW5lOiBmYWxzZSB9XG4gICAgXSxcbiAgICBjb3JyaWRvcnM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdDX05PUlRIJyxcbiAgICAgICAgYXhpczogJ0gnLFxuICAgICAgICBjb29yZDogMjA1LFxuICAgICAgICBqdW5jdGlvbklkczogWydKMScsICdKMicsICdKMyddLFxuICAgICAgICBkZW1hbmRGb3J3YXJkOiAwLjYyLFxuICAgICAgICBkZW1hbmRCYWNrd2FyZDogMC41NCxcbiAgICAgICAgYnVzUmF0aW86IDAuM1xuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdDX1NPVVRIJyxcbiAgICAgICAgYXhpczogJ0gnLFxuICAgICAgICBjb29yZDogNDE1LFxuICAgICAgICBqdW5jdGlvbklkczogWydKNCcsICdKNScsICdKNiddLFxuICAgICAgICBkZW1hbmRGb3J3YXJkOiAwLjYyLFxuICAgICAgICBkZW1hbmRCYWNrd2FyZDogMC41NCxcbiAgICAgICAgYnVzUmF0aW86IDAuM1xuICAgICAgfVxuICAgIF1cbiAgfVxuXTtcbiIsICJpbXBvcnQgRXZlbnRFbWl0dGVyIGZyb20gJ2V2ZW50ZW1pdHRlcjMnO1xuaW1wb3J0IHsgU0VDVE9SUyB9IGZyb20gJy4vbGV2ZWxzJztcbmltcG9ydCB0eXBlIHtcbiAgRGlyZWN0aW9uLFxuICBKdW5jdGlvbk1vZGUsXG4gIEp1bmN0aW9uU3RhdGUsXG4gIFB1bHNlRWZmZWN0LFxuICBTY3JlZW5TdGF0ZSxcbiAgU2VjdG9yQ29uZmlnLFxuICBTZWdtZW50U3RhdGUsXG4gIFNpZ25hbFBoYXNlLFxuICBTaW1TbmFwc2hvdCxcbiAgVmVoaWNsZUVudGl0eSxcbiAgVmVoaWNsZUtpbmRcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmludGVyZmFjZSBUaHJvdWdocHV0UmVjb3JkIHtcbiAgdGltZTogbnVtYmVyO1xuICBwYXg6IG51bWJlcjtcbiAgaXNCdXM6IGJvb2xlYW47XG4gIGp1bmN0aW9uSWQ/OiBzdHJpbmc7XG59XG5cbmNvbnN0IFlFTExPV19EVVJBVElPTiA9IDEuMTsgLy8gc2Vjb25kc1xuY29uc3QgTEFORV9PRkZTRVRfQ0FSID0gMTQ7XG5jb25zdCBMQU5FX09GRlNFVF9CUlQgPSAzMTtcbmNvbnN0IENBUl9TUEVFRCA9IDEzNTtcbmNvbnN0IEJVU19TUEVFRCA9IDExODtcbmNvbnN0IEJVU19CUlRfU1BFRUQgPSAxNTg7XG5jb25zdCBQUEhfU0NBTEUgPSA3ODA7IC8vIG1hcHMgc2ltLXNlYyBwYXNzZW5nZXIgdGhyb3VnaHB1dCB0byByZWFsaXN0aWMgdXJiYW4gUFBIXG5cbmZ1bmN0aW9uIG11bGJlcnJ5MzIoc2VlZDogbnVtYmVyKTogKCkgPT4gbnVtYmVyIHtcbiAgbGV0IGEgPSBzZWVkID4+PiAwO1xuICByZXR1cm4gKCkgPT4ge1xuICAgIGEgfD0gMDtcbiAgICBhID0gKGEgKyAweDZkMmI3OWY1KSB8IDA7XG4gICAgbGV0IHQgPSBNYXRoLmltdWwoYSBeIChhID4+PiAxNSksIDEgfCBhKTtcbiAgICB0ID0gKHQgKyBNYXRoLmltdWwodCBeICh0ID4+PiA3KSwgNjEgfCB0KSkgXiB0O1xuICAgIHJldHVybiAoKHQgXiAodCA+Pj4gMTQpKSA+Pj4gMCkgLyA0Mjk0OTY3Mjk2O1xuICB9O1xufVxuXG5leHBvcnQgY2xhc3MgVHJhZmZpY1NpbXVsYXRpb24ge1xuICBwdWJsaWMgcmVhZG9ubHkgZXZlbnRzID0gbmV3IEV2ZW50RW1pdHRlcigpO1xuXG4gIHB1YmxpYyBzY3JlZW46IFNjcmVlblN0YXRlID0gJ3RpdGxlJztcbiAgcHVibGljIHNlY3RvckluZGV4ID0gMDtcbiAgcHVibGljIHNlY3RvcjogU2VjdG9yQ29uZmlnID0gU0VDVE9SU1swXTtcblxuICBwdWJsaWMganVuY3Rpb25zOiBKdW5jdGlvblN0YXRlW10gPSBbXTtcbiAgcHVibGljIHNlZ21lbnRzOiBTZWdtZW50U3RhdGVbXSA9IFtdO1xuICBwdWJsaWMgdmVoaWNsZXM6IFZlaGljbGVFbnRpdHlbXSA9IFtdO1xuICBwdWJsaWMgcHVsc2VzOiBQdWxzZUVmZmVjdFtdID0gW107XG5cbiAgcHVibGljIHNlbGVjdGVkSnVuY3Rpb25JZCA9ICdKMSc7XG4gIHB1YmxpYyBzaW1UaW1lID0gMDtcbiAgcHVibGljIHBhdXNlZCA9IGZhbHNlO1xuICBwdWJsaWMgc3BlZWRNdWx0ID0gMTtcblxuICBwdWJsaWMgcHBoID0gMDtcbiAgcHVibGljIHBlYWtQcGggPSAwO1xuICBwdWJsaWMgcGF4UGVyTGFuZU1pbiA9IDA7XG4gIHB1YmxpYyBidXNQYXhTaGFyZSA9IDA7XG4gIHB1YmxpYyByYXRpbmcgPSA4NTtcbiAgcHVibGljIHN0YWJpbGl6ZVByb2dyZXNzID0gMDtcbiAgcHVibGljIGdyaWRsb2NrQ291bnQgPSAwO1xuICBwdWJsaWMgYm90dGxlbmVja0p1bmN0aW9uSWQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXG4gIHByaXZhdGUgcm5nOiAoKSA9PiBudW1iZXIgPSBtdWxiZXJyeTMyKDEwMSk7XG4gIHByaXZhdGUgbmV4dFZlaGljbGVJZCA9IDE7XG4gIHByaXZhdGUgbmV4dFB1bHNlSWQgPSAxO1xuICBwcml2YXRlIHNwYXduQWNjdW11bGF0b3JzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcbiAgcHJpdmF0ZSBleGl0UmVjb3JkczogVGhyb3VnaHB1dFJlY29yZFtdID0gW107XG4gIHByaXZhdGUganVuY3Rpb25SZWNvcmRzOiBUaHJvdWdocHV0UmVjb3JkW10gPSBbXTtcbiAgcHJpdmF0ZSBmbHVzaFRpbWVycyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG4gIHByaXZhdGUgcHJldlBoYXNlcyA9IG5ldyBNYXA8c3RyaW5nLCBTaWduYWxQaGFzZT4oKTtcbiAgcHJpdmF0ZSBwcmV2R3JpZGxvY2tTZXQgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcHJpdmF0ZSB1aUVtaXRBY2N1bSA9IDA7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5sb2FkU2VjdG9yKDAsICd0aXRsZScpO1xuICB9XG5cbiAgcHVibGljIGxvYWRTZWN0b3IoaW5kZXg6IG51bWJlciwgbmV4dFNjcmVlbjogU2NyZWVuU3RhdGUgPSAncGxheWluZycpOiB2b2lkIHtcbiAgICBjb25zdCBjbGFtcGVkID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oU0VDVE9SUy5sZW5ndGggLSAxLCBpbmRleCkpO1xuICAgIHRoaXMuc2VjdG9ySW5kZXggPSBjbGFtcGVkO1xuICAgIHRoaXMuc2VjdG9yID0gU0VDVE9SU1tjbGFtcGVkXTtcbiAgICB0aGlzLnNjcmVlbiA9IG5leHRTY3JlZW47XG4gICAgdGhpcy5zaW1UaW1lID0gMDtcbiAgICB0aGlzLnBhdXNlZCA9IGZhbHNlO1xuICAgIHRoaXMucm5nID0gbXVsYmVycnkzMigxMzM3ICsgY2xhbXBlZCAqIDk3KTtcbiAgICB0aGlzLm5leHRWZWhpY2xlSWQgPSAxO1xuICAgIHRoaXMubmV4dFB1bHNlSWQgPSAxO1xuICAgIHRoaXMuc3Bhd25BY2N1bXVsYXRvcnMuY2xlYXIoKTtcbiAgICB0aGlzLmV4aXRSZWNvcmRzID0gW107XG4gICAgdGhpcy5qdW5jdGlvblJlY29yZHMgPSBbXTtcbiAgICB0aGlzLmZsdXNoVGltZXJzLmNsZWFyKCk7XG4gICAgdGhpcy5wcmV2UGhhc2VzLmNsZWFyKCk7XG4gICAgdGhpcy5wcmV2R3JpZGxvY2tTZXQuY2xlYXIoKTtcblxuICAgIHRoaXMucHBoID0gMDtcbiAgICB0aGlzLnBlYWtQcGggPSAwO1xuICAgIHRoaXMucGF4UGVyTGFuZU1pbiA9IDA7XG4gICAgdGhpcy5idXNQYXhTaGFyZSA9IDA7XG4gICAgdGhpcy5yYXRpbmcgPSA4NjtcbiAgICB0aGlzLnN0YWJpbGl6ZVByb2dyZXNzID0gMDtcbiAgICB0aGlzLmdyaWRsb2NrQ291bnQgPSAwO1xuICAgIHRoaXMuYm90dGxlbmVja0p1bmN0aW9uSWQgPSBudWxsO1xuXG4gICAgdGhpcy5qdW5jdGlvbnMgPSB0aGlzLnNlY3Rvci5qdW5jdGlvbnMubWFwKChqYykgPT4gKHtcbiAgICAgIGlkOiBqYy5pZCxcbiAgICAgIGxhYmVsOiBqYy5sYWJlbCxcbiAgICAgIHg6IGpjLngsXG4gICAgICB5OiBqYy55LFxuICAgICAgbW9kZTogamMuaW5pdGlhbE1vZGUsXG4gICAgICBvZmZzZXQ6IGpjLmluaXRpYWxPZmZzZXQsXG4gICAgICBld1NwbGl0OiBqYy5pbml0aWFsRXdTcGxpdCxcbiAgICAgIHBoYXNlOiAnRVdfR1JFRU4nLFxuICAgICAgcGhhc2VQcm9ncmVzczogMCxcbiAgICAgIHF1ZXVlQ291bnQ6IDAsXG4gICAgICBxdWV1ZUV3OiAwLFxuICAgICAgcXVldWVOczogMCxcbiAgICAgIGdyaWRsb2NrZWQ6IGZhbHNlLFxuICAgICAgZ3JpZGxvY2tUaW1lcjogMCxcbiAgICAgIGlzQm90dGxlbmVjazogZmFsc2UsXG4gICAgICBwYXhQZXJMYW5lTWluOiAwLFxuICAgICAgY2xlYXJlZFBheFdpbmRvdzogMCxcbiAgICAgIHJvdW5kYWJvdXRDb29sZG93bjogMCxcbiAgICAgIGlkZWFsV2F2ZU5vdGU6IGpjLmlkZWFsV2F2ZU5vdGVcbiAgICB9KSk7XG5cbiAgICBjb25zdCBqTWFwID0gbmV3IE1hcCh0aGlzLmp1bmN0aW9ucy5tYXAoKGopID0+IFtqLmlkLCBqXSkpO1xuICAgIHRoaXMuc2VnbWVudHMgPSB0aGlzLnNlY3Rvci5zZWdtZW50cy5tYXAoKHNjKSA9PiB7XG4gICAgICBjb25zdCBhID0gak1hcC5nZXQoc2MuZnJvbUlkKSE7XG4gICAgICBjb25zdCBiID0gak1hcC5nZXQoc2MudG9JZCkhO1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgaWQ6IHNjLmlkLFxuICAgICAgICBsYWJlbDogc2MubGFiZWwsXG4gICAgICAgIGZyb21JZDogc2MuZnJvbUlkLFxuICAgICAgICB0b0lkOiBzYy50b0lkLFxuICAgICAgICBheGlzOiBzYy5heGlzLFxuICAgICAgICBidXNMYW5lOiBzYy5pbml0aWFsQnVzTGFuZSxcbiAgICAgICAgeDE6IGEueCxcbiAgICAgICAgeTE6IGEueSxcbiAgICAgICAgeDI6IGIueCxcbiAgICAgICAgeTI6IGIueVxuICAgICAgfTtcbiAgICB9KTtcblxuICAgIHRoaXMudmVoaWNsZXMgPSBbXTtcbiAgICB0aGlzLnB1bHNlcyA9IFtdO1xuICAgIHRoaXMuc2VsZWN0ZWRKdW5jdGlvbklkID0gdGhpcy5qdW5jdGlvbnNbMF0/LmlkID8/ICdKMSc7XG5cbiAgICAvLyBQcmUtcG9wdWxhdGUgYSBsaXZlbHkgY29ycmlkb3IgaW1tZWRpYXRlbHkgc28gdmVoaWNsZXMgJiB0ZWxlbWV0cnkgYXJlIGFjdGl2ZSBvbiBmcmFtZSAxXG4gICAgdGhpcy51cGRhdGVTaWduYWxzKDApO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTUwOyBpKyspIHtcbiAgICAgIHRoaXMuc3RlcEZpeGVkKDEgLyAxNSwgdHJ1ZSk7XG4gICAgfVxuICAgIHRoaXMucmF0aW5nID0gODQ7XG4gICAgdGhpcy5zdGFiaWxpemVQcm9ncmVzcyA9IDA7XG4gICAgdGhpcy5wZWFrUHBoID0gdGhpcy5wcGg7XG4gICAgdGhpcy5ldmVudHMuZW1pdCgnc2VjdG9yTG9hZGVkJywgdGhpcy5nZXRTbmFwc2hvdCgpKTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydEdhbWUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIHRoaXMucmF0aW5nID0gODY7XG4gICAgICB0aGlzLnN0YWJpbGl6ZVByb2dyZXNzID0gMDtcbiAgICAgIHRoaXMuZXZlbnRzLmVtaXQoJ3N0YXRlQ2hhbmdlZCcsIHRoaXMuZ2V0U25hcHNob3QoKSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNlbGVjdEp1bmN0aW9uKGlkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5qdW5jdGlvbnMuc29tZSgoaikgPT4gai5pZCA9PT0gaWQpKSB7XG4gICAgICB0aGlzLnNlbGVjdGVkSnVuY3Rpb25JZCA9IGlkO1xuICAgICAgdGhpcy5ldmVudHMuZW1pdCgnc2VsZWN0aW9uQ2hhbmdlZCcsIGlkKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgZ2V0SnVuY3Rpb24oaWQ6IHN0cmluZyk6IEp1bmN0aW9uU3RhdGUgfCB1bmRlZmluZWQge1xuICAgIHJldHVybiB0aGlzLmp1bmN0aW9ucy5maW5kKChqKSA9PiBqLmlkID09PSBpZCk7XG4gIH1cblxuICBwdWJsaWMgZ2V0VXNlZEJ1c0xhbmVzKCk6IG51bWJlciB7XG4gICAgcmV0dXJuIHRoaXMuc2VnbWVudHMuZmlsdGVyKChzKSA9PiBzLmJ1c0xhbmUpLmxlbmd0aDtcbiAgfVxuXG4gIHB1YmxpYyBnZXRVc2VkUm91bmRhYm91dHMoKTogbnVtYmVyIHtcbiAgICByZXR1cm4gdGhpcy5qdW5jdGlvbnMuZmlsdGVyKChqKSA9PiBqLm1vZGUgIT09ICdzaWduYWwnKS5sZW5ndGg7XG4gIH1cblxuICBwdWJsaWMgc2V0SnVuY3Rpb25PZmZzZXQoaWQ6IHN0cmluZywgb2Zmc2V0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBqID0gdGhpcy5nZXRKdW5jdGlvbihpZCk7XG4gICAgaWYgKCFqKSByZXR1cm47XG4gICAgY29uc3QgY3ljbGUgPSB0aGlzLnNlY3Rvci5jeWNsZUR1cmF0aW9uO1xuICAgIGoub2Zmc2V0ID0gKChNYXRoLnJvdW5kKG9mZnNldCkgJSBjeWNsZSkgKyBjeWNsZSkgJSBjeWNsZTtcbiAgICB0aGlzLmdyYW50UmVsaWVmSWZHcmlkbG9ja2VkKGopO1xuICAgIHRoaXMuZXZlbnRzLmVtaXQoJ2NvbmZpZ0NoYW5nZWQnLCB0aGlzLmdldFNuYXBzaG90KCkpO1xuICB9XG5cbiAgcHVibGljIHNldEp1bmN0aW9uU3BsaXQoaWQ6IHN0cmluZywgZXdTcGxpdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgaiA9IHRoaXMuZ2V0SnVuY3Rpb24oaWQpO1xuICAgIGlmICghaikgcmV0dXJuO1xuICAgIGouZXdTcGxpdCA9IE1hdGgubWF4KDAuMywgTWF0aC5taW4oMC43NSwgTWF0aC5yb3VuZChld1NwbGl0ICogMjApIC8gMjApKTtcbiAgICB0aGlzLmdyYW50UmVsaWVmSWZHcmlkbG9ja2VkKGopO1xuICAgIHRoaXMuZXZlbnRzLmVtaXQoJ2NvbmZpZ0NoYW5nZWQnLCB0aGlzLmdldFNuYXBzaG90KCkpO1xuICB9XG5cbiAgcHVibGljIHNldEp1bmN0aW9uTW9kZShpZDogc3RyaW5nLCBtb2RlOiBKdW5jdGlvbk1vZGUpOiBib29sZWFuIHtcbiAgICBjb25zdCBqID0gdGhpcy5nZXRKdW5jdGlvbihpZCk7XG4gICAgaWYgKCFqIHx8IGoubW9kZSA9PT0gbW9kZSkgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IGN1cnJlbnRseVJvdW5kYWJvdXQgPSBqLm1vZGUgIT09ICdzaWduYWwnO1xuICAgIGNvbnN0IHRhcmdldFJvdW5kYWJvdXQgPSBtb2RlICE9PSAnc2lnbmFsJztcbiAgICBpZiAoIWN1cnJlbnRseVJvdW5kYWJvdXQgJiYgdGFyZ2V0Um91bmRhYm91dCkge1xuICAgICAgaWYgKHRoaXMuZ2V0VXNlZFJvdW5kYWJvdXRzKCkgPj0gdGhpcy5zZWN0b3IubWF4Um91bmRhYm91dHMpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuICAgIH1cbiAgICBqLm1vZGUgPSBtb2RlO1xuICAgIHRoaXMuZ3JhbnRSZWxpZWZJZkdyaWRsb2NrZWQoaik7XG4gICAgdGhpcy5ldmVudHMuZW1pdCgnY29uZmlnQ2hhbmdlZCcsIHRoaXMuZ2V0U25hcHNob3QoKSk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICBwdWJsaWMgdG9nZ2xlQnVzTGFuZShzZWdJZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgY29uc3Qgc2VnID0gdGhpcy5zZWdtZW50cy5maW5kKChzKSA9PiBzLmlkID09PSBzZWdJZCk7XG4gICAgaWYgKCFzZWcpIHJldHVybiBmYWxzZTtcbiAgICBpZiAoIXNlZy5idXNMYW5lICYmIHRoaXMuZ2V0VXNlZEJ1c0xhbmVzKCkgPj0gdGhpcy5zZWN0b3IubWF4QnVzTGFuZXMpIHtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgc2VnLmJ1c0xhbmUgPSAhc2VnLmJ1c0xhbmU7XG4gICAgLy8gUmVsaWV2ZSBhZGphY2VudCBncmlkbG9ja2VkIGp1bmN0aW9ucyB3aGVuIGJ1cyBsYW5lIGlzIGVuYWJsZWRcbiAgICBpZiAoc2VnLmJ1c0xhbmUpIHtcbiAgICAgIGNvbnN0IGEgPSB0aGlzLmdldEp1bmN0aW9uKHNlZy5mcm9tSWQpO1xuICAgICAgY29uc3QgYiA9IHRoaXMuZ2V0SnVuY3Rpb24oc2VnLnRvSWQpO1xuICAgICAgaWYgKGEpIHRoaXMuZ3JhbnRSZWxpZWZJZkdyaWRsb2NrZWQoYSk7XG4gICAgICBpZiAoYikgdGhpcy5ncmFudFJlbGllZklmR3JpZGxvY2tlZChiKTtcbiAgICB9XG4gICAgdGhpcy5ldmVudHMuZW1pdCgnY29uZmlnQ2hhbmdlZCcsIHRoaXMuZ2V0U25hcHNob3QoKSk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICBwcml2YXRlIGdyYW50UmVsaWVmSWZHcmlkbG9ja2VkKGo6IEp1bmN0aW9uU3RhdGUpOiB2b2lkIHtcbiAgICBpZiAoai5ncmlkbG9ja2VkKSB7XG4gICAgICBqLmdyaWRsb2NrZWQgPSBmYWxzZTtcbiAgICAgIGouZ3JpZGxvY2tUaW1lciA9IDA7XG4gICAgICB0aGlzLmZsdXNoVGltZXJzLnNldChqLmlkLCA0LjUpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzdGVwKGR0U2Vjb25kczogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGF1c2VkKSByZXR1cm47XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAnY2xlYXInIHx8IHRoaXMuc2NyZWVuID09PSAnZ2FtZW92ZXInKSByZXR1cm47XG4gICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWluKGR0U2Vjb25kcywgMC4xKSAqIHRoaXMuc3BlZWRNdWx0O1xuICAgIGNvbnN0IGZpeGVkRHQgPSAxIC8gNjA7XG4gICAgbGV0IHJlbWFpbmluZyA9IGNsYW1wZWQ7XG4gICAgd2hpbGUgKHJlbWFpbmluZyA+IDFlLTYpIHtcbiAgICAgIGNvbnN0IHNsaWNlID0gTWF0aC5taW4ocmVtYWluaW5nLCBmaXhlZER0KTtcbiAgICAgIHRoaXMuc3RlcEZpeGVkKHNsaWNlLCB0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJyk7XG4gICAgICByZW1haW5pbmcgLT0gc2xpY2U7XG4gICAgfVxuICAgIHRoaXMudWlFbWl0QWNjdW0gKz0gZHRTZWNvbmRzO1xuICAgIGlmICh0aGlzLnVpRW1pdEFjY3VtID49IDAuMTIpIHtcbiAgICAgIHRoaXMudWlFbWl0QWNjdW0gPSAwO1xuICAgICAgdGhpcy5ldmVudHMuZW1pdCgndGljaycsIHRoaXMuZ2V0U25hcHNob3QoKSk7XG4gICAgfVxuICB9XG5cbiAgLyoqIERldGVybWluaXN0aWMgaGVhZGxlc3MgYWR2YW5jZSBmb3IgYXV0b21hdGVkIHBsYXl0ZXN0aW5nIChgd2luZG93LmdhbWUuc2ltYCkgKi9cbiAgcHVibGljIHNpbShzZWNvbmRzOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGgucm91bmQoc2Vjb25kcyAqIDYwKSk7XG4gICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdjbGVhcicgfHwgdGhpcy5zY3JlZW4gPT09ICdnYW1lb3ZlcicpIGJyZWFrO1xuICAgICAgdGhpcy5zdGVwRml4ZWQoZHQsIHRoaXMuc2NyZWVuID09PSAndGl0bGUnKTtcbiAgICB9XG4gICAgdGhpcy5ldmVudHMuZW1pdCgndGljaycsIHRoaXMuZ2V0U25hcHNob3QoKSk7XG4gIH1cblxuICBwcml2YXRlIHN0ZXBGaXhlZChkdDogbnVtYmVyLCBkZW1vTW9kZTogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuc2ltVGltZSArPSBkdDtcblxuICAgIC8vIERlY3JlbWVudCByZWxpZWYgZmx1c2ggdGltZXJzXG4gICAgZm9yIChjb25zdCBbaWQsIHRdIG9mIHRoaXMuZmx1c2hUaW1lcnMuZW50cmllcygpKSB7XG4gICAgICBpZiAodCA8PSBkdCkgdGhpcy5mbHVzaFRpbWVycy5kZWxldGUoaWQpO1xuICAgICAgZWxzZSB0aGlzLmZsdXNoVGltZXJzLnNldChpZCwgdCAtIGR0KTtcbiAgICB9XG5cbiAgICB0aGlzLnVwZGF0ZVNpZ25hbHMoZHQpO1xuICAgIHRoaXMuc3Bhd25WZWhpY2xlcyhkdCk7XG4gICAgdGhpcy51cGRhdGVWZWhpY2xlcyhkdCwgZGVtb01vZGUpO1xuICAgIHRoaXMudXBkYXRlUXVldWVzQW5kTWV0cmljcyhkdCwgZGVtb01vZGUpO1xuICAgIHRoaXMudXBkYXRlUHVsc2VzKGR0KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlU2lnbmFscyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY3ljbGUgPSB0aGlzLnNlY3Rvci5jeWNsZUR1cmF0aW9uO1xuICAgIGZvciAoY29uc3QgaiBvZiB0aGlzLmp1bmN0aW9ucykge1xuICAgICAgaWYgKGoucm91bmRhYm91dENvb2xkb3duID4gMCkge1xuICAgICAgICBqLnJvdW5kYWJvdXRDb29sZG93biA9IE1hdGgubWF4KDAsIGoucm91bmRhYm91dENvb2xkb3duIC0gZHQpO1xuICAgICAgfVxuXG4gICAgICBjb25zdCB0ID0gKCh0aGlzLnNpbVRpbWUgLSBqLm9mZnNldCkgJSBjeWNsZSArIGN5Y2xlKSAlIGN5Y2xlO1xuICAgICAgY29uc3QgZXdUb3RhbCA9IGN5Y2xlICogai5ld1NwbGl0O1xuICAgICAgY29uc3QgZXdHcmVlbkVuZCA9IE1hdGgubWF4KDEuMiwgZXdUb3RhbCAtIFlFTExPV19EVVJBVElPTik7XG4gICAgICBjb25zdCBuc0dyZWVuRW5kID0gTWF0aC5tYXgoZXdUb3RhbCArIDEuMiwgY3ljbGUgLSBZRUxMT1dfRFVSQVRJT04pO1xuXG4gICAgICBsZXQgcGhhc2U6IFNpZ25hbFBoYXNlO1xuICAgICAgbGV0IHByb2dyZXNzOiBudW1iZXI7XG4gICAgICBpZiAodCA8IGV3R3JlZW5FbmQpIHtcbiAgICAgICAgcGhhc2UgPSAnRVdfR1JFRU4nO1xuICAgICAgICBwcm9ncmVzcyA9IHQgLyBld0dyZWVuRW5kO1xuICAgICAgfSBlbHNlIGlmICh0IDwgZXdUb3RhbCkge1xuICAgICAgICBwaGFzZSA9ICdFV19ZRUxMT1cnO1xuICAgICAgICBwcm9ncmVzcyA9ICh0IC0gZXdHcmVlbkVuZCkgLyBNYXRoLm1heCgwLjEsIGV3VG90YWwgLSBld0dyZWVuRW5kKTtcbiAgICAgIH0gZWxzZSBpZiAodCA8IG5zR3JlZW5FbmQpIHtcbiAgICAgICAgcGhhc2UgPSAnTlNfR1JFRU4nO1xuICAgICAgICBwcm9ncmVzcyA9ICh0IC0gZXdUb3RhbCkgLyBNYXRoLm1heCgwLjEsIG5zR3JlZW5FbmQgLSBld1RvdGFsKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHBoYXNlID0gJ05TX1lFTExPVyc7XG4gICAgICAgIHByb2dyZXNzID0gKHQgLSBuc0dyZWVuRW5kKSAvIE1hdGgubWF4KDAuMSwgY3ljbGUgLSBuc0dyZWVuRW5kKTtcbiAgICAgIH1cblxuICAgICAgY29uc3QgcHJldiA9IHRoaXMucHJldlBoYXNlcy5nZXQoai5pZCk7XG4gICAgICBpZiAocHJldiAmJiBwcmV2ICE9PSBwaGFzZSAmJiBqLm1vZGUgPT09ICdzaWduYWwnICYmIHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgICAgaWYgKHBoYXNlID09PSAnRVdfR1JFRU4nIHx8IHBoYXNlID09PSAnTlNfR1JFRU4nKSB7XG4gICAgICAgICAgdGhpcy5ldmVudHMuZW1pdCgncGhhc2VUaWNrJywgai5pZCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHRoaXMucHJldlBoYXNlcy5zZXQoai5pZCwgcGhhc2UpO1xuICAgICAgai5waGFzZSA9IHBoYXNlO1xuICAgICAgai5waGFzZVByb2dyZXNzID0gcHJvZ3Jlc3M7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzcGF3blZlaGljbGVzKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICAvLyBIYXJkIGNhcCBvbiBhY3RpdmUgdmVoaWNsZXMgdG8ga2VlcCBmcmFtZSByYXRlIHNpbGt5IG9uIG1vYmlsZVxuICAgIGlmICh0aGlzLnZlaGljbGVzLmxlbmd0aCA+IDE1NSkgcmV0dXJuO1xuXG4gICAgLy8gMS4gTWFpbiBob3Jpem9udGFsIGNvcnJpZG9ycyAoRSAmIFcpXG4gICAgY29uc3QgcnVzaE11bHQgPSAxLjI7XG4gICAgZm9yIChjb25zdCBjIG9mIHRoaXMuc2VjdG9yLmNvcnJpZG9ycykge1xuICAgICAgdGhpcy50cnlTcGF3bk9uRWRnZShgQ18ke2MuaWR9X0VgLCBjLmRlbWFuZEZvcndhcmQgKiBydXNoTXVsdCAqIGR0LCAoKSA9PlxuICAgICAgICB0aGlzLnNwYXduVmVoaWNsZSgnRScsIGMuY29vcmQsIGMuYnVzUmF0aW8pXG4gICAgICApO1xuICAgICAgdGhpcy50cnlTcGF3bk9uRWRnZShgQ18ke2MuaWR9X1dgLCBjLmRlbWFuZEJhY2t3YXJkICogcnVzaE11bHQgKiBkdCwgKCkgPT5cbiAgICAgICAgdGhpcy5zcGF3blZlaGljbGUoJ1cnLCBjLmNvb3JkLCBjLmJ1c1JhdGlvKVxuICAgICAgKTtcbiAgICB9XG5cbiAgICAvLyAyLiBWZXJ0aWNhbCBjcm9zcy1zdHJlZXRzIHRocm91Z2ggdW5pcXVlIGp1bmN0aW9uIFggY29sdW1uc1xuICAgIGNvbnN0IHNlZW5YID0gbmV3IE1hcDxudW1iZXIsIHsgZGVtYW5kOiBudW1iZXI7IGJ1c1JhdGlvOiBudW1iZXIgfT4oKTtcbiAgICBmb3IgKGNvbnN0IGpjIG9mIHRoaXMuc2VjdG9yLmp1bmN0aW9ucykge1xuICAgICAgY29uc3QgZXhpc3RpbmcgPSBzZWVuWC5nZXQoamMueCk7XG4gICAgICBpZiAoIWV4aXN0aW5nIHx8IGpjLm5zRGVtYW5kID4gZXhpc3RpbmcuZGVtYW5kKSB7XG4gICAgICAgIHNlZW5YLnNldChqYy54LCB7IGRlbWFuZDogamMubnNEZW1hbmQsIGJ1c1JhdGlvOiBqYy5uc0J1c1JhdGlvIH0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIGZvciAoY29uc3QgW3hDb29yZCwgaW5mb10gb2Ygc2VlblguZW50cmllcygpKSB7XG4gICAgICB0aGlzLnRyeVNwYXduT25FZGdlKGBWXyR7eENvb3JkfV9TYCwgaW5mby5kZW1hbmQgKiBydXNoTXVsdCAqIGR0LCAoKSA9PlxuICAgICAgICB0aGlzLnNwYXduVmVoaWNsZSgnUycsIHhDb29yZCwgaW5mby5idXNSYXRpbylcbiAgICAgICk7XG4gICAgICB0aGlzLnRyeVNwYXduT25FZGdlKGBWXyR7eENvb3JkfV9OYCwgaW5mby5kZW1hbmQgKiBydXNoTXVsdCAqIGR0LCAoKSA9PlxuICAgICAgICB0aGlzLnNwYXduVmVoaWNsZSgnTicsIHhDb29yZCwgaW5mby5idXNSYXRpbylcbiAgICAgICk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB0cnlTcGF3bk9uRWRnZShrZXk6IHN0cmluZywgZGVsdGE6IG51bWJlciwgc3Bhd25lcjogKCkgPT4gdm9pZCk6IHZvaWQge1xuICAgIGNvbnN0IGFjYyA9ICh0aGlzLnNwYXduQWNjdW11bGF0b3JzLmdldChrZXkpID8/IHRoaXMucm5nKCkgKiAwLjYpICsgZGVsdGE7XG4gICAgaWYgKGFjYyA+PSAxKSB7XG4gICAgICB0aGlzLnNwYXduQWNjdW11bGF0b3JzLnNldChrZXksIGFjYyAtIDEgKyAodGhpcy5ybmcoKSAtIDAuNSkgKiAwLjI1KTtcbiAgICAgIHNwYXduZXIoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zcGF3bkFjY3VtdWxhdG9ycy5zZXQoa2V5LCBhY2MpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25WZWhpY2xlKGRpcjogRGlyZWN0aW9uLCBjb3JyaWRvckNvb3JkOiBudW1iZXIsIGJ1c1JhdGlvOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBpc0J1cyA9IHRoaXMucm5nKCkgPCBidXNSYXRpbztcbiAgICBjb25zdCBraW5kOiBWZWhpY2xlS2luZCA9IGlzQnVzID8gJ2J1cycgOiB0aGlzLnJuZygpIDwgMC41OCA/ICdzZWRhbicgOiAnY29tcGFjdCc7XG4gICAgY29uc3QgcGFzc2VuZ2VycyA9IGlzQnVzID8gMzUgOiAxLjM1O1xuICAgIGNvbnN0IGF4aXM6ICdIJyB8ICdWJyA9IGRpciA9PT0gJ0UnIHx8IGRpciA9PT0gJ1cnID8gJ0gnIDogJ1YnO1xuICAgIGNvbnN0IGxhbmVPZmZzZXQgPSBkaXIgPT09ICdFJyB8fCBkaXIgPT09ICdOJyA/IExBTkVfT0ZGU0VUX0NBUiA6IC1MQU5FX09GRlNFVF9DQVI7XG5cbiAgICBsZXQgeCA9IDA7XG4gICAgbGV0IHkgPSAwO1xuICAgIGlmIChkaXIgPT09ICdFJykge1xuICAgICAgeCA9IC0zNjtcbiAgICAgIHkgPSBjb3JyaWRvckNvb3JkICsgbGFuZU9mZnNldDtcbiAgICB9IGVsc2UgaWYgKGRpciA9PT0gJ1cnKSB7XG4gICAgICB4ID0gdGhpcy5zZWN0b3Iud29ybGRXaWR0aCArIDM2O1xuICAgICAgeSA9IGNvcnJpZG9yQ29vcmQgKyBsYW5lT2Zmc2V0O1xuICAgIH0gZWxzZSBpZiAoZGlyID09PSAnUycpIHtcbiAgICAgIHggPSBjb3JyaWRvckNvb3JkICsgbGFuZU9mZnNldDtcbiAgICAgIHkgPSAtMzY7XG4gICAgfSBlbHNlIHtcbiAgICAgIHggPSBjb3JyaWRvckNvb3JkICsgbGFuZU9mZnNldDtcbiAgICAgIHkgPSB0aGlzLnNlY3Rvci53b3JsZEhlaWdodCArIDM2O1xuICAgIH1cblxuICAgIC8vIEVuc3VyZSBzcGF3biBwb2ludCBpc24ndCBvdmVybGFwcGluZyBhbiBleGlzdGluZyB2ZWhpY2xlXG4gICAgZm9yIChjb25zdCB2IG9mIHRoaXMudmVoaWNsZXMpIHtcbiAgICAgIGlmICh2LmRpciA9PT0gZGlyICYmIE1hdGguYWJzKHYuY29ycmlkb3JDb29yZCAtIGNvcnJpZG9yQ29vcmQpIDwgMikge1xuICAgICAgICBjb25zdCBkaXN0ID0gTWF0aC5oeXBvdCh2LnggLSB4LCB2LnkgLSB5KTtcbiAgICAgICAgaWYgKGRpc3QgPCA1NCkgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMudmVoaWNsZXMucHVzaCh7XG4gICAgICBpZDogdGhpcy5uZXh0VmVoaWNsZUlkKyssXG4gICAgICBraW5kLFxuICAgICAgcGFzc2VuZ2VycyxcbiAgICAgIGRpcixcbiAgICAgIGF4aXMsXG4gICAgICBjb3JyaWRvckNvb3JkLFxuICAgICAgbGFuZU9mZnNldCxcbiAgICAgIHgsXG4gICAgICB5LFxuICAgICAgc3BlZWQ6IGlzQnVzID8gQlVTX1NQRUVEIDogQ0FSX1NQRUVELFxuICAgICAgbWF4U3BlZWQ6IGlzQnVzID8gQlVTX1NQRUVEIDogQ0FSX1NQRUVELFxuICAgICAgbGVuZ3RoOiBpc0J1cyA/IDQwIDogMjUsXG4gICAgICB3YWl0aW5nOiBmYWxzZSxcbiAgICAgIHdhaXRUaW1lOiAwLFxuICAgICAgaW5CdXNMYW5lOiBmYWxzZSxcbiAgICAgIG9yYml0aW5nSnVuY3Rpb25JZDogbnVsbCxcbiAgICAgIG9yYml0QW5nbGU6IDAsXG4gICAgICBvcmJpdFByb2dyZXNzOiAwLFxuICAgICAgZXhpdGVkOiBmYWxzZSxcbiAgICAgIGNsZWFyZWRKdW5jdGlvbklkczogbmV3IFNldCgpXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGlzSW5BY3RpdmVCdXNMYW5lKHY6IFZlaGljbGVFbnRpdHkpOiBib29sZWFuIHtcbiAgICBpZiAodi5raW5kICE9PSAnYnVzJyB8fCB2LmF4aXMgIT09ICdIJykgcmV0dXJuIGZhbHNlO1xuICAgIGZvciAoY29uc3Qgc2VnIG9mIHRoaXMuc2VnbWVudHMpIHtcbiAgICAgIGlmICghc2VnLmJ1c0xhbmUgfHwgc2VnLmF4aXMgIT09ICdIJykgY29udGludWU7XG4gICAgICBpZiAoTWF0aC5hYnMoc2VnLnkxIC0gdi5jb3JyaWRvckNvb3JkKSA+IDYpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgbWluWCA9IE1hdGgubWluKHNlZy54MSwgc2VnLngyKSAtIDk1O1xuICAgICAgY29uc3QgbWF4WCA9IE1hdGgubWF4KHNlZy54MSwgc2VnLngyKSArIDk1O1xuICAgICAgaWYgKHYueCA+PSBtaW5YICYmIHYueCA8PSBtYXhYKSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZVZlaGljbGVzKGR0OiBudW1iZXIsIGRlbW9Nb2RlOiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgdyA9IHRoaXMuc2VjdG9yLndvcmxkV2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuc2VjdG9yLndvcmxkSGVpZ2h0O1xuXG4gICAgZm9yIChjb25zdCB2IG9mIHRoaXMudmVoaWNsZXMpIHtcbiAgICAgIGNvbnN0IGluQnJ0ID0gdGhpcy5pc0luQWN0aXZlQnVzTGFuZSh2KTtcbiAgICAgIHYuaW5CdXNMYW5lID0gaW5CcnQ7XG5cbiAgICAgIC8vIFNtb290aGx5IHNoaWZ0IGJ1c2VzIGludG8vb3V0IG9mIGRlZGljYXRlZCBCUlQgbGFuZVxuICAgICAgY29uc3QgdGFyZ2V0T2Zmc2V0ID1cbiAgICAgICAgdi5kaXIgPT09ICdFJ1xuICAgICAgICAgID8gaW5CcnRcbiAgICAgICAgICAgID8gTEFORV9PRkZTRVRfQlJUXG4gICAgICAgICAgICA6IExBTkVfT0ZGU0VUX0NBUlxuICAgICAgICAgIDogdi5kaXIgPT09ICdXJ1xuICAgICAgICAgICAgPyBpbkJydFxuICAgICAgICAgICAgICA/IC1MQU5FX09GRlNFVF9CUlRcbiAgICAgICAgICAgICAgOiAtTEFORV9PRkZTRVRfQ0FSXG4gICAgICAgICAgICA6IHYuZGlyID09PSAnTidcbiAgICAgICAgICAgICAgPyBMQU5FX09GRlNFVF9DQVJcbiAgICAgICAgICAgICAgOiAtTEFORV9PRkZTRVRfQ0FSO1xuXG4gICAgICB2LmxhbmVPZmZzZXQgKz0gKHRhcmdldE9mZnNldCAtIHYubGFuZU9mZnNldCkgKiBNYXRoLm1pbigxLCBkdCAqIDEwKTtcbiAgICAgIHYubWF4U3BlZWQgPSB2LmtpbmQgPT09ICdidXMnID8gKGluQnJ0ID8gQlVTX0JSVF9TUEVFRCA6IEJVU19TUEVFRCkgOiBDQVJfU1BFRUQ7XG5cbiAgICAgIGxldCB0YXJnZXRTcGVlZCA9IHYubWF4U3BlZWQ7XG5cbiAgICAgIC8vIDEuIENoZWNrIGFoZWFkIHZlaGljbGUgaW4gdGhlIHNhbWUgZGlyZWN0aW9uICYgY29tcGF0aWJsZSBsYW5lXG4gICAgICBjb25zdCBtaW5HYXAgPSB2Lmxlbmd0aCAqIDAuNSArIDIyO1xuICAgICAgZm9yIChjb25zdCBvdGhlciBvZiB0aGlzLnZlaGljbGVzKSB7XG4gICAgICAgIGlmIChvdGhlci5pZCA9PT0gdi5pZCB8fCBvdGhlci5kaXIgIT09IHYuZGlyKSBjb250aW51ZTtcbiAgICAgICAgaWYgKE1hdGguYWJzKG90aGVyLmNvcnJpZG9yQ29vcmQgLSB2LmNvcnJpZG9yQ29vcmQpID4gNikgY29udGludWU7XG4gICAgICAgIC8vIERlZGljYXRlZCBidXMgbGFuZSBsZXRzIGJ1c2VzIGJ5cGFzcyByZWd1bGFyIGNhciBxdWV1ZXMhXG4gICAgICAgIGlmIChNYXRoLmFicyhvdGhlci5sYW5lT2Zmc2V0IC0gdi5sYW5lT2Zmc2V0KSA+IDEwKSBjb250aW51ZTtcblxuICAgICAgICBjb25zdCBhaGVhZERpc3QgPSB0aGlzLnNpZ25lZEZvcndhcmREaXN0KHYsIG90aGVyLngsIG90aGVyLnkpO1xuICAgICAgICBpZiAoYWhlYWREaXN0ID4gMCAmJiBhaGVhZERpc3QgPCBtaW5HYXAgKyBvdGhlci5sZW5ndGggKiAwLjUgKyAxNCkge1xuICAgICAgICAgIGNvbnN0IHN0b3BEaXN0ID0gbWluR2FwICsgb3RoZXIubGVuZ3RoICogMC41O1xuICAgICAgICAgIGlmIChhaGVhZERpc3QgPD0gc3RvcERpc3QpIHtcbiAgICAgICAgICAgIHRhcmdldFNwZWVkID0gMDtcbiAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjb25zdCByYXRpbyA9IChhaGVhZERpc3QgLSBzdG9wRGlzdCkgLyAxNDtcbiAgICAgICAgICAgIHRhcmdldFNwZWVkID0gTWF0aC5taW4odGFyZ2V0U3BlZWQsIG90aGVyLnNwZWVkICsgKHYubWF4U3BlZWQgLSBvdGhlci5zcGVlZCkgKiByYXRpbyk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIDIuIENoZWNrIHVwY29taW5nIGludGVyc2VjdGlvbnMgYWxvbmcgcGF0aFxuICAgICAgZm9yIChjb25zdCBqIG9mIHRoaXMuanVuY3Rpb25zKSB7XG4gICAgICAgIGNvbnN0IGNyb3NzRGlzdCA9IHYuYXhpcyA9PT0gJ0gnID8gTWF0aC5hYnMoai55IC0gdi5jb3JyaWRvckNvb3JkKSA6IE1hdGguYWJzKGoueCAtIHYuY29ycmlkb3JDb29yZCk7XG4gICAgICAgIGlmIChjcm9zc0Rpc3QgPiAxMikgY29udGludWU7XG5cbiAgICAgICAgY29uc3QgZGlzdFRvQ2VudGVyID0gdGhpcy5zaWduZWRGb3J3YXJkRGlzdCh2LCBqLngsIGoueSk7XG5cbiAgICAgICAgLy8gUmVjb3JkIGp1bmN0aW9uIGNsZWFyYW5jZVxuICAgICAgICBpZiAoZGlzdFRvQ2VudGVyIDwgLTI0ICYmICF2LmNsZWFyZWRKdW5jdGlvbklkcy5oYXMoai5pZCkpIHtcbiAgICAgICAgICB2LmNsZWFyZWRKdW5jdGlvbklkcy5hZGQoai5pZCk7XG4gICAgICAgICAgdGhpcy5qdW5jdGlvblJlY29yZHMucHVzaCh7XG4gICAgICAgICAgICB0aW1lOiB0aGlzLnNpbVRpbWUsXG4gICAgICAgICAgICBwYXg6IHYucGFzc2VuZ2VycyxcbiAgICAgICAgICAgIGlzQnVzOiB2LmtpbmQgPT09ICdidXMnLFxuICAgICAgICAgICAganVuY3Rpb25JZDogai5pZFxuICAgICAgICAgIH0pO1xuICAgICAgICAgIGlmICh2LmtpbmQgPT09ICdidXMnICYmICFkZW1vTW9kZSkge1xuICAgICAgICAgICAgdGhpcy5wdWxzZXMucHVzaCh7XG4gICAgICAgICAgICAgIGlkOiB0aGlzLm5leHRQdWxzZUlkKyssXG4gICAgICAgICAgICAgIHg6IGoueCxcbiAgICAgICAgICAgICAgeTogai55IC0gMjYsXG4gICAgICAgICAgICAgIGNvbG9yOiAweDEwYjk4MSxcbiAgICAgICAgICAgICAgdGV4dDogJyszNSBQQVgnLFxuICAgICAgICAgICAgICBhZ2U6IDAsXG4gICAgICAgICAgICAgIGR1cmF0aW9uOiAwLjk1XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIHRoaXMuZXZlbnRzLmVtaXQoJ2J1c0NsZWFyZWQnLCBqLmlkKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICAvLyBJZiBqdW5jdGlvbiBpcyBncmlkbG9ja2VkIChhbmQgbm90IHVuZGVyIGVtZXJnZW5jeSBmbHVzaCksIGhhbHQgdHJhZmZpYyBpbnNpZGUvZW50ZXJpbmcgaXQhXG4gICAgICAgIGlmIChqLmdyaWRsb2NrZWQgJiYgZGlzdFRvQ2VudGVyID4gLTM2ICYmIGRpc3RUb0NlbnRlciA8IDk1KSB7XG4gICAgICAgICAgdGFyZ2V0U3BlZWQgPSAwO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gU3RvcC1saW5lIGFwcHJvYWNoIHpvbmUgKDM0cHggLi4gNjhweCBiZWZvcmUgY2VudGVyKVxuICAgICAgICBjb25zdCBzdG9wTGluZSA9IGoubW9kZSA9PT0gJ3NpZ25hbCcgPyA0NSA6IDUwO1xuICAgICAgICBpZiAoZGlzdFRvQ2VudGVyID4gc3RvcExpbmUgLSAxMCAmJiBkaXN0VG9DZW50ZXIgPCBzdG9wTGluZSArIDI0KSB7XG4gICAgICAgICAgaWYgKGoubW9kZSA9PT0gJ3NpZ25hbCcpIHtcbiAgICAgICAgICAgIGNvbnN0IGlzR3JlZW4gPVxuICAgICAgICAgICAgICB2LmF4aXMgPT09ICdIJ1xuICAgICAgICAgICAgICAgID8gai5waGFzZSA9PT0gJ0VXX0dSRUVOJyB8fCAoaW5CcnQgJiYgai5waGFzZSA9PT0gJ0VXX1lFTExPVycgJiYgai5waGFzZVByb2dyZXNzIDwgMC41KVxuICAgICAgICAgICAgICAgIDogai5waGFzZSA9PT0gJ05TX0dSRUVOJztcbiAgICAgICAgICAgIGlmICghaXNHcmVlbikge1xuICAgICAgICAgICAgICB0YXJnZXRTcGVlZCA9IDA7XG4gICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAvLyBSb3VuZGFib3V0IGdhcC1hY2NlcHRhbmNlIGNhcGFjaXR5XG4gICAgICAgICAgICBpZiAoai5yb3VuZGFib3V0Q29vbGRvd24gPiAwICYmICFpbkJydCkge1xuICAgICAgICAgICAgICB0YXJnZXRTcGVlZCA9IDA7XG4gICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfSBlbHNlIGlmIChkaXN0VG9DZW50ZXIgPCBzdG9wTGluZSArIDggJiYgai5yb3VuZGFib3V0Q29vbGRvd24gPD0gMCkge1xuICAgICAgICAgICAgICBqLnJvdW5kYWJvdXRDb29sZG93biA9IGoubW9kZSA9PT0gJ3JvdW5kYWJvdXRfdHVyYm8nID8gMC4xMSA6IDAuMjI7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgLy8gU2xpZ2h0IHNwZWVkIG1vZGVyYXRpb24gJiBjdXJ2ZWQgZGVmbGVjdGlvbiBpbnNpZGUgYSByb3VuZGFib3V0XG4gICAgICAgIGlmIChqLm1vZGUgIT09ICdzaWduYWwnICYmIE1hdGguYWJzKGRpc3RUb0NlbnRlcikgPCAzOCkge1xuICAgICAgICAgIGNvbnN0IGNhcEJvb3N0ID0gai5tb2RlID09PSAncm91bmRhYm91dF90dXJibycgPyAwLjkyIDogMC43ODtcbiAgICAgICAgICB0YXJnZXRTcGVlZCA9IE1hdGgubWluKHRhcmdldFNwZWVkLCB2Lm1heFNwZWVkICogY2FwQm9vc3QpO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIFNtb290aCBhY2NlbGVyYXRpb24gLyBicmFraW5nXG4gICAgICBjb25zdCBhY2NlbCA9IHRhcmdldFNwZWVkID4gdi5zcGVlZCA/IDI2MCA6IDQ4MDtcbiAgICAgIGlmICh2LnNwZWVkIDwgdGFyZ2V0U3BlZWQpIHtcbiAgICAgICAgdi5zcGVlZCA9IE1hdGgubWluKHRhcmdldFNwZWVkLCB2LnNwZWVkICsgYWNjZWwgKiBkdCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB2LnNwZWVkID0gTWF0aC5tYXgodGFyZ2V0U3BlZWQsIHYuc3BlZWQgLSBhY2NlbCAqIGR0KTtcbiAgICAgIH1cblxuICAgICAgdi53YWl0aW5nID0gdi5zcGVlZCA8IDEyO1xuICAgICAgaWYgKHYud2FpdGluZykgdi53YWl0VGltZSArPSBkdDtcblxuICAgICAgLy8gQWR2YW5jZSBwb3NpdGlvblxuICAgICAgY29uc3Qgc3RlcERpc3QgPSB2LnNwZWVkICogZHQ7XG4gICAgICBpZiAodi5kaXIgPT09ICdFJykge1xuICAgICAgICB2LnggKz0gc3RlcERpc3Q7XG4gICAgICAgIHYueSA9IHYuY29ycmlkb3JDb29yZCArIHYubGFuZU9mZnNldDtcbiAgICAgIH0gZWxzZSBpZiAodi5kaXIgPT09ICdXJykge1xuICAgICAgICB2LnggLT0gc3RlcERpc3Q7XG4gICAgICAgIHYueSA9IHYuY29ycmlkb3JDb29yZCArIHYubGFuZU9mZnNldDtcbiAgICAgIH0gZWxzZSBpZiAodi5kaXIgPT09ICdTJykge1xuICAgICAgICB2LnkgKz0gc3RlcERpc3Q7XG4gICAgICAgIHYueCA9IHYuY29ycmlkb3JDb29yZCArIHYubGFuZU9mZnNldDtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHYueSAtPSBzdGVwRGlzdDtcbiAgICAgICAgdi54ID0gdi5jb3JyaWRvckNvb3JkICsgdi5sYW5lT2Zmc2V0O1xuICAgICAgfVxuXG4gICAgICAvLyBSb3VuZGFib3V0IHZpc3VhbCBhcmMgYnVsZ2Ugd2hlbiBjcm9zc2luZyBhIHJvdW5kYWJvdXQgY2VudGVyXG4gICAgICBmb3IgKGNvbnN0IGogb2YgdGhpcy5qdW5jdGlvbnMpIHtcbiAgICAgICAgaWYgKGoubW9kZSA9PT0gJ3NpZ25hbCcpIGNvbnRpbnVlO1xuICAgICAgICBjb25zdCBkID0gTWF0aC5oeXBvdCh2LnggLSBqLngsIHYueSAtIGoueSk7XG4gICAgICAgIGlmIChkIDwgMzYpIHtcbiAgICAgICAgICBjb25zdCBidWxnZSA9IE1hdGguc2luKCgxIC0gZCAvIDM2KSAqIE1hdGguUEkpICogOTtcbiAgICAgICAgICBpZiAodi5kaXIgPT09ICdFJykgdi55ICs9IGJ1bGdlO1xuICAgICAgICAgIGVsc2UgaWYgKHYuZGlyID09PSAnVycpIHYueSAtPSBidWxnZTtcbiAgICAgICAgICBlbHNlIGlmICh2LmRpciA9PT0gJ1MnKSB2LnggLT0gYnVsZ2U7XG4gICAgICAgICAgZWxzZSB2LnggKz0gYnVsZ2U7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgLy8gQ2hlY2sgZXhpdCBib3VuZHNcbiAgICAgIGlmICh2LnggPCAtNjQgfHwgdi54ID4gdyArIDY0IHx8IHYueSA8IC02NCB8fCB2LnkgPiBoICsgNjQpIHtcbiAgICAgICAgdi5leGl0ZWQgPSB0cnVlO1xuICAgICAgICB0aGlzLmV4aXRSZWNvcmRzLnB1c2goe1xuICAgICAgICAgIHRpbWU6IHRoaXMuc2ltVGltZSxcbiAgICAgICAgICBwYXg6IHYucGFzc2VuZ2VycyxcbiAgICAgICAgICBpc0J1czogdi5raW5kID09PSAnYnVzJ1xuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBQcnVuZSBleGl0ZWQgdmVoaWNsZXNcbiAgICB0aGlzLnZlaGljbGVzID0gdGhpcy52ZWhpY2xlcy5maWx0ZXIoKHYpID0+ICF2LmV4aXRlZCk7XG4gIH1cblxuICBwcml2YXRlIHNpZ25lZEZvcndhcmREaXN0KHY6IFZlaGljbGVFbnRpdHksIHR4OiBudW1iZXIsIHR5OiBudW1iZXIpOiBudW1iZXIge1xuICAgIGlmICh2LmRpciA9PT0gJ0UnKSByZXR1cm4gdHggLSB2Lng7XG4gICAgaWYgKHYuZGlyID09PSAnVycpIHJldHVybiB2LnggLSB0eDtcbiAgICBpZiAodi5kaXIgPT09ICdTJykgcmV0dXJuIHR5IC0gdi55O1xuICAgIHJldHVybiB2LnkgLSB0eTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlUXVldWVzQW5kTWV0cmljcyhkdDogbnVtYmVyLCBkZW1vTW9kZTogYm9vbGVhbik6IHZvaWQge1xuICAgIGNvbnN0IHdpbmRvd1NlYyA9IDEwO1xuICAgIGNvbnN0IGN1dG9mZiA9IHRoaXMuc2ltVGltZSAtIHdpbmRvd1NlYztcbiAgICB3aGlsZSAodGhpcy5leGl0UmVjb3Jkcy5sZW5ndGggPiAwICYmIHRoaXMuZXhpdFJlY29yZHNbMF0udGltZSA8IGN1dG9mZikge1xuICAgICAgdGhpcy5leGl0UmVjb3Jkcy5zaGlmdCgpO1xuICAgIH1cbiAgICB3aGlsZSAodGhpcy5qdW5jdGlvblJlY29yZHMubGVuZ3RoID4gMCAmJiB0aGlzLmp1bmN0aW9uUmVjb3Jkc1swXS50aW1lIDwgY3V0b2ZmKSB7XG4gICAgICB0aGlzLmp1bmN0aW9uUmVjb3Jkcy5zaGlmdCgpO1xuICAgIH1cblxuICAgIC8vIFBlci1qdW5jdGlvbiBxdWV1ZSBjb3VudHMgJiBib3R0bGVuZWNrIGFuYWx5c2lzXG4gICAgbGV0IHdvcnN0U2NvcmUgPSAtMTtcbiAgICBsZXQgd29yc3RJZDogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gICAgbGV0IGFjdGl2ZUdyaWRsb2NrcyA9IDA7XG5cbiAgICBmb3IgKGNvbnN0IGogb2YgdGhpcy5qdW5jdGlvbnMpIHtcbiAgICAgIGxldCBxRXcgPSAwO1xuICAgICAgbGV0IHFOcyA9IDA7XG4gICAgICBmb3IgKGNvbnN0IHYgb2YgdGhpcy52ZWhpY2xlcykge1xuICAgICAgICBpZiAoIXYud2FpdGluZykgY29udGludWU7XG4gICAgICAgIGNvbnN0IGNyb3NzRGlzdCA9IHYuYXhpcyA9PT0gJ0gnID8gTWF0aC5hYnMoai55IC0gdi5jb3JyaWRvckNvb3JkKSA6IE1hdGguYWJzKGoueCAtIHYuY29ycmlkb3JDb29yZCk7XG4gICAgICAgIGlmIChjcm9zc0Rpc3QgPiAxMikgY29udGludWU7XG4gICAgICAgIGNvbnN0IGQgPSB0aGlzLnNpZ25lZEZvcndhcmREaXN0KHYsIGoueCwgai55KTtcbiAgICAgICAgaWYgKGQgPiAxMCAmJiBkIDwgMjEwKSB7XG4gICAgICAgICAgaWYgKHYuYXhpcyA9PT0gJ0gnKSBxRXcrKztcbiAgICAgICAgICBlbHNlIHFOcysrO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGoucXVldWVFdyA9IHFFdztcbiAgICAgIGoucXVldWVOcyA9IHFOcztcbiAgICAgIGoucXVldWVDb3VudCA9IHFFdyArIHFOcztcblxuICAgICAgY29uc3QgaXNGbHVzaGluZyA9IHRoaXMuZmx1c2hUaW1lcnMuaGFzKGouaWQpO1xuICAgICAgaWYgKCFkZW1vTW9kZSAmJiAhaXNGbHVzaGluZyAmJiBqLnF1ZXVlQ291bnQgPj0gdGhpcy5zZWN0b3IuZ3JpZGxvY2tUaHJlc2hvbGQpIHtcbiAgICAgICAgai5ncmlkbG9ja2VkID0gdHJ1ZTtcbiAgICAgICAgai5ncmlkbG9ja1RpbWVyICs9IGR0O1xuICAgICAgfSBlbHNlIGlmIChqLmdyaWRsb2NrZWQgJiYgai5xdWV1ZUNvdW50IDw9IE1hdGgubWF4KDIsIHRoaXMuc2VjdG9yLmdyaWRsb2NrVGhyZXNob2xkIC0gMykpIHtcbiAgICAgICAgai5ncmlkbG9ja2VkID0gZmFsc2U7XG4gICAgICAgIGouZ3JpZGxvY2tUaW1lciA9IDA7XG4gICAgICB9XG5cbiAgICAgIGlmIChqLmdyaWRsb2NrZWQpIHtcbiAgICAgICAgYWN0aXZlR3JpZGxvY2tzKys7XG4gICAgICAgIGlmICghdGhpcy5wcmV2R3JpZGxvY2tTZXQuaGFzKGouaWQpKSB7XG4gICAgICAgICAgdGhpcy5wcmV2R3JpZGxvY2tTZXQuYWRkKGouaWQpO1xuICAgICAgICAgIHRoaXMuZXZlbnRzLmVtaXQoJ2dyaWRsb2NrJywgai5pZCk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMucHJldkdyaWRsb2NrU2V0LmRlbGV0ZShqLmlkKTtcbiAgICAgIH1cblxuICAgICAgLy8gUGVyLWp1bmN0aW9uIFBheCAvIExhbmUtTWludXRlICg0IGluY29taW5nIGxhbmVzIHBlciA0LXdheSBqdW5jdGlvbilcbiAgICAgIGxldCBqUGF4ID0gMDtcbiAgICAgIGZvciAoY29uc3QgciBvZiB0aGlzLmp1bmN0aW9uUmVjb3Jkcykge1xuICAgICAgICBpZiAoci5qdW5jdGlvbklkID09PSBqLmlkKSBqUGF4ICs9IHIucGF4O1xuICAgICAgfVxuICAgICAgai5jbGVhcmVkUGF4V2luZG93ID0galBheDtcbiAgICAgIGNvbnN0IGVsYXBzZWQgPSBNYXRoLm1pbih3aW5kb3dTZWMsIE1hdGgubWF4KDIuNSwgdGhpcy5zaW1UaW1lKSk7XG4gICAgICBqLnBheFBlckxhbmVNaW4gPSAoalBheCAvIGVsYXBzZWQpICogKDYwIC8gNCkgKiAwLjY7XG5cbiAgICAgIC8vIEJvdHRsZW5lY2sgc2NvcmUgcHJpb3JpdGl6ZXMgZ3JpZGxvY2tlZCBvciBoaWdoZXN0IHF1ZXVlZCBqdW5jdGlvbnNcbiAgICAgIGNvbnN0IHByZXNzdXJlID0gai5xdWV1ZUNvdW50ICsgKGouZ3JpZGxvY2tlZCA/IDEwIDogMCk7XG4gICAgICBpZiAocHJlc3N1cmUgPiB3b3JzdFNjb3JlICYmIHByZXNzdXJlID49IDMpIHtcbiAgICAgICAgd29yc3RTY29yZSA9IHByZXNzdXJlO1xuICAgICAgICB3b3JzdElkID0gai5pZDtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmdyaWRsb2NrQ291bnQgPSBhY3RpdmVHcmlkbG9ja3M7XG4gICAgdGhpcy5ib3R0bGVuZWNrSnVuY3Rpb25JZCA9IHdvcnN0SWQ7XG4gICAgZm9yIChjb25zdCBqIG9mIHRoaXMuanVuY3Rpb25zKSB7XG4gICAgICBqLmlzQm90dGxlbmVjayA9IGouaWQgPT09IHdvcnN0SWQ7XG4gICAgfVxuXG4gICAgLy8gU3lzdGVtLXdpZGUgUFBILCBCdXMgU2hhcmUsIGFuZCBQYXggLyBMYW5lLU1pbnV0ZVxuICAgIGNvbnN0IGVsYXBzZWQgPSBNYXRoLm1pbih3aW5kb3dTZWMsIE1hdGgubWF4KDMsIHRoaXMuc2ltVGltZSkpO1xuICAgIGxldCBleGl0UGF4ID0gMDtcbiAgICBsZXQgZXhpdEJ1c1BheCA9IDA7XG4gICAgZm9yIChjb25zdCByIG9mIHRoaXMuZXhpdFJlY29yZHMpIHtcbiAgICAgIGV4aXRQYXggKz0gci5wYXg7XG4gICAgICBpZiAoci5pc0J1cykgZXhpdEJ1c1BheCArPSByLnBheDtcbiAgICB9XG4gICAgbGV0IGp1bmNQYXggPSAwO1xuICAgIGxldCBqdW5jQnVzUGF4ID0gMDtcbiAgICBmb3IgKGNvbnN0IHIgb2YgdGhpcy5qdW5jdGlvblJlY29yZHMpIHtcbiAgICAgIGp1bmNQYXggKz0gci5wYXg7XG4gICAgICBpZiAoci5pc0J1cykganVuY0J1c1BheCArPSByLnBheDtcbiAgICB9XG4gICAgLy8gQXZlcmFnZSBhY3Jvc3MganVuY3Rpb25zICsgY29ycmlkb3IgZXhpdHMgc28gdHVuaW5nIGdpdmVzIGNyaXNwLCByZWFsLXRpbWUgZmVlZGJhY2tcbiAgICBjb25zdCBlZmZlY3RpdmVQYXggPSBleGl0UGF4ICogMC41NSArIChqdW5jUGF4IC8gTWF0aC5tYXgoMSwgdGhpcy5qdW5jdGlvbnMubGVuZ3RoKSkgKiAwLjk1O1xuICAgIGNvbnN0IGVmZmVjdGl2ZUJ1c1BheCA9IGV4aXRCdXNQYXggKiAwLjU1ICsgKGp1bmNCdXNQYXggLyBNYXRoLm1heCgxLCB0aGlzLmp1bmN0aW9ucy5sZW5ndGgpKSAqIDAuOTU7XG4gICAgLy8gQm9udXMgbXVsdGlwbGllciBmb3IgYWN0aXZlIGdyZWVuLXdhdmUgLyBCUlQgZWZmaWNpZW5jeSAocmV3YXJkaW5nIHplcm8tc3RvcCBidXMgdGhyb3VnaHB1dClcbiAgICBjb25zdCByYXdQcGggPSAoZWZmZWN0aXZlUGF4IC8gZWxhcHNlZCkgKiBQUEhfU0NBTEU7XG4gICAgdGhpcy5wcGggPSBNYXRoLnJvdW5kKHRoaXMucHBoICsgKHJhd1BwaCAtIHRoaXMucHBoKSAqIE1hdGgubWluKDEsIGR0ICogMy41KSk7XG4gICAgaWYgKCFkZW1vTW9kZSAmJiB0aGlzLnBwaCA+IHRoaXMucGVha1BwaCkge1xuICAgICAgdGhpcy5wZWFrUHBoID0gdGhpcy5wcGg7XG4gICAgfVxuXG4gICAgY29uc3QgdG90YWxMYW5lcyA9IHRoaXMuc2VjdG9yLmNvcnJpZG9ycy5sZW5ndGggKiAyICsgdGhpcy5qdW5jdGlvbnMubGVuZ3RoICogMiArIHRoaXMuZ2V0VXNlZEJ1c0xhbmVzKCkgKiAyO1xuICAgIHRoaXMucGF4UGVyTGFuZU1pbiA9IE51bWJlcigodGhpcy5wcGggLyAoNjAgKiBNYXRoLm1heCg0LCB0b3RhbExhbmVzKSkpLnRvRml4ZWQoMSkpO1xuICAgIHRoaXMuYnVzUGF4U2hhcmUgPSBlZmZlY3RpdmVQYXggPiAwID8gTWF0aC5yb3VuZCgoZWZmZWN0aXZlQnVzUGF4IC8gZWZmZWN0aXZlUGF4KSAqIDEwMCkgOiAwO1xuXG4gICAgaWYgKGRlbW9Nb2RlKSByZXR1cm47XG5cbiAgICAvLyBUcmFuc2l0IFJhdGluZyAoJSkgZHluYW1pY3M6IGRyb3BzIGltbWVkaWF0ZWx5IG9uIGdyaWRsb2NrLCByaXNlcyB3aGVuIGZsb3dpbmcgc21vb3RobHlcbiAgICBjb25zdCB0b3RhbFF1ZXVlZCA9IHRoaXMuanVuY3Rpb25zLnJlZHVjZSgoc3VtLCBqKSA9PiBzdW0gKyBqLnF1ZXVlQ291bnQsIDApO1xuICAgIGlmIChhY3RpdmVHcmlkbG9ja3MgPiAwKSB7XG4gICAgICB0aGlzLnJhdGluZyA9IE1hdGgubWF4KDAsIHRoaXMucmF0aW5nIC0gKDYuNSArIGFjdGl2ZUdyaWRsb2NrcyAqIDMuNSkgKiBkdCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IHRhcmdldEZsb3dSYXRpbmcgPVxuICAgICAgICB0aGlzLnBwaCA+PSB0aGlzLnNlY3Rvci50YXJnZXRQcGhcbiAgICAgICAgICA/IDk2XG4gICAgICAgICAgOiBNYXRoLm1heCg0NSwgTWF0aC5taW4oOTIsICh0aGlzLnBwaCAvIHRoaXMuc2VjdG9yLnRhcmdldFBwaCkgKiA5MCAtIHRvdGFsUXVldWVkICogMC42KSk7XG4gICAgICBjb25zdCByYXRlID0gdGFyZ2V0Rmxvd1JhdGluZyA+IHRoaXMucmF0aW5nID8gMi40IDogMS44O1xuICAgICAgdGhpcy5yYXRpbmcgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxMDAsIHRoaXMucmF0aW5nICsgKHRhcmdldEZsb3dSYXRpbmcgLSB0aGlzLnJhdGluZykgKiBNYXRoLm1pbigxLCBkdCAqIHJhdGUgKiAwLjM1KSkpO1xuICAgIH1cblxuICAgIC8vIENoZWNrIEdyaWRsb2NrIENvbGxhcHNlIChHYW1lIE92ZXIpXG4gICAgaWYgKHRoaXMucmF0aW5nIDw9IDAuNCkge1xuICAgICAgdGhpcy5yYXRpbmcgPSAwO1xuICAgICAgdGhpcy5zY3JlZW4gPSAnZ2FtZW92ZXInO1xuICAgICAgdGhpcy5ldmVudHMuZW1pdCgnZ2FtZW92ZXInLCB0aGlzLmdldFNuYXBzaG90KCkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIENoZWNrIFNlY3RvciBTdGFiaWxpemF0aW9uIChXaW4gQ29uZGl0aW9uKVxuICAgIGNvbnN0IG1lZXRpbmdHb2FsID1cbiAgICAgIHRoaXMucHBoID49IHRoaXMuc2VjdG9yLnRhcmdldFBwaCAmJlxuICAgICAgdGhpcy5yYXRpbmcgPj0gdGhpcy5zZWN0b3IudGFyZ2V0UmF0aW5nICYmXG4gICAgICB0aGlzLmdyaWRsb2NrQ291bnQgPT09IDA7XG5cbiAgICBpZiAobWVldGluZ0dvYWwpIHtcbiAgICAgIHRoaXMuc3RhYmlsaXplUHJvZ3Jlc3MgPSBNYXRoLm1pbigxMDAsIHRoaXMuc3RhYmlsaXplUHJvZ3Jlc3MgKyAoMTAwIC8gdGhpcy5zZWN0b3Iuc3RhYmlsaXplU2Vjb25kcykgKiBkdCk7XG4gICAgICBpZiAodGhpcy5zdGFiaWxpemVQcm9ncmVzcyA+PSAxMDApIHtcbiAgICAgICAgdGhpcy5zY3JlZW4gPSAnY2xlYXInO1xuICAgICAgICB0aGlzLmV2ZW50cy5lbWl0KCdzZWN0b3JDbGVhcicsIHRoaXMuZ2V0U25hcHNob3QoKSk7XG4gICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IGRlY2F5ID0gdGhpcy5ncmlkbG9ja0NvdW50ID4gMCA/IDE4IDogNTtcbiAgICAgIHRoaXMuc3RhYmlsaXplUHJvZ3Jlc3MgPSBNYXRoLm1heCgwLCB0aGlzLnN0YWJpbGl6ZVByb2dyZXNzIC0gZGVjYXkgKiBkdCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVQdWxzZXMoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnB1bHNlcykge1xuICAgICAgcC5hZ2UgKz0gZHQ7XG4gICAgICBwLnkgLT0gMTYgKiBkdDtcbiAgICB9XG4gICAgdGhpcy5wdWxzZXMgPSB0aGlzLnB1bHNlcy5maWx0ZXIoKHApID0+IHAuYWdlIDwgcC5kdXJhdGlvbik7XG4gIH1cblxuICBwdWJsaWMgZ2V0U25hcHNob3QoKTogU2ltU25hcHNob3Qge1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgc2VjdG9ySW5kZXg6IHRoaXMuc2VjdG9ySW5kZXgsXG4gICAgICBzZWN0b3JDb3VudDogU0VDVE9SUy5sZW5ndGgsXG4gICAgICBzZWN0b3JOYW1lOiB0aGlzLnNlY3Rvci5uYW1lLFxuICAgICAgcHBoOiB0aGlzLnBwaCxcbiAgICAgIHBlYWtQcGg6IHRoaXMucGVha1BwaCxcbiAgICAgIHRhcmdldFBwaDogdGhpcy5zZWN0b3IudGFyZ2V0UHBoLFxuICAgICAgcGF4UGVyTGFuZU1pbjogdGhpcy5wYXhQZXJMYW5lTWluLFxuICAgICAgYnVzUGF4U2hhcmU6IHRoaXMuYnVzUGF4U2hhcmUsXG4gICAgICByYXRpbmc6IE1hdGgucm91bmQodGhpcy5yYXRpbmcpLFxuICAgICAgdGFyZ2V0UmF0aW5nOiB0aGlzLnNlY3Rvci50YXJnZXRSYXRpbmcsXG4gICAgICBzdGFiaWxpemVQcm9ncmVzczogTWF0aC5yb3VuZCh0aGlzLnN0YWJpbGl6ZVByb2dyZXNzKSxcbiAgICAgIGdyaWRsb2NrQ291bnQ6IHRoaXMuZ3JpZGxvY2tDb3VudCxcbiAgICAgIGJvdHRsZW5lY2tKdW5jdGlvbklkOiB0aGlzLmJvdHRsZW5lY2tKdW5jdGlvbklkLFxuICAgICAgdXNlZEJ1c0xhbmVzOiB0aGlzLmdldFVzZWRCdXNMYW5lcygpLFxuICAgICAgbWF4QnVzTGFuZXM6IHRoaXMuc2VjdG9yLm1heEJ1c0xhbmVzLFxuICAgICAgdXNlZFJvdW5kYWJvdXRzOiB0aGlzLmdldFVzZWRSb3VuZGFib3V0cygpLFxuICAgICAgbWF4Um91bmRhYm91dHM6IHRoaXMuc2VjdG9yLm1heFJvdW5kYWJvdXRzLFxuICAgICAgc2ltVGltZTogdGhpcy5zaW1UaW1lLFxuICAgICAgcGF1c2VkOiB0aGlzLnBhdXNlZCxcbiAgICAgIHNwZWVkTXVsdDogdGhpcy5zcGVlZE11bHRcbiAgICB9O1xuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCB0eXBlIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG5leHBvcnQgY2xhc3MgQXVkaW9Db250cm9sbGVyIHtcbiAgcHJpdmF0ZSBhdWRpbzogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGxvYWRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGJnbVN0YXJ0ZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLmF1ZGlvID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjM0LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjY1LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdncmVlbl93YXZlX3RyYW5zaXRfbXV0ZWQnLFxuICAgICAgZGVmYXVsdFNmeE1pbkdhcE1zOiA2MFxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIHByZWxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5sb2FkZWQgPSB0cnVlO1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCB0aGlzLmF1ZGlvLmxvYWQoe1xuICAgICAgICBiZ206ICdhc3NldHMvYXVkaW8vYmdtX3RyYW5zaXQubXAzJyxcbiAgICAgICAgY2xpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X2NsaWNrLndhdicsXG4gICAgICAgIHRpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X3BoYXNlX3RpY2sud2F2JyxcbiAgICAgICAgYnVzOiAnYXNzZXRzL2F1ZGlvL3NmeF9idXNfY2hpbWUud2F2JyxcbiAgICAgICAgdXBncmFkZTogJ2Fzc2V0cy9hdWRpby9zZnhfdXBncmFkZS53YXYnLFxuICAgICAgICBncmlkbG9jazogJ2Fzc2V0cy9hdWRpby9zZnhfZ3JpZGxvY2sud2F2JyxcbiAgICAgICAgY2xlYXI6ICdhc3NldHMvYXVkaW8vc2Z4X2NsZWFyLndhdidcbiAgICAgIH0pO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU2FmZSBmYWxsYmFjayBpbiBoZWFkbGVzcyBlbnZpcm9ubWVudHNcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgdW5sb2NrQW5kU3RhcnRCZ20oKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICBpZiAoIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMzQsIGZhZGVNczogNjAwIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBwbGF5Q2xpY2soKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdjbGljaycsIHsgdm9sdW1lOiAwLjU1LCBqaXR0ZXI6IDAuMDQsIG1pbkdhcE1zOiA0NSB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5UGhhc2VUaWNrKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgndGljaycsIHsgdm9sdW1lOiAwLjIyLCBtaW5HYXBNczogMTgwIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlCdXNDaGltZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2J1cycsIHsgdm9sdW1lOiAwLjM4LCBqaXR0ZXI6IDAuMDMsIG1pbkdhcE1zOiA0NTAgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheVVwZ3JhZGUoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCd1cGdyYWRlJywgeyB2b2x1bWU6IDAuNiwgbWluR2FwTXM6IDEyMCB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5R3JpZGxvY2soKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdncmlkbG9jaycsIHsgdm9sdW1lOiAwLjY1LCBtaW5HYXBNczogMTYwMCB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5Q2xlYXIoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdjbGVhcicsIHsgdm9sdW1lOiAwLjcyLCBtaW5HYXBNczogNTAwIH0pO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICB9XG5cbiAgcHVibGljIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuYXVkaW8uaXNNdXRlZCgpO1xuICB9XG5cbiAgcHVibGljIGRpc3Bvc2UoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5kaXNwb3NlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7IFRyYWZmaWNTaW11bGF0aW9uIH0gZnJvbSAnLi9zaW11bGF0aW9uJztcbmltcG9ydCB0eXBlIHsgQXVkaW9Db250cm9sbGVyIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBTRUNUT1JTIH0gZnJvbSAnLi9sZXZlbHMnO1xuaW1wb3J0IHR5cGUgeyBKdW5jdGlvbk1vZGUsIFNpbVNuYXBzaG90IH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjbGFzcyBIdWRDb250cm9sbGVyIHtcbiAgcHJpdmF0ZSBzaW06IFRyYWZmaWNTaW11bGF0aW9uO1xuICBwcml2YXRlIGF1ZGlvOiBBdWRpb0NvbnRyb2xsZXI7XG5cbiAgLy8gVG9wIEhVRFxuICBwcml2YXRlIGh1ZFRvcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtdG9wJykhO1xuICBwcml2YXRlIGh1ZEJvdHRvbSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtYm90dG9tJykhO1xuICBwcml2YXRlIGFsZXJ0QmFubmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2FsZXJ0LWJhbm5lcicpITtcbiAgcHJpdmF0ZSBlbFNlY3RvclRhZyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc2VjdG9yLXRhZycpITtcbiAgcHJpdmF0ZSBlbFNlY3Rvck5hbWUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXNlY3Rvci1uYW1lJykhO1xuICBwcml2YXRlIGVsUHBoID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1wcGgnKSE7XG4gIHByaXZhdGUgZWxQcGhUYXJnZXQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXBwaC10YXJnZXQnKSE7XG4gIHByaXZhdGUgZWxQbG0gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXBsbScpITtcbiAgcHJpdmF0ZSBlbEJ1c1NoYXJlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1idXMtc2hhcmUnKSE7XG4gIHByaXZhdGUgZWxSYXRpbmcgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXJhdGluZycpITtcbiAgcHJpdmF0ZSBlbFJhdGluZ1RhcmdldCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtcmF0aW5nLXRhcmdldCcpITtcbiAgcHJpdmF0ZSBlbFByb2dQY3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXByb2dyZXNzLXBjdCcpITtcbiAgcHJpdmF0ZSBlbFByb2dGaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1wcm9ncmVzcy1maWxsJykgYXMgSFRNTEVsZW1lbnQ7XG5cbiAgLy8gVG9wIGNvbnRyb2xzXG4gIHByaXZhdGUgYnRuU3BlZWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXNwZWVkJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuUGF1c2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBhdXNlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuTXV0ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0blJlc2V0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXNldCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIC8vIFF1aWNrIERvY2tcbiAgcHJpdmF0ZSBkb2NrSnVuY3Rpb25zID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RvY2stanVuY3Rpb25zJykhO1xuICBwcml2YXRlIGRvY2tTZWdtZW50cyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkb2NrLXNlZ21lbnRzJykhO1xuXG4gIC8vIEluc3BlY3RvclxuICBwcml2YXRlIGVsSW5zcFRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2luc3AtdGl0bGUnKSE7XG4gIHByaXZhdGUgZWxJbnNwU3RhdHVzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2luc3Atc3RhdHVzJykhO1xuICBwcml2YXRlIGVsSW5zcFF1ZXVlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2luc3AtcXVldWUnKSE7XG4gIHByaXZhdGUgZWxJbnNwUGxtID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2luc3AtcGxtJykhO1xuICBwcml2YXRlIGVsSW5zcEJ1ZGdldCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdpbnNwLWJ1ZGdldCcpITtcbiAgcHJpdmF0ZSBlbEluc3BNb2RlTGFiZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaW5zcC1tb2RlLWxhYmVsJykhO1xuICBwcml2YXRlIGJ0bk1vZGVTaWduYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW1vZGUtc2lnbmFsJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuTW9kZVJkYjEgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW1vZGUtcmRiMScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0bk1vZGVSZGIyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tb2RlLXJkYjInKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFNpZ25hbENvbnRyb2xzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NpZ25hbC1jb250cm9scycpITtcbiAgcHJpdmF0ZSBlbFJvdW5kYWJvdXRJbmZvID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JvdW5kYWJvdXQtaW5mbycpITtcbiAgcHJpdmF0ZSBlbFZhbE9mZnNldCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtb2Zmc2V0JykhO1xuICBwcml2YXRlIGVsVmFsU3BsaXQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLXNwbGl0JykhO1xuICBwcml2YXRlIGVsSGludFdhdmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaGludC13YXZlJykhO1xuICBwcml2YXRlIHNsaWRlck9mZnNldCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzbGlkZXItb2Zmc2V0JykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSBzbGlkZXJTcGxpdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzbGlkZXItc3BsaXQnKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICBwcml2YXRlIGJ0bk9mZnNldERlYyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tb2Zmc2V0LWRlYycpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0bk9mZnNldEluYyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tb2Zmc2V0LWluYycpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0blNwbGl0RGVjID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zcGxpdC1kZWMnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5TcGxpdEluYyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3BsaXQtaW5jJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgLy8gTW9kYWxzXG4gIHByaXZhdGUgdGl0bGVNb2RhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1tb2RhbCcpITtcbiAgcHJpdmF0ZSBidG5TdGFydCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhcnQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBjbGVhck1vZGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NsZWFyLW1vZGFsJykhO1xuICBwcml2YXRlIGVsQ2xlYXJLaWNrZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2xlYXIta2lja2VyJykhO1xuICBwcml2YXRlIGVsQ2xlYXJUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjbGVhci10aXRsZScpITtcbiAgcHJpdmF0ZSBlbENsZWFyRGVzYyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjbGVhci1kZXNjJykhO1xuICBwcml2YXRlIGVsQ2xlYXJQcGggPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2xlYXItcHBoJykhO1xuICBwcml2YXRlIGVsQ2xlYXJQbG0gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2xlYXItcGxtJykhO1xuICBwcml2YXRlIGVsQ2xlYXJSYXRpbmcgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2xlYXItcmF0aW5nJykhO1xuICBwcml2YXRlIGJ0bk5leHRTZWN0b3IgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW5leHQtc2VjdG9yJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgZ2FtZW92ZXJNb2RhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYW1lb3Zlci1tb2RhbCcpITtcbiAgcHJpdmF0ZSBlbEdvUHBoID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dvLXBwaCcpITtcbiAgcHJpdmF0ZSBlbEdvQm90dGxlbmVjayA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnby1ib3R0bGVuZWNrJykhO1xuICBwcml2YXRlIGJ0blJldHJ5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXRyeScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIGNvbnN0cnVjdG9yKHNpbTogVHJhZmZpY1NpbXVsYXRpb24sIGF1ZGlvOiBBdWRpb0NvbnRyb2xsZXIpIHtcbiAgICB0aGlzLnNpbSA9IHNpbTtcbiAgICB0aGlzLmF1ZGlvID0gYXVkaW87XG4gICAgdGhpcy5iaW5kRXZlbnRzKCk7XG4gICAgdGhpcy5yZWJ1aWxkRG9jaygpO1xuICAgIHRoaXMucmVuZGVyKHRoaXMuc2ltLmdldFNuYXBzaG90KCkpO1xuICB9XG5cbiAgcHVibGljIG1hcmtTY2VuZVJlYWR5KCk6IHZvaWQge1xuICAgIHRoaXMuYnRuU3RhcnQuZGlzYWJsZWQgPSBmYWxzZTtcbiAgICB0aGlzLmJ0blN0YXJ0LnRleHRDb250ZW50ID0gJ0xBVU5DSCBDT1JSSURPUic7XG4gIH1cblxuICBwcml2YXRlIGJpbmRFdmVudHMoKTogdm9pZCB7XG4gICAgLy8gVGl0bGUgQ1RBXG4gICAgY29uc3QgbGF1bmNoID0gKCkgPT4ge1xuICAgICAgaWYgKHRoaXMuYnRuU3RhcnQuZGlzYWJsZWQpIHJldHVybjtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVVwZ3JhZGUoKTtcbiAgICAgIHRoaXMuc2ltLnN0YXJ0R2FtZSgpO1xuICAgICAgdGhpcy5yZW5kZXIodGhpcy5zaW0uZ2V0U25hcHNob3QoKSk7XG4gICAgfTtcbiAgICB0aGlzLmJ0blN0YXJ0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgbGF1bmNoKTtcblxuICAgIC8vIFRvcCBjb250cm9sc1xuICAgIHRoaXMuYnRuU3BlZWQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5zaW0uc3BlZWRNdWx0ID0gdGhpcy5zaW0uc3BlZWRNdWx0ID09PSAxID8gMiA6IDE7XG4gICAgICB0aGlzLmJ0blNwZWVkLnRleHRDb250ZW50ID0gYCR7dGhpcy5zaW0uc3BlZWRNdWx0fVx1MDBEN2A7XG4gICAgICB0aGlzLmJ0blNwZWVkLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHRoaXMuc2ltLnNwZWVkTXVsdCA+IDEpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5QYXVzZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLnNpbS5wYXVzZWQgPSAhdGhpcy5zaW0ucGF1c2VkO1xuICAgICAgdGhpcy5idG5QYXVzZS50ZXh0Q29udGVudCA9IHRoaXMuc2ltLnBhdXNlZCA/ICdQTEFZJyA6ICdQQVVTRSc7XG4gICAgICB0aGlzLmJ0blBhdXNlLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHRoaXMuc2ltLnBhdXNlZCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0bk11dGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICBjb25zdCBtdXRlZCA9IHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgdGhpcy5idG5NdXRlLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnTVVURUQnIDogJ1NGWCBPTic7XG4gICAgICB0aGlzLmJ0bk11dGUuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgbXV0ZWQpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5SZXNldC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLnNpbS5sb2FkU2VjdG9yKHRoaXMuc2ltLnNlY3RvckluZGV4LCAncGxheWluZycpO1xuICAgIH0pO1xuXG4gICAgLy8gTW9kZSBidXR0b25zXG4gICAgY29uc3Qgc2V0TW9kZSA9IChtb2RlOiBKdW5jdGlvbk1vZGUpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIGNvbnN0IG9rID0gdGhpcy5zaW0uc2V0SnVuY3Rpb25Nb2RlKHRoaXMuc2ltLnNlbGVjdGVkSnVuY3Rpb25JZCwgbW9kZSk7XG4gICAgICBpZiAob2spIHRoaXMuYXVkaW8ucGxheVVwZ3JhZGUoKTtcbiAgICAgIGVsc2UgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMucmVuZGVyKHRoaXMuc2ltLmdldFNuYXBzaG90KCkpO1xuICAgIH07XG4gICAgdGhpcy5idG5Nb2RlU2lnbmFsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gc2V0TW9kZSgnc2lnbmFsJykpO1xuICAgIHRoaXMuYnRuTW9kZVJkYjEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBzZXRNb2RlKCdyb3VuZGFib3V0X3N0ZCcpKTtcbiAgICB0aGlzLmJ0bk1vZGVSZGIyLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gc2V0TW9kZSgncm91bmRhYm91dF90dXJibycpKTtcblxuICAgIC8vIE9mZnNldCBzbGlkZXIgJiBzdGVwcGVyc1xuICAgIGNvbnN0IGFwcGx5T2Zmc2V0ID0gKHZhbDogbnVtYmVyKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5zaW0uc2V0SnVuY3Rpb25PZmZzZXQodGhpcy5zaW0uc2VsZWN0ZWRKdW5jdGlvbklkLCB2YWwpO1xuICAgICAgdGhpcy5yZW5kZXJJbnNwZWN0b3IoKTtcbiAgICB9O1xuICAgIHRoaXMuc2xpZGVyT2Zmc2V0LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4gYXBwbHlPZmZzZXQoTnVtYmVyKHRoaXMuc2xpZGVyT2Zmc2V0LnZhbHVlKSkpO1xuICAgIHRoaXMuYnRuT2Zmc2V0RGVjLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgaiA9IHRoaXMuc2ltLmdldEp1bmN0aW9uKHRoaXMuc2ltLnNlbGVjdGVkSnVuY3Rpb25JZCk7XG4gICAgICBpZiAoaikgYXBwbHlPZmZzZXQoai5vZmZzZXQgLSAxKTtcbiAgICB9KTtcbiAgICB0aGlzLmJ0bk9mZnNldEluYy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IGogPSB0aGlzLnNpbS5nZXRKdW5jdGlvbih0aGlzLnNpbS5zZWxlY3RlZEp1bmN0aW9uSWQpO1xuICAgICAgaWYgKGopIGFwcGx5T2Zmc2V0KGoub2Zmc2V0ICsgMSk7XG4gICAgfSk7XG5cbiAgICAvLyBTcGxpdCBzbGlkZXIgJiBzdGVwcGVyc1xuICAgIGNvbnN0IGFwcGx5U3BsaXQgPSAocGN0OiBudW1iZXIpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLnNpbS5zZXRKdW5jdGlvblNwbGl0KHRoaXMuc2ltLnNlbGVjdGVkSnVuY3Rpb25JZCwgcGN0IC8gMTAwKTtcbiAgICAgIHRoaXMucmVuZGVySW5zcGVjdG9yKCk7XG4gICAgfTtcbiAgICB0aGlzLnNsaWRlclNwbGl0LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4gYXBwbHlTcGxpdChOdW1iZXIodGhpcy5zbGlkZXJTcGxpdC52YWx1ZSkpKTtcbiAgICB0aGlzLmJ0blNwbGl0RGVjLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgaiA9IHRoaXMuc2ltLmdldEp1bmN0aW9uKHRoaXMuc2ltLnNlbGVjdGVkSnVuY3Rpb25JZCk7XG4gICAgICBpZiAoaikgYXBwbHlTcGxpdChNYXRoLnJvdW5kKGouZXdTcGxpdCAqIDEwMCkgLSA1KTtcbiAgICB9KTtcbiAgICB0aGlzLmJ0blNwbGl0SW5jLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgaiA9IHRoaXMuc2ltLmdldEp1bmN0aW9uKHRoaXMuc2ltLnNlbGVjdGVkSnVuY3Rpb25JZCk7XG4gICAgICBpZiAoaikgYXBwbHlTcGxpdChNYXRoLnJvdW5kKGouZXdTcGxpdCAqIDEwMCkgKyA1KTtcbiAgICB9KTtcblxuICAgIC8vIE5leHQgU2VjdG9yIC8gUmV0cnlcbiAgICB0aGlzLmJ0bk5leHRTZWN0b3IuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlVcGdyYWRlKCk7XG4gICAgICBjb25zdCBuZXh0ID0gKHRoaXMuc2ltLnNlY3RvckluZGV4ICsgMSkgJSBTRUNUT1JTLmxlbmd0aDtcbiAgICAgIHRoaXMuc2ltLmxvYWRTZWN0b3IobmV4dCwgJ3BsYXlpbmcnKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuUmV0cnkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5zaW0ubG9hZFNlY3Rvcih0aGlzLnNpbS5zZWN0b3JJbmRleCwgJ3BsYXlpbmcnKTtcbiAgICB9KTtcblxuICAgIC8vIFNpbXVsYXRpb24gZXZlbnRzXG4gICAgdGhpcy5zaW0uZXZlbnRzLm9uKCdzZWN0b3JMb2FkZWQnLCAoc25hcDogU2ltU25hcHNob3QpID0+IHtcbiAgICAgIHRoaXMucmVidWlsZERvY2soKTtcbiAgICAgIHRoaXMucmVuZGVyKHNuYXApO1xuICAgIH0pO1xuICAgIHRoaXMuc2ltLmV2ZW50cy5vbignc3RhdGVDaGFuZ2VkJywgKHNuYXA6IFNpbVNuYXBzaG90KSA9PiB0aGlzLnJlbmRlcihzbmFwKSk7XG4gICAgdGhpcy5zaW0uZXZlbnRzLm9uKCdjb25maWdDaGFuZ2VkJywgKHNuYXA6IFNpbVNuYXBzaG90KSA9PiB7XG4gICAgICB0aGlzLnVwZGF0ZURvY2tTdGF0ZXMoKTtcbiAgICAgIHRoaXMucmVuZGVyKHNuYXApO1xuICAgIH0pO1xuICAgIHRoaXMuc2ltLmV2ZW50cy5vbignc2VsZWN0aW9uQ2hhbmdlZCcsICgpID0+IHtcbiAgICAgIHRoaXMudXBkYXRlRG9ja1N0YXRlcygpO1xuICAgICAgdGhpcy5yZW5kZXJJbnNwZWN0b3IoKTtcbiAgICB9KTtcbiAgICB0aGlzLnNpbS5ldmVudHMub24oJ3RpY2snLCAoc25hcDogU2ltU25hcHNob3QpID0+IHRoaXMucmVuZGVyKHNuYXApKTtcblxuICAgIHRoaXMuc2ltLmV2ZW50cy5vbigncGhhc2VUaWNrJywgKCkgPT4gdGhpcy5hdWRpby5wbGF5UGhhc2VUaWNrKCkpO1xuICAgIHRoaXMuc2ltLmV2ZW50cy5vbignYnVzQ2xlYXJlZCcsICgpID0+IHRoaXMuYXVkaW8ucGxheUJ1c0NoaW1lKCkpO1xuICAgIHRoaXMuc2ltLmV2ZW50cy5vbignZ3JpZGxvY2snLCAoKSA9PiB0aGlzLmF1ZGlvLnBsYXlHcmlkbG9jaygpKTtcbiAgICB0aGlzLnNpbS5ldmVudHMub24oJ3NlY3RvckNsZWFyJywgKHNuYXA6IFNpbVNuYXBzaG90KSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGVhcigpO1xuICAgICAgdGhpcy5yZW5kZXIoc25hcCk7XG4gICAgfSk7XG4gICAgdGhpcy5zaW0uZXZlbnRzLm9uKCdnYW1lb3ZlcicsIChzbmFwOiBTaW1TbmFwc2hvdCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5R3JpZGxvY2soKTtcbiAgICAgIHRoaXMucmVuZGVyKHNuYXApO1xuICAgIH0pO1xuXG4gICAgLy8gS2V5Ym9hcmQgc2hvcnRjdXRzXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKHRoaXMuc2ltLnNjcmVlbiA9PT0gJ3RpdGxlJyAmJiAoZS5rZXkgPT09ICdFbnRlcicgfHwgZS5rZXkgPT09ICcgJykpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBsYXVuY2goKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuc2ltLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG5cbiAgICAgIGNvbnN0IGlkeCA9IE51bWJlcihlLmtleSkgLSAxO1xuICAgICAgaWYgKGlkeCA+PSAwICYmIGlkeCA8IHRoaXMuc2ltLmp1bmN0aW9ucy5sZW5ndGgpIHtcbiAgICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgICB0aGlzLnNpbS5zZWxlY3RKdW5jdGlvbih0aGlzLnNpbS5qdW5jdGlvbnNbaWR4XS5pZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgY29uc3QgaiA9IHRoaXMuc2ltLmdldEp1bmN0aW9uKHRoaXMuc2ltLnNlbGVjdGVkSnVuY3Rpb25JZCk7XG4gICAgICBpZiAoZS5rZXkgPT09ICdBcnJvd0xlZnQnIHx8IGUua2V5ID09PSAnYScgfHwgZS5rZXkgPT09ICdBJykge1xuICAgICAgICBpZiAoaiAmJiBqLm1vZGUgPT09ICdzaWduYWwnKSBhcHBseU9mZnNldChqLm9mZnNldCAtIDEpO1xuICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ0Fycm93UmlnaHQnIHx8IGUua2V5ID09PSAnZCcgfHwgZS5rZXkgPT09ICdEJykge1xuICAgICAgICBpZiAoaiAmJiBqLm1vZGUgPT09ICdzaWduYWwnKSBhcHBseU9mZnNldChqLm9mZnNldCArIDEpO1xuICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ0Fycm93VXAnIHx8IGUua2V5ID09PSAndycgfHwgZS5rZXkgPT09ICdXJykge1xuICAgICAgICBpZiAoaiAmJiBqLm1vZGUgPT09ICdzaWduYWwnKSBhcHBseVNwbGl0KE1hdGgucm91bmQoai5ld1NwbGl0ICogMTAwKSArIDUpO1xuICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ0Fycm93RG93bicgfHwgZS5rZXkgPT09ICdzJyB8fCBlLmtleSA9PT0gJ1MnKSB7XG4gICAgICAgIGlmIChqICYmIGoubW9kZSA9PT0gJ3NpZ25hbCcpIGFwcGx5U3BsaXQoTWF0aC5yb3VuZChqLmV3U3BsaXQgKiAxMDApIC0gNSk7XG4gICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnICcpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLmJ0blBhdXNlLmNsaWNrKCk7XG4gICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnbScgfHwgZS5rZXkgPT09ICdNJykge1xuICAgICAgICB0aGlzLmJ0bk11dGUuY2xpY2soKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVidWlsZERvY2soKTogdm9pZCB7XG4gICAgdGhpcy5kb2NrSnVuY3Rpb25zLmlubmVySFRNTCA9ICc8c3BhbiBjbGFzcz1cImRvY2stdGl0bGVcIj5KdW5jdGlvbnM8L3NwYW4+JztcbiAgICBmb3IgKGNvbnN0IGogb2YgdGhpcy5zaW0uanVuY3Rpb25zKSB7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSAnY2hpcC1idG4nO1xuICAgICAgYnRuLmRhdGFzZXQuamlkID0gai5pZDtcbiAgICAgIGJ0bi5pbm5lckhUTUwgPSBgPHNwYW4gY2xhc3M9XCJzdGF0dXMtZG90XCI+PC9zcGFuPjxzcGFuPiR7ai5pZH08L3NwYW4+YDtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgICB0aGlzLnNpbS5zZWxlY3RKdW5jdGlvbihqLmlkKTtcbiAgICAgIH0pO1xuICAgICAgdGhpcy5kb2NrSnVuY3Rpb25zLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgfVxuXG4gICAgdGhpcy5kb2NrU2VnbWVudHMuaW5uZXJIVE1MID0gJzxzcGFuIGNsYXNzPVwiZG9jay10aXRsZVwiPkJ1cyBMYW5lczwvc3Bhbj4nO1xuICAgIGZvciAoY29uc3Qgc2VnIG9mIHRoaXMuc2ltLnNlZ21lbnRzKSB7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSAnY2hpcC1idG4nO1xuICAgICAgYnRuLmRhdGFzZXQuc2VnaWQgPSBzZWcuaWQ7XG4gICAgICBidG4udGV4dENvbnRlbnQgPSBzZWcubGFiZWw7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgICAgY29uc3Qgb2sgPSB0aGlzLnNpbS50b2dnbGVCdXNMYW5lKHNlZy5pZCk7XG4gICAgICAgIGlmIChvaykgdGhpcy5hdWRpby5wbGF5VXBncmFkZSgpO1xuICAgICAgICBlbHNlIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMuZG9ja1NlZ21lbnRzLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgfVxuXG4gICAgdGhpcy51cGRhdGVEb2NrU3RhdGVzKCk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZURvY2tTdGF0ZXMoKTogdm9pZCB7XG4gICAgY29uc3QgakJ0bnMgPSB0aGlzLmRvY2tKdW5jdGlvbnMucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLWppZF0nKTtcbiAgICBqQnRucy5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGNvbnN0IGogPSB0aGlzLnNpbS5nZXRKdW5jdGlvbihidG4uZGF0YXNldC5qaWQhKTtcbiAgICAgIGlmICghaikgcmV0dXJuO1xuICAgICAgYnRuLmNsYXNzTGlzdC50b2dnbGUoJ3NlbGVjdGVkJywgai5pZCA9PT0gdGhpcy5zaW0uc2VsZWN0ZWRKdW5jdGlvbklkKTtcbiAgICAgIGNvbnN0IGRvdCA9IGJ0bi5xdWVyeVNlbGVjdG9yKCcuc3RhdHVzLWRvdCcpO1xuICAgICAgaWYgKGRvdCkge1xuICAgICAgICBkb3QuY2xhc3NMaXN0LnRvZ2dsZSgnZGFuZ2VyJywgai5ncmlkbG9ja2VkKTtcbiAgICAgICAgZG90LmNsYXNzTGlzdC50b2dnbGUoJ3dhcm4nLCAhai5ncmlkbG9ja2VkICYmIChqLmlzQm90dGxlbmVjayB8fCBqLnF1ZXVlQ291bnQgPj0gNCkpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgY29uc3Qgc0J0bnMgPSB0aGlzLmRvY2tTZWdtZW50cy5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtc2VnaWRdJyk7XG4gICAgc0J0bnMuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBjb25zdCBzZWcgPSB0aGlzLnNpbS5zZWdtZW50cy5maW5kKChzKSA9PiBzLmlkID09PSBidG4uZGF0YXNldC5zZWdpZCk7XG4gICAgICBpZiAoIXNlZykgcmV0dXJuO1xuICAgICAgYnRuLmNsYXNzTGlzdC50b2dnbGUoJ2JydC1vbicsIHNlZy5idXNMYW5lKTtcbiAgICAgIGJ0bi50ZXh0Q29udGVudCA9IHNlZy5idXNMYW5lID8gYCR7c2VnLmxhYmVsfSBPTmAgOiBzZWcubGFiZWw7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlcihzbmFwOiBTaW1TbmFwc2hvdCk6IHZvaWQge1xuICAgIGNvbnN0IGlzUGxheWluZyA9IHNuYXAuc2NyZWVuID09PSAncGxheWluZyc7XG4gICAgdGhpcy50aXRsZU1vZGFsLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHNuYXAuc2NyZWVuICE9PSAndGl0bGUnKTtcbiAgICB0aGlzLmNsZWFyTW9kYWwuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgc25hcC5zY3JlZW4gIT09ICdjbGVhcicpO1xuICAgIHRoaXMuZ2FtZW92ZXJNb2RhbC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzbmFwLnNjcmVlbiAhPT0gJ2dhbWVvdmVyJyk7XG5cbiAgICB0aGlzLmh1ZFRvcC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzbmFwLnNjcmVlbiA9PT0gJ3RpdGxlJyk7XG4gICAgdGhpcy5odWRCb3R0b20uY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgIWlzUGxheWluZyk7XG4gICAgdGhpcy5hbGVydEJhbm5lci5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhaXNQbGF5aW5nIHx8IHNuYXAuZ3JpZGxvY2tDb3VudCA9PT0gMCk7XG5cbiAgICAvLyBUb3AgdGVsZW1ldHJ5XG4gICAgdGhpcy5lbFNlY3RvclRhZy50ZXh0Q29udGVudCA9IHRoaXMuc2ltLnNlY3Rvci5jb2RlO1xuICAgIHRoaXMuZWxTZWN0b3JOYW1lLnRleHRDb250ZW50ID0gc25hcC5zZWN0b3JOYW1lO1xuICAgIHRoaXMuZWxQcGgudGV4dENvbnRlbnQgPSBzbmFwLnBwaC50b0xvY2FsZVN0cmluZygpO1xuICAgIHRoaXMuZWxQcGguY2xhc3NOYW1lID0gYG1ldHJpYy12YWwgJHtzbmFwLnBwaCA+PSBzbmFwLnRhcmdldFBwaCA/ICdnb29kJyA6IHNuYXAucHBoID49IHNuYXAudGFyZ2V0UHBoICogMC43OCA/ICd3YXJuJyA6ICcnfWA7XG4gICAgdGhpcy5lbFBwaFRhcmdldC50ZXh0Q29udGVudCA9IGBHb2FsICR7c25hcC50YXJnZXRQcGgudG9Mb2NhbGVTdHJpbmcoKX1gO1xuXG4gICAgdGhpcy5lbFBsbS50ZXh0Q29udGVudCA9IHNuYXAucGF4UGVyTGFuZU1pbi50b0ZpeGVkKDEpO1xuICAgIHRoaXMuZWxCdXNTaGFyZS50ZXh0Q29udGVudCA9IGBCdXMgJHtzbmFwLmJ1c1BheFNoYXJlfSVgO1xuXG4gICAgdGhpcy5lbFJhdGluZy50ZXh0Q29udGVudCA9IGAke3NuYXAucmF0aW5nfSVgO1xuICAgIHRoaXMuZWxSYXRpbmcuY2xhc3NOYW1lID0gYG1ldHJpYy12YWwgJHtzbmFwLnJhdGluZyA+PSBzbmFwLnRhcmdldFJhdGluZyA/ICdnb29kJyA6IHNuYXAucmF0aW5nID49IDQ1ID8gJ3dhcm4nIDogJ2Rhbmdlcid9YDtcbiAgICB0aGlzLmVsUmF0aW5nVGFyZ2V0LnRleHRDb250ZW50ID0gYE1pbiAke3NuYXAudGFyZ2V0UmF0aW5nfSVgO1xuXG4gICAgdGhpcy5lbFByb2dQY3QudGV4dENvbnRlbnQgPSBgJHtzbmFwLnN0YWJpbGl6ZVByb2dyZXNzfSVgO1xuICAgIHRoaXMuZWxQcm9nRmlsbC5zdHlsZS53aWR0aCA9IGAke3NuYXAuc3RhYmlsaXplUHJvZ3Jlc3N9JWA7XG5cbiAgICBpZiAoc25hcC5zY3JlZW4gPT09ICdjbGVhcicpIHtcbiAgICAgIGNvbnN0IGlzRmluYWwgPSBzbmFwLnNlY3RvckluZGV4ID49IHNuYXAuc2VjdG9yQ291bnQgLSAxO1xuICAgICAgdGhpcy5lbENsZWFyS2lja2VyLnRleHRDb250ZW50ID0gaXNGaW5hbCA/ICdBTEwgU0VDVE9SUyBNQVNURVJFRCcgOiAnU0VDVE9SIE9QVElNSVpFRCc7XG4gICAgICB0aGlzLmVsQ2xlYXJUaXRsZS50ZXh0Q29udGVudCA9IGlzRmluYWwgPyAnQ0lUWSBUUkFOU0lUIE1BU1RFUkVEJyA6IGAke3NuYXAuc2VjdG9yTmFtZS50b1VwcGVyQ2FzZSgpfSBDTEVBUkVEYDtcbiAgICAgIHRoaXMuZWxDbGVhckRlc2MudGV4dENvbnRlbnQgPSBpc0ZpbmFsXG4gICAgICAgID8gJ1lvdSBlbGltaW5hdGVkIHJ1c2gtaG91ciBncmlkbG9jayBhY3Jvc3MgZXZlcnkgZG93bnRvd24gY29ycmlkb3IgYW5kIG1heGltaXplZCBjb21tdXRlciB0aHJvdWdocHV0LidcbiAgICAgICAgOiAnQm90dGxlbmVja3MgY2xlYXJlZCBhbmQgY29tbXV0ZXIgdGhyb3VnaHB1dCBzdGFiaWxpemVkISBVbmxvY2sgdGhlIG5leHQgZm91ci13YXkganVuY3Rpb24gbGF5b3V0Lic7XG4gICAgICB0aGlzLmVsQ2xlYXJQcGgudGV4dENvbnRlbnQgPSBzbmFwLnBlYWtQcGgudG9Mb2NhbGVTdHJpbmcoKTtcbiAgICAgIHRoaXMuZWxDbGVhclBsbS50ZXh0Q29udGVudCA9IHNuYXAucGF4UGVyTGFuZU1pbi50b0ZpeGVkKDEpO1xuICAgICAgdGhpcy5lbENsZWFyUmF0aW5nLnRleHRDb250ZW50ID0gYCR7c25hcC5yYXRpbmd9JWA7XG4gICAgICB0aGlzLmJ0bk5leHRTZWN0b3IudGV4dENvbnRlbnQgPSBpc0ZpbmFsID8gJ1JFUExBWSBGUk9NIFNFQ1RPUiAxJyA6ICdVTkxPQ0sgTkVYVCBTRUNUT1InO1xuICAgIH0gZWxzZSBpZiAoc25hcC5zY3JlZW4gPT09ICdnYW1lb3ZlcicpIHtcbiAgICAgIHRoaXMuZWxHb1BwaC50ZXh0Q29udGVudCA9IHNuYXAucGVha1BwaC50b0xvY2FsZVN0cmluZygpO1xuICAgICAgdGhpcy5lbEdvQm90dGxlbmVjay50ZXh0Q29udGVudCA9IHNuYXAuYm90dGxlbmVja0p1bmN0aW9uSWQgPz8gJ0FMTCc7XG4gICAgfVxuXG4gICAgdGhpcy51cGRhdGVEb2NrU3RhdGVzKCk7XG4gICAgdGhpcy5yZW5kZXJJbnNwZWN0b3IoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVySW5zcGVjdG9yKCk6IHZvaWQge1xuICAgIGNvbnN0IGogPSB0aGlzLnNpbS5nZXRKdW5jdGlvbih0aGlzLnNpbS5zZWxlY3RlZEp1bmN0aW9uSWQpO1xuICAgIGlmICghaikgcmV0dXJuO1xuXG4gICAgdGhpcy5lbEluc3BUaXRsZS50ZXh0Q29udGVudCA9IGoubGFiZWw7XG4gICAgaWYgKGouZ3JpZGxvY2tlZCkge1xuICAgICAgdGhpcy5lbEluc3BTdGF0dXMudGV4dENvbnRlbnQgPSAnR1JJRExPQ0snO1xuICAgICAgdGhpcy5lbEluc3BTdGF0dXMuY2xhc3NOYW1lID0gJ3N0YXR1cy1iYWRnZSBkYW5nZXInO1xuICAgIH0gZWxzZSBpZiAoai5pc0JvdHRsZW5lY2spIHtcbiAgICAgIHRoaXMuZWxJbnNwU3RhdHVzLnRleHRDb250ZW50ID0gJ0JPVFRMRU5FQ0snO1xuICAgICAgdGhpcy5lbEluc3BTdGF0dXMuY2xhc3NOYW1lID0gJ3N0YXR1cy1iYWRnZSB3YXJuJztcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5lbEluc3BTdGF0dXMudGV4dENvbnRlbnQgPSAnRkxPV0lORyc7XG4gICAgICB0aGlzLmVsSW5zcFN0YXR1cy5jbGFzc05hbWUgPSAnc3RhdHVzLWJhZGdlJztcbiAgICB9XG5cbiAgICB0aGlzLmVsSW5zcFF1ZXVlLnRleHRDb250ZW50ID0gYCR7ai5xdWV1ZUNvdW50fSAvICR7dGhpcy5zaW0uc2VjdG9yLmdyaWRsb2NrVGhyZXNob2xkfWA7XG4gICAgdGhpcy5lbEluc3BQbG0udGV4dENvbnRlbnQgPSBqLnBheFBlckxhbmVNaW4udG9GaXhlZCgxKTtcbiAgICBjb25zdCByZW1CcnQgPSB0aGlzLnNpbS5zZWN0b3IubWF4QnVzTGFuZXMgLSB0aGlzLnNpbS5nZXRVc2VkQnVzTGFuZXMoKTtcbiAgICBjb25zdCByZW1SZGIgPSB0aGlzLnNpbS5zZWN0b3IubWF4Um91bmRhYm91dHMgLSB0aGlzLnNpbS5nZXRVc2VkUm91bmRhYm91dHMoKTtcbiAgICB0aGlzLmVsSW5zcEJ1ZGdldC50ZXh0Q29udGVudCA9IGAke3JlbUJydH0gQlJUIFx1MDBCNyAke3JlbVJkYn0gUkRCYDtcblxuICAgIGNvbnN0IGlzU2lnbmFsID0gai5tb2RlID09PSAnc2lnbmFsJztcbiAgICB0aGlzLmVsSW5zcE1vZGVMYWJlbC50ZXh0Q29udGVudCA9XG4gICAgICBqLm1vZGUgPT09ICdzaWduYWwnID8gJ1NpZ25hbGl6ZWQnIDogai5tb2RlID09PSAncm91bmRhYm91dF9zdGQnID8gJzEtTGFuZSBSREInIDogJzItTGFuZSBUdXJibyc7XG5cbiAgICBjb25zdCBjYW5BZGRSZGIgPSAhaXNTaWduYWwgfHwgcmVtUmRiID4gMDtcbiAgICB0aGlzLmJ0bk1vZGVTaWduYWwuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgai5tb2RlID09PSAnc2lnbmFsJyk7XG4gICAgdGhpcy5idG5Nb2RlUmRiMS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBqLm1vZGUgPT09ICdyb3VuZGFib3V0X3N0ZCcpO1xuICAgIHRoaXMuYnRuTW9kZVJkYjIuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgai5tb2RlID09PSAncm91bmRhYm91dF90dXJibycpO1xuICAgIHRoaXMuYnRuTW9kZVJkYjEuZGlzYWJsZWQgPSAhY2FuQWRkUmRiO1xuICAgIHRoaXMuYnRuTW9kZVJkYjIuZGlzYWJsZWQgPSAhY2FuQWRkUmRiO1xuXG4gICAgdGhpcy5lbFNpZ25hbENvbnRyb2xzLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFpc1NpZ25hbCk7XG4gICAgdGhpcy5lbFJvdW5kYWJvdXRJbmZvLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIGlzU2lnbmFsKTtcblxuICAgIGlmIChpc1NpZ25hbCkge1xuICAgICAgdGhpcy5zbGlkZXJPZmZzZXQubWF4ID0gU3RyaW5nKHRoaXMuc2ltLnNlY3Rvci5jeWNsZUR1cmF0aW9uIC0gMSk7XG4gICAgICB0aGlzLnNsaWRlck9mZnNldC52YWx1ZSA9IFN0cmluZyhqLm9mZnNldCk7XG4gICAgICB0aGlzLmVsVmFsT2Zmc2V0LnRleHRDb250ZW50ID0gYCR7ai5vZmZzZXR9cyAvICR7dGhpcy5zaW0uc2VjdG9yLmN5Y2xlRHVyYXRpb259c2A7XG5cbiAgICAgIGNvbnN0IGV3UGN0ID0gTWF0aC5yb3VuZChqLmV3U3BsaXQgKiAxMDApO1xuICAgICAgdGhpcy5zbGlkZXJTcGxpdC52YWx1ZSA9IFN0cmluZyhld1BjdCk7XG4gICAgICB0aGlzLmVsVmFsU3BsaXQudGV4dENvbnRlbnQgPSBgJHtld1BjdH0lIEUtVyAvICR7MTAwIC0gZXdQY3R9JSBOLVNgO1xuICAgICAgdGhpcy5lbEhpbnRXYXZlLnRleHRDb250ZW50ID0gai5pZGVhbFdhdmVOb3RlO1xuICAgIH1cbiAgfVxufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB0eXBlIHsgVHJhZmZpY1NpbXVsYXRpb24gfSBmcm9tICcuLi9zaW11bGF0aW9uJztcbmltcG9ydCB0eXBlIHsgQXVkaW9Db250cm9sbGVyIH0gZnJvbSAnLi4vYXVkaW8nO1xuaW1wb3J0IHR5cGUgeyBKdW5jdGlvblN0YXRlLCBWZWhpY2xlRW50aXR5IH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgY2xhc3MgVHJhbnNpdFNjZW5lIGV4dGVuZHMgUGhhc2VyLlNjZW5lIHtcbiAgcHJpdmF0ZSBzaW0hOiBUcmFmZmljU2ltdWxhdGlvbjtcbiAgcHJpdmF0ZSBhdWRpbyE6IEF1ZGlvQ29udHJvbGxlcjtcbiAgcHJpdmF0ZSBvblJlYWR5Q2FsbGJhY2s/OiAoKSA9PiB2b2lkO1xuXG4gIHByaXZhdGUgYmdUaWxlITogUGhhc2VyLkdhbWVPYmplY3RzLlRpbGVTcHJpdGU7XG4gIHByaXZhdGUgcm9hZEdyYXBoaWNzITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIGR5bmFtaWNHcmFwaGljcyE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcblxuICBwcml2YXRlIHZlaGljbGVTcHJpdGVzID0gbmV3IE1hcDxudW1iZXIsIFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZT4oKTtcbiAgcHJpdmF0ZSB3YXJuaW5nU3ByaXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U+KCk7XG4gIHByaXZhdGUganVuY3Rpb25MYWJlbHMgPSBuZXcgTWFwPHN0cmluZywgUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ+KCk7XG4gIHByaXZhdGUgcHVsc2VUZXh0cyA9IG5ldyBNYXA8bnVtYmVyLCBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dD4oKTtcbiAgcHJpdmF0ZSBoaXRab25lczogUGhhc2VyLkdhbWVPYmplY3RzLlpvbmVbXSA9IFtdO1xuXG4gIHByaXZhdGUgaG92ZXJlZEp1bmN0aW9uSWQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGhvdmVyZWRTZWdtZW50SWQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNlY3RvckxvYWRlZEhhbmRsZXI/OiAoKSA9PiB2b2lkO1xuICBwcml2YXRlIHJlc2l6ZUhhbmRsZXI/OiAoKSA9PiB2b2lkO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHN1cGVyKHsga2V5OiAnVHJhbnNpdFNjZW5lJyB9KTtcbiAgfVxuXG4gIHB1YmxpYyBiaW5kU3lzdGVtcyhzaW06IFRyYWZmaWNTaW11bGF0aW9uLCBhdWRpbzogQXVkaW9Db250cm9sbGVyLCBvblJlYWR5PzogKCkgPT4gdm9pZCk6IHZvaWQge1xuICAgIHRoaXMuc2ltID0gc2ltO1xuICAgIHRoaXMuYXVkaW8gPSBhdWRpbztcbiAgICB0aGlzLm9uUmVhZHlDYWxsYmFjayA9IG9uUmVhZHk7XG4gIH1cblxuICBwdWJsaWMgcHJlbG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2NpdHlfZ3JpZF9iZycsICdhc3NldHMvYmFja2dyb3VuZHMvY2l0eV9ncmlkX2JnLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnY2FyX3NlZGFuJywgJ2Fzc2V0cy9zcHJpdGVzL2Nhcl9zZWRhbi5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2Nhcl9jb21wYWN0JywgJ2Fzc2V0cy9zcHJpdGVzL2Nhcl9jb21wYWN0LnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnYnVzX3RyYW5zaXQnLCAnYXNzZXRzL3Nwcml0ZXMvYnVzX3RyYW5zaXQucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCd3YXJuaW5nX3RyaWFuZ2xlJywgJ2Fzc2V0cy9zcHJpdGVzL3dhcm5pbmdfdHJpYW5nbGUucG5nJyk7XG4gIH1cblxuICBwdWJsaWMgY3JlYXRlKCk6IHZvaWQge1xuICAgIHRoaXMuY2FtZXJhcy5tYWluLnNldEJhY2tncm91bmRDb2xvcignIzBhMTAxYicpO1xuXG4gICAgLy8gU3VidGxlIGRhcmsgYmx1ZXByaW50IGJhY2tkcm9wXG4gICAgdGhpcy5iZ1RpbGUgPSB0aGlzLmFkZFxuICAgICAgLnRpbGVTcHJpdGUoMCwgMCwgMjQwMCwgMTQwMCwgJ2NpdHlfZ3JpZF9iZycpXG4gICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KVxuICAgICAgLnNldEFscGhhKDAuMzIpXG4gICAgICAuc2V0RGVwdGgoMCk7XG5cbiAgICB0aGlzLnJvYWRHcmFwaGljcyA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoMik7XG4gICAgdGhpcy5keW5hbWljR3JhcGhpY3MgPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDYpO1xuXG4gICAgdGhpcy5yZWJ1aWxkU2VjdG9yT2JqZWN0cygpO1xuXG4gICAgdGhpcy5zZWN0b3JMb2FkZWRIYW5kbGVyID0gKCkgPT4ge1xuICAgICAgdGhpcy5yZWJ1aWxkU2VjdG9yT2JqZWN0cygpO1xuICAgICAgdGhpcy51cGRhdGVDYW1lcmFMYXlvdXQoKTtcbiAgICB9O1xuICAgIHRoaXMuc2ltLmV2ZW50cy5vbignc2VjdG9yTG9hZGVkJywgdGhpcy5zZWN0b3JMb2FkZWRIYW5kbGVyKTtcblxuICAgIHRoaXMucmVzaXplSGFuZGxlciA9ICgpID0+IHRoaXMudXBkYXRlQ2FtZXJhTGF5b3V0KCk7XG4gICAgdGhpcy5zY2FsZS5vbigncmVzaXplJywgdGhpcy5yZXNpemVIYW5kbGVyKTtcbiAgICB0aGlzLnVwZGF0ZUNhbWVyYUxheW91dCgpO1xuXG4gICAgdGhpcy5ldmVudHMub25jZSgnc2h1dGRvd24nLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5zZWN0b3JMb2FkZWRIYW5kbGVyKSB7XG4gICAgICAgIHRoaXMuc2ltLmV2ZW50cy5vZmYoJ3NlY3RvckxvYWRlZCcsIHRoaXMuc2VjdG9yTG9hZGVkSGFuZGxlcik7XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5yZXNpemVIYW5kbGVyKSB7XG4gICAgICAgIHRoaXMuc2NhbGUub2ZmKCdyZXNpemUnLCB0aGlzLnJlc2l6ZUhhbmRsZXIpO1xuICAgICAgfVxuICAgICAgdGhpcy5jbGVhckR5bmFtaWNFbnRpdGllcygpO1xuICAgIH0pO1xuXG4gICAgaWYgKHRoaXMub25SZWFkeUNhbGxiYWNrKSB7XG4gICAgICB0aGlzLm9uUmVhZHlDYWxsYmFjaygpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJEeW5hbWljRW50aXRpZXMoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBzIG9mIHRoaXMudmVoaWNsZVNwcml0ZXMudmFsdWVzKCkpIHMuZGVzdHJveSgpO1xuICAgIHRoaXMudmVoaWNsZVNwcml0ZXMuY2xlYXIoKTtcbiAgICBmb3IgKGNvbnN0IHcgb2YgdGhpcy53YXJuaW5nU3ByaXRlcy52YWx1ZXMoKSkgdy5kZXN0cm95KCk7XG4gICAgdGhpcy53YXJuaW5nU3ByaXRlcy5jbGVhcigpO1xuICAgIGZvciAoY29uc3QgdCBvZiB0aGlzLmp1bmN0aW9uTGFiZWxzLnZhbHVlcygpKSB0LmRlc3Ryb3koKTtcbiAgICB0aGlzLmp1bmN0aW9uTGFiZWxzLmNsZWFyKCk7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucHVsc2VUZXh0cy52YWx1ZXMoKSkgcC5kZXN0cm95KCk7XG4gICAgdGhpcy5wdWxzZVRleHRzLmNsZWFyKCk7XG4gICAgZm9yIChjb25zdCB6IG9mIHRoaXMuaGl0Wm9uZXMpIHouZGVzdHJveSgpO1xuICAgIHRoaXMuaGl0Wm9uZXMgPSBbXTtcbiAgfVxuXG4gIHByaXZhdGUgcmVidWlsZFNlY3Rvck9iamVjdHMoKTogdm9pZCB7XG4gICAgdGhpcy5jbGVhckR5bmFtaWNFbnRpdGllcygpO1xuXG4gICAgY29uc3QgdyA9IHRoaXMuc2ltLnNlY3Rvci53b3JsZFdpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLnNpbS5zZWN0b3Iud29ybGRIZWlnaHQ7XG4gICAgdGhpcy5iZ1RpbGUuc2V0UG9zaXRpb24odyAvIDIsIGggLyAyKTtcbiAgICB0aGlzLmJnVGlsZS5zZXRTaXplKHcgKyA5MDAsIGggKyA3MDApO1xuXG4gICAgLy8gSW50ZXJhY3RpdmUgY29ycmlkb3Igc2VnbWVudCBoaXQgem9uZXMgKHRhcCBzZWdtZW50IGJldHdlZW4ganVuY3Rpb25zIHRvIHRvZ2dsZSBCUlQgYnVzIGxhbmUpXG4gICAgZm9yIChjb25zdCBzZWcgb2YgdGhpcy5zaW0uc2VnbWVudHMpIHtcbiAgICAgIGNvbnN0IGN4ID0gKHNlZy54MSArIHNlZy54MikgLyAyO1xuICAgICAgY29uc3QgY3kgPSAoc2VnLnkxICsgc2VnLnkyKSAvIDI7XG4gICAgICBjb25zdCBsZW4gPSBNYXRoLm1heCg0MCwgTWF0aC5oeXBvdChzZWcueDIgLSBzZWcueDEsIHNlZy55MiAtIHNlZy55MSkgLSAxMDQpO1xuICAgICAgY29uc3Qgem9uZSA9IHRoaXMuYWRkXG4gICAgICAgIC56b25lKGN4LCBjeSwgc2VnLmF4aXMgPT09ICdIJyA/IGxlbiA6IDcyLCBzZWcuYXhpcyA9PT0gJ0gnID8gNzIgOiBsZW4pXG4gICAgICAgIC5zZXRJbnRlcmFjdGl2ZSh7IHVzZUhhbmRDdXJzb3I6IHRydWUgfSlcbiAgICAgICAgLnNldERlcHRoKDE0KTtcblxuICAgICAgem9uZS5vbigncG9pbnRlcm92ZXInLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuaG92ZXJlZFNlZ21lbnRJZCA9IHNlZy5pZDtcbiAgICAgIH0pO1xuICAgICAgem9uZS5vbigncG9pbnRlcm91dCcsICgpID0+IHtcbiAgICAgICAgaWYgKHRoaXMuaG92ZXJlZFNlZ21lbnRJZCA9PT0gc2VnLmlkKSB0aGlzLmhvdmVyZWRTZWdtZW50SWQgPSBudWxsO1xuICAgICAgfSk7XG4gICAgICB6b25lLm9uKCdwb2ludGVyZG93bicsICgpID0+IHtcbiAgICAgICAgaWYgKHRoaXMuc2ltLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgICAgY29uc3QgY2hhbmdlZCA9IHRoaXMuc2ltLnRvZ2dsZUJ1c0xhbmUoc2VnLmlkKTtcbiAgICAgICAgaWYgKGNoYW5nZWQpIHRoaXMuYXVkaW8ucGxheVVwZ3JhZGUoKTtcbiAgICAgICAgZWxzZSB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgfSk7XG4gICAgICB0aGlzLmhpdFpvbmVzLnB1c2goem9uZSk7XG4gICAgfVxuXG4gICAgLy8gSW50ZXJhY3RpdmUgaW50ZXJzZWN0aW9uIGhpdCB6b25lcywgbGFiZWxzLCBhbmQgZ3JpZGxvY2sgd2FybmluZyB0cmlhbmdsZXNcbiAgICBmb3IgKGNvbnN0IGogb2YgdGhpcy5zaW0uanVuY3Rpb25zKSB7XG4gICAgICBjb25zdCB6b25lID0gdGhpcy5hZGRcbiAgICAgICAgLnpvbmUoai54LCBqLnksIDk2LCA5NilcbiAgICAgICAgLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KVxuICAgICAgICAuc2V0RGVwdGgoMTYpO1xuXG4gICAgICB6b25lLm9uKCdwb2ludGVyb3ZlcicsICgpID0+IHtcbiAgICAgICAgdGhpcy5ob3ZlcmVkSnVuY3Rpb25JZCA9IGouaWQ7XG4gICAgICB9KTtcbiAgICAgIHpvbmUub24oJ3BvaW50ZXJvdXQnLCAoKSA9PiB7XG4gICAgICAgIGlmICh0aGlzLmhvdmVyZWRKdW5jdGlvbklkID09PSBqLmlkKSB0aGlzLmhvdmVyZWRKdW5jdGlvbklkID0gbnVsbDtcbiAgICAgIH0pO1xuICAgICAgem9uZS5vbigncG9pbnRlcmRvd24nLCAoKSA9PiB7XG4gICAgICAgIGlmICh0aGlzLnNpbS5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICAgIHRoaXMuc2ltLnNlbGVjdEp1bmN0aW9uKGouaWQpO1xuICAgICAgfSk7XG4gICAgICB0aGlzLmhpdFpvbmVzLnB1c2goem9uZSk7XG5cbiAgICAgIGNvbnN0IGxhYmVsID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoai54LCBqLnkgLSA1NCwgai5pZCwge1xuICAgICAgICAgIGZvbnRGYW1pbHk6ICdTcGFjZU1vbm8sIG1vbm9zcGFjZScsXG4gICAgICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgICAgICBjb2xvcjogJyNlMmU4ZjAnLFxuICAgICAgICAgIGJhY2tncm91bmRDb2xvcjogJ3JnYmEoMTAsIDE2LCAyNywgMC44NSknLFxuICAgICAgICAgIHBhZGRpbmc6IHsgeDogNiwgeTogMiB9XG4gICAgICAgIH0pXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpXG4gICAgICAgIC5zZXREZXB0aCgxNSk7XG4gICAgICB0aGlzLmp1bmN0aW9uTGFiZWxzLnNldChqLmlkLCBsYWJlbCk7XG5cbiAgICAgIGNvbnN0IHdhcm4gPSB0aGlzLmFkZFxuICAgICAgICAuaW1hZ2Uoai54LCBqLnkgLSA0LCAnd2FybmluZ190cmlhbmdsZScpXG4gICAgICAgIC5zZXREaXNwbGF5U2l6ZSg1NCwgNTQpXG4gICAgICAgIC5zZXREZXB0aCgxOClcbiAgICAgICAgLnNldFZpc2libGUoZmFsc2UpO1xuICAgICAgdGhpcy53YXJuaW5nU3ByaXRlcy5zZXQoai5pZCwgd2Fybik7XG4gICAgfVxuXG4gICAgdGhpcy5kcmF3U3RhdGljUm9hZHMoKTtcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGVDYW1lcmFMYXlvdXQoKTogdm9pZCB7XG4gICAgY29uc3QgY2FtID0gdGhpcy5jYW1lcmFzPy5tYWluO1xuICAgIGlmICghY2FtIHx8ICF0aGlzLnNpbSkgcmV0dXJuO1xuXG4gICAgY29uc3QgdncgPSB0aGlzLnNjYWxlLndpZHRoO1xuICAgIGNvbnN0IHZoID0gdGhpcy5zY2FsZS5oZWlnaHQ7XG4gICAgY29uc3Qgd29ybGRXID0gdGhpcy5zaW0uc2VjdG9yLndvcmxkV2lkdGg7XG4gICAgY29uc3Qgd29ybGRIID0gdGhpcy5zaW0uc2VjdG9yLndvcmxkSGVpZ2h0O1xuXG4gICAgLy8gUmVzZXJ2ZSBjbGVhbiB2aXN1YWwgYnJlYXRoaW5nIHJvb20gZm9yIHRvcCBIVUQgYW5kIGJvdHRvbSBpbnNwZWN0b3IvZG9ja1xuICAgIGNvbnN0IHRvcFBhZCA9IHZoIDwgNTAwID8gNjAgOiA3ODtcbiAgICBjb25zdCBib3R0b21QYWQgPSB2aCA8IDUwMCA/IDE1MCA6IDI1NTtcbiAgICBjb25zdCBzaWRlUGFkID0gdncgPCA5MDAgPyAyNCA6IDQ4O1xuXG4gICAgY29uc3QgYXZhaWxXID0gTWF0aC5tYXgoMjQwLCB2dyAtIHNpZGVQYWQgKiAyKTtcbiAgICBjb25zdCBhdmFpbEggPSBNYXRoLm1heCgxNjAsIHZoIC0gdG9wUGFkIC0gYm90dG9tUGFkKTtcbiAgICBjb25zdCB6b29tID0gTWF0aC5taW4oYXZhaWxXIC8gd29ybGRXLCBhdmFpbEggLyB3b3JsZEgsIDEuMTgpO1xuXG4gICAgY2FtLnNldFpvb20oem9vbSk7XG4gICAgLy8gUG9zaXRpb24gd29ybGQgY2VudGVyIHNxdWFyZWx5IGluc2lkZSB0aGUgb3BlbiBiYW5kIGJldHdlZW4gdG9wIEhVRCBhbmQgYm90dG9tIGluc3BlY3RvclxuICAgIGNvbnN0IHlPZmZzZXRXb3JsZCA9IChib3R0b21QYWQgLSB0b3BQYWQpIC8gKDIgKiB6b29tKTtcbiAgICBjYW0uY2VudGVyT24od29ybGRXIC8gMiwgd29ybGRIIC8gMiArIHlPZmZzZXRXb3JsZCk7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlKF90aW1lOiBudW1iZXIsIGRlbHRhOiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuc2ltKSByZXR1cm47XG4gICAgdGhpcy5zaW0uc3RlcChkZWx0YSAvIDEwMDApO1xuICAgIHRoaXMuZHJhd1N0YXRpY1JvYWRzKCk7XG4gICAgdGhpcy5kcmF3RHluYW1pY092ZXJsYXkoKTtcbiAgICB0aGlzLnN5bmNWZWhpY2xlU3ByaXRlcygpO1xuICAgIHRoaXMuc3luY1B1bHNlVGV4dHMoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1N0YXRpY1JvYWRzKCk6IHZvaWQge1xuICAgIGNvbnN0IGcgPSB0aGlzLnJvYWRHcmFwaGljcztcbiAgICBnLmNsZWFyKCk7XG5cbiAgICBjb25zdCB3ID0gdGhpcy5zaW0uc2VjdG9yLndvcmxkV2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuc2ltLnNlY3Rvci53b3JsZEhlaWdodDtcblxuICAgIC8vIERyYXcgdmVydGljYWwgY3Jvc3Mtc3RyZWV0c1xuICAgIGNvbnN0IGRyYXduWCA9IG5ldyBTZXQ8bnVtYmVyPigpO1xuICAgIGZvciAoY29uc3QgaiBvZiB0aGlzLnNpbS5qdW5jdGlvbnMpIHtcbiAgICAgIGlmIChkcmF3blguaGFzKGoueCkpIGNvbnRpbnVlO1xuICAgICAgZHJhd25YLmFkZChqLngpO1xuXG4gICAgICAvLyBBc3BoYWx0IHN1cmZhY2VcbiAgICAgIGcuZmlsbFN0eWxlKDB4MTYyMTMzLCAwLjk2KTtcbiAgICAgIGcuZmlsbFJlY3Qoai54IC0gMjgsIC04MCwgNTYsIGggKyAxNjApO1xuXG4gICAgICAvLyBDcmlzcCByb2FkIGJvcmRlcnNcbiAgICAgIGcubGluZVN0eWxlKDIsIDB4MzM0MTU1LCAwLjkpO1xuICAgICAgZy5saW5lQmV0d2VlbihqLnggLSAyOCwgLTgwLCBqLnggLSAyOCwgaCArIDgwKTtcbiAgICAgIGcubGluZUJldHdlZW4oai54ICsgMjgsIC04MCwgai54ICsgMjgsIGggKyA4MCk7XG5cbiAgICAgIC8vIERhc2hlZCBjZW50ZXIgZGl2aWRlclxuICAgICAgZy5saW5lU3R5bGUoMS41LCAweDY0NzQ4YiwgMC42NSk7XG4gICAgICBmb3IgKGxldCB5ID0gLTYwOyB5IDwgaCArIDYwOyB5ICs9IDIyKSB7XG4gICAgICAgIGcubGluZUJldHdlZW4oai54LCB5LCBqLngsIHkgKyAxMCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gRHJhdyBob3Jpem9udGFsIG1haW4gY29ycmlkb3JzXG4gICAgZm9yIChjb25zdCBjIG9mIHRoaXMuc2ltLnNlY3Rvci5jb3JyaWRvcnMpIHtcbiAgICAgIC8vIFdpZGUgY29ycmlkb3IgZm9vdHByaW50IChhY2NvbW1vZGF0ZXMgb3V0ZXIgQlJUIGxhbmVzIGNsZWFubHkpXG4gICAgICBnLmZpbGxTdHlsZSgweDE5MjUzOCwgMC45OCk7XG4gICAgICBnLmZpbGxSZWN0KC04MCwgYy5jb29yZCAtIDQwLCB3ICsgMTYwLCA4MCk7XG5cbiAgICAgIC8vIFJvYWQgb3V0ZXIgY3VyYnNcbiAgICAgIGcubGluZVN0eWxlKDIsIDB4MzhiZGY4LCAwLjM1KTtcbiAgICAgIGcubGluZUJldHdlZW4oLTgwLCBjLmNvb3JkIC0gNDAsIHcgKyA4MCwgYy5jb29yZCAtIDQwKTtcbiAgICAgIGcubGluZUJldHdlZW4oLTgwLCBjLmNvb3JkICsgNDAsIHcgKyA4MCwgYy5jb29yZCArIDQwKTtcblxuICAgICAgLy8gU3VidGxlIGlubmVyIGxhbmUgZGl2aWRlclxuICAgICAgZy5saW5lU3R5bGUoMSwgMHg0NzU1NjksIDAuNSk7XG4gICAgICBnLmxpbmVCZXR3ZWVuKC04MCwgYy5jb29yZCAtIDIzLCB3ICsgODAsIGMuY29vcmQgLSAyMyk7XG4gICAgICBnLmxpbmVCZXR3ZWVuKC04MCwgYy5jb29yZCArIDIzLCB3ICsgODAsIGMuY29vcmQgKyAyMyk7XG5cbiAgICAgIC8vIERvdWJsZSBhbWJlciBtZWRpYW4gbGluZVxuICAgICAgZy5saW5lU3R5bGUoMS41LCAweGY1OWUwYiwgMC41NSk7XG4gICAgICBnLmxpbmVCZXR3ZWVuKC04MCwgYy5jb29yZCAtIDEuNSwgdyArIDgwLCBjLmNvb3JkIC0gMS41KTtcbiAgICAgIGcubGluZUJldHdlZW4oLTgwLCBjLmNvb3JkICsgMS41LCB3ICsgODAsIGMuY29vcmQgKyAxLjUpO1xuICAgIH1cblxuICAgIC8vIERyYXcgRGVkaWNhdGVkIEJ1cyBMYW5lcyAoQlJUKSBvbiBhY3RpdmUgc2VnbWVudHNcbiAgICBjb25zdCBwdWxzZVNoaWZ0ID0gKHRoaXMuc2ltLnNpbVRpbWUgKiA0OCkgJSAyODtcbiAgICBmb3IgKGNvbnN0IHNlZyBvZiB0aGlzLnNpbS5zZWdtZW50cykge1xuICAgICAgY29uc3QgbWluWCA9IE1hdGgubWluKHNlZy54MSwgc2VnLngyKSArIDM4O1xuICAgICAgY29uc3QgbWF4WCA9IE1hdGgubWF4KHNlZy54MSwgc2VnLngyKSAtIDM4O1xuICAgICAgY29uc3QgaG92ZXJlZCA9IHRoaXMuaG92ZXJlZFNlZ21lbnRJZCA9PT0gc2VnLmlkO1xuXG4gICAgICBpZiAoc2VnLmJ1c0xhbmUpIHtcbiAgICAgICAgLy8gR2xvd2luZyBlbWVyYWxkIEJSVCBvdXRlciBsYW5lcyAoYm90aCBXZXN0Ym91bmQgdG9wIGFuZCBFYXN0Ym91bmQgYm90dG9tKVxuICAgICAgICBnLmZpbGxTdHlsZSgweDEwYjk4MSwgMC4yOCk7XG4gICAgICAgIGcuZmlsbFJlY3QobWluWCwgc2VnLnkxIC0gMzksIG1heFggLSBtaW5YLCAxNik7XG4gICAgICAgIGcuZmlsbFJlY3QobWluWCwgc2VnLnkxICsgMjMsIG1heFggLSBtaW5YLCAxNik7XG5cbiAgICAgICAgZy5saW5lU3R5bGUoMiwgMHgzNGQzOTksIDAuOSk7XG4gICAgICAgIGcubGluZUJldHdlZW4obWluWCwgc2VnLnkxIC0gMjMsIG1heFgsIHNlZy55MSAtIDIzKTtcbiAgICAgICAgZy5saW5lQmV0d2VlbihtaW5YLCBzZWcueTEgKyAyMywgbWF4WCwgc2VnLnkxICsgMjMpO1xuXG4gICAgICAgIC8vIEFuaW1hdGVkIHRyYW5zaXQgY2hldnJvbnMgYWxvbmcgQlJUIGxhbmVzXG4gICAgICAgIGcubGluZVN0eWxlKDIsIDB4NmVlN2I3LCAwLjgpO1xuICAgICAgICBmb3IgKGxldCB4ID0gbWluWCArIHB1bHNlU2hpZnQ7IHggPCBtYXhYIC0gMTA7IHggKz0gMjgpIHtcbiAgICAgICAgICAvLyBFYXN0Ym91bmQgY2hldnJvbiAoYm90dG9tIGxhbmUpXG4gICAgICAgICAgZy5saW5lQmV0d2Vlbih4IC0gNCwgc2VnLnkxICsgMjcsIHggKyAyLCBzZWcueTEgKyAzMSk7XG4gICAgICAgICAgZy5saW5lQmV0d2Vlbih4IC0gNCwgc2VnLnkxICsgMzUsIHggKyAyLCBzZWcueTEgKyAzMSk7XG4gICAgICAgIH1cbiAgICAgICAgZm9yIChsZXQgeCA9IG1heFggLSBwdWxzZVNoaWZ0OyB4ID4gbWluWCArIDEwOyB4IC09IDI4KSB7XG4gICAgICAgICAgLy8gV2VzdGJvdW5kIGNoZXZyb24gKHRvcCBsYW5lKVxuICAgICAgICAgIGcubGluZUJldHdlZW4oeCArIDQsIHNlZy55MSAtIDM1LCB4IC0gMiwgc2VnLnkxIC0gMzEpO1xuICAgICAgICAgIGcubGluZUJldHdlZW4oeCArIDQsIHNlZy55MSAtIDI3LCB4IC0gMiwgc2VnLnkxIC0gMzEpO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGhvdmVyZWQpIHtcbiAgICAgICAgZy5maWxsU3R5bGUoMHgzOGJkZjgsIDAuMTQpO1xuICAgICAgICBnLmZpbGxSZWN0KG1pblgsIHNlZy55MSAtIDM5LCBtYXhYIC0gbWluWCwgMTYpO1xuICAgICAgICBnLmZpbGxSZWN0KG1pblgsIHNlZy55MSArIDIzLCBtYXhYIC0gbWluWCwgMTYpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0R5bmFtaWNPdmVybGF5KCk6IHZvaWQge1xuICAgIGNvbnN0IGcgPSB0aGlzLmR5bmFtaWNHcmFwaGljcztcbiAgICBnLmNsZWFyKCk7XG5cbiAgICBjb25zdCB0ID0gdGhpcy5zaW0uc2ltVGltZTtcblxuICAgIC8vIDEuIEFuaW1hdGVkIEdyZWVuLVdhdmUgUHVsc2VzIGFsb25nIGNvcnJpZG9ycyB3aGVyZSB1cHN0cmVhbSBqdW5jdGlvbiBpcyBFV19HUkVFTlxuICAgIGZvciAoY29uc3Qgc2VnIG9mIHRoaXMuc2ltLnNlZ21lbnRzKSB7XG4gICAgICBjb25zdCBmcm9tSiA9IHRoaXMuc2ltLmdldEp1bmN0aW9uKHNlZy5mcm9tSWQpO1xuICAgICAgY29uc3QgdG9KID0gdGhpcy5zaW0uZ2V0SnVuY3Rpb24oc2VnLnRvSWQpO1xuICAgICAgaWYgKCFmcm9tSiB8fCAhdG9KKSBjb250aW51ZTtcblxuICAgICAgY29uc3Qgd2F2ZUFjdGl2ZSA9XG4gICAgICAgIChmcm9tSi5tb2RlICE9PSAnc2lnbmFsJyB8fCBmcm9tSi5waGFzZSA9PT0gJ0VXX0dSRUVOJykgJiZcbiAgICAgICAgKHRvSi5tb2RlICE9PSAnc2lnbmFsJyB8fCB0b0oucGhhc2UgPT09ICdFV19HUkVFTicpICYmXG4gICAgICAgICFmcm9tSi5ncmlkbG9ja2VkICYmXG4gICAgICAgICF0b0ouZ3JpZGxvY2tlZDtcblxuICAgICAgaWYgKHdhdmVBY3RpdmUpIHtcbiAgICAgICAgY29uc3Qgd2F2ZUZyYWMgPSAodCAqIDAuNzUpICUgMTtcbiAgICAgICAgY29uc3QgcHggPSBQaGFzZXIuTWF0aC5MaW5lYXIoc2VnLngxICsgNDIsIHNlZy54MiAtIDQyLCB3YXZlRnJhYyk7XG4gICAgICAgIGcubGluZVN0eWxlKDMsIDB4MTBiOTgxLCAwLjU1KTtcbiAgICAgICAgZy5saW5lQmV0d2VlbihweCAtIDE2LCBzZWcueTEsIHB4ICsgMTYsIHNlZy55MSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gMi4gUmVuZGVyIGVhY2ggSW50ZXJzZWN0aW9uIChTaWduYWxpemVkIG9yIFJvdW5kYWJvdXQpXG4gICAgZm9yIChjb25zdCBqIG9mIHRoaXMuc2ltLmp1bmN0aW9ucykge1xuICAgICAgdGhpcy5kcmF3SnVuY3Rpb24oZywgaiwgdCk7XG4gICAgfVxuXG4gICAgLy8gMy4gU3VidGxlIGVtZXJhbGQgdHJhbnNpdCBoYWxvIGFyb3VuZCBhY3RpdmUgYnVzZXNcbiAgICBmb3IgKGNvbnN0IHYgb2YgdGhpcy5zaW0udmVoaWNsZXMpIHtcbiAgICAgIGlmICh2LmtpbmQgPT09ICdidXMnKSB7XG4gICAgICAgIGNvbnN0IHB1bHNlUiA9IDE5ICsgTWF0aC5zaW4odCAqIDcgKyB2LmlkKSAqIDIuNTtcbiAgICAgICAgZy5saW5lU3R5bGUoMiwgdi5pbkJ1c0xhbmUgPyAweDM0ZDM5OSA6IDB4MTBiOTgxLCB2LmluQnVzTGFuZSA/IDAuNjUgOiAwLjMyKTtcbiAgICAgICAgZy5zdHJva2VDaXJjbGUodi54LCB2LnksIHB1bHNlUik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3SnVuY3Rpb24oZzogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzLCBqOiBKdW5jdGlvblN0YXRlLCB0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBzZWxlY3RlZCA9IHRoaXMuc2ltLnNlbGVjdGVkSnVuY3Rpb25JZCA9PT0gai5pZDtcbiAgICBjb25zdCBob3ZlcmVkID0gdGhpcy5ob3ZlcmVkSnVuY3Rpb25JZCA9PT0gai5pZDtcblxuICAgIC8vIEludGVyc2VjdGlvbiBib3ggcGFkXG4gICAgZy5maWxsU3R5bGUoMHgxZTI5M2IsIDAuOTgpO1xuICAgIGcuZmlsbFJlY3Qoai54IC0gMzgsIGoueSAtIDM4LCA3NiwgNzYpO1xuXG4gICAgLy8gU2VsZWN0aW9uIG9yIEJvdHRsZW5lY2sgaGFsb1xuICAgIGlmIChqLmdyaWRsb2NrZWQpIHtcbiAgICAgIGNvbnN0IGZsYXNoID0gMC40NSArIDAuNSAqIE1hdGguYWJzKE1hdGguc2luKHQgKiA4KSk7XG4gICAgICBnLmxpbmVTdHlsZSg0LCAweGVmNDQ0NCwgZmxhc2gpO1xuICAgICAgZy5zdHJva2VDaXJjbGUoai54LCBqLnksIDUwKTtcbiAgICAgIGcuZmlsbFN0eWxlKDB4ZWY0NDQ0LCAwLjE4ICogZmxhc2gpO1xuICAgICAgZy5maWxsQ2lyY2xlKGoueCwgai55LCA0OCk7XG4gICAgfSBlbHNlIGlmIChqLmlzQm90dGxlbmVjaykge1xuICAgICAgY29uc3QgcHVsc2UgPSAwLjU1ICsgMC4zNSAqIE1hdGguc2luKHQgKiA1KTtcbiAgICAgIGcubGluZVN0eWxlKDMsIDB4ZjU5ZTBiLCBwdWxzZSk7XG4gICAgICBnLnN0cm9rZUNpcmNsZShqLngsIGoueSwgNDgpO1xuICAgIH1cblxuICAgIGlmIChzZWxlY3RlZCkge1xuICAgICAgZy5saW5lU3R5bGUoMywgMHgzOGJkZjgsIDAuOTUpO1xuICAgICAgZy5zdHJva2VDaXJjbGUoai54LCBqLnksIDQ0KTtcbiAgICB9IGVsc2UgaWYgKGhvdmVyZWQpIHtcbiAgICAgIGcubGluZVN0eWxlKDIsIDB4MzhiZGY4LCAwLjU1KTtcbiAgICAgIGcuc3Ryb2tlQ2lyY2xlKGoueCwgai55LCA0NCk7XG4gICAgfVxuXG4gICAgaWYgKGoubW9kZSA9PT0gJ3NpZ25hbCcpIHtcbiAgICAgIC8vIFNpZ25hbGl6ZWQgc3RvcC1iYXJzIChjb2xvci1jb2RlZCBFLVcgYW5kIE4tUyBwaGFzZXMpXG4gICAgICBjb25zdCBld0NvbG9yID1cbiAgICAgICAgai5waGFzZSA9PT0gJ0VXX0dSRUVOJyA/IDB4MTBiOTgxIDogai5waGFzZSA9PT0gJ0VXX1lFTExPVycgPyAweGY1OWUwYiA6IDB4ZWY0NDQ0O1xuICAgICAgY29uc3QgbnNDb2xvciA9XG4gICAgICAgIGoucGhhc2UgPT09ICdOU19HUkVFTicgPyAweDEwYjk4MSA6IGoucGhhc2UgPT09ICdOU19ZRUxMT1cnID8gMHhmNTllMGIgOiAweGVmNDQ0NDtcblxuICAgICAgLy8gRS1XIHN0b3AgYmFycyAobGVmdCAmIHJpZ2h0IGFwcHJvYWNoZXMpXG4gICAgICBnLmxpbmVTdHlsZSg0LCBld0NvbG9yLCAwLjk1KTtcbiAgICAgIGcubGluZUJldHdlZW4oai54IC0gNDEsIGoueSArIDQsIGoueCAtIDQxLCBqLnkgKyAzNik7XG4gICAgICBnLmxpbmVCZXR3ZWVuKGoueCArIDQxLCBqLnkgLSAzNiwgai54ICsgNDEsIGoueSAtIDQpO1xuXG4gICAgICAvLyBOLVMgc3RvcCBiYXJzICh0b3AgJiBib3R0b20gYXBwcm9hY2hlcylcbiAgICAgIGcubGluZVN0eWxlKDQsIG5zQ29sb3IsIDAuOTUpO1xuICAgICAgZy5saW5lQmV0d2VlbihqLnggLSAyNCwgai55IC0gNDEsIGoueCAtIDQsIGoueSAtIDQxKTtcbiAgICAgIGcubGluZUJldHdlZW4oai54ICsgNCwgai55ICsgNDEsIGoueCArIDI0LCBqLnkgKyA0MSk7XG5cbiAgICAgIC8vIENlbnRyYWwgc2NoZW1hdGljIHNpZ25hbCBwaGFzZSBkaWFsXG4gICAgICBnLmZpbGxTdHlsZSgweDBmMTcyYSwgMC45NSk7XG4gICAgICBnLmZpbGxDaXJjbGUoai54LCBqLnksIDE3KTtcbiAgICAgIGcubGluZVN0eWxlKDIsIDB4MzM0MTU1LCAwLjkpO1xuICAgICAgZy5zdHJva2VDaXJjbGUoai54LCBqLnksIDE3KTtcblxuICAgICAgY29uc3QgYWN0aXZlQ29sb3IgPSBqLnBoYXNlID09PSAnRVdfR1JFRU4nIHx8IGoucGhhc2UgPT09ICdOU19HUkVFTicgPyAweDEwYjk4MSA6IDB4ZjU5ZTBiO1xuICAgICAgY29uc3Qgc3RhcnRBbmdsZSA9IC1NYXRoLlBJIC8gMjtcbiAgICAgIGNvbnN0IGVuZEFuZ2xlID0gc3RhcnRBbmdsZSArICgxIC0gai5waGFzZVByb2dyZXNzKSAqIE1hdGguUEkgKiAyO1xuICAgICAgZy5saW5lU3R5bGUoMy41LCBhY3RpdmVDb2xvciwgMC45NSk7XG4gICAgICBnLmJlZ2luUGF0aCgpO1xuICAgICAgZy5hcmMoai54LCBqLnksIDEzLCBzdGFydEFuZ2xlLCBlbmRBbmdsZSwgZmFsc2UpO1xuICAgICAgZy5zdHJva2VQYXRoKCk7XG5cbiAgICAgIC8vIERpcmVjdGlvbmFsIGdyZWVuIGFycm93IGluZGljYXRvciBpbnNpZGUgZGlhbFxuICAgICAgZy5saW5lU3R5bGUoMi41LCBqLnBoYXNlLnN0YXJ0c1dpdGgoJ0VXJykgPyBld0NvbG9yIDogbnNDb2xvciwgMSk7XG4gICAgICBpZiAoai5waGFzZS5zdGFydHNXaXRoKCdFVycpKSB7XG4gICAgICAgIGcubGluZUJldHdlZW4oai54IC0gNiwgai55LCBqLnggKyA2LCBqLnkpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZy5saW5lQmV0d2VlbihqLngsIGoueSAtIDYsIGoueCwgai55ICsgNik7XG4gICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIFJvdW5kYWJvdXQgZ2VvbWV0cnkgKFN0YW5kYXJkIDEtTGFuZSB2cyBUdXJibyAyLUxhbmUpXG4gICAgICBjb25zdCBpc1R1cmJvID0gai5tb2RlID09PSAncm91bmRhYm91dF90dXJibyc7XG4gICAgICBjb25zdCBvdXRlclIgPSBpc1R1cmJvID8gMzkgOiAzNDtcbiAgICAgIGNvbnN0IGlubmVyUiA9IGlzVHVyYm8gPyAxNiA6IDE0O1xuXG4gICAgICBnLmZpbGxTdHlsZSgweDE2MjEzMywgMSk7XG4gICAgICBnLmZpbGxDaXJjbGUoai54LCBqLnksIG91dGVyUik7XG4gICAgICBnLmxpbmVTdHlsZSgyLjUsIGlzVHVyYm8gPyAweDM4YmRmOCA6IDB4MTBiOTgxLCAwLjg1KTtcbiAgICAgIGcuc3Ryb2tlQ2lyY2xlKGoueCwgai55LCBvdXRlclIpO1xuXG4gICAgICBpZiAoaXNUdXJibykge1xuICAgICAgICBnLmxpbmVTdHlsZSgxLjUsIDB4OTRhM2I4LCAwLjU1KTtcbiAgICAgICAgZy5zdHJva2VDaXJjbGUoai54LCBqLnksIChvdXRlclIgKyBpbm5lclIpIC8gMik7XG4gICAgICB9XG5cbiAgICAgIC8vIENlbnRyYWwgcGxhemEgaXNsYW5kXG4gICAgICBnLmZpbGxTdHlsZShpc1R1cmJvID8gMHgwZWE1ZTkgOiAweDEwYjk4MSwgMC4yNSk7XG4gICAgICBnLmZpbGxDaXJjbGUoai54LCBqLnksIGlubmVyUik7XG4gICAgICBnLmxpbmVTdHlsZSgyLCBpc1R1cmJvID8gMHgzOGJkZjggOiAweDM0ZDM5OSwgMC45NSk7XG4gICAgICBnLnN0cm9rZUNpcmNsZShqLngsIGoueSwgaW5uZXJSKTtcblxuICAgICAgLy8gUm90YXRpbmcgZmxvdyBhcmMgYXJvdW5kIHJvdW5kYWJvdXRcbiAgICAgIGNvbnN0IHNwaW4gPSAodCAqIChpc1R1cmJvID8gMi40IDogMS41KSkgJSAoTWF0aC5QSSAqIDIpO1xuICAgICAgZy5saW5lU3R5bGUoMi41LCBpc1R1cmJvID8gMHg3ZGQzZmMgOiAweDZlZTdiNywgMC44NSk7XG4gICAgICBnLmJlZ2luUGF0aCgpO1xuICAgICAgZy5hcmMoai54LCBqLnksIGlubmVyUiArIDYsIHNwaW4sIHNwaW4gKyBNYXRoLlBJICogMC43NSwgZmFsc2UpO1xuICAgICAgZy5zdHJva2VQYXRoKCk7XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIGxhYmVsIHRleHQgJiB3YXJuaW5nIHRyaWFuZ2xlIHNwcml0ZVxuICAgIGNvbnN0IGxhYmVsID0gdGhpcy5qdW5jdGlvbkxhYmVscy5nZXQoai5pZCk7XG4gICAgaWYgKGxhYmVsKSB7XG4gICAgICBjb25zdCBtb2RlVGFnID1cbiAgICAgICAgai5tb2RlID09PSAnc2lnbmFsJ1xuICAgICAgICAgID8gYCske2oub2Zmc2V0fXNgXG4gICAgICAgICAgOiBqLm1vZGUgPT09ICdyb3VuZGFib3V0X3R1cmJvJ1xuICAgICAgICAgICAgPyAnVFVSQk8nXG4gICAgICAgICAgICA6ICdSREInO1xuICAgICAgY29uc3Qgc3RhdHVzVGFnID0gai5ncmlkbG9ja2VkID8gJyBbTE9DS10nIDogai5pc0JvdHRsZW5lY2sgPyAnIFshXScgOiAnJztcbiAgICAgIGxhYmVsLnNldFRleHQoYCR7ai5pZH0gJHttb2RlVGFnfSR7c3RhdHVzVGFnfWApO1xuICAgICAgbGFiZWwuc2V0Q29sb3Ioai5ncmlkbG9ja2VkID8gJyNmY2E1YTUnIDogai5pc0JvdHRsZW5lY2sgPyAnI2ZjZDM0ZCcgOiBzZWxlY3RlZCA/ICcjMzhiZGY4JyA6ICcjZTJlOGYwJyk7XG4gICAgfVxuXG4gICAgY29uc3Qgd2FybiA9IHRoaXMud2FybmluZ1Nwcml0ZXMuZ2V0KGouaWQpO1xuICAgIGlmICh3YXJuKSB7XG4gICAgICB3YXJuLnNldFZpc2libGUoai5ncmlkbG9ja2VkKTtcbiAgICAgIGlmIChqLmdyaWRsb2NrZWQpIHtcbiAgICAgICAgY29uc3QgYmxpbmsgPSAwLjY1ICsgMC4zNSAqIE1hdGguc2luKHQgKiAxMSk7XG4gICAgICAgIGNvbnN0IGJvYiA9IE1hdGguc2luKHQgKiA3KSAqIDM7XG4gICAgICAgIHdhcm4uc2V0QWxwaGEoYmxpbmspO1xuICAgICAgICB3YXJuLnNldFBvc2l0aW9uKGoueCwgai55IC0gNCArIGJvYik7XG4gICAgICAgIGNvbnN0IHMgPSAwLjIxICsgMC4wMjUgKiBNYXRoLnNpbih0ICogMTEpO1xuICAgICAgICB3YXJuLnNldFNjYWxlKHMpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3luY1ZlaGljbGVTcHJpdGVzKCk6IHZvaWQge1xuICAgIGNvbnN0IGFjdGl2ZUlkcyA9IG5ldyBTZXQ8bnVtYmVyPigpO1xuXG4gICAgZm9yIChjb25zdCB2IG9mIHRoaXMuc2ltLnZlaGljbGVzKSB7XG4gICAgICBhY3RpdmVJZHMuYWRkKHYuaWQpO1xuICAgICAgbGV0IHNwcml0ZSA9IHRoaXMudmVoaWNsZVNwcml0ZXMuZ2V0KHYuaWQpO1xuICAgICAgaWYgKCFzcHJpdGUpIHtcbiAgICAgICAgY29uc3Qga2V5ID0gdi5raW5kID09PSAnYnVzJyA/ICdidXNfdHJhbnNpdCcgOiB2LmtpbmQgPT09ICdzZWRhbicgPyAnY2FyX3NlZGFuJyA6ICdjYXJfY29tcGFjdCc7XG4gICAgICAgIHNwcml0ZSA9IHRoaXMuYWRkLmltYWdlKHYueCwgdi55LCBrZXkpLnNldERlcHRoKHYua2luZCA9PT0gJ2J1cycgPyAxMCA6IDgpO1xuICAgICAgICAvLyBVbmlmb3JtIHNjYWxlIGJhc2VkIG9uIDUxMngyNTYgc291cmNlIHNwcml0ZXMgKGNyaXNwIHdpdGggTElORUFSX01JUE1BUF9MSU5FQVIpXG4gICAgICAgIGNvbnN0IHNjYWxlID0gdi5raW5kID09PSAnYnVzJyA/IDAuMDg4IDogdi5raW5kID09PSAnc2VkYW4nID8gMC4wNTggOiAwLjA1MztcbiAgICAgICAgc3ByaXRlLnNldFNjYWxlKHNjYWxlKTtcbiAgICAgICAgdGhpcy52ZWhpY2xlU3ByaXRlcy5zZXQodi5pZCwgc3ByaXRlKTtcbiAgICAgIH1cblxuICAgICAgc3ByaXRlLnNldFBvc2l0aW9uKHYueCwgdi55KTtcbiAgICAgIHNwcml0ZS5zZXRSb3RhdGlvbih0aGlzLmRpclRvQW5nbGUodi5kaXIpKTtcbiAgICB9XG5cbiAgICBmb3IgKGNvbnN0IFtpZCwgc3ByaXRlXSBvZiB0aGlzLnZlaGljbGVTcHJpdGVzLmVudHJpZXMoKSkge1xuICAgICAgaWYgKCFhY3RpdmVJZHMuaGFzKGlkKSkge1xuICAgICAgICBzcHJpdGUuZGVzdHJveSgpO1xuICAgICAgICB0aGlzLnZlaGljbGVTcHJpdGVzLmRlbGV0ZShpZCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzeW5jUHVsc2VUZXh0cygpOiB2b2lkIHtcbiAgICBjb25zdCBhY3RpdmVJZHMgPSBuZXcgU2V0PG51bWJlcj4oKTtcbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy5zaW0ucHVsc2VzKSB7XG4gICAgICBhY3RpdmVJZHMuYWRkKHAuaWQpO1xuICAgICAgbGV0IHR4dCA9IHRoaXMucHVsc2VUZXh0cy5nZXQocC5pZCk7XG4gICAgICBpZiAoIXR4dCkge1xuICAgICAgICB0eHQgPSB0aGlzLmFkZFxuICAgICAgICAgIC50ZXh0KHAueCwgcC55LCBwLnRleHQsIHtcbiAgICAgICAgICAgIGZvbnRGYW1pbHk6ICdTcGFjZU1vbm8sIG1vbm9zcGFjZScsXG4gICAgICAgICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgICAgICAgY29sb3I6ICcjNmVlN2I3JyxcbiAgICAgICAgICAgIHN0cm9rZTogJyMwNjEwMWEnLFxuICAgICAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiAzXG4gICAgICAgICAgfSlcbiAgICAgICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KVxuICAgICAgICAgIC5zZXREZXB0aCgxNyk7XG4gICAgICAgIHRoaXMucHVsc2VUZXh0cy5zZXQocC5pZCwgdHh0KTtcbiAgICAgIH1cbiAgICAgIHR4dC5zZXRQb3NpdGlvbihwLngsIHAueSk7XG4gICAgICB0eHQuc2V0QWxwaGEoTWF0aC5tYXgoMCwgMSAtIHAuYWdlIC8gcC5kdXJhdGlvbikpO1xuICAgIH1cblxuICAgIGZvciAoY29uc3QgW2lkLCB0eHRdIG9mIHRoaXMucHVsc2VUZXh0cy5lbnRyaWVzKCkpIHtcbiAgICAgIGlmICghYWN0aXZlSWRzLmhhcyhpZCkpIHtcbiAgICAgICAgdHh0LmRlc3Ryb3koKTtcbiAgICAgICAgdGhpcy5wdWxzZVRleHRzLmRlbGV0ZShpZCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkaXJUb0FuZ2xlKGRpcjogVmVoaWNsZUVudGl0eVsnZGlyJ10pOiBudW1iZXIge1xuICAgIHN3aXRjaCAoZGlyKSB7XG4gICAgICBjYXNlICdFJzpcbiAgICAgICAgcmV0dXJuIDA7XG4gICAgICBjYXNlICdTJzpcbiAgICAgICAgcmV0dXJuIE1hdGguUEkgLyAyO1xuICAgICAgY2FzZSAnVyc6XG4gICAgICAgIHJldHVybiBNYXRoLlBJO1xuICAgICAgY2FzZSAnTic6XG4gICAgICAgIHJldHVybiAtTWF0aC5QSSAvIDI7XG4gICAgfVxuICB9XG59XG4iXSwKICAibWFwcGlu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QUc7QUFBQSxVQUNILEdBQUc7QUFBQSxVQUNILGVBQWU7QUFBQSxVQUNmLGdCQUFnQjtBQUFBLFVBQ2hCLGFBQWE7QUFBQSxVQUNiLFVBQVU7QUFBQSxVQUNWLFlBQVk7QUFBQSxVQUNaLGVBQWU7QUFBQSxRQUNqQjtBQUFBLFFBQ0E7QUFBQSxVQUNFLElBQUk7QUFBQSxVQUNKLE9BQU87QUFBQSxVQUNQLEdBQUc7QUFBQSxVQUNILEdBQUc7QUFBQSxVQUNILGVBQWU7QUFBQSxVQUNmLGdCQUFnQjtBQUFBLFVBQ2hCLGFBQWE7QUFBQSxVQUNiLFVBQVU7QUFBQSxVQUNWLFlBQVk7QUFBQSxVQUNaLGVBQWU7QUFBQSxRQUNqQjtBQUFBLFFBQ0E7QUFBQSxVQUNFLElBQUk7QUFBQSxVQUNKLE9BQU87QUFBQSxVQUNQLEdBQUc7QUFBQSxVQUNILEdBQUc7QUFBQSxVQUNILGVBQWU7QUFBQSxVQUNmLGdCQUFnQjtBQUFBLFVBQ2hCLGFBQWE7QUFBQSxVQUNiLFVBQVU7QUFBQSxVQUNWLFlBQVk7QUFBQSxVQUNaLGVBQWU7QUFBQSxRQUNqQjtBQUFBLFFBQ0E7QUFBQSxVQUNFLElBQUk7QUFBQSxVQUNKLE9BQU87QUFBQSxVQUNQLEdBQUc7QUFBQSxVQUNILEdBQUc7QUFBQSxVQUNILGVBQWU7QUFBQSxVQUNmLGdCQUFnQjtBQUFBLFVBQ2hCLGFBQWE7QUFBQSxVQUNiLFVBQVU7QUFBQSxVQUNWLFlBQVk7QUFBQSxVQUNaLGVBQWU7QUFBQSxRQUNqQjtBQUFBLFFBQ0E7QUFBQSxVQUNFLElBQUk7QUFBQSxVQUNKLE9BQU87QUFBQSxVQUNQLEdBQUc7QUFBQSxVQUNILEdBQUc7QUFBQSxVQUNILGVBQWU7QUFBQSxVQUNmLGdCQUFnQjtBQUFBLFVBQ2hCLGFBQWE7QUFBQSxVQUNiLFVBQVU7QUFBQSxVQUNWLFlBQVk7QUFBQSxVQUNaLGVBQWU7QUFBQSxRQUNqQjtBQUFBLFFBQ0E7QUFBQSxVQUNFLElBQUk7QUFBQSxVQUNKLE9BQU87QUFBQSxVQUNQLEdBQUc7QUFBQSxVQUNILEdBQUc7QUFBQSxVQUNILGVBQWU7QUFBQSxVQUNmLGdCQUFnQjtBQUFBLFVBQ2hCLGFBQWE7QUFBQSxVQUNiLFVBQVU7QUFBQSxVQUNWLFlBQVk7QUFBQSxVQUNaLGVBQWU7QUFBQSxRQUNqQjtBQUFBLE1BQ0Y7QUFBQSxNQUNBLFVBQVU7QUFBQSxRQUNSLEVBQUUsSUFBSSxNQUFNLE9BQU8saUJBQVksUUFBUSxNQUFNLE1BQU0sTUFBTSxNQUFNLEtBQUssZ0JBQWdCLE1BQU07QUFBQSxRQUMxRixFQUFFLElBQUksTUFBTSxPQUFPLGlCQUFZLFFBQVEsTUFBTSxNQUFNLE1BQU0sTUFBTSxLQUFLLGdCQUFnQixNQUFNO0FBQUEsUUFDMUYsRUFBRSxJQUFJLE1BQU0sT0FBTyxpQkFBWSxRQUFRLE1BQU0sTUFBTSxNQUFNLE1BQU0sS0FBSyxnQkFBZ0IsTUFBTTtBQUFBLFFBQzFGLEVBQUUsSUFBSSxNQUFNLE9BQU8saUJBQVksUUFBUSxNQUFNLE1BQU0sTUFBTSxNQUFNLEtBQUssZ0JBQWdCLE1BQU07QUFBQSxNQUM1RjtBQUFBLE1BQ0EsV0FBVztBQUFBLFFBQ1Q7QUFBQSxVQUNFLElBQUk7QUFBQSxVQUNKLE1BQU07QUFBQSxVQUNOLE9BQU87QUFBQSxVQUNQLGFBQWEsQ0FBQyxNQUFNLE1BQU0sSUFBSTtBQUFBLFVBQzlCLGVBQWU7QUFBQSxVQUNmLGdCQUFnQjtBQUFBLFVBQ2hCLFVBQVU7QUFBQSxRQUNaO0FBQUEsUUFDQTtBQUFBLFVBQ0UsSUFBSTtBQUFBLFVBQ0osTUFBTTtBQUFBLFVBQ04sT0FBTztBQUFBLFVBQ1AsYUFBYSxDQUFDLE1BQU0sTUFBTSxJQUFJO0FBQUEsVUFDOUIsZUFBZTtBQUFBLFVBQ2YsZ0JBQWdCO0FBQUEsVUFDaEIsVUFBVTtBQUFBLFFBQ1o7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7OztBQ2xWQSxNQUFNLGtCQUFrQjtBQUN4QixNQUFNLGtCQUFrQjtBQUN4QixNQUFNLGtCQUFrQjtBQUN4QixNQUFNLFlBQVk7QUFDbEIsTUFBTSxZQUFZO0FBQ2xCLE1BQU0sZ0JBQWdCO0FBQ3RCLE1BQU0sWUFBWTtBQUVsQixXQUFTLFdBQVcsTUFBNEI7QUFDOUMsUUFBSSxJQUFJLFNBQVM7QUFDakIsV0FBTyxNQUFNO0FBQ1gsV0FBSztBQUNMLFVBQUssSUFBSSxhQUFjO0FBQ3ZCLFVBQUksSUFBSSxLQUFLLEtBQUssSUFBSyxNQUFNLElBQUssSUFBSSxDQUFDO0FBQ3ZDLFVBQUssSUFBSSxLQUFLLEtBQUssSUFBSyxNQUFNLEdBQUksS0FBSyxDQUFDLElBQUs7QUFDN0MsZUFBUyxJQUFLLE1BQU0sUUFBUyxLQUFLO0FBQUEsSUFDcEM7QUFBQSxFQUNGO0FBRU8sTUFBTSxvQkFBTixNQUF3QjtBQUFBLElBQ2IsU0FBUyxJQUFJLHNCQUFhO0FBQUEsSUFFbkMsU0FBc0I7QUFBQSxJQUN0QixjQUFjO0FBQUEsSUFDZCxTQUF1QixRQUFRLENBQUM7QUFBQSxJQUVoQyxZQUE2QixDQUFDO0FBQUEsSUFDOUIsV0FBMkIsQ0FBQztBQUFBLElBQzVCLFdBQTRCLENBQUM7QUFBQSxJQUM3QixTQUF3QixDQUFDO0FBQUEsSUFFekIscUJBQXFCO0FBQUEsSUFDckIsVUFBVTtBQUFBLElBQ1YsU0FBUztBQUFBLElBQ1QsWUFBWTtBQUFBLElBRVosTUFBTTtBQUFBLElBQ04sVUFBVTtBQUFBLElBQ1YsZ0JBQWdCO0FBQUEsSUFDaEIsY0FBYztBQUFBLElBQ2QsU0FBUztBQUFBLElBQ1Qsb0JBQW9CO0FBQUEsSUFDcEIsZ0JBQWdCO0FBQUEsSUFDaEIsdUJBQXNDO0FBQUEsSUFFckMsTUFBb0IsV0FBVyxHQUFHO0FBQUEsSUFDbEMsZ0JBQWdCO0FBQUEsSUFDaEIsY0FBYztBQUFBLElBQ2Qsb0JBQW9CLG9CQUFJLElBQW9CO0FBQUEsSUFDNUMsY0FBa0MsQ0FBQztBQUFBLElBQ25DLGtCQUFzQyxDQUFDO0FBQUEsSUFDdkMsY0FBYyxvQkFBSSxJQUFvQjtBQUFBLElBQ3RDLGFBQWEsb0JBQUksSUFBeUI7QUFBQSxJQUMxQyxrQkFBa0Isb0JBQUksSUFBWTtBQUFBLElBQ2xDLGNBQWM7QUFBQSxJQUV0QixjQUFjO0FBQ1osV0FBSyxXQUFXLEdBQUcsT0FBTztBQUFBLElBQzVCO0FBQUEsSUFFTyxXQUFXLE9BQWUsYUFBMEIsV0FBaUI7QUFDMUUsWUFBTSxVQUFVLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSSxRQUFRLFNBQVMsR0FBRyxLQUFLLENBQUM7QUFDL0QsV0FBSyxjQUFjO0FBQ25CLFdBQUssU0FBUyxRQUFRLE9BQU87QUFDN0IsV0FBSyxTQUFTO0FBQ2QsV0FBSyxVQUFVO0FBQ2YsV0FBSyxTQUFTO0FBQ2QsV0FBSyxNQUFNLFdBQVcsT0FBTyxVQUFVLEVBQUU7QUFDekMsV0FBSyxnQkFBZ0I7QUFDckIsV0FBSyxjQUFjO0FBQ25CLFdBQUssa0JBQWtCLE1BQU07QUFDN0IsV0FBSyxjQUFjLENBQUM7QUFDcEIsV0FBSyxrQkFBa0IsQ0FBQztBQUN4QixXQUFLLFlBQVksTUFBTTtBQUN2QixXQUFLLFdBQVcsTUFBTTtBQUN0QixXQUFLLGdCQUFnQixNQUFNO0FBRTNCLFdBQUssTUFBTTtBQUNYLFdBQUssVUFBVTtBQUNmLFdBQUssZ0JBQWdCO0FBQ3JCLFdBQUssY0FBYztBQUNuQixXQUFLLFNBQVM7QUFDZCxXQUFLLG9CQUFvQjtBQUN6QixXQUFLLGdCQUFnQjtBQUNyQixXQUFLLHVCQUF1QjtBQUU1QixXQUFLLFlBQVksS0FBSyxPQUFPLFVBQVUsSUFBSSxDQUFDLFFBQVE7QUFBQSxRQUNsRCxJQUFJLEdBQUc7QUFBQSxRQUNQLE9BQU8sR0FBRztBQUFBLFFBQ1YsR0FBRyxHQUFHO0FBQUEsUUFDTixHQUFHLEdBQUc7QUFBQSxRQUNOLE1BQU0sR0FBRztBQUFBLFFBQ1QsUUFBUSxHQUFHO0FBQUEsUUFDWCxTQUFTLEdBQUc7QUFBQSxRQUNaLE9BQU87QUFBQSxRQUNQLGVBQWU7QUFBQSxRQUNmLFlBQVk7QUFBQSxRQUNaLFNBQVM7QUFBQSxRQUNULFNBQVM7QUFBQSxRQUNULFlBQVk7QUFBQSxRQUNaLGVBQWU7QUFBQSxRQUNmLGNBQWM7QUFBQSxRQUNkLGVBQWU7QUFBQSxRQUNmLGtCQUFrQjtBQUFBLFFBQ2xCLG9CQUFvQjtBQUFBLFFBQ3BCLGVBQWUsR0FBRztBQUFBLE1BQ3BCLEVBQUU7QUFFRixZQUFNLE9BQU8sSUFBSSxJQUFJLEtBQUssVUFBVSxJQUFJLENBQUMsTUFBTSxDQUFDLEVBQUUsSUFBSSxDQUFDLENBQUMsQ0FBQztBQUN6RCxXQUFLLFdBQVcsS0FBSyxPQUFPLFNBQVMsSUFBSSxDQUFDLE9BQU87QUFDL0MsY0FBTSxJQUFJLEtBQUssSUFBSSxHQUFHLE1BQU07QUFDNUIsY0FBTSxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUk7QUFDMUIsZUFBTztBQUFBLFVBQ0wsSUFBSSxHQUFHO0FBQUEsVUFDUCxPQUFPLEdBQUc7QUFBQSxVQUNWLFFBQVEsR0FBRztBQUFBLFVBQ1gsTUFBTSxHQUFHO0FBQUEsVUFDVCxNQUFNLEdBQUc7QUFBQSxVQUNULFNBQVMsR0FBRztBQUFBLFVBQ1osSUFBSSxFQUFFO0FBQUEsVUFDTixJQUFJLEVBQUU7QUFBQSxVQUNOLElBQUksRUFBRTtBQUFBLFVBQ04sSUFBSSxFQUFFO0FBQUEsUUFDUjtBQUFBLE1BQ0YsQ0FBQztBQUVELFdBQUssV0FBVyxDQUFDO0FBQ2pCLFdBQUssU0FBUyxDQUFDO0FBQ2YsV0FBSyxxQkFBcUIsS0FBSyxVQUFVLENBQUMsR0FBRyxNQUFNO0FBR25ELFdBQUssY0FBYyxDQUFDO0FBQ3BCLGVBQVMsSUFBSSxHQUFHLElBQUksS0FBSyxLQUFLO0FBQzVCLGFBQUssVUFBVSxJQUFJLElBQUksSUFBSTtBQUFBLE1BQzdCO0FBQ0EsV0FBSyxTQUFTO0FBQ2QsV0FBSyxvQkFBb0I7QUFDekIsV0FBSyxVQUFVLEtBQUs7QUFDcEIsV0FBSyxPQUFPLEtBQUssZ0JBQWdCLEtBQUssWUFBWSxDQUFDO0FBQUEsSUFDckQ7QUFBQSxJQUVPLFlBQWtCO0FBQ3ZCLFVBQUksS0FBSyxXQUFXLFNBQVM7QUFDM0IsYUFBSyxTQUFTO0FBQ2QsYUFBSyxTQUFTO0FBQ2QsYUFBSyxvQkFBb0I7QUFDekIsYUFBSyxPQUFPLEtBQUssZ0JBQWdCLEtBQUssWUFBWSxDQUFDO0FBQUEsTUFDckQ7QUFBQSxJQUNGO0FBQUEsSUFFTyxlQUFlLElBQWtCO0FBQ3RDLFVBQUksS0FBSyxVQUFVLEtBQUssQ0FBQyxNQUFNLEVBQUUsT0FBTyxFQUFFLEdBQUc7QUFDM0MsYUFBSyxxQkFBcUI7QUFDMUIsYUFBSyxPQUFPLEtBQUssb0JBQW9CLEVBQUU7QUFBQSxNQUN6QztBQUFBLElBQ0Y7QUFBQSxJQUVPLFlBQVksSUFBdUM7QUFDeEQsYUFBTyxLQUFLLFVBQVUsS0FBSyxDQUFDLE1BQU0sRUFBRSxPQUFPLEVBQUU7QUFBQSxJQUMvQztBQUFBLElBRU8sa0JBQTBCO0FBQy9CLGFBQU8sS0FBSyxTQUFTLE9BQU8sQ0FBQyxNQUFNLEVBQUUsT0FBTyxFQUFFO0FBQUEsSUFDaEQ7QUFBQSxJQUVPLHFCQUE2QjtBQUNsQyxhQUFPLEtBQUssVUFBVSxPQUFPLENBQUMsTUFBTSxFQUFFLFNBQVMsUUFBUSxFQUFFO0FBQUEsSUFDM0Q7QUFBQSxJQUVPLGtCQUFrQixJQUFZLFFBQXNCO0FBQ3pELFlBQU0sSUFBSSxLQUFLLFlBQVksRUFBRTtBQUM3QixVQUFJLENBQUMsRUFBRztBQUNSLFlBQU0sUUFBUSxLQUFLLE9BQU87QUFDMUIsUUFBRSxVQUFXLEtBQUssTUFBTSxNQUFNLElBQUksUUFBUyxTQUFTO0FBQ3BELFdBQUssd0JBQXdCLENBQUM7QUFDOUIsV0FBSyxPQUFPLEtBQUssaUJBQWlCLEtBQUssWUFBWSxDQUFDO0FBQUEsSUFDdEQ7QUFBQSxJQUVPLGlCQUFpQixJQUFZLFNBQXVCO0FBQ3pELFlBQU0sSUFBSSxLQUFLLFlBQVksRUFBRTtBQUM3QixVQUFJLENBQUMsRUFBRztBQUNSLFFBQUUsVUFBVSxLQUFLLElBQUksS0FBSyxLQUFLLElBQUksTUFBTSxLQUFLLE1BQU0sVUFBVSxFQUFFLElBQUksRUFBRSxDQUFDO0FBQ3ZFLFdBQUssd0JBQXdCLENBQUM7QUFDOUIsV0FBSyxPQUFPLEtBQUssaUJBQWlCLEtBQUssWUFBWSxDQUFDO0FBQUEsSUFDdEQ7QUFBQSxJQUVPLGdCQUFnQixJQUFZLE1BQTZCO0FBQzlELFlBQU0sSUFBSSxLQUFLLFlBQVksRUFBRTtBQUM3QixVQUFJLENBQUMsS0FBSyxFQUFFLFNBQVMsS0FBTSxRQUFPO0FBQ2xDLFlBQU0sc0JBQXNCLEVBQUUsU0FBUztBQUN2QyxZQUFNLG1CQUFtQixTQUFTO0FBQ2xDLFVBQUksQ0FBQyx1QkFBdUIsa0JBQWtCO0FBQzVDLFlBQUksS0FBSyxtQkFBbUIsS0FBSyxLQUFLLE9BQU8sZ0JBQWdCO0FBQzNELGlCQUFPO0FBQUEsUUFDVDtBQUFBLE1BQ0Y7QUFDQSxRQUFFLE9BQU87QUFDVCxXQUFLLHdCQUF3QixDQUFDO0FBQzlCLFdBQUssT0FBTyxLQUFLLGlCQUFpQixLQUFLLFlBQVksQ0FBQztBQUNwRCxhQUFPO0FBQUEsSUFDVDtBQUFBLElBRU8sY0FBYyxPQUF3QjtBQUMzQyxZQUFNLE1BQU0sS0FBSyxTQUFTLEtBQUssQ0FBQyxNQUFNLEVBQUUsT0FBTyxLQUFLO0FBQ3BELFVBQUksQ0FBQyxJQUFLLFFBQU87QUFDakIsVUFBSSxDQUFDLElBQUksV0FBVyxLQUFLLGdCQUFnQixLQUFLLEtBQUssT0FBTyxhQUFhO0FBQ3JFLGVBQU87QUFBQSxNQUNUO0FBQ0EsVUFBSSxVQUFVLENBQUMsSUFBSTtBQUVuQixVQUFJLElBQUksU0FBUztBQUNmLGNBQU0sSUFBSSxLQUFLLFlBQVksSUFBSSxNQUFNO0FBQ3JDLGNBQU0sSUFBSSxLQUFLLFlBQVksSUFBSSxJQUFJO0FBQ25DLFlBQUksRUFBRyxNQUFLLHdCQUF3QixDQUFDO0FBQ3JDLFlBQUksRUFBRyxNQUFLLHdCQUF3QixDQUFDO0FBQUEsTUFDdkM7QUFDQSxXQUFLLE9BQU8sS0FBSyxpQkFBaUIsS0FBSyxZQUFZLENBQUM7QUFDcEQsYUFBTztBQUFBLElBQ1Q7QUFBQSxJQUVRLHdCQUF3QixHQUF3QjtBQUN0RCxVQUFJLEVBQUUsWUFBWTtBQUNoQixVQUFFLGFBQWE7QUFDZixVQUFFLGdCQUFnQjtBQUNsQixhQUFLLFlBQVksSUFBSSxFQUFFLElBQUksR0FBRztBQUFBLE1BQ2hDO0FBQUEsSUFDRjtBQUFBLElBRU8sS0FBSyxXQUF5QjtBQUNuQyxVQUFJLEtBQUssT0FBUTtBQUNqQixVQUFJLEtBQUssV0FBVyxXQUFXLEtBQUssV0FBVyxXQUFZO0FBQzNELFlBQU0sVUFBVSxLQUFLLElBQUksV0FBVyxHQUFHLElBQUksS0FBSztBQUNoRCxZQUFNLFVBQVUsSUFBSTtBQUNwQixVQUFJLFlBQVk7QUFDaEIsYUFBTyxZQUFZLE1BQU07QUFDdkIsY0FBTSxRQUFRLEtBQUssSUFBSSxXQUFXLE9BQU87QUFDekMsYUFBSyxVQUFVLE9BQU8sS0FBSyxXQUFXLE9BQU87QUFDN0MscUJBQWE7QUFBQSxNQUNmO0FBQ0EsV0FBSyxlQUFlO0FBQ3BCLFVBQUksS0FBSyxlQUFlLE1BQU07QUFDNUIsYUFBSyxjQUFjO0FBQ25CLGFBQUssT0FBTyxLQUFLLFFBQVEsS0FBSyxZQUFZLENBQUM7QUFBQSxNQUM3QztBQUFBLElBQ0Y7QUFBQTtBQUFBLElBR08sSUFBSSxTQUF1QjtBQUNoQyxZQUFNLFFBQVEsS0FBSyxJQUFJLEdBQUcsS0FBSyxNQUFNLFVBQVUsRUFBRSxDQUFDO0FBQ2xELFlBQU0sS0FBSyxVQUFVO0FBQ3JCLGVBQVMsSUFBSSxHQUFHLElBQUksT0FBTyxLQUFLO0FBQzlCLFlBQUksS0FBSyxXQUFXLFdBQVcsS0FBSyxXQUFXLFdBQVk7QUFDM0QsYUFBSyxVQUFVLElBQUksS0FBSyxXQUFXLE9BQU87QUFBQSxNQUM1QztBQUNBLFdBQUssT0FBTyxLQUFLLFFBQVEsS0FBSyxZQUFZLENBQUM7QUFBQSxJQUM3QztBQUFBLElBRVEsVUFBVSxJQUFZLFVBQXlCO0FBQ3JELFdBQUssV0FBVztBQUdoQixpQkFBVyxDQUFDLElBQUksQ0FBQyxLQUFLLEtBQUssWUFBWSxRQUFRLEdBQUc7QUFDaEQsWUFBSSxLQUFLLEdBQUksTUFBSyxZQUFZLE9BQU8sRUFBRTtBQUFBLFlBQ2xDLE1BQUssWUFBWSxJQUFJLElBQUksSUFBSSxFQUFFO0FBQUEsTUFDdEM7QUFFQSxXQUFLLGNBQWMsRUFBRTtBQUNyQixXQUFLLGNBQWMsRUFBRTtBQUNyQixXQUFLLGVBQWUsSUFBSSxRQUFRO0FBQ2hDLFdBQUssdUJBQXVCLElBQUksUUFBUTtBQUN4QyxXQUFLLGFBQWEsRUFBRTtBQUFBLElBQ3RCO0FBQUEsSUFFUSxjQUFjLElBQWtCO0FBQ3RDLFlBQU0sUUFBUSxLQUFLLE9BQU87QUFDMUIsaUJBQVcsS0FBSyxLQUFLLFdBQVc7QUFDOUIsWUFBSSxFQUFFLHFCQUFxQixHQUFHO0FBQzVCLFlBQUUscUJBQXFCLEtBQUssSUFBSSxHQUFHLEVBQUUscUJBQXFCLEVBQUU7QUFBQSxRQUM5RDtBQUVBLGNBQU0sTUFBTSxLQUFLLFVBQVUsRUFBRSxVQUFVLFFBQVEsU0FBUztBQUN4RCxjQUFNLFVBQVUsUUFBUSxFQUFFO0FBQzFCLGNBQU0sYUFBYSxLQUFLLElBQUksS0FBSyxVQUFVLGVBQWU7QUFDMUQsY0FBTSxhQUFhLEtBQUssSUFBSSxVQUFVLEtBQUssUUFBUSxlQUFlO0FBRWxFLFlBQUk7QUFDSixZQUFJO0FBQ0osWUFBSSxJQUFJLFlBQVk7QUFDbEIsa0JBQVE7QUFDUixxQkFBVyxJQUFJO0FBQUEsUUFDakIsV0FBVyxJQUFJLFNBQVM7QUFDdEIsa0JBQVE7QUFDUixzQkFBWSxJQUFJLGNBQWMsS0FBSyxJQUFJLEtBQUssVUFBVSxVQUFVO0FBQUEsUUFDbEUsV0FBVyxJQUFJLFlBQVk7QUFDekIsa0JBQVE7QUFDUixzQkFBWSxJQUFJLFdBQVcsS0FBSyxJQUFJLEtBQUssYUFBYSxPQUFPO0FBQUEsUUFDL0QsT0FBTztBQUNMLGtCQUFRO0FBQ1Isc0JBQVksSUFBSSxjQUFjLEtBQUssSUFBSSxLQUFLLFFBQVEsVUFBVTtBQUFBLFFBQ2hFO0FBRUEsY0FBTSxPQUFPLEtBQUssV0FBVyxJQUFJLEVBQUUsRUFBRTtBQUNyQyxZQUFJLFFBQVEsU0FBUyxTQUFTLEVBQUUsU0FBUyxZQUFZLEtBQUssV0FBVyxXQUFXO0FBQzlFLGNBQUksVUFBVSxjQUFjLFVBQVUsWUFBWTtBQUNoRCxpQkFBSyxPQUFPLEtBQUssYUFBYSxFQUFFLEVBQUU7QUFBQSxVQUNwQztBQUFBLFFBQ0Y7QUFDQSxhQUFLLFdBQVcsSUFBSSxFQUFFLElBQUksS0FBSztBQUMvQixVQUFFLFFBQVE7QUFDVixVQUFFLGdCQUFnQjtBQUFBLE1BQ3BCO0FBQUEsSUFDRjtBQUFBLElBRVEsY0FBYyxJQUFrQjtBQUV0QyxVQUFJLEtBQUssU0FBUyxTQUFTLElBQUs7QUFHaEMsWUFBTSxXQUFXO0FBQ2pCLGlCQUFXLEtBQUssS0FBSyxPQUFPLFdBQVc7QUFDckMsYUFBSztBQUFBLFVBQWUsS0FBSyxFQUFFLEVBQUU7QUFBQSxVQUFNLEVBQUUsZ0JBQWdCLFdBQVc7QUFBQSxVQUFJLE1BQ2xFLEtBQUssYUFBYSxLQUFLLEVBQUUsT0FBTyxFQUFFLFFBQVE7QUFBQSxRQUM1QztBQUNBLGFBQUs7QUFBQSxVQUFlLEtBQUssRUFBRSxFQUFFO0FBQUEsVUFBTSxFQUFFLGlCQUFpQixXQUFXO0FBQUEsVUFBSSxNQUNuRSxLQUFLLGFBQWEsS0FBSyxFQUFFLE9BQU8sRUFBRSxRQUFRO0FBQUEsUUFDNUM7QUFBQSxNQUNGO0FBR0EsWUFBTSxRQUFRLG9CQUFJLElBQWtEO0FBQ3BFLGlCQUFXLE1BQU0sS0FBSyxPQUFPLFdBQVc7QUFDdEMsY0FBTSxXQUFXLE1BQU0sSUFBSSxHQUFHLENBQUM7QUFDL0IsWUFBSSxDQUFDLFlBQVksR0FBRyxXQUFXLFNBQVMsUUFBUTtBQUM5QyxnQkFBTSxJQUFJLEdBQUcsR0FBRyxFQUFFLFFBQVEsR0FBRyxVQUFVLFVBQVUsR0FBRyxXQUFXLENBQUM7QUFBQSxRQUNsRTtBQUFBLE1BQ0Y7QUFFQSxpQkFBVyxDQUFDLFFBQVEsSUFBSSxLQUFLLE1BQU0sUUFBUSxHQUFHO0FBQzVDLGFBQUs7QUFBQSxVQUFlLEtBQUssTUFBTTtBQUFBLFVBQU0sS0FBSyxTQUFTLFdBQVc7QUFBQSxVQUFJLE1BQ2hFLEtBQUssYUFBYSxLQUFLLFFBQVEsS0FBSyxRQUFRO0FBQUEsUUFDOUM7QUFDQSxhQUFLO0FBQUEsVUFBZSxLQUFLLE1BQU07QUFBQSxVQUFNLEtBQUssU0FBUyxXQUFXO0FBQUEsVUFBSSxNQUNoRSxLQUFLLGFBQWEsS0FBSyxRQUFRLEtBQUssUUFBUTtBQUFBLFFBQzlDO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFBQSxJQUVRLGVBQWUsS0FBYSxPQUFlLFNBQTJCO0FBQzVFLFlBQU0sT0FBTyxLQUFLLGtCQUFrQixJQUFJLEdBQUcsS0FBSyxLQUFLLElBQUksSUFBSSxPQUFPO0FBQ3BFLFVBQUksT0FBTyxHQUFHO0FBQ1osYUFBSyxrQkFBa0IsSUFBSSxLQUFLLE1BQU0sS0FBSyxLQUFLLElBQUksSUFBSSxPQUFPLElBQUk7QUFDbkUsZ0JBQVE7QUFBQSxNQUNWLE9BQU87QUFDTCxhQUFLLGtCQUFrQixJQUFJLEtBQUssR0FBRztBQUFBLE1BQ3JDO0FBQUEsSUFDRjtBQUFBLElBRVEsYUFBYSxLQUFnQixlQUF1QixVQUF3QjtBQUNsRixZQUFNLFFBQVEsS0FBSyxJQUFJLElBQUk7QUFDM0IsWUFBTSxPQUFvQixRQUFRLFFBQVEsS0FBSyxJQUFJLElBQUksT0FBTyxVQUFVO0FBQ3hFLFlBQU0sYUFBYSxRQUFRLEtBQUs7QUFDaEMsWUFBTSxPQUFrQixRQUFRLE9BQU8sUUFBUSxNQUFNLE1BQU07QUFDM0QsWUFBTSxhQUFhLFFBQVEsT0FBTyxRQUFRLE1BQU0sa0JBQWtCLENBQUM7QUFFbkUsVUFBSSxJQUFJO0FBQ1IsVUFBSSxJQUFJO0FBQ1IsVUFBSSxRQUFRLEtBQUs7QUFDZixZQUFJO0FBQ0osWUFBSSxnQkFBZ0I7QUFBQSxNQUN0QixXQUFXLFFBQVEsS0FBSztBQUN0QixZQUFJLEtBQUssT0FBTyxhQUFhO0FBQzdCLFlBQUksZ0JBQWdCO0FBQUEsTUFDdEIsV0FBVyxRQUFRLEtBQUs7QUFDdEIsWUFBSSxnQkFBZ0I7QUFDcEIsWUFBSTtBQUFBLE1BQ04sT0FBTztBQUNMLFlBQUksZ0JBQWdCO0FBQ3BCLFlBQUksS0FBSyxPQUFPLGNBQWM7QUFBQSxNQUNoQztBQUdBLGlCQUFXLEtBQUssS0FBSyxVQUFVO0FBQzdCLFlBQUksRUFBRSxRQUFRLE9BQU8sS0FBSyxJQUFJLEVBQUUsZ0JBQWdCLGFBQWEsSUFBSSxHQUFHO0FBQ2xFLGdCQUFNLE9BQU8sS0FBSyxNQUFNLEVBQUUsSUFBSSxHQUFHLEVBQUUsSUFBSSxDQUFDO0FBQ3hDLGNBQUksT0FBTyxHQUFJO0FBQUEsUUFDakI7QUFBQSxNQUNGO0FBRUEsV0FBSyxTQUFTLEtBQUs7QUFBQSxRQUNqQixJQUFJLEtBQUs7QUFBQSxRQUNUO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLFFBQ0EsT0FBTyxRQUFRLFlBQVk7QUFBQSxRQUMzQixVQUFVLFFBQVEsWUFBWTtBQUFBLFFBQzlCLFFBQVEsUUFBUSxLQUFLO0FBQUEsUUFDckIsU0FBUztBQUFBLFFBQ1QsVUFBVTtBQUFBLFFBQ1YsV0FBVztBQUFBLFFBQ1gsb0JBQW9CO0FBQUEsUUFDcEIsWUFBWTtBQUFBLFFBQ1osZUFBZTtBQUFBLFFBQ2YsUUFBUTtBQUFBLFFBQ1Isb0JBQW9CLG9CQUFJLElBQUk7QUFBQSxNQUM5QixDQUFDO0FBQUEsSUFDSDtBQUFBLElBRVEsa0JBQWtCLEdBQTJCO0FBQ25ELFVBQUksRUFBRSxTQUFTLFNBQVMsRUFBRSxTQUFTLElBQUssUUFBTztBQUMvQyxpQkFBVyxPQUFPLEtBQUssVUFBVTtBQUMvQixZQUFJLENBQUMsSUFBSSxXQUFXLElBQUksU0FBUyxJQUFLO0FBQ3RDLFlBQUksS0FBSyxJQUFJLElBQUksS0FBSyxFQUFFLGFBQWEsSUFBSSxFQUFHO0FBQzVDLGNBQU0sT0FBTyxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksRUFBRSxJQUFJO0FBQ3hDLGNBQU0sT0FBTyxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksRUFBRSxJQUFJO0FBQ3hDLFlBQUksRUFBRSxLQUFLLFFBQVEsRUFBRSxLQUFLLE1BQU07QUFDOUIsaUJBQU87QUFBQSxRQUNUO0FBQUEsTUFDRjtBQUNBLGFBQU87QUFBQSxJQUNUO0FBQUEsSUFFUSxlQUFlLElBQVksVUFBeUI7QUFDMUQsWUFBTSxJQUFJLEtBQUssT0FBTztBQUN0QixZQUFNLElBQUksS0FBSyxPQUFPO0FBRXRCLGlCQUFXLEtBQUssS0FBSyxVQUFVO0FBQzdCLGNBQU0sUUFBUSxLQUFLLGtCQUFrQixDQUFDO0FBQ3RDLFVBQUUsWUFBWTtBQUdkLGNBQU0sZUFDSixFQUFFLFFBQVEsTUFDTixRQUNFLGtCQUNBLGtCQUNGLEVBQUUsUUFBUSxNQUNSLFFBQ0UsQ0FBQyxrQkFDRCxDQUFDLGtCQUNILEVBQUUsUUFBUSxNQUNSLGtCQUNBLENBQUM7QUFFWCxVQUFFLGVBQWUsZUFBZSxFQUFFLGNBQWMsS0FBSyxJQUFJLEdBQUcsS0FBSyxFQUFFO0FBQ25FLFVBQUUsV0FBVyxFQUFFLFNBQVMsUUFBUyxRQUFRLGdCQUFnQixZQUFhO0FBRXRFLFlBQUksY0FBYyxFQUFFO0FBR3BCLGNBQU0sU0FBUyxFQUFFLFNBQVMsTUFBTTtBQUNoQyxtQkFBVyxTQUFTLEtBQUssVUFBVTtBQUNqQyxjQUFJLE1BQU0sT0FBTyxFQUFFLE1BQU0sTUFBTSxRQUFRLEVBQUUsSUFBSztBQUM5QyxjQUFJLEtBQUssSUFBSSxNQUFNLGdCQUFnQixFQUFFLGFBQWEsSUFBSSxFQUFHO0FBRXpELGNBQUksS0FBSyxJQUFJLE1BQU0sYUFBYSxFQUFFLFVBQVUsSUFBSSxHQUFJO0FBRXBELGdCQUFNLFlBQVksS0FBSyxrQkFBa0IsR0FBRyxNQUFNLEdBQUcsTUFBTSxDQUFDO0FBQzVELGNBQUksWUFBWSxLQUFLLFlBQVksU0FBUyxNQUFNLFNBQVMsTUFBTSxJQUFJO0FBQ2pFLGtCQUFNLFdBQVcsU0FBUyxNQUFNLFNBQVM7QUFDekMsZ0JBQUksYUFBYSxVQUFVO0FBQ3pCLDRCQUFjO0FBQ2Q7QUFBQSxZQUNGLE9BQU87QUFDTCxvQkFBTSxTQUFTLFlBQVksWUFBWTtBQUN2Qyw0QkFBYyxLQUFLLElBQUksYUFBYSxNQUFNLFNBQVMsRUFBRSxXQUFXLE1BQU0sU0FBUyxLQUFLO0FBQUEsWUFDdEY7QUFBQSxVQUNGO0FBQUEsUUFDRjtBQUdBLG1CQUFXLEtBQUssS0FBSyxXQUFXO0FBQzlCLGdCQUFNLFlBQVksRUFBRSxTQUFTLE1BQU0sS0FBSyxJQUFJLEVBQUUsSUFBSSxFQUFFLGFBQWEsSUFBSSxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUUsYUFBYTtBQUNuRyxjQUFJLFlBQVksR0FBSTtBQUVwQixnQkFBTSxlQUFlLEtBQUssa0JBQWtCLEdBQUcsRUFBRSxHQUFHLEVBQUUsQ0FBQztBQUd2RCxjQUFJLGVBQWUsT0FBTyxDQUFDLEVBQUUsbUJBQW1CLElBQUksRUFBRSxFQUFFLEdBQUc7QUFDekQsY0FBRSxtQkFBbUIsSUFBSSxFQUFFLEVBQUU7QUFDN0IsaUJBQUssZ0JBQWdCLEtBQUs7QUFBQSxjQUN4QixNQUFNLEtBQUs7QUFBQSxjQUNYLEtBQUssRUFBRTtBQUFBLGNBQ1AsT0FBTyxFQUFFLFNBQVM7QUFBQSxjQUNsQixZQUFZLEVBQUU7QUFBQSxZQUNoQixDQUFDO0FBQ0QsZ0JBQUksRUFBRSxTQUFTLFNBQVMsQ0FBQyxVQUFVO0FBQ2pDLG1CQUFLLE9BQU8sS0FBSztBQUFBLGdCQUNmLElBQUksS0FBSztBQUFBLGdCQUNULEdBQUcsRUFBRTtBQUFBLGdCQUNMLEdBQUcsRUFBRSxJQUFJO0FBQUEsZ0JBQ1QsT0FBTztBQUFBLGdCQUNQLE1BQU07QUFBQSxnQkFDTixLQUFLO0FBQUEsZ0JBQ0wsVUFBVTtBQUFBLGNBQ1osQ0FBQztBQUNELG1CQUFLLE9BQU8sS0FBSyxjQUFjLEVBQUUsRUFBRTtBQUFBLFlBQ3JDO0FBQUEsVUFDRjtBQUdBLGNBQUksRUFBRSxjQUFjLGVBQWUsT0FBTyxlQUFlLElBQUk7QUFDM0QsMEJBQWM7QUFDZDtBQUFBLFVBQ0Y7QUFHQSxnQkFBTSxXQUFXLEVBQUUsU0FBUyxXQUFXLEtBQUs7QUFDNUMsY0FBSSxlQUFlLFdBQVcsTUFBTSxlQUFlLFdBQVcsSUFBSTtBQUNoRSxnQkFBSSxFQUFFLFNBQVMsVUFBVTtBQUN2QixvQkFBTSxVQUNKLEVBQUUsU0FBUyxNQUNQLEVBQUUsVUFBVSxjQUFlLFNBQVMsRUFBRSxVQUFVLGVBQWUsRUFBRSxnQkFBZ0IsTUFDakYsRUFBRSxVQUFVO0FBQ2xCLGtCQUFJLENBQUMsU0FBUztBQUNaLDhCQUFjO0FBQ2Q7QUFBQSxjQUNGO0FBQUEsWUFDRixPQUFPO0FBRUwsa0JBQUksRUFBRSxxQkFBcUIsS0FBSyxDQUFDLE9BQU87QUFDdEMsOEJBQWM7QUFDZDtBQUFBLGNBQ0YsV0FBVyxlQUFlLFdBQVcsS0FBSyxFQUFFLHNCQUFzQixHQUFHO0FBQ25FLGtCQUFFLHFCQUFxQixFQUFFLFNBQVMscUJBQXFCLE9BQU87QUFBQSxjQUNoRTtBQUFBLFlBQ0Y7QUFBQSxVQUNGO0FBR0EsY0FBSSxFQUFFLFNBQVMsWUFBWSxLQUFLLElBQUksWUFBWSxJQUFJLElBQUk7QUFDdEQsa0JBQU0sV0FBVyxFQUFFLFNBQVMscUJBQXFCLE9BQU87QUFDeEQsMEJBQWMsS0FBSyxJQUFJLGFBQWEsRUFBRSxXQUFXLFFBQVE7QUFBQSxVQUMzRDtBQUFBLFFBQ0Y7QUFHQSxjQUFNLFFBQVEsY0FBYyxFQUFFLFFBQVEsTUFBTTtBQUM1QyxZQUFJLEVBQUUsUUFBUSxhQUFhO0FBQ3pCLFlBQUUsUUFBUSxLQUFLLElBQUksYUFBYSxFQUFFLFFBQVEsUUFBUSxFQUFFO0FBQUEsUUFDdEQsT0FBTztBQUNMLFlBQUUsUUFBUSxLQUFLLElBQUksYUFBYSxFQUFFLFFBQVEsUUFBUSxFQUFFO0FBQUEsUUFDdEQ7QUFFQSxVQUFFLFVBQVUsRUFBRSxRQUFRO0FBQ3RCLFlBQUksRUFBRSxRQUFTLEdBQUUsWUFBWTtBQUc3QixjQUFNLFdBQVcsRUFBRSxRQUFRO0FBQzNCLFlBQUksRUFBRSxRQUFRLEtBQUs7QUFDakIsWUFBRSxLQUFLO0FBQ1AsWUFBRSxJQUFJLEVBQUUsZ0JBQWdCLEVBQUU7QUFBQSxRQUM1QixXQUFXLEVBQUUsUUFBUSxLQUFLO0FBQ3hCLFlBQUUsS0FBSztBQUNQLFlBQUUsSUFBSSxFQUFFLGdCQUFnQixFQUFFO0FBQUEsUUFDNUIsV0FBVyxFQUFFLFFBQVEsS0FBSztBQUN4QixZQUFFLEtBQUs7QUFDUCxZQUFFLElBQUksRUFBRSxnQkFBZ0IsRUFBRTtBQUFBLFFBQzVCLE9BQU87QUFDTCxZQUFFLEtBQUs7QUFDUCxZQUFFLElBQUksRUFBRSxnQkFBZ0IsRUFBRTtBQUFBLFFBQzVCO0FBR0EsbUJBQVcsS0FBSyxLQUFLLFdBQVc7QUFDOUIsY0FBSSxFQUFFLFNBQVMsU0FBVTtBQUN6QixnQkFBTSxJQUFJLEtBQUssTUFBTSxFQUFFLElBQUksRUFBRSxHQUFHLEVBQUUsSUFBSSxFQUFFLENBQUM7QUFDekMsY0FBSSxJQUFJLElBQUk7QUFDVixrQkFBTSxRQUFRLEtBQUssS0FBSyxJQUFJLElBQUksTUFBTSxLQUFLLEVBQUUsSUFBSTtBQUNqRCxnQkFBSSxFQUFFLFFBQVEsSUFBSyxHQUFFLEtBQUs7QUFBQSxxQkFDakIsRUFBRSxRQUFRLElBQUssR0FBRSxLQUFLO0FBQUEscUJBQ3RCLEVBQUUsUUFBUSxJQUFLLEdBQUUsS0FBSztBQUFBLGdCQUMxQixHQUFFLEtBQUs7QUFBQSxVQUNkO0FBQUEsUUFDRjtBQUdBLFlBQUksRUFBRSxJQUFJLE9BQU8sRUFBRSxJQUFJLElBQUksTUFBTSxFQUFFLElBQUksT0FBTyxFQUFFLElBQUksSUFBSSxJQUFJO0FBQzFELFlBQUUsU0FBUztBQUNYLGVBQUssWUFBWSxLQUFLO0FBQUEsWUFDcEIsTUFBTSxLQUFLO0FBQUEsWUFDWCxLQUFLLEVBQUU7QUFBQSxZQUNQLE9BQU8sRUFBRSxTQUFTO0FBQUEsVUFDcEIsQ0FBQztBQUFBLFFBQ0g7QUFBQSxNQUNGO0FBR0EsV0FBSyxXQUFXLEtBQUssU0FBUyxPQUFPLENBQUMsTUFBTSxDQUFDLEVBQUUsTUFBTTtBQUFBLElBQ3ZEO0FBQUEsSUFFUSxrQkFBa0IsR0FBa0IsSUFBWSxJQUFvQjtBQUMxRSxVQUFJLEVBQUUsUUFBUSxJQUFLLFFBQU8sS0FBSyxFQUFFO0FBQ2pDLFVBQUksRUFBRSxRQUFRLElBQUssUUFBTyxFQUFFLElBQUk7QUFDaEMsVUFBSSxFQUFFLFFBQVEsSUFBSyxRQUFPLEtBQUssRUFBRTtBQUNqQyxhQUFPLEVBQUUsSUFBSTtBQUFBLElBQ2Y7QUFBQSxJQUVRLHVCQUF1QixJQUFZLFVBQXlCO0FBQ2xFLFlBQU0sWUFBWTtBQUNsQixZQUFNLFNBQVMsS0FBSyxVQUFVO0FBQzlCLGFBQU8sS0FBSyxZQUFZLFNBQVMsS0FBSyxLQUFLLFlBQVksQ0FBQyxFQUFFLE9BQU8sUUFBUTtBQUN2RSxhQUFLLFlBQVksTUFBTTtBQUFBLE1BQ3pCO0FBQ0EsYUFBTyxLQUFLLGdCQUFnQixTQUFTLEtBQUssS0FBSyxnQkFBZ0IsQ0FBQyxFQUFFLE9BQU8sUUFBUTtBQUMvRSxhQUFLLGdCQUFnQixNQUFNO0FBQUEsTUFDN0I7QUFHQSxVQUFJLGFBQWE7QUFDakIsVUFBSSxVQUF5QjtBQUM3QixVQUFJLGtCQUFrQjtBQUV0QixpQkFBVyxLQUFLLEtBQUssV0FBVztBQUM5QixZQUFJLE1BQU07QUFDVixZQUFJLE1BQU07QUFDVixtQkFBVyxLQUFLLEtBQUssVUFBVTtBQUM3QixjQUFJLENBQUMsRUFBRSxRQUFTO0FBQ2hCLGdCQUFNLFlBQVksRUFBRSxTQUFTLE1BQU0sS0FBSyxJQUFJLEVBQUUsSUFBSSxFQUFFLGFBQWEsSUFBSSxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUUsYUFBYTtBQUNuRyxjQUFJLFlBQVksR0FBSTtBQUNwQixnQkFBTSxJQUFJLEtBQUssa0JBQWtCLEdBQUcsRUFBRSxHQUFHLEVBQUUsQ0FBQztBQUM1QyxjQUFJLElBQUksTUFBTSxJQUFJLEtBQUs7QUFDckIsZ0JBQUksRUFBRSxTQUFTLElBQUs7QUFBQSxnQkFDZjtBQUFBLFVBQ1A7QUFBQSxRQUNGO0FBRUEsVUFBRSxVQUFVO0FBQ1osVUFBRSxVQUFVO0FBQ1osVUFBRSxhQUFhLE1BQU07QUFFckIsY0FBTSxhQUFhLEtBQUssWUFBWSxJQUFJLEVBQUUsRUFBRTtBQUM1QyxZQUFJLENBQUMsWUFBWSxDQUFDLGNBQWMsRUFBRSxjQUFjLEtBQUssT0FBTyxtQkFBbUI7QUFDN0UsWUFBRSxhQUFhO0FBQ2YsWUFBRSxpQkFBaUI7QUFBQSxRQUNyQixXQUFXLEVBQUUsY0FBYyxFQUFFLGNBQWMsS0FBSyxJQUFJLEdBQUcsS0FBSyxPQUFPLG9CQUFvQixDQUFDLEdBQUc7QUFDekYsWUFBRSxhQUFhO0FBQ2YsWUFBRSxnQkFBZ0I7QUFBQSxRQUNwQjtBQUVBLFlBQUksRUFBRSxZQUFZO0FBQ2hCO0FBQ0EsY0FBSSxDQUFDLEtBQUssZ0JBQWdCLElBQUksRUFBRSxFQUFFLEdBQUc7QUFDbkMsaUJBQUssZ0JBQWdCLElBQUksRUFBRSxFQUFFO0FBQzdCLGlCQUFLLE9BQU8sS0FBSyxZQUFZLEVBQUUsRUFBRTtBQUFBLFVBQ25DO0FBQUEsUUFDRixPQUFPO0FBQ0wsZUFBSyxnQkFBZ0IsT0FBTyxFQUFFLEVBQUU7QUFBQSxRQUNsQztBQUdBLFlBQUksT0FBTztBQUNYLG1CQUFXLEtBQUssS0FBSyxpQkFBaUI7QUFDcEMsY0FBSSxFQUFFLGVBQWUsRUFBRSxHQUFJLFNBQVEsRUFBRTtBQUFBLFFBQ3ZDO0FBQ0EsVUFBRSxtQkFBbUI7QUFDckIsY0FBTUMsV0FBVSxLQUFLLElBQUksV0FBVyxLQUFLLElBQUksS0FBSyxLQUFLLE9BQU8sQ0FBQztBQUMvRCxVQUFFLGdCQUFpQixPQUFPQSxZQUFZLEtBQUssS0FBSztBQUdoRCxjQUFNLFdBQVcsRUFBRSxjQUFjLEVBQUUsYUFBYSxLQUFLO0FBQ3JELFlBQUksV0FBVyxjQUFjLFlBQVksR0FBRztBQUMxQyx1QkFBYTtBQUNiLG9CQUFVLEVBQUU7QUFBQSxRQUNkO0FBQUEsTUFDRjtBQUVBLFdBQUssZ0JBQWdCO0FBQ3JCLFdBQUssdUJBQXVCO0FBQzVCLGlCQUFXLEtBQUssS0FBSyxXQUFXO0FBQzlCLFVBQUUsZUFBZSxFQUFFLE9BQU87QUFBQSxNQUM1QjtBQUdBLFlBQU0sVUFBVSxLQUFLLElBQUksV0FBVyxLQUFLLElBQUksR0FBRyxLQUFLLE9BQU8sQ0FBQztBQUM3RCxVQUFJLFVBQVU7QUFDZCxVQUFJLGFBQWE7QUFDakIsaUJBQVcsS0FBSyxLQUFLLGFBQWE7QUFDaEMsbUJBQVcsRUFBRTtBQUNiLFlBQUksRUFBRSxNQUFPLGVBQWMsRUFBRTtBQUFBLE1BQy9CO0FBQ0EsVUFBSSxVQUFVO0FBQ2QsVUFBSSxhQUFhO0FBQ2pCLGlCQUFXLEtBQUssS0FBSyxpQkFBaUI7QUFDcEMsbUJBQVcsRUFBRTtBQUNiLFlBQUksRUFBRSxNQUFPLGVBQWMsRUFBRTtBQUFBLE1BQy9CO0FBRUEsWUFBTSxlQUFlLFVBQVUsT0FBUSxVQUFVLEtBQUssSUFBSSxHQUFHLEtBQUssVUFBVSxNQUFNLElBQUs7QUFDdkYsWUFBTSxrQkFBa0IsYUFBYSxPQUFRLGFBQWEsS0FBSyxJQUFJLEdBQUcsS0FBSyxVQUFVLE1BQU0sSUFBSztBQUVoRyxZQUFNLFNBQVUsZUFBZSxVQUFXO0FBQzFDLFdBQUssTUFBTSxLQUFLLE1BQU0sS0FBSyxPQUFPLFNBQVMsS0FBSyxPQUFPLEtBQUssSUFBSSxHQUFHLEtBQUssR0FBRyxDQUFDO0FBQzVFLFVBQUksQ0FBQyxZQUFZLEtBQUssTUFBTSxLQUFLLFNBQVM7QUFDeEMsYUFBSyxVQUFVLEtBQUs7QUFBQSxNQUN0QjtBQUVBLFlBQU0sYUFBYSxLQUFLLE9BQU8sVUFBVSxTQUFTLElBQUksS0FBSyxVQUFVLFNBQVMsSUFBSSxLQUFLLGdCQUFnQixJQUFJO0FBQzNHLFdBQUssZ0JBQWdCLFFBQVEsS0FBSyxPQUFPLEtBQUssS0FBSyxJQUFJLEdBQUcsVUFBVSxJQUFJLFFBQVEsQ0FBQyxDQUFDO0FBQ2xGLFdBQUssY0FBYyxlQUFlLElBQUksS0FBSyxNQUFPLGtCQUFrQixlQUFnQixHQUFHLElBQUk7QUFFM0YsVUFBSSxTQUFVO0FBR2QsWUFBTSxjQUFjLEtBQUssVUFBVSxPQUFPLENBQUMsS0FBSyxNQUFNLE1BQU0sRUFBRSxZQUFZLENBQUM7QUFDM0UsVUFBSSxrQkFBa0IsR0FBRztBQUN2QixhQUFLLFNBQVMsS0FBSyxJQUFJLEdBQUcsS0FBSyxVQUFVLE1BQU0sa0JBQWtCLE9BQU8sRUFBRTtBQUFBLE1BQzVFLE9BQU87QUFDTCxjQUFNLG1CQUNKLEtBQUssT0FBTyxLQUFLLE9BQU8sWUFDcEIsS0FDQSxLQUFLLElBQUksSUFBSSxLQUFLLElBQUksSUFBSyxLQUFLLE1BQU0sS0FBSyxPQUFPLFlBQWEsS0FBSyxjQUFjLEdBQUcsQ0FBQztBQUM1RixjQUFNLE9BQU8sbUJBQW1CLEtBQUssU0FBUyxNQUFNO0FBQ3BELGFBQUssU0FBUyxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksS0FBSyxLQUFLLFVBQVUsbUJBQW1CLEtBQUssVUFBVSxLQUFLLElBQUksR0FBRyxLQUFLLE9BQU8sSUFBSSxDQUFDLENBQUM7QUFBQSxNQUN6SDtBQUdBLFVBQUksS0FBSyxVQUFVLEtBQUs7QUFDdEIsYUFBSyxTQUFTO0FBQ2QsYUFBSyxTQUFTO0FBQ2QsYUFBSyxPQUFPLEtBQUssWUFBWSxLQUFLLFlBQVksQ0FBQztBQUMvQztBQUFBLE1BQ0Y7QUFHQSxZQUFNLGNBQ0osS0FBSyxPQUFPLEtBQUssT0FBTyxhQUN4QixLQUFLLFVBQVUsS0FBSyxPQUFPLGdCQUMzQixLQUFLLGtCQUFrQjtBQUV6QixVQUFJLGFBQWE7QUFDZixhQUFLLG9CQUFvQixLQUFLLElBQUksS0FBSyxLQUFLLG9CQUFxQixNQUFNLEtBQUssT0FBTyxtQkFBb0IsRUFBRTtBQUN6RyxZQUFJLEtBQUsscUJBQXFCLEtBQUs7QUFDakMsZUFBSyxTQUFTO0FBQ2QsZUFBSyxPQUFPLEtBQUssZUFBZSxLQUFLLFlBQVksQ0FBQztBQUFBLFFBQ3BEO0FBQUEsTUFDRixPQUFPO0FBQ0wsY0FBTSxRQUFRLEtBQUssZ0JBQWdCLElBQUksS0FBSztBQUM1QyxhQUFLLG9CQUFvQixLQUFLLElBQUksR0FBRyxLQUFLLG9CQUFvQixRQUFRLEVBQUU7QUFBQSxNQUMxRTtBQUFBLElBQ0Y7QUFBQSxJQUVRLGFBQWEsSUFBa0I7QUFDckMsaUJBQVcsS0FBSyxLQUFLLFFBQVE7QUFDM0IsVUFBRSxPQUFPO0FBQ1QsVUFBRSxLQUFLLEtBQUs7QUFBQSxNQUNkO0FBQ0EsV0FBSyxTQUFTLEtBQUssT0FBTyxPQUFPLENBQUMsTUFBTSxFQUFFLE1BQU0sRUFBRSxRQUFRO0FBQUEsSUFDNUQ7QUFBQSxJQUVPLGNBQTJCO0FBQ2hDLGFBQU87QUFBQSxRQUNMLFFBQVEsS0FBSztBQUFBLFFBQ2IsYUFBYSxLQUFLO0FBQUEsUUFDbEIsYUFBYSxRQUFRO0FBQUEsUUFDckIsWUFBWSxLQUFLLE9BQU87QUFBQSxRQUN4QixLQUFLLEtBQUs7QUFBQSxRQUNWLFNBQVMsS0FBSztBQUFBLFFBQ2QsV0FBVyxLQUFLLE9BQU87QUFBQSxRQUN2QixlQUFlLEtBQUs7QUFBQSxRQUNwQixhQUFhLEtBQUs7QUFBQSxRQUNsQixRQUFRLEtBQUssTUFBTSxLQUFLLE1BQU07QUFBQSxRQUM5QixjQUFjLEtBQUssT0FBTztBQUFBLFFBQzFCLG1CQUFtQixLQUFLLE1BQU0sS0FBSyxpQkFBaUI7QUFBQSxRQUNwRCxlQUFlLEtBQUs7QUFBQSxRQUNwQixzQkFBc0IsS0FBSztBQUFBLFFBQzNCLGNBQWMsS0FBSyxnQkFBZ0I7QUFBQSxRQUNuQyxhQUFhLEtBQUssT0FBTztBQUFBLFFBQ3pCLGlCQUFpQixLQUFLLG1CQUFtQjtBQUFBLFFBQ3pDLGdCQUFnQixLQUFLLE9BQU87QUFBQSxRQUM1QixTQUFTLEtBQUs7QUFBQSxRQUNkLFFBQVEsS0FBSztBQUFBLFFBQ2IsV0FBVyxLQUFLO0FBQUEsTUFDbEI7QUFBQSxJQUNGO0FBQUEsRUFDRjs7O0FDdHVCQSxNQUFNLDBCQUEwQjtBQUdoQyxNQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxXQUFTLGdCQUE4QztBQUNyRCxXQUFRLFdBQStDO0FBQUEsRUFDekQ7QUFFQSxXQUFTLGdCQUNQLFNBQ0EsSUFDWTtBQUNaLFFBQUksaUJBQWlCLElBQUksT0FBTyxHQUFHO0FBQ2pDLGFBQU8sUUFBUSxPQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLElBQzNEO0FBQ0EsV0FBTyxJQUFJLFFBQVcsQ0FBQyxTQUFTLFdBQVc7QUFDekMsVUFBSSxVQUFVO0FBQ2QsWUFBTSxRQUFRLFdBQVcsTUFBTTtBQUM3QixZQUFJLFFBQVM7QUFDYixrQkFBVTtBQUNWLHlCQUFpQixJQUFJLE9BQU87QUFDNUIsZ0JBQVE7QUFBQSxVQUNOO0FBQUEsUUFDRjtBQUNBLGVBQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsTUFDNUMsR0FBRyx1QkFBdUI7QUFFMUIsY0FBUSxRQUFRLEVBQ2IsS0FBSyxFQUFFLEVBQ1A7QUFBQSxRQUNDLENBQUMsVUFBVTtBQUNULHVCQUFhLEtBQUs7QUFDbEIsY0FBSSxDQUFDLFNBQVM7QUFDWixzQkFBVTtBQUNWLG9CQUFRLEtBQUs7QUFBQSxVQUNmO0FBQUEsUUFDRjtBQUFBLFFBQ0EsQ0FBQyxRQUFRO0FBQ1AsdUJBQWEsS0FBSztBQUNsQixjQUFJLENBQUMsU0FBUztBQUNaLHNCQUFVO0FBQ1YsbUJBQU8sR0FBRztBQUFBLFVBQ1o7QUFBQSxRQUNGO0FBQUEsTUFDRjtBQUFBLElBQ0osQ0FBQztBQUFBLEVBQ0g7QUFFQSxXQUFTLGlCQUFvQixLQUFhLGNBQW9CO0FBQzVELFFBQUk7QUFDRixZQUFNLE1BQU0sV0FBVyxjQUFjLFFBQVEsR0FBRztBQUNoRCxVQUFJLFFBQVEsUUFBUSxRQUFRLE9BQVcsUUFBTztBQUM5QyxhQUFPLEtBQUssTUFBTSxHQUFHO0FBQUEsSUFDdkIsUUFBUTtBQUNOLGFBQU87QUFBQSxJQUNUO0FBQUEsRUFDRjtBQUVBLFdBQVMsa0JBQWtCLEtBQWEsT0FBc0I7QUFDNUQsUUFBSTtBQUNGLFVBQUksVUFBVSxRQUFXO0FBQ3ZCLG1CQUFXLGNBQWMsV0FBVyxHQUFHO0FBQ3ZDO0FBQUEsTUFDRjtBQUNBLFlBQU0sYUFBYSxLQUFLLFVBQVUsS0FBSztBQUN2QyxVQUFJLGVBQWUsUUFBVztBQUM1QixtQkFBVyxjQUFjLFFBQVEsS0FBSyxVQUFVO0FBQUEsTUFDbEQ7QUFBQSxJQUNGLFFBQVE7QUFBQSxJQUVSO0FBQUEsRUFDRjtBQU1BLGlCQUFzQixVQUFhLEtBQWEsY0FBNkI7QUFDM0UsVUFBTSxVQUFVLGNBQWMsR0FBRztBQUNqQyxRQUFJLFNBQVMsS0FBSztBQUNoQixVQUFJO0FBQ0YsY0FBTSxRQUFRLE1BQU07QUFBQSxVQUFnQjtBQUFBLFVBQVMsTUFDM0MsUUFBUSxJQUFPLEtBQUssWUFBWTtBQUFBLFFBQ2xDO0FBQ0EsZUFBTyxVQUFVLFFBQVEsVUFBVSxTQUFZLGVBQWU7QUFBQSxNQUNoRSxRQUFRO0FBQUEsTUFFUjtBQUFBLElBQ0Y7QUFDQSxXQUFPLGlCQUFpQixLQUFLLFlBQVk7QUFBQSxFQUMzQztBQU1BLGlCQUFzQixVQUFhLEtBQWEsT0FBc0I7QUFDcEUsVUFBTSxVQUFVLGNBQWMsR0FBRztBQUNqQyxRQUFJLFNBQVMsS0FBSztBQUNoQixVQUFJO0FBQ0YsZUFBTyxNQUFNLGdCQUFnQixTQUFTLE1BQU0sUUFBUSxJQUFJLEtBQUssS0FBSyxDQUFDO0FBQUEsTUFDckUsUUFBUTtBQUFBLE1BRVI7QUFBQSxJQUNGO0FBQ0Esc0JBQWtCLEtBQUssS0FBSztBQUM1QixXQUFPO0FBQUEsRUFDVDs7O0FDeEZBLFdBQVMsUUFBUSxHQUFtQjtBQUNsQyxXQUFPLE9BQU8sU0FBUyxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFJLEdBQUcsQ0FBQyxDQUFDLElBQUk7QUFBQSxFQUM1RDtBQUVBLGlCQUFlLGNBQWMsS0FBc0M7QUFDakUsVUFBTSxNQUFNLE1BQU0sVUFBMEIsS0FBSyxJQUFJO0FBQ3JELFdBQU8sT0FBTyxRQUFRLFlBQVksTUFBTTtBQUFBLEVBQzFDO0FBRUEsV0FBUyxlQUFlLEtBQWEsT0FBc0I7QUFDekQsU0FBSyxVQUFVLEtBQUssS0FBSztBQUFBLEVBQzNCO0FBR08sV0FBUyxZQUFZLFVBQXdCLENBQUMsR0FBaUI7QUFDcEUsUUFBSSxZQUFZLFFBQVEsUUFBUSxhQUFhLEdBQUc7QUFDaEQsUUFBSSxZQUFZLFFBQVEsUUFBUSxhQUFhLEdBQUc7QUFDaEQsUUFBSSxRQUFRLFFBQVEsUUFBUSxTQUFTLEtBQUs7QUFDMUMsVUFBTSxpQkFBaUIsUUFBUTtBQUMvQixVQUFNLHFCQUFxQixLQUFLLElBQUksR0FBRyxRQUFRLHNCQUFzQixFQUFFO0FBQ3ZFLFVBQU0sTUFBTSxRQUFRLFFBQVEsTUFBTSxZQUFZLElBQUk7QUFFbEQsUUFBSSxNQUEyQjtBQUMvQixRQUFJLGFBQThCO0FBQ2xDLFFBQUksVUFBMkI7QUFDL0IsUUFBSSxVQUEyQjtBQUMvQixRQUFJLFdBQVc7QUFDZixRQUFJLG9CQUFvQjtBQUV4QixVQUFNLFdBQVcsb0JBQUksSUFBeUI7QUFDOUMsVUFBTSxVQUFVLG9CQUFJLElBQXlCO0FBQzdDLFVBQU0sZUFBZSxvQkFBSSxJQUEyQjtBQUNwRCxVQUFNLGlCQUFpQixvQkFBSSxJQUFZO0FBQ3ZDLFVBQU0saUJBQWlCLG9CQUFJLElBQXlDO0FBQ3BFLFVBQU0sWUFBWSxvQkFBSSxJQUFvQjtBQUUxQyxRQUFJLGFBSU87QUFDWCxRQUFJLGFBQXlEO0FBQzdELFFBQUksZ0JBQStCO0FBQ25DLFFBQUksZ0JBQWdCO0FBRXBCLFFBQUksZ0JBQWdCO0FBQ2xCLFdBQUssY0FBYyxjQUFjLEVBQUUsS0FBSyxDQUFDLFVBQVU7QUFDakQsWUFBSSxDQUFDLFlBQVksQ0FBQyxxQkFBcUIsVUFBVSxNQUFNO0FBQ3JELGtCQUFRO0FBQ1Isb0JBQVU7QUFBQSxRQUNaO0FBQUEsTUFDRixDQUFDO0FBQUEsSUFDSDtBQUVBLGFBQVMsWUFBa0I7QUFDekIsVUFBSSxXQUFZLFlBQVcsS0FBSyxRQUFRLFFBQVEsSUFBSTtBQUNwRCxVQUFJLFFBQVMsU0FBUSxLQUFLLFFBQVE7QUFDbEMsVUFBSSxRQUFTLFNBQVEsS0FBSyxRQUFRO0FBQUEsSUFDcEM7QUFFQSxhQUFTLGdCQUFxQztBQUM1QyxVQUFJLFNBQVUsUUFBTztBQUNyQixVQUFJLElBQUssUUFBTztBQUNoQixZQUFNLE9BQ0osUUFBUSxrQkFDUCxNQUFNO0FBQ0wsY0FBTSxXQUNKLFdBQVcsZ0JBQ1YsV0FDRTtBQUNMLFlBQUksQ0FBQyxTQUFVLE9BQU0sSUFBSSxNQUFNLDBCQUEwQjtBQUN6RCxlQUFPLElBQUksU0FBUztBQUFBLE1BQ3RCO0FBQ0YsVUFBSTtBQUNGLGNBQU0sS0FBSztBQUNYLHFCQUFhLElBQUksV0FBVztBQUM1QixrQkFBVSxJQUFJLFdBQVc7QUFDekIsa0JBQVUsSUFBSSxXQUFXO0FBQ3pCLGdCQUFRLFFBQVEsVUFBVTtBQUMxQixnQkFBUSxRQUFRLFVBQVU7QUFDMUIsbUJBQVcsUUFBUSxJQUFJLFdBQVc7QUFDbEMsa0JBQVU7QUFDVixlQUFPO0FBQUEsTUFDVCxRQUFRO0FBQ04sY0FBTTtBQUNOLGVBQU87QUFBQSxNQUNUO0FBQUEsSUFDRjtBQUVBLG1CQUFlLFdBQVcsS0FBZ0Q7QUFDeEUsVUFBSTtBQUVGLGNBQU0sTUFBTSxNQUFNLE1BQU0sT0FBTyxHQUFHLENBQUM7QUFDbkMsWUFBSSxDQUFDLElBQUksR0FBSSxRQUFPO0FBQ3BCLGVBQU8sTUFBTSxJQUFJLFlBQVk7QUFBQSxNQUMvQixRQUFRO0FBQ04sZUFBTztBQUFBLE1BQ1Q7QUFBQSxJQUNGO0FBRUEsbUJBQWUsY0FBYyxVQUErQztBQUMxRSxVQUFJLFNBQVUsUUFBTztBQUNyQixZQUFNLFNBQVMsUUFBUSxJQUFJLFFBQVE7QUFDbkMsVUFBSSxPQUFRLFFBQU87QUFDbkIsWUFBTSxXQUFXLGVBQWUsSUFBSSxRQUFRO0FBQzVDLFVBQUksU0FBVSxRQUFPO0FBRXJCLFlBQU0sUUFBUSxZQUFZO0FBQ3hCLFlBQUk7QUFDRixnQkFBTSxjQUFjLGFBQWEsSUFBSSxRQUFRO0FBQzdDLGNBQUksYUFBYTtBQUNmLGtCQUFNO0FBQ04sZ0JBQUksU0FBVSxRQUFPO0FBQ3JCLGtCQUFNLFlBQVksUUFBUSxJQUFJLFFBQVE7QUFDdEMsZ0JBQUksVUFBVyxRQUFPO0FBQUEsVUFDeEI7QUFDQSxnQkFBTSxXQUFXLGNBQWM7QUFDL0IsY0FBSSxDQUFDLFNBQVUsUUFBTztBQUN0QixjQUFJLFFBQVEsU0FBUyxJQUFJLFFBQVE7QUFDakMsY0FBSSxDQUFDLE9BQU87QUFDVixnQkFBSSxlQUFlLElBQUksUUFBUSxFQUFHLFFBQU87QUFDekMsa0JBQU0sVUFBVSxNQUFNLFdBQVcsUUFBUTtBQUN6QyxnQkFBSSxDQUFDLFdBQVcsU0FBVSxRQUFPO0FBQ2pDLG9CQUFRO0FBQUEsVUFDVjtBQUVBLGdCQUFNLE1BQU0sTUFBTSxTQUFTLGdCQUFnQixNQUFNLE1BQU0sQ0FBQyxDQUFDO0FBQ3pELGNBQUksU0FBVSxRQUFPO0FBQ3JCLG1CQUFTLE9BQU8sUUFBUTtBQUN4QixrQkFBUSxJQUFJLFVBQVUsR0FBRztBQUN6QixpQkFBTztBQUFBLFFBQ1QsUUFBUTtBQUNOLG1CQUFTLE9BQU8sUUFBUTtBQUN4QixpQkFBTztBQUFBLFFBQ1QsVUFBRTtBQUNBLHlCQUFlLE9BQU8sUUFBUTtBQUFBLFFBQ2hDO0FBQUEsTUFDRixHQUFHO0FBQ0gscUJBQWUsSUFBSSxVQUFVLElBQUk7QUFDakMsYUFBTztBQUFBLElBQ1Q7QUFFQSxhQUFTLFFBQVEsU0FBUyxHQUFTO0FBQ2pDO0FBQ0EsbUJBQWE7QUFDYixzQkFBZ0I7QUFDaEIsVUFBSSxDQUFDLFdBQVk7QUFDakIsWUFBTSxTQUFTO0FBQ2YsbUJBQWE7QUFDYixVQUFJO0FBQ0YsWUFBSSxTQUFTLEtBQUssT0FBTyxPQUFPLEtBQUssS0FBSyx5QkFBeUI7QUFDakUsZ0JBQU0sSUFBSSxJQUFJO0FBQ2QsaUJBQU8sS0FBSyxLQUFLLHdCQUF3QixDQUFDO0FBQzFDLGlCQUFPLEtBQUssS0FBSyxpQkFBaUIsT0FBTyxLQUFLLEtBQUssT0FBTyxDQUFDO0FBQzNELGlCQUFPLEtBQUssS0FBSyx3QkFBd0IsR0FBRyxJQUFJLFNBQVMsR0FBSTtBQUM3RCxpQkFBTyxPQUFPLEtBQUssSUFBSSxTQUFTLEdBQUk7QUFBQSxRQUN0QyxPQUFPO0FBQ0wsaUJBQU8sT0FBTyxLQUFLO0FBQUEsUUFDckI7QUFBQSxNQUNGLFFBQVE7QUFBQSxNQUVSO0FBQUEsSUFDRjtBQUVBLGFBQVMsWUFBWSxLQUFhLE1BQXNCLEtBQW1CO0FBQ3pFLHNCQUFnQjtBQUNoQixXQUFLLGNBQWMsR0FBRyxFQUFFLEtBQUssQ0FBQyxXQUFXO0FBQ3ZDLFlBQUksUUFBUSxpQkFBaUIsa0JBQWtCLEtBQUs7QUFDbEQsMEJBQWdCO0FBQUEsUUFDbEI7QUFDQSxZQUFJLFlBQVksUUFBUSxpQkFBaUIsQ0FBQyxVQUFVLENBQUMsT0FBTyxDQUFDLFNBQVM7QUFDcEU7QUFBQSxRQUNGO0FBQ0EsWUFBSSxJQUFJLFVBQVUsYUFBYTtBQUM3Qix1QkFBYSxFQUFDLEtBQUssS0FBSTtBQUN2QjtBQUFBLFFBQ0Y7QUFDQSxjQUFNLFNBQVMsSUFBSSxtQkFBbUI7QUFDdEMsY0FBTSxPQUFPLElBQUksV0FBVztBQUM1QixjQUFNLFlBQVksUUFBUSxLQUFLLFVBQVUsQ0FBQztBQUMxQyxlQUFPLFNBQVM7QUFDaEIsZUFBTyxPQUFPLEtBQUssUUFBUTtBQUMzQixlQUFPLFFBQVEsSUFBSTtBQUNuQixhQUFLLFFBQVEsT0FBTztBQUNwQixjQUFNLFNBQVMsS0FBSyxJQUFJLEdBQUcsS0FBSyxVQUFVLENBQUM7QUFDM0MsWUFBSSxTQUFTLEtBQUssS0FBSyxLQUFLLHlCQUF5QjtBQUNuRCxnQkFBTSxJQUFJLElBQUk7QUFDZCxlQUFLLEtBQUssaUJBQWlCLEdBQUcsQ0FBQztBQUMvQixlQUFLLEtBQUssd0JBQXdCLFdBQVcsSUFBSSxTQUFTLEdBQUk7QUFBQSxRQUNoRSxPQUFPO0FBQ0wsZUFBSyxLQUFLLFFBQVE7QUFBQSxRQUNwQjtBQUNBLGVBQU8sVUFBVSxNQUFNO0FBQ3JCLGNBQUksWUFBWSxXQUFXLFFBQVE7QUFDakMseUJBQWE7QUFBQSxVQUNmO0FBQUEsUUFDRjtBQUNBLGVBQU8sTUFBTTtBQUNiLHFCQUFhLEVBQUMsS0FBSyxRQUFRLEtBQUk7QUFBQSxNQUNqQyxDQUFDO0FBQUEsSUFDSDtBQUVBLGFBQVMsUUFBUSxVQUFrQixPQUF1QixDQUFDLEdBQVM7QUFDbEUsVUFBSSxTQUFVO0FBQ2QsVUFBSSxZQUFZLFFBQVEsWUFBWSxrQkFBa0IsU0FBVTtBQUNoRSxjQUFRLEtBQUssVUFBVSxDQUFDO0FBQ3hCLFlBQU0sTUFBTSxFQUFFO0FBQ2QsWUFBTSxXQUFXLGNBQWM7QUFDL0IsVUFBSSxDQUFDLFlBQVksU0FBUyxVQUFVLGFBQWE7QUFDL0MscUJBQWEsRUFBQyxLQUFLLFVBQVUsS0FBSTtBQUNqQztBQUFBLE1BQ0Y7QUFDQSxrQkFBWSxVQUFVLE1BQU0sR0FBRztBQUFBLElBQ2pDO0FBRUEsbUJBQWUsU0FBd0I7QUFDckMsVUFBSSxTQUFVO0FBQ2QsWUFBTSxXQUFXLGNBQWM7QUFDL0IsVUFBSSxDQUFDLFNBQVU7QUFDZixVQUFJLFNBQVMsVUFBVSxhQUFhO0FBQ2xDLFlBQUk7QUFDRixnQkFBTSxTQUFTLE9BQU87QUFBQSxRQUN4QixRQUFRO0FBQ047QUFBQSxRQUNGO0FBQUEsTUFDRjtBQUNBLFVBQUksU0FBUyxVQUFVLFdBQVc7QUFDaEMsY0FBTSxNQUFNO0FBQ1osWUFBSSxjQUFjLENBQUMsVUFBVTtBQUMzQixnQkFBTSxFQUFDLEtBQUssS0FBSSxJQUFJO0FBQ3BCLHVCQUFhO0FBQ2Isc0JBQVksS0FBSyxNQUFNLGFBQWE7QUFBQSxRQUN0QztBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBRUEsVUFBTSxRQUFRLElBQUksZ0JBQWdCO0FBQ2xDLFVBQU0sTUFBTyxXQUFpQztBQUM5QyxRQUFJLEtBQUssa0JBQWtCO0FBQ3pCLFlBQU0sWUFBWSxNQUFNO0FBQ3RCLGFBQUssT0FBTztBQUFBLE1BQ2Q7QUFDQSxVQUFJLGlCQUFpQixlQUFlLFdBQVcsRUFBQyxRQUFRLE1BQU0sT0FBTSxDQUFDO0FBQ3JFLFVBQUksaUJBQWlCLFdBQVcsV0FBVyxFQUFDLFFBQVEsTUFBTSxPQUFNLENBQUM7QUFBQSxJQUNuRTtBQUVBLFdBQU87QUFBQSxNQUNMLElBQUksVUFBVTtBQUNaLGVBQU87QUFBQSxNQUNUO0FBQUEsTUFDQSxJQUFJLFVBQVU7QUFDWixlQUFPO0FBQUEsTUFDVDtBQUFBLE1BQ0EsSUFBSSxVQUFVO0FBQ1osZUFBTztBQUFBLE1BQ1Q7QUFBQSxNQUNBO0FBQUEsTUFDQSxNQUFNLEtBQUssUUFBUTtBQUNqQixZQUFJLFNBQVUsUUFBTyxFQUFDLFFBQVEsQ0FBQyxHQUFHLFFBQVEsT0FBTyxLQUFLLE1BQU0sRUFBQztBQUM3RCxjQUFNLFNBQW1CLENBQUM7QUFDMUIsY0FBTSxTQUFtQixDQUFDO0FBQzFCLGNBQU0sUUFBUTtBQUFBLFVBQ1osT0FBTyxRQUFRLE1BQU0sRUFBRSxJQUFJLENBQUMsQ0FBQyxLQUFLLEdBQUcsTUFBTTtBQUN6QywyQkFBZSxJQUFJLEdBQUc7QUFDdEIsa0JBQU0sUUFBUSxZQUFZO0FBQ3hCLG9CQUFNLFFBQVEsTUFBTSxXQUFXLEdBQUc7QUFDbEMsa0JBQUksQ0FBQyxTQUFTLFVBQVU7QUFDdEIsdUJBQU8sS0FBSyxHQUFHO0FBQ2Y7QUFBQSxjQUNGO0FBQ0Esa0JBQUksS0FBSztBQUNQLG9CQUFJO0FBQ0Ysd0JBQU0sTUFBTSxNQUFNLElBQUksZ0JBQWdCLE1BQU0sTUFBTSxDQUFDLENBQUM7QUFDcEQsc0JBQUksVUFBVTtBQUNaLDJCQUFPLEtBQUssR0FBRztBQUNmO0FBQUEsa0JBQ0Y7QUFDQSwwQkFBUSxJQUFJLEtBQUssR0FBRztBQUNwQix5QkFBTyxLQUFLLEdBQUc7QUFDZjtBQUFBLGdCQUNGLFFBQVE7QUFDTix5QkFBTyxLQUFLLEdBQUc7QUFDZjtBQUFBLGdCQUNGO0FBQUEsY0FDRjtBQUNBLHVCQUFTLElBQUksS0FBSyxLQUFLO0FBQ3ZCLHFCQUFPLEtBQUssR0FBRztBQUFBLFlBQ2pCLEdBQUc7QUFDSCxrQkFBTSxVQUFVLEtBQUssUUFBUSxNQUFNO0FBQ2pDLGtCQUFJLGFBQWEsSUFBSSxHQUFHLE1BQU0sU0FBUztBQUNyQyw2QkFBYSxPQUFPLEdBQUc7QUFBQSxjQUN6QjtBQUFBLFlBQ0YsQ0FBQztBQUNELHlCQUFhLElBQUksS0FBSyxPQUFPO0FBQzdCLG1CQUFPO0FBQUEsVUFDVCxDQUFDO0FBQUEsUUFDSDtBQUNBLGVBQU8sRUFBQyxRQUFRLE9BQU07QUFBQSxNQUN4QjtBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsTUFDQSxRQUFRLFVBQVUsT0FBTyxDQUFDLEdBQUc7QUFDM0IsWUFBSSxZQUFZLE1BQU87QUFDdkIsY0FBTSxXQUFXLGNBQWM7QUFDL0IsWUFBSSxDQUFDLFlBQVksU0FBUyxVQUFVLGVBQWUsQ0FBQyxRQUFTO0FBQzdELGNBQU0sU0FBUyxLQUFLLFlBQVk7QUFDaEMsY0FBTSxJQUFJLElBQUk7QUFDZCxjQUFNLE9BQU8sVUFBVSxJQUFJLFFBQVE7QUFDbkMsWUFBSSxTQUFTLEtBQUssU0FBUyxVQUFhLElBQUksT0FBTyxPQUFRO0FBQzNELGtCQUFVLElBQUksVUFBVSxDQUFDO0FBRXpCLGFBQUssY0FBYyxRQUFRLEVBQUUsS0FBSyxDQUFDLFdBQVc7QUFDNUMsY0FBSSxZQUFZLFNBQVMsQ0FBQyxVQUFVLENBQUMsT0FBTyxDQUFDLFFBQVM7QUFDdEQsZ0JBQU0sU0FBUyxJQUFJLG1CQUFtQjtBQUN0QyxnQkFBTSxPQUFPLElBQUksV0FBVztBQUM1QixpQkFBTyxTQUFTO0FBQ2hCLGdCQUFNLFdBQVcsS0FBSyxRQUFRO0FBQzlCLGdCQUFNLFNBQVMsS0FBSyxVQUFVO0FBQzlCLGNBQUksT0FBTyxjQUFjO0FBQ3ZCLG1CQUFPLGFBQWEsUUFDbEIsU0FBUyxJQUNMLEtBQUssSUFBSSxNQUFNLFlBQVksS0FBSyxPQUFPLElBQUksSUFBSSxLQUFLLE1BQU0sSUFDMUQ7QUFBQSxVQUNSO0FBQ0EsZUFBSyxLQUFLLFFBQVEsUUFBUSxLQUFLLFVBQVUsQ0FBQztBQUMxQyxpQkFBTyxRQUFRLElBQUk7QUFDbkIsZUFBSyxRQUFRLE9BQU87QUFDcEIsaUJBQU8sTUFBTTtBQUFBLFFBQ2YsQ0FBQztBQUFBLE1BQ0g7QUFBQSxNQUNBLFNBQVMsTUFBTTtBQUNiLDRCQUFvQjtBQUNwQixnQkFBUSxRQUFRLElBQUk7QUFDcEIsa0JBQVU7QUFDVixZQUFJLGVBQWdCLGdCQUFlLGdCQUFnQixLQUFLO0FBQUEsTUFDMUQ7QUFBQSxNQUNBLGFBQWE7QUFDWCw0QkFBb0I7QUFDcEIsZ0JBQVEsQ0FBQztBQUNULGtCQUFVO0FBQ1YsWUFBSSxlQUFnQixnQkFBZSxnQkFBZ0IsS0FBSztBQUN4RCxlQUFPO0FBQUEsTUFDVDtBQUFBLE1BQ0EsU0FBUyxNQUFNO0FBQUEsTUFDZixhQUFhLFFBQVE7QUFDbkIsb0JBQVksUUFBUSxNQUFNO0FBQzFCLGtCQUFVO0FBQUEsTUFDWjtBQUFBLE1BQ0EsYUFBYSxRQUFRO0FBQ25CLG9CQUFZLFFBQVEsTUFBTTtBQUMxQixrQkFBVTtBQUFBLE1BQ1o7QUFBQSxNQUNBLFVBQVU7QUFDUixtQkFBVztBQUNYLGdCQUFRO0FBQ1IsY0FBTSxNQUFNO0FBQ1osY0FBTSxVQUFVO0FBQ2hCLGNBQU07QUFDTixxQkFBYTtBQUNiLGtCQUFVO0FBQ1Ysa0JBQVU7QUFDVixhQUFLLFNBQVMsUUFBUSxFQUFFLE1BQU0sTUFBTTtBQUFBLFFBQUMsQ0FBQztBQUFBLE1BQ3hDO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7OztBQzFiTyxNQUFNLGtCQUFOLE1BQXNCO0FBQUEsSUFDbkI7QUFBQSxJQUNBLFNBQVM7QUFBQSxJQUNULGFBQWE7QUFBQSxJQUVyQixjQUFjO0FBQ1osV0FBSyxRQUFRLFlBQVk7QUFBQSxRQUN2QixXQUFXO0FBQUEsUUFDWCxXQUFXO0FBQUEsUUFDWCxnQkFBZ0I7QUFBQSxRQUNoQixvQkFBb0I7QUFBQSxNQUN0QixDQUFDO0FBQUEsSUFDSDtBQUFBLElBRUEsTUFBYSxVQUF5QjtBQUNwQyxVQUFJLEtBQUssT0FBUTtBQUNqQixXQUFLLFNBQVM7QUFDZCxVQUFJO0FBQ0YsY0FBTSxLQUFLLE1BQU0sS0FBSztBQUFBLFVBQ3BCLEtBQUs7QUFBQSxVQUNMLE9BQU87QUFBQSxVQUNQLE1BQU07QUFBQSxVQUNOLEtBQUs7QUFBQSxVQUNMLFNBQVM7QUFBQSxVQUNULFVBQVU7QUFBQSxVQUNWLE9BQU87QUFBQSxRQUNULENBQUM7QUFBQSxNQUNILFFBQVE7QUFBQSxNQUVSO0FBQUEsSUFDRjtBQUFBLElBRU8sb0JBQTBCO0FBQy9CLFdBQUssTUFBTSxPQUFPO0FBQ2xCLFVBQUksQ0FBQyxLQUFLLFlBQVk7QUFDcEIsYUFBSyxhQUFhO0FBQ2xCLGFBQUssTUFBTSxRQUFRLE9BQU8sRUFBRSxNQUFNLE1BQU0sUUFBUSxNQUFNLFFBQVEsSUFBSSxDQUFDO0FBQUEsTUFDckU7QUFBQSxJQUNGO0FBQUEsSUFFTyxZQUFrQjtBQUN2QixXQUFLLE1BQU0sUUFBUSxTQUFTLEVBQUUsUUFBUSxNQUFNLFFBQVEsTUFBTSxVQUFVLEdBQUcsQ0FBQztBQUFBLElBQzFFO0FBQUEsSUFFTyxnQkFBc0I7QUFDM0IsV0FBSyxNQUFNLFFBQVEsUUFBUSxFQUFFLFFBQVEsTUFBTSxVQUFVLElBQUksQ0FBQztBQUFBLElBQzVEO0FBQUEsSUFFTyxlQUFxQjtBQUMxQixXQUFLLE1BQU0sUUFBUSxPQUFPLEVBQUUsUUFBUSxNQUFNLFFBQVEsTUFBTSxVQUFVLElBQUksQ0FBQztBQUFBLElBQ3pFO0FBQUEsSUFFTyxjQUFvQjtBQUN6QixXQUFLLE1BQU0sUUFBUSxXQUFXLEVBQUUsUUFBUSxLQUFLLFVBQVUsSUFBSSxDQUFDO0FBQUEsSUFDOUQ7QUFBQSxJQUVPLGVBQXFCO0FBQzFCLFdBQUssTUFBTSxRQUFRLFlBQVksRUFBRSxRQUFRLE1BQU0sVUFBVSxLQUFLLENBQUM7QUFBQSxJQUNqRTtBQUFBLElBRU8sWUFBa0I7QUFDdkIsV0FBSyxNQUFNLFFBQVEsU0FBUyxFQUFFLFFBQVEsTUFBTSxVQUFVLElBQUksQ0FBQztBQUFBLElBQzdEO0FBQUEsSUFFTyxhQUFzQjtBQUMzQixhQUFPLEtBQUssTUFBTSxXQUFXO0FBQUEsSUFDL0I7QUFBQSxJQUVPLFVBQW1CO0FBQ3hCLGFBQU8sS0FBSyxNQUFNLFFBQVE7QUFBQSxJQUM1QjtBQUFBLElBRU8sVUFBZ0I7QUFDckIsV0FBSyxNQUFNLFFBQVE7QUFBQSxJQUNyQjtBQUFBLEVBQ0Y7OztBQ3hFTyxNQUFNLGdCQUFOLE1BQW9CO0FBQUEsSUFDakI7QUFBQSxJQUNBO0FBQUE7QUFBQSxJQUdBLFNBQVMsU0FBUyxlQUFlLFNBQVM7QUFBQSxJQUMxQyxZQUFZLFNBQVMsZUFBZSxZQUFZO0FBQUEsSUFDaEQsY0FBYyxTQUFTLGVBQWUsY0FBYztBQUFBLElBQ3BELGNBQWMsU0FBUyxlQUFlLGdCQUFnQjtBQUFBLElBQ3RELGVBQWUsU0FBUyxlQUFlLGlCQUFpQjtBQUFBLElBQ3hELFFBQVEsU0FBUyxlQUFlLFNBQVM7QUFBQSxJQUN6QyxjQUFjLFNBQVMsZUFBZSxnQkFBZ0I7QUFBQSxJQUN0RCxRQUFRLFNBQVMsZUFBZSxTQUFTO0FBQUEsSUFDekMsYUFBYSxTQUFTLGVBQWUsZUFBZTtBQUFBLElBQ3BELFdBQVcsU0FBUyxlQUFlLFlBQVk7QUFBQSxJQUMvQyxpQkFBaUIsU0FBUyxlQUFlLG1CQUFtQjtBQUFBLElBQzVELFlBQVksU0FBUyxlQUFlLGtCQUFrQjtBQUFBLElBQ3RELGFBQWEsU0FBUyxlQUFlLG1CQUFtQjtBQUFBO0FBQUEsSUFHeEQsV0FBVyxTQUFTLGVBQWUsV0FBVztBQUFBLElBQzlDLFdBQVcsU0FBUyxlQUFlLFdBQVc7QUFBQSxJQUM5QyxVQUFVLFNBQVMsZUFBZSxVQUFVO0FBQUEsSUFDNUMsV0FBVyxTQUFTLGVBQWUsV0FBVztBQUFBO0FBQUEsSUFHOUMsZ0JBQWdCLFNBQVMsZUFBZSxnQkFBZ0I7QUFBQSxJQUN4RCxlQUFlLFNBQVMsZUFBZSxlQUFlO0FBQUE7QUFBQSxJQUd0RCxjQUFjLFNBQVMsZUFBZSxZQUFZO0FBQUEsSUFDbEQsZUFBZSxTQUFTLGVBQWUsYUFBYTtBQUFBLElBQ3BELGNBQWMsU0FBUyxlQUFlLFlBQVk7QUFBQSxJQUNsRCxZQUFZLFNBQVMsZUFBZSxVQUFVO0FBQUEsSUFDOUMsZUFBZSxTQUFTLGVBQWUsYUFBYTtBQUFBLElBQ3BELGtCQUFrQixTQUFTLGVBQWUsaUJBQWlCO0FBQUEsSUFDM0QsZ0JBQWdCLFNBQVMsZUFBZSxpQkFBaUI7QUFBQSxJQUN6RCxjQUFjLFNBQVMsZUFBZSxlQUFlO0FBQUEsSUFDckQsY0FBYyxTQUFTLGVBQWUsZUFBZTtBQUFBLElBQ3JELG1CQUFtQixTQUFTLGVBQWUsaUJBQWlCO0FBQUEsSUFDNUQsbUJBQW1CLFNBQVMsZUFBZSxpQkFBaUI7QUFBQSxJQUM1RCxjQUFjLFNBQVMsZUFBZSxZQUFZO0FBQUEsSUFDbEQsYUFBYSxTQUFTLGVBQWUsV0FBVztBQUFBLElBQ2hELGFBQWEsU0FBUyxlQUFlLFdBQVc7QUFBQSxJQUNoRCxlQUFlLFNBQVMsZUFBZSxlQUFlO0FBQUEsSUFDdEQsY0FBYyxTQUFTLGVBQWUsY0FBYztBQUFBLElBQ3BELGVBQWUsU0FBUyxlQUFlLGdCQUFnQjtBQUFBLElBQ3ZELGVBQWUsU0FBUyxlQUFlLGdCQUFnQjtBQUFBLElBQ3ZELGNBQWMsU0FBUyxlQUFlLGVBQWU7QUFBQSxJQUNyRCxjQUFjLFNBQVMsZUFBZSxlQUFlO0FBQUE7QUFBQSxJQUdyRCxhQUFhLFNBQVMsZUFBZSxhQUFhO0FBQUEsSUFDbEQsV0FBVyxTQUFTLGVBQWUsV0FBVztBQUFBLElBQzlDLGFBQWEsU0FBUyxlQUFlLGFBQWE7QUFBQSxJQUNsRCxnQkFBZ0IsU0FBUyxlQUFlLGNBQWM7QUFBQSxJQUN0RCxlQUFlLFNBQVMsZUFBZSxhQUFhO0FBQUEsSUFDcEQsY0FBYyxTQUFTLGVBQWUsWUFBWTtBQUFBLElBQ2xELGFBQWEsU0FBUyxlQUFlLFdBQVc7QUFBQSxJQUNoRCxhQUFhLFNBQVMsZUFBZSxXQUFXO0FBQUEsSUFDaEQsZ0JBQWdCLFNBQVMsZUFBZSxjQUFjO0FBQUEsSUFDdEQsZ0JBQWdCLFNBQVMsZUFBZSxpQkFBaUI7QUFBQSxJQUN6RCxnQkFBZ0IsU0FBUyxlQUFlLGdCQUFnQjtBQUFBLElBQ3hELFVBQVUsU0FBUyxlQUFlLFFBQVE7QUFBQSxJQUMxQyxpQkFBaUIsU0FBUyxlQUFlLGVBQWU7QUFBQSxJQUN4RCxXQUFXLFNBQVMsZUFBZSxXQUFXO0FBQUEsSUFFdEQsWUFBWSxLQUF3QixPQUF3QjtBQUMxRCxXQUFLLE1BQU07QUFDWCxXQUFLLFFBQVE7QUFDYixXQUFLLFdBQVc7QUFDaEIsV0FBSyxZQUFZO0FBQ2pCLFdBQUssT0FBTyxLQUFLLElBQUksWUFBWSxDQUFDO0FBQUEsSUFDcEM7QUFBQSxJQUVPLGlCQUF1QjtBQUM1QixXQUFLLFNBQVMsV0FBVztBQUN6QixXQUFLLFNBQVMsY0FBYztBQUFBLElBQzlCO0FBQUEsSUFFUSxhQUFtQjtBQUV6QixZQUFNLFNBQVMsTUFBTTtBQUNuQixZQUFJLEtBQUssU0FBUyxTQUFVO0FBQzVCLGFBQUssTUFBTSxrQkFBa0I7QUFDN0IsYUFBSyxNQUFNLFlBQVk7QUFDdkIsYUFBSyxJQUFJLFVBQVU7QUFDbkIsYUFBSyxPQUFPLEtBQUssSUFBSSxZQUFZLENBQUM7QUFBQSxNQUNwQztBQUNBLFdBQUssU0FBUyxpQkFBaUIsU0FBUyxNQUFNO0FBRzlDLFdBQUssU0FBUyxpQkFBaUIsU0FBUyxNQUFNO0FBQzVDLGFBQUssTUFBTSxrQkFBa0I7QUFDN0IsYUFBSyxNQUFNLFVBQVU7QUFDckIsYUFBSyxJQUFJLFlBQVksS0FBSyxJQUFJLGNBQWMsSUFBSSxJQUFJO0FBQ3BELGFBQUssU0FBUyxjQUFjLEdBQUcsS0FBSyxJQUFJLFNBQVM7QUFDakQsYUFBSyxTQUFTLFVBQVUsT0FBTyxVQUFVLEtBQUssSUFBSSxZQUFZLENBQUM7QUFBQSxNQUNqRSxDQUFDO0FBRUQsV0FBSyxTQUFTLGlCQUFpQixTQUFTLE1BQU07QUFDNUMsYUFBSyxNQUFNLGtCQUFrQjtBQUM3QixhQUFLLE1BQU0sVUFBVTtBQUNyQixhQUFLLElBQUksU0FBUyxDQUFDLEtBQUssSUFBSTtBQUM1QixhQUFLLFNBQVMsY0FBYyxLQUFLLElBQUksU0FBUyxTQUFTO0FBQ3ZELGFBQUssU0FBUyxVQUFVLE9BQU8sVUFBVSxLQUFLLElBQUksTUFBTTtBQUFBLE1BQzFELENBQUM7QUFFRCxXQUFLLFFBQVEsaUJBQWlCLFNBQVMsTUFBTTtBQUMzQyxhQUFLLE1BQU0sa0JBQWtCO0FBQzdCLGNBQU0sUUFBUSxLQUFLLE1BQU0sV0FBVztBQUNwQyxhQUFLLFFBQVEsY0FBYyxRQUFRLFVBQVU7QUFDN0MsYUFBSyxRQUFRLFVBQVUsT0FBTyxVQUFVLEtBQUs7QUFBQSxNQUMvQyxDQUFDO0FBRUQsV0FBSyxTQUFTLGlCQUFpQixTQUFTLE1BQU07QUFDNUMsYUFBSyxNQUFNLGtCQUFrQjtBQUM3QixhQUFLLE1BQU0sVUFBVTtBQUNyQixhQUFLLElBQUksV0FBVyxLQUFLLElBQUksYUFBYSxTQUFTO0FBQUEsTUFDckQsQ0FBQztBQUdELFlBQU0sVUFBVSxDQUFDLFNBQXVCO0FBQ3RDLGFBQUssTUFBTSxrQkFBa0I7QUFDN0IsY0FBTSxLQUFLLEtBQUssSUFBSSxnQkFBZ0IsS0FBSyxJQUFJLG9CQUFvQixJQUFJO0FBQ3JFLFlBQUksR0FBSSxNQUFLLE1BQU0sWUFBWTtBQUFBLFlBQzFCLE1BQUssTUFBTSxVQUFVO0FBQzFCLGFBQUssT0FBTyxLQUFLLElBQUksWUFBWSxDQUFDO0FBQUEsTUFDcEM7QUFDQSxXQUFLLGNBQWMsaUJBQWlCLFNBQVMsTUFBTSxRQUFRLFFBQVEsQ0FBQztBQUNwRSxXQUFLLFlBQVksaUJBQWlCLFNBQVMsTUFBTSxRQUFRLGdCQUFnQixDQUFDO0FBQzFFLFdBQUssWUFBWSxpQkFBaUIsU0FBUyxNQUFNLFFBQVEsa0JBQWtCLENBQUM7QUFHNUUsWUFBTSxjQUFjLENBQUMsUUFBZ0I7QUFDbkMsYUFBSyxNQUFNLGtCQUFrQjtBQUM3QixhQUFLLE1BQU0sVUFBVTtBQUNyQixhQUFLLElBQUksa0JBQWtCLEtBQUssSUFBSSxvQkFBb0IsR0FBRztBQUMzRCxhQUFLLGdCQUFnQjtBQUFBLE1BQ3ZCO0FBQ0EsV0FBSyxhQUFhLGlCQUFpQixTQUFTLE1BQU0sWUFBWSxPQUFPLEtBQUssYUFBYSxLQUFLLENBQUMsQ0FBQztBQUM5RixXQUFLLGFBQWEsaUJBQWlCLFNBQVMsTUFBTTtBQUNoRCxjQUFNLElBQUksS0FBSyxJQUFJLFlBQVksS0FBSyxJQUFJLGtCQUFrQjtBQUMxRCxZQUFJLEVBQUcsYUFBWSxFQUFFLFNBQVMsQ0FBQztBQUFBLE1BQ2pDLENBQUM7QUFDRCxXQUFLLGFBQWEsaUJBQWlCLFNBQVMsTUFBTTtBQUNoRCxjQUFNLElBQUksS0FBSyxJQUFJLFlBQVksS0FBSyxJQUFJLGtCQUFrQjtBQUMxRCxZQUFJLEVBQUcsYUFBWSxFQUFFLFNBQVMsQ0FBQztBQUFBLE1BQ2pDLENBQUM7QUFHRCxZQUFNLGFBQWEsQ0FBQyxRQUFnQjtBQUNsQyxhQUFLLE1BQU0sa0JBQWtCO0FBQzdCLGFBQUssTUFBTSxVQUFVO0FBQ3JCLGFBQUssSUFBSSxpQkFBaUIsS0FBSyxJQUFJLG9CQUFvQixNQUFNLEdBQUc7QUFDaEUsYUFBSyxnQkFBZ0I7QUFBQSxNQUN2QjtBQUNBLFdBQUssWUFBWSxpQkFBaUIsU0FBUyxNQUFNLFdBQVcsT0FBTyxLQUFLLFlBQVksS0FBSyxDQUFDLENBQUM7QUFDM0YsV0FBSyxZQUFZLGlCQUFpQixTQUFTLE1BQU07QUFDL0MsY0FBTSxJQUFJLEtBQUssSUFBSSxZQUFZLEtBQUssSUFBSSxrQkFBa0I7QUFDMUQsWUFBSSxFQUFHLFlBQVcsS0FBSyxNQUFNLEVBQUUsVUFBVSxHQUFHLElBQUksQ0FBQztBQUFBLE1BQ25ELENBQUM7QUFDRCxXQUFLLFlBQVksaUJBQWlCLFNBQVMsTUFBTTtBQUMvQyxjQUFNLElBQUksS0FBSyxJQUFJLFlBQVksS0FBSyxJQUFJLGtCQUFrQjtBQUMxRCxZQUFJLEVBQUcsWUFBVyxLQUFLLE1BQU0sRUFBRSxVQUFVLEdBQUcsSUFBSSxDQUFDO0FBQUEsTUFDbkQsQ0FBQztBQUdELFdBQUssY0FBYyxpQkFBaUIsU0FBUyxNQUFNO0FBQ2pELGFBQUssTUFBTSxrQkFBa0I7QUFDN0IsYUFBSyxNQUFNLFlBQVk7QUFDdkIsY0FBTSxRQUFRLEtBQUssSUFBSSxjQUFjLEtBQUssUUFBUTtBQUNsRCxhQUFLLElBQUksV0FBVyxNQUFNLFNBQVM7QUFBQSxNQUNyQyxDQUFDO0FBRUQsV0FBSyxTQUFTLGlCQUFpQixTQUFTLE1BQU07QUFDNUMsYUFBSyxNQUFNLGtCQUFrQjtBQUM3QixhQUFLLE1BQU0sVUFBVTtBQUNyQixhQUFLLElBQUksV0FBVyxLQUFLLElBQUksYUFBYSxTQUFTO0FBQUEsTUFDckQsQ0FBQztBQUdELFdBQUssSUFBSSxPQUFPLEdBQUcsZ0JBQWdCLENBQUMsU0FBc0I7QUFDeEQsYUFBSyxZQUFZO0FBQ2pCLGFBQUssT0FBTyxJQUFJO0FBQUEsTUFDbEIsQ0FBQztBQUNELFdBQUssSUFBSSxPQUFPLEdBQUcsZ0JBQWdCLENBQUMsU0FBc0IsS0FBSyxPQUFPLElBQUksQ0FBQztBQUMzRSxXQUFLLElBQUksT0FBTyxHQUFHLGlCQUFpQixDQUFDLFNBQXNCO0FBQ3pELGFBQUssaUJBQWlCO0FBQ3RCLGFBQUssT0FBTyxJQUFJO0FBQUEsTUFDbEIsQ0FBQztBQUNELFdBQUssSUFBSSxPQUFPLEdBQUcsb0JBQW9CLE1BQU07QUFDM0MsYUFBSyxpQkFBaUI7QUFDdEIsYUFBSyxnQkFBZ0I7QUFBQSxNQUN2QixDQUFDO0FBQ0QsV0FBSyxJQUFJLE9BQU8sR0FBRyxRQUFRLENBQUMsU0FBc0IsS0FBSyxPQUFPLElBQUksQ0FBQztBQUVuRSxXQUFLLElBQUksT0FBTyxHQUFHLGFBQWEsTUFBTSxLQUFLLE1BQU0sY0FBYyxDQUFDO0FBQ2hFLFdBQUssSUFBSSxPQUFPLEdBQUcsY0FBYyxNQUFNLEtBQUssTUFBTSxhQUFhLENBQUM7QUFDaEUsV0FBSyxJQUFJLE9BQU8sR0FBRyxZQUFZLE1BQU0sS0FBSyxNQUFNLGFBQWEsQ0FBQztBQUM5RCxXQUFLLElBQUksT0FBTyxHQUFHLGVBQWUsQ0FBQyxTQUFzQjtBQUN2RCxhQUFLLE1BQU0sVUFBVTtBQUNyQixhQUFLLE9BQU8sSUFBSTtBQUFBLE1BQ2xCLENBQUM7QUFDRCxXQUFLLElBQUksT0FBTyxHQUFHLFlBQVksQ0FBQyxTQUFzQjtBQUNwRCxhQUFLLE1BQU0sYUFBYTtBQUN4QixhQUFLLE9BQU8sSUFBSTtBQUFBLE1BQ2xCLENBQUM7QUFHRCxhQUFPLGlCQUFpQixXQUFXLENBQUMsTUFBTTtBQUN4QyxZQUFJLEtBQUssSUFBSSxXQUFXLFlBQVksRUFBRSxRQUFRLFdBQVcsRUFBRSxRQUFRLE1BQU07QUFDdkUsWUFBRSxlQUFlO0FBQ2pCLGlCQUFPO0FBQ1A7QUFBQSxRQUNGO0FBQ0EsWUFBSSxLQUFLLElBQUksV0FBVyxVQUFXO0FBRW5DLGNBQU0sTUFBTSxPQUFPLEVBQUUsR0FBRyxJQUFJO0FBQzVCLFlBQUksT0FBTyxLQUFLLE1BQU0sS0FBSyxJQUFJLFVBQVUsUUFBUTtBQUMvQyxlQUFLLE1BQU0sa0JBQWtCO0FBQzdCLGVBQUssTUFBTSxVQUFVO0FBQ3JCLGVBQUssSUFBSSxlQUFlLEtBQUssSUFBSSxVQUFVLEdBQUcsRUFBRSxFQUFFO0FBQ2xEO0FBQUEsUUFDRjtBQUVBLGNBQU0sSUFBSSxLQUFLLElBQUksWUFBWSxLQUFLLElBQUksa0JBQWtCO0FBQzFELFlBQUksRUFBRSxRQUFRLGVBQWUsRUFBRSxRQUFRLE9BQU8sRUFBRSxRQUFRLEtBQUs7QUFDM0QsY0FBSSxLQUFLLEVBQUUsU0FBUyxTQUFVLGFBQVksRUFBRSxTQUFTLENBQUM7QUFBQSxRQUN4RCxXQUFXLEVBQUUsUUFBUSxnQkFBZ0IsRUFBRSxRQUFRLE9BQU8sRUFBRSxRQUFRLEtBQUs7QUFDbkUsY0FBSSxLQUFLLEVBQUUsU0FBUyxTQUFVLGFBQVksRUFBRSxTQUFTLENBQUM7QUFBQSxRQUN4RCxXQUFXLEVBQUUsUUFBUSxhQUFhLEVBQUUsUUFBUSxPQUFPLEVBQUUsUUFBUSxLQUFLO0FBQ2hFLGNBQUksS0FBSyxFQUFFLFNBQVMsU0FBVSxZQUFXLEtBQUssTUFBTSxFQUFFLFVBQVUsR0FBRyxJQUFJLENBQUM7QUFBQSxRQUMxRSxXQUFXLEVBQUUsUUFBUSxlQUFlLEVBQUUsUUFBUSxPQUFPLEVBQUUsUUFBUSxLQUFLO0FBQ2xFLGNBQUksS0FBSyxFQUFFLFNBQVMsU0FBVSxZQUFXLEtBQUssTUFBTSxFQUFFLFVBQVUsR0FBRyxJQUFJLENBQUM7QUFBQSxRQUMxRSxXQUFXLEVBQUUsUUFBUSxLQUFLO0FBQ3hCLFlBQUUsZUFBZTtBQUNqQixlQUFLLFNBQVMsTUFBTTtBQUFBLFFBQ3RCLFdBQVcsRUFBRSxRQUFRLE9BQU8sRUFBRSxRQUFRLEtBQUs7QUFDekMsZUFBSyxRQUFRLE1BQU07QUFBQSxRQUNyQjtBQUFBLE1BQ0YsQ0FBQztBQUFBLElBQ0g7QUFBQSxJQUVRLGNBQW9CO0FBQzFCLFdBQUssY0FBYyxZQUFZO0FBQy9CLGlCQUFXLEtBQUssS0FBSyxJQUFJLFdBQVc7QUFDbEMsY0FBTSxNQUFNLFNBQVMsY0FBYyxRQUFRO0FBQzNDLFlBQUksWUFBWTtBQUNoQixZQUFJLFFBQVEsTUFBTSxFQUFFO0FBQ3BCLFlBQUksWUFBWSx5Q0FBeUMsRUFBRSxFQUFFO0FBQzdELFlBQUksaUJBQWlCLFNBQVMsTUFBTTtBQUNsQyxlQUFLLE1BQU0sa0JBQWtCO0FBQzdCLGVBQUssTUFBTSxVQUFVO0FBQ3JCLGVBQUssSUFBSSxlQUFlLEVBQUUsRUFBRTtBQUFBLFFBQzlCLENBQUM7QUFDRCxhQUFLLGNBQWMsWUFBWSxHQUFHO0FBQUEsTUFDcEM7QUFFQSxXQUFLLGFBQWEsWUFBWTtBQUM5QixpQkFBVyxPQUFPLEtBQUssSUFBSSxVQUFVO0FBQ25DLGNBQU0sTUFBTSxTQUFTLGNBQWMsUUFBUTtBQUMzQyxZQUFJLFlBQVk7QUFDaEIsWUFBSSxRQUFRLFFBQVEsSUFBSTtBQUN4QixZQUFJLGNBQWMsSUFBSTtBQUN0QixZQUFJLGlCQUFpQixTQUFTLE1BQU07QUFDbEMsZUFBSyxNQUFNLGtCQUFrQjtBQUM3QixnQkFBTSxLQUFLLEtBQUssSUFBSSxjQUFjLElBQUksRUFBRTtBQUN4QyxjQUFJLEdBQUksTUFBSyxNQUFNLFlBQVk7QUFBQSxjQUMxQixNQUFLLE1BQU0sVUFBVTtBQUFBLFFBQzVCLENBQUM7QUFDRCxhQUFLLGFBQWEsWUFBWSxHQUFHO0FBQUEsTUFDbkM7QUFFQSxXQUFLLGlCQUFpQjtBQUFBLElBQ3hCO0FBQUEsSUFFUSxtQkFBeUI7QUFDL0IsWUFBTSxRQUFRLEtBQUssY0FBYyxpQkFBb0MsWUFBWTtBQUNqRixZQUFNLFFBQVEsQ0FBQyxRQUFRO0FBQ3JCLGNBQU0sSUFBSSxLQUFLLElBQUksWUFBWSxJQUFJLFFBQVEsR0FBSTtBQUMvQyxZQUFJLENBQUMsRUFBRztBQUNSLFlBQUksVUFBVSxPQUFPLFlBQVksRUFBRSxPQUFPLEtBQUssSUFBSSxrQkFBa0I7QUFDckUsY0FBTSxNQUFNLElBQUksY0FBYyxhQUFhO0FBQzNDLFlBQUksS0FBSztBQUNQLGNBQUksVUFBVSxPQUFPLFVBQVUsRUFBRSxVQUFVO0FBQzNDLGNBQUksVUFBVSxPQUFPLFFBQVEsQ0FBQyxFQUFFLGVBQWUsRUFBRSxnQkFBZ0IsRUFBRSxjQUFjLEVBQUU7QUFBQSxRQUNyRjtBQUFBLE1BQ0YsQ0FBQztBQUVELFlBQU0sUUFBUSxLQUFLLGFBQWEsaUJBQW9DLGNBQWM7QUFDbEYsWUFBTSxRQUFRLENBQUMsUUFBUTtBQUNyQixjQUFNLE1BQU0sS0FBSyxJQUFJLFNBQVMsS0FBSyxDQUFDLE1BQU0sRUFBRSxPQUFPLElBQUksUUFBUSxLQUFLO0FBQ3BFLFlBQUksQ0FBQyxJQUFLO0FBQ1YsWUFBSSxVQUFVLE9BQU8sVUFBVSxJQUFJLE9BQU87QUFDMUMsWUFBSSxjQUFjLElBQUksVUFBVSxHQUFHLElBQUksS0FBSyxRQUFRLElBQUk7QUFBQSxNQUMxRCxDQUFDO0FBQUEsSUFDSDtBQUFBLElBRVEsT0FBTyxNQUF5QjtBQUN0QyxZQUFNLFlBQVksS0FBSyxXQUFXO0FBQ2xDLFdBQUssV0FBVyxVQUFVLE9BQU8sVUFBVSxLQUFLLFdBQVcsT0FBTztBQUNsRSxXQUFLLFdBQVcsVUFBVSxPQUFPLFVBQVUsS0FBSyxXQUFXLE9BQU87QUFDbEUsV0FBSyxjQUFjLFVBQVUsT0FBTyxVQUFVLEtBQUssV0FBVyxVQUFVO0FBRXhFLFdBQUssT0FBTyxVQUFVLE9BQU8sVUFBVSxLQUFLLFdBQVcsT0FBTztBQUM5RCxXQUFLLFVBQVUsVUFBVSxPQUFPLFVBQVUsQ0FBQyxTQUFTO0FBQ3BELFdBQUssWUFBWSxVQUFVLE9BQU8sVUFBVSxDQUFDLGFBQWEsS0FBSyxrQkFBa0IsQ0FBQztBQUdsRixXQUFLLFlBQVksY0FBYyxLQUFLLElBQUksT0FBTztBQUMvQyxXQUFLLGFBQWEsY0FBYyxLQUFLO0FBQ3JDLFdBQUssTUFBTSxjQUFjLEtBQUssSUFBSSxlQUFlO0FBQ2pELFdBQUssTUFBTSxZQUFZLGNBQWMsS0FBSyxPQUFPLEtBQUssWUFBWSxTQUFTLEtBQUssT0FBTyxLQUFLLFlBQVksT0FBTyxTQUFTLEVBQUU7QUFDMUgsV0FBSyxZQUFZLGNBQWMsUUFBUSxLQUFLLFVBQVUsZUFBZSxDQUFDO0FBRXRFLFdBQUssTUFBTSxjQUFjLEtBQUssY0FBYyxRQUFRLENBQUM7QUFDckQsV0FBSyxXQUFXLGNBQWMsT0FBTyxLQUFLLFdBQVc7QUFFckQsV0FBSyxTQUFTLGNBQWMsR0FBRyxLQUFLLE1BQU07QUFDMUMsV0FBSyxTQUFTLFlBQVksY0FBYyxLQUFLLFVBQVUsS0FBSyxlQUFlLFNBQVMsS0FBSyxVQUFVLEtBQUssU0FBUyxRQUFRO0FBQ3pILFdBQUssZUFBZSxjQUFjLE9BQU8sS0FBSyxZQUFZO0FBRTFELFdBQUssVUFBVSxjQUFjLEdBQUcsS0FBSyxpQkFBaUI7QUFDdEQsV0FBSyxXQUFXLE1BQU0sUUFBUSxHQUFHLEtBQUssaUJBQWlCO0FBRXZELFVBQUksS0FBSyxXQUFXLFNBQVM7QUFDM0IsY0FBTSxVQUFVLEtBQUssZUFBZSxLQUFLLGNBQWM7QUFDdkQsYUFBSyxjQUFjLGNBQWMsVUFBVSx5QkFBeUI7QUFDcEUsYUFBSyxhQUFhLGNBQWMsVUFBVSwwQkFBMEIsR0FBRyxLQUFLLFdBQVcsWUFBWSxDQUFDO0FBQ3BHLGFBQUssWUFBWSxjQUFjLFVBQzNCLHdHQUNBO0FBQ0osYUFBSyxXQUFXLGNBQWMsS0FBSyxRQUFRLGVBQWU7QUFDMUQsYUFBSyxXQUFXLGNBQWMsS0FBSyxjQUFjLFFBQVEsQ0FBQztBQUMxRCxhQUFLLGNBQWMsY0FBYyxHQUFHLEtBQUssTUFBTTtBQUMvQyxhQUFLLGNBQWMsY0FBYyxVQUFVLHlCQUF5QjtBQUFBLE1BQ3RFLFdBQVcsS0FBSyxXQUFXLFlBQVk7QUFDckMsYUFBSyxRQUFRLGNBQWMsS0FBSyxRQUFRLGVBQWU7QUFDdkQsYUFBSyxlQUFlLGNBQWMsS0FBSyx3QkFBd0I7QUFBQSxNQUNqRTtBQUVBLFdBQUssaUJBQWlCO0FBQ3RCLFdBQUssZ0JBQWdCO0FBQUEsSUFDdkI7QUFBQSxJQUVRLGtCQUF3QjtBQUM5QixZQUFNLElBQUksS0FBSyxJQUFJLFlBQVksS0FBSyxJQUFJLGtCQUFrQjtBQUMxRCxVQUFJLENBQUMsRUFBRztBQUVSLFdBQUssWUFBWSxjQUFjLEVBQUU7QUFDakMsVUFBSSxFQUFFLFlBQVk7QUFDaEIsYUFBSyxhQUFhLGNBQWM7QUFDaEMsYUFBSyxhQUFhLFlBQVk7QUFBQSxNQUNoQyxXQUFXLEVBQUUsY0FBYztBQUN6QixhQUFLLGFBQWEsY0FBYztBQUNoQyxhQUFLLGFBQWEsWUFBWTtBQUFBLE1BQ2hDLE9BQU87QUFDTCxhQUFLLGFBQWEsY0FBYztBQUNoQyxhQUFLLGFBQWEsWUFBWTtBQUFBLE1BQ2hDO0FBRUEsV0FBSyxZQUFZLGNBQWMsR0FBRyxFQUFFLFVBQVUsTUFBTSxLQUFLLElBQUksT0FBTyxpQkFBaUI7QUFDckYsV0FBSyxVQUFVLGNBQWMsRUFBRSxjQUFjLFFBQVEsQ0FBQztBQUN0RCxZQUFNLFNBQVMsS0FBSyxJQUFJLE9BQU8sY0FBYyxLQUFLLElBQUksZ0JBQWdCO0FBQ3RFLFlBQU0sU0FBUyxLQUFLLElBQUksT0FBTyxpQkFBaUIsS0FBSyxJQUFJLG1CQUFtQjtBQUM1RSxXQUFLLGFBQWEsY0FBYyxHQUFHLE1BQU0sYUFBVSxNQUFNO0FBRXpELFlBQU0sV0FBVyxFQUFFLFNBQVM7QUFDNUIsV0FBSyxnQkFBZ0IsY0FDbkIsRUFBRSxTQUFTLFdBQVcsZUFBZSxFQUFFLFNBQVMsbUJBQW1CLGVBQWU7QUFFcEYsWUFBTSxZQUFZLENBQUMsWUFBWSxTQUFTO0FBQ3hDLFdBQUssY0FBYyxVQUFVLE9BQU8sVUFBVSxFQUFFLFNBQVMsUUFBUTtBQUNqRSxXQUFLLFlBQVksVUFBVSxPQUFPLFVBQVUsRUFBRSxTQUFTLGdCQUFnQjtBQUN2RSxXQUFLLFlBQVksVUFBVSxPQUFPLFVBQVUsRUFBRSxTQUFTLGtCQUFrQjtBQUN6RSxXQUFLLFlBQVksV0FBVyxDQUFDO0FBQzdCLFdBQUssWUFBWSxXQUFXLENBQUM7QUFFN0IsV0FBSyxpQkFBaUIsVUFBVSxPQUFPLFVBQVUsQ0FBQyxRQUFRO0FBQzFELFdBQUssaUJBQWlCLFVBQVUsT0FBTyxVQUFVLFFBQVE7QUFFekQsVUFBSSxVQUFVO0FBQ1osYUFBSyxhQUFhLE1BQU0sT0FBTyxLQUFLLElBQUksT0FBTyxnQkFBZ0IsQ0FBQztBQUNoRSxhQUFLLGFBQWEsUUFBUSxPQUFPLEVBQUUsTUFBTTtBQUN6QyxhQUFLLFlBQVksY0FBYyxHQUFHLEVBQUUsTUFBTSxPQUFPLEtBQUssSUFBSSxPQUFPLGFBQWE7QUFFOUUsY0FBTSxRQUFRLEtBQUssTUFBTSxFQUFFLFVBQVUsR0FBRztBQUN4QyxhQUFLLFlBQVksUUFBUSxPQUFPLEtBQUs7QUFDckMsYUFBSyxXQUFXLGNBQWMsR0FBRyxLQUFLLFdBQVcsTUFBTSxLQUFLO0FBQzVELGFBQUssV0FBVyxjQUFjLEVBQUU7QUFBQSxNQUNsQztBQUFBLElBQ0Y7QUFBQSxFQUNGOzs7QUM5WUEsc0JBQW1CO0FBS1osTUFBTSxlQUFOLGNBQTJCLGNBQUFDLFFBQU8sTUFBTTtBQUFBLElBQ3JDO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUVBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUVBLGlCQUFpQixvQkFBSSxJQUFzQztBQUFBLElBQzNELGlCQUFpQixvQkFBSSxJQUFzQztBQUFBLElBQzNELGlCQUFpQixvQkFBSSxJQUFxQztBQUFBLElBQzFELGFBQWEsb0JBQUksSUFBcUM7QUFBQSxJQUN0RCxXQUFzQyxDQUFDO0FBQUEsSUFFdkMsb0JBQW1DO0FBQUEsSUFDbkMsbUJBQWtDO0FBQUEsSUFDbEM7QUFBQSxJQUNBO0FBQUEsSUFFUixjQUFjO0FBQ1osWUFBTSxFQUFFLEtBQUssZUFBZSxDQUFDO0FBQUEsSUFDL0I7QUFBQSxJQUVPLFlBQVksS0FBd0IsT0FBd0IsU0FBNEI7QUFDN0YsV0FBSyxNQUFNO0FBQ1gsV0FBSyxRQUFRO0FBQ2IsV0FBSyxrQkFBa0I7QUFBQSxJQUN6QjtBQUFBLElBRU8sVUFBZ0I7QUFDckIsV0FBSyxLQUFLLE1BQU0sZ0JBQWdCLHFDQUFxQztBQUNyRSxXQUFLLEtBQUssTUFBTSxhQUFhLDhCQUE4QjtBQUMzRCxXQUFLLEtBQUssTUFBTSxlQUFlLGdDQUFnQztBQUMvRCxXQUFLLEtBQUssTUFBTSxlQUFlLGdDQUFnQztBQUMvRCxXQUFLLEtBQUssTUFBTSxvQkFBb0IscUNBQXFDO0FBQUEsSUFDM0U7QUFBQSxJQUVPLFNBQWU7QUFDcEIsV0FBSyxRQUFRLEtBQUssbUJBQW1CLFNBQVM7QUFHOUMsV0FBSyxTQUFTLEtBQUssSUFDaEIsV0FBVyxHQUFHLEdBQUcsTUFBTSxNQUFNLGNBQWMsRUFDM0MsVUFBVSxLQUFLLEdBQUcsRUFDbEIsU0FBUyxJQUFJLEVBQ2IsU0FBUyxDQUFDO0FBRWIsV0FBSyxlQUFlLEtBQUssSUFBSSxTQUFTLEVBQUUsU0FBUyxDQUFDO0FBQ2xELFdBQUssa0JBQWtCLEtBQUssSUFBSSxTQUFTLEVBQUUsU0FBUyxDQUFDO0FBRXJELFdBQUsscUJBQXFCO0FBRTFCLFdBQUssc0JBQXNCLE1BQU07QUFDL0IsYUFBSyxxQkFBcUI7QUFDMUIsYUFBSyxtQkFBbUI7QUFBQSxNQUMxQjtBQUNBLFdBQUssSUFBSSxPQUFPLEdBQUcsZ0JBQWdCLEtBQUssbUJBQW1CO0FBRTNELFdBQUssZ0JBQWdCLE1BQU0sS0FBSyxtQkFBbUI7QUFDbkQsV0FBSyxNQUFNLEdBQUcsVUFBVSxLQUFLLGFBQWE7QUFDMUMsV0FBSyxtQkFBbUI7QUFFeEIsV0FBSyxPQUFPLEtBQUssWUFBWSxNQUFNO0FBQ2pDLFlBQUksS0FBSyxxQkFBcUI7QUFDNUIsZUFBSyxJQUFJLE9BQU8sSUFBSSxnQkFBZ0IsS0FBSyxtQkFBbUI7QUFBQSxRQUM5RDtBQUNBLFlBQUksS0FBSyxlQUFlO0FBQ3RCLGVBQUssTUFBTSxJQUFJLFVBQVUsS0FBSyxhQUFhO0FBQUEsUUFDN0M7QUFDQSxhQUFLLHFCQUFxQjtBQUFBLE1BQzVCLENBQUM7QUFFRCxVQUFJLEtBQUssaUJBQWlCO0FBQ3hCLGFBQUssZ0JBQWdCO0FBQUEsTUFDdkI7QUFBQSxJQUNGO0FBQUEsSUFFUSx1QkFBNkI7QUFDbkMsaUJBQVcsS0FBSyxLQUFLLGVBQWUsT0FBTyxFQUFHLEdBQUUsUUFBUTtBQUN4RCxXQUFLLGVBQWUsTUFBTTtBQUMxQixpQkFBVyxLQUFLLEtBQUssZUFBZSxPQUFPLEVBQUcsR0FBRSxRQUFRO0FBQ3hELFdBQUssZUFBZSxNQUFNO0FBQzFCLGlCQUFXLEtBQUssS0FBSyxlQUFlLE9BQU8sRUFBRyxHQUFFLFFBQVE7QUFDeEQsV0FBSyxlQUFlLE1BQU07QUFDMUIsaUJBQVcsS0FBSyxLQUFLLFdBQVcsT0FBTyxFQUFHLEdBQUUsUUFBUTtBQUNwRCxXQUFLLFdBQVcsTUFBTTtBQUN0QixpQkFBVyxLQUFLLEtBQUssU0FBVSxHQUFFLFFBQVE7QUFDekMsV0FBSyxXQUFXLENBQUM7QUFBQSxJQUNuQjtBQUFBLElBRVEsdUJBQTZCO0FBQ25DLFdBQUsscUJBQXFCO0FBRTFCLFlBQU0sSUFBSSxLQUFLLElBQUksT0FBTztBQUMxQixZQUFNLElBQUksS0FBSyxJQUFJLE9BQU87QUFDMUIsV0FBSyxPQUFPLFlBQVksSUFBSSxHQUFHLElBQUksQ0FBQztBQUNwQyxXQUFLLE9BQU8sUUFBUSxJQUFJLEtBQUssSUFBSSxHQUFHO0FBR3BDLGlCQUFXLE9BQU8sS0FBSyxJQUFJLFVBQVU7QUFDbkMsY0FBTSxNQUFNLElBQUksS0FBSyxJQUFJLE1BQU07QUFDL0IsY0FBTSxNQUFNLElBQUksS0FBSyxJQUFJLE1BQU07QUFDL0IsY0FBTSxNQUFNLEtBQUssSUFBSSxJQUFJLEtBQUssTUFBTSxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksS0FBSyxJQUFJLEVBQUUsSUFBSSxHQUFHO0FBQzNFLGNBQU0sT0FBTyxLQUFLLElBQ2YsS0FBSyxJQUFJLElBQUksSUFBSSxTQUFTLE1BQU0sTUFBTSxJQUFJLElBQUksU0FBUyxNQUFNLEtBQUssR0FBRyxFQUNyRSxlQUFlLEVBQUUsZUFBZSxLQUFLLENBQUMsRUFDdEMsU0FBUyxFQUFFO0FBRWQsYUFBSyxHQUFHLGVBQWUsTUFBTTtBQUMzQixlQUFLLG1CQUFtQixJQUFJO0FBQUEsUUFDOUIsQ0FBQztBQUNELGFBQUssR0FBRyxjQUFjLE1BQU07QUFDMUIsY0FBSSxLQUFLLHFCQUFxQixJQUFJLEdBQUksTUFBSyxtQkFBbUI7QUFBQSxRQUNoRSxDQUFDO0FBQ0QsYUFBSyxHQUFHLGVBQWUsTUFBTTtBQUMzQixjQUFJLEtBQUssSUFBSSxXQUFXLFVBQVc7QUFDbkMsZUFBSyxNQUFNLGtCQUFrQjtBQUM3QixnQkFBTSxVQUFVLEtBQUssSUFBSSxjQUFjLElBQUksRUFBRTtBQUM3QyxjQUFJLFFBQVMsTUFBSyxNQUFNLFlBQVk7QUFBQSxjQUMvQixNQUFLLE1BQU0sVUFBVTtBQUFBLFFBQzVCLENBQUM7QUFDRCxhQUFLLFNBQVMsS0FBSyxJQUFJO0FBQUEsTUFDekI7QUFHQSxpQkFBVyxLQUFLLEtBQUssSUFBSSxXQUFXO0FBQ2xDLGNBQU0sT0FBTyxLQUFLLElBQ2YsS0FBSyxFQUFFLEdBQUcsRUFBRSxHQUFHLElBQUksRUFBRSxFQUNyQixlQUFlLEVBQUUsZUFBZSxLQUFLLENBQUMsRUFDdEMsU0FBUyxFQUFFO0FBRWQsYUFBSyxHQUFHLGVBQWUsTUFBTTtBQUMzQixlQUFLLG9CQUFvQixFQUFFO0FBQUEsUUFDN0IsQ0FBQztBQUNELGFBQUssR0FBRyxjQUFjLE1BQU07QUFDMUIsY0FBSSxLQUFLLHNCQUFzQixFQUFFLEdBQUksTUFBSyxvQkFBb0I7QUFBQSxRQUNoRSxDQUFDO0FBQ0QsYUFBSyxHQUFHLGVBQWUsTUFBTTtBQUMzQixjQUFJLEtBQUssSUFBSSxXQUFXLFVBQVc7QUFDbkMsZUFBSyxNQUFNLGtCQUFrQjtBQUM3QixlQUFLLE1BQU0sVUFBVTtBQUNyQixlQUFLLElBQUksZUFBZSxFQUFFLEVBQUU7QUFBQSxRQUM5QixDQUFDO0FBQ0QsYUFBSyxTQUFTLEtBQUssSUFBSTtBQUV2QixjQUFNLFFBQVEsS0FBSyxJQUNoQixLQUFLLEVBQUUsR0FBRyxFQUFFLElBQUksSUFBSSxFQUFFLElBQUk7QUFBQSxVQUN6QixZQUFZO0FBQUEsVUFDWixVQUFVO0FBQUEsVUFDVixPQUFPO0FBQUEsVUFDUCxpQkFBaUI7QUFBQSxVQUNqQixTQUFTLEVBQUUsR0FBRyxHQUFHLEdBQUcsRUFBRTtBQUFBLFFBQ3hCLENBQUMsRUFDQSxVQUFVLEtBQUssR0FBRyxFQUNsQixTQUFTLEVBQUU7QUFDZCxhQUFLLGVBQWUsSUFBSSxFQUFFLElBQUksS0FBSztBQUVuQyxjQUFNLE9BQU8sS0FBSyxJQUNmLE1BQU0sRUFBRSxHQUFHLEVBQUUsSUFBSSxHQUFHLGtCQUFrQixFQUN0QyxlQUFlLElBQUksRUFBRSxFQUNyQixTQUFTLEVBQUUsRUFDWCxXQUFXLEtBQUs7QUFDbkIsYUFBSyxlQUFlLElBQUksRUFBRSxJQUFJLElBQUk7QUFBQSxNQUNwQztBQUVBLFdBQUssZ0JBQWdCO0FBQUEsSUFDdkI7QUFBQSxJQUVPLHFCQUEyQjtBQUNoQyxZQUFNLE1BQU0sS0FBSyxTQUFTO0FBQzFCLFVBQUksQ0FBQyxPQUFPLENBQUMsS0FBSyxJQUFLO0FBRXZCLFlBQU0sS0FBSyxLQUFLLE1BQU07QUFDdEIsWUFBTSxLQUFLLEtBQUssTUFBTTtBQUN0QixZQUFNLFNBQVMsS0FBSyxJQUFJLE9BQU87QUFDL0IsWUFBTSxTQUFTLEtBQUssSUFBSSxPQUFPO0FBRy9CLFlBQU0sU0FBUyxLQUFLLE1BQU0sS0FBSztBQUMvQixZQUFNLFlBQVksS0FBSyxNQUFNLE1BQU07QUFDbkMsWUFBTSxVQUFVLEtBQUssTUFBTSxLQUFLO0FBRWhDLFlBQU0sU0FBUyxLQUFLLElBQUksS0FBSyxLQUFLLFVBQVUsQ0FBQztBQUM3QyxZQUFNLFNBQVMsS0FBSyxJQUFJLEtBQUssS0FBSyxTQUFTLFNBQVM7QUFDcEQsWUFBTSxPQUFPLEtBQUssSUFBSSxTQUFTLFFBQVEsU0FBUyxRQUFRLElBQUk7QUFFNUQsVUFBSSxRQUFRLElBQUk7QUFFaEIsWUFBTSxnQkFBZ0IsWUFBWSxXQUFXLElBQUk7QUFDakQsVUFBSSxTQUFTLFNBQVMsR0FBRyxTQUFTLElBQUksWUFBWTtBQUFBLElBQ3BEO0FBQUEsSUFFTyxPQUFPLE9BQWUsT0FBcUI7QUFDaEQsVUFBSSxDQUFDLEtBQUssSUFBSztBQUNmLFdBQUssSUFBSSxLQUFLLFFBQVEsR0FBSTtBQUMxQixXQUFLLGdCQUFnQjtBQUNyQixXQUFLLG1CQUFtQjtBQUN4QixXQUFLLG1CQUFtQjtBQUN4QixXQUFLLGVBQWU7QUFBQSxJQUN0QjtBQUFBLElBRVEsa0JBQXdCO0FBQzlCLFlBQU0sSUFBSSxLQUFLO0FBQ2YsUUFBRSxNQUFNO0FBRVIsWUFBTSxJQUFJLEtBQUssSUFBSSxPQUFPO0FBQzFCLFlBQU0sSUFBSSxLQUFLLElBQUksT0FBTztBQUcxQixZQUFNLFNBQVMsb0JBQUksSUFBWTtBQUMvQixpQkFBVyxLQUFLLEtBQUssSUFBSSxXQUFXO0FBQ2xDLFlBQUksT0FBTyxJQUFJLEVBQUUsQ0FBQyxFQUFHO0FBQ3JCLGVBQU8sSUFBSSxFQUFFLENBQUM7QUFHZCxVQUFFLFVBQVUsU0FBVSxJQUFJO0FBQzFCLFVBQUUsU0FBUyxFQUFFLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxHQUFHO0FBR3JDLFVBQUUsVUFBVSxHQUFHLFNBQVUsR0FBRztBQUM1QixVQUFFLFlBQVksRUFBRSxJQUFJLElBQUksS0FBSyxFQUFFLElBQUksSUFBSSxJQUFJLEVBQUU7QUFDN0MsVUFBRSxZQUFZLEVBQUUsSUFBSSxJQUFJLEtBQUssRUFBRSxJQUFJLElBQUksSUFBSSxFQUFFO0FBRzdDLFVBQUUsVUFBVSxLQUFLLFNBQVUsSUFBSTtBQUMvQixpQkFBUyxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksS0FBSyxJQUFJO0FBQ3JDLFlBQUUsWUFBWSxFQUFFLEdBQUcsR0FBRyxFQUFFLEdBQUcsSUFBSSxFQUFFO0FBQUEsUUFDbkM7QUFBQSxNQUNGO0FBR0EsaUJBQVcsS0FBSyxLQUFLLElBQUksT0FBTyxXQUFXO0FBRXpDLFVBQUUsVUFBVSxTQUFVLElBQUk7QUFDMUIsVUFBRSxTQUFTLEtBQUssRUFBRSxRQUFRLElBQUksSUFBSSxLQUFLLEVBQUU7QUFHekMsVUFBRSxVQUFVLEdBQUcsU0FBVSxJQUFJO0FBQzdCLFVBQUUsWUFBWSxLQUFLLEVBQUUsUUFBUSxJQUFJLElBQUksSUFBSSxFQUFFLFFBQVEsRUFBRTtBQUNyRCxVQUFFLFlBQVksS0FBSyxFQUFFLFFBQVEsSUFBSSxJQUFJLElBQUksRUFBRSxRQUFRLEVBQUU7QUFHckQsVUFBRSxVQUFVLEdBQUcsU0FBVSxHQUFHO0FBQzVCLFVBQUUsWUFBWSxLQUFLLEVBQUUsUUFBUSxJQUFJLElBQUksSUFBSSxFQUFFLFFBQVEsRUFBRTtBQUNyRCxVQUFFLFlBQVksS0FBSyxFQUFFLFFBQVEsSUFBSSxJQUFJLElBQUksRUFBRSxRQUFRLEVBQUU7QUFHckQsVUFBRSxVQUFVLEtBQUssVUFBVSxJQUFJO0FBQy9CLFVBQUUsWUFBWSxLQUFLLEVBQUUsUUFBUSxLQUFLLElBQUksSUFBSSxFQUFFLFFBQVEsR0FBRztBQUN2RCxVQUFFLFlBQVksS0FBSyxFQUFFLFFBQVEsS0FBSyxJQUFJLElBQUksRUFBRSxRQUFRLEdBQUc7QUFBQSxNQUN6RDtBQUdBLFlBQU0sYUFBYyxLQUFLLElBQUksVUFBVSxLQUFNO0FBQzdDLGlCQUFXLE9BQU8sS0FBSyxJQUFJLFVBQVU7QUFDbkMsY0FBTSxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxFQUFFLElBQUk7QUFDeEMsY0FBTSxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxFQUFFLElBQUk7QUFDeEMsY0FBTSxVQUFVLEtBQUsscUJBQXFCLElBQUk7QUFFOUMsWUFBSSxJQUFJLFNBQVM7QUFFZixZQUFFLFVBQVUsU0FBVSxJQUFJO0FBQzFCLFlBQUUsU0FBUyxNQUFNLElBQUksS0FBSyxJQUFJLE9BQU8sTUFBTSxFQUFFO0FBQzdDLFlBQUUsU0FBUyxNQUFNLElBQUksS0FBSyxJQUFJLE9BQU8sTUFBTSxFQUFFO0FBRTdDLFlBQUUsVUFBVSxHQUFHLFNBQVUsR0FBRztBQUM1QixZQUFFLFlBQVksTUFBTSxJQUFJLEtBQUssSUFBSSxNQUFNLElBQUksS0FBSyxFQUFFO0FBQ2xELFlBQUUsWUFBWSxNQUFNLElBQUksS0FBSyxJQUFJLE1BQU0sSUFBSSxLQUFLLEVBQUU7QUFHbEQsWUFBRSxVQUFVLEdBQUcsU0FBVSxHQUFHO0FBQzVCLG1CQUFTLElBQUksT0FBTyxZQUFZLElBQUksT0FBTyxJQUFJLEtBQUssSUFBSTtBQUV0RCxjQUFFLFlBQVksSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLEtBQUssRUFBRTtBQUNwRCxjQUFFLFlBQVksSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLEtBQUssRUFBRTtBQUFBLFVBQ3REO0FBQ0EsbUJBQVMsSUFBSSxPQUFPLFlBQVksSUFBSSxPQUFPLElBQUksS0FBSyxJQUFJO0FBRXRELGNBQUUsWUFBWSxJQUFJLEdBQUcsSUFBSSxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksS0FBSyxFQUFFO0FBQ3BELGNBQUUsWUFBWSxJQUFJLEdBQUcsSUFBSSxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksS0FBSyxFQUFFO0FBQUEsVUFDdEQ7QUFBQSxRQUNGLFdBQVcsU0FBUztBQUNsQixZQUFFLFVBQVUsU0FBVSxJQUFJO0FBQzFCLFlBQUUsU0FBUyxNQUFNLElBQUksS0FBSyxJQUFJLE9BQU8sTUFBTSxFQUFFO0FBQzdDLFlBQUUsU0FBUyxNQUFNLElBQUksS0FBSyxJQUFJLE9BQU8sTUFBTSxFQUFFO0FBQUEsUUFDL0M7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLElBRVEscUJBQTJCO0FBQ2pDLFlBQU0sSUFBSSxLQUFLO0FBQ2YsUUFBRSxNQUFNO0FBRVIsWUFBTSxJQUFJLEtBQUssSUFBSTtBQUduQixpQkFBVyxPQUFPLEtBQUssSUFBSSxVQUFVO0FBQ25DLGNBQU0sUUFBUSxLQUFLLElBQUksWUFBWSxJQUFJLE1BQU07QUFDN0MsY0FBTSxNQUFNLEtBQUssSUFBSSxZQUFZLElBQUksSUFBSTtBQUN6QyxZQUFJLENBQUMsU0FBUyxDQUFDLElBQUs7QUFFcEIsY0FBTSxjQUNILE1BQU0sU0FBUyxZQUFZLE1BQU0sVUFBVSxnQkFDM0MsSUFBSSxTQUFTLFlBQVksSUFBSSxVQUFVLGVBQ3hDLENBQUMsTUFBTSxjQUNQLENBQUMsSUFBSTtBQUVQLFlBQUksWUFBWTtBQUNkLGdCQUFNLFdBQVksSUFBSSxPQUFRO0FBQzlCLGdCQUFNLEtBQUssY0FBQUEsUUFBTyxLQUFLLE9BQU8sSUFBSSxLQUFLLElBQUksSUFBSSxLQUFLLElBQUksUUFBUTtBQUNoRSxZQUFFLFVBQVUsR0FBRyxTQUFVLElBQUk7QUFDN0IsWUFBRSxZQUFZLEtBQUssSUFBSSxJQUFJLElBQUksS0FBSyxJQUFJLElBQUksRUFBRTtBQUFBLFFBQ2hEO0FBQUEsTUFDRjtBQUdBLGlCQUFXLEtBQUssS0FBSyxJQUFJLFdBQVc7QUFDbEMsYUFBSyxhQUFhLEdBQUcsR0FBRyxDQUFDO0FBQUEsTUFDM0I7QUFHQSxpQkFBVyxLQUFLLEtBQUssSUFBSSxVQUFVO0FBQ2pDLFlBQUksRUFBRSxTQUFTLE9BQU87QUFDcEIsZ0JBQU0sU0FBUyxLQUFLLEtBQUssSUFBSSxJQUFJLElBQUksRUFBRSxFQUFFLElBQUk7QUFDN0MsWUFBRSxVQUFVLEdBQUcsRUFBRSxZQUFZLFVBQVcsU0FBVSxFQUFFLFlBQVksT0FBTyxJQUFJO0FBQzNFLFlBQUUsYUFBYSxFQUFFLEdBQUcsRUFBRSxHQUFHLE1BQU07QUFBQSxRQUNqQztBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQUEsSUFFUSxhQUFhLEdBQWdDLEdBQWtCLEdBQWlCO0FBQ3RGLFlBQU0sV0FBVyxLQUFLLElBQUksdUJBQXVCLEVBQUU7QUFDbkQsWUFBTSxVQUFVLEtBQUssc0JBQXNCLEVBQUU7QUFHN0MsUUFBRSxVQUFVLFNBQVUsSUFBSTtBQUMxQixRQUFFLFNBQVMsRUFBRSxJQUFJLElBQUksRUFBRSxJQUFJLElBQUksSUFBSSxFQUFFO0FBR3JDLFVBQUksRUFBRSxZQUFZO0FBQ2hCLGNBQU0sUUFBUSxPQUFPLE1BQU0sS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJLENBQUMsQ0FBQztBQUNuRCxVQUFFLFVBQVUsR0FBRyxVQUFVLEtBQUs7QUFDOUIsVUFBRSxhQUFhLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRTtBQUMzQixVQUFFLFVBQVUsVUFBVSxPQUFPLEtBQUs7QUFDbEMsVUFBRSxXQUFXLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRTtBQUFBLE1BQzNCLFdBQVcsRUFBRSxjQUFjO0FBQ3pCLGNBQU0sUUFBUSxPQUFPLE9BQU8sS0FBSyxJQUFJLElBQUksQ0FBQztBQUMxQyxVQUFFLFVBQVUsR0FBRyxVQUFVLEtBQUs7QUFDOUIsVUFBRSxhQUFhLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRTtBQUFBLE1BQzdCO0FBRUEsVUFBSSxVQUFVO0FBQ1osVUFBRSxVQUFVLEdBQUcsU0FBVSxJQUFJO0FBQzdCLFVBQUUsYUFBYSxFQUFFLEdBQUcsRUFBRSxHQUFHLEVBQUU7QUFBQSxNQUM3QixXQUFXLFNBQVM7QUFDbEIsVUFBRSxVQUFVLEdBQUcsU0FBVSxJQUFJO0FBQzdCLFVBQUUsYUFBYSxFQUFFLEdBQUcsRUFBRSxHQUFHLEVBQUU7QUFBQSxNQUM3QjtBQUVBLFVBQUksRUFBRSxTQUFTLFVBQVU7QUFFdkIsY0FBTSxVQUNKLEVBQUUsVUFBVSxhQUFhLFVBQVcsRUFBRSxVQUFVLGNBQWMsV0FBVztBQUMzRSxjQUFNLFVBQ0osRUFBRSxVQUFVLGFBQWEsVUFBVyxFQUFFLFVBQVUsY0FBYyxXQUFXO0FBRzNFLFVBQUUsVUFBVSxHQUFHLFNBQVMsSUFBSTtBQUM1QixVQUFFLFlBQVksRUFBRSxJQUFJLElBQUksRUFBRSxJQUFJLEdBQUcsRUFBRSxJQUFJLElBQUksRUFBRSxJQUFJLEVBQUU7QUFDbkQsVUFBRSxZQUFZLEVBQUUsSUFBSSxJQUFJLEVBQUUsSUFBSSxJQUFJLEVBQUUsSUFBSSxJQUFJLEVBQUUsSUFBSSxDQUFDO0FBR25ELFVBQUUsVUFBVSxHQUFHLFNBQVMsSUFBSTtBQUM1QixVQUFFLFlBQVksRUFBRSxJQUFJLElBQUksRUFBRSxJQUFJLElBQUksRUFBRSxJQUFJLEdBQUcsRUFBRSxJQUFJLEVBQUU7QUFDbkQsVUFBRSxZQUFZLEVBQUUsSUFBSSxHQUFHLEVBQUUsSUFBSSxJQUFJLEVBQUUsSUFBSSxJQUFJLEVBQUUsSUFBSSxFQUFFO0FBR25ELFVBQUUsVUFBVSxRQUFVLElBQUk7QUFDMUIsVUFBRSxXQUFXLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRTtBQUN6QixVQUFFLFVBQVUsR0FBRyxTQUFVLEdBQUc7QUFDNUIsVUFBRSxhQUFhLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRTtBQUUzQixjQUFNLGNBQWMsRUFBRSxVQUFVLGNBQWMsRUFBRSxVQUFVLGFBQWEsVUFBVztBQUNsRixjQUFNLGFBQWEsQ0FBQyxLQUFLLEtBQUs7QUFDOUIsY0FBTSxXQUFXLGNBQWMsSUFBSSxFQUFFLGlCQUFpQixLQUFLLEtBQUs7QUFDaEUsVUFBRSxVQUFVLEtBQUssYUFBYSxJQUFJO0FBQ2xDLFVBQUUsVUFBVTtBQUNaLFVBQUUsSUFBSSxFQUFFLEdBQUcsRUFBRSxHQUFHLElBQUksWUFBWSxVQUFVLEtBQUs7QUFDL0MsVUFBRSxXQUFXO0FBR2IsVUFBRSxVQUFVLEtBQUssRUFBRSxNQUFNLFdBQVcsSUFBSSxJQUFJLFVBQVUsU0FBUyxDQUFDO0FBQ2hFLFlBQUksRUFBRSxNQUFNLFdBQVcsSUFBSSxHQUFHO0FBQzVCLFlBQUUsWUFBWSxFQUFFLElBQUksR0FBRyxFQUFFLEdBQUcsRUFBRSxJQUFJLEdBQUcsRUFBRSxDQUFDO0FBQUEsUUFDMUMsT0FBTztBQUNMLFlBQUUsWUFBWSxFQUFFLEdBQUcsRUFBRSxJQUFJLEdBQUcsRUFBRSxHQUFHLEVBQUUsSUFBSSxDQUFDO0FBQUEsUUFDMUM7QUFBQSxNQUNGLE9BQU87QUFFTCxjQUFNLFVBQVUsRUFBRSxTQUFTO0FBQzNCLGNBQU0sU0FBUyxVQUFVLEtBQUs7QUFDOUIsY0FBTSxTQUFTLFVBQVUsS0FBSztBQUU5QixVQUFFLFVBQVUsU0FBVSxDQUFDO0FBQ3ZCLFVBQUUsV0FBVyxFQUFFLEdBQUcsRUFBRSxHQUFHLE1BQU07QUFDN0IsVUFBRSxVQUFVLEtBQUssVUFBVSxVQUFXLFNBQVUsSUFBSTtBQUNwRCxVQUFFLGFBQWEsRUFBRSxHQUFHLEVBQUUsR0FBRyxNQUFNO0FBRS9CLFlBQUksU0FBUztBQUNYLFlBQUUsVUFBVSxLQUFLLFNBQVUsSUFBSTtBQUMvQixZQUFFLGFBQWEsRUFBRSxHQUFHLEVBQUUsSUFBSSxTQUFTLFVBQVUsQ0FBQztBQUFBLFFBQ2hEO0FBR0EsVUFBRSxVQUFVLFVBQVUsU0FBVyxTQUFVLElBQUk7QUFDL0MsVUFBRSxXQUFXLEVBQUUsR0FBRyxFQUFFLEdBQUcsTUFBTTtBQUM3QixVQUFFLFVBQVUsR0FBRyxVQUFVLFVBQVcsU0FBVSxJQUFJO0FBQ2xELFVBQUUsYUFBYSxFQUFFLEdBQUcsRUFBRSxHQUFHLE1BQU07QUFHL0IsY0FBTSxPQUFRLEtBQUssVUFBVSxNQUFNLFFBQVMsS0FBSyxLQUFLO0FBQ3RELFVBQUUsVUFBVSxLQUFLLFVBQVUsVUFBVyxTQUFVLElBQUk7QUFDcEQsVUFBRSxVQUFVO0FBQ1osVUFBRSxJQUFJLEVBQUUsR0FBRyxFQUFFLEdBQUcsU0FBUyxHQUFHLE1BQU0sT0FBTyxLQUFLLEtBQUssTUFBTSxLQUFLO0FBQzlELFVBQUUsV0FBVztBQUFBLE1BQ2Y7QUFHQSxZQUFNLFFBQVEsS0FBSyxlQUFlLElBQUksRUFBRSxFQUFFO0FBQzFDLFVBQUksT0FBTztBQUNULGNBQU0sVUFDSixFQUFFLFNBQVMsV0FDUCxJQUFJLEVBQUUsTUFBTSxNQUNaLEVBQUUsU0FBUyxxQkFDVCxVQUNBO0FBQ1IsY0FBTSxZQUFZLEVBQUUsYUFBYSxZQUFZLEVBQUUsZUFBZSxTQUFTO0FBQ3ZFLGNBQU0sUUFBUSxHQUFHLEVBQUUsRUFBRSxJQUFJLE9BQU8sR0FBRyxTQUFTLEVBQUU7QUFDOUMsY0FBTSxTQUFTLEVBQUUsYUFBYSxZQUFZLEVBQUUsZUFBZSxZQUFZLFdBQVcsWUFBWSxTQUFTO0FBQUEsTUFDekc7QUFFQSxZQUFNLE9BQU8sS0FBSyxlQUFlLElBQUksRUFBRSxFQUFFO0FBQ3pDLFVBQUksTUFBTTtBQUNSLGFBQUssV0FBVyxFQUFFLFVBQVU7QUFDNUIsWUFBSSxFQUFFLFlBQVk7QUFDaEIsZ0JBQU0sUUFBUSxPQUFPLE9BQU8sS0FBSyxJQUFJLElBQUksRUFBRTtBQUMzQyxnQkFBTSxNQUFNLEtBQUssSUFBSSxJQUFJLENBQUMsSUFBSTtBQUM5QixlQUFLLFNBQVMsS0FBSztBQUNuQixlQUFLLFlBQVksRUFBRSxHQUFHLEVBQUUsSUFBSSxJQUFJLEdBQUc7QUFDbkMsZ0JBQU0sSUFBSSxPQUFPLFFBQVEsS0FBSyxJQUFJLElBQUksRUFBRTtBQUN4QyxlQUFLLFNBQVMsQ0FBQztBQUFBLFFBQ2pCO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFBQSxJQUVRLHFCQUEyQjtBQUNqQyxZQUFNLFlBQVksb0JBQUksSUFBWTtBQUVsQyxpQkFBVyxLQUFLLEtBQUssSUFBSSxVQUFVO0FBQ2pDLGtCQUFVLElBQUksRUFBRSxFQUFFO0FBQ2xCLFlBQUksU0FBUyxLQUFLLGVBQWUsSUFBSSxFQUFFLEVBQUU7QUFDekMsWUFBSSxDQUFDLFFBQVE7QUFDWCxnQkFBTSxNQUFNLEVBQUUsU0FBUyxRQUFRLGdCQUFnQixFQUFFLFNBQVMsVUFBVSxjQUFjO0FBQ2xGLG1CQUFTLEtBQUssSUFBSSxNQUFNLEVBQUUsR0FBRyxFQUFFLEdBQUcsR0FBRyxFQUFFLFNBQVMsRUFBRSxTQUFTLFFBQVEsS0FBSyxDQUFDO0FBRXpFLGdCQUFNLFFBQVEsRUFBRSxTQUFTLFFBQVEsUUFBUSxFQUFFLFNBQVMsVUFBVSxRQUFRO0FBQ3RFLGlCQUFPLFNBQVMsS0FBSztBQUNyQixlQUFLLGVBQWUsSUFBSSxFQUFFLElBQUksTUFBTTtBQUFBLFFBQ3RDO0FBRUEsZUFBTyxZQUFZLEVBQUUsR0FBRyxFQUFFLENBQUM7QUFDM0IsZUFBTyxZQUFZLEtBQUssV0FBVyxFQUFFLEdBQUcsQ0FBQztBQUFBLE1BQzNDO0FBRUEsaUJBQVcsQ0FBQyxJQUFJLE1BQU0sS0FBSyxLQUFLLGVBQWUsUUFBUSxHQUFHO0FBQ3hELFlBQUksQ0FBQyxVQUFVLElBQUksRUFBRSxHQUFHO0FBQ3RCLGlCQUFPLFFBQVE7QUFDZixlQUFLLGVBQWUsT0FBTyxFQUFFO0FBQUEsUUFDL0I7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLElBRVEsaUJBQXVCO0FBQzdCLFlBQU0sWUFBWSxvQkFBSSxJQUFZO0FBQ2xDLGlCQUFXLEtBQUssS0FBSyxJQUFJLFFBQVE7QUFDL0Isa0JBQVUsSUFBSSxFQUFFLEVBQUU7QUFDbEIsWUFBSSxNQUFNLEtBQUssV0FBVyxJQUFJLEVBQUUsRUFBRTtBQUNsQyxZQUFJLENBQUMsS0FBSztBQUNSLGdCQUFNLEtBQUssSUFDUixLQUFLLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRSxNQUFNO0FBQUEsWUFDdEIsWUFBWTtBQUFBLFlBQ1osVUFBVTtBQUFBLFlBQ1YsT0FBTztBQUFBLFlBQ1AsUUFBUTtBQUFBLFlBQ1IsaUJBQWlCO0FBQUEsVUFDbkIsQ0FBQyxFQUNBLFVBQVUsS0FBSyxHQUFHLEVBQ2xCLFNBQVMsRUFBRTtBQUNkLGVBQUssV0FBVyxJQUFJLEVBQUUsSUFBSSxHQUFHO0FBQUEsUUFDL0I7QUFDQSxZQUFJLFlBQVksRUFBRSxHQUFHLEVBQUUsQ0FBQztBQUN4QixZQUFJLFNBQVMsS0FBSyxJQUFJLEdBQUcsSUFBSSxFQUFFLE1BQU0sRUFBRSxRQUFRLENBQUM7QUFBQSxNQUNsRDtBQUVBLGlCQUFXLENBQUMsSUFBSSxHQUFHLEtBQUssS0FBSyxXQUFXLFFBQVEsR0FBRztBQUNqRCxZQUFJLENBQUMsVUFBVSxJQUFJLEVBQUUsR0FBRztBQUN0QixjQUFJLFFBQVE7QUFDWixlQUFLLFdBQVcsT0FBTyxFQUFFO0FBQUEsUUFDM0I7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLElBRVEsV0FBVyxLQUFtQztBQUNwRCxjQUFRLEtBQUs7QUFBQSxRQUNYLEtBQUs7QUFDSCxpQkFBTztBQUFBLFFBQ1QsS0FBSztBQUNILGlCQUFPLEtBQUssS0FBSztBQUFBLFFBQ25CLEtBQUs7QUFDSCxpQkFBTyxLQUFLO0FBQUEsUUFDZCxLQUFLO0FBQ0gsaUJBQU8sQ0FBQyxLQUFLLEtBQUs7QUFBQSxNQUN0QjtBQUFBLElBQ0Y7QUFBQSxFQUNGOzs7QVIzZ0JBLFdBQVMsK0JBQStCLE1BQXlCO0FBQy9ELFVBQU0sUUFBUyxLQUFLLFVBQTRFO0FBQ2hHLFVBQU0sWUFBWSxPQUFPLFVBQVUscUJBQXFCO0FBQ3hELFVBQU0sV0FBVyxPQUFPLFVBQVUsb0JBQW9CO0FBQ3RELFFBQUksQ0FBQyxhQUFhLENBQUMsWUFBWSxTQUFTLGlCQUFrQjtBQUMxRCxhQUFTLG1CQUFtQjtBQUM1QixVQUFNLFVBQVUsU0FBUztBQUN6QixhQUFTLE1BQU0sU0FBcUIsS0FBVSxJQUFTLElBQVM7QUFDOUQsY0FBUSxLQUFLLE1BQU0sS0FBSyxJQUFJLEVBQUU7QUFDOUIsWUFBTSxJQUFJLEtBQUs7QUFDZixZQUFNLFFBQVEsR0FBRyxRQUFRO0FBQ3pCLFlBQU0sV0FDSixDQUFDLEdBQUcsYUFDSixPQUFPLFVBQVUsZUFBQUMsUUFBTyxTQUFTLFNBQVMsVUFDMUMsT0FBTyxVQUFVLGVBQUFBLFFBQU8sU0FBUyxTQUFTLFVBQzFDLEVBQUUsT0FBTyxLQUNULEVBQUUsT0FBTyxLQUNULEVBQUUsT0FBTyxLQUNULEVBQUUsT0FBTztBQUNYLGdCQUFVLGVBQWUsWUFBWSxDQUFDO0FBQ3RDLFVBQUksVUFBVTtBQUNaLGNBQU0sSUFBSSxLQUFLLFNBQVM7QUFDeEIsVUFBRSxDQUFDLElBQUksSUFBSSxFQUFFLENBQUM7QUFDZCxVQUFFLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQztBQUNkLFVBQUUsQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDO0FBQ2QsVUFBRSxDQUFDLElBQUksSUFBSSxFQUFFLENBQUM7QUFBQSxNQUNoQjtBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBRUEsaUJBQWUsWUFBMkI7QUFDeEMsUUFBSTtBQUNGLFlBQU0sU0FBUyxNQUFNO0FBQUEsSUFDdkIsUUFBUTtBQUFBLElBRVI7QUFFQSxVQUFNLE1BQU0sSUFBSSxrQkFBa0I7QUFDbEMsVUFBTSxRQUFRLElBQUksZ0JBQWdCO0FBQ2xDLFNBQUssTUFBTSxRQUFRO0FBRW5CLFVBQU0sTUFBTSxJQUFJLGNBQWMsS0FBSyxLQUFLO0FBQ3hDLFVBQU0sZUFBZSxJQUFJLGFBQWE7QUFDdEMsaUJBQWEsWUFBWSxLQUFLLE9BQU8sTUFBTTtBQUN6QyxVQUFJLGVBQWU7QUFBQSxJQUNyQixDQUFDO0FBRUQsVUFBTSxPQUFPLElBQUksZUFBQUEsUUFBTyxLQUFLO0FBQUEsTUFDM0IsTUFBTSxlQUFBQSxRQUFPO0FBQUEsTUFDYixRQUFRO0FBQUEsTUFDUixPQUFPLE9BQU87QUFBQSxNQUNkLFFBQVEsT0FBTztBQUFBLE1BQ2YsaUJBQWlCO0FBQUEsTUFDakIsUUFBUTtBQUFBLFFBQ04sV0FBVztBQUFBLFFBQ1gsY0FBYztBQUFBLE1BQ2hCO0FBQUEsTUFDQSxPQUFPO0FBQUEsUUFDTCxNQUFNLGVBQUFBLFFBQU8sTUFBTTtBQUFBLFFBQ25CLFlBQVksZUFBQUEsUUFBTyxNQUFNO0FBQUEsTUFDM0I7QUFBQSxNQUNBLE9BQU8sQ0FBQyxZQUFZO0FBQUEsTUFDcEIsV0FBVztBQUFBLFFBQ1QsVUFBVSxDQUFDLE1BQU07QUFDZix5Q0FBK0IsQ0FBQztBQUNoQyxnQkFBTSxTQUFTLEVBQUU7QUFDakIsY0FBSSxRQUFRO0FBQ1YsbUJBQU8saUJBQWlCLG9CQUFvQixDQUFDLE9BQU87QUFDbEQsaUJBQUcsZUFBZTtBQUNsQixrQkFBSSxTQUFTO0FBQUEsWUFDZixDQUFDO0FBQ0QsbUJBQU8saUJBQWlCLHdCQUF3QixNQUFNO0FBQ3BELGtCQUFJLFNBQVM7QUFBQSxZQUNmLENBQUM7QUFBQSxVQUNIO0FBQUEsUUFDRjtBQUFBLE1BQ0Y7QUFBQSxJQUNGLENBQUM7QUFHRCxVQUFNLFNBQXFCO0FBQUEsTUFDekIsSUFBSSxRQUFRO0FBQ1YsY0FBTSxPQUFPLElBQUksWUFBWTtBQUM3QixlQUFPO0FBQUEsVUFDTCxRQUFRLEtBQUs7QUFBQSxVQUNiLE9BQU8sS0FBSztBQUFBLFVBQ1osT0FBTyxLQUFLO0FBQUEsVUFDWixRQUFRO0FBQUEsWUFDTixhQUFhLEtBQUs7QUFBQSxZQUNsQixvQkFBb0IsSUFBSTtBQUFBLFlBQ3hCLEtBQUssS0FBSztBQUFBLFlBQ1YsUUFBUSxLQUFLO0FBQUEsWUFDYixtQkFBbUIsS0FBSztBQUFBLFVBQzFCO0FBQUEsVUFDQSxlQUFlLEtBQUs7QUFBQSxVQUNwQixlQUFlLEtBQUs7QUFBQSxRQUN0QjtBQUFBLE1BQ0Y7QUFBQSxNQUNBLElBQUksU0FBaUI7QUFDbkIsWUFBSSxJQUFJLE9BQU87QUFBQSxNQUNqQjtBQUFBLE1BQ0EsUUFBUTtBQUNOLFlBQUksU0FBUztBQUFBLE1BQ2Y7QUFBQSxNQUNBLFNBQVM7QUFDUCxZQUFJLFNBQVM7QUFBQSxNQUNmO0FBQUEsTUFDQSxhQUFhLE9BQWU7QUFDMUIsWUFBSSxXQUFXLE9BQU8sU0FBUztBQUFBLE1BQ2pDO0FBQUEsTUFDQSxlQUFlLElBQVk7QUFDekIsWUFBSSxlQUFlLEVBQUU7QUFBQSxNQUN2QjtBQUFBLE1BQ0EsY0FBYyxPQUFlO0FBQzNCLFlBQUksY0FBYyxLQUFLO0FBQUEsTUFDekI7QUFBQSxNQUNBLGdCQUFnQixJQUFZLE1BQW9CO0FBQzlDLFlBQUksZ0JBQWdCLElBQUksSUFBSTtBQUFBLE1BQzlCO0FBQUEsTUFDQSxrQkFBa0IsSUFBWSxRQUFnQjtBQUM1QyxZQUFJLGtCQUFrQixJQUFJLE1BQU07QUFBQSxNQUNsQztBQUFBLE1BQ0EsaUJBQWlCLElBQVksT0FBZTtBQUMxQyxZQUFJLGlCQUFpQixJQUFJLEtBQUs7QUFBQSxNQUNoQztBQUFBLElBQ0Y7QUFFQSxXQUFPLE9BQU87QUFHZCxRQUFJLGNBQWM7QUFDbEIsVUFBTSxjQUFjLENBQUMsUUFBZ0I7QUFDbkMsVUFBSSxJQUFJLFdBQVcsYUFBYSxNQUFNLGNBQWMsS0FBSztBQUN2RCxjQUFNLE9BQU8sVUFBVSxjQUFjLEtBQUssQ0FBQztBQUMzQyxjQUFNLE1BQU0sS0FBSyxDQUFDO0FBQ2xCLFlBQUksS0FBSztBQUNQLGdCQUFNLE1BQU0sSUFBSSxVQUFVLFVBQVUsQ0FBQyxNQUFNLEVBQUUsT0FBTyxJQUFJLGtCQUFrQjtBQUMxRSxjQUFJLElBQUksUUFBUSxDQUFDLEdBQUcsV0FBVyxPQUFPLEdBQUc7QUFDdkMsZ0JBQUksZUFBZSxJQUFJLFdBQVcsTUFBTSxJQUFJLElBQUksVUFBVSxVQUFVLElBQUksVUFBVSxNQUFNLEVBQUUsRUFBRTtBQUM1RiwwQkFBYztBQUFBLFVBQ2hCLFdBQVcsSUFBSSxRQUFRLENBQUMsR0FBRyxXQUFXLE9BQU8sR0FBRztBQUM5QyxnQkFBSSxlQUFlLElBQUksV0FBVyxNQUFNLEtBQUssSUFBSSxVQUFVLE1BQU0sRUFBRSxFQUFFO0FBQ3JFLDBCQUFjO0FBQUEsVUFDaEIsV0FBVyxJQUFJLFFBQVEsRUFBRSxHQUFHLFNBQVM7QUFDbkMsa0JBQU0sSUFBSSxJQUFJLFlBQVksSUFBSSxrQkFBa0I7QUFDaEQsZ0JBQUksRUFBRyxLQUFJLGtCQUFrQixFQUFFLElBQUksRUFBRSxTQUFTLENBQUM7QUFDL0MsMEJBQWM7QUFBQSxVQUNoQixXQUFXLElBQUksUUFBUSxFQUFFLEdBQUcsU0FBUztBQUNuQyxrQkFBTSxJQUFJLElBQUksWUFBWSxJQUFJLGtCQUFrQjtBQUNoRCxnQkFBSSxFQUFHLEtBQUksa0JBQWtCLEVBQUUsSUFBSSxFQUFFLFNBQVMsQ0FBQztBQUMvQywwQkFBYztBQUFBLFVBQ2hCO0FBQUEsUUFDRjtBQUFBLE1BQ0Y7QUFDQSw0QkFBc0IsV0FBVztBQUFBLElBQ25DO0FBQ0EsMEJBQXNCLFdBQVc7QUFHakMsV0FBTyxpQkFBaUIsZ0JBQWdCLE1BQU07QUFDNUMsWUFBTSxRQUFRO0FBQ2QsV0FBSyxRQUFRLElBQUk7QUFBQSxJQUNuQixDQUFDO0FBQUEsRUFDSDtBQUVBLE9BQUssVUFBVTsiLAogICJuYW1lcyI6IFsiRXZlbnRFbWl0dGVyIiwgImltcG9ydF9waGFzZXIiLCAiRXZlbnRFbWl0dGVyIiwgImVsYXBzZWQiLCAiUGhhc2VyIiwgIlBoYXNlciJdCn0K
