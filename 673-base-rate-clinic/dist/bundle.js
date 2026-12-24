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

  // src/audio.ts
  var TRACKS = {
    bgm: "assets/audio/clinic_bgm.mp3",
    click: "assets/audio/click.wav",
    branch_ok: "assets/audio/branch_ok.wav",
    branch_err: "assets/audio/branch_err.wav",
    scan_whoosh: "assets/audio/scan_whoosh.wav",
    confirm_jump: "assets/audio/confirm_jump.wav",
    outbreak_pulse: "assets/audio/outbreak_pulse.wav",
    star_fanfare: "assets/audio/star_fanfare.wav",
    timeout: "assets/audio/timeout.wav"
  };
  var ClinicAudio = class {
    manager;
    loaded = false;
    loadingPromise = null;
    bgmStarted = false;
    constructor() {
      this.manager = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.65,
        muteStorageKey: "base_rate_clinic_muted",
        defaultSfxMinGapMs: 45
      });
    }
    unlockAndStartBgm() {
      this.manager.unlock();
      if (!this.loadingPromise) {
        this.loadingPromise = this.manager.load(TRACKS).then(() => {
          this.loaded = true;
          if (!this.bgmStarted) {
            this.bgmStarted = true;
            this.manager.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
          }
        }).catch(() => {
        });
      } else if (this.loaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.manager.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
      }
    }
    play(key, volume = 0.7) {
      if (!this.loaded) return;
      this.manager.playSfx(key, { volume, jitter: 0.03 });
    }
    toggleMute() {
      this.manager.unlock();
      const muted = this.manager.toggleMute();
      if (!muted && this.loaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.manager.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 400 });
      }
      return muted;
    }
    isMuted() {
      return this.manager.isMuted();
    }
  };

  // src/cases.ts
  var DEPARTMENTS = [
    {
      id: "general",
      name: "General Screening",
      badge: "DEPT 01",
      description: "Rare-disease screening where false positives outnumber true positives.",
      starsRequired: 0,
      accentColor: "#0d9488"
    },
    {
      id: "cardiology",
      name: "Cardiology Unit",
      badge: "DEPT 02",
      description: "Cardiac triage balancing ECG sensitivity against healthy-cohort volume.",
      starsRequired: 3,
      accentColor: "#2563eb"
    },
    {
      id: "virology",
      name: "Virology Lab",
      badge: "DEPT 03",
      description: "Rapid antigen screens paired with high-specificity confirmatory PCR.",
      starsRequired: 6,
      accentColor: "#7c3aed"
    },
    {
      id: "outbreak",
      name: "Emergency Outbreak",
      badge: "DEPT 04",
      description: "Timed outbreak surges where rising base rates shift posterior odds fast.",
      starsRequired: 9,
      accentColor: "#e11d48",
      isOutbreak: true
    }
  ];
  var CASES = [
    // --- DEPT 1: GENERAL SCREENING ---
    {
      id: "gen-1",
      code: "Case 1.1",
      departmentId: "general",
      title: "Rare Condition Screen (1-in-500)",
      conditionName: "Rare Metabolic Marker",
      clinicalNote: "Only 1 in 500 people have this condition, yet the screen is 99% specific and 100% sensitive.",
      population: 1e3,
      prevalenceLabel: "1 in 500 (0.2%)",
      prevalencePct: 0.2,
      sensitivityPct: 100,
      specificityPct: 99,
      expected: { sick: 2, healthy: 998, tp: 2, fn: 0, fp: 10, tn: 988 },
      posteriorPct: 16.7,
      confirmTestName: "Confirmatory Lab Assay",
      confirmSensitivityPct: 100,
      confirmSpecificityPct: 99,
      confirmPosteriorPct: 95.2,
      outbreakSeconds: null
    },
    {
      id: "gen-2",
      code: "Case 1.2",
      departmentId: "general",
      title: "Annual Wellness Panel",
      conditionName: "Thyroid Antibody Screen",
      clinicalNote: "Prevalence is 1% (10 in 1,000). The clinic test has 90% sensitivity and 90% specificity.",
      population: 1e3,
      prevalenceLabel: "1 in 100 (1%)",
      prevalencePct: 1,
      sensitivityPct: 90,
      specificityPct: 90,
      expected: { sick: 10, healthy: 990, tp: 9, fn: 1, fp: 99, tn: 891 },
      posteriorPct: 8.3,
      confirmTestName: "Targeted Hormone Assay",
      confirmSensitivityPct: 95,
      confirmSpecificityPct: 98,
      confirmPosteriorPct: 81.2,
      outbreakSeconds: null
    },
    // --- DEPT 2: CARDIOLOGY UNIT ---
    {
      id: "card-1",
      code: "Case 2.1",
      departmentId: "cardiology",
      title: "Arrhythmia ECG Triage",
      conditionName: "Paroxysmal Arrhythmia",
      clinicalNote: "2% of walk-in patients have arrhythmia. Rapid ECG catches 95% of cases with 90% specificity.",
      population: 1e3,
      prevalenceLabel: "20 in 1,000 (2%)",
      prevalencePct: 2,
      sensitivityPct: 95,
      specificityPct: 90,
      expected: { sick: 20, healthy: 980, tp: 19, fn: 1, fp: 98, tn: 882 },
      posteriorPct: 16.2,
      confirmTestName: "24-Hour Holter Monitor",
      confirmSensitivityPct: 95,
      confirmSpecificityPct: 98,
      confirmPosteriorPct: 90.2,
      outbreakSeconds: null
    },
    {
      id: "card-2",
      code: "Case 2.2",
      departmentId: "cardiology",
      title: "Silent Stenosis Biomarker",
      conditionName: "Valve Stenosis",
      clinicalNote: "5% prevalence in referred adults. Biomarker test has 96% sensitivity and 92% specificity.",
      population: 1e3,
      prevalenceLabel: "50 in 1,000 (5%)",
      prevalencePct: 5,
      sensitivityPct: 96,
      specificityPct: 92,
      expected: { sick: 50, healthy: 950, tp: 48, fn: 2, fp: 76, tn: 874 },
      posteriorPct: 38.7,
      confirmTestName: "Doppler Echocardiogram",
      confirmSensitivityPct: 96,
      confirmSpecificityPct: 98,
      confirmPosteriorPct: 96.8,
      outbreakSeconds: null
    },
    // --- DEPT 3: VIROLOGY LAB ---
    {
      id: "vir-1",
      code: "Case 3.1",
      departmentId: "virology",
      title: "Rapid Antigen Screening",
      conditionName: "Seasonal Respiratory Virus",
      clinicalNote: "4% community prevalence. Rapid swab has 85% sensitivity and 95% specificity.",
      population: 1e3,
      prevalenceLabel: "40 in 1,000 (4%)",
      prevalencePct: 4,
      sensitivityPct: 85,
      specificityPct: 95,
      expected: { sick: 40, healthy: 960, tp: 34, fn: 6, fp: 48, tn: 912 },
      posteriorPct: 41.5,
      confirmTestName: "Confirmatory Lab PCR",
      confirmSensitivityPct: 98,
      confirmSpecificityPct: 99,
      confirmPosteriorPct: 98.6,
      outbreakSeconds: null
    },
    {
      id: "vir-2",
      code: "Case 3.2",
      departmentId: "virology",
      title: "Rare Zoonotic Pathogen",
      conditionName: "Novel Fever Strain",
      clinicalNote: "0.5% prevalence (5 in 1,000). Field test has 100% sensitivity and 98% specificity (2% FP).",
      population: 1e3,
      prevalenceLabel: "5 in 1,000 (0.5%)",
      prevalencePct: 0.5,
      sensitivityPct: 100,
      specificityPct: 98,
      expected: { sick: 5, healthy: 995, tp: 5, fn: 0, fp: 20, tn: 975 },
      posteriorPct: 20,
      confirmTestName: "Genomic Sequencing Panel",
      confirmSensitivityPct: 98,
      confirmSpecificityPct: 99,
      confirmPosteriorPct: 96.1,
      outbreakSeconds: null
    },
    // --- DEPT 4: EMERGENCY OUTBREAK (TIMED) ---
    {
      id: "out-1",
      code: "Case 4.1",
      departmentId: "outbreak",
      title: "Ward-7 Outbreak Surge",
      conditionName: "Acute Ward Outbreak",
      clinicalNote: "Outbreak surge! Base rate jumped to 10%. Same 90% sens / 90% spec test \u2014 triage before time expires!",
      population: 1e3,
      prevalenceLabel: "100 in 1,000 (10%)",
      prevalencePct: 10,
      sensitivityPct: 90,
      specificityPct: 90,
      expected: { sick: 100, healthy: 900, tp: 90, fn: 10, fp: 90, tn: 810 },
      posteriorPct: 50,
      confirmTestName: "Emergency Rapid PCR",
      confirmSensitivityPct: 95,
      confirmSpecificityPct: 98,
      confirmPosteriorPct: 97.9,
      outbreakSeconds: 90
    },
    {
      id: "out-2",
      code: "Case 4.2",
      departmentId: "outbreak",
      title: "Harbor Containment Alert",
      conditionName: "High-Density Cluster",
      clinicalNote: "20% cluster prevalence! Rapid screen has 95% sensitivity and 85% specificity. Act fast!",
      population: 1e3,
      prevalenceLabel: "200 in 1,000 (20%)",
      prevalencePct: 20,
      sensitivityPct: 95,
      specificityPct: 85,
      expected: { sick: 200, healthy: 800, tp: 190, fn: 10, fp: 120, tn: 680 },
      posteriorPct: 61.3,
      confirmTestName: "Mobile Lab Verification",
      confirmSensitivityPct: 98,
      confirmSpecificityPct: 98,
      confirmPosteriorPct: 98.7,
      outbreakSeconds: 75
    }
  ];
  function getCaseById(id) {
    return CASES.find((c) => c.id === id) ?? CASES[0];
  }
  function getDepartmentById(id) {
    return DEPARTMENTS.find((d) => d.id === id) ?? DEPARTMENTS[0];
  }
  function getCasesForDepartment(deptId) {
    return CASES.filter((c) => c.departmentId === deptId);
  }

  // src/gridCanvas.ts
  var COLS = 40;
  var ROWS = 25;
  var TOTAL = COLS * ROWS;
  var COLORS = {
    bg: "#f7fbfc",
    gridDotBg: "#e2edf0",
    pending: "#b8cdd4",
    tpFill: "#e11d48",
    tpRing: "#f59e0b",
    fnFill: "#fb7185",
    fpFill: "#0d9488",
    fpRing: "#f59e0b",
    tnFill: "#94a3b8",
    clearedFill: "#cbd5e1",
    scanTeal: "#0d9488",
    outbreakPulse: "#f43f5e"
  };
  var CohortGridCanvas = class {
    canvas;
    ctx;
    slots = [];
    width = 640;
    height = 420;
    dpr = 1;
    activeCase = null;
    revealedCounts = {};
    treeComplete = false;
    highlight = "all";
    hoveredCohort = null;
    // Animation states
    elapsed = 0;
    titleDemoMode = true;
    outbreakUrgency = 0;
    // 0 = normal, 0..1 = outbreak active/urgent
    scanLinePos = -1;
    // 0..1 during scan sweep
    zoomProgress = 0;
    // 0 = full 1,000 grid, 1 = zoomed positive cohort
    zoomTarget = 0;
    confirmPhase = "none";
    confirmTimer = 0;
    confirmCallback = null;
    pulseRing = 0;
    onInspect;
    resizeObserver = null;
    constructor(canvas, onInspect) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2D canvas context unavailable");
      this.ctx = ctx;
      this.onInspect = onInspect;
      for (let i = 0; i < TOTAL; i++) {
        this.slots.push({
          index: i,
          col: i % COLS,
          row: Math.floor(i / COLS),
          cohort: "pending",
          confirmCleared: false
        });
      }
      this.bindPointerEvents();
      this.setupResize();
    }
    setupResize() {
      const updateSize = () => {
        const parent = this.canvas.parentElement;
        if (!parent) return;
        const rect = parent.getBoundingClientRect();
        const w = Math.max(260, Math.floor(rect.width));
        const h = Math.max(190, Math.floor(rect.height));
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.width = w;
        this.height = h;
        this.canvas.width = Math.floor(w * this.dpr);
        this.canvas.height = Math.floor(h * this.dpr);
        this.canvas.style.width = `${w}px`;
        this.canvas.style.height = `${h}px`;
        this.render();
      };
      updateSize();
      if (typeof ResizeObserver !== "undefined" && this.canvas.parentElement) {
        this.resizeObserver = new ResizeObserver(() => updateSize());
        this.resizeObserver.observe(this.canvas.parentElement);
      }
      window.addEventListener("resize", updateSize);
    }
    bindPointerEvents() {
      const pickAt = (clientX, clientY) => {
        if (this.zoomProgress > 0.5 || this.titleDemoMode) return null;
        const rect = this.canvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        const layout = this.getGridLayout();
        const col = Math.floor((x - layout.offsetX) / layout.cellW);
        const row = Math.floor((y - layout.offsetY) / layout.cellH);
        if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
        const idx = row * COLS + col;
        return this.slots[idx]?.cohort ?? null;
      };
      const emitInspect = (cohort) => {
        this.hoveredCohort = cohort;
        if (!this.onInspect) return;
        if (!cohort || cohort === "pending" || !this.activeCase) {
          this.onInspect(null);
          return;
        }
        const exp = this.activeCase.expected;
        const map = {
          tp: {
            cohort: "tp",
            label: "True Positive (Sick & Test +)",
            detail: `${exp.tp} of ${exp.sick} sick people correctly flagged positive`,
            count: exp.tp
          },
          fn: {
            cohort: "fn",
            label: "False Negative (Sick & Test \u2212)",
            detail: `${exp.fn} of ${exp.sick} sick people missed by the screen`,
            count: exp.fn
          },
          fp: {
            cohort: "fp",
            label: "False Positive (Healthy & Test +)",
            detail: `${exp.fp} of ${exp.healthy} healthy people falsely flagged positive`,
            count: exp.fp
          },
          tn: {
            cohort: "tn",
            label: "True Negative (Healthy & Test \u2212)",
            detail: `${exp.tn} of ${exp.healthy} healthy people correctly cleared`,
            count: exp.tn
          }
        };
        this.onInspect(map[cohort]);
      };
      this.canvas.addEventListener("pointermove", (e) => {
        emitInspect(pickAt(e.clientX, e.clientY));
      });
      this.canvas.addEventListener("pointerleave", () => {
        emitInspect(null);
      });
      this.canvas.addEventListener("pointerdown", (e) => {
        const c = pickAt(e.clientX, e.clientY);
        emitInspect(c);
      });
    }
    setTitleDemo(active) {
      this.titleDemoMode = active;
      if (active) {
        this.zoomProgress = 0;
        this.zoomTarget = 0;
        this.confirmPhase = "none";
        this.applyDemoDistribution();
      }
    }
    applyDemoDistribution() {
      for (let i = 0; i < TOTAL; i++) {
        let cohort = "tn";
        if (i < 2) cohort = "tp";
        else if (i < 12) cohort = "fp";
        this.slots[i].cohort = cohort;
        this.slots[i].confirmCleared = false;
      }
    }
    setCase(c) {
      this.activeCase = c;
      this.titleDemoMode = false;
      this.treeComplete = false;
      this.revealedCounts = {};
      this.highlight = "all";
      this.zoomProgress = 0;
      this.zoomTarget = 0;
      this.confirmPhase = "none";
      this.confirmTimer = 0;
      this.confirmCallback = null;
      this.scanLinePos = -1;
      this.outbreakUrgency = c.outbreakSeconds ? 0.45 : 0;
      this.rebuildSlots();
    }
    setPreviewValues(vals, complete) {
      this.revealedCounts = { ...vals };
      this.treeComplete = complete;
      this.rebuildSlots();
    }
    setHighlight(group) {
      this.highlight = group;
    }
    setOutbreakUrgency(level) {
      this.outbreakUrgency = Math.max(0, Math.min(1, level));
    }
    triggerScanWave() {
      this.scanLinePos = 0;
    }
    startConfirmatoryAnimation(onComplete) {
      this.confirmPhase = "zooming";
      this.confirmTimer = 0;
      this.zoomTarget = 1;
      this.scanLinePos = 0;
      this.confirmCallback = onComplete;
      if (this.activeCase) {
        const fpSlots = this.slots.filter((s) => s.cohort === "fp");
        const spec = this.activeCase.confirmSpecificityPct / 100;
        const remainingFp = Math.max(0, Math.round(fpSlots.length * (1 - spec)));
        fpSlots.forEach((slot, idx) => {
          slot.confirmCleared = idx >= remainingFp;
        });
      }
    }
    rebuildSlots() {
      if (!this.activeCase) return;
      const tp = Math.max(0, Math.min(TOTAL, Math.round(this.revealedCounts.tp ?? 0)));
      const fn = Math.max(0, Math.min(TOTAL - tp, Math.round(this.revealedCounts.fn ?? 0)));
      const fp = Math.max(0, Math.min(TOTAL - tp - fn, Math.round(this.revealedCounts.fp ?? 0)));
      const tn = Math.max(0, Math.min(TOTAL - tp - fn - fp, Math.round(this.revealedCounts.tn ?? 0)));
      const hasLeaf = tp + fn + fp + tn > 0;
      const sickOnly = !hasLeaf ? Math.max(0, Math.min(TOTAL, Math.round(this.revealedCounts.sick ?? 0))) : 0;
      const healthyOnly = !hasLeaf ? Math.max(0, Math.min(TOTAL - sickOnly, Math.round(this.revealedCounts.healthy ?? 0))) : 0;
      for (let i = 0; i < TOTAL; i++) {
        let cohort = "pending";
        if (hasLeaf) {
          if (i < tp) cohort = "tp";
          else if (i < tp + fp) cohort = "fp";
          else if (i < tp + fp + fn) cohort = "fn";
          else if (i < tp + fp + fn + tn) cohort = "tn";
          else cohort = "pending";
        } else if (sickOnly > 0 || healthyOnly > 0) {
          if (i < sickOnly) cohort = "fn";
          else if (i < sickOnly + healthyOnly) cohort = "tn";
          else cohort = "pending";
        }
        this.slots[i].cohort = cohort;
        this.slots[i].confirmCleared = false;
      }
    }
    step(dt) {
      this.elapsed += dt;
      if (this.scanLinePos >= 0) {
        this.scanLinePos += dt * 1.45;
        if (this.scanLinePos > 1.15) {
          this.scanLinePos = -1;
        }
      }
      if (this.outbreakUrgency > 0) {
        const speed = 0.7 + this.outbreakUrgency * 0.9;
        this.pulseRing = (this.pulseRing + dt * speed) % 1;
      }
      if (this.confirmPhase === "zooming") {
        this.confirmTimer += dt;
        this.zoomProgress = Math.min(1, this.zoomProgress + dt * 2.1);
        if (this.zoomProgress >= 1) {
          this.confirmPhase = "scanning";
          this.confirmTimer = 0;
          this.scanLinePos = 0;
        }
      } else if (this.confirmPhase === "scanning") {
        this.confirmTimer += dt;
        if (this.confirmTimer >= 0.85) {
          this.confirmPhase = "done";
          const cb = this.confirmCallback;
          this.confirmCallback = null;
          if (cb) cb();
        }
      } else {
        this.zoomProgress += (this.zoomTarget - this.zoomProgress) * Math.min(1, dt * 8);
      }
    }
    getGridLayout() {
      const padX = 14;
      const padY = 14;
      const availW = Math.max(100, this.width - padX * 2);
      const availH = Math.max(100, this.height - padY * 2);
      const cellW = availW / COLS;
      const cellH = availH / ROWS;
      return {
        offsetX: padX,
        offsetY: padY,
        cellW,
        cellH
      };
    }
    isCohortHighlighted(cohort) {
      if (this.hoveredCohort && this.hoveredCohort !== "pending") {
        return cohort === this.hoveredCohort;
      }
      switch (this.highlight) {
        case "all":
          return true;
        case "sick":
          return cohort === "tp" || cohort === "fn";
        case "healthy":
          return cohort === "fp" || cohort === "tn";
        case "positives":
          return cohort === "tp" || cohort === "fp";
        default:
          return cohort === this.highlight;
      }
    }
    render() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.strokeStyle = "rgba(15, 41, 55, 0.045)";
      ctx.lineWidth = 1;
      const step = 32;
      for (let x = step; x < this.width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, this.height);
        ctx.stroke();
      }
      for (let y = step; y < this.height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
        ctx.stroke();
      }
      if (this.outbreakUrgency > 0 && !this.titleDemoMode) {
        const cx = this.width * 0.5;
        const cy = this.height * 0.5;
        const maxR = Math.hypot(cx, cy);
        const r = this.pulseRing * maxR;
        const alpha = (1 - this.pulseRing) * (0.14 + this.outbreakUrgency * 0.14);
        const grad = ctx.createRadialGradient(cx, cy, Math.max(1, r - 34), cx, cy, r + 6);
        grad.addColorStop(0, "rgba(244, 63, 94, 0)");
        grad.addColorStop(0.7, `rgba(244, 63, 94, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, "rgba(244, 63, 94, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
      }
      if (this.zoomProgress < 0.99) {
        ctx.save();
        if (this.zoomProgress > 0.01) {
          ctx.globalAlpha = Math.max(0, 1 - this.zoomProgress * 1.4);
        }
        this.renderFullMatrix(ctx);
        ctx.restore();
      }
      if (this.zoomProgress > 0.05) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.zoomProgress * 1.25);
        this.renderPositiveCohortZoom(ctx);
        ctx.restore();
      }
      if (this.scanLinePos >= 0 && this.scanLinePos <= 1.05) {
        const sy = this.scanLinePos * this.height;
        const grad = ctx.createLinearGradient(0, sy - 24, 0, sy + 6);
        grad.addColorStop(0, "rgba(13, 148, 136, 0)");
        grad.addColorStop(0.8, "rgba(13, 148, 136, 0.28)");
        grad.addColorStop(1, "rgba(13, 148, 136, 0.75)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, sy - 24, this.width, 30);
      }
      ctx.restore();
    }
    renderFullMatrix(ctx) {
      const { offsetX, offsetY, cellW, cellH } = this.getGridLayout();
      const iconSize = Math.min(cellW, cellH) * 0.76;
      for (let i = 0; i < TOTAL; i++) {
        const slot = this.slots[i];
        const cx = offsetX + (slot.col + 0.5) * cellW;
        const cy = offsetY + (slot.row + 0.5) * cellH;
        let alpha = 1;
        let scale = 1;
        if (this.titleDemoMode) {
          const wave = Math.sin(this.elapsed * 2.2 - slot.col * 0.16 - slot.row * 0.14);
          scale = 0.92 + wave * 0.08;
          if (slot.cohort === "tp" || slot.cohort === "fp") {
            scale = 1.15 + Math.sin(this.elapsed * 4) * 0.08;
          }
        } else {
          const active = this.isCohortHighlighted(slot.cohort);
          alpha = active ? 1 : 0.16;
          if (active && (this.highlight !== "all" || this.hoveredCohort)) {
            scale = 1.14;
          }
        }
        this.drawPersonIcon(ctx, cx, cy, iconSize * scale, slot.cohort, alpha, false);
      }
    }
    renderPositiveCohortZoom(ctx) {
      if (!this.activeCase) return;
      const positives = this.slots.filter((s) => s.cohort === "tp" || s.cohort === "fp");
      const count = positives.length;
      if (count === 0) return;
      const topBand = 38;
      ctx.fillStyle = "rgba(15, 41, 55, 0.9)";
      ctx.font = '700 13px "Chakra Petch", sans-serif';
      ctx.textAlign = "left";
      const tpCount = positives.filter((p) => p.cohort === "tp").length;
      const fpCount = positives.length - tpCount;
      const label = this.confirmPhase === "done" ? `CONFIRMATORY RESULT: ${tpCount} True Positives locked in \u2022 False Positives cleared` : `ZOOMED POSITIVE COHORT (${count} people: ${tpCount} Sick + ${fpCount} Healthy False Positives)`;
      ctx.fillText(label, 16, 24);
      const padX = 20;
      const padY = topBand + 8;
      const availW = Math.max(120, this.width - padX * 2);
      const availH = Math.max(100, this.height - padY - 16);
      const aspect = availW / availH;
      let cols = Math.max(2, Math.ceil(Math.sqrt(count * aspect)));
      let rows = Math.max(1, Math.ceil(count / cols));
      while ((cols - 1) * rows >= count && cols > 2) cols--;
      const cellW = availW / cols;
      const cellH = availH / rows;
      const iconSize = Math.min(cellW, cellH, 54) * 0.72;
      positives.forEach((slot, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        const cx = padX + (c + 0.5) * cellW;
        const cy = padY + (r + 0.5) * cellH;
        const cleared = this.confirmPhase === "done" && slot.confirmCleared;
        const scanningCleared = this.confirmPhase === "scanning" && slot.confirmCleared && this.scanLinePos * this.height > cy;
        const isCleared = cleared || scanningCleared;
        const alpha = isCleared ? 0.28 : 1;
        const pop = !isCleared && this.confirmPhase === "done" && slot.cohort === "tp" ? 1.12 + Math.sin(this.elapsed * 5) * 0.04 : 1;
        this.drawPersonIcon(ctx, cx, cy, iconSize * pop, slot.cohort, alpha, isCleared);
        if (isCleared && iconSize >= 14) {
          ctx.save();
          ctx.strokeStyle = "#0d9488";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx - iconSize * 0.25, cy);
          ctx.lineTo(cx - iconSize * 0.05, cy + iconSize * 0.22);
          ctx.lineTo(cx + iconSize * 0.28, cy - iconSize * 0.22);
          ctx.stroke();
          ctx.restore();
        }
      });
    }
    drawPersonIcon(ctx, cx, cy, size, cohort, alpha, cleared) {
      ctx.save();
      ctx.globalAlpha = alpha;
      const hasPositiveRing = !cleared && (cohort === "tp" || cohort === "fp");
      let fill = COLORS.pending;
      if (cleared) {
        fill = COLORS.clearedFill;
      } else if (cohort === "tp") {
        fill = COLORS.tpFill;
      } else if (cohort === "fn") {
        fill = COLORS.fnFill;
      } else if (cohort === "fp") {
        fill = COLORS.fpFill;
      } else if (cohort === "tn") {
        fill = COLORS.tnFill;
      }
      if (hasPositiveRing) {
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.58, 0, Math.PI * 2);
        ctx.fillStyle = cohort === "tp" ? "rgba(245, 158, 11, 0.22)" : "rgba(245, 158, 11, 0.16)";
        ctx.fill();
        ctx.strokeStyle = COLORS.tpRing;
        ctx.lineWidth = Math.max(1.2, size * 0.13);
        ctx.stroke();
      }
      const headR = Math.max(1.4, size * 0.2);
      const headY = cy - size * 0.2;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(cx, headY, headR, 0, Math.PI * 2);
      ctx.fill();
      const bodyW = Math.max(2.6, size * 0.46);
      const bodyH = Math.max(2.6, size * 0.36);
      const bodyTop = cy + size * 0.03;
      ctx.beginPath();
      ctx.roundRect(cx - bodyW * 0.5, bodyTop, bodyW, bodyH, [bodyW * 0.45, bodyW * 0.45, 2, 2]);
      ctx.fill();
      if (!cleared && cohort === "fn" && size >= 8) {
        ctx.strokeStyle = "rgba(225, 29, 72, 0.55)";
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.54, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    dispose() {
      this.resizeObserver?.disconnect();
    }
  };

  // src/storage.ts
  var SAVE_KEY = "base_rate_clinic_progress_v1";
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    totalStars: 0,
    bestScore: 0,
    caseStars: {},
    lastCaseId: "gen-1"
  };
  async function loadClinicSave() {
    const raw = await loadState(SAVE_KEY, null);
    if (!raw || typeof raw !== "object") {
      return { ...DEFAULT_SAVE, caseStars: {} };
    }
    const validCaseIds = new Set(CASES.map((c) => c.id));
    const cleanCaseStars = {};
    if (raw.caseStars && typeof raw.caseStars === "object") {
      for (const [k, v] of Object.entries(raw.caseStars)) {
        if (validCaseIds.has(k) && typeof v === "number" && Number.isFinite(v)) {
          cleanCaseStars[k] = Math.max(0, Math.min(3, Math.round(v)));
        }
      }
    }
    const computedStars = Object.values(cleanCaseStars).reduce((acc, n) => acc + n, 0);
    const lastCaseId = typeof raw.lastCaseId === "string" && validCaseIds.has(raw.lastCaseId) ? raw.lastCaseId : DEFAULT_SAVE.lastCaseId;
    return {
      schemaVersion: 1,
      totalStars: computedStars,
      bestScore: typeof raw.bestScore === "number" && Number.isFinite(raw.bestScore) ? Math.max(0, Math.round(raw.bestScore)) : 0,
      caseStars: cleanCaseStars,
      lastCaseId
    };
  }
  async function persistClinicSave(data) {
    try {
      await saveState(SAVE_KEY, data);
    } catch {
    }
  }
  function attachClinicAutoSave(getSnapshot) {
    return registerAutoSave(
      () => ({ [SAVE_KEY]: getSnapshot() }),
      { intervalMs: 12e3 }
    );
  }

  // src/main.ts
  var TREE_FIELDS = ["sick", "healthy", "tp", "fn", "fp", "tn"];
  var BaseRateClinicApp = class {
    audio = new ClinicAudio();
    grid;
    save = { ...DEFAULT_SAVE, caseStars: {} };
    screen = "title";
    phase = "tree";
    activeCase = CASES[0];
    score = 0;
    lives = 3;
    mistakes = 0;
    hintsUsed = 0;
    highlight = "all";
    timeRemaining = null;
    outbreakPulseAccum = 0;
    paused = false;
    rafId = 0;
    lastTs = 0;
    gamepadCooldown = 0;
    // DOM elements
    elDeptLabel = document.getElementById("hud-dept-label");
    elCaseName = document.getElementById("hud-case-name");
    elStars = document.getElementById("hud-stars");
    elScore = document.getElementById("hud-score");
    elTimerPill = document.getElementById("hud-timer-pill");
    elTimerVal = document.getElementById("hud-timer-value");
    elMuteIcon = document.getElementById("mute-icon");
    elMatrixTitle = document.getElementById("matrix-title");
    elPhaseBadge = document.getElementById("matrix-phase-badge");
    elCallout = document.getElementById("grid-callout");
    elLegTp = document.getElementById("leg-tp");
    elLegFp = document.getElementById("leg-fp");
    elLegFn = document.getElementById("leg-fn");
    elLegTn = document.getElementById("leg-tn");
    elBriefPrev = document.getElementById("brief-prevalence");
    elBriefSens = document.getElementById("brief-sensitivity");
    elBriefSpec = document.getElementById("brief-specificity");
    elRateSick = document.getElementById("rate-sick");
    elRateHealthy = document.getElementById("rate-healthy");
    elTreeSection = document.getElementById("tree-section");
    elTreeActionBar = document.getElementById("tree-action-bar");
    elPosteriorSection = document.getElementById("posterior-section");
    elConfirmSection = document.getElementById("confirm-section");
    elPostTp = document.getElementById("post-tp-num");
    elPostFp = document.getElementById("post-fp-num");
    elPostTot = document.getElementById("post-tot-num");
    elInputPost = document.getElementById("input-posterior");
    elFirstPostVal = document.getElementById("first-post-val");
    elConfirmSpecVal = document.getElementById("confirm-spec-val");
    elCertaintyPct = document.getElementById("certainty-pct");
    elCertaintyFill = document.getElementById("certainty-fill");
    elBtnRunConfirm = document.getElementById("btn-run-confirm");
    elBtnNextCase = document.getElementById("btn-next-case");
    elFeedbackBanner = document.getElementById("feedback-banner");
    elFeedbackIcon = document.getElementById("feedback-icon");
    elFeedbackText = document.getElementById("feedback-text");
    elTitleOverlay = document.getElementById("title-overlay");
    elTitleContinueNote = document.getElementById("title-continue-note");
    elDeptModal = document.getElementById("dept-modal");
    elDeptGrid = document.getElementById("dept-grid");
    elSummaryOverlay = document.getElementById("summary-overlay");
    treeInputs;
    treeNodes;
    constructor() {
      const canvas = document.getElementById("grid-canvas");
      this.grid = new CohortGridCanvas(canvas, (info) => this.handleGridInspect(info));
      this.treeInputs = {
        sick: document.getElementById("input-sick"),
        healthy: document.getElementById("input-healthy"),
        tp: document.getElementById("input-tp"),
        fn: document.getElementById("input-fn"),
        fp: document.getElementById("input-fp"),
        tn: document.getElementById("input-tn")
      };
      this.treeNodes = {
        sick: document.getElementById("node-sick"),
        healthy: document.getElementById("node-healthy"),
        tp: document.getElementById("node-tp"),
        fn: document.getElementById("node-fn"),
        fp: document.getElementById("node-fp"),
        tn: document.getElementById("node-tn")
      };
      this.bindUI();
      this.registerWindowHandle();
      this.initAsync();
      this.startLoop();
    }
    async initAsync() {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready.catch(() => {
        });
      }
      this.save = await loadClinicSave();
      this.elStars.textContent = String(this.save.totalStars);
      if (this.save.totalStars > 0) {
        this.elTitleContinueNote.textContent = `Saved Progress: ${this.save.totalStars} \u2605 Public Trust \u2022 Best Score ${this.save.bestScore}`;
        this.elTitleContinueNote.classList.remove("hidden");
      }
      attachClinicAutoSave(() => this.save);
      this.updateMuteUI();
      this.grid.setTitleDemo(true);
      this.grid.render();
    }
    bindUI() {
      const startBtn = document.getElementById("btn-start");
      startBtn.addEventListener("click", () => this.startGame());
      document.getElementById("btn-mute").addEventListener("click", () => {
        this.audio.toggleMute();
        this.updateMuteUI();
      });
      document.getElementById("btn-departments").addEventListener("click", () => {
        this.audio.play("click", 0.55);
        this.openDeptModal();
      });
      document.getElementById("btn-close-dept").addEventListener("click", () => {
        this.audio.play("click", 0.5);
        this.elDeptModal.classList.add("hidden");
      });
      document.querySelectorAll(".step-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (this.phase !== "tree") return;
          const field = btn.dataset.field;
          const delta = Number(btn.dataset.delta || "0");
          const input = this.treeInputs[field];
          const current = input.value === "" ? 0 : Number(input.value);
          const next = Math.max(0, Math.min(1e3, current + delta));
          input.value = String(next);
          this.audio.play("click", 0.45);
          this.syncTreePreview();
        });
      });
      for (const field of TREE_FIELDS) {
        const input = this.treeInputs[field];
        input.addEventListener("input", () => {
          this.treeNodes[field].classList.remove("wrong");
          this.syncTreePreview();
        });
        input.addEventListener("focus", () => {
          this.setHighlight(field);
        });
        input.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            this.verifyTree();
          }
        });
      }
      document.querySelectorAll("[data-group]").forEach((el) => {
        const grp = el.dataset.group;
        el.addEventListener("pointerenter", () => {
          if (this.screen === "playing") this.setHighlight(grp);
        });
        el.addEventListener("pointerleave", () => {
          if (this.screen === "playing") this.setHighlight("all");
        });
        el.addEventListener("click", () => {
          if (this.screen !== "playing") return;
          const next = this.highlight === grp ? "all" : grp;
          this.setHighlight(next);
        });
      });
      document.getElementById("btn-verify-tree").addEventListener("click", () => this.verifyTree());
      document.getElementById("btn-hint").addEventListener("click", () => this.giveHint());
      document.getElementById("btn-verify-posterior").addEventListener("click", () => this.verifyPosterior());
      this.elInputPost.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this.verifyPosterior();
        }
      });
      this.elBtnRunConfirm.addEventListener("click", () => this.runConfirmatoryTest());
      this.elBtnNextCase.addEventListener("click", () => this.openSummaryOrNext());
      document.getElementById("btn-summary-retry").addEventListener("click", () => {
        this.audio.play("click", 0.55);
        this.elSummaryOverlay.classList.add("hidden");
        this.loadCase(this.activeCase.id);
      });
      document.getElementById("btn-summary-next").addEventListener("click", () => {
        this.audio.play("click", 0.55);
        this.elSummaryOverlay.classList.add("hidden");
        this.advanceToNextCase();
      });
      window.addEventListener("keydown", (e) => {
        if (e.key.toLowerCase() === "m" && document.activeElement?.tagName !== "INPUT") {
          this.audio.toggleMute();
          this.updateMuteUI();
        } else if (e.key === "Escape") {
          this.elDeptModal.classList.add("hidden");
        }
      });
    }
    startGame() {
      this.audio.unlockAndStartBgm();
      this.audio.play("branch_ok", 0.65);
      document.getElementById("app")?.classList.remove("is-title");
      this.elTitleOverlay.classList.add("hidden");
      this.screen = "playing";
      this.loadCase(this.save.lastCaseId || CASES[0].id);
    }
    loadCase(caseId) {
      const c = getCaseById(caseId);
      const dept = getDepartmentById(c.departmentId);
      this.activeCase = c;
      this.screen = "playing";
      this.phase = "tree";
      this.mistakes = 0;
      this.hintsUsed = 0;
      this.highlight = "all";
      this.timeRemaining = c.outbreakSeconds;
      this.outbreakPulseAccum = 0;
      this.elDeptLabel.textContent = dept.name;
      this.elCaseName.textContent = `${c.code}: ${c.title}`;
      this.elStars.textContent = String(this.save.totalStars);
      this.elScore.textContent = String(this.score);
      const fpPct = Math.round((100 - c.specificityPct) * 10) / 10;
      this.elBriefPrev.textContent = c.prevalenceLabel;
      this.elBriefSens.textContent = `${c.sensitivityPct}%`;
      this.elBriefSpec.textContent = `${c.specificityPct}% (${fpPct}% FP)`;
      this.elRateSick.textContent = `${c.prevalencePct}%`;
      this.elRateHealthy.textContent = `${(100 - c.prevalencePct).toFixed(c.prevalencePct < 1 ? 1 : 0)}%`;
      this.elMatrixTitle.textContent = "1,000-Person Cohort Grid";
      this.elPhaseBadge.textContent = "STEP 1: FREQUENCY TREE";
      if (c.outbreakSeconds !== null) {
        this.elTimerPill.classList.remove("hidden");
        this.elTimerPill.classList.remove("urgent");
        this.updateTimerDisplay();
      } else {
        this.elTimerPill.classList.add("hidden");
      }
      for (const f of TREE_FIELDS) {
        this.treeInputs[f].value = "";
        this.treeInputs[f].disabled = false;
        this.treeNodes[f].classList.remove("correct", "wrong");
      }
      this.elInputPost.value = "";
      this.elTreeSection.classList.remove("hidden");
      this.elPosteriorSection.classList.add("hidden");
      this.elConfirmSection.classList.add("hidden");
      this.elBtnRunConfirm.classList.remove("hidden");
      this.elBtnRunConfirm.disabled = false;
      this.elBtnNextCase.classList.add("hidden");
      this.elSummaryOverlay.classList.add("hidden");
      this.updateLegendCounts(null);
      this.grid.setCase(c);
      this.grid.render();
      this.setFeedback("info", "i", `${c.clinicalNote} Fill the 1,000-person tree branches to map the grid.`);
      this.save.lastCaseId = c.id;
      persistClinicSave(this.save);
    }
    syncTreePreview() {
      const vals = {};
      for (const f of TREE_FIELDS) {
        const raw = this.treeInputs[f].value.trim();
        if (raw !== "" && Number.isFinite(Number(raw))) {
          vals[f] = Math.max(0, Math.min(1e3, Math.round(Number(raw))));
        }
      }
      this.grid.setPreviewValues(vals, false);
      this.updateLegendCounts(vals);
    }
    updateLegendCounts(vals) {
      this.elLegTp.textContent = vals?.tp !== void 0 ? String(vals.tp) : "?";
      this.elLegFp.textContent = vals?.fp !== void 0 ? String(vals.fp) : "?";
      this.elLegFn.textContent = vals?.fn !== void 0 ? String(vals.fn) : "?";
      this.elLegTn.textContent = vals?.tn !== void 0 ? String(vals.tn) : "?";
    }
    setHighlight(group) {
      this.highlight = group;
      this.grid.setHighlight(group);
      document.querySelectorAll(".legend-chip").forEach((chip) => {
        chip.classList.toggle("active", chip.dataset.group === group);
      });
    }
    handleGridInspect(info) {
      if (!info) {
        this.elCallout.classList.add("hidden");
        return;
      }
      this.elCallout.innerHTML = `<strong>${info.label}</strong> \u2014 ${info.detail}`;
      this.elCallout.classList.remove("hidden");
    }
    autoFillTree() {
      const exp = this.activeCase.expected;
      for (const f of TREE_FIELDS) {
        this.treeInputs[f].value = String(exp[f]);
      }
      this.syncTreePreview();
    }
    giveHint() {
      this.audio.play("click", 0.6);
      this.hintsUsed++;
      const c = this.activeCase;
      const exp = c.expected;
      const fpPct = Math.round((100 - c.specificityPct) * 10) / 10;
      if (this.phase === "tree") {
        if (Number(this.treeInputs.sick.value) !== exp.sick) {
          this.setFeedback("warn", "?", `Hint: ${c.prevalencePct}% of 1,000 people = ${exp.sick} Sick, leaving ${exp.healthy} Healthy.`);
          this.treeInputs.sick.focus();
        } else if (Number(this.treeInputs.healthy.value) !== exp.healthy) {
          this.setFeedback("warn", "?", `Hint: Healthy = 1,000 \u2212 ${exp.sick} Sick = ${exp.healthy} Healthy.`);
          this.treeInputs.healthy.focus();
        } else if (Number(this.treeInputs.tp.value) !== exp.tp || Number(this.treeInputs.fn.value) !== exp.fn) {
          this.setFeedback("warn", "?", `Hint: Sensitivity is ${c.sensitivityPct}%, so ${c.sensitivityPct}% of ${exp.sick} Sick = ${exp.tp} True Positives and ${exp.fn} False Negatives.`);
          this.treeInputs.tp.focus();
        } else {
          this.setFeedback("warn", "?", `Hint: False-positive rate is ${fpPct}%. ${fpPct}% of ${exp.healthy} Healthy \u2248 ${exp.fp} False Positives, leaving ${exp.tn} True Negatives.`);
          this.treeInputs.fp.focus();
        }
      }
    }
    verifyTree() {
      if (this.phase !== "tree") return;
      const exp = this.activeCase.expected;
      let allRight = true;
      const wrongFields = [];
      for (const f of TREE_FIELDS) {
        const raw = this.treeInputs[f].value.trim();
        const val = raw === "" ? NaN : Math.round(Number(raw));
        const exactMatch = val === exp[f];
        if (exactMatch) {
          this.treeNodes[f].classList.remove("wrong");
          this.treeNodes[f].classList.add("correct");
        } else {
          this.treeNodes[f].classList.remove("correct");
          this.treeNodes[f].classList.add("wrong");
          allRight = false;
          wrongFields.push(f);
        }
      }
      if (!allRight) {
        this.mistakes++;
        this.audio.play("branch_err", 0.7);
        const first = wrongFields[0];
        const msg = first === "sick" || first === "healthy" ? `Check the first split: ${this.activeCase.prevalenceLabel} out of 1,000 people gives Sick and Healthy counts summing to 1,000.` : first === "tp" || first === "fn" ? `Check the Sick branch: apply ${this.activeCase.sensitivityPct}% sensitivity to the ${exp.sick} sick people.` : `Check the Healthy branch: ${100 - this.activeCase.specificityPct}% of ${exp.healthy} healthy people test False Positive (round to nearest whole person).`;
        this.setFeedback("error", "!", msg);
        return;
      }
      this.audio.play("branch_ok", 0.75);
      this.grid.setPreviewValues(exp, true);
      this.grid.triggerScanWave();
      this.updateLegendCounts(exp);
      for (const f of TREE_FIELDS) {
        this.treeInputs[f].disabled = true;
      }
      this.phase = "posterior";
      this.elPhaseBadge.textContent = "STEP 2: BAYES POSTERIOR";
      this.elPostTp.textContent = String(exp.tp);
      this.elPostFp.textContent = String(exp.fp);
      this.elPostTot.textContent = String(exp.tp + exp.fp);
      this.elPosteriorSection.classList.remove("hidden");
      this.setHighlight("positives");
      this.elInputPost.focus();
      this.setFeedback(
        "success",
        "\u2713",
        `Frequency tree locked! Highlighted on the grid: ${exp.tp} True Positives vs. ${exp.fp} False Positives. Now compute P(Sick | Test +).`
      );
    }
    parsePosteriorInput(raw) {
      const clean = raw.trim().replace(/%/g, "").replace(/\s+/g, "");
      if (!clean) return null;
      if (clean.includes("/")) {
        const [numStr, denStr] = clean.split("/");
        const num = Number(numStr);
        const den = Number(denStr);
        if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
          return num / den * 100;
        }
        return null;
      }
      const n = Number(clean);
      if (!Number.isFinite(n)) return null;
      if (n > 0 && n <= 1 && this.activeCase.posteriorPct > 1.5 && !raw.includes("%")) {
        return n * 100;
      }
      return n;
    }
    verifyPosterior() {
      if (this.phase !== "posterior") return;
      const val = this.parsePosteriorInput(this.elInputPost.value);
      const exp = this.activeCase.expected;
      const target = this.activeCase.posteriorPct;
      if (val === null) {
        this.audio.play("branch_err", 0.65);
        this.setFeedback("warn", "!", "Enter a percentage (like 16.7%) or fraction (like 2/12).");
        return;
      }
      if (Math.abs(val - target) <= 0.65) {
        this.audio.play("branch_ok", 0.8);
        this.phase = "confirm";
        this.elPhaseBadge.textContent = "STEP 3: CONFIRMATORY TEST";
        this.elPosteriorSection.classList.add("hidden");
        this.elConfirmSection.classList.remove("hidden");
        this.elFirstPostVal.textContent = `${target.toFixed(1)}%`;
        this.elConfirmSpecVal.textContent = `${this.activeCase.confirmSensitivityPct}% Sens / ${this.activeCase.confirmSpecificityPct}% Spec`;
        this.elCertaintyPct.textContent = `${target.toFixed(1)}%`;
        this.elCertaintyFill.style.width = `${Math.max(4, Math.min(100, target))}%`;
        this.setFeedback(
          "success",
          "\u2713",
          `Spot on! Only ${target.toFixed(1)}% of first-screen positives are actually sick (${exp.tp} of ${exp.tp + exp.fp}). Run the ${this.activeCase.confirmTestName} to watch certainty jump!`
        );
        return;
      }
      this.mistakes++;
      this.audio.play("branch_err", 0.7);
      if (val >= this.activeCase.specificityPct - 2 || val >= this.activeCase.sensitivityPct - 2) {
        this.setFeedback(
          "warn",
          "!",
          `Base-Rate Neglect alert! ${val.toFixed(0)}% is the test's lab accuracy, NOT P(Sick | +). Divide the ${exp.tp} True Positives by all ${exp.tp + exp.fp} positive tests (${exp.tp} \xF7 ${exp.tp + exp.fp}).`
        );
      } else {
        this.setFeedback(
          "error",
          "!",
          `Not quite (${val.toFixed(1)}%). Divide True Positives (${exp.tp}) by Total Positives (${exp.tp} + ${exp.fp} = ${exp.tp + exp.fp}), then multiply by 100.`
        );
      }
    }
    runConfirmatoryTest() {
      if (this.phase !== "confirm") return;
      this.elBtnRunConfirm.disabled = true;
      this.audio.play("scan_whoosh", 0.8);
      this.elMatrixTitle.textContent = `Confirmatory Cohort Scan (${this.activeCase.confirmTestName})`;
      this.grid.startConfirmatoryAnimation(() => {
        this.phase = "confirmed";
        this.audio.play("confirm_jump", 0.85);
        const jumped = this.activeCase.confirmPosteriorPct;
        this.elCertaintyPct.textContent = `${jumped.toFixed(1)}%`;
        this.elCertaintyFill.style.width = `${Math.min(100, jumped)}%`;
        this.elPhaseBadge.textContent = "DIAGNOSIS CONFIRMED";
        this.elBtnRunConfirm.classList.add("hidden");
        this.elBtnNextCase.classList.remove("hidden");
        this.awardCaseCompletion();
        this.setFeedback(
          "success",
          "\u2605",
          `Certainty jumped from ${this.activeCase.posteriorPct.toFixed(1)}% \u2192 ${jumped.toFixed(1)}%! Filtering out false positives on the positive cohort makes the 2nd test decisive.`
        );
      });
    }
    awardCaseCompletion() {
      const c = this.activeCase;
      let stars = 3;
      if (this.mistakes >= 2 || this.hintsUsed >= 2) stars = 2;
      if (this.mistakes >= 4 || this.hintsUsed >= 3) stars = 1;
      if (c.outbreakSeconds !== null && this.timeRemaining !== null && this.timeRemaining < 15) {
        stars = Math.min(stars, 2);
      }
      const timeBonus = c.outbreakSeconds && this.timeRemaining ? Math.round(this.timeRemaining * 4) : 0;
      const earnedScore = Math.max(150, 350 + stars * 100 + timeBonus - this.mistakes * 40 - this.hintsUsed * 30);
      this.score += earnedScore;
      const prevStars = this.save.caseStars[c.id] ?? 0;
      if (stars > prevStars) {
        this.save.caseStars[c.id] = stars;
        this.save.totalStars = Object.values(this.save.caseStars).reduce((a, b) => a + b, 0);
      }
      this.save.bestScore = Math.max(this.save.bestScore, this.score);
      persistClinicSave(this.save);
      this.elStars.textContent = String(this.save.totalStars);
      this.elScore.textContent = String(this.score);
      document.getElementById("summary-kicker").textContent = `${c.code.toUpperCase()} COMPLETE`;
      document.getElementById("summary-title").textContent = c.title;
      document.getElementById("summary-stars").textContent = "\u2605".repeat(stars) + "\u2606".repeat(3 - stars);
      document.getElementById("sum-first").textContent = `${c.posteriorPct.toFixed(1)}%`;
      document.getElementById("sum-second").textContent = `${c.confirmPosteriorPct.toFixed(1)}%`;
      document.getElementById("sum-score").textContent = `+${earnedScore}`;
      document.getElementById("summary-text").textContent = `You mapped all 1,000 patients and proved how a second confirmatory screen boosts diagnostic certainty from ${c.posteriorPct.toFixed(1)}% to ${c.confirmPosteriorPct.toFixed(1)}%.`;
    }
    openSummaryOrNext() {
      this.audio.play("star_fanfare", 0.75);
      this.elSummaryOverlay.classList.remove("hidden");
    }
    advanceToNextCase() {
      const idx = CASES.findIndex((c) => c.id === this.activeCase.id);
      const next = CASES[idx + 1];
      if (next) {
        const nextDept = getDepartmentById(next.departmentId);
        if (this.save.totalStars >= nextDept.starsRequired) {
          this.loadCase(next.id);
          return;
        }
      }
      this.openDeptModal();
    }
    openDeptModal() {
      this.elDeptGrid.innerHTML = "";
      for (const dept of DEPARTMENTS) {
        const unlocked = this.save.totalStars >= dept.starsRequired;
        const box = document.createElement("div");
        box.className = `dept-box${unlocked ? "" : " locked"}`;
        const top = document.createElement("div");
        top.className = "dept-top";
        top.innerHTML = `<span class="dept-name">${dept.name}</span>`;
        if (!unlocked) {
          top.innerHTML += `<span class="dept-lock-pill">Requires ${dept.starsRequired} \u2605</span>`;
        } else if (dept.isOutbreak) {
          top.innerHTML += `<span class="dept-lock-pill" style="background:#ffe4e6;color:#e11d48;">TIMED</span>`;
        }
        const desc = document.createElement("p");
        desc.className = "dept-desc";
        desc.textContent = dept.description;
        const casesWrap = document.createElement("div");
        casesWrap.className = "dept-cases";
        for (const c of getCasesForDepartment(dept.id)) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "case-btn";
          btn.disabled = !unlocked;
          const earned = this.save.caseStars[c.id] ?? 0;
          const starsStr = "\u2605".repeat(earned) + "\u2606".repeat(3 - earned);
          btn.innerHTML = `<span>${c.code}: ${c.title}</span><span class="case-stars">${starsStr}</span>`;
          btn.addEventListener("click", () => {
            this.audio.play("click", 0.6);
            this.elDeptModal.classList.add("hidden");
            this.loadCase(c.id);
          });
          casesWrap.appendChild(btn);
        }
        box.appendChild(top);
        box.appendChild(desc);
        box.appendChild(casesWrap);
        this.elDeptGrid.appendChild(box);
      }
      this.elDeptModal.classList.remove("hidden");
    }
    setFeedback(kind, icon, text) {
      this.elFeedbackBanner.className = `feedback-banner ${kind}`;
      this.elFeedbackIcon.textContent = icon;
      this.elFeedbackText.textContent = text;
    }
    updateMuteUI() {
      const muted = this.audio.isMuted();
      this.elMuteIcon.innerHTML = muted ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>` : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;
    }
    updateTimerDisplay() {
      if (this.timeRemaining === null) return;
      const sec = Math.max(0, Math.ceil(this.timeRemaining));
      const mm = String(Math.floor(sec / 60)).padStart(2, "0");
      const ss = String(sec % 60).padStart(2, "0");
      this.elTimerVal.textContent = `${mm}:${ss}`;
      this.elTimerPill.classList.toggle("urgent", sec <= 20);
    }
    handleOutbreakTimeout() {
      this.audio.play("timeout", 0.75);
      this.screen = "gameover";
      document.getElementById("summary-kicker").textContent = "OUTBREAK TIMER EXPIRED";
      document.getElementById("summary-title").textContent = "Triage Surge Overwhelmed";
      document.getElementById("summary-stars").textContent = "\u2606\u2606\u2606";
      document.getElementById("sum-first").textContent = `${this.activeCase.posteriorPct.toFixed(1)}%`;
      document.getElementById("sum-second").textContent = `${this.activeCase.confirmPosteriorPct.toFixed(1)}%`;
      document.getElementById("sum-score").textContent = "+0";
      document.getElementById("summary-text").textContent = "The outbreak queue filled before triage completed. Review the base rate and try the batch again!";
      this.elSummaryOverlay.classList.remove("hidden");
    }
    pollGamepad(dt) {
      this.gamepadCooldown = Math.max(0, this.gamepadCooldown - dt);
      if (this.gamepadCooldown > 0 || !navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      const pad = pads && pads[0];
      if (!pad) return;
      const aPressed = pad.buttons[0]?.pressed;
      const bPressed = pad.buttons[1]?.pressed;
      if (aPressed) {
        this.gamepadCooldown = 0.28;
        if (this.screen === "title") {
          this.startGame();
        } else if (this.phase === "tree") {
          this.verifyTree();
        } else if (this.phase === "posterior") {
          this.verifyPosterior();
        } else if (this.phase === "confirm") {
          this.runConfirmatoryTest();
        } else if (this.phase === "confirmed") {
          this.openSummaryOrNext();
        }
      } else if (bPressed && !this.elDeptModal.classList.contains("hidden")) {
        this.gamepadCooldown = 0.28;
        this.elDeptModal.classList.add("hidden");
      }
    }
    step(dt) {
      if (this.paused) return;
      const clampedDt = Math.min(0.1, Math.max(0, dt));
      this.pollGamepad(clampedDt);
      if (this.screen === "playing" && this.phase !== "confirmed" && this.timeRemaining !== null) {
        this.timeRemaining = Math.max(0, this.timeRemaining - clampedDt);
        this.updateTimerDisplay();
        const total = this.activeCase.outbreakSeconds || 90;
        const urgency = 0.35 + (1 - this.timeRemaining / total) * 0.65;
        this.grid.setOutbreakUrgency(urgency);
        this.outbreakPulseAccum += clampedDt;
        const pulseInterval = this.timeRemaining <= 20 ? 1.5 : 3.5;
        if (this.outbreakPulseAccum >= pulseInterval) {
          this.outbreakPulseAccum = 0;
          this.audio.play("outbreak_pulse", this.timeRemaining <= 20 ? 0.5 : 0.28);
        }
        if (this.timeRemaining <= 0) {
          this.handleOutbreakTimeout();
        }
      }
      this.grid.step(clampedDt);
      this.grid.render();
    }
    startLoop() {
      const tick = (ts) => {
        if (!this.lastTs) this.lastTs = ts;
        const dt = (ts - this.lastTs) / 1e3;
        this.lastTs = ts;
        this.step(dt);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }
    registerWindowHandle() {
      const self = this;
      const handle = {
        get state() {
          return {
            screen: self.screen,
            phase: self.phase,
            score: self.score,
            lives: self.lives,
            totalStars: self.save.totalStars,
            caseId: self.activeCase.id,
            departmentId: self.activeCase.departmentId,
            timeRemaining: self.timeRemaining,
            player: {
              caseIndex: CASES.findIndex((c) => c.id === self.activeCase.id),
              mistakes: self.mistakes,
              hintsUsed: self.hintsUsed,
              highlight: self.highlight
            }
          };
        },
        sim(seconds) {
          const steps = Math.max(1, Math.ceil(seconds / 0.05));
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
        loadCase(caseId) {
          self.loadCase(caseId);
        },
        autoFillTree() {
          self.autoFillTree();
        }
      };
      window.game = handle;
    }
    dispose() {
      cancelAnimationFrame(this.rafId);
      this.grid.dispose();
    }
  };
  window.addEventListener("DOMContentLoaded", () => {
    new BaseRateClinicApp();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvY2FzZXMudHMiLCAiLi4vc3JjL2dyaWRDYW52YXMudHMiLCAiLi4vc3JjL3N0b3JhZ2UudHMiLCAiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgdHlwZSBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcblxuZXhwb3J0IHR5cGUgU2Z4S2V5ID1cbiAgfCAnY2xpY2snXG4gIHwgJ2JyYW5jaF9vaydcbiAgfCAnYnJhbmNoX2VycidcbiAgfCAnc2Nhbl93aG9vc2gnXG4gIHwgJ2NvbmZpcm1fanVtcCdcbiAgfCAnb3V0YnJlYWtfcHVsc2UnXG4gIHwgJ3N0YXJfZmFuZmFyZSdcbiAgfCAndGltZW91dCc7XG5cbmNvbnN0IFRSQUNLUzogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgYmdtOiAnYXNzZXRzL2F1ZGlvL2NsaW5pY19iZ20ubXAzJyxcbiAgY2xpY2s6ICdhc3NldHMvYXVkaW8vY2xpY2sud2F2JyxcbiAgYnJhbmNoX29rOiAnYXNzZXRzL2F1ZGlvL2JyYW5jaF9vay53YXYnLFxuICBicmFuY2hfZXJyOiAnYXNzZXRzL2F1ZGlvL2JyYW5jaF9lcnIud2F2JyxcbiAgc2Nhbl93aG9vc2g6ICdhc3NldHMvYXVkaW8vc2Nhbl93aG9vc2gud2F2JyxcbiAgY29uZmlybV9qdW1wOiAnYXNzZXRzL2F1ZGlvL2NvbmZpcm1fanVtcC53YXYnLFxuICBvdXRicmVha19wdWxzZTogJ2Fzc2V0cy9hdWRpby9vdXRicmVha19wdWxzZS53YXYnLFxuICBzdGFyX2ZhbmZhcmU6ICdhc3NldHMvYXVkaW8vc3Rhcl9mYW5mYXJlLndhdicsXG4gIHRpbWVvdXQ6ICdhc3NldHMvYXVkaW8vdGltZW91dC53YXYnLFxufTtcblxuZXhwb3J0IGNsYXNzIENsaW5pY0F1ZGlvIHtcbiAgcHJpdmF0ZSBtYW5hZ2VyOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgbG9hZGluZ1Byb21pc2U6IFByb21pc2U8dm9pZD4gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5tYW5hZ2VyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjI4LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjY1LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdiYXNlX3JhdGVfY2xpbmljX211dGVkJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogNDUsXG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgdW5sb2NrQW5kU3RhcnRCZ20oKTogdm9pZCB7XG4gICAgdGhpcy5tYW5hZ2VyLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5sb2FkaW5nUHJvbWlzZSkge1xuICAgICAgdGhpcy5sb2FkaW5nUHJvbWlzZSA9IHRoaXMubWFuYWdlci5sb2FkKFRSQUNLUykudGhlbigoKSA9PiB7XG4gICAgICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICAgICAgaWYgKCF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgICAgIHRoaXMubWFuYWdlci5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yOCwgZmFkZU1zOiA2MDAgfSk7XG4gICAgICAgIH1cbiAgICAgIH0pLmNhdGNoKCgpID0+IHtcbiAgICAgICAgLy8gSWdub3JlIGF1ZGlvIGxvYWQgZmFpbHVyZXMgaW4gaGVhZGxlc3Mvb2ZmbGluZSBlbnZpcm9ubWVudHNcbiAgICAgIH0pO1xuICAgIH0gZWxzZSBpZiAodGhpcy5sb2FkZWQgJiYgIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMubWFuYWdlci5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yOCwgZmFkZU1zOiA2MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHBsYXkoa2V5OiBTZnhLZXksIHZvbHVtZSA9IDAuNyk6IHZvaWQge1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLm1hbmFnZXIucGxheVNmeChrZXksIHsgdm9sdW1lLCBqaXR0ZXI6IDAuMDMgfSk7XG4gIH1cblxuICBwdWJsaWMgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICB0aGlzLm1hbmFnZXIudW5sb2NrKCk7XG4gICAgY29uc3QgbXV0ZWQgPSB0aGlzLm1hbmFnZXIudG9nZ2xlTXV0ZSgpO1xuICAgIGlmICghbXV0ZWQgJiYgdGhpcy5sb2FkZWQgJiYgIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMubWFuYWdlci5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yOCwgZmFkZU1zOiA0MDAgfSk7XG4gICAgfVxuICAgIHJldHVybiBtdXRlZDtcbiAgfVxuXG4gIHB1YmxpYyBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLm1hbmFnZXIuaXNNdXRlZCgpO1xuICB9XG59XG4iLCAiaW1wb3J0IHR5cGUgeyBDYXNlRGVmaW5pdGlvbiwgRGVwYXJ0bWVudERlZmluaXRpb24gfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IERFUEFSVE1FTlRTOiBEZXBhcnRtZW50RGVmaW5pdGlvbltdID0gW1xuICB7XG4gICAgaWQ6ICdnZW5lcmFsJyxcbiAgICBuYW1lOiAnR2VuZXJhbCBTY3JlZW5pbmcnLFxuICAgIGJhZGdlOiAnREVQVCAwMScsXG4gICAgZGVzY3JpcHRpb246ICdSYXJlLWRpc2Vhc2Ugc2NyZWVuaW5nIHdoZXJlIGZhbHNlIHBvc2l0aXZlcyBvdXRudW1iZXIgdHJ1ZSBwb3NpdGl2ZXMuJyxcbiAgICBzdGFyc1JlcXVpcmVkOiAwLFxuICAgIGFjY2VudENvbG9yOiAnIzBkOTQ4OCcsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2NhcmRpb2xvZ3knLFxuICAgIG5hbWU6ICdDYXJkaW9sb2d5IFVuaXQnLFxuICAgIGJhZGdlOiAnREVQVCAwMicsXG4gICAgZGVzY3JpcHRpb246ICdDYXJkaWFjIHRyaWFnZSBiYWxhbmNpbmcgRUNHIHNlbnNpdGl2aXR5IGFnYWluc3QgaGVhbHRoeS1jb2hvcnQgdm9sdW1lLicsXG4gICAgc3RhcnNSZXF1aXJlZDogMyxcbiAgICBhY2NlbnRDb2xvcjogJyMyNTYzZWInLFxuICB9LFxuICB7XG4gICAgaWQ6ICd2aXJvbG9neScsXG4gICAgbmFtZTogJ1Zpcm9sb2d5IExhYicsXG4gICAgYmFkZ2U6ICdERVBUIDAzJyxcbiAgICBkZXNjcmlwdGlvbjogJ1JhcGlkIGFudGlnZW4gc2NyZWVucyBwYWlyZWQgd2l0aCBoaWdoLXNwZWNpZmljaXR5IGNvbmZpcm1hdG9yeSBQQ1IuJyxcbiAgICBzdGFyc1JlcXVpcmVkOiA2LFxuICAgIGFjY2VudENvbG9yOiAnIzdjM2FlZCcsXG4gIH0sXG4gIHtcbiAgICBpZDogJ291dGJyZWFrJyxcbiAgICBuYW1lOiAnRW1lcmdlbmN5IE91dGJyZWFrJyxcbiAgICBiYWRnZTogJ0RFUFQgMDQnLFxuICAgIGRlc2NyaXB0aW9uOiAnVGltZWQgb3V0YnJlYWsgc3VyZ2VzIHdoZXJlIHJpc2luZyBiYXNlIHJhdGVzIHNoaWZ0IHBvc3RlcmlvciBvZGRzIGZhc3QuJyxcbiAgICBzdGFyc1JlcXVpcmVkOiA5LFxuICAgIGFjY2VudENvbG9yOiAnI2UxMWQ0OCcsXG4gICAgaXNPdXRicmVhazogdHJ1ZSxcbiAgfSxcbl07XG5cbmV4cG9ydCBjb25zdCBDQVNFUzogQ2FzZURlZmluaXRpb25bXSA9IFtcbiAgLy8gLS0tIERFUFQgMTogR0VORVJBTCBTQ1JFRU5JTkcgLS0tXG4gIHtcbiAgICBpZDogJ2dlbi0xJyxcbiAgICBjb2RlOiAnQ2FzZSAxLjEnLFxuICAgIGRlcGFydG1lbnRJZDogJ2dlbmVyYWwnLFxuICAgIHRpdGxlOiAnUmFyZSBDb25kaXRpb24gU2NyZWVuICgxLWluLTUwMCknLFxuICAgIGNvbmRpdGlvbk5hbWU6ICdSYXJlIE1ldGFib2xpYyBNYXJrZXInLFxuICAgIGNsaW5pY2FsTm90ZTogJ09ubHkgMSBpbiA1MDAgcGVvcGxlIGhhdmUgdGhpcyBjb25kaXRpb24sIHlldCB0aGUgc2NyZWVuIGlzIDk5JSBzcGVjaWZpYyBhbmQgMTAwJSBzZW5zaXRpdmUuJyxcbiAgICBwb3B1bGF0aW9uOiAxMDAwLFxuICAgIHByZXZhbGVuY2VMYWJlbDogJzEgaW4gNTAwICgwLjIlKScsXG4gICAgcHJldmFsZW5jZVBjdDogMC4yLFxuICAgIHNlbnNpdGl2aXR5UGN0OiAxMDAsXG4gICAgc3BlY2lmaWNpdHlQY3Q6IDk5LFxuICAgIGV4cGVjdGVkOiB7IHNpY2s6IDIsIGhlYWx0aHk6IDk5OCwgdHA6IDIsIGZuOiAwLCBmcDogMTAsIHRuOiA5ODggfSxcbiAgICBwb3N0ZXJpb3JQY3Q6IDE2LjcsXG4gICAgY29uZmlybVRlc3ROYW1lOiAnQ29uZmlybWF0b3J5IExhYiBBc3NheScsXG4gICAgY29uZmlybVNlbnNpdGl2aXR5UGN0OiAxMDAsXG4gICAgY29uZmlybVNwZWNpZmljaXR5UGN0OiA5OSxcbiAgICBjb25maXJtUG9zdGVyaW9yUGN0OiA5NS4yLFxuICAgIG91dGJyZWFrU2Vjb25kczogbnVsbCxcbiAgfSxcbiAge1xuICAgIGlkOiAnZ2VuLTInLFxuICAgIGNvZGU6ICdDYXNlIDEuMicsXG4gICAgZGVwYXJ0bWVudElkOiAnZ2VuZXJhbCcsXG4gICAgdGl0bGU6ICdBbm51YWwgV2VsbG5lc3MgUGFuZWwnLFxuICAgIGNvbmRpdGlvbk5hbWU6ICdUaHlyb2lkIEFudGlib2R5IFNjcmVlbicsXG4gICAgY2xpbmljYWxOb3RlOiAnUHJldmFsZW5jZSBpcyAxJSAoMTAgaW4gMSwwMDApLiBUaGUgY2xpbmljIHRlc3QgaGFzIDkwJSBzZW5zaXRpdml0eSBhbmQgOTAlIHNwZWNpZmljaXR5LicsXG4gICAgcG9wdWxhdGlvbjogMTAwMCxcbiAgICBwcmV2YWxlbmNlTGFiZWw6ICcxIGluIDEwMCAoMSUpJyxcbiAgICBwcmV2YWxlbmNlUGN0OiAxLFxuICAgIHNlbnNpdGl2aXR5UGN0OiA5MCxcbiAgICBzcGVjaWZpY2l0eVBjdDogOTAsXG4gICAgZXhwZWN0ZWQ6IHsgc2ljazogMTAsIGhlYWx0aHk6IDk5MCwgdHA6IDksIGZuOiAxLCBmcDogOTksIHRuOiA4OTEgfSxcbiAgICBwb3N0ZXJpb3JQY3Q6IDguMyxcbiAgICBjb25maXJtVGVzdE5hbWU6ICdUYXJnZXRlZCBIb3Jtb25lIEFzc2F5JyxcbiAgICBjb25maXJtU2Vuc2l0aXZpdHlQY3Q6IDk1LFxuICAgIGNvbmZpcm1TcGVjaWZpY2l0eVBjdDogOTgsXG4gICAgY29uZmlybVBvc3RlcmlvclBjdDogODEuMixcbiAgICBvdXRicmVha1NlY29uZHM6IG51bGwsXG4gIH0sXG5cbiAgLy8gLS0tIERFUFQgMjogQ0FSRElPTE9HWSBVTklUIC0tLVxuICB7XG4gICAgaWQ6ICdjYXJkLTEnLFxuICAgIGNvZGU6ICdDYXNlIDIuMScsXG4gICAgZGVwYXJ0bWVudElkOiAnY2FyZGlvbG9neScsXG4gICAgdGl0bGU6ICdBcnJoeXRobWlhIEVDRyBUcmlhZ2UnLFxuICAgIGNvbmRpdGlvbk5hbWU6ICdQYXJveHlzbWFsIEFycmh5dGhtaWEnLFxuICAgIGNsaW5pY2FsTm90ZTogJzIlIG9mIHdhbGstaW4gcGF0aWVudHMgaGF2ZSBhcnJoeXRobWlhLiBSYXBpZCBFQ0cgY2F0Y2hlcyA5NSUgb2YgY2FzZXMgd2l0aCA5MCUgc3BlY2lmaWNpdHkuJyxcbiAgICBwb3B1bGF0aW9uOiAxMDAwLFxuICAgIHByZXZhbGVuY2VMYWJlbDogJzIwIGluIDEsMDAwICgyJSknLFxuICAgIHByZXZhbGVuY2VQY3Q6IDIsXG4gICAgc2Vuc2l0aXZpdHlQY3Q6IDk1LFxuICAgIHNwZWNpZmljaXR5UGN0OiA5MCxcbiAgICBleHBlY3RlZDogeyBzaWNrOiAyMCwgaGVhbHRoeTogOTgwLCB0cDogMTksIGZuOiAxLCBmcDogOTgsIHRuOiA4ODIgfSxcbiAgICBwb3N0ZXJpb3JQY3Q6IDE2LjIsXG4gICAgY29uZmlybVRlc3ROYW1lOiAnMjQtSG91ciBIb2x0ZXIgTW9uaXRvcicsXG4gICAgY29uZmlybVNlbnNpdGl2aXR5UGN0OiA5NSxcbiAgICBjb25maXJtU3BlY2lmaWNpdHlQY3Q6IDk4LFxuICAgIGNvbmZpcm1Qb3N0ZXJpb3JQY3Q6IDkwLjIsXG4gICAgb3V0YnJlYWtTZWNvbmRzOiBudWxsLFxuICB9LFxuICB7XG4gICAgaWQ6ICdjYXJkLTInLFxuICAgIGNvZGU6ICdDYXNlIDIuMicsXG4gICAgZGVwYXJ0bWVudElkOiAnY2FyZGlvbG9neScsXG4gICAgdGl0bGU6ICdTaWxlbnQgU3Rlbm9zaXMgQmlvbWFya2VyJyxcbiAgICBjb25kaXRpb25OYW1lOiAnVmFsdmUgU3Rlbm9zaXMnLFxuICAgIGNsaW5pY2FsTm90ZTogJzUlIHByZXZhbGVuY2UgaW4gcmVmZXJyZWQgYWR1bHRzLiBCaW9tYXJrZXIgdGVzdCBoYXMgOTYlIHNlbnNpdGl2aXR5IGFuZCA5MiUgc3BlY2lmaWNpdHkuJyxcbiAgICBwb3B1bGF0aW9uOiAxMDAwLFxuICAgIHByZXZhbGVuY2VMYWJlbDogJzUwIGluIDEsMDAwICg1JSknLFxuICAgIHByZXZhbGVuY2VQY3Q6IDUsXG4gICAgc2Vuc2l0aXZpdHlQY3Q6IDk2LFxuICAgIHNwZWNpZmljaXR5UGN0OiA5MixcbiAgICBleHBlY3RlZDogeyBzaWNrOiA1MCwgaGVhbHRoeTogOTUwLCB0cDogNDgsIGZuOiAyLCBmcDogNzYsIHRuOiA4NzQgfSxcbiAgICBwb3N0ZXJpb3JQY3Q6IDM4LjcsXG4gICAgY29uZmlybVRlc3ROYW1lOiAnRG9wcGxlciBFY2hvY2FyZGlvZ3JhbScsXG4gICAgY29uZmlybVNlbnNpdGl2aXR5UGN0OiA5NixcbiAgICBjb25maXJtU3BlY2lmaWNpdHlQY3Q6IDk4LFxuICAgIGNvbmZpcm1Qb3N0ZXJpb3JQY3Q6IDk2LjgsXG4gICAgb3V0YnJlYWtTZWNvbmRzOiBudWxsLFxuICB9LFxuXG4gIC8vIC0tLSBERVBUIDM6IFZJUk9MT0dZIExBQiAtLS1cbiAge1xuICAgIGlkOiAndmlyLTEnLFxuICAgIGNvZGU6ICdDYXNlIDMuMScsXG4gICAgZGVwYXJ0bWVudElkOiAndmlyb2xvZ3knLFxuICAgIHRpdGxlOiAnUmFwaWQgQW50aWdlbiBTY3JlZW5pbmcnLFxuICAgIGNvbmRpdGlvbk5hbWU6ICdTZWFzb25hbCBSZXNwaXJhdG9yeSBWaXJ1cycsXG4gICAgY2xpbmljYWxOb3RlOiAnNCUgY29tbXVuaXR5IHByZXZhbGVuY2UuIFJhcGlkIHN3YWIgaGFzIDg1JSBzZW5zaXRpdml0eSBhbmQgOTUlIHNwZWNpZmljaXR5LicsXG4gICAgcG9wdWxhdGlvbjogMTAwMCxcbiAgICBwcmV2YWxlbmNlTGFiZWw6ICc0MCBpbiAxLDAwMCAoNCUpJyxcbiAgICBwcmV2YWxlbmNlUGN0OiA0LFxuICAgIHNlbnNpdGl2aXR5UGN0OiA4NSxcbiAgICBzcGVjaWZpY2l0eVBjdDogOTUsXG4gICAgZXhwZWN0ZWQ6IHsgc2ljazogNDAsIGhlYWx0aHk6IDk2MCwgdHA6IDM0LCBmbjogNiwgZnA6IDQ4LCB0bjogOTEyIH0sXG4gICAgcG9zdGVyaW9yUGN0OiA0MS41LFxuICAgIGNvbmZpcm1UZXN0TmFtZTogJ0NvbmZpcm1hdG9yeSBMYWIgUENSJyxcbiAgICBjb25maXJtU2Vuc2l0aXZpdHlQY3Q6IDk4LFxuICAgIGNvbmZpcm1TcGVjaWZpY2l0eVBjdDogOTksXG4gICAgY29uZmlybVBvc3RlcmlvclBjdDogOTguNixcbiAgICBvdXRicmVha1NlY29uZHM6IG51bGwsXG4gIH0sXG4gIHtcbiAgICBpZDogJ3Zpci0yJyxcbiAgICBjb2RlOiAnQ2FzZSAzLjInLFxuICAgIGRlcGFydG1lbnRJZDogJ3Zpcm9sb2d5JyxcbiAgICB0aXRsZTogJ1JhcmUgWm9vbm90aWMgUGF0aG9nZW4nLFxuICAgIGNvbmRpdGlvbk5hbWU6ICdOb3ZlbCBGZXZlciBTdHJhaW4nLFxuICAgIGNsaW5pY2FsTm90ZTogJzAuNSUgcHJldmFsZW5jZSAoNSBpbiAxLDAwMCkuIEZpZWxkIHRlc3QgaGFzIDEwMCUgc2Vuc2l0aXZpdHkgYW5kIDk4JSBzcGVjaWZpY2l0eSAoMiUgRlApLicsXG4gICAgcG9wdWxhdGlvbjogMTAwMCxcbiAgICBwcmV2YWxlbmNlTGFiZWw6ICc1IGluIDEsMDAwICgwLjUlKScsXG4gICAgcHJldmFsZW5jZVBjdDogMC41LFxuICAgIHNlbnNpdGl2aXR5UGN0OiAxMDAsXG4gICAgc3BlY2lmaWNpdHlQY3Q6IDk4LFxuICAgIGV4cGVjdGVkOiB7IHNpY2s6IDUsIGhlYWx0aHk6IDk5NSwgdHA6IDUsIGZuOiAwLCBmcDogMjAsIHRuOiA5NzUgfSxcbiAgICBwb3N0ZXJpb3JQY3Q6IDIwLjAsXG4gICAgY29uZmlybVRlc3ROYW1lOiAnR2Vub21pYyBTZXF1ZW5jaW5nIFBhbmVsJyxcbiAgICBjb25maXJtU2Vuc2l0aXZpdHlQY3Q6IDk4LFxuICAgIGNvbmZpcm1TcGVjaWZpY2l0eVBjdDogOTksXG4gICAgY29uZmlybVBvc3RlcmlvclBjdDogOTYuMSxcbiAgICBvdXRicmVha1NlY29uZHM6IG51bGwsXG4gIH0sXG5cbiAgLy8gLS0tIERFUFQgNDogRU1FUkdFTkNZIE9VVEJSRUFLIChUSU1FRCkgLS0tXG4gIHtcbiAgICBpZDogJ291dC0xJyxcbiAgICBjb2RlOiAnQ2FzZSA0LjEnLFxuICAgIGRlcGFydG1lbnRJZDogJ291dGJyZWFrJyxcbiAgICB0aXRsZTogJ1dhcmQtNyBPdXRicmVhayBTdXJnZScsXG4gICAgY29uZGl0aW9uTmFtZTogJ0FjdXRlIFdhcmQgT3V0YnJlYWsnLFxuICAgIGNsaW5pY2FsTm90ZTogJ091dGJyZWFrIHN1cmdlISBCYXNlIHJhdGUganVtcGVkIHRvIDEwJS4gU2FtZSA5MCUgc2VucyAvIDkwJSBzcGVjIHRlc3QgXHUyMDE0IHRyaWFnZSBiZWZvcmUgdGltZSBleHBpcmVzIScsXG4gICAgcG9wdWxhdGlvbjogMTAwMCxcbiAgICBwcmV2YWxlbmNlTGFiZWw6ICcxMDAgaW4gMSwwMDAgKDEwJSknLFxuICAgIHByZXZhbGVuY2VQY3Q6IDEwLFxuICAgIHNlbnNpdGl2aXR5UGN0OiA5MCxcbiAgICBzcGVjaWZpY2l0eVBjdDogOTAsXG4gICAgZXhwZWN0ZWQ6IHsgc2ljazogMTAwLCBoZWFsdGh5OiA5MDAsIHRwOiA5MCwgZm46IDEwLCBmcDogOTAsIHRuOiA4MTAgfSxcbiAgICBwb3N0ZXJpb3JQY3Q6IDUwLjAsXG4gICAgY29uZmlybVRlc3ROYW1lOiAnRW1lcmdlbmN5IFJhcGlkIFBDUicsXG4gICAgY29uZmlybVNlbnNpdGl2aXR5UGN0OiA5NSxcbiAgICBjb25maXJtU3BlY2lmaWNpdHlQY3Q6IDk4LFxuICAgIGNvbmZpcm1Qb3N0ZXJpb3JQY3Q6IDk3LjksXG4gICAgb3V0YnJlYWtTZWNvbmRzOiA5MCxcbiAgfSxcbiAge1xuICAgIGlkOiAnb3V0LTInLFxuICAgIGNvZGU6ICdDYXNlIDQuMicsXG4gICAgZGVwYXJ0bWVudElkOiAnb3V0YnJlYWsnLFxuICAgIHRpdGxlOiAnSGFyYm9yIENvbnRhaW5tZW50IEFsZXJ0JyxcbiAgICBjb25kaXRpb25OYW1lOiAnSGlnaC1EZW5zaXR5IENsdXN0ZXInLFxuICAgIGNsaW5pY2FsTm90ZTogJzIwJSBjbHVzdGVyIHByZXZhbGVuY2UhIFJhcGlkIHNjcmVlbiBoYXMgOTUlIHNlbnNpdGl2aXR5IGFuZCA4NSUgc3BlY2lmaWNpdHkuIEFjdCBmYXN0IScsXG4gICAgcG9wdWxhdGlvbjogMTAwMCxcbiAgICBwcmV2YWxlbmNlTGFiZWw6ICcyMDAgaW4gMSwwMDAgKDIwJSknLFxuICAgIHByZXZhbGVuY2VQY3Q6IDIwLFxuICAgIHNlbnNpdGl2aXR5UGN0OiA5NSxcbiAgICBzcGVjaWZpY2l0eVBjdDogODUsXG4gICAgZXhwZWN0ZWQ6IHsgc2ljazogMjAwLCBoZWFsdGh5OiA4MDAsIHRwOiAxOTAsIGZuOiAxMCwgZnA6IDEyMCwgdG46IDY4MCB9LFxuICAgIHBvc3RlcmlvclBjdDogNjEuMyxcbiAgICBjb25maXJtVGVzdE5hbWU6ICdNb2JpbGUgTGFiIFZlcmlmaWNhdGlvbicsXG4gICAgY29uZmlybVNlbnNpdGl2aXR5UGN0OiA5OCxcbiAgICBjb25maXJtU3BlY2lmaWNpdHlQY3Q6IDk4LFxuICAgIGNvbmZpcm1Qb3N0ZXJpb3JQY3Q6IDk4LjcsXG4gICAgb3V0YnJlYWtTZWNvbmRzOiA3NSxcbiAgfSxcbl07XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRDYXNlQnlJZChpZDogc3RyaW5nKTogQ2FzZURlZmluaXRpb24ge1xuICByZXR1cm4gQ0FTRVMuZmluZCgoYykgPT4gYy5pZCA9PT0gaWQpID8/IENBU0VTWzBdO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0RGVwYXJ0bWVudEJ5SWQoaWQ6IHN0cmluZyk6IERlcGFydG1lbnREZWZpbml0aW9uIHtcbiAgcmV0dXJuIERFUEFSVE1FTlRTLmZpbmQoKGQpID0+IGQuaWQgPT09IGlkKSA/PyBERVBBUlRNRU5UU1swXTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldENhc2VzRm9yRGVwYXJ0bWVudChkZXB0SWQ6IHN0cmluZyk6IENhc2VEZWZpbml0aW9uW10ge1xuICByZXR1cm4gQ0FTRVMuZmlsdGVyKChjKSA9PiBjLmRlcGFydG1lbnRJZCA9PT0gZGVwdElkKTtcbn1cbiIsICJpbXBvcnQgdHlwZSB7IENhc2VEZWZpbml0aW9uLCBIaWdobGlnaHRHcm91cCwgVHJlZVZhbHVlcyB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgdHlwZSBDb2hvcnRUeXBlID0gJ3RwJyB8ICdmbicgfCAnZnAnIHwgJ3RuJyB8ICdwZW5kaW5nJztcblxuaW50ZXJmYWNlIFBlcnNvblNsb3Qge1xuICBpbmRleDogbnVtYmVyO1xuICBjb2w6IG51bWJlcjtcbiAgcm93OiBudW1iZXI7XG4gIGNvaG9ydDogQ29ob3J0VHlwZTtcbiAgY29uZmlybUNsZWFyZWQ6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgR3JpZEluc3BlY3RJbmZvIHtcbiAgY29ob3J0OiBDb2hvcnRUeXBlO1xuICBsYWJlbDogc3RyaW5nO1xuICBkZXRhaWw6IHN0cmluZztcbiAgY291bnQ6IG51bWJlcjtcbn1cblxuY29uc3QgQ09MUyA9IDQwO1xuY29uc3QgUk9XUyA9IDI1O1xuY29uc3QgVE9UQUwgPSBDT0xTICogUk9XUzsgLy8gMSwwMDAgcGVvcGxlXG5cbmNvbnN0IENPTE9SUyA9IHtcbiAgYmc6ICcjZjdmYmZjJyxcbiAgZ3JpZERvdEJnOiAnI2UyZWRmMCcsXG4gIHBlbmRpbmc6ICcjYjhjZGQ0JyxcbiAgdHBGaWxsOiAnI2UxMWQ0OCcsXG4gIHRwUmluZzogJyNmNTllMGInLFxuICBmbkZpbGw6ICcjZmI3MTg1JyxcbiAgZnBGaWxsOiAnIzBkOTQ4OCcsXG4gIGZwUmluZzogJyNmNTllMGInLFxuICB0bkZpbGw6ICcjOTRhM2I4JyxcbiAgY2xlYXJlZEZpbGw6ICcjY2JkNWUxJyxcbiAgc2NhblRlYWw6ICcjMGQ5NDg4JyxcbiAgb3V0YnJlYWtQdWxzZTogJyNmNDNmNWUnLFxufTtcblxuZXhwb3J0IGNsYXNzIENvaG9ydEdyaWRDYW52YXMge1xuICBwcml2YXRlIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG4gIHByaXZhdGUgc2xvdHM6IFBlcnNvblNsb3RbXSA9IFtdO1xuICBwcml2YXRlIHdpZHRoID0gNjQwO1xuICBwcml2YXRlIGhlaWdodCA9IDQyMDtcbiAgcHJpdmF0ZSBkcHIgPSAxO1xuXG4gIHByaXZhdGUgYWN0aXZlQ2FzZTogQ2FzZURlZmluaXRpb24gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSByZXZlYWxlZENvdW50czogUGFydGlhbDxUcmVlVmFsdWVzPiA9IHt9O1xuICBwcml2YXRlIHRyZWVDb21wbGV0ZSA9IGZhbHNlO1xuICBwcml2YXRlIGhpZ2hsaWdodDogSGlnaGxpZ2h0R3JvdXAgPSAnYWxsJztcbiAgcHJpdmF0ZSBob3ZlcmVkQ29ob3J0OiBDb2hvcnRUeXBlIHwgbnVsbCA9IG51bGw7XG5cbiAgLy8gQW5pbWF0aW9uIHN0YXRlc1xuICBwcml2YXRlIGVsYXBzZWQgPSAwO1xuICBwcml2YXRlIHRpdGxlRGVtb01vZGUgPSB0cnVlO1xuICBwcml2YXRlIG91dGJyZWFrVXJnZW5jeSA9IDA7IC8vIDAgPSBub3JtYWwsIDAuLjEgPSBvdXRicmVhayBhY3RpdmUvdXJnZW50XG4gIHByaXZhdGUgc2NhbkxpbmVQb3MgPSAtMTsgICAgLy8gMC4uMSBkdXJpbmcgc2NhbiBzd2VlcFxuICBwcml2YXRlIHpvb21Qcm9ncmVzcyA9IDA7ICAgIC8vIDAgPSBmdWxsIDEsMDAwIGdyaWQsIDEgPSB6b29tZWQgcG9zaXRpdmUgY29ob3J0XG4gIHByaXZhdGUgem9vbVRhcmdldCA9IDA7XG4gIHByaXZhdGUgY29uZmlybVBoYXNlOiAnbm9uZScgfCAnem9vbWluZycgfCAnc2Nhbm5pbmcnIHwgJ2RvbmUnID0gJ25vbmUnO1xuICBwcml2YXRlIGNvbmZpcm1UaW1lciA9IDA7XG4gIHByaXZhdGUgY29uZmlybUNhbGxiYWNrOiAoKCkgPT4gdm9pZCkgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBwdWxzZVJpbmcgPSAwO1xuXG4gIHByaXZhdGUgb25JbnNwZWN0PzogKGluZm86IEdyaWRJbnNwZWN0SW5mbyB8IG51bGwpID0+IHZvaWQ7XG4gIHByaXZhdGUgcmVzaXplT2JzZXJ2ZXI6IFJlc2l6ZU9ic2VydmVyIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCwgb25JbnNwZWN0PzogKGluZm86IEdyaWRJbnNwZWN0SW5mbyB8IG51bGwpID0+IHZvaWQpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCcyRCBjYW52YXMgY29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgIHRoaXMuY3R4ID0gY3R4O1xuICAgIHRoaXMub25JbnNwZWN0ID0gb25JbnNwZWN0O1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBUT1RBTDsgaSsrKSB7XG4gICAgICB0aGlzLnNsb3RzLnB1c2goe1xuICAgICAgICBpbmRleDogaSxcbiAgICAgICAgY29sOiBpICUgQ09MUyxcbiAgICAgICAgcm93OiBNYXRoLmZsb29yKGkgLyBDT0xTKSxcbiAgICAgICAgY29ob3J0OiAncGVuZGluZycsXG4gICAgICAgIGNvbmZpcm1DbGVhcmVkOiBmYWxzZSxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIHRoaXMuYmluZFBvaW50ZXJFdmVudHMoKTtcbiAgICB0aGlzLnNldHVwUmVzaXplKCk7XG4gIH1cblxuICBwcml2YXRlIHNldHVwUmVzaXplKCk6IHZvaWQge1xuICAgIGNvbnN0IHVwZGF0ZVNpemUgPSAoKSA9PiB7XG4gICAgICBjb25zdCBwYXJlbnQgPSB0aGlzLmNhbnZhcy5wYXJlbnRFbGVtZW50O1xuICAgICAgaWYgKCFwYXJlbnQpIHJldHVybjtcbiAgICAgIGNvbnN0IHJlY3QgPSBwYXJlbnQuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCB3ID0gTWF0aC5tYXgoMjYwLCBNYXRoLmZsb29yKHJlY3Qud2lkdGgpKTtcbiAgICAgIGNvbnN0IGggPSBNYXRoLm1heCgxOTAsIE1hdGguZmxvb3IocmVjdC5oZWlnaHQpKTtcbiAgICAgIHRoaXMuZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgICB0aGlzLndpZHRoID0gdztcbiAgICAgIHRoaXMuaGVpZ2h0ID0gaDtcbiAgICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5mbG9vcih3ICogdGhpcy5kcHIpO1xuICAgICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5mbG9vcihoICogdGhpcy5kcHIpO1xuICAgICAgdGhpcy5jYW52YXMuc3R5bGUud2lkdGggPSBgJHt3fXB4YDtcbiAgICAgIHRoaXMuY2FudmFzLnN0eWxlLmhlaWdodCA9IGAke2h9cHhgO1xuICAgICAgdGhpcy5yZW5kZXIoKTtcbiAgICB9O1xuXG4gICAgdXBkYXRlU2l6ZSgpO1xuICAgIGlmICh0eXBlb2YgUmVzaXplT2JzZXJ2ZXIgIT09ICd1bmRlZmluZWQnICYmIHRoaXMuY2FudmFzLnBhcmVudEVsZW1lbnQpIHtcbiAgICAgIHRoaXMucmVzaXplT2JzZXJ2ZXIgPSBuZXcgUmVzaXplT2JzZXJ2ZXIoKCkgPT4gdXBkYXRlU2l6ZSgpKTtcbiAgICAgIHRoaXMucmVzaXplT2JzZXJ2ZXIub2JzZXJ2ZSh0aGlzLmNhbnZhcy5wYXJlbnRFbGVtZW50KTtcbiAgICB9XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHVwZGF0ZVNpemUpO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kUG9pbnRlckV2ZW50cygpOiB2b2lkIHtcbiAgICBjb25zdCBwaWNrQXQgPSAoY2xpZW50WDogbnVtYmVyLCBjbGllbnRZOiBudW1iZXIpOiBDb2hvcnRUeXBlIHwgbnVsbCA9PiB7XG4gICAgICBpZiAodGhpcy56b29tUHJvZ3Jlc3MgPiAwLjUgfHwgdGhpcy50aXRsZURlbW9Nb2RlKSByZXR1cm4gbnVsbDtcbiAgICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIGNvbnN0IHggPSBjbGllbnRYIC0gcmVjdC5sZWZ0O1xuICAgICAgY29uc3QgeSA9IGNsaWVudFkgLSByZWN0LnRvcDtcbiAgICAgIGNvbnN0IGxheW91dCA9IHRoaXMuZ2V0R3JpZExheW91dCgpO1xuICAgICAgY29uc3QgY29sID0gTWF0aC5mbG9vcigoeCAtIGxheW91dC5vZmZzZXRYKSAvIGxheW91dC5jZWxsVyk7XG4gICAgICBjb25zdCByb3cgPSBNYXRoLmZsb29yKCh5IC0gbGF5b3V0Lm9mZnNldFkpIC8gbGF5b3V0LmNlbGxIKTtcbiAgICAgIGlmIChjb2wgPCAwIHx8IGNvbCA+PSBDT0xTIHx8IHJvdyA8IDAgfHwgcm93ID49IFJPV1MpIHJldHVybiBudWxsO1xuICAgICAgY29uc3QgaWR4ID0gcm93ICogQ09MUyArIGNvbDtcbiAgICAgIHJldHVybiB0aGlzLnNsb3RzW2lkeF0/LmNvaG9ydCA/PyBudWxsO1xuICAgIH07XG5cbiAgICBjb25zdCBlbWl0SW5zcGVjdCA9IChjb2hvcnQ6IENvaG9ydFR5cGUgfCBudWxsKSA9PiB7XG4gICAgICB0aGlzLmhvdmVyZWRDb2hvcnQgPSBjb2hvcnQ7XG4gICAgICBpZiAoIXRoaXMub25JbnNwZWN0KSByZXR1cm47XG4gICAgICBpZiAoIWNvaG9ydCB8fCBjb2hvcnQgPT09ICdwZW5kaW5nJyB8fCAhdGhpcy5hY3RpdmVDYXNlKSB7XG4gICAgICAgIHRoaXMub25JbnNwZWN0KG51bGwpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBleHAgPSB0aGlzLmFjdGl2ZUNhc2UuZXhwZWN0ZWQ7XG4gICAgICBjb25zdCBtYXA6IFJlY29yZDxFeGNsdWRlPENvaG9ydFR5cGUsICdwZW5kaW5nJz4sIEdyaWRJbnNwZWN0SW5mbz4gPSB7XG4gICAgICAgIHRwOiB7XG4gICAgICAgICAgY29ob3J0OiAndHAnLFxuICAgICAgICAgIGxhYmVsOiAnVHJ1ZSBQb3NpdGl2ZSAoU2ljayAmIFRlc3QgKyknLFxuICAgICAgICAgIGRldGFpbDogYCR7ZXhwLnRwfSBvZiAke2V4cC5zaWNrfSBzaWNrIHBlb3BsZSBjb3JyZWN0bHkgZmxhZ2dlZCBwb3NpdGl2ZWAsXG4gICAgICAgICAgY291bnQ6IGV4cC50cCxcbiAgICAgICAgfSxcbiAgICAgICAgZm46IHtcbiAgICAgICAgICBjb2hvcnQ6ICdmbicsXG4gICAgICAgICAgbGFiZWw6ICdGYWxzZSBOZWdhdGl2ZSAoU2ljayAmIFRlc3QgXHUyMjEyKScsXG4gICAgICAgICAgZGV0YWlsOiBgJHtleHAuZm59IG9mICR7ZXhwLnNpY2t9IHNpY2sgcGVvcGxlIG1pc3NlZCBieSB0aGUgc2NyZWVuYCxcbiAgICAgICAgICBjb3VudDogZXhwLmZuLFxuICAgICAgICB9LFxuICAgICAgICBmcDoge1xuICAgICAgICAgIGNvaG9ydDogJ2ZwJyxcbiAgICAgICAgICBsYWJlbDogJ0ZhbHNlIFBvc2l0aXZlIChIZWFsdGh5ICYgVGVzdCArKScsXG4gICAgICAgICAgZGV0YWlsOiBgJHtleHAuZnB9IG9mICR7ZXhwLmhlYWx0aHl9IGhlYWx0aHkgcGVvcGxlIGZhbHNlbHkgZmxhZ2dlZCBwb3NpdGl2ZWAsXG4gICAgICAgICAgY291bnQ6IGV4cC5mcCxcbiAgICAgICAgfSxcbiAgICAgICAgdG46IHtcbiAgICAgICAgICBjb2hvcnQ6ICd0bicsXG4gICAgICAgICAgbGFiZWw6ICdUcnVlIE5lZ2F0aXZlIChIZWFsdGh5ICYgVGVzdCBcdTIyMTIpJyxcbiAgICAgICAgICBkZXRhaWw6IGAke2V4cC50bn0gb2YgJHtleHAuaGVhbHRoeX0gaGVhbHRoeSBwZW9wbGUgY29ycmVjdGx5IGNsZWFyZWRgLFxuICAgICAgICAgIGNvdW50OiBleHAudG4sXG4gICAgICAgIH0sXG4gICAgICB9O1xuICAgICAgdGhpcy5vbkluc3BlY3QobWFwW2NvaG9ydF0pO1xuICAgIH07XG5cbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgICBlbWl0SW5zcGVjdChwaWNrQXQoZS5jbGllbnRYLCBlLmNsaWVudFkpKTtcbiAgICB9KTtcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJsZWF2ZScsICgpID0+IHtcbiAgICAgIGVtaXRJbnNwZWN0KG51bGwpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICAgICAgY29uc3QgYyA9IHBpY2tBdChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gICAgICBlbWl0SW5zcGVjdChjKTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRUaXRsZURlbW8oYWN0aXZlOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy50aXRsZURlbW9Nb2RlID0gYWN0aXZlO1xuICAgIGlmIChhY3RpdmUpIHtcbiAgICAgIHRoaXMuem9vbVByb2dyZXNzID0gMDtcbiAgICAgIHRoaXMuem9vbVRhcmdldCA9IDA7XG4gICAgICB0aGlzLmNvbmZpcm1QaGFzZSA9ICdub25lJztcbiAgICAgIHRoaXMuYXBwbHlEZW1vRGlzdHJpYnV0aW9uKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBhcHBseURlbW9EaXN0cmlidXRpb24oKTogdm9pZCB7XG4gICAgLy8gQ2xhc3NpYyAxLWluLTUwMCBzaG93Y2FzZSBvbiB0aGUgbGl2ZSB0aXRsZSBiYWNrZHJvcCAoMiBUUCwgMTAgRlAsIDk4OCBUTilcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IFRPVEFMOyBpKyspIHtcbiAgICAgIGxldCBjb2hvcnQ6IENvaG9ydFR5cGUgPSAndG4nO1xuICAgICAgaWYgKGkgPCAyKSBjb2hvcnQgPSAndHAnO1xuICAgICAgZWxzZSBpZiAoaSA8IDEyKSBjb2hvcnQgPSAnZnAnO1xuICAgICAgdGhpcy5zbG90c1tpXS5jb2hvcnQgPSBjb2hvcnQ7XG4gICAgICB0aGlzLnNsb3RzW2ldLmNvbmZpcm1DbGVhcmVkID0gZmFsc2U7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNldENhc2UoYzogQ2FzZURlZmluaXRpb24pOiB2b2lkIHtcbiAgICB0aGlzLmFjdGl2ZUNhc2UgPSBjO1xuICAgIHRoaXMudGl0bGVEZW1vTW9kZSA9IGZhbHNlO1xuICAgIHRoaXMudHJlZUNvbXBsZXRlID0gZmFsc2U7XG4gICAgdGhpcy5yZXZlYWxlZENvdW50cyA9IHt9O1xuICAgIHRoaXMuaGlnaGxpZ2h0ID0gJ2FsbCc7XG4gICAgdGhpcy56b29tUHJvZ3Jlc3MgPSAwO1xuICAgIHRoaXMuem9vbVRhcmdldCA9IDA7XG4gICAgdGhpcy5jb25maXJtUGhhc2UgPSAnbm9uZSc7XG4gICAgdGhpcy5jb25maXJtVGltZXIgPSAwO1xuICAgIHRoaXMuY29uZmlybUNhbGxiYWNrID0gbnVsbDtcbiAgICB0aGlzLnNjYW5MaW5lUG9zID0gLTE7XG4gICAgdGhpcy5vdXRicmVha1VyZ2VuY3kgPSBjLm91dGJyZWFrU2Vjb25kcyA/IDAuNDUgOiAwO1xuICAgIHRoaXMucmVidWlsZFNsb3RzKCk7XG4gIH1cblxuICBwdWJsaWMgc2V0UHJldmlld1ZhbHVlcyh2YWxzOiBQYXJ0aWFsPFRyZWVWYWx1ZXM+LCBjb21wbGV0ZTogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMucmV2ZWFsZWRDb3VudHMgPSB7IC4uLnZhbHMgfTtcbiAgICB0aGlzLnRyZWVDb21wbGV0ZSA9IGNvbXBsZXRlO1xuICAgIHRoaXMucmVidWlsZFNsb3RzKCk7XG4gIH1cblxuICBwdWJsaWMgc2V0SGlnaGxpZ2h0KGdyb3VwOiBIaWdobGlnaHRHcm91cCk6IHZvaWQge1xuICAgIHRoaXMuaGlnaGxpZ2h0ID0gZ3JvdXA7XG4gIH1cblxuICBwdWJsaWMgc2V0T3V0YnJlYWtVcmdlbmN5KGxldmVsOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLm91dGJyZWFrVXJnZW5jeSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIGxldmVsKSk7XG4gIH1cblxuICBwdWJsaWMgdHJpZ2dlclNjYW5XYXZlKCk6IHZvaWQge1xuICAgIHRoaXMuc2NhbkxpbmVQb3MgPSAwO1xuICB9XG5cbiAgcHVibGljIHN0YXJ0Q29uZmlybWF0b3J5QW5pbWF0aW9uKG9uQ29tcGxldGU6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICB0aGlzLmNvbmZpcm1QaGFzZSA9ICd6b29taW5nJztcbiAgICB0aGlzLmNvbmZpcm1UaW1lciA9IDA7XG4gICAgdGhpcy56b29tVGFyZ2V0ID0gMTtcbiAgICB0aGlzLnNjYW5MaW5lUG9zID0gMDtcbiAgICB0aGlzLmNvbmZpcm1DYWxsYmFjayA9IG9uQ29tcGxldGU7XG5cbiAgICAvLyBNYXJrIHdoaWNoIGZhbHNlIHBvc2l0aXZlcyB3aWxsIGJlIGNsZWFyZWQgYnkgdGhlIDJuZCBjb25maXJtYXRvcnkgdGVzdFxuICAgIGlmICh0aGlzLmFjdGl2ZUNhc2UpIHtcbiAgICAgIGNvbnN0IGZwU2xvdHMgPSB0aGlzLnNsb3RzLmZpbHRlcigocykgPT4gcy5jb2hvcnQgPT09ICdmcCcpO1xuICAgICAgY29uc3Qgc3BlYyA9IHRoaXMuYWN0aXZlQ2FzZS5jb25maXJtU3BlY2lmaWNpdHlQY3QgLyAxMDA7XG4gICAgICBjb25zdCByZW1haW5pbmdGcCA9IE1hdGgubWF4KDAsIE1hdGgucm91bmQoZnBTbG90cy5sZW5ndGggKiAoMSAtIHNwZWMpKSk7XG4gICAgICBmcFNsb3RzLmZvckVhY2goKHNsb3QsIGlkeCkgPT4ge1xuICAgICAgICBzbG90LmNvbmZpcm1DbGVhcmVkID0gaWR4ID49IHJlbWFpbmluZ0ZwO1xuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZWJ1aWxkU2xvdHMoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmFjdGl2ZUNhc2UpIHJldHVybjtcblxuICAgIGNvbnN0IHRwID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oVE9UQUwsIE1hdGgucm91bmQodGhpcy5yZXZlYWxlZENvdW50cy50cCA/PyAwKSkpO1xuICAgIGNvbnN0IGZuID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oVE9UQUwgLSB0cCwgTWF0aC5yb3VuZCh0aGlzLnJldmVhbGVkQ291bnRzLmZuID8/IDApKSk7XG4gICAgY29uc3QgZnAgPSBNYXRoLm1heCgwLCBNYXRoLm1pbihUT1RBTCAtIHRwIC0gZm4sIE1hdGgucm91bmQodGhpcy5yZXZlYWxlZENvdW50cy5mcCA/PyAwKSkpO1xuICAgIGNvbnN0IHRuID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oVE9UQUwgLSB0cCAtIGZuIC0gZnAsIE1hdGgucm91bmQodGhpcy5yZXZlYWxlZENvdW50cy50biA/PyAwKSkpO1xuXG4gICAgLy8gSWYgbGVhZiBjb3VudHMgYXJlbid0IGZpbGxlZCB5ZXQsIHN0aWxsIHByZXZpZXcgU2ljayB2cyBIZWFsdGh5IGlmIGVudGVyZWRcbiAgICBjb25zdCBoYXNMZWFmID0gdHAgKyBmbiArIGZwICsgdG4gPiAwO1xuICAgIGNvbnN0IHNpY2tPbmx5ID0gIWhhc0xlYWYgPyBNYXRoLm1heCgwLCBNYXRoLm1pbihUT1RBTCwgTWF0aC5yb3VuZCh0aGlzLnJldmVhbGVkQ291bnRzLnNpY2sgPz8gMCkpKSA6IDA7XG4gICAgY29uc3QgaGVhbHRoeU9ubHkgPSAhaGFzTGVhZiA/IE1hdGgubWF4KDAsIE1hdGgubWluKFRPVEFMIC0gc2lja09ubHksIE1hdGgucm91bmQodGhpcy5yZXZlYWxlZENvdW50cy5oZWFsdGh5ID8/IDApKSkgOiAwO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBUT1RBTDsgaSsrKSB7XG4gICAgICBsZXQgY29ob3J0OiBDb2hvcnRUeXBlID0gJ3BlbmRpbmcnO1xuICAgICAgaWYgKGhhc0xlYWYpIHtcbiAgICAgICAgLy8gUGxhY2UgVFAgYW5kIEZQIHJpZ2h0IG5leHQgdG8gZWFjaCBvdGhlciBpbiB0b3Agcm93cyBmb3IgaW5zdGFudCB2aXN1YWwgcmF0aW8gY29tcGFyaXNvbiFcbiAgICAgICAgaWYgKGkgPCB0cCkgY29ob3J0ID0gJ3RwJztcbiAgICAgICAgZWxzZSBpZiAoaSA8IHRwICsgZnApIGNvaG9ydCA9ICdmcCc7XG4gICAgICAgIGVsc2UgaWYgKGkgPCB0cCArIGZwICsgZm4pIGNvaG9ydCA9ICdmbic7XG4gICAgICAgIGVsc2UgaWYgKGkgPCB0cCArIGZwICsgZm4gKyB0bikgY29ob3J0ID0gJ3RuJztcbiAgICAgICAgZWxzZSBjb2hvcnQgPSAncGVuZGluZyc7XG4gICAgICB9IGVsc2UgaWYgKHNpY2tPbmx5ID4gMCB8fCBoZWFsdGh5T25seSA+IDApIHtcbiAgICAgICAgaWYgKGkgPCBzaWNrT25seSkgY29ob3J0ID0gJ2ZuJzsgLy8gQ29yYWwgc2ljayBwcmV2aWV3XG4gICAgICAgIGVsc2UgaWYgKGkgPCBzaWNrT25seSArIGhlYWx0aHlPbmx5KSBjb2hvcnQgPSAndG4nOyAvLyBTbGF0ZSBoZWFsdGh5IHByZXZpZXdcbiAgICAgICAgZWxzZSBjb2hvcnQgPSAncGVuZGluZyc7XG4gICAgICB9XG4gICAgICB0aGlzLnNsb3RzW2ldLmNvaG9ydCA9IGNvaG9ydDtcbiAgICAgIHRoaXMuc2xvdHNbaV0uY29uZmlybUNsZWFyZWQgPSBmYWxzZTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc3RlcChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5lbGFwc2VkICs9IGR0O1xuXG4gICAgaWYgKHRoaXMuc2NhbkxpbmVQb3MgPj0gMCkge1xuICAgICAgdGhpcy5zY2FuTGluZVBvcyArPSBkdCAqIDEuNDU7XG4gICAgICBpZiAodGhpcy5zY2FuTGluZVBvcyA+IDEuMTUpIHtcbiAgICAgICAgdGhpcy5zY2FuTGluZVBvcyA9IC0xO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmICh0aGlzLm91dGJyZWFrVXJnZW5jeSA+IDApIHtcbiAgICAgIGNvbnN0IHNwZWVkID0gMC43ICsgdGhpcy5vdXRicmVha1VyZ2VuY3kgKiAwLjk7XG4gICAgICB0aGlzLnB1bHNlUmluZyA9ICh0aGlzLnB1bHNlUmluZyArIGR0ICogc3BlZWQpICUgMTtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5jb25maXJtUGhhc2UgPT09ICd6b29taW5nJykge1xuICAgICAgdGhpcy5jb25maXJtVGltZXIgKz0gZHQ7XG4gICAgICB0aGlzLnpvb21Qcm9ncmVzcyA9IE1hdGgubWluKDEsIHRoaXMuem9vbVByb2dyZXNzICsgZHQgKiAyLjEpO1xuICAgICAgaWYgKHRoaXMuem9vbVByb2dyZXNzID49IDEpIHtcbiAgICAgICAgdGhpcy5jb25maXJtUGhhc2UgPSAnc2Nhbm5pbmcnO1xuICAgICAgICB0aGlzLmNvbmZpcm1UaW1lciA9IDA7XG4gICAgICAgIHRoaXMuc2NhbkxpbmVQb3MgPSAwO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5jb25maXJtUGhhc2UgPT09ICdzY2FubmluZycpIHtcbiAgICAgIHRoaXMuY29uZmlybVRpbWVyICs9IGR0O1xuICAgICAgaWYgKHRoaXMuY29uZmlybVRpbWVyID49IDAuODUpIHtcbiAgICAgICAgdGhpcy5jb25maXJtUGhhc2UgPSAnZG9uZSc7XG4gICAgICAgIGNvbnN0IGNiID0gdGhpcy5jb25maXJtQ2FsbGJhY2s7XG4gICAgICAgIHRoaXMuY29uZmlybUNhbGxiYWNrID0gbnVsbDtcbiAgICAgICAgaWYgKGNiKSBjYigpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnpvb21Qcm9ncmVzcyArPSAodGhpcy56b29tVGFyZ2V0IC0gdGhpcy56b29tUHJvZ3Jlc3MpICogTWF0aC5taW4oMSwgZHQgKiA4KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGdldEdyaWRMYXlvdXQoKSB7XG4gICAgY29uc3QgcGFkWCA9IDE0O1xuICAgIGNvbnN0IHBhZFkgPSAxNDtcbiAgICBjb25zdCBhdmFpbFcgPSBNYXRoLm1heCgxMDAsIHRoaXMud2lkdGggLSBwYWRYICogMik7XG4gICAgY29uc3QgYXZhaWxIID0gTWF0aC5tYXgoMTAwLCB0aGlzLmhlaWdodCAtIHBhZFkgKiAyKTtcbiAgICBjb25zdCBjZWxsVyA9IGF2YWlsVyAvIENPTFM7XG4gICAgY29uc3QgY2VsbEggPSBhdmFpbEggLyBST1dTO1xuICAgIHJldHVybiB7XG4gICAgICBvZmZzZXRYOiBwYWRYLFxuICAgICAgb2Zmc2V0WTogcGFkWSxcbiAgICAgIGNlbGxXLFxuICAgICAgY2VsbEgsXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgaXNDb2hvcnRIaWdobGlnaHRlZChjb2hvcnQ6IENvaG9ydFR5cGUpOiBib29sZWFuIHtcbiAgICBpZiAodGhpcy5ob3ZlcmVkQ29ob3J0ICYmIHRoaXMuaG92ZXJlZENvaG9ydCAhPT0gJ3BlbmRpbmcnKSB7XG4gICAgICByZXR1cm4gY29ob3J0ID09PSB0aGlzLmhvdmVyZWRDb2hvcnQ7XG4gICAgfVxuICAgIHN3aXRjaCAodGhpcy5oaWdobGlnaHQpIHtcbiAgICAgIGNhc2UgJ2FsbCc6XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgY2FzZSAnc2ljayc6XG4gICAgICAgIHJldHVybiBjb2hvcnQgPT09ICd0cCcgfHwgY29ob3J0ID09PSAnZm4nO1xuICAgICAgY2FzZSAnaGVhbHRoeSc6XG4gICAgICAgIHJldHVybiBjb2hvcnQgPT09ICdmcCcgfHwgY29ob3J0ID09PSAndG4nO1xuICAgICAgY2FzZSAncG9zaXRpdmVzJzpcbiAgICAgICAgcmV0dXJuIGNvaG9ydCA9PT0gJ3RwJyB8fCBjb2hvcnQgPT09ICdmcCc7XG4gICAgICBkZWZhdWx0OlxuICAgICAgICByZXR1cm4gY29ob3J0ID09PSB0aGlzLmhpZ2hsaWdodDtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyKCk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnNjYWxlKHRoaXMuZHByLCB0aGlzLmRwcik7XG5cbiAgICAvLyBDbGVhbiBjbGluaWNhbCBiYWNrZ3JvdW5kXG4gICAgY3R4LmZpbGxTdHlsZSA9IENPTE9SUy5iZztcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdGhpcy53aWR0aCwgdGhpcy5oZWlnaHQpO1xuXG4gICAgLy8gU3VidGxlIGRpYWdub3N0aWMgY29vcmRpbmF0ZSBncmlkIGxpbmVzXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTUsIDQxLCA1NSwgMC4wNDUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICBjb25zdCBzdGVwID0gMzI7XG4gICAgZm9yIChsZXQgeCA9IHN0ZXA7IHggPCB0aGlzLndpZHRoOyB4ICs9IHN0ZXApIHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oeCwgMCk7XG4gICAgICBjdHgubGluZVRvKHgsIHRoaXMuaGVpZ2h0KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG4gICAgZm9yIChsZXQgeSA9IHN0ZXA7IHkgPCB0aGlzLmhlaWdodDsgeSArPSBzdGVwKSB7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKDAsIHkpO1xuICAgICAgY3R4LmxpbmVUbyh0aGlzLndpZHRoLCB5KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICAvLyBFbWVyZ2VuY3kgT3V0YnJlYWsgc29mdCByYWRhciB3YXJuaW5nIHB1bHNlXG4gICAgaWYgKHRoaXMub3V0YnJlYWtVcmdlbmN5ID4gMCAmJiAhdGhpcy50aXRsZURlbW9Nb2RlKSB7XG4gICAgICBjb25zdCBjeCA9IHRoaXMud2lkdGggKiAwLjU7XG4gICAgICBjb25zdCBjeSA9IHRoaXMuaGVpZ2h0ICogMC41O1xuICAgICAgY29uc3QgbWF4UiA9IE1hdGguaHlwb3QoY3gsIGN5KTtcbiAgICAgIGNvbnN0IHIgPSB0aGlzLnB1bHNlUmluZyAqIG1heFI7XG4gICAgICBjb25zdCBhbHBoYSA9ICgxIC0gdGhpcy5wdWxzZVJpbmcpICogKDAuMTQgKyB0aGlzLm91dGJyZWFrVXJnZW5jeSAqIDAuMTQpO1xuICAgICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChjeCwgY3ksIE1hdGgubWF4KDEsIHIgLSAzNCksIGN4LCBjeSwgciArIDYpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMjQ0LCA2MywgOTQsIDApJyk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgwLjcsIGByZ2JhKDI0NCwgNjMsIDk0LCAke2FscGhhLnRvRml4ZWQoMyl9KWApO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMjQ0LCA2MywgOTQsIDApJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICAgIGN0eC5maWxsUmVjdCgwLCAwLCB0aGlzLndpZHRoLCB0aGlzLmhlaWdodCk7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuem9vbVByb2dyZXNzIDwgMC45OSkge1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGlmICh0aGlzLnpvb21Qcm9ncmVzcyA+IDAuMDEpIHtcbiAgICAgICAgY3R4Lmdsb2JhbEFscGhhID0gTWF0aC5tYXgoMCwgMSAtIHRoaXMuem9vbVByb2dyZXNzICogMS40KTtcbiAgICAgIH1cbiAgICAgIHRoaXMucmVuZGVyRnVsbE1hdHJpeChjdHgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICBpZiAodGhpcy56b29tUHJvZ3Jlc3MgPiAwLjA1KSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gTWF0aC5taW4oMSwgdGhpcy56b29tUHJvZ3Jlc3MgKiAxLjI1KTtcbiAgICAgIHRoaXMucmVuZGVyUG9zaXRpdmVDb2hvcnRab29tKGN0eCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIERpYWdub3N0aWMgc2NhbmxpbmUgc3dlZXBcbiAgICBpZiAodGhpcy5zY2FuTGluZVBvcyA+PSAwICYmIHRoaXMuc2NhbkxpbmVQb3MgPD0gMS4wNSkge1xuICAgICAgY29uc3Qgc3kgPSB0aGlzLnNjYW5MaW5lUG9zICogdGhpcy5oZWlnaHQ7XG4gICAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIHN5IC0gMjQsIDAsIHN5ICsgNik7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgxMywgMTQ4LCAxMzYsIDApJyk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgwLjgsICdyZ2JhKDEzLCAxNDgsIDEzNiwgMC4yOCknKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDEzLCAxNDgsIDEzNiwgMC43NSknKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgICAgY3R4LmZpbGxSZWN0KDAsIHN5IC0gMjQsIHRoaXMud2lkdGgsIDMwKTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJGdWxsTWF0cml4KGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEKTogdm9pZCB7XG4gICAgY29uc3QgeyBvZmZzZXRYLCBvZmZzZXRZLCBjZWxsVywgY2VsbEggfSA9IHRoaXMuZ2V0R3JpZExheW91dCgpO1xuICAgIGNvbnN0IGljb25TaXplID0gTWF0aC5taW4oY2VsbFcsIGNlbGxIKSAqIDAuNzY7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IFRPVEFMOyBpKyspIHtcbiAgICAgIGNvbnN0IHNsb3QgPSB0aGlzLnNsb3RzW2ldO1xuICAgICAgY29uc3QgY3ggPSBvZmZzZXRYICsgKHNsb3QuY29sICsgMC41KSAqIGNlbGxXO1xuICAgICAgY29uc3QgY3kgPSBvZmZzZXRZICsgKHNsb3Qucm93ICsgMC41KSAqIGNlbGxIO1xuXG4gICAgICBsZXQgYWxwaGEgPSAxO1xuICAgICAgbGV0IHNjYWxlID0gMTtcblxuICAgICAgaWYgKHRoaXMudGl0bGVEZW1vTW9kZSkge1xuICAgICAgICBjb25zdCB3YXZlID0gTWF0aC5zaW4odGhpcy5lbGFwc2VkICogMi4yIC0gc2xvdC5jb2wgKiAwLjE2IC0gc2xvdC5yb3cgKiAwLjE0KTtcbiAgICAgICAgc2NhbGUgPSAwLjkyICsgd2F2ZSAqIDAuMDg7XG4gICAgICAgIGlmIChzbG90LmNvaG9ydCA9PT0gJ3RwJyB8fCBzbG90LmNvaG9ydCA9PT0gJ2ZwJykge1xuICAgICAgICAgIHNjYWxlID0gMS4xNSArIE1hdGguc2luKHRoaXMuZWxhcHNlZCAqIDQuMCkgKiAwLjA4O1xuICAgICAgICB9XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBhY3RpdmUgPSB0aGlzLmlzQ29ob3J0SGlnaGxpZ2h0ZWQoc2xvdC5jb2hvcnQpO1xuICAgICAgICBhbHBoYSA9IGFjdGl2ZSA/IDEgOiAwLjE2O1xuICAgICAgICBpZiAoYWN0aXZlICYmICh0aGlzLmhpZ2hsaWdodCAhPT0gJ2FsbCcgfHwgdGhpcy5ob3ZlcmVkQ29ob3J0KSkge1xuICAgICAgICAgIHNjYWxlID0gMS4xNDtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICB0aGlzLmRyYXdQZXJzb25JY29uKGN0eCwgY3gsIGN5LCBpY29uU2l6ZSAqIHNjYWxlLCBzbG90LmNvaG9ydCwgYWxwaGEsIGZhbHNlKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclBvc2l0aXZlQ29ob3J0Wm9vbShjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5hY3RpdmVDYXNlKSByZXR1cm47XG4gICAgY29uc3QgcG9zaXRpdmVzID0gdGhpcy5zbG90cy5maWx0ZXIoKHMpID0+IHMuY29ob3J0ID09PSAndHAnIHx8IHMuY29ob3J0ID09PSAnZnAnKTtcbiAgICBjb25zdCBjb3VudCA9IHBvc2l0aXZlcy5sZW5ndGg7XG4gICAgaWYgKGNvdW50ID09PSAwKSByZXR1cm47XG5cbiAgICAvLyBIZWFkZXIgYmFkZ2UgaW5zaWRlIGNhbnZhcyBmb3Igem9vbWVkIGNvbmZpcm1hdG9yeSBjb2hvcnRcbiAgICBjb25zdCB0b3BCYW5kID0gMzg7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDE1LCA0MSwgNTUsIDAuOSknO1xuICAgIGN0eC5mb250ID0gJzcwMCAxM3B4IFwiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWYnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gICAgY29uc3QgdHBDb3VudCA9IHBvc2l0aXZlcy5maWx0ZXIoKHApID0+IHAuY29ob3J0ID09PSAndHAnKS5sZW5ndGg7XG4gICAgY29uc3QgZnBDb3VudCA9IHBvc2l0aXZlcy5sZW5ndGggLSB0cENvdW50O1xuICAgIGNvbnN0IGxhYmVsID0gdGhpcy5jb25maXJtUGhhc2UgPT09ICdkb25lJ1xuICAgICAgPyBgQ09ORklSTUFUT1JZIFJFU1VMVDogJHt0cENvdW50fSBUcnVlIFBvc2l0aXZlcyBsb2NrZWQgaW4gXHUyMDIyIEZhbHNlIFBvc2l0aXZlcyBjbGVhcmVkYFxuICAgICAgOiBgWk9PTUVEIFBPU0lUSVZFIENPSE9SVCAoJHtjb3VudH0gcGVvcGxlOiAke3RwQ291bnR9IFNpY2sgKyAke2ZwQ291bnR9IEhlYWx0aHkgRmFsc2UgUG9zaXRpdmVzKWA7XG4gICAgY3R4LmZpbGxUZXh0KGxhYmVsLCAxNiwgMjQpO1xuXG4gICAgY29uc3QgcGFkWCA9IDIwO1xuICAgIGNvbnN0IHBhZFkgPSB0b3BCYW5kICsgODtcbiAgICBjb25zdCBhdmFpbFcgPSBNYXRoLm1heCgxMjAsIHRoaXMud2lkdGggLSBwYWRYICogMik7XG4gICAgY29uc3QgYXZhaWxIID0gTWF0aC5tYXgoMTAwLCB0aGlzLmhlaWdodCAtIHBhZFkgLSAxNik7XG5cbiAgICAvLyBDaG9vc2UgdGlkeSBncmlkIGRpbWVuc2lvbnMgZm9yIHRoZSBwb3NpdGl2ZSBjb2hvcnRcbiAgICBjb25zdCBhc3BlY3QgPSBhdmFpbFcgLyBhdmFpbEg7XG4gICAgbGV0IGNvbHMgPSBNYXRoLm1heCgyLCBNYXRoLmNlaWwoTWF0aC5zcXJ0KGNvdW50ICogYXNwZWN0KSkpO1xuICAgIGxldCByb3dzID0gTWF0aC5tYXgoMSwgTWF0aC5jZWlsKGNvdW50IC8gY29scykpO1xuICAgIHdoaWxlICgoY29scyAtIDEpICogcm93cyA+PSBjb3VudCAmJiBjb2xzID4gMikgY29scy0tO1xuXG4gICAgY29uc3QgY2VsbFcgPSBhdmFpbFcgLyBjb2xzO1xuICAgIGNvbnN0IGNlbGxIID0gYXZhaWxIIC8gcm93cztcbiAgICBjb25zdCBpY29uU2l6ZSA9IE1hdGgubWluKGNlbGxXLCBjZWxsSCwgNTQpICogMC43MjtcblxuICAgIHBvc2l0aXZlcy5mb3JFYWNoKChzbG90LCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IGMgPSBpZHggJSBjb2xzO1xuICAgICAgY29uc3QgciA9IE1hdGguZmxvb3IoaWR4IC8gY29scyk7XG4gICAgICBjb25zdCBjeCA9IHBhZFggKyAoYyArIDAuNSkgKiBjZWxsVztcbiAgICAgIGNvbnN0IGN5ID0gcGFkWSArIChyICsgMC41KSAqIGNlbGxIO1xuXG4gICAgICBjb25zdCBjbGVhcmVkID0gdGhpcy5jb25maXJtUGhhc2UgPT09ICdkb25lJyAmJiBzbG90LmNvbmZpcm1DbGVhcmVkO1xuICAgICAgY29uc3Qgc2Nhbm5pbmdDbGVhcmVkID1cbiAgICAgICAgdGhpcy5jb25maXJtUGhhc2UgPT09ICdzY2FubmluZycgJiZcbiAgICAgICAgc2xvdC5jb25maXJtQ2xlYXJlZCAmJlxuICAgICAgICB0aGlzLnNjYW5MaW5lUG9zICogdGhpcy5oZWlnaHQgPiBjeTtcblxuICAgICAgY29uc3QgaXNDbGVhcmVkID0gY2xlYXJlZCB8fCBzY2FubmluZ0NsZWFyZWQ7XG4gICAgICBjb25zdCBhbHBoYSA9IGlzQ2xlYXJlZCA/IDAuMjggOiAxO1xuICAgICAgY29uc3QgcG9wID0gIWlzQ2xlYXJlZCAmJiB0aGlzLmNvbmZpcm1QaGFzZSA9PT0gJ2RvbmUnICYmIHNsb3QuY29ob3J0ID09PSAndHAnXG4gICAgICAgID8gMS4xMiArIE1hdGguc2luKHRoaXMuZWxhcHNlZCAqIDUpICogMC4wNFxuICAgICAgICA6IDE7XG5cbiAgICAgIHRoaXMuZHJhd1BlcnNvbkljb24oY3R4LCBjeCwgY3ksIGljb25TaXplICogcG9wLCBzbG90LmNvaG9ydCwgYWxwaGEsIGlzQ2xlYXJlZCk7XG5cbiAgICAgIC8vIERyYXcgY3Jpc3AgY2hlY2ttYXJrL2NsZWFyZWQgcmluZyBvbiBlbGltaW5hdGVkIGZhbHNlIHBvc2l0aXZlc1xuICAgICAgaWYgKGlzQ2xlYXJlZCAmJiBpY29uU2l6ZSA+PSAxNCkge1xuICAgICAgICBjdHguc2F2ZSgpO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzBkOTQ4OCc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8oY3ggLSBpY29uU2l6ZSAqIDAuMjUsIGN5KTtcbiAgICAgICAgY3R4LmxpbmVUbyhjeCAtIGljb25TaXplICogMC4wNSwgY3kgKyBpY29uU2l6ZSAqIDAuMjIpO1xuICAgICAgICBjdHgubGluZVRvKGN4ICsgaWNvblNpemUgKiAwLjI4LCBjeSAtIGljb25TaXplICogMC4yMik7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BlcnNvbkljb24oXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgY3g6IG51bWJlcixcbiAgICBjeTogbnVtYmVyLFxuICAgIHNpemU6IG51bWJlcixcbiAgICBjb2hvcnQ6IENvaG9ydFR5cGUsXG4gICAgYWxwaGE6IG51bWJlcixcbiAgICBjbGVhcmVkOiBib29sZWFuLFxuICApOiB2b2lkIHtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IGFscGhhO1xuXG4gICAgY29uc3QgaGFzUG9zaXRpdmVSaW5nID0gIWNsZWFyZWQgJiYgKGNvaG9ydCA9PT0gJ3RwJyB8fCBjb2hvcnQgPT09ICdmcCcpO1xuICAgIGxldCBmaWxsID0gQ09MT1JTLnBlbmRpbmc7XG4gICAgaWYgKGNsZWFyZWQpIHtcbiAgICAgIGZpbGwgPSBDT0xPUlMuY2xlYXJlZEZpbGw7XG4gICAgfSBlbHNlIGlmIChjb2hvcnQgPT09ICd0cCcpIHtcbiAgICAgIGZpbGwgPSBDT0xPUlMudHBGaWxsO1xuICAgIH0gZWxzZSBpZiAoY29ob3J0ID09PSAnZm4nKSB7XG4gICAgICBmaWxsID0gQ09MT1JTLmZuRmlsbDtcbiAgICB9IGVsc2UgaWYgKGNvaG9ydCA9PT0gJ2ZwJykge1xuICAgICAgZmlsbCA9IENPTE9SUy5mcEZpbGw7XG4gICAgfSBlbHNlIGlmIChjb2hvcnQgPT09ICd0bicpIHtcbiAgICAgIGZpbGwgPSBDT0xPUlMudG5GaWxsO1xuICAgIH1cblxuICAgIC8vIFBvc2l0aXZlIHRlc3QgYW1iZXIgaGFsby9yaW5nXG4gICAgaWYgKGhhc1Bvc2l0aXZlUmluZykge1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhjeCwgY3ksIHNpemUgKiAwLjU4LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbFN0eWxlID0gY29ob3J0ID09PSAndHAnID8gJ3JnYmEoMjQ1LCAxNTgsIDExLCAwLjIyKScgOiAncmdiYSgyNDUsIDE1OCwgMTEsIDAuMTYpJztcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBDT0xPUlMudHBSaW5nO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMiwgc2l6ZSAqIDAuMTMpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIENyaXNwIG1pbmltYWxpc3QgcGVyc29uIHNpbGhvdWV0dGUgKGhlYWQgKyBzaG91bGRlcnMpXG4gICAgY29uc3QgaGVhZFIgPSBNYXRoLm1heCgxLjQsIHNpemUgKiAwLjIpO1xuICAgIGNvbnN0IGhlYWRZID0gY3kgLSBzaXplICogMC4yO1xuICAgIGN0eC5maWxsU3R5bGUgPSBmaWxsO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKGN4LCBoZWFkWSwgaGVhZFIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gUm91bmRlZCBzaG91bGRlcnMgLyB0b3JzbyBjYXBzdWxlXG4gICAgY29uc3QgYm9keVcgPSBNYXRoLm1heCgyLjYsIHNpemUgKiAwLjQ2KTtcbiAgICBjb25zdCBib2R5SCA9IE1hdGgubWF4KDIuNiwgc2l6ZSAqIDAuMzYpO1xuICAgIGNvbnN0IGJvZHlUb3AgPSBjeSArIHNpemUgKiAwLjAzO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucm91bmRSZWN0KGN4IC0gYm9keVcgKiAwLjUsIGJvZHlUb3AsIGJvZHlXLCBib2R5SCwgW2JvZHlXICogMC40NSwgYm9keVcgKiAwLjQ1LCAyLCAyXSk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIFN1YnRsZSBkYXNoZWQgcmluZyBvbiBGYWxzZSBOZWdhdGl2ZXMgd2hlbiBoaWdobGlnaHRlZCBvciBsYXJnZVxuICAgIGlmICghY2xlYXJlZCAmJiBjb2hvcnQgPT09ICdmbicgJiYgc2l6ZSA+PSA4KSB7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyMjUsIDI5LCA3MiwgMC41NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgICBjdHguc2V0TGluZURhc2goWzIsIDJdKTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoY3gsIGN5LCBzaXplICogMC41NCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwdWJsaWMgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLnJlc2l6ZU9ic2VydmVyPy5kaXNjb25uZWN0KCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSwgcmVnaXN0ZXJBdXRvU2F2ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgQ0FTRVMgfSBmcm9tICcuL2Nhc2VzJztcbmltcG9ydCB0eXBlIHsgU2F2ZURhdGEgfSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgU0FWRV9LRVkgPSAnYmFzZV9yYXRlX2NsaW5pY19wcm9ncmVzc192MSc7XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX1NBVkU6IFNhdmVEYXRhID0ge1xuICBzY2hlbWFWZXJzaW9uOiAxLFxuICB0b3RhbFN0YXJzOiAwLFxuICBiZXN0U2NvcmU6IDAsXG4gIGNhc2VTdGFyczoge30sXG4gIGxhc3RDYXNlSWQ6ICdnZW4tMScsXG59O1xuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZENsaW5pY1NhdmUoKTogUHJvbWlzZTxTYXZlRGF0YT4ge1xuICBjb25zdCByYXcgPSBhd2FpdCBsb2FkU3RhdGU8UGFydGlhbDxTYXZlRGF0YT4gfCBudWxsPihTQVZFX0tFWSwgbnVsbCk7XG4gIGlmICghcmF3IHx8IHR5cGVvZiByYXcgIT09ICdvYmplY3QnKSB7XG4gICAgcmV0dXJuIHsgLi4uREVGQVVMVF9TQVZFLCBjYXNlU3RhcnM6IHt9IH07XG4gIH1cblxuICBjb25zdCB2YWxpZENhc2VJZHMgPSBuZXcgU2V0KENBU0VTLm1hcCgoYykgPT4gYy5pZCkpO1xuICBjb25zdCBjbGVhbkNhc2VTdGFyczogUmVjb3JkPHN0cmluZywgbnVtYmVyPiA9IHt9O1xuICBpZiAocmF3LmNhc2VTdGFycyAmJiB0eXBlb2YgcmF3LmNhc2VTdGFycyA9PT0gJ29iamVjdCcpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhyYXcuY2FzZVN0YXJzKSkge1xuICAgICAgaWYgKHZhbGlkQ2FzZUlkcy5oYXMoaykgJiYgdHlwZW9mIHYgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZSh2KSkge1xuICAgICAgICBjbGVhbkNhc2VTdGFyc1trXSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDMsIE1hdGgucm91bmQodikpKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBjb21wdXRlZFN0YXJzID0gT2JqZWN0LnZhbHVlcyhjbGVhbkNhc2VTdGFycykucmVkdWNlKChhY2MsIG4pID0+IGFjYyArIG4sIDApO1xuICBjb25zdCBsYXN0Q2FzZUlkID0gdHlwZW9mIHJhdy5sYXN0Q2FzZUlkID09PSAnc3RyaW5nJyAmJiB2YWxpZENhc2VJZHMuaGFzKHJhdy5sYXN0Q2FzZUlkKVxuICAgID8gcmF3Lmxhc3RDYXNlSWRcbiAgICA6IERFRkFVTFRfU0FWRS5sYXN0Q2FzZUlkO1xuXG4gIHJldHVybiB7XG4gICAgc2NoZW1hVmVyc2lvbjogMSxcbiAgICB0b3RhbFN0YXJzOiBjb21wdXRlZFN0YXJzLFxuICAgIGJlc3RTY29yZTogdHlwZW9mIHJhdy5iZXN0U2NvcmUgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZShyYXcuYmVzdFNjb3JlKVxuICAgICAgPyBNYXRoLm1heCgwLCBNYXRoLnJvdW5kKHJhdy5iZXN0U2NvcmUpKVxuICAgICAgOiAwLFxuICAgIGNhc2VTdGFyczogY2xlYW5DYXNlU3RhcnMsXG4gICAgbGFzdENhc2VJZCxcbiAgfTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RDbGluaWNTYXZlKGRhdGE6IFNhdmVEYXRhKTogUHJvbWlzZTx2b2lkPiB7XG4gIHRyeSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKFNBVkVfS0VZLCBkYXRhKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIHN0b3JhZ2UgZXJyb3JzIGluIHJlc3RyaWN0ZWQgZW52aXJvbm1lbnRzXG4gIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGF0dGFjaENsaW5pY0F1dG9TYXZlKGdldFNuYXBzaG90OiAoKSA9PiBTYXZlRGF0YSk6ICgpID0+IHZvaWQge1xuICByZXR1cm4gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgICAoKSA9PiAoeyBbU0FWRV9LRVldOiBnZXRTbmFwc2hvdCgpIH0pLFxuICAgIHsgaW50ZXJ2YWxNczogMTIwMDAgfSxcbiAgKTtcbn1cbiIsICJpbXBvcnQgeyBDbGluaWNBdWRpbyB9IGZyb20gJy4vYXVkaW8nO1xuaW1wb3J0IHsgQ0FTRVMsIERFUEFSVE1FTlRTLCBnZXRDYXNlQnlJZCwgZ2V0Q2FzZXNGb3JEZXBhcnRtZW50LCBnZXREZXBhcnRtZW50QnlJZCB9IGZyb20gJy4vY2FzZXMnO1xuaW1wb3J0IHsgQ29ob3J0R3JpZENhbnZhcywgdHlwZSBHcmlkSW5zcGVjdEluZm8gfSBmcm9tICcuL2dyaWRDYW52YXMnO1xuaW1wb3J0IHsgYXR0YWNoQ2xpbmljQXV0b1NhdmUsIERFRkFVTFRfU0FWRSwgbG9hZENsaW5pY1NhdmUsIHBlcnNpc3RDbGluaWNTYXZlIH0gZnJvbSAnLi9zdG9yYWdlJztcbmltcG9ydCB0eXBlIHtcbiAgQ2FzZURlZmluaXRpb24sXG4gIENhc2VQaGFzZSxcbiAgR2FtZUhhbmRsZSxcbiAgSGlnaGxpZ2h0R3JvdXAsXG4gIFNhdmVEYXRhLFxuICBTY3JlZW5TdGF0ZSxcbiAgVHJlZUZpZWxkLFxuICBUcmVlVmFsdWVzLFxufSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgVFJFRV9GSUVMRFM6IFRyZWVGaWVsZFtdID0gWydzaWNrJywgJ2hlYWx0aHknLCAndHAnLCAnZm4nLCAnZnAnLCAndG4nXTtcblxuY2xhc3MgQmFzZVJhdGVDbGluaWNBcHAge1xuICBwcml2YXRlIGF1ZGlvID0gbmV3IENsaW5pY0F1ZGlvKCk7XG4gIHByaXZhdGUgZ3JpZDogQ29ob3J0R3JpZENhbnZhcztcbiAgcHJpdmF0ZSBzYXZlOiBTYXZlRGF0YSA9IHsgLi4uREVGQVVMVF9TQVZFLCBjYXNlU3RhcnM6IHt9IH07XG5cbiAgcHJpdmF0ZSBzY3JlZW46IFNjcmVlblN0YXRlID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBwaGFzZTogQ2FzZVBoYXNlID0gJ3RyZWUnO1xuICBwcml2YXRlIGFjdGl2ZUNhc2U6IENhc2VEZWZpbml0aW9uID0gQ0FTRVNbMF07XG4gIHByaXZhdGUgc2NvcmUgPSAwO1xuICBwcml2YXRlIGxpdmVzID0gMztcbiAgcHJpdmF0ZSBtaXN0YWtlcyA9IDA7XG4gIHByaXZhdGUgaGludHNVc2VkID0gMDtcbiAgcHJpdmF0ZSBoaWdobGlnaHQ6IEhpZ2hsaWdodEdyb3VwID0gJ2FsbCc7XG5cbiAgcHJpdmF0ZSB0aW1lUmVtYWluaW5nOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBvdXRicmVha1B1bHNlQWNjdW0gPSAwO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIHJhZklkID0gMDtcbiAgcHJpdmF0ZSBsYXN0VHMgPSAwO1xuICBwcml2YXRlIGdhbWVwYWRDb29sZG93biA9IDA7XG5cbiAgLy8gRE9NIGVsZW1lbnRzXG4gIHByaXZhdGUgZWxEZXB0TGFiZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWRlcHQtbGFiZWwnKSE7XG4gIHByaXZhdGUgZWxDYXNlTmFtZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtY2FzZS1uYW1lJykhO1xuICBwcml2YXRlIGVsU3RhcnMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXN0YXJzJykhO1xuICBwcml2YXRlIGVsU2NvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXNjb3JlJykhO1xuICBwcml2YXRlIGVsVGltZXJQaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC10aW1lci1waWxsJykhO1xuICBwcml2YXRlIGVsVGltZXJWYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXRpbWVyLXZhbHVlJykhO1xuICBwcml2YXRlIGVsTXV0ZUljb24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbXV0ZS1pY29uJykhO1xuXG4gIHByaXZhdGUgZWxNYXRyaXhUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtYXRyaXgtdGl0bGUnKSE7XG4gIHByaXZhdGUgZWxQaGFzZUJhZGdlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21hdHJpeC1waGFzZS1iYWRnZScpITtcbiAgcHJpdmF0ZSBlbENhbGxvdXQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ3JpZC1jYWxsb3V0JykhO1xuXG4gIHByaXZhdGUgZWxMZWdUcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZWctdHAnKSE7XG4gIHByaXZhdGUgZWxMZWdGcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZWctZnAnKSE7XG4gIHByaXZhdGUgZWxMZWdGbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZWctZm4nKSE7XG4gIHByaXZhdGUgZWxMZWdUbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZWctdG4nKSE7XG5cbiAgcHJpdmF0ZSBlbEJyaWVmUHJldiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdicmllZi1wcmV2YWxlbmNlJykhO1xuICBwcml2YXRlIGVsQnJpZWZTZW5zID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2JyaWVmLXNlbnNpdGl2aXR5JykhO1xuICBwcml2YXRlIGVsQnJpZWZTcGVjID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2JyaWVmLXNwZWNpZmljaXR5JykhO1xuICBwcml2YXRlIGVsUmF0ZVNpY2sgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmF0ZS1zaWNrJykhO1xuICBwcml2YXRlIGVsUmF0ZUhlYWx0aHkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmF0ZS1oZWFsdGh5JykhO1xuXG4gIHByaXZhdGUgZWxUcmVlU2VjdGlvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0cmVlLXNlY3Rpb24nKSE7XG4gIHByaXZhdGUgZWxUcmVlQWN0aW9uQmFyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RyZWUtYWN0aW9uLWJhcicpITtcbiAgcHJpdmF0ZSBlbFBvc3RlcmlvclNlY3Rpb24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncG9zdGVyaW9yLXNlY3Rpb24nKSE7XG4gIHByaXZhdGUgZWxDb25maXJtU2VjdGlvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb25maXJtLXNlY3Rpb24nKSE7XG5cbiAgcHJpdmF0ZSBlbFBvc3RUcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwb3N0LXRwLW51bScpITtcbiAgcHJpdmF0ZSBlbFBvc3RGcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwb3N0LWZwLW51bScpITtcbiAgcHJpdmF0ZSBlbFBvc3RUb3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncG9zdC10b3QtbnVtJykhO1xuICBwcml2YXRlIGVsSW5wdXRQb3N0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2lucHV0LXBvc3RlcmlvcicpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBlbEZpcnN0UG9zdFZhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmaXJzdC1wb3N0LXZhbCcpITtcbiAgcHJpdmF0ZSBlbENvbmZpcm1TcGVjVmFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvbmZpcm0tc3BlYy12YWwnKSE7XG4gIHByaXZhdGUgZWxDZXJ0YWludHlQY3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2VydGFpbnR5LXBjdCcpITtcbiAgcHJpdmF0ZSBlbENlcnRhaW50eUZpbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2VydGFpbnR5LWZpbGwnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0blJ1bkNvbmZpcm0gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJ1bi1jb25maXJtJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxCdG5OZXh0Q2FzZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbmV4dC1jYXNlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBlbEZlZWRiYWNrQmFubmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZlZWRiYWNrLWJhbm5lcicpITtcbiAgcHJpdmF0ZSBlbEZlZWRiYWNrSWNvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmZWVkYmFjay1pY29uJykhO1xuICBwcml2YXRlIGVsRmVlZGJhY2tUZXh0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZlZWRiYWNrLXRleHQnKSE7XG5cbiAgcHJpdmF0ZSBlbFRpdGxlT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1vdmVybGF5JykhO1xuICBwcml2YXRlIGVsVGl0bGVDb250aW51ZU5vdGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtY29udGludWUtbm90ZScpITtcbiAgcHJpdmF0ZSBlbERlcHRNb2RhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkZXB0LW1vZGFsJykhO1xuICBwcml2YXRlIGVsRGVwdEdyaWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGVwdC1ncmlkJykhO1xuICBwcml2YXRlIGVsU3VtbWFyeU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtbWFyeS1vdmVybGF5JykhO1xuXG4gIHByaXZhdGUgdHJlZUlucHV0czogUmVjb3JkPFRyZWVGaWVsZCwgSFRNTElucHV0RWxlbWVudD47XG4gIHByaXZhdGUgdHJlZU5vZGVzOiBSZWNvcmQ8VHJlZUZpZWxkLCBIVE1MRWxlbWVudD47XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgY29uc3QgY2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dyaWQtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gICAgdGhpcy5ncmlkID0gbmV3IENvaG9ydEdyaWRDYW52YXMoY2FudmFzLCAoaW5mbykgPT4gdGhpcy5oYW5kbGVHcmlkSW5zcGVjdChpbmZvKSk7XG5cbiAgICB0aGlzLnRyZWVJbnB1dHMgPSB7XG4gICAgICBzaWNrOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaW5wdXQtc2ljaycpIGFzIEhUTUxJbnB1dEVsZW1lbnQsXG4gICAgICBoZWFsdGh5OiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaW5wdXQtaGVhbHRoeScpIGFzIEhUTUxJbnB1dEVsZW1lbnQsXG4gICAgICB0cDogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2lucHV0LXRwJykgYXMgSFRNTElucHV0RWxlbWVudCxcbiAgICAgIGZuOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaW5wdXQtZm4nKSBhcyBIVE1MSW5wdXRFbGVtZW50LFxuICAgICAgZnA6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdpbnB1dC1mcCcpIGFzIEhUTUxJbnB1dEVsZW1lbnQsXG4gICAgICB0bjogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2lucHV0LXRuJykgYXMgSFRNTElucHV0RWxlbWVudCxcbiAgICB9O1xuXG4gICAgdGhpcy50cmVlTm9kZXMgPSB7XG4gICAgICBzaWNrOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbm9kZS1zaWNrJykhLFxuICAgICAgaGVhbHRoeTogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ25vZGUtaGVhbHRoeScpISxcbiAgICAgIHRwOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbm9kZS10cCcpISxcbiAgICAgIGZuOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbm9kZS1mbicpISxcbiAgICAgIGZwOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbm9kZS1mcCcpISxcbiAgICAgIHRuOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbm9kZS10bicpISxcbiAgICB9O1xuXG4gICAgdGhpcy5iaW5kVUkoKTtcbiAgICB0aGlzLnJlZ2lzdGVyV2luZG93SGFuZGxlKCk7XG4gICAgdGhpcy5pbml0QXN5bmMoKTtcbiAgICB0aGlzLnN0YXJ0TG9vcCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBpbml0QXN5bmMoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRvY3VtZW50LmZvbnRzICYmIGRvY3VtZW50LmZvbnRzLnJlYWR5KSB7XG4gICAgICBhd2FpdCBkb2N1bWVudC5mb250cy5yZWFkeS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfVxuICAgIHRoaXMuc2F2ZSA9IGF3YWl0IGxvYWRDbGluaWNTYXZlKCk7XG4gICAgdGhpcy5lbFN0YXJzLnRleHRDb250ZW50ID0gU3RyaW5nKHRoaXMuc2F2ZS50b3RhbFN0YXJzKTtcbiAgICBpZiAodGhpcy5zYXZlLnRvdGFsU3RhcnMgPiAwKSB7XG4gICAgICB0aGlzLmVsVGl0bGVDb250aW51ZU5vdGUudGV4dENvbnRlbnQgPSBgU2F2ZWQgUHJvZ3Jlc3M6ICR7dGhpcy5zYXZlLnRvdGFsU3RhcnN9IFx1MjYwNSBQdWJsaWMgVHJ1c3QgXHUyMDIyIEJlc3QgU2NvcmUgJHt0aGlzLnNhdmUuYmVzdFNjb3JlfWA7XG4gICAgICB0aGlzLmVsVGl0bGVDb250aW51ZU5vdGUuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgfVxuICAgIGF0dGFjaENsaW5pY0F1dG9TYXZlKCgpID0+IHRoaXMuc2F2ZSk7XG4gICAgdGhpcy51cGRhdGVNdXRlVUkoKTtcbiAgICB0aGlzLmdyaWQuc2V0VGl0bGVEZW1vKHRydWUpO1xuICAgIHRoaXMuZ3JpZC5yZW5kZXIoKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZFVJKCk6IHZvaWQge1xuICAgIC8vIFN0YXJ0IENUQVxuICAgIGNvbnN0IHN0YXJ0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydCcpITtcbiAgICBzdGFydEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc3RhcnRHYW1lKCkpO1xuXG4gICAgLy8gTXV0ZSB0b2dnbGVcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMudXBkYXRlTXV0ZVVJKCk7XG4gICAgfSk7XG5cbiAgICAvLyBEZXBhcnRtZW50cyBtb2RhbFxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZGVwYXJ0bWVudHMnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NsaWNrJywgMC41NSk7XG4gICAgICB0aGlzLm9wZW5EZXB0TW9kYWwoKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNsb3NlLWRlcHQnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NsaWNrJywgMC41KTtcbiAgICAgIHRoaXMuZWxEZXB0TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfSk7XG5cbiAgICAvLyBTdGVwcGVyICsvLSBidXR0b25zXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJy5zdGVwLWJ0bicpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICBpZiAodGhpcy5waGFzZSAhPT0gJ3RyZWUnKSByZXR1cm47XG4gICAgICAgIGNvbnN0IGZpZWxkID0gYnRuLmRhdGFzZXQuZmllbGQgYXMgVHJlZUZpZWxkO1xuICAgICAgICBjb25zdCBkZWx0YSA9IE51bWJlcihidG4uZGF0YXNldC5kZWx0YSB8fCAnMCcpO1xuICAgICAgICBjb25zdCBpbnB1dCA9IHRoaXMudHJlZUlucHV0c1tmaWVsZF07XG4gICAgICAgIGNvbnN0IGN1cnJlbnQgPSBpbnB1dC52YWx1ZSA9PT0gJycgPyAwIDogTnVtYmVyKGlucHV0LnZhbHVlKTtcbiAgICAgICAgY29uc3QgbmV4dCA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEwMDAsIGN1cnJlbnQgKyBkZWx0YSkpO1xuICAgICAgICBpbnB1dC52YWx1ZSA9IFN0cmluZyhuZXh0KTtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdjbGljaycsIDAuNDUpO1xuICAgICAgICB0aGlzLnN5bmNUcmVlUHJldmlldygpO1xuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICAvLyBEaXJlY3QgbnVtZXJpYyBpbnB1dCBjaGFuZ2VzXG4gICAgZm9yIChjb25zdCBmaWVsZCBvZiBUUkVFX0ZJRUxEUykge1xuICAgICAgY29uc3QgaW5wdXQgPSB0aGlzLnRyZWVJbnB1dHNbZmllbGRdO1xuICAgICAgaW5wdXQuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICAgIHRoaXMudHJlZU5vZGVzW2ZpZWxkXS5jbGFzc0xpc3QucmVtb3ZlKCd3cm9uZycpO1xuICAgICAgICB0aGlzLnN5bmNUcmVlUHJldmlldygpO1xuICAgICAgfSk7XG4gICAgICBpbnB1dC5hZGRFdmVudExpc3RlbmVyKCdmb2N1cycsICgpID0+IHtcbiAgICAgICAgdGhpcy5zZXRIaWdobGlnaHQoZmllbGQpO1xuICAgICAgfSk7XG4gICAgICBpbnB1dC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIHRoaXMudmVyaWZ5VHJlZSgpO1xuICAgICAgICB9XG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBIb3ZlciAmIGNsaWNrIG9uIHRyZWUgbm9kZXMgKyBmb3JtdWxhIGNhcmQgdG8gaGlnaGxpZ2h0IGNvcnJlc3BvbmRpbmcgaWNvbnMgb24gdGhlIDEsMDAwLXBlcnNvbiBncmlkXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJ1tkYXRhLWdyb3VwXScpLmZvckVhY2goKGVsKSA9PiB7XG4gICAgICBjb25zdCBncnAgPSBlbC5kYXRhc2V0Lmdyb3VwIGFzIEhpZ2hsaWdodEdyb3VwO1xuICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmVudGVyJywgKCkgPT4ge1xuICAgICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykgdGhpcy5zZXRIaWdobGlnaHQoZ3JwKTtcbiAgICAgIH0pO1xuICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmxlYXZlJywgKCkgPT4ge1xuICAgICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykgdGhpcy5zZXRIaWdobGlnaHQoJ2FsbCcpO1xuICAgICAgfSk7XG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICAgICAgY29uc3QgbmV4dCA9IHRoaXMuaGlnaGxpZ2h0ID09PSBncnAgPyAnYWxsJyA6IGdycDtcbiAgICAgICAgdGhpcy5zZXRIaWdobGlnaHQobmV4dCk7XG4gICAgICB9KTtcbiAgICB9KTtcblxuICAgIC8vIFZlcmlmeSBUcmVlXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi12ZXJpZnktdHJlZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMudmVyaWZ5VHJlZSgpKTtcblxuICAgIC8vIEhpbnQgYnV0dG9uXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1oaW50JykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5naXZlSGludCgpKTtcblxuICAgIC8vIFZlcmlmeSBQb3N0ZXJpb3JcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXZlcmlmeS1wb3N0ZXJpb3InKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnZlcmlmeVBvc3RlcmlvcigpKTtcbiAgICB0aGlzLmVsSW5wdXRQb3N0LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy52ZXJpZnlQb3N0ZXJpb3IoKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIC8vIFNlY29uZCBDb25maXJtYXRvcnkgVGVzdFxuICAgIHRoaXMuZWxCdG5SdW5Db25maXJtLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5ydW5Db25maXJtYXRvcnlUZXN0KCkpO1xuICAgIHRoaXMuZWxCdG5OZXh0Q2FzZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMub3BlblN1bW1hcnlPck5leHQoKSk7XG5cbiAgICAvLyBTdW1tYXJ5IG92ZXJsYXkgYWN0aW9uc1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3VtbWFyeS1yZXRyeScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheSgnY2xpY2snLCAwLjU1KTtcbiAgICAgIHRoaXMuZWxTdW1tYXJ5T3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMubG9hZENhc2UodGhpcy5hY3RpdmVDYXNlLmlkKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN1bW1hcnktbmV4dCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheSgnY2xpY2snLCAwLjU1KTtcbiAgICAgIHRoaXMuZWxTdW1tYXJ5T3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuYWR2YW5jZVRvTmV4dENhc2UoKTtcbiAgICB9KTtcblxuICAgIC8vIEtleWJvYXJkIHNob3J0Y3V0c1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICAgIGlmIChlLmtleS50b0xvd2VyQ2FzZSgpID09PSAnbScgJiYgZG9jdW1lbnQuYWN0aXZlRWxlbWVudD8udGFnTmFtZSAhPT0gJ0lOUFVUJykge1xuICAgICAgICB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgICAgdGhpcy51cGRhdGVNdXRlVUkoKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdFc2NhcGUnKSB7XG4gICAgICAgIHRoaXMuZWxEZXB0TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHN0YXJ0R2FtZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgdGhpcy5hdWRpby5wbGF5KCdicmFuY2hfb2snLCAwLjY1KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYXBwJyk/LmNsYXNzTGlzdC5yZW1vdmUoJ2lzLXRpdGxlJyk7XG4gICAgdGhpcy5lbFRpdGxlT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLmxvYWRDYXNlKHRoaXMuc2F2ZS5sYXN0Q2FzZUlkIHx8IENBU0VTWzBdLmlkKTtcbiAgfVxuXG4gIHB1YmxpYyBsb2FkQ2FzZShjYXNlSWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IGMgPSBnZXRDYXNlQnlJZChjYXNlSWQpO1xuICAgIGNvbnN0IGRlcHQgPSBnZXREZXBhcnRtZW50QnlJZChjLmRlcGFydG1lbnRJZCk7XG4gICAgdGhpcy5hY3RpdmVDYXNlID0gYztcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLnBoYXNlID0gJ3RyZWUnO1xuICAgIHRoaXMubWlzdGFrZXMgPSAwO1xuICAgIHRoaXMuaGludHNVc2VkID0gMDtcbiAgICB0aGlzLmhpZ2hsaWdodCA9ICdhbGwnO1xuICAgIHRoaXMudGltZVJlbWFpbmluZyA9IGMub3V0YnJlYWtTZWNvbmRzO1xuICAgIHRoaXMub3V0YnJlYWtQdWxzZUFjY3VtID0gMDtcblxuICAgIC8vIFVwZGF0ZSBIVUQgJiBCcmllZlxuICAgIHRoaXMuZWxEZXB0TGFiZWwudGV4dENvbnRlbnQgPSBkZXB0Lm5hbWU7XG4gICAgdGhpcy5lbENhc2VOYW1lLnRleHRDb250ZW50ID0gYCR7Yy5jb2RlfTogJHtjLnRpdGxlfWA7XG4gICAgdGhpcy5lbFN0YXJzLnRleHRDb250ZW50ID0gU3RyaW5nKHRoaXMuc2F2ZS50b3RhbFN0YXJzKTtcbiAgICB0aGlzLmVsU2NvcmUudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5zY29yZSk7XG5cbiAgICBjb25zdCBmcFBjdCA9IE1hdGgucm91bmQoKDEwMCAtIGMuc3BlY2lmaWNpdHlQY3QpICogMTApIC8gMTA7XG4gICAgdGhpcy5lbEJyaWVmUHJldi50ZXh0Q29udGVudCA9IGMucHJldmFsZW5jZUxhYmVsO1xuICAgIHRoaXMuZWxCcmllZlNlbnMudGV4dENvbnRlbnQgPSBgJHtjLnNlbnNpdGl2aXR5UGN0fSVgO1xuICAgIHRoaXMuZWxCcmllZlNwZWMudGV4dENvbnRlbnQgPSBgJHtjLnNwZWNpZmljaXR5UGN0fSUgKCR7ZnBQY3R9JSBGUClgO1xuICAgIHRoaXMuZWxSYXRlU2ljay50ZXh0Q29udGVudCA9IGAke2MucHJldmFsZW5jZVBjdH0lYDtcbiAgICB0aGlzLmVsUmF0ZUhlYWx0aHkudGV4dENvbnRlbnQgPSBgJHsoMTAwIC0gYy5wcmV2YWxlbmNlUGN0KS50b0ZpeGVkKGMucHJldmFsZW5jZVBjdCA8IDEgPyAxIDogMCl9JWA7XG5cbiAgICB0aGlzLmVsTWF0cml4VGl0bGUudGV4dENvbnRlbnQgPSAnMSwwMDAtUGVyc29uIENvaG9ydCBHcmlkJztcbiAgICB0aGlzLmVsUGhhc2VCYWRnZS50ZXh0Q29udGVudCA9ICdTVEVQIDE6IEZSRVFVRU5DWSBUUkVFJztcblxuICAgIC8vIFRpbWVyIHBpbGxcbiAgICBpZiAoYy5vdXRicmVha1NlY29uZHMgIT09IG51bGwpIHtcbiAgICAgIHRoaXMuZWxUaW1lclBpbGwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICB0aGlzLmVsVGltZXJQaWxsLmNsYXNzTGlzdC5yZW1vdmUoJ3VyZ2VudCcpO1xuICAgICAgdGhpcy51cGRhdGVUaW1lckRpc3BsYXkoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5lbFRpbWVyUGlsbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9XG5cbiAgICAvLyBSZXNldCBpbnB1dHMgJiBzZWN0aW9uc1xuICAgIGZvciAoY29uc3QgZiBvZiBUUkVFX0ZJRUxEUykge1xuICAgICAgdGhpcy50cmVlSW5wdXRzW2ZdLnZhbHVlID0gJyc7XG4gICAgICB0aGlzLnRyZWVJbnB1dHNbZl0uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMudHJlZU5vZGVzW2ZdLmNsYXNzTGlzdC5yZW1vdmUoJ2NvcnJlY3QnLCAnd3JvbmcnKTtcbiAgICB9XG4gICAgdGhpcy5lbElucHV0UG9zdC52YWx1ZSA9ICcnO1xuXG4gICAgdGhpcy5lbFRyZWVTZWN0aW9uLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIHRoaXMuZWxQb3N0ZXJpb3JTZWN0aW9uLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZWxDb25maXJtU2VjdGlvbi5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsQnRuUnVuQ29uZmlybS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsQnRuUnVuQ29uZmlybS5kaXNhYmxlZCA9IGZhbHNlO1xuICAgIHRoaXMuZWxCdG5OZXh0Q2FzZS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsU3VtbWFyeU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG5cbiAgICB0aGlzLnVwZGF0ZUxlZ2VuZENvdW50cyhudWxsKTtcbiAgICB0aGlzLmdyaWQuc2V0Q2FzZShjKTtcbiAgICB0aGlzLmdyaWQucmVuZGVyKCk7XG5cbiAgICB0aGlzLnNldEZlZWRiYWNrKCdpbmZvJywgJ2knLCBgJHtjLmNsaW5pY2FsTm90ZX0gRmlsbCB0aGUgMSwwMDAtcGVyc29uIHRyZWUgYnJhbmNoZXMgdG8gbWFwIHRoZSBncmlkLmApO1xuICAgIHRoaXMuc2F2ZS5sYXN0Q2FzZUlkID0gYy5pZDtcbiAgICBwZXJzaXN0Q2xpbmljU2F2ZSh0aGlzLnNhdmUpO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jVHJlZVByZXZpZXcoKTogdm9pZCB7XG4gICAgY29uc3QgdmFsczogUGFydGlhbDxUcmVlVmFsdWVzPiA9IHt9O1xuICAgIGZvciAoY29uc3QgZiBvZiBUUkVFX0ZJRUxEUykge1xuICAgICAgY29uc3QgcmF3ID0gdGhpcy50cmVlSW5wdXRzW2ZdLnZhbHVlLnRyaW0oKTtcbiAgICAgIGlmIChyYXcgIT09ICcnICYmIE51bWJlci5pc0Zpbml0ZShOdW1iZXIocmF3KSkpIHtcbiAgICAgICAgdmFsc1tmXSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEwMDAsIE1hdGgucm91bmQoTnVtYmVyKHJhdykpKSk7XG4gICAgICB9XG4gICAgfVxuICAgIHRoaXMuZ3JpZC5zZXRQcmV2aWV3VmFsdWVzKHZhbHMsIGZhbHNlKTtcbiAgICB0aGlzLnVwZGF0ZUxlZ2VuZENvdW50cyh2YWxzKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTGVnZW5kQ291bnRzKHZhbHM6IFBhcnRpYWw8VHJlZVZhbHVlcz4gfCBudWxsKTogdm9pZCB7XG4gICAgdGhpcy5lbExlZ1RwLnRleHRDb250ZW50ID0gdmFscz8udHAgIT09IHVuZGVmaW5lZCA/IFN0cmluZyh2YWxzLnRwKSA6ICc/JztcbiAgICB0aGlzLmVsTGVnRnAudGV4dENvbnRlbnQgPSB2YWxzPy5mcCAhPT0gdW5kZWZpbmVkID8gU3RyaW5nKHZhbHMuZnApIDogJz8nO1xuICAgIHRoaXMuZWxMZWdGbi50ZXh0Q29udGVudCA9IHZhbHM/LmZuICE9PSB1bmRlZmluZWQgPyBTdHJpbmcodmFscy5mbikgOiAnPyc7XG4gICAgdGhpcy5lbExlZ1RuLnRleHRDb250ZW50ID0gdmFscz8udG4gIT09IHVuZGVmaW5lZCA/IFN0cmluZyh2YWxzLnRuKSA6ICc/JztcbiAgfVxuXG4gIHByaXZhdGUgc2V0SGlnaGxpZ2h0KGdyb3VwOiBIaWdobGlnaHRHcm91cCk6IHZvaWQge1xuICAgIHRoaXMuaGlnaGxpZ2h0ID0gZ3JvdXA7XG4gICAgdGhpcy5ncmlkLnNldEhpZ2hsaWdodChncm91cCk7XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5sZWdlbmQtY2hpcCcpLmZvckVhY2goKGNoaXApID0+IHtcbiAgICAgIGNoaXAuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgY2hpcC5kYXRhc2V0Lmdyb3VwID09PSBncm91cCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZUdyaWRJbnNwZWN0KGluZm86IEdyaWRJbnNwZWN0SW5mbyB8IG51bGwpOiB2b2lkIHtcbiAgICBpZiAoIWluZm8pIHtcbiAgICAgIHRoaXMuZWxDYWxsb3V0LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmVsQ2FsbG91dC5pbm5lckhUTUwgPSBgPHN0cm9uZz4ke2luZm8ubGFiZWx9PC9zdHJvbmc+IFx1MjAxNCAke2luZm8uZGV0YWlsfWA7XG4gICAgdGhpcy5lbENhbGxvdXQuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gIH1cblxuICBwdWJsaWMgYXV0b0ZpbGxUcmVlKCk6IHZvaWQge1xuICAgIGNvbnN0IGV4cCA9IHRoaXMuYWN0aXZlQ2FzZS5leHBlY3RlZDtcbiAgICBmb3IgKGNvbnN0IGYgb2YgVFJFRV9GSUVMRFMpIHtcbiAgICAgIHRoaXMudHJlZUlucHV0c1tmXS52YWx1ZSA9IFN0cmluZyhleHBbZl0pO1xuICAgIH1cbiAgICB0aGlzLnN5bmNUcmVlUHJldmlldygpO1xuICB9XG5cbiAgcHJpdmF0ZSBnaXZlSGludCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NsaWNrJywgMC42KTtcbiAgICB0aGlzLmhpbnRzVXNlZCsrO1xuICAgIGNvbnN0IGMgPSB0aGlzLmFjdGl2ZUNhc2U7XG4gICAgY29uc3QgZXhwID0gYy5leHBlY3RlZDtcbiAgICBjb25zdCBmcFBjdCA9IE1hdGgucm91bmQoKDEwMCAtIGMuc3BlY2lmaWNpdHlQY3QpICogMTApIC8gMTA7XG5cbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ3RyZWUnKSB7XG4gICAgICAvLyBGaW5kIHRoZSBmaXJzdCBtaXNzaW5nIG9yIHdyb25nIGZpZWxkIGFuZCBleHBsYWluIGhvdyB0byBjb21wdXRlIGl0XG4gICAgICBpZiAoTnVtYmVyKHRoaXMudHJlZUlucHV0cy5zaWNrLnZhbHVlKSAhPT0gZXhwLnNpY2spIHtcbiAgICAgICAgdGhpcy5zZXRGZWVkYmFjaygnd2FybicsICc/JywgYEhpbnQ6ICR7Yy5wcmV2YWxlbmNlUGN0fSUgb2YgMSwwMDAgcGVvcGxlID0gJHtleHAuc2lja30gU2ljaywgbGVhdmluZyAke2V4cC5oZWFsdGh5fSBIZWFsdGh5LmApO1xuICAgICAgICB0aGlzLnRyZWVJbnB1dHMuc2ljay5mb2N1cygpO1xuICAgICAgfSBlbHNlIGlmIChOdW1iZXIodGhpcy50cmVlSW5wdXRzLmhlYWx0aHkudmFsdWUpICE9PSBleHAuaGVhbHRoeSkge1xuICAgICAgICB0aGlzLnNldEZlZWRiYWNrKCd3YXJuJywgJz8nLCBgSGludDogSGVhbHRoeSA9IDEsMDAwIFx1MjIxMiAke2V4cC5zaWNrfSBTaWNrID0gJHtleHAuaGVhbHRoeX0gSGVhbHRoeS5gKTtcbiAgICAgICAgdGhpcy50cmVlSW5wdXRzLmhlYWx0aHkuZm9jdXMoKTtcbiAgICAgIH0gZWxzZSBpZiAoTnVtYmVyKHRoaXMudHJlZUlucHV0cy50cC52YWx1ZSkgIT09IGV4cC50cCB8fCBOdW1iZXIodGhpcy50cmVlSW5wdXRzLmZuLnZhbHVlKSAhPT0gZXhwLmZuKSB7XG4gICAgICAgIHRoaXMuc2V0RmVlZGJhY2soJ3dhcm4nLCAnPycsIGBIaW50OiBTZW5zaXRpdml0eSBpcyAke2Muc2Vuc2l0aXZpdHlQY3R9JSwgc28gJHtjLnNlbnNpdGl2aXR5UGN0fSUgb2YgJHtleHAuc2lja30gU2ljayA9ICR7ZXhwLnRwfSBUcnVlIFBvc2l0aXZlcyBhbmQgJHtleHAuZm59IEZhbHNlIE5lZ2F0aXZlcy5gKTtcbiAgICAgICAgdGhpcy50cmVlSW5wdXRzLnRwLmZvY3VzKCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnNldEZlZWRiYWNrKCd3YXJuJywgJz8nLCBgSGludDogRmFsc2UtcG9zaXRpdmUgcmF0ZSBpcyAke2ZwUGN0fSUuICR7ZnBQY3R9JSBvZiAke2V4cC5oZWFsdGh5fSBIZWFsdGh5IFx1MjI0OCAke2V4cC5mcH0gRmFsc2UgUG9zaXRpdmVzLCBsZWF2aW5nICR7ZXhwLnRufSBUcnVlIE5lZ2F0aXZlcy5gKTtcbiAgICAgICAgdGhpcy50cmVlSW5wdXRzLmZwLmZvY3VzKCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB2ZXJpZnlUcmVlKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAndHJlZScpIHJldHVybjtcbiAgICBjb25zdCBleHAgPSB0aGlzLmFjdGl2ZUNhc2UuZXhwZWN0ZWQ7XG4gICAgbGV0IGFsbFJpZ2h0ID0gdHJ1ZTtcbiAgICBjb25zdCB3cm9uZ0ZpZWxkczogVHJlZUZpZWxkW10gPSBbXTtcblxuICAgIGZvciAoY29uc3QgZiBvZiBUUkVFX0ZJRUxEUykge1xuICAgICAgY29uc3QgcmF3ID0gdGhpcy50cmVlSW5wdXRzW2ZdLnZhbHVlLnRyaW0oKTtcbiAgICAgIGNvbnN0IHZhbCA9IHJhdyA9PT0gJycgPyBOYU4gOiBNYXRoLnJvdW5kKE51bWJlcihyYXcpKTtcbiAgICAgIC8vIEFsbG93IFx1MDBCMTEgdG9sZXJhbmNlIG9uIHJvdW5kZWQgRlAvVE4gd2hlbiBwcmV2YWxlbmNlIGlzIGZyYWN0aW9uYWwgKGUuZy4sIDk5OCAqIDElID0gOS45OClcbiAgICAgIGNvbnN0IGV4YWN0TWF0Y2ggPSB2YWwgPT09IGV4cFtmXTtcbiAgICAgIGlmIChleGFjdE1hdGNoKSB7XG4gICAgICAgIHRoaXMudHJlZU5vZGVzW2ZdLmNsYXNzTGlzdC5yZW1vdmUoJ3dyb25nJyk7XG4gICAgICAgIHRoaXMudHJlZU5vZGVzW2ZdLmNsYXNzTGlzdC5hZGQoJ2NvcnJlY3QnKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMudHJlZU5vZGVzW2ZdLmNsYXNzTGlzdC5yZW1vdmUoJ2NvcnJlY3QnKTtcbiAgICAgICAgdGhpcy50cmVlTm9kZXNbZl0uY2xhc3NMaXN0LmFkZCgnd3JvbmcnKTtcbiAgICAgICAgYWxsUmlnaHQgPSBmYWxzZTtcbiAgICAgICAgd3JvbmdGaWVsZHMucHVzaChmKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAoIWFsbFJpZ2h0KSB7XG4gICAgICB0aGlzLm1pc3Rha2VzKys7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2JyYW5jaF9lcnInLCAwLjcpO1xuICAgICAgY29uc3QgZmlyc3QgPSB3cm9uZ0ZpZWxkc1swXTtcbiAgICAgIGNvbnN0IG1zZyA9XG4gICAgICAgIGZpcnN0ID09PSAnc2ljaycgfHwgZmlyc3QgPT09ICdoZWFsdGh5J1xuICAgICAgICAgID8gYENoZWNrIHRoZSBmaXJzdCBzcGxpdDogJHt0aGlzLmFjdGl2ZUNhc2UucHJldmFsZW5jZUxhYmVsfSBvdXQgb2YgMSwwMDAgcGVvcGxlIGdpdmVzIFNpY2sgYW5kIEhlYWx0aHkgY291bnRzIHN1bW1pbmcgdG8gMSwwMDAuYFxuICAgICAgICAgIDogZmlyc3QgPT09ICd0cCcgfHwgZmlyc3QgPT09ICdmbidcbiAgICAgICAgICAgID8gYENoZWNrIHRoZSBTaWNrIGJyYW5jaDogYXBwbHkgJHt0aGlzLmFjdGl2ZUNhc2Uuc2Vuc2l0aXZpdHlQY3R9JSBzZW5zaXRpdml0eSB0byB0aGUgJHtleHAuc2lja30gc2ljayBwZW9wbGUuYFxuICAgICAgICAgICAgOiBgQ2hlY2sgdGhlIEhlYWx0aHkgYnJhbmNoOiAkezEwMCAtIHRoaXMuYWN0aXZlQ2FzZS5zcGVjaWZpY2l0eVBjdH0lIG9mICR7ZXhwLmhlYWx0aHl9IGhlYWx0aHkgcGVvcGxlIHRlc3QgRmFsc2UgUG9zaXRpdmUgKHJvdW5kIHRvIG5lYXJlc3Qgd2hvbGUgcGVyc29uKS5gO1xuICAgICAgdGhpcy5zZXRGZWVkYmFjaygnZXJyb3InLCAnIScsIG1zZyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gVHJlZSBjb21wbGV0ZSFcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ2JyYW5jaF9vaycsIDAuNzUpO1xuICAgIHRoaXMuZ3JpZC5zZXRQcmV2aWV3VmFsdWVzKGV4cCwgdHJ1ZSk7XG4gICAgdGhpcy5ncmlkLnRyaWdnZXJTY2FuV2F2ZSgpO1xuICAgIHRoaXMudXBkYXRlTGVnZW5kQ291bnRzKGV4cCk7XG5cbiAgICBmb3IgKGNvbnN0IGYgb2YgVFJFRV9GSUVMRFMpIHtcbiAgICAgIHRoaXMudHJlZUlucHV0c1tmXS5kaXNhYmxlZCA9IHRydWU7XG4gICAgfVxuXG4gICAgdGhpcy5waGFzZSA9ICdwb3N0ZXJpb3InO1xuICAgIHRoaXMuZWxQaGFzZUJhZGdlLnRleHRDb250ZW50ID0gJ1NURVAgMjogQkFZRVMgUE9TVEVSSU9SJztcbiAgICB0aGlzLmVsUG9zdFRwLnRleHRDb250ZW50ID0gU3RyaW5nKGV4cC50cCk7XG4gICAgdGhpcy5lbFBvc3RGcC50ZXh0Q29udGVudCA9IFN0cmluZyhleHAuZnApO1xuICAgIHRoaXMuZWxQb3N0VG90LnRleHRDb250ZW50ID0gU3RyaW5nKGV4cC50cCArIGV4cC5mcCk7XG4gICAgdGhpcy5lbFBvc3RlcmlvclNlY3Rpb24uY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5zZXRIaWdobGlnaHQoJ3Bvc2l0aXZlcycpO1xuICAgIHRoaXMuZWxJbnB1dFBvc3QuZm9jdXMoKTtcblxuICAgIHRoaXMuc2V0RmVlZGJhY2soXG4gICAgICAnc3VjY2VzcycsXG4gICAgICAnXHUyNzEzJyxcbiAgICAgIGBGcmVxdWVuY3kgdHJlZSBsb2NrZWQhIEhpZ2hsaWdodGVkIG9uIHRoZSBncmlkOiAke2V4cC50cH0gVHJ1ZSBQb3NpdGl2ZXMgdnMuICR7ZXhwLmZwfSBGYWxzZSBQb3NpdGl2ZXMuIE5vdyBjb21wdXRlIFAoU2ljayB8IFRlc3QgKykuYCxcbiAgICApO1xuICB9XG5cbiAgcHJpdmF0ZSBwYXJzZVBvc3RlcmlvcklucHV0KHJhdzogc3RyaW5nKTogbnVtYmVyIHwgbnVsbCB7XG4gICAgY29uc3QgY2xlYW4gPSByYXcudHJpbSgpLnJlcGxhY2UoLyUvZywgJycpLnJlcGxhY2UoL1xccysvZywgJycpO1xuICAgIGlmICghY2xlYW4pIHJldHVybiBudWxsO1xuICAgIGlmIChjbGVhbi5pbmNsdWRlcygnLycpKSB7XG4gICAgICBjb25zdCBbbnVtU3RyLCBkZW5TdHJdID0gY2xlYW4uc3BsaXQoJy8nKTtcbiAgICAgIGNvbnN0IG51bSA9IE51bWJlcihudW1TdHIpO1xuICAgICAgY29uc3QgZGVuID0gTnVtYmVyKGRlblN0cik7XG4gICAgICBpZiAoTnVtYmVyLmlzRmluaXRlKG51bSkgJiYgTnVtYmVyLmlzRmluaXRlKGRlbikgJiYgZGVuID4gMCkge1xuICAgICAgICByZXR1cm4gKG51bSAvIGRlbikgKiAxMDA7XG4gICAgICB9XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3QgbiA9IE51bWJlcihjbGVhbik7XG4gICAgaWYgKCFOdW1iZXIuaXNGaW5pdGUobikpIHJldHVybiBudWxsO1xuICAgIC8vIElmIHVzZXIgdHlwZWQgYSBkZWNpbWFsIHByb2JhYmlsaXR5IGxpa2UgMC4xNjcgd2hlbiBleHBlY3RlZCBpcyA+IDElLCBjb252ZXJ0IHRvICVcbiAgICBpZiAobiA+IDAgJiYgbiA8PSAxICYmIHRoaXMuYWN0aXZlQ2FzZS5wb3N0ZXJpb3JQY3QgPiAxLjUgJiYgIXJhdy5pbmNsdWRlcygnJScpKSB7XG4gICAgICByZXR1cm4gbiAqIDEwMDtcbiAgICB9XG4gICAgcmV0dXJuIG47XG4gIH1cblxuICBwcml2YXRlIHZlcmlmeVBvc3RlcmlvcigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ3Bvc3RlcmlvcicpIHJldHVybjtcbiAgICBjb25zdCB2YWwgPSB0aGlzLnBhcnNlUG9zdGVyaW9ySW5wdXQodGhpcy5lbElucHV0UG9zdC52YWx1ZSk7XG4gICAgY29uc3QgZXhwID0gdGhpcy5hY3RpdmVDYXNlLmV4cGVjdGVkO1xuICAgIGNvbnN0IHRhcmdldCA9IHRoaXMuYWN0aXZlQ2FzZS5wb3N0ZXJpb3JQY3Q7XG5cbiAgICBpZiAodmFsID09PSBudWxsKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2JyYW5jaF9lcnInLCAwLjY1KTtcbiAgICAgIHRoaXMuc2V0RmVlZGJhY2soJ3dhcm4nLCAnIScsICdFbnRlciBhIHBlcmNlbnRhZ2UgKGxpa2UgMTYuNyUpIG9yIGZyYWN0aW9uIChsaWtlIDIvMTIpLicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmIChNYXRoLmFicyh2YWwgLSB0YXJnZXQpIDw9IDAuNjUpIHtcbiAgICAgIC8vIENvcnJlY3QgcG9zdGVyaW9yIVxuICAgICAgdGhpcy5hdWRpby5wbGF5KCdicmFuY2hfb2snLCAwLjgpO1xuICAgICAgdGhpcy5waGFzZSA9ICdjb25maXJtJztcbiAgICAgIHRoaXMuZWxQaGFzZUJhZGdlLnRleHRDb250ZW50ID0gJ1NURVAgMzogQ09ORklSTUFUT1JZIFRFU1QnO1xuICAgICAgdGhpcy5lbFBvc3RlcmlvclNlY3Rpb24uY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLmVsQ29uZmlybVNlY3Rpb24uY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG5cbiAgICAgIHRoaXMuZWxGaXJzdFBvc3RWYWwudGV4dENvbnRlbnQgPSBgJHt0YXJnZXQudG9GaXhlZCgxKX0lYDtcbiAgICAgIHRoaXMuZWxDb25maXJtU3BlY1ZhbC50ZXh0Q29udGVudCA9IGAke3RoaXMuYWN0aXZlQ2FzZS5jb25maXJtU2Vuc2l0aXZpdHlQY3R9JSBTZW5zIC8gJHt0aGlzLmFjdGl2ZUNhc2UuY29uZmlybVNwZWNpZmljaXR5UGN0fSUgU3BlY2A7XG4gICAgICB0aGlzLmVsQ2VydGFpbnR5UGN0LnRleHRDb250ZW50ID0gYCR7dGFyZ2V0LnRvRml4ZWQoMSl9JWA7XG4gICAgICB0aGlzLmVsQ2VydGFpbnR5RmlsbC5zdHlsZS53aWR0aCA9IGAke01hdGgubWF4KDQsIE1hdGgubWluKDEwMCwgdGFyZ2V0KSl9JWA7XG5cbiAgICAgIHRoaXMuc2V0RmVlZGJhY2soXG4gICAgICAgICdzdWNjZXNzJyxcbiAgICAgICAgJ1x1MjcxMycsXG4gICAgICAgIGBTcG90IG9uISBPbmx5ICR7dGFyZ2V0LnRvRml4ZWQoMSl9JSBvZiBmaXJzdC1zY3JlZW4gcG9zaXRpdmVzIGFyZSBhY3R1YWxseSBzaWNrICgke2V4cC50cH0gb2YgJHtleHAudHAgKyBleHAuZnB9KS4gUnVuIHRoZSAke3RoaXMuYWN0aXZlQ2FzZS5jb25maXJtVGVzdE5hbWV9IHRvIHdhdGNoIGNlcnRhaW50eSBqdW1wIWAsXG4gICAgICApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIHRoaXMubWlzdGFrZXMrKztcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ2JyYW5jaF9lcnInLCAwLjcpO1xuXG4gICAgLy8gQmFzZS1yYXRlIG5lZ2xlY3QgZGV0ZWN0b3IhXG4gICAgaWYgKHZhbCA+PSB0aGlzLmFjdGl2ZUNhc2Uuc3BlY2lmaWNpdHlQY3QgLSAyIHx8IHZhbCA+PSB0aGlzLmFjdGl2ZUNhc2Uuc2Vuc2l0aXZpdHlQY3QgLSAyKSB7XG4gICAgICB0aGlzLnNldEZlZWRiYWNrKFxuICAgICAgICAnd2FybicsXG4gICAgICAgICchJyxcbiAgICAgICAgYEJhc2UtUmF0ZSBOZWdsZWN0IGFsZXJ0ISAke3ZhbC50b0ZpeGVkKDApfSUgaXMgdGhlIHRlc3QncyBsYWIgYWNjdXJhY3ksIE5PVCBQKFNpY2sgfCArKS4gRGl2aWRlIHRoZSAke2V4cC50cH0gVHJ1ZSBQb3NpdGl2ZXMgYnkgYWxsICR7ZXhwLnRwICsgZXhwLmZwfSBwb3NpdGl2ZSB0ZXN0cyAoJHtleHAudHB9IFx1MDBGNyAke2V4cC50cCArIGV4cC5mcH0pLmAsXG4gICAgICApO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnNldEZlZWRiYWNrKFxuICAgICAgICAnZXJyb3InLFxuICAgICAgICAnIScsXG4gICAgICAgIGBOb3QgcXVpdGUgKCR7dmFsLnRvRml4ZWQoMSl9JSkuIERpdmlkZSBUcnVlIFBvc2l0aXZlcyAoJHtleHAudHB9KSBieSBUb3RhbCBQb3NpdGl2ZXMgKCR7ZXhwLnRwfSArICR7ZXhwLmZwfSA9ICR7ZXhwLnRwICsgZXhwLmZwfSksIHRoZW4gbXVsdGlwbHkgYnkgMTAwLmAsXG4gICAgICApO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcnVuQ29uZmlybWF0b3J5VGVzdCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ2NvbmZpcm0nKSByZXR1cm47XG4gICAgdGhpcy5lbEJ0blJ1bkNvbmZpcm0uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMuYXVkaW8ucGxheSgnc2Nhbl93aG9vc2gnLCAwLjgpO1xuICAgIHRoaXMuZWxNYXRyaXhUaXRsZS50ZXh0Q29udGVudCA9IGBDb25maXJtYXRvcnkgQ29ob3J0IFNjYW4gKCR7dGhpcy5hY3RpdmVDYXNlLmNvbmZpcm1UZXN0TmFtZX0pYDtcblxuICAgIHRoaXMuZ3JpZC5zdGFydENvbmZpcm1hdG9yeUFuaW1hdGlvbigoKSA9PiB7XG4gICAgICB0aGlzLnBoYXNlID0gJ2NvbmZpcm1lZCc7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2NvbmZpcm1fanVtcCcsIDAuODUpO1xuICAgICAgY29uc3QganVtcGVkID0gdGhpcy5hY3RpdmVDYXNlLmNvbmZpcm1Qb3N0ZXJpb3JQY3Q7XG4gICAgICB0aGlzLmVsQ2VydGFpbnR5UGN0LnRleHRDb250ZW50ID0gYCR7anVtcGVkLnRvRml4ZWQoMSl9JWA7XG4gICAgICB0aGlzLmVsQ2VydGFpbnR5RmlsbC5zdHlsZS53aWR0aCA9IGAke01hdGgubWluKDEwMCwganVtcGVkKX0lYDtcbiAgICAgIHRoaXMuZWxQaGFzZUJhZGdlLnRleHRDb250ZW50ID0gJ0RJQUdOT1NJUyBDT05GSVJNRUQnO1xuICAgICAgdGhpcy5lbEJ0blJ1bkNvbmZpcm0uY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLmVsQnRuTmV4dENhc2UuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG5cbiAgICAgIHRoaXMuYXdhcmRDYXNlQ29tcGxldGlvbigpO1xuICAgICAgdGhpcy5zZXRGZWVkYmFjayhcbiAgICAgICAgJ3N1Y2Nlc3MnLFxuICAgICAgICAnXHUyNjA1JyxcbiAgICAgICAgYENlcnRhaW50eSBqdW1wZWQgZnJvbSAke3RoaXMuYWN0aXZlQ2FzZS5wb3N0ZXJpb3JQY3QudG9GaXhlZCgxKX0lIFx1MjE5MiAke2p1bXBlZC50b0ZpeGVkKDEpfSUhIEZpbHRlcmluZyBvdXQgZmFsc2UgcG9zaXRpdmVzIG9uIHRoZSBwb3NpdGl2ZSBjb2hvcnQgbWFrZXMgdGhlIDJuZCB0ZXN0IGRlY2lzaXZlLmAsXG4gICAgICApO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBhd2FyZENhc2VDb21wbGV0aW9uKCk6IHZvaWQge1xuICAgIGNvbnN0IGMgPSB0aGlzLmFjdGl2ZUNhc2U7XG4gICAgbGV0IHN0YXJzID0gMztcbiAgICBpZiAodGhpcy5taXN0YWtlcyA+PSAyIHx8IHRoaXMuaGludHNVc2VkID49IDIpIHN0YXJzID0gMjtcbiAgICBpZiAodGhpcy5taXN0YWtlcyA+PSA0IHx8IHRoaXMuaGludHNVc2VkID49IDMpIHN0YXJzID0gMTtcbiAgICBpZiAoYy5vdXRicmVha1NlY29uZHMgIT09IG51bGwgJiYgdGhpcy50aW1lUmVtYWluaW5nICE9PSBudWxsICYmIHRoaXMudGltZVJlbWFpbmluZyA8IDE1KSB7XG4gICAgICBzdGFycyA9IE1hdGgubWluKHN0YXJzLCAyKTtcbiAgICB9XG5cbiAgICBjb25zdCB0aW1lQm9udXMgPSBjLm91dGJyZWFrU2Vjb25kcyAmJiB0aGlzLnRpbWVSZW1haW5pbmcgPyBNYXRoLnJvdW5kKHRoaXMudGltZVJlbWFpbmluZyAqIDQpIDogMDtcbiAgICBjb25zdCBlYXJuZWRTY29yZSA9IE1hdGgubWF4KDE1MCwgMzUwICsgc3RhcnMgKiAxMDAgKyB0aW1lQm9udXMgLSB0aGlzLm1pc3Rha2VzICogNDAgLSB0aGlzLmhpbnRzVXNlZCAqIDMwKTtcbiAgICB0aGlzLnNjb3JlICs9IGVhcm5lZFNjb3JlO1xuXG4gICAgY29uc3QgcHJldlN0YXJzID0gdGhpcy5zYXZlLmNhc2VTdGFyc1tjLmlkXSA/PyAwO1xuICAgIGlmIChzdGFycyA+IHByZXZTdGFycykge1xuICAgICAgdGhpcy5zYXZlLmNhc2VTdGFyc1tjLmlkXSA9IHN0YXJzO1xuICAgICAgdGhpcy5zYXZlLnRvdGFsU3RhcnMgPSBPYmplY3QudmFsdWVzKHRoaXMuc2F2ZS5jYXNlU3RhcnMpLnJlZHVjZSgoYSwgYikgPT4gYSArIGIsIDApO1xuICAgIH1cbiAgICB0aGlzLnNhdmUuYmVzdFNjb3JlID0gTWF0aC5tYXgodGhpcy5zYXZlLmJlc3RTY29yZSwgdGhpcy5zY29yZSk7XG4gICAgcGVyc2lzdENsaW5pY1NhdmUodGhpcy5zYXZlKTtcblxuICAgIHRoaXMuZWxTdGFycy50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLnNhdmUudG90YWxTdGFycyk7XG4gICAgdGhpcy5lbFNjb3JlLnRleHRDb250ZW50ID0gU3RyaW5nKHRoaXMuc2NvcmUpO1xuXG4gICAgLy8gUG9wdWxhdGUgc3VtbWFyeSBkYXRhIGZvciB3aGVuIHBsYXllciBjbGlja3MgTmV4dFxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW1tYXJ5LWtpY2tlcicpIS50ZXh0Q29udGVudCA9IGAke2MuY29kZS50b1VwcGVyQ2FzZSgpfSBDT01QTEVURWA7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktdGl0bGUnKSEudGV4dENvbnRlbnQgPSBjLnRpdGxlO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW1tYXJ5LXN0YXJzJykhLnRleHRDb250ZW50ID0gJ1x1MjYwNScucmVwZWF0KHN0YXJzKSArICdcdTI2MDYnLnJlcGVhdCgzIC0gc3RhcnMpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tZmlyc3QnKSEudGV4dENvbnRlbnQgPSBgJHtjLnBvc3RlcmlvclBjdC50b0ZpeGVkKDEpfSVgO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tc2Vjb25kJykhLnRleHRDb250ZW50ID0gYCR7Yy5jb25maXJtUG9zdGVyaW9yUGN0LnRvRml4ZWQoMSl9JWA7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bS1zY29yZScpIS50ZXh0Q29udGVudCA9IGArJHtlYXJuZWRTY29yZX1gO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW1tYXJ5LXRleHQnKSEudGV4dENvbnRlbnQgPVxuICAgICAgYFlvdSBtYXBwZWQgYWxsIDEsMDAwIHBhdGllbnRzIGFuZCBwcm92ZWQgaG93IGEgc2Vjb25kIGNvbmZpcm1hdG9yeSBzY3JlZW4gYm9vc3RzIGRpYWdub3N0aWMgY2VydGFpbnR5IGZyb20gJHtjLnBvc3RlcmlvclBjdC50b0ZpeGVkKDEpfSUgdG8gJHtjLmNvbmZpcm1Qb3N0ZXJpb3JQY3QudG9GaXhlZCgxKX0lLmA7XG4gIH1cblxuICBwcml2YXRlIG9wZW5TdW1tYXJ5T3JOZXh0KCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheSgnc3Rhcl9mYW5mYXJlJywgMC43NSk7XG4gICAgdGhpcy5lbFN1bW1hcnlPdmVybGF5LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICB9XG5cbiAgcHJpdmF0ZSBhZHZhbmNlVG9OZXh0Q2FzZSgpOiB2b2lkIHtcbiAgICBjb25zdCBpZHggPSBDQVNFUy5maW5kSW5kZXgoKGMpID0+IGMuaWQgPT09IHRoaXMuYWN0aXZlQ2FzZS5pZCk7XG4gICAgY29uc3QgbmV4dCA9IENBU0VTW2lkeCArIDFdO1xuICAgIGlmIChuZXh0KSB7XG4gICAgICBjb25zdCBuZXh0RGVwdCA9IGdldERlcGFydG1lbnRCeUlkKG5leHQuZGVwYXJ0bWVudElkKTtcbiAgICAgIGlmICh0aGlzLnNhdmUudG90YWxTdGFycyA+PSBuZXh0RGVwdC5zdGFyc1JlcXVpcmVkKSB7XG4gICAgICAgIHRoaXMubG9hZENhc2UobmV4dC5pZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgdGhpcy5vcGVuRGVwdE1vZGFsKCk7XG4gIH1cblxuICBwcml2YXRlIG9wZW5EZXB0TW9kYWwoKTogdm9pZCB7XG4gICAgdGhpcy5lbERlcHRHcmlkLmlubmVySFRNTCA9ICcnO1xuICAgIGZvciAoY29uc3QgZGVwdCBvZiBERVBBUlRNRU5UUykge1xuICAgICAgY29uc3QgdW5sb2NrZWQgPSB0aGlzLnNhdmUudG90YWxTdGFycyA+PSBkZXB0LnN0YXJzUmVxdWlyZWQ7XG4gICAgICBjb25zdCBib3ggPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIGJveC5jbGFzc05hbWUgPSBgZGVwdC1ib3gke3VubG9ja2VkID8gJycgOiAnIGxvY2tlZCd9YDtcblxuICAgICAgY29uc3QgdG9wID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICB0b3AuY2xhc3NOYW1lID0gJ2RlcHQtdG9wJztcbiAgICAgIHRvcC5pbm5lckhUTUwgPSBgPHNwYW4gY2xhc3M9XCJkZXB0LW5hbWVcIj4ke2RlcHQubmFtZX08L3NwYW4+YDtcbiAgICAgIGlmICghdW5sb2NrZWQpIHtcbiAgICAgICAgdG9wLmlubmVySFRNTCArPSBgPHNwYW4gY2xhc3M9XCJkZXB0LWxvY2stcGlsbFwiPlJlcXVpcmVzICR7ZGVwdC5zdGFyc1JlcXVpcmVkfSBcdTI2MDU8L3NwYW4+YDtcbiAgICAgIH0gZWxzZSBpZiAoZGVwdC5pc091dGJyZWFrKSB7XG4gICAgICAgIHRvcC5pbm5lckhUTUwgKz0gYDxzcGFuIGNsYXNzPVwiZGVwdC1sb2NrLXBpbGxcIiBzdHlsZT1cImJhY2tncm91bmQ6I2ZmZTRlNjtjb2xvcjojZTExZDQ4O1wiPlRJTUVEPC9zcGFuPmA7XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IGRlc2MgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdwJyk7XG4gICAgICBkZXNjLmNsYXNzTmFtZSA9ICdkZXB0LWRlc2MnO1xuICAgICAgZGVzYy50ZXh0Q29udGVudCA9IGRlcHQuZGVzY3JpcHRpb247XG5cbiAgICAgIGNvbnN0IGNhc2VzV3JhcCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgY2FzZXNXcmFwLmNsYXNzTmFtZSA9ICdkZXB0LWNhc2VzJztcblxuICAgICAgZm9yIChjb25zdCBjIG9mIGdldENhc2VzRm9yRGVwYXJ0bWVudChkZXB0LmlkKSkge1xuICAgICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgICAgYnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgICAgYnRuLmNsYXNzTmFtZSA9ICdjYXNlLWJ0bic7XG4gICAgICAgIGJ0bi5kaXNhYmxlZCA9ICF1bmxvY2tlZDtcbiAgICAgICAgY29uc3QgZWFybmVkID0gdGhpcy5zYXZlLmNhc2VTdGFyc1tjLmlkXSA/PyAwO1xuICAgICAgICBjb25zdCBzdGFyc1N0ciA9ICdcdTI2MDUnLnJlcGVhdChlYXJuZWQpICsgJ1x1MjYwNicucmVwZWF0KDMgLSBlYXJuZWQpO1xuICAgICAgICBidG4uaW5uZXJIVE1MID0gYDxzcGFuPiR7Yy5jb2RlfTogJHtjLnRpdGxlfTwvc3Bhbj48c3BhbiBjbGFzcz1cImNhc2Utc3RhcnNcIj4ke3N0YXJzU3RyfTwvc3Bhbj5gO1xuICAgICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdjbGljaycsIDAuNik7XG4gICAgICAgICAgdGhpcy5lbERlcHRNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgICAgICB0aGlzLmxvYWRDYXNlKGMuaWQpO1xuICAgICAgICB9KTtcbiAgICAgICAgY2FzZXNXcmFwLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgICB9XG5cbiAgICAgIGJveC5hcHBlbmRDaGlsZCh0b3ApO1xuICAgICAgYm94LmFwcGVuZENoaWxkKGRlc2MpO1xuICAgICAgYm94LmFwcGVuZENoaWxkKGNhc2VzV3JhcCk7XG4gICAgICB0aGlzLmVsRGVwdEdyaWQuYXBwZW5kQ2hpbGQoYm94KTtcbiAgICB9XG5cbiAgICB0aGlzLmVsRGVwdE1vZGFsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRGZWVkYmFjayhraW5kOiAnaW5mbycgfCAnc3VjY2VzcycgfCAnd2FybicgfCAnZXJyb3InLCBpY29uOiBzdHJpbmcsIHRleHQ6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuZWxGZWVkYmFja0Jhbm5lci5jbGFzc05hbWUgPSBgZmVlZGJhY2stYmFubmVyICR7a2luZH1gO1xuICAgIHRoaXMuZWxGZWVkYmFja0ljb24udGV4dENvbnRlbnQgPSBpY29uO1xuICAgIHRoaXMuZWxGZWVkYmFja1RleHQudGV4dENvbnRlbnQgPSB0ZXh0O1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVNdXRlVUkoKTogdm9pZCB7XG4gICAgY29uc3QgbXV0ZWQgPSB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgICB0aGlzLmVsTXV0ZUljb24uaW5uZXJIVE1MID0gbXV0ZWRcbiAgICAgID8gYDxzdmcgd2lkdGg9XCIxOFwiIGhlaWdodD1cIjE4XCIgdmlld0JveD1cIjAgMCAyNCAyNFwiIGZpbGw9XCJub25lXCIgc3Ryb2tlPVwiY3VycmVudENvbG9yXCIgc3Ryb2tlLXdpZHRoPVwiMi4yXCIgc3Ryb2tlLWxpbmVjYXA9XCJyb3VuZFwiIHN0cm9rZS1saW5lam9pbj1cInJvdW5kXCI+PHBvbHlnb24gcG9pbnRzPVwiMTEgNSA2IDkgMiA5IDIgMTUgNiAxNSAxMSAxOSAxMSA1XCI+PC9wb2x5Z29uPjxsaW5lIHgxPVwiMjNcIiB5MT1cIjlcIiB4Mj1cIjE3XCIgeTI9XCIxNVwiPjwvbGluZT48bGluZSB4MT1cIjE3XCIgeTE9XCI5XCIgeDI9XCIyM1wiIHkyPVwiMTVcIj48L2xpbmU+PC9zdmc+YFxuICAgICAgOiBgPHN2ZyB3aWR0aD1cIjE4XCIgaGVpZ2h0PVwiMThcIiB2aWV3Qm94PVwiMCAwIDI0IDI0XCIgZmlsbD1cIm5vbmVcIiBzdHJva2U9XCJjdXJyZW50Q29sb3JcIiBzdHJva2Utd2lkdGg9XCIyLjJcIiBzdHJva2UtbGluZWNhcD1cInJvdW5kXCIgc3Ryb2tlLWxpbmVqb2luPVwicm91bmRcIj48cG9seWdvbiBwb2ludHM9XCIxMSA1IDYgOSAyIDkgMiAxNSA2IDE1IDExIDE5IDExIDVcIj48L3BvbHlnb24+PHBhdGggZD1cIk0xNS41NCA4LjQ2YTUgNSAwIDAgMSAwIDcuMDdcIj48L3BhdGg+PHBhdGggZD1cIk0xOS4wNyA0LjkzYTEwIDEwIDAgMCAxIDAgMTQuMTRcIj48L3BhdGg+PC9zdmc+YDtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlVGltZXJEaXNwbGF5KCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnRpbWVSZW1haW5pbmcgPT09IG51bGwpIHJldHVybjtcbiAgICBjb25zdCBzZWMgPSBNYXRoLm1heCgwLCBNYXRoLmNlaWwodGhpcy50aW1lUmVtYWluaW5nKSk7XG4gICAgY29uc3QgbW0gPSBTdHJpbmcoTWF0aC5mbG9vcihzZWMgLyA2MCkpLnBhZFN0YXJ0KDIsICcwJyk7XG4gICAgY29uc3Qgc3MgPSBTdHJpbmcoc2VjICUgNjApLnBhZFN0YXJ0KDIsICcwJyk7XG4gICAgdGhpcy5lbFRpbWVyVmFsLnRleHRDb250ZW50ID0gYCR7bW19OiR7c3N9YDtcbiAgICB0aGlzLmVsVGltZXJQaWxsLmNsYXNzTGlzdC50b2dnbGUoJ3VyZ2VudCcsIHNlYyA8PSAyMCk7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZU91dGJyZWFrVGltZW91dCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ3RpbWVvdXQnLCAwLjc1KTtcbiAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnkta2lja2VyJykhLnRleHRDb250ZW50ID0gJ09VVEJSRUFLIFRJTUVSIEVYUElSRUQnO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW1tYXJ5LXRpdGxlJykhLnRleHRDb250ZW50ID0gJ1RyaWFnZSBTdXJnZSBPdmVyd2hlbG1lZCc7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktc3RhcnMnKSEudGV4dENvbnRlbnQgPSAnXHUyNjA2XHUyNjA2XHUyNjA2JztcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLWZpcnN0JykhLnRleHRDb250ZW50ID0gYCR7dGhpcy5hY3RpdmVDYXNlLnBvc3RlcmlvclBjdC50b0ZpeGVkKDEpfSVgO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tc2Vjb25kJykhLnRleHRDb250ZW50ID0gYCR7dGhpcy5hY3RpdmVDYXNlLmNvbmZpcm1Qb3N0ZXJpb3JQY3QudG9GaXhlZCgxKX0lYDtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLXNjb3JlJykhLnRleHRDb250ZW50ID0gJyswJztcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtbWFyeS10ZXh0JykhLnRleHRDb250ZW50ID1cbiAgICAgICdUaGUgb3V0YnJlYWsgcXVldWUgZmlsbGVkIGJlZm9yZSB0cmlhZ2UgY29tcGxldGVkLiBSZXZpZXcgdGhlIGJhc2UgcmF0ZSBhbmQgdHJ5IHRoZSBiYXRjaCBhZ2FpbiEnO1xuICAgIHRoaXMuZWxTdW1tYXJ5T3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHByaXZhdGUgcG9sbEdhbWVwYWQoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuZ2FtZXBhZENvb2xkb3duID0gTWF0aC5tYXgoMCwgdGhpcy5nYW1lcGFkQ29vbGRvd24gLSBkdCk7XG4gICAgaWYgKHRoaXMuZ2FtZXBhZENvb2xkb3duID4gMCB8fCAhbmF2aWdhdG9yLmdldEdhbWVwYWRzKSByZXR1cm47XG4gICAgY29uc3QgcGFkcyA9IG5hdmlnYXRvci5nZXRHYW1lcGFkcygpO1xuICAgIGNvbnN0IHBhZCA9IHBhZHMgJiYgcGFkc1swXTtcbiAgICBpZiAoIXBhZCkgcmV0dXJuO1xuXG4gICAgY29uc3QgYVByZXNzZWQgPSBwYWQuYnV0dG9uc1swXT8ucHJlc3NlZDtcbiAgICBjb25zdCBiUHJlc3NlZCA9IHBhZC5idXR0b25zWzFdPy5wcmVzc2VkO1xuXG4gICAgaWYgKGFQcmVzc2VkKSB7XG4gICAgICB0aGlzLmdhbWVwYWRDb29sZG93biA9IDAuMjg7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICAgIH0gZWxzZSBpZiAodGhpcy5waGFzZSA9PT0gJ3RyZWUnKSB7XG4gICAgICAgIHRoaXMudmVyaWZ5VHJlZSgpO1xuICAgICAgfSBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAncG9zdGVyaW9yJykge1xuICAgICAgICB0aGlzLnZlcmlmeVBvc3RlcmlvcigpO1xuICAgICAgfSBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAnY29uZmlybScpIHtcbiAgICAgICAgdGhpcy5ydW5Db25maXJtYXRvcnlUZXN0KCk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdjb25maXJtZWQnKSB7XG4gICAgICAgIHRoaXMub3BlblN1bW1hcnlPck5leHQoKTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKGJQcmVzc2VkICYmICF0aGlzLmVsRGVwdE1vZGFsLmNsYXNzTGlzdC5jb250YWlucygnaGlkZGVuJykpIHtcbiAgICAgIHRoaXMuZ2FtZXBhZENvb2xkb3duID0gMC4yODtcbiAgICAgIHRoaXMuZWxEZXB0TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHN0ZXAoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnBhdXNlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGNsYW1wZWREdCA9IE1hdGgubWluKDAuMSwgTWF0aC5tYXgoMCwgZHQpKTtcblxuICAgIHRoaXMucG9sbEdhbWVwYWQoY2xhbXBlZER0KTtcblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIHRoaXMucGhhc2UgIT09ICdjb25maXJtZWQnICYmIHRoaXMudGltZVJlbWFpbmluZyAhPT0gbnVsbCkge1xuICAgICAgdGhpcy50aW1lUmVtYWluaW5nID0gTWF0aC5tYXgoMCwgdGhpcy50aW1lUmVtYWluaW5nIC0gY2xhbXBlZER0KTtcbiAgICAgIHRoaXMudXBkYXRlVGltZXJEaXNwbGF5KCk7XG5cbiAgICAgIGNvbnN0IHRvdGFsID0gdGhpcy5hY3RpdmVDYXNlLm91dGJyZWFrU2Vjb25kcyB8fCA5MDtcbiAgICAgIGNvbnN0IHVyZ2VuY3kgPSAwLjM1ICsgKDEgLSB0aGlzLnRpbWVSZW1haW5pbmcgLyB0b3RhbCkgKiAwLjY1O1xuICAgICAgdGhpcy5ncmlkLnNldE91dGJyZWFrVXJnZW5jeSh1cmdlbmN5KTtcblxuICAgICAgdGhpcy5vdXRicmVha1B1bHNlQWNjdW0gKz0gY2xhbXBlZER0O1xuICAgICAgY29uc3QgcHVsc2VJbnRlcnZhbCA9IHRoaXMudGltZVJlbWFpbmluZyA8PSAyMCA/IDEuNSA6IDMuNTtcbiAgICAgIGlmICh0aGlzLm91dGJyZWFrUHVsc2VBY2N1bSA+PSBwdWxzZUludGVydmFsKSB7XG4gICAgICAgIHRoaXMub3V0YnJlYWtQdWxzZUFjY3VtID0gMDtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdvdXRicmVha19wdWxzZScsIHRoaXMudGltZVJlbWFpbmluZyA8PSAyMCA/IDAuNSA6IDAuMjgpO1xuICAgICAgfVxuXG4gICAgICBpZiAodGhpcy50aW1lUmVtYWluaW5nIDw9IDApIHtcbiAgICAgICAgdGhpcy5oYW5kbGVPdXRicmVha1RpbWVvdXQoKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmdyaWQuc3RlcChjbGFtcGVkRHQpO1xuICAgIHRoaXMuZ3JpZC5yZW5kZXIoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3RhcnRMb29wKCk6IHZvaWQge1xuICAgIGNvbnN0IHRpY2sgPSAodHM6IG51bWJlcikgPT4ge1xuICAgICAgaWYgKCF0aGlzLmxhc3RUcykgdGhpcy5sYXN0VHMgPSB0cztcbiAgICAgIGNvbnN0IGR0ID0gKHRzIC0gdGhpcy5sYXN0VHMpIC8gMTAwMDtcbiAgICAgIHRoaXMubGFzdFRzID0gdHM7XG4gICAgICB0aGlzLnN0ZXAoZHQpO1xuICAgICAgdGhpcy5yYWZJZCA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aWNrKTtcbiAgICB9O1xuICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGljayk7XG4gIH1cblxuICBwcml2YXRlIHJlZ2lzdGVyV2luZG93SGFuZGxlKCk6IHZvaWQge1xuICAgIGNvbnN0IHNlbGYgPSB0aGlzO1xuICAgIGNvbnN0IGhhbmRsZTogR2FtZUhhbmRsZSA9IHtcbiAgICAgIGdldCBzdGF0ZSgpIHtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICBzY3JlZW46IHNlbGYuc2NyZWVuLFxuICAgICAgICAgIHBoYXNlOiBzZWxmLnBoYXNlLFxuICAgICAgICAgIHNjb3JlOiBzZWxmLnNjb3JlLFxuICAgICAgICAgIGxpdmVzOiBzZWxmLmxpdmVzLFxuICAgICAgICAgIHRvdGFsU3RhcnM6IHNlbGYuc2F2ZS50b3RhbFN0YXJzLFxuICAgICAgICAgIGNhc2VJZDogc2VsZi5hY3RpdmVDYXNlLmlkLFxuICAgICAgICAgIGRlcGFydG1lbnRJZDogc2VsZi5hY3RpdmVDYXNlLmRlcGFydG1lbnRJZCxcbiAgICAgICAgICB0aW1lUmVtYWluaW5nOiBzZWxmLnRpbWVSZW1haW5pbmcsXG4gICAgICAgICAgcGxheWVyOiB7XG4gICAgICAgICAgICBjYXNlSW5kZXg6IENBU0VTLmZpbmRJbmRleCgoYykgPT4gYy5pZCA9PT0gc2VsZi5hY3RpdmVDYXNlLmlkKSxcbiAgICAgICAgICAgIG1pc3Rha2VzOiBzZWxmLm1pc3Rha2VzLFxuICAgICAgICAgICAgaGludHNVc2VkOiBzZWxmLmhpbnRzVXNlZCxcbiAgICAgICAgICAgIGhpZ2hsaWdodDogc2VsZi5oaWdobGlnaHQsXG4gICAgICAgICAgfSxcbiAgICAgICAgfTtcbiAgICAgIH0sXG4gICAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5jZWlsKHNlY29uZHMgLyAwLjA1KSk7XG4gICAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgICBzZWxmLnN0ZXAoZHQpO1xuICAgICAgICB9XG4gICAgICB9LFxuICAgICAgcGF1c2UoKSB7XG4gICAgICAgIHNlbGYucGF1c2VkID0gdHJ1ZTtcbiAgICAgIH0sXG4gICAgICByZXN1bWUoKSB7XG4gICAgICAgIHNlbGYucGF1c2VkID0gZmFsc2U7XG4gICAgICB9LFxuICAgICAgbG9hZENhc2UoY2FzZUlkOiBzdHJpbmcpIHtcbiAgICAgICAgc2VsZi5sb2FkQ2FzZShjYXNlSWQpO1xuICAgICAgfSxcbiAgICAgIGF1dG9GaWxsVHJlZSgpIHtcbiAgICAgICAgc2VsZi5hdXRvRmlsbFRyZWUoKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgICB3aW5kb3cuZ2FtZSA9IGhhbmRsZTtcbiAgfVxuXG4gIHB1YmxpYyBkaXNwb3NlKCk6IHZvaWQge1xuICAgIGNhbmNlbEFuaW1hdGlvbkZyYW1lKHRoaXMucmFmSWQpO1xuICAgIHRoaXMuZ3JpZC5kaXNwb3NlKCk7XG4gIH1cbn1cblxud2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ0RPTUNvbnRlbnRMb2FkZWQnLCAoKSA9PiB7XG4gIG5ldyBCYXNlUmF0ZUNsaW5pY0FwcCgpO1xufSk7XG4iXSwKICAibWFwcGluZ3MiOiAiOztBQTREQSxNQUFNLDBCQUEwQjtBQUdoQyxNQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxXQUFTLGdCQUE4QztBQUNyRCxXQUFRLFdBQStDO0FBQUEsRUFDekQ7QUFFQSxXQUFTLGdCQUNQLFNBQ0EsSUFDWTtBQUNaLFFBQUksaUJBQWlCLElBQUksT0FBTyxHQUFHO0FBQ2pDLGFBQU8sUUFBUSxPQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLElBQzNEO0FBQ0EsV0FBTyxJQUFJLFFBQVcsQ0FBQyxTQUFTLFdBQVc7QUFDekMsVUFBSSxVQUFVO0FBQ2QsWUFBTSxRQUFRLFdBQVcsTUFBTTtBQUM3QixZQUFJLFFBQVM7QUFDYixrQkFBVTtBQUNWLHlCQUFpQixJQUFJLE9BQU87QUFDNUIsZ0JBQVE7QUFBQSxVQUNOO0FBQUEsUUFDRjtBQUNBLGVBQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFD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
