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

  // ../tmp/pf-build-phaser-shim-1aaOHT/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-1aaOHT/phaser-global-shim.cjs"(exports, module) {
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

  // src/scenes/CommandDeckScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // src/data/stations.ts
  var STARTING_FUNDS = 45e4;
  var STARTING_CARBON = 120;
  var CARBON_NEUTRAL_THRESHOLD = 100;
  var STATIONS = [
    {
      id: 1,
      shortName: "Impact Brief",
      title: "Environmental Impact Brief",
      discipline: "ELA / RHETORIC AUDIT",
      spriteKey: "console_env",
      accentHex: 1096065,
      accentCss: "#10b981",
      nx: 0.14,
      ny: 0.48
    },
    {
      id: 2,
      shortName: "Solar Grid",
      title: "Solar Microgrid & Battery Sizing",
      discipline: "PHYSICS / APPLIED MATH",
      spriteKey: "console_solar",
      accentHex: 16096779,
      accentCss: "#f59e0b",
      nx: 0.3,
      ny: 0.72
    },
    {
      id: 3,
      shortName: "Survey Data",
      title: "Community Survey Verification",
      discipline: "STATISTICS / DATA SCIENCE",
      spriteKey: "console_survey",
      accentHex: 2282478,
      accentCss: "#22d3ee",
      nx: 0.5,
      ny: 0.79
    },
    {
      id: 4,
      shortName: "5-Yr Budget",
      title: "5-Year Break-Even Budget",
      discipline: "FINANCIAL LITERACY",
      spriteKey: "console_budget",
      accentHex: 3462041,
      accentCss: "#34d399",
      nx: 0.7,
      ny: 0.72
    },
    {
      id: 5,
      shortName: "Launch Memo",
      title: "Executive Launch Memo",
      discipline: "CROSS-CURRICULAR SYNTHESIS",
      spriteKey: "console_memo",
      accentHex: 16498468,
      accentCss: "#fbbf24",
      nx: 0.86,
      ny: 0.48
    }
  ];
  var STATION_1_PASSAGES = [
    {
      id: "stormwater",
      heading: "Claim 1: Site Stormwater & Parking",
      excerpt: '"Either we pave the entire 2-acre east lot for maximum parking, or the community hub will have zero visitors and fail immediately."',
      flawOptions: [
        "False Dichotomy (presents only two extreme choices)",
        "Cherry-Picked Data (uses an outlier month)",
        "Unverified Projection (relies on hearsay)"
      ],
      correctFlawIndex: 0,
      revisionOptions: [
        "Install permeable paving on 0.6 acres while preserving 1.4 acres as a bioswale wetland buffer, supporting transit and 40 shared stalls.",
        "Pave 1.8 acres with standard asphalt so parking is always empty and expand drainage pipes later if flooding occurs.",
        "Eliminate all vehicle access and assume every visitor will walk regardless of mobility needs."
      ],
      correctRevisionIndex: 0,
      explanation: 'Framing development as "pave everything or fail" is a false dichotomy. Permeable paving plus a bioswale buffer satisfies both access and watershed protection.'
    },
    {
      id: "solar_irradiance",
      heading: "Claim 2: Solar Irradiance Baseline",
      excerpt: `"Last July's record heatwave delivered 7.8 peak sun hours per day, proving our roof will generate 7.8 peak hours every day of the year."`,
      flawOptions: [
        "Appeal to Emotion (uses sentimental language)",
        "Cherry-Picked Data (generalizes from a single peak outlier)",
        "False Dichotomy (ignores middle options)"
      ],
      correctFlawIndex: 1,
      revisionOptions: [
        "Assume 7.0 peak sun hours year-round because summer afternoons are sunny.",
        "Use the 10-year NOAA regional annual average of 5.0 peak sun hours/day to model reliable year-round solar generation.",
        "Skip irradiance modeling and size panels by roof square footage alone."
      ],
      correctRevisionIndex: 1,
      explanation: "Extrapolating an entire year from one record July week is cherry-picked data. Engineering requires the 10-year annual average (5.0 peak sun hrs/day)."
    },
    {
      id: "air_quality",
      heading: "Claim 3: Emissions & Air Quality",
      excerpt: `"Anyone who truly cares about our children's future knows this building will effortlessly erase all neighborhood pollution overnight."`,
      flawOptions: [
        "Cherry-Picked Data (selects favorable dates)",
        "Unverified Projection (quotes an unnamed source)",
        "Appeal to Emotion (substitutes sentiment for measurable evidence)"
      ],
      correctFlawIndex: 2,
      revisionOptions: [
        "Remind readers that clean air is inspiring so technical metrics are unnecessary.",
        "Replacing natural-gas HVAC with all-electric heat pumps and rooftop solar is projected to cut site emissions by 140 tCO2e annually.",
        "Promise zero regional traffic emissions within 30 days of opening."
      ],
      correctRevisionIndex: 1,
      explanation: 'Guilt-framing ("anyone who truly cares") without metrics is an appeal to emotion. Specifying heat pumps + solar yielding 140 tCO2e/yr provides verifiable impact.'
    },
    {
      id: "zero_waste",
      heading: "Claim 4: Zero-Waste Operations",
      excerpt: `"A neighboring town's mayor casually mentioned their center recycles almost everything, so we can guarantee 100% landfill diversion on Day 1."`,
      flawOptions: [
        "Unverified Projection (anecdote treated as guaranteed metric)",
        "False Dichotomy (forces an either/or choice)",
        "Appeal to Emotion (triggers fear or guilt)"
      ],
      correctFlawIndex: 0,
      revisionOptions: [
        "Keep the 100% Day-1 guarantee because ambitious slogans motivate staff.",
        "Avoid setting any recycling target so the hub cannot miss expectations.",
        "Contract a certified municipal composting and recycling hauler with quarterly waste audits targeting 85% verified diversion in Year 1."
      ],
      correctRevisionIndex: 2,
      explanation: "Casual secondhand anecdotes cannot guarantee 100% diversion. Certified haulers and quarterly audits establish an achievable, verifiable 85% Year-1 target."
    }
  ];
  var SOLAR_SPEC = {
    dailyLoadKwh: 240,
    systemEfficiency: 0.8,
    batteryDoD: 0.8,
    requiredAutonomyDays: 2,
    costPerSolarKw: 2200,
    costPerBatteryKwh: 350,
    optimalCostCeiling: 36e4,
    minSolarKw: 30,
    maxSolarKw: 100,
    stepSolarKw: 5,
    minBatteryKwh: 300,
    maxBatteryKwh: 900,
    stepBatteryKwh: 50
  };
  var SURVEY_SPEC = {
    totalSample: 400,
    marginOfErrorPct: 4.9,
    districts: [
      {
        name: "District A (Northside)",
        popSharePct: 60,
        surveyed: 150,
        yesCount: 120,
        yesPct: 80
      },
      {
        name: "District B (Riverview)",
        popSharePct: 40,
        surveyed: 250,
        yesCount: 150,
        yesPct: 60
      }
    ],
    biasOptions: [
      "District B was oversampled (62.5% of respondents vs. 40% of town population), pulling the raw average down.",
      "The sample size of n = 400 is too small to compute percentages for two districts.",
      "District A's 80% support should be applied directly to the whole town without weighting."
    ],
    correctBiasIndex: 0,
    weightedOptions: [67.5, 70, 72, 75],
    correctWeighted: 72,
    conservativeOptions: [62, 67, 72, 77],
    correctConservative: 67,
    verifiedAnnualRevenue: 96e3
  };
  var BUDGET_SPEC = {
    stateCleanGrant: 12e4,
    bondInterestMultiplier: 1.18,
    // 5-year amortized total repayment factor (~6.5% APR)
    feeTiers: [
      {
        id: "low",
        label: "Accessible ($15/mo)",
        annualBonus: 0,
        carbonDelta: 15,
        note: "Maximum community access (+15 tCO2e)"
      },
      {
        id: "balanced",
        label: "Balanced ($25/mo)",
        annualBonus: 24e3,
        carbonDelta: 5,
        note: "+$24k/yr revenue (+5 tCO2e)"
      },
      {
        id: "premium",
        label: "Premium ($40/mo)",
        annualBonus: 42e3,
        carbonDelta: -10,
        note: "+$42k/yr revenue (-10 tCO2e access loss)"
      }
    ],
    omPrograms: [
      {
        id: "standard",
        label: "Standard O&M",
        setupCost: 0,
        annualOm: 52e3,
        year4Penalty: 0,
        carbonDelta: 0,
        note: "$52k/yr operating cost"
      },
      {
        id: "smart",
        label: "Smart Automation",
        setupCost: 2e4,
        annualOm: 4e4,
        year4Penalty: 0,
        carbonDelta: 10,
        note: "$20k setup, saves $12k/yr (+10 tCO2e)"
      },
      {
        id: "deferred",
        label: "Deferred Maint.",
        setupCost: 0,
        annualOm: 46e3,
        year4Penalty: 24e3,
        carbonDelta: -12,
        note: "Risks $24k Yr-4 repair (-12 tCO2e)"
      }
    ]
  };
  var MEMO_RECOMMENDATIONS = [
    {
      id: "balanced_launch",
      text: "Approve immediate Phase-1 launch: the audited 140 tCO2e/yr carbon plan, 2-day resilient solar microgrid, conservative 67% utilization forecast, and fully funded 5-year debt-free budget meet every civic benchmark.",
      isBest: true,
      feedback: "Clear, evidence-backed executive synthesis connecting all four verified stations."
    },
    {
      id: "delay_solar",
      text: "Postpone the solar microgrid indefinitely and rely on fossil-fuel grid power to maximize short-term cash reserves.",
      isBest: false,
      feedback: "Canceling the microgrid breaks the carbon-neutral mandate and invalidates Station 2's verified engineering."
    },
    {
      id: "double_fees",
      text: "Double community user fees above survey benchmarks so the hub generates profit in Year 1 regardless of neighborhood access.",
      isBest: false,
      feedback: "Pricing out residents contradicts the verified survey utilization model and undermines the community hub mission."
    }
  ];

  // src/scenes/CommandDeckScene.ts
  var CommandDeckScene = class extends import_phaser.default.Scene {
    mission;
    soundMgr;
    deckBg;
    hubSprite;
    hubGlowGfx;
    conduitGfx;
    packetGfx;
    ceremonyGfx;
    nodes = [];
    packets = [];
    confetti = [];
    worldW = 1280;
    worldH = 720;
    hubX = 640;
    hubY = 230;
    elapsed = 0;
    // Ribbon-cutting animation state
    ceremonyActive = false;
    ceremonyTimer = 0;
    ribbonSnipped = false;
    // Smooth camera zoom target
    targetCamX = 640;
    targetCamY = 360;
    targetZoom = 1;
    onResizeBound;
    onStateChangedBound;
    onStationVerifiedBound;
    onStationFocusedBound;
    onCeremonyBound;
    onResetBound;
    constructor(mission, soundMgr) {
      super({ key: "CommandDeckScene" });
      this.mission = mission;
      this.soundMgr = soundMgr;
    }
    init(data) {
      if (data?.mission) this.mission = data.mission;
      if (data?.soundMgr) this.soundMgr = data.soundMgr;
      this.nodes = [];
      this.packets = [];
      this.confetti = [];
      this.ceremonyActive = false;
      this.ceremonyTimer = 0;
      this.ribbonSnipped = false;
      this.elapsed = 0;
    }
    preload() {
      this.load.image("command_deck", "assets/backgrounds/command_deck.png");
      this.load.image("hub_hologram", "assets/sprites/hub_hologram.png");
      for (const s of STATIONS) {
        this.load.image(s.spriteKey, `assets/sprites/${s.spriteKey}.png`);
      }
    }
    create() {
      this.worldW = this.scale.width || 1280;
      this.worldH = this.scale.height || 720;
      this.deckBg = this.add.image(this.worldW / 2, this.worldH / 2, "command_deck");
      this.deckBg.setDepth(0);
      this.conduitGfx = this.add.graphics().setDepth(2);
      this.packetGfx = this.add.graphics().setDepth(3);
      this.hubGlowGfx = this.add.graphics().setDepth(4);
      this.hubSprite = this.add.image(this.hubX, this.hubY, "hub_hologram").setDepth(5);
      for (const st of STATIONS) {
        const container = this.add.container(0, 0).setDepth(10);
        const ring = this.add.graphics();
        const sprite = this.add.image(0, 0, st.spriteKey);
        const badgeBg = this.add.graphics();
        const labelText = this.add.text(0, 0, `0${st.id} ${st.shortName.toUpperCase()}`, {
          fontFamily: '"Chakra Petch", sans-serif',
          fontSize: "13px",
          fontStyle: "bold",
          color: "#f8fafc",
          align: "center"
        }).setOrigin(0.5, 0.5);
        const statusText = this.add.text(0, 0, "LOCKED", {
          fontFamily: '"Space Mono", monospace',
          fontSize: "10px",
          fontStyle: "bold",
          color: "#94a3b8",
          align: "center"
        }).setOrigin(0.5, 0.5);
        container.add([ring, sprite, badgeBg, labelText, statusText]);
        sprite.setInteractive({ useHandCursor: true });
        sprite.on("pointerdown", () => {
          if (this.mission.snapshot.screen !== "playing") return;
          if (this.mission.isStationUnlocked(st.id)) {
            this.soundMgr.playOpen();
            this.mission.focusStation(st.id);
          } else {
            this.soundMgr.playError();
            this.tweens.add({
              targets: container,
              x: node.worldX + 6,
              duration: 50,
              yoyo: true,
              repeat: 2,
              onComplete: () => {
                container.x = node.worldX;
              }
            });
          }
        });
        sprite.on("pointerover", () => {
          if (this.mission.snapshot.screen === "playing" && this.mission.isStationUnlocked(st.id)) {
            this.tweens.add({
              targets: sprite,
              scale: node.baseScale * 1.07,
              duration: 140,
              ease: "Quad.easeOut"
            });
          }
        });
        sprite.on("pointerout", () => {
          this.tweens.add({
            targets: sprite,
            scale: node.baseScale,
            duration: 140,
            ease: "Quad.easeOut"
          });
        });
        const node = {
          id: st.id,
          container,
          sprite,
          ring,
          badgeBg,
          labelText,
          statusText,
          worldX: 0,
          worldY: 0,
          baseScale: 0.45
        };
        this.nodes.push(node);
      }
      this.ceremonyGfx = this.add.graphics().setDepth(30);
      this.seedAmbientPackets();
      this.layoutDeck(this.worldW, this.worldH);
      this.refreshNodeVisuals();
      this.onResizeBound = (gameSize) => {
        this.layoutDeck(gameSize.width, gameSize.height);
      };
      this.scale.on("resize", this.onResizeBound);
      this.onStateChangedBound = () => this.refreshNodeVisuals();
      this.onStationVerifiedBound = (id) => this.spawnVerificationBurst(id);
      this.onStationFocusedBound = (id) => this.updateCameraFocus(id);
      this.onCeremonyBound = () => this.triggerCeremony();
      this.onResetBound = () => {
        this.ceremonyActive = false;
        this.ceremonyTimer = 0;
        this.ribbonSnipped = false;
        this.confetti = [];
        this.ceremonyGfx.clear();
        this.updateCameraFocus(null);
        this.refreshNodeVisuals();
      };
      this.mission.on("stateChanged", this.onStateChangedBound);
      this.mission.on("stationVerified", this.onStationVerifiedBound);
      this.mission.on("stationFocused", this.onStationFocusedBound);
      this.mission.on("ceremonyStarted", this.onCeremonyBound);
      this.mission.on("reset", this.onResetBound);
      this.events.once("shutdown", () => {
        if (this.onResizeBound) this.scale.off("resize", this.onResizeBound);
        if (this.onStateChangedBound) this.mission.off("stateChanged", this.onStateChangedBound);
        if (this.onStationVerifiedBound) this.mission.off("stationVerified", this.onStationVerifiedBound);
        if (this.onStationFocusedBound) this.mission.off("stationFocused", this.onStationFocusedBound);
        if (this.onCeremonyBound) this.mission.off("ceremonyStarted", this.onCeremonyBound);
        if (this.onResetBound) this.mission.off("reset", this.onResetBound);
      });
      this.game.events.emit("deck-ready");
    }
    layoutDeck(w, h) {
      this.worldW = Math.max(320, w);
      this.worldH = Math.max(240, h);
      const bgTex = this.textures.get("command_deck").getSourceImage();
      const bgScale = Math.max(this.worldW / (bgTex.width || 2048), this.worldH / (bgTex.height || 1024));
      this.deckBg.setPosition(this.worldW / 2, this.worldH / 2).setScale(bgScale);
      const isShortLandscape = this.worldH < 480 && this.worldW > this.worldH;
      const topSafe = isShortLandscape ? 54 : w < 700 ? 78 : 74;
      const bottomSafe = isShortLandscape ? 66 : 74;
      const usableH = Math.max(160, this.worldH - topSafe - bottomSafe);
      const minDim = Math.min(this.worldW, usableH);
      this.hubX = this.worldW * 0.5;
      this.hubY = topSafe + usableH * (isShortLandscape ? 0.28 : 0.27);
      const hubScale = import_phaser.default.Math.Clamp(minDim * (isShortLandscape ? 0.44 : 0.48) / 512, 0.22, 0.58);
      this.hubSprite.setPosition(this.hubX, this.hubY).setScale(hubScale);
      const isPortrait = this.worldH > this.worldW * 1.05;
      const consoleScale = import_phaser.default.Math.Clamp(minDim * (isPortrait ? 0.24 : isShortLandscape ? 0.27 : 0.28) / 256, 0.24, 0.56);
      const labelOffsetY = 128 * consoleScale + (isShortLandscape ? 18 : 22);
      for (let i = 0; i < STATIONS.length; i++) {
        const st = STATIONS[i];
        const node = this.nodes[i];
        if (!node) continue;
        if (isPortrait) {
          const portraitCoords = [
            [0.24, 0.56],
            [0.76, 0.56],
            [0.5, 0.72],
            [0.24, 0.88],
            [0.76, 0.88]
          ];
          node.worldX = this.worldW * portraitCoords[i][0];
          node.worldY = topSafe + usableH * portraitCoords[i][1];
        } else {
          node.worldX = this.worldW * st.nx;
          const yNorm = isShortLandscape ? Math.min(st.ny - 0.1, 0.67) : st.ny - 0.04;
          node.worldY = topSafe + usableH * yNorm;
        }
        node.baseScale = consoleScale;
        node.container.setPosition(node.worldX, node.worldY);
        node.sprite.setScale(consoleScale);
        node.labelText.setPosition(0, labelOffsetY);
        node.statusText.setPosition(0, labelOffsetY + 15);
      }
      this.updateCameraFocus(this.mission.snapshot.focusedStation);
      this.refreshNodeVisuals();
    }
    updateCameraFocus(id) {
      if (id === null) {
        this.targetCamX = this.worldW / 2;
        this.targetCamY = this.worldH / 2;
        this.targetZoom = 1;
      } else {
        const node = this.nodes[id - 1];
        if (node) {
          this.targetCamX = node.worldX;
          this.targetCamY = node.worldY;
          this.targetZoom = 1.24;
        }
      }
    }
    refreshNodeVisuals() {
      const snap = this.mission.snapshot;
      const completedCount = snap.completedStations.length;
      const hubAlpha = 0.45 + completedCount / 5 * 0.55;
      this.hubSprite.setAlpha(hubAlpha);
      for (let i = 0; i < this.nodes.length; i++) {
        const node = this.nodes[i];
        const st = STATIONS[i];
        const done = snap.completedStations.includes(st.id);
        const isActive = snap.activeStation === st.id && !done;
        const unlocked = this.mission.isStationUnlocked(st.id);
        node.sprite.setAlpha(unlocked ? 1 : 0.48);
        node.badgeBg.clear();
        const plateW = 132;
        const plateH = 34;
        const plateY = node.labelText.y - 10;
        const borderCol = done ? 1096065 : isActive ? 2282478 : 4674921;
        node.badgeBg.fillStyle(594468, 0.92);
        node.badgeBg.fillRoundedRect(-plateW / 2, plateY, plateW, plateH, 6);
        node.badgeBg.lineStyle(1.5, borderCol, unlocked ? 0.95 : 0.45);
        node.badgeBg.strokeRoundedRect(-plateW / 2, plateY, plateW, plateH, 6);
        if (done) {
          node.statusText.setText("\u2713 VERIFIED").setColor("#34d399");
        } else if (isActive) {
          node.statusText.setText("\u25CF ACTIVE").setColor("#22d3ee");
        } else {
          node.statusText.setText("LOCKED").setColor("#64748b");
        }
      }
    }
    seedAmbientPackets() {
      this.packets = [];
      for (let i = 0; i < 4; i++) {
        this.packets.push({
          fromIdx: i,
          toIdx: i + 1,
          t: i * 0.25,
          speed: 0.32,
          color: 2282478,
          burst: false
        });
      }
      this.packets.push({
        fromIdx: 4,
        toIdx: 5,
        t: 0.5,
        speed: 0.28,
        color: 16498468,
        burst: false
      });
    }
    spawnVerificationBurst(stationId) {
      const idx = stationId - 1;
      const nextIdx = stationId < 5 ? idx + 1 : 5;
      this.soundMgr.playConduit();
      for (let k = 0; k < 5; k++) {
        this.packets.push({
          fromIdx: idx,
          toIdx: nextIdx,
          t: -k * 0.08,
          speed: 0.95,
          color: 3462041,
          burst: true
        });
        this.packets.push({
          fromIdx: idx,
          toIdx: 5,
          t: -k * 0.09,
          speed: 0.85,
          color: STATIONS[idx].accentHex,
          burst: true
        });
      }
    }
    triggerCeremony() {
      this.ceremonyActive = true;
      this.ceremonyTimer = 0;
      this.ribbonSnipped = false;
      this.updateCameraFocus(null);
      this.soundMgr.playFanfare();
    }
    spawnConfetti() {
      const palette = [2282478, 1096065, 16498468, 16007006, 10980346, 16317180];
      for (let i = 0; i < 90; i++) {
        const angle = import_phaser.default.Math.FloatBetween(0, Math.PI * 2);
        const speed = import_phaser.default.Math.FloatBetween(90, 340);
        this.confetti.push({
          x: this.hubX + import_phaser.default.Math.FloatBetween(-40, 40),
          y: this.hubY + import_phaser.default.Math.FloatBetween(-20, 20),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 120,
          rot: import_phaser.default.Math.FloatBetween(0, Math.PI * 2),
          vrot: import_phaser.default.Math.FloatBetween(-8, 8),
          size: import_phaser.default.Math.FloatBetween(5, 10),
          color: palette[i % palette.length],
          life: import_phaser.default.Math.FloatBetween(2.2, 4)
        });
      }
    }
    getPointPos(idx) {
      if (idx === 5) return { x: this.hubX, y: this.hubY };
      const n = this.nodes[idx];
      return n ? { x: n.worldX, y: n.worldY } : { x: this.hubX, y: this.hubY };
    }
    stepSimulation(dtSec) {
      this.elapsed += dtSec;
      const cam = this.cameras.main;
      const lerp = Math.min(1, dtSec * 6.5);
      cam.zoom = import_phaser.default.Math.Linear(cam.zoom, this.targetZoom, lerp);
      const curX = cam.scrollX + cam.width / 2;
      const curY = cam.scrollY + cam.height / 2;
      cam.centerOn(
        import_phaser.default.Math.Linear(curX, this.targetCamX, lerp),
        import_phaser.default.Math.Linear(curY, this.targetCamY, lerp)
      );
      this.drawHubGlow();
      this.drawStationRings();
      this.drawConduitsAndPackets(dtSec);
      if (this.ceremonyActive) {
        this.updateCeremony(dtSec);
      }
    }
    update(_time, delta) {
      const dtSec = Math.min(delta / 1e3, 0.05);
      this.stepSimulation(dtSec);
    }
    drawHubGlow() {
      this.hubGlowGfx.clear();
      const completed = this.mission.snapshot.completedStations.length;
      const baseR = 165 * this.hubSprite.scaleX;
      const pulse = Math.sin(this.elapsed * 2.2) * 5;
      const ringCol = completed === 5 ? 3462041 : 2282478;
      this.hubGlowGfx.lineStyle(2.5, ringCol, 0.25 + completed / 5 * 0.45);
      this.hubGlowGfx.strokeCircle(this.hubX, this.hubY, baseR + 12 + pulse);
      const segAngle = Math.PI * 2 / 5;
      for (let i = 0; i < 5; i++) {
        const done = this.mission.snapshot.completedStations.includes(i + 1);
        const startA = -Math.PI / 2 + i * segAngle + 0.08 + this.elapsed * 0.12;
        const endA = startA + segAngle - 0.16;
        this.hubGlowGfx.lineStyle(4, done ? 1096065 : 3359061, done ? 0.9 : 0.45);
        this.hubGlowGfx.beginPath();
        this.hubGlowGfx.arc(this.hubX, this.hubY, baseR + 24, startA, endA);
        this.hubGlowGfx.strokePath();
      }
    }
    drawStationRings() {
      const snap = this.mission.snapshot;
      for (let i = 0; i < this.nodes.length; i++) {
        const node = this.nodes[i];
        const st = STATIONS[i];
        const done = snap.completedStations.includes(st.id);
        const isActive = snap.activeStation === st.id && !done;
        node.ring.clear();
        const r = 130 * node.baseScale;
        if (isActive) {
          const pulse = (Math.sin(this.elapsed * 4.2) + 1) * 0.5;
          node.ring.lineStyle(3.5, 2282478, 0.45 + pulse * 0.5);
          node.ring.strokeCircle(0, 0, r + 6 + pulse * 9);
          node.ring.fillStyle(2282478, 0.07 + pulse * 0.06);
          node.ring.fillCircle(0, 0, r + 4);
        } else if (done) {
          node.ring.lineStyle(3, 1096065, 0.85);
          node.ring.strokeCircle(0, 0, r + 5);
        }
      }
    }
    drawConduitsAndPackets(dtSec) {
      this.conduitGfx.clear();
      this.packetGfx.clear();
      const completed = this.mission.snapshot.completedStations;
      for (let i = 0; i < 5; i++) {
        const a = this.getPointPos(i);
        const b = this.getPointPos(i + 1);
        const isVerified = completed.includes(i + 1);
        const col = isVerified ? 1096065 : 1981023;
        const alpha = isVerified ? 0.85 : 0.45;
        this.conduitGfx.lineStyle(isVerified ? 7 : 4, col, alpha * 0.35);
        this.conduitGfx.lineBetween(a.x, a.y, b.x, b.y);
        this.conduitGfx.lineStyle(isVerified ? 2.5 : 1.5, isVerified ? 3462041 : 3718648, alpha);
        this.conduitGfx.lineBetween(a.x, a.y, b.x, b.y);
      }
      for (let i = 0; i < 4; i++) {
        if (!completed.includes(i + 1)) continue;
        const a = this.getPointPos(i);
        this.conduitGfx.lineStyle(1.5, STATIONS[i].accentHex, 0.32);
        this.conduitGfx.lineBetween(a.x, a.y, this.hubX, this.hubY);
      }
      for (let i = this.packets.length - 1; i >= 0; i--) {
        const p = this.packets[i];
        p.t += p.speed * dtSec;
        if (p.t > 1) {
          if (p.burst) {
            this.packets.splice(i, 1);
            continue;
          } else {
            p.t = 0;
          }
        }
        if (p.t < 0) continue;
        const isLinkLit = p.burst || completed.includes(p.fromIdx + 1);
        if (!isLinkLit && p.fromIdx > 0) continue;
        const a = this.getPointPos(p.fromIdx);
        const b = this.getPointPos(p.toIdx);
        const px = import_phaser.default.Math.Linear(a.x, b.x, p.t);
        const py = import_phaser.default.Math.Linear(a.y, b.y, p.t);
        this.packetGfx.fillStyle(p.color, p.burst ? 0.95 : 0.75);
        this.packetGfx.fillCircle(px, py, p.burst ? 5.5 : 3.5);
        this.packetGfx.fillStyle(16777215, 0.9);
        this.packetGfx.fillCircle(px, py, p.burst ? 2.5 : 1.6);
      }
    }
    updateCeremony(dtSec) {
      this.ceremonyTimer += dtSec;
      this.ceremonyGfx.clear();
      const ribbonSpan = 190 * this.hubSprite.scaleX;
      if (this.ceremonyTimer < 0.55) {
        this.ceremonyGfx.lineStyle(12, 14753096, 0.95);
        this.ceremonyGfx.lineBetween(this.hubX - ribbonSpan, this.hubY, this.hubX + ribbonSpan, this.hubY);
        this.ceremonyGfx.lineStyle(2, 16638023, 0.9);
        this.ceremonyGfx.lineBetween(this.hubX - ribbonSpan, this.hubY - 4, this.hubX + ribbonSpan, this.hubY - 4);
      } else {
        if (!this.ribbonSnipped) {
          this.ribbonSnipped = true;
          this.spawnConfetti();
        }
        const splitT = Math.min(1, (this.ceremonyTimer - 0.55) / 0.8);
        if (splitT < 1) {
          const gap = splitT * 90;
          const drop = splitT * 45;
          const alpha = 1 - splitT;
          this.ceremonyGfx.lineStyle(12, 14753096, alpha);
          this.ceremonyGfx.lineBetween(
            this.hubX - ribbonSpan,
            this.hubY,
            this.hubX - gap,
            this.hubY + drop
          );
          this.ceremonyGfx.lineBetween(
            this.hubX + gap,
            this.hubY + drop,
            this.hubX + ribbonSpan,
            this.hubY
          );
        }
      }
      for (let i = this.confetti.length - 1; i >= 0; i--) {
        const c = this.confetti[i];
        c.life -= dtSec;
        if (c.life <= 0) {
          this.confetti.splice(i, 1);
          continue;
        }
        c.vy += 260 * dtSec;
        c.x += c.vx * dtSec;
        c.y += c.vy * dtSec;
        c.rot += c.vrot * dtSec;
        const a = Math.min(1, c.life);
        this.ceremonyGfx.fillStyle(c.color, a);
        this.ceremonyGfx.fillRect(c.x - c.size / 2, c.y - c.size / 2, c.size, c.size * 0.65);
      }
    }
  };

  // ../home/sandbox/node_modules/eventemitter3/index.mjs
  var import_index = __toESM(require_eventemitter3(), 1);
  var eventemitter3_default = import_index.default;

  // src/state/missionState.ts
  var MissionState = class extends eventemitter3_default {
    snap;
    constructor() {
      super();
      this.snap = this.createInitialSnapshot();
    }
    createInitialSnapshot() {
      return {
        screen: "title",
        funds: STARTING_FUNDS,
        carbonCredits: STARTING_CARBON,
        mistakes: 0,
        score: 0,
        activeStation: 1,
        completedStations: [],
        focusedStation: null,
        ceremonyTriggered: false
      };
    }
    get snapshot() {
      return this.snap;
    }
    setScreen(screen) {
      this.snap.screen = screen;
      this.emit("stateChanged", this.snap);
    }
    startMission() {
      this.snap = this.createInitialSnapshot();
      this.snap.screen = "playing";
      this.emit("reset", this.snap);
      this.emit("stateChanged", this.snap);
    }
    isStationUnlocked(id) {
      return id <= this.snap.activeStation || this.snap.completedStations.includes(id);
    }
    isStationCompleted(id) {
      return this.snap.completedStations.includes(id);
    }
    focusStation(id) {
      if (id !== null && !this.isStationUnlocked(id)) return;
      this.snap.focusedStation = id;
      this.emit("stationFocused", id);
      this.emit("stateChanged", this.snap);
    }
    applyPenalty(fundsLoss, carbonLoss, reason) {
      this.snap.mistakes += 1;
      this.snap.funds = Math.max(0, this.snap.funds - fundsLoss);
      this.snap.carbonCredits = Math.max(0, this.snap.carbonCredits - carbonLoss);
      this.snap.score = Math.max(0, this.snap.score - 50);
      const ev = {
        fundsDelta: -fundsLoss,
        carbonDelta: -carbonLoss,
        reason
      };
      this.emit("metricDelta", ev);
      this.emit("stateChanged", this.snap);
    }
    applyBonus(fundsGain, carbonGain, scoreGain, reason) {
      this.snap.funds += fundsGain;
      this.snap.carbonCredits += carbonGain;
      this.snap.score += scoreGain;
      const ev = {
        fundsDelta: fundsGain,
        carbonDelta: carbonGain,
        reason
      };
      this.emit("metricDelta", ev);
      this.emit("stateChanged", this.snap);
    }
    completeStation1(output) {
      if (!this.snap.completedStations.includes(1)) {
        this.snap.completedStations.push(1);
      }
      this.snap.station1 = output;
      this.snap.activeStation = Math.max(this.snap.activeStation, 2);
      this.applyBonus(0, 20, 250, "Environmental Brief Certified (+20 tCO2e)");
      this.emit("stationVerified", 1);
      this.emit("stateChanged", this.snap);
    }
    completeStation2(output, isOptimalCost) {
      if (!this.snap.completedStations.includes(2)) {
        this.snap.completedStations.push(2);
      }
      this.snap.station2 = output;
      this.snap.activeStation = Math.max(this.snap.activeStation, 3);
      const carbonBonus = isOptimalCost ? 15 : 8;
      const scoreGain = isOptimalCost ? 300 : 220;
      this.applyBonus(0, carbonBonus, scoreGain, `Microgrid Sized (+${carbonBonus} tCO2e)`);
      this.emit("stationVerified", 2);
      this.emit("stateChanged", this.snap);
    }
    completeStation3(output) {
      if (!this.snap.completedStations.includes(3)) {
        this.snap.completedStations.push(3);
      }
      this.snap.station3 = output;
      this.snap.activeStation = Math.max(this.snap.activeStation, 4);
      this.applyBonus(0, 10, 250, "Survey Data Verified (+10 tCO2e)");
      this.emit("stationVerified", 3);
      this.emit("stateChanged", this.snap);
    }
    completeStation4(output, carbonDelta) {
      if (!this.snap.completedStations.includes(4)) {
        this.snap.completedStations.push(4);
      }
      this.snap.station4 = output;
      this.snap.funds = Math.max(0, this.snap.funds - output.reserveAllocated);
      this.snap.carbonCredits = Math.max(0, this.snap.carbonCredits + carbonDelta);
      this.snap.score += 300;
      this.snap.activeStation = 5;
      this.emit("metricDelta", {
        fundsDelta: -output.reserveAllocated,
        carbonDelta,
        reason: "5-Year Budget Certified"
      });
      this.emit("stationVerified", 4);
      this.emit("stateChanged", this.snap);
    }
    completeStation5(recommendationId) {
      if (!this.snap.completedStations.includes(5)) {
        this.snap.completedStations.push(5);
      }
      const grade = this.computeGrade();
      const gradeBonus = grade === "S" ? 500 : grade === "A" ? 350 : grade === "B" ? 200 : 100;
      this.snap.score += gradeBonus;
      const output = { recommendationId, grade };
      this.snap.station5 = output;
      this.snap.focusedStation = null;
      this.snap.ceremonyTriggered = true;
      this.snap.screen = "gameover";
      this.emit("stationVerified", 5);
      this.emit("ceremonyStarted", output);
      this.emit("stateChanged", this.snap);
      return output;
    }
    computeGrade() {
      let pts = 0;
      if (this.snap.mistakes === 0) pts += 40;
      else if (this.snap.mistakes <= 2) pts += 30;
      else if (this.snap.mistakes <= 4) pts += 20;
      else pts += 10;
      if (this.snap.carbonCredits >= 150) pts += 35;
      else if (this.snap.carbonCredits >= CARBON_NEUTRAL_THRESHOLD) pts += 25;
      else pts += 10;
      const y5Net = this.snap.station4?.year5NetCash ?? 0;
      const totalLiquidity = this.snap.funds + Math.max(0, y5Net);
      if (totalLiquidity >= 22e4) pts += 25;
      else if (totalLiquidity >= 14e4) pts += 18;
      else if (totalLiquidity >= 8e4) pts += 12;
      else pts += 6;
      if (pts >= 90) return "S";
      if (pts >= 75) return "A";
      if (pts >= 58) return "B";
      return "C";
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

  // src/audio/soundManager.ts
  var SoundManager = class {
    audio;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.65,
        muteStorageKey: "civic_grid_command_muted",
        defaultSfxMinGapMs: 40
      });
    }
    async init() {
      if (this.loaded) return;
      this.loaded = true;
      await this.audio.load({
        bgm: "assets/audio/bgm_command.mp3",
        click: "assets/audio/sfx_click.wav",
        open: "assets/audio/sfx_open.wav",
        verify: "assets/audio/sfx_verify.wav",
        error: "assets/audio/sfx_error.wav",
        conduit: "assets/audio/sfx_conduit.wav",
        fanfare: "assets/audio/sfx_fanfare.wav"
      });
    }
    unlockAndStartBgm() {
      this.audio.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
      }
    }
    playClick() {
      this.audio.unlock();
      this.audio.playSfx("click", { volume: 0.55, jitter: 0.05 });
    }
    playOpen() {
      this.audio.unlock();
      this.audio.playSfx("open", { volume: 0.55 });
    }
    playVerify() {
      this.audio.unlock();
      this.audio.playSfx("verify", { volume: 0.72 });
    }
    playError() {
      this.audio.unlock();
      this.audio.playSfx("error", { volume: 0.68 });
    }
    playConduit() {
      this.audio.unlock();
      this.audio.playSfx("conduit", { volume: 0.5 });
    }
    playFanfare() {
      this.audio.unlock();
      this.audio.playSfx("fanfare", { volume: 0.85 });
    }
    toggleMute() {
      this.audio.toggleMute();
      return this.audio.isMuted();
    }
    isMuted() {
      return this.audio.isMuted();
    }
    dispose() {
      this.audio.dispose();
    }
  };

  // src/ui/hudController.ts
  var fmtMoney = (n) => {
    const sign = n < 0 ? "-" : "";
    return `${sign}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
  };
  var HudController = class {
    mission;
    soundMgr;
    // Root elements
    masterHud = document.getElementById("master-hud");
    deckFooter = document.getElementById("deck-footer");
    titleOverlay = document.getElementById("title-overlay");
    consoleBackdrop = document.getElementById("console-backdrop");
    helpBackdrop = document.getElementById("help-backdrop");
    victoryBackdrop = document.getElementById("victory-backdrop");
    // Dashboard elements
    hudFunds = document.getElementById("hud-funds");
    hudCarbon = document.getElementById("hud-carbon");
    hudSteps = document.getElementById("hud-steps");
    pillFunds = document.getElementById("pill-funds");
    pillCarbon = document.getElementById("pill-carbon");
    deckPromptText = document.getElementById("deck-prompt-text");
    btnOpenActive = document.getElementById("btn-open-active");
    btnStartMission = document.getElementById("btn-start-mission");
    btnMute = document.getElementById("btn-mute");
    // Console modal elements
    consoleTag = document.getElementById("console-tag");
    consoleTitle = document.getElementById("console-title");
    consoleBody = document.getElementById("console-body");
    // Per-station transient form state
    s1Index = 0;
    s1Verified = [false, false, false, false];
    s1SelectedFlaw = null;
    s1SelectedRev = null;
    s1Feedback = null;
    s2SolarKw = 50;
    s2BatteryKwh = 450;
    s2Feedback = null;
    s3BiasIdx = null;
    s3Weighted = null;
    s3Conservative = null;
    s3Feedback = null;
    s4Reserve = 24e4;
    s4Bond = 0;
    s4FeeTier = "balanced";
    s4OmProgram = "smart";
    s4Feedback = null;
    s5Slots = {
      carbon: null,
      microgrid: null,
      survey: null,
      budget: null,
      rec: null
    };
    s5Feedback = null;
    constructor(mission, soundMgr) {
      this.mission = mission;
      this.soundMgr = soundMgr;
      this.bindGlobalControls();
      this.bindMissionEvents();
      this.syncMuteButton();
    }
    markDeckReady() {
      this.btnStartMission.disabled = false;
      this.btnStartMission.textContent = "Launch Command Deck";
    }
    resetTransientForms() {
      this.s1Index = 0;
      this.s1Verified = [false, false, false, false];
      this.s1SelectedFlaw = null;
      this.s1SelectedRev = null;
      this.s1Feedback = null;
      this.s2SolarKw = 50;
      this.s2BatteryKwh = 450;
      this.s2Feedback = null;
      this.s3BiasIdx = null;
      this.s3Weighted = null;
      this.s3Conservative = null;
      this.s3Feedback = null;
      this.s4Reserve = 24e4;
      this.s4Bond = 0;
      this.s4FeeTier = "balanced";
      this.s4OmProgram = "smart";
      this.s4Feedback = null;
      this.s5Slots = { carbon: null, microgrid: null, survey: null, budget: null, rec: null };
      this.s5Feedback = null;
    }
    bindGlobalControls() {
      this.btnStartMission.addEventListener("click", () => {
        this.soundMgr.unlockAndStartBgm();
        this.soundMgr.playOpen();
        this.resetTransientForms();
        this.titleOverlay.classList.add("hidden");
        this.victoryBackdrop.classList.add("hidden");
        this.masterHud.classList.remove("hidden");
        this.deckFooter.classList.remove("hidden");
        this.mission.startMission();
      });
      document.getElementById("btn-title-help").addEventListener("click", () => {
        this.soundMgr.playClick();
        this.helpBackdrop.classList.remove("hidden");
      });
      document.getElementById("btn-help").addEventListener("click", () => {
        this.soundMgr.playClick();
        this.helpBackdrop.classList.remove("hidden");
      });
      document.getElementById("btn-close-help").addEventListener("click", () => {
        this.soundMgr.playClick();
        this.helpBackdrop.classList.add("hidden");
      });
      this.btnMute.addEventListener("click", () => {
        this.soundMgr.toggleMute();
        this.syncMuteButton();
      });
      document.getElementById("btn-close-console").addEventListener("click", () => {
        this.soundMgr.playClick();
        this.mission.focusStation(null);
      });
      this.btnOpenActive.addEventListener("click", () => {
        this.soundMgr.unlockAndStartBgm();
        this.soundMgr.playOpen();
        if (this.mission.snapshot.ceremonyTriggered) {
          this.victoryBackdrop.classList.remove("hidden");
        } else {
          this.mission.focusStation(this.mission.snapshot.activeStation);
        }
      });
      document.getElementById("btn-play-again").addEventListener("click", () => {
        this.soundMgr.playOpen();
        this.resetTransientForms();
        this.victoryBackdrop.classList.add("hidden");
        this.mission.startMission();
      });
      document.getElementById("btn-inspect-deck").addEventListener("click", () => {
        this.soundMgr.playClick();
        this.victoryBackdrop.classList.add("hidden");
      });
    }
    bindMissionEvents() {
      this.mission.on("stateChanged", () => this.renderDashboard());
      this.mission.on("metricDelta", (ev) => this.flashMetrics(ev));
      this.mission.on("stationFocused", (id) => {
        if (id === null) {
          this.consoleBackdrop.classList.add("hidden");
          this.deckFooter.classList.remove("hidden");
        } else {
          this.deckFooter.classList.add("hidden");
          this.renderFocusedConsole(id);
          this.consoleBackdrop.classList.remove("hidden");
        }
      });
      this.mission.on("ceremonyStarted", () => {
        this.consoleBackdrop.classList.add("hidden");
        this.deckFooter.classList.remove("hidden");
        window.setTimeout(() => {
          if (this.mission.snapshot.ceremonyTriggered) {
            this.renderVictoryModal();
            this.victoryBackdrop.classList.remove("hidden");
          }
        }, 1400);
      });
    }
    syncMuteButton() {
      const muted = this.soundMgr.isMuted();
      this.btnMute.textContent = muted ? "Audio: OFF" : "Audio: ON";
    }
    flashMetrics(ev) {
      if (ev.fundsDelta !== 0) {
        const cls = ev.fundsDelta > 0 ? "flash-good" : "flash-bad";
        this.pillFunds.classList.remove("flash-good", "flash-bad");
        void this.pillFunds.offsetWidth;
        this.pillFunds.classList.add(cls);
        window.setTimeout(() => this.pillFunds.classList.remove(cls), 650);
      }
      if (ev.carbonDelta !== 0) {
        const cls = ev.carbonDelta > 0 ? "flash-good" : "flash-bad";
        this.pillCarbon.classList.remove("flash-good", "flash-bad");
        void this.pillCarbon.offsetWidth;
        this.pillCarbon.classList.add(cls);
        window.setTimeout(() => this.pillCarbon.classList.remove(cls), 650);
      }
    }
    renderDashboard() {
      const snap = this.mission.snapshot;
      this.hudFunds.textContent = fmtMoney(snap.funds);
      this.hudFunds.className = `metric-val ${snap.funds < 18e4 ? "amber" : "cyan"}`;
      this.hudCarbon.textContent = `${snap.carbonCredits} tCO2e`;
      this.hudCarbon.className = `metric-val ${snap.carbonCredits < CARBON_NEUTRAL_THRESHOLD ? "rose" : "emerald"}`;
      this.hudSteps.innerHTML = "";
      for (const st of STATIONS) {
        const done = snap.completedStations.includes(st.id);
        const active = snap.activeStation === st.id && !done;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `step-chip ${done ? "done" : active ? "active" : ""}`;
        btn.textContent = done ? "\u2713" : `${st.id}`;
        btn.title = `Station ${st.id}: ${st.title}`;
        if (this.mission.isStationUnlocked(st.id) && snap.screen === "playing") {
          btn.addEventListener("click", () => {
            this.soundMgr.playOpen();
            this.mission.focusStation(st.id);
          });
        }
        this.hudSteps.appendChild(btn);
      }
      if (snap.ceremonyTriggered) {
        this.deckPromptText.innerHTML = `<strong>Launch Complete!</strong> Community Hub Grade: <strong>${snap.station5?.grade ?? "A"}</strong> \u2014 Debt-Free & Verified.`;
        this.btnOpenActive.textContent = "View Launch Report";
      } else {
        const cur = STATIONS[snap.activeStation - 1];
        this.deckPromptText.innerHTML = `Active Console: <strong>0${cur.id} ${cur.title}</strong> (${snap.completedStations.length}/5 Verified)`;
        this.btnOpenActive.textContent = `Open Station ${cur.id}`;
      }
    }
    renderFocusedConsole(id) {
      const meta = STATIONS[id - 1];
      this.consoleTag.textContent = `STATION ${id} OF 5  \u2022  ${meta.discipline}`;
      this.consoleTitle.textContent = meta.title;
      if (id === 1) this.renderStation1();
      else if (id === 2) this.renderStation2();
      else if (id === 3) this.renderStation3();
      else if (id === 4) this.renderStation4();
      else this.renderStation5();
    }
    // =========================================================================
    // STATION 1: ENVIRONMENTAL IMPACT BRIEF (ELA / RHETORIC)
    // =========================================================================
    renderStation1() {
      const completed = this.mission.isStationCompleted(1);
      if (completed && this.mission.snapshot.station1) {
        const out = this.mission.snapshot.station1;
        this.consoleBody.innerHTML = `
        <div class="feedback-box good">
          <strong>Station 1 Verified!</strong> All 4 environmental impact claims have been audited and revised with evidence-backed language.
        </div>
        <div class="kpi-grid">
          <div class="kpi-box ok"><div class="kpi-label">Site Clearance</div><div class="kpi-val" style="font-size:15px;">${out.siteClearance}</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Verified Peak Sun</div><div class="kpi-val">${out.verifiedPeakSunHours.toFixed(1)} hrs/day</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Carbon Offset Target</div><div class="kpi-val">${out.carbonTargetTco2} tCO2e/yr</div></div>
        </div>
        <div class="console-footer">
          <span style="color:var(--text-muted); font-size:13px;">Verified outputs transmitted to Station 2 & Station 5.</span>
          <button class="btn btn-primary" id="s1-next-btn" type="button">Proceed to Station 2 \u2192</button>
        </div>
      `;
        document.getElementById("s1-next-btn")?.addEventListener("click", () => {
          this.soundMgr.playOpen();
          this.mission.focusStation(2);
        });
        return;
      }
      const p = STATION_1_PASSAGES[this.s1Index];
      const verifiedCount = this.s1Verified.filter(Boolean).length;
      const tabsHtml = STATION_1_PASSAGES.map(
        (_, idx) => `<button type="button" class="pill-tab ${idx === this.s1Index ? "active" : ""} ${this.s1Verified[idx] ? "done" : ""}" data-idx="${idx}">${this.s1Verified[idx] ? "\u2713 " : ""}Claim ${idx + 1}</button>`
      ).join("");
      const flawHtml = p.flawOptions.map(
        (opt, i) => `<button type="button" class="choice-btn ${this.s1SelectedFlaw === i ? "selected" : ""}" data-flaw="${i}">${opt}</button>`
      ).join("");
      const revHtml = p.revisionOptions.map(
        (opt, i) => `<button type="button" class="choice-btn ${this.s1SelectedRev === i ? "selected" : ""}" data-rev="${i}">${opt}</button>`
      ).join("");
      const fbHtml = this.s1Feedback ? `<div class="feedback-box ${this.s1Feedback.kind}">${this.s1Feedback.text}</div>` : "";
      this.consoleBody.innerHTML = `
      <div class="console-footer" style="padding-top:0;">
        <div class="pill-tabs">${tabsHtml}</div>
        <span style="font-family:var(--font-mono); font-size:13px; color:var(--emerald);">${verifiedCount} / 4 Claims Audited</span>
      </div>
      <div class="sub-card">
        <h3>${p.heading}</h3>
        <div class="quote-box">${p.excerpt}</div>
        <div style="margin-bottom:12px;">
          <div style="font-size:12px; font-weight:700; color:var(--cyan); margin-bottom:6px; text-transform:uppercase;">Step 1: Identify the Rhetorical Flaw</div>
          <div class="choice-grid">${flawHtml}</div>
        </div>
        <div>
          <div style="font-size:12px; font-weight:700; color:var(--cyan); margin-bottom:6px; text-transform:uppercase;">Step 2: Select the Evidence-Backed Revision</div>
          <div class="choice-grid">${revHtml}</div>
        </div>
      </div>
      ${fbHtml}
      <div class="console-footer">
        <span style="font-size:12px; color:var(--text-muted);">Errors incur -$12,000 compliance rework & -8 tCO2e.</span>
        <button class="btn btn-primary" id="s1-submit-claim" type="button">${this.s1Verified[this.s1Index] ? "Claim Already Audited" : "Verify Claim"}</button>
      </div>
    `;
      this.consoleBody.querySelectorAll("[data-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.soundMgr.playClick();
          this.s1Index = Number(btn.dataset.idx);
          this.s1SelectedFlaw = null;
          this.s1SelectedRev = null;
          this.s1Feedback = null;
          this.renderStation1();
        });
      });
      this.consoleBody.querySelectorAll("[data-flaw]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.soundMgr.playClick();
          this.s1SelectedFlaw = Number(btn.dataset.flaw);
          this.renderStation1();
        });
      });
      this.consoleBody.querySelectorAll("[data-rev]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.soundMgr.playClick();
          this.s1SelectedRev = Number(btn.dataset.rev);
          this.renderStation1();
        });
      });
      document.getElementById("s1-submit-claim")?.addEventListener("click", () => {
        if (this.s1Verified[this.s1Index]) return;
        if (this.s1SelectedFlaw === null || this.s1SelectedRev === null) {
          this.s1Feedback = {
            kind: "info",
            text: "Select both a rhetorical flaw and an evidence-backed revision before verifying."
          };
          this.soundMgr.playClick();
          this.renderStation1();
          return;
        }
        if (this.s1SelectedFlaw === p.correctFlawIndex && this.s1SelectedRev === p.correctRevisionIndex) {
          this.s1Verified[this.s1Index] = true;
          this.soundMgr.playVerify();
          this.s1Feedback = { kind: "good", text: `Verified! ${p.explanation}` };
          const nextUnverified = this.s1Verified.findIndex((v) => !v);
          if (nextUnverified === -1) {
            this.mission.completeStation1({
              siteClearance: "APPROVED (Bioswale + 85% Waste Div.)",
              verifiedPeakSunHours: 5,
              carbonTargetTco2: 140
            });
            this.renderStation1();
          } else {
            this.s1Index = nextUnverified;
            this.s1SelectedFlaw = null;
            this.s1SelectedRev = null;
            this.renderStation1();
          }
        } else {
          this.soundMgr.playError();
          this.mission.applyPenalty(12e3, 8, "Environmental Brief audit mismatch");
          const flawOk = this.s1SelectedFlaw === p.correctFlawIndex;
          const revOk = this.s1SelectedRev === p.correctRevisionIndex;
          const hint = !flawOk && !revOk ? "Both the flaw diagnosis and revision need correction." : !flawOk ? "Your revision looks strong, but re-check which rhetorical flaw is in the draft quote." : "You spotted the right rhetorical flaw! Now pick the revision backed by measurable data.";
          this.s1Feedback = {
            kind: "bad",
            text: `Audit Rejected (-$12,000 Funds, -8 tCO2e). ${hint}`
          };
          this.renderStation1();
        }
      });
    }
    // =========================================================================
    // STATION 2: SOLAR MICROGRID & BATTERY SIZING (PHYSICS / MATH)
    // =========================================================================
    renderStation2() {
      const s1 = this.mission.snapshot.station1;
      const sunHrs = s1?.verifiedPeakSunHours ?? 5;
      const completed = this.mission.isStationCompleted(2);
      const dailyGen = this.s2SolarKw * sunHrs * SOLAR_SPEC.systemEfficiency;
      const usableBattery = this.s2BatteryKwh * SOLAR_SPEC.batteryDoD;
      const autonomyDays = usableBattery / SOLAR_SPEC.dailyLoadKwh;
      const capitalCost = this.s2SolarKw * SOLAR_SPEC.costPerSolarKw + this.s2BatteryKwh * SOLAR_SPEC.costPerBatteryKwh;
      const genOk = dailyGen >= SOLAR_SPEC.dailyLoadKwh;
      const autoOk = autonomyDays >= SOLAR_SPEC.requiredAutonomyDays;
      const costLean = capitalCost <= SOLAR_SPEC.optimalCostCeiling;
      if (completed && this.mission.snapshot.station2) {
        const out = this.mission.snapshot.station2;
        this.consoleBody.innerHTML = `
        <div class="feedback-box good">
          <strong>Station 2 Verified!</strong> Microgrid engineering blueprint locked and transmitted to the 5-Year Budget console.
        </div>
        <div class="kpi-grid">
          <div class="kpi-box ok"><div class="kpi-label">Solar Array</div><div class="kpi-val">${out.solarKw} kW</div><div class="kpi-sub">${out.dailyGenerationKwh} kWh/day generated</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Battery Bank</div><div class="kpi-val">${out.batteryKwh} kWh</div><div class="kpi-sub">${out.autonomyDays.toFixed(2)} days backup</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Microgrid Capital Cost</div><div class="kpi-val">${fmtMoney(out.microgridCost)}</div><div class="kpi-sub">Passed to Station 4</div></div>
        </div>
        <div class="console-footer">
          <span style="color:var(--text-muted); font-size:13px;">Ready for Community Survey Verification.</span>
          <button class="btn btn-primary" id="s2-next-btn" type="button">Proceed to Station 3 \u2192</button>
        </div>
      `;
        document.getElementById("s2-next-btn")?.addEventListener("click", () => {
          this.soundMgr.playOpen();
          this.mission.focusStation(3);
        });
        return;
      }
      const fbHtml = this.s2Feedback ? `<div class="feedback-box ${this.s2Feedback.kind}">${this.s2Feedback.text}</div>` : "";
      this.consoleBody.innerHTML = `
      <div class="handoff-strip">
        <span class="handoff-item">From Station 1 \u2192 Verified Peak Sun: <strong>${sunHrs.toFixed(1)} hrs/day</strong></span>
        <span class="handoff-item">\u2022 Hub Daily Load: <strong>${SOLAR_SPEC.dailyLoadKwh} kWh/day</strong></span>
        <span class="handoff-item">\u2022 System Eff / Battery DoD: <strong>80% / 80%</strong></span>
      </div>

      <div class="sub-card">
        <h3>Engineering Sizing Controls</h3>
        <div class="slider-row">
          <div class="slider-head">
            <span><strong>Solar Array Capacity (kW)</strong> \u2014 $2,200 / kW</span>
            <span style="font-family:var(--font-mono); color:var(--amber); font-weight:700;">${this.s2SolarKw} kW</span>
          </div>
          <div class="slider-controls">
            <button type="button" class="step-btn" id="s2-solar-dec">-</button>
            <input type="range" id="s2-solar-range" min="${SOLAR_SPEC.minSolarKw}" max="${SOLAR_SPEC.maxSolarKw}" step="${SOLAR_SPEC.stepSolarKw}" value="${this.s2SolarKw}" />
            <button type="button" class="step-btn" id="s2-solar-inc">+</button>
          </div>
          <div style="font-size:12px; color:var(--text-muted);">Formula: Daily Gen = Solar kW \xD7 ${sunHrs.toFixed(1)} sun hrs \xD7 0.80 efficiency (Target \u2265 ${SOLAR_SPEC.dailyLoadKwh} kWh/day)</div>
        </div>

        <div class="slider-row" style="margin-bottom:0;">
          <div class="slider-head">
            <span><strong>Battery Bank Storage (kWh)</strong> \u2014 $350 / kWh</span>
            <span style="font-family:var(--font-mono); color:var(--cyan); font-weight:700;">${this.s2BatteryKwh} kWh</span>
          </div>
          <div class="slider-controls">
            <button type="button" class="step-btn" id="s2-batt-dec">-</button>
            <input type="range" id="s2-batt-range" min="${SOLAR_SPEC.minBatteryKwh}" max="${SOLAR_SPEC.maxBatteryKwh}" step="${SOLAR_SPEC.stepBatteryKwh}" value="${this.s2BatteryKwh}" />
            <button type="button" class="step-btn" id="s2-batt-inc">+</button>
          </div>
          <div style="font-size:12px; color:var(--text-muted);">Formula: Autonomy = (Battery kWh \xD7 0.80 usable DoD) \xF7 ${SOLAR_SPEC.dailyLoadKwh} kWh/day (Target \u2265 2.00 days)</div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-box ${genOk ? "ok" : "err"}">
          <div class="kpi-label">Daily Generation</div>
          <div class="kpi-val">${dailyGen.toFixed(0)} kWh</div>
          <div class="kpi-sub">${genOk ? "\u2713 Meets 240 kWh/day load" : "\u2717 Below 240 kWh/day"}</div>
        </div>
        <div class="kpi-box ${autoOk ? "ok" : "err"}">
          <div class="kpi-label">Storage Autonomy</div>
          <div class="kpi-val">${autonomyDays.toFixed(2)} days</div>
          <div class="kpi-sub">${autoOk ? "\u2713 Meets 2.00-day backup" : "\u2717 Below 2.00 days"}</div>
        </div>
        <div class="kpi-box ${costLean ? "ok" : "warn"}">
          <div class="kpi-label">Equipment Capital Cost</div>
          <div class="kpi-val">${fmtMoney(capitalCost)}</div>
          <div class="kpi-sub">${costLean ? "\u2713 Lean budget (\u2264 $360k)" : "\u26A0 Oversized \u2014 raises Station 4 cost"}</div>
        </div>
      </div>

      ${fbHtml}

      <div class="console-footer">
        <span style="font-size:12px; color:var(--text-muted);">Optimal sizing (60 kW / 600 kWh = $342,000) earns +15 tCO2e & keeps Station 4 lean.</span>
        <button class="btn btn-primary" id="s2-lock-btn" type="button">Lock Microgrid Spec</button>
      </div>
    `;
      const bindSolar = (val) => {
        this.s2SolarKw = Math.max(SOLAR_SPEC.minSolarKw, Math.min(SOLAR_SPEC.maxSolarKw, val));
        this.s2Feedback = null;
        this.renderStation2();
      };
      const bindBatt = (val) => {
        this.s2BatteryKwh = Math.max(
          SOLAR_SPEC.minBatteryKwh,
          Math.min(SOLAR_SPEC.maxBatteryKwh, val)
        );
        this.s2Feedback = null;
        this.renderStation2();
      };
      document.getElementById("s2-solar-dec")?.addEventListener("click", () => {
        this.soundMgr.playClick();
        bindSolar(this.s2SolarKw - SOLAR_SPEC.stepSolarKw);
      });
      document.getElementById("s2-solar-inc")?.addEventListener("click", () => {
        this.soundMgr.playClick();
        bindSolar(this.s2SolarKw + SOLAR_SPEC.stepSolarKw);
      });
      document.getElementById("s2-solar-range")?.addEventListener("input", (e) => {
        bindSolar(Number(e.target.value));
      });
      document.getElementById("s2-batt-dec")?.addEventListener("click", () => {
        this.soundMgr.playClick();
        bindBatt(this.s2BatteryKwh - SOLAR_SPEC.stepBatteryKwh);
      });
      document.getElementById("s2-batt-inc")?.addEventListener("click", () => {
        this.soundMgr.playClick();
        bindBatt(this.s2BatteryKwh + SOLAR_SPEC.stepBatteryKwh);
      });
      document.getElementById("s2-batt-range")?.addEventListener("input", (e) => {
        bindBatt(Number(e.target.value));
      });
      document.getElementById("s2-lock-btn")?.addEventListener("click", () => {
        if (!genOk || !autoOk) {
          this.soundMgr.playError();
          this.mission.applyPenalty(1e4, 6, "Undersized microgrid spec");
          this.s2Feedback = {
            kind: "bad",
            text: `Spec Rejected (-$10,000 Redesign Fee, -6 tCO2e). ${!genOk ? "Increase Solar kW so Daily Gen \u2265 240 kWh. " : ""}${!autoOk ? "Increase Battery kWh so Autonomy \u2265 2.00 days." : ""}`
          };
          this.renderStation2();
          return;
        }
        this.soundMgr.playVerify();
        this.mission.completeStation2(
          {
            solarKw: this.s2SolarKw,
            batteryKwh: this.s2BatteryKwh,
            dailyGenerationKwh: Math.round(dailyGen),
            autonomyDays,
            microgridCost: capitalCost
          },
          costLean
        );
        this.renderStation2();
      });
    }
    // =========================================================================
    // STATION 3: COMMUNITY SURVEY VERIFICATION (STATISTICS)
    // =========================================================================
    renderStation3() {
      const completed = this.mission.isStationCompleted(3);
      if (completed && this.mission.snapshot.station3) {
        const out = this.mission.snapshot.station3;
        this.consoleBody.innerHTML = `
        <div class="feedback-box good">
          <strong>Station 3 Verified!</strong> Weighted community demand and conservative utilization forecast locked.
        </div>
        <div class="kpi-grid">
          <div class="kpi-box ok"><div class="kpi-label">Weighted Demand</div><div class="kpi-val">${out.weightedDemandPct}%</div><div class="kpi-sub">\xB14.9% Margin of Error</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Conservative Utilization</div><div class="kpi-val">${out.conservativeUtilizationPct}%</div><div class="kpi-sub">Lower-bound forecast</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Projected Base Revenue</div><div class="kpi-val">${fmtMoney(out.annualBaseRevenue)}/yr</div><div class="kpi-sub">Passed to Station 4</div></div>
        </div>
        <div class="console-footer">
          <span style="color:var(--text-muted); font-size:13px;">Ready for 5-Year Break-Even Budget.</span>
          <button class="btn btn-primary" id="s3-next-btn" type="button">Proceed to Station 4 \u2192</button>
        </div>
      `;
        document.getElementById("s3-next-btn")?.addEventListener("click", () => {
          this.soundMgr.playOpen();
          this.mission.focusStation(4);
        });
        return;
      }
      const districtRows = SURVEY_SPEC.districts.map(
        (d) => `
        <div style="margin-bottom:10px;">
          <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:4px;">
            <span><strong>${d.name}</strong> (${d.popSharePct}% of Town Pop)</span>
            <span style="font-family:var(--font-mono); color:var(--cyan);">${d.yesCount}/${d.surveyed} YES (${d.yesPct}%)</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${d.yesPct}%; background:linear-gradient(90deg,#06b6d4,#10b981);"></div></div>
        </div>`
      ).join("");
      const biasHtml = SURVEY_SPEC.biasOptions.map(
        (opt, i) => `<button type="button" class="choice-btn ${this.s3BiasIdx === i ? "selected" : ""}" data-bias="${i}">${opt}</button>`
      ).join("");
      const weightedHtml = SURVEY_SPEC.weightedOptions.map(
        (val) => `<button type="button" class="choice-btn ${this.s3Weighted === val ? "selected" : ""}" style="text-align:center; font-family:var(--font-mono); font-weight:700;" data-w="${val}">${val.toFixed(1)}%</button>`
      ).join("");
      const consHtml = SURVEY_SPEC.conservativeOptions.map(
        (val) => `<button type="button" class="choice-btn ${this.s3Conservative === val ? "selected" : ""}" style="text-align:center; font-family:var(--font-mono); font-weight:700;" data-c="${val}">${val}%</button>`
      ).join("");
      const fbHtml = this.s3Feedback ? `<div class="feedback-box ${this.s3Feedback.kind}">${this.s3Feedback.text}</div>` : "";
      this.consoleBody.innerHTML = `
      <div class="sub-card">
        <h3>Resident Demand Survey (n = ${SURVEY_SPEC.totalSample}, Margin of Error \xB1${SURVEY_SPEC.marginOfErrorPct}%)</h3>
        ${districtRows}
        <div class="quote-box" style="margin-bottom:0; font-size:13px;">
          <strong>Flagged Draft Claim:</strong> "270 of 400 respondents (67.5%) said YES \u2014 and since District A reached 80%, we should budget for 80% utilization."
        </div>
      </div>

      <div class="sub-card">
        <h3>1. Identify the Sampling Error in the Raw 67.5% Average</h3>
        <div class="choice-grid">${biasHtml}</div>
      </div>

      <div class="sub-card">
        <h3>2. Calculate Population-Weighted Demand: (60% \xD7 80%) + (40% \xD7 60%)</h3>
        <div class="choice-grid" style="grid-template-columns:repeat(4,1fr);">${weightedHtml}</div>
      </div>

      <div class="sub-card">
        <h3>3. Lock Conservative Utilization Floor (Weighted Demand \u2212 5% Margin of Error)</h3>
        <div class="choice-grid" style="grid-template-columns:repeat(4,1fr);">${consHtml}</div>
      </div>

      ${fbHtml}

      <div class="console-footer">
        <span style="font-size:12px; color:var(--text-muted);">Errors incur -$10,000 polling re-audit & -5 tCO2e.</span>
        <button class="btn btn-primary" id="s3-verify-btn" type="button">Verify Survey Forecast</button>
      </div>
    `;
      this.consoleBody.querySelectorAll("[data-bias]").forEach((b) => {
        b.addEventListener("click", () => {
          this.soundMgr.playClick();
          this.s3BiasIdx = Number(b.dataset.bias);
          this.renderStation3();
        });
      });
      this.consoleBody.querySelectorAll("[data-w]").forEach((b) => {
        b.addEventListener("click", () => {
          this.soundMgr.playClick();
          this.s3Weighted = Number(b.dataset.w);
          this.renderStation3();
        });
      });
      this.consoleBody.querySelectorAll("[data-c]").forEach((b) => {
        b.addEventListener("click", () => {
          this.soundMgr.playClick();
          this.s3Conservative = Number(b.dataset.c);
          this.renderStation3();
        });
      });
      document.getElementById("s3-verify-btn")?.addEventListener("click", () => {
        if (this.s3BiasIdx === null || this.s3Weighted === null || this.s3Conservative === null) {
          this.s3Feedback = {
            kind: "info",
            text: "Complete all three statistical verification steps before submitting."
          };
          this.soundMgr.playClick();
          this.renderStation3();
          return;
        }
        const biasOk = this.s3BiasIdx === SURVEY_SPEC.correctBiasIndex;
        const wOk = this.s3Weighted === SURVEY_SPEC.correctWeighted;
        const cOk = this.s3Conservative === SURVEY_SPEC.correctConservative;
        if (biasOk && wOk && cOk) {
          this.soundMgr.playVerify();
          this.mission.completeStation3({
            weightedDemandPct: 72,
            conservativeUtilizationPct: 67,
            annualBaseRevenue: SURVEY_SPEC.verifiedAnnualRevenue
          });
          this.renderStation3();
        } else {
          this.soundMgr.playError();
          this.mission.applyPenalty(1e4, 5, "Survey statistics error");
          const parts = [];
          if (!biasOk) parts.push("Check how District B (250/400 = 62.5%) was oversampled.");
          if (!wOk) parts.push("Weighted demand: 0.60\xD780 + 0.40\xD760 = 48 + 24 = 72.0%.");
          if (!cOk) parts.push("Conservative floor: 72% \u2212 5% = 67%.");
          this.s3Feedback = {
            kind: "bad",
            text: `Verification Failed (-$10,000, -5 tCO2e). ${parts.join(" ")}`
          };
          this.renderStation3();
        }
      });
    }
    // =========================================================================
    // STATION 4: 5-YEAR BREAK-EVEN BUDGET (FINANCIAL LITERACY)
    // =========================================================================
    renderStation4() {
      const snap = this.mission.snapshot;
      const completed = this.mission.isStationCompleted(4);
      const microgridCost = snap.station2?.microgridCost ?? 342e3;
      const baseRevenue = snap.station3?.annualBaseRevenue ?? 96e3;
      if (completed && snap.station4) {
        const out = snap.station4;
        this.consoleBody.innerHTML = `
        <div class="feedback-box good">
          <strong>Station 4 Verified!</strong> Certified 5-Year Break-Even Financial Plan locked \u2014 debt-free by Year 5.
        </div>
        <div class="kpi-grid">
          <div class="kpi-box ok"><div class="kpi-label">Reserve Allocated</div><div class="kpi-val">${fmtMoney(out.reserveAllocated)}</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Year-5 Cumulative Net</div><div class="kpi-val">${fmtMoney(out.year5NetCash)}</div></div>
          <div class="kpi-box ok"><div class="kpi-label">Year-5 Debt Remaining</div><div class="kpi-val">$0</div><div class="kpi-sub">100% Debt-Free Launch</div></div>
        </div>
        <div class="console-footer">
          <span style="color:var(--text-muted); font-size:13px;">Ready for Final Executive Launch Memo.</span>
          <button class="btn btn-primary" id="s4-next-btn" type="button">Proceed to Station 5 \u2192</button>
        </div>
      `;
        document.getElementById("s4-next-btn")?.addEventListener("click", () => {
          this.soundMgr.playOpen();
          this.mission.focusStation(5);
        });
        return;
      }
      const maxReserve = Math.max(0, Math.floor(snap.funds / 1e4) * 1e4);
      if (this.s4Reserve > maxReserve) this.s4Reserve = maxReserve;
      const feeObj = BUDGET_SPEC.feeTiers.find((f) => f.id === this.s4FeeTier);
      const omObj = BUDGET_SPEC.omPrograms.find((o) => o.id === this.s4OmProgram);
      const upfrontCapital = microgridCost + omObj.setupCost;
      const upfrontFunding = BUDGET_SPEC.stateCleanGrant + this.s4Reserve + this.s4Bond;
      const year0Net = upfrontFunding - upfrontCapital;
      const annualRev = baseRevenue + feeObj.annualBonus;
      const annualOm = omObj.annualOm;
      const annualBondPay = Math.round(this.s4Bond * BUDGET_SPEC.bondInterestMultiplier / 5);
      const rows = [];
      let cum = year0Net;
      rows.push({
        year: "Yr 0 (Build)",
        rev: upfrontFunding,
        exp: upfrontCapital,
        net: year0Net,
        cum
      });
      for (let y = 1; y <= 5; y++) {
        const extraRepair = y === 4 ? omObj.year4Penalty : 0;
        const exp = annualOm + annualBondPay + extraRepair;
        const net = annualRev - exp;
        cum += net;
        rows.push({ year: `Year ${y}`, rev: annualRev, exp, net, cum });
      }
      const y0Ok = year0Net >= 0;
      const y5Ok = cum >= 0;
      const canCertify = y0Ok && y5Ok;
      const feeBtns = BUDGET_SPEC.feeTiers.map(
        (f) => `<button type="button" class="choice-btn ${this.s4FeeTier === f.id ? "selected" : ""}" data-fee="${f.id}"><strong>${f.label}</strong><div style="font-size:12px; color:var(--text-muted);">${f.note}</div></button>`
      ).join("");
      const omBtns = BUDGET_SPEC.omPrograms.map(
        (o) => `<button type="button" class="choice-btn ${this.s4OmProgram === o.id ? "selected" : ""}" data-om="${o.id}"><strong>${o.label}</strong><div style="font-size:12px; color:var(--text-muted);">${o.note}</div></button>`
      ).join("");
      const ledgerHtml = rows.map(
        (r) => `
        <tr>
          <td>${r.year}</td>
          <td style="color:#6ee7b7;">${fmtMoney(r.rev)}</td>
          <td style="color:#fda4af;">${fmtMoney(r.exp)}</td>
          <td style="color:${r.net >= 0 ? "#6ee7b7" : "#fda4af"};">${fmtMoney(r.net)}</td>
          <td style="font-weight:700; color:${r.cum >= 0 ? "#22d3ee" : "#f43f5e"};">${fmtMoney(r.cum)}</td>
        </tr>`
      ).join("");
      const fbHtml = this.s4Feedback ? `<div class="feedback-box ${this.s4Feedback.kind}">${this.s4Feedback.text}</div>` : "";
      this.consoleBody.innerHTML = `
      <div class="handoff-strip">
        <span class="handoff-item">From St. 2 \u2192 Microgrid Cost: <strong>${fmtMoney(microgridCost)}</strong></span>
        <span class="handoff-item">\u2022 From St. 3 \u2192 Base Revenue: <strong>${fmtMoney(baseRevenue)}/yr</strong></span>
        <span class="handoff-item">\u2022 State Clean Grant: <strong>${fmtMoney(BUDGET_SPEC.stateCleanGrant)}</strong></span>
      </div>

      <div class="sub-card">
        <h3>Upfront Financing & 5-Year Operating Levers</h3>
        <div class="slider-row">
          <div class="slider-head">
            <span><strong>Civic Reserve Allocation</strong> (Available: ${fmtMoney(snap.funds)})</span>
            <span style="font-family:var(--font-mono); color:var(--cyan); font-weight:700;">${fmtMoney(this.s4Reserve)}</span>
          </div>
          <div class="slider-controls">
            <button type="button" class="step-btn" id="s4-res-dec">-</button>
            <input type="range" id="s4-res-range" min="0" max="${maxReserve}" step="10000" value="${this.s4Reserve}" />
            <button type="button" class="step-btn" id="s4-res-inc">+</button>
          </div>
        </div>

        <div class="slider-row">
          <div class="slider-head">
            <span><strong>5-Yr Green Municipal Bond</strong> (Repaid by Yr 5: ${fmtMoney(annualBondPay)}/yr)</span>
            <span style="font-family:var(--font-mono); color:var(--amber); font-weight:700;">${fmtMoney(this.s4Bond)}</span>
          </div>
          <div class="slider-controls">
            <button type="button" class="step-btn" id="s4-bond-dec">-</button>
            <input type="range" id="s4-bond-range" min="0" max="180000" step="10000" value="${this.s4Bond}" />
            <button type="button" class="step-btn" id="s4-bond-inc">+</button>
          </div>
        </div>

        <div style="margin-bottom:10px;">
          <div style="font-size:12px; font-weight:700; color:var(--cyan); margin-bottom:6px; text-transform:uppercase;">Community User Fee Tier</div>
          <div class="choice-grid">${feeBtns}</div>
        </div>

        <div>
          <div style="font-size:12px; font-weight:700; color:var(--cyan); margin-bottom:6px; text-transform:uppercase;">Operations & Maintenance Program</div>
          <div class="choice-grid">${omBtns}</div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-box ${y0Ok ? "ok" : "err"}">
          <div class="kpi-label">Year-0 Build Balance</div>
          <div class="kpi-val">${fmtMoney(year0Net)}</div>
          <div class="kpi-sub">${y0Ok ? "\u2713 Fully funded" : "\u2717 Shortfall \u2014 raise Reserve or Bond"}</div>
        </div>
        <div class="kpi-box ${y5Ok ? "ok" : "err"}">
          <div class="kpi-label">Year-5 Cumulative Net</div>
          <div class="kpi-val">${fmtMoney(cum)}</div>
          <div class="kpi-sub">${y5Ok ? "\u2713 Break-even achieved" : "\u2717 Deficit by Year 5"}</div>
        </div>
        <div class="kpi-box ok">
          <div class="kpi-label">Year-5 Debt Remaining</div>
          <div class="kpi-val">$0</div>
          <div class="kpi-sub">5-yr amortized bond cleared</div>
        </div>
      </div>

      <div class="sub-card" style="overflow-x:auto;">
        <h3>5-Year Cash Flow Ledger</h3>
        <table class="ledger-table">
          <thead><tr><th>Period</th><th>Inflow</th><th>Outflow</th><th>Net Flow</th><th>Cumulative</th></tr></thead>
          <tbody>${ledgerHtml}</tbody>
        </table>
      </div>

      ${fbHtml}

      <div class="console-footer">
        <span style="font-size:12px; color:var(--text-muted);">Goal: Year-0 Balance \u2265 $0 and Year-5 Cumulative Net \u2265 $0, debt-free.</span>
        <button class="btn btn-primary" id="s4-certify-btn" type="button">Certify 5-Year Budget</button>
      </div>
    `;
      const setRes = (v) => {
        this.s4Reserve = Math.max(0, Math.min(maxReserve, v));
        this.s4Feedback = null;
        this.renderStation4();
      };
      const setBond = (v) => {
        this.s4Bond = Math.max(0, Math.min(18e4, v));
        this.s4Feedback = null;
        this.renderStation4();
      };
      document.getElementById("s4-res-dec")?.addEventListener("click", () => {
        this.soundMgr.playClick();
        setRes(this.s4Reserve - 1e4);
      });
      document.getElementById("s4-res-inc")?.addEventListener("click", () => {
        this.soundMgr.playClick();
        setRes(this.s4Reserve + 1e4);
      });
      document.getElementById("s4-res-range")?.addEventListener("input", (e) => {
        setRes(Number(e.target.value));
      });
      document.getElementById("s4-bond-dec")?.addEventListener("click", () => {
        this.soundMgr.playClick();
        setBond(this.s4Bond - 1e4);
      });
      document.getElementById("s4-bond-inc")?.addEventListener("click", () => {
        this.soundMgr.playClick();
        setBond(this.s4Bond + 1e4);
      });
      document.getElementById("s4-bond-range")?.addEventListener("input", (e) => {
        setBond(Number(e.target.value));
      });
      this.consoleBody.querySelectorAll("[data-fee]").forEach((b) => {
        b.addEventListener("click", () => {
          this.soundMgr.playClick();
          this.s4FeeTier = b.dataset.fee;
          this.s4Feedback = null;
          this.renderStation4();
        });
      });
      this.consoleBody.querySelectorAll("[data-om]").forEach((b) => {
        b.addEventListener("click", () => {
          this.soundMgr.playClick();
          this.s4OmProgram = b.dataset.om;
          this.s4Feedback = null;
          this.renderStation4();
        });
      });
      document.getElementById("s4-certify-btn")?.addEventListener("click", () => {
        if (!canCertify) {
          this.soundMgr.playError();
          this.mission.applyPenalty(8e3, 4, "Unbalanced 5-Year Budget submission");
          this.s4Feedback = {
            kind: "bad",
            text: `Budget Rejected (-$8,000 Advisory Fee, -4 tCO2e). ${!y0Ok ? "Year-0 construction has a funding gap \u2014 increase Civic Reserve or Bond. " : ""}${!y5Ok ? "Year-5 cumulative net is negative \u2014 reduce bond interest or optimize O&M/fees." : ""}`
          };
          this.renderStation4();
          return;
        }
        this.soundMgr.playVerify();
        this.mission.completeStation4(
          {
            reserveAllocated: this.s4Reserve,
            bondPrincipal: this.s4Bond,
            feeTierId: this.s4FeeTier,
            omProgramId: this.s4OmProgram,
            year5NetCash: cum,
            year5DebtRemaining: 0,
            annualRevenue: annualRev
          },
          feeObj.carbonDelta + omObj.carbonDelta
        );
        this.renderStation4();
      });
    }
    // =========================================================================
    // STATION 5: EXECUTIVE LAUNCH MEMO (SYNTHESIS)
    // =========================================================================
    renderStation5() {
      const snap = this.mission.snapshot;
      const s1 = snap.station1;
      const s2 = snap.station2;
      const s3 = snap.station3;
      const s4 = snap.station4;
      const correctCarbon = `${s1?.carbonTargetTco2 ?? 140} tCO2e/yr (5.0 sun hrs/day)`;
      const correctMicrogrid = `${s2?.solarKw ?? 60} kW Solar + ${s2?.batteryKwh ?? 600} kWh Battery (${fmtMoney(s2?.microgridCost ?? 342e3)})`;
      const correctSurvey = `${s3?.conservativeUtilizationPct ?? 67}% conservative utilization (${fmtMoney(s3?.annualBaseRevenue ?? 96e3)}/yr base)`;
      const correctBudget = `${fmtMoney(s4?.year5NetCash ?? 0)} Yr-5 Net Cash, $0 Debt`;
      const slotDefs = [
        {
          key: "carbon",
          label: "1. Environmental Brief Output (Station 1)",
          correct: correctCarbon,
          options: [
            correctCarbon,
            "250 tCO2e/yr (7.8 July peak sun hrs/day)",
            "60 tCO2e/yr (unverified anecdotal estimate)"
          ]
        },
        {
          key: "microgrid",
          label: "2. Microgrid Engineering Spec (Station 2)",
          correct: correctMicrogrid,
          options: [
            "40 kW Solar + 350 kWh Battery ($210,500)",
            correctMicrogrid,
            "120 kW Diesel Generator + 200 kWh Battery ($190,000)"
          ]
        },
        {
          key: "survey",
          label: "3. Validated Community Demand (Station 3)",
          correct: correctSurvey,
          options: [
            "80% raw District-A utilization ($140,000/yr)",
            "52% unadjusted survey average ($62,000/yr)",
            correctSurvey
          ]
        },
        {
          key: "budget",
          label: "4. Certified 5-Year Financial Plan (Station 4)",
          correct: correctBudget,
          options: [
            correctBudget,
            "-$45,000 Yr-5 Deficit with $120,000 unpaid bond",
            "Deferred maintenance with unbudgeted Yr-4 shortfall"
          ]
        }
      ];
      const slotsHtml = slotDefs.map((slot) => {
        const optsHtml = slot.options.map(
          (opt) => `<button type="button" class="choice-btn ${this.s5Slots[slot.key] === opt ? "selected" : ""}" data-skey="${slot.key}" data-sval="${encodeURIComponent(opt)}">${opt}</button>`
        ).join("");
        return `
          <div class="sub-card">
            <h3>${slot.label}</h3>
            <div class="choice-grid">${optsHtml}</div>
          </div>`;
      }).join("");
      const recHtml = MEMO_RECOMMENDATIONS.map(
        (r) => `<button type="button" class="choice-btn ${this.s5Slots.rec === r.id ? "selected" : ""}" data-rec="${r.id}">${r.text}</button>`
      ).join("");
      const fbHtml = this.s5Feedback ? `<div class="feedback-box ${this.s5Feedback.kind}">${this.s5Feedback.text}</div>` : "";
      this.consoleBody.innerHTML = `
      <div class="handoff-strip">
        <span class="handoff-item">Final Synthesis \u2192 Assemble verified outputs from Stations 1\u20134 and present to City Council.</span>
      </div>

      ${slotsHtml}

      <div class="sub-card">
        <h3>5. Executive Closing Recommendation</h3>
        <div class="choice-grid" style="grid-template-columns:1fr;">${recHtml}</div>
      </div>

      ${fbHtml}

      <div class="console-footer">
        <span style="font-size:12px; color:var(--text-muted);">Submitting a spotless memo triggers the Community Hub Ribbon-Cutting!</span>
        <button class="btn btn-amber" id="s5-launch-btn" type="button">Submit Memo & Launch Hub</button>
      </div>
    `;
      this.consoleBody.querySelectorAll("[data-skey]").forEach((b) => {
        b.addEventListener("click", () => {
          this.soundMgr.playClick();
          const k = b.dataset.skey;
          this.s5Slots[k] = decodeURIComponent(b.dataset.sval);
          this.s5Feedback = null;
          this.renderStation5();
        });
      });
      this.consoleBody.querySelectorAll("[data-rec]").forEach((b) => {
        b.addEventListener("click", () => {
          this.soundMgr.playClick();
          this.s5Slots.rec = b.dataset.rec;
          this.s5Feedback = null;
          this.renderStation5();
        });
      });
      document.getElementById("s5-launch-btn")?.addEventListener("click", () => {
        const missing = Object.values(this.s5Slots).some((v) => !v);
        if (missing) {
          this.soundMgr.playClick();
          this.s5Feedback = {
            kind: "info",
            text: "Select all 4 verified station outputs and a closing recommendation before submitting."
          };
          this.renderStation5();
          return;
        }
        const wrongSlots = [];
        for (const slot of slotDefs) {
          if (this.s5Slots[slot.key] !== slot.correct) {
            wrongSlots.push(slot.label.split(".")[0]);
          }
        }
        const bestRec = MEMO_RECOMMENDATIONS.find((r) => r.isBest);
        if (this.s5Slots.rec !== bestRec.id) {
          wrongSlots.push("5 (Closing Recommendation)");
        }
        if (wrongSlots.length > 0) {
          this.soundMgr.playError();
          this.mission.applyPenalty(1e4, 5, "Executive Memo discrepancy");
          this.s5Feedback = {
            kind: "bad",
            text: `Memo Returned by Council (-$10,000, -5 tCO2e). Re-check section(s): ${wrongSlots.join(", ")} to match your verified station outputs.`
          };
          this.renderStation5();
          return;
        }
        this.soundMgr.playVerify();
        this.mission.completeStation5(bestRec.id);
      });
    }
    // =========================================================================
    // VICTORY / RIBBON-CUTTING SUMMARY MODAL
    // =========================================================================
    renderVictoryModal() {
      const snap = this.mission.snapshot;
      const grade = snap.station5?.grade ?? "A";
      const badge = document.getElementById("victory-grade");
      badge.textContent = grade;
      badge.className = `grade-badge grade-${grade}`;
      const carbonNeutral = snap.carbonCredits >= CARBON_NEUTRAL_THRESHOLD;
      document.getElementById("victory-headline").textContent = grade === "S" ? "Flagship Distinction: Hub Launched!" : "Oakridge Community Hub Launched!";
      document.getElementById("victory-sub").textContent = carbonNeutral ? "The sustainable community hub opened debt-free and certified carbon-neutral." : "The community hub launched debt-free! Tighter auditing next run will maximize carbon offset.";
      document.getElementById("victory-kpis").innerHTML = `
      <div class="kpi-box ok"><div class="kpi-label">Remaining Funds</div><div class="kpi-val">${fmtMoney(snap.funds)}</div></div>
      <div class="kpi-box ${carbonNeutral ? "ok" : "warn"}"><div class="kpi-label">Net Carbon Offset</div><div class="kpi-val">${snap.carbonCredits} tCO2e</div></div>
      <div class="kpi-box ok"><div class="kpi-label">Audit Mistakes</div><div class="kpi-val">${snap.mistakes}</div></div>
      <div class="kpi-box ok"><div class="kpi-label">Final Score</div><div class="kpi-val">${snap.score}</div></div>
    `;
      document.getElementById("victory-summary").innerHTML = `
      <div>\u2022 <strong>Station 1:</strong> ${snap.station1?.siteClearance ?? "Approved"} (${snap.station1?.carbonTargetTco2 ?? 140} tCO2e/yr target)</div>
      <div>\u2022 <strong>Station 2:</strong> ${snap.station2?.solarKw ?? 60} kW Solar + ${snap.station2?.batteryKwh ?? 600} kWh Battery (${fmtMoney(snap.station2?.microgridCost ?? 342e3)})</div>
      <div>\u2022 <strong>Station 3:</strong> ${snap.station3?.weightedDemandPct ?? 72}% Weighted Demand \u2192 ${snap.station3?.conservativeUtilizationPct ?? 67}% Conservative Utilization</div>
      <div>\u2022 <strong>Station 4:</strong> 5-Year Net Cash ${fmtMoney(snap.station4?.year5NetCash ?? 0)} \u2014 <strong>$0 Remaining Debt</strong></div>
    `;
    }
  };

  // src/main.ts
  async function bootstrap() {
    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch {
      }
    }
    const mission = new MissionState();
    const soundMgr = new SoundManager();
    void soundMgr.init();
    const hud = new HudController(mission, soundMgr);
    const deckScene = new CommandDeckScene(mission, soundMgr);
    const config = {
      type: import_phaser2.default.AUTO,
      parent: "game-container",
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: "#070d19",
      scale: {
        mode: import_phaser2.default.Scale.RESIZE,
        autoCenter: import_phaser2.default.Scale.NO_CENTER
      },
      render: {
        antialias: true,
        mipmapFilter: "LINEAR_MIPMAP_LINEAR"
      },
      scene: [deckScene]
    };
    const phaserGame = new import_phaser2.default.Game(config);
    phaserGame.events.on("deck-ready", () => {
      hud.markDeckReady();
    });
    phaserGame.canvas?.addEventListener("webglcontextlost", (ev) => {
      ev.preventDefault();
    });
    const syncStateHandle = () => {
      const snap = mission.snapshot;
      return {
        screen: snap.screen,
        score: snap.score,
        lives: Math.max(1, 5 - snap.mistakes),
        funds: snap.funds,
        carbonCredits: snap.carbonCredits,
        activeStation: snap.activeStation,
        completedCount: snap.completedStations.length,
        focusedStation: snap.focusedStation,
        player: { x: Math.round(window.innerWidth / 2), y: Math.round(window.innerHeight / 2) }
      };
    };
    window.game = {
      get state() {
        return syncStateHandle();
      },
      sim(seconds) {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        const scene = phaserGame.scene.getScene("CommandDeckScene");
        if (scene && scene.scene.isActive()) {
          for (let i = 0; i < steps; i++) {
            scene.stepSimulation(dt);
          }
        }
      },
      pause() {
        phaserGame.scene.pause("CommandDeckScene");
      },
      resume() {
        phaserGame.scene.resume("CommandDeckScene");
      },
      openStation(id) {
        mission.focusStation(id);
      },
      closeStation() {
        mission.focusStation(null);
      }
    };
  }
  void bootstrap();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLTFhYU9IVC9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uLy4uL2hvbWUvc2FuZGJveC9ub2RlX21vZHVsZXMvZXZlbnRlbWl0dGVyMy9pbmRleC5qcyIsICIuLi9zcmMvbWFpbi50cyIsICIuLi9zcmMvc2NlbmVzL0NvbW1hbmREZWNrU2NlbmUudHMiLCAiLi4vc3JjL2RhdGEvc3RhdGlvbnMudHMiLCAiLi4vLi4vaG9tZS9zYW5kYm94L25vZGVfbW9kdWxlcy9ldmVudGVtaXR0ZXIzL2luZGV4Lm1qcyIsICIuLi9zcmMvc3RhdGUvbWlzc2lvblN0YXRlLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8vc291bmRNYW5hZ2VyLnRzIiwgIi4uL3NyYy91aS9odWRDb250cm9sbGVyLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyJtb2R1bGUuZXhwb3J0cyA9IGdsb2JhbFRoaXMuUGhhc2VyO1xuIiwgIid1c2Ugc3RyaWN0JztcblxudmFyIGhhcyA9IE9iamVjdC5wcm90b3R5cGUuaGFzT3duUHJvcGVydHlcbiAgLCBwcmVmaXggPSAnfic7XG5cbi8qKlxuICogQ29uc3RydWN0b3IgdG8gY3JlYXRlIGEgc3RvcmFnZSBmb3Igb3VyIGBFRWAgb2JqZWN0cy5cbiAqIEFuIGBFdmVudHNgIGluc3RhbmNlIGlzIGEgcGxhaW4gb2JqZWN0IHdob3NlIHByb3BlcnRpZXMgYXJlIGV2ZW50IG5hbWVzLlxuICpcbiAqIEBjb25zdHJ1Y3RvclxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gRXZlbnRzKCkge31cblxuLy9cbi8vIFdlIHRyeSB0byBub3QgaW5oZXJpdCBmcm9tIGBPYmplY3QucHJvdG90eXBlYC4gSW4gc29tZSBlbmdpbmVzIGNyZWF0aW5nIGFuXG4vLyBpbnN0YW5jZSBpbiB0aGlzIHdheSBpcyBmYXN0ZXIgdGhhbiBjYWxsaW5nIGBPYmplY3QuY3JlYXRlKG51bGwpYCBkaXJlY3RseS5cbi8vIElmIGBPYmplY3QuY3JlYXRlKG51bGwpYCBpcyBub3Qgc3VwcG9ydGVkIHdlIHByZWZpeCB0aGUgZXZlbnQgbmFtZXMgd2l0aCBhXG4vLyBjaGFyYWN0ZXIgdG8gbWFrZSBzdXJlIHRoYXQgdGhlIGJ1aWx0LWluIG9iamVjdCBwcm9wZXJ0aWVzIGFyZSBub3Rcbi8vIG92ZXJyaWRkZW4gb3IgdXNlZCBhcyBhbiBhdHRhY2sgdmVjdG9yLlxuLy9cbmlmIChPYmplY3QuY3JlYXRlKSB7XG4gIEV2ZW50cy5wcm90b3R5cGUgPSBPYmplY3QuY3JlYXRlKG51bGwpO1xuXG4gIC8vXG4gIC8vIFRoaXMgaGFjayBpcyBuZWVkZWQgYmVjYXVzZSB0aGUgYF9fcHJvdG9fX2AgcHJvcGVydHkgaXMgc3RpbGwgaW5oZXJpdGVkIGluXG4gIC8vIHNvbWUgb2xkIGJyb3dzZXJzIGxpa2UgQW5kcm9pZCA0LCBpUGhvbmUgNS4xLCBPcGVyYSAxMSBhbmQgU2FmYXJpIDUuXG4gIC8vXG4gIGlmICghbmV3IEV2ZW50cygpLl9fcHJvdG9fXykgcHJlZml4ID0gZmFsc2U7XG59XG5cbi8qKlxuICogUmVwcmVzZW50YXRpb24gb2YgYSBzaW5nbGUgZXZlbnQgbGlzdGVuZXIuXG4gKlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBjb250ZXh0IFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEBwYXJhbSB7Qm9vbGVhbn0gW29uY2U9ZmFsc2VdIFNwZWNpZnkgaWYgdGhlIGxpc3RlbmVyIGlzIGEgb25lLXRpbWUgbGlzdGVuZXIuXG4gKiBAY29uc3RydWN0b3JcbiAqIEBwcml2YXRlXG4gKi9cbmZ1bmN0aW9uIEVFKGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIHRoaXMuZm4gPSBmbjtcbiAgdGhpcy5jb250ZXh0ID0gY29udGV4dDtcbiAgdGhpcy5vbmNlID0gb25jZSB8fCBmYWxzZTtcbn1cblxuLyoqXG4gKiBBZGQgYSBsaXN0ZW5lciBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0ge0V2ZW50RW1pdHRlcn0gZW1pdHRlciBSZWZlcmVuY2UgdG8gdGhlIGBFdmVudEVtaXR0ZXJgIGluc3RhbmNlLlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBjb250ZXh0IFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEBwYXJhbSB7Qm9vbGVhbn0gb25jZSBTcGVjaWZ5IGlmIHRoZSBsaXN0ZW5lciBpcyBhIG9uZS10aW1lIGxpc3RlbmVyLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn1cbiAqIEBwcml2YXRlXG4gKi9cbmZ1bmN0aW9uIGFkZExpc3RlbmVyKGVtaXR0ZXIsIGV2ZW50LCBmbiwgY29udGV4dCwgb25jZSkge1xuICBpZiAodHlwZW9mIGZuICE9PSAnZnVuY3Rpb24nKSB7XG4gICAgdGhyb3cgbmV3IFR5cGVFcnJvcignVGhlIGxpc3RlbmVyIG11c3QgYmUgYSBmdW5jdGlvbicpO1xuICB9XG5cbiAgdmFyIGxpc3RlbmVyID0gbmV3IEVFKGZuLCBjb250ZXh0IHx8IGVtaXR0ZXIsIG9uY2UpXG4gICAgLCBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuXG4gIGlmICghZW1pdHRlci5fZXZlbnRzW2V2dF0pIGVtaXR0ZXIuX2V2ZW50c1tldnRdID0gbGlzdGVuZXIsIGVtaXR0ZXIuX2V2ZW50c0NvdW50Kys7XG4gIGVsc2UgaWYgKCFlbWl0dGVyLl9ldmVudHNbZXZ0XS5mbikgZW1pdHRlci5fZXZlbnRzW2V2dF0ucHVzaChsaXN0ZW5lcik7XG4gIGVsc2UgZW1pdHRlci5fZXZlbnRzW2V2dF0gPSBbZW1pdHRlci5fZXZlbnRzW2V2dF0sIGxpc3RlbmVyXTtcblxuICByZXR1cm4gZW1pdHRlcjtcbn1cblxuLyoqXG4gKiBDbGVhciBldmVudCBieSBuYW1lLlxuICpcbiAqIEBwYXJhbSB7RXZlbnRFbWl0dGVyfSBlbWl0dGVyIFJlZmVyZW5jZSB0byB0aGUgYEV2ZW50RW1pdHRlcmAgaW5zdGFuY2UuXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZ0IFRoZSBFdmVudCBuYW1lLlxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gY2xlYXJFdmVudChlbWl0dGVyLCBldnQpIHtcbiAgaWYgKC0tZW1pdHRlci5fZXZlbnRzQ291bnQgPT09IDApIGVtaXR0ZXIuX2V2ZW50cyA9IG5ldyBFdmVudHMoKTtcbiAgZWxzZSBkZWxldGUgZW1pdHRlci5fZXZlbnRzW2V2dF07XG59XG5cbi8qKlxuICogTWluaW1hbCBgRXZlbnRFbWl0dGVyYCBpbnRlcmZhY2UgdGhhdCBpcyBtb2xkZWQgYWdhaW5zdCB0aGUgTm9kZS5qc1xuICogYEV2ZW50RW1pdHRlcmAgaW50ZXJmYWNlLlxuICpcbiAqIEBjb25zdHJ1Y3RvclxuICogQHB1YmxpY1xuICovXG5mdW5jdGlvbiBFdmVudEVtaXR0ZXIoKSB7XG4gIHRoaXMuX2V2ZW50cyA9IG5ldyBFdmVudHMoKTtcbiAgdGhpcy5fZXZlbnRzQ291bnQgPSAwO1xufVxuXG4vKipcbiAqIFJldHVybiBhbiBhcnJheSBsaXN0aW5nIHRoZSBldmVudHMgZm9yIHdoaWNoIHRoZSBlbWl0dGVyIGhhcyByZWdpc3RlcmVkXG4gKiBsaXN0ZW5lcnMuXG4gKlxuICogQHJldHVybnMge0FycmF5fVxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmV2ZW50TmFtZXMgPSBmdW5jdGlvbiBldmVudE5hbWVzKCkge1xuICB2YXIgbmFtZXMgPSBbXVxuICAgICwgZXZlbnRzXG4gICAgLCBuYW1lO1xuXG4gIGlmICh0aGlzLl9ldmVudHNDb3VudCA9PT0gMCkgcmV0dXJuIG5hbWVzO1xuXG4gIGZvciAobmFtZSBpbiAoZXZlbnRzID0gdGhpcy5fZXZlbnRzKSkge1xuICAgIGlmIChoYXMuY2FsbChldmVudHMsIG5hbWUpKSBuYW1lcy5wdXNoKHByZWZpeCA/IG5hbWUuc2xpY2UoMSkgOiBuYW1lKTtcbiAgfVxuXG4gIGlmIChPYmplY3QuZ2V0T3duUHJvcGVydHlTeW1ib2xzKSB7XG4gICAgcmV0dXJuIG5hbWVzLmNvbmNhdChPYmplY3QuZ2V0T3duUHJvcGVydHlTeW1ib2xzKGV2ZW50cykpO1xuICB9XG5cbiAgcmV0dXJuIG5hbWVzO1xufTtcblxuLyoqXG4gKiBSZXR1cm4gdGhlIGxpc3RlbmVycyByZWdpc3RlcmVkIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtBcnJheX0gVGhlIHJlZ2lzdGVyZWQgbGlzdGVuZXJzLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmxpc3RlbmVycyA9IGZ1bmN0aW9uIGxpc3RlbmVycyhldmVudCkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudFxuICAgICwgaGFuZGxlcnMgPSB0aGlzLl9ldmVudHNbZXZ0XTtcblxuICBpZiAoIWhhbmRsZXJzKSByZXR1cm4gW107XG4gIGlmIChoYW5kbGVycy5mbikgcmV0dXJuIFtoYW5kbGVycy5mbl07XG5cbiAgZm9yICh2YXIgaSA9IDAsIGwgPSBoYW5kbGVycy5sZW5ndGgsIGVlID0gbmV3IEFycmF5KGwpOyBpIDwgbDsgaSsrKSB7XG4gICAgZWVbaV0gPSBoYW5kbGVyc1tpXS5mbjtcbiAgfVxuXG4gIHJldHVybiBlZTtcbn07XG5cbi8qKlxuICogUmV0dXJuIHRoZSBudW1iZXIgb2YgbGlzdGVuZXJzIGxpc3RlbmluZyB0byBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtOdW1iZXJ9IFRoZSBudW1iZXIgb2YgbGlzdGVuZXJzLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmxpc3RlbmVyQ291bnQgPSBmdW5jdGlvbiBsaXN0ZW5lckNvdW50KGV2ZW50KSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50XG4gICAgLCBsaXN0ZW5lcnMgPSB0aGlzLl9ldmVudHNbZXZ0XTtcblxuICBpZiAoIWxpc3RlbmVycykgcmV0dXJuIDA7XG4gIGlmIChsaXN0ZW5lcnMuZm4pIHJldHVybiAxO1xuICByZXR1cm4gbGlzdGVuZXJzLmxlbmd0aDtcbn07XG5cbi8qKlxuICogQ2FsbHMgZWFjaCBvZiB0aGUgbGlzdGVuZXJzIHJlZ2lzdGVyZWQgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge0Jvb2xlYW59IGB0cnVlYCBpZiB0aGUgZXZlbnQgaGFkIGxpc3RlbmVycywgZWxzZSBgZmFsc2VgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmVtaXQgPSBmdW5jdGlvbiBlbWl0KGV2ZW50LCBhMSwgYTIsIGEzLCBhNCwgYTUpIHtcbiAgdmFyIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnQ7XG5cbiAgaWYgKCF0aGlzLl9ldmVudHNbZXZ0XSkgcmV0dXJuIGZhbHNlO1xuXG4gIHZhciBsaXN0ZW5lcnMgPSB0aGlzLl9ldmVudHNbZXZ0XVxuICAgICwgbGVuID0gYXJndW1lbnRzLmxlbmd0aFxuICAgICwgYXJnc1xuICAgICwgaTtcblxuICBpZiAobGlzdGVuZXJzLmZuKSB7XG4gICAgaWYgKGxpc3RlbmVycy5vbmNlKSB0aGlzLnJlbW92ZUxpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnMuZm4sIHVuZGVmaW5lZCwgdHJ1ZSk7XG5cbiAgICBzd2l0Y2ggKGxlbikge1xuICAgICAgY2FzZSAxOiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQpLCB0cnVlO1xuICAgICAgY2FzZSAyOiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExKSwgdHJ1ZTtcbiAgICAgIGNhc2UgMzogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSwgYTIpLCB0cnVlO1xuICAgICAgY2FzZSA0OiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiwgYTMpLCB0cnVlO1xuICAgICAgY2FzZSA1OiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiwgYTMsIGE0KSwgdHJ1ZTtcbiAgICAgIGNhc2UgNjogcmV0dXJuIGxpc3RlbmVycy5mbi5jYWxsKGxpc3RlbmVycy5jb250ZXh0LCBhMSwgYTIsIGEzLCBhNCwgYTUpLCB0cnVlO1xuICAgIH1cblxuICAgIGZvciAoaSA9IDEsIGFyZ3MgPSBuZXcgQXJyYXkobGVuIC0xKTsgaSA8IGxlbjsgaSsrKSB7XG4gICAgICBhcmdzW2kgLSAxXSA9IGFyZ3VtZW50c1tpXTtcbiAgICB9XG5cbiAgICBsaXN0ZW5lcnMuZm4uYXBwbHkobGlzdGVuZXJzLmNvbnRleHQsIGFyZ3MpO1xuICB9IGVsc2Uge1xuICAgIHZhciBsZW5ndGggPSBsaXN0ZW5lcnMubGVuZ3RoXG4gICAgICAsIGo7XG5cbiAgICBmb3IgKGkgPSAwOyBpIDwgbGVuZ3RoOyBpKyspIHtcbiAgICAgIGlmIChsaXN0ZW5lcnNbaV0ub25jZSkgdGhpcy5yZW1vdmVMaXN0ZW5lcihldmVudCwgbGlzdGVuZXJzW2ldLmZuLCB1bmRlZmluZWQsIHRydWUpO1xuXG4gICAgICBzd2l0Y2ggKGxlbikge1xuICAgICAgICBjYXNlIDE6IGxpc3RlbmVyc1tpXS5mbi5jYWxsKGxpc3RlbmVyc1tpXS5jb250ZXh0KTsgYnJlYWs7XG4gICAgICAgIGNhc2UgMjogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQsIGExKTsgYnJlYWs7XG4gICAgICAgIGNhc2UgMzogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQsIGExLCBhMik7IGJyZWFrO1xuICAgICAgICBjYXNlIDQ6IGxpc3RlbmVyc1tpXS5mbi5jYWxsKGxpc3RlbmVyc1tpXS5jb250ZXh0LCBhMSwgYTIsIGEzKTsgYnJlYWs7XG4gICAgICAgIGRlZmF1bHQ6XG4gICAgICAgICAgaWYgKCFhcmdzKSBmb3IgKGogPSAxLCBhcmdzID0gbmV3IEFycmF5KGxlbiAtMSk7IGogPCBsZW47IGorKykge1xuICAgICAgICAgICAgYXJnc1tqIC0gMV0gPSBhcmd1bWVudHNbal07XG4gICAgICAgICAgfVxuXG4gICAgICAgICAgbGlzdGVuZXJzW2ldLmZuLmFwcGx5KGxpc3RlbmVyc1tpXS5jb250ZXh0LCBhcmdzKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICByZXR1cm4gdHJ1ZTtcbn07XG5cbi8qKlxuICogQWRkIGEgbGlzdGVuZXIgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gVGhlIGxpc3RlbmVyIGZ1bmN0aW9uLlxuICogQHBhcmFtIHsqfSBbY29udGV4dD10aGlzXSBUaGUgY29udGV4dCB0byBpbnZva2UgdGhlIGxpc3RlbmVyIHdpdGguXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfSBgdGhpc2AuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUub24gPSBmdW5jdGlvbiBvbihldmVudCwgZm4sIGNvbnRleHQpIHtcbiAgcmV0dXJuIGFkZExpc3RlbmVyKHRoaXMsIGV2ZW50LCBmbiwgY29udGV4dCwgZmFsc2UpO1xufTtcblxuLyoqXG4gKiBBZGQgYSBvbmUtdGltZSBsaXN0ZW5lciBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IFtjb250ZXh0PXRoaXNdIFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vbmNlID0gZnVuY3Rpb24gb25jZShldmVudCwgZm4sIGNvbnRleHQpIHtcbiAgcmV0dXJuIGFkZExpc3RlbmVyKHRoaXMsIGV2ZW50LCBmbiwgY29udGV4dCwgdHJ1ZSk7XG59O1xuXG4vKipcbiAqIFJlbW92ZSB0aGUgbGlzdGVuZXJzIG9mIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHBhcmFtIHtGdW5jdGlvbn0gZm4gT25seSByZW1vdmUgdGhlIGxpc3RlbmVycyB0aGF0IG1hdGNoIHRoaXMgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgT25seSByZW1vdmUgdGhlIGxpc3RlbmVycyB0aGF0IGhhdmUgdGhpcyBjb250ZXh0LlxuICogQHBhcmFtIHtCb29sZWFufSBvbmNlIE9ubHkgcmVtb3ZlIG9uZS10aW1lIGxpc3RlbmVycy5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVMaXN0ZW5lciA9IGZ1bmN0aW9uIHJlbW92ZUxpc3RlbmVyKGV2ZW50LCBmbiwgY29udGV4dCwgb25jZSkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcblxuICBpZiAoIXRoaXMuX2V2ZW50c1tldnRdKSByZXR1cm4gdGhpcztcbiAgaWYgKCFmbikge1xuICAgIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgICByZXR1cm4gdGhpcztcbiAgfVxuXG4gIHZhciBsaXN0ZW5lcnMgPSB0aGlzLl9ldmVudHNbZXZ0XTtcblxuICBpZiAobGlzdGVuZXJzLmZuKSB7XG4gICAgaWYgKFxuICAgICAgbGlzdGVuZXJzLmZuID09PSBmbiAmJlxuICAgICAgKCFvbmNlIHx8IGxpc3RlbmVycy5vbmNlKSAmJlxuICAgICAgKCFjb250ZXh0IHx8IGxpc3RlbmVycy5jb250ZXh0ID09PSBjb250ZXh0KVxuICAgICkge1xuICAgICAgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICAgIH1cbiAgfSBlbHNlIHtcbiAgICBmb3IgKHZhciBpID0gMCwgZXZlbnRzID0gW10sIGxlbmd0aCA9IGxpc3RlbmVycy5sZW5ndGg7IGkgPCBsZW5ndGg7IGkrKykge1xuICAgICAgaWYgKFxuICAgICAgICBsaXN0ZW5lcnNbaV0uZm4gIT09IGZuIHx8XG4gICAgICAgIChvbmNlICYmICFsaXN0ZW5lcnNbaV0ub25jZSkgfHxcbiAgICAgICAgKGNvbnRleHQgJiYgbGlzdGVuZXJzW2ldLmNvbnRleHQgIT09IGNvbnRleHQpXG4gICAgICApIHtcbiAgICAgICAgZXZlbnRzLnB1c2gobGlzdGVuZXJzW2ldKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvL1xuICAgIC8vIFJlc2V0IHRoZSBhcnJheSwgb3IgcmVtb3ZlIGl0IGNvbXBsZXRlbHkgaWYgd2UgaGF2ZSBubyBtb3JlIGxpc3RlbmVycy5cbiAgICAvL1xuICAgIGlmIChldmVudHMubGVuZ3RoKSB0aGlzLl9ldmVudHNbZXZ0XSA9IGV2ZW50cy5sZW5ndGggPT09IDEgPyBldmVudHNbMF0gOiBldmVudHM7XG4gICAgZWxzZSBjbGVhckV2ZW50KHRoaXMsIGV2dCk7XG4gIH1cblxuICByZXR1cm4gdGhpcztcbn07XG5cbi8qKlxuICogUmVtb3ZlIGFsbCBsaXN0ZW5lcnMsIG9yIHRob3NlIG9mIHRoZSBzcGVjaWZpZWQgZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IFtldmVudF0gVGhlIGV2ZW50IG5hbWUuXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfSBgdGhpc2AuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUucmVtb3ZlQWxsTGlzdGVuZXJzID0gZnVuY3Rpb24gcmVtb3ZlQWxsTGlzdGVuZXJzKGV2ZW50KSB7XG4gIHZhciBldnQ7XG5cbiAgaWYgKGV2ZW50KSB7XG4gICAgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcbiAgICBpZiAodGhpcy5fZXZlbnRzW2V2dF0pIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgfSBlbHNlIHtcbiAgICB0aGlzLl9ldmVudHMgPSBuZXcgRXZlbnRzKCk7XG4gICAgdGhpcy5fZXZlbnRzQ291bnQgPSAwO1xuICB9XG5cbiAgcmV0dXJuIHRoaXM7XG59O1xuXG4vL1xuLy8gQWxpYXMgbWV0aG9kcyBuYW1lcyBiZWNhdXNlIHBlb3BsZSByb2xsIGxpa2UgdGhhdC5cbi8vXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLm9mZiA9IEV2ZW50RW1pdHRlci5wcm90b3R5cGUucmVtb3ZlTGlzdGVuZXI7XG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLmFkZExpc3RlbmVyID0gRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vbjtcblxuLy9cbi8vIEV4cG9zZSB0aGUgcHJlZml4LlxuLy9cbkV2ZW50RW1pdHRlci5wcmVmaXhlZCA9IHByZWZpeDtcblxuLy9cbi8vIEFsbG93IGBFdmVudEVtaXR0ZXJgIHRvIGJlIGltcG9ydGVkIGFzIG1vZHVsZSBuYW1lc3BhY2UuXG4vL1xuRXZlbnRFbWl0dGVyLkV2ZW50RW1pdHRlciA9IEV2ZW50RW1pdHRlcjtcblxuLy9cbi8vIEV4cG9zZSB0aGUgbW9kdWxlLlxuLy9cbmlmICgndW5kZWZpbmVkJyAhPT0gdHlwZW9mIG1vZHVsZSkge1xuICBtb2R1bGUuZXhwb3J0cyA9IEV2ZW50RW1pdHRlcjtcbn1cbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBDb21tYW5kRGVja1NjZW5lIH0gZnJvbSAnLi9zY2VuZXMvQ29tbWFuZERlY2tTY2VuZSc7XG5pbXBvcnQgeyBNaXNzaW9uU3RhdGUgfSBmcm9tICcuL3N0YXRlL21pc3Npb25TdGF0ZSc7XG5pbXBvcnQgeyBTb3VuZE1hbmFnZXIgfSBmcm9tICcuL2F1ZGlvL3NvdW5kTWFuYWdlcic7XG5pbXBvcnQgeyBIdWRDb250cm9sbGVyIH0gZnJvbSAnLi91aS9odWRDb250cm9sbGVyJztcbmltcG9ydCB7IFN0YXRpb25JZCB9IGZyb20gJy4vdHlwZXMnO1xuXG5hc3luYyBmdW5jdGlvbiBib290c3RyYXAoKTogUHJvbWlzZTx2b2lkPiB7XG4gIC8vIEVuc3VyZSBvZmZsaW5lIE9GTCBmb250cyBhcmUgcmVhZHkgYmVmb3JlIFBoYXNlciByZW5kZXJzIGNhbnZhcyB0ZXh0XG4gIGlmIChkb2N1bWVudC5mb250cyAmJiBkb2N1bWVudC5mb250cy5yZWFkeSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBkb2N1bWVudC5mb250cy5yZWFkeTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFByb2NlZWQgZ3JhY2VmdWxseSBpZiBmb250IEFQSSByZWplY3RzXG4gICAgfVxuICB9XG5cbiAgY29uc3QgbWlzc2lvbiA9IG5ldyBNaXNzaW9uU3RhdGUoKTtcbiAgY29uc3Qgc291bmRNZ3IgPSBuZXcgU291bmRNYW5hZ2VyKCk7XG4gIHZvaWQgc291bmRNZ3IuaW5pdCgpO1xuXG4gIGNvbnN0IGh1ZCA9IG5ldyBIdWRDb250cm9sbGVyKG1pc3Npb24sIHNvdW5kTWdyKTtcblxuICBjb25zdCBkZWNrU2NlbmUgPSBuZXcgQ29tbWFuZERlY2tTY2VuZShtaXNzaW9uLCBzb3VuZE1ncik7XG5cbiAgY29uc3QgY29uZmlnOiBQaGFzZXIuVHlwZXMuQ29yZS5HYW1lQ29uZmlnID0ge1xuICAgIHR5cGU6IFBoYXNlci5BVVRPLFxuICAgIHBhcmVudDogJ2dhbWUtY29udGFpbmVyJyxcbiAgICB3aWR0aDogd2luZG93LmlubmVyV2lkdGgsXG4gICAgaGVpZ2h0OiB3aW5kb3cuaW5uZXJIZWlnaHQsXG4gICAgYmFja2dyb3VuZENvbG9yOiAnIzA3MGQxOScsXG4gICAgc2NhbGU6IHtcbiAgICAgIG1vZGU6IFBoYXNlci5TY2FsZS5SRVNJWkUsXG4gICAgICBhdXRvQ2VudGVyOiBQaGFzZXIuU2NhbGUuTk9fQ0VOVEVSLFxuICAgIH0sXG4gICAgcmVuZGVyOiB7XG4gICAgICBhbnRpYWxpYXM6IHRydWUsXG4gICAgICBtaXBtYXBGaWx0ZXI6ICdMSU5FQVJfTUlQTUFQX0xJTkVBUicsXG4gICAgfSxcbiAgICBzY2VuZTogW2RlY2tTY2VuZV0sXG4gIH07XG5cbiAgY29uc3QgcGhhc2VyR2FtZSA9IG5ldyBQaGFzZXIuR2FtZShjb25maWcpO1xuXG4gIHBoYXNlckdhbWUuZXZlbnRzLm9uKCdkZWNrLXJlYWR5JywgKCkgPT4ge1xuICAgIGh1ZC5tYXJrRGVja1JlYWR5KCk7XG4gIH0pO1xuXG4gIC8vIEhhbmRsZSBXZWJHTCBjb250ZXh0IGxvc3MgZ3JhY2VmdWxseVxuICBwaGFzZXJHYW1lLmNhbnZhcz8uYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChldikgPT4ge1xuICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gIH0pO1xuXG4gIC8vIEV4cG9zZSBkZXRlcm1pbmlzdGljIHdpbmRvdy5nYW1lIGhhbmRsZSBmb3IgcGxheXRlc3RpbmcgJiBzdGF0ZSBpbnNwZWN0aW9uXG4gIGNvbnN0IHN5bmNTdGF0ZUhhbmRsZSA9ICgpID0+IHtcbiAgICBjb25zdCBzbmFwID0gbWlzc2lvbi5zbmFwc2hvdDtcbiAgICByZXR1cm4ge1xuICAgICAgc2NyZWVuOiBzbmFwLnNjcmVlbixcbiAgICAgIHNjb3JlOiBzbmFwLnNjb3JlLFxuICAgICAgbGl2ZXM6IE1hdGgubWF4KDEsIDUgLSBzbmFwLm1pc3Rha2VzKSxcbiAgICAgIGZ1bmRzOiBzbmFwLmZ1bmRzLFxuICAgICAgY2FyYm9uQ3JlZGl0czogc25hcC5jYXJib25DcmVkaXRzLFxuICAgICAgYWN0aXZlU3RhdGlvbjogc25hcC5hY3RpdmVTdGF0aW9uLFxuICAgICAgY29tcGxldGVkQ291bnQ6IHNuYXAuY29tcGxldGVkU3RhdGlvbnMubGVuZ3RoLFxuICAgICAgZm9jdXNlZFN0YXRpb246IHNuYXAuZm9jdXNlZFN0YXRpb24sXG4gICAgICBwbGF5ZXI6IHsgeDogTWF0aC5yb3VuZCh3aW5kb3cuaW5uZXJXaWR0aCAvIDIpLCB5OiBNYXRoLnJvdW5kKHdpbmRvdy5pbm5lckhlaWdodCAvIDIpIH0sXG4gICAgfTtcbiAgfTtcblxuICB3aW5kb3cuZ2FtZSA9IHtcbiAgICBnZXQgc3RhdGUoKSB7XG4gICAgICByZXR1cm4gc3luY1N0YXRlSGFuZGxlKCk7XG4gICAgfSxcbiAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGgucm91bmQoc2Vjb25kcyAqIDYwKSk7XG4gICAgICBjb25zdCBkdCA9IHNlY29uZHMgLyBzdGVwcztcbiAgICAgIGNvbnN0IHNjZW5lID0gcGhhc2VyR2FtZS5zY2VuZS5nZXRTY2VuZSgnQ29tbWFuZERlY2tTY2VuZScpIGFzIENvbW1hbmREZWNrU2NlbmUgfCB1bmRlZmluZWQ7XG4gICAgICBpZiAoc2NlbmUgJiYgc2NlbmUuc2NlbmUuaXNBY3RpdmUoKSkge1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgICBzY2VuZS5zdGVwU2ltdWxhdGlvbihkdCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9LFxuICAgIHBhdXNlKCkge1xuICAgICAgcGhhc2VyR2FtZS5zY2VuZS5wYXVzZSgnQ29tbWFuZERlY2tTY2VuZScpO1xuICAgIH0sXG4gICAgcmVzdW1lKCkge1xuICAgICAgcGhhc2VyR2FtZS5zY2VuZS5yZXN1bWUoJ0NvbW1hbmREZWNrU2NlbmUnKTtcbiAgICB9LFxuICAgIG9wZW5TdGF0aW9uKGlkOiBTdGF0aW9uSWQpIHtcbiAgICAgIG1pc3Npb24uZm9jdXNTdGF0aW9uKGlkKTtcbiAgICB9LFxuICAgIGNsb3NlU3RhdGlvbigpIHtcbiAgICAgIG1pc3Npb24uZm9jdXNTdGF0aW9uKG51bGwpO1xuICAgIH0sXG4gIH07XG59XG5cbnZvaWQgYm9vdHN0cmFwKCk7XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgU1RBVElPTlMgfSBmcm9tICcuLi9kYXRhL3N0YXRpb25zJztcbmltcG9ydCB7IE1pc3Npb25TdGF0ZSB9IGZyb20gJy4uL3N0YXRlL21pc3Npb25TdGF0ZSc7XG5pbXBvcnQgeyBTb3VuZE1hbmFnZXIgfSBmcm9tICcuLi9hdWRpby9zb3VuZE1hbmFnZXInO1xuaW1wb3J0IHsgU3RhdGlvbklkIH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5pbnRlcmZhY2UgQ29uc29sZU5vZGUge1xuICBpZDogU3RhdGlvbklkO1xuICBjb250YWluZXI6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHNwcml0ZTogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICByaW5nOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIGJhZGdlQmc6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgbGFiZWxUZXh0OiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgc3RhdHVzVGV4dDogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHdvcmxkWDogbnVtYmVyO1xuICB3b3JsZFk6IG51bWJlcjtcbiAgYmFzZVNjYWxlOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBEYXRhUGFja2V0IHtcbiAgZnJvbUlkeDogbnVtYmVyOyAvLyAwLi40IChzdGF0aW9ucykgb3IgNSAoaHViKVxuICB0b0lkeDogbnVtYmVyO1xuICB0OiBudW1iZXI7XG4gIHNwZWVkOiBudW1iZXI7XG4gIGNvbG9yOiBudW1iZXI7XG4gIGJ1cnN0OiBib29sZWFuO1xufVxuXG5pbnRlcmZhY2UgQ29uZmV0dGlQaWVjZSB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB2eDogbnVtYmVyO1xuICB2eTogbnVtYmVyO1xuICByb3Q6IG51bWJlcjtcbiAgdnJvdDogbnVtYmVyO1xuICBzaXplOiBudW1iZXI7XG4gIGNvbG9yOiBudW1iZXI7XG4gIGxpZmU6IG51bWJlcjtcbn1cblxuZXhwb3J0IGNsYXNzIENvbW1hbmREZWNrU2NlbmUgZXh0ZW5kcyBQaGFzZXIuU2NlbmUge1xuICBwcml2YXRlIG1pc3Npb24hOiBNaXNzaW9uU3RhdGU7XG4gIHByaXZhdGUgc291bmRNZ3IhOiBTb3VuZE1hbmFnZXI7XG5cbiAgcHJpdmF0ZSBkZWNrQmchOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgaHViU3ByaXRlITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIGh1Ykdsb3dHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgY29uZHVpdEdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBwYWNrZXRHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgY2VyZW1vbnlHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG5cbiAgcHJpdmF0ZSBub2RlczogQ29uc29sZU5vZGVbXSA9IFtdO1xuICBwcml2YXRlIHBhY2tldHM6IERhdGFQYWNrZXRbXSA9IFtdO1xuICBwcml2YXRlIGNvbmZldHRpOiBDb25mZXR0aVBpZWNlW10gPSBbXTtcblxuICBwcml2YXRlIHdvcmxkVyA9IDEyODA7XG4gIHByaXZhdGUgd29ybGRIID0gNzIwO1xuICBwcml2YXRlIGh1YlggPSA2NDA7XG4gIHByaXZhdGUgaHViWSA9IDIzMDtcbiAgcHJpdmF0ZSBlbGFwc2VkID0gMDtcblxuICAvLyBSaWJib24tY3V0dGluZyBhbmltYXRpb24gc3RhdGVcbiAgcHJpdmF0ZSBjZXJlbW9ueUFjdGl2ZSA9IGZhbHNlO1xuICBwcml2YXRlIGNlcmVtb255VGltZXIgPSAwO1xuICBwcml2YXRlIHJpYmJvblNuaXBwZWQgPSBmYWxzZTtcblxuICAvLyBTbW9vdGggY2FtZXJhIHpvb20gdGFyZ2V0XG4gIHByaXZhdGUgdGFyZ2V0Q2FtWCA9IDY0MDtcbiAgcHJpdmF0ZSB0YXJnZXRDYW1ZID0gMzYwO1xuICBwcml2YXRlIHRhcmdldFpvb20gPSAxO1xuXG4gIHByaXZhdGUgb25SZXNpemVCb3VuZD86IChnYW1lU2l6ZTogUGhhc2VyLlN0cnVjdHMuU2l6ZSkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBvblN0YXRlQ2hhbmdlZEJvdW5kPzogKCkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBvblN0YXRpb25WZXJpZmllZEJvdW5kPzogKGlkOiBTdGF0aW9uSWQpID0+IHZvaWQ7XG4gIHByaXZhdGUgb25TdGF0aW9uRm9jdXNlZEJvdW5kPzogKGlkOiBTdGF0aW9uSWQgfCBudWxsKSA9PiB2b2lkO1xuICBwcml2YXRlIG9uQ2VyZW1vbnlCb3VuZD86ICgpID0+IHZvaWQ7XG4gIHByaXZhdGUgb25SZXNldEJvdW5kPzogKCkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcihtaXNzaW9uOiBNaXNzaW9uU3RhdGUsIHNvdW5kTWdyOiBTb3VuZE1hbmFnZXIpIHtcbiAgICBzdXBlcih7IGtleTogJ0NvbW1hbmREZWNrU2NlbmUnIH0pO1xuICAgIHRoaXMubWlzc2lvbiA9IG1pc3Npb247XG4gICAgdGhpcy5zb3VuZE1nciA9IHNvdW5kTWdyO1xuICB9XG5cbiAgaW5pdChkYXRhPzogeyBtaXNzaW9uPzogTWlzc2lvblN0YXRlOyBzb3VuZE1ncj86IFNvdW5kTWFuYWdlciB9KTogdm9pZCB7XG4gICAgaWYgKGRhdGE/Lm1pc3Npb24pIHRoaXMubWlzc2lvbiA9IGRhdGEubWlzc2lvbjtcbiAgICBpZiAoZGF0YT8uc291bmRNZ3IpIHRoaXMuc291bmRNZ3IgPSBkYXRhLnNvdW5kTWdyO1xuICAgIHRoaXMubm9kZXMgPSBbXTtcbiAgICB0aGlzLnBhY2tldHMgPSBbXTtcbiAgICB0aGlzLmNvbmZldHRpID0gW107XG4gICAgdGhpcy5jZXJlbW9ueUFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMuY2VyZW1vbnlUaW1lciA9IDA7XG4gICAgdGhpcy5yaWJib25TbmlwcGVkID0gZmFsc2U7XG4gICAgdGhpcy5lbGFwc2VkID0gMDtcbiAgfVxuXG4gIHByZWxvYWQoKTogdm9pZCB7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdjb21tYW5kX2RlY2snLCAnYXNzZXRzL2JhY2tncm91bmRzL2NvbW1hbmRfZGVjay5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2h1Yl9ob2xvZ3JhbScsICdhc3NldHMvc3ByaXRlcy9odWJfaG9sb2dyYW0ucG5nJyk7XG4gICAgZm9yIChjb25zdCBzIG9mIFNUQVRJT05TKSB7XG4gICAgICB0aGlzLmxvYWQuaW1hZ2Uocy5zcHJpdGVLZXksIGBhc3NldHMvc3ByaXRlcy8ke3Muc3ByaXRlS2V5fS5wbmdgKTtcbiAgICB9XG4gIH1cblxuICBjcmVhdGUoKTogdm9pZCB7XG4gICAgdGhpcy53b3JsZFcgPSB0aGlzLnNjYWxlLndpZHRoIHx8IDEyODA7XG4gICAgdGhpcy53b3JsZEggPSB0aGlzLnNjYWxlLmhlaWdodCB8fCA3MjA7XG5cbiAgICAvLyAxLiBCYWNrZ3JvdW5kIENvbW1hbmQgRGVja1xuICAgIHRoaXMuZGVja0JnID0gdGhpcy5hZGQuaW1hZ2UodGhpcy53b3JsZFcgLyAyLCB0aGlzLndvcmxkSCAvIDIsICdjb21tYW5kX2RlY2snKTtcbiAgICB0aGlzLmRlY2tCZy5zZXREZXB0aCgwKTtcblxuICAgIC8vIDIuIERhdGEgQ29uZHVpdHMgTGF5ZXIgKHVuZGVyIGNvbnNvbGVzKVxuICAgIHRoaXMuY29uZHVpdEdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoMik7XG4gICAgdGhpcy5wYWNrZXRHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDMpO1xuXG4gICAgLy8gMy4gQ2VudGVyIENvbW11bml0eSBIdWIgSG9sb2dyYW1cbiAgICB0aGlzLmh1Ykdsb3dHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDQpO1xuICAgIHRoaXMuaHViU3ByaXRlID0gdGhpcy5hZGQuaW1hZ2UodGhpcy5odWJYLCB0aGlzLmh1YlksICdodWJfaG9sb2dyYW0nKS5zZXREZXB0aCg1KTtcblxuICAgIC8vIDQuIEZpdmUgTWlzc2lvbiBDb25zb2xlc1xuICAgIGZvciAoY29uc3Qgc3Qgb2YgU1RBVElPTlMpIHtcbiAgICAgIGNvbnN0IGNvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKS5zZXREZXB0aCgxMCk7XG4gICAgICBjb25zdCByaW5nID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICAgIGNvbnN0IHNwcml0ZSA9IHRoaXMuYWRkLmltYWdlKDAsIDAsIHN0LnNwcml0ZUtleSk7XG4gICAgICBjb25zdCBiYWRnZUJnID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcblxuICAgICAgY29uc3QgbGFiZWxUZXh0ID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMCwgYDAke3N0LmlkfSAke3N0LnNob3J0TmFtZS50b1VwcGVyQ2FzZSgpfWAsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiAnXCJDaGFrcmEgUGV0Y2hcIiwgc2Fucy1zZXJpZicsXG4gICAgICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgICBjb2xvcjogJyNmOGZhZmMnLFxuICAgICAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICAgICAgfSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSk7XG5cbiAgICAgIGNvbnN0IHN0YXR1c1RleHQgPSB0aGlzLmFkZFxuICAgICAgICAudGV4dCgwLCAwLCAnTE9DS0VEJywge1xuICAgICAgICAgIGZvbnRGYW1pbHk6ICdcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJyxcbiAgICAgICAgICBmb250U2l6ZTogJzEwcHgnLFxuICAgICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICAgIGNvbG9yOiAnIzk0YTNiOCcsXG4gICAgICAgICAgYWxpZ246ICdjZW50ZXInLFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KTtcblxuICAgICAgY29udGFpbmVyLmFkZChbcmluZywgc3ByaXRlLCBiYWRnZUJnLCBsYWJlbFRleHQsIHN0YXR1c1RleHRdKTtcblxuICAgICAgc3ByaXRlLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KTtcbiAgICAgIHNwcml0ZS5vbigncG9pbnRlcmRvd24nLCAoKSA9PiB7XG4gICAgICAgIGlmICh0aGlzLm1pc3Npb24uc25hcHNob3Quc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICAgICAgaWYgKHRoaXMubWlzc2lvbi5pc1N0YXRpb25VbmxvY2tlZChzdC5pZCkpIHtcbiAgICAgICAgICB0aGlzLnNvdW5kTWdyLnBsYXlPcGVuKCk7XG4gICAgICAgICAgdGhpcy5taXNzaW9uLmZvY3VzU3RhdGlvbihzdC5pZCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5zb3VuZE1nci5wbGF5RXJyb3IoKTtcbiAgICAgICAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgICAgICAgdGFyZ2V0czogY29udGFpbmVyLFxuICAgICAgICAgICAgeDogbm9kZS53b3JsZFggKyA2LFxuICAgICAgICAgICAgZHVyYXRpb246IDUwLFxuICAgICAgICAgICAgeW95bzogdHJ1ZSxcbiAgICAgICAgICAgIHJlcGVhdDogMixcbiAgICAgICAgICAgIG9uQ29tcGxldGU6ICgpID0+IHtcbiAgICAgICAgICAgICAgY29udGFpbmVyLnggPSBub2RlLndvcmxkWDtcbiAgICAgICAgICAgIH0sXG4gICAgICAgICAgfSk7XG4gICAgICAgIH1cbiAgICAgIH0pO1xuXG4gICAgICBzcHJpdGUub24oJ3BvaW50ZXJvdmVyJywgKCkgPT4ge1xuICAgICAgICBpZiAodGhpcy5taXNzaW9uLnNuYXBzaG90LnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIHRoaXMubWlzc2lvbi5pc1N0YXRpb25VbmxvY2tlZChzdC5pZCkpIHtcbiAgICAgICAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgICAgICAgdGFyZ2V0czogc3ByaXRlLFxuICAgICAgICAgICAgc2NhbGU6IG5vZGUuYmFzZVNjYWxlICogMS4wNyxcbiAgICAgICAgICAgIGR1cmF0aW9uOiAxNDAsXG4gICAgICAgICAgICBlYXNlOiAnUXVhZC5lYXNlT3V0JyxcbiAgICAgICAgICB9KTtcbiAgICAgICAgfVxuICAgICAgfSk7XG5cbiAgICAgIHNwcml0ZS5vbigncG9pbnRlcm91dCcsICgpID0+IHtcbiAgICAgICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgICAgICB0YXJnZXRzOiBzcHJpdGUsXG4gICAgICAgICAgc2NhbGU6IG5vZGUuYmFzZVNjYWxlLFxuICAgICAgICAgIGR1cmF0aW9uOiAxNDAsXG4gICAgICAgICAgZWFzZTogJ1F1YWQuZWFzZU91dCcsXG4gICAgICAgIH0pO1xuICAgICAgfSk7XG5cbiAgICAgIGNvbnN0IG5vZGU6IENvbnNvbGVOb2RlID0ge1xuICAgICAgICBpZDogc3QuaWQsXG4gICAgICAgIGNvbnRhaW5lcixcbiAgICAgICAgc3ByaXRlLFxuICAgICAgICByaW5nLFxuICAgICAgICBiYWRnZUJnLFxuICAgICAgICBsYWJlbFRleHQsXG4gICAgICAgIHN0YXR1c1RleHQsXG4gICAgICAgIHdvcmxkWDogMCxcbiAgICAgICAgd29ybGRZOiAwLFxuICAgICAgICBiYXNlU2NhbGU6IDAuNDUsXG4gICAgICB9O1xuICAgICAgdGhpcy5ub2Rlcy5wdXNoKG5vZGUpO1xuICAgIH1cblxuICAgIC8vIDUuIENlcmVtb255IE92ZXJsYXkgR3JhcGhpY3MgKFJpYmJvbiArIENvbmZldHRpKVxuICAgIHRoaXMuY2VyZW1vbnlHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDMwKTtcblxuICAgIC8vIFNlZWQgYW1iaWVudCBkYXRhIHBhY2tldHMgYWxvbmcgY29uZHVpdHNcbiAgICB0aGlzLnNlZWRBbWJpZW50UGFja2V0cygpO1xuXG4gICAgLy8gTGF5b3V0IGZvciBjdXJyZW50IHZpZXdwb3J0XG4gICAgdGhpcy5sYXlvdXREZWNrKHRoaXMud29ybGRXLCB0aGlzLndvcmxkSCk7XG4gICAgdGhpcy5yZWZyZXNoTm9kZVZpc3VhbHMoKTtcblxuICAgIC8vIFdpcmUgUGhhc2VyIHJlc2l6ZSAmIE1pc3Npb25TdGF0ZSBldmVudHNcbiAgICB0aGlzLm9uUmVzaXplQm91bmQgPSAoZ2FtZVNpemU6IFBoYXNlci5TdHJ1Y3RzLlNpemUpID0+IHtcbiAgICAgIHRoaXMubGF5b3V0RGVjayhnYW1lU2l6ZS53aWR0aCwgZ2FtZVNpemUuaGVpZ2h0KTtcbiAgICB9O1xuICAgIHRoaXMuc2NhbGUub24oJ3Jlc2l6ZScsIHRoaXMub25SZXNpemVCb3VuZCk7XG5cbiAgICB0aGlzLm9uU3RhdGVDaGFuZ2VkQm91bmQgPSAoKSA9PiB0aGlzLnJlZnJlc2hOb2RlVmlzdWFscygpO1xuICAgIHRoaXMub25TdGF0aW9uVmVyaWZpZWRCb3VuZCA9IChpZDogU3RhdGlvbklkKSA9PiB0aGlzLnNwYXduVmVyaWZpY2F0aW9uQnVyc3QoaWQpO1xuICAgIHRoaXMub25TdGF0aW9uRm9jdXNlZEJvdW5kID0gKGlkOiBTdGF0aW9uSWQgfCBudWxsKSA9PiB0aGlzLnVwZGF0ZUNhbWVyYUZvY3VzKGlkKTtcbiAgICB0aGlzLm9uQ2VyZW1vbnlCb3VuZCA9ICgpID0+IHRoaXMudHJpZ2dlckNlcmVtb255KCk7XG4gICAgdGhpcy5vblJlc2V0Qm91bmQgPSAoKSA9PiB7XG4gICAgICB0aGlzLmNlcmVtb255QWN0aXZlID0gZmFsc2U7XG4gICAgICB0aGlzLmNlcmVtb255VGltZXIgPSAwO1xuICAgICAgdGhpcy5yaWJib25TbmlwcGVkID0gZmFsc2U7XG4gICAgICB0aGlzLmNvbmZldHRpID0gW107XG4gICAgICB0aGlzLmNlcmVtb255R2Z4LmNsZWFyKCk7XG4gICAgICB0aGlzLnVwZGF0ZUNhbWVyYUZvY3VzKG51bGwpO1xuICAgICAgdGhpcy5yZWZyZXNoTm9kZVZpc3VhbHMoKTtcbiAgICB9O1xuXG4gICAgdGhpcy5taXNzaW9uLm9uKCdzdGF0ZUNoYW5nZWQnLCB0aGlzLm9uU3RhdGVDaGFuZ2VkQm91bmQpO1xuICAgIHRoaXMubWlzc2lvbi5vbignc3RhdGlvblZlcmlmaWVkJywgdGhpcy5vblN0YXRpb25WZXJpZmllZEJvdW5kKTtcbiAgICB0aGlzLm1pc3Npb24ub24oJ3N0YXRpb25Gb2N1c2VkJywgdGhpcy5vblN0YXRpb25Gb2N1c2VkQm91bmQpO1xuICAgIHRoaXMubWlzc2lvbi5vbignY2VyZW1vbnlTdGFydGVkJywgdGhpcy5vbkNlcmVtb255Qm91bmQpO1xuICAgIHRoaXMubWlzc2lvbi5vbigncmVzZXQnLCB0aGlzLm9uUmVzZXRCb3VuZCk7XG5cbiAgICB0aGlzLmV2ZW50cy5vbmNlKCdzaHV0ZG93bicsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLm9uUmVzaXplQm91bmQpIHRoaXMuc2NhbGUub2ZmKCdyZXNpemUnLCB0aGlzLm9uUmVzaXplQm91bmQpO1xuICAgICAgaWYgKHRoaXMub25TdGF0ZUNoYW5nZWRCb3VuZCkgdGhpcy5taXNzaW9uLm9mZignc3RhdGVDaGFuZ2VkJywgdGhpcy5vblN0YXRlQ2hhbmdlZEJvdW5kKTtcbiAgICAgIGlmICh0aGlzLm9uU3RhdGlvblZlcmlmaWVkQm91bmQpIHRoaXMubWlzc2lvbi5vZmYoJ3N0YXRpb25WZXJpZmllZCcsIHRoaXMub25TdGF0aW9uVmVyaWZpZWRCb3VuZCk7XG4gICAgICBpZiAodGhpcy5vblN0YXRpb25Gb2N1c2VkQm91bmQpIHRoaXMubWlzc2lvbi5vZmYoJ3N0YXRpb25Gb2N1c2VkJywgdGhpcy5vblN0YXRpb25Gb2N1c2VkQm91bmQpO1xuICAgICAgaWYgKHRoaXMub25DZXJlbW9ueUJvdW5kKSB0aGlzLm1pc3Npb24ub2ZmKCdjZXJlbW9ueVN0YXJ0ZWQnLCB0aGlzLm9uQ2VyZW1vbnlCb3VuZCk7XG4gICAgICBpZiAodGhpcy5vblJlc2V0Qm91bmQpIHRoaXMubWlzc2lvbi5vZmYoJ3Jlc2V0JywgdGhpcy5vblJlc2V0Qm91bmQpO1xuICAgIH0pO1xuXG4gICAgLy8gTm90aWZ5IG1haW4udHMgdGhhdCBzY2VuZSBpcyBmdWxseSByZWFkeVxuICAgIHRoaXMuZ2FtZS5ldmVudHMuZW1pdCgnZGVjay1yZWFkeScpO1xuICB9XG5cbiAgcHJpdmF0ZSBsYXlvdXREZWNrKHc6IG51bWJlciwgaDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy53b3JsZFcgPSBNYXRoLm1heCgzMjAsIHcpO1xuICAgIHRoaXMud29ybGRIID0gTWF0aC5tYXgoMjQwLCBoKTtcblxuICAgIC8vIENvdmVyLWZpdCBiYWNrZ3JvdW5kIGltYWdlXG4gICAgY29uc3QgYmdUZXggPSB0aGlzLnRleHR1cmVzLmdldCgnY29tbWFuZF9kZWNrJykuZ2V0U291cmNlSW1hZ2UoKTtcbiAgICBjb25zdCBiZ1NjYWxlID0gTWF0aC5tYXgodGhpcy53b3JsZFcgLyAoYmdUZXgud2lkdGggfHwgMjA0OCksIHRoaXMud29ybGRIIC8gKGJnVGV4LmhlaWdodCB8fCAxMDI0KSk7XG4gICAgdGhpcy5kZWNrQmcuc2V0UG9zaXRpb24odGhpcy53b3JsZFcgLyAyLCB0aGlzLndvcmxkSCAvIDIpLnNldFNjYWxlKGJnU2NhbGUpO1xuXG4gICAgLy8gU2FmZSB2ZXJ0aWNhbCBiYW5kIGJlbG93IHRvcCBNYXN0ZXIgSFVEIGFuZCBhYm92ZSBib3R0b20gcHJvbXB0XG4gICAgY29uc3QgaXNTaG9ydExhbmRzY2FwZSA9IHRoaXMud29ybGRIIDwgNDgwICYmIHRoaXMud29ybGRXID4gdGhpcy53b3JsZEg7XG4gICAgY29uc3QgdG9wU2FmZSA9IGlzU2hvcnRMYW5kc2NhcGUgPyA1NCA6IHcgPCA3MDAgPyA3OCA6IDc0O1xuICAgIGNvbnN0IGJvdHRvbVNhZmUgPSBpc1Nob3J0TGFuZHNjYXBlID8gNjYgOiA3NDtcbiAgICBjb25zdCB1c2FibGVIID0gTWF0aC5tYXgoMTYwLCB0aGlzLndvcmxkSCAtIHRvcFNhZmUgLSBib3R0b21TYWZlKTtcbiAgICBjb25zdCBtaW5EaW0gPSBNYXRoLm1pbih0aGlzLndvcmxkVywgdXNhYmxlSCk7XG5cbiAgICAvLyBDZW50ZXIgQ29tbXVuaXR5IEh1YiBIb2xvZ3JhbSBpbiB0b3AtY2VudGVyIGNpcmN1bGFyIGJheVxuICAgIHRoaXMuaHViWCA9IHRoaXMud29ybGRXICogMC41O1xuICAgIHRoaXMuaHViWSA9IHRvcFNhZmUgKyB1c2FibGVIICogKGlzU2hvcnRMYW5kc2NhcGUgPyAwLjI4IDogMC4yNyk7XG4gICAgY29uc3QgaHViU2NhbGUgPSBQaGFzZXIuTWF0aC5DbGFtcCgobWluRGltICogKGlzU2hvcnRMYW5kc2NhcGUgPyAwLjQ0IDogMC40OCkpIC8gNTEyLCAwLjIyLCAwLjU4KTtcbiAgICB0aGlzLmh1YlNwcml0ZS5zZXRQb3NpdGlvbih0aGlzLmh1YlgsIHRoaXMuaHViWSkuc2V0U2NhbGUoaHViU2NhbGUpO1xuXG4gICAgLy8gNSBDb25zb2xlcyBhcnJhbmdlZCBpbiBmbGFnc2hpcCBzZW1pLWNpcmN1bGFyIGFyY1xuICAgIGNvbnN0IGlzUG9ydHJhaXQgPSB0aGlzLndvcmxkSCA+IHRoaXMud29ybGRXICogMS4wNTtcbiAgICBjb25zdCBjb25zb2xlU2NhbGUgPSBQaGFzZXIuTWF0aC5DbGFtcCgobWluRGltICogKGlzUG9ydHJhaXQgPyAwLjI0IDogaXNTaG9ydExhbmRzY2FwZSA/IDAuMjcgOiAwLjI4KSkgLyAyNTYsIDAuMjQsIDAuNTYpO1xuICAgIGNvbnN0IGxhYmVsT2Zmc2V0WSA9IDEyOCAqIGNvbnNvbGVTY2FsZSArIChpc1Nob3J0TGFuZHNjYXBlID8gMTggOiAyMik7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IFNUQVRJT05TLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBzdCA9IFNUQVRJT05TW2ldO1xuICAgICAgY29uc3Qgbm9kZSA9IHRoaXMubm9kZXNbaV07XG4gICAgICBpZiAoIW5vZGUpIGNvbnRpbnVlO1xuXG4gICAgICBpZiAoaXNQb3J0cmFpdCkge1xuICAgICAgICAvLyAyLTEtMiBjbGVhbiBzdGFnZ2VyZWQgbGF5b3V0IGZvciBuYXJyb3cgcG9ydHJhaXQgc2NyZWVuc1xuICAgICAgICBjb25zdCBwb3J0cmFpdENvb3JkczogW251bWJlciwgbnVtYmVyXVtdID0gW1xuICAgICAgICAgIFswLjI0LCAwLjU2XSxcbiAgICAgICAgICBbMC43NiwgMC41Nl0sXG4gICAgICAgICAgWzAuNTAsIDAuNzJdLFxuICAgICAgICAgIFswLjI0LCAwLjg4XSxcbiAgICAgICAgICBbMC43NiwgMC44OF0sXG4gICAgICAgIF07XG4gICAgICAgIG5vZGUud29ybGRYID0gdGhpcy53b3JsZFcgKiBwb3J0cmFpdENvb3Jkc1tpXVswXTtcbiAgICAgICAgbm9kZS53b3JsZFkgPSB0b3BTYWZlICsgdXNhYmxlSCAqIHBvcnRyYWl0Q29vcmRzW2ldWzFdO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgbm9kZS53b3JsZFggPSB0aGlzLndvcmxkVyAqIHN0Lm54O1xuICAgICAgICBjb25zdCB5Tm9ybSA9IGlzU2hvcnRMYW5kc2NhcGUgPyBNYXRoLm1pbihzdC5ueSAtIDAuMSwgMC42NykgOiBzdC5ueSAtIDAuMDQ7XG4gICAgICAgIG5vZGUud29ybGRZID0gdG9wU2FmZSArIHVzYWJsZUggKiB5Tm9ybTtcbiAgICAgIH1cblxuICAgICAgbm9kZS5iYXNlU2NhbGUgPSBjb25zb2xlU2NhbGU7XG4gICAgICBub2RlLmNvbnRhaW5lci5zZXRQb3NpdGlvbihub2RlLndvcmxkWCwgbm9kZS53b3JsZFkpO1xuICAgICAgbm9kZS5zcHJpdGUuc2V0U2NhbGUoY29uc29sZVNjYWxlKTtcblxuICAgICAgbm9kZS5sYWJlbFRleHQuc2V0UG9zaXRpb24oMCwgbGFiZWxPZmZzZXRZKTtcbiAgICAgIG5vZGUuc3RhdHVzVGV4dC5zZXRQb3NpdGlvbigwLCBsYWJlbE9mZnNldFkgKyAxNSk7XG4gICAgfVxuXG4gICAgdGhpcy51cGRhdGVDYW1lcmFGb2N1cyh0aGlzLm1pc3Npb24uc25hcHNob3QuZm9jdXNlZFN0YXRpb24pO1xuICAgIHRoaXMucmVmcmVzaE5vZGVWaXN1YWxzKCk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUNhbWVyYUZvY3VzKGlkOiBTdGF0aW9uSWQgfCBudWxsKTogdm9pZCB7XG4gICAgaWYgKGlkID09PSBudWxsKSB7XG4gICAgICB0aGlzLnRhcmdldENhbVggPSB0aGlzLndvcmxkVyAvIDI7XG4gICAgICB0aGlzLnRhcmdldENhbVkgPSB0aGlzLndvcmxkSCAvIDI7XG4gICAgICB0aGlzLnRhcmdldFpvb20gPSAxLjA7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IG5vZGUgPSB0aGlzLm5vZGVzW2lkIC0gMV07XG4gICAgICBpZiAobm9kZSkge1xuICAgICAgICB0aGlzLnRhcmdldENhbVggPSBub2RlLndvcmxkWDtcbiAgICAgICAgdGhpcy50YXJnZXRDYW1ZID0gbm9kZS53b3JsZFk7XG4gICAgICAgIHRoaXMudGFyZ2V0Wm9vbSA9IDEuMjQ7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZWZyZXNoTm9kZVZpc3VhbHMoKTogdm9pZCB7XG4gICAgY29uc3Qgc25hcCA9IHRoaXMubWlzc2lvbi5zbmFwc2hvdDtcbiAgICBjb25zdCBjb21wbGV0ZWRDb3VudCA9IHNuYXAuY29tcGxldGVkU3RhdGlvbnMubGVuZ3RoO1xuXG4gICAgLy8gSHViIGhvbG9ncmFtIHBvd2VycyB1cCBwcm9ncmVzc2l2ZWx5IGZyb20gMC40MiAtPiAxLjAgYWxwaGEgYXMgc3RhdGlvbnMgdmVyaWZ5XG4gICAgY29uc3QgaHViQWxwaGEgPSAwLjQ1ICsgKGNvbXBsZXRlZENvdW50IC8gNSkgKiAwLjU1O1xuICAgIHRoaXMuaHViU3ByaXRlLnNldEFscGhhKGh1YkFscGhhKTtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy5ub2Rlcy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3Qgbm9kZSA9IHRoaXMubm9kZXNbaV07XG4gICAgICBjb25zdCBzdCA9IFNUQVRJT05TW2ldO1xuICAgICAgY29uc3QgZG9uZSA9IHNuYXAuY29tcGxldGVkU3RhdGlvbnMuaW5jbHVkZXMoc3QuaWQpO1xuICAgICAgY29uc3QgaXNBY3RpdmUgPSBzbmFwLmFjdGl2ZVN0YXRpb24gPT09IHN0LmlkICYmICFkb25lO1xuICAgICAgY29uc3QgdW5sb2NrZWQgPSB0aGlzLm1pc3Npb24uaXNTdGF0aW9uVW5sb2NrZWQoc3QuaWQpO1xuXG4gICAgICBub2RlLnNwcml0ZS5zZXRBbHBoYSh1bmxvY2tlZCA/IDEgOiAwLjQ4KTtcblxuICAgICAgLy8gRHJhdyBuYW1lcGxhdGUgYmFja2luZ1xuICAgICAgbm9kZS5iYWRnZUJnLmNsZWFyKCk7XG4gICAgICBjb25zdCBwbGF0ZVcgPSAxMzI7XG4gICAgICBjb25zdCBwbGF0ZUggPSAzNDtcbiAgICAgIGNvbnN0IHBsYXRlWSA9IG5vZGUubGFiZWxUZXh0LnkgLSAxMDtcbiAgICAgIGNvbnN0IGJvcmRlckNvbCA9IGRvbmUgPyAweDEwYjk4MSA6IGlzQWN0aXZlID8gMHgyMmQzZWUgOiAweDQ3NTU2OTtcblxuICAgICAgbm9kZS5iYWRnZUJnLmZpbGxTdHlsZSgweDA5MTIyNCwgMC45Mik7XG4gICAgICBub2RlLmJhZGdlQmcuZmlsbFJvdW5kZWRSZWN0KC1wbGF0ZVcgLyAyLCBwbGF0ZVksIHBsYXRlVywgcGxhdGVILCA2KTtcbiAgICAgIG5vZGUuYmFkZ2VCZy5saW5lU3R5bGUoMS41LCBib3JkZXJDb2wsIHVubG9ja2VkID8gMC45NSA6IDAuNDUpO1xuICAgICAgbm9kZS5iYWRnZUJnLnN0cm9rZVJvdW5kZWRSZWN0KC1wbGF0ZVcgLyAyLCBwbGF0ZVksIHBsYXRlVywgcGxhdGVILCA2KTtcblxuICAgICAgaWYgKGRvbmUpIHtcbiAgICAgICAgbm9kZS5zdGF0dXNUZXh0LnNldFRleHQoJ1x1MjcxMyBWRVJJRklFRCcpLnNldENvbG9yKCcjMzRkMzk5Jyk7XG4gICAgICB9IGVsc2UgaWYgKGlzQWN0aXZlKSB7XG4gICAgICAgIG5vZGUuc3RhdHVzVGV4dC5zZXRUZXh0KCdcdTI1Q0YgQUNUSVZFJykuc2V0Q29sb3IoJyMyMmQzZWUnKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIG5vZGUuc3RhdHVzVGV4dC5zZXRUZXh0KCdMT0NLRUQnKS5zZXRDb2xvcignIzY0NzQ4YicpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc2VlZEFtYmllbnRQYWNrZXRzKCk6IHZvaWQge1xuICAgIHRoaXMucGFja2V0cyA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSB7XG4gICAgICB0aGlzLnBhY2tldHMucHVzaCh7XG4gICAgICAgIGZyb21JZHg6IGksXG4gICAgICAgIHRvSWR4OiBpICsgMSxcbiAgICAgICAgdDogaSAqIDAuMjUsXG4gICAgICAgIHNwZWVkOiAwLjMyLFxuICAgICAgICBjb2xvcjogMHgyMmQzZWUsXG4gICAgICAgIGJ1cnN0OiBmYWxzZSxcbiAgICAgIH0pO1xuICAgIH1cbiAgICAvLyBTdGF0aW9uIDUgdG8gSHViXG4gICAgdGhpcy5wYWNrZXRzLnB1c2goe1xuICAgICAgZnJvbUlkeDogNCxcbiAgICAgIHRvSWR4OiA1LFxuICAgICAgdDogMC41LFxuICAgICAgc3BlZWQ6IDAuMjgsXG4gICAgICBjb2xvcjogMHhmYmJmMjQsXG4gICAgICBidXJzdDogZmFsc2UsXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHNwYXduVmVyaWZpY2F0aW9uQnVyc3Qoc3RhdGlvbklkOiBTdGF0aW9uSWQpOiB2b2lkIHtcbiAgICBjb25zdCBpZHggPSBzdGF0aW9uSWQgLSAxO1xuICAgIGNvbnN0IG5leHRJZHggPSBzdGF0aW9uSWQgPCA1ID8gaWR4ICsgMSA6IDU7XG4gICAgdGhpcy5zb3VuZE1nci5wbGF5Q29uZHVpdCgpO1xuICAgIGZvciAobGV0IGsgPSAwOyBrIDwgNTsgaysrKSB7XG4gICAgICB0aGlzLnBhY2tldHMucHVzaCh7XG4gICAgICAgIGZyb21JZHg6IGlkeCxcbiAgICAgICAgdG9JZHg6IG5leHRJZHgsXG4gICAgICAgIHQ6IC1rICogMC4wOCxcbiAgICAgICAgc3BlZWQ6IDAuOTUsXG4gICAgICAgIGNvbG9yOiAweDM0ZDM5OSxcbiAgICAgICAgYnVyc3Q6IHRydWUsXG4gICAgICB9KTtcbiAgICAgIC8vIEFsc28gc2VuZCB0ZWxlbWV0cnkgcGFja2V0IHN0cmFpZ2h0IHRvIGh1YlxuICAgICAgdGhpcy5wYWNrZXRzLnB1c2goe1xuICAgICAgICBmcm9tSWR4OiBpZHgsXG4gICAgICAgIHRvSWR4OiA1LFxuICAgICAgICB0OiAtayAqIDAuMDksXG4gICAgICAgIHNwZWVkOiAwLjg1LFxuICAgICAgICBjb2xvcjogU1RBVElPTlNbaWR4XS5hY2NlbnRIZXgsXG4gICAgICAgIGJ1cnN0OiB0cnVlLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB0cmlnZ2VyQ2VyZW1vbnkoKTogdm9pZCB7XG4gICAgdGhpcy5jZXJlbW9ueUFjdGl2ZSA9IHRydWU7XG4gICAgdGhpcy5jZXJlbW9ueVRpbWVyID0gMDtcbiAgICB0aGlzLnJpYmJvblNuaXBwZWQgPSBmYWxzZTtcbiAgICB0aGlzLnVwZGF0ZUNhbWVyYUZvY3VzKG51bGwpO1xuICAgIHRoaXMuc291bmRNZ3IucGxheUZhbmZhcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25Db25mZXR0aSgpOiB2b2lkIHtcbiAgICBjb25zdCBwYWxldHRlID0gWzB4MjJkM2VlLCAweDEwYjk4MSwgMHhmYmJmMjQsIDB4ZjQzZjVlLCAweGE3OGJmYSwgMHhmOGZhZmNdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgOTA7IGkrKykge1xuICAgICAgY29uc3QgYW5nbGUgPSBQaGFzZXIuTWF0aC5GbG9hdEJldHdlZW4oMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY29uc3Qgc3BlZWQgPSBQaGFzZXIuTWF0aC5GbG9hdEJldHdlZW4oOTAsIDM0MCk7XG4gICAgICB0aGlzLmNvbmZldHRpLnB1c2goe1xuICAgICAgICB4OiB0aGlzLmh1YlggKyBQaGFzZXIuTWF0aC5GbG9hdEJldHdlZW4oLTQwLCA0MCksXG4gICAgICAgIHk6IHRoaXMuaHViWSArIFBoYXNlci5NYXRoLkZsb2F0QmV0d2VlbigtMjAsIDIwKSxcbiAgICAgICAgdng6IE1hdGguY29zKGFuZ2xlKSAqIHNwZWVkLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nbGUpICogc3BlZWQgLSAxMjAsXG4gICAgICAgIHJvdDogUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKDAsIE1hdGguUEkgKiAyKSxcbiAgICAgICAgdnJvdDogUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKC04LCA4KSxcbiAgICAgICAgc2l6ZTogUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKDUsIDEwKSxcbiAgICAgICAgY29sb3I6IHBhbGV0dGVbaSAlIHBhbGV0dGUubGVuZ3RoXSxcbiAgICAgICAgbGlmZTogUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKDIuMiwgNC4wKSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZ2V0UG9pbnRQb3MoaWR4OiBudW1iZXIpOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0ge1xuICAgIGlmIChpZHggPT09IDUpIHJldHVybiB7IHg6IHRoaXMuaHViWCwgeTogdGhpcy5odWJZIH07XG4gICAgY29uc3QgbiA9IHRoaXMubm9kZXNbaWR4XTtcbiAgICByZXR1cm4gbiA/IHsgeDogbi53b3JsZFgsIHk6IG4ud29ybGRZIH0gOiB7IHg6IHRoaXMuaHViWCwgeTogdGhpcy5odWJZIH07XG4gIH1cblxuICBwdWJsaWMgc3RlcFNpbXVsYXRpb24oZHRTZWM6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuZWxhcHNlZCArPSBkdFNlYztcblxuICAgIC8vIFNtb290aCBjYW1lcmEgbGVycFxuICAgIGNvbnN0IGNhbSA9IHRoaXMuY2FtZXJhcy5tYWluO1xuICAgIGNvbnN0IGxlcnAgPSBNYXRoLm1pbigxLCBkdFNlYyAqIDYuNSk7XG4gICAgY2FtLnpvb20gPSBQaGFzZXIuTWF0aC5MaW5lYXIoY2FtLnpvb20sIHRoaXMudGFyZ2V0Wm9vbSwgbGVycCk7XG4gICAgY29uc3QgY3VyWCA9IGNhbS5zY3JvbGxYICsgY2FtLndpZHRoIC8gMjtcbiAgICBjb25zdCBjdXJZID0gY2FtLnNjcm9sbFkgKyBjYW0uaGVpZ2h0IC8gMjtcbiAgICBjYW0uY2VudGVyT24oXG4gICAgICBQaGFzZXIuTWF0aC5MaW5lYXIoY3VyWCwgdGhpcy50YXJnZXRDYW1YLCBsZXJwKSxcbiAgICAgIFBoYXNlci5NYXRoLkxpbmVhcihjdXJZLCB0aGlzLnRhcmdldENhbVksIGxlcnApXG4gICAgKTtcblxuICAgIC8vIERyYXcgaHViIGhvbG9ncmFwaGljIHB1bHNlIHJpbmdzXG4gICAgdGhpcy5kcmF3SHViR2xvdygpO1xuXG4gICAgLy8gRHJhdyBzdGF0aW9uIHJpbmdzIChwdWxzaW5nIGFjdGl2ZSAvIHN0ZWFkeSBlbWVyYWxkIHZlcmlmaWVkKVxuICAgIHRoaXMuZHJhd1N0YXRpb25SaW5ncygpO1xuXG4gICAgLy8gRHJhdyBjb25kdWl0cyAmIHVwZGF0ZSBwYWNrZXRzXG4gICAgdGhpcy5kcmF3Q29uZHVpdHNBbmRQYWNrZXRzKGR0U2VjKTtcblxuICAgIC8vIFVwZGF0ZSBjZXJlbW9ueSByaWJib24gJiBjb25mZXR0aVxuICAgIGlmICh0aGlzLmNlcmVtb255QWN0aXZlKSB7XG4gICAgICB0aGlzLnVwZGF0ZUNlcmVtb255KGR0U2VjKTtcbiAgICB9XG4gIH1cblxuICB1cGRhdGUoX3RpbWU6IG51bWJlciwgZGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGR0U2VjID0gTWF0aC5taW4oZGVsdGEgLyAxMDAwLCAwLjA1KTtcbiAgICB0aGlzLnN0ZXBTaW11bGF0aW9uKGR0U2VjKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0h1Ykdsb3coKTogdm9pZCB7XG4gICAgdGhpcy5odWJHbG93R2Z4LmNsZWFyKCk7XG4gICAgY29uc3QgY29tcGxldGVkID0gdGhpcy5taXNzaW9uLnNuYXBzaG90LmNvbXBsZXRlZFN0YXRpb25zLmxlbmd0aDtcbiAgICBjb25zdCBiYXNlUiA9IDE2NSAqIHRoaXMuaHViU3ByaXRlLnNjYWxlWDtcbiAgICBjb25zdCBwdWxzZSA9IE1hdGguc2luKHRoaXMuZWxhcHNlZCAqIDIuMikgKiA1O1xuXG4gICAgLy8gT3V0ZXIgYXJjaGl0ZWN0dXJhbCBoYWxvXG4gICAgY29uc3QgcmluZ0NvbCA9IGNvbXBsZXRlZCA9PT0gNSA/IDB4MzRkMzk5IDogMHgyMmQzZWU7XG4gICAgdGhpcy5odWJHbG93R2Z4LmxpbmVTdHlsZSgyLjUsIHJpbmdDb2wsIDAuMjUgKyAoY29tcGxldGVkIC8gNSkgKiAwLjQ1KTtcbiAgICB0aGlzLmh1Ykdsb3dHZnguc3Ryb2tlQ2lyY2xlKHRoaXMuaHViWCwgdGhpcy5odWJZLCBiYXNlUiArIDEyICsgcHVsc2UpO1xuXG4gICAgLy8gUm90YXRpbmcgZGFzaGVkIHByb2dyZXNzIGFyYyBzZWdtZW50cyAoNSBzZWdtZW50cyBmb3IgNSBzdGF0aW9ucylcbiAgICBjb25zdCBzZWdBbmdsZSA9IChNYXRoLlBJICogMikgLyA1O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNTsgaSsrKSB7XG4gICAgICBjb25zdCBkb25lID0gdGhpcy5taXNzaW9uLnNuYXBzaG90LmNvbXBsZXRlZFN0YXRpb25zLmluY2x1ZGVzKChpICsgMSkgYXMgU3RhdGlvbklkKTtcbiAgICAgIGNvbnN0IHN0YXJ0QSA9IC1NYXRoLlBJIC8gMiArIGkgKiBzZWdBbmdsZSArIDAuMDggKyB0aGlzLmVsYXBzZWQgKiAwLjEyO1xuICAgICAgY29uc3QgZW5kQSA9IHN0YXJ0QSArIHNlZ0FuZ2xlIC0gMC4xNjtcbiAgICAgIHRoaXMuaHViR2xvd0dmeC5saW5lU3R5bGUoNCwgZG9uZSA/IDB4MTBiOTgxIDogMHgzMzQxNTUsIGRvbmUgPyAwLjkgOiAwLjQ1KTtcbiAgICAgIHRoaXMuaHViR2xvd0dmeC5iZWdpblBhdGgoKTtcbiAgICAgIHRoaXMuaHViR2xvd0dmeC5hcmModGhpcy5odWJYLCB0aGlzLmh1YlksIGJhc2VSICsgMjQsIHN0YXJ0QSwgZW5kQSk7XG4gICAgICB0aGlzLmh1Ykdsb3dHZnguc3Ryb2tlUGF0aCgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1N0YXRpb25SaW5ncygpOiB2b2lkIHtcbiAgICBjb25zdCBzbmFwID0gdGhpcy5taXNzaW9uLnNuYXBzaG90O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy5ub2Rlcy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3Qgbm9kZSA9IHRoaXMubm9kZXNbaV07XG4gICAgICBjb25zdCBzdCA9IFNUQVRJT05TW2ldO1xuICAgICAgY29uc3QgZG9uZSA9IHNuYXAuY29tcGxldGVkU3RhdGlvbnMuaW5jbHVkZXMoc3QuaWQpO1xuICAgICAgY29uc3QgaXNBY3RpdmUgPSBzbmFwLmFjdGl2ZVN0YXRpb24gPT09IHN0LmlkICYmICFkb25lO1xuXG4gICAgICBub2RlLnJpbmcuY2xlYXIoKTtcbiAgICAgIGNvbnN0IHIgPSAxMzAgKiBub2RlLmJhc2VTY2FsZTtcblxuICAgICAgaWYgKGlzQWN0aXZlKSB7XG4gICAgICAgIGNvbnN0IHB1bHNlID0gKE1hdGguc2luKHRoaXMuZWxhcHNlZCAqIDQuMikgKyAxKSAqIDAuNTtcbiAgICAgICAgbm9kZS5yaW5nLmxpbmVTdHlsZSgzLjUsIDB4MjJkM2VlLCAwLjQ1ICsgcHVsc2UgKiAwLjUpO1xuICAgICAgICBub2RlLnJpbmcuc3Ryb2tlQ2lyY2xlKDAsIDAsIHIgKyA2ICsgcHVsc2UgKiA5KTtcbiAgICAgICAgbm9kZS5yaW5nLmZpbGxTdHlsZSgweDIyZDNlZSwgMC4wNyArIHB1bHNlICogMC4wNik7XG4gICAgICAgIG5vZGUucmluZy5maWxsQ2lyY2xlKDAsIDAsIHIgKyA0KTtcbiAgICAgIH0gZWxzZSBpZiAoZG9uZSkge1xuICAgICAgICBub2RlLnJpbmcubGluZVN0eWxlKDMsIDB4MTBiOTgxLCAwLjg1KTtcbiAgICAgICAgbm9kZS5yaW5nLnN0cm9rZUNpcmNsZSgwLCAwLCByICsgNSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q29uZHVpdHNBbmRQYWNrZXRzKGR0U2VjOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmNvbmR1aXRHZnguY2xlYXIoKTtcbiAgICB0aGlzLnBhY2tldEdmeC5jbGVhcigpO1xuICAgIGNvbnN0IGNvbXBsZXRlZCA9IHRoaXMubWlzc2lvbi5zbmFwc2hvdC5jb21wbGV0ZWRTdGF0aW9ucztcblxuICAgIC8vIFNlcXVlbnRpYWwgY29uZHVpdHM6IDEtPjItPjMtPjQtPjUtPkh1YlxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNTsgaSsrKSB7XG4gICAgICBjb25zdCBhID0gdGhpcy5nZXRQb2ludFBvcyhpKTtcbiAgICAgIGNvbnN0IGIgPSB0aGlzLmdldFBvaW50UG9zKGkgKyAxKTtcbiAgICAgIGNvbnN0IGlzVmVyaWZpZWQgPSBjb21wbGV0ZWQuaW5jbHVkZXMoKGkgKyAxKSBhcyBTdGF0aW9uSWQpO1xuICAgICAgY29uc3QgY29sID0gaXNWZXJpZmllZCA/IDB4MTBiOTgxIDogMHgxZTNhNWY7XG4gICAgICBjb25zdCBhbHBoYSA9IGlzVmVyaWZpZWQgPyAwLjg1IDogMC40NTtcblxuICAgICAgLy8gR2xvdyBvdXRlciBsaW5lXG4gICAgICB0aGlzLmNvbmR1aXRHZngubGluZVN0eWxlKGlzVmVyaWZpZWQgPyA3IDogNCwgY29sLCBhbHBoYSAqIDAuMzUpO1xuICAgICAgdGhpcy5jb25kdWl0R2Z4LmxpbmVCZXR3ZWVuKGEueCwgYS55LCBiLngsIGIueSk7XG4gICAgICAvLyBDb3JlIGxpbmVcbiAgICAgIHRoaXMuY29uZHVpdEdmeC5saW5lU3R5bGUoaXNWZXJpZmllZCA/IDIuNSA6IDEuNSwgaXNWZXJpZmllZCA/IDB4MzRkMzk5IDogMHgzOGJkZjgsIGFscGhhKTtcbiAgICAgIHRoaXMuY29uZHVpdEdmeC5saW5lQmV0d2VlbihhLngsIGEueSwgYi54LCBiLnkpO1xuICAgIH1cblxuICAgIC8vIFJhZGlhbCB0ZWxlbWV0cnkgbGlua3MgZnJvbSBlYWNoIHZlcmlmaWVkIHN0YXRpb24gdG8gQ2VudGVyIEh1YlxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSB7XG4gICAgICBpZiAoIWNvbXBsZXRlZC5pbmNsdWRlcygoaSArIDEpIGFzIFN0YXRpb25JZCkpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgYSA9IHRoaXMuZ2V0UG9pbnRQb3MoaSk7XG4gICAgICB0aGlzLmNvbmR1aXRHZngubGluZVN0eWxlKDEuNSwgU1RBVElPTlNbaV0uYWNjZW50SGV4LCAwLjMyKTtcbiAgICAgIHRoaXMuY29uZHVpdEdmeC5saW5lQmV0d2VlbihhLngsIGEueSwgdGhpcy5odWJYLCB0aGlzLmh1YlkpO1xuICAgIH1cblxuICAgIC8vIFVwZGF0ZSAmIHJlbmRlciB0cmF2ZWxpbmcgZGF0YSBwYWNrZXRzXG4gICAgZm9yIChsZXQgaSA9IHRoaXMucGFja2V0cy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcCA9IHRoaXMucGFja2V0c1tpXTtcbiAgICAgIHAudCArPSBwLnNwZWVkICogZHRTZWM7XG5cbiAgICAgIGlmIChwLnQgPiAxKSB7XG4gICAgICAgIGlmIChwLmJ1cnN0KSB7XG4gICAgICAgICAgdGhpcy5wYWNrZXRzLnNwbGljZShpLCAxKTtcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBwLnQgPSAwO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAocC50IDwgMCkgY29udGludWU7XG5cbiAgICAgIGNvbnN0IGlzTGlua0xpdCA9IHAuYnVyc3QgfHwgY29tcGxldGVkLmluY2x1ZGVzKChwLmZyb21JZHggKyAxKSBhcyBTdGF0aW9uSWQpO1xuICAgICAgaWYgKCFpc0xpbmtMaXQgJiYgcC5mcm9tSWR4ID4gMCkgY29udGludWU7XG5cbiAgICAgIGNvbnN0IGEgPSB0aGlzLmdldFBvaW50UG9zKHAuZnJvbUlkeCk7XG4gICAgICBjb25zdCBiID0gdGhpcy5nZXRQb2ludFBvcyhwLnRvSWR4KTtcbiAgICAgIGNvbnN0IHB4ID0gUGhhc2VyLk1hdGguTGluZWFyKGEueCwgYi54LCBwLnQpO1xuICAgICAgY29uc3QgcHkgPSBQaGFzZXIuTWF0aC5MaW5lYXIoYS55LCBiLnksIHAudCk7XG5cbiAgICAgIHRoaXMucGFja2V0R2Z4LmZpbGxTdHlsZShwLmNvbG9yLCBwLmJ1cnN0ID8gMC45NSA6IDAuNzUpO1xuICAgICAgdGhpcy5wYWNrZXRHZnguZmlsbENpcmNsZShweCwgcHksIHAuYnVyc3QgPyA1LjUgOiAzLjUpO1xuICAgICAgdGhpcy5wYWNrZXRHZnguZmlsbFN0eWxlKDB4ZmZmZmZmLCAwLjkpO1xuICAgICAgdGhpcy5wYWNrZXRHZnguZmlsbENpcmNsZShweCwgcHksIHAuYnVyc3QgPyAyLjUgOiAxLjYpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlQ2VyZW1vbnkoZHRTZWM6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuY2VyZW1vbnlUaW1lciArPSBkdFNlYztcbiAgICB0aGlzLmNlcmVtb255R2Z4LmNsZWFyKCk7XG5cbiAgICAvLyBSaWJib24gYWNyb3NzIGh1YiBkdXJpbmcgZmlyc3QgMC41NXMsIHRoZW4gc25pcHMgY2xlYW5seSBpbiBoYWxmIVxuICAgIGNvbnN0IHJpYmJvblNwYW4gPSAxOTAgKiB0aGlzLmh1YlNwcml0ZS5zY2FsZVg7XG4gICAgaWYgKHRoaXMuY2VyZW1vbnlUaW1lciA8IDAuNTUpIHtcbiAgICAgIHRoaXMuY2VyZW1vbnlHZngubGluZVN0eWxlKDEyLCAweGUxMWQ0OCwgMC45NSk7XG4gICAgICB0aGlzLmNlcmVtb255R2Z4LmxpbmVCZXR3ZWVuKHRoaXMuaHViWCAtIHJpYmJvblNwYW4sIHRoaXMuaHViWSwgdGhpcy5odWJYICsgcmliYm9uU3BhbiwgdGhpcy5odWJZKTtcbiAgICAgIHRoaXMuY2VyZW1vbnlHZngubGluZVN0eWxlKDIsIDB4ZmRlMDQ3LCAwLjkpO1xuICAgICAgdGhpcy5jZXJlbW9ueUdmeC5saW5lQmV0d2Vlbih0aGlzLmh1YlggLSByaWJib25TcGFuLCB0aGlzLmh1YlkgLSA0LCB0aGlzLmh1YlggKyByaWJib25TcGFuLCB0aGlzLmh1YlkgLSA0KTtcbiAgICB9IGVsc2Uge1xuICAgICAgaWYgKCF0aGlzLnJpYmJvblNuaXBwZWQpIHtcbiAgICAgICAgdGhpcy5yaWJib25TbmlwcGVkID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5zcGF3bkNvbmZldHRpKCk7XG4gICAgICB9XG4gICAgICBjb25zdCBzcGxpdFQgPSBNYXRoLm1pbigxLCAodGhpcy5jZXJlbW9ueVRpbWVyIC0gMC41NSkgLyAwLjgpO1xuICAgICAgaWYgKHNwbGl0VCA8IDEpIHtcbiAgICAgICAgY29uc3QgZ2FwID0gc3BsaXRUICogOTA7XG4gICAgICAgIGNvbnN0IGRyb3AgPSBzcGxpdFQgKiA0NTtcbiAgICAgICAgY29uc3QgYWxwaGEgPSAxIC0gc3BsaXRUO1xuICAgICAgICB0aGlzLmNlcmVtb255R2Z4LmxpbmVTdHlsZSgxMiwgMHhlMTFkNDgsIGFscGhhKTtcbiAgICAgICAgdGhpcy5jZXJlbW9ueUdmeC5saW5lQmV0d2VlbihcbiAgICAgICAgICB0aGlzLmh1YlggLSByaWJib25TcGFuLFxuICAgICAgICAgIHRoaXMuaHViWSxcbiAgICAgICAgICB0aGlzLmh1YlggLSBnYXAsXG4gICAgICAgICAgdGhpcy5odWJZICsgZHJvcFxuICAgICAgICApO1xuICAgICAgICB0aGlzLmNlcmVtb255R2Z4LmxpbmVCZXR3ZWVuKFxuICAgICAgICAgIHRoaXMuaHViWCArIGdhcCxcbiAgICAgICAgICB0aGlzLmh1YlkgKyBkcm9wLFxuICAgICAgICAgIHRoaXMuaHViWCArIHJpYmJvblNwYW4sXG4gICAgICAgICAgdGhpcy5odWJZXG4gICAgICAgICk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlICYgZHJhdyBjb25mZXR0aVxuICAgIGZvciAobGV0IGkgPSB0aGlzLmNvbmZldHRpLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBjID0gdGhpcy5jb25mZXR0aVtpXTtcbiAgICAgIGMubGlmZSAtPSBkdFNlYztcbiAgICAgIGlmIChjLmxpZmUgPD0gMCkge1xuICAgICAgICB0aGlzLmNvbmZldHRpLnNwbGljZShpLCAxKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBjLnZ5ICs9IDI2MCAqIGR0U2VjO1xuICAgICAgYy54ICs9IGMudnggKiBkdFNlYztcbiAgICAgIGMueSArPSBjLnZ5ICogZHRTZWM7XG4gICAgICBjLnJvdCArPSBjLnZyb3QgKiBkdFNlYztcbiAgICAgIGNvbnN0IGEgPSBNYXRoLm1pbigxLCBjLmxpZmUpO1xuICAgICAgdGhpcy5jZXJlbW9ueUdmeC5maWxsU3R5bGUoYy5jb2xvciwgYSk7XG4gICAgICB0aGlzLmNlcmVtb255R2Z4LmZpbGxSZWN0KGMueCAtIGMuc2l6ZSAvIDIsIGMueSAtIGMuc2l6ZSAvIDIsIGMuc2l6ZSwgYy5zaXplICogMC42NSk7XG4gICAgfVxuICB9XG59XG4iLCAiaW1wb3J0IHsgUmhldG9yaWNQYXNzYWdlLCBTdGF0aW9uTWV0YSB9IGZyb20gJy4uL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IFNUQVJUSU5HX0ZVTkRTID0gNDUwXzAwMDtcbmV4cG9ydCBjb25zdCBTVEFSVElOR19DQVJCT04gPSAxMjA7XG5leHBvcnQgY29uc3QgQ0FSQk9OX05FVVRSQUxfVEhSRVNIT0xEID0gMTAwO1xuXG5leHBvcnQgY29uc3QgU1RBVElPTlM6IFN0YXRpb25NZXRhW10gPSBbXG4gIHtcbiAgICBpZDogMSxcbiAgICBzaG9ydE5hbWU6ICdJbXBhY3QgQnJpZWYnLFxuICAgIHRpdGxlOiAnRW52aXJvbm1lbnRhbCBJbXBhY3QgQnJpZWYnLFxuICAgIGRpc2NpcGxpbmU6ICdFTEEgLyBSSEVUT1JJQyBBVURJVCcsXG4gICAgc3ByaXRlS2V5OiAnY29uc29sZV9lbnYnLFxuICAgIGFjY2VudEhleDogMHgxMGI5ODEsXG4gICAgYWNjZW50Q3NzOiAnIzEwYjk4MScsXG4gICAgbng6IDAuMTQsXG4gICAgbnk6IDAuNDgsXG4gIH0sXG4gIHtcbiAgICBpZDogMixcbiAgICBzaG9ydE5hbWU6ICdTb2xhciBHcmlkJyxcbiAgICB0aXRsZTogJ1NvbGFyIE1pY3JvZ3JpZCAmIEJhdHRlcnkgU2l6aW5nJyxcbiAgICBkaXNjaXBsaW5lOiAnUEhZU0lDUyAvIEFQUExJRUQgTUFUSCcsXG4gICAgc3ByaXRlS2V5OiAnY29uc29sZV9zb2xhcicsXG4gICAgYWNjZW50SGV4OiAweGY1OWUwYixcbiAgICBhY2NlbnRDc3M6ICcjZjU5ZTBiJyxcbiAgICBueDogMC4zMCxcbiAgICBueTogMC43MixcbiAgfSxcbiAge1xuICAgIGlkOiAzLFxuICAgIHNob3J0TmFtZTogJ1N1cnZleSBEYXRhJyxcbiAgICB0aXRsZTogJ0NvbW11bml0eSBTdXJ2ZXkgVmVyaWZpY2F0aW9uJyxcbiAgICBkaXNjaXBsaW5lOiAnU1RBVElTVElDUyAvIERBVEEgU0NJRU5DRScsXG4gICAgc3ByaXRlS2V5OiAnY29uc29sZV9zdXJ2ZXknLFxuICAgIGFjY2VudEhleDogMHgyMmQzZWUsXG4gICAgYWNjZW50Q3NzOiAnIzIyZDNlZScsXG4gICAgbng6IDAuNTAsXG4gICAgbnk6IDAuNzksXG4gIH0sXG4gIHtcbiAgICBpZDogNCxcbiAgICBzaG9ydE5hbWU6ICc1LVlyIEJ1ZGdldCcsXG4gICAgdGl0bGU6ICc1LVllYXIgQnJlYWstRXZlbiBCdWRnZXQnLFxuICAgIGRpc2NpcGxpbmU6ICdGSU5BTkNJQUwgTElURVJBQ1knLFxuICAgIHNwcml0ZUtleTogJ2NvbnNvbGVfYnVkZ2V0JyxcbiAgICBhY2NlbnRIZXg6IDB4MzRkMzk5LFxuICAgIGFjY2VudENzczogJyMzNGQzOTknLFxuICAgIG54OiAwLjcwLFxuICAgIG55OiAwLjcyLFxuICB9LFxuICB7XG4gICAgaWQ6IDUsXG4gICAgc2hvcnROYW1lOiAnTGF1bmNoIE1lbW8nLFxuICAgIHRpdGxlOiAnRXhlY3V0aXZlIExhdW5jaCBNZW1vJyxcbiAgICBkaXNjaXBsaW5lOiAnQ1JPU1MtQ1VSUklDVUxBUiBTWU5USEVTSVMnLFxuICAgIHNwcml0ZUtleTogJ2NvbnNvbGVfbWVtbycsXG4gICAgYWNjZW50SGV4OiAweGZiYmYyNCxcbiAgICBhY2NlbnRDc3M6ICcjZmJiZjI0JyxcbiAgICBueDogMC44NixcbiAgICBueTogMC40OCxcbiAgfSxcbl07XG5cbi8vIFN0YXRpb24gMTogRW52aXJvbm1lbnRhbCBJbXBhY3QgQnJpZWYgcGFzc2FnZXNcbmV4cG9ydCBjb25zdCBTVEFUSU9OXzFfUEFTU0FHRVM6IFJoZXRvcmljUGFzc2FnZVtdID0gW1xuICB7XG4gICAgaWQ6ICdzdG9ybXdhdGVyJyxcbiAgICBoZWFkaW5nOiAnQ2xhaW0gMTogU2l0ZSBTdG9ybXdhdGVyICYgUGFya2luZycsXG4gICAgZXhjZXJwdDpcbiAgICAgICdcIkVpdGhlciB3ZSBwYXZlIHRoZSBlbnRpcmUgMi1hY3JlIGVhc3QgbG90IGZvciBtYXhpbXVtIHBhcmtpbmcsIG9yIHRoZSBjb21tdW5pdHkgaHViIHdpbGwgaGF2ZSB6ZXJvIHZpc2l0b3JzIGFuZCBmYWlsIGltbWVkaWF0ZWx5LlwiJyxcbiAgICBmbGF3T3B0aW9uczogW1xuICAgICAgJ0ZhbHNlIERpY2hvdG9teSAocHJlc2VudHMgb25seSB0d28gZXh0cmVtZSBjaG9pY2VzKScsXG4gICAgICAnQ2hlcnJ5LVBpY2tlZCBEYXRhICh1c2VzIGFuIG91dGxpZXIgbW9udGgpJyxcbiAgICAgICdVbnZlcmlmaWVkIFByb2plY3Rpb24gKHJlbGllcyBvbiBoZWFyc2F5KScsXG4gICAgXSxcbiAgICBjb3JyZWN0Rmxhd0luZGV4OiAwLFxuICAgIHJldmlzaW9uT3B0aW9uczogW1xuICAgICAgJ0luc3RhbGwgcGVybWVhYmxlIHBhdmluZyBvbiAwLjYgYWNyZXMgd2hpbGUgcHJlc2VydmluZyAxLjQgYWNyZXMgYXMgYSBiaW9zd2FsZSB3ZXRsYW5kIGJ1ZmZlciwgc3VwcG9ydGluZyB0cmFuc2l0IGFuZCA0MCBzaGFyZWQgc3RhbGxzLicsXG4gICAgICAnUGF2ZSAxLjggYWNyZXMgd2l0aCBzdGFuZGFyZCBhc3BoYWx0IHNvIHBhcmtpbmcgaXMgYWx3YXlzIGVtcHR5IGFuZCBleHBhbmQgZHJhaW5hZ2UgcGlwZXMgbGF0ZXIgaWYgZmxvb2Rpbmcgb2NjdXJzLicsXG4gICAgICAnRWxpbWluYXRlIGFsbCB2ZWhpY2xlIGFjY2VzcyBhbmQgYXNzdW1lIGV2ZXJ5IHZpc2l0b3Igd2lsbCB3YWxrIHJlZ2FyZGxlc3Mgb2YgbW9iaWxpdHkgbmVlZHMuJyxcbiAgICBdLFxuICAgIGNvcnJlY3RSZXZpc2lvbkluZGV4OiAwLFxuICAgIGV4cGxhbmF0aW9uOlxuICAgICAgJ0ZyYW1pbmcgZGV2ZWxvcG1lbnQgYXMgXCJwYXZlIGV2ZXJ5dGhpbmcgb3IgZmFpbFwiIGlzIGEgZmFsc2UgZGljaG90b215LiBQZXJtZWFibGUgcGF2aW5nIHBsdXMgYSBiaW9zd2FsZSBidWZmZXIgc2F0aXNmaWVzIGJvdGggYWNjZXNzIGFuZCB3YXRlcnNoZWQgcHJvdGVjdGlvbi4nLFxuICB9LFxuICB7XG4gICAgaWQ6ICdzb2xhcl9pcnJhZGlhbmNlJyxcbiAgICBoZWFkaW5nOiAnQ2xhaW0gMjogU29sYXIgSXJyYWRpYW5jZSBCYXNlbGluZScsXG4gICAgZXhjZXJwdDpcbiAgICAgICdcIkxhc3QgSnVseVxcJ3MgcmVjb3JkIGhlYXR3YXZlIGRlbGl2ZXJlZCA3LjggcGVhayBzdW4gaG91cnMgcGVyIGRheSwgcHJvdmluZyBvdXIgcm9vZiB3aWxsIGdlbmVyYXRlIDcuOCBwZWFrIGhvdXJzIGV2ZXJ5IGRheSBvZiB0aGUgeWVhci5cIicsXG4gICAgZmxhd09wdGlvbnM6IFtcbiAgICAgICdBcHBlYWwgdG8gRW1vdGlvbiAodXNlcyBzZW50aW1lbnRhbCBsYW5ndWFnZSknLFxuICAgICAgJ0NoZXJyeS1QaWNrZWQgRGF0YSAoZ2VuZXJhbGl6ZXMgZnJvbSBhIHNpbmdsZSBwZWFrIG91dGxpZXIpJyxcbiAgICAgICdGYWxzZSBEaWNob3RvbXkgKGlnbm9yZXMgbWlkZGxlIG9wdGlvbnMpJyxcbiAgICBdLFxuICAgIGNvcnJlY3RGbGF3SW5kZXg6IDEsXG4gICAgcmV2aXNpb25PcHRpb25zOiBbXG4gICAgICAnQXNzdW1lIDcuMCBwZWFrIHN1biBob3VycyB5ZWFyLXJvdW5kIGJlY2F1c2Ugc3VtbWVyIGFmdGVybm9vbnMgYXJlIHN1bm55LicsXG4gICAgICAnVXNlIHRoZSAxMC15ZWFyIE5PQUEgcmVnaW9uYWwgYW5udWFsIGF2ZXJhZ2Ugb2YgNS4wIHBlYWsgc3VuIGhvdXJzL2RheSB0byBtb2RlbCByZWxpYWJsZSB5ZWFyLXJvdW5kIHNvbGFyIGdlbmVyYXRpb24uJyxcbiAgICAgICdTa2lwIGlycmFkaWFuY2UgbW9kZWxpbmcgYW5kIHNpemUgcGFuZWxzIGJ5IHJvb2Ygc3F1YXJlIGZvb3RhZ2UgYWxvbmUuJyxcbiAgICBdLFxuICAgIGNvcnJlY3RSZXZpc2lvbkluZGV4OiAxLFxuICAgIGV4cGxhbmF0aW9uOlxuICAgICAgJ0V4dHJhcG9sYXRpbmcgYW4gZW50aXJlIHllYXIgZnJvbSBvbmUgcmVjb3JkIEp1bHkgd2VlayBpcyBjaGVycnktcGlja2VkIGRhdGEuIEVuZ2luZWVyaW5nIHJlcXVpcmVzIHRoZSAxMC15ZWFyIGFubnVhbCBhdmVyYWdlICg1LjAgcGVhayBzdW4gaHJzL2RheSkuJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnYWlyX3F1YWxpdHknLFxuICAgIGhlYWRpbmc6ICdDbGFpbSAzOiBFbWlzc2lvbnMgJiBBaXIgUXVhbGl0eScsXG4gICAgZXhjZXJwdDpcbiAgICAgICdcIkFueW9uZSB3aG8gdHJ1bHkgY2FyZXMgYWJvdXQgb3VyIGNoaWxkcmVuXFwncyBmdXR1cmUga25vd3MgdGhpcyBidWlsZGluZyB3aWxsIGVmZm9ydGxlc3NseSBlcmFzZSBhbGwgbmVpZ2hib3Job29kIHBvbGx1dGlvbiBvdmVybmlnaHQuXCInLFxuICAgIGZsYXdPcHRpb25zOiBbXG4gICAgICAnQ2hlcnJ5LVBpY2tlZCBEYXRhIChzZWxlY3RzIGZhdm9yYWJsZSBkYXRlcyknLFxuICAgICAgJ1VudmVyaWZpZWQgUHJvamVjdGlvbiAocXVvdGVzIGFuIHVubmFtZWQgc291cmNlKScsXG4gICAgICAnQXBwZWFsIHRvIEVtb3Rpb24gKHN1YnN0aXR1dGVzIHNlbnRpbWVudCBmb3IgbWVhc3VyYWJsZSBldmlkZW5jZSknLFxuICAgIF0sXG4gICAgY29ycmVjdEZsYXdJbmRleDogMixcbiAgICByZXZpc2lvbk9wdGlvbnM6IFtcbiAgICAgICdSZW1pbmQgcmVhZGVycyB0aGF0IGNsZWFuIGFpciBpcyBpbnNwaXJpbmcgc28gdGVjaG5pY2FsIG1ldHJpY3MgYXJlIHVubmVjZXNzYXJ5LicsXG4gICAgICAnUmVwbGFjaW5nIG5hdHVyYWwtZ2FzIEhWQUMgd2l0aCBhbGwtZWxlY3RyaWMgaGVhdCBwdW1wcyBhbmQgcm9vZnRvcCBzb2xhciBpcyBwcm9qZWN0ZWQgdG8gY3V0IHNpdGUgZW1pc3Npb25zIGJ5IDE0MCB0Q08yZSBhbm51YWxseS4nLFxuICAgICAgJ1Byb21pc2UgemVybyByZWdpb25hbCB0cmFmZmljIGVtaXNzaW9ucyB3aXRoaW4gMzAgZGF5cyBvZiBvcGVuaW5nLicsXG4gICAgXSxcbiAgICBjb3JyZWN0UmV2aXNpb25JbmRleDogMSxcbiAgICBleHBsYW5hdGlvbjpcbiAgICAgICdHdWlsdC1mcmFtaW5nIChcImFueW9uZSB3aG8gdHJ1bHkgY2FyZXNcIikgd2l0aG91dCBtZXRyaWNzIGlzIGFuIGFwcGVhbCB0byBlbW90aW9uLiBTcGVjaWZ5aW5nIGhlYXQgcHVtcHMgKyBzb2xhciB5aWVsZGluZyAxNDAgdENPMmUveXIgcHJvdmlkZXMgdmVyaWZpYWJsZSBpbXBhY3QuJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnemVyb193YXN0ZScsXG4gICAgaGVhZGluZzogJ0NsYWltIDQ6IFplcm8tV2FzdGUgT3BlcmF0aW9ucycsXG4gICAgZXhjZXJwdDpcbiAgICAgICdcIkEgbmVpZ2hib3JpbmcgdG93blxcJ3MgbWF5b3IgY2FzdWFsbHkgbWVudGlvbmVkIHRoZWlyIGNlbnRlciByZWN5Y2xlcyBhbG1vc3QgZXZlcnl0aGluZywgc28gd2UgY2FuIGd1YXJhbnRlZSAxMDAlIGxhbmRmaWxsIGRpdmVyc2lvbiBvbiBEYXkgMS5cIicsXG4gICAgZmxhd09wdGlvbnM6IFtcbiAgICAgICdVbnZlcmlmaWVkIFByb2plY3Rpb24gKGFuZWNkb3RlIHRyZWF0ZWQgYXMgZ3VhcmFudGVlZCBtZXRyaWMpJyxcbiAgICAgICdGYWxzZSBEaWNob3RvbXkgKGZvcmNlcyBhbiBlaXRoZXIvb3IgY2hvaWNlKScsXG4gICAgICAnQXBwZWFsIHRvIEVtb3Rpb24gKHRyaWdnZXJzIGZlYXIgb3IgZ3VpbHQpJyxcbiAgICBdLFxuICAgIGNvcnJlY3RGbGF3SW5kZXg6IDAsXG4gICAgcmV2aXNpb25PcHRpb25zOiBbXG4gICAgICAnS2VlcCB0aGUgMTAwJSBEYXktMSBndWFyYW50ZWUgYmVjYXVzZSBhbWJpdGlvdXMgc2xvZ2FucyBtb3RpdmF0ZSBzdGFmZi4nLFxuICAgICAgJ0F2b2lkIHNldHRpbmcgYW55IHJlY3ljbGluZyB0YXJnZXQgc28gdGhlIGh1YiBjYW5ub3QgbWlzcyBleHBlY3RhdGlvbnMuJyxcbiAgICAgICdDb250cmFjdCBhIGNlcnRpZmllZCBtdW5pY2lwYWwgY29tcG9zdGluZyBhbmQgcmVjeWNsaW5nIGhhdWxlciB3aXRoIHF1YXJ0ZXJseSB3YXN0ZSBhdWRpdHMgdGFyZ2V0aW5nIDg1JSB2ZXJpZmllZCBkaXZlcnNpb24gaW4gWWVhciAxLicsXG4gICAgXSxcbiAgICBjb3JyZWN0UmV2aXNpb25JbmRleDogMixcbiAgICBleHBsYW5hdGlvbjpcbiAgICAgICdDYXN1YWwgc2Vjb25kaGFuZCBhbmVjZG90ZXMgY2Fubm90IGd1YXJhbnRlZSAxMDAlIGRpdmVyc2lvbi4gQ2VydGlmaWVkIGhhdWxlcnMgYW5kIHF1YXJ0ZXJseSBhdWRpdHMgZXN0YWJsaXNoIGFuIGFjaGlldmFibGUsIHZlcmlmaWFibGUgODUlIFllYXItMSB0YXJnZXQuJyxcbiAgfSxcbl07XG5cbi8vIFN0YXRpb24gMjogRW5naW5lZXJpbmcgQ29uc3RhbnRzXG5leHBvcnQgY29uc3QgU09MQVJfU1BFQyA9IHtcbiAgZGFpbHlMb2FkS3doOiAyNDAsXG4gIHN5c3RlbUVmZmljaWVuY3k6IDAuOCxcbiAgYmF0dGVyeURvRDogMC44LFxuICByZXF1aXJlZEF1dG9ub215RGF5czogMi4wLFxuICBjb3N0UGVyU29sYXJLdzogMjIwMCxcbiAgY29zdFBlckJhdHRlcnlLd2g6IDM1MCxcbiAgb3B0aW1hbENvc3RDZWlsaW5nOiAzNjBfMDAwLFxuICBtaW5Tb2xhckt3OiAzMCxcbiAgbWF4U29sYXJLdzogMTAwLFxuICBzdGVwU29sYXJLdzogNSxcbiAgbWluQmF0dGVyeUt3aDogMzAwLFxuICBtYXhCYXR0ZXJ5S3doOiA5MDAsXG4gIHN0ZXBCYXR0ZXJ5S3doOiA1MCxcbn07XG5cbi8vIFN0YXRpb24gMzogQ29tbXVuaXR5IFN1cnZleSBEYXRhXG5leHBvcnQgY29uc3QgU1VSVkVZX1NQRUMgPSB7XG4gIHRvdGFsU2FtcGxlOiA0MDAsXG4gIG1hcmdpbk9mRXJyb3JQY3Q6IDQuOSxcbiAgZGlzdHJpY3RzOiBbXG4gICAge1xuICAgICAgbmFtZTogJ0Rpc3RyaWN0IEEgKE5vcnRoc2lkZSknLFxuICAgICAgcG9wU2hhcmVQY3Q6IDYwLFxuICAgICAgc3VydmV5ZWQ6IDE1MCxcbiAgICAgIHllc0NvdW50OiAxMjAsXG4gICAgICB5ZXNQY3Q6IDgwLFxuICAgIH0sXG4gICAge1xuICAgICAgbmFtZTogJ0Rpc3RyaWN0IEIgKFJpdmVydmlldyknLFxuICAgICAgcG9wU2hhcmVQY3Q6IDQwLFxuICAgICAgc3VydmV5ZWQ6IDI1MCxcbiAgICAgIHllc0NvdW50OiAxNTAsXG4gICAgICB5ZXNQY3Q6IDYwLFxuICAgIH0sXG4gIF0sXG4gIGJpYXNPcHRpb25zOiBbXG4gICAgJ0Rpc3RyaWN0IEIgd2FzIG92ZXJzYW1wbGVkICg2Mi41JSBvZiByZXNwb25kZW50cyB2cy4gNDAlIG9mIHRvd24gcG9wdWxhdGlvbiksIHB1bGxpbmcgdGhlIHJhdyBhdmVyYWdlIGRvd24uJyxcbiAgICAnVGhlIHNhbXBsZSBzaXplIG9mIG4gPSA0MDAgaXMgdG9vIHNtYWxsIHRvIGNvbXB1dGUgcGVyY2VudGFnZXMgZm9yIHR3byBkaXN0cmljdHMuJyxcbiAgICAnRGlzdHJpY3QgQVxcJ3MgODAlIHN1cHBvcnQgc2hvdWxkIGJlIGFwcGxpZWQgZGlyZWN0bHkgdG8gdGhlIHdob2xlIHRvd24gd2l0aG91dCB3ZWlnaHRpbmcuJyxcbiAgXSxcbiAgY29ycmVjdEJpYXNJbmRleDogMCxcbiAgd2VpZ2h0ZWRPcHRpb25zOiBbNjcuNSwgNzAuMCwgNzIuMCwgNzUuMF0sXG4gIGNvcnJlY3RXZWlnaHRlZDogNzIuMCxcbiAgY29uc2VydmF0aXZlT3B0aW9uczogWzYyLCA2NywgNzIsIDc3XSxcbiAgY29ycmVjdENvbnNlcnZhdGl2ZTogNjcsXG4gIHZlcmlmaWVkQW5udWFsUmV2ZW51ZTogOTZfMDAwLFxufTtcblxuLy8gU3RhdGlvbiA0OiA1LVllYXIgQnVkZ2V0IFBhcmFtZXRlcnNcbmV4cG9ydCBjb25zdCBCVURHRVRfU1BFQyA9IHtcbiAgc3RhdGVDbGVhbkdyYW50OiAxMjBfMDAwLFxuICBib25kSW50ZXJlc3RNdWx0aXBsaWVyOiAxLjE4LCAvLyA1LXllYXIgYW1vcnRpemVkIHRvdGFsIHJlcGF5bWVudCBmYWN0b3IgKH42LjUlIEFQUilcbiAgZmVlVGllcnM6IFtcbiAgICB7XG4gICAgICBpZDogJ2xvdycgYXMgY29uc3QsXG4gICAgICBsYWJlbDogJ0FjY2Vzc2libGUgKCQxNS9tbyknLFxuICAgICAgYW5udWFsQm9udXM6IDAsXG4gICAgICBjYXJib25EZWx0YTogMTUsXG4gICAgICBub3RlOiAnTWF4aW11bSBjb21tdW5pdHkgYWNjZXNzICgrMTUgdENPMmUpJyxcbiAgICB9LFxuICAgIHtcbiAgICAgIGlkOiAnYmFsYW5jZWQnIGFzIGNvbnN0LFxuICAgICAgbGFiZWw6ICdCYWxhbmNlZCAoJDI1L21vKScsXG4gICAgICBhbm51YWxCb251czogMjRfMDAwLFxuICAgICAgY2FyYm9uRGVsdGE6IDUsXG4gICAgICBub3RlOiAnKyQyNGsveXIgcmV2ZW51ZSAoKzUgdENPMmUpJyxcbiAgICB9LFxuICAgIHtcbiAgICAgIGlkOiAncHJlbWl1bScgYXMgY29uc3QsXG4gICAgICBsYWJlbDogJ1ByZW1pdW0gKCQ0MC9tbyknLFxuICAgICAgYW5udWFsQm9udXM6IDQyXzAwMCxcbiAgICAgIGNhcmJvbkRlbHRhOiAtMTAsXG4gICAgICBub3RlOiAnKyQ0MmsveXIgcmV2ZW51ZSAoLTEwIHRDTzJlIGFjY2VzcyBsb3NzKScsXG4gICAgfSxcbiAgXSxcbiAgb21Qcm9ncmFtczogW1xuICAgIHtcbiAgICAgIGlkOiAnc3RhbmRhcmQnIGFzIGNvbnN0LFxuICAgICAgbGFiZWw6ICdTdGFuZGFyZCBPJk0nLFxuICAgICAgc2V0dXBDb3N0OiAwLFxuICAgICAgYW5udWFsT206IDUyXzAwMCxcbiAgICAgIHllYXI0UGVuYWx0eTogMCxcbiAgICAgIGNhcmJvbkRlbHRhOiAwLFxuICAgICAgbm90ZTogJyQ1MmsveXIgb3BlcmF0aW5nIGNvc3QnLFxuICAgIH0sXG4gICAge1xuICAgICAgaWQ6ICdzbWFydCcgYXMgY29uc3QsXG4gICAgICBsYWJlbDogJ1NtYXJ0IEF1dG9tYXRpb24nLFxuICAgICAgc2V0dXBDb3N0OiAyMF8wMDAsXG4gICAgICBhbm51YWxPbTogNDBfMDAwLFxuICAgICAgeWVhcjRQZW5hbHR5OiAwLFxuICAgICAgY2FyYm9uRGVsdGE6IDEwLFxuICAgICAgbm90ZTogJyQyMGsgc2V0dXAsIHNhdmVzICQxMmsveXIgKCsxMCB0Q08yZSknLFxuICAgIH0sXG4gICAge1xuICAgICAgaWQ6ICdkZWZlcnJlZCcgYXMgY29uc3QsXG4gICAgICBsYWJlbDogJ0RlZmVycmVkIE1haW50LicsXG4gICAgICBzZXR1cENvc3Q6IDAsXG4gICAgICBhbm51YWxPbTogNDZfMDAwLFxuICAgICAgeWVhcjRQZW5hbHR5OiAyNF8wMDAsXG4gICAgICBjYXJib25EZWx0YTogLTEyLFxuICAgICAgbm90ZTogJ1Jpc2tzICQyNGsgWXItNCByZXBhaXIgKC0xMiB0Q08yZSknLFxuICAgIH0sXG4gIF0sXG59O1xuXG4vLyBTdGF0aW9uIDU6IEV4ZWN1dGl2ZSBDbG9zaW5nIFJlY29tbWVuZGF0aW9uc1xuZXhwb3J0IGNvbnN0IE1FTU9fUkVDT01NRU5EQVRJT05TID0gW1xuICB7XG4gICAgaWQ6ICdiYWxhbmNlZF9sYXVuY2gnLFxuICAgIHRleHQ6ICdBcHByb3ZlIGltbWVkaWF0ZSBQaGFzZS0xIGxhdW5jaDogdGhlIGF1ZGl0ZWQgMTQwIHRDTzJlL3lyIGNhcmJvbiBwbGFuLCAyLWRheSByZXNpbGllbnQgc29sYXIgbWljcm9ncmlkLCBjb25zZXJ2YXRpdmUgNjclIHV0aWxpemF0aW9uIGZvcmVjYXN0LCBhbmQgZnVsbHkgZnVuZGVkIDUteWVhciBkZWJ0LWZyZWUgYnVkZ2V0IG1lZXQgZXZlcnkgY2l2aWMgYmVuY2htYXJrLicsXG4gICAgaXNCZXN0OiB0cnVlLFxuICAgIGZlZWRiYWNrOiAnQ2xlYXIsIGV2aWRlbmNlLWJhY2tlZCBleGVjdXRpdmUgc3ludGhlc2lzIGNvbm5lY3RpbmcgYWxsIGZvdXIgdmVyaWZpZWQgc3RhdGlvbnMuJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnZGVsYXlfc29sYXInLFxuICAgIHRleHQ6ICdQb3N0cG9uZSB0aGUgc29sYXIgbWljcm9ncmlkIGluZGVmaW5pdGVseSBhbmQgcmVseSBvbiBmb3NzaWwtZnVlbCBncmlkIHBvd2VyIHRvIG1heGltaXplIHNob3J0LXRlcm0gY2FzaCByZXNlcnZlcy4nLFxuICAgIGlzQmVzdDogZmFsc2UsXG4gICAgZmVlZGJhY2s6ICdDYW5jZWxpbmcgdGhlIG1pY3JvZ3JpZCBicmVha3MgdGhlIGNhcmJvbi1uZXV0cmFsIG1hbmRhdGUgYW5kIGludmFsaWRhdGVzIFN0YXRpb24gMlxcJ3MgdmVyaWZpZWQgZW5naW5lZXJpbmcuJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnZG91YmxlX2ZlZXMnLFxuICAgIHRleHQ6ICdEb3VibGUgY29tbXVuaXR5IHVzZXIgZmVlcyBhYm92ZSBzdXJ2ZXkgYmVuY2htYXJrcyBzbyB0aGUgaHViIGdlbmVyYXRlcyBwcm9maXQgaW4gWWVhciAxIHJlZ2FyZGxlc3Mgb2YgbmVpZ2hib3Job29kIGFjY2Vzcy4nLFxuICAgIGlzQmVzdDogZmFsc2UsXG4gICAgZmVlZGJhY2s6ICdQcmljaW5nIG91dCByZXNpZGVudHMgY29udHJhZGljdHMgdGhlIHZlcmlmaWVkIHN1cnZleSB1dGlsaXphdGlvbiBtb2RlbCBhbmQgdW5kZXJtaW5lcyB0aGUgY29tbXVuaXR5IGh1YiBtaXNzaW9uLicsXG4gIH0sXG5dO1xuIiwgImltcG9ydCBFdmVudEVtaXR0ZXIgZnJvbSAnLi9pbmRleC5qcydcblxuZXhwb3J0IHsgRXZlbnRFbWl0dGVyIH1cbmV4cG9ydCBkZWZhdWx0IEV2ZW50RW1pdHRlclxuIiwgImltcG9ydCBFdmVudEVtaXR0ZXIgZnJvbSAnZXZlbnRlbWl0dGVyMyc7XG5pbXBvcnQge1xuICBDQVJCT05fTkVVVFJBTF9USFJFU0hPTEQsXG4gIFNUQVJUSU5HX0NBUkJPTixcbiAgU1RBUlRJTkdfRlVORFMsXG59IGZyb20gJy4uL2RhdGEvc3RhdGlvbnMnO1xuaW1wb3J0IHtcbiAgTWlzc2lvblNuYXBzaG90LFxuICBTY3JlZW5TdGF0ZSxcbiAgU3RhdGlvbjFPdXRwdXQsXG4gIFN0YXRpb24yT3V0cHV0LFxuICBTdGF0aW9uM091dHB1dCxcbiAgU3RhdGlvbjRPdXRwdXQsXG4gIFN0YXRpb241T3V0cHV0LFxuICBTdGF0aW9uSWQsXG59IGZyb20gJy4uL3R5cGVzJztcblxuZXhwb3J0IGludGVyZmFjZSBNZXRyaWNEZWx0YUV2ZW50IHtcbiAgZnVuZHNEZWx0YTogbnVtYmVyO1xuICBjYXJib25EZWx0YTogbnVtYmVyO1xuICByZWFzb246IHN0cmluZztcbn1cblxuZXhwb3J0IGNsYXNzIE1pc3Npb25TdGF0ZSBleHRlbmRzIEV2ZW50RW1pdHRlciB7XG4gIHByaXZhdGUgc25hcDogTWlzc2lvblNuYXBzaG90O1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHN1cGVyKCk7XG4gICAgdGhpcy5zbmFwID0gdGhpcy5jcmVhdGVJbml0aWFsU25hcHNob3QoKTtcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlSW5pdGlhbFNuYXBzaG90KCk6IE1pc3Npb25TbmFwc2hvdCB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogJ3RpdGxlJyxcbiAgICAgIGZ1bmRzOiBTVEFSVElOR19GVU5EUyxcbiAgICAgIGNhcmJvbkNyZWRpdHM6IFNUQVJUSU5HX0NBUkJPTixcbiAgICAgIG1pc3Rha2VzOiAwLFxuICAgICAgc2NvcmU6IDAsXG4gICAgICBhY3RpdmVTdGF0aW9uOiAxLFxuICAgICAgY29tcGxldGVkU3RhdGlvbnM6IFtdLFxuICAgICAgZm9jdXNlZFN0YXRpb246IG51bGwsXG4gICAgICBjZXJlbW9ueVRyaWdnZXJlZDogZmFsc2UsXG4gICAgfTtcbiAgfVxuXG4gIGdldCBzbmFwc2hvdCgpOiBSZWFkb25seTxNaXNzaW9uU25hcHNob3Q+IHtcbiAgICByZXR1cm4gdGhpcy5zbmFwO1xuICB9XG5cbiAgc2V0U2NyZWVuKHNjcmVlbjogU2NyZWVuU3RhdGUpOiB2b2lkIHtcbiAgICB0aGlzLnNuYXAuc2NyZWVuID0gc2NyZWVuO1xuICAgIHRoaXMuZW1pdCgnc3RhdGVDaGFuZ2VkJywgdGhpcy5zbmFwKTtcbiAgfVxuXG4gIHN0YXJ0TWlzc2lvbigpOiB2b2lkIHtcbiAgICB0aGlzLnNuYXAgPSB0aGlzLmNyZWF0ZUluaXRpYWxTbmFwc2hvdCgpO1xuICAgIHRoaXMuc25hcC5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgdGhpcy5lbWl0KCdyZXNldCcsIHRoaXMuc25hcCk7XG4gICAgdGhpcy5lbWl0KCdzdGF0ZUNoYW5nZWQnLCB0aGlzLnNuYXApO1xuICB9XG5cbiAgaXNTdGF0aW9uVW5sb2NrZWQoaWQ6IFN0YXRpb25JZCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBpZCA8PSB0aGlzLnNuYXAuYWN0aXZlU3RhdGlvbiB8fCB0aGlzLnNuYXAuY29tcGxldGVkU3RhdGlvbnMuaW5jbHVkZXMoaWQpO1xuICB9XG5cbiAgaXNTdGF0aW9uQ29tcGxldGVkKGlkOiBTdGF0aW9uSWQpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5zbmFwLmNvbXBsZXRlZFN0YXRpb25zLmluY2x1ZGVzKGlkKTtcbiAgfVxuXG4gIGZvY3VzU3RhdGlvbihpZDogU3RhdGlvbklkIHwgbnVsbCk6IHZvaWQge1xuICAgIGlmIChpZCAhPT0gbnVsbCAmJiAhdGhpcy5pc1N0YXRpb25VbmxvY2tlZChpZCkpIHJldHVybjtcbiAgICB0aGlzLnNuYXAuZm9jdXNlZFN0YXRpb24gPSBpZDtcbiAgICB0aGlzLmVtaXQoJ3N0YXRpb25Gb2N1c2VkJywgaWQpO1xuICAgIHRoaXMuZW1pdCgnc3RhdGVDaGFuZ2VkJywgdGhpcy5zbmFwKTtcbiAgfVxuXG4gIGFwcGx5UGVuYWx0eShmdW5kc0xvc3M6IG51bWJlciwgY2FyYm9uTG9zczogbnVtYmVyLCByZWFzb246IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuc25hcC5taXN0YWtlcyArPSAxO1xuICAgIHRoaXMuc25hcC5mdW5kcyA9IE1hdGgubWF4KDAsIHRoaXMuc25hcC5mdW5kcyAtIGZ1bmRzTG9zcyk7XG4gICAgdGhpcy5zbmFwLmNhcmJvbkNyZWRpdHMgPSBNYXRoLm1heCgwLCB0aGlzLnNuYXAuY2FyYm9uQ3JlZGl0cyAtIGNhcmJvbkxvc3MpO1xuICAgIHRoaXMuc25hcC5zY29yZSA9IE1hdGgubWF4KDAsIHRoaXMuc25hcC5zY29yZSAtIDUwKTtcbiAgICBjb25zdCBldjogTWV0cmljRGVsdGFFdmVudCA9IHtcbiAgICAgIGZ1bmRzRGVsdGE6IC1mdW5kc0xvc3MsXG4gICAgICBjYXJib25EZWx0YTogLWNhcmJvbkxvc3MsXG4gICAgICByZWFzb24sXG4gICAgfTtcbiAgICB0aGlzLmVtaXQoJ21ldHJpY0RlbHRhJywgZXYpO1xuICAgIHRoaXMuZW1pdCgnc3RhdGVDaGFuZ2VkJywgdGhpcy5zbmFwKTtcbiAgfVxuXG4gIGFwcGx5Qm9udXMoZnVuZHNHYWluOiBudW1iZXIsIGNhcmJvbkdhaW46IG51bWJlciwgc2NvcmVHYWluOiBudW1iZXIsIHJlYXNvbjogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5zbmFwLmZ1bmRzICs9IGZ1bmRzR2FpbjtcbiAgICB0aGlzLnNuYXAuY2FyYm9uQ3JlZGl0cyArPSBjYXJib25HYWluO1xuICAgIHRoaXMuc25hcC5zY29yZSArPSBzY29yZUdhaW47XG4gICAgY29uc3QgZXY6IE1ldHJpY0RlbHRhRXZlbnQgPSB7XG4gICAgICBmdW5kc0RlbHRhOiBmdW5kc0dhaW4sXG4gICAgICBjYXJib25EZWx0YTogY2FyYm9uR2FpbixcbiAgICAgIHJlYXNvbixcbiAgICB9O1xuICAgIHRoaXMuZW1pdCgnbWV0cmljRGVsdGEnLCBldik7XG4gICAgdGhpcy5lbWl0KCdzdGF0ZUNoYW5nZWQnLCB0aGlzLnNuYXApO1xuICB9XG5cbiAgY29tcGxldGVTdGF0aW9uMShvdXRwdXQ6IFN0YXRpb24xT3V0cHV0KTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnNuYXAuY29tcGxldGVkU3RhdGlvbnMuaW5jbHVkZXMoMSkpIHtcbiAgICAgIHRoaXMuc25hcC5jb21wbGV0ZWRTdGF0aW9ucy5wdXNoKDEpO1xuICAgIH1cbiAgICB0aGlzLnNuYXAuc3RhdGlvbjEgPSBvdXRwdXQ7XG4gICAgdGhpcy5zbmFwLmFjdGl2ZVN0YXRpb24gPSBNYXRoLm1heCh0aGlzLnNuYXAuYWN0aXZlU3RhdGlvbiwgMikgYXMgU3RhdGlvbklkO1xuICAgIHRoaXMuYXBwbHlCb251cygwLCAyMCwgMjUwLCAnRW52aXJvbm1lbnRhbCBCcmllZiBDZXJ0aWZpZWQgKCsyMCB0Q08yZSknKTtcbiAgICB0aGlzLmVtaXQoJ3N0YXRpb25WZXJpZmllZCcsIDEpO1xuICAgIHRoaXMuZW1pdCgnc3RhdGVDaGFuZ2VkJywgdGhpcy5zbmFwKTtcbiAgfVxuXG4gIGNvbXBsZXRlU3RhdGlvbjIob3V0cHV0OiBTdGF0aW9uMk91dHB1dCwgaXNPcHRpbWFsQ29zdDogYm9vbGVhbik6IHZvaWQge1xuICAgIGlmICghdGhpcy5zbmFwLmNvbXBsZXRlZFN0YXRpb25zLmluY2x1ZGVzKDIpKSB7XG4gICAgICB0aGlzLnNuYXAuY29tcGxldGVkU3RhdGlvbnMucHVzaCgyKTtcbiAgICB9XG4gICAgdGhpcy5zbmFwLnN0YXRpb24yID0gb3V0cHV0O1xuICAgIHRoaXMuc25hcC5hY3RpdmVTdGF0aW9uID0gTWF0aC5tYXgodGhpcy5zbmFwLmFjdGl2ZVN0YXRpb24sIDMpIGFzIFN0YXRpb25JZDtcbiAgICBjb25zdCBjYXJib25Cb251cyA9IGlzT3B0aW1hbENvc3QgPyAxNSA6IDg7XG4gICAgY29uc3Qgc2NvcmVHYWluID0gaXNPcHRpbWFsQ29zdCA/IDMwMCA6IDIyMDtcbiAgICB0aGlzLmFwcGx5Qm9udXMoMCwgY2FyYm9uQm9udXMsIHNjb3JlR2FpbiwgYE1pY3JvZ3JpZCBTaXplZCAoKyR7Y2FyYm9uQm9udXN9IHRDTzJlKWApO1xuICAgIHRoaXMuZW1pdCgnc3RhdGlvblZlcmlmaWVkJywgMik7XG4gICAgdGhpcy5lbWl0KCdzdGF0ZUNoYW5nZWQnLCB0aGlzLnNuYXApO1xuICB9XG5cbiAgY29tcGxldGVTdGF0aW9uMyhvdXRwdXQ6IFN0YXRpb24zT3V0cHV0KTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnNuYXAuY29tcGxldGVkU3RhdGlvbnMuaW5jbHVkZXMoMykpIHtcbiAgICAgIHRoaXMuc25hcC5jb21wbGV0ZWRTdGF0aW9ucy5wdXNoKDMpO1xuICAgIH1cbiAgICB0aGlzLnNuYXAuc3RhdGlvbjMgPSBvdXRwdXQ7XG4gICAgdGhpcy5zbmFwLmFjdGl2ZVN0YXRpb24gPSBNYXRoLm1heCh0aGlzLnNuYXAuYWN0aXZlU3RhdGlvbiwgNCkgYXMgU3RhdGlvbklkO1xuICAgIHRoaXMuYXBwbHlCb251cygwLCAxMCwgMjUwLCAnU3VydmV5IERhdGEgVmVyaWZpZWQgKCsxMCB0Q08yZSknKTtcbiAgICB0aGlzLmVtaXQoJ3N0YXRpb25WZXJpZmllZCcsIDMpO1xuICAgIHRoaXMuZW1pdCgnc3RhdGVDaGFuZ2VkJywgdGhpcy5zbmFwKTtcbiAgfVxuXG4gIGNvbXBsZXRlU3RhdGlvbjQob3V0cHV0OiBTdGF0aW9uNE91dHB1dCwgY2FyYm9uRGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5zbmFwLmNvbXBsZXRlZFN0YXRpb25zLmluY2x1ZGVzKDQpKSB7XG4gICAgICB0aGlzLnNuYXAuY29tcGxldGVkU3RhdGlvbnMucHVzaCg0KTtcbiAgICB9XG4gICAgdGhpcy5zbmFwLnN0YXRpb240ID0gb3V0cHV0O1xuICAgIC8vIERlZHVjdCBhbGxvY2F0ZWQgcmVzZXJ2ZSBmcm9tIGxpcXVpZCBQcm9qZWN0IEZ1bmRzXG4gICAgdGhpcy5zbmFwLmZ1bmRzID0gTWF0aC5tYXgoMCwgdGhpcy5zbmFwLmZ1bmRzIC0gb3V0cHV0LnJlc2VydmVBbGxvY2F0ZWQpO1xuICAgIHRoaXMuc25hcC5jYXJib25DcmVkaXRzID0gTWF0aC5tYXgoMCwgdGhpcy5zbmFwLmNhcmJvbkNyZWRpdHMgKyBjYXJib25EZWx0YSk7XG4gICAgdGhpcy5zbmFwLnNjb3JlICs9IDMwMDtcbiAgICB0aGlzLnNuYXAuYWN0aXZlU3RhdGlvbiA9IDU7XG4gICAgdGhpcy5lbWl0KCdtZXRyaWNEZWx0YScsIHtcbiAgICAgIGZ1bmRzRGVsdGE6IC1vdXRwdXQucmVzZXJ2ZUFsbG9jYXRlZCxcbiAgICAgIGNhcmJvbkRlbHRhLFxuICAgICAgcmVhc29uOiAnNS1ZZWFyIEJ1ZGdldCBDZXJ0aWZpZWQnLFxuICAgIH0gYXMgTWV0cmljRGVsdGFFdmVudCk7XG4gICAgdGhpcy5lbWl0KCdzdGF0aW9uVmVyaWZpZWQnLCA0KTtcbiAgICB0aGlzLmVtaXQoJ3N0YXRlQ2hhbmdlZCcsIHRoaXMuc25hcCk7XG4gIH1cblxuICBjb21wbGV0ZVN0YXRpb241KHJlY29tbWVuZGF0aW9uSWQ6IHN0cmluZyk6IFN0YXRpb241T3V0cHV0IHtcbiAgICBpZiAoIXRoaXMuc25hcC5jb21wbGV0ZWRTdGF0aW9ucy5pbmNsdWRlcyg1KSkge1xuICAgICAgdGhpcy5zbmFwLmNvbXBsZXRlZFN0YXRpb25zLnB1c2goNSk7XG4gICAgfVxuICAgIGNvbnN0IGdyYWRlID0gdGhpcy5jb21wdXRlR3JhZGUoKTtcbiAgICBjb25zdCBncmFkZUJvbnVzID0gZ3JhZGUgPT09ICdTJyA/IDUwMCA6IGdyYWRlID09PSAnQScgPyAzNTAgOiBncmFkZSA9PT0gJ0InID8gMjAwIDogMTAwO1xuICAgIHRoaXMuc25hcC5zY29yZSArPSBncmFkZUJvbnVzO1xuICAgIGNvbnN0IG91dHB1dDogU3RhdGlvbjVPdXRwdXQgPSB7IHJlY29tbWVuZGF0aW9uSWQsIGdyYWRlIH07XG4gICAgdGhpcy5zbmFwLnN0YXRpb241ID0gb3V0cHV0O1xuICAgIHRoaXMuc25hcC5mb2N1c2VkU3RhdGlvbiA9IG51bGw7XG4gICAgdGhpcy5zbmFwLmNlcmVtb255VHJpZ2dlcmVkID0gdHJ1ZTtcbiAgICB0aGlzLnNuYXAuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICB0aGlzLmVtaXQoJ3N0YXRpb25WZXJpZmllZCcsIDUpO1xuICAgIHRoaXMuZW1pdCgnY2VyZW1vbnlTdGFydGVkJywgb3V0cHV0KTtcbiAgICB0aGlzLmVtaXQoJ3N0YXRlQ2hhbmdlZCcsIHRoaXMuc25hcCk7XG4gICAgcmV0dXJuIG91dHB1dDtcbiAgfVxuXG4gIGNvbXB1dGVHcmFkZSgpOiAnUycgfCAnQScgfCAnQicgfCAnQycge1xuICAgIGxldCBwdHMgPSAwO1xuICAgIC8vIEFjY3VyYWN5XG4gICAgaWYgKHRoaXMuc25hcC5taXN0YWtlcyA9PT0gMCkgcHRzICs9IDQwO1xuICAgIGVsc2UgaWYgKHRoaXMuc25hcC5taXN0YWtlcyA8PSAyKSBwdHMgKz0gMzA7XG4gICAgZWxzZSBpZiAodGhpcy5zbmFwLm1pc3Rha2VzIDw9IDQpIHB0cyArPSAyMDtcbiAgICBlbHNlIHB0cyArPSAxMDtcblxuICAgIC8vIENhcmJvbiBuZXV0cmFsaXR5XG4gICAgaWYgKHRoaXMuc25hcC5jYXJib25DcmVkaXRzID49IDE1MCkgcHRzICs9IDM1O1xuICAgIGVsc2UgaWYgKHRoaXMuc25hcC5jYXJib25DcmVkaXRzID49IENBUkJPTl9ORVVUUkFMX1RIUkVTSE9MRCkgcHRzICs9IDI1O1xuICAgIGVsc2UgcHRzICs9IDEwO1xuXG4gICAgLy8gRmluYW5jaWFsIGhlYWx0aCAocmVtYWluaW5nIHJlc2VydmUgKyBZZWFyLTUgc3VycGx1cylcbiAgICBjb25zdCB5NU5ldCA9IHRoaXMuc25hcC5zdGF0aW9uND8ueWVhcjVOZXRDYXNoID8/IDA7XG4gICAgY29uc3QgdG90YWxMaXF1aWRpdHkgPSB0aGlzLnNuYXAuZnVuZHMgKyBNYXRoLm1heCgwLCB5NU5ldCk7XG4gICAgaWYgKHRvdGFsTGlxdWlkaXR5ID49IDIyMF8wMDApIHB0cyArPSAyNTtcbiAgICBlbHNlIGlmICh0b3RhbExpcXVpZGl0eSA+PSAxNDBfMDAwKSBwdHMgKz0gMTg7XG4gICAgZWxzZSBpZiAodG90YWxMaXF1aWRpdHkgPj0gODBfMDAwKSBwdHMgKz0gMTI7XG4gICAgZWxzZSBwdHMgKz0gNjtcblxuICAgIGlmIChwdHMgPj0gOTApIHJldHVybiAnUyc7XG4gICAgaWYgKHB0cyA+PSA3NSkgcmV0dXJuICdBJztcbiAgICBpZiAocHRzID49IDU4KSByZXR1cm4gJ0InO1xuICAgIHJldHVybiAnQyc7XG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmV4cG9ydCBjbGFzcyBTb3VuZE1hbmFnZXIge1xuICBwcml2YXRlIGF1ZGlvOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuYXVkaW8gPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAuMjgsXG4gICAgICBzZnhWb2x1bWU6IDAuNjUsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ2NpdmljX2dyaWRfY29tbWFuZF9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDQwLFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgaW5pdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgYXdhaXQgdGhpcy5hdWRpby5sb2FkKHtcbiAgICAgIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fY29tbWFuZC5tcDMnLFxuICAgICAgY2xpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X2NsaWNrLndhdicsXG4gICAgICBvcGVuOiAnYXNzZXRzL2F1ZGlvL3NmeF9vcGVuLndhdicsXG4gICAgICB2ZXJpZnk6ICdhc3NldHMvYXVkaW8vc2Z4X3ZlcmlmeS53YXYnLFxuICAgICAgZXJyb3I6ICdhc3NldHMvYXVkaW8vc2Z4X2Vycm9yLndhdicsXG4gICAgICBjb25kdWl0OiAnYXNzZXRzL2F1ZGlvL3NmeF9jb25kdWl0LndhdicsXG4gICAgICBmYW5mYXJlOiAnYXNzZXRzL2F1ZGlvL3NmeF9mYW5mYXJlLndhdicsXG4gICAgfSk7XG4gIH1cblxuICB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5hdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yOCwgZmFkZU1zOiA2MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgcGxheUNsaWNrKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdjbGljaycsIHsgdm9sdW1lOiAwLjU1LCBqaXR0ZXI6IDAuMDUgfSk7XG4gIH1cblxuICBwbGF5T3BlbigpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnb3BlbicsIHsgdm9sdW1lOiAwLjU1IH0pO1xuICB9XG5cbiAgcGxheVZlcmlmeSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgndmVyaWZ5JywgeyB2b2x1bWU6IDAuNzIgfSk7XG4gIH1cblxuICBwbGF5RXJyb3IoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2Vycm9yJywgeyB2b2x1bWU6IDAuNjggfSk7XG4gIH1cblxuICBwbGF5Q29uZHVpdCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnY29uZHVpdCcsIHsgdm9sdW1lOiAwLjUgfSk7XG4gIH1cblxuICBwbGF5RmFuZmFyZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnZmFuZmFyZScsIHsgdm9sdW1lOiAwLjg1IH0pO1xuICB9XG5cbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICByZXR1cm4gdGhpcy5hdWRpby5pc011dGVkKCk7XG4gIH1cblxuICBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIGRpc3Bvc2UoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5kaXNwb3NlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQge1xuICBCVURHRVRfU1BFQyxcbiAgQ0FSQk9OX05FVVRSQUxfVEhSRVNIT0xELFxuICBNRU1PX1JFQ09NTUVOREFUSU9OUyxcbiAgU09MQVJfU1BFQyxcbiAgU1RBVElPTlMsXG4gIFNUQVRJT05fMV9QQVNTQUdFUyxcbiAgU1VSVkVZX1NQRUMsXG59IGZyb20gJy4uL2RhdGEvc3RhdGlvbnMnO1xuaW1wb3J0IHsgTWlzc2lvblN0YXRlLCBNZXRyaWNEZWx0YUV2ZW50IH0gZnJvbSAnLi4vc3RhdGUvbWlzc2lvblN0YXRlJztcbmltcG9ydCB7IFNvdW5kTWFuYWdlciB9IGZyb20gJy4uL2F1ZGlvL3NvdW5kTWFuYWdlcic7XG5pbXBvcnQgeyBTdGF0aW9uSWQgfSBmcm9tICcuLi90eXBlcyc7XG5cbmNvbnN0IGZtdE1vbmV5ID0gKG46IG51bWJlcik6IHN0cmluZyA9PiB7XG4gIGNvbnN0IHNpZ24gPSBuIDwgMCA/ICctJyA6ICcnO1xuICByZXR1cm4gYCR7c2lnbn0kJHtNYXRoLmFicyhNYXRoLnJvdW5kKG4pKS50b0xvY2FsZVN0cmluZygnZW4tVVMnKX1gO1xufTtcblxuZXhwb3J0IGNsYXNzIEh1ZENvbnRyb2xsZXIge1xuICBwcml2YXRlIG1pc3Npb246IE1pc3Npb25TdGF0ZTtcbiAgcHJpdmF0ZSBzb3VuZE1ncjogU291bmRNYW5hZ2VyO1xuXG4gIC8vIFJvb3QgZWxlbWVudHNcbiAgcHJpdmF0ZSBtYXN0ZXJIdWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbWFzdGVyLWh1ZCcpITtcbiAgcHJpdmF0ZSBkZWNrRm9vdGVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RlY2stZm9vdGVyJykhO1xuICBwcml2YXRlIHRpdGxlT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1vdmVybGF5JykhO1xuICBwcml2YXRlIGNvbnNvbGVCYWNrZHJvcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb25zb2xlLWJhY2tkcm9wJykhO1xuICBwcml2YXRlIGhlbHBCYWNrZHJvcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdoZWxwLWJhY2tkcm9wJykhO1xuICBwcml2YXRlIHZpY3RvcnlCYWNrZHJvcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2aWN0b3J5LWJhY2tkcm9wJykhO1xuXG4gIC8vIERhc2hib2FyZCBlbGVtZW50c1xuICBwcml2YXRlIGh1ZEZ1bmRzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1mdW5kcycpITtcbiAgcHJpdmF0ZSBodWRDYXJib24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWNhcmJvbicpITtcbiAgcHJpdmF0ZSBodWRTdGVwcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc3RlcHMnKSE7XG4gIHByaXZhdGUgcGlsbEZ1bmRzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BpbGwtZnVuZHMnKSE7XG4gIHByaXZhdGUgcGlsbENhcmJvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwaWxsLWNhcmJvbicpITtcbiAgcHJpdmF0ZSBkZWNrUHJvbXB0VGV4dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkZWNrLXByb21wdC10ZXh0JykhO1xuICBwcml2YXRlIGJ0bk9wZW5BY3RpdmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW9wZW4tYWN0aXZlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuU3RhcnRNaXNzaW9uID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydC1taXNzaW9uJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuTXV0ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIC8vIENvbnNvbGUgbW9kYWwgZWxlbWVudHNcbiAgcHJpdmF0ZSBjb25zb2xlVGFnID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvbnNvbGUtdGFnJykhO1xuICBwcml2YXRlIGNvbnNvbGVUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb25zb2xlLXRpdGxlJykhO1xuICBwcml2YXRlIGNvbnNvbGVCb2R5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvbnNvbGUtYm9keScpITtcblxuICAvLyBQZXItc3RhdGlvbiB0cmFuc2llbnQgZm9ybSBzdGF0ZVxuICBwcml2YXRlIHMxSW5kZXggPSAwO1xuICBwcml2YXRlIHMxVmVyaWZpZWQ6IGJvb2xlYW5bXSA9IFtmYWxzZSwgZmFsc2UsIGZhbHNlLCBmYWxzZV07XG4gIHByaXZhdGUgczFTZWxlY3RlZEZsYXc6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHMxU2VsZWN0ZWRSZXY6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHMxRmVlZGJhY2s6IHsga2luZDogJ2dvb2QnIHwgJ2JhZCcgfCAnaW5mbyc7IHRleHQ6IHN0cmluZyB9IHwgbnVsbCA9IG51bGw7XG5cbiAgcHJpdmF0ZSBzMlNvbGFyS3cgPSA1MDtcbiAgcHJpdmF0ZSBzMkJhdHRlcnlLd2ggPSA0NTA7XG4gIHByaXZhdGUgczJGZWVkYmFjazogeyBraW5kOiAnZ29vZCcgfCAnYmFkJyB8ICdpbmZvJzsgdGV4dDogc3RyaW5nIH0gfCBudWxsID0gbnVsbDtcblxuICBwcml2YXRlIHMzQmlhc0lkeDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgczNXZWlnaHRlZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgczNDb25zZXJ2YXRpdmU6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHMzRmVlZGJhY2s6IHsga2luZDogJ2dvb2QnIHwgJ2JhZCcgfCAnaW5mbyc7IHRleHQ6IHN0cmluZyB9IHwgbnVsbCA9IG51bGw7XG5cbiAgcHJpdmF0ZSBzNFJlc2VydmUgPSAyNDBfMDAwO1xuICBwcml2YXRlIHM0Qm9uZCA9IDA7XG4gIHByaXZhdGUgczRGZWVUaWVyOiAnbG93JyB8ICdiYWxhbmNlZCcgfCAncHJlbWl1bScgPSAnYmFsYW5jZWQnO1xuICBwcml2YXRlIHM0T21Qcm9ncmFtOiAnc3RhbmRhcmQnIHwgJ3NtYXJ0JyB8ICdkZWZlcnJlZCcgPSAnc21hcnQnO1xuICBwcml2YXRlIHM0RmVlZGJhY2s6IHsga2luZDogJ2dvb2QnIHwgJ2JhZCcgfCAnaW5mbyc7IHRleHQ6IHN0cmluZyB9IHwgbnVsbCA9IG51bGw7XG5cbiAgcHJpdmF0ZSBzNVNsb3RzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBudWxsPiA9IHtcbiAgICBjYXJib246IG51bGwsXG4gICAgbWljcm9ncmlkOiBudWxsLFxuICAgIHN1cnZleTogbnVsbCxcbiAgICBidWRnZXQ6IG51bGwsXG4gICAgcmVjOiBudWxsLFxuICB9O1xuICBwcml2YXRlIHM1RmVlZGJhY2s6IHsga2luZDogJ2dvb2QnIHwgJ2JhZCcgfCAnaW5mbyc7IHRleHQ6IHN0cmluZyB9IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IobWlzc2lvbjogTWlzc2lvblN0YXRlLCBzb3VuZE1ncjogU291bmRNYW5hZ2VyKSB7XG4gICAgdGhpcy5taXNzaW9uID0gbWlzc2lvbjtcbiAgICB0aGlzLnNvdW5kTWdyID0gc291bmRNZ3I7XG4gICAgdGhpcy5iaW5kR2xvYmFsQ29udHJvbHMoKTtcbiAgICB0aGlzLmJpbmRNaXNzaW9uRXZlbnRzKCk7XG4gICAgdGhpcy5zeW5jTXV0ZUJ1dHRvbigpO1xuICB9XG5cbiAgcHVibGljIG1hcmtEZWNrUmVhZHkoKTogdm9pZCB7XG4gICAgdGhpcy5idG5TdGFydE1pc3Npb24uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICB0aGlzLmJ0blN0YXJ0TWlzc2lvbi50ZXh0Q29udGVudCA9ICdMYXVuY2ggQ29tbWFuZCBEZWNrJztcbiAgfVxuXG4gIHByaXZhdGUgcmVzZXRUcmFuc2llbnRGb3JtcygpOiB2b2lkIHtcbiAgICB0aGlzLnMxSW5kZXggPSAwO1xuICAgIHRoaXMuczFWZXJpZmllZCA9IFtmYWxzZSwgZmFsc2UsIGZhbHNlLCBmYWxzZV07XG4gICAgdGhpcy5zMVNlbGVjdGVkRmxhdyA9IG51bGw7XG4gICAgdGhpcy5zMVNlbGVjdGVkUmV2ID0gbnVsbDtcbiAgICB0aGlzLnMxRmVlZGJhY2sgPSBudWxsO1xuXG4gICAgdGhpcy5zMlNvbGFyS3cgPSA1MDtcbiAgICB0aGlzLnMyQmF0dGVyeUt3aCA9IDQ1MDtcbiAgICB0aGlzLnMyRmVlZGJhY2sgPSBudWxsO1xuXG4gICAgdGhpcy5zM0JpYXNJZHggPSBudWxsO1xuICAgIHRoaXMuczNXZWlnaHRlZCA9IG51bGw7XG4gICAgdGhpcy5zM0NvbnNlcnZhdGl2ZSA9IG51bGw7XG4gICAgdGhpcy5zM0ZlZWRiYWNrID0gbnVsbDtcblxuICAgIHRoaXMuczRSZXNlcnZlID0gMjQwXzAwMDtcbiAgICB0aGlzLnM0Qm9uZCA9IDA7XG4gICAgdGhpcy5zNEZlZVRpZXIgPSAnYmFsYW5jZWQnO1xuICAgIHRoaXMuczRPbVByb2dyYW0gPSAnc21hcnQnO1xuICAgIHRoaXMuczRGZWVkYmFjayA9IG51bGw7XG5cbiAgICB0aGlzLnM1U2xvdHMgPSB7IGNhcmJvbjogbnVsbCwgbWljcm9ncmlkOiBudWxsLCBzdXJ2ZXk6IG51bGwsIGJ1ZGdldDogbnVsbCwgcmVjOiBudWxsIH07XG4gICAgdGhpcy5zNUZlZWRiYWNrID0gbnVsbDtcbiAgfVxuXG4gIHByaXZhdGUgYmluZEdsb2JhbENvbnRyb2xzKCk6IHZvaWQge1xuICAgIHRoaXMuYnRuU3RhcnRNaXNzaW9uLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZE1nci51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zb3VuZE1nci5wbGF5T3BlbigpO1xuICAgICAgdGhpcy5yZXNldFRyYW5zaWVudEZvcm1zKCk7XG4gICAgICB0aGlzLnRpdGxlT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMudmljdG9yeUJhY2tkcm9wLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5tYXN0ZXJIdWQuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICB0aGlzLmRlY2tGb290ZXIuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICB0aGlzLm1pc3Npb24uc3RhcnRNaXNzaW9uKCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXRpdGxlLWhlbHAnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kTWdyLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5oZWxwQmFja2Ryb3AuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWhlbHAnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kTWdyLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5oZWxwQmFja2Ryb3AuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNsb3NlLWhlbHAnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kTWdyLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5oZWxwQmFja2Ryb3AuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0bk11dGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kTWdyLnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMuc3luY011dGVCdXR0b24oKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tY2xvc2UtY29uc29sZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmRNZ3IucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLm1pc3Npb24uZm9jdXNTdGF0aW9uKG51bGwpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5PcGVuQWN0aXZlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZE1nci51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zb3VuZE1nci5wbGF5T3BlbigpO1xuICAgICAgaWYgKHRoaXMubWlzc2lvbi5zbmFwc2hvdC5jZXJlbW9ueVRyaWdnZXJlZCkge1xuICAgICAgICB0aGlzLnZpY3RvcnlCYWNrZHJvcC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMubWlzc2lvbi5mb2N1c1N0YXRpb24odGhpcy5taXNzaW9uLnNuYXBzaG90LmFjdGl2ZVN0YXRpb24pO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wbGF5LWFnYWluJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZE1nci5wbGF5T3BlbigpO1xuICAgICAgdGhpcy5yZXNldFRyYW5zaWVudEZvcm1zKCk7XG4gICAgICB0aGlzLnZpY3RvcnlCYWNrZHJvcC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMubWlzc2lvbi5zdGFydE1pc3Npb24oKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taW5zcGVjdC1kZWNrJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZE1nci5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMudmljdG9yeUJhY2tkcm9wLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kTWlzc2lvbkV2ZW50cygpOiB2b2lkIHtcbiAgICB0aGlzLm1pc3Npb24ub24oJ3N0YXRlQ2hhbmdlZCcsICgpID0+IHRoaXMucmVuZGVyRGFzaGJvYXJkKCkpO1xuICAgIHRoaXMubWlzc2lvbi5vbignbWV0cmljRGVsdGEnLCAoZXY6IE1ldHJpY0RlbHRhRXZlbnQpID0+IHRoaXMuZmxhc2hNZXRyaWNzKGV2KSk7XG4gICAgdGhpcy5taXNzaW9uLm9uKCdzdGF0aW9uRm9jdXNlZCcsIChpZDogU3RhdGlvbklkIHwgbnVsbCkgPT4ge1xuICAgICAgaWYgKGlkID09PSBudWxsKSB7XG4gICAgICAgIHRoaXMuY29uc29sZUJhY2tkcm9wLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgICB0aGlzLmRlY2tGb290ZXIuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLmRlY2tGb290ZXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICAgIHRoaXMucmVuZGVyRm9jdXNlZENvbnNvbGUoaWQpO1xuICAgICAgICB0aGlzLmNvbnNvbGVCYWNrZHJvcC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgICB0aGlzLm1pc3Npb24ub24oJ2NlcmVtb255U3RhcnRlZCcsICgpID0+IHtcbiAgICAgIHRoaXMuY29uc29sZUJhY2tkcm9wLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5kZWNrRm9vdGVyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgLy8gTGV0IHBsYXllciB3YXRjaCB0aGUgcmliYm9uIHNuaXAgJiBjb25mZXR0aSBvbiBkZWNrIGJyaWVmbHkgYmVmb3JlIHNob3dpbmcgZ3JhZGUgY2FyZFxuICAgICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgICBpZiAodGhpcy5taXNzaW9uLnNuYXBzaG90LmNlcmVtb255VHJpZ2dlcmVkKSB7XG4gICAgICAgICAgdGhpcy5yZW5kZXJWaWN0b3J5TW9kYWwoKTtcbiAgICAgICAgICB0aGlzLnZpY3RvcnlCYWNrZHJvcC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICAgICAgfVxuICAgICAgfSwgMTQwMCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNNdXRlQnV0dG9uKCk6IHZvaWQge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5zb3VuZE1nci5pc011dGVkKCk7XG4gICAgdGhpcy5idG5NdXRlLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnQXVkaW86IE9GRicgOiAnQXVkaW86IE9OJztcbiAgfVxuXG4gIHByaXZhdGUgZmxhc2hNZXRyaWNzKGV2OiBNZXRyaWNEZWx0YUV2ZW50KTogdm9pZCB7XG4gICAgaWYgKGV2LmZ1bmRzRGVsdGEgIT09IDApIHtcbiAgICAgIGNvbnN0IGNscyA9IGV2LmZ1bmRzRGVsdGEgPiAwID8gJ2ZsYXNoLWdvb2QnIDogJ2ZsYXNoLWJhZCc7XG4gICAgICB0aGlzLnBpbGxGdW5kcy5jbGFzc0xpc3QucmVtb3ZlKCdmbGFzaC1nb29kJywgJ2ZsYXNoLWJhZCcpO1xuICAgICAgdm9pZCB0aGlzLnBpbGxGdW5kcy5vZmZzZXRXaWR0aDtcbiAgICAgIHRoaXMucGlsbEZ1bmRzLmNsYXNzTGlzdC5hZGQoY2xzKTtcbiAgICAgIHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHRoaXMucGlsbEZ1bmRzLmNsYXNzTGlzdC5yZW1vdmUoY2xzKSwgNjUwKTtcbiAgICB9XG4gICAgaWYgKGV2LmNhcmJvbkRlbHRhICE9PSAwKSB7XG4gICAgICBjb25zdCBjbHMgPSBldi5jYXJib25EZWx0YSA+IDAgPyAnZmxhc2gtZ29vZCcgOiAnZmxhc2gtYmFkJztcbiAgICAgIHRoaXMucGlsbENhcmJvbi5jbGFzc0xpc3QucmVtb3ZlKCdmbGFzaC1nb29kJywgJ2ZsYXNoLWJhZCcpO1xuICAgICAgdm9pZCB0aGlzLnBpbGxDYXJib24ub2Zmc2V0V2lkdGg7XG4gICAgICB0aGlzLnBpbGxDYXJib24uY2xhc3NMaXN0LmFkZChjbHMpO1xuICAgICAgd2luZG93LnNldFRpbWVvdXQoKCkgPT4gdGhpcy5waWxsQ2FyYm9uLmNsYXNzTGlzdC5yZW1vdmUoY2xzKSwgNjUwKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckRhc2hib2FyZCgpOiB2b2lkIHtcbiAgICBjb25zdCBzbmFwID0gdGhpcy5taXNzaW9uLnNuYXBzaG90O1xuICAgIHRoaXMuaHVkRnVuZHMudGV4dENvbnRlbnQgPSBmbXRNb25leShzbmFwLmZ1bmRzKTtcbiAgICB0aGlzLmh1ZEZ1bmRzLmNsYXNzTmFtZSA9IGBtZXRyaWMtdmFsICR7c25hcC5mdW5kcyA8IDE4MF8wMDAgPyAnYW1iZXInIDogJ2N5YW4nfWA7XG5cbiAgICB0aGlzLmh1ZENhcmJvbi50ZXh0Q29udGVudCA9IGAke3NuYXAuY2FyYm9uQ3JlZGl0c30gdENPMmVgO1xuICAgIHRoaXMuaHVkQ2FyYm9uLmNsYXNzTmFtZSA9IGBtZXRyaWMtdmFsICR7XG4gICAgICBzbmFwLmNhcmJvbkNyZWRpdHMgPCBDQVJCT05fTkVVVFJBTF9USFJFU0hPTEQgPyAncm9zZScgOiAnZW1lcmFsZCdcbiAgICB9YDtcblxuICAgIC8vIFN0YXRpb24gc3RlcCBjaGlwcyAxLi41XG4gICAgdGhpcy5odWRTdGVwcy5pbm5lckhUTUwgPSAnJztcbiAgICBmb3IgKGNvbnN0IHN0IG9mIFNUQVRJT05TKSB7XG4gICAgICBjb25zdCBkb25lID0gc25hcC5jb21wbGV0ZWRTdGF0aW9ucy5pbmNsdWRlcyhzdC5pZCk7XG4gICAgICBjb25zdCBhY3RpdmUgPSBzbmFwLmFjdGl2ZVN0YXRpb24gPT09IHN0LmlkICYmICFkb25lO1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG4udHlwZSA9ICdidXR0b24nO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9IGBzdGVwLWNoaXAgJHtkb25lID8gJ2RvbmUnIDogYWN0aXZlID8gJ2FjdGl2ZScgOiAnJ31gO1xuICAgICAgYnRuLnRleHRDb250ZW50ID0gZG9uZSA/ICdcdTI3MTMnIDogYCR7c3QuaWR9YDtcbiAgICAgIGJ0bi50aXRsZSA9IGBTdGF0aW9uICR7c3QuaWR9OiAke3N0LnRpdGxlfWA7XG4gICAgICBpZiAodGhpcy5taXNzaW9uLmlzU3RhdGlvblVubG9ja2VkKHN0LmlkKSAmJiBzbmFwLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgICB0aGlzLnNvdW5kTWdyLnBsYXlPcGVuKCk7XG4gICAgICAgICAgdGhpcy5taXNzaW9uLmZvY3VzU3RhdGlvbihzdC5pZCk7XG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgICAgdGhpcy5odWRTdGVwcy5hcHBlbmRDaGlsZChidG4pO1xuICAgIH1cblxuICAgIC8vIEJvdHRvbSBkZWNrIHByb21wdFxuICAgIGlmIChzbmFwLmNlcmVtb255VHJpZ2dlcmVkKSB7XG4gICAgICB0aGlzLmRlY2tQcm9tcHRUZXh0LmlubmVySFRNTCA9IGA8c3Ryb25nPkxhdW5jaCBDb21wbGV0ZSE8L3N0cm9uZz4gQ29tbXVuaXR5IEh1YiBHcmFkZTogPHN0cm9uZz4ke3NuYXAuc3RhdGlvbjU/LmdyYWRlID8/ICdBJ308L3N0cm9uZz4gXHUyMDE0IERlYnQtRnJlZSAmIFZlcmlmaWVkLmA7XG4gICAgICB0aGlzLmJ0bk9wZW5BY3RpdmUudGV4dENvbnRlbnQgPSAnVmlldyBMYXVuY2ggUmVwb3J0JztcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgY3VyID0gU1RBVElPTlNbc25hcC5hY3RpdmVTdGF0aW9uIC0gMV07XG4gICAgICB0aGlzLmRlY2tQcm9tcHRUZXh0LmlubmVySFRNTCA9IGBBY3RpdmUgQ29uc29sZTogPHN0cm9uZz4wJHtjdXIuaWR9ICR7Y3VyLnRpdGxlfTwvc3Ryb25nPiAoJHtzbmFwLmNvbXBsZXRlZFN0YXRpb25zLmxlbmd0aH0vNSBWZXJpZmllZClgO1xuICAgICAgdGhpcy5idG5PcGVuQWN0aXZlLnRleHRDb250ZW50ID0gYE9wZW4gU3RhdGlvbiAke2N1ci5pZH1gO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyRm9jdXNlZENvbnNvbGUoaWQ6IFN0YXRpb25JZCk6IHZvaWQge1xuICAgIGNvbnN0IG1ldGEgPSBTVEFUSU9OU1tpZCAtIDFdO1xuICAgIHRoaXMuY29uc29sZVRhZy50ZXh0Q29udGVudCA9IGBTVEFUSU9OICR7aWR9IE9GIDUgIFx1MjAyMiAgJHttZXRhLmRpc2NpcGxpbmV9YDtcbiAgICB0aGlzLmNvbnNvbGVUaXRsZS50ZXh0Q29udGVudCA9IG1ldGEudGl0bGU7XG5cbiAgICBpZiAoaWQgPT09IDEpIHRoaXMucmVuZGVyU3RhdGlvbjEoKTtcbiAgICBlbHNlIGlmIChpZCA9PT0gMikgdGhpcy5yZW5kZXJTdGF0aW9uMigpO1xuICAgIGVsc2UgaWYgKGlkID09PSAzKSB0aGlzLnJlbmRlclN0YXRpb24zKCk7XG4gICAgZWxzZSBpZiAoaWQgPT09IDQpIHRoaXMucmVuZGVyU3RhdGlvbjQoKTtcbiAgICBlbHNlIHRoaXMucmVuZGVyU3RhdGlvbjUoKTtcbiAgfVxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gU1RBVElPTiAxOiBFTlZJUk9OTUVOVEFMIElNUEFDVCBCUklFRiAoRUxBIC8gUkhFVE9SSUMpXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgcHJpdmF0ZSByZW5kZXJTdGF0aW9uMSgpOiB2b2lkIHtcbiAgICBjb25zdCBjb21wbGV0ZWQgPSB0aGlzLm1pc3Npb24uaXNTdGF0aW9uQ29tcGxldGVkKDEpO1xuICAgIGlmIChjb21wbGV0ZWQgJiYgdGhpcy5taXNzaW9uLnNuYXBzaG90LnN0YXRpb24xKSB7XG4gICAgICBjb25zdCBvdXQgPSB0aGlzLm1pc3Npb24uc25hcHNob3Quc3RhdGlvbjE7XG4gICAgICB0aGlzLmNvbnNvbGVCb2R5LmlubmVySFRNTCA9IGBcbiAgICAgICAgPGRpdiBjbGFzcz1cImZlZWRiYWNrLWJveCBnb29kXCI+XG4gICAgICAgICAgPHN0cm9uZz5TdGF0aW9uIDEgVmVyaWZpZWQhPC9zdHJvbmc+IEFsbCA0IGVudmlyb25tZW50YWwgaW1wYWN0IGNsYWltcyBoYXZlIGJlZW4gYXVkaXRlZCBhbmQgcmV2aXNlZCB3aXRoIGV2aWRlbmNlLWJhY2tlZCBsYW5ndWFnZS5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJrcGktZ3JpZFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJrcGktYm94IG9rXCI+PGRpdiBjbGFzcz1cImtwaS1sYWJlbFwiPlNpdGUgQ2xlYXJhbmNlPC9kaXY+PGRpdiBjbGFzcz1cImtwaS12YWxcIiBzdHlsZT1cImZvbnQtc2l6ZToxNXB4O1wiPiR7b3V0LnNpdGVDbGVhcmFuY2V9PC9kaXY+PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1ib3ggb2tcIj48ZGl2IGNsYXNzPVwia3BpLWxhYmVsXCI+VmVyaWZpZWQgUGVhayBTdW48L2Rpdj48ZGl2IGNsYXNzPVwia3BpLXZhbFwiPiR7b3V0LnZlcmlmaWVkUGVha1N1bkhvdXJzLnRvRml4ZWQoMSl9IGhycy9kYXk8L2Rpdj48L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwia3BpLWJveCBva1wiPjxkaXYgY2xhc3M9XCJrcGktbGFiZWxcIj5DYXJib24gT2Zmc2V0IFRhcmdldDwvZGl2PjxkaXYgY2xhc3M9XCJrcGktdmFsXCI+JHtvdXQuY2FyYm9uVGFyZ2V0VGNvMn0gdENPMmUveXI8L2Rpdj48L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJjb25zb2xlLWZvb3RlclwiPlxuICAgICAgICAgIDxzcGFuIHN0eWxlPVwiY29sb3I6dmFyKC0tdGV4dC1tdXRlZCk7IGZvbnQtc2l6ZToxM3B4O1wiPlZlcmlmaWVkIG91dHB1dHMgdHJhbnNtaXR0ZWQgdG8gU3RhdGlvbiAyICYgU3RhdGlvbiA1Ljwvc3Bhbj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuIGJ0bi1wcmltYXJ5XCIgaWQ9XCJzMS1uZXh0LWJ0blwiIHR5cGU9XCJidXR0b25cIj5Qcm9jZWVkIHRvIFN0YXRpb24gMiBcdTIxOTI8L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICBgO1xuICAgICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3MxLW5leHQtYnRuJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLnNvdW5kTWdyLnBsYXlPcGVuKCk7XG4gICAgICAgIHRoaXMubWlzc2lvbi5mb2N1c1N0YXRpb24oMik7XG4gICAgICB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBwID0gU1RBVElPTl8xX1BBU1NBR0VTW3RoaXMuczFJbmRleF07XG4gICAgY29uc3QgdmVyaWZpZWRDb3VudCA9IHRoaXMuczFWZXJpZmllZC5maWx0ZXIoQm9vbGVhbikubGVuZ3RoO1xuICAgIGNvbnN0IHRhYnNIdG1sID0gU1RBVElPTl8xX1BBU1NBR0VTLm1hcChcbiAgICAgIChfLCBpZHgpID0+XG4gICAgICAgIGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cInBpbGwtdGFiICR7aWR4ID09PSB0aGlzLnMxSW5kZXggPyAnYWN0aXZlJyA6ICcnfSAke1xuICAgICAgICAgIHRoaXMuczFWZXJpZmllZFtpZHhdID8gJ2RvbmUnIDogJydcbiAgICAgICAgfVwiIGRhdGEtaWR4PVwiJHtpZHh9XCI+JHt0aGlzLnMxVmVyaWZpZWRbaWR4XSA/ICdcdTI3MTMgJyA6ICcnfUNsYWltICR7aWR4ICsgMX08L2J1dHRvbj5gXG4gICAgKS5qb2luKCcnKTtcblxuICAgIGNvbnN0IGZsYXdIdG1sID0gcC5mbGF3T3B0aW9uc1xuICAgICAgLm1hcChcbiAgICAgICAgKG9wdCwgaSkgPT5cbiAgICAgICAgICBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJjaG9pY2UtYnRuICR7XG4gICAgICAgICAgICB0aGlzLnMxU2VsZWN0ZWRGbGF3ID09PSBpID8gJ3NlbGVjdGVkJyA6ICcnXG4gICAgICAgICAgfVwiIGRhdGEtZmxhdz1cIiR7aX1cIj4ke29wdH08L2J1dHRvbj5gXG4gICAgICApXG4gICAgICAuam9pbignJyk7XG5cbiAgICBjb25zdCByZXZIdG1sID0gcC5yZXZpc2lvbk9wdGlvbnNcbiAgICAgIC5tYXAoXG4gICAgICAgIChvcHQsIGkpID0+XG4gICAgICAgICAgYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiY2hvaWNlLWJ0biAke1xuICAgICAgICAgICAgdGhpcy5zMVNlbGVjdGVkUmV2ID09PSBpID8gJ3NlbGVjdGVkJyA6ICcnXG4gICAgICAgICAgfVwiIGRhdGEtcmV2PVwiJHtpfVwiPiR7b3B0fTwvYnV0dG9uPmBcbiAgICAgIClcbiAgICAgIC5qb2luKCcnKTtcblxuICAgIGNvbnN0IGZiSHRtbCA9IHRoaXMuczFGZWVkYmFja1xuICAgICAgPyBgPGRpdiBjbGFzcz1cImZlZWRiYWNrLWJveCAke3RoaXMuczFGZWVkYmFjay5raW5kfVwiPiR7dGhpcy5zMUZlZWRiYWNrLnRleHR9PC9kaXY+YFxuICAgICAgOiAnJztcblxuICAgIHRoaXMuY29uc29sZUJvZHkuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cImNvbnNvbGUtZm9vdGVyXCIgc3R5bGU9XCJwYWRkaW5nLXRvcDowO1wiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwicGlsbC10YWJzXCI+JHt0YWJzSHRtbH08L2Rpdj5cbiAgICAgICAgPHNwYW4gc3R5bGU9XCJmb250LWZhbWlseTp2YXIoLS1mb250LW1vbm8pOyBmb250LXNpemU6MTNweDsgY29sb3I6dmFyKC0tZW1lcmFsZCk7XCI+JHt2ZXJpZmllZENvdW50fSAvIDQgQ2xhaW1zIEF1ZGl0ZWQ8L3NwYW4+XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJzdWItY2FyZFwiPlxuICAgICAgICA8aDM+JHtwLmhlYWRpbmd9PC9oMz5cbiAgICAgICAgPGRpdiBjbGFzcz1cInF1b3RlLWJveFwiPiR7cC5leGNlcnB0fTwvZGl2PlxuICAgICAgICA8ZGl2IHN0eWxlPVwibWFyZ2luLWJvdHRvbToxMnB4O1wiPlxuICAgICAgICAgIDxkaXYgc3R5bGU9XCJmb250LXNpemU6MTJweDsgZm9udC13ZWlnaHQ6NzAwOyBjb2xvcjp2YXIoLS1jeWFuKTsgbWFyZ2luLWJvdHRvbTo2cHg7IHRleHQtdHJhbnNmb3JtOnVwcGVyY2FzZTtcIj5TdGVwIDE6IElkZW50aWZ5IHRoZSBSaGV0b3JpY2FsIEZsYXc8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiY2hvaWNlLWdyaWRcIj4ke2ZsYXdIdG1sfTwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdj5cbiAgICAgICAgICA8ZGl2IHN0eWxlPVwiZm9udC1zaXplOjEycHg7IGZvbnQtd2VpZ2h0OjcwMDsgY29sb3I6dmFyKC0tY3lhbik7IG1hcmdpbi1ib3R0b206NnB4OyB0ZXh0LXRyYW5zZm9ybTp1cHBlcmNhc2U7XCI+U3RlcCAyOiBTZWxlY3QgdGhlIEV2aWRlbmNlLUJhY2tlZCBSZXZpc2lvbjwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJjaG9pY2UtZ3JpZFwiPiR7cmV2SHRtbH08L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICAgICR7ZmJIdG1sfVxuICAgICAgPGRpdiBjbGFzcz1cImNvbnNvbGUtZm9vdGVyXCI+XG4gICAgICAgIDxzcGFuIHN0eWxlPVwiZm9udC1zaXplOjEycHg7IGNvbG9yOnZhcigtLXRleHQtbXV0ZWQpO1wiPkVycm9ycyBpbmN1ciAtJDEyLDAwMCBjb21wbGlhbmNlIHJld29yayAmIC04IHRDTzJlLjwvc3Bhbj5cbiAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0biBidG4tcHJpbWFyeVwiIGlkPVwiczEtc3VibWl0LWNsYWltXCIgdHlwZT1cImJ1dHRvblwiPiR7XG4gICAgICAgICAgdGhpcy5zMVZlcmlmaWVkW3RoaXMuczFJbmRleF0gPyAnQ2xhaW0gQWxyZWFkeSBBdWRpdGVkJyA6ICdWZXJpZnkgQ2xhaW0nXG4gICAgICAgIH08L2J1dHRvbj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG5cbiAgICB0aGlzLmNvbnNvbGVCb2R5LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdbZGF0YS1pZHhdJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuc291bmRNZ3IucGxheUNsaWNrKCk7XG4gICAgICAgIHRoaXMuczFJbmRleCA9IE51bWJlcihidG4uZGF0YXNldC5pZHgpO1xuICAgICAgICB0aGlzLnMxU2VsZWN0ZWRGbGF3ID0gbnVsbDtcbiAgICAgICAgdGhpcy5zMVNlbGVjdGVkUmV2ID0gbnVsbDtcbiAgICAgICAgdGhpcy5zMUZlZWRiYWNrID0gbnVsbDtcbiAgICAgICAgdGhpcy5yZW5kZXJTdGF0aW9uMSgpO1xuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmNvbnNvbGVCb2R5LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdbZGF0YS1mbGF3XScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLnNvdW5kTWdyLnBsYXlDbGljaygpO1xuICAgICAgICB0aGlzLnMxU2VsZWN0ZWRGbGF3ID0gTnVtYmVyKGJ0bi5kYXRhc2V0LmZsYXcpO1xuICAgICAgICB0aGlzLnJlbmRlclN0YXRpb24xKCk7XG4gICAgICB9KTtcbiAgICB9KTtcblxuICAgIHRoaXMuY29uc29sZUJvZHkucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXJldl0nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5zb3VuZE1nci5wbGF5Q2xpY2soKTtcbiAgICAgICAgdGhpcy5zMVNlbGVjdGVkUmV2ID0gTnVtYmVyKGJ0bi5kYXRhc2V0LnJldik7XG4gICAgICAgIHRoaXMucmVuZGVyU3RhdGlvbjEoKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3MxLXN1Ym1pdC1jbGFpbScpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLnMxVmVyaWZpZWRbdGhpcy5zMUluZGV4XSkgcmV0dXJuO1xuICAgICAgaWYgKHRoaXMuczFTZWxlY3RlZEZsYXcgPT09IG51bGwgfHwgdGhpcy5zMVNlbGVjdGVkUmV2ID09PSBudWxsKSB7XG4gICAgICAgIHRoaXMuczFGZWVkYmFjayA9IHtcbiAgICAgICAgICBraW5kOiAnaW5mbycsXG4gICAgICAgICAgdGV4dDogJ1NlbGVjdCBib3RoIGEgcmhldG9yaWNhbCBmbGF3IGFuZCBhbiBldmlkZW5jZS1iYWNrZWQgcmV2aXNpb24gYmVmb3JlIHZlcmlmeWluZy4nLFxuICAgICAgICB9O1xuICAgICAgICB0aGlzLnNvdW5kTWdyLnBsYXlDbGljaygpO1xuICAgICAgICB0aGlzLnJlbmRlclN0YXRpb24xKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgaWYgKFxuICAgICAgICB0aGlzLnMxU2VsZWN0ZWRGbGF3ID09PSBwLmNvcnJlY3RGbGF3SW5kZXggJiZcbiAgICAgICAgdGhpcy5zMVNlbGVjdGVkUmV2ID09PSBwLmNvcnJlY3RSZXZpc2lvbkluZGV4XG4gICAgICApIHtcbiAgICAgICAgdGhpcy5zMVZlcmlmaWVkW3RoaXMuczFJbmRleF0gPSB0cnVlO1xuICAgICAgICB0aGlzLnNvdW5kTWdyLnBsYXlWZXJpZnkoKTtcbiAgICAgICAgdGhpcy5zMUZlZWRiYWNrID0geyBraW5kOiAnZ29vZCcsIHRleHQ6IGBWZXJpZmllZCEgJHtwLmV4cGxhbmF0aW9ufWAgfTtcblxuICAgICAgICBjb25zdCBuZXh0VW52ZXJpZmllZCA9IHRoaXMuczFWZXJpZmllZC5maW5kSW5kZXgoKHYpID0+ICF2KTtcbiAgICAgICAgaWYgKG5leHRVbnZlcmlmaWVkID09PSAtMSkge1xuICAgICAgICAgIHRoaXMubWlzc2lvbi5jb21wbGV0ZVN0YXRpb24xKHtcbiAgICAgICAgICAgIHNpdGVDbGVhcmFuY2U6ICdBUFBST1ZFRCAoQmlvc3dhbGUgKyA4NSUgV2FzdGUgRGl2LiknLFxuICAgICAgICAgICAgdmVyaWZpZWRQZWFrU3VuSG91cnM6IDUuMCxcbiAgICAgICAgICAgIGNhcmJvblRhcmdldFRjbzI6IDE0MCxcbiAgICAgICAgICB9KTtcbiAgICAgICAgICB0aGlzLnJlbmRlclN0YXRpb24xKCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5zMUluZGV4ID0gbmV4dFVudmVyaWZpZWQ7XG4gICAgICAgICAgdGhpcy5zMVNlbGVjdGVkRmxhdyA9IG51bGw7XG4gICAgICAgICAgdGhpcy5zMVNlbGVjdGVkUmV2ID0gbnVsbDtcbiAgICAgICAgICB0aGlzLnJlbmRlclN0YXRpb24xKCk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuc291bmRNZ3IucGxheUVycm9yKCk7XG4gICAgICAgIHRoaXMubWlzc2lvbi5hcHBseVBlbmFsdHkoMTJfMDAwLCA4LCAnRW52aXJvbm1lbnRhbCBCcmllZiBhdWRpdCBtaXNtYXRjaCcpO1xuICAgICAgICBjb25zdCBmbGF3T2sgPSB0aGlzLnMxU2VsZWN0ZWRGbGF3ID09PSBwLmNvcnJlY3RGbGF3SW5kZXg7XG4gICAgICAgIGNvbnN0IHJldk9rID0gdGhpcy5zMVNlbGVjdGVkUmV2ID09PSBwLmNvcnJlY3RSZXZpc2lvbkluZGV4O1xuICAgICAgICBjb25zdCBoaW50ID0gIWZsYXdPayAmJiAhcmV2T2tcbiAgICAgICAgICA/ICdCb3RoIHRoZSBmbGF3IGRpYWdub3NpcyBhbmQgcmV2aXNpb24gbmVlZCBjb3JyZWN0aW9uLidcbiAgICAgICAgICA6ICFmbGF3T2tcbiAgICAgICAgICA/ICdZb3VyIHJldmlzaW9uIGxvb2tzIHN0cm9uZywgYnV0IHJlLWNoZWNrIHdoaWNoIHJoZXRvcmljYWwgZmxhdyBpcyBpbiB0aGUgZHJhZnQgcXVvdGUuJ1xuICAgICAgICAgIDogJ1lvdSBzcG90dGVkIHRoZSByaWdodCByaGV0b3JpY2FsIGZsYXchIE5vdyBwaWNrIHRoZSByZXZpc2lvbiBiYWNrZWQgYnkgbWVhc3VyYWJsZSBkYXRhLic7XG4gICAgICAgIHRoaXMuczFGZWVkYmFjayA9IHtcbiAgICAgICAgICBraW5kOiAnYmFkJyxcbiAgICAgICAgICB0ZXh0OiBgQXVkaXQgUmVqZWN0ZWQgKC0kMTIsMDAwIEZ1bmRzLCAtOCB0Q08yZSkuICR7aGludH1gLFxuICAgICAgICB9O1xuICAgICAgICB0aGlzLnJlbmRlclN0YXRpb24xKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIC8vIFNUQVRJT04gMjogU09MQVIgTUlDUk9HUklEICYgQkFUVEVSWSBTSVpJTkcgKFBIWVNJQ1MgLyBNQVRIKVxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIHByaXZhdGUgcmVuZGVyU3RhdGlvbjIoKTogdm9pZCB7XG4gICAgY29uc3QgczEgPSB0aGlzLm1pc3Npb24uc25hcHNob3Quc3RhdGlvbjE7XG4gICAgY29uc3Qgc3VuSHJzID0gczE/LnZlcmlmaWVkUGVha1N1bkhvdXJzID8/IDUuMDtcbiAgICBjb25zdCBjb21wbGV0ZWQgPSB0aGlzLm1pc3Npb24uaXNTdGF0aW9uQ29tcGxldGVkKDIpO1xuXG4gICAgY29uc3QgZGFpbHlHZW4gPSB0aGlzLnMyU29sYXJLdyAqIHN1bkhycyAqIFNPTEFSX1NQRUMuc3lzdGVtRWZmaWNpZW5jeTtcbiAgICBjb25zdCB1c2FibGVCYXR0ZXJ5ID0gdGhpcy5zMkJhdHRlcnlLd2ggKiBTT0xBUl9TUEVDLmJhdHRlcnlEb0Q7XG4gICAgY29uc3QgYXV0b25vbXlEYXlzID0gdXNhYmxlQmF0dGVyeSAvIFNPTEFSX1NQRUMuZGFpbHlMb2FkS3doO1xuICAgIGNvbnN0IGNhcGl0YWxDb3N0ID1cbiAgICAgIHRoaXMuczJTb2xhckt3ICogU09MQVJfU1BFQy5jb3N0UGVyU29sYXJLdyArXG4gICAgICB0aGlzLnMyQmF0dGVyeUt3aCAqIFNPTEFSX1NQRUMuY29zdFBlckJhdHRlcnlLd2g7XG5cbiAgICBjb25zdCBnZW5PayA9IGRhaWx5R2VuID49IFNPTEFSX1NQRUMuZGFpbHlMb2FkS3doO1xuICAgIGNvbnN0IGF1dG9PayA9IGF1dG9ub215RGF5cyA+PSBTT0xBUl9TUEVDLnJlcXVpcmVkQXV0b25vbXlEYXlzO1xuICAgIGNvbnN0IGNvc3RMZWFuID0gY2FwaXRhbENvc3QgPD0gU09MQVJfU1BFQy5vcHRpbWFsQ29zdENlaWxpbmc7XG5cbiAgICBpZiAoY29tcGxldGVkICYmIHRoaXMubWlzc2lvbi5zbmFwc2hvdC5zdGF0aW9uMikge1xuICAgICAgY29uc3Qgb3V0ID0gdGhpcy5taXNzaW9uLnNuYXBzaG90LnN0YXRpb24yO1xuICAgICAgdGhpcy5jb25zb2xlQm9keS5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJmZWVkYmFjay1ib3ggZ29vZFwiPlxuICAgICAgICAgIDxzdHJvbmc+U3RhdGlvbiAyIFZlcmlmaWVkITwvc3Ryb25nPiBNaWNyb2dyaWQgZW5naW5lZXJpbmcgYmx1ZXByaW50IGxvY2tlZCBhbmQgdHJhbnNtaXR0ZWQgdG8gdGhlIDUtWWVhciBCdWRnZXQgY29uc29sZS5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJrcGktZ3JpZFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJrcGktYm94IG9rXCI+PGRpdiBjbGFzcz1cImtwaS1sYWJlbFwiPlNvbGFyIEFycmF5PC9kaXY+PGRpdiBjbGFzcz1cImtwaS12YWxcIj4ke291dC5zb2xhckt3fSBrVzwvZGl2PjxkaXYgY2xhc3M9XCJrcGktc3ViXCI+JHtvdXQuZGFpbHlHZW5lcmF0aW9uS3dofSBrV2gvZGF5IGdlbmVyYXRlZDwvZGl2PjwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJrcGktYm94IG9rXCI+PGRpdiBjbGFzcz1cImtwaS1sYWJlbFwiPkJhdHRlcnkgQmFuazwvZGl2PjxkaXYgY2xhc3M9XCJrcGktdmFsXCI+JHtvdXQuYmF0dGVyeUt3aH0ga1doPC9kaXY+PGRpdiBjbGFzcz1cImtwaS1zdWJcIj4ke291dC5hdXRvbm9teURheXMudG9GaXhlZCgyKX0gZGF5cyBiYWNrdXA8L2Rpdj48L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwia3BpLWJveCBva1wiPjxkaXYgY2xhc3M9XCJrcGktbGFiZWxcIj5NaWNyb2dyaWQgQ2FwaXRhbCBDb3N0PC9kaXY+PGRpdiBjbGFzcz1cImtwaS12YWxcIj4ke2ZtdE1vbmV5KG91dC5taWNyb2dyaWRDb3N0KX08L2Rpdj48ZGl2IGNsYXNzPVwia3BpLXN1YlwiPlBhc3NlZCB0byBTdGF0aW9uIDQ8L2Rpdj48L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJjb25zb2xlLWZvb3RlclwiPlxuICAgICAgICAgIDxzcGFuIHN0eWxlPVwiY29sb3I6dmFyKC0tdGV4dC1tdXRlZCk7IGZvbnQtc2l6ZToxM3B4O1wiPlJlYWR5IGZvciBDb21tdW5pdHkgU3VydmV5IFZlcmlmaWNhdGlvbi48L3NwYW4+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0biBidG4tcHJpbWFyeVwiIGlkPVwiczItbmV4dC1idG5cIiB0eXBlPVwiYnV0dG9uXCI+UHJvY2VlZCB0byBTdGF0aW9uIDMgXHUyMTkyPC9idXR0b24+XG4gICAgICAgIDwvZGl2PlxuICAgICAgYDtcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzMi1uZXh0LWJ0bicpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5zb3VuZE1nci5wbGF5T3BlbigpO1xuICAgICAgICB0aGlzLm1pc3Npb24uZm9jdXNTdGF0aW9uKDMpO1xuICAgICAgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgZmJIdG1sID0gdGhpcy5zMkZlZWRiYWNrXG4gICAgICA/IGA8ZGl2IGNsYXNzPVwiZmVlZGJhY2stYm94ICR7dGhpcy5zMkZlZWRiYWNrLmtpbmR9XCI+JHt0aGlzLnMyRmVlZGJhY2sudGV4dH08L2Rpdj5gXG4gICAgICA6ICcnO1xuXG4gICAgdGhpcy5jb25zb2xlQm9keS5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2IGNsYXNzPVwiaGFuZG9mZi1zdHJpcFwiPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImhhbmRvZmYtaXRlbVwiPkZyb20gU3RhdGlvbiAxIFx1MjE5MiBWZXJpZmllZCBQZWFrIFN1bjogPHN0cm9uZz4ke3N1bkhycy50b0ZpeGVkKDEpfSBocnMvZGF5PC9zdHJvbmc+PC9zcGFuPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImhhbmRvZmYtaXRlbVwiPlx1MjAyMiBIdWIgRGFpbHkgTG9hZDogPHN0cm9uZz4ke1NPTEFSX1NQRUMuZGFpbHlMb2FkS3dofSBrV2gvZGF5PC9zdHJvbmc+PC9zcGFuPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImhhbmRvZmYtaXRlbVwiPlx1MjAyMiBTeXN0ZW0gRWZmIC8gQmF0dGVyeSBEb0Q6IDxzdHJvbmc+ODAlIC8gODAlPC9zdHJvbmc+PC9zcGFuPlxuICAgICAgPC9kaXY+XG5cbiAgICAgIDxkaXYgY2xhc3M9XCJzdWItY2FyZFwiPlxuICAgICAgICA8aDM+RW5naW5lZXJpbmcgU2l6aW5nIENvbnRyb2xzPC9oMz5cbiAgICAgICAgPGRpdiBjbGFzcz1cInNsaWRlci1yb3dcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwic2xpZGVyLWhlYWRcIj5cbiAgICAgICAgICAgIDxzcGFuPjxzdHJvbmc+U29sYXIgQXJyYXkgQ2FwYWNpdHkgKGtXKTwvc3Ryb25nPiBcdTIwMTQgJDIsMjAwIC8ga1c8L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBzdHlsZT1cImZvbnQtZmFtaWx5OnZhcigtLWZvbnQtbW9ubyk7IGNvbG9yOnZhcigtLWFtYmVyKTsgZm9udC13ZWlnaHQ6NzAwO1wiPiR7dGhpcy5zMlNvbGFyS3d9IGtXPC9zcGFuPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzbGlkZXItY29udHJvbHNcIj5cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwic3RlcC1idG5cIiBpZD1cInMyLXNvbGFyLWRlY1wiPi08L2J1dHRvbj5cbiAgICAgICAgICAgIDxpbnB1dCB0eXBlPVwicmFuZ2VcIiBpZD1cInMyLXNvbGFyLXJhbmdlXCIgbWluPVwiJHtTT0xBUl9TUEVDLm1pblNvbGFyS3d9XCIgbWF4PVwiJHtTT0xBUl9TUEVDLm1heFNvbGFyS3d9XCIgc3RlcD1cIiR7U09MQVJfU1BFQy5zdGVwU29sYXJLd31cIiB2YWx1ZT1cIiR7dGhpcy5zMlNvbGFyS3d9XCIgLz5cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwic3RlcC1idG5cIiBpZD1cInMyLXNvbGFyLWluY1wiPis8L2J1dHRvbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8ZGl2IHN0eWxlPVwiZm9udC1zaXplOjEycHg7IGNvbG9yOnZhcigtLXRleHQtbXV0ZWQpO1wiPkZvcm11bGE6IERhaWx5IEdlbiA9IFNvbGFyIGtXIFx1MDBENyAke3N1bkhycy50b0ZpeGVkKDEpfSBzdW4gaHJzIFx1MDBENyAwLjgwIGVmZmljaWVuY3kgKFRhcmdldCBcdTIyNjUgJHtTT0xBUl9TUEVDLmRhaWx5TG9hZEt3aH0ga1doL2RheSk8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG5cbiAgICAgICAgPGRpdiBjbGFzcz1cInNsaWRlci1yb3dcIiBzdHlsZT1cIm1hcmdpbi1ib3R0b206MDtcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwic2xpZGVyLWhlYWRcIj5cbiAgICAgICAgICAgIDxzcGFuPjxzdHJvbmc+QmF0dGVyeSBCYW5rIFN0b3JhZ2UgKGtXaCk8L3N0cm9uZz4gXHUyMDE0ICQzNTAgLyBrV2g8L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBzdHlsZT1cImZvbnQtZmFtaWx5OnZhcigtLWZvbnQtbW9ubyk7IGNvbG9yOnZhcigtLWN5YW4pOyBmb250LXdlaWdodDo3MDA7XCI+JHt0aGlzLnMyQmF0dGVyeUt3aH0ga1doPC9zcGFuPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzbGlkZXItY29udHJvbHNcIj5cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwic3RlcC1idG5cIiBpZD1cInMyLWJhdHQtZGVjXCI+LTwvYnV0dG9uPlxuICAgICAgICAgICAgPGlucHV0IHR5cGU9XCJyYW5nZVwiIGlkPVwiczItYmF0dC1yYW5nZVwiIG1pbj1cIiR7U09MQVJfU1BFQy5taW5CYXR0ZXJ5S3dofVwiIG1heD1cIiR7U09MQVJfU1BFQy5tYXhCYXR0ZXJ5S3dofVwiIHN0ZXA9XCIke1NPTEFSX1NQRUMuc3RlcEJhdHRlcnlLd2h9XCIgdmFsdWU9XCIke3RoaXMuczJCYXR0ZXJ5S3dofVwiIC8+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cInN0ZXAtYnRuXCIgaWQ9XCJzMi1iYXR0LWluY1wiPis8L2J1dHRvbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8ZGl2IHN0eWxlPVwiZm9udC1zaXplOjEycHg7IGNvbG9yOnZhcigtLXRleHQtbXV0ZWQpO1wiPkZvcm11bGE6IEF1dG9ub215ID0gKEJhdHRlcnkga1doIFx1MDBENyAwLjgwIHVzYWJsZSBEb0QpIFx1MDBGNyAke1NPTEFSX1NQRUMuZGFpbHlMb2FkS3dofSBrV2gvZGF5IChUYXJnZXQgXHUyMjY1IDIuMDAgZGF5cyk8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICA8L2Rpdj5cblxuICAgICAgPGRpdiBjbGFzcz1cImtwaS1ncmlkXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJrcGktYm94ICR7Z2VuT2sgPyAnb2snIDogJ2Vycid9XCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1sYWJlbFwiPkRhaWx5IEdlbmVyYXRpb248L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwia3BpLXZhbFwiPiR7ZGFpbHlHZW4udG9GaXhlZCgwKX0ga1doPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1zdWJcIj4ke2dlbk9rID8gJ1x1MjcxMyBNZWV0cyAyNDAga1doL2RheSBsb2FkJyA6ICdcdTI3MTcgQmVsb3cgMjQwIGtXaC9kYXknfTwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1ib3ggJHthdXRvT2sgPyAnb2snIDogJ2Vycid9XCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1sYWJlbFwiPlN0b3JhZ2UgQXV0b25vbXk8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwia3BpLXZhbFwiPiR7YXV0b25vbXlEYXlzLnRvRml4ZWQoMil9IGRheXM8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwia3BpLXN1YlwiPiR7YXV0b09rID8gJ1x1MjcxMyBNZWV0cyAyLjAwLWRheSBiYWNrdXAnIDogJ1x1MjcxNyBCZWxvdyAyLjAwIGRheXMnfTwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1ib3ggJHtjb3N0TGVhbiA/ICdvaycgOiAnd2Fybid9XCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1sYWJlbFwiPkVxdWlwbWVudCBDYXBpdGFsIENvc3Q8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwia3BpLXZhbFwiPiR7Zm10TW9uZXkoY2FwaXRhbENvc3QpfTwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJrcGktc3ViXCI+JHtjb3N0TGVhbiA/ICdcdTI3MTMgTGVhbiBidWRnZXQgKFx1MjI2NCAkMzYwayknIDogJ1x1MjZBMCBPdmVyc2l6ZWQgXHUyMDE0IHJhaXNlcyBTdGF0aW9uIDQgY29zdCd9PC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+XG5cbiAgICAgICR7ZmJIdG1sfVxuXG4gICAgICA8ZGl2IGNsYXNzPVwiY29uc29sZS1mb290ZXJcIj5cbiAgICAgICAgPHNwYW4gc3R5bGU9XCJmb250LXNpemU6MTJweDsgY29sb3I6dmFyKC0tdGV4dC1tdXRlZCk7XCI+T3B0aW1hbCBzaXppbmcgKDYwIGtXIC8gNjAwIGtXaCA9ICQzNDIsMDAwKSBlYXJucyArMTUgdENPMmUgJiBrZWVwcyBTdGF0aW9uIDQgbGVhbi48L3NwYW4+XG4gICAgICAgIDxidXR0b24gY2xhc3M9XCJidG4gYnRuLXByaW1hcnlcIiBpZD1cInMyLWxvY2stYnRuXCIgdHlwZT1cImJ1dHRvblwiPkxvY2sgTWljcm9ncmlkIFNwZWM8L2J1dHRvbj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG5cbiAgICBjb25zdCBiaW5kU29sYXIgPSAodmFsOiBudW1iZXIpID0+IHtcbiAgICAgIHRoaXMuczJTb2xhckt3ID0gTWF0aC5tYXgoU09MQVJfU1BFQy5taW5Tb2xhckt3LCBNYXRoLm1pbihTT0xBUl9TUEVDLm1heFNvbGFyS3csIHZhbCkpO1xuICAgICAgdGhpcy5zMkZlZWRiYWNrID0gbnVsbDtcbiAgICAgIHRoaXMucmVuZGVyU3RhdGlvbjIoKTtcbiAgICB9O1xuICAgIGNvbnN0IGJpbmRCYXR0ID0gKHZhbDogbnVtYmVyKSA9PiB7XG4gICAgICB0aGlzLnMyQmF0dGVyeUt3aCA9IE1hdGgubWF4KFxuICAgICAgICBTT0xBUl9TUEVDLm1pbkJhdHRlcnlLd2gsXG4gICAgICAgIE1hdGgubWluKFNPTEFSX1NQRUMubWF4QmF0dGVyeUt3aCwgdmFsKVxuICAgICAgKTtcbiAgICAgIHRoaXMuczJGZWVkYmFjayA9IG51bGw7XG4gICAgICB0aGlzLnJlbmRlclN0YXRpb24yKCk7XG4gICAgfTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzMi1zb2xhci1kZWMnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kTWdyLnBsYXlDbGljaygpO1xuICAgICAgYmluZFNvbGFyKHRoaXMuczJTb2xhckt3IC0gU09MQVJfU1BFQy5zdGVwU29sYXJLdyk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3MyLXNvbGFyLWluYycpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmRNZ3IucGxheUNsaWNrKCk7XG4gICAgICBiaW5kU29sYXIodGhpcy5zMlNvbGFyS3cgKyBTT0xBUl9TUEVDLnN0ZXBTb2xhckt3KTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnczItc29sYXItcmFuZ2UnKT8uYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoZSkgPT4ge1xuICAgICAgYmluZFNvbGFyKE51bWJlcigoZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudCkudmFsdWUpKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzMi1iYXR0LWRlYycpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmRNZ3IucGxheUNsaWNrKCk7XG4gICAgICBiaW5kQmF0dCh0aGlzLnMyQmF0dGVyeUt3aCAtIFNPTEFSX1NQRUMuc3RlcEJhdHRlcnlLd2gpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzMi1iYXR0LWluYycpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmRNZ3IucGxheUNsaWNrKCk7XG4gICAgICBiaW5kQmF0dCh0aGlzLnMyQmF0dGVyeUt3aCArIFNPTEFSX1NQRUMuc3RlcEJhdHRlcnlLd2gpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzMi1iYXR0LXJhbmdlJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKGUpID0+IHtcbiAgICAgIGJpbmRCYXR0KE51bWJlcigoZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudCkudmFsdWUpKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzMi1sb2NrLWJ0bicpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGlmICghZ2VuT2sgfHwgIWF1dG9Paykge1xuICAgICAgICB0aGlzLnNvdW5kTWdyLnBsYXlFcnJvcigpO1xuICAgICAgICB0aGlzLm1pc3Npb24uYXBwbHlQZW5hbHR5KDEwXzAwMCwgNiwgJ1VuZGVyc2l6ZWQgbWljcm9ncmlkIHNwZWMnKTtcbiAgICAgICAgdGhpcy5zMkZlZWRiYWNrID0ge1xuICAgICAgICAgIGtpbmQ6ICdiYWQnLFxuICAgICAgICAgIHRleHQ6IGBTcGVjIFJlamVjdGVkICgtJDEwLDAwMCBSZWRlc2lnbiBGZWUsIC02IHRDTzJlKS4gJHtcbiAgICAgICAgICAgICFnZW5PayA/ICdJbmNyZWFzZSBTb2xhciBrVyBzbyBEYWlseSBHZW4gXHUyMjY1IDI0MCBrV2guICcgOiAnJ1xuICAgICAgICAgIH0keyFhdXRvT2sgPyAnSW5jcmVhc2UgQmF0dGVyeSBrV2ggc28gQXV0b25vbXkgXHUyMjY1IDIuMDAgZGF5cy4nIDogJyd9YCxcbiAgICAgICAgfTtcbiAgICAgICAgdGhpcy5yZW5kZXJTdGF0aW9uMigpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB0aGlzLnNvdW5kTWdyLnBsYXlWZXJpZnkoKTtcbiAgICAgIHRoaXMubWlzc2lvbi5jb21wbGV0ZVN0YXRpb24yKFxuICAgICAgICB7XG4gICAgICAgICAgc29sYXJLdzogdGhpcy5zMlNvbGFyS3csXG4gICAgICAgICAgYmF0dGVyeUt3aDogdGhpcy5zMkJhdHRlcnlLd2gsXG4gICAgICAgICAgZGFpbHlHZW5lcmF0aW9uS3doOiBNYXRoLnJvdW5kKGRhaWx5R2VuKSxcbiAgICAgICAgICBhdXRvbm9teURheXMsXG4gICAgICAgICAgbWljcm9ncmlkQ29zdDogY2FwaXRhbENvc3QsXG4gICAgICAgIH0sXG4gICAgICAgIGNvc3RMZWFuXG4gICAgICApO1xuICAgICAgdGhpcy5yZW5kZXJTdGF0aW9uMigpO1xuICAgIH0pO1xuICB9XG5cbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICAvLyBTVEFUSU9OIDM6IENPTU1VTklUWSBTVVJWRVkgVkVSSUZJQ0FUSU9OIChTVEFUSVNUSUNTKVxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIHByaXZhdGUgcmVuZGVyU3RhdGlvbjMoKTogdm9pZCB7XG4gICAgY29uc3QgY29tcGxldGVkID0gdGhpcy5taXNzaW9uLmlzU3RhdGlvbkNvbXBsZXRlZCgzKTtcbiAgICBpZiAoY29tcGxldGVkICYmIHRoaXMubWlzc2lvbi5zbmFwc2hvdC5zdGF0aW9uMykge1xuICAgICAgY29uc3Qgb3V0ID0gdGhpcy5taXNzaW9uLnNuYXBzaG90LnN0YXRpb24zO1xuICAgICAgdGhpcy5jb25zb2xlQm9keS5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJmZWVkYmFjay1ib3ggZ29vZFwiPlxuICAgICAgICAgIDxzdHJvbmc+U3RhdGlvbiAzIFZlcmlmaWVkITwvc3Ryb25nPiBXZWlnaHRlZCBjb21tdW5pdHkgZGVtYW5kIGFuZCBjb25zZXJ2YXRpdmUgdXRpbGl6YXRpb24gZm9yZWNhc3QgbG9ja2VkLlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1ncmlkXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1ib3ggb2tcIj48ZGl2IGNsYXNzPVwia3BpLWxhYmVsXCI+V2VpZ2h0ZWQgRGVtYW5kPC9kaXY+PGRpdiBjbGFzcz1cImtwaS12YWxcIj4ke291dC53ZWlnaHRlZERlbWFuZFBjdH0lPC9kaXY+PGRpdiBjbGFzcz1cImtwaS1zdWJcIj5cdTAwQjE0LjklIE1hcmdpbiBvZiBFcnJvcjwvZGl2PjwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJrcGktYm94IG9rXCI+PGRpdiBjbGFzcz1cImtwaS1sYWJlbFwiPkNvbnNlcnZhdGl2ZSBVdGlsaXphdGlvbjwvZGl2PjxkaXYgY2xhc3M9XCJrcGktdmFsXCI+JHtvdXQuY29uc2VydmF0aXZlVXRpbGl6YXRpb25QY3R9JTwvZGl2PjxkaXYgY2xhc3M9XCJrcGktc3ViXCI+TG93ZXItYm91bmQgZm9yZWNhc3Q8L2Rpdj48L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwia3BpLWJveCBva1wiPjxkaXYgY2xhc3M9XCJrcGktbGFiZWxcIj5Qcm9qZWN0ZWQgQmFzZSBSZXZlbnVlPC9kaXY+PGRpdiBjbGFzcz1cImtwaS12YWxcIj4ke2ZtdE1vbmV5KG91dC5hbm51YWxCYXNlUmV2ZW51ZSl9L3lyPC9kaXY+PGRpdiBjbGFzcz1cImtwaS1zdWJcIj5QYXNzZWQgdG8gU3RhdGlvbiA0PC9kaXY+PC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiY29uc29sZS1mb290ZXJcIj5cbiAgICAgICAgICA8c3BhbiBzdHlsZT1cImNvbG9yOnZhcigtLXRleHQtbXV0ZWQpOyBmb250LXNpemU6MTNweDtcIj5SZWFkeSBmb3IgNS1ZZWFyIEJyZWFrLUV2ZW4gQnVkZ2V0Ljwvc3Bhbj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuIGJ0bi1wcmltYXJ5XCIgaWQ9XCJzMy1uZXh0LWJ0blwiIHR5cGU9XCJidXR0b25cIj5Qcm9jZWVkIHRvIFN0YXRpb24gNCBcdTIxOTI8L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICBgO1xuICAgICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3MzLW5leHQtYnRuJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLnNvdW5kTWdyLnBsYXlPcGVuKCk7XG4gICAgICAgIHRoaXMubWlzc2lvbi5mb2N1c1N0YXRpb24oNCk7XG4gICAgICB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBkaXN0cmljdFJvd3MgPSBTVVJWRVlfU1BFQy5kaXN0cmljdHNcbiAgICAgIC5tYXAoXG4gICAgICAgIChkKSA9PiBgXG4gICAgICAgIDxkaXYgc3R5bGU9XCJtYXJnaW4tYm90dG9tOjEwcHg7XCI+XG4gICAgICAgICAgPGRpdiBzdHlsZT1cImRpc3BsYXk6ZmxleDsganVzdGlmeS1jb250ZW50OnNwYWNlLWJldHdlZW47IGZvbnQtc2l6ZToxM3B4OyBtYXJnaW4tYm90dG9tOjRweDtcIj5cbiAgICAgICAgICAgIDxzcGFuPjxzdHJvbmc+JHtkLm5hbWV9PC9zdHJvbmc+ICgke2QucG9wU2hhcmVQY3R9JSBvZiBUb3duIFBvcCk8L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBzdHlsZT1cImZvbnQtZmFtaWx5OnZhcigtLWZvbnQtbW9ubyk7IGNvbG9yOnZhcigtLWN5YW4pO1wiPiR7ZC55ZXNDb3VudH0vJHtkLnN1cnZleWVkfSBZRVMgKCR7ZC55ZXNQY3R9JSk8L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJhci10cmFja1wiPjxkaXYgY2xhc3M9XCJiYXItZmlsbFwiIHN0eWxlPVwid2lkdGg6JHtkLnllc1BjdH0lOyBiYWNrZ3JvdW5kOmxpbmVhci1ncmFkaWVudCg5MGRlZywjMDZiNmQ0LCMxMGI5ODEpO1wiPjwvZGl2PjwvZGl2PlxuICAgICAgICA8L2Rpdj5gXG4gICAgICApXG4gICAgICAuam9pbignJyk7XG5cbiAgICBjb25zdCBiaWFzSHRtbCA9IFNVUlZFWV9TUEVDLmJpYXNPcHRpb25zXG4gICAgICAubWFwKFxuICAgICAgICAob3B0LCBpKSA9PlxuICAgICAgICAgIGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImNob2ljZS1idG4gJHtcbiAgICAgICAgICAgIHRoaXMuczNCaWFzSWR4ID09PSBpID8gJ3NlbGVjdGVkJyA6ICcnXG4gICAgICAgICAgfVwiIGRhdGEtYmlhcz1cIiR7aX1cIj4ke29wdH08L2J1dHRvbj5gXG4gICAgICApXG4gICAgICAuam9pbignJyk7XG5cbiAgICBjb25zdCB3ZWlnaHRlZEh0bWwgPSBTVVJWRVlfU1BFQy53ZWlnaHRlZE9wdGlvbnNcbiAgICAgIC5tYXAoXG4gICAgICAgICh2YWwpID0+XG4gICAgICAgICAgYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiY2hvaWNlLWJ0biAke1xuICAgICAgICAgICAgdGhpcy5zM1dlaWdodGVkID09PSB2YWwgPyAnc2VsZWN0ZWQnIDogJydcbiAgICAgICAgICB9XCIgc3R5bGU9XCJ0ZXh0LWFsaWduOmNlbnRlcjsgZm9udC1mYW1pbHk6dmFyKC0tZm9udC1tb25vKTsgZm9udC13ZWlnaHQ6NzAwO1wiIGRhdGEtdz1cIiR7dmFsfVwiPiR7dmFsLnRvRml4ZWQoMSl9JTwvYnV0dG9uPmBcbiAgICAgIClcbiAgICAgIC5qb2luKCcnKTtcblxuICAgIGNvbnN0IGNvbnNIdG1sID0gU1VSVkVZX1NQRUMuY29uc2VydmF0aXZlT3B0aW9uc1xuICAgICAgLm1hcChcbiAgICAgICAgKHZhbCkgPT5cbiAgICAgICAgICBgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJjaG9pY2UtYnRuICR7XG4gICAgICAgICAgICB0aGlzLnMzQ29uc2VydmF0aXZlID09PSB2YWwgPyAnc2VsZWN0ZWQnIDogJydcbiAgICAgICAgICB9XCIgc3R5bGU9XCJ0ZXh0LWFsaWduOmNlbnRlcjsgZm9udC1mYW1pbHk6dmFyKC0tZm9udC1tb25vKTsgZm9udC13ZWlnaHQ6NzAwO1wiIGRhdGEtYz1cIiR7dmFsfVwiPiR7dmFsfSU8L2J1dHRvbj5gXG4gICAgICApXG4gICAgICAuam9pbignJyk7XG5cbiAgICBjb25zdCBmYkh0bWwgPSB0aGlzLnMzRmVlZGJhY2tcbiAgICAgID8gYDxkaXYgY2xhc3M9XCJmZWVkYmFjay1ib3ggJHt0aGlzLnMzRmVlZGJhY2sua2luZH1cIj4ke3RoaXMuczNGZWVkYmFjay50ZXh0fTwvZGl2PmBcbiAgICAgIDogJyc7XG5cbiAgICB0aGlzLmNvbnNvbGVCb2R5LmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJzdWItY2FyZFwiPlxuICAgICAgICA8aDM+UmVzaWRlbnQgRGVtYW5kIFN1cnZleSAobiA9ICR7U1VSVkVZX1NQRUMudG90YWxTYW1wbGV9LCBNYXJnaW4gb2YgRXJyb3IgXHUwMEIxJHtTVVJWRVlfU1BFQy5tYXJnaW5PZkVycm9yUGN0fSUpPC9oMz5cbiAgICAgICAgJHtkaXN0cmljdFJvd3N9XG4gICAgICAgIDxkaXYgY2xhc3M9XCJxdW90ZS1ib3hcIiBzdHlsZT1cIm1hcmdpbi1ib3R0b206MDsgZm9udC1zaXplOjEzcHg7XCI+XG4gICAgICAgICAgPHN0cm9uZz5GbGFnZ2VkIERyYWZ0IENsYWltOjwvc3Ryb25nPiBcIjI3MCBvZiA0MDAgcmVzcG9uZGVudHMgKDY3LjUlKSBzYWlkIFlFUyBcdTIwMTQgYW5kIHNpbmNlIERpc3RyaWN0IEEgcmVhY2hlZCA4MCUsIHdlIHNob3VsZCBidWRnZXQgZm9yIDgwJSB1dGlsaXphdGlvbi5cIlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuXG4gICAgICA8ZGl2IGNsYXNzPVwic3ViLWNhcmRcIj5cbiAgICAgICAgPGgzPjEuIElkZW50aWZ5IHRoZSBTYW1wbGluZyBFcnJvciBpbiB0aGUgUmF3IDY3LjUlIEF2ZXJhZ2U8L2gzPlxuICAgICAgICA8ZGl2IGNsYXNzPVwiY2hvaWNlLWdyaWRcIj4ke2JpYXNIdG1sfTwvZGl2PlxuICAgICAgPC9kaXY+XG5cbiAgICAgIDxkaXYgY2xhc3M9XCJzdWItY2FyZFwiPlxuICAgICAgICA8aDM+Mi4gQ2FsY3VsYXRlIFBvcHVsYXRpb24tV2VpZ2h0ZWQgRGVtYW5kOiAoNjAlIFx1MDBENyA4MCUpICsgKDQwJSBcdTAwRDcgNjAlKTwvaDM+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJjaG9pY2UtZ3JpZFwiIHN0eWxlPVwiZ3JpZC10ZW1wbGF0ZS1jb2x1bW5zOnJlcGVhdCg0LDFmcik7XCI+JHt3ZWlnaHRlZEh0bWx9PC9kaXY+XG4gICAgICA8L2Rpdj5cblxuICAgICAgPGRpdiBjbGFzcz1cInN1Yi1jYXJkXCI+XG4gICAgICAgIDxoMz4zLiBMb2NrIENvbnNlcnZhdGl2ZSBVdGlsaXphdGlvbiBGbG9vciAoV2VpZ2h0ZWQgRGVtYW5kIFx1MjIxMiA1JSBNYXJnaW4gb2YgRXJyb3IpPC9oMz5cbiAgICAgICAgPGRpdiBjbGFzcz1cImNob2ljZS1ncmlkXCIgc3R5bGU9XCJncmlkLXRlbXBsYXRlLWNvbHVtbnM6cmVwZWF0KDQsMWZyKTtcIj4ke2NvbnNIdG1sfTwvZGl2PlxuICAgICAgPC9kaXY+XG5cbiAgICAgICR7ZmJIdG1sfVxuXG4gICAgICA8ZGl2IGNsYXNzPVwiY29uc29sZS1mb290ZXJcIj5cbiAgICAgICAgPHNwYW4gc3R5bGU9XCJmb250LXNpemU6MTJweDsgY29sb3I6dmFyKC0tdGV4dC1tdXRlZCk7XCI+RXJyb3JzIGluY3VyIC0kMTAsMDAwIHBvbGxpbmcgcmUtYXVkaXQgJiAtNSB0Q08yZS48L3NwYW4+XG4gICAgICAgIDxidXR0b24gY2xhc3M9XCJidG4gYnRuLXByaW1hcnlcIiBpZD1cInMzLXZlcmlmeS1idG5cIiB0eXBlPVwiYnV0dG9uXCI+VmVyaWZ5IFN1cnZleSBGb3JlY2FzdDwvYnV0dG9uPlxuICAgICAgPC9kaXY+XG4gICAgYDtcblxuICAgIHRoaXMuY29uc29sZUJvZHkucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLWJpYXNdJykuZm9yRWFjaCgoYikgPT4ge1xuICAgICAgYi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5zb3VuZE1nci5wbGF5Q2xpY2soKTtcbiAgICAgICAgdGhpcy5zM0JpYXNJZHggPSBOdW1iZXIoYi5kYXRhc2V0LmJpYXMpO1xuICAgICAgICB0aGlzLnJlbmRlclN0YXRpb24zKCk7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgICB0aGlzLmNvbnNvbGVCb2R5LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdbZGF0YS13XScpLmZvckVhY2goKGIpID0+IHtcbiAgICAgIGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuc291bmRNZ3IucGxheUNsaWNrKCk7XG4gICAgICAgIHRoaXMuczNXZWlnaHRlZCA9IE51bWJlcihiLmRhdGFzZXQudyk7XG4gICAgICAgIHRoaXMucmVuZGVyU3RhdGlvbjMoKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuICAgIHRoaXMuY29uc29sZUJvZHkucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLWNdJykuZm9yRWFjaCgoYikgPT4ge1xuICAgICAgYi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5zb3VuZE1nci5wbGF5Q2xpY2soKTtcbiAgICAgICAgdGhpcy5zM0NvbnNlcnZhdGl2ZSA9IE51bWJlcihiLmRhdGFzZXQuYyk7XG4gICAgICAgIHRoaXMucmVuZGVyU3RhdGlvbjMoKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3MzLXZlcmlmeS1idG4nKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5zM0JpYXNJZHggPT09IG51bGwgfHwgdGhpcy5zM1dlaWdodGVkID09PSBudWxsIHx8IHRoaXMuczNDb25zZXJ2YXRpdmUgPT09IG51bGwpIHtcbiAgICAgICAgdGhpcy5zM0ZlZWRiYWNrID0ge1xuICAgICAgICAgIGtpbmQ6ICdpbmZvJyxcbiAgICAgICAgICB0ZXh0OiAnQ29tcGxldGUgYWxsIHRocmVlIHN0YXRpc3RpY2FsIHZlcmlmaWNhdGlvbiBzdGVwcyBiZWZvcmUgc3VibWl0dGluZy4nLFxuICAgICAgICB9O1xuICAgICAgICB0aGlzLnNvdW5kTWdyLnBsYXlDbGljaygpO1xuICAgICAgICB0aGlzLnJlbmRlclN0YXRpb24zKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgY29uc3QgYmlhc09rID0gdGhpcy5zM0JpYXNJZHggPT09IFNVUlZFWV9TUEVDLmNvcnJlY3RCaWFzSW5kZXg7XG4gICAgICBjb25zdCB3T2sgPSB0aGlzLnMzV2VpZ2h0ZWQgPT09IFNVUlZFWV9TUEVDLmNvcnJlY3RXZWlnaHRlZDtcbiAgICAgIGNvbnN0IGNPayA9IHRoaXMuczNDb25zZXJ2YXRpdmUgPT09IFNVUlZFWV9TUEVDLmNvcnJlY3RDb25zZXJ2YXRpdmU7XG5cbiAgICAgIGlmIChiaWFzT2sgJiYgd09rICYmIGNPaykge1xuICAgICAgICB0aGlzLnNvdW5kTWdyLnBsYXlWZXJpZnkoKTtcbiAgICAgICAgdGhpcy5taXNzaW9uLmNvbXBsZXRlU3RhdGlvbjMoe1xuICAgICAgICAgIHdlaWdodGVkRGVtYW5kUGN0OiA3MixcbiAgICAgICAgICBjb25zZXJ2YXRpdmVVdGlsaXphdGlvblBjdDogNjcsXG4gICAgICAgICAgYW5udWFsQmFzZVJldmVudWU6IFNVUlZFWV9TUEVDLnZlcmlmaWVkQW5udWFsUmV2ZW51ZSxcbiAgICAgICAgfSk7XG4gICAgICAgIHRoaXMucmVuZGVyU3RhdGlvbjMoKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuc291bmRNZ3IucGxheUVycm9yKCk7XG4gICAgICAgIHRoaXMubWlzc2lvbi5hcHBseVBlbmFsdHkoMTBfMDAwLCA1LCAnU3VydmV5IHN0YXRpc3RpY3MgZXJyb3InKTtcbiAgICAgICAgY29uc3QgcGFydHM6IHN0cmluZ1tdID0gW107XG4gICAgICAgIGlmICghYmlhc09rKSBwYXJ0cy5wdXNoKCdDaGVjayBob3cgRGlzdHJpY3QgQiAoMjUwLzQwMCA9IDYyLjUlKSB3YXMgb3ZlcnNhbXBsZWQuJyk7XG4gICAgICAgIGlmICghd09rKSBwYXJ0cy5wdXNoKCdXZWlnaHRlZCBkZW1hbmQ6IDAuNjBcdTAwRDc4MCArIDAuNDBcdTAwRDc2MCA9IDQ4ICsgMjQgPSA3Mi4wJS4nKTtcbiAgICAgICAgaWYgKCFjT2spIHBhcnRzLnB1c2goJ0NvbnNlcnZhdGl2ZSBmbG9vcjogNzIlIFx1MjIxMiA1JSA9IDY3JS4nKTtcbiAgICAgICAgdGhpcy5zM0ZlZWRiYWNrID0ge1xuICAgICAgICAgIGtpbmQ6ICdiYWQnLFxuICAgICAgICAgIHRleHQ6IGBWZXJpZmljYXRpb24gRmFpbGVkICgtJDEwLDAwMCwgLTUgdENPMmUpLiAke3BhcnRzLmpvaW4oJyAnKX1gLFxuICAgICAgICB9O1xuICAgICAgICB0aGlzLnJlbmRlclN0YXRpb24zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIC8vIFNUQVRJT04gNDogNS1ZRUFSIEJSRUFLLUVWRU4gQlVER0VUIChGSU5BTkNJQUwgTElURVJBQ1kpXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgcHJpdmF0ZSByZW5kZXJTdGF0aW9uNCgpOiB2b2lkIHtcbiAgICBjb25zdCBzbmFwID0gdGhpcy5taXNzaW9uLnNuYXBzaG90O1xuICAgIGNvbnN0IGNvbXBsZXRlZCA9IHRoaXMubWlzc2lvbi5pc1N0YXRpb25Db21wbGV0ZWQoNCk7XG4gICAgY29uc3QgbWljcm9ncmlkQ29zdCA9IHNuYXAuc3RhdGlvbjI/Lm1pY3JvZ3JpZENvc3QgPz8gMzQyXzAwMDtcbiAgICBjb25zdCBiYXNlUmV2ZW51ZSA9IHNuYXAuc3RhdGlvbjM/LmFubnVhbEJhc2VSZXZlbnVlID8/IDk2XzAwMDtcblxuICAgIGlmIChjb21wbGV0ZWQgJiYgc25hcC5zdGF0aW9uNCkge1xuICAgICAgY29uc3Qgb3V0ID0gc25hcC5zdGF0aW9uNDtcbiAgICAgIHRoaXMuY29uc29sZUJvZHkuaW5uZXJIVE1MID0gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwiZmVlZGJhY2stYm94IGdvb2RcIj5cbiAgICAgICAgICA8c3Ryb25nPlN0YXRpb24gNCBWZXJpZmllZCE8L3N0cm9uZz4gQ2VydGlmaWVkIDUtWWVhciBCcmVhay1FdmVuIEZpbmFuY2lhbCBQbGFuIGxvY2tlZCBcdTIwMTQgZGVidC1mcmVlIGJ5IFllYXIgNS5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJrcGktZ3JpZFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJrcGktYm94IG9rXCI+PGRpdiBjbGFzcz1cImtwaS1sYWJlbFwiPlJlc2VydmUgQWxsb2NhdGVkPC9kaXY+PGRpdiBjbGFzcz1cImtwaS12YWxcIj4ke2ZtdE1vbmV5KG91dC5yZXNlcnZlQWxsb2NhdGVkKX08L2Rpdj48L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwia3BpLWJveCBva1wiPjxkaXYgY2xhc3M9XCJrcGktbGFiZWxcIj5ZZWFyLTUgQ3VtdWxhdGl2ZSBOZXQ8L2Rpdj48ZGl2IGNsYXNzPVwia3BpLXZhbFwiPiR7Zm10TW9uZXkob3V0LnllYXI1TmV0Q2FzaCl9PC9kaXY+PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1ib3ggb2tcIj48ZGl2IGNsYXNzPVwia3BpLWxhYmVsXCI+WWVhci01IERlYnQgUmVtYWluaW5nPC9kaXY+PGRpdiBjbGFzcz1cImtwaS12YWxcIj4kMDwvZGl2PjxkaXYgY2xhc3M9XCJrcGktc3ViXCI+MTAwJSBEZWJ0LUZyZWUgTGF1bmNoPC9kaXY+PC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiY29uc29sZS1mb290ZXJcIj5cbiAgICAgICAgICA8c3BhbiBzdHlsZT1cImNvbG9yOnZhcigtLXRleHQtbXV0ZWQpOyBmb250LXNpemU6MTNweDtcIj5SZWFkeSBmb3IgRmluYWwgRXhlY3V0aXZlIExhdW5jaCBNZW1vLjwvc3Bhbj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuIGJ0bi1wcmltYXJ5XCIgaWQ9XCJzNC1uZXh0LWJ0blwiIHR5cGU9XCJidXR0b25cIj5Qcm9jZWVkIHRvIFN0YXRpb24gNSBcdTIxOTI8L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICBgO1xuICAgICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3M0LW5leHQtYnRuJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLnNvdW5kTWdyLnBsYXlPcGVuKCk7XG4gICAgICAgIHRoaXMubWlzc2lvbi5mb2N1c1N0YXRpb24oNSk7XG4gICAgICB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBtYXhSZXNlcnZlID0gTWF0aC5tYXgoMCwgTWF0aC5mbG9vcihzbmFwLmZ1bmRzIC8gMTBfMDAwKSAqIDEwXzAwMCk7XG4gICAgaWYgKHRoaXMuczRSZXNlcnZlID4gbWF4UmVzZXJ2ZSkgdGhpcy5zNFJlc2VydmUgPSBtYXhSZXNlcnZlO1xuXG4gICAgY29uc3QgZmVlT2JqID0gQlVER0VUX1NQRUMuZmVlVGllcnMuZmluZCgoZikgPT4gZi5pZCA9PT0gdGhpcy5zNEZlZVRpZXIpITtcbiAgICBjb25zdCBvbU9iaiA9IEJVREdFVF9TUEVDLm9tUHJvZ3JhbXMuZmluZCgobykgPT4gby5pZCA9PT0gdGhpcy5zNE9tUHJvZ3JhbSkhO1xuXG4gICAgY29uc3QgdXBmcm9udENhcGl0YWwgPSBtaWNyb2dyaWRDb3N0ICsgb21PYmouc2V0dXBDb3N0O1xuICAgIGNvbnN0IHVwZnJvbnRGdW5kaW5nID0gQlVER0VUX1NQRUMuc3RhdGVDbGVhbkdyYW50ICsgdGhpcy5zNFJlc2VydmUgKyB0aGlzLnM0Qm9uZDtcbiAgICBjb25zdCB5ZWFyME5ldCA9IHVwZnJvbnRGdW5kaW5nIC0gdXBmcm9udENhcGl0YWw7XG5cbiAgICBjb25zdCBhbm51YWxSZXYgPSBiYXNlUmV2ZW51ZSArIGZlZU9iai5hbm51YWxCb251cztcbiAgICBjb25zdCBhbm51YWxPbSA9IG9tT2JqLmFubnVhbE9tO1xuICAgIGNvbnN0IGFubnVhbEJvbmRQYXkgPSBNYXRoLnJvdW5kKCh0aGlzLnM0Qm9uZCAqIEJVREdFVF9TUEVDLmJvbmRJbnRlcmVzdE11bHRpcGxpZXIpIC8gNSk7XG5cbiAgICBjb25zdCByb3dzOiB7IHllYXI6IHN0cmluZzsgcmV2OiBudW1iZXI7IGV4cDogbnVtYmVyOyBuZXQ6IG51bWJlcjsgY3VtOiBudW1iZXIgfVtdID0gW107XG4gICAgbGV0IGN1bSA9IHllYXIwTmV0O1xuICAgIHJvd3MucHVzaCh7XG4gICAgICB5ZWFyOiAnWXIgMCAoQnVpbGQpJyxcbiAgICAgIHJldjogdXBmcm9udEZ1bmRpbmcsXG4gICAgICBleHA6IHVwZnJvbnRDYXBpdGFsLFxuICAgICAgbmV0OiB5ZWFyME5ldCxcbiAgICAgIGN1bSxcbiAgICB9KTtcbiAgICBmb3IgKGxldCB5ID0gMTsgeSA8PSA1OyB5KyspIHtcbiAgICAgIGNvbnN0IGV4dHJhUmVwYWlyID0geSA9PT0gNCA/IG9tT2JqLnllYXI0UGVuYWx0eSA6IDA7XG4gICAgICBjb25zdCBleHAgPSBhbm51YWxPbSArIGFubnVhbEJvbmRQYXkgKyBleHRyYVJlcGFpcjtcbiAgICAgIGNvbnN0IG5ldCA9IGFubnVhbFJldiAtIGV4cDtcbiAgICAgIGN1bSArPSBuZXQ7XG4gICAgICByb3dzLnB1c2goeyB5ZWFyOiBgWWVhciAke3l9YCwgcmV2OiBhbm51YWxSZXYsIGV4cCwgbmV0LCBjdW0gfSk7XG4gICAgfVxuXG4gICAgY29uc3QgeTBPayA9IHllYXIwTmV0ID49IDA7XG4gICAgY29uc3QgeTVPayA9IGN1bSA+PSAwO1xuICAgIGNvbnN0IGNhbkNlcnRpZnkgPSB5ME9rICYmIHk1T2s7XG5cbiAgICBjb25zdCBmZWVCdG5zID0gQlVER0VUX1NQRUMuZmVlVGllcnNcbiAgICAgIC5tYXAoXG4gICAgICAgIChmKSA9PlxuICAgICAgICAgIGA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImNob2ljZS1idG4gJHtcbiAgICAgICAgICAgIHRoaXMuczRGZWVUaWVyID09PSBmLmlkID8gJ3NlbGVjdGVkJyA6ICcnXG4gICAgICAgICAgfVwiIGRhdGEtZmVlPVwiJHtmLmlkfVwiPjxzdHJvbmc+JHtmLmxhYmVsfTwvc3Ryb25nPjxkaXYgc3R5bGU9XCJmb250LXNpemU6MTJweDsgY29sb3I6dmFyKC0tdGV4dC1tdXRlZCk7XCI+JHtmLm5vdGV9PC9kaXY+PC9idXR0b24+YFxuICAgICAgKVxuICAgICAgLmpvaW4oJycpO1xuXG4gICAgY29uc3Qgb21CdG5zID0gQlVER0VUX1NQRUMub21Qcm9ncmFtc1xuICAgICAgLm1hcChcbiAgICAgICAgKG8pID0+XG4gICAgICAgICAgYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiY2hvaWNlLWJ0biAke1xuICAgICAgICAgICAgdGhpcy5zNE9tUHJvZ3JhbSA9PT0gby5pZCA/ICdzZWxlY3RlZCcgOiAnJ1xuICAgICAgICAgIH1cIiBkYXRhLW9tPVwiJHtvLmlkfVwiPjxzdHJvbmc+JHtvLmxhYmVsfTwvc3Ryb25nPjxkaXYgc3R5bGU9XCJmb250LXNpemU6MTJweDsgY29sb3I6dmFyKC0tdGV4dC1tdXRlZCk7XCI+JHtvLm5vdGV9PC9kaXY+PC9idXR0b24+YFxuICAgICAgKVxuICAgICAgLmpvaW4oJycpO1xuXG4gICAgY29uc3QgbGVkZ2VySHRtbCA9IHJvd3NcbiAgICAgIC5tYXAoXG4gICAgICAgIChyKSA9PiBgXG4gICAgICAgIDx0cj5cbiAgICAgICAgICA8dGQ+JHtyLnllYXJ9PC90ZD5cbiAgICAgICAgICA8dGQgc3R5bGU9XCJjb2xvcjojNmVlN2I3O1wiPiR7Zm10TW9uZXkoci5yZXYpfTwvdGQ+XG4gICAgICAgICAgPHRkIHN0eWxlPVwiY29sb3I6I2ZkYTRhZjtcIj4ke2ZtdE1vbmV5KHIuZXhwKX08L3RkPlxuICAgICAgICAgIDx0ZCBzdHlsZT1cImNvbG9yOiR7ci5uZXQgPj0gMCA/ICcjNmVlN2I3JyA6ICcjZmRhNGFmJ307XCI+JHtmbXRNb25leShyLm5ldCl9PC90ZD5cbiAgICAgICAgICA8dGQgc3R5bGU9XCJmb250LXdlaWdodDo3MDA7IGNvbG9yOiR7ci5jdW0gPj0gMCA/ICcjMjJkM2VlJyA6ICcjZjQzZjVlJ307XCI+JHtmbXRNb25leShyLmN1bSl9PC90ZD5cbiAgICAgICAgPC90cj5gXG4gICAgICApXG4gICAgICAuam9pbignJyk7XG5cbiAgICBjb25zdCBmYkh0bWwgPSB0aGlzLnM0RmVlZGJhY2tcbiAgICAgID8gYDxkaXYgY2xhc3M9XCJmZWVkYmFjay1ib3ggJHt0aGlzLnM0RmVlZGJhY2sua2luZH1cIj4ke3RoaXMuczRGZWVkYmFjay50ZXh0fTwvZGl2PmBcbiAgICAgIDogJyc7XG5cbiAgICB0aGlzLmNvbnNvbGVCb2R5LmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJoYW5kb2ZmLXN0cmlwXCI+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiaGFuZG9mZi1pdGVtXCI+RnJvbSBTdC4gMiBcdTIxOTIgTWljcm9ncmlkIENvc3Q6IDxzdHJvbmc+JHtmbXRNb25leShtaWNyb2dyaWRDb3N0KX08L3N0cm9uZz48L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiaGFuZG9mZi1pdGVtXCI+XHUyMDIyIEZyb20gU3QuIDMgXHUyMTkyIEJhc2UgUmV2ZW51ZTogPHN0cm9uZz4ke2ZtdE1vbmV5KGJhc2VSZXZlbnVlKX0veXI8L3N0cm9uZz48L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiaGFuZG9mZi1pdGVtXCI+XHUyMDIyIFN0YXRlIENsZWFuIEdyYW50OiA8c3Ryb25nPiR7Zm10TW9uZXkoQlVER0VUX1NQRUMuc3RhdGVDbGVhbkdyYW50KX08L3N0cm9uZz48L3NwYW4+XG4gICAgICA8L2Rpdj5cblxuICAgICAgPGRpdiBjbGFzcz1cInN1Yi1jYXJkXCI+XG4gICAgICAgIDxoMz5VcGZyb250IEZpbmFuY2luZyAmIDUtWWVhciBPcGVyYXRpbmcgTGV2ZXJzPC9oMz5cbiAgICAgICAgPGRpdiBjbGFzcz1cInNsaWRlci1yb3dcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwic2xpZGVyLWhlYWRcIj5cbiAgICAgICAgICAgIDxzcGFuPjxzdHJvbmc+Q2l2aWMgUmVzZXJ2ZSBBbGxvY2F0aW9uPC9zdHJvbmc+IChBdmFpbGFibGU6ICR7Zm10TW9uZXkoc25hcC5mdW5kcyl9KTwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIHN0eWxlPVwiZm9udC1mYW1pbHk6dmFyKC0tZm9udC1tb25vKTsgY29sb3I6dmFyKC0tY3lhbik7IGZvbnQtd2VpZ2h0OjcwMDtcIj4ke2ZtdE1vbmV5KHRoaXMuczRSZXNlcnZlKX08L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cInNsaWRlci1jb250cm9sc1wiPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJzdGVwLWJ0blwiIGlkPVwiczQtcmVzLWRlY1wiPi08L2J1dHRvbj5cbiAgICAgICAgICAgIDxpbnB1dCB0eXBlPVwicmFuZ2VcIiBpZD1cInM0LXJlcy1yYW5nZVwiIG1pbj1cIjBcIiBtYXg9XCIke21heFJlc2VydmV9XCIgc3RlcD1cIjEwMDAwXCIgdmFsdWU9XCIke3RoaXMuczRSZXNlcnZlfVwiIC8+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cInN0ZXAtYnRuXCIgaWQ9XCJzNC1yZXMtaW5jXCI+KzwvYnV0dG9uPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cblxuICAgICAgICA8ZGl2IGNsYXNzPVwic2xpZGVyLXJvd1wiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzbGlkZXItaGVhZFwiPlxuICAgICAgICAgICAgPHNwYW4+PHN0cm9uZz41LVlyIEdyZWVuIE11bmljaXBhbCBCb25kPC9zdHJvbmc+IChSZXBhaWQgYnkgWXIgNTogJHtmbXRNb25leShhbm51YWxCb25kUGF5KX0veXIpPC9zcGFuPlxuICAgICAgICAgICAgPHNwYW4gc3R5bGU9XCJmb250LWZhbWlseTp2YXIoLS1mb250LW1vbm8pOyBjb2xvcjp2YXIoLS1hbWJlcik7IGZvbnQtd2VpZ2h0OjcwMDtcIj4ke2ZtdE1vbmV5KHRoaXMuczRCb25kKX08L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cInNsaWRlci1jb250cm9sc1wiPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJzdGVwLWJ0blwiIGlkPVwiczQtYm9uZC1kZWNcIj4tPC9idXR0b24+XG4gICAgICAgICAgICA8aW5wdXQgdHlwZT1cInJhbmdlXCIgaWQ9XCJzNC1ib25kLXJhbmdlXCIgbWluPVwiMFwiIG1heD1cIjE4MDAwMFwiIHN0ZXA9XCIxMDAwMFwiIHZhbHVlPVwiJHt0aGlzLnM0Qm9uZH1cIiAvPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJzdGVwLWJ0blwiIGlkPVwiczQtYm9uZC1pbmNcIj4rPC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuXG4gICAgICAgIDxkaXYgc3R5bGU9XCJtYXJnaW4tYm90dG9tOjEwcHg7XCI+XG4gICAgICAgICAgPGRpdiBzdHlsZT1cImZvbnQtc2l6ZToxMnB4OyBmb250LXdlaWdodDo3MDA7IGNvbG9yOnZhcigtLWN5YW4pOyBtYXJnaW4tYm90dG9tOjZweDsgdGV4dC10cmFuc2Zvcm06dXBwZXJjYXNlO1wiPkNvbW11bml0eSBVc2VyIEZlZSBUaWVyPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImNob2ljZS1ncmlkXCI+JHtmZWVCdG5zfTwvZGl2PlxuICAgICAgICA8L2Rpdj5cblxuICAgICAgICA8ZGl2PlxuICAgICAgICAgIDxkaXYgc3R5bGU9XCJmb250LXNpemU6MTJweDsgZm9udC13ZWlnaHQ6NzAwOyBjb2xvcjp2YXIoLS1jeWFuKTsgbWFyZ2luLWJvdHRvbTo2cHg7IHRleHQtdHJhbnNmb3JtOnVwcGVyY2FzZTtcIj5PcGVyYXRpb25zICYgTWFpbnRlbmFuY2UgUHJvZ3JhbTwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJjaG9pY2UtZ3JpZFwiPiR7b21CdG5zfTwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuXG4gICAgICA8ZGl2IGNsYXNzPVwia3BpLWdyaWRcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1ib3ggJHt5ME9rID8gJ29rJyA6ICdlcnInfVwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJrcGktbGFiZWxcIj5ZZWFyLTAgQnVpbGQgQmFsYW5jZTwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJrcGktdmFsXCI+JHtmbXRNb25leSh5ZWFyME5ldCl9PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1zdWJcIj4ke3kwT2sgPyAnXHUyNzEzIEZ1bGx5IGZ1bmRlZCcgOiAnXHUyNzE3IFNob3J0ZmFsbCBcdTIwMTQgcmFpc2UgUmVzZXJ2ZSBvciBCb25kJ308L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJrcGktYm94ICR7eTVPayA/ICdvaycgOiAnZXJyJ31cIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwia3BpLWxhYmVsXCI+WWVhci01IEN1bXVsYXRpdmUgTmV0PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImtwaS12YWxcIj4ke2ZtdE1vbmV5KGN1bSl9PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1zdWJcIj4ke3k1T2sgPyAnXHUyNzEzIEJyZWFrLWV2ZW4gYWNoaWV2ZWQnIDogJ1x1MjcxNyBEZWZpY2l0IGJ5IFllYXIgNSd9PC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwia3BpLWJveCBva1wiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJrcGktbGFiZWxcIj5ZZWFyLTUgRGVidCBSZW1haW5pbmc8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwia3BpLXZhbFwiPiQwPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImtwaS1zdWJcIj41LXlyIGFtb3J0aXplZCBib25kIGNsZWFyZWQ8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICA8L2Rpdj5cblxuICAgICAgPGRpdiBjbGFzcz1cInN1Yi1jYXJkXCIgc3R5bGU9XCJvdmVyZmxvdy14OmF1dG87XCI+XG4gICAgICAgIDxoMz41LVllYXIgQ2FzaCBGbG93IExlZGdlcjwvaDM+XG4gICAgICAgIDx0YWJsZSBjbGFzcz1cImxlZGdlci10YWJsZVwiPlxuICAgICAgICAgIDx0aGVhZD48dHI+PHRoPlBlcmlvZDwvdGg+PHRoPkluZmxvdzwvdGg+PHRoPk91dGZsb3c8L3RoPjx0aD5OZXQgRmxvdzwvdGg+PHRoPkN1bXVsYXRpdmU8L3RoPjwvdHI+PC90aGVhZD5cbiAgICAgICAgICA8dGJvZHk+JHtsZWRnZXJIdG1sfTwvdGJvZHk+XG4gICAgICAgIDwvdGFibGU+XG4gICAgICA8L2Rpdj5cblxuICAgICAgJHtmYkh0bWx9XG5cbiAgICAgIDxkaXYgY2xhc3M9XCJjb25zb2xlLWZvb3RlclwiPlxuICAgICAgICA8c3BhbiBzdHlsZT1cImZvbnQtc2l6ZToxMnB4OyBjb2xvcjp2YXIoLS10ZXh0LW11dGVkKTtcIj5Hb2FsOiBZZWFyLTAgQmFsYW5jZSBcdTIyNjUgJDAgYW5kIFllYXItNSBDdW11bGF0aXZlIE5ldCBcdTIyNjUgJDAsIGRlYnQtZnJlZS48L3NwYW4+XG4gICAgICAgIDxidXR0b24gY2xhc3M9XCJidG4gYnRuLXByaW1hcnlcIiBpZD1cInM0LWNlcnRpZnktYnRuXCIgdHlwZT1cImJ1dHRvblwiPkNlcnRpZnkgNS1ZZWFyIEJ1ZGdldDwvYnV0dG9uPlxuICAgICAgPC9kaXY+XG4gICAgYDtcblxuICAgIGNvbnN0IHNldFJlcyA9ICh2OiBudW1iZXIpID0+IHtcbiAgICAgIHRoaXMuczRSZXNlcnZlID0gTWF0aC5tYXgoMCwgTWF0aC5taW4obWF4UmVzZXJ2ZSwgdikpO1xuICAgICAgdGhpcy5zNEZlZWRiYWNrID0gbnVsbDtcbiAgICAgIHRoaXMucmVuZGVyU3RhdGlvbjQoKTtcbiAgICB9O1xuICAgIGNvbnN0IHNldEJvbmQgPSAodjogbnVtYmVyKSA9PiB7XG4gICAgICB0aGlzLnM0Qm9uZCA9IE1hdGgubWF4KDAsIE1hdGgubWluKDE4MF8wMDAsIHYpKTtcbiAgICAgIHRoaXMuczRGZWVkYmFjayA9IG51bGw7XG4gICAgICB0aGlzLnJlbmRlclN0YXRpb240KCk7XG4gICAgfTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzNC1yZXMtZGVjJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZE1nci5wbGF5Q2xpY2soKTtcbiAgICAgIHNldFJlcyh0aGlzLnM0UmVzZXJ2ZSAtIDEwXzAwMCk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3M0LXJlcy1pbmMnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kTWdyLnBsYXlDbGljaygpO1xuICAgICAgc2V0UmVzKHRoaXMuczRSZXNlcnZlICsgMTBfMDAwKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnczQtcmVzLXJhbmdlJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKGUpID0+IHtcbiAgICAgIHNldFJlcyhOdW1iZXIoKGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQpLnZhbHVlKSk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnczQtYm9uZC1kZWMnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kTWdyLnBsYXlDbGljaygpO1xuICAgICAgc2V0Qm9uZCh0aGlzLnM0Qm9uZCAtIDEwXzAwMCk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3M0LWJvbmQtaW5jJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZE1nci5wbGF5Q2xpY2soKTtcbiAgICAgIHNldEJvbmQodGhpcy5zNEJvbmQgKyAxMF8wMDApO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzNC1ib25kLXJhbmdlJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKGUpID0+IHtcbiAgICAgIHNldEJvbmQoTnVtYmVyKChlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KS52YWx1ZSkpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5jb25zb2xlQm9keS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtZmVlXScpLmZvckVhY2goKGIpID0+IHtcbiAgICAgIGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuc291bmRNZ3IucGxheUNsaWNrKCk7XG4gICAgICAgIHRoaXMuczRGZWVUaWVyID0gYi5kYXRhc2V0LmZlZSBhcyAnbG93JyB8ICdiYWxhbmNlZCcgfCAncHJlbWl1bSc7XG4gICAgICAgIHRoaXMuczRGZWVkYmFjayA9IG51bGw7XG4gICAgICAgIHRoaXMucmVuZGVyU3RhdGlvbjQoKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgdGhpcy5jb25zb2xlQm9keS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtb21dJykuZm9yRWFjaCgoYikgPT4ge1xuICAgICAgYi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5zb3VuZE1nci5wbGF5Q2xpY2soKTtcbiAgICAgICAgdGhpcy5zNE9tUHJvZ3JhbSA9IGIuZGF0YXNldC5vbSBhcyAnc3RhbmRhcmQnIHwgJ3NtYXJ0JyB8ICdkZWZlcnJlZCc7XG4gICAgICAgIHRoaXMuczRGZWVkYmFjayA9IG51bGw7XG4gICAgICAgIHRoaXMucmVuZGVyU3RhdGlvbjQoKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3M0LWNlcnRpZnktYnRuJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgaWYgKCFjYW5DZXJ0aWZ5KSB7XG4gICAgICAgIHRoaXMuc291bmRNZ3IucGxheUVycm9yKCk7XG4gICAgICAgIHRoaXMubWlzc2lvbi5hcHBseVBlbmFsdHkoOF8wMDAsIDQsICdVbmJhbGFuY2VkIDUtWWVhciBCdWRnZXQgc3VibWlzc2lvbicpO1xuICAgICAgICB0aGlzLnM0RmVlZGJhY2sgPSB7XG4gICAgICAgICAga2luZDogJ2JhZCcsXG4gICAgICAgICAgdGV4dDogYEJ1ZGdldCBSZWplY3RlZCAoLSQ4LDAwMCBBZHZpc29yeSBGZWUsIC00IHRDTzJlKS4gJHtcbiAgICAgICAgICAgICF5ME9rID8gJ1llYXItMCBjb25zdHJ1Y3Rpb24gaGFzIGEgZnVuZGluZyBnYXAgXHUyMDE0IGluY3JlYXNlIENpdmljIFJlc2VydmUgb3IgQm9uZC4gJyA6ICcnXG4gICAgICAgICAgfSR7IXk1T2sgPyAnWWVhci01IGN1bXVsYXRpdmUgbmV0IGlzIG5lZ2F0aXZlIFx1MjAxNCByZWR1Y2UgYm9uZCBpbnRlcmVzdCBvciBvcHRpbWl6ZSBPJk0vZmVlcy4nIDogJyd9YCxcbiAgICAgICAgfTtcbiAgICAgICAgdGhpcy5yZW5kZXJTdGF0aW9uNCgpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB0aGlzLnNvdW5kTWdyLnBsYXlWZXJpZnkoKTtcbiAgICAgIHRoaXMubWlzc2lvbi5jb21wbGV0ZVN0YXRpb240KFxuICAgICAgICB7XG4gICAgICAgICAgcmVzZXJ2ZUFsbG9jYXRlZDogdGhpcy5zNFJlc2VydmUsXG4gICAgICAgICAgYm9uZFByaW5jaXBhbDogdGhpcy5zNEJvbmQsXG4gICAgICAgICAgZmVlVGllcklkOiB0aGlzLnM0RmVlVGllcixcbiAgICAgICAgICBvbVByb2dyYW1JZDogdGhpcy5zNE9tUHJvZ3JhbSxcbiAgICAgICAgICB5ZWFyNU5ldENhc2g6IGN1bSxcbiAgICAgICAgICB5ZWFyNURlYnRSZW1haW5pbmc6IDAsXG4gICAgICAgICAgYW5udWFsUmV2ZW51ZTogYW5udWFsUmV2LFxuICAgICAgICB9LFxuICAgICAgICBmZWVPYmouY2FyYm9uRGVsdGEgKyBvbU9iai5jYXJib25EZWx0YVxuICAgICAgKTtcbiAgICAgIHRoaXMucmVuZGVyU3RhdGlvbjQoKTtcbiAgICB9KTtcbiAgfVxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gU1RBVElPTiA1OiBFWEVDVVRJVkUgTEFVTkNIIE1FTU8gKFNZTlRIRVNJUylcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICBwcml2YXRlIHJlbmRlclN0YXRpb241KCk6IHZvaWQge1xuICAgIGNvbnN0IHNuYXAgPSB0aGlzLm1pc3Npb24uc25hcHNob3Q7XG4gICAgY29uc3QgczEgPSBzbmFwLnN0YXRpb24xO1xuICAgIGNvbnN0IHMyID0gc25hcC5zdGF0aW9uMjtcbiAgICBjb25zdCBzMyA9IHNuYXAuc3RhdGlvbjM7XG4gICAgY29uc3QgczQgPSBzbmFwLnN0YXRpb240O1xuXG4gICAgY29uc3QgY29ycmVjdENhcmJvbiA9IGAke3MxPy5jYXJib25UYXJnZXRUY28yID8/IDE0MH0gdENPMmUveXIgKDUuMCBzdW4gaHJzL2RheSlgO1xuICAgIGNvbnN0IGNvcnJlY3RNaWNyb2dyaWQgPSBgJHtzMj8uc29sYXJLdyA/PyA2MH0ga1cgU29sYXIgKyAke3MyPy5iYXR0ZXJ5S3doID8/IDYwMH0ga1doIEJhdHRlcnkgKCR7Zm10TW9uZXkoczI/Lm1pY3JvZ3JpZENvc3QgPz8gMzQyXzAwMCl9KWA7XG4gICAgY29uc3QgY29ycmVjdFN1cnZleSA9IGAke3MzPy5jb25zZXJ2YXRpdmVVdGlsaXphdGlvblBjdCA/PyA2N30lIGNvbnNlcnZhdGl2ZSB1dGlsaXphdGlvbiAoJHtmbXRNb25leShzMz8uYW5udWFsQmFzZVJldmVudWUgPz8gOTZfMDAwKX0veXIgYmFzZSlgO1xuICAgIGNvbnN0IGNvcnJlY3RCdWRnZXQgPSBgJHtmbXRNb25leShzND8ueWVhcjVOZXRDYXNoID8/IDApfSBZci01IE5ldCBDYXNoLCAkMCBEZWJ0YDtcblxuICAgIGNvbnN0IHNsb3REZWZzID0gW1xuICAgICAge1xuICAgICAgICBrZXk6ICdjYXJib24nLFxuICAgICAgICBsYWJlbDogJzEuIEVudmlyb25tZW50YWwgQnJpZWYgT3V0cHV0IChTdGF0aW9uIDEpJyxcbiAgICAgICAgY29ycmVjdDogY29ycmVjdENhcmJvbixcbiAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgIGNvcnJlY3RDYXJib24sXG4gICAgICAgICAgJzI1MCB0Q08yZS95ciAoNy44IEp1bHkgcGVhayBzdW4gaHJzL2RheSknLFxuICAgICAgICAgICc2MCB0Q08yZS95ciAodW52ZXJpZmllZCBhbmVjZG90YWwgZXN0aW1hdGUpJyxcbiAgICAgICAgXSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGtleTogJ21pY3JvZ3JpZCcsXG4gICAgICAgIGxhYmVsOiAnMi4gTWljcm9ncmlkIEVuZ2luZWVyaW5nIFNwZWMgKFN0YXRpb24gMiknLFxuICAgICAgICBjb3JyZWN0OiBjb3JyZWN0TWljcm9ncmlkLFxuICAgICAgICBvcHRpb25zOiBbXG4gICAgICAgICAgJzQwIGtXIFNvbGFyICsgMzUwIGtXaCBCYXR0ZXJ5ICgkMjEwLDUwMCknLFxuICAgICAgICAgIGNvcnJlY3RNaWNyb2dyaWQsXG4gICAgICAgICAgJzEyMCBrVyBEaWVzZWwgR2VuZXJhdG9yICsgMjAwIGtXaCBCYXR0ZXJ5ICgkMTkwLDAwMCknLFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAga2V5OiAnc3VydmV5JyxcbiAgICAgICAgbGFiZWw6ICczLiBWYWxpZGF0ZWQgQ29tbXVuaXR5IERlbWFuZCAoU3RhdGlvbiAzKScsXG4gICAgICAgIGNvcnJlY3Q6IGNvcnJlY3RTdXJ2ZXksXG4gICAgICAgIG9wdGlvbnM6IFtcbiAgICAgICAgICAnODAlIHJhdyBEaXN0cmljdC1BIHV0aWxpemF0aW9uICgkMTQwLDAwMC95ciknLFxuICAgICAgICAgICc1MiUgdW5hZGp1c3RlZCBzdXJ2ZXkgYXZlcmFnZSAoJDYyLDAwMC95ciknLFxuICAgICAgICAgIGNvcnJlY3RTdXJ2ZXksXG4gICAgICAgIF0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBrZXk6ICdidWRnZXQnLFxuICAgICAgICBsYWJlbDogJzQuIENlcnRpZmllZCA1LVllYXIgRmluYW5jaWFsIFBsYW4gKFN0YXRpb24gNCknLFxuICAgICAgICBjb3JyZWN0OiBjb3JyZWN0QnVkZ2V0LFxuICAgICAgICBvcHRpb25zOiBbXG4gICAgICAgICAgY29ycmVjdEJ1ZGdldCxcbiAgICAgICAgICAnLSQ0NSwwMDAgWXItNSBEZWZpY2l0IHdpdGggJDEyMCwwMDAgdW5wYWlkIGJvbmQnLFxuICAgICAgICAgICdEZWZlcnJlZCBtYWludGVuYW5jZSB3aXRoIHVuYnVkZ2V0ZWQgWXItNCBzaG9ydGZhbGwnLFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICBdO1xuXG4gICAgY29uc3Qgc2xvdHNIdG1sID0gc2xvdERlZnNcbiAgICAgIC5tYXAoKHNsb3QpID0+IHtcbiAgICAgICAgY29uc3Qgb3B0c0h0bWwgPSBzbG90Lm9wdGlvbnNcbiAgICAgICAgICAubWFwKFxuICAgICAgICAgICAgKG9wdCkgPT5cbiAgICAgICAgICAgICAgYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiY2hvaWNlLWJ0biAke1xuICAgICAgICAgICAgICAgIHRoaXMuczVTbG90c1tzbG90LmtleV0gPT09IG9wdCA/ICdzZWxlY3RlZCcgOiAnJ1xuICAgICAgICAgICAgICB9XCIgZGF0YS1za2V5PVwiJHtzbG90LmtleX1cIiBkYXRhLXN2YWw9XCIke2VuY29kZVVSSUNvbXBvbmVudChvcHQpfVwiPiR7b3B0fTwvYnV0dG9uPmBcbiAgICAgICAgICApXG4gICAgICAgICAgLmpvaW4oJycpO1xuICAgICAgICByZXR1cm4gYFxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzdWItY2FyZFwiPlxuICAgICAgICAgICAgPGgzPiR7c2xvdC5sYWJlbH08L2gzPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImNob2ljZS1ncmlkXCI+JHtvcHRzSHRtbH08L2Rpdj5cbiAgICAgICAgICA8L2Rpdj5gO1xuICAgICAgfSlcbiAgICAgIC5qb2luKCcnKTtcblxuICAgIGNvbnN0IHJlY0h0bWwgPSBNRU1PX1JFQ09NTUVOREFUSU9OUy5tYXAoXG4gICAgICAocikgPT5cbiAgICAgICAgYDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiY2hvaWNlLWJ0biAke1xuICAgICAgICAgIHRoaXMuczVTbG90cy5yZWMgPT09IHIuaWQgPyAnc2VsZWN0ZWQnIDogJydcbiAgICAgICAgfVwiIGRhdGEtcmVjPVwiJHtyLmlkfVwiPiR7ci50ZXh0fTwvYnV0dG9uPmBcbiAgICApLmpvaW4oJycpO1xuXG4gICAgY29uc3QgZmJIdG1sID0gdGhpcy5zNUZlZWRiYWNrXG4gICAgICA/IGA8ZGl2IGNsYXNzPVwiZmVlZGJhY2stYm94ICR7dGhpcy5zNUZlZWRiYWNrLmtpbmR9XCI+JHt0aGlzLnM1RmVlZGJhY2sudGV4dH08L2Rpdj5gXG4gICAgICA6ICcnO1xuXG4gICAgdGhpcy5jb25zb2xlQm9keS5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2IGNsYXNzPVwiaGFuZG9mZi1zdHJpcFwiPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImhhbmRvZmYtaXRlbVwiPkZpbmFsIFN5bnRoZXNpcyBcdTIxOTIgQXNzZW1ibGUgdmVyaWZpZWQgb3V0cHV0cyBmcm9tIFN0YXRpb25zIDFcdTIwMTM0IGFuZCBwcmVzZW50IHRvIENpdHkgQ291bmNpbC48L3NwYW4+XG4gICAgICA8L2Rpdj5cblxuICAgICAgJHtzbG90c0h0bWx9XG5cbiAgICAgIDxkaXYgY2xhc3M9XCJzdWItY2FyZFwiPlxuICAgICAgICA8aDM+NS4gRXhlY3V0aXZlIENsb3NpbmcgUmVjb21tZW5kYXRpb248L2gzPlxuICAgICAgICA8ZGl2IGNsYXNzPVwiY2hvaWNlLWdyaWRcIiBzdHlsZT1cImdyaWQtdGVtcGxhdGUtY29sdW1uczoxZnI7XCI+JHtyZWNIdG1sfTwvZGl2PlxuICAgICAgPC9kaXY+XG5cbiAgICAgICR7ZmJIdG1sfVxuXG4gICAgICA8ZGl2IGNsYXNzPVwiY29uc29sZS1mb290ZXJcIj5cbiAgICAgICAgPHNwYW4gc3R5bGU9XCJmb250LXNpemU6MTJweDsgY29sb3I6dmFyKC0tdGV4dC1tdXRlZCk7XCI+U3VibWl0dGluZyBhIHNwb3RsZXNzIG1lbW8gdHJpZ2dlcnMgdGhlIENvbW11bml0eSBIdWIgUmliYm9uLUN1dHRpbmchPC9zcGFuPlxuICAgICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuIGJ0bi1hbWJlclwiIGlkPVwiczUtbGF1bmNoLWJ0blwiIHR5cGU9XCJidXR0b25cIj5TdWJtaXQgTWVtbyAmIExhdW5jaCBIdWI8L2J1dHRvbj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG5cbiAgICB0aGlzLmNvbnNvbGVCb2R5LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdbZGF0YS1za2V5XScpLmZvckVhY2goKGIpID0+IHtcbiAgICAgIGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuc291bmRNZ3IucGxheUNsaWNrKCk7XG4gICAgICAgIGNvbnN0IGsgPSBiLmRhdGFzZXQuc2tleSE7XG4gICAgICAgIHRoaXMuczVTbG90c1trXSA9IGRlY29kZVVSSUNvbXBvbmVudChiLmRhdGFzZXQuc3ZhbCEpO1xuICAgICAgICB0aGlzLnM1RmVlZGJhY2sgPSBudWxsO1xuICAgICAgICB0aGlzLnJlbmRlclN0YXRpb241KCk7XG4gICAgICB9KTtcbiAgICB9KTtcblxuICAgIHRoaXMuY29uc29sZUJvZHkucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXJlY10nKS5mb3JFYWNoKChiKSA9PiB7XG4gICAgICBiLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLnNvdW5kTWdyLnBsYXlDbGljaygpO1xuICAgICAgICB0aGlzLnM1U2xvdHMucmVjID0gYi5kYXRhc2V0LnJlYyE7XG4gICAgICAgIHRoaXMuczVGZWVkYmFjayA9IG51bGw7XG4gICAgICAgIHRoaXMucmVuZGVyU3RhdGlvbjUoKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3M1LWxhdW5jaC1idG4nKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBtaXNzaW5nID0gT2JqZWN0LnZhbHVlcyh0aGlzLnM1U2xvdHMpLnNvbWUoKHYpID0+ICF2KTtcbiAgICAgIGlmIChtaXNzaW5nKSB7XG4gICAgICAgIHRoaXMuc291bmRNZ3IucGxheUNsaWNrKCk7XG4gICAgICAgIHRoaXMuczVGZWVkYmFjayA9IHtcbiAgICAgICAgICBraW5kOiAnaW5mbycsXG4gICAgICAgICAgdGV4dDogJ1NlbGVjdCBhbGwgNCB2ZXJpZmllZCBzdGF0aW9uIG91dHB1dHMgYW5kIGEgY2xvc2luZyByZWNvbW1lbmRhdGlvbiBiZWZvcmUgc3VibWl0dGluZy4nLFxuICAgICAgICB9O1xuICAgICAgICB0aGlzLnJlbmRlclN0YXRpb241KCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgY29uc3Qgd3JvbmdTbG90czogc3RyaW5nW10gPSBbXTtcbiAgICAgIGZvciAoY29uc3Qgc2xvdCBvZiBzbG90RGVmcykge1xuICAgICAgICBpZiAodGhpcy5zNVNsb3RzW3Nsb3Qua2V5XSAhPT0gc2xvdC5jb3JyZWN0KSB7XG4gICAgICAgICAgd3JvbmdTbG90cy5wdXNoKHNsb3QubGFiZWwuc3BsaXQoJy4nKVswXSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGNvbnN0IGJlc3RSZWMgPSBNRU1PX1JFQ09NTUVOREFUSU9OUy5maW5kKChyKSA9PiByLmlzQmVzdCkhO1xuICAgICAgaWYgKHRoaXMuczVTbG90cy5yZWMgIT09IGJlc3RSZWMuaWQpIHtcbiAgICAgICAgd3JvbmdTbG90cy5wdXNoKCc1IChDbG9zaW5nIFJlY29tbWVuZGF0aW9uKScpO1xuICAgICAgfVxuXG4gICAgICBpZiAod3JvbmdTbG90cy5sZW5ndGggPiAwKSB7XG4gICAgICAgIHRoaXMuc291bmRNZ3IucGxheUVycm9yKCk7XG4gICAgICAgIHRoaXMubWlzc2lvbi5hcHBseVBlbmFsdHkoMTBfMDAwLCA1LCAnRXhlY3V0aXZlIE1lbW8gZGlzY3JlcGFuY3knKTtcbiAgICAgICAgdGhpcy5zNUZlZWRiYWNrID0ge1xuICAgICAgICAgIGtpbmQ6ICdiYWQnLFxuICAgICAgICAgIHRleHQ6IGBNZW1vIFJldHVybmVkIGJ5IENvdW5jaWwgKC0kMTAsMDAwLCAtNSB0Q08yZSkuIFJlLWNoZWNrIHNlY3Rpb24ocyk6ICR7d3JvbmdTbG90cy5qb2luKCcsICcpfSB0byBtYXRjaCB5b3VyIHZlcmlmaWVkIHN0YXRpb24gb3V0cHV0cy5gLFxuICAgICAgICB9O1xuICAgICAgICB0aGlzLnJlbmRlclN0YXRpb241KCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgdGhpcy5zb3VuZE1nci5wbGF5VmVyaWZ5KCk7XG4gICAgICB0aGlzLm1pc3Npb24uY29tcGxldGVTdGF0aW9uNShiZXN0UmVjLmlkKTtcbiAgICB9KTtcbiAgfVxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gVklDVE9SWSAvIFJJQkJPTi1DVVRUSU5HIFNVTU1BUlkgTU9EQUxcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICBwcml2YXRlIHJlbmRlclZpY3RvcnlNb2RhbCgpOiB2b2lkIHtcbiAgICBjb25zdCBzbmFwID0gdGhpcy5taXNzaW9uLnNuYXBzaG90O1xuICAgIGNvbnN0IGdyYWRlID0gc25hcC5zdGF0aW9uNT8uZ3JhZGUgPz8gJ0EnO1xuICAgIGNvbnN0IGJhZGdlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZpY3RvcnktZ3JhZGUnKSE7XG4gICAgYmFkZ2UudGV4dENvbnRlbnQgPSBncmFkZTtcbiAgICBiYWRnZS5jbGFzc05hbWUgPSBgZ3JhZGUtYmFkZ2UgZ3JhZGUtJHtncmFkZX1gO1xuXG4gICAgY29uc3QgY2FyYm9uTmV1dHJhbCA9IHNuYXAuY2FyYm9uQ3JlZGl0cyA+PSBDQVJCT05fTkVVVFJBTF9USFJFU0hPTEQ7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZpY3RvcnktaGVhZGxpbmUnKSEudGV4dENvbnRlbnQgPVxuICAgICAgZ3JhZGUgPT09ICdTJ1xuICAgICAgICA/ICdGbGFnc2hpcCBEaXN0aW5jdGlvbjogSHViIExhdW5jaGVkISdcbiAgICAgICAgOiAnT2FrcmlkZ2UgQ29tbXVuaXR5IEh1YiBMYXVuY2hlZCEnO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2aWN0b3J5LXN1YicpIS50ZXh0Q29udGVudCA9IGNhcmJvbk5ldXRyYWxcbiAgICAgID8gJ1RoZSBzdXN0YWluYWJsZSBjb21tdW5pdHkgaHViIG9wZW5lZCBkZWJ0LWZyZWUgYW5kIGNlcnRpZmllZCBjYXJib24tbmV1dHJhbC4nXG4gICAgICA6ICdUaGUgY29tbXVuaXR5IGh1YiBsYXVuY2hlZCBkZWJ0LWZyZWUhIFRpZ2h0ZXIgYXVkaXRpbmcgbmV4dCBydW4gd2lsbCBtYXhpbWl6ZSBjYXJib24gb2Zmc2V0Lic7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmljdG9yeS1rcGlzJykhLmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJrcGktYm94IG9rXCI+PGRpdiBjbGFzcz1cImtwaS1sYWJlbFwiPlJlbWFpbmluZyBGdW5kczwvZGl2PjxkaXYgY2xhc3M9XCJrcGktdmFsXCI+JHtmbXRNb25leShzbmFwLmZ1bmRzKX08L2Rpdj48L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJrcGktYm94ICR7Y2FyYm9uTmV1dHJhbCA/ICdvaycgOiAnd2Fybid9XCI+PGRpdiBjbGFzcz1cImtwaS1sYWJlbFwiPk5ldCBDYXJib24gT2Zmc2V0PC9kaXY+PGRpdiBjbGFzcz1cImtwaS12YWxcIj4ke3NuYXAuY2FyYm9uQ3JlZGl0c30gdENPMmU8L2Rpdj48L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJrcGktYm94IG9rXCI+PGRpdiBjbGFzcz1cImtwaS1sYWJlbFwiPkF1ZGl0IE1pc3Rha2VzPC9kaXY+PGRpdiBjbGFzcz1cImtwaS12YWxcIj4ke3NuYXAubWlzdGFrZXN9PC9kaXY+PC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwia3BpLWJveCBva1wiPjxkaXYgY2xhc3M9XCJrcGktbGFiZWxcIj5GaW5hbCBTY29yZTwvZGl2PjxkaXYgY2xhc3M9XCJrcGktdmFsXCI+JHtzbmFwLnNjb3JlfTwvZGl2PjwvZGl2PlxuICAgIGA7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmljdG9yeS1zdW1tYXJ5JykhLmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXY+XHUyMDIyIDxzdHJvbmc+U3RhdGlvbiAxOjwvc3Ryb25nPiAke3NuYXAuc3RhdGlvbjE/LnNpdGVDbGVhcmFuY2UgPz8gJ0FwcHJvdmVkJ30gKCR7c25hcC5zdGF0aW9uMT8uY2FyYm9uVGFyZ2V0VGNvMiA/PyAxNDB9IHRDTzJlL3lyIHRhcmdldCk8L2Rpdj5cbiAgICAgIDxkaXY+XHUyMDIyIDxzdHJvbmc+U3RhdGlvbiAyOjwvc3Ryb25nPiAke3NuYXAuc3RhdGlvbjI/LnNvbGFyS3cgPz8gNjB9IGtXIFNvbGFyICsgJHtzbmFwLnN0YXRpb24yPy5iYXR0ZXJ5S3doID8/IDYwMH0ga1doIEJhdHRlcnkgKCR7Zm10TW9uZXkoc25hcC5zdGF0aW9uMj8ubWljcm9ncmlkQ29zdCA/PyAzNDJfMDAwKX0pPC9kaXY+XG4gICAgICA8ZGl2Plx1MjAyMiA8c3Ryb25nPlN0YXRpb24gMzo8L3N0cm9uZz4gJHtzbmFwLnN0YXRpb24zPy53ZWlnaHRlZERlbWFuZFBjdCA/PyA3Mn0lIFdlaWdodGVkIERlbWFuZCBcdTIxOTIgJHtzbmFwLnN0YXRpb24zPy5jb25zZXJ2YXRpdmVVdGlsaXphdGlvblBjdCA/PyA2N30lIENvbnNlcnZhdGl2ZSBVdGlsaXphdGlvbjwvZGl2PlxuICAgICAgPGRpdj5cdTIwMjIgPHN0cm9uZz5TdGF0aW9uIDQ6PC9zdHJvbmc+IDUtWWVhciBOZXQgQ2FzaCAke2ZtdE1vbmV5KHNuYXAuc3RhdGlvbjQ/LnllYXI1TmV0Q2FzaCA/PyAwKX0gXHUyMDE0IDxzdHJvbmc+JDAgUmVtYWluaW5nIERlYnQ8L3N0cm9uZz48L2Rpdj5cbiAgICBgO1xuICB9XG59XG4iXSwKICAibWFwcGlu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QUFJLFNBQVMsTUFBTSxNQUFNLFNBQVMsR0FBRztBQUNuQyxtQkFBUyxJQUFJLEdBQUcsSUFBSSxPQUFPLEtBQUs7QUFDOUIsa0JBQU0sZUFBZSxFQUFFO0FBQUEsVUFDekI7QUFBQSxRQUNGO0FBQUEsTUFDRjtBQUFBLE1BQ0EsUUFBUTtBQUNOLG1CQUFXLE1BQU0sTUFBTSxrQkFBa0I7QUFBQSxNQUMzQztBQUFBLE1BQ0EsU0FBUztBQUNQLG1CQUFXLE1BQU0sT0FBTyxrQkFBa0I7QUFBQSxNQUM1QztBQUFBLE1BQ0EsWUFBWSxJQUFlO0FBQ3pCLGdCQUFRLGFBQWEsRUFBRTtBQUFBLE1BQ3pCO0FBQUEsTUFDQSxlQUFlO0FBQ2IsZ0JBQVEsYUFBYSxJQUFJO0FBQUEsTUFDM0I7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUVBLE9BQUssVUFBVTsiLAogICJuYW1lcyI6IFsiRXZlbnRFbWl0dGVyIiwgImltcG9ydF9waGFzZXIiLCAiUGhhc2VyIiwgIkV2ZW50RW1pdHRlciIsICJQaGFzZXIiXQp9Cg==
