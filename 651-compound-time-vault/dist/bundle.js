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

  // src/finance.ts
  var BASE_AGE = 22;
  var TOTAL_YEARS = 40;
  var TOTAL_MONTHS = TOTAL_YEARS * 12;
  var DEFAULT_VAULT_A = {
    id: "A",
    name: "Vault A",
    subtitle: "Early Saver",
    monthlyDeposit: 250,
    apy: 8,
    frequency: "monthly",
    startAge: 22,
    color: "#22d3ee",
    glowColor: "rgba(34, 211, 238, 0.55)"
  };
  var DEFAULT_VAULT_B = {
    id: "B",
    name: "Vault B",
    subtitle: "Late High-Earner",
    monthlyDeposit: 550,
    apy: 8,
    frequency: "monthly",
    startAge: 32,
    color: "#f59e0b",
    glowColor: "rgba(245, 158, 11, 0.55)"
  };
  var PRESETS = [
    {
      id: "classic",
      label: "Early vs. Late",
      shortLabel: "Early vs Late",
      description: "Vault A invests $250/mo starting at Age 22. Vault B invests $550/mo starting 10 years later at Age 32.",
      vaultA: {
        monthlyDeposit: 250,
        apy: 8,
        frequency: "monthly",
        startAge: 22
      },
      vaultB: {
        monthlyDeposit: 550,
        apy: 8,
        frequency: "monthly",
        startAge: 32
      },
      showSimple: false,
      showPrincipal: true,
      rateShocksEnabled: false,
      targetWealth: 75e4
    },
    {
      id: "shock",
      label: "Rate Drop Shock",
      shortLabel: "Rate Shock",
      description: "Sudden APY drops strike at Year 14 and Year 26. Recalibrate deposits mid-race to hit the $800K target.",
      vaultA: {
        monthlyDeposit: 300,
        apy: 9,
        frequency: "monthly",
        startAge: 22
      },
      vaultB: {
        monthlyDeposit: 600,
        apy: 9,
        frequency: "monthly",
        startAge: 32
      },
      showSimple: false,
      showPrincipal: true,
      rateShocksEnabled: true,
      targetWealth: 8e5
    },
    {
      id: "simple_vs_compound",
      label: "Simple vs. Compound",
      shortLabel: "Simple vs Comp",
      description: "Compare exponential compound curves directly against linear simple-interest trajectories over 40 years.",
      vaultA: {
        monthlyDeposit: 250,
        apy: 9,
        frequency: "monthly",
        startAge: 22
      },
      vaultB: {
        monthlyDeposit: 250,
        apy: 6,
        frequency: "monthly",
        startAge: 22
      },
      showSimple: true,
      showPrincipal: true,
      rateShocksEnabled: false,
      targetWealth: 9e5
    },
    {
      id: "frequency",
      label: "Daily vs. Annual",
      shortLabel: "Daily vs Annual",
      description: "Identical $400/mo deposits and 10% APY, but Vault A compounds daily while Vault B compounds annually.",
      vaultA: {
        monthlyDeposit: 400,
        apy: 10,
        frequency: "daily",
        startAge: 22
      },
      vaultB: {
        monthlyDeposit: 400,
        apy: 10,
        frequency: "annual",
        startAge: 22
      },
      showSimple: false,
      showPrincipal: false,
      rateShocksEnabled: false,
      targetWealth: 18e5
    }
  ];
  function createDefaultShocks() {
    return [
      {
        id: "shock_14",
        year: 14,
        deltaApy: -2.5,
        headline: "MARKET RATE SHOCK (-2.5% APY)",
        description: "Central bank rate cut lowered market yields by 2.5%. Boost your monthly deposit or switch to Daily compounding to protect your 40-year target!",
        triggered: false,
        resolved: false
      },
      {
        id: "shock_26",
        year: 26,
        deltaApy: -1.5,
        headline: "LATE-CYCLE YIELD DROP (-1.5% APY)",
        description: "A second yield compression cut another 1.5% off APY. Notice how early compounding cushions the blow compared to late contributions.",
        triggered: false,
        resolved: false
      }
    ];
  }
  function ruleOf72(apy) {
    return 72 / Math.max(0.5, apy);
  }
  function frequencyLabel(freq) {
    switch (freq) {
      case "annual":
        return "Annual (1\xD7)";
      case "quarterly":
        return "Quarterly (4\xD7)";
      case "monthly":
        return "Monthly (12\xD7)";
      case "daily":
        return "Daily (365\xD7)";
    }
  }
  function getEffectiveApyAtMonth(baseApy, month, shocks, shocksEnabled) {
    if (!shocksEnabled) return baseApy;
    let apy = baseApy;
    for (const s of shocks) {
      if (month >= s.year * 12) {
        apy += s.deltaApy;
      }
    }
    return Math.max(1, Math.min(15, apy));
  }
  function computeVaultSeries(config, shocks, shocksEnabled) {
    const points = [];
    const startMonth = Math.max(0, Math.round((config.startAge - BASE_AGE) * 12));
    let balance = 0;
    let principal = 0;
    let simpleInterestAccum = 0;
    let pendingPeriodInterest = 0;
    for (let m = 0; m <= TOTAL_MONTHS; m++) {
      const year = m / 12;
      const age = BASE_AGE + year;
      const effectiveApy = getEffectiveApyAtMonth(
        config.apy,
        m,
        shocks,
        shocksEnabled
      );
      const r = effectiveApy / 100;
      if (m > 0 && m > startMonth) {
        const dep = config.monthlyDeposit;
        principal += dep;
        balance += dep;
        simpleInterestAccum += principal * (r / 12);
        if (config.frequency === "daily") {
          const monthlyFactor = Math.pow(1 + r / 365, 365 / 12) - 1;
          balance += balance * monthlyFactor;
        } else if (config.frequency === "monthly") {
          balance += balance * (r / 12);
        } else if (config.frequency === "quarterly") {
          pendingPeriodInterest += balance * (r / 12);
          if ((m - startMonth) % 3 === 0) {
            balance += pendingPeriodInterest;
            pendingPeriodInterest = 0;
          }
        } else {
          pendingPeriodInterest += balance * (r / 12);
          if ((m - startMonth) % 12 === 0) {
            balance += pendingPeriodInterest;
            pendingPeriodInterest = 0;
          }
        }
      }
      const displayBalance = balance + pendingPeriodInterest;
      const interest = Math.max(0, displayBalance - principal);
      const simpleBalance = principal + simpleInterestAccum;
      points.push({
        month: m,
        year,
        age,
        balance: displayBalance,
        principal,
        interest,
        simpleBalance,
        effectiveApy
      });
    }
    return points;
  }
  function detectMilestones(seriesA, seriesB, configA, configB, shocks, shocksEnabled) {
    const events = [];
    const addDoublings = (series, cfg) => {
      const startYear = Math.max(0, cfg.startAge - BASE_AGE);
      const doubleYears = ruleOf72(cfg.apy);
      for (let k = 1; k <= 4; k++) {
        const targetYear = startYear + doubleYears * k;
        const month = Math.round(targetYear * 12);
        if (month > 0 && month <= TOTAL_MONTHS) {
          const pt = series[month];
          const mult = Math.pow(2, k);
          events.push({
            id: `double_${cfg.id}_${k}`,
            month,
            year: pt.year,
            age: pt.age,
            vaultId: cfg.id,
            type: "doubling",
            label: `${cfg.name} Rule-of-72 ${mult}\xD7 Doubling`,
            shortLabel: `${cfg.id} ${mult}\xD7`,
            value: pt.balance,
            detail: `At ${cfg.apy.toFixed(1)}% APY, Rule of 72 predicts doubling every ${doubleYears.toFixed(1)} yrs. Balance reached ${formatCurrency(pt.balance)}.`,
            color: cfg.color
          });
        }
      }
    };
    addDoublings(seriesA, configA);
    addDoublings(seriesB, configB);
    const addInterestCrossover = (series, cfg) => {
      for (let m = 12; m <= TOTAL_MONTHS; m++) {
        const pt = series[m];
        if (pt.principal > 0 && pt.interest >= pt.principal) {
          events.push({
            id: `int_cross_${cfg.id}`,
            month: m,
            year: pt.year,
            age: pt.age,
            vaultId: cfg.id,
            type: "interest_crossover",
            label: `${cfg.name}: Interest > Principal`,
            shortLabel: `\u2605 ${cfg.id} INT>PRIN`,
            value: pt.balance,
            detail: `Earned interest (${formatCurrency(pt.interest)}) just surpassed total deposits (${formatCurrency(pt.principal)})! Compounding is now doing the heavy lifting.`,
            color: "#10b981"
          });
          break;
        }
      }
    };
    addInterestCrossover(seriesA, configA);
    addInterestCrossover(seriesB, configB);
    const bothStartMonth = Math.max(configA.startAge - BASE_AGE, configB.startAge - BASE_AGE) * 12;
    let prevDiff = 0;
    for (let m = Math.max(1, bothStartMonth + 1); m <= TOTAL_MONTHS; m++) {
      const diff = seriesA[m].balance - seriesB[m].balance;
      if (m > bothStartMonth + 1 && prevDiff !== 0) {
        if (prevDiff > 0 && diff <= 0 || prevDiff < 0 && diff >= 0) {
          const leader = diff >= 0 ? "Vault A" : "Vault B";
          const ptA = seriesA[m];
          events.push({
            id: `vault_cross_${m}`,
            month: m,
            year: ptA.year,
            age: ptA.age,
            vaultId: "BOTH",
            type: "vault_crossover",
            label: `Vault Crossover (${leader} Leads)`,
            shortLabel: "\u26A1 CROSSOVER",
            value: ptA.balance,
            detail: `At Year ${ptA.year.toFixed(1)} (Age ${Math.round(ptA.age)}), the two trajectories crossed at ${formatCurrency(ptA.balance)}!`,
            color: "#34d399"
          });
          break;
        }
      }
      prevDiff = diff;
    }
    if (shocksEnabled) {
      for (const s of shocks) {
        const m = s.year * 12;
        if (m > 0 && m <= TOTAL_MONTHS) {
          events.push({
            id: s.id,
            month: m,
            year: s.year,
            age: BASE_AGE + s.year,
            vaultId: "BOTH",
            type: "rate_shock",
            label: s.headline,
            shortLabel: `\u26A0 ${s.deltaApy}% APY`,
            value: Math.max(seriesA[m].balance, seriesB[m].balance),
            detail: s.description,
            color: "#fb7185"
          });
        }
      }
    }
    events.sort((a, b) => a.month - b.month);
    return events;
  }
  function formatCurrency(value, compact = false) {
    if (!Number.isFinite(value)) return "$0";
    if (compact) {
      if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
      if (value >= 1e4) return `$${Math.round(value / 1e3)}K`;
      if (value >= 1e3) return `$${(value / 1e3).toFixed(1)}K`;
      return `$${Math.round(value)}`;
    }
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0
    }).format(Math.round(value));
  }

  // src/chartRenderer.ts
  var ChartRenderer = class {
    canvas;
    ctx;
    width = 640;
    height = 360;
    dpr = 1;
    particles = [];
    callouts = [];
    pad = { top: 28, right: 26, bottom: 38, left: 68 };
    lastMaxY = 1e5;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not acquire 2D canvas context");
      this.ctx = ctx;
      this.resize();
    }
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect.width));
      const h = Math.max(160, Math.floor(rect.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (this.canvas.width !== Math.floor(w * this.dpr) || this.canvas.height !== Math.floor(h * this.dpr)) {
        this.canvas.width = Math.floor(w * this.dpr);
        this.canvas.height = Math.floor(h * this.dpr);
      }
      this.width = w;
      this.height = h;
      const compact = w < 520 || h < 260;
      this.pad = compact ? { top: 18, right: 22, bottom: 26, left: 52 } : { top: 26, right: 26, bottom: 38, left: 66 };
    }
    plotW() {
      return Math.max(60, this.width - this.pad.left - this.pad.right);
    }
    plotH() {
      return Math.max(60, this.height - this.pad.top - this.pad.bottom);
    }
    monthToX(month) {
      return this.pad.left + month / TOTAL_MONTHS * this.plotW();
    }
    valueToY(val, maxY) {
      const ratio = Math.max(0, Math.min(1.05, val / Math.max(1, maxY)));
      return this.pad.top + this.plotH() * (1 - ratio);
    }
    getHoverFromClient(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const cx = clientX - rect.left;
      const cy = clientY - rect.top;
      if (cx < this.pad.left - 8 || cx > this.width - this.pad.right + 8 || cy < this.pad.top - 8 || cy > this.height - this.pad.bottom + 8) {
        return null;
      }
      const norm = Math.max(0, Math.min(1, (cx - this.pad.left) / this.plotW()));
      const month = Math.round(norm * TOTAL_MONTHS);
      return { month, canvasX: cx, canvasY: cy, clientX, clientY };
    }
    spawnMilestoneBurst(month, value, color, label, count = 26) {
      const x = this.monthToX(month);
      const y = this.valueToY(value, this.lastMaxY);
      for (let i = 0; i < count; i++) {
        const angle = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.4;
        const speed = 45 + Math.random() * 145;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 22,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.55,
          size: 2.2 + Math.random() * 2.8,
          color
        });
      }
      this.callouts.push({
        x: Math.max(this.pad.left + 64, Math.min(this.width - this.pad.right - 64, x)),
        y: Math.max(this.pad.top + 22, y - 18),
        text: label,
        color,
        life: 0,
        maxLife: 1.85
      });
    }
    updateEffects(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        p.vx *= 0.96;
      }
      for (let i = this.callouts.length - 1; i >= 0; i--) {
        const c = this.callouts[i];
        c.life += dt;
        c.y -= 18 * dt;
        if (c.life >= c.maxLife) {
          this.callouts.splice(i, 1);
        }
      }
    }
    clearEffects() {
      this.particles = [];
      this.callouts = [];
    }
    render(input) {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      const w = this.width;
      const h = this.height;
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, "#070e1c");
      bgGrad.addColorStop(1, "#040812");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(
        w * 0.72,
        h * 0.25,
        10,
        w * 0.72,
        h * 0.25,
        w * 0.65
      );
      glow.addColorStop(0, "rgba(34, 211, 238, 0.08)");
      glow.addColorStop(0.55, "rgba(16, 185, 129, 0.03)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      const endA = input.seriesA[TOTAL_MONTHS]?.balance ?? 1e5;
      const endB = input.seriesB[TOTAL_MONTHS]?.balance ?? 1e5;
      const rawMax = Math.max(endA, endB, input.targetWealth * 1.06, 5e4);
      const maxY = niceCeiling(rawMax * 1.12);
      this.lastMaxY = maxY;
      const plotLeft = this.pad.left;
      const plotTop = this.pad.top;
      const plotW = this.plotW();
      const plotH = this.plotH();
      const plotBottom = plotTop + plotH;
      const fontSize = w < 520 ? 10 : 11;
      ctx.font = `${fontSize}px "SpaceMono", monospace`;
      ctx.textBaseline = "middle";
      const yTicks = 5;
      for (let i = 0; i <= yTicks; i++) {
        const val = maxY / yTicks * i;
        const y = this.valueToY(val, maxY);
        ctx.strokeStyle = i === 0 ? "rgba(148, 163, 184, 0.35)" : "rgba(148, 163, 184, 0.11)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(plotLeft, y);
        ctx.lineTo(plotLeft + plotW, y);
        ctx.stroke();
        ctx.fillStyle = "rgba(148, 163, 184, 0.78)";
        ctx.textAlign = "right";
        ctx.fillText(formatCurrency(val, true), plotLeft - 8, y);
      }
      const xStep = w < 520 ? 10 : 5;
      ctx.textAlign = "center";
      for (let yr = 0; yr <= TOTAL_YEARS; yr += xStep) {
        const x = this.monthToX(yr * 12);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, plotTop);
        ctx.lineTo(x, plotBottom);
        ctx.stroke();
        ctx.fillStyle = "rgba(148, 163, 184, 0.75)";
        ctx.fillText(`Yr ${yr}`, x, plotBottom + 13);
        if (h > 260) {
          ctx.fillStyle = "rgba(100, 116, 139, 0.75)";
          ctx.fillText(`Age ${BASE_AGE + yr}`, x, plotBottom + 25);
        }
      }
      if (input.targetWealth > 0 && input.targetWealth < maxY) {
        const ty = this.valueToY(input.targetWealth, maxY);
        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = "rgba(52, 211, 153, 0.42)";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(plotLeft, ty);
        ctx.lineTo(plotLeft + plotW, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(52, 211, 153, 0.85)";
        ctx.textAlign = "left";
        ctx.font = `bold ${fontSize}px "SpaceMono", monospace`;
        ctx.fillText(
          `TARGET ${formatCurrency(input.targetWealth, true)}`,
          plotLeft + 8,
          ty - 9
        );
        ctx.restore();
      }
      if (input.rateShocksEnabled) {
        for (const shock of input.shocks) {
          const sx = this.monthToX(shock.year * 12);
          ctx.save();
          ctx.fillStyle = shock.triggered ? "rgba(251, 113, 133, 0.10)" : "rgba(251, 113, 133, 0.05)";
          ctx.fillRect(sx - 6, plotTop, 12, plotH);
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = "rgba(251, 113, 133, 0.65)";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(sx, plotTop);
          ctx.lineTo(sx, plotBottom);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#fb7185";
          ctx.font = `bold ${Math.max(9, fontSize - 1)}px "SpaceMono", monospace`;
          ctx.textAlign = "center";
          ctx.fillText(`\u26A1${shock.deltaApy}%`, sx, plotTop + 10);
          ctx.restore();
        }
      }
      const curM = Math.max(0, Math.min(TOTAL_MONTHS, Math.floor(input.currentMonth)));
      this.drawLine(
        input.seriesA,
        "balance",
        maxY,
        TOTAL_MONTHS,
        "rgba(34, 211, 238, 0.18)",
        1.5,
        [4, 4]
      );
      this.drawLine(
        input.seriesB,
        "balance",
        maxY,
        TOTAL_MONTHS,
        "rgba(245, 158, 11, 0.18)",
        1.5,
        [4, 4]
      );
      if (input.showPrincipal) {
        this.drawLine(
          input.seriesA,
          "principal",
          maxY,
          curM,
          "rgba(34, 211, 238, 0.42)",
          1.5,
          [5, 4]
        );
        this.drawLine(
          input.seriesB,
          "principal",
          maxY,
          curM,
          "rgba(245, 158, 11, 0.42)",
          1.5,
          [5, 4]
        );
      }
      if (input.showSimple) {
        this.drawLine(
          input.seriesA,
          "simpleBalance",
          maxY,
          curM,
          "rgba(167, 139, 250, 0.85)",
          2,
          [2, 4]
        );
        this.drawLine(
          input.seriesB,
          "simpleBalance",
          maxY,
          curM,
          "rgba(244, 114, 182, 0.72)",
          1.8,
          [2, 4]
        );
      }
      this.drawAreaFill(
        input.seriesB,
        maxY,
        curM,
        "rgba(245, 158, 11, 0.16)",
        "rgba(245, 158, 11, 0.0)"
      );
      this.drawAreaFill(
        input.seriesA,
        maxY,
        curM,
        "rgba(34, 211, 238, 0.22)",
        "rgba(16, 185, 129, 0.0)"
      );
      this.drawGlowingCurve(
        input.seriesB,
        maxY,
        curM,
        input.configB.color,
        input.configB.glowColor
      );
      this.drawGlowingCurve(
        input.seriesA,
        maxY,
        curM,
        input.configA.color,
        input.configA.glowColor
      );
      this.drawMilestones(input, curM, maxY);
      if (input.highlightYear !== null) {
        const hx = this.monthToX(input.highlightYear * 12);
        ctx.save();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(hx, plotTop);
        ctx.lineTo(hx, plotBottom);
        ctx.stroke();
        ctx.restore();
      }
      if (curM > 0) {
        const ptA = input.seriesA[curM];
        const ptB = input.seriesB[curM];
        const pulse = 1 + Math.sin(input.time * 5.2) * 0.22;
        this.drawOrb(
          this.monthToX(curM),
          this.valueToY(ptB.balance, maxY),
          input.configB.color,
          pulse
        );
        this.drawOrb(
          this.monthToX(curM),
          this.valueToY(ptA.balance, maxY),
          input.configA.color,
          pulse
        );
      }
      if (input.hoverMonth !== null) {
        const hm = Math.max(0, Math.min(TOTAL_MONTHS, input.hoverMonth));
        const hx = this.monthToX(hm);
        ctx.save();
        ctx.strokeStyle = "rgba(226, 232, 240, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, plotTop);
        ctx.lineTo(hx, plotBottom);
        ctx.stroke();
        const yA = this.valueToY(input.seriesA[hm].balance, maxY);
        const yB = this.valueToY(input.seriesB[hm].balance, maxY);
        ctx.fillStyle = input.configA.color;
        ctx.beginPath();
        ctx.arc(hx, yA, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#060d1b";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = input.configB.color;
        ctx.beginPath();
        ctx.arc(hx, yB, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      this.drawEffects();
      ctx.restore();
    }
    drawLine(series, field, maxY, endMonth, color, lineWidth, dash) {
      if (endMonth <= 0) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath();
      for (let m = 0; m <= endMonth; m += 2) {
        const x = this.monthToX(m);
        const y = this.valueToY(series[m][field], maxY);
        if (m === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const lastX = this.monthToX(endMonth);
      const lastY = this.valueToY(series[endMonth][field], maxY);
      ctx.lineTo(lastX, lastY);
      ctx.stroke();
      ctx.restore();
    }
    drawAreaFill(series, maxY, endMonth, topColor, bottomColor) {
      if (endMonth <= 0) return;
      const ctx = this.ctx;
      const plotBottom = this.pad.top + this.plotH();
      const grad = ctx.createLinearGradient(0, this.pad.top, 0, plotBottom);
      grad.addColorStop(0, topColor);
      grad.addColorStop(1, bottomColor);
      ctx.save();
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(this.monthToX(0), plotBottom);
      for (let m = 0; m <= endMonth; m += 2) {
        ctx.lineTo(this.monthToX(m), this.valueToY(series[m].balance, maxY));
      }
      ctx.lineTo(this.monthToX(endMonth), this.valueToY(series[endMonth].balance, maxY));
      ctx.lineTo(this.monthToX(endMonth), plotBottom);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    drawGlowingCurve(series, maxY, endMonth, color, glowColor) {
      if (endMonth <= 0) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      const buildPath = () => {
        ctx.beginPath();
        for (let m = 0; m <= endMonth; m += 2) {
          const x = this.monthToX(m);
          const y = this.valueToY(series[m].balance, maxY);
          if (m === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineTo(this.monthToX(endMonth), this.valueToY(series[endMonth].balance, maxY));
      };
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 7;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      buildPath();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      buildPath();
      ctx.stroke();
      ctx.restore();
    }
    drawOrb(x, y, color, pulse) {
      const ctx = this.ctx;
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(x, y, 10 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }
    drawMilestones(input, curM, maxY) {
      const ctx = this.ctx;
      const placed = [];
      const compact = this.width < 520;
      for (const ms of input.milestones) {
        if (ms.month > curM || ms.type === "rate_shock") continue;
        const x = this.monthToX(ms.month);
        const y = this.valueToY(ms.value, maxY);
        ctx.save();
        ctx.fillStyle = ms.color;
        ctx.beginPath();
        ctx.arc(x, y, ms.type === "vault_crossover" ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
        if (compact && ms.type === "doubling" && ms.vaultId === "B") {
          ctx.restore();
          continue;
        }
        let labelY = y - 15;
        for (let attempt = 0; attempt < 5; attempt++) {
          const collides = placed.some(
            (p) => Math.abs(p.x - x) < 62 && Math.abs(p.y - labelY) < 22
          );
          if (!collides) break;
          labelY -= 21;
        }
        labelY = Math.max(this.pad.top + 12, labelY);
        placed.push({ x, y: labelY });
        ctx.font = `bold ${compact ? 9 : 10}px "SpaceMono", monospace`;
        const tw = ctx.measureText(ms.shortLabel).width;
        const bx = Math.max(
          this.pad.left + 4,
          Math.min(this.width - this.pad.right - tw - 12, x - tw / 2 - 5)
        );
        ctx.fillStyle = "rgba(7, 14, 28, 0.90)";
        ctx.strokeStyle = ms.color;
        ctx.lineWidth = 1;
        roundRect(ctx, bx, labelY - 8, tw + 10, 16, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ms.color;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(ms.shortLabel, bx + 5, labelY);
        ctx.restore();
      }
    }
    drawEffects() {
      const ctx = this.ctx;
      for (const p of this.particles) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const c of this.callouts) {
        const progress = c.life / c.maxLife;
        const alpha = progress < 0.7 ? 1 : (1 - progress) / 0.3;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = 'bold 12px "ChakraPetch", sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = "#060c18";
        ctx.fillText(c.text, c.x + 1, c.y + 1);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, c.x, c.y);
        ctx.restore();
      }
    }
  };
  function niceCeiling(val) {
    if (val <= 0) return 1e4;
    const exp = Math.floor(Math.log10(val));
    const pow = Math.pow(10, exp);
    const frac = val / pow;
    let nice;
    if (frac <= 1.2) nice = 1.2;
    else if (frac <= 1.5) nice = 1.5;
    else if (frac <= 2) nice = 2;
    else if (frac <= 2.5) nice = 2.5;
    else if (frac <= 3) nice = 3;
    else if (frac <= 4) nice = 4;
    else if (frac <= 5) nice = 5;
    else if (frac <= 6) nice = 6;
    else if (frac <= 8) nice = 8;
    else nice = 10;
    return nice * pow;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // src/main.ts
  var SPEED_OPTIONS = [1, 2, 4];
  var MONTHS_PER_SECOND_BASE = 24;
  var CompoundTimeVaultApp = class {
    audio = createAudio({
      bgmVolume: 0.24,
      sfxVolume: 0.55,
      muteStorageKey: "ctv_muted"
    });
    audioReady = false;
    audioUnlocked = false;
    chart;
    screen = "title";
    playing = false;
    speedIdx = 0;
    currentMonth = 0;
    elapsedTime = 0;
    bestScore = 0;
    score = 0;
    presetId = "classic";
    targetWealth = 75e4;
    showSimple = false;
    showPrincipal = true;
    rateShocksEnabled = false;
    vaultA = { ...DEFAULT_VAULT_A };
    vaultB = { ...DEFAULT_VAULT_B };
    activeTab = "A";
    shocks = createDefaultShocks();
    activeShock = null;
    shocksResolvedCount = 0;
    seriesA = [];
    seriesB = [];
    milestones = [];
    firedMilestoneIds = /* @__PURE__ */ new Set();
    snapshots = [];
    highlightYear = null;
    hoverMonth = null;
    rafId = 0;
    lastTs = 0;
    prevGamepadPlay = false;
    // DOM Elements
    el = {
      canvas: document.getElementById("chart-canvas"),
      chartFrame: document.getElementById("chart-frame"),
      tooltip: document.getElementById("chart-tooltip"),
      presetStrip: document.getElementById("preset-strip"),
      presetSub: document.getElementById("preset-subtitle"),
      btnMute: document.getElementById("btn-mute"),
      btnReset: document.getElementById("btn-reset"),
      btnPlay: document.getElementById("btn-play"),
      btnSpeed: document.getElementById("btn-speed"),
      scrubber: document.getElementById("timeline-scrubber"),
      scrubCurrent: document.getElementById("scrub-current"),
      togglePrincipal: document.getElementById("toggle-principal"),
      toggleSimple: document.getElementById("toggle-simple"),
      toggleShocks: document.getElementById("toggle-shocks"),
      btnSnapshot: document.getElementById("btn-snapshot"),
      legPrincipal: document.getElementById("leg-principal"),
      legSimple: document.getElementById("leg-simple"),
      kpiValA: document.getElementById("kpi-val-a"),
      kpiPrinA: document.getElementById("kpi-prin-a"),
      kpiIntA: document.getElementById("kpi-int-a"),
      kpiR72A: document.getElementById("kpi-r72-a"),
      kpiValB: document.getElementById("kpi-val-b"),
      kpiPrinB: document.getElementById("kpi-prin-b"),
      kpiIntB: document.getElementById("kpi-int-b"),
      kpiR72B: document.getElementById("kpi-r72-b"),
      kpiYear: document.getElementById("kpi-year"),
      kpiAge: document.getElementById("kpi-age"),
      kpiLead: document.getElementById("kpi-lead"),
      tabA: document.getElementById("tab-vault-a"),
      tabB: document.getElementById("tab-vault-b"),
      tabMetaA: document.getElementById("tab-meta-a"),
      tabMetaB: document.getElementById("tab-meta-b"),
      controlCard: document.getElementById("vault-control-card"),
      sliderDeposit: document.getElementById("slider-deposit"),
      outDeposit: document.getElementById("out-deposit"),
      sliderApy: document.getElementById("slider-apy"),
      outApy: document.getElementById("out-apy"),
      sliderStartAge: document.getElementById("slider-start-age"),
      outStartAge: document.getElementById("out-start-age"),
      freqGrid: document.getElementById("freq-grid"),
      r72Formula: document.getElementById("r72-formula"),
      r72Note: document.getElementById("r72-note"),
      snapCount: document.getElementById("snap-count"),
      snapList: document.getElementById("snap-list"),
      shockBanner: document.getElementById("shock-banner"),
      shockTitle: document.getElementById("shock-title"),
      shockDesc: document.getElementById("shock-desc"),
      btnShockResume: document.getElementById("btn-shock-resume"),
      titleOverlay: document.getElementById("title-overlay"),
      btnStartGame: document.getElementById("btn-start-game"),
      titleHint: document.getElementById("title-hint"),
      summaryOverlay: document.getElementById("summary-overlay"),
      summaryWinner: document.getElementById("summary-winner"),
      summaryGrade: document.getElementById("summary-grade"),
      summaryGrid: document.getElementById("summary-grid"),
      summaryInsight: document.getElementById("summary-insight"),
      btnSummaryInspect: document.getElementById("btn-summary-inspect"),
      btnSummaryShock: document.getElementById("btn-summary-shock"),
      btnSummaryReplay: document.getElementById("btn-summary-replay")
    };
    constructor() {
      this.chart = new ChartRenderer(this.el.canvas);
      this.buildPresetButtons();
      this.recomputeSeries();
      this.syncControlsFromVault();
      this.bindEvents();
      this.updateDeviceCopy();
      this.exposeWindowHandle();
      this.initAsync();
      this.currentMonth = 300;
      this.updateTelemetryUI();
      this.lastTs = performance.now();
      this.loop(this.lastTs);
    }
    async initAsync() {
      try {
        this.bestScore = await loadState("ctv_best_score", 0);
      } catch {
        this.bestScore = 0;
      }
      try {
        await document.fonts.ready;
      } catch {
      }
      try {
        await this.audio.load({
          bgm: "assets/audio/bgm_fintech.mp3",
          click: "assets/audio/sfx_click.wav",
          milestone: "assets/audio/sfx_milestone.wav",
          crossover: "assets/audio/sfx_crossover.wav",
          rateDrop: "assets/audio/sfx_rate_drop.wav",
          snapshot: "assets/audio/sfx_snapshot.wav",
          victory: "assets/audio/sfx_victory.wav"
        });
        this.audioReady = true;
        this.updateMuteIcon();
      } catch {
        this.audioReady = false;
      }
    }
    unlockAudio() {
      if (this.audioUnlocked) return;
      this.audioUnlocked = true;
      try {
        this.audio.unlock();
        if (this.audioReady && !this.audio.isMuted()) {
          this.audio.playBgm("bgm", { loop: true, volume: 0.24, fadeMs: 600 });
        }
      } catch {
      }
    }
    playSfx(key, volume = 0.55) {
      if (!this.audioUnlocked || !this.audioReady || this.audio.isMuted()) return;
      try {
        this.audio.playSfx(key, { volume, minGapMs: 40 });
      } catch {
      }
    }
    updateMuteIcon() {
      this.el.btnMute.textContent = this.audio.isMuted() ? "Muted" : "Audio On";
    }
    updateDeviceCopy() {
      if (window.matchMedia("(pointer: coarse)").matches) {
        this.el.titleHint.textContent = "Tap sliders to tune vaults \xB7 Drag across chart to inspect values";
      }
    }
    buildPresetButtons() {
      this.el.presetStrip.innerHTML = "";
      for (const preset of PRESETS) {
        const btn = document.createElement("button");
        btn.className = `preset-btn${preset.id === this.presetId ? " active" : ""}`;
        btn.dataset.preset = preset.id;
        btn.textContent = preset.shortLabel;
        btn.title = preset.description;
        btn.addEventListener("click", () => {
          this.unlockAudio();
          this.playSfx("click", 0.4);
          this.selectPreset(preset.id);
        });
        this.el.presetStrip.appendChild(btn);
      }
    }
    selectPreset(id) {
      const preset = PRESETS.find((p) => p.id === id);
      if (!preset) return;
      this.presetId = preset.id;
      this.targetWealth = preset.targetWealth;
      this.vaultA = { ...DEFAULT_VAULT_A, ...preset.vaultA };
      this.vaultB = { ...DEFAULT_VAULT_B, ...preset.vaultB };
      this.showSimple = preset.showSimple;
      this.showPrincipal = preset.showPrincipal;
      this.rateShocksEnabled = preset.rateShocksEnabled;
      this.el.presetSub.textContent = preset.label;
      const btns = this.el.presetStrip.querySelectorAll(".preset-btn");
      btns.forEach((b) => {
        const el = b;
        el.classList.toggle("active", el.dataset.preset === id);
      });
      this.resetSimulation(true);
    }
    startGame() {
      this.unlockAudio();
      this.playSfx("click", 0.5);
      if (this.audioReady && !this.audio.isMuted()) {
        this.audio.playBgm("bgm", { loop: true, volume: 0.24, fadeMs: 500 });
      }
      this.screen = "playing";
      document.getElementById("app")?.classList.remove("title-mode");
      this.el.titleOverlay.classList.add("hidden");
      this.el.summaryOverlay.classList.add("hidden");
      this.chart.resize();
      this.resetSimulation(true);
    }
    resetSimulation(autoPlay = false) {
      this.currentMonth = 0;
      this.playing = autoPlay && this.screen === "playing";
      this.activeShock = null;
      this.shocksResolvedCount = 0;
      this.shocks = createDefaultShocks();
      this.firedMilestoneIds.clear();
      this.snapshots = [];
      this.highlightYear = null;
      this.score = 0;
      this.chart.clearEffects();
      this.el.shockBanner.classList.add("hidden");
      this.el.summaryOverlay.classList.add("hidden");
      this.recomputeSeries();
      this.syncControlsFromVault();
      this.syncToggleButtons();
      this.renderSnapshotList();
      this.updateTelemetryUI();
      this.updatePlayButton();
    }
    recomputeSeries() {
      this.seriesA = computeVaultSeries(
        this.vaultA,
        this.shocks,
        this.rateShocksEnabled
      );
      this.seriesB = computeVaultSeries(
        this.vaultB,
        this.shocks,
        this.rateShocksEnabled
      );
      this.milestones = detectMilestones(
        this.seriesA,
        this.seriesB,
        this.vaultA,
        this.vaultB,
        this.shocks,
        this.rateShocksEnabled
      );
    }
    getActiveVault() {
      return this.activeTab === "A" ? this.vaultA : this.vaultB;
    }
    syncControlsFromVault() {
      const v = this.getActiveVault();
      this.el.sliderDeposit.value = String(v.monthlyDeposit);
      this.el.outDeposit.textContent = formatCurrency(v.monthlyDeposit);
      this.el.sliderApy.value = String(v.apy);
      this.el.outApy.textContent = `${v.apy.toFixed(1)}%`;
      this.el.sliderStartAge.value = String(v.startAge);
      const startYr = v.startAge - BASE_AGE;
      this.el.outStartAge.textContent = `Age ${v.startAge} (Yr ${startYr})`;
      this.el.controlCard.classList.toggle("amber-mode", this.activeTab === "B");
      this.el.tabA.classList.toggle("active", this.activeTab === "A");
      this.el.tabB.classList.toggle("active", this.activeTab === "B");
      this.el.tabA.setAttribute("aria-selected", String(this.activeTab === "A"));
      this.el.tabB.setAttribute("aria-selected", String(this.activeTab === "B"));
      this.el.tabMetaA.textContent = `$${this.vaultA.monthlyDeposit}/mo \xB7 ${this.vaultA.apy.toFixed(1)}%`;
      this.el.tabMetaB.textContent = `$${this.vaultB.monthlyDeposit}/mo \xB7 ${this.vaultB.apy.toFixed(1)}%`;
      const freqBtns = this.el.freqGrid.querySelectorAll(".freq-btn");
      freqBtns.forEach((b) => {
        const el = b;
        el.classList.toggle("active", el.dataset.freq === v.frequency);
      });
      const dYears = ruleOf72(v.apy);
      const activeYears = Math.max(1, TOTAL_YEARS - (v.startAge - BASE_AGE));
      const doublings = activeYears / dYears;
      this.el.r72Formula.textContent = `72 \xF7 ${v.apy.toFixed(1)} = ${dYears.toFixed(1)} yrs`;
      this.el.r72Note.textContent = `${v.name} (${frequencyLabel(v.frequency)}) doubles ~${doublings.toFixed(1)}\xD7 over ${activeYears} active years.`;
      this.el.kpiR72A.textContent = `72\xF7${this.vaultA.apy.toFixed(1)} = ${ruleOf72(this.vaultA.apy).toFixed(1)}y`;
      this.el.kpiR72B.textContent = `72\xF7${this.vaultB.apy.toFixed(1)} = ${ruleOf72(this.vaultB.apy).toFixed(1)}y`;
    }
    syncToggleButtons() {
      this.el.togglePrincipal.classList.toggle("active", this.showPrincipal);
      this.el.toggleSimple.classList.toggle("active", this.showSimple);
      this.el.toggleShocks.classList.toggle("active", this.rateShocksEnabled);
      this.el.toggleShocks.classList.toggle("shock-on", this.rateShocksEnabled);
      this.el.legPrincipal.classList.toggle("hidden", !this.showPrincipal);
      this.el.legSimple.classList.toggle("hidden", !this.showSimple);
    }
    updatePlayButton() {
      if (this.playing) {
        this.el.btnPlay.textContent = "\u275A\u275A Pause";
        this.el.btnPlay.classList.add("paused");
      } else {
        this.el.btnPlay.textContent = this.currentMonth >= TOTAL_MONTHS ? "\u21BA Replay" : "\u25B6 Play";
        this.el.btnPlay.classList.remove("paused");
      }
    }
    updateTelemetryUI() {
      const m = Math.max(0, Math.min(TOTAL_MONTHS, Math.floor(this.currentMonth)));
      const ptA = this.seriesA[m];
      const ptB = this.seriesB[m];
      this.el.kpiValA.textContent = formatCurrency(ptA.balance);
      this.el.kpiPrinA.textContent = `Prin ${formatCurrency(ptA.principal, true)}`;
      this.el.kpiIntA.textContent = `Int +${formatCurrency(ptA.interest, true)}`;
      this.el.kpiValB.textContent = formatCurrency(ptB.balance);
      this.el.kpiPrinB.textContent = `Prin ${formatCurrency(ptB.principal, true)}`;
      this.el.kpiIntB.textContent = `Int +${formatCurrency(ptB.interest, true)}`;
      const yr = ptA.year;
      this.el.kpiYear.textContent = `YEAR ${yr.toFixed(1)}`;
      this.el.kpiAge.textContent = `AGE ${Math.floor(ptA.age)} \xB7 APY ${ptA.effectiveApy.toFixed(1)}%`;
      const diff = ptA.balance - ptB.balance;
      if (Math.abs(diff) < 50) {
        this.el.kpiLead.textContent = "NECK & NECK";
        this.el.kpiLead.classList.remove("amber");
      } else if (diff > 0) {
        this.el.kpiLead.textContent = `VAULT A +${formatCurrency(diff, true)}`;
        this.el.kpiLead.classList.remove("amber");
      } else {
        this.el.kpiLead.textContent = `VAULT B +${formatCurrency(-diff, true)}`;
        this.el.kpiLead.classList.add("amber");
      }
      this.el.scrubber.value = String(m);
      this.el.scrubCurrent.textContent = `Year ${yr.toFixed(1)} (Age ${Math.floor(ptA.age)})`;
    }
    captureSnapshot(customTitle, badge = "MANUAL", accent = "cyan", note) {
      const m = Math.max(0, Math.min(TOTAL_MONTHS, Math.floor(this.currentMonth)));
      const ptA = this.seriesA[m];
      const ptB = this.seriesB[m];
      const card = {
        id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: customTitle ?? `Year ${ptA.year.toFixed(1)} Snapshot`,
        badge,
        year: ptA.year,
        age: Math.floor(ptA.age),
        vaultABalance: ptA.balance,
        vaultAPrincipal: ptA.principal,
        vaultAInterest: ptA.interest,
        vaultBBalance: ptB.balance,
        vaultBPrincipal: ptB.principal,
        vaultBInterest: ptB.interest,
        rule72A: ruleOf72(ptA.effectiveApy),
        rule72B: ruleOf72(ptB.effectiveApy),
        note: note ?? `A: ${formatCurrency(ptA.interest, true)} interest \xB7 B: ${formatCurrency(ptB.interest, true)} interest`,
        accent
      };
      this.snapshots.unshift(card);
      if (this.snapshots.length > 14) this.snapshots.pop();
      this.renderSnapshotList();
    }
    renderSnapshotList() {
      this.el.snapCount.textContent = String(this.snapshots.length);
      if (this.snapshots.length === 0) {
        this.el.snapList.innerHTML = '<div class="snap-empty">Milestones &amp; crossovers auto-capture here.</div>';
        return;
      }
      this.el.snapList.innerHTML = "";
      for (const snap of this.snapshots) {
        const div = document.createElement("div");
        div.className = `snap-card ${snap.accent}`;
        div.innerHTML = `
        <div class="snap-card-top">
          <span>${snap.title}</span>
          <span>Yr ${snap.year.toFixed(1)}</span>
        </div>
        <div class="snap-card-vals">
          <span>A: ${formatCurrency(snap.vaultABalance, true)}</span>
          <span>B: ${formatCurrency(snap.vaultBBalance, true)}</span>
        </div>
        <div class="snap-card-note">${snap.note}</div>
      `;
        div.addEventListener("click", () => {
          this.unlockAudio();
          this.playSfx("click", 0.35);
          this.playing = false;
          this.currentMonth = Math.round(snap.year * 12);
          this.highlightYear = snap.year;
          this.updateTelemetryUI();
          this.updatePlayButton();
        });
        this.el.snapList.appendChild(div);
      }
    }
    triggerRateShock(shock) {
      shock.triggered = true;
      this.activeShock = shock;
      this.playing = false;
      this.updatePlayButton();
      this.playSfx("rateDrop", 0.7);
      this.chart.spawnMilestoneBurst(
        shock.year * 12,
        Math.max(
          this.seriesA[shock.year * 12].balance,
          this.seriesB[shock.year * 12].balance
        ),
        "#fb7185",
        `\u26A0 ${shock.deltaApy}% APY SHOCK!`,
        32
      );
      this.el.shockTitle.textContent = shock.headline;
      this.el.shockDesc.textContent = shock.description;
      this.el.shockBanner.classList.remove("hidden");
      this.captureSnapshot(
        shock.headline,
        "SHOCK",
        "rose",
        `APY shifted ${shock.deltaApy}% at Year ${shock.year}. Recalibrate deposits!`
      );
    }
    finish40Years() {
      this.playing = false;
      this.currentMonth = TOTAL_MONTHS;
      this.screen = "gameover";
      this.updatePlayButton();
      this.updateTelemetryUI();
      this.playSfx("victory", 0.65);
      const endA = this.seriesA[TOTAL_MONTHS];
      const endB = this.seriesB[TOTAL_MONTHS];
      const bestBalance = Math.max(endA.balance, endB.balance);
      const targetRatio = Math.min(1.5, bestBalance / Math.max(1, this.targetWealth));
      const interestRatioA = endA.principal > 0 ? endA.interest / endA.principal : 0;
      this.score = Math.round(
        targetRatio * 600 + Math.min(300, interestRatioA * 75) + this.shocksResolvedCount * 150
      );
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        saveState("ctv_best_score", this.bestScore).catch(() => {
        });
      }
      const grade = this.score >= 880 ? "S" : this.score >= 700 ? "A" : this.score >= 520 ? "B" : "C";
      const winner = endA.balance >= endB.balance ? "Vault A (Early Saver) Dominates!" : "Vault B (Late High-Earner) Leads!";
      this.el.summaryWinner.textContent = winner;
      this.el.summaryGrade.textContent = grade;
      const multA = endA.principal > 0 ? (endA.balance / endA.principal).toFixed(2) : "0.00";
      const multB = endB.principal > 0 ? (endB.balance / endB.principal).toFixed(2) : "0.00";
      this.el.summaryGrid.innerHTML = `
      <div class="sum-box cyan">
        <h3>Vault A \xB7 ${this.vaultA.subtitle}</h3>
        <div class="sum-total">${formatCurrency(endA.balance)}</div>
        <div class="sum-meta">
          Deposited: ${formatCurrency(endA.principal)}<br/>
          Compound Interest: <strong>${formatCurrency(endA.interest)}</strong><br/>
          Wealth Multiplier: <strong>${multA}\xD7</strong> \xB7 Rule of 72: ${ruleOf72(this.vaultA.apy).toFixed(1)}y
        </div>
      </div>
      <div class="sum-box amber">
        <h3>Vault B \xB7 ${this.vaultB.subtitle}</h3>
        <div class="sum-total">${formatCurrency(endB.balance)}</div>
        <div class="sum-meta">
          Deposited: ${formatCurrency(endB.principal)}<br/>
          Compound Interest: <strong>${formatCurrency(endB.interest)}</strong><br/>
          Wealth Multiplier: <strong>${multB}\xD7</strong> \xB7 Rule of 72: ${ruleOf72(this.vaultB.apy).toFixed(1)}y
        </div>
      </div>
    `;
      const pctInterestA = endA.balance > 0 ? Math.round(endA.interest / endA.balance * 100) : 0;
      const hitTarget = bestBalance >= this.targetWealth;
      this.el.summaryInsight.textContent = hitTarget ? `Target ${formatCurrency(this.targetWealth, true)} achieved! Strategist Score: ${this.score} (Best: ${this.bestScore}). ${pctInterestA}% of Vault A's final wealth came purely from compound interest!` : `Score: ${this.score}. Final vault reached ${formatCurrency(bestBalance, true)} vs. ${formatCurrency(this.targetWealth, true)} target. Try starting earlier or raising APY / monthly deposits!`;
      this.captureSnapshot(
        "40-Year Final Audit",
        "FINAL",
        "emerald",
        `A: ${formatCurrency(endA.balance, true)} (${multA}\xD7) vs B: ${formatCurrency(endB.balance, true)} (${multB}\xD7)`
      );
      this.el.summaryOverlay.classList.remove("hidden");
    }
    sim(dt) {
      const safeDt = Math.max(0, Math.min(0.25, dt));
      this.elapsedTime += safeDt;
      this.chart.updateEffects(safeDt);
      if (this.screen === "title") {
        this.currentMonth = 180 + Math.sin(this.elapsedTime * 0.45) * 140 + 140;
        this.renderFrame();
        return;
      }
      if (this.playing && !this.activeShock) {
        const speed = SPEED_OPTIONS[this.speedIdx];
        const prevM = Math.floor(this.currentMonth);
        this.currentMonth = Math.min(
          TOTAL_MONTHS,
          this.currentMonth + MONTHS_PER_SECOND_BASE * speed * safeDt
        );
        const nextM = Math.floor(this.currentMonth);
        if (nextM > prevM) {
          if (this.rateShocksEnabled) {
            for (const shock of this.shocks) {
              const shockM = shock.year * 12;
              if (!shock.triggered && prevM < shockM && nextM >= shockM) {
                this.currentMonth = shockM;
                this.triggerRateShock(shock);
                break;
              }
            }
          }
          for (const ms of this.milestones) {
            if (ms.type !== "rate_shock" && !this.firedMilestoneIds.has(ms.id) && ms.month <= nextM) {
              this.firedMilestoneIds.add(ms.id);
              const isMajor = ms.type === "vault_crossover" || ms.type === "interest_crossover";
              this.playSfx(isMajor ? "crossover" : "milestone", isMajor ? 0.65 : 0.45);
              this.chart.spawnMilestoneBurst(
                ms.month,
                ms.value,
                ms.color,
                ms.shortLabel,
                isMajor ? 34 : 20
              );
              if (isMajor || ms.id === "double_A_1" || ms.id === "double_B_1") {
                this.captureSnapshot(
                  ms.label,
                  ms.shortLabel,
                  ms.type === "vault_crossover" || ms.type === "interest_crossover" ? "emerald" : ms.vaultId === "A" ? "cyan" : "amber",
                  ms.detail
                );
              }
            }
          }
          this.updateTelemetryUI();
          if (this.currentMonth >= TOTAL_MONTHS && !this.activeShock) {
            this.finish40Years();
          }
        }
      }
      this.pollGamepad();
      this.renderFrame();
    }
    renderFrame() {
      this.chart.render({
        seriesA: this.seriesA,
        seriesB: this.seriesB,
        configA: this.vaultA,
        configB: this.vaultB,
        currentMonth: this.currentMonth,
        milestones: this.milestones,
        shocks: this.shocks,
        showSimple: this.showSimple,
        showPrincipal: this.showPrincipal,
        rateShocksEnabled: this.rateShocksEnabled,
        targetWealth: this.targetWealth,
        highlightYear: this.highlightYear,
        hoverMonth: this.hoverMonth,
        time: this.elapsedTime
      });
    }
    loop = (ts) => {
      const dt = Math.min(0.05, Math.max(1e-3, (ts - this.lastTs) / 1e3));
      this.lastTs = ts;
      this.sim(dt);
      this.rafId = requestAnimationFrame(this.loop);
    };
    pollGamepad() {
      if (!navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      const gp = pads?.[0];
      if (!gp) return;
      const aPressed = Boolean(gp.buttons[0]?.pressed);
      if (aPressed && !this.prevGamepadPlay) {
        if (this.screen === "title") this.startGame();
        else this.togglePlay();
      }
      this.prevGamepadPlay = aPressed;
      const axisX = gp.axes[0] ?? 0;
      if (Math.abs(axisX) > 0.35 && this.screen === "playing") {
        this.playing = false;
        this.currentMonth = Math.max(
          0,
          Math.min(TOTAL_MONTHS, this.currentMonth + axisX * 4)
        );
        this.updateTelemetryUI();
        this.updatePlayButton();
      }
    }
    togglePlay() {
      this.unlockAudio();
      this.playSfx("click", 0.4);
      if (this.activeShock) {
        this.resolveActiveShock();
        return;
      }
      if (this.currentMonth >= TOTAL_MONTHS) {
        this.screen = "playing";
        this.resetSimulation(true);
        return;
      }
      this.screen = "playing";
      this.el.summaryOverlay.classList.add("hidden");
      this.playing = !this.playing;
      this.updatePlayButton();
    }
    resolveActiveShock() {
      if (!this.activeShock) return;
      this.activeShock.resolved = true;
      this.activeShock = null;
      this.shocksResolvedCount += 1;
      this.el.shockBanner.classList.add("hidden");
      this.playing = true;
      this.playSfx("milestone", 0.55);
      this.updatePlayButton();
    }
    showTooltip(month, canvasX, canvasY) {
      const ptA = this.seriesA[month];
      const ptB = this.seriesB[month];
      const simpleHtml = this.showSimple ? `<div class="tt-sub">Simple A: ${formatCurrency(ptA.simpleBalance, true)} \xB7 B: ${formatCurrency(ptB.simpleBalance, true)}</div>` : "";
      this.el.tooltip.innerHTML = `
      <div class="tt-head">
        <span>Year ${ptA.year.toFixed(1)}</span>
        <span>Age ${Math.floor(ptA.age)}</span>
      </div>
      <div class="tt-row cyan">
        <span>Vault A Total</span>
        <strong>${formatCurrency(ptA.balance)}</strong>
      </div>
      <div class="tt-sub">Prin ${formatCurrency(ptA.principal, true)} \xB7 Int +${formatCurrency(ptA.interest, true)}</div>
      <div class="tt-row amber">
        <span>Vault B Total</span>
        <strong>${formatCurrency(ptB.balance)}</strong>
      </div>
      <div class="tt-sub">Prin ${formatCurrency(ptB.principal, true)} \xB7 Int +${formatCurrency(ptB.interest, true)}</div>
      ${simpleHtml}
    `;
      this.el.tooltip.classList.remove("hidden");
      const frameRect = this.el.chartFrame.getBoundingClientRect();
      const ttW = this.el.tooltip.offsetWidth || 200;
      const ttH = this.el.tooltip.offsetHeight || 110;
      let left = canvasX + 14;
      if (left + ttW > frameRect.width - 8) left = canvasX - ttW - 14;
      left = Math.max(8, left);
      let top = canvasY - ttH / 2;
      top = Math.max(8, Math.min(frameRect.height - ttH - 8, top));
      this.el.tooltip.style.left = `${left}px`;
      this.el.tooltip.style.top = `${top}px`;
    }
    bindEvents() {
      window.addEventListener("resize", () => {
        this.chart.resize();
        this.renderFrame();
      });
      this.el.btnStartGame.addEventListener("click", () => this.startGame());
      this.el.btnMute.addEventListener("click", () => {
        this.unlockAudio();
        this.audio.toggleMute();
        this.updateMuteIcon();
        if (!this.audio.isMuted() && this.audioReady) {
          this.audio.playBgm("bgm", { loop: true, volume: 0.24, fadeMs: 300 });
        }
      });
      this.el.btnReset.addEventListener("click", () => {
        this.unlockAudio();
        this.playSfx("click", 0.4);
        this.screen = "playing";
        this.resetSimulation(false);
      });
      this.el.btnPlay.addEventListener("click", () => this.togglePlay());
      this.el.btnSpeed.addEventListener("click", () => {
        this.unlockAudio();
        this.playSfx("click", 0.35);
        this.speedIdx = (this.speedIdx + 1) % SPEED_OPTIONS.length;
        this.el.btnSpeed.textContent = `${SPEED_OPTIONS[this.speedIdx]}\xD7`;
      });
      this.el.scrubber.addEventListener("input", () => {
        this.unlockAudio();
        this.playing = false;
        this.screen = "playing";
        this.el.summaryOverlay.classList.add("hidden");
        this.currentMonth = Number(this.el.scrubber.value);
        this.highlightYear = null;
        this.updateTelemetryUI();
        this.updatePlayButton();
      });
      this.el.togglePrincipal.addEventListener("click", () => {
        this.unlockAudio();
        this.playSfx("click", 0.35);
        this.showPrincipal = !this.showPrincipal;
        this.syncToggleButtons();
      });
      this.el.toggleSimple.addEventListener("click", () => {
        this.unlockAudio();
        this.playSfx("click", 0.35);
        this.showSimple = !this.showSimple;
        this.syncToggleButtons();
      });
      this.el.toggleShocks.addEventListener("click", () => {
        this.unlockAudio();
        this.playSfx("click", 0.35);
        this.rateShocksEnabled = !this.rateShocksEnabled;
        this.shocks = createDefaultShocks();
        this.activeShock = null;
        this.el.shockBanner.classList.add("hidden");
        this.recomputeSeries();
        this.syncToggleButtons();
        this.updateTelemetryUI();
      });
      this.el.btnSnapshot.addEventListener("click", () => {
        this.unlockAudio();
        this.playSfx("snapshot", 0.5);
        this.captureSnapshot();
      });
      this.el.btnShockResume.addEventListener("click", () => {
        this.unlockAudio();
        this.resolveActiveShock();
      });
      this.el.tabA.addEventListener("click", () => {
        this.unlockAudio();
        this.playSfx("click", 0.3);
        this.activeTab = "A";
        this.syncControlsFromVault();
      });
      this.el.tabB.addEventListener("click", () => {
        this.unlockAudio();
        this.playSfx("click", 0.3);
        this.activeTab = "B";
        this.syncControlsFromVault();
      });
      const onParamChange = () => {
        this.unlockAudio();
        const v = this.getActiveVault();
        v.monthlyDeposit = Number(this.el.sliderDeposit.value);
        v.apy = Number(this.el.sliderApy.value);
        v.startAge = Number(this.el.sliderStartAge.value);
        this.recomputeSeries();
        this.syncControlsFromVault();
        this.updateTelemetryUI();
      };
      this.el.sliderDeposit.addEventListener("input", onParamChange);
      this.el.sliderApy.addEventListener("input", onParamChange);
      this.el.sliderStartAge.addEventListener("input", onParamChange);
      this.el.freqGrid.addEventListener("click", (e) => {
        const btn = e.target.closest(".freq-btn");
        if (!btn || !btn.dataset.freq) return;
        this.unlockAudio();
        this.playSfx("click", 0.35);
        const v = this.getActiveVault();
        v.frequency = btn.dataset.freq;
        this.recomputeSeries();
        this.syncControlsFromVault();
        this.updateTelemetryUI();
      });
      this.el.btnSummaryInspect.addEventListener("click", () => {
        this.playSfx("click", 0.4);
        this.screen = "playing";
        this.el.summaryOverlay.classList.add("hidden");
      });
      this.el.btnSummaryShock.addEventListener("click", () => {
        this.playSfx("click", 0.45);
        this.screen = "playing";
        this.selectPreset("shock");
      });
      this.el.btnSummaryReplay.addEventListener("click", () => {
        this.playSfx("click", 0.45);
        this.screen = "playing";
        this.resetSimulation(true);
      });
      const handlePointer = (clientX, clientY) => {
        if (this.screen === "title") return;
        const hover = this.chart.getHoverFromClient(clientX, clientY);
        if (!hover) {
          this.hoverMonth = null;
          this.el.tooltip.classList.add("hidden");
          return;
        }
        this.hoverMonth = hover.month;
        this.showTooltip(hover.month, hover.canvasX, hover.canvasY);
      };
      this.el.canvas.addEventListener("pointermove", (e) => {
        handlePointer(e.clientX, e.clientY);
      });
      this.el.canvas.addEventListener("pointerdown", (e) => {
        this.unlockAudio();
        handlePointer(e.clientX, e.clientY);
      });
      this.el.canvas.addEventListener("pointerleave", () => {
        this.hoverMonth = null;
        this.el.tooltip.classList.add("hidden");
      });
      window.addEventListener("keydown", (e) => {
        if (e.target instanceof HTMLInputElement) return;
        if (e.code === "Space") {
          e.preventDefault();
          if (this.screen === "title") this.startGame();
          else this.togglePlay();
        } else if (e.code === "Enter" && this.screen === "title") {
          e.preventDefault();
          this.startGame();
        } else if (e.key === "r" || e.key === "R") {
          if (this.screen !== "title") this.resetSimulation(false);
        } else if (e.key === "s" || e.key === "S") {
          if (this.screen === "playing") {
            this.playSfx("snapshot", 0.5);
            this.captureSnapshot();
          }
        } else if (e.key === "m" || e.key === "M") {
          this.unlockAudio();
          this.audio.toggleMute();
          this.updateMuteIcon();
        } else if (e.key === "ArrowRight" && this.screen === "playing") {
          this.playing = false;
          this.currentMonth = Math.min(TOTAL_MONTHS, this.currentMonth + 12);
          this.updateTelemetryUI();
          this.updatePlayButton();
        } else if (e.key === "ArrowLeft" && this.screen === "playing") {
          this.playing = false;
          this.currentMonth = Math.max(0, this.currentMonth - 12);
          this.updateTelemetryUI();
          this.updatePlayButton();
        } else if (["1", "2", "3", "4"].includes(e.key) && this.screen !== "title") {
          const idx = Number(e.key) - 1;
          if (PRESETS[idx]) this.selectPreset(PRESETS[idx].id);
        }
      });
    }
    getStateSnapshot() {
      const m = Math.max(0, Math.min(TOTAL_MONTHS, Math.floor(this.currentMonth)));
      const ptA = this.seriesA[m];
      const ptB = this.seriesB[m];
      return {
        screen: this.screen,
        score: this.score,
        lives: Math.max(0, 2 - this.shocks.filter((s) => s.triggered && !s.resolved).length),
        player: {
          vaultA: { ...this.vaultA },
          vaultB: { ...this.vaultB },
          currentYear: ptA.year,
          targetWealth: this.targetWealth
        },
        playing: this.playing,
        speed: SPEED_OPTIONS[this.speedIdx],
        currentMonth: m,
        currentYear: Number(ptA.year.toFixed(2)),
        presetId: this.presetId,
        showSimple: this.showSimple,
        showPrincipal: this.showPrincipal,
        rateShocksEnabled: this.rateShocksEnabled,
        activeShock: this.activeShock ? { ...this.activeShock } : null,
        snapshotCount: this.snapshots.length,
        vaultABalance: Math.round(ptA.balance),
        vaultBBalance: Math.round(ptB.balance)
      };
    }
    exposeWindowHandle() {
      const app = this;
      const handle = {
        get state() {
          return app.getStateSnapshot();
        },
        sim(seconds) {
          const steps = Math.max(1, Math.ceil(seconds / 0.05));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            app.sim(dt);
          }
        },
        pause() {
          app.playing = false;
          app.updatePlayButton();
        },
        resume() {
          if (app.screen === "title") app.startGame();
          else {
            app.playing = true;
            app.updatePlayButton();
          }
        },
        start() {
          app.startGame();
        },
        reset() {
          app.resetSimulation(false);
        },
        selectPreset(id) {
          app.selectPreset(id);
        },
        captureSnapshot() {
          app.captureSnapshot();
        }
      };
      window.game = handle;
    }
    dispose() {
      cancelAnimationFrame(this.rafId);
      this.audio.dispose();
    }
  };
  window.addEventListener("DOMContentLoaded", () => {
    new CompoundTimeVaultApp();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9maW5hbmNlLnRzIiwgIi4uL3NyYy9jaGFydFJlbmRlcmVyLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHR5cGUge1xuICBDb21wb3VuZGluZ0ZyZXF1ZW5jeSxcbiAgTWlsZXN0b25lRXZlbnQsXG4gIE1vbnRoUG9pbnQsXG4gIFByZXNldFNjZW5hcmlvLFxuICBSYXRlU2hvY2tFdmVudCxcbiAgVmF1bHRDb25maWcsXG59IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgQkFTRV9BR0UgPSAyMjtcbmV4cG9ydCBjb25zdCBUT1RBTF9ZRUFSUyA9IDQwO1xuZXhwb3J0IGNvbnN0IFRPVEFMX01PTlRIUyA9IFRPVEFMX1lFQVJTICogMTI7XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX1ZBVUxUX0E6IFZhdWx0Q29uZmlnID0ge1xuICBpZDogJ0EnLFxuICBuYW1lOiAnVmF1bHQgQScsXG4gIHN1YnRpdGxlOiAnRWFybHkgU2F2ZXInLFxuICBtb250aGx5RGVwb3NpdDogMjUwLFxuICBhcHk6IDguMCxcbiAgZnJlcXVlbmN5OiAnbW9udGhseScsXG4gIHN0YXJ0QWdlOiAyMixcbiAgY29sb3I6ICcjMjJkM2VlJyxcbiAgZ2xvd0NvbG9yOiAncmdiYSgzNCwgMjExLCAyMzgsIDAuNTUpJyxcbn07XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX1ZBVUxUX0I6IFZhdWx0Q29uZmlnID0ge1xuICBpZDogJ0InLFxuICBuYW1lOiAnVmF1bHQgQicsXG4gIHN1YnRpdGxlOiAnTGF0ZSBIaWdoLUVhcm5lcicsXG4gIG1vbnRobHlEZXBvc2l0OiA1NTAsXG4gIGFweTogOC4wLFxuICBmcmVxdWVuY3k6ICdtb250aGx5JyxcbiAgc3RhcnRBZ2U6IDMyLFxuICBjb2xvcjogJyNmNTllMGInLFxuICBnbG93Q29sb3I6ICdyZ2JhKDI0NSwgMTU4LCAxMSwgMC41NSknLFxufTtcblxuZXhwb3J0IGNvbnN0IFBSRVNFVFM6IFByZXNldFNjZW5hcmlvW10gPSBbXG4gIHtcbiAgICBpZDogJ2NsYXNzaWMnLFxuICAgIGxhYmVsOiAnRWFybHkgdnMuIExhdGUnLFxuICAgIHNob3J0TGFiZWw6ICdFYXJseSB2cyBMYXRlJyxcbiAgICBkZXNjcmlwdGlvbjpcbiAgICAgICdWYXVsdCBBIGludmVzdHMgJDI1MC9tbyBzdGFydGluZyBhdCBBZ2UgMjIuIFZhdWx0IEIgaW52ZXN0cyAkNTUwL21vIHN0YXJ0aW5nIDEwIHllYXJzIGxhdGVyIGF0IEFnZSAzMi4nLFxuICAgIHZhdWx0QToge1xuICAgICAgbW9udGhseURlcG9zaXQ6IDI1MCxcbiAgICAgIGFweTogOC4wLFxuICAgICAgZnJlcXVlbmN5OiAnbW9udGhseScsXG4gICAgICBzdGFydEFnZTogMjIsXG4gICAgfSxcbiAgICB2YXVsdEI6IHtcbiAgICAgIG1vbnRobHlEZXBvc2l0OiA1NTAsXG4gICAgICBhcHk6IDguMCxcbiAgICAgIGZyZXF1ZW5jeTogJ21vbnRobHknLFxuICAgICAgc3RhcnRBZ2U6IDMyLFxuICAgIH0sXG4gICAgc2hvd1NpbXBsZTogZmFsc2UsXG4gICAgc2hvd1ByaW5jaXBhbDogdHJ1ZSxcbiAgICByYXRlU2hvY2tzRW5hYmxlZDogZmFsc2UsXG4gICAgdGFyZ2V0V2VhbHRoOiA3NTAwMDAsXG4gIH0sXG4gIHtcbiAgICBpZDogJ3Nob2NrJyxcbiAgICBsYWJlbDogJ1JhdGUgRHJvcCBTaG9jaycsXG4gICAgc2hvcnRMYWJlbDogJ1JhdGUgU2hvY2snLFxuICAgIGRlc2NyaXB0aW9uOlxuICAgICAgJ1N1ZGRlbiBBUFkgZHJvcHMgc3RyaWtlIGF0IFllYXIgMTQgYW5kIFllYXIgMjYuIFJlY2FsaWJyYXRlIGRlcG9zaXRzIG1pZC1yYWNlIHRvIGhpdCB0aGUgJDgwMEsgdGFyZ2V0LicsXG4gICAgdmF1bHRBOiB7XG4gICAgICBtb250aGx5RGVwb3NpdDogMzAwLFxuICAgICAgYXB5OiA5LjAsXG4gICAgICBmcmVxdWVuY3k6ICdtb250aGx5JyxcbiAgICAgIHN0YXJ0QWdlOiAyMixcbiAgICB9LFxuICAgIHZhdWx0Qjoge1xuICAgICAgbW9udGhseURlcG9zaXQ6IDYwMCxcbiAgICAgIGFweTogOS4wLFxuICAgICAgZnJlcXVlbmN5OiAnbW9udGhseScsXG4gICAgICBzdGFydEFnZTogMzIsXG4gICAgfSxcbiAgICBzaG93U2ltcGxlOiBmYWxzZSxcbiAgICBzaG93UHJpbmNpcGFsOiB0cnVlLFxuICAgIHJhdGVTaG9ja3NFbmFibGVkOiB0cnVlLFxuICAgIHRhcmdldFdlYWx0aDogODAwMDAwLFxuICB9LFxuICB7XG4gICAgaWQ6ICdzaW1wbGVfdnNfY29tcG91bmQnLFxuICAgIGxhYmVsOiAnU2ltcGxlIHZzLiBDb21wb3VuZCcsXG4gICAgc2hvcnRMYWJlbDogJ1NpbXBsZSB2cyBDb21wJyxcbiAgICBkZXNjcmlwdGlvbjpcbiAgICAgICdDb21wYXJlIGV4cG9uZW50aWFsIGNvbXBvdW5kIGN1cnZlcyBkaXJlY3RseSBhZ2FpbnN0IGxpbmVhciBzaW1wbGUtaW50ZXJlc3QgdHJhamVjdG9yaWVzIG92ZXIgNDAgeWVhcnMuJyxcbiAgICB2YXVsdEE6IHtcbiAgICAgIG1vbnRobHlEZXBvc2l0OiAyNTAsXG4gICAgICBhcHk6IDkuMCxcbiAgICAgIGZyZXF1ZW5jeTogJ21vbnRobHknLFxuICAgICAgc3RhcnRBZ2U6IDIyLFxuICAgIH0sXG4gICAgdmF1bHRCOiB7XG4gICAgICBtb250aGx5RGVwb3NpdDogMjUwLFxuICAgICAgYXB5OiA2LjAsXG4gICAgICBmcmVxdWVuY3k6ICdtb250aGx5JyxcbiAgICAgIHN0YXJ0QWdlOiAyMixcbiAgICB9LFxuICAgIHNob3dTaW1wbGU6IHRydWUsXG4gICAgc2hvd1ByaW5jaXBhbDogdHJ1ZSxcbiAgICByYXRlU2hvY2tzRW5hYmxlZDogZmFsc2UsXG4gICAgdGFyZ2V0V2VhbHRoOiA5MDAwMDAsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2ZyZXF1ZW5jeScsXG4gICAgbGFiZWw6ICdEYWlseSB2cy4gQW5udWFsJyxcbiAgICBzaG9ydExhYmVsOiAnRGFpbHkgdnMgQW5udWFsJyxcbiAgICBkZXNjcmlwdGlvbjpcbiAgICAgICdJZGVudGljYWwgJDQwMC9tbyBkZXBvc2l0cyBhbmQgMTAlIEFQWSwgYnV0IFZhdWx0IEEgY29tcG91bmRzIGRhaWx5IHdoaWxlIFZhdWx0IEIgY29tcG91bmRzIGFubnVhbGx5LicsXG4gICAgdmF1bHRBOiB7XG4gICAgICBtb250aGx5RGVwb3NpdDogNDAwLFxuICAgICAgYXB5OiAxMC4wLFxuICAgICAgZnJlcXVlbmN5OiAnZGFpbHknLFxuICAgICAgc3RhcnRBZ2U6IDIyLFxuICAgIH0sXG4gICAgdmF1bHRCOiB7XG4gICAgICBtb250aGx5RGVwb3NpdDogNDAwLFxuICAgICAgYXB5OiAxMC4wLFxuICAgICAgZnJlcXVlbmN5OiAnYW5udWFsJyxcbiAgICAgIHN0YXJ0QWdlOiAyMixcbiAgICB9LFxuICAgIHNob3dTaW1wbGU6IGZhbHNlLFxuICAgIHNob3dQcmluY2lwYWw6IGZhbHNlLFxuICAgIHJhdGVTaG9ja3NFbmFibGVkOiBmYWxzZSxcbiAgICB0YXJnZXRXZWFsdGg6IDE4MDAwMDAsXG4gIH0sXG5dO1xuXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlRGVmYXVsdFNob2NrcygpOiBSYXRlU2hvY2tFdmVudFtdIHtcbiAgcmV0dXJuIFtcbiAgICB7XG4gICAgICBpZDogJ3Nob2NrXzE0JyxcbiAgICAgIHllYXI6IDE0LFxuICAgICAgZGVsdGFBcHk6IC0yLjUsXG4gICAgICBoZWFkbGluZTogJ01BUktFVCBSQVRFIFNIT0NLICgtMi41JSBBUFkpJyxcbiAgICAgIGRlc2NyaXB0aW9uOlxuICAgICAgICAnQ2VudHJhbCBiYW5rIHJhdGUgY3V0IGxvd2VyZWQgbWFya2V0IHlpZWxkcyBieSAyLjUlLiBCb29zdCB5b3VyIG1vbnRobHkgZGVwb3NpdCBvciBzd2l0Y2ggdG8gRGFpbHkgY29tcG91bmRpbmcgdG8gcHJvdGVjdCB5b3VyIDQwLXllYXIgdGFyZ2V0IScsXG4gICAgICB0cmlnZ2VyZWQ6IGZhbHNlLFxuICAgICAgcmVzb2x2ZWQ6IGZhbHNlLFxuICAgIH0sXG4gICAge1xuICAgICAgaWQ6ICdzaG9ja18yNicsXG4gICAgICB5ZWFyOiAyNixcbiAgICAgIGRlbHRhQXB5OiAtMS41LFxuICAgICAgaGVhZGxpbmU6ICdMQVRFLUNZQ0xFIFlJRUxEIERST1AgKC0xLjUlIEFQWSknLFxuICAgICAgZGVzY3JpcHRpb246XG4gICAgICAgICdBIHNlY29uZCB5aWVsZCBjb21wcmVzc2lvbiBjdXQgYW5vdGhlciAxLjUlIG9mZiBBUFkuIE5vdGljZSBob3cgZWFybHkgY29tcG91bmRpbmcgY3VzaGlvbnMgdGhlIGJsb3cgY29tcGFyZWQgdG8gbGF0ZSBjb250cmlidXRpb25zLicsXG4gICAgICB0cmlnZ2VyZWQ6IGZhbHNlLFxuICAgICAgcmVzb2x2ZWQ6IGZhbHNlLFxuICAgIH0sXG4gIF07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBydWxlT2Y3MihhcHk6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiA3MiAvIE1hdGgubWF4KDAuNSwgYXB5KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGZyZXF1ZW5jeUxhYmVsKGZyZXE6IENvbXBvdW5kaW5nRnJlcXVlbmN5KTogc3RyaW5nIHtcbiAgc3dpdGNoIChmcmVxKSB7XG4gICAgY2FzZSAnYW5udWFsJzpcbiAgICAgIHJldHVybiAnQW5udWFsICgxXHUwMEQ3KSc7XG4gICAgY2FzZSAncXVhcnRlcmx5JzpcbiAgICAgIHJldHVybiAnUXVhcnRlcmx5ICg0XHUwMEQ3KSc7XG4gICAgY2FzZSAnbW9udGhseSc6XG4gICAgICByZXR1cm4gJ01vbnRobHkgKDEyXHUwMEQ3KSc7XG4gICAgY2FzZSAnZGFpbHknOlxuICAgICAgcmV0dXJuICdEYWlseSAoMzY1XHUwMEQ3KSc7XG4gIH1cbn1cblxuZnVuY3Rpb24gZ2V0RWZmZWN0aXZlQXB5QXRNb250aChcbiAgYmFzZUFweTogbnVtYmVyLFxuICBtb250aDogbnVtYmVyLFxuICBzaG9ja3M6IFJhdGVTaG9ja0V2ZW50W10sXG4gIHNob2Nrc0VuYWJsZWQ6IGJvb2xlYW5cbik6IG51bWJlciB7XG4gIGlmICghc2hvY2tzRW5hYmxlZCkgcmV0dXJuIGJhc2VBcHk7XG4gIGxldCBhcHkgPSBiYXNlQXB5O1xuICBmb3IgKGNvbnN0IHMgb2Ygc2hvY2tzKSB7XG4gICAgaWYgKG1vbnRoID49IHMueWVhciAqIDEyKSB7XG4gICAgICBhcHkgKz0gcy5kZWx0YUFweTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIE1hdGgubWF4KDEuMCwgTWF0aC5taW4oMTUuMCwgYXB5KSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlVmF1bHRTZXJpZXMoXG4gIGNvbmZpZzogVmF1bHRDb25maWcsXG4gIHNob2NrczogUmF0ZVNob2NrRXZlbnRbXSxcbiAgc2hvY2tzRW5hYmxlZDogYm9vbGVhblxuKTogTW9udGhQb2ludFtdIHtcbiAgY29uc3QgcG9pbnRzOiBNb250aFBvaW50W10gPSBbXTtcbiAgY29uc3Qgc3RhcnRNb250aCA9IE1hdGgubWF4KDAsIE1hdGgucm91bmQoKGNvbmZpZy5zdGFydEFnZSAtIEJBU0VfQUdFKSAqIDEyKSk7XG5cbiAgbGV0IGJhbGFuY2UgPSAwO1xuICBsZXQgcHJpbmNpcGFsID0gMDtcbiAgbGV0IHNpbXBsZUludGVyZXN0QWNjdW0gPSAwO1xuICBsZXQgcGVuZGluZ1BlcmlvZEludGVyZXN0ID0gMDtcblxuICBmb3IgKGxldCBtID0gMDsgbSA8PSBUT1RBTF9NT05USFM7IG0rKykge1xuICAgIGNvbnN0IHllYXIgPSBtIC8gMTI7XG4gICAgY29uc3QgYWdlID0gQkFTRV9BR0UgKyB5ZWFyO1xuICAgIGNvbnN0IGVmZmVjdGl2ZUFweSA9IGdldEVmZmVjdGl2ZUFweUF0TW9udGgoXG4gICAgICBjb25maWcuYXB5LFxuICAgICAgbSxcbiAgICAgIHNob2NrcyxcbiAgICAgIHNob2Nrc0VuYWJsZWRcbiAgICApO1xuICAgIGNvbnN0IHIgPSBlZmZlY3RpdmVBcHkgLyAxMDA7XG5cbiAgICBpZiAobSA+IDAgJiYgbSA+IHN0YXJ0TW9udGgpIHtcbiAgICAgIC8vIE1vbnRobHkgZGVwb3NpdCBhdCBzdGFydCBvZiBlYWNoIGFjdGl2ZSBtb250aFxuICAgICAgY29uc3QgZGVwID0gY29uZmlnLm1vbnRobHlEZXBvc2l0O1xuICAgICAgcHJpbmNpcGFsICs9IGRlcDtcbiAgICAgIGJhbGFuY2UgKz0gZGVwO1xuXG4gICAgICAvLyBTaW1wbGUgaW50ZXJlc3QgYWNjcnVlcyBsaW5lYXJseSBvbiBwcmluY2lwYWwgb25seVxuICAgICAgc2ltcGxlSW50ZXJlc3RBY2N1bSArPSBwcmluY2lwYWwgKiAociAvIDEyKTtcblxuICAgICAgLy8gQ29tcG91bmQgaW50ZXJlc3QgYmFzZWQgb24gc2VsZWN0ZWQgY29tcG91bmRpbmcgZnJlcXVlbmN5XG4gICAgICBpZiAoY29uZmlnLmZyZXF1ZW5jeSA9PT0gJ2RhaWx5Jykge1xuICAgICAgICBjb25zdCBtb250aGx5RmFjdG9yID0gTWF0aC5wb3coMSArIHIgLyAzNjUsIDM2NSAvIDEyKSAtIDE7XG4gICAgICAgIGJhbGFuY2UgKz0gYmFsYW5jZSAqIG1vbnRobHlGYWN0b3I7XG4gICAgICB9IGVsc2UgaWYgKGNvbmZpZy5mcmVxdWVuY3kgPT09ICdtb250aGx5Jykge1xuICAgICAgICBiYWxhbmNlICs9IGJhbGFuY2UgKiAociAvIDEyKTtcbiAgICAgIH0gZWxzZSBpZiAoY29uZmlnLmZyZXF1ZW5jeSA9PT0gJ3F1YXJ0ZXJseScpIHtcbiAgICAgICAgcGVuZGluZ1BlcmlvZEludGVyZXN0ICs9IGJhbGFuY2UgKiAociAvIDEyKTtcbiAgICAgICAgaWYgKChtIC0gc3RhcnRNb250aCkgJSAzID09PSAwKSB7XG4gICAgICAgICAgYmFsYW5jZSArPSBwZW5kaW5nUGVyaW9kSW50ZXJlc3Q7XG4gICAgICAgICAgcGVuZGluZ1BlcmlvZEludGVyZXN0ID0gMDtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gQW5udWFsIGNvbXBvdW5kaW5nXG4gICAgICAgIHBlbmRpbmdQZXJpb2RJbnRlcmVzdCArPSBiYWxhbmNlICogKHIgLyAxMik7XG4gICAgICAgIGlmICgobSAtIHN0YXJ0TW9udGgpICUgMTIgPT09IDApIHtcbiAgICAgICAgICBiYWxhbmNlICs9IHBlbmRpbmdQZXJpb2RJbnRlcmVzdDtcbiAgICAgICAgICBwZW5kaW5nUGVyaW9kSW50ZXJlc3QgPSAwO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgZGlzcGxheUJhbGFuY2UgPSBiYWxhbmNlICsgcGVuZGluZ1BlcmlvZEludGVyZXN0O1xuICAgIGNvbnN0IGludGVyZXN0ID0gTWF0aC5tYXgoMCwgZGlzcGxheUJhbGFuY2UgLSBwcmluY2lwYWwpO1xuICAgIGNvbnN0IHNpbXBsZUJhbGFuY2UgPSBwcmluY2lwYWwgKyBzaW1wbGVJbnRlcmVzdEFjY3VtO1xuXG4gICAgcG9pbnRzLnB1c2goe1xuICAgICAgbW9udGg6IG0sXG4gICAgICB5ZWFyLFxuICAgICAgYWdlLFxuICAgICAgYmFsYW5jZTogZGlzcGxheUJhbGFuY2UsXG4gICAgICBwcmluY2lwYWwsXG4gICAgICBpbnRlcmVzdCxcbiAgICAgIHNpbXBsZUJhbGFuY2UsXG4gICAgICBlZmZlY3RpdmVBcHksXG4gICAgfSk7XG4gIH1cblxuICByZXR1cm4gcG9pbnRzO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZGV0ZWN0TWlsZXN0b25lcyhcbiAgc2VyaWVzQTogTW9udGhQb2ludFtdLFxuICBzZXJpZXNCOiBNb250aFBvaW50W10sXG4gIGNvbmZpZ0E6IFZhdWx0Q29uZmlnLFxuICBjb25maWdCOiBWYXVsdENvbmZpZyxcbiAgc2hvY2tzOiBSYXRlU2hvY2tFdmVudFtdLFxuICBzaG9ja3NFbmFibGVkOiBib29sZWFuXG4pOiBNaWxlc3RvbmVFdmVudFtdIHtcbiAgY29uc3QgZXZlbnRzOiBNaWxlc3RvbmVFdmVudFtdID0gW107XG5cbiAgLy8gMS4gUnVsZS1vZi03MiBkb3VibGluZyBtaWxlc3RvbmVzIGZvciBlYWNoIHZhdWx0XG4gIGNvbnN0IGFkZERvdWJsaW5ncyA9IChzZXJpZXM6IE1vbnRoUG9pbnRbXSwgY2ZnOiBWYXVsdENvbmZpZykgPT4ge1xuICAgIGNvbnN0IHN0YXJ0WWVhciA9IE1hdGgubWF4KDAsIGNmZy5zdGFydEFnZSAtIEJBU0VfQUdFKTtcbiAgICBjb25zdCBkb3VibGVZZWFycyA9IHJ1bGVPZjcyKGNmZy5hcHkpO1xuICAgIGZvciAobGV0IGsgPSAxOyBrIDw9IDQ7IGsrKykge1xuICAgICAgY29uc3QgdGFyZ2V0WWVhciA9IHN0YXJ0WWVhciArIGRvdWJsZVllYXJzICogaztcbiAgICAgIGNvbnN0IG1vbnRoID0gTWF0aC5yb3VuZCh0YXJnZXRZZWFyICogMTIpO1xuICAgICAgaWYgKG1vbnRoID4gMCAmJiBtb250aCA8PSBUT1RBTF9NT05USFMpIHtcbiAgICAgICAgY29uc3QgcHQgPSBzZXJpZXNbbW9udGhdO1xuICAgICAgICBjb25zdCBtdWx0ID0gTWF0aC5wb3coMiwgayk7XG4gICAgICAgIGV2ZW50cy5wdXNoKHtcbiAgICAgICAgICBpZDogYGRvdWJsZV8ke2NmZy5pZH1fJHtrfWAsXG4gICAgICAgICAgbW9udGgsXG4gICAgICAgICAgeWVhcjogcHQueWVhcixcbiAgICAgICAgICBhZ2U6IHB0LmFnZSxcbiAgICAgICAgICB2YXVsdElkOiBjZmcuaWQsXG4gICAgICAgICAgdHlwZTogJ2RvdWJsaW5nJyxcbiAgICAgICAgICBsYWJlbDogYCR7Y2ZnLm5hbWV9IFJ1bGUtb2YtNzIgJHttdWx0fVx1MDBENyBEb3VibGluZ2AsXG4gICAgICAgICAgc2hvcnRMYWJlbDogYCR7Y2ZnLmlkfSAke211bHR9XHUwMEQ3YCxcbiAgICAgICAgICB2YWx1ZTogcHQuYmFsYW5jZSxcbiAgICAgICAgICBkZXRhaWw6IGBBdCAke2NmZy5hcHkudG9GaXhlZCgxKX0lIEFQWSwgUnVsZSBvZiA3MiBwcmVkaWN0cyBkb3VibGluZyBldmVyeSAke2RvdWJsZVllYXJzLnRvRml4ZWQoMSl9IHlycy4gQmFsYW5jZSByZWFjaGVkICR7Zm9ybWF0Q3VycmVuY3kocHQuYmFsYW5jZSl9LmAsXG4gICAgICAgICAgY29sb3I6IGNmZy5jb2xvcixcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfVxuICB9O1xuXG4gIGFkZERvdWJsaW5ncyhzZXJpZXNBLCBjb25maWdBKTtcbiAgYWRkRG91YmxpbmdzKHNlcmllc0IsIGNvbmZpZ0IpO1xuXG4gIC8vIDIuIENvbXBvdW5kIEludGVyZXN0ID4gUHJpbmNpcGFsIGNyb3Nzb3ZlciBmb3IgZWFjaCB2YXVsdFxuICBjb25zdCBhZGRJbnRlcmVzdENyb3Nzb3ZlciA9IChzZXJpZXM6IE1vbnRoUG9pbnRbXSwgY2ZnOiBWYXVsdENvbmZpZykgPT4ge1xuICAgIGZvciAobGV0IG0gPSAxMjsgbSA8PSBUT1RBTF9NT05USFM7IG0rKykge1xuICAgICAgY29uc3QgcHQgPSBzZXJpZXNbbV07XG4gICAgICBpZiAocHQucHJpbmNpcGFsID4gMCAmJiBwdC5pbnRlcmVzdCA+PSBwdC5wcmluY2lwYWwpIHtcbiAgICAgICAgZXZlbnRzLnB1c2goe1xuICAgICAgICAgIGlkOiBgaW50X2Nyb3NzXyR7Y2ZnLmlkfWAsXG4gICAgICAgICAgbW9udGg6IG0sXG4gICAgICAgICAgeWVhcjogcHQueWVhcixcbiAgICAgICAgICBhZ2U6IHB0LmFnZSxcbiAgICAgICAgICB2YXVsdElkOiBjZmcuaWQsXG4gICAgICAgICAgdHlwZTogJ2ludGVyZXN0X2Nyb3Nzb3ZlcicsXG4gICAgICAgICAgbGFiZWw6IGAke2NmZy5uYW1lfTogSW50ZXJlc3QgPiBQcmluY2lwYWxgLFxuICAgICAgICAgIHNob3J0TGFiZWw6IGBcdTI2MDUgJHtjZmcuaWR9IElOVD5QUklOYCxcbiAgICAgICAgICB2YWx1ZTogcHQuYmFsYW5jZSxcbiAgICAgICAgICBkZXRhaWw6IGBFYXJuZWQgaW50ZXJlc3QgKCR7Zm9ybWF0Q3VycmVuY3kocHQuaW50ZXJlc3QpfSkganVzdCBzdXJwYXNzZWQgdG90YWwgZGVwb3NpdHMgKCR7Zm9ybWF0Q3VycmVuY3kocHQucHJpbmNpcGFsKX0pISBDb21wb3VuZGluZyBpcyBub3cgZG9pbmcgdGhlIGhlYXZ5IGxpZnRpbmcuYCxcbiAgICAgICAgICBjb2xvcjogJyMxMGI5ODEnLFxuICAgICAgICB9KTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgfVxuICB9O1xuXG4gIGFkZEludGVyZXN0Q3Jvc3NvdmVyKHNlcmllc0EsIGNvbmZpZ0EpO1xuICBhZGRJbnRlcmVzdENyb3Nzb3ZlcihzZXJpZXNCLCBjb25maWdCKTtcblxuICAvLyAzLiBWYXVsdCBBIHZzIFZhdWx0IEIgY3Jvc3NvdmVyXG4gIGNvbnN0IGJvdGhTdGFydE1vbnRoID1cbiAgICBNYXRoLm1heChjb25maWdBLnN0YXJ0QWdlIC0gQkFTRV9BR0UsIGNvbmZpZ0Iuc3RhcnRBZ2UgLSBCQVNFX0FHRSkgKiAxMjtcbiAgbGV0IHByZXZEaWZmID0gMDtcbiAgZm9yIChsZXQgbSA9IE1hdGgubWF4KDEsIGJvdGhTdGFydE1vbnRoICsgMSk7IG0gPD0gVE9UQUxfTU9OVEhTOyBtKyspIHtcbiAgICBjb25zdCBkaWZmID0gc2VyaWVzQVttXS5iYWxhbmNlIC0gc2VyaWVzQlttXS5iYWxhbmNlO1xuICAgIGlmIChtID4gYm90aFN0YXJ0TW9udGggKyAxICYmIHByZXZEaWZmICE9PSAwKSB7XG4gICAgICBpZiAoKHByZXZEaWZmID4gMCAmJiBkaWZmIDw9IDApIHx8IChwcmV2RGlmZiA8IDAgJiYgZGlmZiA+PSAwKSkge1xuICAgICAgICBjb25zdCBsZWFkZXIgPSBkaWZmID49IDAgPyAnVmF1bHQgQScgOiAnVmF1bHQgQic7XG4gICAgICAgIGNvbnN0IHB0QSA9IHNlcmllc0FbbV07XG4gICAgICAgIGV2ZW50cy5wdXNoKHtcbiAgICAgICAgICBpZDogYHZhdWx0X2Nyb3NzXyR7bX1gLFxuICAgICAgICAgIG1vbnRoOiBtLFxuICAgICAgICAgIHllYXI6IHB0QS55ZWFyLFxuICAgICAgICAgIGFnZTogcHRBLmFnZSxcbiAgICAgICAgICB2YXVsdElkOiAnQk9USCcsXG4gICAgICAgICAgdHlwZTogJ3ZhdWx0X2Nyb3Nzb3ZlcicsXG4gICAgICAgICAgbGFiZWw6IGBWYXVsdCBDcm9zc292ZXIgKCR7bGVhZGVyfSBMZWFkcylgLFxuICAgICAgICAgIHNob3J0TGFiZWw6ICdcdTI2QTEgQ1JPU1NPVkVSJyxcbiAgICAgICAgICB2YWx1ZTogcHRBLmJhbGFuY2UsXG4gICAgICAgICAgZGV0YWlsOiBgQXQgWWVhciAke3B0QS55ZWFyLnRvRml4ZWQoMSl9IChBZ2UgJHtNYXRoLnJvdW5kKHB0QS5hZ2UpfSksIHRoZSB0d28gdHJhamVjdG9yaWVzIGNyb3NzZWQgYXQgJHtmb3JtYXRDdXJyZW5jeShwdEEuYmFsYW5jZSl9IWAsXG4gICAgICAgICAgY29sb3I6ICcjMzRkMzk5JyxcbiAgICAgICAgfSk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH1cbiAgICBwcmV2RGlmZiA9IGRpZmY7XG4gIH1cblxuICAvLyA0LiBSYXRlIHNob2NrIG1hcmtlcnNcbiAgaWYgKHNob2Nrc0VuYWJsZWQpIHtcbiAgICBmb3IgKGNvbnN0IHMgb2Ygc2hvY2tzKSB7XG4gICAgICBjb25zdCBtID0gcy55ZWFyICogMTI7XG4gICAgICBpZiAobSA+IDAgJiYgbSA8PSBUT1RBTF9NT05USFMpIHtcbiAgICAgICAgZXZlbnRzLnB1c2goe1xuICAgICAgICAgIGlkOiBzLmlkLFxuICAgICAgICAgIG1vbnRoOiBtLFxuICAgICAgICAgIHllYXI6IHMueWVhcixcbiAgICAgICAgICBhZ2U6IEJBU0VfQUdFICsgcy55ZWFyLFxuICAgICAgICAgIHZhdWx0SWQ6ICdCT1RIJyxcbiAgICAgICAgICB0eXBlOiAncmF0ZV9zaG9jaycsXG4gICAgICAgICAgbGFiZWw6IHMuaGVhZGxpbmUsXG4gICAgICAgICAgc2hvcnRMYWJlbDogYFx1MjZBMCAke3MuZGVsdGFBcHl9JSBBUFlgLFxuICAgICAgICAgIHZhbHVlOiBNYXRoLm1heChzZXJpZXNBW21dLmJhbGFuY2UsIHNlcmllc0JbbV0uYmFsYW5jZSksXG4gICAgICAgICAgZGV0YWlsOiBzLmRlc2NyaXB0aW9uLFxuICAgICAgICAgIGNvbG9yOiAnI2ZiNzE4NScsXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGV2ZW50cy5zb3J0KChhLCBiKSA9PiBhLm1vbnRoIC0gYi5tb250aCk7XG4gIHJldHVybiBldmVudHM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXRDdXJyZW5jeSh2YWx1ZTogbnVtYmVyLCBjb21wYWN0ID0gZmFsc2UpOiBzdHJpbmcge1xuICBpZiAoIU51bWJlci5pc0Zpbml0ZSh2YWx1ZSkpIHJldHVybiAnJDAnO1xuICBpZiAoY29tcGFjdCkge1xuICAgIGlmICh2YWx1ZSA+PSAxXzAwMF8wMDApIHJldHVybiBgJCR7KHZhbHVlIC8gMV8wMDBfMDAwKS50b0ZpeGVkKDIpfU1gO1xuICAgIGlmICh2YWx1ZSA+PSAxMF8wMDApIHJldHVybiBgJCR7TWF0aC5yb3VuZCh2YWx1ZSAvIDFfMDAwKX1LYDtcbiAgICBpZiAodmFsdWUgPj0gMV8wMDApIHJldHVybiBgJCR7KHZhbHVlIC8gMV8wMDApLnRvRml4ZWQoMSl9S2A7XG4gICAgcmV0dXJuIGAkJHtNYXRoLnJvdW5kKHZhbHVlKX1gO1xuICB9XG4gIHJldHVybiBuZXcgSW50bC5OdW1iZXJGb3JtYXQoJ2VuLVVTJywge1xuICAgIHN0eWxlOiAnY3VycmVuY3knLFxuICAgIGN1cnJlbmN5OiAnVVNEJyxcbiAgICBtYXhpbXVtRnJhY3Rpb25EaWdpdHM6IDAsXG4gIH0pLmZvcm1hdChNYXRoLnJvdW5kKHZhbHVlKSk7XG59XG4iLCAiaW1wb3J0IHsgQkFTRV9BR0UsIGZvcm1hdEN1cnJlbmN5LCBUT1RBTF9NT05USFMsIFRPVEFMX1lFQVJTIH0gZnJvbSAnLi9maW5hbmNlJztcbmltcG9ydCB0eXBlIHtcbiAgSG92ZXJEYXRhLFxuICBNaWxlc3RvbmVFdmVudCxcbiAgTW9udGhQb2ludCxcbiAgUmF0ZVNob2NrRXZlbnQsXG4gIFZhdWx0Q29uZmlnLFxufSBmcm9tICcuL3R5cGVzJztcblxuaW50ZXJmYWNlIFBhcnRpY2xlIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHZ4OiBudW1iZXI7XG4gIHZ5OiBudW1iZXI7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xuICBzaXplOiBudW1iZXI7XG4gIGNvbG9yOiBzdHJpbmc7XG59XG5cbmludGVyZmFjZSBGbG9hdGluZ0NhbGxvdXQge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdGV4dDogc3RyaW5nO1xuICBjb2xvcjogc3RyaW5nO1xuICBsaWZlOiBudW1iZXI7XG4gIG1heExpZmU6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBDaGFydFJlbmRlcklucHV0IHtcbiAgc2VyaWVzQTogTW9udGhQb2ludFtdO1xuICBzZXJpZXNCOiBNb250aFBvaW50W107XG4gIGNvbmZpZ0E6IFZhdWx0Q29uZmlnO1xuICBjb25maWdCOiBWYXVsdENvbmZpZztcbiAgY3VycmVudE1vbnRoOiBudW1iZXI7XG4gIG1pbGVzdG9uZXM6IE1pbGVzdG9uZUV2ZW50W107XG4gIHNob2NrczogUmF0ZVNob2NrRXZlbnRbXTtcbiAgc2hvd1NpbXBsZTogYm9vbGVhbjtcbiAgc2hvd1ByaW5jaXBhbDogYm9vbGVhbjtcbiAgcmF0ZVNob2Nrc0VuYWJsZWQ6IGJvb2xlYW47XG4gIHRhcmdldFdlYWx0aDogbnVtYmVyO1xuICBoaWdobGlnaHRZZWFyOiBudW1iZXIgfCBudWxsO1xuICBob3Zlck1vbnRoOiBudW1iZXIgfCBudWxsO1xuICB0aW1lOiBudW1iZXI7XG59XG5cbmV4cG9ydCBjbGFzcyBDaGFydFJlbmRlcmVyIHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIHdpZHRoID0gNjQwO1xuICBwcml2YXRlIGhlaWdodCA9IDM2MDtcbiAgcHJpdmF0ZSBkcHIgPSAxO1xuICBwcml2YXRlIHBhcnRpY2xlczogUGFydGljbGVbXSA9IFtdO1xuICBwcml2YXRlIGNhbGxvdXRzOiBGbG9hdGluZ0NhbGxvdXRbXSA9IFtdO1xuXG4gIHByaXZhdGUgcGFkID0geyB0b3A6IDI4LCByaWdodDogMjYsIGJvdHRvbTogMzgsIGxlZnQ6IDY4IH07XG4gIHByaXZhdGUgbGFzdE1heFkgPSAxMDAwMDA7XG5cbiAgY29uc3RydWN0b3IoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgIGlmICghY3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0NvdWxkIG5vdCBhY3F1aXJlIDJEIGNhbnZhcyBjb250ZXh0Jyk7XG4gICAgdGhpcy5jdHggPSBjdHg7XG4gICAgdGhpcy5yZXNpemUoKTtcbiAgfVxuXG4gIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgdyA9IE1hdGgubWF4KDI0MCwgTWF0aC5mbG9vcihyZWN0LndpZHRoKSk7XG4gICAgY29uc3QgaCA9IE1hdGgubWF4KDE2MCwgTWF0aC5mbG9vcihyZWN0LmhlaWdodCkpO1xuICAgIHRoaXMuZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgaWYgKFxuICAgICAgdGhpcy5jYW52YXMud2lkdGggIT09IE1hdGguZmxvb3IodyAqIHRoaXMuZHByKSB8fFxuICAgICAgdGhpcy5jYW52YXMuaGVpZ2h0ICE9PSBNYXRoLmZsb29yKGggKiB0aGlzLmRwcilcbiAgICApIHtcbiAgICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5mbG9vcih3ICogdGhpcy5kcHIpO1xuICAgICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5mbG9vcihoICogdGhpcy5kcHIpO1xuICAgIH1cbiAgICB0aGlzLndpZHRoID0gdztcbiAgICB0aGlzLmhlaWdodCA9IGg7XG4gICAgLy8gQ29tcGFjdCBtYXJnaW5zIG9uIHNob3J0L25hcnJvdyBwaG9uZSB2aWV3cG9ydHNcbiAgICBjb25zdCBjb21wYWN0ID0gdyA8IDUyMCB8fCBoIDwgMjYwO1xuICAgIHRoaXMucGFkID0gY29tcGFjdFxuICAgICAgPyB7IHRvcDogMTgsIHJpZ2h0OiAyMiwgYm90dG9tOiAyNiwgbGVmdDogNTIgfVxuICAgICAgOiB7IHRvcDogMjYsIHJpZ2h0OiAyNiwgYm90dG9tOiAzOCwgbGVmdDogNjYgfTtcbiAgfVxuXG4gIHByaXZhdGUgcGxvdFcoKTogbnVtYmVyIHtcbiAgICByZXR1cm4gTWF0aC5tYXgoNjAsIHRoaXMud2lkdGggLSB0aGlzLnBhZC5sZWZ0IC0gdGhpcy5wYWQucmlnaHQpO1xuICB9XG5cbiAgcHJpdmF0ZSBwbG90SCgpOiBudW1iZXIge1xuICAgIHJldHVybiBNYXRoLm1heCg2MCwgdGhpcy5oZWlnaHQgLSB0aGlzLnBhZC50b3AgLSB0aGlzLnBhZC5ib3R0b20pO1xuICB9XG5cbiAgbW9udGhUb1gobW9udGg6IG51bWJlcik6IG51bWJlciB7XG4gICAgcmV0dXJuIHRoaXMucGFkLmxlZnQgKyAobW9udGggLyBUT1RBTF9NT05USFMpICogdGhpcy5wbG90VygpO1xuICB9XG5cbiAgdmFsdWVUb1kodmFsOiBudW1iZXIsIG1heFk6IG51bWJlcik6IG51bWJlciB7XG4gICAgY29uc3QgcmF0aW8gPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLjA1LCB2YWwgLyBNYXRoLm1heCgxLCBtYXhZKSkpO1xuICAgIHJldHVybiB0aGlzLnBhZC50b3AgKyB0aGlzLnBsb3RIKCkgKiAoMSAtIHJhdGlvKTtcbiAgfVxuXG4gIGdldEhvdmVyRnJvbUNsaWVudChjbGllbnRYOiBudW1iZXIsIGNsaWVudFk6IG51bWJlcik6IEhvdmVyRGF0YSB8IG51bGwge1xuICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBjeCA9IGNsaWVudFggLSByZWN0LmxlZnQ7XG4gICAgY29uc3QgY3kgPSBjbGllbnRZIC0gcmVjdC50b3A7XG4gICAgaWYgKFxuICAgICAgY3ggPCB0aGlzLnBhZC5sZWZ0IC0gOCB8fFxuICAgICAgY3ggPiB0aGlzLndpZHRoIC0gdGhpcy5wYWQucmlnaHQgKyA4IHx8XG4gICAgICBjeSA8IHRoaXMucGFkLnRvcCAtIDggfHxcbiAgICAgIGN5ID4gdGhpcy5oZWlnaHQgLSB0aGlzLnBhZC5ib3R0b20gKyA4XG4gICAgKSB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3Qgbm9ybSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIChjeCAtIHRoaXMucGFkLmxlZnQpIC8gdGhpcy5wbG90VygpKSk7XG4gICAgY29uc3QgbW9udGggPSBNYXRoLnJvdW5kKG5vcm0gKiBUT1RBTF9NT05USFMpO1xuICAgIHJldHVybiB7IG1vbnRoLCBjYW52YXNYOiBjeCwgY2FudmFzWTogY3ksIGNsaWVudFgsIGNsaWVudFkgfTtcbiAgfVxuXG4gIHNwYXduTWlsZXN0b25lQnVyc3QoXG4gICAgbW9udGg6IG51bWJlcixcbiAgICB2YWx1ZTogbnVtYmVyLFxuICAgIGNvbG9yOiBzdHJpbmcsXG4gICAgbGFiZWw6IHN0cmluZyxcbiAgICBjb3VudCA9IDI2XG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHggPSB0aGlzLm1vbnRoVG9YKG1vbnRoKTtcbiAgICBjb25zdCB5ID0gdGhpcy52YWx1ZVRvWSh2YWx1ZSwgdGhpcy5sYXN0TWF4WSk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCBhbmdsZSA9IChNYXRoLlBJICogMiAqIGkpIC8gY291bnQgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjQ7XG4gICAgICBjb25zdCBzcGVlZCA9IDQ1ICsgTWF0aC5yYW5kb20oKSAqIDE0NTtcbiAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICB4LFxuICAgICAgICB5LFxuICAgICAgICB2eDogTWF0aC5jb3MoYW5nbGUpICogc3BlZWQsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhbmdsZSkgKiBzcGVlZCAtIDIyLFxuICAgICAgICBsaWZlOiAwLFxuICAgICAgICBtYXhMaWZlOiAwLjc1ICsgTWF0aC5yYW5kb20oKSAqIDAuNTUsXG4gICAgICAgIHNpemU6IDIuMiArIE1hdGgucmFuZG9tKCkgKiAyLjgsXG4gICAgICAgIGNvbG9yLFxuICAgICAgfSk7XG4gICAgfVxuICAgIHRoaXMuY2FsbG91dHMucHVzaCh7XG4gICAgICB4OiBNYXRoLm1heCh0aGlzLnBhZC5sZWZ0ICsgNjQsIE1hdGgubWluKHRoaXMud2lkdGggLSB0aGlzLnBhZC5yaWdodCAtIDY0LCB4KSksXG4gICAgICB5OiBNYXRoLm1heCh0aGlzLnBhZC50b3AgKyAyMiwgeSAtIDE4KSxcbiAgICAgIHRleHQ6IGxhYmVsLFxuICAgICAgY29sb3IsXG4gICAgICBsaWZlOiAwLFxuICAgICAgbWF4TGlmZTogMS44NSxcbiAgICB9KTtcbiAgfVxuXG4gIHVwZGF0ZUVmZmVjdHMoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSB0aGlzLnBhcnRpY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcCA9IHRoaXMucGFydGljbGVzW2ldO1xuICAgICAgcC5saWZlICs9IGR0O1xuICAgICAgaWYgKHAubGlmZSA+PSBwLm1heExpZmUpIHtcbiAgICAgICAgdGhpcy5wYXJ0aWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIHAueCArPSBwLnZ4ICogZHQ7XG4gICAgICBwLnkgKz0gcC52eSAqIGR0O1xuICAgICAgcC52eSArPSAxMjAgKiBkdDtcbiAgICAgIHAudnggKj0gMC45NjtcbiAgICB9XG4gICAgZm9yIChsZXQgaSA9IHRoaXMuY2FsbG91dHMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IGMgPSB0aGlzLmNhbGxvdXRzW2ldO1xuICAgICAgYy5saWZlICs9IGR0O1xuICAgICAgYy55IC09IDE4ICogZHQ7XG4gICAgICBpZiAoYy5saWZlID49IGMubWF4TGlmZSkge1xuICAgICAgICB0aGlzLmNhbGxvdXRzLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjbGVhckVmZmVjdHMoKTogdm9pZCB7XG4gICAgdGhpcy5wYXJ0aWNsZXMgPSBbXTtcbiAgICB0aGlzLmNhbGxvdXRzID0gW107XG4gIH1cblxuICByZW5kZXIoaW5wdXQ6IENoYXJ0UmVuZGVySW5wdXQpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zY2FsZSh0aGlzLmRwciwgdGhpcy5kcHIpO1xuXG4gICAgY29uc3QgdyA9IHRoaXMud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuaGVpZ2h0O1xuXG4gICAgLy8gMS4gRGVlcCBuYXZ5IGZpbnRlY2ggY2FudmFzIGJhY2tncm91bmRcbiAgICBjb25zdCBiZ0dyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgMCwgMCwgaCk7XG4gICAgYmdHcmFkLmFkZENvbG9yU3RvcCgwLCAnIzA3MGUxYycpO1xuICAgIGJnR3JhZC5hZGRDb2xvclN0b3AoMSwgJyMwNDA4MTInKTtcbiAgICBjdHguZmlsbFN0eWxlID0gYmdHcmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIC8vIFN1YnRsZSByYWRpYWwgZ2xvdyBiZWhpbmQgY3VydmVzXG4gICAgY29uc3QgZ2xvdyA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChcbiAgICAgIHcgKiAwLjcyLFxuICAgICAgaCAqIDAuMjUsXG4gICAgICAxMCxcbiAgICAgIHcgKiAwLjcyLFxuICAgICAgaCAqIDAuMjUsXG4gICAgICB3ICogMC42NVxuICAgICk7XG4gICAgZ2xvdy5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMzQsIDIxMSwgMjM4LCAwLjA4KScpO1xuICAgIGdsb3cuYWRkQ29sb3JTdG9wKDAuNTUsICdyZ2JhKDE2LCAxODUsIDEyOSwgMC4wMyknKTtcbiAgICBnbG93LmFkZENvbG9yU3RvcCgxLCAncmdiYSgwLCAwLCAwLCAwKScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBnbG93O1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIC8vIENvbXB1dGUgbmljZSBZIHNjYWxlIG1heFxuICAgIGNvbnN0IGVuZEEgPSBpbnB1dC5zZXJpZXNBW1RPVEFMX01PTlRIU10/LmJhbGFuY2UgPz8gMTAwMDAwO1xuICAgIGNvbnN0IGVuZEIgPSBpbnB1dC5zZXJpZXNCW1RPVEFMX01PTlRIU10/LmJhbGFuY2UgPz8gMTAwMDAwO1xuICAgIGNvbnN0IHJhd01heCA9IE1hdGgubWF4KGVuZEEsIGVuZEIsIGlucHV0LnRhcmdldFdlYWx0aCAqIDEuMDYsIDUwMDAwKTtcbiAgICBjb25zdCBtYXhZID0gbmljZUNlaWxpbmcocmF3TWF4ICogMS4xMik7XG4gICAgdGhpcy5sYXN0TWF4WSA9IG1heFk7XG5cbiAgICBjb25zdCBwbG90TGVmdCA9IHRoaXMucGFkLmxlZnQ7XG4gICAgY29uc3QgcGxvdFRvcCA9IHRoaXMucGFkLnRvcDtcbiAgICBjb25zdCBwbG90VyA9IHRoaXMucGxvdFcoKTtcbiAgICBjb25zdCBwbG90SCA9IHRoaXMucGxvdEgoKTtcbiAgICBjb25zdCBwbG90Qm90dG9tID0gcGxvdFRvcCArIHBsb3RIO1xuXG4gICAgLy8gMi4gR3JpZGxpbmVzICYgQXhpcyBUaWNrc1xuICAgIGNvbnN0IGZvbnRTaXplID0gdyA8IDUyMCA/IDEwIDogMTE7XG4gICAgY3R4LmZvbnQgPSBgJHtmb250U2l6ZX1weCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2VgO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcblxuICAgIGNvbnN0IHlUaWNrcyA9IDU7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPD0geVRpY2tzOyBpKyspIHtcbiAgICAgIGNvbnN0IHZhbCA9IChtYXhZIC8geVRpY2tzKSAqIGk7XG4gICAgICBjb25zdCB5ID0gdGhpcy52YWx1ZVRvWSh2YWwsIG1heFkpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID1cbiAgICAgICAgaSA9PT0gMCA/ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuMzUpJyA6ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuMTEpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhwbG90TGVmdCwgeSk7XG4gICAgICBjdHgubGluZVRvKHBsb3RMZWZ0ICsgcGxvdFcsIHkpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTQ4LCAxNjMsIDE4NCwgMC43OCknO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdyaWdodCc7XG4gICAgICBjdHguZmlsbFRleHQoZm9ybWF0Q3VycmVuY3kodmFsLCB0cnVlKSwgcGxvdExlZnQgLSA4LCB5KTtcbiAgICB9XG5cbiAgICBjb25zdCB4U3RlcCA9IHcgPCA1MjAgPyAxMCA6IDU7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGZvciAobGV0IHlyID0gMDsgeXIgPD0gVE9UQUxfWUVBUlM7IHlyICs9IHhTdGVwKSB7XG4gICAgICBjb25zdCB4ID0gdGhpcy5tb250aFRvWCh5ciAqIDEyKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuMDgpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyh4LCBwbG90VG9wKTtcbiAgICAgIGN0eC5saW5lVG8oeCwgcGxvdEJvdHRvbSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjc1KSc7XG4gICAgICBjdHguZmlsbFRleHQoYFlyICR7eXJ9YCwgeCwgcGxvdEJvdHRvbSArIDEzKTtcbiAgICAgIGlmIChoID4gMjYwKSB7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxMDAsIDExNiwgMTM5LCAwLjc1KSc7XG4gICAgICAgIGN0eC5maWxsVGV4dChgQWdlICR7QkFTRV9BR0UgKyB5cn1gLCB4LCBwbG90Qm90dG9tICsgMjUpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDMuIFRhcmdldCBXZWFsdGggRGFzaGVkIExpbmVcbiAgICBpZiAoaW5wdXQudGFyZ2V0V2VhbHRoID4gMCAmJiBpbnB1dC50YXJnZXRXZWFsdGggPCBtYXhZKSB7XG4gICAgICBjb25zdCB0eSA9IHRoaXMudmFsdWVUb1koaW5wdXQudGFyZ2V0V2VhbHRoLCBtYXhZKTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goWzYsIDVdKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDUyLCAyMTEsIDE1MywgMC40MiknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuMjU7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHBsb3RMZWZ0LCB0eSk7XG4gICAgICBjdHgubGluZVRvKHBsb3RMZWZ0ICsgcGxvdFcsIHR5KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoNTIsIDIxMSwgMTUzLCAwLjg1KSc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgY3R4LmZvbnQgPSBgYm9sZCAke2ZvbnRTaXplfXB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgICBjdHguZmlsbFRleHQoXG4gICAgICAgIGBUQVJHRVQgJHtmb3JtYXRDdXJyZW5jeShpbnB1dC50YXJnZXRXZWFsdGgsIHRydWUpfWAsXG4gICAgICAgIHBsb3RMZWZ0ICsgOCxcbiAgICAgICAgdHkgLSA5XG4gICAgICApO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyA0LiBSYXRlIFNob2NrIEJhbmRzICh3aGVuIGVuYWJsZWQpXG4gICAgaWYgKGlucHV0LnJhdGVTaG9ja3NFbmFibGVkKSB7XG4gICAgICBmb3IgKGNvbnN0IHNob2NrIG9mIGlucHV0LnNob2Nrcykge1xuICAgICAgICBjb25zdCBzeCA9IHRoaXMubW9udGhUb1goc2hvY2sueWVhciAqIDEyKTtcbiAgICAgICAgY3R4LnNhdmUoKTtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IHNob2NrLnRyaWdnZXJlZFxuICAgICAgICAgID8gJ3JnYmEoMjUxLCAxMTMsIDEzMywgMC4xMCknXG4gICAgICAgICAgOiAncmdiYSgyNTEsIDExMywgMTMzLCAwLjA1KSc7XG4gICAgICAgIGN0eC5maWxsUmVjdChzeCAtIDYsIHBsb3RUb3AsIDEyLCBwbG90SCk7XG4gICAgICAgIGN0eC5zZXRMaW5lRGFzaChbNCwgNF0pO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNTEsIDExMywgMTMzLCAwLjY1KSc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAxLjM7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhzeCwgcGxvdFRvcCk7XG4gICAgICAgIGN0eC5saW5lVG8oc3gsIHBsb3RCb3R0b20pO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZiNzE4NSc7XG4gICAgICAgIGN0eC5mb250ID0gYGJvbGQgJHtNYXRoLm1heCg5LCBmb250U2l6ZSAtIDEpfXB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgICAgY3R4LmZpbGxUZXh0KGBcdTI2QTEke3Nob2NrLmRlbHRhQXB5fSVgLCBzeCwgcGxvdFRvcCArIDEwKTtcbiAgICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBjdXJNID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oVE9UQUxfTU9OVEhTLCBNYXRoLmZsb29yKGlucHV0LmN1cnJlbnRNb250aCkpKTtcblxuICAgIC8vIDUuIEdob3N0IGZ1dHVyZSBwcmV2aWV3IGN1cnZlcyAoc28gc2xpZGVyIHR1bmluZyBnaXZlcyBpbW1lZGlhdGUgZmVlZGJhY2spXG4gICAgdGhpcy5kcmF3TGluZShcbiAgICAgIGlucHV0LnNlcmllc0EsXG4gICAgICAnYmFsYW5jZScsXG4gICAgICBtYXhZLFxuICAgICAgVE9UQUxfTU9OVEhTLFxuICAgICAgJ3JnYmEoMzQsIDIxMSwgMjM4LCAwLjE4KScsXG4gICAgICAxLjUsXG4gICAgICBbNCwgNF1cbiAgICApO1xuICAgIHRoaXMuZHJhd0xpbmUoXG4gICAgICBpbnB1dC5zZXJpZXNCLFxuICAgICAgJ2JhbGFuY2UnLFxuICAgICAgbWF4WSxcbiAgICAgIFRPVEFMX01PTlRIUyxcbiAgICAgICdyZ2JhKDI0NSwgMTU4LCAxMSwgMC4xOCknLFxuICAgICAgMS41LFxuICAgICAgWzQsIDRdXG4gICAgKTtcblxuICAgIC8vIDYuIE9wdGlvbmFsIFByaW5jaXBhbCBCYXNlbGluZSAmIFNpbXBsZSBJbnRlcmVzdCBPdmVybGF5c1xuICAgIGlmIChpbnB1dC5zaG93UHJpbmNpcGFsKSB7XG4gICAgICB0aGlzLmRyYXdMaW5lKFxuICAgICAgICBpbnB1dC5zZXJpZXNBLFxuICAgICAgICAncHJpbmNpcGFsJyxcbiAgICAgICAgbWF4WSxcbiAgICAgICAgY3VyTSxcbiAgICAgICAgJ3JnYmEoMzQsIDIxMSwgMjM4LCAwLjQyKScsXG4gICAgICAgIDEuNSxcbiAgICAgICAgWzUsIDRdXG4gICAgICApO1xuICAgICAgdGhpcy5kcmF3TGluZShcbiAgICAgICAgaW5wdXQuc2VyaWVzQixcbiAgICAgICAgJ3ByaW5jaXBhbCcsXG4gICAgICAgIG1heFksXG4gICAgICAgIGN1ck0sXG4gICAgICAgICdyZ2JhKDI0NSwgMTU4LCAxMSwgMC40MiknLFxuICAgICAgICAxLjUsXG4gICAgICAgIFs1LCA0XVxuICAgICAgKTtcbiAgICB9XG5cbiAgICBpZiAoaW5wdXQuc2hvd1NpbXBsZSkge1xuICAgICAgdGhpcy5kcmF3TGluZShcbiAgICAgICAgaW5wdXQuc2VyaWVzQSxcbiAgICAgICAgJ3NpbXBsZUJhbGFuY2UnLFxuICAgICAgICBtYXhZLFxuICAgICAgICBjdXJNLFxuICAgICAgICAncmdiYSgxNjcsIDEzOSwgMjUwLCAwLjg1KScsXG4gICAgICAgIDIuMCxcbiAgICAgICAgWzIsIDRdXG4gICAgICApO1xuICAgICAgdGhpcy5kcmF3TGluZShcbiAgICAgICAgaW5wdXQuc2VyaWVzQixcbiAgICAgICAgJ3NpbXBsZUJhbGFuY2UnLFxuICAgICAgICBtYXhZLFxuICAgICAgICBjdXJNLFxuICAgICAgICAncmdiYSgyNDQsIDExNCwgMTgyLCAwLjcyKScsXG4gICAgICAgIDEuOCxcbiAgICAgICAgWzIsIDRdXG4gICAgICApO1xuICAgIH1cblxuICAgIC8vIDcuIEdyYWRpZW50IEFyZWEgRmlsbHMgdW5kZXIgYWN0aXZlIGN1cnZlc1xuICAgIHRoaXMuZHJhd0FyZWFGaWxsKFxuICAgICAgaW5wdXQuc2VyaWVzQixcbiAgICAgIG1heFksXG4gICAgICBjdXJNLFxuICAgICAgJ3JnYmEoMjQ1LCAxNTgsIDExLCAwLjE2KScsXG4gICAgICAncmdiYSgyNDUsIDE1OCwgMTEsIDAuMCknXG4gICAgKTtcbiAgICB0aGlzLmRyYXdBcmVhRmlsbChcbiAgICAgIGlucHV0LnNlcmllc0EsXG4gICAgICBtYXhZLFxuICAgICAgY3VyTSxcbiAgICAgICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC4yMiknLFxuICAgICAgJ3JnYmEoMTYsIDE4NSwgMTI5LCAwLjApJ1xuICAgICk7XG5cbiAgICAvLyA4LiBHbG93aW5nIEV4cG9uZW50aWFsIEN1cnZlc1xuICAgIHRoaXMuZHJhd0dsb3dpbmdDdXJ2ZShcbiAgICAgIGlucHV0LnNlcmllc0IsXG4gICAgICBtYXhZLFxuICAgICAgY3VyTSxcbiAgICAgIGlucHV0LmNvbmZpZ0IuY29sb3IsXG4gICAgICBpbnB1dC5jb25maWdCLmdsb3dDb2xvclxuICAgICk7XG4gICAgdGhpcy5kcmF3R2xvd2luZ0N1cnZlKFxuICAgICAgaW5wdXQuc2VyaWVzQSxcbiAgICAgIG1heFksXG4gICAgICBjdXJNLFxuICAgICAgaW5wdXQuY29uZmlnQS5jb2xvcixcbiAgICAgIGlucHV0LmNvbmZpZ0EuZ2xvd0NvbG9yXG4gICAgKTtcblxuICAgIC8vIDkuIE1pbGVzdG9uZSBCYWRnZXMgYWxvbmcgcmV2ZWFsZWQgY3VydmVzXG4gICAgdGhpcy5kcmF3TWlsZXN0b25lcyhpbnB1dCwgY3VyTSwgbWF4WSk7XG5cbiAgICAvLyAxMC4gSGlnaGxpZ2h0ZWQgU25hcHNob3QgWWVhciBMaW5lXG4gICAgaWYgKGlucHV0LmhpZ2hsaWdodFllYXIgIT09IG51bGwpIHtcbiAgICAgIGNvbnN0IGh4ID0gdGhpcy5tb250aFRvWChpbnB1dC5oaWdobGlnaHRZZWFyICogMTIpO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1NSwgMjU1LCAyNTUsIDAuNjUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgICBjdHguc2V0TGluZURhc2goWzMsIDNdKTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oaHgsIHBsb3RUb3ApO1xuICAgICAgY3R4LmxpbmVUbyhoeCwgcGxvdEJvdHRvbSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIDExLiBBY3RpdmUgRnJvbnRpZXIgT3JicyBhdCBjdXJyZW50TW9udGhcbiAgICBpZiAoY3VyTSA+IDApIHtcbiAgICAgIGNvbnN0IHB0QSA9IGlucHV0LnNlcmllc0FbY3VyTV07XG4gICAgICBjb25zdCBwdEIgPSBpbnB1dC5zZXJpZXNCW2N1ck1dO1xuICAgICAgY29uc3QgcHVsc2UgPSAxICsgTWF0aC5zaW4oaW5wdXQudGltZSAqIDUuMikgKiAwLjIyO1xuICAgICAgdGhpcy5kcmF3T3JiKFxuICAgICAgICB0aGlzLm1vbnRoVG9YKGN1ck0pLFxuICAgICAgICB0aGlzLnZhbHVlVG9ZKHB0Qi5iYWxhbmNlLCBtYXhZKSxcbiAgICAgICAgaW5wdXQuY29uZmlnQi5jb2xvcixcbiAgICAgICAgcHVsc2VcbiAgICAgICk7XG4gICAgICB0aGlzLmRyYXdPcmIoXG4gICAgICAgIHRoaXMubW9udGhUb1goY3VyTSksXG4gICAgICAgIHRoaXMudmFsdWVUb1kocHRBLmJhbGFuY2UsIG1heFkpLFxuICAgICAgICBpbnB1dC5jb25maWdBLmNvbG9yLFxuICAgICAgICBwdWxzZVxuICAgICAgKTtcbiAgICB9XG5cbiAgICAvLyAxMi4gSW50ZXJhY3RpdmUgSG92ZXIgQ3Jvc3NoYWlyXG4gICAgaWYgKGlucHV0LmhvdmVyTW9udGggIT09IG51bGwpIHtcbiAgICAgIGNvbnN0IGhtID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oVE9UQUxfTU9OVEhTLCBpbnB1dC5ob3Zlck1vbnRoKSk7XG4gICAgICBjb25zdCBoeCA9IHRoaXMubW9udGhUb1goaG0pO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDIyNiwgMjMyLCAyNDAsIDAuNDUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhoeCwgcGxvdFRvcCk7XG4gICAgICBjdHgubGluZVRvKGh4LCBwbG90Qm90dG9tKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY29uc3QgeUEgPSB0aGlzLnZhbHVlVG9ZKGlucHV0LnNlcmllc0FbaG1dLmJhbGFuY2UsIG1heFkpO1xuICAgICAgY29uc3QgeUIgPSB0aGlzLnZhbHVlVG9ZKGlucHV0LnNlcmllc0JbaG1dLmJhbGFuY2UsIG1heFkpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gaW5wdXQuY29uZmlnQS5jb2xvcjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoaHgsIHlBLCA1LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMwNjBkMWInO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSBpbnB1dC5jb25maWdCLmNvbG9yO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhoeCwgeUIsIDUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIDEzLiBQYXJ0aWNsZXMgJiBGbG9hdGluZyBDYWxsb3V0c1xuICAgIHRoaXMuZHJhd0VmZmVjdHMoKTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdMaW5lKFxuICAgIHNlcmllczogTW9udGhQb2ludFtdLFxuICAgIGZpZWxkOiAnYmFsYW5jZScgfCAncHJpbmNpcGFsJyB8ICdzaW1wbGVCYWxhbmNlJyxcbiAgICBtYXhZOiBudW1iZXIsXG4gICAgZW5kTW9udGg6IG51bWJlcixcbiAgICBjb2xvcjogc3RyaW5nLFxuICAgIGxpbmVXaWR0aDogbnVtYmVyLFxuICAgIGRhc2g/OiBudW1iZXJbXVxuICApOiB2b2lkIHtcbiAgICBpZiAoZW5kTW9udGggPD0gMCkgcmV0dXJuO1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gY29sb3I7XG4gICAgY3R4LmxpbmVXaWR0aCA9IGxpbmVXaWR0aDtcbiAgICBpZiAoZGFzaCkgY3R4LnNldExpbmVEYXNoKGRhc2gpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBmb3IgKGxldCBtID0gMDsgbSA8PSBlbmRNb250aDsgbSArPSAyKSB7XG4gICAgICBjb25zdCB4ID0gdGhpcy5tb250aFRvWChtKTtcbiAgICAgIGNvbnN0IHkgPSB0aGlzLnZhbHVlVG9ZKHNlcmllc1ttXVtmaWVsZF0sIG1heFkpO1xuICAgICAgaWYgKG0gPT09IDApIGN0eC5tb3ZlVG8oeCwgeSk7XG4gICAgICBlbHNlIGN0eC5saW5lVG8oeCwgeSk7XG4gICAgfVxuICAgIGNvbnN0IGxhc3RYID0gdGhpcy5tb250aFRvWChlbmRNb250aCk7XG4gICAgY29uc3QgbGFzdFkgPSB0aGlzLnZhbHVlVG9ZKHNlcmllc1tlbmRNb250aF1bZmllbGRdLCBtYXhZKTtcbiAgICBjdHgubGluZVRvKGxhc3RYLCBsYXN0WSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdBcmVhRmlsbChcbiAgICBzZXJpZXM6IE1vbnRoUG9pbnRbXSxcbiAgICBtYXhZOiBudW1iZXIsXG4gICAgZW5kTW9udGg6IG51bWJlcixcbiAgICB0b3BDb2xvcjogc3RyaW5nLFxuICAgIGJvdHRvbUNvbG9yOiBzdHJpbmdcbiAgKTogdm9pZCB7XG4gICAgaWYgKGVuZE1vbnRoIDw9IDApIHJldHVybjtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjb25zdCBwbG90Qm90dG9tID0gdGhpcy5wYWQudG9wICsgdGhpcy5wbG90SCgpO1xuICAgIGNvbnN0IGdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgdGhpcy5wYWQudG9wLCAwLCBwbG90Qm90dG9tKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLCB0b3BDb2xvcik7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgYm90dG9tQ29sb3IpO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyh0aGlzLm1vbnRoVG9YKDApLCBwbG90Qm90dG9tKTtcbiAgICBmb3IgKGxldCBtID0gMDsgbSA8PSBlbmRNb250aDsgbSArPSAyKSB7XG4gICAgICBjdHgubGluZVRvKHRoaXMubW9udGhUb1gobSksIHRoaXMudmFsdWVUb1koc2VyaWVzW21dLmJhbGFuY2UsIG1heFkpKTtcbiAgICB9XG4gICAgY3R4LmxpbmVUbyh0aGlzLm1vbnRoVG9YKGVuZE1vbnRoKSwgdGhpcy52YWx1ZVRvWShzZXJpZXNbZW5kTW9udGhdLmJhbGFuY2UsIG1heFkpKTtcbiAgICBjdHgubGluZVRvKHRoaXMubW9udGhUb1goZW5kTW9udGgpLCBwbG90Qm90dG9tKTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3R2xvd2luZ0N1cnZlKFxuICAgIHNlcmllczogTW9udGhQb2ludFtdLFxuICAgIG1heFk6IG51bWJlcixcbiAgICBlbmRNb250aDogbnVtYmVyLFxuICAgIGNvbG9yOiBzdHJpbmcsXG4gICAgZ2xvd0NvbG9yOiBzdHJpbmdcbiAgKTogdm9pZCB7XG4gICAgaWYgKGVuZE1vbnRoIDw9IDApIHJldHVybjtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5saW5lSm9pbiA9ICdyb3VuZCc7XG4gICAgY3R4LmxpbmVDYXAgPSAncm91bmQnO1xuXG4gICAgY29uc3QgYnVpbGRQYXRoID0gKCkgPT4ge1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgZm9yIChsZXQgbSA9IDA7IG0gPD0gZW5kTW9udGg7IG0gKz0gMikge1xuICAgICAgICBjb25zdCB4ID0gdGhpcy5tb250aFRvWChtKTtcbiAgICAgICAgY29uc3QgeSA9IHRoaXMudmFsdWVUb1koc2VyaWVzW21dLmJhbGFuY2UsIG1heFkpO1xuICAgICAgICBpZiAobSA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgICAgZWxzZSBjdHgubGluZVRvKHgsIHkpO1xuICAgICAgfVxuICAgICAgY3R4LmxpbmVUbyh0aGlzLm1vbnRoVG9YKGVuZE1vbnRoKSwgdGhpcy52YWx1ZVRvWShzZXJpZXNbZW5kTW9udGhdLmJhbGFuY2UsIG1heFkpKTtcbiAgICB9O1xuXG4gICAgLy8gT3V0ZXIgbmVvbiBibG9vbVxuICAgIGN0eC5zdHJva2VTdHlsZSA9IGdsb3dDb2xvcjtcbiAgICBjdHgubGluZVdpZHRoID0gNztcbiAgICBjdHguc2hhZG93Q29sb3IgPSBjb2xvcjtcbiAgICBjdHguc2hhZG93Qmx1ciA9IDEyO1xuICAgIGJ1aWxkUGF0aCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIENyaXNwIGJyaWdodCBjb3JlXG4gICAgY3R4LnNoYWRvd0JsdXIgPSAwO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGNvbG9yO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjY7XG4gICAgYnVpbGRQYXRoKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdPcmIoeDogbnVtYmVyLCB5OiBudW1iZXIsIGNvbG9yOiBzdHJpbmcsIHB1bHNlOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBjb2xvcjtcbiAgICBjdHguZ2xvYmFsQWxwaGEgPSAwLjI1O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHgsIHksIDEwICogcHVsc2UsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgY3R4Lmdsb2JhbEFscGhhID0gMTtcbiAgICBjdHguc2hhZG93Q29sb3IgPSBjb2xvcjtcbiAgICBjdHguc2hhZG93Qmx1ciA9IDEwO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmZmZmZic7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoeCwgeSwgNC4yLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBjb2xvcjtcbiAgICBjdHgubGluZVdpZHRoID0gMi4yO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3TWlsZXN0b25lcyhcbiAgICBpbnB1dDogQ2hhcnRSZW5kZXJJbnB1dCxcbiAgICBjdXJNOiBudW1iZXIsXG4gICAgbWF4WTogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGNvbnN0IHBsYWNlZDogQXJyYXk8eyB4OiBudW1iZXI7IHk6IG51bWJlciB9PiA9IFtdO1xuICAgIGNvbnN0IGNvbXBhY3QgPSB0aGlzLndpZHRoIDwgNTIwO1xuXG4gICAgZm9yIChjb25zdCBtcyBvZiBpbnB1dC5taWxlc3RvbmVzKSB7XG4gICAgICBpZiAobXMubW9udGggPiBjdXJNIHx8IG1zLnR5cGUgPT09ICdyYXRlX3Nob2NrJykgY29udGludWU7XG4gICAgICBjb25zdCB4ID0gdGhpcy5tb250aFRvWChtcy5tb250aCk7XG4gICAgICBjb25zdCB5ID0gdGhpcy52YWx1ZVRvWShtcy52YWx1ZSwgbWF4WSk7XG5cbiAgICAgIC8vIE5vZGUgZG90IG9uIGN1cnZlXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IG1zLmNvbG9yO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyh4LCB5LCBtcy50eXBlID09PSAndmF1bHRfY3Jvc3NvdmVyJyA/IDUgOiAzLjUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIC8vIFNraXAgZGVuc2UgZG91YmxpbmcgbGFiZWxzIG9uIHRpbnkgdmlld3BvcnRzIGV4Y2VwdCBjcm9zc292ZXIgJiBpbnRlcmVzdF9jcm9zc292ZXJcbiAgICAgIGlmIChjb21wYWN0ICYmIG1zLnR5cGUgPT09ICdkb3VibGluZycgJiYgbXMudmF1bHRJZCA9PT0gJ0InKSB7XG4gICAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICBsZXQgbGFiZWxZID0geSAtIDE1O1xuICAgICAgZm9yIChsZXQgYXR0ZW1wdCA9IDA7IGF0dGVtcHQgPCA1OyBhdHRlbXB0KyspIHtcbiAgICAgICAgY29uc3QgY29sbGlkZXMgPSBwbGFjZWQuc29tZShcbiAgICAgICAgICAocCkgPT4gTWF0aC5hYnMocC54IC0geCkgPCA2MiAmJiBNYXRoLmFicyhwLnkgLSBsYWJlbFkpIDwgMjJcbiAgICAgICAgKTtcbiAgICAgICAgaWYgKCFjb2xsaWRlcykgYnJlYWs7XG4gICAgICAgIGxhYmVsWSAtPSAyMTtcbiAgICAgIH1cbiAgICAgIGxhYmVsWSA9IE1hdGgubWF4KHRoaXMucGFkLnRvcCArIDEyLCBsYWJlbFkpO1xuICAgICAgcGxhY2VkLnB1c2goeyB4LCB5OiBsYWJlbFkgfSk7XG5cbiAgICAgIGN0eC5mb250ID0gYGJvbGQgJHtjb21wYWN0ID8gOSA6IDEwfXB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgICBjb25zdCB0dyA9IGN0eC5tZWFzdXJlVGV4dChtcy5zaG9ydExhYmVsKS53aWR0aDtcbiAgICAgIGNvbnN0IGJ4ID0gTWF0aC5tYXgoXG4gICAgICAgIHRoaXMucGFkLmxlZnQgKyA0LFxuICAgICAgICBNYXRoLm1pbih0aGlzLndpZHRoIC0gdGhpcy5wYWQucmlnaHQgLSB0dyAtIDEyLCB4IC0gdHcgLyAyIC0gNSlcbiAgICAgICk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg3LCAxNCwgMjgsIDAuOTApJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IG1zLmNvbG9yO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgICByb3VuZFJlY3QoY3R4LCBieCwgbGFiZWxZIC0gOCwgdHcgKyAxMCwgMTYsIDQpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9IG1zLmNvbG9yO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgIGN0eC5maWxsVGV4dChtcy5zaG9ydExhYmVsLCBieCArIDUsIGxhYmVsWSk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0VmZmVjdHMoKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGFydGljbGVzKSB7XG4gICAgICBjb25zdCBhbHBoYSA9IE1hdGgubWF4KDAsIDEgLSBwLmxpZmUgLyBwLm1heExpZmUpO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IGFscGhhO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHAuY29sb3I7XG4gICAgICBjdHguc2hhZG93Q29sb3IgPSBwLmNvbG9yO1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSA4O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhwLngsIHAueSwgcC5zaXplICogYWxwaGEsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIGZvciAoY29uc3QgYyBvZiB0aGlzLmNhbGxvdXRzKSB7XG4gICAgICBjb25zdCBwcm9ncmVzcyA9IGMubGlmZSAvIGMubWF4TGlmZTtcbiAgICAgIGNvbnN0IGFscGhhID0gcHJvZ3Jlc3MgPCAwLjcgPyAxIDogKDEgLSBwcm9ncmVzcykgLyAwLjM7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gTWF0aC5tYXgoMCwgYWxwaGEpO1xuICAgICAgY3R4LmZvbnQgPSAnYm9sZCAxMnB4IFwiQ2hha3JhUGV0Y2hcIiwgc2Fucy1zZXJpZic7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyMwNjBjMTgnO1xuICAgICAgY3R4LmZpbGxUZXh0KGMudGV4dCwgYy54ICsgMSwgYy55ICsgMSk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYy5jb2xvcjtcbiAgICAgIGN0eC5maWxsVGV4dChjLnRleHQsIGMueCwgYy55KTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICB9XG59XG5cbmZ1bmN0aW9uIG5pY2VDZWlsaW5nKHZhbDogbnVtYmVyKTogbnVtYmVyIHtcbiAgaWYgKHZhbCA8PSAwKSByZXR1cm4gMTAwMDA7XG4gIGNvbnN0IGV4cCA9IE1hdGguZmxvb3IoTWF0aC5sb2cxMCh2YWwpKTtcbiAgY29uc3QgcG93ID0gTWF0aC5wb3coMTAsIGV4cCk7XG4gIGNvbnN0IGZyYWMgPSB2YWwgLyBwb3c7XG4gIGxldCBuaWNlOiBudW1iZXI7XG4gIGlmIChmcmFjIDw9IDEuMikgbmljZSA9IDEuMjtcbiAgZWxzZSBpZiAoZnJhYyA8PSAxLjUpIG5pY2UgPSAxLjU7XG4gIGVsc2UgaWYgKGZyYWMgPD0gMikgbmljZSA9IDI7XG4gIGVsc2UgaWYgKGZyYWMgPD0gMi41KSBuaWNlID0gMi41O1xuICBlbHNlIGlmIChmcmFjIDw9IDMpIG5pY2UgPSAzO1xuICBlbHNlIGlmIChmcmFjIDw9IDQpIG5pY2UgPSA0O1xuICBlbHNlIGlmIChmcmFjIDw9IDUpIG5pY2UgPSA1O1xuICBlbHNlIGlmIChmcmFjIDw9IDYpIG5pY2UgPSA2O1xuICBlbHNlIGlmIChmcmFjIDw9IDgpIG5pY2UgPSA4O1xuICBlbHNlIG5pY2UgPSAxMDtcbiAgcmV0dXJuIG5pY2UgKiBwb3c7XG59XG5cbmZ1bmN0aW9uIHJvdW5kUmVjdChcbiAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gIHg6IG51bWJlcixcbiAgeTogbnVtYmVyLFxuICB3OiBudW1iZXIsXG4gIGg6IG51bWJlcixcbiAgcjogbnVtYmVyXG4pOiB2b2lkIHtcbiAgY3R4LmJlZ2luUGF0aCgpO1xuICBjdHgubW92ZVRvKHggKyByLCB5KTtcbiAgY3R4LmxpbmVUbyh4ICsgdyAtIHIsIHkpO1xuICBjdHgucXVhZHJhdGljQ3VydmVUbyh4ICsgdywgeSwgeCArIHcsIHkgKyByKTtcbiAgY3R4LmxpbmVUbyh4ICsgdywgeSArIGggLSByKTtcbiAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oeCArIHcsIHkgKyBoLCB4ICsgdyAtIHIsIHkgKyBoKTtcbiAgY3R4LmxpbmVUbyh4ICsgciwgeSArIGgpO1xuICBjdHgucXVhZHJhdGljQ3VydmVUbyh4LCB5ICsgaCwgeCwgeSArIGggLSByKTtcbiAgY3R4LmxpbmVUbyh4LCB5ICsgcik7XG4gIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKHgsIHksIHggKyByLCB5KTtcbiAgY3R4LmNsb3NlUGF0aCgpO1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5pbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgQ2hhcnRSZW5kZXJlciB9IGZyb20gJy4vY2hhcnRSZW5kZXJlcic7XG5pbXBvcnQge1xuICBCQVNFX0FHRSxcbiAgY29tcHV0ZVZhdWx0U2VyaWVzLFxuICBjcmVhdGVEZWZhdWx0U2hvY2tzLFxuICBERUZBVUxUX1ZBVUxUX0EsXG4gIERFRkFVTFRfVkFVTFRfQixcbiAgZGV0ZWN0TWlsZXN0b25lcyxcbiAgZm9ybWF0Q3VycmVuY3ksXG4gIGZyZXF1ZW5jeUxhYmVsLFxuICBQUkVTRVRTLFxuICBydWxlT2Y3MixcbiAgVE9UQUxfTU9OVEhTLFxuICBUT1RBTF9ZRUFSUyxcbn0gZnJvbSAnLi9maW5hbmNlJztcbmltcG9ydCB0eXBlIHtcbiAgQ29tcG91bmRpbmdGcmVxdWVuY3ksXG4gIEdhbWVIYW5kbGUsXG4gIEdhbWVTdGF0ZVNuYXBzaG90LFxuICBNaWxlc3RvbmVFdmVudCxcbiAgTW9udGhQb2ludCxcbiAgUmF0ZVNob2NrRXZlbnQsXG4gIFNjcmVlblN0YXRlLFxuICBTbmFwc2hvdENhcmQsXG4gIFZhdWx0Q29uZmlnLFxufSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgU1BFRURfT1BUSU9OUyA9IFsxLCAyLCA0XTtcbmNvbnN0IE1PTlRIU19QRVJfU0VDT05EX0JBU0UgPSAyNDsgLy8gMiB5ZWFycyBwZXIgc2Vjb25kIGF0IDF4IC0+IDIwcyBmdWxsIDQwLXlyIHJhY2VcblxuY2xhc3MgQ29tcG91bmRUaW1lVmF1bHRBcHAge1xuICBwcml2YXRlIGF1ZGlvID0gY3JlYXRlQXVkaW8oe1xuICAgIGJnbVZvbHVtZTogMC4yNCxcbiAgICBzZnhWb2x1bWU6IDAuNTUsXG4gICAgbXV0ZVN0b3JhZ2VLZXk6ICdjdHZfbXV0ZWQnLFxuICB9KTtcbiAgcHJpdmF0ZSBhdWRpb1JlYWR5ID0gZmFsc2U7XG4gIHByaXZhdGUgYXVkaW9VbmxvY2tlZCA9IGZhbHNlO1xuXG4gIHByaXZhdGUgY2hhcnQ6IENoYXJ0UmVuZGVyZXI7XG5cbiAgcHJpdmF0ZSBzY3JlZW46IFNjcmVlblN0YXRlID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBwbGF5aW5nID0gZmFsc2U7XG4gIHByaXZhdGUgc3BlZWRJZHggPSAwO1xuICBwcml2YXRlIGN1cnJlbnRNb250aCA9IDA7XG4gIHByaXZhdGUgZWxhcHNlZFRpbWUgPSAwO1xuICBwcml2YXRlIGJlc3RTY29yZSA9IDA7XG4gIHByaXZhdGUgc2NvcmUgPSAwO1xuXG4gIHByaXZhdGUgcHJlc2V0SWQgPSAnY2xhc3NpYyc7XG4gIHByaXZhdGUgdGFyZ2V0V2VhbHRoID0gNzUwMDAwO1xuICBwcml2YXRlIHNob3dTaW1wbGUgPSBmYWxzZTtcbiAgcHJpdmF0ZSBzaG93UHJpbmNpcGFsID0gdHJ1ZTtcbiAgcHJpdmF0ZSByYXRlU2hvY2tzRW5hYmxlZCA9IGZhbHNlO1xuXG4gIHByaXZhdGUgdmF1bHRBOiBWYXVsdENvbmZpZyA9IHsgLi4uREVGQVVMVF9WQVVMVF9BIH07XG4gIHByaXZhdGUgdmF1bHRCOiBWYXVsdENvbmZpZyA9IHsgLi4uREVGQVVMVF9WQVVMVF9CIH07XG4gIHByaXZhdGUgYWN0aXZlVGFiOiAnQScgfCAnQicgPSAnQSc7XG5cbiAgcHJpdmF0ZSBzaG9ja3M6IFJhdGVTaG9ja0V2ZW50W10gPSBjcmVhdGVEZWZhdWx0U2hvY2tzKCk7XG4gIHByaXZhdGUgYWN0aXZlU2hvY2s6IFJhdGVTaG9ja0V2ZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc2hvY2tzUmVzb2x2ZWRDb3VudCA9IDA7XG5cbiAgcHJpdmF0ZSBzZXJpZXNBOiBNb250aFBvaW50W10gPSBbXTtcbiAgcHJpdmF0ZSBzZXJpZXNCOiBNb250aFBvaW50W10gPSBbXTtcbiAgcHJpdmF0ZSBtaWxlc3RvbmVzOiBNaWxlc3RvbmVFdmVudFtdID0gW107XG4gIHByaXZhdGUgZmlyZWRNaWxlc3RvbmVJZHMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcHJpdmF0ZSBzbmFwc2hvdHM6IFNuYXBzaG90Q2FyZFtdID0gW107XG4gIHByaXZhdGUgaGlnaGxpZ2h0WWVhcjogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaG92ZXJNb250aDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG5cbiAgcHJpdmF0ZSByYWZJZCA9IDA7XG4gIHByaXZhdGUgbGFzdFRzID0gMDtcbiAgcHJpdmF0ZSBwcmV2R2FtZXBhZFBsYXkgPSBmYWxzZTtcblxuICAvLyBET00gRWxlbWVudHNcbiAgcHJpdmF0ZSBlbCA9IHtcbiAgICBjYW52YXM6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaGFydC1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudCxcbiAgICBjaGFydEZyYW1lOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2hhcnQtZnJhbWUnKSBhcyBIVE1MRWxlbWVudCxcbiAgICB0b29sdGlwOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2hhcnQtdG9vbHRpcCcpIGFzIEhUTUxFbGVtZW50LFxuICAgIHByZXNldFN0cmlwOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncHJlc2V0LXN0cmlwJykgYXMgSFRNTEVsZW1lbnQsXG4gICAgcHJlc2V0U3ViOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncHJlc2V0LXN1YnRpdGxlJykgYXMgSFRNTEVsZW1lbnQsXG4gICAgYnRuTXV0ZTogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tdXRlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQsXG4gICAgYnRuUmVzZXQ6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVzZXQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudCxcbiAgICBidG5QbGF5OiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBsYXknKSBhcyBIVE1MQnV0dG9uRWxlbWVudCxcbiAgICBidG5TcGVlZDogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zcGVlZCcpIGFzIEhUTUxCdXR0b25FbGVtZW50LFxuICAgIHNjcnViYmVyOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGltZWxpbmUtc2NydWJiZXInKSBhcyBIVE1MSW5wdXRFbGVtZW50LFxuICAgIHNjcnViQ3VycmVudDogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NjcnViLWN1cnJlbnQnKSBhcyBIVE1MRWxlbWVudCxcbiAgICB0b2dnbGVQcmluY2lwYWw6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0b2dnbGUtcHJpbmNpcGFsJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQsXG4gICAgdG9nZ2xlU2ltcGxlOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndG9nZ2xlLXNpbXBsZScpIGFzIEhUTUxCdXR0b25FbGVtZW50LFxuICAgIHRvZ2dsZVNob2NrczogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RvZ2dsZS1zaG9ja3MnKSBhcyBIVE1MQnV0dG9uRWxlbWVudCxcbiAgICBidG5TbmFwc2hvdDogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zbmFwc2hvdCcpIGFzIEhUTUxCdXR0b25FbGVtZW50LFxuICAgIGxlZ1ByaW5jaXBhbDogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xlZy1wcmluY2lwYWwnKSBhcyBIVE1MRWxlbWVudCxcbiAgICBsZWdTaW1wbGU6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZWctc2ltcGxlJykgYXMgSFRNTEVsZW1lbnQsXG4gICAga3BpVmFsQTogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS12YWwtYScpIGFzIEhUTUxFbGVtZW50LFxuICAgIGtwaVByaW5BOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgna3BpLXByaW4tYScpIGFzIEhUTUxFbGVtZW50LFxuICAgIGtwaUludEE6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdrcGktaW50LWEnKSBhcyBIVE1MRWxlbWVudCxcbiAgICBrcGlSNzJBOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgna3BpLXI3Mi1hJykgYXMgSFRNTEVsZW1lbnQsXG4gICAga3BpVmFsQjogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS12YWwtYicpIGFzIEhUTUxFbGVtZW50LFxuICAgIGtwaVByaW5COiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgna3BpLXByaW4tYicpIGFzIEhUTUxFbGVtZW50LFxuICAgIGtwaUludEI6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdrcGktaW50LWInKSBhcyBIVE1MRWxlbWVudCxcbiAgICBrcGlSNzJCOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgna3BpLXI3Mi1iJykgYXMgSFRNTEVsZW1lbnQsXG4gICAga3BpWWVhcjogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS15ZWFyJykgYXMgSFRNTEVsZW1lbnQsXG4gICAga3BpQWdlOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgna3BpLWFnZScpIGFzIEhUTUxFbGVtZW50LFxuICAgIGtwaUxlYWQ6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdrcGktbGVhZCcpIGFzIEhUTUxFbGVtZW50LFxuICAgIHRhYkE6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0YWItdmF1bHQtYScpIGFzIEhUTUxCdXR0b25FbGVtZW50LFxuICAgIHRhYkI6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0YWItdmF1bHQtYicpIGFzIEhUTUxCdXR0b25FbGVtZW50LFxuICAgIHRhYk1ldGFBOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGFiLW1ldGEtYScpIGFzIEhUTUxFbGVtZW50LFxuICAgIHRhYk1ldGFCOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGFiLW1ldGEtYicpIGFzIEhUTUxFbGVtZW50LFxuICAgIGNvbnRyb2xDYXJkOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmF1bHQtY29udHJvbC1jYXJkJykgYXMgSFRNTEVsZW1lbnQsXG4gICAgc2xpZGVyRGVwb3NpdDogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NsaWRlci1kZXBvc2l0JykgYXMgSFRNTElucHV0RWxlbWVudCxcbiAgICBvdXREZXBvc2l0OiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnb3V0LWRlcG9zaXQnKSBhcyBIVE1MT3V0cHV0RWxlbWVudCxcbiAgICBzbGlkZXJBcHk6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzbGlkZXItYXB5JykgYXMgSFRNTElucHV0RWxlbWVudCxcbiAgICBvdXRBcHk6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdvdXQtYXB5JykgYXMgSFRNTE91dHB1dEVsZW1lbnQsXG4gICAgc2xpZGVyU3RhcnRBZ2U6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzbGlkZXItc3RhcnQtYWdlJykgYXMgSFRNTElucHV0RWxlbWVudCxcbiAgICBvdXRTdGFydEFnZTogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ291dC1zdGFydC1hZ2UnKSBhcyBIVE1MT3V0cHV0RWxlbWVudCxcbiAgICBmcmVxR3JpZDogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZyZXEtZ3JpZCcpIGFzIEhUTUxFbGVtZW50LFxuICAgIHI3MkZvcm11bGE6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyNzItZm9ybXVsYScpIGFzIEhUTUxFbGVtZW50LFxuICAgIHI3Mk5vdGU6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyNzItbm90ZScpIGFzIEhUTUxFbGVtZW50LFxuICAgIHNuYXBDb3VudDogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NuYXAtY291bnQnKSBhcyBIVE1MRWxlbWVudCxcbiAgICBzbmFwTGlzdDogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NuYXAtbGlzdCcpIGFzIEhUTUxFbGVtZW50LFxuICAgIHNob2NrQmFubmVyOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2hvY2stYmFubmVyJykgYXMgSFRNTEVsZW1lbnQsXG4gICAgc2hvY2tUaXRsZTogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Nob2NrLXRpdGxlJykgYXMgSFRNTEVsZW1lbnQsXG4gICAgc2hvY2tEZXNjOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2hvY2stZGVzYycpIGFzIEhUTUxFbGVtZW50LFxuICAgIGJ0blNob2NrUmVzdW1lOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXNob2NrLXJlc3VtZScpIGFzIEhUTUxCdXR0b25FbGVtZW50LFxuICAgIHRpdGxlT3ZlcmxheTogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLW92ZXJsYXknKSBhcyBIVE1MRWxlbWVudCxcbiAgICBidG5TdGFydEdhbWU6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhcnQtZ2FtZScpIGFzIEhUTUxCdXR0b25FbGVtZW50LFxuICAgIHRpdGxlSGludDogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLWhpbnQnKSBhcyBIVE1MRWxlbWVudCxcbiAgICBzdW1tYXJ5T3ZlcmxheTogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktb3ZlcmxheScpIGFzIEhUTUxFbGVtZW50LFxuICAgIHN1bW1hcnlXaW5uZXI6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW1tYXJ5LXdpbm5lcicpIGFzIEhUTUxFbGVtZW50LFxuICAgIHN1bW1hcnlHcmFkZTogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktZ3JhZGUnKSBhcyBIVE1MRWxlbWVudCxcbiAgICBzdW1tYXJ5R3JpZDogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktZ3JpZCcpIGFzIEhUTUxFbGVtZW50LFxuICAgIHN1bW1hcnlJbnNpZ2h0OiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtbWFyeS1pbnNpZ2h0JykgYXMgSFRNTEVsZW1lbnQsXG4gICAgYnRuU3VtbWFyeUluc3BlY3Q6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3VtbWFyeS1pbnNwZWN0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQsXG4gICAgYnRuU3VtbWFyeVNob2NrOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN1bW1hcnktc2hvY2snKSBhcyBIVE1MQnV0dG9uRWxlbWVudCxcbiAgICBidG5TdW1tYXJ5UmVwbGF5OiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN1bW1hcnktcmVwbGF5JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQsXG4gIH07XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5jaGFydCA9IG5ldyBDaGFydFJlbmRlcmVyKHRoaXMuZWwuY2FudmFzKTtcbiAgICB0aGlzLmJ1aWxkUHJlc2V0QnV0dG9ucygpO1xuICAgIHRoaXMucmVjb21wdXRlU2VyaWVzKCk7XG4gICAgdGhpcy5zeW5jQ29udHJvbHNGcm9tVmF1bHQoKTtcbiAgICB0aGlzLmJpbmRFdmVudHMoKTtcbiAgICB0aGlzLnVwZGF0ZURldmljZUNvcHkoKTtcbiAgICB0aGlzLmV4cG9zZVdpbmRvd0hhbmRsZSgpO1xuICAgIHRoaXMuaW5pdEFzeW5jKCk7XG5cbiAgICAvLyBTaG93IGFuIGVuZ2FnaW5nIG1pZC1jdXJ2ZSBwcmV2aWV3IGJlaGluZCB0aGUgdGl0bGUgc2NyZWVuXG4gICAgdGhpcy5jdXJyZW50TW9udGggPSAzMDA7XG4gICAgdGhpcy51cGRhdGVUZWxlbWV0cnlVSSgpO1xuXG4gICAgdGhpcy5sYXN0VHMgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICB0aGlzLmxvb3AodGhpcy5sYXN0VHMpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBpbml0QXN5bmMoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdHJ5IHtcbiAgICAgIHRoaXMuYmVzdFNjb3JlID0gYXdhaXQgbG9hZFN0YXRlPG51bWJlcj4oJ2N0dl9iZXN0X3Njb3JlJywgMCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICB0aGlzLmJlc3RTY29yZSA9IDA7XG4gICAgfVxuXG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGRvY3VtZW50LmZvbnRzLnJlYWR5O1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gSWdub3JlIGZvbnQgbG9hZCBlcnJvcnNcbiAgICB9XG5cbiAgICB0cnkge1xuICAgICAgYXdhaXQgdGhpcy5hdWRpby5sb2FkKHtcbiAgICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL2JnbV9maW50ZWNoLm1wMycsXG4gICAgICAgIGNsaWNrOiAnYXNzZXRzL2F1ZGlvL3NmeF9jbGljay53YXYnLFxuICAgICAgICBtaWxlc3RvbmU6ICdhc3NldHMvYXVkaW8vc2Z4X21pbGVzdG9uZS53YXYnLFxuICAgICAgICBjcm9zc292ZXI6ICdhc3NldHMvYXVkaW8vc2Z4X2Nyb3Nzb3Zlci53YXYnLFxuICAgICAgICByYXRlRHJvcDogJ2Fzc2V0cy9hdWRpby9zZnhfcmF0ZV9kcm9wLndhdicsXG4gICAgICAgIHNuYXBzaG90OiAnYXNzZXRzL2F1ZGlvL3NmeF9zbmFwc2hvdC53YXYnLFxuICAgICAgICB2aWN0b3J5OiAnYXNzZXRzL2F1ZGlvL3NmeF92aWN0b3J5LndhdicsXG4gICAgICB9KTtcbiAgICAgIHRoaXMuYXVkaW9SZWFkeSA9IHRydWU7XG4gICAgICB0aGlzLnVwZGF0ZU11dGVJY29uKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICB0aGlzLmF1ZGlvUmVhZHkgPSBmYWxzZTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVubG9ja0F1ZGlvKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmF1ZGlvVW5sb2NrZWQpIHJldHVybjtcbiAgICB0aGlzLmF1ZGlvVW5sb2NrZWQgPSB0cnVlO1xuICAgIHRyeSB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgICAgaWYgKHRoaXMuYXVkaW9SZWFkeSAmJiAhdGhpcy5hdWRpby5pc011dGVkKCkpIHtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yNCwgZmFkZU1zOiA2MDAgfSk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBJZ25vcmUgYXVkaW8gdW5sb2NrIGVycm9ycyBpbiBoZWFkbGVzcyBicm93c2Vyc1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcGxheVNmeChcbiAgICBrZXk6ICdjbGljaycgfCAnbWlsZXN0b25lJyB8ICdjcm9zc292ZXInIHwgJ3JhdGVEcm9wJyB8ICdzbmFwc2hvdCcgfCAndmljdG9yeScsXG4gICAgdm9sdW1lID0gMC41NVxuICApOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuYXVkaW9VbmxvY2tlZCB8fCAhdGhpcy5hdWRpb1JlYWR5IHx8IHRoaXMuYXVkaW8uaXNNdXRlZCgpKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVNmeChrZXksIHsgdm9sdW1lLCBtaW5HYXBNczogNDAgfSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBJZ25vcmUgcGxheWJhY2sgZXJyb3JzXG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVNdXRlSWNvbigpOiB2b2lkIHtcbiAgICB0aGlzLmVsLmJ0bk11dGUudGV4dENvbnRlbnQgPSB0aGlzLmF1ZGlvLmlzTXV0ZWQoKSA/ICdNdXRlZCcgOiAnQXVkaW8gT24nO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVEZXZpY2VDb3B5KCk6IHZvaWQge1xuICAgIGlmICh3aW5kb3cubWF0Y2hNZWRpYSgnKHBvaW50ZXI6IGNvYXJzZSknKS5tYXRjaGVzKSB7XG4gICAgICB0aGlzLmVsLnRpdGxlSGludC50ZXh0Q29udGVudCA9XG4gICAgICAgICdUYXAgc2xpZGVycyB0byB0dW5lIHZhdWx0cyBcdTAwQjcgRHJhZyBhY3Jvc3MgY2hhcnQgdG8gaW5zcGVjdCB2YWx1ZXMnO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRQcmVzZXRCdXR0b25zKCk6IHZvaWQge1xuICAgIHRoaXMuZWwucHJlc2V0U3RyaXAuaW5uZXJIVE1MID0gJyc7XG4gICAgZm9yIChjb25zdCBwcmVzZXQgb2YgUFJFU0VUUykge1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG4uY2xhc3NOYW1lID0gYHByZXNldC1idG4ke3ByZXNldC5pZCA9PT0gdGhpcy5wcmVzZXRJZCA/ICcgYWN0aXZlJyA6ICcnfWA7XG4gICAgICBidG4uZGF0YXNldC5wcmVzZXQgPSBwcmVzZXQuaWQ7XG4gICAgICBidG4udGV4dENvbnRlbnQgPSBwcmVzZXQuc2hvcnRMYWJlbDtcbiAgICAgIGJ0bi50aXRsZSA9IHByZXNldC5kZXNjcmlwdGlvbjtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy51bmxvY2tBdWRpbygpO1xuICAgICAgICB0aGlzLnBsYXlTZngoJ2NsaWNrJywgMC40KTtcbiAgICAgICAgdGhpcy5zZWxlY3RQcmVzZXQocHJlc2V0LmlkKTtcbiAgICAgIH0pO1xuICAgICAgdGhpcy5lbC5wcmVzZXRTdHJpcC5hcHBlbmRDaGlsZChidG4pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzZWxlY3RQcmVzZXQoaWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IHByZXNldCA9IFBSRVNFVFMuZmluZCgocCkgPT4gcC5pZCA9PT0gaWQpO1xuICAgIGlmICghcHJlc2V0KSByZXR1cm47XG4gICAgdGhpcy5wcmVzZXRJZCA9IHByZXNldC5pZDtcbiAgICB0aGlzLnRhcmdldFdlYWx0aCA9IHByZXNldC50YXJnZXRXZWFsdGg7XG4gICAgdGhpcy52YXVsdEEgPSB7IC4uLkRFRkFVTFRfVkFVTFRfQSwgLi4ucHJlc2V0LnZhdWx0QSB9O1xuICAgIHRoaXMudmF1bHRCID0geyAuLi5ERUZBVUxUX1ZBVUxUX0IsIC4uLnByZXNldC52YXVsdEIgfTtcbiAgICB0aGlzLnNob3dTaW1wbGUgPSBwcmVzZXQuc2hvd1NpbXBsZTtcbiAgICB0aGlzLnNob3dQcmluY2lwYWwgPSBwcmVzZXQuc2hvd1ByaW5jaXBhbDtcbiAgICB0aGlzLnJhdGVTaG9ja3NFbmFibGVkID0gcHJlc2V0LnJhdGVTaG9ja3NFbmFibGVkO1xuICAgIHRoaXMuZWwucHJlc2V0U3ViLnRleHRDb250ZW50ID0gcHJlc2V0LmxhYmVsO1xuXG4gICAgY29uc3QgYnRucyA9IHRoaXMuZWwucHJlc2V0U3RyaXAucXVlcnlTZWxlY3RvckFsbCgnLnByZXNldC1idG4nKTtcbiAgICBidG5zLmZvckVhY2goKGIpID0+IHtcbiAgICAgIGNvbnN0IGVsID0gYiBhcyBIVE1MRWxlbWVudDtcbiAgICAgIGVsLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIGVsLmRhdGFzZXQucHJlc2V0ID09PSBpZCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnJlc2V0U2ltdWxhdGlvbih0cnVlKTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydEdhbWUoKTogdm9pZCB7XG4gICAgdGhpcy51bmxvY2tBdWRpbygpO1xuICAgIHRoaXMucGxheVNmeCgnY2xpY2snLCAwLjUpO1xuICAgIGlmICh0aGlzLmF1ZGlvUmVhZHkgJiYgIXRoaXMuYXVkaW8uaXNNdXRlZCgpKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjI0LCBmYWRlTXM6IDUwMCB9KTtcbiAgICB9XG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2FwcCcpPy5jbGFzc0xpc3QucmVtb3ZlKCd0aXRsZS1tb2RlJyk7XG4gICAgdGhpcy5lbC50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5lbC5zdW1tYXJ5T3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmNoYXJ0LnJlc2l6ZSgpO1xuICAgIHRoaXMucmVzZXRTaW11bGF0aW9uKHRydWUpO1xuICB9XG5cbiAgcHVibGljIHJlc2V0U2ltdWxhdGlvbihhdXRvUGxheSA9IGZhbHNlKTogdm9pZCB7XG4gICAgdGhpcy5jdXJyZW50TW9udGggPSAwO1xuICAgIHRoaXMucGxheWluZyA9IGF1dG9QbGF5ICYmIHRoaXMuc2NyZWVuID09PSAncGxheWluZyc7XG4gICAgdGhpcy5hY3RpdmVTaG9jayA9IG51bGw7XG4gICAgdGhpcy5zaG9ja3NSZXNvbHZlZENvdW50ID0gMDtcbiAgICB0aGlzLnNob2NrcyA9IGNyZWF0ZURlZmF1bHRTaG9ja3MoKTtcbiAgICB0aGlzLmZpcmVkTWlsZXN0b25lSWRzLmNsZWFyKCk7XG4gICAgdGhpcy5zbmFwc2hvdHMgPSBbXTtcbiAgICB0aGlzLmhpZ2hsaWdodFllYXIgPSBudWxsO1xuICAgIHRoaXMuc2NvcmUgPSAwO1xuICAgIHRoaXMuY2hhcnQuY2xlYXJFZmZlY3RzKCk7XG4gICAgdGhpcy5lbC5zaG9ja0Jhbm5lci5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsLnN1bW1hcnlPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuXG4gICAgdGhpcy5yZWNvbXB1dGVTZXJpZXMoKTtcbiAgICB0aGlzLnN5bmNDb250cm9sc0Zyb21WYXVsdCgpO1xuICAgIHRoaXMuc3luY1RvZ2dsZUJ1dHRvbnMoKTtcbiAgICB0aGlzLnJlbmRlclNuYXBzaG90TGlzdCgpO1xuICAgIHRoaXMudXBkYXRlVGVsZW1ldHJ5VUkoKTtcbiAgICB0aGlzLnVwZGF0ZVBsYXlCdXR0b24oKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVjb21wdXRlU2VyaWVzKCk6IHZvaWQge1xuICAgIHRoaXMuc2VyaWVzQSA9IGNvbXB1dGVWYXVsdFNlcmllcyhcbiAgICAgIHRoaXMudmF1bHRBLFxuICAgICAgdGhpcy5zaG9ja3MsXG4gICAgICB0aGlzLnJhdGVTaG9ja3NFbmFibGVkXG4gICAgKTtcbiAgICB0aGlzLnNlcmllc0IgPSBjb21wdXRlVmF1bHRTZXJpZXMoXG4gICAgICB0aGlzLnZhdWx0QixcbiAgICAgIHRoaXMuc2hvY2tzLFxuICAgICAgdGhpcy5yYXRlU2hvY2tzRW5hYmxlZFxuICAgICk7XG4gICAgdGhpcy5taWxlc3RvbmVzID0gZGV0ZWN0TWlsZXN0b25lcyhcbiAgICAgIHRoaXMuc2VyaWVzQSxcbiAgICAgIHRoaXMuc2VyaWVzQixcbiAgICAgIHRoaXMudmF1bHRBLFxuICAgICAgdGhpcy52YXVsdEIsXG4gICAgICB0aGlzLnNob2NrcyxcbiAgICAgIHRoaXMucmF0ZVNob2Nrc0VuYWJsZWRcbiAgICApO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRBY3RpdmVWYXVsdCgpOiBWYXVsdENvbmZpZyB7XG4gICAgcmV0dXJuIHRoaXMuYWN0aXZlVGFiID09PSAnQScgPyB0aGlzLnZhdWx0QSA6IHRoaXMudmF1bHRCO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jQ29udHJvbHNGcm9tVmF1bHQoKTogdm9pZCB7XG4gICAgY29uc3QgdiA9IHRoaXMuZ2V0QWN0aXZlVmF1bHQoKTtcbiAgICB0aGlzLmVsLnNsaWRlckRlcG9zaXQudmFsdWUgPSBTdHJpbmcodi5tb250aGx5RGVwb3NpdCk7XG4gICAgdGhpcy5lbC5vdXREZXBvc2l0LnRleHRDb250ZW50ID0gZm9ybWF0Q3VycmVuY3kodi5tb250aGx5RGVwb3NpdCk7XG5cbiAgICB0aGlzLmVsLnNsaWRlckFweS52YWx1ZSA9IFN0cmluZyh2LmFweSk7XG4gICAgdGhpcy5lbC5vdXRBcHkudGV4dENvbnRlbnQgPSBgJHt2LmFweS50b0ZpeGVkKDEpfSVgO1xuXG4gICAgdGhpcy5lbC5zbGlkZXJTdGFydEFnZS52YWx1ZSA9IFN0cmluZyh2LnN0YXJ0QWdlKTtcbiAgICBjb25zdCBzdGFydFlyID0gdi5zdGFydEFnZSAtIEJBU0VfQUdFO1xuICAgIHRoaXMuZWwub3V0U3RhcnRBZ2UudGV4dENvbnRlbnQgPSBgQWdlICR7di5zdGFydEFnZX0gKFlyICR7c3RhcnRZcn0pYDtcblxuICAgIHRoaXMuZWwuY29udHJvbENhcmQuY2xhc3NMaXN0LnRvZ2dsZSgnYW1iZXItbW9kZScsIHRoaXMuYWN0aXZlVGFiID09PSAnQicpO1xuICAgIHRoaXMuZWwudGFiQS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCB0aGlzLmFjdGl2ZVRhYiA9PT0gJ0EnKTtcbiAgICB0aGlzLmVsLnRhYkIuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgdGhpcy5hY3RpdmVUYWIgPT09ICdCJyk7XG4gICAgdGhpcy5lbC50YWJBLnNldEF0dHJpYnV0ZSgnYXJpYS1zZWxlY3RlZCcsIFN0cmluZyh0aGlzLmFjdGl2ZVRhYiA9PT0gJ0EnKSk7XG4gICAgdGhpcy5lbC50YWJCLnNldEF0dHJpYnV0ZSgnYXJpYS1zZWxlY3RlZCcsIFN0cmluZyh0aGlzLmFjdGl2ZVRhYiA9PT0gJ0InKSk7XG5cbiAgICB0aGlzLmVsLnRhYk1ldGFBLnRleHRDb250ZW50ID0gYCQke3RoaXMudmF1bHRBLm1vbnRobHlEZXBvc2l0fS9tbyBcdTAwQjcgJHt0aGlzLnZhdWx0QS5hcHkudG9GaXhlZCgxKX0lYDtcbiAgICB0aGlzLmVsLnRhYk1ldGFCLnRleHRDb250ZW50ID0gYCQke3RoaXMudmF1bHRCLm1vbnRobHlEZXBvc2l0fS9tbyBcdTAwQjcgJHt0aGlzLnZhdWx0Qi5hcHkudG9GaXhlZCgxKX0lYDtcblxuICAgIGNvbnN0IGZyZXFCdG5zID0gdGhpcy5lbC5mcmVxR3JpZC5xdWVyeVNlbGVjdG9yQWxsKCcuZnJlcS1idG4nKTtcbiAgICBmcmVxQnRucy5mb3JFYWNoKChiKSA9PiB7XG4gICAgICBjb25zdCBlbCA9IGIgYXMgSFRNTEVsZW1lbnQ7XG4gICAgICBlbC5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBlbC5kYXRhc2V0LmZyZXEgPT09IHYuZnJlcXVlbmN5KTtcbiAgICB9KTtcblxuICAgIC8vIFVwZGF0ZSBSdWxlIG9mIDcyIGluc2lnaHQgY2FyZFxuICAgIGNvbnN0IGRZZWFycyA9IHJ1bGVPZjcyKHYuYXB5KTtcbiAgICBjb25zdCBhY3RpdmVZZWFycyA9IE1hdGgubWF4KDEsIFRPVEFMX1lFQVJTIC0gKHYuc3RhcnRBZ2UgLSBCQVNFX0FHRSkpO1xuICAgIGNvbnN0IGRvdWJsaW5ncyA9IGFjdGl2ZVllYXJzIC8gZFllYXJzO1xuICAgIHRoaXMuZWwucjcyRm9ybXVsYS50ZXh0Q29udGVudCA9IGA3MiBcdTAwRjcgJHt2LmFweS50b0ZpeGVkKDEpfSA9ICR7ZFllYXJzLnRvRml4ZWQoMSl9IHlyc2A7XG4gICAgdGhpcy5lbC5yNzJOb3RlLnRleHRDb250ZW50ID0gYCR7di5uYW1lfSAoJHtmcmVxdWVuY3lMYWJlbCh2LmZyZXF1ZW5jeSl9KSBkb3VibGVzIH4ke2RvdWJsaW5ncy50b0ZpeGVkKDEpfVx1MDBENyBvdmVyICR7YWN0aXZlWWVhcnN9IGFjdGl2ZSB5ZWFycy5gO1xuXG4gICAgLy8gS1BJIFJ1bGUgb2YgNzIgYmFkZ2VzXG4gICAgdGhpcy5lbC5rcGlSNzJBLnRleHRDb250ZW50ID0gYDcyXHUwMEY3JHt0aGlzLnZhdWx0QS5hcHkudG9GaXhlZCgxKX0gPSAke3J1bGVPZjcyKHRoaXMudmF1bHRBLmFweSkudG9GaXhlZCgxKX15YDtcbiAgICB0aGlzLmVsLmtwaVI3MkIudGV4dENvbnRlbnQgPSBgNzJcdTAwRjcke3RoaXMudmF1bHRCLmFweS50b0ZpeGVkKDEpfSA9ICR7cnVsZU9mNzIodGhpcy52YXVsdEIuYXB5KS50b0ZpeGVkKDEpfXlgO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jVG9nZ2xlQnV0dG9ucygpOiB2b2lkIHtcbiAgICB0aGlzLmVsLnRvZ2dsZVByaW5jaXBhbC5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCB0aGlzLnNob3dQcmluY2lwYWwpO1xuICAgIHRoaXMuZWwudG9nZ2xlU2ltcGxlLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHRoaXMuc2hvd1NpbXBsZSk7XG4gICAgdGhpcy5lbC50b2dnbGVTaG9ja3MuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgdGhpcy5yYXRlU2hvY2tzRW5hYmxlZCk7XG4gICAgdGhpcy5lbC50b2dnbGVTaG9ja3MuY2xhc3NMaXN0LnRvZ2dsZSgnc2hvY2stb24nLCB0aGlzLnJhdGVTaG9ja3NFbmFibGVkKTtcbiAgICB0aGlzLmVsLmxlZ1ByaW5jaXBhbC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhdGhpcy5zaG93UHJpbmNpcGFsKTtcbiAgICB0aGlzLmVsLmxlZ1NpbXBsZS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhdGhpcy5zaG93U2ltcGxlKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlUGxheUJ1dHRvbigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5wbGF5aW5nKSB7XG4gICAgICB0aGlzLmVsLmJ0blBsYXkudGV4dENvbnRlbnQgPSAnXHUyNzVBXHUyNzVBIFBhdXNlJztcbiAgICAgIHRoaXMuZWwuYnRuUGxheS5jbGFzc0xpc3QuYWRkKCdwYXVzZWQnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5lbC5idG5QbGF5LnRleHRDb250ZW50ID1cbiAgICAgICAgdGhpcy5jdXJyZW50TW9udGggPj0gVE9UQUxfTU9OVEhTID8gJ1x1MjFCQSBSZXBsYXknIDogJ1x1MjVCNiBQbGF5JztcbiAgICAgIHRoaXMuZWwuYnRuUGxheS5jbGFzc0xpc3QucmVtb3ZlKCdwYXVzZWQnKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZVRlbGVtZXRyeVVJKCk6IHZvaWQge1xuICAgIGNvbnN0IG0gPSBNYXRoLm1heCgwLCBNYXRoLm1pbihUT1RBTF9NT05USFMsIE1hdGguZmxvb3IodGhpcy5jdXJyZW50TW9udGgpKSk7XG4gICAgY29uc3QgcHRBID0gdGhpcy5zZXJpZXNBW21dO1xuICAgIGNvbnN0IHB0QiA9IHRoaXMuc2VyaWVzQlttXTtcblxuICAgIHRoaXMuZWwua3BpVmFsQS50ZXh0Q29udGVudCA9IGZvcm1hdEN1cnJlbmN5KHB0QS5iYWxhbmNlKTtcbiAgICB0aGlzLmVsLmtwaVByaW5BLnRleHRDb250ZW50ID0gYFByaW4gJHtmb3JtYXRDdXJyZW5jeShwdEEucHJpbmNpcGFsLCB0cnVlKX1gO1xuICAgIHRoaXMuZWwua3BpSW50QS50ZXh0Q29udGVudCA9IGBJbnQgKyR7Zm9ybWF0Q3VycmVuY3kocHRBLmludGVyZXN0LCB0cnVlKX1gO1xuXG4gICAgdGhpcy5lbC5rcGlWYWxCLnRleHRDb250ZW50ID0gZm9ybWF0Q3VycmVuY3kocHRCLmJhbGFuY2UpO1xuICAgIHRoaXMuZWwua3BpUHJpbkIudGV4dENvbnRlbnQgPSBgUHJpbiAke2Zvcm1hdEN1cnJlbmN5KHB0Qi5wcmluY2lwYWwsIHRydWUpfWA7XG4gICAgdGhpcy5lbC5rcGlJbnRCLnRleHRDb250ZW50ID0gYEludCArJHtmb3JtYXRDdXJyZW5jeShwdEIuaW50ZXJlc3QsIHRydWUpfWA7XG5cbiAgICBjb25zdCB5ciA9IHB0QS55ZWFyO1xuICAgIHRoaXMuZWwua3BpWWVhci50ZXh0Q29udGVudCA9IGBZRUFSICR7eXIudG9GaXhlZCgxKX1gO1xuICAgIHRoaXMuZWwua3BpQWdlLnRleHRDb250ZW50ID0gYEFHRSAke01hdGguZmxvb3IocHRBLmFnZSl9IFx1MDBCNyBBUFkgJHtwdEEuZWZmZWN0aXZlQXB5LnRvRml4ZWQoMSl9JWA7XG5cbiAgICBjb25zdCBkaWZmID0gcHRBLmJhbGFuY2UgLSBwdEIuYmFsYW5jZTtcbiAgICBpZiAoTWF0aC5hYnMoZGlmZikgPCA1MCkge1xuICAgICAgdGhpcy5lbC5rcGlMZWFkLnRleHRDb250ZW50ID0gJ05FQ0sgJiBORUNLJztcbiAgICAgIHRoaXMuZWwua3BpTGVhZC5jbGFzc0xpc3QucmVtb3ZlKCdhbWJlcicpO1xuICAgIH0gZWxzZSBpZiAoZGlmZiA+IDApIHtcbiAgICAgIHRoaXMuZWwua3BpTGVhZC50ZXh0Q29udGVudCA9IGBWQVVMVCBBICske2Zvcm1hdEN1cnJlbmN5KGRpZmYsIHRydWUpfWA7XG4gICAgICB0aGlzLmVsLmtwaUxlYWQuY2xhc3NMaXN0LnJlbW92ZSgnYW1iZXInKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5lbC5rcGlMZWFkLnRleHRDb250ZW50ID0gYFZBVUxUIEIgKyR7Zm9ybWF0Q3VycmVuY3koLWRpZmYsIHRydWUpfWA7XG4gICAgICB0aGlzLmVsLmtwaUxlYWQuY2xhc3NMaXN0LmFkZCgnYW1iZXInKTtcbiAgICB9XG5cbiAgICB0aGlzLmVsLnNjcnViYmVyLnZhbHVlID0gU3RyaW5nKG0pO1xuICAgIHRoaXMuZWwuc2NydWJDdXJyZW50LnRleHRDb250ZW50ID0gYFllYXIgJHt5ci50b0ZpeGVkKDEpfSAoQWdlICR7TWF0aC5mbG9vcihwdEEuYWdlKX0pYDtcbiAgfVxuXG4gIHB1YmxpYyBjYXB0dXJlU25hcHNob3QoXG4gICAgY3VzdG9tVGl0bGU/OiBzdHJpbmcsXG4gICAgYmFkZ2UgPSAnTUFOVUFMJyxcbiAgICBhY2NlbnQ6IFNuYXBzaG90Q2FyZFsnYWNjZW50J10gPSAnY3lhbicsXG4gICAgbm90ZT86IHN0cmluZ1xuICApOiB2b2lkIHtcbiAgICBjb25zdCBtID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oVE9UQUxfTU9OVEhTLCBNYXRoLmZsb29yKHRoaXMuY3VycmVudE1vbnRoKSkpO1xuICAgIGNvbnN0IHB0QSA9IHRoaXMuc2VyaWVzQVttXTtcbiAgICBjb25zdCBwdEIgPSB0aGlzLnNlcmllc0JbbV07XG4gICAgY29uc3QgY2FyZDogU25hcHNob3RDYXJkID0ge1xuICAgICAgaWQ6IGBzbmFwXyR7RGF0ZS5ub3coKX1fJHtNYXRoLnJhbmRvbSgpLnRvU3RyaW5nKDM2KS5zbGljZSgyLCA2KX1gLFxuICAgICAgdGl0bGU6IGN1c3RvbVRpdGxlID8/IGBZZWFyICR7cHRBLnllYXIudG9GaXhlZCgxKX0gU25hcHNob3RgLFxuICAgICAgYmFkZ2UsXG4gICAgICB5ZWFyOiBwdEEueWVhcixcbiAgICAgIGFnZTogTWF0aC5mbG9vcihwdEEuYWdlKSxcbiAgICAgIHZhdWx0QUJhbGFuY2U6IHB0QS5iYWxhbmNlLFxuICAgICAgdmF1bHRBUHJpbmNpcGFsOiBwdEEucHJpbmNpcGFsLFxuICAgICAgdmF1bHRBSW50ZXJlc3Q6IHB0QS5pbnRlcmVzdCxcbiAgICAgIHZhdWx0QkJhbGFuY2U6IHB0Qi5iYWxhbmNlLFxuICAgICAgdmF1bHRCUHJpbmNpcGFsOiBwdEIucHJpbmNpcGFsLFxuICAgICAgdmF1bHRCSW50ZXJlc3Q6IHB0Qi5pbnRlcmVzdCxcbiAgICAgIHJ1bGU3MkE6IHJ1bGVPZjcyKHB0QS5lZmZlY3RpdmVBcHkpLFxuICAgICAgcnVsZTcyQjogcnVsZU9mNzIocHRCLmVmZmVjdGl2ZUFweSksXG4gICAgICBub3RlOlxuICAgICAgICBub3RlID8/XG4gICAgICAgIGBBOiAke2Zvcm1hdEN1cnJlbmN5KHB0QS5pbnRlcmVzdCwgdHJ1ZSl9IGludGVyZXN0IFx1MDBCNyBCOiAke2Zvcm1hdEN1cnJlbmN5KHB0Qi5pbnRlcmVzdCwgdHJ1ZSl9IGludGVyZXN0YCxcbiAgICAgIGFjY2VudCxcbiAgICB9O1xuICAgIHRoaXMuc25hcHNob3RzLnVuc2hpZnQoY2FyZCk7XG4gICAgaWYgKHRoaXMuc25hcHNob3RzLmxlbmd0aCA+IDE0KSB0aGlzLnNuYXBzaG90cy5wb3AoKTtcbiAgICB0aGlzLnJlbmRlclNuYXBzaG90TGlzdCgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJTbmFwc2hvdExpc3QoKTogdm9pZCB7XG4gICAgdGhpcy5lbC5zbmFwQ291bnQudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5zbmFwc2hvdHMubGVuZ3RoKTtcbiAgICBpZiAodGhpcy5zbmFwc2hvdHMubGVuZ3RoID09PSAwKSB7XG4gICAgICB0aGlzLmVsLnNuYXBMaXN0LmlubmVySFRNTCA9XG4gICAgICAgICc8ZGl2IGNsYXNzPVwic25hcC1lbXB0eVwiPk1pbGVzdG9uZXMgJmFtcDsgY3Jvc3NvdmVycyBhdXRvLWNhcHR1cmUgaGVyZS48L2Rpdj4nO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmVsLnNuYXBMaXN0LmlubmVySFRNTCA9ICcnO1xuICAgIGZvciAoY29uc3Qgc25hcCBvZiB0aGlzLnNuYXBzaG90cykge1xuICAgICAgY29uc3QgZGl2ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBkaXYuY2xhc3NOYW1lID0gYHNuYXAtY2FyZCAke3NuYXAuYWNjZW50fWA7XG4gICAgICBkaXYuaW5uZXJIVE1MID0gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwic25hcC1jYXJkLXRvcFwiPlxuICAgICAgICAgIDxzcGFuPiR7c25hcC50aXRsZX08L3NwYW4+XG4gICAgICAgICAgPHNwYW4+WXIgJHtzbmFwLnllYXIudG9GaXhlZCgxKX08L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwic25hcC1jYXJkLXZhbHNcIj5cbiAgICAgICAgICA8c3Bhbj5BOiAke2Zvcm1hdEN1cnJlbmN5KHNuYXAudmF1bHRBQmFsYW5jZSwgdHJ1ZSl9PC9zcGFuPlxuICAgICAgICAgIDxzcGFuPkI6ICR7Zm9ybWF0Q3VycmVuY3koc25hcC52YXVsdEJCYWxhbmNlLCB0cnVlKX08L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwic25hcC1jYXJkLW5vdGVcIj4ke3NuYXAubm90ZX08L2Rpdj5cbiAgICAgIGA7XG4gICAgICBkaXYuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMudW5sb2NrQXVkaW8oKTtcbiAgICAgICAgdGhpcy5wbGF5U2Z4KCdjbGljaycsIDAuMzUpO1xuICAgICAgICB0aGlzLnBsYXlpbmcgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5jdXJyZW50TW9udGggPSBNYXRoLnJvdW5kKHNuYXAueWVhciAqIDEyKTtcbiAgICAgICAgdGhpcy5oaWdobGlnaHRZZWFyID0gc25hcC55ZWFyO1xuICAgICAgICB0aGlzLnVwZGF0ZVRlbGVtZXRyeVVJKCk7XG4gICAgICAgIHRoaXMudXBkYXRlUGxheUJ1dHRvbigpO1xuICAgICAgfSk7XG4gICAgICB0aGlzLmVsLnNuYXBMaXN0LmFwcGVuZENoaWxkKGRpdik7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB0cmlnZ2VyUmF0ZVNob2NrKHNob2NrOiBSYXRlU2hvY2tFdmVudCk6IHZvaWQge1xuICAgIHNob2NrLnRyaWdnZXJlZCA9IHRydWU7XG4gICAgdGhpcy5hY3RpdmVTaG9jayA9IHNob2NrO1xuICAgIHRoaXMucGxheWluZyA9IGZhbHNlO1xuICAgIHRoaXMudXBkYXRlUGxheUJ1dHRvbigpO1xuICAgIHRoaXMucGxheVNmeCgncmF0ZURyb3AnLCAwLjcpO1xuICAgIHRoaXMuY2hhcnQuc3Bhd25NaWxlc3RvbmVCdXJzdChcbiAgICAgIHNob2NrLnllYXIgKiAxMixcbiAgICAgIE1hdGgubWF4KFxuICAgICAgICB0aGlzLnNlcmllc0Fbc2hvY2sueWVhciAqIDEyXS5iYWxhbmNlLFxuICAgICAgICB0aGlzLnNlcmllc0Jbc2hvY2sueWVhciAqIDEyXS5iYWxhbmNlXG4gICAgICApLFxuICAgICAgJyNmYjcxODUnLFxuICAgICAgYFx1MjZBMCAke3Nob2NrLmRlbHRhQXB5fSUgQVBZIFNIT0NLIWAsXG4gICAgICAzMlxuICAgICk7XG4gICAgdGhpcy5lbC5zaG9ja1RpdGxlLnRleHRDb250ZW50ID0gc2hvY2suaGVhZGxpbmU7XG4gICAgdGhpcy5lbC5zaG9ja0Rlc2MudGV4dENvbnRlbnQgPSBzaG9jay5kZXNjcmlwdGlvbjtcbiAgICB0aGlzLmVsLnNob2NrQmFubmVyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIHRoaXMuY2FwdHVyZVNuYXBzaG90KFxuICAgICAgc2hvY2suaGVhZGxpbmUsXG4gICAgICAnU0hPQ0snLFxuICAgICAgJ3Jvc2UnLFxuICAgICAgYEFQWSBzaGlmdGVkICR7c2hvY2suZGVsdGFBcHl9JSBhdCBZZWFyICR7c2hvY2sueWVhcn0uIFJlY2FsaWJyYXRlIGRlcG9zaXRzIWBcbiAgICApO1xuICB9XG5cbiAgcHJpdmF0ZSBmaW5pc2g0MFllYXJzKCk6IHZvaWQge1xuICAgIHRoaXMucGxheWluZyA9IGZhbHNlO1xuICAgIHRoaXMuY3VycmVudE1vbnRoID0gVE9UQUxfTU9OVEhTO1xuICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICB0aGlzLnVwZGF0ZVBsYXlCdXR0b24oKTtcbiAgICB0aGlzLnVwZGF0ZVRlbGVtZXRyeVVJKCk7XG4gICAgdGhpcy5wbGF5U2Z4KCd2aWN0b3J5JywgMC42NSk7XG5cbiAgICBjb25zdCBlbmRBID0gdGhpcy5zZXJpZXNBW1RPVEFMX01PTlRIU107XG4gICAgY29uc3QgZW5kQiA9IHRoaXMuc2VyaWVzQltUT1RBTF9NT05USFNdO1xuICAgIGNvbnN0IGJlc3RCYWxhbmNlID0gTWF0aC5tYXgoZW5kQS5iYWxhbmNlLCBlbmRCLmJhbGFuY2UpO1xuXG4gICAgLy8gQ29tcHV0ZSBTdHJhdGVnaXN0IFNjb3JlXG4gICAgY29uc3QgdGFyZ2V0UmF0aW8gPSBNYXRoLm1pbigxLjUsIGJlc3RCYWxhbmNlIC8gTWF0aC5tYXgoMSwgdGhpcy50YXJnZXRXZWFsdGgpKTtcbiAgICBjb25zdCBpbnRlcmVzdFJhdGlvQSA9IGVuZEEucHJpbmNpcGFsID4gMCA/IGVuZEEuaW50ZXJlc3QgLyBlbmRBLnByaW5jaXBhbCA6IDA7XG4gICAgdGhpcy5zY29yZSA9IE1hdGgucm91bmQoXG4gICAgICB0YXJnZXRSYXRpbyAqIDYwMCArXG4gICAgICAgIE1hdGgubWluKDMwMCwgaW50ZXJlc3RSYXRpb0EgKiA3NSkgK1xuICAgICAgICB0aGlzLnNob2Nrc1Jlc29sdmVkQ291bnQgKiAxNTBcbiAgICApO1xuICAgIGlmICh0aGlzLnNjb3JlID4gdGhpcy5iZXN0U2NvcmUpIHtcbiAgICAgIHRoaXMuYmVzdFNjb3JlID0gdGhpcy5zY29yZTtcbiAgICAgIHNhdmVTdGF0ZSgnY3R2X2Jlc3Rfc2NvcmUnLCB0aGlzLmJlc3RTY29yZSkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH1cblxuICAgIGNvbnN0IGdyYWRlID1cbiAgICAgIHRoaXMuc2NvcmUgPj0gODgwXG4gICAgICAgID8gJ1MnXG4gICAgICAgIDogdGhpcy5zY29yZSA+PSA3MDBcbiAgICAgICAgPyAnQSdcbiAgICAgICAgOiB0aGlzLnNjb3JlID49IDUyMFxuICAgICAgICA/ICdCJ1xuICAgICAgICA6ICdDJztcblxuICAgIGNvbnN0IHdpbm5lciA9XG4gICAgICBlbmRBLmJhbGFuY2UgPj0gZW5kQi5iYWxhbmNlXG4gICAgICAgID8gJ1ZhdWx0IEEgKEVhcmx5IFNhdmVyKSBEb21pbmF0ZXMhJ1xuICAgICAgICA6ICdWYXVsdCBCIChMYXRlIEhpZ2gtRWFybmVyKSBMZWFkcyEnO1xuICAgIHRoaXMuZWwuc3VtbWFyeVdpbm5lci50ZXh0Q29udGVudCA9IHdpbm5lcjtcbiAgICB0aGlzLmVsLnN1bW1hcnlHcmFkZS50ZXh0Q29udGVudCA9IGdyYWRlO1xuXG4gICAgY29uc3QgbXVsdEEgPVxuICAgICAgZW5kQS5wcmluY2lwYWwgPiAwID8gKGVuZEEuYmFsYW5jZSAvIGVuZEEucHJpbmNpcGFsKS50b0ZpeGVkKDIpIDogJzAuMDAnO1xuICAgIGNvbnN0IG11bHRCID1cbiAgICAgIGVuZEIucHJpbmNpcGFsID4gMCA/IChlbmRCLmJhbGFuY2UgLyBlbmRCLnByaW5jaXBhbCkudG9GaXhlZCgyKSA6ICcwLjAwJztcblxuICAgIHRoaXMuZWwuc3VtbWFyeUdyaWQuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cInN1bS1ib3ggY3lhblwiPlxuICAgICAgICA8aDM+VmF1bHQgQSBcdTAwQjcgJHt0aGlzLnZhdWx0QS5zdWJ0aXRsZX08L2gzPlxuICAgICAgICA8ZGl2IGNsYXNzPVwic3VtLXRvdGFsXCI+JHtmb3JtYXRDdXJyZW5jeShlbmRBLmJhbGFuY2UpfTwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwic3VtLW1ldGFcIj5cbiAgICAgICAgICBEZXBvc2l0ZWQ6ICR7Zm9ybWF0Q3VycmVuY3koZW5kQS5wcmluY2lwYWwpfTxici8+XG4gICAgICAgICAgQ29tcG91bmQgSW50ZXJlc3Q6IDxzdHJvbmc+JHtmb3JtYXRDdXJyZW5jeShlbmRBLmludGVyZXN0KX08L3N0cm9uZz48YnIvPlxuICAgICAgICAgIFdlYWx0aCBNdWx0aXBsaWVyOiA8c3Ryb25nPiR7bXVsdEF9XHUwMEQ3PC9zdHJvbmc+IFx1MDBCNyBSdWxlIG9mIDcyOiAke3J1bGVPZjcyKHRoaXMudmF1bHRBLmFweSkudG9GaXhlZCgxKX15XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwic3VtLWJveCBhbWJlclwiPlxuICAgICAgICA8aDM+VmF1bHQgQiBcdTAwQjcgJHt0aGlzLnZhdWx0Qi5zdWJ0aXRsZX08L2gzPlxuICAgICAgICA8ZGl2IGNsYXNzPVwic3VtLXRvdGFsXCI+JHtmb3JtYXRDdXJyZW5jeShlbmRCLmJhbGFuY2UpfTwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwic3VtLW1ldGFcIj5cbiAgICAgICAgICBEZXBvc2l0ZWQ6ICR7Zm9ybWF0Q3VycmVuY3koZW5kQi5wcmluY2lwYWwpfTxici8+XG4gICAgICAgICAgQ29tcG91bmQgSW50ZXJlc3Q6IDxzdHJvbmc+JHtmb3JtYXRDdXJyZW5jeShlbmRCLmludGVyZXN0KX08L3N0cm9uZz48YnIvPlxuICAgICAgICAgIFdlYWx0aCBNdWx0aXBsaWVyOiA8c3Ryb25nPiR7bXVsdEJ9XHUwMEQ3PC9zdHJvbmc+IFx1MDBCNyBSdWxlIG9mIDcyOiAke3J1bGVPZjcyKHRoaXMudmF1bHRCLmFweSkudG9GaXhlZCgxKX15XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgYDtcblxuICAgIGNvbnN0IHBjdEludGVyZXN0QSA9XG4gICAgICBlbmRBLmJhbGFuY2UgPiAwID8gTWF0aC5yb3VuZCgoZW5kQS5pbnRlcmVzdCAvIGVuZEEuYmFsYW5jZSkgKiAxMDApIDogMDtcbiAgICBjb25zdCBoaXRUYXJnZXQgPSBiZXN0QmFsYW5jZSA+PSB0aGlzLnRhcmdldFdlYWx0aDtcbiAgICB0aGlzLmVsLnN1bW1hcnlJbnNpZ2h0LnRleHRDb250ZW50ID0gaGl0VGFyZ2V0XG4gICAgICA/IGBUYXJnZXQgJHtmb3JtYXRDdXJyZW5jeSh0aGlzLnRhcmdldFdlYWx0aCwgdHJ1ZSl9IGFjaGlldmVkISBTdHJhdGVnaXN0IFNjb3JlOiAke3RoaXMuc2NvcmV9IChCZXN0OiAke3RoaXMuYmVzdFNjb3JlfSkuICR7cGN0SW50ZXJlc3RBfSUgb2YgVmF1bHQgQSdzIGZpbmFsIHdlYWx0aCBjYW1lIHB1cmVseSBmcm9tIGNvbXBvdW5kIGludGVyZXN0IWBcbiAgICAgIDogYFNjb3JlOiAke3RoaXMuc2NvcmV9LiBGaW5hbCB2YXVsdCByZWFjaGVkICR7Zm9ybWF0Q3VycmVuY3koYmVzdEJhbGFuY2UsIHRydWUpfSB2cy4gJHtmb3JtYXRDdXJyZW5jeSh0aGlzLnRhcmdldFdlYWx0aCwgdHJ1ZSl9IHRhcmdldC4gVHJ5IHN0YXJ0aW5nIGVhcmxpZXIgb3IgcmFpc2luZyBBUFkgLyBtb250aGx5IGRlcG9zaXRzIWA7XG5cbiAgICB0aGlzLmNhcHR1cmVTbmFwc2hvdChcbiAgICAgICc0MC1ZZWFyIEZpbmFsIEF1ZGl0JyxcbiAgICAgICdGSU5BTCcsXG4gICAgICAnZW1lcmFsZCcsXG4gICAgICBgQTogJHtmb3JtYXRDdXJyZW5jeShlbmRBLmJhbGFuY2UsIHRydWUpfSAoJHttdWx0QX1cdTAwRDcpIHZzIEI6ICR7Zm9ybWF0Q3VycmVuY3koZW5kQi5iYWxhbmNlLCB0cnVlKX0gKCR7bXVsdEJ9XHUwMEQ3KWBcbiAgICApO1xuXG4gICAgdGhpcy5lbC5zdW1tYXJ5T3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHB1YmxpYyBzaW0oZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNhZmVEdCA9IE1hdGgubWF4KDAsIE1hdGgubWluKDAuMjUsIGR0KSk7XG4gICAgdGhpcy5lbGFwc2VkVGltZSArPSBzYWZlRHQ7XG4gICAgdGhpcy5jaGFydC51cGRhdGVFZmZlY3RzKHNhZmVEdCk7XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIC8vIEdlbnRsZSBsaXZpbmcgYW5pbWF0aW9uIGJlaGluZCB0aGUgdGl0bGUgY2FyZFxuICAgICAgdGhpcy5jdXJyZW50TW9udGggPSAxODAgKyBNYXRoLnNpbih0aGlzLmVsYXBzZWRUaW1lICogMC40NSkgKiAxNDAgKyAxNDA7XG4gICAgICB0aGlzLnJlbmRlckZyYW1lKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMucGxheWluZyAmJiAhdGhpcy5hY3RpdmVTaG9jaykge1xuICAgICAgY29uc3Qgc3BlZWQgPSBTUEVFRF9PUFRJT05TW3RoaXMuc3BlZWRJZHhdO1xuICAgICAgY29uc3QgcHJldk0gPSBNYXRoLmZsb29yKHRoaXMuY3VycmVudE1vbnRoKTtcbiAgICAgIHRoaXMuY3VycmVudE1vbnRoID0gTWF0aC5taW4oXG4gICAgICAgIFRPVEFMX01PTlRIUyxcbiAgICAgICAgdGhpcy5jdXJyZW50TW9udGggKyBNT05USFNfUEVSX1NFQ09ORF9CQVNFICogc3BlZWQgKiBzYWZlRHRcbiAgICAgICk7XG4gICAgICBjb25zdCBuZXh0TSA9IE1hdGguZmxvb3IodGhpcy5jdXJyZW50TW9udGgpO1xuXG4gICAgICBpZiAobmV4dE0gPiBwcmV2TSkge1xuICAgICAgICAvLyBDaGVjayBSYXRlIFNob2NrcyBmaXJzdFxuICAgICAgICBpZiAodGhpcy5yYXRlU2hvY2tzRW5hYmxlZCkge1xuICAgICAgICAgIGZvciAoY29uc3Qgc2hvY2sgb2YgdGhpcy5zaG9ja3MpIHtcbiAgICAgICAgICAgIGNvbnN0IHNob2NrTSA9IHNob2NrLnllYXIgKiAxMjtcbiAgICAgICAgICAgIGlmICghc2hvY2sudHJpZ2dlcmVkICYmIHByZXZNIDwgc2hvY2tNICYmIG5leHRNID49IHNob2NrTSkge1xuICAgICAgICAgICAgICB0aGlzLmN1cnJlbnRNb250aCA9IHNob2NrTTtcbiAgICAgICAgICAgICAgdGhpcy50cmlnZ2VyUmF0ZVNob2NrKHNob2NrKTtcbiAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgLy8gQ2hlY2sgTWlsZXN0b25lIEV2ZW50cyAoRG91YmxpbmdzLCBDcm9zc292ZXJzKVxuICAgICAgICBmb3IgKGNvbnN0IG1zIG9mIHRoaXMubWlsZXN0b25lcykge1xuICAgICAgICAgIGlmIChcbiAgICAgICAgICAgIG1zLnR5cGUgIT09ICdyYXRlX3Nob2NrJyAmJlxuICAgICAgICAgICAgIXRoaXMuZmlyZWRNaWxlc3RvbmVJZHMuaGFzKG1zLmlkKSAmJlxuICAgICAgICAgICAgbXMubW9udGggPD0gbmV4dE1cbiAgICAgICAgICApIHtcbiAgICAgICAgICAgIHRoaXMuZmlyZWRNaWxlc3RvbmVJZHMuYWRkKG1zLmlkKTtcbiAgICAgICAgICAgIGNvbnN0IGlzTWFqb3IgPVxuICAgICAgICAgICAgICBtcy50eXBlID09PSAndmF1bHRfY3Jvc3NvdmVyJyB8fCBtcy50eXBlID09PSAnaW50ZXJlc3RfY3Jvc3NvdmVyJztcbiAgICAgICAgICAgIHRoaXMucGxheVNmeChpc01ham9yID8gJ2Nyb3Nzb3ZlcicgOiAnbWlsZXN0b25lJywgaXNNYWpvciA/IDAuNjUgOiAwLjQ1KTtcbiAgICAgICAgICAgIHRoaXMuY2hhcnQuc3Bhd25NaWxlc3RvbmVCdXJzdChcbiAgICAgICAgICAgICAgbXMubW9udGgsXG4gICAgICAgICAgICAgIG1zLnZhbHVlLFxuICAgICAgICAgICAgICBtcy5jb2xvcixcbiAgICAgICAgICAgICAgbXMuc2hvcnRMYWJlbCxcbiAgICAgICAgICAgICAgaXNNYWpvciA/IDM0IDogMjBcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgICBpZiAoaXNNYWpvciB8fCBtcy5pZCA9PT0gJ2RvdWJsZV9BXzEnIHx8IG1zLmlkID09PSAnZG91YmxlX0JfMScpIHtcbiAgICAgICAgICAgICAgdGhpcy5jYXB0dXJlU25hcHNob3QoXG4gICAgICAgICAgICAgICAgbXMubGFiZWwsXG4gICAgICAgICAgICAgICAgbXMuc2hvcnRMYWJlbCxcbiAgICAgICAgICAgICAgICBtcy50eXBlID09PSAndmF1bHRfY3Jvc3NvdmVyJyB8fCBtcy50eXBlID09PSAnaW50ZXJlc3RfY3Jvc3NvdmVyJ1xuICAgICAgICAgICAgICAgICAgPyAnZW1lcmFsZCdcbiAgICAgICAgICAgICAgICAgIDogbXMudmF1bHRJZCA9PT0gJ0EnXG4gICAgICAgICAgICAgICAgICA/ICdjeWFuJ1xuICAgICAgICAgICAgICAgICAgOiAnYW1iZXInLFxuICAgICAgICAgICAgICAgIG1zLmRldGFpbFxuICAgICAgICAgICAgICApO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIHRoaXMudXBkYXRlVGVsZW1ldHJ5VUkoKTtcblxuICAgICAgICBpZiAodGhpcy5jdXJyZW50TW9udGggPj0gVE9UQUxfTU9OVEhTICYmICF0aGlzLmFjdGl2ZVNob2NrKSB7XG4gICAgICAgICAgdGhpcy5maW5pc2g0MFllYXJzKCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLnBvbGxHYW1lcGFkKCk7XG4gICAgdGhpcy5yZW5kZXJGcmFtZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJGcmFtZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNoYXJ0LnJlbmRlcih7XG4gICAgICBzZXJpZXNBOiB0aGlzLnNlcmllc0EsXG4gICAgICBzZXJpZXNCOiB0aGlzLnNlcmllc0IsXG4gICAgICBjb25maWdBOiB0aGlzLnZhdWx0QSxcbiAgICAgIGNvbmZpZ0I6IHRoaXMudmF1bHRCLFxuICAgICAgY3VycmVudE1vbnRoOiB0aGlzLmN1cnJlbnRNb250aCxcbiAgICAgIG1pbGVzdG9uZXM6IHRoaXMubWlsZXN0b25lcyxcbiAgICAgIHNob2NrczogdGhpcy5zaG9ja3MsXG4gICAgICBzaG93U2ltcGxlOiB0aGlzLnNob3dTaW1wbGUsXG4gICAgICBzaG93UHJpbmNpcGFsOiB0aGlzLnNob3dQcmluY2lwYWwsXG4gICAgICByYXRlU2hvY2tzRW5hYmxlZDogdGhpcy5yYXRlU2hvY2tzRW5hYmxlZCxcbiAgICAgIHRhcmdldFdlYWx0aDogdGhpcy50YXJnZXRXZWFsdGgsXG4gICAgICBoaWdobGlnaHRZZWFyOiB0aGlzLmhpZ2hsaWdodFllYXIsXG4gICAgICBob3Zlck1vbnRoOiB0aGlzLmhvdmVyTW9udGgsXG4gICAgICB0aW1lOiB0aGlzLmVsYXBzZWRUaW1lLFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBsb29wID0gKHRzOiBudW1iZXIpOiB2b2lkID0+IHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKDAuMDUsIE1hdGgubWF4KDAuMDAxLCAodHMgLSB0aGlzLmxhc3RUcykgLyAxMDAwKSk7XG4gICAgdGhpcy5sYXN0VHMgPSB0cztcbiAgICB0aGlzLnNpbShkdCk7XG4gICAgdGhpcy5yYWZJZCA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aGlzLmxvb3ApO1xuICB9O1xuXG4gIHByaXZhdGUgcG9sbEdhbWVwYWQoKTogdm9pZCB7XG4gICAgaWYgKCFuYXZpZ2F0b3IuZ2V0R2FtZXBhZHMpIHJldHVybjtcbiAgICBjb25zdCBwYWRzID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzKCk7XG4gICAgY29uc3QgZ3AgPSBwYWRzPy5bMF07XG4gICAgaWYgKCFncCkgcmV0dXJuO1xuICAgIGNvbnN0IGFQcmVzc2VkID0gQm9vbGVhbihncC5idXR0b25zWzBdPy5wcmVzc2VkKTtcbiAgICBpZiAoYVByZXNzZWQgJiYgIXRoaXMucHJldkdhbWVwYWRQbGF5KSB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgICBlbHNlIHRoaXMudG9nZ2xlUGxheSgpO1xuICAgIH1cbiAgICB0aGlzLnByZXZHYW1lcGFkUGxheSA9IGFQcmVzc2VkO1xuXG4gICAgY29uc3QgYXhpc1ggPSBncC5heGVzWzBdID8/IDA7XG4gICAgaWYgKE1hdGguYWJzKGF4aXNYKSA+IDAuMzUgJiYgdGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgdGhpcy5wbGF5aW5nID0gZmFsc2U7XG4gICAgICB0aGlzLmN1cnJlbnRNb250aCA9IE1hdGgubWF4KFxuICAgICAgICAwLFxuICAgICAgICBNYXRoLm1pbihUT1RBTF9NT05USFMsIHRoaXMuY3VycmVudE1vbnRoICsgYXhpc1ggKiA0KVxuICAgICAgKTtcbiAgICAgIHRoaXMudXBkYXRlVGVsZW1ldHJ5VUkoKTtcbiAgICAgIHRoaXMudXBkYXRlUGxheUJ1dHRvbigpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdG9nZ2xlUGxheSgpOiB2b2lkIHtcbiAgICB0aGlzLnVubG9ja0F1ZGlvKCk7XG4gICAgdGhpcy5wbGF5U2Z4KCdjbGljaycsIDAuNCk7XG4gICAgaWYgKHRoaXMuYWN0aXZlU2hvY2spIHtcbiAgICAgIHRoaXMucmVzb2x2ZUFjdGl2ZVNob2NrKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0aGlzLmN1cnJlbnRNb250aCA+PSBUT1RBTF9NT05USFMpIHtcbiAgICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgdGhpcy5yZXNldFNpbXVsYXRpb24odHJ1ZSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMuZWwuc3VtbWFyeU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5wbGF5aW5nID0gIXRoaXMucGxheWluZztcbiAgICB0aGlzLnVwZGF0ZVBsYXlCdXR0b24oKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVzb2x2ZUFjdGl2ZVNob2NrKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5hY3RpdmVTaG9jaykgcmV0dXJuO1xuICAgIHRoaXMuYWN0aXZlU2hvY2sucmVzb2x2ZWQgPSB0cnVlO1xuICAgIHRoaXMuYWN0aXZlU2hvY2sgPSBudWxsO1xuICAgIHRoaXMuc2hvY2tzUmVzb2x2ZWRDb3VudCArPSAxO1xuICAgIHRoaXMuZWwuc2hvY2tCYW5uZXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5wbGF5aW5nID0gdHJ1ZTtcbiAgICB0aGlzLnBsYXlTZngoJ21pbGVzdG9uZScsIDAuNTUpO1xuICAgIHRoaXMudXBkYXRlUGxheUJ1dHRvbigpO1xuICB9XG5cbiAgcHJpdmF0ZSBzaG93VG9vbHRpcChtb250aDogbnVtYmVyLCBjYW52YXNYOiBudW1iZXIsIGNhbnZhc1k6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHB0QSA9IHRoaXMuc2VyaWVzQVttb250aF07XG4gICAgY29uc3QgcHRCID0gdGhpcy5zZXJpZXNCW21vbnRoXTtcbiAgICBjb25zdCBzaW1wbGVIdG1sID0gdGhpcy5zaG93U2ltcGxlXG4gICAgICA/IGA8ZGl2IGNsYXNzPVwidHQtc3ViXCI+U2ltcGxlIEE6ICR7Zm9ybWF0Q3VycmVuY3kocHRBLnNpbXBsZUJhbGFuY2UsIHRydWUpfSBcdTAwQjcgQjogJHtmb3JtYXRDdXJyZW5jeShwdEIuc2ltcGxlQmFsYW5jZSwgdHJ1ZSl9PC9kaXY+YFxuICAgICAgOiAnJztcblxuICAgIHRoaXMuZWwudG9vbHRpcC5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2IGNsYXNzPVwidHQtaGVhZFwiPlxuICAgICAgICA8c3Bhbj5ZZWFyICR7cHRBLnllYXIudG9GaXhlZCgxKX08L3NwYW4+XG4gICAgICAgIDxzcGFuPkFnZSAke01hdGguZmxvb3IocHRBLmFnZSl9PC9zcGFuPlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwidHQtcm93IGN5YW5cIj5cbiAgICAgICAgPHNwYW4+VmF1bHQgQSBUb3RhbDwvc3Bhbj5cbiAgICAgICAgPHN0cm9uZz4ke2Zvcm1hdEN1cnJlbmN5KHB0QS5iYWxhbmNlKX08L3N0cm9uZz5cbiAgICAgIDwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cInR0LXN1YlwiPlByaW4gJHtmb3JtYXRDdXJyZW5jeShwdEEucHJpbmNpcGFsLCB0cnVlKX0gXHUwMEI3IEludCArJHtmb3JtYXRDdXJyZW5jeShwdEEuaW50ZXJlc3QsIHRydWUpfTwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cInR0LXJvdyBhbWJlclwiPlxuICAgICAgICA8c3Bhbj5WYXVsdCBCIFRvdGFsPC9zcGFuPlxuICAgICAgICA8c3Ryb25nPiR7Zm9ybWF0Q3VycmVuY3kocHRCLmJhbGFuY2UpfTwvc3Ryb25nPlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwidHQtc3ViXCI+UHJpbiAke2Zvcm1hdEN1cnJlbmN5KHB0Qi5wcmluY2lwYWwsIHRydWUpfSBcdTAwQjcgSW50ICske2Zvcm1hdEN1cnJlbmN5KHB0Qi5pbnRlcmVzdCwgdHJ1ZSl9PC9kaXY+XG4gICAgICAke3NpbXBsZUh0bWx9XG4gICAgYDtcbiAgICB0aGlzLmVsLnRvb2x0aXAuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG5cbiAgICBjb25zdCBmcmFtZVJlY3QgPSB0aGlzLmVsLmNoYXJ0RnJhbWUuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgdHRXID0gdGhpcy5lbC50b29sdGlwLm9mZnNldFdpZHRoIHx8IDIwMDtcbiAgICBjb25zdCB0dEggPSB0aGlzLmVsLnRvb2x0aXAub2Zmc2V0SGVpZ2h0IHx8IDExMDtcbiAgICBsZXQgbGVmdCA9IGNhbnZhc1ggKyAxNDtcbiAgICBpZiAobGVmdCArIHR0VyA+IGZyYW1lUmVjdC53aWR0aCAtIDgpIGxlZnQgPSBjYW52YXNYIC0gdHRXIC0gMTQ7XG4gICAgbGVmdCA9IE1hdGgubWF4KDgsIGxlZnQpO1xuICAgIGxldCB0b3AgPSBjYW52YXNZIC0gdHRIIC8gMjtcbiAgICB0b3AgPSBNYXRoLm1heCg4LCBNYXRoLm1pbihmcmFtZVJlY3QuaGVpZ2h0IC0gdHRIIC0gOCwgdG9wKSk7XG5cbiAgICB0aGlzLmVsLnRvb2x0aXAuc3R5bGUubGVmdCA9IGAke2xlZnR9cHhgO1xuICAgIHRoaXMuZWwudG9vbHRpcC5zdHlsZS50b3AgPSBgJHt0b3B9cHhgO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kRXZlbnRzKCk6IHZvaWQge1xuICAgIC8vIFJlc2l6ZVxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCAoKSA9PiB7XG4gICAgICB0aGlzLmNoYXJ0LnJlc2l6ZSgpO1xuICAgICAgdGhpcy5yZW5kZXJGcmFtZSgpO1xuICAgIH0pO1xuXG4gICAgLy8gVGl0bGUgU3RhcnQgQ1RBXG4gICAgdGhpcy5lbC5idG5TdGFydEdhbWUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnN0YXJ0R2FtZSgpKTtcblxuICAgIC8vIEhlYWRlciBBY3Rpb25zXG4gICAgdGhpcy5lbC5idG5NdXRlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy51bmxvY2tBdWRpbygpO1xuICAgICAgdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLnVwZGF0ZU11dGVJY29uKCk7XG4gICAgICBpZiAoIXRoaXMuYXVkaW8uaXNNdXRlZCgpICYmIHRoaXMuYXVkaW9SZWFkeSkge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjI0LCBmYWRlTXM6IDMwMCB9KTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRoaXMuZWwuYnRuUmVzZXQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvKCk7XG4gICAgICB0aGlzLnBsYXlTZngoJ2NsaWNrJywgMC40KTtcbiAgICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgdGhpcy5yZXNldFNpbXVsYXRpb24oZmFsc2UpO1xuICAgIH0pO1xuXG4gICAgLy8gVHJhbnNwb3J0IENvbnRyb2xzXG4gICAgdGhpcy5lbC5idG5QbGF5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy50b2dnbGVQbGF5KCkpO1xuICAgIHRoaXMuZWwuYnRuU3BlZWQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvKCk7XG4gICAgICB0aGlzLnBsYXlTZngoJ2NsaWNrJywgMC4zNSk7XG4gICAgICB0aGlzLnNwZWVkSWR4ID0gKHRoaXMuc3BlZWRJZHggKyAxKSAlIFNQRUVEX09QVElPTlMubGVuZ3RoO1xuICAgICAgdGhpcy5lbC5idG5TcGVlZC50ZXh0Q29udGVudCA9IGAke1NQRUVEX09QVElPTlNbdGhpcy5zcGVlZElkeF19XHUwMEQ3YDtcbiAgICB9KTtcblxuICAgIHRoaXMuZWwuc2NydWJiZXIuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvKCk7XG4gICAgICB0aGlzLnBsYXlpbmcgPSBmYWxzZTtcbiAgICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgdGhpcy5lbC5zdW1tYXJ5T3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuY3VycmVudE1vbnRoID0gTnVtYmVyKHRoaXMuZWwuc2NydWJiZXIudmFsdWUpO1xuICAgICAgdGhpcy5oaWdobGlnaHRZZWFyID0gbnVsbDtcbiAgICAgIHRoaXMudXBkYXRlVGVsZW1ldHJ5VUkoKTtcbiAgICAgIHRoaXMudXBkYXRlUGxheUJ1dHRvbigpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbC50b2dnbGVQcmluY2lwYWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvKCk7XG4gICAgICB0aGlzLnBsYXlTZngoJ2NsaWNrJywgMC4zNSk7XG4gICAgICB0aGlzLnNob3dQcmluY2lwYWwgPSAhdGhpcy5zaG93UHJpbmNpcGFsO1xuICAgICAgdGhpcy5zeW5jVG9nZ2xlQnV0dG9ucygpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbC50b2dnbGVTaW1wbGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvKCk7XG4gICAgICB0aGlzLnBsYXlTZngoJ2NsaWNrJywgMC4zNSk7XG4gICAgICB0aGlzLnNob3dTaW1wbGUgPSAhdGhpcy5zaG93U2ltcGxlO1xuICAgICAgdGhpcy5zeW5jVG9nZ2xlQnV0dG9ucygpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbC50b2dnbGVTaG9ja3MuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvKCk7XG4gICAgICB0aGlzLnBsYXlTZngoJ2NsaWNrJywgMC4zNSk7XG4gICAgICB0aGlzLnJhdGVTaG9ja3NFbmFibGVkID0gIXRoaXMucmF0ZVNob2Nrc0VuYWJsZWQ7XG4gICAgICB0aGlzLnNob2NrcyA9IGNyZWF0ZURlZmF1bHRTaG9ja3MoKTtcbiAgICAgIHRoaXMuYWN0aXZlU2hvY2sgPSBudWxsO1xuICAgICAgdGhpcy5lbC5zaG9ja0Jhbm5lci5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMucmVjb21wdXRlU2VyaWVzKCk7XG4gICAgICB0aGlzLnN5bmNUb2dnbGVCdXR0b25zKCk7XG4gICAgICB0aGlzLnVwZGF0ZVRlbGVtZXRyeVVJKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmVsLmJ0blNuYXBzaG90LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy51bmxvY2tBdWRpbygpO1xuICAgICAgdGhpcy5wbGF5U2Z4KCdzbmFwc2hvdCcsIDAuNSk7XG4gICAgICB0aGlzLmNhcHR1cmVTbmFwc2hvdCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbC5idG5TaG9ja1Jlc3VtZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMudW5sb2NrQXVkaW8oKTtcbiAgICAgIHRoaXMucmVzb2x2ZUFjdGl2ZVNob2NrKCk7XG4gICAgfSk7XG5cbiAgICAvLyBWYXVsdCBUYWJzXG4gICAgdGhpcy5lbC50YWJBLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy51bmxvY2tBdWRpbygpO1xuICAgICAgdGhpcy5wbGF5U2Z4KCdjbGljaycsIDAuMyk7XG4gICAgICB0aGlzLmFjdGl2ZVRhYiA9ICdBJztcbiAgICAgIHRoaXMuc3luY0NvbnRyb2xzRnJvbVZhdWx0KCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmVsLnRhYkIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvKCk7XG4gICAgICB0aGlzLnBsYXlTZngoJ2NsaWNrJywgMC4zKTtcbiAgICAgIHRoaXMuYWN0aXZlVGFiID0gJ0InO1xuICAgICAgdGhpcy5zeW5jQ29udHJvbHNGcm9tVmF1bHQoKTtcbiAgICB9KTtcblxuICAgIC8vIFZhdWx0IFNsaWRlcnNcbiAgICBjb25zdCBvblBhcmFtQ2hhbmdlID0gKCkgPT4ge1xuICAgICAgdGhpcy51bmxvY2tBdWRpbygpO1xuICAgICAgY29uc3QgdiA9IHRoaXMuZ2V0QWN0aXZlVmF1bHQoKTtcbiAgICAgIHYubW9udGhseURlcG9zaXQgPSBOdW1iZXIodGhpcy5lbC5zbGlkZXJEZXBvc2l0LnZhbHVlKTtcbiAgICAgIHYuYXB5ID0gTnVtYmVyKHRoaXMuZWwuc2xpZGVyQXB5LnZhbHVlKTtcbiAgICAgIHYuc3RhcnRBZ2UgPSBOdW1iZXIodGhpcy5lbC5zbGlkZXJTdGFydEFnZS52YWx1ZSk7XG4gICAgICB0aGlzLnJlY29tcHV0ZVNlcmllcygpO1xuICAgICAgdGhpcy5zeW5jQ29udHJvbHNGcm9tVmF1bHQoKTtcbiAgICAgIHRoaXMudXBkYXRlVGVsZW1ldHJ5VUkoKTtcbiAgICB9O1xuXG4gICAgdGhpcy5lbC5zbGlkZXJEZXBvc2l0LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0Jywgb25QYXJhbUNoYW5nZSk7XG4gICAgdGhpcy5lbC5zbGlkZXJBcHkuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCBvblBhcmFtQ2hhbmdlKTtcbiAgICB0aGlzLmVsLnNsaWRlclN0YXJ0QWdlLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0Jywgb25QYXJhbUNoYW5nZSk7XG5cbiAgICAvLyBDb21wb3VuZGluZyBGcmVxdWVuY3kgQnV0dG9uc1xuICAgIHRoaXMuZWwuZnJlcUdyaWQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgY29uc3QgYnRuID0gKGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50KS5jbG9zZXN0KCcuZnJlcS1idG4nKSBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgICBpZiAoIWJ0biB8fCAhYnRuLmRhdGFzZXQuZnJlcSkgcmV0dXJuO1xuICAgICAgdGhpcy51bmxvY2tBdWRpbygpO1xuICAgICAgdGhpcy5wbGF5U2Z4KCdjbGljaycsIDAuMzUpO1xuICAgICAgY29uc3QgdiA9IHRoaXMuZ2V0QWN0aXZlVmF1bHQoKTtcbiAgICAgIHYuZnJlcXVlbmN5ID0gYnRuLmRhdGFzZXQuZnJlcSBhcyBDb21wb3VuZGluZ0ZyZXF1ZW5jeTtcbiAgICAgIHRoaXMucmVjb21wdXRlU2VyaWVzKCk7XG4gICAgICB0aGlzLnN5bmNDb250cm9sc0Zyb21WYXVsdCgpO1xuICAgICAgdGhpcy51cGRhdGVUZWxlbWV0cnlVSSgpO1xuICAgIH0pO1xuXG4gICAgLy8gU3VtbWFyeSBNb2RhbCBBY3Rpb25zXG4gICAgdGhpcy5lbC5idG5TdW1tYXJ5SW5zcGVjdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMucGxheVNmeCgnY2xpY2snLCAwLjQpO1xuICAgICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgICB0aGlzLmVsLnN1bW1hcnlPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbC5idG5TdW1tYXJ5U2hvY2suYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnBsYXlTZngoJ2NsaWNrJywgMC40NSk7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIHRoaXMuc2VsZWN0UHJlc2V0KCdzaG9jaycpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbC5idG5TdW1tYXJ5UmVwbGF5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5wbGF5U2Z4KCdjbGljaycsIDAuNDUpO1xuICAgICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgICB0aGlzLnJlc2V0U2ltdWxhdGlvbih0cnVlKTtcbiAgICB9KTtcblxuICAgIC8vIEludGVyYWN0aXZlIENoYXJ0IEhvdmVyIC8gVG91Y2ggSW5zcGVjdGlvblxuICAgIGNvbnN0IGhhbmRsZVBvaW50ZXIgPSAoY2xpZW50WDogbnVtYmVyLCBjbGllbnRZOiBudW1iZXIpID0+IHtcbiAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJykgcmV0dXJuO1xuICAgICAgY29uc3QgaG92ZXIgPSB0aGlzLmNoYXJ0LmdldEhvdmVyRnJvbUNsaWVudChjbGllbnRYLCBjbGllbnRZKTtcbiAgICAgIGlmICghaG92ZXIpIHtcbiAgICAgICAgdGhpcy5ob3Zlck1vbnRoID0gbnVsbDtcbiAgICAgICAgdGhpcy5lbC50b29sdGlwLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB0aGlzLmhvdmVyTW9udGggPSBob3Zlci5tb250aDtcbiAgICAgIHRoaXMuc2hvd1Rvb2x0aXAoaG92ZXIubW9udGgsIGhvdmVyLmNhbnZhc1gsIGhvdmVyLmNhbnZhc1kpO1xuICAgIH07XG5cbiAgICB0aGlzLmVsLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgICBoYW5kbGVQb2ludGVyKGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICB9KTtcbiAgICB0aGlzLmVsLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvKCk7XG4gICAgICBoYW5kbGVQb2ludGVyKGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICB9KTtcbiAgICB0aGlzLmVsLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybGVhdmUnLCAoKSA9PiB7XG4gICAgICB0aGlzLmhvdmVyTW9udGggPSBudWxsO1xuICAgICAgdGhpcy5lbC50b29sdGlwLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH0pO1xuXG4gICAgLy8gS2V5Ym9hcmQgU2hvcnRjdXRzXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKGUudGFyZ2V0IGluc3RhbmNlb2YgSFRNTElucHV0RWxlbWVudCkgcmV0dXJuO1xuICAgICAgaWYgKGUuY29kZSA9PT0gJ1NwYWNlJykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJykgdGhpcy5zdGFydEdhbWUoKTtcbiAgICAgICAgZWxzZSB0aGlzLnRvZ2dsZVBsYXkoKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnRW50ZXInICYmIHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdyJyB8fCBlLmtleSA9PT0gJ1InKSB7XG4gICAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3RpdGxlJykgdGhpcy5yZXNldFNpbXVsYXRpb24oZmFsc2UpO1xuICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ3MnIHx8IGUua2V5ID09PSAnUycpIHtcbiAgICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgICAgICB0aGlzLnBsYXlTZngoJ3NuYXBzaG90JywgMC41KTtcbiAgICAgICAgICB0aGlzLmNhcHR1cmVTbmFwc2hvdCgpO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnbScgfHwgZS5rZXkgPT09ICdNJykge1xuICAgICAgICB0aGlzLnVubG9ja0F1ZGlvKCk7XG4gICAgICAgIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgICB0aGlzLnVwZGF0ZU11dGVJY29uKCk7XG4gICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnQXJyb3dSaWdodCcgJiYgdGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgICB0aGlzLnBsYXlpbmcgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5jdXJyZW50TW9udGggPSBNYXRoLm1pbihUT1RBTF9NT05USFMsIHRoaXMuY3VycmVudE1vbnRoICsgMTIpO1xuICAgICAgICB0aGlzLnVwZGF0ZVRlbGVtZXRyeVVJKCk7XG4gICAgICAgIHRoaXMudXBkYXRlUGxheUJ1dHRvbigpO1xuICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ0Fycm93TGVmdCcgJiYgdGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgICB0aGlzLnBsYXlpbmcgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5jdXJyZW50TW9udGggPSBNYXRoLm1heCgwLCB0aGlzLmN1cnJlbnRNb250aCAtIDEyKTtcbiAgICAgICAgdGhpcy51cGRhdGVUZWxlbWV0cnlVSSgpO1xuICAgICAgICB0aGlzLnVwZGF0ZVBsYXlCdXR0b24oKTtcbiAgICAgIH0gZWxzZSBpZiAoWycxJywgJzInLCAnMycsICc0J10uaW5jbHVkZXMoZS5rZXkpICYmIHRoaXMuc2NyZWVuICE9PSAndGl0bGUnKSB7XG4gICAgICAgIGNvbnN0IGlkeCA9IE51bWJlcihlLmtleSkgLSAxO1xuICAgICAgICBpZiAoUFJFU0VUU1tpZHhdKSB0aGlzLnNlbGVjdFByZXNldChQUkVTRVRTW2lkeF0uaWQpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRTdGF0ZVNuYXBzaG90KCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICBjb25zdCBtID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oVE9UQUxfTU9OVEhTLCBNYXRoLmZsb29yKHRoaXMuY3VycmVudE1vbnRoKSkpO1xuICAgIGNvbnN0IHB0QSA9IHRoaXMuc2VyaWVzQVttXTtcbiAgICBjb25zdCBwdEIgPSB0aGlzLnNlcmllc0JbbV07XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBzY29yZTogdGhpcy5zY29yZSxcbiAgICAgIGxpdmVzOiBNYXRoLm1heCgwLCAyIC0gdGhpcy5zaG9ja3MuZmlsdGVyKChzKSA9PiBzLnRyaWdnZXJlZCAmJiAhcy5yZXNvbHZlZCkubGVuZ3RoKSxcbiAgICAgIHBsYXllcjoge1xuICAgICAgICB2YXVsdEE6IHsgLi4udGhpcy52YXVsdEEgfSxcbiAgICAgICAgdmF1bHRCOiB7IC4uLnRoaXMudmF1bHRCIH0sXG4gICAgICAgIGN1cnJlbnRZZWFyOiBwdEEueWVhcixcbiAgICAgICAgdGFyZ2V0V2VhbHRoOiB0aGlzLnRhcmdldFdlYWx0aCxcbiAgICAgIH0sXG4gICAgICBwbGF5aW5nOiB0aGlzLnBsYXlpbmcsXG4gICAgICBzcGVlZDogU1BFRURfT1BUSU9OU1t0aGlzLnNwZWVkSWR4XSxcbiAgICAgIGN1cnJlbnRNb250aDogbSxcbiAgICAgIGN1cnJlbnRZZWFyOiBOdW1iZXIocHRBLnllYXIudG9GaXhlZCgyKSksXG4gICAgICBwcmVzZXRJZDogdGhpcy5wcmVzZXRJZCxcbiAgICAgIHNob3dTaW1wbGU6IHRoaXMuc2hvd1NpbXBsZSxcbiAgICAgIHNob3dQcmluY2lwYWw6IHRoaXMuc2hvd1ByaW5jaXBhbCxcbiAgICAgIHJhdGVTaG9ja3NFbmFibGVkOiB0aGlzLnJhdGVTaG9ja3NFbmFibGVkLFxuICAgICAgYWN0aXZlU2hvY2s6IHRoaXMuYWN0aXZlU2hvY2sgPyB7IC4uLnRoaXMuYWN0aXZlU2hvY2sgfSA6IG51bGwsXG4gICAgICBzbmFwc2hvdENvdW50OiB0aGlzLnNuYXBzaG90cy5sZW5ndGgsXG4gICAgICB2YXVsdEFCYWxhbmNlOiBNYXRoLnJvdW5kKHB0QS5iYWxhbmNlKSxcbiAgICAgIHZhdWx0QkJhbGFuY2U6IE1hdGgucm91bmQocHRCLmJhbGFuY2UpLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGV4cG9zZVdpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICBjb25zdCBhcHAgPSB0aGlzO1xuICAgIGNvbnN0IGhhbmRsZTogR2FtZUhhbmRsZSA9IHtcbiAgICAgIGdldCBzdGF0ZSgpIHtcbiAgICAgICAgcmV0dXJuIGFwcC5nZXRTdGF0ZVNuYXBzaG90KCk7XG4gICAgICB9LFxuICAgICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGguY2VpbChzZWNvbmRzIC8gMC4wNSkpO1xuICAgICAgICBjb25zdCBkdCA9IHNlY29uZHMgLyBzdGVwcztcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgICAgYXBwLnNpbShkdCk7XG4gICAgICAgIH1cbiAgICAgIH0sXG4gICAgICBwYXVzZSgpIHtcbiAgICAgICAgYXBwLnBsYXlpbmcgPSBmYWxzZTtcbiAgICAgICAgYXBwLnVwZGF0ZVBsYXlCdXR0b24oKTtcbiAgICAgIH0sXG4gICAgICByZXN1bWUoKSB7XG4gICAgICAgIGlmIChhcHAuc2NyZWVuID09PSAndGl0bGUnKSBhcHAuc3RhcnRHYW1lKCk7XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgIGFwcC5wbGF5aW5nID0gdHJ1ZTtcbiAgICAgICAgICBhcHAudXBkYXRlUGxheUJ1dHRvbigpO1xuICAgICAgICB9XG4gICAgICB9LFxuICAgICAgc3RhcnQoKSB7XG4gICAgICAgIGFwcC5zdGFydEdhbWUoKTtcbiAgICAgIH0sXG4gICAgICByZXNldCgpIHtcbiAgICAgICAgYXBwLnJlc2V0U2ltdWxhdGlvbihmYWxzZSk7XG4gICAgICB9LFxuICAgICAgc2VsZWN0UHJlc2V0KGlkOiBzdHJpbmcpIHtcbiAgICAgICAgYXBwLnNlbGVjdFByZXNldChpZCk7XG4gICAgICB9LFxuICAgICAgY2FwdHVyZVNuYXBzaG90KCkge1xuICAgICAgICBhcHAuY2FwdHVyZVNuYXBzaG90KCk7XG4gICAgICB9LFxuICAgIH07XG4gICAgd2luZG93LmdhbWUgPSBoYW5kbGU7XG4gIH1cblxuICBwdWJsaWMgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICBjYW5jZWxBbmltYXRpb25GcmFtZSh0aGlzLnJhZklkKTtcbiAgICB0aGlzLmF1ZGlvLmRpc3Bvc2UoKTtcbiAgfVxufVxuXG53aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignRE9NQ29udGVudExvYWRlZCcsICgpID0+IHtcbiAgbmV3IENvbXBvdW5kVGltZVZhdWx0QXBwKCk7XG59KTtcbiJdLAogICJtYXBwaW5ncyI6ICI7O0FBNERBLE1BQU0sMEJBQTBCO0FBR2hDLE1BQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFdBQVMsZ0JBQThDO0FBQ3JELFdBQVEsV0FBK0M7QUFBQSxFQUN6RDtBQUVBLFdBQVMsZ0JBQ1AsU0FDQSxJQUNZO0FBQ1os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Q2YsWUFBWSxLQUFLO0FBQUEsUUFDakIsZUFBZSxLQUFLO0FBQUEsUUFDcEIsbUJBQW1CLEtBQUs7QUFBQSxRQUN4QixhQUFhLEtBQUssY0FBYyxFQUFFLEdBQUcsS0FBSyxZQUFZLElBQUk7QUFBQSxRQUMxRCxlQUFlLEtBQUssVUFBVTtBQUFBLFFBQzlCLGVBQWUsS0FBSyxNQUFNLElBQUksT0FBTztBQUFBLFFBQ3JDLGVBQWUsS0FBSyxNQUFNLElBQUksT0FBTztBQUFBLE1BQ3ZDO0FBQUEsSUFDRjtBQUFBLElBRVEscUJBQTJCO0FBQ2pDLFlBQU0sTUFBTTtBQUNaLFlBQU0sU0FBcUI7QUFBQSxRQUN6QixJQUFJLFFBQVE7QUFDVixpQkFBTyxJQUFJLGlCQUFpQjtBQUFBLFFBQzlCO0FBQUEsUUFDQSxJQUFJLFNBQWlCO0FBQ25CLGdCQUFNLFFBQVEsS0FBSyxJQUFJLEdBQUcsS0FBSyxLQUFLLFVBQVUsSUFBSSxDQUFDO0FBQ25ELGdCQUFNLEtBQUssVUFBVTtBQUNyQixtQkFBUyxJQUFJLEdBQUcsSUFBSSxPQUFPLEtBQUs7QUFDOUIsZ0JBQUksSUFBSSxFQUFFO0FBQUEsVUFDWjtBQUFBLFFBQ0Y7QUFBQSxRQUNBLFFBQVE7QUFDTixjQUFJLFVBQVU7QUFDZCxjQUFJLGlCQUFpQjtBQUFBLFFBQ3ZCO0FBQUEsUUFDQSxTQUFTO0FBQ1AsY0FBSSxJQUFJLFdBQVcsUUFBUyxLQUFJLFVBQVU7QUFBQSxlQUNyQztBQUNILGdCQUFJLFVBQVU7QUFDZCxnQkFBSSxpQkFBaUI7QUFBQSxVQUN2QjtBQUFBLFFBQ0Y7QUFBQSxRQUNBLFFBQVE7QUFDTixjQUFJLFVBQVU7QUFBQSxRQUNoQjtBQUFBLFFBQ0EsUUFBUTtBQUNOLGNBQUksZ0JBQWdCLEtBQUs7QUFBQSxRQUMzQjtBQUFBLFFBQ0EsYUFBYSxJQUFZO0FBQ3ZCLGNBQUksYUFBYSxFQUFFO0FBQUEsUUFDckI7QUFBQSxRQUNBLGtCQUFrQjtBQUNoQixjQUFJLGdCQUFnQjtBQUFBLFFBQ3RCO0FBQUEsTUFDRjtBQUNBLGFBQU8sT0FBTztBQUFBLElBQ2hCO0FBQUEsSUFFTyxVQUFnQjtBQUNyQiwyQkFBcUIsS0FBSyxLQUFLO0FBQy9CLFdBQUssTUFBTSxRQUFRO0FBQUEsSUFDckI7QUFBQSxFQUNGO0FBRUEsU0FBTyxpQkFBaUIsb0JBQW9CLE1BQU07QUFDaEQsUUFBSSxxQkFBcUI7QUFBQSxFQUMzQixDQUFDOyIsCiAgIm5hbWVzIjogW10KfQo=
