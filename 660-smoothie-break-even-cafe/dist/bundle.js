(() => {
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
  var CafeAudio = class {
    manager;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.manager = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.65,
        muteStorageKey: "smoothie_breakeven_muted",
        defaultSfxMinGapMs: 35
      });
    }
    async init() {
      if (this.loaded) return;
      this.loaded = true;
      try {
        await this.manager.load({
          bgm: "assets/audio/bgm_cafe.mp3",
          click: "assets/audio/sfx_click.wav",
          tick: "assets/audio/sfx_tick.wav",
          cash: "assets/audio/sfx_cash.wav",
          loss: "assets/audio/sfx_loss.wav",
          alert: "assets/audio/sfx_alert.wav",
          deal: "assets/audio/sfx_deal.wav",
          win: "assets/audio/sfx_win.wav"
        });
      } catch {
      }
    }
    unlockAndStartBgm() {
      this.manager.unlock();
      if (!this.loaded) {
        void this.init().then(() => {
          if (!this.bgmStarted) {
            this.bgmStarted = true;
            this.manager.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 600 });
          }
        });
        return;
      }
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.manager.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 600 });
      }
    }
    play(key, opts) {
      this.manager.unlock();
      this.manager.playSfx(key, opts);
    }
    toggleMute() {
      this.manager.unlock();
      const muted = this.manager.toggleMute();
      if (!muted && !this.bgmStarted) {
        this.unlockAndStartBgm();
      }
      return muted;
    }
    isMuted() {
      return this.manager.isMuted();
    }
  };
  var cafeAudio = new CafeAudio();

  // src/econ.ts
  var MAX_DAYS = 14;
  var STARTING_RAINY_DAY_FUND = 150;
  var BASE_VARIABLE_COST = 2.2;
  var MIN_PRICE = 2;
  var MAX_PRICE = 10;
  var PRICE_STEP = 0.25;
  var GRAPH_MAX_CUPS = 120;
  var GRAPH_MAX_DOLLARS = 700;
  var BULK_TIERS = {
    standard: {
      id: "standard",
      name: "Local Market",
      shortName: "Standard",
      dailyFixedFee: 0,
      varCostSavings: 0,
      tagline: "$0/day \xB7 Base fruit cost"
    },
    crate: {
      id: "crate",
      name: "Crate Deal",
      shortName: "Crate Deal",
      dailyFixedFee: 14,
      varCostSavings: 0.5,
      tagline: "+$14/day \xB7 Save $0.50/cup"
    },
    coop: {
      id: "coop",
      name: "Co-op Bulk",
      shortName: "Co-op Bulk",
      dailyFixedFee: 32,
      varCostSavings: 1.05,
      tagline: "+$32/day \xB7 Save $1.05/cup"
    }
  };
  var BULK_TIER_ORDER = ["standard", "crate", "coop"];
  var LOCATIONS = {
    sidewalk: {
      id: "sidewalk",
      name: "Sidewalk Pop-Up",
      monthlyRent: 2700,
      dailyRent: 90,
      demandMultiplier: 1,
      tagline: "$2,700/mo ($90/day) \xB7 1.0\xD7 traffic"
    },
    park: {
      id: "park",
      name: "Park Corner",
      monthlyRent: 4050,
      dailyRent: 135,
      demandMultiplier: 1.35,
      tagline: "$4,050/mo ($135/day) \xB7 1.35\xD7 traffic"
    }
  };
  function getMarketEventForDay(day) {
    if (day >= 6 && day <= 10) {
      return {
        id: "supply_hike",
        title: "Supply Chain Hike!",
        badge: "Fruit Hike +$1.35/cup",
        description: "A regional berry & mango shortage just spiked ingredient costs by +$1.35 per cup! Watch the Total Cost line tilt up\u2014raise price, negotiate a Bulk Deal, or lean on your Rainy-Day Fund.",
        varCostDelta: 1.35,
        demandMultiplier: 1,
        severity: "warning"
      };
    }
    if (day >= 11) {
      return {
        id: "festival",
        title: "Sunny Street Festival!",
        badge: "Festival +25% Crowd",
        description: "Foot traffic jumps +25% for the neighborhood festival! Fruit costs eased slightly (+$0.70/cup). Tune your price & bulk tier to finish Week 2 strong!",
        varCostDelta: 0.7,
        demandMultiplier: 1.25,
        severity: "bonus"
      };
    }
    return {
      id: "normal",
      title: "Sunny Neighborhood Market",
      badge: "Normal Market",
      description: "Steady neighborhood foot traffic and standard wholesale fruit prices. Find your break-even point and build up your Rainy-Day Fund!",
      varCostDelta: 0,
      demandMultiplier: 1,
      severity: "info"
    };
  }
  function computeProjectedDemand(price, locationId, event) {
    const loc = LOCATIONS[locationId];
    const highPricePenalty = price > 5.5 ? 2.2 * Math.pow(price - 5.5, 2) : 0;
    const baseCups = Math.max(0, 108 - 11.2 * price - highPricePenalty);
    const scaled = Math.round(baseCups * loc.demandMultiplier * event.demandMultiplier);
    return Math.max(0, Math.min(GRAPH_MAX_CUPS, scaled));
  }
  function getCustomerMood(price, demand) {
    if (demand <= 6) {
      return { label: "Priced Out!", tone: "cold" };
    }
    if (price <= 3.25) {
      return { label: "Bargain Rush!", tone: "hot" };
    }
    if (price <= 5.5) {
      return { label: "Happy Crowd", tone: "good" };
    }
    if (price <= 7) {
      return { label: "Selective Buyers", tone: "warn" };
    }
    return { label: "Too Steep!", tone: "cold" };
  }
  function computeEconomics(price, bulkTier, locationId, day) {
    const tier = BULK_TIERS[bulkTier];
    const loc = LOCATIONS[locationId];
    const event = getMarketEventForDay(day);
    const variableCostPerCup = roundCents(
      Math.max(0.5, BASE_VARIABLE_COST + event.varCostDelta - tier.varCostSavings)
    );
    const dailyFixedCost = roundCents(loc.dailyRent + tier.dailyFixedFee);
    const contributionMargin = roundCents(price - variableCostPerCup);
    let breakEvenCups = null;
    let breakEvenDollars = null;
    if (contributionMargin > 1e-3) {
      breakEvenCups = dailyFixedCost / contributionMargin;
      breakEvenDollars = breakEvenCups * price;
    }
    const projectedDemand = computeProjectedDemand(price, locationId, event);
    const projectedRevenue = roundCents(price * projectedDemand);
    const projectedTotalCost = roundCents(dailyFixedCost + variableCostPerCup * projectedDemand);
    const projectedProfit = roundCents(projectedRevenue - projectedTotalCost);
    const profitMarginPct = projectedRevenue > 0 ? projectedProfit / projectedRevenue * 100 : -100;
    const mood = getCustomerMood(price, projectedDemand);
    return {
      price,
      baseVarCost: BASE_VARIABLE_COST,
      eventVarCostDelta: event.varCostDelta,
      bulkSavings: tier.varCostSavings,
      variableCostPerCup,
      dailyRent: loc.dailyRent,
      monthlyRent: loc.monthlyRent,
      bulkFixedFee: tier.dailyFixedFee,
      dailyFixedCost,
      contributionMargin,
      breakEvenCups,
      breakEvenDollars,
      projectedDemand,
      projectedRevenue,
      projectedTotalCost,
      projectedProfit,
      profitMarginPct,
      customerMood: mood.label,
      moodTone: mood.tone
    };
  }
  function simulateDayOutcome(day, price, bulkTier, locationId, currentRainyDayFund) {
    const econ = computeEconomics(price, bulkTier, locationId, day);
    const event = getMarketEventForDay(day);
    const jitterPattern = [0, 1, -1, 2, -1, 0, -2, 1, 0, 2, 1, -1, 2, 1];
    const jitter = econ.projectedDemand > 4 ? jitterPattern[(day - 1) % jitterPattern.length] : 0;
    const cupsSold = Math.max(0, Math.min(GRAPH_MAX_CUPS, econ.projectedDemand + jitter));
    const revenue = roundCents(price * cupsSold);
    const variableCost = roundCents(econ.variableCostPerCup * cupsSold);
    const totalCost = roundCents(econ.dailyFixedCost + variableCost);
    const netProfit = roundCents(revenue - totalCost);
    const rainyDayAfter = roundCents(currentRainyDayFund + netProfit);
    return {
      day,
      price,
      bulkTier,
      locationId,
      eventId: event.id,
      cupsSold,
      revenue,
      fixedCost: econ.dailyFixedCost,
      variableCost,
      totalCost,
      netProfit,
      rainyDayAfter
    };
  }
  function roundCents(val) {
    return Math.round(val * 100) / 100;
  }
  function formatMoney(val, showSign = false) {
    const abs = Math.abs(val);
    const formatted = abs >= 1e3 ? abs.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : abs % 1 === 0 ? abs.toFixed(0) : abs.toFixed(2);
    if (val < -5e-3) return `-$${formatted}`;
    if (showSign && val > 5e-3) return `+$${formatted}`;
    return `$${formatted}`;
  }
  function formatMoneyExact(val, showSign = false) {
    const abs = Math.abs(val).toFixed(2);
    if (val < -5e-3) return `-$${abs}`;
    if (showSign && val > 5e-3) return `+$${abs}`;
    return `$${abs}`;
  }
  function getStarRating(cumulativeProfit, bankrupt) {
    if (bankrupt || cumulativeProfit < 200) return 0;
    if (cumulativeProfit >= 950) return 3;
    if (cumulativeProfit >= 600) return 2;
    return 1;
  }

  // src/graphRenderer.ts
  var COLORS = {
    bgPaper: "#FFFBF2",
    gridLine: "rgba(92, 61, 46, 0.11)",
    axisLine: "#5C3D2E",
    axisText: "#6B4C3B",
    revenue: "#1B9A67",
    revenueGlow: "rgba(27, 154, 103, 0.25)",
    totalCost: "#D64D45",
    totalCostHike: "#C42E28",
    fixedCost: "rgba(138, 92, 68, 0.45)",
    lossFill: "rgba(214, 77, 69, 0.13)",
    profitFill: "rgba(27, 154, 103, 0.16)",
    breakEvenGold: "#F4A623",
    breakEvenStroke: "#3E2723",
    demandMarker: "#2B5B84",
    pillBg: "#2F201A",
    pillText: "#FFFBF2"
  };
  var BreakEvenGraphRenderer = class {
    canvas;
    ctx;
    width = 600;
    height = 360;
    dpr = 1;
    // Plot area bounds in CSS pixels
    plotLeft = 56;
    plotRight = 580;
    plotTop = 28;
    plotBottom = 314;
    // Smoothed animated values for satisfying live curve motion
    animPrice = 5;
    animFixed = 90;
    animVar = 2.2;
    animDemand = 52;
    initialized = false;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not initialize 2D context for BreakEvenGraph");
      this.ctx = ctx;
    }
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = rect.width;
      this.height = rect.height;
      this.canvas.width = Math.round(rect.width * this.dpr);
      this.canvas.height = Math.round(rect.height * this.dpr);
      const compact = this.width < 440 || this.height < 230;
      this.plotLeft = compact ? 44 : 56;
      this.plotRight = this.width - (compact ? 14 : 22);
      this.plotTop = compact ? 22 : 28;
      this.plotBottom = this.height - (compact ? 32 : 40);
    }
    clientToCups(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (x < this.plotLeft - 6 || x > this.plotRight + 6 || y < this.plotTop - 6 || y > this.plotBottom + 6) {
        return null;
      }
      const t = Math.max(0, Math.min(1, (x - this.plotLeft) / Math.max(1, this.plotRight - this.plotLeft)));
      return Math.round(t * GRAPH_MAX_CUPS);
    }
    xForCups(cups) {
      const clamped = Math.max(0, Math.min(GRAPH_MAX_CUPS, cups));
      return this.plotLeft + clamped / GRAPH_MAX_CUPS * (this.plotRight - this.plotLeft);
    }
    yForDollars(dollars) {
      const clamped = Math.max(0, Math.min(GRAPH_MAX_DOLLARS, dollars));
      return this.plotBottom - clamped / GRAPH_MAX_DOLLARS * (this.plotBottom - this.plotTop);
    }
    render(opts, dt) {
      const { econ, time, hoverCups, simProgressCups, supplyHikeActive } = opts;
      if (!this.initialized) {
        this.animPrice = econ.price;
        this.animFixed = econ.dailyFixedCost;
        this.animVar = econ.variableCostPerCup;
        this.animDemand = econ.projectedDemand;
        this.initialized = true;
      } else {
        const k = Math.min(1, dt * 14);
        this.animPrice += (econ.price - this.animPrice) * k;
        this.animFixed += (econ.dailyFixedCost - this.animFixed) * k;
        this.animVar += (econ.variableCostPerCup - this.animVar) * k;
        this.animDemand += (econ.projectedDemand - this.animDemand) * k;
      }
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.fillStyle = COLORS.bgPaper;
      ctx.fillRect(0, 0, this.width, this.height);
      const compact = this.width < 440 || this.height < 230;
      const plotW = this.plotRight - this.plotLeft;
      const plotH = this.plotBottom - this.plotTop;
      ctx.lineWidth = 1;
      ctx.strokeStyle = COLORS.gridLine;
      ctx.font = `${compact ? 10 : 11}px "SpaceMono", monospace`;
      ctx.fillStyle = COLORS.axisText;
      const yStep = compact ? 140 : 100;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let d = 0; d <= GRAPH_MAX_DOLLARS; d += yStep) {
        const y = this.yForDollars(d);
        ctx.beginPath();
        ctx.moveTo(this.plotLeft, y);
        ctx.lineTo(this.plotRight, y);
        ctx.stroke();
        ctx.fillText(`$${d}`, this.plotLeft - 7, y);
      }
      const xStep = compact ? 30 : 20;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let q = 0; q <= GRAPH_MAX_CUPS; q += xStep) {
        const x = this.xForCups(q);
        ctx.beginPath();
        ctx.moveTo(x, this.plotTop);
        ctx.lineTo(x, this.plotBottom);
        ctx.stroke();
        ctx.fillText(`${q}`, x, this.plotBottom + 6);
      }
      ctx.font = `bold ${compact ? 10 : 11}px "VarelaRound", sans-serif`;
      ctx.fillStyle = COLORS.axisLine;
      ctx.textAlign = "center";
      ctx.fillText("Daily Cups Sold (Q)", this.plotLeft + plotW * 0.5, this.plotBottom + (compact ? 19 : 23));
      ctx.save();
      ctx.translate(12, this.plotTop + plotH * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Dollars ($)", 0, 0);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(this.plotLeft, this.plotTop, plotW, plotH);
      ctx.clip();
      const P = this.animPrice;
      const F = this.animFixed;
      const V = this.animVar;
      const cm = P - V;
      const beQ = cm > 1e-3 ? F / cm : null;
      const beY = beQ !== null ? P * beQ : null;
      if (beQ === null || beQ >= GRAPH_MAX_CUPS) {
        ctx.fillStyle = COLORS.lossFill;
        ctx.beginPath();
        ctx.moveTo(this.xForCups(0), this.yForDollars(0));
        ctx.lineTo(this.xForCups(GRAPH_MAX_CUPS), this.yForDollars(P * GRAPH_MAX_CUPS));
        ctx.lineTo(this.xForCups(GRAPH_MAX_CUPS), this.yForDollars(F + V * GRAPH_MAX_CUPS));
        ctx.lineTo(this.xForCups(0), this.yForDollars(F));
        ctx.closePath();
        ctx.fill();
      } else {
        const clampBeQ = Math.max(0, Math.min(GRAPH_MAX_CUPS, beQ));
        const beDollar = P * clampBeQ;
        ctx.fillStyle = COLORS.lossFill;
        ctx.beginPath();
        ctx.moveTo(this.xForCups(0), this.yForDollars(0));
        ctx.lineTo(this.xForCups(clampBeQ), this.yForDollars(beDollar));
        ctx.lineTo(this.xForCups(0), this.yForDollars(F));
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = COLORS.profitFill;
        ctx.beginPath();
        ctx.moveTo(this.xForCups(clampBeQ), this.yForDollars(beDollar));
        ctx.lineTo(this.xForCups(GRAPH_MAX_CUPS), this.yForDollars(P * GRAPH_MAX_CUPS));
        ctx.lineTo(this.xForCups(GRAPH_MAX_CUPS), this.yForDollars(F + V * GRAPH_MAX_CUPS));
        ctx.closePath();
        ctx.fill();
        if (!compact && clampBeQ > 18) {
          ctx.font = 'bold 11px "VarelaRound", sans-serif';
          ctx.fillStyle = "rgba(180, 50, 44, 0.65)";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          const lx = this.xForCups(Math.min(clampBeQ * 0.25, 16));
          const ly = this.yForDollars(F * 0.52 + P * Math.min(clampBeQ * 0.25, 16) * 0.45);
          ctx.fillText("LOSS", lx, ly);
        }
        if (!compact && clampBeQ < GRAPH_MAX_CUPS - 22) {
          ctx.font = 'bold 11px "VarelaRound", sans-serif';
          ctx.fillStyle = "rgba(20, 125, 80, 0.72)";
          ctx.textAlign = "right";
          ctx.textBaseline = "middle";
          const pxQ = Math.min(GRAPH_MAX_CUPS - 8, clampBeQ + (GRAPH_MAX_CUPS - clampBeQ) * 0.65);
          const midDollar = (P * pxQ + (F + V * pxQ)) * 0.5;
          if (midDollar < GRAPH_MAX_DOLLARS - 35) {
            ctx.fillText("PROFIT", this.xForCups(pxQ), this.yForDollars(midDollar));
          }
        }
      }
      const yFixed = this.yForDollars(F);
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = COLORS.fixedCost;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.plotLeft, yFixed);
      ctx.lineTo(this.plotRight, yFixed);
      ctx.stroke();
      ctx.restore();
      if (!compact) {
        ctx.font = '10px "SpaceMono", monospace';
        ctx.fillStyle = "#8A5C44";
        ctx.textAlign = "right";
        ctx.textBaseline = "top";
        ctx.fillText(`Fixed $${Math.round(F)}`, this.plotRight - 6, yFixed + 4);
      }
      ctx.lineWidth = 3;
      ctx.strokeStyle = supplyHikeActive ? COLORS.totalCostHike : COLORS.totalCost;
      ctx.beginPath();
      ctx.moveTo(this.xForCups(0), this.yForDollars(F));
      ctx.lineTo(this.xForCups(GRAPH_MAX_CUPS), this.yForDollars(F + V * GRAPH_MAX_CUPS));
      ctx.stroke();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = COLORS.revenue;
      ctx.beginPath();
      ctx.moveTo(this.xForCups(0), this.yForDollars(0));
      ctx.lineTo(this.xForCups(GRAPH_MAX_CUPS), this.yForDollars(P * GRAPH_MAX_CUPS));
      ctx.stroke();
      const demQ = Math.max(0, Math.min(GRAPH_MAX_CUPS, this.animDemand));
      const demX = this.xForCups(demQ);
      const demRevY = this.yForDollars(P * demQ);
      const demCostY = this.yForDollars(F + V * demQ);
      const isProfit = P * demQ >= F + V * demQ;
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isProfit ? "rgba(27, 154, 103, 0.55)" : "rgba(214, 77, 69, 0.55)";
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(demX, Math.min(demRevY, demCostY));
      ctx.lineTo(demX, this.plotBottom);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = isProfit ? COLORS.revenue : COLORS.totalCost;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(demX, demRevY);
      ctx.lineTo(demX, demCostY);
      ctx.stroke();
      this.drawDot(ctx, demX, demRevY, 5, COLORS.revenue, "#FFFBF2");
      this.drawDot(ctx, demX, demCostY, 4.5, COLORS.totalCost, "#FFFBF2");
      if (simProgressCups !== null) {
        const sq = Math.max(0, Math.min(GRAPH_MAX_CUPS, simProgressCups));
        const sx = this.xForCups(sq);
        const sy = this.yForDollars(P * sq);
        ctx.save();
        ctx.fillStyle = "rgba(244, 166, 35, 0.35)";
        ctx.beginPath();
        ctx.arc(sx, sy, 11, 0, Math.PI * 2);
        ctx.fill();
        this.drawDot(ctx, sx, sy, 6, "#F4A623", "#3E2723");
        ctx.restore();
      }
      if (beQ !== null && beY !== null && beQ <= GRAPH_MAX_CUPS && beY <= GRAPH_MAX_DOLLARS) {
        const bx = this.xForCups(beQ);
        const by = this.yForDollars(beY);
        const pulse = 1 + 0.16 * Math.sin(time * 4.2);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = "rgba(244, 166, 35, 0.78)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx, this.plotBottom);
        ctx.moveTo(this.plotLeft, by);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "rgba(244, 166, 35, 0.28)";
        ctx.beginPath();
        ctx.arc(bx, by, 13 * pulse, 0, Math.PI * 2);
        ctx.fill();
        this.drawDot(ctx, bx, by, 6.5, COLORS.breakEvenGold, COLORS.breakEvenStroke);
      }
      if (hoverCups !== null) {
        const hx = this.xForCups(hoverCups);
        ctx.save();
        ctx.strokeStyle = "rgba(62, 39, 35, 0.35)";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(hx, this.plotTop);
        ctx.lineTo(hx, this.plotBottom);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      ctx.strokeStyle = COLORS.axisLine;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.plotLeft, this.plotTop);
      ctx.lineTo(this.plotLeft, this.plotBottom);
      ctx.lineTo(this.plotRight, this.plotBottom);
      ctx.stroke();
      if (beQ !== null && beY !== null && beQ <= GRAPH_MAX_CUPS && beY <= GRAPH_MAX_DOLLARS) {
        const bx = this.xForCups(beQ);
        const by = this.yForDollars(beY);
        const label = `BE: ${Math.ceil(beQ)} cups (${formatMoney(beY)})`;
        this.drawCalloutPill(ctx, bx, by - 18, label, "#3E2723", "#FFD875", compact);
      } else {
        const warnText = econ.contributionMargin <= 0 ? "No Break-Even: Price \u2264 Cost!" : `Break-Even > ${GRAPH_MAX_CUPS} cups`;
        this.drawCalloutPill(
          ctx,
          this.plotLeft + plotW * 0.5,
          this.plotTop + 18,
          warnText,
          "#B82E28",
          "#FFFBF2",
          compact
        );
      }
      if (hoverCups === null) {
        const demLabel = `Demand ${econ.projectedDemand}c \xB7 ${formatMoney(econ.projectedProfit, true)}`;
        const pillBg = econ.projectedProfit >= 0 ? "#157A51" : "#B8342E";
        const anchorY = Math.min(demRevY, demCostY) - 18;
        const beX = beQ !== null ? this.xForCups(Math.min(GRAPH_MAX_CUPS, beQ)) : -999;
        const offsetY = Math.abs(demX - beX) < 110 ? Math.max(demRevY, demCostY) + 18 : anchorY;
        this.drawCalloutPill(ctx, demX, offsetY, demLabel, pillBg, "#FFFBF2", compact);
      } else {
        const rev = econ.price * hoverCups;
        const cost = econ.dailyFixedCost + econ.variableCostPerCup * hoverCups;
        const prof = rev - cost;
        const tip = `${hoverCups} cups \xB7 Rev ${formatMoney(rev)} \xB7 Cost ${formatMoney(cost)} \xB7 ${formatMoney(prof, true)}`;
        this.drawCalloutPill(
          ctx,
          this.xForCups(hoverCups),
          this.plotTop + 14,
          tip,
          "#2F201A",
          "#FFFBF2",
          compact
        );
      }
      this.drawLegend(ctx, this.plotLeft + 8, this.plotTop + 6, compact);
      ctx.restore();
    }
    drawDot(ctx, x, y, r, fill, stroke) {
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    drawCalloutPill(ctx, x, y, text, bg, fg, compact) {
      ctx.save();
      ctx.font = `bold ${compact ? 10 : 11}px "SpaceMono", monospace`;
      const metrics = ctx.measureText(text);
      const padX = compact ? 6 : 8;
      const h = compact ? 18 : 21;
      const w = metrics.width + padX * 2;
      const clampedX = Math.max(
        this.plotLeft + w / 2 + 2,
        Math.min(this.plotRight - w / 2 - 2, x)
      );
      const clampedY = Math.max(
        this.plotTop + h / 2 + 2,
        Math.min(this.plotBottom - h / 2 - 2, y)
      );
      const rx = clampedX - w / 2;
      const ry = clampedY - h / 2;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(rx, ry, w, h, 6);
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, clampedX, clampedY + 0.5);
      ctx.restore();
    }
    drawLegend(ctx, x, y, compact) {
      ctx.save();
      ctx.font = `bold ${compact ? 10 : 11}px "VarelaRound", sans-serif`;
      const items = [
        { label: "Revenue", color: COLORS.revenue },
        { label: "Total Cost", color: COLORS.totalCost }
      ];
      let cx = x;
      for (const item of items) {
        const tw = ctx.measureText(item.label).width;
        ctx.fillStyle = "rgba(255, 251, 242, 0.88)";
        ctx.beginPath();
        ctx.roundRect(cx, y, tw + 22, 18, 5);
        ctx.fill();
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + 5, y + 9);
        ctx.lineTo(cx + 15, y + 9);
        ctx.stroke();
        ctx.fillStyle = COLORS.axisLine;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(item.label, cx + 18, y + 9.5);
        cx += tw + 28;
      }
      ctx.restore();
    }
  };

  // src/kioskScene.ts
  var KioskSceneRenderer = class {
    canvas;
    ctx;
    width = 600;
    height = 160;
    dpr = 1;
    images = {};
    particles = [];
    celebrateTimer = 0;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not initialize 2D context for KioskScene");
      this.ctx = ctx;
      this.loadImages();
    }
    loadImages() {
      const paths = {
        bg: "assets/bg_cafe.png",
        kiosk: "assets/sprites/kiosk.png",
        entrepreneur: "assets/sprites/entrepreneur.png",
        cup: "assets/sprites/smoothie_cup.png",
        crate: "assets/sprites/fruit_crate.png"
      };
      for (const [key, src] of Object.entries(paths)) {
        const img = new Image();
        img.src = src;
        this.images[key] = img;
      }
    }
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = rect.width;
      this.height = rect.height;
      this.canvas.width = Math.round(rect.width * this.dpr);
      this.canvas.height = Math.round(rect.height * this.dpr);
    }
    triggerDayBurst(netProfit, cupsSold) {
      this.celebrateTimer = 1;
      const cx = this.width * 0.42;
      const cy = this.height * 0.55;
      const cupCount = Math.min(6, Math.max(2, Math.round(cupsSold / 14)));
      for (let i = 0; i < cupCount; i++) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 90,
          y: cy + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 35,
          vy: -42 - Math.random() * 28,
          life: 0,
          maxLife: 1.05 + Math.random() * 0.35,
          kind: "cup"
        });
      }
      this.particles.push({
        x: cx + 24,
        y: cy - 12,
        vx: 0,
        vy: -36,
        life: 0,
        maxLife: 1.45,
        kind: netProfit >= 0 ? "coin" : "loss",
        label: netProfit >= 0 ? `+$${netProfit.toFixed(0)}` : `-$${Math.abs(netProfit).toFixed(0)}`
      });
    }
    render(time, dt, econ, bulkTier, supplyHikeActive) {
      if (this.celebrateTimer > 0) {
        this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
        }
      }
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      const bg = this.images.bg;
      if (bg && bg.complete && bg.naturalWidth > 0) {
        const scale = Math.max(this.width / bg.naturalWidth, this.height / bg.naturalHeight);
        const dw = bg.naturalWidth * scale;
        const dh = bg.naturalHeight * scale;
        const dx = (this.width - dw) * 0.5;
        const dy = this.height - dh * 0.88;
        ctx.drawImage(bg, dx, dy, dw, dh);
        const grad = ctx.createLinearGradient(0, 0, 0, this.height);
        grad.addColorStop(0, "rgba(47, 32, 26, 0.14)");
        grad.addColorStop(1, "rgba(47, 32, 26, 0.24)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
      } else {
        ctx.fillStyle = "#F5E6D3";
        ctx.fillRect(0, 0, this.width, this.height);
      }
      const groundY = this.height - 8;
      const crate = this.images.crate;
      const crateCount = bulkTier === "coop" ? 2 : bulkTier === "crate" ? 1 : 0;
      if (crate && crate.complete && crate.naturalWidth > 0 && crateCount > 0) {
        const crateSize = Math.min(this.height * 0.42, 64);
        for (let i = 0; i < crateCount; i++) {
          ctx.drawImage(
            crate,
            this.width * 0.12 + i * (crateSize * 0.65),
            groundY - crateSize + 4,
            crateSize,
            crateSize
          );
        }
      }
      const kiosk = this.images.kiosk;
      const kioskSize = Math.min(this.height * 0.96, 152);
      const kioskX = this.width * 0.26;
      if (kiosk && kiosk.complete && kiosk.naturalWidth > 0) {
        const bounce = this.celebrateTimer > 0 ? Math.sin(this.celebrateTimer * Math.PI * 3) * 3 : 0;
        const kioskTopY = groundY - kioskSize + 6 - bounce;
        ctx.drawImage(kiosk, kioskX, kioskTopY, kioskSize, kioskSize);
        const boardX = kioskX + kioskSize * 0.5;
        const boardY = kioskTopY + kioskSize * 0.492;
        ctx.font = `bold ${Math.max(9, Math.round(kioskSize * 0.075))}px "SpaceMono", monospace`;
        ctx.fillStyle = "#FFFBF2";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`$${econ.price.toFixed(2)}`, boardX, boardY);
      }
      const hero = this.images.entrepreneur;
      if (hero && hero.complete && hero.naturalWidth > 0) {
        const heroSize = Math.min(this.height * 0.78, 118);
        const bob = Math.sin(time * 2.8) * 2 + (this.celebrateTimer > 0 ? Math.abs(Math.sin(this.celebrateTimer * 12)) * 5 : 0);
        const heroX = kioskX + kioskSize * 0.74;
        ctx.drawImage(hero, heroX, groundY - heroSize + 4 - bob, heroSize, heroSize);
      }
      const cup = this.images.cup;
      if (cup && cup.complete && cup.naturalWidth > 0) {
        const queueIcons = Math.min(7, Math.max(0, Math.round(econ.projectedDemand / 12)));
        const iconSize = Math.min(this.height * 0.34, 42);
        const startX = this.width * 0.64;
        const spacing = Math.min(34, this.width * 0.32 / Math.max(1, queueIcons));
        for (let i = 0; i < queueIcons; i++) {
          const floatY = Math.sin(time * 3.2 + i * 0.7) * 3;
          ctx.drawImage(
            cup,
            startX + i * spacing,
            groundY - iconSize - 6 + floatY,
            iconSize,
            iconSize
          );
        }
        const chipText = `${econ.projectedDemand} cups/day \xB7 ${econ.customerMood}`;
        ctx.font = 'bold 11px "VarelaRound", sans-serif';
        const tw = ctx.measureText(chipText).width;
        const chipX = Math.min(this.width - tw - 22, Math.max(startX - 4, this.width * 0.62));
        const chipY = 10;
        ctx.fillStyle = "rgba(47, 32, 26, 0.84)";
        ctx.beginPath();
        ctx.roundRect(chipX, chipY, tw + 16, 22, 11);
        ctx.fill();
        ctx.fillStyle = econ.moodTone === "hot" ? "#FFD875" : econ.moodTone === "good" ? "#7CE2B2" : econ.moodTone === "warn" ? "#FFB870" : "#FF948E";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(chipText, chipX + 8, chipY + 11.5);
      }
      if (supplyHikeActive) {
        const pulse = 0.82 + 0.18 * Math.sin(time * 6);
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = "#C42E28";
        ctx.beginPath();
        ctx.roundRect(10, 10, 152, 22, 11);
        ctx.fill();
        ctx.fillStyle = "#FFFBF2";
        ctx.font = 'bold 11px "VarelaRound", sans-serif';
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("! Fruit Cost +$1.35/cup", 18, 21.5);
        ctx.restore();
      }
      for (const p of this.particles) {
        const alpha = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        if (p.kind === "cup" && cup && cup.complete) {
          ctx.drawImage(cup, p.x - 14, p.y - 14, 28, 28);
        } else if (p.label) {
          ctx.font = 'bold 18px "LilitaOne", sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.strokeStyle = "#2F201A";
          ctx.lineWidth = 4;
          ctx.strokeText(p.label, p.x, p.y);
          ctx.fillStyle = p.kind === "coin" ? "#7CE2B2" : "#FF8A80";
          ctx.fillText(p.label, p.x, p.y);
        }
        ctx.restore();
      }
      ctx.restore();
    }
  };

  // src/main.ts
  var SmoothieBreakEvenGame = class {
    screen = "title";
    day = 1;
    price = 5;
    bulkTier = "standard";
    locationId = "sidewalk";
    rainyDayFund = STARTING_RAINY_DAY_FUND;
    cumulativeProfit = 0;
    history = [];
    shownEvents = /* @__PURE__ */ new Set();
    won = false;
    bankrupt = false;
    paused = false;
    elapsedTime = 0;
    lastRafMs = 0;
    hoverCups = null;
    simSweepTimer = 0;
    simSweepTargetCups = 0;
    multiSimRemaining = 0;
    multiSimDelay = 0;
    // Gamepad polling state
    gpCooldown = 0;
    graphRenderer;
    kioskRenderer;
    // DOM references
    elDay = document.getElementById("hud-day");
    elEvent = document.getElementById("hud-event");
    elFund = document.getElementById("hud-fund");
    elProfit = document.getElementById("hud-profit");
    elMute = document.getElementById("btn-mute");
    elFormula = document.getElementById("formula-chip");
    elGaugeNet = document.getElementById("gauge-net");
    elGaugeMargin = document.getElementById("gauge-margin");
    elGaugeNeedle = document.getElementById("gauge-needle");
    elStatRev = document.getElementById("stat-rev");
    elStatCost = document.getElementById("stat-cost");
    elStatCm = document.getElementById("stat-cm");
    elPriceDisplay = document.getElementById("price-display");
    elPriceSlider = document.getElementById("price-slider");
    elBtnPriceDown = document.getElementById("btn-price-down");
    elBtnPriceUp = document.getElementById("btn-price-up");
    elDemandReadout = document.getElementById("demand-readout");
    elMoodChip = document.getElementById("mood-chip");
    elVarCostReadout = document.getElementById("var-cost-readout");
    elFixedCostReadout = document.getElementById("fixed-cost-readout");
    elLedger = document.getElementById("ledger-ticker");
    elBtnRunDay = document.getElementById("btn-run-day");
    elBtnSimMulti = document.getElementById("btn-sim-multi");
    elTitleOverlay = document.getElementById("title-overlay");
    elBtnStart = document.getElementById("btn-start");
    elEventOverlay = document.getElementById("event-overlay");
    elEventTitle = document.getElementById("event-modal-title");
    elEventBody = document.getElementById("event-modal-body");
    elEventIcon = document.getElementById("event-modal-icon");
    elBtnEventOk = document.getElementById("btn-event-ok");
    elEndOverlay = document.getElementById("end-overlay");
    elEndTitle = document.getElementById("end-modal-title");
    elEndStars = document.getElementById("end-stars");
    elEndBody = document.getElementById("end-modal-body");
    elEndProfit = document.getElementById("end-profit");
    elEndFund = document.getElementById("end-fund");
    elEndCups = document.getElementById("end-cups");
    elEndBest = document.getElementById("end-best");
    elBtnRestart = document.getElementById("btn-restart");
    tierButtons = [];
    locButtons = [];
    constructor() {
      const graphCanvas = document.getElementById("graph-canvas");
      const kioskCanvas = document.getElementById("kiosk-canvas");
      this.graphRenderer = new BreakEvenGraphRenderer(graphCanvas);
      this.kioskRenderer = new KioskSceneRenderer(kioskCanvas);
      this.tierButtons = Array.from(document.querySelectorAll("#tier-grid .tier-btn"));
      this.locButtons = Array.from(document.querySelectorAll("#loc-grid .loc-btn"));
      this.bindEvents(graphCanvas);
      this.registerWindowHandle();
      this.resizeAll();
      this.syncUI();
      void cafeAudio.init();
      this.updateMuteIcon();
      this.lastRafMs = performance.now();
      requestAnimationFrame((now) => this.loop(now));
    }
    bindEvents(graphCanvas) {
      window.addEventListener("resize", () => this.resizeAll());
      const unlockOnce = () => {
        cafeAudio.unlockAndStartBgm();
      };
      window.addEventListener("pointerdown", unlockOnce, { once: true });
      window.addEventListener("keydown", unlockOnce, { once: true });
      this.elBtnStart.addEventListener("click", () => {
        cafeAudio.unlockAndStartBgm();
        cafeAudio.play("click");
        this.startGame();
      });
      this.elBtnEventOk.addEventListener("click", () => {
        cafeAudio.play("click");
        this.elEventOverlay.classList.add("hidden");
      });
      this.elBtnRestart.addEventListener("click", () => {
        cafeAudio.play("click");
        this.restart();
      });
      this.elMute.addEventListener("click", () => {
        cafeAudio.toggleMute();
        this.updateMuteIcon();
      });
      this.elPriceSlider.addEventListener("input", () => {
        const val = parseFloat(this.elPriceSlider.value);
        this.setPrice(val, true);
      });
      this.elBtnPriceDown.addEventListener("click", () => {
        this.setPrice(this.price - PRICE_STEP, true);
      });
      this.elBtnPriceUp.addEventListener("click", () => {
        this.setPrice(this.price + PRICE_STEP, true);
      });
      for (const btn of this.tierButtons) {
        btn.addEventListener("click", () => {
          const tier = btn.dataset.tier;
          if (tier && tier !== this.bulkTier) {
            this.setBulkTier(tier, true);
          }
        });
      }
      for (const btn of this.locButtons) {
        btn.addEventListener("click", () => {
          const loc = btn.dataset.loc;
          if (loc && loc !== this.locationId) {
            this.setLocation(loc, true);
          }
        });
      }
      this.elBtnRunDay.addEventListener("click", () => {
        this.multiSimRemaining = 0;
        this.runDay();
      });
      this.elBtnSimMulti.addEventListener("click", () => {
        if (this.screen !== "playing" || !this.elEventOverlay.classList.contains("hidden")) return;
        cafeAudio.play("click");
        this.multiSimRemaining = 3;
        this.multiSimDelay = 0;
      });
      const updateHover = (e) => {
        this.hoverCups = this.graphRenderer.clientToCups(e.clientX, e.clientY);
      };
      graphCanvas.addEventListener("pointermove", updateHover);
      graphCanvas.addEventListener("pointerdown", updateHover);
      graphCanvas.addEventListener("pointerleave", () => {
        this.hoverCups = null;
      });
      window.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          if (this.screen === "title") {
            e.preventDefault();
            cafeAudio.unlockAndStartBgm();
            cafeAudio.play("click");
            this.startGame();
            return;
          }
          if (!this.elEventOverlay.classList.contains("hidden")) {
            e.preventDefault();
            cafeAudio.play("click");
            this.elEventOverlay.classList.add("hidden");
            return;
          }
          if (this.screen === "gameover") {
            e.preventDefault();
            cafeAudio.play("click");
            this.restart();
            return;
          }
          if (this.screen === "playing" && document.activeElement?.tagName !== "BUTTON") {
            e.preventDefault();
            this.runDay();
            return;
          }
        }
        if (this.screen === "playing" && this.elEventOverlay.classList.contains("hidden")) {
          if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
            e.preventDefault();
            this.setPrice(this.price - PRICE_STEP, true);
          } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
            e.preventDefault();
            this.setPrice(this.price + PRICE_STEP, true);
          } else if (e.key === "1") {
            this.setBulkTier("standard", true);
          } else if (e.key === "2") {
            this.setBulkTier("crate", true);
          } else if (e.key === "3") {
            this.setBulkTier("coop", true);
          }
        }
      });
    }
    resizeAll() {
      this.graphRenderer.resize();
      this.kioskRenderer.resize();
    }
    updateMuteIcon() {
      const muted = cafeAudio.isMuted();
      this.elMute.textContent = muted ? "\u{1F507}" : "\u{1F50A}";
      this.elMute.setAttribute("aria-pressed", String(muted));
    }
    startGame() {
      this.screen = "playing";
      document.body.classList.remove("is-title");
      this.elTitleOverlay.classList.add("hidden");
      this.elEndOverlay.classList.add("hidden");
      this.elEventOverlay.classList.add("hidden");
      this.resizeAll();
      this.syncUI();
    }
    restart() {
      this.day = 1;
      this.price = 5;
      this.bulkTier = "standard";
      this.locationId = "sidewalk";
      this.rainyDayFund = STARTING_RAINY_DAY_FUND;
      this.cumulativeProfit = 0;
      this.history = [];
      this.shownEvents.clear();
      this.won = false;
      this.bankrupt = false;
      this.multiSimRemaining = 0;
      this.simSweepTimer = 0;
      this.screen = "playing";
      document.body.classList.remove("is-title");
      this.elTitleOverlay.classList.add("hidden");
      this.elEndOverlay.classList.add("hidden");
      this.elEventOverlay.classList.add("hidden");
      this.elLedger.textContent = "Fresh 14-day run! Find the sweet spot & build your fund.";
      this.elLedger.className = "ledger-ticker";
      this.resizeAll();
      this.syncUI();
    }
    setPrice(nextPrice, withSfx = false) {
      const clamped = Math.max(MIN_PRICE, Math.min(MAX_PRICE, Math.round(nextPrice * 4) / 4));
      if (clamped === this.price) return;
      this.price = clamped;
      if (withSfx) {
        cafeAudio.play("tick", { volume: 0.45, jitter: 0.08 });
      }
      this.syncUI();
    }
    setBulkTier(tier, withSfx = false) {
      this.bulkTier = tier;
      if (withSfx) {
        cafeAudio.play("deal", { volume: 0.55 });
      }
      this.syncUI();
    }
    setLocation(loc, withSfx = false) {
      this.locationId = loc;
      if (withSfx) {
        cafeAudio.play("click", { volume: 0.6 });
      }
      this.syncUI();
    }
    runDay() {
      if (this.screen !== "playing") return null;
      if (!this.elEventOverlay.classList.contains("hidden")) return null;
      const record = simulateDayOutcome(
        this.day,
        this.price,
        this.bulkTier,
        this.locationId,
        this.rainyDayFund
      );
      this.history.push(record);
      this.rainyDayFund = record.rainyDayAfter;
      this.cumulativeProfit = roundCents(this.cumulativeProfit + record.netProfit);
      this.simSweepTimer = 0.6;
      this.simSweepTargetCups = record.cupsSold;
      this.kioskRenderer.triggerDayBurst(record.netProfit, record.cupsSold);
      if (record.netProfit >= 0) {
        cafeAudio.play("cash", { volume: 0.65 });
        this.elLedger.textContent = `Day ${record.day}: Sold ${record.cupsSold} cups \xB7 Rev ${formatMoney(record.revenue)} \xB7 Profit ${formatMoneyExact(record.netProfit, true)}`;
        this.elLedger.className = "ledger-ticker pos";
      } else {
        cafeAudio.play("loss", { volume: 0.65 });
        this.elLedger.textContent = `Day ${record.day}: Sold ${record.cupsSold} cups \xB7 Loss ${formatMoneyExact(record.netProfit, true)} (Rainy-Day cushioned!)`;
        this.elLedger.className = "ledger-ticker neg";
      }
      if (this.rainyDayFund < 0) {
        this.bankrupt = true;
        this.won = false;
        this.multiSimRemaining = 0;
        this.finishRun();
        return record;
      }
      if (this.day >= MAX_DAYS) {
        this.won = true;
        this.bankrupt = false;
        this.multiSimRemaining = 0;
        this.finishRun();
        return record;
      }
      this.day += 1;
      const nextEvent = getMarketEventForDay(this.day);
      if (nextEvent.id !== "normal" && !this.shownEvents.has(nextEvent.id)) {
        this.shownEvents.add(nextEvent.id);
        this.multiSimRemaining = 0;
        this.showEventModal(nextEvent.title, nextEvent.description, nextEvent.severity);
      }
      this.syncUI();
      return record;
    }
    showEventModal(title, body, severity) {
      this.elEventTitle.textContent = title;
      this.elEventTitle.className = `modal-title ${severity === "warning" ? "warn" : "win"}`;
      this.elEventBody.textContent = body;
      this.elEventIcon.src = severity === "warning" ? "assets/sprites/fruit_crate.png" : "assets/sprites/smoothie_cup.png";
      this.elEventOverlay.classList.remove("hidden");
      cafeAudio.play(severity === "warning" ? "alert" : "deal", { volume: 0.72 });
    }
    finishRun() {
      this.screen = "gameover";
      const stars = getStarRating(this.cumulativeProfit, this.bankrupt);
      const totalCups = this.history.reduce((sum, r) => sum + r.cupsSold, 0);
      const bestDay = this.history.reduce((best, r) => Math.max(best, r.netProfit), -Infinity);
      if (this.bankrupt) {
        this.elEndTitle.textContent = "Rainy-Day Fund Empty!";
        this.elEndTitle.className = "modal-title warn";
        this.elEndStars.textContent = "\u2606\u2606\u2606";
        this.elEndBody.textContent = `Your kiosk closed on Day ${this.day} after negative margins drained your cushion. Try keeping daily demand to the right of the Break-Even intersection and using Bulk Deals during supply hikes!`;
        cafeAudio.play("loss", { volume: 0.75 });
      } else {
        this.elEndTitle.textContent = "14-Day Cafe Complete!";
        this.elEndTitle.className = "modal-title win";
        this.elEndStars.textContent = "\u2605".repeat(stars) + "\u2606".repeat(3 - stars);
        this.elEndBody.textContent = stars === 3 ? "Master Unit-Economics Entrepreneur! You weathered the supply chain hike and maximized profit margins!" : stars >= 1 ? "Great job steering the kiosk through the supply hike! Can you tune your pricing & bulk deals to reach $950+ profit for 3 stars?" : "You survived all 14 days! Next run, raise your contribution margin and switch to Bulk Deals when demand is high.";
        cafeAudio.play("win", { volume: 0.72 });
      }
      this.elEndProfit.textContent = formatMoneyExact(this.cumulativeProfit, true);
      this.elEndFund.textContent = formatMoneyExact(Math.max(0, this.rainyDayFund));
      this.elEndCups.textContent = `${totalCups}`;
      this.elEndBest.textContent = bestDay > -Infinity ? formatMoneyExact(bestDay, true) : "$0.00";
      this.elEndOverlay.classList.remove("hidden");
      this.syncUI();
    }
    syncUI() {
      const econ = computeEconomics(this.price, this.bulkTier, this.locationId, this.day);
      const event = getMarketEventForDay(this.day);
      const week = this.day <= 7 ? 1 : 2;
      this.elDay.textContent = `Day ${this.day} / ${MAX_DAYS} \xB7 Wk ${week}`;
      this.elEvent.textContent = event.badge;
      this.elEvent.className = `event-pill${event.severity === "warning" ? " warning" : event.severity === "bonus" ? " bonus" : ""}`;
      this.elFund.textContent = formatMoney(this.rainyDayFund);
      this.elFund.className = `hud-metric-val ${this.rainyDayFund < 60 ? "neg" : this.rainyDayFund < 110 ? "warn" : "pos"}`;
      this.elProfit.textContent = formatMoney(this.cumulativeProfit, true);
      this.elProfit.className = `hud-metric-val ${this.cumulativeProfit > 0 ? "pos" : this.cumulativeProfit < 0 ? "neg" : ""}`;
      if (econ.breakEvenCups !== null) {
        this.elFormula.textContent = `BE = $${econ.dailyFixedCost} \xF7 ($${econ.price.toFixed(2)} \u2212 $${econ.variableCostPerCup.toFixed(2)}) = ${Math.ceil(econ.breakEvenCups)} cups`;
      } else {
        this.elFormula.textContent = `BE = Unreachable (Price $${econ.price.toFixed(2)} \u2264 Cost $${econ.variableCostPerCup.toFixed(2)})`;
      }
      this.elGaugeNet.textContent = `${formatMoneyExact(econ.projectedProfit, true)}/day`;
      this.elGaugeNet.className = `gauge-main-num ${econ.projectedProfit >= 0 ? "pos" : "neg"}`;
      const marginLabel = econ.projectedRevenue > 0 ? `Margin ${econ.profitMarginPct >= 0 ? "+" : ""}${econ.profitMarginPct.toFixed(1)}%` : "Margin 0.0%";
      this.elGaugeMargin.textContent = marginLabel;
      const normalized = Math.max(-1, Math.min(1, econ.projectedProfit / 120));
      const pct = 50 + normalized * 46;
      this.elGaugeNeedle.style.left = `${pct.toFixed(1)}%`;
      this.elStatRev.textContent = formatMoney(econ.projectedRevenue);
      this.elStatCost.textContent = formatMoney(econ.projectedTotalCost);
      this.elStatCm.textContent = formatMoneyExact(econ.contributionMargin, true);
      this.elPriceDisplay.textContent = `$${this.price.toFixed(2)}`;
      this.elPriceSlider.value = this.price.toFixed(2);
      this.elDemandReadout.innerHTML = `Elastic Demand: <strong>${econ.projectedDemand} cups/day</strong>`;
      this.elMoodChip.textContent = econ.customerMood;
      this.elMoodChip.className = `mood-chip ${econ.moodTone}`;
      this.elVarCostReadout.textContent = `Var Cost: $${econ.variableCostPerCup.toFixed(2)}/cup`;
      this.elFixedCostReadout.textContent = `Fixed: $${econ.dailyFixedCost}/day`;
      for (const btn of this.tierButtons) {
        btn.classList.toggle("active", btn.dataset.tier === this.bulkTier);
      }
      for (const btn of this.locButtons) {
        btn.classList.toggle("active", btn.dataset.loc === this.locationId);
      }
      this.elBtnRunDay.textContent = `Run Day ${this.day}`;
      const remaining = MAX_DAYS - this.day + 1;
      this.elBtnSimMulti.textContent = remaining >= 3 ? "Sim 3 Days" : `Sim ${remaining}d`;
    }
    pollGamepad(dt) {
      if (this.gpCooldown > 0) {
        this.gpCooldown = Math.max(0, this.gpCooldown - dt);
        return;
      }
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads[0];
      if (!pad) return;
      const btnA = pad.buttons[0]?.pressed;
      const dLeft = pad.buttons[14]?.pressed || (pad.axes[0] ?? 0) < -0.5;
      const dRight = pad.buttons[15]?.pressed || (pad.axes[0] ?? 0) > 0.5;
      const lb = pad.buttons[4]?.pressed;
      const rb = pad.buttons[5]?.pressed;
      if (btnA) {
        this.gpCooldown = 0.28;
        if (this.screen === "title") {
          this.startGame();
        } else if (!this.elEventOverlay.classList.contains("hidden")) {
          this.elEventOverlay.classList.add("hidden");
        } else if (this.screen === "gameover") {
          this.restart();
        } else {
          this.runDay();
        }
        return;
      }
      if (this.screen === "playing" && this.elEventOverlay.classList.contains("hidden")) {
        if (dLeft) {
          this.gpCooldown = 0.14;
          this.setPrice(this.price - PRICE_STEP, true);
        } else if (dRight) {
          this.gpCooldown = 0.14;
          this.setPrice(this.price + PRICE_STEP, true);
        } else if (lb || rb) {
          this.gpCooldown = 0.24;
          const idx = BULK_TIER_ORDER.indexOf(this.bulkTier);
          const nextIdx = (idx + (rb ? 1 : -1) + BULK_TIER_ORDER.length) % BULK_TIER_ORDER.length;
          this.setBulkTier(BULK_TIER_ORDER[nextIdx], true);
        }
      }
    }
    step(dt) {
      if (this.paused) return;
      this.elapsedTime += dt;
      if (this.simSweepTimer > 0) {
        this.simSweepTimer = Math.max(0, this.simSweepTimer - dt);
      }
      if (this.multiSimRemaining > 0 && this.screen === "playing") {
        this.multiSimDelay -= dt;
        if (this.multiSimDelay <= 0) {
          this.multiSimRemaining -= 1;
          this.multiSimDelay = 0.42;
          this.runDay();
        }
      }
      this.pollGamepad(dt);
      const econ = computeEconomics(this.price, this.bulkTier, this.locationId, this.day);
      const event = getMarketEventForDay(this.day);
      const supplyHikeActive = event.id === "supply_hike";
      const simProgressCups = this.simSweepTimer > 0 ? this.simSweepTargetCups * (1 - this.simSweepTimer / 0.6) : null;
      this.graphRenderer.render(
        {
          econ,
          time: this.elapsedTime,
          hoverCups: this.hoverCups,
          simProgressCups,
          supplyHikeActive
        },
        dt
      );
      this.kioskRenderer.render(this.elapsedTime, dt, econ, this.bulkTier, supplyHikeActive);
    }
    loop(nowMs) {
      const dt = Math.min(0.05, Math.max(1e-3, (nowMs - this.lastRafMs) / 1e3));
      this.lastRafMs = nowMs;
      this.step(dt);
      requestAnimationFrame((t) => this.loop(t));
    }
    getStateSnapshot() {
      const econ = computeEconomics(this.price, this.bulkTier, this.locationId, this.day);
      const event = getMarketEventForDay(this.day);
      return {
        screen: this.screen,
        score: Math.round(this.cumulativeProfit),
        lives: Math.max(0, Math.round(this.rainyDayFund)),
        day: this.day,
        maxDays: MAX_DAYS,
        rainyDayFund: this.rainyDayFund,
        cumulativeProfit: this.cumulativeProfit,
        price: this.price,
        bulkTier: this.bulkTier,
        locationId: this.locationId,
        supplyHikeActive: event.id === "supply_hike",
        festivalActive: event.id === "festival",
        breakEvenCups: econ.breakEvenCups !== null ? Math.ceil(econ.breakEvenCups) : null,
        projectedDemand: econ.projectedDemand,
        projectedDailyProfit: econ.projectedProfit,
        profitMarginPct: Math.round(econ.profitMarginPct * 10) / 10,
        won: this.won,
        bankrupt: this.bankrupt,
        player: {
          price: this.price,
          bulkTier: this.bulkTier,
          locationId: this.locationId
        }
      };
    }
    registerWindowHandle() {
      const self = this;
      const handle = {
        get state() {
          return self.getStateSnapshot();
        },
        sim(seconds) {
          const steps = Math.max(1, Math.round(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            self.step(dt);
          }
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
        },
        startGame() {
          self.startGame();
        },
        restart() {
          self.restart();
        },
        runDay() {
          return self.runDay();
        },
        setPrice(p) {
          self.setPrice(p, false);
        },
        setBulkTier(tier) {
          self.setBulkTier(tier, false);
        },
        setLocation(loc) {
          self.setLocation(loc, false);
        }
      };
      window.game = handle;
    }
  };
  async function boot() {
    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch {
      }
    }
    new SmoothieBreakEvenGame();
  }
  void boot();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvZWNvbi50cyIsICIuLi9zcmMvZ3JhcGhSZW5kZXJlci50cyIsICIuLi9zcmMva2lvc2tTY2VuZS50cyIsICIuLi9zcmMvbWFpbi50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCB0eXBlIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG5leHBvcnQgdHlwZSBTZnhLZXkgPSAnY2xpY2snIHwgJ3RpY2snIHwgJ2Nhc2gnIHwgJ2xvc3MnIHwgJ2FsZXJ0JyB8ICdkZWFsJyB8ICd3aW4nO1xuXG5jbGFzcyBDYWZlQXVkaW8ge1xuICBwcml2YXRlIG1hbmFnZXI6IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBsb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5tYW5hZ2VyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjM0LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjY1LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdzbW9vdGhpZV9icmVha2V2ZW5fbXV0ZWQnLFxuICAgICAgZGVmYXVsdFNmeE1pbkdhcE1zOiAzNSxcbiAgICB9KTtcbiAgfVxuXG4gIGFzeW5jIGluaXQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5sb2FkZWQgPSB0cnVlO1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCB0aGlzLm1hbmFnZXIubG9hZCh7XG4gICAgICAgIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fY2FmZS5tcDMnLFxuICAgICAgICBjbGljazogJ2Fzc2V0cy9hdWRpby9zZnhfY2xpY2sud2F2JyxcbiAgICAgICAgdGljazogJ2Fzc2V0cy9hdWRpby9zZnhfdGljay53YXYnLFxuICAgICAgICBjYXNoOiAnYXNzZXRzL2F1ZGlvL3NmeF9jYXNoLndhdicsXG4gICAgICAgIGxvc3M6ICdhc3NldHMvYXVkaW8vc2Z4X2xvc3Mud2F2JyxcbiAgICAgICAgYWxlcnQ6ICdhc3NldHMvYXVkaW8vc2Z4X2FsZXJ0LndhdicsXG4gICAgICAgIGRlYWw6ICdhc3NldHMvYXVkaW8vc2Z4X2RlYWwud2F2JyxcbiAgICAgICAgd2luOiAnYXNzZXRzL2F1ZGlvL3NmeF93aW4ud2F2JyxcbiAgICAgIH0pO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gQXVkaW8gZmFpbHVyZSBtdXN0IG5ldmVyIGJsb2NrIGdhbWVwbGF5XG4gICAgfVxuICB9XG5cbiAgdW5sb2NrQW5kU3RhcnRCZ20oKTogdm9pZCB7XG4gICAgdGhpcy5tYW5hZ2VyLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHtcbiAgICAgIHZvaWQgdGhpcy5pbml0KCkudGhlbigoKSA9PiB7XG4gICAgICAgIGlmICghdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgICAgICB0aGlzLm1hbmFnZXIucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMzQsIGZhZGVNczogNjAwIH0pO1xuICAgICAgICB9XG4gICAgICB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKCF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLm1hbmFnZXIucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMzQsIGZhZGVNczogNjAwIH0pO1xuICAgIH1cbiAgfVxuXG4gIHBsYXkoa2V5OiBTZnhLZXksIG9wdHM/OiB7IHZvbHVtZT86IG51bWJlcjsgcmF0ZT86IG51bWJlcjsgaml0dGVyPzogbnVtYmVyIH0pOiB2b2lkIHtcbiAgICB0aGlzLm1hbmFnZXIudW5sb2NrKCk7XG4gICAgdGhpcy5tYW5hZ2VyLnBsYXlTZngoa2V5LCBvcHRzKTtcbiAgfVxuXG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgdGhpcy5tYW5hZ2VyLnVubG9jaygpO1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5tYW5hZ2VyLnRvZ2dsZU11dGUoKTtcbiAgICBpZiAoIW11dGVkICYmICF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB9XG4gICAgcmV0dXJuIG11dGVkO1xuICB9XG5cbiAgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKTtcbiAgfVxufVxuXG5leHBvcnQgY29uc3QgY2FmZUF1ZGlvID0gbmV3IENhZmVBdWRpbygpO1xuIiwgImltcG9ydCB0eXBlIHtcbiAgQnVsa1RpZXJDb25maWcsXG4gIEJ1bGtUaWVySWQsXG4gIERheVJlY29yZCxcbiAgRWNvbm9taWNzU25hcHNob3QsXG4gIExvY2F0aW9uQ29uZmlnLFxuICBMb2NhdGlvbklkLFxuICBNYXJrZXRFdmVudCxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBNQVhfREFZUyA9IDE0O1xuZXhwb3J0IGNvbnN0IFNUQVJUSU5HX1JBSU5ZX0RBWV9GVU5EID0gMTUwO1xuZXhwb3J0IGNvbnN0IEJBU0VfVkFSSUFCTEVfQ09TVCA9IDIuMjA7XG5leHBvcnQgY29uc3QgTUlOX1BSSUNFID0gMi4wO1xuZXhwb3J0IGNvbnN0IE1BWF9QUklDRSA9IDEwLjA7XG5leHBvcnQgY29uc3QgUFJJQ0VfU1RFUCA9IDAuMjU7XG5leHBvcnQgY29uc3QgR1JBUEhfTUFYX0NVUFMgPSAxMjA7XG5leHBvcnQgY29uc3QgR1JBUEhfTUFYX0RPTExBUlMgPSA3MDA7XG5cbmV4cG9ydCBjb25zdCBCVUxLX1RJRVJTOiBSZWNvcmQ8QnVsa1RpZXJJZCwgQnVsa1RpZXJDb25maWc+ID0ge1xuICBzdGFuZGFyZDoge1xuICAgIGlkOiAnc3RhbmRhcmQnLFxuICAgIG5hbWU6ICdMb2NhbCBNYXJrZXQnLFxuICAgIHNob3J0TmFtZTogJ1N0YW5kYXJkJyxcbiAgICBkYWlseUZpeGVkRmVlOiAwLFxuICAgIHZhckNvc3RTYXZpbmdzOiAwLFxuICAgIHRhZ2xpbmU6ICckMC9kYXkgXHUwMEI3IEJhc2UgZnJ1aXQgY29zdCcsXG4gIH0sXG4gIGNyYXRlOiB7XG4gICAgaWQ6ICdjcmF0ZScsXG4gICAgbmFtZTogJ0NyYXRlIERlYWwnLFxuICAgIHNob3J0TmFtZTogJ0NyYXRlIERlYWwnLFxuICAgIGRhaWx5Rml4ZWRGZWU6IDE0LFxuICAgIHZhckNvc3RTYXZpbmdzOiAwLjUwLFxuICAgIHRhZ2xpbmU6ICcrJDE0L2RheSBcdTAwQjcgU2F2ZSAkMC41MC9jdXAnLFxuICB9LFxuICBjb29wOiB7XG4gICAgaWQ6ICdjb29wJyxcbiAgICBuYW1lOiAnQ28tb3AgQnVsaycsXG4gICAgc2hvcnROYW1lOiAnQ28tb3AgQnVsaycsXG4gICAgZGFpbHlGaXhlZEZlZTogMzIsXG4gICAgdmFyQ29zdFNhdmluZ3M6IDEuMDUsXG4gICAgdGFnbGluZTogJyskMzIvZGF5IFx1MDBCNyBTYXZlICQxLjA1L2N1cCcsXG4gIH0sXG59O1xuXG5leHBvcnQgY29uc3QgQlVMS19USUVSX09SREVSOiBCdWxrVGllcklkW10gPSBbJ3N0YW5kYXJkJywgJ2NyYXRlJywgJ2Nvb3AnXTtcblxuZXhwb3J0IGNvbnN0IExPQ0FUSU9OUzogUmVjb3JkPExvY2F0aW9uSWQsIExvY2F0aW9uQ29uZmlnPiA9IHtcbiAgc2lkZXdhbGs6IHtcbiAgICBpZDogJ3NpZGV3YWxrJyxcbiAgICBuYW1lOiAnU2lkZXdhbGsgUG9wLVVwJyxcbiAgICBtb250aGx5UmVudDogMjcwMCxcbiAgICBkYWlseVJlbnQ6IDkwLFxuICAgIGRlbWFuZE11bHRpcGxpZXI6IDEuMCxcbiAgICB0YWdsaW5lOiAnJDIsNzAwL21vICgkOTAvZGF5KSBcdTAwQjcgMS4wXHUwMEQ3IHRyYWZmaWMnLFxuICB9LFxuICBwYXJrOiB7XG4gICAgaWQ6ICdwYXJrJyxcbiAgICBuYW1lOiAnUGFyayBDb3JuZXInLFxuICAgIG1vbnRobHlSZW50OiA0MDUwLFxuICAgIGRhaWx5UmVudDogMTM1LFxuICAgIGRlbWFuZE11bHRpcGxpZXI6IDEuMzUsXG4gICAgdGFnbGluZTogJyQ0LDA1MC9tbyAoJDEzNS9kYXkpIFx1MDBCNyAxLjM1XHUwMEQ3IHRyYWZmaWMnLFxuICB9LFxufTtcblxuZXhwb3J0IGNvbnN0IExPQ0FUSU9OX09SREVSOiBMb2NhdGlvbklkW10gPSBbJ3NpZGV3YWxrJywgJ3BhcmsnXTtcblxuZXhwb3J0IGZ1bmN0aW9uIGdldE1hcmtldEV2ZW50Rm9yRGF5KGRheTogbnVtYmVyKTogTWFya2V0RXZlbnQge1xuICBpZiAoZGF5ID49IDYgJiYgZGF5IDw9IDEwKSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIGlkOiAnc3VwcGx5X2hpa2UnLFxuICAgICAgdGl0bGU6ICdTdXBwbHkgQ2hhaW4gSGlrZSEnLFxuICAgICAgYmFkZ2U6ICdGcnVpdCBIaWtlICskMS4zNS9jdXAnLFxuICAgICAgZGVzY3JpcHRpb246XG4gICAgICAgICdBIHJlZ2lvbmFsIGJlcnJ5ICYgbWFuZ28gc2hvcnRhZ2UganVzdCBzcGlrZWQgaW5ncmVkaWVudCBjb3N0cyBieSArJDEuMzUgcGVyIGN1cCEgV2F0Y2ggdGhlIFRvdGFsIENvc3QgbGluZSB0aWx0IHVwXHUyMDE0cmFpc2UgcHJpY2UsIG5lZ290aWF0ZSBhIEJ1bGsgRGVhbCwgb3IgbGVhbiBvbiB5b3VyIFJhaW55LURheSBGdW5kLicsXG4gICAgICB2YXJDb3N0RGVsdGE6IDEuMzUsXG4gICAgICBkZW1hbmRNdWx0aXBsaWVyOiAxLjAsXG4gICAgICBzZXZlcml0eTogJ3dhcm5pbmcnLFxuICAgIH07XG4gIH1cbiAgaWYgKGRheSA+PSAxMSkge1xuICAgIHJldHVybiB7XG4gICAgICBpZDogJ2Zlc3RpdmFsJyxcbiAgICAgIHRpdGxlOiAnU3VubnkgU3RyZWV0IEZlc3RpdmFsIScsXG4gICAgICBiYWRnZTogJ0Zlc3RpdmFsICsyNSUgQ3Jvd2QnLFxuICAgICAgZGVzY3JpcHRpb246XG4gICAgICAgICdGb290IHRyYWZmaWMganVtcHMgKzI1JSBmb3IgdGhlIG5laWdoYm9yaG9vZCBmZXN0aXZhbCEgRnJ1aXQgY29zdHMgZWFzZWQgc2xpZ2h0bHkgKCskMC43MC9jdXApLiBUdW5lIHlvdXIgcHJpY2UgJiBidWxrIHRpZXIgdG8gZmluaXNoIFdlZWsgMiBzdHJvbmchJyxcbiAgICAgIHZhckNvc3REZWx0YTogMC43MCxcbiAgICAgIGRlbWFuZE11bHRpcGxpZXI6IDEuMjUsXG4gICAgICBzZXZlcml0eTogJ2JvbnVzJyxcbiAgICB9O1xuICB9XG4gIHJldHVybiB7XG4gICAgaWQ6ICdub3JtYWwnLFxuICAgIHRpdGxlOiAnU3VubnkgTmVpZ2hib3Job29kIE1hcmtldCcsXG4gICAgYmFkZ2U6ICdOb3JtYWwgTWFya2V0JyxcbiAgICBkZXNjcmlwdGlvbjpcbiAgICAgICdTdGVhZHkgbmVpZ2hib3Job29kIGZvb3QgdHJhZmZpYyBhbmQgc3RhbmRhcmQgd2hvbGVzYWxlIGZydWl0IHByaWNlcy4gRmluZCB5b3VyIGJyZWFrLWV2ZW4gcG9pbnQgYW5kIGJ1aWxkIHVwIHlvdXIgUmFpbnktRGF5IEZ1bmQhJyxcbiAgICB2YXJDb3N0RGVsdGE6IDAsXG4gICAgZGVtYW5kTXVsdGlwbGllcjogMS4wLFxuICAgIHNldmVyaXR5OiAnaW5mbycsXG4gIH07XG59XG5cbi8qKlxuICogRWxhc3RpYyBjdXN0b21lciBkZW1hbmQgY3VydmU6XG4gKiBMb3dlciBwcmljZXMgZHJhdyBiaWcgY3Jvd2RzOyBoaWdoZXIgcHJpY2VzIHNoYXJwbHkgcmVkdWNlIGRhaWx5IGN1cHMgc29sZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXB1dGVQcm9qZWN0ZWREZW1hbmQoXG4gIHByaWNlOiBudW1iZXIsXG4gIGxvY2F0aW9uSWQ6IExvY2F0aW9uSWQsXG4gIGV2ZW50OiBNYXJrZXRFdmVudFxuKTogbnVtYmVyIHtcbiAgY29uc3QgbG9jID0gTE9DQVRJT05TW2xvY2F0aW9uSWRdO1xuICBjb25zdCBoaWdoUHJpY2VQZW5hbHR5ID0gcHJpY2UgPiA1LjUgPyAyLjIgKiBNYXRoLnBvdyhwcmljZSAtIDUuNSwgMikgOiAwO1xuICBjb25zdCBiYXNlQ3VwcyA9IE1hdGgubWF4KDAsIDEwOCAtIDExLjIgKiBwcmljZSAtIGhpZ2hQcmljZVBlbmFsdHkpO1xuICBjb25zdCBzY2FsZWQgPSBNYXRoLnJvdW5kKGJhc2VDdXBzICogbG9jLmRlbWFuZE11bHRpcGxpZXIgKiBldmVudC5kZW1hbmRNdWx0aXBsaWVyKTtcbiAgcmV0dXJuIE1hdGgubWF4KDAsIE1hdGgubWluKEdSQVBIX01BWF9DVVBTLCBzY2FsZWQpKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldEN1c3RvbWVyTW9vZChwcmljZTogbnVtYmVyLCBkZW1hbmQ6IG51bWJlcik6IHtcbiAgbGFiZWw6IHN0cmluZztcbiAgdG9uZTogJ2hvdCcgfCAnZ29vZCcgfCAnd2FybicgfCAnY29sZCc7XG59IHtcbiAgaWYgKGRlbWFuZCA8PSA2KSB7XG4gICAgcmV0dXJuIHsgbGFiZWw6ICdQcmljZWQgT3V0IScsIHRvbmU6ICdjb2xkJyB9O1xuICB9XG4gIGlmIChwcmljZSA8PSAzLjI1KSB7XG4gICAgcmV0dXJuIHsgbGFiZWw6ICdCYXJnYWluIFJ1c2ghJywgdG9uZTogJ2hvdCcgfTtcbiAgfVxuICBpZiAocHJpY2UgPD0gNS41KSB7XG4gICAgcmV0dXJuIHsgbGFiZWw6ICdIYXBweSBDcm93ZCcsIHRvbmU6ICdnb29kJyB9O1xuICB9XG4gIGlmIChwcmljZSA8PSA3LjApIHtcbiAgICByZXR1cm4geyBsYWJlbDogJ1NlbGVjdGl2ZSBCdXllcnMnLCB0b25lOiAnd2FybicgfTtcbiAgfVxuICByZXR1cm4geyBsYWJlbDogJ1RvbyBTdGVlcCEnLCB0b25lOiAnY29sZCcgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNvbXB1dGVFY29ub21pY3MoXG4gIHByaWNlOiBudW1iZXIsXG4gIGJ1bGtUaWVyOiBCdWxrVGllcklkLFxuICBsb2NhdGlvbklkOiBMb2NhdGlvbklkLFxuICBkYXk6IG51bWJlclxuKTogRWNvbm9taWNzU25hcHNob3Qge1xuICBjb25zdCB0aWVyID0gQlVMS19USUVSU1tidWxrVGllcl07XG4gIGNvbnN0IGxvYyA9IExPQ0FUSU9OU1tsb2NhdGlvbklkXTtcbiAgY29uc3QgZXZlbnQgPSBnZXRNYXJrZXRFdmVudEZvckRheShkYXkpO1xuXG4gIGNvbnN0IHZhcmlhYmxlQ29zdFBlckN1cCA9IHJvdW5kQ2VudHMoXG4gICAgTWF0aC5tYXgoMC41LCBCQVNFX1ZBUklBQkxFX0NPU1QgKyBldmVudC52YXJDb3N0RGVsdGEgLSB0aWVyLnZhckNvc3RTYXZpbmdzKVxuICApO1xuICBjb25zdCBkYWlseUZpeGVkQ29zdCA9IHJvdW5kQ2VudHMobG9jLmRhaWx5UmVudCArIHRpZXIuZGFpbHlGaXhlZEZlZSk7XG4gIGNvbnN0IGNvbnRyaWJ1dGlvbk1hcmdpbiA9IHJvdW5kQ2VudHMocHJpY2UgLSB2YXJpYWJsZUNvc3RQZXJDdXApO1xuXG4gIGxldCBicmVha0V2ZW5DdXBzOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJyZWFrRXZlbkRvbGxhcnM6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBpZiAoY29udHJpYnV0aW9uTWFyZ2luID4gMC4wMDEpIHtcbiAgICBicmVha0V2ZW5DdXBzID0gZGFpbHlGaXhlZENvc3QgLyBjb250cmlidXRpb25NYXJnaW47XG4gICAgYnJlYWtFdmVuRG9sbGFycyA9IGJyZWFrRXZlbkN1cHMgKiBwcmljZTtcbiAgfVxuXG4gIGNvbnN0IHByb2plY3RlZERlbWFuZCA9IGNvbXB1dGVQcm9qZWN0ZWREZW1hbmQocHJpY2UsIGxvY2F0aW9uSWQsIGV2ZW50KTtcbiAgY29uc3QgcHJvamVjdGVkUmV2ZW51ZSA9IHJvdW5kQ2VudHMocHJpY2UgKiBwcm9qZWN0ZWREZW1hbmQpO1xuICBjb25zdCBwcm9qZWN0ZWRUb3RhbENvc3QgPSByb3VuZENlbnRzKGRhaWx5Rml4ZWRDb3N0ICsgdmFyaWFibGVDb3N0UGVyQ3VwICogcHJvamVjdGVkRGVtYW5kKTtcbiAgY29uc3QgcHJvamVjdGVkUHJvZml0ID0gcm91bmRDZW50cyhwcm9qZWN0ZWRSZXZlbnVlIC0gcHJvamVjdGVkVG90YWxDb3N0KTtcbiAgY29uc3QgcHJvZml0TWFyZ2luUGN0ID1cbiAgICBwcm9qZWN0ZWRSZXZlbnVlID4gMCA/IChwcm9qZWN0ZWRQcm9maXQgLyBwcm9qZWN0ZWRSZXZlbnVlKSAqIDEwMCA6IC0xMDA7XG5cbiAgY29uc3QgbW9vZCA9IGdldEN1c3RvbWVyTW9vZChwcmljZSwgcHJvamVjdGVkRGVtYW5kKTtcblxuICByZXR1cm4ge1xuICAgIHByaWNlLFxuICAgIGJhc2VWYXJDb3N0OiBCQVNFX1ZBUklBQkxFX0NPU1QsXG4gICAgZXZlbnRWYXJDb3N0RGVsdGE6IGV2ZW50LnZhckNvc3REZWx0YSxcbiAgICBidWxrU2F2aW5nczogdGllci52YXJDb3N0U2F2aW5ncyxcbiAgICB2YXJpYWJsZUNvc3RQZXJDdXAsXG4gICAgZGFpbHlSZW50OiBsb2MuZGFpbHlSZW50LFxuICAgIG1vbnRobHlSZW50OiBsb2MubW9udGhseVJlbnQsXG4gICAgYnVsa0ZpeGVkRmVlOiB0aWVyLmRhaWx5Rml4ZWRGZWUsXG4gICAgZGFpbHlGaXhlZENvc3QsXG4gICAgY29udHJpYnV0aW9uTWFyZ2luLFxuICAgIGJyZWFrRXZlbkN1cHMsXG4gICAgYnJlYWtFdmVuRG9sbGFycyxcbiAgICBwcm9qZWN0ZWREZW1hbmQsXG4gICAgcHJvamVjdGVkUmV2ZW51ZSxcbiAgICBwcm9qZWN0ZWRUb3RhbENvc3QsXG4gICAgcHJvamVjdGVkUHJvZml0LFxuICAgIHByb2ZpdE1hcmdpblBjdCxcbiAgICBjdXN0b21lck1vb2Q6IG1vb2QubGFiZWwsXG4gICAgbW9vZFRvbmU6IG1vb2QudG9uZSxcbiAgfTtcbn1cblxuLyoqXG4gKiBEZXRlcm1pbmlzdGljIG1pbGQgZGFpbHkgZm9vdC10cmFmZmljIHZhcmlhbmNlICgrLy0gMiBjdXBzKSBzbyBlYWNoIGRheSBmZWVscyBhbGl2ZVxuICogd2hpbGUgcmVtYWluaW5nIHByZWRpY3RhYmxlIGFuZCByZXByb2R1Y2libGUgZm9yIHRlc3RpbmcuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzaW11bGF0ZURheU91dGNvbWUoXG4gIGRheTogbnVtYmVyLFxuICBwcmljZTogbnVtYmVyLFxuICBidWxrVGllcjogQnVsa1RpZXJJZCxcbiAgbG9jYXRpb25JZDogTG9jYXRpb25JZCxcbiAgY3VycmVudFJhaW55RGF5RnVuZDogbnVtYmVyXG4pOiBEYXlSZWNvcmQge1xuICBjb25zdCBlY29uID0gY29tcHV0ZUVjb25vbWljcyhwcmljZSwgYnVsa1RpZXIsIGxvY2F0aW9uSWQsIGRheSk7XG4gIGNvbnN0IGV2ZW50ID0gZ2V0TWFya2V0RXZlbnRGb3JEYXkoZGF5KTtcblxuICAvLyBTbWFsbCBkZXRlcm1pbmlzdGljIHdhdmUgKC0yLi4rMiBjdXBzKSB3aGVuIGRlbWFuZCA+IDRcbiAgY29uc3Qgaml0dGVyUGF0dGVybiA9IFswLCAxLCAtMSwgMiwgLTEsIDAsIC0yLCAxLCAwLCAyLCAxLCAtMSwgMiwgMV07XG4gIGNvbnN0IGppdHRlciA9IGVjb24ucHJvamVjdGVkRGVtYW5kID4gNCA/IGppdHRlclBhdHRlcm5bKGRheSAtIDEpICUgaml0dGVyUGF0dGVybi5sZW5ndGhdIDogMDtcbiAgY29uc3QgY3Vwc1NvbGQgPSBNYXRoLm1heCgwLCBNYXRoLm1pbihHUkFQSF9NQVhfQ1VQUywgZWNvbi5wcm9qZWN0ZWREZW1hbmQgKyBqaXR0ZXIpKTtcblxuICBjb25zdCByZXZlbnVlID0gcm91bmRDZW50cyhwcmljZSAqIGN1cHNTb2xkKTtcbiAgY29uc3QgdmFyaWFibGVDb3N0ID0gcm91bmRDZW50cyhlY29uLnZhcmlhYmxlQ29zdFBlckN1cCAqIGN1cHNTb2xkKTtcbiAgY29uc3QgdG90YWxDb3N0ID0gcm91bmRDZW50cyhlY29uLmRhaWx5Rml4ZWRDb3N0ICsgdmFyaWFibGVDb3N0KTtcbiAgY29uc3QgbmV0UHJvZml0ID0gcm91bmRDZW50cyhyZXZlbnVlIC0gdG90YWxDb3N0KTtcbiAgY29uc3QgcmFpbnlEYXlBZnRlciA9IHJvdW5kQ2VudHMoY3VycmVudFJhaW55RGF5RnVuZCArIG5ldFByb2ZpdCk7XG5cbiAgcmV0dXJuIHtcbiAgICBkYXksXG4gICAgcHJpY2UsXG4gICAgYnVsa1RpZXIsXG4gICAgbG9jYXRpb25JZCxcbiAgICBldmVudElkOiBldmVudC5pZCxcbiAgICBjdXBzU29sZCxcbiAgICByZXZlbnVlLFxuICAgIGZpeGVkQ29zdDogZWNvbi5kYWlseUZpeGVkQ29zdCxcbiAgICB2YXJpYWJsZUNvc3QsXG4gICAgdG90YWxDb3N0LFxuICAgIG5ldFByb2ZpdCxcbiAgICByYWlueURheUFmdGVyLFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcm91bmRDZW50cyh2YWw6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBNYXRoLnJvdW5kKHZhbCAqIDEwMCkgLyAxMDA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXRNb25leSh2YWw6IG51bWJlciwgc2hvd1NpZ24gPSBmYWxzZSk6IHN0cmluZyB7XG4gIGNvbnN0IGFicyA9IE1hdGguYWJzKHZhbCk7XG4gIGNvbnN0IGZvcm1hdHRlZCA9IGFicyA+PSAxMDAwXG4gICAgPyBhYnMudG9Mb2NhbGVTdHJpbmcoJ2VuLVVTJywgeyBtaW5pbXVtRnJhY3Rpb25EaWdpdHM6IDAsIG1heGltdW1GcmFjdGlvbkRpZ2l0czogMCB9KVxuICAgIDogYWJzICUgMSA9PT0gMFxuICAgICAgPyBhYnMudG9GaXhlZCgwKVxuICAgICAgOiBhYnMudG9GaXhlZCgyKTtcbiAgaWYgKHZhbCA8IC0wLjAwNSkgcmV0dXJuIGAtJCR7Zm9ybWF0dGVkfWA7XG4gIGlmIChzaG93U2lnbiAmJiB2YWwgPiAwLjAwNSkgcmV0dXJuIGArJCR7Zm9ybWF0dGVkfWA7XG4gIHJldHVybiBgJCR7Zm9ybWF0dGVkfWA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXRNb25leUV4YWN0KHZhbDogbnVtYmVyLCBzaG93U2lnbiA9IGZhbHNlKTogc3RyaW5nIHtcbiAgY29uc3QgYWJzID0gTWF0aC5hYnModmFsKS50b0ZpeGVkKDIpO1xuICBpZiAodmFsIDwgLTAuMDA1KSByZXR1cm4gYC0kJHthYnN9YDtcbiAgaWYgKHNob3dTaWduICYmIHZhbCA+IDAuMDA1KSByZXR1cm4gYCskJHthYnN9YDtcbiAgcmV0dXJuIGAkJHthYnN9YDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFN0YXJSYXRpbmcoY3VtdWxhdGl2ZVByb2ZpdDogbnVtYmVyLCBiYW5rcnVwdDogYm9vbGVhbik6IG51bWJlciB7XG4gIGlmIChiYW5rcnVwdCB8fCBjdW11bGF0aXZlUHJvZml0IDwgMjAwKSByZXR1cm4gMDtcbiAgaWYgKGN1bXVsYXRpdmVQcm9maXQgPj0gOTUwKSByZXR1cm4gMztcbiAgaWYgKGN1bXVsYXRpdmVQcm9maXQgPj0gNjAwKSByZXR1cm4gMjtcbiAgcmV0dXJuIDE7XG59XG4iLCAiaW1wb3J0IHsgR1JBUEhfTUFYX0NVUFMsIEdSQVBIX01BWF9ET0xMQVJTLCBmb3JtYXRNb25leSB9IGZyb20gJy4vZWNvbic7XG5pbXBvcnQgdHlwZSB7IEVjb25vbWljc1NuYXBzaG90IH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgR3JhcGhSZW5kZXJPcHRpb25zIHtcbiAgZWNvbjogRWNvbm9taWNzU25hcHNob3Q7XG4gIHRpbWU6IG51bWJlcjtcbiAgaG92ZXJDdXBzOiBudW1iZXIgfCBudWxsO1xuICBzaW1Qcm9ncmVzc0N1cHM6IG51bWJlciB8IG51bGw7IC8vIEFuaW1hdGVkIGN1cHMgc29sZCBzd2VlcCBkdXJpbmcgZGF5IHJ1blxuICBzdXBwbHlIaWtlQWN0aXZlOiBib29sZWFuO1xufVxuXG5jb25zdCBDT0xPUlMgPSB7XG4gIGJnUGFwZXI6ICcjRkZGQkYyJyxcbiAgZ3JpZExpbmU6ICdyZ2JhKDkyLCA2MSwgNDYsIDAuMTEpJyxcbiAgYXhpc0xpbmU6ICcjNUMzRDJFJyxcbiAgYXhpc1RleHQ6ICcjNkI0QzNCJyxcbiAgcmV2ZW51ZTogJyMxQjlBNjcnLFxuICByZXZlbnVlR2xvdzogJ3JnYmEoMjcsIDE1NCwgMTAzLCAwLjI1KScsXG4gIHRvdGFsQ29zdDogJyNENjRENDUnLFxuICB0b3RhbENvc3RIaWtlOiAnI0M0MkUyOCcsXG4gIGZpeGVkQ29zdDogJ3JnYmEoMTM4LCA5MiwgNjgsIDAuNDUpJyxcbiAgbG9zc0ZpbGw6ICdyZ2JhKDIxNCwgNzcsIDY5LCAwLjEzKScsXG4gIHByb2ZpdEZpbGw6ICdyZ2JhKDI3LCAxNTQsIDEwMywgMC4xNiknLFxuICBicmVha0V2ZW5Hb2xkOiAnI0Y0QTYyMycsXG4gIGJyZWFrRXZlblN0cm9rZTogJyMzRTI3MjMnLFxuICBkZW1hbmRNYXJrZXI6ICcjMkI1Qjg0JyxcbiAgcGlsbEJnOiAnIzJGMjAxQScsXG4gIHBpbGxUZXh0OiAnI0ZGRkJGMicsXG59O1xuXG5leHBvcnQgY2xhc3MgQnJlYWtFdmVuR3JhcGhSZW5kZXJlciB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSB3aWR0aCA9IDYwMDtcbiAgcHJpdmF0ZSBoZWlnaHQgPSAzNjA7XG4gIHByaXZhdGUgZHByID0gMTtcblxuICAvLyBQbG90IGFyZWEgYm91bmRzIGluIENTUyBwaXhlbHNcbiAgcHVibGljIHBsb3RMZWZ0ID0gNTY7XG4gIHB1YmxpYyBwbG90UmlnaHQgPSA1ODA7XG4gIHB1YmxpYyBwbG90VG9wID0gMjg7XG4gIHB1YmxpYyBwbG90Qm90dG9tID0gMzE0O1xuXG4gIC8vIFNtb290aGVkIGFuaW1hdGVkIHZhbHVlcyBmb3Igc2F0aXNmeWluZyBsaXZlIGN1cnZlIG1vdGlvblxuICBwcml2YXRlIGFuaW1QcmljZSA9IDUuMDtcbiAgcHJpdmF0ZSBhbmltRml4ZWQgPSA5MDtcbiAgcHJpdmF0ZSBhbmltVmFyID0gMi4yO1xuICBwcml2YXRlIGFuaW1EZW1hbmQgPSA1MjtcbiAgcHJpdmF0ZSBpbml0aWFsaXplZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCdDb3VsZCBub3QgaW5pdGlhbGl6ZSAyRCBjb250ZXh0IGZvciBCcmVha0V2ZW5HcmFwaCcpO1xuICAgIHRoaXMuY3R4ID0gY3R4O1xuICB9XG5cbiAgcmVzaXplKCk6IHZvaWQge1xuICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBpZiAocmVjdC53aWR0aCA8PSAwIHx8IHJlY3QuaGVpZ2h0IDw9IDApIHJldHVybjtcbiAgICB0aGlzLmRwciA9IE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpO1xuICAgIHRoaXMud2lkdGggPSByZWN0LndpZHRoO1xuICAgIHRoaXMuaGVpZ2h0ID0gcmVjdC5oZWlnaHQ7XG4gICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLnJvdW5kKHJlY3Qud2lkdGggKiB0aGlzLmRwcik7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5yb3VuZChyZWN0LmhlaWdodCAqIHRoaXMuZHByKTtcblxuICAgIGNvbnN0IGNvbXBhY3QgPSB0aGlzLndpZHRoIDwgNDQwIHx8IHRoaXMuaGVpZ2h0IDwgMjMwO1xuICAgIHRoaXMucGxvdExlZnQgPSBjb21wYWN0ID8gNDQgOiA1NjtcbiAgICB0aGlzLnBsb3RSaWdodCA9IHRoaXMud2lkdGggLSAoY29tcGFjdCA/IDE0IDogMjIpO1xuICAgIHRoaXMucGxvdFRvcCA9IGNvbXBhY3QgPyAyMiA6IDI4O1xuICAgIHRoaXMucGxvdEJvdHRvbSA9IHRoaXMuaGVpZ2h0IC0gKGNvbXBhY3QgPyAzMiA6IDQwKTtcbiAgfVxuXG4gIGNsaWVudFRvQ3VwcyhjbGllbnRYOiBudW1iZXIsIGNsaWVudFk6IG51bWJlcik6IG51bWJlciB8IG51bGwge1xuICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCB4ID0gY2xpZW50WCAtIHJlY3QubGVmdDtcbiAgICBjb25zdCB5ID0gY2xpZW50WSAtIHJlY3QudG9wO1xuICAgIGlmIChcbiAgICAgIHggPCB0aGlzLnBsb3RMZWZ0IC0gNiB8fFxuICAgICAgeCA+IHRoaXMucGxvdFJpZ2h0ICsgNiB8fFxuICAgICAgeSA8IHRoaXMucGxvdFRvcCAtIDYgfHxcbiAgICAgIHkgPiB0aGlzLnBsb3RCb3R0b20gKyA2XG4gICAgKSB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3QgdCA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsICh4IC0gdGhpcy5wbG90TGVmdCkgLyBNYXRoLm1heCgxLCB0aGlzLnBsb3RSaWdodCAtIHRoaXMucGxvdExlZnQpKSk7XG4gICAgcmV0dXJuIE1hdGgucm91bmQodCAqIEdSQVBIX01BWF9DVVBTKTtcbiAgfVxuXG4gIHByaXZhdGUgeEZvckN1cHMoY3VwczogbnVtYmVyKTogbnVtYmVyIHtcbiAgICBjb25zdCBjbGFtcGVkID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oR1JBUEhfTUFYX0NVUFMsIGN1cHMpKTtcbiAgICByZXR1cm4gdGhpcy5wbG90TGVmdCArIChjbGFtcGVkIC8gR1JBUEhfTUFYX0NVUFMpICogKHRoaXMucGxvdFJpZ2h0IC0gdGhpcy5wbG90TGVmdCk7XG4gIH1cblxuICBwcml2YXRlIHlGb3JEb2xsYXJzKGRvbGxhcnM6IG51bWJlcik6IG51bWJlciB7XG4gICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWF4KDAsIE1hdGgubWluKEdSQVBIX01BWF9ET0xMQVJTLCBkb2xsYXJzKSk7XG4gICAgcmV0dXJuIHRoaXMucGxvdEJvdHRvbSAtIChjbGFtcGVkIC8gR1JBUEhfTUFYX0RPTExBUlMpICogKHRoaXMucGxvdEJvdHRvbSAtIHRoaXMucGxvdFRvcCk7XG4gIH1cblxuICByZW5kZXIob3B0czogR3JhcGhSZW5kZXJPcHRpb25zLCBkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgeyBlY29uLCB0aW1lLCBob3ZlckN1cHMsIHNpbVByb2dyZXNzQ3Vwcywgc3VwcGx5SGlrZUFjdGl2ZSB9ID0gb3B0cztcblxuICAgIGlmICghdGhpcy5pbml0aWFsaXplZCkge1xuICAgICAgdGhpcy5hbmltUHJpY2UgPSBlY29uLnByaWNlO1xuICAgICAgdGhpcy5hbmltRml4ZWQgPSBlY29uLmRhaWx5Rml4ZWRDb3N0O1xuICAgICAgdGhpcy5hbmltVmFyID0gZWNvbi52YXJpYWJsZUNvc3RQZXJDdXA7XG4gICAgICB0aGlzLmFuaW1EZW1hbmQgPSBlY29uLnByb2plY3RlZERlbWFuZDtcbiAgICAgIHRoaXMuaW5pdGlhbGl6ZWQgPSB0cnVlO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zdCBrID0gTWF0aC5taW4oMSwgZHQgKiAxNCk7XG4gICAgICB0aGlzLmFuaW1QcmljZSArPSAoZWNvbi5wcmljZSAtIHRoaXMuYW5pbVByaWNlKSAqIGs7XG4gICAgICB0aGlzLmFuaW1GaXhlZCArPSAoZWNvbi5kYWlseUZpeGVkQ29zdCAtIHRoaXMuYW5pbUZpeGVkKSAqIGs7XG4gICAgICB0aGlzLmFuaW1WYXIgKz0gKGVjb24udmFyaWFibGVDb3N0UGVyQ3VwIC0gdGhpcy5hbmltVmFyKSAqIGs7XG4gICAgICB0aGlzLmFuaW1EZW1hbmQgKz0gKGVjb24ucHJvamVjdGVkRGVtYW5kIC0gdGhpcy5hbmltRGVtYW5kKSAqIGs7XG4gICAgfVxuXG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc2NhbGUodGhpcy5kcHIsIHRoaXMuZHByKTtcblxuICAgIC8vIFdhcm0gY3JlYW0gcGFwZXIgYmFja2dyb3VuZFxuICAgIGN0eC5maWxsU3R5bGUgPSBDT0xPUlMuYmdQYXBlcjtcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdGhpcy53aWR0aCwgdGhpcy5oZWlnaHQpO1xuXG4gICAgY29uc3QgY29tcGFjdCA9IHRoaXMud2lkdGggPCA0NDAgfHwgdGhpcy5oZWlnaHQgPCAyMzA7XG4gICAgY29uc3QgcGxvdFcgPSB0aGlzLnBsb3RSaWdodCAtIHRoaXMucGxvdExlZnQ7XG4gICAgY29uc3QgcGxvdEggPSB0aGlzLnBsb3RCb3R0b20gLSB0aGlzLnBsb3RUb3A7XG5cbiAgICAvLyAxLiBTdWJ0bGUgZ3JhcGggcGFwZXIgZ3JpZFxuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IENPTE9SUy5ncmlkTGluZTtcbiAgICBjdHguZm9udCA9IGAke2NvbXBhY3QgPyAxMCA6IDExfXB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgY3R4LmZpbGxTdHlsZSA9IENPTE9SUy5heGlzVGV4dDtcblxuICAgIC8vIEhvcml6b250YWwgZ3JpZCBsaW5lcyAoJDAuLiQ3MDApXG4gICAgY29uc3QgeVN0ZXAgPSBjb21wYWN0ID8gMTQwIDogMTAwO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBmb3IgKGxldCBkID0gMDsgZCA8PSBHUkFQSF9NQVhfRE9MTEFSUzsgZCArPSB5U3RlcCkge1xuICAgICAgY29uc3QgeSA9IHRoaXMueUZvckRvbGxhcnMoZCk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHRoaXMucGxvdExlZnQsIHkpO1xuICAgICAgY3R4LmxpbmVUbyh0aGlzLnBsb3RSaWdodCwgeSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguZmlsbFRleHQoYCQke2R9YCwgdGhpcy5wbG90TGVmdCAtIDcsIHkpO1xuICAgIH1cblxuICAgIC8vIFZlcnRpY2FsIGdyaWQgbGluZXMgKDAuLjEyMCBjdXBzKVxuICAgIGNvbnN0IHhTdGVwID0gY29tcGFjdCA/IDMwIDogMjA7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBmb3IgKGxldCBxID0gMDsgcSA8PSBHUkFQSF9NQVhfQ1VQUzsgcSArPSB4U3RlcCkge1xuICAgICAgY29uc3QgeCA9IHRoaXMueEZvckN1cHMocSk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHgsIHRoaXMucGxvdFRvcCk7XG4gICAgICBjdHgubGluZVRvKHgsIHRoaXMucGxvdEJvdHRvbSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguZmlsbFRleHQoYCR7cX1gLCB4LCB0aGlzLnBsb3RCb3R0b20gKyA2KTtcbiAgICB9XG5cbiAgICAvLyBBeGlzIHRpdGxlc1xuICAgIGN0eC5mb250ID0gYGJvbGQgJHtjb21wYWN0ID8gMTAgOiAxMX1weCBcIlZhcmVsYVJvdW5kXCIsIHNhbnMtc2VyaWZgO1xuICAgIGN0eC5maWxsU3R5bGUgPSBDT0xPUlMuYXhpc0xpbmU7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC5maWxsVGV4dCgnRGFpbHkgQ3VwcyBTb2xkIChRKScsIHRoaXMucGxvdExlZnQgKyBwbG90VyAqIDAuNSwgdGhpcy5wbG90Qm90dG9tICsgKGNvbXBhY3QgPyAxOSA6IDIzKSk7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC50cmFuc2xhdGUoMTIsIHRoaXMucGxvdFRvcCArIHBsb3RIICogMC41KTtcbiAgICBjdHgucm90YXRlKC1NYXRoLlBJIC8gMik7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjdHguZmlsbFRleHQoJ0RvbGxhcnMgKCQpJywgMCwgMCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIENsaXAgdG8gcGxvdCBib3ggZm9yIHNoYWRlZCB6b25lcyBhbmQgbGluZXNcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucmVjdCh0aGlzLnBsb3RMZWZ0LCB0aGlzLnBsb3RUb3AsIHBsb3RXLCBwbG90SCk7XG4gICAgY3R4LmNsaXAoKTtcblxuICAgIGNvbnN0IFAgPSB0aGlzLmFuaW1QcmljZTtcbiAgICBjb25zdCBGID0gdGhpcy5hbmltRml4ZWQ7XG4gICAgY29uc3QgViA9IHRoaXMuYW5pbVZhcjtcbiAgICBjb25zdCBjbSA9IFAgLSBWO1xuICAgIGNvbnN0IGJlUSA9IGNtID4gMC4wMDEgPyBGIC8gY20gOiBudWxsO1xuICAgIGNvbnN0IGJlWSA9IGJlUSAhPT0gbnVsbCA/IFAgKiBiZVEgOiBudWxsO1xuXG4gICAgLy8gMi4gU2hhZGVkIExvc3MgWm9uZSAoUmVkKSBhbmQgUHJvZml0IFpvbmUgKEdyZWVuKVxuICAgIGlmIChiZVEgPT09IG51bGwgfHwgYmVRID49IEdSQVBIX01BWF9DVVBTKSB7XG4gICAgICAvLyBFbnRpcmUgdmlzaWJsZSBkb21haW4gaXMgTG9zcyBab25lIChUb3RhbCBDb3N0ID4gUmV2ZW51ZSlcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBDT0xPUlMubG9zc0ZpbGw7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHRoaXMueEZvckN1cHMoMCksIHRoaXMueUZvckRvbGxhcnMoMCkpO1xuICAgICAgY3R4LmxpbmVUbyh0aGlzLnhGb3JDdXBzKEdSQVBIX01BWF9DVVBTKSwgdGhpcy55Rm9yRG9sbGFycyhQICogR1JBUEhfTUFYX0NVUFMpKTtcbiAgICAgIGN0eC5saW5lVG8odGhpcy54Rm9yQ3VwcyhHUkFQSF9NQVhfQ1VQUyksIHRoaXMueUZvckRvbGxhcnMoRiArIFYgKiBHUkFQSF9NQVhfQ1VQUykpO1xuICAgICAgY3R4LmxpbmVUbyh0aGlzLnhGb3JDdXBzKDApLCB0aGlzLnlGb3JEb2xsYXJzKEYpKTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IGNsYW1wQmVRID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oR1JBUEhfTUFYX0NVUFMsIGJlUSkpO1xuICAgICAgY29uc3QgYmVEb2xsYXIgPSBQICogY2xhbXBCZVE7XG5cbiAgICAgIC8vIExvc3MgWm9uZSBwb2x5Z29uICgwIC0+IGJlUSlcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBDT0xPUlMubG9zc0ZpbGw7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHRoaXMueEZvckN1cHMoMCksIHRoaXMueUZvckRvbGxhcnMoMCkpO1xuICAgICAgY3R4LmxpbmVUbyh0aGlzLnhGb3JDdXBzKGNsYW1wQmVRKSwgdGhpcy55Rm9yRG9sbGFycyhiZURvbGxhcikpO1xuICAgICAgY3R4LmxpbmVUbyh0aGlzLnhGb3JDdXBzKDApLCB0aGlzLnlGb3JEb2xsYXJzKEYpKTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIC8vIFByb2ZpdCBab25lIHBvbHlnb24gKGJlUSAtPiBNQVhfQ1VQUylcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBDT0xPUlMucHJvZml0RmlsbDtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8odGhpcy54Rm9yQ3VwcyhjbGFtcEJlUSksIHRoaXMueUZvckRvbGxhcnMoYmVEb2xsYXIpKTtcbiAgICAgIGN0eC5saW5lVG8odGhpcy54Rm9yQ3VwcyhHUkFQSF9NQVhfQ1VQUyksIHRoaXMueUZvckRvbGxhcnMoUCAqIEdSQVBIX01BWF9DVVBTKSk7XG4gICAgICBjdHgubGluZVRvKHRoaXMueEZvckN1cHMoR1JBUEhfTUFYX0NVUFMpLCB0aGlzLnlGb3JEb2xsYXJzKEYgKyBWICogR1JBUEhfTUFYX0NVUFMpKTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIC8vIFN1YnRsZSB6b25lIGxhYmVscyBpZiBzcGFjaW91c1xuICAgICAgaWYgKCFjb21wYWN0ICYmIGNsYW1wQmVRID4gMTgpIHtcbiAgICAgICAgY3R4LmZvbnQgPSAnYm9sZCAxMXB4IFwiVmFyZWxhUm91bmRcIiwgc2Fucy1zZXJpZic7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxODAsIDUwLCA0NCwgMC42NSknO1xuICAgICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICAgIGNvbnN0IGx4ID0gdGhpcy54Rm9yQ3VwcyhNYXRoLm1pbihjbGFtcEJlUSAqIDAuMjUsIDE2KSk7XG4gICAgICAgIGNvbnN0IGx5ID0gdGhpcy55Rm9yRG9sbGFycyhGICogMC41MiArIChQICogTWF0aC5taW4oY2xhbXBCZVEgKiAwLjI1LCAxNikpICogMC40NSk7XG4gICAgICAgIGN0eC5maWxsVGV4dCgnTE9TUycsIGx4LCBseSk7XG4gICAgICB9XG4gICAgICBpZiAoIWNvbXBhY3QgJiYgY2xhbXBCZVEgPCBHUkFQSF9NQVhfQ1VQUyAtIDIyKSB7XG4gICAgICAgIGN0eC5mb250ID0gJ2JvbGQgMTFweCBcIlZhcmVsYVJvdW5kXCIsIHNhbnMtc2VyaWYnO1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjAsIDEyNSwgODAsIDAuNzIpJztcbiAgICAgICAgY3R4LnRleHRBbGlnbiA9ICdyaWdodCc7XG4gICAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgICAgY29uc3QgcHhRID0gTWF0aC5taW4oR1JBUEhfTUFYX0NVUFMgLSA4LCBjbGFtcEJlUSArIChHUkFQSF9NQVhfQ1VQUyAtIGNsYW1wQmVRKSAqIDAuNjUpO1xuICAgICAgICBjb25zdCBtaWREb2xsYXIgPSAoUCAqIHB4USArIChGICsgViAqIHB4USkpICogMC41O1xuICAgICAgICBpZiAobWlkRG9sbGFyIDwgR1JBUEhfTUFYX0RPTExBUlMgLSAzNSkge1xuICAgICAgICAgIGN0eC5maWxsVGV4dCgnUFJPRklUJywgdGhpcy54Rm9yQ3VwcyhweFEpLCB0aGlzLnlGb3JEb2xsYXJzKG1pZERvbGxhcikpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gMy4gRml4ZWQgQ29zdCBob3Jpem9udGFsIHJlZmVyZW5jZSBsaW5lXG4gICAgY29uc3QgeUZpeGVkID0gdGhpcy55Rm9yRG9sbGFycyhGKTtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbNSwgNV0pO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IENPTE9SUy5maXhlZENvc3Q7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyh0aGlzLnBsb3RMZWZ0LCB5Rml4ZWQpO1xuICAgIGN0eC5saW5lVG8odGhpcy5wbG90UmlnaHQsIHlGaXhlZCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICBpZiAoIWNvbXBhY3QpIHtcbiAgICAgIGN0eC5mb250ID0gJzEwcHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzhBNUM0NCc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ3JpZ2h0JztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICAgIGN0eC5maWxsVGV4dChgRml4ZWQgJCR7TWF0aC5yb3VuZChGKX1gLCB0aGlzLnBsb3RSaWdodCAtIDYsIHlGaXhlZCArIDQpO1xuICAgIH1cblxuICAgIC8vIDQuIFRvdGFsIENvc3QgTGluZSAoRml4ZWQgKyBWYXIgKiBRKVxuICAgIGN0eC5saW5lV2lkdGggPSAzO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IHN1cHBseUhpa2VBY3RpdmUgPyBDT0xPUlMudG90YWxDb3N0SGlrZSA6IENPTE9SUy50b3RhbENvc3Q7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8odGhpcy54Rm9yQ3VwcygwKSwgdGhpcy55Rm9yRG9sbGFycyhGKSk7XG4gICAgY3R4LmxpbmVUbyh0aGlzLnhGb3JDdXBzKEdSQVBIX01BWF9DVVBTKSwgdGhpcy55Rm9yRG9sbGFycyhGICsgViAqIEdSQVBIX01BWF9DVVBTKSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gNS4gUmV2ZW51ZSBMaW5lIChQcmljZSAqIFEpXG4gICAgY3R4LmxpbmVXaWR0aCA9IDMuMjtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBDT0xPUlMucmV2ZW51ZTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyh0aGlzLnhGb3JDdXBzKDApLCB0aGlzLnlGb3JEb2xsYXJzKDApKTtcbiAgICBjdHgubGluZVRvKHRoaXMueEZvckN1cHMoR1JBUEhfTUFYX0NVUFMpLCB0aGlzLnlGb3JEb2xsYXJzKFAgKiBHUkFQSF9NQVhfQ1VQUykpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIDYuIFByb2plY3RlZCBEYWlseSBEZW1hbmQgVmVydGljYWwgTGluZSAmIFByb2ZpdC9Mb3NzIEdhcCBCYXJcbiAgICBjb25zdCBkZW1RID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oR1JBUEhfTUFYX0NVUFMsIHRoaXMuYW5pbURlbWFuZCkpO1xuICAgIGNvbnN0IGRlbVggPSB0aGlzLnhGb3JDdXBzKGRlbVEpO1xuICAgIGNvbnN0IGRlbVJldlkgPSB0aGlzLnlGb3JEb2xsYXJzKFAgKiBkZW1RKTtcbiAgICBjb25zdCBkZW1Db3N0WSA9IHRoaXMueUZvckRvbGxhcnMoRiArIFYgKiBkZW1RKTtcbiAgICBjb25zdCBpc1Byb2ZpdCA9IFAgKiBkZW1RID49IEYgKyBWICogZGVtUTtcblxuICAgIC8vIFZlcnRpY2FsIGRhc2hlZCBndWlkZSB0byBYIGF4aXNcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbNCwgNF0pO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzUHJvZml0ID8gJ3JnYmEoMjcsIDE1NCwgMTAzLCAwLjU1KScgOiAncmdiYSgyMTQsIDc3LCA2OSwgMC41NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjc1O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGRlbVgsIE1hdGgubWluKGRlbVJldlksIGRlbUNvc3RZKSk7XG4gICAgY3R4LmxpbmVUbyhkZW1YLCB0aGlzLnBsb3RCb3R0b20pO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gU29saWQgcHJvZml0L2xvc3MgYnJhY2tldCBiZXR3ZWVuIFJldmVudWUgYW5kIFRvdGFsIENvc3QgYXQgcHJvamVjdGVkIGRlbWFuZFxuICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzUHJvZml0ID8gQ09MT1JTLnJldmVudWUgOiBDT0xPUlMudG90YWxDb3N0O1xuICAgIGN0eC5saW5lV2lkdGggPSA0O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGRlbVgsIGRlbVJldlkpO1xuICAgIGN0eC5saW5lVG8oZGVtWCwgZGVtQ29zdFkpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIERvdHMgb24gUmV2ZW51ZSBhbmQgVG90YWwgQ29zdCBhdCBkZW1hbmRcbiAgICB0aGlzLmRyYXdEb3QoY3R4LCBkZW1YLCBkZW1SZXZZLCA1LCBDT0xPUlMucmV2ZW51ZSwgJyNGRkZCRjInKTtcbiAgICB0aGlzLmRyYXdEb3QoY3R4LCBkZW1YLCBkZW1Db3N0WSwgNC41LCBDT0xPUlMudG90YWxDb3N0LCAnI0ZGRkJGMicpO1xuXG4gICAgLy8gNy4gQW5pbWF0ZWQgRGF5LVJ1biBTd2VlcCBEb3QgKHdoZW4gc2ltdWxhdGluZyBhIGRheSlcbiAgICBpZiAoc2ltUHJvZ3Jlc3NDdXBzICE9PSBudWxsKSB7XG4gICAgICBjb25zdCBzcSA9IE1hdGgubWF4KDAsIE1hdGgubWluKEdSQVBIX01BWF9DVVBTLCBzaW1Qcm9ncmVzc0N1cHMpKTtcbiAgICAgIGNvbnN0IHN4ID0gdGhpcy54Rm9yQ3VwcyhzcSk7XG4gICAgICBjb25zdCBzeSA9IHRoaXMueUZvckRvbGxhcnMoUCAqIHNxKTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjQ0LCAxNjYsIDM1LCAwLjM1KSc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHN4LCBzeSwgMTEsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICB0aGlzLmRyYXdEb3QoY3R4LCBzeCwgc3ksIDYsICcjRjRBNjIzJywgJyMzRTI3MjMnKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gOC4gR2xvd2luZyBCcmVhay1FdmVuIFBvaW50IEludGVyc2VjdGlvbiBOb2RlICYgQ3Jvc3NoYWlyc1xuICAgIGlmIChiZVEgIT09IG51bGwgJiYgYmVZICE9PSBudWxsICYmIGJlUSA8PSBHUkFQSF9NQVhfQ1VQUyAmJiBiZVkgPD0gR1JBUEhfTUFYX0RPTExBUlMpIHtcbiAgICAgIGNvbnN0IGJ4ID0gdGhpcy54Rm9yQ3VwcyhiZVEpO1xuICAgICAgY29uc3QgYnkgPSB0aGlzLnlGb3JEb2xsYXJzKGJlWSk7XG4gICAgICBjb25zdCBwdWxzZSA9IDEgKyAwLjE2ICogTWF0aC5zaW4odGltZSAqIDQuMik7XG5cbiAgICAgIC8vIENyb3NzaGFpcnNcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goWzMsIDNdKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI0NCwgMTY2LCAzNSwgMC43OCknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oYngsIGJ5KTtcbiAgICAgIGN0eC5saW5lVG8oYngsIHRoaXMucGxvdEJvdHRvbSk7XG4gICAgICBjdHgubW92ZVRvKHRoaXMucGxvdExlZnQsIGJ5KTtcbiAgICAgIGN0eC5saW5lVG8oYngsIGJ5KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAgIC8vIE91dGVyIHB1bHNpbmcgZ2xvd1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDI0NCwgMTY2LCAzNSwgMC4yOCknO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhieCwgYnksIDEzICogcHVsc2UsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIC8vIElubmVyIGNyaXNwIG5vZGVcbiAgICAgIHRoaXMuZHJhd0RvdChjdHgsIGJ4LCBieSwgNi41LCBDT0xPUlMuYnJlYWtFdmVuR29sZCwgQ09MT1JTLmJyZWFrRXZlblN0cm9rZSk7XG4gICAgfVxuXG4gICAgLy8gOS4gSW50ZXJhY3RpdmUgSG92ZXIgSW5zcGVjdGlvbiBDcm9zc2hhaXJcbiAgICBpZiAoaG92ZXJDdXBzICE9PSBudWxsKSB7XG4gICAgICBjb25zdCBoeCA9IHRoaXMueEZvckN1cHMoaG92ZXJDdXBzKTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSg2MiwgMzksIDM1LCAwLjM1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS4yNTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oaHgsIHRoaXMucGxvdFRvcCk7XG4gICAgICBjdHgubGluZVRvKGh4LCB0aGlzLnBsb3RCb3R0b20pO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpOyAvLyBlbmQgcGxvdCBjbGlwXG5cbiAgICAvLyBDcmlzcCBBeGlzIEZyYW1lIChMLXNoYXBlKVxuICAgIGN0eC5zdHJva2VTdHlsZSA9IENPTE9SUy5heGlzTGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyh0aGlzLnBsb3RMZWZ0LCB0aGlzLnBsb3RUb3ApO1xuICAgIGN0eC5saW5lVG8odGhpcy5wbG90TGVmdCwgdGhpcy5wbG90Qm90dG9tKTtcbiAgICBjdHgubGluZVRvKHRoaXMucGxvdFJpZ2h0LCB0aGlzLnBsb3RCb3R0b20pO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIDEwLiBGbG9hdGluZyBDYWxsb3V0IFBpbGxzIChkcmF3biB1bmNsaXBwZWQgaW5zaWRlIGNhbnZhcyBib3VuZHMpXG4gICAgaWYgKGJlUSAhPT0gbnVsbCAmJiBiZVkgIT09IG51bGwgJiYgYmVRIDw9IEdSQVBIX01BWF9DVVBTICYmIGJlWSA8PSBHUkFQSF9NQVhfRE9MTEFSUykge1xuICAgICAgY29uc3QgYnggPSB0aGlzLnhGb3JDdXBzKGJlUSk7XG4gICAgICBjb25zdCBieSA9IHRoaXMueUZvckRvbGxhcnMoYmVZKTtcbiAgICAgIGNvbnN0IGxhYmVsID0gYEJFOiAke01hdGguY2VpbChiZVEpfSBjdXBzICgke2Zvcm1hdE1vbmV5KGJlWSl9KWA7XG4gICAgICB0aGlzLmRyYXdDYWxsb3V0UGlsbChjdHgsIGJ4LCBieSAtIDE4LCBsYWJlbCwgJyMzRTI3MjMnLCAnI0ZGRDg3NScsIGNvbXBhY3QpO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zdCB3YXJuVGV4dCA9XG4gICAgICAgIGVjb24uY29udHJpYnV0aW9uTWFyZ2luIDw9IDBcbiAgICAgICAgICA/ICdObyBCcmVhay1FdmVuOiBQcmljZSBcdTIyNjQgQ29zdCEnXG4gICAgICAgICAgOiBgQnJlYWstRXZlbiA+ICR7R1JBUEhfTUFYX0NVUFN9IGN1cHNgO1xuICAgICAgdGhpcy5kcmF3Q2FsbG91dFBpbGwoXG4gICAgICAgIGN0eCxcbiAgICAgICAgdGhpcy5wbG90TGVmdCArIHBsb3RXICogMC41LFxuICAgICAgICB0aGlzLnBsb3RUb3AgKyAxOCxcbiAgICAgICAgd2FyblRleHQsXG4gICAgICAgICcjQjgyRTI4JyxcbiAgICAgICAgJyNGRkZCRjInLFxuICAgICAgICBjb21wYWN0XG4gICAgICApO1xuICAgIH1cblxuICAgIC8vIERlbWFuZCBwaWxsIG5lYXIgdG9wIG9mIGRlbWFuZCBsaW5lIChpZiBub3Qgb3ZlcmxhcHBpbmcgaG92ZXIpXG4gICAgaWYgKGhvdmVyQ3VwcyA9PT0gbnVsbCkge1xuICAgICAgY29uc3QgZGVtTGFiZWwgPSBgRGVtYW5kICR7ZWNvbi5wcm9qZWN0ZWREZW1hbmR9YyBcdTAwQjcgJHtmb3JtYXRNb25leShlY29uLnByb2plY3RlZFByb2ZpdCwgdHJ1ZSl9YDtcbiAgICAgIGNvbnN0IHBpbGxCZyA9IGVjb24ucHJvamVjdGVkUHJvZml0ID49IDAgPyAnIzE1N0E1MScgOiAnI0I4MzQyRSc7XG4gICAgICBjb25zdCBhbmNob3JZID0gTWF0aC5taW4oZGVtUmV2WSwgZGVtQ29zdFkpIC0gMTg7XG4gICAgICAvLyBBdm9pZCBjb2xsaWRpbmcgd2l0aCBCRSBwaWxsIGlmIGNsb3NlXG4gICAgICBjb25zdCBiZVggPSBiZVEgIT09IG51bGwgPyB0aGlzLnhGb3JDdXBzKE1hdGgubWluKEdSQVBIX01BWF9DVVBTLCBiZVEpKSA6IC05OTk7XG4gICAgICBjb25zdCBvZmZzZXRZID0gTWF0aC5hYnMoZGVtWCAtIGJlWCkgPCAxMTAgPyBNYXRoLm1heChkZW1SZXZZLCBkZW1Db3N0WSkgKyAxOCA6IGFuY2hvclk7XG4gICAgICB0aGlzLmRyYXdDYWxsb3V0UGlsbChjdHgsIGRlbVgsIG9mZnNldFksIGRlbUxhYmVsLCBwaWxsQmcsICcjRkZGQkYyJywgY29tcGFjdCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIEhvdmVyIHRvb2x0aXAgcGlsbFxuICAgICAgY29uc3QgcmV2ID0gZWNvbi5wcmljZSAqIGhvdmVyQ3VwcztcbiAgICAgIGNvbnN0IGNvc3QgPSBlY29uLmRhaWx5Rml4ZWRDb3N0ICsgZWNvbi52YXJpYWJsZUNvc3RQZXJDdXAgKiBob3ZlckN1cHM7XG4gICAgICBjb25zdCBwcm9mID0gcmV2IC0gY29zdDtcbiAgICAgIGNvbnN0IHRpcCA9IGAke2hvdmVyQ3Vwc30gY3VwcyBcdTAwQjcgUmV2ICR7Zm9ybWF0TW9uZXkocmV2KX0gXHUwMEI3IENvc3QgJHtmb3JtYXRNb25leShjb3N0KX0gXHUwMEI3ICR7Zm9ybWF0TW9uZXkocHJvZiwgdHJ1ZSl9YDtcbiAgICAgIHRoaXMuZHJhd0NhbGxvdXRQaWxsKFxuICAgICAgICBjdHgsXG4gICAgICAgIHRoaXMueEZvckN1cHMoaG92ZXJDdXBzKSxcbiAgICAgICAgdGhpcy5wbG90VG9wICsgMTQsXG4gICAgICAgIHRpcCxcbiAgICAgICAgJyMyRjIwMUEnLFxuICAgICAgICAnI0ZGRkJGMicsXG4gICAgICAgIGNvbXBhY3RcbiAgICAgICk7XG4gICAgfVxuXG4gICAgLy8gQ29tcGFjdCBsZWdlbmQgdG9wLWxlZnQgaW5zaWRlIHBsb3RcbiAgICB0aGlzLmRyYXdMZWdlbmQoY3R4LCB0aGlzLnBsb3RMZWZ0ICsgOCwgdGhpcy5wbG90VG9wICsgNiwgY29tcGFjdCk7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3RG90KFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgcjogbnVtYmVyLFxuICAgIGZpbGw6IHN0cmluZyxcbiAgICBzdHJva2U6IHN0cmluZ1xuICApOiB2b2lkIHtcbiAgICBjdHguZmlsbFN0eWxlID0gZmlsbDtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBzdHJva2U7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoeCwgeSwgciwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q2FsbG91dFBpbGwoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgeDogbnVtYmVyLFxuICAgIHk6IG51bWJlcixcbiAgICB0ZXh0OiBzdHJpbmcsXG4gICAgYmc6IHN0cmluZyxcbiAgICBmZzogc3RyaW5nLFxuICAgIGNvbXBhY3Q6IGJvb2xlYW5cbiAgKTogdm9pZCB7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguZm9udCA9IGBib2xkICR7Y29tcGFjdCA/IDEwIDogMTF9cHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgICBjb25zdCBtZXRyaWNzID0gY3R4Lm1lYXN1cmVUZXh0KHRleHQpO1xuICAgIGNvbnN0IHBhZFggPSBjb21wYWN0ID8gNiA6IDg7XG4gICAgY29uc3QgaCA9IGNvbXBhY3QgPyAxOCA6IDIxO1xuICAgIGNvbnN0IHcgPSBtZXRyaWNzLndpZHRoICsgcGFkWCAqIDI7XG5cbiAgICBjb25zdCBjbGFtcGVkWCA9IE1hdGgubWF4KFxuICAgICAgdGhpcy5wbG90TGVmdCArIHcgLyAyICsgMixcbiAgICAgIE1hdGgubWluKHRoaXMucGxvdFJpZ2h0IC0gdyAvIDIgLSAyLCB4KVxuICAgICk7XG4gICAgY29uc3QgY2xhbXBlZFkgPSBNYXRoLm1heChcbiAgICAgIHRoaXMucGxvdFRvcCArIGggLyAyICsgMixcbiAgICAgIE1hdGgubWluKHRoaXMucGxvdEJvdHRvbSAtIGggLyAyIC0gMiwgeSlcbiAgICApO1xuXG4gICAgY29uc3QgcnggPSBjbGFtcGVkWCAtIHcgLyAyO1xuICAgIGNvbnN0IHJ5ID0gY2xhbXBlZFkgLSBoIC8gMjtcblxuICAgIGN0eC5maWxsU3R5bGUgPSBiZztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LnJvdW5kUmVjdChyeCwgcnksIHcsIGgsIDYpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gZmc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjdHguZmlsbFRleHQodGV4dCwgY2xhbXBlZFgsIGNsYW1wZWRZICsgMC41KTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3TGVnZW5kKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgY29tcGFjdDogYm9vbGVhblxuICApOiB2b2lkIHtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5mb250ID0gYGJvbGQgJHtjb21wYWN0ID8gMTAgOiAxMX1weCBcIlZhcmVsYVJvdW5kXCIsIHNhbnMtc2VyaWZgO1xuICAgIGNvbnN0IGl0ZW1zID0gW1xuICAgICAgeyBsYWJlbDogJ1JldmVudWUnLCBjb2xvcjogQ09MT1JTLnJldmVudWUgfSxcbiAgICAgIHsgbGFiZWw6ICdUb3RhbCBDb3N0JywgY29sb3I6IENPTE9SUy50b3RhbENvc3QgfSxcbiAgICBdO1xuICAgIGxldCBjeCA9IHg7XG4gICAgZm9yIChjb25zdCBpdGVtIG9mIGl0ZW1zKSB7XG4gICAgICBjb25zdCB0dyA9IGN0eC5tZWFzdXJlVGV4dChpdGVtLmxhYmVsKS53aWR0aDtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNTUsIDI1MSwgMjQyLCAwLjg4KSc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgucm91bmRSZWN0KGN4LCB5LCB0dyArIDIyLCAxOCwgNSk7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBpdGVtLmNvbG9yO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDM7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGN4ICsgNSwgeSArIDkpO1xuICAgICAgY3R4LmxpbmVUbyhjeCArIDE1LCB5ICsgOSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSBDT0xPUlMuYXhpc0xpbmU7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KGl0ZW0ubGFiZWwsIGN4ICsgMTgsIHkgKyA5LjUpO1xuICAgICAgY3ggKz0gdHcgKyAyODtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgQnVsa1RpZXJJZCwgRWNvbm9taWNzU25hcHNob3QgfSBmcm9tICcuL3R5cGVzJztcblxuaW50ZXJmYWNlIEZsb2F0aW5nUGFydGljbGUge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG4gIGtpbmQ6ICdjdXAnIHwgJ2NvaW4nIHwgJ2xvc3MnO1xuICBsYWJlbD86IHN0cmluZztcbn1cblxuZXhwb3J0IGNsYXNzIEtpb3NrU2NlbmVSZW5kZXJlciB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSB3aWR0aCA9IDYwMDtcbiAgcHJpdmF0ZSBoZWlnaHQgPSAxNjA7XG4gIHByaXZhdGUgZHByID0gMTtcblxuICBwcml2YXRlIGltYWdlczogUmVjb3JkPHN0cmluZywgSFRNTEltYWdlRWxlbWVudD4gPSB7fTtcbiAgcHJpdmF0ZSBwYXJ0aWNsZXM6IEZsb2F0aW5nUGFydGljbGVbXSA9IFtdO1xuICBwcml2YXRlIGNlbGVicmF0ZVRpbWVyID0gMDtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCFjdHgpIHRocm93IG5ldyBFcnJvcignQ291bGQgbm90IGluaXRpYWxpemUgMkQgY29udGV4dCBmb3IgS2lvc2tTY2VuZScpO1xuICAgIHRoaXMuY3R4ID0gY3R4O1xuICAgIHRoaXMubG9hZEltYWdlcygpO1xuICB9XG5cbiAgcHJpdmF0ZSBsb2FkSW1hZ2VzKCk6IHZvaWQge1xuICAgIGNvbnN0IHBhdGhzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xuICAgICAgYmc6ICdhc3NldHMvYmdfY2FmZS5wbmcnLFxuICAgICAga2lvc2s6ICdhc3NldHMvc3ByaXRlcy9raW9zay5wbmcnLFxuICAgICAgZW50cmVwcmVuZXVyOiAnYXNzZXRzL3Nwcml0ZXMvZW50cmVwcmVuZXVyLnBuZycsXG4gICAgICBjdXA6ICdhc3NldHMvc3ByaXRlcy9zbW9vdGhpZV9jdXAucG5nJyxcbiAgICAgIGNyYXRlOiAnYXNzZXRzL3Nwcml0ZXMvZnJ1aXRfY3JhdGUucG5nJyxcbiAgICB9O1xuICAgIGZvciAoY29uc3QgW2tleSwgc3JjXSBvZiBPYmplY3QuZW50cmllcyhwYXRocykpIHtcbiAgICAgIGNvbnN0IGltZyA9IG5ldyBJbWFnZSgpO1xuICAgICAgaW1nLnNyYyA9IHNyYztcbiAgICAgIHRoaXMuaW1hZ2VzW2tleV0gPSBpbWc7XG4gICAgfVxuICB9XG5cbiAgcmVzaXplKCk6IHZvaWQge1xuICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBpZiAocmVjdC53aWR0aCA8PSAwIHx8IHJlY3QuaGVpZ2h0IDw9IDApIHJldHVybjtcbiAgICB0aGlzLmRwciA9IE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpO1xuICAgIHRoaXMud2lkdGggPSByZWN0LndpZHRoO1xuICAgIHRoaXMuaGVpZ2h0ID0gcmVjdC5oZWlnaHQ7XG4gICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLnJvdW5kKHJlY3Qud2lkdGggKiB0aGlzLmRwcik7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5yb3VuZChyZWN0LmhlaWdodCAqIHRoaXMuZHByKTtcbiAgfVxuXG4gIHRyaWdnZXJEYXlCdXJzdChuZXRQcm9maXQ6IG51bWJlciwgY3Vwc1NvbGQ6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuY2VsZWJyYXRlVGltZXIgPSAxLjA7XG4gICAgY29uc3QgY3ggPSB0aGlzLndpZHRoICogMC40MjtcbiAgICBjb25zdCBjeSA9IHRoaXMuaGVpZ2h0ICogMC41NTtcblxuICAgIGNvbnN0IGN1cENvdW50ID0gTWF0aC5taW4oNiwgTWF0aC5tYXgoMiwgTWF0aC5yb3VuZChjdXBzU29sZCAvIDE0KSkpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY3VwQ291bnQ7IGkrKykge1xuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHg6IGN4ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogOTAsXG4gICAgICAgIHk6IGN5ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTgsXG4gICAgICAgIHZ4OiAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAzNSxcbiAgICAgICAgdnk6IC00MiAtIE1hdGgucmFuZG9tKCkgKiAyOCxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMS4wNSArIE1hdGgucmFuZG9tKCkgKiAwLjM1LFxuICAgICAgICBraW5kOiAnY3VwJyxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgeDogY3ggKyAyNCxcbiAgICAgIHk6IGN5IC0gMTIsXG4gICAgICB2eDogMCxcbiAgICAgIHZ5OiAtMzYsXG4gICAgICBsaWZlOiAwLFxuICAgICAgbWF4TGlmZTogMS40NSxcbiAgICAgIGtpbmQ6IG5ldFByb2ZpdCA+PSAwID8gJ2NvaW4nIDogJ2xvc3MnLFxuICAgICAgbGFiZWw6IG5ldFByb2ZpdCA+PSAwID8gYCskJHtuZXRQcm9maXQudG9GaXhlZCgwKX1gIDogYC0kJHtNYXRoLmFicyhuZXRQcm9maXQpLnRvRml4ZWQoMCl9YCxcbiAgICB9KTtcbiAgfVxuXG4gIHJlbmRlcihcbiAgICB0aW1lOiBudW1iZXIsXG4gICAgZHQ6IG51bWJlcixcbiAgICBlY29uOiBFY29ub21pY3NTbmFwc2hvdCxcbiAgICBidWxrVGllcjogQnVsa1RpZXJJZCxcbiAgICBzdXBwbHlIaWtlQWN0aXZlOiBib29sZWFuXG4gICk6IHZvaWQge1xuICAgIGlmICh0aGlzLmNlbGVicmF0ZVRpbWVyID4gMCkge1xuICAgICAgdGhpcy5jZWxlYnJhdGVUaW1lciA9IE1hdGgubWF4KDAsIHRoaXMuY2VsZWJyYXRlVGltZXIgLSBkdCk7XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIHBhcnRpY2xlc1xuICAgIGZvciAobGV0IGkgPSB0aGlzLnBhcnRpY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcCA9IHRoaXMucGFydGljbGVzW2ldO1xuICAgICAgcC5saWZlICs9IGR0O1xuICAgICAgcC54ICs9IHAudnggKiBkdDtcbiAgICAgIHAueSArPSBwLnZ5ICogZHQ7XG4gICAgICBpZiAocC5saWZlID49IHAubWF4TGlmZSkge1xuICAgICAgICB0aGlzLnBhcnRpY2xlcy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc2NhbGUodGhpcy5kcHIsIHRoaXMuZHByKTtcblxuICAgIC8vIDEuIEJhY2tncm91bmQgY292ZXIgY3JvcFxuICAgIGNvbnN0IGJnID0gdGhpcy5pbWFnZXMuYmc7XG4gICAgaWYgKGJnICYmIGJnLmNvbXBsZXRlICYmIGJnLm5hdHVyYWxXaWR0aCA+IDApIHtcbiAgICAgIGNvbnN0IHNjYWxlID0gTWF0aC5tYXgodGhpcy53aWR0aCAvIGJnLm5hdHVyYWxXaWR0aCwgdGhpcy5oZWlnaHQgLyBiZy5uYXR1cmFsSGVpZ2h0KTtcbiAgICAgIGNvbnN0IGR3ID0gYmcubmF0dXJhbFdpZHRoICogc2NhbGU7XG4gICAgICBjb25zdCBkaCA9IGJnLm5hdHVyYWxIZWlnaHQgKiBzY2FsZTtcbiAgICAgIGNvbnN0IGR4ID0gKHRoaXMud2lkdGggLSBkdykgKiAwLjU7XG4gICAgICBjb25zdCBkeSA9IHRoaXMuaGVpZ2h0IC0gZGggKiAwLjg4O1xuICAgICAgY3R4LmRyYXdJbWFnZShiZywgZHgsIGR5LCBkdywgZGgpO1xuXG4gICAgICAvLyBTb2Z0IHdhcm0gdmlnbmV0dGUgb3ZlcmxheSBmb3IgY29udHJhc3RcbiAgICAgIGNvbnN0IGdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgMCwgMCwgdGhpcy5oZWlnaHQpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoNDcsIDMyLCAyNiwgMC4xNCknKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDQ3LCAzMiwgMjYsIDAuMjQpJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICAgIGN0eC5maWxsUmVjdCgwLCAwLCB0aGlzLndpZHRoLCB0aGlzLmhlaWdodCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0Y1RTZEMyc7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgMCwgdGhpcy53aWR0aCwgdGhpcy5oZWlnaHQpO1xuICAgIH1cblxuICAgIGNvbnN0IGdyb3VuZFkgPSB0aGlzLmhlaWdodCAtIDg7XG5cbiAgICAvLyAyLiBCdWxrIEZydWl0IENyYXRlcyBiZXNpZGUgdGhlIGtpb3NrICh2aXN1YWwgZmVlZGJhY2sgZm9yIEJ1bGsgVGllciEpXG4gICAgY29uc3QgY3JhdGUgPSB0aGlzLmltYWdlcy5jcmF0ZTtcbiAgICBjb25zdCBjcmF0ZUNvdW50ID0gYnVsa1RpZXIgPT09ICdjb29wJyA/IDIgOiBidWxrVGllciA9PT0gJ2NyYXRlJyA/IDEgOiAwO1xuICAgIGlmIChjcmF0ZSAmJiBjcmF0ZS5jb21wbGV0ZSAmJiBjcmF0ZS5uYXR1cmFsV2lkdGggPiAwICYmIGNyYXRlQ291bnQgPiAwKSB7XG4gICAgICBjb25zdCBjcmF0ZVNpemUgPSBNYXRoLm1pbih0aGlzLmhlaWdodCAqIDAuNDIsIDY0KTtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY3JhdGVDb3VudDsgaSsrKSB7XG4gICAgICAgIGN0eC5kcmF3SW1hZ2UoXG4gICAgICAgICAgY3JhdGUsXG4gICAgICAgICAgdGhpcy53aWR0aCAqIDAuMTIgKyBpICogKGNyYXRlU2l6ZSAqIDAuNjUpLFxuICAgICAgICAgIGdyb3VuZFkgLSBjcmF0ZVNpemUgKyA0LFxuICAgICAgICAgIGNyYXRlU2l6ZSxcbiAgICAgICAgICBjcmF0ZVNpemVcbiAgICAgICAgKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyAzLiBTbW9vdGhpZSBLaW9za1xuICAgIGNvbnN0IGtpb3NrID0gdGhpcy5pbWFnZXMua2lvc2s7XG4gICAgY29uc3Qga2lvc2tTaXplID0gTWF0aC5taW4odGhpcy5oZWlnaHQgKiAwLjk2LCAxNTIpO1xuICAgIGNvbnN0IGtpb3NrWCA9IHRoaXMud2lkdGggKiAwLjI2O1xuICAgIGlmIChraW9zayAmJiBraW9zay5jb21wbGV0ZSAmJiBraW9zay5uYXR1cmFsV2lkdGggPiAwKSB7XG4gICAgICBjb25zdCBib3VuY2UgPSB0aGlzLmNlbGVicmF0ZVRpbWVyID4gMCA/IE1hdGguc2luKHRoaXMuY2VsZWJyYXRlVGltZXIgKiBNYXRoLlBJICogMykgKiAzIDogMDtcbiAgICAgIGNvbnN0IGtpb3NrVG9wWSA9IGdyb3VuZFkgLSBraW9za1NpemUgKyA2IC0gYm91bmNlO1xuICAgICAgY3R4LmRyYXdJbWFnZShraW9zaywga2lvc2tYLCBraW9za1RvcFksIGtpb3NrU2l6ZSwga2lvc2tTaXplKTtcblxuICAgICAgLy8gTGl2ZSBwcmljZSB0YWcgY2VudGVyZWQgaW5zaWRlIHRoZSBraW9zaydzIGhhbmdpbmcgY2hhbGtib2FyZCAoeTA9MjIyLCBoPTU3IGluIDUxMnB4IHNwcml0ZSlcbiAgICAgIGNvbnN0IGJvYXJkWCA9IGtpb3NrWCArIGtpb3NrU2l6ZSAqIDAuNTtcbiAgICAgIGNvbnN0IGJvYXJkWSA9IGtpb3NrVG9wWSArIGtpb3NrU2l6ZSAqIDAuNDkyO1xuICAgICAgY3R4LmZvbnQgPSBgYm9sZCAke01hdGgubWF4KDksIE1hdGgucm91bmQoa2lvc2tTaXplICogMC4wNzUpKX1weCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2VgO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZGQkYyJztcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgIGN0eC5maWxsVGV4dChgJCR7ZWNvbi5wcmljZS50b0ZpeGVkKDIpfWAsIGJvYXJkWCwgYm9hcmRZKTtcbiAgICB9XG5cbiAgICAvLyA0LiBZb3VuZyBTb2NpYWwtRW50cmVwcmVuZXVyIGJlc2lkZSBraW9zayB3aXRoIGdlbnRsZSBpZGxlIGJyZWF0aGluZ1xuICAgIGNvbnN0IGhlcm8gPSB0aGlzLmltYWdlcy5lbnRyZXByZW5ldXI7XG4gICAgaWYgKGhlcm8gJiYgaGVyby5jb21wbGV0ZSAmJiBoZXJvLm5hdHVyYWxXaWR0aCA+IDApIHtcbiAgICAgIGNvbnN0IGhlcm9TaXplID0gTWF0aC5taW4odGhpcy5oZWlnaHQgKiAwLjc4LCAxMTgpO1xuICAgICAgY29uc3QgYm9iID0gTWF0aC5zaW4odGltZSAqIDIuOCkgKiAyLjAgKyAodGhpcy5jZWxlYnJhdGVUaW1lciA+IDAgPyBNYXRoLmFicyhNYXRoLnNpbih0aGlzLmNlbGVicmF0ZVRpbWVyICogMTIpKSAqIDUgOiAwKTtcbiAgICAgIGNvbnN0IGhlcm9YID0ga2lvc2tYICsga2lvc2tTaXplICogMC43NDtcbiAgICAgIGN0eC5kcmF3SW1hZ2UoaGVybywgaGVyb1gsIGdyb3VuZFkgLSBoZXJvU2l6ZSArIDQgLSBib2IsIGhlcm9TaXplLCBoZXJvU2l6ZSk7XG4gICAgfVxuXG4gICAgLy8gNS4gRm9vdC10cmFmZmljIFNtb290aGllIEN1cCBRdWV1ZSBvbiB0aGUgcmlnaHQgKHZpc3VhbGl6ZXMgZWxhc3RpYyBkZW1hbmQhKVxuICAgIGNvbnN0IGN1cCA9IHRoaXMuaW1hZ2VzLmN1cDtcbiAgICBpZiAoY3VwICYmIGN1cC5jb21wbGV0ZSAmJiBjdXAubmF0dXJhbFdpZHRoID4gMCkge1xuICAgICAgY29uc3QgcXVldWVJY29ucyA9IE1hdGgubWluKDcsIE1hdGgubWF4KDAsIE1hdGgucm91bmQoZWNvbi5wcm9qZWN0ZWREZW1hbmQgLyAxMikpKTtcbiAgICAgIGNvbnN0IGljb25TaXplID0gTWF0aC5taW4odGhpcy5oZWlnaHQgKiAwLjM0LCA0Mik7XG4gICAgICBjb25zdCBzdGFydFggPSB0aGlzLndpZHRoICogMC42NDtcbiAgICAgIGNvbnN0IHNwYWNpbmcgPSBNYXRoLm1pbigzNCwgKHRoaXMud2lkdGggKiAwLjMyKSAvIE1hdGgubWF4KDEsIHF1ZXVlSWNvbnMpKTtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgcXVldWVJY29uczsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGZsb2F0WSA9IE1hdGguc2luKHRpbWUgKiAzLjIgKyBpICogMC43KSAqIDM7XG4gICAgICAgIGN0eC5kcmF3SW1hZ2UoXG4gICAgICAgICAgY3VwLFxuICAgICAgICAgIHN0YXJ0WCArIGkgKiBzcGFjaW5nLFxuICAgICAgICAgIGdyb3VuZFkgLSBpY29uU2l6ZSAtIDYgKyBmbG9hdFksXG4gICAgICAgICAgaWNvblNpemUsXG4gICAgICAgICAgaWNvblNpemVcbiAgICAgICAgKTtcbiAgICAgIH1cblxuICAgICAgLy8gRGVtYW5kIGNhcHRpb24gY2hpcCBhYm92ZSBjdXBzXG4gICAgICBjb25zdCBjaGlwVGV4dCA9IGAke2Vjb24ucHJvamVjdGVkRGVtYW5kfSBjdXBzL2RheSBcdTAwQjcgJHtlY29uLmN1c3RvbWVyTW9vZH1gO1xuICAgICAgY3R4LmZvbnQgPSAnYm9sZCAxMXB4IFwiVmFyZWxhUm91bmRcIiwgc2Fucy1zZXJpZic7XG4gICAgICBjb25zdCB0dyA9IGN0eC5tZWFzdXJlVGV4dChjaGlwVGV4dCkud2lkdGg7XG4gICAgICBjb25zdCBjaGlwWCA9IE1hdGgubWluKHRoaXMud2lkdGggLSB0dyAtIDIyLCBNYXRoLm1heChzdGFydFggLSA0LCB0aGlzLndpZHRoICogMC42MikpO1xuICAgICAgY29uc3QgY2hpcFkgPSAxMDtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg0NywgMzIsIDI2LCAwLjg0KSc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgucm91bmRSZWN0KGNoaXBYLCBjaGlwWSwgdHcgKyAxNiwgMjIsIDExKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguZmlsbFN0eWxlID1cbiAgICAgICAgZWNvbi5tb29kVG9uZSA9PT0gJ2hvdCdcbiAgICAgICAgICA/ICcjRkZEODc1J1xuICAgICAgICAgIDogZWNvbi5tb29kVG9uZSA9PT0gJ2dvb2QnXG4gICAgICAgICAgICA/ICcjN0NFMkIyJ1xuICAgICAgICAgICAgOiBlY29uLm1vb2RUb25lID09PSAnd2FybidcbiAgICAgICAgICAgICAgPyAnI0ZGQjg3MCdcbiAgICAgICAgICAgICAgOiAnI0ZGOTQ4RSc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KGNoaXBUZXh0LCBjaGlwWCArIDgsIGNoaXBZICsgMTEuNSk7XG4gICAgfVxuXG4gICAgLy8gNi4gU3VwcGx5IGNoYWluIGhpa2Ugc3VidGxlIHdhcm5pbmcgc3RyaXAgaW4gdG9wLWxlZnQgb2Yga2lvc2sgc2NlbmVcbiAgICBpZiAoc3VwcGx5SGlrZUFjdGl2ZSkge1xuICAgICAgY29uc3QgcHVsc2UgPSAwLjgyICsgMC4xOCAqIE1hdGguc2luKHRpbWUgKiA2KTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBwdWxzZTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0M0MkUyOCc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgucm91bmRSZWN0KDEwLCAxMCwgMTUyLCAyMiwgMTEpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRkJGMic7XG4gICAgICBjdHguZm9udCA9ICdib2xkIDExcHggXCJWYXJlbGFSb3VuZFwiLCBzYW5zLXNlcmlmJztcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICBjdHguZmlsbFRleHQoJyEgRnJ1aXQgQ29zdCArJDEuMzUvY3VwJywgMTgsIDIxLjUpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyA3LiBGbG9hdGluZyBjZWxlYnJhdGlvbiBwYXJ0aWNsZXNcbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy5wYXJ0aWNsZXMpIHtcbiAgICAgIGNvbnN0IGFscGhhID0gMSAtIHAubGlmZSAvIHAubWF4TGlmZTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBNYXRoLm1heCgwLCBhbHBoYSk7XG4gICAgICBpZiAocC5raW5kID09PSAnY3VwJyAmJiBjdXAgJiYgY3VwLmNvbXBsZXRlKSB7XG4gICAgICAgIGN0eC5kcmF3SW1hZ2UoY3VwLCBwLnggLSAxNCwgcC55IC0gMTQsIDI4LCAyOCk7XG4gICAgICB9IGVsc2UgaWYgKHAubGFiZWwpIHtcbiAgICAgICAgY3R4LmZvbnQgPSAnYm9sZCAxOHB4IFwiTGlsaXRhT25lXCIsIHNhbnMtc2VyaWYnO1xuICAgICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMyRjIwMUEnO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gNDtcbiAgICAgICAgY3R4LnN0cm9rZVRleHQocC5sYWJlbCwgcC54LCBwLnkpO1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gcC5raW5kID09PSAnY29pbicgPyAnIzdDRTJCMicgOiAnI0ZGOEE4MCc7XG4gICAgICAgIGN0eC5maWxsVGV4dChwLmxhYmVsLCBwLngsIHAueSk7XG4gICAgICB9XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBjYWZlQXVkaW8gfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7XG4gIEJVTEtfVElFUl9PUkRFUixcbiAgTUFYX0RBWVMsXG4gIE1BWF9QUklDRSxcbiAgTUlOX1BSSUNFLFxuICBQUklDRV9TVEVQLFxuICBTVEFSVElOR19SQUlOWV9EQVlfRlVORCxcbiAgY29tcHV0ZUVjb25vbWljcyxcbiAgZm9ybWF0TW9uZXksXG4gIGZvcm1hdE1vbmV5RXhhY3QsXG4gIGdldE1hcmtldEV2ZW50Rm9yRGF5LFxuICBnZXRTdGFyUmF0aW5nLFxuICByb3VuZENlbnRzLFxuICBzaW11bGF0ZURheU91dGNvbWUsXG59IGZyb20gJy4vZWNvbic7XG5pbXBvcnQgeyBCcmVha0V2ZW5HcmFwaFJlbmRlcmVyIH0gZnJvbSAnLi9ncmFwaFJlbmRlcmVyJztcbmltcG9ydCB7IEtpb3NrU2NlbmVSZW5kZXJlciB9IGZyb20gJy4va2lvc2tTY2VuZSc7XG5pbXBvcnQgdHlwZSB7XG4gIEJ1bGtUaWVySWQsXG4gIERheVJlY29yZCxcbiAgR2FtZUhhbmRsZSxcbiAgR2FtZVN0YXRlU25hcHNob3QsXG4gIExvY2F0aW9uSWQsXG4gIFNjcmVlblN0YXRlLFxufSBmcm9tICcuL3R5cGVzJztcblxuY2xhc3MgU21vb3RoaWVCcmVha0V2ZW5HYW1lIHtcbiAgcHJpdmF0ZSBzY3JlZW46IFNjcmVlblN0YXRlID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBkYXkgPSAxO1xuICBwcml2YXRlIHByaWNlID0gNS4wO1xuICBwcml2YXRlIGJ1bGtUaWVyOiBCdWxrVGllcklkID0gJ3N0YW5kYXJkJztcbiAgcHJpdmF0ZSBsb2NhdGlvbklkOiBMb2NhdGlvbklkID0gJ3NpZGV3YWxrJztcbiAgcHJpdmF0ZSByYWlueURheUZ1bmQgPSBTVEFSVElOR19SQUlOWV9EQVlfRlVORDtcbiAgcHJpdmF0ZSBjdW11bGF0aXZlUHJvZml0ID0gMDtcbiAgcHJpdmF0ZSBoaXN0b3J5OiBEYXlSZWNvcmRbXSA9IFtdO1xuICBwcml2YXRlIHNob3duRXZlbnRzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIHByaXZhdGUgd29uID0gZmFsc2U7XG4gIHByaXZhdGUgYmFua3J1cHQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBwYXVzZWQgPSBmYWxzZTtcblxuICBwcml2YXRlIGVsYXBzZWRUaW1lID0gMDtcbiAgcHJpdmF0ZSBsYXN0UmFmTXMgPSAwO1xuICBwcml2YXRlIGhvdmVyQ3VwczogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc2ltU3dlZXBUaW1lciA9IDA7XG4gIHByaXZhdGUgc2ltU3dlZXBUYXJnZXRDdXBzID0gMDtcbiAgcHJpdmF0ZSBtdWx0aVNpbVJlbWFpbmluZyA9IDA7XG4gIHByaXZhdGUgbXVsdGlTaW1EZWxheSA9IDA7XG5cbiAgLy8gR2FtZXBhZCBwb2xsaW5nIHN0YXRlXG4gIHByaXZhdGUgZ3BDb29sZG93biA9IDA7XG5cbiAgcHJpdmF0ZSBncmFwaFJlbmRlcmVyOiBCcmVha0V2ZW5HcmFwaFJlbmRlcmVyO1xuICBwcml2YXRlIGtpb3NrUmVuZGVyZXI6IEtpb3NrU2NlbmVSZW5kZXJlcjtcblxuICAvLyBET00gcmVmZXJlbmNlc1xuICBwcml2YXRlIGVsRGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1kYXknKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEV2ZW50ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1ldmVudCcpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsRnVuZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtZnVuZCcpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsUHJvZml0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1wcm9maXQnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbE11dGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEZvcm11bGEgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZm9ybXVsYS1jaGlwJykgYXMgSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBlbEdhdWdlTmV0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhdWdlLW5ldCcpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsR2F1Z2VNYXJnaW4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ2F1Z2UtbWFyZ2luJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxHYXVnZU5lZWRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYXVnZS1uZWVkbGUnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFN0YXRSZXYgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RhdC1yZXYnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFN0YXRDb3N0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0YXQtY29zdCcpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsU3RhdENtID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0YXQtY20nKSBhcyBIVE1MRWxlbWVudDtcblxuICBwcml2YXRlIGVsUHJpY2VEaXNwbGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ByaWNlLWRpc3BsYXknKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFByaWNlU2xpZGVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ByaWNlLXNsaWRlcicpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxCdG5QcmljZURvd24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXByaWNlLWRvd24nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0blByaWNlVXAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXByaWNlLXVwJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxEZW1hbmRSZWFkb3V0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RlbWFuZC1yZWFkb3V0JykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxNb29kQ2hpcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtb29kLWNoaXAnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFZhckNvc3RSZWFkb3V0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Zhci1jb3N0LXJlYWRvdXQnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEZpeGVkQ29zdFJlYWRvdXQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZml4ZWQtY29zdC1yZWFkb3V0JykgYXMgSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBlbExlZGdlciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZWRnZXItdGlja2VyJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxCdG5SdW5EYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJ1bi1kYXknKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0blNpbU11bHRpID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zaW0tbXVsdGknKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBwcml2YXRlIGVsVGl0bGVPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLW92ZXJsYXknKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0blN0YXJ0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgZWxFdmVudE92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZXZlbnQtb3ZlcmxheScpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsRXZlbnRUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdldmVudC1tb2RhbC10aXRsZScpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsRXZlbnRCb2R5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2V2ZW50LW1vZGFsLWJvZHknKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEV2ZW50SWNvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdldmVudC1tb2RhbC1pY29uJykgYXMgSFRNTEltYWdlRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0bkV2ZW50T2sgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWV2ZW50LW9rJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBlbEVuZE92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kLW92ZXJsYXknKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEVuZFRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2VuZC1tb2RhbC10aXRsZScpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsRW5kU3RhcnMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kLXN0YXJzJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxFbmRCb2R5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2VuZC1tb2RhbC1ib2R5JykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxFbmRQcm9maXQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kLXByb2ZpdCcpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsRW5kRnVuZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdlbmQtZnVuZCcpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsRW5kQ3VwcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdlbmQtY3VwcycpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsRW5kQmVzdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdlbmQtYmVzdCcpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsQnRuUmVzdGFydCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVzdGFydCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgdGllckJ1dHRvbnM6IEhUTUxCdXR0b25FbGVtZW50W10gPSBbXTtcbiAgcHJpdmF0ZSBsb2NCdXR0b25zOiBIVE1MQnV0dG9uRWxlbWVudFtdID0gW107XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgY29uc3QgZ3JhcGhDYW52YXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ3JhcGgtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gICAgY29uc3Qga2lvc2tDYW52YXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgna2lvc2stY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG5cbiAgICB0aGlzLmdyYXBoUmVuZGVyZXIgPSBuZXcgQnJlYWtFdmVuR3JhcGhSZW5kZXJlcihncmFwaENhbnZhcyk7XG4gICAgdGhpcy5raW9za1JlbmRlcmVyID0gbmV3IEtpb3NrU2NlbmVSZW5kZXJlcihraW9za0NhbnZhcyk7XG5cbiAgICB0aGlzLnRpZXJCdXR0b25zID0gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignI3RpZXItZ3JpZCAudGllci1idG4nKSk7XG4gICAgdGhpcy5sb2NCdXR0b25zID0gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignI2xvYy1ncmlkIC5sb2MtYnRuJykpO1xuXG4gICAgdGhpcy5iaW5kRXZlbnRzKGdyYXBoQ2FudmFzKTtcbiAgICB0aGlzLnJlZ2lzdGVyV2luZG93SGFuZGxlKCk7XG4gICAgdGhpcy5yZXNpemVBbGwoKTtcbiAgICB0aGlzLnN5bmNVSSgpO1xuXG4gICAgdm9pZCBjYWZlQXVkaW8uaW5pdCgpO1xuICAgIHRoaXMudXBkYXRlTXV0ZUljb24oKTtcblxuICAgIHRoaXMubGFzdFJhZk1zID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKChub3cpID0+IHRoaXMubG9vcChub3cpKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZEV2ZW50cyhncmFwaENhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpOiB2b2lkIHtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgKCkgPT4gdGhpcy5yZXNpemVBbGwoKSk7XG5cbiAgICAvLyBXZWJHTC9jYW52YXMgcmVzaWxpZW5jZSAmIGZpcnN0LWdlc3R1cmUgYXVkaW8gdW5sb2NrXG4gICAgY29uc3QgdW5sb2NrT25jZSA9ICgpID0+IHtcbiAgICAgIGNhZmVBdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIH07XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgdW5sb2NrT25jZSwgeyBvbmNlOiB0cnVlIH0pO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdW5sb2NrT25jZSwgeyBvbmNlOiB0cnVlIH0pO1xuXG4gICAgdGhpcy5lbEJ0blN0YXJ0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY2FmZUF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICBjYWZlQXVkaW8ucGxheSgnY2xpY2snKTtcbiAgICAgIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmVsQnRuRXZlbnRPay5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNhZmVBdWRpby5wbGF5KCdjbGljaycpO1xuICAgICAgdGhpcy5lbEV2ZW50T3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxCdG5SZXN0YXJ0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY2FmZUF1ZGlvLnBsYXkoJ2NsaWNrJyk7XG4gICAgICB0aGlzLnJlc3RhcnQoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxNdXRlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY2FmZUF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMudXBkYXRlTXV0ZUljb24oKTtcbiAgICB9KTtcblxuICAgIC8vIEN1cCBwcmljZSBzbGlkZXIgJiBzdGVwcGVyc1xuICAgIHRoaXMuZWxQcmljZVNsaWRlci5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgIGNvbnN0IHZhbCA9IHBhcnNlRmxvYXQodGhpcy5lbFByaWNlU2xpZGVyLnZhbHVlKTtcbiAgICAgIHRoaXMuc2V0UHJpY2UodmFsLCB0cnVlKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxCdG5QcmljZURvd24uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNldFByaWNlKHRoaXMucHJpY2UgLSBQUklDRV9TVEVQLCB0cnVlKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxCdG5QcmljZVVwLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zZXRQcmljZSh0aGlzLnByaWNlICsgUFJJQ0VfU1RFUCwgdHJ1ZSk7XG4gICAgfSk7XG5cbiAgICAvLyBCdWxrIHRpZXIgY2FyZHNcbiAgICBmb3IgKGNvbnN0IGJ0biBvZiB0aGlzLnRpZXJCdXR0b25zKSB7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIGNvbnN0IHRpZXIgPSBidG4uZGF0YXNldC50aWVyIGFzIEJ1bGtUaWVySWQ7XG4gICAgICAgIGlmICh0aWVyICYmIHRpZXIgIT09IHRoaXMuYnVsa1RpZXIpIHtcbiAgICAgICAgICB0aGlzLnNldEJ1bGtUaWVyKHRpZXIsIHRydWUpO1xuICAgICAgICB9XG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBMb2NhdGlvbiAvIHJlbnQgY2FyZHNcbiAgICBmb3IgKGNvbnN0IGJ0biBvZiB0aGlzLmxvY0J1dHRvbnMpIHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgY29uc3QgbG9jID0gYnRuLmRhdGFzZXQubG9jIGFzIExvY2F0aW9uSWQ7XG4gICAgICAgIGlmIChsb2MgJiYgbG9jICE9PSB0aGlzLmxvY2F0aW9uSWQpIHtcbiAgICAgICAgICB0aGlzLnNldExvY2F0aW9uKGxvYywgdHJ1ZSk7XG4gICAgICAgIH1cbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIFJ1biBEYXkgLyBTaW0gMyBEYXlzXG4gICAgdGhpcy5lbEJ0blJ1bkRheS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMubXVsdGlTaW1SZW1haW5pbmcgPSAwO1xuICAgICAgdGhpcy5ydW5EYXkoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxCdG5TaW1NdWx0aS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8ICF0aGlzLmVsRXZlbnRPdmVybGF5LmNsYXNzTGlzdC5jb250YWlucygnaGlkZGVuJykpIHJldHVybjtcbiAgICAgIGNhZmVBdWRpby5wbGF5KCdjbGljaycpO1xuICAgICAgdGhpcy5tdWx0aVNpbVJlbWFpbmluZyA9IDM7XG4gICAgICB0aGlzLm11bHRpU2ltRGVsYXkgPSAwO1xuICAgIH0pO1xuXG4gICAgLy8gR3JhcGggaG92ZXIgLyB0b3VjaCBpbnNwZWN0aW9uXG4gICAgY29uc3QgdXBkYXRlSG92ZXIgPSAoZTogUG9pbnRlckV2ZW50KSA9PiB7XG4gICAgICB0aGlzLmhvdmVyQ3VwcyA9IHRoaXMuZ3JhcGhSZW5kZXJlci5jbGllbnRUb0N1cHMoZS5jbGllbnRYLCBlLmNsaWVudFkpO1xuICAgIH07XG4gICAgZ3JhcGhDYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCB1cGRhdGVIb3Zlcik7XG4gICAgZ3JhcGhDYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCB1cGRhdGVIb3Zlcik7XG4gICAgZ3JhcGhDYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmxlYXZlJywgKCkgPT4ge1xuICAgICAgdGhpcy5ob3ZlckN1cHMgPSBudWxsO1xuICAgIH0pO1xuXG4gICAgLy8gS2V5Ym9hcmQgc2hvcnRjdXRzXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpIHtcbiAgICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIGNhZmVBdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICAgIGNhZmVBdWRpby5wbGF5KCdjbGljaycpO1xuICAgICAgICAgIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGlmICghdGhpcy5lbEV2ZW50T3ZlcmxheS5jbGFzc0xpc3QuY29udGFpbnMoJ2hpZGRlbicpKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIGNhZmVBdWRpby5wbGF5KCdjbGljaycpO1xuICAgICAgICAgIHRoaXMuZWxFdmVudE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJykge1xuICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICBjYWZlQXVkaW8ucGxheSgnY2xpY2snKTtcbiAgICAgICAgICB0aGlzLnJlc3RhcnQoKTtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycgJiYgZG9jdW1lbnQuYWN0aXZlRWxlbWVudD8udGFnTmFtZSAhPT0gJ0JVVFRPTicpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy5ydW5EYXkoKTtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIHRoaXMuZWxFdmVudE92ZXJsYXkuY2xhc3NMaXN0LmNvbnRhaW5zKCdoaWRkZW4nKSkge1xuICAgICAgICBpZiAoZS5rZXkgPT09ICdBcnJvd0xlZnQnIHx8IGUua2V5ID09PSAnYScgfHwgZS5rZXkgPT09ICdBJykge1xuICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICB0aGlzLnNldFByaWNlKHRoaXMucHJpY2UgLSBQUklDRV9TVEVQLCB0cnVlKTtcbiAgICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ0Fycm93UmlnaHQnIHx8IGUua2V5ID09PSAnZCcgfHwgZS5rZXkgPT09ICdEJykge1xuICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICB0aGlzLnNldFByaWNlKHRoaXMucHJpY2UgKyBQUklDRV9TVEVQLCB0cnVlKTtcbiAgICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJzEnKSB7XG4gICAgICAgICAgdGhpcy5zZXRCdWxrVGllcignc3RhbmRhcmQnLCB0cnVlKTtcbiAgICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJzInKSB7XG4gICAgICAgICAgdGhpcy5zZXRCdWxrVGllcignY3JhdGUnLCB0cnVlKTtcbiAgICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJzMnKSB7XG4gICAgICAgICAgdGhpcy5zZXRCdWxrVGllcignY29vcCcsIHRydWUpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHJlc2l6ZUFsbCgpOiB2b2lkIHtcbiAgICB0aGlzLmdyYXBoUmVuZGVyZXIucmVzaXplKCk7XG4gICAgdGhpcy5raW9za1JlbmRlcmVyLnJlc2l6ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVNdXRlSWNvbigpOiB2b2lkIHtcbiAgICBjb25zdCBtdXRlZCA9IGNhZmVBdWRpby5pc011dGVkKCk7XG4gICAgdGhpcy5lbE11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdcdUQ4M0RcdUREMDcnIDogJ1x1RDgzRFx1REQwQSc7XG4gICAgdGhpcy5lbE11dGUuc2V0QXR0cmlidXRlKCdhcmlhLXByZXNzZWQnLCBTdHJpbmcobXV0ZWQpKTtcbiAgfVxuXG4gIHN0YXJ0R2FtZSgpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICBkb2N1bWVudC5ib2R5LmNsYXNzTGlzdC5yZW1vdmUoJ2lzLXRpdGxlJyk7XG4gICAgdGhpcy5lbFRpdGxlT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsRW5kT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsRXZlbnRPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMucmVzaXplQWxsKCk7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgfVxuXG4gIHJlc3RhcnQoKTogdm9pZCB7XG4gICAgdGhpcy5kYXkgPSAxO1xuICAgIHRoaXMucHJpY2UgPSA1LjA7XG4gICAgdGhpcy5idWxrVGllciA9ICdzdGFuZGFyZCc7XG4gICAgdGhpcy5sb2NhdGlvbklkID0gJ3NpZGV3YWxrJztcbiAgICB0aGlzLnJhaW55RGF5RnVuZCA9IFNUQVJUSU5HX1JBSU5ZX0RBWV9GVU5EO1xuICAgIHRoaXMuY3VtdWxhdGl2ZVByb2ZpdCA9IDA7XG4gICAgdGhpcy5oaXN0b3J5ID0gW107XG4gICAgdGhpcy5zaG93bkV2ZW50cy5jbGVhcigpO1xuICAgIHRoaXMud29uID0gZmFsc2U7XG4gICAgdGhpcy5iYW5rcnVwdCA9IGZhbHNlO1xuICAgIHRoaXMubXVsdGlTaW1SZW1haW5pbmcgPSAwO1xuICAgIHRoaXMuc2ltU3dlZXBUaW1lciA9IDA7XG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG5cbiAgICBkb2N1bWVudC5ib2R5LmNsYXNzTGlzdC5yZW1vdmUoJ2lzLXRpdGxlJyk7XG4gICAgdGhpcy5lbFRpdGxlT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsRW5kT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsRXZlbnRPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZWxMZWRnZXIudGV4dENvbnRlbnQgPSAnRnJlc2ggMTQtZGF5IHJ1biEgRmluZCB0aGUgc3dlZXQgc3BvdCAmIGJ1aWxkIHlvdXIgZnVuZC4nO1xuICAgIHRoaXMuZWxMZWRnZXIuY2xhc3NOYW1lID0gJ2xlZGdlci10aWNrZXInO1xuICAgIHRoaXMucmVzaXplQWxsKCk7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgfVxuXG4gIHNldFByaWNlKG5leHRQcmljZTogbnVtYmVyLCB3aXRoU2Z4ID0gZmFsc2UpOiB2b2lkIHtcbiAgICBjb25zdCBjbGFtcGVkID0gTWF0aC5tYXgoTUlOX1BSSUNFLCBNYXRoLm1pbihNQVhfUFJJQ0UsIE1hdGgucm91bmQobmV4dFByaWNlICogNCkgLyA0KSk7XG4gICAgaWYgKGNsYW1wZWQgPT09IHRoaXMucHJpY2UpIHJldHVybjtcbiAgICB0aGlzLnByaWNlID0gY2xhbXBlZDtcbiAgICBpZiAod2l0aFNmeCkge1xuICAgICAgY2FmZUF1ZGlvLnBsYXkoJ3RpY2snLCB7IHZvbHVtZTogMC40NSwgaml0dGVyOiAwLjA4IH0pO1xuICAgIH1cbiAgICB0aGlzLnN5bmNVSSgpO1xuICB9XG5cbiAgc2V0QnVsa1RpZXIodGllcjogQnVsa1RpZXJJZCwgd2l0aFNmeCA9IGZhbHNlKTogdm9pZCB7XG4gICAgdGhpcy5idWxrVGllciA9IHRpZXI7XG4gICAgaWYgKHdpdGhTZngpIHtcbiAgICAgIGNhZmVBdWRpby5wbGF5KCdkZWFsJywgeyB2b2x1bWU6IDAuNTUgfSk7XG4gICAgfVxuICAgIHRoaXMuc3luY1VJKCk7XG4gIH1cblxuICBzZXRMb2NhdGlvbihsb2M6IExvY2F0aW9uSWQsIHdpdGhTZnggPSBmYWxzZSk6IHZvaWQge1xuICAgIHRoaXMubG9jYXRpb25JZCA9IGxvYztcbiAgICBpZiAod2l0aFNmeCkge1xuICAgICAgY2FmZUF1ZGlvLnBsYXkoJ2NsaWNrJywgeyB2b2x1bWU6IDAuNiB9KTtcbiAgICB9XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgfVxuXG4gIHJ1bkRheSgpOiBEYXlSZWNvcmQgfCBudWxsIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuIG51bGw7XG4gICAgaWYgKCF0aGlzLmVsRXZlbnRPdmVybGF5LmNsYXNzTGlzdC5jb250YWlucygnaGlkZGVuJykpIHJldHVybiBudWxsO1xuXG4gICAgY29uc3QgcmVjb3JkID0gc2ltdWxhdGVEYXlPdXRjb21lKFxuICAgICAgdGhpcy5kYXksXG4gICAgICB0aGlzLnByaWNlLFxuICAgICAgdGhpcy5idWxrVGllcixcbiAgICAgIHRoaXMubG9jYXRpb25JZCxcbiAgICAgIHRoaXMucmFpbnlEYXlGdW5kXG4gICAgKTtcblxuICAgIHRoaXMuaGlzdG9yeS5wdXNoKHJlY29yZCk7XG4gICAgdGhpcy5yYWlueURheUZ1bmQgPSByZWNvcmQucmFpbnlEYXlBZnRlcjtcbiAgICB0aGlzLmN1bXVsYXRpdmVQcm9maXQgPSByb3VuZENlbnRzKHRoaXMuY3VtdWxhdGl2ZVByb2ZpdCArIHJlY29yZC5uZXRQcm9maXQpO1xuXG4gICAgLy8gVmlzdWFsICYgYXVkaW8gZmVlZGJhY2tcbiAgICB0aGlzLnNpbVN3ZWVwVGltZXIgPSAwLjY7XG4gICAgdGhpcy5zaW1Td2VlcFRhcmdldEN1cHMgPSByZWNvcmQuY3Vwc1NvbGQ7XG4gICAgdGhpcy5raW9za1JlbmRlcmVyLnRyaWdnZXJEYXlCdXJzdChyZWNvcmQubmV0UHJvZml0LCByZWNvcmQuY3Vwc1NvbGQpO1xuXG4gICAgaWYgKHJlY29yZC5uZXRQcm9maXQgPj0gMCkge1xuICAgICAgY2FmZUF1ZGlvLnBsYXkoJ2Nhc2gnLCB7IHZvbHVtZTogMC42NSB9KTtcbiAgICAgIHRoaXMuZWxMZWRnZXIudGV4dENvbnRlbnQgPSBgRGF5ICR7cmVjb3JkLmRheX06IFNvbGQgJHtyZWNvcmQuY3Vwc1NvbGR9IGN1cHMgXHUwMEI3IFJldiAke2Zvcm1hdE1vbmV5KHJlY29yZC5yZXZlbnVlKX0gXHUwMEI3IFByb2ZpdCAke2Zvcm1hdE1vbmV5RXhhY3QocmVjb3JkLm5ldFByb2ZpdCwgdHJ1ZSl9YDtcbiAgICAgIHRoaXMuZWxMZWRnZXIuY2xhc3NOYW1lID0gJ2xlZGdlci10aWNrZXIgcG9zJztcbiAgICB9IGVsc2Uge1xuICAgICAgY2FmZUF1ZGlvLnBsYXkoJ2xvc3MnLCB7IHZvbHVtZTogMC42NSB9KTtcbiAgICAgIHRoaXMuZWxMZWRnZXIudGV4dENvbnRlbnQgPSBgRGF5ICR7cmVjb3JkLmRheX06IFNvbGQgJHtyZWNvcmQuY3Vwc1NvbGR9IGN1cHMgXHUwMEI3IExvc3MgJHtmb3JtYXRNb25leUV4YWN0KHJlY29yZC5uZXRQcm9maXQsIHRydWUpfSAoUmFpbnktRGF5IGN1c2hpb25lZCEpYDtcbiAgICAgIHRoaXMuZWxMZWRnZXIuY2xhc3NOYW1lID0gJ2xlZGdlci10aWNrZXIgbmVnJztcbiAgICB9XG5cbiAgICAvLyBDaGVjayBiYW5rcnVwdGN5XG4gICAgaWYgKHRoaXMucmFpbnlEYXlGdW5kIDwgMCkge1xuICAgICAgdGhpcy5iYW5rcnVwdCA9IHRydWU7XG4gICAgICB0aGlzLndvbiA9IGZhbHNlO1xuICAgICAgdGhpcy5tdWx0aVNpbVJlbWFpbmluZyA9IDA7XG4gICAgICB0aGlzLmZpbmlzaFJ1bigpO1xuICAgICAgcmV0dXJuIHJlY29yZDtcbiAgICB9XG5cbiAgICAvLyBBZHZhbmNlIGRheSBvciBjb21wbGV0ZSAxNC1kYXkgcnVuXG4gICAgaWYgKHRoaXMuZGF5ID49IE1BWF9EQVlTKSB7XG4gICAgICB0aGlzLndvbiA9IHRydWU7XG4gICAgICB0aGlzLmJhbmtydXB0ID0gZmFsc2U7XG4gICAgICB0aGlzLm11bHRpU2ltUmVtYWluaW5nID0gMDtcbiAgICAgIHRoaXMuZmluaXNoUnVuKCk7XG4gICAgICByZXR1cm4gcmVjb3JkO1xuICAgIH1cblxuICAgIHRoaXMuZGF5ICs9IDE7XG5cbiAgICAvLyBDaGVjayBpZiBlbnRlcmluZyBhIG1pZC1ydW4gbWFya2V0IGV2ZW50IChEYXkgNiBTdXBwbHkgQ2hhaW4gSGlrZSwgRGF5IDExIEZlc3RpdmFsKVxuICAgIGNvbnN0IG5leHRFdmVudCA9IGdldE1hcmtldEV2ZW50Rm9yRGF5KHRoaXMuZGF5KTtcbiAgICBpZiAobmV4dEV2ZW50LmlkICE9PSAnbm9ybWFsJyAmJiAhdGhpcy5zaG93bkV2ZW50cy5oYXMobmV4dEV2ZW50LmlkKSkge1xuICAgICAgdGhpcy5zaG93bkV2ZW50cy5hZGQobmV4dEV2ZW50LmlkKTtcbiAgICAgIHRoaXMubXVsdGlTaW1SZW1haW5pbmcgPSAwOyAvLyBQYXVzZSBtdWx0aS1kYXkgc2ltIHNvIHBsYXllciBjYW4gYWRhcHQhXG4gICAgICB0aGlzLnNob3dFdmVudE1vZGFsKG5leHRFdmVudC50aXRsZSwgbmV4dEV2ZW50LmRlc2NyaXB0aW9uLCBuZXh0RXZlbnQuc2V2ZXJpdHkpO1xuICAgIH1cblxuICAgIHRoaXMuc3luY1VJKCk7XG4gICAgcmV0dXJuIHJlY29yZDtcbiAgfVxuXG4gIHByaXZhdGUgc2hvd0V2ZW50TW9kYWwodGl0bGU6IHN0cmluZywgYm9keTogc3RyaW5nLCBzZXZlcml0eTogJ2luZm8nIHwgJ3dhcm5pbmcnIHwgJ2JvbnVzJyk6IHZvaWQge1xuICAgIHRoaXMuZWxFdmVudFRpdGxlLnRleHRDb250ZW50ID0gdGl0bGU7XG4gICAgdGhpcy5lbEV2ZW50VGl0bGUuY2xhc3NOYW1lID0gYG1vZGFsLXRpdGxlICR7c2V2ZXJpdHkgPT09ICd3YXJuaW5nJyA/ICd3YXJuJyA6ICd3aW4nfWA7XG4gICAgdGhpcy5lbEV2ZW50Qm9keS50ZXh0Q29udGVudCA9IGJvZHk7XG4gICAgdGhpcy5lbEV2ZW50SWNvbi5zcmMgPVxuICAgICAgc2V2ZXJpdHkgPT09ICd3YXJuaW5nJ1xuICAgICAgICA/ICdhc3NldHMvc3ByaXRlcy9mcnVpdF9jcmF0ZS5wbmcnXG4gICAgICAgIDogJ2Fzc2V0cy9zcHJpdGVzL3Ntb290aGllX2N1cC5wbmcnO1xuICAgIHRoaXMuZWxFdmVudE92ZXJsYXkuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgY2FmZUF1ZGlvLnBsYXkoc2V2ZXJpdHkgPT09ICd3YXJuaW5nJyA/ICdhbGVydCcgOiAnZGVhbCcsIHsgdm9sdW1lOiAwLjcyIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBmaW5pc2hSdW4oKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAnZ2FtZW92ZXInO1xuICAgIGNvbnN0IHN0YXJzID0gZ2V0U3RhclJhdGluZyh0aGlzLmN1bXVsYXRpdmVQcm9maXQsIHRoaXMuYmFua3J1cHQpO1xuICAgIGNvbnN0IHRvdGFsQ3VwcyA9IHRoaXMuaGlzdG9yeS5yZWR1Y2UoKHN1bSwgcikgPT4gc3VtICsgci5jdXBzU29sZCwgMCk7XG4gICAgY29uc3QgYmVzdERheSA9IHRoaXMuaGlzdG9yeS5yZWR1Y2UoKGJlc3QsIHIpID0+IE1hdGgubWF4KGJlc3QsIHIubmV0UHJvZml0KSwgLUluZmluaXR5KTtcblxuICAgIGlmICh0aGlzLmJhbmtydXB0KSB7XG4gICAgICB0aGlzLmVsRW5kVGl0bGUudGV4dENvbnRlbnQgPSAnUmFpbnktRGF5IEZ1bmQgRW1wdHkhJztcbiAgICAgIHRoaXMuZWxFbmRUaXRsZS5jbGFzc05hbWUgPSAnbW9kYWwtdGl0bGUgd2Fybic7XG4gICAgICB0aGlzLmVsRW5kU3RhcnMudGV4dENvbnRlbnQgPSAnXHUyNjA2XHUyNjA2XHUyNjA2JztcbiAgICAgIHRoaXMuZWxFbmRCb2R5LnRleHRDb250ZW50ID1cbiAgICAgICAgYFlvdXIga2lvc2sgY2xvc2VkIG9uIERheSAke3RoaXMuZGF5fSBhZnRlciBuZWdhdGl2ZSBtYXJnaW5zIGRyYWluZWQgeW91ciBjdXNoaW9uLiBUcnkga2VlcGluZyBkYWlseSBkZW1hbmQgdG8gdGhlIHJpZ2h0IG9mIHRoZSBCcmVhay1FdmVuIGludGVyc2VjdGlvbiBhbmQgdXNpbmcgQnVsayBEZWFscyBkdXJpbmcgc3VwcGx5IGhpa2VzIWA7XG4gICAgICBjYWZlQXVkaW8ucGxheSgnbG9zcycsIHsgdm9sdW1lOiAwLjc1IH0pO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmVsRW5kVGl0bGUudGV4dENvbnRlbnQgPSAnMTQtRGF5IENhZmUgQ29tcGxldGUhJztcbiAgICAgIHRoaXMuZWxFbmRUaXRsZS5jbGFzc05hbWUgPSAnbW9kYWwtdGl0bGUgd2luJztcbiAgICAgIHRoaXMuZWxFbmRTdGFycy50ZXh0Q29udGVudCA9ICdcdTI2MDUnLnJlcGVhdChzdGFycykgKyAnXHUyNjA2Jy5yZXBlYXQoMyAtIHN0YXJzKTtcbiAgICAgIHRoaXMuZWxFbmRCb2R5LnRleHRDb250ZW50ID1cbiAgICAgICAgc3RhcnMgPT09IDNcbiAgICAgICAgICA/ICdNYXN0ZXIgVW5pdC1FY29ub21pY3MgRW50cmVwcmVuZXVyISBZb3Ugd2VhdGhlcmVkIHRoZSBzdXBwbHkgY2hhaW4gaGlrZSBhbmQgbWF4aW1pemVkIHByb2ZpdCBtYXJnaW5zISdcbiAgICAgICAgICA6IHN0YXJzID49IDFcbiAgICAgICAgICAgID8gJ0dyZWF0IGpvYiBzdGVlcmluZyB0aGUga2lvc2sgdGhyb3VnaCB0aGUgc3VwcGx5IGhpa2UhIENhbiB5b3UgdHVuZSB5b3VyIHByaWNpbmcgJiBidWxrIGRlYWxzIHRvIHJlYWNoICQ5NTArIHByb2ZpdCBmb3IgMyBzdGFycz8nXG4gICAgICAgICAgICA6ICdZb3Ugc3Vydml2ZWQgYWxsIDE0IGRheXMhIE5leHQgcnVuLCByYWlzZSB5b3VyIGNvbnRyaWJ1dGlvbiBtYXJnaW4gYW5kIHN3aXRjaCB0byBCdWxrIERlYWxzIHdoZW4gZGVtYW5kIGlzIGhpZ2guJztcbiAgICAgIGNhZmVBdWRpby5wbGF5KCd3aW4nLCB7IHZvbHVtZTogMC43MiB9KTtcbiAgICB9XG5cbiAgICB0aGlzLmVsRW5kUHJvZml0LnRleHRDb250ZW50ID0gZm9ybWF0TW9uZXlFeGFjdCh0aGlzLmN1bXVsYXRpdmVQcm9maXQsIHRydWUpO1xuICAgIHRoaXMuZWxFbmRGdW5kLnRleHRDb250ZW50ID0gZm9ybWF0TW9uZXlFeGFjdChNYXRoLm1heCgwLCB0aGlzLnJhaW55RGF5RnVuZCkpO1xuICAgIHRoaXMuZWxFbmRDdXBzLnRleHRDb250ZW50ID0gYCR7dG90YWxDdXBzfWA7XG4gICAgdGhpcy5lbEVuZEJlc3QudGV4dENvbnRlbnQgPSBiZXN0RGF5ID4gLUluZmluaXR5ID8gZm9ybWF0TW9uZXlFeGFjdChiZXN0RGF5LCB0cnVlKSA6ICckMC4wMCc7XG5cbiAgICB0aGlzLmVsRW5kT3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLnN5bmNVSSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jVUkoKTogdm9pZCB7XG4gICAgY29uc3QgZWNvbiA9IGNvbXB1dGVFY29ub21pY3ModGhpcy5wcmljZSwgdGhpcy5idWxrVGllciwgdGhpcy5sb2NhdGlvbklkLCB0aGlzLmRheSk7XG4gICAgY29uc3QgZXZlbnQgPSBnZXRNYXJrZXRFdmVudEZvckRheSh0aGlzLmRheSk7XG4gICAgY29uc3Qgd2VlayA9IHRoaXMuZGF5IDw9IDcgPyAxIDogMjtcblxuICAgIC8vIFRvcGJhclxuICAgIHRoaXMuZWxEYXkudGV4dENvbnRlbnQgPSBgRGF5ICR7dGhpcy5kYXl9IC8gJHtNQVhfREFZU30gXHUwMEI3IFdrICR7d2Vla31gO1xuICAgIHRoaXMuZWxFdmVudC50ZXh0Q29udGVudCA9IGV2ZW50LmJhZGdlO1xuICAgIHRoaXMuZWxFdmVudC5jbGFzc05hbWUgPSBgZXZlbnQtcGlsbCR7ZXZlbnQuc2V2ZXJpdHkgPT09ICd3YXJuaW5nJyA/ICcgd2FybmluZycgOiBldmVudC5zZXZlcml0eSA9PT0gJ2JvbnVzJyA/ICcgYm9udXMnIDogJyd9YDtcblxuICAgIHRoaXMuZWxGdW5kLnRleHRDb250ZW50ID0gZm9ybWF0TW9uZXkodGhpcy5yYWlueURheUZ1bmQpO1xuICAgIHRoaXMuZWxGdW5kLmNsYXNzTmFtZSA9IGBodWQtbWV0cmljLXZhbCAke3RoaXMucmFpbnlEYXlGdW5kIDwgNjAgPyAnbmVnJyA6IHRoaXMucmFpbnlEYXlGdW5kIDwgMTEwID8gJ3dhcm4nIDogJ3Bvcyd9YDtcblxuICAgIHRoaXMuZWxQcm9maXQudGV4dENvbnRlbnQgPSBmb3JtYXRNb25leSh0aGlzLmN1bXVsYXRpdmVQcm9maXQsIHRydWUpO1xuICAgIHRoaXMuZWxQcm9maXQuY2xhc3NOYW1lID0gYGh1ZC1tZXRyaWMtdmFsICR7dGhpcy5jdW11bGF0aXZlUHJvZml0ID4gMCA/ICdwb3MnIDogdGhpcy5jdW11bGF0aXZlUHJvZml0IDwgMCA/ICduZWcnIDogJyd9YDtcblxuICAgIC8vIEZvcm11bGEgcmVhZG91dFxuICAgIGlmIChlY29uLmJyZWFrRXZlbkN1cHMgIT09IG51bGwpIHtcbiAgICAgIHRoaXMuZWxGb3JtdWxhLnRleHRDb250ZW50ID0gYEJFID0gJCR7ZWNvbi5kYWlseUZpeGVkQ29zdH0gXHUwMEY3ICgkJHtlY29uLnByaWNlLnRvRml4ZWQoMil9IFx1MjIxMiAkJHtlY29uLnZhcmlhYmxlQ29zdFBlckN1cC50b0ZpeGVkKDIpfSkgPSAke01hdGguY2VpbChlY29uLmJyZWFrRXZlbkN1cHMpfSBjdXBzYDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5lbEZvcm11bGEudGV4dENvbnRlbnQgPSBgQkUgPSBVbnJlYWNoYWJsZSAoUHJpY2UgJCR7ZWNvbi5wcmljZS50b0ZpeGVkKDIpfSBcdTIyNjQgQ29zdCAkJHtlY29uLnZhcmlhYmxlQ29zdFBlckN1cC50b0ZpeGVkKDIpfSlgO1xuICAgIH1cblxuICAgIC8vIExpdmUgUHJvZml0IEdhdWdlXG4gICAgdGhpcy5lbEdhdWdlTmV0LnRleHRDb250ZW50ID0gYCR7Zm9ybWF0TW9uZXlFeGFjdChlY29uLnByb2plY3RlZFByb2ZpdCwgdHJ1ZSl9L2RheWA7XG4gICAgdGhpcy5lbEdhdWdlTmV0LmNsYXNzTmFtZSA9IGBnYXVnZS1tYWluLW51bSAke2Vjb24ucHJvamVjdGVkUHJvZml0ID49IDAgPyAncG9zJyA6ICduZWcnfWA7XG5cbiAgICBjb25zdCBtYXJnaW5MYWJlbCA9XG4gICAgICBlY29uLnByb2plY3RlZFJldmVudWUgPiAwXG4gICAgICAgID8gYE1hcmdpbiAke2Vjb24ucHJvZml0TWFyZ2luUGN0ID49IDAgPyAnKycgOiAnJ30ke2Vjb24ucHJvZml0TWFyZ2luUGN0LnRvRml4ZWQoMSl9JWBcbiAgICAgICAgOiAnTWFyZ2luIDAuMCUnO1xuICAgIHRoaXMuZWxHYXVnZU1hcmdpbi50ZXh0Q29udGVudCA9IG1hcmdpbkxhYmVsO1xuXG4gICAgLy8gTmVlZGxlIG1hcHMgLSQxMjAuLiskMTIwIG9udG8gNCUuLjk2JVxuICAgIGNvbnN0IG5vcm1hbGl6ZWQgPSBNYXRoLm1heCgtMSwgTWF0aC5taW4oMSwgZWNvbi5wcm9qZWN0ZWRQcm9maXQgLyAxMjApKTtcbiAgICBjb25zdCBwY3QgPSA1MCArIG5vcm1hbGl6ZWQgKiA0NjtcbiAgICB0aGlzLmVsR2F1Z2VOZWVkbGUuc3R5bGUubGVmdCA9IGAke3BjdC50b0ZpeGVkKDEpfSVgO1xuXG4gICAgdGhpcy5lbFN0YXRSZXYudGV4dENvbnRlbnQgPSBmb3JtYXRNb25leShlY29uLnByb2plY3RlZFJldmVudWUpO1xuICAgIHRoaXMuZWxTdGF0Q29zdC50ZXh0Q29udGVudCA9IGZvcm1hdE1vbmV5KGVjb24ucHJvamVjdGVkVG90YWxDb3N0KTtcbiAgICB0aGlzLmVsU3RhdENtLnRleHRDb250ZW50ID0gZm9ybWF0TW9uZXlFeGFjdChlY29uLmNvbnRyaWJ1dGlvbk1hcmdpbiwgdHJ1ZSk7XG5cbiAgICAvLyBQcmljZSAmIERlbWFuZCBjb250cm9sc1xuICAgIHRoaXMuZWxQcmljZURpc3BsYXkudGV4dENvbnRlbnQgPSBgJCR7dGhpcy5wcmljZS50b0ZpeGVkKDIpfWA7XG4gICAgdGhpcy5lbFByaWNlU2xpZGVyLnZhbHVlID0gdGhpcy5wcmljZS50b0ZpeGVkKDIpO1xuICAgIHRoaXMuZWxEZW1hbmRSZWFkb3V0LmlubmVySFRNTCA9IGBFbGFzdGljIERlbWFuZDogPHN0cm9uZz4ke2Vjb24ucHJvamVjdGVkRGVtYW5kfSBjdXBzL2RheTwvc3Ryb25nPmA7XG4gICAgdGhpcy5lbE1vb2RDaGlwLnRleHRDb250ZW50ID0gZWNvbi5jdXN0b21lck1vb2Q7XG4gICAgdGhpcy5lbE1vb2RDaGlwLmNsYXNzTmFtZSA9IGBtb29kLWNoaXAgJHtlY29uLm1vb2RUb25lfWA7XG5cbiAgICB0aGlzLmVsVmFyQ29zdFJlYWRvdXQudGV4dENvbnRlbnQgPSBgVmFyIENvc3Q6ICQke2Vjb24udmFyaWFibGVDb3N0UGVyQ3VwLnRvRml4ZWQoMil9L2N1cGA7XG4gICAgdGhpcy5lbEZpeGVkQ29zdFJlYWRvdXQudGV4dENvbnRlbnQgPSBgRml4ZWQ6ICQke2Vjb24uZGFpbHlGaXhlZENvc3R9L2RheWA7XG5cbiAgICAvLyBBY3RpdmUgdGllciAmIGxvY2F0aW9uIGhpZ2hsaWdodHNcbiAgICBmb3IgKGNvbnN0IGJ0biBvZiB0aGlzLnRpZXJCdXR0b25zKSB7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgYnRuLmRhdGFzZXQudGllciA9PT0gdGhpcy5idWxrVGllcik7XG4gICAgfVxuICAgIGZvciAoY29uc3QgYnRuIG9mIHRoaXMubG9jQnV0dG9ucykge1xuICAgICAgYnRuLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIGJ0bi5kYXRhc2V0LmxvYyA9PT0gdGhpcy5sb2NhdGlvbklkKTtcbiAgICB9XG5cbiAgICB0aGlzLmVsQnRuUnVuRGF5LnRleHRDb250ZW50ID0gYFJ1biBEYXkgJHt0aGlzLmRheX1gO1xuICAgIGNvbnN0IHJlbWFpbmluZyA9IE1BWF9EQVlTIC0gdGhpcy5kYXkgKyAxO1xuICAgIHRoaXMuZWxCdG5TaW1NdWx0aS50ZXh0Q29udGVudCA9IHJlbWFpbmluZyA+PSAzID8gJ1NpbSAzIERheXMnIDogYFNpbSAke3JlbWFpbmluZ31kYDtcbiAgfVxuXG4gIHByaXZhdGUgcG9sbEdhbWVwYWQoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLmdwQ29vbGRvd24gPiAwKSB7XG4gICAgICB0aGlzLmdwQ29vbGRvd24gPSBNYXRoLm1heCgwLCB0aGlzLmdwQ29vbGRvd24gLSBkdCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHBhZHMgPSBuYXZpZ2F0b3IuZ2V0R2FtZXBhZHMgPyBuYXZpZ2F0b3IuZ2V0R2FtZXBhZHMoKSA6IFtdO1xuICAgIGNvbnN0IHBhZCA9IHBhZHNbMF07XG4gICAgaWYgKCFwYWQpIHJldHVybjtcblxuICAgIGNvbnN0IGJ0bkEgPSBwYWQuYnV0dG9uc1swXT8ucHJlc3NlZDtcbiAgICBjb25zdCBkTGVmdCA9IHBhZC5idXR0b25zWzE0XT8ucHJlc3NlZCB8fCAocGFkLmF4ZXNbMF0gPz8gMCkgPCAtMC41O1xuICAgIGNvbnN0IGRSaWdodCA9IHBhZC5idXR0b25zWzE1XT8ucHJlc3NlZCB8fCAocGFkLmF4ZXNbMF0gPz8gMCkgPiAwLjU7XG4gICAgY29uc3QgbGIgPSBwYWQuYnV0dG9uc1s0XT8ucHJlc3NlZDtcbiAgICBjb25zdCByYiA9IHBhZC5idXR0b25zWzVdPy5wcmVzc2VkO1xuXG4gICAgaWYgKGJ0bkEpIHtcbiAgICAgIHRoaXMuZ3BDb29sZG93biA9IDAuMjg7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICAgIH0gZWxzZSBpZiAoIXRoaXMuZWxFdmVudE92ZXJsYXkuY2xhc3NMaXN0LmNvbnRhaW5zKCdoaWRkZW4nKSkge1xuICAgICAgICB0aGlzLmVsRXZlbnRPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgfSBlbHNlIGlmICh0aGlzLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJykge1xuICAgICAgICB0aGlzLnJlc3RhcnQoKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMucnVuRGF5KCk7XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycgJiYgdGhpcy5lbEV2ZW50T3ZlcmxheS5jbGFzc0xpc3QuY29udGFpbnMoJ2hpZGRlbicpKSB7XG4gICAgICBpZiAoZExlZnQpIHtcbiAgICAgICAgdGhpcy5ncENvb2xkb3duID0gMC4xNDtcbiAgICAgICAgdGhpcy5zZXRQcmljZSh0aGlzLnByaWNlIC0gUFJJQ0VfU1RFUCwgdHJ1ZSk7XG4gICAgICB9IGVsc2UgaWYgKGRSaWdodCkge1xuICAgICAgICB0aGlzLmdwQ29vbGRvd24gPSAwLjE0O1xuICAgICAgICB0aGlzLnNldFByaWNlKHRoaXMucHJpY2UgKyBQUklDRV9TVEVQLCB0cnVlKTtcbiAgICAgIH0gZWxzZSBpZiAobGIgfHwgcmIpIHtcbiAgICAgICAgdGhpcy5ncENvb2xkb3duID0gMC4yNDtcbiAgICAgICAgY29uc3QgaWR4ID0gQlVMS19USUVSX09SREVSLmluZGV4T2YodGhpcy5idWxrVGllcik7XG4gICAgICAgIGNvbnN0IG5leHRJZHggPSAoaWR4ICsgKHJiID8gMSA6IC0xKSArIEJVTEtfVElFUl9PUkRFUi5sZW5ndGgpICUgQlVMS19USUVSX09SREVSLmxlbmd0aDtcbiAgICAgICAgdGhpcy5zZXRCdWxrVGllcihCVUxLX1RJRVJfT1JERVJbbmV4dElkeF0sIHRydWUpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHN0ZXAoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnBhdXNlZCkgcmV0dXJuO1xuICAgIHRoaXMuZWxhcHNlZFRpbWUgKz0gZHQ7XG5cbiAgICBpZiAodGhpcy5zaW1Td2VlcFRpbWVyID4gMCkge1xuICAgICAgdGhpcy5zaW1Td2VlcFRpbWVyID0gTWF0aC5tYXgoMCwgdGhpcy5zaW1Td2VlcFRpbWVyIC0gZHQpO1xuICAgIH1cblxuICAgIC8vIE11bHRpLWRheSBicmlzayBhdXRvLXN0ZXBwZXJcbiAgICBpZiAodGhpcy5tdWx0aVNpbVJlbWFpbmluZyA+IDAgJiYgdGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgdGhpcy5tdWx0aVNpbURlbGF5IC09IGR0O1xuICAgICAgaWYgKHRoaXMubXVsdGlTaW1EZWxheSA8PSAwKSB7XG4gICAgICAgIHRoaXMubXVsdGlTaW1SZW1haW5pbmcgLT0gMTtcbiAgICAgICAgdGhpcy5tdWx0aVNpbURlbGF5ID0gMC40MjtcbiAgICAgICAgdGhpcy5ydW5EYXkoKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLnBvbGxHYW1lcGFkKGR0KTtcblxuICAgIGNvbnN0IGVjb24gPSBjb21wdXRlRWNvbm9taWNzKHRoaXMucHJpY2UsIHRoaXMuYnVsa1RpZXIsIHRoaXMubG9jYXRpb25JZCwgdGhpcy5kYXkpO1xuICAgIGNvbnN0IGV2ZW50ID0gZ2V0TWFya2V0RXZlbnRGb3JEYXkodGhpcy5kYXkpO1xuICAgIGNvbnN0IHN1cHBseUhpa2VBY3RpdmUgPSBldmVudC5pZCA9PT0gJ3N1cHBseV9oaWtlJztcblxuICAgIGNvbnN0IHNpbVByb2dyZXNzQ3VwcyA9XG4gICAgICB0aGlzLnNpbVN3ZWVwVGltZXIgPiAwXG4gICAgICAgID8gdGhpcy5zaW1Td2VlcFRhcmdldEN1cHMgKiAoMSAtIHRoaXMuc2ltU3dlZXBUaW1lciAvIDAuNilcbiAgICAgICAgOiBudWxsO1xuXG4gICAgdGhpcy5ncmFwaFJlbmRlcmVyLnJlbmRlcihcbiAgICAgIHtcbiAgICAgICAgZWNvbixcbiAgICAgICAgdGltZTogdGhpcy5lbGFwc2VkVGltZSxcbiAgICAgICAgaG92ZXJDdXBzOiB0aGlzLmhvdmVyQ3VwcyxcbiAgICAgICAgc2ltUHJvZ3Jlc3NDdXBzLFxuICAgICAgICBzdXBwbHlIaWtlQWN0aXZlLFxuICAgICAgfSxcbiAgICAgIGR0XG4gICAgKTtcblxuICAgIHRoaXMua2lvc2tSZW5kZXJlci5yZW5kZXIodGhpcy5lbGFwc2VkVGltZSwgZHQsIGVjb24sIHRoaXMuYnVsa1RpZXIsIHN1cHBseUhpa2VBY3RpdmUpO1xuICB9XG5cbiAgcHJpdmF0ZSBsb29wKG5vd01zOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKDAuMDUsIE1hdGgubWF4KDAuMDAxLCAobm93TXMgLSB0aGlzLmxhc3RSYWZNcykgLyAxMDAwKSk7XG4gICAgdGhpcy5sYXN0UmFmTXMgPSBub3dNcztcbiAgICB0aGlzLnN0ZXAoZHQpO1xuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSgodCkgPT4gdGhpcy5sb29wKHQpKTtcbiAgfVxuXG4gIGdldFN0YXRlU25hcHNob3QoKTogR2FtZVN0YXRlU25hcHNob3Qge1xuICAgIGNvbnN0IGVjb24gPSBjb21wdXRlRWNvbm9taWNzKHRoaXMucHJpY2UsIHRoaXMuYnVsa1RpZXIsIHRoaXMubG9jYXRpb25JZCwgdGhpcy5kYXkpO1xuICAgIGNvbnN0IGV2ZW50ID0gZ2V0TWFya2V0RXZlbnRGb3JEYXkodGhpcy5kYXkpO1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgc2NvcmU6IE1hdGgucm91bmQodGhpcy5jdW11bGF0aXZlUHJvZml0KSxcbiAgICAgIGxpdmVzOiBNYXRoLm1heCgwLCBNYXRoLnJvdW5kKHRoaXMucmFpbnlEYXlGdW5kKSksXG4gICAgICBkYXk6IHRoaXMuZGF5LFxuICAgICAgbWF4RGF5czogTUFYX0RBWVMsXG4gICAgICByYWlueURheUZ1bmQ6IHRoaXMucmFpbnlEYXlGdW5kLFxuICAgICAgY3VtdWxhdGl2ZVByb2ZpdDogdGhpcy5jdW11bGF0aXZlUHJvZml0LFxuICAgICAgcHJpY2U6IHRoaXMucHJpY2UsXG4gICAgICBidWxrVGllcjogdGhpcy5idWxrVGllcixcbiAgICAgIGxvY2F0aW9uSWQ6IHRoaXMubG9jYXRpb25JZCxcbiAgICAgIHN1cHBseUhpa2VBY3RpdmU6IGV2ZW50LmlkID09PSAnc3VwcGx5X2hpa2UnLFxuICAgICAgZmVzdGl2YWxBY3RpdmU6IGV2ZW50LmlkID09PSAnZmVzdGl2YWwnLFxuICAgICAgYnJlYWtFdmVuQ3VwczogZWNvbi5icmVha0V2ZW5DdXBzICE9PSBudWxsID8gTWF0aC5jZWlsKGVjb24uYnJlYWtFdmVuQ3VwcykgOiBudWxsLFxuICAgICAgcHJvamVjdGVkRGVtYW5kOiBlY29uLnByb2plY3RlZERlbWFuZCxcbiAgICAgIHByb2plY3RlZERhaWx5UHJvZml0OiBlY29uLnByb2plY3RlZFByb2ZpdCxcbiAgICAgIHByb2ZpdE1hcmdpblBjdDogTWF0aC5yb3VuZChlY29uLnByb2ZpdE1hcmdpblBjdCAqIDEwKSAvIDEwLFxuICAgICAgd29uOiB0aGlzLndvbixcbiAgICAgIGJhbmtydXB0OiB0aGlzLmJhbmtydXB0LFxuICAgICAgcGxheWVyOiB7XG4gICAgICAgIHByaWNlOiB0aGlzLnByaWNlLFxuICAgICAgICBidWxrVGllcjogdGhpcy5idWxrVGllcixcbiAgICAgICAgbG9jYXRpb25JZDogdGhpcy5sb2NhdGlvbklkLFxuICAgICAgfSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSByZWdpc3RlcldpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICBjb25zdCBzZWxmID0gdGhpcztcbiAgICBjb25zdCBoYW5kbGU6IEdhbWVIYW5kbGUgPSB7XG4gICAgICBnZXQgc3RhdGUoKSB7XG4gICAgICAgIHJldHVybiBzZWxmLmdldFN0YXRlU25hcHNob3QoKTtcbiAgICAgIH0sXG4gICAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5yb3VuZChzZWNvbmRzICogNjApKTtcbiAgICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICAgIHNlbGYuc3RlcChkdCk7XG4gICAgICAgIH1cbiAgICAgIH0sXG4gICAgICBwYXVzZSgpIHtcbiAgICAgICAgc2VsZi5wYXVzZWQgPSB0cnVlO1xuICAgICAgfSxcbiAgICAgIHJlc3VtZSgpIHtcbiAgICAgICAgc2VsZi5wYXVzZWQgPSBmYWxzZTtcbiAgICAgIH0sXG4gICAgICBzdGFydEdhbWUoKSB7XG4gICAgICAgIHNlbGYuc3RhcnRHYW1lKCk7XG4gICAgICB9LFxuICAgICAgcmVzdGFydCgpIHtcbiAgICAgICAgc2VsZi5yZXN0YXJ0KCk7XG4gICAgICB9LFxuICAgICAgcnVuRGF5KCkge1xuICAgICAgICByZXR1cm4gc2VsZi5ydW5EYXkoKTtcbiAgICAgIH0sXG4gICAgICBzZXRQcmljZShwOiBudW1iZXIpIHtcbiAgICAgICAgc2VsZi5zZXRQcmljZShwLCBmYWxzZSk7XG4gICAgICB9LFxuICAgICAgc2V0QnVsa1RpZXIodGllcjogQnVsa1RpZXJJZCkge1xuICAgICAgICBzZWxmLnNldEJ1bGtUaWVyKHRpZXIsIGZhbHNlKTtcbiAgICAgIH0sXG4gICAgICBzZXRMb2NhdGlvbihsb2M6IExvY2F0aW9uSWQpIHtcbiAgICAgICAgc2VsZi5zZXRMb2NhdGlvbihsb2MsIGZhbHNlKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgICB3aW5kb3cuZ2FtZSA9IGhhbmRsZTtcbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBib290KCk6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZG9jdW1lbnQuZm9udHMgJiYgZG9jdW1lbnQuZm9udHMucmVhZHkpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgZG9jdW1lbnQuZm9udHMucmVhZHk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBDb250aW51ZSBldmVuIGlmIGZvbnQgcmVhZGluZXNzIHJlamVjdHNcbiAgICB9XG4gIH1cbiAgbmV3IFNtb290aGllQnJlYWtFdmVuR2FtZSgpO1xufVxuXG52b2lkIGJvb3QoKTtcbiJdLAogICJtYXBwaW5ncyI6ICI7O0FBNERBLE1BQU0sMEJBQTBCO0FBR2hDLE1BQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFdBQVMsZ0JBQThDO0FBQ3JELFdBQVEsV0FBK0M7QUFBQSxFQUN6RDtBQUVBLFdBQVMsZ0JBQ1AsU0FDQSxJQUNZO0FBQ1osUUFBSSxpQkFBaUIsSUFBSSxPQUFPLEdBQUc7QUFDakMsYUFBTyxRQUFRLE9BQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsSUFDM0Q7QUFDQSxXQUFPLElBQUksUUFBVyxDQUFDLFNBQVMsV0FBVztBQUN6QyxVQUFJLFVBQVU7QUFDZCxZQUFNLFFBQVEsV0FBVyxNQUFNO0FBQzdCLFlBQUksUUFBUztBQUNiLGtCQUFVO0FBQ1YseUJBQWlCLElBQUksT0FBTztBQUM1QixnQkFBUTtBQUFBLFVBQ047QUFBQSxRQUNGO0FBQ0EsZUFBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxNQUM1QyxHQUFHLHVCQUF1QjtBQUUxQixjQUFRLFFBQVEsRUFDYixLQUFLLEVBQUUsRUFDUDtBQUFBLFFBQ0MsQ0FBQyxVQUFVO0FBQ1QsdUJBQWEsS0FBSztBQUNsQixjQUFJLENBQUMsU0FBUztBQUNaLHNCQUFVO0FBQ1Ysb0JBQVEsS0FBSztBQUFBLFVBQ2Y7QUFBQSxRQUNGO0FBQUEsUUFDQSxDQUFDLFFBQVE7QUFDUCx1QkFBYSxLQUFLO0FBQ2xCLGNBQUksQ0FBQyxTQUFTO0FBQ1osc0JBQVU7QUFDVixtQkFBTyxHQUFHO0FBQUEsVUFDWjtBQUFBLFFBQ0Y7QUFBQSxNQUNGO0FBQUEsSUFDSixDQUFDO0FBQUEsRUFDSDtBQUVBLFdBQVMsaUJBQW9CLEtBQWEsY0FBb0I7QUFDNUQsUUFBSTtBQUNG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
