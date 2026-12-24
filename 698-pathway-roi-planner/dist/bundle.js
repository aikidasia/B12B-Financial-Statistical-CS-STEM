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

  // src/model.ts
  var PATHWAY_ORDER = [
    "public_uni",
    "abroad",
    "vocational",
    "apprenticeship"
  ];
  function createDefaultPathways() {
    return {
      public_uni: {
        id: "public_uni",
        name: "Local Public University",
        shortName: "Public Univ",
        tagline: "4-yr degree \xB7 Moderate tuition \xB7 Steady salary trajectory",
        color: "#38bdf8",
        colorSoft: "rgba(56, 189, 248, 0.20)",
        studyYears: 4,
        tuitionPerYear: 11500,
        grantsPerYear: 3500,
        livingPerYear: 12e3,
        studyIncomePerYear: 5500,
        startingSalary: 58e3,
        salaryGrowthPct: 5.5,
        loanAprPct: 5.5,
        hasCertBonus: false,
        certBonusAmount: 0,
        certBonusLabel: ""
      },
      abroad: {
        id: "abroad",
        name: "Scholarship Abroad",
        shortName: "Abroad Grant",
        tagline: "4-yr global degree \xB7 Merit grant offset \xB7 High international ceiling",
        color: "#a78bfa",
        colorSoft: "rgba(167, 139, 250, 0.20)",
        studyYears: 4,
        tuitionPerYear: 24e3,
        grantsPerYear: 18e3,
        livingPerYear: 16500,
        studyIncomePerYear: 3500,
        startingSalary: 68e3,
        salaryGrowthPct: 6.5,
        loanAprPct: 5.5,
        hasCertBonus: false,
        certBonusAmount: 0,
        certBonusLabel: ""
      },
      vocational: {
        id: "vocational",
        name: "Vocational Tech Diploma",
        shortName: "Tech Diploma",
        tagline: "2-yr applied program \xB7 Low debt \xB7 Yr 5 Cert Contract Bonus",
        color: "#2dd4bf",
        colorSoft: "rgba(45, 212, 191, 0.22)",
        studyYears: 2,
        tuitionPerYear: 6500,
        grantsPerYear: 2e3,
        livingPerYear: 11500,
        studyIncomePerYear: 6500,
        startingSalary: 52e3,
        salaryGrowthPct: 4.5,
        loanAprPct: 5,
        hasCertBonus: true,
        certBonusAmount: 11500,
        certBonusLabel: "Cloud & Systems Cert (+$11.5k/yr)"
      },
      apprenticeship: {
        id: "apprenticeship",
        name: "Gap-Year Apprenticeship",
        shortName: "Apprentice",
        tagline: "1-yr paid trade \xB7 Zero/low debt \xB7 Immediate income + Yr 5 Master Bonus",
        color: "#f59e0b",
        colorSoft: "rgba(245, 158, 11, 0.20)",
        studyYears: 1,
        tuitionPerYear: 1800,
        grantsPerYear: 1200,
        livingPerYear: 11e3,
        studyIncomePerYear: 29e3,
        startingSalary: 47e3,
        salaryGrowthPct: 4.2,
        loanAprPct: 4.5,
        hasCertBonus: true,
        certBonusAmount: 8500,
        certBonusLabel: "Master Trade Contract (+$8.5k/yr)"
      }
    };
  }
  function createDefaultScenario() {
    return {
      stressTestPct: 0,
      inflationCrunch: true,
      certBonusEnabled: true,
      housingTrimPct: 0,
      textbookTrimPerYear: 0,
      showAllCurves: true
    };
  }
  var DISCOUNT_RATE = 0.04;
  var EFFECTIVE_TAX_RATE = 0.18;
  function computeAnnualLoanPayment(principal, aprPct, termYears = 10) {
    if (principal <= 0) return 0;
    const r = aprPct / 100;
    if (r <= 1e-4) return principal / termYears;
    return principal * r / (1 - Math.pow(1 + r, -termYears));
  }
  function projectPathway(config, scenario) {
    const years = [];
    const stressFactor = 1 - scenario.stressTestPct / 100;
    const housingFactor = 1 - scenario.housingTrimPct / 100;
    let cashReserve = 0;
    let debtBalance = 0;
    let peakDebt = 0;
    let fixedAnnualDebtPayment = 0;
    let graduationGrossIncome = config.startingSalary * stressFactor;
    let npv = 0;
    for (let y = 1; y <= 10; y++) {
      const isStudyYear = y <= config.studyYears;
      const inflationMultiplier = scenario.inflationCrunch && (y === 5 || y === 6) ? 1.14 : 1;
      const baseLiving = config.livingPerYear * Math.pow(1.02, y - 1) * housingFactor;
      const livingOutflow = Math.round(baseLiving * inflationMultiplier);
      const inflationHit = Math.round(baseLiving * (inflationMultiplier - 1));
      let tuitionOutflow = 0;
      let grossIncome = 0;
      let certBonusEarned = 0;
      let debtService = 0;
      if (isStudyYear) {
        const textbookSavings = scenario.textbookTrimPerYear;
        const netTuition = Math.max(
          0,
          config.tuitionPerYear - config.grantsPerYear - textbookSavings
        );
        tuitionOutflow = Math.round(netTuition * (scenario.inflationCrunch && (y === 5 || y === 6) ? 1.08 : 1));
        grossIncome = Math.round(config.studyIncomePerYear * stressFactor);
        const netStudyIncome = grossIncome * 0.92;
        const annualDeficit = tuitionOutflow + livingOutflow - netStudyIncome;
        if (annualDeficit > 0) {
          debtBalance = debtBalance * (1 + config.loanAprPct / 100 * 0.5) + annualDeficit;
          peakDebt = Math.max(peakDebt, debtBalance);
        } else {
          cashReserve += -annualDeficit;
        }
        if (y === config.studyYears && debtBalance > 0) {
          fixedAnnualDebtPayment = computeAnnualLoanPayment(debtBalance, config.loanAprPct, 10);
        }
      } else {
        const careerYearIdx = y - config.studyYears - 1;
        const baseCareerSalary = config.startingSalary * Math.pow(1 + config.salaryGrowthPct / 100, careerYearIdx) * stressFactor;
        if (scenario.certBonusEnabled && config.hasCertBonus && y >= 5) {
          certBonusEarned = Math.round(config.certBonusAmount * stressFactor);
        }
        grossIncome = Math.round(baseCareerSalary + certBonusEarned);
        if (careerYearIdx === 0) {
          graduationGrossIncome = grossIncome;
        }
        const afterTaxIncome = grossIncome * (1 - EFFECTIVE_TAX_RATE);
        if (debtBalance > 0) {
          const interest = debtBalance * (config.loanAprPct / 100);
          const totalDue = debtBalance + interest;
          const payment = Math.min(totalDue, Math.max(fixedAnnualDebtPayment, interest + 100));
          debtService = Math.round(payment);
          debtBalance = Math.max(0, totalDue - payment);
        }
        const netFlow = afterTaxIncome - livingOutflow - debtService;
        cashReserve += netFlow;
      }
      const cumulativeNetWorth = Math.round(cashReserve - debtBalance);
      const prevNetWorth = years.length > 0 ? years[years.length - 1].cumulativeNetWorth : 0;
      const annualNetCashFlow = cumulativeNetWorth - prevNetWorth;
      npv += annualNetCashFlow / Math.pow(1 + DISCOUNT_RATE, y);
      years.push({
        year: y,
        isStudyYear,
        grossIncome,
        tuitionOutflow,
        livingOutflow,
        debtService,
        annualNetCashFlow,
        debtBalance: Math.round(debtBalance),
        cumulativeNetWorth,
        inflationHit,
        certBonusEarned
      });
    }
    let breakEvenYear = null;
    for (let i = 0; i < years.length; i++) {
      const pt = years[i];
      if (pt.cumulativeNetWorth >= 0) {
        const staysPositive = years.slice(i).every((future) => future.cumulativeNetWorth >= -500);
        if (staysPositive) {
          breakEvenYear = pt.year;
          break;
        }
      }
    }
    const peakDebtPayment = peakDebt > 0 ? computeAnnualLoanPayment(peakDebt, config.loanAprPct, 10) : 0;
    const dtiRatioPct = graduationGrossIncome > 0 ? Math.round(peakDebtPayment / graduationGrossIncome * 1e3) / 10 : 0;
    const year10NetWorth = years[years.length - 1].cumulativeNetWorth;
    const yr5 = years[4];
    const yr6 = years[5];
    const negativeLateTrend = year10NetWorth < 0 || years[9].annualNetCashFlow < 0 || yr5.annualNetCashFlow < 0 && yr6.annualNetCashFlow < 0 && !yr5.isStudyYear;
    const riskReasons = [];
    let riskLevel = "safe";
    if (dtiRatioPct > 22) {
      riskLevel = "high_risk";
      riskReasons.push(`High Debt-to-Income (${dtiRatioPct.toFixed(1)}% > 22%)`);
    } else if (dtiRatioPct > 12) {
      riskLevel = "caution";
      riskReasons.push(`Elevated DTI (${dtiRatioPct.toFixed(1)}%)`);
    }
    if (year10NetWorth < 0) {
      riskLevel = "high_risk";
      riskReasons.push("Negative 10-Year Net Worth");
    } else if (breakEvenYear === null || breakEvenYear >= 9) {
      if (riskLevel === "safe") riskLevel = "caution";
      riskReasons.push(breakEvenYear ? `Late break-even (Yr ${breakEvenYear})` : "No break-even in 10 yrs");
    }
    if (negativeLateTrend && riskLevel !== "high_risk") {
      riskLevel = "high_risk";
      riskReasons.push("Negative cash-flow trendline");
    }
    if (riskReasons.length === 0) {
      riskReasons.push("Comfortable repayment & positive equity");
    }
    const hasNegativeTrendAlert = riskLevel === "high_risk" || negativeLateTrend;
    return {
      id: config.id,
      config,
      years,
      year10NetWorth,
      npv: Math.round(npv),
      peakDebt: Math.round(peakDebt),
      breakEvenYear,
      dtiRatioPct,
      riskLevel,
      riskReasons,
      hasNegativeTrendAlert,
      opportunityCost: 0
      // Populated once all 4 pathways are projected
    };
  }
  function projectAllPathways(pathways, scenario) {
    const result = {};
    let bestNetWorth = -Infinity;
    for (const id of PATHWAY_ORDER) {
      const proj = projectPathway(pathways[id], scenario);
      result[id] = proj;
      if (proj.year10NetWorth > bestNetWorth) {
        bestNetWorth = proj.year10NetWorth;
      }
    }
    for (const id of PATHWAY_ORDER) {
      result[id].opportunityCost = Math.max(0, bestNetWorth - result[id].year10NetWorth);
    }
    return result;
  }
  function evaluateMilestones(activeConfig, activeProjection, scenario) {
    const stressScenario = {
      ...scenario,
      stressTestPct: Math.max(15, scenario.stressTestPct)
    };
    const stressProj = projectPathway(activeConfig, stressScenario);
    const stressTestSafe = stressProj.riskLevel === "safe" && stressProj.year10NetWorth > 0;
    const fastBreakEven = activeProjection.breakEvenYear !== null && activeProjection.breakEvenYear <= 5;
    const yr5 = activeProjection.years[4];
    const yr6 = activeProjection.years[5];
    const inflationResilient = scenario.inflationCrunch ? yr5.annualNetCashFlow > 0 && yr6.annualNetCashFlow > 0 : activeProjection.year10NetWorth > 5e4;
    const completedCount = (stressTestSafe ? 1 : 0) + (fastBreakEven ? 1 : 0) + (inflationResilient ? 1 : 0);
    let score = 20;
    if (activeProjection.riskLevel === "safe") score += 25;
    else if (activeProjection.riskLevel === "caution") score += 12;
    if (stressTestSafe) score += 20;
    if (fastBreakEven) score += 18;
    if (inflationResilient) score += 17;
    return {
      stressTestSafe,
      fastBreakEven,
      inflationResilient,
      completedCount,
      readinessScore: Math.min(100, Math.max(0, score))
    };
  }
  function formatCurrency(value, compact = false) {
    const sign = value < 0 ? "-" : "";
    const abs = Math.abs(value);
    if (compact) {
      if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
      if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(abs >= 1e5 ? 0 : 1)}k`;
      return `${sign}$${Math.round(abs)}`;
    }
    return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
  }

  // src/chart.ts
  var TimelineChart = class {
    canvas;
    ctx;
    width = 800;
    height = 400;
    dpr = 1;
    projections = null;
    activeId = "public_uni";
    scenario = null;
    // Smoothly animated values for each pathway's 10-year curve
    displayedCurves = {
      public_uni: new Array(10).fill(0),
      abroad: new Array(10).fill(0),
      vocational: new Array(10).fill(0),
      apprenticeship: new Array(10).fill(0)
    };
    hasInitializedCurves = false;
    hoveredYear = null;
    selectedYear = 10;
    animTime = 0;
    particles = [];
    onYearSelect;
    // Chart plot bounds
    padLeft = 68;
    padRight = 26;
    padTop = 34;
    padBottom = 38;
    constructor(canvas, onYearSelect) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Could not initialize 2D canvas context for TimelineChart");
      }
      this.ctx = ctx;
      this.onYearSelect = onYearSelect;
      this.bindPointerEvents();
      this.resize();
    }
    bindPointerEvents() {
      const pickYear = (clientX, clientY) => {
        const rect = this.canvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        if (x < this.padLeft - 14 || x > this.width - this.padRight + 14 || y < this.padTop - 10 || y > this.height - this.padBottom + 16) {
          return null;
        }
        const plotW = Math.max(1, this.width - this.padLeft - this.padRight);
        const t = Math.max(0, Math.min(1, (x - this.padLeft) / plotW));
        return Math.max(1, Math.min(10, Math.round(t * 9) + 1));
      };
      this.canvas.addEventListener("pointermove", (e) => {
        this.hoveredYear = pickYear(e.clientX, e.clientY);
      });
      this.canvas.addEventListener("pointerleave", () => {
        this.hoveredYear = null;
      });
      this.canvas.addEventListener("pointerdown", (e) => {
        const yr = pickYear(e.clientX, e.clientY);
        if (yr !== null) {
          this.selectedYear = yr;
          this.hoveredYear = yr;
          this.onYearSelect?.(yr);
        }
      });
    }
    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect.width));
      const h = Math.max(80, Math.floor(rect.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = w;
      this.height = h;
      this.canvas.width = Math.floor(w * this.dpr);
      this.canvas.height = Math.floor(h * this.dpr);
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
      this.padLeft = w < 460 ? 54 : 68;
      this.padRight = w < 460 ? 18 : 28;
      this.padTop = h < 240 ? 28 : 34;
      this.padBottom = h < 240 ? 30 : 38;
    }
    setData(projections, activeId, scenario) {
      this.projections = projections;
      this.activeId = activeId;
      this.scenario = scenario;
      if (!this.hasInitializedCurves) {
        for (const id of PATHWAY_ORDER) {
          this.displayedCurves[id] = projections[id].years.map((y) => y.cumulativeNetWorth);
        }
        this.hasInitializedCurves = true;
      }
    }
    setSelectedYear(year) {
      this.selectedYear = Math.max(1, Math.min(10, year));
    }
    getSelectedYear() {
      return this.selectedYear;
    }
    spawnCelebration(color = "#2dd4bf") {
      const plotW = this.width - this.padLeft - this.padRight;
      const cx = this.padLeft + plotW * 0.55;
      const cy = this.padTop + (this.height - this.padTop - this.padBottom) * 0.42;
      for (let i = 0; i < 24; i++) {
        const angle = Math.PI * 2 * i / 24 + Math.random() * 0.3;
        const speed = 45 + Math.random() * 110;
        this.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 25,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.45,
          color: i % 3 === 0 ? "#f8fafc" : color,
          size: 2.5 + Math.random() * 2.5
        });
      }
    }
    update(dt) {
      this.animTime += dt;
      if (this.projections) {
        const lerp = 1 - Math.exp(-dt * 11);
        for (const id of PATHWAY_ORDER) {
          const target = this.projections[id].years;
          const curr = this.displayedCurves[id];
          for (let i = 0; i < 10; i++) {
            curr[i] += (target[i].cumulativeNetWorth - curr[i]) * lerp;
          }
        }
      }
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
      }
    }
    render() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
      bgGrad.addColorStop(0, "#0f172a");
      bgGrad.addColorStop(1, "#131d31");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, this.width, this.height);
      if (!this.projections || !this.scenario) {
        ctx.restore();
        return;
      }
      const plotLeft = this.padLeft;
      const plotRight = this.width - this.padRight;
      const plotTop = this.padTop;
      const plotBottom = this.height - this.padBottom;
      const plotW = Math.max(10, plotRight - plotLeft);
      const plotH = Math.max(10, plotBottom - plotTop);
      let minVal = -4e4;
      let maxVal = 12e4;
      const visibleIds = this.scenario.showAllCurves ? PATHWAY_ORDER : [this.activeId];
      for (const id of visibleIds) {
        for (const v of this.displayedCurves[id]) {
          if (v < minVal) minVal = v;
          if (v > maxVal) maxVal = v;
        }
      }
      const rangePad = Math.max(15e3, (maxVal - minVal) * 0.14);
      const yMin = Math.floor((minVal - rangePad) / 1e4) * 1e4;
      const yMax = Math.ceil((maxVal + rangePad) / 1e4) * 1e4;
      const xForYear = (yr) => plotLeft + (yr - 1) / 9 * plotW;
      const yForVal = (val) => {
        const t = (val - yMin) / Math.max(1, yMax - yMin);
        return plotBottom - t * plotH;
      };
      if (this.scenario.inflationCrunch) {
        const x5 = xForYear(5);
        const x6 = xForYear(6);
        const bandGrad = ctx.createLinearGradient(0, plotTop, 0, plotBottom);
        bandGrad.addColorStop(0, "rgba(245, 158, 11, 0.14)");
        bandGrad.addColorStop(1, "rgba(245, 158, 11, 0.04)");
        ctx.fillStyle = bandGrad;
        ctx.fillRect(x5, plotTop, x6 - x5, plotH);
        ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x5, plotTop);
        ctx.lineTo(x5, plotBottom);
        ctx.moveTo(x6, plotTop);
        ctx.lineTo(x6, plotBottom);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#fbbf24";
        ctx.font = 'bold 10px "SpaceMono", monospace';
        ctx.textAlign = "center";
        ctx.fillText("INFLATION CRUNCH", (x5 + x6) / 2, plotTop + 12);
      }
      const tickCount = this.height < 240 ? 4 : 5;
      ctx.font = '11px "SpaceMono", monospace';
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let i = 0; i <= tickCount; i++) {
        const val = yMin + (yMax - yMin) * i / tickCount;
        const py = yForVal(val);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.11)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(plotLeft, py);
        ctx.lineTo(plotRight, py);
        ctx.stroke();
        ctx.fillStyle = "#94a3b8";
        ctx.fillText(formatCurrency(val, true), plotLeft - 8, py);
      }
      const zeroY = yForVal(0);
      if (zeroY >= plotTop && zeroY <= plotBottom) {
        ctx.strokeStyle = "rgba(226, 232, 240, 0.42)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(plotLeft, zeroY);
        ctx.lineTo(plotRight, zeroY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#e2e8f0";
        ctx.font = 'bold 10px "SpaceMono", monospace';
        ctx.textAlign = "left";
        ctx.fillText("$0 BREAK-EVEN", plotLeft + 6, zeroY - 9);
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.font = '11px "SpaceMono", monospace';
      for (let yr = 1; yr <= 10; yr++) {
        const px = xForYear(yr);
        const isFocus = (this.hoveredYear ?? this.selectedYear) === yr;
        ctx.fillStyle = isFocus ? "#f8fafc" : "#94a3b8";
        ctx.fillText(`Y${yr}`, px, plotBottom + 10);
      }
      if (this.scenario.showAllCurves) {
        for (const id of PATHWAY_ORDER) {
          if (id === this.activeId) continue;
          const proj = this.projections[id];
          this.drawCurve(ctx, this.displayedCurves[id], xForYear, yForVal, proj.config.color, false, zeroY);
        }
      }
      const activeProj = this.projections[this.activeId];
      const activeValues = this.displayedCurves[this.activeId];
      const activeColor = activeProj.hasNegativeTrendAlert ? "#f43f5e" : activeProj.config.color;
      this.drawCurve(ctx, activeValues, xForYear, yForVal, activeColor, true, zeroY);
      if (activeProj.breakEvenYear !== null) {
        const beYr = activeProj.breakEvenYear;
        const bx = xForYear(beYr);
        const by = yForVal(activeValues[beYr - 1]);
        ctx.fillStyle = "#10b981";
        ctx.beginPath();
        ctx.arc(bx, by, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2;
        ctx.stroke();
        const label = `Break-Even Y${beYr}`;
        ctx.font = 'bold 10px "SpaceMono", monospace';
        const tw = ctx.measureText(label).width + 12;
        const pillX = Math.max(plotLeft + 4, Math.min(plotRight - tw - 4, bx - tw / 2));
        const pillY = Math.max(plotTop + 16, by - 28);
        this.drawPill(ctx, pillX, pillY, tw, 18, "#065f46", "#34d399");
        ctx.fillStyle = "#ecfdf5";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, pillX + tw / 2, pillY + 9);
      }
      if (this.scenario.certBonusEnabled && activeProj.config.hasCertBonus) {
        const cx = xForYear(5);
        const cy = yForVal(activeValues[4]);
        const pulse = 1 + Math.sin(this.animTime * 4.5) * 0.14;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = "#2dd4bf";
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(7, 0);
        ctx.lineTo(0, 8);
        ctx.lineTo(-7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
        const tag = "CERT BONUS +";
        ctx.font = 'bold 10px "SpaceMono", monospace';
        const tw = ctx.measureText(tag).width + 12;
        const pillX = Math.min(plotRight - tw - 4, cx + 10);
        const pillY = Math.min(plotBottom - 24, Math.max(plotTop + 20, cy + 12));
        this.drawPill(ctx, pillX, pillY, tw, 18, "#134e4a", "#2dd4bf");
        ctx.fillStyle = "#ccfbf1";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tag, pillX + tw / 2, pillY + 9);
      }
      if (activeProj.hasNegativeTrendAlert) {
        let warnYr = 8;
        let lowestVal = activeValues[7];
        for (let i = 4; i < 10; i++) {
          if (activeValues[i] < lowestVal) {
            lowestVal = activeValues[i];
            warnYr = i + 1;
          }
        }
        const wx = xForYear(warnYr);
        const wy = Math.max(plotTop + 34, Math.min(plotBottom - 26, yForVal(activeValues[warnYr - 1]) - 24));
        const flash = 0.55 + 0.45 * Math.sin(this.animTime * 7.5);
        ctx.fillStyle = `rgba(245, 158, 11, ${0.28 * flash})`;
        ctx.beginPath();
        ctx.arc(wx, wy, 22 + 4 * flash, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(245, 158, 11, ${0.75 + 0.25 * flash})`;
        ctx.beginPath();
        ctx.moveTo(wx, wy - 13);
        ctx.lineTo(wx + 13, wy + 10);
        ctx.lineTo(wx - 13, wy + 10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#fef3c7";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = 'bold 13px "SpaceMono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("!", wx, wy + 1);
        const alertText = "RISK ALERT";
        ctx.font = 'bold 10px "SpaceMono", monospace';
        const aw = ctx.measureText(alertText).width + 12;
        const ax = wx - aw - 18 > plotLeft ? wx - aw - 18 : wx + 18;
        this.drawPill(ctx, ax, wy - 9, aw, 18, `rgba(120, 53, 15, ${0.85 + 0.15 * flash})`, "#f59e0b");
        ctx.fillStyle = "#fef3c7";
        ctx.fillText(alertText, ax + aw / 2, wy);
      }
      const inspectYr = this.hoveredYear ?? this.selectedYear;
      if (inspectYr >= 1 && inspectYr <= 10) {
        const ix = xForYear(inspectYr);
        const iy = yForVal(activeValues[inspectYr - 1]);
        ctx.strokeStyle = "rgba(248, 250, 252, 0.24)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ix, plotTop);
        ctx.lineTo(ix, plotBottom);
        ctx.stroke();
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(ix, iy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = activeColor;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        if (this.hoveredYear !== null) {
          const snap = activeProj.years[inspectYr - 1];
          const boxW = 178;
          const boxH = 70;
          const bx = ix + 14 + boxW < plotRight ? ix + 14 : Math.max(plotLeft + 6, ix - boxW - 14);
          const by = Math.max(plotTop + 8, Math.min(plotBottom - boxH - 8, iy - boxH / 2));
          this.drawPill(ctx, bx, by, boxW, boxH, "rgba(15, 23, 42, 0.94)", activeColor);
          ctx.textAlign = "left";
          ctx.textBaseline = "top";
          ctx.fillStyle = "#f8fafc";
          ctx.font = 'bold 11px "SpaceMono", monospace';
          ctx.fillText(`Year ${snap.year} \xB7 ${snap.isStudyYear ? "Study" : "Career"}`, bx + 10, by + 8);
          ctx.font = '11px "SpaceMono", monospace';
          ctx.fillStyle = snap.cumulativeNetWorth >= 0 ? "#34d399" : "#fb7185";
          ctx.fillText(`Net Worth: ${formatCurrency(snap.cumulativeNetWorth)}`, bx + 10, by + 26);
          ctx.fillStyle = "#cbd5e1";
          ctx.fillText(`Income:    ${formatCurrency(snap.grossIncome)}`, bx + 10, by + 41);
          ctx.fillStyle = snap.debtBalance > 0 ? "#fbbf24" : "#94a3b8";
          ctx.fillText(`Debt Bal:  ${formatCurrency(snap.debtBalance)}`, bx + 10, by + 55);
        }
      }
      for (const p of this.particles) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }
    traceSmoothPath(ctx, pts) {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[Math.min(pts.length - 1, i + 2)];
        const tension = 0.22;
        const cp1x = p1.x + (p2.x - p0.x) * tension;
        const cp1y = p1.y + (p2.y - p0.y) * tension;
        const cp2x = p2.x - (p3.x - p1.x) * tension;
        const cp2y = p2.y - (p3.y - p1.y) * tension;
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
      }
    }
    drawCurve(ctx, values, xForYear, yForVal, color, isActive, zeroY) {
      const pts = values.map((v, idx) => ({
        x: xForYear(idx + 1),
        y: yForVal(v)
      }));
      if (isActive) {
        ctx.save();
        ctx.beginPath();
        this.traceSmoothPath(ctx, pts);
        const clampedZero = Math.max(this.padTop, Math.min(this.height - this.padBottom, zeroY));
        ctx.lineTo(pts[pts.length - 1].x, clampedZero);
        ctx.lineTo(pts[0].x, clampedZero);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, this.padTop, 0, this.height - this.padBottom);
        grad.addColorStop(0, this.hexWithAlpha(color, 0.3));
        grad.addColorStop(1, this.hexWithAlpha(color, 0.02));
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.beginPath();
      this.traceSmoothPath(ctx, pts);
      ctx.strokeStyle = isActive ? color : this.hexWithAlpha(color, 0.45);
      ctx.lineWidth = isActive ? 3.2 : 1.75;
      if (isActive) {
        ctx.shadowColor = this.hexWithAlpha(color, 0.55);
        ctx.shadowBlur = 10;
      }
      ctx.stroke();
      ctx.restore();
      if (isActive) {
        for (const p of pts) {
          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
    }
    drawPill(ctx, x, y, w, h, fill, stroke) {
      const r = 6;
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
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    hexWithAlpha(hex, alpha) {
      const clean = hex.replace("#", "");
      if (clean.length !== 6) return `rgba(56, 189, 248, ${alpha})`;
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  };

  // src/main.ts
  var PathwayROIApp = class {
    pathways = createDefaultPathways();
    scenario = createDefaultScenario();
    activeId = "public_uni";
    screen = "title";
    paused = false;
    projections;
    milestones;
    prevMilestoneCount = 0;
    prevRiskLevel = "safe";
    chart;
    audio = createAudio({
      bgmVolume: 0.24,
      sfxVolume: 0.55,
      muteStorageKey: "pathway_roi_muted",
      defaultSfxMinGapMs: 70
    });
    audioUnlocked = false;
    bgmStarted = false;
    lastTimestamp = 0;
    rafId = 0;
    saveTimer = 0;
    prevGamepadButtons = [];
    // DOM References
    titleOverlay;
    reportOverlay;
    startBtn;
    muteBtn;
    resetBtn;
    finalizeBtn;
    restartBtn;
    compareToggle;
    pathwayTabsEl;
    kpiBreakEven;
    kpiNetWorth;
    kpiNpv;
    kpiOppCost;
    dtiBadgeEl;
    dtiValueEl;
    riskBannerEl;
    riskBannerTextEl;
    readinessScoreEl;
    milestonesEl;
    yearStripEl;
    activeHeaderTitle;
    activeHeaderTag;
    // Sliders
    slTuition;
    valTuition;
    slGrants;
    valGrants;
    slLiving;
    valLiving;
    slSalary;
    valSalary;
    slGrowth;
    valGrowth;
    slHousingTrim;
    valHousingTrim;
    slTextbookTrim;
    valTextbookTrim;
    stressBtns;
    chkInflation;
    chkCertBonus;
    certBonusNote;
    reportSummaryEl;
    constructor() {
      this.titleOverlay = this.mustEl("title-overlay");
      this.reportOverlay = this.mustEl("report-overlay");
      this.startBtn = this.mustEl("btn-start");
      this.muteBtn = this.mustEl("btn-mute");
      this.resetBtn = this.mustEl("btn-reset");
      this.finalizeBtn = this.mustEl("btn-finalize");
      this.restartBtn = this.mustEl("btn-restart");
      this.compareToggle = this.mustEl("chk-compare-all");
      this.pathwayTabsEl = this.mustEl("pathway-tabs");
      this.kpiBreakEven = this.mustEl("kpi-breakeven");
      this.kpiNetWorth = this.mustEl("kpi-networth");
      this.kpiNpv = this.mustEl("kpi-npv");
      this.kpiOppCost = this.mustEl("kpi-oppcost");
      this.dtiBadgeEl = this.mustEl("dti-badge");
      this.dtiValueEl = this.mustEl("dti-value");
      this.riskBannerEl = this.mustEl("risk-banner");
      this.riskBannerTextEl = this.mustEl("risk-banner-text");
      this.readinessScoreEl = this.mustEl("readiness-score");
      this.milestonesEl = this.mustEl("milestone-list");
      this.yearStripEl = this.mustEl("year-inspector-strip");
      this.activeHeaderTitle = this.mustEl("active-pathway-title");
      this.activeHeaderTag = this.mustEl("active-pathway-tagline");
      this.slTuition = this.mustEl("sl-tuition");
      this.valTuition = this.mustEl("val-tuition");
      this.slGrants = this.mustEl("sl-grants");
      this.valGrants = this.mustEl("val-grants");
      this.slLiving = this.mustEl("sl-living");
      this.valLiving = this.mustEl("val-living");
      this.slSalary = this.mustEl("sl-salary");
      this.valSalary = this.mustEl("val-salary");
      this.slGrowth = this.mustEl("sl-growth");
      this.valGrowth = this.mustEl("val-growth");
      this.slHousingTrim = this.mustEl("sl-housing-trim");
      this.valHousingTrim = this.mustEl("val-housing-trim");
      this.slTextbookTrim = this.mustEl("sl-textbook-trim");
      this.valTextbookTrim = this.mustEl("val-textbook-trim");
      this.stressBtns = document.querySelectorAll("[data-stress]");
      this.chkInflation = this.mustEl("chk-inflation");
      this.chkCertBonus = this.mustEl("chk-cert-bonus");
      this.certBonusNote = this.mustEl("cert-bonus-note");
      this.reportSummaryEl = this.mustEl("report-summary");
      const canvas = this.mustEl("timeline-canvas");
      this.chart = new TimelineChart(canvas, (yr) => {
        this.playSfx("click");
        this.renderYearStrip(yr);
        this.syncWindowHandle();
      });
      this.projections = projectAllPathways(this.pathways, this.scenario);
      this.milestones = evaluateMilestones(
        this.pathways[this.activeId],
        this.projections[this.activeId],
        this.scenario
      );
      this.prevMilestoneCount = this.milestones.completedCount;
      this.prevRiskLevel = this.projections[this.activeId].riskLevel;
      this.initAudioAssets();
      this.bindUIEvents();
      this.renderPathwayTabs();
      this.syncSlidersFromActive();
      this.recomputeAndRender(false);
      this.updateMuteButton();
      this.registerWindowGame();
      this.hydrateSavedState();
      window.addEventListener("resize", () => this.chart.resize());
      document.fonts?.ready?.then(() => {
        this.chart.resize();
        this.chart.render();
      });
      this.lastTimestamp = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
    mustEl(id) {
      const el = document.getElementById(id);
      if (!el) throw new Error(`Missing required element #${id}`);
      return el;
    }
    async initAudioAssets() {
      await this.audio.load({
        bgm: "assets/audio/bgm_advisory.mp3",
        click: "assets/audio/sfx_click.wav",
        chime: "assets/audio/sfx_chime.wav",
        bonus: "assets/audio/sfx_bonus.wav",
        warning: "assets/audio/sfx_warning.wav",
        complete: "assets/audio/sfx_complete.wav"
      });
    }
    ensureAudioUnlocked() {
      if (!this.audioUnlocked) {
        this.audio.unlock();
        this.audioUnlocked = true;
      }
      if (!this.bgmStarted && this.screen !== "title") {
        this.audio.playBgm("bgm", { loop: true, volume: 0.22, fadeMs: 600 });
        this.bgmStarted = true;
      }
    }
    playSfx(key) {
      if (!this.audioUnlocked) return;
      this.audio.playSfx(key);
    }
    async hydrateSavedState() {
      try {
        const saved = await loadState("planner_v1", null);
        if (saved && saved.pathways && saved.scenario && saved.activeId) {
          const defaults = createDefaultPathways();
          for (const id of PATHWAY_ORDER) {
            if (saved.pathways[id]) {
              this.pathways[id] = { ...defaults[id], ...saved.pathways[id] };
            }
          }
          this.scenario = { ...createDefaultScenario(), ...saved.scenario };
          if (PATHWAY_ORDER.includes(saved.activeId)) {
            this.activeId = saved.activeId;
          }
          this.syncSlidersFromActive();
          this.recomputeAndRender(false);
        }
      } catch {
      }
    }
    scheduleSave() {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = window.setTimeout(() => {
        const payload = {
          activeId: this.activeId,
          pathways: this.pathways,
          scenario: this.scenario
        };
        saveState("planner_v1", payload).catch(() => {
        });
      }, 600);
    }
    bindUIEvents() {
      const startPlanning = () => {
        this.screen = "playing";
        document.body.classList.remove("screen-title");
        this.titleOverlay.classList.add("hidden");
        this.reportOverlay.classList.add("hidden");
        this.ensureAudioUnlocked();
        this.playSfx("chime");
        this.chart.resize();
        this.syncWindowHandle();
      };
      this.startBtn.addEventListener("click", startPlanning);
      this.titleOverlay.addEventListener("click", (e) => {
        if (e.target === this.titleOverlay) {
          startPlanning();
        }
      });
      this.muteBtn.addEventListener("click", () => {
        this.ensureAudioUnlocked();
        this.audio.toggleMute();
        this.updateMuteButton();
        this.syncWindowHandle();
      });
      this.resetBtn.addEventListener("click", () => {
        this.ensureAudioUnlocked();
        this.playSfx("click");
        this.resetDefaults();
      });
      this.finalizeBtn.addEventListener("click", () => {
        this.ensureAudioUnlocked();
        this.openDecisionReport();
      });
      this.restartBtn.addEventListener("click", () => {
        this.ensureAudioUnlocked();
        this.playSfx("click");
        this.screen = "playing";
        this.reportOverlay.classList.add("hidden");
        this.syncWindowHandle();
      });
      this.compareToggle.addEventListener("change", () => {
        this.ensureAudioUnlocked();
        this.playSfx("click");
        this.scenario.showAllCurves = this.compareToggle.checked;
        this.recomputeAndRender(false);
        this.scheduleSave();
      });
      const bindSlider = (input, onChange) => {
        input.addEventListener("input", () => {
          this.ensureAudioUnlocked();
          onChange(Number(input.value));
          this.recomputeAndRender(true);
          this.scheduleSave();
        });
        input.addEventListener("change", () => {
          this.playSfx("click");
        });
      };
      bindSlider(this.slTuition, (v) => {
        this.pathways[this.activeId].tuitionPerYear = v;
      });
      bindSlider(this.slGrants, (v) => {
        this.pathways[this.activeId].grantsPerYear = v;
      });
      bindSlider(this.slLiving, (v) => {
        this.pathways[this.activeId].livingPerYear = v;
      });
      bindSlider(this.slSalary, (v) => {
        this.pathways[this.activeId].startingSalary = v;
      });
      bindSlider(this.slGrowth, (v) => {
        this.pathways[this.activeId].salaryGrowthPct = v;
      });
      bindSlider(this.slHousingTrim, (v) => {
        this.scenario.housingTrimPct = v;
      });
      bindSlider(this.slTextbookTrim, (v) => {
        this.scenario.textbookTrimPerYear = v;
      });
      this.stressBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.ensureAudioUnlocked();
          const pct = Number(btn.dataset.stress || "0");
          this.setStressTest(pct);
        });
      });
      this.chkInflation.addEventListener("change", () => {
        this.ensureAudioUnlocked();
        this.playSfx("click");
        this.scenario.inflationCrunch = this.chkInflation.checked;
        this.recomputeAndRender(true);
        this.scheduleSave();
      });
      this.chkCertBonus.addEventListener("change", () => {
        this.ensureAudioUnlocked();
        this.scenario.certBonusEnabled = this.chkCertBonus.checked;
        if (this.scenario.certBonusEnabled && this.pathways[this.activeId].hasCertBonus) {
          this.playSfx("bonus");
          this.chart.spawnCelebration("#2dd4bf");
        } else {
          this.playSfx("click");
        }
        this.recomputeAndRender(true);
        this.scheduleSave();
      });
      window.addEventListener("keydown", (e) => {
        if (this.screen === "title" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          startPlanning();
          return;
        }
        if (this.screen !== "playing") {
          if (this.screen === "gameover" && e.key === "Escape") {
            this.screen = "playing";
            this.reportOverlay.classList.add("hidden");
            this.syncWindowHandle();
          }
          return;
        }
        if (e.key === "1") this.selectPathway("public_uni");
        else if (e.key === "2") this.selectPathway("abroad");
        else if (e.key === "3") this.selectPathway("vocational");
        else if (e.key === "4") this.selectPathway("apprenticeship");
        else if (e.key.toLowerCase() === "s") {
          const next = this.scenario.stressTestPct === 0 ? 15 : this.scenario.stressTestPct === 15 ? 20 : 0;
          this.setStressTest(next);
        } else if (e.key.toLowerCase() === "m") {
          this.ensureAudioUnlocked();
          this.audio.toggleMute();
          this.updateMuteButton();
        }
      });
    }
    selectPathway(id) {
      this.ensureAudioUnlocked();
      this.activeId = id;
      this.playSfx("click");
      this.syncSlidersFromActive();
      this.recomputeAndRender(false);
      this.scheduleSave();
    }
    setStressTest(pct) {
      this.scenario.stressTestPct = pct;
      this.playSfx("click");
      this.syncSlidersFromActive();
      this.recomputeAndRender(true);
      this.scheduleSave();
    }
    resetDefaults() {
      this.pathways = createDefaultPathways();
      this.scenario = createDefaultScenario();
      this.syncSlidersFromActive();
      this.recomputeAndRender(false);
      this.scheduleSave();
    }
    renderPathwayTabs() {
      this.pathwayTabsEl.innerHTML = "";
      for (const id of PATHWAY_ORDER) {
        const cfg = this.pathways[id];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "pathway-tab";
        btn.dataset.pathway = id;
        btn.innerHTML = `
        <span class="tab-top">
          <span class="tab-dot" style="background:${cfg.color}"></span>
          <span class="tab-name">${cfg.shortName}</span>
          <span class="tab-yr">${cfg.studyYears}y</span>
        </span>
        <span class="tab-networth" data-tab-nw="${id}">--</span>
      `;
        btn.addEventListener("click", () => this.selectPathway(id));
        this.pathwayTabsEl.appendChild(btn);
      }
    }
    syncSlidersFromActive() {
      const cfg = this.pathways[this.activeId];
      this.slTuition.value = String(cfg.tuitionPerYear);
      this.slGrants.value = String(cfg.grantsPerYear);
      this.slLiving.value = String(cfg.livingPerYear);
      this.slSalary.value = String(cfg.startingSalary);
      this.slGrowth.value = String(cfg.salaryGrowthPct);
      this.slHousingTrim.value = String(this.scenario.housingTrimPct);
      this.slTextbookTrim.value = String(this.scenario.textbookTrimPerYear);
      this.chkInflation.checked = this.scenario.inflationCrunch;
      this.chkCertBonus.checked = this.scenario.certBonusEnabled;
      this.compareToggle.checked = this.scenario.showAllCurves;
      this.stressBtns.forEach((btn) => {
        const pct = Number(btn.dataset.stress || "0");
        btn.classList.toggle("active", pct === this.scenario.stressTestPct);
      });
    }
    recomputeAndRender(triggerAudioFeedback) {
      this.projections = projectAllPathways(this.pathways, this.scenario);
      const activeCfg = this.pathways[this.activeId];
      const activeProj = this.projections[this.activeId];
      this.milestones = evaluateMilestones(activeCfg, activeProj, this.scenario);
      if (triggerAudioFeedback) {
        if (this.milestones.completedCount > this.prevMilestoneCount) {
          this.playSfx("chime");
          this.chart.spawnCelebration("#10b981");
        } else if (activeProj.riskLevel === "high_risk" && this.prevRiskLevel !== "high_risk") {
          this.playSfx("warning");
        }
      }
      this.prevMilestoneCount = this.milestones.completedCount;
      this.prevRiskLevel = activeProj.riskLevel;
      this.valTuition.textContent = formatCurrency(activeCfg.tuitionPerYear);
      this.valGrants.textContent = formatCurrency(activeCfg.grantsPerYear);
      this.valLiving.textContent = formatCurrency(activeCfg.livingPerYear);
      this.valSalary.textContent = formatCurrency(activeCfg.startingSalary);
      this.valGrowth.textContent = `${activeCfg.salaryGrowthPct.toFixed(1)}%`;
      this.valHousingTrim.textContent = `-${this.scenario.housingTrimPct}%`;
      this.valTextbookTrim.textContent = `-${formatCurrency(this.scenario.textbookTrimPerYear)}/yr`;
      this.activeHeaderTitle.textContent = activeCfg.name;
      this.activeHeaderTitle.style.color = activeCfg.color;
      this.activeHeaderTag.textContent = activeCfg.tagline;
      if (activeCfg.hasCertBonus) {
        this.certBonusNote.textContent = this.scenario.certBonusEnabled ? `Active Yr 5+: ${activeCfg.certBonusLabel}` : `Available Yr 5+: ${activeCfg.certBonusLabel}`;
        this.certBonusNote.classList.add("eligible");
      } else {
        this.certBonusNote.textContent = "Applies to Vocational & Apprenticeship tracks";
        this.certBonusNote.classList.remove("eligible");
      }
      for (const id of PATHWAY_ORDER) {
        const proj = this.projections[id];
        const tabBtn = this.pathwayTabsEl.querySelector(`[data-pathway="${id}"]`);
        if (tabBtn) {
          tabBtn.classList.toggle("active", id === this.activeId);
          tabBtn.style.borderColor = id === this.activeId ? this.pathways[id].color : "";
        }
        const nwEl = this.pathwayTabsEl.querySelector(`[data-tab-nw="${id}"]`);
        if (nwEl) {
          nwEl.textContent = formatCurrency(proj.year10NetWorth, true);
          nwEl.className = `tab-networth ${proj.year10NetWorth >= 0 ? "pos" : "neg"}`;
        }
      }
      this.kpiBreakEven.textContent = activeProj.breakEvenYear !== null ? `Year ${activeProj.breakEvenYear}` : "Never (>10y)";
      this.kpiBreakEven.className = `kpi-value ${activeProj.breakEvenYear !== null && activeProj.breakEvenYear <= 5 ? "pos" : activeProj.breakEvenYear === null ? "neg" : ""}`;
      this.kpiNetWorth.textContent = formatCurrency(activeProj.year10NetWorth, true);
      this.kpiNetWorth.className = `kpi-value ${activeProj.year10NetWorth >= 0 ? "pos" : "neg"}`;
      this.kpiNpv.textContent = formatCurrency(activeProj.npv, true);
      this.kpiOppCost.textContent = activeProj.opportunityCost === 0 ? "Top ROI" : `-${formatCurrency(activeProj.opportunityCost, true)}`;
      this.kpiOppCost.className = `kpi-value ${activeProj.opportunityCost === 0 ? "pos" : "warn"}`;
      this.dtiValueEl.textContent = `${activeProj.dtiRatioPct.toFixed(1)}% DTI`;
      this.dtiBadgeEl.className = `dti-badge ${activeProj.riskLevel}`;
      if (activeProj.riskLevel === "safe") {
        this.dtiBadgeEl.textContent = "SAFE";
      } else if (activeProj.riskLevel === "caution") {
        this.dtiBadgeEl.textContent = "CAUTION";
      } else {
        this.dtiBadgeEl.textContent = "HIGH RISK";
      }
      if (activeProj.hasNegativeTrendAlert) {
        this.riskBannerEl.classList.remove("hidden");
        this.riskBannerTextEl.textContent = `Risk Alert: ${activeProj.riskReasons.join(" \xB7 ")} \u2014 Trim housing/textbooks or add grants.`;
      } else {
        this.riskBannerEl.classList.add("hidden");
      }
      this.readinessScoreEl.textContent = `${this.milestones.readinessScore}/100`;
      this.milestonesEl.innerHTML = `
      <div class="milestone-chip ${this.milestones.stressTestSafe ? "done" : ""}">
        <span class="ms-icon">${this.milestones.stressTestSafe ? "\u2713" : "\u25CB"}</span>
        <span>Stress-Test Safe (-15%)</span>
      </div>
      <div class="milestone-chip ${this.milestones.fastBreakEven ? "done" : ""}">
        <span class="ms-icon">${this.milestones.fastBreakEven ? "\u2713" : "\u25CB"}</span>
        <span>Break-Even \u2264 Yr 5</span>
      </div>
      <div class="milestone-chip ${this.milestones.inflationResilient ? "done" : ""}">
        <span class="ms-icon">${this.milestones.inflationResilient ? "\u2713" : "\u25CB"}</span>
        <span>Inflation Resilient</span>
      </div>
    `;
      this.renderYearStrip(this.chart.getSelectedYear());
      this.chart.setData(this.projections, this.activeId, this.scenario);
      this.syncWindowHandle();
    }
    renderYearStrip(year) {
      const proj = this.projections[this.activeId];
      const snap = proj.years[year - 1];
      if (!snap) return;
      this.yearStripEl.innerHTML = `
      <span class="ys-tag">Year ${snap.year} (${snap.isStudyYear ? "Study" : "Career"})</span>
      <span>Income: <strong>${formatCurrency(snap.grossIncome)}</strong></span>
      <span>Living: <strong>${formatCurrency(snap.livingOutflow)}</strong></span>
      <span>Debt Bal: <strong class="${snap.debtBalance > 0 ? "warn" : "pos"}">${formatCurrency(snap.debtBalance)}</strong></span>
      <span>Net Worth: <strong class="${snap.cumulativeNetWorth >= 0 ? "pos" : "neg"}">${formatCurrency(snap.cumulativeNetWorth)}</strong></span>
    `;
    }
    openDecisionReport() {
      this.screen = "gameover";
      this.playSfx("complete");
      const activeProj = this.projections[this.activeId];
      const sorted = PATHWAY_ORDER.map((id) => this.projections[id]).sort(
        (a, b) => b.year10NetWorth - a.year10NetWorth
      );
      const rowsHtml = sorted.map((p, idx) => {
        const isSelected = p.id === this.activeId;
        return `
          <div class="report-row ${isSelected ? "selected" : ""}">
            <span class="rr-rank">#${idx + 1}</span>
            <span class="rr-name" style="color:${p.config.color}">${p.config.name}${isSelected ? " \u2605" : ""}</span>
            <span class="rr-be">${p.breakEvenYear ? `Yr ${p.breakEvenYear}` : ">10y"}</span>
            <span class="rr-dti ${p.riskLevel}">${p.dtiRatioPct.toFixed(1)}%</span>
            <span class="rr-nw ${p.year10NetWorth >= 0 ? "pos" : "neg"}">${formatCurrency(p.year10NetWorth, true)}</span>
          </div>
        `;
      }).join("");
      this.reportSummaryEl.innerHTML = `
      <div class="report-hero">
        <div>
          <div class="report-label">Selected Pathway</div>
          <div class="report-title" style="color:${activeProj.config.color}">${activeProj.config.name}</div>
          <div class="report-sub">Stress Test: -${this.scenario.stressTestPct}% \xB7 Readiness Score: <strong>${this.milestones.readinessScore}/100</strong></div>
        </div>
        <div class="report-badge ${activeProj.riskLevel}">${activeProj.riskLevel.replace("_", " ").toUpperCase()}</div>
      </div>
      <div class="report-table-head">
        <span>Rank</span><span>Pathway</span><span>Break-Even</span><span>DTI</span><span>10-Yr Net Worth</span>
      </div>
      <div class="report-table">${rowsHtml}</div>
    `;
      this.reportOverlay.classList.remove("hidden");
      this.syncWindowHandle();
    }
    updateMuteButton() {
      const muted = this.audio.isMuted();
      this.muteBtn.textContent = muted ? "Muted" : "Audio On";
      this.muteBtn.classList.toggle("muted", muted);
    }
    pollGamepad() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads[0];
      if (!pad) return;
      const pressed = (idx) => Boolean(pad.buttons[idx]?.pressed);
      const justPressed = (idx) => pressed(idx) && !this.prevGamepadButtons[idx];
      if (this.screen === "title" && (justPressed(0) || justPressed(9))) {
        this.startBtn.click();
      } else if (this.screen === "playing") {
        const currentIdx = PATHWAY_ORDER.indexOf(this.activeId);
        if (justPressed(4) || justPressed(14)) {
          const nextIdx = (currentIdx + PATHWAY_ORDER.length - 1) % PATHWAY_ORDER.length;
          this.selectPathway(PATHWAY_ORDER[nextIdx]);
        } else if (justPressed(5) || justPressed(15)) {
          const nextIdx = (currentIdx + 1) % PATHWAY_ORDER.length;
          this.selectPathway(PATHWAY_ORDER[nextIdx]);
        } else if (justPressed(2)) {
          const next = this.scenario.stressTestPct === 0 ? 15 : this.scenario.stressTestPct === 15 ? 20 : 0;
          this.setStressTest(next);
        } else if (justPressed(0)) {
          this.openDecisionReport();
        }
      } else if (this.screen === "gameover" && (justPressed(0) || justPressed(1))) {
        this.restartBtn.click();
      }
      this.prevGamepadButtons = pad.buttons.map((b) => b.pressed);
    }
    step(dt) {
      if (this.paused) return;
      this.pollGamepad();
      this.chart.update(dt);
      this.chart.render();
    }
    loop = (now) => {
      const dt = Math.min(0.05, Math.max(1e-3, (now - this.lastTimestamp) / 1e3));
      this.lastTimestamp = now;
      this.step(dt);
      this.rafId = requestAnimationFrame(this.loop);
    };
    getRuntimeState() {
      const activeProj = this.projections[this.activeId];
      return {
        screen: this.screen,
        score: this.milestones.readinessScore,
        lives: activeProj.riskLevel === "safe" ? 3 : activeProj.riskLevel === "caution" ? 2 : 1,
        player: {
          activePathway: this.activeId,
          selectedYear: this.chart.getSelectedYear()
        },
        activePathway: this.activeId,
        breakEvenYear: activeProj.breakEvenYear,
        dtiRatioPct: activeProj.dtiRatioPct,
        riskLevel: activeProj.riskLevel,
        stressTestPct: this.scenario.stressTestPct,
        year10NetWorth: activeProj.year10NetWorth,
        npv: activeProj.npv,
        milestonesCompleted: this.milestones.completedCount,
        muted: this.audio.isMuted()
      };
    }
    syncWindowHandle() {
      if (window.game) {
        window.game.state = this.getRuntimeState();
      }
    }
    registerWindowGame() {
      window.game = {
        state: this.getRuntimeState(),
        sim: (seconds) => {
          const steps = Math.max(1, Math.round(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            this.step(dt);
          }
          this.syncWindowHandle();
        },
        pause: () => {
          this.paused = true;
        },
        resume: () => {
          this.paused = false;
        },
        selectPathway: (id) => this.selectPathway(id),
        setStressTest: (pct) => this.setStressTest(pct),
        resetDefaults: () => this.resetDefaults()
      };
    }
    dispose() {
      cancelAnimationFrame(this.rafId);
      this.audio.dispose();
    }
  };
  window.addEventListener("DOMContentLoaded", () => {
    new PathwayROIApp();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9tb2RlbC50cyIsICIuLi9zcmMvY2hhcnQudHMiLCAiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQge1xuICBNaWxlc3RvbmVTdGF0dXMsXG4gIFBhdGh3YXlDb25maWcsXG4gIFBhdGh3YXlJZCxcbiAgUGF0aHdheVByb2plY3Rpb24sXG4gIFJpc2tMZXZlbCxcbiAgU2NlbmFyaW9TZXR0aW5ncyxcbiAgWWVhclNuYXBzaG90LFxufSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IFBBVEhXQVlfT1JERVI6IFBhdGh3YXlJZFtdID0gW1xuICAncHVibGljX3VuaScsXG4gICdhYnJvYWQnLFxuICAndm9jYXRpb25hbCcsXG4gICdhcHByZW50aWNlc2hpcCcsXG5dO1xuXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlRGVmYXVsdFBhdGh3YXlzKCk6IFJlY29yZDxQYXRod2F5SWQsIFBhdGh3YXlDb25maWc+IHtcbiAgcmV0dXJuIHtcbiAgICBwdWJsaWNfdW5pOiB7XG4gICAgICBpZDogJ3B1YmxpY191bmknLFxuICAgICAgbmFtZTogJ0xvY2FsIFB1YmxpYyBVbml2ZXJzaXR5JyxcbiAgICAgIHNob3J0TmFtZTogJ1B1YmxpYyBVbml2JyxcbiAgICAgIHRhZ2xpbmU6ICc0LXlyIGRlZ3JlZSBcdTAwQjcgTW9kZXJhdGUgdHVpdGlvbiBcdTAwQjcgU3RlYWR5IHNhbGFyeSB0cmFqZWN0b3J5JyxcbiAgICAgIGNvbG9yOiAnIzM4YmRmOCcsXG4gICAgICBjb2xvclNvZnQ6ICdyZ2JhKDU2LCAxODksIDI0OCwgMC4yMCknLFxuICAgICAgc3R1ZHlZZWFyczogNCxcbiAgICAgIHR1aXRpb25QZXJZZWFyOiAxMTUwMCxcbiAgICAgIGdyYW50c1BlclllYXI6IDM1MDAsXG4gICAgICBsaXZpbmdQZXJZZWFyOiAxMjAwMCxcbiAgICAgIHN0dWR5SW5jb21lUGVyWWVhcjogNTUwMCxcbiAgICAgIHN0YXJ0aW5nU2FsYXJ5OiA1ODAwMCxcbiAgICAgIHNhbGFyeUdyb3d0aFBjdDogNS41LFxuICAgICAgbG9hbkFwclBjdDogNS41LFxuICAgICAgaGFzQ2VydEJvbnVzOiBmYWxzZSxcbiAgICAgIGNlcnRCb251c0Ftb3VudDogMCxcbiAgICAgIGNlcnRCb251c0xhYmVsOiAnJyxcbiAgICB9LFxuICAgIGFicm9hZDoge1xuICAgICAgaWQ6ICdhYnJvYWQnLFxuICAgICAgbmFtZTogJ1NjaG9sYXJzaGlwIEFicm9hZCcsXG4gICAgICBzaG9ydE5hbWU6ICdBYnJvYWQgR3JhbnQnLFxuICAgICAgdGFnbGluZTogJzQteXIgZ2xvYmFsIGRlZ3JlZSBcdTAwQjcgTWVyaXQgZ3JhbnQgb2Zmc2V0IFx1MDBCNyBIaWdoIGludGVybmF0aW9uYWwgY2VpbGluZycsXG4gICAgICBjb2xvcjogJyNhNzhiZmEnLFxuICAgICAgY29sb3JTb2Z0OiAncmdiYSgxNjcsIDEzOSwgMjUwLCAwLjIwKScsXG4gICAgICBzdHVkeVllYXJzOiA0LFxuICAgICAgdHVpdGlvblBlclllYXI6IDI0MDAwLFxuICAgICAgZ3JhbnRzUGVyWWVhcjogMTgwMDAsXG4gICAgICBsaXZpbmdQZXJZZWFyOiAxNjUwMCxcbiAgICAgIHN0dWR5SW5jb21lUGVyWWVhcjogMzUwMCxcbiAgICAgIHN0YXJ0aW5nU2FsYXJ5OiA2ODAwMCxcbiAgICAgIHNhbGFyeUdyb3d0aFBjdDogNi41LFxuICAgICAgbG9hbkFwclBjdDogNS41LFxuICAgICAgaGFzQ2VydEJvbnVzOiBmYWxzZSxcbiAgICAgIGNlcnRCb251c0Ftb3VudDogMCxcbiAgICAgIGNlcnRCb251c0xhYmVsOiAnJyxcbiAgICB9LFxuICAgIHZvY2F0aW9uYWw6IHtcbiAgICAgIGlkOiAndm9jYXRpb25hbCcsXG4gICAgICBuYW1lOiAnVm9jYXRpb25hbCBUZWNoIERpcGxvbWEnLFxuICAgICAgc2hvcnROYW1lOiAnVGVjaCBEaXBsb21hJyxcbiAgICAgIHRhZ2xpbmU6ICcyLXlyIGFwcGxpZWQgcHJvZ3JhbSBcdTAwQjcgTG93IGRlYnQgXHUwMEI3IFlyIDUgQ2VydCBDb250cmFjdCBCb251cycsXG4gICAgICBjb2xvcjogJyMyZGQ0YmYnLFxuICAgICAgY29sb3JTb2Z0OiAncmdiYSg0NSwgMjEyLCAxOTEsIDAuMjIpJyxcbiAgICAgIHN0dWR5WWVhcnM6IDIsXG4gICAgICB0dWl0aW9uUGVyWWVhcjogNjUwMCxcbiAgICAgIGdyYW50c1BlclllYXI6IDIwMDAsXG4gICAgICBsaXZpbmdQZXJZZWFyOiAxMTUwMCxcbiAgICAgIHN0dWR5SW5jb21lUGVyWWVhcjogNjUwMCxcbiAgICAgIHN0YXJ0aW5nU2FsYXJ5OiA1MjAwMCxcbiAgICAgIHNhbGFyeUdyb3d0aFBjdDogNC41LFxuICAgICAgbG9hbkFwclBjdDogNS4wLFxuICAgICAgaGFzQ2VydEJvbnVzOiB0cnVlLFxuICAgICAgY2VydEJvbnVzQW1vdW50OiAxMTUwMCxcbiAgICAgIGNlcnRCb251c0xhYmVsOiAnQ2xvdWQgJiBTeXN0ZW1zIENlcnQgKCskMTEuNWsveXIpJyxcbiAgICB9LFxuICAgIGFwcHJlbnRpY2VzaGlwOiB7XG4gICAgICBpZDogJ2FwcHJlbnRpY2VzaGlwJyxcbiAgICAgIG5hbWU6ICdHYXAtWWVhciBBcHByZW50aWNlc2hpcCcsXG4gICAgICBzaG9ydE5hbWU6ICdBcHByZW50aWNlJyxcbiAgICAgIHRhZ2xpbmU6ICcxLXlyIHBhaWQgdHJhZGUgXHUwMEI3IFplcm8vbG93IGRlYnQgXHUwMEI3IEltbWVkaWF0ZSBpbmNvbWUgKyBZciA1IE1hc3RlciBCb251cycsXG4gICAgICBjb2xvcjogJyNmNTllMGInLFxuICAgICAgY29sb3JTb2Z0OiAncmdiYSgyNDUsIDE1OCwgMTEsIDAuMjApJyxcbiAgICAgIHN0dWR5WWVhcnM6IDEsXG4gICAgICB0dWl0aW9uUGVyWWVhcjogMTgwMCxcbiAgICAgIGdyYW50c1BlclllYXI6IDEyMDAsXG4gICAgICBsaXZpbmdQZXJZZWFyOiAxMTAwMCxcbiAgICAgIHN0dWR5SW5jb21lUGVyWWVhcjogMjkwMDAsXG4gICAgICBzdGFydGluZ1NhbGFyeTogNDcwMDAsXG4gICAgICBzYWxhcnlHcm93dGhQY3Q6IDQuMixcbiAgICAgIGxvYW5BcHJQY3Q6IDQuNSxcbiAgICAgIGhhc0NlcnRCb251czogdHJ1ZSxcbiAgICAgIGNlcnRCb251c0Ftb3VudDogODUwMCxcbiAgICAgIGNlcnRCb251c0xhYmVsOiAnTWFzdGVyIFRyYWRlIENvbnRyYWN0ICgrJDguNWsveXIpJyxcbiAgICB9LFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlRGVmYXVsdFNjZW5hcmlvKCk6IFNjZW5hcmlvU2V0dGluZ3Mge1xuICByZXR1cm4ge1xuICAgIHN0cmVzc1Rlc3RQY3Q6IDAsXG4gICAgaW5mbGF0aW9uQ3J1bmNoOiB0cnVlLFxuICAgIGNlcnRCb251c0VuYWJsZWQ6IHRydWUsXG4gICAgaG91c2luZ1RyaW1QY3Q6IDAsXG4gICAgdGV4dGJvb2tUcmltUGVyWWVhcjogMCxcbiAgICBzaG93QWxsQ3VydmVzOiB0cnVlLFxuICB9O1xufVxuXG5jb25zdCBESVNDT1VOVF9SQVRFID0gMC4wNDsgLy8gNCUgTlBWIGRpc2NvdW50IHJhdGVcbmNvbnN0IEVGRkVDVElWRV9UQVhfUkFURSA9IDAuMTg7IC8vIFNpbXBsaWZpZWQgcGF5cm9sbC9pbmNvbWUgdGF4IGZvciB0YWtlLWhvbWUgcmVhbGlzbVxuXG5mdW5jdGlvbiBjb21wdXRlQW5udWFsTG9hblBheW1lbnQocHJpbmNpcGFsOiBudW1iZXIsIGFwclBjdDogbnVtYmVyLCB0ZXJtWWVhcnMgPSAxMCk6IG51bWJlciB7XG4gIGlmIChwcmluY2lwYWwgPD0gMCkgcmV0dXJuIDA7XG4gIGNvbnN0IHIgPSBhcHJQY3QgLyAxMDA7XG4gIGlmIChyIDw9IDAuMDAwMSkgcmV0dXJuIHByaW5jaXBhbCAvIHRlcm1ZZWFycztcbiAgcmV0dXJuIChwcmluY2lwYWwgKiByKSAvICgxIC0gTWF0aC5wb3coMSArIHIsIC10ZXJtWWVhcnMpKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHByb2plY3RQYXRod2F5KFxuICBjb25maWc6IFBhdGh3YXlDb25maWcsXG4gIHNjZW5hcmlvOiBTY2VuYXJpb1NldHRpbmdzXG4pOiBQYXRod2F5UHJvamVjdGlvbiB7XG4gIGNvbnN0IHllYXJzOiBZZWFyU25hcHNob3RbXSA9IFtdO1xuICBjb25zdCBzdHJlc3NGYWN0b3IgPSAxIC0gc2NlbmFyaW8uc3RyZXNzVGVzdFBjdCAvIDEwMDtcbiAgY29uc3QgaG91c2luZ0ZhY3RvciA9IDEgLSBzY2VuYXJpby5ob3VzaW5nVHJpbVBjdCAvIDEwMDtcblxuICBsZXQgY2FzaFJlc2VydmUgPSAwO1xuICBsZXQgZGVidEJhbGFuY2UgPSAwO1xuICBsZXQgcGVha0RlYnQgPSAwO1xuICBsZXQgZml4ZWRBbm51YWxEZWJ0UGF5bWVudCA9IDA7XG4gIGxldCBncmFkdWF0aW9uR3Jvc3NJbmNvbWUgPSBjb25maWcuc3RhcnRpbmdTYWxhcnkgKiBzdHJlc3NGYWN0b3I7XG4gIGxldCBucHYgPSAwO1xuXG4gIGZvciAobGV0IHkgPSAxOyB5IDw9IDEwOyB5KyspIHtcbiAgICBjb25zdCBpc1N0dWR5WWVhciA9IHkgPD0gY29uZmlnLnN0dWR5WWVhcnM7XG5cbiAgICAvLyBNaWQtZGVjYWRlIGluZmxhdGlvbiBjcnVuY2ggaGl0cyBZZWFycyA1ICYgNiAoKzE0JSBvbiBsaXZpbmcgJiBzdXBwbHkgY29zdHMpXG4gICAgY29uc3QgaW5mbGF0aW9uTXVsdGlwbGllciA9XG4gICAgICBzY2VuYXJpby5pbmZsYXRpb25DcnVuY2ggJiYgKHkgPT09IDUgfHwgeSA9PT0gNikgPyAxLjE0IDogMS4wO1xuXG4gICAgLy8gR3JhZHVhbCBiYXNlbGluZSBsaXZpbmcgY29zdCBjcmVlcCAoKzIlL3lyKVxuICAgIGNvbnN0IGJhc2VMaXZpbmcgPSBjb25maWcubGl2aW5nUGVyWWVhciAqIE1hdGgucG93KDEuMDIsIHkgLSAxKSAqIGhvdXNpbmdGYWN0b3I7XG4gICAgY29uc3QgbGl2aW5nT3V0ZmxvdyA9IE1hdGgucm91bmQoYmFzZUxpdmluZyAqIGluZmxhdGlvbk11bHRpcGxpZXIpO1xuICAgIGNvbnN0IGluZmxhdGlvbkhpdCA9IE1hdGgucm91bmQoYmFzZUxpdmluZyAqIChpbmZsYXRpb25NdWx0aXBsaWVyIC0gMSkpO1xuXG4gICAgbGV0IHR1aXRpb25PdXRmbG93ID0gMDtcbiAgICBsZXQgZ3Jvc3NJbmNvbWUgPSAwO1xuICAgIGxldCBjZXJ0Qm9udXNFYXJuZWQgPSAwO1xuICAgIGxldCBkZWJ0U2VydmljZSA9IDA7XG5cbiAgICBpZiAoaXNTdHVkeVllYXIpIHtcbiAgICAgIGNvbnN0IHRleHRib29rU2F2aW5ncyA9IHNjZW5hcmlvLnRleHRib29rVHJpbVBlclllYXI7XG4gICAgICBjb25zdCBuZXRUdWl0aW9uID0gTWF0aC5tYXgoXG4gICAgICAgIDAsXG4gICAgICAgIGNvbmZpZy50dWl0aW9uUGVyWWVhciAtIGNvbmZpZy5ncmFudHNQZXJZZWFyIC0gdGV4dGJvb2tTYXZpbmdzXG4gICAgICApO1xuICAgICAgdHVpdGlvbk91dGZsb3cgPSBNYXRoLnJvdW5kKG5ldFR1aXRpb24gKiAoc2NlbmFyaW8uaW5mbGF0aW9uQ3J1bmNoICYmICh5ID09PSA1IHx8IHkgPT09IDYpID8gMS4wOCA6IDEuMCkpO1xuICAgICAgZ3Jvc3NJbmNvbWUgPSBNYXRoLnJvdW5kKGNvbmZpZy5zdHVkeUluY29tZVBlclllYXIgKiBzdHJlc3NGYWN0b3IpO1xuXG4gICAgICAvLyBNb2Rlc3QgOCUgdGF4IG9uIHBhcnQtdGltZSAvIGFwcHJlbnRpY2Ugc3R1ZHkgZWFybmluZ3NcbiAgICAgIGNvbnN0IG5ldFN0dWR5SW5jb21lID0gZ3Jvc3NJbmNvbWUgKiAwLjkyO1xuICAgICAgY29uc3QgYW5udWFsRGVmaWNpdCA9IHR1aXRpb25PdXRmbG93ICsgbGl2aW5nT3V0ZmxvdyAtIG5ldFN0dWR5SW5jb21lO1xuXG4gICAgICBpZiAoYW5udWFsRGVmaWNpdCA+IDApIHtcbiAgICAgICAgLy8gQm9ycm93IHRvIGNvdmVyIG5ldCBlZHVjYXRpb24gKyBsaXZpbmcgZGVmaWNpdFxuICAgICAgICBkZWJ0QmFsYW5jZSA9IGRlYnRCYWxhbmNlICogKDEgKyBjb25maWcubG9hbkFwclBjdCAvIDEwMCAqIDAuNSkgKyBhbm51YWxEZWZpY2l0O1xuICAgICAgICBwZWFrRGVidCA9IE1hdGgubWF4KHBlYWtEZWJ0LCBkZWJ0QmFsYW5jZSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjYXNoUmVzZXJ2ZSArPSAtYW5udWFsRGVmaWNpdDtcbiAgICAgIH1cblxuICAgICAgLy8gTG9jayByZXBheW1lbnQgc2NoZWR1bGUgb24gZmluYWwgc3R1ZHkgeWVhclxuICAgICAgaWYgKHkgPT09IGNvbmZpZy5zdHVkeVllYXJzICYmIGRlYnRCYWxhbmNlID4gMCkge1xuICAgICAgICBmaXhlZEFubnVhbERlYnRQYXltZW50ID0gY29tcHV0ZUFubnVhbExvYW5QYXltZW50KGRlYnRCYWxhbmNlLCBjb25maWcubG9hbkFwclBjdCwgMTApO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICBjb25zdCBjYXJlZXJZZWFySWR4ID0geSAtIGNvbmZpZy5zdHVkeVllYXJzIC0gMTsgLy8gMCBvbiBmaXJzdCBmdWxsLXRpbWUgeWVhclxuICAgICAgY29uc3QgYmFzZUNhcmVlclNhbGFyeSA9XG4gICAgICAgIGNvbmZpZy5zdGFydGluZ1NhbGFyeSAqXG4gICAgICAgIE1hdGgucG93KDEgKyBjb25maWcuc2FsYXJ5R3Jvd3RoUGN0IC8gMTAwLCBjYXJlZXJZZWFySWR4KSAqXG4gICAgICAgIHN0cmVzc0ZhY3RvcjtcblxuICAgICAgLy8gQ2VydGlmaWNhdGlvbiBib251cyB1bmxvY2tzIGF0IFllYXIgNSBmb3Igdm9jYXRpb25hbCAmIGFwcHJlbnRpY2VzaGlwIHRyYWNrc1xuICAgICAgaWYgKHNjZW5hcmlvLmNlcnRCb251c0VuYWJsZWQgJiYgY29uZmlnLmhhc0NlcnRCb251cyAmJiB5ID49IDUpIHtcbiAgICAgICAgY2VydEJvbnVzRWFybmVkID0gTWF0aC5yb3VuZChjb25maWcuY2VydEJvbnVzQW1vdW50ICogc3RyZXNzRmFjdG9yKTtcbiAgICAgIH1cblxuICAgICAgZ3Jvc3NJbmNvbWUgPSBNYXRoLnJvdW5kKGJhc2VDYXJlZXJTYWxhcnkgKyBjZXJ0Qm9udXNFYXJuZWQpO1xuICAgICAgaWYgKGNhcmVlclllYXJJZHggPT09IDApIHtcbiAgICAgICAgZ3JhZHVhdGlvbkdyb3NzSW5jb21lID0gZ3Jvc3NJbmNvbWU7XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IGFmdGVyVGF4SW5jb21lID0gZ3Jvc3NJbmNvbWUgKiAoMSAtIEVGRkVDVElWRV9UQVhfUkFURSk7XG5cbiAgICAgIC8vIERlYnQgcmVwYXltZW50XG4gICAgICBpZiAoZGVidEJhbGFuY2UgPiAwKSB7XG4gICAgICAgIGNvbnN0IGludGVyZXN0ID0gZGVidEJhbGFuY2UgKiAoY29uZmlnLmxvYW5BcHJQY3QgLyAxMDApO1xuICAgICAgICBjb25zdCB0b3RhbER1ZSA9IGRlYnRCYWxhbmNlICsgaW50ZXJlc3Q7XG4gICAgICAgIGNvbnN0IHBheW1lbnQgPSBNYXRoLm1pbih0b3RhbER1ZSwgTWF0aC5tYXgoZml4ZWRBbm51YWxEZWJ0UGF5bWVudCwgaW50ZXJlc3QgKyAxMDApKTtcbiAgICAgICAgZGVidFNlcnZpY2UgPSBNYXRoLnJvdW5kKHBheW1lbnQpO1xuICAgICAgICBkZWJ0QmFsYW5jZSA9IE1hdGgubWF4KDAsIHRvdGFsRHVlIC0gcGF5bWVudCk7XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IG5ldEZsb3cgPSBhZnRlclRheEluY29tZSAtIGxpdmluZ091dGZsb3cgLSBkZWJ0U2VydmljZTtcbiAgICAgIGNhc2hSZXNlcnZlICs9IG5ldEZsb3c7XG4gICAgfVxuXG4gICAgY29uc3QgY3VtdWxhdGl2ZU5ldFdvcnRoID0gTWF0aC5yb3VuZChjYXNoUmVzZXJ2ZSAtIGRlYnRCYWxhbmNlKTtcbiAgICBjb25zdCBwcmV2TmV0V29ydGggPSB5ZWFycy5sZW5ndGggPiAwID8geWVhcnNbeWVhcnMubGVuZ3RoIC0gMV0uY3VtdWxhdGl2ZU5ldFdvcnRoIDogMDtcbiAgICBjb25zdCBhbm51YWxOZXRDYXNoRmxvdyA9IGN1bXVsYXRpdmVOZXRXb3J0aCAtIHByZXZOZXRXb3J0aDtcblxuICAgIG5wdiArPSBhbm51YWxOZXRDYXNoRmxvdyAvIE1hdGgucG93KDEgKyBESVNDT1VOVF9SQVRFLCB5KTtcblxuICAgIHllYXJzLnB1c2goe1xuICAgICAgeWVhcjogeSxcbiAgICAgIGlzU3R1ZHlZZWFyLFxuICAgICAgZ3Jvc3NJbmNvbWUsXG4gICAgICB0dWl0aW9uT3V0ZmxvdyxcbiAgICAgIGxpdmluZ091dGZsb3csXG4gICAgICBkZWJ0U2VydmljZSxcbiAgICAgIGFubnVhbE5ldENhc2hGbG93LFxuICAgICAgZGVidEJhbGFuY2U6IE1hdGgucm91bmQoZGVidEJhbGFuY2UpLFxuICAgICAgY3VtdWxhdGl2ZU5ldFdvcnRoLFxuICAgICAgaW5mbGF0aW9uSGl0LFxuICAgICAgY2VydEJvbnVzRWFybmVkLFxuICAgIH0pO1xuICB9XG5cbiAgLy8gQnJlYWstRXZlbiBZZWFyOiBmaXJzdCB5ZWFyIHdoZXJlIGN1bXVsYXRpdmUgbmV0IHdvcnRoIGlzID49IDAgYW5kIHN0YXlzID49IDAgYWZ0ZXJ3YXJkIChvciBmaXJzdCBwb3NpdGl2ZSBjcm9zc2luZyBhZnRlciBzdHVkeSlcbiAgbGV0IGJyZWFrRXZlblllYXI6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IHllYXJzLmxlbmd0aDsgaSsrKSB7XG4gICAgY29uc3QgcHQgPSB5ZWFyc1tpXTtcbiAgICBpZiAocHQuY3VtdWxhdGl2ZU5ldFdvcnRoID49IDApIHtcbiAgICAgIC8vIEVuc3VyZSBpdCBkb2Vzbid0IGltbWVkaWF0ZWx5IGRpcCBuZWdhdGl2ZSBkdXJpbmcgcmVtYWluaW5nIHN0dWR5IHllYXJzXG4gICAgICBjb25zdCBzdGF5c1Bvc2l0aXZlID0geWVhcnMuc2xpY2UoaSkuZXZlcnkoKGZ1dHVyZSkgPT4gZnV0dXJlLmN1bXVsYXRpdmVOZXRXb3J0aCA+PSAtNTAwKTtcbiAgICAgIGlmIChzdGF5c1Bvc2l0aXZlKSB7XG4gICAgICAgIGJyZWFrRXZlblllYXIgPSBwdC55ZWFyO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBwZWFrRGVidFBheW1lbnQgPVxuICAgIHBlYWtEZWJ0ID4gMCA/IGNvbXB1dGVBbm51YWxMb2FuUGF5bWVudChwZWFrRGVidCwgY29uZmlnLmxvYW5BcHJQY3QsIDEwKSA6IDA7XG4gIGNvbnN0IGR0aVJhdGlvUGN0ID1cbiAgICBncmFkdWF0aW9uR3Jvc3NJbmNvbWUgPiAwXG4gICAgICA/IE1hdGgucm91bmQoKHBlYWtEZWJ0UGF5bWVudCAvIGdyYWR1YXRpb25Hcm9zc0luY29tZSkgKiAxMDAwKSAvIDEwXG4gICAgICA6IDA7XG5cbiAgY29uc3QgeWVhcjEwTmV0V29ydGggPSB5ZWFyc1t5ZWFycy5sZW5ndGggLSAxXS5jdW11bGF0aXZlTmV0V29ydGg7XG4gIGNvbnN0IHlyNSA9IHllYXJzWzRdO1xuICBjb25zdCB5cjYgPSB5ZWFyc1s1XTtcbiAgY29uc3QgbmVnYXRpdmVMYXRlVHJlbmQgPVxuICAgIHllYXIxME5ldFdvcnRoIDwgMCB8fFxuICAgIHllYXJzWzldLmFubnVhbE5ldENhc2hGbG93IDwgMCB8fFxuICAgICh5cjUuYW5udWFsTmV0Q2FzaEZsb3cgPCAwICYmIHlyNi5hbm51YWxOZXRDYXNoRmxvdyA8IDAgJiYgIXlyNS5pc1N0dWR5WWVhcik7XG5cbiAgY29uc3Qgcmlza1JlYXNvbnM6IHN0cmluZ1tdID0gW107XG4gIGxldCByaXNrTGV2ZWw6IFJpc2tMZXZlbCA9ICdzYWZlJztcblxuICBpZiAoZHRpUmF0aW9QY3QgPiAyMikge1xuICAgIHJpc2tMZXZlbCA9ICdoaWdoX3Jpc2snO1xuICAgIHJpc2tSZWFzb25zLnB1c2goYEhpZ2ggRGVidC10by1JbmNvbWUgKCR7ZHRpUmF0aW9QY3QudG9GaXhlZCgxKX0lID4gMjIlKWApO1xuICB9IGVsc2UgaWYgKGR0aVJhdGlvUGN0ID4gMTIpIHtcbiAgICByaXNrTGV2ZWwgPSAnY2F1dGlvbic7XG4gICAgcmlza1JlYXNvbnMucHVzaChgRWxldmF0ZWQgRFRJICgke2R0aVJhdGlvUGN0LnRvRml4ZWQoMSl9JSlgKTtcbiAgfVxuXG4gIGlmICh5ZWFyMTBOZXRXb3J0aCA8IDApIHtcbiAgICByaXNrTGV2ZWwgPSAnaGlnaF9yaXNrJztcbiAgICByaXNrUmVhc29ucy5wdXNoKCdOZWdhdGl2ZSAxMC1ZZWFyIE5ldCBXb3J0aCcpO1xuICB9IGVsc2UgaWYgKGJyZWFrRXZlblllYXIgPT09IG51bGwgfHwgYnJlYWtFdmVuWWVhciA+PSA5KSB7XG4gICAgaWYgKHJpc2tMZXZlbCA9PT0gJ3NhZmUnKSByaXNrTGV2ZWwgPSAnY2F1dGlvbic7XG4gICAgcmlza1JlYXNvbnMucHVzaChicmVha0V2ZW5ZZWFyID8gYExhdGUgYnJlYWstZXZlbiAoWXIgJHticmVha0V2ZW5ZZWFyfSlgIDogJ05vIGJyZWFrLWV2ZW4gaW4gMTAgeXJzJyk7XG4gIH1cblxuICBpZiAobmVnYXRpdmVMYXRlVHJlbmQgJiYgcmlza0xldmVsICE9PSAnaGlnaF9yaXNrJykge1xuICAgIHJpc2tMZXZlbCA9ICdoaWdoX3Jpc2snO1xuICAgIHJpc2tSZWFzb25zLnB1c2goJ05lZ2F0aXZlIGNhc2gtZmxvdyB0cmVuZGxpbmUnKTtcbiAgfVxuXG4gIGlmIChyaXNrUmVhc29ucy5sZW5ndGggPT09IDApIHtcbiAgICByaXNrUmVhc29ucy5wdXNoKCdDb21mb3J0YWJsZSByZXBheW1lbnQgJiBwb3NpdGl2ZSBlcXVpdHknKTtcbiAgfVxuXG4gIGNvbnN0IGhhc05lZ2F0aXZlVHJlbmRBbGVydCA9IHJpc2tMZXZlbCA9PT0gJ2hpZ2hfcmlzaycgfHwgbmVnYXRpdmVMYXRlVHJlbmQ7XG5cbiAgcmV0dXJuIHtcbiAgICBpZDogY29uZmlnLmlkLFxuICAgIGNvbmZpZyxcbiAgICB5ZWFycyxcbiAgICB5ZWFyMTBOZXRXb3J0aCxcbiAgICBucHY6IE1hdGgucm91bmQobnB2KSxcbiAgICBwZWFrRGVidDogTWF0aC5yb3VuZChwZWFrRGVidCksXG4gICAgYnJlYWtFdmVuWWVhcixcbiAgICBkdGlSYXRpb1BjdCxcbiAgICByaXNrTGV2ZWwsXG4gICAgcmlza1JlYXNvbnMsXG4gICAgaGFzTmVnYXRpdmVUcmVuZEFsZXJ0LFxuICAgIG9wcG9ydHVuaXR5Q29zdDogMCwgLy8gUG9wdWxhdGVkIG9uY2UgYWxsIDQgcGF0aHdheXMgYXJlIHByb2plY3RlZFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcHJvamVjdEFsbFBhdGh3YXlzKFxuICBwYXRod2F5czogUmVjb3JkPFBhdGh3YXlJZCwgUGF0aHdheUNvbmZpZz4sXG4gIHNjZW5hcmlvOiBTY2VuYXJpb1NldHRpbmdzXG4pOiBSZWNvcmQ8UGF0aHdheUlkLCBQYXRod2F5UHJvamVjdGlvbj4ge1xuICBjb25zdCByZXN1bHQgPSB7fSBhcyBSZWNvcmQ8UGF0aHdheUlkLCBQYXRod2F5UHJvamVjdGlvbj47XG4gIGxldCBiZXN0TmV0V29ydGggPSAtSW5maW5pdHk7XG5cbiAgZm9yIChjb25zdCBpZCBvZiBQQVRIV0FZX09SREVSKSB7XG4gICAgY29uc3QgcHJvaiA9IHByb2plY3RQYXRod2F5KHBhdGh3YXlzW2lkXSwgc2NlbmFyaW8pO1xuICAgIHJlc3VsdFtpZF0gPSBwcm9qO1xuICAgIGlmIChwcm9qLnllYXIxME5ldFdvcnRoID4gYmVzdE5ldFdvcnRoKSB7XG4gICAgICBiZXN0TmV0V29ydGggPSBwcm9qLnllYXIxME5ldFdvcnRoO1xuICAgIH1cbiAgfVxuXG4gIGZvciAoY29uc3QgaWQgb2YgUEFUSFdBWV9PUkRFUikge1xuICAgIHJlc3VsdFtpZF0ub3Bwb3J0dW5pdHlDb3N0ID0gTWF0aC5tYXgoMCwgYmVzdE5ldFdvcnRoIC0gcmVzdWx0W2lkXS55ZWFyMTBOZXRXb3J0aCk7XG4gIH1cblxuICByZXR1cm4gcmVzdWx0O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZXZhbHVhdGVNaWxlc3RvbmVzKFxuICBhY3RpdmVDb25maWc6IFBhdGh3YXlDb25maWcsXG4gIGFjdGl2ZVByb2plY3Rpb246IFBhdGh3YXlQcm9qZWN0aW9uLFxuICBzY2VuYXJpbzogU2NlbmFyaW9TZXR0aW5nc1xuKTogTWlsZXN0b25lU3RhdHVzIHtcbiAgLy8gMS4gU3RyZXNzLVRlc3QgU2FmZTogRFRJIDw9IDEyJSBhbmQgcG9zaXRpdmUgWXIgMTAgTmV0IFdvcnRoIHVuZGVyIGF0IGxlYXN0IC0xNSUgY29uc2VydmF0aXZlIGVhcm5pbmdzXG4gIGNvbnN0IHN0cmVzc1NjZW5hcmlvOiBTY2VuYXJpb1NldHRpbmdzID0ge1xuICAgIC4uLnNjZW5hcmlvLFxuICAgIHN0cmVzc1Rlc3RQY3Q6IE1hdGgubWF4KDE1LCBzY2VuYXJpby5zdHJlc3NUZXN0UGN0KSxcbiAgfTtcbiAgY29uc3Qgc3RyZXNzUHJvaiA9IHByb2plY3RQYXRod2F5KGFjdGl2ZUNvbmZpZywgc3RyZXNzU2NlbmFyaW8pO1xuICBjb25zdCBzdHJlc3NUZXN0U2FmZSA9XG4gICAgc3RyZXNzUHJvai5yaXNrTGV2ZWwgPT09ICdzYWZlJyAmJiBzdHJlc3NQcm9qLnllYXIxME5ldFdvcnRoID4gMDtcblxuICAvLyAyLiBGYXN0IEJyZWFrLUV2ZW46IEJyZWFrLUV2ZW4gWWVhciA8PSA1XG4gIGNvbnN0IGZhc3RCcmVha0V2ZW4gPVxuICAgIGFjdGl2ZVByb2plY3Rpb24uYnJlYWtFdmVuWWVhciAhPT0gbnVsbCAmJiBhY3RpdmVQcm9qZWN0aW9uLmJyZWFrRXZlblllYXIgPD0gNTtcblxuICAvLyAzLiBJbmZsYXRpb24gUmVzaWxpZW50OiBwb3NpdGl2ZSBhbm51YWwgbmV0IGNhc2ggZmxvdyBpbiBZZWFycyA1ICYgNiB3aGVuIGluZmxhdGlvbiBjcnVuY2ggaXMgbW9kZWxlZFxuICBjb25zdCB5cjUgPSBhY3RpdmVQcm9qZWN0aW9uLnllYXJzWzRdO1xuICBjb25zdCB5cjYgPSBhY3RpdmVQcm9qZWN0aW9uLnllYXJzWzVdO1xuICBjb25zdCBpbmZsYXRpb25SZXNpbGllbnQgPVxuICAgIHNjZW5hcmlvLmluZmxhdGlvbkNydW5jaFxuICAgICAgPyB5cjUuYW5udWFsTmV0Q2FzaEZsb3cgPiAwICYmIHlyNi5hbm51YWxOZXRDYXNoRmxvdyA+IDBcbiAgICAgIDogYWN0aXZlUHJvamVjdGlvbi55ZWFyMTBOZXRXb3J0aCA+IDUwMDAwO1xuXG4gIGNvbnN0IGNvbXBsZXRlZENvdW50ID1cbiAgICAoc3RyZXNzVGVzdFNhZmUgPyAxIDogMCkgK1xuICAgIChmYXN0QnJlYWtFdmVuID8gMSA6IDApICtcbiAgICAoaW5mbGF0aW9uUmVzaWxpZW50ID8gMSA6IDApO1xuXG4gIC8vIFJlYWRpbmVzcyBTY29yZSAwLi4xMDBcbiAgbGV0IHNjb3JlID0gMjA7XG4gIGlmIChhY3RpdmVQcm9qZWN0aW9uLnJpc2tMZXZlbCA9PT0gJ3NhZmUnKSBzY29yZSArPSAyNTtcbiAgZWxzZSBpZiAoYWN0aXZlUHJvamVjdGlvbi5yaXNrTGV2ZWwgPT09ICdjYXV0aW9uJykgc2NvcmUgKz0gMTI7XG5cbiAgaWYgKHN0cmVzc1Rlc3RTYWZlKSBzY29yZSArPSAyMDtcbiAgaWYgKGZhc3RCcmVha0V2ZW4pIHNjb3JlICs9IDE4O1xuICBpZiAoaW5mbGF0aW9uUmVzaWxpZW50KSBzY29yZSArPSAxNztcblxuICByZXR1cm4ge1xuICAgIHN0cmVzc1Rlc3RTYWZlLFxuICAgIGZhc3RCcmVha0V2ZW4sXG4gICAgaW5mbGF0aW9uUmVzaWxpZW50LFxuICAgIGNvbXBsZXRlZENvdW50LFxuICAgIHJlYWRpbmVzc1Njb3JlOiBNYXRoLm1pbigxMDAsIE1hdGgubWF4KDAsIHNjb3JlKSksXG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXRDdXJyZW5jeSh2YWx1ZTogbnVtYmVyLCBjb21wYWN0ID0gZmFsc2UpOiBzdHJpbmcge1xuICBjb25zdCBzaWduID0gdmFsdWUgPCAwID8gJy0nIDogJyc7XG4gIGNvbnN0IGFicyA9IE1hdGguYWJzKHZhbHVlKTtcbiAgaWYgKGNvbXBhY3QpIHtcbiAgICBpZiAoYWJzID49IDFfMDAwXzAwMCkgcmV0dXJuIGAke3NpZ259JCR7KGFicyAvIDFfMDAwXzAwMCkudG9GaXhlZCgyKX1NYDtcbiAgICBpZiAoYWJzID49IDFfMDAwKSByZXR1cm4gYCR7c2lnbn0kJHsoYWJzIC8gMV8wMDApLnRvRml4ZWQoYWJzID49IDEwMF8wMDAgPyAwIDogMSl9a2A7XG4gICAgcmV0dXJuIGAke3NpZ259JCR7TWF0aC5yb3VuZChhYnMpfWA7XG4gIH1cbiAgcmV0dXJuIGAke3NpZ259JCR7TWF0aC5yb3VuZChhYnMpLnRvTG9jYWxlU3RyaW5nKCdlbi1VUycpfWA7XG59XG4iLCAiaW1wb3J0IHsgZm9ybWF0Q3VycmVuY3ksIFBBVEhXQVlfT1JERVIgfSBmcm9tICcuL21vZGVsJztcbmltcG9ydCB7IFBhdGh3YXlJZCwgUGF0aHdheVByb2plY3Rpb24sIFNjZW5hcmlvU2V0dGluZ3MgfSBmcm9tICcuL3R5cGVzJztcblxuaW50ZXJmYWNlIFBhcnRpY2xlIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHZ4OiBudW1iZXI7XG4gIHZ5OiBudW1iZXI7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xuICBjb2xvcjogc3RyaW5nO1xuICBzaXplOiBudW1iZXI7XG59XG5cbmV4cG9ydCBjbGFzcyBUaW1lbGluZUNoYXJ0IHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIHdpZHRoID0gODAwO1xuICBwcml2YXRlIGhlaWdodCA9IDQwMDtcbiAgcHJpdmF0ZSBkcHIgPSAxO1xuXG4gIHByaXZhdGUgcHJvamVjdGlvbnM6IFJlY29yZDxQYXRod2F5SWQsIFBhdGh3YXlQcm9qZWN0aW9uPiB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGFjdGl2ZUlkOiBQYXRod2F5SWQgPSAncHVibGljX3VuaSc7XG4gIHByaXZhdGUgc2NlbmFyaW86IFNjZW5hcmlvU2V0dGluZ3MgfCBudWxsID0gbnVsbDtcblxuICAvLyBTbW9vdGhseSBhbmltYXRlZCB2YWx1ZXMgZm9yIGVhY2ggcGF0aHdheSdzIDEwLXllYXIgY3VydmVcbiAgcHJpdmF0ZSBkaXNwbGF5ZWRDdXJ2ZXM6IFJlY29yZDxQYXRod2F5SWQsIG51bWJlcltdPiA9IHtcbiAgICBwdWJsaWNfdW5pOiBuZXcgQXJyYXkoMTApLmZpbGwoMCksXG4gICAgYWJyb2FkOiBuZXcgQXJyYXkoMTApLmZpbGwoMCksXG4gICAgdm9jYXRpb25hbDogbmV3IEFycmF5KDEwKS5maWxsKDApLFxuICAgIGFwcHJlbnRpY2VzaGlwOiBuZXcgQXJyYXkoMTApLmZpbGwoMCksXG4gIH07XG4gIHByaXZhdGUgaGFzSW5pdGlhbGl6ZWRDdXJ2ZXMgPSBmYWxzZTtcblxuICBwcml2YXRlIGhvdmVyZWRZZWFyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzZWxlY3RlZFllYXIgPSAxMDtcbiAgcHJpdmF0ZSBhbmltVGltZSA9IDA7XG4gIHByaXZhdGUgcGFydGljbGVzOiBQYXJ0aWNsZVtdID0gW107XG4gIHByaXZhdGUgb25ZZWFyU2VsZWN0PzogKHllYXI6IG51bWJlcikgPT4gdm9pZDtcblxuICAvLyBDaGFydCBwbG90IGJvdW5kc1xuICBwcml2YXRlIHBhZExlZnQgPSA2ODtcbiAgcHJpdmF0ZSBwYWRSaWdodCA9IDI2O1xuICBwcml2YXRlIHBhZFRvcCA9IDM0O1xuICBwcml2YXRlIHBhZEJvdHRvbSA9IDM4O1xuXG4gIGNvbnN0cnVjdG9yKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQsIG9uWWVhclNlbGVjdD86ICh5ZWFyOiBudW1iZXIpID0+IHZvaWQpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKCdDb3VsZCBub3QgaW5pdGlhbGl6ZSAyRCBjYW52YXMgY29udGV4dCBmb3IgVGltZWxpbmVDaGFydCcpO1xuICAgIH1cbiAgICB0aGlzLmN0eCA9IGN0eDtcbiAgICB0aGlzLm9uWWVhclNlbGVjdCA9IG9uWWVhclNlbGVjdDtcblxuICAgIHRoaXMuYmluZFBvaW50ZXJFdmVudHMoKTtcbiAgICB0aGlzLnJlc2l6ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kUG9pbnRlckV2ZW50cygpOiB2b2lkIHtcbiAgICBjb25zdCBwaWNrWWVhciA9IChjbGllbnRYOiBudW1iZXIsIGNsaWVudFk6IG51bWJlcik6IG51bWJlciB8IG51bGwgPT4ge1xuICAgICAgY29uc3QgcmVjdCA9IHRoaXMuY2FudmFzLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgY29uc3QgeCA9IGNsaWVudFggLSByZWN0LmxlZnQ7XG4gICAgICBjb25zdCB5ID0gY2xpZW50WSAtIHJlY3QudG9wO1xuICAgICAgaWYgKFxuICAgICAgICB4IDwgdGhpcy5wYWRMZWZ0IC0gMTQgfHxcbiAgICAgICAgeCA+IHRoaXMud2lkdGggLSB0aGlzLnBhZFJpZ2h0ICsgMTQgfHxcbiAgICAgICAgeSA8IHRoaXMucGFkVG9wIC0gMTAgfHxcbiAgICAgICAgeSA+IHRoaXMuaGVpZ2h0IC0gdGhpcy5wYWRCb3R0b20gKyAxNlxuICAgICAgKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfVxuICAgICAgY29uc3QgcGxvdFcgPSBNYXRoLm1heCgxLCB0aGlzLndpZHRoIC0gdGhpcy5wYWRMZWZ0IC0gdGhpcy5wYWRSaWdodCk7XG4gICAgICBjb25zdCB0ID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgKHggLSB0aGlzLnBhZExlZnQpIC8gcGxvdFcpKTtcbiAgICAgIHJldHVybiBNYXRoLm1heCgxLCBNYXRoLm1pbigxMCwgTWF0aC5yb3VuZCh0ICogOSkgKyAxKSk7XG4gICAgfTtcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHtcbiAgICAgIHRoaXMuaG92ZXJlZFllYXIgPSBwaWNrWWVhcihlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybGVhdmUnLCAoKSA9PiB7XG4gICAgICB0aGlzLmhvdmVyZWRZZWFyID0gbnVsbDtcbiAgICB9KTtcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGNvbnN0IHlyID0gcGlja1llYXIoZS5jbGllbnRYLCBlLmNsaWVudFkpO1xuICAgICAgaWYgKHlyICE9PSBudWxsKSB7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWRZZWFyID0geXI7XG4gICAgICAgIHRoaXMuaG92ZXJlZFllYXIgPSB5cjtcbiAgICAgICAgdGhpcy5vblllYXJTZWxlY3Q/Lih5cik7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgcmVzaXplKCk6IHZvaWQge1xuICAgIGNvbnN0IHBhcmVudCA9IHRoaXMuY2FudmFzLnBhcmVudEVsZW1lbnQ7XG4gICAgaWYgKCFwYXJlbnQpIHJldHVybjtcbiAgICBjb25zdCByZWN0ID0gcGFyZW50LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IHcgPSBNYXRoLm1heCgyNDAsIE1hdGguZmxvb3IocmVjdC53aWR0aCkpO1xuICAgIGNvbnN0IGggPSBNYXRoLm1heCg4MCwgTWF0aC5mbG9vcihyZWN0LmhlaWdodCkpO1xuICAgIHRoaXMuZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgdGhpcy53aWR0aCA9IHc7XG4gICAgdGhpcy5oZWlnaHQgPSBoO1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5mbG9vcih3ICogdGhpcy5kcHIpO1xuICAgIHRoaXMuY2FudmFzLmhlaWdodCA9IE1hdGguZmxvb3IoaCAqIHRoaXMuZHByKTtcbiAgICB0aGlzLmNhbnZhcy5zdHlsZS53aWR0aCA9IGAke3d9cHhgO1xuICAgIHRoaXMuY2FudmFzLnN0eWxlLmhlaWdodCA9IGAke2h9cHhgO1xuXG4gICAgdGhpcy5wYWRMZWZ0ID0gdyA8IDQ2MCA/IDU0IDogNjg7XG4gICAgdGhpcy5wYWRSaWdodCA9IHcgPCA0NjAgPyAxOCA6IDI4O1xuICAgIHRoaXMucGFkVG9wID0gaCA8IDI0MCA/IDI4IDogMzQ7XG4gICAgdGhpcy5wYWRCb3R0b20gPSBoIDwgMjQwID8gMzAgOiAzODtcbiAgfVxuXG4gIHB1YmxpYyBzZXREYXRhKFxuICAgIHByb2plY3Rpb25zOiBSZWNvcmQ8UGF0aHdheUlkLCBQYXRod2F5UHJvamVjdGlvbj4sXG4gICAgYWN0aXZlSWQ6IFBhdGh3YXlJZCxcbiAgICBzY2VuYXJpbzogU2NlbmFyaW9TZXR0aW5nc1xuICApOiB2b2lkIHtcbiAgICB0aGlzLnByb2plY3Rpb25zID0gcHJvamVjdGlvbnM7XG4gICAgdGhpcy5hY3RpdmVJZCA9IGFjdGl2ZUlkO1xuICAgIHRoaXMuc2NlbmFyaW8gPSBzY2VuYXJpbztcblxuICAgIGlmICghdGhpcy5oYXNJbml0aWFsaXplZEN1cnZlcykge1xuICAgICAgZm9yIChjb25zdCBpZCBvZiBQQVRIV0FZX09SREVSKSB7XG4gICAgICAgIHRoaXMuZGlzcGxheWVkQ3VydmVzW2lkXSA9IHByb2plY3Rpb25zW2lkXS55ZWFycy5tYXAoKHkpID0+IHkuY3VtdWxhdGl2ZU5ldFdvcnRoKTtcbiAgICAgIH1cbiAgICAgIHRoaXMuaGFzSW5pdGlhbGl6ZWRDdXJ2ZXMgPSB0cnVlO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzZXRTZWxlY3RlZFllYXIoeWVhcjogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5zZWxlY3RlZFllYXIgPSBNYXRoLm1heCgxLCBNYXRoLm1pbigxMCwgeWVhcikpO1xuICB9XG5cbiAgcHVibGljIGdldFNlbGVjdGVkWWVhcigpOiBudW1iZXIge1xuICAgIHJldHVybiB0aGlzLnNlbGVjdGVkWWVhcjtcbiAgfVxuXG4gIHB1YmxpYyBzcGF3bkNlbGVicmF0aW9uKGNvbG9yID0gJyMyZGQ0YmYnKTogdm9pZCB7XG4gICAgY29uc3QgcGxvdFcgPSB0aGlzLndpZHRoIC0gdGhpcy5wYWRMZWZ0IC0gdGhpcy5wYWRSaWdodDtcbiAgICBjb25zdCBjeCA9IHRoaXMucGFkTGVmdCArIHBsb3RXICogMC41NTtcbiAgICBjb25zdCBjeSA9IHRoaXMucGFkVG9wICsgKHRoaXMuaGVpZ2h0IC0gdGhpcy5wYWRUb3AgLSB0aGlzLnBhZEJvdHRvbSkgKiAwLjQyO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMjQ7IGkrKykge1xuICAgICAgY29uc3QgYW5nbGUgPSAoTWF0aC5QSSAqIDIgKiBpKSAvIDI0ICsgTWF0aC5yYW5kb20oKSAqIDAuMztcbiAgICAgIGNvbnN0IHNwZWVkID0gNDUgKyBNYXRoLnJhbmRvbSgpICogMTEwO1xuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHg6IGN4LFxuICAgICAgICB5OiBjeSxcbiAgICAgICAgdng6IE1hdGguY29zKGFuZ2xlKSAqIHNwZWVkLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nbGUpICogc3BlZWQgLSAyNSxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMC43NSArIE1hdGgucmFuZG9tKCkgKiAwLjQ1LFxuICAgICAgICBjb2xvcjogaSAlIDMgPT09IDAgPyAnI2Y4ZmFmYycgOiBjb2xvcixcbiAgICAgICAgc2l6ZTogMi41ICsgTWF0aC5yYW5kb20oKSAqIDIuNSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGUoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuYW5pbVRpbWUgKz0gZHQ7XG5cbiAgICBpZiAodGhpcy5wcm9qZWN0aW9ucykge1xuICAgICAgY29uc3QgbGVycCA9IDEgLSBNYXRoLmV4cCgtZHQgKiAxMSk7XG4gICAgICBmb3IgKGNvbnN0IGlkIG9mIFBBVEhXQVlfT1JERVIpIHtcbiAgICAgICAgY29uc3QgdGFyZ2V0ID0gdGhpcy5wcm9qZWN0aW9uc1tpZF0ueWVhcnM7XG4gICAgICAgIGNvbnN0IGN1cnIgPSB0aGlzLmRpc3BsYXllZEN1cnZlc1tpZF07XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTA7IGkrKykge1xuICAgICAgICAgIGN1cnJbaV0gKz0gKHRhcmdldFtpXS5jdW11bGF0aXZlTmV0V29ydGggLSBjdXJyW2ldKSAqIGxlcnA7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gdGhpcy5wYXJ0aWNsZXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLnBhcnRpY2xlc1tpXTtcbiAgICAgIHAubGlmZSArPSBkdDtcbiAgICAgIGlmIChwLmxpZmUgPj0gcC5tYXhMaWZlKSB7XG4gICAgICAgIHRoaXMucGFydGljbGVzLnNwbGljZShpLCAxKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBwLnggKz0gcC52eCAqIGR0O1xuICAgICAgcC55ICs9IHAudnkgKiBkdDtcbiAgICAgIHAudnkgKz0gMTIwICogZHQ7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHJlbmRlcigpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zY2FsZSh0aGlzLmRwciwgdGhpcy5kcHIpO1xuXG4gICAgLy8gQ2xlYXIgd2l0aCBjbGVhbiBkYXJrIHNsYXRlIGdyYWRpZW50XG4gICAgY29uc3QgYmdHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIDAsIDAsIHRoaXMuaGVpZ2h0KTtcbiAgICBiZ0dyYWQuYWRkQ29sb3JTdG9wKDAsICcjMGYxNzJhJyk7XG4gICAgYmdHcmFkLmFkZENvbG9yU3RvcCgxLCAnIzEzMWQzMScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBiZ0dyYWQ7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KTtcblxuICAgIGlmICghdGhpcy5wcm9qZWN0aW9ucyB8fCAhdGhpcy5zY2VuYXJpbykge1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBwbG90TGVmdCA9IHRoaXMucGFkTGVmdDtcbiAgICBjb25zdCBwbG90UmlnaHQgPSB0aGlzLndpZHRoIC0gdGhpcy5wYWRSaWdodDtcbiAgICBjb25zdCBwbG90VG9wID0gdGhpcy5wYWRUb3A7XG4gICAgY29uc3QgcGxvdEJvdHRvbSA9IHRoaXMuaGVpZ2h0IC0gdGhpcy5wYWRCb3R0b207XG4gICAgY29uc3QgcGxvdFcgPSBNYXRoLm1heCgxMCwgcGxvdFJpZ2h0IC0gcGxvdExlZnQpO1xuICAgIGNvbnN0IHBsb3RIID0gTWF0aC5tYXgoMTAsIHBsb3RCb3R0b20gLSBwbG90VG9wKTtcblxuICAgIC8vIERldGVybWluZSBZIGRvbWFpbiBhY3Jvc3MgdmlzaWJsZSBwYXRod2F5c1xuICAgIGxldCBtaW5WYWwgPSAtNDAwMDA7XG4gICAgbGV0IG1heFZhbCA9IDEyMDAwMDtcbiAgICBjb25zdCB2aXNpYmxlSWRzID0gdGhpcy5zY2VuYXJpby5zaG93QWxsQ3VydmVzID8gUEFUSFdBWV9PUkRFUiA6IFt0aGlzLmFjdGl2ZUlkXTtcbiAgICBmb3IgKGNvbnN0IGlkIG9mIHZpc2libGVJZHMpIHtcbiAgICAgIGZvciAoY29uc3QgdiBvZiB0aGlzLmRpc3BsYXllZEN1cnZlc1tpZF0pIHtcbiAgICAgICAgaWYgKHYgPCBtaW5WYWwpIG1pblZhbCA9IHY7XG4gICAgICAgIGlmICh2ID4gbWF4VmFsKSBtYXhWYWwgPSB2O1xuICAgICAgfVxuICAgIH1cbiAgICBjb25zdCByYW5nZVBhZCA9IE1hdGgubWF4KDE1MDAwLCAobWF4VmFsIC0gbWluVmFsKSAqIDAuMTQpO1xuICAgIGNvbnN0IHlNaW4gPSBNYXRoLmZsb29yKChtaW5WYWwgLSByYW5nZVBhZCkgLyAxMDAwMCkgKiAxMDAwMDtcbiAgICBjb25zdCB5TWF4ID0gTWF0aC5jZWlsKChtYXhWYWwgKyByYW5nZVBhZCkgLyAxMDAwMCkgKiAxMDAwMDtcblxuICAgIGNvbnN0IHhGb3JZZWFyID0gKHlyOiBudW1iZXIpOiBudW1iZXIgPT4gcGxvdExlZnQgKyAoKHlyIC0gMSkgLyA5KSAqIHBsb3RXO1xuICAgIGNvbnN0IHlGb3JWYWwgPSAodmFsOiBudW1iZXIpOiBudW1iZXIgPT4ge1xuICAgICAgY29uc3QgdCA9ICh2YWwgLSB5TWluKSAvIE1hdGgubWF4KDEsIHlNYXggLSB5TWluKTtcbiAgICAgIHJldHVybiBwbG90Qm90dG9tIC0gdCAqIHBsb3RIO1xuICAgIH07XG5cbiAgICAvLyAxLiBNaWQtZGVjYWRlIEluZmxhdGlvbiBDcnVuY2ggYmFuZCAoWWVhcnMgNSAtIDYpXG4gICAgaWYgKHRoaXMuc2NlbmFyaW8uaW5mbGF0aW9uQ3J1bmNoKSB7XG4gICAgICBjb25zdCB4NSA9IHhGb3JZZWFyKDUpO1xuICAgICAgY29uc3QgeDYgPSB4Rm9yWWVhcig2KTtcbiAgICAgIGNvbnN0IGJhbmRHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIHBsb3RUb3AsIDAsIHBsb3RCb3R0b20pO1xuICAgICAgYmFuZEdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI0NSwgMTU4LCAxMSwgMC4xNCknKTtcbiAgICAgIGJhbmRHcmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSgyNDUsIDE1OCwgMTEsIDAuMDQpJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYmFuZEdyYWQ7XG4gICAgICBjdHguZmlsbFJlY3QoeDUsIHBsb3RUb3AsIHg2IC0geDUsIHBsb3RIKTtcblxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjQ1LCAxNTgsIDExLCAwLjM1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICAgIGN0eC5zZXRMaW5lRGFzaChbNCwgNF0pO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyh4NSwgcGxvdFRvcCk7XG4gICAgICBjdHgubGluZVRvKHg1LCBwbG90Qm90dG9tKTtcbiAgICAgIGN0eC5tb3ZlVG8oeDYsIHBsb3RUb3ApO1xuICAgICAgY3R4LmxpbmVUbyh4NiwgcGxvdEJvdHRvbSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goW10pO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNmYmJmMjQnO1xuICAgICAgY3R4LmZvbnQgPSAnYm9sZCAxMHB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHguZmlsbFRleHQoJ0lORkxBVElPTiBDUlVOQ0gnLCAoeDUgKyB4NikgLyAyLCBwbG90VG9wICsgMTIpO1xuICAgIH1cblxuICAgIC8vIDIuIEhvcml6b250YWwgR3JpZGxpbmVzICYgWS1heGlzIGN1cnJlbmN5IHRpY2tzXG4gICAgY29uc3QgdGlja0NvdW50ID0gdGhpcy5oZWlnaHQgPCAyNDAgPyA0IDogNTtcbiAgICBjdHguZm9udCA9ICcxMXB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdyaWdodCc7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPD0gdGlja0NvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IHZhbCA9IHlNaW4gKyAoKHlNYXggLSB5TWluKSAqIGkpIC8gdGlja0NvdW50O1xuICAgICAgY29uc3QgcHkgPSB5Rm9yVmFsKHZhbCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjExKSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8ocGxvdExlZnQsIHB5KTtcbiAgICAgIGN0eC5saW5lVG8ocGxvdFJpZ2h0LCBweSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzk0YTNiOCc7XG4gICAgICBjdHguZmlsbFRleHQoZm9ybWF0Q3VycmVuY3kodmFsLCB0cnVlKSwgcGxvdExlZnQgLSA4LCBweSk7XG4gICAgfVxuXG4gICAgLy8gMy4gWmVybyBCcmVhay1FdmVuIEF4aXMgKCQwKVxuICAgIGNvbnN0IHplcm9ZID0geUZvclZhbCgwKTtcbiAgICBpZiAoemVyb1kgPj0gcGxvdFRvcCAmJiB6ZXJvWSA8PSBwbG90Qm90dG9tKSB7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyMjYsIDIzMiwgMjQwLCAwLjQyKSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgICAgY3R4LnNldExpbmVEYXNoKFs2LCA0XSk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHBsb3RMZWZ0LCB6ZXJvWSk7XG4gICAgICBjdHgubGluZVRvKHBsb3RSaWdodCwgemVyb1kpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnNldExpbmVEYXNoKFtdKTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZTJlOGYwJztcbiAgICAgIGN0eC5mb250ID0gJ2JvbGQgMTBweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgICAgIGN0eC5maWxsVGV4dCgnJDAgQlJFQUstRVZFTicsIHBsb3RMZWZ0ICsgNiwgemVyb1kgLSA5KTtcbiAgICB9XG5cbiAgICAvLyA0LiBYLWF4aXMgWWVhciBMYWJlbHMgKFlyIDEuLllyIDEwKVxuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgY3R4LmZvbnQgPSAnMTFweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGZvciAobGV0IHlyID0gMTsgeXIgPD0gMTA7IHlyKyspIHtcbiAgICAgIGNvbnN0IHB4ID0geEZvclllYXIoeXIpO1xuICAgICAgY29uc3QgaXNGb2N1cyA9ICh0aGlzLmhvdmVyZWRZZWFyID8/IHRoaXMuc2VsZWN0ZWRZZWFyKSA9PT0geXI7XG4gICAgICBjdHguZmlsbFN0eWxlID0gaXNGb2N1cyA/ICcjZjhmYWZjJyA6ICcjOTRhM2I4JztcbiAgICAgIGN0eC5maWxsVGV4dChgWSR7eXJ9YCwgcHgsIHBsb3RCb3R0b20gKyAxMCk7XG4gICAgfVxuXG4gICAgLy8gNS4gTm9uLWFjdGl2ZSBjb21wYXJhdGl2ZSBjdXJ2ZXMgZmlyc3RcbiAgICBpZiAodGhpcy5zY2VuYXJpby5zaG93QWxsQ3VydmVzKSB7XG4gICAgICBmb3IgKGNvbnN0IGlkIG9mIFBBVEhXQVlfT1JERVIpIHtcbiAgICAgICAgaWYgKGlkID09PSB0aGlzLmFjdGl2ZUlkKSBjb250aW51ZTtcbiAgICAgICAgY29uc3QgcHJvaiA9IHRoaXMucHJvamVjdGlvbnNbaWRdO1xuICAgICAgICB0aGlzLmRyYXdDdXJ2ZShjdHgsIHRoaXMuZGlzcGxheWVkQ3VydmVzW2lkXSwgeEZvclllYXIsIHlGb3JWYWwsIHByb2ouY29uZmlnLmNvbG9yLCBmYWxzZSwgemVyb1kpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDYuIEFjdGl2ZSBwYXRod2F5IGN1cnZlIHdpdGggYXJlYSBmaWxsICYgbm9kZXNcbiAgICBjb25zdCBhY3RpdmVQcm9qID0gdGhpcy5wcm9qZWN0aW9uc1t0aGlzLmFjdGl2ZUlkXTtcbiAgICBjb25zdCBhY3RpdmVWYWx1ZXMgPSB0aGlzLmRpc3BsYXllZEN1cnZlc1t0aGlzLmFjdGl2ZUlkXTtcbiAgICBjb25zdCBhY3RpdmVDb2xvciA9IGFjdGl2ZVByb2ouaGFzTmVnYXRpdmVUcmVuZEFsZXJ0ID8gJyNmNDNmNWUnIDogYWN0aXZlUHJvai5jb25maWcuY29sb3I7XG4gICAgdGhpcy5kcmF3Q3VydmUoY3R4LCBhY3RpdmVWYWx1ZXMsIHhGb3JZZWFyLCB5Rm9yVmFsLCBhY3RpdmVDb2xvciwgdHJ1ZSwgemVyb1kpO1xuXG4gICAgLy8gNy4gQnJlYWstRXZlbiBNYXJrZXIgb24gQWN0aXZlIEN1cnZlXG4gICAgaWYgKGFjdGl2ZVByb2ouYnJlYWtFdmVuWWVhciAhPT0gbnVsbCkge1xuICAgICAgY29uc3QgYmVZciA9IGFjdGl2ZVByb2ouYnJlYWtFdmVuWWVhcjtcbiAgICAgIGNvbnN0IGJ4ID0geEZvclllYXIoYmVZcik7XG4gICAgICBjb25zdCBieSA9IHlGb3JWYWwoYWN0aXZlVmFsdWVzW2JlWXIgLSAxXSk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyMxMGI5ODEnO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhieCwgYnksIDYsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzBmMTcyYSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY29uc3QgbGFiZWwgPSBgQnJlYWstRXZlbiBZJHtiZVlyfWA7XG4gICAgICBjdHguZm9udCA9ICdib2xkIDEwcHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICAgIGNvbnN0IHR3ID0gY3R4Lm1lYXN1cmVUZXh0KGxhYmVsKS53aWR0aCArIDEyO1xuICAgICAgY29uc3QgcGlsbFggPSBNYXRoLm1heChwbG90TGVmdCArIDQsIE1hdGgubWluKHBsb3RSaWdodCAtIHR3IC0gNCwgYnggLSB0dyAvIDIpKTtcbiAgICAgIGNvbnN0IHBpbGxZID0gTWF0aC5tYXgocGxvdFRvcCArIDE2LCBieSAtIDI4KTtcbiAgICAgIHRoaXMuZHJhd1BpbGwoY3R4LCBwaWxsWCwgcGlsbFksIHR3LCAxOCwgJyMwNjVmNDYnLCAnIzM0ZDM5OScpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZWNmZGY1JztcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgIGN0eC5maWxsVGV4dChsYWJlbCwgcGlsbFggKyB0dyAvIDIsIHBpbGxZICsgOSk7XG4gICAgfVxuXG4gICAgLy8gOC4gWWVhciA1IENlcnRpZmljYXRpb24gQm9udXMgU3BhcmtsZSBNYXJrZXJcbiAgICBpZiAodGhpcy5zY2VuYXJpby5jZXJ0Qm9udXNFbmFibGVkICYmIGFjdGl2ZVByb2ouY29uZmlnLmhhc0NlcnRCb251cykge1xuICAgICAgY29uc3QgY3ggPSB4Rm9yWWVhcig1KTtcbiAgICAgIGNvbnN0IGN5ID0geUZvclZhbChhY3RpdmVWYWx1ZXNbNF0pO1xuICAgICAgY29uc3QgcHVsc2UgPSAxICsgTWF0aC5zaW4odGhpcy5hbmltVGltZSAqIDQuNSkgKiAwLjE0O1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC50cmFuc2xhdGUoY3gsIGN5KTtcbiAgICAgIGN0eC5zY2FsZShwdWxzZSwgcHVsc2UpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMmRkNGJmJztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oMCwgLTgpO1xuICAgICAgY3R4LmxpbmVUbyg3LCAwKTtcbiAgICAgIGN0eC5saW5lVG8oMCwgOCk7XG4gICAgICBjdHgubGluZVRvKC03LCAwKTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzBmMTcyYSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcblxuICAgICAgY29uc3QgdGFnID0gJ0NFUlQgQk9OVVMgKyc7XG4gICAgICBjdHguZm9udCA9ICdib2xkIDEwcHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICAgIGNvbnN0IHR3ID0gY3R4Lm1lYXN1cmVUZXh0KHRhZykud2lkdGggKyAxMjtcbiAgICAgIGNvbnN0IHBpbGxYID0gTWF0aC5taW4ocGxvdFJpZ2h0IC0gdHcgLSA0LCBjeCArIDEwKTtcbiAgICAgIGNvbnN0IHBpbGxZID0gTWF0aC5taW4ocGxvdEJvdHRvbSAtIDI0LCBNYXRoLm1heChwbG90VG9wICsgMjAsIGN5ICsgMTIpKTtcbiAgICAgIHRoaXMuZHJhd1BpbGwoY3R4LCBwaWxsWCwgcGlsbFksIHR3LCAxOCwgJyMxMzRlNGEnLCAnIzJkZDRiZicpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjY2NmYmYxJztcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgIGN0eC5maWxsVGV4dCh0YWcsIHBpbGxYICsgdHcgLyAyLCBwaWxsWSArIDkpO1xuICAgIH1cblxuICAgIC8vIDkuIEZsYXNoaW5nIEFtYmVyIFdhcm5pbmcgSWNvbiBvbiBjdXJ2ZSB3aGVuIEhpZ2ggUmlzayAvIE5lZ2F0aXZlIFRyZW5kbGluZVxuICAgIGlmIChhY3RpdmVQcm9qLmhhc05lZ2F0aXZlVHJlbmRBbGVydCkge1xuICAgICAgLy8gQW5jaG9yIG5lYXIgWWVhciA4IG9yIHdvcnN0IG5lZ2F0aXZlIGRpcFxuICAgICAgbGV0IHdhcm5ZciA9IDg7XG4gICAgICBsZXQgbG93ZXN0VmFsID0gYWN0aXZlVmFsdWVzWzddO1xuICAgICAgZm9yIChsZXQgaSA9IDQ7IGkgPCAxMDsgaSsrKSB7XG4gICAgICAgIGlmIChhY3RpdmVWYWx1ZXNbaV0gPCBsb3dlc3RWYWwpIHtcbiAgICAgICAgICBsb3dlc3RWYWwgPSBhY3RpdmVWYWx1ZXNbaV07XG4gICAgICAgICAgd2FybllyID0gaSArIDE7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGNvbnN0IHd4ID0geEZvclllYXIod2FybllyKTtcbiAgICAgIGNvbnN0IHd5ID0gTWF0aC5tYXgocGxvdFRvcCArIDM0LCBNYXRoLm1pbihwbG90Qm90dG9tIC0gMjYsIHlGb3JWYWwoYWN0aXZlVmFsdWVzW3dhcm5ZciAtIDFdKSAtIDI0KSk7XG4gICAgICBjb25zdCBmbGFzaCA9IDAuNTUgKyAwLjQ1ICogTWF0aC5zaW4odGhpcy5hbmltVGltZSAqIDcuNSk7XG5cbiAgICAgIC8vIFB1bHNpbmcgYW1iZXIgaGFsb1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGByZ2JhKDI0NSwgMTU4LCAxMSwgJHswLjI4ICogZmxhc2h9KWA7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHd4LCB3eSwgMjIgKyA0ICogZmxhc2gsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIC8vIEFtYmVyIHdhcm5pbmcgdHJpYW5nbGVcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBgcmdiYSgyNDUsIDE1OCwgMTEsICR7MC43NSArIDAuMjUgKiBmbGFzaH0pYDtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8od3gsIHd5IC0gMTMpO1xuICAgICAgY3R4LmxpbmVUbyh3eCArIDEzLCB3eSArIDEwKTtcbiAgICAgIGN0eC5saW5lVG8od3ggLSAxMywgd3kgKyAxMCk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyNmZWYzYzcnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMGYxNzJhJztcbiAgICAgIGN0eC5mb250ID0gJ2JvbGQgMTNweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KCchJywgd3gsIHd5ICsgMSk7XG5cbiAgICAgIC8vIEFsZXJ0IHBpbGwgYmVzaWRlIHRyaWFuZ2xlXG4gICAgICBjb25zdCBhbGVydFRleHQgPSAnUklTSyBBTEVSVCc7XG4gICAgICBjdHguZm9udCA9ICdib2xkIDEwcHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICAgIGNvbnN0IGF3ID0gY3R4Lm1lYXN1cmVUZXh0KGFsZXJ0VGV4dCkud2lkdGggKyAxMjtcbiAgICAgIGNvbnN0IGF4ID0gd3ggLSBhdyAtIDE4ID4gcGxvdExlZnQgPyB3eCAtIGF3IC0gMTggOiB3eCArIDE4O1xuICAgICAgdGhpcy5kcmF3UGlsbChjdHgsIGF4LCB3eSAtIDksIGF3LCAxOCwgYHJnYmEoMTIwLCA1MywgMTUsICR7MC44NSArIDAuMTUgKiBmbGFzaH0pYCwgJyNmNTllMGInKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZlZjNjNyc7XG4gICAgICBjdHguZmlsbFRleHQoYWxlcnRUZXh0LCBheCArIGF3IC8gMiwgd3kpO1xuICAgIH1cblxuICAgIC8vIDEwLiBJbnRlcmFjdGl2ZSBZZWFyIENyb3NzaGFpciAmIFRvb2x0aXBcbiAgICBjb25zdCBpbnNwZWN0WXIgPSB0aGlzLmhvdmVyZWRZZWFyID8/IHRoaXMuc2VsZWN0ZWRZZWFyO1xuICAgIGlmIChpbnNwZWN0WXIgPj0gMSAmJiBpbnNwZWN0WXIgPD0gMTApIHtcbiAgICAgIGNvbnN0IGl4ID0geEZvclllYXIoaW5zcGVjdFlyKTtcbiAgICAgIGNvbnN0IGl5ID0geUZvclZhbChhY3RpdmVWYWx1ZXNbaW5zcGVjdFlyIC0gMV0pO1xuXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNDgsIDI1MCwgMjUyLCAwLjI0KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oaXgsIHBsb3RUb3ApO1xuICAgICAgY3R4LmxpbmVUbyhpeCwgcGxvdEJvdHRvbSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2Y4ZmFmYyc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGl4LCBpeSwgNSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGFjdGl2ZUNvbG9yO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuNTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgLy8gQ29tcGFjdCB5ZWFyIHJlYWRvdXQgY2FyZCB0b3AtbGVmdCBvZiBwbG90IGlmIGhvdmVyZWRcbiAgICAgIGlmICh0aGlzLmhvdmVyZWRZZWFyICE9PSBudWxsKSB7XG4gICAgICAgIGNvbnN0IHNuYXAgPSBhY3RpdmVQcm9qLnllYXJzW2luc3BlY3RZciAtIDFdO1xuICAgICAgICBjb25zdCBib3hXID0gMTc4O1xuICAgICAgICBjb25zdCBib3hIID0gNzA7XG4gICAgICAgIGNvbnN0IGJ4ID0gaXggKyAxNCArIGJveFcgPCBwbG90UmlnaHQgPyBpeCArIDE0IDogTWF0aC5tYXgocGxvdExlZnQgKyA2LCBpeCAtIGJveFcgLSAxNCk7XG4gICAgICAgIGNvbnN0IGJ5ID0gTWF0aC5tYXgocGxvdFRvcCArIDgsIE1hdGgubWluKHBsb3RCb3R0b20gLSBib3hIIC0gOCwgaXkgLSBib3hIIC8gMikpO1xuXG4gICAgICAgIHRoaXMuZHJhd1BpbGwoY3R4LCBieCwgYnksIGJveFcsIGJveEgsICdyZ2JhKDE1LCAyMywgNDIsIDAuOTQpJywgYWN0aXZlQ29sb3IpO1xuICAgICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2Y4ZmFmYyc7XG4gICAgICAgIGN0eC5mb250ID0gJ2JvbGQgMTFweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgICBjdHguZmlsbFRleHQoYFllYXIgJHtzbmFwLnllYXJ9IFx1MDBCNyAke3NuYXAuaXNTdHVkeVllYXIgPyAnU3R1ZHknIDogJ0NhcmVlcid9YCwgYnggKyAxMCwgYnkgKyA4KTtcblxuICAgICAgICBjdHguZm9udCA9ICcxMXB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBzbmFwLmN1bXVsYXRpdmVOZXRXb3J0aCA+PSAwID8gJyMzNGQzOTknIDogJyNmYjcxODUnO1xuICAgICAgICBjdHguZmlsbFRleHQoYE5ldCBXb3J0aDogJHtmb3JtYXRDdXJyZW5jeShzbmFwLmN1bXVsYXRpdmVOZXRXb3J0aCl9YCwgYnggKyAxMCwgYnkgKyAyNik7XG5cbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjY2JkNWUxJztcbiAgICAgICAgY3R4LmZpbGxUZXh0KGBJbmNvbWU6ICAgICR7Zm9ybWF0Q3VycmVuY3koc25hcC5ncm9zc0luY29tZSl9YCwgYnggKyAxMCwgYnkgKyA0MSk7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBzbmFwLmRlYnRCYWxhbmNlID4gMCA/ICcjZmJiZjI0JyA6ICcjOTRhM2I4JztcbiAgICAgICAgY3R4LmZpbGxUZXh0KGBEZWJ0IEJhbDogICR7Zm9ybWF0Q3VycmVuY3koc25hcC5kZWJ0QmFsYW5jZSl9YCwgYnggKyAxMCwgYnkgKyA1NSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gMTEuIENlbGVicmF0b3J5IFBhcnRpY2xlc1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBhcnRpY2xlcykge1xuICAgICAgY29uc3QgYWxwaGEgPSBNYXRoLm1heCgwLCAxIC0gcC5saWZlIC8gcC5tYXhMaWZlKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IGFscGhhO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHAuY29sb3I7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHAueCwgcC55LCBwLnNpemUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfVxuICAgIGN0eC5nbG9iYWxBbHBoYSA9IDE7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSB0cmFjZVNtb290aFBhdGgoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHB0czogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9W10pOiB2b2lkIHtcbiAgICBjdHgubW92ZVRvKHB0c1swXS54LCBwdHNbMF0ueSk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBwdHMubGVuZ3RoIC0gMTsgaSsrKSB7XG4gICAgICBjb25zdCBwMCA9IHB0c1tNYXRoLm1heCgwLCBpIC0gMSldO1xuICAgICAgY29uc3QgcDEgPSBwdHNbaV07XG4gICAgICBjb25zdCBwMiA9IHB0c1tpICsgMV07XG4gICAgICBjb25zdCBwMyA9IHB0c1tNYXRoLm1pbihwdHMubGVuZ3RoIC0gMSwgaSArIDIpXTtcbiAgICAgIGNvbnN0IHRlbnNpb24gPSAwLjIyO1xuICAgICAgY29uc3QgY3AxeCA9IHAxLnggKyAocDIueCAtIHAwLngpICogdGVuc2lvbjtcbiAgICAgIGNvbnN0IGNwMXkgPSBwMS55ICsgKHAyLnkgLSBwMC55KSAqIHRlbnNpb247XG4gICAgICBjb25zdCBjcDJ4ID0gcDIueCAtIChwMy54IC0gcDEueCkgKiB0ZW5zaW9uO1xuICAgICAgY29uc3QgY3AyeSA9IHAyLnkgLSAocDMueSAtIHAxLnkpICogdGVuc2lvbjtcbiAgICAgIGN0eC5iZXppZXJDdXJ2ZVRvKGNwMXgsIGNwMXksIGNwMngsIGNwMnksIHAyLngsIHAyLnkpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0N1cnZlKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHZhbHVlczogbnVtYmVyW10sXG4gICAgeEZvclllYXI6ICh5cjogbnVtYmVyKSA9PiBudW1iZXIsXG4gICAgeUZvclZhbDogKHZhbDogbnVtYmVyKSA9PiBudW1iZXIsXG4gICAgY29sb3I6IHN0cmluZyxcbiAgICBpc0FjdGl2ZTogYm9vbGVhbixcbiAgICB6ZXJvWTogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHB0cyA9IHZhbHVlcy5tYXAoKHYsIGlkeCkgPT4gKHtcbiAgICAgIHg6IHhGb3JZZWFyKGlkeCArIDEpLFxuICAgICAgeTogeUZvclZhbCh2KSxcbiAgICB9KSk7XG5cbiAgICBpZiAoaXNBY3RpdmUpIHtcbiAgICAgIC8vIFNvZnQgZ3JhZGllbnQgYXJlYSBmaWxsIHRvd2FyZCB6ZXJvIGF4aXNcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICB0aGlzLnRyYWNlU21vb3RoUGF0aChjdHgsIHB0cyk7XG4gICAgICBjb25zdCBjbGFtcGVkWmVybyA9IE1hdGgubWF4KHRoaXMucGFkVG9wLCBNYXRoLm1pbih0aGlzLmhlaWdodCAtIHRoaXMucGFkQm90dG9tLCB6ZXJvWSkpO1xuICAgICAgY3R4LmxpbmVUbyhwdHNbcHRzLmxlbmd0aCAtIDFdLngsIGNsYW1wZWRaZXJvKTtcbiAgICAgIGN0eC5saW5lVG8ocHRzWzBdLngsIGNsYW1wZWRaZXJvKTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcblxuICAgICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCB0aGlzLnBhZFRvcCwgMCwgdGhpcy5oZWlnaHQgLSB0aGlzLnBhZEJvdHRvbSk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgwLCB0aGlzLmhleFdpdGhBbHBoYShjb2xvciwgMC4zMCkpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgdGhpcy5oZXhXaXRoQWxwaGEoY29sb3IsIDAuMDIpKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gU3Ryb2tlIGN1cnZlXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgdGhpcy50cmFjZVNtb290aFBhdGgoY3R4LCBwdHMpO1xuXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gaXNBY3RpdmUgPyBjb2xvciA6IHRoaXMuaGV4V2l0aEFscGhhKGNvbG9yLCAwLjQ1KTtcbiAgICBjdHgubGluZVdpZHRoID0gaXNBY3RpdmUgPyAzLjIgOiAxLjc1O1xuICAgIGlmIChpc0FjdGl2ZSkge1xuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gdGhpcy5oZXhXaXRoQWxwaGEoY29sb3IsIDAuNTUpO1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxMDtcbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBEcmF3IG5vZGVzIG9uIGFjdGl2ZSBjdXJ2ZVxuICAgIGlmIChpc0FjdGl2ZSkge1xuICAgICAgZm9yIChjb25zdCBwIG9mIHB0cykge1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyMwZjE3MmEnO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMocC54LCBwLnksIDMuNiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBjb2xvcjtcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdQaWxsKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgdzogbnVtYmVyLFxuICAgIGg6IG51bWJlcixcbiAgICBmaWxsOiBzdHJpbmcsXG4gICAgc3Ryb2tlOiBzdHJpbmdcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgciA9IDY7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oeCArIHIsIHkpO1xuICAgIGN0eC5saW5lVG8oeCArIHcgLSByLCB5KTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbyh4ICsgdywgeSwgeCArIHcsIHkgKyByKTtcbiAgICBjdHgubGluZVRvKHggKyB3LCB5ICsgaCAtIHIpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKHggKyB3LCB5ICsgaCwgeCArIHcgLSByLCB5ICsgaCk7XG4gICAgY3R4LmxpbmVUbyh4ICsgciwgeSArIGgpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKHgsIHkgKyBoLCB4LCB5ICsgaCAtIHIpO1xuICAgIGN0eC5saW5lVG8oeCwgeSArIHIpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKHgsIHksIHggKyByLCB5KTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGZpbGw7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBzdHJva2U7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuMjtcbiAgICBjdHguc3Ryb2tlKCk7XG4gIH1cblxuICBwcml2YXRlIGhleFdpdGhBbHBoYShoZXg6IHN0cmluZywgYWxwaGE6IG51bWJlcik6IHN0cmluZyB7XG4gICAgY29uc3QgY2xlYW4gPSBoZXgucmVwbGFjZSgnIycsICcnKTtcbiAgICBpZiAoY2xlYW4ubGVuZ3RoICE9PSA2KSByZXR1cm4gYHJnYmEoNTYsIDE4OSwgMjQ4LCAke2FscGhhfSlgO1xuICAgIGNvbnN0IHIgPSBwYXJzZUludChjbGVhbi5zbGljZSgwLCAyKSwgMTYpO1xuICAgIGNvbnN0IGcgPSBwYXJzZUludChjbGVhbi5zbGljZSgyLCA0KSwgMTYpO1xuICAgIGNvbnN0IGIgPSBwYXJzZUludChjbGVhbi5zbGljZSg0LCA2KSwgMTYpO1xuICAgIHJldHVybiBgcmdiYSgke3J9LCAke2d9LCAke2J9LCAke2FscGhhfSlgO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8gfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcbmltcG9ydCB7IGxvYWRTdGF0ZSwgc2F2ZVN0YXRlIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5pbXBvcnQgeyBUaW1lbGluZUNoYXJ0IH0gZnJvbSAnLi9jaGFydCc7XG5pbXBvcnQge1xuICBjcmVhdGVEZWZhdWx0UGF0aHdheXMsXG4gIGNyZWF0ZURlZmF1bHRTY2VuYXJpbyxcbiAgZXZhbHVhdGVNaWxlc3RvbmVzLFxuICBmb3JtYXRDdXJyZW5jeSxcbiAgUEFUSFdBWV9PUkRFUixcbiAgcHJvamVjdEFsbFBhdGh3YXlzLFxufSBmcm9tICcuL21vZGVsJztcbmltcG9ydCB7XG4gIEdhbWVSdW50aW1lU3RhdGUsXG4gIE1pbGVzdG9uZVN0YXR1cyxcbiAgUGF0aHdheUNvbmZpZyxcbiAgUGF0aHdheUlkLFxuICBQYXRod2F5UHJvamVjdGlvbixcbiAgUmlza0xldmVsLFxuICBTY2VuYXJpb1NldHRpbmdzLFxuICBTY3JlZW5TdGF0ZSxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmludGVyZmFjZSBTYXZlZFBsYW5uZXJEYXRhIHtcbiAgYWN0aXZlSWQ6IFBhdGh3YXlJZDtcbiAgcGF0aHdheXM6IFJlY29yZDxQYXRod2F5SWQsIFBhdGh3YXlDb25maWc+O1xuICBzY2VuYXJpbzogU2NlbmFyaW9TZXR0aW5ncztcbn1cblxuY2xhc3MgUGF0aHdheVJPSUFwcCB7XG4gIHByaXZhdGUgcGF0aHdheXM6IFJlY29yZDxQYXRod2F5SWQsIFBhdGh3YXlDb25maWc+ID0gY3JlYXRlRGVmYXVsdFBhdGh3YXlzKCk7XG4gIHByaXZhdGUgc2NlbmFyaW86IFNjZW5hcmlvU2V0dGluZ3MgPSBjcmVhdGVEZWZhdWx0U2NlbmFyaW8oKTtcbiAgcHJpdmF0ZSBhY3RpdmVJZDogUGF0aHdheUlkID0gJ3B1YmxpY191bmknO1xuICBwcml2YXRlIHNjcmVlbjogU2NyZWVuU3RhdGUgPSAndGl0bGUnO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuXG4gIHByaXZhdGUgcHJvamVjdGlvbnM6IFJlY29yZDxQYXRod2F5SWQsIFBhdGh3YXlQcm9qZWN0aW9uPjtcbiAgcHJpdmF0ZSBtaWxlc3RvbmVzOiBNaWxlc3RvbmVTdGF0dXM7XG4gIHByaXZhdGUgcHJldk1pbGVzdG9uZUNvdW50ID0gMDtcbiAgcHJpdmF0ZSBwcmV2Umlza0xldmVsOiBSaXNrTGV2ZWwgPSAnc2FmZSc7XG5cbiAgcHJpdmF0ZSBjaGFydDogVGltZWxpbmVDaGFydDtcbiAgcHJpdmF0ZSBhdWRpbyA9IGNyZWF0ZUF1ZGlvKHtcbiAgICBiZ21Wb2x1bWU6IDAuMjQsXG4gICAgc2Z4Vm9sdW1lOiAwLjU1LFxuICAgIG11dGVTdG9yYWdlS2V5OiAncGF0aHdheV9yb2lfbXV0ZWQnLFxuICAgIGRlZmF1bHRTZnhNaW5HYXBNczogNzAsXG4gIH0pO1xuICBwcml2YXRlIGF1ZGlvVW5sb2NrZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG5cbiAgcHJpdmF0ZSBsYXN0VGltZXN0YW1wID0gMDtcbiAgcHJpdmF0ZSByYWZJZCA9IDA7XG4gIHByaXZhdGUgc2F2ZVRpbWVyID0gMDtcbiAgcHJpdmF0ZSBwcmV2R2FtZXBhZEJ1dHRvbnM6IGJvb2xlYW5bXSA9IFtdO1xuXG4gIC8vIERPTSBSZWZlcmVuY2VzXG4gIHByaXZhdGUgdGl0bGVPdmVybGF5OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXBvcnRPdmVybGF5OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdGFydEJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgbXV0ZUJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzZXRCdG46IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGZpbmFsaXplQnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByZXN0YXJ0QnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBjb21wYXJlVG9nZ2xlOiBIVE1MSW5wdXRFbGVtZW50O1xuXG4gIHByaXZhdGUgcGF0aHdheVRhYnNFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUga3BpQnJlYWtFdmVuOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBrcGlOZXRXb3J0aDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUga3BpTnB2OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBrcGlPcHBDb3N0OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBkdGlCYWRnZUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBkdGlWYWx1ZUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByaXNrQmFubmVyRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJpc2tCYW5uZXJUZXh0RWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlYWRpbmVzc1Njb3JlRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG1pbGVzdG9uZXNFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgeWVhclN0cmlwRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGFjdGl2ZUhlYWRlclRpdGxlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBhY3RpdmVIZWFkZXJUYWc6IEhUTUxFbGVtZW50O1xuXG4gIC8vIFNsaWRlcnNcbiAgcHJpdmF0ZSBzbFR1aXRpb246IEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgdmFsVHVpdGlvbjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc2xHcmFudHM6IEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgdmFsR3JhbnRzOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzbExpdmluZzogSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSB2YWxMaXZpbmc6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHNsU2FsYXJ5OiBIVE1MSW5wdXRFbGVtZW50O1xuICBwcml2YXRlIHZhbFNhbGFyeTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc2xHcm93dGg6IEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgdmFsR3Jvd3RoOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzbEhvdXNpbmdUcmltOiBIVE1MSW5wdXRFbGVtZW50O1xuICBwcml2YXRlIHZhbEhvdXNpbmdUcmltOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzbFRleHRib29rVHJpbTogSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSB2YWxUZXh0Ym9va1RyaW06IEhUTUxFbGVtZW50O1xuXG4gIHByaXZhdGUgc3RyZXNzQnRuczogTm9kZUxpc3RPZjxIVE1MQnV0dG9uRWxlbWVudD47XG4gIHByaXZhdGUgY2hrSW5mbGF0aW9uOiBIVE1MSW5wdXRFbGVtZW50O1xuICBwcml2YXRlIGNoa0NlcnRCb251czogSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSBjZXJ0Qm9udXNOb3RlOiBIVE1MRWxlbWVudDtcblxuICBwcml2YXRlIHJlcG9ydFN1bW1hcnlFbDogSFRNTEVsZW1lbnQ7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy50aXRsZU92ZXJsYXkgPSB0aGlzLm11c3RFbCgndGl0bGUtb3ZlcmxheScpO1xuICAgIHRoaXMucmVwb3J0T3ZlcmxheSA9IHRoaXMubXVzdEVsKCdyZXBvcnQtb3ZlcmxheScpO1xuICAgIHRoaXMuc3RhcnRCdG4gPSB0aGlzLm11c3RFbCgnYnRuLXN0YXJ0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5tdXRlQnRuID0gdGhpcy5tdXN0RWwoJ2J0bi1tdXRlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5yZXNldEJ0biA9IHRoaXMubXVzdEVsKCdidG4tcmVzZXQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLmZpbmFsaXplQnRuID0gdGhpcy5tdXN0RWwoJ2J0bi1maW5hbGl6ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMucmVzdGFydEJ0biA9IHRoaXMubXVzdEVsKCdidG4tcmVzdGFydCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuY29tcGFyZVRvZ2dsZSA9IHRoaXMubXVzdEVsKCdjaGstY29tcGFyZS1hbGwnKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuXG4gICAgdGhpcy5wYXRod2F5VGFic0VsID0gdGhpcy5tdXN0RWwoJ3BhdGh3YXktdGFicycpO1xuICAgIHRoaXMua3BpQnJlYWtFdmVuID0gdGhpcy5tdXN0RWwoJ2twaS1icmVha2V2ZW4nKTtcbiAgICB0aGlzLmtwaU5ldFdvcnRoID0gdGhpcy5tdXN0RWwoJ2twaS1uZXR3b3J0aCcpO1xuICAgIHRoaXMua3BpTnB2ID0gdGhpcy5tdXN0RWwoJ2twaS1ucHYnKTtcbiAgICB0aGlzLmtwaU9wcENvc3QgPSB0aGlzLm11c3RFbCgna3BpLW9wcGNvc3QnKTtcbiAgICB0aGlzLmR0aUJhZGdlRWwgPSB0aGlzLm11c3RFbCgnZHRpLWJhZGdlJyk7XG4gICAgdGhpcy5kdGlWYWx1ZUVsID0gdGhpcy5tdXN0RWwoJ2R0aS12YWx1ZScpO1xuICAgIHRoaXMucmlza0Jhbm5lckVsID0gdGhpcy5tdXN0RWwoJ3Jpc2stYmFubmVyJyk7XG4gICAgdGhpcy5yaXNrQmFubmVyVGV4dEVsID0gdGhpcy5tdXN0RWwoJ3Jpc2stYmFubmVyLXRleHQnKTtcbiAgICB0aGlzLnJlYWRpbmVzc1Njb3JlRWwgPSB0aGlzLm11c3RFbCgncmVhZGluZXNzLXNjb3JlJyk7XG4gICAgdGhpcy5taWxlc3RvbmVzRWwgPSB0aGlzLm11c3RFbCgnbWlsZXN0b25lLWxpc3QnKTtcbiAgICB0aGlzLnllYXJTdHJpcEVsID0gdGhpcy5tdXN0RWwoJ3llYXItaW5zcGVjdG9yLXN0cmlwJyk7XG4gICAgdGhpcy5hY3RpdmVIZWFkZXJUaXRsZSA9IHRoaXMubXVzdEVsKCdhY3RpdmUtcGF0aHdheS10aXRsZScpO1xuICAgIHRoaXMuYWN0aXZlSGVhZGVyVGFnID0gdGhpcy5tdXN0RWwoJ2FjdGl2ZS1wYXRod2F5LXRhZ2xpbmUnKTtcblxuICAgIHRoaXMuc2xUdWl0aW9uID0gdGhpcy5tdXN0RWwoJ3NsLXR1aXRpb24nKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgIHRoaXMudmFsVHVpdGlvbiA9IHRoaXMubXVzdEVsKCd2YWwtdHVpdGlvbicpO1xuICAgIHRoaXMuc2xHcmFudHMgPSB0aGlzLm11c3RFbCgnc2wtZ3JhbnRzJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICB0aGlzLnZhbEdyYW50cyA9IHRoaXMubXVzdEVsKCd2YWwtZ3JhbnRzJyk7XG4gICAgdGhpcy5zbExpdmluZyA9IHRoaXMubXVzdEVsKCdzbC1saXZpbmcnKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgIHRoaXMudmFsTGl2aW5nID0gdGhpcy5tdXN0RWwoJ3ZhbC1saXZpbmcnKTtcbiAgICB0aGlzLnNsU2FsYXJ5ID0gdGhpcy5tdXN0RWwoJ3NsLXNhbGFyeScpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgdGhpcy52YWxTYWxhcnkgPSB0aGlzLm11c3RFbCgndmFsLXNhbGFyeScpO1xuICAgIHRoaXMuc2xHcm93dGggPSB0aGlzLm11c3RFbCgnc2wtZ3Jvd3RoJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICB0aGlzLnZhbEdyb3d0aCA9IHRoaXMubXVzdEVsKCd2YWwtZ3Jvd3RoJyk7XG4gICAgdGhpcy5zbEhvdXNpbmdUcmltID0gdGhpcy5tdXN0RWwoJ3NsLWhvdXNpbmctdHJpbScpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgdGhpcy52YWxIb3VzaW5nVHJpbSA9IHRoaXMubXVzdEVsKCd2YWwtaG91c2luZy10cmltJyk7XG4gICAgdGhpcy5zbFRleHRib29rVHJpbSA9IHRoaXMubXVzdEVsKCdzbC10ZXh0Ym9vay10cmltJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICB0aGlzLnZhbFRleHRib29rVHJpbSA9IHRoaXMubXVzdEVsKCd2YWwtdGV4dGJvb2stdHJpbScpO1xuXG4gICAgdGhpcy5zdHJlc3NCdG5zID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXN0cmVzc10nKTtcbiAgICB0aGlzLmNoa0luZmxhdGlvbiA9IHRoaXMubXVzdEVsKCdjaGstaW5mbGF0aW9uJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICB0aGlzLmNoa0NlcnRCb251cyA9IHRoaXMubXVzdEVsKCdjaGstY2VydC1ib251cycpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgdGhpcy5jZXJ0Qm9udXNOb3RlID0gdGhpcy5tdXN0RWwoJ2NlcnQtYm9udXMtbm90ZScpO1xuICAgIHRoaXMucmVwb3J0U3VtbWFyeUVsID0gdGhpcy5tdXN0RWwoJ3JlcG9ydC1zdW1tYXJ5Jyk7XG5cbiAgICBjb25zdCBjYW52YXMgPSB0aGlzLm11c3RFbCgndGltZWxpbmUtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gICAgdGhpcy5jaGFydCA9IG5ldyBUaW1lbGluZUNoYXJ0KGNhbnZhcywgKHlyKSA9PiB7XG4gICAgICB0aGlzLnBsYXlTZngoJ2NsaWNrJyk7XG4gICAgICB0aGlzLnJlbmRlclllYXJTdHJpcCh5cik7XG4gICAgICB0aGlzLnN5bmNXaW5kb3dIYW5kbGUoKTtcbiAgICB9KTtcblxuICAgIHRoaXMucHJvamVjdGlvbnMgPSBwcm9qZWN0QWxsUGF0aHdheXModGhpcy5wYXRod2F5cywgdGhpcy5zY2VuYXJpbyk7XG4gICAgdGhpcy5taWxlc3RvbmVzID0gZXZhbHVhdGVNaWxlc3RvbmVzKFxuICAgICAgdGhpcy5wYXRod2F5c1t0aGlzLmFjdGl2ZUlkXSxcbiAgICAgIHRoaXMucHJvamVjdGlvbnNbdGhpcy5hY3RpdmVJZF0sXG4gICAgICB0aGlzLnNjZW5hcmlvXG4gICAgKTtcbiAgICB0aGlzLnByZXZNaWxlc3RvbmVDb3VudCA9IHRoaXMubWlsZXN0b25lcy5jb21wbGV0ZWRDb3VudDtcbiAgICB0aGlzLnByZXZSaXNrTGV2ZWwgPSB0aGlzLnByb2plY3Rpb25zW3RoaXMuYWN0aXZlSWRdLnJpc2tMZXZlbDtcblxuICAgIHRoaXMuaW5pdEF1ZGlvQXNzZXRzKCk7XG4gICAgdGhpcy5iaW5kVUlFdmVudHMoKTtcbiAgICB0aGlzLnJlbmRlclBhdGh3YXlUYWJzKCk7XG4gICAgdGhpcy5zeW5jU2xpZGVyc0Zyb21BY3RpdmUoKTtcbiAgICB0aGlzLnJlY29tcHV0ZUFuZFJlbmRlcihmYWxzZSk7XG4gICAgdGhpcy51cGRhdGVNdXRlQnV0dG9uKCk7XG4gICAgdGhpcy5yZWdpc3RlcldpbmRvd0dhbWUoKTtcbiAgICB0aGlzLmh5ZHJhdGVTYXZlZFN0YXRlKCk7XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgKCkgPT4gdGhpcy5jaGFydC5yZXNpemUoKSk7XG4gICAgZG9jdW1lbnQuZm9udHM/LnJlYWR5Py50aGVuKCgpID0+IHtcbiAgICAgIHRoaXMuY2hhcnQucmVzaXplKCk7XG4gICAgICB0aGlzLmNoYXJ0LnJlbmRlcigpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5sYXN0VGltZXN0YW1wID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgdGhpcy5yYWZJZCA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aGlzLmxvb3ApO1xuICB9XG5cbiAgcHJpdmF0ZSBtdXN0RWwoaWQ6IHN0cmluZyk6IEhUTUxFbGVtZW50IHtcbiAgICBjb25zdCBlbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGlkKTtcbiAgICBpZiAoIWVsKSB0aHJvdyBuZXcgRXJyb3IoYE1pc3NpbmcgcmVxdWlyZWQgZWxlbWVudCAjJHtpZH1gKTtcbiAgICByZXR1cm4gZWw7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGluaXRBdWRpb0Fzc2V0cygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLmF1ZGlvLmxvYWQoe1xuICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL2JnbV9hZHZpc29yeS5tcDMnLFxuICAgICAgY2xpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X2NsaWNrLndhdicsXG4gICAgICBjaGltZTogJ2Fzc2V0cy9hdWRpby9zZnhfY2hpbWUud2F2JyxcbiAgICAgIGJvbnVzOiAnYXNzZXRzL2F1ZGlvL3NmeF9ib251cy53YXYnLFxuICAgICAgd2FybmluZzogJ2Fzc2V0cy9hdWRpby9zZnhfd2FybmluZy53YXYnLFxuICAgICAgY29tcGxldGU6ICdhc3NldHMvYXVkaW8vc2Z4X2NvbXBsZXRlLndhdicsXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGVuc3VyZUF1ZGlvVW5sb2NrZWQoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmF1ZGlvVW5sb2NrZWQpIHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgICB0aGlzLmF1ZGlvVW5sb2NrZWQgPSB0cnVlO1xuICAgIH1cbiAgICBpZiAoIXRoaXMuYmdtU3RhcnRlZCAmJiB0aGlzLnNjcmVlbiAhPT0gJ3RpdGxlJykge1xuICAgICAgdGhpcy5hdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yMiwgZmFkZU1zOiA2MDAgfSk7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcGxheVNmeChrZXk6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICghdGhpcy5hdWRpb1VubG9ja2VkKSByZXR1cm47XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KGtleSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGh5ZHJhdGVTYXZlZFN0YXRlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBzYXZlZCA9IGF3YWl0IGxvYWRTdGF0ZTxTYXZlZFBsYW5uZXJEYXRhIHwgbnVsbD4oJ3BsYW5uZXJfdjEnLCBudWxsKTtcbiAgICAgIGlmIChzYXZlZCAmJiBzYXZlZC5wYXRod2F5cyAmJiBzYXZlZC5zY2VuYXJpbyAmJiBzYXZlZC5hY3RpdmVJZCkge1xuICAgICAgICBjb25zdCBkZWZhdWx0cyA9IGNyZWF0ZURlZmF1bHRQYXRod2F5cygpO1xuICAgICAgICBmb3IgKGNvbnN0IGlkIG9mIFBBVEhXQVlfT1JERVIpIHtcbiAgICAgICAgICBpZiAoc2F2ZWQucGF0aHdheXNbaWRdKSB7XG4gICAgICAgICAgICB0aGlzLnBhdGh3YXlzW2lkXSA9IHsgLi4uZGVmYXVsdHNbaWRdLCAuLi5zYXZlZC5wYXRod2F5c1tpZF0gfTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5zY2VuYXJpbyA9IHsgLi4uY3JlYXRlRGVmYXVsdFNjZW5hcmlvKCksIC4uLnNhdmVkLnNjZW5hcmlvIH07XG4gICAgICAgIGlmIChQQVRIV0FZX09SREVSLmluY2x1ZGVzKHNhdmVkLmFjdGl2ZUlkKSkge1xuICAgICAgICAgIHRoaXMuYWN0aXZlSWQgPSBzYXZlZC5hY3RpdmVJZDtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLnN5bmNTbGlkZXJzRnJvbUFjdGl2ZSgpO1xuICAgICAgICB0aGlzLnJlY29tcHV0ZUFuZFJlbmRlcihmYWxzZSk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBJZ25vcmUgc3RvcmFnZSBmYWlsdXJlcyBhbmQga2VlcCBkZWZhdWx0c1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc2NoZWR1bGVTYXZlKCk6IHZvaWQge1xuICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5zYXZlVGltZXIpO1xuICAgIHRoaXMuc2F2ZVRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgY29uc3QgcGF5bG9hZDogU2F2ZWRQbGFubmVyRGF0YSA9IHtcbiAgICAgICAgYWN0aXZlSWQ6IHRoaXMuYWN0aXZlSWQsXG4gICAgICAgIHBhdGh3YXlzOiB0aGlzLnBhdGh3YXlzLFxuICAgICAgICBzY2VuYXJpbzogdGhpcy5zY2VuYXJpbyxcbiAgICAgIH07XG4gICAgICBzYXZlU3RhdGUoJ3BsYW5uZXJfdjEnLCBwYXlsb2FkKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSwgNjAwKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZFVJRXZlbnRzKCk6IHZvaWQge1xuICAgIGNvbnN0IHN0YXJ0UGxhbm5pbmcgPSAoKSA9PiB7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIGRvY3VtZW50LmJvZHkuY2xhc3NMaXN0LnJlbW92ZSgnc2NyZWVuLXRpdGxlJyk7XG4gICAgICB0aGlzLnRpdGxlT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMucmVwb3J0T3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuZW5zdXJlQXVkaW9VbmxvY2tlZCgpO1xuICAgICAgdGhpcy5wbGF5U2Z4KCdjaGltZScpO1xuICAgICAgdGhpcy5jaGFydC5yZXNpemUoKTtcbiAgICAgIHRoaXMuc3luY1dpbmRvd0hhbmRsZSgpO1xuICAgIH07XG5cbiAgICB0aGlzLnN0YXJ0QnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgc3RhcnRQbGFubmluZyk7XG5cbiAgICAvLyBBbGxvdyB0YXBwaW5nIGFueXdoZXJlIG9uIHRpdGxlIG92ZXJsYXkgdG8gc3RhcnQgY2xlYW5seSBvbiBwaG9uZXNcbiAgICB0aGlzLnRpdGxlT3ZlcmxheS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICBpZiAoZS50YXJnZXQgPT09IHRoaXMudGl0bGVPdmVybGF5KSB7XG4gICAgICAgIHN0YXJ0UGxhbm5pbmcoKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRoaXMubXV0ZUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuZW5zdXJlQXVkaW9VbmxvY2tlZCgpO1xuICAgICAgdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLnVwZGF0ZU11dGVCdXR0b24oKTtcbiAgICAgIHRoaXMuc3luY1dpbmRvd0hhbmRsZSgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5yZXNldEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuZW5zdXJlQXVkaW9VbmxvY2tlZCgpO1xuICAgICAgdGhpcy5wbGF5U2Z4KCdjbGljaycpO1xuICAgICAgdGhpcy5yZXNldERlZmF1bHRzKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmZpbmFsaXplQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5lbnN1cmVBdWRpb1VubG9ja2VkKCk7XG4gICAgICB0aGlzLm9wZW5EZWNpc2lvblJlcG9ydCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5yZXN0YXJ0QnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5lbnN1cmVBdWRpb1VubG9ja2VkKCk7XG4gICAgICB0aGlzLnBsYXlTZngoJ2NsaWNrJyk7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIHRoaXMucmVwb3J0T3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuc3luY1dpbmRvd0hhbmRsZSgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5jb21wYXJlVG9nZ2xlLmFkZEV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsICgpID0+IHtcbiAgICAgIHRoaXMuZW5zdXJlQXVkaW9VbmxvY2tlZCgpO1xuICAgICAgdGhpcy5wbGF5U2Z4KCdjbGljaycpO1xuICAgICAgdGhpcy5zY2VuYXJpby5zaG93QWxsQ3VydmVzID0gdGhpcy5jb21wYXJlVG9nZ2xlLmNoZWNrZWQ7XG4gICAgICB0aGlzLnJlY29tcHV0ZUFuZFJlbmRlcihmYWxzZSk7XG4gICAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICAgIH0pO1xuXG4gICAgLy8gUGF0aHdheSBwYXJhbWV0ZXIgc2xpZGVyc1xuICAgIGNvbnN0IGJpbmRTbGlkZXIgPSAoXG4gICAgICBpbnB1dDogSFRNTElucHV0RWxlbWVudCxcbiAgICAgIG9uQ2hhbmdlOiAodmFsOiBudW1iZXIpID0+IHZvaWRcbiAgICApID0+IHtcbiAgICAgIGlucHV0LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgICB0aGlzLmVuc3VyZUF1ZGlvVW5sb2NrZWQoKTtcbiAgICAgICAgb25DaGFuZ2UoTnVtYmVyKGlucHV0LnZhbHVlKSk7XG4gICAgICAgIHRoaXMucmVjb21wdXRlQW5kUmVuZGVyKHRydWUpO1xuICAgICAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICAgICAgfSk7XG4gICAgICBpbnB1dC5hZGRFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCAoKSA9PiB7XG4gICAgICAgIHRoaXMucGxheVNmeCgnY2xpY2snKTtcbiAgICAgIH0pO1xuICAgIH07XG5cbiAgICBiaW5kU2xpZGVyKHRoaXMuc2xUdWl0aW9uLCAodikgPT4ge1xuICAgICAgdGhpcy5wYXRod2F5c1t0aGlzLmFjdGl2ZUlkXS50dWl0aW9uUGVyWWVhciA9IHY7XG4gICAgfSk7XG4gICAgYmluZFNsaWRlcih0aGlzLnNsR3JhbnRzLCAodikgPT4ge1xuICAgICAgdGhpcy5wYXRod2F5c1t0aGlzLmFjdGl2ZUlkXS5ncmFudHNQZXJZZWFyID0gdjtcbiAgICB9KTtcbiAgICBiaW5kU2xpZGVyKHRoaXMuc2xMaXZpbmcsICh2KSA9PiB7XG4gICAgICB0aGlzLnBhdGh3YXlzW3RoaXMuYWN0aXZlSWRdLmxpdmluZ1BlclllYXIgPSB2O1xuICAgIH0pO1xuICAgIGJpbmRTbGlkZXIodGhpcy5zbFNhbGFyeSwgKHYpID0+IHtcbiAgICAgIHRoaXMucGF0aHdheXNbdGhpcy5hY3RpdmVJZF0uc3RhcnRpbmdTYWxhcnkgPSB2O1xuICAgIH0pO1xuICAgIGJpbmRTbGlkZXIodGhpcy5zbEdyb3d0aCwgKHYpID0+IHtcbiAgICAgIHRoaXMucGF0aHdheXNbdGhpcy5hY3RpdmVJZF0uc2FsYXJ5R3Jvd3RoUGN0ID0gdjtcbiAgICB9KTtcbiAgICBiaW5kU2xpZGVyKHRoaXMuc2xIb3VzaW5nVHJpbSwgKHYpID0+IHtcbiAgICAgIHRoaXMuc2NlbmFyaW8uaG91c2luZ1RyaW1QY3QgPSB2O1xuICAgIH0pO1xuICAgIGJpbmRTbGlkZXIodGhpcy5zbFRleHRib29rVHJpbSwgKHYpID0+IHtcbiAgICAgIHRoaXMuc2NlbmFyaW8udGV4dGJvb2tUcmltUGVyWWVhciA9IHY7XG4gICAgfSk7XG5cbiAgICAvLyBTdHJlc3MtVGVzdCBidXR0b25zXG4gICAgdGhpcy5zdHJlc3NCdG5zLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLmVuc3VyZUF1ZGlvVW5sb2NrZWQoKTtcbiAgICAgICAgY29uc3QgcGN0ID0gTnVtYmVyKGJ0bi5kYXRhc2V0LnN0cmVzcyB8fCAnMCcpO1xuICAgICAgICB0aGlzLnNldFN0cmVzc1Rlc3QocGN0KTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgLy8gTWlkLWRlY2FkZSBldmVudCBjaGVja2JveGVzXG4gICAgdGhpcy5jaGtJbmZsYXRpb24uYWRkRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgKCkgPT4ge1xuICAgICAgdGhpcy5lbnN1cmVBdWRpb1VubG9ja2VkKCk7XG4gICAgICB0aGlzLnBsYXlTZngoJ2NsaWNrJyk7XG4gICAgICB0aGlzLnNjZW5hcmlvLmluZmxhdGlvbkNydW5jaCA9IHRoaXMuY2hrSW5mbGF0aW9uLmNoZWNrZWQ7XG4gICAgICB0aGlzLnJlY29tcHV0ZUFuZFJlbmRlcih0cnVlKTtcbiAgICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmNoa0NlcnRCb251cy5hZGRFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCAoKSA9PiB7XG4gICAgICB0aGlzLmVuc3VyZUF1ZGlvVW5sb2NrZWQoKTtcbiAgICAgIHRoaXMuc2NlbmFyaW8uY2VydEJvbnVzRW5hYmxlZCA9IHRoaXMuY2hrQ2VydEJvbnVzLmNoZWNrZWQ7XG4gICAgICBpZiAodGhpcy5zY2VuYXJpby5jZXJ0Qm9udXNFbmFibGVkICYmIHRoaXMucGF0aHdheXNbdGhpcy5hY3RpdmVJZF0uaGFzQ2VydEJvbnVzKSB7XG4gICAgICAgIHRoaXMucGxheVNmeCgnYm9udXMnKTtcbiAgICAgICAgdGhpcy5jaGFydC5zcGF3bkNlbGVicmF0aW9uKCcjMmRkNGJmJyk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnBsYXlTZngoJ2NsaWNrJyk7XG4gICAgICB9XG4gICAgICB0aGlzLnJlY29tcHV0ZUFuZFJlbmRlcih0cnVlKTtcbiAgICAgIHRoaXMuc2NoZWR1bGVTYXZlKCk7XG4gICAgfSk7XG5cbiAgICAvLyBLZXlib2FyZCBzaG9ydGN1dHNcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScgJiYgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgc3RhcnRQbGFubmluZygpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykge1xuICAgICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdnYW1lb3ZlcicgJiYgZS5rZXkgPT09ICdFc2NhcGUnKSB7XG4gICAgICAgICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgICAgICAgdGhpcy5yZXBvcnRPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgICAgIHRoaXMuc3luY1dpbmRvd0hhbmRsZSgpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgaWYgKGUua2V5ID09PSAnMScpIHRoaXMuc2VsZWN0UGF0aHdheSgncHVibGljX3VuaScpO1xuICAgICAgZWxzZSBpZiAoZS5rZXkgPT09ICcyJykgdGhpcy5zZWxlY3RQYXRod2F5KCdhYnJvYWQnKTtcbiAgICAgIGVsc2UgaWYgKGUua2V5ID09PSAnMycpIHRoaXMuc2VsZWN0UGF0aHdheSgndm9jYXRpb25hbCcpO1xuICAgICAgZWxzZSBpZiAoZS5rZXkgPT09ICc0JykgdGhpcy5zZWxlY3RQYXRod2F5KCdhcHByZW50aWNlc2hpcCcpO1xuICAgICAgZWxzZSBpZiAoZS5rZXkudG9Mb3dlckNhc2UoKSA9PT0gJ3MnKSB7XG4gICAgICAgIGNvbnN0IG5leHQgPSB0aGlzLnNjZW5hcmlvLnN0cmVzc1Rlc3RQY3QgPT09IDAgPyAxNSA6IHRoaXMuc2NlbmFyaW8uc3RyZXNzVGVzdFBjdCA9PT0gMTUgPyAyMCA6IDA7XG4gICAgICAgIHRoaXMuc2V0U3RyZXNzVGVzdChuZXh0KTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkudG9Mb3dlckNhc2UoKSA9PT0gJ20nKSB7XG4gICAgICAgIHRoaXMuZW5zdXJlQXVkaW9VbmxvY2tlZCgpO1xuICAgICAgICB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgICAgdGhpcy51cGRhdGVNdXRlQnV0dG9uKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgc2VsZWN0UGF0aHdheShpZDogUGF0aHdheUlkKTogdm9pZCB7XG4gICAgdGhpcy5lbnN1cmVBdWRpb1VubG9ja2VkKCk7XG4gICAgdGhpcy5hY3RpdmVJZCA9IGlkO1xuICAgIHRoaXMucGxheVNmeCgnY2xpY2snKTtcbiAgICB0aGlzLnN5bmNTbGlkZXJzRnJvbUFjdGl2ZSgpO1xuICAgIHRoaXMucmVjb21wdXRlQW5kUmVuZGVyKGZhbHNlKTtcbiAgICB0aGlzLnNjaGVkdWxlU2F2ZSgpO1xuICB9XG5cbiAgcHVibGljIHNldFN0cmVzc1Rlc3QocGN0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnNjZW5hcmlvLnN0cmVzc1Rlc3RQY3QgPSBwY3Q7XG4gICAgdGhpcy5wbGF5U2Z4KCdjbGljaycpO1xuICAgIHRoaXMuc3luY1NsaWRlcnNGcm9tQWN0aXZlKCk7XG4gICAgdGhpcy5yZWNvbXB1dGVBbmRSZW5kZXIodHJ1ZSk7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgfVxuXG4gIHB1YmxpYyByZXNldERlZmF1bHRzKCk6IHZvaWQge1xuICAgIHRoaXMucGF0aHdheXMgPSBjcmVhdGVEZWZhdWx0UGF0aHdheXMoKTtcbiAgICB0aGlzLnNjZW5hcmlvID0gY3JlYXRlRGVmYXVsdFNjZW5hcmlvKCk7XG4gICAgdGhpcy5zeW5jU2xpZGVyc0Zyb21BY3RpdmUoKTtcbiAgICB0aGlzLnJlY29tcHV0ZUFuZFJlbmRlcihmYWxzZSk7XG4gICAgdGhpcy5zY2hlZHVsZVNhdmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyUGF0aHdheVRhYnMoKTogdm9pZCB7XG4gICAgdGhpcy5wYXRod2F5VGFic0VsLmlubmVySFRNTCA9ICcnO1xuICAgIGZvciAoY29uc3QgaWQgb2YgUEFUSFdBWV9PUkRFUikge1xuICAgICAgY29uc3QgY2ZnID0gdGhpcy5wYXRod2F5c1tpZF07XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICBidG4uY2xhc3NOYW1lID0gJ3BhdGh3YXktdGFiJztcbiAgICAgIGJ0bi5kYXRhc2V0LnBhdGh3YXkgPSBpZDtcbiAgICAgIGJ0bi5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxzcGFuIGNsYXNzPVwidGFiLXRvcFwiPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwidGFiLWRvdFwiIHN0eWxlPVwiYmFja2dyb3VuZDoke2NmZy5jb2xvcn1cIj48L3NwYW4+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJ0YWItbmFtZVwiPiR7Y2ZnLnNob3J0TmFtZX08L3NwYW4+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJ0YWIteXJcIj4ke2NmZy5zdHVkeVllYXJzfXk8L3NwYW4+XG4gICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCJ0YWItbmV0d29ydGhcIiBkYXRhLXRhYi1udz1cIiR7aWR9XCI+LS08L3NwYW4+XG4gICAgICBgO1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zZWxlY3RQYXRod2F5KGlkKSk7XG4gICAgICB0aGlzLnBhdGh3YXlUYWJzRWwuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN5bmNTbGlkZXJzRnJvbUFjdGl2ZSgpOiB2b2lkIHtcbiAgICBjb25zdCBjZmcgPSB0aGlzLnBhdGh3YXlzW3RoaXMuYWN0aXZlSWRdO1xuICAgIHRoaXMuc2xUdWl0aW9uLnZhbHVlID0gU3RyaW5nKGNmZy50dWl0aW9uUGVyWWVhcik7XG4gICAgdGhpcy5zbEdyYW50cy52YWx1ZSA9IFN0cmluZyhjZmcuZ3JhbnRzUGVyWWVhcik7XG4gICAgdGhpcy5zbExpdmluZy52YWx1ZSA9IFN0cmluZyhjZmcubGl2aW5nUGVyWWVhcik7XG4gICAgdGhpcy5zbFNhbGFyeS52YWx1ZSA9IFN0cmluZyhjZmcuc3RhcnRpbmdTYWxhcnkpO1xuICAgIHRoaXMuc2xHcm93dGgudmFsdWUgPSBTdHJpbmcoY2ZnLnNhbGFyeUdyb3d0aFBjdCk7XG4gICAgdGhpcy5zbEhvdXNpbmdUcmltLnZhbHVlID0gU3RyaW5nKHRoaXMuc2NlbmFyaW8uaG91c2luZ1RyaW1QY3QpO1xuICAgIHRoaXMuc2xUZXh0Ym9va1RyaW0udmFsdWUgPSBTdHJpbmcodGhpcy5zY2VuYXJpby50ZXh0Ym9va1RyaW1QZXJZZWFyKTtcbiAgICB0aGlzLmNoa0luZmxhdGlvbi5jaGVja2VkID0gdGhpcy5zY2VuYXJpby5pbmZsYXRpb25DcnVuY2g7XG4gICAgdGhpcy5jaGtDZXJ0Qm9udXMuY2hlY2tlZCA9IHRoaXMuc2NlbmFyaW8uY2VydEJvbnVzRW5hYmxlZDtcbiAgICB0aGlzLmNvbXBhcmVUb2dnbGUuY2hlY2tlZCA9IHRoaXMuc2NlbmFyaW8uc2hvd0FsbEN1cnZlcztcblxuICAgIHRoaXMuc3RyZXNzQnRucy5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGNvbnN0IHBjdCA9IE51bWJlcihidG4uZGF0YXNldC5zdHJlc3MgfHwgJzAnKTtcbiAgICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBwY3QgPT09IHRoaXMuc2NlbmFyaW8uc3RyZXNzVGVzdFBjdCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHJlY29tcHV0ZUFuZFJlbmRlcih0cmlnZ2VyQXVkaW9GZWVkYmFjazogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMucHJvamVjdGlvbnMgPSBwcm9qZWN0QWxsUGF0aHdheXModGhpcy5wYXRod2F5cywgdGhpcy5zY2VuYXJpbyk7XG4gICAgY29uc3QgYWN0aXZlQ2ZnID0gdGhpcy5wYXRod2F5c1t0aGlzLmFjdGl2ZUlkXTtcbiAgICBjb25zdCBhY3RpdmVQcm9qID0gdGhpcy5wcm9qZWN0aW9uc1t0aGlzLmFjdGl2ZUlkXTtcbiAgICB0aGlzLm1pbGVzdG9uZXMgPSBldmFsdWF0ZU1pbGVzdG9uZXMoYWN0aXZlQ2ZnLCBhY3RpdmVQcm9qLCB0aGlzLnNjZW5hcmlvKTtcblxuICAgIC8vIFRyaWdnZXIgY2VsZWJyYXRvcnkgY2hpbWUgb3IgYW1iZXIgd2FybmluZyBTRlggb24gbWVhbmluZ2Z1bCBzdGF0ZSB0cmFuc2l0aW9uc1xuICAgIGlmICh0cmlnZ2VyQXVkaW9GZWVkYmFjaykge1xuICAgICAgaWYgKHRoaXMubWlsZXN0b25lcy5jb21wbGV0ZWRDb3VudCA+IHRoaXMucHJldk1pbGVzdG9uZUNvdW50KSB7XG4gICAgICAgIHRoaXMucGxheVNmeCgnY2hpbWUnKTtcbiAgICAgICAgdGhpcy5jaGFydC5zcGF3bkNlbGVicmF0aW9uKCcjMTBiOTgxJyk7XG4gICAgICB9IGVsc2UgaWYgKFxuICAgICAgICBhY3RpdmVQcm9qLnJpc2tMZXZlbCA9PT0gJ2hpZ2hfcmlzaycgJiZcbiAgICAgICAgdGhpcy5wcmV2Umlza0xldmVsICE9PSAnaGlnaF9yaXNrJ1xuICAgICAgKSB7XG4gICAgICAgIHRoaXMucGxheVNmeCgnd2FybmluZycpO1xuICAgICAgfVxuICAgIH1cbiAgICB0aGlzLnByZXZNaWxlc3RvbmVDb3VudCA9IHRoaXMubWlsZXN0b25lcy5jb21wbGV0ZWRDb3VudDtcbiAgICB0aGlzLnByZXZSaXNrTGV2ZWwgPSBhY3RpdmVQcm9qLnJpc2tMZXZlbDtcblxuICAgIC8vIFVwZGF0ZSBzbGlkZXIgdmFsdWUgcmVhZG91dHNcbiAgICB0aGlzLnZhbFR1aXRpb24udGV4dENvbnRlbnQgPSBmb3JtYXRDdXJyZW5jeShhY3RpdmVDZmcudHVpdGlvblBlclllYXIpO1xuICAgIHRoaXMudmFsR3JhbnRzLnRleHRDb250ZW50ID0gZm9ybWF0Q3VycmVuY3koYWN0aXZlQ2ZnLmdyYW50c1BlclllYXIpO1xuICAgIHRoaXMudmFsTGl2aW5nLnRleHRDb250ZW50ID0gZm9ybWF0Q3VycmVuY3koYWN0aXZlQ2ZnLmxpdmluZ1BlclllYXIpO1xuICAgIHRoaXMudmFsU2FsYXJ5LnRleHRDb250ZW50ID0gZm9ybWF0Q3VycmVuY3koYWN0aXZlQ2ZnLnN0YXJ0aW5nU2FsYXJ5KTtcbiAgICB0aGlzLnZhbEdyb3d0aC50ZXh0Q29udGVudCA9IGAke2FjdGl2ZUNmZy5zYWxhcnlHcm93dGhQY3QudG9GaXhlZCgxKX0lYDtcbiAgICB0aGlzLnZhbEhvdXNpbmdUcmltLnRleHRDb250ZW50ID0gYC0ke3RoaXMuc2NlbmFyaW8uaG91c2luZ1RyaW1QY3R9JWA7XG4gICAgdGhpcy52YWxUZXh0Ym9va1RyaW0udGV4dENvbnRlbnQgPSBgLSR7Zm9ybWF0Q3VycmVuY3kodGhpcy5zY2VuYXJpby50ZXh0Ym9va1RyaW1QZXJZZWFyKX0veXJgO1xuXG4gICAgLy8gQWN0aXZlIFBhdGh3YXkgSGVhZGVyXG4gICAgdGhpcy5hY3RpdmVIZWFkZXJUaXRsZS50ZXh0Q29udGVudCA9IGFjdGl2ZUNmZy5uYW1lO1xuICAgIHRoaXMuYWN0aXZlSGVhZGVyVGl0bGUuc3R5bGUuY29sb3IgPSBhY3RpdmVDZmcuY29sb3I7XG4gICAgdGhpcy5hY3RpdmVIZWFkZXJUYWcudGV4dENvbnRlbnQgPSBhY3RpdmVDZmcudGFnbGluZTtcblxuICAgIC8vIENlcnQgYm9udXMgbm90ZVxuICAgIGlmIChhY3RpdmVDZmcuaGFzQ2VydEJvbnVzKSB7XG4gICAgICB0aGlzLmNlcnRCb251c05vdGUudGV4dENvbnRlbnQgPSB0aGlzLnNjZW5hcmlvLmNlcnRCb251c0VuYWJsZWRcbiAgICAgICAgPyBgQWN0aXZlIFlyIDUrOiAke2FjdGl2ZUNmZy5jZXJ0Qm9udXNMYWJlbH1gXG4gICAgICAgIDogYEF2YWlsYWJsZSBZciA1KzogJHthY3RpdmVDZmcuY2VydEJvbnVzTGFiZWx9YDtcbiAgICAgIHRoaXMuY2VydEJvbnVzTm90ZS5jbGFzc0xpc3QuYWRkKCdlbGlnaWJsZScpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmNlcnRCb251c05vdGUudGV4dENvbnRlbnQgPSAnQXBwbGllcyB0byBWb2NhdGlvbmFsICYgQXBwcmVudGljZXNoaXAgdHJhY2tzJztcbiAgICAgIHRoaXMuY2VydEJvbnVzTm90ZS5jbGFzc0xpc3QucmVtb3ZlKCdlbGlnaWJsZScpO1xuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBQYXRod2F5IFRhYnNcbiAgICBmb3IgKGNvbnN0IGlkIG9mIFBBVEhXQVlfT1JERVIpIHtcbiAgICAgIGNvbnN0IHByb2ogPSB0aGlzLnByb2plY3Rpb25zW2lkXTtcbiAgICAgIGNvbnN0IHRhYkJ0biA9IHRoaXMucGF0aHdheVRhYnNFbC5xdWVyeVNlbGVjdG9yPEhUTUxCdXR0b25FbGVtZW50PihgW2RhdGEtcGF0aHdheT1cIiR7aWR9XCJdYCk7XG4gICAgICBpZiAodGFiQnRuKSB7XG4gICAgICAgIHRhYkJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBpZCA9PT0gdGhpcy5hY3RpdmVJZCk7XG4gICAgICAgIHRhYkJ0bi5zdHlsZS5ib3JkZXJDb2xvciA9IGlkID09PSB0aGlzLmFjdGl2ZUlkID8gdGhpcy5wYXRod2F5c1tpZF0uY29sb3IgOiAnJztcbiAgICAgIH1cbiAgICAgIGNvbnN0IG53RWwgPSB0aGlzLnBhdGh3YXlUYWJzRWwucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oYFtkYXRhLXRhYi1udz1cIiR7aWR9XCJdYCk7XG4gICAgICBpZiAobndFbCkge1xuICAgICAgICBud0VsLnRleHRDb250ZW50ID0gZm9ybWF0Q3VycmVuY3kocHJvai55ZWFyMTBOZXRXb3J0aCwgdHJ1ZSk7XG4gICAgICAgIG53RWwuY2xhc3NOYW1lID0gYHRhYi1uZXR3b3J0aCAke3Byb2oueWVhcjEwTmV0V29ydGggPj0gMCA/ICdwb3MnIDogJ25lZyd9YDtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgS1BJIENhcmRzXG4gICAgdGhpcy5rcGlCcmVha0V2ZW4udGV4dENvbnRlbnQgPVxuICAgICAgYWN0aXZlUHJvai5icmVha0V2ZW5ZZWFyICE9PSBudWxsID8gYFllYXIgJHthY3RpdmVQcm9qLmJyZWFrRXZlblllYXJ9YCA6ICdOZXZlciAoPjEweSknO1xuICAgIHRoaXMua3BpQnJlYWtFdmVuLmNsYXNzTmFtZSA9IGBrcGktdmFsdWUgJHtcbiAgICAgIGFjdGl2ZVByb2ouYnJlYWtFdmVuWWVhciAhPT0gbnVsbCAmJiBhY3RpdmVQcm9qLmJyZWFrRXZlblllYXIgPD0gNVxuICAgICAgICA/ICdwb3MnXG4gICAgICAgIDogYWN0aXZlUHJvai5icmVha0V2ZW5ZZWFyID09PSBudWxsXG4gICAgICAgID8gJ25lZydcbiAgICAgICAgOiAnJ1xuICAgIH1gO1xuXG4gICAgdGhpcy5rcGlOZXRXb3J0aC50ZXh0Q29udGVudCA9IGZvcm1hdEN1cnJlbmN5KGFjdGl2ZVByb2oueWVhcjEwTmV0V29ydGgsIHRydWUpO1xuICAgIHRoaXMua3BpTmV0V29ydGguY2xhc3NOYW1lID0gYGtwaS12YWx1ZSAke2FjdGl2ZVByb2oueWVhcjEwTmV0V29ydGggPj0gMCA/ICdwb3MnIDogJ25lZyd9YDtcblxuICAgIHRoaXMua3BpTnB2LnRleHRDb250ZW50ID0gZm9ybWF0Q3VycmVuY3koYWN0aXZlUHJvai5ucHYsIHRydWUpO1xuICAgIHRoaXMua3BpT3BwQ29zdC50ZXh0Q29udGVudCA9XG4gICAgICBhY3RpdmVQcm9qLm9wcG9ydHVuaXR5Q29zdCA9PT0gMFxuICAgICAgICA/ICdUb3AgUk9JJ1xuICAgICAgICA6IGAtJHtmb3JtYXRDdXJyZW5jeShhY3RpdmVQcm9qLm9wcG9ydHVuaXR5Q29zdCwgdHJ1ZSl9YDtcbiAgICB0aGlzLmtwaU9wcENvc3QuY2xhc3NOYW1lID0gYGtwaS12YWx1ZSAke2FjdGl2ZVByb2oub3Bwb3J0dW5pdHlDb3N0ID09PSAwID8gJ3BvcycgOiAnd2Fybid9YDtcblxuICAgIC8vIERUSSBDb21mb3J0IEJhZGdlXG4gICAgdGhpcy5kdGlWYWx1ZUVsLnRleHRDb250ZW50ID0gYCR7YWN0aXZlUHJvai5kdGlSYXRpb1BjdC50b0ZpeGVkKDEpfSUgRFRJYDtcbiAgICB0aGlzLmR0aUJhZGdlRWwuY2xhc3NOYW1lID0gYGR0aS1iYWRnZSAke2FjdGl2ZVByb2oucmlza0xldmVsfWA7XG4gICAgaWYgKGFjdGl2ZVByb2oucmlza0xldmVsID09PSAnc2FmZScpIHtcbiAgICAgIHRoaXMuZHRpQmFkZ2VFbC50ZXh0Q29udGVudCA9ICdTQUZFJztcbiAgICB9IGVsc2UgaWYgKGFjdGl2ZVByb2oucmlza0xldmVsID09PSAnY2F1dGlvbicpIHtcbiAgICAgIHRoaXMuZHRpQmFkZ2VFbC50ZXh0Q29udGVudCA9ICdDQVVUSU9OJztcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5kdGlCYWRnZUVsLnRleHRDb250ZW50ID0gJ0hJR0ggUklTSyc7XG4gICAgfVxuXG4gICAgLy8gRmxhc2hpbmcgQW1iZXIgV2FybmluZyBCYW5uZXJcbiAgICBpZiAoYWN0aXZlUHJvai5oYXNOZWdhdGl2ZVRyZW5kQWxlcnQpIHtcbiAgICAgIHRoaXMucmlza0Jhbm5lckVsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5yaXNrQmFubmVyVGV4dEVsLnRleHRDb250ZW50ID0gYFJpc2sgQWxlcnQ6ICR7YWN0aXZlUHJvai5yaXNrUmVhc29ucy5qb2luKCcgXHUwMEI3ICcpfSBcdTIwMTQgVHJpbSBob3VzaW5nL3RleHRib29rcyBvciBhZGQgZ3JhbnRzLmA7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMucmlza0Jhbm5lckVsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cblxuICAgIC8vIFJlYWRpbmVzcyBTY29yZSAmIE1pbGVzdG9uZXNcbiAgICB0aGlzLnJlYWRpbmVzc1Njb3JlRWwudGV4dENvbnRlbnQgPSBgJHt0aGlzLm1pbGVzdG9uZXMucmVhZGluZXNzU2NvcmV9LzEwMGA7XG4gICAgdGhpcy5taWxlc3RvbmVzRWwuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cIm1pbGVzdG9uZS1jaGlwICR7dGhpcy5taWxlc3RvbmVzLnN0cmVzc1Rlc3RTYWZlID8gJ2RvbmUnIDogJyd9XCI+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwibXMtaWNvblwiPiR7dGhpcy5taWxlc3RvbmVzLnN0cmVzc1Rlc3RTYWZlID8gJ1x1MjcxMycgOiAnXHUyNUNCJ308L3NwYW4+XG4gICAgICAgIDxzcGFuPlN0cmVzcy1UZXN0IFNhZmUgKC0xNSUpPC9zcGFuPlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwibWlsZXN0b25lLWNoaXAgJHt0aGlzLm1pbGVzdG9uZXMuZmFzdEJyZWFrRXZlbiA/ICdkb25lJyA6ICcnfVwiPlxuICAgICAgICA8c3BhbiBjbGFzcz1cIm1zLWljb25cIj4ke3RoaXMubWlsZXN0b25lcy5mYXN0QnJlYWtFdmVuID8gJ1x1MjcxMycgOiAnXHUyNUNCJ308L3NwYW4+XG4gICAgICAgIDxzcGFuPkJyZWFrLUV2ZW4gXHUyMjY0IFlyIDU8L3NwYW4+XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJtaWxlc3RvbmUtY2hpcCAke3RoaXMubWlsZXN0b25lcy5pbmZsYXRpb25SZXNpbGllbnQgPyAnZG9uZScgOiAnJ31cIj5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCJtcy1pY29uXCI+JHt0aGlzLm1pbGVzdG9uZXMuaW5mbGF0aW9uUmVzaWxpZW50ID8gJ1x1MjcxMycgOiAnXHUyNUNCJ308L3NwYW4+XG4gICAgICAgIDxzcGFuPkluZmxhdGlvbiBSZXNpbGllbnQ8L3NwYW4+XG4gICAgICA8L2Rpdj5cbiAgICBgO1xuXG4gICAgdGhpcy5yZW5kZXJZZWFyU3RyaXAodGhpcy5jaGFydC5nZXRTZWxlY3RlZFllYXIoKSk7XG4gICAgdGhpcy5jaGFydC5zZXREYXRhKHRoaXMucHJvamVjdGlvbnMsIHRoaXMuYWN0aXZlSWQsIHRoaXMuc2NlbmFyaW8pO1xuICAgIHRoaXMuc3luY1dpbmRvd0hhbmRsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJZZWFyU3RyaXAoeWVhcjogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgcHJvaiA9IHRoaXMucHJvamVjdGlvbnNbdGhpcy5hY3RpdmVJZF07XG4gICAgY29uc3Qgc25hcCA9IHByb2oueWVhcnNbeWVhciAtIDFdO1xuICAgIGlmICghc25hcCkgcmV0dXJuO1xuXG4gICAgdGhpcy55ZWFyU3RyaXBFbC5pbm5lckhUTUwgPSBgXG4gICAgICA8c3BhbiBjbGFzcz1cInlzLXRhZ1wiPlllYXIgJHtzbmFwLnllYXJ9ICgke3NuYXAuaXNTdHVkeVllYXIgPyAnU3R1ZHknIDogJ0NhcmVlcid9KTwvc3Bhbj5cbiAgICAgIDxzcGFuPkluY29tZTogPHN0cm9uZz4ke2Zvcm1hdEN1cnJlbmN5KHNuYXAuZ3Jvc3NJbmNvbWUpfTwvc3Ryb25nPjwvc3Bhbj5cbiAgICAgIDxzcGFuPkxpdmluZzogPHN0cm9uZz4ke2Zvcm1hdEN1cnJlbmN5KHNuYXAubGl2aW5nT3V0Zmxvdyl9PC9zdHJvbmc+PC9zcGFuPlxuICAgICAgPHNwYW4+RGVidCBCYWw6IDxzdHJvbmcgY2xhc3M9XCIke3NuYXAuZGVidEJhbGFuY2UgPiAwID8gJ3dhcm4nIDogJ3Bvcyd9XCI+JHtmb3JtYXRDdXJyZW5jeShzbmFwLmRlYnRCYWxhbmNlKX08L3N0cm9uZz48L3NwYW4+XG4gICAgICA8c3Bhbj5OZXQgV29ydGg6IDxzdHJvbmcgY2xhc3M9XCIke3NuYXAuY3VtdWxhdGl2ZU5ldFdvcnRoID49IDAgPyAncG9zJyA6ICduZWcnfVwiPiR7Zm9ybWF0Q3VycmVuY3koc25hcC5jdW11bGF0aXZlTmV0V29ydGgpfTwvc3Ryb25nPjwvc3Bhbj5cbiAgICBgO1xuICB9XG5cbiAgcHJpdmF0ZSBvcGVuRGVjaXNpb25SZXBvcnQoKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAnZ2FtZW92ZXInO1xuICAgIHRoaXMucGxheVNmeCgnY29tcGxldGUnKTtcbiAgICBjb25zdCBhY3RpdmVQcm9qID0gdGhpcy5wcm9qZWN0aW9uc1t0aGlzLmFjdGl2ZUlkXTtcbiAgICBjb25zdCBzb3J0ZWQgPSBQQVRIV0FZX09SREVSLm1hcCgoaWQpID0+IHRoaXMucHJvamVjdGlvbnNbaWRdKS5zb3J0KFxuICAgICAgKGEsIGIpID0+IGIueWVhcjEwTmV0V29ydGggLSBhLnllYXIxME5ldFdvcnRoXG4gICAgKTtcblxuICAgIGNvbnN0IHJvd3NIdG1sID0gc29ydGVkXG4gICAgICAubWFwKChwLCBpZHgpID0+IHtcbiAgICAgICAgY29uc3QgaXNTZWxlY3RlZCA9IHAuaWQgPT09IHRoaXMuYWN0aXZlSWQ7XG4gICAgICAgIHJldHVybiBgXG4gICAgICAgICAgPGRpdiBjbGFzcz1cInJlcG9ydC1yb3cgJHtpc1NlbGVjdGVkID8gJ3NlbGVjdGVkJyA6ICcnfVwiPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJyci1yYW5rXCI+IyR7aWR4ICsgMX08L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInJyLW5hbWVcIiBzdHlsZT1cImNvbG9yOiR7cC5jb25maWcuY29sb3J9XCI+JHtwLmNvbmZpZy5uYW1lfSR7aXNTZWxlY3RlZCA/ICcgXHUyNjA1JyA6ICcnfTwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwicnItYmVcIj4ke3AuYnJlYWtFdmVuWWVhciA/IGBZciAke3AuYnJlYWtFdmVuWWVhcn1gIDogJz4xMHknfTwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwicnItZHRpICR7cC5yaXNrTGV2ZWx9XCI+JHtwLmR0aVJhdGlvUGN0LnRvRml4ZWQoMSl9JTwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwicnItbncgJHtwLnllYXIxME5ldFdvcnRoID49IDAgPyAncG9zJyA6ICduZWcnfVwiPiR7Zm9ybWF0Q3VycmVuY3kocC55ZWFyMTBOZXRXb3J0aCwgdHJ1ZSl9PC9zcGFuPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICBgO1xuICAgICAgfSlcbiAgICAgIC5qb2luKCcnKTtcblxuICAgIHRoaXMucmVwb3J0U3VtbWFyeUVsLmlubmVySFRNTCA9IGBcbiAgICAgIDxkaXYgY2xhc3M9XCJyZXBvcnQtaGVyb1wiPlxuICAgICAgICA8ZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJyZXBvcnQtbGFiZWxcIj5TZWxlY3RlZCBQYXRod2F5PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cInJlcG9ydC10aXRsZVwiIHN0eWxlPVwiY29sb3I6JHthY3RpdmVQcm9qLmNvbmZpZy5jb2xvcn1cIj4ke2FjdGl2ZVByb2ouY29uZmlnLm5hbWV9PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cInJlcG9ydC1zdWJcIj5TdHJlc3MgVGVzdDogLSR7dGhpcy5zY2VuYXJpby5zdHJlc3NUZXN0UGN0fSUgXHUwMEI3IFJlYWRpbmVzcyBTY29yZTogPHN0cm9uZz4ke3RoaXMubWlsZXN0b25lcy5yZWFkaW5lc3NTY29yZX0vMTAwPC9zdHJvbmc+PC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwicmVwb3J0LWJhZGdlICR7YWN0aXZlUHJvai5yaXNrTGV2ZWx9XCI+JHthY3RpdmVQcm9qLnJpc2tMZXZlbC5yZXBsYWNlKCdfJywgJyAnKS50b1VwcGVyQ2FzZSgpfTwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwicmVwb3J0LXRhYmxlLWhlYWRcIj5cbiAgICAgICAgPHNwYW4+UmFuazwvc3Bhbj48c3Bhbj5QYXRod2F5PC9zcGFuPjxzcGFuPkJyZWFrLUV2ZW48L3NwYW4+PHNwYW4+RFRJPC9zcGFuPjxzcGFuPjEwLVlyIE5ldCBXb3J0aDwvc3Bhbj5cbiAgICAgIDwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cInJlcG9ydC10YWJsZVwiPiR7cm93c0h0bWx9PC9kaXY+XG4gICAgYDtcblxuICAgIHRoaXMucmVwb3J0T3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLnN5bmNXaW5kb3dIYW5kbGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTXV0ZUJ1dHRvbigpOiB2b2lkIHtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMuYXVkaW8uaXNNdXRlZCgpO1xuICAgIHRoaXMubXV0ZUJ0bi50ZXh0Q29udGVudCA9IG11dGVkID8gJ011dGVkJyA6ICdBdWRpbyBPbic7XG4gICAgdGhpcy5tdXRlQnRuLmNsYXNzTGlzdC50b2dnbGUoJ211dGVkJywgbXV0ZWQpO1xuICB9XG5cbiAgcHJpdmF0ZSBwb2xsR2FtZXBhZCgpOiB2b2lkIHtcbiAgICBjb25zdCBwYWRzID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzID8gbmF2aWdhdG9yLmdldEdhbWVwYWRzKCkgOiBbXTtcbiAgICBjb25zdCBwYWQgPSBwYWRzWzBdO1xuICAgIGlmICghcGFkKSByZXR1cm47XG5cbiAgICBjb25zdCBwcmVzc2VkID0gKGlkeDogbnVtYmVyKTogYm9vbGVhbiA9PiBCb29sZWFuKHBhZC5idXR0b25zW2lkeF0/LnByZXNzZWQpO1xuICAgIGNvbnN0IGp1c3RQcmVzc2VkID0gKGlkeDogbnVtYmVyKTogYm9vbGVhbiA9PlxuICAgICAgcHJlc3NlZChpZHgpICYmICF0aGlzLnByZXZHYW1lcGFkQnV0dG9uc1tpZHhdO1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnICYmIChqdXN0UHJlc3NlZCgwKSB8fCBqdXN0UHJlc3NlZCg5KSkpIHtcbiAgICAgIHRoaXMuc3RhcnRCdG4uY2xpY2soKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgIGNvbnN0IGN1cnJlbnRJZHggPSBQQVRIV0FZX09SREVSLmluZGV4T2YodGhpcy5hY3RpdmVJZCk7XG4gICAgICBpZiAoanVzdFByZXNzZWQoNCkgfHwganVzdFByZXNzZWQoMTQpKSB7XG4gICAgICAgIGNvbnN0IG5leHRJZHggPSAoY3VycmVudElkeCArIFBBVEhXQVlfT1JERVIubGVuZ3RoIC0gMSkgJSBQQVRIV0FZX09SREVSLmxlbmd0aDtcbiAgICAgICAgdGhpcy5zZWxlY3RQYXRod2F5KFBBVEhXQVlfT1JERVJbbmV4dElkeF0pO1xuICAgICAgfSBlbHNlIGlmIChqdXN0UHJlc3NlZCg1KSB8fCBqdXN0UHJlc3NlZCgxNSkpIHtcbiAgICAgICAgY29uc3QgbmV4dElkeCA9IChjdXJyZW50SWR4ICsgMSkgJSBQQVRIV0FZX09SREVSLmxlbmd0aDtcbiAgICAgICAgdGhpcy5zZWxlY3RQYXRod2F5KFBBVEhXQVlfT1JERVJbbmV4dElkeF0pO1xuICAgICAgfSBlbHNlIGlmIChqdXN0UHJlc3NlZCgyKSkge1xuICAgICAgICBjb25zdCBuZXh0ID0gdGhpcy5zY2VuYXJpby5zdHJlc3NUZXN0UGN0ID09PSAwID8gMTUgOiB0aGlzLnNjZW5hcmlvLnN0cmVzc1Rlc3RQY3QgPT09IDE1ID8gMjAgOiAwO1xuICAgICAgICB0aGlzLnNldFN0cmVzc1Rlc3QobmV4dCk7XG4gICAgICB9IGVsc2UgaWYgKGp1c3RQcmVzc2VkKDApKSB7XG4gICAgICAgIHRoaXMub3BlbkRlY2lzaW9uUmVwb3J0KCk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJyAmJiAoanVzdFByZXNzZWQoMCkgfHwganVzdFByZXNzZWQoMSkpKSB7XG4gICAgICB0aGlzLnJlc3RhcnRCdG4uY2xpY2soKTtcbiAgICB9XG5cbiAgICB0aGlzLnByZXZHYW1lcGFkQnV0dG9ucyA9IHBhZC5idXR0b25zLm1hcCgoYikgPT4gYi5wcmVzc2VkKTtcbiAgfVxuXG4gIHByaXZhdGUgc3RlcChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGF1c2VkKSByZXR1cm47XG4gICAgdGhpcy5wb2xsR2FtZXBhZCgpO1xuICAgIHRoaXMuY2hhcnQudXBkYXRlKGR0KTtcbiAgICB0aGlzLmNoYXJ0LnJlbmRlcigpO1xuICB9XG5cbiAgcHJpdmF0ZSBsb29wID0gKG5vdzogbnVtYmVyKTogdm9pZCA9PiB7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjA1LCBNYXRoLm1heCgwLjAwMSwgKG5vdyAtIHRoaXMubGFzdFRpbWVzdGFtcCkgLyAxMDAwKSk7XG4gICAgdGhpcy5sYXN0VGltZXN0YW1wID0gbm93O1xuICAgIHRoaXMuc3RlcChkdCk7XG4gICAgdGhpcy5yYWZJZCA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aGlzLmxvb3ApO1xuICB9O1xuXG4gIHByaXZhdGUgZ2V0UnVudGltZVN0YXRlKCk6IEdhbWVSdW50aW1lU3RhdGUge1xuICAgIGNvbnN0IGFjdGl2ZVByb2ogPSB0aGlzLnByb2plY3Rpb25zW3RoaXMuYWN0aXZlSWRdO1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgc2NvcmU6IHRoaXMubWlsZXN0b25lcy5yZWFkaW5lc3NTY29yZSxcbiAgICAgIGxpdmVzOiBhY3RpdmVQcm9qLnJpc2tMZXZlbCA9PT0gJ3NhZmUnID8gMyA6IGFjdGl2ZVByb2oucmlza0xldmVsID09PSAnY2F1dGlvbicgPyAyIDogMSxcbiAgICAgIHBsYXllcjoge1xuICAgICAgICBhY3RpdmVQYXRod2F5OiB0aGlzLmFjdGl2ZUlkLFxuICAgICAgICBzZWxlY3RlZFllYXI6IHRoaXMuY2hhcnQuZ2V0U2VsZWN0ZWRZZWFyKCksXG4gICAgICB9LFxuICAgICAgYWN0aXZlUGF0aHdheTogdGhpcy5hY3RpdmVJZCxcbiAgICAgIGJyZWFrRXZlblllYXI6IGFjdGl2ZVByb2ouYnJlYWtFdmVuWWVhcixcbiAgICAgIGR0aVJhdGlvUGN0OiBhY3RpdmVQcm9qLmR0aVJhdGlvUGN0LFxuICAgICAgcmlza0xldmVsOiBhY3RpdmVQcm9qLnJpc2tMZXZlbCxcbiAgICAgIHN0cmVzc1Rlc3RQY3Q6IHRoaXMuc2NlbmFyaW8uc3RyZXNzVGVzdFBjdCxcbiAgICAgIHllYXIxME5ldFdvcnRoOiBhY3RpdmVQcm9qLnllYXIxME5ldFdvcnRoLFxuICAgICAgbnB2OiBhY3RpdmVQcm9qLm5wdixcbiAgICAgIG1pbGVzdG9uZXNDb21wbGV0ZWQ6IHRoaXMubWlsZXN0b25lcy5jb21wbGV0ZWRDb3VudCxcbiAgICAgIG11dGVkOiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jV2luZG93SGFuZGxlKCk6IHZvaWQge1xuICAgIGlmICh3aW5kb3cuZ2FtZSkge1xuICAgICAgd2luZG93LmdhbWUuc3RhdGUgPSB0aGlzLmdldFJ1bnRpbWVTdGF0ZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVnaXN0ZXJXaW5kb3dHYW1lKCk6IHZvaWQge1xuICAgIHdpbmRvdy5nYW1lID0ge1xuICAgICAgc3RhdGU6IHRoaXMuZ2V0UnVudGltZVN0YXRlKCksXG4gICAgICBzaW06IChzZWNvbmRzOiBudW1iZXIpID0+IHtcbiAgICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgKiA2MCkpO1xuICAgICAgICBjb25zdCBkdCA9IHNlY29uZHMgLyBzdGVwcztcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgICAgdGhpcy5zdGVwKGR0KTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLnN5bmNXaW5kb3dIYW5kbGUoKTtcbiAgICAgIH0sXG4gICAgICBwYXVzZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lOiAoKSA9PiB7XG4gICAgICAgIHRoaXMucGF1c2VkID0gZmFsc2U7XG4gICAgICB9LFxuICAgICAgc2VsZWN0UGF0aHdheTogKGlkOiBQYXRod2F5SWQpID0+IHRoaXMuc2VsZWN0UGF0aHdheShpZCksXG4gICAgICBzZXRTdHJlc3NUZXN0OiAocGN0OiBudW1iZXIpID0+IHRoaXMuc2V0U3RyZXNzVGVzdChwY3QpLFxuICAgICAgcmVzZXREZWZhdWx0czogKCkgPT4gdGhpcy5yZXNldERlZmF1bHRzKCksXG4gICAgfTtcbiAgfVxuXG4gIHB1YmxpYyBkaXNwb3NlKCk6IHZvaWQge1xuICAgIGNhbmNlbEFuaW1hdGlvbkZyYW1lKHRoaXMucmFmSWQpO1xuICAgIHRoaXMuYXVkaW8uZGlzcG9zZSgpO1xuICB9XG59XG5cbndpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdET01Db250ZW50TG9hZGVkJywgKCkgPT4ge1xuICBuZXcgUGF0aHdheVJPSUFwcCgpO1xufSk7XG4iXSwKICAibWFwcGluZ3MiOiAiOztBQTREQSxNQUFNLDBCQUEwQjtBQUdoQyxNQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxXQUFTLGdCQUE4QztBQUNyRCxXQUFRLFdBQStDO0FBQUEsRUFDekQ7QUFFQSxXQUFTLGdCQUNQLFNBQ0EsSUFDWTtBQUNaLFFBQUksaUJBQWlCLElBQUksT0FBTyxHQUFHO0FBQ2pDLGFBQU8sUUFBUSxPQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLElBQzNEO0FBQ0EsV0FBTyxJQUFJLFFBQVcsQ0FBQyxTQUFTLFdBQVc7QUFDekMsVUFBSSxVQUFVO0FBQ2QsWUFBTSxRQUFRLFdBQVcsTUFBTTtBQUM3QixZQUFJLFFBQVM7QUFDYixrQkFBVTtBQUNWLHlCQUFpQixJQUFJLE9BQU87QUFDNUIsZ0JBQVE7QUFBQSxVQUNOO0FBQUEsUUFDRjtBQUNBLGVBQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsTUFDNUMsR0FBRyx1QkFBdUI7QUFFMUIsY0FBUSxRQUFRLEVBQ2IsS0FBSyxFQUFFLEVBQ1A7QUFBQSxRQUNDLENBQUMsVUFBVTtBQUNULHVCQUFhLEtBQUs7QUFDbEIsY0FBSSxDQUFDLFNBQVM7QUFDWixzQkFBVTtBQUNWLG9CQUFRLEtBQUs7QUFBQSxVQUNmO0FBQUEsUUFDRjtBQUFBLFFBQ0EsQ0FBQyxRQUFRO0FBQ1AsdUJBQWEsS0FBSztBQUNsQixjQUFJLENBQUMsU0FBUztBQUNaLHNCQUFVO0FBQ1YsbUJBQU8sR0FBRztBQUFBLFVBQ1o7QUFBQSxRQUNGO0FBQUEsTUFDRjtBQUFBLElBQ0osQ0FBQztBQUFBLEVBQ0g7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
