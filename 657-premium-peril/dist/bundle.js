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

  // ../tmp/pf-build-phaser-shim-akP2zX/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-akP2zX/phaser-global-shim.cjs"(exports, module) {
      module.exports = globalThis.Phaser;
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
  var SoundController = class {
    audio;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.65,
        muteStorageKey: "premium_peril_muted",
        defaultSfxMinGapMs: 45
      });
    }
    async initAndUnlock() {
      this.audio.unlock();
      if (!this.loaded) {
        this.loaded = true;
        await this.audio.load({
          bgm: "assets/audio/bgm_actuarial.mp3",
          select: "assets/audio/sfx_select.wav",
          scale: "assets/audio/sfx_scale.wav",
          cash: "assets/audio/sfx_cash.wav",
          alert: "assets/audio/sfx_alert.wav",
          shield: "assets/audio/sfx_shield.wav",
          strain: "assets/audio/sfx_strain.wav",
          complete: "assets/audio/sfx_complete.wav"
        });
      }
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 600 });
      }
    }
    play(key, opts) {
      if (!this.loaded) return;
      this.audio.playSfx(key, opts);
    }
    toggleMute() {
      const muted = this.audio.toggleMute();
      return muted;
    }
    isMuted() {
      return this.audio.isMuted();
    }
  };

  // src/data.ts
  var STARTING_SAVINGS = 1500;
  var ANNUAL_BUDGET = 6600;
  var SAVINGS_APY = 0.04;
  var DEBT_APR = 0.22;
  var BASE_PLANNING_SCORE = 650;
  var TIER_ORDER = ["bronze", "silver", "gold"];
  var INSURANCE_TIERS = {
    bronze: {
      id: "bronze",
      name: "Bronze HDHP",
      tagline: "Low Premium \xB7 High Deductible",
      annualPremium: 2400,
      monthlyPremium: 200,
      deductible: 4e3,
      copay: 50,
      coinsuranceRate: 0.3,
      oopMax: 7500,
      shieldFrame: 0,
      colorHex: "#cd7f32",
      colorInt: 13467442
    },
    silver: {
      id: "silver",
      name: "Silver Balanced",
      tagline: "Balanced Premium \xB7 Moderate Shield",
      annualPremium: 4200,
      monthlyPremium: 350,
      deductible: 1500,
      copay: 30,
      coinsuranceRate: 0.2,
      oopMax: 4500,
      shieldFrame: 1,
      colorHex: "#38bdf8",
      colorInt: 3718648
    },
    gold: {
      id: "gold",
      name: "Gold Premier",
      tagline: "High Premium \xB7 Low Deductible",
      annualPremium: 6e3,
      monthlyPremium: 500,
      deductible: 500,
      copay: 15,
      coinsuranceRate: 0.1,
      oopMax: 2200,
      shieldFrame: 2,
      colorHex: "#f59e0b",
      colorInt: 16096779
    }
  };
  var YEAR_SCENARIOS = [
    {
      year: 1,
      name: "The Quiet Year",
      subtitle: "Routine checkups & light wear",
      outlookHint: "Actuarial forecast looks calm: routine wellness visits expected with very low probability of a major claim. Great year to build liquid savings.",
      trueRisk: "low",
      routineVisits: 2,
      routineBilled: 440,
      majorEventTitle: "Annual Wellness & Dental Checkup",
      majorEventMonth: 9,
      majorClaimBilled: 0,
      majorTokenFrame: 0,
      microEvent: {
        id: "flat_tire",
        title: "Sudden Tire Blowout & Alignment",
        description: "A highway pothole ruins two tires and knocks out alignment. Auto insurance does not cover wear/pothole tire replacement\u2014cash reserves are tested.",
        cost: 360,
        month: 5,
        tokenFrame: 3
      }
    },
    {
      year: 2,
      name: "Minor Fender-Bender",
      subtitle: "Moderate collision & urgent care",
      outlookHint: "Regional claim indices are ticking up: heavier commuting increases odds of a moderate auto collision or urgent care visit that tests your deductible.",
      trueRisk: "moderate",
      routineVisits: 2,
      routineBilled: 480,
      majorEventTitle: "Intersection Fender-Bender & ER Check",
      majorEventMonth: 8,
      majorClaimBilled: 5200,
      majorTokenFrame: 1,
      microEvent: {
        id: "alternator",
        title: "Car Alternator & Battery Breakdown",
        description: "Your car stalls outside work and needs an immediate alternator and battery swap to keep commuting.",
        cost: 580,
        month: 4,
        tokenFrame: 3
      }
    },
    {
      year: 3,
      name: "Major Hospital Emergency",
      subtitle: "Catastrophic surgery & inpatient care",
      outlookHint: "Tail-risk alert: actuarial stress-test year. A sudden catastrophic hospital bill could occur\u2014coinsurance and your Out-of-Pocket Max will be decisive.",
      trueRisk: "high",
      routineVisits: 3,
      routineBilled: 720,
      majorEventTitle: "Emergency Appendectomy & Hospital Stay",
      majorEventMonth: 9,
      majorClaimBilled: 36e3,
      majorTokenFrame: 2,
      microEvent: {
        id: "urgent_rx",
        title: "Out-of-Network Ambulance & Urgent Rx",
        description: "An unexpected late-night urgent clinic & out-of-network transport surcharge arrives separately from your main policy.",
        cost: 920,
        month: 5,
        tokenFrame: 3
      }
    }
  ];
  function formatMoney(amount) {
    const rounded = Math.round(amount);
    const sign = rounded < 0 ? "-" : "";
    return `${sign}$${Math.abs(rounded).toLocaleString("en-US")}`;
  }
  function getBudgetSplit(tierId, allocPct) {
    const tier = INSURANCE_TIERS[tierId];
    const premium = tier.annualPremium;
    const remaining = Math.max(0, ANNUAL_BUDGET - premium);
    const clamped = Math.max(0, Math.min(100, allocPct));
    const deposit = Math.round(remaining * clamped / 100);
    const cushion = remaining - deposit;
    return { premium, remaining, deposit, cushion };
  }
  function calculateYearBreakdown(params) {
    const {
      scenario,
      tierId,
      allocPct,
      forecast,
      startingSavings,
      startingDebt,
      microEventPaidFromSavings
    } = params;
    const tier = INSURANCE_TIERS[tierId];
    const { premium, deposit, cushion } = getBudgetSplit(tierId, allocPct);
    const interestEarned = Math.round(Math.max(0, startingSavings) * SAVINGS_APY);
    let liquid = startingSavings + interestEarned + deposit;
    let debt = startingDebt;
    const debtInterestPaid = Math.round(debt * DEBT_APR);
    debt += debtInterestPaid;
    const rawCopays = scenario.routineVisits * tier.copay;
    const copaysPaid = Math.min(rawCopays, tier.oopMax);
    let oopSoFar = copaysPaid;
    let deductiblePaid = 0;
    let coinsurancePaid = 0;
    let oopCappedAtMax = false;
    if (scenario.majorClaimBilled > 0) {
      const remainingOopCap = Math.max(0, tier.oopMax - oopSoFar);
      deductiblePaid = Math.min(scenario.majorClaimBilled, tier.deductible, remainingOopCap);
      oopSoFar += deductiblePaid;
      const afterDeductible = Math.max(0, scenario.majorClaimBilled - deductiblePaid);
      const rawCoinsurance = Math.round(afterDeductible * tier.coinsuranceRate);
      const capLeft = Math.max(0, tier.oopMax - oopSoFar);
      if (rawCoinsurance >= capLeft && rawCoinsurance > 0) {
        coinsurancePaid = capLeft;
        oopCappedAtMax = true;
      } else {
        coinsurancePaid = rawCoinsurance;
      }
      oopSoFar += coinsurancePaid;
    }
    const totalBilled = scenario.routineBilled + scenario.majorClaimBilled;
    const playerInsuranceOop = copaysPaid + deductiblePaid + coinsurancePaid;
    const totalInsurerPaid = Math.max(0, totalBilled - playerInsuranceOop);
    const microCost = scenario.microEvent.cost;
    if (microEventPaidFromSavings) {
      liquid -= microCost;
    } else {
      debt += microCost;
    }
    liquid -= playerInsuranceOop;
    if (liquid < 0) {
      debt += Math.abs(liquid);
      liquid = 0;
    }
    const totalAnnualCost = premium + playerInsuranceOop + microCost + debtInterestPaid;
    const forecastCorrect = forecast === scenario.trueRisk;
    const coverageGapTriggered = debt >= 1200;
    const strainDelta = debt > 0 ? Math.min(55, Math.round(debt / 70) + 12) : -15;
    return {
      year: scenario.year,
      tierId,
      forecast,
      forecastCorrect,
      annualPremium: premium,
      savingsDeposited: deposit,
      discretionaryBuffer: cushion,
      interestEarned,
      totalBilled,
      copaysPaid,
      deductiblePaid,
      coinsurancePaid,
      oopCappedAtMax,
      totalInsurerPaid,
      playerInsuranceOop,
      microEventCost: microCost,
      microEventPaidFromSavings,
      debtInterestPaid,
      totalAnnualCost,
      endingSavings: Math.round(liquid),
      endingDebt: Math.round(debt),
      strainDelta,
      coverageGapTriggered
    };
  }
  function simulateFixedTierAllYears(tierId) {
    let savings = STARTING_SAVINGS;
    let debt = 0;
    let totalPremiums = 0;
    let totalOop = 0;
    let totalCost = 0;
    let peakDebt = 0;
    for (const scenario of YEAR_SCENARIOS) {
      const res = calculateYearBreakdown({
        scenario,
        tierId,
        allocPct: 80,
        forecast: scenario.trueRisk,
        startingSavings: savings,
        startingDebt: debt,
        microEventPaidFromSavings: true
      });
      totalPremiums += res.annualPremium;
      totalOop += res.playerInsuranceOop + res.microEventCost;
      totalCost += res.totalAnnualCost;
      savings = res.endingSavings;
      debt = res.endingDebt;
      if (debt > peakDebt) peakDebt = debt;
    }
    return {
      label: `All-${INSURANCE_TIERS[tierId].name.split(" ")[0]}`,
      isPlayer: false,
      totalPremiums,
      totalOop,
      totalCost,
      endingSavings: savings,
      peakDebt
    };
  }
  function computeFinalSummary(history) {
    const totalPremiums = history.reduce((s, y) => s + y.annualPremium, 0);
    const totalOop = history.reduce(
      (s, y) => s + y.playerInsuranceOop + y.microEventCost,
      0
    );
    const totalCost = history.reduce((s, y) => s + y.totalAnnualCost, 0);
    const totalInsurerPaid = history.reduce((s, y) => s + y.totalInsurerPaid, 0);
    const last = history[history.length - 1];
    const endingSavings = last ? last.endingSavings : STARTING_SAVINGS;
    const endingDebt = last ? last.endingDebt : 0;
    const peakDebt = history.reduce((m, y) => Math.max(m, y.endingDebt), 0);
    const zeroDebtBonus = peakDebt === 0 ? 150 : 0;
    const correctForecasts = history.filter((y) => y.forecastCorrect).length;
    const forecastBonus = correctForecasts * 50;
    const efficiencyBonus = totalCost <= 18800 ? 120 : totalCost <= 20500 ? 75 : totalCost <= 22e3 ? 35 : 0;
    const strainPenalty = history.reduce(
      (p, y) => p + (y.endingDebt > 0 ? Math.min(120, Math.round(y.endingDebt / 35)) : 0),
      0
    );
    const rawScore = BASE_PLANNING_SCORE + zeroDebtBonus + forecastBonus + efficiencyBonus + Math.min(80, Math.round(endingSavings / 60)) - strainPenalty;
    const finalScore = Math.max(100, Math.min(1e3, rawScore));
    let grade = "C";
    if (finalScore >= 900) grade = "S";
    else if (finalScore >= 800) grade = "A";
    else if (finalScore >= 680) grade = "B";
    else if (finalScore >= 520) grade = "C";
    else grade = "D";
    const playerRow = {
      label: "Your Plan",
      isPlayer: true,
      totalPremiums,
      totalOop,
      totalCost,
      endingSavings,
      peakDebt
    };
    const comparisons = [
      playerRow,
      simulateFixedTierAllYears("bronze"),
      simulateFixedTierAllYears("silver"),
      simulateFixedTierAllYears("gold")
    ];
    return {
      totalCost,
      totalPremiums,
      totalOop,
      totalInsurerPaid,
      endingSavings,
      endingDebt,
      peakDebt,
      zeroDebtBonus,
      forecastBonus,
      efficiencyBonus,
      finalScore,
      grade,
      comparisons
    };
  }

  // src/scenes/WorkbenchScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());
  var WorkbenchScene = class extends import_phaser.default.Scene {
    bg;
    scaleGfx;
    timelineGfx;
    shieldSprite;
    leftLabelTitle;
    leftLabelVal;
    rightLabelTitle;
    rightLabelVal;
    centerStatusText;
    monthTexts = [];
    callouts = [];
    droppedTokens = [];
    // Physics state for Balance Scale Fulcrum
    beamAngle = 0;
    // radians
    beamAngularVel = 0;
    targetBeamAngle = 0;
    shieldPulse = 0;
    strainFlash = 0;
    elapsed = 0;
    // Layout geometry (computed in layout())
    cx = 640;
    cy = 360;
    scaleUnit = 1;
    pivotY = 260;
    beamHalfLen = 155;
    panDrop = 98;
    visualState = {
      tierId: "silver",
      annualPremium: 4200,
      deductible: 1500,
      oopMax: 4500,
      projectedSavings: 3420,
      debt: 0,
      strain: 0,
      simulating: false,
      simMonth: 0,
      year: 1
    };
    readyCallback;
    constructor() {
      super({ key: "WorkbenchScene" });
    }
    setReadyCallback(cb) {
      this.readyCallback = cb;
    }
    preload() {
      this.load.image("desk_bg", "assets/backgrounds/desk_bg.png");
      this.load.spritesheet("shields", "assets/sprites/shield_emblems_4x1.png", {
        frameWidth: 256,
        frameHeight: 256
      });
      this.load.spritesheet("tokens", "assets/sprites/event_tokens_4x1.png", {
        frameWidth: 256,
        frameHeight: 256
      });
    }
    create() {
      this.callouts = [];
      this.droppedTokens = [];
      this.monthTexts = [];
      this.beamAngle = 0;
      this.beamAngularVel = 0;
      this.shieldPulse = 0;
      this.strainFlash = 0;
      this.elapsed = 0;
      this.bg = this.add.image(0, 0, "desk_bg").setOrigin(0.5);
      this.scaleGfx = this.add.graphics();
      this.timelineGfx = this.add.graphics();
      this.shieldSprite = this.add.image(0, 0, "shields", INSURANCE_TIERS[this.visualState.tierId].shieldFrame).setOrigin(0.5).setDepth(12);
      const titleStyle = {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "12px",
        fontStyle: "bold",
        color: "#94a3b8",
        align: "center"
      };
      const valStyle = {
        fontFamily: "SpaceMono, monospace",
        fontSize: "17px",
        fontStyle: "bold",
        color: "#f8fafc",
        align: "center",
        stroke: "#09111e",
        strokeThickness: 4
      };
      this.leftLabelTitle = this.add.text(0, 0, "FIXED PREMIUM", titleStyle).setOrigin(0.5).setDepth(14);
      this.leftLabelVal = this.add.text(0, 0, "$4,200/yr", { ...valStyle, color: "#e2b354" }).setOrigin(0.5).setDepth(14);
      this.rightLabelTitle = this.add.text(0, 0, "DEDUCTIBLE / RISK", titleStyle).setOrigin(0.5).setDepth(14);
      this.rightLabelVal = this.add.text(0, 0, "$1,500 ded", { ...valStyle, color: "#38bdf8" }).setOrigin(0.5).setDepth(14);
      this.centerStatusText = this.add.text(0, 0, "BALANCED FULCRUM", {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "13px",
        fontStyle: "bold",
        color: "#2dd4bf",
        stroke: "#09111e",
        strokeThickness: 4
      }).setOrigin(0.5).setDepth(14);
      const months = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
      for (const m of months) {
        const mt = this.add.text(0, 0, m, {
          fontFamily: "SpaceMono, monospace",
          fontSize: "11px",
          fontStyle: "bold",
          color: "#64748b"
        }).setOrigin(0.5).setDepth(10);
        this.monthTexts.push(mt);
      }
      this.layout(this.scale.width, this.scale.height);
      this.scale.on("resize", this.handleResize, this);
      this.events.once("shutdown", () => {
        this.scale.off("resize", this.handleResize, this);
        this.clearTokens();
        this.clearCallouts();
      });
      this.recomputeTargetAngle();
      this.drawWorkbench();
      this.readyCallback?.();
    }
    handleResize(gameSize) {
      this.layout(gameSize.width, gameSize.height);
    }
    layout(width, height) {
      if (!this.bg) return;
      this.cx = width * 0.5;
      const hudOffset = height < 480 ? 22 : 34;
      this.cy = height * 0.5 + hudOffset * 0.45;
      const bgScale = Math.max(width / 2048, height / 1024);
      this.bg.setPosition(width * 0.5, height * 0.5).setScale(bgScale);
      const panelReserve = width <= 960 ? 495 : 620;
      const openW = Math.max(240, width - panelReserve);
      const openH = Math.max(220, height - (height < 480 ? 90 : 140));
      this.scaleUnit = Math.min(openW / 420, openH / 360, 1.18);
      this.scaleUnit = Math.max(0.56, this.scaleUnit);
      this.beamHalfLen = 148 * this.scaleUnit;
      this.panDrop = 88 * this.scaleUnit;
      this.pivotY = this.cy - 64 * this.scaleUnit;
      const shieldScale = 0.29 * this.scaleUnit;
      this.shieldSprite.setPosition(this.cx, this.pivotY + 60 * this.scaleUnit).setScale(shieldScale);
      this.centerStatusText.setPosition(this.cx, this.pivotY + 146 * this.scaleUnit);
      this.centerStatusText.setFontSize(Math.max(11, Math.round(13 * this.scaleUnit)));
      const titlePx = Math.max(10, Math.round(11.5 * this.scaleUnit));
      const valPx = Math.max(13, Math.round(16 * this.scaleUnit));
      this.leftLabelTitle.setFontSize(titlePx);
      this.leftLabelVal.setFontSize(valPx);
      this.rightLabelTitle.setFontSize(titlePx);
      this.rightLabelVal.setFontSize(valPx);
      const trackW = Math.min(openW * 0.9, 380 * this.scaleUnit);
      const trackY = Math.min(height - 24, this.pivotY + 206 * this.scaleUnit);
      const startX = this.cx - trackW * 0.5;
      for (let i = 0; i < this.monthTexts.length; i++) {
        const mx = startX + trackW * i / 11;
        this.monthTexts[i].setPosition(mx, trackY + 14);
      }
      this.drawWorkbench();
    }
    syncState(next) {
      const tierChanged = next.tierId !== this.visualState.tierId;
      this.visualState = { ...next };
      if (this.shieldSprite && this.shieldSprite.scene) {
        const tier = INSURANCE_TIERS[next.tierId];
        this.shieldSprite.setFrame(tier.shieldFrame);
        if (tierChanged) {
          this.shieldPulse = 1;
          this.beamAngularVel += next.tierId === "gold" ? -0.9 : next.tierId === "bronze" ? 0.9 : 0.35;
        }
        this.leftLabelVal.setText(`${formatMoney(next.annualPremium)}/yr`);
        this.rightLabelVal.setText(`${formatMoney(next.deductible)} ded`);
      }
      this.recomputeTargetAngle();
    }
    dropEventToken(frame, label, color, weightImpulse = 1.1) {
      if (!this.scene || !this.scaleGfx) return;
      const rightX = this.cx + Math.cos(this.beamAngle) * this.beamHalfLen;
      const rightPanY = this.pivotY + Math.sin(this.beamAngle) * this.beamHalfLen + this.panDrop;
      const offsetX = (this.droppedTokens.length % 3 - 1) * 20 * this.scaleUnit;
      const sprite = this.add.image(rightX + offsetX, rightPanY - 120 * this.scaleUnit, "tokens", frame).setScale(0.21 * this.scaleUnit).setDepth(13);
      this.droppedTokens.push({
        sprite,
        vy: 40,
        landed: false,
        offsetX,
        targetYOffset: -18 * this.scaleUnit - Math.min(2, this.droppedTokens.length) * 8 * this.scaleUnit,
        alpha: 1
      });
      this.beamAngularVel += weightImpulse;
      this.spawnCallout(rightX, rightPanY - 40 * this.scaleUnit, label, color);
    }
    pulseShield(label) {
      this.shieldPulse = 1.25;
      if (label && this.shieldSprite) {
        this.spawnCallout(this.cx, this.pivotY + 12 * this.scaleUnit, label, "#2dd4bf");
      }
    }
    flashStrain(label) {
      this.strainFlash = 1.2;
      this.beamAngularVel += 1.2;
      if (label) {
        this.spawnCallout(this.cx, this.pivotY + 12 * this.scaleUnit, label, "#f45b69");
      }
    }
    spawnCallout(x, y, text, color = "#f8fafc") {
      if (!this.add) return;
      const obj = this.add.text(x, y, text, {
        fontFamily: "SpaceMono, monospace",
        fontSize: `${Math.max(12, Math.round(14 * this.scaleUnit))}px`,
        fontStyle: "bold",
        color,
        stroke: "#08101c",
        strokeThickness: 4
      }).setOrigin(0.5).setDepth(20);
      this.callouts.push({ text: obj, vy: -34, life: 0, maxLife: 1.8 });
    }
    clearTokens() {
      for (const t of this.droppedTokens) {
        t.sprite.destroy();
      }
      this.droppedTokens = [];
    }
    clearCallouts() {
      for (const c of this.callouts) {
        c.text.destroy();
      }
      this.callouts = [];
    }
    recomputeTargetAngle() {
      const premiumWeight = this.visualState.annualPremium;
      const bufferRatio = Math.min(
        1,
        this.visualState.projectedSavings / Math.max(1, this.visualState.deductible)
      );
      const riskWeight = this.visualState.deductible * (1.25 - 0.55 * bufferRatio) + this.visualState.oopMax * 0.28 + this.visualState.debt * 0.65;
      const diff = (riskWeight - premiumWeight) / 5500;
      this.targetBeamAngle = import_phaser.default.Math.Clamp(diff * 0.34, -0.28, 0.28);
      if (this.centerStatusText) {
        if (this.visualState.debt > 0 || this.visualState.strain >= 50) {
          this.centerStatusText.setText("FINANCIAL STRAIN");
          this.centerStatusText.setColor("#f45b69");
        } else if (Math.abs(this.targetBeamAngle) < 0.08) {
          this.centerStatusText.setText("OPTIMAL EQUILIBRIUM");
          this.centerStatusText.setColor("#2dd4bf");
        } else if (this.targetBeamAngle < 0) {
          this.centerStatusText.setText("HIGH FIXED PREMIUM");
          this.centerStatusText.setColor("#e2b354");
        } else {
          this.centerStatusText.setText("DEDUCTIBLE EXPOSURE");
          this.centerStatusText.setColor("#f59e0b");
        }
      }
    }
    update(_time, delta) {
      const dt = Math.min(0.05, delta / 1e3);
      this.stepVisuals(dt);
    }
    stepVisuals(dt) {
      this.elapsed += dt;
      const stiffness = 24;
      const damping = 5.4;
      const gentleBreath = Math.sin(this.elapsed * 1.4) * 8e-3;
      const accel = (this.targetBeamAngle + gentleBreath - this.beamAngle) * stiffness - this.beamAngularVel * damping;
      this.beamAngularVel += accel * dt;
      this.beamAngle = import_phaser.default.Math.Clamp(this.beamAngle + this.beamAngularVel * dt, -0.36, 0.36);
      if (this.shieldPulse > 0) {
        this.shieldPulse = Math.max(0, this.shieldPulse - dt * 2.2);
      }
      if (this.strainFlash > 0) {
        this.strainFlash = Math.max(0, this.strainFlash - dt * 1.8);
      }
      if (this.shieldSprite) {
        const baseScale = 0.29 * this.scaleUnit;
        this.shieldSprite.setScale(baseScale * (1 + this.shieldPulse * 0.14));
        if (this.strainFlash > 0.05) {
          this.shieldSprite.setTint(16014185);
        } else {
          this.shieldSprite.clearTint();
        }
      }
      const rightX = this.cx + Math.cos(this.beamAngle) * this.beamHalfLen;
      const rightPanY = this.pivotY + Math.sin(this.beamAngle) * this.beamHalfLen + this.panDrop;
      for (const token of this.droppedTokens) {
        if (!token.landed) {
          token.vy += 680 * dt;
          token.sprite.y += token.vy * dt;
          token.sprite.x = rightX + token.offsetX;
          if (token.sprite.y >= rightPanY + token.targetYOffset) {
            token.sprite.y = rightPanY + token.targetYOffset;
            token.landed = true;
            token.vy = 0;
          }
        } else {
          token.sprite.x = rightX + token.offsetX;
          token.sprite.y = rightPanY + token.targetYOffset;
        }
      }
      for (let i = this.callouts.length - 1; i >= 0; i--) {
        const c = this.callouts[i];
        c.life += dt;
        c.text.y += c.vy * dt;
        c.text.setAlpha(Math.max(0, 1 - c.life / c.maxLife));
        if (c.life >= c.maxLife) {
          c.text.destroy();
          this.callouts.splice(i, 1);
        }
      }
      this.drawWorkbench();
    }
    drawWorkbench() {
      if (!this.scaleGfx) return;
      const g = this.scaleGfx;
      g.clear();
      const u = this.scaleUnit;
      const cx = this.cx;
      const py = this.pivotY;
      const tier = INSURANCE_TIERS[this.visualState.tierId];
      g.lineStyle(1, 3003583, 0.14);
      g.strokeCircle(cx, py + 58 * u, 132 * u);
      g.lineStyle(1, 14857044, 0.12);
      g.strokeCircle(cx, py + 58 * u, 170 * u);
      const bufferRatio = import_phaser.default.Math.Clamp(
        this.visualState.projectedSavings / Math.max(1, this.visualState.deductible),
        0,
        1
      );
      const haloColor = this.strainFlash > 0.1 || this.visualState.debt > 0 ? 16014185 : bufferRatio >= 0.95 ? 3003583 : bufferRatio >= 0.5 ? 16096779 : 16014185;
      const haloRadius = (46 + this.shieldPulse * 14) * u;
      g.lineStyle(3 * u, haloColor, 0.25 + this.shieldPulse * 0.4);
      g.strokeCircle(cx, py + 62 * u, haloRadius);
      const baseY = py + 114 * u;
      g.fillStyle(1976635, 0.96);
      g.lineStyle(2 * u, 14857044, 0.75);
      g.fillRoundedRect(cx - 72 * u, baseY, 144 * u, 16 * u, 5 * u);
      g.strokeRoundedRect(cx - 72 * u, baseY, 144 * u, 16 * u, 5 * u);
      g.fillStyle(3359061, 0.98);
      g.fillRoundedRect(cx - 50 * u, baseY - 12 * u, 100 * u, 14 * u, 4 * u);
      g.fillStyle(3003583, 0.7);
      g.fillRect(cx - 38 * u, baseY - 6 * u, 76 * u, 2.5 * u);
      g.fillStyle(2635339, 1);
      g.lineStyle(1.5 * u, 6583435, 0.8);
      g.fillRect(cx - 11 * u, py - 10 * u, 22 * u, 114 * u);
      g.strokeRect(cx - 11 * u, py - 10 * u, 22 * u, 114 * u);
      g.fillStyle(14857044, 1);
      g.fillTriangle(cx, py - 34 * u, cx - 12 * u, py - 8 * u, cx + 12 * u, py - 8 * u);
      const dx = Math.cos(this.beamAngle) * this.beamHalfLen;
      const dy = Math.sin(this.beamAngle) * this.beamHalfLen;
      const lx = cx - dx;
      const ly = py - dy;
      const rx = cx + dx;
      const ry = py + dy;
      const panW = 88 * u;
      const panH = 14 * u;
      const leftPanY = ly + this.panDrop;
      const rightPanY = ry + this.panDrop;
      g.lineStyle(1.8 * u, 9741240, 0.85);
      g.lineBetween(lx, ly, lx - panW * 0.42, leftPanY);
      g.lineBetween(lx, ly, lx + panW * 0.42, leftPanY);
      g.lineBetween(rx, ry, rx - panW * 0.42, rightPanY);
      g.lineBetween(rx, ry, rx + panW * 0.42, rightPanY);
      const coinCount = this.visualState.tierId === "gold" ? 5 : this.visualState.tierId === "silver" ? 3 : 2;
      for (let i = 0; i < coinCount; i++) {
        const cyCoin = leftPanY - (6 + i * 7.5) * u;
        g.fillStyle(14857044, 0.95);
        g.lineStyle(1.2 * u, 7877903, 0.8);
        g.fillRoundedRect(lx - 22 * u, cyCoin, 44 * u, 6.5 * u, 3 * u);
        g.strokeRoundedRect(lx - 22 * u, cyCoin, 44 * u, 6.5 * u, 3 * u);
      }
      const blockCount = this.visualState.tierId === "bronze" ? 4 : this.visualState.tierId === "silver" ? 2 : 1;
      for (let i = 0; i < blockCount; i++) {
        const byBlock = rightPanY - (7 + i * 8) * u;
        g.fillStyle(tier.colorInt, 0.88);
        g.lineStyle(1.2 * u, 988970, 0.9);
        g.fillRoundedRect(rx - 20 * u, byBlock, 40 * u, 7 * u, 2 * u);
        g.strokeRoundedRect(rx - 20 * u, byBlock, 40 * u, 7 * u, 2 * u);
      }
      this.drawPan(g, lx, leftPanY, panW, panH, 14857044);
      this.drawPan(g, rx, rightPanY, panW, panH, this.visualState.debt > 0 ? 16014185 : 3718648);
      g.lineStyle(8 * u, 3359061, 1);
      g.lineBetween(lx, ly, rx, ry);
      g.lineStyle(2.5 * u, 14857044, 0.95);
      g.lineBetween(lx, ly, rx, ry);
      g.fillStyle(14857044, 1);
      g.fillCircle(cx, py, 7.5 * u);
      g.fillCircle(lx, ly, 4.5 * u);
      g.fillCircle(rx, ry, 4.5 * u);
      this.leftLabelTitle.setPosition(lx, leftPanY + 25 * u);
      this.leftLabelVal.setPosition(lx, leftPanY + 42 * u);
      this.rightLabelTitle.setPosition(rx, rightPanY + 25 * u);
      this.rightLabelVal.setPosition(rx, rightPanY + 42 * u);
      this.drawTimeline();
    }
    drawPan(g, x, y, w, h, rimColor) {
      g.fillStyle(1976635, 0.98);
      g.lineStyle(2 * this.scaleUnit, rimColor, 0.95);
      g.fillRoundedRect(x - w * 0.5, y, w, h, h * 0.5);
      g.strokeRoundedRect(x - w * 0.5, y, w, h, h * 0.5);
    }
    drawTimeline() {
      const tg = this.timelineGfx;
      tg.clear();
      if (this.monthTexts.length < 12) return;
      const first = this.monthTexts[0];
      const last = this.monthTexts[11];
      const y = first.y - 14;
      const x0 = first.x;
      const x1 = last.x;
      const w = x1 - x0;
      tg.lineStyle(4, 1976635, 0.95);
      tg.lineBetween(x0, y, x1, y);
      const progress = import_phaser.default.Math.Clamp(this.visualState.simMonth / 12, 0, 1);
      if (progress > 0) {
        tg.lineStyle(4, 3003583, 0.95);
        tg.lineBetween(x0, y, x0 + w * progress, y);
      }
      for (let i = 0; i < 12; i++) {
        const mx = x0 + w * i / 11;
        const reached = this.visualState.simMonth >= i + 0.5;
        tg.fillStyle(reached ? 3003583 : 3359061, 1);
        tg.fillCircle(mx, y, reached ? 4.5 : 3);
        this.monthTexts[i].setColor(reached ? "#2dd4bf" : "#64748b");
      }
    }
  };

  // src/ui.ts
  var DashboardUI = class {
    callbacks;
    titleOverlay = document.getElementById("title-overlay");
    btnStart = document.getElementById("btn-start-game");
    hudTop = document.getElementById("hud-top");
    workspaceRow = document.getElementById("workspace-row");
    simBanner = document.getElementById("sim-status-banner");
    hudYear = document.getElementById("hud-year");
    hudShieldLabel = document.getElementById("hud-shield-label");
    hudShieldFill = document.getElementById("hud-shield-fill");
    hudSavings = document.getElementById("hud-savings");
    hudDebt = document.getElementById("hud-debt");
    hudScore = document.getElementById("hud-score");
    btnMute = document.getElementById("btn-mute");
    tierYearTag = document.getElementById("tier-year-tag");
    tierList = document.getElementById("tier-list");
    outlookTitle = document.getElementById("outlook-title");
    outlookText = document.getElementById("outlook-text");
    strainWarning = document.getElementById("strain-warning");
    budgetPremium = document.getElementById("budget-premium");
    budgetDeposit = document.getElementById("budget-deposit");
    budgetProjected = document.getElementById("budget-projected");
    budgetCushion = document.getElementById("budget-cushion");
    allocSlider = document.getElementById("alloc-slider");
    allocPctLabel = document.getElementById("alloc-pct-label");
    btnAllocDown = document.getElementById("btn-alloc-down");
    btnAllocUp = document.getElementById("btn-alloc-up");
    forecastRow = document.getElementById("forecast-row");
    btnSimAction = document.getElementById("sim-action-btn");
    // Modals
    modalMicro = document.getElementById("modal-micro");
    microKicker = document.getElementById("micro-kicker");
    microTitle = document.getElementById("micro-title");
    microDesc = document.getElementById("micro-desc");
    microCost = document.getElementById("micro-cost");
    microSavings = document.getElementById("micro-savings");
    microOpt1Sub = document.getElementById("micro-opt1-sub");
    btnMicroSavings = document.getElementById("btn-micro-savings");
    btnMicroCredit = document.getElementById("btn-micro-credit");
    modalYear = document.getElementById("modal-year");
    yrKicker = document.getElementById("yr-kicker");
    yrTitle = document.getElementById("yr-title");
    yrSummaryNote = document.getElementById("yr-summary-note");
    yrMathTable = document.getElementById("yr-math-table");
    yrBadges = document.getElementById("yr-badges");
    btnNextYear = document.getElementById("btn-next-year");
    modalEnd = document.getElementById("modal-end");
    endGrade = document.getElementById("end-grade");
    endTotalCost = document.getElementById("end-total-cost");
    endScore = document.getElementById("end-score");
    endSavings = document.getElementById("end-savings");
    endBonuses = document.getElementById("end-bonuses");
    endCompTable = document.getElementById("end-comp-table");
    btnPlayAgain = document.getElementById("btn-play-again");
    tierCards = /* @__PURE__ */ new Map();
    constructor(callbacks) {
      this.callbacks = callbacks;
      this.buildTierCards();
      this.bindEvents();
    }
    buildTierCards() {
      this.tierList.innerHTML = "";
      for (const id of TIER_ORDER) {
        const t = INSURANCE_TIERS[id];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tier-card";
        btn.dataset.tier = id;
        btn.innerHTML = `
        <div class="tier-header">
          <div class="tier-name-wrap">
            <span class="tier-dot ${id}"></span>
            <span class="tier-name">${t.name}</span>
          </div>
          <span class="tier-premium num">${formatMoney(t.annualPremium)}/yr</span>
        </div>
        <div class="tier-stats">
          <div class="tier-stat-item"><span class="tier-stat-k">Deduct</span><span class="num">${formatMoney(t.deductible)}</span></div>
          <div class="tier-stat-item"><span class="tier-stat-k">OOP Max</span><span class="num">${formatMoney(t.oopMax)}</span></div>
          <div class="tier-stat-item"><span class="tier-stat-k">Copay</span><span class="num">${formatMoney(t.copay)}</span></div>
          <div class="tier-stat-item"><span class="tier-stat-k">Coinsur</span><span class="num">${Math.round(t.coinsuranceRate * 100)}%</span></div>
        </div>
        <div class="tier-badge hidden">Coverage Gap \u2014 Locked</div>
      `;
        btn.addEventListener("click", () => {
          if (!btn.disabled) this.callbacks.onSelectTier(id);
        });
        this.tierList.appendChild(btn);
        this.tierCards.set(id, btn);
      }
    }
    bindEvents() {
      this.btnStart.addEventListener("click", () => this.callbacks.onStart());
      this.btnMute.addEventListener("click", () => this.callbacks.onToggleMute());
      this.allocSlider.addEventListener("input", () => {
        this.callbacks.onChangeAlloc(Number(this.allocSlider.value));
      });
      this.btnAllocDown.addEventListener("click", () => {
        const next = Math.max(0, Number(this.allocSlider.value) - 10);
        this.callbacks.onChangeAlloc(next);
      });
      this.btnAllocUp.addEventListener("click", () => {
        const next = Math.min(100, Number(this.allocSlider.value) + 10);
        this.callbacks.onChangeAlloc(next);
      });
      this.forecastRow.querySelectorAll(".forecast-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const risk = btn.dataset.risk;
          if (risk) this.callbacks.onSelectForecast(risk);
        });
      });
      this.btnSimAction.addEventListener("click", () => this.callbacks.onSimulateYear());
      this.btnMicroSavings.addEventListener("click", () => this.callbacks.onMicroChoice(true));
      this.btnMicroCredit.addEventListener("click", () => this.callbacks.onMicroChoice(false));
      this.btnNextYear.addEventListener("click", () => this.callbacks.onNextYear());
      this.btnPlayAgain.addEventListener("click", () => this.callbacks.onPlayAgain());
    }
    setMutedLabel(muted) {
      this.btnMute.textContent = muted ? "\u{1F507} Muted" : "\u{1F50A} Sound";
    }
    setSimBanner(text) {
      if (!text) {
        this.simBanner.classList.add("hidden");
      } else {
        this.simBanner.textContent = text;
        this.simBanner.classList.remove("hidden");
      }
    }
    renderState(state) {
      const isTitle = state.phase === "title";
      const isPlanning = state.phase === "planning";
      const isSim = state.phase === "simulating";
      this.titleOverlay.classList.toggle("hidden", !isTitle);
      this.hudTop.classList.toggle("hidden", isTitle);
      this.workspaceRow.classList.toggle("hidden", !isPlanning);
      if (!isSim) {
        this.simBanner.classList.add("hidden");
      }
      if (state.phase !== "micro_event") {
        this.modalMicro.classList.add("hidden");
      }
      if (state.phase !== "year_summary") {
        this.modalYear.classList.add("hidden");
      }
      if (state.phase !== "gameover") {
        this.modalEnd.classList.add("hidden");
      }
      const scenario = YEAR_SCENARIOS[state.year - 1];
      this.hudYear.textContent = `Year ${state.year} / 3`;
      this.hudSavings.textContent = formatMoney(state.savings);
      this.hudSavings.className = `hud-value num ${state.savings >= 1e3 ? "good" : "warn"}`;
      this.hudDebt.textContent = formatMoney(state.debt);
      this.hudDebt.className = `hud-value num ${state.debt > 0 ? "danger" : ""}`;
      this.hudScore.textContent = `${state.score}`;
      const tier = INSURANCE_TIERS[state.selectedTier];
      const split = getBudgetSplit(state.selectedTier, state.allocPct);
      const projectedFund = state.savings + split.deposit;
      const shieldPct = Math.min(100, Math.round(projectedFund / Math.max(1, tier.deductible) * 100));
      this.hudShieldLabel.textContent = `Shield Buffer: ${shieldPct}% of Deductible`;
      this.hudShieldFill.style.width = `${Math.max(6, shieldPct)}%`;
      this.hudShieldFill.className = `meter-fill ${state.debt > 0 || shieldPct < 45 ? "danger" : shieldPct < 85 ? "warn" : ""}`;
      this.tierYearTag.textContent = `YR ${state.year}`;
      const maxIdx = TIER_ORDER.indexOf(state.maxAllowedTier);
      for (let i = 0; i < TIER_ORDER.length; i++) {
        const id = TIER_ORDER[i];
        const card = this.tierCards.get(id);
        const locked = i > maxIdx;
        card.disabled = locked;
        card.classList.toggle("locked", locked);
        card.classList.toggle("selected", id === state.selectedTier);
        const badge = card.querySelector(".tier-badge");
        badge.classList.toggle("hidden", !locked);
      }
      this.outlookTitle.textContent = `Year ${state.year}: ${scenario.name}`;
      this.outlookText.textContent = scenario.outlookHint;
      if (state.debt > 0 || maxIdx < 2) {
        this.strainWarning.classList.remove("hidden");
        this.strainWarning.textContent = maxIdx < 2 ? `Coverage Gap Active: High debt (${formatMoney(state.debt)}) limits you to ${INSURANCE_TIERS[state.maxAllowedTier].name} or lower until reserves recover.` : `Financial Strain: ${formatMoney(state.debt)} debt accruing 22% APR. Build liquid savings!`;
      } else {
        this.strainWarning.classList.add("hidden");
      }
      this.budgetPremium.textContent = formatMoney(split.premium);
      this.budgetDeposit.textContent = `+${formatMoney(split.deposit)}`;
      this.budgetProjected.textContent = formatMoney(projectedFund);
      this.budgetCushion.textContent = formatMoney(split.cushion);
      this.allocSlider.value = String(state.allocPct);
      this.allocPctLabel.textContent = `${state.allocPct}% of ${formatMoney(ANNUAL_BUDGET - split.premium)}`;
      this.forecastRow.querySelectorAll(".forecast-btn").forEach((btn) => {
        btn.classList.toggle("selected", btn.dataset.risk === state.forecast);
      });
      this.btnSimAction.textContent = `Simulate Year ${state.year}`;
    }
    showMicroEvent(event, currentSavings, year) {
      this.microKicker.textContent = `Year ${year} \xB7 Month ${event.month} Pop-Up Event`;
      this.microTitle.textContent = event.title;
      this.microDesc.textContent = event.description;
      this.microCost.textContent = formatMoney(event.cost);
      this.microSavings.textContent = formatMoney(currentSavings);
      if (currentSavings >= event.cost) {
        this.microOpt1Sub.textContent = `Leaves ${formatMoney(currentSavings - event.cost)} liquid \u2014 zero debt.`;
      } else {
        const shortfall = event.cost - currentSavings;
        this.microOpt1Sub.textContent = `Drains savings and leaves ${formatMoney(shortfall)} shortfall in debt.`;
      }
      this.modalMicro.classList.remove("hidden");
    }
    showYearBreakdown(breakdown) {
      const tier = INSURANCE_TIERS[breakdown.tierId];
      const scenario = YEAR_SCENARIOS[breakdown.year - 1];
      this.yrKicker.textContent = `Year ${breakdown.year} Statement \xB7 ${tier.name}`;
      this.yrTitle.textContent = `${scenario.name} \u2014 Cost Breakdown`;
      this.yrSummaryNote.textContent = breakdown.totalInsurerPaid > 0 ? `Total billed claims reached ${formatMoney(breakdown.totalBilled)}. Your ${tier.name} shield absorbed ${formatMoney(breakdown.totalInsurerPaid)}${breakdown.oopCappedAtMax ? " (Out-of-Pocket Max reached!)" : ""}.` : `A calm year with ${formatMoney(breakdown.totalBilled)} in routine care billed.`;
      this.yrMathTable.innerHTML = `
      <tr><td>Total Claims Billed</td><td>${formatMoney(breakdown.totalBilled)}</td></tr>
      <tr class="shield-row"><td>Insurance Shield Paid</td><td>\u2212${formatMoney(breakdown.totalInsurerPaid)}</td></tr>
      <tr><td>Annual Policy Premium</td><td>${formatMoney(breakdown.annualPremium)}</td></tr>
      <tr><td>Deductible Paid</td><td>${formatMoney(breakdown.deductiblePaid)}</td></tr>
      <tr><td>Copays + Coinsurance${breakdown.oopCappedAtMax ? " (OOP Capped)" : ""}</td><td>${formatMoney(breakdown.copaysPaid + breakdown.coinsurancePaid)}</td></tr>
      <tr><td>Pop-Up Micro-Event (${breakdown.microEventPaidFromSavings ? "Cash" : "Credit"})</td><td>${formatMoney(breakdown.microEventCost)}</td></tr>
      ${breakdown.debtInterestPaid > 0 ? `<tr><td style="color:var(--coral)">Debt Interest (22% APR)</td><td style="color:var(--coral)">${formatMoney(breakdown.debtInterestPaid)}</td></tr>` : ""}
      <tr class="total-row"><td>Total Annual Cost</td><td>${formatMoney(breakdown.totalAnnualCost)}</td></tr>
      <tr><td>Ending Emergency Savings (+${formatMoney(breakdown.interestEarned)} APY)</td><td style="color:var(--teal)">${formatMoney(breakdown.endingSavings)}</td></tr>
      <tr><td>Ending Debt</td><td style="color:${breakdown.endingDebt > 0 ? "var(--coral)" : "var(--teal)"}">${formatMoney(breakdown.endingDebt)}</td></tr>
    `;
      const badges = [];
      if (breakdown.forecastCorrect) {
        badges.push('<span class="bonus-tag">\u2713 Accurate Risk Forecast (+50)</span>');
      } else {
        badges.push(`<span class="bonus-tag missed">Forecast: ${breakdown.forecast} (Actual: ${scenario.trueRisk})</span>`);
      }
      if (breakdown.endingDebt === 0) {
        badges.push('<span class="bonus-tag">\u2713 Zero Debt Maintained</span>');
      } else {
        badges.push(`<span class="bonus-tag" style="border-color:var(--coral);color:#fda4af;background:rgba(244,91,105,0.16)">! Financial Strain (${formatMoney(breakdown.endingDebt)} Debt)</span>`);
      }
      if (breakdown.oopCappedAtMax) {
        badges.push('<span class="bonus-tag">\u{1F6E1} OOP Max Safety Net Triggered</span>');
      }
      this.yrBadges.innerHTML = badges.join("");
      this.btnNextYear.textContent = breakdown.year < 3 ? `Plan Year ${breakdown.year + 1}` : "View 3-Year Summary";
      this.modalYear.classList.remove("hidden");
    }
    showEndSummary(history) {
      const summary = computeFinalSummary(history);
      this.endGrade.textContent = summary.grade;
      this.endTotalCost.textContent = formatMoney(summary.totalCost);
      this.endScore.textContent = `${summary.finalScore} / 1000`;
      this.endSavings.textContent = formatMoney(summary.endingSavings);
      const tags = [
        summary.zeroDebtBonus > 0 ? `<span class="bonus-tag">\u2713 Zero-Debt Bonus +${summary.zeroDebtBonus}</span>` : `<span class="bonus-tag missed">Zero-Debt Bonus Missed (Peak Debt ${formatMoney(summary.peakDebt)})</span>`,
        summary.forecastBonus > 0 ? `<span class="bonus-tag">\u2713 Risk Forecasting Bonus +${summary.forecastBonus}</span>` : `<span class="bonus-tag missed">Risk Forecasting +0</span>`,
        summary.efficiencyBonus > 0 ? `<span class="bonus-tag">\u2713 Balanced Cost Bonus +${summary.efficiencyBonus}</span>` : `<span class="bonus-tag missed">Efficiency Bonus +0</span>`,
        `<span class="bonus-tag">\u{1F6E1} Insurer Absorbed ${formatMoney(summary.totalInsurerPaid)}</span>`
      ];
      this.endBonuses.innerHTML = tags.join("");
      const rowsHtml = summary.comparisons.map(
        (r) => `
        <tr class="${r.isPlayer ? "player-row" : ""}">
          <td>${r.label}</td>
          <td>${formatMoney(r.totalPremiums)}</td>
          <td>${formatMoney(r.totalOop)}</td>
          <td>${formatMoney(r.totalCost)}</td>
          <td style="color:${r.peakDebt > 0 ? "var(--coral)" : "var(--teal)"}">${formatMoney(r.peakDebt)}</td>
        </tr>
      `
      ).join("");
      this.endCompTable.innerHTML = `
      <thead>
        <tr>
          <th>Strategy</th>
          <th>3-Yr Premiums</th>
          <th>3-Yr OOP</th>
          <th>Total Cost</th>
          <th>Peak Debt</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    `;
      this.modalEnd.classList.remove("hidden");
    }
  };

  // src/main.ts
  var PremiumAndPerilApp = class {
    sound = new SoundController();
    ui;
    scene;
    game;
    phase = "title";
    year = 1;
    selectedTier = "bronze";
    maxAllowedTier = "gold";
    allocPct = 80;
    forecast = "low";
    savings = STARTING_SAVINGS;
    debt = 0;
    strain = 0;
    score = BASE_PLANNING_SCORE;
    history = [];
    // Active year simulation timeline state
    simMonth = 0;
    simPausedForMicro = false;
    microTriggered = false;
    majorTriggered = false;
    microPaidFromSavings = true;
    paused = false;
    constructor() {
      this.scene = new WorkbenchScene();
      this.scene.setReadyCallback(() => {
        this.syncSceneVisuals();
      });
      this.ui = new DashboardUI({
        onStart: () => this.startGame(),
        onSelectTier: (t) => this.selectTier(t),
        onChangeAlloc: (p) => this.setAllocation(p),
        onSelectForecast: (r) => this.setForecast(r),
        onSimulateYear: () => this.simulateYear(),
        onMicroChoice: (useSavings) => this.resolveMicroEvent(useSavings),
        onNextYear: () => this.nextYear(),
        onPlayAgain: () => this.restart(),
        onToggleMute: () => {
          const muted = this.sound.toggleMute();
          this.ui.setMutedLabel(muted);
        }
      });
      this.game = new import_phaser2.default.Game({
        type: import_phaser2.default.AUTO,
        parent: "game-container",
        width: window.innerWidth,
        height: window.innerHeight,
        backgroundColor: "#0c1524",
        scale: {
          mode: import_phaser2.default.Scale.RESIZE,
          autoCenter: import_phaser2.default.Scale.NO_CENTER
        },
        render: {
          antialias: true,
          mipmapFilter: "LINEAR_MIPMAP_LINEAR"
        },
        scene: [this.scene]
      });
      this.game.events.on("step", (_time, delta) => {
        if (!this.paused) {
          this.tickSimulation(Math.min(0.05, delta / 1e3));
        }
      });
      this.bindKeyboard();
      this.ui.setMutedLabel(this.sound.isMuted());
      this.renderAll();
      this.exposeHandle();
    }
    bindKeyboard() {
      window.addEventListener("keydown", (e) => {
        if (e.key === "m" || e.key === "M") {
          const muted = this.sound.toggleMute();
          this.ui.setMutedLabel(muted);
          return;
        }
        if (this.phase === "title" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.startGame();
          return;
        }
        if (this.phase === "planning") {
          if (e.key === "1") this.selectTier("bronze");
          else if (e.key === "2") this.selectTier("silver");
          else if (e.key === "3") this.selectTier("gold");
          else if (e.key === "Enter") {
            e.preventDefault();
            this.simulateYear();
          }
        } else if (this.phase === "year_summary" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.nextYear();
        } else if (this.phase === "gameover" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.restart();
        }
      });
    }
    getSnapshot() {
      const screen = this.phase === "title" ? "title" : this.phase === "gameover" ? "gameover" : "playing";
      return {
        screen,
        phase: this.phase,
        year: this.year,
        selectedTier: this.selectedTier,
        maxAllowedTier: this.maxAllowedTier,
        allocPct: this.allocPct,
        forecast: this.forecast,
        savings: this.savings,
        debt: this.debt,
        strain: this.strain,
        score: this.score,
        lives: Math.max(0, 3 - Math.floor(this.strain / 35)),
        player: {
          tier: this.selectedTier,
          savings: this.savings,
          debt: this.debt,
          strain: this.strain
        },
        history: [...this.history]
      };
    }
    renderAll() {
      const snap = this.getSnapshot();
      this.ui.renderState(snap);
      this.syncSceneVisuals();
    }
    syncSceneVisuals() {
      const tier = INSURANCE_TIERS[this.selectedTier];
      const split = getBudgetSplit(this.selectedTier, this.allocPct);
      this.scene.syncState({
        tierId: this.selectedTier,
        annualPremium: tier.annualPremium,
        deductible: tier.deductible,
        oopMax: tier.oopMax,
        projectedSavings: this.phase === "planning" ? this.savings + split.deposit : this.savings,
        debt: this.debt,
        strain: this.strain,
        simulating: this.phase === "simulating" || this.phase === "micro_event",
        simMonth: this.simMonth,
        year: this.year
      });
    }
    startGame() {
      if (this.phase !== "title") return;
      void this.sound.initAndUnlock();
      this.sound.play("select");
      this.phase = "planning";
      this.renderAll();
    }
    selectTier(tier) {
      if (this.phase !== "planning") return;
      if (TIER_ORDER.indexOf(tier) > TIER_ORDER.indexOf(this.maxAllowedTier)) {
        this.sound.play("strain");
        return;
      }
      this.selectedTier = tier;
      this.sound.play("scale");
      this.renderAll();
    }
    setAllocation(pct) {
      if (this.phase !== "planning") return;
      const clamped = Math.max(0, Math.min(100, Math.round(pct / 5) * 5));
      if (clamped !== this.allocPct) {
        this.allocPct = clamped;
        this.sound.play("cash", { rate: 0.92 + clamped / 100 * 0.2 });
        this.renderAll();
      }
    }
    setForecast(risk) {
      if (this.phase !== "planning") return;
      this.forecast = risk;
      this.sound.play("select");
      this.renderAll();
    }
    simulateYear() {
      if (this.phase !== "planning") return;
      void this.sound.initAndUnlock();
      this.sound.play("scale");
      this.phase = "simulating";
      this.simMonth = 0;
      this.simPausedForMicro = false;
      this.microTriggered = false;
      this.majorTriggered = false;
      this.microPaidFromSavings = true;
      this.scene.clearTokens();
      const scenario = YEAR_SCENARIOS[this.year - 1];
      this.ui.setSimBanner(`Simulating Year ${this.year}: ${scenario.name}\u2026`);
      this.renderAll();
    }
    tickSimulation(dt) {
      if (this.phase !== "simulating" || this.simPausedForMicro) return;
      const scenario = YEAR_SCENARIOS[this.year - 1];
      this.simMonth += dt * 3.5;
      if (!this.microTriggered && this.simMonth >= scenario.microEvent.month) {
        this.microTriggered = true;
        this.simPausedForMicro = true;
        this.phase = "micro_event";
        this.sound.play("alert");
        const split = getBudgetSplit(this.selectedTier, this.allocPct);
        const midYearCash = this.savings + split.deposit;
        this.scene.dropEventToken(
          scenario.microEvent.tokenFrame,
          `${scenario.microEvent.title.split(" ")[0]} ${formatMoney(scenario.microEvent.cost)}`,
          "#f59e0b",
          0.9
        );
        this.ui.setSimBanner(null);
        this.ui.showMicroEvent(scenario.microEvent, midYearCash, this.year);
        this.syncSceneVisuals();
        return;
      }
      if (!this.majorTriggered && this.simMonth >= scenario.majorEventMonth) {
        this.majorTriggered = true;
        if (scenario.majorClaimBilled > 0) {
          this.sound.play("shield");
          this.scene.dropEventToken(
            scenario.majorTokenFrame,
            `Billed ${formatMoney(scenario.majorClaimBilled)}`,
            "#f45b69",
            1.4
          );
          const tier = INSURANCE_TIERS[this.selectedTier];
          const absorbed = Math.max(0, scenario.majorClaimBilled - tier.oopMax);
          if (absorbed > 500) {
            this.scene.pulseShield(`Shield Absorbed ${formatMoney(absorbed)}!`);
          }
        } else {
          this.sound.play("cash");
          this.scene.dropEventToken(
            scenario.majorTokenFrame,
            `Routine Care ${formatMoney(scenario.routineBilled)}`,
            "#2dd4bf",
            0.35
          );
        }
      }
      if (this.simMonth >= 12) {
        this.simMonth = 12;
        this.finishYearSimulation();
      } else {
        this.syncSceneVisuals();
      }
    }
    resolveMicroEvent(useSavings) {
      if (this.phase !== "micro_event") return;
      this.microPaidFromSavings = useSavings;
      this.simPausedForMicro = false;
      this.phase = "simulating";
      if (useSavings) {
        this.sound.play("cash");
      } else {
        this.sound.play("strain");
        this.scene.flashStrain("+22% APR Debt");
      }
      const scenario = YEAR_SCENARIOS[this.year - 1];
      this.ui.renderState(this.getSnapshot());
      this.ui.setSimBanner(`Simulating Year ${this.year}: ${scenario.name}\u2026`);
    }
    finishYearSimulation() {
      const scenario = YEAR_SCENARIOS[this.year - 1];
      const breakdown = calculateYearBreakdown({
        scenario,
        tierId: this.selectedTier,
        allocPct: this.allocPct,
        forecast: this.forecast,
        startingSavings: this.savings,
        startingDebt: this.debt,
        microEventPaidFromSavings: this.microPaidFromSavings
      });
      this.savings = breakdown.endingSavings;
      this.debt = breakdown.endingDebt;
      this.strain = Math.max(0, Math.min(100, this.strain + breakdown.strainDelta));
      this.history.push(breakdown);
      const forecastDelta = breakdown.forecastCorrect ? 50 : 0;
      const debtPenalty = breakdown.endingDebt > 0 ? Math.min(90, Math.round(breakdown.endingDebt / 40)) : 0;
      const zeroDebtReward = breakdown.endingDebt === 0 ? 35 : 0;
      this.score = Math.max(100, Math.min(1e3, this.score + forecastDelta + zeroDebtReward - debtPenalty));
      if (breakdown.coverageGapTriggered) {
        const currMaxIdx = TIER_ORDER.indexOf(this.maxAllowedTier);
        this.maxAllowedTier = TIER_ORDER[Math.max(0, currMaxIdx - 1)];
        if (TIER_ORDER.indexOf(this.selectedTier) > TIER_ORDER.indexOf(this.maxAllowedTier)) {
          this.selectedTier = this.maxAllowedTier;
        }
        this.sound.play("strain");
        this.scene.flashStrain("Coverage Gap!");
      } else {
        if (this.debt === 0) {
          this.maxAllowedTier = "gold";
        }
        this.sound.play("complete");
        this.scene.pulseShield("Year Complete");
      }
      this.phase = "year_summary";
      this.ui.setSimBanner(null);
      this.renderAll();
      this.ui.showYearBreakdown(breakdown);
    }
    nextYear() {
      if (this.phase !== "year_summary") return;
      this.sound.play("select");
      if (this.year < 3) {
        this.year = this.year + 1;
        this.simMonth = 0;
        this.scene.clearTokens();
        this.forecast = this.year === 2 ? "moderate" : "high";
        this.phase = "planning";
        this.renderAll();
      } else {
        const summary = computeFinalSummary(this.history);
        this.score = summary.finalScore;
        this.phase = "gameover";
        this.sound.play("complete");
        this.renderAll();
        this.ui.showEndSummary(this.history);
      }
    }
    restart() {
      this.sound.play("select");
      this.year = 1;
      this.selectedTier = "bronze";
      this.maxAllowedTier = "gold";
      this.allocPct = 80;
      this.forecast = "low";
      this.savings = STARTING_SAVINGS;
      this.debt = 0;
      this.strain = 0;
      this.score = BASE_PLANNING_SCORE;
      this.history = [];
      this.simMonth = 0;
      this.simPausedForMicro = false;
      this.microTriggered = false;
      this.majorTriggered = false;
      this.scene.clearTokens();
      this.phase = "planning";
      this.renderAll();
    }
    sim(seconds) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        this.tickSimulation(dt);
        this.scene.stepVisuals(dt);
      }
    }
    exposeHandle() {
      const app = this;
      const handle = {
        get state() {
          return app.getSnapshot();
        },
        sim(seconds) {
          app.sim(seconds);
        },
        pause() {
          app.paused = true;
        },
        resume() {
          app.paused = false;
        },
        startGame() {
          app.startGame();
        },
        selectTier(tier) {
          app.selectTier(tier);
        },
        setAllocation(pct) {
          app.setAllocation(pct);
        },
        setForecast(risk) {
          app.setForecast(risk);
        },
        simulateYear() {
          app.simulateYear();
        },
        resolveMicroEvent(useSavings) {
          app.resolveMicroEvent(useSavings);
        },
        nextYear() {
          app.nextYear();
        },
        restart() {
          app.restart();
        }
      };
      window.game = handle;
    }
  };
  async function boot() {
    if (document.fonts?.ready) {
      try {
        await document.fonts.ready;
      } catch {
      }
    }
    new PremiumAndPerilApp();
  }
  void boot();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLWFrUDJ6WC9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uL3NyYy9tYWluLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8udHMiLCAiLi4vc3JjL2RhdGEudHMiLCAiLi4vc3JjL3NjZW5lcy9Xb3JrYmVuY2hTY2VuZS50cyIsICIuLi9zcmMvdWkudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIm1vZHVsZS5leHBvcnRzID0gZ2xvYmFsVGhpcy5QaGFzZXI7XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgU291bmRDb250cm9sbGVyIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQge1xuICBCQVNFX1BMQU5OSU5HX1NDT1JFLFxuICBJTlNVUkFOQ0VfVElFUlMsXG4gIFNUQVJUSU5HX1NBVklOR1MsXG4gIFRJRVJfT1JERVIsXG4gIFlFQVJfU0NFTkFSSU9TLFxuICBjYWxjdWxhdGVZZWFyQnJlYWtkb3duLFxuICBjb21wdXRlRmluYWxTdW1tYXJ5LFxuICBmb3JtYXRNb25leSxcbiAgZ2V0QnVkZ2V0U3BsaXQsXG59IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgeyBXb3JrYmVuY2hTY2VuZSB9IGZyb20gJy4vc2NlbmVzL1dvcmtiZW5jaFNjZW5lJztcbmltcG9ydCB7XG4gIEdhbWVIYW5kbGUsXG4gIEdhbWVQaGFzZSxcbiAgR2FtZVN0YXRlU25hcHNob3QsXG4gIFJpc2tMZXZlbCxcbiAgVGllcklkLFxuICBZZWFyQnJlYWtkb3duLFxufSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IERhc2hib2FyZFVJIH0gZnJvbSAnLi91aSc7XG5cbmNsYXNzIFByZW1pdW1BbmRQZXJpbEFwcCB7XG4gIHByaXZhdGUgc291bmQgPSBuZXcgU291bmRDb250cm9sbGVyKCk7XG4gIHByaXZhdGUgdWk6IERhc2hib2FyZFVJO1xuICBwcml2YXRlIHNjZW5lOiBXb3JrYmVuY2hTY2VuZTtcbiAgcHJpdmF0ZSBnYW1lOiBQaGFzZXIuR2FtZTtcblxuICBwcml2YXRlIHBoYXNlOiBHYW1lUGhhc2UgPSAndGl0bGUnO1xuICBwcml2YXRlIHllYXI6IDEgfCAyIHwgMyA9IDE7XG4gIHByaXZhdGUgc2VsZWN0ZWRUaWVyOiBUaWVySWQgPSAnYnJvbnplJztcbiAgcHJpdmF0ZSBtYXhBbGxvd2VkVGllcjogVGllcklkID0gJ2dvbGQnO1xuICBwcml2YXRlIGFsbG9jUGN0ID0gODA7XG4gIHByaXZhdGUgZm9yZWNhc3Q6IFJpc2tMZXZlbCA9ICdsb3cnO1xuICBwcml2YXRlIHNhdmluZ3MgPSBTVEFSVElOR19TQVZJTkdTO1xuICBwcml2YXRlIGRlYnQgPSAwO1xuICBwcml2YXRlIHN0cmFpbiA9IDA7XG4gIHByaXZhdGUgc2NvcmUgPSBCQVNFX1BMQU5OSU5HX1NDT1JFO1xuICBwcml2YXRlIGhpc3Rvcnk6IFllYXJCcmVha2Rvd25bXSA9IFtdO1xuXG4gIC8vIEFjdGl2ZSB5ZWFyIHNpbXVsYXRpb24gdGltZWxpbmUgc3RhdGVcbiAgcHJpdmF0ZSBzaW1Nb250aCA9IDA7XG4gIHByaXZhdGUgc2ltUGF1c2VkRm9yTWljcm8gPSBmYWxzZTtcbiAgcHJpdmF0ZSBtaWNyb1RyaWdnZXJlZCA9IGZhbHNlO1xuICBwcml2YXRlIG1ham9yVHJpZ2dlcmVkID0gZmFsc2U7XG4gIHByaXZhdGUgbWljcm9QYWlkRnJvbVNhdmluZ3MgPSB0cnVlO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuc2NlbmUgPSBuZXcgV29ya2JlbmNoU2NlbmUoKTtcbiAgICB0aGlzLnNjZW5lLnNldFJlYWR5Q2FsbGJhY2soKCkgPT4ge1xuICAgICAgdGhpcy5zeW5jU2NlbmVWaXN1YWxzKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnVpID0gbmV3IERhc2hib2FyZFVJKHtcbiAgICAgIG9uU3RhcnQ6ICgpID0+IHRoaXMuc3RhcnRHYW1lKCksXG4gICAgICBvblNlbGVjdFRpZXI6ICh0KSA9PiB0aGlzLnNlbGVjdFRpZXIodCksXG4gICAgICBvbkNoYW5nZUFsbG9jOiAocCkgPT4gdGhpcy5zZXRBbGxvY2F0aW9uKHApLFxuICAgICAgb25TZWxlY3RGb3JlY2FzdDogKHIpID0+IHRoaXMuc2V0Rm9yZWNhc3QociksXG4gICAgICBvblNpbXVsYXRlWWVhcjogKCkgPT4gdGhpcy5zaW11bGF0ZVllYXIoKSxcbiAgICAgIG9uTWljcm9DaG9pY2U6ICh1c2VTYXZpbmdzKSA9PiB0aGlzLnJlc29sdmVNaWNyb0V2ZW50KHVzZVNhdmluZ3MpLFxuICAgICAgb25OZXh0WWVhcjogKCkgPT4gdGhpcy5uZXh0WWVhcigpLFxuICAgICAgb25QbGF5QWdhaW46ICgpID0+IHRoaXMucmVzdGFydCgpLFxuICAgICAgb25Ub2dnbGVNdXRlOiAoKSA9PiB7XG4gICAgICAgIGNvbnN0IG11dGVkID0gdGhpcy5zb3VuZC50b2dnbGVNdXRlKCk7XG4gICAgICAgIHRoaXMudWkuc2V0TXV0ZWRMYWJlbChtdXRlZCk7XG4gICAgICB9LFxuICAgIH0pO1xuXG4gICAgdGhpcy5nYW1lID0gbmV3IFBoYXNlci5HYW1lKHtcbiAgICAgIHR5cGU6IFBoYXNlci5BVVRPLFxuICAgICAgcGFyZW50OiAnZ2FtZS1jb250YWluZXInLFxuICAgICAgd2lkdGg6IHdpbmRvdy5pbm5lcldpZHRoLFxuICAgICAgaGVpZ2h0OiB3aW5kb3cuaW5uZXJIZWlnaHQsXG4gICAgICBiYWNrZ3JvdW5kQ29sb3I6ICcjMGMxNTI0JyxcbiAgICAgIHNjYWxlOiB7XG4gICAgICAgIG1vZGU6IFBoYXNlci5TY2FsZS5SRVNJWkUsXG4gICAgICAgIGF1dG9DZW50ZXI6IFBoYXNlci5TY2FsZS5OT19DRU5URVIsXG4gICAgICB9LFxuICAgICAgcmVuZGVyOiB7XG4gICAgICAgIGFudGlhbGlhczogdHJ1ZSxcbiAgICAgICAgbWlwbWFwRmlsdGVyOiAnTElORUFSX01JUE1BUF9MSU5FQVInLFxuICAgICAgfSxcbiAgICAgIHNjZW5lOiBbdGhpcy5zY2VuZV0sXG4gICAgfSk7XG5cbiAgICB0aGlzLmdhbWUuZXZlbnRzLm9uKCdzdGVwJywgKF90aW1lOiBudW1iZXIsIGRlbHRhOiBudW1iZXIpID0+IHtcbiAgICAgIGlmICghdGhpcy5wYXVzZWQpIHtcbiAgICAgICAgdGhpcy50aWNrU2ltdWxhdGlvbihNYXRoLm1pbigwLjA1LCBkZWx0YSAvIDEwMDApKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRoaXMuYmluZEtleWJvYXJkKCk7XG4gICAgdGhpcy51aS5zZXRNdXRlZExhYmVsKHRoaXMuc291bmQuaXNNdXRlZCgpKTtcbiAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgIHRoaXMuZXhwb3NlSGFuZGxlKCk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRLZXlib2FyZCgpOiB2b2lkIHtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAoZS5rZXkgPT09ICdtJyB8fCBlLmtleSA9PT0gJ00nKSB7XG4gICAgICAgIGNvbnN0IG11dGVkID0gdGhpcy5zb3VuZC50b2dnbGVNdXRlKCk7XG4gICAgICAgIHRoaXMudWkuc2V0TXV0ZWRMYWJlbChtdXRlZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnBoYXNlID09PSAndGl0bGUnICYmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnBoYXNlID09PSAncGxhbm5pbmcnKSB7XG4gICAgICAgIGlmIChlLmtleSA9PT0gJzEnKSB0aGlzLnNlbGVjdFRpZXIoJ2Jyb256ZScpO1xuICAgICAgICBlbHNlIGlmIChlLmtleSA9PT0gJzInKSB0aGlzLnNlbGVjdFRpZXIoJ3NpbHZlcicpO1xuICAgICAgICBlbHNlIGlmIChlLmtleSA9PT0gJzMnKSB0aGlzLnNlbGVjdFRpZXIoJ2dvbGQnKTtcbiAgICAgICAgZWxzZSBpZiAoZS5rZXkgPT09ICdFbnRlcicpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy5zaW11bGF0ZVllYXIoKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAneWVhcl9zdW1tYXJ5JyAmJiAoZS5rZXkgPT09ICdFbnRlcicgfHwgZS5rZXkgPT09ICcgJykpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLm5leHRZZWFyKCk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdnYW1lb3ZlcicgJiYgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5yZXN0YXJ0KCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgZ2V0U25hcHNob3QoKTogR2FtZVN0YXRlU25hcHNob3Qge1xuICAgIGNvbnN0IHNjcmVlbiA9XG4gICAgICB0aGlzLnBoYXNlID09PSAndGl0bGUnXG4gICAgICAgID8gJ3RpdGxlJ1xuICAgICAgICA6IHRoaXMucGhhc2UgPT09ICdnYW1lb3ZlcidcbiAgICAgICAgPyAnZ2FtZW92ZXInXG4gICAgICAgIDogJ3BsYXlpbmcnO1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW4sXG4gICAgICBwaGFzZTogdGhpcy5waGFzZSxcbiAgICAgIHllYXI6IHRoaXMueWVhcixcbiAgICAgIHNlbGVjdGVkVGllcjogdGhpcy5zZWxlY3RlZFRpZXIsXG4gICAgICBtYXhBbGxvd2VkVGllcjogdGhpcy5tYXhBbGxvd2VkVGllcixcbiAgICAgIGFsbG9jUGN0OiB0aGlzLmFsbG9jUGN0LFxuICAgICAgZm9yZWNhc3Q6IHRoaXMuZm9yZWNhc3QsXG4gICAgICBzYXZpbmdzOiB0aGlzLnNhdmluZ3MsXG4gICAgICBkZWJ0OiB0aGlzLmRlYnQsXG4gICAgICBzdHJhaW46IHRoaXMuc3RyYWluLFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICBsaXZlczogTWF0aC5tYXgoMCwgMyAtIE1hdGguZmxvb3IodGhpcy5zdHJhaW4gLyAzNSkpLFxuICAgICAgcGxheWVyOiB7XG4gICAgICAgIHRpZXI6IHRoaXMuc2VsZWN0ZWRUaWVyLFxuICAgICAgICBzYXZpbmdzOiB0aGlzLnNhdmluZ3MsXG4gICAgICAgIGRlYnQ6IHRoaXMuZGVidCxcbiAgICAgICAgc3RyYWluOiB0aGlzLnN0cmFpbixcbiAgICAgIH0sXG4gICAgICBoaXN0b3J5OiBbLi4udGhpcy5oaXN0b3J5XSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJBbGwoKTogdm9pZCB7XG4gICAgY29uc3Qgc25hcCA9IHRoaXMuZ2V0U25hcHNob3QoKTtcbiAgICB0aGlzLnVpLnJlbmRlclN0YXRlKHNuYXApO1xuICAgIHRoaXMuc3luY1NjZW5lVmlzdWFscygpO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jU2NlbmVWaXN1YWxzKCk6IHZvaWQge1xuICAgIGNvbnN0IHRpZXIgPSBJTlNVUkFOQ0VfVElFUlNbdGhpcy5zZWxlY3RlZFRpZXJdO1xuICAgIGNvbnN0IHNwbGl0ID0gZ2V0QnVkZ2V0U3BsaXQodGhpcy5zZWxlY3RlZFRpZXIsIHRoaXMuYWxsb2NQY3QpO1xuICAgIHRoaXMuc2NlbmUuc3luY1N0YXRlKHtcbiAgICAgIHRpZXJJZDogdGhpcy5zZWxlY3RlZFRpZXIsXG4gICAgICBhbm51YWxQcmVtaXVtOiB0aWVyLmFubnVhbFByZW1pdW0sXG4gICAgICBkZWR1Y3RpYmxlOiB0aWVyLmRlZHVjdGlibGUsXG4gICAgICBvb3BNYXg6IHRpZXIub29wTWF4LFxuICAgICAgcHJvamVjdGVkU2F2aW5nczogdGhpcy5waGFzZSA9PT0gJ3BsYW5uaW5nJyA/IHRoaXMuc2F2aW5ncyArIHNwbGl0LmRlcG9zaXQgOiB0aGlzLnNhdmluZ3MsXG4gICAgICBkZWJ0OiB0aGlzLmRlYnQsXG4gICAgICBzdHJhaW46IHRoaXMuc3RyYWluLFxuICAgICAgc2ltdWxhdGluZzogdGhpcy5waGFzZSA9PT0gJ3NpbXVsYXRpbmcnIHx8IHRoaXMucGhhc2UgPT09ICdtaWNyb19ldmVudCcsXG4gICAgICBzaW1Nb250aDogdGhpcy5zaW1Nb250aCxcbiAgICAgIHllYXI6IHRoaXMueWVhcixcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydEdhbWUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICd0aXRsZScpIHJldHVybjtcbiAgICB2b2lkIHRoaXMuc291bmQuaW5pdEFuZFVubG9jaygpO1xuICAgIHRoaXMuc291bmQucGxheSgnc2VsZWN0Jyk7XG4gICAgdGhpcy5waGFzZSA9ICdwbGFubmluZyc7XG4gICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgfVxuXG4gIHB1YmxpYyBzZWxlY3RUaWVyKHRpZXI6IFRpZXJJZCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAncGxhbm5pbmcnKSByZXR1cm47XG4gICAgaWYgKFRJRVJfT1JERVIuaW5kZXhPZih0aWVyKSA+IFRJRVJfT1JERVIuaW5kZXhPZih0aGlzLm1heEFsbG93ZWRUaWVyKSkge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5KCdzdHJhaW4nKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5zZWxlY3RlZFRpZXIgPSB0aWVyO1xuICAgIHRoaXMuc291bmQucGxheSgnc2NhbGUnKTtcbiAgICB0aGlzLnJlbmRlckFsbCgpO1xuICB9XG5cbiAgcHVibGljIHNldEFsbG9jYXRpb24ocGN0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ3BsYW5uaW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IGNsYW1wZWQgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxMDAsIE1hdGgucm91bmQocGN0IC8gNSkgKiA1KSk7XG4gICAgaWYgKGNsYW1wZWQgIT09IHRoaXMuYWxsb2NQY3QpIHtcbiAgICAgIHRoaXMuYWxsb2NQY3QgPSBjbGFtcGVkO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5KCdjYXNoJywgeyByYXRlOiAwLjkyICsgKGNsYW1wZWQgLyAxMDApICogMC4yIH0pO1xuICAgICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc2V0Rm9yZWNhc3QocmlzazogUmlza0xldmVsKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdwbGFubmluZycpIHJldHVybjtcbiAgICB0aGlzLmZvcmVjYXN0ID0gcmlzaztcbiAgICB0aGlzLnNvdW5kLnBsYXkoJ3NlbGVjdCcpO1xuICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gIH1cblxuICBwdWJsaWMgc2ltdWxhdGVZZWFyKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAncGxhbm5pbmcnKSByZXR1cm47XG4gICAgdm9pZCB0aGlzLnNvdW5kLmluaXRBbmRVbmxvY2soKTtcbiAgICB0aGlzLnNvdW5kLnBsYXkoJ3NjYWxlJyk7XG5cbiAgICB0aGlzLnBoYXNlID0gJ3NpbXVsYXRpbmcnO1xuICAgIHRoaXMuc2ltTW9udGggPSAwO1xuICAgIHRoaXMuc2ltUGF1c2VkRm9yTWljcm8gPSBmYWxzZTtcbiAgICB0aGlzLm1pY3JvVHJpZ2dlcmVkID0gZmFsc2U7XG4gICAgdGhpcy5tYWpvclRyaWdnZXJlZCA9IGZhbHNlO1xuICAgIHRoaXMubWljcm9QYWlkRnJvbVNhdmluZ3MgPSB0cnVlO1xuICAgIHRoaXMuc2NlbmUuY2xlYXJUb2tlbnMoKTtcblxuICAgIGNvbnN0IHNjZW5hcmlvID0gWUVBUl9TQ0VOQVJJT1NbdGhpcy55ZWFyIC0gMV07XG4gICAgdGhpcy51aS5zZXRTaW1CYW5uZXIoYFNpbXVsYXRpbmcgWWVhciAke3RoaXMueWVhcn06ICR7c2NlbmFyaW8ubmFtZX1cdTIwMjZgKTtcbiAgICB0aGlzLnJlbmRlckFsbCgpO1xuICB9XG5cbiAgcHJpdmF0ZSB0aWNrU2ltdWxhdGlvbihkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdzaW11bGF0aW5nJyB8fCB0aGlzLnNpbVBhdXNlZEZvck1pY3JvKSByZXR1cm47XG5cbiAgICBjb25zdCBzY2VuYXJpbyA9IFlFQVJfU0NFTkFSSU9TW3RoaXMueWVhciAtIDFdO1xuICAgIC8vIDEyIG1vbnRocyBydW4gb3ZlciB+My40IHNlY29uZHMgKDMuNSBtb250aHMvc2VjKVxuICAgIHRoaXMuc2ltTW9udGggKz0gZHQgKiAzLjU7XG5cbiAgICAvLyBUcmlnZ2VyIHBvcC11cCBtaWNyby1ldmVudCBhdCBpdHMgc2NoZWR1bGVkIG1vbnRoXG4gICAgaWYgKCF0aGlzLm1pY3JvVHJpZ2dlcmVkICYmIHRoaXMuc2ltTW9udGggPj0gc2NlbmFyaW8ubWljcm9FdmVudC5tb250aCkge1xuICAgICAgdGhpcy5taWNyb1RyaWdnZXJlZCA9IHRydWU7XG4gICAgICB0aGlzLnNpbVBhdXNlZEZvck1pY3JvID0gdHJ1ZTtcbiAgICAgIHRoaXMucGhhc2UgPSAnbWljcm9fZXZlbnQnO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5KCdhbGVydCcpO1xuXG4gICAgICBjb25zdCBzcGxpdCA9IGdldEJ1ZGdldFNwbGl0KHRoaXMuc2VsZWN0ZWRUaWVyLCB0aGlzLmFsbG9jUGN0KTtcbiAgICAgIGNvbnN0IG1pZFllYXJDYXNoID0gdGhpcy5zYXZpbmdzICsgc3BsaXQuZGVwb3NpdDtcbiAgICAgIHRoaXMuc2NlbmUuZHJvcEV2ZW50VG9rZW4oXG4gICAgICAgIHNjZW5hcmlvLm1pY3JvRXZlbnQudG9rZW5GcmFtZSxcbiAgICAgICAgYCR7c2NlbmFyaW8ubWljcm9FdmVudC50aXRsZS5zcGxpdCgnICcpWzBdfSAke2Zvcm1hdE1vbmV5KHNjZW5hcmlvLm1pY3JvRXZlbnQuY29zdCl9YCxcbiAgICAgICAgJyNmNTllMGInLFxuICAgICAgICAwLjlcbiAgICAgICk7XG4gICAgICB0aGlzLnVpLnNldFNpbUJhbm5lcihudWxsKTtcbiAgICAgIHRoaXMudWkuc2hvd01pY3JvRXZlbnQoc2NlbmFyaW8ubWljcm9FdmVudCwgbWlkWWVhckNhc2gsIHRoaXMueWVhcik7XG4gICAgICB0aGlzLnN5bmNTY2VuZVZpc3VhbHMoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBUcmlnZ2VyIHNpZ25hdHVyZSBhbm51YWwgZXZlbnRcbiAgICBpZiAoIXRoaXMubWFqb3JUcmlnZ2VyZWQgJiYgdGhpcy5zaW1Nb250aCA+PSBzY2VuYXJpby5tYWpvckV2ZW50TW9udGgpIHtcbiAgICAgIHRoaXMubWFqb3JUcmlnZ2VyZWQgPSB0cnVlO1xuICAgICAgaWYgKHNjZW5hcmlvLm1ham9yQ2xhaW1CaWxsZWQgPiAwKSB7XG4gICAgICAgIHRoaXMuc291bmQucGxheSgnc2hpZWxkJyk7XG4gICAgICAgIHRoaXMuc2NlbmUuZHJvcEV2ZW50VG9rZW4oXG4gICAgICAgICAgc2NlbmFyaW8ubWFqb3JUb2tlbkZyYW1lLFxuICAgICAgICAgIGBCaWxsZWQgJHtmb3JtYXRNb25leShzY2VuYXJpby5tYWpvckNsYWltQmlsbGVkKX1gLFxuICAgICAgICAgICcjZjQ1YjY5JyxcbiAgICAgICAgICAxLjRcbiAgICAgICAgKTtcbiAgICAgICAgY29uc3QgdGllciA9IElOU1VSQU5DRV9USUVSU1t0aGlzLnNlbGVjdGVkVGllcl07XG4gICAgICAgIGNvbnN0IGFic29yYmVkID0gTWF0aC5tYXgoMCwgc2NlbmFyaW8ubWFqb3JDbGFpbUJpbGxlZCAtIHRpZXIub29wTWF4KTtcbiAgICAgICAgaWYgKGFic29yYmVkID4gNTAwKSB7XG4gICAgICAgICAgdGhpcy5zY2VuZS5wdWxzZVNoaWVsZChgU2hpZWxkIEFic29yYmVkICR7Zm9ybWF0TW9uZXkoYWJzb3JiZWQpfSFgKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5zb3VuZC5wbGF5KCdjYXNoJyk7XG4gICAgICAgIHRoaXMuc2NlbmUuZHJvcEV2ZW50VG9rZW4oXG4gICAgICAgICAgc2NlbmFyaW8ubWFqb3JUb2tlbkZyYW1lLFxuICAgICAgICAgIGBSb3V0aW5lIENhcmUgJHtmb3JtYXRNb25leShzY2VuYXJpby5yb3V0aW5lQmlsbGVkKX1gLFxuICAgICAgICAgICcjMmRkNGJmJyxcbiAgICAgICAgICAwLjM1XG4gICAgICAgICk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuc2ltTW9udGggPj0gMTIpIHtcbiAgICAgIHRoaXMuc2ltTW9udGggPSAxMjtcbiAgICAgIHRoaXMuZmluaXNoWWVhclNpbXVsYXRpb24oKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zeW5jU2NlbmVWaXN1YWxzKCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHJlc29sdmVNaWNyb0V2ZW50KHVzZVNhdmluZ3M6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ21pY3JvX2V2ZW50JykgcmV0dXJuO1xuICAgIHRoaXMubWljcm9QYWlkRnJvbVNhdmluZ3MgPSB1c2VTYXZpbmdzO1xuICAgIHRoaXMuc2ltUGF1c2VkRm9yTWljcm8gPSBmYWxzZTtcbiAgICB0aGlzLnBoYXNlID0gJ3NpbXVsYXRpbmcnO1xuXG4gICAgaWYgKHVzZVNhdmluZ3MpIHtcbiAgICAgIHRoaXMuc291bmQucGxheSgnY2FzaCcpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXkoJ3N0cmFpbicpO1xuICAgICAgdGhpcy5zY2VuZS5mbGFzaFN0cmFpbignKzIyJSBBUFIgRGVidCcpO1xuICAgIH1cblxuICAgIGNvbnN0IHNjZW5hcmlvID0gWUVBUl9TQ0VOQVJJT1NbdGhpcy55ZWFyIC0gMV07XG4gICAgdGhpcy51aS5yZW5kZXJTdGF0ZSh0aGlzLmdldFNuYXBzaG90KCkpO1xuICAgIHRoaXMudWkuc2V0U2ltQmFubmVyKGBTaW11bGF0aW5nIFllYXIgJHt0aGlzLnllYXJ9OiAke3NjZW5hcmlvLm5hbWV9XHUyMDI2YCk7XG4gIH1cblxuICBwcml2YXRlIGZpbmlzaFllYXJTaW11bGF0aW9uKCk6IHZvaWQge1xuICAgIGNvbnN0IHNjZW5hcmlvID0gWUVBUl9TQ0VOQVJJT1NbdGhpcy55ZWFyIC0gMV07XG4gICAgY29uc3QgYnJlYWtkb3duID0gY2FsY3VsYXRlWWVhckJyZWFrZG93bih7XG4gICAgICBzY2VuYXJpbyxcbiAgICAgIHRpZXJJZDogdGhpcy5zZWxlY3RlZFRpZXIsXG4gICAgICBhbGxvY1BjdDogdGhpcy5hbGxvY1BjdCxcbiAgICAgIGZvcmVjYXN0OiB0aGlzLmZvcmVjYXN0LFxuICAgICAgc3RhcnRpbmdTYXZpbmdzOiB0aGlzLnNhdmluZ3MsXG4gICAgICBzdGFydGluZ0RlYnQ6IHRoaXMuZGVidCxcbiAgICAgIG1pY3JvRXZlbnRQYWlkRnJvbVNhdmluZ3M6IHRoaXMubWljcm9QYWlkRnJvbVNhdmluZ3MsXG4gICAgfSk7XG5cbiAgICB0aGlzLnNhdmluZ3MgPSBicmVha2Rvd24uZW5kaW5nU2F2aW5ncztcbiAgICB0aGlzLmRlYnQgPSBicmVha2Rvd24uZW5kaW5nRGVidDtcbiAgICB0aGlzLnN0cmFpbiA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEwMCwgdGhpcy5zdHJhaW4gKyBicmVha2Rvd24uc3RyYWluRGVsdGEpKTtcbiAgICB0aGlzLmhpc3RvcnkucHVzaChicmVha2Rvd24pO1xuXG4gICAgLy8gVXBkYXRlIHJ1bm5pbmcgcGxhbm5pbmcgc2NvcmVcbiAgICBjb25zdCBmb3JlY2FzdERlbHRhID0gYnJlYWtkb3duLmZvcmVjYXN0Q29ycmVjdCA/IDUwIDogMDtcbiAgICBjb25zdCBkZWJ0UGVuYWx0eSA9IGJyZWFrZG93bi5lbmRpbmdEZWJ0ID4gMCA/IE1hdGgubWluKDkwLCBNYXRoLnJvdW5kKGJyZWFrZG93bi5lbmRpbmdEZWJ0IC8gNDApKSA6IDA7XG4gICAgY29uc3QgemVyb0RlYnRSZXdhcmQgPSBicmVha2Rvd24uZW5kaW5nRGVidCA9PT0gMCA/IDM1IDogMDtcbiAgICB0aGlzLnNjb3JlID0gTWF0aC5tYXgoMTAwLCBNYXRoLm1pbigxMDAwLCB0aGlzLnNjb3JlICsgZm9yZWNhc3REZWx0YSArIHplcm9EZWJ0UmV3YXJkIC0gZGVidFBlbmFsdHkpKTtcblxuICAgIC8vIENvdmVyYWdlIGdhcCBlbmZvcmNlbWVudCBpZiBkZWJ0IGlzIGhpZ2hcbiAgICBpZiAoYnJlYWtkb3duLmNvdmVyYWdlR2FwVHJpZ2dlcmVkKSB7XG4gICAgICBjb25zdCBjdXJyTWF4SWR4ID0gVElFUl9PUkRFUi5pbmRleE9mKHRoaXMubWF4QWxsb3dlZFRpZXIpO1xuICAgICAgdGhpcy5tYXhBbGxvd2VkVGllciA9IFRJRVJfT1JERVJbTWF0aC5tYXgoMCwgY3Vyck1heElkeCAtIDEpXTtcbiAgICAgIGlmIChUSUVSX09SREVSLmluZGV4T2YodGhpcy5zZWxlY3RlZFRpZXIpID4gVElFUl9PUkRFUi5pbmRleE9mKHRoaXMubWF4QWxsb3dlZFRpZXIpKSB7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWRUaWVyID0gdGhpcy5tYXhBbGxvd2VkVGllcjtcbiAgICAgIH1cbiAgICAgIHRoaXMuc291bmQucGxheSgnc3RyYWluJyk7XG4gICAgICB0aGlzLnNjZW5lLmZsYXNoU3RyYWluKCdDb3ZlcmFnZSBHYXAhJyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIFJlY292ZXIgdGllciBhY2Nlc3Mgd2hlbiBkZWJ0IGNsZWFyc1xuICAgICAgaWYgKHRoaXMuZGVidCA9PT0gMCkge1xuICAgICAgICB0aGlzLm1heEFsbG93ZWRUaWVyID0gJ2dvbGQnO1xuICAgICAgfVxuICAgICAgdGhpcy5zb3VuZC5wbGF5KCdjb21wbGV0ZScpO1xuICAgICAgdGhpcy5zY2VuZS5wdWxzZVNoaWVsZCgnWWVhciBDb21wbGV0ZScpO1xuICAgIH1cblxuICAgIHRoaXMucGhhc2UgPSAneWVhcl9zdW1tYXJ5JztcbiAgICB0aGlzLnVpLnNldFNpbUJhbm5lcihudWxsKTtcbiAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgIHRoaXMudWkuc2hvd1llYXJCcmVha2Rvd24oYnJlYWtkb3duKTtcbiAgfVxuXG4gIHB1YmxpYyBuZXh0WWVhcigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ3llYXJfc3VtbWFyeScpIHJldHVybjtcbiAgICB0aGlzLnNvdW5kLnBsYXkoJ3NlbGVjdCcpO1xuXG4gICAgaWYgKHRoaXMueWVhciA8IDMpIHtcbiAgICAgIHRoaXMueWVhciA9ICh0aGlzLnllYXIgKyAxKSBhcyAxIHwgMiB8IDM7XG4gICAgICB0aGlzLnNpbU1vbnRoID0gMDtcbiAgICAgIHRoaXMuc2NlbmUuY2xlYXJUb2tlbnMoKTtcbiAgICAgIC8vIERlZmF1bHQgZm9yZWNhc3Qgc3VnZ2VzdGlvbiBuZXV0cmFsL2NvbnRleHR1YWxcbiAgICAgIHRoaXMuZm9yZWNhc3QgPSB0aGlzLnllYXIgPT09IDIgPyAnbW9kZXJhdGUnIDogJ2hpZ2gnO1xuICAgICAgdGhpcy5waGFzZSA9ICdwbGFubmluZyc7XG4gICAgICB0aGlzLnJlbmRlckFsbCgpO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zdCBzdW1tYXJ5ID0gY29tcHV0ZUZpbmFsU3VtbWFyeSh0aGlzLmhpc3RvcnkpO1xuICAgICAgdGhpcy5zY29yZSA9IHN1bW1hcnkuZmluYWxTY29yZTtcbiAgICAgIHRoaXMucGhhc2UgPSAnZ2FtZW92ZXInO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5KCdjb21wbGV0ZScpO1xuICAgICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgICAgIHRoaXMudWkuc2hvd0VuZFN1bW1hcnkodGhpcy5oaXN0b3J5KTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgcmVzdGFydCgpOiB2b2lkIHtcbiAgICB0aGlzLnNvdW5kLnBsYXkoJ3NlbGVjdCcpO1xuICAgIHRoaXMueWVhciA9IDE7XG4gICAgdGhpcy5zZWxlY3RlZFRpZXIgPSAnYnJvbnplJztcbiAgICB0aGlzLm1heEFsbG93ZWRUaWVyID0gJ2dvbGQnO1xuICAgIHRoaXMuYWxsb2NQY3QgPSA4MDtcbiAgICB0aGlzLmZvcmVjYXN0ID0gJ2xvdyc7XG4gICAgdGhpcy5zYXZpbmdzID0gU1RBUlRJTkdfU0FWSU5HUztcbiAgICB0aGlzLmRlYnQgPSAwO1xuICAgIHRoaXMuc3RyYWluID0gMDtcbiAgICB0aGlzLnNjb3JlID0gQkFTRV9QTEFOTklOR19TQ09SRTtcbiAgICB0aGlzLmhpc3RvcnkgPSBbXTtcbiAgICB0aGlzLnNpbU1vbnRoID0gMDtcbiAgICB0aGlzLnNpbVBhdXNlZEZvck1pY3JvID0gZmFsc2U7XG4gICAgdGhpcy5taWNyb1RyaWdnZXJlZCA9IGZhbHNlO1xuICAgIHRoaXMubWFqb3JUcmlnZ2VyZWQgPSBmYWxzZTtcbiAgICB0aGlzLnNjZW5lLmNsZWFyVG9rZW5zKCk7XG4gICAgdGhpcy5waGFzZSA9ICdwbGFubmluZyc7XG4gICAgdGhpcy5yZW5kZXJBbGwoKTtcbiAgfVxuXG4gIHB1YmxpYyBzaW0oc2Vjb25kczogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgKiA2MCkpO1xuICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgdGhpcy50aWNrU2ltdWxhdGlvbihkdCk7XG4gICAgICB0aGlzLnNjZW5lLnN0ZXBWaXN1YWxzKGR0KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGV4cG9zZUhhbmRsZSgpOiB2b2lkIHtcbiAgICBjb25zdCBhcHAgPSB0aGlzO1xuICAgIGNvbnN0IGhhbmRsZTogR2FtZUhhbmRsZSA9IHtcbiAgICAgIGdldCBzdGF0ZSgpIHtcbiAgICAgICAgcmV0dXJuIGFwcC5nZXRTbmFwc2hvdCgpO1xuICAgICAgfSxcbiAgICAgIHNpbShzZWNvbmRzOiBudW1iZXIpIHtcbiAgICAgICAgYXBwLnNpbShzZWNvbmRzKTtcbiAgICAgIH0sXG4gICAgICBwYXVzZSgpIHtcbiAgICAgICAgYXBwLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lKCkge1xuICAgICAgICBhcHAucGF1c2VkID0gZmFsc2U7XG4gICAgICB9LFxuICAgICAgc3RhcnRHYW1lKCkge1xuICAgICAgICBhcHAuc3RhcnRHYW1lKCk7XG4gICAgICB9LFxuICAgICAgc2VsZWN0VGllcih0aWVyOiBUaWVySWQpIHtcbiAgICAgICAgYXBwLnNlbGVjdFRpZXIodGllcik7XG4gICAgICB9LFxuICAgICAgc2V0QWxsb2NhdGlvbihwY3Q6IG51bWJlcikge1xuICAgICAgICBhcHAuc2V0QWxsb2NhdGlvbihwY3QpO1xuICAgICAgfSxcbiAgICAgIHNldEZvcmVjYXN0KHJpc2s6IFJpc2tMZXZlbCkge1xuICAgICAgICBhcHAuc2V0Rm9yZWNhc3Qocmlzayk7XG4gICAgICB9LFxuICAgICAgc2ltdWxhdGVZZWFyKCkge1xuICAgICAgICBhcHAuc2ltdWxhdGVZZWFyKCk7XG4gICAgICB9LFxuICAgICAgcmVzb2x2ZU1pY3JvRXZlbnQodXNlU2F2aW5nczogYm9vbGVhbikge1xuICAgICAgICBhcHAucmVzb2x2ZU1pY3JvRXZlbnQodXNlU2F2aW5ncyk7XG4gICAgICB9LFxuICAgICAgbmV4dFllYXIoKSB7XG4gICAgICAgIGFwcC5uZXh0WWVhcigpO1xuICAgICAgfSxcbiAgICAgIHJlc3RhcnQoKSB7XG4gICAgICAgIGFwcC5yZXN0YXJ0KCk7XG4gICAgICB9LFxuICAgIH07XG4gICAgd2luZG93LmdhbWUgPSBoYW5kbGU7XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gYm9vdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRvY3VtZW50LmZvbnRzPy5yZWFkeSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBkb2N1bWVudC5mb250cy5yZWFkeTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFByb2NlZWQgZXZlbiBpZiBmb250IHJlYWRpbmVzcyByZWplY3RzXG4gICAgfVxuICB9XG4gIG5ldyBQcmVtaXVtQW5kUGVyaWxBcHAoKTtcbn1cblxudm9pZCBib290KCk7XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCB0eXBlIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG5leHBvcnQgdHlwZSBTZnhLZXkgPVxuICB8ICdzZWxlY3QnXG4gIHwgJ3NjYWxlJ1xuICB8ICdjYXNoJ1xuICB8ICdhbGVydCdcbiAgfCAnc2hpZWxkJ1xuICB8ICdzdHJhaW4nXG4gIHwgJ2NvbXBsZXRlJztcblxuZXhwb3J0IGNsYXNzIFNvdW5kQ29udHJvbGxlciB7XG4gIHByaXZhdGUgYXVkaW86IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBsb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5hdWRpbyA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4zNCxcbiAgICAgIHNmeFZvbHVtZTogMC42NSxcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAncHJlbWl1bV9wZXJpbF9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDQ1LFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgaW5pdEFuZFVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHtcbiAgICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICAgIGF3YWl0IHRoaXMuYXVkaW8ubG9hZCh7XG4gICAgICAgIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fYWN0dWFyaWFsLm1wMycsXG4gICAgICAgIHNlbGVjdDogJ2Fzc2V0cy9hdWRpby9zZnhfc2VsZWN0LndhdicsXG4gICAgICAgIHNjYWxlOiAnYXNzZXRzL2F1ZGlvL3NmeF9zY2FsZS53YXYnLFxuICAgICAgICBjYXNoOiAnYXNzZXRzL2F1ZGlvL3NmeF9jYXNoLndhdicsXG4gICAgICAgIGFsZXJ0OiAnYXNzZXRzL2F1ZGlvL3NmeF9hbGVydC53YXYnLFxuICAgICAgICBzaGllbGQ6ICdhc3NldHMvYXVkaW8vc2Z4X3NoaWVsZC53YXYnLFxuICAgICAgICBzdHJhaW46ICdhc3NldHMvYXVkaW8vc2Z4X3N0cmFpbi53YXYnLFxuICAgICAgICBjb21wbGV0ZTogJ2Fzc2V0cy9hdWRpby9zZnhfY29tcGxldGUud2F2JyxcbiAgICAgIH0pO1xuICAgIH1cbiAgICBpZiAoIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMzQsIGZhZGVNczogNjAwIH0pO1xuICAgIH1cbiAgfVxuXG4gIHBsYXkoa2V5OiBTZnhLZXksIG9wdHM/OiB7IHJhdGU/OiBudW1iZXI7IGppdHRlcj86IG51bWJlcjsgdm9sdW1lPzogbnVtYmVyIH0pOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KGtleSwgb3B0cyk7XG4gIH1cblxuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgcmV0dXJuIG11dGVkO1xuICB9XG5cbiAgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5hdWRpby5pc011dGVkKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQge1xuICBDb3VudGVyZmFjdHVhbFJvdyxcbiAgSW5zdXJhbmNlVGllcixcbiAgUmlza0xldmVsLFxuICBUaWVySWQsXG4gIFllYXJCcmVha2Rvd24sXG4gIFllYXJTY2VuYXJpbyxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBTVEFSVElOR19TQVZJTkdTID0gMTUwMDtcbmV4cG9ydCBjb25zdCBBTk5VQUxfQlVER0VUID0gNjYwMDtcbmV4cG9ydCBjb25zdCBTQVZJTkdTX0FQWSA9IDAuMDQ7XG5leHBvcnQgY29uc3QgREVCVF9BUFIgPSAwLjIyO1xuZXhwb3J0IGNvbnN0IEJBU0VfUExBTk5JTkdfU0NPUkUgPSA2NTA7XG5cbmV4cG9ydCBjb25zdCBUSUVSX09SREVSOiBUaWVySWRbXSA9IFsnYnJvbnplJywgJ3NpbHZlcicsICdnb2xkJ107XG5cbmV4cG9ydCBjb25zdCBJTlNVUkFOQ0VfVElFUlM6IFJlY29yZDxUaWVySWQsIEluc3VyYW5jZVRpZXI+ID0ge1xuICBicm9uemU6IHtcbiAgICBpZDogJ2Jyb256ZScsXG4gICAgbmFtZTogJ0Jyb256ZSBIREhQJyxcbiAgICB0YWdsaW5lOiAnTG93IFByZW1pdW0gXHUwMEI3IEhpZ2ggRGVkdWN0aWJsZScsXG4gICAgYW5udWFsUHJlbWl1bTogMjQwMCxcbiAgICBtb250aGx5UHJlbWl1bTogMjAwLFxuICAgIGRlZHVjdGlibGU6IDQwMDAsXG4gICAgY29wYXk6IDUwLFxuICAgIGNvaW5zdXJhbmNlUmF0ZTogMC4zLFxuICAgIG9vcE1heDogNzUwMCxcbiAgICBzaGllbGRGcmFtZTogMCxcbiAgICBjb2xvckhleDogJyNjZDdmMzInLFxuICAgIGNvbG9ySW50OiAweGNkN2YzMixcbiAgfSxcbiAgc2lsdmVyOiB7XG4gICAgaWQ6ICdzaWx2ZXInLFxuICAgIG5hbWU6ICdTaWx2ZXIgQmFsYW5jZWQnLFxuICAgIHRhZ2xpbmU6ICdCYWxhbmNlZCBQcmVtaXVtIFx1MDBCNyBNb2RlcmF0ZSBTaGllbGQnLFxuICAgIGFubnVhbFByZW1pdW06IDQyMDAsXG4gICAgbW9udGhseVByZW1pdW06IDM1MCxcbiAgICBkZWR1Y3RpYmxlOiAxNTAwLFxuICAgIGNvcGF5OiAzMCxcbiAgICBjb2luc3VyYW5jZVJhdGU6IDAuMixcbiAgICBvb3BNYXg6IDQ1MDAsXG4gICAgc2hpZWxkRnJhbWU6IDEsXG4gICAgY29sb3JIZXg6ICcjMzhiZGY4JyxcbiAgICBjb2xvckludDogMHgzOGJkZjgsXG4gIH0sXG4gIGdvbGQ6IHtcbiAgICBpZDogJ2dvbGQnLFxuICAgIG5hbWU6ICdHb2xkIFByZW1pZXInLFxuICAgIHRhZ2xpbmU6ICdIaWdoIFByZW1pdW0gXHUwMEI3IExvdyBEZWR1Y3RpYmxlJyxcbiAgICBhbm51YWxQcmVtaXVtOiA2MDAwLFxuICAgIG1vbnRobHlQcmVtaXVtOiA1MDAsXG4gICAgZGVkdWN0aWJsZTogNTAwLFxuICAgIGNvcGF5OiAxNSxcbiAgICBjb2luc3VyYW5jZVJhdGU6IDAuMSxcbiAgICBvb3BNYXg6IDIyMDAsXG4gICAgc2hpZWxkRnJhbWU6IDIsXG4gICAgY29sb3JIZXg6ICcjZjU5ZTBiJyxcbiAgICBjb2xvckludDogMHhmNTllMGIsXG4gIH0sXG59O1xuXG5leHBvcnQgY29uc3QgWUVBUl9TQ0VOQVJJT1M6IFllYXJTY2VuYXJpb1tdID0gW1xuICB7XG4gICAgeWVhcjogMSxcbiAgICBuYW1lOiAnVGhlIFF1aWV0IFllYXInLFxuICAgIHN1YnRpdGxlOiAnUm91dGluZSBjaGVja3VwcyAmIGxpZ2h0IHdlYXInLFxuICAgIG91dGxvb2tIaW50OlxuICAgICAgJ0FjdHVhcmlhbCBmb3JlY2FzdCBsb29rcyBjYWxtOiByb3V0aW5lIHdlbGxuZXNzIHZpc2l0cyBleHBlY3RlZCB3aXRoIHZlcnkgbG93IHByb2JhYmlsaXR5IG9mIGEgbWFqb3IgY2xhaW0uIEdyZWF0IHllYXIgdG8gYnVpbGQgbGlxdWlkIHNhdmluZ3MuJyxcbiAgICB0cnVlUmlzazogJ2xvdycsXG4gICAgcm91dGluZVZpc2l0czogMixcbiAgICByb3V0aW5lQmlsbGVkOiA0NDAsXG4gICAgbWFqb3JFdmVudFRpdGxlOiAnQW5udWFsIFdlbGxuZXNzICYgRGVudGFsIENoZWNrdXAnLFxuICAgIG1ham9yRXZlbnRNb250aDogOSxcbiAgICBtYWpvckNsYWltQmlsbGVkOiAwLFxuICAgIG1ham9yVG9rZW5GcmFtZTogMCxcbiAgICBtaWNyb0V2ZW50OiB7XG4gICAgICBpZDogJ2ZsYXRfdGlyZScsXG4gICAgICB0aXRsZTogJ1N1ZGRlbiBUaXJlIEJsb3dvdXQgJiBBbGlnbm1lbnQnLFxuICAgICAgZGVzY3JpcHRpb246XG4gICAgICAgICdBIGhpZ2h3YXkgcG90aG9sZSBydWlucyB0d28gdGlyZXMgYW5kIGtub2NrcyBvdXQgYWxpZ25tZW50LiBBdXRvIGluc3VyYW5jZSBkb2VzIG5vdCBjb3ZlciB3ZWFyL3BvdGhvbGUgdGlyZSByZXBsYWNlbWVudFx1MjAxNGNhc2ggcmVzZXJ2ZXMgYXJlIHRlc3RlZC4nLFxuICAgICAgY29zdDogMzYwLFxuICAgICAgbW9udGg6IDUsXG4gICAgICB0b2tlbkZyYW1lOiAzLFxuICAgIH0sXG4gIH0sXG4gIHtcbiAgICB5ZWFyOiAyLFxuICAgIG5hbWU6ICdNaW5vciBGZW5kZXItQmVuZGVyJyxcbiAgICBzdWJ0aXRsZTogJ01vZGVyYXRlIGNvbGxpc2lvbiAmIHVyZ2VudCBjYXJlJyxcbiAgICBvdXRsb29rSGludDpcbiAgICAgICdSZWdpb25hbCBjbGFpbSBpbmRpY2VzIGFyZSB0aWNraW5nIHVwOiBoZWF2aWVyIGNvbW11dGluZyBpbmNyZWFzZXMgb2RkcyBvZiBhIG1vZGVyYXRlIGF1dG8gY29sbGlzaW9uIG9yIHVyZ2VudCBjYXJlIHZpc2l0IHRoYXQgdGVzdHMgeW91ciBkZWR1Y3RpYmxlLicsXG4gICAgdHJ1ZVJpc2s6ICdtb2RlcmF0ZScsXG4gICAgcm91dGluZVZpc2l0czogMixcbiAgICByb3V0aW5lQmlsbGVkOiA0ODAsXG4gICAgbWFqb3JFdmVudFRpdGxlOiAnSW50ZXJzZWN0aW9uIEZlbmRlci1CZW5kZXIgJiBFUiBDaGVjaycsXG4gICAgbWFqb3JFdmVudE1vbnRoOiA4LFxuICAgIG1ham9yQ2xhaW1CaWxsZWQ6IDUyMDAsXG4gICAgbWFqb3JUb2tlbkZyYW1lOiAxLFxuICAgIG1pY3JvRXZlbnQ6IHtcbiAgICAgIGlkOiAnYWx0ZXJuYXRvcicsXG4gICAgICB0aXRsZTogJ0NhciBBbHRlcm5hdG9yICYgQmF0dGVyeSBCcmVha2Rvd24nLFxuICAgICAgZGVzY3JpcHRpb246XG4gICAgICAgICdZb3VyIGNhciBzdGFsbHMgb3V0c2lkZSB3b3JrIGFuZCBuZWVkcyBhbiBpbW1lZGlhdGUgYWx0ZXJuYXRvciBhbmQgYmF0dGVyeSBzd2FwIHRvIGtlZXAgY29tbXV0aW5nLicsXG4gICAgICBjb3N0OiA1ODAsXG4gICAgICBtb250aDogNCxcbiAgICAgIHRva2VuRnJhbWU6IDMsXG4gICAgfSxcbiAgfSxcbiAge1xuICAgIHllYXI6IDMsXG4gICAgbmFtZTogJ01ham9yIEhvc3BpdGFsIEVtZXJnZW5jeScsXG4gICAgc3VidGl0bGU6ICdDYXRhc3Ryb3BoaWMgc3VyZ2VyeSAmIGlucGF0aWVudCBjYXJlJyxcbiAgICBvdXRsb29rSGludDpcbiAgICAgICdUYWlsLXJpc2sgYWxlcnQ6IGFjdHVhcmlhbCBzdHJlc3MtdGVzdCB5ZWFyLiBBIHN1ZGRlbiBjYXRhc3Ryb3BoaWMgaG9zcGl0YWwgYmlsbCBjb3VsZCBvY2N1clx1MjAxNGNvaW5zdXJhbmNlIGFuZCB5b3VyIE91dC1vZi1Qb2NrZXQgTWF4IHdpbGwgYmUgZGVjaXNpdmUuJyxcbiAgICB0cnVlUmlzazogJ2hpZ2gnLFxuICAgIHJvdXRpbmVWaXNpdHM6IDMsXG4gICAgcm91dGluZUJpbGxlZDogNzIwLFxuICAgIG1ham9yRXZlbnRUaXRsZTogJ0VtZXJnZW5jeSBBcHBlbmRlY3RvbXkgJiBIb3NwaXRhbCBTdGF5JyxcbiAgICBtYWpvckV2ZW50TW9udGg6IDksXG4gICAgbWFqb3JDbGFpbUJpbGxlZDogMzYwMDAsXG4gICAgbWFqb3JUb2tlbkZyYW1lOiAyLFxuICAgIG1pY3JvRXZlbnQ6IHtcbiAgICAgIGlkOiAndXJnZW50X3J4JyxcbiAgICAgIHRpdGxlOiAnT3V0LW9mLU5ldHdvcmsgQW1idWxhbmNlICYgVXJnZW50IFJ4JyxcbiAgICAgIGRlc2NyaXB0aW9uOlxuICAgICAgICAnQW4gdW5leHBlY3RlZCBsYXRlLW5pZ2h0IHVyZ2VudCBjbGluaWMgJiBvdXQtb2YtbmV0d29yayB0cmFuc3BvcnQgc3VyY2hhcmdlIGFycml2ZXMgc2VwYXJhdGVseSBmcm9tIHlvdXIgbWFpbiBwb2xpY3kuJyxcbiAgICAgIGNvc3Q6IDkyMCxcbiAgICAgIG1vbnRoOiA1LFxuICAgICAgdG9rZW5GcmFtZTogMyxcbiAgICB9LFxuICB9LFxuXTtcblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdE1vbmV5KGFtb3VudDogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3Qgcm91bmRlZCA9IE1hdGgucm91bmQoYW1vdW50KTtcbiAgY29uc3Qgc2lnbiA9IHJvdW5kZWQgPCAwID8gJy0nIDogJyc7XG4gIHJldHVybiBgJHtzaWdufSQke01hdGguYWJzKHJvdW5kZWQpLnRvTG9jYWxlU3RyaW5nKCdlbi1VUycpfWA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRCdWRnZXRTcGxpdCh0aWVySWQ6IFRpZXJJZCwgYWxsb2NQY3Q6IG51bWJlcik6IHtcbiAgcHJlbWl1bTogbnVtYmVyO1xuICByZW1haW5pbmc6IG51bWJlcjtcbiAgZGVwb3NpdDogbnVtYmVyO1xuICBjdXNoaW9uOiBudW1iZXI7XG59IHtcbiAgY29uc3QgdGllciA9IElOU1VSQU5DRV9USUVSU1t0aWVySWRdO1xuICBjb25zdCBwcmVtaXVtID0gdGllci5hbm51YWxQcmVtaXVtO1xuICBjb25zdCByZW1haW5pbmcgPSBNYXRoLm1heCgwLCBBTk5VQUxfQlVER0VUIC0gcHJlbWl1bSk7XG4gIGNvbnN0IGNsYW1wZWQgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxMDAsIGFsbG9jUGN0KSk7XG4gIGNvbnN0IGRlcG9zaXQgPSBNYXRoLnJvdW5kKChyZW1haW5pbmcgKiBjbGFtcGVkKSAvIDEwMCk7XG4gIGNvbnN0IGN1c2hpb24gPSByZW1haW5pbmcgLSBkZXBvc2l0O1xuICByZXR1cm4geyBwcmVtaXVtLCByZW1haW5pbmcsIGRlcG9zaXQsIGN1c2hpb24gfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNhbGN1bGF0ZVllYXJCcmVha2Rvd24ocGFyYW1zOiB7XG4gIHNjZW5hcmlvOiBZZWFyU2NlbmFyaW87XG4gIHRpZXJJZDogVGllcklkO1xuICBhbGxvY1BjdDogbnVtYmVyO1xuICBmb3JlY2FzdDogUmlza0xldmVsO1xuICBzdGFydGluZ1NhdmluZ3M6IG51bWJlcjtcbiAgc3RhcnRpbmdEZWJ0OiBudW1iZXI7XG4gIG1pY3JvRXZlbnRQYWlkRnJvbVNhdmluZ3M6IGJvb2xlYW47XG59KTogWWVhckJyZWFrZG93biB7XG4gIGNvbnN0IHtcbiAgICBzY2VuYXJpbyxcbiAgICB0aWVySWQsXG4gICAgYWxsb2NQY3QsXG4gICAgZm9yZWNhc3QsXG4gICAgc3RhcnRpbmdTYXZpbmdzLFxuICAgIHN0YXJ0aW5nRGVidCxcbiAgICBtaWNyb0V2ZW50UGFpZEZyb21TYXZpbmdzLFxuICB9ID0gcGFyYW1zO1xuXG4gIGNvbnN0IHRpZXIgPSBJTlNVUkFOQ0VfVElFUlNbdGllcklkXTtcbiAgY29uc3QgeyBwcmVtaXVtLCBkZXBvc2l0LCBjdXNoaW9uIH0gPSBnZXRCdWRnZXRTcGxpdCh0aWVySWQsIGFsbG9jUGN0KTtcblxuICAvLyBJbnRlcmVzdCBlYXJuZWQgb24gZXhpc3RpbmcgbGlxdWlkIHNhdmluZ3MgYmVmb3JlIGNsYWltcyBoaXRcbiAgY29uc3QgaW50ZXJlc3RFYXJuZWQgPSBNYXRoLnJvdW5kKE1hdGgubWF4KDAsIHN0YXJ0aW5nU2F2aW5ncykgKiBTQVZJTkdTX0FQWSk7XG4gIGxldCBsaXF1aWQgPSBzdGFydGluZ1NhdmluZ3MgKyBpbnRlcmVzdEVhcm5lZCArIGRlcG9zaXQ7XG4gIGxldCBkZWJ0ID0gc3RhcnRpbmdEZWJ0O1xuXG4gIC8vIEV4aXN0aW5nIGRlYnQgYWNjcnVlcyBhbm51YWwgQVBSXG4gIGNvbnN0IGRlYnRJbnRlcmVzdFBhaWQgPSBNYXRoLnJvdW5kKGRlYnQgKiBERUJUX0FQUik7XG4gIGRlYnQgKz0gZGVidEludGVyZXN0UGFpZDtcblxuICAvLyAxLiBSb3V0aW5lIGNvcGF5c1xuICBjb25zdCByYXdDb3BheXMgPSBzY2VuYXJpby5yb3V0aW5lVmlzaXRzICogdGllci5jb3BheTtcbiAgY29uc3QgY29wYXlzUGFpZCA9IE1hdGgubWluKHJhd0NvcGF5cywgdGllci5vb3BNYXgpO1xuICBsZXQgb29wU29GYXIgPSBjb3BheXNQYWlkO1xuXG4gIC8vIDIuIE1ham9yIGNsYWltOiBEZWR1Y3RpYmxlIC0+IENvaW5zdXJhbmNlIC0+IGNhcHBlZCBhdCBPT1AgTWF4XG4gIGxldCBkZWR1Y3RpYmxlUGFpZCA9IDA7XG4gIGxldCBjb2luc3VyYW5jZVBhaWQgPSAwO1xuICBsZXQgb29wQ2FwcGVkQXRNYXggPSBmYWxzZTtcblxuICBpZiAoc2NlbmFyaW8ubWFqb3JDbGFpbUJpbGxlZCA+IDApIHtcbiAgICBjb25zdCByZW1haW5pbmdPb3BDYXAgPSBNYXRoLm1heCgwLCB0aWVyLm9vcE1heCAtIG9vcFNvRmFyKTtcbiAgICBkZWR1Y3RpYmxlUGFpZCA9IE1hdGgubWluKHNjZW5hcmlvLm1ham9yQ2xhaW1CaWxsZWQsIHRpZXIuZGVkdWN0aWJsZSwgcmVtYWluaW5nT29wQ2FwKTtcbiAgICBvb3BTb0ZhciArPSBkZWR1Y3RpYmxlUGFpZDtcblxuICAgIGNvbnN0IGFmdGVyRGVkdWN0aWJsZSA9IE1hdGgubWF4KDAsIHNjZW5hcmlvLm1ham9yQ2xhaW1CaWxsZWQgLSBkZWR1Y3RpYmxlUGFpZCk7XG4gICAgY29uc3QgcmF3Q29pbnN1cmFuY2UgPSBNYXRoLnJvdW5kKGFmdGVyRGVkdWN0aWJsZSAqIHRpZXIuY29pbnN1cmFuY2VSYXRlKTtcbiAgICBjb25zdCBjYXBMZWZ0ID0gTWF0aC5tYXgoMCwgdGllci5vb3BNYXggLSBvb3BTb0Zhcik7XG4gICAgaWYgKHJhd0NvaW5zdXJhbmNlID49IGNhcExlZnQgJiYgcmF3Q29pbnN1cmFuY2UgPiAwKSB7XG4gICAgICBjb2luc3VyYW5jZVBhaWQgPSBjYXBMZWZ0O1xuICAgICAgb29wQ2FwcGVkQXRNYXggPSB0cnVlO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb2luc3VyYW5jZVBhaWQgPSByYXdDb2luc3VyYW5jZTtcbiAgICB9XG4gICAgb29wU29GYXIgKz0gY29pbnN1cmFuY2VQYWlkO1xuICB9XG5cbiAgY29uc3QgdG90YWxCaWxsZWQgPSBzY2VuYXJpby5yb3V0aW5lQmlsbGVkICsgc2NlbmFyaW8ubWFqb3JDbGFpbUJpbGxlZDtcbiAgY29uc3QgcGxheWVySW5zdXJhbmNlT29wID0gY29wYXlzUGFpZCArIGRlZHVjdGlibGVQYWlkICsgY29pbnN1cmFuY2VQYWlkO1xuICBjb25zdCB0b3RhbEluc3VyZXJQYWlkID0gTWF0aC5tYXgoMCwgdG90YWxCaWxsZWQgLSBwbGF5ZXJJbnN1cmFuY2VPb3ApO1xuXG4gIC8vIDMuIE1pY3JvLWV2ZW50IHBheW1lbnRcbiAgY29uc3QgbWljcm9Db3N0ID0gc2NlbmFyaW8ubWljcm9FdmVudC5jb3N0O1xuICBpZiAobWljcm9FdmVudFBhaWRGcm9tU2F2aW5ncykge1xuICAgIGxpcXVpZCAtPSBtaWNyb0Nvc3Q7XG4gIH0gZWxzZSB7XG4gICAgZGVidCArPSBtaWNyb0Nvc3Q7XG4gIH1cblxuICAvLyA0LiBQYXkgaW5zdXJhbmNlIE9PUCBmcm9tIGxpcXVpZCBzYXZpbmdzOyBzaG9ydGZhbGwgYmVjb21lcyBkZWJ0XG4gIGxpcXVpZCAtPSBwbGF5ZXJJbnN1cmFuY2VPb3A7XG4gIGlmIChsaXF1aWQgPCAwKSB7XG4gICAgZGVidCArPSBNYXRoLmFicyhsaXF1aWQpO1xuICAgIGxpcXVpZCA9IDA7XG4gIH1cblxuICAvLyBJZiBwbGF5ZXIgaGFzIGxlZnRvdmVyIGxpcXVpZCBjYXNoIGFuZCBleGlzdGluZyBkZWJ0LCBhdXRvbWF0aWNhbGx5IHBheSBkb3duIGRlYnQ/XG4gIC8vIEtlZXAgaXQgdHJhbnNwYXJlbnQ6IGxlYXZlIGxpcXVpZCA+PSAwIGFuZCB0cmFjayByZW1haW5pbmcgZGVidCBjbGVhbmx5LlxuICAvLyBBY3R1YWxseSwgaWYgbGlxdWlkID4gNTAwIGFuZCBkZWJ0ID4gMCwgZG9uJ3QgYXV0by1kcmFpbiBzaWxlbnRseVx1MjAxNGxldCBkZWJ0IHJlbWFpbiB2aXNpYmxlIGFzIHN0cmFpbiFcblxuICBjb25zdCB0b3RhbEFubnVhbENvc3QgPVxuICAgIHByZW1pdW0gKyBwbGF5ZXJJbnN1cmFuY2VPb3AgKyBtaWNyb0Nvc3QgKyBkZWJ0SW50ZXJlc3RQYWlkO1xuXG4gIGNvbnN0IGZvcmVjYXN0Q29ycmVjdCA9IGZvcmVjYXN0ID09PSBzY2VuYXJpby50cnVlUmlzaztcbiAgY29uc3QgY292ZXJhZ2VHYXBUcmlnZ2VyZWQgPSBkZWJ0ID49IDEyMDA7XG4gIGNvbnN0IHN0cmFpbkRlbHRhID0gZGVidCA+IDAgPyBNYXRoLm1pbig1NSwgTWF0aC5yb3VuZChkZWJ0IC8gNzApICsgMTIpIDogLTE1O1xuXG4gIHJldHVybiB7XG4gICAgeWVhcjogc2NlbmFyaW8ueWVhcixcbiAgICB0aWVySWQsXG4gICAgZm9yZWNhc3QsXG4gICAgZm9yZWNhc3RDb3JyZWN0LFxuICAgIGFubnVhbFByZW1pdW06IHByZW1pdW0sXG4gICAgc2F2aW5nc0RlcG9zaXRlZDogZGVwb3NpdCxcbiAgICBkaXNjcmV0aW9uYXJ5QnVmZmVyOiBjdXNoaW9uLFxuICAgIGludGVyZXN0RWFybmVkLFxuICAgIHRvdGFsQmlsbGVkLFxuICAgIGNvcGF5c1BhaWQsXG4gICAgZGVkdWN0aWJsZVBhaWQsXG4gICAgY29pbnN1cmFuY2VQYWlkLFxuICAgIG9vcENhcHBlZEF0TWF4LFxuICAgIHRvdGFsSW5zdXJlclBhaWQsXG4gICAgcGxheWVySW5zdXJhbmNlT29wLFxuICAgIG1pY3JvRXZlbnRDb3N0OiBtaWNyb0Nvc3QsXG4gICAgbWljcm9FdmVudFBhaWRGcm9tU2F2aW5ncyxcbiAgICBkZWJ0SW50ZXJlc3RQYWlkLFxuICAgIHRvdGFsQW5udWFsQ29zdCxcbiAgICBlbmRpbmdTYXZpbmdzOiBNYXRoLnJvdW5kKGxpcXVpZCksXG4gICAgZW5kaW5nRGVidDogTWF0aC5yb3VuZChkZWJ0KSxcbiAgICBzdHJhaW5EZWx0YSxcbiAgICBjb3ZlcmFnZUdhcFRyaWdnZXJlZCxcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNpbXVsYXRlRml4ZWRUaWVyQWxsWWVhcnModGllcklkOiBUaWVySWQpOiBDb3VudGVyZmFjdHVhbFJvdyB7XG4gIGxldCBzYXZpbmdzID0gU1RBUlRJTkdfU0FWSU5HUztcbiAgbGV0IGRlYnQgPSAwO1xuICBsZXQgdG90YWxQcmVtaXVtcyA9IDA7XG4gIGxldCB0b3RhbE9vcCA9IDA7XG4gIGxldCB0b3RhbENvc3QgPSAwO1xuICBsZXQgcGVha0RlYnQgPSAwO1xuXG4gIGZvciAoY29uc3Qgc2NlbmFyaW8gb2YgWUVBUl9TQ0VOQVJJT1MpIHtcbiAgICBjb25zdCByZXMgPSBjYWxjdWxhdGVZZWFyQnJlYWtkb3duKHtcbiAgICAgIHNjZW5hcmlvLFxuICAgICAgdGllcklkLFxuICAgICAgYWxsb2NQY3Q6IDgwLFxuICAgICAgZm9yZWNhc3Q6IHNjZW5hcmlvLnRydWVSaXNrLFxuICAgICAgc3RhcnRpbmdTYXZpbmdzOiBzYXZpbmdzLFxuICAgICAgc3RhcnRpbmdEZWJ0OiBkZWJ0LFxuICAgICAgbWljcm9FdmVudFBhaWRGcm9tU2F2aW5nczogdHJ1ZSxcbiAgICB9KTtcbiAgICB0b3RhbFByZW1pdW1zICs9IHJlcy5hbm51YWxQcmVtaXVtO1xuICAgIHRvdGFsT29wICs9IHJlcy5wbGF5ZXJJbnN1cmFuY2VPb3AgKyByZXMubWljcm9FdmVudENvc3Q7XG4gICAgdG90YWxDb3N0ICs9IHJlcy50b3RhbEFubnVhbENvc3Q7XG4gICAgc2F2aW5ncyA9IHJlcy5lbmRpbmdTYXZpbmdzO1xuICAgIGRlYnQgPSByZXMuZW5kaW5nRGVidDtcbiAgICBpZiAoZGVidCA+IHBlYWtEZWJ0KSBwZWFrRGVidCA9IGRlYnQ7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGxhYmVsOiBgQWxsLSR7SU5TVVJBTkNFX1RJRVJTW3RpZXJJZF0ubmFtZS5zcGxpdCgnICcpWzBdfWAsXG4gICAgaXNQbGF5ZXI6IGZhbHNlLFxuICAgIHRvdGFsUHJlbWl1bXMsXG4gICAgdG90YWxPb3AsXG4gICAgdG90YWxDb3N0LFxuICAgIGVuZGluZ1NhdmluZ3M6IHNhdmluZ3MsXG4gICAgcGVha0RlYnQsXG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlRmluYWxTdW1tYXJ5KGhpc3Rvcnk6IFllYXJCcmVha2Rvd25bXSk6IHtcbiAgdG90YWxDb3N0OiBudW1iZXI7XG4gIHRvdGFsUHJlbWl1bXM6IG51bWJlcjtcbiAgdG90YWxPb3A6IG51bWJlcjtcbiAgdG90YWxJbnN1cmVyUGFpZDogbnVtYmVyO1xuICBlbmRpbmdTYXZpbmdzOiBudW1iZXI7XG4gIGVuZGluZ0RlYnQ6IG51bWJlcjtcbiAgcGVha0RlYnQ6IG51bWJlcjtcbiAgemVyb0RlYnRCb251czogbnVtYmVyO1xuICBmb3JlY2FzdEJvbnVzOiBudW1iZXI7XG4gIGVmZmljaWVuY3lCb251czogbnVtYmVyO1xuICBmaW5hbFNjb3JlOiBudW1iZXI7XG4gIGdyYWRlOiAnUycgfCAnQScgfCAnQicgfCAnQycgfCAnRCc7XG4gIGNvbXBhcmlzb25zOiBDb3VudGVyZmFjdHVhbFJvd1tdO1xufSB7XG4gIGNvbnN0IHRvdGFsUHJlbWl1bXMgPSBoaXN0b3J5LnJlZHVjZSgocywgeSkgPT4gcyArIHkuYW5udWFsUHJlbWl1bSwgMCk7XG4gIGNvbnN0IHRvdGFsT29wID0gaGlzdG9yeS5yZWR1Y2UoXG4gICAgKHMsIHkpID0+IHMgKyB5LnBsYXllckluc3VyYW5jZU9vcCArIHkubWljcm9FdmVudENvc3QsXG4gICAgMFxuICApO1xuICBjb25zdCB0b3RhbENvc3QgPSBoaXN0b3J5LnJlZHVjZSgocywgeSkgPT4gcyArIHkudG90YWxBbm51YWxDb3N0LCAwKTtcbiAgY29uc3QgdG90YWxJbnN1cmVyUGFpZCA9IGhpc3RvcnkucmVkdWNlKChzLCB5KSA9PiBzICsgeS50b3RhbEluc3VyZXJQYWlkLCAwKTtcbiAgY29uc3QgbGFzdCA9IGhpc3RvcnlbaGlzdG9yeS5sZW5ndGggLSAxXTtcbiAgY29uc3QgZW5kaW5nU2F2aW5ncyA9IGxhc3QgPyBsYXN0LmVuZGluZ1NhdmluZ3MgOiBTVEFSVElOR19TQVZJTkdTO1xuICBjb25zdCBlbmRpbmdEZWJ0ID0gbGFzdCA/IGxhc3QuZW5kaW5nRGVidCA6IDA7XG4gIGNvbnN0IHBlYWtEZWJ0ID0gaGlzdG9yeS5yZWR1Y2UoKG0sIHkpID0+IE1hdGgubWF4KG0sIHkuZW5kaW5nRGVidCksIDApO1xuXG4gIGNvbnN0IHplcm9EZWJ0Qm9udXMgPSBwZWFrRGVidCA9PT0gMCA/IDE1MCA6IDA7XG4gIGNvbnN0IGNvcnJlY3RGb3JlY2FzdHMgPSBoaXN0b3J5LmZpbHRlcigoeSkgPT4geS5mb3JlY2FzdENvcnJlY3QpLmxlbmd0aDtcbiAgY29uc3QgZm9yZWNhc3RCb251cyA9IGNvcnJlY3RGb3JlY2FzdHMgKiA1MDtcbiAgLy8gT3B0aW1hbCAzLXllYXIgY29zdCBpcyBhcm91bmQgJDE3LDAwMC0kMTksMDAwOyByZXdhcmQga2VlcGluZyB0b3RhbCBjb3N0IGJlbG93ICQyMSw1MDBcbiAgY29uc3QgZWZmaWNpZW5jeUJvbnVzID1cbiAgICB0b3RhbENvc3QgPD0gMTg4MDAgPyAxMjAgOiB0b3RhbENvc3QgPD0gMjA1MDAgPyA3NSA6IHRvdGFsQ29zdCA8PSAyMjAwMCA/IDM1IDogMDtcblxuICBjb25zdCBzdHJhaW5QZW5hbHR5ID0gaGlzdG9yeS5yZWR1Y2UoXG4gICAgKHAsIHkpID0+IHAgKyAoeS5lbmRpbmdEZWJ0ID4gMCA/IE1hdGgubWluKDEyMCwgTWF0aC5yb3VuZCh5LmVuZGluZ0RlYnQgLyAzNSkpIDogMCksXG4gICAgMFxuICApO1xuXG4gIGNvbnN0IHJhd1Njb3JlID1cbiAgICBCQVNFX1BMQU5OSU5HX1NDT1JFICtcbiAgICB6ZXJvRGVidEJvbnVzICtcbiAgICBmb3JlY2FzdEJvbnVzICtcbiAgICBlZmZpY2llbmN5Qm9udXMgK1xuICAgIE1hdGgubWluKDgwLCBNYXRoLnJvdW5kKGVuZGluZ1NhdmluZ3MgLyA2MCkpIC1cbiAgICBzdHJhaW5QZW5hbHR5O1xuICBjb25zdCBmaW5hbFNjb3JlID0gTWF0aC5tYXgoMTAwLCBNYXRoLm1pbigxMDAwLCByYXdTY29yZSkpO1xuXG4gIGxldCBncmFkZTogJ1MnIHwgJ0EnIHwgJ0InIHwgJ0MnIHwgJ0QnID0gJ0MnO1xuICBpZiAoZmluYWxTY29yZSA+PSA5MDApIGdyYWRlID0gJ1MnO1xuICBlbHNlIGlmIChmaW5hbFNjb3JlID49IDgwMCkgZ3JhZGUgPSAnQSc7XG4gIGVsc2UgaWYgKGZpbmFsU2NvcmUgPj0gNjgwKSBncmFkZSA9ICdCJztcbiAgZWxzZSBpZiAoZmluYWxTY29yZSA+PSA1MjApIGdyYWRlID0gJ0MnO1xuICBlbHNlIGdyYWRlID0gJ0QnO1xuXG4gIGNvbnN0IHBsYXllclJvdzogQ291bnRlcmZhY3R1YWxSb3cgPSB7XG4gICAgbGFiZWw6ICdZb3VyIFBsYW4nLFxuICAgIGlzUGxheWVyOiB0cnVlLFxuICAgIHRvdGFsUHJlbWl1bXMsXG4gICAgdG90YWxPb3AsXG4gICAgdG90YWxDb3N0LFxuICAgIGVuZGluZ1NhdmluZ3MsXG4gICAgcGVha0RlYnQsXG4gIH07XG5cbiAgY29uc3QgY29tcGFyaXNvbnM6IENvdW50ZXJmYWN0dWFsUm93W10gPSBbXG4gICAgcGxheWVyUm93LFxuICAgIHNpbXVsYXRlRml4ZWRUaWVyQWxsWWVhcnMoJ2Jyb256ZScpLFxuICAgIHNpbXVsYXRlRml4ZWRUaWVyQWxsWWVhcnMoJ3NpbHZlcicpLFxuICAgIHNpbXVsYXRlRml4ZWRUaWVyQWxsWWVhcnMoJ2dvbGQnKSxcbiAgXTtcblxuICByZXR1cm4ge1xuICAgIHRvdGFsQ29zdCxcbiAgICB0b3RhbFByZW1pdW1zLFxuICAgIHRvdGFsT29wLFxuICAgIHRvdGFsSW5zdXJlclBhaWQsXG4gICAgZW5kaW5nU2F2aW5ncyxcbiAgICBlbmRpbmdEZWJ0LFxuICAgIHBlYWtEZWJ0LFxuICAgIHplcm9EZWJ0Qm9udXMsXG4gICAgZm9yZWNhc3RCb251cyxcbiAgICBlZmZpY2llbmN5Qm9udXMsXG4gICAgZmluYWxTY29yZSxcbiAgICBncmFkZSxcbiAgICBjb21wYXJpc29ucyxcbiAgfTtcbn1cbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBJTlNVUkFOQ0VfVElFUlMsIGZvcm1hdE1vbmV5IH0gZnJvbSAnLi4vZGF0YSc7XG5pbXBvcnQgeyBUaWVySWQgfSBmcm9tICcuLi90eXBlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgV29ya2JlbmNoVmlzdWFsU3RhdGUge1xuICB0aWVySWQ6IFRpZXJJZDtcbiAgYW5udWFsUHJlbWl1bTogbnVtYmVyO1xuICBkZWR1Y3RpYmxlOiBudW1iZXI7XG4gIG9vcE1heDogbnVtYmVyO1xuICBwcm9qZWN0ZWRTYXZpbmdzOiBudW1iZXI7XG4gIGRlYnQ6IG51bWJlcjtcbiAgc3RyYWluOiBudW1iZXI7XG4gIHNpbXVsYXRpbmc6IGJvb2xlYW47XG4gIHNpbU1vbnRoOiBudW1iZXI7IC8vIDAuLjEyXG4gIHllYXI6IDEgfCAyIHwgMztcbn1cblxuaW50ZXJmYWNlIEZsb2F0aW5nQ2FsbG91dCB7XG4gIHRleHQ6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICB2eTogbnVtYmVyO1xuICBsaWZlOiBudW1iZXI7XG4gIG1heExpZmU6IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIERyb3BwZWRUb2tlbiB7XG4gIHNwcml0ZTogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICB2eTogbnVtYmVyO1xuICBsYW5kZWQ6IGJvb2xlYW47XG4gIG9mZnNldFg6IG51bWJlcjtcbiAgdGFyZ2V0WU9mZnNldDogbnVtYmVyO1xuICBhbHBoYTogbnVtYmVyO1xufVxuXG5leHBvcnQgY2xhc3MgV29ya2JlbmNoU2NlbmUgZXh0ZW5kcyBQaGFzZXIuU2NlbmUge1xuICBwcml2YXRlIGJnITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIHNjYWxlR2Z4ITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIHRpbWVsaW5lR2Z4ITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIHNoaWVsZFNwcml0ZSE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSBsZWZ0TGFiZWxUaXRsZSE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIGxlZnRMYWJlbFZhbCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIHJpZ2h0TGFiZWxUaXRsZSE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIHJpZ2h0TGFiZWxWYWwhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBjZW50ZXJTdGF0dXNUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgbW9udGhUZXh0czogUGhhc2VyLkdhbWVPYmplY3RzLlRleHRbXSA9IFtdO1xuXG4gIHByaXZhdGUgY2FsbG91dHM6IEZsb2F0aW5nQ2FsbG91dFtdID0gW107XG4gIHByaXZhdGUgZHJvcHBlZFRva2VuczogRHJvcHBlZFRva2VuW10gPSBbXTtcblxuICAvLyBQaHlzaWNzIHN0YXRlIGZvciBCYWxhbmNlIFNjYWxlIEZ1bGNydW1cbiAgcHJpdmF0ZSBiZWFtQW5nbGUgPSAwOyAvLyByYWRpYW5zXG4gIHByaXZhdGUgYmVhbUFuZ3VsYXJWZWwgPSAwO1xuICBwcml2YXRlIHRhcmdldEJlYW1BbmdsZSA9IDA7XG4gIHByaXZhdGUgc2hpZWxkUHVsc2UgPSAwO1xuICBwcml2YXRlIHN0cmFpbkZsYXNoID0gMDtcbiAgcHJpdmF0ZSBlbGFwc2VkID0gMDtcblxuICAvLyBMYXlvdXQgZ2VvbWV0cnkgKGNvbXB1dGVkIGluIGxheW91dCgpKVxuICBwcml2YXRlIGN4ID0gNjQwO1xuICBwcml2YXRlIGN5ID0gMzYwO1xuICBwcml2YXRlIHNjYWxlVW5pdCA9IDE7XG4gIHByaXZhdGUgcGl2b3RZID0gMjYwO1xuICBwcml2YXRlIGJlYW1IYWxmTGVuID0gMTU1O1xuICBwcml2YXRlIHBhbkRyb3AgPSA5ODtcblxuICBwcml2YXRlIHZpc3VhbFN0YXRlOiBXb3JrYmVuY2hWaXN1YWxTdGF0ZSA9IHtcbiAgICB0aWVySWQ6ICdzaWx2ZXInLFxuICAgIGFubnVhbFByZW1pdW06IDQyMDAsXG4gICAgZGVkdWN0aWJsZTogMTUwMCxcbiAgICBvb3BNYXg6IDQ1MDAsXG4gICAgcHJvamVjdGVkU2F2aW5nczogMzQyMCxcbiAgICBkZWJ0OiAwLFxuICAgIHN0cmFpbjogMCxcbiAgICBzaW11bGF0aW5nOiBmYWxzZSxcbiAgICBzaW1Nb250aDogMCxcbiAgICB5ZWFyOiAxLFxuICB9O1xuXG4gIHByaXZhdGUgcmVhZHlDYWxsYmFjaz86ICgpID0+IHZvaWQ7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgc3VwZXIoeyBrZXk6ICdXb3JrYmVuY2hTY2VuZScgfSk7XG4gIH1cblxuICBzZXRSZWFkeUNhbGxiYWNrKGNiOiAoKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgdGhpcy5yZWFkeUNhbGxiYWNrID0gY2I7XG4gIH1cblxuICBwcmVsb2FkKCk6IHZvaWQge1xuICAgIHRoaXMubG9hZC5pbWFnZSgnZGVza19iZycsICdhc3NldHMvYmFja2dyb3VuZHMvZGVza19iZy5wbmcnKTtcbiAgICB0aGlzLmxvYWQuc3ByaXRlc2hlZXQoJ3NoaWVsZHMnLCAnYXNzZXRzL3Nwcml0ZXMvc2hpZWxkX2VtYmxlbXNfNHgxLnBuZycsIHtcbiAgICAgIGZyYW1lV2lkdGg6IDI1NixcbiAgICAgIGZyYW1lSGVpZ2h0OiAyNTYsXG4gICAgfSk7XG4gICAgdGhpcy5sb2FkLnNwcml0ZXNoZWV0KCd0b2tlbnMnLCAnYXNzZXRzL3Nwcml0ZXMvZXZlbnRfdG9rZW5zXzR4MS5wbmcnLCB7XG4gICAgICBmcmFtZVdpZHRoOiAyNTYsXG4gICAgICBmcmFtZUhlaWdodDogMjU2LFxuICAgIH0pO1xuICB9XG5cbiAgY3JlYXRlKCk6IHZvaWQge1xuICAgIC8vIFJlc2V0IHBlci1ydW4gY29sbGVjdGlvbnMgb24gc2NlbmUgcmVzdGFydFxuICAgIHRoaXMuY2FsbG91dHMgPSBbXTtcbiAgICB0aGlzLmRyb3BwZWRUb2tlbnMgPSBbXTtcbiAgICB0aGlzLm1vbnRoVGV4dHMgPSBbXTtcbiAgICB0aGlzLmJlYW1BbmdsZSA9IDA7XG4gICAgdGhpcy5iZWFtQW5ndWxhclZlbCA9IDA7XG4gICAgdGhpcy5zaGllbGRQdWxzZSA9IDA7XG4gICAgdGhpcy5zdHJhaW5GbGFzaCA9IDA7XG4gICAgdGhpcy5lbGFwc2VkID0gMDtcblxuICAgIHRoaXMuYmcgPSB0aGlzLmFkZC5pbWFnZSgwLCAwLCAnZGVza19iZycpLnNldE9yaWdpbigwLjUpO1xuICAgIHRoaXMuc2NhbGVHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIHRoaXMudGltZWxpbmVHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuXG4gICAgdGhpcy5zaGllbGRTcHJpdGUgPSB0aGlzLmFkZFxuICAgICAgLmltYWdlKDAsIDAsICdzaGllbGRzJywgSU5TVVJBTkNFX1RJRVJTW3RoaXMudmlzdWFsU3RhdGUudGllcklkXS5zaGllbGRGcmFtZSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDEyKTtcblxuICAgIGNvbnN0IHRpdGxlU3R5bGU6IFBoYXNlci5UeXBlcy5HYW1lT2JqZWN0cy5UZXh0LlRleHRTdHlsZSA9IHtcbiAgICAgIGZvbnRGYW1pbHk6ICdDaGFrcmFQZXRjaCwgc2Fucy1zZXJpZicsXG4gICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICBjb2xvcjogJyM5NGEzYjgnLFxuICAgICAgYWxpZ246ICdjZW50ZXInLFxuICAgIH07XG4gICAgY29uc3QgdmFsU3R5bGU6IFBoYXNlci5UeXBlcy5HYW1lT2JqZWN0cy5UZXh0LlRleHRTdHlsZSA9IHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTcGFjZU1vbm8sIG1vbm9zcGFjZScsXG4gICAgICBmb250U2l6ZTogJzE3cHgnLFxuICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICBjb2xvcjogJyNmOGZhZmMnLFxuICAgICAgYWxpZ246ICdjZW50ZXInLFxuICAgICAgc3Ryb2tlOiAnIzA5MTExZScsXG4gICAgICBzdHJva2VUaGlja25lc3M6IDQsXG4gICAgfTtcblxuICAgIHRoaXMubGVmdExhYmVsVGl0bGUgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMCwgMCwgJ0ZJWEVEIFBSRU1JVU0nLCB0aXRsZVN0eWxlKVxuICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAuc2V0RGVwdGgoMTQpO1xuICAgIHRoaXMubGVmdExhYmVsVmFsID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDAsICckNCwyMDAveXInLCB7IC4uLnZhbFN0eWxlLCBjb2xvcjogJyNlMmIzNTQnIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgIC5zZXREZXB0aCgxNCk7XG5cbiAgICB0aGlzLnJpZ2h0TGFiZWxUaXRsZSA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCAnREVEVUNUSUJMRSAvIFJJU0snLCB0aXRsZVN0eWxlKVxuICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAuc2V0RGVwdGgoMTQpO1xuICAgIHRoaXMucmlnaHRMYWJlbFZhbCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCAnJDEsNTAwIGRlZCcsIHsgLi4udmFsU3R5bGUsIGNvbG9yOiAnIzM4YmRmOCcgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDE0KTtcblxuICAgIHRoaXMuY2VudGVyU3RhdHVzVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCAnQkFMQU5DRUQgRlVMQ1JVTScsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ0NoYWtyYVBldGNoLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnIzJkZDRiZicsXG4gICAgICAgIHN0cm9rZTogJyMwOTExMWUnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDQsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAuc2V0RGVwdGgoMTQpO1xuXG4gICAgY29uc3QgbW9udGhzID0gWydKJywgJ0YnLCAnTScsICdBJywgJ00nLCAnSicsICdKJywgJ0EnLCAnUycsICdPJywgJ04nLCAnRCddO1xuICAgIGZvciAoY29uc3QgbSBvZiBtb250aHMpIHtcbiAgICAgIGNvbnN0IG10ID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMCwgbSwge1xuICAgICAgICAgIGZvbnRGYW1pbHk6ICdTcGFjZU1vbm8sIG1vbm9zcGFjZScsXG4gICAgICAgICAgZm9udFNpemU6ICcxMXB4JyxcbiAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgICBjb2xvcjogJyM2NDc0OGInLFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgICAgLnNldERlcHRoKDEwKTtcbiAgICAgIHRoaXMubW9udGhUZXh0cy5wdXNoKG10KTtcbiAgICB9XG5cbiAgICB0aGlzLmxheW91dCh0aGlzLnNjYWxlLndpZHRoLCB0aGlzLnNjYWxlLmhlaWdodCk7XG4gICAgdGhpcy5zY2FsZS5vbigncmVzaXplJywgdGhpcy5oYW5kbGVSZXNpemUsIHRoaXMpO1xuXG4gICAgdGhpcy5ldmVudHMub25jZSgnc2h1dGRvd24nLCAoKSA9PiB7XG4gICAgICB0aGlzLnNjYWxlLm9mZigncmVzaXplJywgdGhpcy5oYW5kbGVSZXNpemUsIHRoaXMpO1xuICAgICAgdGhpcy5jbGVhclRva2VucygpO1xuICAgICAgdGhpcy5jbGVhckNhbGxvdXRzKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnJlY29tcHV0ZVRhcmdldEFuZ2xlKCk7XG4gICAgdGhpcy5kcmF3V29ya2JlbmNoKCk7XG4gICAgdGhpcy5yZWFkeUNhbGxiYWNrPy4oKTtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlUmVzaXplKGdhbWVTaXplOiBQaGFzZXIuU3RydWN0cy5TaXplKTogdm9pZCB7XG4gICAgdGhpcy5sYXlvdXQoZ2FtZVNpemUud2lkdGgsIGdhbWVTaXplLmhlaWdodCk7XG4gIH1cblxuICBwcml2YXRlIGxheW91dCh3aWR0aDogbnVtYmVyLCBoZWlnaHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5iZykgcmV0dXJuO1xuXG4gICAgdGhpcy5jeCA9IHdpZHRoICogMC41O1xuICAgIC8vIFNsaWdodCB2ZXJ0aWNhbCBzaGlmdCB0byBzaXQgY29tZm9ydGFibHkgYmVuZWF0aCB0b3AgSFVEIGJhclxuICAgIGNvbnN0IGh1ZE9mZnNldCA9IGhlaWdodCA8IDQ4MCA/IDIyIDogMzQ7XG4gICAgdGhpcy5jeSA9IGhlaWdodCAqIDAuNSArIGh1ZE9mZnNldCAqIDAuNDU7XG5cbiAgICAvLyBDb3ZlciBiYWNrZ3JvdW5kIGNsZWFubHlcbiAgICBjb25zdCBiZ1NjYWxlID0gTWF0aC5tYXgod2lkdGggLyAyMDQ4LCBoZWlnaHQgLyAxMDI0KTtcbiAgICB0aGlzLmJnLnNldFBvc2l0aW9uKHdpZHRoICogMC41LCBoZWlnaHQgKiAwLjUpLnNldFNjYWxlKGJnU2NhbGUpO1xuXG4gICAgLy8gQXZhaWxhYmxlIG9wZW4gY2VudGVyIHdpZHRoIGJldHdlZW4gc2lkZSBwYW5lbHNcbiAgICBjb25zdCBwYW5lbFJlc2VydmUgPSB3aWR0aCA8PSA5NjAgPyA0OTUgOiA2MjA7XG4gICAgY29uc3Qgb3BlblcgPSBNYXRoLm1heCgyNDAsIHdpZHRoIC0gcGFuZWxSZXNlcnZlKTtcbiAgICBjb25zdCBvcGVuSCA9IE1hdGgubWF4KDIyMCwgaGVpZ2h0IC0gKGhlaWdodCA8IDQ4MCA/IDkwIDogMTQwKSk7XG5cbiAgICB0aGlzLnNjYWxlVW5pdCA9IE1hdGgubWluKG9wZW5XIC8gNDIwLCBvcGVuSCAvIDM2MCwgMS4xOCk7XG4gICAgdGhpcy5zY2FsZVVuaXQgPSBNYXRoLm1heCgwLjU2LCB0aGlzLnNjYWxlVW5pdCk7XG5cbiAgICB0aGlzLmJlYW1IYWxmTGVuID0gMTQ4ICogdGhpcy5zY2FsZVVuaXQ7XG4gICAgdGhpcy5wYW5Ecm9wID0gODggKiB0aGlzLnNjYWxlVW5pdDtcbiAgICB0aGlzLnBpdm90WSA9IHRoaXMuY3kgLSA2NCAqIHRoaXMuc2NhbGVVbml0O1xuXG4gICAgY29uc3Qgc2hpZWxkU2NhbGUgPSAwLjI5ICogdGhpcy5zY2FsZVVuaXQ7XG4gICAgdGhpcy5zaGllbGRTcHJpdGUuc2V0UG9zaXRpb24odGhpcy5jeCwgdGhpcy5waXZvdFkgKyA2MCAqIHRoaXMuc2NhbGVVbml0KS5zZXRTY2FsZShzaGllbGRTY2FsZSk7XG5cbiAgICB0aGlzLmNlbnRlclN0YXR1c1RleHQuc2V0UG9zaXRpb24odGhpcy5jeCwgdGhpcy5waXZvdFkgKyAxNDYgKiB0aGlzLnNjYWxlVW5pdCk7XG4gICAgdGhpcy5jZW50ZXJTdGF0dXNUZXh0LnNldEZvbnRTaXplKE1hdGgubWF4KDExLCBNYXRoLnJvdW5kKDEzICogdGhpcy5zY2FsZVVuaXQpKSk7XG5cbiAgICBjb25zdCB0aXRsZVB4ID0gTWF0aC5tYXgoMTAsIE1hdGgucm91bmQoMTEuNSAqIHRoaXMuc2NhbGVVbml0KSk7XG4gICAgY29uc3QgdmFsUHggPSBNYXRoLm1heCgxMywgTWF0aC5yb3VuZCgxNiAqIHRoaXMuc2NhbGVVbml0KSk7XG4gICAgdGhpcy5sZWZ0TGFiZWxUaXRsZS5zZXRGb250U2l6ZSh0aXRsZVB4KTtcbiAgICB0aGlzLmxlZnRMYWJlbFZhbC5zZXRGb250U2l6ZSh2YWxQeCk7XG4gICAgdGhpcy5yaWdodExhYmVsVGl0bGUuc2V0Rm9udFNpemUodGl0bGVQeCk7XG4gICAgdGhpcy5yaWdodExhYmVsVmFsLnNldEZvbnRTaXplKHZhbFB4KTtcblxuICAgIC8vIFRpbWVsaW5lIGJhciBjbGVhbmx5IGJlbG93IHRoZSBzY2FsZSBwZWRlc3RhbCBhbmQgdGlsdGVkIHBhbiBsYWJlbHNcbiAgICBjb25zdCB0cmFja1cgPSBNYXRoLm1pbihvcGVuVyAqIDAuOSwgMzgwICogdGhpcy5zY2FsZVVuaXQpO1xuICAgIGNvbnN0IHRyYWNrWSA9IE1hdGgubWluKGhlaWdodCAtIDI0LCB0aGlzLnBpdm90WSArIDIwNiAqIHRoaXMuc2NhbGVVbml0KTtcbiAgICBjb25zdCBzdGFydFggPSB0aGlzLmN4IC0gdHJhY2tXICogMC41O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy5tb250aFRleHRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBteCA9IHN0YXJ0WCArICh0cmFja1cgKiBpKSAvIDExO1xuICAgICAgdGhpcy5tb250aFRleHRzW2ldLnNldFBvc2l0aW9uKG14LCB0cmFja1kgKyAxNCk7XG4gICAgfVxuXG4gICAgdGhpcy5kcmF3V29ya2JlbmNoKCk7XG4gIH1cblxuICBwdWJsaWMgc3luY1N0YXRlKG5leHQ6IFdvcmtiZW5jaFZpc3VhbFN0YXRlKTogdm9pZCB7XG4gICAgY29uc3QgdGllckNoYW5nZWQgPSBuZXh0LnRpZXJJZCAhPT0gdGhpcy52aXN1YWxTdGF0ZS50aWVySWQ7XG4gICAgdGhpcy52aXN1YWxTdGF0ZSA9IHsgLi4ubmV4dCB9O1xuXG4gICAgaWYgKHRoaXMuc2hpZWxkU3ByaXRlICYmIHRoaXMuc2hpZWxkU3ByaXRlLnNjZW5lKSB7XG4gICAgICBjb25zdCB0aWVyID0gSU5TVVJBTkNFX1RJRVJTW25leHQudGllcklkXTtcbiAgICAgIHRoaXMuc2hpZWxkU3ByaXRlLnNldEZyYW1lKHRpZXIuc2hpZWxkRnJhbWUpO1xuICAgICAgaWYgKHRpZXJDaGFuZ2VkKSB7XG4gICAgICAgIHRoaXMuc2hpZWxkUHVsc2UgPSAxLjA7XG4gICAgICAgIHRoaXMuYmVhbUFuZ3VsYXJWZWwgKz0gKG5leHQudGllcklkID09PSAnZ29sZCcgPyAtMC45IDogbmV4dC50aWVySWQgPT09ICdicm9uemUnID8gMC45IDogMC4zNSk7XG4gICAgICB9XG4gICAgICB0aGlzLmxlZnRMYWJlbFZhbC5zZXRUZXh0KGAke2Zvcm1hdE1vbmV5KG5leHQuYW5udWFsUHJlbWl1bSl9L3lyYCk7XG4gICAgICB0aGlzLnJpZ2h0TGFiZWxWYWwuc2V0VGV4dChgJHtmb3JtYXRNb25leShuZXh0LmRlZHVjdGlibGUpfSBkZWRgKTtcbiAgICB9XG5cbiAgICB0aGlzLnJlY29tcHV0ZVRhcmdldEFuZ2xlKCk7XG4gIH1cblxuICBwdWJsaWMgZHJvcEV2ZW50VG9rZW4oZnJhbWU6IG51bWJlciwgbGFiZWw6IHN0cmluZywgY29sb3I6IHN0cmluZywgd2VpZ2h0SW1wdWxzZSA9IDEuMSk6IHZvaWQge1xuICAgIGlmICghdGhpcy5zY2VuZSB8fCAhdGhpcy5zY2FsZUdmeCkgcmV0dXJuO1xuICAgIGNvbnN0IHJpZ2h0WCA9IHRoaXMuY3ggKyBNYXRoLmNvcyh0aGlzLmJlYW1BbmdsZSkgKiB0aGlzLmJlYW1IYWxmTGVuO1xuICAgIGNvbnN0IHJpZ2h0UGFuWSA9IHRoaXMucGl2b3RZICsgTWF0aC5zaW4odGhpcy5iZWFtQW5nbGUpICogdGhpcy5iZWFtSGFsZkxlbiArIHRoaXMucGFuRHJvcDtcbiAgICBjb25zdCBvZmZzZXRYID0gKHRoaXMuZHJvcHBlZFRva2Vucy5sZW5ndGggJSAzIC0gMSkgKiAyMCAqIHRoaXMuc2NhbGVVbml0O1xuXG4gICAgY29uc3Qgc3ByaXRlID0gdGhpcy5hZGRcbiAgICAgIC5pbWFnZShyaWdodFggKyBvZmZzZXRYLCByaWdodFBhblkgLSAxMjAgKiB0aGlzLnNjYWxlVW5pdCwgJ3Rva2VucycsIGZyYW1lKVxuICAgICAgLnNldFNjYWxlKDAuMjEgKiB0aGlzLnNjYWxlVW5pdClcbiAgICAgIC5zZXREZXB0aCgxMyk7XG5cbiAgICB0aGlzLmRyb3BwZWRUb2tlbnMucHVzaCh7XG4gICAgICBzcHJpdGUsXG4gICAgICB2eTogNDAsXG4gICAgICBsYW5kZWQ6IGZhbHNlLFxuICAgICAgb2Zmc2V0WCxcbiAgICAgIHRhcmdldFlPZmZzZXQ6IC0xOCAqIHRoaXMuc2NhbGVVbml0IC0gTWF0aC5taW4oMiwgdGhpcy5kcm9wcGVkVG9rZW5zLmxlbmd0aCkgKiA4ICogdGhpcy5zY2FsZVVuaXQsXG4gICAgICBhbHBoYTogMSxcbiAgICB9KTtcblxuICAgIHRoaXMuYmVhbUFuZ3VsYXJWZWwgKz0gd2VpZ2h0SW1wdWxzZTtcbiAgICB0aGlzLnNwYXduQ2FsbG91dChyaWdodFgsIHJpZ2h0UGFuWSAtIDQwICogdGhpcy5zY2FsZVVuaXQsIGxhYmVsLCBjb2xvcik7XG4gIH1cblxuICBwdWJsaWMgcHVsc2VTaGllbGQobGFiZWw/OiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLnNoaWVsZFB1bHNlID0gMS4yNTtcbiAgICBpZiAobGFiZWwgJiYgdGhpcy5zaGllbGRTcHJpdGUpIHtcbiAgICAgIHRoaXMuc3Bhd25DYWxsb3V0KHRoaXMuY3gsIHRoaXMucGl2b3RZICsgMTIgKiB0aGlzLnNjYWxlVW5pdCwgbGFiZWwsICcjMmRkNGJmJyk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGZsYXNoU3RyYWluKGxhYmVsPzogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5zdHJhaW5GbGFzaCA9IDEuMjtcbiAgICB0aGlzLmJlYW1Bbmd1bGFyVmVsICs9IDEuMjtcbiAgICBpZiAobGFiZWwpIHtcbiAgICAgIHRoaXMuc3Bhd25DYWxsb3V0KHRoaXMuY3gsIHRoaXMucGl2b3RZICsgMTIgKiB0aGlzLnNjYWxlVW5pdCwgbGFiZWwsICcjZjQ1YjY5Jyk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNwYXduQ2FsbG91dCh4OiBudW1iZXIsIHk6IG51bWJlciwgdGV4dDogc3RyaW5nLCBjb2xvciA9ICcjZjhmYWZjJyk6IHZvaWQge1xuICAgIGlmICghdGhpcy5hZGQpIHJldHVybjtcbiAgICBjb25zdCBvYmogPSB0aGlzLmFkZFxuICAgICAgLnRleHQoeCwgeSwgdGV4dCwge1xuICAgICAgICBmb250RmFtaWx5OiAnU3BhY2VNb25vLCBtb25vc3BhY2UnLFxuICAgICAgICBmb250U2l6ZTogYCR7TWF0aC5tYXgoMTIsIE1hdGgucm91bmQoMTQgKiB0aGlzLnNjYWxlVW5pdCkpfXB4YCxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yLFxuICAgICAgICBzdHJva2U6ICcjMDgxMDFjJyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA0LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDIwKTtcbiAgICB0aGlzLmNhbGxvdXRzLnB1c2goeyB0ZXh0OiBvYmosIHZ5OiAtMzQsIGxpZmU6IDAsIG1heExpZmU6IDEuOCB9KTtcbiAgfVxuXG4gIHB1YmxpYyBjbGVhclRva2VucygpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IHQgb2YgdGhpcy5kcm9wcGVkVG9rZW5zKSB7XG4gICAgICB0LnNwcml0ZS5kZXN0cm95KCk7XG4gICAgfVxuICAgIHRoaXMuZHJvcHBlZFRva2VucyA9IFtdO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhckNhbGxvdXRzKCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgYyBvZiB0aGlzLmNhbGxvdXRzKSB7XG4gICAgICBjLnRleHQuZGVzdHJveSgpO1xuICAgIH1cbiAgICB0aGlzLmNhbGxvdXRzID0gW107XG4gIH1cblxuICBwcml2YXRlIHJlY29tcHV0ZVRhcmdldEFuZ2xlKCk6IHZvaWQge1xuICAgIC8vIENvbXBhcmUgRml4ZWQgUHJlbWl1bSB3ZWlnaHQgKGxlZnQsIG5lZ2F0aXZlIGFuZ2xlKSB2cyBFZmZlY3RpdmUgUmlzayBFeHBvc3VyZSAocmlnaHQsIHBvc2l0aXZlIGFuZ2xlKVxuICAgIGNvbnN0IHByZW1pdW1XZWlnaHQgPSB0aGlzLnZpc3VhbFN0YXRlLmFubnVhbFByZW1pdW07XG4gICAgLy8gVW5jb3ZlcmVkIGRlZHVjdGlibGUvT09QIHJpc2sgZGVjcmVhc2VzIGFzIHByb2plY3RlZCBzYXZpbmdzIGdyb3dcbiAgICBjb25zdCBidWZmZXJSYXRpbyA9IE1hdGgubWluKFxuICAgICAgMSxcbiAgICAgIHRoaXMudmlzdWFsU3RhdGUucHJvamVjdGVkU2F2aW5ncyAvIE1hdGgubWF4KDEsIHRoaXMudmlzdWFsU3RhdGUuZGVkdWN0aWJsZSlcbiAgICApO1xuICAgIGNvbnN0IHJpc2tXZWlnaHQgPVxuICAgICAgdGhpcy52aXN1YWxTdGF0ZS5kZWR1Y3RpYmxlICogKDEuMjUgLSAwLjU1ICogYnVmZmVyUmF0aW8pICtcbiAgICAgIHRoaXMudmlzdWFsU3RhdGUub29wTWF4ICogMC4yOCArXG4gICAgICB0aGlzLnZpc3VhbFN0YXRlLmRlYnQgKiAwLjY1O1xuXG4gICAgY29uc3QgZGlmZiA9IChyaXNrV2VpZ2h0IC0gcHJlbWl1bVdlaWdodCkgLyA1NTAwO1xuICAgIHRoaXMudGFyZ2V0QmVhbUFuZ2xlID0gUGhhc2VyLk1hdGguQ2xhbXAoZGlmZiAqIDAuMzQsIC0wLjI4LCAwLjI4KTtcblxuICAgIGlmICh0aGlzLmNlbnRlclN0YXR1c1RleHQpIHtcbiAgICAgIGlmICh0aGlzLnZpc3VhbFN0YXRlLmRlYnQgPiAwIHx8IHRoaXMudmlzdWFsU3RhdGUuc3RyYWluID49IDUwKSB7XG4gICAgICAgIHRoaXMuY2VudGVyU3RhdHVzVGV4dC5zZXRUZXh0KCdGSU5BTkNJQUwgU1RSQUlOJyk7XG4gICAgICAgIHRoaXMuY2VudGVyU3RhdHVzVGV4dC5zZXRDb2xvcignI2Y0NWI2OScpO1xuICAgICAgfSBlbHNlIGlmIChNYXRoLmFicyh0aGlzLnRhcmdldEJlYW1BbmdsZSkgPCAwLjA4KSB7XG4gICAgICAgIHRoaXMuY2VudGVyU3RhdHVzVGV4dC5zZXRUZXh0KCdPUFRJTUFMIEVRVUlMSUJSSVVNJyk7XG4gICAgICAgIHRoaXMuY2VudGVyU3RhdHVzVGV4dC5zZXRDb2xvcignIzJkZDRiZicpO1xuICAgICAgfSBlbHNlIGlmICh0aGlzLnRhcmdldEJlYW1BbmdsZSA8IDApIHtcbiAgICAgICAgdGhpcy5jZW50ZXJTdGF0dXNUZXh0LnNldFRleHQoJ0hJR0ggRklYRUQgUFJFTUlVTScpO1xuICAgICAgICB0aGlzLmNlbnRlclN0YXR1c1RleHQuc2V0Q29sb3IoJyNlMmIzNTQnKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuY2VudGVyU3RhdHVzVGV4dC5zZXRUZXh0KCdERURVQ1RJQkxFIEVYUE9TVVJFJyk7XG4gICAgICAgIHRoaXMuY2VudGVyU3RhdHVzVGV4dC5zZXRDb2xvcignI2Y1OWUwYicpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHVwZGF0ZShfdGltZTogbnVtYmVyLCBkZWx0YTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjA1LCBkZWx0YSAvIDEwMDApO1xuICAgIHRoaXMuc3RlcFZpc3VhbHMoZHQpO1xuICB9XG5cbiAgcHVibGljIHN0ZXBWaXN1YWxzKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmVsYXBzZWQgKz0gZHQ7XG5cbiAgICAvLyBTcHJpbmctZGFtcGVyIGZ1bGNydW0gcGh5c2ljc1xuICAgIGNvbnN0IHN0aWZmbmVzcyA9IDI0O1xuICAgIGNvbnN0IGRhbXBpbmcgPSA1LjQ7XG4gICAgY29uc3QgZ2VudGxlQnJlYXRoID0gTWF0aC5zaW4odGhpcy5lbGFwc2VkICogMS40KSAqIDAuMDA4O1xuICAgIGNvbnN0IGFjY2VsID0gKHRoaXMudGFyZ2V0QmVhbUFuZ2xlICsgZ2VudGxlQnJlYXRoIC0gdGhpcy5iZWFtQW5nbGUpICogc3RpZmZuZXNzIC0gdGhpcy5iZWFtQW5ndWxhclZlbCAqIGRhbXBpbmc7XG4gICAgdGhpcy5iZWFtQW5ndWxhclZlbCArPSBhY2NlbCAqIGR0O1xuICAgIHRoaXMuYmVhbUFuZ2xlID0gUGhhc2VyLk1hdGguQ2xhbXAodGhpcy5iZWFtQW5nbGUgKyB0aGlzLmJlYW1Bbmd1bGFyVmVsICogZHQsIC0wLjM2LCAwLjM2KTtcblxuICAgIGlmICh0aGlzLnNoaWVsZFB1bHNlID4gMCkge1xuICAgICAgdGhpcy5zaGllbGRQdWxzZSA9IE1hdGgubWF4KDAsIHRoaXMuc2hpZWxkUHVsc2UgLSBkdCAqIDIuMik7XG4gICAgfVxuICAgIGlmICh0aGlzLnN0cmFpbkZsYXNoID4gMCkge1xuICAgICAgdGhpcy5zdHJhaW5GbGFzaCA9IE1hdGgubWF4KDAsIHRoaXMuc3RyYWluRmxhc2ggLSBkdCAqIDEuOCk7XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIHNoaWVsZCBwdWxzZSBzY2FsZVxuICAgIGlmICh0aGlzLnNoaWVsZFNwcml0ZSkge1xuICAgICAgY29uc3QgYmFzZVNjYWxlID0gMC4yOSAqIHRoaXMuc2NhbGVVbml0O1xuICAgICAgdGhpcy5zaGllbGRTcHJpdGUuc2V0U2NhbGUoYmFzZVNjYWxlICogKDEgKyB0aGlzLnNoaWVsZFB1bHNlICogMC4xNCkpO1xuICAgICAgaWYgKHRoaXMuc3RyYWluRmxhc2ggPiAwLjA1KSB7XG4gICAgICAgIHRoaXMuc2hpZWxkU3ByaXRlLnNldFRpbnQoMHhmNDViNjkpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5zaGllbGRTcHJpdGUuY2xlYXJUaW50KCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIGRyb3BwZWQgZXZlbnQgdG9rZW5zIHJlc3Rpbmcgb24gdGhlIHJpZ2h0IHBhblxuICAgIGNvbnN0IHJpZ2h0WCA9IHRoaXMuY3ggKyBNYXRoLmNvcyh0aGlzLmJlYW1BbmdsZSkgKiB0aGlzLmJlYW1IYWxmTGVuO1xuICAgIGNvbnN0IHJpZ2h0UGFuWSA9IHRoaXMucGl2b3RZICsgTWF0aC5zaW4odGhpcy5iZWFtQW5nbGUpICogdGhpcy5iZWFtSGFsZkxlbiArIHRoaXMucGFuRHJvcDtcbiAgICBmb3IgKGNvbnN0IHRva2VuIG9mIHRoaXMuZHJvcHBlZFRva2Vucykge1xuICAgICAgaWYgKCF0b2tlbi5sYW5kZWQpIHtcbiAgICAgICAgdG9rZW4udnkgKz0gNjgwICogZHQ7XG4gICAgICAgIHRva2VuLnNwcml0ZS55ICs9IHRva2VuLnZ5ICogZHQ7XG4gICAgICAgIHRva2VuLnNwcml0ZS54ID0gcmlnaHRYICsgdG9rZW4ub2Zmc2V0WDtcbiAgICAgICAgaWYgKHRva2VuLnNwcml0ZS55ID49IHJpZ2h0UGFuWSArIHRva2VuLnRhcmdldFlPZmZzZXQpIHtcbiAgICAgICAgICB0b2tlbi5zcHJpdGUueSA9IHJpZ2h0UGFuWSArIHRva2VuLnRhcmdldFlPZmZzZXQ7XG4gICAgICAgICAgdG9rZW4ubGFuZGVkID0gdHJ1ZTtcbiAgICAgICAgICB0b2tlbi52eSA9IDA7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRva2VuLnNwcml0ZS54ID0gcmlnaHRYICsgdG9rZW4ub2Zmc2V0WDtcbiAgICAgICAgdG9rZW4uc3ByaXRlLnkgPSByaWdodFBhblkgKyB0b2tlbi50YXJnZXRZT2Zmc2V0O1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBmbG9hdGluZyBjYWxsb3V0c1xuICAgIGZvciAobGV0IGkgPSB0aGlzLmNhbGxvdXRzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBjID0gdGhpcy5jYWxsb3V0c1tpXTtcbiAgICAgIGMubGlmZSArPSBkdDtcbiAgICAgIGMudGV4dC55ICs9IGMudnkgKiBkdDtcbiAgICAgIGMudGV4dC5zZXRBbHBoYShNYXRoLm1heCgwLCAxIC0gYy5saWZlIC8gYy5tYXhMaWZlKSk7XG4gICAgICBpZiAoYy5saWZlID49IGMubWF4TGlmZSkge1xuICAgICAgICBjLnRleHQuZGVzdHJveSgpO1xuICAgICAgICB0aGlzLmNhbGxvdXRzLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmRyYXdXb3JrYmVuY2goKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1dvcmtiZW5jaCgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuc2NhbGVHZngpIHJldHVybjtcbiAgICBjb25zdCBnID0gdGhpcy5zY2FsZUdmeDtcbiAgICBnLmNsZWFyKCk7XG5cbiAgICBjb25zdCB1ID0gdGhpcy5zY2FsZVVuaXQ7XG4gICAgY29uc3QgY3ggPSB0aGlzLmN4O1xuICAgIGNvbnN0IHB5ID0gdGhpcy5waXZvdFk7XG4gICAgY29uc3QgdGllciA9IElOU1VSQU5DRV9USUVSU1t0aGlzLnZpc3VhbFN0YXRlLnRpZXJJZF07XG5cbiAgICAvLyBTdWJ0bGUgYWN0dWFyaWFsIHRhcmdldCByZXRpY2xlIHJpbmdzIGJlaGluZCBmdWxjcnVtXG4gICAgZy5saW5lU3R5bGUoMSwgMHgyZGQ0YmYsIDAuMTQpO1xuICAgIGcuc3Ryb2tlQ2lyY2xlKGN4LCBweSArIDU4ICogdSwgMTMyICogdSk7XG4gICAgZy5saW5lU3R5bGUoMSwgMHhlMmIzNTQsIDAuMTIpO1xuICAgIGcuc3Ryb2tlQ2lyY2xlKGN4LCBweSArIDU4ICogdSwgMTcwICogdSk7XG5cbiAgICAvLyBTaGllbGQgcHJvdGVjdGlvbiBoYWxvIHJpbmcgYXJvdW5kIGNlbnRlciBzaGllbGRcbiAgICBjb25zdCBidWZmZXJSYXRpbyA9IFBoYXNlci5NYXRoLkNsYW1wKFxuICAgICAgdGhpcy52aXN1YWxTdGF0ZS5wcm9qZWN0ZWRTYXZpbmdzIC8gTWF0aC5tYXgoMSwgdGhpcy52aXN1YWxTdGF0ZS5kZWR1Y3RpYmxlKSxcbiAgICAgIDAsXG4gICAgICAxXG4gICAgKTtcbiAgICBjb25zdCBoYWxvQ29sb3IgPVxuICAgICAgdGhpcy5zdHJhaW5GbGFzaCA+IDAuMSB8fCB0aGlzLnZpc3VhbFN0YXRlLmRlYnQgPiAwXG4gICAgICAgID8gMHhmNDViNjlcbiAgICAgICAgOiBidWZmZXJSYXRpbyA+PSAwLjk1XG4gICAgICAgID8gMHgyZGQ0YmZcbiAgICAgICAgOiBidWZmZXJSYXRpbyA+PSAwLjVcbiAgICAgICAgPyAweGY1OWUwYlxuICAgICAgICA6IDB4ZjQ1YjY5O1xuICAgIGNvbnN0IGhhbG9SYWRpdXMgPSAoNDYgKyB0aGlzLnNoaWVsZFB1bHNlICogMTQpICogdTtcbiAgICBnLmxpbmVTdHlsZSgzICogdSwgaGFsb0NvbG9yLCAwLjI1ICsgdGhpcy5zaGllbGRQdWxzZSAqIDAuNCk7XG4gICAgZy5zdHJva2VDaXJjbGUoY3gsIHB5ICsgNjIgKiB1LCBoYWxvUmFkaXVzKTtcblxuICAgIC8vIFBlZGVzdGFsIGJhc2UgKHN0ZXBwZWQgc2xhdGUgKyBicmFzcyB0cmltKVxuICAgIGNvbnN0IGJhc2VZID0gcHkgKyAxMTQgKiB1O1xuICAgIGcuZmlsbFN0eWxlKDB4MWUyOTNiLCAwLjk2KTtcbiAgICBnLmxpbmVTdHlsZSgyICogdSwgMHhlMmIzNTQsIDAuNzUpO1xuICAgIGcuZmlsbFJvdW5kZWRSZWN0KGN4IC0gNzIgKiB1LCBiYXNlWSwgMTQ0ICogdSwgMTYgKiB1LCA1ICogdSk7XG4gICAgZy5zdHJva2VSb3VuZGVkUmVjdChjeCAtIDcyICogdSwgYmFzZVksIDE0NCAqIHUsIDE2ICogdSwgNSAqIHUpO1xuXG4gICAgZy5maWxsU3R5bGUoMHgzMzQxNTUsIDAuOTgpO1xuICAgIGcuZmlsbFJvdW5kZWRSZWN0KGN4IC0gNTAgKiB1LCBiYXNlWSAtIDEyICogdSwgMTAwICogdSwgMTQgKiB1LCA0ICogdSk7XG4gICAgZy5maWxsU3R5bGUoMHgyZGQ0YmYsIDAuNyk7XG4gICAgZy5maWxsUmVjdChjeCAtIDM4ICogdSwgYmFzZVkgLSA2ICogdSwgNzYgKiB1LCAyLjUgKiB1KTtcblxuICAgIC8vIFZlcnRpY2FsIGJydXNoZWQtc3RlZWwgcGlsbGFyXG4gICAgZy5maWxsU3R5bGUoMHgyODM2NGIsIDEpO1xuICAgIGcubGluZVN0eWxlKDEuNSAqIHUsIDB4NjQ3NDhiLCAwLjgpO1xuICAgIGcuZmlsbFJlY3QoY3ggLSAxMSAqIHUsIHB5IC0gMTAgKiB1LCAyMiAqIHUsIDExNCAqIHUpO1xuICAgIGcuc3Ryb2tlUmVjdChjeCAtIDExICogdSwgcHkgLSAxMCAqIHUsIDIyICogdSwgMTE0ICogdSk7XG5cbiAgICAvLyBCcmFzcyBwb2ludGVkIGFwZXggYWJvdmUgZnVsY3J1bVxuICAgIGcuZmlsbFN0eWxlKDB4ZTJiMzU0LCAxKTtcbiAgICBnLmZpbGxUcmlhbmdsZShjeCwgcHkgLSAzNCAqIHUsIGN4IC0gMTIgKiB1LCBweSAtIDggKiB1LCBjeCArIDEyICogdSwgcHkgLSA4ICogdSk7XG5cbiAgICAvLyBUaWx0aW5nIGJlYW0gZW5kcG9pbnRzXG4gICAgY29uc3QgZHggPSBNYXRoLmNvcyh0aGlzLmJlYW1BbmdsZSkgKiB0aGlzLmJlYW1IYWxmTGVuO1xuICAgIGNvbnN0IGR5ID0gTWF0aC5zaW4odGhpcy5iZWFtQW5nbGUpICogdGhpcy5iZWFtSGFsZkxlbjtcbiAgICBjb25zdCBseCA9IGN4IC0gZHg7XG4gICAgY29uc3QgbHkgPSBweSAtIGR5O1xuICAgIGNvbnN0IHJ4ID0gY3ggKyBkeDtcbiAgICBjb25zdCByeSA9IHB5ICsgZHk7XG5cbiAgICAvLyBTdXNwZW5zaW9uIHJvZHMgJiBwYW5zIChhbHdheXMgaGFuZyB2ZXJ0aWNhbGx5IGRvd24pXG4gICAgY29uc3QgcGFuVyA9IDg4ICogdTtcbiAgICBjb25zdCBwYW5IID0gMTQgKiB1O1xuICAgIGNvbnN0IGxlZnRQYW5ZID0gbHkgKyB0aGlzLnBhbkRyb3A7XG4gICAgY29uc3QgcmlnaHRQYW5ZID0gcnkgKyB0aGlzLnBhbkRyb3A7XG5cbiAgICBnLmxpbmVTdHlsZSgxLjggKiB1LCAweDk0YTNiOCwgMC44NSk7XG4gICAgLy8gTGVmdCByb2RzXG4gICAgZy5saW5lQmV0d2VlbihseCwgbHksIGx4IC0gcGFuVyAqIDAuNDIsIGxlZnRQYW5ZKTtcbiAgICBnLmxpbmVCZXR3ZWVuKGx4LCBseSwgbHggKyBwYW5XICogMC40MiwgbGVmdFBhblkpO1xuICAgIC8vIFJpZ2h0IHJvZHNcbiAgICBnLmxpbmVCZXR3ZWVuKHJ4LCByeSwgcnggLSBwYW5XICogMC40MiwgcmlnaHRQYW5ZKTtcbiAgICBnLmxpbmVCZXR3ZWVuKHJ4LCByeSwgcnggKyBwYW5XICogMC40MiwgcmlnaHRQYW5ZKTtcblxuICAgIC8vIExlZnQgUGFuIGNvbnRlbnRzOiBzdGFja2VkIGJyYXNzIHByZW1pdW0gY29pbnNcbiAgICBjb25zdCBjb2luQ291bnQgPSB0aGlzLnZpc3VhbFN0YXRlLnRpZXJJZCA9PT0gJ2dvbGQnID8gNSA6IHRoaXMudmlzdWFsU3RhdGUudGllcklkID09PSAnc2lsdmVyJyA/IDMgOiAyO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY29pbkNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IGN5Q29pbiA9IGxlZnRQYW5ZIC0gKDYgKyBpICogNy41KSAqIHU7XG4gICAgICBnLmZpbGxTdHlsZSgweGUyYjM1NCwgMC45NSk7XG4gICAgICBnLmxpbmVTdHlsZSgxLjIgKiB1LCAweDc4MzUwZiwgMC44KTtcbiAgICAgIGcuZmlsbFJvdW5kZWRSZWN0KGx4IC0gMjIgKiB1LCBjeUNvaW4sIDQ0ICogdSwgNi41ICogdSwgMyAqIHUpO1xuICAgICAgZy5zdHJva2VSb3VuZGVkUmVjdChseCAtIDIyICogdSwgY3lDb2luLCA0NCAqIHUsIDYuNSAqIHUsIDMgKiB1KTtcbiAgICB9XG5cbiAgICAvLyBSaWdodCBQYW4gY29udGVudHM6IGRlZHVjdGlibGUgcmlzayBibG9ja3MgKHNpemVkIGJ5IGRlZHVjdGlibGUpXG4gICAgY29uc3QgYmxvY2tDb3VudCA9IHRoaXMudmlzdWFsU3RhdGUudGllcklkID09PSAnYnJvbnplJyA/IDQgOiB0aGlzLnZpc3VhbFN0YXRlLnRpZXJJZCA9PT0gJ3NpbHZlcicgPyAyIDogMTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGJsb2NrQ291bnQ7IGkrKykge1xuICAgICAgY29uc3QgYnlCbG9jayA9IHJpZ2h0UGFuWSAtICg3ICsgaSAqIDgpICogdTtcbiAgICAgIGcuZmlsbFN0eWxlKHRpZXIuY29sb3JJbnQsIDAuODgpO1xuICAgICAgZy5saW5lU3R5bGUoMS4yICogdSwgMHgwZjE3MmEsIDAuOSk7XG4gICAgICBnLmZpbGxSb3VuZGVkUmVjdChyeCAtIDIwICogdSwgYnlCbG9jaywgNDAgKiB1LCA3ICogdSwgMiAqIHUpO1xuICAgICAgZy5zdHJva2VSb3VuZGVkUmVjdChyeCAtIDIwICogdSwgYnlCbG9jaywgNDAgKiB1LCA3ICogdSwgMiAqIHUpO1xuICAgIH1cblxuICAgIC8vIERyYXcgTGVmdCAmIFJpZ2h0IGJyYXNzLXJpbW1lZCBwYW5zXG4gICAgdGhpcy5kcmF3UGFuKGcsIGx4LCBsZWZ0UGFuWSwgcGFuVywgcGFuSCwgMHhlMmIzNTQpO1xuICAgIHRoaXMuZHJhd1BhbihnLCByeCwgcmlnaHRQYW5ZLCBwYW5XLCBwYW5ILCB0aGlzLnZpc3VhbFN0YXRlLmRlYnQgPiAwID8gMHhmNDViNjkgOiAweDM4YmRmOCk7XG5cbiAgICAvLyBEcmF3IHRpbHRpbmcgYmFsYW5jZSBiZWFtXG4gICAgZy5saW5lU3R5bGUoOCAqIHUsIDB4MzM0MTU1LCAxKTtcbiAgICBnLmxpbmVCZXR3ZWVuKGx4LCBseSwgcngsIHJ5KTtcbiAgICBnLmxpbmVTdHlsZSgyLjUgKiB1LCAweGUyYjM1NCwgMC45NSk7XG4gICAgZy5saW5lQmV0d2VlbihseCwgbHksIHJ4LCByeSk7XG5cbiAgICAvLyBQaXZvdCBwaW4gJiBlbmQgY2Fwc1xuICAgIGcuZmlsbFN0eWxlKDB4ZTJiMzU0LCAxKTtcbiAgICBnLmZpbGxDaXJjbGUoY3gsIHB5LCA3LjUgKiB1KTtcbiAgICBnLmZpbGxDaXJjbGUobHgsIGx5LCA0LjUgKiB1KTtcbiAgICBnLmZpbGxDaXJjbGUocngsIHJ5LCA0LjUgKiB1KTtcblxuICAgIC8vIFBvc2l0aW9uIHBhbiBsYWJlbHMgY2xlYW5seSBiZWxvdyBlYWNoIHBhblxuICAgIHRoaXMubGVmdExhYmVsVGl0bGUuc2V0UG9zaXRpb24obHgsIGxlZnRQYW5ZICsgMjUgKiB1KTtcbiAgICB0aGlzLmxlZnRMYWJlbFZhbC5zZXRQb3NpdGlvbihseCwgbGVmdFBhblkgKyA0MiAqIHUpO1xuICAgIHRoaXMucmlnaHRMYWJlbFRpdGxlLnNldFBvc2l0aW9uKHJ4LCByaWdodFBhblkgKyAyNSAqIHUpO1xuICAgIHRoaXMucmlnaHRMYWJlbFZhbC5zZXRQb3NpdGlvbihyeCwgcmlnaHRQYW5ZICsgNDIgKiB1KTtcblxuICAgIC8vIERyYXcgMTItbW9udGggYWN0dWFyaWFsIHRpbWVsaW5lIGJhclxuICAgIHRoaXMuZHJhd1RpbWVsaW5lKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdQYW4oXG4gICAgZzogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzLFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgdzogbnVtYmVyLFxuICAgIGg6IG51bWJlcixcbiAgICByaW1Db2xvcjogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGcuZmlsbFN0eWxlKDB4MWUyOTNiLCAwLjk4KTtcbiAgICBnLmxpbmVTdHlsZSgyICogdGhpcy5zY2FsZVVuaXQsIHJpbUNvbG9yLCAwLjk1KTtcbiAgICBnLmZpbGxSb3VuZGVkUmVjdCh4IC0gdyAqIDAuNSwgeSwgdywgaCwgaCAqIDAuNSk7XG4gICAgZy5zdHJva2VSb3VuZGVkUmVjdCh4IC0gdyAqIDAuNSwgeSwgdywgaCwgaCAqIDAuNSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdUaW1lbGluZSgpOiB2b2lkIHtcbiAgICBjb25zdCB0ZyA9IHRoaXMudGltZWxpbmVHZng7XG4gICAgdGcuY2xlYXIoKTtcbiAgICBpZiAodGhpcy5tb250aFRleHRzLmxlbmd0aCA8IDEyKSByZXR1cm47XG5cbiAgICBjb25zdCBmaXJzdCA9IHRoaXMubW9udGhUZXh0c1swXTtcbiAgICBjb25zdCBsYXN0ID0gdGhpcy5tb250aFRleHRzWzExXTtcbiAgICBjb25zdCB5ID0gZmlyc3QueSAtIDE0O1xuICAgIGNvbnN0IHgwID0gZmlyc3QueDtcbiAgICBjb25zdCB4MSA9IGxhc3QueDtcbiAgICBjb25zdCB3ID0geDEgLSB4MDtcblxuICAgIC8vIEJhc2UgdHJhY2tcbiAgICB0Zy5saW5lU3R5bGUoNCwgMHgxZTI5M2IsIDAuOTUpO1xuICAgIHRnLmxpbmVCZXR3ZWVuKHgwLCB5LCB4MSwgeSk7XG5cbiAgICBjb25zdCBwcm9ncmVzcyA9IFBoYXNlci5NYXRoLkNsYW1wKHRoaXMudmlzdWFsU3RhdGUuc2ltTW9udGggLyAxMiwgMCwgMSk7XG4gICAgaWYgKHByb2dyZXNzID4gMCkge1xuICAgICAgdGcubGluZVN0eWxlKDQsIDB4MmRkNGJmLCAwLjk1KTtcbiAgICAgIHRnLmxpbmVCZXR3ZWVuKHgwLCB5LCB4MCArIHcgKiBwcm9ncmVzcywgeSk7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxMjsgaSsrKSB7XG4gICAgICBjb25zdCBteCA9IHgwICsgKHcgKiBpKSAvIDExO1xuICAgICAgY29uc3QgcmVhY2hlZCA9IHRoaXMudmlzdWFsU3RhdGUuc2ltTW9udGggPj0gaSArIDAuNTtcbiAgICAgIHRnLmZpbGxTdHlsZShyZWFjaGVkID8gMHgyZGQ0YmYgOiAweDMzNDE1NSwgMSk7XG4gICAgICB0Zy5maWxsQ2lyY2xlKG14LCB5LCByZWFjaGVkID8gNC41IDogMyk7XG4gICAgICB0aGlzLm1vbnRoVGV4dHNbaV0uc2V0Q29sb3IocmVhY2hlZCA/ICcjMmRkNGJmJyA6ICcjNjQ3NDhiJyk7XG4gICAgfVxuICB9XG59XG4iLCAiaW1wb3J0IHtcbiAgQU5OVUFMX0JVREdFVCxcbiAgSU5TVVJBTkNFX1RJRVJTLFxuICBUSUVSX09SREVSLFxuICBZRUFSX1NDRU5BUklPUyxcbiAgY29tcHV0ZUZpbmFsU3VtbWFyeSxcbiAgZm9ybWF0TW9uZXksXG4gIGdldEJ1ZGdldFNwbGl0LFxufSBmcm9tICcuL2RhdGEnO1xuaW1wb3J0IHtcbiAgR2FtZVN0YXRlU25hcHNob3QsXG4gIE1pY3JvRXZlbnQsXG4gIFJpc2tMZXZlbCxcbiAgVGllcklkLFxuICBZZWFyQnJlYWtkb3duLFxufSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGludGVyZmFjZSBVSUNhbGxiYWNrcyB7XG4gIG9uU3RhcnQ6ICgpID0+IHZvaWQ7XG4gIG9uU2VsZWN0VGllcjogKHRpZXI6IFRpZXJJZCkgPT4gdm9pZDtcbiAgb25DaGFuZ2VBbGxvYzogKHBjdDogbnVtYmVyKSA9PiB2b2lkO1xuICBvblNlbGVjdEZvcmVjYXN0OiAocmlzazogUmlza0xldmVsKSA9PiB2b2lkO1xuICBvblNpbXVsYXRlWWVhcjogKCkgPT4gdm9pZDtcbiAgb25NaWNyb0Nob2ljZTogKHVzZVNhdmluZ3M6IGJvb2xlYW4pID0+IHZvaWQ7XG4gIG9uTmV4dFllYXI6ICgpID0+IHZvaWQ7XG4gIG9uUGxheUFnYWluOiAoKSA9PiB2b2lkO1xuICBvblRvZ2dsZU11dGU6ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBEYXNoYm9hcmRVSSB7XG4gIHByaXZhdGUgY2FsbGJhY2tzOiBVSUNhbGxiYWNrcztcblxuICBwcml2YXRlIHRpdGxlT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1vdmVybGF5JykhO1xuICBwcml2YXRlIGJ0blN0YXJ0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydC1nYW1lJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkVG9wID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC10b3AnKSE7XG4gIHByaXZhdGUgd29ya3NwYWNlUm93ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3dvcmtzcGFjZS1yb3cnKSE7XG4gIHByaXZhdGUgc2ltQmFubmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NpbS1zdGF0dXMtYmFubmVyJykhO1xuXG4gIHByaXZhdGUgaHVkWWVhciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQteWVhcicpITtcbiAgcHJpdmF0ZSBodWRTaGllbGRMYWJlbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc2hpZWxkLWxhYmVsJykhO1xuICBwcml2YXRlIGh1ZFNoaWVsZEZpbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXNoaWVsZC1maWxsJykhO1xuICBwcml2YXRlIGh1ZFNhdmluZ3MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXNhdmluZ3MnKSE7XG4gIHByaXZhdGUgaHVkRGVidCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtZGVidCcpITtcbiAgcHJpdmF0ZSBodWRTY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc2NvcmUnKSE7XG4gIHByaXZhdGUgYnRuTXV0ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgdGllclllYXJUYWcgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGllci15ZWFyLXRhZycpITtcbiAgcHJpdmF0ZSB0aWVyTGlzdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aWVyLWxpc3QnKSE7XG5cbiAgcHJpdmF0ZSBvdXRsb29rVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnb3V0bG9vay10aXRsZScpITtcbiAgcHJpdmF0ZSBvdXRsb29rVGV4dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdvdXRsb29rLXRleHQnKSE7XG4gIHByaXZhdGUgc3RyYWluV2FybmluZyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdHJhaW4td2FybmluZycpITtcbiAgcHJpdmF0ZSBidWRnZXRQcmVtaXVtID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J1ZGdldC1wcmVtaXVtJykhO1xuICBwcml2YXRlIGJ1ZGdldERlcG9zaXQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnVkZ2V0LWRlcG9zaXQnKSE7XG4gIHByaXZhdGUgYnVkZ2V0UHJvamVjdGVkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J1ZGdldC1wcm9qZWN0ZWQnKSE7XG4gIHByaXZhdGUgYnVkZ2V0Q3VzaGlvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidWRnZXQtY3VzaGlvbicpITtcblxuICBwcml2YXRlIGFsbG9jU2xpZGVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2FsbG9jLXNsaWRlcicpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgYWxsb2NQY3RMYWJlbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhbGxvYy1wY3QtbGFiZWwnKSE7XG4gIHByaXZhdGUgYnRuQWxsb2NEb3duID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1hbGxvYy1kb3duJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuQWxsb2NVcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tYWxsb2MtdXAnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBmb3JlY2FzdFJvdyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmb3JlY2FzdC1yb3cnKSE7XG4gIHByaXZhdGUgYnRuU2ltQWN0aW9uID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NpbS1hY3Rpb24tYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgLy8gTW9kYWxzXG4gIHByaXZhdGUgbW9kYWxNaWNybyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtb2RhbC1taWNybycpITtcbiAgcHJpdmF0ZSBtaWNyb0tpY2tlciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtaWNyby1raWNrZXInKSE7XG4gIHByaXZhdGUgbWljcm9UaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtaWNyby10aXRsZScpITtcbiAgcHJpdmF0ZSBtaWNyb0Rlc2MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbWljcm8tZGVzYycpITtcbiAgcHJpdmF0ZSBtaWNyb0Nvc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbWljcm8tY29zdCcpITtcbiAgcHJpdmF0ZSBtaWNyb1NhdmluZ3MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbWljcm8tc2F2aW5ncycpITtcbiAgcHJpdmF0ZSBtaWNyb09wdDFTdWIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbWljcm8tb3B0MS1zdWInKSE7XG4gIHByaXZhdGUgYnRuTWljcm9TYXZpbmdzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1taWNyby1zYXZpbmdzJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuTWljcm9DcmVkaXQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW1pY3JvLWNyZWRpdCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgbW9kYWxZZWFyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21vZGFsLXllYXInKSE7XG4gIHByaXZhdGUgeXJLaWNrZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgneXIta2lja2VyJykhO1xuICBwcml2YXRlIHlyVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgneXItdGl0bGUnKSE7XG4gIHByaXZhdGUgeXJTdW1tYXJ5Tm90ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd5ci1zdW1tYXJ5LW5vdGUnKSE7XG4gIHByaXZhdGUgeXJNYXRoVGFibGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgneXItbWF0aC10YWJsZScpITtcbiAgcHJpdmF0ZSB5ckJhZGdlcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd5ci1iYWRnZXMnKSE7XG4gIHByaXZhdGUgYnRuTmV4dFllYXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW5leHQteWVhcicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgbW9kYWxFbmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbW9kYWwtZW5kJykhO1xuICBwcml2YXRlIGVuZEdyYWRlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2VuZC1ncmFkZScpITtcbiAgcHJpdmF0ZSBlbmRUb3RhbENvc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kLXRvdGFsLWNvc3QnKSE7XG4gIHByaXZhdGUgZW5kU2NvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kLXNjb3JlJykhO1xuICBwcml2YXRlIGVuZFNhdmluZ3MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kLXNhdmluZ3MnKSE7XG4gIHByaXZhdGUgZW5kQm9udXNlcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdlbmQtYm9udXNlcycpITtcbiAgcHJpdmF0ZSBlbmRDb21wVGFibGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kLWNvbXAtdGFibGUnKSE7XG4gIHByaXZhdGUgYnRuUGxheUFnYWluID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wbGF5LWFnYWluJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSB0aWVyQ2FyZHM6IE1hcDxUaWVySWQsIEhUTUxCdXR0b25FbGVtZW50PiA9IG5ldyBNYXAoKTtcblxuICBjb25zdHJ1Y3RvcihjYWxsYmFja3M6IFVJQ2FsbGJhY2tzKSB7XG4gICAgdGhpcy5jYWxsYmFja3MgPSBjYWxsYmFja3M7XG4gICAgdGhpcy5idWlsZFRpZXJDYXJkcygpO1xuICAgIHRoaXMuYmluZEV2ZW50cygpO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZFRpZXJDYXJkcygpOiB2b2lkIHtcbiAgICB0aGlzLnRpZXJMaXN0LmlubmVySFRNTCA9ICcnO1xuICAgIGZvciAoY29uc3QgaWQgb2YgVElFUl9PUkRFUikge1xuICAgICAgY29uc3QgdCA9IElOU1VSQU5DRV9USUVSU1tpZF07XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICBidG4uY2xhc3NOYW1lID0gJ3RpZXItY2FyZCc7XG4gICAgICBidG4uZGF0YXNldC50aWVyID0gaWQ7XG4gICAgICBidG4uaW5uZXJIVE1MID0gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwidGllci1oZWFkZXJcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwidGllci1uYW1lLXdyYXBcIj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidGllci1kb3QgJHtpZH1cIj48L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInRpZXItbmFtZVwiPiR7dC5uYW1lfTwvc3Bhbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cInRpZXItcHJlbWl1bSBudW1cIj4ke2Zvcm1hdE1vbmV5KHQuYW5udWFsUHJlbWl1bSl9L3lyPC9zcGFuPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInRpZXItc3RhdHNcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwidGllci1zdGF0LWl0ZW1cIj48c3BhbiBjbGFzcz1cInRpZXItc3RhdC1rXCI+RGVkdWN0PC9zcGFuPjxzcGFuIGNsYXNzPVwibnVtXCI+JHtmb3JtYXRNb25leSh0LmRlZHVjdGlibGUpfTwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwidGllci1zdGF0LWl0ZW1cIj48c3BhbiBjbGFzcz1cInRpZXItc3RhdC1rXCI+T09QIE1heDwvc3Bhbj48c3BhbiBjbGFzcz1cIm51bVwiPiR7Zm9ybWF0TW9uZXkodC5vb3BNYXgpfTwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwidGllci1zdGF0LWl0ZW1cIj48c3BhbiBjbGFzcz1cInRpZXItc3RhdC1rXCI+Q29wYXk8L3NwYW4+PHNwYW4gY2xhc3M9XCJudW1cIj4ke2Zvcm1hdE1vbmV5KHQuY29wYXkpfTwvc3Bhbj48L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwidGllci1zdGF0LWl0ZW1cIj48c3BhbiBjbGFzcz1cInRpZXItc3RhdC1rXCI+Q29pbnN1cjwvc3Bhbj48c3BhbiBjbGFzcz1cIm51bVwiPiR7TWF0aC5yb3VuZCh0LmNvaW5zdXJhbmNlUmF0ZSAqIDEwMCl9JTwvc3Bhbj48L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJ0aWVyLWJhZGdlIGhpZGRlblwiPkNvdmVyYWdlIEdhcCBcdTIwMTQgTG9ja2VkPC9kaXY+XG4gICAgICBgO1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICBpZiAoIWJ0bi5kaXNhYmxlZCkgdGhpcy5jYWxsYmFja3Mub25TZWxlY3RUaWVyKGlkKTtcbiAgICAgIH0pO1xuICAgICAgdGhpcy50aWVyTGlzdC5hcHBlbmRDaGlsZChidG4pO1xuICAgICAgdGhpcy50aWVyQ2FyZHMuc2V0KGlkLCBidG4pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYmluZEV2ZW50cygpOiB2b2lkIHtcbiAgICB0aGlzLmJ0blN0YXJ0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5jYWxsYmFja3Mub25TdGFydCgpKTtcbiAgICB0aGlzLmJ0bk11dGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmNhbGxiYWNrcy5vblRvZ2dsZU11dGUoKSk7XG5cbiAgICB0aGlzLmFsbG9jU2xpZGVyLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgdGhpcy5jYWxsYmFja3Mub25DaGFuZ2VBbGxvYyhOdW1iZXIodGhpcy5hbGxvY1NsaWRlci52YWx1ZSkpO1xuICAgIH0pO1xuICAgIHRoaXMuYnRuQWxsb2NEb3duLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgbmV4dCA9IE1hdGgubWF4KDAsIE51bWJlcih0aGlzLmFsbG9jU2xpZGVyLnZhbHVlKSAtIDEwKTtcbiAgICAgIHRoaXMuY2FsbGJhY2tzLm9uQ2hhbmdlQWxsb2MobmV4dCk7XG4gICAgfSk7XG4gICAgdGhpcy5idG5BbGxvY1VwLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgbmV4dCA9IE1hdGgubWluKDEwMCwgTnVtYmVyKHRoaXMuYWxsb2NTbGlkZXIudmFsdWUpICsgMTApO1xuICAgICAgdGhpcy5jYWxsYmFja3Mub25DaGFuZ2VBbGxvYyhuZXh0KTtcbiAgICB9KTtcblxuICAgIHRoaXMuZm9yZWNhc3RSb3cucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJy5mb3JlY2FzdC1idG4nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgY29uc3QgcmlzayA9IGJ0bi5kYXRhc2V0LnJpc2sgYXMgUmlza0xldmVsO1xuICAgICAgICBpZiAocmlzaykgdGhpcy5jYWxsYmFja3Mub25TZWxlY3RGb3JlY2FzdChyaXNrKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5TaW1BY3Rpb24uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmNhbGxiYWNrcy5vblNpbXVsYXRlWWVhcigpKTtcbiAgICB0aGlzLmJ0bk1pY3JvU2F2aW5ncy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2FsbGJhY2tzLm9uTWljcm9DaG9pY2UodHJ1ZSkpO1xuICAgIHRoaXMuYnRuTWljcm9DcmVkaXQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmNhbGxiYWNrcy5vbk1pY3JvQ2hvaWNlKGZhbHNlKSk7XG4gICAgdGhpcy5idG5OZXh0WWVhci5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2FsbGJhY2tzLm9uTmV4dFllYXIoKSk7XG4gICAgdGhpcy5idG5QbGF5QWdhaW4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmNhbGxiYWNrcy5vblBsYXlBZ2FpbigpKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRNdXRlZExhYmVsKG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5idG5NdXRlLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnXHVEODNEXHVERDA3IE11dGVkJyA6ICdcdUQ4M0RcdUREMEEgU291bmQnO1xuICB9XG5cbiAgcHVibGljIHNldFNpbUJhbm5lcih0ZXh0OiBzdHJpbmcgfCBudWxsKTogdm9pZCB7XG4gICAgaWYgKCF0ZXh0KSB7XG4gICAgICB0aGlzLnNpbUJhbm5lci5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zaW1CYW5uZXIudGV4dENvbnRlbnQgPSB0ZXh0O1xuICAgICAgdGhpcy5zaW1CYW5uZXIuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHJlbmRlclN0YXRlKHN0YXRlOiBHYW1lU3RhdGVTbmFwc2hvdCk6IHZvaWQge1xuICAgIGNvbnN0IGlzVGl0bGUgPSBzdGF0ZS5waGFzZSA9PT0gJ3RpdGxlJztcbiAgICBjb25zdCBpc1BsYW5uaW5nID0gc3RhdGUucGhhc2UgPT09ICdwbGFubmluZyc7XG4gICAgY29uc3QgaXNTaW0gPSBzdGF0ZS5waGFzZSA9PT0gJ3NpbXVsYXRpbmcnO1xuXG4gICAgdGhpcy50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgIWlzVGl0bGUpO1xuICAgIHRoaXMuaHVkVG9wLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIGlzVGl0bGUpO1xuICAgIHRoaXMud29ya3NwYWNlUm93LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFpc1BsYW5uaW5nKTtcblxuICAgIGlmICghaXNTaW0pIHtcbiAgICAgIHRoaXMuc2ltQmFubmVyLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cblxuICAgIGlmIChzdGF0ZS5waGFzZSAhPT0gJ21pY3JvX2V2ZW50Jykge1xuICAgICAgdGhpcy5tb2RhbE1pY3JvLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cbiAgICBpZiAoc3RhdGUucGhhc2UgIT09ICd5ZWFyX3N1bW1hcnknKSB7XG4gICAgICB0aGlzLm1vZGFsWWVhci5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9XG4gICAgaWYgKHN0YXRlLnBoYXNlICE9PSAnZ2FtZW92ZXInKSB7XG4gICAgICB0aGlzLm1vZGFsRW5kLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBUb3AgSFVEXG4gICAgY29uc3Qgc2NlbmFyaW8gPSBZRUFSX1NDRU5BUklPU1tzdGF0ZS55ZWFyIC0gMV07XG4gICAgdGhpcy5odWRZZWFyLnRleHRDb250ZW50ID0gYFllYXIgJHtzdGF0ZS55ZWFyfSAvIDNgO1xuICAgIHRoaXMuaHVkU2F2aW5ncy50ZXh0Q29udGVudCA9IGZvcm1hdE1vbmV5KHN0YXRlLnNhdmluZ3MpO1xuICAgIHRoaXMuaHVkU2F2aW5ncy5jbGFzc05hbWUgPSBgaHVkLXZhbHVlIG51bSAke3N0YXRlLnNhdmluZ3MgPj0gMTAwMCA/ICdnb29kJyA6ICd3YXJuJ31gO1xuICAgIHRoaXMuaHVkRGVidC50ZXh0Q29udGVudCA9IGZvcm1hdE1vbmV5KHN0YXRlLmRlYnQpO1xuICAgIHRoaXMuaHVkRGVidC5jbGFzc05hbWUgPSBgaHVkLXZhbHVlIG51bSAke3N0YXRlLmRlYnQgPiAwID8gJ2RhbmdlcicgOiAnJ31gO1xuICAgIHRoaXMuaHVkU2NvcmUudGV4dENvbnRlbnQgPSBgJHtzdGF0ZS5zY29yZX1gO1xuXG4gICAgLy8gU2hpZWxkIE1ldGVyID0gUHJvamVjdGVkIEVtZXJnZW5jeSBTYXZpbmdzIC8gQWN0aXZlIERlZHVjdGlibGVcbiAgICBjb25zdCB0aWVyID0gSU5TVVJBTkNFX1RJRVJTW3N0YXRlLnNlbGVjdGVkVGllcl07XG4gICAgY29uc3Qgc3BsaXQgPSBnZXRCdWRnZXRTcGxpdChzdGF0ZS5zZWxlY3RlZFRpZXIsIHN0YXRlLmFsbG9jUGN0KTtcbiAgICBjb25zdCBwcm9qZWN0ZWRGdW5kID0gc3RhdGUuc2F2aW5ncyArIHNwbGl0LmRlcG9zaXQ7XG4gICAgY29uc3Qgc2hpZWxkUGN0ID0gTWF0aC5taW4oMTAwLCBNYXRoLnJvdW5kKChwcm9qZWN0ZWRGdW5kIC8gTWF0aC5tYXgoMSwgdGllci5kZWR1Y3RpYmxlKSkgKiAxMDApKTtcbiAgICB0aGlzLmh1ZFNoaWVsZExhYmVsLnRleHRDb250ZW50ID0gYFNoaWVsZCBCdWZmZXI6ICR7c2hpZWxkUGN0fSUgb2YgRGVkdWN0aWJsZWA7XG4gICAgdGhpcy5odWRTaGllbGRGaWxsLnN0eWxlLndpZHRoID0gYCR7TWF0aC5tYXgoNiwgc2hpZWxkUGN0KX0lYDtcbiAgICB0aGlzLmh1ZFNoaWVsZEZpbGwuY2xhc3NOYW1lID0gYG1ldGVyLWZpbGwgJHtcbiAgICAgIHN0YXRlLmRlYnQgPiAwIHx8IHNoaWVsZFBjdCA8IDQ1ID8gJ2RhbmdlcicgOiBzaGllbGRQY3QgPCA4NSA/ICd3YXJuJyA6ICcnXG4gICAgfWA7XG5cbiAgICAvLyBVcGRhdGUgTGVmdCBUaWVyIENhcmRzXG4gICAgdGhpcy50aWVyWWVhclRhZy50ZXh0Q29udGVudCA9IGBZUiAke3N0YXRlLnllYXJ9YDtcbiAgICBjb25zdCBtYXhJZHggPSBUSUVSX09SREVSLmluZGV4T2Yoc3RhdGUubWF4QWxsb3dlZFRpZXIpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgVElFUl9PUkRFUi5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgaWQgPSBUSUVSX09SREVSW2ldO1xuICAgICAgY29uc3QgY2FyZCA9IHRoaXMudGllckNhcmRzLmdldChpZCkhO1xuICAgICAgY29uc3QgbG9ja2VkID0gaSA+IG1heElkeDtcbiAgICAgIGNhcmQuZGlzYWJsZWQgPSBsb2NrZWQ7XG4gICAgICBjYXJkLmNsYXNzTGlzdC50b2dnbGUoJ2xvY2tlZCcsIGxvY2tlZCk7XG4gICAgICBjYXJkLmNsYXNzTGlzdC50b2dnbGUoJ3NlbGVjdGVkJywgaWQgPT09IHN0YXRlLnNlbGVjdGVkVGllcik7XG4gICAgICBjb25zdCBiYWRnZSA9IGNhcmQucXVlcnlTZWxlY3RvcignLnRpZXItYmFkZ2UnKSE7XG4gICAgICBiYWRnZS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhbG9ja2VkKTtcbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgUmlnaHQgV29ya2JlbmNoIFBhbmVsXG4gICAgdGhpcy5vdXRsb29rVGl0bGUudGV4dENvbnRlbnQgPSBgWWVhciAke3N0YXRlLnllYXJ9OiAke3NjZW5hcmlvLm5hbWV9YDtcbiAgICB0aGlzLm91dGxvb2tUZXh0LnRleHRDb250ZW50ID0gc2NlbmFyaW8ub3V0bG9va0hpbnQ7XG5cbiAgICBpZiAoc3RhdGUuZGVidCA+IDAgfHwgbWF4SWR4IDwgMikge1xuICAgICAgdGhpcy5zdHJhaW5XYXJuaW5nLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5zdHJhaW5XYXJuaW5nLnRleHRDb250ZW50ID1cbiAgICAgICAgbWF4SWR4IDwgMlxuICAgICAgICAgID8gYENvdmVyYWdlIEdhcCBBY3RpdmU6IEhpZ2ggZGVidCAoJHtmb3JtYXRNb25leShzdGF0ZS5kZWJ0KX0pIGxpbWl0cyB5b3UgdG8gJHtJTlNVUkFOQ0VfVElFUlNbc3RhdGUubWF4QWxsb3dlZFRpZXJdLm5hbWV9IG9yIGxvd2VyIHVudGlsIHJlc2VydmVzIHJlY292ZXIuYFxuICAgICAgICAgIDogYEZpbmFuY2lhbCBTdHJhaW46ICR7Zm9ybWF0TW9uZXkoc3RhdGUuZGVidCl9IGRlYnQgYWNjcnVpbmcgMjIlIEFQUi4gQnVpbGQgbGlxdWlkIHNhdmluZ3MhYDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zdHJhaW5XYXJuaW5nLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cblxuICAgIHRoaXMuYnVkZ2V0UHJlbWl1bS50ZXh0Q29udGVudCA9IGZvcm1hdE1vbmV5KHNwbGl0LnByZW1pdW0pO1xuICAgIHRoaXMuYnVkZ2V0RGVwb3NpdC50ZXh0Q29udGVudCA9IGArJHtmb3JtYXRNb25leShzcGxpdC5kZXBvc2l0KX1gO1xuICAgIHRoaXMuYnVkZ2V0UHJvamVjdGVkLnRleHRDb250ZW50ID0gZm9ybWF0TW9uZXkocHJvamVjdGVkRnVuZCk7XG4gICAgdGhpcy5idWRnZXRDdXNoaW9uLnRleHRDb250ZW50ID0gZm9ybWF0TW9uZXkoc3BsaXQuY3VzaGlvbik7XG5cbiAgICB0aGlzLmFsbG9jU2xpZGVyLnZhbHVlID0gU3RyaW5nKHN0YXRlLmFsbG9jUGN0KTtcbiAgICB0aGlzLmFsbG9jUGN0TGFiZWwudGV4dENvbnRlbnQgPSBgJHtzdGF0ZS5hbGxvY1BjdH0lIG9mICR7Zm9ybWF0TW9uZXkoQU5OVUFMX0JVREdFVCAtIHNwbGl0LnByZW1pdW0pfWA7XG5cbiAgICB0aGlzLmZvcmVjYXN0Um93LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCcuZm9yZWNhc3QtYnRuJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnc2VsZWN0ZWQnLCBidG4uZGF0YXNldC5yaXNrID09PSBzdGF0ZS5mb3JlY2FzdCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0blNpbUFjdGlvbi50ZXh0Q29udGVudCA9IGBTaW11bGF0ZSBZZWFyICR7c3RhdGUueWVhcn1gO1xuICB9XG5cbiAgcHVibGljIHNob3dNaWNyb0V2ZW50KGV2ZW50OiBNaWNyb0V2ZW50LCBjdXJyZW50U2F2aW5nczogbnVtYmVyLCB5ZWFyOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLm1pY3JvS2lja2VyLnRleHRDb250ZW50ID0gYFllYXIgJHt5ZWFyfSBcdTAwQjcgTW9udGggJHtldmVudC5tb250aH0gUG9wLVVwIEV2ZW50YDtcbiAgICB0aGlzLm1pY3JvVGl0bGUudGV4dENvbnRlbnQgPSBldmVudC50aXRsZTtcbiAgICB0aGlzLm1pY3JvRGVzYy50ZXh0Q29udGVudCA9IGV2ZW50LmRlc2NyaXB0aW9uO1xuICAgIHRoaXMubWljcm9Db3N0LnRleHRDb250ZW50ID0gZm9ybWF0TW9uZXkoZXZlbnQuY29zdCk7XG4gICAgdGhpcy5taWNyb1NhdmluZ3MudGV4dENvbnRlbnQgPSBmb3JtYXRNb25leShjdXJyZW50U2F2aW5ncyk7XG5cbiAgICBpZiAoY3VycmVudFNhdmluZ3MgPj0gZXZlbnQuY29zdCkge1xuICAgICAgdGhpcy5taWNyb09wdDFTdWIudGV4dENvbnRlbnQgPSBgTGVhdmVzICR7Zm9ybWF0TW9uZXkoY3VycmVudFNhdmluZ3MgLSBldmVudC5jb3N0KX0gbGlxdWlkIFx1MjAxNCB6ZXJvIGRlYnQuYDtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3Qgc2hvcnRmYWxsID0gZXZlbnQuY29zdCAtIGN1cnJlbnRTYXZpbmdzO1xuICAgICAgdGhpcy5taWNyb09wdDFTdWIudGV4dENvbnRlbnQgPSBgRHJhaW5zIHNhdmluZ3MgYW5kIGxlYXZlcyAke2Zvcm1hdE1vbmV5KHNob3J0ZmFsbCl9IHNob3J0ZmFsbCBpbiBkZWJ0LmA7XG4gICAgfVxuXG4gICAgdGhpcy5tb2RhbE1pY3JvLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICB9XG5cbiAgcHVibGljIHNob3dZZWFyQnJlYWtkb3duKGJyZWFrZG93bjogWWVhckJyZWFrZG93bik6IHZvaWQge1xuICAgIGNvbnN0IHRpZXIgPSBJTlNVUkFOQ0VfVElFUlNbYnJlYWtkb3duLnRpZXJJZF07XG4gICAgY29uc3Qgc2NlbmFyaW8gPSBZRUFSX1NDRU5BUklPU1ticmVha2Rvd24ueWVhciAtIDFdO1xuXG4gICAgdGhpcy55cktpY2tlci50ZXh0Q29udGVudCA9IGBZZWFyICR7YnJlYWtkb3duLnllYXJ9IFN0YXRlbWVudCBcdTAwQjcgJHt0aWVyLm5hbWV9YDtcbiAgICB0aGlzLnlyVGl0bGUudGV4dENvbnRlbnQgPSBgJHtzY2VuYXJpby5uYW1lfSBcdTIwMTQgQ29zdCBCcmVha2Rvd25gO1xuICAgIHRoaXMueXJTdW1tYXJ5Tm90ZS50ZXh0Q29udGVudCA9XG4gICAgICBicmVha2Rvd24udG90YWxJbnN1cmVyUGFpZCA+IDBcbiAgICAgICAgPyBgVG90YWwgYmlsbGVkIGNsYWltcyByZWFjaGVkICR7Zm9ybWF0TW9uZXkoYnJlYWtkb3duLnRvdGFsQmlsbGVkKX0uIFlvdXIgJHt0aWVyLm5hbWV9IHNoaWVsZCBhYnNvcmJlZCAke2Zvcm1hdE1vbmV5KGJyZWFrZG93bi50b3RhbEluc3VyZXJQYWlkKX0ke2JyZWFrZG93bi5vb3BDYXBwZWRBdE1heCA/ICcgKE91dC1vZi1Qb2NrZXQgTWF4IHJlYWNoZWQhKScgOiAnJ30uYFxuICAgICAgICA6IGBBIGNhbG0geWVhciB3aXRoICR7Zm9ybWF0TW9uZXkoYnJlYWtkb3duLnRvdGFsQmlsbGVkKX0gaW4gcm91dGluZSBjYXJlIGJpbGxlZC5gO1xuXG4gICAgdGhpcy55ck1hdGhUYWJsZS5pbm5lckhUTUwgPSBgXG4gICAgICA8dHI+PHRkPlRvdGFsIENsYWltcyBCaWxsZWQ8L3RkPjx0ZD4ke2Zvcm1hdE1vbmV5KGJyZWFrZG93bi50b3RhbEJpbGxlZCl9PC90ZD48L3RyPlxuICAgICAgPHRyIGNsYXNzPVwic2hpZWxkLXJvd1wiPjx0ZD5JbnN1cmFuY2UgU2hpZWxkIFBhaWQ8L3RkPjx0ZD5cdTIyMTIke2Zvcm1hdE1vbmV5KGJyZWFrZG93bi50b3RhbEluc3VyZXJQYWlkKX08L3RkPjwvdHI+XG4gICAgICA8dHI+PHRkPkFubnVhbCBQb2xpY3kgUHJlbWl1bTwvdGQ+PHRkPiR7Zm9ybWF0TW9uZXkoYnJlYWtkb3duLmFubnVhbFByZW1pdW0pfTwvdGQ+PC90cj5cbiAgICAgIDx0cj48dGQ+RGVkdWN0aWJsZSBQYWlkPC90ZD48dGQ+JHtmb3JtYXRNb25leShicmVha2Rvd24uZGVkdWN0aWJsZVBhaWQpfTwvdGQ+PC90cj5cbiAgICAgIDx0cj48dGQ+Q29wYXlzICsgQ29pbnN1cmFuY2Uke2JyZWFrZG93bi5vb3BDYXBwZWRBdE1heCA/ICcgKE9PUCBDYXBwZWQpJyA6ICcnfTwvdGQ+PHRkPiR7Zm9ybWF0TW9uZXkoYnJlYWtkb3duLmNvcGF5c1BhaWQgKyBicmVha2Rvd24uY29pbnN1cmFuY2VQYWlkKX08L3RkPjwvdHI+XG4gICAgICA8dHI+PHRkPlBvcC1VcCBNaWNyby1FdmVudCAoJHticmVha2Rvd24ubWljcm9FdmVudFBhaWRGcm9tU2F2aW5ncyA/ICdDYXNoJyA6ICdDcmVkaXQnfSk8L3RkPjx0ZD4ke2Zvcm1hdE1vbmV5KGJyZWFrZG93bi5taWNyb0V2ZW50Q29zdCl9PC90ZD48L3RyPlxuICAgICAgJHticmVha2Rvd24uZGVidEludGVyZXN0UGFpZCA+IDAgPyBgPHRyPjx0ZCBzdHlsZT1cImNvbG9yOnZhcigtLWNvcmFsKVwiPkRlYnQgSW50ZXJlc3QgKDIyJSBBUFIpPC90ZD48dGQgc3R5bGU9XCJjb2xvcjp2YXIoLS1jb3JhbClcIj4ke2Zvcm1hdE1vbmV5KGJyZWFrZG93bi5kZWJ0SW50ZXJlc3RQYWlkKX08L3RkPjwvdHI+YCA6ICcnfVxuICAgICAgPHRyIGNsYXNzPVwidG90YWwtcm93XCI+PHRkPlRvdGFsIEFubnVhbCBDb3N0PC90ZD48dGQ+JHtmb3JtYXRNb25leShicmVha2Rvd24udG90YWxBbm51YWxDb3N0KX08L3RkPjwvdHI+XG4gICAgICA8dHI+PHRkPkVuZGluZyBFbWVyZ2VuY3kgU2F2aW5ncyAoKyR7Zm9ybWF0TW9uZXkoYnJlYWtkb3duLmludGVyZXN0RWFybmVkKX0gQVBZKTwvdGQ+PHRkIHN0eWxlPVwiY29sb3I6dmFyKC0tdGVhbClcIj4ke2Zvcm1hdE1vbmV5KGJyZWFrZG93bi5lbmRpbmdTYXZpbmdzKX08L3RkPjwvdHI+XG4gICAgICA8dHI+PHRkPkVuZGluZyBEZWJ0PC90ZD48dGQgc3R5bGU9XCJjb2xvcjoke2JyZWFrZG93bi5lbmRpbmdEZWJ0ID4gMCA/ICd2YXIoLS1jb3JhbCknIDogJ3ZhcigtLXRlYWwpJ31cIj4ke2Zvcm1hdE1vbmV5KGJyZWFrZG93bi5lbmRpbmdEZWJ0KX08L3RkPjwvdHI+XG4gICAgYDtcblxuICAgIGNvbnN0IGJhZGdlczogc3RyaW5nW10gPSBbXTtcbiAgICBpZiAoYnJlYWtkb3duLmZvcmVjYXN0Q29ycmVjdCkge1xuICAgICAgYmFkZ2VzLnB1c2goJzxzcGFuIGNsYXNzPVwiYm9udXMtdGFnXCI+XHUyNzEzIEFjY3VyYXRlIFJpc2sgRm9yZWNhc3QgKCs1MCk8L3NwYW4+Jyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGJhZGdlcy5wdXNoKGA8c3BhbiBjbGFzcz1cImJvbnVzLXRhZyBtaXNzZWRcIj5Gb3JlY2FzdDogJHticmVha2Rvd24uZm9yZWNhc3R9IChBY3R1YWw6ICR7c2NlbmFyaW8udHJ1ZVJpc2t9KTwvc3Bhbj5gKTtcbiAgICB9XG4gICAgaWYgKGJyZWFrZG93bi5lbmRpbmdEZWJ0ID09PSAwKSB7XG4gICAgICBiYWRnZXMucHVzaCgnPHNwYW4gY2xhc3M9XCJib251cy10YWdcIj5cdTI3MTMgWmVybyBEZWJ0IE1haW50YWluZWQ8L3NwYW4+Jyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGJhZGdlcy5wdXNoKGA8c3BhbiBjbGFzcz1cImJvbnVzLXRhZ1wiIHN0eWxlPVwiYm9yZGVyLWNvbG9yOnZhcigtLWNvcmFsKTtjb2xvcjojZmRhNGFmO2JhY2tncm91bmQ6cmdiYSgyNDQsOTEsMTA1LDAuMTYpXCI+ISBGaW5hbmNpYWwgU3RyYWluICgke2Zvcm1hdE1vbmV5KGJyZWFrZG93bi5lbmRpbmdEZWJ0KX0gRGVidCk8L3NwYW4+YCk7XG4gICAgfVxuICAgIGlmIChicmVha2Rvd24ub29wQ2FwcGVkQXRNYXgpIHtcbiAgICAgIGJhZGdlcy5wdXNoKCc8c3BhbiBjbGFzcz1cImJvbnVzLXRhZ1wiPlx1RDgzRFx1REVFMSBPT1AgTWF4IFNhZmV0eSBOZXQgVHJpZ2dlcmVkPC9zcGFuPicpO1xuICAgIH1cbiAgICB0aGlzLnlyQmFkZ2VzLmlubmVySFRNTCA9IGJhZGdlcy5qb2luKCcnKTtcblxuICAgIHRoaXMuYnRuTmV4dFllYXIudGV4dENvbnRlbnQgPVxuICAgICAgYnJlYWtkb3duLnllYXIgPCAzID8gYFBsYW4gWWVhciAke2JyZWFrZG93bi55ZWFyICsgMX1gIDogJ1ZpZXcgMy1ZZWFyIFN1bW1hcnknO1xuICAgIHRoaXMubW9kYWxZZWFyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICB9XG5cbiAgcHVibGljIHNob3dFbmRTdW1tYXJ5KGhpc3Rvcnk6IFllYXJCcmVha2Rvd25bXSk6IHZvaWQge1xuICAgIGNvbnN0IHN1bW1hcnkgPSBjb21wdXRlRmluYWxTdW1tYXJ5KGhpc3RvcnkpO1xuICAgIHRoaXMuZW5kR3JhZGUudGV4dENvbnRlbnQgPSBzdW1tYXJ5LmdyYWRlO1xuICAgIHRoaXMuZW5kVG90YWxDb3N0LnRleHRDb250ZW50ID0gZm9ybWF0TW9uZXkoc3VtbWFyeS50b3RhbENvc3QpO1xuICAgIHRoaXMuZW5kU2NvcmUudGV4dENvbnRlbnQgPSBgJHtzdW1tYXJ5LmZpbmFsU2NvcmV9IC8gMTAwMGA7XG4gICAgdGhpcy5lbmRTYXZpbmdzLnRleHRDb250ZW50ID0gZm9ybWF0TW9uZXkoc3VtbWFyeS5lbmRpbmdTYXZpbmdzKTtcblxuICAgIGNvbnN0IHRhZ3MgPSBbXG4gICAgICBzdW1tYXJ5Lnplcm9EZWJ0Qm9udXMgPiAwXG4gICAgICAgID8gYDxzcGFuIGNsYXNzPVwiYm9udXMtdGFnXCI+XHUyNzEzIFplcm8tRGVidCBCb251cyArJHtzdW1tYXJ5Lnplcm9EZWJ0Qm9udXN9PC9zcGFuPmBcbiAgICAgICAgOiBgPHNwYW4gY2xhc3M9XCJib251cy10YWcgbWlzc2VkXCI+WmVyby1EZWJ0IEJvbnVzIE1pc3NlZCAoUGVhayBEZWJ0ICR7Zm9ybWF0TW9uZXkoc3VtbWFyeS5wZWFrRGVidCl9KTwvc3Bhbj5gLFxuICAgICAgc3VtbWFyeS5mb3JlY2FzdEJvbnVzID4gMFxuICAgICAgICA/IGA8c3BhbiBjbGFzcz1cImJvbnVzLXRhZ1wiPlx1MjcxMyBSaXNrIEZvcmVjYXN0aW5nIEJvbnVzICske3N1bW1hcnkuZm9yZWNhc3RCb251c308L3NwYW4+YFxuICAgICAgICA6IGA8c3BhbiBjbGFzcz1cImJvbnVzLXRhZyBtaXNzZWRcIj5SaXNrIEZvcmVjYXN0aW5nICswPC9zcGFuPmAsXG4gICAgICBzdW1tYXJ5LmVmZmljaWVuY3lCb251cyA+IDBcbiAgICAgICAgPyBgPHNwYW4gY2xhc3M9XCJib251cy10YWdcIj5cdTI3MTMgQmFsYW5jZWQgQ29zdCBCb251cyArJHtzdW1tYXJ5LmVmZmljaWVuY3lCb251c308L3NwYW4+YFxuICAgICAgICA6IGA8c3BhbiBjbGFzcz1cImJvbnVzLXRhZyBtaXNzZWRcIj5FZmZpY2llbmN5IEJvbnVzICswPC9zcGFuPmAsXG4gICAgICBgPHNwYW4gY2xhc3M9XCJib251cy10YWdcIj5cdUQ4M0RcdURFRTEgSW5zdXJlciBBYnNvcmJlZCAke2Zvcm1hdE1vbmV5KHN1bW1hcnkudG90YWxJbnN1cmVyUGFpZCl9PC9zcGFuPmAsXG4gICAgXTtcbiAgICB0aGlzLmVuZEJvbnVzZXMuaW5uZXJIVE1MID0gdGFncy5qb2luKCcnKTtcblxuICAgIGNvbnN0IHJvd3NIdG1sID0gc3VtbWFyeS5jb21wYXJpc29uc1xuICAgICAgLm1hcChcbiAgICAgICAgKHIpID0+IGBcbiAgICAgICAgPHRyIGNsYXNzPVwiJHtyLmlzUGxheWVyID8gJ3BsYXllci1yb3cnIDogJyd9XCI+XG4gICAgICAgICAgPHRkPiR7ci5sYWJlbH08L3RkPlxuICAgICAgICAgIDx0ZD4ke2Zvcm1hdE1vbmV5KHIudG90YWxQcmVtaXVtcyl9PC90ZD5cbiAgICAgICAgICA8dGQ+JHtmb3JtYXRNb25leShyLnRvdGFsT29wKX08L3RkPlxuICAgICAgICAgIDx0ZD4ke2Zvcm1hdE1vbmV5KHIudG90YWxDb3N0KX08L3RkPlxuICAgICAgICAgIDx0ZCBzdHlsZT1cImNvbG9yOiR7ci5wZWFrRGVidCA+IDAgPyAndmFyKC0tY29yYWwpJyA6ICd2YXIoLS10ZWFsKSd9XCI+JHtmb3JtYXRNb25leShyLnBlYWtEZWJ0KX08L3RkPlxuICAgICAgICA8L3RyPlxuICAgICAgYFxuICAgICAgKVxuICAgICAgLmpvaW4oJycpO1xuXG4gICAgdGhpcy5lbmRDb21wVGFibGUuaW5uZXJIVE1MID0gYFxuICAgICAgPHRoZWFkPlxuICAgICAgICA8dHI+XG4gICAgICAgICAgPHRoPlN0cmF0ZWd5PC90aD5cbiAgICAgICAgICA8dGg+My1ZciBQcmVtaXVtczwvdGg+XG4gICAgICAgICAgPHRoPjMtWXIgT09QPC90aD5cbiAgICAgICAgICA8dGg+VG90YWwgQ29zdDwvdGg+XG4gICAgICAgICAgPHRoPlBlYWsgRGVidDwvdGg+XG4gICAgICAgIDwvdHI+XG4gICAgICA8L3RoZWFkPlxuICAgICAgPHRib2R5PiR7cm93c0h0bWx9PC90Ym9keT5cbiAgICBgO1xuXG4gICAgdGhpcy5tb2RhbEVuZC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUEsYUFBTyxVQUFVLFdBQVc7QUFBQTtBQUFBOzs7QUNBNUIsTUFBQUEsaUJBQW1COzs7QUM0RG5CLE1BQU0sMEJBQTBCO0FBR2hDLE1BQU0sbUJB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
