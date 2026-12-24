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

  // ../tmp/pf-build-phaser-shim-hupQtE/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-hupQtE/phaser-global-shim.cjs"(exports, module) {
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

  // src/scenes/MarketScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // src/data/aisles.ts
  function getUnitPricePer100(opt) {
    return opt.price / opt.amount * 100;
  }
  function formatMoney(val) {
    return `$${val.toFixed(2)}`;
  }
  function formatUnitPrice(opt) {
    return `$${getUnitPricePer100(opt).toFixed(2)}/100${opt.unit}`;
  }
  function getBestOption(options) {
    return options.reduce(
      (best, cur) => getUnitPricePer100(cur) < getUnitPricePer100(best) ? cur : best
    );
  }
  var WEEK_PLANS = [
    {
      weekNumber: 1,
      budget: 34,
      timeLimitSeconds: 120,
      aisles: [
        {
          id: "w1-cereal",
          aisleName: "Cereal",
          categoryLabel: "Breakfast Oats",
          unit: "g",
          options: [
            {
              id: "c1-std",
              label: "Standard Box",
              price: 3.6,
              amount: 400,
              unit: "g",
              spriteKey: "cereal",
              visualScale: 0.94,
              trapType: "none",
              explanation: "$3.60 \xF7 4 = $0.90 per 100g \u2014 true best value!"
            },
            {
              id: "c1-fam",
              label: "Family Size",
              price: 5.5,
              amount: 550,
              unit: "g",
              spriteKey: "cereal",
              visualScale: 1.12,
              shelfBadge: "FAMILY VALUE!",
              trapType: "bulk_trap",
              explanation: "Bulk Trap! Family Size is $1.00/100g \u2014 10\xA2 pricier per 100g."
            },
            {
              id: "c1-mini",
              label: "Mini Pack",
              price: 2.5,
              amount: 200,
              unit: "g",
              spriteKey: "cereal",
              visualScale: 0.8,
              trapType: "small_markup",
              explanation: "Small pack markup: $1.25 per 100g."
            }
          ]
        },
        {
          id: "w1-pasta",
          aisleName: "Pasta",
          categoryLabel: "Penne Pasta",
          unit: "g",
          options: [
            {
              id: "p1-shrink",
              label: "Classic Box",
              price: 2.4,
              amount: 400,
              unit: "g",
              spriteKey: "pasta",
              visualScale: 1,
              shelfBadge: "SAME GREAT PRICE!",
              previousAmount: 500,
              trapType: "shrinkflation",
              explanation: "Shrinkflation! Weight dropped 500g \u2192 400g ($0.60/100g)."
            },
            {
              id: "p1-pantry",
              label: "Pantry Pack",
              price: 2.5,
              amount: 500,
              unit: "g",
              spriteKey: "pasta",
              visualScale: 1.04,
              trapType: "none",
              explanation: "$2.50 \xF7 5 = $0.50 per 100g \u2014 beats the shrunken box!"
            },
            {
              id: "p1-twin",
              label: "Twin Bundle",
              price: 4.55,
              amount: 700,
              unit: "g",
              spriteKey: "pasta",
              visualScale: 1.14,
              shelfBadge: "2-PACK DEAL!",
              trapType: "bulk_trap",
              explanation: "Bulk Trap! Twin Bundle costs $0.65/100g."
            }
          ]
        },
        {
          id: "w1-juice",
          aisleName: "Juice",
          categoryLabel: "Orange Juice",
          unit: "ml",
          options: [
            {
              id: "j1-shrink",
              label: "Sleek Carton",
              price: 4,
              amount: 800,
              unit: "ml",
              spriteKey: "juice",
              visualScale: 1.04,
              shelfBadge: "NEW SLEEK LOOK!",
              previousAmount: 1e3,
              trapType: "shrinkflation",
              explanation: "Shrinkflation! Carton shrank 1000ml \u2192 800ml ($0.50/100ml)."
            },
            {
              id: "j1-orchard",
              label: "Orchard Liter",
              price: 4.2,
              amount: 1e3,
              unit: "ml",
              spriteKey: "juice",
              visualScale: 1,
              trapType: "none",
              explanation: "$4.20 \xF7 10 = $0.42 per 100ml \u2014 lowest unit price!"
            },
            {
              id: "j1-duo",
              label: "Brunch Mega",
              price: 5.76,
              amount: 1200,
              unit: "ml",
              spriteKey: "juice",
              visualScale: 1.14,
              shelfBadge: "MEGA POUR!",
              trapType: "bulk_trap",
              explanation: "Bulk Trap! Costs $0.48/100ml vs $0.42/100ml."
            }
          ]
        },
        {
          id: "w1-snacks",
          aisleName: "Snacks",
          categoryLabel: "Tortilla Chips",
          unit: "g",
          options: [
            {
              id: "s1-party",
              label: "Party Mega Bag",
              price: 5.4,
              amount: 450,
              unit: "g",
              spriteKey: "snacks",
              visualScale: 1.14,
              shelfBadge: "PARTY SIZE!",
              trapType: "bulk_trap",
              explanation: "Bulk Trap! Party bag is $1.20/100g."
            },
            {
              id: "s1-shrink",
              label: "Crisp Share Bag",
              price: 3.5,
              amount: 250,
              unit: "g",
              spriteKey: "snacks",
              visualScale: 1.02,
              shelfBadge: "STILL $3.50!",
              previousAmount: 350,
              trapType: "shrinkflation",
              explanation: "Shrinkflation! Dropped 350g \u2192 250g ($1.40/100g)."
            },
            {
              id: "s1-std",
              label: "Fiesta Standard",
              price: 3.3,
              amount: 300,
              unit: "g",
              spriteKey: "snacks",
              visualScale: 0.94,
              trapType: "none",
              explanation: "$3.30 \xF7 3 = $1.10 per 100g \u2014 best crunch per dollar!"
            }
          ]
        },
        {
          id: "w1-detergent",
          aisleName: "Laundry",
          categoryLabel: "Liquid Detergent",
          unit: "ml",
          options: [
            {
              id: "d1-jumbo",
              label: "Jumbo 2L Jug",
              price: 12,
              amount: 2e3,
              unit: "ml",
              spriteKey: "detergent",
              visualScale: 1.15,
              shelfBadge: "JUMBO SAVE!",
              trapType: "bulk_trap",
              explanation: "Bulk Trap! Jumbo jug is $0.60/100ml."
            },
            {
              id: "d1-smart",
              label: "Smart 1.5L Jug",
              price: 8.25,
              amount: 1500,
              unit: "ml",
              spriteKey: "detergent",
              visualScale: 1,
              trapType: "none",
              explanation: "$8.25 \xF7 15 = $0.55 per 100ml \u2014 best unit value!"
            },
            {
              id: "d1-shrink",
              label: "Fresh Compact",
              price: 6.8,
              amount: 1e3,
              unit: "ml",
              spriteKey: "detergent",
              visualScale: 0.9,
              shelfBadge: "NEW BOTTLE!",
              previousAmount: 1200,
              trapType: "shrinkflation",
              explanation: "Shrinkflation! Shrunk 1200ml \u2192 1000ml ($0.68/100ml)."
            }
          ]
        },
        {
          id: "w1-coffee",
          aisleName: "Coffee",
          categoryLabel: "Roasted Beans",
          unit: "g",
          options: [
            {
              id: "f1-shrink",
              label: "Classic Roast",
              price: 8,
              amount: 320,
              unit: "g",
              spriteKey: "coffee",
              visualScale: 1,
              shelfBadge: "SAME PRICE!",
              previousAmount: 400,
              trapType: "shrinkflation",
              explanation: "Shrinkflation! Lost 80g (400g \u2192 320g) = $2.50/100g."
            },
            {
              id: "f1-bulk",
              label: "Barista Bulk",
              price: 12,
              amount: 500,
              unit: "g",
              spriteKey: "coffee",
              visualScale: 1.14,
              shelfBadge: "BULK BAG!",
              trapType: "bulk_trap",
              explanation: "Bulk Trap! Costs $2.40/100g."
            },
            {
              id: "f1-morning",
              label: "Morning Pouch",
              price: 8.4,
              amount: 400,
              unit: "g",
              spriteKey: "coffee",
              visualScale: 0.96,
              trapType: "none",
              explanation: "$8.40 \xF7 4 = $2.10 per 100g \u2014 smart audit winner!"
            }
          ]
        }
      ],
      midCoupon: {
        id: "w1-mid",
        kicker: "Mid-Cart Express Coupon",
        title: "Stack Your 2 Coupons!",
        taxRate: 0,
        coupons: [
          {
            id: "pct-20",
            kind: "percent",
            value: 20,
            label: "20% OFF",
            sublabel: "Applies to current subtotal"
          },
          {
            id: "dol-2",
            kind: "dollar",
            value: 2,
            label: "$2.00 OFF",
            sublabel: "Flat dollar discount"
          }
        ]
      },
      finalCoupon: {
        id: "w1-final",
        kicker: "Final Checkout Register",
        title: "Checkout Coupon Stack!",
        taxRate: 0.08,
        coupons: [
          {
            id: "pct-15",
            kind: "percent",
            value: 15,
            label: "15% OFF",
            sublabel: "Member percentage off"
          },
          {
            id: "dol-3",
            kind: "dollar",
            value: 3,
            label: "$3.00 OFF",
            sublabel: "Instant basket voucher"
          }
        ]
      }
    },
    {
      weekNumber: 2,
      budget: 35,
      timeLimitSeconds: 110,
      aisles: [
        {
          id: "w2-cereal",
          aisleName: "Cereal",
          categoryLabel: "Honey Hoops",
          unit: "g",
          options: [
            {
              id: "c2-mega",
              label: "Mega Box",
              price: 6.6,
              amount: 600,
              unit: "g",
              spriteKey: "cereal",
              visualScale: 1.15,
              shelfBadge: "GIANT SIZE!",
              trapType: "bulk_trap",
              explanation: "Bulk Trap! Mega Box is $1.10/100g."
            },
            {
              id: "c2-shrink",
              label: "Tall Crisp Box",
              price: 3.85,
              amount: 350,
              unit: "g",
              spriteKey: "cereal",
              visualScale: 1.04,
              shelfBadge: "SAME LOW PRICE!",
              previousAmount: 450,
              trapType: "shrinkflation",
              explanation: "Shrinkflation! Shrunk 450g \u2192 350g ($1.10/100g)."
            },
            {
              id: "c2-std",
              label: "Value Standard",
              price: 4.5,
              amount: 500,
              unit: "g",
              spriteKey: "cereal",
              visualScale: 0.96,
              trapType: "none",
              explanation: "$4.50 \xF7 5 = $0.90 per 100g \u2014 clear winner!"
            }
          ]
        },
        {
          id: "w2-pasta",
          aisleName: "Pasta",
          categoryLabel: "Artisan Penne",
          unit: "g",
          options: [
            {
              id: "p2-std",
              label: "Chef 500g",
              price: 2.3,
              amount: 500,
              unit: "g",
              spriteKey: "pasta",
              visualScale: 0.98,
              trapType: "none",
              explanation: "$2.30 \xF7 5 = $0.46 per 100g \u2014 best deal!"
            },
            {
              id: "p2-shrink",
              label: "Italian Classic",
              price: 2.2,
              amount: 400,
              unit: "g",
              spriteKey: "pasta",
              visualScale: 1,
              shelfBadge: "NOW $2.20!",
              previousAmount: 500,
              trapType: "shrinkflation",
              explanation: "Shrinkflation! 400g at $2.20 is $0.55/100g."
            },
            {
              id: "p2-family",
              label: "Family 1kg",
              price: 5.2,
              amount: 1e3,
              unit: "g",
              spriteKey: "pasta",
              visualScale: 1.15,
              shelfBadge: "FAMILY PACK!",
              trapType: "bulk_trap",
              explanation: "Bulk Trap! 1kg pack is $0.52/100g."
            }
          ]
        },
        {
          id: "w2-juice",
          aisleName: "Juice",
          categoryLabel: "Citrus Blend",
          unit: "ml",
          options: [
            {
              id: "j2-jug",
              label: "Family Pitcher",
              price: 7.2,
              amount: 1600,
              unit: "ml",
              spriteKey: "juice",
              visualScale: 1.14,
              shelfBadge: "FAMILY PITCHER!",
              trapType: "bulk_trap",
              explanation: "Bulk Trap! $7.20 \xF7 16 = $0.45/100ml."
            },
            {
              id: "j2-pure",
              label: "Pure 1L Carton",
              price: 3.9,
              amount: 1e3,
              unit: "ml",
              spriteKey: "juice",
              visualScale: 0.98,
              trapType: "none",
              explanation: "$3.90 \xF7 10 = $0.39 per 100ml \u2014 best value!"
            },
            {
              id: "j2-slim",
              label: "Slim Carton",
              price: 3.6,
              amount: 750,
              unit: "ml",
              spriteKey: "juice",
              visualScale: 0.94,
              shelfBadge: "EASY GRIP!",
              previousAmount: 950,
              trapType: "shrinkflation",
              explanation: "Shrinkflation! 950ml \u2192 750ml ($0.48/100ml)."
            }
          ]
        },
        {
          id: "w2-snacks",
          aisleName: "Snacks",
          categoryLabel: "Corn Chips",
          unit: "g",
          options: [
            {
              id: "s2-shrink",
              label: "Crunch Bag",
              price: 3.6,
              amount: 240,
              unit: "g",
              spriteKey: "snacks",
              visualScale: 1.02,
              shelfBadge: "EXTRA AIRY!",
              previousAmount: 300,
              trapType: "shrinkflation",
              explanation: "Shrinkflation! 300g \u2192 240g ($1.50/100g)."
            },
            {
              id: "s2-best",
              label: "Market 400g",
              price: 4.2,
              amount: 400,
              unit: "g",
              spriteKey: "snacks",
              visualScale: 1.06,
              trapType: "none",
              explanation: "$4.20 \xF7 4 = $1.05 per 100g \u2014 smart pick!"
            },
            {
              id: "s2-bulk",
              label: "Tailgate Bag",
              price: 6.9,
              amount: 600,
              unit: "g",
              spriteKey: "snacks",
              visualScale: 1.15,
              shelfBadge: "TAILGATE DEAL!",
              trapType: "bulk_trap",
              explanation: "Bulk Trap! Costs $1.15/100g."
            }
          ]
        },
        {
          id: "w2-detergent",
          aisleName: "Laundry",
          categoryLabel: "Fresh Wash",
          unit: "ml",
          options: [
            {
              id: "d2-std",
              label: "Eco 1.2L Jug",
              price: 6,
              amount: 1200,
              unit: "ml",
              spriteKey: "detergent",
              visualScale: 0.96,
              trapType: "none",
              explanation: "$6.00 \xF7 12 = $0.50 per 100ml \u2014 clean savings!"
            },
            {
              id: "d2-mega",
              label: "Mega 2.5L Jug",
              price: 14.5,
              amount: 2500,
              unit: "ml",
              spriteKey: "detergent",
              visualScale: 1.15,
              shelfBadge: "MAX SIZE!",
              trapType: "bulk_trap",
              explanation: "Bulk Trap! $14.50 \xF7 25 = $0.58/100ml."
            },
            {
              id: "d2-shrink",
              label: "Wave Bottle",
              price: 5.4,
              amount: 900,
              unit: "ml",
              spriteKey: "detergent",
              visualScale: 0.92,
              shelfBadge: "SAME CAP!",
              previousAmount: 1100,
              trapType: "shrinkflation",
              explanation: "Shrinkflation! 1100ml \u2192 900ml ($0.60/100ml)."
            }
          ]
        },
        {
          id: "w2-coffee",
          aisleName: "Coffee",
          categoryLabel: "Espresso Roast",
          unit: "g",
          options: [
            {
              id: "f2-bulk",
              label: "Cafe 600g Bag",
              price: 14.4,
              amount: 600,
              unit: "g",
              spriteKey: "coffee",
              visualScale: 1.15,
              shelfBadge: "CAFE VALUE!",
              trapType: "bulk_trap",
              explanation: "Bulk Trap! $14.40 \xF7 6 = $2.40/100g."
            },
            {
              id: "f2-shrink",
              label: "Gold Seal",
              price: 7.5,
              amount: 300,
              unit: "g",
              spriteKey: "coffee",
              visualScale: 0.98,
              shelfBadge: "NEW POUCH!",
              previousAmount: 375,
              trapType: "shrinkflation",
              explanation: "Shrinkflation! 375g \u2192 300g ($2.50/100g)."
            },
            {
              id: "f2-best",
              label: "Roaster 450g",
              price: 9,
              amount: 450,
              unit: "g",
              spriteKey: "coffee",
              visualScale: 1.02,
              trapType: "none",
              explanation: "$9.00 \xF7 4.5 = $2.00 per 100g \u2014 best roast value!"
            }
          ]
        }
      ],
      midCoupon: {
        id: "w2-mid",
        kicker: "Mid-Cart Express Coupon",
        title: "Maximize Your Discount!",
        taxRate: 0,
        coupons: [
          {
            id: "pct-25",
            kind: "percent",
            value: 25,
            label: "25% OFF",
            sublabel: "Percentage off subtotal"
          },
          {
            id: "dol-150",
            kind: "dollar",
            value: 1.5,
            label: "$1.50 OFF",
            sublabel: "Instant cash off"
          }
        ]
      },
      finalCoupon: {
        id: "w2-final",
        kicker: "Final Checkout Register",
        title: "Checkout Coupon Stack!",
        taxRate: 0.08,
        coupons: [
          {
            id: "pct-20-f",
            kind: "percent",
            value: 20,
            label: "20% OFF",
            sublabel: "Weekend bonus % off"
          },
          {
            id: "dol-4",
            kind: "dollar",
            value: 4,
            label: "$4.00 OFF",
            sublabel: "Loyalty cash voucher"
          }
        ]
      }
    }
  ];
  function getWeekPlan(weekNumber) {
    const idx = (weekNumber - 1) % WEEK_PLANS.length;
    const base = WEEK_PLANS[idx];
    return {
      ...base,
      weekNumber
    };
  }

  // src/scenes/MarketScene.ts
  var SPRITE_KEYS = [
    "cereal",
    "pasta",
    "juice",
    "snacks",
    "detergent",
    "coffee"
  ];
  var MarketScene = class extends import_phaser.default.Scene {
    bus;
    bg;
    vignette;
    // Balance scale fulcrum hierarchy
    scaleRoot;
    pedestalGfx;
    beamContainer;
    beamGfx;
    leftPanContainer;
    rightPanContainer;
    leftPanGfx;
    rightPanGfx;
    leftSprite;
    rightSprite;
    leftTagBg;
    rightTagBg;
    leftTagText;
    rightTagText;
    leftNameText;
    rightNameText;
    centerBadgeText;
    laserGfx;
    laserTween = null;
    laserProgress = { t: 0 };
    laserTargetSide = "none";
    // Ambient motes
    motes = [];
    // Animation state
    currentTilt = 0;
    // radians
    targetTilt = 0;
    tiltVelocity = 0;
    idleDemoMode = true;
    elapsed = 0;
    beamHalfLen = 175;
    panDrop = 54;
    scaleUnit = 1;
    // Current compared options
    leftOpt = null;
    rightOpt = null;
    // Bound listener refs for clean shutdown
    onResizeBound;
    onCompareBound;
    onPickBound;
    onModeBound;
    constructor(bus) {
      super({ key: "MarketScene" });
      this.bus = bus ?? new eventemitter3_default();
    }
    init(data) {
      if (data?.bus) {
        this.bus = data.bus;
      }
      this.currentTilt = 0;
      this.targetTilt = 0;
      this.tiltVelocity = 0;
      this.idleDemoMode = true;
      this.elapsed = 0;
      this.leftOpt = null;
      this.rightOpt = null;
      this.motes = [];
    }
    preload() {
      this.load.image("grocery_bg", "assets/backgrounds/grocery_aisle_bg.png");
      for (const key of SPRITE_KEYS) {
        this.load.image(key, `assets/sprites/${key}.png`);
      }
    }
    create() {
      if (!this.textures.exists("sparkle_dot")) {
        const g = this.make.graphics({ x: 0, y: 0 });
        g.fillStyle(16777215, 1);
        g.fillCircle(8, 8, 8);
        g.generateTexture("sparkle_dot", 16, 16);
        g.destroy();
      }
      this.bg = this.add.image(0, 0, "grocery_bg").setOrigin(0.5, 0.5);
      this.vignette = this.add.graphics();
      for (let i = 0; i < 16; i++) {
        const dot = this.add.circle(
          import_phaser.default.Math.Between(40, 1240),
          import_phaser.default.Math.Between(40, 680),
          import_phaser.default.Math.Between(2, 5),
          i % 2 === 0 ? 16707722 : 10090212,
          0.38
        );
        this.motes.push({
          dot,
          vx: import_phaser.default.Math.FloatBetween(-8, 8),
          vy: import_phaser.default.Math.FloatBetween(-12, -4),
          phase: import_phaser.default.Math.FloatBetween(0, Math.PI * 2)
        });
      }
      this.scaleRoot = this.add.container(0, 0);
      this.pedestalGfx = this.add.graphics();
      this.scaleRoot.add(this.pedestalGfx);
      this.beamContainer = this.add.container(0, -68);
      this.beamGfx = this.add.graphics();
      this.beamContainer.add(this.beamGfx);
      this.scaleRoot.add(this.beamContainer);
      this.leftPanContainer = this.add.container(-this.beamHalfLen, -68);
      this.rightPanContainer = this.add.container(this.beamHalfLen, -68);
      this.leftPanGfx = this.add.graphics();
      this.rightPanGfx = this.add.graphics();
      this.leftSprite = this.add.image(0, this.panDrop - 4, "cereal").setOrigin(0.5, 1);
      this.rightSprite = this.add.image(0, this.panDrop - 4, "juice").setOrigin(0.5, 1);
      this.leftTagBg = this.add.graphics();
      this.rightTagBg = this.add.graphics();
      const tagStyle = {
        fontFamily: '"Space Mono", monospace',
        fontSize: "15px",
        fontStyle: "bold",
        color: "#ffffff",
        align: "center"
      };
      const nameStyle = {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: "15px",
        color: "#1e293b",
        align: "center",
        stroke: "#ffffff",
        strokeThickness: 4
      };
      this.leftTagText = this.add.text(0, -104, "$0.90/100g", tagStyle).setOrigin(0.5, 0.5);
      this.rightTagText = this.add.text(0, -104, "$1.10/100g", tagStyle).setOrigin(0.5, 0.5);
      this.leftNameText = this.add.text(0, this.panDrop + 20, "Standard", nameStyle).setOrigin(0.5, 0.5);
      this.rightNameText = this.add.text(0, this.panDrop + 20, "Family Size", nameStyle).setOrigin(0.5, 0.5);
      this.leftPanContainer.add([
        this.leftPanGfx,
        this.leftSprite,
        this.leftTagBg,
        this.leftTagText,
        this.leftNameText
      ]);
      this.rightPanContainer.add([
        this.rightPanGfx,
        this.rightSprite,
        this.rightTagBg,
        this.rightTagText,
        this.rightNameText
      ]);
      this.scaleRoot.add([this.leftPanContainer, this.rightPanContainer]);
      this.centerBadgeText = this.add.text(0, 48, "UNIT COST SCALE", {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: "14px",
        color: "#ffffff",
        align: "center"
      }).setOrigin(0.5, 0.5);
      this.scaleRoot.add(this.centerBadgeText);
      this.laserGfx = this.add.graphics();
      this.scaleRoot.add(this.laserGfx);
      this.drawScaleGeometry();
      this.showDemoScale();
      this.layout(this.scale.width, this.scale.height);
      this.onResizeBound = (gameSize) => {
        this.layout(gameSize.width, gameSize.height);
      };
      this.scale.on("resize", this.onResizeBound);
      this.onCompareBound = (payload) => this.applyCompare(payload);
      this.onPickBound = (payload) => this.playPickFeedback(payload);
      this.onModeBound = (mode) => {
        if (mode === "title") {
          this.idleDemoMode = true;
          this.showDemoScale();
        } else {
          this.idleDemoMode = false;
        }
      };
      this.bus.on("scale:compare", this.onCompareBound);
      this.bus.on("audit:pick", this.onPickBound);
      this.bus.on("game:mode", this.onModeBound);
      this.events.once("shutdown", () => {
        if (this.onResizeBound) this.scale.off("resize", this.onResizeBound);
        if (this.onCompareBound) this.bus.off("scale:compare", this.onCompareBound);
        if (this.onPickBound) this.bus.off("audit:pick", this.onPickBound);
        if (this.onModeBound) this.bus.off("game:mode", this.onModeBound);
      });
      this.bus.emit("scene:ready");
    }
    drawScaleGeometry() {
      const p = this.pedestalGfx;
      p.clear();
      p.fillStyle(988970, 0.18);
      p.fillEllipse(0, 74, 240, 26);
      p.fillStyle(889992, 1);
      p.lineStyle(4, 1976635, 1);
      p.fillRoundedRect(-96, 28, 192, 40, 14);
      p.strokeRoundedRect(-96, 28, 192, 40, 14);
      p.fillStyle(1357990, 0.9);
      p.fillRoundedRect(-86, 33, 172, 10, 5);
      p.fillStyle(16317180, 1);
      p.lineStyle(4, 1976635, 1);
      p.fillRoundedRect(-14, -74, 28, 106, 8);
      p.strokeRoundedRect(-14, -74, 28, 106, 8);
      p.fillStyle(16096779, 1);
      p.beginPath();
      p.moveTo(0, -86);
      p.lineTo(22, -52);
      p.lineTo(-22, -52);
      p.closePath();
      p.fillPath();
      p.strokePath();
      const b = this.beamGfx;
      b.clear();
      b.fillStyle(1976635, 1);
      b.fillRoundedRect(-this.beamHalfLen - 10, -8, (this.beamHalfLen + 10) * 2, 16, 8);
      b.fillStyle(16498468, 1);
      b.fillRoundedRect(-this.beamHalfLen - 4, -4, (this.beamHalfLen + 4) * 2, 8, 4);
      b.fillStyle(16777215, 1);
      b.lineStyle(3, 1976635, 1);
      b.fillCircle(0, 0, 10);
      b.strokeCircle(0, 0, 10);
      b.fillCircle(-this.beamHalfLen, 0, 6);
      b.strokeCircle(-this.beamHalfLen, 0, 6);
      b.fillCircle(this.beamHalfLen, 0, 6);
      b.strokeCircle(this.beamHalfLen, 0, 6);
      this.drawPan(this.leftPanGfx);
      this.drawPan(this.rightPanGfx);
    }
    drawPan(g) {
      g.clear();
      g.lineStyle(3, 3359061, 0.9);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-54, this.panDrop);
      g.moveTo(0, 0);
      g.lineTo(54, this.panDrop);
      g.strokePath();
      g.fillStyle(16317180, 1);
      g.lineStyle(3.5, 1976635, 1);
      g.fillRoundedRect(-64, this.panDrop - 4, 128, 16, 8);
      g.strokeRoundedRect(-64, this.panDrop - 4, 128, 16, 8);
      g.fillStyle(3003583, 1);
      g.fillRoundedRect(-54, this.panDrop, 108, 6, 3);
    }
    drawUnitTag(g, color, barRatio, visible) {
      g.clear();
      if (!visible) return;
      const w = 136;
      const h = 44;
      const y = -124;
      g.fillStyle(color, 0.96);
      g.lineStyle(3, 1976635, 1);
      g.fillRoundedRect(-w / 2, y, w, h, 10);
      g.strokeRoundedRect(-w / 2, y, w, h, 10);
      g.fillStyle(988970, 0.35);
      g.fillRoundedRect(-w / 2 + 10, y + 31, w - 20, 7, 3);
      g.fillStyle(16777215, 0.95);
      g.fillRoundedRect(-w / 2 + 10, y + 31, Math.max(8, (w - 20) * import_phaser.default.Math.Clamp(barRatio, 0.15, 1)), 7, 3);
    }
    showDemoScale() {
      this.leftSprite.setTexture("cereal").setVisible(true).setScale(0.35);
      this.rightSprite.setTexture("pasta").setVisible(true).setScale(0.39);
      this.leftTagText.setText("$0.90/100g").setVisible(true);
      this.rightTagText.setText("$1.15/100g").setVisible(true);
      this.leftNameText.setText("BEST VALUE").setVisible(true);
      this.rightNameText.setText("BULK TRAP").setVisible(true);
      this.drawUnitTag(this.leftTagBg, 1096065, 0.65, true);
      this.drawUnitTag(this.rightTagBg, 15680580, 0.96, true);
    }
    applyCompare(payload) {
      this.idleDemoMode = false;
      this.leftOpt = payload.left;
      this.rightOpt = payload.right;
      if (this.leftOpt) {
        this.leftSprite.setTexture(this.leftOpt.spriteKey).setVisible(true).setScale(0.36 * this.leftOpt.visualScale);
        this.leftTagText.setText(formatUnitPrice(this.leftOpt)).setVisible(true);
        this.leftNameText.setText(this.leftOpt.label).setVisible(true);
      } else {
        this.leftSprite.setVisible(false);
        this.leftTagText.setText("SCAN ITEM").setVisible(true);
        this.leftNameText.setText("Tap any pack below").setVisible(true);
        this.drawUnitTag(this.leftTagBg, 6583435, 0.25, true);
      }
      if (this.rightOpt) {
        this.rightSprite.setTexture(this.rightOpt.spriteKey).setVisible(true).setScale(0.36 * this.rightOpt.visualScale);
        this.rightTagText.setText(formatUnitPrice(this.rightOpt)).setVisible(true);
        this.rightNameText.setText(this.rightOpt.label).setVisible(true);
      } else {
        this.rightSprite.setVisible(false);
        this.rightTagText.setText("COMPARE").setVisible(true);
        this.rightNameText.setText("Scan 2nd pack").setVisible(true);
        this.drawUnitTag(this.rightTagBg, 6583435, 0.25, true);
      }
      if (this.leftOpt && this.rightOpt) {
        const uL = getUnitPricePer100(this.leftOpt);
        const uR = getUnitPricePer100(this.rightOpt);
        const maxU = Math.max(uL, uR, 0.01);
        const diffRatio = (uR - uL) / maxU;
        this.targetTilt = import_phaser.default.Math.Clamp(diffRatio * 0.72, -0.25, 0.25);
        const leftCheaper = uL <= uR;
        this.drawUnitTag(this.leftTagBg, leftCheaper ? 1096065 : 15680580, uL / maxU, true);
        this.drawUnitTag(this.rightTagBg, !leftCheaper ? 1096065 : 15680580, uR / maxU, true);
      } else if (this.leftOpt) {
        this.targetTilt = -0.14;
        this.drawUnitTag(this.leftTagBg, 165063, 0.65, true);
      } else {
        this.targetTilt = 0;
      }
      if (payload.laserSide !== "none") {
        const targetSprite = payload.laserSide === "left" ? this.leftSprite : this.rightSprite;
        const baseScale = targetSprite.scaleX;
        this.tweens.add({
          targets: targetSprite,
          scaleX: baseScale * 1.12,
          scaleY: baseScale * 1.12,
          duration: 120,
          yoyo: true,
          ease: "Back.easeOut"
        });
        this.triggerLaserSweep(payload.laserSide);
      }
    }
    triggerLaserSweep(side) {
      this.laserTargetSide = side;
      if (this.laserTween) {
        this.laserTween.stop();
      }
      this.laserProgress.t = 0;
      this.laserTween = this.tweens.add({
        targets: this.laserProgress,
        t: 1,
        duration: 380,
        ease: "Sine.easeInOut",
        onComplete: () => {
          this.laserTargetSide = "none";
          this.laserGfx.clear();
        }
      });
    }
    playPickFeedback(payload) {
      const cx = this.scale.width * 0.5;
      const cy = this.scaleRoot.y - 30;
      const color = payload.isBest ? 1096065 : 15680580;
      const emitter = this.add.particles(cx, cy, "sparkle_dot", {
        speed: { min: 90, max: 240 },
        angle: { min: 200, max: 340 },
        scale: { start: 0.9, end: 0 },
        tint: payload.isBest ? [1096065, 16498468, 3462041] : [15680580, 16347926, 16557477],
        lifespan: 620,
        gravityY: 260,
        quantity: payload.isBest ? 22 : 14,
        emitting: false
      });
      emitter.explode(payload.isBest ? 22 : 14);
      this.time.delayedCall(750, () => emitter.destroy());
      const txt = this.add.text(cx, cy - 10, `${payload.label}
${payload.sublabel}`, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: "24px",
        color: payload.isBest ? "#065f46" : "#991b1b",
        stroke: "#ffffff",
        strokeThickness: 6,
        align: "center"
      }).setOrigin(0.5, 0.5).setDepth(50);
      this.tweens.add({
        targets: txt,
        y: cy - 82,
        alpha: 0,
        duration: 1150,
        ease: "Cubic.easeOut",
        onComplete: () => txt.destroy()
      });
      if (!payload.isBest) {
        this.cameras.main.shake(180, 4e-3);
      } else {
        this.tweens.add({
          targets: this.scaleRoot,
          scaleX: this.scaleUnit * 1.04,
          scaleY: this.scaleUnit * 1.04,
          duration: 130,
          yoyo: true,
          ease: "Quad.easeOut"
        });
      }
      void color;
    }
    layout(width, height) {
      if (this.bg && this.bg.texture) {
        const texW = this.bg.width || 2048;
        const texH = this.bg.height || 1024;
        const scale = Math.max(width / texW, height / texH);
        this.bg.setPosition(width * 0.5, height * 0.5).setScale(scale);
      }
      if (this.vignette) {
        this.vignette.clear();
        this.vignette.fillStyle(16776178, 0.14);
        this.vignette.fillRect(0, 0, width, height);
      }
      const isShort = height < 500;
      const topReserve = isShort ? 56 : 86;
      const bottomReserve = isShort ? 168 : 254;
      const availH = Math.max(110, height - topReserve - bottomReserve);
      const centerY = topReserve + availH * (isShort ? 0.72 : 0.68);
      const sW = width * 0.84 / 520;
      const sH = availH / (isShort ? 345 : 295);
      this.scaleUnit = import_phaser.default.Math.Clamp(Math.min(sW, sH), 0.36, 1.05);
      this.scaleRoot.setPosition(width * 0.5, centerY).setScale(this.scaleUnit);
    }
    update(_time, delta) {
      const dt = Math.min(delta / 1e3, 0.05);
      this.elapsed += dt;
      if (this.idleDemoMode) {
        this.targetTilt = Math.sin(this.elapsed * 1.35) * 0.14;
      }
      const stiffness = 36;
      const damping = 7.2;
      const accel = (this.targetTilt - this.currentTilt) * stiffness - this.tiltVelocity * damping;
      this.tiltVelocity += accel * dt;
      this.currentTilt += this.tiltVelocity * dt;
      this.beamContainer.setRotation(this.currentTilt);
      const cos = Math.cos(this.currentTilt);
      const sin = Math.sin(this.currentTilt);
      const pivotY = this.beamContainer.y;
      this.leftPanContainer.setPosition(-this.beamHalfLen * cos, pivotY - this.beamHalfLen * sin);
      this.rightPanContainer.setPosition(this.beamHalfLen * cos, pivotY + this.beamHalfLen * sin);
      if (this.laserTargetSide !== "none") {
        const pan = this.laserTargetSide === "left" ? this.leftPanContainer : this.rightPanContainer;
        const sweepY = pan.y + this.panDrop - 12 - this.laserProgress.t * 95;
        this.laserGfx.clear();
        this.laserGfx.lineStyle(4, 440020, 0.9);
        this.laserGfx.beginPath();
        this.laserGfx.moveTo(pan.x - 56, sweepY);
        this.laserGfx.lineTo(pan.x + 56, sweepY);
        this.laserGfx.strokePath();
        this.laserGfx.lineStyle(2, 16777215, 0.95);
        this.laserGfx.beginPath();
        this.laserGfx.moveTo(pan.x - 48, sweepY);
        this.laserGfx.lineTo(pan.x + 48, sweepY);
        this.laserGfx.strokePath();
      }
      const w = this.scale.width;
      const h = this.scale.height;
      for (const m of this.motes) {
        m.dot.x += (m.vx + Math.sin(this.elapsed + m.phase) * 4) * dt;
        m.dot.y += m.vy * dt;
        if (m.dot.y < -10) {
          m.dot.y = h + 10;
          m.dot.x = import_phaser.default.Math.Between(20, Math.max(40, w - 20));
        }
        if (m.dot.x < -10) m.dot.x = w + 10;
        if (m.dot.x > w + 10) m.dot.x = -10;
      }
    }
  };

  // src/ui/HudController.ts
  var HudController = class {
    topHud;
    hudAisle;
    hudBudgetVal;
    hudBudgetBar;
    hudTimer;
    hudRating;
    btnHint;
    btnMute;
    hintStrip;
    feedbackToast;
    shelfDock;
    titleModal;
    titleHighscore;
    btnStart;
    couponModal;
    couponKicker;
    couponTitle;
    couponSub;
    couponGrid;
    couponReceipt;
    couponResult;
    btnCouponContinue;
    summaryModal;
    summaryKicker;
    summaryHeadline;
    summaryGrade;
    statSaved;
    statTraps;
    statScore;
    summaryLog;
    btnNextWeek;
    toastTimer = null;
    callbacks;
    constructor(callbacks) {
      this.callbacks = callbacks;
      this.topHud = document.getElementById("top-hud");
      this.hudAisle = document.getElementById("hud-aisle");
      this.hudBudgetVal = document.getElementById("hud-budget-val");
      this.hudBudgetBar = document.getElementById("hud-budget-bar");
      this.hudTimer = document.getElementById("hud-timer");
      this.hudRating = document.getElementById("hud-rating");
      this.btnHint = document.getElementById("btn-hint");
      this.btnMute = document.getElementById("btn-mute");
      this.hintStrip = document.getElementById("hint-strip");
      this.feedbackToast = document.getElementById("feedback-toast");
      this.shelfDock = document.getElementById("shelf-dock");
      this.titleModal = document.getElementById("title-modal");
      this.titleHighscore = document.getElementById("title-highscore");
      this.btnStart = document.getElementById("btn-start");
      this.couponModal = document.getElementById("coupon-modal");
      this.couponKicker = document.getElementById("coupon-kicker");
      this.couponTitle = document.getElementById("coupon-title");
      this.couponSub = document.getElementById("coupon-sub");
      this.couponGrid = document.getElementById("coupon-grid");
      this.couponReceipt = document.getElementById("coupon-receipt");
      this.couponResult = document.getElementById("coupon-result");
      this.btnCouponContinue = document.getElementById("btn-coupon-continue");
      this.summaryModal = document.getElementById("summary-modal");
      this.summaryKicker = document.getElementById("summary-kicker");
      this.summaryHeadline = document.getElementById("summary-headline");
      this.summaryGrade = document.getElementById("summary-grade");
      this.statSaved = document.getElementById("stat-saved");
      this.statTraps = document.getElementById("stat-traps");
      this.statScore = document.getElementById("stat-score");
      this.summaryLog = document.getElementById("summary-log");
      this.btnNextWeek = document.getElementById("btn-next-week");
      this.btnStart.addEventListener("click", () => this.callbacks.onStartAudit());
      this.btnHint.addEventListener("click", () => this.callbacks.onToggleHint());
      this.btnMute.addEventListener("click", () => this.callbacks.onToggleMute());
      this.btnCouponContinue.addEventListener("click", () => this.callbacks.onCouponContinue());
      this.btnNextWeek.addEventListener("click", () => this.callbacks.onNextWeek());
    }
    setMuted(muted) {
      this.btnMute.textContent = muted ? "MUTED" : "SFX ON";
    }
    showTitle(save) {
      this.topHud.classList.add("hidden");
      this.shelfDock.classList.add("hidden");
      this.hintStrip.classList.add("hidden");
      this.feedbackToast.classList.add("hidden");
      this.couponModal.classList.add("hidden");
      this.summaryModal.classList.add("hidden");
      this.titleModal.classList.remove("hidden");
      if (save.highScore > 0) {
        this.titleHighscore.classList.remove("hidden");
        this.titleHighscore.innerHTML = `<span>Best Audit: <strong class="mono">${save.highScore}</strong></span> \xB7 <span>Grade <strong>${save.bestGrade ?? "A"}</strong></span> \xB7 <span>Weeks: <strong>${save.weeksCompleted}</strong></span>`;
      } else {
        this.titleHighscore.classList.add("hidden");
      }
    }
    showPlaying() {
      this.titleModal.classList.add("hidden");
      this.couponModal.classList.add("hidden");
      this.summaryModal.classList.add("hidden");
      this.topHud.classList.remove("hidden");
      this.shelfDock.classList.remove("hidden");
    }
    updateHud(state, aisleName) {
      this.hudAisle.textContent = `AISLE ${state.aisleIndex + 1}/${state.totalAisles} \xB7 ${aisleName.toUpperCase()}`;
      const pct = Math.max(0, Math.min(100, state.budget / state.budgetStart * 100));
      this.hudBudgetVal.textContent = formatMoney(Math.max(0, state.budget));
      this.hudBudgetVal.classList.toggle("low", pct < 25);
      this.hudBudgetBar.style.width = `${pct}%`;
      this.hudBudgetBar.classList.remove("warn", "danger");
      if (pct < 25) this.hudBudgetBar.classList.add("danger");
      else if (pct < 50) this.hudBudgetBar.classList.add("warn");
      const secs = Math.max(0, Math.ceil(state.timeLeft));
      const mins = Math.floor(secs / 60);
      const rem = secs % 60;
      this.hudTimer.textContent = `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
      this.hudTimer.classList.toggle("urgent", secs <= 20);
      this.hudRating.textContent = state.grade;
      this.hudRating.className = `rating-badge grade-${state.grade}`;
    }
    setHint(visible, aisle, scannedOpt) {
      this.btnHint.classList.toggle("active", visible);
      if (!visible || !aisle) {
        this.hintStrip.classList.add("hidden");
        return;
      }
      this.hintStrip.classList.remove("hidden");
      const unit = aisle.unit;
      if (scannedOpt) {
        const unitsOf100 = scannedOpt.amount / 100;
        const uCost = getUnitPricePer100(scannedOpt);
        this.hintStrip.innerHTML = `<strong>Math Tip:</strong> ${scannedOpt.label}: <span class="mono">${formatMoney(scannedOpt.price)} \xF7 ${unitsOf100} = $${uCost.toFixed(2)}/100${unit}</span>. Lower cost per 100${unit} wins!`;
      } else {
        this.hintStrip.innerHTML = `<strong>Math Tip:</strong> Divide price by (weight \xF7 100) to find cost per 100${unit} \u2014 or tap <strong>SCAN</strong> to weigh packs on the fulcrum!`;
      }
    }
    showToast(message, kind, durationMs = 2300) {
      if (this.toastTimer !== null) {
        window.clearTimeout(this.toastTimer);
      }
      this.feedbackToast.textContent = message;
      this.feedbackToast.className = kind === "info" ? "" : kind;
      this.feedbackToast.classList.remove("hidden");
      this.toastTimer = window.setTimeout(() => {
        this.feedbackToast.classList.add("hidden");
        this.toastTimer = null;
      }, durationMs);
    }
    renderShelf(aisle, scannedIds, locked) {
      this.shelfDock.innerHTML = "";
      const best = getBestOption(aisle.options);
      const maxUnit = Math.max(...aisle.options.map(getUnitPricePer100), 0.01);
      const minUnit = Math.min(...aisle.options.map(getUnitPricePer100));
      aisle.options.forEach((opt, idx) => {
        const isScanned = scannedIds.has(opt.id);
        const uPrice = getUnitPricePer100(opt);
        const barPct = Math.round(uPrice / maxUnit * 100);
        let cardClass = "product-card";
        if (isScanned) {
          cardClass += " scanned";
          if (scannedIds.size >= 2) {
            if (opt.id === best.id) cardClass += " best-scanned";
            else if (opt.trapType === "shrinkflation" || opt.trapType === "bulk_trap") {
              cardClass += " trap-scanned";
            }
          }
        }
        const card = document.createElement("div");
        card.className = cardClass;
        card.dataset.optionId = opt.id;
        let badgeHtml = "";
        if (isScanned && opt.previousAmount) {
          badgeHtml = `<span class="promo-tag shrink-revealed">SHRUNK: ${opt.previousAmount}${opt.unit} \u2192 ${opt.amount}${opt.unit}</span>`;
        } else if (opt.shelfBadge) {
          badgeHtml = `<span class="promo-tag">${opt.shelfBadge}</span>`;
        }
        let fillClass = "unit-bar-fill";
        if (isScanned) {
          if (Math.abs(uPrice - minUnit) < 1e-3) fillClass += " best";
          else if (uPrice >= maxUnit - 1e-3) fillClass += " worst";
          else fillClass += " mid";
        }
        card.innerHTML = `
        <div class="card-top">
          <div class="card-thumb-wrap">
            <img src="assets/sprites/${opt.spriteKey}.png" alt="${opt.label}" style="transform: scale(${0.86 + (opt.visualScale - 0.9) * 0.65}); transform-origin: bottom center;" />
          </div>
          <div class="card-meta">
            <div class="card-badge-row">${badgeHtml}</div>
            <div class="card-name">${idx + 1}. ${opt.label}</div>
          </div>
        </div>
        <div class="price-weight-row">
          <span class="card-price">${formatMoney(opt.price)}</span>
          <span class="card-weight">${opt.amount}${opt.unit}</span>
        </div>
        <div class="unit-bar-box">
          <div class="unit-bar-label">
            <span>Unit Cost</span>
            <span class="unit-val">${isScanned ? formatUnitPrice(opt) : "Tap Scan"}</span>
          </div>
          <div class="unit-bar-track">
            <div class="${fillClass}" style="width: ${isScanned ? barPct : 0}%"></div>
          </div>
        </div>
        <div class="card-actions">
          <button class="btn-scan" type="button" ${locked ? "disabled" : ""}>${isScanned ? "WEIGH" : "SCAN"}</button>
          <button class="btn-pick" type="button" ${locked ? "disabled" : ""}>PICK</button>
        </div>
      `;
        const btnScan = card.querySelector(".btn-scan");
        const btnPick = card.querySelector(".btn-pick");
        btnScan.addEventListener("click", (e) => {
          e.stopPropagation();
          this.callbacks.onScanOption(opt.id);
        });
        btnPick.addEventListener("click", (e) => {
          e.stopPropagation();
          this.callbacks.onPickOption(opt.id);
        });
        card.addEventListener("click", () => {
          if (!locked) this.callbacks.onScanOption(opt.id);
        });
        this.shelfDock.appendChild(card);
      });
    }
    showCouponChallenge(challenge, subtotal, appliedOrder, resultInfo) {
      this.couponModal.classList.remove("hidden");
      this.couponKicker.textContent = challenge.kicker;
      this.couponTitle.textContent = challenge.title;
      this.couponSub.textContent = appliedOrder.length === 0 ? "Choose which coupon to scan FIRST to maximize your savings!" : appliedOrder.length === 1 ? "Now tap your 2nd coupon to finish stacking!" : "Receipt calculated!";
      this.couponGrid.innerHTML = "";
      challenge.coupons.forEach((c) => {
        const usedIdx = appliedOrder.findIndex((a) => a.id === c.id);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `coupon-ticket${usedIdx >= 0 ? " used" : ""}`;
        btn.disabled = usedIdx >= 0;
        btn.innerHTML = `
        <div class="coupon-big">${c.label}</div>
        <div class="coupon-desc">${usedIdx >= 0 ? `Applied #${usedIdx + 1}` : c.sublabel}</div>
      `;
        btn.addEventListener("click", () => this.callbacks.onApplyCoupon(c.id));
        this.couponGrid.appendChild(btn);
      });
      let running = subtotal;
      const lines = [
        `<div class="receipt-line"><span>Basket Subtotal</span><span>${formatMoney(subtotal)}</span></div>`
      ];
      appliedOrder.forEach((c, i) => {
        let disc = 0;
        if (c.kind === "percent") {
          disc = running * (c.value / 100);
        } else {
          disc = Math.min(running, c.value);
        }
        running = Math.max(0, running - disc);
        lines.push(
          `<div class="receipt-line discount"><span>#${i + 1} ${c.label}</span><span>-${formatMoney(disc)}</span></div>`
        );
      });
      if (challenge.taxRate > 0 && appliedOrder.length === 2) {
        lines.push(
          `<div class="receipt-line"><span>Sales Tax (${Math.round(challenge.taxRate * 100)}%)</span><span>+${formatMoney(resultInfo.taxAmount)}</span></div>`
        );
      }
      const displayTotal = appliedOrder.length === 2 ? resultInfo.finalTotal : running;
      lines.push(
        `<div class="receipt-line total"><span>${appliedOrder.length === 2 ? "FINAL TOTAL" : "CURRENT TOTAL"}</span><span>${formatMoney(displayTotal)}</span></div>`
      );
      this.couponReceipt.innerHTML = lines.join("");
      if (resultInfo.done) {
        this.couponResult.classList.remove("hidden", "good", "suboptimal");
        if (resultInfo.optimal) {
          this.couponResult.classList.add("good");
          this.couponResult.textContent = `SMART STACK! Applying % OFF before $ OFF saved you ${formatMoney(resultInfo.savedAmount)} (+250 bonus pts)!`;
        } else {
          this.couponResult.classList.add("suboptimal");
          this.couponResult.textContent = `SUBOPTIMAL ORDER! Applying % OFF first would have saved ${formatMoney(resultInfo.missedSavings)} more!`;
        }
        this.btnCouponContinue.classList.remove("hidden");
      } else {
        this.couponResult.classList.add("hidden");
        this.btnCouponContinue.classList.add("hidden");
      }
    }
    showSummary(state, records, reason) {
      this.couponModal.classList.add("hidden");
      this.shelfDock.classList.add("hidden");
      this.hintStrip.classList.add("hidden");
      this.summaryModal.classList.remove("hidden");
      this.summaryKicker.textContent = `WEEK ${state.week} AUDIT RECEIPT`;
      if (reason === "timeout") {
        this.summaryHeadline.textContent = "Checkout Closed!";
      } else if (reason === "overbudget") {
        this.summaryHeadline.textContent = "Budget Blown!";
      } else if (state.grade === "S") {
        this.summaryHeadline.textContent = "Master Auditor!";
      } else if (state.grade === "A") {
        this.summaryHeadline.textContent = "Savvy Shopper!";
      } else {
        this.summaryHeadline.textContent = "Audit Complete!";
      }
      this.summaryGrade.textContent = state.grade;
      this.summaryGrade.className = `summary-grade-big grade-${state.grade}`;
      this.statSaved.textContent = formatMoney(Math.max(0, state.budget));
      this.statTraps.textContent = `${state.trapsAvoided}/${state.totalAisles}`;
      this.statScore.textContent = String(state.score);
      this.summaryLog.innerHTML = records.map(
        (r) => `
      <div class="audit-log-row">
        <span><strong>${r.aisleName}:</strong> ${r.pickedLabel} (${formatMoney(r.pickedPrice)})</span>
        <span class="${r.wasBest ? "log-ok" : "log-trap"}">
          ${r.wasBest ? `\u2713 $${r.pickedUnitCost.toFixed(2)}/100${r.unit}` : `\u2717 Trap (-$${r.penalty.toFixed(2)})`}
        </span>
      </div>`
      ).join("");
      this.btnNextWeek.textContent = reason === "completed" ? `START WEEK ${state.week + 1}` : "TRY AGAIN";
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
  var TRACKS = {
    bgm: "assets/audio/bgm_market.mp3",
    scanner_beep: "assets/audio/scanner_beep.wav",
    scale_tip: "assets/audio/scale_tip.wav",
    cha_ching: "assets/audio/cha_ching.wav",
    trap_buzzer: "assets/audio/trap_buzzer.wav",
    coupon_snip: "assets/audio/coupon_snip.wav",
    ui_click: "assets/audio/ui_click.wav"
  };
  var MarketAudio = class {
    mgr;
    loaded = false;
    loadingPromise = null;
    bgmStarted = false;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.72,
        muteStorageKey: "shrinkflation_audit_muted",
        defaultSfxMinGapMs: 40
      });
    }
    async unlockAndLoad() {
      this.mgr.unlock();
      if (this.loaded) return;
      if (!this.loadingPromise) {
        this.loadingPromise = this.mgr.load(TRACKS).then(() => {
          this.loaded = true;
          if (!this.bgmStarted) {
            this.bgmStarted = true;
            this.mgr.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
          }
        });
      }
      return this.loadingPromise;
    }
    startBgm() {
      this.mgr.unlock();
      if (this.loaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 500 });
      } else if (!this.loaded) {
        void this.unlockAndLoad();
      }
    }
    play(key, rate = 1) {
      this.mgr.unlock();
      if (!this.loaded) {
        void this.unlockAndLoad();
        return;
      }
      this.mgr.playSfx(key, { rate, jitter: 0.04 });
    }
    toggleMute() {
      const muted = this.mgr.toggleMute();
      return muted;
    }
    isMuted() {
      return this.mgr.isMuted();
    }
  };

  // src/main.ts
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    highScore: 0,
    bestGrade: null,
    weeksCompleted: 0
  };
  var TRAP_PENALTY = 2;
  var AuditGameController = class {
    bus = new eventemitter3_default();
    audio = new MarketAudio();
    hud;
    phaserGame;
    save = { ...DEFAULT_SAVE };
    weekNumber = 1;
    plan = getWeekPlan(1);
    screen = "title";
    paused = false;
    aisleIndex = 0;
    budget = 34;
    spent = 0;
    basketSubtotal = 0;
    timeLeft = 120;
    score = 0;
    trapsAvoided = 0;
    trapsHit = 0;
    couponsOptimal = 0;
    scannedCount = 0;
    hintVisible = false;
    pickLocked = false;
    records = [];
    scannedIds = /* @__PURE__ */ new Set();
    scaleLeft = null;
    scaleRight = null;
    lastScanned = null;
    // Active coupon challenge state
    activeCouponChallenge = null;
    activeCouponOrder = [];
    couponPhase = null;
    lastTickMs = performance.now();
    rafId = 0;
    endReason = "completed";
    constructor() {
      this.hud = new HudController({
        onStartAudit: () => this.startAudit(1),
        onScanOption: (id) => this.scanOption(id),
        onPickOption: (id) => this.pickOption(id),
        onToggleHint: () => this.toggleHint(),
        onToggleMute: () => this.toggleMute(),
        onApplyCoupon: (id) => this.applyCoupon(id),
        onCouponContinue: () => this.finishCouponPhase(),
        onNextWeek: () => {
          const nextW = this.endReason === "completed" ? this.weekNumber + 1 : this.weekNumber;
          this.startAudit(nextW);
        }
      });
      this.phaserGame = new import_phaser2.default.Game({
        type: import_phaser2.default.AUTO,
        parent: "phaser-container",
        width: window.innerWidth,
        height: window.innerHeight,
        backgroundColor: "#e6f4ef",
        scale: {
          mode: import_phaser2.default.Scale.RESIZE,
          autoCenter: import_phaser2.default.Scale.NO_CENTER
        },
        render: {
          antialias: true,
          mipmapFilter: "LINEAR_MIPMAP_LINEAR"
        },
        scene: [new MarketScene(this.bus)]
      });
      this.phaserGame.canvas?.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
      });
      this.hud.setMuted(this.audio.isMuted());
      this.bindKeyboard();
      this.registerWindowHandle();
      void this.hydrateSave();
      this.lastTickMs = performance.now();
      this.rafId = requestAnimationFrame((now) => this.tick(now));
    }
    async hydrateSave() {
      try {
        const loaded = await loadState("shrinkflation_audit_save", DEFAULT_SAVE);
        if (loaded && typeof loaded === "object") {
          this.save = {
            ...DEFAULT_SAVE,
            ...loaded,
            highScore: Number.isFinite(loaded.highScore) ? Number(loaded.highScore) : 0,
            weeksCompleted: Number.isFinite(loaded.weeksCompleted) ? Number(loaded.weeksCompleted) : 0
          };
        }
      } catch {
        this.save = { ...DEFAULT_SAVE };
      }
      if (this.screen === "title") {
        this.hud.showTitle(this.save);
      }
      registerAutoSave(() => ({ shrinkflation_audit_save: this.save }), { intervalMs: 15e3 });
    }
    persistSave() {
      void saveState("shrinkflation_audit_save", this.save);
    }
    bindKeyboard() {
      window.addEventListener("keydown", (e) => {
        if (e.key === "m" || e.key === "M") {
          this.toggleMute();
          return;
        }
        if (this.screen === "title" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.startAudit(1);
          return;
        }
        if (this.screen === "playing" && !this.pickLocked) {
          const aisle = this.plan.aisles[this.aisleIndex];
          if (!aisle) return;
          if (e.key === "1" && aisle.options[0]) this.scanOption(aisle.options[0].id);
          if (e.key === "2" && aisle.options[1]) this.scanOption(aisle.options[1].id);
          if (e.key === "3" && aisle.options[2]) this.scanOption(aisle.options[2].id);
          if (e.key === "h" || e.key === "H") this.toggleHint();
        }
      });
    }
    computeGrade() {
      const totalChecked = this.trapsAvoided + this.trapsHit;
      if (this.budget < 0) return "C";
      if (totalChecked === 0) return "S";
      const acc = this.trapsAvoided / totalChecked;
      if (acc >= 0.99 && this.trapsHit === 0) return "S";
      if (acc >= 0.78) return "A";
      if (acc >= 0.5) return "B";
      return "C";
    }
    getSnapshot() {
      return {
        screen: this.screen,
        week: this.weekNumber,
        aisleIndex: this.aisleIndex,
        totalAisles: this.plan.aisles.length,
        budget: Math.round(this.budget * 100) / 100,
        budgetStart: this.plan.budget,
        spent: Math.round(this.spent * 100) / 100,
        timeLeft: Math.round(this.timeLeft * 10) / 10,
        score: this.score,
        grade: this.computeGrade(),
        trapsAvoided: this.trapsAvoided,
        trapsHit: this.trapsHit,
        lives: Math.max(0, 3 - this.trapsHit),
        player: {
          scannedCount: this.scannedCount,
          couponsOptimal: this.couponsOptimal
        }
      };
    }
    registerWindowHandle() {
      const self = this;
      window.game = {
        get state() {
          return self.getSnapshot();
        },
        sim(seconds) {
          self.stepSimulation(seconds);
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
        },
        startAudit() {
          self.startAudit(1);
        }
      };
    }
    startAudit(weekNum) {
      void this.audio.unlockAndLoad();
      this.audio.play("ui_click");
      this.weekNumber = weekNum;
      this.plan = getWeekPlan(weekNum);
      this.screen = "playing";
      this.paused = false;
      this.aisleIndex = 0;
      this.budget = this.plan.budget;
      this.spent = 0;
      this.basketSubtotal = 0;
      this.timeLeft = this.plan.timeLimitSeconds;
      this.score = 0;
      this.trapsAvoided = 0;
      this.trapsHit = 0;
      this.couponsOptimal = 0;
      this.scannedCount = 0;
      this.records = [];
      this.pickLocked = false;
      this.hintVisible = false;
      this.bus.emit("game:mode", "playing");
      this.hud.showPlaying();
      this.loadCurrentAisle();
    }
    loadCurrentAisle() {
      const aisle = this.plan.aisles[this.aisleIndex];
      if (!aisle) return;
      this.scannedIds.clear();
      this.scaleLeft = null;
      this.scaleRight = null;
      this.lastScanned = null;
      this.pickLocked = false;
      this.bus.emit("scale:compare", {
        left: null,
        right: null,
        laserSide: "none"
      });
      this.hud.updateHud(this.getSnapshot(), aisle.aisleName);
      this.hud.setHint(this.hintVisible, aisle, null);
      this.hud.renderShelf(aisle, this.scannedIds, false);
    }
    scanOption(optionId) {
      if (this.screen !== "playing" || this.pickLocked) return;
      const aisle = this.plan.aisles[this.aisleIndex];
      const opt = aisle?.options.find((o) => o.id === optionId);
      if (!opt) return;
      this.audio.play("scanner_beep");
      const isNewScan = !this.scannedIds.has(opt.id);
      if (isNewScan) {
        this.scannedIds.add(opt.id);
        this.scannedCount += 1;
        navigator.vibrate?.(12);
      }
      this.lastScanned = opt;
      let laserSide = "left";
      if (!this.scaleLeft) {
        this.scaleLeft = opt;
        laserSide = "left";
      } else if (this.scaleLeft.id === opt.id) {
        laserSide = "left";
      } else if (!this.scaleRight) {
        this.scaleRight = opt;
        laserSide = "right";
        this.audio.play("scale_tip");
      } else if (this.scaleRight.id === opt.id) {
        laserSide = "right";
      } else {
        const uL = getUnitPricePer100(this.scaleLeft);
        const uR = getUnitPricePer100(this.scaleRight);
        this.scaleLeft = uL <= uR ? this.scaleLeft : this.scaleRight;
        this.scaleRight = opt;
        laserSide = "right";
        this.audio.play("scale_tip");
      }
      this.bus.emit("scale:compare", {
        left: this.scaleLeft,
        right: this.scaleRight,
        laserSide
      });
      if (opt.previousAmount && isNewScan) {
        this.hud.showToast(
          `SHRINKFLATION ALERT! ${opt.label} shrank from ${opt.previousAmount}${opt.unit} \u2192 ${opt.amount}${opt.unit}!`,
          "bad",
          2600
        );
      }
      this.hud.setHint(this.hintVisible, aisle, opt);
      this.hud.renderShelf(aisle, this.scannedIds, false);
    }
    pickOption(optionId) {
      if (this.screen !== "playing" || this.pickLocked) return;
      const aisle = this.plan.aisles[this.aisleIndex];
      const opt = aisle?.options.find((o) => o.id === optionId);
      if (!opt) return;
      this.pickLocked = true;
      const best = getBestOption(aisle.options);
      const isBest = opt.id === best.id;
      const uPicked = getUnitPricePer100(opt);
      const uBest = getUnitPricePer100(best);
      const penalty = isBest ? 0 : TRAP_PENALTY;
      this.spent += opt.price + penalty;
      this.basketSubtotal += opt.price;
      this.budget -= opt.price + penalty;
      if (isBest) {
        this.trapsAvoided += 1;
        const scanBonus = this.scannedIds.size >= 2 ? 50 : 0;
        this.score += 200 + scanBonus;
        this.audio.play("cha_ching");
        navigator.vibrate?.(18);
        this.hud.showToast(`\u2713 SMART PICK! ${opt.explanation}`, "good", 2100);
        this.bus.emit("audit:pick", {
          isBest: true,
          label: "BEST UNIT VALUE!",
          sublabel: `+${200 + scanBonus} PTS`
        });
      } else {
        this.trapsHit += 1;
        this.score = Math.max(0, this.score - 50);
        this.audio.play("trap_buzzer");
        navigator.vibrate?.([25, 30, 25]);
        const trapLabel = opt.trapType === "shrinkflation" ? "SHRINKFLATION TRAP!" : opt.trapType === "bulk_trap" ? "BULK TRAP!" : "OVERPRICED PACK!";
        this.hud.showToast(`\u2717 ${opt.explanation} (-${formatMoney(penalty)} penalty)`, "bad", 2500);
        this.bus.emit("audit:pick", {
          isBest: false,
          label: trapLabel,
          sublabel: `-${formatMoney(penalty)} PENALTY`
        });
      }
      this.records.push({
        aisleName: aisle.aisleName,
        pickedLabel: opt.label,
        pickedPrice: opt.price,
        pickedUnitCost: uPicked,
        bestUnitCost: uBest,
        unit: opt.unit,
        wasBest: isBest,
        trapType: opt.trapType,
        penalty
      });
      aisle.options.forEach((o) => this.scannedIds.add(o.id));
      this.hud.renderShelf(aisle, this.scannedIds, true);
      this.hud.updateHud(this.getSnapshot(), aisle.aisleName);
      window.setTimeout(() => {
        if (this.screen !== "playing") return;
        if (this.budget < 0) {
          this.endWeek("overbudget");
          return;
        }
        if (this.aisleIndex === 2) {
          this.openCouponChallenge(this.plan.midCoupon, "mid");
          return;
        }
        if (this.aisleIndex >= this.plan.aisles.length - 1) {
          this.openCouponChallenge(this.plan.finalCoupon, "final");
          return;
        }
        this.aisleIndex += 1;
        this.loadCurrentAisle();
      }, 1050);
    }
    openCouponChallenge(challenge, phase) {
      this.screen = "coupon";
      this.couponPhase = phase;
      this.activeCouponChallenge = challenge;
      this.activeCouponOrder = [];
      this.bus.emit("game:mode", "coupon");
      this.audio.play("ui_click");
      this.hud.showCouponChallenge(challenge, this.basketSubtotal, [], {
        done: false,
        optimal: false,
        finalTotal: this.basketSubtotal,
        savedAmount: 0,
        missedSavings: 0,
        taxAmount: 0
      });
    }
    computeCouponOutcome(subtotal, order, taxRate) {
      let running = subtotal;
      for (const c of order) {
        const disc = c.kind === "percent" ? running * (c.value / 100) : Math.min(running, c.value);
        running = Math.max(0, running - disc);
      }
      const discountTotal = subtotal - running;
      const taxAmount = running * taxRate;
      const finalTotal = running + taxAmount;
      return { finalTotal, discountTotal, taxAmount };
    }
    applyCoupon(couponId) {
      if (this.screen !== "coupon" || !this.activeCouponChallenge) return;
      if (this.activeCouponOrder.some((c2) => c2.id === couponId)) return;
      const c = this.activeCouponChallenge.coupons.find((x) => x.id === couponId);
      if (!c) return;
      this.audio.play("coupon_snip");
      this.activeCouponOrder.push(c);
      const done = this.activeCouponOrder.length === 2;
      const ch = this.activeCouponChallenge;
      const sub = this.basketSubtotal;
      const playerOut = this.computeCouponOutcome(sub, this.activeCouponOrder, ch.taxRate);
      const orderA = [ch.coupons[0], ch.coupons[1]];
      const orderB = [ch.coupons[1], ch.coupons[0]];
      const outA = this.computeCouponOutcome(sub, orderA, ch.taxRate);
      const outB = this.computeCouponOutcome(sub, orderB, ch.taxRate);
      const bestFinal = Math.min(outA.finalTotal, outB.finalTotal);
      const optimal = done && playerOut.finalTotal <= bestFinal + 5e-3;
      const missedSavings = Math.max(0, playerOut.finalTotal - bestFinal);
      if (done) {
        const netBudgetDelta = playerOut.discountTotal - playerOut.taxAmount;
        this.budget += netBudgetDelta;
        this.basketSubtotal = 0;
        if (optimal) {
          this.couponsOptimal += 1;
          this.score += 250;
          this.audio.play("cha_ching");
        } else {
          this.audio.play("trap_buzzer");
        }
        const aisle = this.plan.aisles[this.aisleIndex];
        this.hud.updateHud(this.getSnapshot(), aisle?.aisleName ?? "Checkout");
      }
      this.hud.showCouponChallenge(ch, sub, this.activeCouponOrder, {
        done,
        optimal,
        finalTotal: playerOut.finalTotal,
        savedAmount: playerOut.discountTotal,
        missedSavings,
        taxAmount: playerOut.taxAmount
      });
    }
    finishCouponPhase() {
      if (this.screen !== "coupon") return;
      this.audio.play("ui_click");
      if (this.couponPhase === "final") {
        this.endWeek("completed");
        return;
      }
      this.screen = "playing";
      this.activeCouponChallenge = null;
      this.couponPhase = null;
      this.bus.emit("game:mode", "playing");
      this.hud.showPlaying();
      this.aisleIndex += 1;
      this.loadCurrentAisle();
    }
    endWeek(reason) {
      this.screen = "gameover";
      this.endReason = reason;
      this.bus.emit("game:mode", "gameover");
      if (reason === "completed") {
        this.score += Math.round(Math.max(0, this.budget) * 20 + Math.max(0, this.timeLeft) * 2);
        this.audio.play("cha_ching");
        this.bus.emit("audit:pick", {
          isBest: true,
          label: "WEEK AUDITED!",
          sublabel: `GRADE ${this.computeGrade()}`
        });
      } else {
        this.audio.play("trap_buzzer");
      }
      const grade = this.computeGrade();
      const gradeRank = { S: 4, A: 3, B: 2, C: 1 };
      if (this.score > this.save.highScore) {
        this.save.highScore = this.score;
      }
      if (!this.save.bestGrade || gradeRank[grade] > gradeRank[this.save.bestGrade]) {
        this.save.bestGrade = grade;
      }
      if (reason === "completed") {
        this.save.weeksCompleted += 1;
      }
      this.persistSave();
      this.hud.showSummary(this.getSnapshot(), this.records, reason);
    }
    toggleHint() {
      this.audio.play("ui_click");
      this.hintVisible = !this.hintVisible;
      const aisle = this.plan.aisles[this.aisleIndex] ?? null;
      this.hud.setHint(this.hintVisible, aisle, this.lastScanned);
    }
    toggleMute() {
      const muted = this.audio.toggleMute();
      this.hud.setMuted(muted);
    }
    stepSimulation(dtSeconds) {
      if (this.paused || this.screen !== "playing") return;
      this.timeLeft = Math.max(0, this.timeLeft - dtSeconds);
      const aisle = this.plan.aisles[this.aisleIndex];
      this.hud.updateHud(this.getSnapshot(), aisle?.aisleName ?? "Market");
      if (this.timeLeft <= 0) {
        this.endWeek("timeout");
      }
    }
    tick(nowMs) {
      const dt = Math.min((nowMs - this.lastTickMs) / 1e3, 0.1);
      this.lastTickMs = nowMs;
      this.stepSimulation(dt);
      this.rafId = requestAnimationFrame((t) => this.tick(t));
    }
    dispose() {
      cancelAnimationFrame(this.rafId);
    }
  };
  async function boot() {
    if (document.fonts && document.fonts.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 1200))
      ]);
    }
    new AuditGameController();
  }
  void boot();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLWh1cFF0RS9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uLy4uL2hvbWUvc2FuZGJveC9ub2RlX21vZHVsZXMvZXZlbnRlbWl0dGVyMy9pbmRleC5qcyIsICIuLi9zcmMvbWFpbi50cyIsICIuLi8uLi9ob21lL3NhbmRib3gvbm9kZV9tb2R1bGVzL2V2ZW50ZW1pdHRlcjMvaW5kZXgubWpzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vc3JjL3NjZW5lcy9NYXJrZXRTY2VuZS50cyIsICIuLi9zcmMvZGF0YS9haXNsZXMudHMiLCAiLi4vc3JjL3VpL0h1ZENvbnRyb2xsZXIudHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIm1vZHVsZS5leHBvcnRzID0gZ2xvYmFsVGhpcy5QaGFzZXI7XG4iLCAiJ3VzZSBzdHJpY3QnO1xuXG52YXIgaGFzID0gT2JqZWN0LnByb3RvdHlwZS5oYXNPd25Qcm9wZXJ0eVxuICAsIHByZWZpeCA9ICd+JztcblxuLyoqXG4gKiBDb25zdHJ1Y3RvciB0byBjcmVhdGUgYSBzdG9yYWdlIGZvciBvdXIgYEVFYCBvYmplY3RzLlxuICogQW4gYEV2ZW50c2AgaW5zdGFuY2UgaXMgYSBwbGFpbiBvYmplY3Qgd2hvc2UgcHJvcGVydGllcyBhcmUgZXZlbnQgbmFtZXMuXG4gKlxuICogQGNvbnN0cnVjdG9yXG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBFdmVudHMoKSB7fVxuXG4vL1xuLy8gV2UgdHJ5IHRvIG5vdCBpbmhlcml0IGZyb20gYE9iamVjdC5wcm90b3R5cGVgLiBJbiBzb21lIGVuZ2luZXMgY3JlYXRpbmcgYW5cbi8vIGluc3RhbmNlIGluIHRoaXMgd2F5IGlzIGZhc3RlciB0aGFuIGNhbGxpbmcgYE9iamVjdC5jcmVhdGUobnVsbClgIGRpcmVjdGx5LlxuLy8gSWYgYE9iamVjdC5jcmVhdGUobnVsbClgIGlzIG5vdCBzdXBwb3J0ZWQgd2UgcHJlZml4IHRoZSBldmVudCBuYW1lcyB3aXRoIGFcbi8vIGNoYXJhY3RlciB0byBtYWtlIHN1cmUgdGhhdCB0aGUgYnVpbHQtaW4gb2JqZWN0IHByb3BlcnRpZXMgYXJlIG5vdFxuLy8gb3ZlcnJpZGRlbiBvciB1c2VkIGFzIGFuIGF0dGFjayB2ZWN0b3IuXG4vL1xuaWYgKE9iamVjdC5jcmVhdGUpIHtcbiAgRXZlbnRzLnByb3RvdHlwZSA9IE9iamVjdC5jcmVhdGUobnVsbCk7XG5cbiAgLy9cbiAgLy8gVGhpcyBoYWNrIGlzIG5lZWRlZCBiZWNhdXNlIHRoZSBgX19wcm90b19fYCBwcm9wZXJ0eSBpcyBzdGlsbCBpbmhlcml0ZWQgaW5cbiAgLy8gc29tZSBvbGQgYnJvd3NlcnMgbGlrZSBBbmRyb2lkIDQsIGlQaG9uZSA1LjEsIE9wZXJhIDExIGFuZCBTYWZhcmkgNS5cbiAgLy9cbiAgaWYgKCFuZXcgRXZlbnRzKCkuX19wcm90b19fKSBwcmVmaXggPSBmYWxzZTtcbn1cblxuLyoqXG4gKiBSZXByZXNlbnRhdGlvbiBvZiBhIHNpbmdsZSBldmVudCBsaXN0ZW5lci5cbiAqXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHBhcmFtIHtCb29sZWFufSBbb25jZT1mYWxzZV0gU3BlY2lmeSBpZiB0aGUgbGlzdGVuZXIgaXMgYSBvbmUtdGltZSBsaXN0ZW5lci5cbiAqIEBjb25zdHJ1Y3RvclxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gRUUoZm4sIGNvbnRleHQsIG9uY2UpIHtcbiAgdGhpcy5mbiA9IGZuO1xuICB0aGlzLmNvbnRleHQgPSBjb250ZXh0O1xuICB0aGlzLm9uY2UgPSBvbmNlIHx8IGZhbHNlO1xufVxuXG4vKipcbiAqIEFkZCBhIGxpc3RlbmVyIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7RXZlbnRFbWl0dGVyfSBlbWl0dGVyIFJlZmVyZW5jZSB0byB0aGUgYEV2ZW50RW1pdHRlcmAgaW5zdGFuY2UuXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IGNvbnRleHQgVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHBhcmFtIHtCb29sZWFufSBvbmNlIFNwZWNpZnkgaWYgdGhlIGxpc3RlbmVyIGlzIGEgb25lLXRpbWUgbGlzdGVuZXIuXG4gKiBAcmV0dXJucyB7RXZlbnRFbWl0dGVyfVxuICogQHByaXZhdGVcbiAqL1xuZnVuY3Rpb24gYWRkTGlzdGVuZXIoZW1pdHRlciwgZXZlbnQsIGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIGlmICh0eXBlb2YgZm4gIT09ICdmdW5jdGlvbicpIHtcbiAgICB0aHJvdyBuZXcgVHlwZUVycm9yKCdUaGUgbGlzdGVuZXIgbXVzdCBiZSBhIGZ1bmN0aW9uJyk7XG4gIH1cblxuICB2YXIgbGlzdGVuZXIgPSBuZXcgRUUoZm4sIGNvbnRleHQgfHwgZW1pdHRlciwgb25jZSlcbiAgICAsIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnQ7XG5cbiAgaWYgKCFlbWl0dGVyLl9ldmVudHNbZXZ0XSkgZW1pdHRlci5fZXZlbnRzW2V2dF0gPSBsaXN0ZW5lciwgZW1pdHRlci5fZXZlbnRzQ291bnQrKztcbiAgZWxzZSBpZiAoIWVtaXR0ZXIuX2V2ZW50c1tldnRdLmZuKSBlbWl0dGVyLl9ldmVudHNbZXZ0XS5wdXNoKGxpc3RlbmVyKTtcbiAgZWxzZSBlbWl0dGVyLl9ldmVudHNbZXZ0XSA9IFtlbWl0dGVyLl9ldmVudHNbZXZ0XSwgbGlzdGVuZXJdO1xuXG4gIHJldHVybiBlbWl0dGVyO1xufVxuXG4vKipcbiAqIENsZWFyIGV2ZW50IGJ5IG5hbWUuXG4gKlxuICogQHBhcmFtIHtFdmVudEVtaXR0ZXJ9IGVtaXR0ZXIgUmVmZXJlbmNlIHRvIHRoZSBgRXZlbnRFbWl0dGVyYCBpbnN0YW5jZS5cbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldnQgVGhlIEV2ZW50IG5hbWUuXG4gKiBAcHJpdmF0ZVxuICovXG5mdW5jdGlvbiBjbGVhckV2ZW50KGVtaXR0ZXIsIGV2dCkge1xuICBpZiAoLS1lbWl0dGVyLl9ldmVudHNDb3VudCA9PT0gMCkgZW1pdHRlci5fZXZlbnRzID0gbmV3IEV2ZW50cygpO1xuICBlbHNlIGRlbGV0ZSBlbWl0dGVyLl9ldmVudHNbZXZ0XTtcbn1cblxuLyoqXG4gKiBNaW5pbWFsIGBFdmVudEVtaXR0ZXJgIGludGVyZmFjZSB0aGF0IGlzIG1vbGRlZCBhZ2FpbnN0IHRoZSBOb2RlLmpzXG4gKiBgRXZlbnRFbWl0dGVyYCBpbnRlcmZhY2UuXG4gKlxuICogQGNvbnN0cnVjdG9yXG4gKiBAcHVibGljXG4gKi9cbmZ1bmN0aW9uIEV2ZW50RW1pdHRlcigpIHtcbiAgdGhpcy5fZXZlbnRzID0gbmV3IEV2ZW50cygpO1xuICB0aGlzLl9ldmVudHNDb3VudCA9IDA7XG59XG5cbi8qKlxuICogUmV0dXJuIGFuIGFycmF5IGxpc3RpbmcgdGhlIGV2ZW50cyBmb3Igd2hpY2ggdGhlIGVtaXR0ZXIgaGFzIHJlZ2lzdGVyZWRcbiAqIGxpc3RlbmVycy5cbiAqXG4gKiBAcmV0dXJucyB7QXJyYXl9XG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuZXZlbnROYW1lcyA9IGZ1bmN0aW9uIGV2ZW50TmFtZXMoKSB7XG4gIHZhciBuYW1lcyA9IFtdXG4gICAgLCBldmVudHNcbiAgICAsIG5hbWU7XG5cbiAgaWYgKHRoaXMuX2V2ZW50c0NvdW50ID09PSAwKSByZXR1cm4gbmFtZXM7XG5cbiAgZm9yIChuYW1lIGluIChldmVudHMgPSB0aGlzLl9ldmVudHMpKSB7XG4gICAgaWYgKGhhcy5jYWxsKGV2ZW50cywgbmFtZSkpIG5hbWVzLnB1c2gocHJlZml4ID8gbmFtZS5zbGljZSgxKSA6IG5hbWUpO1xuICB9XG5cbiAgaWYgKE9iamVjdC5nZXRPd25Qcm9wZXJ0eVN5bWJvbHMpIHtcbiAgICByZXR1cm4gbmFtZXMuY29uY2F0KE9iamVjdC5nZXRPd25Qcm9wZXJ0eVN5bWJvbHMoZXZlbnRzKSk7XG4gIH1cblxuICByZXR1cm4gbmFtZXM7XG59O1xuXG4vKipcbiAqIFJldHVybiB0aGUgbGlzdGVuZXJzIHJlZ2lzdGVyZWQgZm9yIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge0FycmF5fSBUaGUgcmVnaXN0ZXJlZCBsaXN0ZW5lcnMuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUubGlzdGVuZXJzID0gZnVuY3Rpb24gbGlzdGVuZXJzKGV2ZW50KSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50XG4gICAgLCBoYW5kbGVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmICghaGFuZGxlcnMpIHJldHVybiBbXTtcbiAgaWYgKGhhbmRsZXJzLmZuKSByZXR1cm4gW2hhbmRsZXJzLmZuXTtcblxuICBmb3IgKHZhciBpID0gMCwgbCA9IGhhbmRsZXJzLmxlbmd0aCwgZWUgPSBuZXcgQXJyYXkobCk7IGkgPCBsOyBpKyspIHtcbiAgICBlZVtpXSA9IGhhbmRsZXJzW2ldLmZuO1xuICB9XG5cbiAgcmV0dXJuIGVlO1xufTtcblxuLyoqXG4gKiBSZXR1cm4gdGhlIG51bWJlciBvZiBsaXN0ZW5lcnMgbGlzdGVuaW5nIHRvIGEgZ2l2ZW4gZXZlbnQuXG4gKlxuICogQHBhcmFtIHsoU3RyaW5nfFN5bWJvbCl9IGV2ZW50IFRoZSBldmVudCBuYW1lLlxuICogQHJldHVybnMge051bWJlcn0gVGhlIG51bWJlciBvZiBsaXN0ZW5lcnMuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUubGlzdGVuZXJDb3VudCA9IGZ1bmN0aW9uIGxpc3RlbmVyQ291bnQoZXZlbnQpIHtcbiAgdmFyIGV2dCA9IHByZWZpeCA/IHByZWZpeCArIGV2ZW50IDogZXZlbnRcbiAgICAsIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmICghbGlzdGVuZXJzKSByZXR1cm4gMDtcbiAgaWYgKGxpc3RlbmVycy5mbikgcmV0dXJuIDE7XG4gIHJldHVybiBsaXN0ZW5lcnMubGVuZ3RoO1xufTtcblxuLyoqXG4gKiBDYWxscyBlYWNoIG9mIHRoZSBsaXN0ZW5lcnMgcmVnaXN0ZXJlZCBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcmV0dXJucyB7Qm9vbGVhbn0gYHRydWVgIGlmIHRoZSBldmVudCBoYWQgbGlzdGVuZXJzLCBlbHNlIGBmYWxzZWAuXG4gKiBAcHVibGljXG4gKi9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuZW1pdCA9IGZ1bmN0aW9uIGVtaXQoZXZlbnQsIGExLCBhMiwgYTMsIGE0LCBhNSkge1xuICB2YXIgZXZ0ID0gcHJlZml4ID8gcHJlZml4ICsgZXZlbnQgOiBldmVudDtcblxuICBpZiAoIXRoaXMuX2V2ZW50c1tldnRdKSByZXR1cm4gZmFsc2U7XG5cbiAgdmFyIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdXG4gICAgLCBsZW4gPSBhcmd1bWVudHMubGVuZ3RoXG4gICAgLCBhcmdzXG4gICAgLCBpO1xuXG4gIGlmIChsaXN0ZW5lcnMuZm4pIHtcbiAgICBpZiAobGlzdGVuZXJzLm9uY2UpIHRoaXMucmVtb3ZlTGlzdGVuZXIoZXZlbnQsIGxpc3RlbmVycy5mbiwgdW5kZWZpbmVkLCB0cnVlKTtcblxuICAgIHN3aXRjaCAobGVuKSB7XG4gICAgICBjYXNlIDE6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCksIHRydWU7XG4gICAgICBjYXNlIDI6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEpLCB0cnVlO1xuICAgICAgY2FzZSAzOiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiksIHRydWU7XG4gICAgICBjYXNlIDQ6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyLCBhMyksIHRydWU7XG4gICAgICBjYXNlIDU6IHJldHVybiBsaXN0ZW5lcnMuZm4uY2FsbChsaXN0ZW5lcnMuY29udGV4dCwgYTEsIGEyLCBhMywgYTQpLCB0cnVlO1xuICAgICAgY2FzZSA2OiByZXR1cm4gbGlzdGVuZXJzLmZuLmNhbGwobGlzdGVuZXJzLmNvbnRleHQsIGExLCBhMiwgYTMsIGE0LCBhNSksIHRydWU7XG4gICAgfVxuXG4gICAgZm9yIChpID0gMSwgYXJncyA9IG5ldyBBcnJheShsZW4gLTEpOyBpIDwgbGVuOyBpKyspIHtcbiAgICAgIGFyZ3NbaSAtIDFdID0gYXJndW1lbnRzW2ldO1xuICAgIH1cblxuICAgIGxpc3RlbmVycy5mbi5hcHBseShsaXN0ZW5lcnMuY29udGV4dCwgYXJncyk7XG4gIH0gZWxzZSB7XG4gICAgdmFyIGxlbmd0aCA9IGxpc3RlbmVycy5sZW5ndGhcbiAgICAgICwgajtcblxuICAgIGZvciAoaSA9IDA7IGkgPCBsZW5ndGg7IGkrKykge1xuICAgICAgaWYgKGxpc3RlbmVyc1tpXS5vbmNlKSB0aGlzLnJlbW92ZUxpc3RlbmVyKGV2ZW50LCBsaXN0ZW5lcnNbaV0uZm4sIHVuZGVmaW5lZCwgdHJ1ZSk7XG5cbiAgICAgIHN3aXRjaCAobGVuKSB7XG4gICAgICAgIGNhc2UgMTogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQpOyBicmVhaztcbiAgICAgICAgY2FzZSAyOiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCwgYTEpOyBicmVhaztcbiAgICAgICAgY2FzZSAzOiBsaXN0ZW5lcnNbaV0uZm4uY2FsbChsaXN0ZW5lcnNbaV0uY29udGV4dCwgYTEsIGEyKTsgYnJlYWs7XG4gICAgICAgIGNhc2UgNDogbGlzdGVuZXJzW2ldLmZuLmNhbGwobGlzdGVuZXJzW2ldLmNvbnRleHQsIGExLCBhMiwgYTMpOyBicmVhaztcbiAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICBpZiAoIWFyZ3MpIGZvciAoaiA9IDEsIGFyZ3MgPSBuZXcgQXJyYXkobGVuIC0xKTsgaiA8IGxlbjsgaisrKSB7XG4gICAgICAgICAgICBhcmdzW2ogLSAxXSA9IGFyZ3VtZW50c1tqXTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICBsaXN0ZW5lcnNbaV0uZm4uYXBwbHkobGlzdGVuZXJzW2ldLmNvbnRleHQsIGFyZ3MpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJldHVybiB0cnVlO1xufTtcblxuLyoqXG4gKiBBZGQgYSBsaXN0ZW5lciBmb3IgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBUaGUgbGlzdGVuZXIgZnVuY3Rpb24uXG4gKiBAcGFyYW0geyp9IFtjb250ZXh0PXRoaXNdIFRoZSBjb250ZXh0IHRvIGludm9rZSB0aGUgbGlzdGVuZXIgd2l0aC5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5vbiA9IGZ1bmN0aW9uIG9uKGV2ZW50LCBmbiwgY29udGV4dCkge1xuICByZXR1cm4gYWRkTGlzdGVuZXIodGhpcywgZXZlbnQsIGZuLCBjb250ZXh0LCBmYWxzZSk7XG59O1xuXG4vKipcbiAqIEFkZCBhIG9uZS10aW1lIGxpc3RlbmVyIGZvciBhIGdpdmVuIGV2ZW50LlxuICpcbiAqIEBwYXJhbSB7KFN0cmluZ3xTeW1ib2wpfSBldmVudCBUaGUgZXZlbnQgbmFtZS5cbiAqIEBwYXJhbSB7RnVuY3Rpb259IGZuIFRoZSBsaXN0ZW5lciBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gW2NvbnRleHQ9dGhpc10gVGhlIGNvbnRleHQgdG8gaW52b2tlIHRoZSBsaXN0ZW5lciB3aXRoLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLm9uY2UgPSBmdW5jdGlvbiBvbmNlKGV2ZW50LCBmbiwgY29udGV4dCkge1xuICByZXR1cm4gYWRkTGlzdGVuZXIodGhpcywgZXZlbnQsIGZuLCBjb250ZXh0LCB0cnVlKTtcbn07XG5cbi8qKlxuICogUmVtb3ZlIHRoZSBsaXN0ZW5lcnMgb2YgYSBnaXZlbiBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gZXZlbnQgVGhlIGV2ZW50IG5hbWUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBmbiBPbmx5IHJlbW92ZSB0aGUgbGlzdGVuZXJzIHRoYXQgbWF0Y2ggdGhpcyBmdW5jdGlvbi5cbiAqIEBwYXJhbSB7Kn0gY29udGV4dCBPbmx5IHJlbW92ZSB0aGUgbGlzdGVuZXJzIHRoYXQgaGF2ZSB0aGlzIGNvbnRleHQuXG4gKiBAcGFyYW0ge0Jvb2xlYW59IG9uY2UgT25seSByZW1vdmUgb25lLXRpbWUgbGlzdGVuZXJzLlxuICogQHJldHVybnMge0V2ZW50RW1pdHRlcn0gYHRoaXNgLlxuICogQHB1YmxpY1xuICovXG5FdmVudEVtaXR0ZXIucHJvdG90eXBlLnJlbW92ZUxpc3RlbmVyID0gZnVuY3Rpb24gcmVtb3ZlTGlzdGVuZXIoZXZlbnQsIGZuLCBjb250ZXh0LCBvbmNlKSB7XG4gIHZhciBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuXG4gIGlmICghdGhpcy5fZXZlbnRzW2V2dF0pIHJldHVybiB0aGlzO1xuICBpZiAoIWZuKSB7XG4gICAgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICAgIHJldHVybiB0aGlzO1xuICB9XG5cbiAgdmFyIGxpc3RlbmVycyA9IHRoaXMuX2V2ZW50c1tldnRdO1xuXG4gIGlmIChsaXN0ZW5lcnMuZm4pIHtcbiAgICBpZiAoXG4gICAgICBsaXN0ZW5lcnMuZm4gPT09IGZuICYmXG4gICAgICAoIW9uY2UgfHwgbGlzdGVuZXJzLm9uY2UpICYmXG4gICAgICAoIWNvbnRleHQgfHwgbGlzdGVuZXJzLmNvbnRleHQgPT09IGNvbnRleHQpXG4gICAgKSB7XG4gICAgICBjbGVhckV2ZW50KHRoaXMsIGV2dCk7XG4gICAgfVxuICB9IGVsc2Uge1xuICAgIGZvciAodmFyIGkgPSAwLCBldmVudHMgPSBbXSwgbGVuZ3RoID0gbGlzdGVuZXJzLmxlbmd0aDsgaSA8IGxlbmd0aDsgaSsrKSB7XG4gICAgICBpZiAoXG4gICAgICAgIGxpc3RlbmVyc1tpXS5mbiAhPT0gZm4gfHxcbiAgICAgICAgKG9uY2UgJiYgIWxpc3RlbmVyc1tpXS5vbmNlKSB8fFxuICAgICAgICAoY29udGV4dCAmJiBsaXN0ZW5lcnNbaV0uY29udGV4dCAhPT0gY29udGV4dClcbiAgICAgICkge1xuICAgICAgICBldmVudHMucHVzaChsaXN0ZW5lcnNbaV0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vXG4gICAgLy8gUmVzZXQgdGhlIGFycmF5LCBvciByZW1vdmUgaXQgY29tcGxldGVseSBpZiB3ZSBoYXZlIG5vIG1vcmUgbGlzdGVuZXJzLlxuICAgIC8vXG4gICAgaWYgKGV2ZW50cy5sZW5ndGgpIHRoaXMuX2V2ZW50c1tldnRdID0gZXZlbnRzLmxlbmd0aCA9PT0gMSA/IGV2ZW50c1swXSA6IGV2ZW50cztcbiAgICBlbHNlIGNsZWFyRXZlbnQodGhpcywgZXZ0KTtcbiAgfVxuXG4gIHJldHVybiB0aGlzO1xufTtcblxuLyoqXG4gKiBSZW1vdmUgYWxsIGxpc3RlbmVycywgb3IgdGhvc2Ugb2YgdGhlIHNwZWNpZmllZCBldmVudC5cbiAqXG4gKiBAcGFyYW0geyhTdHJpbmd8U3ltYm9sKX0gW2V2ZW50XSBUaGUgZXZlbnQgbmFtZS5cbiAqIEByZXR1cm5zIHtFdmVudEVtaXR0ZXJ9IGB0aGlzYC5cbiAqIEBwdWJsaWNcbiAqL1xuRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVBbGxMaXN0ZW5lcnMgPSBmdW5jdGlvbiByZW1vdmVBbGxMaXN0ZW5lcnMoZXZlbnQpIHtcbiAgdmFyIGV2dDtcblxuICBpZiAoZXZlbnQpIHtcbiAgICBldnQgPSBwcmVmaXggPyBwcmVmaXggKyBldmVudCA6IGV2ZW50O1xuICAgIGlmICh0aGlzLl9ldmVudHNbZXZ0XSkgY2xlYXJFdmVudCh0aGlzLCBldnQpO1xuICB9IGVsc2Uge1xuICAgIHRoaXMuX2V2ZW50cyA9IG5ldyBFdmVudHMoKTtcbiAgICB0aGlzLl9ldmVudHNDb3VudCA9IDA7XG4gIH1cblxuICByZXR1cm4gdGhpcztcbn07XG5cbi8vXG4vLyBBbGlhcyBtZXRob2RzIG5hbWVzIGJlY2F1c2UgcGVvcGxlIHJvbGwgbGlrZSB0aGF0LlxuLy9cbkV2ZW50RW1pdHRlci5wcm90b3R5cGUub2ZmID0gRXZlbnRFbWl0dGVyLnByb3RvdHlwZS5yZW1vdmVMaXN0ZW5lcjtcbkV2ZW50RW1pdHRlci5wcm90b3R5cGUuYWRkTGlzdGVuZXIgPSBFdmVudEVtaXR0ZXIucHJvdG90eXBlLm9uO1xuXG4vL1xuLy8gRXhwb3NlIHRoZSBwcmVmaXguXG4vL1xuRXZlbnRFbWl0dGVyLnByZWZpeGVkID0gcHJlZml4O1xuXG4vL1xuLy8gQWxsb3cgYEV2ZW50RW1pdHRlcmAgdG8gYmUgaW1wb3J0ZWQgYXMgbW9kdWxlIG5hbWVzcGFjZS5cbi8vXG5FdmVudEVtaXR0ZXIuRXZlbnRFbWl0dGVyID0gRXZlbnRFbWl0dGVyO1xuXG4vL1xuLy8gRXhwb3NlIHRoZSBtb2R1bGUuXG4vL1xuaWYgKCd1bmRlZmluZWQnICE9PSB0eXBlb2YgbW9kdWxlKSB7XG4gIG1vZHVsZS5leHBvcnRzID0gRXZlbnRFbWl0dGVyO1xufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCBFdmVudEVtaXR0ZXIgZnJvbSAnZXZlbnRlbWl0dGVyMyc7XG5pbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSwgcmVnaXN0ZXJBdXRvU2F2ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgTWFya2V0U2NlbmUgfSBmcm9tICcuL3NjZW5lcy9NYXJrZXRTY2VuZSc7XG5pbXBvcnQgeyBIdWRDb250cm9sbGVyIH0gZnJvbSAnLi91aS9IdWRDb250cm9sbGVyJztcbmltcG9ydCB7IE1hcmtldEF1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQge1xuICBBdWRpdFJlY29yZCxcbiAgQ291cG9uQ2hhbGxlbmdlLFxuICBDb3Vwb25EZWYsXG4gIEdhbWVTdGF0ZVNuYXBzaG90LFxuICBQcm9kdWN0T3B0aW9uLFxuICBTYXZlRGF0YSxcbiAgU2F2aW5nc0dyYWRlLFxuICBTY3JlZW5Nb2RlLFxuICBXZWVrUGxhbixcbn0gZnJvbSAnLi90eXBlcyc7XG5pbXBvcnQge1xuICBmb3JtYXRNb25leSxcbiAgZ2V0QmVzdE9wdGlvbixcbiAgZ2V0VW5pdFByaWNlUGVyMTAwLFxuICBnZXRXZWVrUGxhbixcbn0gZnJvbSAnLi9kYXRhL2Fpc2xlcyc7XG5cbmNvbnN0IERFRkFVTFRfU0FWRTogU2F2ZURhdGEgPSB7XG4gIHNjaGVtYVZlcnNpb246IDEsXG4gIGhpZ2hTY29yZTogMCxcbiAgYmVzdEdyYWRlOiBudWxsLFxuICB3ZWVrc0NvbXBsZXRlZDogMCxcbn07XG5cbmNvbnN0IFRSQVBfUEVOQUxUWSA9IDIuMDtcblxuY2xhc3MgQXVkaXRHYW1lQ29udHJvbGxlciB7XG4gIHByaXZhdGUgYnVzID0gbmV3IEV2ZW50RW1pdHRlcigpO1xuICBwcml2YXRlIGF1ZGlvID0gbmV3IE1hcmtldEF1ZGlvKCk7XG4gIHByaXZhdGUgaHVkOiBIdWRDb250cm9sbGVyO1xuICBwcml2YXRlIHBoYXNlckdhbWU6IFBoYXNlci5HYW1lO1xuXG4gIHByaXZhdGUgc2F2ZTogU2F2ZURhdGEgPSB7IC4uLkRFRkFVTFRfU0FWRSB9O1xuICBwcml2YXRlIHdlZWtOdW1iZXIgPSAxO1xuICBwcml2YXRlIHBsYW46IFdlZWtQbGFuID0gZ2V0V2Vla1BsYW4oMSk7XG5cbiAgcHJpdmF0ZSBzY3JlZW46IFNjcmVlbk1vZGUgPSAndGl0bGUnO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIGFpc2xlSW5kZXggPSAwO1xuICBwcml2YXRlIGJ1ZGdldCA9IDM0LjA7XG4gIHByaXZhdGUgc3BlbnQgPSAwO1xuICBwcml2YXRlIGJhc2tldFN1YnRvdGFsID0gMDtcbiAgcHJpdmF0ZSB0aW1lTGVmdCA9IDEyMDtcbiAgcHJpdmF0ZSBzY29yZSA9IDA7XG4gIHByaXZhdGUgdHJhcHNBdm9pZGVkID0gMDtcbiAgcHJpdmF0ZSB0cmFwc0hpdCA9IDA7XG4gIHByaXZhdGUgY291cG9uc09wdGltYWwgPSAwO1xuICBwcml2YXRlIHNjYW5uZWRDb3VudCA9IDA7XG4gIHByaXZhdGUgaGludFZpc2libGUgPSBmYWxzZTtcbiAgcHJpdmF0ZSBwaWNrTG9ja2VkID0gZmFsc2U7XG5cbiAgcHJpdmF0ZSByZWNvcmRzOiBBdWRpdFJlY29yZFtdID0gW107XG4gIHByaXZhdGUgc2Nhbm5lZElkcyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBwcml2YXRlIHNjYWxlTGVmdDogUHJvZHVjdE9wdGlvbiB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNjYWxlUmlnaHQ6IFByb2R1Y3RPcHRpb24gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBsYXN0U2Nhbm5lZDogUHJvZHVjdE9wdGlvbiB8IG51bGwgPSBudWxsO1xuXG4gIC8vIEFjdGl2ZSBjb3Vwb24gY2hhbGxlbmdlIHN0YXRlXG4gIHByaXZhdGUgYWN0aXZlQ291cG9uQ2hhbGxlbmdlOiBDb3Vwb25DaGFsbGVuZ2UgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBhY3RpdmVDb3Vwb25PcmRlcjogQ291cG9uRGVmW10gPSBbXTtcbiAgcHJpdmF0ZSBjb3Vwb25QaGFzZTogJ21pZCcgfCAnZmluYWwnIHwgbnVsbCA9IG51bGw7XG5cbiAgcHJpdmF0ZSBsYXN0VGlja01zID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gIHByaXZhdGUgcmFmSWQgPSAwO1xuICBwcml2YXRlIGVuZFJlYXNvbjogJ2NvbXBsZXRlZCcgfCAndGltZW91dCcgfCAnb3ZlcmJ1ZGdldCcgPSAnY29tcGxldGVkJztcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLmh1ZCA9IG5ldyBIdWRDb250cm9sbGVyKHtcbiAgICAgIG9uU3RhcnRBdWRpdDogKCkgPT4gdGhpcy5zdGFydEF1ZGl0KDEpLFxuICAgICAgb25TY2FuT3B0aW9uOiAoaWQpID0+IHRoaXMuc2Nhbk9wdGlvbihpZCksXG4gICAgICBvblBpY2tPcHRpb246IChpZCkgPT4gdGhpcy5waWNrT3B0aW9uKGlkKSxcbiAgICAgIG9uVG9nZ2xlSGludDogKCkgPT4gdGhpcy50b2dnbGVIaW50KCksXG4gICAgICBvblRvZ2dsZU11dGU6ICgpID0+IHRoaXMudG9nZ2xlTXV0ZSgpLFxuICAgICAgb25BcHBseUNvdXBvbjogKGlkKSA9PiB0aGlzLmFwcGx5Q291cG9uKGlkKSxcbiAgICAgIG9uQ291cG9uQ29udGludWU6ICgpID0+IHRoaXMuZmluaXNoQ291cG9uUGhhc2UoKSxcbiAgICAgIG9uTmV4dFdlZWs6ICgpID0+IHtcbiAgICAgICAgY29uc3QgbmV4dFcgPSB0aGlzLmVuZFJlYXNvbiA9PT0gJ2NvbXBsZXRlZCcgPyB0aGlzLndlZWtOdW1iZXIgKyAxIDogdGhpcy53ZWVrTnVtYmVyO1xuICAgICAgICB0aGlzLnN0YXJ0QXVkaXQobmV4dFcpO1xuICAgICAgfSxcbiAgICB9KTtcblxuICAgIHRoaXMucGhhc2VyR2FtZSA9IG5ldyBQaGFzZXIuR2FtZSh7XG4gICAgICB0eXBlOiBQaGFzZXIuQVVUTyxcbiAgICAgIHBhcmVudDogJ3BoYXNlci1jb250YWluZXInLFxuICAgICAgd2lkdGg6IHdpbmRvdy5pbm5lcldpZHRoLFxuICAgICAgaGVpZ2h0OiB3aW5kb3cuaW5uZXJIZWlnaHQsXG4gICAgICBiYWNrZ3JvdW5kQ29sb3I6ICcjZTZmNGVmJyxcbiAgICAgIHNjYWxlOiB7XG4gICAgICAgIG1vZGU6IFBoYXNlci5TY2FsZS5SRVNJWkUsXG4gICAgICAgIGF1dG9DZW50ZXI6IFBoYXNlci5TY2FsZS5OT19DRU5URVIsXG4gICAgICB9LFxuICAgICAgcmVuZGVyOiB7XG4gICAgICAgIGFudGlhbGlhczogdHJ1ZSxcbiAgICAgICAgbWlwbWFwRmlsdGVyOiAnTElORUFSX01JUE1BUF9MSU5FQVInLFxuICAgICAgfSxcbiAgICAgIHNjZW5lOiBbbmV3IE1hcmtldFNjZW5lKHRoaXMuYnVzKV0sXG4gICAgfSk7XG5cbiAgICAvLyBIYW5kbGUgV2ViR0wgY29udGV4dCBsb3NzIGdyYWNlZnVsbHlcbiAgICB0aGlzLnBoYXNlckdhbWUuY2FudmFzPy5hZGRFdmVudExpc3RlbmVyKCd3ZWJnbGNvbnRleHRsb3N0JywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuaHVkLnNldE11dGVkKHRoaXMuYXVkaW8uaXNNdXRlZCgpKTtcbiAgICB0aGlzLmJpbmRLZXlib2FyZCgpO1xuICAgIHRoaXMucmVnaXN0ZXJXaW5kb3dIYW5kbGUoKTtcbiAgICB2b2lkIHRoaXMuaHlkcmF0ZVNhdmUoKTtcblxuICAgIHRoaXMubGFzdFRpY2tNcyA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKG5vdykgPT4gdGhpcy50aWNrKG5vdykpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBoeWRyYXRlU2F2ZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgbG9hZGVkID0gYXdhaXQgbG9hZFN0YXRlPFBhcnRpYWw8U2F2ZURhdGE+Pignc2hyaW5rZmxhdGlvbl9hdWRpdF9zYXZlJywgREVGQVVMVF9TQVZFKTtcbiAgICAgIGlmIChsb2FkZWQgJiYgdHlwZW9mIGxvYWRlZCA9PT0gJ29iamVjdCcpIHtcbiAgICAgICAgdGhpcy5zYXZlID0ge1xuICAgICAgICAgIC4uLkRFRkFVTFRfU0FWRSxcbiAgICAgICAgICAuLi5sb2FkZWQsXG4gICAgICAgICAgaGlnaFNjb3JlOiBOdW1iZXIuaXNGaW5pdGUobG9hZGVkLmhpZ2hTY29yZSkgPyBOdW1iZXIobG9hZGVkLmhpZ2hTY29yZSkgOiAwLFxuICAgICAgICAgIHdlZWtzQ29tcGxldGVkOiBOdW1iZXIuaXNGaW5pdGUobG9hZGVkLndlZWtzQ29tcGxldGVkKSA/IE51bWJlcihsb2FkZWQud2Vla3NDb21wbGV0ZWQpIDogMCxcbiAgICAgICAgfTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIHRoaXMuc2F2ZSA9IHsgLi4uREVGQVVMVF9TQVZFIH07XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICB0aGlzLmh1ZC5zaG93VGl0bGUodGhpcy5zYXZlKTtcbiAgICB9XG5cbiAgICByZWdpc3RlckF1dG9TYXZlKCgpID0+ICh7IHNocmlua2ZsYXRpb25fYXVkaXRfc2F2ZTogdGhpcy5zYXZlIH0pLCB7IGludGVydmFsTXM6IDE1MDAwIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBwZXJzaXN0U2F2ZSgpOiB2b2lkIHtcbiAgICB2b2lkIHNhdmVTdGF0ZSgnc2hyaW5rZmxhdGlvbl9hdWRpdF9zYXZlJywgdGhpcy5zYXZlKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZEtleWJvYXJkKCk6IHZvaWQge1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICAgIGlmIChlLmtleSA9PT0gJ20nIHx8IGUua2V5ID09PSAnTScpIHtcbiAgICAgICAgdGhpcy50b2dnbGVNdXRlKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJyAmJiAoZS5rZXkgPT09ICdFbnRlcicgfHwgZS5rZXkgPT09ICcgJykpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLnN0YXJ0QXVkaXQoMSk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmICF0aGlzLnBpY2tMb2NrZWQpIHtcbiAgICAgICAgY29uc3QgYWlzbGUgPSB0aGlzLnBsYW4uYWlzbGVzW3RoaXMuYWlzbGVJbmRleF07XG4gICAgICAgIGlmICghYWlzbGUpIHJldHVybjtcbiAgICAgICAgaWYgKGUua2V5ID09PSAnMScgJiYgYWlzbGUub3B0aW9uc1swXSkgdGhpcy5zY2FuT3B0aW9uKGFpc2xlLm9wdGlvbnNbMF0uaWQpO1xuICAgICAgICBpZiAoZS5rZXkgPT09ICcyJyAmJiBhaXNsZS5vcHRpb25zWzFdKSB0aGlzLnNjYW5PcHRpb24oYWlzbGUub3B0aW9uc1sxXS5pZCk7XG4gICAgICAgIGlmIChlLmtleSA9PT0gJzMnICYmIGFpc2xlLm9wdGlvbnNbMl0pIHRoaXMuc2Nhbk9wdGlvbihhaXNsZS5vcHRpb25zWzJdLmlkKTtcbiAgICAgICAgaWYgKGUua2V5ID09PSAnaCcgfHwgZS5rZXkgPT09ICdIJykgdGhpcy50b2dnbGVIaW50KCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGNvbXB1dGVHcmFkZSgpOiBTYXZpbmdzR3JhZGUge1xuICAgIGNvbnN0IHRvdGFsQ2hlY2tlZCA9IHRoaXMudHJhcHNBdm9pZGVkICsgdGhpcy50cmFwc0hpdDtcbiAgICBpZiAodGhpcy5idWRnZXQgPCAwKSByZXR1cm4gJ0MnO1xuICAgIGlmICh0b3RhbENoZWNrZWQgPT09IDApIHJldHVybiAnUyc7XG4gICAgY29uc3QgYWNjID0gdGhpcy50cmFwc0F2b2lkZWQgLyB0b3RhbENoZWNrZWQ7XG4gICAgaWYgKGFjYyA+PSAwLjk5ICYmIHRoaXMudHJhcHNIaXQgPT09IDApIHJldHVybiAnUyc7XG4gICAgaWYgKGFjYyA+PSAwLjc4KSByZXR1cm4gJ0EnO1xuICAgIGlmIChhY2MgPj0gMC41KSByZXR1cm4gJ0InO1xuICAgIHJldHVybiAnQyc7XG4gIH1cblxuICBwcml2YXRlIGdldFNuYXBzaG90KCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICByZXR1cm4ge1xuICAgICAgc2NyZWVuOiB0aGlzLnNjcmVlbixcbiAgICAgIHdlZWs6IHRoaXMud2Vla051bWJlcixcbiAgICAgIGFpc2xlSW5kZXg6IHRoaXMuYWlzbGVJbmRleCxcbiAgICAgIHRvdGFsQWlzbGVzOiB0aGlzLnBsYW4uYWlzbGVzLmxlbmd0aCxcbiAgICAgIGJ1ZGdldDogTWF0aC5yb3VuZCh0aGlzLmJ1ZGdldCAqIDEwMCkgLyAxMDAsXG4gICAgICBidWRnZXRTdGFydDogdGhpcy5wbGFuLmJ1ZGdldCxcbiAgICAgIHNwZW50OiBNYXRoLnJvdW5kKHRoaXMuc3BlbnQgKiAxMDApIC8gMTAwLFxuICAgICAgdGltZUxlZnQ6IE1hdGgucm91bmQodGhpcy50aW1lTGVmdCAqIDEwKSAvIDEwLFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICBncmFkZTogdGhpcy5jb21wdXRlR3JhZGUoKSxcbiAgICAgIHRyYXBzQXZvaWRlZDogdGhpcy50cmFwc0F2b2lkZWQsXG4gICAgICB0cmFwc0hpdDogdGhpcy50cmFwc0hpdCxcbiAgICAgIGxpdmVzOiBNYXRoLm1heCgwLCAzIC0gdGhpcy50cmFwc0hpdCksXG4gICAgICBwbGF5ZXI6IHtcbiAgICAgICAgc2Nhbm5lZENvdW50OiB0aGlzLnNjYW5uZWRDb3VudCxcbiAgICAgICAgY291cG9uc09wdGltYWw6IHRoaXMuY291cG9uc09wdGltYWwsXG4gICAgICB9LFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHJlZ2lzdGVyV2luZG93SGFuZGxlKCk6IHZvaWQge1xuICAgIGNvbnN0IHNlbGYgPSB0aGlzO1xuICAgIHdpbmRvdy5nYW1lID0ge1xuICAgICAgZ2V0IHN0YXRlKCkge1xuICAgICAgICByZXR1cm4gc2VsZi5nZXRTbmFwc2hvdCgpO1xuICAgICAgfSxcbiAgICAgIHNpbShzZWNvbmRzOiBudW1iZXIpIHtcbiAgICAgICAgc2VsZi5zdGVwU2ltdWxhdGlvbihzZWNvbmRzKTtcbiAgICAgIH0sXG4gICAgICBwYXVzZSgpIHtcbiAgICAgICAgc2VsZi5wYXVzZWQgPSB0cnVlO1xuICAgICAgfSxcbiAgICAgIHJlc3VtZSgpIHtcbiAgICAgICAgc2VsZi5wYXVzZWQgPSBmYWxzZTtcbiAgICAgIH0sXG4gICAgICBzdGFydEF1ZGl0KCkge1xuICAgICAgICBzZWxmLnN0YXJ0QXVkaXQoMSk7XG4gICAgICB9LFxuICAgIH07XG4gIH1cblxuICBwdWJsaWMgc3RhcnRBdWRpdCh3ZWVrTnVtOiBudW1iZXIpOiB2b2lkIHtcbiAgICB2b2lkIHRoaXMuYXVkaW8udW5sb2NrQW5kTG9hZCgpO1xuICAgIHRoaXMuYXVkaW8ucGxheSgndWlfY2xpY2snKTtcblxuICAgIHRoaXMud2Vla051bWJlciA9IHdlZWtOdW07XG4gICAgdGhpcy5wbGFuID0gZ2V0V2Vla1BsYW4od2Vla051bSk7XG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgdGhpcy5wYXVzZWQgPSBmYWxzZTtcbiAgICB0aGlzLmFpc2xlSW5kZXggPSAwO1xuICAgIHRoaXMuYnVkZ2V0ID0gdGhpcy5wbGFuLmJ1ZGdldDtcbiAgICB0aGlzLnNwZW50ID0gMDtcbiAgICB0aGlzLmJhc2tldFN1YnRvdGFsID0gMDtcbiAgICB0aGlzLnRpbWVMZWZ0ID0gdGhpcy5wbGFuLnRpbWVMaW1pdFNlY29uZHM7XG4gICAgdGhpcy5zY29yZSA9IDA7XG4gICAgdGhpcy50cmFwc0F2b2lkZWQgPSAwO1xuICAgIHRoaXMudHJhcHNIaXQgPSAwO1xuICAgIHRoaXMuY291cG9uc09wdGltYWwgPSAwO1xuICAgIHRoaXMuc2Nhbm5lZENvdW50ID0gMDtcbiAgICB0aGlzLnJlY29yZHMgPSBbXTtcbiAgICB0aGlzLnBpY2tMb2NrZWQgPSBmYWxzZTtcbiAgICB0aGlzLmhpbnRWaXNpYmxlID0gZmFsc2U7XG5cbiAgICB0aGlzLmJ1cy5lbWl0KCdnYW1lOm1vZGUnLCAncGxheWluZycpO1xuICAgIHRoaXMuaHVkLnNob3dQbGF5aW5nKCk7XG4gICAgdGhpcy5sb2FkQ3VycmVudEFpc2xlKCk7XG4gIH1cblxuICBwcml2YXRlIGxvYWRDdXJyZW50QWlzbGUoKTogdm9pZCB7XG4gICAgY29uc3QgYWlzbGUgPSB0aGlzLnBsYW4uYWlzbGVzW3RoaXMuYWlzbGVJbmRleF07XG4gICAgaWYgKCFhaXNsZSkgcmV0dXJuO1xuXG4gICAgdGhpcy5zY2FubmVkSWRzLmNsZWFyKCk7XG4gICAgdGhpcy5zY2FsZUxlZnQgPSBudWxsO1xuICAgIHRoaXMuc2NhbGVSaWdodCA9IG51bGw7XG4gICAgdGhpcy5sYXN0U2Nhbm5lZCA9IG51bGw7XG4gICAgdGhpcy5waWNrTG9ja2VkID0gZmFsc2U7XG5cbiAgICB0aGlzLmJ1cy5lbWl0KCdzY2FsZTpjb21wYXJlJywge1xuICAgICAgbGVmdDogbnVsbCxcbiAgICAgIHJpZ2h0OiBudWxsLFxuICAgICAgbGFzZXJTaWRlOiAnbm9uZScsXG4gICAgfSk7XG5cbiAgICB0aGlzLmh1ZC51cGRhdGVIdWQodGhpcy5nZXRTbmFwc2hvdCgpLCBhaXNsZS5haXNsZU5hbWUpO1xuICAgIHRoaXMuaHVkLnNldEhpbnQodGhpcy5oaW50VmlzaWJsZSwgYWlzbGUsIG51bGwpO1xuICAgIHRoaXMuaHVkLnJlbmRlclNoZWxmKGFpc2xlLCB0aGlzLnNjYW5uZWRJZHMsIGZhbHNlKTtcbiAgfVxuXG4gIHByaXZhdGUgc2Nhbk9wdGlvbihvcHRpb25JZDogc3RyaW5nKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgdGhpcy5waWNrTG9ja2VkKSByZXR1cm47XG4gICAgY29uc3QgYWlzbGUgPSB0aGlzLnBsYW4uYWlzbGVzW3RoaXMuYWlzbGVJbmRleF07XG4gICAgY29uc3Qgb3B0ID0gYWlzbGU/Lm9wdGlvbnMuZmluZCgobykgPT4gby5pZCA9PT0gb3B0aW9uSWQpO1xuICAgIGlmICghb3B0KSByZXR1cm47XG5cbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ3NjYW5uZXJfYmVlcCcpO1xuICAgIGNvbnN0IGlzTmV3U2NhbiA9ICF0aGlzLnNjYW5uZWRJZHMuaGFzKG9wdC5pZCk7XG4gICAgaWYgKGlzTmV3U2Nhbikge1xuICAgICAgdGhpcy5zY2FubmVkSWRzLmFkZChvcHQuaWQpO1xuICAgICAgdGhpcy5zY2FubmVkQ291bnQgKz0gMTtcbiAgICAgIG5hdmlnYXRvci52aWJyYXRlPy4oMTIpO1xuICAgIH1cbiAgICB0aGlzLmxhc3RTY2FubmVkID0gb3B0O1xuXG4gICAgLy8gUGxhY2Ugb250byBCYWxhbmNlIFNjYWxlIEZ1bGNydW1cbiAgICBsZXQgbGFzZXJTaWRlOiAnbGVmdCcgfCAncmlnaHQnID0gJ2xlZnQnO1xuICAgIGlmICghdGhpcy5zY2FsZUxlZnQpIHtcbiAgICAgIHRoaXMuc2NhbGVMZWZ0ID0gb3B0O1xuICAgICAgbGFzZXJTaWRlID0gJ2xlZnQnO1xuICAgIH0gZWxzZSBpZiAodGhpcy5zY2FsZUxlZnQuaWQgPT09IG9wdC5pZCkge1xuICAgICAgbGFzZXJTaWRlID0gJ2xlZnQnO1xuICAgIH0gZWxzZSBpZiAoIXRoaXMuc2NhbGVSaWdodCkge1xuICAgICAgdGhpcy5zY2FsZVJpZ2h0ID0gb3B0O1xuICAgICAgbGFzZXJTaWRlID0gJ3JpZ2h0JztcbiAgICAgIHRoaXMuYXVkaW8ucGxheSgnc2NhbGVfdGlwJyk7XG4gICAgfSBlbHNlIGlmICh0aGlzLnNjYWxlUmlnaHQuaWQgPT09IG9wdC5pZCkge1xuICAgICAgbGFzZXJTaWRlID0gJ3JpZ2h0JztcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gS2VlcCB0aGUgYmV0dGVyLXZhbHVlIGl0ZW0gb24gdGhlIGxlZnQgcGFuIGFuZCB3ZWlnaCB0aGUgbmV3IGl0ZW0gb24gdGhlIHJpZ2h0IVxuICAgICAgY29uc3QgdUwgPSBnZXRVbml0UHJpY2VQZXIxMDAodGhpcy5zY2FsZUxlZnQpO1xuICAgICAgY29uc3QgdVIgPSBnZXRVbml0UHJpY2VQZXIxMDAodGhpcy5zY2FsZVJpZ2h0KTtcbiAgICAgIHRoaXMuc2NhbGVMZWZ0ID0gdUwgPD0gdVIgPyB0aGlzLnNjYWxlTGVmdCA6IHRoaXMuc2NhbGVSaWdodDtcbiAgICAgIHRoaXMuc2NhbGVSaWdodCA9IG9wdDtcbiAgICAgIGxhc2VyU2lkZSA9ICdyaWdodCc7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ3NjYWxlX3RpcCcpO1xuICAgIH1cblxuICAgIHRoaXMuYnVzLmVtaXQoJ3NjYWxlOmNvbXBhcmUnLCB7XG4gICAgICBsZWZ0OiB0aGlzLnNjYWxlTGVmdCxcbiAgICAgIHJpZ2h0OiB0aGlzLnNjYWxlUmlnaHQsXG4gICAgICBsYXNlclNpZGUsXG4gICAgfSk7XG5cbiAgICBpZiAob3B0LnByZXZpb3VzQW1vdW50ICYmIGlzTmV3U2Nhbikge1xuICAgICAgdGhpcy5odWQuc2hvd1RvYXN0KFxuICAgICAgICBgU0hSSU5LRkxBVElPTiBBTEVSVCEgJHtvcHQubGFiZWx9IHNocmFuayBmcm9tICR7b3B0LnByZXZpb3VzQW1vdW50fSR7b3B0LnVuaXR9IFx1MjE5MiAke29wdC5hbW91bnR9JHtvcHQudW5pdH0hYCxcbiAgICAgICAgJ2JhZCcsXG4gICAgICAgIDI2MDBcbiAgICAgICk7XG4gICAgfVxuXG4gICAgdGhpcy5odWQuc2V0SGludCh0aGlzLmhpbnRWaXNpYmxlLCBhaXNsZSwgb3B0KTtcbiAgICB0aGlzLmh1ZC5yZW5kZXJTaGVsZihhaXNsZSwgdGhpcy5zY2FubmVkSWRzLCBmYWxzZSk7XG4gIH1cblxuICBwcml2YXRlIHBpY2tPcHRpb24ob3B0aW9uSWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMucGlja0xvY2tlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGFpc2xlID0gdGhpcy5wbGFuLmFpc2xlc1t0aGlzLmFpc2xlSW5kZXhdO1xuICAgIGNvbnN0IG9wdCA9IGFpc2xlPy5vcHRpb25zLmZpbmQoKG8pID0+IG8uaWQgPT09IG9wdGlvbklkKTtcbiAgICBpZiAoIW9wdCkgcmV0dXJuO1xuXG4gICAgdGhpcy5waWNrTG9ja2VkID0gdHJ1ZTtcbiAgICBjb25zdCBiZXN0ID0gZ2V0QmVzdE9wdGlvbihhaXNsZS5vcHRpb25zKTtcbiAgICBjb25zdCBpc0Jlc3QgPSBvcHQuaWQgPT09IGJlc3QuaWQ7XG4gICAgY29uc3QgdVBpY2tlZCA9IGdldFVuaXRQcmljZVBlcjEwMChvcHQpO1xuICAgIGNvbnN0IHVCZXN0ID0gZ2V0VW5pdFByaWNlUGVyMTAwKGJlc3QpO1xuXG4gICAgY29uc3QgcGVuYWx0eSA9IGlzQmVzdCA/IDAgOiBUUkFQX1BFTkFMVFk7XG4gICAgdGhpcy5zcGVudCArPSBvcHQucHJpY2UgKyBwZW5hbHR5O1xuICAgIHRoaXMuYmFza2V0U3VidG90YWwgKz0gb3B0LnByaWNlO1xuICAgIHRoaXMuYnVkZ2V0IC09IG9wdC5wcmljZSArIHBlbmFsdHk7XG5cbiAgICBpZiAoaXNCZXN0KSB7XG4gICAgICB0aGlzLnRyYXBzQXZvaWRlZCArPSAxO1xuICAgICAgY29uc3Qgc2NhbkJvbnVzID0gdGhpcy5zY2FubmVkSWRzLnNpemUgPj0gMiA/IDUwIDogMDtcbiAgICAgIHRoaXMuc2NvcmUgKz0gMjAwICsgc2NhbkJvbnVzO1xuICAgICAgdGhpcy5hdWRpby5wbGF5KCdjaGFfY2hpbmcnKTtcbiAgICAgIG5hdmlnYXRvci52aWJyYXRlPy4oMTgpO1xuICAgICAgdGhpcy5odWQuc2hvd1RvYXN0KGBcdTI3MTMgU01BUlQgUElDSyEgJHtvcHQuZXhwbGFuYXRpb259YCwgJ2dvb2QnLCAyMTAwKTtcbiAgICAgIHRoaXMuYnVzLmVtaXQoJ2F1ZGl0OnBpY2snLCB7XG4gICAgICAgIGlzQmVzdDogdHJ1ZSxcbiAgICAgICAgbGFiZWw6ICdCRVNUIFVOSVQgVkFMVUUhJyxcbiAgICAgICAgc3VibGFiZWw6IGArJHsyMDAgKyBzY2FuQm9udXN9IFBUU2AsXG4gICAgICB9KTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy50cmFwc0hpdCArPSAxO1xuICAgICAgdGhpcy5zY29yZSA9IE1hdGgubWF4KDAsIHRoaXMuc2NvcmUgLSA1MCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ3RyYXBfYnV6emVyJyk7XG4gICAgICBuYXZpZ2F0b3IudmlicmF0ZT8uKFsyNSwgMzAsIDI1XSk7XG4gICAgICBjb25zdCB0cmFwTGFiZWwgPVxuICAgICAgICBvcHQudHJhcFR5cGUgPT09ICdzaHJpbmtmbGF0aW9uJ1xuICAgICAgICAgID8gJ1NIUklOS0ZMQVRJT04gVFJBUCEnXG4gICAgICAgICAgOiBvcHQudHJhcFR5cGUgPT09ICdidWxrX3RyYXAnXG4gICAgICAgICAgICA/ICdCVUxLIFRSQVAhJ1xuICAgICAgICAgICAgOiAnT1ZFUlBSSUNFRCBQQUNLISc7XG4gICAgICB0aGlzLmh1ZC5zaG93VG9hc3QoYFx1MjcxNyAke29wdC5leHBsYW5hdGlvbn0gKC0ke2Zvcm1hdE1vbmV5KHBlbmFsdHkpfSBwZW5hbHR5KWAsICdiYWQnLCAyNTAwKTtcbiAgICAgIHRoaXMuYnVzLmVtaXQoJ2F1ZGl0OnBpY2snLCB7XG4gICAgICAgIGlzQmVzdDogZmFsc2UsXG4gICAgICAgIGxhYmVsOiB0cmFwTGFiZWwsXG4gICAgICAgIHN1YmxhYmVsOiBgLSR7Zm9ybWF0TW9uZXkocGVuYWx0eSl9IFBFTkFMVFlgLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgdGhpcy5yZWNvcmRzLnB1c2goe1xuICAgICAgYWlzbGVOYW1lOiBhaXNsZS5haXNsZU5hbWUsXG4gICAgICBwaWNrZWRMYWJlbDogb3B0LmxhYmVsLFxuICAgICAgcGlja2VkUHJpY2U6IG9wdC5wcmljZSxcbiAgICAgIHBpY2tlZFVuaXRDb3N0OiB1UGlja2VkLFxuICAgICAgYmVzdFVuaXRDb3N0OiB1QmVzdCxcbiAgICAgIHVuaXQ6IG9wdC51bml0LFxuICAgICAgd2FzQmVzdDogaXNCZXN0LFxuICAgICAgdHJhcFR5cGU6IG9wdC50cmFwVHlwZSxcbiAgICAgIHBlbmFsdHksXG4gICAgfSk7XG5cbiAgICAvLyBSZXZlYWwgYWxsIHVuaXQgYmFycyBicmllZmx5IGJlZm9yZSBhZHZhbmNpbmdcbiAgICBhaXNsZS5vcHRpb25zLmZvckVhY2goKG8pID0+IHRoaXMuc2Nhbm5lZElkcy5hZGQoby5pZCkpO1xuICAgIHRoaXMuaHVkLnJlbmRlclNoZWxmKGFpc2xlLCB0aGlzLnNjYW5uZWRJZHMsIHRydWUpO1xuICAgIHRoaXMuaHVkLnVwZGF0ZUh1ZCh0aGlzLmdldFNuYXBzaG90KCksIGFpc2xlLmFpc2xlTmFtZSk7XG5cbiAgICB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgICAgaWYgKHRoaXMuYnVkZ2V0IDwgMCkge1xuICAgICAgICB0aGlzLmVuZFdlZWsoJ292ZXJidWRnZXQnKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICAvLyBUcmlnZ2VyIE1pZC1DYXJ0IENvdXBvbiBhZnRlciBBaXNsZSAzIChpbmRleCAyKVxuICAgICAgaWYgKHRoaXMuYWlzbGVJbmRleCA9PT0gMikge1xuICAgICAgICB0aGlzLm9wZW5Db3Vwb25DaGFsbGVuZ2UodGhpcy5wbGFuLm1pZENvdXBvbiwgJ21pZCcpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG5cbiAgICAgIC8vIFRyaWdnZXIgRmluYWwgQ2hlY2tvdXQgQ291cG9uIGFmdGVyIGxhc3QgYWlzbGVcbiAgICAgIGlmICh0aGlzLmFpc2xlSW5kZXggPj0gdGhpcy5wbGFuLmFpc2xlcy5sZW5ndGggLSAxKSB7XG4gICAgICAgIHRoaXMub3BlbkNvdXBvbkNoYWxsZW5nZSh0aGlzLnBsYW4uZmluYWxDb3Vwb24sICdmaW5hbCcpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG5cbiAgICAgIHRoaXMuYWlzbGVJbmRleCArPSAxO1xuICAgICAgdGhpcy5sb2FkQ3VycmVudEFpc2xlKCk7XG4gICAgfSwgMTA1MCk7XG4gIH1cblxuICBwcml2YXRlIG9wZW5Db3Vwb25DaGFsbGVuZ2UoY2hhbGxlbmdlOiBDb3Vwb25DaGFsbGVuZ2UsIHBoYXNlOiAnbWlkJyB8ICdmaW5hbCcpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICdjb3Vwb24nO1xuICAgIHRoaXMuY291cG9uUGhhc2UgPSBwaGFzZTtcbiAgICB0aGlzLmFjdGl2ZUNvdXBvbkNoYWxsZW5nZSA9IGNoYWxsZW5nZTtcbiAgICB0aGlzLmFjdGl2ZUNvdXBvbk9yZGVyID0gW107XG4gICAgdGhpcy5idXMuZW1pdCgnZ2FtZTptb2RlJywgJ2NvdXBvbicpO1xuICAgIHRoaXMuYXVkaW8ucGxheSgndWlfY2xpY2snKTtcblxuICAgIHRoaXMuaHVkLnNob3dDb3Vwb25DaGFsbGVuZ2UoY2hhbGxlbmdlLCB0aGlzLmJhc2tldFN1YnRvdGFsLCBbXSwge1xuICAgICAgZG9uZTogZmFsc2UsXG4gICAgICBvcHRpbWFsOiBmYWxzZSxcbiAgICAgIGZpbmFsVG90YWw6IHRoaXMuYmFza2V0U3VidG90YWwsXG4gICAgICBzYXZlZEFtb3VudDogMCxcbiAgICAgIG1pc3NlZFNhdmluZ3M6IDAsXG4gICAgICB0YXhBbW91bnQ6IDAsXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGNvbXB1dGVDb3Vwb25PdXRjb21lKFxuICAgIHN1YnRvdGFsOiBudW1iZXIsXG4gICAgb3JkZXI6IENvdXBvbkRlZltdLFxuICAgIHRheFJhdGU6IG51bWJlclxuICApOiB7IGZpbmFsVG90YWw6IG51bWJlcjsgZGlzY291bnRUb3RhbDogbnVtYmVyOyB0YXhBbW91bnQ6IG51bWJlciB9IHtcbiAgICBsZXQgcnVubmluZyA9IHN1YnRvdGFsO1xuICAgIGZvciAoY29uc3QgYyBvZiBvcmRlcikge1xuICAgICAgY29uc3QgZGlzYyA9IGMua2luZCA9PT0gJ3BlcmNlbnQnID8gcnVubmluZyAqIChjLnZhbHVlIC8gMTAwKSA6IE1hdGgubWluKHJ1bm5pbmcsIGMudmFsdWUpO1xuICAgICAgcnVubmluZyA9IE1hdGgubWF4KDAsIHJ1bm5pbmcgLSBkaXNjKTtcbiAgICB9XG4gICAgY29uc3QgZGlzY291bnRUb3RhbCA9IHN1YnRvdGFsIC0gcnVubmluZztcbiAgICBjb25zdCB0YXhBbW91bnQgPSBydW5uaW5nICogdGF4UmF0ZTtcbiAgICBjb25zdCBmaW5hbFRvdGFsID0gcnVubmluZyArIHRheEFtb3VudDtcbiAgICByZXR1cm4geyBmaW5hbFRvdGFsLCBkaXNjb3VudFRvdGFsLCB0YXhBbW91bnQgfTtcbiAgfVxuXG4gIHByaXZhdGUgYXBwbHlDb3Vwb24oY291cG9uSWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ2NvdXBvbicgfHwgIXRoaXMuYWN0aXZlQ291cG9uQ2hhbGxlbmdlKSByZXR1cm47XG4gICAgaWYgKHRoaXMuYWN0aXZlQ291cG9uT3JkZXIuc29tZSgoYykgPT4gYy5pZCA9PT0gY291cG9uSWQpKSByZXR1cm47XG5cbiAgICBjb25zdCBjID0gdGhpcy5hY3RpdmVDb3Vwb25DaGFsbGVuZ2UuY291cG9ucy5maW5kKCh4KSA9PiB4LmlkID09PSBjb3Vwb25JZCk7XG4gICAgaWYgKCFjKSByZXR1cm47XG5cbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NvdXBvbl9zbmlwJyk7XG4gICAgdGhpcy5hY3RpdmVDb3Vwb25PcmRlci5wdXNoKGMpO1xuXG4gICAgY29uc3QgZG9uZSA9IHRoaXMuYWN0aXZlQ291cG9uT3JkZXIubGVuZ3RoID09PSAyO1xuICAgIGNvbnN0IGNoID0gdGhpcy5hY3RpdmVDb3Vwb25DaGFsbGVuZ2U7XG4gICAgY29uc3Qgc3ViID0gdGhpcy5iYXNrZXRTdWJ0b3RhbDtcblxuICAgIGNvbnN0IHBsYXllck91dCA9IHRoaXMuY29tcHV0ZUNvdXBvbk91dGNvbWUoc3ViLCB0aGlzLmFjdGl2ZUNvdXBvbk9yZGVyLCBjaC50YXhSYXRlKTtcbiAgICAvLyBDb21wYXJlIGJvdGggb3JkZXJzXG4gICAgY29uc3Qgb3JkZXJBOiBDb3Vwb25EZWZbXSA9IFtjaC5jb3Vwb25zWzBdLCBjaC5jb3Vwb25zWzFdXTtcbiAgICBjb25zdCBvcmRlckI6IENvdXBvbkRlZltdID0gW2NoLmNvdXBvbnNbMV0sIGNoLmNvdXBvbnNbMF1dO1xuICAgIGNvbnN0IG91dEEgPSB0aGlzLmNvbXB1dGVDb3Vwb25PdXRjb21lKHN1Yiwgb3JkZXJBLCBjaC50YXhSYXRlKTtcbiAgICBjb25zdCBvdXRCID0gdGhpcy5jb21wdXRlQ291cG9uT3V0Y29tZShzdWIsIG9yZGVyQiwgY2gudGF4UmF0ZSk7XG4gICAgY29uc3QgYmVzdEZpbmFsID0gTWF0aC5taW4ob3V0QS5maW5hbFRvdGFsLCBvdXRCLmZpbmFsVG90YWwpO1xuXG4gICAgY29uc3Qgb3B0aW1hbCA9IGRvbmUgJiYgcGxheWVyT3V0LmZpbmFsVG90YWwgPD0gYmVzdEZpbmFsICsgMC4wMDU7XG4gICAgY29uc3QgbWlzc2VkU2F2aW5ncyA9IE1hdGgubWF4KDAsIHBsYXllck91dC5maW5hbFRvdGFsIC0gYmVzdEZpbmFsKTtcblxuICAgIGlmIChkb25lKSB7XG4gICAgICAvLyBDcmVkaXQgY291cG9uIHNhdmluZ3MgYmFjayBpbnRvIHRoZSBwbGF5ZXIncyB3ZWVrbHkgYnVkZ2V0IVxuICAgICAgY29uc3QgbmV0QnVkZ2V0RGVsdGEgPSBwbGF5ZXJPdXQuZGlzY291bnRUb3RhbCAtIHBsYXllck91dC50YXhBbW91bnQ7XG4gICAgICB0aGlzLmJ1ZGdldCArPSBuZXRCdWRnZXREZWx0YTtcbiAgICAgIHRoaXMuYmFza2V0U3VidG90YWwgPSAwOyAvLyBSZXNldCBydW5uaW5nIHN1YnRvdGFsIGZvciBuZXh0IGhhbGYgb2YgYWlzbGVzXG5cbiAgICAgIGlmIChvcHRpbWFsKSB7XG4gICAgICAgIHRoaXMuY291cG9uc09wdGltYWwgKz0gMTtcbiAgICAgICAgdGhpcy5zY29yZSArPSAyNTA7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheSgnY2hhX2NoaW5nJyk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXkoJ3RyYXBfYnV6emVyJyk7XG4gICAgICB9XG4gICAgICBjb25zdCBhaXNsZSA9IHRoaXMucGxhbi5haXNsZXNbdGhpcy5haXNsZUluZGV4XTtcbiAgICAgIHRoaXMuaHVkLnVwZGF0ZUh1ZCh0aGlzLmdldFNuYXBzaG90KCksIGFpc2xlPy5haXNsZU5hbWUgPz8gJ0NoZWNrb3V0Jyk7XG4gICAgfVxuXG4gICAgdGhpcy5odWQuc2hvd0NvdXBvbkNoYWxsZW5nZShjaCwgc3ViLCB0aGlzLmFjdGl2ZUNvdXBvbk9yZGVyLCB7XG4gICAgICBkb25lLFxuICAgICAgb3B0aW1hbCxcbiAgICAgIGZpbmFsVG90YWw6IHBsYXllck91dC5maW5hbFRvdGFsLFxuICAgICAgc2F2ZWRBbW91bnQ6IHBsYXllck91dC5kaXNjb3VudFRvdGFsLFxuICAgICAgbWlzc2VkU2F2aW5ncyxcbiAgICAgIHRheEFtb3VudDogcGxheWVyT3V0LnRheEFtb3VudCxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZmluaXNoQ291cG9uUGhhc2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAnY291cG9uJykgcmV0dXJuO1xuICAgIHRoaXMuYXVkaW8ucGxheSgndWlfY2xpY2snKTtcblxuICAgIGlmICh0aGlzLmNvdXBvblBoYXNlID09PSAnZmluYWwnKSB7XG4gICAgICB0aGlzLmVuZFdlZWsoJ2NvbXBsZXRlZCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMuYWN0aXZlQ291cG9uQ2hhbGxlbmdlID0gbnVsbDtcbiAgICB0aGlzLmNvdXBvblBoYXNlID0gbnVsbDtcbiAgICB0aGlzLmJ1cy5lbWl0KCdnYW1lOm1vZGUnLCAncGxheWluZycpO1xuICAgIHRoaXMuaHVkLnNob3dQbGF5aW5nKCk7XG4gICAgdGhpcy5haXNsZUluZGV4ICs9IDE7XG4gICAgdGhpcy5sb2FkQ3VycmVudEFpc2xlKCk7XG4gIH1cblxuICBwcml2YXRlIGVuZFdlZWsocmVhc29uOiAnY29tcGxldGVkJyB8ICd0aW1lb3V0JyB8ICdvdmVyYnVkZ2V0Jyk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICB0aGlzLmVuZFJlYXNvbiA9IHJlYXNvbjtcbiAgICB0aGlzLmJ1cy5lbWl0KCdnYW1lOm1vZGUnLCAnZ2FtZW92ZXInKTtcblxuICAgIGlmIChyZWFzb24gPT09ICdjb21wbGV0ZWQnKSB7XG4gICAgICAvLyBCb251cyBwb2ludHMgZm9yIHJlbWFpbmluZyBidWRnZXQgJiB0aW1lXG4gICAgICB0aGlzLnNjb3JlICs9IE1hdGgucm91bmQoTWF0aC5tYXgoMCwgdGhpcy5idWRnZXQpICogMjAgKyBNYXRoLm1heCgwLCB0aGlzLnRpbWVMZWZ0KSAqIDIpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5KCdjaGFfY2hpbmcnKTtcbiAgICAgIHRoaXMuYnVzLmVtaXQoJ2F1ZGl0OnBpY2snLCB7XG4gICAgICAgIGlzQmVzdDogdHJ1ZSxcbiAgICAgICAgbGFiZWw6ICdXRUVLIEFVRElURUQhJyxcbiAgICAgICAgc3VibGFiZWw6IGBHUkFERSAke3RoaXMuY29tcHV0ZUdyYWRlKCl9YCxcbiAgICAgIH0pO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ3RyYXBfYnV6emVyJyk7XG4gICAgfVxuXG4gICAgY29uc3QgZ3JhZGUgPSB0aGlzLmNvbXB1dGVHcmFkZSgpO1xuICAgIGNvbnN0IGdyYWRlUmFuazogUmVjb3JkPFNhdmluZ3NHcmFkZSwgbnVtYmVyPiA9IHsgUzogNCwgQTogMywgQjogMiwgQzogMSB9O1xuICAgIGlmICh0aGlzLnNjb3JlID4gdGhpcy5zYXZlLmhpZ2hTY29yZSkge1xuICAgICAgdGhpcy5zYXZlLmhpZ2hTY29yZSA9IHRoaXMuc2NvcmU7XG4gICAgfVxuICAgIGlmICghdGhpcy5zYXZlLmJlc3RHcmFkZSB8fCBncmFkZVJhbmtbZ3JhZGVdID4gZ3JhZGVSYW5rW3RoaXMuc2F2ZS5iZXN0R3JhZGVdKSB7XG4gICAgICB0aGlzLnNhdmUuYmVzdEdyYWRlID0gZ3JhZGU7XG4gICAgfVxuICAgIGlmIChyZWFzb24gPT09ICdjb21wbGV0ZWQnKSB7XG4gICAgICB0aGlzLnNhdmUud2Vla3NDb21wbGV0ZWQgKz0gMTtcbiAgICB9XG4gICAgdGhpcy5wZXJzaXN0U2F2ZSgpO1xuXG4gICAgdGhpcy5odWQuc2hvd1N1bW1hcnkodGhpcy5nZXRTbmFwc2hvdCgpLCB0aGlzLnJlY29yZHMsIHJlYXNvbik7XG4gIH1cblxuICBwcml2YXRlIHRvZ2dsZUhpbnQoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5KCd1aV9jbGljaycpO1xuICAgIHRoaXMuaGludFZpc2libGUgPSAhdGhpcy5oaW50VmlzaWJsZTtcbiAgICBjb25zdCBhaXNsZSA9IHRoaXMucGxhbi5haXNsZXNbdGhpcy5haXNsZUluZGV4XSA/PyBudWxsO1xuICAgIHRoaXMuaHVkLnNldEhpbnQodGhpcy5oaW50VmlzaWJsZSwgYWlzbGUsIHRoaXMubGFzdFNjYW5uZWQpO1xuICB9XG5cbiAgcHJpdmF0ZSB0b2dnbGVNdXRlKCk6IHZvaWQge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgdGhpcy5odWQuc2V0TXV0ZWQobXV0ZWQpO1xuICB9XG5cbiAgcHJpdmF0ZSBzdGVwU2ltdWxhdGlvbihkdFNlY29uZHM6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnBhdXNlZCB8fCB0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgdGhpcy50aW1lTGVmdCA9IE1hdGgubWF4KDAsIHRoaXMudGltZUxlZnQgLSBkdFNlY29uZHMpO1xuICAgIGNvbnN0IGFpc2xlID0gdGhpcy5wbGFuLmFpc2xlc1t0aGlzLmFpc2xlSW5kZXhdO1xuICAgIHRoaXMuaHVkLnVwZGF0ZUh1ZCh0aGlzLmdldFNuYXBzaG90KCksIGFpc2xlPy5haXNsZU5hbWUgPz8gJ01hcmtldCcpO1xuXG4gICAgaWYgKHRoaXMudGltZUxlZnQgPD0gMCkge1xuICAgICAgdGhpcy5lbmRXZWVrKCd0aW1lb3V0Jyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB0aWNrKG5vd01zOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKChub3dNcyAtIHRoaXMubGFzdFRpY2tNcykgLyAxMDAwLCAwLjEpO1xuICAgIHRoaXMubGFzdFRpY2tNcyA9IG5vd01zO1xuICAgIHRoaXMuc3RlcFNpbXVsYXRpb24oZHQpO1xuICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKHQpID0+IHRoaXMudGljayh0KSk7XG4gIH1cblxuICBwdWJsaWMgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICBjYW5jZWxBbmltYXRpb25GcmFtZSh0aGlzLnJhZklkKTtcbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBib290KCk6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZG9jdW1lbnQuZm9udHMgJiYgZG9jdW1lbnQuZm9udHMucmVhZHkpIHtcbiAgICBhd2FpdCBQcm9taXNlLnJhY2UoW1xuICAgICAgZG9jdW1lbnQuZm9udHMucmVhZHksXG4gICAgICBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4gc2V0VGltZW91dChyZXNvbHZlLCAxMjAwKSksXG4gICAgXSk7XG4gIH1cbiAgbmV3IEF1ZGl0R2FtZUNvbnRyb2xsZXIoKTtcbn1cblxudm9pZCBib290KCk7XG4iLCAiaW1wb3J0IEV2ZW50RW1pdHRlciBmcm9tICcuL2luZGV4LmpzJ1xuXG5leHBvcnQgeyBFdmVudEVtaXR0ZXIgfVxuZXhwb3J0IGRlZmF1bHQgRXZlbnRFbWl0dGVyXG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IEV2ZW50RW1pdHRlciBmcm9tICdldmVudGVtaXR0ZXIzJztcbmltcG9ydCB7IFByb2R1Y3RPcHRpb24sIFByb2R1Y3RTcHJpdGVLZXkgfSBmcm9tICcuLi90eXBlcyc7XG5pbXBvcnQgeyBmb3JtYXRVbml0UHJpY2UsIGdldFVuaXRQcmljZVBlcjEwMCB9IGZyb20gJy4uL2RhdGEvYWlzbGVzJztcblxuZXhwb3J0IGludGVyZmFjZSBTY2FsZUNvbXBhcmVQYXlsb2FkIHtcbiAgbGVmdDogUHJvZHVjdE9wdGlvbiB8IG51bGw7XG4gIHJpZ2h0OiBQcm9kdWN0T3B0aW9uIHwgbnVsbDtcbiAgbGFzZXJTaWRlOiAnbGVmdCcgfCAncmlnaHQnIHwgJ25vbmUnO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFBpY2tFZmZlY3RQYXlsb2FkIHtcbiAgaXNCZXN0OiBib29sZWFuO1xuICBsYWJlbDogc3RyaW5nO1xuICBzdWJsYWJlbDogc3RyaW5nO1xufVxuXG5jb25zdCBTUFJJVEVfS0VZUzogUHJvZHVjdFNwcml0ZUtleVtdID0gW1xuICAnY2VyZWFsJyxcbiAgJ3Bhc3RhJyxcbiAgJ2p1aWNlJyxcbiAgJ3NuYWNrcycsXG4gICdkZXRlcmdlbnQnLFxuICAnY29mZmVlJyxcbl07XG5cbmV4cG9ydCBjbGFzcyBNYXJrZXRTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHByaXZhdGUgYnVzITogRXZlbnRFbWl0dGVyO1xuICBwcml2YXRlIGJnITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIHZpZ25ldHRlITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuXG4gIC8vIEJhbGFuY2Ugc2NhbGUgZnVsY3J1bSBoaWVyYXJjaHlcbiAgcHJpdmF0ZSBzY2FsZVJvb3QhOiBQaGFzZXIuR2FtZU9iamVjdHMuQ29udGFpbmVyO1xuICBwcml2YXRlIHBlZGVzdGFsR2Z4ITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIGJlYW1Db250YWluZXIhOiBQaGFzZXIuR2FtZU9iamVjdHMuQ29udGFpbmVyO1xuICBwcml2YXRlIGJlYW1HZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG5cbiAgcHJpdmF0ZSBsZWZ0UGFuQ29udGFpbmVyITogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgcHJpdmF0ZSByaWdodFBhbkNvbnRhaW5lciE6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHByaXZhdGUgbGVmdFBhbkdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSByaWdodFBhbkdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBsZWZ0U3ByaXRlITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIHJpZ2h0U3ByaXRlITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIGxlZnRUYWdCZyE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSByaWdodFRhZ0JnITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIGxlZnRUYWdUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgcmlnaHRUYWdUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgbGVmdE5hbWVUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgcmlnaHROYW1lVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIGNlbnRlckJhZGdlVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuXG4gIHByaXZhdGUgbGFzZXJHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgbGFzZXJUd2VlbjogUGhhc2VyLlR3ZWVucy5Ud2VlbiB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGxhc2VyUHJvZ3Jlc3MgPSB7IHQ6IDAgfTtcbiAgcHJpdmF0ZSBsYXNlclRhcmdldFNpZGU6ICdsZWZ0JyB8ICdyaWdodCcgfCAnbm9uZScgPSAnbm9uZSc7XG5cbiAgLy8gQW1iaWVudCBtb3Rlc1xuICBwcml2YXRlIG1vdGVzOiBBcnJheTx7XG4gICAgZG90OiBQaGFzZXIuR2FtZU9iamVjdHMuQXJjO1xuICAgIHZ4OiBudW1iZXI7XG4gICAgdnk6IG51bWJlcjtcbiAgICBwaGFzZTogbnVtYmVyO1xuICB9PiA9IFtdO1xuXG4gIC8vIEFuaW1hdGlvbiBzdGF0ZVxuICBwcml2YXRlIGN1cnJlbnRUaWx0ID0gMDsgLy8gcmFkaWFuc1xuICBwcml2YXRlIHRhcmdldFRpbHQgPSAwO1xuICBwcml2YXRlIHRpbHRWZWxvY2l0eSA9IDA7XG4gIHByaXZhdGUgaWRsZURlbW9Nb2RlID0gdHJ1ZTtcbiAgcHJpdmF0ZSBlbGFwc2VkID0gMDtcbiAgcHJpdmF0ZSBiZWFtSGFsZkxlbiA9IDE3NTtcbiAgcHJpdmF0ZSBwYW5Ecm9wID0gNTQ7XG4gIHByaXZhdGUgc2NhbGVVbml0ID0gMTtcblxuICAvLyBDdXJyZW50IGNvbXBhcmVkIG9wdGlvbnNcbiAgcHJpdmF0ZSBsZWZ0T3B0OiBQcm9kdWN0T3B0aW9uIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcmlnaHRPcHQ6IFByb2R1Y3RPcHRpb24gfCBudWxsID0gbnVsbDtcblxuICAvLyBCb3VuZCBsaXN0ZW5lciByZWZzIGZvciBjbGVhbiBzaHV0ZG93blxuICBwcml2YXRlIG9uUmVzaXplQm91bmQ/OiAoZ2FtZVNpemU6IFBoYXNlci5TdHJ1Y3RzLlNpemUpID0+IHZvaWQ7XG4gIHByaXZhdGUgb25Db21wYXJlQm91bmQ/OiAocGF5bG9hZDogU2NhbGVDb21wYXJlUGF5bG9hZCkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBvblBpY2tCb3VuZD86IChwYXlsb2FkOiBQaWNrRWZmZWN0UGF5bG9hZCkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBvbk1vZGVCb3VuZD86IChtb2RlOiAndGl0bGUnIHwgJ3BsYXlpbmcnIHwgJ2NvdXBvbicgfCAnZ2FtZW92ZXInKSA9PiB2b2lkO1xuXG4gIGNvbnN0cnVjdG9yKGJ1cz86IEV2ZW50RW1pdHRlcikge1xuICAgIHN1cGVyKHsga2V5OiAnTWFya2V0U2NlbmUnIH0pO1xuICAgIHRoaXMuYnVzID0gYnVzID8/IG5ldyBFdmVudEVtaXR0ZXIoKTtcbiAgfVxuXG4gIHB1YmxpYyBpbml0KGRhdGE/OiB7IGJ1cz86IEV2ZW50RW1pdHRlciB9KTogdm9pZCB7XG4gICAgaWYgKGRhdGE/LmJ1cykge1xuICAgICAgdGhpcy5idXMgPSBkYXRhLmJ1cztcbiAgICB9XG4gICAgdGhpcy5jdXJyZW50VGlsdCA9IDA7XG4gICAgdGhpcy50YXJnZXRUaWx0ID0gMDtcbiAgICB0aGlzLnRpbHRWZWxvY2l0eSA9IDA7XG4gICAgdGhpcy5pZGxlRGVtb01vZGUgPSB0cnVlO1xuICAgIHRoaXMuZWxhcHNlZCA9IDA7XG4gICAgdGhpcy5sZWZ0T3B0ID0gbnVsbDtcbiAgICB0aGlzLnJpZ2h0T3B0ID0gbnVsbDtcbiAgICB0aGlzLm1vdGVzID0gW107XG4gIH1cblxuICBwdWJsaWMgcHJlbG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2dyb2NlcnlfYmcnLCAnYXNzZXRzL2JhY2tncm91bmRzL2dyb2NlcnlfYWlzbGVfYmcucG5nJyk7XG4gICAgZm9yIChjb25zdCBrZXkgb2YgU1BSSVRFX0tFWVMpIHtcbiAgICAgIHRoaXMubG9hZC5pbWFnZShrZXksIGBhc3NldHMvc3ByaXRlcy8ke2tleX0ucG5nYCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGNyZWF0ZSgpOiB2b2lkIHtcbiAgICAvLyBTb2Z0IHBhcnRpY2xlIGRvdCB0ZXh0dXJlIChndWFyZCBhZ2FpbnN0IGdsb2JhbCB0ZXh0dXJlIHBlcnNpc3RlbmNlIGFjcm9zcyByZXN0YXJ0cylcbiAgICBpZiAoIXRoaXMudGV4dHVyZXMuZXhpc3RzKCdzcGFya2xlX2RvdCcpKSB7XG4gICAgICBjb25zdCBnID0gdGhpcy5tYWtlLmdyYXBoaWNzKHsgeDogMCwgeTogMCB9KTtcbiAgICAgIGcuZmlsbFN0eWxlKDB4ZmZmZmZmLCAxKTtcbiAgICAgIGcuZmlsbENpcmNsZSg4LCA4LCA4KTtcbiAgICAgIGcuZ2VuZXJhdGVUZXh0dXJlKCdzcGFya2xlX2RvdCcsIDE2LCAxNik7XG4gICAgICBnLmRlc3Ryb3koKTtcbiAgICB9XG5cbiAgICAvLyBCYWNrZ3JvdW5kIGltYWdlXG4gICAgdGhpcy5iZyA9IHRoaXMuYWRkLmltYWdlKDAsIDAsICdncm9jZXJ5X2JnJykuc2V0T3JpZ2luKDAuNSwgMC41KTtcbiAgICB0aGlzLnZpZ25ldHRlID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcblxuICAgIC8vIEFtYmllbnQgZmxvYXRpbmcgc3VubGl0IG1vdGVzXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxNjsgaSsrKSB7XG4gICAgICBjb25zdCBkb3QgPSB0aGlzLmFkZC5jaXJjbGUoXG4gICAgICAgIFBoYXNlci5NYXRoLkJldHdlZW4oNDAsIDEyNDApLFxuICAgICAgICBQaGFzZXIuTWF0aC5CZXR3ZWVuKDQwLCA2ODApLFxuICAgICAgICBQaGFzZXIuTWF0aC5CZXR3ZWVuKDIsIDUpLFxuICAgICAgICBpICUgMiA9PT0gMCA/IDB4ZmVmMDhhIDogMHg5OWY2ZTQsXG4gICAgICAgIDAuMzhcbiAgICAgICk7XG4gICAgICB0aGlzLm1vdGVzLnB1c2goe1xuICAgICAgICBkb3QsXG4gICAgICAgIHZ4OiBQaGFzZXIuTWF0aC5GbG9hdEJldHdlZW4oLTgsIDgpLFxuICAgICAgICB2eTogUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKC0xMiwgLTQpLFxuICAgICAgICBwaGFzZTogUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKDAsIE1hdGguUEkgKiAyKSxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIEJ1aWxkIEJhbGFuY2UgU2NhbGUgRnVsY3J1bVxuICAgIHRoaXMuc2NhbGVSb290ID0gdGhpcy5hZGQuY29udGFpbmVyKDAsIDApO1xuICAgIHRoaXMucGVkZXN0YWxHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIHRoaXMuc2NhbGVSb290LmFkZCh0aGlzLnBlZGVzdGFsR2Z4KTtcblxuICAgIHRoaXMuYmVhbUNvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAtNjgpO1xuICAgIHRoaXMuYmVhbUdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgdGhpcy5iZWFtQ29udGFpbmVyLmFkZCh0aGlzLmJlYW1HZngpO1xuICAgIHRoaXMuc2NhbGVSb290LmFkZCh0aGlzLmJlYW1Db250YWluZXIpO1xuXG4gICAgLy8gTGVmdCAmIHJpZ2h0IHBhbnMgKGNoaWxkcmVuIG9mIHNjYWxlUm9vdCBzbyB0aGV5IHN0YXkgdXByaWdodCB3aGlsZSB0cmFja2luZyBiZWFtIGVuZHBvaW50cylcbiAgICB0aGlzLmxlZnRQYW5Db250YWluZXIgPSB0aGlzLmFkZC5jb250YWluZXIoLXRoaXMuYmVhbUhhbGZMZW4sIC02OCk7XG4gICAgdGhpcy5yaWdodFBhbkNvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcih0aGlzLmJlYW1IYWxmTGVuLCAtNjgpO1xuXG4gICAgdGhpcy5sZWZ0UGFuR2Z4ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICB0aGlzLnJpZ2h0UGFuR2Z4ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcblxuICAgIHRoaXMubGVmdFNwcml0ZSA9IHRoaXMuYWRkLmltYWdlKDAsIHRoaXMucGFuRHJvcCAtIDQsICdjZXJlYWwnKS5zZXRPcmlnaW4oMC41LCAxLjApO1xuICAgIHRoaXMucmlnaHRTcHJpdGUgPSB0aGlzLmFkZC5pbWFnZSgwLCB0aGlzLnBhbkRyb3AgLSA0LCAnanVpY2UnKS5zZXRPcmlnaW4oMC41LCAxLjApO1xuXG4gICAgdGhpcy5sZWZ0VGFnQmcgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIHRoaXMucmlnaHRUYWdCZyA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG5cbiAgICBjb25zdCB0YWdTdHlsZTogUGhhc2VyLlR5cGVzLkdhbWVPYmplY3RzLlRleHQuVGV4dFN0eWxlID0ge1xuICAgICAgZm9udEZhbWlseTogJ1wiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxNXB4JyxcbiAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgY29sb3I6ICcjZmZmZmZmJyxcbiAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICB9O1xuICAgIGNvbnN0IG5hbWVTdHlsZTogUGhhc2VyLlR5cGVzLkdhbWVPYmplY3RzLlRleHQuVGV4dFN0eWxlID0ge1xuICAgICAgZm9udEZhbWlseTogJ1wiTGlsaXRhIE9uZVwiLCBzYW5zLXNlcmlmJyxcbiAgICAgIGZvbnRTaXplOiAnMTVweCcsXG4gICAgICBjb2xvcjogJyMxZTI5M2InLFxuICAgICAgYWxpZ246ICdjZW50ZXInLFxuICAgICAgc3Ryb2tlOiAnI2ZmZmZmZicsXG4gICAgICBzdHJva2VUaGlja25lc3M6IDQsXG4gICAgfTtcblxuICAgIHRoaXMubGVmdFRhZ1RleHQgPSB0aGlzLmFkZC50ZXh0KDAsIC0xMDQsICckMC45MC8xMDBnJywgdGFnU3R5bGUpLnNldE9yaWdpbigwLjUsIDAuNSk7XG4gICAgdGhpcy5yaWdodFRhZ1RleHQgPSB0aGlzLmFkZC50ZXh0KDAsIC0xMDQsICckMS4xMC8xMDBnJywgdGFnU3R5bGUpLnNldE9yaWdpbigwLjUsIDAuNSk7XG5cbiAgICB0aGlzLmxlZnROYW1lVGV4dCA9IHRoaXMuYWRkLnRleHQoMCwgdGhpcy5wYW5Ecm9wICsgMjAsICdTdGFuZGFyZCcsIG5hbWVTdHlsZSkuc2V0T3JpZ2luKDAuNSwgMC41KTtcbiAgICB0aGlzLnJpZ2h0TmFtZVRleHQgPSB0aGlzLmFkZC50ZXh0KDAsIHRoaXMucGFuRHJvcCArIDIwLCAnRmFtaWx5IFNpemUnLCBuYW1lU3R5bGUpLnNldE9yaWdpbigwLjUsIDAuNSk7XG5cbiAgICB0aGlzLmxlZnRQYW5Db250YWluZXIuYWRkKFtcbiAgICAgIHRoaXMubGVmdFBhbkdmeCxcbiAgICAgIHRoaXMubGVmdFNwcml0ZSxcbiAgICAgIHRoaXMubGVmdFRhZ0JnLFxuICAgICAgdGhpcy5sZWZ0VGFnVGV4dCxcbiAgICAgIHRoaXMubGVmdE5hbWVUZXh0LFxuICAgIF0pO1xuICAgIHRoaXMucmlnaHRQYW5Db250YWluZXIuYWRkKFtcbiAgICAgIHRoaXMucmlnaHRQYW5HZngsXG4gICAgICB0aGlzLnJpZ2h0U3ByaXRlLFxuICAgICAgdGhpcy5yaWdodFRhZ0JnLFxuICAgICAgdGhpcy5yaWdodFRhZ1RleHQsXG4gICAgICB0aGlzLnJpZ2h0TmFtZVRleHQsXG4gICAgXSk7XG5cbiAgICB0aGlzLnNjYWxlUm9vdC5hZGQoW3RoaXMubGVmdFBhbkNvbnRhaW5lciwgdGhpcy5yaWdodFBhbkNvbnRhaW5lcl0pO1xuXG4gICAgdGhpcy5jZW50ZXJCYWRnZVRleHQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMCwgNDgsICdVTklUIENPU1QgU0NBTEUnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdcIkxpbGl0YSBPbmVcIiwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMTRweCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZmZmZicsXG4gICAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KTtcbiAgICB0aGlzLnNjYWxlUm9vdC5hZGQodGhpcy5jZW50ZXJCYWRnZVRleHQpO1xuXG4gICAgdGhpcy5sYXNlckdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgdGhpcy5zY2FsZVJvb3QuYWRkKHRoaXMubGFzZXJHZngpO1xuXG4gICAgdGhpcy5kcmF3U2NhbGVHZW9tZXRyeSgpO1xuICAgIHRoaXMuc2hvd0RlbW9TY2FsZSgpO1xuXG4gICAgLy8gTGF5b3V0IGltbWVkaWF0ZWx5ICsgc3Vic2NyaWJlIHRvIHJlc2l6ZVxuICAgIHRoaXMubGF5b3V0KHRoaXMuc2NhbGUud2lkdGgsIHRoaXMuc2NhbGUuaGVpZ2h0KTtcbiAgICB0aGlzLm9uUmVzaXplQm91bmQgPSAoZ2FtZVNpemU6IFBoYXNlci5TdHJ1Y3RzLlNpemUpID0+IHtcbiAgICAgIHRoaXMubGF5b3V0KGdhbWVTaXplLndpZHRoLCBnYW1lU2l6ZS5oZWlnaHQpO1xuICAgIH07XG4gICAgdGhpcy5zY2FsZS5vbigncmVzaXplJywgdGhpcy5vblJlc2l6ZUJvdW5kKTtcblxuICAgIC8vIFN1YnNjcmliZSB0byBnYW1lIGNvbnRyb2xsZXIgZXZlbnRzXG4gICAgdGhpcy5vbkNvbXBhcmVCb3VuZCA9IChwYXlsb2FkOiBTY2FsZUNvbXBhcmVQYXlsb2FkKSA9PiB0aGlzLmFwcGx5Q29tcGFyZShwYXlsb2FkKTtcbiAgICB0aGlzLm9uUGlja0JvdW5kID0gKHBheWxvYWQ6IFBpY2tFZmZlY3RQYXlsb2FkKSA9PiB0aGlzLnBsYXlQaWNrRmVlZGJhY2socGF5bG9hZCk7XG4gICAgdGhpcy5vbk1vZGVCb3VuZCA9IChtb2RlKSA9PiB7XG4gICAgICBpZiAobW9kZSA9PT0gJ3RpdGxlJykge1xuICAgICAgICB0aGlzLmlkbGVEZW1vTW9kZSA9IHRydWU7XG4gICAgICAgIHRoaXMuc2hvd0RlbW9TY2FsZSgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5pZGxlRGVtb01vZGUgPSBmYWxzZTtcbiAgICAgIH1cbiAgICB9O1xuXG4gICAgdGhpcy5idXMub24oJ3NjYWxlOmNvbXBhcmUnLCB0aGlzLm9uQ29tcGFyZUJvdW5kKTtcbiAgICB0aGlzLmJ1cy5vbignYXVkaXQ6cGljaycsIHRoaXMub25QaWNrQm91bmQpO1xuICAgIHRoaXMuYnVzLm9uKCdnYW1lOm1vZGUnLCB0aGlzLm9uTW9kZUJvdW5kKTtcblxuICAgIHRoaXMuZXZlbnRzLm9uY2UoJ3NodXRkb3duJywgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMub25SZXNpemVCb3VuZCkgdGhpcy5zY2FsZS5vZmYoJ3Jlc2l6ZScsIHRoaXMub25SZXNpemVCb3VuZCk7XG4gICAgICBpZiAodGhpcy5vbkNvbXBhcmVCb3VuZCkgdGhpcy5idXMub2ZmKCdzY2FsZTpjb21wYXJlJywgdGhpcy5vbkNvbXBhcmVCb3VuZCk7XG4gICAgICBpZiAodGhpcy5vblBpY2tCb3VuZCkgdGhpcy5idXMub2ZmKCdhdWRpdDpwaWNrJywgdGhpcy5vblBpY2tCb3VuZCk7XG4gICAgICBpZiAodGhpcy5vbk1vZGVCb3VuZCkgdGhpcy5idXMub2ZmKCdnYW1lOm1vZGUnLCB0aGlzLm9uTW9kZUJvdW5kKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnVzLmVtaXQoJ3NjZW5lOnJlYWR5Jyk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdTY2FsZUdlb21ldHJ5KCk6IHZvaWQge1xuICAgIC8vIFBlZGVzdGFsICYgZnVsY3J1bSB0cmlhbmdsZVxuICAgIGNvbnN0IHAgPSB0aGlzLnBlZGVzdGFsR2Z4O1xuICAgIHAuY2xlYXIoKTtcblxuICAgIC8vIFNvZnQgZHJvcCBzaGFkb3cgb24gY291bnRlclxuICAgIHAuZmlsbFN0eWxlKDB4MGYxNzJhLCAwLjE4KTtcbiAgICBwLmZpbGxFbGxpcHNlKDAsIDc0LCAyNDAsIDI2KTtcblxuICAgIC8vIEJhc2UgcGxhdGVcbiAgICBwLmZpbGxTdHlsZSgweDBkOTQ4OCwgMSk7XG4gICAgcC5saW5lU3R5bGUoNCwgMHgxZTI5M2IsIDEpO1xuICAgIHAuZmlsbFJvdW5kZWRSZWN0KC05NiwgMjgsIDE5MiwgNDAsIDE0KTtcbiAgICBwLnN0cm9rZVJvdW5kZWRSZWN0KC05NiwgMjgsIDE5MiwgNDAsIDE0KTtcblxuICAgIC8vIFRvcCBoaWdobGlnaHQgb24gYmFzZVxuICAgIHAuZmlsbFN0eWxlKDB4MTRiOGE2LCAwLjkpO1xuICAgIHAuZmlsbFJvdW5kZWRSZWN0KC04NiwgMzMsIDE3MiwgMTAsIDUpO1xuXG4gICAgLy8gQ2VudHJhbCBwaWxsYXJcbiAgICBwLmZpbGxTdHlsZSgweGY4ZmFmYywgMSk7XG4gICAgcC5saW5lU3R5bGUoNCwgMHgxZTI5M2IsIDEpO1xuICAgIHAuZmlsbFJvdW5kZWRSZWN0KC0xNCwgLTc0LCAyOCwgMTA2LCA4KTtcbiAgICBwLnN0cm9rZVJvdW5kZWRSZWN0KC0xNCwgLTc0LCAyOCwgMTA2LCA4KTtcblxuICAgIC8vIEJyYXNzIGZ1bGNydW0gdHJpYW5nbGVcbiAgICBwLmZpbGxTdHlsZSgweGY1OWUwYiwgMSk7XG4gICAgcC5iZWdpblBhdGgoKTtcbiAgICBwLm1vdmVUbygwLCAtODYpO1xuICAgIHAubGluZVRvKDIyLCAtNTIpO1xuICAgIHAubGluZVRvKC0yMiwgLTUyKTtcbiAgICBwLmNsb3NlUGF0aCgpO1xuICAgIHAuZmlsbFBhdGgoKTtcbiAgICBwLnN0cm9rZVBhdGgoKTtcblxuICAgIC8vIFJvdGF0aW5nIGJlYW1cbiAgICBjb25zdCBiID0gdGhpcy5iZWFtR2Z4O1xuICAgIGIuY2xlYXIoKTtcbiAgICBiLmZpbGxTdHlsZSgweDFlMjkzYiwgMSk7XG4gICAgYi5maWxsUm91bmRlZFJlY3QoLXRoaXMuYmVhbUhhbGZMZW4gLSAxMCwgLTgsICh0aGlzLmJlYW1IYWxmTGVuICsgMTApICogMiwgMTYsIDgpO1xuICAgIGIuZmlsbFN0eWxlKDB4ZmJiZjI0LCAxKTtcbiAgICBiLmZpbGxSb3VuZGVkUmVjdCgtdGhpcy5iZWFtSGFsZkxlbiAtIDQsIC00LCAodGhpcy5iZWFtSGFsZkxlbiArIDQpICogMiwgOCwgNCk7XG5cbiAgICAvLyBQaXZvdCBwaW5cbiAgICBiLmZpbGxTdHlsZSgweGZmZmZmZiwgMSk7XG4gICAgYi5saW5lU3R5bGUoMywgMHgxZTI5M2IsIDEpO1xuICAgIGIuZmlsbENpcmNsZSgwLCAwLCAxMCk7XG4gICAgYi5zdHJva2VDaXJjbGUoMCwgMCwgMTApO1xuXG4gICAgLy8gRW5kIGhvb2tzXG4gICAgYi5maWxsQ2lyY2xlKC10aGlzLmJlYW1IYWxmTGVuLCAwLCA2KTtcbiAgICBiLnN0cm9rZUNpcmNsZSgtdGhpcy5iZWFtSGFsZkxlbiwgMCwgNik7XG4gICAgYi5maWxsQ2lyY2xlKHRoaXMuYmVhbUhhbGZMZW4sIDAsIDYpO1xuICAgIGIuc3Ryb2tlQ2lyY2xlKHRoaXMuYmVhbUhhbGZMZW4sIDAsIDYpO1xuXG4gICAgLy8gUGFuc1xuICAgIHRoaXMuZHJhd1Bhbih0aGlzLmxlZnRQYW5HZngpO1xuICAgIHRoaXMuZHJhd1Bhbih0aGlzLnJpZ2h0UGFuR2Z4KTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BhbihnOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3MpOiB2b2lkIHtcbiAgICBnLmNsZWFyKCk7XG4gICAgLy8gU3VzcGVuc2lvbiBjaGFpbnNcbiAgICBnLmxpbmVTdHlsZSgzLCAweDMzNDE1NSwgMC45KTtcbiAgICBnLmJlZ2luUGF0aCgpO1xuICAgIGcubW92ZVRvKDAsIDApO1xuICAgIGcubGluZVRvKC01NCwgdGhpcy5wYW5Ecm9wKTtcbiAgICBnLm1vdmVUbygwLCAwKTtcbiAgICBnLmxpbmVUbyg1NCwgdGhpcy5wYW5Ecm9wKTtcbiAgICBnLnN0cm9rZVBhdGgoKTtcblxuICAgIC8vIFRyYXkgYm93bFxuICAgIGcuZmlsbFN0eWxlKDB4ZjhmYWZjLCAxKTtcbiAgICBnLmxpbmVTdHlsZSgzLjUsIDB4MWUyOTNiLCAxKTtcbiAgICBnLmZpbGxSb3VuZGVkUmVjdCgtNjQsIHRoaXMucGFuRHJvcCAtIDQsIDEyOCwgMTYsIDgpO1xuICAgIGcuc3Ryb2tlUm91bmRlZFJlY3QoLTY0LCB0aGlzLnBhbkRyb3AgLSA0LCAxMjgsIDE2LCA4KTtcblxuICAgIC8vIFRyYXkgbWludCB0cmltXG4gICAgZy5maWxsU3R5bGUoMHgyZGQ0YmYsIDEpO1xuICAgIGcuZmlsbFJvdW5kZWRSZWN0KC01NCwgdGhpcy5wYW5Ecm9wLCAxMDgsIDYsIDMpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VW5pdFRhZyhcbiAgICBnOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3MsXG4gICAgY29sb3I6IG51bWJlcixcbiAgICBiYXJSYXRpbzogbnVtYmVyLFxuICAgIHZpc2libGU6IGJvb2xlYW5cbiAgKTogdm9pZCB7XG4gICAgZy5jbGVhcigpO1xuICAgIGlmICghdmlzaWJsZSkgcmV0dXJuO1xuICAgIGNvbnN0IHcgPSAxMzY7XG4gICAgY29uc3QgaCA9IDQ0O1xuICAgIGNvbnN0IHkgPSAtMTI0O1xuXG4gICAgZy5maWxsU3R5bGUoY29sb3IsIDAuOTYpO1xuICAgIGcubGluZVN0eWxlKDMsIDB4MWUyOTNiLCAxKTtcbiAgICBnLmZpbGxSb3VuZGVkUmVjdCgtdyAvIDIsIHksIHcsIGgsIDEwKTtcbiAgICBnLnN0cm9rZVJvdW5kZWRSZWN0KC13IC8gMiwgeSwgdywgaCwgMTApO1xuXG4gICAgLy8gTGl2ZSBtaW5pIHNjYWxlIGJhciBpbnNpZGUgdGhlIGZsb2F0aW5nIHRhZ1xuICAgIGcuZmlsbFN0eWxlKDB4MGYxNzJhLCAwLjM1KTtcbiAgICBnLmZpbGxSb3VuZGVkUmVjdCgtdyAvIDIgKyAxMCwgeSArIDMxLCB3IC0gMjAsIDcsIDMpO1xuICAgIGcuZmlsbFN0eWxlKDB4ZmZmZmZmLCAwLjk1KTtcbiAgICBnLmZpbGxSb3VuZGVkUmVjdCgtdyAvIDIgKyAxMCwgeSArIDMxLCBNYXRoLm1heCg4LCAodyAtIDIwKSAqIFBoYXNlci5NYXRoLkNsYW1wKGJhclJhdGlvLCAwLjE1LCAxKSksIDcsIDMpO1xuICB9XG5cbiAgcHJpdmF0ZSBzaG93RGVtb1NjYWxlKCk6IHZvaWQge1xuICAgIHRoaXMubGVmdFNwcml0ZS5zZXRUZXh0dXJlKCdjZXJlYWwnKS5zZXRWaXNpYmxlKHRydWUpLnNldFNjYWxlKDAuMzUpO1xuICAgIHRoaXMucmlnaHRTcHJpdGUuc2V0VGV4dHVyZSgncGFzdGEnKS5zZXRWaXNpYmxlKHRydWUpLnNldFNjYWxlKDAuMzkpO1xuICAgIHRoaXMubGVmdFRhZ1RleHQuc2V0VGV4dCgnJDAuOTAvMTAwZycpLnNldFZpc2libGUodHJ1ZSk7XG4gICAgdGhpcy5yaWdodFRhZ1RleHQuc2V0VGV4dCgnJDEuMTUvMTAwZycpLnNldFZpc2libGUodHJ1ZSk7XG4gICAgdGhpcy5sZWZ0TmFtZVRleHQuc2V0VGV4dCgnQkVTVCBWQUxVRScpLnNldFZpc2libGUodHJ1ZSk7XG4gICAgdGhpcy5yaWdodE5hbWVUZXh0LnNldFRleHQoJ0JVTEsgVFJBUCcpLnNldFZpc2libGUodHJ1ZSk7XG4gICAgdGhpcy5kcmF3VW5pdFRhZyh0aGlzLmxlZnRUYWdCZywgMHgxMGI5ODEsIDAuNjUsIHRydWUpO1xuICAgIHRoaXMuZHJhd1VuaXRUYWcodGhpcy5yaWdodFRhZ0JnLCAweGVmNDQ0NCwgMC45NiwgdHJ1ZSk7XG4gIH1cblxuICBwcml2YXRlIGFwcGx5Q29tcGFyZShwYXlsb2FkOiBTY2FsZUNvbXBhcmVQYXlsb2FkKTogdm9pZCB7XG4gICAgdGhpcy5pZGxlRGVtb01vZGUgPSBmYWxzZTtcbiAgICB0aGlzLmxlZnRPcHQgPSBwYXlsb2FkLmxlZnQ7XG4gICAgdGhpcy5yaWdodE9wdCA9IHBheWxvYWQucmlnaHQ7XG5cbiAgICAvLyBDb25maWd1cmUgbGVmdCBwYW5cbiAgICBpZiAodGhpcy5sZWZ0T3B0KSB7XG4gICAgICB0aGlzLmxlZnRTcHJpdGVcbiAgICAgICAgLnNldFRleHR1cmUodGhpcy5sZWZ0T3B0LnNwcml0ZUtleSlcbiAgICAgICAgLnNldFZpc2libGUodHJ1ZSlcbiAgICAgICAgLnNldFNjYWxlKDAuMzYgKiB0aGlzLmxlZnRPcHQudmlzdWFsU2NhbGUpO1xuICAgICAgdGhpcy5sZWZ0VGFnVGV4dC5zZXRUZXh0KGZvcm1hdFVuaXRQcmljZSh0aGlzLmxlZnRPcHQpKS5zZXRWaXNpYmxlKHRydWUpO1xuICAgICAgdGhpcy5sZWZ0TmFtZVRleHQuc2V0VGV4dCh0aGlzLmxlZnRPcHQubGFiZWwpLnNldFZpc2libGUodHJ1ZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMubGVmdFNwcml0ZS5zZXRWaXNpYmxlKGZhbHNlKTtcbiAgICAgIHRoaXMubGVmdFRhZ1RleHQuc2V0VGV4dCgnU0NBTiBJVEVNJykuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICAgIHRoaXMubGVmdE5hbWVUZXh0LnNldFRleHQoJ1RhcCBhbnkgcGFjayBiZWxvdycpLnNldFZpc2libGUodHJ1ZSk7XG4gICAgICB0aGlzLmRyYXdVbml0VGFnKHRoaXMubGVmdFRhZ0JnLCAweDY0NzQ4YiwgMC4yNSwgdHJ1ZSk7XG4gICAgfVxuXG4gICAgLy8gQ29uZmlndXJlIHJpZ2h0IHBhblxuICAgIGlmICh0aGlzLnJpZ2h0T3B0KSB7XG4gICAgICB0aGlzLnJpZ2h0U3ByaXRlXG4gICAgICAgIC5zZXRUZXh0dXJlKHRoaXMucmlnaHRPcHQuc3ByaXRlS2V5KVxuICAgICAgICAuc2V0VmlzaWJsZSh0cnVlKVxuICAgICAgICAuc2V0U2NhbGUoMC4zNiAqIHRoaXMucmlnaHRPcHQudmlzdWFsU2NhbGUpO1xuICAgICAgdGhpcy5yaWdodFRhZ1RleHQuc2V0VGV4dChmb3JtYXRVbml0UHJpY2UodGhpcy5yaWdodE9wdCkpLnNldFZpc2libGUodHJ1ZSk7XG4gICAgICB0aGlzLnJpZ2h0TmFtZVRleHQuc2V0VGV4dCh0aGlzLnJpZ2h0T3B0LmxhYmVsKS5zZXRWaXNpYmxlKHRydWUpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnJpZ2h0U3ByaXRlLnNldFZpc2libGUoZmFsc2UpO1xuICAgICAgdGhpcy5yaWdodFRhZ1RleHQuc2V0VGV4dCgnQ09NUEFSRScpLnNldFZpc2libGUodHJ1ZSk7XG4gICAgICB0aGlzLnJpZ2h0TmFtZVRleHQuc2V0VGV4dCgnU2NhbiAybmQgcGFjaycpLnNldFZpc2libGUodHJ1ZSk7XG4gICAgICB0aGlzLmRyYXdVbml0VGFnKHRoaXMucmlnaHRUYWdCZywgMHg2NDc0OGIsIDAuMjUsIHRydWUpO1xuICAgIH1cblxuICAgIC8vIENvbXB1dGUgdW5pdCBwcmljZSBjb21wYXJpc29uICYgdGFyZ2V0IHRpbHQhXG4gICAgLy8gSGlnaGVyICQvMTAwZyBpcyBIRUFWSUVSIChzaW5rcyBkb3duKTsgbG93ZXIgJC8xMDBnIGlzIExJR0hURVIgKGxpZnRzIHVwIGluIGdyZWVuISkuXG4gICAgaWYgKHRoaXMubGVmdE9wdCAmJiB0aGlzLnJpZ2h0T3B0KSB7XG4gICAgICBjb25zdCB1TCA9IGdldFVuaXRQcmljZVBlcjEwMCh0aGlzLmxlZnRPcHQpO1xuICAgICAgY29uc3QgdVIgPSBnZXRVbml0UHJpY2VQZXIxMDAodGhpcy5yaWdodE9wdCk7XG4gICAgICBjb25zdCBtYXhVID0gTWF0aC5tYXgodUwsIHVSLCAwLjAxKTtcbiAgICAgIGNvbnN0IGRpZmZSYXRpbyA9ICh1UiAtIHVMKSAvIG1heFU7IC8vIHBvc2l0aXZlID0+IHJpZ2h0IGlzIG1vcmUgZXhwZW5zaXZlID0+IHRpbHRzIGNsb2Nrd2lzZSAoK2FuZ2xlKVxuICAgICAgdGhpcy50YXJnZXRUaWx0ID0gUGhhc2VyLk1hdGguQ2xhbXAoZGlmZlJhdGlvICogMC43MiwgLTAuMjUsIDAuMjUpO1xuXG4gICAgICBjb25zdCBsZWZ0Q2hlYXBlciA9IHVMIDw9IHVSO1xuICAgICAgdGhpcy5kcmF3VW5pdFRhZyh0aGlzLmxlZnRUYWdCZywgbGVmdENoZWFwZXIgPyAweDEwYjk4MSA6IDB4ZWY0NDQ0LCB1TCAvIG1heFUsIHRydWUpO1xuICAgICAgdGhpcy5kcmF3VW5pdFRhZyh0aGlzLnJpZ2h0VGFnQmcsICFsZWZ0Q2hlYXBlciA/IDB4MTBiOTgxIDogMHhlZjQ0NDQsIHVSIC8gbWF4VSwgdHJ1ZSk7XG4gICAgfSBlbHNlIGlmICh0aGlzLmxlZnRPcHQpIHtcbiAgICAgIHRoaXMudGFyZ2V0VGlsdCA9IC0wLjE0O1xuICAgICAgdGhpcy5kcmF3VW5pdFRhZyh0aGlzLmxlZnRUYWdCZywgMHgwMjg0YzcsIDAuNjUsIHRydWUpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnRhcmdldFRpbHQgPSAwO1xuICAgIH1cblxuICAgIC8vIFBvcCBib3VuY2UgKyBsYXNlciBzd2VlcCBvbiBzY2FubmVkIHNpZGVcbiAgICBpZiAocGF5bG9hZC5sYXNlclNpZGUgIT09ICdub25lJykge1xuICAgICAgY29uc3QgdGFyZ2V0U3ByaXRlID0gcGF5bG9hZC5sYXNlclNpZGUgPT09ICdsZWZ0JyA/IHRoaXMubGVmdFNwcml0ZSA6IHRoaXMucmlnaHRTcHJpdGU7XG4gICAgICBjb25zdCBiYXNlU2NhbGUgPSB0YXJnZXRTcHJpdGUuc2NhbGVYO1xuICAgICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgICAgdGFyZ2V0czogdGFyZ2V0U3ByaXRlLFxuICAgICAgICBzY2FsZVg6IGJhc2VTY2FsZSAqIDEuMTIsXG4gICAgICAgIHNjYWxlWTogYmFzZVNjYWxlICogMS4xMixcbiAgICAgICAgZHVyYXRpb246IDEyMCxcbiAgICAgICAgeW95bzogdHJ1ZSxcbiAgICAgICAgZWFzZTogJ0JhY2suZWFzZU91dCcsXG4gICAgICB9KTtcbiAgICAgIHRoaXMudHJpZ2dlckxhc2VyU3dlZXAocGF5bG9hZC5sYXNlclNpZGUpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdHJpZ2dlckxhc2VyU3dlZXAoc2lkZTogJ2xlZnQnIHwgJ3JpZ2h0Jyk6IHZvaWQge1xuICAgIHRoaXMubGFzZXJUYXJnZXRTaWRlID0gc2lkZTtcbiAgICBpZiAodGhpcy5sYXNlclR3ZWVuKSB7XG4gICAgICB0aGlzLmxhc2VyVHdlZW4uc3RvcCgpO1xuICAgIH1cbiAgICB0aGlzLmxhc2VyUHJvZ3Jlc3MudCA9IDA7XG4gICAgdGhpcy5sYXNlclR3ZWVuID0gdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgIHRhcmdldHM6IHRoaXMubGFzZXJQcm9ncmVzcyxcbiAgICAgIHQ6IDEsXG4gICAgICBkdXJhdGlvbjogMzgwLFxuICAgICAgZWFzZTogJ1NpbmUuZWFzZUluT3V0JyxcbiAgICAgIG9uQ29tcGxldGU6ICgpID0+IHtcbiAgICAgICAgdGhpcy5sYXNlclRhcmdldFNpZGUgPSAnbm9uZSc7XG4gICAgICAgIHRoaXMubGFzZXJHZnguY2xlYXIoKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHBsYXlQaWNrRmVlZGJhY2socGF5bG9hZDogUGlja0VmZmVjdFBheWxvYWQpOiB2b2lkIHtcbiAgICBjb25zdCBjeCA9IHRoaXMuc2NhbGUud2lkdGggKiAwLjU7XG4gICAgY29uc3QgY3kgPSB0aGlzLnNjYWxlUm9vdC55IC0gMzA7XG4gICAgY29uc3QgY29sb3IgPSBwYXlsb2FkLmlzQmVzdCA/IDB4MTBiOTgxIDogMHhlZjQ0NDQ7XG5cbiAgICAvLyBQYXJ0aWNsZSBidXJzdFxuICAgIGNvbnN0IGVtaXR0ZXIgPSB0aGlzLmFkZC5wYXJ0aWNsZXMoY3gsIGN5LCAnc3BhcmtsZV9kb3QnLCB7XG4gICAgICBzcGVlZDogeyBtaW46IDkwLCBtYXg6IDI0MCB9LFxuICAgICAgYW5nbGU6IHsgbWluOiAyMDAsIG1heDogMzQwIH0sXG4gICAgICBzY2FsZTogeyBzdGFydDogMC45LCBlbmQ6IDAgfSxcbiAgICAgIHRpbnQ6IHBheWxvYWQuaXNCZXN0ID8gWzB4MTBiOTgxLCAweGZiYmYyNCwgMHgzNGQzOTldIDogWzB4ZWY0NDQ0LCAweGY5NzMxNiwgMHhmY2E1YTVdLFxuICAgICAgbGlmZXNwYW46IDYyMCxcbiAgICAgIGdyYXZpdHlZOiAyNjAsXG4gICAgICBxdWFudGl0eTogcGF5bG9hZC5pc0Jlc3QgPyAyMiA6IDE0LFxuICAgICAgZW1pdHRpbmc6IGZhbHNlLFxuICAgIH0pO1xuICAgIGVtaXR0ZXIuZXhwbG9kZShwYXlsb2FkLmlzQmVzdCA/IDIyIDogMTQpO1xuICAgIHRoaXMudGltZS5kZWxheWVkQ2FsbCg3NTAsICgpID0+IGVtaXR0ZXIuZGVzdHJveSgpKTtcblxuICAgIC8vIEZsb2F0aW5nIGNhbGxvdXQgdGV4dFxuICAgIGNvbnN0IHR4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dChjeCwgY3kgLSAxMCwgYCR7cGF5bG9hZC5sYWJlbH1cXG4ke3BheWxvYWQuc3VibGFiZWx9YCwge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJMaWxpdGEgT25lXCIsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzI0cHgnLFxuICAgICAgICBjb2xvcjogcGF5bG9hZC5pc0Jlc3QgPyAnIzA2NWY0NicgOiAnIzk5MWIxYicsXG4gICAgICAgIHN0cm9rZTogJyNmZmZmZmYnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDYsXG4gICAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KVxuICAgICAgLnNldERlcHRoKDUwKTtcblxuICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICB0YXJnZXRzOiB0eHQsXG4gICAgICB5OiBjeSAtIDgyLFxuICAgICAgYWxwaGE6IDAsXG4gICAgICBkdXJhdGlvbjogMTE1MCxcbiAgICAgIGVhc2U6ICdDdWJpYy5lYXNlT3V0JyxcbiAgICAgIG9uQ29tcGxldGU6ICgpID0+IHR4dC5kZXN0cm95KCksXG4gICAgfSk7XG5cbiAgICBpZiAoIXBheWxvYWQuaXNCZXN0KSB7XG4gICAgICB0aGlzLmNhbWVyYXMubWFpbi5zaGFrZSgxODAsIDAuMDA0KTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gR2VudGxlIGNlbGVicmF0b3J5IGdsb3cgcHVsc2Ugb24gYmFzZVxuICAgICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgICAgdGFyZ2V0czogdGhpcy5zY2FsZVJvb3QsXG4gICAgICAgIHNjYWxlWDogdGhpcy5zY2FsZVVuaXQgKiAxLjA0LFxuICAgICAgICBzY2FsZVk6IHRoaXMuc2NhbGVVbml0ICogMS4wNCxcbiAgICAgICAgZHVyYXRpb246IDEzMCxcbiAgICAgICAgeW95bzogdHJ1ZSxcbiAgICAgICAgZWFzZTogJ1F1YWQuZWFzZU91dCcsXG4gICAgICB9KTtcbiAgICB9XG4gICAgdm9pZCBjb2xvcjtcbiAgfVxuXG4gIHB1YmxpYyBsYXlvdXQod2lkdGg6IG51bWJlciwgaGVpZ2h0OiBudW1iZXIpOiB2b2lkIHtcbiAgICAvLyBDb3Zlci1zY2FsZSBiYWNrZ3JvdW5kXG4gICAgaWYgKHRoaXMuYmcgJiYgdGhpcy5iZy50ZXh0dXJlKSB7XG4gICAgICBjb25zdCB0ZXhXID0gdGhpcy5iZy53aWR0aCB8fCAyMDQ4O1xuICAgICAgY29uc3QgdGV4SCA9IHRoaXMuYmcuaGVpZ2h0IHx8IDEwMjQ7XG4gICAgICBjb25zdCBzY2FsZSA9IE1hdGgubWF4KHdpZHRoIC8gdGV4VywgaGVpZ2h0IC8gdGV4SCk7XG4gICAgICB0aGlzLmJnLnNldFBvc2l0aW9uKHdpZHRoICogMC41LCBoZWlnaHQgKiAwLjUpLnNldFNjYWxlKHNjYWxlKTtcbiAgICB9XG5cbiAgICAvLyBTb2Z0IGZyYW1pbmcgc2NyaW0gc28gc2NhbGUgJiBIVUQgcG9wIGNsZWFubHlcbiAgICBpZiAodGhpcy52aWduZXR0ZSkge1xuICAgICAgdGhpcy52aWduZXR0ZS5jbGVhcigpO1xuICAgICAgdGhpcy52aWduZXR0ZS5maWxsU3R5bGUoMHhmZmZiZjIsIDAuMTQpO1xuICAgICAgdGhpcy52aWduZXR0ZS5maWxsUmVjdCgwLCAwLCB3aWR0aCwgaGVpZ2h0KTtcbiAgICB9XG5cbiAgICAvLyBSZXNlcnZlIHZlcnRpY2FsIHNwYWNlIGZvciB0b3AgSFVEIGFuZCBib3R0b20gcHJvZHVjdCBkb2NrXG4gICAgY29uc3QgaXNTaG9ydCA9IGhlaWdodCA8IDUwMDtcbiAgICBjb25zdCB0b3BSZXNlcnZlID0gaXNTaG9ydCA/IDU2IDogODY7XG4gICAgY29uc3QgYm90dG9tUmVzZXJ2ZSA9IGlzU2hvcnQgPyAxNjggOiAyNTQ7XG4gICAgY29uc3QgYXZhaWxIID0gTWF0aC5tYXgoMTEwLCBoZWlnaHQgLSB0b3BSZXNlcnZlIC0gYm90dG9tUmVzZXJ2ZSk7XG4gICAgY29uc3QgY2VudGVyWSA9IHRvcFJlc2VydmUgKyBhdmFpbEggKiAoaXNTaG9ydCA/IDAuNzIgOiAwLjY4KTtcblxuICAgIC8vIEZpdCBzY2FsZSBjbGVhbmx5IGluIGF2YWlsYWJsZSBzdGFnZSAodG90YWwgc3BhbiB+MzEwcHggaW5jbHVkaW5nIHJhaXNlZCB0YWdzKVxuICAgIGNvbnN0IHNXID0gKHdpZHRoICogMC44NCkgLyA1MjA7XG4gICAgY29uc3Qgc0ggPSBhdmFpbEggLyAoaXNTaG9ydCA/IDM0NSA6IDI5NSk7XG4gICAgdGhpcy5zY2FsZVVuaXQgPSBQaGFzZXIuTWF0aC5DbGFtcChNYXRoLm1pbihzVywgc0gpLCAwLjM2LCAxLjA1KTtcblxuICAgIHRoaXMuc2NhbGVSb290LnNldFBvc2l0aW9uKHdpZHRoICogMC41LCBjZW50ZXJZKS5zZXRTY2FsZSh0aGlzLnNjYWxlVW5pdCk7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlKF90aW1lOiBudW1iZXIsIGRlbHRhOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKGRlbHRhIC8gMTAwMCwgMC4wNSk7XG4gICAgdGhpcy5lbGFwc2VkICs9IGR0O1xuXG4gICAgLy8gSWRsZSBnZW50bGUgcm9ja2luZyBvbiB0aXRsZSBzY3JlZW5cbiAgICBpZiAodGhpcy5pZGxlRGVtb01vZGUpIHtcbiAgICAgIHRoaXMudGFyZ2V0VGlsdCA9IE1hdGguc2luKHRoaXMuZWxhcHNlZCAqIDEuMzUpICogMC4xNDtcbiAgICB9XG5cbiAgICAvLyBTcHJpbmctZGFtcGVyIHBoeXNpY3Mgb24gQmFsYW5jZSBTY2FsZSBGdWxjcnVtXG4gICAgY29uc3Qgc3RpZmZuZXNzID0gMzY7XG4gICAgY29uc3QgZGFtcGluZyA9IDcuMjtcbiAgICBjb25zdCBhY2NlbCA9ICh0aGlzLnRhcmdldFRpbHQgLSB0aGlzLmN1cnJlbnRUaWx0KSAqIHN0aWZmbmVzcyAtIHRoaXMudGlsdFZlbG9jaXR5ICogZGFtcGluZztcbiAgICB0aGlzLnRpbHRWZWxvY2l0eSArPSBhY2NlbCAqIGR0O1xuICAgIHRoaXMuY3VycmVudFRpbHQgKz0gdGhpcy50aWx0VmVsb2NpdHkgKiBkdDtcblxuICAgIHRoaXMuYmVhbUNvbnRhaW5lci5zZXRSb3RhdGlvbih0aGlzLmN1cnJlbnRUaWx0KTtcblxuICAgIC8vIEtlZXAgcGFucyBsZXZlbCB3aGlsZSB0cmFja2luZyByb3RhdGVkIGJlYW0gZW5kc1xuICAgIGNvbnN0IGNvcyA9IE1hdGguY29zKHRoaXMuY3VycmVudFRpbHQpO1xuICAgIGNvbnN0IHNpbiA9IE1hdGguc2luKHRoaXMuY3VycmVudFRpbHQpO1xuICAgIGNvbnN0IHBpdm90WSA9IHRoaXMuYmVhbUNvbnRhaW5lci55O1xuXG4gICAgdGhpcy5sZWZ0UGFuQ29udGFpbmVyLnNldFBvc2l0aW9uKC10aGlzLmJlYW1IYWxmTGVuICogY29zLCBwaXZvdFkgLSB0aGlzLmJlYW1IYWxmTGVuICogc2luKTtcbiAgICB0aGlzLnJpZ2h0UGFuQ29udGFpbmVyLnNldFBvc2l0aW9uKHRoaXMuYmVhbUhhbGZMZW4gKiBjb3MsIHBpdm90WSArIHRoaXMuYmVhbUhhbGZMZW4gKiBzaW4pO1xuXG4gICAgLy8gRHJhdyBzd2VlcGluZyBiYXJjb2RlIGxhc2VyIGlmIGFjdGl2ZVxuICAgIGlmICh0aGlzLmxhc2VyVGFyZ2V0U2lkZSAhPT0gJ25vbmUnKSB7XG4gICAgICBjb25zdCBwYW4gPSB0aGlzLmxhc2VyVGFyZ2V0U2lkZSA9PT0gJ2xlZnQnID8gdGhpcy5sZWZ0UGFuQ29udGFpbmVyIDogdGhpcy5yaWdodFBhbkNvbnRhaW5lcjtcbiAgICAgIGNvbnN0IHN3ZWVwWSA9IHBhbi55ICsgdGhpcy5wYW5Ecm9wIC0gMTIgLSB0aGlzLmxhc2VyUHJvZ3Jlc3MudCAqIDk1O1xuICAgICAgdGhpcy5sYXNlckdmeC5jbGVhcigpO1xuICAgICAgdGhpcy5sYXNlckdmeC5saW5lU3R5bGUoNCwgMHgwNmI2ZDQsIDAuOSk7XG4gICAgICB0aGlzLmxhc2VyR2Z4LmJlZ2luUGF0aCgpO1xuICAgICAgdGhpcy5sYXNlckdmeC5tb3ZlVG8ocGFuLnggLSA1Niwgc3dlZXBZKTtcbiAgICAgIHRoaXMubGFzZXJHZngubGluZVRvKHBhbi54ICsgNTYsIHN3ZWVwWSk7XG4gICAgICB0aGlzLmxhc2VyR2Z4LnN0cm9rZVBhdGgoKTtcblxuICAgICAgdGhpcy5sYXNlckdmeC5saW5lU3R5bGUoMiwgMHhmZmZmZmYsIDAuOTUpO1xuICAgICAgdGhpcy5sYXNlckdmeC5iZWdpblBhdGgoKTtcbiAgICAgIHRoaXMubGFzZXJHZngubW92ZVRvKHBhbi54IC0gNDgsIHN3ZWVwWSk7XG4gICAgICB0aGlzLmxhc2VyR2Z4LmxpbmVUbyhwYW4ueCArIDQ4LCBzd2VlcFkpO1xuICAgICAgdGhpcy5sYXNlckdmeC5zdHJva2VQYXRoKCk7XG4gICAgfVxuXG4gICAgLy8gRmxvYXQgYW1iaWVudCBtb3Rlc1xuICAgIGNvbnN0IHcgPSB0aGlzLnNjYWxlLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLnNjYWxlLmhlaWdodDtcbiAgICBmb3IgKGNvbnN0IG0gb2YgdGhpcy5tb3Rlcykge1xuICAgICAgbS5kb3QueCArPSAobS52eCArIE1hdGguc2luKHRoaXMuZWxhcHNlZCArIG0ucGhhc2UpICogNCkgKiBkdDtcbiAgICAgIG0uZG90LnkgKz0gbS52eSAqIGR0O1xuICAgICAgaWYgKG0uZG90LnkgPCAtMTApIHtcbiAgICAgICAgbS5kb3QueSA9IGggKyAxMDtcbiAgICAgICAgbS5kb3QueCA9IFBoYXNlci5NYXRoLkJldHdlZW4oMjAsIE1hdGgubWF4KDQwLCB3IC0gMjApKTtcbiAgICAgIH1cbiAgICAgIGlmIChtLmRvdC54IDwgLTEwKSBtLmRvdC54ID0gdyArIDEwO1xuICAgICAgaWYgKG0uZG90LnggPiB3ICsgMTApIG0uZG90LnggPSAtMTA7XG4gICAgfVxuICB9XG59XG4iLCAiaW1wb3J0IHsgUHJvZHVjdE9wdGlvbiwgV2Vla1BsYW4gfSBmcm9tICcuLi90eXBlcyc7XG5cbi8qKiBDb21wdXRlcyBwcmljZSBwZXIgMTAwZyBvciAxMDBtbCByb3VuZGVkIHRvIDQgZGVjaW1hbHMgZm9yIGNsZWFuIGNvbXBhcmlzb24gKi9cbmV4cG9ydCBmdW5jdGlvbiBnZXRVbml0UHJpY2VQZXIxMDAob3B0OiBQcm9kdWN0T3B0aW9uKTogbnVtYmVyIHtcbiAgcmV0dXJuIChvcHQucHJpY2UgLyBvcHQuYW1vdW50KSAqIDEwMDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdE1vbmV5KHZhbDogbnVtYmVyKTogc3RyaW5nIHtcbiAgcmV0dXJuIGAkJHt2YWwudG9GaXhlZCgyKX1gO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybWF0VW5pdFByaWNlKG9wdDogUHJvZHVjdE9wdGlvbik6IHN0cmluZyB7XG4gIHJldHVybiBgJCR7Z2V0VW5pdFByaWNlUGVyMTAwKG9wdCkudG9GaXhlZCgyKX0vMTAwJHtvcHQudW5pdH1gO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0QmVzdE9wdGlvbihvcHRpb25zOiBQcm9kdWN0T3B0aW9uW10pOiBQcm9kdWN0T3B0aW9uIHtcbiAgcmV0dXJuIG9wdGlvbnMucmVkdWNlKChiZXN0LCBjdXIpID0+XG4gICAgZ2V0VW5pdFByaWNlUGVyMTAwKGN1cikgPCBnZXRVbml0UHJpY2VQZXIxMDAoYmVzdCkgPyBjdXIgOiBiZXN0XG4gICk7XG59XG5cbmV4cG9ydCBjb25zdCBXRUVLX1BMQU5TOiBXZWVrUGxhbltdID0gW1xuICB7XG4gICAgd2Vla051bWJlcjogMSxcbiAgICBidWRnZXQ6IDM0LjAsXG4gICAgdGltZUxpbWl0U2Vjb25kczogMTIwLFxuICAgIGFpc2xlczogW1xuICAgICAge1xuICAgICAgICBpZDogJ3cxLWNlcmVhbCcsXG4gICAgICAgIGFpc2xlTmFtZTogJ0NlcmVhbCcsXG4gICAgICAgIGNhdGVnb3J5TGFiZWw6ICdCcmVha2Zhc3QgT2F0cycsXG4gICAgICAgIHVuaXQ6ICdnJyxcbiAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgIHtcbiAgICAgICAgICAgIGlkOiAnYzEtc3RkJyxcbiAgICAgICAgICAgIGxhYmVsOiAnU3RhbmRhcmQgQm94JyxcbiAgICAgICAgICAgIHByaWNlOiAzLjYsXG4gICAgICAgICAgICBhbW91bnQ6IDQwMCxcbiAgICAgICAgICAgIHVuaXQ6ICdnJyxcbiAgICAgICAgICAgIHNwcml0ZUtleTogJ2NlcmVhbCcsXG4gICAgICAgICAgICB2aXN1YWxTY2FsZTogMC45NCxcbiAgICAgICAgICAgIHRyYXBUeXBlOiAnbm9uZScsXG4gICAgICAgICAgICBleHBsYW5hdGlvbjogJyQzLjYwIFx1MDBGNyA0ID0gJDAuOTAgcGVyIDEwMGcgXHUyMDE0IHRydWUgYmVzdCB2YWx1ZSEnLFxuICAgICAgICAgIH0sXG4gICAgICAgICAge1xuICAgICAgICAgICAgaWQ6ICdjMS1mYW0nLFxuICAgICAgICAgICAgbGFiZWw6ICdGYW1pbHkgU2l6ZScsXG4gICAgICAgICAgICBwcmljZTogNS41LFxuICAgICAgICAgICAgYW1vdW50OiA1NTAsXG4gICAgICAgICAgICB1bml0OiAnZycsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdjZXJlYWwnLFxuICAgICAgICAgICAgdmlzdWFsU2NhbGU6IDEuMTIsXG4gICAgICAgICAgICBzaGVsZkJhZGdlOiAnRkFNSUxZIFZBTFVFIScsXG4gICAgICAgICAgICB0cmFwVHlwZTogJ2J1bGtfdHJhcCcsXG4gICAgICAgICAgICBleHBsYW5hdGlvbjogJ0J1bGsgVHJhcCEgRmFtaWx5IFNpemUgaXMgJDEuMDAvMTAwZyBcdTIwMTQgMTBcdTAwQTIgcHJpY2llciBwZXIgMTAwZy4nLFxuICAgICAgICAgIH0sXG4gICAgICAgICAge1xuICAgICAgICAgICAgaWQ6ICdjMS1taW5pJyxcbiAgICAgICAgICAgIGxhYmVsOiAnTWluaSBQYWNrJyxcbiAgICAgICAgICAgIHByaWNlOiAyLjUsXG4gICAgICAgICAgICBhbW91bnQ6IDIwMCxcbiAgICAgICAgICAgIHVuaXQ6ICdnJyxcbiAgICAgICAgICAgIHNwcml0ZUtleTogJ2NlcmVhbCcsXG4gICAgICAgICAgICB2aXN1YWxTY2FsZTogMC44LFxuICAgICAgICAgICAgdHJhcFR5cGU6ICdzbWFsbF9tYXJrdXAnLFxuICAgICAgICAgICAgZXhwbGFuYXRpb246ICdTbWFsbCBwYWNrIG1hcmt1cDogJDEuMjUgcGVyIDEwMGcuJyxcbiAgICAgICAgICB9LFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICd3MS1wYXN0YScsXG4gICAgICAgIGFpc2xlTmFtZTogJ1Bhc3RhJyxcbiAgICAgICAgY2F0ZWdvcnlMYWJlbDogJ1Blbm5lIFBhc3RhJyxcbiAgICAgICAgdW5pdDogJ2cnLFxuICAgICAgICBvcHRpb25zOiBbXG4gICAgICAgICAge1xuICAgICAgICAgICAgaWQ6ICdwMS1zaHJpbmsnLFxuICAgICAgICAgICAgbGFiZWw6ICdDbGFzc2ljIEJveCcsXG4gICAgICAgICAgICBwcmljZTogMi40LFxuICAgICAgICAgICAgYW1vdW50OiA0MDAsXG4gICAgICAgICAgICB1bml0OiAnZycsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdwYXN0YScsXG4gICAgICAgICAgICB2aXN1YWxTY2FsZTogMS4wLFxuICAgICAgICAgICAgc2hlbGZCYWRnZTogJ1NBTUUgR1JFQVQgUFJJQ0UhJyxcbiAgICAgICAgICAgIHByZXZpb3VzQW1vdW50OiA1MDAsXG4gICAgICAgICAgICB0cmFwVHlwZTogJ3Nocmlua2ZsYXRpb24nLFxuICAgICAgICAgICAgZXhwbGFuYXRpb246ICdTaHJpbmtmbGF0aW9uISBXZWlnaHQgZHJvcHBlZCA1MDBnIFx1MjE5MiA0MDBnICgkMC42MC8xMDBnKS4nLFxuICAgICAgICAgIH0sXG4gICAgICAgICAge1xuICAgICAgICAgICAgaWQ6ICdwMS1wYW50cnknLFxuICAgICAgICAgICAgbGFiZWw6ICdQYW50cnkgUGFjaycsXG4gICAgICAgICAgICBwcmljZTogMi41LFxuICAgICAgICAgICAgYW1vdW50OiA1MDAsXG4gICAgICAgICAgICB1bml0OiAnZycsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdwYXN0YScsXG4gICAgICAgICAgICB2aXN1YWxTY2FsZTogMS4wNCxcbiAgICAgICAgICAgIHRyYXBUeXBlOiAnbm9uZScsXG4gICAgICAgICAgICBleHBsYW5hdGlvbjogJyQyLjUwIFx1MDBGNyA1ID0gJDAuNTAgcGVyIDEwMGcgXHUyMDE0IGJlYXRzIHRoZSBzaHJ1bmtlbiBib3ghJyxcbiAgICAgICAgICB9LFxuICAgICAgICAgIHtcbiAgICAgICAgICAgIGlkOiAncDEtdHdpbicsXG4gICAgICAgICAgICBsYWJlbDogJ1R3aW4gQnVuZGxlJyxcbiAgICAgICAgICAgIHByaWNlOiA0LjU1LFxuICAgICAgICAgICAgYW1vdW50OiA3MDAsXG4gICAgICAgICAgICB1bml0OiAnZycsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdwYXN0YScsXG4gICAgICAgICAgICB2aXN1YWxTY2FsZTogMS4xNCxcbiAgICAgICAgICAgIHNoZWxmQmFkZ2U6ICcyLVBBQ0sgREVBTCEnLFxuICAgICAgICAgICAgdHJhcFR5cGU6ICdidWxrX3RyYXAnLFxuICAgICAgICAgICAgZXhwbGFuYXRpb246ICdCdWxrIFRyYXAhIFR3aW4gQnVuZGxlIGNvc3RzICQwLjY1LzEwMGcuJyxcbiAgICAgICAgICB9LFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICd3MS1qdWljZScsXG4gICAgICAgIGFpc2xlTmFtZTogJ0p1aWNlJyxcbiAgICAgICAgY2F0ZWdvcnlMYWJlbDogJ09yYW5nZSBKdWljZScsXG4gICAgICAgIHVuaXQ6ICdtbCcsXG4gICAgICAgIG9wdGlvbnM6IFtcbiAgICAgICAgICB7XG4gICAgICAgICAgICBpZDogJ2oxLXNocmluaycsXG4gICAgICAgICAgICBsYWJlbDogJ1NsZWVrIENhcnRvbicsXG4gICAgICAgICAgICBwcmljZTogNC4wLFxuICAgICAgICAgICAgYW1vdW50OiA4MDAsXG4gICAgICAgICAgICB1bml0OiAnbWwnLFxuICAgICAgICAgICAgc3ByaXRlS2V5OiAnanVpY2UnLFxuICAgICAgICAgICAgdmlzdWFsU2NhbGU6IDEuMDQsXG4gICAgICAgICAgICBzaGVsZkJhZGdlOiAnTkVXIFNMRUVLIExPT0shJyxcbiAgICAgICAgICAgIHByZXZpb3VzQW1vdW50OiAxMDAwLFxuICAgICAgICAgICAgdHJhcFR5cGU6ICdzaHJpbmtmbGF0aW9uJyxcbiAgICAgICAgICAgIGV4cGxhbmF0aW9uOiAnU2hyaW5rZmxhdGlvbiEgQ2FydG9uIHNocmFuayAxMDAwbWwgXHUyMTkyIDgwMG1sICgkMC41MC8xMDBtbCkuJyxcbiAgICAgICAgICB9LFxuICAgICAgICAgIHtcbiAgICAgICAgICAgIGlkOiAnajEtb3JjaGFyZCcsXG4gICAgICAgICAgICBsYWJlbDogJ09yY2hhcmQgTGl0ZXInLFxuICAgICAgICAgICAgcHJpY2U6IDQuMixcbiAgICAgICAgICAgIGFtb3VudDogMTAwMCxcbiAgICAgICAgICAgIHVuaXQ6ICdtbCcsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdqdWljZScsXG4gICAgICAgICAgICB2aXN1YWxTY2FsZTogMS4wLFxuICAgICAgICAgICAgdHJhcFR5cGU6ICdub25lJyxcbiAgICAgICAgICAgIGV4cGxhbmF0aW9uOiAnJDQuMjAgXHUwMEY3IDEwID0gJDAuNDIgcGVyIDEwMG1sIFx1MjAxNCBsb3dlc3QgdW5pdCBwcmljZSEnLFxuICAgICAgICAgIH0sXG4gICAgICAgICAge1xuICAgICAgICAgICAgaWQ6ICdqMS1kdW8nLFxuICAgICAgICAgICAgbGFiZWw6ICdCcnVuY2ggTWVnYScsXG4gICAgICAgICAgICBwcmljZTogNS43NixcbiAgICAgICAgICAgIGFtb3VudDogMTIwMCxcbiAgICAgICAgICAgIHVuaXQ6ICdtbCcsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdqdWljZScsXG4gICAgICAgICAgICB2aXN1YWxTY2FsZTogMS4xNCxcbiAgICAgICAgICAgIHNoZWxmQmFkZ2U6ICdNRUdBIFBPVVIhJyxcbiAgICAgICAgICAgIHRyYXBUeXBlOiAnYnVsa190cmFwJyxcbiAgICAgICAgICAgIGV4cGxhbmF0aW9uOiAnQnVsayBUcmFwISBDb3N0cyAkMC40OC8xMDBtbCB2cyAkMC40Mi8xMDBtbC4nLFxuICAgICAgICAgIH0sXG4gICAgICAgIF0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ3cxLXNuYWNrcycsXG4gICAgICAgIGFpc2xlTmFtZTogJ1NuYWNrcycsXG4gICAgICAgIGNhdGVnb3J5TGFiZWw6ICdUb3J0aWxsYSBDaGlwcycsXG4gICAgICAgIHVuaXQ6ICdnJyxcbiAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgIHtcbiAgICAgICAgICAgIGlkOiAnczEtcGFydHknLFxuICAgICAgICAgICAgbGFiZWw6ICdQYXJ0eSBNZWdhIEJhZycsXG4gICAgICAgICAgICBwcmljZTogNS40LFxuICAgICAgICAgICAgYW1vdW50OiA0NTAsXG4gICAgICAgICAgICB1bml0OiAnZycsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdzbmFja3MnLFxuICAgICAgICAgICAgdmlzdWFsU2NhbGU6IDEuMTQsXG4gICAgICAgICAgICBzaGVsZkJhZGdlOiAnUEFSVFkgU0laRSEnLFxuICAgICAgICAgICAgdHJhcFR5cGU6ICdidWxrX3RyYXAnLFxuICAgICAgICAgICAgZXhwbGFuYXRpb246ICdCdWxrIFRyYXAhIFBhcnR5IGJhZyBpcyAkMS4yMC8xMDBnLicsXG4gICAgICAgICAgfSxcbiAgICAgICAgICB7XG4gICAgICAgICAgICBpZDogJ3MxLXNocmluaycsXG4gICAgICAgICAgICBsYWJlbDogJ0NyaXNwIFNoYXJlIEJhZycsXG4gICAgICAgICAgICBwcmljZTogMy41LFxuICAgICAgICAgICAgYW1vdW50OiAyNTAsXG4gICAgICAgICAgICB1bml0OiAnZycsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdzbmFja3MnLFxuICAgICAgICAgICAgdmlzdWFsU2NhbGU6IDEuMDIsXG4gICAgICAgICAgICBzaGVsZkJhZGdlOiAnU1RJTEwgJDMuNTAhJyxcbiAgICAgICAgICAgIHByZXZpb3VzQW1vdW50OiAzNTAsXG4gICAgICAgICAgICB0cmFwVHlwZTogJ3Nocmlua2ZsYXRpb24nLFxuICAgICAgICAgICAgZXhwbGFuYXRpb246ICdTaHJpbmtmbGF0aW9uISBEcm9wcGVkIDM1MGcgXHUyMTkyIDI1MGcgKCQxLjQwLzEwMGcpLicsXG4gICAgICAgICAgfSxcbiAgICAgICAgICB7XG4gICAgICAgICAgICBpZDogJ3MxLXN0ZCcsXG4gICAgICAgICAgICBsYWJlbDogJ0ZpZXN0YSBTdGFuZGFyZCcsXG4gICAgICAgICAgICBwcmljZTogMy4zLFxuICAgICAgICAgICAgYW1vdW50OiAzMDAsXG4gICAgICAgICAgICB1bml0OiAnZycsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdzbmFja3MnLFxuICAgICAgICAgICAgdmlzdWFsU2NhbGU6IDAuOTQsXG4gICAgICAgICAgICB0cmFwVHlwZTogJ25vbmUnLFxuICAgICAgICAgICAgZXhwbGFuYXRpb246ICckMy4zMCBcdTAwRjcgMyA9ICQxLjEwIHBlciAxMDBnIFx1MjAxNCBiZXN0IGNydW5jaCBwZXIgZG9sbGFyIScsXG4gICAgICAgICAgfSxcbiAgICAgICAgXSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAndzEtZGV0ZXJnZW50JyxcbiAgICAgICAgYWlzbGVOYW1lOiAnTGF1bmRyeScsXG4gICAgICAgIGNhdGVnb3J5TGFiZWw6ICdMaXF1aWQgRGV0ZXJnZW50JyxcbiAgICAgICAgdW5pdDogJ21sJyxcbiAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgIHtcbiAgICAgICAgICAgIGlkOiAnZDEtanVtYm8nLFxuICAgICAgICAgICAgbGFiZWw6ICdKdW1ibyAyTCBKdWcnLFxuICAgICAgICAgICAgcHJpY2U6IDEyLjAsXG4gICAgICAgICAgICBhbW91bnQ6IDIwMDAsXG4gICAgICAgICAgICB1bml0OiAnbWwnLFxuICAgICAgICAgICAgc3ByaXRlS2V5OiAnZGV0ZXJnZW50JyxcbiAgICAgICAgICAgIHZpc3VhbFNjYWxlOiAxLjE1LFxuICAgICAgICAgICAgc2hlbGZCYWRnZTogJ0pVTUJPIFNBVkUhJyxcbiAgICAgICAgICAgIHRyYXBUeXBlOiAnYnVsa190cmFwJyxcbiAgICAgICAgICAgIGV4cGxhbmF0aW9uOiAnQnVsayBUcmFwISBKdW1ibyBqdWcgaXMgJDAuNjAvMTAwbWwuJyxcbiAgICAgICAgICB9LFxuICAgICAgICAgIHtcbiAgICAgICAgICAgIGlkOiAnZDEtc21hcnQnLFxuICAgICAgICAgICAgbGFiZWw6ICdTbWFydCAxLjVMIEp1ZycsXG4gICAgICAgICAgICBwcmljZTogOC4yNSxcbiAgICAgICAgICAgIGFtb3VudDogMTUwMCxcbiAgICAgICAgICAgIHVuaXQ6ICdtbCcsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdkZXRlcmdlbnQnLFxuICAgICAgICAgICAgdmlzdWFsU2NhbGU6IDEuMCxcbiAgICAgICAgICAgIHRyYXBUeXBlOiAnbm9uZScsXG4gICAgICAgICAgICBleHBsYW5hdGlvbjogJyQ4LjI1IFx1MDBGNyAxNSA9ICQwLjU1IHBlciAxMDBtbCBcdTIwMTQgYmVzdCB1bml0IHZhbHVlIScsXG4gICAgICAgICAgfSxcbiAgICAgICAgICB7XG4gICAgICAgICAgICBpZDogJ2QxLXNocmluaycsXG4gICAgICAgICAgICBsYWJlbDogJ0ZyZXNoIENvbXBhY3QnLFxuICAgICAgICAgICAgcHJpY2U6IDYuOCxcbiAgICAgICAgICAgIGFtb3VudDogMTAwMCxcbiAgICAgICAgICAgIHVuaXQ6ICdtbCcsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdkZXRlcmdlbnQnLFxuICAgICAgICAgICAgdmlzdWFsU2NhbGU6IDAuOSxcbiAgICAgICAgICAgIHNoZWxmQmFkZ2U6ICdORVcgQk9UVExFIScsXG4gICAgICAgICAgICBwcmV2aW91c0Ftb3VudDogMTIwMCxcbiAgICAgICAgICAgIHRyYXBUeXBlOiAnc2hyaW5rZmxhdGlvbicsXG4gICAgICAgICAgICBleHBsYW5hdGlvbjogJ1Nocmlua2ZsYXRpb24hIFNocnVuayAxMjAwbWwgXHUyMTkyIDEwMDBtbCAoJDAuNjgvMTAwbWwpLicsXG4gICAgICAgICAgfSxcbiAgICAgICAgXSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAndzEtY29mZmVlJyxcbiAgICAgICAgYWlzbGVOYW1lOiAnQ29mZmVlJyxcbiAgICAgICAgY2F0ZWdvcnlMYWJlbDogJ1JvYXN0ZWQgQmVhbnMnLFxuICAgICAgICB1bml0OiAnZycsXG4gICAgICAgIG9wdGlvbnM6IFtcbiAgICAgICAgICB7XG4gICAgICAgICAgICBpZDogJ2YxLXNocmluaycsXG4gICAgICAgICAgICBsYWJlbDogJ0NsYXNzaWMgUm9hc3QnLFxuICAgICAgICAgICAgcHJpY2U6IDguMCxcbiAgICAgICAgICAgIGFtb3VudDogMzIwLFxuICAgICAgICAgICAgdW5pdDogJ2cnLFxuICAgICAgICAgICAgc3ByaXRlS2V5OiAnY29mZmVlJyxcbiAgICAgICAgICAgIHZpc3VhbFNjYWxlOiAxLjAsXG4gICAgICAgICAgICBzaGVsZkJhZGdlOiAnU0FNRSBQUklDRSEnLFxuICAgICAgICAgICAgcHJldmlvdXNBbW91bnQ6IDQwMCxcbiAgICAgICAgICAgIHRyYXBUeXBlOiAnc2hyaW5rZmxhdGlvbicsXG4gICAgICAgICAgICBleHBsYW5hdGlvbjogJ1Nocmlua2ZsYXRpb24hIExvc3QgODBnICg0MDBnIFx1MjE5MiAzMjBnKSA9ICQyLjUwLzEwMGcuJyxcbiAgICAgICAgICB9LFxuICAgICAgICAgIHtcbiAgICAgICAgICAgIGlkOiAnZjEtYnVsaycsXG4gICAgICAgICAgICBsYWJlbDogJ0JhcmlzdGEgQnVsaycsXG4gICAgICAgICAgICBwcmljZTogMTIuMCxcbiAgICAgICAgICAgIGFtb3VudDogNTAwLFxuICAgICAgICAgICAgdW5pdDogJ2cnLFxuICAgICAgICAgICAgc3ByaXRlS2V5OiAnY29mZmVlJyxcbiAgICAgICAgICAgIHZpc3VhbFNjYWxlOiAxLjE0LFxuICAgICAgICAgICAgc2hlbGZCYWRnZTogJ0JVTEsgQkFHIScsXG4gICAgICAgICAgICB0cmFwVHlwZTogJ2J1bGtfdHJhcCcsXG4gICAgICAgICAgICBleHBsYW5hdGlvbjogJ0J1bGsgVHJhcCEgQ29zdHMgJDIuNDAvMTAwZy4nLFxuICAgICAgICAgIH0sXG4gICAgICAgICAge1xuICAgICAgICAgICAgaWQ6ICdmMS1tb3JuaW5nJyxcbiAgICAgICAgICAgIGxhYmVsOiAnTW9ybmluZyBQb3VjaCcsXG4gICAgICAgICAgICBwcmljZTogOC40LFxuICAgICAgICAgICAgYW1vdW50OiA0MDAsXG4gICAgICAgICAgICB1bml0OiAnZycsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdjb2ZmZWUnLFxuICAgICAgICAgICAgdmlzdWFsU2NhbGU6IDAuOTYsXG4gICAgICAgICAgICB0cmFwVHlwZTogJ25vbmUnLFxuICAgICAgICAgICAgZXhwbGFuYXRpb246ICckOC40MCBcdTAwRjcgNCA9ICQyLjEwIHBlciAxMDBnIFx1MjAxNCBzbWFydCBhdWRpdCB3aW5uZXIhJyxcbiAgICAgICAgICB9LFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICBdLFxuICAgIG1pZENvdXBvbjoge1xuICAgICAgaWQ6ICd3MS1taWQnLFxuICAgICAga2lja2VyOiAnTWlkLUNhcnQgRXhwcmVzcyBDb3Vwb24nLFxuICAgICAgdGl0bGU6ICdTdGFjayBZb3VyIDIgQ291cG9ucyEnLFxuICAgICAgdGF4UmF0ZTogMCxcbiAgICAgIGNvdXBvbnM6IFtcbiAgICAgICAge1xuICAgICAgICAgIGlkOiAncGN0LTIwJyxcbiAgICAgICAgICBraW5kOiAncGVyY2VudCcsXG4gICAgICAgICAgdmFsdWU6IDIwLFxuICAgICAgICAgIGxhYmVsOiAnMjAlIE9GRicsXG4gICAgICAgICAgc3VibGFiZWw6ICdBcHBsaWVzIHRvIGN1cnJlbnQgc3VidG90YWwnLFxuICAgICAgICB9LFxuICAgICAgICB7XG4gICAgICAgICAgaWQ6ICdkb2wtMicsXG4gICAgICAgICAga2luZDogJ2RvbGxhcicsXG4gICAgICAgICAgdmFsdWU6IDIuMCxcbiAgICAgICAgICBsYWJlbDogJyQyLjAwIE9GRicsXG4gICAgICAgICAgc3VibGFiZWw6ICdGbGF0IGRvbGxhciBkaXNjb3VudCcsXG4gICAgICAgIH0sXG4gICAgICBdLFxuICAgIH0sXG4gICAgZmluYWxDb3Vwb246IHtcbiAgICAgIGlkOiAndzEtZmluYWwnLFxuICAgICAga2lja2VyOiAnRmluYWwgQ2hlY2tvdXQgUmVnaXN0ZXInLFxuICAgICAgdGl0bGU6ICdDaGVja291dCBDb3Vwb24gU3RhY2shJyxcbiAgICAgIHRheFJhdGU6IDAuMDgsXG4gICAgICBjb3Vwb25zOiBbXG4gICAgICAgIHtcbiAgICAgICAgICBpZDogJ3BjdC0xNScsXG4gICAgICAgICAga2luZDogJ3BlcmNlbnQnLFxuICAgICAgICAgIHZhbHVlOiAxNSxcbiAgICAgICAgICBsYWJlbDogJzE1JSBPRkYnLFxuICAgICAgICAgIHN1YmxhYmVsOiAnTWVtYmVyIHBlcmNlbnRhZ2Ugb2ZmJyxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIGlkOiAnZG9sLTMnLFxuICAgICAgICAgIGtpbmQ6ICdkb2xsYXInLFxuICAgICAgICAgIHZhbHVlOiAzLjAsXG4gICAgICAgICAgbGFiZWw6ICckMy4wMCBPRkYnLFxuICAgICAgICAgIHN1YmxhYmVsOiAnSW5zdGFudCBiYXNrZXQgdm91Y2hlcicsXG4gICAgICAgIH0sXG4gICAgICBdLFxuICAgIH0sXG4gIH0sXG4gIHtcbiAgICB3ZWVrTnVtYmVyOiAyLFxuICAgIGJ1ZGdldDogMzUuMCxcbiAgICB0aW1lTGltaXRTZWNvbmRzOiAxMTAsXG4gICAgYWlzbGVzOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAndzItY2VyZWFsJyxcbiAgICAgICAgYWlzbGVOYW1lOiAnQ2VyZWFsJyxcbiAgICAgICAgY2F0ZWdvcnlMYWJlbDogJ0hvbmV5IEhvb3BzJyxcbiAgICAgICAgdW5pdDogJ2cnLFxuICAgICAgICBvcHRpb25zOiBbXG4gICAgICAgICAge1xuICAgICAgICAgICAgaWQ6ICdjMi1tZWdhJyxcbiAgICAgICAgICAgIGxhYmVsOiAnTWVnYSBCb3gnLFxuICAgICAgICAgICAgcHJpY2U6IDYuNixcbiAgICAgICAgICAgIGFtb3VudDogNjAwLFxuICAgICAgICAgICAgdW5pdDogJ2cnLFxuICAgICAgICAgICAgc3ByaXRlS2V5OiAnY2VyZWFsJyxcbiAgICAgICAgICAgIHZpc3VhbFNjYWxlOiAxLjE1LFxuICAgICAgICAgICAgc2hlbGZCYWRnZTogJ0dJQU5UIFNJWkUhJyxcbiAgICAgICAgICAgIHRyYXBUeXBlOiAnYnVsa190cmFwJyxcbiAgICAgICAgICAgIGV4cGxhbmF0aW9uOiAnQnVsayBUcmFwISBNZWdhIEJveCBpcyAkMS4xMC8xMDBnLicsXG4gICAgICAgICAgfSxcbiAgICAgICAgICB7XG4gICAgICAgICAgICBpZDogJ2MyLXNocmluaycsXG4gICAgICAgICAgICBsYWJlbDogJ1RhbGwgQ3Jpc3AgQm94JyxcbiAgICAgICAgICAgIHByaWNlOiAzLjg1LFxuICAgICAgICAgICAgYW1vdW50OiAzNTAsXG4gICAgICAgICAgICB1bml0OiAnZycsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdjZXJlYWwnLFxuICAgICAgICAgICAgdmlzdWFsU2NhbGU6IDEuMDQsXG4gICAgICAgICAgICBzaGVsZkJhZGdlOiAnU0FNRSBMT1cgUFJJQ0UhJyxcbiAgICAgICAgICAgIHByZXZpb3VzQW1vdW50OiA0NTAsXG4gICAgICAgICAgICB0cmFwVHlwZTogJ3Nocmlua2ZsYXRpb24nLFxuICAgICAgICAgICAgZXhwbGFuYXRpb246ICdTaHJpbmtmbGF0aW9uISBTaHJ1bmsgNDUwZyBcdTIxOTIgMzUwZyAoJDEuMTAvMTAwZykuJyxcbiAgICAgICAgICB9LFxuICAgICAgICAgIHtcbiAgICAgICAgICAgIGlkOiAnYzItc3RkJyxcbiAgICAgICAgICAgIGxhYmVsOiAnVmFsdWUgU3RhbmRhcmQnLFxuICAgICAgICAgICAgcHJpY2U6IDQuNSxcbiAgICAgICAgICAgIGFtb3VudDogNTAwLFxuICAgICAgICAgICAgdW5pdDogJ2cnLFxuICAgICAgICAgICAgc3ByaXRlS2V5OiAnY2VyZWFsJyxcbiAgICAgICAgICAgIHZpc3VhbFNjYWxlOiAwLjk2LFxuICAgICAgICAgICAgdHJhcFR5cGU6ICdub25lJyxcbiAgICAgICAgICAgIGV4cGxhbmF0aW9uOiAnJDQuNTAgXHUwMEY3IDUgPSAkMC45MCBwZXIgMTAwZyBcdTIwMTQgY2xlYXIgd2lubmVyIScsXG4gICAgICAgICAgfSxcbiAgICAgICAgXSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAndzItcGFzdGEnLFxuICAgICAgICBhaXNsZU5hbWU6ICdQYXN0YScsXG4gICAgICAgIGNhdGVnb3J5TGFiZWw6ICdBcnRpc2FuIFBlbm5lJyxcbiAgICAgICAgdW5pdDogJ2cnLFxuICAgICAgICBvcHRpb25zOiBbXG4gICAgICAgICAge1xuICAgICAgICAgICAgaWQ6ICdwMi1zdGQnLFxuICAgICAgICAgICAgbGFiZWw6ICdDaGVmIDUwMGcnLFxuICAgICAgICAgICAgcHJpY2U6IDIuMyxcbiAgICAgICAgICAgIGFtb3VudDogNTAwLFxuICAgICAgICAgICAgdW5pdDogJ2cnLFxuICAgICAgICAgICAgc3ByaXRlS2V5OiAncGFzdGEnLFxuICAgICAgICAgICAgdmlzdWFsU2NhbGU6IDAuOTgsXG4gICAgICAgICAgICB0cmFwVHlwZTogJ25vbmUnLFxuICAgICAgICAgICAgZXhwbGFuYXRpb246ICckMi4zMCBcdTAwRjcgNSA9ICQwLjQ2IHBlciAxMDBnIFx1MjAxNCBiZXN0IGRlYWwhJyxcbiAgICAgICAgICB9LFxuICAgICAgICAgIHtcbiAgICAgICAgICAgIGlkOiAncDItc2hyaW5rJyxcbiAgICAgICAgICAgIGxhYmVsOiAnSXRhbGlhbiBDbGFzc2ljJyxcbiAgICAgICAgICAgIHByaWNlOiAyLjIsXG4gICAgICAgICAgICBhbW91bnQ6IDQwMCxcbiAgICAgICAgICAgIHVuaXQ6ICdnJyxcbiAgICAgICAgICAgIHNwcml0ZUtleTogJ3Bhc3RhJyxcbiAgICAgICAgICAgIHZpc3VhbFNjYWxlOiAxLjAsXG4gICAgICAgICAgICBzaGVsZkJhZGdlOiAnTk9XICQyLjIwIScsXG4gICAgICAgICAgICBwcmV2aW91c0Ftb3VudDogNTAwLFxuICAgICAgICAgICAgdHJhcFR5cGU6ICdzaHJpbmtmbGF0aW9uJyxcbiAgICAgICAgICAgIGV4cGxhbmF0aW9uOiAnU2hyaW5rZmxhdGlvbiEgNDAwZyBhdCAkMi4yMCBpcyAkMC41NS8xMDBnLicsXG4gICAgICAgICAgfSxcbiAgICAgICAgICB7XG4gICAgICAgICAgICBpZDogJ3AyLWZhbWlseScsXG4gICAgICAgICAgICBsYWJlbDogJ0ZhbWlseSAxa2cnLFxuICAgICAgICAgICAgcHJpY2U6IDUuMixcbiAgICAgICAgICAgIGFtb3VudDogMTAwMCxcbiAgICAgICAgICAgIHVuaXQ6ICdnJyxcbiAgICAgICAgICAgIHNwcml0ZUtleTogJ3Bhc3RhJyxcbiAgICAgICAgICAgIHZpc3VhbFNjYWxlOiAxLjE1LFxuICAgICAgICAgICAgc2hlbGZCYWRnZTogJ0ZBTUlMWSBQQUNLIScsXG4gICAgICAgICAgICB0cmFwVHlwZTogJ2J1bGtfdHJhcCcsXG4gICAgICAgICAgICBleHBsYW5hdGlvbjogJ0J1bGsgVHJhcCEgMWtnIHBhY2sgaXMgJDAuNTIvMTAwZy4nLFxuICAgICAgICAgIH0sXG4gICAgICAgIF0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ3cyLWp1aWNlJyxcbiAgICAgICAgYWlzbGVOYW1lOiAnSnVpY2UnLFxuICAgICAgICBjYXRlZ29yeUxhYmVsOiAnQ2l0cnVzIEJsZW5kJyxcbiAgICAgICAgdW5pdDogJ21sJyxcbiAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgIHtcbiAgICAgICAgICAgIGlkOiAnajItanVnJyxcbiAgICAgICAgICAgIGxhYmVsOiAnRmFtaWx5IFBpdGNoZXInLFxuICAgICAgICAgICAgcHJpY2U6IDcuMixcbiAgICAgICAgICAgIGFtb3VudDogMTYwMCxcbiAgICAgICAgICAgIHVuaXQ6ICdtbCcsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdqdWljZScsXG4gICAgICAgICAgICB2aXN1YWxTY2FsZTogMS4xNCxcbiAgICAgICAgICAgIHNoZWxmQmFkZ2U6ICdGQU1JTFkgUElUQ0hFUiEnLFxuICAgICAgICAgICAgdHJhcFR5cGU6ICdidWxrX3RyYXAnLFxuICAgICAgICAgICAgZXhwbGFuYXRpb246ICdCdWxrIFRyYXAhICQ3LjIwIFx1MDBGNyAxNiA9ICQwLjQ1LzEwMG1sLicsXG4gICAgICAgICAgfSxcbiAgICAgICAgICB7XG4gICAgICAgICAgICBpZDogJ2oyLXB1cmUnLFxuICAgICAgICAgICAgbGFiZWw6ICdQdXJlIDFMIENhcnRvbicsXG4gICAgICAgICAgICBwcmljZTogMy45LFxuICAgICAgICAgICAgYW1vdW50OiAxMDAwLFxuICAgICAgICAgICAgdW5pdDogJ21sJyxcbiAgICAgICAgICAgIHNwcml0ZUtleTogJ2p1aWNlJyxcbiAgICAgICAgICAgIHZpc3VhbFNjYWxlOiAwLjk4LFxuICAgICAgICAgICAgdHJhcFR5cGU6ICdub25lJyxcbiAgICAgICAgICAgIGV4cGxhbmF0aW9uOiAnJDMuOTAgXHUwMEY3IDEwID0gJDAuMzkgcGVyIDEwMG1sIFx1MjAxNCBiZXN0IHZhbHVlIScsXG4gICAgICAgICAgfSxcbiAgICAgICAgICB7XG4gICAgICAgICAgICBpZDogJ2oyLXNsaW0nLFxuICAgICAgICAgICAgbGFiZWw6ICdTbGltIENhcnRvbicsXG4gICAgICAgICAgICBwcmljZTogMy42LFxuICAgICAgICAgICAgYW1vdW50OiA3NTAsXG4gICAgICAgICAgICB1bml0OiAnbWwnLFxuICAgICAgICAgICAgc3ByaXRlS2V5OiAnanVpY2UnLFxuICAgICAgICAgICAgdmlzdWFsU2NhbGU6IDAuOTQsXG4gICAgICAgICAgICBzaGVsZkJhZGdlOiAnRUFTWSBHUklQIScsXG4gICAgICAgICAgICBwcmV2aW91c0Ftb3VudDogOTUwLFxuICAgICAgICAgICAgdHJhcFR5cGU6ICdzaHJpbmtmbGF0aW9uJyxcbiAgICAgICAgICAgIGV4cGxhbmF0aW9uOiAnU2hyaW5rZmxhdGlvbiEgOTUwbWwgXHUyMTkyIDc1MG1sICgkMC40OC8xMDBtbCkuJyxcbiAgICAgICAgICB9LFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICd3Mi1zbmFja3MnLFxuICAgICAgICBhaXNsZU5hbWU6ICdTbmFja3MnLFxuICAgICAgICBjYXRlZ29yeUxhYmVsOiAnQ29ybiBDaGlwcycsXG4gICAgICAgIHVuaXQ6ICdnJyxcbiAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgIHtcbiAgICAgICAgICAgIGlkOiAnczItc2hyaW5rJyxcbiAgICAgICAgICAgIGxhYmVsOiAnQ3J1bmNoIEJhZycsXG4gICAgICAgICAgICBwcmljZTogMy42LFxuICAgICAgICAgICAgYW1vdW50OiAyNDAsXG4gICAgICAgICAgICB1bml0OiAnZycsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdzbmFja3MnLFxuICAgICAgICAgICAgdmlzdWFsU2NhbGU6IDEuMDIsXG4gICAgICAgICAgICBzaGVsZkJhZGdlOiAnRVhUUkEgQUlSWSEnLFxuICAgICAgICAgICAgcHJldmlvdXNBbW91bnQ6IDMwMCxcbiAgICAgICAgICAgIHRyYXBUeXBlOiAnc2hyaW5rZmxhdGlvbicsXG4gICAgICAgICAgICBleHBsYW5hdGlvbjogJ1Nocmlua2ZsYXRpb24hIDMwMGcgXHUyMTkyIDI0MGcgKCQxLjUwLzEwMGcpLicsXG4gICAgICAgICAgfSxcbiAgICAgICAgICB7XG4gICAgICAgICAgICBpZDogJ3MyLWJlc3QnLFxuICAgICAgICAgICAgbGFiZWw6ICdNYXJrZXQgNDAwZycsXG4gICAgICAgICAgICBwcmljZTogNC4yLFxuICAgICAgICAgICAgYW1vdW50OiA0MDAsXG4gICAgICAgICAgICB1bml0OiAnZycsXG4gICAgICAgICAgICBzcHJpdGVLZXk6ICdzbmFja3MnLFxuICAgICAgICAgICAgdmlzdWFsU2NhbGU6IDEuMDYsXG4gICAgICAgICAgICB0cmFwVHlwZTogJ25vbmUnLFxuICAgICAgICAgICAgZXhwbGFuYXRpb246ICckNC4yMCBcdTAwRjcgNCA9ICQxLjA1IHBlciAxMDBnIFx1MjAxNCBzbWFydCBwaWNrIScsXG4gICAgICAgICAgfSxcbiAgICAgICAgICB7XG4gICAgICAgICAgICBpZDogJ3MyLWJ1bGsnLFxuICAgICAgICAgICAgbGFiZWw6ICdUYWlsZ2F0ZSBCYWcnLFxuICAgICAgICAgICAgcHJpY2U6IDYuOSxcbiAgICAgICAgICAgIGFtb3VudDogNjAwLFxuICAgICAgICAgICAgdW5pdDogJ2cnLFxuICAgICAgICAgICAgc3ByaXRlS2V5OiAnc25hY2tzJyxcbiAgICAgICAgICAgIHZpc3VhbFNjYWxlOiAxLjE1LFxuICAgICAgICAgICAgc2hlbGZCYWRnZTogJ1RBSUxHQVRFIERFQUwhJyxcbiAgICAgICAgICAgIHRyYXBUeXBlOiAnYnVsa190cmFwJyxcbiAgICAgICAgICAgIGV4cGxhbmF0aW9uOiAnQnVsayBUcmFwISBDb3N0cyAkMS4xNS8xMDBnLicsXG4gICAgICAgICAgfSxcbiAgICAgICAgXSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAndzItZGV0ZXJnZW50JyxcbiAgICAgICAgYWlzbGVOYW1lOiAnTGF1bmRyeScsXG4gICAgICAgIGNhdGVnb3J5TGFiZWw6ICdGcmVzaCBXYXNoJyxcbiAgICAgICAgdW5pdDogJ21sJyxcbiAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgIHtcbiAgICAgICAgICAgIGlkOiAnZDItc3RkJyxcbiAgICAgICAgICAgIGxhYmVsOiAnRWNvIDEuMkwgSnVnJyxcbiAgICAgICAgICAgIHByaWNlOiA2LjAsXG4gICAgICAgICAgICBhbW91bnQ6IDEyMDAsXG4gICAgICAgICAgICB1bml0OiAnbWwnLFxuICAgICAgICAgICAgc3ByaXRlS2V5OiAnZGV0ZXJnZW50JyxcbiAgICAgICAgICAgIHZpc3VhbFNjYWxlOiAwLjk2LFxuICAgICAgICAgICAgdHJhcFR5cGU6ICdub25lJyxcbiAgICAgICAgICAgIGV4cGxhbmF0aW9uOiAnJDYuMDAgXHUwMEY3IDEyID0gJDAuNTAgcGVyIDEwMG1sIFx1MjAxNCBjbGVhbiBzYXZpbmdzIScsXG4gICAgICAgICAgfSxcbiAgICAgICAgICB7XG4gICAgICAgICAgICBpZDogJ2QyLW1lZ2EnLFxuICAgICAgICAgICAgbGFiZWw6ICdNZWdhIDIuNUwgSnVnJyxcbiAgICAgICAgICAgIHByaWNlOiAxNC41LFxuICAgICAgICAgICAgYW1vdW50OiAyNTAwLFxuICAgICAgICAgICAgdW5pdDogJ21sJyxcbiAgICAgICAgICAgIHNwcml0ZUtleTogJ2RldGVyZ2VudCcsXG4gICAgICAgICAgICB2aXN1YWxTY2FsZTogMS4xNSxcbiAgICAgICAgICAgIHNoZWxmQmFkZ2U6ICdNQVggU0laRSEnLFxuICAgICAgICAgICAgdHJhcFR5cGU6ICdidWxrX3RyYXAnLFxuICAgICAgICAgICAgZXhwbGFuYXRpb246ICdCdWxrIFRyYXAhICQxNC41MCBcdTAwRjcgMjUgPSAkMC41OC8xMDBtbC4nLFxuICAgICAgICAgIH0sXG4gICAgICAgICAge1xuICAgICAgICAgICAgaWQ6ICdkMi1zaHJpbmsnLFxuICAgICAgICAgICAgbGFiZWw6ICdXYXZlIEJvdHRsZScsXG4gICAgICAgICAgICBwcmljZTogNS40LFxuICAgICAgICAgICAgYW1vdW50OiA5MDAsXG4gICAgICAgICAgICB1bml0OiAnbWwnLFxuICAgICAgICAgICAgc3ByaXRlS2V5OiAnZGV0ZXJnZW50JyxcbiAgICAgICAgICAgIHZpc3VhbFNjYWxlOiAwLjkyLFxuICAgICAgICAgICAgc2hlbGZCYWRnZTogJ1NBTUUgQ0FQIScsXG4gICAgICAgICAgICBwcmV2aW91c0Ftb3VudDogMTEwMCxcbiAgICAgICAgICAgIHRyYXBUeXBlOiAnc2hyaW5rZmxhdGlvbicsXG4gICAgICAgICAgICBleHBsYW5hdGlvbjogJ1Nocmlua2ZsYXRpb24hIDExMDBtbCBcdTIxOTIgOTAwbWwgKCQwLjYwLzEwMG1sKS4nLFxuICAgICAgICAgIH0sXG4gICAgICAgIF0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ3cyLWNvZmZlZScsXG4gICAgICAgIGFpc2xlTmFtZTogJ0NvZmZlZScsXG4gICAgICAgIGNhdGVnb3J5TGFiZWw6ICdFc3ByZXNzbyBSb2FzdCcsXG4gICAgICAgIHVuaXQ6ICdnJyxcbiAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgIHtcbiAgICAgICAgICAgIGlkOiAnZjItYnVsaycsXG4gICAgICAgICAgICBsYWJlbDogJ0NhZmUgNjAwZyBCYWcnLFxuICAgICAgICAgICAgcHJpY2U6IDE0LjQsXG4gICAgICAgICAgICBhbW91bnQ6IDYwMCxcbiAgICAgICAgICAgIHVuaXQ6ICdnJyxcbiAgICAgICAgICAgIHNwcml0ZUtleTogJ2NvZmZlZScsXG4gICAgICAgICAgICB2aXN1YWxTY2FsZTogMS4xNSxcbiAgICAgICAgICAgIHNoZWxmQmFkZ2U6ICdDQUZFIFZBTFVFIScsXG4gICAgICAgICAgICB0cmFwVHlwZTogJ2J1bGtfdHJhcCcsXG4gICAgICAgICAgICBleHBsYW5hdGlvbjogJ0J1bGsgVHJhcCEgJDE0LjQwIFx1MDBGNyA2ID0gJDIuNDAvMTAwZy4nLFxuICAgICAgICAgIH0sXG4gICAgICAgICAge1xuICAgICAgICAgICAgaWQ6ICdmMi1zaHJpbmsnLFxuICAgICAgICAgICAgbGFiZWw6ICdHb2xkIFNlYWwnLFxuICAgICAgICAgICAgcHJpY2U6IDcuNSxcbiAgICAgICAgICAgIGFtb3VudDogMzAwLFxuICAgICAgICAgICAgdW5pdDogJ2cnLFxuICAgICAgICAgICAgc3ByaXRlS2V5OiAnY29mZmVlJyxcbiAgICAgICAgICAgIHZpc3VhbFNjYWxlOiAwLjk4LFxuICAgICAgICAgICAgc2hlbGZCYWRnZTogJ05FVyBQT1VDSCEnLFxuICAgICAgICAgICAgcHJldmlvdXNBbW91bnQ6IDM3NSxcbiAgICAgICAgICAgIHRyYXBUeXBlOiAnc2hyaW5rZmxhdGlvbicsXG4gICAgICAgICAgICBleHBsYW5hdGlvbjogJ1Nocmlua2ZsYXRpb24hIDM3NWcgXHUyMTkyIDMwMGcgKCQyLjUwLzEwMGcpLicsXG4gICAgICAgICAgfSxcbiAgICAgICAgICB7XG4gICAgICAgICAgICBpZDogJ2YyLWJlc3QnLFxuICAgICAgICAgICAgbGFiZWw6ICdSb2FzdGVyIDQ1MGcnLFxuICAgICAgICAgICAgcHJpY2U6IDkuMCxcbiAgICAgICAgICAgIGFtb3VudDogNDUwLFxuICAgICAgICAgICAgdW5pdDogJ2cnLFxuICAgICAgICAgICAgc3ByaXRlS2V5OiAnY29mZmVlJyxcbiAgICAgICAgICAgIHZpc3VhbFNjYWxlOiAxLjAyLFxuICAgICAgICAgICAgdHJhcFR5cGU6ICdub25lJyxcbiAgICAgICAgICAgIGV4cGxhbmF0aW9uOiAnJDkuMDAgXHUwMEY3IDQuNSA9ICQyLjAwIHBlciAxMDBnIFx1MjAxNCBiZXN0IHJvYXN0IHZhbHVlIScsXG4gICAgICAgICAgfSxcbiAgICAgICAgXSxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBtaWRDb3Vwb246IHtcbiAgICAgIGlkOiAndzItbWlkJyxcbiAgICAgIGtpY2tlcjogJ01pZC1DYXJ0IEV4cHJlc3MgQ291cG9uJyxcbiAgICAgIHRpdGxlOiAnTWF4aW1pemUgWW91ciBEaXNjb3VudCEnLFxuICAgICAgdGF4UmF0ZTogMCxcbiAgICAgIGNvdXBvbnM6IFtcbiAgICAgICAge1xuICAgICAgICAgIGlkOiAncGN0LTI1JyxcbiAgICAgICAgICBraW5kOiAncGVyY2VudCcsXG4gICAgICAgICAgdmFsdWU6IDI1LFxuICAgICAgICAgIGxhYmVsOiAnMjUlIE9GRicsXG4gICAgICAgICAgc3VibGFiZWw6ICdQZXJjZW50YWdlIG9mZiBzdWJ0b3RhbCcsXG4gICAgICAgIH0sXG4gICAgICAgIHtcbiAgICAgICAgICBpZDogJ2RvbC0xNTAnLFxuICAgICAgICAgIGtpbmQ6ICdkb2xsYXInLFxuICAgICAgICAgIHZhbHVlOiAxLjUsXG4gICAgICAgICAgbGFiZWw6ICckMS41MCBPRkYnLFxuICAgICAgICAgIHN1YmxhYmVsOiAnSW5zdGFudCBjYXNoIG9mZicsXG4gICAgICAgIH0sXG4gICAgICBdLFxuICAgIH0sXG4gICAgZmluYWxDb3Vwb246IHtcbiAgICAgIGlkOiAndzItZmluYWwnLFxuICAgICAga2lja2VyOiAnRmluYWwgQ2hlY2tvdXQgUmVnaXN0ZXInLFxuICAgICAgdGl0bGU6ICdDaGVja291dCBDb3Vwb24gU3RhY2shJyxcbiAgICAgIHRheFJhdGU6IDAuMDgsXG4gICAgICBjb3Vwb25zOiBbXG4gICAgICAgIHtcbiAgICAgICAgICBpZDogJ3BjdC0yMC1mJyxcbiAgICAgICAgICBraW5kOiAncGVyY2VudCcsXG4gICAgICAgICAgdmFsdWU6IDIwLFxuICAgICAgICAgIGxhYmVsOiAnMjAlIE9GRicsXG4gICAgICAgICAgc3VibGFiZWw6ICdXZWVrZW5kIGJvbnVzICUgb2ZmJyxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIGlkOiAnZG9sLTQnLFxuICAgICAgICAgIGtpbmQ6ICdkb2xsYXInLFxuICAgICAgICAgIHZhbHVlOiA0LjAsXG4gICAgICAgICAgbGFiZWw6ICckNC4wMCBPRkYnLFxuICAgICAgICAgIHN1YmxhYmVsOiAnTG95YWx0eSBjYXNoIHZvdWNoZXInLFxuICAgICAgICB9LFxuICAgICAgXSxcbiAgICB9LFxuICB9LFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIGdldFdlZWtQbGFuKHdlZWtOdW1iZXI6IG51bWJlcik6IFdlZWtQbGFuIHtcbiAgY29uc3QgaWR4ID0gKHdlZWtOdW1iZXIgLSAxKSAlIFdFRUtfUExBTlMubGVuZ3RoO1xuICBjb25zdCBiYXNlID0gV0VFS19QTEFOU1tpZHhdO1xuICByZXR1cm4ge1xuICAgIC4uLmJhc2UsXG4gICAgd2Vla051bWJlcixcbiAgfTtcbn1cbiIsICJpbXBvcnQge1xuICBBaXNsZVJvdW5kLFxuICBBdWRpdFJlY29yZCxcbiAgQ291cG9uQ2hhbGxlbmdlLFxuICBDb3Vwb25EZWYsXG4gIEdhbWVTdGF0ZVNuYXBzaG90LFxuICBQcm9kdWN0T3B0aW9uLFxuICBTYXZlRGF0YSxcbn0gZnJvbSAnLi4vdHlwZXMnO1xuaW1wb3J0IHtcbiAgZm9ybWF0TW9uZXksXG4gIGZvcm1hdFVuaXRQcmljZSxcbiAgZ2V0QmVzdE9wdGlvbixcbiAgZ2V0VW5pdFByaWNlUGVyMTAwLFxufSBmcm9tICcuLi9kYXRhL2Fpc2xlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgSHVkQ2FsbGJhY2tzIHtcbiAgb25TdGFydEF1ZGl0OiAoKSA9PiB2b2lkO1xuICBvblNjYW5PcHRpb246IChvcHRpb25JZDogc3RyaW5nKSA9PiB2b2lkO1xuICBvblBpY2tPcHRpb246IChvcHRpb25JZDogc3RyaW5nKSA9PiB2b2lkO1xuICBvblRvZ2dsZUhpbnQ6ICgpID0+IHZvaWQ7XG4gIG9uVG9nZ2xlTXV0ZTogKCkgPT4gdm9pZDtcbiAgb25BcHBseUNvdXBvbjogKGNvdXBvbklkOiBzdHJpbmcpID0+IHZvaWQ7XG4gIG9uQ291cG9uQ29udGludWU6ICgpID0+IHZvaWQ7XG4gIG9uTmV4dFdlZWs6ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBIdWRDb250cm9sbGVyIHtcbiAgcHJpdmF0ZSB0b3BIdWQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZEFpc2xlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBodWRCdWRnZXRWYWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZEJ1ZGdldEJhcjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkVGltZXI6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZFJhdGluZzogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuSGludDogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuTXV0ZTogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBoaW50U3RyaXA6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGZlZWRiYWNrVG9hc3Q6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHNoZWxmRG9jazogSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSB0aXRsZU1vZGFsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB0aXRsZUhpZ2hzY29yZTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuU3RhcnQ6IEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgY291cG9uTW9kYWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGNvdXBvbktpY2tlcjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY291cG9uVGl0bGU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGNvdXBvblN1YjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY291cG9uR3JpZDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY291cG9uUmVjZWlwdDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY291cG9uUmVzdWx0OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5Db3Vwb25Db250aW51ZTogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBzdW1tYXJ5TW9kYWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHN1bW1hcnlLaWNrZXI6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHN1bW1hcnlIZWFkbGluZTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3VtbWFyeUdyYWRlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdGF0U2F2ZWQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHN0YXRUcmFwczogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3RhdFNjb3JlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdW1tYXJ5TG9nOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5OZXh0V2VlazogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSB0b2FzdFRpbWVyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBjYWxsYmFja3M6IEh1ZENhbGxiYWNrcztcblxuICBjb25zdHJ1Y3RvcihjYWxsYmFja3M6IEh1ZENhbGxiYWNrcykge1xuICAgIHRoaXMuY2FsbGJhY2tzID0gY2FsbGJhY2tzO1xuXG4gICAgdGhpcy50b3BIdWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndG9wLWh1ZCcpITtcbiAgICB0aGlzLmh1ZEFpc2xlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1haXNsZScpITtcbiAgICB0aGlzLmh1ZEJ1ZGdldFZhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtYnVkZ2V0LXZhbCcpITtcbiAgICB0aGlzLmh1ZEJ1ZGdldEJhciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtYnVkZ2V0LWJhcicpITtcbiAgICB0aGlzLmh1ZFRpbWVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC10aW1lcicpITtcbiAgICB0aGlzLmh1ZFJhdGluZyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtcmF0aW5nJykhO1xuICAgIHRoaXMuYnRuSGludCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taGludCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuYnRuTXV0ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gICAgdGhpcy5oaW50U3RyaXAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaGludC1zdHJpcCcpITtcbiAgICB0aGlzLmZlZWRiYWNrVG9hc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmVlZGJhY2stdG9hc3QnKSE7XG4gICAgdGhpcy5zaGVsZkRvY2sgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2hlbGYtZG9jaycpITtcblxuICAgIHRoaXMudGl0bGVNb2RhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1tb2RhbCcpITtcbiAgICB0aGlzLnRpdGxlSGlnaHNjb3JlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLWhpZ2hzY29yZScpITtcbiAgICB0aGlzLmJ0blN0YXJ0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gICAgdGhpcy5jb3Vwb25Nb2RhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb3Vwb24tbW9kYWwnKSE7XG4gICAgdGhpcy5jb3Vwb25LaWNrZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY291cG9uLWtpY2tlcicpITtcbiAgICB0aGlzLmNvdXBvblRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvdXBvbi10aXRsZScpITtcbiAgICB0aGlzLmNvdXBvblN1YiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb3Vwb24tc3ViJykhO1xuICAgIHRoaXMuY291cG9uR3JpZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb3Vwb24tZ3JpZCcpITtcbiAgICB0aGlzLmNvdXBvblJlY2VpcHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY291cG9uLXJlY2VpcHQnKSE7XG4gICAgdGhpcy5jb3Vwb25SZXN1bHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY291cG9uLXJlc3VsdCcpITtcbiAgICB0aGlzLmJ0bkNvdXBvbkNvbnRpbnVlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1jb3Vwb24tY29udGludWUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcblxuICAgIHRoaXMuc3VtbWFyeU1vZGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktbW9kYWwnKSE7XG4gICAgdGhpcy5zdW1tYXJ5S2lja2VyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnkta2lja2VyJykhO1xuICAgIHRoaXMuc3VtbWFyeUhlYWRsaW5lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktaGVhZGxpbmUnKSE7XG4gICAgdGhpcy5zdW1tYXJ5R3JhZGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtbWFyeS1ncmFkZScpITtcbiAgICB0aGlzLnN0YXRTYXZlZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdGF0LXNhdmVkJykhO1xuICAgIHRoaXMuc3RhdFRyYXBzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0YXQtdHJhcHMnKSE7XG4gICAgdGhpcy5zdGF0U2NvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RhdC1zY29yZScpITtcbiAgICB0aGlzLnN1bW1hcnlMb2cgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtbWFyeS1sb2cnKSE7XG4gICAgdGhpcy5idG5OZXh0V2VlayA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbmV4dC13ZWVrJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgICB0aGlzLmJ0blN0YXJ0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5jYWxsYmFja3Mub25TdGFydEF1ZGl0KCkpO1xuICAgIHRoaXMuYnRuSGludC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2FsbGJhY2tzLm9uVG9nZ2xlSGludCgpKTtcbiAgICB0aGlzLmJ0bk11dGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmNhbGxiYWNrcy5vblRvZ2dsZU11dGUoKSk7XG4gICAgdGhpcy5idG5Db3Vwb25Db250aW51ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2FsbGJhY2tzLm9uQ291cG9uQ29udGludWUoKSk7XG4gICAgdGhpcy5idG5OZXh0V2Vlay5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2FsbGJhY2tzLm9uTmV4dFdlZWsoKSk7XG4gIH1cblxuICBwdWJsaWMgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdNVVRFRCcgOiAnU0ZYIE9OJztcbiAgfVxuXG4gIHB1YmxpYyBzaG93VGl0bGUoc2F2ZTogU2F2ZURhdGEpOiB2b2lkIHtcbiAgICB0aGlzLnRvcEh1ZC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLnNoZWxmRG9jay5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmhpbnRTdHJpcC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmZlZWRiYWNrVG9hc3QuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5jb3Vwb25Nb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLnN1bW1hcnlNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLnRpdGxlTW9kYWwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG5cbiAgICBpZiAoc2F2ZS5oaWdoU2NvcmUgPiAwKSB7XG4gICAgICB0aGlzLnRpdGxlSGlnaHNjb3JlLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgdGhpcy50aXRsZUhpZ2hzY29yZS5pbm5lckhUTUwgPSBgPHNwYW4+QmVzdCBBdWRpdDogPHN0cm9uZyBjbGFzcz1cIm1vbm9cIj4ke3NhdmUuaGlnaFNjb3JlfTwvc3Ryb25nPjwvc3Bhbj4gXHUwMEI3IDxzcGFuPkdyYWRlIDxzdHJvbmc+JHtzYXZlLmJlc3RHcmFkZSA/PyAnQSd9PC9zdHJvbmc+PC9zcGFuPiBcdTAwQjcgPHNwYW4+V2Vla3M6IDxzdHJvbmc+JHtzYXZlLndlZWtzQ29tcGxldGVkfTwvc3Ryb25nPjwvc3Bhbj5gO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnRpdGxlSGlnaHNjb3JlLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzaG93UGxheWluZygpOiB2b2lkIHtcbiAgICB0aGlzLnRpdGxlTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5jb3Vwb25Nb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLnN1bW1hcnlNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLnRvcEh1ZC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLnNoZWxmRG9jay5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGVIdWQoc3RhdGU6IEdhbWVTdGF0ZVNuYXBzaG90LCBhaXNsZU5hbWU6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuaHVkQWlzbGUudGV4dENvbnRlbnQgPSBgQUlTTEUgJHtzdGF0ZS5haXNsZUluZGV4ICsgMX0vJHtzdGF0ZS50b3RhbEFpc2xlc30gXHUwMEI3ICR7YWlzbGVOYW1lLnRvVXBwZXJDYXNlKCl9YDtcblxuICAgIGNvbnN0IHBjdCA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEwMCwgKHN0YXRlLmJ1ZGdldCAvIHN0YXRlLmJ1ZGdldFN0YXJ0KSAqIDEwMCkpO1xuICAgIHRoaXMuaHVkQnVkZ2V0VmFsLnRleHRDb250ZW50ID0gZm9ybWF0TW9uZXkoTWF0aC5tYXgoMCwgc3RhdGUuYnVkZ2V0KSk7XG4gICAgdGhpcy5odWRCdWRnZXRWYWwuY2xhc3NMaXN0LnRvZ2dsZSgnbG93JywgcGN0IDwgMjUpO1xuXG4gICAgdGhpcy5odWRCdWRnZXRCYXIuc3R5bGUud2lkdGggPSBgJHtwY3R9JWA7XG4gICAgdGhpcy5odWRCdWRnZXRCYXIuY2xhc3NMaXN0LnJlbW92ZSgnd2FybicsICdkYW5nZXInKTtcbiAgICBpZiAocGN0IDwgMjUpIHRoaXMuaHVkQnVkZ2V0QmFyLmNsYXNzTGlzdC5hZGQoJ2RhbmdlcicpO1xuICAgIGVsc2UgaWYgKHBjdCA8IDUwKSB0aGlzLmh1ZEJ1ZGdldEJhci5jbGFzc0xpc3QuYWRkKCd3YXJuJyk7XG5cbiAgICBjb25zdCBzZWNzID0gTWF0aC5tYXgoMCwgTWF0aC5jZWlsKHN0YXRlLnRpbWVMZWZ0KSk7XG4gICAgY29uc3QgbWlucyA9IE1hdGguZmxvb3Ioc2VjcyAvIDYwKTtcbiAgICBjb25zdCByZW0gPSBzZWNzICUgNjA7XG4gICAgdGhpcy5odWRUaW1lci50ZXh0Q29udGVudCA9IGAke1N0cmluZyhtaW5zKS5wYWRTdGFydCgyLCAnMCcpfToke1N0cmluZyhyZW0pLnBhZFN0YXJ0KDIsICcwJyl9YDtcbiAgICB0aGlzLmh1ZFRpbWVyLmNsYXNzTGlzdC50b2dnbGUoJ3VyZ2VudCcsIHNlY3MgPD0gMjApO1xuXG4gICAgdGhpcy5odWRSYXRpbmcudGV4dENvbnRlbnQgPSBzdGF0ZS5ncmFkZTtcbiAgICB0aGlzLmh1ZFJhdGluZy5jbGFzc05hbWUgPSBgcmF0aW5nLWJhZGdlIGdyYWRlLSR7c3RhdGUuZ3JhZGV9YDtcbiAgfVxuXG4gIHB1YmxpYyBzZXRIaW50KHZpc2libGU6IGJvb2xlYW4sIGFpc2xlOiBBaXNsZVJvdW5kIHwgbnVsbCwgc2Nhbm5lZE9wdDogUHJvZHVjdE9wdGlvbiB8IG51bGwpOiB2b2lkIHtcbiAgICB0aGlzLmJ0bkhpbnQuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgdmlzaWJsZSk7XG4gICAgaWYgKCF2aXNpYmxlIHx8ICFhaXNsZSkge1xuICAgICAgdGhpcy5oaW50U3RyaXAuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuaGludFN0cmlwLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIGNvbnN0IHVuaXQgPSBhaXNsZS51bml0O1xuICAgIGlmIChzY2FubmVkT3B0KSB7XG4gICAgICBjb25zdCB1bml0c09mMTAwID0gc2Nhbm5lZE9wdC5hbW91bnQgLyAxMDA7XG4gICAgICBjb25zdCB1Q29zdCA9IGdldFVuaXRQcmljZVBlcjEwMChzY2FubmVkT3B0KTtcbiAgICAgIHRoaXMuaGludFN0cmlwLmlubmVySFRNTCA9IGA8c3Ryb25nPk1hdGggVGlwOjwvc3Ryb25nPiAke3NjYW5uZWRPcHQubGFiZWx9OiA8c3BhbiBjbGFzcz1cIm1vbm9cIj4ke2Zvcm1hdE1vbmV5KHNjYW5uZWRPcHQucHJpY2UpfSBcdTAwRjcgJHt1bml0c09mMTAwfSA9ICQke3VDb3N0LnRvRml4ZWQoMil9LzEwMCR7dW5pdH08L3NwYW4+LiBMb3dlciBjb3N0IHBlciAxMDAke3VuaXR9IHdpbnMhYDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5oaW50U3RyaXAuaW5uZXJIVE1MID0gYDxzdHJvbmc+TWF0aCBUaXA6PC9zdHJvbmc+IERpdmlkZSBwcmljZSBieSAod2VpZ2h0IFx1MDBGNyAxMDApIHRvIGZpbmQgY29zdCBwZXIgMTAwJHt1bml0fSBcdTIwMTQgb3IgdGFwIDxzdHJvbmc+U0NBTjwvc3Ryb25nPiB0byB3ZWlnaCBwYWNrcyBvbiB0aGUgZnVsY3J1bSFgO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzaG93VG9hc3QobWVzc2FnZTogc3RyaW5nLCBraW5kOiAnZ29vZCcgfCAnYmFkJyB8ICdpbmZvJywgZHVyYXRpb25NcyA9IDIzMDApOiB2b2lkIHtcbiAgICBpZiAodGhpcy50b2FzdFRpbWVyICE9PSBudWxsKSB7XG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMudG9hc3RUaW1lcik7XG4gICAgfVxuICAgIHRoaXMuZmVlZGJhY2tUb2FzdC50ZXh0Q29udGVudCA9IG1lc3NhZ2U7XG4gICAgdGhpcy5mZWVkYmFja1RvYXN0LmNsYXNzTmFtZSA9IGtpbmQgPT09ICdpbmZvJyA/ICcnIDoga2luZDtcbiAgICB0aGlzLmZlZWRiYWNrVG9hc3QuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy50b2FzdFRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdGhpcy5mZWVkYmFja1RvYXN0LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgdGhpcy50b2FzdFRpbWVyID0gbnVsbDtcbiAgICB9LCBkdXJhdGlvbk1zKTtcbiAgfVxuXG4gIHB1YmxpYyByZW5kZXJTaGVsZihcbiAgICBhaXNsZTogQWlzbGVSb3VuZCxcbiAgICBzY2FubmVkSWRzOiBTZXQ8c3RyaW5nPixcbiAgICBsb2NrZWQ6IGJvb2xlYW5cbiAgKTogdm9pZCB7XG4gICAgdGhpcy5zaGVsZkRvY2suaW5uZXJIVE1MID0gJyc7XG4gICAgY29uc3QgYmVzdCA9IGdldEJlc3RPcHRpb24oYWlzbGUub3B0aW9ucyk7XG4gICAgY29uc3QgbWF4VW5pdCA9IE1hdGgubWF4KC4uLmFpc2xlLm9wdGlvbnMubWFwKGdldFVuaXRQcmljZVBlcjEwMCksIDAuMDEpO1xuICAgIGNvbnN0IG1pblVuaXQgPSBNYXRoLm1pbiguLi5haXNsZS5vcHRpb25zLm1hcChnZXRVbml0UHJpY2VQZXIxMDApKTtcblxuICAgIGFpc2xlLm9wdGlvbnMuZm9yRWFjaCgob3B0LCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IGlzU2Nhbm5lZCA9IHNjYW5uZWRJZHMuaGFzKG9wdC5pZCk7XG4gICAgICBjb25zdCB1UHJpY2UgPSBnZXRVbml0UHJpY2VQZXIxMDAob3B0KTtcbiAgICAgIGNvbnN0IGJhclBjdCA9IE1hdGgucm91bmQoKHVQcmljZSAvIG1heFVuaXQpICogMTAwKTtcblxuICAgICAgbGV0IGNhcmRDbGFzcyA9ICdwcm9kdWN0LWNhcmQnO1xuICAgICAgaWYgKGlzU2Nhbm5lZCkge1xuICAgICAgICBjYXJkQ2xhc3MgKz0gJyBzY2FubmVkJztcbiAgICAgICAgaWYgKHNjYW5uZWRJZHMuc2l6ZSA+PSAyKSB7XG4gICAgICAgICAgaWYgKG9wdC5pZCA9PT0gYmVzdC5pZCkgY2FyZENsYXNzICs9ICcgYmVzdC1zY2FubmVkJztcbiAgICAgICAgICBlbHNlIGlmIChvcHQudHJhcFR5cGUgPT09ICdzaHJpbmtmbGF0aW9uJyB8fCBvcHQudHJhcFR5cGUgPT09ICdidWxrX3RyYXAnKSB7XG4gICAgICAgICAgICBjYXJkQ2xhc3MgKz0gJyB0cmFwLXNjYW5uZWQnO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICBjb25zdCBjYXJkID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBjYXJkLmNsYXNzTmFtZSA9IGNhcmRDbGFzcztcbiAgICAgIGNhcmQuZGF0YXNldC5vcHRpb25JZCA9IG9wdC5pZDtcblxuICAgICAgLy8gQmFkZ2UgSFRNTDogcmV2ZWFsIHNocmlua2ZsYXRpb24gZHJvcCB3aGVuIHNjYW5uZWQhXG4gICAgICBsZXQgYmFkZ2VIdG1sID0gJyc7XG4gICAgICBpZiAoaXNTY2FubmVkICYmIG9wdC5wcmV2aW91c0Ftb3VudCkge1xuICAgICAgICBiYWRnZUh0bWwgPSBgPHNwYW4gY2xhc3M9XCJwcm9tby10YWcgc2hyaW5rLXJldmVhbGVkXCI+U0hSVU5LOiAke29wdC5wcmV2aW91c0Ftb3VudH0ke29wdC51bml0fSBcdTIxOTIgJHtvcHQuYW1vdW50fSR7b3B0LnVuaXR9PC9zcGFuPmA7XG4gICAgICB9IGVsc2UgaWYgKG9wdC5zaGVsZkJhZGdlKSB7XG4gICAgICAgIGJhZGdlSHRtbCA9IGA8c3BhbiBjbGFzcz1cInByb21vLXRhZ1wiPiR7b3B0LnNoZWxmQmFkZ2V9PC9zcGFuPmA7XG4gICAgICB9XG5cbiAgICAgIC8vIFVuaXQgYmFyIGZpbGwgY2xhc3NcbiAgICAgIGxldCBmaWxsQ2xhc3MgPSAndW5pdC1iYXItZmlsbCc7XG4gICAgICBpZiAoaXNTY2FubmVkKSB7XG4gICAgICAgIGlmIChNYXRoLmFicyh1UHJpY2UgLSBtaW5Vbml0KSA8IDAuMDAxKSBmaWxsQ2xhc3MgKz0gJyBiZXN0JztcbiAgICAgICAgZWxzZSBpZiAodVByaWNlID49IG1heFVuaXQgLSAwLjAwMSkgZmlsbENsYXNzICs9ICcgd29yc3QnO1xuICAgICAgICBlbHNlIGZpbGxDbGFzcyArPSAnIG1pZCc7XG4gICAgICB9XG5cbiAgICAgIGNhcmQuaW5uZXJIVE1MID0gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwiY2FyZC10b3BcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiY2FyZC10aHVtYi13cmFwXCI+XG4gICAgICAgICAgICA8aW1nIHNyYz1cImFzc2V0cy9zcHJpdGVzLyR7b3B0LnNwcml0ZUtleX0ucG5nXCIgYWx0PVwiJHtvcHQubGFiZWx9XCIgc3R5bGU9XCJ0cmFuc2Zvcm06IHNjYWxlKCR7MC44NiArIChvcHQudmlzdWFsU2NhbGUgLSAwLjkpICogMC42NX0pOyB0cmFuc2Zvcm0tb3JpZ2luOiBib3R0b20gY2VudGVyO1wiIC8+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImNhcmQtbWV0YVwiPlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImNhcmQtYmFkZ2Utcm93XCI+JHtiYWRnZUh0bWx9PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiY2FyZC1uYW1lXCI+JHtpZHggKyAxfS4gJHtvcHQubGFiZWx9PC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwicHJpY2Utd2VpZ2h0LXJvd1wiPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiY2FyZC1wcmljZVwiPiR7Zm9ybWF0TW9uZXkob3B0LnByaWNlKX08L3NwYW4+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJjYXJkLXdlaWdodFwiPiR7b3B0LmFtb3VudH0ke29wdC51bml0fTwvc3Bhbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJ1bml0LWJhci1ib3hcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwidW5pdC1iYXItbGFiZWxcIj5cbiAgICAgICAgICAgIDxzcGFuPlVuaXQgQ29zdDwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidW5pdC12YWxcIj4ke2lzU2Nhbm5lZCA/IGZvcm1hdFVuaXRQcmljZShvcHQpIDogJ1RhcCBTY2FuJ308L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cInVuaXQtYmFyLXRyYWNrXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiJHtmaWxsQ2xhc3N9XCIgc3R5bGU9XCJ3aWR0aDogJHtpc1NjYW5uZWQgPyBiYXJQY3QgOiAwfSVcIj48L2Rpdj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJjYXJkLWFjdGlvbnNcIj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuLXNjYW5cIiB0eXBlPVwiYnV0dG9uXCIgJHtsb2NrZWQgPyAnZGlzYWJsZWQnIDogJyd9PiR7aXNTY2FubmVkID8gJ1dFSUdIJyA6ICdTQ0FOJ308L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuLXBpY2tcIiB0eXBlPVwiYnV0dG9uXCIgJHtsb2NrZWQgPyAnZGlzYWJsZWQnIDogJyd9PlBJQ0s8L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICBgO1xuXG4gICAgICBjb25zdCBidG5TY2FuID0gY2FyZC5xdWVyeVNlbGVjdG9yKCcuYnRuLXNjYW4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICAgIGNvbnN0IGJ0blBpY2sgPSBjYXJkLnF1ZXJ5U2VsZWN0b3IoJy5idG4tcGljaycpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gICAgICBidG5TY2FuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHtcbiAgICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgICAgdGhpcy5jYWxsYmFja3Mub25TY2FuT3B0aW9uKG9wdC5pZCk7XG4gICAgICB9KTtcbiAgICAgIGJ0blBpY2suYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgICB0aGlzLmNhbGxiYWNrcy5vblBpY2tPcHRpb24ob3B0LmlkKTtcbiAgICAgIH0pO1xuICAgICAgY2FyZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgaWYgKCFsb2NrZWQpIHRoaXMuY2FsbGJhY2tzLm9uU2Nhbk9wdGlvbihvcHQuaWQpO1xuICAgICAgfSk7XG5cbiAgICAgIHRoaXMuc2hlbGZEb2NrLmFwcGVuZENoaWxkKGNhcmQpO1xuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHNob3dDb3Vwb25DaGFsbGVuZ2UoXG4gICAgY2hhbGxlbmdlOiBDb3Vwb25DaGFsbGVuZ2UsXG4gICAgc3VidG90YWw6IG51bWJlcixcbiAgICBhcHBsaWVkT3JkZXI6IENvdXBvbkRlZltdLFxuICAgIHJlc3VsdEluZm86IHtcbiAgICAgIGRvbmU6IGJvb2xlYW47XG4gICAgICBvcHRpbWFsOiBib29sZWFuO1xuICAgICAgZmluYWxUb3RhbDogbnVtYmVyO1xuICAgICAgc2F2ZWRBbW91bnQ6IG51bWJlcjtcbiAgICAgIG1pc3NlZFNhdmluZ3M6IG51bWJlcjtcbiAgICAgIHRheEFtb3VudDogbnVtYmVyO1xuICAgIH1cbiAgKTogdm9pZCB7XG4gICAgdGhpcy5jb3Vwb25Nb2RhbC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLmNvdXBvbktpY2tlci50ZXh0Q29udGVudCA9IGNoYWxsZW5nZS5raWNrZXI7XG4gICAgdGhpcy5jb3Vwb25UaXRsZS50ZXh0Q29udGVudCA9IGNoYWxsZW5nZS50aXRsZTtcbiAgICB0aGlzLmNvdXBvblN1Yi50ZXh0Q29udGVudCA9XG4gICAgICBhcHBsaWVkT3JkZXIubGVuZ3RoID09PSAwXG4gICAgICAgID8gJ0Nob29zZSB3aGljaCBjb3Vwb24gdG8gc2NhbiBGSVJTVCB0byBtYXhpbWl6ZSB5b3VyIHNhdmluZ3MhJ1xuICAgICAgICA6IGFwcGxpZWRPcmRlci5sZW5ndGggPT09IDFcbiAgICAgICAgICA/ICdOb3cgdGFwIHlvdXIgMm5kIGNvdXBvbiB0byBmaW5pc2ggc3RhY2tpbmchJ1xuICAgICAgICAgIDogJ1JlY2VpcHQgY2FsY3VsYXRlZCEnO1xuXG4gICAgLy8gUmVuZGVyIDIgY291cG9uIGJ1dHRvbnNcbiAgICB0aGlzLmNvdXBvbkdyaWQuaW5uZXJIVE1MID0gJyc7XG4gICAgY2hhbGxlbmdlLmNvdXBvbnMuZm9yRWFjaCgoYykgPT4ge1xuICAgICAgY29uc3QgdXNlZElkeCA9IGFwcGxpZWRPcmRlci5maW5kSW5kZXgoKGEpID0+IGEuaWQgPT09IGMuaWQpO1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG4udHlwZSA9ICdidXR0b24nO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9IGBjb3Vwb24tdGlja2V0JHt1c2VkSWR4ID49IDAgPyAnIHVzZWQnIDogJyd9YDtcbiAgICAgIGJ0bi5kaXNhYmxlZCA9IHVzZWRJZHggPj0gMDtcbiAgICAgIGJ0bi5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJjb3Vwb24tYmlnXCI+JHtjLmxhYmVsfTwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiY291cG9uLWRlc2NcIj4ke3VzZWRJZHggPj0gMCA/IGBBcHBsaWVkICMke3VzZWRJZHggKyAxfWAgOiBjLnN1YmxhYmVsfTwvZGl2PlxuICAgICAgYDtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2FsbGJhY2tzLm9uQXBwbHlDb3Vwb24oYy5pZCkpO1xuICAgICAgdGhpcy5jb3Vwb25HcmlkLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgfSk7XG5cbiAgICAvLyBMaXZlIHJlY2VpcHQgYnJlYWtkb3duXG4gICAgbGV0IHJ1bm5pbmcgPSBzdWJ0b3RhbDtcbiAgICBjb25zdCBsaW5lczogc3RyaW5nW10gPSBbXG4gICAgICBgPGRpdiBjbGFzcz1cInJlY2VpcHQtbGluZVwiPjxzcGFuPkJhc2tldCBTdWJ0b3RhbDwvc3Bhbj48c3Bhbj4ke2Zvcm1hdE1vbmV5KHN1YnRvdGFsKX08L3NwYW4+PC9kaXY+YCxcbiAgICBdO1xuXG4gICAgYXBwbGllZE9yZGVyLmZvckVhY2goKGMsIGkpID0+IHtcbiAgICAgIGxldCBkaXNjID0gMDtcbiAgICAgIGlmIChjLmtpbmQgPT09ICdwZXJjZW50Jykge1xuICAgICAgICBkaXNjID0gcnVubmluZyAqIChjLnZhbHVlIC8gMTAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGRpc2MgPSBNYXRoLm1pbihydW5uaW5nLCBjLnZhbHVlKTtcbiAgICAgIH1cbiAgICAgIHJ1bm5pbmcgPSBNYXRoLm1heCgwLCBydW5uaW5nIC0gZGlzYyk7XG4gICAgICBsaW5lcy5wdXNoKFxuICAgICAgICBgPGRpdiBjbGFzcz1cInJlY2VpcHQtbGluZSBkaXNjb3VudFwiPjxzcGFuPiMke2kgKyAxfSAke2MubGFiZWx9PC9zcGFuPjxzcGFuPi0ke2Zvcm1hdE1vbmV5KGRpc2MpfTwvc3Bhbj48L2Rpdj5gXG4gICAgICApO1xuICAgIH0pO1xuXG4gICAgaWYgKGNoYWxsZW5nZS50YXhSYXRlID4gMCAmJiBhcHBsaWVkT3JkZXIubGVuZ3RoID09PSAyKSB7XG4gICAgICBsaW5lcy5wdXNoKFxuICAgICAgICBgPGRpdiBjbGFzcz1cInJlY2VpcHQtbGluZVwiPjxzcGFuPlNhbGVzIFRheCAoJHtNYXRoLnJvdW5kKGNoYWxsZW5nZS50YXhSYXRlICogMTAwKX0lKTwvc3Bhbj48c3Bhbj4rJHtmb3JtYXRNb25leShyZXN1bHRJbmZvLnRheEFtb3VudCl9PC9zcGFuPjwvZGl2PmBcbiAgICAgICk7XG4gICAgfVxuXG4gICAgY29uc3QgZGlzcGxheVRvdGFsID0gYXBwbGllZE9yZGVyLmxlbmd0aCA9PT0gMiA/IHJlc3VsdEluZm8uZmluYWxUb3RhbCA6IHJ1bm5pbmc7XG4gICAgbGluZXMucHVzaChcbiAgICAgIGA8ZGl2IGNsYXNzPVwicmVjZWlwdC1saW5lIHRvdGFsXCI+PHNwYW4+JHthcHBsaWVkT3JkZXIubGVuZ3RoID09PSAyID8gJ0ZJTkFMIFRPVEFMJyA6ICdDVVJSRU5UIFRPVEFMJ308L3NwYW4+PHNwYW4+JHtmb3JtYXRNb25leShkaXNwbGF5VG90YWwpfTwvc3Bhbj48L2Rpdj5gXG4gICAgKTtcbiAgICB0aGlzLmNvdXBvblJlY2VpcHQuaW5uZXJIVE1MID0gbGluZXMuam9pbignJyk7XG5cbiAgICBpZiAocmVzdWx0SW5mby5kb25lKSB7XG4gICAgICB0aGlzLmNvdXBvblJlc3VsdC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nLCAnZ29vZCcsICdzdWJvcHRpbWFsJyk7XG4gICAgICBpZiAocmVzdWx0SW5mby5vcHRpbWFsKSB7XG4gICAgICAgIHRoaXMuY291cG9uUmVzdWx0LmNsYXNzTGlzdC5hZGQoJ2dvb2QnKTtcbiAgICAgICAgdGhpcy5jb3Vwb25SZXN1bHQudGV4dENvbnRlbnQgPSBgU01BUlQgU1RBQ0shIEFwcGx5aW5nICUgT0ZGIGJlZm9yZSAkIE9GRiBzYXZlZCB5b3UgJHtmb3JtYXRNb25leShyZXN1bHRJbmZvLnNhdmVkQW1vdW50KX0gKCsyNTAgYm9udXMgcHRzKSFgO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5jb3Vwb25SZXN1bHQuY2xhc3NMaXN0LmFkZCgnc3Vib3B0aW1hbCcpO1xuICAgICAgICB0aGlzLmNvdXBvblJlc3VsdC50ZXh0Q29udGVudCA9IGBTVUJPUFRJTUFMIE9SREVSISBBcHBseWluZyAlIE9GRiBmaXJzdCB3b3VsZCBoYXZlIHNhdmVkICR7Zm9ybWF0TW9uZXkocmVzdWx0SW5mby5taXNzZWRTYXZpbmdzKX0gbW9yZSFgO1xuICAgICAgfVxuICAgICAgdGhpcy5idG5Db3Vwb25Db250aW51ZS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5jb3Vwb25SZXN1bHQuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLmJ0bkNvdXBvbkNvbnRpbnVlLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzaG93U3VtbWFyeShcbiAgICBzdGF0ZTogR2FtZVN0YXRlU25hcHNob3QsXG4gICAgcmVjb3JkczogQXVkaXRSZWNvcmRbXSxcbiAgICByZWFzb246ICdjb21wbGV0ZWQnIHwgJ3RpbWVvdXQnIHwgJ292ZXJidWRnZXQnXG4gICk6IHZvaWQge1xuICAgIHRoaXMuY291cG9uTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5zaGVsZkRvY2suY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5oaW50U3RyaXAuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5zdW1tYXJ5TW9kYWwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG5cbiAgICB0aGlzLnN1bW1hcnlLaWNrZXIudGV4dENvbnRlbnQgPSBgV0VFSyAke3N0YXRlLndlZWt9IEFVRElUIFJFQ0VJUFRgO1xuICAgIGlmIChyZWFzb24gPT09ICd0aW1lb3V0Jykge1xuICAgICAgdGhpcy5zdW1tYXJ5SGVhZGxpbmUudGV4dENvbnRlbnQgPSAnQ2hlY2tvdXQgQ2xvc2VkISc7XG4gICAgfSBlbHNlIGlmIChyZWFzb24gPT09ICdvdmVyYnVkZ2V0Jykge1xuICAgICAgdGhpcy5zdW1tYXJ5SGVhZGxpbmUudGV4dENvbnRlbnQgPSAnQnVkZ2V0IEJsb3duISc7XG4gICAgfSBlbHNlIGlmIChzdGF0ZS5ncmFkZSA9PT0gJ1MnKSB7XG4gICAgICB0aGlzLnN1bW1hcnlIZWFkbGluZS50ZXh0Q29udGVudCA9ICdNYXN0ZXIgQXVkaXRvciEnO1xuICAgIH0gZWxzZSBpZiAoc3RhdGUuZ3JhZGUgPT09ICdBJykge1xuICAgICAgdGhpcy5zdW1tYXJ5SGVhZGxpbmUudGV4dENvbnRlbnQgPSAnU2F2dnkgU2hvcHBlciEnO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnN1bW1hcnlIZWFkbGluZS50ZXh0Q29udGVudCA9ICdBdWRpdCBDb21wbGV0ZSEnO1xuICAgIH1cblxuICAgIHRoaXMuc3VtbWFyeUdyYWRlLnRleHRDb250ZW50ID0gc3RhdGUuZ3JhZGU7XG4gICAgdGhpcy5zdW1tYXJ5R3JhZGUuY2xhc3NOYW1lID0gYHN1bW1hcnktZ3JhZGUtYmlnIGdyYWRlLSR7c3RhdGUuZ3JhZGV9YDtcblxuICAgIHRoaXMuc3RhdFNhdmVkLnRleHRDb250ZW50ID0gZm9ybWF0TW9uZXkoTWF0aC5tYXgoMCwgc3RhdGUuYnVkZ2V0KSk7XG4gICAgdGhpcy5zdGF0VHJhcHMudGV4dENvbnRlbnQgPSBgJHtzdGF0ZS50cmFwc0F2b2lkZWR9LyR7c3RhdGUudG90YWxBaXNsZXN9YDtcbiAgICB0aGlzLnN0YXRTY29yZS50ZXh0Q29udGVudCA9IFN0cmluZyhzdGF0ZS5zY29yZSk7XG5cbiAgICB0aGlzLnN1bW1hcnlMb2cuaW5uZXJIVE1MID0gcmVjb3Jkc1xuICAgICAgLm1hcChcbiAgICAgICAgKHIpID0+IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJhdWRpdC1sb2ctcm93XCI+XG4gICAgICAgIDxzcGFuPjxzdHJvbmc+JHtyLmFpc2xlTmFtZX06PC9zdHJvbmc+ICR7ci5waWNrZWRMYWJlbH0gKCR7Zm9ybWF0TW9uZXkoci5waWNrZWRQcmljZSl9KTwvc3Bhbj5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCIke3Iud2FzQmVzdCA/ICdsb2ctb2snIDogJ2xvZy10cmFwJ31cIj5cbiAgICAgICAgICAke3Iud2FzQmVzdCA/IGBcdTI3MTMgJCR7ci5waWNrZWRVbml0Q29zdC50b0ZpeGVkKDIpfS8xMDAke3IudW5pdH1gIDogYFx1MjcxNyBUcmFwICgtJCR7ci5wZW5hbHR5LnRvRml4ZWQoMil9KWB9XG4gICAgICAgIDwvc3Bhbj5cbiAgICAgIDwvZGl2PmBcbiAgICAgIClcbiAgICAgIC5qb2luKCcnKTtcblxuICAgIHRoaXMuYnRuTmV4dFdlZWsudGV4dENvbnRlbnQgPSByZWFzb24gPT09ICdjb21wbGV0ZWQnID8gYFNUQVJUIFdFRUsgJHtzdGF0ZS53ZWVrICsgMX1gIDogJ1RSWSBBR0FJTic7XG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmV4cG9ydCB0eXBlIFNmeEtleSA9XG4gIHwgJ3NjYW5uZXJfYmVlcCdcbiAgfCAnc2NhbGVfdGlwJ1xuICB8ICdjaGFfY2hpbmcnXG4gIHwgJ3RyYXBfYnV6emVyJ1xuICB8ICdjb3Vwb25fc25pcCdcbiAgfCAndWlfY2xpY2snO1xuXG5jb25zdCBUUkFDS1M6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fbWFya2V0Lm1wMycsXG4gIHNjYW5uZXJfYmVlcDogJ2Fzc2V0cy9hdWRpby9zY2FubmVyX2JlZXAud2F2JyxcbiAgc2NhbGVfdGlwOiAnYXNzZXRzL2F1ZGlvL3NjYWxlX3RpcC53YXYnLFxuICBjaGFfY2hpbmc6ICdhc3NldHMvYXVkaW8vY2hhX2NoaW5nLndhdicsXG4gIHRyYXBfYnV6emVyOiAnYXNzZXRzL2F1ZGlvL3RyYXBfYnV6emVyLndhdicsXG4gIGNvdXBvbl9zbmlwOiAnYXNzZXRzL2F1ZGlvL2NvdXBvbl9zbmlwLndhdicsXG4gIHVpX2NsaWNrOiAnYXNzZXRzL2F1ZGlvL3VpX2NsaWNrLndhdicsXG59O1xuXG5leHBvcnQgY2xhc3MgTWFya2V0QXVkaW8ge1xuICBwcml2YXRlIG1ncjogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGxvYWRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGxvYWRpbmdQcm9taXNlOiBQcm9taXNlPHZvaWQ+IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubWdyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjI4LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjcyLFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdzaHJpbmtmbGF0aW9uX2F1ZGl0X211dGVkJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogNDAsXG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgdW5sb2NrQW5kTG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLm1nci51bmxvY2soKTtcbiAgICBpZiAodGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICBpZiAoIXRoaXMubG9hZGluZ1Byb21pc2UpIHtcbiAgICAgIHRoaXMubG9hZGluZ1Byb21pc2UgPSB0aGlzLm1nci5sb2FkKFRSQUNLUykudGhlbigoKSA9PiB7XG4gICAgICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICAgICAgaWYgKCF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgICAgIHRoaXMubWdyLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjI4LCBmYWRlTXM6IDYwMCB9KTtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgfVxuICAgIHJldHVybiB0aGlzLmxvYWRpbmdQcm9taXNlO1xuICB9XG5cbiAgcHVibGljIHN0YXJ0QmdtKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnVubG9jaygpO1xuICAgIGlmICh0aGlzLmxvYWRlZCAmJiAhdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5tZ3IucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMjgsIGZhZGVNczogNTAwIH0pO1xuICAgIH0gZWxzZSBpZiAoIXRoaXMubG9hZGVkKSB7XG4gICAgICB2b2lkIHRoaXMudW5sb2NrQW5kTG9hZCgpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBwbGF5KGtleTogU2Z4S2V5LCByYXRlID0gMS4wKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IudW5sb2NrKCk7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkge1xuICAgICAgdm9pZCB0aGlzLnVubG9ja0FuZExvYWQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5tZ3IucGxheVNmeChrZXksIHsgcmF0ZSwgaml0dGVyOiAwLjA0IH0pO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgY29uc3QgbXV0ZWQgPSB0aGlzLm1nci50b2dnbGVNdXRlKCk7XG4gICAgcmV0dXJuIG11dGVkO1xuICB9XG5cbiAgcHVibGljIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMubWdyLmlzTXV0ZWQoKTtcbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUEsYUFBTyxVQUFVLFdBQVc7QUFBQTtBQUFBOzs7QUNBNUI7QUFBQTtBQUFBO0FBRUEsVUFBSSxNQUFNLE9BQU8sVUFBVTtBQUEzQixVQUNJLFNBQVM7QUFTYixlQUFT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QUssU0FBUyxNQUFNO0FBQUEsSUFDL0Q7QUFBQSxJQUVRLGFBQW1CO0FBQ3pCLFdBQUssTUFBTSxLQUFLLFVBQVU7QUFDMUIsV0FBSyxjQUFjLENBQUMsS0FBSztBQUN6QixZQUFNLFFBQVEsS0FBSyxLQUFLLE9BQU8sS0FBSyxVQUFVLEtBQUs7QUFDbkQsV0FBSyxJQUFJLFFBQVEsS0FBSyxhQUFhLE9BQU8sS0FBSyxXQUFXO0FBQUEsSUFDNUQ7QUFBQSxJQUVRLGFBQW1CO0FBQ3pCLFlBQU0sUUFBUSxLQUFLLE1BQU0sV0FBVztBQUNwQyxXQUFLLElBQUksU0FBUyxLQUFLO0FBQUEsSUFDekI7QUFBQSxJQUVRLGVBQWUsV0FBeUI7QUFDOUMsVUFBSSxLQUFLLFVBQVUsS0FBSyxXQUFXLFVBQVc7QUFDOUMsV0FBSyxXQUFXLEtBQUssSUFBSSxHQUFHLEtBQUssV0FBVyxTQUFTO0FBQ3JELFlBQU0sUUFBUSxLQUFLLEtBQUssT0FBTyxLQUFLLFVBQVU7QUFDOUMsV0FBSyxJQUFJLFVBQVUsS0FBSyxZQUFZLEdBQUcsT0FBTyxhQUFhLFFBQVE7QUFFbkUsVUFBSSxLQUFLLFlBQVksR0FBRztBQUN0QixhQUFLLFFBQVEsU0FBUztBQUFBLE1BQ3hCO0FBQUEsSUFDRjtBQUFBLElBRVEsS0FBSyxPQUFxQjtBQUNoQyxZQUFNLEtBQUssS0FBSyxLQUFLLFFBQVEsS0FBSyxjQUFjLEtBQU0sR0FBRztBQUN6RCxXQUFLLGFBQWE7QUFDbEIsV0FBSyxlQUFlLEVBQUU7QUFDdEIsV0FBSyxRQUFRLHNCQUFzQixDQUFDLE1BQU0sS0FBSyxLQUFLLENBQUMsQ0FBQztBQUFBLElBQ3hEO0FBQUEsSUFFTyxVQUFnQjtBQUNyQiwyQkFBcUIsS0FBSyxLQUFLO0FBQUEsSUFDakM7QUFBQSxFQUNGO0FBRUEsaUJBQWUsT0FBc0I7QUFDbkMsUUFBSSxTQUFTLFNBQVMsU0FBUyxNQUFNLE9BQU87QUFDMUMsWUFBTSxRQUFRLEtBQUs7QUFBQSxRQUNqQixTQUFTLE1BQU07QUFBQSxRQUNmLElBQUksUUFBUSxDQUFDLFlBQVksV0FBVyxTQUFTLElBQUksQ0FBQztBQUFBLE1BQ3BELENBQUM7QUFBQSxJQUNIO0FBQ0EsUUFBSSxvQkFBb0I7QUFBQSxFQUMxQjtBQUVBLE9BQUssS0FBSzsiLAogICJuYW1lcyI6IFsiRXZlbnRFbWl0dGVyIiwgImltcG9ydF9waGFzZXIiLCAiRXZlbnRFbWl0dGVyIiwgIlBoYXNlciIsICJQaGFzZXIiLCAiYyJdCn0K
