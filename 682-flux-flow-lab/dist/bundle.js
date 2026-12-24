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

  // ../tmp/pf-build-phaser-shim-UenFEJ/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-UenFEJ/phaser-global-shim.cjs"(exports, module) {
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

  // src/scenes/LabScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // src/scenarios.ts
  var CONE_RADIUS = 4;
  var CONE_HEIGHT = 8;
  var RIPPLE_MAX_R = 7.5;
  var LADDER_LENGTH = 10;
  var SCENARIOS = {
    cone: {
      id: "cone",
      name: "Conical Water Tank",
      shortName: "Conical Tank",
      constantsLabel: "R = 4.0 m, H = 8.0 m (r = \xBDh)",
      inputLabel: "Valve dV/dt",
      inputUnit: "m\xB3/s",
      outputLabel: "dh/dt",
      outputUnit: "m/s",
      minInputRate: 0,
      maxInputRate: 12,
      defaultInputRate: 6,
      inputStep: 0.5,
      maxOutputGauge: 1.6,
      step1Options: [
        {
          id: "cone-s1-a",
          label: "V = (1/3)\u03C0r\xB2h, r = \xBDh \u21D2 V = (\u03C0/12)h\xB3",
          isCorrect: true
        },
        {
          id: "cone-s1-b",
          label: "V = \u03C0r\xB2h, r = 2h \u21D2 V = 4\u03C0h\xB3",
          isCorrect: false
        },
        {
          id: "cone-s1-c",
          label: "V = (1/3)\u03C0R\xB2h \u21D2 V = (16\u03C0/3)h",
          isCorrect: false
        }
      ],
      step2Options: [
        {
          id: "cone-s2-a",
          label: "dV/dt = (\u03C0/4)h\xB2\xB7dh/dt \u21D2 dh/dt = (4/\u03C0h\xB2)\xB7dV/dt",
          isCorrect: true
        },
        {
          id: "cone-s2-b",
          label: "dV/dt = (\u03C0/12)h\xB2\xB7dh/dt \u21D2 dh/dt = (12/\u03C0h\xB2)\xB7dV/dt",
          isCorrect: false
        },
        {
          id: "cone-s2-c",
          label: "dV/dt = (\u03C0/4)h\xB7dh/dt \u21D2 dh/dt = (4/\u03C0h)\xB7dV/dt",
          isCorrect: false
        }
      ],
      formatSnapshot: (m) => `R = 4 m, H = 8 m  |  h = <strong>${m.primaryVal.toFixed(2)} m</strong>, r = <strong>${m.secondaryVal.toFixed(2)} m</strong><br/>Live Input: dV/dt = <strong>${m.inputRate.toFixed(1)} m\xB3/s</strong>`,
      formatHint: (m) => {
        const h = m.primaryVal;
        const denom = Math.PI * h * h;
        return `dh/dt = (4 \xB7 dV/dt) / (\u03C0 \xB7 h\xB2) = (4 \xD7 ${m.inputRate.toFixed(1)}) / (\u03C0 \xD7 ${h.toFixed(2)}\xB2) \u2248 ${(4 * m.inputRate / denom).toFixed(3)} m/s`;
      }
    },
    ripple: {
      id: "ripple",
      name: "Expanding Ripples Basin",
      shortName: "Ripples",
      constantsLabel: "Circular Wave: A = \u03C0r\xB2",
      inputLabel: "Pulse dr/dt",
      inputUnit: "m/s",
      outputLabel: "dA/dt",
      outputUnit: "m\xB2/s",
      minInputRate: 0,
      maxInputRate: 4,
      defaultInputRate: 1.2,
      inputStep: 0.2,
      maxOutputGauge: 120,
      step1Options: [
        {
          id: "rip-s1-a",
          label: "A = \u03C0r\xB2  (area of expanding circular ripple)",
          isCorrect: true
        },
        {
          id: "rip-s1-b",
          label: "A = 2\u03C0r  (circumference link)",
          isCorrect: false
        },
        {
          id: "rip-s1-c",
          label: "A = (4/3)\u03C0r\xB3  (spherical volume)",
          isCorrect: false
        }
      ],
      step2Options: [
        {
          id: "rip-s2-a",
          label: "dA/dt = 2\u03C0r \xB7 dr/dt",
          isCorrect: true
        },
        {
          id: "rip-s2-b",
          label: "dA/dt = \u03C0r\xB2 \xB7 dr/dt",
          isCorrect: false
        },
        {
          id: "rip-s2-c",
          label: "dA/dt = \u03C0 \xB7 (dr/dt)\xB2",
          isCorrect: false
        }
      ],
      formatSnapshot: (m) => `Radius: r = <strong>${m.primaryVal.toFixed(2)} m</strong>  |  Area: A = <strong>${m.secondaryVal.toFixed(1)} m\xB2</strong><br/>Live Input: dr/dt = <strong>${m.inputRate.toFixed(1)} m/s</strong>`,
      formatHint: (m) => `dA/dt = 2\u03C0 \xB7 r \xB7 (dr/dt) = 2\u03C0 \xD7 ${m.primaryVal.toFixed(2)} \xD7 ${m.inputRate.toFixed(1)} \u2248 ${(2 * Math.PI * m.primaryVal * m.inputRate).toFixed(2)} m\xB2/s`
    },
    ladder: {
      id: "ladder",
      name: "Sliding Hydraulic Ladder",
      shortName: "Sliding Ladder",
      constantsLabel: "Fixed Beam: L = 10.0 m",
      inputLabel: "Actuator dx/dt",
      inputUnit: "m/s",
      outputLabel: "dy/dt",
      outputUnit: "m/s",
      minInputRate: 0,
      maxInputRate: 3,
      defaultInputRate: 1.2,
      inputStep: 0.2,
      maxOutputGauge: 6,
      step1Options: [
        {
          id: "lad-s1-a",
          label: "x\xB2 + y\xB2 = L\xB2 = 100  (Pythagorean constraint)",
          isCorrect: true
        },
        {
          id: "lad-s1-b",
          label: "x + y = L = 10  (linear sum)",
          isCorrect: false
        },
        {
          id: "lad-s1-c",
          label: "x \xB7 y = L\xB2 = 100  (constant area)",
          isCorrect: false
        }
      ],
      step2Options: [
        {
          id: "lad-s2-a",
          label: "2x\xB7dx/dt + 2y\xB7dy/dt = 0  \u21D2  dy/dt = \u2212(x/y)\xB7dx/dt",
          isCorrect: true
        },
        {
          id: "lad-s2-b",
          label: "dx/dt + dy/dt = 0  \u21D2  dy/dt = \u2212dx/dt",
          isCorrect: false
        },
        {
          id: "lad-s2-c",
          label: "dy/dt = +(y/x)\xB7dx/dt",
          isCorrect: false
        }
      ],
      formatSnapshot: (m) => `L = 10 m  |  Base x = <strong>${m.primaryVal.toFixed(2)} m</strong>, Top y = <strong>${m.secondaryVal.toFixed(2)} m</strong><br/>Live Input: dx/dt = <strong>${m.inputRate.toFixed(1)} m/s</strong>`,
      formatHint: (m) => `dy/dt = \u2212(x / y) \xB7 (dx/dt) = \u2212(${m.primaryVal.toFixed(2)} / ${m.secondaryVal.toFixed(2)}) \xD7 ${m.inputRate.toFixed(1)} \u2248 ${(-(m.primaryVal / m.secondaryVal) * m.inputRate).toFixed(3)} m/s`
    }
  };
  function computeMetrics(scenario, stateVal, inputRate) {
    if (scenario === "cone") {
      const h = Math.max(0.8, Math.min(CONE_HEIGHT, stateVal));
      const r = CONE_RADIUS / CONE_HEIGHT * h;
      const V = Math.PI / 12 * h * h * h;
      const dhdt = 4 * inputRate / (Math.PI * h * h);
      return {
        primaryVal: h,
        primaryLabel: "Height h",
        primaryUnit: "m",
        secondaryVal: r,
        secondaryLabel: "Radius r",
        secondaryUnit: "m",
        extraVal: V,
        extraLabel: "Volume V",
        extraUnit: "m\xB3",
        inputRate,
        inputRateLabel: "dV/dt",
        inputRateUnit: "m\xB3/s",
        outputRate: dhdt,
        outputRateLabel: "dh/dt",
        outputRateUnit: "m/s",
        progress: h / CONE_HEIGHT
      };
    }
    if (scenario === "ripple") {
      const r = Math.max(0.6, Math.min(RIPPLE_MAX_R, stateVal));
      const A = Math.PI * r * r;
      const dAdt = 2 * Math.PI * r * inputRate;
      return {
        primaryVal: r,
        primaryLabel: "Radius r",
        primaryUnit: "m",
        secondaryVal: A,
        secondaryLabel: "Area A",
        secondaryUnit: "m\xB2",
        extraVal: 2 * Math.PI * r,
        extraLabel: "Perimeter C",
        extraUnit: "m",
        inputRate,
        inputRateLabel: "dr/dt",
        inputRateUnit: "m/s",
        outputRate: dAdt,
        outputRateLabel: "dA/dt",
        outputRateUnit: "m\xB2/s",
        progress: r / RIPPLE_MAX_R
      };
    }
    const x = Math.max(1.5, Math.min(9.4, stateVal));
    const y = Math.sqrt(Math.max(0.25, LADDER_LENGTH * LADDER_LENGTH - x * x));
    const dydt = -(x / y) * inputRate;
    return {
      primaryVal: x,
      primaryLabel: "Base x",
      primaryUnit: "m",
      secondaryVal: y,
      secondaryLabel: "Top y",
      secondaryUnit: "m",
      extraVal: LADDER_LENGTH,
      extraLabel: "Beam L",
      extraUnit: "m",
      inputRate,
      inputRateLabel: "dx/dt",
      inputRateUnit: "m/s",
      outputRate: dydt,
      outputRateLabel: "dy/dt",
      outputRateUnit: "m/s",
      progress: (x - 1.5) / (9.4 - 1.5)
    };
  }

  // src/scenes/LabScene.ts
  var LabScene = class extends import_phaser.default.Scene {
    sim;
    audio;
    hud;
    backdrop;
    gfx;
    overlayGfx;
    pumpSprite;
    valveSprite;
    // Dynamic text labels (created once, repositioned cleanly on resize/frame)
    dimLabels = {};
    gaugeTexts = [];
    bubbles = [];
    sparks = [];
    flowPhase = 0;
    valveAngle = 0;
    draggingValve = false;
    dragStartY = 0;
    dragStartFlow = 0;
    screenShake = 0;
    liveReadoutTimer = 0;
    // Layout anchors updated in layoutStage()
    stage = { x: 20, y: 66, w: 800, h: 560 };
    clogPos = { x: 240, y: 200 };
    pressureGaugePos = { x: 600, y: 520 };
    constructor() {
      super({ key: "LabScene" });
    }
    bindSystems(sim, audio, hud) {
      this.sim = sim;
      this.audio = audio;
      this.hud = hud;
    }
    preload() {
      this.load.image("lab_backdrop", "assets/backgrounds/lab_backdrop.png");
      this.load.image("valve_wheel", "assets/sprites/valve_wheel.png");
      this.load.image("pump_unit", "assets/sprites/pump_unit.png");
    }
    create() {
      this.draggingValve = false;
      this.screenShake = 0;
      this.flowPhase = 0;
      this.valveAngle = 0;
      this.liveReadoutTimer = 0;
      this.sparks = [];
      this.bubbles = [];
      for (let i = 0; i < 28; i++) {
        this.bubbles.push({
          xNorm: (Math.random() * 2 - 1) * 0.78,
          yNorm: Math.random(),
          r: 2 + Math.random() * 3.8,
          speed: 0.16 + Math.random() * 0.28,
          phase: Math.random() * Math.PI * 2
        });
      }
      this.backdrop = this.add.image(0, 0, "lab_backdrop").setOrigin(0.5, 0.5).setDepth(0);
      this.gfx = this.add.graphics().setDepth(2);
      this.overlayGfx = this.add.graphics().setDepth(6);
      this.pumpSprite = this.add.image(0, 0, "pump_unit").setOrigin(0.5, 0.5).setDepth(4);
      this.valveSprite = this.add.image(0, 0, "valve_wheel").setOrigin(0.5, 0.5).setDepth(5).setInteractive({ useHandCursor: true });
      this.valveSprite.on("pointerdown", (pointer) => {
        void this.audio.unlockAndStart();
        this.draggingValve = true;
        this.dragStartY = pointer.y;
        this.dragStartFlow = this.sim.flowRate;
      });
      this.input.on("pointermove", (pointer) => {
        if (!this.draggingValve) return;
        const def = SCENARIOS[this.sim.scenario];
        const dy = this.dragStartY - pointer.y;
        const delta = dy / 90 * def.maxInputRate;
        const prev = this.sim.flowRate;
        this.sim.setFlowRate(this.dragStartFlow + delta);
        if (Math.abs(this.sim.flowRate - prev) >= 0.1) {
          this.audio.playValveClick(this.sim.flowRate / Math.max(1, def.maxInputRate));
        }
      });
      this.input.on("pointerup", () => {
        this.draggingValve = false;
      });
      const labelStyle = {
        fontFamily: '"Space Mono", monospace',
        fontSize: "13px",
        color: "#bae6fd",
        backgroundColor: "rgba(7, 17, 31, 0.78)",
        padding: { x: 6, y: 3 }
      };
      const labelKeys = ["primary", "secondary", "const", "rateVec", "valveHint", "sparklineTitle"];
      this.dimLabels = {};
      labelKeys.forEach((k) => {
        this.dimLabels[k] = this.add.text(0, 0, "", labelStyle).setOrigin(0.5, 0.5).setDepth(8);
      });
      this.dimLabels.rateVec.setColor("#34d399").setFontStyle("bold");
      this.dimLabels.valveHint.setColor("#fbbf24").setFontSize("11px");
      this.dimLabels.sparklineTitle.setColor("#7dd3fc").setFontSize("11px");
      this.gaugeTexts = [];
      for (let i = 0; i < 3; i++) {
        const title = this.add.text(0, 0, "", {
          fontFamily: '"Chakra Petch", sans-serif',
          fontSize: "12px",
          fontStyle: "bold",
          color: "#94c5e8"
        }).setOrigin(0.5, 0.5).setDepth(8);
        const value = this.add.text(0, 0, "0.00", {
          fontFamily: '"Space Mono", monospace',
          fontSize: "18px",
          fontStyle: "bold",
          color: "#67e8f9"
        }).setOrigin(0.5, 0.5).setDepth(8);
        const unit = this.add.text(0, 0, "", {
          fontFamily: '"Space Mono", monospace',
          fontSize: "11px",
          color: "#7aa5c4"
        }).setOrigin(0.5, 0.5).setDepth(8);
        this.gaugeTexts.push({ title, value, unit });
      }
      const onSpark = (intensity) => {
        this.spawnSparks(this.clogPos.x, this.clogPos.y, Math.ceil(6 + intensity * 10));
        this.spawnSparks(this.pressureGaugePos.x, this.pressureGaugePos.y, Math.ceil(4 + intensity * 6));
        this.audio.playSpark();
        this.screenShake = Math.max(this.screenShake, 2.5 + intensity * 4);
      };
      const onBlowout = () => {
        this.spawnSparks(this.clogPos.x, this.clogPos.y, 32);
        this.spawnSparks(this.pressureGaugePos.x, this.pressureGaugePos.y, 24);
        this.screenShake = 12;
      };
      this.sim.on("sparkBurst", onSpark);
      this.sim.on("pipeBlowout", onBlowout);
      const onResize = () => this.layoutStage();
      this.scale.on("resize", onResize);
      this.events.once("shutdown", () => {
        this.sim.off("sparkBurst", onSpark);
        this.sim.off("pipeBlowout", onBlowout);
        this.scale.off("resize", onResize);
      });
      this.layoutStage();
    }
    layoutStage() {
      const w = this.scale.width;
      const h = this.scale.height;
      this.backdrop.setPosition(w / 2, h / 2);
      const scaleX = w / this.backdrop.width;
      const scaleY = h / this.backdrop.height;
      this.backdrop.setScale(Math.max(scaleX, scaleY));
      this.backdrop.setAlpha(0.76);
      const topMargin = h < 480 ? 54 : 68;
      const bottomMargin = h < 480 ? 60 : 72;
      const rightReserve = this.hud && this.hud.isLabPanelOpen() ? Math.min(370, w * 0.34) : 18;
      const leftMargin = 16;
      this.stage = {
        x: leftMargin,
        y: topMargin,
        w: Math.max(260, w - leftMargin - rightReserve),
        h: Math.max(200, h - topMargin - bottomMargin)
      };
    }
    spawnSparks(x, y, count) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 210;
        this.sparks.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          life: 0.25 + Math.random() * 0.35,
          maxLife: 0.55,
          color: Math.random() > 0.35 ? 16498468 : 16281969
        });
      }
    }
    update(_time, delta) {
      const dt = Math.min(0.05, delta / 1e3);
      this.layoutStage();
      this.sim.step(dt);
      const def = SCENARIOS[this.sim.scenario];
      const flowNorm = this.sim.flowRate / Math.max(0.1, def.maxInputRate);
      const isRunning = this.sim.screen === "playing" && !this.sim.paused;
      this.audio.updateContinuous(isRunning, flowNorm, this.sim.pressure, this.sim.clogActive);
      this.liveReadoutTimer += dt;
      if (this.liveReadoutTimer >= 0.08) {
        this.liveReadoutTimer = 0;
        this.hud.tickLiveReadouts();
      }
      const flowSpeed = isRunning || this.sim.screen === "title" ? 0.6 + flowNorm * 3.8 : 0;
      this.flowPhase += dt * flowSpeed;
      const targetValveAngle = flowNorm * Math.PI * 2.5;
      this.valveAngle += (targetValveAngle - this.valveAngle) * Math.min(1, dt * 10);
      this.valveSprite.setRotation(this.valveAngle);
      for (const b of this.bubbles) {
        if (isRunning || this.sim.screen === "title") {
          b.yNorm += b.speed * dt * (0.4 + flowNorm * 1.4);
          if (b.yNorm > 1) {
            b.yNorm = 0.02;
            b.xNorm = (Math.random() * 2 - 1) * 0.78;
          }
        }
      }
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          this.sparks.splice(i, 1);
        } else {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vy += 420 * dt;
        }
      }
      if (this.screenShake > 0) {
        this.screenShake = Math.max(0, this.screenShake - dt * 18);
      }
      this.renderFrame();
    }
    renderFrame() {
      this.gfx.clear();
      this.overlayGfx.clear();
      const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
      const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
      const st = {
        x: this.stage.x + shakeX,
        y: this.stage.y + shakeY,
        w: this.stage.w,
        h: this.stage.h
      };
      const gaugeBandH = Math.min(148, Math.max(96, st.h * 0.27));
      const appArea = {
        x: st.x,
        y: st.y,
        w: st.w,
        h: st.h - gaugeBandH - 10
      };
      const gaugeArea = {
        x: st.x,
        y: st.y + appArea.h + 10,
        w: st.w,
        h: gaugeBandH
      };
      this.gfx.fillStyle(397860, 0.58);
      this.gfx.fillRoundedRect(appArea.x, appArea.y, appArea.w, appArea.h, 14);
      this.gfx.lineStyle(1.5, 3718648, 0.25);
      this.gfx.strokeRoundedRect(appArea.x, appArea.y, appArea.w, appArea.h, 14);
      if (this.sim.scenario === "cone") {
        this.drawConicalTankScenario(appArea);
      } else if (this.sim.scenario === "ripple") {
        this.drawRippleScenario(appArea);
      } else {
        this.drawLadderScenario(appArea);
      }
      this.drawGaugeDeck(gaugeArea);
      for (const s of this.sparks) {
        const alpha = Math.max(0, s.life / s.maxLife);
        this.overlayGfx.lineStyle(2, s.color, alpha);
        this.overlayGfx.beginPath();
        this.overlayGfx.moveTo(s.x, s.y);
        this.overlayGfx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
        this.overlayGfx.strokePath();
        this.overlayGfx.fillStyle(16777215, alpha);
        this.overlayGfx.fillCircle(s.x, s.y, 1.8);
      }
    }
    drawIntakePipeAndPump(app, pipeEndX, pipeEndY, verticalDropToY) {
      const pumpX = app.x + Math.min(110, app.w * 0.16);
      const pipeY = Math.max(app.y + 52, pipeEndY);
      const pumpScale = Math.min(0.42, Math.max(0.24, app.w / 1850));
      this.pumpSprite.setPosition(pumpX, pipeY + 14).setScale(pumpScale).setVisible(true);
      const valveX = pumpX + (pipeEndX - pumpX) * 0.44;
      const valveScale = Math.min(0.32, Math.max(0.19, app.w / 2200));
      this.valveSprite.setPosition(valveX, pipeY).setScale(valveScale).setVisible(true);
      this.dimLabels.valveHint.setText("DRAG VALVE").setPosition(valveX, pipeY + 256 * valveScale * 0.58 + 10).setVisible(app.h > 250);
      const pipeStartX = pumpX + 512 * pumpScale * 0.36;
      const pipeR = 11;
      const pNorm = Math.max(0, Math.min(1, this.sim.pressure / 100));
      const isCritical = this.sim.clogActive || pNorm > 0.7;
      this.gfx.lineStyle(pipeR * 2 + 6, isCritical ? 15680580 : 959977, isCritical ? 0.28 + Math.sin(this.sim.elapsed * 16) * 0.14 : 0.14);
      this.gfx.beginPath();
      this.gfx.moveTo(pipeStartX, pipeY);
      this.gfx.lineTo(pipeEndX, pipeY);
      if (verticalDropToY !== void 0) {
        this.gfx.lineTo(pipeEndX, verticalDropToY);
      }
      this.gfx.strokePath();
      this.gfx.lineStyle(pipeR * 2 - 2, 532534, 0.9);
      this.gfx.beginPath();
      this.gfx.moveTo(pipeStartX, pipeY);
      this.gfx.lineTo(pipeEndX, pipeY);
      if (verticalDropToY !== void 0) {
        this.gfx.lineTo(pipeEndX, verticalDropToY);
      }
      this.gfx.strokePath();
      const fluidColor = isCritical && pNorm > 0.75 ? 16347926 : 2282478;
      this.gfx.lineStyle(pipeR * 1.15, fluidColor, 0.55);
      this.gfx.beginPath();
      this.gfx.moveTo(pipeStartX, pipeY);
      this.gfx.lineTo(pipeEndX, pipeY);
      if (verticalDropToY !== void 0) {
        this.gfx.lineTo(pipeEndX, verticalDropToY);
      }
      this.gfx.strokePath();
      if (this.sim.flowRate > 0.05) {
        const len = Math.max(10, pipeEndX - pipeStartX);
        const spacing = 26;
        const offset = this.flowPhase * 42 % spacing;
        this.gfx.lineStyle(4, 10875900, 0.85);
        for (let d = offset; d < len - 12; d += spacing) {
          const sx = pipeStartX + d;
          const ex = Math.min(pipeEndX - 4, sx + 11);
          this.gfx.beginPath();
          this.gfx.moveTo(sx, pipeY);
          this.gfx.lineTo(ex, pipeY);
          this.gfx.strokePath();
        }
      }
      this.gfx.lineStyle(2, 9684477, 0.65);
      this.gfx.beginPath();
      this.gfx.moveTo(pipeStartX, pipeY - pipeR);
      this.gfx.lineTo(pipeEndX + (verticalDropToY !== void 0 ? pipeR : 0), pipeY - pipeR);
      this.gfx.strokePath();
      this.gfx.beginPath();
      this.gfx.moveTo(pipeStartX, pipeY + pipeR);
      this.gfx.lineTo(pipeEndX - (verticalDropToY !== void 0 ? pipeR : 0), pipeY + pipeR);
      this.gfx.strokePath();
      const clogX = valveX + (pipeEndX - valveX) * 0.52;
      this.clogPos = { x: clogX, y: pipeY };
      if (this.sim.clogActive) {
        const pulse = 0.5 + 0.5 * Math.sin(this.sim.elapsed * 18);
        const bulgeR = pipeR + 4 + pNorm * 8 + pulse * 3;
        this.overlayGfx.fillStyle(15680580, 0.32 + pulse * 0.25);
        this.overlayGfx.fillCircle(clogX, pipeY, bulgeR + 6);
        this.overlayGfx.fillStyle(12131356, 0.92);
        this.overlayGfx.fillRoundedRect(clogX - 15, pipeY - pipeR + 1, 30, (pipeR - 1) * 2, 6);
        this.overlayGfx.lineStyle(2, 16557477, 0.95);
        this.overlayGfx.strokeRoundedRect(clogX - 15, pipeY - pipeR + 1, 30, (pipeR - 1) * 2, 6);
      }
    }
    drawConicalTankScenario(app) {
      const m = this.sim.metrics;
      const cx = app.x + app.w * 0.62;
      const coneH = Math.min(app.h * 0.72, 310);
      const coneTopR = Math.min(app.w * 0.23, coneH * 0.54);
      const coneTopY = app.y + (app.h - coneH) * 0.56;
      const coneBotY = coneTopY + coneH;
      const nozzleY = coneTopY - 8;
      this.drawIntakePipeAndPump(app, cx, Math.max(app.y + 38, coneTopY - 34), nozzleY);
      const fillFrac = Math.max(0.05, Math.min(1, m.primaryVal / CONE_HEIGHT));
      const waterTopY = coneBotY - coneH * fillFrac;
      const waterTopR = coneTopR * fillFrac;
      if (this.sim.flowRate > 0.05) {
        const jetW = 3 + this.sim.flowRate / 12 * 8;
        this.gfx.fillStyle(3718648, 0.68);
        this.gfx.fillRect(cx - jetW / 2, nozzleY, jetW, Math.max(4, waterTopY - nozzleY));
        this.gfx.fillStyle(14742270, 0.7);
        this.gfx.fillRect(cx - jetW * 0.22, nozzleY, jetW * 0.44, Math.max(4, waterTopY - nozzleY));
      }
      this.gfx.fillStyle(729661, 0.48);
      this.gfx.beginPath();
      this.gfx.moveTo(cx - coneTopR, coneTopY);
      this.gfx.lineTo(cx + coneTopR, coneTopY);
      this.gfx.lineTo(cx, coneBotY);
      this.gfx.closePath();
      this.gfx.fillPath();
      this.gfx.fillStyle(165063, 0.62);
      this.gfx.beginPath();
      this.gfx.moveTo(cx - waterTopR, waterTopY);
      const waveSegs = 18;
      for (let i = 0; i <= waveSegs; i++) {
        const t = i / waveSegs;
        const wx = cx - waterTopR + t * (waterTopR * 2);
        const waveAmp = (1.5 + this.sim.flowRate / 12 * 3.5) * Math.sin(t * Math.PI);
        const wy = waterTopY + Math.sin(t * Math.PI * 3 + this.sim.elapsed * 6) * waveAmp;
        this.gfx.lineTo(wx, wy);
      }
      this.gfx.lineTo(cx, coneBotY);
      this.gfx.closePath();
      this.gfx.fillPath();
      this.gfx.fillStyle(2282478, 0.34);
      this.gfx.beginPath();
      this.gfx.moveTo(cx - waterTopR * 0.72, waterTopY + 3);
      this.gfx.lineTo(cx + waterTopR * 0.72, waterTopY + 3);
      this.gfx.lineTo(cx, coneBotY - 8);
      this.gfx.closePath();
      this.gfx.fillPath();
      this.gfx.lineStyle(2.5, 10875900, 0.95);
      this.gfx.strokeEllipse(cx, waterTopY, waterTopR * 2, Math.max(8, waterTopR * 0.22));
      for (const b of this.bubbles) {
        const by = coneBotY - b.yNorm * (coneBotY - waterTopY - 8);
        const hFracAtB = (coneBotY - by) / coneH;
        const maxRAtB = coneTopR * hFracAtB * 0.82;
        const bx = cx + b.xNorm * maxRAtB + Math.sin(this.sim.elapsed * 3 + b.phase) * 2;
        this.gfx.fillStyle(14742270, 0.55);
        this.gfx.fillCircle(bx, by, b.r * (0.5 + 0.5 * fillFrac));
      }
      this.gfx.lineStyle(3.5, 8246268, 0.92);
      this.gfx.beginPath();
      this.gfx.moveTo(cx - coneTopR, coneTopY);
      this.gfx.lineTo(cx, coneBotY);
      this.gfx.lineTo(cx + coneTopR, coneTopY);
      this.gfx.strokePath();
      this.gfx.lineStyle(3, 12248829, 0.9);
      this.gfx.strokeEllipse(cx, coneTopY, coneTopR * 2, Math.max(14, coneTopR * 0.22));
      this.gfx.lineStyle(2, 16777215, 0.32);
      this.gfx.beginPath();
      this.gfx.moveTo(cx - coneTopR * 0.84, coneTopY + 12);
      this.gfx.lineTo(cx - coneTopR * 0.14, coneBotY - 26);
      this.gfx.strokePath();
      this.gfx.fillStyle(3359061, 0.95);
      this.gfx.fillRoundedRect(cx - 28, coneBotY, 56, 12, 4);
      this.gfx.lineStyle(1.5, 9741240, 0.8);
      this.gfx.strokeRoundedRect(cx - 28, coneBotY, 56, 12, 4);
      const rulerX = cx + coneTopR + 24;
      this.gfx.lineStyle(1.5, 3718648, 0.55);
      this.gfx.beginPath();
      this.gfx.moveTo(rulerX, coneTopY);
      this.gfx.lineTo(rulerX, coneBotY);
      this.gfx.strokePath();
      for (let i = 0; i <= 8; i += 2) {
        const ty = coneBotY - i / 8 * coneH;
        this.gfx.beginPath();
        this.gfx.moveTo(rulerX - 6, ty);
        this.gfx.lineTo(rulerX + 6, ty);
        this.gfx.strokePath();
      }
      this.overlayGfx.lineStyle(2, 2282478, 0.9);
      this.overlayGfx.beginPath();
      this.overlayGfx.moveTo(cx, waterTopY);
      this.overlayGfx.lineTo(cx + waterTopR, waterTopY);
      this.overlayGfx.strokePath();
      const arrowLen = Math.min(82, Math.max(10, m.outputRate * 58));
      const arrowX = cx + waterTopR + 14;
      this.overlayGfx.lineStyle(3.5, 3462041, 0.95);
      this.overlayGfx.beginPath();
      this.overlayGfx.moveTo(arrowX, waterTopY);
      this.overlayGfx.lineTo(arrowX, waterTopY - arrowLen);
      this.overlayGfx.strokePath();
      this.overlayGfx.fillStyle(3462041, 1);
      this.overlayGfx.fillTriangle(
        arrowX,
        waterTopY - arrowLen - 8,
        arrowX - 6,
        waterTopY - arrowLen + 2,
        arrowX + 6,
        waterTopY - arrowLen + 2
      );
      this.dimLabels.const.setText(`R = ${CONE_RADIUS}m  |  H = ${CONE_HEIGHT}m`).setPosition(cx, coneBotY + 24).setVisible(true);
      this.dimLabels.primary.setText(`h = ${m.primaryVal.toFixed(2)} m`).setPosition(rulerX + 46, waterTopY).setVisible(true);
      this.dimLabels.secondary.setText(`r = ${m.secondaryVal.toFixed(2)} m`).setPosition(cx + waterTopR * 0.5, waterTopY + 18).setVisible(waterTopR > 26);
      this.dimLabels.rateVec.setText(`dh/dt = ${m.outputRate.toFixed(2)} m/s`).setPosition(Math.min(app.x + app.w - 74, arrowX + 54), waterTopY - arrowLen - 14).setVisible(true);
    }
    drawRippleScenario(app) {
      const m = this.sim.metrics;
      const cx = app.x + app.w * 0.62;
      const cy = app.y + app.h * 0.54;
      const maxPxR = Math.min(app.w * 0.28, app.h * 0.41, 155);
      this.drawIntakePipeAndPump(app, cx - maxPxR - 6, cy);
      this.gfx.fillStyle(465456, 0.72);
      this.gfx.fillCircle(cx, cy, maxPxR);
      this.gfx.lineStyle(3, 8246268, 0.88);
      this.gfx.strokeCircle(cx, cy, maxPxR);
      this.gfx.lineStyle(1, 3718648, 0.18);
      for (let frac = 0.25; frac < 1; frac += 0.25) {
        this.gfx.strokeCircle(cx, cy, maxPxR * frac);
      }
      const curR = Math.max(12, m.primaryVal / RIPPLE_MAX_R * maxPxR);
      this.gfx.fillStyle(959977, 0.32);
      this.gfx.fillCircle(cx, cy, curR);
      for (let k = 1; k <= 3; k++) {
        const tr = curR - k * 16;
        if (tr > 6) {
          this.gfx.lineStyle(2, 6809849, 0.45 / k);
          this.gfx.strokeCircle(cx, cy, tr);
        }
      }
      this.gfx.lineStyle(3.5, 6809849, 0.98);
      this.gfx.strokeCircle(cx, cy, curR);
      this.overlayGfx.lineStyle(2.5, 3462041, 0.95);
      this.overlayGfx.beginPath();
      this.overlayGfx.moveTo(cx, cy);
      this.overlayGfx.lineTo(cx + curR, cy);
      this.overlayGfx.strokePath();
      this.overlayGfx.fillStyle(3462041, 1);
      this.overlayGfx.fillCircle(cx, cy, 4);
      this.dimLabels.const.setText("Circular Basin  |  A = \u03C0r\xB2").setPosition(cx, cy - maxPxR - 18).setVisible(true);
      this.dimLabels.primary.setText(`r = ${m.primaryVal.toFixed(2)} m`).setPosition(cx + curR * 0.5, cy - 16).setVisible(true);
      this.dimLabels.secondary.setText(`A = ${m.secondaryVal.toFixed(1)} m\xB2`).setPosition(cx, cy + 20).setVisible(true);
      this.dimLabels.rateVec.setText(`dA/dt = ${m.outputRate.toFixed(1)} m\xB2/s`).setPosition(cx, cy + maxPxR - 20).setVisible(true);
    }
    drawLadderScenario(app) {
      const m = this.sim.metrics;
      const originX = app.x + app.w * 0.44;
      const floorY = app.y + app.h * 0.84;
      const scalePx = Math.min(app.w * 0.46 / LADDER_LENGTH, app.h * 0.68 / LADDER_LENGTH);
      this.drawIntakePipeAndPump(app, originX - 10, floorY - 12);
      const wallH = LADDER_LENGTH * scalePx + 14;
      const floorW = LADDER_LENGTH * scalePx + 24;
      this.gfx.fillStyle(1976635, 0.9);
      this.gfx.fillRect(originX - 14, floorY - wallH, 14, wallH + 14);
      this.gfx.fillRect(originX - 14, floorY, floorW + 14, 14);
      this.gfx.lineStyle(2, 6583435, 0.85);
      this.gfx.strokeRect(originX - 14, floorY - wallH, 14, wallH + 14);
      this.gfx.strokeRect(originX - 14, floorY, floorW + 14, 14);
      const baseX = originX + m.primaryVal * scalePx;
      const topY = floorY - m.secondaryVal * scalePx;
      this.gfx.lineStyle(6, 959977, 0.75);
      this.gfx.beginPath();
      this.gfx.moveTo(originX, floorY - 6);
      this.gfx.lineTo(baseX, floorY - 6);
      this.gfx.strokePath();
      this.gfx.lineStyle(8, 3718648, 0.35);
      this.gfx.beginPath();
      this.gfx.moveTo(originX + 4, topY);
      this.gfx.lineTo(baseX, floorY - 4);
      this.gfx.strokePath();
      this.gfx.lineStyle(4, 14742270, 0.95);
      this.gfx.beginPath();
      this.gfx.moveTo(originX + 4, topY);
      this.gfx.lineTo(baseX, floorY - 4);
      this.gfx.strokePath();
      this.overlayGfx.fillStyle(16096779, 1);
      this.overlayGfx.fillCircle(originX + 4, topY, 6);
      this.overlayGfx.fillCircle(baseX, floorY - 4, 6);
      const arrowLen = Math.min(76, Math.max(12, Math.abs(m.outputRate) * 20));
      this.overlayGfx.lineStyle(3.5, 3462041, 0.95);
      this.overlayGfx.beginPath();
      this.overlayGfx.moveTo(originX + 20, topY);
      this.overlayGfx.lineTo(originX + 20, topY + arrowLen);
      this.overlayGfx.strokePath();
      this.overlayGfx.fillStyle(3462041, 1);
      this.overlayGfx.fillTriangle(
        originX + 20,
        topY + arrowLen + 8,
        originX + 14,
        topY + arrowLen - 2,
        originX + 26,
        topY + arrowLen - 2
      );
      this.dimLabels.const.setText("L = 10.0 m").setPosition((originX + baseX) * 0.5 + 24, (topY + floorY) * 0.5 - 14).setVisible(true);
      this.dimLabels.primary.setText(`x = ${m.primaryVal.toFixed(2)} m`).setPosition((originX + baseX) * 0.5, floorY + 24).setVisible(true);
      this.dimLabels.secondary.setText(`y = ${m.secondaryVal.toFixed(2)} m`).setPosition(originX - 54, (topY + floorY) * 0.5).setVisible(true);
      this.dimLabels.rateVec.setText(`dy/dt = ${m.outputRate.toFixed(2)} m/s`).setPosition(originX + 86, topY + arrowLen * 0.5).setVisible(true);
    }
    drawGaugeDeck(area) {
      const m = this.sim.metrics;
      const def = SCENARIOS[this.sim.scenario];
      this.gfx.fillStyle(397860, 0.78);
      this.gfx.fillRoundedRect(area.x, area.y, area.w, area.h, 12);
      this.gfx.lineStyle(1.5, 3718648, 0.28);
      this.gfx.strokeRoundedRect(area.x, area.y, area.w, area.h, 12);
      const showSparkline = area.w >= 540;
      const sparkW = showSparkline ? Math.min(200, area.w * 0.27) : 0;
      const gaugesW = area.w - sparkW - (showSparkline ? 14 : 0);
      const colW = gaugesW / 3;
      const cy = area.y + area.h * 0.54;
      const dialR = Math.min(colW * 0.34, area.h * 0.36, 46);
      const pNorm = Math.max(0, Math.min(1, this.sim.pressure / 100));
      const isCritical = this.sim.clogActive || pNorm > 0.72;
      const pulse = 0.5 + 0.5 * Math.sin(this.sim.elapsed * 16);
      const gauges = [
        {
          title: `INPUT ${m.inputRateLabel}`,
          valText: m.inputRate.toFixed(1),
          unit: m.inputRateUnit,
          norm: m.inputRate / Math.max(0.1, def.maxInputRate),
          color: 16096779,
          textColor: "#fbbf24",
          danger: false
        },
        {
          title: `LIVE ${m.outputRateLabel}`,
          valText: m.outputRate.toFixed(2),
          unit: m.outputRateUnit,
          norm: Math.min(1, Math.abs(m.outputRate) / def.maxOutputGauge),
          color: 2282478,
          textColor: "#67e8f9",
          danger: false
        },
        {
          title: this.sim.clogActive ? "CLOG PRESSURE!" : "PIPE PRESSURE",
          valText: `${Math.round(this.sim.pressure)}%`,
          unit: this.sim.clogActive ? "CRITICAL" : "NOMINAL",
          norm: pNorm,
          color: isCritical ? 15680580 : pNorm > 0.5 ? 16096779 : 1096065,
          textColor: isCritical ? pulse > 0.5 ? "#fecaca" : "#ef4444" : "#34d399",
          danger: isCritical
        }
      ];
      gauges.forEach((g, idx) => {
        const gx = area.x + colW * (idx + 0.5);
        if (idx === 2) {
          this.pressureGaugePos = { x: gx, y: cy };
        }
        if (g.danger) {
          this.gfx.fillStyle(15680580, 0.16 + pulse * 0.22);
          this.gfx.fillRoundedRect(gx - colW * 0.45, area.y + 6, colW * 0.9, area.h - 12, 10);
          this.gfx.lineStyle(2, 16281969, 0.55 + pulse * 0.4);
          this.gfx.strokeRoundedRect(gx - colW * 0.45, area.y + 6, colW * 0.9, area.h - 12, 10);
        }
        const startDeg = 145;
        const endDeg = 395;
        const sweepRad = import_phaser.default.Math.DegToRad(endDeg - startDeg);
        const startRad = import_phaser.default.Math.DegToRad(startDeg);
        this.gfx.lineStyle(6, 1452871, 0.95);
        this.gfx.beginPath();
        this.gfx.arc(gx, cy + 4, dialR, startRad, startRad + sweepRad, false);
        this.gfx.strokePath();
        const clamped = Math.max(0.01, Math.min(1, g.norm));
        this.gfx.lineStyle(6, g.color, 0.95);
        this.gfx.beginPath();
        this.gfx.arc(gx, cy + 4, dialR, startRad, startRad + sweepRad * clamped, false);
        this.gfx.strokePath();
        const needleAng = startRad + sweepRad * clamped;
        this.overlayGfx.lineStyle(2.5, 16777215, 0.92);
        this.overlayGfx.beginPath();
        this.overlayGfx.moveTo(gx, cy + 4);
        this.overlayGfx.lineTo(
          gx + Math.cos(needleAng) * (dialR - 5),
          cy + 4 + Math.sin(needleAng) * (dialR - 5)
        );
        this.overlayGfx.strokePath();
        const t = this.gaugeTexts[idx];
        t.title.setText(g.title).setColor(g.danger ? "#fca5a5" : "#94c5e8").setPosition(gx, area.y + 16);
        t.value.setText(g.valText).setColor(g.textColor).setFontSize(area.h < 110 ? "14px" : "18px").setPosition(gx, cy + 20);
        t.unit.setText(g.unit).setColor(g.danger ? "#f87171" : "#7aa5c4").setPosition(gx, area.y + area.h - 13);
      });
      if (showSparkline) {
        const sx = area.x + gaugesW + 6;
        const sy = area.y + 26;
        const sw = sparkW - 14;
        const sh = area.h - 38;
        this.gfx.fillStyle(265498, 0.85);
        this.gfx.fillRoundedRect(sx, sy, sw, sh, 8);
        this.gfx.lineStyle(1, 3718648, 0.3);
        this.gfx.strokeRoundedRect(sx, sy, sw, sh, 8);
        this.dimLabels.sparklineTitle.setText(`${m.outputRateLabel} TREND`).setPosition(sx + sw / 2, area.y + 14).setVisible(true);
        const hist = this.sim.rateHistory;
        if (hist.length > 1) {
          const maxVal = Math.max(def.maxOutputGauge * 0.5, ...hist);
          this.overlayGfx.lineStyle(2.2, 2282478, 0.95);
          this.overlayGfx.beginPath();
          hist.forEach((v, i) => {
            const px = sx + 6 + i / (hist.length - 1) * (sw - 12);
            const py = sy + sh - 6 - Math.min(maxVal, v) / maxVal * (sh - 12);
            if (i === 0) this.overlayGfx.moveTo(px, py);
            else this.overlayGfx.lineTo(px, py);
          });
          this.overlayGfx.strokePath();
        }
      } else {
        this.dimLabels.sparklineTitle.setVisible(false);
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

  // src/systems/audio.ts
  function makeDistortionCurve(amount) {
    const samples = 256;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    const k = Math.max(1, amount);
    for (let i = 0; i < samples; i++) {
      const x = i * 2 / samples - 1;
      curve[i] = (3 + k) * x * 20 * (Math.PI / 180) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }
  var LabAudio = class {
    manager;
    unlocked = false;
    bgmLoaded = false;
    // Continuous hydraulics & clog rumble nodes
    flowGain = null;
    flowFilter = null;
    rumbleGain = null;
    rumbleOsc1 = null;
    rumbleOsc2 = null;
    rumbleShaper = null;
    rumbleFilter = null;
    lastValveClickAt = 0;
    lastSparkAt = 0;
    constructor() {
      this.manager = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.72,
        muteStorageKey: "flux_flow_lab_mute",
        defaultSfxMinGapMs: 40
      });
    }
    async unlockAndStart() {
      if (this.unlocked) return;
      this.unlocked = true;
      try {
        await this.manager.unlock();
        if (!this.bgmLoaded) {
          this.bgmLoaded = true;
          const res = await this.manager.load({ bgm: "assets/audio/lab_bgm.mp3" });
          if (res.loaded.includes("bgm")) {
            this.manager.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 600 });
          }
        }
        this.initContinuousSynths();
      } catch {
      }
    }
    initContinuousSynths() {
      const ctx = this.manager.context;
      const sfxBus = this.manager.sfxGain;
      if (!ctx || !sfxBus || this.flowGain) return;
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.12) * 0.45;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuffer;
      noiseSrc.loop = true;
      this.flowFilter = ctx.createBiquadFilter();
      this.flowFilter.type = "bandpass";
      this.flowFilter.frequency.value = 520;
      this.flowFilter.Q.value = 1.4;
      this.flowGain = ctx.createGain();
      this.flowGain.gain.value = 1e-4;
      noiseSrc.connect(this.flowFilter);
      this.flowFilter.connect(this.flowGain);
      this.flowGain.connect(sfxBus);
      noiseSrc.start();
      this.rumbleOsc1 = ctx.createOscillator();
      this.rumbleOsc1.type = "sine";
      this.rumbleOsc1.frequency.value = 42;
      this.rumbleOsc2 = ctx.createOscillator();
      this.rumbleOsc2.type = "sawtooth";
      this.rumbleOsc2.frequency.value = 56;
      this.rumbleShaper = ctx.createWaveShaper();
      this.rumbleShaper.curve = makeDistortionCurve(28);
      this.rumbleShaper.oversample = "2x";
      this.rumbleFilter = ctx.createBiquadFilter();
      this.rumbleFilter.type = "lowpass";
      this.rumbleFilter.frequency.value = 135;
      this.rumbleFilter.Q.value = 4.2;
      this.rumbleGain = ctx.createGain();
      this.rumbleGain.gain.value = 1e-4;
      this.rumbleOsc1.connect(this.rumbleShaper);
      this.rumbleOsc2.connect(this.rumbleShaper);
      this.rumbleShaper.connect(this.rumbleFilter);
      this.rumbleFilter.connect(this.rumbleGain);
      this.rumbleGain.connect(sfxBus);
      this.rumbleOsc1.start();
      this.rumbleOsc2.start();
    }
    updateContinuous(isRunning, normalizedFlow, pressurePct, clogActive) {
      const ctx = this.manager.context;
      if (!ctx || !this.flowGain || !this.flowFilter || !this.rumbleGain || !this.rumbleFilter) return;
      const now = ctx.currentTime;
      const targetFlowGain = isRunning && normalizedFlow > 0.02 ? 0.03 + normalizedFlow * 0.11 : 1e-4;
      const targetFlowFreq = 320 + normalizedFlow * 680;
      this.flowGain.gain.setTargetAtTime(targetFlowGain, now, 0.08);
      this.flowFilter.frequency.setTargetAtTime(targetFlowFreq, now, 0.08);
      const pressureNorm = Math.max(0, Math.min(1, pressurePct / 100));
      const clogBoost = clogActive ? 1 : 0.35;
      const rumbleLevel = isRunning && (clogActive || pressureNorm > 0.45) ? Math.min(0.42, (0.04 + pressureNorm * pressureNorm * 0.38) * clogBoost) : 1e-4;
      this.rumbleGain.gain.setTargetAtTime(rumbleLevel, now, 0.07);
      this.rumbleFilter.frequency.setTargetAtTime(95 + pressureNorm * 240, now, 0.07);
      if (this.rumbleOsc1 && this.rumbleOsc2) {
        this.rumbleOsc1.frequency.setTargetAtTime(38 + pressureNorm * 18, now, 0.08);
        this.rumbleOsc2.frequency.setTargetAtTime(52 + pressureNorm * 26, now, 0.08);
      }
      if (this.rumbleShaper && clogActive && pressureNorm > 0.65) {
        this.rumbleShaper.curve = makeDistortionCurve(30 + pressureNorm * 90);
      }
    }
    playValveClick(pitchRatio = 0.5) {
      const ctx = this.manager.context;
      const sfx = this.manager.sfxGain;
      if (!ctx || !sfx) return;
      const nowMs = performance.now();
      if (nowMs - this.lastValveClickAt < 45) return;
      this.lastValveClickAt = nowMs;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(380 + pitchRatio * 340, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.045);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.05);
      osc.connect(gain);
      gain.connect(sfx);
      osc.start(now);
      osc.stop(now + 0.055);
    }
    playSpark() {
      const ctx = this.manager.context;
      const sfx = this.manager.sfxGain;
      if (!ctx || !sfx) return;
      const nowMs = performance.now();
      if (nowMs - this.lastSparkAt < 110) return;
      this.lastSparkAt = nowMs;
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.06);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 2600;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.06);
      src.connect(hp);
      hp.connect(g);
      g.connect(sfx);
      src.start(now);
    }
    playClogAlert() {
      const ctx = this.manager.context;
      const sfx = this.manager.sfxGain;
      if (!ctx || !sfx) return;
      const now = ctx.currentTime;
      [0, 0.16].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(220, now + offset);
        osc.frequency.linearRampToValueAtTime(155, now + offset + 0.13);
        gain.gain.setValueAtTime(0.18, now + offset);
        gain.gain.exponentialRampToValueAtTime(1e-3, now + offset + 0.14);
        osc.connect(gain);
        gain.connect(sfx);
        osc.start(now + offset);
        osc.stop(now + offset + 0.15);
      });
    }
    playPurgeHiss() {
      const ctx = this.manager.context;
      const sfx = this.manager.sfxGain;
      if (!ctx || !sfx) return;
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.32);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.4));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1800, now);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.3);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.32);
      src.connect(bp);
      bp.connect(g);
      g.connect(sfx);
      src.start(now);
    }
    playPredictionChime(tier) {
      const ctx = this.manager.context;
      const sfx = this.manager.sfxGain;
      if (!ctx || !sfx) return;
      const now = ctx.currentTime;
      const notes = tier === "exact" ? [523.25, 659.25, 783.99, 1046.5] : tier === "close" ? [440, 554.37, 659.25] : [220, 174.61];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = tier === "miss" ? "sawtooth" : "sine";
        const t0 = now + idx * 0.075;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(tier === "miss" ? 0.14 : 0.18, t0);
        g.gain.exponentialRampToValueAtTime(1e-3, t0 + (tier === "miss" ? 0.24 : 0.32));
        osc.connect(g);
        g.connect(sfx);
        osc.start(t0);
        osc.stop(t0 + 0.35);
      });
    }
    playStepSelect(correct) {
      const ctx = this.manager.context;
      const sfx = this.manager.sfxGain;
      if (!ctx || !sfx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = correct ? "sine" : "triangle";
      osc.frequency.setValueAtTime(correct ? 620 : 210, now);
      if (correct) osc.frequency.exponentialRampToValueAtTime(880, now + 0.11);
      else osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.16);
      osc.connect(g);
      g.connect(sfx);
      osc.start(now);
      osc.stop(now + 0.17);
    }
    playBlowout() {
      const ctx = this.manager.context;
      const sfx = this.manager.sfxGain;
      if (!ctx || !sfx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.55);
      g.gain.setValueAtTime(0.36, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.58);
      osc.connect(g);
      g.connect(sfx);
      osc.start(now);
      osc.stop(now + 0.6);
    }
    toggleMute() {
      return this.manager.toggleMute();
    }
    isMuted() {
      return this.manager.isMuted();
    }
  };

  // src/systems/hud.ts
  var LabHud = class {
    sim;
    audio;
    toastTimeout = null;
    labPanelCollapsed = false;
    // Cached DOM references
    titleOverlay = document.getElementById("title-overlay");
    gameoverOverlay = document.getElementById("gameover-overlay");
    btnStart = document.getElementById("btn-start-lab");
    btnRestart = document.getElementById("btn-restart-lab");
    hudScore = document.getElementById("hud-score");
    hudStreak = document.getElementById("hud-streak");
    shieldPips = [
      document.getElementById("shield-0"),
      document.getElementById("shield-1"),
      document.getElementById("shield-2")
    ];
    btnToggleLab = document.getElementById("btn-toggle-lab");
    btnMute = document.getElementById("btn-mute");
    labPanel = document.getElementById("lab-panel");
    btnFreezeSnap = document.getElementById("btn-freeze-snap");
    snapshotVals = document.getElementById("snapshot-vals");
    step1Card = document.getElementById("step-1-card");
    step1Badge = document.getElementById("step-1-badge");
    step1Options = document.getElementById("step-1-options");
    step2Card = document.getElementById("step-2-card");
    step2Badge = document.getElementById("step-2-badge");
    step2Options = document.getElementById("step-2-options");
    step3Title = document.getElementById("step-3-title");
    predictInput = document.getElementById("predict-input");
    predictUnit = document.getElementById("predict-unit");
    hintBox = document.getElementById("hint-box");
    btnHint = document.getElementById("btn-hint");
    btnVerify = document.getElementById("btn-verify");
    btnPlayPause = document.getElementById("btn-play-pause");
    btnReset = document.getElementById("btn-reset");
    valveLabel = document.getElementById("valve-label");
    valveSlider = document.getElementById("valve-slider");
    valveReadout = document.getElementById("valve-readout");
    btnPurge = document.getElementById("btn-purge");
    btnTriggerClog = document.getElementById("btn-trigger-clog");
    clogBanner = document.getElementById("clog-banner");
    feedbackToast = document.getElementById("feedback-toast");
    feedbackTitle = document.getElementById("feedback-title");
    feedbackBody = document.getElementById("feedback-body");
    goScore = document.getElementById("go-score");
    goPredictions = document.getElementById("go-predictions");
    goClogs = document.getElementById("go-clogs");
    scenarioButtons = Array.from(
      document.querySelectorAll(".scenario-tab")
    );
    constructor(sim, audio) {
      this.sim = sim;
      this.audio = audio;
      if (window.innerWidth <= 760 || window.innerHeight <= 460) {
        this.labPanelCollapsed = true;
        this.labPanel.classList.add("collapsed");
        this.btnToggleLab.classList.remove("active");
      }
      this.bindEvents();
      this.renderScenarioOptions(sim.scenario);
      this.syncState(sim.getSnapshot());
    }
    isLabPanelOpen() {
      return !this.labPanelCollapsed && window.innerWidth > 760;
    }
    bindEvents() {
      const startHandler = () => {
        void this.audio.unlockAndStart();
        this.sim.startGame();
      };
      this.btnStart.addEventListener("click", startHandler);
      this.btnRestart.addEventListener("click", () => {
        void this.audio.unlockAndStart();
        this.sim.restartGame();
      });
      this.scenarioButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          void this.audio.unlockAndStart();
          const id = btn.dataset.scenario;
          if (id) {
            this.audio.playValveClick(0.6);
            this.sim.selectScenario(id);
          }
        });
      });
      this.btnToggleLab.addEventListener("click", () => {
        this.labPanelCollapsed = !this.labPanelCollapsed;
        this.labPanel.classList.toggle("collapsed", this.labPanelCollapsed);
        this.btnToggleLab.classList.toggle("active", !this.labPanelCollapsed);
        this.audio.playValveClick(0.75);
      });
      this.btnMute.addEventListener("click", () => {
        void this.audio.unlockAndStart();
        const muted = this.audio.toggleMute();
        this.btnMute.textContent = muted ? "SFX Off" : "SFX On";
      });
      this.btnFreezeSnap.addEventListener("click", () => {
        void this.audio.unlockAndStart();
        this.sim.setPaused(true);
        this.hintBox.classList.remove("visible");
        this.predictInput.focus();
        this.audio.playValveClick(0.8);
      });
      this.btnPlayPause.addEventListener("click", () => {
        void this.audio.unlockAndStart();
        this.sim.togglePause();
        this.audio.playValveClick(0.5);
      });
      this.btnReset.addEventListener("click", () => {
        void this.audio.unlockAndStart();
        this.sim.resetScenarioState(this.sim.scenario);
        this.renderScenarioOptions(this.sim.scenario);
        this.hintBox.classList.remove("visible");
        this.predictInput.value = "";
        this.audio.playPurgeHiss();
      });
      this.valveSlider.addEventListener("input", () => {
        void this.audio.unlockAndStart();
        const val = parseFloat(this.valveSlider.value);
        const def = SCENARIOS[this.sim.scenario];
        this.sim.setFlowRate(val);
        this.audio.playValveClick(val / Math.max(1, def.maxInputRate));
      });
      this.btnPurge.addEventListener("click", () => {
        void this.audio.unlockAndStart();
        this.audio.playPurgeHiss();
        const cleared = this.sim.purgeClog();
        if (!cleared && this.sim.clogActive) {
          this.showToast(
            "warn",
            "Pressure Partially Vented",
            "Lower the intake valve flow below 45% to flush the clog completely!"
          );
        }
      });
      this.btnTriggerClog.addEventListener("click", () => {
        void this.audio.unlockAndStart();
        if (this.sim.paused) this.sim.setPaused(false);
        this.sim.triggerClog();
      });
      this.btnHint.addEventListener("click", () => {
        void this.audio.unlockAndStart();
        const def = SCENARIOS[this.sim.scenario];
        this.hintBox.textContent = def.formatHint(this.sim.metrics);
        this.hintBox.classList.toggle("visible");
        this.audio.playValveClick(0.65);
      });
      const verify = () => {
        void this.audio.unlockAndStart();
        const raw = parseFloat(this.predictInput.value);
        if (Number.isNaN(raw)) {
          this.showToast("warn", "Enter a Prediction", "Type your calculated instantaneous rate before verifying.");
          this.predictInput.focus();
          return;
        }
        const res = this.sim.verifyPrediction(raw);
        this.audio.playPredictionChime(res.tier);
        this.hintBox.classList.remove("visible");
      };
      this.btnVerify.addEventListener("click", verify);
      this.predictInput.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          verify();
        }
      });
      this.sim.on("stateChange", (snap) => this.syncState(snap));
      this.sim.on("scenarioChange", (id) => {
        this.renderScenarioOptions(id);
        this.hintBox.classList.remove("visible");
        this.predictInput.value = "";
      });
      this.sim.on("clogStarted", () => {
        this.audio.playClogAlert();
      });
      this.sim.on("clogCleared", (bonus) => {
        this.audio.playPredictionChime("close");
        this.showToast("success", `Pipe Clog Cleared! (+${bonus})`, "Manifold pressure stabilized safely.");
      });
      this.sim.on("pipeBlowout", (livesLeft) => {
        this.audio.playBlowout();
        this.showToast(
          "miss",
          "MANIFOLD PRESSURE BLOWOUT!",
          livesLeft > 0 ? `Backup line engaged. ${livesLeft} pipe integrity shield${livesLeft === 1 ? "" : "s"} remaining.` : "All hydraulic lines ruptured!"
        );
      });
      this.sim.on("predictionChecked", (res) => {
        const sign = res.actual < 0 ? "" : "";
        if (res.tier === "exact") {
          this.showToast(
            "success",
            `EXACT PREDICTION! (+${res.pointsAwarded} pts)`,
            `Predicted: ${res.predicted.toFixed(3)} | Actual: ${sign}${res.actual.toFixed(3)} (${res.percentError.toFixed(1)}% err)`
          );
        } else if (res.tier === "close") {
          this.showToast(
            "warn",
            `CLOSE ESTIMATE! (+${res.pointsAwarded} pts)`,
            `Predicted: ${res.predicted.toFixed(3)} | Actual: ${sign}${res.actual.toFixed(3)} (${res.percentError.toFixed(1)}% err)`
          );
        } else {
          this.showToast(
            "miss",
            "RATE MISMATCH \u2014 Check Formula",
            `Predicted: ${res.predicted.toFixed(3)} | Actual: ${sign}${res.actual.toFixed(3)} | ${res.formulaSummary}`
          );
        }
      });
    }
    renderScenarioOptions(id) {
      const def = SCENARIOS[id];
      this.valveLabel.textContent = def.inputLabel;
      this.valveSlider.min = String(def.minInputRate);
      this.valveSlider.max = String(def.maxInputRate);
      this.valveSlider.step = String(def.inputStep);
      this.valveSlider.value = String(this.sim.flowRate);
      this.step3Title.textContent = `3. Predict Instantaneous ${def.outputLabel}`;
      this.predictUnit.textContent = def.outputUnit;
      this.step1Card.classList.remove("solved");
      this.step1Badge.textContent = "Select";
      this.step2Card.classList.remove("solved");
      this.step2Badge.textContent = "Select";
      this.step1Options.innerHTML = "";
      def.step1Options.forEach((opt) => {
        const btn = document.createElement("button");
        btn.className = "eq-btn";
        btn.textContent = opt.label;
        btn.addEventListener("click", () => {
          void this.audio.unlockAndStart();
          if (opt.isCorrect) {
            this.sim.step1Solved = true;
            this.step1Card.classList.add("solved");
            this.step1Badge.textContent = "Linked";
            Array.from(this.step1Options.children).forEach((c) => c.classList.remove("wrong"));
            btn.classList.add("correct");
            this.audio.playStepSelect(true);
          } else {
            btn.classList.add("wrong");
            this.audio.playStepSelect(false);
          }
        });
        this.step1Options.appendChild(btn);
      });
      this.step2Options.innerHTML = "";
      def.step2Options.forEach((opt) => {
        const btn = document.createElement("button");
        btn.className = "eq-btn";
        btn.textContent = opt.label;
        btn.addEventListener("click", () => {
          void this.audio.unlockAndStart();
          if (opt.isCorrect) {
            this.sim.step2Solved = true;
            this.step2Card.classList.add("solved");
            this.step2Badge.textContent = "Ready";
            Array.from(this.step2Options.children).forEach((c) => c.classList.remove("wrong"));
            btn.classList.add("correct");
            this.audio.playStepSelect(true);
          } else {
            btn.classList.add("wrong");
            this.audio.playStepSelect(false);
          }
        });
        this.step2Options.appendChild(btn);
      });
    }
    syncState(snap) {
      this.titleOverlay.classList.toggle("hidden", snap.screen !== "title");
      this.gameoverOverlay.classList.toggle("hidden", snap.screen !== "gameover");
      if (snap.screen === "gameover") {
        this.goScore.textContent = String(snap.score);
        this.goPredictions.textContent = String(snap.predictionsCorrect);
        this.goClogs.textContent = String(snap.clogsCleared);
      }
      this.scenarioButtons.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.scenario === snap.scenario);
      });
      this.hudScore.textContent = String(snap.score);
      this.hudStreak.textContent = String(snap.streak);
      this.shieldPips.forEach((pip, idx) => {
        pip.classList.toggle("lost", idx >= snap.lives);
      });
      this.btnPlayPause.textContent = snap.paused ? "Resume" : "Pause";
      this.btnFreezeSnap.textContent = snap.paused ? "Snapshot Frozen" : "Freeze Snapshot";
      const def = SCENARIOS[snap.scenario];
      this.valveSlider.value = String(snap.flowRate);
      this.valveReadout.textContent = `${snap.flowRate.toFixed(1)} ${def.inputUnit}`;
      this.snapshotVals.innerHTML = def.formatSnapshot(snap.metrics);
      this.clogBanner.classList.toggle("visible", snap.clogActive && snap.screen === "playing");
      this.btnPurge.classList.toggle("urgent", snap.clogActive && snap.screen === "playing");
    }
    tickLiveReadouts() {
      const snap = this.sim.getSnapshot();
      const def = SCENARIOS[snap.scenario];
      this.snapshotVals.innerHTML = def.formatSnapshot(snap.metrics);
      this.clogBanner.classList.toggle("visible", snap.clogActive && snap.screen === "playing");
      this.btnPurge.classList.toggle("urgent", snap.clogActive && snap.screen === "playing");
      if (this.hintBox.classList.contains("visible")) {
        this.hintBox.textContent = def.formatHint(snap.metrics);
      }
    }
    showToast(type, title, body) {
      this.feedbackToast.className = `feedback-toast visible ${type}`;
      this.feedbackTitle.textContent = title;
      this.feedbackBody.textContent = body;
      if (this.toastTimeout !== null) {
        window.clearTimeout(this.toastTimeout);
      }
      this.toastTimeout = window.setTimeout(() => {
        this.feedbackToast.classList.remove("visible");
      }, 5200);
    }
  };

  // ../home/sandbox/node_modules/eventemitter3/index.mjs
  var import_index = __toESM(require_eventemitter3(), 1);
  var eventemitter3_default = import_index.default;

  // src/systems/simulation.ts
  var LabSimulation = class extends eventemitter3_default {
    screen = "title";
    scenario = "cone";
    paused = false;
    score = 0;
    streak = 0;
    lives = 3;
    predictionsCorrect = 0;
    clogsCleared = 0;
    // Scenario continuous state value: h for cone, r for ripple, x for ladder
    stateVal = 1.6;
    flowRate = SCENARIOS.cone.defaultInputRate;
    // Hydraulics & pipe clog state
    pressure = 24;
    // 0..100 %
    clogActive = false;
    clogSeverity = 0;
    // 0..1
    clogTimer = 14;
    // seconds until next periodic clog
    lowFlowClearTimer = 0;
    sparkCooldown = 0;
    // Equation Lab step progress
    step1Solved = false;
    step2Solved = false;
    // Recent history of output derivative for live sparkline chart
    rateHistory = [];
    historySampleTimer = 0;
    // Simulation time
    elapsed = 0;
    constructor() {
      super();
      this.resetScenarioState("cone");
    }
    get metrics() {
      return computeMetrics(this.scenario, this.stateVal, this.flowRate);
    }
    getSnapshot() {
      return {
        screen: this.screen,
        scenario: this.scenario,
        paused: this.paused,
        score: this.score,
        streak: this.streak,
        lives: this.lives,
        predictionsCorrect: this.predictionsCorrect,
        clogsCleared: this.clogsCleared,
        flowRate: this.flowRate,
        pressure: this.pressure,
        clogActive: this.clogActive,
        clogSeverity: this.clogSeverity,
        metrics: this.metrics,
        step1Solved: this.step1Solved,
        step2Solved: this.step2Solved,
        player: {
          x: this.stateVal,
          y: this.metrics.secondaryVal,
          flowRate: this.flowRate
        }
      };
    }
    startGame() {
      this.screen = "playing";
      this.score = 0;
      this.streak = 0;
      this.lives = 3;
      this.predictionsCorrect = 0;
      this.clogsCleared = 0;
      this.paused = false;
      this.resetScenarioState(this.scenario);
      this.emit("stateChange", this.getSnapshot());
    }
    restartGame() {
      this.startGame();
    }
    selectScenario(id) {
      if (this.scenario === id) return;
      this.scenario = id;
      this.resetScenarioState(id);
      this.emit("scenarioChange", id);
      this.emit("stateChange", this.getSnapshot());
    }
    resetScenarioState(id = this.scenario) {
      const def = SCENARIOS[id];
      this.flowRate = def.defaultInputRate;
      this.stateVal = id === "cone" ? 1.5 : id === "ripple" ? 1.1 : 2.6;
      this.pressure = 22;
      this.clogActive = false;
      this.clogSeverity = 0;
      this.clogTimer = 15;
      this.lowFlowClearTimer = 0;
      this.step1Solved = false;
      this.step2Solved = false;
      this.rateHistory = [Math.abs(this.metrics.outputRate)];
      this.historySampleTimer = 0;
      this.emit("stateChange", this.getSnapshot());
    }
    setPaused(p) {
      if (this.screen !== "playing") return;
      this.paused = p;
      this.emit("stateChange", this.getSnapshot());
    }
    togglePause() {
      this.setPaused(!this.paused);
    }
    setFlowRate(rate) {
      const def = SCENARIOS[this.scenario];
      const clamped = Math.max(def.minInputRate, Math.min(def.maxInputRate, rate));
      this.flowRate = Math.round(clamped * 10) / 10;
      this.emit("stateChange", this.getSnapshot());
    }
    adjustFlowRate(delta) {
      this.setFlowRate(this.flowRate + delta);
    }
    triggerClog() {
      if (this.screen !== "playing" || this.clogActive) return;
      this.clogActive = true;
      this.clogSeverity = 0.72;
      this.lowFlowClearTimer = 0;
      this.pressure = Math.max(this.pressure, 48);
      this.emit("clogStarted");
      this.emit("stateChange", this.getSnapshot());
    }
    purgeClog() {
      if (!this.clogActive) {
        this.pressure = Math.max(12, this.pressure - 18);
        this.emit("stateChange", this.getSnapshot());
        return false;
      }
      const def = SCENARIOS[this.scenario];
      const safeThreshold = def.maxInputRate * 0.45;
      if (this.flowRate <= safeThreshold) {
        this.clearClog(100);
        return true;
      } else {
        this.clogSeverity = Math.max(0, this.clogSeverity - 0.35);
        this.pressure = Math.max(25, this.pressure - 22);
        if (this.clogSeverity <= 0.08) {
          this.clearClog(80);
          return true;
        }
        this.emit("stateChange", this.getSnapshot());
        return false;
      }
    }
    clearClog(bonus) {
      this.clogActive = false;
      this.clogSeverity = 0;
      this.lowFlowClearTimer = 0;
      this.pressure = Math.max(18, this.pressure - 42);
      this.clogTimer = 18 + Math.random() * 9;
      this.clogsCleared += 1;
      this.score += bonus;
      this.emit("clogCleared", bonus);
      this.emit("stateChange", this.getSnapshot());
    }
    verifyPrediction(predicted) {
      const m = this.metrics;
      const actual = m.outputRate;
      const denom = Math.max(0.05, Math.abs(actual));
      const percentError = Math.abs(predicted - actual) / denom * 100;
      let tier = "miss";
      let points = 0;
      const stepBonus = (this.step1Solved ? 25 : 0) + (this.step2Solved ? 25 : 0);
      if (percentError <= 4.5) {
        tier = "exact";
        this.streak += 1;
        this.predictionsCorrect += 1;
        points = 200 + stepBonus + Math.min(150, (this.streak - 1) * 35);
      } else if (percentError <= 12) {
        tier = "close";
        this.streak += 1;
        this.predictionsCorrect += 1;
        points = 100 + stepBonus + Math.min(80, (this.streak - 1) * 20);
      } else {
        tier = "miss";
        this.streak = 0;
        points = 0;
      }
      this.score += points;
      this.paused = false;
      const def = SCENARIOS[this.scenario];
      const result = {
        predicted,
        actual,
        percentError,
        tier,
        pointsAwarded: points,
        formulaSummary: def.formatHint(m)
      };
      this.emit("predictionChecked", result);
      this.emit("stateChange", this.getSnapshot());
      return result;
    }
    step(dt) {
      const safeDt = Math.min(0.1, Math.max(0, dt));
      if (safeDt <= 0) return;
      this.elapsed += safeDt;
      if (this.screen === "title") {
        this.stepScenarioPhysics(safeDt * 0.75);
        this.pressure = 24 + Math.sin(this.elapsed * 1.8) * 3;
        this.sampleHistory(safeDt);
        return;
      }
      if (this.screen !== "playing" || this.paused) {
        return;
      }
      this.stepScenarioPhysics(safeDt);
      this.stepPressureAndClogs(safeDt);
      this.sampleHistory(safeDt);
    }
    stepScenarioPhysics(dt) {
      const rate = this.flowRate;
      if (this.scenario === "cone") {
        const currentV = Math.PI / 12 * Math.pow(this.stateVal, 3);
        const nextV = currentV + rate * dt;
        let nextH = Math.cbrt(12 * nextV / Math.PI);
        if (nextH >= CONE_HEIGHT * 0.97) {
          nextH = 1.25;
          this.rateHistory = [];
        }
        this.stateVal = Math.max(0.9, nextH);
      } else if (this.scenario === "ripple") {
        let nextR = this.stateVal + rate * dt;
        if (nextR >= RIPPLE_MAX_R * 0.96) {
          nextR = 0.8;
          this.rateHistory = [];
        }
        this.stateVal = Math.max(0.6, nextR);
      } else {
        let nextX = this.stateVal + rate * dt;
        if (nextX >= 9.25) {
          nextX = 2;
          this.rateHistory = [];
        }
        this.stateVal = Math.max(1.5, nextX);
      }
    }
    stepPressureAndClogs(dt) {
      const def = SCENARIOS[this.scenario];
      const flowNorm = this.flowRate / Math.max(0.1, def.maxInputRate);
      if (!this.clogActive) {
        const targetP = 12 + flowNorm * 36;
        this.pressure += (targetP - this.pressure) * Math.min(1, dt * 2.4);
        if (flowNorm > 0.25) {
          this.clogTimer -= dt;
          if (this.clogTimer <= 0) {
            this.triggerClog();
          }
        }
      } else {
        const safeFlowNorm = 0.35;
        if (flowNorm > safeFlowNorm) {
          const riseRate = 9 + (flowNorm - safeFlowNorm) * 34 * this.clogSeverity;
          this.pressure = Math.min(100, this.pressure + riseRate * dt);
          this.lowFlowClearTimer = Math.max(0, this.lowFlowClearTimer - dt * 0.5);
        } else {
          this.pressure = Math.max(18, this.pressure - 22 * dt);
          this.lowFlowClearTimer += dt;
          if (this.lowFlowClearTimer >= 1.5) {
            this.clearClog(120);
            return;
          }
        }
        if (this.pressure >= 70) {
          this.sparkCooldown -= dt;
          if (this.sparkCooldown <= 0) {
            this.sparkCooldown = Math.max(0.12, 0.42 - (this.pressure - 70) / 30 * 0.28);
            this.emit("sparkBurst", (this.pressure - 65) / 35);
          }
        }
        if (this.pressure >= 100) {
          this.lives = Math.max(0, this.lives - 1);
          this.clogActive = false;
          this.clogSeverity = 0;
          this.pressure = 25;
          this.clogTimer = 16;
          this.streak = 0;
          this.emit("pipeBlowout", this.lives);
          if (this.lives <= 0) {
            this.screen = "gameover";
            this.paused = true;
          }
          this.emit("stateChange", this.getSnapshot());
        }
      }
    }
    sampleHistory(dt) {
      this.historySampleTimer += dt;
      if (this.historySampleTimer >= 0.12) {
        this.historySampleTimer = 0;
        this.rateHistory.push(Math.abs(this.metrics.outputRate));
        if (this.rateHistory.length > 70) {
          this.rateHistory.shift();
        }
      }
    }
  };

  // src/main.ts
  async function boot() {
    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch {
      }
    }
    const simulation = new LabSimulation();
    const audio = new LabAudio();
    const hud = new LabHud(simulation, audio);
    const labScene = new LabScene();
    labScene.bindSystems(simulation, audio, hud);
    const game = new import_phaser2.default.Game({
      type: import_phaser2.default.AUTO,
      parent: "game-container",
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: "#07111f",
      scale: {
        mode: import_phaser2.default.Scale.RESIZE,
        autoCenter: import_phaser2.default.Scale.NO_CENTER
      },
      render: {
        antialias: true,
        mipmapFilter: "LINEAR_MIPMAP_LINEAR"
      },
      scene: [labScene]
    });
    game.events.once("ready", () => {
      const canvas = game.canvas;
      if (canvas) {
        canvas.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
        });
      }
    });
    window.addEventListener("keydown", (e) => {
      const active = document.activeElement;
      const isTyping = active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA");
      if (simulation.screen === "title" && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        void audio.unlockAndStart();
        simulation.startGame();
        return;
      }
      if (simulation.screen === "gameover" && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        void audio.unlockAndStart();
        simulation.restartGame();
        return;
      }
      if (isTyping || simulation.screen !== "playing") return;
      const def = SCENARIOS[simulation.scenario];
      if (e.code === "Space") {
        e.preventDefault();
        void audio.unlockAndStart();
        simulation.togglePause();
        audio.playValveClick(0.5);
      } else if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "ArrowRight" || e.code === "KeyD") {
        e.preventDefault();
        void audio.unlockAndStart();
        simulation.adjustFlowRate(def.inputStep);
        audio.playValveClick(simulation.flowRate / Math.max(1, def.maxInputRate));
      } else if (e.code === "ArrowDown" || e.code === "KeyS" || e.code === "ArrowLeft" || e.code === "KeyA") {
        e.preventDefault();
        void audio.unlockAndStart();
        simulation.adjustFlowRate(-def.inputStep);
        audio.playValveClick(simulation.flowRate / Math.max(1, def.maxInputRate));
      } else if (e.code === "KeyP") {
        e.preventDefault();
        void audio.unlockAndStart();
        audio.playPurgeHiss();
        simulation.purgeClog();
      } else if (e.code === "KeyR") {
        e.preventDefault();
        void audio.unlockAndStart();
        simulation.resetScenarioState(simulation.scenario);
        audio.playPurgeHiss();
      } else if (e.code === "KeyC") {
        e.preventDefault();
        void audio.unlockAndStart();
        simulation.triggerClog();
      }
    });
    let lastGamepadPulse = 0;
    const pollGamepad = (ts) => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads && pads[0];
      if (pad && simulation.screen === "playing" && ts - lastGamepadPulse > 140) {
        const def = SCENARIOS[simulation.scenario];
        const axisY = pad.axes[1] || 0;
        if (axisY < -0.5 || pad.buttons[12]?.pressed) {
          simulation.adjustFlowRate(def.inputStep);
          lastGamepadPulse = ts;
        } else if (axisY > 0.5 || pad.buttons[13]?.pressed) {
          simulation.adjustFlowRate(-def.inputStep);
          lastGamepadPulse = ts;
        }
        if (pad.buttons[0]?.pressed) {
          simulation.purgeClog();
          lastGamepadPulse = ts + 220;
        }
        if (pad.buttons[9]?.pressed) {
          simulation.togglePause();
          lastGamepadPulse = ts + 260;
        }
      }
      requestAnimationFrame(pollGamepad);
    };
    requestAnimationFrame(pollGamepad);
    window.game = {
      get state() {
        return simulation.getSnapshot();
      },
      sim(seconds) {
        const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          simulation.step(dt);
        }
        hud.syncState(simulation.getSnapshot());
      },
      pause() {
        simulation.setPaused(true);
      },
      resume() {
        simulation.setPaused(false);
      },
      start() {
        simulation.startGame();
      },
      restart() {
        simulation.restartGame();
      },
      selectScenario(id) {
        simulation.selectScenario(id);
      },
      setFlowRate(rate) {
        simulation.setFlowRate(rate);
      },
      triggerClog() {
        simulation.triggerClog();
      },
      purgeClog() {
        simulation.purgeClog();
      }
    };
  }
  void boot();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLVVlbkZFSi9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uLy4uL2hvbWUvc2FuZGJveC9ub2RlX21vZHVsZXMvZXZlbnRlbWl0dGVyMy9pbmRleC5qcyIsICIuLi9zcmMvbWFpbi50cyIsICIuLi9zcmMvc2NlbmVzL0xhYlNjZW5lLnRzIiwgIi4uL3NyYy9zY2VuYXJpb3MudHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9zeXN0ZW1zL2F1ZGlvLnRzIiwgIi4uL3NyYy9zeXN0ZW1zL2h1ZC50cyIsICIuLi8uLi9ob21lL3NhbmRib3gvbm9kZV9tb2R1bGVzL2V2ZW50ZW1pdHRlcjMvaW5kZXgubWpzIiwgIi4uL3NyYy9zeXN0ZW1zL3NpbXVsYXRpb24udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIm1vZHVsZS5leHBvcnRzID0gZ2xvYmFsVGhpcy5QaGFzZXI7XG4iLCAiJ3VzZSBzdHJpY3QnO1xuXG52YXIgaGFzID0gT2JqZWN0LnByb3RvdHlwZS5oYXNPd25Qcm9wZXJ0eVxuICAsIHByZWZpeCA9ICd+JztcblxuLyoqXG4gKiBDb25zdHJ1Y3RvciB0byBjcmVhdGUgYSBzdG9yYWdlIGZvciBvdXIgYEVFYCBvYmplY3RzLlxuICogQW4gYEV2ZW50c2AgaW5zdGFuY2UgaXMgYSBwbGFpbiBvYmplY3Qgd2hvc2UgcHJvcGVydGllcyBhcmUgZXZlbnQgbmFtZXMuXG4gKlxuICogQGNvbnN0cnVjdG9yXG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBFdmVudHMoKSB7fVxuXG4vL1xuLy8gV2UgdHJ5IHRvIG5vdCBpbmhlcml0IGZyb20gYE9iamVjdC5wcm90b3R5cGVgLiBJbiBzb21lIGVuZ2luZXMgY3JlYXRpbmcgYW5cbi8vIGluc3RhbmNlIGluIHRoaXMgd2F5IGlzIGZhc3RlciB0aGFuIGNhbGxpbmcgYE9iamVjdC5jcmVhdGUobnVsbClgIGRpcmVjdGx5LlxuLy8gSWYgYE9iamVjdC5jcmVhdGUobnVsbClgIGlzIG5vdCBzdXBwb3J0ZWQgd2UgcHJlZml4IHRoZSBldmVudCBuYW1lcyB3aXRoIGFcbi8vIGNoYXJhY3RlciB0byBtYWtlIHN1cmUgdGhhdCB0aGUgYnVpbHQtaW4gb2JqZWN0IHByb3BlcnRpZXMgYXJlIG5vdFxuLy8gb3ZlcnJpZGRlbiBvciB1c2VkIGFzIGFuIGF0dGFjayB2ZWN0b3IuXG4vL1xuaWYgKE9iamVjdC5jcmVhdGUpIHtcbiAgRXZlbnRzLnByb3RvdHlwZSA9IE9iamVjdC5jcmVhdGUobnVsbCk7XG5cbiAgLy9cbiAgLy8gVGhpcyBoYWNrIGlzIG5lZWRlZCBiZWNhdXNlIHRoZSBgX19wcm90b19fYCBwcm9wZXJ0eSBpcyBzdGlsbCBpbmhlcml0ZWQgaW5cbiAgLy8gc29tZSBvbGQgYnJvd3NlcnMgbGlrZSBBbmRyb2lkIDQsIGlQaG9uZSA1LjEsIE9wZXJhIDExIGFuZCBTYWZhcmkgNS5cbiAgLy9cbiAgaWYgKCFuZXcgRXZlbnRzKCkuX19wcm90b19fKSBwcmVmaXggPSBmYWxzZTtcbn1cblxuLyoqXG4gKiBSZXByZXNlbnRhdGlvbiBvZiBhIHNpbmdsZSBldmVudCBsaXN0ZW5lci5cbiAqXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHBhcmFtIHtCb29sZWFufSBbb25jZT1mYWxzZV0gU3BlY2lmeSBpZiB0aGUgbGlzdGVuZXIgaXMgYSBvbmUtdGltZSBsaXN0ZW5lci5cbiAqIEBjb25zdHJ1Y3RvclxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gRUUoZm4sIGNvbnRleHQsIG9uY2UpIHtcbiAgdGhpcy5mbiA9IGZuO1xuICB0aGlzLmNvbnRleHQgPSBjb250ZXh0O1xuICB0aGlzLm9uY2UgPSBvbmNlIHx8IGZhbHNlO1xufVxuXG4vKipcbiAqIEFkZCBhIGxpc3RlbmVyIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7RXZlbnRFbWl0dGVyfSBlbWl0dGVyIFJlZmVyZW5jZSB0byB0aGUgYEV2ZW50RW1pdHRlcmAgaW5zdGFuY2UuXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHBhcmFtIHtCb29sZWFufSBvbmNlIFNwZWNpZnkgaWYgdGhlIGxpc3RlbmVyIGlzIGEgb25lLXRpbWUgbGlzdGVuZXIuXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfVxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gYWRkTGlzdGVuZXIoZW1pdHRlciwgZXZlbnQsIGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIGlmICh0eXBlb2YgZm4gIT09ICdmdW5jdGlvbicpIHtcbiAgICB0aHJvdyBuZXcgVHlwZUVycm9yKCdUaGUgbGlzdGVuZXIgbXVzdCBiZSBhIGZ1bmN0aW9uJyk7XG4gIH1cblxuICB2YXIgbGlzdGVuZXIgPSBuZXcgRUUoZm4sIGNvbnRleHQgfHwgZW1pdHRlciwgb25jZSlcbiAgICAsIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnQ7XG5cbiAgaWYgKCFlbWl0dGVyLl9ldmVudHNbZXZ0XSkgZW1pdHRlci5fZXZlbnRzW2V2dF0gPSBsaXN0ZW5lciwgZW1pdHRlci5fZXZlbnRzQ291bnQrKztcbiAgZWxzZSBpZiAoIWVtaXR0ZXIuX2V2ZW50c1tldnRdLmZuKSBlbWl0dGVyLl9ldmVudHNbZXZ0XS5wdXNoKGxpc3RlbmVyKTtcbiAgZWxzZSBlbWl0dGVyLl9ldmVudHNbZXZ0XSA9IFtlbWl0dGVyLl9ldmVudHNbZXZ0XSwgbGlzdGVuZXJdO1xuXG4gIHJldHVybiBlbWl0dGVyO1xufVxuXG4vKipcbiAqIENsZWFyIGV2ZW50IGJ5IG5hbWUuXG4gKlxuICogQHBhcmFtIHtFdmVudEVtaXR0ZXJ9IGVtaXR0ZXIgUmVmZXJlbmNlIHRvIHRoZSBgRXZlbnRFbWl0dGVyYCBpbnN0YW5jZS5cbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldnQgVGhlIEV2ZW50IG5hbWUuXG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBjbGVhckV2ZW50KGVtaXR0ZXIsIGV2dCkge1xuICBpZiAoLS1lbWl0dGVyLl9ldmVudHNDb3VudCA9PT0gMCkgZW1pdHRlci5fZXZlbnRzID0gbmV3IEV2ZW50cygpO1xuICBlbHNlIGRlbGV0ZSBlbWl0dGVyLl9ldmVudHNbZXZ0XTtcbn1cblxuLyoqXG4gKiBNaW5pbWFsIGBFdmVudEVtaXR0ZXJgIGludGVyZmFjZSB0aGF0IGlzIG1vbGRlZCBhZ2FpbnN0IHRoZSBOb2RlLmpzXG4gKiBgRXZlbnRFbWl0dGVyYCBpbnRlcmZhY2UuXG4gKlxuICogQGNvbnN0cnVjdG9yXG4gKiBAcHVibGljXG4gKi9cbmZ1bmN0aW9uIEV2ZW50RW1pdHRlcigpIHtcbiAgdGhpcy5fZXZlbnRzID0gbmV3IEV2ZW50cygpO1xuICB0aGlzLl9ldmVudHNDb3VudCA9IDA7XG59XG5cbi8qKlxuICogUmV0dXJuIGFuIGFycmF5IGxpc3RpbmcgdGhlIGV2ZW50cyBmb3Igd2hpY2ggdGhlIGVtaXR0ZXIgaGFzIHJlZ2lzdGVyZWRcbiAqIGxpc3RlbmVycy5cbiAqXG4gKiBAcmV0dXJucyB7QXJyYXl9XG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuZXZlbnROYW1lcyA9IGZ1bmN0aW9uIGV2ZW50TmFtZXMoKSB7XG4gIHZhciBuYW1lcyA9IFtdXG4gICAgLCBldmVudHNcbiAgICAsIG5hbWU7XG5cbiAgaWYgKHRoaXMuX2V2ZW50c0NvdW50ID09PSAwKSByZXR1cm4gbmFtZXM7XG5cbiAgZm9yIChuYW1lIGluIChldmVudHMgPSB0aGlzLl9ldmVudHMpKSB7XG4gICAgaWYgKGhhcy5jYWxsKGV2ZW50cywgbmFtZSkpIG5hbWVzLnB1c2gocHJlZml4ID8gbmFtZS5zbGljZSgxKSA6IG5hbWUpO1xuICB9XG5cbiAgaWYgKE9iamVjdC5nZXRPd25Qcm9wZXJ0eVN5bWJvbHMpIHtcbiAgICByZXR1cm4gbmFtZXMuY29uY2F0KE9iamVjdC5nZXRPd25Qcm9wZXJ0eVN5bWJvbHMoZXZlbnRzKSk7XG4gIH1cblxuICByZXR1cm4gbmFtZXM7XG59O1xuXG4vKipcbiAqIFJldHVybiB0aGUgbGlzdGVuZXJzIHJlZ2lzdGVyZWQgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge0FycmF5fSBUaGUgcmVnaXN0ZXJlZCBsaXN0ZW5lcnMuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUubGlzdGVuZXJzID0gZnVuY3Rpb24gbGlzdGVuZXJzKGV2ZW50KSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50XG4gICAgLCBoYW5kbGVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmICghaGFuZGxlcnMpIHJldHVybiBbXTtcbiAgaWYgKGhhbmRsZXJzLmZuKSByZXR1cm4gW2hhbmRsZXJzLmZuXTtcblxuICBmb3IgKHZhciBpID0gMCwgbCA9IGhhbmRsZXJzLmxlbmd0aCwgZWUgPSBuZXcgQXJyYXkobCk7IGkgPCBsOyBpKyspIHtcbiAgICBlZVtpXSA9IGhhbmRsZXJzW2ldLmZuO1xuICB9XG5cbiAgcmV0dXJuIGVlO1xufTtcblxuLyoqXG4gKiBSZXR1cm4gdGhlIG51bWJlciBvZiBsaXN0ZW5lcnMgbGlzdGVuaW5nIHRvIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge051bWJlcn0gVGhlIG51bWJlciBvZiBsaXN0ZW5lcnMuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUubGlzdGVuZXJDb3VudCA9IGZ1bmN0aW9uIGxpc3RlbmVyQ291bnQoZXZlbnQpIHtcbiAgdmFyIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnRcbiAgICAsIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmICghbGlzdGVuZXJzKSByZXR1cm4gMDtcbiAgaWYgKGxpc3RlbmVycy5mbikgcmV0dXJuIDE7XG4gIHJldHVybiBsaXN0ZW5lcnMubGVuZ3RoO1xufTtcblxuLyoqXG4gKiBDYWxscyBlYWNoIG9mIHRoZSBsaXN0ZW5lcnMgcmVnaXN0ZXJlZCBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcmV0dXJucyB7Qm9vbGVhbn0gYHRydWVgIGlmIHRoZSBldmVudCBoYWQgbGlzdGVuZXJzLCBlbHNlIGBmYWxzZWAuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuZW1pdCA9IGZ1bmN0aW9uIGVtaXQoZXZlbnQsIGExLCBhMiwgYTMsIGE0LCBhNSkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcblxuICBpZiAoIXRoaXMuX2V2ZW50c1tldnRdKSByZXR1cm4gZmFsc2U7XG5cbiAgdmFyIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdXG4gICAgLCBsZW4gPSBhcmd1bWVudHMubGVuZ3RoXG4gICAgLCBhcmdzXG4gICAgLCBpO1xuXG4gIGlmIChsaXN0ZW5lcnMuZm4pIHtcbiAgICBpZiAobGlzdGVuZXJzLm9uY2UpIHRoaXMucmVtb3ZlTGlzdGVuZXIoZXZlbnQsIGxpc3RlbmVycy5mbiwgdW5kZWZpbmVkLCB0cnVlKTtcblxuICAgIHN3aXRjaCAobGVuKSB7XG4gICAgICBjYXNlIDE6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCksIHRydWU7XG4gICAgICBjYXNlIDI6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEpLCB0cnVlO1xuICAgICAgY2FzZSAzOiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiksIHRydWU7XG4gICAgICBjYXNlIDQ6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyLCBhMyksIHRydWU7XG4gICAgICBjYXNlIDU6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyLCBhMywgYTQpLCB0cnVlO1xuICAgICAgY2FzZSA2OiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiwgYTMsIGE0LCBhNSksIHRydWU7XG4gICAgfVxuXG4gICAgZm9yIChpID0gMSwgYXJncyA9IG5ldyBBcnJheShsZW4gLTEpOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgIGFyZ3NbaSAtIDFdID0gYXJndW1lbnRzW2ldO1xuICAgIH1cblxuICAgIGxpc3RlbmVycy5mbi5hcHBseShsaXN0ZW5lcnMuY29udGV4dCwgYXJncyk7XG4gIH0gZWxzZSB7XG4gICAgdmFyIGxlbmd0aCA9IGxpc3RlbmVycy5sZW5ndGhcbiAgICAgICwgajtcblxuICAgIGZvciAoaSA9IDA7IGkgPCBsZW5ndGg7IGkrKykge1xuICAgICAgaWYgKGxpc3RlbmVyc1tpXS5vbmNlKSB0aGlzLnJlbW92ZUxpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnNbaV0uZm4sIHVuZGVmaW5lZCwgdHJ1ZSk7XG5cbiAgICAgIHN3aXRjaCAobGVuKSB7XG4gICAgICAgIGNhc2UgMTogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQpOyBicmVhaztcbiAgICAgICAgY2FzZSAyOiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCwgYTEpOyBicmVhaztcbiAgICAgICAgY2FzZSAzOiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCwgYTEsIGEyKTsgYnJlYWs7XG4gICAgICAgIGNhc2UgNDogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQsIGExLCBhMiwgYTMpOyBicmVhaztcbiAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICBpZiAoIWFyZ3MpIGZvciAoaiA9IDEsIGFyZ3MgPSBuZXcgQXJyYXkobGVuIC0xKTsgaiA8IGxlbjsgaisrKSB7XG4gICAgICAgICAgICBhcmdzW2ogLSAxXSA9IGFyZ3VtZW50c1tqXTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICBsaXN0ZW5lcnNbaV0uZm4uYXBwbHkobGlzdGVuZXJzW2ldLmNvbnRleHQsIGFyZ3MpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJldHVybiB0cnVlO1xufTtcblxuLyoqXG4gKiBBZGQgYSBsaXN0ZW5lciBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IFtjb250ZXh0PXRoaXNdIFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vbiA9IGZ1bmN0aW9uIG9uKGV2ZW50LCBmbiwgY29udGV4dCkge1xuICByZXR1cm4gYWRkTGlzdGVuZXIodGhpcywgZXZlbnQsIGZuLCBjb250ZXh0LCBmYWxzZSk7XG59O1xuXG4vKipcbiAqIEFkZCBhIG9uZS10aW1lIGxpc3RlbmVyIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEBwYXJhbSB7RnVuY3Rpb259IGZuIFRoZSBsaXN0ZW5lciBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gW2NvbnRleHQ9dGhpc10gVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLm9uY2UgPSBmdW5jdGlvbiBvbmNlKGV2ZW50LCBmbiwgY29udGV4dCkge1xuICByZXR1cm4gYWRkTGlzdGVuZXIodGhpcywgZXZlbnQsIGZuLCBjb250ZXh0LCB0cnVlKTtcbn07XG5cbi8qKlxuICogUmVtb3ZlIHRoZSBsaXN0ZW5lcnMgb2YgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBPbmx5IHJlbW92ZSB0aGUgbGlzdGVuZXJzIHRoYXQgbWF0Y2ggdGhpcyBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gY29udGV4dCBPbmx5IHJlbW92ZSB0aGUgbGlzdGVuZXJzIHRoYXQgaGF2ZSB0aGlzIGNvbnRleHQuXG4gKiBAcGFyYW0ge0Jvb2xlYW59IG9uY2UgT25seSByZW1vdmUgb25lLXRpbWUgbGlzdGVuZXJzLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLnJlbW92ZUxpc3RlbmVyID0gZnVuY3Rpb24gcmVtb3ZlTGlzdGVuZXIoZXZlbnQsIGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuXG4gIGlmICghdGhpcy5fZXZlbnRzW2V2dF0pIHJldHVybiB0aGlzO1xuICBpZiAoIWZuKSB7XG4gICAgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICAgIHJldHVybiB0aGlzO1xuICB9XG5cbiAgdmFyIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmIChsaXN0ZW5lcnMuZm4pIHtcbiAgICBpZiAoXG4gICAgICBsaXN0ZW5lcnMuZm4gPT09IGZuICYmXG4gICAgICAoIW9uY2UgfHwgbGlzdGVuZXJzLm9uY2UpICYmXG4gICAgICAoIWNvbnRleHQgfHwgbGlzdGVuZXJzLmNvbnRleHQgPT09IGNvbnRleHQpXG4gICAgKSB7XG4gICAgICBjbGVhckV2ZW50KHRoaXMsIGV2dCk7XG4gICAgfVxuICB9IGVsc2Uge1xuICAgIGZvciAodmFyIGkgPSAwLCBldmVudHMgPSBbXSwgbGVuZ3RoID0gbGlzdGVuZXJzLmxlbmd0aDsgaSA8IGxlbmd0aDsgaSsrKSB7XG4gICAgICBpZiAoXG4gICAgICAgIGxpc3RlbmVyc1tpXS5mbiAhPT0gZm4gfHxcbiAgICAgICAgKG9uY2UgJiYgIWxpc3RlbmVyc1tpXS5vbmNlKSB8fFxuICAgICAgICAoY29udGV4dCAmJiBsaXN0ZW5lcnNbaV0uY29udGV4dCAhPT0gY29udGV4dClcbiAgICAgICkge1xuICAgICAgICBldmVudHMucHVzaChsaXN0ZW5lcnNbaV0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vXG4gICAgLy8gUmVzZXQgdGhlIGFycmF5LCBvciByZW1vdmUgaXQgY29tcGxldGVseSBpZiB3ZSBoYXZlIG5vIG1vcmUgbGlzdGVuZXJzLlxuICAgIC8vXG4gICAgaWYgKGV2ZW50cy5sZW5ndGgpIHRoaXMuX2V2ZW50c1tldnRdID0gZXZlbnRzLmxlbmd0aCA9PT0gMSA/IGV2ZW50c1swXSA6IGV2ZW50cztcbiAgICBlbHNlIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgfVxuXG4gIHJldHVybiB0aGlzO1xufTtcblxuLyoqXG4gKiBSZW1vdmUgYWxsIGxpc3RlbmVycywgb3IgdGhvc2Ugb2YgdGhlIHNwZWNpZmllZCBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gW2V2ZW50XSBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVBbGxMaXN0ZW5lcnMgPSBmdW5jdGlvbiByZW1vdmVBbGxMaXN0ZW5lcnMoZXZlbnQpIHtcbiAgdmFyIGV2dDtcblxuICBpZiAoZXZlbnQpIHtcbiAgICBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuICAgIGlmICh0aGlzLl9ldmVudHNbZXZ0XSkgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICB9IGVsc2Uge1xuICAgIHRoaXMuX2V2ZW50cyA9IG5ldyBFdmVudHMoKTtcbiAgICB0aGlzLl9ldmVudHNDb3VudCA9IDA7XG4gIH1cblxuICByZXR1cm4gdGhpcztcbn07XG5cbi8vXG4vLyBBbGlhcyBtZXRob2RzIG5hbWVzIGJlY2F1c2UgcGVvcGxlIHJvbGwgbGlrZSB0aGF0LlxuLy9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUub2ZmID0gRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVMaXN0ZW5lcjtcbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuYWRkTGlzdGVuZXIgPSBFdmVudEVtaXR0ZXIucHJvdG90eXBlLm9uO1xuXG4vL1xuLy8gRXhwb3NlIHRoZSBwcmVmaXguXG4vL1xuRXZlbnRFbWl0dGVyLnByZWZpeGVkID0gcHJlZml4O1xuXG4vL1xuLy8gQWxsb3cgYEV2ZW50RW1pdHRlcmAgdG8gYmUgaW1wb3J0ZWQgYXMgbW9kdWxlIG5hbWVzcGFjZS5cbi8vXG5FdmVudEVtaXR0ZXIuRXZlbnRFbWl0dGVyID0gRXZlbnRFbWl0dGVyO1xuXG4vL1xuLy8gRXhwb3NlIHRoZSBtb2R1bGUuXG4vL1xuaWYgKCd1bmRlZmluZWQnICE9PSB0eXBlb2YgbW9kdWxlKSB7XG4gIG1vZHVsZS5leHBvcnRzID0gRXZlbnRFbWl0dGVyO1xufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IExhYlNjZW5lIH0gZnJvbSAnLi9zY2VuZXMvTGFiU2NlbmUnO1xuaW1wb3J0IHsgU0NFTkFSSU9TIH0gZnJvbSAnLi9zY2VuYXJpb3MnO1xuaW1wb3J0IHsgTGFiQXVkaW8gfSBmcm9tICcuL3N5c3RlbXMvYXVkaW8nO1xuaW1wb3J0IHsgTGFiSHVkIH0gZnJvbSAnLi9zeXN0ZW1zL2h1ZCc7XG5pbXBvcnQgeyBMYWJTaW11bGF0aW9uIH0gZnJvbSAnLi9zeXN0ZW1zL3NpbXVsYXRpb24nO1xuaW1wb3J0IHR5cGUgeyBTY2VuYXJpb0lkIH0gZnJvbSAnLi90eXBlcyc7XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3QoKTogUHJvbWlzZTx2b2lkPiB7XG4gIC8vIFdhaXQgZm9yIGN1cmF0ZWQgb2ZmbGluZSBPRkwgZm9udHMgYmVmb3JlIHJlbmRlcmluZyBjYW52YXMgdGV4dFxuICBpZiAoZG9jdW1lbnQuZm9udHMgJiYgZG9jdW1lbnQuZm9udHMucmVhZHkpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgZG9jdW1lbnQuZm9udHMucmVhZHk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBQcm9jZWVkIHdpdGggZmFsbGJhY2sgaWYgZm9udCBsb2FkaW5nIGZhaWxzXG4gICAgfVxuICB9XG5cbiAgY29uc3Qgc2ltdWxhdGlvbiA9IG5ldyBMYWJTaW11bGF0aW9uKCk7XG4gIGNvbnN0IGF1ZGlvID0gbmV3IExhYkF1ZGlvKCk7XG4gIGNvbnN0IGh1ZCA9IG5ldyBMYWJIdWQoc2ltdWxhdGlvbiwgYXVkaW8pO1xuICBjb25zdCBsYWJTY2VuZSA9IG5ldyBMYWJTY2VuZSgpO1xuICBsYWJTY2VuZS5iaW5kU3lzdGVtcyhzaW11bGF0aW9uLCBhdWRpbywgaHVkKTtcblxuICBjb25zdCBnYW1lID0gbmV3IFBoYXNlci5HYW1lKHtcbiAgICB0eXBlOiBQaGFzZXIuQVVUTyxcbiAgICBwYXJlbnQ6ICdnYW1lLWNvbnRhaW5lcicsXG4gICAgd2lkdGg6IHdpbmRvdy5pbm5lcldpZHRoLFxuICAgIGhlaWdodDogd2luZG93LmlubmVySGVpZ2h0LFxuICAgIGJhY2tncm91bmRDb2xvcjogJyMwNzExMWYnLFxuICAgIHNjYWxlOiB7XG4gICAgICBtb2RlOiBQaGFzZXIuU2NhbGUuUkVTSVpFLFxuICAgICAgYXV0b0NlbnRlcjogUGhhc2VyLlNjYWxlLk5PX0NFTlRFUixcbiAgICB9LFxuICAgIHJlbmRlcjoge1xuICAgICAgYW50aWFsaWFzOiB0cnVlLFxuICAgICAgbWlwbWFwRmlsdGVyOiAnTElORUFSX01JUE1BUF9MSU5FQVInLFxuICAgIH0sXG4gICAgc2NlbmU6IFtsYWJTY2VuZV0sXG4gIH0pO1xuXG4gIC8vIEhhbmRsZSBXZWJHTCBjb250ZXh0IGxvc3MgZ3JhY2VmdWxseVxuICBnYW1lLmV2ZW50cy5vbmNlKCdyZWFkeScsICgpID0+IHtcbiAgICBjb25zdCBjYW52YXMgPSBnYW1lLmNhbnZhcztcbiAgICBpZiAoY2FudmFzKSB7XG4gICAgICBjYW52YXMuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChlKSA9PiB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIH0pO1xuICAgIH1cbiAgfSk7XG5cbiAgLy8gS2V5Ym9hcmQgc2hvcnRjdXRzIChpZ25vcmVkIHdoaWxlIHR5cGluZyBpbnRvIHRoZSBudW1lcmljIHByZWRpY3Rpb24gaW5wdXQpXG4gIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICBjb25zdCBhY3RpdmUgPSBkb2N1bWVudC5hY3RpdmVFbGVtZW50O1xuICAgIGNvbnN0IGlzVHlwaW5nID0gYWN0aXZlICYmIChhY3RpdmUudGFnTmFtZSA9PT0gJ0lOUFVUJyB8fCBhY3RpdmUudGFnTmFtZSA9PT0gJ1RFWFRBUkVBJyk7XG5cbiAgICBpZiAoc2ltdWxhdGlvbi5zY3JlZW4gPT09ICd0aXRsZScgJiYgKGUuY29kZSA9PT0gJ1NwYWNlJyB8fCBlLmNvZGUgPT09ICdFbnRlcicpKSB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB2b2lkIGF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICBzaW11bGF0aW9uLnN0YXJ0R2FtZSgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmIChzaW11bGF0aW9uLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJyAmJiAoZS5jb2RlID09PSAnU3BhY2UnIHx8IGUuY29kZSA9PT0gJ0VudGVyJykpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHZvaWQgYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIHNpbXVsYXRpb24ucmVzdGFydEdhbWUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAoaXNUeXBpbmcgfHwgc2ltdWxhdGlvbi5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuXG4gICAgY29uc3QgZGVmID0gU0NFTkFSSU9TW3NpbXVsYXRpb24uc2NlbmFyaW9dO1xuICAgIGlmIChlLmNvZGUgPT09ICdTcGFjZScpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHZvaWQgYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIHNpbXVsYXRpb24udG9nZ2xlUGF1c2UoKTtcbiAgICAgIGF1ZGlvLnBsYXlWYWx2ZUNsaWNrKDAuNSk7XG4gICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdBcnJvd1VwJyB8fCBlLmNvZGUgPT09ICdLZXlXJyB8fCBlLmNvZGUgPT09ICdBcnJvd1JpZ2h0JyB8fCBlLmNvZGUgPT09ICdLZXlEJykge1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgdm9pZCBhdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgc2ltdWxhdGlvbi5hZGp1c3RGbG93UmF0ZShkZWYuaW5wdXRTdGVwKTtcbiAgICAgIGF1ZGlvLnBsYXlWYWx2ZUNsaWNrKHNpbXVsYXRpb24uZmxvd1JhdGUgLyBNYXRoLm1heCgxLCBkZWYubWF4SW5wdXRSYXRlKSk7XG4gICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdBcnJvd0Rvd24nIHx8IGUuY29kZSA9PT0gJ0tleVMnIHx8IGUuY29kZSA9PT0gJ0Fycm93TGVmdCcgfHwgZS5jb2RlID09PSAnS2V5QScpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHZvaWQgYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIHNpbXVsYXRpb24uYWRqdXN0Rmxvd1JhdGUoLWRlZi5pbnB1dFN0ZXApO1xuICAgICAgYXVkaW8ucGxheVZhbHZlQ2xpY2soc2ltdWxhdGlvbi5mbG93UmF0ZSAvIE1hdGgubWF4KDEsIGRlZi5tYXhJbnB1dFJhdGUpKTtcbiAgICB9IGVsc2UgaWYgKGUuY29kZSA9PT0gJ0tleVAnKSB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB2b2lkIGF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICBhdWRpby5wbGF5UHVyZ2VIaXNzKCk7XG4gICAgICBzaW11bGF0aW9uLnB1cmdlQ2xvZygpO1xuICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnS2V5UicpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHZvaWQgYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIHNpbXVsYXRpb24ucmVzZXRTY2VuYXJpb1N0YXRlKHNpbXVsYXRpb24uc2NlbmFyaW8pO1xuICAgICAgYXVkaW8ucGxheVB1cmdlSGlzcygpO1xuICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnS2V5QycpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHZvaWQgYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIHNpbXVsYXRpb24udHJpZ2dlckNsb2coKTtcbiAgICB9XG4gIH0pO1xuXG4gIC8vIEhhcmR3YXJlIGdhbWVwYWQgcG9sbGluZyAob3B0aW9uYWwgY29udHJvbGxlciBzdXBwb3J0KVxuICBsZXQgbGFzdEdhbWVwYWRQdWxzZSA9IDA7XG4gIGNvbnN0IHBvbGxHYW1lcGFkID0gKHRzOiBudW1iZXIpID0+IHtcbiAgICBjb25zdCBwYWRzID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzID8gbmF2aWdhdG9yLmdldEdhbWVwYWRzKCkgOiBbXTtcbiAgICBjb25zdCBwYWQgPSBwYWRzICYmIHBhZHNbMF07XG4gICAgaWYgKHBhZCAmJiBzaW11bGF0aW9uLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIHRzIC0gbGFzdEdhbWVwYWRQdWxzZSA+IDE0MCkge1xuICAgICAgY29uc3QgZGVmID0gU0NFTkFSSU9TW3NpbXVsYXRpb24uc2NlbmFyaW9dO1xuICAgICAgY29uc3QgYXhpc1kgPSBwYWQuYXhlc1sxXSB8fCAwO1xuICAgICAgaWYgKGF4aXNZIDwgLTAuNSB8fCBwYWQuYnV0dG9uc1sxMl0/LnByZXNzZWQpIHtcbiAgICAgICAgc2ltdWxhdGlvbi5hZGp1c3RGbG93UmF0ZShkZWYuaW5wdXRTdGVwKTtcbiAgICAgICAgbGFzdEdhbWVwYWRQdWxzZSA9IHRzO1xuICAgICAgfSBlbHNlIGlmIChheGlzWSA+IDAuNSB8fCBwYWQuYnV0dG9uc1sxM10/LnByZXNzZWQpIHtcbiAgICAgICAgc2ltdWxhdGlvbi5hZGp1c3RGbG93UmF0ZSgtZGVmLmlucHV0U3RlcCk7XG4gICAgICAgIGxhc3RHYW1lcGFkUHVsc2UgPSB0cztcbiAgICAgIH1cbiAgICAgIGlmIChwYWQuYnV0dG9uc1swXT8ucHJlc3NlZCkge1xuICAgICAgICBzaW11bGF0aW9uLnB1cmdlQ2xvZygpO1xuICAgICAgICBsYXN0R2FtZXBhZFB1bHNlID0gdHMgKyAyMjA7XG4gICAgICB9XG4gICAgICBpZiAocGFkLmJ1dHRvbnNbOV0/LnByZXNzZWQpIHtcbiAgICAgICAgc2ltdWxhdGlvbi50b2dnbGVQYXVzZSgpO1xuICAgICAgICBsYXN0R2FtZXBhZFB1bHNlID0gdHMgKyAyNjA7XG4gICAgICB9XG4gICAgfVxuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZShwb2xsR2FtZXBhZCk7XG4gIH07XG4gIHJlcXVlc3RBbmltYXRpb25GcmFtZShwb2xsR2FtZXBhZCk7XG5cbiAgLy8gRXhwb3NlIGRldGVybWluaXN0aWMgd2luZG93LmdhbWUgaGFuZGxlIGZvciBwbGF5dGVzdGluZyAmIGRlYnVnZ2luZ1xuICB3aW5kb3cuZ2FtZSA9IHtcbiAgICBnZXQgc3RhdGUoKSB7XG4gICAgICByZXR1cm4gc2ltdWxhdGlvbi5nZXRTbmFwc2hvdCgpO1xuICAgIH0sXG4gICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLmNlaWwoc2Vjb25kcyAvICgxIC8gNjApKSk7XG4gICAgICBjb25zdCBkdCA9IHNlY29uZHMgLyBzdGVwcztcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICBzaW11bGF0aW9uLnN0ZXAoZHQpO1xuICAgICAgfVxuICAgICAgaHVkLnN5bmNTdGF0ZShzaW11bGF0aW9uLmdldFNuYXBzaG90KCkpO1xuICAgIH0sXG4gICAgcGF1c2UoKSB7XG4gICAgICBzaW11bGF0aW9uLnNldFBhdXNlZCh0cnVlKTtcbiAgICB9LFxuICAgIHJlc3VtZSgpIHtcbiAgICAgIHNpbXVsYXRpb24uc2V0UGF1c2VkKGZhbHNlKTtcbiAgICB9LFxuICAgIHN0YXJ0KCkge1xuICAgICAgc2ltdWxhdGlvbi5zdGFydEdhbWUoKTtcbiAgICB9LFxuICAgIHJlc3RhcnQoKSB7XG4gICAgICBzaW11bGF0aW9uLnJlc3RhcnRHYW1lKCk7XG4gICAgfSxcbiAgICBzZWxlY3RTY2VuYXJpbyhpZDogU2NlbmFyaW9JZCkge1xuICAgICAgc2ltdWxhdGlvbi5zZWxlY3RTY2VuYXJpbyhpZCk7XG4gICAgfSxcbiAgICBzZXRGbG93UmF0ZShyYXRlOiBudW1iZXIpIHtcbiAgICAgIHNpbXVsYXRpb24uc2V0Rmxvd1JhdGUocmF0ZSk7XG4gICAgfSxcbiAgICB0cmlnZ2VyQ2xvZygpIHtcbiAgICAgIHNpbXVsYXRpb24udHJpZ2dlckNsb2coKTtcbiAgICB9LFxuICAgIHB1cmdlQ2xvZygpIHtcbiAgICAgIHNpbXVsYXRpb24ucHVyZ2VDbG9nKCk7XG4gICAgfSxcbiAgfTtcbn1cblxudm9pZCBib290KCk7XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgQ09ORV9IRUlHSFQsIENPTkVfUkFESVVTLCBMQURERVJfTEVOR1RILCBSSVBQTEVfTUFYX1IsIFNDRU5BUklPUyB9IGZyb20gJy4uL3NjZW5hcmlvcyc7XG5pbXBvcnQgdHlwZSB7IExhYkF1ZGlvIH0gZnJvbSAnLi4vc3lzdGVtcy9hdWRpbyc7XG5pbXBvcnQgdHlwZSB7IExhYkh1ZCB9IGZyb20gJy4uL3N5c3RlbXMvaHVkJztcbmltcG9ydCB0eXBlIHsgTGFiU2ltdWxhdGlvbiB9IGZyb20gJy4uL3N5c3RlbXMvc2ltdWxhdGlvbic7XG5cbmludGVyZmFjZSBCdWJibGUge1xuICB4Tm9ybTogbnVtYmVyOyAvLyAtMS4uMSB3aXRoaW4gY29uZSB3aWR0aCBhdCBpdHMgaGVpZ2h0XG4gIHlOb3JtOiBudW1iZXI7IC8vIDAuLjEgd2l0aGluIHdhdGVyIGhlaWdodFxuICByOiBudW1iZXI7XG4gIHNwZWVkOiBudW1iZXI7XG4gIHBoYXNlOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBTcGFyayB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB2eDogbnVtYmVyO1xuICB2eTogbnVtYmVyO1xuICBsaWZlOiBudW1iZXI7XG4gIG1heExpZmU6IG51bWJlcjtcbiAgY29sb3I6IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIFN0YWdlQm91bmRzIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHc6IG51bWJlcjtcbiAgaDogbnVtYmVyO1xufVxuXG5leHBvcnQgY2xhc3MgTGFiU2NlbmUgZXh0ZW5kcyBQaGFzZXIuU2NlbmUge1xuICBwcml2YXRlIHNpbSE6IExhYlNpbXVsYXRpb247XG4gIHByaXZhdGUgYXVkaW8hOiBMYWJBdWRpbztcbiAgcHJpdmF0ZSBodWQhOiBMYWJIdWQ7XG5cbiAgcHJpdmF0ZSBiYWNrZHJvcCE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSBnZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgb3ZlcmxheUdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBwdW1wU3ByaXRlITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIHZhbHZlU3ByaXRlITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuXG4gIC8vIER5bmFtaWMgdGV4dCBsYWJlbHMgKGNyZWF0ZWQgb25jZSwgcmVwb3NpdGlvbmVkIGNsZWFubHkgb24gcmVzaXplL2ZyYW1lKVxuICBwcml2YXRlIGRpbUxhYmVsczogUmVjb3JkPHN0cmluZywgUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ+ID0ge307XG4gIHByaXZhdGUgZ2F1Z2VUZXh0czoge1xuICAgIHRpdGxlOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgICB2YWx1ZTogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gICAgdW5pdDogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIH1bXSA9IFtdO1xuXG4gIHByaXZhdGUgYnViYmxlczogQnViYmxlW10gPSBbXTtcbiAgcHJpdmF0ZSBzcGFya3M6IFNwYXJrW10gPSBbXTtcbiAgcHJpdmF0ZSBmbG93UGhhc2UgPSAwO1xuICBwcml2YXRlIHZhbHZlQW5nbGUgPSAwO1xuICBwcml2YXRlIGRyYWdnaW5nVmFsdmUgPSBmYWxzZTtcbiAgcHJpdmF0ZSBkcmFnU3RhcnRZID0gMDtcbiAgcHJpdmF0ZSBkcmFnU3RhcnRGbG93ID0gMDtcbiAgcHJpdmF0ZSBzY3JlZW5TaGFrZSA9IDA7XG4gIHByaXZhdGUgbGl2ZVJlYWRvdXRUaW1lciA9IDA7XG5cbiAgLy8gTGF5b3V0IGFuY2hvcnMgdXBkYXRlZCBpbiBsYXlvdXRTdGFnZSgpXG4gIHByaXZhdGUgc3RhZ2U6IFN0YWdlQm91bmRzID0geyB4OiAyMCwgeTogNjYsIHc6IDgwMCwgaDogNTYwIH07XG4gIHByaXZhdGUgY2xvZ1BvcyA9IHsgeDogMjQwLCB5OiAyMDAgfTtcbiAgcHJpdmF0ZSBwcmVzc3VyZUdhdWdlUG9zID0geyB4OiA2MDAsIHk6IDUyMCB9O1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHN1cGVyKHsga2V5OiAnTGFiU2NlbmUnIH0pO1xuICB9XG5cbiAgcHVibGljIGJpbmRTeXN0ZW1zKHNpbTogTGFiU2ltdWxhdGlvbiwgYXVkaW86IExhYkF1ZGlvLCBodWQ6IExhYkh1ZCk6IHZvaWQge1xuICAgIHRoaXMuc2ltID0gc2ltO1xuICAgIHRoaXMuYXVkaW8gPSBhdWRpbztcbiAgICB0aGlzLmh1ZCA9IGh1ZDtcbiAgfVxuXG4gIHB1YmxpYyBwcmVsb2FkKCk6IHZvaWQge1xuICAgIHRoaXMubG9hZC5pbWFnZSgnbGFiX2JhY2tkcm9wJywgJ2Fzc2V0cy9iYWNrZ3JvdW5kcy9sYWJfYmFja2Ryb3AucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCd2YWx2ZV93aGVlbCcsICdhc3NldHMvc3ByaXRlcy92YWx2ZV93aGVlbC5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ3B1bXBfdW5pdCcsICdhc3NldHMvc3ByaXRlcy9wdW1wX3VuaXQucG5nJyk7XG4gIH1cblxuICBwdWJsaWMgY3JlYXRlKCk6IHZvaWQge1xuICAgIC8vIFJlc2V0IHBlci1ydW4gc3RhdGUgY2xlYW5seVxuICAgIHRoaXMuZHJhZ2dpbmdWYWx2ZSA9IGZhbHNlO1xuICAgIHRoaXMuc2NyZWVuU2hha2UgPSAwO1xuICAgIHRoaXMuZmxvd1BoYXNlID0gMDtcbiAgICB0aGlzLnZhbHZlQW5nbGUgPSAwO1xuICAgIHRoaXMubGl2ZVJlYWRvdXRUaW1lciA9IDA7XG4gICAgdGhpcy5zcGFya3MgPSBbXTtcbiAgICB0aGlzLmJ1YmJsZXMgPSBbXTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI4OyBpKyspIHtcbiAgICAgIHRoaXMuYnViYmxlcy5wdXNoKHtcbiAgICAgICAgeE5vcm06IChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogMC43OCxcbiAgICAgICAgeU5vcm06IE1hdGgucmFuZG9tKCksXG4gICAgICAgIHI6IDIgKyBNYXRoLnJhbmRvbSgpICogMy44LFxuICAgICAgICBzcGVlZDogMC4xNiArIE1hdGgucmFuZG9tKCkgKiAwLjI4LFxuICAgICAgICBwaGFzZTogTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgLy8gQmFja2Ryb3BcbiAgICB0aGlzLmJhY2tkcm9wID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgJ2xhYl9iYWNrZHJvcCcpLnNldE9yaWdpbigwLjUsIDAuNSkuc2V0RGVwdGgoMCk7XG5cbiAgICAvLyBNYWluIGdyYXBoaWNzIGxheWVyc1xuICAgIHRoaXMuZ2Z4ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCgyKTtcbiAgICB0aGlzLm92ZXJsYXlHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDYpO1xuXG4gICAgLy8gUmFzdGVyIGh5ZHJhdWxpYyBzcHJpdGVzXG4gICAgdGhpcy5wdW1wU3ByaXRlID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgJ3B1bXBfdW5pdCcpLnNldE9yaWdpbigwLjUsIDAuNSkuc2V0RGVwdGgoNCk7XG4gICAgdGhpcy52YWx2ZVNwcml0ZSA9IHRoaXMuYWRkXG4gICAgICAuaW1hZ2UoMCwgMCwgJ3ZhbHZlX3doZWVsJylcbiAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpXG4gICAgICAuc2V0RGVwdGgoNSlcbiAgICAgIC5zZXRJbnRlcmFjdGl2ZSh7IHVzZUhhbmRDdXJzb3I6IHRydWUgfSk7XG5cbiAgICAvLyBJbnRlcmFjdGl2ZSB2YWx2ZSB3aGVlbCBkcmFnIG9uIGNhbnZhc1xuICAgIHRoaXMudmFsdmVTcHJpdGUub24oJ3BvaW50ZXJkb3duJywgKHBvaW50ZXI6IFBoYXNlci5JbnB1dC5Qb2ludGVyKSA9PiB7XG4gICAgICB2b2lkIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIHRoaXMuZHJhZ2dpbmdWYWx2ZSA9IHRydWU7XG4gICAgICB0aGlzLmRyYWdTdGFydFkgPSBwb2ludGVyLnk7XG4gICAgICB0aGlzLmRyYWdTdGFydEZsb3cgPSB0aGlzLnNpbS5mbG93UmF0ZTtcbiAgICB9KTtcblxuICAgIHRoaXMuaW5wdXQub24oJ3BvaW50ZXJtb3ZlJywgKHBvaW50ZXI6IFBoYXNlci5JbnB1dC5Qb2ludGVyKSA9PiB7XG4gICAgICBpZiAoIXRoaXMuZHJhZ2dpbmdWYWx2ZSkgcmV0dXJuO1xuICAgICAgY29uc3QgZGVmID0gU0NFTkFSSU9TW3RoaXMuc2ltLnNjZW5hcmlvXTtcbiAgICAgIGNvbnN0IGR5ID0gdGhpcy5kcmFnU3RhcnRZIC0gcG9pbnRlci55O1xuICAgICAgY29uc3QgZGVsdGEgPSAoZHkgLyA5MCkgKiBkZWYubWF4SW5wdXRSYXRlO1xuICAgICAgY29uc3QgcHJldiA9IHRoaXMuc2ltLmZsb3dSYXRlO1xuICAgICAgdGhpcy5zaW0uc2V0Rmxvd1JhdGUodGhpcy5kcmFnU3RhcnRGbG93ICsgZGVsdGEpO1xuICAgICAgaWYgKE1hdGguYWJzKHRoaXMuc2ltLmZsb3dSYXRlIC0gcHJldikgPj0gMC4xKSB7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheVZhbHZlQ2xpY2sodGhpcy5zaW0uZmxvd1JhdGUgLyBNYXRoLm1heCgxLCBkZWYubWF4SW5wdXRSYXRlKSk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmlucHV0Lm9uKCdwb2ludGVydXAnLCAoKSA9PiB7XG4gICAgICB0aGlzLmRyYWdnaW5nVmFsdmUgPSBmYWxzZTtcbiAgICB9KTtcblxuICAgIC8vIENyZWF0ZSBjbGVhbiBjYW52YXMgdHlwb2dyYXBoeSBsYWJlbHNcbiAgICBjb25zdCBsYWJlbFN0eWxlOiBQaGFzZXIuVHlwZXMuR2FtZU9iamVjdHMuVGV4dC5UZXh0U3R5bGUgPSB7XG4gICAgICBmb250RmFtaWx5OiAnXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZScsXG4gICAgICBmb250U2l6ZTogJzEzcHgnLFxuICAgICAgY29sb3I6ICcjYmFlNmZkJyxcbiAgICAgIGJhY2tncm91bmRDb2xvcjogJ3JnYmEoNywgMTcsIDMxLCAwLjc4KScsXG4gICAgICBwYWRkaW5nOiB7IHg6IDYsIHk6IDMgfSxcbiAgICB9O1xuXG4gICAgY29uc3QgbGFiZWxLZXlzID0gWydwcmltYXJ5JywgJ3NlY29uZGFyeScsICdjb25zdCcsICdyYXRlVmVjJywgJ3ZhbHZlSGludCcsICdzcGFya2xpbmVUaXRsZSddO1xuICAgIHRoaXMuZGltTGFiZWxzID0ge307XG4gICAgbGFiZWxLZXlzLmZvckVhY2goKGspID0+IHtcbiAgICAgIHRoaXMuZGltTGFiZWxzW2tdID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMCwgJycsIGxhYmVsU3R5bGUpXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpXG4gICAgICAgIC5zZXREZXB0aCg4KTtcbiAgICB9KTtcbiAgICB0aGlzLmRpbUxhYmVscy5yYXRlVmVjLnNldENvbG9yKCcjMzRkMzk5Jykuc2V0Rm9udFN0eWxlKCdib2xkJyk7XG4gICAgdGhpcy5kaW1MYWJlbHMudmFsdmVIaW50LnNldENvbG9yKCcjZmJiZjI0Jykuc2V0Rm9udFNpemUoJzExcHgnKTtcbiAgICB0aGlzLmRpbUxhYmVscy5zcGFya2xpbmVUaXRsZS5zZXRDb2xvcignIzdkZDNmYycpLnNldEZvbnRTaXplKCcxMXB4Jyk7XG5cbiAgICAvLyAzIHN5bmNocm9uaXplZCB0ZWxlbWV0cnkgZ2F1Z2UgbGFiZWxzXG4gICAgdGhpcy5nYXVnZVRleHRzID0gW107XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpKyspIHtcbiAgICAgIGNvbnN0IHRpdGxlID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMCwgJycsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiAnXCJDaGFrcmEgUGV0Y2hcIiwgc2Fucy1zZXJpZicsXG4gICAgICAgICAgZm9udFNpemU6ICcxMnB4JyxcbiAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgICBjb2xvcjogJyM5NGM1ZTgnLFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KVxuICAgICAgICAuc2V0RGVwdGgoOCk7XG4gICAgICBjb25zdCB2YWx1ZSA9IHRoaXMuYWRkXG4gICAgICAgIC50ZXh0KDAsIDAsICcwLjAwJywge1xuICAgICAgICAgIGZvbnRGYW1pbHk6ICdcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJyxcbiAgICAgICAgICBmb250U2l6ZTogJzE4cHgnLFxuICAgICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICAgIGNvbG9yOiAnIzY3ZThmOScsXG4gICAgICAgIH0pXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpXG4gICAgICAgIC5zZXREZXB0aCg4KTtcbiAgICAgIGNvbnN0IHVuaXQgPSB0aGlzLmFkZFxuICAgICAgICAudGV4dCgwLCAwLCAnJywge1xuICAgICAgICAgIGZvbnRGYW1pbHk6ICdcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJyxcbiAgICAgICAgICBmb250U2l6ZTogJzExcHgnLFxuICAgICAgICAgIGNvbG9yOiAnIzdhYTVjNCcsXG4gICAgICAgIH0pXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpXG4gICAgICAgIC5zZXREZXB0aCg4KTtcbiAgICAgIHRoaXMuZ2F1Z2VUZXh0cy5wdXNoKHsgdGl0bGUsIHZhbHVlLCB1bml0IH0pO1xuICAgIH1cblxuICAgIC8vIExpc3RlbiBmb3Igc2ltdWxhdGlvbiBzcGFyayAmIGJsb3dvdXQgZXZlbnRzXG4gICAgY29uc3Qgb25TcGFyayA9IChpbnRlbnNpdHk6IG51bWJlcikgPT4ge1xuICAgICAgdGhpcy5zcGF3blNwYXJrcyh0aGlzLmNsb2dQb3MueCwgdGhpcy5jbG9nUG9zLnksIE1hdGguY2VpbCg2ICsgaW50ZW5zaXR5ICogMTApKTtcbiAgICAgIHRoaXMuc3Bhd25TcGFya3ModGhpcy5wcmVzc3VyZUdhdWdlUG9zLngsIHRoaXMucHJlc3N1cmVHYXVnZVBvcy55LCBNYXRoLmNlaWwoNCArIGludGVuc2l0eSAqIDYpKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVNwYXJrKCk7XG4gICAgICB0aGlzLnNjcmVlblNoYWtlID0gTWF0aC5tYXgodGhpcy5zY3JlZW5TaGFrZSwgMi41ICsgaW50ZW5zaXR5ICogNCk7XG4gICAgfTtcbiAgICBjb25zdCBvbkJsb3dvdXQgPSAoKSA9PiB7XG4gICAgICB0aGlzLnNwYXduU3BhcmtzKHRoaXMuY2xvZ1Bvcy54LCB0aGlzLmNsb2dQb3MueSwgMzIpO1xuICAgICAgdGhpcy5zcGF3blNwYXJrcyh0aGlzLnByZXNzdXJlR2F1Z2VQb3MueCwgdGhpcy5wcmVzc3VyZUdhdWdlUG9zLnksIDI0KTtcbiAgICAgIHRoaXMuc2NyZWVuU2hha2UgPSAxMjtcbiAgICB9O1xuXG4gICAgdGhpcy5zaW0ub24oJ3NwYXJrQnVyc3QnLCBvblNwYXJrKTtcbiAgICB0aGlzLnNpbS5vbigncGlwZUJsb3dvdXQnLCBvbkJsb3dvdXQpO1xuXG4gICAgY29uc3Qgb25SZXNpemUgPSAoKSA9PiB0aGlzLmxheW91dFN0YWdlKCk7XG4gICAgdGhpcy5zY2FsZS5vbigncmVzaXplJywgb25SZXNpemUpO1xuXG4gICAgdGhpcy5ldmVudHMub25jZSgnc2h1dGRvd24nLCAoKSA9PiB7XG4gICAgICB0aGlzLnNpbS5vZmYoJ3NwYXJrQnVyc3QnLCBvblNwYXJrKTtcbiAgICAgIHRoaXMuc2ltLm9mZigncGlwZUJsb3dvdXQnLCBvbkJsb3dvdXQpO1xuICAgICAgdGhpcy5zY2FsZS5vZmYoJ3Jlc2l6ZScsIG9uUmVzaXplKTtcbiAgICB9KTtcblxuICAgIHRoaXMubGF5b3V0U3RhZ2UoKTtcbiAgfVxuXG4gIHByaXZhdGUgbGF5b3V0U3RhZ2UoKTogdm9pZCB7XG4gICAgY29uc3QgdyA9IHRoaXMuc2NhbGUud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuc2NhbGUuaGVpZ2h0O1xuXG4gICAgLy8gQ292ZXIgYmFja2Ryb3AgY2xlYW5seVxuICAgIHRoaXMuYmFja2Ryb3Auc2V0UG9zaXRpb24odyAvIDIsIGggLyAyKTtcbiAgICBjb25zdCBzY2FsZVggPSB3IC8gdGhpcy5iYWNrZHJvcC53aWR0aDtcbiAgICBjb25zdCBzY2FsZVkgPSBoIC8gdGhpcy5iYWNrZHJvcC5oZWlnaHQ7XG4gICAgdGhpcy5iYWNrZHJvcC5zZXRTY2FsZShNYXRoLm1heChzY2FsZVgsIHNjYWxlWSkpO1xuICAgIHRoaXMuYmFja2Ryb3Auc2V0QWxwaGEoMC43Nik7XG5cbiAgICAvLyBSZXNlcnZlIHNhZmUgbWFyZ2lucyBmb3IgdG9wIGJhciwgYm90dG9tIGJhciwgYW5kIHJpZ2h0IEVxdWF0aW9uIExhYiBwYW5lbFxuICAgIGNvbnN0IHRvcE1hcmdpbiA9IGggPCA0ODAgPyA1NCA6IDY4O1xuICAgIGNvbnN0IGJvdHRvbU1hcmdpbiA9IGggPCA0ODAgPyA2MCA6IDcyO1xuICAgIGNvbnN0IHJpZ2h0UmVzZXJ2ZSA9IHRoaXMuaHVkICYmIHRoaXMuaHVkLmlzTGFiUGFuZWxPcGVuKCkgPyBNYXRoLm1pbigzNzAsIHcgKiAwLjM0KSA6IDE4O1xuICAgIGNvbnN0IGxlZnRNYXJnaW4gPSAxNjtcblxuICAgIHRoaXMuc3RhZ2UgPSB7XG4gICAgICB4OiBsZWZ0TWFyZ2luLFxuICAgICAgeTogdG9wTWFyZ2luLFxuICAgICAgdzogTWF0aC5tYXgoMjYwLCB3IC0gbGVmdE1hcmdpbiAtIHJpZ2h0UmVzZXJ2ZSksXG4gICAgICBoOiBNYXRoLm1heCgyMDAsIGggLSB0b3BNYXJnaW4gLSBib3R0b21NYXJnaW4pLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHNwYXduU3BhcmtzKHg6IG51bWJlciwgeTogbnVtYmVyLCBjb3VudDogbnVtYmVyKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCBhbmcgPSBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDI7XG4gICAgICBjb25zdCBzcGQgPSA3MCArIE1hdGgucmFuZG9tKCkgKiAyMTA7XG4gICAgICB0aGlzLnNwYXJrcy5wdXNoKHtcbiAgICAgICAgeDogeCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDE0LFxuICAgICAgICB5OiB5ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTQsXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmcpICogc3BkLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nKSAqIHNwZCAtIDQ1LFxuICAgICAgICBsaWZlOiAwLjI1ICsgTWF0aC5yYW5kb20oKSAqIDAuMzUsXG4gICAgICAgIG1heExpZmU6IDAuNTUsXG4gICAgICAgIGNvbG9yOiBNYXRoLnJhbmRvbSgpID4gMC4zNSA/IDB4ZmJiZjI0IDogMHhmODcxNzEsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlKF90aW1lOiBudW1iZXIsIGRlbHRhOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKDAuMDUsIGRlbHRhIC8gMTAwMCk7XG4gICAgdGhpcy5sYXlvdXRTdGFnZSgpO1xuXG4gICAgLy8gQWR2YW5jZSBkZXRlcm1pbmlzdGljIHNpbXVsYXRpb25cbiAgICB0aGlzLnNpbS5zdGVwKGR0KTtcblxuICAgIC8vIFVwZGF0ZSBjb250aW51b3VzIGF1ZGlvXG4gICAgY29uc3QgZGVmID0gU0NFTkFSSU9TW3RoaXMuc2ltLnNjZW5hcmlvXTtcbiAgICBjb25zdCBmbG93Tm9ybSA9IHRoaXMuc2ltLmZsb3dSYXRlIC8gTWF0aC5tYXgoMC4xLCBkZWYubWF4SW5wdXRSYXRlKTtcbiAgICBjb25zdCBpc1J1bm5pbmcgPSB0aGlzLnNpbS5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiAhdGhpcy5zaW0ucGF1c2VkO1xuICAgIHRoaXMuYXVkaW8udXBkYXRlQ29udGludW91cyhpc1J1bm5pbmcsIGZsb3dOb3JtLCB0aGlzLnNpbS5wcmVzc3VyZSwgdGhpcy5zaW0uY2xvZ0FjdGl2ZSk7XG5cbiAgICAvLyBTeW5jIGxpdmUgSFVEIHJlYWRvdXRzIHNtb290aGx5ICh+MTIgSHopXG4gICAgdGhpcy5saXZlUmVhZG91dFRpbWVyICs9IGR0O1xuICAgIGlmICh0aGlzLmxpdmVSZWFkb3V0VGltZXIgPj0gMC4wOCkge1xuICAgICAgdGhpcy5saXZlUmVhZG91dFRpbWVyID0gMDtcbiAgICAgIHRoaXMuaHVkLnRpY2tMaXZlUmVhZG91dHMoKTtcbiAgICB9XG5cbiAgICAvLyBBZHZhbmNlIHZpc3VhbCBhbmltYXRpb25zXG4gICAgY29uc3QgZmxvd1NwZWVkID0gaXNSdW5uaW5nIHx8IHRoaXMuc2ltLnNjcmVlbiA9PT0gJ3RpdGxlJyA/IDAuNiArIGZsb3dOb3JtICogMy44IDogMDtcbiAgICB0aGlzLmZsb3dQaGFzZSArPSBkdCAqIGZsb3dTcGVlZDtcblxuICAgIC8vIFNtb290aGx5IHJvdGF0ZSB2YWx2ZSB3aGVlbCB0byBtYXRjaCBmbG93IHJhdGVcbiAgICBjb25zdCB0YXJnZXRWYWx2ZUFuZ2xlID0gZmxvd05vcm0gKiBNYXRoLlBJICogMi41O1xuICAgIHRoaXMudmFsdmVBbmdsZSArPSAodGFyZ2V0VmFsdmVBbmdsZSAtIHRoaXMudmFsdmVBbmdsZSkgKiBNYXRoLm1pbigxLCBkdCAqIDEwKTtcbiAgICB0aGlzLnZhbHZlU3ByaXRlLnNldFJvdGF0aW9uKHRoaXMudmFsdmVBbmdsZSk7XG5cbiAgICAvLyBVcGRhdGUgYnViYmxlc1xuICAgIGZvciAoY29uc3QgYiBvZiB0aGlzLmJ1YmJsZXMpIHtcbiAgICAgIGlmIChpc1J1bm5pbmcgfHwgdGhpcy5zaW0uc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAgIGIueU5vcm0gKz0gYi5zcGVlZCAqIGR0ICogKDAuNCArIGZsb3dOb3JtICogMS40KTtcbiAgICAgICAgaWYgKGIueU5vcm0gPiAxKSB7XG4gICAgICAgICAgYi55Tm9ybSA9IDAuMDI7XG4gICAgICAgICAgYi54Tm9ybSA9IChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogMC43ODtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBzcGFya3NcbiAgICBmb3IgKGxldCBpID0gdGhpcy5zcGFya3MubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHMgPSB0aGlzLnNwYXJrc1tpXTtcbiAgICAgIHMubGlmZSAtPSBkdDtcbiAgICAgIGlmIChzLmxpZmUgPD0gMCkge1xuICAgICAgICB0aGlzLnNwYXJrcy5zcGxpY2UoaSwgMSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBzLnggKz0gcy52eCAqIGR0O1xuICAgICAgICBzLnkgKz0gcy52eSAqIGR0O1xuICAgICAgICBzLnZ5ICs9IDQyMCAqIGR0O1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmICh0aGlzLnNjcmVlblNoYWtlID4gMCkge1xuICAgICAgdGhpcy5zY3JlZW5TaGFrZSA9IE1hdGgubWF4KDAsIHRoaXMuc2NyZWVuU2hha2UgLSBkdCAqIDE4KTtcbiAgICB9XG5cbiAgICB0aGlzLnJlbmRlckZyYW1lKCk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckZyYW1lKCk6IHZvaWQge1xuICAgIHRoaXMuZ2Z4LmNsZWFyKCk7XG4gICAgdGhpcy5vdmVybGF5R2Z4LmNsZWFyKCk7XG5cbiAgICBjb25zdCBzaGFrZVggPSB0aGlzLnNjcmVlblNoYWtlID4gMCA/IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIHRoaXMuc2NyZWVuU2hha2UgOiAwO1xuICAgIGNvbnN0IHNoYWtlWSA9IHRoaXMuc2NyZWVuU2hha2UgPiAwID8gKE1hdGgucmFuZG9tKCkgLSAwLjUpICogdGhpcy5zY3JlZW5TaGFrZSA6IDA7XG5cbiAgICBjb25zdCBzdCA9IHtcbiAgICAgIHg6IHRoaXMuc3RhZ2UueCArIHNoYWtlWCxcbiAgICAgIHk6IHRoaXMuc3RhZ2UueSArIHNoYWtlWSxcbiAgICAgIHc6IHRoaXMuc3RhZ2UudyxcbiAgICAgIGg6IHRoaXMuc3RhZ2UuaCxcbiAgICB9O1xuXG4gICAgLy8gU3BsaXQgc3RhZ2UgdmVydGljYWxseTogdG9wIH43MiUgZm9yIGFwcGFyYXR1cyArIGludGFrZSBwaXBlLCBib3R0b20gfjI4JSBmb3Igc3luY2hyb25pemVkIGxpdmUgZ2F1Z2VzXG4gICAgY29uc3QgZ2F1Z2VCYW5kSCA9IE1hdGgubWluKDE0OCwgTWF0aC5tYXgoOTYsIHN0LmggKiAwLjI3KSk7XG4gICAgY29uc3QgYXBwQXJlYSA9IHtcbiAgICAgIHg6IHN0LngsXG4gICAgICB5OiBzdC55LFxuICAgICAgdzogc3QudyxcbiAgICAgIGg6IHN0LmggLSBnYXVnZUJhbmRIIC0gMTAsXG4gICAgfTtcbiAgICBjb25zdCBnYXVnZUFyZWEgPSB7XG4gICAgICB4OiBzdC54LFxuICAgICAgeTogc3QueSArIGFwcEFyZWEuaCArIDEwLFxuICAgICAgdzogc3QudyxcbiAgICAgIGg6IGdhdWdlQmFuZEgsXG4gICAgfTtcblxuICAgIC8vIFN1YnRsZSB0cmFuc2x1Y2VudCBsYWIgc3RhZ2UgZ2xhc3MgcGxhdGVcbiAgICB0aGlzLmdmeC5maWxsU3R5bGUoMHgwNjEyMjQsIDAuNTgpO1xuICAgIHRoaXMuZ2Z4LmZpbGxSb3VuZGVkUmVjdChhcHBBcmVhLngsIGFwcEFyZWEueSwgYXBwQXJlYS53LCBhcHBBcmVhLmgsIDE0KTtcbiAgICB0aGlzLmdmeC5saW5lU3R5bGUoMS41LCAweDM4YmRmOCwgMC4yNSk7XG4gICAgdGhpcy5nZnguc3Ryb2tlUm91bmRlZFJlY3QoYXBwQXJlYS54LCBhcHBBcmVhLnksIGFwcEFyZWEudywgYXBwQXJlYS5oLCAxNCk7XG5cbiAgICAvLyBEcmF3IHNjZW5hcmlvLXNwZWNpZmljIGh5ZHJhdWxpY3NcbiAgICBpZiAodGhpcy5zaW0uc2NlbmFyaW8gPT09ICdjb25lJykge1xuICAgICAgdGhpcy5kcmF3Q29uaWNhbFRhbmtTY2VuYXJpbyhhcHBBcmVhKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMuc2ltLnNjZW5hcmlvID09PSAncmlwcGxlJykge1xuICAgICAgdGhpcy5kcmF3UmlwcGxlU2NlbmFyaW8oYXBwQXJlYSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZHJhd0xhZGRlclNjZW5hcmlvKGFwcEFyZWEpO1xuICAgIH1cblxuICAgIC8vIERyYXcgc3luY2hyb25pemVkIGxpdmUgZGVyaXZhdGl2ZSBnYXVnZXMgKyBzcGFya2xpbmVcbiAgICB0aGlzLmRyYXdHYXVnZURlY2soZ2F1Z2VBcmVhKTtcblxuICAgIC8vIFJlbmRlciBlbGVjdHJpYyBzcGFya3Mgb24gdG9wXG4gICAgZm9yIChjb25zdCBzIG9mIHRoaXMuc3BhcmtzKSB7XG4gICAgICBjb25zdCBhbHBoYSA9IE1hdGgubWF4KDAsIHMubGlmZSAvIHMubWF4TGlmZSk7XG4gICAgICB0aGlzLm92ZXJsYXlHZngubGluZVN0eWxlKDIsIHMuY29sb3IsIGFscGhhKTtcbiAgICAgIHRoaXMub3ZlcmxheUdmeC5iZWdpblBhdGgoKTtcbiAgICAgIHRoaXMub3ZlcmxheUdmeC5tb3ZlVG8ocy54LCBzLnkpO1xuICAgICAgdGhpcy5vdmVybGF5R2Z4LmxpbmVUbyhzLnggLSBzLnZ4ICogMC4wMywgcy55IC0gcy52eSAqIDAuMDMpO1xuICAgICAgdGhpcy5vdmVybGF5R2Z4LnN0cm9rZVBhdGgoKTtcbiAgICAgIHRoaXMub3ZlcmxheUdmeC5maWxsU3R5bGUoMHhmZmZmZmYsIGFscGhhKTtcbiAgICAgIHRoaXMub3ZlcmxheUdmeC5maWxsQ2lyY2xlKHMueCwgcy55LCAxLjgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0ludGFrZVBpcGVBbmRQdW1wKFxuICAgIGFwcDogU3RhZ2VCb3VuZHMsXG4gICAgcGlwZUVuZFg6IG51bWJlcixcbiAgICBwaXBlRW5kWTogbnVtYmVyLFxuICAgIHZlcnRpY2FsRHJvcFRvWT86IG51bWJlclxuICApOiB2b2lkIHtcbiAgICBjb25zdCBwdW1wWCA9IGFwcC54ICsgTWF0aC5taW4oMTEwLCBhcHAudyAqIDAuMTYpO1xuICAgIGNvbnN0IHBpcGVZID0gTWF0aC5tYXgoYXBwLnkgKyA1MiwgcGlwZUVuZFkpO1xuXG4gICAgLy8gUG9zaXRpb24gcHVtcCAmIHZhbHZlIHNwcml0ZXMgY2xlYW5seVxuICAgIGNvbnN0IHB1bXBTY2FsZSA9IE1hdGgubWluKDAuNDIsIE1hdGgubWF4KDAuMjQsIGFwcC53IC8gMTg1MCkpO1xuICAgIHRoaXMucHVtcFNwcml0ZS5zZXRQb3NpdGlvbihwdW1wWCwgcGlwZVkgKyAxNCkuc2V0U2NhbGUocHVtcFNjYWxlKS5zZXRWaXNpYmxlKHRydWUpO1xuXG4gICAgY29uc3QgdmFsdmVYID0gcHVtcFggKyAocGlwZUVuZFggLSBwdW1wWCkgKiAwLjQ0O1xuICAgIGNvbnN0IHZhbHZlU2NhbGUgPSBNYXRoLm1pbigwLjMyLCBNYXRoLm1heCgwLjE5LCBhcHAudyAvIDIyMDApKTtcbiAgICB0aGlzLnZhbHZlU3ByaXRlLnNldFBvc2l0aW9uKHZhbHZlWCwgcGlwZVkpLnNldFNjYWxlKHZhbHZlU2NhbGUpLnNldFZpc2libGUodHJ1ZSk7XG5cbiAgICB0aGlzLmRpbUxhYmVscy52YWx2ZUhpbnRcbiAgICAgIC5zZXRUZXh0KCdEUkFHIFZBTFZFJylcbiAgICAgIC5zZXRQb3NpdGlvbih2YWx2ZVgsIHBpcGVZICsgMjU2ICogdmFsdmVTY2FsZSAqIDAuNTggKyAxMClcbiAgICAgIC5zZXRWaXNpYmxlKGFwcC5oID4gMjUwKTtcblxuICAgIC8vIEdsYXNzIGludGFrZSBwaXBlIG91dGVyICYgaW5uZXJcbiAgICBjb25zdCBwaXBlU3RhcnRYID0gcHVtcFggKyA1MTIgKiBwdW1wU2NhbGUgKiAwLjM2O1xuICAgIGNvbnN0IHBpcGVSID0gMTE7XG4gICAgY29uc3QgcE5vcm0gPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCB0aGlzLnNpbS5wcmVzc3VyZSAvIDEwMCkpO1xuICAgIGNvbnN0IGlzQ3JpdGljYWwgPSB0aGlzLnNpbS5jbG9nQWN0aXZlIHx8IHBOb3JtID4gMC43O1xuXG4gICAgLy8gUGlwZSBnbG93XG4gICAgdGhpcy5nZngubGluZVN0eWxlKHBpcGVSICogMiArIDYsIGlzQ3JpdGljYWwgPyAweGVmNDQ0NCA6IDB4MGVhNWU5LCBpc0NyaXRpY2FsID8gMC4yOCArIE1hdGguc2luKHRoaXMuc2ltLmVsYXBzZWQgKiAxNikgKiAwLjE0IDogMC4xNCk7XG4gICAgdGhpcy5nZnguYmVnaW5QYXRoKCk7XG4gICAgdGhpcy5nZngubW92ZVRvKHBpcGVTdGFydFgsIHBpcGVZKTtcbiAgICB0aGlzLmdmeC5saW5lVG8ocGlwZUVuZFgsIHBpcGVZKTtcbiAgICBpZiAodmVydGljYWxEcm9wVG9ZICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIHRoaXMuZ2Z4LmxpbmVUbyhwaXBlRW5kWCwgdmVydGljYWxEcm9wVG9ZKTtcbiAgICB9XG4gICAgdGhpcy5nZnguc3Ryb2tlUGF0aCgpO1xuXG4gICAgLy8gUGlwZSBkYXJrIGdsYXNzIGludGVyaW9yXG4gICAgdGhpcy5nZngubGluZVN0eWxlKHBpcGVSICogMiAtIDIsIDB4MDgyMDM2LCAwLjkpO1xuICAgIHRoaXMuZ2Z4LmJlZ2luUGF0aCgpO1xuICAgIHRoaXMuZ2Z4Lm1vdmVUbyhwaXBlU3RhcnRYLCBwaXBlWSk7XG4gICAgdGhpcy5nZngubGluZVRvKHBpcGVFbmRYLCBwaXBlWSk7XG4gICAgaWYgKHZlcnRpY2FsRHJvcFRvWSAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICB0aGlzLmdmeC5saW5lVG8ocGlwZUVuZFgsIHZlcnRpY2FsRHJvcFRvWSk7XG4gICAgfVxuICAgIHRoaXMuZ2Z4LnN0cm9rZVBhdGgoKTtcblxuICAgIC8vIEFuaW1hdGVkIGdsb3dpbmcgZmx1aWQgaW5zaWRlIHBpcGVcbiAgICBjb25zdCBmbHVpZENvbG9yID0gaXNDcml0aWNhbCAmJiBwTm9ybSA+IDAuNzUgPyAweGY5NzMxNiA6IDB4MjJkM2VlO1xuICAgIHRoaXMuZ2Z4LmxpbmVTdHlsZShwaXBlUiAqIDEuMTUsIGZsdWlkQ29sb3IsIDAuNTUpO1xuICAgIHRoaXMuZ2Z4LmJlZ2luUGF0aCgpO1xuICAgIHRoaXMuZ2Z4Lm1vdmVUbyhwaXBlU3RhcnRYLCBwaXBlWSk7XG4gICAgdGhpcy5nZngubGluZVRvKHBpcGVFbmRYLCBwaXBlWSk7XG4gICAgaWYgKHZlcnRpY2FsRHJvcFRvWSAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICB0aGlzLmdmeC5saW5lVG8ocGlwZUVuZFgsIHZlcnRpY2FsRHJvcFRvWSk7XG4gICAgfVxuICAgIHRoaXMuZ2Z4LnN0cm9rZVBhdGgoKTtcblxuICAgIC8vIEFuaW1hdGVkIGZsb3cgZGFzaGVzXG4gICAgaWYgKHRoaXMuc2ltLmZsb3dSYXRlID4gMC4wNSkge1xuICAgICAgY29uc3QgbGVuID0gTWF0aC5tYXgoMTAsIHBpcGVFbmRYIC0gcGlwZVN0YXJ0WCk7XG4gICAgICBjb25zdCBzcGFjaW5nID0gMjY7XG4gICAgICBjb25zdCBvZmZzZXQgPSAodGhpcy5mbG93UGhhc2UgKiA0MikgJSBzcGFjaW5nO1xuICAgICAgdGhpcy5nZngubGluZVN0eWxlKDQsIDB4YTVmM2ZjLCAwLjg1KTtcbiAgICAgIGZvciAobGV0IGQgPSBvZmZzZXQ7IGQgPCBsZW4gLSAxMjsgZCArPSBzcGFjaW5nKSB7XG4gICAgICAgIGNvbnN0IHN4ID0gcGlwZVN0YXJ0WCArIGQ7XG4gICAgICAgIGNvbnN0IGV4ID0gTWF0aC5taW4ocGlwZUVuZFggLSA0LCBzeCArIDExKTtcbiAgICAgICAgdGhpcy5nZnguYmVnaW5QYXRoKCk7XG4gICAgICAgIHRoaXMuZ2Z4Lm1vdmVUbyhzeCwgcGlwZVkpO1xuICAgICAgICB0aGlzLmdmeC5saW5lVG8oZXgsIHBpcGVZKTtcbiAgICAgICAgdGhpcy5nZnguc3Ryb2tlUGF0aCgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFRyYW5zbHVjZW50IGdsYXNzIGhpZ2hsaWdodCByaW1cbiAgICB0aGlzLmdmeC5saW5lU3R5bGUoMiwgMHg5M2M1ZmQsIDAuNjUpO1xuICAgIHRoaXMuZ2Z4LmJlZ2luUGF0aCgpO1xuICAgIHRoaXMuZ2Z4Lm1vdmVUbyhwaXBlU3RhcnRYLCBwaXBlWSAtIHBpcGVSKTtcbiAgICB0aGlzLmdmeC5saW5lVG8ocGlwZUVuZFggKyAodmVydGljYWxEcm9wVG9ZICE9PSB1bmRlZmluZWQgPyBwaXBlUiA6IDApLCBwaXBlWSAtIHBpcGVSKTtcbiAgICB0aGlzLmdmeC5zdHJva2VQYXRoKCk7XG4gICAgdGhpcy5nZnguYmVnaW5QYXRoKCk7XG4gICAgdGhpcy5nZngubW92ZVRvKHBpcGVTdGFydFgsIHBpcGVZICsgcGlwZVIpO1xuICAgIHRoaXMuZ2Z4LmxpbmVUbyhwaXBlRW5kWCAtICh2ZXJ0aWNhbERyb3BUb1kgIT09IHVuZGVmaW5lZCA/IHBpcGVSIDogMCksIHBpcGVZICsgcGlwZVIpO1xuICAgIHRoaXMuZ2Z4LnN0cm9rZVBhdGgoKTtcblxuICAgIC8vIENsb2cgZGVicmlzICYgcHJlc3N1cmUgYnVsZ2Ugb24gaW50YWtlIHBpcGVcbiAgICBjb25zdCBjbG9nWCA9IHZhbHZlWCArIChwaXBlRW5kWCAtIHZhbHZlWCkgKiAwLjUyO1xuICAgIHRoaXMuY2xvZ1BvcyA9IHsgeDogY2xvZ1gsIHk6IHBpcGVZIH07XG4gICAgaWYgKHRoaXMuc2ltLmNsb2dBY3RpdmUpIHtcbiAgICAgIGNvbnN0IHB1bHNlID0gMC41ICsgMC41ICogTWF0aC5zaW4odGhpcy5zaW0uZWxhcHNlZCAqIDE4KTtcbiAgICAgIGNvbnN0IGJ1bGdlUiA9IHBpcGVSICsgNCArIHBOb3JtICogOCArIHB1bHNlICogMztcbiAgICAgIHRoaXMub3ZlcmxheUdmeC5maWxsU3R5bGUoMHhlZjQ0NDQsIDAuMzIgKyBwdWxzZSAqIDAuMjUpO1xuICAgICAgdGhpcy5vdmVybGF5R2Z4LmZpbGxDaXJjbGUoY2xvZ1gsIHBpcGVZLCBidWxnZVIgKyA2KTtcbiAgICAgIHRoaXMub3ZlcmxheUdmeC5maWxsU3R5bGUoMHhiOTFjMWMsIDAuOTIpO1xuICAgICAgdGhpcy5vdmVybGF5R2Z4LmZpbGxSb3VuZGVkUmVjdChjbG9nWCAtIDE1LCBwaXBlWSAtIHBpcGVSICsgMSwgMzAsIChwaXBlUiAtIDEpICogMiwgNik7XG4gICAgICB0aGlzLm92ZXJsYXlHZngubGluZVN0eWxlKDIsIDB4ZmNhNWE1LCAwLjk1KTtcbiAgICAgIHRoaXMub3ZlcmxheUdmeC5zdHJva2VSb3VuZGVkUmVjdChjbG9nWCAtIDE1LCBwaXBlWSAtIHBpcGVSICsgMSwgMzAsIChwaXBlUiAtIDEpICogMiwgNik7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q29uaWNhbFRhbmtTY2VuYXJpbyhhcHA6IFN0YWdlQm91bmRzKTogdm9pZCB7XG4gICAgY29uc3QgbSA9IHRoaXMuc2ltLm1ldHJpY3M7XG4gICAgY29uc3QgY3ggPSBhcHAueCArIGFwcC53ICogMC42MjtcbiAgICBjb25zdCBjb25lSCA9IE1hdGgubWluKGFwcC5oICogMC43MiwgMzEwKTtcbiAgICBjb25zdCBjb25lVG9wUiA9IE1hdGgubWluKGFwcC53ICogMC4yMywgY29uZUggKiAwLjU0KTtcbiAgICBjb25zdCBjb25lVG9wWSA9IGFwcC55ICsgKGFwcC5oIC0gY29uZUgpICogMC41NjtcbiAgICBjb25zdCBjb25lQm90WSA9IGNvbmVUb3BZICsgY29uZUg7XG5cbiAgICAvLyBJbnRha2UgcGlwZSBsZWFkaW5nIGRpcmVjdGx5IG92ZXIgdGhlIGNlbnRlciBvZiB0aGUgY29uZVxuICAgIGNvbnN0IG5venpsZVkgPSBjb25lVG9wWSAtIDg7XG4gICAgdGhpcy5kcmF3SW50YWtlUGlwZUFuZFB1bXAoYXBwLCBjeCwgTWF0aC5tYXgoYXBwLnkgKyAzOCwgY29uZVRvcFkgLSAzNCksIG5venpsZVkpO1xuXG4gICAgLy8gV2F0ZXIgaGVpZ2h0ICYgcmFkaXVzIGluIHBpeGVsc1xuICAgIGNvbnN0IGZpbGxGcmFjID0gTWF0aC5tYXgoMC4wNSwgTWF0aC5taW4oMSwgbS5wcmltYXJ5VmFsIC8gQ09ORV9IRUlHSFQpKTtcbiAgICBjb25zdCB3YXRlclRvcFkgPSBjb25lQm90WSAtIGNvbmVIICogZmlsbEZyYWM7XG4gICAgY29uc3Qgd2F0ZXJUb3BSID0gY29uZVRvcFIgKiBmaWxsRnJhYztcblxuICAgIC8vIFBvdXJpbmcgd2F0ZXIgamV0IGZyb20gbm96emxlIHRvIHdhdGVyIHN1cmZhY2VcbiAgICBpZiAodGhpcy5zaW0uZmxvd1JhdGUgPiAwLjA1KSB7XG4gICAgICBjb25zdCBqZXRXID0gMyArICh0aGlzLnNpbS5mbG93UmF0ZSAvIDEyKSAqIDg7XG4gICAgICB0aGlzLmdmeC5maWxsU3R5bGUoMHgzOGJkZjgsIDAuNjgpO1xuICAgICAgdGhpcy5nZnguZmlsbFJlY3QoY3ggLSBqZXRXIC8gMiwgbm96emxlWSwgamV0VywgTWF0aC5tYXgoNCwgd2F0ZXJUb3BZIC0gbm96emxlWSkpO1xuICAgICAgdGhpcy5nZnguZmlsbFN0eWxlKDB4ZTBmMmZlLCAwLjcpO1xuICAgICAgdGhpcy5nZnguZmlsbFJlY3QoY3ggLSBqZXRXICogMC4yMiwgbm96emxlWSwgamV0VyAqIDAuNDQsIE1hdGgubWF4KDQsIHdhdGVyVG9wWSAtIG5venpsZVkpKTtcbiAgICB9XG5cbiAgICAvLyBUcmFuc2x1Y2VudCBnbGFzcyB0YW5rIGludGVyaW9yIHNoYWRvd1xuICAgIHRoaXMuZ2Z4LmZpbGxTdHlsZSgweDBiMjIzZCwgMC40OCk7XG4gICAgdGhpcy5nZnguYmVnaW5QYXRoKCk7XG4gICAgdGhpcy5nZngubW92ZVRvKGN4IC0gY29uZVRvcFIsIGNvbmVUb3BZKTtcbiAgICB0aGlzLmdmeC5saW5lVG8oY3ggKyBjb25lVG9wUiwgY29uZVRvcFkpO1xuICAgIHRoaXMuZ2Z4LmxpbmVUbyhjeCwgY29uZUJvdFkpO1xuICAgIHRoaXMuZ2Z4LmNsb3NlUGF0aCgpO1xuICAgIHRoaXMuZ2Z4LmZpbGxQYXRoKCk7XG5cbiAgICAvLyBHbG93aW5nIGFxdWEgd2F0ZXIgcG9seWdvbiBpbnNpZGUgaW52ZXJ0ZWQgY29uZVxuICAgIHRoaXMuZ2Z4LmZpbGxTdHlsZSgweDAyODRjNywgMC42Mik7XG4gICAgdGhpcy5nZnguYmVnaW5QYXRoKCk7XG4gICAgdGhpcy5nZngubW92ZVRvKGN4IC0gd2F0ZXJUb3BSLCB3YXRlclRvcFkpO1xuICAgIGNvbnN0IHdhdmVTZWdzID0gMTg7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPD0gd2F2ZVNlZ3M7IGkrKykge1xuICAgICAgY29uc3QgdCA9IGkgLyB3YXZlU2VncztcbiAgICAgIGNvbnN0IHd4ID0gY3ggLSB3YXRlclRvcFIgKyB0ICogKHdhdGVyVG9wUiAqIDIpO1xuICAgICAgY29uc3Qgd2F2ZUFtcCA9ICgxLjUgKyAodGhpcy5zaW0uZmxvd1JhdGUgLyAxMikgKiAzLjUpICogTWF0aC5zaW4odCAqIE1hdGguUEkpO1xuICAgICAgY29uc3Qgd3kgPSB3YXRlclRvcFkgKyBNYXRoLnNpbih0ICogTWF0aC5QSSAqIDMgKyB0aGlzLnNpbS5lbGFwc2VkICogNikgKiB3YXZlQW1wO1xuICAgICAgdGhpcy5nZngubGluZVRvKHd4LCB3eSk7XG4gICAgfVxuICAgIHRoaXMuZ2Z4LmxpbmVUbyhjeCwgY29uZUJvdFkpO1xuICAgIHRoaXMuZ2Z4LmNsb3NlUGF0aCgpO1xuICAgIHRoaXMuZ2Z4LmZpbGxQYXRoKCk7XG5cbiAgICAvLyBCcmlnaHQgY3lhbiBpbm5lciBjYXVzdGljIGdsb3cgbGF5ZXJcbiAgICB0aGlzLmdmeC5maWxsU3R5bGUoMHgyMmQzZWUsIDAuMzQpO1xuICAgIHRoaXMuZ2Z4LmJlZ2luUGF0aCgpO1xuICAgIHRoaXMuZ2Z4Lm1vdmVUbyhjeCAtIHdhdGVyVG9wUiAqIDAuNzIsIHdhdGVyVG9wWSArIDMpO1xuICAgIHRoaXMuZ2Z4LmxpbmVUbyhjeCArIHdhdGVyVG9wUiAqIDAuNzIsIHdhdGVyVG9wWSArIDMpO1xuICAgIHRoaXMuZ2Z4LmxpbmVUbyhjeCwgY29uZUJvdFkgLSA4KTtcbiAgICB0aGlzLmdmeC5jbG9zZVBhdGgoKTtcbiAgICB0aGlzLmdmeC5maWxsUGF0aCgpO1xuXG4gICAgLy8gU3VyZmFjZSBtZW5pc2N1cyBlbGxpcHNlIGhpZ2hsaWdodFxuICAgIHRoaXMuZ2Z4LmxpbmVTdHlsZSgyLjUsIDB4YTVmM2ZjLCAwLjk1KTtcbiAgICB0aGlzLmdmeC5zdHJva2VFbGxpcHNlKGN4LCB3YXRlclRvcFksIHdhdGVyVG9wUiAqIDIsIE1hdGgubWF4KDgsIHdhdGVyVG9wUiAqIDAuMjIpKTtcblxuICAgIC8vIFJpc2luZyBidWJibGVzIGNsaXBwZWQgaW5zaWRlIGNvbmUgd2F0ZXJcbiAgICBmb3IgKGNvbnN0IGIgb2YgdGhpcy5idWJibGVzKSB7XG4gICAgICBjb25zdCBieSA9IGNvbmVCb3RZIC0gYi55Tm9ybSAqIChjb25lQm90WSAtIHdhdGVyVG9wWSAtIDgpO1xuICAgICAgY29uc3QgaEZyYWNBdEIgPSAoY29uZUJvdFkgLSBieSkgLyBjb25lSDtcbiAgICAgIGNvbnN0IG1heFJBdEIgPSBjb25lVG9wUiAqIGhGcmFjQXRCICogMC44MjtcbiAgICAgIGNvbnN0IGJ4ID0gY3ggKyBiLnhOb3JtICogbWF4UkF0QiArIE1hdGguc2luKHRoaXMuc2ltLmVsYXBzZWQgKiAzICsgYi5waGFzZSkgKiAyO1xuICAgICAgdGhpcy5nZnguZmlsbFN0eWxlKDB4ZTBmMmZlLCAwLjU1KTtcbiAgICAgIHRoaXMuZ2Z4LmZpbGxDaXJjbGUoYngsIGJ5LCBiLnIgKiAoMC41ICsgMC41ICogZmlsbEZyYWMpKTtcbiAgICB9XG5cbiAgICAvLyBDcmlzcCB0cmFuc2x1Y2VudCBnbGFzcyBjb25lIG91dGxpbmUgKyBzcGVjdWxhciByZWZsZWN0aW9uc1xuICAgIHRoaXMuZ2Z4LmxpbmVTdHlsZSgzLjUsIDB4N2RkM2ZjLCAwLjkyKTtcbiAgICB0aGlzLmdmeC5iZWdpblBhdGgoKTtcbiAgICB0aGlzLmdmeC5tb3ZlVG8oY3ggLSBjb25lVG9wUiwgY29uZVRvcFkpO1xuICAgIHRoaXMuZ2Z4LmxpbmVUbyhjeCwgY29uZUJvdFkpO1xuICAgIHRoaXMuZ2Z4LmxpbmVUbyhjeCArIGNvbmVUb3BSLCBjb25lVG9wWSk7XG4gICAgdGhpcy5nZnguc3Ryb2tlUGF0aCgpO1xuXG4gICAgLy8gVG9wIGdsYXNzIHJpbSBlbGxpcHNlXG4gICAgdGhpcy5nZngubGluZVN0eWxlKDMsIDB4YmFlNmZkLCAwLjkpO1xuICAgIHRoaXMuZ2Z4LnN0cm9rZUVsbGlwc2UoY3gsIGNvbmVUb3BZLCBjb25lVG9wUiAqIDIsIE1hdGgubWF4KDE0LCBjb25lVG9wUiAqIDAuMjIpKTtcblxuICAgIC8vIFNwZWN1bGFyIGdsYXNzIGhpZ2hsaWdodCBzdHJpcGUgYWxvbmcgbGVmdCBzbGFudFxuICAgIHRoaXMuZ2Z4LmxpbmVTdHlsZSgyLCAweGZmZmZmZiwgMC4zMik7XG4gICAgdGhpcy5nZnguYmVnaW5QYXRoKCk7XG4gICAgdGhpcy5nZngubW92ZVRvKGN4IC0gY29uZVRvcFIgKiAwLjg0LCBjb25lVG9wWSArIDEyKTtcbiAgICB0aGlzLmdmeC5saW5lVG8oY3ggLSBjb25lVG9wUiAqIDAuMTQsIGNvbmVCb3RZIC0gMjYpO1xuICAgIHRoaXMuZ2Z4LnN0cm9rZVBhdGgoKTtcblxuICAgIC8vIE1ldGFsbGljIHN1cHBvcnQgY3JhZGxlIGF0IGFwZXhcbiAgICB0aGlzLmdmeC5maWxsU3R5bGUoMHgzMzQxNTUsIDAuOTUpO1xuICAgIHRoaXMuZ2Z4LmZpbGxSb3VuZGVkUmVjdChjeCAtIDI4LCBjb25lQm90WSwgNTYsIDEyLCA0KTtcbiAgICB0aGlzLmdmeC5saW5lU3R5bGUoMS41LCAweDk0YTNiOCwgMC44KTtcbiAgICB0aGlzLmdmeC5zdHJva2VSb3VuZGVkUmVjdChjeCAtIDI4LCBjb25lQm90WSwgNTYsIDEyLCA0KTtcblxuICAgIC8vIEhlaWdodCBzY2FsZSBydWxlciB0aWNrcyB0byB0aGUgcmlnaHQgb2YgY29uZVxuICAgIGNvbnN0IHJ1bGVyWCA9IGN4ICsgY29uZVRvcFIgKyAyNDtcbiAgICB0aGlzLmdmeC5saW5lU3R5bGUoMS41LCAweDM4YmRmOCwgMC41NSk7XG4gICAgdGhpcy5nZnguYmVnaW5QYXRoKCk7XG4gICAgdGhpcy5nZngubW92ZVRvKHJ1bGVyWCwgY29uZVRvcFkpO1xuICAgIHRoaXMuZ2Z4LmxpbmVUbyhydWxlclgsIGNvbmVCb3RZKTtcbiAgICB0aGlzLmdmeC5zdHJva2VQYXRoKCk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPD0gODsgaSArPSAyKSB7XG4gICAgICBjb25zdCB0eSA9IGNvbmVCb3RZIC0gKGkgLyA4KSAqIGNvbmVIO1xuICAgICAgdGhpcy5nZnguYmVnaW5QYXRoKCk7XG4gICAgICB0aGlzLmdmeC5tb3ZlVG8ocnVsZXJYIC0gNiwgdHkpO1xuICAgICAgdGhpcy5nZngubGluZVRvKHJ1bGVyWCArIDYsIHR5KTtcbiAgICAgIHRoaXMuZ2Z4LnN0cm9rZVBhdGgoKTtcbiAgICB9XG5cbiAgICAvLyBMaXZlIGhlaWdodCBicmFja2V0ICYgcmFkaXVzIGRhc2hlZCBsaW5lXG4gICAgdGhpcy5vdmVybGF5R2Z4LmxpbmVTdHlsZSgyLCAweDIyZDNlZSwgMC45KTtcbiAgICB0aGlzLm92ZXJsYXlHZnguYmVnaW5QYXRoKCk7XG4gICAgdGhpcy5vdmVybGF5R2Z4Lm1vdmVUbyhjeCwgd2F0ZXJUb3BZKTtcbiAgICB0aGlzLm92ZXJsYXlHZngubGluZVRvKGN4ICsgd2F0ZXJUb3BSLCB3YXRlclRvcFkpO1xuICAgIHRoaXMub3ZlcmxheUdmeC5zdHJva2VQYXRoKCk7XG5cbiAgICAvLyBMaXZlIGRoL2R0IHZlbG9jaXR5IHZlY3RvciBhcnJvdyAodmlzaWJseSBzaHJpbmtzIGFzIGNvbmUgd2lkZW5zISlcbiAgICBjb25zdCBhcnJvd0xlbiA9IE1hdGgubWluKDgyLCBNYXRoLm1heCgxMCwgbS5vdXRwdXRSYXRlICogNTgpKTtcbiAgICBjb25zdCBhcnJvd1ggPSBjeCArIHdhdGVyVG9wUiArIDE0O1xuICAgIHRoaXMub3ZlcmxheUdmeC5saW5lU3R5bGUoMy41LCAweDM0ZDM5OSwgMC45NSk7XG4gICAgdGhpcy5vdmVybGF5R2Z4LmJlZ2luUGF0aCgpO1xuICAgIHRoaXMub3ZlcmxheUdmeC5tb3ZlVG8oYXJyb3dYLCB3YXRlclRvcFkpO1xuICAgIHRoaXMub3ZlcmxheUdmeC5saW5lVG8oYXJyb3dYLCB3YXRlclRvcFkgLSBhcnJvd0xlbik7XG4gICAgdGhpcy5vdmVybGF5R2Z4LnN0cm9rZVBhdGgoKTtcbiAgICAvLyBBcnJvd2hlYWRcbiAgICB0aGlzLm92ZXJsYXlHZnguZmlsbFN0eWxlKDB4MzRkMzk5LCAxKTtcbiAgICB0aGlzLm92ZXJsYXlHZnguZmlsbFRyaWFuZ2xlKFxuICAgICAgYXJyb3dYLFxuICAgICAgd2F0ZXJUb3BZIC0gYXJyb3dMZW4gLSA4LFxuICAgICAgYXJyb3dYIC0gNixcbiAgICAgIHdhdGVyVG9wWSAtIGFycm93TGVuICsgMixcbiAgICAgIGFycm93WCArIDYsXG4gICAgICB3YXRlclRvcFkgLSBhcnJvd0xlbiArIDJcbiAgICApO1xuXG4gICAgLy8gUG9zaXRpb24gZGltZW5zaW9uIGxhYmVsc1xuICAgIHRoaXMuZGltTGFiZWxzLmNvbnN0XG4gICAgICAuc2V0VGV4dChgUiA9ICR7Q09ORV9SQURJVVN9bSAgfCAgSCA9ICR7Q09ORV9IRUlHSFR9bWApXG4gICAgICAuc2V0UG9zaXRpb24oY3gsIGNvbmVCb3RZICsgMjQpXG4gICAgICAuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICB0aGlzLmRpbUxhYmVscy5wcmltYXJ5XG4gICAgICAuc2V0VGV4dChgaCA9ICR7bS5wcmltYXJ5VmFsLnRvRml4ZWQoMil9IG1gKVxuICAgICAgLnNldFBvc2l0aW9uKHJ1bGVyWCArIDQ2LCB3YXRlclRvcFkpXG4gICAgICAuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICB0aGlzLmRpbUxhYmVscy5zZWNvbmRhcnlcbiAgICAgIC5zZXRUZXh0KGByID0gJHttLnNlY29uZGFyeVZhbC50b0ZpeGVkKDIpfSBtYClcbiAgICAgIC5zZXRQb3NpdGlvbihjeCArIHdhdGVyVG9wUiAqIDAuNSwgd2F0ZXJUb3BZICsgMTgpXG4gICAgICAuc2V0VmlzaWJsZSh3YXRlclRvcFIgPiAyNik7XG4gICAgdGhpcy5kaW1MYWJlbHMucmF0ZVZlY1xuICAgICAgLnNldFRleHQoYGRoL2R0ID0gJHttLm91dHB1dFJhdGUudG9GaXhlZCgyKX0gbS9zYClcbiAgICAgIC5zZXRQb3NpdGlvbihNYXRoLm1pbihhcHAueCArIGFwcC53IC0gNzQsIGFycm93WCArIDU0KSwgd2F0ZXJUb3BZIC0gYXJyb3dMZW4gLSAxNClcbiAgICAgIC5zZXRWaXNpYmxlKHRydWUpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UmlwcGxlU2NlbmFyaW8oYXBwOiBTdGFnZUJvdW5kcyk6IHZvaWQge1xuICAgIGNvbnN0IG0gPSB0aGlzLnNpbS5tZXRyaWNzO1xuICAgIGNvbnN0IGN4ID0gYXBwLnggKyBhcHAudyAqIDAuNjI7XG4gICAgY29uc3QgY3kgPSBhcHAueSArIGFwcC5oICogMC41NDtcbiAgICBjb25zdCBtYXhQeFIgPSBNYXRoLm1pbihhcHAudyAqIDAuMjgsIGFwcC5oICogMC40MSwgMTU1KTtcblxuICAgIHRoaXMuZHJhd0ludGFrZVBpcGVBbmRQdW1wKGFwcCwgY3ggLSBtYXhQeFIgLSA2LCBjeSk7XG5cbiAgICAvLyBPdXRlciBjaXJjdWxhciBnbGFzcyBvYnNlcnZhdGlvbiBiYXNpblxuICAgIHRoaXMuZ2Z4LmZpbGxTdHlsZSgweDA3MWEzMCwgMC43Mik7XG4gICAgdGhpcy5nZnguZmlsbENpcmNsZShjeCwgY3ksIG1heFB4Uik7XG4gICAgdGhpcy5nZngubGluZVN0eWxlKDMsIDB4N2RkM2ZjLCAwLjg4KTtcbiAgICB0aGlzLmdmeC5zdHJva2VDaXJjbGUoY3gsIGN5LCBtYXhQeFIpO1xuXG4gICAgLy8gUG9sYXIgZ3JpZCByaW5nc1xuICAgIHRoaXMuZ2Z4LmxpbmVTdHlsZSgxLCAweDM4YmRmOCwgMC4xOCk7XG4gICAgZm9yIChsZXQgZnJhYyA9IDAuMjU7IGZyYWMgPCAxOyBmcmFjICs9IDAuMjUpIHtcbiAgICAgIHRoaXMuZ2Z4LnN0cm9rZUNpcmNsZShjeCwgY3ksIG1heFB4UiAqIGZyYWMpO1xuICAgIH1cblxuICAgIC8vIEFjdGl2ZSBleHBhbmRpbmcgcmlwcGxlIGFyZWEgQSA9IFx1MDNDMHJcdTAwQjJcbiAgICBjb25zdCBjdXJSID0gTWF0aC5tYXgoMTIsIChtLnByaW1hcnlWYWwgLyBSSVBQTEVfTUFYX1IpICogbWF4UHhSKTtcbiAgICB0aGlzLmdmeC5maWxsU3R5bGUoMHgwZWE1ZTksIDAuMzIpO1xuICAgIHRoaXMuZ2Z4LmZpbGxDaXJjbGUoY3gsIGN5LCBjdXJSKTtcblxuICAgIC8vIENvbmNlbnRyaWMgc2Vjb25kYXJ5IHdhdmUgdHJhaWxzXG4gICAgZm9yIChsZXQgayA9IDE7IGsgPD0gMzsgaysrKSB7XG4gICAgICBjb25zdCB0ciA9IGN1clIgLSBrICogMTY7XG4gICAgICBpZiAodHIgPiA2KSB7XG4gICAgICAgIHRoaXMuZ2Z4LmxpbmVTdHlsZSgyLCAweDY3ZThmOSwgMC40NSAvIGspO1xuICAgICAgICB0aGlzLmdmeC5zdHJva2VDaXJjbGUoY3gsIGN5LCB0cik7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gTGVhZGluZyByaXBwbGUgd2F2ZWZyb250XG4gICAgdGhpcy5nZngubGluZVN0eWxlKDMuNSwgMHg2N2U4ZjksIDAuOTgpO1xuICAgIHRoaXMuZ2Z4LnN0cm9rZUNpcmNsZShjeCwgY3ksIGN1clIpO1xuXG4gICAgLy8gUmFkaXVzIHZlY3RvciAmIG91dHdhcmQgYXJyb3dcbiAgICB0aGlzLm92ZXJsYXlHZngubGluZVN0eWxlKDIuNSwgMHgzNGQzOTksIDAuOTUpO1xuICAgIHRoaXMub3ZlcmxheUdmeC5iZWdpblBhdGgoKTtcbiAgICB0aGlzLm92ZXJsYXlHZngubW92ZVRvKGN4LCBjeSk7XG4gICAgdGhpcy5vdmVybGF5R2Z4LmxpbmVUbyhjeCArIGN1clIsIGN5KTtcbiAgICB0aGlzLm92ZXJsYXlHZnguc3Ryb2tlUGF0aCgpO1xuICAgIHRoaXMub3ZlcmxheUdmeC5maWxsU3R5bGUoMHgzNGQzOTksIDEpO1xuICAgIHRoaXMub3ZlcmxheUdmeC5maWxsQ2lyY2xlKGN4LCBjeSwgNCk7XG5cbiAgICB0aGlzLmRpbUxhYmVscy5jb25zdFxuICAgICAgLnNldFRleHQoJ0NpcmN1bGFyIEJhc2luICB8ICBBID0gXHUwM0Mwclx1MDBCMicpXG4gICAgICAuc2V0UG9zaXRpb24oY3gsIGN5IC0gbWF4UHhSIC0gMTgpXG4gICAgICAuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICB0aGlzLmRpbUxhYmVscy5wcmltYXJ5XG4gICAgICAuc2V0VGV4dChgciA9ICR7bS5wcmltYXJ5VmFsLnRvRml4ZWQoMil9IG1gKVxuICAgICAgLnNldFBvc2l0aW9uKGN4ICsgY3VyUiAqIDAuNSwgY3kgLSAxNilcbiAgICAgIC5zZXRWaXNpYmxlKHRydWUpO1xuICAgIHRoaXMuZGltTGFiZWxzLnNlY29uZGFyeVxuICAgICAgLnNldFRleHQoYEEgPSAke20uc2Vjb25kYXJ5VmFsLnRvRml4ZWQoMSl9IG1cdTAwQjJgKVxuICAgICAgLnNldFBvc2l0aW9uKGN4LCBjeSArIDIwKVxuICAgICAgLnNldFZpc2libGUodHJ1ZSk7XG4gICAgdGhpcy5kaW1MYWJlbHMucmF0ZVZlY1xuICAgICAgLnNldFRleHQoYGRBL2R0ID0gJHttLm91dHB1dFJhdGUudG9GaXhlZCgxKX0gbVx1MDBCMi9zYClcbiAgICAgIC5zZXRQb3NpdGlvbihjeCwgY3kgKyBtYXhQeFIgLSAyMClcbiAgICAgIC5zZXRWaXNpYmxlKHRydWUpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3TGFkZGVyU2NlbmFyaW8oYXBwOiBTdGFnZUJvdW5kcyk6IHZvaWQge1xuICAgIGNvbnN0IG0gPSB0aGlzLnNpbS5tZXRyaWNzO1xuICAgIGNvbnN0IG9yaWdpblggPSBhcHAueCArIGFwcC53ICogMC40NDtcbiAgICBjb25zdCBmbG9vclkgPSBhcHAueSArIGFwcC5oICogMC44NDtcbiAgICBjb25zdCBzY2FsZVB4ID0gTWF0aC5taW4oKGFwcC53ICogMC40NikgLyBMQURERVJfTEVOR1RILCAoYXBwLmggKiAwLjY4KSAvIExBRERFUl9MRU5HVEgpO1xuXG4gICAgLy8gSHlkcmF1bGljIGFjdHVhdG9yIHBpcGUgZmVlZGluZyBiYXNlIHJhaWxcbiAgICB0aGlzLmRyYXdJbnRha2VQaXBlQW5kUHVtcChhcHAsIG9yaWdpblggLSAxMCwgZmxvb3JZIC0gMTIpO1xuXG4gICAgY29uc3Qgd2FsbEggPSBMQURERVJfTEVOR1RIICogc2NhbGVQeCArIDE0O1xuICAgIGNvbnN0IGZsb29yVyA9IExBRERFUl9MRU5HVEggKiBzY2FsZVB4ICsgMjQ7XG5cbiAgICAvLyBCcnVzaGVkIHN0ZWVsIHdhbGwgJiBmbG9vciByYWlsc1xuICAgIHRoaXMuZ2Z4LmZpbGxTdHlsZSgweDFlMjkzYiwgMC45KTtcbiAgICB0aGlzLmdmeC5maWxsUmVjdChvcmlnaW5YIC0gMTQsIGZsb29yWSAtIHdhbGxILCAxNCwgd2FsbEggKyAxNCk7XG4gICAgdGhpcy5nZnguZmlsbFJlY3Qob3JpZ2luWCAtIDE0LCBmbG9vclksIGZsb29yVyArIDE0LCAxNCk7XG4gICAgdGhpcy5nZngubGluZVN0eWxlKDIsIDB4NjQ3NDhiLCAwLjg1KTtcbiAgICB0aGlzLmdmeC5zdHJva2VSZWN0KG9yaWdpblggLSAxNCwgZmxvb3JZIC0gd2FsbEgsIDE0LCB3YWxsSCArIDE0KTtcbiAgICB0aGlzLmdmeC5zdHJva2VSZWN0KG9yaWdpblggLSAxNCwgZmxvb3JZLCBmbG9vclcgKyAxNCwgMTQpO1xuXG4gICAgLy8gTGFkZGVyIGVuZHBvaW50c1xuICAgIGNvbnN0IGJhc2VYID0gb3JpZ2luWCArIG0ucHJpbWFyeVZhbCAqIHNjYWxlUHg7XG4gICAgY29uc3QgdG9wWSA9IGZsb29yWSAtIG0uc2Vjb25kYXJ5VmFsICogc2NhbGVQeDtcblxuICAgIC8vIEdsb3dpbmcgaHlkcmF1bGljIHBpc3RvbiByb2QgcHVzaGluZyBiYXNlIGFsb25nIGZsb29yXG4gICAgdGhpcy5nZngubGluZVN0eWxlKDYsIDB4MGVhNWU5LCAwLjc1KTtcbiAgICB0aGlzLmdmeC5iZWdpblBhdGgoKTtcbiAgICB0aGlzLmdmeC5tb3ZlVG8ob3JpZ2luWCwgZmxvb3JZIC0gNik7XG4gICAgdGhpcy5nZngubGluZVRvKGJhc2VYLCBmbG9vclkgLSA2KTtcbiAgICB0aGlzLmdmeC5zdHJva2VQYXRoKCk7XG5cbiAgICAvLyBMYWRkZXIgYmVhbSAoTCA9IDEwbSlcbiAgICB0aGlzLmdmeC5saW5lU3R5bGUoOCwgMHgzOGJkZjgsIDAuMzUpO1xuICAgIHRoaXMuZ2Z4LmJlZ2luUGF0aCgpO1xuICAgIHRoaXMuZ2Z4Lm1vdmVUbyhvcmlnaW5YICsgNCwgdG9wWSk7XG4gICAgdGhpcy5nZngubGluZVRvKGJhc2VYLCBmbG9vclkgLSA0KTtcbiAgICB0aGlzLmdmeC5zdHJva2VQYXRoKCk7XG5cbiAgICB0aGlzLmdmeC5saW5lU3R5bGUoNCwgMHhlMGYyZmUsIDAuOTUpO1xuICAgIHRoaXMuZ2Z4LmJlZ2luUGF0aCgpO1xuICAgIHRoaXMuZ2Z4Lm1vdmVUbyhvcmlnaW5YICsgNCwgdG9wWSk7XG4gICAgdGhpcy5nZngubGluZVRvKGJhc2VYLCBmbG9vclkgLSA0KTtcbiAgICB0aGlzLmdmeC5zdHJva2VQYXRoKCk7XG5cbiAgICAvLyBBcnRpY3VsYXRlZCByb2xsZXIgam9pbnRzXG4gICAgdGhpcy5vdmVybGF5R2Z4LmZpbGxTdHlsZSgweGY1OWUwYiwgMSk7XG4gICAgdGhpcy5vdmVybGF5R2Z4LmZpbGxDaXJjbGUob3JpZ2luWCArIDQsIHRvcFksIDYpO1xuICAgIHRoaXMub3ZlcmxheUdmeC5maWxsQ2lyY2xlKGJhc2VYLCBmbG9vclkgLSA0LCA2KTtcblxuICAgIC8vIERvd253YXJkIGR5L2R0IHZlbG9jaXR5IGFycm93IGF0IHRvcCBqb2ludFxuICAgIGNvbnN0IGFycm93TGVuID0gTWF0aC5taW4oNzYsIE1hdGgubWF4KDEyLCBNYXRoLmFicyhtLm91dHB1dFJhdGUpICogMjApKTtcbiAgICB0aGlzLm92ZXJsYXlHZngubGluZVN0eWxlKDMuNSwgMHgzNGQzOTksIDAuOTUpO1xuICAgIHRoaXMub3ZlcmxheUdmeC5iZWdpblBhdGgoKTtcbiAgICB0aGlzLm92ZXJsYXlHZngubW92ZVRvKG9yaWdpblggKyAyMCwgdG9wWSk7XG4gICAgdGhpcy5vdmVybGF5R2Z4LmxpbmVUbyhvcmlnaW5YICsgMjAsIHRvcFkgKyBhcnJvd0xlbik7XG4gICAgdGhpcy5vdmVybGF5R2Z4LnN0cm9rZVBhdGgoKTtcbiAgICB0aGlzLm92ZXJsYXlHZnguZmlsbFN0eWxlKDB4MzRkMzk5LCAxKTtcbiAgICB0aGlzLm92ZXJsYXlHZnguZmlsbFRyaWFuZ2xlKFxuICAgICAgb3JpZ2luWCArIDIwLFxuICAgICAgdG9wWSArIGFycm93TGVuICsgOCxcbiAgICAgIG9yaWdpblggKyAxNCxcbiAgICAgIHRvcFkgKyBhcnJvd0xlbiAtIDIsXG4gICAgICBvcmlnaW5YICsgMjYsXG4gICAgICB0b3BZICsgYXJyb3dMZW4gLSAyXG4gICAgKTtcblxuICAgIHRoaXMuZGltTGFiZWxzLmNvbnN0XG4gICAgICAuc2V0VGV4dCgnTCA9IDEwLjAgbScpXG4gICAgICAuc2V0UG9zaXRpb24oKG9yaWdpblggKyBiYXNlWCkgKiAwLjUgKyAyNCwgKHRvcFkgKyBmbG9vclkpICogMC41IC0gMTQpXG4gICAgICAuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICB0aGlzLmRpbUxhYmVscy5wcmltYXJ5XG4gICAgICAuc2V0VGV4dChgeCA9ICR7bS5wcmltYXJ5VmFsLnRvRml4ZWQoMil9IG1gKVxuICAgICAgLnNldFBvc2l0aW9uKChvcmlnaW5YICsgYmFzZVgpICogMC41LCBmbG9vclkgKyAyNClcbiAgICAgIC5zZXRWaXNpYmxlKHRydWUpO1xuICAgIHRoaXMuZGltTGFiZWxzLnNlY29uZGFyeVxuICAgICAgLnNldFRleHQoYHkgPSAke20uc2Vjb25kYXJ5VmFsLnRvRml4ZWQoMil9IG1gKVxuICAgICAgLnNldFBvc2l0aW9uKG9yaWdpblggLSA1NCwgKHRvcFkgKyBmbG9vclkpICogMC41KVxuICAgICAgLnNldFZpc2libGUodHJ1ZSk7XG4gICAgdGhpcy5kaW1MYWJlbHMucmF0ZVZlY1xuICAgICAgLnNldFRleHQoYGR5L2R0ID0gJHttLm91dHB1dFJhdGUudG9GaXhlZCgyKX0gbS9zYClcbiAgICAgIC5zZXRQb3NpdGlvbihvcmlnaW5YICsgODYsIHRvcFkgKyBhcnJvd0xlbiAqIDAuNSlcbiAgICAgIC5zZXRWaXNpYmxlKHRydWUpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3R2F1Z2VEZWNrKGFyZWE6IFN0YWdlQm91bmRzKTogdm9pZCB7XG4gICAgY29uc3QgbSA9IHRoaXMuc2ltLm1ldHJpY3M7XG4gICAgY29uc3QgZGVmID0gU0NFTkFSSU9TW3RoaXMuc2ltLnNjZW5hcmlvXTtcblxuICAgIC8vIERlY2sgYmFja2dyb3VuZCBwYW5lbFxuICAgIHRoaXMuZ2Z4LmZpbGxTdHlsZSgweDA2MTIyNCwgMC43OCk7XG4gICAgdGhpcy5nZnguZmlsbFJvdW5kZWRSZWN0KGFyZWEueCwgYXJlYS55LCBhcmVhLncsIGFyZWEuaCwgMTIpO1xuICAgIHRoaXMuZ2Z4LmxpbmVTdHlsZSgxLjUsIDB4MzhiZGY4LCAwLjI4KTtcbiAgICB0aGlzLmdmeC5zdHJva2VSb3VuZGVkUmVjdChhcmVhLngsIGFyZWEueSwgYXJlYS53LCBhcmVhLmgsIDEyKTtcblxuICAgIGNvbnN0IHNob3dTcGFya2xpbmUgPSBhcmVhLncgPj0gNTQwO1xuICAgIGNvbnN0IHNwYXJrVyA9IHNob3dTcGFya2xpbmUgPyBNYXRoLm1pbigyMDAsIGFyZWEudyAqIDAuMjcpIDogMDtcbiAgICBjb25zdCBnYXVnZXNXID0gYXJlYS53IC0gc3BhcmtXIC0gKHNob3dTcGFya2xpbmUgPyAxNCA6IDApO1xuICAgIGNvbnN0IGNvbFcgPSBnYXVnZXNXIC8gMztcbiAgICBjb25zdCBjeSA9IGFyZWEueSArIGFyZWEuaCAqIDAuNTQ7XG4gICAgY29uc3QgZGlhbFIgPSBNYXRoLm1pbihjb2xXICogMC4zNCwgYXJlYS5oICogMC4zNiwgNDYpO1xuXG4gICAgY29uc3QgcE5vcm0gPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCB0aGlzLnNpbS5wcmVzc3VyZSAvIDEwMCkpO1xuICAgIGNvbnN0IGlzQ3JpdGljYWwgPSB0aGlzLnNpbS5jbG9nQWN0aXZlIHx8IHBOb3JtID4gMC43MjtcbiAgICBjb25zdCBwdWxzZSA9IDAuNSArIDAuNSAqIE1hdGguc2luKHRoaXMuc2ltLmVsYXBzZWQgKiAxNik7XG5cbiAgICBjb25zdCBnYXVnZXMgPSBbXG4gICAgICB7XG4gICAgICAgIHRpdGxlOiBgSU5QVVQgJHttLmlucHV0UmF0ZUxhYmVsfWAsXG4gICAgICAgIHZhbFRleHQ6IG0uaW5wdXRSYXRlLnRvRml4ZWQoMSksXG4gICAgICAgIHVuaXQ6IG0uaW5wdXRSYXRlVW5pdCxcbiAgICAgICAgbm9ybTogbS5pbnB1dFJhdGUgLyBNYXRoLm1heCgwLjEsIGRlZi5tYXhJbnB1dFJhdGUpLFxuICAgICAgICBjb2xvcjogMHhmNTllMGIsXG4gICAgICAgIHRleHRDb2xvcjogJyNmYmJmMjQnLFxuICAgICAgICBkYW5nZXI6IGZhbHNlLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgdGl0bGU6IGBMSVZFICR7bS5vdXRwdXRSYXRlTGFiZWx9YCxcbiAgICAgICAgdmFsVGV4dDogbS5vdXRwdXRSYXRlLnRvRml4ZWQoMiksXG4gICAgICAgIHVuaXQ6IG0ub3V0cHV0UmF0ZVVuaXQsXG4gICAgICAgIG5vcm06IE1hdGgubWluKDEsIE1hdGguYWJzKG0ub3V0cHV0UmF0ZSkgLyBkZWYubWF4T3V0cHV0R2F1Z2UpLFxuICAgICAgICBjb2xvcjogMHgyMmQzZWUsXG4gICAgICAgIHRleHRDb2xvcjogJyM2N2U4ZjknLFxuICAgICAgICBkYW5nZXI6IGZhbHNlLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgdGl0bGU6IHRoaXMuc2ltLmNsb2dBY3RpdmUgPyAnQ0xPRyBQUkVTU1VSRSEnIDogJ1BJUEUgUFJFU1NVUkUnLFxuICAgICAgICB2YWxUZXh0OiBgJHtNYXRoLnJvdW5kKHRoaXMuc2ltLnByZXNzdXJlKX0lYCxcbiAgICAgICAgdW5pdDogdGhpcy5zaW0uY2xvZ0FjdGl2ZSA/ICdDUklUSUNBTCcgOiAnTk9NSU5BTCcsXG4gICAgICAgIG5vcm06IHBOb3JtLFxuICAgICAgICBjb2xvcjogaXNDcml0aWNhbCA/IDB4ZWY0NDQ0IDogcE5vcm0gPiAwLjUgPyAweGY1OWUwYiA6IDB4MTBiOTgxLFxuICAgICAgICB0ZXh0Q29sb3I6IGlzQ3JpdGljYWwgPyAocHVsc2UgPiAwLjUgPyAnI2ZlY2FjYScgOiAnI2VmNDQ0NCcpIDogJyMzNGQzOTknLFxuICAgICAgICBkYW5nZXI6IGlzQ3JpdGljYWwsXG4gICAgICB9LFxuICAgIF07XG5cbiAgICBnYXVnZXMuZm9yRWFjaCgoZywgaWR4KSA9PiB7XG4gICAgICBjb25zdCBneCA9IGFyZWEueCArIGNvbFcgKiAoaWR4ICsgMC41KTtcbiAgICAgIGlmIChpZHggPT09IDIpIHtcbiAgICAgICAgdGhpcy5wcmVzc3VyZUdhdWdlUG9zID0geyB4OiBneCwgeTogY3kgfTtcbiAgICAgIH1cblxuICAgICAgLy8gRGFuZ2VyIHB1bHNpbmcgZ2xvdyBwbGF0ZSBiZWhpbmQgcHJlc3N1cmUgZ2F1Z2VcbiAgICAgIGlmIChnLmRhbmdlcikge1xuICAgICAgICB0aGlzLmdmeC5maWxsU3R5bGUoMHhlZjQ0NDQsIDAuMTYgKyBwdWxzZSAqIDAuMjIpO1xuICAgICAgICB0aGlzLmdmeC5maWxsUm91bmRlZFJlY3QoZ3ggLSBjb2xXICogMC40NSwgYXJlYS55ICsgNiwgY29sVyAqIDAuOSwgYXJlYS5oIC0gMTIsIDEwKTtcbiAgICAgICAgdGhpcy5nZngubGluZVN0eWxlKDIsIDB4Zjg3MTcxLCAwLjU1ICsgcHVsc2UgKiAwLjQpO1xuICAgICAgICB0aGlzLmdmeC5zdHJva2VSb3VuZGVkUmVjdChneCAtIGNvbFcgKiAwLjQ1LCBhcmVhLnkgKyA2LCBjb2xXICogMC45LCBhcmVhLmggLSAxMiwgMTApO1xuICAgICAgfVxuXG4gICAgICAvLyBBcmMgdHJhY2sgKDIxMCBkZWcgdG8gLTMwIGRlZylcbiAgICAgIGNvbnN0IHN0YXJ0RGVnID0gMTQ1O1xuICAgICAgY29uc3QgZW5kRGVnID0gMzk1O1xuICAgICAgY29uc3Qgc3dlZXBSYWQgPSBQaGFzZXIuTWF0aC5EZWdUb1JhZChlbmREZWcgLSBzdGFydERlZyk7XG4gICAgICBjb25zdCBzdGFydFJhZCA9IFBoYXNlci5NYXRoLkRlZ1RvUmFkKHN0YXJ0RGVnKTtcblxuICAgICAgdGhpcy5nZngubGluZVN0eWxlKDYsIDB4MTYyYjQ3LCAwLjk1KTtcbiAgICAgIHRoaXMuZ2Z4LmJlZ2luUGF0aCgpO1xuICAgICAgdGhpcy5nZnguYXJjKGd4LCBjeSArIDQsIGRpYWxSLCBzdGFydFJhZCwgc3RhcnRSYWQgKyBzd2VlcFJhZCwgZmFsc2UpO1xuICAgICAgdGhpcy5nZnguc3Ryb2tlUGF0aCgpO1xuXG4gICAgICAvLyBBY3RpdmUgZmlsbGVkIGFyY1xuICAgICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWF4KDAuMDEsIE1hdGgubWluKDEsIGcubm9ybSkpO1xuICAgICAgdGhpcy5nZngubGluZVN0eWxlKDYsIGcuY29sb3IsIDAuOTUpO1xuICAgICAgdGhpcy5nZnguYmVnaW5QYXRoKCk7XG4gICAgICB0aGlzLmdmeC5hcmMoZ3gsIGN5ICsgNCwgZGlhbFIsIHN0YXJ0UmFkLCBzdGFydFJhZCArIHN3ZWVwUmFkICogY2xhbXBlZCwgZmFsc2UpO1xuICAgICAgdGhpcy5nZnguc3Ryb2tlUGF0aCgpO1xuXG4gICAgICAvLyBOZWVkbGVcbiAgICAgIGNvbnN0IG5lZWRsZUFuZyA9IHN0YXJ0UmFkICsgc3dlZXBSYWQgKiBjbGFtcGVkO1xuICAgICAgdGhpcy5vdmVybGF5R2Z4LmxpbmVTdHlsZSgyLjUsIDB4ZmZmZmZmLCAwLjkyKTtcbiAgICAgIHRoaXMub3ZlcmxheUdmeC5iZWdpblBhdGgoKTtcbiAgICAgIHRoaXMub3ZlcmxheUdmeC5tb3ZlVG8oZ3gsIGN5ICsgNCk7XG4gICAgICB0aGlzLm92ZXJsYXlHZngubGluZVRvKFxuICAgICAgICBneCArIE1hdGguY29zKG5lZWRsZUFuZykgKiAoZGlhbFIgLSA1KSxcbiAgICAgICAgY3kgKyA0ICsgTWF0aC5zaW4obmVlZGxlQW5nKSAqIChkaWFsUiAtIDUpXG4gICAgICApO1xuICAgICAgdGhpcy5vdmVybGF5R2Z4LnN0cm9rZVBhdGgoKTtcblxuICAgICAgY29uc3QgdCA9IHRoaXMuZ2F1Z2VUZXh0c1tpZHhdO1xuICAgICAgdC50aXRsZVxuICAgICAgICAuc2V0VGV4dChnLnRpdGxlKVxuICAgICAgICAuc2V0Q29sb3IoZy5kYW5nZXIgPyAnI2ZjYTVhNScgOiAnIzk0YzVlOCcpXG4gICAgICAgIC5zZXRQb3NpdGlvbihneCwgYXJlYS55ICsgMTYpO1xuICAgICAgdC52YWx1ZVxuICAgICAgICAuc2V0VGV4dChnLnZhbFRleHQpXG4gICAgICAgIC5zZXRDb2xvcihnLnRleHRDb2xvcilcbiAgICAgICAgLnNldEZvbnRTaXplKGFyZWEuaCA8IDExMCA/ICcxNHB4JyA6ICcxOHB4JylcbiAgICAgICAgLnNldFBvc2l0aW9uKGd4LCBjeSArIDIwKTtcbiAgICAgIHQudW5pdFxuICAgICAgICAuc2V0VGV4dChnLnVuaXQpXG4gICAgICAgIC5zZXRDb2xvcihnLmRhbmdlciA/ICcjZjg3MTcxJyA6ICcjN2FhNWM0JylcbiAgICAgICAgLnNldFBvc2l0aW9uKGd4LCBhcmVhLnkgKyBhcmVhLmggLSAxMyk7XG4gICAgfSk7XG5cbiAgICAvLyBMaXZlIGRlcml2YXRpdmUgdHJlbmQgc3BhcmtsaW5lIG9uIHJpZ2h0IG9mIGdhdWdlIGRlY2tcbiAgICBpZiAoc2hvd1NwYXJrbGluZSkge1xuICAgICAgY29uc3Qgc3ggPSBhcmVhLnggKyBnYXVnZXNXICsgNjtcbiAgICAgIGNvbnN0IHN5ID0gYXJlYS55ICsgMjY7XG4gICAgICBjb25zdCBzdyA9IHNwYXJrVyAtIDE0O1xuICAgICAgY29uc3Qgc2ggPSBhcmVhLmggLSAzODtcblxuICAgICAgdGhpcy5nZnguZmlsbFN0eWxlKDB4MDQwZDFhLCAwLjg1KTtcbiAgICAgIHRoaXMuZ2Z4LmZpbGxSb3VuZGVkUmVjdChzeCwgc3ksIHN3LCBzaCwgOCk7XG4gICAgICB0aGlzLmdmeC5saW5lU3R5bGUoMSwgMHgzOGJkZjgsIDAuMyk7XG4gICAgICB0aGlzLmdmeC5zdHJva2VSb3VuZGVkUmVjdChzeCwgc3ksIHN3LCBzaCwgOCk7XG5cbiAgICAgIHRoaXMuZGltTGFiZWxzLnNwYXJrbGluZVRpdGxlXG4gICAgICAgIC5zZXRUZXh0KGAke20ub3V0cHV0UmF0ZUxhYmVsfSBUUkVORGApXG4gICAgICAgIC5zZXRQb3NpdGlvbihzeCArIHN3IC8gMiwgYXJlYS55ICsgMTQpXG4gICAgICAgIC5zZXRWaXNpYmxlKHRydWUpO1xuXG4gICAgICBjb25zdCBoaXN0ID0gdGhpcy5zaW0ucmF0ZUhpc3Rvcnk7XG4gICAgICBpZiAoaGlzdC5sZW5ndGggPiAxKSB7XG4gICAgICAgIGNvbnN0IG1heFZhbCA9IE1hdGgubWF4KGRlZi5tYXhPdXRwdXRHYXVnZSAqIDAuNSwgLi4uaGlzdCk7XG4gICAgICAgIHRoaXMub3ZlcmxheUdmeC5saW5lU3R5bGUoMi4yLCAweDIyZDNlZSwgMC45NSk7XG4gICAgICAgIHRoaXMub3ZlcmxheUdmeC5iZWdpblBhdGgoKTtcbiAgICAgICAgaGlzdC5mb3JFYWNoKCh2LCBpKSA9PiB7XG4gICAgICAgICAgY29uc3QgcHggPSBzeCArIDYgKyAoaSAvIChoaXN0Lmxlbmd0aCAtIDEpKSAqIChzdyAtIDEyKTtcbiAgICAgICAgICBjb25zdCBweSA9IHN5ICsgc2ggLSA2IC0gKE1hdGgubWluKG1heFZhbCwgdikgLyBtYXhWYWwpICogKHNoIC0gMTIpO1xuICAgICAgICAgIGlmIChpID09PSAwKSB0aGlzLm92ZXJsYXlHZngubW92ZVRvKHB4LCBweSk7XG4gICAgICAgICAgZWxzZSB0aGlzLm92ZXJsYXlHZngubGluZVRvKHB4LCBweSk7XG4gICAgICAgIH0pO1xuICAgICAgICB0aGlzLm92ZXJsYXlHZnguc3Ryb2tlUGF0aCgpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmRpbUxhYmVscy5zcGFya2xpbmVUaXRsZS5zZXRWaXNpYmxlKGZhbHNlKTtcbiAgICB9XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7IFNjZW5hcmlvRGVmaW5pdGlvbiwgU2NlbmFyaW9JZCwgU2NlbmFyaW9NZXRyaWNzIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBDT05FX1JBRElVUyA9IDQuMDsgLy8gUiA9IDQgbVxuZXhwb3J0IGNvbnN0IENPTkVfSEVJR0hUID0gOC4wOyAvLyBIID0gOCBtIChyID0gMC41IGgpXG5leHBvcnQgY29uc3QgUklQUExFX01BWF9SID0gNy41OyAvLyBtXG5leHBvcnQgY29uc3QgTEFEREVSX0xFTkdUSCA9IDEwLjA7IC8vIEwgPSAxMCBtXG5cbmV4cG9ydCBjb25zdCBTQ0VOQVJJT1M6IFJlY29yZDxTY2VuYXJpb0lkLCBTY2VuYXJpb0RlZmluaXRpb24+ID0ge1xuICBjb25lOiB7XG4gICAgaWQ6ICdjb25lJyxcbiAgICBuYW1lOiAnQ29uaWNhbCBXYXRlciBUYW5rJyxcbiAgICBzaG9ydE5hbWU6ICdDb25pY2FsIFRhbmsnLFxuICAgIGNvbnN0YW50c0xhYmVsOiAnUiA9IDQuMCBtLCBIID0gOC4wIG0gKHIgPSBcdTAwQkRoKScsXG4gICAgaW5wdXRMYWJlbDogJ1ZhbHZlIGRWL2R0JyxcbiAgICBpbnB1dFVuaXQ6ICdtXHUwMEIzL3MnLFxuICAgIG91dHB1dExhYmVsOiAnZGgvZHQnLFxuICAgIG91dHB1dFVuaXQ6ICdtL3MnLFxuICAgIG1pbklucHV0UmF0ZTogMCxcbiAgICBtYXhJbnB1dFJhdGU6IDEyLFxuICAgIGRlZmF1bHRJbnB1dFJhdGU6IDYuMCxcbiAgICBpbnB1dFN0ZXA6IDAuNSxcbiAgICBtYXhPdXRwdXRHYXVnZTogMS42LFxuICAgIHN0ZXAxT3B0aW9uczogW1xuICAgICAge1xuICAgICAgICBpZDogJ2NvbmUtczEtYScsXG4gICAgICAgIGxhYmVsOiAnViA9ICgxLzMpXHUwM0Mwclx1MDBCMmgsIHIgPSBcdTAwQkRoIFx1MjFEMiBWID0gKFx1MDNDMC8xMiloXHUwMEIzJyxcbiAgICAgICAgaXNDb3JyZWN0OiB0cnVlLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjb25lLXMxLWInLFxuICAgICAgICBsYWJlbDogJ1YgPSBcdTAzQzByXHUwMEIyaCwgciA9IDJoIFx1MjFEMiBWID0gNFx1MDNDMGhcdTAwQjMnLFxuICAgICAgICBpc0NvcnJlY3Q6IGZhbHNlLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjb25lLXMxLWMnLFxuICAgICAgICBsYWJlbDogJ1YgPSAoMS8zKVx1MDNDMFJcdTAwQjJoIFx1MjFEMiBWID0gKDE2XHUwM0MwLzMpaCcsXG4gICAgICAgIGlzQ29ycmVjdDogZmFsc2UsXG4gICAgICB9LFxuICAgIF0sXG4gICAgc3RlcDJPcHRpb25zOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnY29uZS1zMi1hJyxcbiAgICAgICAgbGFiZWw6ICdkVi9kdCA9IChcdTAzQzAvNCloXHUwMEIyXHUwMEI3ZGgvZHQgXHUyMUQyIGRoL2R0ID0gKDQvXHUwM0MwaFx1MDBCMilcdTAwQjdkVi9kdCcsXG4gICAgICAgIGlzQ29ycmVjdDogdHJ1ZSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnY29uZS1zMi1iJyxcbiAgICAgICAgbGFiZWw6ICdkVi9kdCA9IChcdTAzQzAvMTIpaFx1MDBCMlx1MDBCN2RoL2R0IFx1MjFEMiBkaC9kdCA9ICgxMi9cdTAzQzBoXHUwMEIyKVx1MDBCN2RWL2R0JyxcbiAgICAgICAgaXNDb3JyZWN0OiBmYWxzZSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnY29uZS1zMi1jJyxcbiAgICAgICAgbGFiZWw6ICdkVi9kdCA9IChcdTAzQzAvNCloXHUwMEI3ZGgvZHQgXHUyMUQyIGRoL2R0ID0gKDQvXHUwM0MwaClcdTAwQjdkVi9kdCcsXG4gICAgICAgIGlzQ29ycmVjdDogZmFsc2UsXG4gICAgICB9LFxuICAgIF0sXG4gICAgZm9ybWF0U25hcHNob3Q6IChtOiBTY2VuYXJpb01ldHJpY3MpID0+XG4gICAgICBgUiA9IDQgbSwgSCA9IDggbSAgfCAgaCA9IDxzdHJvbmc+JHttLnByaW1hcnlWYWwudG9GaXhlZCgyKX0gbTwvc3Ryb25nPiwgciA9IDxzdHJvbmc+JHttLnNlY29uZGFyeVZhbC50b0ZpeGVkKDIpfSBtPC9zdHJvbmc+PGJyLz5gICtcbiAgICAgIGBMaXZlIElucHV0OiBkVi9kdCA9IDxzdHJvbmc+JHttLmlucHV0UmF0ZS50b0ZpeGVkKDEpfSBtXHUwMEIzL3M8L3N0cm9uZz5gLFxuICAgIGZvcm1hdEhpbnQ6IChtOiBTY2VuYXJpb01ldHJpY3MpID0+IHtcbiAgICAgIGNvbnN0IGggPSBtLnByaW1hcnlWYWw7XG4gICAgICBjb25zdCBkZW5vbSA9IE1hdGguUEkgKiBoICogaDtcbiAgICAgIHJldHVybiBgZGgvZHQgPSAoNCBcdTAwQjcgZFYvZHQpIC8gKFx1MDNDMCBcdTAwQjcgaFx1MDBCMikgPSAoNCBcdTAwRDcgJHttLmlucHV0UmF0ZS50b0ZpeGVkKDEpfSkgLyAoXHUwM0MwIFx1MDBENyAke2gudG9GaXhlZCgyKX1cdTAwQjIpIFx1MjI0OCAkeyg0ICogbS5pbnB1dFJhdGUgLyBkZW5vbSkudG9GaXhlZCgzKX0gbS9zYDtcbiAgICB9LFxuICB9LFxuXG4gIHJpcHBsZToge1xuICAgIGlkOiAncmlwcGxlJyxcbiAgICBuYW1lOiAnRXhwYW5kaW5nIFJpcHBsZXMgQmFzaW4nLFxuICAgIHNob3J0TmFtZTogJ1JpcHBsZXMnLFxuICAgIGNvbnN0YW50c0xhYmVsOiAnQ2lyY3VsYXIgV2F2ZTogQSA9IFx1MDNDMHJcdTAwQjInLFxuICAgIGlucHV0TGFiZWw6ICdQdWxzZSBkci9kdCcsXG4gICAgaW5wdXRVbml0OiAnbS9zJyxcbiAgICBvdXRwdXRMYWJlbDogJ2RBL2R0JyxcbiAgICBvdXRwdXRVbml0OiAnbVx1MDBCMi9zJyxcbiAgICBtaW5JbnB1dFJhdGU6IDAsXG4gICAgbWF4SW5wdXRSYXRlOiA0LjAsXG4gICAgZGVmYXVsdElucHV0UmF0ZTogMS4yLFxuICAgIGlucHV0U3RlcDogMC4yLFxuICAgIG1heE91dHB1dEdhdWdlOiAxMjAsXG4gICAgc3RlcDFPcHRpb25zOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAncmlwLXMxLWEnLFxuICAgICAgICBsYWJlbDogJ0EgPSBcdTAzQzByXHUwMEIyICAoYXJlYSBvZiBleHBhbmRpbmcgY2lyY3VsYXIgcmlwcGxlKScsXG4gICAgICAgIGlzQ29ycmVjdDogdHJ1ZSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAncmlwLXMxLWInLFxuICAgICAgICBsYWJlbDogJ0EgPSAyXHUwM0MwciAgKGNpcmN1bWZlcmVuY2UgbGluayknLFxuICAgICAgICBpc0NvcnJlY3Q6IGZhbHNlLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdyaXAtczEtYycsXG4gICAgICAgIGxhYmVsOiAnQSA9ICg0LzMpXHUwM0Mwclx1MDBCMyAgKHNwaGVyaWNhbCB2b2x1bWUpJyxcbiAgICAgICAgaXNDb3JyZWN0OiBmYWxzZSxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBzdGVwMk9wdGlvbnM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdyaXAtczItYScsXG4gICAgICAgIGxhYmVsOiAnZEEvZHQgPSAyXHUwM0MwciBcdTAwQjcgZHIvZHQnLFxuICAgICAgICBpc0NvcnJlY3Q6IHRydWUsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ3JpcC1zMi1iJyxcbiAgICAgICAgbGFiZWw6ICdkQS9kdCA9IFx1MDNDMHJcdTAwQjIgXHUwMEI3IGRyL2R0JyxcbiAgICAgICAgaXNDb3JyZWN0OiBmYWxzZSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAncmlwLXMyLWMnLFxuICAgICAgICBsYWJlbDogJ2RBL2R0ID0gXHUwM0MwIFx1MDBCNyAoZHIvZHQpXHUwMEIyJyxcbiAgICAgICAgaXNDb3JyZWN0OiBmYWxzZSxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBmb3JtYXRTbmFwc2hvdDogKG06IFNjZW5hcmlvTWV0cmljcykgPT5cbiAgICAgIGBSYWRpdXM6IHIgPSA8c3Ryb25nPiR7bS5wcmltYXJ5VmFsLnRvRml4ZWQoMil9IG08L3N0cm9uZz4gIHwgIEFyZWE6IEEgPSA8c3Ryb25nPiR7bS5zZWNvbmRhcnlWYWwudG9GaXhlZCgxKX0gbVx1MDBCMjwvc3Ryb25nPjxici8+YCArXG4gICAgICBgTGl2ZSBJbnB1dDogZHIvZHQgPSA8c3Ryb25nPiR7bS5pbnB1dFJhdGUudG9GaXhlZCgxKX0gbS9zPC9zdHJvbmc+YCxcbiAgICBmb3JtYXRIaW50OiAobTogU2NlbmFyaW9NZXRyaWNzKSA9PlxuICAgICAgYGRBL2R0ID0gMlx1MDNDMCBcdTAwQjcgciBcdTAwQjcgKGRyL2R0KSA9IDJcdTAzQzAgXHUwMEQ3ICR7bS5wcmltYXJ5VmFsLnRvRml4ZWQoMil9IFx1MDBENyAke20uaW5wdXRSYXRlLnRvRml4ZWQoMSl9IFx1MjI0OCAkeygyICogTWF0aC5QSSAqIG0ucHJpbWFyeVZhbCAqIG0uaW5wdXRSYXRlKS50b0ZpeGVkKDIpfSBtXHUwMEIyL3NgLFxuICB9LFxuXG4gIGxhZGRlcjoge1xuICAgIGlkOiAnbGFkZGVyJyxcbiAgICBuYW1lOiAnU2xpZGluZyBIeWRyYXVsaWMgTGFkZGVyJyxcbiAgICBzaG9ydE5hbWU6ICdTbGlkaW5nIExhZGRlcicsXG4gICAgY29uc3RhbnRzTGFiZWw6ICdGaXhlZCBCZWFtOiBMID0gMTAuMCBtJyxcbiAgICBpbnB1dExhYmVsOiAnQWN0dWF0b3IgZHgvZHQnLFxuICAgIGlucHV0VW5pdDogJ20vcycsXG4gICAgb3V0cHV0TGFiZWw6ICdkeS9kdCcsXG4gICAgb3V0cHV0VW5pdDogJ20vcycsXG4gICAgbWluSW5wdXRSYXRlOiAwLFxuICAgIG1heElucHV0UmF0ZTogMy4wLFxuICAgIGRlZmF1bHRJbnB1dFJhdGU6IDEuMixcbiAgICBpbnB1dFN0ZXA6IDAuMixcbiAgICBtYXhPdXRwdXRHYXVnZTogNi4wLFxuICAgIHN0ZXAxT3B0aW9uczogW1xuICAgICAge1xuICAgICAgICBpZDogJ2xhZC1zMS1hJyxcbiAgICAgICAgbGFiZWw6ICd4XHUwMEIyICsgeVx1MDBCMiA9IExcdTAwQjIgPSAxMDAgIChQeXRoYWdvcmVhbiBjb25zdHJhaW50KScsXG4gICAgICAgIGlzQ29ycmVjdDogdHJ1ZSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnbGFkLXMxLWInLFxuICAgICAgICBsYWJlbDogJ3ggKyB5ID0gTCA9IDEwICAobGluZWFyIHN1bSknLFxuICAgICAgICBpc0NvcnJlY3Q6IGZhbHNlLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdsYWQtczEtYycsXG4gICAgICAgIGxhYmVsOiAneCBcdTAwQjcgeSA9IExcdTAwQjIgPSAxMDAgIChjb25zdGFudCBhcmVhKScsXG4gICAgICAgIGlzQ29ycmVjdDogZmFsc2UsXG4gICAgICB9LFxuICAgIF0sXG4gICAgc3RlcDJPcHRpb25zOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnbGFkLXMyLWEnLFxuICAgICAgICBsYWJlbDogJzJ4XHUwMEI3ZHgvZHQgKyAyeVx1MDBCN2R5L2R0ID0gMCAgXHUyMUQyICBkeS9kdCA9IFx1MjIxMih4L3kpXHUwMEI3ZHgvZHQnLFxuICAgICAgICBpc0NvcnJlY3Q6IHRydWUsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2xhZC1zMi1iJyxcbiAgICAgICAgbGFiZWw6ICdkeC9kdCArIGR5L2R0ID0gMCAgXHUyMUQyICBkeS9kdCA9IFx1MjIxMmR4L2R0JyxcbiAgICAgICAgaXNDb3JyZWN0OiBmYWxzZSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnbGFkLXMyLWMnLFxuICAgICAgICBsYWJlbDogJ2R5L2R0ID0gKyh5L3gpXHUwMEI3ZHgvZHQnLFxuICAgICAgICBpc0NvcnJlY3Q6IGZhbHNlLFxuICAgICAgfSxcbiAgICBdLFxuICAgIGZvcm1hdFNuYXBzaG90OiAobTogU2NlbmFyaW9NZXRyaWNzKSA9PlxuICAgICAgYEwgPSAxMCBtICB8ICBCYXNlIHggPSA8c3Ryb25nPiR7bS5wcmltYXJ5VmFsLnRvRml4ZWQoMil9IG08L3N0cm9uZz4sIFRvcCB5ID0gPHN0cm9uZz4ke20uc2Vjb25kYXJ5VmFsLnRvRml4ZWQoMil9IG08L3N0cm9uZz48YnIvPmAgK1xuICAgICAgYExpdmUgSW5wdXQ6IGR4L2R0ID0gPHN0cm9uZz4ke20uaW5wdXRSYXRlLnRvRml4ZWQoMSl9IG0vczwvc3Ryb25nPmAsXG4gICAgZm9ybWF0SGludDogKG06IFNjZW5hcmlvTWV0cmljcykgPT5cbiAgICAgIGBkeS9kdCA9IFx1MjIxMih4IC8geSkgXHUwMEI3IChkeC9kdCkgPSBcdTIyMTIoJHttLnByaW1hcnlWYWwudG9GaXhlZCgyKX0gLyAke20uc2Vjb25kYXJ5VmFsLnRvRml4ZWQoMil9KSBcdTAwRDcgJHttLmlucHV0UmF0ZS50b0ZpeGVkKDEpfSBcdTIyNDggJHsoLShtLnByaW1hcnlWYWwgLyBtLnNlY29uZGFyeVZhbCkgKiBtLmlucHV0UmF0ZSkudG9GaXhlZCgzKX0gbS9zYCxcbiAgfSxcbn07XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlTWV0cmljcyhcbiAgc2NlbmFyaW86IFNjZW5hcmlvSWQsXG4gIHN0YXRlVmFsOiBudW1iZXIsXG4gIGlucHV0UmF0ZTogbnVtYmVyXG4pOiBTY2VuYXJpb01ldHJpY3Mge1xuICBpZiAoc2NlbmFyaW8gPT09ICdjb25lJykge1xuICAgIGNvbnN0IGggPSBNYXRoLm1heCgwLjgsIE1hdGgubWluKENPTkVfSEVJR0hULCBzdGF0ZVZhbCkpO1xuICAgIGNvbnN0IHIgPSAoQ09ORV9SQURJVVMgLyBDT05FX0hFSUdIVCkgKiBoO1xuICAgIGNvbnN0IFYgPSAoTWF0aC5QSSAvIDEyKSAqIGggKiBoICogaDtcbiAgICBjb25zdCBkaGR0ID0gKDQgKiBpbnB1dFJhdGUpIC8gKE1hdGguUEkgKiBoICogaCk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHByaW1hcnlWYWw6IGgsXG4gICAgICBwcmltYXJ5TGFiZWw6ICdIZWlnaHQgaCcsXG4gICAgICBwcmltYXJ5VW5pdDogJ20nLFxuICAgICAgc2Vjb25kYXJ5VmFsOiByLFxuICAgICAgc2Vjb25kYXJ5TGFiZWw6ICdSYWRpdXMgcicsXG4gICAgICBzZWNvbmRhcnlVbml0OiAnbScsXG4gICAgICBleHRyYVZhbDogVixcbiAgICAgIGV4dHJhTGFiZWw6ICdWb2x1bWUgVicsXG4gICAgICBleHRyYVVuaXQ6ICdtXHUwMEIzJyxcbiAgICAgIGlucHV0UmF0ZSxcbiAgICAgIGlucHV0UmF0ZUxhYmVsOiAnZFYvZHQnLFxuICAgICAgaW5wdXRSYXRlVW5pdDogJ21cdTAwQjMvcycsXG4gICAgICBvdXRwdXRSYXRlOiBkaGR0LFxuICAgICAgb3V0cHV0UmF0ZUxhYmVsOiAnZGgvZHQnLFxuICAgICAgb3V0cHV0UmF0ZVVuaXQ6ICdtL3MnLFxuICAgICAgcHJvZ3Jlc3M6IGggLyBDT05FX0hFSUdIVCxcbiAgICB9O1xuICB9XG5cbiAgaWYgKHNjZW5hcmlvID09PSAncmlwcGxlJykge1xuICAgIGNvbnN0IHIgPSBNYXRoLm1heCgwLjYsIE1hdGgubWluKFJJUFBMRV9NQVhfUiwgc3RhdGVWYWwpKTtcbiAgICBjb25zdCBBID0gTWF0aC5QSSAqIHIgKiByO1xuICAgIGNvbnN0IGRBZHQgPSAyICogTWF0aC5QSSAqIHIgKiBpbnB1dFJhdGU7XG4gICAgcmV0dXJuIHtcbiAgICAgIHByaW1hcnlWYWw6IHIsXG4gICAgICBwcmltYXJ5TGFiZWw6ICdSYWRpdXMgcicsXG4gICAgICBwcmltYXJ5VW5pdDogJ20nLFxuICAgICAgc2Vjb25kYXJ5VmFsOiBBLFxuICAgICAgc2Vjb25kYXJ5TGFiZWw6ICdBcmVhIEEnLFxuICAgICAgc2Vjb25kYXJ5VW5pdDogJ21cdTAwQjInLFxuICAgICAgZXh0cmFWYWw6IDIgKiBNYXRoLlBJICogcixcbiAgICAgIGV4dHJhTGFiZWw6ICdQZXJpbWV0ZXIgQycsXG4gICAgICBleHRyYVVuaXQ6ICdtJyxcbiAgICAgIGlucHV0UmF0ZSxcbiAgICAgIGlucHV0UmF0ZUxhYmVsOiAnZHIvZHQnLFxuICAgICAgaW5wdXRSYXRlVW5pdDogJ20vcycsXG4gICAgICBvdXRwdXRSYXRlOiBkQWR0LFxuICAgICAgb3V0cHV0UmF0ZUxhYmVsOiAnZEEvZHQnLFxuICAgICAgb3V0cHV0UmF0ZVVuaXQ6ICdtXHUwMEIyL3MnLFxuICAgICAgcHJvZ3Jlc3M6IHIgLyBSSVBQTEVfTUFYX1IsXG4gICAgfTtcbiAgfVxuXG4gIC8vIGxhZGRlclxuICBjb25zdCB4ID0gTWF0aC5tYXgoMS41LCBNYXRoLm1pbig5LjQsIHN0YXRlVmFsKSk7XG4gIGNvbnN0IHkgPSBNYXRoLnNxcnQoTWF0aC5tYXgoMC4yNSwgTEFEREVSX0xFTkdUSCAqIExBRERFUl9MRU5HVEggLSB4ICogeCkpO1xuICBjb25zdCBkeWR0ID0gLSh4IC8geSkgKiBpbnB1dFJhdGU7XG4gIHJldHVybiB7XG4gICAgcHJpbWFyeVZhbDogeCxcbiAgICBwcmltYXJ5TGFiZWw6ICdCYXNlIHgnLFxuICAgIHByaW1hcnlVbml0OiAnbScsXG4gICAgc2Vjb25kYXJ5VmFsOiB5LFxuICAgIHNlY29uZGFyeUxhYmVsOiAnVG9wIHknLFxuICAgIHNlY29uZGFyeVVuaXQ6ICdtJyxcbiAgICBleHRyYVZhbDogTEFEREVSX0xFTkdUSCxcbiAgICBleHRyYUxhYmVsOiAnQmVhbSBMJyxcbiAgICBleHRyYVVuaXQ6ICdtJyxcbiAgICBpbnB1dFJhdGUsXG4gICAgaW5wdXRSYXRlTGFiZWw6ICdkeC9kdCcsXG4gICAgaW5wdXRSYXRlVW5pdDogJ20vcycsXG4gICAgb3V0cHV0UmF0ZTogZHlkdCxcbiAgICBvdXRwdXRSYXRlTGFiZWw6ICdkeS9kdCcsXG4gICAgb3V0cHV0UmF0ZVVuaXQ6ICdtL3MnLFxuICAgIHByb2dyZXNzOiAoeCAtIDEuNSkgLyAoOS40IC0gMS41KSxcbiAgfTtcbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmZ1bmN0aW9uIG1ha2VEaXN0b3J0aW9uQ3VydmUoYW1vdW50OiBudW1iZXIpOiBGbG9hdDMyQXJyYXk8QXJyYXlCdWZmZXI+IHtcbiAgY29uc3Qgc2FtcGxlcyA9IDI1NjtcbiAgY29uc3QgY3VydmUgPSBuZXcgRmxvYXQzMkFycmF5KG5ldyBBcnJheUJ1ZmZlcihzYW1wbGVzICogNCkpO1xuICBjb25zdCBrID0gTWF0aC5tYXgoMSwgYW1vdW50KTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBzYW1wbGVzOyBpKyspIHtcbiAgICBjb25zdCB4ID0gKGkgKiAyKSAvIHNhbXBsZXMgLSAxO1xuICAgIGN1cnZlW2ldID0gKCgzICsgaykgKiB4ICogMjAgKiAoTWF0aC5QSSAvIDE4MCkpIC8gKE1hdGguUEkgKyBrICogTWF0aC5hYnMoeCkpO1xuICB9XG4gIHJldHVybiBjdXJ2ZTtcbn1cblxuZXhwb3J0IGNsYXNzIExhYkF1ZGlvIHtcbiAgcHJpdmF0ZSBtYW5hZ2VyOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgdW5sb2NrZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ21Mb2FkZWQgPSBmYWxzZTtcblxuICAvLyBDb250aW51b3VzIGh5ZHJhdWxpY3MgJiBjbG9nIHJ1bWJsZSBub2Rlc1xuICBwcml2YXRlIGZsb3dHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGZsb3dGaWx0ZXI6IEJpcXVhZEZpbHRlck5vZGUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBydW1ibGVHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHJ1bWJsZU9zYzE6IE9zY2lsbGF0b3JOb2RlIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcnVtYmxlT3NjMjogT3NjaWxsYXRvck5vZGUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBydW1ibGVTaGFwZXI6IFdhdmVTaGFwZXJOb2RlIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcnVtYmxlRmlsdGVyOiBCaXF1YWRGaWx0ZXJOb2RlIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGFzdFZhbHZlQ2xpY2tBdCA9IDA7XG4gIHByaXZhdGUgbGFzdFNwYXJrQXQgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubWFuYWdlciA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4zNCxcbiAgICAgIHNmeFZvbHVtZTogMC43MixcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAnZmx1eF9mbG93X2xhYl9tdXRlJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogNDAsXG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgdW5sb2NrQW5kU3RhcnQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMudW5sb2NrZWQpIHJldHVybjtcbiAgICB0aGlzLnVubG9ja2VkID0gdHJ1ZTtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgdGhpcy5tYW5hZ2VyLnVubG9jaygpO1xuICAgICAgaWYgKCF0aGlzLmJnbUxvYWRlZCkge1xuICAgICAgICB0aGlzLmJnbUxvYWRlZCA9IHRydWU7XG4gICAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IHRoaXMubWFuYWdlci5sb2FkKHsgYmdtOiAnYXNzZXRzL2F1ZGlvL2xhYl9iZ20ubXAzJyB9KTtcbiAgICAgICAgaWYgKHJlcy5sb2FkZWQuaW5jbHVkZXMoJ2JnbScpKSB7XG4gICAgICAgICAgdGhpcy5tYW5hZ2VyLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjM0LCBmYWRlTXM6IDYwMCB9KTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgdGhpcy5pbml0Q29udGludW91c1N5bnRocygpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gSWdub3JlIGF1dG9wbGF5IGVycm9ycyBiZWZvcmUgZ2VzdHVyZVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaW5pdENvbnRpbnVvdXNTeW50aHMoKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tYW5hZ2VyLmNvbnRleHQ7XG4gICAgY29uc3Qgc2Z4QnVzID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIXNmeEJ1cyB8fCB0aGlzLmZsb3dHYWluKSByZXR1cm47XG5cbiAgICAvLyAxLiBDb250aW51b3VzIHdhdGVyIGZsb3cgbm9pc2UgYmVkXG4gICAgY29uc3QgYnVmZmVyU2l6ZSA9IGN0eC5zYW1wbGVSYXRlICogMjtcbiAgICBjb25zdCBub2lzZUJ1ZmZlciA9IGN0eC5jcmVhdGVCdWZmZXIoMSwgYnVmZmVyU2l6ZSwgY3R4LnNhbXBsZVJhdGUpO1xuICAgIGNvbnN0IGRhdGEgPSBub2lzZUJ1ZmZlci5nZXRDaGFubmVsRGF0YSgwKTtcbiAgICBsZXQgYjAgPSAwO1xuICAgIGxldCBiMSA9IDA7XG4gICAgbGV0IGIyID0gMDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGJ1ZmZlclNpemU7IGkrKykge1xuICAgICAgY29uc3Qgd2hpdGUgPSBNYXRoLnJhbmRvbSgpICogMiAtIDE7XG4gICAgICBiMCA9IDAuOTk3ICogYjAgKyB3aGl0ZSAqIDAuMDI5O1xuICAgICAgYjEgPSAwLjk4NSAqIGIxICsgd2hpdGUgKiAwLjAzMjtcbiAgICAgIGIyID0gMC45NTAgKiBiMiArIHdoaXRlICogMC4wNDg7XG4gICAgICBkYXRhW2ldID0gKGIwICsgYjEgKyBiMiArIHdoaXRlICogMC4xMikgKiAwLjQ1O1xuICAgIH1cblxuICAgIGNvbnN0IG5vaXNlU3JjID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgIG5vaXNlU3JjLmJ1ZmZlciA9IG5vaXNlQnVmZmVyO1xuICAgIG5vaXNlU3JjLmxvb3AgPSB0cnVlO1xuXG4gICAgdGhpcy5mbG93RmlsdGVyID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgIHRoaXMuZmxvd0ZpbHRlci50eXBlID0gJ2JhbmRwYXNzJztcbiAgICB0aGlzLmZsb3dGaWx0ZXIuZnJlcXVlbmN5LnZhbHVlID0gNTIwO1xuICAgIHRoaXMuZmxvd0ZpbHRlci5RLnZhbHVlID0gMS40O1xuXG4gICAgdGhpcy5mbG93R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgdGhpcy5mbG93R2Fpbi5nYWluLnZhbHVlID0gMC4wMDAxO1xuXG4gICAgbm9pc2VTcmMuY29ubmVjdCh0aGlzLmZsb3dGaWx0ZXIpO1xuICAgIHRoaXMuZmxvd0ZpbHRlci5jb25uZWN0KHRoaXMuZmxvd0dhaW4pO1xuICAgIHRoaXMuZmxvd0dhaW4uY29ubmVjdChzZnhCdXMpO1xuICAgIG5vaXNlU3JjLnN0YXJ0KCk7XG5cbiAgICAvLyAyLiBEZWVwIGRpc3RvcnRlZCBiYXNzIHJ1bWJsZSBmb3IgcGlwZSBjbG9ncyAmIHByZXNzdXJlIHNwaWtlc1xuICAgIHRoaXMucnVtYmxlT3NjMSA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgdGhpcy5ydW1ibGVPc2MxLnR5cGUgPSAnc2luZSc7XG4gICAgdGhpcy5ydW1ibGVPc2MxLmZyZXF1ZW5jeS52YWx1ZSA9IDQyO1xuXG4gICAgdGhpcy5ydW1ibGVPc2MyID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICB0aGlzLnJ1bWJsZU9zYzIudHlwZSA9ICdzYXd0b290aCc7XG4gICAgdGhpcy5ydW1ibGVPc2MyLmZyZXF1ZW5jeS52YWx1ZSA9IDU2O1xuXG4gICAgdGhpcy5ydW1ibGVTaGFwZXIgPSBjdHguY3JlYXRlV2F2ZVNoYXBlcigpO1xuICAgIHRoaXMucnVtYmxlU2hhcGVyLmN1cnZlID0gbWFrZURpc3RvcnRpb25DdXJ2ZSgyOCk7XG4gICAgdGhpcy5ydW1ibGVTaGFwZXIub3ZlcnNhbXBsZSA9ICcyeCc7XG5cbiAgICB0aGlzLnJ1bWJsZUZpbHRlciA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICB0aGlzLnJ1bWJsZUZpbHRlci50eXBlID0gJ2xvd3Bhc3MnO1xuICAgIHRoaXMucnVtYmxlRmlsdGVyLmZyZXF1ZW5jeS52YWx1ZSA9IDEzNTtcbiAgICB0aGlzLnJ1bWJsZUZpbHRlci5RLnZhbHVlID0gNC4yO1xuXG4gICAgdGhpcy5ydW1ibGVHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICB0aGlzLnJ1bWJsZUdhaW4uZ2Fpbi52YWx1ZSA9IDAuMDAwMTtcblxuICAgIHRoaXMucnVtYmxlT3NjMS5jb25uZWN0KHRoaXMucnVtYmxlU2hhcGVyKTtcbiAgICB0aGlzLnJ1bWJsZU9zYzIuY29ubmVjdCh0aGlzLnJ1bWJsZVNoYXBlcik7XG4gICAgdGhpcy5ydW1ibGVTaGFwZXIuY29ubmVjdCh0aGlzLnJ1bWJsZUZpbHRlcik7XG4gICAgdGhpcy5ydW1ibGVGaWx0ZXIuY29ubmVjdCh0aGlzLnJ1bWJsZUdhaW4pO1xuICAgIHRoaXMucnVtYmxlR2Fpbi5jb25uZWN0KHNmeEJ1cyk7XG5cbiAgICB0aGlzLnJ1bWJsZU9zYzEuc3RhcnQoKTtcbiAgICB0aGlzLnJ1bWJsZU9zYzIuc3RhcnQoKTtcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGVDb250aW51b3VzKFxuICAgIGlzUnVubmluZzogYm9vbGVhbixcbiAgICBub3JtYWxpemVkRmxvdzogbnVtYmVyLFxuICAgIHByZXNzdXJlUGN0OiBudW1iZXIsXG4gICAgY2xvZ0FjdGl2ZTogYm9vbGVhblxuICApOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1hbmFnZXIuY29udGV4dDtcbiAgICBpZiAoIWN0eCB8fCAhdGhpcy5mbG93R2FpbiB8fCAhdGhpcy5mbG93RmlsdGVyIHx8ICF0aGlzLnJ1bWJsZUdhaW4gfHwgIXRoaXMucnVtYmxlRmlsdGVyKSByZXR1cm47XG5cbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3QgdGFyZ2V0Rmxvd0dhaW4gPSBpc1J1bm5pbmcgJiYgbm9ybWFsaXplZEZsb3cgPiAwLjAyID8gMC4wMyArIG5vcm1hbGl6ZWRGbG93ICogMC4xMSA6IDAuMDAwMTtcbiAgICBjb25zdCB0YXJnZXRGbG93RnJlcSA9IDMyMCArIG5vcm1hbGl6ZWRGbG93ICogNjgwO1xuICAgIHRoaXMuZmxvd0dhaW4uZ2Fpbi5zZXRUYXJnZXRBdFRpbWUodGFyZ2V0Rmxvd0dhaW4sIG5vdywgMC4wOCk7XG4gICAgdGhpcy5mbG93RmlsdGVyLmZyZXF1ZW5jeS5zZXRUYXJnZXRBdFRpbWUodGFyZ2V0Rmxvd0ZyZXEsIG5vdywgMC4wOCk7XG5cbiAgICAvLyBEZWVwIGJhc3MgcnVtYmxlIHJpc2VzICYgZGlzdG9ydHMgZHVyaW5nIGNsb2dzIC8gaGlnaCBwcmVzc3VyZVxuICAgIGNvbnN0IHByZXNzdXJlTm9ybSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIHByZXNzdXJlUGN0IC8gMTAwKSk7XG4gICAgY29uc3QgY2xvZ0Jvb3N0ID0gY2xvZ0FjdGl2ZSA/IDEgOiAwLjM1O1xuICAgIGNvbnN0IHJ1bWJsZUxldmVsID1cbiAgICAgIGlzUnVubmluZyAmJiAoY2xvZ0FjdGl2ZSB8fCBwcmVzc3VyZU5vcm0gPiAwLjQ1KVxuICAgICAgICA/IE1hdGgubWluKDAuNDIsICgwLjA0ICsgcHJlc3N1cmVOb3JtICogcHJlc3N1cmVOb3JtICogMC4zOCkgKiBjbG9nQm9vc3QpXG4gICAgICAgIDogMC4wMDAxO1xuXG4gICAgdGhpcy5ydW1ibGVHYWluLmdhaW4uc2V0VGFyZ2V0QXRUaW1lKHJ1bWJsZUxldmVsLCBub3csIDAuMDcpO1xuICAgIHRoaXMucnVtYmxlRmlsdGVyLmZyZXF1ZW5jeS5zZXRUYXJnZXRBdFRpbWUoOTUgKyBwcmVzc3VyZU5vcm0gKiAyNDAsIG5vdywgMC4wNyk7XG5cbiAgICBpZiAodGhpcy5ydW1ibGVPc2MxICYmIHRoaXMucnVtYmxlT3NjMikge1xuICAgICAgdGhpcy5ydW1ibGVPc2MxLmZyZXF1ZW5jeS5zZXRUYXJnZXRBdFRpbWUoMzggKyBwcmVzc3VyZU5vcm0gKiAxOCwgbm93LCAwLjA4KTtcbiAgICAgIHRoaXMucnVtYmxlT3NjMi5mcmVxdWVuY3kuc2V0VGFyZ2V0QXRUaW1lKDUyICsgcHJlc3N1cmVOb3JtICogMjYsIG5vdywgMC4wOCk7XG4gICAgfVxuICAgIGlmICh0aGlzLnJ1bWJsZVNoYXBlciAmJiBjbG9nQWN0aXZlICYmIHByZXNzdXJlTm9ybSA+IDAuNjUpIHtcbiAgICAgIHRoaXMucnVtYmxlU2hhcGVyLmN1cnZlID0gbWFrZURpc3RvcnRpb25DdXJ2ZSgzMCArIHByZXNzdXJlTm9ybSAqIDkwKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgcGxheVZhbHZlQ2xpY2socGl0Y2hSYXRpbyA9IDAuNSk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMubWFuYWdlci5jb250ZXh0O1xuICAgIGNvbnN0IHNmeCA9IHRoaXMubWFuYWdlci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFzZngpIHJldHVybjtcbiAgICBjb25zdCBub3dNcyA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICAgIGlmIChub3dNcyAtIHRoaXMubGFzdFZhbHZlQ2xpY2tBdCA8IDQ1KSByZXR1cm47XG4gICAgdGhpcy5sYXN0VmFsdmVDbGlja0F0ID0gbm93TXM7XG5cbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICd0cmlhbmdsZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgzODAgKyBwaXRjaFJhdGlvICogMzQwLCBub3cpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgxNjAsIG5vdyArIDAuMDQ1KTtcblxuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjE0LCBub3cpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjA1KTtcblxuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChzZngpO1xuICAgIG9zYy5zdGFydChub3cpO1xuICAgIG9zYy5zdG9wKG5vdyArIDAuMDU1KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5U3BhcmsoKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tYW5hZ2VyLmNvbnRleHQ7XG4gICAgY29uc3Qgc2Z4ID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIXNmeCkgcmV0dXJuO1xuICAgIGNvbnN0IG5vd01zID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgaWYgKG5vd01zIC0gdGhpcy5sYXN0U3BhcmtBdCA8IDExMCkgcmV0dXJuO1xuICAgIHRoaXMubGFzdFNwYXJrQXQgPSBub3dNcztcblxuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBsZW4gPSBNYXRoLmZsb29yKGN0eC5zYW1wbGVSYXRlICogMC4wNik7XG4gICAgY29uc3QgYnVmID0gY3R4LmNyZWF0ZUJ1ZmZlcigxLCBsZW4sIGN0eC5zYW1wbGVSYXRlKTtcbiAgICBjb25zdCBjaCA9IGJ1Zi5nZXRDaGFubmVsRGF0YSgwKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxlbjsgaSsrKSB7XG4gICAgICBjaFtpXSA9IChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogTWF0aC5leHAoLWkgLyAobGVuICogMC4yNSkpO1xuICAgIH1cblxuICAgIGNvbnN0IHNyYyA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICBzcmMuYnVmZmVyID0gYnVmO1xuXG4gICAgY29uc3QgaHAgPSBjdHguY3JlYXRlQmlxdWFkRmlsdGVyKCk7XG4gICAgaHAudHlwZSA9ICdoaWdocGFzcyc7XG4gICAgaHAuZnJlcXVlbmN5LnZhbHVlID0gMjYwMDtcblxuICAgIGNvbnN0IGcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjI0LCBub3cpO1xuICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjA2KTtcblxuICAgIHNyYy5jb25uZWN0KGhwKTtcbiAgICBocC5jb25uZWN0KGcpO1xuICAgIGcuY29ubmVjdChzZngpO1xuICAgIHNyYy5zdGFydChub3cpO1xuICB9XG5cbiAgcHVibGljIHBsYXlDbG9nQWxlcnQoKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tYW5hZ2VyLmNvbnRleHQ7XG4gICAgY29uc3Qgc2Z4ID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIXNmeCkgcmV0dXJuO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBbMCwgMC4xNl0uZm9yRWFjaCgob2Zmc2V0KSA9PiB7XG4gICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBvc2MudHlwZSA9ICdzYXd0b290aCc7XG4gICAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDIyMCwgbm93ICsgb2Zmc2V0KTtcbiAgICAgIG9zYy5mcmVxdWVuY3kubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMTU1LCBub3cgKyBvZmZzZXQgKyAwLjEzKTtcbiAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjE4LCBub3cgKyBvZmZzZXQpO1xuICAgICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIG9mZnNldCArIDAuMTQpO1xuICAgICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3Qoc2Z4KTtcbiAgICAgIG9zYy5zdGFydChub3cgKyBvZmZzZXQpO1xuICAgICAgb3NjLnN0b3Aobm93ICsgb2Zmc2V0ICsgMC4xNSk7XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheVB1cmdlSGlzcygpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1hbmFnZXIuY29udGV4dDtcbiAgICBjb25zdCBzZnggPSB0aGlzLm1hbmFnZXIuc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhc2Z4KSByZXR1cm47XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IGxlbiA9IE1hdGguZmxvb3IoY3R4LnNhbXBsZVJhdGUgKiAwLjMyKTtcbiAgICBjb25zdCBidWYgPSBjdHguY3JlYXRlQnVmZmVyKDEsIGxlbiwgY3R4LnNhbXBsZVJhdGUpO1xuICAgIGNvbnN0IGNoID0gYnVmLmdldENoYW5uZWxEYXRhKDApO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgIGNoW2ldID0gKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBNYXRoLmV4cCgtaSAvIChsZW4gKiAwLjQpKTtcbiAgICB9XG4gICAgY29uc3Qgc3JjID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgIHNyYy5idWZmZXIgPSBidWY7XG4gICAgY29uc3QgYnAgPSBjdHguY3JlYXRlQmlxdWFkRmlsdGVyKCk7XG4gICAgYnAudHlwZSA9ICdiYW5kcGFzcyc7XG4gICAgYnAuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDE4MDAsIG5vdyk7XG4gICAgYnAuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoNDIwLCBub3cgKyAwLjMpO1xuICAgIGNvbnN0IGcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjI2LCBub3cpO1xuICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjMyKTtcbiAgICBzcmMuY29ubmVjdChicCk7XG4gICAgYnAuY29ubmVjdChnKTtcbiAgICBnLmNvbm5lY3Qoc2Z4KTtcbiAgICBzcmMuc3RhcnQobm93KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5UHJlZGljdGlvbkNoaW1lKHRpZXI6ICdleGFjdCcgfCAnY2xvc2UnIHwgJ21pc3MnKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tYW5hZ2VyLmNvbnRleHQ7XG4gICAgY29uc3Qgc2Z4ID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIXNmeCkgcmV0dXJuO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIGNvbnN0IG5vdGVzID1cbiAgICAgIHRpZXIgPT09ICdleGFjdCdcbiAgICAgICAgPyBbNTIzLjI1LCA2NTkuMjUsIDc4My45OSwgMTA0Ni41XVxuICAgICAgICA6IHRpZXIgPT09ICdjbG9zZSdcbiAgICAgICAgICA/IFs0NDAsIDU1NC4zNywgNjU5LjI1XVxuICAgICAgICAgIDogWzIyMCwgMTc0LjYxXTtcblxuICAgIG5vdGVzLmZvckVhY2goKGZyZXEsIGlkeCkgPT4ge1xuICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIGNvbnN0IGcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgb3NjLnR5cGUgPSB0aWVyID09PSAnbWlzcycgPyAnc2F3dG9vdGgnIDogJ3NpbmUnO1xuICAgICAgY29uc3QgdDAgPSBub3cgKyBpZHggKiAwLjA3NTtcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZnJlcSwgdDApO1xuICAgICAgZy5nYWluLnNldFZhbHVlQXRUaW1lKHRpZXIgPT09ICdtaXNzJyA/IDAuMTQgOiAwLjE4LCB0MCk7XG4gICAgICBnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdDAgKyAodGllciA9PT0gJ21pc3MnID8gMC4yNCA6IDAuMzIpKTtcbiAgICAgIG9zYy5jb25uZWN0KGcpO1xuICAgICAgZy5jb25uZWN0KHNmeCk7XG4gICAgICBvc2Muc3RhcnQodDApO1xuICAgICAgb3NjLnN0b3AodDAgKyAwLjM1KTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5U3RlcFNlbGVjdChjb3JyZWN0OiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tYW5hZ2VyLmNvbnRleHQ7XG4gICAgY29uc3Qgc2Z4ID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIXNmeCkgcmV0dXJuO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gY29ycmVjdCA/ICdzaW5lJyA6ICd0cmlhbmdsZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShjb3JyZWN0ID8gNjIwIDogMjEwLCBub3cpO1xuICAgIGlmIChjb3JyZWN0KSBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoODgwLCBub3cgKyAwLjExKTtcbiAgICBlbHNlIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgxNDAsIG5vdyArIDAuMTQpO1xuICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjE2LCBub3cpO1xuICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjE2KTtcbiAgICBvc2MuY29ubmVjdChnKTtcbiAgICBnLmNvbm5lY3Qoc2Z4KTtcbiAgICBvc2Muc3RhcnQobm93KTtcbiAgICBvc2Muc3RvcChub3cgKyAwLjE3KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5Qmxvd291dCgpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1hbmFnZXIuY29udGV4dDtcbiAgICBjb25zdCBzZnggPSB0aGlzLm1hbmFnZXIuc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhc2Z4KSByZXR1cm47XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAnc2F3dG9vdGgnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMTIwLCBub3cpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgyOCwgbm93ICsgMC41NSk7XG4gICAgZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMzYsIG5vdyk7XG4gICAgZy5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuNTgpO1xuICAgIG9zYy5jb25uZWN0KGcpO1xuICAgIGcuY29ubmVjdChzZngpO1xuICAgIG9zYy5zdGFydChub3cpO1xuICAgIG9zYy5zdG9wKG5vdyArIDAuNik7XG4gIH1cblxuICBwdWJsaWMgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5tYW5hZ2VyLnRvZ2dsZU11dGUoKTtcbiAgfVxuXG4gIHB1YmxpYyBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLm1hbmFnZXIuaXNNdXRlZCgpO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgU0NFTkFSSU9TIH0gZnJvbSAnLi4vc2NlbmFyaW9zJztcbmltcG9ydCB0eXBlIHsgR2FtZVN0YXRlU25hcHNob3QsIFByZWRpY3Rpb25SZXN1bHQsIFNjZW5hcmlvSWQgfSBmcm9tICcuLi90eXBlcyc7XG5pbXBvcnQgdHlwZSB7IExhYkF1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgdHlwZSB7IExhYlNpbXVsYXRpb24gfSBmcm9tICcuL3NpbXVsYXRpb24nO1xuXG5leHBvcnQgY2xhc3MgTGFiSHVkIHtcbiAgcHJpdmF0ZSBzaW06IExhYlNpbXVsYXRpb247XG4gIHByaXZhdGUgYXVkaW86IExhYkF1ZGlvO1xuICBwcml2YXRlIHRvYXN0VGltZW91dDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGFiUGFuZWxDb2xsYXBzZWQgPSBmYWxzZTtcblxuICAvLyBDYWNoZWQgRE9NIHJlZmVyZW5jZXNcbiAgcHJpdmF0ZSB0aXRsZU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtb3ZlcmxheScpITtcbiAgcHJpdmF0ZSBnYW1lb3Zlck92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ2FtZW92ZXItb3ZlcmxheScpITtcbiAgcHJpdmF0ZSBidG5TdGFydCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhcnQtbGFiJykhO1xuICBwcml2YXRlIGJ0blJlc3RhcnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJlc3RhcnQtbGFiJykhO1xuICBwcml2YXRlIGh1ZFNjb3JlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zY29yZScpITtcbiAgcHJpdmF0ZSBodWRTdHJlYWsgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXN0cmVhaycpITtcbiAgcHJpdmF0ZSBzaGllbGRQaXBzID0gW1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzaGllbGQtMCcpISxcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2hpZWxkLTEnKSEsXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NoaWVsZC0yJykhLFxuICBdO1xuICBwcml2YXRlIGJ0blRvZ2dsZUxhYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tdG9nZ2xlLWxhYicpITtcbiAgcHJpdmF0ZSBidG5NdXRlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tdXRlJykhO1xuICBwcml2YXRlIGxhYlBhbmVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xhYi1wYW5lbCcpITtcbiAgcHJpdmF0ZSBidG5GcmVlemVTbmFwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1mcmVlemUtc25hcCcpITtcbiAgcHJpdmF0ZSBzbmFwc2hvdFZhbHMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc25hcHNob3QtdmFscycpITtcbiAgcHJpdmF0ZSBzdGVwMUNhcmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RlcC0xLWNhcmQnKSE7XG4gIHByaXZhdGUgc3RlcDFCYWRnZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdGVwLTEtYmFkZ2UnKSE7XG4gIHByaXZhdGUgc3RlcDFPcHRpb25zID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0ZXAtMS1vcHRpb25zJykhO1xuICBwcml2YXRlIHN0ZXAyQ2FyZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdGVwLTItY2FyZCcpITtcbiAgcHJpdmF0ZSBzdGVwMkJhZGdlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0ZXAtMi1iYWRnZScpITtcbiAgcHJpdmF0ZSBzdGVwMk9wdGlvbnMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RlcC0yLW9wdGlvbnMnKSE7XG4gIHByaXZhdGUgc3RlcDNUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdGVwLTMtdGl0bGUnKSE7XG4gIHByaXZhdGUgcHJlZGljdElucHV0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ByZWRpY3QtaW5wdXQnKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICBwcml2YXRlIHByZWRpY3RVbml0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ByZWRpY3QtdW5pdCcpITtcbiAgcHJpdmF0ZSBoaW50Qm94ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2hpbnQtYm94JykhO1xuICBwcml2YXRlIGJ0bkhpbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWhpbnQnKSE7XG4gIHByaXZhdGUgYnRuVmVyaWZ5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi12ZXJpZnknKSE7XG4gIHByaXZhdGUgYnRuUGxheVBhdXNlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wbGF5LXBhdXNlJykhO1xuICBwcml2YXRlIGJ0blJlc2V0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXNldCcpITtcbiAgcHJpdmF0ZSB2YWx2ZUxhYmVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbHZlLWxhYmVsJykhO1xuICBwcml2YXRlIHZhbHZlU2xpZGVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbHZlLXNsaWRlcicpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgdmFsdmVSZWFkb3V0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbHZlLXJlYWRvdXQnKSE7XG4gIHByaXZhdGUgYnRuUHVyZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXB1cmdlJykhO1xuICBwcml2YXRlIGJ0blRyaWdnZXJDbG9nID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi10cmlnZ2VyLWNsb2cnKSE7XG4gIHByaXZhdGUgY2xvZ0Jhbm5lciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjbG9nLWJhbm5lcicpITtcbiAgcHJpdmF0ZSBmZWVkYmFja1RvYXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZlZWRiYWNrLXRvYXN0JykhO1xuICBwcml2YXRlIGZlZWRiYWNrVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmVlZGJhY2stdGl0bGUnKSE7XG4gIHByaXZhdGUgZmVlZGJhY2tCb2R5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZlZWRiYWNrLWJvZHknKSE7XG4gIHByaXZhdGUgZ29TY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnby1zY29yZScpITtcbiAgcHJpdmF0ZSBnb1ByZWRpY3Rpb25zID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dvLXByZWRpY3Rpb25zJykhO1xuICBwcml2YXRlIGdvQ2xvZ3MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ28tY2xvZ3MnKSE7XG4gIHByaXZhdGUgc2NlbmFyaW9CdXR0b25zID0gQXJyYXkuZnJvbShcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLnNjZW5hcmlvLXRhYicpXG4gICk7XG5cbiAgY29uc3RydWN0b3Ioc2ltOiBMYWJTaW11bGF0aW9uLCBhdWRpbzogTGFiQXVkaW8pIHtcbiAgICB0aGlzLnNpbSA9IHNpbTtcbiAgICB0aGlzLmF1ZGlvID0gYXVkaW87XG5cbiAgICAvLyBBdXRvLWNvbGxhcHNlIGxhYiBwYW5lbCBvbiBuYXJyb3cgbW9iaWxlIHNjcmVlbnMgc28gdGFuayBpcyB1bmNsdXR0ZXJlZFxuICAgIGlmICh3aW5kb3cuaW5uZXJXaWR0aCA8PSA3NjAgfHwgd2luZG93LmlubmVySGVpZ2h0IDw9IDQ2MCkge1xuICAgICAgdGhpcy5sYWJQYW5lbENvbGxhcHNlZCA9IHRydWU7XG4gICAgICB0aGlzLmxhYlBhbmVsLmNsYXNzTGlzdC5hZGQoJ2NvbGxhcHNlZCcpO1xuICAgICAgdGhpcy5idG5Ub2dnbGVMYWIuY2xhc3NMaXN0LnJlbW92ZSgnYWN0aXZlJyk7XG4gICAgfVxuXG4gICAgdGhpcy5iaW5kRXZlbnRzKCk7XG4gICAgdGhpcy5yZW5kZXJTY2VuYXJpb09wdGlvbnMoc2ltLnNjZW5hcmlvKTtcbiAgICB0aGlzLnN5bmNTdGF0ZShzaW0uZ2V0U25hcHNob3QoKSk7XG4gIH1cblxuICBwdWJsaWMgaXNMYWJQYW5lbE9wZW4oKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuICF0aGlzLmxhYlBhbmVsQ29sbGFwc2VkICYmIHdpbmRvdy5pbm5lcldpZHRoID4gNzYwO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kRXZlbnRzKCk6IHZvaWQge1xuICAgIGNvbnN0IHN0YXJ0SGFuZGxlciA9ICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgdGhpcy5zaW0uc3RhcnRHYW1lKCk7XG4gICAgfTtcblxuICAgIHRoaXMuYnRuU3RhcnQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBzdGFydEhhbmRsZXIpO1xuICAgIHRoaXMuYnRuUmVzdGFydC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgdGhpcy5zaW0ucmVzdGFydEdhbWUoKTtcbiAgICB9KTtcblxuICAgIC8vIFNjZW5hcmlvIHRhYnNcbiAgICB0aGlzLnNjZW5hcmlvQnV0dG9ucy5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdm9pZCB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICAgIGNvbnN0IGlkID0gYnRuLmRhdGFzZXQuc2NlbmFyaW8gYXMgU2NlbmFyaW9JZDtcbiAgICAgICAgaWYgKGlkKSB7XG4gICAgICAgICAgdGhpcy5hdWRpby5wbGF5VmFsdmVDbGljaygwLjYpO1xuICAgICAgICAgIHRoaXMuc2ltLnNlbGVjdFNjZW5hcmlvKGlkKTtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICAvLyBMYWIgcGFuZWwgdG9nZ2xlXG4gICAgdGhpcy5idG5Ub2dnbGVMYWIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmxhYlBhbmVsQ29sbGFwc2VkID0gIXRoaXMubGFiUGFuZWxDb2xsYXBzZWQ7XG4gICAgICB0aGlzLmxhYlBhbmVsLmNsYXNzTGlzdC50b2dnbGUoJ2NvbGxhcHNlZCcsIHRoaXMubGFiUGFuZWxDb2xsYXBzZWQpO1xuICAgICAgdGhpcy5idG5Ub2dnbGVMYWIuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgIXRoaXMubGFiUGFuZWxDb2xsYXBzZWQpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5VmFsdmVDbGljaygwLjc1KTtcbiAgICB9KTtcblxuICAgIC8vIE11dGUgdG9nZ2xlXG4gICAgdGhpcy5idG5NdXRlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdm9pZCB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICBjb25zdCBtdXRlZCA9IHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgdGhpcy5idG5NdXRlLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnU0ZYIE9mZicgOiAnU0ZYIE9uJztcbiAgICB9KTtcblxuICAgIC8vIEZyZWV6ZSBTbmFwc2hvdFxuICAgIHRoaXMuYnRuRnJlZXplU25hcC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgdGhpcy5zaW0uc2V0UGF1c2VkKHRydWUpO1xuICAgICAgdGhpcy5oaW50Qm94LmNsYXNzTGlzdC5yZW1vdmUoJ3Zpc2libGUnKTtcbiAgICAgIHRoaXMucHJlZGljdElucHV0LmZvY3VzKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlWYWx2ZUNsaWNrKDAuOCk7XG4gICAgfSk7XG5cbiAgICAvLyBQbGF5IC8gUGF1c2VcbiAgICB0aGlzLmJ0blBsYXlQYXVzZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgdGhpcy5zaW0udG9nZ2xlUGF1c2UoKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVZhbHZlQ2xpY2soMC41KTtcbiAgICB9KTtcblxuICAgIC8vIFJlc2V0XG4gICAgdGhpcy5idG5SZXNldC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgdGhpcy5zaW0ucmVzZXRTY2VuYXJpb1N0YXRlKHRoaXMuc2ltLnNjZW5hcmlvKTtcbiAgICAgIHRoaXMucmVuZGVyU2NlbmFyaW9PcHRpb25zKHRoaXMuc2ltLnNjZW5hcmlvKTtcbiAgICAgIHRoaXMuaGludEJveC5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgICB0aGlzLnByZWRpY3RJbnB1dC52YWx1ZSA9ICcnO1xuICAgICAgdGhpcy5hdWRpby5wbGF5UHVyZ2VIaXNzKCk7XG4gICAgfSk7XG5cbiAgICAvLyBWYWx2ZSBzbGlkZXJcbiAgICB0aGlzLnZhbHZlU2xpZGVyLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgdm9pZCB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICBjb25zdCB2YWwgPSBwYXJzZUZsb2F0KHRoaXMudmFsdmVTbGlkZXIudmFsdWUpO1xuICAgICAgY29uc3QgZGVmID0gU0NFTkFSSU9TW3RoaXMuc2ltLnNjZW5hcmlvXTtcbiAgICAgIHRoaXMuc2ltLnNldEZsb3dSYXRlKHZhbCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlWYWx2ZUNsaWNrKHZhbCAvIE1hdGgubWF4KDEsIGRlZi5tYXhJbnB1dFJhdGUpKTtcbiAgICB9KTtcblxuICAgIC8vIFB1cmdlIENsb2dcbiAgICB0aGlzLmJ0blB1cmdlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdm9pZCB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlQdXJnZUhpc3MoKTtcbiAgICAgIGNvbnN0IGNsZWFyZWQgPSB0aGlzLnNpbS5wdXJnZUNsb2coKTtcbiAgICAgIGlmICghY2xlYXJlZCAmJiB0aGlzLnNpbS5jbG9nQWN0aXZlKSB7XG4gICAgICAgIHRoaXMuc2hvd1RvYXN0KFxuICAgICAgICAgICd3YXJuJyxcbiAgICAgICAgICAnUHJlc3N1cmUgUGFydGlhbGx5IFZlbnRlZCcsXG4gICAgICAgICAgJ0xvd2VyIHRoZSBpbnRha2UgdmFsdmUgZmxvdyBiZWxvdyA0NSUgdG8gZmx1c2ggdGhlIGNsb2cgY29tcGxldGVseSEnXG4gICAgICAgICk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICAvLyBUZXN0IENsb2dcbiAgICB0aGlzLmJ0blRyaWdnZXJDbG9nLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdm9pZCB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICBpZiAodGhpcy5zaW0ucGF1c2VkKSB0aGlzLnNpbS5zZXRQYXVzZWQoZmFsc2UpO1xuICAgICAgdGhpcy5zaW0udHJpZ2dlckNsb2coKTtcbiAgICB9KTtcblxuICAgIC8vIEhpbnQgYnV0dG9uXG4gICAgdGhpcy5idG5IaW50LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdm9pZCB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICBjb25zdCBkZWYgPSBTQ0VOQVJJT1NbdGhpcy5zaW0uc2NlbmFyaW9dO1xuICAgICAgdGhpcy5oaW50Qm94LnRleHRDb250ZW50ID0gZGVmLmZvcm1hdEhpbnQodGhpcy5zaW0ubWV0cmljcyk7XG4gICAgICB0aGlzLmhpbnRCb3guY2xhc3NMaXN0LnRvZ2dsZSgndmlzaWJsZScpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5VmFsdmVDbGljaygwLjY1KTtcbiAgICB9KTtcblxuICAgIC8vIFZlcmlmeSAmIFVucGF1c2VcbiAgICBjb25zdCB2ZXJpZnkgPSAoKSA9PiB7XG4gICAgICB2b2lkIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIGNvbnN0IHJhdyA9IHBhcnNlRmxvYXQodGhpcy5wcmVkaWN0SW5wdXQudmFsdWUpO1xuICAgICAgaWYgKE51bWJlci5pc05hTihyYXcpKSB7XG4gICAgICAgIHRoaXMuc2hvd1RvYXN0KCd3YXJuJywgJ0VudGVyIGEgUHJlZGljdGlvbicsICdUeXBlIHlvdXIgY2FsY3VsYXRlZCBpbnN0YW50YW5lb3VzIHJhdGUgYmVmb3JlIHZlcmlmeWluZy4nKTtcbiAgICAgICAgdGhpcy5wcmVkaWN0SW5wdXQuZm9jdXMoKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3QgcmVzID0gdGhpcy5zaW0udmVyaWZ5UHJlZGljdGlvbihyYXcpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5UHJlZGljdGlvbkNoaW1lKHJlcy50aWVyKTtcbiAgICAgIHRoaXMuaGludEJveC5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgfTtcblxuICAgIHRoaXMuYnRuVmVyaWZ5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgdmVyaWZ5KTtcbiAgICB0aGlzLnByZWRpY3RJbnB1dC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGV2KSA9PiB7XG4gICAgICBpZiAoZXYua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHZlcmlmeSgpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgLy8gU3Vic2NyaWJlIHRvIHNpbXVsYXRpb24gZXZlbnRzXG4gICAgdGhpcy5zaW0ub24oJ3N0YXRlQ2hhbmdlJywgKHNuYXApID0+IHRoaXMuc3luY1N0YXRlKHNuYXApKTtcbiAgICB0aGlzLnNpbS5vbignc2NlbmFyaW9DaGFuZ2UnLCAoaWQpID0+IHtcbiAgICAgIHRoaXMucmVuZGVyU2NlbmFyaW9PcHRpb25zKGlkKTtcbiAgICAgIHRoaXMuaGludEJveC5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgICB0aGlzLnByZWRpY3RJbnB1dC52YWx1ZSA9ICcnO1xuICAgIH0pO1xuICAgIHRoaXMuc2ltLm9uKCdjbG9nU3RhcnRlZCcsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsb2dBbGVydCgpO1xuICAgIH0pO1xuICAgIHRoaXMuc2ltLm9uKCdjbG9nQ2xlYXJlZCcsIChib251cykgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5UHJlZGljdGlvbkNoaW1lKCdjbG9zZScpO1xuICAgICAgdGhpcy5zaG93VG9hc3QoJ3N1Y2Nlc3MnLCBgUGlwZSBDbG9nIENsZWFyZWQhICgrJHtib251c30pYCwgJ01hbmlmb2xkIHByZXNzdXJlIHN0YWJpbGl6ZWQgc2FmZWx5LicpO1xuICAgIH0pO1xuICAgIHRoaXMuc2ltLm9uKCdwaXBlQmxvd291dCcsIChsaXZlc0xlZnQpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUJsb3dvdXQoKTtcbiAgICAgIHRoaXMuc2hvd1RvYXN0KFxuICAgICAgICAnbWlzcycsXG4gICAgICAgICdNQU5JRk9MRCBQUkVTU1VSRSBCTE9XT1VUIScsXG4gICAgICAgIGxpdmVzTGVmdCA+IDBcbiAgICAgICAgICA/IGBCYWNrdXAgbGluZSBlbmdhZ2VkLiAke2xpdmVzTGVmdH0gcGlwZSBpbnRlZ3JpdHkgc2hpZWxkJHtsaXZlc0xlZnQgPT09IDEgPyAnJyA6ICdzJ30gcmVtYWluaW5nLmBcbiAgICAgICAgICA6ICdBbGwgaHlkcmF1bGljIGxpbmVzIHJ1cHR1cmVkISdcbiAgICAgICk7XG4gICAgfSk7XG4gICAgdGhpcy5zaW0ub24oJ3ByZWRpY3Rpb25DaGVja2VkJywgKHJlczogUHJlZGljdGlvblJlc3VsdCkgPT4ge1xuICAgICAgY29uc3Qgc2lnbiA9IHJlcy5hY3R1YWwgPCAwID8gJycgOiAnJztcbiAgICAgIGlmIChyZXMudGllciA9PT0gJ2V4YWN0Jykge1xuICAgICAgICB0aGlzLnNob3dUb2FzdChcbiAgICAgICAgICAnc3VjY2VzcycsXG4gICAgICAgICAgYEVYQUNUIFBSRURJQ1RJT04hICgrJHtyZXMucG9pbnRzQXdhcmRlZH0gcHRzKWAsXG4gICAgICAgICAgYFByZWRpY3RlZDogJHtyZXMucHJlZGljdGVkLnRvRml4ZWQoMyl9IHwgQWN0dWFsOiAke3NpZ259JHtyZXMuYWN0dWFsLnRvRml4ZWQoMyl9ICgke3Jlcy5wZXJjZW50RXJyb3IudG9GaXhlZCgxKX0lIGVycilgXG4gICAgICAgICk7XG4gICAgICB9IGVsc2UgaWYgKHJlcy50aWVyID09PSAnY2xvc2UnKSB7XG4gICAgICAgIHRoaXMuc2hvd1RvYXN0KFxuICAgICAgICAgICd3YXJuJyxcbiAgICAgICAgICBgQ0xPU0UgRVNUSU1BVEUhICgrJHtyZXMucG9pbnRzQXdhcmRlZH0gcHRzKWAsXG4gICAgICAgICAgYFByZWRpY3RlZDogJHtyZXMucHJlZGljdGVkLnRvRml4ZWQoMyl9IHwgQWN0dWFsOiAke3NpZ259JHtyZXMuYWN0dWFsLnRvRml4ZWQoMyl9ICgke3Jlcy5wZXJjZW50RXJyb3IudG9GaXhlZCgxKX0lIGVycilgXG4gICAgICAgICk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnNob3dUb2FzdChcbiAgICAgICAgICAnbWlzcycsXG4gICAgICAgICAgJ1JBVEUgTUlTTUFUQ0ggXHUyMDE0IENoZWNrIEZvcm11bGEnLFxuICAgICAgICAgIGBQcmVkaWN0ZWQ6ICR7cmVzLnByZWRpY3RlZC50b0ZpeGVkKDMpfSB8IEFjdHVhbDogJHtzaWdufSR7cmVzLmFjdHVhbC50b0ZpeGVkKDMpfSB8ICR7cmVzLmZvcm11bGFTdW1tYXJ5fWBcbiAgICAgICAgKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyU2NlbmFyaW9PcHRpb25zKGlkOiBTY2VuYXJpb0lkKTogdm9pZCB7XG4gICAgY29uc3QgZGVmID0gU0NFTkFSSU9TW2lkXTtcblxuICAgIC8vIFVwZGF0ZSBzbGlkZXIgYm91bmRzXG4gICAgdGhpcy52YWx2ZUxhYmVsLnRleHRDb250ZW50ID0gZGVmLmlucHV0TGFiZWw7XG4gICAgdGhpcy52YWx2ZVNsaWRlci5taW4gPSBTdHJpbmcoZGVmLm1pbklucHV0UmF0ZSk7XG4gICAgdGhpcy52YWx2ZVNsaWRlci5tYXggPSBTdHJpbmcoZGVmLm1heElucHV0UmF0ZSk7XG4gICAgdGhpcy52YWx2ZVNsaWRlci5zdGVwID0gU3RyaW5nKGRlZi5pbnB1dFN0ZXApO1xuICAgIHRoaXMudmFsdmVTbGlkZXIudmFsdWUgPSBTdHJpbmcodGhpcy5zaW0uZmxvd1JhdGUpO1xuXG4gICAgdGhpcy5zdGVwM1RpdGxlLnRleHRDb250ZW50ID0gYDMuIFByZWRpY3QgSW5zdGFudGFuZW91cyAke2RlZi5vdXRwdXRMYWJlbH1gO1xuICAgIHRoaXMucHJlZGljdFVuaXQudGV4dENvbnRlbnQgPSBkZWYub3V0cHV0VW5pdDtcblxuICAgIC8vIFJlc2V0IHN0ZXAgY2FyZHNcbiAgICB0aGlzLnN0ZXAxQ2FyZC5jbGFzc0xpc3QucmVtb3ZlKCdzb2x2ZWQnKTtcbiAgICB0aGlzLnN0ZXAxQmFkZ2UudGV4dENvbnRlbnQgPSAnU2VsZWN0JztcbiAgICB0aGlzLnN0ZXAyQ2FyZC5jbGFzc0xpc3QucmVtb3ZlKCdzb2x2ZWQnKTtcbiAgICB0aGlzLnN0ZXAyQmFkZ2UudGV4dENvbnRlbnQgPSAnU2VsZWN0JztcblxuICAgIC8vIFJlbmRlciBTdGVwIDEgb3B0aW9uc1xuICAgIHRoaXMuc3RlcDFPcHRpb25zLmlubmVySFRNTCA9ICcnO1xuICAgIGRlZi5zdGVwMU9wdGlvbnMuZm9yRWFjaCgob3B0KSA9PiB7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSAnZXEtYnRuJztcbiAgICAgIGJ0bi50ZXh0Q29udGVudCA9IG9wdC5sYWJlbDtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdm9pZCB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICAgIGlmIChvcHQuaXNDb3JyZWN0KSB7XG4gICAgICAgICAgdGhpcy5zaW0uc3RlcDFTb2x2ZWQgPSB0cnVlO1xuICAgICAgICAgIHRoaXMuc3RlcDFDYXJkLmNsYXNzTGlzdC5hZGQoJ3NvbHZlZCcpO1xuICAgICAgICAgIHRoaXMuc3RlcDFCYWRnZS50ZXh0Q29udGVudCA9ICdMaW5rZWQnO1xuICAgICAgICAgIEFycmF5LmZyb20odGhpcy5zdGVwMU9wdGlvbnMuY2hpbGRyZW4pLmZvckVhY2goKGMpID0+IGMuY2xhc3NMaXN0LnJlbW92ZSgnd3JvbmcnKSk7XG4gICAgICAgICAgYnRuLmNsYXNzTGlzdC5hZGQoJ2NvcnJlY3QnKTtcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXlTdGVwU2VsZWN0KHRydWUpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGJ0bi5jbGFzc0xpc3QuYWRkKCd3cm9uZycpO1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheVN0ZXBTZWxlY3QoZmFsc2UpO1xuICAgICAgICB9XG4gICAgICB9KTtcbiAgICAgIHRoaXMuc3RlcDFPcHRpb25zLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgfSk7XG5cbiAgICAvLyBSZW5kZXIgU3RlcCAyIG9wdGlvbnNcbiAgICB0aGlzLnN0ZXAyT3B0aW9ucy5pbm5lckhUTUwgPSAnJztcbiAgICBkZWYuc3RlcDJPcHRpb25zLmZvckVhY2goKG9wdCkgPT4ge1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG4uY2xhc3NOYW1lID0gJ2VxLWJ0bic7XG4gICAgICBidG4udGV4dENvbnRlbnQgPSBvcHQubGFiZWw7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHZvaWQgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgICBpZiAob3B0LmlzQ29ycmVjdCkge1xuICAgICAgICAgIHRoaXMuc2ltLnN0ZXAyU29sdmVkID0gdHJ1ZTtcbiAgICAgICAgICB0aGlzLnN0ZXAyQ2FyZC5jbGFzc0xpc3QuYWRkKCdzb2x2ZWQnKTtcbiAgICAgICAgICB0aGlzLnN0ZXAyQmFkZ2UudGV4dENvbnRlbnQgPSAnUmVhZHknO1xuICAgICAgICAgIEFycmF5LmZyb20odGhpcy5zdGVwMk9wdGlvbnMuY2hpbGRyZW4pLmZvckVhY2goKGMpID0+IGMuY2xhc3NMaXN0LnJlbW92ZSgnd3JvbmcnKSk7XG4gICAgICAgICAgYnRuLmNsYXNzTGlzdC5hZGQoJ2NvcnJlY3QnKTtcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXlTdGVwU2VsZWN0KHRydWUpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGJ0bi5jbGFzc0xpc3QuYWRkKCd3cm9uZycpO1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheVN0ZXBTZWxlY3QoZmFsc2UpO1xuICAgICAgICB9XG4gICAgICB9KTtcbiAgICAgIHRoaXMuc3RlcDJPcHRpb25zLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgc3luY1N0YXRlKHNuYXA6IEdhbWVTdGF0ZVNuYXBzaG90KTogdm9pZCB7XG4gICAgLy8gT3ZlcmxheXNcbiAgICB0aGlzLnRpdGxlT3ZlcmxheS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzbmFwLnNjcmVlbiAhPT0gJ3RpdGxlJyk7XG4gICAgdGhpcy5nYW1lb3Zlck92ZXJsYXkuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgc25hcC5zY3JlZW4gIT09ICdnYW1lb3ZlcicpO1xuXG4gICAgaWYgKHNuYXAuc2NyZWVuID09PSAnZ2FtZW92ZXInKSB7XG4gICAgICB0aGlzLmdvU2NvcmUudGV4dENvbnRlbnQgPSBTdHJpbmcoc25hcC5zY29yZSk7XG4gICAgICB0aGlzLmdvUHJlZGljdGlvbnMudGV4dENvbnRlbnQgPSBTdHJpbmcoc25hcC5wcmVkaWN0aW9uc0NvcnJlY3QpO1xuICAgICAgdGhpcy5nb0Nsb2dzLnRleHRDb250ZW50ID0gU3RyaW5nKHNuYXAuY2xvZ3NDbGVhcmVkKTtcbiAgICB9XG5cbiAgICAvLyBBY3RpdmUgdGFiXG4gICAgdGhpcy5zY2VuYXJpb0J1dHRvbnMuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgYnRuLmRhdGFzZXQuc2NlbmFyaW8gPT09IHNuYXAuc2NlbmFyaW8pO1xuICAgIH0pO1xuXG4gICAgLy8gU3RhdHNcbiAgICB0aGlzLmh1ZFNjb3JlLnRleHRDb250ZW50ID0gU3RyaW5nKHNuYXAuc2NvcmUpO1xuICAgIHRoaXMuaHVkU3RyZWFrLnRleHRDb250ZW50ID0gU3RyaW5nKHNuYXAuc3RyZWFrKTtcbiAgICB0aGlzLnNoaWVsZFBpcHMuZm9yRWFjaCgocGlwLCBpZHgpID0+IHtcbiAgICAgIHBpcC5jbGFzc0xpc3QudG9nZ2xlKCdsb3N0JywgaWR4ID49IHNuYXAubGl2ZXMpO1xuICAgIH0pO1xuXG4gICAgLy8gUGxheS9QYXVzZVxuICAgIHRoaXMuYnRuUGxheVBhdXNlLnRleHRDb250ZW50ID0gc25hcC5wYXVzZWQgPyAnUmVzdW1lJyA6ICdQYXVzZSc7XG4gICAgdGhpcy5idG5GcmVlemVTbmFwLnRleHRDb250ZW50ID0gc25hcC5wYXVzZWQgPyAnU25hcHNob3QgRnJvemVuJyA6ICdGcmVlemUgU25hcHNob3QnO1xuXG4gICAgLy8gVmFsdmUgcmVhZG91dFxuICAgIGNvbnN0IGRlZiA9IFNDRU5BUklPU1tzbmFwLnNjZW5hcmlvXTtcbiAgICB0aGlzLnZhbHZlU2xpZGVyLnZhbHVlID0gU3RyaW5nKHNuYXAuZmxvd1JhdGUpO1xuICAgIHRoaXMudmFsdmVSZWFkb3V0LnRleHRDb250ZW50ID0gYCR7c25hcC5mbG93UmF0ZS50b0ZpeGVkKDEpfSAke2RlZi5pbnB1dFVuaXR9YDtcblxuICAgIC8vIFNuYXBzaG90IHN0cmlwXG4gICAgdGhpcy5zbmFwc2hvdFZhbHMuaW5uZXJIVE1MID0gZGVmLmZvcm1hdFNuYXBzaG90KHNuYXAubWV0cmljcyk7XG5cbiAgICAvLyBDbG9nIGFsZXJ0c1xuICAgIHRoaXMuY2xvZ0Jhbm5lci5jbGFzc0xpc3QudG9nZ2xlKCd2aXNpYmxlJywgc25hcC5jbG9nQWN0aXZlICYmIHNuYXAuc2NyZWVuID09PSAncGxheWluZycpO1xuICAgIHRoaXMuYnRuUHVyZ2UuY2xhc3NMaXN0LnRvZ2dsZSgndXJnZW50Jywgc25hcC5jbG9nQWN0aXZlICYmIHNuYXAuc2NyZWVuID09PSAncGxheWluZycpO1xuICB9XG5cbiAgcHVibGljIHRpY2tMaXZlUmVhZG91dHMoKTogdm9pZCB7XG4gICAgY29uc3Qgc25hcCA9IHRoaXMuc2ltLmdldFNuYXBzaG90KCk7XG4gICAgY29uc3QgZGVmID0gU0NFTkFSSU9TW3NuYXAuc2NlbmFyaW9dO1xuICAgIHRoaXMuc25hcHNob3RWYWxzLmlubmVySFRNTCA9IGRlZi5mb3JtYXRTbmFwc2hvdChzbmFwLm1ldHJpY3MpO1xuICAgIHRoaXMuY2xvZ0Jhbm5lci5jbGFzc0xpc3QudG9nZ2xlKCd2aXNpYmxlJywgc25hcC5jbG9nQWN0aXZlICYmIHNuYXAuc2NyZWVuID09PSAncGxheWluZycpO1xuICAgIHRoaXMuYnRuUHVyZ2UuY2xhc3NMaXN0LnRvZ2dsZSgndXJnZW50Jywgc25hcC5jbG9nQWN0aXZlICYmIHNuYXAuc2NyZWVuID09PSAncGxheWluZycpO1xuICAgIGlmICh0aGlzLmhpbnRCb3guY2xhc3NMaXN0LmNvbnRhaW5zKCd2aXNpYmxlJykpIHtcbiAgICAgIHRoaXMuaGludEJveC50ZXh0Q29udGVudCA9IGRlZi5mb3JtYXRIaW50KHNuYXAubWV0cmljcyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzaG93VG9hc3QodHlwZTogJ3N1Y2Nlc3MnIHwgJ3dhcm4nIHwgJ21pc3MnLCB0aXRsZTogc3RyaW5nLCBib2R5OiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLmZlZWRiYWNrVG9hc3QuY2xhc3NOYW1lID0gYGZlZWRiYWNrLXRvYXN0IHZpc2libGUgJHt0eXBlfWA7XG4gICAgdGhpcy5mZWVkYmFja1RpdGxlLnRleHRDb250ZW50ID0gdGl0bGU7XG4gICAgdGhpcy5mZWVkYmFja0JvZHkudGV4dENvbnRlbnQgPSBib2R5O1xuICAgIGlmICh0aGlzLnRvYXN0VGltZW91dCAhPT0gbnVsbCkge1xuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnRvYXN0VGltZW91dCk7XG4gICAgfVxuICAgIHRoaXMudG9hc3RUaW1lb3V0ID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdGhpcy5mZWVkYmFja1RvYXN0LmNsYXNzTGlzdC5yZW1vdmUoJ3Zpc2libGUnKTtcbiAgICB9LCA1MjAwKTtcbiAgfVxufVxuIiwgImltcG9ydCBFdmVudEVtaXR0ZXIgZnJvbSAnLi9pbmRleC5qcydcblxuZXhwb3J0IHsgRXZlbnRFbWl0dGVyIH1cbmV4cG9ydCBkZWZhdWx0IEV2ZW50RW1pdHRlclxuIiwgImltcG9ydCBFdmVudEVtaXR0ZXIgZnJvbSAnZXZlbnRlbWl0dGVyMyc7XG5pbXBvcnQge1xuICBDT05FX0hFSUdIVCxcbiAgUklQUExFX01BWF9SLFxuICBTQ0VOQVJJT1MsXG4gIGNvbXB1dGVNZXRyaWNzLFxufSBmcm9tICcuLi9zY2VuYXJpb3MnO1xuaW1wb3J0IHR5cGUge1xuICBHYW1lU3RhdGVTbmFwc2hvdCxcbiAgUHJlZGljdGlvblJlc3VsdCxcbiAgU2NlbmFyaW9JZCxcbiAgU2NlbmFyaW9NZXRyaWNzLFxuICBTY3JlZW5TdGF0ZSxcbn0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNpbXVsYXRpb25FdmVudHMge1xuICBzdGF0ZUNoYW5nZTogKHNuYXBzaG90OiBHYW1lU3RhdGVTbmFwc2hvdCkgPT4gdm9pZDtcbiAgc2NlbmFyaW9DaGFuZ2U6IChzY2VuYXJpbzogU2NlbmFyaW9JZCkgPT4gdm9pZDtcbiAgY2xvZ1N0YXJ0ZWQ6ICgpID0+IHZvaWQ7XG4gIGNsb2dDbGVhcmVkOiAoYm9udXNQb2ludHM6IG51bWJlcikgPT4gdm9pZDtcbiAgcGlwZUJsb3dvdXQ6IChsaXZlc0xlZnQ6IG51bWJlcikgPT4gdm9pZDtcbiAgc3BhcmtCdXJzdDogKGludGVuc2l0eTogbnVtYmVyKSA9PiB2b2lkO1xuICBwcmVkaWN0aW9uQ2hlY2tlZDogKHJlc3VsdDogUHJlZGljdGlvblJlc3VsdCkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGNsYXNzIExhYlNpbXVsYXRpb24gZXh0ZW5kcyBFdmVudEVtaXR0ZXI8U2ltdWxhdGlvbkV2ZW50cz4ge1xuICBwdWJsaWMgc2NyZWVuOiBTY3JlZW5TdGF0ZSA9ICd0aXRsZSc7XG4gIHB1YmxpYyBzY2VuYXJpbzogU2NlbmFyaW9JZCA9ICdjb25lJztcbiAgcHVibGljIHBhdXNlZCA9IGZhbHNlO1xuXG4gIHB1YmxpYyBzY29yZSA9IDA7XG4gIHB1YmxpYyBzdHJlYWsgPSAwO1xuICBwdWJsaWMgbGl2ZXMgPSAzO1xuICBwdWJsaWMgcHJlZGljdGlvbnNDb3JyZWN0ID0gMDtcbiAgcHVibGljIGNsb2dzQ2xlYXJlZCA9IDA7XG5cbiAgLy8gU2NlbmFyaW8gY29udGludW91cyBzdGF0ZSB2YWx1ZTogaCBmb3IgY29uZSwgciBmb3IgcmlwcGxlLCB4IGZvciBsYWRkZXJcbiAgcHVibGljIHN0YXRlVmFsID0gMS42O1xuICBwdWJsaWMgZmxvd1JhdGUgPSBTQ0VOQVJJT1MuY29uZS5kZWZhdWx0SW5wdXRSYXRlO1xuXG4gIC8vIEh5ZHJhdWxpY3MgJiBwaXBlIGNsb2cgc3RhdGVcbiAgcHVibGljIHByZXNzdXJlID0gMjQ7IC8vIDAuLjEwMCAlXG4gIHB1YmxpYyBjbG9nQWN0aXZlID0gZmFsc2U7XG4gIHB1YmxpYyBjbG9nU2V2ZXJpdHkgPSAwOyAvLyAwLi4xXG4gIHByaXZhdGUgY2xvZ1RpbWVyID0gMTQ7IC8vIHNlY29uZHMgdW50aWwgbmV4dCBwZXJpb2RpYyBjbG9nXG4gIHByaXZhdGUgbG93Rmxvd0NsZWFyVGltZXIgPSAwO1xuICBwcml2YXRlIHNwYXJrQ29vbGRvd24gPSAwO1xuXG4gIC8vIEVxdWF0aW9uIExhYiBzdGVwIHByb2dyZXNzXG4gIHB1YmxpYyBzdGVwMVNvbHZlZCA9IGZhbHNlO1xuICBwdWJsaWMgc3RlcDJTb2x2ZWQgPSBmYWxzZTtcblxuICAvLyBSZWNlbnQgaGlzdG9yeSBvZiBvdXRwdXQgZGVyaXZhdGl2ZSBmb3IgbGl2ZSBzcGFya2xpbmUgY2hhcnRcbiAgcHVibGljIHJhdGVIaXN0b3J5OiBudW1iZXJbXSA9IFtdO1xuICBwcml2YXRlIGhpc3RvcnlTYW1wbGVUaW1lciA9IDA7XG5cbiAgLy8gU2ltdWxhdGlvbiB0aW1lXG4gIHB1YmxpYyBlbGFwc2VkID0gMDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcigpO1xuICAgIHRoaXMucmVzZXRTY2VuYXJpb1N0YXRlKCdjb25lJyk7XG4gIH1cblxuICBwdWJsaWMgZ2V0IG1ldHJpY3MoKTogU2NlbmFyaW9NZXRyaWNzIHtcbiAgICByZXR1cm4gY29tcHV0ZU1ldHJpY3ModGhpcy5zY2VuYXJpbywgdGhpcy5zdGF0ZVZhbCwgdGhpcy5mbG93UmF0ZSk7XG4gIH1cblxuICBwdWJsaWMgZ2V0U25hcHNob3QoKTogR2FtZVN0YXRlU25hcHNob3Qge1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgc2NlbmFyaW86IHRoaXMuc2NlbmFyaW8sXG4gICAgICBwYXVzZWQ6IHRoaXMucGF1c2VkLFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICBzdHJlYWs6IHRoaXMuc3RyZWFrLFxuICAgICAgbGl2ZXM6IHRoaXMubGl2ZXMsXG4gICAgICBwcmVkaWN0aW9uc0NvcnJlY3Q6IHRoaXMucHJlZGljdGlvbnNDb3JyZWN0LFxuICAgICAgY2xvZ3NDbGVhcmVkOiB0aGlzLmNsb2dzQ2xlYXJlZCxcbiAgICAgIGZsb3dSYXRlOiB0aGlzLmZsb3dSYXRlLFxuICAgICAgcHJlc3N1cmU6IHRoaXMucHJlc3N1cmUsXG4gICAgICBjbG9nQWN0aXZlOiB0aGlzLmNsb2dBY3RpdmUsXG4gICAgICBjbG9nU2V2ZXJpdHk6IHRoaXMuY2xvZ1NldmVyaXR5LFxuICAgICAgbWV0cmljczogdGhpcy5tZXRyaWNzLFxuICAgICAgc3RlcDFTb2x2ZWQ6IHRoaXMuc3RlcDFTb2x2ZWQsXG4gICAgICBzdGVwMlNvbHZlZDogdGhpcy5zdGVwMlNvbHZlZCxcbiAgICAgIHBsYXllcjoge1xuICAgICAgICB4OiB0aGlzLnN0YXRlVmFsLFxuICAgICAgICB5OiB0aGlzLm1ldHJpY3Muc2Vjb25kYXJ5VmFsLFxuICAgICAgICBmbG93UmF0ZTogdGhpcy5mbG93UmF0ZSxcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydEdhbWUoKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgdGhpcy5zY29yZSA9IDA7XG4gICAgdGhpcy5zdHJlYWsgPSAwO1xuICAgIHRoaXMubGl2ZXMgPSAzO1xuICAgIHRoaXMucHJlZGljdGlvbnNDb3JyZWN0ID0gMDtcbiAgICB0aGlzLmNsb2dzQ2xlYXJlZCA9IDA7XG4gICAgdGhpcy5wYXVzZWQgPSBmYWxzZTtcbiAgICB0aGlzLnJlc2V0U2NlbmFyaW9TdGF0ZSh0aGlzLnNjZW5hcmlvKTtcbiAgICB0aGlzLmVtaXQoJ3N0YXRlQ2hhbmdlJywgdGhpcy5nZXRTbmFwc2hvdCgpKTtcbiAgfVxuXG4gIHB1YmxpYyByZXN0YXJ0R2FtZSgpOiB2b2lkIHtcbiAgICB0aGlzLnN0YXJ0R2FtZSgpO1xuICB9XG5cbiAgcHVibGljIHNlbGVjdFNjZW5hcmlvKGlkOiBTY2VuYXJpb0lkKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NlbmFyaW8gPT09IGlkKSByZXR1cm47XG4gICAgdGhpcy5zY2VuYXJpbyA9IGlkO1xuICAgIHRoaXMucmVzZXRTY2VuYXJpb1N0YXRlKGlkKTtcbiAgICB0aGlzLmVtaXQoJ3NjZW5hcmlvQ2hhbmdlJywgaWQpO1xuICAgIHRoaXMuZW1pdCgnc3RhdGVDaGFuZ2UnLCB0aGlzLmdldFNuYXBzaG90KCkpO1xuICB9XG5cbiAgcHVibGljIHJlc2V0U2NlbmFyaW9TdGF0ZShpZDogU2NlbmFyaW9JZCA9IHRoaXMuc2NlbmFyaW8pOiB2b2lkIHtcbiAgICBjb25zdCBkZWYgPSBTQ0VOQVJJT1NbaWRdO1xuICAgIHRoaXMuZmxvd1JhdGUgPSBkZWYuZGVmYXVsdElucHV0UmF0ZTtcbiAgICB0aGlzLnN0YXRlVmFsID0gaWQgPT09ICdjb25lJyA/IDEuNSA6IGlkID09PSAncmlwcGxlJyA/IDEuMSA6IDIuNjtcbiAgICB0aGlzLnByZXNzdXJlID0gMjI7XG4gICAgdGhpcy5jbG9nQWN0aXZlID0gZmFsc2U7XG4gICAgdGhpcy5jbG9nU2V2ZXJpdHkgPSAwO1xuICAgIHRoaXMuY2xvZ1RpbWVyID0gMTU7XG4gICAgdGhpcy5sb3dGbG93Q2xlYXJUaW1lciA9IDA7XG4gICAgdGhpcy5zdGVwMVNvbHZlZCA9IGZhbHNlO1xuICAgIHRoaXMuc3RlcDJTb2x2ZWQgPSBmYWxzZTtcbiAgICB0aGlzLnJhdGVIaXN0b3J5ID0gW01hdGguYWJzKHRoaXMubWV0cmljcy5vdXRwdXRSYXRlKV07XG4gICAgdGhpcy5oaXN0b3J5U2FtcGxlVGltZXIgPSAwO1xuICAgIHRoaXMuZW1pdCgnc3RhdGVDaGFuZ2UnLCB0aGlzLmdldFNuYXBzaG90KCkpO1xuICB9XG5cbiAgcHVibGljIHNldFBhdXNlZChwOiBib29sZWFuKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICB0aGlzLnBhdXNlZCA9IHA7XG4gICAgdGhpcy5lbWl0KCdzdGF0ZUNoYW5nZScsIHRoaXMuZ2V0U25hcHNob3QoKSk7XG4gIH1cblxuICBwdWJsaWMgdG9nZ2xlUGF1c2UoKTogdm9pZCB7XG4gICAgdGhpcy5zZXRQYXVzZWQoIXRoaXMucGF1c2VkKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRGbG93UmF0ZShyYXRlOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkZWYgPSBTQ0VOQVJJT1NbdGhpcy5zY2VuYXJpb107XG4gICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWF4KGRlZi5taW5JbnB1dFJhdGUsIE1hdGgubWluKGRlZi5tYXhJbnB1dFJhdGUsIHJhdGUpKTtcbiAgICB0aGlzLmZsb3dSYXRlID0gTWF0aC5yb3VuZChjbGFtcGVkICogMTApIC8gMTA7XG4gICAgdGhpcy5lbWl0KCdzdGF0ZUNoYW5nZScsIHRoaXMuZ2V0U25hcHNob3QoKSk7XG4gIH1cblxuICBwdWJsaWMgYWRqdXN0Rmxvd1JhdGUoZGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuc2V0Rmxvd1JhdGUodGhpcy5mbG93UmF0ZSArIGRlbHRhKTtcbiAgfVxuXG4gIHB1YmxpYyB0cmlnZ2VyQ2xvZygpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLmNsb2dBY3RpdmUpIHJldHVybjtcbiAgICB0aGlzLmNsb2dBY3RpdmUgPSB0cnVlO1xuICAgIHRoaXMuY2xvZ1NldmVyaXR5ID0gMC43MjtcbiAgICB0aGlzLmxvd0Zsb3dDbGVhclRpbWVyID0gMDtcbiAgICB0aGlzLnByZXNzdXJlID0gTWF0aC5tYXgodGhpcy5wcmVzc3VyZSwgNDgpO1xuICAgIHRoaXMuZW1pdCgnY2xvZ1N0YXJ0ZWQnKTtcbiAgICB0aGlzLmVtaXQoJ3N0YXRlQ2hhbmdlJywgdGhpcy5nZXRTbmFwc2hvdCgpKTtcbiAgfVxuXG4gIHB1YmxpYyBwdXJnZUNsb2coKTogYm9vbGVhbiB7XG4gICAgaWYgKCF0aGlzLmNsb2dBY3RpdmUpIHtcbiAgICAgIC8vIFZlbnQgcHJlc3N1cmUgZ2VudGx5IGV2ZW4gaWYgbm8gY2xvZ1xuICAgICAgdGhpcy5wcmVzc3VyZSA9IE1hdGgubWF4KDEyLCB0aGlzLnByZXNzdXJlIC0gMTgpO1xuICAgICAgdGhpcy5lbWl0KCdzdGF0ZUNoYW5nZScsIHRoaXMuZ2V0U25hcHNob3QoKSk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuXG4gICAgY29uc3QgZGVmID0gU0NFTkFSSU9TW3RoaXMuc2NlbmFyaW9dO1xuICAgIGNvbnN0IHNhZmVUaHJlc2hvbGQgPSBkZWYubWF4SW5wdXRSYXRlICogMC40NTtcbiAgICBpZiAodGhpcy5mbG93UmF0ZSA8PSBzYWZlVGhyZXNob2xkKSB7XG4gICAgICB0aGlzLmNsZWFyQ2xvZygxMDApO1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIFBhcnRpYWwgcmVsaWVmIGlmIGZsb3cgaXMgc3RpbGwgaGlnaDsgcmVkdWNlcyBzZXZlcml0eSAmIHByZXNzdXJlXG4gICAgICB0aGlzLmNsb2dTZXZlcml0eSA9IE1hdGgubWF4KDAsIHRoaXMuY2xvZ1NldmVyaXR5IC0gMC4zNSk7XG4gICAgICB0aGlzLnByZXNzdXJlID0gTWF0aC5tYXgoMjUsIHRoaXMucHJlc3N1cmUgLSAyMik7XG4gICAgICBpZiAodGhpcy5jbG9nU2V2ZXJpdHkgPD0gMC4wOCkge1xuICAgICAgICB0aGlzLmNsZWFyQ2xvZyg4MCk7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgfVxuICAgICAgdGhpcy5lbWl0KCdzdGF0ZUNoYW5nZScsIHRoaXMuZ2V0U25hcHNob3QoKSk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBjbGVhckNsb2coYm9udXM6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuY2xvZ0FjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMuY2xvZ1NldmVyaXR5ID0gMDtcbiAgICB0aGlzLmxvd0Zsb3dDbGVhclRpbWVyID0gMDtcbiAgICB0aGlzLnByZXNzdXJlID0gTWF0aC5tYXgoMTgsIHRoaXMucHJlc3N1cmUgLSA0Mik7XG4gICAgdGhpcy5jbG9nVGltZXIgPSAxOCArIE1hdGgucmFuZG9tKCkgKiA5O1xuICAgIHRoaXMuY2xvZ3NDbGVhcmVkICs9IDE7XG4gICAgdGhpcy5zY29yZSArPSBib251cztcbiAgICB0aGlzLmVtaXQoJ2Nsb2dDbGVhcmVkJywgYm9udXMpO1xuICAgIHRoaXMuZW1pdCgnc3RhdGVDaGFuZ2UnLCB0aGlzLmdldFNuYXBzaG90KCkpO1xuICB9XG5cbiAgcHVibGljIHZlcmlmeVByZWRpY3Rpb24ocHJlZGljdGVkOiBudW1iZXIpOiBQcmVkaWN0aW9uUmVzdWx0IHtcbiAgICBjb25zdCBtID0gdGhpcy5tZXRyaWNzO1xuICAgIGNvbnN0IGFjdHVhbCA9IG0ub3V0cHV0UmF0ZTtcbiAgICBjb25zdCBkZW5vbSA9IE1hdGgubWF4KDAuMDUsIE1hdGguYWJzKGFjdHVhbCkpO1xuICAgIGNvbnN0IHBlcmNlbnRFcnJvciA9IChNYXRoLmFicyhwcmVkaWN0ZWQgLSBhY3R1YWwpIC8gZGVub20pICogMTAwO1xuXG4gICAgbGV0IHRpZXI6ICdleGFjdCcgfCAnY2xvc2UnIHwgJ21pc3MnID0gJ21pc3MnO1xuICAgIGxldCBwb2ludHMgPSAwO1xuICAgIGNvbnN0IHN0ZXBCb251cyA9ICh0aGlzLnN0ZXAxU29sdmVkID8gMjUgOiAwKSArICh0aGlzLnN0ZXAyU29sdmVkID8gMjUgOiAwKTtcblxuICAgIGlmIChwZXJjZW50RXJyb3IgPD0gNC41KSB7XG4gICAgICB0aWVyID0gJ2V4YWN0JztcbiAgICAgIHRoaXMuc3RyZWFrICs9IDE7XG4gICAgICB0aGlzLnByZWRpY3Rpb25zQ29ycmVjdCArPSAxO1xuICAgICAgcG9pbnRzID0gMjAwICsgc3RlcEJvbnVzICsgTWF0aC5taW4oMTUwLCAodGhpcy5zdHJlYWsgLSAxKSAqIDM1KTtcbiAgICB9IGVsc2UgaWYgKHBlcmNlbnRFcnJvciA8PSAxMi4wKSB7XG4gICAgICB0aWVyID0gJ2Nsb3NlJztcbiAgICAgIHRoaXMuc3RyZWFrICs9IDE7XG4gICAgICB0aGlzLnByZWRpY3Rpb25zQ29ycmVjdCArPSAxO1xuICAgICAgcG9pbnRzID0gMTAwICsgc3RlcEJvbnVzICsgTWF0aC5taW4oODAsICh0aGlzLnN0cmVhayAtIDEpICogMjApO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aWVyID0gJ21pc3MnO1xuICAgICAgdGhpcy5zdHJlYWsgPSAwO1xuICAgICAgcG9pbnRzID0gMDtcbiAgICB9XG5cbiAgICB0aGlzLnNjb3JlICs9IHBvaW50cztcblxuICAgIC8vIFVucGF1c2Ugc28gdGhlIHBsYXllciB3YXRjaGVzIHRoZSBsaXZlIHNpbXVsYXRpb24gdmVyaWZ5IHRoZWlyIHByZWRpY3Rpb24hXG4gICAgdGhpcy5wYXVzZWQgPSBmYWxzZTtcblxuICAgIGNvbnN0IGRlZiA9IFNDRU5BUklPU1t0aGlzLnNjZW5hcmlvXTtcbiAgICBjb25zdCByZXN1bHQ6IFByZWRpY3Rpb25SZXN1bHQgPSB7XG4gICAgICBwcmVkaWN0ZWQsXG4gICAgICBhY3R1YWwsXG4gICAgICBwZXJjZW50RXJyb3IsXG4gICAgICB0aWVyLFxuICAgICAgcG9pbnRzQXdhcmRlZDogcG9pbnRzLFxuICAgICAgZm9ybXVsYVN1bW1hcnk6IGRlZi5mb3JtYXRIaW50KG0pLFxuICAgIH07XG5cbiAgICB0aGlzLmVtaXQoJ3ByZWRpY3Rpb25DaGVja2VkJywgcmVzdWx0KTtcbiAgICB0aGlzLmVtaXQoJ3N0YXRlQ2hhbmdlJywgdGhpcy5nZXRTbmFwc2hvdCgpKTtcbiAgICByZXR1cm4gcmVzdWx0O1xuICB9XG5cbiAgcHVibGljIHN0ZXAoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNhZmVEdCA9IE1hdGgubWluKDAuMSwgTWF0aC5tYXgoMCwgZHQpKTtcbiAgICBpZiAoc2FmZUR0IDw9IDApIHJldHVybjtcblxuICAgIHRoaXMuZWxhcHNlZCArPSBzYWZlRHQ7XG5cbiAgICAvLyBUaXRsZSBzY3JlZW4gcnVucyBhIGdlbnRsZSBsaXZlIHByZXZpZXcgb2YgdGhlIGNvbmljYWwgdGFua1xuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgICAgdGhpcy5zdGVwU2NlbmFyaW9QaHlzaWNzKHNhZmVEdCAqIDAuNzUpO1xuICAgICAgdGhpcy5wcmVzc3VyZSA9IDI0ICsgTWF0aC5zaW4odGhpcy5lbGFwc2VkICogMS44KSAqIDM7XG4gICAgICB0aGlzLnNhbXBsZUhpc3Rvcnkoc2FmZUR0KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLnBhdXNlZCkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIHRoaXMuc3RlcFNjZW5hcmlvUGh5c2ljcyhzYWZlRHQpO1xuICAgIHRoaXMuc3RlcFByZXNzdXJlQW5kQ2xvZ3Moc2FmZUR0KTtcbiAgICB0aGlzLnNhbXBsZUhpc3Rvcnkoc2FmZUR0KTtcbiAgfVxuXG4gIHByaXZhdGUgc3RlcFNjZW5hcmlvUGh5c2ljcyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgcmF0ZSA9IHRoaXMuZmxvd1JhdGU7XG4gICAgaWYgKHRoaXMuc2NlbmFyaW8gPT09ICdjb25lJykge1xuICAgICAgY29uc3QgY3VycmVudFYgPSAoTWF0aC5QSSAvIDEyKSAqIE1hdGgucG93KHRoaXMuc3RhdGVWYWwsIDMpO1xuICAgICAgY29uc3QgbmV4dFYgPSBjdXJyZW50ViArIHJhdGUgKiBkdDtcbiAgICAgIGxldCBuZXh0SCA9IE1hdGguY2JydCgoMTIgKiBuZXh0VikgLyBNYXRoLlBJKTtcbiAgICAgIGlmIChuZXh0SCA+PSBDT05FX0hFSUdIVCAqIDAuOTcpIHtcbiAgICAgICAgLy8gQXV0by1kcmFpbiBjeWNsZSBjbGVhbmx5IHNvIHRoZSB0YW5rIHN0YXlzIGxpdmUgaW4gc2FuZGJveCBtb2RlXG4gICAgICAgIG5leHRIID0gMS4yNTtcbiAgICAgICAgdGhpcy5yYXRlSGlzdG9yeSA9IFtdO1xuICAgICAgfVxuICAgICAgdGhpcy5zdGF0ZVZhbCA9IE1hdGgubWF4KDAuOSwgbmV4dEgpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5zY2VuYXJpbyA9PT0gJ3JpcHBsZScpIHtcbiAgICAgIGxldCBuZXh0UiA9IHRoaXMuc3RhdGVWYWwgKyByYXRlICogZHQ7XG4gICAgICBpZiAobmV4dFIgPj0gUklQUExFX01BWF9SICogMC45Nikge1xuICAgICAgICBuZXh0UiA9IDAuODtcbiAgICAgICAgdGhpcy5yYXRlSGlzdG9yeSA9IFtdO1xuICAgICAgfVxuICAgICAgdGhpcy5zdGF0ZVZhbCA9IE1hdGgubWF4KDAuNiwgbmV4dFIpO1xuICAgIH0gZWxzZSB7XG4gICAgICBsZXQgbmV4dFggPSB0aGlzLnN0YXRlVmFsICsgcmF0ZSAqIGR0O1xuICAgICAgaWYgKG5leHRYID49IDkuMjUpIHtcbiAgICAgICAgbmV4dFggPSAyLjA7XG4gICAgICAgIHRoaXMucmF0ZUhpc3RvcnkgPSBbXTtcbiAgICAgIH1cbiAgICAgIHRoaXMuc3RhdGVWYWwgPSBNYXRoLm1heCgxLjUsIG5leHRYKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN0ZXBQcmVzc3VyZUFuZENsb2dzKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkZWYgPSBTQ0VOQVJJT1NbdGhpcy5zY2VuYXJpb107XG4gICAgY29uc3QgZmxvd05vcm0gPSB0aGlzLmZsb3dSYXRlIC8gTWF0aC5tYXgoMC4xLCBkZWYubWF4SW5wdXRSYXRlKTtcblxuICAgIGlmICghdGhpcy5jbG9nQWN0aXZlKSB7XG4gICAgICAvLyBOb21pbmFsIHByZXNzdXJlIHRyYWNrcyBmbG93IHJhdGUgZ2VudGx5XG4gICAgICBjb25zdCB0YXJnZXRQID0gMTIgKyBmbG93Tm9ybSAqIDM2O1xuICAgICAgdGhpcy5wcmVzc3VyZSArPSAodGFyZ2V0UCAtIHRoaXMucHJlc3N1cmUpICogTWF0aC5taW4oMSwgZHQgKiAyLjQpO1xuXG4gICAgICBpZiAoZmxvd05vcm0gPiAwLjI1KSB7XG4gICAgICAgIHRoaXMuY2xvZ1RpbWVyIC09IGR0O1xuICAgICAgICBpZiAodGhpcy5jbG9nVGltZXIgPD0gMCkge1xuICAgICAgICAgIHRoaXMudHJpZ2dlckNsb2coKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICAvLyBEdXJpbmcgYSBjbG9nLCBoaWdoIGZsb3cgc3Bpa2VzIHByZXNzdXJlIHJhcGlkbHk7IGxvd2VyaW5nIGZsb3cgcmVsaWV2ZXMgJiBjbGVhcnMgaXQhXG4gICAgICBjb25zdCBzYWZlRmxvd05vcm0gPSAwLjM1O1xuICAgICAgaWYgKGZsb3dOb3JtID4gc2FmZUZsb3dOb3JtKSB7XG4gICAgICAgIGNvbnN0IHJpc2VSYXRlID0gOSArIChmbG93Tm9ybSAtIHNhZmVGbG93Tm9ybSkgKiAzNCAqIHRoaXMuY2xvZ1NldmVyaXR5O1xuICAgICAgICB0aGlzLnByZXNzdXJlID0gTWF0aC5taW4oMTAwLCB0aGlzLnByZXNzdXJlICsgcmlzZVJhdGUgKiBkdCk7XG4gICAgICAgIHRoaXMubG93Rmxvd0NsZWFyVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLmxvd0Zsb3dDbGVhclRpbWVyIC0gZHQgKiAwLjUpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gUGxheWVyIGRpYWxlZCBkb3duIHRoZSBpbnRha2UgdmFsdmUgXHUyMDE0IHByZXNzdXJlIGRyb3BzIGFuZCBjbG9nIGZsdXNoZXMgY2xlYW5seSFcbiAgICAgICAgdGhpcy5wcmVzc3VyZSA9IE1hdGgubWF4KDE4LCB0aGlzLnByZXNzdXJlIC0gMjIgKiBkdCk7XG4gICAgICAgIHRoaXMubG93Rmxvd0NsZWFyVGltZXIgKz0gZHQ7XG4gICAgICAgIGlmICh0aGlzLmxvd0Zsb3dDbGVhclRpbWVyID49IDEuNSkge1xuICAgICAgICAgIHRoaXMuY2xlYXJDbG9nKDEyMCk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIEVtaXQgc3BhcmtzIHdoZW4gcHJlc3N1cmUgYXBwcm9hY2hlcyBjcml0aWNhbCBsaW1pdHNcbiAgICAgIGlmICh0aGlzLnByZXNzdXJlID49IDcwKSB7XG4gICAgICAgIHRoaXMuc3BhcmtDb29sZG93biAtPSBkdDtcbiAgICAgICAgaWYgKHRoaXMuc3BhcmtDb29sZG93biA8PSAwKSB7XG4gICAgICAgICAgdGhpcy5zcGFya0Nvb2xkb3duID0gTWF0aC5tYXgoMC4xMiwgMC40MiAtICgodGhpcy5wcmVzc3VyZSAtIDcwKSAvIDMwKSAqIDAuMjgpO1xuICAgICAgICAgIHRoaXMuZW1pdCgnc3BhcmtCdXJzdCcsICh0aGlzLnByZXNzdXJlIC0gNjUpIC8gMzUpO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIEJsb3dvdXQgYXQgMTAwJVxuICAgICAgaWYgKHRoaXMucHJlc3N1cmUgPj0gMTAwKSB7XG4gICAgICAgIHRoaXMubGl2ZXMgPSBNYXRoLm1heCgwLCB0aGlzLmxpdmVzIC0gMSk7XG4gICAgICAgIHRoaXMuY2xvZ0FjdGl2ZSA9IGZhbHNlO1xuICAgICAgICB0aGlzLmNsb2dTZXZlcml0eSA9IDA7XG4gICAgICAgIHRoaXMucHJlc3N1cmUgPSAyNTtcbiAgICAgICAgdGhpcy5jbG9nVGltZXIgPSAxNjtcbiAgICAgICAgdGhpcy5zdHJlYWsgPSAwO1xuICAgICAgICB0aGlzLmVtaXQoJ3BpcGVCbG93b3V0JywgdGhpcy5saXZlcyk7XG4gICAgICAgIGlmICh0aGlzLmxpdmVzIDw9IDApIHtcbiAgICAgICAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgICAgICAgdGhpcy5wYXVzZWQgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuZW1pdCgnc3RhdGVDaGFuZ2UnLCB0aGlzLmdldFNuYXBzaG90KCkpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc2FtcGxlSGlzdG9yeShkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5oaXN0b3J5U2FtcGxlVGltZXIgKz0gZHQ7XG4gICAgaWYgKHRoaXMuaGlzdG9yeVNhbXBsZVRpbWVyID49IDAuMTIpIHtcbiAgICAgIHRoaXMuaGlzdG9yeVNhbXBsZVRpbWVyID0gMDtcbiAgICAgIHRoaXMucmF0ZUhpc3RvcnkucHVzaChNYXRoLmFicyh0aGlzLm1ldHJpY3Mub3V0cHV0UmF0ZSkpO1xuICAgICAgaWYgKHRoaXMucmF0ZUhpc3RvcnkubGVuZ3RoID4gNzApIHtcbiAgICAgICAgdGhpcy5yYXRlSGlzdG9yeS5zaGlmdCgpO1xuICAgICAgfVxuICAgIH1cbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUEsYUFBTyxVQUFVLFdBQVc7QUFBQTtBQUFBOzs7QUNBNUI7QUFBQTtBQUFBO0FBRUEsVUFBSSxNQUFNLE9BQU8sVUFBVTtBQUEzQixVQUNJLFNBQVM7QUFTYixlQUFTLFNBQVM7QUFBQSxNQUFDO0FBU25CLFVBQUksT0FBTyxRQUFRO0FBQ2pCLGVBQU8sWUFBWSx1QkFBTyxPQUFPLElBQUk7QUFNckMsWUFBSSxDQUFDLElBQUksT0FBTyxFQUFFLFVBQVcsVUFBUztBQUFBLE1BQ3hDO0FBV0EsZUFBUyxHQUFHLElBQUksU0FBUyxNQUFNO0FBQzdCLGFBQUssS0FBSztBQUNWLGFBQUssVUFBVTtBQUNmLGFBQUssT0FBTyxRQUFRO0FBQUEsTUFDdEI7QUFhQSxlQUFTLFlBQVksU0FBUyxPQUFPLElBQUksU0FBUyxNQUFNO0FBQ3RELFlBQUksT0FBTyxPQUFPLFlBQVk7QUFDNUIsZ0JBQU0sSUFBSSxVQUFVLGlDQUFpQztBQUFBLFFBQ3ZEO0FBRUEsWUFBSSxXQUFXLElBQUksR0FBRyxJQUFJLFdBQVcsU0FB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VyxLQUFLLEVBQUU7QUFBQSxRQUNwQjtBQUNBLFlBQUksVUFBVSxXQUFXLFlBQVksQ0FBQztBQUFBLE1BQ3hDO0FBQUEsTUFDQSxRQUFRO0FBQ04sbUJBQVcsVUFBVSxJQUFJO0FBQUEsTUFDM0I7QUFBQSxNQUNBLFNBQVM7QUFDUCxtQkFBVyxVQUFVLEtBQUs7QUFBQSxNQUM1QjtBQUFBLE1BQ0EsUUFBUTtBQUNOLG1CQUFXLFVBQVU7QUFBQSxNQUN2QjtBQUFBLE1BQ0EsVUFBVTtBQUNSLG1CQUFXLFlBQVk7QUFBQSxNQUN6QjtBQUFBLE1BQ0EsZUFBZSxJQUFnQjtBQUM3QixtQkFBVyxlQUFlLEVBQUU7QUFBQSxNQUM5QjtBQUFBLE1BQ0EsWUFBWSxNQUFjO0FBQ3hCLG1CQUFXLFlBQVksSUFBSTtBQUFBLE1BQzdCO0FBQUEsTUFDQSxjQUFjO0FBQ1osbUJBQVcsWUFBWTtBQUFBLE1BQ3pCO0FBQUEsTUFDQSxZQUFZO0FBQ1YsbUJBQVcsVUFBVTtBQUFBLE1BQ3ZCO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFFQSxPQUFLLEtBQUs7IiwKICAibmFtZXMiOiBbIkV2ZW50RW1pdHRlciIsICJpbXBvcnRfcGhhc2VyIiwgIlBoYXNlciIsICJFdmVudEVtaXR0ZXIiLCAiUGhhc2VyIl0KfQo=
