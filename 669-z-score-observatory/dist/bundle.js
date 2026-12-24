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

  // src/cases.ts
  var BENCHMARK_CASES = [
    {
      id: "admissions-desk",
      code: "CASE 01",
      title: "Admissions Exam Desk",
      category: "Standardized Testing",
      briefing: "Compare two scholarship finalists tested on completely different math scales.",
      direction: "higher",
      contenders: [
        {
          id: "sat-math",
          name: "SAT Math",
          scaleLabel: "200\u2013800 Scale",
          unit: "pts",
          rawScore: 680,
          mean: 520,
          sd: 100,
          color: "#38BDF8",
          accentGlow: "rgba(56, 189, 248, 0.55)"
        },
        {
          id: "act-math",
          name: "ACT Math",
          scaleLabel: "1\u201336 Scale",
          unit: "pts",
          rawScore: 30,
          mean: 21,
          sd: 5,
          color: "#A78BFA",
          accentGlow: "rgba(167, 139, 250, 0.55)"
        }
      ],
      empiricalTask: {
        prompt: "Shade the middle 68% of the distribution (\u22121\u03C3 to +1\u03C3).",
        shortHint: "Select both central bands between \u22121\u03C3 and +1\u03C3 (34% + 34% = 68%).",
        targetBands: [3, 4],
        targetPercentLabel: "68%"
      }
    },
    {
      id: "track-field-vault",
      code: "CASE 02",
      title: "Track & Field Jumps",
      category: "Athletics Benchmark",
      briefing: "Standardize two championship jump marks\u2014watch for statistical outliers (|z| \u2265 2).",
      direction: "higher",
      contenders: [
        {
          id: "high-jump",
          name: "High Jump",
          scaleLabel: "Indoor Finals",
          unit: "m",
          rawScore: 2.34,
          mean: 2.1,
          sd: 0.1,
          color: "#38BDF8",
          accentGlow: "rgba(56, 189, 248, 0.55)"
        },
        {
          id: "long-jump",
          name: "Long Jump",
          scaleLabel: "Outdoor Finals",
          unit: "m",
          rawScore: 8.2,
          mean: 7.6,
          sd: 0.3,
          color: "#FBBF24",
          accentGlow: "rgba(251, 191, 36, 0.55)"
        }
      ],
      empiricalTask: {
        prompt: "Shade the upper outlier tail: top 2.5% (z > +2\u03C3).",
        shortHint: "Select the two rightmost bands above +2\u03C3 (2.35% + 0.15% = 2.5%).",
        targetBands: [6, 7],
        targetPercentLabel: "2.5%"
      }
    },
    {
      id: "stem-olympiad",
      code: "CASE 03",
      title: "STEM Olympiad Finals",
      category: "Academic Tri-Scale",
      briefing: "Three finalists topped different subjects. Convert all three to Z-scores to crown the overall MVP.",
      direction: "higher",
      contenders: [
        {
          id: "physics-bowl",
          name: "Physics Bowl",
          scaleLabel: "100-pt Exam",
          unit: "pts",
          rawScore: 88,
          mean: 72,
          sd: 8,
          color: "#38BDF8",
          accentGlow: "rgba(56, 189, 248, 0.55)"
        },
        {
          id: "chem-lab",
          name: "Chemistry Lab",
          scaleLabel: "600-pt Index",
          unit: "pts",
          rawScore: 460,
          mean: 400,
          sd: 40,
          color: "#A78BFA",
          accentGlow: "rgba(167, 139, 250, 0.55)"
        },
        {
          id: "math-proof",
          name: "Math Proof",
          scaleLabel: "90-pt Rubric",
          unit: "pts",
          rawScore: 74,
          mean: 68,
          sd: 6,
          color: "#FBBF24",
          accentGlow: "rgba(251, 191, 36, 0.55)"
        }
      ],
      empiricalTask: {
        prompt: "Shade the middle 95% of all scores (\u22122\u03C3 to +2\u03C3).",
        shortHint: "Select all four bands from \u22122\u03C3 to +2\u03C3 (13.5 + 34 + 34 + 13.5 = 95%).",
        targetBands: [2, 3, 4, 5],
        targetPercentLabel: "95%"
      }
    },
    {
      id: "sprint-eras",
      code: "CASE 04",
      title: "Cross-Era 100m Sprints",
      category: "Historical Speed Desk",
      briefing: "Lower time is faster! Compute z = (x \u2212 \u03BC)/\u03C3; a more negative z means stronger dominance.",
      direction: "lower",
      contenders: [
        {
          id: "era-1968",
          name: "1968 Era Finalist",
          scaleLabel: "1968 Finals Pool",
          unit: "s",
          rawScore: 9.95,
          mean: 10.35,
          sd: 0.2,
          color: "#38BDF8",
          accentGlow: "rgba(56, 189, 248, 0.55)"
        },
        {
          id: "era-2024",
          name: "2024 Era Finalist",
          scaleLabel: "2024 Finals Pool",
          unit: "s",
          rawScore: 9.81,
          mean: 10.05,
          sd: 0.16,
          color: "#FBBF24",
          accentGlow: "rgba(251, 191, 36, 0.55)"
        }
      ],
      empiricalTask: {
        prompt: "Shade the elite fast tail: bottom 2.5% of times (z < \u22122\u03C3).",
        shortHint: "Select both leftmost bands below \u22122\u03C3 (0.15% + 2.35% = 2.5%).",
        targetBands: [0, 1],
        targetPercentLabel: "2.5%"
      }
    },
    {
      id: "multisport-combine",
      code: "CASE 05",
      title: "Multi-Sport Combine",
      category: "Cross-Discipline Desk",
      briefing: "Compare athletes across Decathlon, Archery, and Gymnastics on a single normal curve.",
      direction: "higher",
      contenders: [
        {
          id: "decathlon",
          name: "Decathlon",
          scaleLabel: "IAAF Points",
          unit: "pts",
          rawScore: 8650,
          mean: 7900,
          sd: 300,
          color: "#38BDF8",
          accentGlow: "rgba(56, 189, 248, 0.55)"
        },
        {
          id: "archery",
          name: "Archery 70m",
          scaleLabel: "720-pt Round",
          unit: "pts",
          rawScore: 678,
          mean: 650,
          sd: 20,
          color: "#A78BFA",
          accentGlow: "rgba(167, 139, 250, 0.55)"
        },
        {
          id: "gymnastics",
          name: "Gymnastics AA",
          scaleLabel: "All-Around",
          unit: "pts",
          rawScore: 84.5,
          mean: 80,
          sd: 2.5,
          color: "#FBBF24",
          accentGlow: "rgba(251, 191, 36, 0.55)"
        }
      ],
      empiricalTask: {
        prompt: "Shade the upper 16% tail (z > +1\u03C3).",
        shortHint: "Select all bands to the right of +1\u03C3 (13.5% + 2.35% + 0.15% = 16%).",
        targetBands: [5, 6, 7],
        targetPercentLabel: "16%"
      }
    },
    {
      id: "weather-anomalies",
      code: "CASE 06",
      title: "Atmospheric Anomalies",
      category: "Telemetry Observatory",
      briefing: "Rank three regional weather readings by how extreme each anomaly is above seasonal norms.",
      direction: "higher",
      contenders: [
        {
          id: "solar-flux",
          name: "Solar Flux",
          scaleLabel: "SFU Index",
          unit: "sfu",
          rawScore: 195,
          mean: 150,
          sd: 25,
          color: "#38BDF8",
          accentGlow: "rgba(56, 189, 248, 0.55)"
        },
        {
          id: "wind-gust",
          name: "Ridge Gust",
          scaleLabel: "Peak km/h",
          unit: "km/h",
          rawScore: 128,
          mean: 92,
          sd: 15,
          color: "#A78BFA",
          accentGlow: "rgba(167, 139, 250, 0.55)"
        },
        {
          id: "baro-surge",
          name: "Barometric Peak",
          scaleLabel: "hPa Reading",
          unit: "hPa",
          rawScore: 1044,
          mean: 1020,
          sd: 12,
          color: "#FBBF24",
          accentGlow: "rgba(251, 191, 36, 0.55)"
        }
      ],
      empiricalTask: {
        prompt: "Shade the middle 99.7% of normal variation (\u22123\u03C3 to +3\u03C3).",
        shortHint: "Select all six bands between \u22123\u03C3 and +3\u03C3, leaving only the two extreme 0.15% tails unshaded.",
        targetBands: [1, 2, 3, 4, 5, 6],
        targetPercentLabel: "99.7%"
      }
    },
    {
      id: "grad-fellowship",
      code: "CASE 07",
      title: "Fellowship Grand Finals",
      category: "Graduate Benchmarking",
      briefing: "Final shift case: compare three graduate entrance exams to award the Observatory Medal.",
      direction: "higher",
      contenders: [
        {
          id: "gre-quant",
          name: "GRE Quant",
          scaleLabel: "130\u2013170 Scale",
          unit: "pts",
          rawScore: 167,
          mean: 153,
          sd: 7,
          color: "#38BDF8",
          accentGlow: "rgba(56, 189, 248, 0.55)"
        },
        {
          id: "mcat-bio",
          name: "MCAT Bio",
          scaleLabel: "118\u2013132 Scale",
          unit: "pts",
          rawScore: 131,
          mean: 125,
          sd: 2.5,
          color: "#A78BFA",
          accentGlow: "rgba(167, 139, 250, 0.55)"
        },
        {
          id: "lsat-logic",
          name: "LSAT Logic",
          scaleLabel: "120\u2013180 Scale",
          unit: "pts",
          rawScore: 171,
          mean: 152,
          sd: 10,
          color: "#FBBF24",
          accentGlow: "rgba(251, 191, 36, 0.55)"
        }
      ],
      empiricalTask: {
        prompt: "Shade only the +1\u03C3 to +2\u03C3 band (13.5% of scores).",
        shortHint: "Select just the single band between +1\u03C3 and +2\u03C3.",
        targetBands: [5],
        targetPercentLabel: "13.5%"
      }
    }
  ];

  // src/math.ts
  function normalPdf(z) {
    return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  }
  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    const ax = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * ax);
    const a1 = 0.254829592;
    const a2 = -0.284496736;
    const a3 = 1.421413741;
    const a4 = -1.453152027;
    const a5 = 1.061405429;
    const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax);
    return sign * y;
  }
  function normalCdf(z) {
    return 0.5 * (1 + erf(z / Math.SQRT2));
  }
  function computeZScore(raw, mean, sd) {
    return Math.round((raw - mean) / sd * 100) / 100;
  }
  function computeStandingPercentile(z, direction) {
    const p = direction === "higher" ? normalCdf(z) : normalCdf(-z);
    return Math.min(99.9, Math.max(0.1, Math.round(p * 1e3) / 10));
  }
  function formatZ(z) {
    const rounded = Math.round(z * 100) / 100;
    if (Math.abs(rounded) < 5e-3) return "0.00";
    return (rounded > 0 ? "+" : "") + rounded.toFixed(2);
  }
  function formatOrdinalPercentile(p) {
    const rounded = p.toFixed(1);
    const whole = Math.floor(p);
    const mod100 = whole % 100;
    let suffix = "th";
    if (mod100 < 11 || mod100 > 13) {
      if (whole % 10 === 1) suffix = "st";
      else if (whole % 10 === 2) suffix = "nd";
      else if (whole % 10 === 3) suffix = "rd";
    }
    return `${rounded}${suffix} %ile`;
  }
  var SIGMA_BANDS = [
    { index: 0, zMin: -4, zMax: -3, label: "< \u22123\u03C3", shortLabel: "0.15%", percent: 0.15 },
    { index: 1, zMin: -3, zMax: -2, label: "\u22123\u03C3 to \u22122\u03C3", shortLabel: "2.35%", percent: 2.35 },
    { index: 2, zMin: -2, zMax: -1, label: "\u22122\u03C3 to \u22121\u03C3", shortLabel: "13.5%", percent: 13.5 },
    { index: 3, zMin: -1, zMax: 0, label: "\u22121\u03C3 to 0", shortLabel: "34%", percent: 34 },
    { index: 4, zMin: 0, zMax: 1, label: "0 to +1\u03C3", shortLabel: "34%", percent: 34 },
    { index: 5, zMin: 1, zMax: 2, label: "+1\u03C3 to +2\u03C3", shortLabel: "13.5%", percent: 13.5 },
    { index: 6, zMin: 2, zMax: 3, label: "+2\u03C3 to +3\u03C3", shortLabel: "2.35%", percent: 2.35 },
    { index: 7, zMin: 3, zMax: 4, label: "> +3\u03C3", shortLabel: "0.15%", percent: 0.15 }
  ];
  function sumShadedPercent(selectedIndices) {
    const total = selectedIndices.reduce((acc, idx) => {
      const band = SIGMA_BANDS[idx];
      return acc + (band ? band.percent : 0);
    }, 0);
    return Math.round(total * 100) / 100;
  }
  function arraysEqualSorted(a, b) {
    if (a.length !== b.length) return false;
    const sa = [...a].sort((x, y) => x - y);
    const sb = [...b].sort((x, y) => x - y);
    for (let i = 0; i < sa.length; i++) {
      if (sa[i] !== sb[i]) return false;
    }
    return true;
  }

  // src/curveCanvas.ts
  var Z_MIN = -3.75;
  var Z_MAX = 3.75;
  var PEAK_PDF = normalPdf(0);
  var CurveCanvas = class {
    canvas;
    ctx;
    stageEl = null;
    callbacks;
    width = 1280;
    height = 720;
    dpr = 1;
    time = 0;
    hoverBand = -1;
    isDraggingZ = false;
    activePointerId = null;
    flashIntensity = 0;
    flashColor = "#38BDF8";
    errorFlash = 0;
    waveSweep = -1;
    // 0..1 when sweeping across curve
    arcSparks = [];
    burstParticles = [];
    dust = [];
    latestState = {
      screen: "title",
      phase: "standardize",
      contenders: [],
      progress: [],
      selectedIndex: 0,
      shadedBands: [],
      direction: "higher"
    };
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("Could not initialize 2D canvas context");
      }
      this.ctx = context;
      this.callbacks = callbacks;
      for (let i = 0; i < 48; i++) {
        this.dust.push({
          nx: Math.random(),
          ny: Math.random(),
          r: 0.8 + Math.random() * 1.6,
          speed: 4e-3 + Math.random() * 0.01,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.14 + Math.random() * 0.32
        });
      }
      this.bindPointerEvents();
      this.resize();
    }
    setStageElement(el) {
      this.stageEl = el;
    }
    setState(state) {
      this.latestState = state;
    }
    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(320, window.innerWidth);
      this.height = Math.max(320, window.innerHeight);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
    }
    triggerOutlierFlash(z, color) {
      this.flashIntensity = 1;
      this.flashColor = color;
      this.waveSweep = 0;
      const plot = this.getPlotRect();
      const ox = this.zToX(z, plot);
      const oy = this.zToY(z, plot);
      for (let i = 0; i < 16; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const speed = (2 + Math.random() * 2.8) * dir;
        this.arcSparks.push({
          z,
          vz: speed,
          life: 0,
          maxLife: 0.85 + Math.random() * 0.55,
          color: i % 3 === 0 ? "#FFFFFF" : i % 2 === 0 ? color : "#38BDF8",
          size: 2.2 + Math.random() * 2.4,
          offsetY: (Math.random() - 0.5) * 6,
          trail: [{ x: ox, y: oy }]
        });
      }
      for (let i = 0; i < 24; i++) {
        const angle = Math.PI * 2 * i / 24 + (Math.random() - 0.5) * 0.25;
        const spd = 70 + Math.random() * 190;
        this.burstParticles.push({
          x: ox,
          y: oy,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 20,
          life: 0,
          maxLife: 0.5 + Math.random() * 0.45,
          color: i % 3 === 0 ? "#FFFFFF" : color,
          size: 1.8 + Math.random() * 2.2
        });
      }
    }
    triggerLockSpark(z, color) {
      const plot = this.getPlotRect();
      const ox = this.zToX(z, plot);
      const oy = this.zToY(z, plot);
      this.flashIntensity = Math.max(this.flashIntensity, 0.32);
      this.flashColor = color;
      for (let i = 0; i < 12; i++) {
        const angle = Math.PI * 2 * i / 12 + Math.random() * 0.2;
        const spd = 45 + Math.random() * 105;
        this.burstParticles.push({
          x: ox,
          y: oy,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 15,
          life: 0,
          maxLife: 0.4 + Math.random() * 0.25,
          color: i % 3 === 0 ? "#FFFFFF" : color,
          size: 1.5 + Math.random() * 1.8
        });
      }
    }
    triggerCaseCelebration() {
      this.flashIntensity = 0.85;
      this.flashColor = "#38BDF8";
      this.waveSweep = 0;
      const colors = ["#38BDF8", "#A78BFA", "#FBBF24", "#FFFFFF"];
      for (let i = 0; i < 20; i++) {
        const startZ = i % 2 === 0 ? -3.4 : 3.4;
        const dir = startZ < 0 ? 1 : -1;
        this.arcSparks.push({
          z: startZ,
          vz: dir * (3.2 + Math.random() * 2.4),
          life: 0,
          maxLife: 1.05 + Math.random() * 0.45,
          color: colors[i % colors.length],
          size: 2.4 + Math.random() * 2.2,
          offsetY: (Math.random() - 0.5) * 8,
          trail: []
        });
      }
    }
    triggerErrorPulse() {
      this.errorFlash = 0.75;
    }
    update(dt) {
      const clampedDt = Math.min(dt, 0.05);
      this.time += clampedDt;
      if (this.flashIntensity > 0) {
        this.flashIntensity = Math.max(0, this.flashIntensity - clampedDt * 1.65);
      }
      if (this.errorFlash > 0) {
        this.errorFlash = Math.max(0, this.errorFlash - clampedDt * 2.6);
      }
      if (this.waveSweep >= 0) {
        this.waveSweep += clampedDt * 1.35;
        if (this.waveSweep > 1.25) this.waveSweep = -1;
      }
      const plot = this.getPlotRect();
      for (let i = this.arcSparks.length - 1; i >= 0; i--) {
        const s = this.arcSparks[i];
        s.life += clampedDt;
        s.z += s.vz * clampedDt;
        const sx = this.zToX(s.z, plot);
        const sy = this.zToY(s.z, plot) + s.offsetY;
        s.trail.push({ x: sx, y: sy });
        if (s.trail.length > 14) s.trail.shift();
        if (s.life >= s.maxLife || s.z < Z_MIN - 0.3 || s.z > Z_MAX + 0.3) {
          this.arcSparks.splice(i, 1);
        }
      }
      for (let i = this.burstParticles.length - 1; i >= 0; i--) {
        const p = this.burstParticles[i];
        p.life += clampedDt;
        p.x += p.vx * clampedDt;
        p.y += p.vy * clampedDt;
        p.vx *= Math.pow(0.18, clampedDt);
        p.vy *= Math.pow(0.18, clampedDt);
        if (p.life >= p.maxLife) {
          this.burstParticles.splice(i, 1);
        }
      }
    }
    render() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      this.drawBackdrop(ctx);
      if (this.latestState.screen === "title" || this.latestState.screen === "gameover") {
        this.drawAmbientTitleCurves(ctx);
        this.drawVfx(ctx);
        ctx.restore();
        return;
      }
      const plot = this.getPlotRect();
      this.drawPlotGrid(ctx, plot);
      this.drawShadedBands(ctx, plot);
      this.drawGaussianCurve(ctx, plot);
      this.drawSigmaAxis(ctx, plot);
      this.drawContenderMarkers(ctx, plot);
      this.drawVfx(ctx);
      ctx.restore();
    }
    getPlotRect() {
      if (this.stageEl && this.latestState.screen === "playing") {
        const r = this.stageEl.getBoundingClientRect();
        if (r.width > 120 && r.height > 90) {
          const padX2 = Math.max(22, Math.min(44, r.width * 0.055));
          const padTop = Math.max(22, Math.min(42, r.height * 0.12));
          const padBottom = Math.max(30, Math.min(46, r.height * 0.16));
          const w2 = Math.max(120, r.width - padX2 * 2);
          const h2 = Math.max(70, r.height - padTop - padBottom);
          return {
            x: r.left + padX2,
            y: r.top + padTop,
            w: w2,
            h: h2,
            baselineY: r.top + padTop + h2,
            peakHeight: h2 * 0.92
          };
        }
      }
      const padX = this.width * 0.08;
      const w = this.width - padX * 2;
      const h = this.height * 0.44;
      const y = this.height * 0.26;
      return {
        x: padX,
        y,
        w,
        h,
        baselineY: y + h,
        peakHeight: h * 0.92
      };
    }
    zToX(z, plot) {
      const t = (z - Z_MIN) / (Z_MAX - Z_MIN);
      return plot.x + t * plot.w;
    }
    xToZ(x, plot) {
      const t = (x - plot.x) / plot.w;
      return Z_MIN + t * (Z_MAX - Z_MIN);
    }
    zToY(z, plot) {
      const norm = normalPdf(z) / PEAK_PDF;
      return plot.baselineY - norm * plot.peakHeight;
    }
    drawBackdrop(ctx) {
      const grad = ctx.createRadialGradient(
        this.width * 0.38,
        this.height * 0.35,
        40,
        this.width * 0.5,
        this.height * 0.5,
        Math.max(this.width, this.height) * 0.85
      );
      grad.addColorStop(0, "#141D44");
      grad.addColorStop(0.55, "#0C122B");
      grad.addColorStop(1, "#070B1A");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
      const gridSpacing = 44;
      ctx.strokeStyle = "rgba(99, 130, 210, 0.065)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < this.width; x += gridSpacing) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, this.height);
      }
      for (let y = 0; y < this.height; y += gridSpacing) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(this.width, y + 0.5);
      }
      ctx.stroke();
      for (const mote of this.dust) {
        const mx = mote.nx * this.width;
        const my = ((mote.ny - this.time * mote.speed) % 1 + 1) % 1 * this.height;
        const twinkle = 0.65 + 0.35 * Math.sin(this.time * 1.8 + mote.phase);
        ctx.fillStyle = `rgba(147, 197, 253, ${mote.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(mx, my, mote.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (this.flashIntensity > 0.01) {
        ctx.save();
        ctx.globalAlpha = this.flashIntensity * 0.16;
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.restore();
      }
    }
    drawAmbientTitleCurves(ctx) {
      const baseY = this.height * 0.72;
      const peakH = this.height * 0.38;
      const curves = [
        { mean: -0.65, sd: 1.15, color: "rgba(167, 139, 250, 0.38)", fill: "rgba(167, 139, 250, 0.07)", phase: 0 },
        { mean: 0.75, sd: 0.9, color: "rgba(251, 191, 36, 0.32)", fill: "rgba(251, 191, 36, 0.05)", phase: 2.1 },
        { mean: 0, sd: 1, color: "#38BDF8", fill: "rgba(56, 189, 248, 0.12)", phase: 1 }
      ];
      for (const c of curves) {
        const breathe = 1 + 0.04 * Math.sin(this.time * 1.1 + c.phase);
        const shift = Math.sin(this.time * 0.45 + c.phase) * 0.2;
        ctx.beginPath();
        const steps = 140;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const z = Z_MIN + t * (Z_MAX - Z_MIN);
          const x = t * this.width;
          const val = normalPdf((z - (c.mean + shift)) / c.sd) / PEAK_PDF;
          const y = baseY - val * peakH * breathe;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.save();
        ctx.lineTo(this.width, baseY);
        ctx.lineTo(0, baseY);
        ctx.closePath();
        ctx.fillStyle = c.fill;
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.shadowColor = c.color;
        ctx.shadowBlur = 18;
        ctx.strokeStyle = c.color;
        ctx.lineWidth = c.mean === 0 ? 3 : 1.75;
        ctx.stroke();
        ctx.restore();
      }
      const sparkZ = Math.sin(this.time * 0.85) * 2.6;
      const sx = (sparkZ - Z_MIN) / (Z_MAX - Z_MIN) * this.width;
      const sy = baseY - normalPdf(sparkZ) / PEAK_PDF * peakH * (1 + 0.04 * Math.sin(this.time * 1.1 + 1));
      ctx.save();
      ctx.shadowColor = "#38BDF8";
      ctx.shadowBlur = 20;
      ctx.fillStyle = "#E0F2FE";
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawPlotGrid(ctx, plot) {
      ctx.save();
      ctx.fillStyle = "rgba(9, 14, 36, 0.48)";
      ctx.strokeStyle = "rgba(129, 140, 248, 0.16)";
      ctx.lineWidth = 1;
      const pad = 12;
      this.roundRect(ctx, plot.x - pad, plot.y - pad, plot.w + pad * 2, plot.h + pad + 34, 14);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      for (let s = -3; s <= 3; s++) {
        const gx = this.zToX(s, plot);
        const topY = this.zToY(s, plot);
        ctx.save();
        ctx.strokeStyle = s === 0 ? "rgba(148, 163, 184, 0.42)" : "rgba(148, 163, 184, 0.2)";
        ctx.lineWidth = s === 0 ? 1.5 : 1;
        ctx.setLineDash(s === 0 ? [5, 4] : [3, 5]);
        ctx.beginPath();
        ctx.moveTo(gx, topY);
        ctx.lineTo(gx, plot.baselineY);
        ctx.stroke();
        ctx.restore();
      }
    }
    drawShadedBands(ctx, plot) {
      const { phase, shadedBands, contenders, progress, selectedIndex } = this.latestState;
      if (phase === "standardize") {
        const activeProg = progress[selectedIndex];
        const activeContender = contenders[selectedIndex];
        if (activeProg && activeContender && !activeProg.locked) {
          const zEnd = Math.max(Z_MIN, Math.min(Z_MAX, activeProg.currentZ));
          const fillFrom = this.latestState.direction === "lower" ? Z_MIN : Z_MIN;
          this.fillCurveRange(
            ctx,
            plot,
            fillFrom,
            zEnd,
            activeContender.color,
            0.16
          );
        }
      }
      if (phase === "shade" || phase === "rank" || phase === "case_complete") {
        const shadedSet = new Set(shadedBands);
        for (const band of SIGMA_BANDS) {
          const isSelected = shadedSet.has(band.index);
          const isHovered = phase === "shade" && this.hoverBand === band.index;
          const zA = Math.max(Z_MIN, band.zMin);
          const zB = Math.min(Z_MAX, band.zMax);
          if (isSelected) {
            this.fillCurveRange(ctx, plot, zA, zB, "#38BDF8", 0.42, "#818CF8");
          } else if (isHovered) {
            this.fillCurveRange(ctx, plot, zA, zB, "#94A3B8", 0.16);
          }
          if (phase === "shade") {
            const midZ = (zA + zB) * 0.5;
            const midX = this.zToX(midZ, plot);
            const curveY = this.zToY(midZ, plot);
            const labelY = Math.min(plot.baselineY - 12, Math.max(curveY + 18, plot.baselineY - (plot.baselineY - curveY) * 0.45));
            ctx.save();
            ctx.font = `600 ${plot.w < 460 ? 10 : 12}px "Space Mono", monospace`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            if (band.index === 0 || band.index === 7) {
              const tailY = curveY - 14;
              ctx.fillStyle = isSelected ? "#E0F2FE" : isHovered ? "#CBD5E1" : "rgba(148, 163, 184, 0.72)";
              ctx.fillText(band.shortLabel, midX, tailY);
            } else {
              ctx.fillStyle = isSelected ? "#FFFFFF" : isHovered ? "#E2E8F0" : "rgba(148, 163, 184, 0.78)";
              ctx.fillText(band.shortLabel, midX, labelY);
            }
            ctx.restore();
          }
        }
      }
    }
    fillCurveRange(ctx, plot, zStart, zEnd, colorA, alpha, colorB) {
      if (zEnd <= zStart) return;
      const steps = Math.max(12, Math.ceil((zEnd - zStart) * 28));
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(this.zToX(zStart, plot), plot.baselineY);
      for (let i = 0; i <= steps; i++) {
        const z = zStart + (zEnd - zStart) * i / steps;
        ctx.lineTo(this.zToX(z, plot), this.zToY(z, plot));
      }
      ctx.lineTo(this.zToX(zEnd, plot), plot.baselineY);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, plot.y, 0, plot.baselineY);
      grad.addColorStop(0, colorA);
      grad.addColorStop(1, colorB || colorA);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }
    drawGaussianCurve(ctx, plot) {
      ctx.save();
      ctx.strokeStyle = this.errorFlash > 0.05 ? `rgba(248, 113, 113, ${0.45 + this.errorFlash * 0.55})` : "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(plot.x, plot.baselineY + 0.5);
      ctx.lineTo(plot.x + plot.w, plot.baselineY + 0.5);
      ctx.stroke();
      ctx.restore();
      const steps = 180;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const z = Z_MIN + (Z_MAX - Z_MIN) * i / steps;
        const x = this.zToX(z, plot);
        const y = this.zToY(z, plot);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const grad = ctx.createLinearGradient(plot.x, 0, plot.x + plot.w, 0);
      grad.addColorStop(0, "#818CF8");
      grad.addColorStop(0.5, "#38BDF8");
      grad.addColorStop(1, "#A78BFA");
      ctx.shadowColor = this.flashIntensity > 0.1 ? this.flashColor : "#38BDF8";
      ctx.shadowBlur = 14 + this.flashIntensity * 26;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3 + this.flashIntensity * 2.2;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = this.flashIntensity > 0.25 ? "#FFFFFF" : "rgba(224, 242, 254, 0.85)";
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
      if (this.waveSweep >= 0 && this.waveSweep <= 1.2) {
        const centerZ = Z_MIN + this.waveSweep * (Z_MAX - Z_MIN);
        const span = 0.65;
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= 32; i++) {
          const z = Math.max(Z_MIN, Math.min(Z_MAX, centerZ - span + 2 * span * i / 32));
          const x = this.zToX(z, plot);
          const y = this.zToY(z, plot);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.shadowColor = "#FFFFFF";
        ctx.shadowBlur = 24;
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 4.5;
        ctx.stroke();
        ctx.restore();
      }
    }
    drawSigmaAxis(ctx, plot) {
      ctx.save();
      ctx.font = `600 ${plot.w < 460 ? 11 : 12}px "Space Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let s = -3; s <= 3; s++) {
        const x = this.zToX(s, plot);
        ctx.fillStyle = s === 0 ? "#E2E8F0" : "#94A3B8";
        const label = s === 0 ? "0 (\u03BC)" : s > 0 ? `+${s}\u03C3` : `\u2212${Math.abs(s)}\u03C3`;
        ctx.fillText(label, x, plot.baselineY + 8);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, plot.baselineY - 3);
        ctx.lineTo(x, plot.baselineY + 4);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawContenderMarkers(ctx, plot) {
      const { contenders, progress, selectedIndex, phase } = this.latestState;
      if (!contenders.length) return;
      const placedLabels = [];
      const order = contenders.map((_, idx) => idx).sort((a, b) => {
        if (a === selectedIndex) return 1;
        if (b === selectedIndex) return -1;
        return a - b;
      });
      for (const idx of order) {
        const c = contenders[idx];
        const p = progress[idx];
        if (!c || !p) continue;
        const isActive = phase === "standardize" && idx === selectedIndex && !p.locked;
        if (!p.locked && !isActive) continue;
        const z = Math.max(Z_MIN + 0.05, Math.min(Z_MAX - 0.05, p.currentZ));
        const mx = this.zToX(z, plot);
        const my = this.zToY(z, plot);
        ctx.save();
        ctx.strokeStyle = c.color;
        ctx.lineWidth = isActive ? 2.2 : 1.8;
        if (isActive) ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx, plot.baselineY);
        ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.shadowColor = c.color;
        ctx.shadowBlur = isActive ? 18 : 12;
        ctx.fillStyle = isActive ? "#FFFFFF" : c.color;
        ctx.beginPath();
        ctx.arc(mx, my, isActive ? 6.5 : 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
        if (p.locked && p.isOutlier) {
          const pulse = 1 + 0.18 * Math.sin(this.time * 4.5 + idx);
          ctx.save();
          ctx.strokeStyle = "#FBBF24";
          ctx.lineWidth = 1.5;
          ctx.globalAlpha = 0.75;
          ctx.beginPath();
          ctx.arc(mx, my, 10.5 * pulse, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        const tagTitle = p.locked ? `${c.name}: z=${formatZ(p.targetZ)}` : `${c.name}: z=${formatZ(p.currentZ)}`;
        const tagSub = p.locked ? formatOrdinalPercentile(p.percentile) : "Drag or step Z";
        ctx.save();
        ctx.font = '700 11px "Chakra Petch", sans-serif';
        const w1 = ctx.measureText(tagTitle).width;
        ctx.font = '500 10px "Space Mono", monospace';
        const w2 = ctx.measureText(tagSub).width;
        const boxW = Math.max(w1, w2) + 18;
        const boxH = 34;
        let bx = mx - boxW / 2;
        bx = Math.max(plot.x - 4, Math.min(plot.x + plot.w - boxW + 4, bx));
        let by = my - boxH - 14;
        if (by < plot.y - 6) by = my + 14;
        for (let attempt = 0; attempt < 5; attempt++) {
          const collides = placedLabels.some(
            (l) => bx < l.x + l.w + 6 && bx + boxW + 6 > l.x && by < l.y + l.h + 4 && by + boxH + 4 > l.y
          );
          if (!collides) break;
          by -= boxH + 6;
          if (by < plot.y - 8) {
            by = my + 16 + attempt * (boxH + 4);
          }
        }
        placedLabels.push({ x: bx, y: by, w: boxW, h: boxH });
        ctx.fillStyle = "rgba(11, 16, 38, 0.92)";
        ctx.strokeStyle = c.color;
        ctx.lineWidth = isActive ? 1.8 : 1.25;
        this.roundRect(ctx, bx, by, boxW, boxH, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#F8FAFC";
        ctx.font = '700 11px "Chakra Petch", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(tagTitle, bx + boxW / 2, by + 4);
        ctx.fillStyle = p.locked ? c.color : "#94A3B8";
        ctx.font = '500 10px "Space Mono", monospace';
        ctx.fillText(tagSub, bx + boxW / 2, by + 18);
        ctx.restore();
      }
    }
    drawVfx(ctx) {
      for (const s of this.arcSparks) {
        const alpha = Math.max(0, 1 - s.life / s.maxLife);
        if (s.trail.length > 1) {
          ctx.save();
          ctx.beginPath();
          for (let i = 0; i < s.trail.length; i++) {
            const pt = s.trail[i];
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.strokeStyle = s.color;
          ctx.globalAlpha = alpha * 0.85;
          ctx.shadowColor = s.color;
          ctx.shadowBlur = 14;
          ctx.lineWidth = s.size;
          ctx.lineCap = "round";
          ctx.stroke();
          ctx.restore();
        }
        const head = s.trail[s.trail.length - 1];
        if (head) {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = "#FFFFFF";
          ctx.shadowColor = s.color;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(head.x, head.y, s.size * 0.95, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      for (const p of this.burstParticles) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
    bindPointerEvents() {
      this.canvas.addEventListener("pointerdown", (e) => {
        if (this.latestState.screen !== "playing") return;
        const plot = this.getPlotRect();
        if (!this.isInsidePlot(e.clientX, e.clientY, plot)) return;
        if (this.latestState.phase === "standardize") {
          this.isDraggingZ = true;
          this.activePointerId = e.pointerId;
          this.canvas.setPointerCapture?.(e.pointerId);
          this.updateScrubFromClientX(e.clientX, plot);
        } else if (this.latestState.phase === "shade") {
          const bandIdx = this.clientXToBand(e.clientX, plot);
          if (bandIdx >= 0) {
            this.callbacks.onToggleBand(bandIdx);
          }
        }
      });
      this.canvas.addEventListener("pointermove", (e) => {
        if (this.latestState.screen !== "playing") return;
        const plot = this.getPlotRect();
        if (this.isDraggingZ && this.activePointerId === e.pointerId && this.latestState.phase === "standardize") {
          this.updateScrubFromClientX(e.clientX, plot);
          return;
        }
        if (this.latestState.phase === "shade" && this.isInsidePlot(e.clientX, e.clientY, plot)) {
          this.hoverBand = this.clientXToBand(e.clientX, plot);
          this.canvas.style.cursor = "pointer";
        } else if (this.latestState.phase === "standardize" && this.isInsidePlot(e.clientX, e.clientY, plot)) {
          this.hoverBand = -1;
          this.canvas.style.cursor = "ew-resize";
        } else {
          this.hoverBand = -1;
          this.canvas.style.cursor = "default";
        }
      });
      const endDrag = (e) => {
        if (this.activePointerId === e.pointerId) {
          this.isDraggingZ = false;
          this.activePointerId = null;
        }
      };
      this.canvas.addEventListener("pointerup", endDrag);
      this.canvas.addEventListener("pointercancel", endDrag);
    }
    isInsidePlot(cx, cy, plot) {
      return cx >= plot.x - 16 && cx <= plot.x + plot.w + 16 && cy >= plot.y - 16 && cy <= plot.baselineY + 34;
    }
    updateScrubFromClientX(clientX, plot) {
      const rawZ = this.xToZ(clientX, plot);
      const clamped = Math.max(-3.5, Math.min(3.5, rawZ));
      const snapped = Math.round(clamped * 20) / 20;
      this.callbacks.onScrubZ(snapped);
    }
    clientXToBand(clientX, plot) {
      const z = this.xToZ(clientX, plot);
      for (const band of SIGMA_BANDS) {
        if (z >= band.zMin && z < band.zMax) return band.index;
      }
      if (z < -3) return 0;
      if (z >= 3) return 7;
      return -1;
    }
  };

  // src/game.ts
  var SAVE_KEY = "zscore_observatory_v1";
  var DEFAULT_SAVE = {
    bestScore: 0,
    bestAccuracy: 0,
    shiftsCompleted: 0
  };
  var ZScoreObservatoryGame = class {
    curveCanvas;
    audio;
    audioLoaded = false;
    bgmStarted = false;
    screen = "title";
    phase = "standardize";
    paused = false;
    caseIndex = 0;
    score = 0;
    streak = 0;
    bestStreak = 0;
    totalChecks = 0;
    correctChecks = 0;
    outliersFound = 0;
    saveData = { ...DEFAULT_SAVE };
    progress = [];
    selectedContenderIndex = 0;
    shadedBands = [];
    rankedOrder = [];
    feedbackMessage = "";
    feedbackType = "neutral";
    lastCaseBonus = 0;
    isCoarsePointer = false;
    lastTickZ = 999;
    // DOM Elements
    elTitleOverlay;
    elHudShell;
    elSummaryOverlay;
    elRefModal;
    elCurveStage;
    elCasePill;
    elCaseTitle;
    elScoreVal;
    elStreakVal;
    elAccVal;
    elMuteBtn;
    elStepStandardize;
    elStepShade;
    elStepRank;
    elContenderList;
    elDirectionBadge;
    elCaseBriefing;
    elActionBar;
    elFeedbackBanner;
    elTitleBest;
    // Summary elements
    elSumScore;
    elSumAccuracy;
    elSumOutliers;
    elSumStreak;
    elSumRank;
    elSumBest;
    constructor(canvas) {
      this.isCoarsePointer = window.matchMedia?.("(pointer: coarse)").matches ?? false;
      this.audio = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.65,
        muteStorageKey: "zscore_observatory_muted",
        defaultSfxMinGapMs: 35
      });
      this.curveCanvas = new CurveCanvas(canvas, {
        onScrubZ: (z) => this.handleCurveScrub(z),
        onToggleBand: (bandIndex) => this.handleToggleBand(bandIndex)
      });
      this.bindDom();
      this.curveCanvas.setStageElement(this.elCurveStage);
      this.loadSavedData();
      this.preloadAudio();
      this.setupCase(0);
      this.syncUi();
    }
    getSnapshot() {
      const activeProg = this.progress[this.selectedContenderIndex];
      return {
        screen: this.screen,
        score: this.score,
        lives: 3,
        streak: this.streak,
        accuracy: this.getAccuracyPercent(),
        caseIndex: this.caseIndex,
        totalCases: BENCHMARK_CASES.length,
        phase: this.phase,
        player: {
          selectedContenderIndex: this.selectedContenderIndex,
          activeZ: activeProg ? activeProg.currentZ : 0,
          shadedBands: [...this.shadedBands],
          rankedOrder: [...this.rankedOrder]
        }
      };
    }
    pause() {
      this.paused = true;
    }
    resume() {
      this.paused = false;
    }
    resize() {
      this.curveCanvas.resize();
    }
    update(dt) {
      if (this.paused) return;
      this.curveCanvas.setState({
        screen: this.screen,
        phase: this.phase,
        contenders: this.currentCase.contenders,
        progress: this.progress,
        selectedIndex: this.selectedContenderIndex,
        shadedBands: this.shadedBands,
        direction: this.currentCase.direction
      });
      this.curveCanvas.update(dt);
    }
    render() {
      this.curveCanvas.render();
    }
    get currentCase() {
      return BENCHMARK_CASES[this.caseIndex] || BENCHMARK_CASES[0];
    }
    getAccuracyPercent() {
      if (this.totalChecks === 0) return 100;
      return Math.round(this.correctChecks / this.totalChecks * 100);
    }
    async loadSavedData() {
      this.saveData = await loadState(SAVE_KEY, { ...DEFAULT_SAVE });
      this.updateTitleBest();
    }
    async preloadAudio() {
      try {
        await this.audio.load({
          bgm: "assets/audio/observatory_bgm.mp3",
          click: "assets/audio/click.wav",
          tick: "assets/audio/tick.wav",
          band: "assets/audio/band.wav",
          lock: "assets/audio/lock.wav",
          error: "assets/audio/error.wav",
          outlier: "assets/audio/outlier.wav",
          case_complete: "assets/audio/case_complete.wav",
          shift_complete: "assets/audio/shift_complete.wav"
        });
        this.audioLoaded = true;
        if (this.screen === "playing" && !this.bgmStarted) {
          this.startBgmIfReady();
        }
      } catch {
      }
    }
    unlockAndPlaySfx(key, opts) {
      this.audio.unlock();
      if (this.audioLoaded) {
        this.audio.playSfx(key, opts);
      }
    }
    startBgmIfReady() {
      this.audio.unlock();
      if (this.audioLoaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.3, fadeMs: 900 });
      }
    }
    bindDom() {
      const get = (id) => {
        const el = document.getElementById(id);
        if (!el) throw new Error(`Missing required element #${id}`);
        return el;
      };
      this.elTitleOverlay = get("title-overlay");
      this.elHudShell = get("hud-shell");
      this.elSummaryOverlay = get("summary-overlay");
      this.elRefModal = get("reference-modal");
      this.elCurveStage = get("curve-stage");
      this.elCasePill = get("hud-case-pill");
      this.elCaseTitle = get("hud-case-title");
      this.elScoreVal = get("hud-score");
      this.elStreakVal = get("hud-streak");
      this.elAccVal = get("hud-accuracy");
      this.elMuteBtn = get("btn-mute");
      this.elStepStandardize = get("step-standardize");
      this.elStepShade = get("step-shade");
      this.elStepRank = get("step-rank");
      this.elContenderList = get("contender-list");
      this.elDirectionBadge = get("direction-badge");
      this.elCaseBriefing = get("case-briefing");
      this.elActionBar = get("action-bar");
      this.elFeedbackBanner = get("feedback-banner");
      this.elTitleBest = get("title-best");
      this.elSumScore = get("sum-score");
      this.elSumAccuracy = get("sum-accuracy");
      this.elSumOutliers = get("sum-outliers");
      this.elSumStreak = get("sum-streak");
      this.elSumRank = get("sum-rank");
      this.elSumBest = get("sum-best");
      const startBtn = get("btn-start");
      startBtn.addEventListener("click", () => this.startShift());
      const replayBtn = get("btn-replay");
      replayBtn.addEventListener("click", () => this.startShift());
      const refBtn = get("btn-ref");
      const refCloseBtn = get("btn-ref-close");
      refBtn.addEventListener("click", () => {
        this.unlockAndPlaySfx("click");
        this.toggleReferenceModal();
      });
      refCloseBtn.addEventListener("click", () => {
        this.unlockAndPlaySfx("click");
        this.toggleReferenceModal(false);
      });
      this.elRefModal.addEventListener("click", (e) => {
        if (e.target === this.elRefModal) {
          this.toggleReferenceModal(false);
        }
      });
      this.elMuteBtn.addEventListener("click", () => {
        this.audio.unlock();
        this.audio.toggleMute();
        this.updateMuteButton();
      });
      this.updateMuteButton();
      window.addEventListener("keydown", (e) => this.handleKeyDown(e));
    }
    updateMuteButton() {
      const muted = this.audio.isMuted();
      this.elMuteBtn.textContent = muted ? "\u{1F507}" : "\u{1F50A}";
      this.elMuteBtn.setAttribute("aria-label", muted ? "Unmute audio" : "Mute audio");
      this.elMuteBtn.title = muted ? "Unmute audio (M)" : "Mute audio (M)";
    }
    updateTitleBest() {
      if (this.saveData.bestScore > 0) {
        this.elTitleBest.textContent = `PERSONAL BEST: ${this.saveData.bestScore} PTS \xB7 ${this.saveData.bestAccuracy}% ACC`;
        this.elTitleBest.classList.remove("hidden");
      } else {
        this.elTitleBest.classList.add("hidden");
      }
    }
    toggleReferenceModal(force) {
      const isOpen = !this.elRefModal.classList.contains("hidden");
      const next = force !== void 0 ? force : !isOpen;
      this.elRefModal.classList.toggle("hidden", !next);
    }
    startShift() {
      this.unlockAndPlaySfx("click");
      this.startBgmIfReady();
      this.screen = "playing";
      this.score = 0;
      this.streak = 0;
      this.bestStreak = 0;
      this.totalChecks = 0;
      this.correctChecks = 0;
      this.outliersFound = 0;
      this.setupCase(0);
      this.toggleReferenceModal(false);
      this.syncUi();
      requestAnimationFrame(() => this.curveCanvas.resize());
    }
    setupCase(index) {
      this.caseIndex = index;
      this.phase = "standardize";
      this.shadedBands = [];
      this.rankedOrder = [];
      this.selectedContenderIndex = 0;
      this.feedbackMessage = "";
      this.feedbackType = "neutral";
      this.lastCaseBonus = 0;
      this.lastTickZ = 999;
      const c = this.currentCase;
      this.progress = c.contenders.map((contender) => {
        const targetZ = computeZScore(contender.rawScore, contender.mean, contender.sd);
        return {
          contenderId: contender.id,
          targetZ,
          currentZ: 0,
          locked: false,
          isOutlier: Math.abs(targetZ) >= 2,
          percentile: computeStandingPercentile(targetZ, c.direction),
          attempts: 0
        };
      });
    }
    handleCurveScrub(z) {
      if (this.screen !== "playing" || this.phase !== "standardize") return;
      const prog = this.progress[this.selectedContenderIndex];
      if (!prog || prog.locked) return;
      if (Math.abs(z - prog.currentZ) >= 0.01) {
        prog.currentZ = z;
        if (Math.abs(z - this.lastTickZ) >= 0.15) {
          this.lastTickZ = z;
          this.unlockAndPlaySfx("tick", { volume: 0.35, rate: 0.9 + (z + 3.5) * 0.05 });
        }
        this.renderActionBar();
      }
    }
    stepActiveZ(delta) {
      if (this.screen !== "playing" || this.phase !== "standardize") return;
      const prog = this.progress[this.selectedContenderIndex];
      if (!prog || prog.locked) return;
      const next = Math.max(-3.5, Math.min(3.5, Math.round((prog.currentZ + delta) * 100) / 100));
      prog.currentZ = next;
      this.unlockAndPlaySfx("tick", { volume: 0.45, rate: 0.95 + (next + 3.5) * 0.04 });
      this.renderActionBar();
    }
    setActiveZExact(val) {
      if (this.screen !== "playing" || this.phase !== "standardize") return;
      const prog = this.progress[this.selectedContenderIndex];
      if (!prog || prog.locked) return;
      if (Number.isNaN(val)) return;
      prog.currentZ = Math.max(-3.5, Math.min(3.5, Math.round(val * 100) / 100));
      this.renderActionBar();
    }
    lockActiveZ() {
      if (this.screen !== "playing" || this.phase !== "standardize") return;
      const prog = this.progress[this.selectedContenderIndex];
      const contender = this.currentCase.contenders[this.selectedContenderIndex];
      if (!prog || !contender || prog.locked) return;
      this.totalChecks++;
      prog.attempts++;
      if (Math.abs(prog.currentZ - prog.targetZ) <= 0.055) {
        prog.currentZ = prog.targetZ;
        prog.locked = true;
        this.correctChecks++;
        this.streak++;
        if (this.streak > this.bestStreak) this.bestStreak = this.streak;
        const basePts = 100;
        const streakBonus = Math.min(50, (this.streak - 1) * 10);
        const outlierBonus = prog.isOutlier ? 60 : 0;
        const earned = basePts + streakBonus + outlierBonus;
        this.score += earned;
        if (prog.isOutlier) {
          this.outliersFound++;
          this.unlockAndPlaySfx("outlier", { volume: 0.78 });
          this.curveCanvas.triggerOutlierFlash(prog.targetZ, contender.color);
          this.setFeedback(
            `OUTLIER STANDARDIZED! ${contender.name} z = ${formatZ(prog.targetZ)} (${formatOrdinalPercentile(prog.percentile)}) \xB7 +${earned} pts`,
            "outlier"
          );
        } else {
          this.unlockAndPlaySfx("lock", { volume: 0.65 });
          this.curveCanvas.triggerLockSpark(prog.targetZ, contender.color);
          this.setFeedback(
            `${contender.name} locked at z = ${formatZ(prog.targetZ)} (${formatOrdinalPercentile(prog.percentile)}) \xB7 +${earned} pts`,
            "success"
          );
        }
        navigator.vibrate?.(prog.isOutlier ? [18, 25, 22] : 12);
        const nextIdx = this.progress.findIndex((p) => !p.locked);
        if (nextIdx >= 0) {
          this.selectedContenderIndex = nextIdx;
        } else {
          this.phase = "shade";
        }
        this.syncUi();
      } else {
        this.streak = 0;
        this.unlockAndPlaySfx("error", { volume: 0.55 });
        this.curveCanvas.triggerErrorPulse();
        const diff = Math.round((contender.rawScore - contender.mean) * 100) / 100;
        const diffStr = diff >= 0 ? `+${diff}` : `${diff}`;
        this.setFeedback(
          `Not quite (${formatZ(prog.currentZ)}). Hint: (x \u2212 \u03BC) = ${diffStr}, now divide by \u03C3 = ${contender.sd}.`,
          "error"
        );
        this.syncUi();
      }
    }
    handleToggleBand(bandIndex) {
      if (this.screen !== "playing" || this.phase !== "shade") return;
      const pos = this.shadedBands.indexOf(bandIndex);
      if (pos >= 0) {
        this.shadedBands.splice(pos, 1);
      } else {
        this.shadedBands.push(bandIndex);
      }
      this.unlockAndPlaySfx("band", { volume: 0.45, rate: 0.88 + bandIndex * 0.04 });
      this.renderActionBar();
    }
    verifyShading() {
      if (this.screen !== "playing" || this.phase !== "shade") return;
      const task = this.currentCase.empiricalTask;
      this.totalChecks++;
      if (arraysEqualSorted(this.shadedBands, task.targetBands)) {
        this.correctChecks++;
        this.streak++;
        if (this.streak > this.bestStreak) this.bestStreak = this.streak;
        const earned = 120 + Math.min(50, (this.streak - 1) * 10);
        this.score += earned;
        this.unlockAndPlaySfx("lock", { volume: 0.7 });
        this.curveCanvas.triggerLockSpark(0, "#38BDF8");
        this.setFeedback(
          `Empirical Rule region verified (${task.targetPercentLabel})! +${earned} pts \u2014 Now rank contenders.`,
          "success"
        );
        this.phase = "rank";
        this.syncUi();
      } else {
        this.streak = 0;
        this.unlockAndPlaySfx("error", { volume: 0.55 });
        this.curveCanvas.triggerErrorPulse();
        this.setFeedback(
          `Shaded ${sumShadedPercent(this.shadedBands)}% instead of ${task.targetPercentLabel}. ${task.shortHint}`,
          "error"
        );
        this.syncUi();
      }
    }
    handleContenderClick(index) {
      if (this.screen !== "playing") return;
      const contender = this.currentCase.contenders[index];
      if (!contender) return;
      if (this.phase === "standardize") {
        if (!this.progress[index]?.locked) {
          this.selectedContenderIndex = index;
          this.unlockAndPlaySfx("click", { volume: 0.45 });
          this.syncUi();
        }
        return;
      }
      if (this.phase === "rank") {
        const existingPos = this.rankedOrder.indexOf(contender.id);
        if (existingPos >= 0) {
          this.rankedOrder.splice(existingPos, 1);
        } else {
          this.rankedOrder.push(contender.id);
        }
        this.unlockAndPlaySfx("click", { volume: 0.5 });
        this.syncUi();
      }
    }
    submitRanking() {
      if (this.screen !== "playing" || this.phase !== "rank") return;
      const c = this.currentCase;
      if (this.rankedOrder.length < c.contenders.length) return;
      this.totalChecks++;
      const expectedIds = [...this.progress].sort((a, b) => c.direction === "higher" ? b.targetZ - a.targetZ : a.targetZ - b.targetZ).map((p) => p.contenderId);
      const isCorrect = expectedIds.every((id, i) => this.rankedOrder[i] === id);
      if (isCorrect) {
        this.correctChecks++;
        this.streak++;
        if (this.streak > this.bestStreak) this.bestStreak = this.streak;
        const earned = 150 + Math.min(60, (this.streak - 1) * 15);
        this.score += earned;
        this.lastCaseBonus = earned;
        this.phase = "case_complete";
        this.unlockAndPlaySfx("case_complete", { volume: 0.72 });
        this.curveCanvas.triggerCaseCelebration();
        navigator.vibrate?.([15, 30, 25]);
        const winner = c.contenders.find((x) => x.id === expectedIds[0]);
        const winProg = this.progress.find((p) => p.contenderId === expectedIds[0]);
        this.setFeedback(
          `Report Filed! #1 ${winner?.name ?? ""} (z = ${formatZ(winProg?.targetZ ?? 0)}, ${formatOrdinalPercentile(winProg?.percentile ?? 50)}) \xB7 +${earned} pts`,
          "success"
        );
        this.syncUi();
      } else {
        this.streak = 0;
        this.unlockAndPlaySfx("error", { volume: 0.55 });
        this.curveCanvas.triggerErrorPulse();
        const dirHint = c.direction === "lower" ? "Remember: for sprint times, a more NEGATIVE z-score is faster (#1)!" : "Rank from HIGHEST Z-score / percentile (#1) down to lowest.";
        this.setFeedback(`Ranking mismatch. ${dirHint}`, "error");
        this.rankedOrder = [];
        this.syncUi();
      }
    }
    advanceCase() {
      this.unlockAndPlaySfx("click");
      if (this.caseIndex + 1 < BENCHMARK_CASES.length) {
        this.setupCase(this.caseIndex + 1);
        this.syncUi();
      } else {
        this.finishShift();
      }
    }
    finishShift() {
      this.screen = "gameover";
      this.unlockAndPlaySfx("shift_complete", { volume: 0.75 });
      this.curveCanvas.triggerCaseCelebration();
      const acc = this.getAccuracyPercent();
      const updated = {
        bestScore: Math.max(this.saveData.bestScore, this.score),
        bestAccuracy: Math.max(this.saveData.bestAccuracy, acc),
        shiftsCompleted: this.saveData.shiftsCompleted + 1
      };
      this.saveData = updated;
      void saveState(SAVE_KEY, updated);
      this.elSumScore.textContent = `${this.score}`;
      this.elSumAccuracy.textContent = `${acc}%`;
      this.elSumOutliers.textContent = `${this.outliersFound}`;
      this.elSumStreak.textContent = `${this.bestStreak}`;
      this.elSumRank.textContent = acc >= 92 ? "CHIEF STATISTICIAN" : acc >= 80 ? "SENIOR BENCHMARK ANALYST" : "OBSERVATORY FELLOW";
      this.elSumBest.textContent = `PERSONAL BEST: ${this.saveData.bestScore} PTS`;
      this.syncUi();
    }
    setFeedback(msg, type) {
      this.feedbackMessage = msg;
      this.feedbackType = type;
    }
    handleKeyDown(e) {
      if (e.key === "m" || e.key === "M") {
        this.audio.unlock();
        this.audio.toggleMute();
        this.updateMuteButton();
        return;
      }
      if (e.key === "r" || e.key === "R") {
        if (this.screen === "playing") {
          this.toggleReferenceModal();
        }
        return;
      }
      if (e.key === "Escape") {
        this.toggleReferenceModal(false);
        return;
      }
      if (this.screen !== "playing") {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.startShift();
        }
        return;
      }
      const activeTag = document.activeElement?.tagName;
      if (activeTag === "INPUT" && e.key !== "Enter") return;
      if (this.phase === "standardize") {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          this.stepActiveZ(e.shiftKey ? -0.5 : -0.1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          this.stepActiveZ(e.shiftKey ? 0.5 : 0.1);
        } else if (e.key === "Enter") {
          e.preventDefault();
          this.lockActiveZ();
        } else if (e.key >= "1" && e.key <= "3") {
          const idx = Number(e.key) - 1;
          if (idx < this.currentCase.contenders.length) this.handleContenderClick(idx);
        }
      } else if (this.phase === "shade") {
        if (e.key === "Enter") {
          e.preventDefault();
          this.verifyShading();
        }
      } else if (this.phase === "rank") {
        if (e.key >= "1" && e.key <= "3") {
          const idx = Number(e.key) - 1;
          if (idx < this.currentCase.contenders.length) this.handleContenderClick(idx);
        } else if (e.key === "Enter") {
          e.preventDefault();
          this.submitRanking();
        }
      } else if (this.phase === "case_complete") {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.advanceCase();
        }
      }
    }
    syncUi() {
      this.elTitleOverlay.classList.toggle("hidden", this.screen !== "title");
      this.elHudShell.classList.toggle("hidden", this.screen !== "playing");
      this.elSummaryOverlay.classList.toggle("hidden", this.screen !== "gameover");
      if (this.screen !== "playing") {
        this.updateTitleBest();
        return;
      }
      const c = this.currentCase;
      this.elCasePill.textContent = `CASE ${this.caseIndex + 1} / ${BENCHMARK_CASES.length}`;
      this.elCaseTitle.textContent = c.title;
      this.elScoreVal.textContent = `${this.score}`;
      this.elStreakVal.textContent = `${this.streak}`;
      this.elAccVal.textContent = `${this.getAccuracyPercent()}%`;
      const setStep = (el, state) => {
        el.classList.remove("step-done", "step-active", "step-todo");
        el.classList.add(`step-${state}`);
      };
      setStep(
        this.elStepStandardize,
        this.phase === "standardize" ? "active" : "done"
      );
      setStep(
        this.elStepShade,
        this.phase === "shade" ? "active" : this.phase === "standardize" ? "todo" : "done"
      );
      setStep(
        this.elStepRank,
        this.phase === "rank" ? "active" : this.phase === "case_complete" ? "done" : "todo"
      );
      if (c.direction === "lower") {
        this.elDirectionBadge.textContent = "\u23F1 LOWER TIME = FASTER (MORE NEGATIVE Z WINS)";
        this.elDirectionBadge.className = "direction-badge direction-lower";
      } else {
        this.elDirectionBadge.textContent = "\u25B2 HIGHER SCORE = BETTER STANDING";
        this.elDirectionBadge.className = "direction-badge direction-higher";
      }
      this.elCaseBriefing.textContent = c.briefing;
      if (this.feedbackMessage) {
        this.elFeedbackBanner.textContent = this.feedbackMessage;
        this.elFeedbackBanner.className = `feedback-banner fb-${this.feedbackType}`;
      } else {
        const defaultMsg = this.phase === "standardize" ? this.isCoarsePointer ? "Drag on the bell curve or tap steppers to compute z = (x \u2212 \u03BC) / \u03C3." : "Drag along the bell curve or use steppers / arrows to compute z = (x \u2212 \u03BC) / \u03C3." : this.phase === "shade" ? "Tap \u03C3-bands directly on the bell curve to shade the Empirical Rule region." : "Click contenders on the right in order from #1 (Best Standing) to last.";
        this.elFeedbackBanner.textContent = defaultMsg;
        this.elFeedbackBanner.className = "feedback-banner fb-neutral";
      }
      this.renderContenderCards();
      this.renderActionBar();
    }
    renderContenderCards() {
      const c = this.currentCase;
      this.elContenderList.innerHTML = "";
      c.contenders.forEach((contender, idx) => {
        const prog = this.progress[idx];
        const rankPos = this.rankedOrder.indexOf(contender.id);
        const isSelected = this.phase === "standardize" && idx === this.selectedContenderIndex && !prog.locked;
        const card = document.createElement("button");
        card.type = "button";
        card.className = "contender-card";
        if (isSelected) card.classList.add("is-selected");
        if (prog.locked) card.classList.add("is-locked");
        if (this.phase === "rank") card.classList.add("is-rankable");
        if (rankPos >= 0) card.classList.add("is-ranked");
        card.style.setProperty("--accent", contender.color);
        const statusBadge = rankPos >= 0 ? `<span class="rank-pill">#${rankPos + 1}</span>` : prog.locked ? `<span class="z-pill">${formatZ(prog.targetZ)}${prog.isOutlier ? " \u2605" : ""}</span>` : `<span class="pending-pill">${isSelected ? "ACTIVE" : "PENDING"}</span>`;
        const bottomLine = prog.locked ? `<div class="card-result"><span>z = <strong>${formatZ(prog.targetZ)}</strong></span><span>${formatOrdinalPercentile(prog.percentile)}</span></div>` : `<div class="card-formula-mini">z = (${contender.rawScore} \u2212 ${contender.mean}) / ${contender.sd}</div>`;
        card.innerHTML = `
        <div class="card-head">
          <div class="card-title-wrap">
            <span class="color-dot" style="background:${contender.color}"></span>
            <span class="card-name">${contender.name}</span>
          </div>
          ${statusBadge}
        </div>
        <div class="card-stats">
          <span>x = <strong>${contender.rawScore}</strong> ${contender.unit}</span>
          <span>\u03BC = <strong>${contender.mean}</strong></span>
          <span>\u03C3 = <strong>${contender.sd}</strong></span>
        </div>
        ${bottomLine}
      `;
        card.addEventListener("click", () => this.handleContenderClick(idx));
        this.elContenderList.appendChild(card);
      });
    }
    renderActionBar() {
      const c = this.currentCase;
      if (this.phase === "standardize") {
        const contender = c.contenders[this.selectedContenderIndex];
        const prog = this.progress[this.selectedContenderIndex];
        if (!contender || !prog) return;
        this.elActionBar.innerHTML = `
        <div class="action-row standardize-row">
          <div class="formula-block">
            <span class="formula-label" style="color:${contender.color}">${contender.name}</span>
            <span class="formula-eq">z = (${contender.rawScore} \u2212 ${contender.mean}) / ${contender.sd} =</span>
          </div>
          <div class="z-controls">
            <button type="button" class="btn-step" data-delta="-0.5">\u22120.5</button>
            <button type="button" class="btn-step" data-delta="-0.1">\u22120.1</button>
            <input type="number" id="z-number-input" class="z-input" step="0.05" min="-3.5" max="3.5" value="${prog.currentZ.toFixed(2)}" aria-label="Z-score value" />
            <button type="button" class="btn-step" data-delta="0.1">+0.1</button>
            <button type="button" class="btn-step" data-delta="0.5">+0.5</button>
            <button type="button" id="btn-lock-z" class="btn-primary">Lock Z</button>
          </div>
        </div>
      `;
        this.elActionBar.querySelectorAll(".btn-step").forEach((btn) => {
          btn.addEventListener("click", () => {
            const delta = Number(btn.dataset.delta || "0");
            this.stepActiveZ(delta);
          });
        });
        const input = this.elActionBar.querySelector("#z-number-input");
        input?.addEventListener("change", () => {
          this.setActiveZExact(parseFloat(input.value));
        });
        const lockBtn = this.elActionBar.querySelector("#btn-lock-z");
        lockBtn?.addEventListener("click", () => this.lockActiveZ());
        return;
      }
      if (this.phase === "shade") {
        const task = c.empiricalTask;
        const shadedPct = sumShadedPercent(this.shadedBands);
        this.elActionBar.innerHTML = `
        <div class="action-row shade-row">
          <div class="shade-prompt-wrap">
            <span class="phase-tag">EMPIRICAL RULE</span>
            <span class="shade-prompt">${task.prompt}</span>
          </div>
          <div class="shade-actions">
            <span class="shaded-readout">Shaded: <strong>${shadedPct}%</strong></span>
            <button type="button" id="btn-clear-bands" class="btn-secondary">Clear</button>
            <button type="button" id="btn-verify-shade" class="btn-primary">Verify Shading</button>
          </div>
        </div>
      `;
        this.elActionBar.querySelector("#btn-clear-bands")?.addEventListener("click", () => {
          this.shadedBands = [];
          this.unlockAndPlaySfx("click");
          this.renderActionBar();
        });
        this.elActionBar.querySelector("#btn-verify-shade")?.addEventListener("click", () => this.verifyShading());
        return;
      }
      if (this.phase === "rank") {
        const allRanked = this.rankedOrder.length === c.contenders.length;
        const orderText = this.rankedOrder.length === 0 ? "Tap contender cards on the right from #1 (best) to last." : this.rankedOrder.map((id, i) => {
          const found = c.contenders.find((x) => x.id === id);
          return `#${i + 1} ${found?.name ?? ""}`;
        }).join("  \u2192  ");
        this.elActionBar.innerHTML = `
        <div class="action-row rank-row">
          <div class="rank-prompt-wrap">
            <span class="phase-tag">FAIR RANKING</span>
            <span class="rank-preview">${orderText}</span>
          </div>
          <div class="rank-actions">
            <button type="button" id="btn-reset-rank" class="btn-secondary">Reset</button>
            <button type="button" id="btn-submit-rank" class="btn-primary" ${allRanked ? "" : "disabled"}>Submit Report</button>
          </div>
        </div>
      `;
        this.elActionBar.querySelector("#btn-reset-rank")?.addEventListener("click", () => {
          this.rankedOrder = [];
          this.unlockAndPlaySfx("click");
          this.syncUi();
        });
        this.elActionBar.querySelector("#btn-submit-rank")?.addEventListener("click", () => this.submitRanking());
        return;
      }
      const isLast = this.caseIndex + 1 >= BENCHMARK_CASES.length;
      this.elActionBar.innerHTML = `
      <div class="action-row complete-row">
        <div class="complete-wrap">
          <span class="phase-tag tag-complete">CASE CLEARED</span>
          <span class="complete-msg">Benchmark report verified (+${this.lastCaseBonus} pts). Ready for next dossier.</span>
        </div>
        <button type="button" id="btn-next-case" class="btn-primary">
          ${isLast ? "Finish Shift \u2192" : "Next Case \u2192"}
        </button>
      </div>
    `;
      this.elActionBar.querySelector("#btn-next-case")?.addEventListener("click", () => this.advanceCase());
    }
  };

  // src/main.ts
  function boot() {
    const canvas = document.getElementById("observatory-canvas");
    if (!canvas) {
      throw new Error("Missing #observatory-canvas element");
    }
    const game = new ZScoreObservatoryGame(canvas);
    const handle = {
      get state() {
        return game.getSnapshot();
      },
      sim(seconds) {
        const steps = Math.max(1, Math.ceil(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          game.update(dt);
        }
        game.render();
      },
      pause() {
        game.pause();
      },
      resume() {
        game.resume();
      }
    };
    window.game = handle;
    window.addEventListener("resize", () => {
      game.resize();
    });
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        game.resize();
        game.render();
      });
    }
    let lastTime = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(1e-3, (now - lastTime) / 1e3));
      lastTime = now;
      game.update(dt);
      game.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9jYXNlcy50cyIsICIuLi9zcmMvbWF0aC50cyIsICIuLi9zcmMvY3VydmVDYW52YXMudHMiLCAiLi4vc3JjL2dhbWUudHMiLCAiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgdHlwZSB7IEJlbmNobWFya0Nhc2UgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IEJFTkNITUFSS19DQVNFUzogQmVuY2htYXJrQ2FzZVtdID0gW1xuICB7XG4gICAgaWQ6ICdhZG1pc3Npb25zLWRlc2snLFxuICAgIGNvZGU6ICdDQVNFIDAxJyxcbiAgICB0aXRsZTogJ0FkbWlzc2lvbnMgRXhhbSBEZXNrJyxcbiAgICBjYXRlZ29yeTogJ1N0YW5kYXJkaXplZCBUZXN0aW5nJyxcbiAgICBicmllZmluZzogJ0NvbXBhcmUgdHdvIHNjaG9sYXJzaGlwIGZpbmFsaXN0cyB0ZXN0ZWQgb24gY29tcGxldGVseSBkaWZmZXJlbnQgbWF0aCBzY2FsZXMuJyxcbiAgICBkaXJlY3Rpb246ICdoaWdoZXInLFxuICAgIGNvbnRlbmRlcnM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdzYXQtbWF0aCcsXG4gICAgICAgIG5hbWU6ICdTQVQgTWF0aCcsXG4gICAgICAgIHNjYWxlTGFiZWw6ICcyMDBcdTIwMTM4MDAgU2NhbGUnLFxuICAgICAgICB1bml0OiAncHRzJyxcbiAgICAgICAgcmF3U2NvcmU6IDY4MCxcbiAgICAgICAgbWVhbjogNTIwLFxuICAgICAgICBzZDogMTAwLFxuICAgICAgICBjb2xvcjogJyMzOEJERjgnLFxuICAgICAgICBhY2NlbnRHbG93OiAncmdiYSg1NiwgMTg5LCAyNDgsIDAuNTUpJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnYWN0LW1hdGgnLFxuICAgICAgICBuYW1lOiAnQUNUIE1hdGgnLFxuICAgICAgICBzY2FsZUxhYmVsOiAnMVx1MjAxMzM2IFNjYWxlJyxcbiAgICAgICAgdW5pdDogJ3B0cycsXG4gICAgICAgIHJhd1Njb3JlOiAzMCxcbiAgICAgICAgbWVhbjogMjEsXG4gICAgICAgIHNkOiA1LFxuICAgICAgICBjb2xvcjogJyNBNzhCRkEnLFxuICAgICAgICBhY2NlbnRHbG93OiAncmdiYSgxNjcsIDEzOSwgMjUwLCAwLjU1KScsXG4gICAgICB9LFxuICAgIF0sXG4gICAgZW1waXJpY2FsVGFzazoge1xuICAgICAgcHJvbXB0OiAnU2hhZGUgdGhlIG1pZGRsZSA2OCUgb2YgdGhlIGRpc3RyaWJ1dGlvbiAoXHUyMjEyMVx1MDNDMyB0byArMVx1MDNDMykuJyxcbiAgICAgIHNob3J0SGludDogJ1NlbGVjdCBib3RoIGNlbnRyYWwgYmFuZHMgYmV0d2VlbiBcdTIyMTIxXHUwM0MzIGFuZCArMVx1MDNDMyAoMzQlICsgMzQlID0gNjglKS4nLFxuICAgICAgdGFyZ2V0QmFuZHM6IFszLCA0XSxcbiAgICAgIHRhcmdldFBlcmNlbnRMYWJlbDogJzY4JScsXG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiAndHJhY2stZmllbGQtdmF1bHQnLFxuICAgIGNvZGU6ICdDQVNFIDAyJyxcbiAgICB0aXRsZTogJ1RyYWNrICYgRmllbGQgSnVtcHMnLFxuICAgIGNhdGVnb3J5OiAnQXRobGV0aWNzIEJlbmNobWFyaycsXG4gICAgYnJpZWZpbmc6ICdTdGFuZGFyZGl6ZSB0d28gY2hhbXBpb25zaGlwIGp1bXAgbWFya3NcdTIwMTR3YXRjaCBmb3Igc3RhdGlzdGljYWwgb3V0bGllcnMgKHx6fCBcdTIyNjUgMikuJyxcbiAgICBkaXJlY3Rpb246ICdoaWdoZXInLFxuICAgIGNvbnRlbmRlcnM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdoaWdoLWp1bXAnLFxuICAgICAgICBuYW1lOiAnSGlnaCBKdW1wJyxcbiAgICAgICAgc2NhbGVMYWJlbDogJ0luZG9vciBGaW5hbHMnLFxuICAgICAgICB1bml0OiAnbScsXG4gICAgICAgIHJhd1Njb3JlOiAyLjM0LFxuICAgICAgICBtZWFuOiAyLjEwLFxuICAgICAgICBzZDogMC4xMCxcbiAgICAgICAgY29sb3I6ICcjMzhCREY4JyxcbiAgICAgICAgYWNjZW50R2xvdzogJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjU1KScsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2xvbmctanVtcCcsXG4gICAgICAgIG5hbWU6ICdMb25nIEp1bXAnLFxuICAgICAgICBzY2FsZUxhYmVsOiAnT3V0ZG9vciBGaW5hbHMnLFxuICAgICAgICB1bml0OiAnbScsXG4gICAgICAgIHJhd1Njb3JlOiA4LjIwLFxuICAgICAgICBtZWFuOiA3LjYwLFxuICAgICAgICBzZDogMC4zMCxcbiAgICAgICAgY29sb3I6ICcjRkJCRjI0JyxcbiAgICAgICAgYWNjZW50R2xvdzogJ3JnYmEoMjUxLCAxOTEsIDM2LCAwLjU1KScsXG4gICAgICB9LFxuICAgIF0sXG4gICAgZW1waXJpY2FsVGFzazoge1xuICAgICAgcHJvbXB0OiAnU2hhZGUgdGhlIHVwcGVyIG91dGxpZXIgdGFpbDogdG9wIDIuNSUgKHogPiArMlx1MDNDMykuJyxcbiAgICAgIHNob3J0SGludDogJ1NlbGVjdCB0aGUgdHdvIHJpZ2h0bW9zdCBiYW5kcyBhYm92ZSArMlx1MDNDMyAoMi4zNSUgKyAwLjE1JSA9IDIuNSUpLicsXG4gICAgICB0YXJnZXRCYW5kczogWzYsIDddLFxuICAgICAgdGFyZ2V0UGVyY2VudExhYmVsOiAnMi41JScsXG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiAnc3RlbS1vbHltcGlhZCcsXG4gICAgY29kZTogJ0NBU0UgMDMnLFxuICAgIHRpdGxlOiAnU1RFTSBPbHltcGlhZCBGaW5hbHMnLFxuICAgIGNhdGVnb3J5OiAnQWNhZGVtaWMgVHJpLVNjYWxlJyxcbiAgICBicmllZmluZzogJ1RocmVlIGZpbmFsaXN0cyB0b3BwZWQgZGlmZmVyZW50IHN1YmplY3RzLiBDb252ZXJ0IGFsbCB0aHJlZSB0byBaLXNjb3JlcyB0byBjcm93biB0aGUgb3ZlcmFsbCBNVlAuJyxcbiAgICBkaXJlY3Rpb246ICdoaWdoZXInLFxuICAgIGNvbnRlbmRlcnM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdwaHlzaWNzLWJvd2wnLFxuICAgICAgICBuYW1lOiAnUGh5c2ljcyBCb3dsJyxcbiAgICAgICAgc2NhbGVMYWJlbDogJzEwMC1wdCBFeGFtJyxcbiAgICAgICAgdW5pdDogJ3B0cycsXG4gICAgICAgIHJhd1Njb3JlOiA4OCxcbiAgICAgICAgbWVhbjogNzIsXG4gICAgICAgIHNkOiA4LFxuICAgICAgICBjb2xvcjogJyMzOEJERjgnLFxuICAgICAgICBhY2NlbnRHbG93OiAncmdiYSg1NiwgMTg5LCAyNDgsIDAuNTUpJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnY2hlbS1sYWInLFxuICAgICAgICBuYW1lOiAnQ2hlbWlzdHJ5IExhYicsXG4gICAgICAgIHNjYWxlTGFiZWw6ICc2MDAtcHQgSW5kZXgnLFxuICAgICAgICB1bml0OiAncHRzJyxcbiAgICAgICAgcmF3U2NvcmU6IDQ2MCxcbiAgICAgICAgbWVhbjogNDAwLFxuICAgICAgICBzZDogNDAsXG4gICAgICAgIGNvbG9yOiAnI0E3OEJGQScsXG4gICAgICAgIGFjY2VudEdsb3c6ICdyZ2JhKDE2NywgMTM5LCAyNTAsIDAuNTUpJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnbWF0aC1wcm9vZicsXG4gICAgICAgIG5hbWU6ICdNYXRoIFByb29mJyxcbiAgICAgICAgc2NhbGVMYWJlbDogJzkwLXB0IFJ1YnJpYycsXG4gICAgICAgIHVuaXQ6ICdwdHMnLFxuICAgICAgICByYXdTY29yZTogNzQsXG4gICAgICAgIG1lYW46IDY4LFxuICAgICAgICBzZDogNixcbiAgICAgICAgY29sb3I6ICcjRkJCRjI0JyxcbiAgICAgICAgYWNjZW50R2xvdzogJ3JnYmEoMjUxLCAxOTEsIDM2LCAwLjU1KScsXG4gICAgICB9LFxuICAgIF0sXG4gICAgZW1waXJpY2FsVGFzazoge1xuICAgICAgcHJvbXB0OiAnU2hhZGUgdGhlIG1pZGRsZSA5NSUgb2YgYWxsIHNjb3JlcyAoXHUyMjEyMlx1MDNDMyB0byArMlx1MDNDMykuJyxcbiAgICAgIHNob3J0SGludDogJ1NlbGVjdCBhbGwgZm91ciBiYW5kcyBmcm9tIFx1MjIxMjJcdTAzQzMgdG8gKzJcdTAzQzMgKDEzLjUgKyAzNCArIDM0ICsgMTMuNSA9IDk1JSkuJyxcbiAgICAgIHRhcmdldEJhbmRzOiBbMiwgMywgNCwgNV0sXG4gICAgICB0YXJnZXRQZXJjZW50TGFiZWw6ICc5NSUnLFxuICAgIH0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ3NwcmludC1lcmFzJyxcbiAgICBjb2RlOiAnQ0FTRSAwNCcsXG4gICAgdGl0bGU6ICdDcm9zcy1FcmEgMTAwbSBTcHJpbnRzJyxcbiAgICBjYXRlZ29yeTogJ0hpc3RvcmljYWwgU3BlZWQgRGVzaycsXG4gICAgYnJpZWZpbmc6ICdMb3dlciB0aW1lIGlzIGZhc3RlciEgQ29tcHV0ZSB6ID0gKHggXHUyMjEyIFx1MDNCQykvXHUwM0MzOyBhIG1vcmUgbmVnYXRpdmUgeiBtZWFucyBzdHJvbmdlciBkb21pbmFuY2UuJyxcbiAgICBkaXJlY3Rpb246ICdsb3dlcicsXG4gICAgY29udGVuZGVyczogW1xuICAgICAge1xuICAgICAgICBpZDogJ2VyYS0xOTY4JyxcbiAgICAgICAgbmFtZTogJzE5NjggRXJhIEZpbmFsaXN0JyxcbiAgICAgICAgc2NhbGVMYWJlbDogJzE5NjggRmluYWxzIFBvb2wnLFxuICAgICAgICB1bml0OiAncycsXG4gICAgICAgIHJhd1Njb3JlOiA5Ljk1LFxuICAgICAgICBtZWFuOiAxMC4zNSxcbiAgICAgICAgc2Q6IDAuMjAsXG4gICAgICAgIGNvbG9yOiAnIzM4QkRGOCcsXG4gICAgICAgIGFjY2VudEdsb3c6ICdyZ2JhKDU2LCAxODksIDI0OCwgMC41NSknLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdlcmEtMjAyNCcsXG4gICAgICAgIG5hbWU6ICcyMDI0IEVyYSBGaW5hbGlzdCcsXG4gICAgICAgIHNjYWxlTGFiZWw6ICcyMDI0IEZpbmFscyBQb29sJyxcbiAgICAgICAgdW5pdDogJ3MnLFxuICAgICAgICByYXdTY29yZTogOS44MSxcbiAgICAgICAgbWVhbjogMTAuMDUsXG4gICAgICAgIHNkOiAwLjE2LFxuICAgICAgICBjb2xvcjogJyNGQkJGMjQnLFxuICAgICAgICBhY2NlbnRHbG93OiAncmdiYSgyNTEsIDE5MSwgMzYsIDAuNTUpJyxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBlbXBpcmljYWxUYXNrOiB7XG4gICAgICBwcm9tcHQ6ICdTaGFkZSB0aGUgZWxpdGUgZmFzdCB0YWlsOiBib3R0b20gMi41JSBvZiB0aW1lcyAoeiA8IFx1MjIxMjJcdTAzQzMpLicsXG4gICAgICBzaG9ydEhpbnQ6ICdTZWxlY3QgYm90aCBsZWZ0bW9zdCBiYW5kcyBiZWxvdyBcdTIyMTIyXHUwM0MzICgwLjE1JSArIDIuMzUlID0gMi41JSkuJyxcbiAgICAgIHRhcmdldEJhbmRzOiBbMCwgMV0sXG4gICAgICB0YXJnZXRQZXJjZW50TGFiZWw6ICcyLjUlJyxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6ICdtdWx0aXNwb3J0LWNvbWJpbmUnLFxuICAgIGNvZGU6ICdDQVNFIDA1JyxcbiAgICB0aXRsZTogJ011bHRpLVNwb3J0IENvbWJpbmUnLFxuICAgIGNhdGVnb3J5OiAnQ3Jvc3MtRGlzY2lwbGluZSBEZXNrJyxcbiAgICBicmllZmluZzogJ0NvbXBhcmUgYXRobGV0ZXMgYWNyb3NzIERlY2F0aGxvbiwgQXJjaGVyeSwgYW5kIEd5bW5hc3RpY3Mgb24gYSBzaW5nbGUgbm9ybWFsIGN1cnZlLicsXG4gICAgZGlyZWN0aW9uOiAnaGlnaGVyJyxcbiAgICBjb250ZW5kZXJzOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnZGVjYXRobG9uJyxcbiAgICAgICAgbmFtZTogJ0RlY2F0aGxvbicsXG4gICAgICAgIHNjYWxlTGFiZWw6ICdJQUFGIFBvaW50cycsXG4gICAgICAgIHVuaXQ6ICdwdHMnLFxuICAgICAgICByYXdTY29yZTogODY1MCxcbiAgICAgICAgbWVhbjogNzkwMCxcbiAgICAgICAgc2Q6IDMwMCxcbiAgICAgICAgY29sb3I6ICcjMzhCREY4JyxcbiAgICAgICAgYWNjZW50R2xvdzogJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjU1KScsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2FyY2hlcnknLFxuICAgICAgICBuYW1lOiAnQXJjaGVyeSA3MG0nLFxuICAgICAgICBzY2FsZUxhYmVsOiAnNzIwLXB0IFJvdW5kJyxcbiAgICAgICAgdW5pdDogJ3B0cycsXG4gICAgICAgIHJhd1Njb3JlOiA2NzgsXG4gICAgICAgIG1lYW46IDY1MCxcbiAgICAgICAgc2Q6IDIwLFxuICAgICAgICBjb2xvcjogJyNBNzhCRkEnLFxuICAgICAgICBhY2NlbnRHbG93OiAncmdiYSgxNjcsIDEzOSwgMjUwLCAwLjU1KScsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2d5bW5hc3RpY3MnLFxuICAgICAgICBuYW1lOiAnR3ltbmFzdGljcyBBQScsXG4gICAgICAgIHNjYWxlTGFiZWw6ICdBbGwtQXJvdW5kJyxcbiAgICAgICAgdW5pdDogJ3B0cycsXG4gICAgICAgIHJhd1Njb3JlOiA4NC41LFxuICAgICAgICBtZWFuOiA4MC4wLFxuICAgICAgICBzZDogMi41LFxuICAgICAgICBjb2xvcjogJyNGQkJGMjQnLFxuICAgICAgICBhY2NlbnRHbG93OiAncmdiYSgyNTEsIDE5MSwgMzYsIDAuNTUpJyxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBlbXBpcmljYWxUYXNrOiB7XG4gICAgICBwcm9tcHQ6ICdTaGFkZSB0aGUgdXBwZXIgMTYlIHRhaWwgKHogPiArMVx1MDNDMykuJyxcbiAgICAgIHNob3J0SGludDogJ1NlbGVjdCBhbGwgYmFuZHMgdG8gdGhlIHJpZ2h0IG9mICsxXHUwM0MzICgxMy41JSArIDIuMzUlICsgMC4xNSUgPSAxNiUpLicsXG4gICAgICB0YXJnZXRCYW5kczogWzUsIDYsIDddLFxuICAgICAgdGFyZ2V0UGVyY2VudExhYmVsOiAnMTYlJyxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6ICd3ZWF0aGVyLWFub21hbGllcycsXG4gICAgY29kZTogJ0NBU0UgMDYnLFxuICAgIHRpdGxlOiAnQXRtb3NwaGVyaWMgQW5vbWFsaWVzJyxcbiAgICBjYXRlZ29yeTogJ1RlbGVtZXRyeSBPYnNlcnZhdG9yeScsXG4gICAgYnJpZWZpbmc6ICdSYW5rIHRocmVlIHJlZ2lvbmFsIHdlYXRoZXIgcmVhZGluZ3MgYnkgaG93IGV4dHJlbWUgZWFjaCBhbm9tYWx5IGlzIGFib3ZlIHNlYXNvbmFsIG5vcm1zLicsXG4gICAgZGlyZWN0aW9uOiAnaGlnaGVyJyxcbiAgICBjb250ZW5kZXJzOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnc29sYXItZmx1eCcsXG4gICAgICAgIG5hbWU6ICdTb2xhciBGbHV4JyxcbiAgICAgICAgc2NhbGVMYWJlbDogJ1NGVSBJbmRleCcsXG4gICAgICAgIHVuaXQ6ICdzZnUnLFxuICAgICAgICByYXdTY29yZTogMTk1LFxuICAgICAgICBtZWFuOiAxNTAsXG4gICAgICAgIHNkOiAyNSxcbiAgICAgICAgY29sb3I6ICcjMzhCREY4JyxcbiAgICAgICAgYWNjZW50R2xvdzogJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjU1KScsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ3dpbmQtZ3VzdCcsXG4gICAgICAgIG5hbWU6ICdSaWRnZSBHdXN0JyxcbiAgICAgICAgc2NhbGVMYWJlbDogJ1BlYWsga20vaCcsXG4gICAgICAgIHVuaXQ6ICdrbS9oJyxcbiAgICAgICAgcmF3U2NvcmU6IDEyOCxcbiAgICAgICAgbWVhbjogOTIsXG4gICAgICAgIHNkOiAxNSxcbiAgICAgICAgY29sb3I6ICcjQTc4QkZBJyxcbiAgICAgICAgYWNjZW50R2xvdzogJ3JnYmEoMTY3LCAxMzksIDI1MCwgMC41NSknLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdiYXJvLXN1cmdlJyxcbiAgICAgICAgbmFtZTogJ0Jhcm9tZXRyaWMgUGVhaycsXG4gICAgICAgIHNjYWxlTGFiZWw6ICdoUGEgUmVhZGluZycsXG4gICAgICAgIHVuaXQ6ICdoUGEnLFxuICAgICAgICByYXdTY29yZTogMTA0NCxcbiAgICAgICAgbWVhbjogMTAyMCxcbiAgICAgICAgc2Q6IDEyLFxuICAgICAgICBjb2xvcjogJyNGQkJGMjQnLFxuICAgICAgICBhY2NlbnRHbG93OiAncmdiYSgyNTEsIDE5MSwgMzYsIDAuNTUpJyxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBlbXBpcmljYWxUYXNrOiB7XG4gICAgICBwcm9tcHQ6ICdTaGFkZSB0aGUgbWlkZGxlIDk5LjclIG9mIG5vcm1hbCB2YXJpYXRpb24gKFx1MjIxMjNcdTAzQzMgdG8gKzNcdTAzQzMpLicsXG4gICAgICBzaG9ydEhpbnQ6ICdTZWxlY3QgYWxsIHNpeCBiYW5kcyBiZXR3ZWVuIFx1MjIxMjNcdTAzQzMgYW5kICszXHUwM0MzLCBsZWF2aW5nIG9ubHkgdGhlIHR3byBleHRyZW1lIDAuMTUlIHRhaWxzIHVuc2hhZGVkLicsXG4gICAgICB0YXJnZXRCYW5kczogWzEsIDIsIDMsIDQsIDUsIDZdLFxuICAgICAgdGFyZ2V0UGVyY2VudExhYmVsOiAnOTkuNyUnLFxuICAgIH0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ2dyYWQtZmVsbG93c2hpcCcsXG4gICAgY29kZTogJ0NBU0UgMDcnLFxuICAgIHRpdGxlOiAnRmVsbG93c2hpcCBHcmFuZCBGaW5hbHMnLFxuICAgIGNhdGVnb3J5OiAnR3JhZHVhdGUgQmVuY2htYXJraW5nJyxcbiAgICBicmllZmluZzogJ0ZpbmFsIHNoaWZ0IGNhc2U6IGNvbXBhcmUgdGhyZWUgZ3JhZHVhdGUgZW50cmFuY2UgZXhhbXMgdG8gYXdhcmQgdGhlIE9ic2VydmF0b3J5IE1lZGFsLicsXG4gICAgZGlyZWN0aW9uOiAnaGlnaGVyJyxcbiAgICBjb250ZW5kZXJzOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnZ3JlLXF1YW50JyxcbiAgICAgICAgbmFtZTogJ0dSRSBRdWFudCcsXG4gICAgICAgIHNjYWxlTGFiZWw6ICcxMzBcdTIwMTMxNzAgU2NhbGUnLFxuICAgICAgICB1bml0OiAncHRzJyxcbiAgICAgICAgcmF3U2NvcmU6IDE2NyxcbiAgICAgICAgbWVhbjogMTUzLFxuICAgICAgICBzZDogNyxcbiAgICAgICAgY29sb3I6ICcjMzhCREY4JyxcbiAgICAgICAgYWNjZW50R2xvdzogJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjU1KScsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ21jYXQtYmlvJyxcbiAgICAgICAgbmFtZTogJ01DQVQgQmlvJyxcbiAgICAgICAgc2NhbGVMYWJlbDogJzExOFx1MjAxMzEzMiBTY2FsZScsXG4gICAgICAgIHVuaXQ6ICdwdHMnLFxuICAgICAgICByYXdTY29yZTogMTMxLFxuICAgICAgICBtZWFuOiAxMjUsXG4gICAgICAgIHNkOiAyLjUsXG4gICAgICAgIGNvbG9yOiAnI0E3OEJGQScsXG4gICAgICAgIGFjY2VudEdsb3c6ICdyZ2JhKDE2NywgMTM5LCAyNTAsIDAuNTUpJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnbHNhdC1sb2dpYycsXG4gICAgICAgIG5hbWU6ICdMU0FUIExvZ2ljJyxcbiAgICAgICAgc2NhbGVMYWJlbDogJzEyMFx1MjAxMzE4MCBTY2FsZScsXG4gICAgICAgIHVuaXQ6ICdwdHMnLFxuICAgICAgICByYXdTY29yZTogMTcxLFxuICAgICAgICBtZWFuOiAxNTIsXG4gICAgICAgIHNkOiAxMCxcbiAgICAgICAgY29sb3I6ICcjRkJCRjI0JyxcbiAgICAgICAgYWNjZW50R2xvdzogJ3JnYmEoMjUxLCAxOTEsIDM2LCAwLjU1KScsXG4gICAgICB9LFxuICAgIF0sXG4gICAgZW1waXJpY2FsVGFzazoge1xuICAgICAgcHJvbXB0OiAnU2hhZGUgb25seSB0aGUgKzFcdTAzQzMgdG8gKzJcdTAzQzMgYmFuZCAoMTMuNSUgb2Ygc2NvcmVzKS4nLFxuICAgICAgc2hvcnRIaW50OiAnU2VsZWN0IGp1c3QgdGhlIHNpbmdsZSBiYW5kIGJldHdlZW4gKzFcdTAzQzMgYW5kICsyXHUwM0MzLicsXG4gICAgICB0YXJnZXRCYW5kczogWzVdLFxuICAgICAgdGFyZ2V0UGVyY2VudExhYmVsOiAnMTMuNSUnLFxuICAgIH0sXG4gIH0sXG5dO1xuIiwgIi8qKlxuICogU3RhbmRhcmQgbm9ybWFsIHByb2JhYmlsaXR5IGRlbnNpdHkgZnVuY3Rpb24gcGhpKHopXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBub3JtYWxQZGYoejogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE1hdGguZXhwKC0wLjUgKiB6ICogeikgLyBNYXRoLnNxcnQoMiAqIE1hdGguUEkpO1xufVxuXG4vKipcbiAqIEhpZ2gtYWNjdXJhY3kgQWJyYW1vd2l0eiAmIFN0ZWd1biBhcHByb3hpbWF0aW9uIG9mIGVyZih4KVxuICovXG5mdW5jdGlvbiBlcmYoeDogbnVtYmVyKTogbnVtYmVyIHtcbiAgY29uc3Qgc2lnbiA9IHggPCAwID8gLTEgOiAxO1xuICBjb25zdCBheCA9IE1hdGguYWJzKHgpO1xuICBjb25zdCB0ID0gMSAvICgxICsgMC4zMjc1OTExICogYXgpO1xuICBjb25zdCBhMSA9IDAuMjU0ODI5NTkyO1xuICBjb25zdCBhMiA9IC0wLjI4NDQ5NjczNjtcbiAgY29uc3QgYTMgPSAxLjQyMTQxMzc0MTtcbiAgY29uc3QgYTQgPSAtMS40NTMxNTIwMjc7XG4gIGNvbnN0IGE1ID0gMS4wNjE0MDU0Mjk7XG4gIGNvbnN0IHkgPSAxIC0gKCgoKChhNSAqIHQgKyBhNCkgKiB0ICsgYTMpICogdCArIGEyKSAqIHQgKyBhMSkgKiB0KSAqIE1hdGguZXhwKC1heCAqIGF4KTtcbiAgcmV0dXJuIHNpZ24gKiB5O1xufVxuXG4vKipcbiAqIFN0YW5kYXJkIG5vcm1hbCBjdW11bGF0aXZlIGRpc3RyaWJ1dGlvbiBmdW5jdGlvbiBQaGkoeikgaW4gWzAsIDFdXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBub3JtYWxDZGYoejogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIDAuNSAqICgxICsgZXJmKHogLyBNYXRoLlNRUlQyKSk7XG59XG5cbi8qKlxuICogQ29tcHV0ZSBleGFjdCBaLXNjb3JlIHJvdW5kZWQgdG8gMiBkZWNpbWFsIHBsYWNlc1xuICovXG5leHBvcnQgZnVuY3Rpb24gY29tcHV0ZVpTY29yZShyYXc6IG51bWJlciwgbWVhbjogbnVtYmVyLCBzZDogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE1hdGgucm91bmQoKChyYXcgLSBtZWFuKSAvIHNkKSAqIDEwMCkgLyAxMDA7XG59XG5cbi8qKlxuICogQ29tcHV0ZSBzdGFuZGluZyBwZXJjZW50aWxlIGluIFswLjEsIDk5LjldLlxuICogV2hlbiBkaXJlY3Rpb24gaXMgJ2xvd2VyJyAoZS5nLiwgc3ByaW50IHRpbWUpLCBsb3dlciByYXcveiBpcyBhIGhpZ2hlciBzdGFuZGluZyBwZXJjZW50aWxlLlxuICovXG5leHBvcnQgZnVuY3Rpb24gY29tcHV0ZVN0YW5kaW5nUGVyY2VudGlsZSh6OiBudW1iZXIsIGRpcmVjdGlvbjogJ2hpZ2hlcicgfCAnbG93ZXInKTogbnVtYmVyIHtcbiAgY29uc3QgcCA9IGRpcmVjdGlvbiA9PT0gJ2hpZ2hlcicgPyBub3JtYWxDZGYoeikgOiBub3JtYWxDZGYoLXopO1xuICByZXR1cm4gTWF0aC5taW4oOTkuOSwgTWF0aC5tYXgoMC4xLCBNYXRoLnJvdW5kKHAgKiAxMDAwKSAvIDEwKSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXRaKHo6IG51bWJlcik6IHN0cmluZyB7XG4gIGNvbnN0IHJvdW5kZWQgPSBNYXRoLnJvdW5kKHogKiAxMDApIC8gMTAwO1xuICBpZiAoTWF0aC5hYnMocm91bmRlZCkgPCAwLjAwNSkgcmV0dXJuICcwLjAwJztcbiAgcmV0dXJuIChyb3VuZGVkID4gMCA/ICcrJyA6ICcnKSArIHJvdW5kZWQudG9GaXhlZCgyKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdE9yZGluYWxQZXJjZW50aWxlKHA6IG51bWJlcik6IHN0cmluZyB7XG4gIGNvbnN0IHJvdW5kZWQgPSBwLnRvRml4ZWQoMSk7XG4gIGNvbnN0IHdob2xlID0gTWF0aC5mbG9vcihwKTtcbiAgY29uc3QgbW9kMTAwID0gd2hvbGUgJSAxMDA7XG4gIGxldCBzdWZmaXggPSAndGgnO1xuICBpZiAobW9kMTAwIDwgMTEgfHwgbW9kMTAwID4gMTMpIHtcbiAgICBpZiAod2hvbGUgJSAxMCA9PT0gMSkgc3VmZml4ID0gJ3N0JztcbiAgICBlbHNlIGlmICh3aG9sZSAlIDEwID09PSAyKSBzdWZmaXggPSAnbmQnO1xuICAgIGVsc2UgaWYgKHdob2xlICUgMTAgPT09IDMpIHN1ZmZpeCA9ICdyZCc7XG4gIH1cbiAgcmV0dXJuIGAke3JvdW5kZWR9JHtzdWZmaXh9ICVpbGVgO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFNpZ21hQmFuZCB7XG4gIGluZGV4OiBudW1iZXI7XG4gIHpNaW46IG51bWJlcjtcbiAgek1heDogbnVtYmVyO1xuICBsYWJlbDogc3RyaW5nO1xuICBzaG9ydExhYmVsOiBzdHJpbmc7XG4gIHBlcmNlbnQ6IG51bWJlcjtcbn1cblxuLyoqXG4gKiA4IGNvbnRpZ3VvdXMgRW1waXJpY2FsIFJ1bGUgKDY4LTk1LTk5LjclKSByZWdpb25zIGZyb20gLTQgdG8gKzQgdmlzdWFsIHJhbmdlLlxuICogU3VtID0gMC4xNSArIDIuMzUgKyAxMy41ICsgMzQgKyAzNCArIDEzLjUgKyAyLjM1ICsgMC4xNSA9IDEwMC4wJVxuICovXG5leHBvcnQgY29uc3QgU0lHTUFfQkFORFM6IFNpZ21hQmFuZFtdID0gW1xuICB7IGluZGV4OiAwLCB6TWluOiAtNC4wLCB6TWF4OiAtMy4wLCBsYWJlbDogJzwgXHUyMjEyM1x1MDNDMycsIHNob3J0TGFiZWw6ICcwLjE1JScsIHBlcmNlbnQ6IDAuMTUgfSxcbiAgeyBpbmRleDogMSwgek1pbjogLTMuMCwgek1heDogLTIuMCwgbGFiZWw6ICdcdTIyMTIzXHUwM0MzIHRvIFx1MjIxMjJcdTAzQzMnLCBzaG9ydExhYmVsOiAnMi4zNSUnLCBwZXJjZW50OiAyLjM1IH0sXG4gIHsgaW5kZXg6IDIsIHpNaW46IC0yLjAsIHpNYXg6IC0xLjAsIGxhYmVsOiAnXHUyMjEyMlx1MDNDMyB0byBcdTIyMTIxXHUwM0MzJywgc2hvcnRMYWJlbDogJzEzLjUlJywgcGVyY2VudDogMTMuNSB9LFxuICB7IGluZGV4OiAzLCB6TWluOiAtMS4wLCB6TWF4OiAwLjAsIGxhYmVsOiAnXHUyMjEyMVx1MDNDMyB0byAwJywgc2hvcnRMYWJlbDogJzM0JScsIHBlcmNlbnQ6IDM0LjAgfSxcbiAgeyBpbmRleDogNCwgek1pbjogMC4wLCB6TWF4OiAxLjAsIGxhYmVsOiAnMCB0byArMVx1MDNDMycsIHNob3J0TGFiZWw6ICczNCUnLCBwZXJjZW50OiAzNC4wIH0sXG4gIHsgaW5kZXg6IDUsIHpNaW46IDEuMCwgek1heDogMi4wLCBsYWJlbDogJysxXHUwM0MzIHRvICsyXHUwM0MzJywgc2hvcnRMYWJlbDogJzEzLjUlJywgcGVyY2VudDogMTMuNSB9LFxuICB7IGluZGV4OiA2LCB6TWluOiAyLjAsIHpNYXg6IDMuMCwgbGFiZWw6ICcrMlx1MDNDMyB0byArM1x1MDNDMycsIHNob3J0TGFiZWw6ICcyLjM1JScsIHBlcmNlbnQ6IDIuMzUgfSxcbiAgeyBpbmRleDogNywgek1pbjogMy4wLCB6TWF4OiA0LjAsIGxhYmVsOiAnPiArM1x1MDNDMycsIHNob3J0TGFiZWw6ICcwLjE1JScsIHBlcmNlbnQ6IDAuMTUgfSxcbl07XG5cbmV4cG9ydCBmdW5jdGlvbiBzdW1TaGFkZWRQZXJjZW50KHNlbGVjdGVkSW5kaWNlczogbnVtYmVyW10pOiBudW1iZXIge1xuICBjb25zdCB0b3RhbCA9IHNlbGVjdGVkSW5kaWNlcy5yZWR1Y2UoKGFjYywgaWR4KSA9PiB7XG4gICAgY29uc3QgYmFuZCA9IFNJR01BX0JBTkRTW2lkeF07XG4gICAgcmV0dXJuIGFjYyArIChiYW5kID8gYmFuZC5wZXJjZW50IDogMCk7XG4gIH0sIDApO1xuICByZXR1cm4gTWF0aC5yb3VuZCh0b3RhbCAqIDEwMCkgLyAxMDA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBhcnJheXNFcXVhbFNvcnRlZChhOiBudW1iZXJbXSwgYjogbnVtYmVyW10pOiBib29sZWFuIHtcbiAgaWYgKGEubGVuZ3RoICE9PSBiLmxlbmd0aCkgcmV0dXJuIGZhbHNlO1xuICBjb25zdCBzYSA9IFsuLi5hXS5zb3J0KCh4LCB5KSA9PiB4IC0geSk7XG4gIGNvbnN0IHNiID0gWy4uLmJdLnNvcnQoKHgsIHkpID0+IHggLSB5KTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBzYS5sZW5ndGg7IGkrKykge1xuICAgIGlmIChzYVtpXSAhPT0gc2JbaV0pIHJldHVybiBmYWxzZTtcbiAgfVxuICByZXR1cm4gdHJ1ZTtcbn1cbiIsICJpbXBvcnQgeyBub3JtYWxQZGYsIFNJR01BX0JBTkRTLCBmb3JtYXRaLCBmb3JtYXRPcmRpbmFsUGVyY2VudGlsZSB9IGZyb20gJy4vbWF0aCc7XG5pbXBvcnQgdHlwZSB7IENhc2VQaGFzZSwgQ29udGVuZGVyLCBDb250ZW5kZXJQcm9ncmVzcywgR2FtZVNjcmVlbiB9IGZyb20gJy4vdHlwZXMnO1xuXG5pbnRlcmZhY2UgQXJjU3Bhcmsge1xuICB6OiBudW1iZXI7XG4gIHZ6OiBudW1iZXI7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xuICBjb2xvcjogc3RyaW5nO1xuICBzaXplOiBudW1iZXI7XG4gIG9mZnNldFk6IG51bWJlcjtcbiAgdHJhaWw6IEFycmF5PHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfT47XG59XG5cbmludGVyZmFjZSBCdXJzdFBhcnRpY2xlIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHZ4OiBudW1iZXI7XG4gIHZ5OiBudW1iZXI7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xuICBjb2xvcjogc3RyaW5nO1xuICBzaXplOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBEdXN0TW90ZSB7XG4gIG54OiBudW1iZXI7XG4gIG55OiBudW1iZXI7XG4gIHI6IG51bWJlcjtcbiAgc3BlZWQ6IG51bWJlcjtcbiAgcGhhc2U6IG51bWJlcjtcbiAgYWxwaGE6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBDdXJ2ZVJlbmRlckNvbnRleHQge1xuICBzY3JlZW46IEdhbWVTY3JlZW47XG4gIHBoYXNlOiBDYXNlUGhhc2U7XG4gIGNvbnRlbmRlcnM6IENvbnRlbmRlcltdO1xuICBwcm9ncmVzczogQ29udGVuZGVyUHJvZ3Jlc3NbXTtcbiAgc2VsZWN0ZWRJbmRleDogbnVtYmVyO1xuICBzaGFkZWRCYW5kczogbnVtYmVyW107XG4gIGRpcmVjdGlvbjogJ2hpZ2hlcicgfCAnbG93ZXInO1xuICB0YXJnZXRCYW5kc0hpbnQ/OiBudW1iZXJbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBDdXJ2ZUNhbnZhc0NhbGxiYWNrcyB7XG4gIG9uU2NydWJaOiAoejogbnVtYmVyKSA9PiB2b2lkO1xuICBvblRvZ2dsZUJhbmQ6IChiYW5kSW5kZXg6IG51bWJlcikgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBsb3RSZWN0IHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHc6IG51bWJlcjtcbiAgaDogbnVtYmVyO1xuICBiYXNlbGluZVk6IG51bWJlcjtcbiAgcGVha0hlaWdodDogbnVtYmVyO1xufVxuXG5jb25zdCBaX01JTiA9IC0zLjc1O1xuY29uc3QgWl9NQVggPSAzLjc1O1xuY29uc3QgUEVBS19QREYgPSBub3JtYWxQZGYoMCk7XG5cbmV4cG9ydCBjbGFzcyBDdXJ2ZUNhbnZhcyB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSBzdGFnZUVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGNhbGxiYWNrczogQ3VydmVDYW52YXNDYWxsYmFja3M7XG5cbiAgcHJpdmF0ZSB3aWR0aCA9IDEyODA7XG4gIHByaXZhdGUgaGVpZ2h0ID0gNzIwO1xuICBwcml2YXRlIGRwciA9IDE7XG4gIHByaXZhdGUgdGltZSA9IDA7XG5cbiAgcHJpdmF0ZSBob3ZlckJhbmQgPSAtMTtcbiAgcHJpdmF0ZSBpc0RyYWdnaW5nWiA9IGZhbHNlO1xuICBwcml2YXRlIGFjdGl2ZVBvaW50ZXJJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG5cbiAgcHJpdmF0ZSBmbGFzaEludGVuc2l0eSA9IDA7XG4gIHByaXZhdGUgZmxhc2hDb2xvciA9ICcjMzhCREY4JztcbiAgcHJpdmF0ZSBlcnJvckZsYXNoID0gMDtcbiAgcHJpdmF0ZSB3YXZlU3dlZXAgPSAtMTsgLy8gMC4uMSB3aGVuIHN3ZWVwaW5nIGFjcm9zcyBjdXJ2ZVxuXG4gIHByaXZhdGUgYXJjU3BhcmtzOiBBcmNTcGFya1tdID0gW107XG4gIHByaXZhdGUgYnVyc3RQYXJ0aWNsZXM6IEJ1cnN0UGFydGljbGVbXSA9IFtdO1xuICBwcml2YXRlIGR1c3Q6IER1c3RNb3RlW10gPSBbXTtcblxuICBwcml2YXRlIGxhdGVzdFN0YXRlOiBDdXJ2ZVJlbmRlckNvbnRleHQgPSB7XG4gICAgc2NyZWVuOiAndGl0bGUnLFxuICAgIHBoYXNlOiAnc3RhbmRhcmRpemUnLFxuICAgIGNvbnRlbmRlcnM6IFtdLFxuICAgIHByb2dyZXNzOiBbXSxcbiAgICBzZWxlY3RlZEluZGV4OiAwLFxuICAgIHNoYWRlZEJhbmRzOiBbXSxcbiAgICBkaXJlY3Rpb246ICdoaWdoZXInLFxuICB9O1xuXG4gIGNvbnN0cnVjdG9yKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQsIGNhbGxiYWNrczogQ3VydmVDYW52YXNDYWxsYmFja3MpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjb250ZXh0ID0gY2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCFjb250ZXh0KSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ0NvdWxkIG5vdCBpbml0aWFsaXplIDJEIGNhbnZhcyBjb250ZXh0Jyk7XG4gICAgfVxuICAgIHRoaXMuY3R4ID0gY29udGV4dDtcbiAgICB0aGlzLmNhbGxiYWNrcyA9IGNhbGxiYWNrcztcblxuICAgIC8vIFNlZWQgYW1iaWVudCBvYnNlcnZhdG9yeSBkYXRhIGR1c3RcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDQ4OyBpKyspIHtcbiAgICAgIHRoaXMuZHVzdC5wdXNoKHtcbiAgICAgICAgbng6IE1hdGgucmFuZG9tKCksXG4gICAgICAgIG55OiBNYXRoLnJhbmRvbSgpLFxuICAgICAgICByOiAwLjggKyBNYXRoLnJhbmRvbSgpICogMS42LFxuICAgICAgICBzcGVlZDogMC4wMDQgKyBNYXRoLnJhbmRvbSgpICogMC4wMSxcbiAgICAgICAgcGhhc2U6IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMixcbiAgICAgICAgYWxwaGE6IDAuMTQgKyBNYXRoLnJhbmRvbSgpICogMC4zMixcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIHRoaXMuYmluZFBvaW50ZXJFdmVudHMoKTtcbiAgICB0aGlzLnJlc2l6ZSgpO1xuICB9XG5cbiAgcHVibGljIHNldFN0YWdlRWxlbWVudChlbDogSFRNTEVsZW1lbnQgfCBudWxsKTogdm9pZCB7XG4gICAgdGhpcy5zdGFnZUVsID0gZWw7XG4gIH1cblxuICBwdWJsaWMgc2V0U3RhdGUoc3RhdGU6IEN1cnZlUmVuZGVyQ29udGV4dCk6IHZvaWQge1xuICAgIHRoaXMubGF0ZXN0U3RhdGUgPSBzdGF0ZTtcbiAgfVxuXG4gIHB1YmxpYyByZXNpemUoKTogdm9pZCB7XG4gICAgdGhpcy5kcHIgPSBNYXRoLm1pbih3aW5kb3cuZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKTtcbiAgICB0aGlzLndpZHRoID0gTWF0aC5tYXgoMzIwLCB3aW5kb3cuaW5uZXJXaWR0aCk7XG4gICAgdGhpcy5oZWlnaHQgPSBNYXRoLm1heCgzMjAsIHdpbmRvdy5pbm5lckhlaWdodCk7XG4gICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLmZsb29yKHRoaXMud2lkdGggKiB0aGlzLmRwcik7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5mbG9vcih0aGlzLmhlaWdodCAqIHRoaXMuZHByKTtcbiAgICB0aGlzLmNhbnZhcy5zdHlsZS53aWR0aCA9IGAke3RoaXMud2lkdGh9cHhgO1xuICAgIHRoaXMuY2FudmFzLnN0eWxlLmhlaWdodCA9IGAke3RoaXMuaGVpZ2h0fXB4YDtcbiAgfVxuXG4gIHB1YmxpYyB0cmlnZ2VyT3V0bGllckZsYXNoKHo6IG51bWJlciwgY29sb3I6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuZmxhc2hJbnRlbnNpdHkgPSAxLjA7XG4gICAgdGhpcy5mbGFzaENvbG9yID0gY29sb3I7XG4gICAgdGhpcy53YXZlU3dlZXAgPSAwO1xuXG4gICAgY29uc3QgcGxvdCA9IHRoaXMuZ2V0UGxvdFJlY3QoKTtcbiAgICBjb25zdCBveCA9IHRoaXMuelRvWCh6LCBwbG90KTtcbiAgICBjb25zdCBveSA9IHRoaXMuelRvWSh6LCBwbG90KTtcblxuICAgIC8vIFNwYXduIHR3aW4gbHVtaW5vdXMgc3BhcmsgdHJhaWxzIHJhY2luZyBhbG9uZyB0aGUgR2F1c3NpYW4gYXJjXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxNjsgaSsrKSB7XG4gICAgICBjb25zdCBkaXIgPSBpICUgMiA9PT0gMCA/IDEgOiAtMTtcbiAgICAgIGNvbnN0IHNwZWVkID0gKDIuMCArIE1hdGgucmFuZG9tKCkgKiAyLjgpICogZGlyO1xuICAgICAgdGhpcy5hcmNTcGFya3MucHVzaCh7XG4gICAgICAgIHosXG4gICAgICAgIHZ6OiBzcGVlZCxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMC44NSArIE1hdGgucmFuZG9tKCkgKiAwLjU1LFxuICAgICAgICBjb2xvcjogaSAlIDMgPT09IDAgPyAnI0ZGRkZGRicgOiBpICUgMiA9PT0gMCA/IGNvbG9yIDogJyMzOEJERjgnLFxuICAgICAgICBzaXplOiAyLjIgKyBNYXRoLnJhbmRvbSgpICogMi40LFxuICAgICAgICBvZmZzZXRZOiAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiA2LFxuICAgICAgICB0cmFpbDogW3sgeDogb3gsIHk6IG95IH1dLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgLy8gUmFkaWFsIGNyeXN0YWxsaW5lIGJ1cnN0IGZyb20gdGhlIG91dGxpZXIgcG9pbnRcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI0OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZ2xlID0gKE1hdGguUEkgKiAyICogaSkgLyAyNCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuMjU7XG4gICAgICBjb25zdCBzcGQgPSA3MCArIE1hdGgucmFuZG9tKCkgKiAxOTA7XG4gICAgICB0aGlzLmJ1cnN0UGFydGljbGVzLnB1c2goe1xuICAgICAgICB4OiBveCxcbiAgICAgICAgeTogb3ksXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmdsZSkgKiBzcGQsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhbmdsZSkgKiBzcGQgLSAyMCxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMC41ICsgTWF0aC5yYW5kb20oKSAqIDAuNDUsXG4gICAgICAgIGNvbG9yOiBpICUgMyA9PT0gMCA/ICcjRkZGRkZGJyA6IGNvbG9yLFxuICAgICAgICBzaXplOiAxLjggKyBNYXRoLnJhbmRvbSgpICogMi4yLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHRyaWdnZXJMb2NrU3BhcmsoejogbnVtYmVyLCBjb2xvcjogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgcGxvdCA9IHRoaXMuZ2V0UGxvdFJlY3QoKTtcbiAgICBjb25zdCBveCA9IHRoaXMuelRvWCh6LCBwbG90KTtcbiAgICBjb25zdCBveSA9IHRoaXMuelRvWSh6LCBwbG90KTtcbiAgICB0aGlzLmZsYXNoSW50ZW5zaXR5ID0gTWF0aC5tYXgodGhpcy5mbGFzaEludGVuc2l0eSwgMC4zMik7XG4gICAgdGhpcy5mbGFzaENvbG9yID0gY29sb3I7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDEyOyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZ2xlID0gKE1hdGguUEkgKiAyICogaSkgLyAxMiArIE1hdGgucmFuZG9tKCkgKiAwLjI7XG4gICAgICBjb25zdCBzcGQgPSA0NSArIE1hdGgucmFuZG9tKCkgKiAxMDU7XG4gICAgICB0aGlzLmJ1cnN0UGFydGljbGVzLnB1c2goe1xuICAgICAgICB4OiBveCxcbiAgICAgICAgeTogb3ksXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmdsZSkgKiBzcGQsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhbmdsZSkgKiBzcGQgLSAxNSxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMC40ICsgTWF0aC5yYW5kb20oKSAqIDAuMjUsXG4gICAgICAgIGNvbG9yOiBpICUgMyA9PT0gMCA/ICcjRkZGRkZGJyA6IGNvbG9yLFxuICAgICAgICBzaXplOiAxLjUgKyBNYXRoLnJhbmRvbSgpICogMS44LFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHRyaWdnZXJDYXNlQ2VsZWJyYXRpb24oKTogdm9pZCB7XG4gICAgdGhpcy5mbGFzaEludGVuc2l0eSA9IDAuODU7XG4gICAgdGhpcy5mbGFzaENvbG9yID0gJyMzOEJERjgnO1xuICAgIHRoaXMud2F2ZVN3ZWVwID0gMDtcblxuICAgIGNvbnN0IGNvbG9ycyA9IFsnIzM4QkRGOCcsICcjQTc4QkZBJywgJyNGQkJGMjQnLCAnI0ZGRkZGRiddO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMjA7IGkrKykge1xuICAgICAgY29uc3Qgc3RhcnRaID0gaSAlIDIgPT09IDAgPyAtMy40IDogMy40O1xuICAgICAgY29uc3QgZGlyID0gc3RhcnRaIDwgMCA/IDEgOiAtMTtcbiAgICAgIHRoaXMuYXJjU3BhcmtzLnB1c2goe1xuICAgICAgICB6OiBzdGFydFosXG4gICAgICAgIHZ6OiBkaXIgKiAoMy4yICsgTWF0aC5yYW5kb20oKSAqIDIuNCksXG4gICAgICAgIGxpZmU6IDAsXG4gICAgICAgIG1heExpZmU6IDEuMDUgKyBNYXRoLnJhbmRvbSgpICogMC40NSxcbiAgICAgICAgY29sb3I6IGNvbG9yc1tpICUgY29sb3JzLmxlbmd0aF0sXG4gICAgICAgIHNpemU6IDIuNCArIE1hdGgucmFuZG9tKCkgKiAyLjIsXG4gICAgICAgIG9mZnNldFk6IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDgsXG4gICAgICAgIHRyYWlsOiBbXSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB0cmlnZ2VyRXJyb3JQdWxzZSgpOiB2b2lkIHtcbiAgICB0aGlzLmVycm9yRmxhc2ggPSAwLjc1O1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZShkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY2xhbXBlZER0ID0gTWF0aC5taW4oZHQsIDAuMDUpO1xuICAgIHRoaXMudGltZSArPSBjbGFtcGVkRHQ7XG5cbiAgICBpZiAodGhpcy5mbGFzaEludGVuc2l0eSA+IDApIHtcbiAgICAgIHRoaXMuZmxhc2hJbnRlbnNpdHkgPSBNYXRoLm1heCgwLCB0aGlzLmZsYXNoSW50ZW5zaXR5IC0gY2xhbXBlZER0ICogMS42NSk7XG4gICAgfVxuICAgIGlmICh0aGlzLmVycm9yRmxhc2ggPiAwKSB7XG4gICAgICB0aGlzLmVycm9yRmxhc2ggPSBNYXRoLm1heCgwLCB0aGlzLmVycm9yRmxhc2ggLSBjbGFtcGVkRHQgKiAyLjYpO1xuICAgIH1cbiAgICBpZiAodGhpcy53YXZlU3dlZXAgPj0gMCkge1xuICAgICAgdGhpcy53YXZlU3dlZXAgKz0gY2xhbXBlZER0ICogMS4zNTtcbiAgICAgIGlmICh0aGlzLndhdmVTd2VlcCA+IDEuMjUpIHRoaXMud2F2ZVN3ZWVwID0gLTE7XG4gICAgfVxuXG4gICAgY29uc3QgcGxvdCA9IHRoaXMuZ2V0UGxvdFJlY3QoKTtcblxuICAgIC8vIFVwZGF0ZSBhcmMgc3BhcmtzXG4gICAgZm9yIChsZXQgaSA9IHRoaXMuYXJjU3BhcmtzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBzID0gdGhpcy5hcmNTcGFya3NbaV07XG4gICAgICBzLmxpZmUgKz0gY2xhbXBlZER0O1xuICAgICAgcy56ICs9IHMudnogKiBjbGFtcGVkRHQ7XG4gICAgICBjb25zdCBzeCA9IHRoaXMuelRvWChzLnosIHBsb3QpO1xuICAgICAgY29uc3Qgc3kgPSB0aGlzLnpUb1kocy56LCBwbG90KSArIHMub2Zmc2V0WTtcbiAgICAgIHMudHJhaWwucHVzaCh7IHg6IHN4LCB5OiBzeSB9KTtcbiAgICAgIGlmIChzLnRyYWlsLmxlbmd0aCA+IDE0KSBzLnRyYWlsLnNoaWZ0KCk7XG5cbiAgICAgIGlmIChzLmxpZmUgPj0gcy5tYXhMaWZlIHx8IHMueiA8IFpfTUlOIC0gMC4zIHx8IHMueiA+IFpfTUFYICsgMC4zKSB7XG4gICAgICAgIHRoaXMuYXJjU3BhcmtzLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgYnVyc3QgcGFydGljbGVzXG4gICAgZm9yIChsZXQgaSA9IHRoaXMuYnVyc3RQYXJ0aWNsZXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLmJ1cnN0UGFydGljbGVzW2ldO1xuICAgICAgcC5saWZlICs9IGNsYW1wZWREdDtcbiAgICAgIHAueCArPSBwLnZ4ICogY2xhbXBlZER0O1xuICAgICAgcC55ICs9IHAudnkgKiBjbGFtcGVkRHQ7XG4gICAgICBwLnZ4ICo9IE1hdGgucG93KDAuMTgsIGNsYW1wZWREdCk7XG4gICAgICBwLnZ5ICo9IE1hdGgucG93KDAuMTgsIGNsYW1wZWREdCk7XG4gICAgICBpZiAocC5saWZlID49IHAubWF4TGlmZSkge1xuICAgICAgICB0aGlzLmJ1cnN0UGFydGljbGVzLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyKCk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnNjYWxlKHRoaXMuZHByLCB0aGlzLmRwcik7XG5cbiAgICB0aGlzLmRyYXdCYWNrZHJvcChjdHgpO1xuXG4gICAgaWYgKHRoaXMubGF0ZXN0U3RhdGUuc2NyZWVuID09PSAndGl0bGUnIHx8IHRoaXMubGF0ZXN0U3RhdGUuc2NyZWVuID09PSAnZ2FtZW92ZXInKSB7XG4gICAgICB0aGlzLmRyYXdBbWJpZW50VGl0bGVDdXJ2ZXMoY3R4KTtcbiAgICAgIHRoaXMuZHJhd1ZmeChjdHgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBwbG90ID0gdGhpcy5nZXRQbG90UmVjdCgpO1xuICAgIHRoaXMuZHJhd1Bsb3RHcmlkKGN0eCwgcGxvdCk7XG4gICAgdGhpcy5kcmF3U2hhZGVkQmFuZHMoY3R4LCBwbG90KTtcbiAgICB0aGlzLmRyYXdHYXVzc2lhbkN1cnZlKGN0eCwgcGxvdCk7XG4gICAgdGhpcy5kcmF3U2lnbWFBeGlzKGN0eCwgcGxvdCk7XG4gICAgdGhpcy5kcmF3Q29udGVuZGVyTWFya2VycyhjdHgsIHBsb3QpO1xuICAgIHRoaXMuZHJhd1ZmeChjdHgpO1xuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0UGxvdFJlY3QoKTogUGxvdFJlY3Qge1xuICAgIGlmICh0aGlzLnN0YWdlRWwgJiYgdGhpcy5sYXRlc3RTdGF0ZS5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgY29uc3QgciA9IHRoaXMuc3RhZ2VFbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIGlmIChyLndpZHRoID4gMTIwICYmIHIuaGVpZ2h0ID4gOTApIHtcbiAgICAgICAgY29uc3QgcGFkWCA9IE1hdGgubWF4KDIyLCBNYXRoLm1pbig0NCwgci53aWR0aCAqIDAuMDU1KSk7XG4gICAgICAgIGNvbnN0IHBhZFRvcCA9IE1hdGgubWF4KDIyLCBNYXRoLm1pbig0Miwgci5oZWlnaHQgKiAwLjEyKSk7XG4gICAgICAgIGNvbnN0IHBhZEJvdHRvbSA9IE1hdGgubWF4KDMwLCBNYXRoLm1pbig0Niwgci5oZWlnaHQgKiAwLjE2KSk7XG4gICAgICAgIGNvbnN0IHcgPSBNYXRoLm1heCgxMjAsIHIud2lkdGggLSBwYWRYICogMik7XG4gICAgICAgIGNvbnN0IGggPSBNYXRoLm1heCg3MCwgci5oZWlnaHQgLSBwYWRUb3AgLSBwYWRCb3R0b20pO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgIHg6IHIubGVmdCArIHBhZFgsXG4gICAgICAgICAgeTogci50b3AgKyBwYWRUb3AsXG4gICAgICAgICAgdyxcbiAgICAgICAgICBoLFxuICAgICAgICAgIGJhc2VsaW5lWTogci50b3AgKyBwYWRUb3AgKyBoLFxuICAgICAgICAgIHBlYWtIZWlnaHQ6IGggKiAwLjkyLFxuICAgICAgICB9O1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIEZhbGxiYWNrIGZ1bGwtdmlld3BvcnQgZnJhbWluZyAodXNlZCBvbiB0aXRsZS9nYW1lb3ZlcilcbiAgICBjb25zdCBwYWRYID0gdGhpcy53aWR0aCAqIDAuMDg7XG4gICAgY29uc3QgdyA9IHRoaXMud2lkdGggLSBwYWRYICogMjtcbiAgICBjb25zdCBoID0gdGhpcy5oZWlnaHQgKiAwLjQ0O1xuICAgIGNvbnN0IHkgPSB0aGlzLmhlaWdodCAqIDAuMjY7XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IHBhZFgsXG4gICAgICB5LFxuICAgICAgdyxcbiAgICAgIGgsXG4gICAgICBiYXNlbGluZVk6IHkgKyBoLFxuICAgICAgcGVha0hlaWdodDogaCAqIDAuOTIsXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgelRvWCh6OiBudW1iZXIsIHBsb3Q6IFBsb3RSZWN0KTogbnVtYmVyIHtcbiAgICBjb25zdCB0ID0gKHogLSBaX01JTikgLyAoWl9NQVggLSBaX01JTik7XG4gICAgcmV0dXJuIHBsb3QueCArIHQgKiBwbG90Lnc7XG4gIH1cblxuICBwcml2YXRlIHhUb1ooeDogbnVtYmVyLCBwbG90OiBQbG90UmVjdCk6IG51bWJlciB7XG4gICAgY29uc3QgdCA9ICh4IC0gcGxvdC54KSAvIHBsb3QudztcbiAgICByZXR1cm4gWl9NSU4gKyB0ICogKFpfTUFYIC0gWl9NSU4pO1xuICB9XG5cbiAgcHJpdmF0ZSB6VG9ZKHo6IG51bWJlciwgcGxvdDogUGxvdFJlY3QpOiBudW1iZXIge1xuICAgIGNvbnN0IG5vcm0gPSBub3JtYWxQZGYoeikgLyBQRUFLX1BERjtcbiAgICByZXR1cm4gcGxvdC5iYXNlbGluZVkgLSBub3JtICogcGxvdC5wZWFrSGVpZ2h0O1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3QmFja2Ryb3AoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQpOiB2b2lkIHtcbiAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KFxuICAgICAgdGhpcy53aWR0aCAqIDAuMzgsXG4gICAgICB0aGlzLmhlaWdodCAqIDAuMzUsXG4gICAgICA0MCxcbiAgICAgIHRoaXMud2lkdGggKiAwLjUsXG4gICAgICB0aGlzLmhlaWdodCAqIDAuNSxcbiAgICAgIE1hdGgubWF4KHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KSAqIDAuODVcbiAgICApO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICcjMTQxRDQ0Jyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMC41NSwgJyMwQzEyMkInKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAnIzA3MEIxQScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB0aGlzLndpZHRoLCB0aGlzLmhlaWdodCk7XG5cbiAgICAvLyBTdWJ0bGUgYW5hbHl0aWNhbCBjb29yZGluYXRlIGdyaWRcbiAgICBjb25zdCBncmlkU3BhY2luZyA9IDQ0O1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDk5LCAxMzAsIDIxMCwgMC4wNjUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgZm9yIChsZXQgeCA9IDA7IHggPCB0aGlzLndpZHRoOyB4ICs9IGdyaWRTcGFjaW5nKSB7XG4gICAgICBjdHgubW92ZVRvKHggKyAwLjUsIDApO1xuICAgICAgY3R4LmxpbmVUbyh4ICsgMC41LCB0aGlzLmhlaWdodCk7XG4gICAgfVxuICAgIGZvciAobGV0IHkgPSAwOyB5IDwgdGhpcy5oZWlnaHQ7IHkgKz0gZ3JpZFNwYWNpbmcpIHtcbiAgICAgIGN0eC5tb3ZlVG8oMCwgeSArIDAuNSk7XG4gICAgICBjdHgubGluZVRvKHRoaXMud2lkdGgsIHkgKyAwLjUpO1xuICAgIH1cbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBGbG9hdGluZyB0ZWxlbWV0cnkgZHVzdCBtb3Rlc1xuICAgIGZvciAoY29uc3QgbW90ZSBvZiB0aGlzLmR1c3QpIHtcbiAgICAgIGNvbnN0IG14ID0gbW90ZS5ueCAqIHRoaXMud2lkdGg7XG4gICAgICBjb25zdCBteSA9ICgobW90ZS5ueSAtIHRoaXMudGltZSAqIG1vdGUuc3BlZWQpICUgMSArIDEpICUgMSAqIHRoaXMuaGVpZ2h0O1xuICAgICAgY29uc3QgdHdpbmtsZSA9IDAuNjUgKyAwLjM1ICogTWF0aC5zaW4odGhpcy50aW1lICogMS44ICsgbW90ZS5waGFzZSk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYHJnYmEoMTQ3LCAxOTcsIDI1MywgJHttb3RlLmFscGhhICogdHdpbmtsZX0pYDtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMobXgsIG15LCBtb3RlLnIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfVxuXG4gICAgLy8gU3VidGxlIGZsYXNoIHdhc2ggb24gb3V0bGllci9jZWxlYnJhdGlvblxuICAgIGlmICh0aGlzLmZsYXNoSW50ZW5zaXR5ID4gMC4wMSkge1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IHRoaXMuZmxhc2hJbnRlbnNpdHkgKiAwLjE2O1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHRoaXMuZmxhc2hDb2xvcjtcbiAgICAgIGN0eC5maWxsUmVjdCgwLCAwLCB0aGlzLndpZHRoLCB0aGlzLmhlaWdodCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0FtYmllbnRUaXRsZUN1cnZlcyhjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCk6IHZvaWQge1xuICAgIGNvbnN0IGJhc2VZID0gdGhpcy5oZWlnaHQgKiAwLjcyO1xuICAgIGNvbnN0IHBlYWtIID0gdGhpcy5oZWlnaHQgKiAwLjM4O1xuICAgIGNvbnN0IGN1cnZlcyA9IFtcbiAgICAgIHsgbWVhbjogLTAuNjUsIHNkOiAxLjE1LCBjb2xvcjogJ3JnYmEoMTY3LCAxMzksIDI1MCwgMC4zOCknLCBmaWxsOiAncmdiYSgxNjcsIDEzOSwgMjUwLCAwLjA3KScsIHBoYXNlOiAwIH0sXG4gICAgICB7IG1lYW46IDAuNzUsIHNkOiAwLjksIGNvbG9yOiAncmdiYSgyNTEsIDE5MSwgMzYsIDAuMzIpJywgZmlsbDogJ3JnYmEoMjUxLCAxOTEsIDM2LCAwLjA1KScsIHBoYXNlOiAyLjEgfSxcbiAgICAgIHsgbWVhbjogMCwgc2Q6IDEuMCwgY29sb3I6ICcjMzhCREY4JywgZmlsbDogJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjEyKScsIHBoYXNlOiAxLjAgfSxcbiAgICBdO1xuXG4gICAgZm9yIChjb25zdCBjIG9mIGN1cnZlcykge1xuICAgICAgY29uc3QgYnJlYXRoZSA9IDEgKyAwLjA0ICogTWF0aC5zaW4odGhpcy50aW1lICogMS4xICsgYy5waGFzZSk7XG4gICAgICBjb25zdCBzaGlmdCA9IE1hdGguc2luKHRoaXMudGltZSAqIDAuNDUgKyBjLnBoYXNlKSAqIDAuMjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGNvbnN0IHN0ZXBzID0gMTQwO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPD0gc3RlcHM7IGkrKykge1xuICAgICAgICBjb25zdCB0ID0gaSAvIHN0ZXBzO1xuICAgICAgICBjb25zdCB6ID0gWl9NSU4gKyB0ICogKFpfTUFYIC0gWl9NSU4pO1xuICAgICAgICBjb25zdCB4ID0gdCAqIHRoaXMud2lkdGg7XG4gICAgICAgIGNvbnN0IHZhbCA9IG5vcm1hbFBkZigoeiAtIChjLm1lYW4gKyBzaGlmdCkpIC8gYy5zZCkgLyBQRUFLX1BERjtcbiAgICAgICAgY29uc3QgeSA9IGJhc2VZIC0gdmFsICogcGVha0ggKiBicmVhdGhlO1xuICAgICAgICBpZiAoaSA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgICAgZWxzZSBjdHgubGluZVRvKHgsIHkpO1xuICAgICAgfVxuXG4gICAgICAvLyBTb2Z0IGFyZWEgZmlsbFxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5saW5lVG8odGhpcy53aWR0aCwgYmFzZVkpO1xuICAgICAgY3R4LmxpbmVUbygwLCBiYXNlWSk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYy5maWxsO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAgIC8vIEx1bWlub3VzIHN0cm9rZVxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5zaGFkb3dDb2xvciA9IGMuY29sb3I7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IDE4O1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYy5jb2xvcjtcbiAgICAgIGN0eC5saW5lV2lkdGggPSBjLm1lYW4gPT09IDAgPyAzIDogMS43NTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gT3JiaXRpbmcgdGVsZW1ldHJ5IHNwYXJrIGFsb25nIHRoZSBjZW50cmFsIGN1cnZlXG4gICAgY29uc3Qgc3BhcmtaID0gTWF0aC5zaW4odGhpcy50aW1lICogMC44NSkgKiAyLjY7XG4gICAgY29uc3Qgc3ggPSAoKHNwYXJrWiAtIFpfTUlOKSAvIChaX01BWCAtIFpfTUlOKSkgKiB0aGlzLndpZHRoO1xuICAgIGNvbnN0IHN5ID0gYmFzZVkgLSAobm9ybWFsUGRmKHNwYXJrWikgLyBQRUFLX1BERikgKiBwZWFrSCAqICgxICsgMC4wNCAqIE1hdGguc2luKHRoaXMudGltZSAqIDEuMSArIDEuMCkpO1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnNoYWRvd0NvbG9yID0gJyMzOEJERjgnO1xuICAgIGN0eC5zaGFkb3dCbHVyID0gMjA7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRTBGMkZFJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhzeCwgc3ksIDQuNSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1Bsb3RHcmlkKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBwbG90OiBQbG90UmVjdCk6IHZvaWQge1xuICAgIC8vIFN1YnRsZSBkYXJrIGdsYXNzIHBsYXRlIGJlaGluZCB0aGUgYmVsbCBjdXJ2ZVxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDksIDE0LCAzNiwgMC40OCknO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDEyOSwgMTQwLCAyNDgsIDAuMTYpJztcbiAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICBjb25zdCBwYWQgPSAxMjtcbiAgICB0aGlzLnJvdW5kUmVjdChjdHgsIHBsb3QueCAtIHBhZCwgcGxvdC55IC0gcGFkLCBwbG90LncgKyBwYWQgKiAyLCBwbG90LmggKyBwYWQgKyAzNCwgMTQpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBWZXJ0aWNhbCBkYXNoZWQgc2lnbWEgZ3VpZGUgbGluZXMgKC0zIHRvICszKVxuICAgIGZvciAobGV0IHMgPSAtMzsgcyA8PSAzOyBzKyspIHtcbiAgICAgIGNvbnN0IGd4ID0gdGhpcy56VG9YKHMsIHBsb3QpO1xuICAgICAgY29uc3QgdG9wWSA9IHRoaXMuelRvWShzLCBwbG90KTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBzID09PSAwID8gJ3JnYmEoMTQ4LCAxNjMsIDE4NCwgMC40MiknIDogJ3JnYmEoMTQ4LCAxNjMsIDE4NCwgMC4yKSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gcyA9PT0gMCA/IDEuNSA6IDE7XG4gICAgICBjdHguc2V0TGluZURhc2gocyA9PT0gMCA/IFs1LCA0XSA6IFszLCA1XSk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGd4LCB0b3BZKTtcbiAgICAgIGN0eC5saW5lVG8oZ3gsIHBsb3QuYmFzZWxpbmVZKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U2hhZGVkQmFuZHMoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHBsb3Q6IFBsb3RSZWN0KTogdm9pZCB7XG4gICAgY29uc3QgeyBwaGFzZSwgc2hhZGVkQmFuZHMsIGNvbnRlbmRlcnMsIHByb2dyZXNzLCBzZWxlY3RlZEluZGV4IH0gPSB0aGlzLmxhdGVzdFN0YXRlO1xuXG4gICAgLy8gRHVyaW5nIHN0YW5kYXJkaXplIHBoYXNlLCBsaWdodGx5IHNoYWRlIHRoZSBhcmVhIHVwIHRvIHRoZSBhY3RpdmUgc2NydWJiZXIgelxuICAgIGlmIChwaGFzZSA9PT0gJ3N0YW5kYXJkaXplJykge1xuICAgICAgY29uc3QgYWN0aXZlUHJvZyA9IHByb2dyZXNzW3NlbGVjdGVkSW5kZXhdO1xuICAgICAgY29uc3QgYWN0aXZlQ29udGVuZGVyID0gY29udGVuZGVyc1tzZWxlY3RlZEluZGV4XTtcbiAgICAgIGlmIChhY3RpdmVQcm9nICYmIGFjdGl2ZUNvbnRlbmRlciAmJiAhYWN0aXZlUHJvZy5sb2NrZWQpIHtcbiAgICAgICAgY29uc3QgekVuZCA9IE1hdGgubWF4KFpfTUlOLCBNYXRoLm1pbihaX01BWCwgYWN0aXZlUHJvZy5jdXJyZW50WikpO1xuICAgICAgICBjb25zdCBmaWxsRnJvbSA9IHRoaXMubGF0ZXN0U3RhdGUuZGlyZWN0aW9uID09PSAnbG93ZXInID8gWl9NSU4gOiBaX01JTjtcbiAgICAgICAgdGhpcy5maWxsQ3VydmVSYW5nZShcbiAgICAgICAgICBjdHgsXG4gICAgICAgICAgcGxvdCxcbiAgICAgICAgICBmaWxsRnJvbSxcbiAgICAgICAgICB6RW5kLFxuICAgICAgICAgIGFjdGl2ZUNvbnRlbmRlci5jb2xvcixcbiAgICAgICAgICAwLjE2XG4gICAgICAgICk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gRHJhdyBFbXBpcmljYWwgUnVsZSBzaGFkZWQgYmFuZHMgKHZpc2libGUgaW4gc2hhZGUsIHJhbmssIGFuZCBjYXNlX2NvbXBsZXRlIHBoYXNlcylcbiAgICBpZiAocGhhc2UgPT09ICdzaGFkZScgfHwgcGhhc2UgPT09ICdyYW5rJyB8fCBwaGFzZSA9PT0gJ2Nhc2VfY29tcGxldGUnKSB7XG4gICAgICBjb25zdCBzaGFkZWRTZXQgPSBuZXcgU2V0KHNoYWRlZEJhbmRzKTtcbiAgICAgIGZvciAoY29uc3QgYmFuZCBvZiBTSUdNQV9CQU5EUykge1xuICAgICAgICBjb25zdCBpc1NlbGVjdGVkID0gc2hhZGVkU2V0LmhhcyhiYW5kLmluZGV4KTtcbiAgICAgICAgY29uc3QgaXNIb3ZlcmVkID0gcGhhc2UgPT09ICdzaGFkZScgJiYgdGhpcy5ob3ZlckJhbmQgPT09IGJhbmQuaW5kZXg7XG5cbiAgICAgICAgY29uc3QgekEgPSBNYXRoLm1heChaX01JTiwgYmFuZC56TWluKTtcbiAgICAgICAgY29uc3QgekIgPSBNYXRoLm1pbihaX01BWCwgYmFuZC56TWF4KTtcblxuICAgICAgICBpZiAoaXNTZWxlY3RlZCkge1xuICAgICAgICAgIHRoaXMuZmlsbEN1cnZlUmFuZ2UoY3R4LCBwbG90LCB6QSwgekIsICcjMzhCREY4JywgMC40MiwgJyM4MThDRjgnKTtcbiAgICAgICAgfSBlbHNlIGlmIChpc0hvdmVyZWQpIHtcbiAgICAgICAgICB0aGlzLmZpbGxDdXJ2ZVJhbmdlKGN0eCwgcGxvdCwgekEsIHpCLCAnIzk0QTNCOCcsIDAuMTYpO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gQmFuZCBwZXJjZW50YWdlIGxhYmVsIGR1cmluZyBzaGFkZSBwaGFzZVxuICAgICAgICBpZiAocGhhc2UgPT09ICdzaGFkZScpIHtcbiAgICAgICAgICBjb25zdCBtaWRaID0gKHpBICsgekIpICogMC41O1xuICAgICAgICAgIGNvbnN0IG1pZFggPSB0aGlzLnpUb1gobWlkWiwgcGxvdCk7XG4gICAgICAgICAgY29uc3QgY3VydmVZID0gdGhpcy56VG9ZKG1pZFosIHBsb3QpO1xuICAgICAgICAgIGNvbnN0IGxhYmVsWSA9IE1hdGgubWluKHBsb3QuYmFzZWxpbmVZIC0gMTIsIE1hdGgubWF4KGN1cnZlWSArIDE4LCBwbG90LmJhc2VsaW5lWSAtIChwbG90LmJhc2VsaW5lWSAtIGN1cnZlWSkgKiAwLjQ1KSk7XG5cbiAgICAgICAgICBjdHguc2F2ZSgpO1xuICAgICAgICAgIGN0eC5mb250ID0gYDYwMCAke3Bsb3QudyA8IDQ2MCA/IDEwIDogMTJ9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcblxuICAgICAgICAgIGlmIChiYW5kLmluZGV4ID09PSAwIHx8IGJhbmQuaW5kZXggPT09IDcpIHtcbiAgICAgICAgICAgIC8vIFRhaWwgbGFiZWxzIHNpdCBzbGlnaHRseSBhYm92ZSB0aGUgbG93IHRhaWwgY3VydmVcbiAgICAgICAgICAgIGNvbnN0IHRhaWxZID0gY3VydmVZIC0gMTQ7XG4gICAgICAgICAgICBjdHguZmlsbFN0eWxlID0gaXNTZWxlY3RlZCA/ICcjRTBGMkZFJyA6IGlzSG92ZXJlZCA/ICcjQ0JENUUxJyA6ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuNzIpJztcbiAgICAgICAgICAgIGN0eC5maWxsVGV4dChiYW5kLnNob3J0TGFiZWwsIG1pZFgsIHRhaWxZKTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzU2VsZWN0ZWQgPyAnI0ZGRkZGRicgOiBpc0hvdmVyZWQgPyAnI0UyRThGMCcgOiAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjc4KSc7XG4gICAgICAgICAgICBjdHguZmlsbFRleHQoYmFuZC5zaG9ydExhYmVsLCBtaWRYLCBsYWJlbFkpO1xuICAgICAgICAgIH1cbiAgICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBmaWxsQ3VydmVSYW5nZShcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBwbG90OiBQbG90UmVjdCxcbiAgICB6U3RhcnQ6IG51bWJlcixcbiAgICB6RW5kOiBudW1iZXIsXG4gICAgY29sb3JBOiBzdHJpbmcsXG4gICAgYWxwaGE6IG51bWJlcixcbiAgICBjb2xvckI/OiBzdHJpbmdcbiAgKTogdm9pZCB7XG4gICAgaWYgKHpFbmQgPD0gelN0YXJ0KSByZXR1cm47XG4gICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxMiwgTWF0aC5jZWlsKCh6RW5kIC0gelN0YXJ0KSAqIDI4KSk7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyh0aGlzLnpUb1goelN0YXJ0LCBwbG90KSwgcGxvdC5iYXNlbGluZVkpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDw9IHN0ZXBzOyBpKyspIHtcbiAgICAgIGNvbnN0IHogPSB6U3RhcnQgKyAoKHpFbmQgLSB6U3RhcnQpICogaSkgLyBzdGVwcztcbiAgICAgIGN0eC5saW5lVG8odGhpcy56VG9YKHosIHBsb3QpLCB0aGlzLnpUb1koeiwgcGxvdCkpO1xuICAgIH1cbiAgICBjdHgubGluZVRvKHRoaXMuelRvWCh6RW5kLCBwbG90KSwgcGxvdC5iYXNlbGluZVkpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcblxuICAgIGNvbnN0IGdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgcGxvdC55LCAwLCBwbG90LmJhc2VsaW5lWSk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgY29sb3JBKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgxLCBjb2xvckIgfHwgY29sb3JBKTtcbiAgICBjdHguZ2xvYmFsQWxwaGEgPSBhbHBoYTtcbiAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdHYXVzc2lhbkN1cnZlKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBwbG90OiBQbG90UmVjdCk6IHZvaWQge1xuICAgIC8vIEJhc2VsaW5lXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSB0aGlzLmVycm9yRmxhc2ggPiAwLjA1ID8gYHJnYmEoMjQ4LCAxMTMsIDExMywgJHswLjQ1ICsgdGhpcy5lcnJvckZsYXNoICogMC41NX0pYCA6ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuNDUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHBsb3QueCwgcGxvdC5iYXNlbGluZVkgKyAwLjUpO1xuICAgIGN0eC5saW5lVG8ocGxvdC54ICsgcGxvdC53LCBwbG90LmJhc2VsaW5lWSArIDAuNSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBCZWxsIGN1cnZlIHBhdGhcbiAgICBjb25zdCBzdGVwcyA9IDE4MDtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8PSBzdGVwczsgaSsrKSB7XG4gICAgICBjb25zdCB6ID0gWl9NSU4gKyAoKFpfTUFYIC0gWl9NSU4pICogaSkgLyBzdGVwcztcbiAgICAgIGNvbnN0IHggPSB0aGlzLnpUb1goeiwgcGxvdCk7XG4gICAgICBjb25zdCB5ID0gdGhpcy56VG9ZKHosIHBsb3QpO1xuICAgICAgaWYgKGkgPT09IDApIGN0eC5tb3ZlVG8oeCwgeSk7XG4gICAgICBlbHNlIGN0eC5saW5lVG8oeCwgeSk7XG4gICAgfVxuXG4gICAgLy8gVW5kZXItZ2xvdyBzdHJva2VcbiAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHBsb3QueCwgMCwgcGxvdC54ICsgcGxvdC53LCAwKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAnIzgxOENGOCcpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAuNSwgJyMzOEJERjgnKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAnI0E3OEJGQScpO1xuXG4gICAgY3R4LnNoYWRvd0NvbG9yID0gdGhpcy5mbGFzaEludGVuc2l0eSA+IDAuMSA/IHRoaXMuZmxhc2hDb2xvciA6ICcjMzhCREY4JztcbiAgICBjdHguc2hhZG93Qmx1ciA9IDE0ICsgdGhpcy5mbGFzaEludGVuc2l0eSAqIDI2O1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGdyYWQ7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDMgKyB0aGlzLmZsYXNoSW50ZW5zaXR5ICogMi4yO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIENyaXNwIGNvcmUgaGlnaGxpZ2h0XG4gICAgY3R4LnNoYWRvd0JsdXIgPSAwO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IHRoaXMuZmxhc2hJbnRlbnNpdHkgPiAwLjI1ID8gJyNGRkZGRkYnIDogJ3JnYmEoMjI0LCAyNDIsIDI1NCwgMC44NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjI1O1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gVml2aWQgd2F2ZSBzd2VlcCBwdWxzZSBhbG9uZyB0aGUgYXJjIHdoZW4gb3V0bGllci9jYXNlIGNvbXBsZXRlZFxuICAgIGlmICh0aGlzLndhdmVTd2VlcCA+PSAwICYmIHRoaXMud2F2ZVN3ZWVwIDw9IDEuMikge1xuICAgICAgY29uc3QgY2VudGVyWiA9IFpfTUlOICsgdGhpcy53YXZlU3dlZXAgKiAoWl9NQVggLSBaX01JTik7XG4gICAgICBjb25zdCBzcGFuID0gMC42NTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8PSAzMjsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHogPSBNYXRoLm1heChaX01JTiwgTWF0aC5taW4oWl9NQVgsIGNlbnRlclogLSBzcGFuICsgKDIgKiBzcGFuICogaSkgLyAzMikpO1xuICAgICAgICBjb25zdCB4ID0gdGhpcy56VG9YKHosIHBsb3QpO1xuICAgICAgICBjb25zdCB5ID0gdGhpcy56VG9ZKHosIHBsb3QpO1xuICAgICAgICBpZiAoaSA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgICAgZWxzZSBjdHgubGluZVRvKHgsIHkpO1xuICAgICAgfVxuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gJyNGRkZGRkYnO1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSAyNDtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjRkZGRkZGJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSA0LjU7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1NpZ21hQXhpcyhjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgcGxvdDogUGxvdFJlY3QpOiB2b2lkIHtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5mb250ID0gYDYwMCAke3Bsb3QudyA8IDQ2MCA/IDExIDogMTJ9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcblxuICAgIGZvciAobGV0IHMgPSAtMzsgcyA8PSAzOyBzKyspIHtcbiAgICAgIGNvbnN0IHggPSB0aGlzLnpUb1gocywgcGxvdCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gcyA9PT0gMCA/ICcjRTJFOEYwJyA6ICcjOTRBM0I4JztcbiAgICAgIGNvbnN0IGxhYmVsID0gcyA9PT0gMCA/ICcwIChcdTAzQkMpJyA6IHMgPiAwID8gYCske3N9XHUwM0MzYCA6IGBcdTIyMTIke01hdGguYWJzKHMpfVx1MDNDM2A7XG4gICAgICBjdHguZmlsbFRleHQobGFiZWwsIHgsIHBsb3QuYmFzZWxpbmVZICsgOCk7XG5cbiAgICAgIC8vIFNtYWxsIHRpY2tcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuNTUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjI7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHgsIHBsb3QuYmFzZWxpbmVZIC0gMyk7XG4gICAgICBjdHgubGluZVRvKHgsIHBsb3QuYmFzZWxpbmVZICsgNCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdDb250ZW5kZXJNYXJrZXJzKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBwbG90OiBQbG90UmVjdCk6IHZvaWQge1xuICAgIGNvbnN0IHsgY29udGVuZGVycywgcHJvZ3Jlc3MsIHNlbGVjdGVkSW5kZXgsIHBoYXNlIH0gPSB0aGlzLmxhdGVzdFN0YXRlO1xuICAgIGlmICghY29udGVuZGVycy5sZW5ndGgpIHJldHVybjtcblxuICAgIC8vIFRyYWNrIHBsYWNlZCBsYWJlbCBib3hlcyB0byBwcmV2ZW50IG92ZXJsYXBcbiAgICBjb25zdCBwbGFjZWRMYWJlbHM6IEFycmF5PHsgeDogbnVtYmVyOyB5OiBudW1iZXI7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0+ID0gW107XG5cbiAgICAvLyBEcmF3IGxvY2tlZCBtYXJrZXJzIGZpcnN0LCB0aGVuIGFjdGl2ZSBzY3J1YmJpbmcgbWFya2VyIG9uIHRvcFxuICAgIGNvbnN0IG9yZGVyID0gY29udGVuZGVycy5tYXAoKF8sIGlkeCkgPT4gaWR4KS5zb3J0KChhLCBiKSA9PiB7XG4gICAgICBpZiAoYSA9PT0gc2VsZWN0ZWRJbmRleCkgcmV0dXJuIDE7XG4gICAgICBpZiAoYiA9PT0gc2VsZWN0ZWRJbmRleCkgcmV0dXJuIC0xO1xuICAgICAgcmV0dXJuIGEgLSBiO1xuICAgIH0pO1xuXG4gICAgZm9yIChjb25zdCBpZHggb2Ygb3JkZXIpIHtcbiAgICAgIGNvbnN0IGMgPSBjb250ZW5kZXJzW2lkeF07XG4gICAgICBjb25zdCBwID0gcHJvZ3Jlc3NbaWR4XTtcbiAgICAgIGlmICghYyB8fCAhcCkgY29udGludWU7XG5cbiAgICAgIGNvbnN0IGlzQWN0aXZlID0gcGhhc2UgPT09ICdzdGFuZGFyZGl6ZScgJiYgaWR4ID09PSBzZWxlY3RlZEluZGV4ICYmICFwLmxvY2tlZDtcbiAgICAgIGlmICghcC5sb2NrZWQgJiYgIWlzQWN0aXZlKSBjb250aW51ZTtcblxuICAgICAgY29uc3QgeiA9IE1hdGgubWF4KFpfTUlOICsgMC4wNSwgTWF0aC5taW4oWl9NQVggLSAwLjA1LCBwLmN1cnJlbnRaKSk7XG4gICAgICBjb25zdCBteCA9IHRoaXMuelRvWCh6LCBwbG90KTtcbiAgICAgIGNvbnN0IG15ID0gdGhpcy56VG9ZKHosIHBsb3QpO1xuXG4gICAgICAvLyBWZXJ0aWNhbCBzdGVtXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYy5jb2xvcjtcbiAgICAgIGN0eC5saW5lV2lkdGggPSBpc0FjdGl2ZSA/IDIuMiA6IDEuODtcbiAgICAgIGlmIChpc0FjdGl2ZSkgY3R4LnNldExpbmVEYXNoKFs0LCA0XSk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKG14LCBteSk7XG4gICAgICBjdHgubGluZVRvKG14LCBwbG90LmJhc2VsaW5lWSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgICAvLyBHbG93aW5nIG5vZGUgb24gdGhlIGJlbGwgY3VydmVcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc2hhZG93Q29sb3IgPSBjLmNvbG9yO1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSBpc0FjdGl2ZSA/IDE4IDogMTI7XG4gICAgICBjdHguZmlsbFN0eWxlID0gaXNBY3RpdmUgPyAnI0ZGRkZGRicgOiBjLmNvbG9yO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhteCwgbXksIGlzQWN0aXZlID8gNi41IDogNS41LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYy5jb2xvcjtcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcblxuICAgICAgLy8gT3V0bGllciBoYWxvIHJpbmcgd2hlbiBsb2NrZWQgJiB8enwgPj0gMlxuICAgICAgaWYgKHAubG9ja2VkICYmIHAuaXNPdXRsaWVyKSB7XG4gICAgICAgIGNvbnN0IHB1bHNlID0gMSArIDAuMTggKiBNYXRoLnNpbih0aGlzLnRpbWUgKiA0LjUgKyBpZHgpO1xuICAgICAgICBjdHguc2F2ZSgpO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI0ZCQkYyNCc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuNzU7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhteCwgbXksIDEwLjUgKiBwdWxzZSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgICB9XG5cbiAgICAgIC8vIEZsb2F0aW5nIHRhZyBhYm92ZSBub2RlIChzdGFnZ2VyZWQgaWYgb3ZlcmxhcHBpbmcpXG4gICAgICBjb25zdCB0YWdUaXRsZSA9IHAubG9ja2VkXG4gICAgICAgID8gYCR7Yy5uYW1lfTogej0ke2Zvcm1hdFoocC50YXJnZXRaKX1gXG4gICAgICAgIDogYCR7Yy5uYW1lfTogej0ke2Zvcm1hdFoocC5jdXJyZW50Wil9YDtcbiAgICAgIGNvbnN0IHRhZ1N1YiA9IHAubG9ja2VkID8gZm9ybWF0T3JkaW5hbFBlcmNlbnRpbGUocC5wZXJjZW50aWxlKSA6ICdEcmFnIG9yIHN0ZXAgWic7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZm9udCA9ICc3MDAgMTFweCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmJztcbiAgICAgIGNvbnN0IHcxID0gY3R4Lm1lYXN1cmVUZXh0KHRhZ1RpdGxlKS53aWR0aDtcbiAgICAgIGN0eC5mb250ID0gJzUwMCAxMHB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgY29uc3QgdzIgPSBjdHgubWVhc3VyZVRleHQodGFnU3ViKS53aWR0aDtcbiAgICAgIGNvbnN0IGJveFcgPSBNYXRoLm1heCh3MSwgdzIpICsgMTg7XG4gICAgICBjb25zdCBib3hIID0gMzQ7XG5cbiAgICAgIGxldCBieCA9IG14IC0gYm94VyAvIDI7XG4gICAgICBieCA9IE1hdGgubWF4KHBsb3QueCAtIDQsIE1hdGgubWluKHBsb3QueCArIHBsb3QudyAtIGJveFcgKyA0LCBieCkpO1xuICAgICAgbGV0IGJ5ID0gbXkgLSBib3hIIC0gMTQ7XG4gICAgICBpZiAoYnkgPCBwbG90LnkgLSA2KSBieSA9IG15ICsgMTQ7XG5cbiAgICAgIC8vIEF2b2lkIG92ZXJsYXAgd2l0aCBhbHJlYWR5LXBsYWNlZCBsYWJlbHNcbiAgICAgIGZvciAobGV0IGF0dGVtcHQgPSAwOyBhdHRlbXB0IDwgNTsgYXR0ZW1wdCsrKSB7XG4gICAgICAgIGNvbnN0IGNvbGxpZGVzID0gcGxhY2VkTGFiZWxzLnNvbWUoXG4gICAgICAgICAgKGwpID0+IGJ4IDwgbC54ICsgbC53ICsgNiAmJiBieCArIGJveFcgKyA2ID4gbC54ICYmIGJ5IDwgbC55ICsgbC5oICsgNCAmJiBieSArIGJveEggKyA0ID4gbC55XG4gICAgICAgICk7XG4gICAgICAgIGlmICghY29sbGlkZXMpIGJyZWFrO1xuICAgICAgICBieSAtPSBib3hIICsgNjtcbiAgICAgICAgaWYgKGJ5IDwgcGxvdC55IC0gOCkge1xuICAgICAgICAgIGJ5ID0gbXkgKyAxNiArIGF0dGVtcHQgKiAoYm94SCArIDQpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBwbGFjZWRMYWJlbHMucHVzaCh7IHg6IGJ4LCB5OiBieSwgdzogYm94VywgaDogYm94SCB9KTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDExLCAxNiwgMzgsIDAuOTIpJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGMuY29sb3I7XG4gICAgICBjdHgubGluZVdpZHRoID0gaXNBY3RpdmUgPyAxLjggOiAxLjI1O1xuICAgICAgdGhpcy5yb3VuZFJlY3QoY3R4LCBieCwgYnksIGJveFcsIGJveEgsIDcpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjRjhGQUZDJztcbiAgICAgIGN0eC5mb250ID0gJzcwMCAxMXB4IFwiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWYnO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICd0b3AnO1xuICAgICAgY3R4LmZpbGxUZXh0KHRhZ1RpdGxlLCBieCArIGJveFcgLyAyLCBieSArIDQpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gcC5sb2NrZWQgPyBjLmNvbG9yIDogJyM5NEEzQjgnO1xuICAgICAgY3R4LmZvbnQgPSAnNTAwIDEwcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHguZmlsbFRleHQodGFnU3ViLCBieCArIGJveFcgLyAyLCBieSArIDE4KTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VmZ4KGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEKTogdm9pZCB7XG4gICAgLy8gRHJhdyBnbG93aW5nIHNwYXJrIHRyYWlscyB0cmFjaW5nIHRoZSBHYXVzc2lhbiBhcmNcbiAgICBmb3IgKGNvbnN0IHMgb2YgdGhpcy5hcmNTcGFya3MpIHtcbiAgICAgIGNvbnN0IGFscGhhID0gTWF0aC5tYXgoMCwgMSAtIHMubGlmZSAvIHMubWF4TGlmZSk7XG4gICAgICBpZiAocy50cmFpbC5sZW5ndGggPiAxKSB7XG4gICAgICAgIGN0eC5zYXZlKCk7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzLnRyYWlsLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgICAgY29uc3QgcHQgPSBzLnRyYWlsW2ldO1xuICAgICAgICAgIGlmIChpID09PSAwKSBjdHgubW92ZVRvKHB0LngsIHB0LnkpO1xuICAgICAgICAgIGVsc2UgY3R4LmxpbmVUbyhwdC54LCBwdC55KTtcbiAgICAgICAgfVxuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBzLmNvbG9yO1xuICAgICAgICBjdHguZ2xvYmFsQWxwaGEgPSBhbHBoYSAqIDAuODU7XG4gICAgICAgIGN0eC5zaGFkb3dDb2xvciA9IHMuY29sb3I7XG4gICAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTQ7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSBzLnNpemU7XG4gICAgICAgIGN0eC5saW5lQ2FwID0gJ3JvdW5kJztcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfVxuXG4gICAgICBjb25zdCBoZWFkID0gcy50cmFpbFtzLnRyYWlsLmxlbmd0aCAtIDFdO1xuICAgICAgaWYgKGhlYWQpIHtcbiAgICAgICAgY3R4LnNhdmUoKTtcbiAgICAgICAgY3R4Lmdsb2JhbEFscGhhID0gYWxwaGE7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRkZGRic7XG4gICAgICAgIGN0eC5zaGFkb3dDb2xvciA9IHMuY29sb3I7XG4gICAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTQ7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhoZWFkLngsIGhlYWQueSwgcy5zaXplICogMC45NSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIERyYXcgYnVyc3QgcGFydGljbGVzXG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMuYnVyc3RQYXJ0aWNsZXMpIHtcbiAgICAgIGNvbnN0IGFscGhhID0gTWF0aC5tYXgoMCwgMSAtIHAubGlmZSAvIHAubWF4TGlmZSk7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gYWxwaGE7XG4gICAgICBjdHguZmlsbFN0eWxlID0gcC5jb2xvcjtcbiAgICAgIGN0eC5zaGFkb3dDb2xvciA9IHAuY29sb3I7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IDEwO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhwLngsIHAueSwgcC5zaXplICogYWxwaGEsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcm91bmRSZWN0KFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgdzogbnVtYmVyLFxuICAgIGg6IG51bWJlcixcbiAgICByOiBudW1iZXJcbiAgKTogdm9pZCB7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oeCArIHIsIHkpO1xuICAgIGN0eC5hcmNUbyh4ICsgdywgeSwgeCArIHcsIHkgKyBoLCByKTtcbiAgICBjdHguYXJjVG8oeCArIHcsIHkgKyBoLCB4LCB5ICsgaCwgcik7XG4gICAgY3R4LmFyY1RvKHgsIHkgKyBoLCB4LCB5LCByKTtcbiAgICBjdHguYXJjVG8oeCwgeSwgeCArIHcsIHksIHIpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZFBvaW50ZXJFdmVudHMoKTogdm9pZCB7XG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKHRoaXMubGF0ZXN0U3RhdGUuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICAgIGNvbnN0IHBsb3QgPSB0aGlzLmdldFBsb3RSZWN0KCk7XG4gICAgICBpZiAoIXRoaXMuaXNJbnNpZGVQbG90KGUuY2xpZW50WCwgZS5jbGllbnRZLCBwbG90KSkgcmV0dXJuO1xuXG4gICAgICBpZiAodGhpcy5sYXRlc3RTdGF0ZS5waGFzZSA9PT0gJ3N0YW5kYXJkaXplJykge1xuICAgICAgICB0aGlzLmlzRHJhZ2dpbmdaID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5hY3RpdmVQb2ludGVySWQgPSBlLnBvaW50ZXJJZDtcbiAgICAgICAgdGhpcy5jYW52YXMuc2V0UG9pbnRlckNhcHR1cmU/LihlLnBvaW50ZXJJZCk7XG4gICAgICAgIHRoaXMudXBkYXRlU2NydWJGcm9tQ2xpZW50WChlLmNsaWVudFgsIHBsb3QpO1xuICAgICAgfSBlbHNlIGlmICh0aGlzLmxhdGVzdFN0YXRlLnBoYXNlID09PSAnc2hhZGUnKSB7XG4gICAgICAgIGNvbnN0IGJhbmRJZHggPSB0aGlzLmNsaWVudFhUb0JhbmQoZS5jbGllbnRYLCBwbG90KTtcbiAgICAgICAgaWYgKGJhbmRJZHggPj0gMCkge1xuICAgICAgICAgIHRoaXMuY2FsbGJhY2tzLm9uVG9nZ2xlQmFuZChiYW5kSWR4KTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0pO1xuXG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCAoZSkgPT4ge1xuICAgICAgaWYgKHRoaXMubGF0ZXN0U3RhdGUuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICAgIGNvbnN0IHBsb3QgPSB0aGlzLmdldFBsb3RSZWN0KCk7XG5cbiAgICAgIGlmICh0aGlzLmlzRHJhZ2dpbmdaICYmIHRoaXMuYWN0aXZlUG9pbnRlcklkID09PSBlLnBvaW50ZXJJZCAmJiB0aGlzLmxhdGVzdFN0YXRlLnBoYXNlID09PSAnc3RhbmRhcmRpemUnKSB7XG4gICAgICAgIHRoaXMudXBkYXRlU2NydWJGcm9tQ2xpZW50WChlLmNsaWVudFgsIHBsb3QpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG5cbiAgICAgIGlmICh0aGlzLmxhdGVzdFN0YXRlLnBoYXNlID09PSAnc2hhZGUnICYmIHRoaXMuaXNJbnNpZGVQbG90KGUuY2xpZW50WCwgZS5jbGllbnRZLCBwbG90KSkge1xuICAgICAgICB0aGlzLmhvdmVyQmFuZCA9IHRoaXMuY2xpZW50WFRvQmFuZChlLmNsaWVudFgsIHBsb3QpO1xuICAgICAgICB0aGlzLmNhbnZhcy5zdHlsZS5jdXJzb3IgPSAncG9pbnRlcic7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMubGF0ZXN0U3RhdGUucGhhc2UgPT09ICdzdGFuZGFyZGl6ZScgJiYgdGhpcy5pc0luc2lkZVBsb3QoZS5jbGllbnRYLCBlLmNsaWVudFksIHBsb3QpKSB7XG4gICAgICAgIHRoaXMuaG92ZXJCYW5kID0gLTE7XG4gICAgICAgIHRoaXMuY2FudmFzLnN0eWxlLmN1cnNvciA9ICdldy1yZXNpemUnO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5ob3ZlckJhbmQgPSAtMTtcbiAgICAgICAgdGhpcy5jYW52YXMuc3R5bGUuY3Vyc29yID0gJ2RlZmF1bHQnO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgY29uc3QgZW5kRHJhZyA9IChlOiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgIGlmICh0aGlzLmFjdGl2ZVBvaW50ZXJJZCA9PT0gZS5wb2ludGVySWQpIHtcbiAgICAgICAgdGhpcy5pc0RyYWdnaW5nWiA9IGZhbHNlO1xuICAgICAgICB0aGlzLmFjdGl2ZVBvaW50ZXJJZCA9IG51bGw7XG4gICAgICB9XG4gICAgfTtcbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCBlbmREcmFnKTtcbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgZW5kRHJhZyk7XG4gIH1cblxuICBwcml2YXRlIGlzSW5zaWRlUGxvdChjeDogbnVtYmVyLCBjeTogbnVtYmVyLCBwbG90OiBQbG90UmVjdCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiAoXG4gICAgICBjeCA+PSBwbG90LnggLSAxNiAmJlxuICAgICAgY3ggPD0gcGxvdC54ICsgcGxvdC53ICsgMTYgJiZcbiAgICAgIGN5ID49IHBsb3QueSAtIDE2ICYmXG4gICAgICBjeSA8PSBwbG90LmJhc2VsaW5lWSArIDM0XG4gICAgKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlU2NydWJGcm9tQ2xpZW50WChjbGllbnRYOiBudW1iZXIsIHBsb3Q6IFBsb3RSZWN0KTogdm9pZCB7XG4gICAgY29uc3QgcmF3WiA9IHRoaXMueFRvWihjbGllbnRYLCBwbG90KTtcbiAgICBjb25zdCBjbGFtcGVkID0gTWF0aC5tYXgoLTMuNSwgTWF0aC5taW4oMy41LCByYXdaKSk7XG4gICAgLy8gU25hcCB0byAwLjA1IGluY3JlbWVudHMgc28gcGxheWVycyBjYW4gaGl0IGV4YWN0IHZhbHVlcyBsaWtlICsxLjYwLCArMi40MCwgLTIuMDAgZWZmb3J0bGVzc2x5XG4gICAgY29uc3Qgc25hcHBlZCA9IE1hdGgucm91bmQoY2xhbXBlZCAqIDIwKSAvIDIwO1xuICAgIHRoaXMuY2FsbGJhY2tzLm9uU2NydWJaKHNuYXBwZWQpO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGllbnRYVG9CYW5kKGNsaWVudFg6IG51bWJlciwgcGxvdDogUGxvdFJlY3QpOiBudW1iZXIge1xuICAgIGNvbnN0IHogPSB0aGlzLnhUb1ooY2xpZW50WCwgcGxvdCk7XG4gICAgZm9yIChjb25zdCBiYW5kIG9mIFNJR01BX0JBTkRTKSB7XG4gICAgICBpZiAoeiA+PSBiYW5kLnpNaW4gJiYgeiA8IGJhbmQuek1heCkgcmV0dXJuIGJhbmQuaW5kZXg7XG4gICAgfVxuICAgIGlmICh6IDwgLTMpIHJldHVybiAwO1xuICAgIGlmICh6ID49IDMpIHJldHVybiA3O1xuICAgIHJldHVybiAtMTtcbiAgfVxufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCB0eXBlIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuaW1wb3J0IHsgbG9hZFN0YXRlLCBzYXZlU3RhdGUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7IEJFTkNITUFSS19DQVNFUyB9IGZyb20gJy4vY2FzZXMnO1xuaW1wb3J0IHsgQ3VydmVDYW52YXMgfSBmcm9tICcuL2N1cnZlQ2FudmFzJztcbmltcG9ydCB7XG4gIGFycmF5c0VxdWFsU29ydGVkLFxuICBjb21wdXRlU3RhbmRpbmdQZXJjZW50aWxlLFxuICBjb21wdXRlWlNjb3JlLFxuICBmb3JtYXRPcmRpbmFsUGVyY2VudGlsZSxcbiAgZm9ybWF0WixcbiAgc3VtU2hhZGVkUGVyY2VudCxcbn0gZnJvbSAnLi9tYXRoJztcbmltcG9ydCB0eXBlIHtcbiAgQmVuY2htYXJrQ2FzZSxcbiAgQ2FzZVBoYXNlLFxuICBDb250ZW5kZXJQcm9ncmVzcyxcbiAgR2FtZVNjcmVlbixcbiAgR2FtZVN0YXRlU25hcHNob3QsXG4gIFNhdmVEYXRhLFxufSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgU0FWRV9LRVkgPSAnenNjb3JlX29ic2VydmF0b3J5X3YxJztcblxuY29uc3QgREVGQVVMVF9TQVZFOiBTYXZlRGF0YSA9IHtcbiAgYmVzdFNjb3JlOiAwLFxuICBiZXN0QWNjdXJhY3k6IDAsXG4gIHNoaWZ0c0NvbXBsZXRlZDogMCxcbn07XG5cbmV4cG9ydCBjbGFzcyBaU2NvcmVPYnNlcnZhdG9yeUdhbWUge1xuICBwcml2YXRlIGN1cnZlQ2FudmFzOiBDdXJ2ZUNhbnZhcztcbiAgcHJpdmF0ZSBhdWRpbzogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGF1ZGlvTG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuXG4gIHByaXZhdGUgc2NyZWVuOiBHYW1lU2NyZWVuID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBwaGFzZTogQ2FzZVBoYXNlID0gJ3N0YW5kYXJkaXplJztcbiAgcHJpdmF0ZSBwYXVzZWQgPSBmYWxzZTtcblxuICBwcml2YXRlIGNhc2VJbmRleCA9IDA7XG4gIHByaXZhdGUgc2NvcmUgPSAwO1xuICBwcml2YXRlIHN0cmVhayA9IDA7XG4gIHByaXZhdGUgYmVzdFN0cmVhayA9IDA7XG4gIHByaXZhdGUgdG90YWxDaGVja3MgPSAwO1xuICBwcml2YXRlIGNvcnJlY3RDaGVja3MgPSAwO1xuICBwcml2YXRlIG91dGxpZXJzRm91bmQgPSAwO1xuICBwcml2YXRlIHNhdmVEYXRhOiBTYXZlRGF0YSA9IHsgLi4uREVGQVVMVF9TQVZFIH07XG5cbiAgcHJpdmF0ZSBwcm9ncmVzczogQ29udGVuZGVyUHJvZ3Jlc3NbXSA9IFtdO1xuICBwcml2YXRlIHNlbGVjdGVkQ29udGVuZGVySW5kZXggPSAwO1xuICBwcml2YXRlIHNoYWRlZEJhbmRzOiBudW1iZXJbXSA9IFtdO1xuICBwcml2YXRlIHJhbmtlZE9yZGVyOiBzdHJpbmdbXSA9IFtdO1xuICBwcml2YXRlIGZlZWRiYWNrTWVzc2FnZSA9ICcnO1xuICBwcml2YXRlIGZlZWRiYWNrVHlwZTogJ25ldXRyYWwnIHwgJ3N1Y2Nlc3MnIHwgJ2Vycm9yJyB8ICdvdXRsaWVyJyA9ICduZXV0cmFsJztcbiAgcHJpdmF0ZSBsYXN0Q2FzZUJvbnVzID0gMDtcbiAgcHJpdmF0ZSBpc0NvYXJzZVBvaW50ZXIgPSBmYWxzZTtcbiAgcHJpdmF0ZSBsYXN0VGlja1ogPSA5OTk7XG5cbiAgLy8gRE9NIEVsZW1lbnRzXG4gIHByaXZhdGUgZWxUaXRsZU92ZXJsYXkhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEh1ZFNoZWxsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxTdW1tYXJ5T3ZlcmxheSE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsUmVmTW9kYWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEN1cnZlU3RhZ2UhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbENhc2VQaWxsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxDYXNlVGl0bGUhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFNjb3JlVmFsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxTdHJlYWtWYWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEFjY1ZhbCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsTXV0ZUJ0biE6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsU3RlcFN0YW5kYXJkaXplITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxTdGVwU2hhZGUhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFN0ZXBSYW5rITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxDb250ZW5kZXJMaXN0ITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxEaXJlY3Rpb25CYWRnZSE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsQ2FzZUJyaWVmaW5nITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxBY3Rpb25CYXIhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEZlZWRiYWNrQmFubmVyITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxUaXRsZUJlc3QhOiBIVE1MRWxlbWVudDtcblxuICAvLyBTdW1tYXJ5IGVsZW1lbnRzXG4gIHByaXZhdGUgZWxTdW1TY29yZSE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsU3VtQWNjdXJhY3khOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFN1bU91dGxpZXJzITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxTdW1TdHJlYWshOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFN1bVJhbmshOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFN1bUJlc3QhOiBIVE1MRWxlbWVudDtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgdGhpcy5pc0NvYXJzZVBvaW50ZXIgPSB3aW5kb3cubWF0Y2hNZWRpYT8uKCcocG9pbnRlcjogY29hcnNlKScpLm1hdGNoZXMgPz8gZmFsc2U7XG5cbiAgICB0aGlzLmF1ZGlvID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjI4LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjY1LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICd6c2NvcmVfb2JzZXJ2YXRvcnlfbXV0ZWQnLFxuICAgICAgZGVmYXVsdFNmeE1pbkdhcE1zOiAzNSxcbiAgICB9KTtcblxuICAgIHRoaXMuY3VydmVDYW52YXMgPSBuZXcgQ3VydmVDYW52YXMoY2FudmFzLCB7XG4gICAgICBvblNjcnViWjogKHopID0+IHRoaXMuaGFuZGxlQ3VydmVTY3J1Yih6KSxcbiAgICAgIG9uVG9nZ2xlQmFuZDogKGJhbmRJbmRleCkgPT4gdGhpcy5oYW5kbGVUb2dnbGVCYW5kKGJhbmRJbmRleCksXG4gICAgfSk7XG5cbiAgICB0aGlzLmJpbmREb20oKTtcbiAgICB0aGlzLmN1cnZlQ2FudmFzLnNldFN0YWdlRWxlbWVudCh0aGlzLmVsQ3VydmVTdGFnZSk7XG4gICAgdGhpcy5sb2FkU2F2ZWREYXRhKCk7XG4gICAgdGhpcy5wcmVsb2FkQXVkaW8oKTtcbiAgICB0aGlzLnNldHVwQ2FzZSgwKTtcbiAgICB0aGlzLnN5bmNVaSgpO1xuICB9XG5cbiAgcHVibGljIGdldFNuYXBzaG90KCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICBjb25zdCBhY3RpdmVQcm9nID0gdGhpcy5wcm9ncmVzc1t0aGlzLnNlbGVjdGVkQ29udGVuZGVySW5kZXhdO1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICBsaXZlczogMyxcbiAgICAgIHN0cmVhazogdGhpcy5zdHJlYWssXG4gICAgICBhY2N1cmFjeTogdGhpcy5nZXRBY2N1cmFjeVBlcmNlbnQoKSxcbiAgICAgIGNhc2VJbmRleDogdGhpcy5jYXNlSW5kZXgsXG4gICAgICB0b3RhbENhc2VzOiBCRU5DSE1BUktfQ0FTRVMubGVuZ3RoLFxuICAgICAgcGhhc2U6IHRoaXMucGhhc2UsXG4gICAgICBwbGF5ZXI6IHtcbiAgICAgICAgc2VsZWN0ZWRDb250ZW5kZXJJbmRleDogdGhpcy5zZWxlY3RlZENvbnRlbmRlckluZGV4LFxuICAgICAgICBhY3RpdmVaOiBhY3RpdmVQcm9nID8gYWN0aXZlUHJvZy5jdXJyZW50WiA6IDAsXG4gICAgICAgIHNoYWRlZEJhbmRzOiBbLi4udGhpcy5zaGFkZWRCYW5kc10sXG4gICAgICAgIHJhbmtlZE9yZGVyOiBbLi4udGhpcy5yYW5rZWRPcmRlcl0sXG4gICAgICB9LFxuICAgIH07XG4gIH1cblxuICBwdWJsaWMgcGF1c2UoKTogdm9pZCB7XG4gICAgdGhpcy5wYXVzZWQgPSB0cnVlO1xuICB9XG5cbiAgcHVibGljIHJlc3VtZSgpOiB2b2lkIHtcbiAgICB0aGlzLnBhdXNlZCA9IGZhbHNlO1xuICB9XG5cbiAgcHVibGljIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICB0aGlzLmN1cnZlQ2FudmFzLnJlc2l6ZSgpO1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZShkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGF1c2VkKSByZXR1cm47XG4gICAgdGhpcy5jdXJ2ZUNhbnZhcy5zZXRTdGF0ZSh7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgcGhhc2U6IHRoaXMucGhhc2UsXG4gICAgICBjb250ZW5kZXJzOiB0aGlzLmN1cnJlbnRDYXNlLmNvbnRlbmRlcnMsXG4gICAgICBwcm9ncmVzczogdGhpcy5wcm9ncmVzcyxcbiAgICAgIHNlbGVjdGVkSW5kZXg6IHRoaXMuc2VsZWN0ZWRDb250ZW5kZXJJbmRleCxcbiAgICAgIHNoYWRlZEJhbmRzOiB0aGlzLnNoYWRlZEJhbmRzLFxuICAgICAgZGlyZWN0aW9uOiB0aGlzLmN1cnJlbnRDYXNlLmRpcmVjdGlvbixcbiAgICB9KTtcbiAgICB0aGlzLmN1cnZlQ2FudmFzLnVwZGF0ZShkdCk7XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyKCk6IHZvaWQge1xuICAgIHRoaXMuY3VydmVDYW52YXMucmVuZGVyKCk7XG4gIH1cblxuICBwcml2YXRlIGdldCBjdXJyZW50Q2FzZSgpOiBCZW5jaG1hcmtDYXNlIHtcbiAgICByZXR1cm4gQkVOQ0hNQVJLX0NBU0VTW3RoaXMuY2FzZUluZGV4XSB8fCBCRU5DSE1BUktfQ0FTRVNbMF07XG4gIH1cblxuICBwcml2YXRlIGdldEFjY3VyYWN5UGVyY2VudCgpOiBudW1iZXIge1xuICAgIGlmICh0aGlzLnRvdGFsQ2hlY2tzID09PSAwKSByZXR1cm4gMTAwO1xuICAgIHJldHVybiBNYXRoLnJvdW5kKCh0aGlzLmNvcnJlY3RDaGVja3MgLyB0aGlzLnRvdGFsQ2hlY2tzKSAqIDEwMCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGxvYWRTYXZlZERhdGEoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5zYXZlRGF0YSA9IGF3YWl0IGxvYWRTdGF0ZTxTYXZlRGF0YT4oU0FWRV9LRVksIHsgLi4uREVGQVVMVF9TQVZFIH0pO1xuICAgIHRoaXMudXBkYXRlVGl0bGVCZXN0KCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHByZWxvYWRBdWRpbygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgdGhpcy5hdWRpby5sb2FkKHtcbiAgICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL29ic2VydmF0b3J5X2JnbS5tcDMnLFxuICAgICAgICBjbGljazogJ2Fzc2V0cy9hdWRpby9jbGljay53YXYnLFxuICAgICAgICB0aWNrOiAnYXNzZXRzL2F1ZGlvL3RpY2sud2F2JyxcbiAgICAgICAgYmFuZDogJ2Fzc2V0cy9hdWRpby9iYW5kLndhdicsXG4gICAgICAgIGxvY2s6ICdhc3NldHMvYXVkaW8vbG9jay53YXYnLFxuICAgICAgICBlcnJvcjogJ2Fzc2V0cy9hdWRpby9lcnJvci53YXYnLFxuICAgICAgICBvdXRsaWVyOiAnYXNzZXRzL2F1ZGlvL291dGxpZXIud2F2JyxcbiAgICAgICAgY2FzZV9jb21wbGV0ZTogJ2Fzc2V0cy9hdWRpby9jYXNlX2NvbXBsZXRlLndhdicsXG4gICAgICAgIHNoaWZ0X2NvbXBsZXRlOiAnYXNzZXRzL2F1ZGlvL3NoaWZ0X2NvbXBsZXRlLndhdicsXG4gICAgICB9KTtcbiAgICAgIHRoaXMuYXVkaW9Mb2FkZWQgPSB0cnVlO1xuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycgJiYgIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgICB0aGlzLnN0YXJ0QmdtSWZSZWFkeSgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gQXVkaW8gZmFpbHVyZSBtdXN0IG5ldmVyIGJsb2NrIGdhbWVwbGF5XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1bmxvY2tBbmRQbGF5U2Z4KGtleTogc3RyaW5nLCBvcHRzPzogeyB2b2x1bWU/OiBudW1iZXI7IHJhdGU/OiBudW1iZXIgfSk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgaWYgKHRoaXMuYXVkaW9Mb2FkZWQpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVNmeChrZXksIG9wdHMpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3RhcnRCZ21JZlJlYWR5KCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgaWYgKHRoaXMuYXVkaW9Mb2FkZWQgJiYgIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMywgZmFkZU1zOiA5MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBiaW5kRG9tKCk6IHZvaWQge1xuICAgIGNvbnN0IGdldCA9IDxUIGV4dGVuZHMgSFRNTEVsZW1lbnQ+KGlkOiBzdHJpbmcpOiBUID0+IHtcbiAgICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoaWQpO1xuICAgICAgaWYgKCFlbCkgdGhyb3cgbmV3IEVycm9yKGBNaXNzaW5nIHJlcXVpcmVkIGVsZW1lbnQgIyR7aWR9YCk7XG4gICAgICByZXR1cm4gZWwgYXMgVDtcbiAgICB9O1xuXG4gICAgdGhpcy5lbFRpdGxlT3ZlcmxheSA9IGdldCgndGl0bGUtb3ZlcmxheScpO1xuICAgIHRoaXMuZWxIdWRTaGVsbCA9IGdldCgnaHVkLXNoZWxsJyk7XG4gICAgdGhpcy5lbFN1bW1hcnlPdmVybGF5ID0gZ2V0KCdzdW1tYXJ5LW92ZXJsYXknKTtcbiAgICB0aGlzLmVsUmVmTW9kYWwgPSBnZXQoJ3JlZmVyZW5jZS1tb2RhbCcpO1xuICAgIHRoaXMuZWxDdXJ2ZVN0YWdlID0gZ2V0KCdjdXJ2ZS1zdGFnZScpO1xuICAgIHRoaXMuZWxDYXNlUGlsbCA9IGdldCgnaHVkLWNhc2UtcGlsbCcpO1xuICAgIHRoaXMuZWxDYXNlVGl0bGUgPSBnZXQoJ2h1ZC1jYXNlLXRpdGxlJyk7XG4gICAgdGhpcy5lbFNjb3JlVmFsID0gZ2V0KCdodWQtc2NvcmUnKTtcbiAgICB0aGlzLmVsU3RyZWFrVmFsID0gZ2V0KCdodWQtc3RyZWFrJyk7XG4gICAgdGhpcy5lbEFjY1ZhbCA9IGdldCgnaHVkLWFjY3VyYWN5Jyk7XG4gICAgdGhpcy5lbE11dGVCdG4gPSBnZXQ8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tbXV0ZScpO1xuICAgIHRoaXMuZWxTdGVwU3RhbmRhcmRpemUgPSBnZXQoJ3N0ZXAtc3RhbmRhcmRpemUnKTtcbiAgICB0aGlzLmVsU3RlcFNoYWRlID0gZ2V0KCdzdGVwLXNoYWRlJyk7XG4gICAgdGhpcy5lbFN0ZXBSYW5rID0gZ2V0KCdzdGVwLXJhbmsnKTtcbiAgICB0aGlzLmVsQ29udGVuZGVyTGlzdCA9IGdldCgnY29udGVuZGVyLWxpc3QnKTtcbiAgICB0aGlzLmVsRGlyZWN0aW9uQmFkZ2UgPSBnZXQoJ2RpcmVjdGlvbi1iYWRnZScpO1xuICAgIHRoaXMuZWxDYXNlQnJpZWZpbmcgPSBnZXQoJ2Nhc2UtYnJpZWZpbmcnKTtcbiAgICB0aGlzLmVsQWN0aW9uQmFyID0gZ2V0KCdhY3Rpb24tYmFyJyk7XG4gICAgdGhpcy5lbEZlZWRiYWNrQmFubmVyID0gZ2V0KCdmZWVkYmFjay1iYW5uZXInKTtcbiAgICB0aGlzLmVsVGl0bGVCZXN0ID0gZ2V0KCd0aXRsZS1iZXN0Jyk7XG5cbiAgICB0aGlzLmVsU3VtU2NvcmUgPSBnZXQoJ3N1bS1zY29yZScpO1xuICAgIHRoaXMuZWxTdW1BY2N1cmFjeSA9IGdldCgnc3VtLWFjY3VyYWN5Jyk7XG4gICAgdGhpcy5lbFN1bU91dGxpZXJzID0gZ2V0KCdzdW0tb3V0bGllcnMnKTtcbiAgICB0aGlzLmVsU3VtU3RyZWFrID0gZ2V0KCdzdW0tc3RyZWFrJyk7XG4gICAgdGhpcy5lbFN1bVJhbmsgPSBnZXQoJ3N1bS1yYW5rJyk7XG4gICAgdGhpcy5lbFN1bUJlc3QgPSBnZXQoJ3N1bS1iZXN0Jyk7XG5cbiAgICAvLyBTdGFydCBidXR0b24gKHRpdGxlIG92ZXJsYXkpXG4gICAgY29uc3Qgc3RhcnRCdG4gPSBnZXQ8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tc3RhcnQnKTtcbiAgICBzdGFydEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc3RhcnRTaGlmdCgpKTtcblxuICAgIC8vIFJlcGxheSBidXR0b24gKHN1bW1hcnkgb3ZlcmxheSlcbiAgICBjb25zdCByZXBsYXlCdG4gPSBnZXQ8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tcmVwbGF5Jyk7XG4gICAgcmVwbGF5QnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zdGFydFNoaWZ0KCkpO1xuXG4gICAgLy8gUmVmZXJlbmNlIG1vZGFsIHRvZ2dsZVxuICAgIGNvbnN0IHJlZkJ0biA9IGdldDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1yZWYnKTtcbiAgICBjb25zdCByZWZDbG9zZUJ0biA9IGdldDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1yZWYtY2xvc2UnKTtcbiAgICByZWZCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0FuZFBsYXlTZngoJ2NsaWNrJyk7XG4gICAgICB0aGlzLnRvZ2dsZVJlZmVyZW5jZU1vZGFsKCk7XG4gICAgfSk7XG4gICAgcmVmQ2xvc2VCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0FuZFBsYXlTZngoJ2NsaWNrJyk7XG4gICAgICB0aGlzLnRvZ2dsZVJlZmVyZW5jZU1vZGFsKGZhbHNlKTtcbiAgICB9KTtcbiAgICB0aGlzLmVsUmVmTW9kYWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgaWYgKGUudGFyZ2V0ID09PSB0aGlzLmVsUmVmTW9kYWwpIHtcbiAgICAgICAgdGhpcy50b2dnbGVSZWZlcmVuY2VNb2RhbChmYWxzZSk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICAvLyBNdXRlIHRvZ2dsZVxuICAgIHRoaXMuZWxNdXRlQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICAgIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgdGhpcy51cGRhdGVNdXRlQnV0dG9uKCk7XG4gICAgfSk7XG4gICAgdGhpcy51cGRhdGVNdXRlQnV0dG9uKCk7XG5cbiAgICAvLyBLZXlib2FyZCBzaG9ydGN1dHNcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB0aGlzLmhhbmRsZUtleURvd24oZSkpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVNdXRlQnV0dG9uKCk6IHZvaWQge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby5pc011dGVkKCk7XG4gICAgdGhpcy5lbE11dGVCdG4udGV4dENvbnRlbnQgPSBtdXRlZCA/ICdcdUQ4M0RcdUREMDcnIDogJ1x1RDgzRFx1REQwQSc7XG4gICAgdGhpcy5lbE11dGVCdG4uc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgbXV0ZWQgPyAnVW5tdXRlIGF1ZGlvJyA6ICdNdXRlIGF1ZGlvJyk7XG4gICAgdGhpcy5lbE11dGVCdG4udGl0bGUgPSBtdXRlZCA/ICdVbm11dGUgYXVkaW8gKE0pJyA6ICdNdXRlIGF1ZGlvIChNKSc7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZVRpdGxlQmVzdCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zYXZlRGF0YS5iZXN0U2NvcmUgPiAwKSB7XG4gICAgICB0aGlzLmVsVGl0bGVCZXN0LnRleHRDb250ZW50ID0gYFBFUlNPTkFMIEJFU1Q6ICR7dGhpcy5zYXZlRGF0YS5iZXN0U2NvcmV9IFBUUyBcdTAwQjcgJHt0aGlzLnNhdmVEYXRhLmJlc3RBY2N1cmFjeX0lIEFDQ2A7XG4gICAgICB0aGlzLmVsVGl0bGVCZXN0LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmVsVGl0bGVCZXN0LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdG9nZ2xlUmVmZXJlbmNlTW9kYWwoZm9yY2U/OiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgaXNPcGVuID0gIXRoaXMuZWxSZWZNb2RhbC5jbGFzc0xpc3QuY29udGFpbnMoJ2hpZGRlbicpO1xuICAgIGNvbnN0IG5leHQgPSBmb3JjZSAhPT0gdW5kZWZpbmVkID8gZm9yY2UgOiAhaXNPcGVuO1xuICAgIHRoaXMuZWxSZWZNb2RhbC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhbmV4dCk7XG4gIH1cblxuICBwdWJsaWMgc3RhcnRTaGlmdCgpOiB2b2lkIHtcbiAgICB0aGlzLnVubG9ja0FuZFBsYXlTZngoJ2NsaWNrJyk7XG4gICAgdGhpcy5zdGFydEJnbUlmUmVhZHkoKTtcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLnNjb3JlID0gMDtcbiAgICB0aGlzLnN0cmVhayA9IDA7XG4gICAgdGhpcy5iZXN0U3RyZWFrID0gMDtcbiAgICB0aGlzLnRvdGFsQ2hlY2tzID0gMDtcbiAgICB0aGlzLmNvcnJlY3RDaGVja3MgPSAwO1xuICAgIHRoaXMub3V0bGllcnNGb3VuZCA9IDA7XG4gICAgdGhpcy5zZXR1cENhc2UoMCk7XG4gICAgdGhpcy50b2dnbGVSZWZlcmVuY2VNb2RhbChmYWxzZSk7XG4gICAgdGhpcy5zeW5jVWkoKTtcbiAgICAvLyBFbnN1cmUgY2FudmFzIG1lYXN1cmVzIHRoZSBuZXdseSB2aXNpYmxlIGN1cnZlIHN0YWdlXG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IHRoaXMuY3VydmVDYW52YXMucmVzaXplKCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXR1cENhc2UoaW5kZXg6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuY2FzZUluZGV4ID0gaW5kZXg7XG4gICAgdGhpcy5waGFzZSA9ICdzdGFuZGFyZGl6ZSc7XG4gICAgdGhpcy5zaGFkZWRCYW5kcyA9IFtdO1xuICAgIHRoaXMucmFua2VkT3JkZXIgPSBbXTtcbiAgICB0aGlzLnNlbGVjdGVkQ29udGVuZGVySW5kZXggPSAwO1xuICAgIHRoaXMuZmVlZGJhY2tNZXNzYWdlID0gJyc7XG4gICAgdGhpcy5mZWVkYmFja1R5cGUgPSAnbmV1dHJhbCc7XG4gICAgdGhpcy5sYXN0Q2FzZUJvbnVzID0gMDtcbiAgICB0aGlzLmxhc3RUaWNrWiA9IDk5OTtcblxuICAgIGNvbnN0IGMgPSB0aGlzLmN1cnJlbnRDYXNlO1xuICAgIHRoaXMucHJvZ3Jlc3MgPSBjLmNvbnRlbmRlcnMubWFwKChjb250ZW5kZXIpID0+IHtcbiAgICAgIGNvbnN0IHRhcmdldFogPSBjb21wdXRlWlNjb3JlKGNvbnRlbmRlci5yYXdTY29yZSwgY29udGVuZGVyLm1lYW4sIGNvbnRlbmRlci5zZCk7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBjb250ZW5kZXJJZDogY29udGVuZGVyLmlkLFxuICAgICAgICB0YXJnZXRaLFxuICAgICAgICBjdXJyZW50WjogMCxcbiAgICAgICAgbG9ja2VkOiBmYWxzZSxcbiAgICAgICAgaXNPdXRsaWVyOiBNYXRoLmFicyh0YXJnZXRaKSA+PSAyLjAsXG4gICAgICAgIHBlcmNlbnRpbGU6IGNvbXB1dGVTdGFuZGluZ1BlcmNlbnRpbGUodGFyZ2V0WiwgYy5kaXJlY3Rpb24pLFxuICAgICAgICBhdHRlbXB0czogMCxcbiAgICAgIH07XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZUN1cnZlU2NydWIoejogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgdGhpcy5waGFzZSAhPT0gJ3N0YW5kYXJkaXplJykgcmV0dXJuO1xuICAgIGNvbnN0IHByb2cgPSB0aGlzLnByb2dyZXNzW3RoaXMuc2VsZWN0ZWRDb250ZW5kZXJJbmRleF07XG4gICAgaWYgKCFwcm9nIHx8IHByb2cubG9ja2VkKSByZXR1cm47XG5cbiAgICBpZiAoTWF0aC5hYnMoeiAtIHByb2cuY3VycmVudFopID49IDAuMDEpIHtcbiAgICAgIHByb2cuY3VycmVudFogPSB6O1xuICAgICAgaWYgKE1hdGguYWJzKHogLSB0aGlzLmxhc3RUaWNrWikgPj0gMC4xNSkge1xuICAgICAgICB0aGlzLmxhc3RUaWNrWiA9IHo7XG4gICAgICAgIHRoaXMudW5sb2NrQW5kUGxheVNmeCgndGljaycsIHsgdm9sdW1lOiAwLjM1LCByYXRlOiAwLjkgKyAoeiArIDMuNSkgKiAwLjA1IH0pO1xuICAgICAgfVxuICAgICAgdGhpcy5yZW5kZXJBY3Rpb25CYXIoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN0ZXBBY3RpdmVaKGRlbHRhOiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLnBoYXNlICE9PSAnc3RhbmRhcmRpemUnKSByZXR1cm47XG4gICAgY29uc3QgcHJvZyA9IHRoaXMucHJvZ3Jlc3NbdGhpcy5zZWxlY3RlZENvbnRlbmRlckluZGV4XTtcbiAgICBpZiAoIXByb2cgfHwgcHJvZy5sb2NrZWQpIHJldHVybjtcblxuICAgIGNvbnN0IG5leHQgPSBNYXRoLm1heCgtMy41LCBNYXRoLm1pbigzLjUsIE1hdGgucm91bmQoKHByb2cuY3VycmVudFogKyBkZWx0YSkgKiAxMDApIC8gMTAwKSk7XG4gICAgcHJvZy5jdXJyZW50WiA9IG5leHQ7XG4gICAgdGhpcy51bmxvY2tBbmRQbGF5U2Z4KCd0aWNrJywgeyB2b2x1bWU6IDAuNDUsIHJhdGU6IDAuOTUgKyAobmV4dCArIDMuNSkgKiAwLjA0IH0pO1xuICAgIHRoaXMucmVuZGVyQWN0aW9uQmFyKCk7XG4gIH1cblxuICBwcml2YXRlIHNldEFjdGl2ZVpFeGFjdCh2YWw6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMucGhhc2UgIT09ICdzdGFuZGFyZGl6ZScpIHJldHVybjtcbiAgICBjb25zdCBwcm9nID0gdGhpcy5wcm9ncmVzc1t0aGlzLnNlbGVjdGVkQ29udGVuZGVySW5kZXhdO1xuICAgIGlmICghcHJvZyB8fCBwcm9nLmxvY2tlZCkgcmV0dXJuO1xuICAgIGlmIChOdW1iZXIuaXNOYU4odmFsKSkgcmV0dXJuO1xuICAgIHByb2cuY3VycmVudFogPSBNYXRoLm1heCgtMy41LCBNYXRoLm1pbigzLjUsIE1hdGgucm91bmQodmFsICogMTAwKSAvIDEwMCkpO1xuICAgIHRoaXMucmVuZGVyQWN0aW9uQmFyKCk7XG4gIH1cblxuICBwcml2YXRlIGxvY2tBY3RpdmVaKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMucGhhc2UgIT09ICdzdGFuZGFyZGl6ZScpIHJldHVybjtcbiAgICBjb25zdCBwcm9nID0gdGhpcy5wcm9ncmVzc1t0aGlzLnNlbGVjdGVkQ29udGVuZGVySW5kZXhdO1xuICAgIGNvbnN0IGNvbnRlbmRlciA9IHRoaXMuY3VycmVudENhc2UuY29udGVuZGVyc1t0aGlzLnNlbGVjdGVkQ29udGVuZGVySW5kZXhdO1xuICAgIGlmICghcHJvZyB8fCAhY29udGVuZGVyIHx8IHByb2cubG9ja2VkKSByZXR1cm47XG5cbiAgICB0aGlzLnRvdGFsQ2hlY2tzKys7XG4gICAgcHJvZy5hdHRlbXB0cysrO1xuXG4gICAgaWYgKE1hdGguYWJzKHByb2cuY3VycmVudFogLSBwcm9nLnRhcmdldFopIDw9IDAuMDU1KSB7XG4gICAgICAvLyBDb3JyZWN0IVxuICAgICAgcHJvZy5jdXJyZW50WiA9IHByb2cudGFyZ2V0WjtcbiAgICAgIHByb2cubG9ja2VkID0gdHJ1ZTtcbiAgICAgIHRoaXMuY29ycmVjdENoZWNrcysrO1xuICAgICAgdGhpcy5zdHJlYWsrKztcbiAgICAgIGlmICh0aGlzLnN0cmVhayA+IHRoaXMuYmVzdFN0cmVhaykgdGhpcy5iZXN0U3RyZWFrID0gdGhpcy5zdHJlYWs7XG5cbiAgICAgIGNvbnN0IGJhc2VQdHMgPSAxMDA7XG4gICAgICBjb25zdCBzdHJlYWtCb251cyA9IE1hdGgubWluKDUwLCAodGhpcy5zdHJlYWsgLSAxKSAqIDEwKTtcbiAgICAgIGNvbnN0IG91dGxpZXJCb251cyA9IHByb2cuaXNPdXRsaWVyID8gNjAgOiAwO1xuICAgICAgY29uc3QgZWFybmVkID0gYmFzZVB0cyArIHN0cmVha0JvbnVzICsgb3V0bGllckJvbnVzO1xuICAgICAgdGhpcy5zY29yZSArPSBlYXJuZWQ7XG5cbiAgICAgIGlmIChwcm9nLmlzT3V0bGllcikge1xuICAgICAgICB0aGlzLm91dGxpZXJzRm91bmQrKztcbiAgICAgICAgdGhpcy51bmxvY2tBbmRQbGF5U2Z4KCdvdXRsaWVyJywgeyB2b2x1bWU6IDAuNzggfSk7XG4gICAgICAgIHRoaXMuY3VydmVDYW52YXMudHJpZ2dlck91dGxpZXJGbGFzaChwcm9nLnRhcmdldFosIGNvbnRlbmRlci5jb2xvcik7XG4gICAgICAgIHRoaXMuc2V0RmVlZGJhY2soXG4gICAgICAgICAgYE9VVExJRVIgU1RBTkRBUkRJWkVEISAke2NvbnRlbmRlci5uYW1lfSB6ID0gJHtmb3JtYXRaKHByb2cudGFyZ2V0Wil9ICgke2Zvcm1hdE9yZGluYWxQZXJjZW50aWxlKHByb2cucGVyY2VudGlsZSl9KSBcdTAwQjcgKyR7ZWFybmVkfSBwdHNgLFxuICAgICAgICAgICdvdXRsaWVyJ1xuICAgICAgICApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy51bmxvY2tBbmRQbGF5U2Z4KCdsb2NrJywgeyB2b2x1bWU6IDAuNjUgfSk7XG4gICAgICAgIHRoaXMuY3VydmVDYW52YXMudHJpZ2dlckxvY2tTcGFyayhwcm9nLnRhcmdldFosIGNvbnRlbmRlci5jb2xvcik7XG4gICAgICAgIHRoaXMuc2V0RmVlZGJhY2soXG4gICAgICAgICAgYCR7Y29udGVuZGVyLm5hbWV9IGxvY2tlZCBhdCB6ID0gJHtmb3JtYXRaKHByb2cudGFyZ2V0Wil9ICgke2Zvcm1hdE9yZGluYWxQZXJjZW50aWxlKHByb2cucGVyY2VudGlsZSl9KSBcdTAwQjcgKyR7ZWFybmVkfSBwdHNgLFxuICAgICAgICAgICdzdWNjZXNzJ1xuICAgICAgICApO1xuICAgICAgfVxuXG4gICAgICBuYXZpZ2F0b3IudmlicmF0ZT8uKHByb2cuaXNPdXRsaWVyID8gWzE4LCAyNSwgMjJdIDogMTIpO1xuXG4gICAgICAvLyBTZWxlY3QgbmV4dCB1bmxvY2tlZCBjb250ZW5kZXIgb3IgYWR2YW5jZSB0byBFbXBpcmljYWwgUnVsZSBzaGFkaW5nXG4gICAgICBjb25zdCBuZXh0SWR4ID0gdGhpcy5wcm9ncmVzcy5maW5kSW5kZXgoKHApID0+ICFwLmxvY2tlZCk7XG4gICAgICBpZiAobmV4dElkeCA+PSAwKSB7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWRDb250ZW5kZXJJbmRleCA9IG5leHRJZHg7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnBoYXNlID0gJ3NoYWRlJztcbiAgICAgIH1cbiAgICAgIHRoaXMuc3luY1VpKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIEluY29ycmVjdCBcdTIwMTQgZ2l2ZSBoZWxwZnVsIG1hdGggaGludFxuICAgICAgdGhpcy5zdHJlYWsgPSAwO1xuICAgICAgdGhpcy51bmxvY2tBbmRQbGF5U2Z4KCdlcnJvcicsIHsgdm9sdW1lOiAwLjU1IH0pO1xuICAgICAgdGhpcy5jdXJ2ZUNhbnZhcy50cmlnZ2VyRXJyb3JQdWxzZSgpO1xuICAgICAgY29uc3QgZGlmZiA9IE1hdGgucm91bmQoKGNvbnRlbmRlci5yYXdTY29yZSAtIGNvbnRlbmRlci5tZWFuKSAqIDEwMCkgLyAxMDA7XG4gICAgICBjb25zdCBkaWZmU3RyID0gZGlmZiA+PSAwID8gYCske2RpZmZ9YCA6IGAke2RpZmZ9YDtcbiAgICAgIHRoaXMuc2V0RmVlZGJhY2soXG4gICAgICAgIGBOb3QgcXVpdGUgKCR7Zm9ybWF0Wihwcm9nLmN1cnJlbnRaKX0pLiBIaW50OiAoeCBcdTIyMTIgXHUwM0JDKSA9ICR7ZGlmZlN0cn0sIG5vdyBkaXZpZGUgYnkgXHUwM0MzID0gJHtjb250ZW5kZXIuc2R9LmAsXG4gICAgICAgICdlcnJvcidcbiAgICAgICk7XG4gICAgICB0aGlzLnN5bmNVaSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlVG9nZ2xlQmFuZChiYW5kSW5kZXg6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMucGhhc2UgIT09ICdzaGFkZScpIHJldHVybjtcbiAgICBjb25zdCBwb3MgPSB0aGlzLnNoYWRlZEJhbmRzLmluZGV4T2YoYmFuZEluZGV4KTtcbiAgICBpZiAocG9zID49IDApIHtcbiAgICAgIHRoaXMuc2hhZGVkQmFuZHMuc3BsaWNlKHBvcywgMSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc2hhZGVkQmFuZHMucHVzaChiYW5kSW5kZXgpO1xuICAgIH1cbiAgICB0aGlzLnVubG9ja0FuZFBsYXlTZngoJ2JhbmQnLCB7IHZvbHVtZTogMC40NSwgcmF0ZTogMC44OCArIGJhbmRJbmRleCAqIDAuMDQgfSk7XG4gICAgdGhpcy5yZW5kZXJBY3Rpb25CYXIoKTtcbiAgfVxuXG4gIHByaXZhdGUgdmVyaWZ5U2hhZGluZygpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLnBoYXNlICE9PSAnc2hhZGUnKSByZXR1cm47XG4gICAgY29uc3QgdGFzayA9IHRoaXMuY3VycmVudENhc2UuZW1waXJpY2FsVGFzaztcbiAgICB0aGlzLnRvdGFsQ2hlY2tzKys7XG5cbiAgICBpZiAoYXJyYXlzRXF1YWxTb3J0ZWQodGhpcy5zaGFkZWRCYW5kcywgdGFzay50YXJnZXRCYW5kcykpIHtcbiAgICAgIHRoaXMuY29ycmVjdENoZWNrcysrO1xuICAgICAgdGhpcy5zdHJlYWsrKztcbiAgICAgIGlmICh0aGlzLnN0cmVhayA+IHRoaXMuYmVzdFN0cmVhaykgdGhpcy5iZXN0U3RyZWFrID0gdGhpcy5zdHJlYWs7XG4gICAgICBjb25zdCBlYXJuZWQgPSAxMjAgKyBNYXRoLm1pbig1MCwgKHRoaXMuc3RyZWFrIC0gMSkgKiAxMCk7XG4gICAgICB0aGlzLnNjb3JlICs9IGVhcm5lZDtcbiAgICAgIHRoaXMudW5sb2NrQW5kUGxheVNmeCgnbG9jaycsIHsgdm9sdW1lOiAwLjcgfSk7XG4gICAgICB0aGlzLmN1cnZlQ2FudmFzLnRyaWdnZXJMb2NrU3BhcmsoMCwgJyMzOEJERjgnKTtcbiAgICAgIHRoaXMuc2V0RmVlZGJhY2soXG4gICAgICAgIGBFbXBpcmljYWwgUnVsZSByZWdpb24gdmVyaWZpZWQgKCR7dGFzay50YXJnZXRQZXJjZW50TGFiZWx9KSEgKyR7ZWFybmVkfSBwdHMgXHUyMDE0IE5vdyByYW5rIGNvbnRlbmRlcnMuYCxcbiAgICAgICAgJ3N1Y2Nlc3MnXG4gICAgICApO1xuICAgICAgdGhpcy5waGFzZSA9ICdyYW5rJztcbiAgICAgIHRoaXMuc3luY1VpKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc3RyZWFrID0gMDtcbiAgICAgIHRoaXMudW5sb2NrQW5kUGxheVNmeCgnZXJyb3InLCB7IHZvbHVtZTogMC41NSB9KTtcbiAgICAgIHRoaXMuY3VydmVDYW52YXMudHJpZ2dlckVycm9yUHVsc2UoKTtcbiAgICAgIHRoaXMuc2V0RmVlZGJhY2soXG4gICAgICAgIGBTaGFkZWQgJHtzdW1TaGFkZWRQZXJjZW50KHRoaXMuc2hhZGVkQmFuZHMpfSUgaW5zdGVhZCBvZiAke3Rhc2sudGFyZ2V0UGVyY2VudExhYmVsfS4gJHt0YXNrLnNob3J0SGludH1gLFxuICAgICAgICAnZXJyb3InXG4gICAgICApO1xuICAgICAgdGhpcy5zeW5jVWkoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZUNvbnRlbmRlckNsaWNrKGluZGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IGNvbnRlbmRlciA9IHRoaXMuY3VycmVudENhc2UuY29udGVuZGVyc1tpbmRleF07XG4gICAgaWYgKCFjb250ZW5kZXIpIHJldHVybjtcblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAnc3RhbmRhcmRpemUnKSB7XG4gICAgICBpZiAoIXRoaXMucHJvZ3Jlc3NbaW5kZXhdPy5sb2NrZWQpIHtcbiAgICAgICAgdGhpcy5zZWxlY3RlZENvbnRlbmRlckluZGV4ID0gaW5kZXg7XG4gICAgICAgIHRoaXMudW5sb2NrQW5kUGxheVNmeCgnY2xpY2snLCB7IHZvbHVtZTogMC40NSB9KTtcbiAgICAgICAgdGhpcy5zeW5jVWkoKTtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ3JhbmsnKSB7XG4gICAgICBjb25zdCBleGlzdGluZ1BvcyA9IHRoaXMucmFua2VkT3JkZXIuaW5kZXhPZihjb250ZW5kZXIuaWQpO1xuICAgICAgaWYgKGV4aXN0aW5nUG9zID49IDApIHtcbiAgICAgICAgdGhpcy5yYW5rZWRPcmRlci5zcGxpY2UoZXhpc3RpbmdQb3MsIDEpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5yYW5rZWRPcmRlci5wdXNoKGNvbnRlbmRlci5pZCk7XG4gICAgICB9XG4gICAgICB0aGlzLnVubG9ja0FuZFBsYXlTZngoJ2NsaWNrJywgeyB2b2x1bWU6IDAuNSB9KTtcbiAgICAgIHRoaXMuc3luY1VpKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzdWJtaXRSYW5raW5nKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMucGhhc2UgIT09ICdyYW5rJykgcmV0dXJuO1xuICAgIGNvbnN0IGMgPSB0aGlzLmN1cnJlbnRDYXNlO1xuICAgIGlmICh0aGlzLnJhbmtlZE9yZGVyLmxlbmd0aCA8IGMuY29udGVuZGVycy5sZW5ndGgpIHJldHVybjtcblxuICAgIHRoaXMudG90YWxDaGVja3MrKztcblxuICAgIC8vIEV4cGVjdGVkIG9yZGVyOiBoaWdoZXN0IHN0YW5kaW5nIHBlcmNlbnRpbGUgZmlyc3QgKGhpZ2hlc3QgeiBmb3IgJ2hpZ2hlcicsIGxvd2VzdCB6IGZvciAnbG93ZXInKVxuICAgIGNvbnN0IGV4cGVjdGVkSWRzID0gWy4uLnRoaXMucHJvZ3Jlc3NdXG4gICAgICAuc29ydCgoYSwgYikgPT4gKGMuZGlyZWN0aW9uID09PSAnaGlnaGVyJyA/IGIudGFyZ2V0WiAtIGEudGFyZ2V0WiA6IGEudGFyZ2V0WiAtIGIudGFyZ2V0WikpXG4gICAgICAubWFwKChwKSA9PiBwLmNvbnRlbmRlcklkKTtcblxuICAgIGNvbnN0IGlzQ29ycmVjdCA9IGV4cGVjdGVkSWRzLmV2ZXJ5KChpZCwgaSkgPT4gdGhpcy5yYW5rZWRPcmRlcltpXSA9PT0gaWQpO1xuXG4gICAgaWYgKGlzQ29ycmVjdCkge1xuICAgICAgdGhpcy5jb3JyZWN0Q2hlY2tzKys7XG4gICAgICB0aGlzLnN0cmVhaysrO1xuICAgICAgaWYgKHRoaXMuc3RyZWFrID4gdGhpcy5iZXN0U3RyZWFrKSB0aGlzLmJlc3RTdHJlYWsgPSB0aGlzLnN0cmVhaztcbiAgICAgIGNvbnN0IGVhcm5lZCA9IDE1MCArIE1hdGgubWluKDYwLCAodGhpcy5zdHJlYWsgLSAxKSAqIDE1KTtcbiAgICAgIHRoaXMuc2NvcmUgKz0gZWFybmVkO1xuICAgICAgdGhpcy5sYXN0Q2FzZUJvbnVzID0gZWFybmVkO1xuXG4gICAgICB0aGlzLnBoYXNlID0gJ2Nhc2VfY29tcGxldGUnO1xuICAgICAgdGhpcy51bmxvY2tBbmRQbGF5U2Z4KCdjYXNlX2NvbXBsZXRlJywgeyB2b2x1bWU6IDAuNzIgfSk7XG4gICAgICB0aGlzLmN1cnZlQ2FudmFzLnRyaWdnZXJDYXNlQ2VsZWJyYXRpb24oKTtcbiAgICAgIG5hdmlnYXRvci52aWJyYXRlPy4oWzE1LCAzMCwgMjVdKTtcblxuICAgICAgY29uc3Qgd2lubmVyID0gYy5jb250ZW5kZXJzLmZpbmQoKHgpID0+IHguaWQgPT09IGV4cGVjdGVkSWRzWzBdKTtcbiAgICAgIGNvbnN0IHdpblByb2cgPSB0aGlzLnByb2dyZXNzLmZpbmQoKHApID0+IHAuY29udGVuZGVySWQgPT09IGV4cGVjdGVkSWRzWzBdKTtcbiAgICAgIHRoaXMuc2V0RmVlZGJhY2soXG4gICAgICAgIGBSZXBvcnQgRmlsZWQhICMxICR7d2lubmVyPy5uYW1lID8/ICcnfSAoeiA9ICR7Zm9ybWF0Wih3aW5Qcm9nPy50YXJnZXRaID8/IDApfSwgJHtmb3JtYXRPcmRpbmFsUGVyY2VudGlsZSh3aW5Qcm9nPy5wZXJjZW50aWxlID8/IDUwKX0pIFx1MDBCNyArJHtlYXJuZWR9IHB0c2AsXG4gICAgICAgICdzdWNjZXNzJ1xuICAgICAgKTtcbiAgICAgIHRoaXMuc3luY1VpKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc3RyZWFrID0gMDtcbiAgICAgIHRoaXMudW5sb2NrQW5kUGxheVNmeCgnZXJyb3InLCB7IHZvbHVtZTogMC41NSB9KTtcbiAgICAgIHRoaXMuY3VydmVDYW52YXMudHJpZ2dlckVycm9yUHVsc2UoKTtcbiAgICAgIGNvbnN0IGRpckhpbnQgPVxuICAgICAgICBjLmRpcmVjdGlvbiA9PT0gJ2xvd2VyJ1xuICAgICAgICAgID8gJ1JlbWVtYmVyOiBmb3Igc3ByaW50IHRpbWVzLCBhIG1vcmUgTkVHQVRJVkUgei1zY29yZSBpcyBmYXN0ZXIgKCMxKSEnXG4gICAgICAgICAgOiAnUmFuayBmcm9tIEhJR0hFU1QgWi1zY29yZSAvIHBlcmNlbnRpbGUgKCMxKSBkb3duIHRvIGxvd2VzdC4nO1xuICAgICAgdGhpcy5zZXRGZWVkYmFjayhgUmFua2luZyBtaXNtYXRjaC4gJHtkaXJIaW50fWAsICdlcnJvcicpO1xuICAgICAgdGhpcy5yYW5rZWRPcmRlciA9IFtdO1xuICAgICAgdGhpcy5zeW5jVWkoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGFkdmFuY2VDYXNlKCk6IHZvaWQge1xuICAgIHRoaXMudW5sb2NrQW5kUGxheVNmeCgnY2xpY2snKTtcbiAgICBpZiAodGhpcy5jYXNlSW5kZXggKyAxIDwgQkVOQ0hNQVJLX0NBU0VTLmxlbmd0aCkge1xuICAgICAgdGhpcy5zZXR1cENhc2UodGhpcy5jYXNlSW5kZXggKyAxKTtcbiAgICAgIHRoaXMuc3luY1VpKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZmluaXNoU2hpZnQoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGZpbmlzaFNoaWZ0KCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICB0aGlzLnVubG9ja0FuZFBsYXlTZngoJ3NoaWZ0X2NvbXBsZXRlJywgeyB2b2x1bWU6IDAuNzUgfSk7XG4gICAgdGhpcy5jdXJ2ZUNhbnZhcy50cmlnZ2VyQ2FzZUNlbGVicmF0aW9uKCk7XG5cbiAgICBjb25zdCBhY2MgPSB0aGlzLmdldEFjY3VyYWN5UGVyY2VudCgpO1xuICAgIGNvbnN0IHVwZGF0ZWQ6IFNhdmVEYXRhID0ge1xuICAgICAgYmVzdFNjb3JlOiBNYXRoLm1heCh0aGlzLnNhdmVEYXRhLmJlc3RTY29yZSwgdGhpcy5zY29yZSksXG4gICAgICBiZXN0QWNjdXJhY3k6IE1hdGgubWF4KHRoaXMuc2F2ZURhdGEuYmVzdEFjY3VyYWN5LCBhY2MpLFxuICAgICAgc2hpZnRzQ29tcGxldGVkOiB0aGlzLnNhdmVEYXRhLnNoaWZ0c0NvbXBsZXRlZCArIDEsXG4gICAgfTtcbiAgICB0aGlzLnNhdmVEYXRhID0gdXBkYXRlZDtcbiAgICB2b2lkIHNhdmVTdGF0ZShTQVZFX0tFWSwgdXBkYXRlZCk7XG5cbiAgICB0aGlzLmVsU3VtU2NvcmUudGV4dENvbnRlbnQgPSBgJHt0aGlzLnNjb3JlfWA7XG4gICAgdGhpcy5lbFN1bUFjY3VyYWN5LnRleHRDb250ZW50ID0gYCR7YWNjfSVgO1xuICAgIHRoaXMuZWxTdW1PdXRsaWVycy50ZXh0Q29udGVudCA9IGAke3RoaXMub3V0bGllcnNGb3VuZH1gO1xuICAgIHRoaXMuZWxTdW1TdHJlYWsudGV4dENvbnRlbnQgPSBgJHt0aGlzLmJlc3RTdHJlYWt9YDtcbiAgICB0aGlzLmVsU3VtUmFuay50ZXh0Q29udGVudCA9XG4gICAgICBhY2MgPj0gOTIgPyAnQ0hJRUYgU1RBVElTVElDSUFOJyA6IGFjYyA+PSA4MCA/ICdTRU5JT1IgQkVOQ0hNQVJLIEFOQUxZU1QnIDogJ09CU0VSVkFUT1JZIEZFTExPVyc7XG4gICAgdGhpcy5lbFN1bUJlc3QudGV4dENvbnRlbnQgPSBgUEVSU09OQUwgQkVTVDogJHt0aGlzLnNhdmVEYXRhLmJlc3RTY29yZX0gUFRTYDtcblxuICAgIHRoaXMuc3luY1VpKCk7XG4gIH1cblxuICBwcml2YXRlIHNldEZlZWRiYWNrKG1zZzogc3RyaW5nLCB0eXBlOiAnbmV1dHJhbCcgfCAnc3VjY2VzcycgfCAnZXJyb3InIHwgJ291dGxpZXInKTogdm9pZCB7XG4gICAgdGhpcy5mZWVkYmFja01lc3NhZ2UgPSBtc2c7XG4gICAgdGhpcy5mZWVkYmFja1R5cGUgPSB0eXBlO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVLZXlEb3duKGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAoZS5rZXkgPT09ICdtJyB8fCBlLmtleSA9PT0gJ00nKSB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgICAgdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLnVwZGF0ZU11dGVCdXR0b24oKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGUua2V5ID09PSAncicgfHwgZS5rZXkgPT09ICdSJykge1xuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgICAgdGhpcy50b2dnbGVSZWZlcmVuY2VNb2RhbCgpO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoZS5rZXkgPT09ICdFc2NhcGUnKSB7XG4gICAgICB0aGlzLnRvZ2dsZVJlZmVyZW5jZU1vZGFsKGZhbHNlKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykge1xuICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLnN0YXJ0U2hpZnQoKTtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBEbyBub3QgaW50ZXJjZXB0IHR5cGluZyBpbnNpZGUgbnVtYmVyIGlucHV0IGV4Y2VwdCBFbnRlclxuICAgIGNvbnN0IGFjdGl2ZVRhZyA9IGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQ/LnRhZ05hbWU7XG4gICAgaWYgKGFjdGl2ZVRhZyA9PT0gJ0lOUFVUJyAmJiBlLmtleSAhPT0gJ0VudGVyJykgcmV0dXJuO1xuXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdzdGFuZGFyZGl6ZScpIHtcbiAgICAgIGlmIChlLmtleSA9PT0gJ0Fycm93TGVmdCcpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLnN0ZXBBY3RpdmVaKGUuc2hpZnRLZXkgPyAtMC41IDogLTAuMSk7XG4gICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnQXJyb3dSaWdodCcpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLnN0ZXBBY3RpdmVaKGUuc2hpZnRLZXkgPyAwLjUgOiAwLjEpO1xuICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMubG9ja0FjdGl2ZVooKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPj0gJzEnICYmIGUua2V5IDw9ICczJykge1xuICAgICAgICBjb25zdCBpZHggPSBOdW1iZXIoZS5rZXkpIC0gMTtcbiAgICAgICAgaWYgKGlkeCA8IHRoaXMuY3VycmVudENhc2UuY29udGVuZGVycy5sZW5ndGgpIHRoaXMuaGFuZGxlQ29udGVuZGVyQ2xpY2soaWR4KTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdzaGFkZScpIHtcbiAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMudmVyaWZ5U2hhZGluZygpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5waGFzZSA9PT0gJ3JhbmsnKSB7XG4gICAgICBpZiAoZS5rZXkgPj0gJzEnICYmIGUua2V5IDw9ICczJykge1xuICAgICAgICBjb25zdCBpZHggPSBOdW1iZXIoZS5rZXkpIC0gMTtcbiAgICAgICAgaWYgKGlkeCA8IHRoaXMuY3VycmVudENhc2UuY29udGVuZGVycy5sZW5ndGgpIHRoaXMuaGFuZGxlQ29udGVuZGVyQ2xpY2soaWR4KTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdFbnRlcicpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLnN1Ym1pdFJhbmtpbmcoKTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdjYXNlX2NvbXBsZXRlJykge1xuICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLmFkdmFuY2VDYXNlKCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzeW5jVWkoKTogdm9pZCB7XG4gICAgdGhpcy5lbFRpdGxlT3ZlcmxheS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCB0aGlzLnNjcmVlbiAhPT0gJ3RpdGxlJyk7XG4gICAgdGhpcy5lbEh1ZFNoZWxsLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpO1xuICAgIHRoaXMuZWxTdW1tYXJ5T3ZlcmxheS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCB0aGlzLnNjcmVlbiAhPT0gJ2dhbWVvdmVyJyk7XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykge1xuICAgICAgdGhpcy51cGRhdGVUaXRsZUJlc3QoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBjID0gdGhpcy5jdXJyZW50Q2FzZTtcbiAgICB0aGlzLmVsQ2FzZVBpbGwudGV4dENvbnRlbnQgPSBgQ0FTRSAke3RoaXMuY2FzZUluZGV4ICsgMX0gLyAke0JFTkNITUFSS19DQVNFUy5sZW5ndGh9YDtcbiAgICB0aGlzLmVsQ2FzZVRpdGxlLnRleHRDb250ZW50ID0gYy50aXRsZTtcbiAgICB0aGlzLmVsU2NvcmVWYWwudGV4dENvbnRlbnQgPSBgJHt0aGlzLnNjb3JlfWA7XG4gICAgdGhpcy5lbFN0cmVha1ZhbC50ZXh0Q29udGVudCA9IGAke3RoaXMuc3RyZWFrfWA7XG4gICAgdGhpcy5lbEFjY1ZhbC50ZXh0Q29udGVudCA9IGAke3RoaXMuZ2V0QWNjdXJhY3lQZXJjZW50KCl9JWA7XG5cbiAgICAvLyBVcGRhdGUgMy1zdGVwIGluZGljYXRvclxuICAgIGNvbnN0IHNldFN0ZXAgPSAoZWw6IEhUTUxFbGVtZW50LCBzdGF0ZTogJ2RvbmUnIHwgJ2FjdGl2ZScgfCAndG9kbycpID0+IHtcbiAgICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoJ3N0ZXAtZG9uZScsICdzdGVwLWFjdGl2ZScsICdzdGVwLXRvZG8nKTtcbiAgICAgIGVsLmNsYXNzTGlzdC5hZGQoYHN0ZXAtJHtzdGF0ZX1gKTtcbiAgICB9O1xuICAgIHNldFN0ZXAoXG4gICAgICB0aGlzLmVsU3RlcFN0YW5kYXJkaXplLFxuICAgICAgdGhpcy5waGFzZSA9PT0gJ3N0YW5kYXJkaXplJyA/ICdhY3RpdmUnIDogJ2RvbmUnXG4gICAgKTtcbiAgICBzZXRTdGVwKFxuICAgICAgdGhpcy5lbFN0ZXBTaGFkZSxcbiAgICAgIHRoaXMucGhhc2UgPT09ICdzaGFkZScgPyAnYWN0aXZlJyA6IHRoaXMucGhhc2UgPT09ICdzdGFuZGFyZGl6ZScgPyAndG9kbycgOiAnZG9uZSdcbiAgICApO1xuICAgIHNldFN0ZXAoXG4gICAgICB0aGlzLmVsU3RlcFJhbmssXG4gICAgICB0aGlzLnBoYXNlID09PSAncmFuaycgPyAnYWN0aXZlJyA6IHRoaXMucGhhc2UgPT09ICdjYXNlX2NvbXBsZXRlJyA/ICdkb25lJyA6ICd0b2RvJ1xuICAgICk7XG5cbiAgICAvLyBEaXJlY3Rpb24gYmFkZ2UgJiBicmllZmluZ1xuICAgIGlmIChjLmRpcmVjdGlvbiA9PT0gJ2xvd2VyJykge1xuICAgICAgdGhpcy5lbERpcmVjdGlvbkJhZGdlLnRleHRDb250ZW50ID0gJ1x1MjNGMSBMT1dFUiBUSU1FID0gRkFTVEVSIChNT1JFIE5FR0FUSVZFIFogV0lOUyknO1xuICAgICAgdGhpcy5lbERpcmVjdGlvbkJhZGdlLmNsYXNzTmFtZSA9ICdkaXJlY3Rpb24tYmFkZ2UgZGlyZWN0aW9uLWxvd2VyJztcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5lbERpcmVjdGlvbkJhZGdlLnRleHRDb250ZW50ID0gJ1x1MjVCMiBISUdIRVIgU0NPUkUgPSBCRVRURVIgU1RBTkRJTkcnO1xuICAgICAgdGhpcy5lbERpcmVjdGlvbkJhZGdlLmNsYXNzTmFtZSA9ICdkaXJlY3Rpb24tYmFkZ2UgZGlyZWN0aW9uLWhpZ2hlcic7XG4gICAgfVxuICAgIHRoaXMuZWxDYXNlQnJpZWZpbmcudGV4dENvbnRlbnQgPSBjLmJyaWVmaW5nO1xuXG4gICAgLy8gRmVlZGJhY2sgYmFubmVyXG4gICAgaWYgKHRoaXMuZmVlZGJhY2tNZXNzYWdlKSB7XG4gICAgICB0aGlzLmVsRmVlZGJhY2tCYW5uZXIudGV4dENvbnRlbnQgPSB0aGlzLmZlZWRiYWNrTWVzc2FnZTtcbiAgICAgIHRoaXMuZWxGZWVkYmFja0Jhbm5lci5jbGFzc05hbWUgPSBgZmVlZGJhY2stYmFubmVyIGZiLSR7dGhpcy5mZWVkYmFja1R5cGV9YDtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgZGVmYXVsdE1zZyA9XG4gICAgICAgIHRoaXMucGhhc2UgPT09ICdzdGFuZGFyZGl6ZSdcbiAgICAgICAgICA/IHRoaXMuaXNDb2Fyc2VQb2ludGVyXG4gICAgICAgICAgICA/ICdEcmFnIG9uIHRoZSBiZWxsIGN1cnZlIG9yIHRhcCBzdGVwcGVycyB0byBjb21wdXRlIHogPSAoeCBcdTIyMTIgXHUwM0JDKSAvIFx1MDNDMy4nXG4gICAgICAgICAgICA6ICdEcmFnIGFsb25nIHRoZSBiZWxsIGN1cnZlIG9yIHVzZSBzdGVwcGVycyAvIGFycm93cyB0byBjb21wdXRlIHogPSAoeCBcdTIyMTIgXHUwM0JDKSAvIFx1MDNDMy4nXG4gICAgICAgICAgOiB0aGlzLnBoYXNlID09PSAnc2hhZGUnXG4gICAgICAgICAgICA/ICdUYXAgXHUwM0MzLWJhbmRzIGRpcmVjdGx5IG9uIHRoZSBiZWxsIGN1cnZlIHRvIHNoYWRlIHRoZSBFbXBpcmljYWwgUnVsZSByZWdpb24uJ1xuICAgICAgICAgICAgOiAnQ2xpY2sgY29udGVuZGVycyBvbiB0aGUgcmlnaHQgaW4gb3JkZXIgZnJvbSAjMSAoQmVzdCBTdGFuZGluZykgdG8gbGFzdC4nO1xuICAgICAgdGhpcy5lbEZlZWRiYWNrQmFubmVyLnRleHRDb250ZW50ID0gZGVmYXVsdE1zZztcbiAgICAgIHRoaXMuZWxGZWVkYmFja0Jhbm5lci5jbGFzc05hbWUgPSAnZmVlZGJhY2stYmFubmVyIGZiLW5ldXRyYWwnO1xuICAgIH1cblxuICAgIHRoaXMucmVuZGVyQ29udGVuZGVyQ2FyZHMoKTtcbiAgICB0aGlzLnJlbmRlckFjdGlvbkJhcigpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJDb250ZW5kZXJDYXJkcygpOiB2b2lkIHtcbiAgICBjb25zdCBjID0gdGhpcy5jdXJyZW50Q2FzZTtcbiAgICB0aGlzLmVsQ29udGVuZGVyTGlzdC5pbm5lckhUTUwgPSAnJztcblxuICAgIGMuY29udGVuZGVycy5mb3JFYWNoKChjb250ZW5kZXIsIGlkeCkgPT4ge1xuICAgICAgY29uc3QgcHJvZyA9IHRoaXMucHJvZ3Jlc3NbaWR4XTtcbiAgICAgIGNvbnN0IHJhbmtQb3MgPSB0aGlzLnJhbmtlZE9yZGVyLmluZGV4T2YoY29udGVuZGVyLmlkKTtcbiAgICAgIGNvbnN0IGlzU2VsZWN0ZWQgPSB0aGlzLnBoYXNlID09PSAnc3RhbmRhcmRpemUnICYmIGlkeCA9PT0gdGhpcy5zZWxlY3RlZENvbnRlbmRlckluZGV4ICYmICFwcm9nLmxvY2tlZDtcblxuICAgICAgY29uc3QgY2FyZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgY2FyZC50eXBlID0gJ2J1dHRvbic7XG4gICAgICBjYXJkLmNsYXNzTmFtZSA9ICdjb250ZW5kZXItY2FyZCc7XG4gICAgICBpZiAoaXNTZWxlY3RlZCkgY2FyZC5jbGFzc0xpc3QuYWRkKCdpcy1zZWxlY3RlZCcpO1xuICAgICAgaWYgKHByb2cubG9ja2VkKSBjYXJkLmNsYXNzTGlzdC5hZGQoJ2lzLWxvY2tlZCcpO1xuICAgICAgaWYgKHRoaXMucGhhc2UgPT09ICdyYW5rJykgY2FyZC5jbGFzc0xpc3QuYWRkKCdpcy1yYW5rYWJsZScpO1xuICAgICAgaWYgKHJhbmtQb3MgPj0gMCkgY2FyZC5jbGFzc0xpc3QuYWRkKCdpcy1yYW5rZWQnKTtcbiAgICAgIGNhcmQuc3R5bGUuc2V0UHJvcGVydHkoJy0tYWNjZW50JywgY29udGVuZGVyLmNvbG9yKTtcblxuICAgICAgY29uc3Qgc3RhdHVzQmFkZ2UgPVxuICAgICAgICByYW5rUG9zID49IDBcbiAgICAgICAgICA/IGA8c3BhbiBjbGFzcz1cInJhbmstcGlsbFwiPiMke3JhbmtQb3MgKyAxfTwvc3Bhbj5gXG4gICAgICAgICAgOiBwcm9nLmxvY2tlZFxuICAgICAgICAgICAgPyBgPHNwYW4gY2xhc3M9XCJ6LXBpbGxcIj4ke2Zvcm1hdFoocHJvZy50YXJnZXRaKX0ke3Byb2cuaXNPdXRsaWVyID8gJyBcdTI2MDUnIDogJyd9PC9zcGFuPmBcbiAgICAgICAgICAgIDogYDxzcGFuIGNsYXNzPVwicGVuZGluZy1waWxsXCI+JHtpc1NlbGVjdGVkID8gJ0FDVElWRScgOiAnUEVORElORyd9PC9zcGFuPmA7XG5cbiAgICAgIGNvbnN0IGJvdHRvbUxpbmUgPSBwcm9nLmxvY2tlZFxuICAgICAgICA/IGA8ZGl2IGNsYXNzPVwiY2FyZC1yZXN1bHRcIj48c3Bhbj56ID0gPHN0cm9uZz4ke2Zvcm1hdFoocHJvZy50YXJnZXRaKX08L3N0cm9uZz48L3NwYW4+PHNwYW4+JHtmb3JtYXRPcmRpbmFsUGVyY2VudGlsZShwcm9nLnBlcmNlbnRpbGUpfTwvc3Bhbj48L2Rpdj5gXG4gICAgICAgIDogYDxkaXYgY2xhc3M9XCJjYXJkLWZvcm11bGEtbWluaVwiPnogPSAoJHtjb250ZW5kZXIucmF3U2NvcmV9IFx1MjIxMiAke2NvbnRlbmRlci5tZWFufSkgLyAke2NvbnRlbmRlci5zZH08L2Rpdj5gO1xuXG4gICAgICBjYXJkLmlubmVySFRNTCA9IGBcbiAgICAgICAgPGRpdiBjbGFzcz1cImNhcmQtaGVhZFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJjYXJkLXRpdGxlLXdyYXBcIj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiY29sb3ItZG90XCIgc3R5bGU9XCJiYWNrZ3JvdW5kOiR7Y29udGVuZGVyLmNvbG9yfVwiPjwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiY2FyZC1uYW1lXCI+JHtjb250ZW5kZXIubmFtZX08L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgJHtzdGF0dXNCYWRnZX1cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJjYXJkLXN0YXRzXCI+XG4gICAgICAgICAgPHNwYW4+eCA9IDxzdHJvbmc+JHtjb250ZW5kZXIucmF3U2NvcmV9PC9zdHJvbmc+ICR7Y29udGVuZGVyLnVuaXR9PC9zcGFuPlxuICAgICAgICAgIDxzcGFuPlx1MDNCQyA9IDxzdHJvbmc+JHtjb250ZW5kZXIubWVhbn08L3N0cm9uZz48L3NwYW4+XG4gICAgICAgICAgPHNwYW4+XHUwM0MzID0gPHN0cm9uZz4ke2NvbnRlbmRlci5zZH08L3N0cm9uZz48L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICAke2JvdHRvbUxpbmV9XG4gICAgICBgO1xuXG4gICAgICBjYXJkLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5oYW5kbGVDb250ZW5kZXJDbGljayhpZHgpKTtcbiAgICAgIHRoaXMuZWxDb250ZW5kZXJMaXN0LmFwcGVuZENoaWxkKGNhcmQpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJBY3Rpb25CYXIoKTogdm9pZCB7XG4gICAgY29uc3QgYyA9IHRoaXMuY3VycmVudENhc2U7XG5cbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ3N0YW5kYXJkaXplJykge1xuICAgICAgY29uc3QgY29udGVuZGVyID0gYy5jb250ZW5kZXJzW3RoaXMuc2VsZWN0ZWRDb250ZW5kZXJJbmRleF07XG4gICAgICBjb25zdCBwcm9nID0gdGhpcy5wcm9ncmVzc1t0aGlzLnNlbGVjdGVkQ29udGVuZGVySW5kZXhdO1xuICAgICAgaWYgKCFjb250ZW5kZXIgfHwgIXByb2cpIHJldHVybjtcblxuICAgICAgdGhpcy5lbEFjdGlvbkJhci5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJhY3Rpb24tcm93IHN0YW5kYXJkaXplLXJvd1wiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJmb3JtdWxhLWJsb2NrXCI+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImZvcm11bGEtbGFiZWxcIiBzdHlsZT1cImNvbG9yOiR7Y29udGVuZGVyLmNvbG9yfVwiPiR7Y29udGVuZGVyLm5hbWV9PC9zcGFuPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJmb3JtdWxhLWVxXCI+eiA9ICgke2NvbnRlbmRlci5yYXdTY29yZX0gXHUyMjEyICR7Y29udGVuZGVyLm1lYW59KSAvICR7Y29udGVuZGVyLnNkfSA9PC9zcGFuPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJ6LWNvbnRyb2xzXCI+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ0bi1zdGVwXCIgZGF0YS1kZWx0YT1cIi0wLjVcIj5cdTIyMTIwLjU8L2J1dHRvbj5cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnRuLXN0ZXBcIiBkYXRhLWRlbHRhPVwiLTAuMVwiPlx1MjIxMjAuMTwvYnV0dG9uPlxuICAgICAgICAgICAgPGlucHV0IHR5cGU9XCJudW1iZXJcIiBpZD1cInotbnVtYmVyLWlucHV0XCIgY2xhc3M9XCJ6LWlucHV0XCIgc3RlcD1cIjAuMDVcIiBtaW49XCItMy41XCIgbWF4PVwiMy41XCIgdmFsdWU9XCIke3Byb2cuY3VycmVudFoudG9GaXhlZCgyKX1cIiBhcmlhLWxhYmVsPVwiWi1zY29yZSB2YWx1ZVwiIC8+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ0bi1zdGVwXCIgZGF0YS1kZWx0YT1cIjAuMVwiPiswLjE8L2J1dHRvbj5cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnRuLXN0ZXBcIiBkYXRhLWRlbHRhPVwiMC41XCI+KzAuNTwvYnV0dG9uPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJidG4tbG9jay16XCIgY2xhc3M9XCJidG4tcHJpbWFyeVwiPkxvY2sgWjwvYnV0dG9uPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgIGA7XG5cbiAgICAgIHRoaXMuZWxBY3Rpb25CYXIucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJy5idG4tc3RlcCcpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgICAgY29uc3QgZGVsdGEgPSBOdW1iZXIoYnRuLmRhdGFzZXQuZGVsdGEgfHwgJzAnKTtcbiAgICAgICAgICB0aGlzLnN0ZXBBY3RpdmVaKGRlbHRhKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcblxuICAgICAgY29uc3QgaW5wdXQgPSB0aGlzLmVsQWN0aW9uQmFyLnF1ZXJ5U2VsZWN0b3I8SFRNTElucHV0RWxlbWVudD4oJyN6LW51bWJlci1pbnB1dCcpO1xuICAgICAgaW5wdXQ/LmFkZEV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsICgpID0+IHtcbiAgICAgICAgdGhpcy5zZXRBY3RpdmVaRXhhY3QocGFyc2VGbG9hdChpbnB1dC52YWx1ZSkpO1xuICAgICAgfSk7XG5cbiAgICAgIGNvbnN0IGxvY2tCdG4gPSB0aGlzLmVsQWN0aW9uQmFyLnF1ZXJ5U2VsZWN0b3I8SFRNTEJ1dHRvbkVsZW1lbnQ+KCcjYnRuLWxvY2steicpO1xuICAgICAgbG9ja0J0bj8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmxvY2tBY3RpdmVaKCkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAnc2hhZGUnKSB7XG4gICAgICBjb25zdCB0YXNrID0gYy5lbXBpcmljYWxUYXNrO1xuICAgICAgY29uc3Qgc2hhZGVkUGN0ID0gc3VtU2hhZGVkUGVyY2VudCh0aGlzLnNoYWRlZEJhbmRzKTtcbiAgICAgIHRoaXMuZWxBY3Rpb25CYXIuaW5uZXJIVE1MID0gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwiYWN0aW9uLXJvdyBzaGFkZS1yb3dcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwic2hhZGUtcHJvbXB0LXdyYXBcIj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwicGhhc2UtdGFnXCI+RU1QSVJJQ0FMIFJVTEU8L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInNoYWRlLXByb21wdFwiPiR7dGFzay5wcm9tcHR9PC9zcGFuPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzaGFkZS1hY3Rpb25zXCI+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInNoYWRlZC1yZWFkb3V0XCI+U2hhZGVkOiA8c3Ryb25nPiR7c2hhZGVkUGN0fSU8L3N0cm9uZz48L3NwYW4+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cImJ0bi1jbGVhci1iYW5kc1wiIGNsYXNzPVwiYnRuLXNlY29uZGFyeVwiPkNsZWFyPC9idXR0b24+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cImJ0bi12ZXJpZnktc2hhZGVcIiBjbGFzcz1cImJ0bi1wcmltYXJ5XCI+VmVyaWZ5IFNoYWRpbmc8L2J1dHRvbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICBgO1xuXG4gICAgICB0aGlzLmVsQWN0aW9uQmFyLnF1ZXJ5U2VsZWN0b3IoJyNidG4tY2xlYXItYmFuZHMnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuc2hhZGVkQmFuZHMgPSBbXTtcbiAgICAgICAgdGhpcy51bmxvY2tBbmRQbGF5U2Z4KCdjbGljaycpO1xuICAgICAgICB0aGlzLnJlbmRlckFjdGlvbkJhcigpO1xuICAgICAgfSk7XG4gICAgICB0aGlzLmVsQWN0aW9uQmFyLnF1ZXJ5U2VsZWN0b3IoJyNidG4tdmVyaWZ5LXNoYWRlJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy52ZXJpZnlTaGFkaW5nKCkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAncmFuaycpIHtcbiAgICAgIGNvbnN0IGFsbFJhbmtlZCA9IHRoaXMucmFua2VkT3JkZXIubGVuZ3RoID09PSBjLmNvbnRlbmRlcnMubGVuZ3RoO1xuICAgICAgY29uc3Qgb3JkZXJUZXh0ID1cbiAgICAgICAgdGhpcy5yYW5rZWRPcmRlci5sZW5ndGggPT09IDBcbiAgICAgICAgICA/ICdUYXAgY29udGVuZGVyIGNhcmRzIG9uIHRoZSByaWdodCBmcm9tICMxIChiZXN0KSB0byBsYXN0LidcbiAgICAgICAgICA6IHRoaXMucmFua2VkT3JkZXJcbiAgICAgICAgICAgICAgLm1hcCgoaWQsIGkpID0+IHtcbiAgICAgICAgICAgICAgICBjb25zdCBmb3VuZCA9IGMuY29udGVuZGVycy5maW5kKCh4KSA9PiB4LmlkID09PSBpZCk7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGAjJHtpICsgMX0gJHtmb3VuZD8ubmFtZSA/PyAnJ31gO1xuICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAuam9pbignICBcdTIxOTIgICcpO1xuXG4gICAgICB0aGlzLmVsQWN0aW9uQmFyLmlubmVySFRNTCA9IGBcbiAgICAgICAgPGRpdiBjbGFzcz1cImFjdGlvbi1yb3cgcmFuay1yb3dcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwicmFuay1wcm9tcHQtd3JhcFwiPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJwaGFzZS10YWdcIj5GQUlSIFJBTktJTkc8L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInJhbmstcHJldmlld1wiPiR7b3JkZXJUZXh0fTwvc3Bhbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwicmFuay1hY3Rpb25zXCI+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cImJ0bi1yZXNldC1yYW5rXCIgY2xhc3M9XCJidG4tc2Vjb25kYXJ5XCI+UmVzZXQ8L2J1dHRvbj5cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGlkPVwiYnRuLXN1Ym1pdC1yYW5rXCIgY2xhc3M9XCJidG4tcHJpbWFyeVwiICR7YWxsUmFua2VkID8gJycgOiAnZGlzYWJsZWQnfT5TdWJtaXQgUmVwb3J0PC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgYDtcblxuICAgICAgdGhpcy5lbEFjdGlvbkJhci5xdWVyeVNlbGVjdG9yKCcjYnRuLXJlc2V0LXJhbmsnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMucmFua2VkT3JkZXIgPSBbXTtcbiAgICAgICAgdGhpcy51bmxvY2tBbmRQbGF5U2Z4KCdjbGljaycpO1xuICAgICAgICB0aGlzLnN5bmNVaSgpO1xuICAgICAgfSk7XG4gICAgICB0aGlzLmVsQWN0aW9uQmFyLnF1ZXJ5U2VsZWN0b3IoJyNidG4tc3VibWl0LXJhbmsnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnN1Ym1pdFJhbmtpbmcoKSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gcGhhc2UgPT09ICdjYXNlX2NvbXBsZXRlJ1xuICAgIGNvbnN0IGlzTGFzdCA9IHRoaXMuY2FzZUluZGV4ICsgMSA+PSBCRU5DSE1BUktfQ0FTRVMubGVuZ3RoO1xuICAgIHRoaXMuZWxBY3Rpb25CYXIuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cImFjdGlvbi1yb3cgY29tcGxldGUtcm93XCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJjb21wbGV0ZS13cmFwXCI+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJwaGFzZS10YWcgdGFnLWNvbXBsZXRlXCI+Q0FTRSBDTEVBUkVEPC9zcGFuPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiY29tcGxldGUtbXNnXCI+QmVuY2htYXJrIHJlcG9ydCB2ZXJpZmllZCAoKyR7dGhpcy5sYXN0Q2FzZUJvbnVzfSBwdHMpLiBSZWFkeSBmb3IgbmV4dCBkb3NzaWVyLjwvc3Bhbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGlkPVwiYnRuLW5leHQtY2FzZVwiIGNsYXNzPVwiYnRuLXByaW1hcnlcIj5cbiAgICAgICAgICAke2lzTGFzdCA/ICdGaW5pc2ggU2hpZnQgXHUyMTkyJyA6ICdOZXh0IENhc2UgXHUyMTkyJ31cbiAgICAgICAgPC9idXR0b24+XG4gICAgICA8L2Rpdj5cbiAgICBgO1xuICAgIHRoaXMuZWxBY3Rpb25CYXIucXVlcnlTZWxlY3RvcignI2J0bi1uZXh0LWNhc2UnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmFkdmFuY2VDYXNlKCkpO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgWlNjb3JlT2JzZXJ2YXRvcnlHYW1lIH0gZnJvbSAnLi9nYW1lJztcbmltcG9ydCB0eXBlIHsgR2FtZUhhbmRsZSB9IGZyb20gJy4vdHlwZXMnO1xuXG5mdW5jdGlvbiBib290KCk6IHZvaWQge1xuICBjb25zdCBjYW52YXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnb2JzZXJ2YXRvcnktY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQgfCBudWxsO1xuICBpZiAoIWNhbnZhcykge1xuICAgIHRocm93IG5ldyBFcnJvcignTWlzc2luZyAjb2JzZXJ2YXRvcnktY2FudmFzIGVsZW1lbnQnKTtcbiAgfVxuXG4gIGNvbnN0IGdhbWUgPSBuZXcgWlNjb3JlT2JzZXJ2YXRvcnlHYW1lKGNhbnZhcyk7XG5cbiAgY29uc3QgaGFuZGxlOiBHYW1lSGFuZGxlID0ge1xuICAgIGdldCBzdGF0ZSgpIHtcbiAgICAgIHJldHVybiBnYW1lLmdldFNuYXBzaG90KCk7XG4gICAgfSxcbiAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGguY2VpbChzZWNvbmRzICogNjApKTtcbiAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgIGdhbWUudXBkYXRlKGR0KTtcbiAgICAgIH1cbiAgICAgIGdhbWUucmVuZGVyKCk7XG4gICAgfSxcbiAgICBwYXVzZSgpIHtcbiAgICAgIGdhbWUucGF1c2UoKTtcbiAgICB9LFxuICAgIHJlc3VtZSgpIHtcbiAgICAgIGdhbWUucmVzdW1lKCk7XG4gICAgfSxcbiAgfTtcblxuICB3aW5kb3cuZ2FtZSA9IGhhbmRsZTtcblxuICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgKCkgPT4ge1xuICAgIGdhbWUucmVzaXplKCk7XG4gIH0pO1xuXG4gIC8vIFJlLXJlbmRlciBvbmNlIGN1c3RvbSBmb250cyBmaW5pc2ggbG9hZGluZ1xuICBpZiAoZG9jdW1lbnQuZm9udHM/LnJlYWR5KSB7XG4gICAgZG9jdW1lbnQuZm9udHMucmVhZHkudGhlbigoKSA9PiB7XG4gICAgICBnYW1lLnJlc2l6ZSgpO1xuICAgICAgZ2FtZS5yZW5kZXIoKTtcbiAgICB9KTtcbiAgfVxuXG4gIGxldCBsYXN0VGltZSA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICBjb25zdCBsb29wID0gKG5vdzogbnVtYmVyKSA9PiB7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjA1LCBNYXRoLm1heCgwLjAwMSwgKG5vdyAtIGxhc3RUaW1lKSAvIDEwMDApKTtcbiAgICBsYXN0VGltZSA9IG5vdztcbiAgICBnYW1lLnVwZGF0ZShkdCk7XG4gICAgZ2FtZS5yZW5kZXIoKTtcbiAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUobG9vcCk7XG4gIH07XG4gIHJlcXVlc3RBbmltYXRpb25GcmFtZShsb29wKTtcbn1cblxuaWYgKGRvY3VtZW50LnJlYWR5U3RhdGUgPT09ICdsb2FkaW5nJykge1xuICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdET01Db250ZW50TG9hZGVkJywgYm9vdCk7XG59IGVsc2Uge1xuICBib290KCk7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOztBQTREQSxNQUFNLDBCQUEwQjtBQUdoQyxNQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxXQUFTLGdCQUE4QztBQUNyRCxXQUFRLFdBQStDO0FBQUEsRUFDekQ7QUFFQSxXQUFTLGdCQUNQLFNBQ0EsSUFDWTtBQUNaLFFBQUksaUJBQWlCLElBQUksT0FBTyxHQUFHO0FBQ2pDLGFBQU8sUUFBUSxPQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLElBQzNEO0FBQ0EsV0FBTyxJQUFJLFFBQVcsQ0FBQyxTQUFTLFdBQVc7QUFDekMsVUFBSSxVQUFVO0FBQ2QsWUFBTSxRQUFRLFdBQVcsTUFBTTtBQUM3QixZQUFJLFFBQVM7QUFDYixrQkFBVTtBQUNWLHlCQUFpQixJQUFJLE9BQU87QUFDNUIsZ0JBQVE7QUFBQSxVQUNOO0FBQUEsUUFDRjtBQUNBLGVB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
