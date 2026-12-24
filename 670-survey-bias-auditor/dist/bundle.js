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

  // ../tmp/pf-build-phaser-shim-qOy794/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-qOy794/phaser-global-shim.cjs"(exports, module) {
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

  // src/audio/sfx.ts
  var TRACKS = {
    bgm: "assets/audio/newsroom_bgm.mp3",
    dot_tick: "assets/audio/dot_tick.wav",
    draw_complete: "assets/audio/draw_complete.wav",
    phrase_swap: "assets/audio/phrase_swap.wav",
    stamp_thud: "assets/audio/stamp_thud.wav",
    press_chime: "assets/audio/press_chime.wav",
    retraction_buzz: "assets/audio/retraction_buzz.wav",
    timer_tick: "assets/audio/timer_tick.wav",
    probation_alert: "assets/audio/probation_alert.wav"
  };
  var SfxManager = class {
    audio;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.65,
        muteStorageKey: "survey_bias_auditor_muted",
        defaultSfxMinGapMs: 22
      });
    }
    async preload() {
      if (this.loaded) return;
      this.loaded = true;
      await this.audio.load(TRACKS);
    }
    unlockAndStartBgm() {
      this.audio.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        void this.preload().then(() => {
          this.audio.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
        });
      }
    }
    isMuted() {
      return this.audio.isMuted();
    }
    toggleMute() {
      this.audio.unlock();
      this.audio.toggleMute();
      return this.audio.isMuted();
    }
    playDotTick(stepIndex = 0) {
      const rate = 0.92 + stepIndex % 8 * 0.035;
      this.audio.playSfx("dot_tick", { volume: 0.32, rate, minGapMs: 24 });
    }
    playDrawComplete() {
      this.audio.playSfx("draw_complete", { volume: 0.55 });
    }
    playPhraseSwap() {
      this.audio.playSfx("phrase_swap", { volume: 0.6, jitter: 0.06 });
    }
    playStamp() {
      this.audio.playSfx("stamp_thud", { volume: 0.72 });
    }
    playPressChime() {
      this.audio.playSfx("press_chime", { volume: 0.65 });
    }
    playRetraction() {
      this.audio.playSfx("retraction_buzz", { volume: 0.65 });
    }
    playTimerTick() {
      this.audio.playSfx("timer_tick", { volume: 0.35, minGapMs: 700 });
    }
    playProbationAlert() {
      this.audio.playSfx("probation_alert", { volume: 0.65 });
    }
  };

  // src/data/cases.ts
  var SURVEY_CASES = [
    {
      id: 1,
      title: "City Park Funding",
      agency: "Metro Parks Board",
      editionLabel: "LOCAL DESK \u2022 5:15 AM RUN",
      timeLimitSec: 110,
      proposedMethod: "convenience",
      proposedLabel: "Convenience Sample",
      proposedDetail: "24 visitors polled at Oakridge Park fountain at noon",
      proposedIsValid: false,
      preferredMethod: "stratified",
      strata: [
        { id: "A", name: "Park Regulars", colorHex: "#4bc0c8", colorInt: 4964552, count: 36, supportRate: 0.89 },
        { id: "B", name: "Suburban Taxpayers", colorHex: "#e6a945", colorInt: 15116613, count: 48, supportRate: 0.25 },
        { id: "C", name: "Downtown Renters", colorHex: "#9d8df1", colorInt: 10325489, count: 36, supportRate: 0.5 }
      ],
      hotspotRect: { col0: 0, row0: 0, col1: 4, row1: 5, label: "Oakridge Park Zone" },
      questionSegments: [
        {
          kind: "editable",
          id: "c1_p1",
          reason: "Leading opener pushes respondents to agree",
          options: [
            { text: "Don't you agree that", tone: "biased", biasTag: "Leading" },
            { text: "Would you likely agree that", tone: "slanted", biasTag: "Subtle nudge" },
            { text: "Do you support or oppose", tone: "neutral", biasTag: "Balanced" }
          ]
        },
        { kind: "static", text: " the city should fund " },
        {
          kind: "editable",
          id: "c1_p2",
          reason: "Emotionally charged adjective biases the policy",
          options: [
            { text: "wasteful luxury park upgrades", tone: "biased", biasTag: "Loaded label" },
            { text: "costly park beautification projects", tone: "slanted", biasTag: "One-sided" },
            { text: "proposed public park renovations", tone: "neutral", biasTag: "Neutral" }
          ]
        },
        { kind: "static", text: " in next year\u2019s municipal budget?" }
      ],
      balancedHeadline: "Voters Split Evenly on Municipal Park Renovation Bond",
      balancedDeck: "Representative stratified polling shows roughly half of residents favor the proposal, with sharp divides between park regulars and suburban homeowners.",
      skewedHeadline: "Overwhelming 84% of Citizens Demand Park Spending\u2014Or Do They?",
      skewedDeck: "An unverified convenience poll conducted inside Oakridge Park skewed heavily toward frequent park visitors, forcing a front-page correction.",
      retractionReasonSampling: "Polling only visitors already inside Oakridge Park is a Convenience Sample that massively over-represents park supporters.",
      retractionReasonQuestion: `Loaded wording ("Don't you agree" / "wasteful luxury") pushed respondents toward a predetermined answer.`
    },
    {
      id: 2,
      title: "Transit Fare Hike",
      agency: "Regional Rail Authority",
      editionLabel: "METRO DESK \u2022 5:30 AM RUN",
      timeLimitSec: 105,
      proposedMethod: "voluntary",
      proposedLabel: "Voluntary Call-In Poll",
      proposedDetail: "Morning radio hotline inviting angry riders to call in",
      proposedIsValid: false,
      preferredMethod: "stratified",
      strata: [
        { id: "A", name: "Daily Rail Riders", colorHex: "#4bc0c8", colorInt: 4964552, count: 42, supportRate: 0.14 },
        { id: "B", name: "Car Commuters", colorHex: "#e6a945", colorInt: 15116613, count: 48, supportRate: 0.65 },
        { id: "C", name: "Remote Workers", colorHex: "#9d8df1", colorInt: 10325489, count: 30, supportRate: 0.6 }
      ],
      hotspotRect: { col0: 0, row0: 0, col1: 3, row1: 9, label: "Vocal Hotline Callers" },
      questionSegments: [
        {
          kind: "editable",
          id: "c2_p1",
          reason: "Hostile framing villainizes the transit agency",
          options: [
            { text: "Should the reckless transit board", tone: "biased", biasTag: "Emotional attack" },
            { text: "Should transit officials again", tone: "slanted", biasTag: "Implied blame" },
            { text: "Should the Regional Rail Authority", tone: "neutral", biasTag: "Neutral" }
          ]
        },
        { kind: "static", text: " " },
        {
          kind: "editable",
          id: "c2_p2",
          reason: "Loaded verb frames the policy as punishment",
          options: [
            { text: "punish hardworking commuters with a fare hike", tone: "biased", biasTag: "Loaded framing" },
            { text: "burden riders with higher ticket prices", tone: "slanted", biasTag: "One-sided" },
            { text: "increase rail fares by 15 cents to fund track repairs", tone: "neutral", biasTag: "Balanced" }
          ]
        },
        { kind: "static", text: " starting in July?" }
      ],
      balancedHeadline: "Narrow Majority Backs 15-Cent Rail Fare Adjustment for Repairs",
      balancedDeck: "While daily rail riders strongly oppose the fare increase, a balanced cross-section of drivers and remote workers tilts overall support near 46%.",
      skewedHeadline: "Outrage! 88% of Region Rejects Transit Fare Hike in Radio Poll",
      skewedDeck: "A voluntary call-in hotline overwhelmingly attracted frustrated daily commuters, producing a wildly unrepresentative headline.",
      retractionReasonSampling: "Voluntary-Response call-in polls suffer from strong self-selection bias\u2014only the most vocal opponents call in.",
      retractionReasonQuestion: 'Phrases like "reckless transit board" and "punish hardworking commuters" violate neutral survey standards.'
    },
    {
      id: 3,
      title: "School Start Times",
      agency: "Unified District Survey",
      editionLabel: "EDUCATION DESK \u2022 5:45 AM RUN",
      timeLimitSec: 100,
      proposedMethod: "convenience",
      proposedLabel: "Convenience Sample",
      proposedDetail: "Parents handed clipboards in one elementary drop-off lane",
      proposedIsValid: false,
      preferredMethod: "stratified",
      strata: [
        { id: "A", name: "Elementary Parents", colorHex: "#4bc0c8", colorInt: 4964552, count: 36, supportRate: 0.22 },
        { id: "B", name: "High School Families", colorHex: "#e6a945", colorInt: 15116613, count: 48, supportRate: 0.85 },
        { id: "C", name: "Teachers & Staff", colorHex: "#9d8df1", colorInt: 10325489, count: 36, supportRate: 0.56 }
      ],
      hotspotRect: { col0: 0, row0: 0, col1: 4, row1: 5, label: "Oak St. Drop-Off Lane" },
      questionSegments: [
        {
          kind: "editable",
          id: "c3_p1",
          reason: 'Presumptive opener signals an "obvious" right answer',
          options: [
            { text: "Obviously, wouldn't you support", tone: "biased", biasTag: "Presumptive" },
            { text: "Many experts say we should support", tone: "slanted", biasTag: "Authority nudge" },
            { text: "Do you favor or oppose", tone: "neutral", biasTag: "Balanced" }
          ]
        },
        { kind: "static", text: " moving high school start times to 8:30 AM " },
        {
          kind: "editable",
          id: "c3_p2",
          reason: "Mentions only emotional benefits while hiding trade-offs",
          options: [
            { text: "to rescue exhausted teens without any downsides", tone: "biased", biasTag: "One-sided claim" },
            { text: "to give teenagers more sleep each morning", tone: "slanted", biasTag: "Incomplete" },
            { text: "considering both teen sleep and bus schedule changes", tone: "neutral", biasTag: "Balanced" }
          ]
        },
        { kind: "static", text: "?" }
      ],
      balancedHeadline: "District Families Favor Later High School Bell by 58% Margin",
      balancedDeck: "Stratified polling across elementary, high school, and staff households reveals strong high-school backing tempered by elementary childcare concerns.",
      skewedHeadline: "Parents Overwhelmingly Reject Later School Start Times",
      skewedDeck: "Sampling only an elementary morning drop-off lane excluded high school families, flipping the district\u2019s true majority upside down.",
      retractionReasonSampling: "Surveying one elementary drop-off lane is a Convenience Sample that misses High School Families and Staff.",
      retractionReasonQuestion: 'The prompt used presumptive wording ("Obviously") and ignored bus/childcare trade-offs.'
    },
    {
      id: 4,
      title: "Downtown Bike Lanes",
      agency: "Civic Mobility Office",
      editionLabel: "CITY HALL DESK \u2022 6:00 AM RUN",
      timeLimitSec: 95,
      proposedMethod: "stratified",
      proposedLabel: "Stratified Random",
      proposedDetail: "Proportional random draw across Merchants, Cyclists & Drivers",
      proposedIsValid: true,
      preferredMethod: "stratified",
      strata: [
        { id: "A", name: "Downtown Merchants", colorHex: "#4bc0c8", colorInt: 4964552, count: 24, supportRate: 0.33 },
        { id: "B", name: "City Drivers", colorHex: "#e6a945", colorInt: 15116613, count: 60, supportRate: 0.45 },
        { id: "C", name: "Cyclists & Walkers", colorHex: "#9d8df1", colorInt: 10325489, count: 36, supportRate: 0.83 }
      ],
      hotspotRect: { col0: 0, row0: 0, col1: 11, row1: 9, label: "Full Stratified Frame" },
      questionSegments: [
        { kind: "static", text: "Should the city approve " },
        {
          kind: "editable",
          id: "c4_p1",
          reason: "Inflammatory wording exaggerates road impact",
          options: [
            { text: "reckless lane closures for cyclists", tone: "biased", biasTag: "Inflammatory" },
            { text: "controversial car-lane removals", tone: "slanted", biasTag: "Negative slant" },
            { text: "protected bike lanes on Main Street", tone: "neutral", biasTag: "Neutral" }
          ]
        },
        { kind: "static", text: " " },
        {
          kind: "editable",
          id: "c4_p2",
          reason: "Asserts unproven economic harm inside the question",
          options: [
            { text: "even though they will hurt local shops", tone: "biased", biasTag: "Loaded assumption" },
            { text: "despite merchant parking worries", tone: "slanted", biasTag: "One-sided" },
            { text: "replacing 18 street parking spaces with bike corridors", tone: "neutral", biasTag: "Factual" }
          ]
        },
        { kind: "static", text: "?" }
      ],
      balancedHeadline: "54% Back Protected Main Street Bike Lanes in Rigorous City Poll",
      balancedDeck: "The Civic Mobility Office\u2019s stratified random design held tight margin of error once loaded phrasing was neutralized by Institute auditors.",
      skewedHeadline: "Audit Stumble Delays Valid Mobility Poll\u2014Or Prints Slanted Prompt",
      skewedDeck: "Note: The proposed Stratified Random plan was already statistically sound, but the draft wording needed neutralization.",
      retractionReasonSampling: "Watch closely! The proposed Stratified Random plan was already unbiased\u2014simulate first to verify before flagging!",
      retractionReasonQuestion: 'Even with a great sample, loaded phrases ("reckless lane closures" / "hurt local shops") invalidate the survey results.'
    },
    {
      id: 5,
      title: "National Youth Curfew",
      agency: "National Civic Poll",
      editionLabel: "FRONT PAGE LEAD \u2022 6:15 AM FINAL",
      timeLimitSec: 100,
      proposedMethod: "voluntary",
      proposedLabel: "Voluntary Online Poll",
      proposedDetail: "Viral social-media opt-in widget promoted by night-owl forums",
      proposedIsValid: false,
      preferredMethod: "stratified",
      strata: [
        { id: "A", name: "Urban Residents", colorHex: "#4bc0c8", colorInt: 4964552, count: 48, supportRate: 0.35 },
        { id: "B", name: "Suburban Households", colorHex: "#e6a945", colorInt: 15116613, count: 48, supportRate: 0.67 },
        { id: "C", name: "Rural Communities", colorHex: "#9d8df1", colorInt: 10325489, count: 24, supportRate: 0.71 }
      ],
      hotspotRect: { col0: 0, row0: 0, col1: 4, row1: 9, label: "Online Opt-In Cluster" },
      questionSegments: [
        {
          kind: "editable",
          id: "c5_p1",
          reason: "Leading consensus claim pressures the respondent",
          options: [
            { text: "Like most responsible citizens, do you back", tone: "biased", biasTag: "Social pressure" },
            { text: "Would you generally lean toward", tone: "slanted", biasTag: "Soft nudge" },
            { text: "Do you support or oppose", tone: "neutral", biasTag: "Balanced" }
          ]
        },
        { kind: "static", text: " a " },
        {
          kind: "editable",
          id: "c5_p2",
          reason: "Loaded label frames the policy as authoritarian",
          options: [
            { text: "heavy-handed midnight youth lockdown", tone: "biased", biasTag: "Loaded label" },
            { text: "strict late-night teen restriction", tone: "slanted", biasTag: "Slanted" },
            { text: "municipal 11 PM curfew for minors under 16", tone: "neutral", biasTag: "Neutral" }
          ]
        },
        { kind: "static", text: " on weeknights?" }
      ],
      balancedHeadline: "National Poll: 55% Support 11 PM Weeknight Curfew, With Urban Split",
      balancedDeck: "Replacing a viral online opt-in poll with a national stratified random sample delivered a balanced front-page portrait of urban, suburban, and rural views.",
      skewedHeadline: "National Poll Claims 86% Oppose Youth Curfew\u2014Retracted Within Hours",
      skewedDeck: "Self-selected online respondents flooded the voluntary poll widget, embarrassing the Institute on the morning front page.",
      retractionReasonSampling: "Voluntary online opt-in polls cannot represent the nation\u2014Stratified or Simple Random sampling is required.",
      retractionReasonQuestion: 'Social-pressure phrasing ("responsible citizens") and loaded labels ("lockdown") distorted responses.'
    }
  ];

  // src/scenes/DeskScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // src/simulation/sampling.ts
  var GRID_COLS = 12;
  var GRID_ROWS = 10;
  var TOTAL_POP = GRID_COLS * GRID_ROWS;
  var SAMPLE_SIZE = 24;
  function createRng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function buildPopulationGrid(surveyCase) {
    const rng = createRng(surveyCase.id * 9187 + 1337);
    const [sA, sB, sC] = surveyCase.strata;
    const stratumSequence = [];
    for (let i = 0; i < sA.count; i++) stratumSequence.push("A");
    for (let i = 0; i < sB.count; i++) stratumSequence.push("B");
    for (let i = 0; i < sC.count; i++) stratumSequence.push("C");
    const stratumMap = { A: sA, B: sB, C: sC };
    const supportPools = { A: [], B: [], C: [] };
    ["A", "B", "C"].forEach((id) => {
      const def = stratumMap[id];
      const yesCount = Math.round(def.count * def.supportRate);
      const arr = [];
      for (let i = 0; i < def.count; i++) arr.push(i < yesCount);
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      supportPools[id] = arr;
    });
    const poolIdx = { A: 0, B: 0, C: 0 };
    const dots = new Array(TOTAL_POP);
    let seqIdx = 0;
    for (let col = 0; col < GRID_COLS; col++) {
      for (let row = 0; row < GRID_ROWS; row++) {
        const index = row * GRID_COLS + col;
        const stratumId = stratumSequence[seqIdx++] ?? "C";
        const def = stratumMap[stratumId];
        const supports = supportPools[stratumId][poolIdx[stratumId]++] ?? false;
        const hr = surveyCase.hotspotRect;
        const inHotspot = col >= hr.col0 && col <= hr.col1 && row >= hr.row0 && row <= hr.row1;
        let vocalWeight = 1;
        if (surveyCase.proposedMethod === "voluntary") {
          if (stratumId === "A" && !supports) {
            vocalWeight = 16;
          } else if (!supports) {
            vocalWeight = 6;
          } else {
            vocalWeight = 0.6;
          }
        } else if (inHotspot) {
          vocalWeight = 10;
        }
        dots[index] = {
          index,
          col,
          row,
          stratumId,
          colorInt: def.colorInt,
          supports,
          inHotspot,
          vocalWeight
        };
      }
    }
    const totalYes = dots.filter((d) => d.supports).length;
    const trueSupportPct = Math.round(totalYes / TOTAL_POP * 100);
    return { dots, trueSupportPct };
  }
  function sampleWithoutReplacement(items, count, rng) {
    const copy = items.slice();
    const n = Math.min(count, copy.length);
    for (let i = 0; i < n; i++) {
      const j = i + Math.floor(rng() * (copy.length - i));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, n);
  }
  function weightedSampleWithoutReplacement(dots, count, rng) {
    const pool = dots.slice();
    const picked = [];
    for (let k = 0; k < count && pool.length > 0; k++) {
      let totalW = 0;
      for (const d of pool) totalW += d.vocalWeight;
      let r = rng() * totalW;
      let chosenIdx = pool.length - 1;
      for (let i = 0; i < pool.length; i++) {
        r -= pool[i].vocalWeight;
        if (r <= 0) {
          chosenIdx = i;
          break;
        }
      }
      picked.push(pool[chosenIdx]);
      pool.splice(chosenIdx, 1);
    }
    return picked;
  }
  function runSampleDraw(dots, trueSupportPct, method, rng) {
    let selected = [];
    let label = "Simple Random";
    if (method === "simple_random") {
      label = "Simple Random";
      selected = sampleWithoutReplacement(dots, SAMPLE_SIZE, rng);
    } else if (method === "stratified") {
      label = "Stratified";
      const byStratum = { A: [], B: [], C: [] };
      for (const d of dots) byStratum[d.stratumId].push(d);
      const nA = Math.round(byStratum.A.length / TOTAL_POP * SAMPLE_SIZE);
      const nB = Math.round(byStratum.B.length / TOTAL_POP * SAMPLE_SIZE);
      const nC = SAMPLE_SIZE - nA - nB;
      selected = [
        ...sampleWithoutReplacement(byStratum.A, nA, rng),
        ...sampleWithoutReplacement(byStratum.B, nB, rng),
        ...sampleWithoutReplacement(byStratum.C, nC, rng)
      ];
    } else if (method === "convenience") {
      label = "Convenience";
      const hotspotDots = dots.filter((d) => d.inHotspot);
      selected = sampleWithoutReplacement(hotspotDots, SAMPLE_SIZE, rng);
    } else {
      label = "Voluntary Poll";
      selected = weightedSampleWithoutReplacement(dots, SAMPLE_SIZE, rng);
    }
    selected.sort((a, b) => a.col - b.col || a.row - b.row);
    const yesCount = selected.filter((d) => d.supports).length;
    const sampleSupportPct = Math.round(yesCount / selected.length * 100);
    const errorPct = sampleSupportPct - trueSupportPct;
    const stratumCounts = { A: 0, B: 0, C: 0 };
    for (const d of selected) stratumCounts[d.stratumId]++;
    return {
      method,
      label,
      selectedIndices: selected.map((d) => d.index),
      sampleSize: selected.length,
      sampleSupportPct,
      trueSupportPct,
      errorPct,
      absErrorPct: Math.abs(errorPct),
      stratumCounts
    };
  }

  // src/scenes/DeskScene.ts
  var DeskScene = class extends import_phaser.default.Scene {
    bgImage;
    gridGraphics;
    overlayGraphics;
    stampSprite;
    zoneLabel;
    dots = [];
    dotStates = [];
    activeCase = null;
    activeMethod = null;
    gridRect = { x: 40, y: 160, width: 520, height: 320 };
    demoMode = true;
    demoTimer = 0;
    animElapsed = 0;
    onDotTickCb;
    onDrawCompleteCb;
    pendingComplete = false;
    maxRevealDelay = 0;
    revealTickCount = 0;
    constructor() {
      super({ key: "DeskScene" });
    }
    setCallbacks(onDotTick, onDrawComplete) {
      this.onDotTickCb = onDotTick;
      this.onDrawCompleteCb = onDrawComplete;
    }
    preload() {
      this.load.image("desk_bg", "assets/backgrounds/desk_bg.png");
      this.load.image("stamp_approved", "assets/sprites/stamp_approved.png");
    }
    create() {
      this.bgImage = this.add.image(0, 0, "desk_bg").setOrigin(0.5, 0.5).setDepth(0);
      this.gridGraphics = this.add.graphics().setDepth(5);
      this.overlayGraphics = this.add.graphics().setDepth(6);
      this.zoneLabel = this.add.text(0, 0, "", {
        fontFamily: "SpaceMono, monospace",
        fontSize: "11px",
        color: "#ffd085",
        backgroundColor: "rgba(15, 23, 38, 0.85)",
        padding: { x: 6, y: 3 }
      }).setDepth(8).setVisible(false);
      this.stampSprite = this.add.image(0, 0, "stamp_approved").setDepth(20).setAlpha(0).setScale(0.55);
      this.handleResize(this.scale.width, this.scale.height);
      this.scale.on("resize", this.onScaleResize, this);
      this.events.once(import_phaser.default.Scenes.Events.SHUTDOWN, () => {
        this.scale.off("resize", this.onScaleResize, this);
      });
    }
    onScaleResize(gameSize) {
      this.handleResize(gameSize.width, gameSize.height);
    }
    handleResize(w, h) {
      if (!this.bgImage) return;
      this.bgImage.setPosition(w * 0.5, h * 0.5);
      const scaleX = w / this.bgImage.width;
      const scaleY = h / this.bgImage.height;
      this.bgImage.setScale(Math.max(scaleX, scaleY));
      this.syncGridRectFromDom();
    }
    syncGridRectFromDom() {
      const slot = document.getElementById("grid-stage-slot");
      if (slot && !this.demoMode) {
        const rect = slot.getBoundingClientRect();
        if (rect.width > 40 && rect.height > 40) {
          this.gridRect = {
            x: rect.left,
            y: rect.top,
            width: rect.width,
            height: rect.height
          };
          return;
        }
      }
      const w = this.scale.width;
      const h = this.scale.height;
      const gw = Math.min(w * 0.72, 760);
      const gh = Math.min(h * 0.62, 420);
      this.gridRect = {
        x: (w - gw) * 0.5,
        y: (h - gh) * 0.5,
        width: gw,
        height: gh
      };
    }
    setDemoMode(enabled) {
      this.demoMode = enabled;
      this.syncGridRectFromDom();
      if (enabled && this.zoneLabel) {
        this.zoneLabel.setVisible(false);
      }
    }
    loadPopulation(surveyCase, dots) {
      this.activeCase = surveyCase;
      this.dots = dots;
      this.activeMethod = null;
      this.pendingComplete = false;
      this.dotStates = dots.map((d) => ({
        scale: 0.75,
        targetScale: 1,
        selected: false,
        revealDelay: 0,
        revealed: false,
        pulsePhase: (d.col * 0.45 + d.row * 0.35) % (Math.PI * 2)
      }));
      if (this.zoneLabel) this.zoneLabel.setVisible(false);
      this.syncGridRectFromDom();
    }
    animateDraw(draw) {
      this.activeMethod = draw.method;
      this.animElapsed = 0;
      this.revealTickCount = 0;
      this.pendingComplete = true;
      const selectedOrder = /* @__PURE__ */ new Map();
      draw.selectedIndices.forEach((dotIdx, order) => selectedOrder.set(dotIdx, order));
      const staggerSec = 0.024;
      this.maxRevealDelay = draw.selectedIndices.length * staggerSec + 0.08;
      for (let i = 0; i < this.dotStates.length; i++) {
        const order = selectedOrder.get(i);
        const st = this.dotStates[i];
        if (order !== void 0) {
          st.selected = true;
          st.revealed = false;
          st.revealDelay = order * staggerSec;
          st.targetScale = 1.32;
        } else {
          st.selected = false;
          st.revealed = false;
          st.revealDelay = 0;
          st.targetScale = 0.78;
        }
      }
    }
    playStampEffect() {
      if (!this.stampSprite) return;
      const cx = this.gridRect.x + this.gridRect.width * 0.5;
      const cy = this.gridRect.y + this.gridRect.height * 0.5;
      this.stampSprite.setPosition(cx, cy - 30).setAlpha(0.95).setScale(0.75).setAngle(-12);
      this.tweens.killTweensOf(this.stampSprite);
      this.tweens.add({
        targets: this.stampSprite,
        y: cy,
        scale: 0.48,
        duration: 140,
        ease: "Cubic.easeIn",
        onComplete: () => {
          this.tweens.add({
            targets: this.stampSprite,
            alpha: 0,
            duration: 420,
            delay: 180,
            ease: "Sine.easeOut"
          });
        }
      });
    }
    update(_time, deltaMs) {
      const dt = Math.min(deltaMs / 1e3, 0.05);
      this.syncGridRectFromDom();
      if (this.demoMode && this.dots.length > 0) {
        this.demoTimer += dt;
        if (this.demoTimer > 2.6) {
          this.demoTimer = 0;
          for (let i = 0; i < this.dotStates.length; i++) {
            const pick = Math.random() < 0.2;
            this.dotStates[i].selected = pick;
            this.dotStates[i].revealed = pick;
            this.dotStates[i].targetScale = pick ? 1.25 : 0.85;
          }
        }
      }
      if (this.pendingComplete) {
        this.animElapsed += dt;
        for (let i = 0; i < this.dotStates.length; i++) {
          const st = this.dotStates[i];
          if (st.selected && !st.revealed && this.animElapsed >= st.revealDelay) {
            st.revealed = true;
            st.scale = 1.65;
            this.revealTickCount++;
            if (this.revealTickCount % 2 === 1) {
              this.onDotTickCb?.(this.revealTickCount);
            }
          }
        }
        if (this.animElapsed >= this.maxRevealDelay) {
          this.pendingComplete = false;
          this.onDrawCompleteCb?.();
        }
      }
      this.drawPopulationGrid(dt);
    }
    drawPopulationGrid(dt) {
      if (!this.gridGraphics || !this.overlayGraphics || this.dots.length === 0) return;
      const g = this.gridGraphics;
      const og = this.overlayGraphics;
      g.clear();
      og.clear();
      const padX = 14;
      const padY = 12;
      const availW = Math.max(80, this.gridRect.width - padX * 2);
      const availH = Math.max(60, this.gridRect.height - padY * 2);
      const cellW = availW / GRID_COLS;
      const cellH = availH / GRID_ROWS;
      const baseRadius = Math.max(3.5, Math.min(cellW, cellH) * 0.34);
      g.lineStyle(1, 9414856, this.demoMode ? 0.08 : 0.12);
      for (let c = 0; c <= GRID_COLS; c++) {
        const x = this.gridRect.x + padX + c * cellW;
        g.lineBetween(x, this.gridRect.y + padY, x, this.gridRect.y + padY + availH);
      }
      for (let r = 0; r <= GRID_ROWS; r++) {
        const y = this.gridRect.y + padY + r * cellH;
        g.lineBetween(this.gridRect.x + padX, y, this.gridRect.x + padX + availW, y);
      }
      if (!this.demoMode && this.activeCase && this.activeMethod) {
        if (this.activeMethod === "convenience") {
          const hr = this.activeCase.hotspotRect;
          const rx = this.gridRect.x + padX + hr.col0 * cellW - 2;
          const ry = this.gridRect.y + padY + hr.row0 * cellH - 2;
          const rw = (hr.col1 - hr.col0 + 1) * cellW + 4;
          const rh = (hr.row1 - hr.row0 + 1) * cellH + 4;
          og.fillStyle(15113525, 0.14);
          og.fillRoundedRect(rx, ry, rw, rh, 6);
          og.lineStyle(2, 15113525, 0.85);
          og.strokeRoundedRect(rx, ry, rw, rh, 6);
          this.zoneLabel?.setText(hr.label).setPosition(rx + 4, Math.max(this.gridRect.y - 2, ry - 14)).setVisible(true);
        } else if (this.activeMethod === "stratified") {
          const [sA, sB] = this.activeCase.strata;
          const colAEnd = sA.count / GRID_ROWS;
          const colBEnd = (sA.count + sB.count) / GRID_ROWS;
          og.lineStyle(2, 7990210, 0.72);
          const x1 = this.gridRect.x + padX + colAEnd * cellW;
          const x2 = this.gridRect.x + padX + colBEnd * cellW;
          og.lineBetween(x1, this.gridRect.y + padY - 2, x1, this.gridRect.y + padY + availH + 2);
          og.lineBetween(x2, this.gridRect.y + padY - 2, x2, this.gridRect.y + padY + availH + 2);
          this.zoneLabel?.setText("Proportional Stratum Bands").setPosition(this.gridRect.x + padX + 4, this.gridRect.y - 2).setVisible(true);
        } else if (this.activeMethod === "voluntary") {
          this.zoneLabel?.setText("Self-Selected Vocal Respondents").setPosition(this.gridRect.x + padX + 4, this.gridRect.y - 2).setVisible(true);
        } else {
          this.zoneLabel?.setText("Uniform Random Draw (Every Dot Equal Chance)").setPosition(this.gridRect.x + padX + 4, this.gridRect.y - 2).setVisible(true);
        }
      } else {
        this.zoneLabel?.setVisible(false);
      }
      const hasActiveDraw = this.activeMethod !== null || this.demoMode;
      for (let i = 0; i < this.dots.length; i++) {
        const d = this.dots[i];
        const st = this.dotStates[i];
        st.pulsePhase += dt * 2.4;
        st.scale += (st.targetScale - st.scale) * Math.min(1, dt * 12);
        const cx = this.gridRect.x + padX + (d.col + 0.5) * cellW;
        const cy = this.gridRect.y + padY + (d.row + 0.5) * cellH;
        const breath = 1 + Math.sin(st.pulsePhase) * 0.04;
        const r = baseRadius * st.scale * breath;
        const isSelectedNow = st.selected && st.revealed;
        const alpha = this.demoMode ? isSelectedNow ? 0.9 : 0.32 : hasActiveDraw ? isSelectedNow ? 1 : 0.34 : 0.88;
        if (isSelectedNow) {
          const ringColor = d.supports ? 6219445 : 16743034;
          og.lineStyle(2.2, ringColor, 0.95);
          og.strokeCircle(cx, cy, r + 3.2);
          if (this.activeMethod === "voluntary" && d.vocalWeight >= 6) {
            og.lineStyle(1, 16752451, 0.55);
            og.strokeCircle(cx, cy, r + 6.2);
          }
        }
        g.fillStyle(d.colorInt, alpha);
        g.fillCircle(cx, cy, r);
        if (!this.demoMode) {
          if (d.supports) {
            g.fillStyle(16052198, isSelectedNow ? 0.95 : 0.45);
            g.fillCircle(cx, cy, Math.max(1.5, r * 0.34));
          } else {
            g.fillStyle(988966, isSelectedNow ? 0.82 : 0.45);
            g.fillCircle(cx, cy, Math.max(1.5, r * 0.34));
          }
        }
      }
    }
  };

  // src/ui/EvidenceDeskUI.ts
  var EvidenceDeskUI = class {
    cb;
    activeEditorId = null;
    currentCase = null;
    currentSelections = {};
    // Cached DOM references
    titleOverlay = document.getElementById("title-overlay");
    hudBar = document.getElementById("hud-bar");
    deskWorkspace = document.getElementById("desk-workspace");
    newspaperModal = document.getElementById("newspaper-modal");
    summaryModal = document.getElementById("summary-modal");
    hudCaseLabel = document.getElementById("hud-case-label");
    hudProbation = document.getElementById("hud-probation");
    hudRepFill = document.getElementById("hud-rep-fill");
    hudRepVal = document.getElementById("hud-rep-val");
    hudTimer = document.getElementById("hud-timer");
    hudScore = document.getElementById("hud-score");
    btnMute = document.getElementById("btn-mute");
    caseTitle = document.getElementById("case-title");
    caseAgency = document.getElementById("case-agency");
    caseProposedBadge = document.getElementById("case-proposed-badge");
    gridLegend = document.getElementById("grid-legend");
    truePopPill = document.getElementById("true-pop-pill");
    btnSimProposed = document.getElementById("btn-sim-proposed");
    lblSimProposed = document.getElementById("lbl-sim-proposed");
    btnSimRandom = document.getElementById("btn-sim-random");
    btnSimStratified = document.getElementById("btn-sim-stratified");
    readoutSample = document.getElementById("readout-sample");
    readoutTrue = document.getElementById("readout-true");
    readoutError = document.getElementById("readout-error");
    drawHistory = document.getElementById("draw-history");
    onboardingBar = document.getElementById("onboarding-bar");
    ob1 = document.getElementById("ob-1");
    ob2 = document.getElementById("ob-2");
    ob3 = document.getElementById("ob-3");
    verdictStatus = document.getElementById("verdict-status");
    verdictBtns = Array.from(document.querySelectorAll(".verdict-btn"));
    questionStatus = document.getElementById("question-status");
    biasCountLabel = document.getElementById("bias-count-label");
    questionText = document.getElementById("question-text");
    phraseEditor = document.getElementById("phrase-editor");
    phraseEditorReason = document.getElementById("phrase-editor-reason");
    phraseOptions = document.getElementById("phrase-options");
    neutralityFill = document.getElementById("neutrality-fill");
    neutralityVal = document.getElementById("neutrality-val");
    probationPanel = document.getElementById("probation-panel");
    btnCertifyOversight = document.getElementById("btn-certify-oversight");
    submitHint = document.getElementById("submit-hint");
    btnSubmitAudit = document.getElementById("btn-submit-audit");
    constructor(cb) {
      this.cb = cb;
      this.bindEvents();
    }
    bindEvents() {
      document.getElementById("btn-start-game")?.addEventListener("click", () => {
        this.cb.onStartGame();
      });
      this.btnMute.addEventListener("click", () => {
        const muted = this.cb.onToggleMute();
        this.setMuteLabel(muted);
      });
      this.btnSimProposed.addEventListener("click", () => {
        if (this.currentCase) this.cb.onRunSim(this.currentCase.proposedMethod);
      });
      this.btnSimRandom.addEventListener("click", () => {
        this.cb.onRunSim("simple_random");
      });
      this.btnSimStratified.addEventListener("click", () => {
        this.cb.onRunSim("stratified");
      });
      for (const btn of this.verdictBtns) {
        btn.addEventListener("click", () => {
          const v = btn.dataset.verdict;
          this.cb.onSelectVerdict(v);
        });
      }
      document.getElementById("btn-close-editor")?.addEventListener("click", () => {
        this.activeEditorId = null;
        this.phraseEditor.classList.add("hidden");
        this.renderQuestion();
      });
      this.btnCertifyOversight.addEventListener("click", () => {
        this.cb.onCertifyOversight();
      });
      this.btnSubmitAudit.addEventListener("click", () => {
        this.cb.onSubmitAudit();
      });
      document.getElementById("btn-next-case")?.addEventListener("click", () => {
        this.cb.onNextCase();
      });
      document.getElementById("btn-restart-game")?.addEventListener("click", () => {
        this.cb.onRestartGame();
      });
    }
    setMuteLabel(muted) {
      this.btnMute.textContent = muted ? "MUTED" : "SFX ON";
    }
    showTitle() {
      this.titleOverlay.classList.remove("hidden");
      this.hudBar.classList.add("hidden");
      this.deskWorkspace.classList.add("hidden");
      this.newspaperModal.classList.add("hidden");
      this.summaryModal.classList.add("hidden");
    }
    showDesk() {
      this.titleOverlay.classList.add("hidden");
      this.hudBar.classList.remove("hidden");
      this.deskWorkspace.classList.remove("hidden");
      this.newspaperModal.classList.add("hidden");
      this.summaryModal.classList.add("hidden");
    }
    renderCase(surveyCase, caseIndex, totalCases, trueSupportPct, selections) {
      this.currentCase = surveyCase;
      this.currentSelections = selections;
      this.activeEditorId = null;
      this.phraseEditor.classList.add("hidden");
      this.hudCaseLabel.textContent = `CASE ${caseIndex + 1} OF ${totalCases}`;
      this.caseTitle.textContent = surveyCase.title;
      this.caseAgency.textContent = `${surveyCase.agency} \u2022 ${surveyCase.proposedDetail}`;
      this.caseProposedBadge.textContent = `Proposed: ${surveyCase.proposedLabel}`;
      this.lblSimProposed.textContent = surveyCase.proposedLabel;
      this.truePopPill.textContent = `True Pop Support: ${trueSupportPct}%`;
      this.gridLegend.innerHTML = "";
      for (const s of surveyCase.strata) {
        const pct = Math.round(s.count / 120 * 100);
        const span = document.createElement("span");
        span.className = "legend-item";
        span.innerHTML = `<i class="legend-dot" style="background:${s.colorHex}"></i>${s.name} (${pct}%)`;
        this.gridLegend.appendChild(span);
      }
      this.readoutSample.textContent = "\u2014";
      this.readoutSample.className = "readout-num";
      this.readoutTrue.textContent = `${trueSupportPct}%`;
      this.readoutTrue.className = "readout-num";
      this.readoutError.textContent = "\u2014";
      this.readoutError.className = "readout-num";
      this.drawHistory.innerHTML = "<span>Run a sampling draw above to expose bias on the 120-dot grid (white center = Yes, dark = No).</span>";
      this.btnSimProposed.classList.remove("active-sim");
      this.btnSimRandom.classList.remove("active-sim");
      this.btnSimStratified.classList.remove("active-sim");
      if (caseIndex === 0) {
        this.onboardingBar.classList.remove("hidden");
      } else {
        this.onboardingBar.classList.add("hidden");
      }
      this.updateVerdictSelection(null);
      this.renderQuestion();
    }
    updateHud(reputation, probation, score, timeSec) {
      this.hudRepVal.textContent = `${reputation}%`;
      this.hudRepFill.style.width = `${Math.max(0, Math.min(100, reputation))}%`;
      this.hudRepFill.style.background = reputation >= 65 ? "#22a87b" : reputation >= 50 ? "#e69d35" : "#d94b4b";
      if (probation) {
        this.hudProbation.classList.remove("hidden");
      } else {
        this.hudProbation.classList.add("hidden");
      }
      this.hudScore.textContent = String(score);
      const clamped = Math.max(0, Math.ceil(timeSec));
      const mins = Math.floor(clamped / 60);
      const secs = clamped % 60;
      this.hudTimer.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
      if (clamped <= 20) {
        this.hudTimer.classList.add("urgent");
      } else {
        this.hudTimer.classList.remove("urgent");
      }
    }
    updateDrawReadout(draw, history) {
      this.btnSimProposed.classList.toggle(
        "active-sim",
        this.currentCase !== null && draw.method === this.currentCase.proposedMethod
      );
      this.btnSimRandom.classList.toggle("active-sim", draw.method === "simple_random");
      this.btnSimStratified.classList.toggle("active-sim", draw.method === "stratified");
      this.readoutSample.textContent = `${draw.sampleSupportPct}%`;
      this.readoutTrue.textContent = `${draw.trueSupportPct}%`;
      const sign = draw.errorPct > 0 ? "+" : "";
      const errText = `${sign}${draw.errorPct}%`;
      this.readoutError.textContent = draw.absErrorPct >= 14 ? `${errText} SKEW` : draw.absErrorPct <= 7 ? `${errText} LOW` : errText;
      this.readoutError.className = draw.absErrorPct >= 14 ? "readout-num bad" : draw.absErrorPct <= 7 ? "readout-num good" : "readout-num warn";
      this.drawHistory.innerHTML = "<span>Recent:</span>";
      const recent = history.slice(-4);
      for (const h of recent) {
        const chip = document.createElement("span");
        const s = h.errorPct > 0 ? "+" : "";
        chip.className = `hist-chip ${h.absErrorPct >= 14 ? "skew" : "ok"}`;
        chip.textContent = `${h.label} ${s}${h.errorPct}%`;
        this.drawHistory.appendChild(chip);
      }
    }
    updateVerdictSelection(verdict) {
      for (const btn of this.verdictBtns) {
        btn.classList.toggle("selected", btn.dataset.verdict === verdict);
      }
      if (!verdict) {
        this.verdictStatus.textContent = "Select a ruling";
      } else if (verdict === "approve") {
        this.verdictStatus.textContent = "Ruling: Approve Proposed";
      } else if (verdict === "switch_random") {
        this.verdictStatus.textContent = "Ruling: Switch to Simple Random";
      } else {
        this.verdictStatus.textContent = "Ruling: Switch to Stratified";
      }
    }
    updatePhraseSelections(selections, neutralityPct) {
      this.currentSelections = selections;
      this.renderQuestion();
      this.updateNeutralityBar(neutralityPct);
    }
    renderQuestion() {
      if (!this.currentCase) return;
      this.questionText.innerHTML = "";
      let biasedRemaining = 0;
      for (const seg of this.currentCase.questionSegments) {
        if (seg.kind === "static") {
          this.questionText.appendChild(document.createTextNode(seg.text ?? ""));
        } else if (seg.id && seg.options) {
          const chosenIdx = this.currentSelections[seg.id] ?? 0;
          const opt = seg.options[chosenIdx] ?? seg.options[0];
          if (opt.tone !== "neutral") biasedRemaining++;
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `phrase-chip ${opt.tone} ${this.activeEditorId === seg.id ? "editing" : ""}`;
          btn.textContent = opt.text;
          btn.addEventListener("click", () => {
            this.openPhraseEditor(seg.id);
          });
          this.questionText.appendChild(btn);
        }
      }
      if (biasedRemaining === 0) {
        this.biasCountLabel.textContent = "All phrases neutral!";
        this.questionStatus.textContent = "Balanced & ready";
      } else {
        this.biasCountLabel.textContent = `${biasedRemaining} biased phrase${biasedRemaining > 1 ? "s" : ""} left`;
        this.questionStatus.textContent = "Tap highlighted phrases to rewrite";
      }
    }
    openPhraseEditor(segmentId) {
      if (!this.currentCase) return;
      const seg = this.currentCase.questionSegments.find((s) => s.id === segmentId);
      if (!seg || !seg.options) return;
      this.activeEditorId = segmentId;
      this.phraseEditorReason.textContent = `Audit Note: ${seg.reason ?? "Choose the most neutral wording"}`;
      this.phraseOptions.innerHTML = "";
      const currentIdx = this.currentSelections[segmentId] ?? 0;
      seg.options.forEach((opt, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `phrase-opt-btn ${idx === currentIdx ? "active-opt" : ""}`;
        const tagBg = opt.tone === "neutral" ? "#d8f5ea" : opt.tone === "slanted" ? "#fef0d5" : "#fde2e2";
        const tagColor = opt.tone === "neutral" ? "#0e523a" : opt.tone === "slanted" ? "#7c4a08" : "#8f1d1d";
        btn.innerHTML = `<span>"${opt.text}"</span><span class="opt-tag" style="background:${tagBg};color:${tagColor}">${opt.biasTag}</span>`;
        btn.addEventListener("click", () => {
          this.cb.onSelectPhraseOption(segmentId, idx);
          this.activeEditorId = null;
          this.phraseEditor.classList.add("hidden");
        });
        this.phraseOptions.appendChild(btn);
      });
      this.phraseEditor.classList.remove("hidden");
      this.renderQuestion();
    }
    updateNeutralityBar(pct) {
      this.neutralityVal.textContent = `${pct}%`;
      this.neutralityFill.style.width = `${pct}%`;
      this.neutralityFill.style.background = pct >= 95 ? "#1f936b" : pct >= 60 ? "#d98d26" : "#d94b4b";
    }
    updateActionGates(opts) {
      this.ob1.classList.toggle("done", opts.drawsRun > 0);
      this.ob2.classList.toggle("done", opts.hasVerdict);
      this.ob3.classList.toggle("done", opts.neutralityPct >= 100);
      if (opts.probation) {
        this.probationPanel.classList.remove("hidden");
        this.btnCertifyOversight.disabled = !opts.oversightEligible || opts.oversightCertified;
        this.btnCertifyOversight.textContent = opts.oversightCertified ? "Certified \u2713" : "Certify Log";
      } else {
        this.probationPanel.classList.add("hidden");
      }
      const canSubmit = opts.hasVerdict && (!opts.probation || opts.oversightCertified);
      this.btnSubmitAudit.disabled = !canSubmit;
      if (!opts.hasVerdict) {
        this.submitHint.textContent = "Select a sampling verdict to submit.";
      } else if (opts.probation && !opts.oversightCertified) {
        this.submitHint.textContent = "Probation: certify oversight log first.";
      } else if (opts.neutralityPct < 100) {
        this.submitHint.textContent = "Warning: loaded wording remains! Ready to submit.";
      } else {
        this.submitHint.textContent = "Audit ready for morning press run.";
      }
    }
    showHeadlineModal(outcome, isLastCase, reputation) {
      document.getElementById("ledger-edition").textContent = outcome.passed ? "MORNING EDITION \u2022 VERIFIED POLL" : "MORNING EDITION \u2022 CORRECTION DESK";
      document.getElementById("ledger-case-num").textContent = `CASE #${outcome.caseId}`;
      const stamp = document.getElementById("ledger-stamp");
      stamp.textContent = outcome.passed ? "METHODOLOGY VERIFIED" : "RETRACTION ISSUED";
      stamp.className = `stamp-banner ${outcome.passed ? "verified" : "retraction"}`;
      document.getElementById("ledger-headline").textContent = outcome.headline;
      document.getElementById("ledger-deck").textContent = outcome.deck;
      const repSign = outcome.reputationDelta >= 0 ? "+" : "";
      const bd = document.getElementById("ledger-breakdown");
      bd.innerHTML = `
      <div class="bd-row"><span>Sampling Verdict:</span><strong>${outcome.samplingCorrect ? "PASS \u2713" : "FAILED \u2717"}</strong></div>
      <div class="bd-row"><span>Question Neutrality:</span><strong>${outcome.questionNeutral ? "NEUTRAL \u2713" : "BIASED \u2717"}</strong></div>
      <div class="bd-row"><span>Audit Score Earned:</span><strong>+${outcome.scoreEarned} pts</strong></div>
      <div class="bd-row"><span>Institute Reputation:</span><strong>${repSign}${outcome.reputationDelta}% (Now ${reputation}%)</strong></div>
      <div class="bd-note">${outcome.diagnostic}</div>
    `;
      const nextBtn = document.getElementById("btn-next-case");
      if (reputation <= 0) {
        nextBtn.textContent = "View Final Inquiry";
      } else if (isLastCase) {
        nextBtn.textContent = "View Shift Report";
      } else {
        nextBtn.textContent = "Next Audit Case";
      }
      this.newspaperModal.classList.remove("hidden");
    }
    showSummaryModal(opts) {
      this.newspaperModal.classList.add("hidden");
      const stamp = document.getElementById("summary-stamp");
      const headline = document.getElementById("summary-headline");
      const deck = document.getElementById("summary-deck");
      const tag = document.getElementById("summary-status-tag");
      if (opts.shuttered) {
        tag.textContent = "INSTITUTE SHUTTERED";
        stamp.textContent = "CHARTER REVOKED";
        stamp.className = "stamp-banner retraction";
        headline.textContent = "National Civic Polling Institute Suspended After Retractions";
        deck.textContent = "Repeated biased polls eroded public confidence to zero. Review your methodology notes and launch a fresh audit shift.";
      } else if (opts.casesPassed >= 4) {
        tag.textContent = "DISTINGUISHED SHIFT";
        stamp.textContent = "CHIEF METHODOLOGIST";
        stamp.className = "stamp-banner verified";
        headline.textContent = "Civic Ledger Praises Polling Institute\u2019s Gold-Standard Accuracy";
        deck.textContent = "Your sharp eye caught convenience clusters, voluntary call-in bias, and leading wording before the morning presses rolled.";
      } else {
        tag.textContent = "SHIFT COMPLETE";
        stamp.textContent = "AUDIT REVIEWED";
        stamp.className = "stamp-banner verified";
        headline.textContent = "Institute Completes Morning Press Cycle Under Scrutiny";
        deck.textContent = "Several accurate reports made print, though a few methodology slips triggered corrections. Run another shift to aim for 5/5!";
      }
      const bd = document.getElementById("summary-breakdown");
      const rows = opts.outcomes.map(
        (o) => `<div class="bd-row"><span>Case ${o.caseId}: ${o.title}</span><strong>${o.passed ? "VERIFIED \u2713" : "RETRACTED \u2717"}</strong></div>`
      ).join("");
      bd.innerHTML = `
      <div class="bd-row"><span>Total Audit Score:</span><strong>${opts.score} pts</strong></div>
      <div class="bd-row"><span>Cases Verified:</span><strong>${opts.casesPassed} / ${opts.totalCases}</strong></div>
      <div class="bd-row"><span>Final Reputation:</span><strong>${opts.reputation}%</strong></div>
      <div class="bd-note">${rows}</div>
    `;
      this.summaryModal.classList.remove("hidden");
    }
  };

  // src/main.ts
  var SurveyBiasAuditorGame = class {
    phaserGame;
    deskScene;
    sfx;
    ui;
    screen = "title";
    paused = false;
    score = 0;
    reputation = 75;
    probation = false;
    caseIndex = 0;
    timeRemaining = 100;
    lastTickWholeSec = 100;
    currentDots = [];
    currentTruePct = 50;
    drawHistory = [];
    selectedVerdict = null;
    phraseSelections = {};
    oversightCertified = false;
    outcomes = [];
    simRng = createRng(2026);
    lastFrameMs = performance.now();
    constructor() {
      this.sfx = new SfxManager();
      this.deskScene = new DeskScene();
      this.deskScene.setCallbacks(
        (step) => this.sfx.playDotTick(step),
        () => this.sfx.playDrawComplete()
      );
      this.ui = new EvidenceDeskUI({
        onStartGame: () => this.startGame(),
        onRunSim: (method) => this.runSimulation(method),
        onSelectVerdict: (verdict) => this.selectVerdict(verdict),
        onSelectPhraseOption: (segId, idx) => this.selectPhraseOption(segId, idx),
        onCertifyOversight: () => this.certifyOversight(),
        onSubmitAudit: () => this.submitAudit(false),
        onNextCase: () => this.advanceAfterHeadline(),
        onRestartGame: () => this.startGame(),
        onToggleMute: () => this.sfx.toggleMute()
      });
      this.phaserGame = new import_phaser2.default.Game({
        type: import_phaser2.default.AUTO,
        parent: "game-canvas-host",
        width: window.innerWidth,
        height: window.innerHeight,
        backgroundColor: "#0f1726",
        scale: {
          mode: import_phaser2.default.Scale.RESIZE,
          autoCenter: import_phaser2.default.Scale.NO_CENTER
        },
        render: {
          mipmapFilter: "LINEAR_MIPMAP_LINEAR",
          antialias: true
        },
        scene: [this.deskScene]
      });
      this.ui.setMuteLabel(this.sfx.isMuted());
      this.phaserGame.events.once(import_phaser2.default.Core.Events.READY, () => {
        const firstCase = SURVEY_CASES[0];
        const { dots } = buildPopulationGrid(firstCase);
        this.deskScene.loadPopulation(firstCase, dots);
        this.deskScene.setDemoMode(true);
      });
      this.bindGlobalShortcuts();
      this.registerWindowHandle();
      this.startTimerLoop();
    }
    bindGlobalShortcuts() {
      window.addEventListener("keydown", (e) => {
        if (e.key === "m" || e.key === "M") {
          const muted = this.sfx.toggleMute();
          this.ui.setMuteLabel(muted);
          return;
        }
        if (this.screen === "title" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.startGame();
          return;
        }
        if (this.screen === "playing") {
          const c = SURVEY_CASES[this.caseIndex];
          if (e.key === "1") this.runSimulation(c.proposedMethod);
          else if (e.key === "2") this.runSimulation("simple_random");
          else if (e.key === "3") this.runSimulation("stratified");
        } else if (this.screen === "headline" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.advanceAfterHeadline();
        } else if (this.screen === "gameover" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.startGame();
        }
      });
      window.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
      });
    }
    startTimerLoop() {
      const tick = (now) => {
        const dt = Math.min((now - this.lastFrameMs) / 1e3, 0.1);
        this.lastFrameMs = now;
        if (this.screen === "playing" && !this.paused) {
          this.stepSimulation(dt);
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    stepSimulation(dtSec) {
      if (this.screen !== "playing") return;
      this.timeRemaining = Math.max(0, this.timeRemaining - dtSec);
      const whole = Math.ceil(this.timeRemaining);
      if (whole !== this.lastTickWholeSec) {
        this.lastTickWholeSec = whole;
        if (whole <= 15 && whole > 0) {
          this.sfx.playTimerTick();
        }
      }
      this.ui.updateHud(this.reputation, this.probation, this.score, this.timeRemaining);
      if (this.timeRemaining <= 0) {
        this.submitAudit(true);
      }
    }
    startGame() {
      this.sfx.unlockAndStartBgm();
      this.sfx.playStamp();
      this.score = 0;
      this.reputation = 75;
      this.probation = false;
      this.caseIndex = 0;
      this.outcomes = [];
      this.screen = "playing";
      this.paused = false;
      this.ui.showDesk();
      this.deskScene.setDemoMode(false);
      this.loadCase(0);
    }
    loadCase(index) {
      this.caseIndex = index;
      const surveyCase = SURVEY_CASES[index];
      const { dots, trueSupportPct } = buildPopulationGrid(surveyCase);
      this.currentDots = dots;
      this.currentTruePct = trueSupportPct;
      this.drawHistory = [];
      this.selectedVerdict = null;
      this.oversightCertified = false;
      this.timeRemaining = surveyCase.timeLimitSec;
      this.lastTickWholeSec = surveyCase.timeLimitSec;
      this.simRng = createRng(surveyCase.id * 4099 + 77);
      this.phraseSelections = {};
      for (const seg of surveyCase.questionSegments) {
        if (seg.kind === "editable" && seg.id) {
          this.phraseSelections[seg.id] = 0;
        }
      }
      this.deskScene.loadPopulation(surveyCase, dots);
      this.ui.renderCase(surveyCase, index, SURVEY_CASES.length, trueSupportPct, this.phraseSelections);
      this.ui.updatePhraseSelections(this.phraseSelections, this.computeNeutralityPct(surveyCase));
      this.ui.updateHud(this.reputation, this.probation, this.score, this.timeRemaining);
      this.syncActionGates();
      requestAnimationFrame(() => this.deskScene.syncGridRectFromDom());
    }
    runSimulation(method) {
      if (this.screen !== "playing") return;
      this.sfx.unlockAndStartBgm();
      const draw = runSampleDraw(this.currentDots, this.currentTruePct, method, this.simRng);
      this.drawHistory.push(draw);
      this.deskScene.animateDraw(draw);
      this.ui.updateDrawReadout(draw, this.drawHistory);
      this.syncActionGates();
    }
    selectVerdict(verdict) {
      if (this.screen !== "playing") return;
      this.sfx.unlockAndStartBgm();
      this.sfx.playPhraseSwap();
      this.selectedVerdict = verdict;
      this.ui.updateVerdictSelection(verdict);
      this.syncActionGates();
    }
    selectPhraseOption(segmentId, optionIndex) {
      if (this.screen !== "playing") return;
      this.sfx.unlockAndStartBgm();
      this.sfx.playPhraseSwap();
      this.phraseSelections[segmentId] = optionIndex;
      const c = SURVEY_CASES[this.caseIndex];
      const neutrality = this.computeNeutralityPct(c);
      this.ui.updatePhraseSelections(this.phraseSelections, neutrality);
      this.syncActionGates();
    }
    computeNeutralityPct(surveyCase) {
      const editable = surveyCase.questionSegments.filter((s) => s.kind === "editable" && s.id && s.options);
      if (editable.length === 0) return 100;
      let pts = 0;
      for (const seg of editable) {
        const idx = this.phraseSelections[seg.id] ?? 0;
        const opt = seg.options[idx] ?? seg.options[0];
        if (opt.tone === "neutral") pts += 1;
        else if (opt.tone === "slanted") pts += 0.5;
      }
      return Math.round(pts / editable.length * 100);
    }
    isOversightEligible() {
      const c = SURVEY_CASES[this.caseIndex];
      const ranProposed = this.drawHistory.some((d) => d.method === c.proposedMethod);
      const ranUnbiased = this.drawHistory.some(
        (d) => d.method === "simple_random" || d.method === "stratified"
      );
      return ranProposed && ranUnbiased;
    }
    certifyOversight() {
      if (!this.isOversightEligible()) return;
      this.sfx.playStamp();
      this.oversightCertified = true;
      this.syncActionGates();
    }
    syncActionGates() {
      const c = SURVEY_CASES[this.caseIndex];
      this.ui.updateActionGates({
        drawsRun: this.drawHistory.length,
        hasVerdict: this.selectedVerdict !== null,
        neutralityPct: this.computeNeutralityPct(c),
        probation: this.probation,
        oversightEligible: this.isOversightEligible(),
        oversightCertified: this.oversightCertified
      });
    }
    submitAudit(timedOut) {
      if (this.screen !== "playing") return;
      const c = SURVEY_CASES[this.caseIndex];
      const neutralityPct = this.computeNeutralityPct(c);
      const questionNeutral = neutralityPct >= 100;
      let samplingCorrect = false;
      let stratifiedBonus = 0;
      if (!timedOut && this.selectedVerdict) {
        if (c.proposedIsValid) {
          samplingCorrect = this.selectedVerdict === "approve";
        } else {
          samplingCorrect = this.selectedVerdict === "switch_random" || this.selectedVerdict === "switch_stratified";
          if (this.selectedVerdict === "switch_stratified" && c.preferredMethod === "stratified") {
            stratifiedBonus = 150;
          }
        }
      }
      const passed = !timedOut && samplingCorrect && questionNeutral;
      let scoreEarned = 0;
      let reputationDelta = 0;
      let diagnostic = "";
      if (passed) {
        const timeBonus = Math.round(this.timeRemaining * 4);
        scoreEarned = 500 + stratifiedBonus + timeBonus;
        reputationDelta = 15;
        this.reputation = Math.min(100, this.reputation + reputationDelta);
        diagnostic = stratifiedBonus > 0 ? "Outstanding audit! Switching to Stratified Random minimized error across all 3 demographic strata (+150 precision bonus)." : "Clean methodology audit! Your unbiased sampling ruling and neutral wording earned front-page credibility.";
        this.sfx.playStamp();
        this.sfx.playPressChime();
        this.deskScene.playStampEffect();
      } else {
        scoreEarned = samplingCorrect || questionNeutral ? 100 : 0;
        reputationDelta = -30;
        this.reputation = Math.max(0, this.reputation + reputationDelta);
        if (timedOut) {
          diagnostic = "Missed the morning print deadline! The unedited draft went to press as-is.";
        } else if (!samplingCorrect && !questionNeutral) {
          diagnostic = `${c.retractionReasonSampling} Also: ${c.retractionReasonQuestion}`;
        } else if (!samplingCorrect) {
          diagnostic = c.retractionReasonSampling;
        } else {
          diagnostic = c.retractionReasonQuestion;
        }
        this.sfx.playRetraction();
      }
      this.score += scoreEarned;
      const wasProbation = this.probation;
      this.probation = this.reputation > 0 && this.reputation < 50;
      if (!wasProbation && this.probation) {
        this.sfx.playProbationAlert();
        diagnostic += " Institute placed on BUREAUCRATIC PROBATION until Reputation returns to 50%+.";
      }
      const outcome = {
        caseId: c.id,
        title: c.title,
        passed,
        samplingCorrect,
        questionNeutral,
        timedOut,
        scoreEarned,
        reputationDelta,
        headline: passed ? c.balancedHeadline : c.skewedHeadline,
        deck: passed ? c.balancedDeck : c.skewedDeck,
        diagnostic
      };
      this.outcomes.push(outcome);
      this.screen = "headline";
      this.ui.updateHud(this.reputation, this.probation, this.score, this.timeRemaining);
      this.ui.showHeadlineModal(outcome, this.caseIndex >= SURVEY_CASES.length - 1, this.reputation);
    }
    advanceAfterHeadline() {
      if (this.screen !== "headline") return;
      if (this.reputation <= 0 || this.caseIndex >= SURVEY_CASES.length - 1) {
        this.screen = "gameover";
        const casesPassed = this.outcomes.filter((o) => o.passed).length;
        this.ui.showSummaryModal({
          shuttered: this.reputation <= 0,
          score: this.score,
          reputation: this.reputation,
          casesPassed,
          totalCases: SURVEY_CASES.length,
          outcomes: this.outcomes
        });
        return;
      }
      this.screen = "playing";
      this.ui.showDesk();
      this.loadCase(this.caseIndex + 1);
    }
    getSnapshot() {
      const c = SURVEY_CASES[this.caseIndex] ?? SURVEY_CASES[0];
      return {
        screen: this.screen,
        score: this.score,
        lives: Math.max(0, Math.ceil(this.reputation / 30)),
        reputation: this.reputation,
        probation: this.probation,
        caseIndex: this.caseIndex,
        totalCases: SURVEY_CASES.length,
        timeRemaining: Math.round(this.timeRemaining * 10) / 10,
        neutralityPct: this.computeNeutralityPct(c),
        selectedVerdict: this.selectedVerdict,
        drawsRun: this.drawHistory.length,
        casesPassed: this.outcomes.filter((o) => o.passed).length,
        player: {
          role: "Chief Survey Methodologist",
          reputation: this.reputation,
          probation: this.probation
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
        startGame() {
          self.startGame();
        }
      };
    }
  };
  void document.fonts.ready.then(() => {
    new SurveyBiasAuditorGame();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLXFPeTc5NC9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uL3NyYy9tYWluLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8vc2Z4LnRzIiwgIi4uL3NyYy9kYXRhL2Nhc2VzLnRzIiwgIi4uL3NyYy9zY2VuZXMvRGVza1NjZW5lLnRzIiwgIi4uL3NyYy9zaW11bGF0aW9uL3NhbXBsaW5nLnRzIiwgIi4uL3NyYy91aS9FdmlkZW5jZURlc2tVSS50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsibW9kdWxlLmV4cG9ydHMgPSBnbG9iYWxUaGlzLlBoYXNlcjtcbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBTZnhNYW5hZ2VyIH0gZnJvbSAnLi9hdWRpby9zZngnO1xuaW1wb3J0IHsgU1VSVkVZX0NBU0VTIH0gZnJvbSAnLi9kYXRhL2Nhc2VzJztcbmltcG9ydCB7IERlc2tTY2VuZSB9IGZyb20gJy4vc2NlbmVzL0Rlc2tTY2VuZSc7XG5pbXBvcnQgeyBidWlsZFBvcHVsYXRpb25HcmlkLCBjcmVhdGVSbmcsIHJ1blNhbXBsZURyYXcgfSBmcm9tICcuL3NpbXVsYXRpb24vc2FtcGxpbmcnO1xuaW1wb3J0IHR5cGUge1xuICBBdWRpdFZlcmRpY3QsXG4gIENhc2VPdXRjb21lLFxuICBEcmF3UmVzdWx0LFxuICBHYW1lU3RhdGVTbmFwc2hvdCxcbiAgUG9wdWxhdGlvbkRvdCxcbiAgU2FtcGxpbmdNZXRob2QsXG4gIFNjcmVlblN0YXRlLFxuICBTdXJ2ZXlDYXNlLFxufSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IEV2aWRlbmNlRGVza1VJIH0gZnJvbSAnLi91aS9FdmlkZW5jZURlc2tVSSc7XG5cbmNsYXNzIFN1cnZleUJpYXNBdWRpdG9yR2FtZSB7XG4gIHByaXZhdGUgcGhhc2VyR2FtZTogUGhhc2VyLkdhbWU7XG4gIHByaXZhdGUgZGVza1NjZW5lOiBEZXNrU2NlbmU7XG4gIHByaXZhdGUgc2Z4OiBTZnhNYW5hZ2VyO1xuICBwcml2YXRlIHVpOiBFdmlkZW5jZURlc2tVSTtcblxuICBwcml2YXRlIHNjcmVlbjogU2NyZWVuU3RhdGUgPSAndGl0bGUnO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIHNjb3JlID0gMDtcbiAgcHJpdmF0ZSByZXB1dGF0aW9uID0gNzU7XG4gIHByaXZhdGUgcHJvYmF0aW9uID0gZmFsc2U7XG4gIHByaXZhdGUgY2FzZUluZGV4ID0gMDtcbiAgcHJpdmF0ZSB0aW1lUmVtYWluaW5nID0gMTAwO1xuICBwcml2YXRlIGxhc3RUaWNrV2hvbGVTZWMgPSAxMDA7XG5cbiAgcHJpdmF0ZSBjdXJyZW50RG90czogUG9wdWxhdGlvbkRvdFtdID0gW107XG4gIHByaXZhdGUgY3VycmVudFRydWVQY3QgPSA1MDtcbiAgcHJpdmF0ZSBkcmF3SGlzdG9yeTogRHJhd1Jlc3VsdFtdID0gW107XG4gIHByaXZhdGUgc2VsZWN0ZWRWZXJkaWN0OiBBdWRpdFZlcmRpY3QgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBwaHJhc2VTZWxlY3Rpb25zOiBSZWNvcmQ8c3RyaW5nLCBudW1iZXI+ID0ge307XG4gIHByaXZhdGUgb3ZlcnNpZ2h0Q2VydGlmaWVkID0gZmFsc2U7XG4gIHByaXZhdGUgb3V0Y29tZXM6IENhc2VPdXRjb21lW10gPSBbXTtcbiAgcHJpdmF0ZSBzaW1SbmcgPSBjcmVhdGVSbmcoMjAyNik7XG4gIHByaXZhdGUgbGFzdEZyYW1lTXMgPSBwZXJmb3JtYW5jZS5ub3coKTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLnNmeCA9IG5ldyBTZnhNYW5hZ2VyKCk7XG4gICAgdGhpcy5kZXNrU2NlbmUgPSBuZXcgRGVza1NjZW5lKCk7XG4gICAgdGhpcy5kZXNrU2NlbmUuc2V0Q2FsbGJhY2tzKFxuICAgICAgKHN0ZXApID0+IHRoaXMuc2Z4LnBsYXlEb3RUaWNrKHN0ZXApLFxuICAgICAgKCkgPT4gdGhpcy5zZngucGxheURyYXdDb21wbGV0ZSgpLFxuICAgICk7XG5cbiAgICB0aGlzLnVpID0gbmV3IEV2aWRlbmNlRGVza1VJKHtcbiAgICAgIG9uU3RhcnRHYW1lOiAoKSA9PiB0aGlzLnN0YXJ0R2FtZSgpLFxuICAgICAgb25SdW5TaW06IChtZXRob2QpID0+IHRoaXMucnVuU2ltdWxhdGlvbihtZXRob2QpLFxuICAgICAgb25TZWxlY3RWZXJkaWN0OiAodmVyZGljdCkgPT4gdGhpcy5zZWxlY3RWZXJkaWN0KHZlcmRpY3QpLFxuICAgICAgb25TZWxlY3RQaHJhc2VPcHRpb246IChzZWdJZCwgaWR4KSA9PiB0aGlzLnNlbGVjdFBocmFzZU9wdGlvbihzZWdJZCwgaWR4KSxcbiAgICAgIG9uQ2VydGlmeU92ZXJzaWdodDogKCkgPT4gdGhpcy5jZXJ0aWZ5T3ZlcnNpZ2h0KCksXG4gICAgICBvblN1Ym1pdEF1ZGl0OiAoKSA9PiB0aGlzLnN1Ym1pdEF1ZGl0KGZhbHNlKSxcbiAgICAgIG9uTmV4dENhc2U6ICgpID0+IHRoaXMuYWR2YW5jZUFmdGVySGVhZGxpbmUoKSxcbiAgICAgIG9uUmVzdGFydEdhbWU6ICgpID0+IHRoaXMuc3RhcnRHYW1lKCksXG4gICAgICBvblRvZ2dsZU11dGU6ICgpID0+IHRoaXMuc2Z4LnRvZ2dsZU11dGUoKSxcbiAgICB9KTtcblxuICAgIHRoaXMucGhhc2VyR2FtZSA9IG5ldyBQaGFzZXIuR2FtZSh7XG4gICAgICB0eXBlOiBQaGFzZXIuQVVUTyxcbiAgICAgIHBhcmVudDogJ2dhbWUtY2FudmFzLWhvc3QnLFxuICAgICAgd2lkdGg6IHdpbmRvdy5pbm5lcldpZHRoLFxuICAgICAgaGVpZ2h0OiB3aW5kb3cuaW5uZXJIZWlnaHQsXG4gICAgICBiYWNrZ3JvdW5kQ29sb3I6ICcjMGYxNzI2JyxcbiAgICAgIHNjYWxlOiB7XG4gICAgICAgIG1vZGU6IFBoYXNlci5TY2FsZS5SRVNJWkUsXG4gICAgICAgIGF1dG9DZW50ZXI6IFBoYXNlci5TY2FsZS5OT19DRU5URVIsXG4gICAgICB9LFxuICAgICAgcmVuZGVyOiB7XG4gICAgICAgIG1pcG1hcEZpbHRlcjogJ0xJTkVBUl9NSVBNQVBfTElORUFSJyxcbiAgICAgICAgYW50aWFsaWFzOiB0cnVlLFxuICAgICAgfSxcbiAgICAgIHNjZW5lOiBbdGhpcy5kZXNrU2NlbmVdLFxuICAgIH0pO1xuXG4gICAgdGhpcy51aS5zZXRNdXRlTGFiZWwodGhpcy5zZnguaXNNdXRlZCgpKTtcblxuICAgIC8vIFByZWxvYWQgdGl0bGUtc2NyZWVuIGFtYmllbnQgcG9wdWxhdGlvbiBkb3RzIG9uY2UgUGhhc2VyIGJvb3RzXG4gICAgdGhpcy5waGFzZXJHYW1lLmV2ZW50cy5vbmNlKFBoYXNlci5Db3JlLkV2ZW50cy5SRUFEWSwgKCkgPT4ge1xuICAgICAgY29uc3QgZmlyc3RDYXNlID0gU1VSVkVZX0NBU0VTWzBdO1xuICAgICAgY29uc3QgeyBkb3RzIH0gPSBidWlsZFBvcHVsYXRpb25HcmlkKGZpcnN0Q2FzZSk7XG4gICAgICB0aGlzLmRlc2tTY2VuZS5sb2FkUG9wdWxhdGlvbihmaXJzdENhc2UsIGRvdHMpO1xuICAgICAgdGhpcy5kZXNrU2NlbmUuc2V0RGVtb01vZGUodHJ1ZSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJpbmRHbG9iYWxTaG9ydGN1dHMoKTtcbiAgICB0aGlzLnJlZ2lzdGVyV2luZG93SGFuZGxlKCk7XG4gICAgdGhpcy5zdGFydFRpbWVyTG9vcCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kR2xvYmFsU2hvcnRjdXRzKCk6IHZvaWQge1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICAgIGlmIChlLmtleSA9PT0gJ20nIHx8IGUua2V5ID09PSAnTScpIHtcbiAgICAgICAgY29uc3QgbXV0ZWQgPSB0aGlzLnNmeC50b2dnbGVNdXRlKCk7XG4gICAgICAgIHRoaXMudWkuc2V0TXV0ZUxhYmVsKG11dGVkKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnICYmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICAgIGNvbnN0IGMgPSBTVVJWRVlfQ0FTRVNbdGhpcy5jYXNlSW5kZXhdO1xuICAgICAgICBpZiAoZS5rZXkgPT09ICcxJykgdGhpcy5ydW5TaW11bGF0aW9uKGMucHJvcG9zZWRNZXRob2QpO1xuICAgICAgICBlbHNlIGlmIChlLmtleSA9PT0gJzInKSB0aGlzLnJ1blNpbXVsYXRpb24oJ3NpbXBsZV9yYW5kb20nKTtcbiAgICAgICAgZWxzZSBpZiAoZS5rZXkgPT09ICczJykgdGhpcy5ydW5TaW11bGF0aW9uKCdzdHJhdGlmaWVkJyk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMuc2NyZWVuID09PSAnaGVhZGxpbmUnICYmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuYWR2YW5jZUFmdGVySGVhZGxpbmUoKTtcbiAgICAgIH0gZWxzZSBpZiAodGhpcy5zY3JlZW4gPT09ICdnYW1lb3ZlcicgJiYgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIC8vIEhhbmRsZSBXZWJHTCBjb250ZXh0IGxvc3MgZ3JhY2VmdWxseVxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCd3ZWJnbGNvbnRleHRsb3N0JywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgc3RhcnRUaW1lckxvb3AoKTogdm9pZCB7XG4gICAgY29uc3QgdGljayA9IChub3c6IG51bWJlcikgPT4ge1xuICAgICAgY29uc3QgZHQgPSBNYXRoLm1pbigobm93IC0gdGhpcy5sYXN0RnJhbWVNcykgLyAxMDAwLCAwLjEpO1xuICAgICAgdGhpcy5sYXN0RnJhbWVNcyA9IG5vdztcbiAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmICF0aGlzLnBhdXNlZCkge1xuICAgICAgICB0aGlzLnN0ZXBTaW11bGF0aW9uKGR0KTtcbiAgICAgIH1cbiAgICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aWNrKTtcbiAgICB9O1xuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aWNrKTtcbiAgfVxuXG4gIHB1YmxpYyBzdGVwU2ltdWxhdGlvbihkdFNlYzogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICB0aGlzLnRpbWVSZW1haW5pbmcgPSBNYXRoLm1heCgwLCB0aGlzLnRpbWVSZW1haW5pbmcgLSBkdFNlYyk7XG4gICAgY29uc3Qgd2hvbGUgPSBNYXRoLmNlaWwodGhpcy50aW1lUmVtYWluaW5nKTtcbiAgICBpZiAod2hvbGUgIT09IHRoaXMubGFzdFRpY2tXaG9sZVNlYykge1xuICAgICAgdGhpcy5sYXN0VGlja1dob2xlU2VjID0gd2hvbGU7XG4gICAgICBpZiAod2hvbGUgPD0gMTUgJiYgd2hvbGUgPiAwKSB7XG4gICAgICAgIHRoaXMuc2Z4LnBsYXlUaW1lclRpY2soKTtcbiAgICAgIH1cbiAgICB9XG4gICAgdGhpcy51aS51cGRhdGVIdWQodGhpcy5yZXB1dGF0aW9uLCB0aGlzLnByb2JhdGlvbiwgdGhpcy5zY29yZSwgdGhpcy50aW1lUmVtYWluaW5nKTtcblxuICAgIGlmICh0aGlzLnRpbWVSZW1haW5pbmcgPD0gMCkge1xuICAgICAgdGhpcy5zdWJtaXRBdWRpdCh0cnVlKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc3RhcnRHYW1lKCk6IHZvaWQge1xuICAgIHRoaXMuc2Z4LnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgdGhpcy5zZngucGxheVN0YW1wKCk7XG5cbiAgICB0aGlzLnNjb3JlID0gMDtcbiAgICB0aGlzLnJlcHV0YXRpb24gPSA3NTtcbiAgICB0aGlzLnByb2JhdGlvbiA9IGZhbHNlO1xuICAgIHRoaXMuY2FzZUluZGV4ID0gMDtcbiAgICB0aGlzLm91dGNvbWVzID0gW107XG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgdGhpcy5wYXVzZWQgPSBmYWxzZTtcblxuICAgIHRoaXMudWkuc2hvd0Rlc2soKTtcbiAgICB0aGlzLmRlc2tTY2VuZS5zZXREZW1vTW9kZShmYWxzZSk7XG4gICAgdGhpcy5sb2FkQ2FzZSgwKTtcbiAgfVxuXG4gIHByaXZhdGUgbG9hZENhc2UoaW5kZXg6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuY2FzZUluZGV4ID0gaW5kZXg7XG4gICAgY29uc3Qgc3VydmV5Q2FzZSA9IFNVUlZFWV9DQVNFU1tpbmRleF07XG4gICAgY29uc3QgeyBkb3RzLCB0cnVlU3VwcG9ydFBjdCB9ID0gYnVpbGRQb3B1bGF0aW9uR3JpZChzdXJ2ZXlDYXNlKTtcbiAgICB0aGlzLmN1cnJlbnREb3RzID0gZG90cztcbiAgICB0aGlzLmN1cnJlbnRUcnVlUGN0ID0gdHJ1ZVN1cHBvcnRQY3Q7XG4gICAgdGhpcy5kcmF3SGlzdG9yeSA9IFtdO1xuICAgIHRoaXMuc2VsZWN0ZWRWZXJkaWN0ID0gbnVsbDtcbiAgICB0aGlzLm92ZXJzaWdodENlcnRpZmllZCA9IGZhbHNlO1xuICAgIHRoaXMudGltZVJlbWFpbmluZyA9IHN1cnZleUNhc2UudGltZUxpbWl0U2VjO1xuICAgIHRoaXMubGFzdFRpY2tXaG9sZVNlYyA9IHN1cnZleUNhc2UudGltZUxpbWl0U2VjO1xuICAgIHRoaXMuc2ltUm5nID0gY3JlYXRlUm5nKHN1cnZleUNhc2UuaWQgKiA0MDk5ICsgNzcpO1xuXG4gICAgLy8gSW5pdGlhbGl6ZSBlZGl0YWJsZSBxdWVzdGlvbiBzZWdtZW50cyB0byBpbmRleCAwIChiaWFzZWQgZHJhZnQpXG4gICAgdGhpcy5waHJhc2VTZWxlY3Rpb25zID0ge307XG4gICAgZm9yIChjb25zdCBzZWcgb2Ygc3VydmV5Q2FzZS5xdWVzdGlvblNlZ21lbnRzKSB7XG4gICAgICBpZiAoc2VnLmtpbmQgPT09ICdlZGl0YWJsZScgJiYgc2VnLmlkKSB7XG4gICAgICAgIHRoaXMucGhyYXNlU2VsZWN0aW9uc1tzZWcuaWRdID0gMDtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmRlc2tTY2VuZS5sb2FkUG9wdWxhdGlvbihzdXJ2ZXlDYXNlLCBkb3RzKTtcbiAgICB0aGlzLnVpLnJlbmRlckNhc2Uoc3VydmV5Q2FzZSwgaW5kZXgsIFNVUlZFWV9DQVNFUy5sZW5ndGgsIHRydWVTdXBwb3J0UGN0LCB0aGlzLnBocmFzZVNlbGVjdGlvbnMpO1xuICAgIHRoaXMudWkudXBkYXRlUGhyYXNlU2VsZWN0aW9ucyh0aGlzLnBocmFzZVNlbGVjdGlvbnMsIHRoaXMuY29tcHV0ZU5ldXRyYWxpdHlQY3Qoc3VydmV5Q2FzZSkpO1xuICAgIHRoaXMudWkudXBkYXRlSHVkKHRoaXMucmVwdXRhdGlvbiwgdGhpcy5wcm9iYXRpb24sIHRoaXMuc2NvcmUsIHRoaXMudGltZVJlbWFpbmluZyk7XG4gICAgdGhpcy5zeW5jQWN0aW9uR2F0ZXMoKTtcblxuICAgIC8vIFN5bmMgZ3JpZCByZWN0IG9uIG5leHQgYW5pbWF0aW9uIGZyYW1lIGFmdGVyIERPTSBsYXlvdXQgc2V0dGxlc1xuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB0aGlzLmRlc2tTY2VuZS5zeW5jR3JpZFJlY3RGcm9tRG9tKCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBydW5TaW11bGF0aW9uKG1ldGhvZDogU2FtcGxpbmdNZXRob2QpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIHRoaXMuc2Z4LnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgY29uc3QgZHJhdyA9IHJ1blNhbXBsZURyYXcodGhpcy5jdXJyZW50RG90cywgdGhpcy5jdXJyZW50VHJ1ZVBjdCwgbWV0aG9kLCB0aGlzLnNpbVJuZyk7XG4gICAgdGhpcy5kcmF3SGlzdG9yeS5wdXNoKGRyYXcpO1xuICAgIHRoaXMuZGVza1NjZW5lLmFuaW1hdGVEcmF3KGRyYXcpO1xuICAgIHRoaXMudWkudXBkYXRlRHJhd1JlYWRvdXQoZHJhdywgdGhpcy5kcmF3SGlzdG9yeSk7XG4gICAgdGhpcy5zeW5jQWN0aW9uR2F0ZXMoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2VsZWN0VmVyZGljdCh2ZXJkaWN0OiBBdWRpdFZlcmRpY3QpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIHRoaXMuc2Z4LnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgdGhpcy5zZngucGxheVBocmFzZVN3YXAoKTtcbiAgICB0aGlzLnNlbGVjdGVkVmVyZGljdCA9IHZlcmRpY3Q7XG4gICAgdGhpcy51aS51cGRhdGVWZXJkaWN0U2VsZWN0aW9uKHZlcmRpY3QpO1xuICAgIHRoaXMuc3luY0FjdGlvbkdhdGVzKCk7XG4gIH1cblxuICBwcml2YXRlIHNlbGVjdFBocmFzZU9wdGlvbihzZWdtZW50SWQ6IHN0cmluZywgb3B0aW9uSW5kZXg6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgdGhpcy5zZngudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLnNmeC5wbGF5UGhyYXNlU3dhcCgpO1xuICAgIHRoaXMucGhyYXNlU2VsZWN0aW9uc1tzZWdtZW50SWRdID0gb3B0aW9uSW5kZXg7XG4gICAgY29uc3QgYyA9IFNVUlZFWV9DQVNFU1t0aGlzLmNhc2VJbmRleF07XG4gICAgY29uc3QgbmV1dHJhbGl0eSA9IHRoaXMuY29tcHV0ZU5ldXRyYWxpdHlQY3QoYyk7XG4gICAgdGhpcy51aS51cGRhdGVQaHJhc2VTZWxlY3Rpb25zKHRoaXMucGhyYXNlU2VsZWN0aW9ucywgbmV1dHJhbGl0eSk7XG4gICAgdGhpcy5zeW5jQWN0aW9uR2F0ZXMoKTtcbiAgfVxuXG4gIHByaXZhdGUgY29tcHV0ZU5ldXRyYWxpdHlQY3Qoc3VydmV5Q2FzZTogU3VydmV5Q2FzZSk6IG51bWJlciB7XG4gICAgY29uc3QgZWRpdGFibGUgPSBzdXJ2ZXlDYXNlLnF1ZXN0aW9uU2VnbWVudHMuZmlsdGVyKChzKSA9PiBzLmtpbmQgPT09ICdlZGl0YWJsZScgJiYgcy5pZCAmJiBzLm9wdGlvbnMpO1xuICAgIGlmIChlZGl0YWJsZS5sZW5ndGggPT09IDApIHJldHVybiAxMDA7XG4gICAgbGV0IHB0cyA9IDA7XG4gICAgZm9yIChjb25zdCBzZWcgb2YgZWRpdGFibGUpIHtcbiAgICAgIGNvbnN0IGlkeCA9IHRoaXMucGhyYXNlU2VsZWN0aW9uc1tzZWcuaWQhXSA/PyAwO1xuICAgICAgY29uc3Qgb3B0ID0gc2VnLm9wdGlvbnMhW2lkeF0gPz8gc2VnLm9wdGlvbnMhWzBdO1xuICAgICAgaWYgKG9wdC50b25lID09PSAnbmV1dHJhbCcpIHB0cyArPSAxO1xuICAgICAgZWxzZSBpZiAob3B0LnRvbmUgPT09ICdzbGFudGVkJykgcHRzICs9IDAuNTtcbiAgICB9XG4gICAgcmV0dXJuIE1hdGgucm91bmQoKHB0cyAvIGVkaXRhYmxlLmxlbmd0aCkgKiAxMDApO1xuICB9XG5cbiAgcHJpdmF0ZSBpc092ZXJzaWdodEVsaWdpYmxlKCk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IGMgPSBTVVJWRVlfQ0FTRVNbdGhpcy5jYXNlSW5kZXhdO1xuICAgIGNvbnN0IHJhblByb3Bvc2VkID0gdGhpcy5kcmF3SGlzdG9yeS5zb21lKChkKSA9PiBkLm1ldGhvZCA9PT0gYy5wcm9wb3NlZE1ldGhvZCk7XG4gICAgY29uc3QgcmFuVW5iaWFzZWQgPSB0aGlzLmRyYXdIaXN0b3J5LnNvbWUoXG4gICAgICAoZCkgPT4gZC5tZXRob2QgPT09ICdzaW1wbGVfcmFuZG9tJyB8fCBkLm1ldGhvZCA9PT0gJ3N0cmF0aWZpZWQnLFxuICAgICk7XG4gICAgcmV0dXJuIHJhblByb3Bvc2VkICYmIHJhblVuYmlhc2VkO1xuICB9XG5cbiAgcHJpdmF0ZSBjZXJ0aWZ5T3ZlcnNpZ2h0KCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5pc092ZXJzaWdodEVsaWdpYmxlKCkpIHJldHVybjtcbiAgICB0aGlzLnNmeC5wbGF5U3RhbXAoKTtcbiAgICB0aGlzLm92ZXJzaWdodENlcnRpZmllZCA9IHRydWU7XG4gICAgdGhpcy5zeW5jQWN0aW9uR2F0ZXMoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3luY0FjdGlvbkdhdGVzKCk6IHZvaWQge1xuICAgIGNvbnN0IGMgPSBTVVJWRVlfQ0FTRVNbdGhpcy5jYXNlSW5kZXhdO1xuICAgIHRoaXMudWkudXBkYXRlQWN0aW9uR2F0ZXMoe1xuICAgICAgZHJhd3NSdW46IHRoaXMuZHJhd0hpc3RvcnkubGVuZ3RoLFxuICAgICAgaGFzVmVyZGljdDogdGhpcy5zZWxlY3RlZFZlcmRpY3QgIT09IG51bGwsXG4gICAgICBuZXV0cmFsaXR5UGN0OiB0aGlzLmNvbXB1dGVOZXV0cmFsaXR5UGN0KGMpLFxuICAgICAgcHJvYmF0aW9uOiB0aGlzLnByb2JhdGlvbixcbiAgICAgIG92ZXJzaWdodEVsaWdpYmxlOiB0aGlzLmlzT3ZlcnNpZ2h0RWxpZ2libGUoKSxcbiAgICAgIG92ZXJzaWdodENlcnRpZmllZDogdGhpcy5vdmVyc2lnaHRDZXJ0aWZpZWQsXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHN1Ym1pdEF1ZGl0KHRpbWVkT3V0OiBib29sZWFuKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICBjb25zdCBjID0gU1VSVkVZX0NBU0VTW3RoaXMuY2FzZUluZGV4XTtcbiAgICBjb25zdCBuZXV0cmFsaXR5UGN0ID0gdGhpcy5jb21wdXRlTmV1dHJhbGl0eVBjdChjKTtcbiAgICBjb25zdCBxdWVzdGlvbk5ldXRyYWwgPSBuZXV0cmFsaXR5UGN0ID49IDEwMDtcblxuICAgIGxldCBzYW1wbGluZ0NvcnJlY3QgPSBmYWxzZTtcbiAgICBsZXQgc3RyYXRpZmllZEJvbnVzID0gMDtcbiAgICBpZiAoIXRpbWVkT3V0ICYmIHRoaXMuc2VsZWN0ZWRWZXJkaWN0KSB7XG4gICAgICBpZiAoYy5wcm9wb3NlZElzVmFsaWQpIHtcbiAgICAgICAgc2FtcGxpbmdDb3JyZWN0ID0gdGhpcy5zZWxlY3RlZFZlcmRpY3QgPT09ICdhcHByb3ZlJztcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHNhbXBsaW5nQ29ycmVjdCA9XG4gICAgICAgICAgdGhpcy5zZWxlY3RlZFZlcmRpY3QgPT09ICdzd2l0Y2hfcmFuZG9tJyB8fCB0aGlzLnNlbGVjdGVkVmVyZGljdCA9PT0gJ3N3aXRjaF9zdHJhdGlmaWVkJztcbiAgICAgICAgaWYgKHRoaXMuc2VsZWN0ZWRWZXJkaWN0ID09PSAnc3dpdGNoX3N0cmF0aWZpZWQnICYmIGMucHJlZmVycmVkTWV0aG9kID09PSAnc3RyYXRpZmllZCcpIHtcbiAgICAgICAgICBzdHJhdGlmaWVkQm9udXMgPSAxNTA7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBwYXNzZWQgPSAhdGltZWRPdXQgJiYgc2FtcGxpbmdDb3JyZWN0ICYmIHF1ZXN0aW9uTmV1dHJhbDtcbiAgICBsZXQgc2NvcmVFYXJuZWQgPSAwO1xuICAgIGxldCByZXB1dGF0aW9uRGVsdGEgPSAwO1xuICAgIGxldCBkaWFnbm9zdGljID0gJyc7XG5cbiAgICBpZiAocGFzc2VkKSB7XG4gICAgICBjb25zdCB0aW1lQm9udXMgPSBNYXRoLnJvdW5kKHRoaXMudGltZVJlbWFpbmluZyAqIDQpO1xuICAgICAgc2NvcmVFYXJuZWQgPSA1MDAgKyBzdHJhdGlmaWVkQm9udXMgKyB0aW1lQm9udXM7XG4gICAgICByZXB1dGF0aW9uRGVsdGEgPSAxNTtcbiAgICAgIHRoaXMucmVwdXRhdGlvbiA9IE1hdGgubWluKDEwMCwgdGhpcy5yZXB1dGF0aW9uICsgcmVwdXRhdGlvbkRlbHRhKTtcbiAgICAgIGRpYWdub3N0aWMgPVxuICAgICAgICBzdHJhdGlmaWVkQm9udXMgPiAwXG4gICAgICAgICAgPyAnT3V0c3RhbmRpbmcgYXVkaXQhIFN3aXRjaGluZyB0byBTdHJhdGlmaWVkIFJhbmRvbSBtaW5pbWl6ZWQgZXJyb3IgYWNyb3NzIGFsbCAzIGRlbW9ncmFwaGljIHN0cmF0YSAoKzE1MCBwcmVjaXNpb24gYm9udXMpLidcbiAgICAgICAgICA6ICdDbGVhbiBtZXRob2RvbG9neSBhdWRpdCEgWW91ciB1bmJpYXNlZCBzYW1wbGluZyBydWxpbmcgYW5kIG5ldXRyYWwgd29yZGluZyBlYXJuZWQgZnJvbnQtcGFnZSBjcmVkaWJpbGl0eS4nO1xuICAgICAgdGhpcy5zZngucGxheVN0YW1wKCk7XG4gICAgICB0aGlzLnNmeC5wbGF5UHJlc3NDaGltZSgpO1xuICAgICAgdGhpcy5kZXNrU2NlbmUucGxheVN0YW1wRWZmZWN0KCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHNjb3JlRWFybmVkID0gc2FtcGxpbmdDb3JyZWN0IHx8IHF1ZXN0aW9uTmV1dHJhbCA/IDEwMCA6IDA7XG4gICAgICByZXB1dGF0aW9uRGVsdGEgPSAtMzA7XG4gICAgICB0aGlzLnJlcHV0YXRpb24gPSBNYXRoLm1heCgwLCB0aGlzLnJlcHV0YXRpb24gKyByZXB1dGF0aW9uRGVsdGEpO1xuICAgICAgaWYgKHRpbWVkT3V0KSB7XG4gICAgICAgIGRpYWdub3N0aWMgPSAnTWlzc2VkIHRoZSBtb3JuaW5nIHByaW50IGRlYWRsaW5lISBUaGUgdW5lZGl0ZWQgZHJhZnQgd2VudCB0byBwcmVzcyBhcy1pcy4nO1xuICAgICAgfSBlbHNlIGlmICghc2FtcGxpbmdDb3JyZWN0ICYmICFxdWVzdGlvbk5ldXRyYWwpIHtcbiAgICAgICAgZGlhZ25vc3RpYyA9IGAke2MucmV0cmFjdGlvblJlYXNvblNhbXBsaW5nfSBBbHNvOiAke2MucmV0cmFjdGlvblJlYXNvblF1ZXN0aW9ufWA7XG4gICAgICB9IGVsc2UgaWYgKCFzYW1wbGluZ0NvcnJlY3QpIHtcbiAgICAgICAgZGlhZ25vc3RpYyA9IGMucmV0cmFjdGlvblJlYXNvblNhbXBsaW5nO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZGlhZ25vc3RpYyA9IGMucmV0cmFjdGlvblJlYXNvblF1ZXN0aW9uO1xuICAgICAgfVxuICAgICAgdGhpcy5zZngucGxheVJldHJhY3Rpb24oKTtcbiAgICB9XG5cbiAgICB0aGlzLnNjb3JlICs9IHNjb3JlRWFybmVkO1xuXG4gICAgY29uc3Qgd2FzUHJvYmF0aW9uID0gdGhpcy5wcm9iYXRpb247XG4gICAgdGhpcy5wcm9iYXRpb24gPSB0aGlzLnJlcHV0YXRpb24gPiAwICYmIHRoaXMucmVwdXRhdGlvbiA8IDUwO1xuICAgIGlmICghd2FzUHJvYmF0aW9uICYmIHRoaXMucHJvYmF0aW9uKSB7XG4gICAgICB0aGlzLnNmeC5wbGF5UHJvYmF0aW9uQWxlcnQoKTtcbiAgICAgIGRpYWdub3N0aWMgKz0gJyBJbnN0aXR1dGUgcGxhY2VkIG9uIEJVUkVBVUNSQVRJQyBQUk9CQVRJT04gdW50aWwgUmVwdXRhdGlvbiByZXR1cm5zIHRvIDUwJSsuJztcbiAgICB9XG5cbiAgICBjb25zdCBvdXRjb21lOiBDYXNlT3V0Y29tZSA9IHtcbiAgICAgIGNhc2VJZDogYy5pZCxcbiAgICAgIHRpdGxlOiBjLnRpdGxlLFxuICAgICAgcGFzc2VkLFxuICAgICAgc2FtcGxpbmdDb3JyZWN0LFxuICAgICAgcXVlc3Rpb25OZXV0cmFsLFxuICAgICAgdGltZWRPdXQsXG4gICAgICBzY29yZUVhcm5lZCxcbiAgICAgIHJlcHV0YXRpb25EZWx0YSxcbiAgICAgIGhlYWRsaW5lOiBwYXNzZWQgPyBjLmJhbGFuY2VkSGVhZGxpbmUgOiBjLnNrZXdlZEhlYWRsaW5lLFxuICAgICAgZGVjazogcGFzc2VkID8gYy5iYWxhbmNlZERlY2sgOiBjLnNrZXdlZERlY2ssXG4gICAgICBkaWFnbm9zdGljLFxuICAgIH07XG4gICAgdGhpcy5vdXRjb21lcy5wdXNoKG91dGNvbWUpO1xuXG4gICAgdGhpcy5zY3JlZW4gPSAnaGVhZGxpbmUnO1xuICAgIHRoaXMudWkudXBkYXRlSHVkKHRoaXMucmVwdXRhdGlvbiwgdGhpcy5wcm9iYXRpb24sIHRoaXMuc2NvcmUsIHRoaXMudGltZVJlbWFpbmluZyk7XG4gICAgdGhpcy51aS5zaG93SGVhZGxpbmVNb2RhbChvdXRjb21lLCB0aGlzLmNhc2VJbmRleCA+PSBTVVJWRVlfQ0FTRVMubGVuZ3RoIC0gMSwgdGhpcy5yZXB1dGF0aW9uKTtcbiAgfVxuXG4gIHByaXZhdGUgYWR2YW5jZUFmdGVySGVhZGxpbmUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAnaGVhZGxpbmUnKSByZXR1cm47XG4gICAgaWYgKHRoaXMucmVwdXRhdGlvbiA8PSAwIHx8IHRoaXMuY2FzZUluZGV4ID49IFNVUlZFWV9DQVNFUy5sZW5ndGggLSAxKSB7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgICBjb25zdCBjYXNlc1Bhc3NlZCA9IHRoaXMub3V0Y29tZXMuZmlsdGVyKChvKSA9PiBvLnBhc3NlZCkubGVuZ3RoO1xuICAgICAgdGhpcy51aS5zaG93U3VtbWFyeU1vZGFsKHtcbiAgICAgICAgc2h1dHRlcmVkOiB0aGlzLnJlcHV0YXRpb24gPD0gMCxcbiAgICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICAgIHJlcHV0YXRpb246IHRoaXMucmVwdXRhdGlvbixcbiAgICAgICAgY2FzZXNQYXNzZWQsXG4gICAgICAgIHRvdGFsQ2FzZXM6IFNVUlZFWV9DQVNFUy5sZW5ndGgsXG4gICAgICAgIG91dGNvbWVzOiB0aGlzLm91dGNvbWVzLFxuICAgICAgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgdGhpcy51aS5zaG93RGVzaygpO1xuICAgIHRoaXMubG9hZENhc2UodGhpcy5jYXNlSW5kZXggKyAxKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0U25hcHNob3QoKTogR2FtZVN0YXRlU25hcHNob3Qge1xuICAgIGNvbnN0IGMgPSBTVVJWRVlfQ0FTRVNbdGhpcy5jYXNlSW5kZXhdID8/IFNVUlZFWV9DQVNFU1swXTtcbiAgICByZXR1cm4ge1xuICAgICAgc2NyZWVuOiB0aGlzLnNjcmVlbixcbiAgICAgIHNjb3JlOiB0aGlzLnNjb3JlLFxuICAgICAgbGl2ZXM6IE1hdGgubWF4KDAsIE1hdGguY2VpbCh0aGlzLnJlcHV0YXRpb24gLyAzMCkpLFxuICAgICAgcmVwdXRhdGlvbjogdGhpcy5yZXB1dGF0aW9uLFxuICAgICAgcHJvYmF0aW9uOiB0aGlzLnByb2JhdGlvbixcbiAgICAgIGNhc2VJbmRleDogdGhpcy5jYXNlSW5kZXgsXG4gICAgICB0b3RhbENhc2VzOiBTVVJWRVlfQ0FTRVMubGVuZ3RoLFxuICAgICAgdGltZVJlbWFpbmluZzogTWF0aC5yb3VuZCh0aGlzLnRpbWVSZW1haW5pbmcgKiAxMCkgLyAxMCxcbiAgICAgIG5ldXRyYWxpdHlQY3Q6IHRoaXMuY29tcHV0ZU5ldXRyYWxpdHlQY3QoYyksXG4gICAgICBzZWxlY3RlZFZlcmRpY3Q6IHRoaXMuc2VsZWN0ZWRWZXJkaWN0LFxuICAgICAgZHJhd3NSdW46IHRoaXMuZHJhd0hpc3RvcnkubGVuZ3RoLFxuICAgICAgY2FzZXNQYXNzZWQ6IHRoaXMub3V0Y29tZXMuZmlsdGVyKChvKSA9PiBvLnBhc3NlZCkubGVuZ3RoLFxuICAgICAgcGxheWVyOiB7XG4gICAgICAgIHJvbGU6ICdDaGllZiBTdXJ2ZXkgTWV0aG9kb2xvZ2lzdCcsXG4gICAgICAgIHJlcHV0YXRpb246IHRoaXMucmVwdXRhdGlvbixcbiAgICAgICAgcHJvYmF0aW9uOiB0aGlzLnByb2JhdGlvbixcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgcmVnaXN0ZXJXaW5kb3dIYW5kbGUoKTogdm9pZCB7XG4gICAgY29uc3Qgc2VsZiA9IHRoaXM7XG4gICAgd2luZG93LmdhbWUgPSB7XG4gICAgICBnZXQgc3RhdGUoKSB7XG4gICAgICAgIHJldHVybiBzZWxmLmdldFNuYXBzaG90KCk7XG4gICAgICB9LFxuICAgICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgICBzZWxmLnN0ZXBTaW11bGF0aW9uKHNlY29uZHMpO1xuICAgICAgfSxcbiAgICAgIHBhdXNlKCkge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lKCkge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgfSxcbiAgICAgIHN0YXJ0R2FtZSgpIHtcbiAgICAgICAgc2VsZi5zdGFydEdhbWUoKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxufVxuXG52b2lkIGRvY3VtZW50LmZvbnRzLnJlYWR5LnRoZW4oKCkgPT4ge1xuICBuZXcgU3VydmV5Qmlhc0F1ZGl0b3JHYW1lKCk7XG59KTtcbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmNvbnN0IFRSQUNLUzogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgYmdtOiAnYXNzZXRzL2F1ZGlvL25ld3Nyb29tX2JnbS5tcDMnLFxuICBkb3RfdGljazogJ2Fzc2V0cy9hdWRpby9kb3RfdGljay53YXYnLFxuICBkcmF3X2NvbXBsZXRlOiAnYXNzZXRzL2F1ZGlvL2RyYXdfY29tcGxldGUud2F2JyxcbiAgcGhyYXNlX3N3YXA6ICdhc3NldHMvYXVkaW8vcGhyYXNlX3N3YXAud2F2JyxcbiAgc3RhbXBfdGh1ZDogJ2Fzc2V0cy9hdWRpby9zdGFtcF90aHVkLndhdicsXG4gIHByZXNzX2NoaW1lOiAnYXNzZXRzL2F1ZGlvL3ByZXNzX2NoaW1lLndhdicsXG4gIHJldHJhY3Rpb25fYnV6ejogJ2Fzc2V0cy9hdWRpby9yZXRyYWN0aW9uX2J1enoud2F2JyxcbiAgdGltZXJfdGljazogJ2Fzc2V0cy9hdWRpby90aW1lcl90aWNrLndhdicsXG4gIHByb2JhdGlvbl9hbGVydDogJ2Fzc2V0cy9hdWRpby9wcm9iYXRpb25fYWxlcnQud2F2Jyxcbn07XG5cbmV4cG9ydCBjbGFzcyBTZnhNYW5hZ2VyIHtcbiAgcHJpdmF0ZSBhdWRpbzogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGxvYWRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGJnbVN0YXJ0ZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLmF1ZGlvID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjI4LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjY1LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdzdXJ2ZXlfYmlhc19hdWRpdG9yX211dGVkJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogMjIsXG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgcHJlbG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgYXdhaXQgdGhpcy5hdWRpby5sb2FkKFRSQUNLUyk7XG4gIH1cblxuICBwdWJsaWMgdW5sb2NrQW5kU3RhcnRCZ20oKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICBpZiAoIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHZvaWQgdGhpcy5wcmVsb2FkKCkudGhlbigoKSA9PiB7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMjgsIGZhZGVNczogNjAwIH0pO1xuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuYXVkaW8uaXNNdXRlZCgpO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICByZXR1cm4gdGhpcy5hdWRpby5pc011dGVkKCk7XG4gIH1cblxuICBwdWJsaWMgcGxheURvdFRpY2soc3RlcEluZGV4ID0gMCk6IHZvaWQge1xuICAgIGNvbnN0IHJhdGUgPSAwLjkyICsgKHN0ZXBJbmRleCAlIDgpICogMC4wMzU7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdkb3RfdGljaycsIHsgdm9sdW1lOiAwLjMyLCByYXRlLCBtaW5HYXBNczogMjQgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheURyYXdDb21wbGV0ZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2RyYXdfY29tcGxldGUnLCB7IHZvbHVtZTogMC41NSB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5UGhyYXNlU3dhcCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3BocmFzZV9zd2FwJywgeyB2b2x1bWU6IDAuNiwgaml0dGVyOiAwLjA2IH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlTdGFtcCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3N0YW1wX3RodWQnLCB7IHZvbHVtZTogMC43MiB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5UHJlc3NDaGltZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3ByZXNzX2NoaW1lJywgeyB2b2x1bWU6IDAuNjUgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheVJldHJhY3Rpb24oKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdyZXRyYWN0aW9uX2J1enonLCB7IHZvbHVtZTogMC42NSB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5VGltZXJUaWNrKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgndGltZXJfdGljaycsIHsgdm9sdW1lOiAwLjM1LCBtaW5HYXBNczogNzAwIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlQcm9iYXRpb25BbGVydCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3Byb2JhdGlvbl9hbGVydCcsIHsgdm9sdW1lOiAwLjY1IH0pO1xuICB9XG59XG4iLCAiaW1wb3J0IHR5cGUgeyBTdXJ2ZXlDYXNlIH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgU1VSVkVZX0NBU0VTOiBTdXJ2ZXlDYXNlW10gPSBbXG4gIHtcbiAgICBpZDogMSxcbiAgICB0aXRsZTogJ0NpdHkgUGFyayBGdW5kaW5nJyxcbiAgICBhZ2VuY3k6ICdNZXRybyBQYXJrcyBCb2FyZCcsXG4gICAgZWRpdGlvbkxhYmVsOiAnTE9DQUwgREVTSyBcdTIwMjIgNToxNSBBTSBSVU4nLFxuICAgIHRpbWVMaW1pdFNlYzogMTEwLFxuICAgIHByb3Bvc2VkTWV0aG9kOiAnY29udmVuaWVuY2UnLFxuICAgIHByb3Bvc2VkTGFiZWw6ICdDb252ZW5pZW5jZSBTYW1wbGUnLFxuICAgIHByb3Bvc2VkRGV0YWlsOiAnMjQgdmlzaXRvcnMgcG9sbGVkIGF0IE9ha3JpZGdlIFBhcmsgZm91bnRhaW4gYXQgbm9vbicsXG4gICAgcHJvcG9zZWRJc1ZhbGlkOiBmYWxzZSxcbiAgICBwcmVmZXJyZWRNZXRob2Q6ICdzdHJhdGlmaWVkJyxcbiAgICBzdHJhdGE6IFtcbiAgICAgIHsgaWQ6ICdBJywgbmFtZTogJ1BhcmsgUmVndWxhcnMnLCBjb2xvckhleDogJyM0YmMwYzgnLCBjb2xvckludDogMHg0YmMwYzgsIGNvdW50OiAzNiwgc3VwcG9ydFJhdGU6IDAuODkgfSxcbiAgICAgIHsgaWQ6ICdCJywgbmFtZTogJ1N1YnVyYmFuIFRheHBheWVycycsIGNvbG9ySGV4OiAnI2U2YTk0NScsIGNvbG9ySW50OiAweGU2YTk0NSwgY291bnQ6IDQ4LCBzdXBwb3J0UmF0ZTogMC4yNSB9LFxuICAgICAgeyBpZDogJ0MnLCBuYW1lOiAnRG93bnRvd24gUmVudGVycycsIGNvbG9ySGV4OiAnIzlkOGRmMScsIGNvbG9ySW50OiAweDlkOGRmMSwgY291bnQ6IDM2LCBzdXBwb3J0UmF0ZTogMC41MCB9LFxuICAgIF0sXG4gICAgaG90c3BvdFJlY3Q6IHsgY29sMDogMCwgcm93MDogMCwgY29sMTogNCwgcm93MTogNSwgbGFiZWw6ICdPYWtyaWRnZSBQYXJrIFpvbmUnIH0sXG4gICAgcXVlc3Rpb25TZWdtZW50czogW1xuICAgICAge1xuICAgICAgICBraW5kOiAnZWRpdGFibGUnLFxuICAgICAgICBpZDogJ2MxX3AxJyxcbiAgICAgICAgcmVhc29uOiAnTGVhZGluZyBvcGVuZXIgcHVzaGVzIHJlc3BvbmRlbnRzIHRvIGFncmVlJyxcbiAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgIHsgdGV4dDogXCJEb24ndCB5b3UgYWdyZWUgdGhhdFwiLCB0b25lOiAnYmlhc2VkJywgYmlhc1RhZzogJ0xlYWRpbmcnIH0sXG4gICAgICAgICAgeyB0ZXh0OiAnV291bGQgeW91IGxpa2VseSBhZ3JlZSB0aGF0JywgdG9uZTogJ3NsYW50ZWQnLCBiaWFzVGFnOiAnU3VidGxlIG51ZGdlJyB9LFxuICAgICAgICAgIHsgdGV4dDogJ0RvIHlvdSBzdXBwb3J0IG9yIG9wcG9zZScsIHRvbmU6ICduZXV0cmFsJywgYmlhc1RhZzogJ0JhbGFuY2VkJyB9LFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHsga2luZDogJ3N0YXRpYycsIHRleHQ6ICcgdGhlIGNpdHkgc2hvdWxkIGZ1bmQgJyB9LFxuICAgICAge1xuICAgICAgICBraW5kOiAnZWRpdGFibGUnLFxuICAgICAgICBpZDogJ2MxX3AyJyxcbiAgICAgICAgcmVhc29uOiAnRW1vdGlvbmFsbHkgY2hhcmdlZCBhZGplY3RpdmUgYmlhc2VzIHRoZSBwb2xpY3knLFxuICAgICAgICBvcHRpb25zOiBbXG4gICAgICAgICAgeyB0ZXh0OiAnd2FzdGVmdWwgbHV4dXJ5IHBhcmsgdXBncmFkZXMnLCB0b25lOiAnYmlhc2VkJywgYmlhc1RhZzogJ0xvYWRlZCBsYWJlbCcgfSxcbiAgICAgICAgICB7IHRleHQ6ICdjb3N0bHkgcGFyayBiZWF1dGlmaWNhdGlvbiBwcm9qZWN0cycsIHRvbmU6ICdzbGFudGVkJywgYmlhc1RhZzogJ09uZS1zaWRlZCcgfSxcbiAgICAgICAgICB7IHRleHQ6ICdwcm9wb3NlZCBwdWJsaWMgcGFyayByZW5vdmF0aW9ucycsIHRvbmU6ICduZXV0cmFsJywgYmlhc1RhZzogJ05ldXRyYWwnIH0sXG4gICAgICAgIF0sXG4gICAgICB9LFxuICAgICAgeyBraW5kOiAnc3RhdGljJywgdGV4dDogJyBpbiBuZXh0IHllYXJcdTIwMTlzIG11bmljaXBhbCBidWRnZXQ/JyB9LFxuICAgIF0sXG4gICAgYmFsYW5jZWRIZWFkbGluZTogJ1ZvdGVycyBTcGxpdCBFdmVubHkgb24gTXVuaWNpcGFsIFBhcmsgUmVub3ZhdGlvbiBCb25kJyxcbiAgICBiYWxhbmNlZERlY2s6ICdSZXByZXNlbnRhdGl2ZSBzdHJhdGlmaWVkIHBvbGxpbmcgc2hvd3Mgcm91Z2hseSBoYWxmIG9mIHJlc2lkZW50cyBmYXZvciB0aGUgcHJvcG9zYWwsIHdpdGggc2hhcnAgZGl2aWRlcyBiZXR3ZWVuIHBhcmsgcmVndWxhcnMgYW5kIHN1YnVyYmFuIGhvbWVvd25lcnMuJyxcbiAgICBza2V3ZWRIZWFkbGluZTogJ092ZXJ3aGVsbWluZyA4NCUgb2YgQ2l0aXplbnMgRGVtYW5kIFBhcmsgU3BlbmRpbmdcdTIwMTRPciBEbyBUaGV5PycsXG4gICAgc2tld2VkRGVjazogJ0FuIHVudmVyaWZpZWQgY29udmVuaWVuY2UgcG9sbCBjb25kdWN0ZWQgaW5zaWRlIE9ha3JpZGdlIFBhcmsgc2tld2VkIGhlYXZpbHkgdG93YXJkIGZyZXF1ZW50IHBhcmsgdmlzaXRvcnMsIGZvcmNpbmcgYSBmcm9udC1wYWdlIGNvcnJlY3Rpb24uJyxcbiAgICByZXRyYWN0aW9uUmVhc29uU2FtcGxpbmc6ICdQb2xsaW5nIG9ubHkgdmlzaXRvcnMgYWxyZWFkeSBpbnNpZGUgT2FrcmlkZ2UgUGFyayBpcyBhIENvbnZlbmllbmNlIFNhbXBsZSB0aGF0IG1hc3NpdmVseSBvdmVyLXJlcHJlc2VudHMgcGFyayBzdXBwb3J0ZXJzLicsXG4gICAgcmV0cmFjdGlvblJlYXNvblF1ZXN0aW9uOiAnTG9hZGVkIHdvcmRpbmcgKFwiRG9uXFwndCB5b3UgYWdyZWVcIiAvIFwid2FzdGVmdWwgbHV4dXJ5XCIpIHB1c2hlZCByZXNwb25kZW50cyB0b3dhcmQgYSBwcmVkZXRlcm1pbmVkIGFuc3dlci4nLFxuICB9LFxuICB7XG4gICAgaWQ6IDIsXG4gICAgdGl0bGU6ICdUcmFuc2l0IEZhcmUgSGlrZScsXG4gICAgYWdlbmN5OiAnUmVnaW9uYWwgUmFpbCBBdXRob3JpdHknLFxuICAgIGVkaXRpb25MYWJlbDogJ01FVFJPIERFU0sgXHUyMDIyIDU6MzAgQU0gUlVOJyxcbiAgICB0aW1lTGltaXRTZWM6IDEwNSxcbiAgICBwcm9wb3NlZE1ldGhvZDogJ3ZvbHVudGFyeScsXG4gICAgcHJvcG9zZWRMYWJlbDogJ1ZvbHVudGFyeSBDYWxsLUluIFBvbGwnLFxuICAgIHByb3Bvc2VkRGV0YWlsOiAnTW9ybmluZyByYWRpbyBob3RsaW5lIGludml0aW5nIGFuZ3J5IHJpZGVycyB0byBjYWxsIGluJyxcbiAgICBwcm9wb3NlZElzVmFsaWQ6IGZhbHNlLFxuICAgIHByZWZlcnJlZE1ldGhvZDogJ3N0cmF0aWZpZWQnLFxuICAgIHN0cmF0YTogW1xuICAgICAgeyBpZDogJ0EnLCBuYW1lOiAnRGFpbHkgUmFpbCBSaWRlcnMnLCBjb2xvckhleDogJyM0YmMwYzgnLCBjb2xvckludDogMHg0YmMwYzgsIGNvdW50OiA0Miwgc3VwcG9ydFJhdGU6IDAuMTQgfSxcbiAgICAgIHsgaWQ6ICdCJywgbmFtZTogJ0NhciBDb21tdXRlcnMnLCBjb2xvckhleDogJyNlNmE5NDUnLCBjb2xvckludDogMHhlNmE5NDUsIGNvdW50OiA0OCwgc3VwcG9ydFJhdGU6IDAuNjUgfSxcbiAgICAgIHsgaWQ6ICdDJywgbmFtZTogJ1JlbW90ZSBXb3JrZXJzJywgY29sb3JIZXg6ICcjOWQ4ZGYxJywgY29sb3JJbnQ6IDB4OWQ4ZGYxLCBjb3VudDogMzAsIHN1cHBvcnRSYXRlOiAwLjYwIH0sXG4gICAgXSxcbiAgICBob3RzcG90UmVjdDogeyBjb2wwOiAwLCByb3cwOiAwLCBjb2wxOiAzLCByb3cxOiA5LCBsYWJlbDogJ1ZvY2FsIEhvdGxpbmUgQ2FsbGVycycgfSxcbiAgICBxdWVzdGlvblNlZ21lbnRzOiBbXG4gICAgICB7XG4gICAgICAgIGtpbmQ6ICdlZGl0YWJsZScsXG4gICAgICAgIGlkOiAnYzJfcDEnLFxuICAgICAgICByZWFzb246ICdIb3N0aWxlIGZyYW1pbmcgdmlsbGFpbml6ZXMgdGhlIHRyYW5zaXQgYWdlbmN5JyxcbiAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgIHsgdGV4dDogJ1Nob3VsZCB0aGUgcmVja2xlc3MgdHJhbnNpdCBib2FyZCcsIHRvbmU6ICdiaWFzZWQnLCBiaWFzVGFnOiAnRW1vdGlvbmFsIGF0dGFjaycgfSxcbiAgICAgICAgICB7IHRleHQ6ICdTaG91bGQgdHJhbnNpdCBvZmZpY2lhbHMgYWdhaW4nLCB0b25lOiAnc2xhbnRlZCcsIGJpYXNUYWc6ICdJbXBsaWVkIGJsYW1lJyB9LFxuICAgICAgICAgIHsgdGV4dDogJ1Nob3VsZCB0aGUgUmVnaW9uYWwgUmFpbCBBdXRob3JpdHknLCB0b25lOiAnbmV1dHJhbCcsIGJpYXNUYWc6ICdOZXV0cmFsJyB9LFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHsga2luZDogJ3N0YXRpYycsIHRleHQ6ICcgJyB9LFxuICAgICAge1xuICAgICAgICBraW5kOiAnZWRpdGFibGUnLFxuICAgICAgICBpZDogJ2MyX3AyJyxcbiAgICAgICAgcmVhc29uOiAnTG9hZGVkIHZlcmIgZnJhbWVzIHRoZSBwb2xpY3kgYXMgcHVuaXNobWVudCcsXG4gICAgICAgIG9wdGlvbnM6IFtcbiAgICAgICAgICB7IHRleHQ6ICdwdW5pc2ggaGFyZHdvcmtpbmcgY29tbXV0ZXJzIHdpdGggYSBmYXJlIGhpa2UnLCB0b25lOiAnYmlhc2VkJywgYmlhc1RhZzogJ0xvYWRlZCBmcmFtaW5nJyB9LFxuICAgICAgICAgIHsgdGV4dDogJ2J1cmRlbiByaWRlcnMgd2l0aCBoaWdoZXIgdGlja2V0IHByaWNlcycsIHRvbmU6ICdzbGFudGVkJywgYmlhc1RhZzogJ09uZS1zaWRlZCcgfSxcbiAgICAgICAgICB7IHRleHQ6ICdpbmNyZWFzZSByYWlsIGZhcmVzIGJ5IDE1IGNlbnRzIHRvIGZ1bmQgdHJhY2sgcmVwYWlycycsIHRvbmU6ICduZXV0cmFsJywgYmlhc1RhZzogJ0JhbGFuY2VkJyB9LFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHsga2luZDogJ3N0YXRpYycsIHRleHQ6ICcgc3RhcnRpbmcgaW4gSnVseT8nIH0sXG4gICAgXSxcbiAgICBiYWxhbmNlZEhlYWRsaW5lOiAnTmFycm93IE1ham9yaXR5IEJhY2tzIDE1LUNlbnQgUmFpbCBGYXJlIEFkanVzdG1lbnQgZm9yIFJlcGFpcnMnLFxuICAgIGJhbGFuY2VkRGVjazogJ1doaWxlIGRhaWx5IHJhaWwgcmlkZXJzIHN0cm9uZ2x5IG9wcG9zZSB0aGUgZmFyZSBpbmNyZWFzZSwgYSBiYWxhbmNlZCBjcm9zcy1zZWN0aW9uIG9mIGRyaXZlcnMgYW5kIHJlbW90ZSB3b3JrZXJzIHRpbHRzIG92ZXJhbGwgc3VwcG9ydCBuZWFyIDQ2JS4nLFxuICAgIHNrZXdlZEhlYWRsaW5lOiAnT3V0cmFnZSEgODglIG9mIFJlZ2lvbiBSZWplY3RzIFRyYW5zaXQgRmFyZSBIaWtlIGluIFJhZGlvIFBvbGwnLFxuICAgIHNrZXdlZERlY2s6ICdBIHZvbHVudGFyeSBjYWxsLWluIGhvdGxpbmUgb3ZlcndoZWxtaW5nbHkgYXR0cmFjdGVkIGZydXN0cmF0ZWQgZGFpbHkgY29tbXV0ZXJzLCBwcm9kdWNpbmcgYSB3aWxkbHkgdW5yZXByZXNlbnRhdGl2ZSBoZWFkbGluZS4nLFxuICAgIHJldHJhY3Rpb25SZWFzb25TYW1wbGluZzogJ1ZvbHVudGFyeS1SZXNwb25zZSBjYWxsLWluIHBvbGxzIHN1ZmZlciBmcm9tIHN0cm9uZyBzZWxmLXNlbGVjdGlvbiBiaWFzXHUyMDE0b25seSB0aGUgbW9zdCB2b2NhbCBvcHBvbmVudHMgY2FsbCBpbi4nLFxuICAgIHJldHJhY3Rpb25SZWFzb25RdWVzdGlvbjogJ1BocmFzZXMgbGlrZSBcInJlY2tsZXNzIHRyYW5zaXQgYm9hcmRcIiBhbmQgXCJwdW5pc2ggaGFyZHdvcmtpbmcgY29tbXV0ZXJzXCIgdmlvbGF0ZSBuZXV0cmFsIHN1cnZleSBzdGFuZGFyZHMuJyxcbiAgfSxcbiAge1xuICAgIGlkOiAzLFxuICAgIHRpdGxlOiAnU2Nob29sIFN0YXJ0IFRpbWVzJyxcbiAgICBhZ2VuY3k6ICdVbmlmaWVkIERpc3RyaWN0IFN1cnZleScsXG4gICAgZWRpdGlvbkxhYmVsOiAnRURVQ0FUSU9OIERFU0sgXHUyMDIyIDU6NDUgQU0gUlVOJyxcbiAgICB0aW1lTGltaXRTZWM6IDEwMCxcbiAgICBwcm9wb3NlZE1ldGhvZDogJ2NvbnZlbmllbmNlJyxcbiAgICBwcm9wb3NlZExhYmVsOiAnQ29udmVuaWVuY2UgU2FtcGxlJyxcbiAgICBwcm9wb3NlZERldGFpbDogJ1BhcmVudHMgaGFuZGVkIGNsaXBib2FyZHMgaW4gb25lIGVsZW1lbnRhcnkgZHJvcC1vZmYgbGFuZScsXG4gICAgcHJvcG9zZWRJc1ZhbGlkOiBmYWxzZSxcbiAgICBwcmVmZXJyZWRNZXRob2Q6ICdzdHJhdGlmaWVkJyxcbiAgICBzdHJhdGE6IFtcbiAgICAgIHsgaWQ6ICdBJywgbmFtZTogJ0VsZW1lbnRhcnkgUGFyZW50cycsIGNvbG9ySGV4OiAnIzRiYzBjOCcsIGNvbG9ySW50OiAweDRiYzBjOCwgY291bnQ6IDM2LCBzdXBwb3J0UmF0ZTogMC4yMiB9LFxuICAgICAgeyBpZDogJ0InLCBuYW1lOiAnSGlnaCBTY2hvb2wgRmFtaWxpZXMnLCBjb2xvckhleDogJyNlNmE5NDUnLCBjb2xvckludDogMHhlNmE5NDUsIGNvdW50OiA0OCwgc3VwcG9ydFJhdGU6IDAuODUgfSxcbiAgICAgIHsgaWQ6ICdDJywgbmFtZTogJ1RlYWNoZXJzICYgU3RhZmYnLCBjb2xvckhleDogJyM5ZDhkZjEnLCBjb2xvckludDogMHg5ZDhkZjEsIGNvdW50OiAzNiwgc3VwcG9ydFJhdGU6IDAuNTYgfSxcbiAgICBdLFxuICAgIGhvdHNwb3RSZWN0OiB7IGNvbDA6IDAsIHJvdzA6IDAsIGNvbDE6IDQsIHJvdzE6IDUsIGxhYmVsOiAnT2FrIFN0LiBEcm9wLU9mZiBMYW5lJyB9LFxuICAgIHF1ZXN0aW9uU2VnbWVudHM6IFtcbiAgICAgIHtcbiAgICAgICAga2luZDogJ2VkaXRhYmxlJyxcbiAgICAgICAgaWQ6ICdjM19wMScsXG4gICAgICAgIHJlYXNvbjogJ1ByZXN1bXB0aXZlIG9wZW5lciBzaWduYWxzIGFuIFwib2J2aW91c1wiIHJpZ2h0IGFuc3dlcicsXG4gICAgICAgIG9wdGlvbnM6IFtcbiAgICAgICAgICB7IHRleHQ6IFwiT2J2aW91c2x5LCB3b3VsZG4ndCB5b3Ugc3VwcG9ydFwiLCB0b25lOiAnYmlhc2VkJywgYmlhc1RhZzogJ1ByZXN1bXB0aXZlJyB9LFxuICAgICAgICAgIHsgdGV4dDogJ01hbnkgZXhwZXJ0cyBzYXkgd2Ugc2hvdWxkIHN1cHBvcnQnLCB0b25lOiAnc2xhbnRlZCcsIGJpYXNUYWc6ICdBdXRob3JpdHkgbnVkZ2UnIH0sXG4gICAgICAgICAgeyB0ZXh0OiAnRG8geW91IGZhdm9yIG9yIG9wcG9zZScsIHRvbmU6ICduZXV0cmFsJywgYmlhc1RhZzogJ0JhbGFuY2VkJyB9LFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHsga2luZDogJ3N0YXRpYycsIHRleHQ6ICcgbW92aW5nIGhpZ2ggc2Nob29sIHN0YXJ0IHRpbWVzIHRvIDg6MzAgQU0gJyB9LFxuICAgICAge1xuICAgICAgICBraW5kOiAnZWRpdGFibGUnLFxuICAgICAgICBpZDogJ2MzX3AyJyxcbiAgICAgICAgcmVhc29uOiAnTWVudGlvbnMgb25seSBlbW90aW9uYWwgYmVuZWZpdHMgd2hpbGUgaGlkaW5nIHRyYWRlLW9mZnMnLFxuICAgICAgICBvcHRpb25zOiBbXG4gICAgICAgICAgeyB0ZXh0OiAndG8gcmVzY3VlIGV4aGF1c3RlZCB0ZWVucyB3aXRob3V0IGFueSBkb3duc2lkZXMnLCB0b25lOiAnYmlhc2VkJywgYmlhc1RhZzogJ09uZS1zaWRlZCBjbGFpbScgfSxcbiAgICAgICAgICB7IHRleHQ6ICd0byBnaXZlIHRlZW5hZ2VycyBtb3JlIHNsZWVwIGVhY2ggbW9ybmluZycsIHRvbmU6ICdzbGFudGVkJywgYmlhc1RhZzogJ0luY29tcGxldGUnIH0sXG4gICAgICAgICAgeyB0ZXh0OiAnY29uc2lkZXJpbmcgYm90aCB0ZWVuIHNsZWVwIGFuZCBidXMgc2NoZWR1bGUgY2hhbmdlcycsIHRvbmU6ICduZXV0cmFsJywgYmlhc1RhZzogJ0JhbGFuY2VkJyB9LFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHsga2luZDogJ3N0YXRpYycsIHRleHQ6ICc/JyB9LFxuICAgIF0sXG4gICAgYmFsYW5jZWRIZWFkbGluZTogJ0Rpc3RyaWN0IEZhbWlsaWVzIEZhdm9yIExhdGVyIEhpZ2ggU2Nob29sIEJlbGwgYnkgNTglIE1hcmdpbicsXG4gICAgYmFsYW5jZWREZWNrOiAnU3RyYXRpZmllZCBwb2xsaW5nIGFjcm9zcyBlbGVtZW50YXJ5LCBoaWdoIHNjaG9vbCwgYW5kIHN0YWZmIGhvdXNlaG9sZHMgcmV2ZWFscyBzdHJvbmcgaGlnaC1zY2hvb2wgYmFja2luZyB0ZW1wZXJlZCBieSBlbGVtZW50YXJ5IGNoaWxkY2FyZSBjb25jZXJucy4nLFxuICAgIHNrZXdlZEhlYWRsaW5lOiAnUGFyZW50cyBPdmVyd2hlbG1pbmdseSBSZWplY3QgTGF0ZXIgU2Nob29sIFN0YXJ0IFRpbWVzJyxcbiAgICBza2V3ZWREZWNrOiAnU2FtcGxpbmcgb25seSBhbiBlbGVtZW50YXJ5IG1vcm5pbmcgZHJvcC1vZmYgbGFuZSBleGNsdWRlZCBoaWdoIHNjaG9vbCBmYW1pbGllcywgZmxpcHBpbmcgdGhlIGRpc3RyaWN0XHUyMDE5cyB0cnVlIG1ham9yaXR5IHVwc2lkZSBkb3duLicsXG4gICAgcmV0cmFjdGlvblJlYXNvblNhbXBsaW5nOiAnU3VydmV5aW5nIG9uZSBlbGVtZW50YXJ5IGRyb3Atb2ZmIGxhbmUgaXMgYSBDb252ZW5pZW5jZSBTYW1wbGUgdGhhdCBtaXNzZXMgSGlnaCBTY2hvb2wgRmFtaWxpZXMgYW5kIFN0YWZmLicsXG4gICAgcmV0cmFjdGlvblJlYXNvblF1ZXN0aW9uOiAnVGhlIHByb21wdCB1c2VkIHByZXN1bXB0aXZlIHdvcmRpbmcgKFwiT2J2aW91c2x5XCIpIGFuZCBpZ25vcmVkIGJ1cy9jaGlsZGNhcmUgdHJhZGUtb2Zmcy4nLFxuICB9LFxuICB7XG4gICAgaWQ6IDQsXG4gICAgdGl0bGU6ICdEb3dudG93biBCaWtlIExhbmVzJyxcbiAgICBhZ2VuY3k6ICdDaXZpYyBNb2JpbGl0eSBPZmZpY2UnLFxuICAgIGVkaXRpb25MYWJlbDogJ0NJVFkgSEFMTCBERVNLIFx1MjAyMiA2OjAwIEFNIFJVTicsXG4gICAgdGltZUxpbWl0U2VjOiA5NSxcbiAgICBwcm9wb3NlZE1ldGhvZDogJ3N0cmF0aWZpZWQnLFxuICAgIHByb3Bvc2VkTGFiZWw6ICdTdHJhdGlmaWVkIFJhbmRvbScsXG4gICAgcHJvcG9zZWREZXRhaWw6ICdQcm9wb3J0aW9uYWwgcmFuZG9tIGRyYXcgYWNyb3NzIE1lcmNoYW50cywgQ3ljbGlzdHMgJiBEcml2ZXJzJyxcbiAgICBwcm9wb3NlZElzVmFsaWQ6IHRydWUsXG4gICAgcHJlZmVycmVkTWV0aG9kOiAnc3RyYXRpZmllZCcsXG4gICAgc3RyYXRhOiBbXG4gICAgICB7IGlkOiAnQScsIG5hbWU6ICdEb3dudG93biBNZXJjaGFudHMnLCBjb2xvckhleDogJyM0YmMwYzgnLCBjb2xvckludDogMHg0YmMwYzgsIGNvdW50OiAyNCwgc3VwcG9ydFJhdGU6IDAuMzMgfSxcbiAgICAgIHsgaWQ6ICdCJywgbmFtZTogJ0NpdHkgRHJpdmVycycsIGNvbG9ySGV4OiAnI2U2YTk0NScsIGNvbG9ySW50OiAweGU2YTk0NSwgY291bnQ6IDYwLCBzdXBwb3J0UmF0ZTogMC40NSB9LFxuICAgICAgeyBpZDogJ0MnLCBuYW1lOiAnQ3ljbGlzdHMgJiBXYWxrZXJzJywgY29sb3JIZXg6ICcjOWQ4ZGYxJywgY29sb3JJbnQ6IDB4OWQ4ZGYxLCBjb3VudDogMzYsIHN1cHBvcnRSYXRlOiAwLjgzIH0sXG4gICAgXSxcbiAgICBob3RzcG90UmVjdDogeyBjb2wwOiAwLCByb3cwOiAwLCBjb2wxOiAxMSwgcm93MTogOSwgbGFiZWw6ICdGdWxsIFN0cmF0aWZpZWQgRnJhbWUnIH0sXG4gICAgcXVlc3Rpb25TZWdtZW50czogW1xuICAgICAgeyBraW5kOiAnc3RhdGljJywgdGV4dDogJ1Nob3VsZCB0aGUgY2l0eSBhcHByb3ZlICcgfSxcbiAgICAgIHtcbiAgICAgICAga2luZDogJ2VkaXRhYmxlJyxcbiAgICAgICAgaWQ6ICdjNF9wMScsXG4gICAgICAgIHJlYXNvbjogJ0luZmxhbW1hdG9yeSB3b3JkaW5nIGV4YWdnZXJhdGVzIHJvYWQgaW1wYWN0JyxcbiAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgIHsgdGV4dDogJ3JlY2tsZXNzIGxhbmUgY2xvc3VyZXMgZm9yIGN5Y2xpc3RzJywgdG9uZTogJ2JpYXNlZCcsIGJpYXNUYWc6ICdJbmZsYW1tYXRvcnknIH0sXG4gICAgICAgICAgeyB0ZXh0OiAnY29udHJvdmVyc2lhbCBjYXItbGFuZSByZW1vdmFscycsIHRvbmU6ICdzbGFudGVkJywgYmlhc1RhZzogJ05lZ2F0aXZlIHNsYW50JyB9LFxuICAgICAgICAgIHsgdGV4dDogJ3Byb3RlY3RlZCBiaWtlIGxhbmVzIG9uIE1haW4gU3RyZWV0JywgdG9uZTogJ25ldXRyYWwnLCBiaWFzVGFnOiAnTmV1dHJhbCcgfSxcbiAgICAgICAgXSxcbiAgICAgIH0sXG4gICAgICB7IGtpbmQ6ICdzdGF0aWMnLCB0ZXh0OiAnICcgfSxcbiAgICAgIHtcbiAgICAgICAga2luZDogJ2VkaXRhYmxlJyxcbiAgICAgICAgaWQ6ICdjNF9wMicsXG4gICAgICAgIHJlYXNvbjogJ0Fzc2VydHMgdW5wcm92ZW4gZWNvbm9taWMgaGFybSBpbnNpZGUgdGhlIHF1ZXN0aW9uJyxcbiAgICAgICAgb3B0aW9uczogW1xuICAgICAgICAgIHsgdGV4dDogJ2V2ZW4gdGhvdWdoIHRoZXkgd2lsbCBodXJ0IGxvY2FsIHNob3BzJywgdG9uZTogJ2JpYXNlZCcsIGJpYXNUYWc6ICdMb2FkZWQgYXNzdW1wdGlvbicgfSxcbiAgICAgICAgICB7IHRleHQ6ICdkZXNwaXRlIG1lcmNoYW50IHBhcmtpbmcgd29ycmllcycsIHRvbmU6ICdzbGFudGVkJywgYmlhc1RhZzogJ09uZS1zaWRlZCcgfSxcbiAgICAgICAgICB7IHRleHQ6ICdyZXBsYWNpbmcgMTggc3RyZWV0IHBhcmtpbmcgc3BhY2VzIHdpdGggYmlrZSBjb3JyaWRvcnMnLCB0b25lOiAnbmV1dHJhbCcsIGJpYXNUYWc6ICdGYWN0dWFsJyB9LFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHsga2luZDogJ3N0YXRpYycsIHRleHQ6ICc/JyB9LFxuICAgIF0sXG4gICAgYmFsYW5jZWRIZWFkbGluZTogJzU0JSBCYWNrIFByb3RlY3RlZCBNYWluIFN0cmVldCBCaWtlIExhbmVzIGluIFJpZ29yb3VzIENpdHkgUG9sbCcsXG4gICAgYmFsYW5jZWREZWNrOiAnVGhlIENpdmljIE1vYmlsaXR5IE9mZmljZVx1MjAxOXMgc3RyYXRpZmllZCByYW5kb20gZGVzaWduIGhlbGQgdGlnaHQgbWFyZ2luIG9mIGVycm9yIG9uY2UgbG9hZGVkIHBocmFzaW5nIHdhcyBuZXV0cmFsaXplZCBieSBJbnN0aXR1dGUgYXVkaXRvcnMuJyxcbiAgICBza2V3ZWRIZWFkbGluZTogJ0F1ZGl0IFN0dW1ibGUgRGVsYXlzIFZhbGlkIE1vYmlsaXR5IFBvbGxcdTIwMTRPciBQcmludHMgU2xhbnRlZCBQcm9tcHQnLFxuICAgIHNrZXdlZERlY2s6ICdOb3RlOiBUaGUgcHJvcG9zZWQgU3RyYXRpZmllZCBSYW5kb20gcGxhbiB3YXMgYWxyZWFkeSBzdGF0aXN0aWNhbGx5IHNvdW5kLCBidXQgdGhlIGRyYWZ0IHdvcmRpbmcgbmVlZGVkIG5ldXRyYWxpemF0aW9uLicsXG4gICAgcmV0cmFjdGlvblJlYXNvblNhbXBsaW5nOiAnV2F0Y2ggY2xvc2VseSEgVGhlIHByb3Bvc2VkIFN0cmF0aWZpZWQgUmFuZG9tIHBsYW4gd2FzIGFscmVhZHkgdW5iaWFzZWRcdTIwMTRzaW11bGF0ZSBmaXJzdCB0byB2ZXJpZnkgYmVmb3JlIGZsYWdnaW5nIScsXG4gICAgcmV0cmFjdGlvblJlYXNvblF1ZXN0aW9uOiAnRXZlbiB3aXRoIGEgZ3JlYXQgc2FtcGxlLCBsb2FkZWQgcGhyYXNlcyAoXCJyZWNrbGVzcyBsYW5lIGNsb3N1cmVzXCIgLyBcImh1cnQgbG9jYWwgc2hvcHNcIikgaW52YWxpZGF0ZSB0aGUgc3VydmV5IHJlc3VsdHMuJyxcbiAgfSxcbiAge1xuICAgIGlkOiA1LFxuICAgIHRpdGxlOiAnTmF0aW9uYWwgWW91dGggQ3VyZmV3JyxcbiAgICBhZ2VuY3k6ICdOYXRpb25hbCBDaXZpYyBQb2xsJyxcbiAgICBlZGl0aW9uTGFiZWw6ICdGUk9OVCBQQUdFIExFQUQgXHUyMDIyIDY6MTUgQU0gRklOQUwnLFxuICAgIHRpbWVMaW1pdFNlYzogMTAwLFxuICAgIHByb3Bvc2VkTWV0aG9kOiAndm9sdW50YXJ5JyxcbiAgICBwcm9wb3NlZExhYmVsOiAnVm9sdW50YXJ5IE9ubGluZSBQb2xsJyxcbiAgICBwcm9wb3NlZERldGFpbDogJ1ZpcmFsIHNvY2lhbC1tZWRpYSBvcHQtaW4gd2lkZ2V0IHByb21vdGVkIGJ5IG5pZ2h0LW93bCBmb3J1bXMnLFxuICAgIHByb3Bvc2VkSXNWYWxpZDogZmFsc2UsXG4gICAgcHJlZmVycmVkTWV0aG9kOiAnc3RyYXRpZmllZCcsXG4gICAgc3RyYXRhOiBbXG4gICAgICB7IGlkOiAnQScsIG5hbWU6ICdVcmJhbiBSZXNpZGVudHMnLCBjb2xvckhleDogJyM0YmMwYzgnLCBjb2xvckludDogMHg0YmMwYzgsIGNvdW50OiA0OCwgc3VwcG9ydFJhdGU6IDAuMzUgfSxcbiAgICAgIHsgaWQ6ICdCJywgbmFtZTogJ1N1YnVyYmFuIEhvdXNlaG9sZHMnLCBjb2xvckhleDogJyNlNmE5NDUnLCBjb2xvckludDogMHhlNmE5NDUsIGNvdW50OiA0OCwgc3VwcG9ydFJhdGU6IDAuNjcgfSxcbiAgICAgIHsgaWQ6ICdDJywgbmFtZTogJ1J1cmFsIENvbW11bml0aWVzJywgY29sb3JIZXg6ICcjOWQ4ZGYxJywgY29sb3JJbnQ6IDB4OWQ4ZGYxLCBjb3VudDogMjQsIHN1cHBvcnRSYXRlOiAwLjcxIH0sXG4gICAgXSxcbiAgICBob3RzcG90UmVjdDogeyBjb2wwOiAwLCByb3cwOiAwLCBjb2wxOiA0LCByb3cxOiA5LCBsYWJlbDogJ09ubGluZSBPcHQtSW4gQ2x1c3RlcicgfSxcbiAgICBxdWVzdGlvblNlZ21lbnRzOiBbXG4gICAgICB7XG4gICAgICAgIGtpbmQ6ICdlZGl0YWJsZScsXG4gICAgICAgIGlkOiAnYzVfcDEnLFxuICAgICAgICByZWFzb246ICdMZWFkaW5nIGNvbnNlbnN1cyBjbGFpbSBwcmVzc3VyZXMgdGhlIHJlc3BvbmRlbnQnLFxuICAgICAgICBvcHRpb25zOiBbXG4gICAgICAgICAgeyB0ZXh0OiAnTGlrZSBtb3N0IHJlc3BvbnNpYmxlIGNpdGl6ZW5zLCBkbyB5b3UgYmFjaycsIHRvbmU6ICdiaWFzZWQnLCBiaWFzVGFnOiAnU29jaWFsIHByZXNzdXJlJyB9LFxuICAgICAgICAgIHsgdGV4dDogJ1dvdWxkIHlvdSBnZW5lcmFsbHkgbGVhbiB0b3dhcmQnLCB0b25lOiAnc2xhbnRlZCcsIGJpYXNUYWc6ICdTb2Z0IG51ZGdlJyB9LFxuICAgICAgICAgIHsgdGV4dDogJ0RvIHlvdSBzdXBwb3J0IG9yIG9wcG9zZScsIHRvbmU6ICduZXV0cmFsJywgYmlhc1RhZzogJ0JhbGFuY2VkJyB9LFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHsga2luZDogJ3N0YXRpYycsIHRleHQ6ICcgYSAnIH0sXG4gICAgICB7XG4gICAgICAgIGtpbmQ6ICdlZGl0YWJsZScsXG4gICAgICAgIGlkOiAnYzVfcDInLFxuICAgICAgICByZWFzb246ICdMb2FkZWQgbGFiZWwgZnJhbWVzIHRoZSBwb2xpY3kgYXMgYXV0aG9yaXRhcmlhbicsXG4gICAgICAgIG9wdGlvbnM6IFtcbiAgICAgICAgICB7IHRleHQ6ICdoZWF2eS1oYW5kZWQgbWlkbmlnaHQgeW91dGggbG9ja2Rvd24nLCB0b25lOiAnYmlhc2VkJywgYmlhc1RhZzogJ0xvYWRlZCBsYWJlbCcgfSxcbiAgICAgICAgICB7IHRleHQ6ICdzdHJpY3QgbGF0ZS1uaWdodCB0ZWVuIHJlc3RyaWN0aW9uJywgdG9uZTogJ3NsYW50ZWQnLCBiaWFzVGFnOiAnU2xhbnRlZCcgfSxcbiAgICAgICAgICB7IHRleHQ6ICdtdW5pY2lwYWwgMTEgUE0gY3VyZmV3IGZvciBtaW5vcnMgdW5kZXIgMTYnLCB0b25lOiAnbmV1dHJhbCcsIGJpYXNUYWc6ICdOZXV0cmFsJyB9LFxuICAgICAgICBdLFxuICAgICAgfSxcbiAgICAgIHsga2luZDogJ3N0YXRpYycsIHRleHQ6ICcgb24gd2Vla25pZ2h0cz8nIH0sXG4gICAgXSxcbiAgICBiYWxhbmNlZEhlYWRsaW5lOiAnTmF0aW9uYWwgUG9sbDogNTUlIFN1cHBvcnQgMTEgUE0gV2Vla25pZ2h0IEN1cmZldywgV2l0aCBVcmJhbiBTcGxpdCcsXG4gICAgYmFsYW5jZWREZWNrOiAnUmVwbGFjaW5nIGEgdmlyYWwgb25saW5lIG9wdC1pbiBwb2xsIHdpdGggYSBuYXRpb25hbCBzdHJhdGlmaWVkIHJhbmRvbSBzYW1wbGUgZGVsaXZlcmVkIGEgYmFsYW5jZWQgZnJvbnQtcGFnZSBwb3J0cmFpdCBvZiB1cmJhbiwgc3VidXJiYW4sIGFuZCBydXJhbCB2aWV3cy4nLFxuICAgIHNrZXdlZEhlYWRsaW5lOiAnTmF0aW9uYWwgUG9sbCBDbGFpbXMgODYlIE9wcG9zZSBZb3V0aCBDdXJmZXdcdTIwMTRSZXRyYWN0ZWQgV2l0aGluIEhvdXJzJyxcbiAgICBza2V3ZWREZWNrOiAnU2VsZi1zZWxlY3RlZCBvbmxpbmUgcmVzcG9uZGVudHMgZmxvb2RlZCB0aGUgdm9sdW50YXJ5IHBvbGwgd2lkZ2V0LCBlbWJhcnJhc3NpbmcgdGhlIEluc3RpdHV0ZSBvbiB0aGUgbW9ybmluZyBmcm9udCBwYWdlLicsXG4gICAgcmV0cmFjdGlvblJlYXNvblNhbXBsaW5nOiAnVm9sdW50YXJ5IG9ubGluZSBvcHQtaW4gcG9sbHMgY2Fubm90IHJlcHJlc2VudCB0aGUgbmF0aW9uXHUyMDE0U3RyYXRpZmllZCBvciBTaW1wbGUgUmFuZG9tIHNhbXBsaW5nIGlzIHJlcXVpcmVkLicsXG4gICAgcmV0cmFjdGlvblJlYXNvblF1ZXN0aW9uOiAnU29jaWFsLXByZXNzdXJlIHBocmFzaW5nIChcInJlc3BvbnNpYmxlIGNpdGl6ZW5zXCIpIGFuZCBsb2FkZWQgbGFiZWxzIChcImxvY2tkb3duXCIpIGRpc3RvcnRlZCByZXNwb25zZXMuJyxcbiAgfSxcbl07XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgR1JJRF9DT0xTLCBHUklEX1JPV1MgfSBmcm9tICcuLi9zaW11bGF0aW9uL3NhbXBsaW5nJztcbmltcG9ydCB0eXBlIHsgRHJhd1Jlc3VsdCwgUG9wdWxhdGlvbkRvdCwgU2FtcGxpbmdNZXRob2QsIFN1cnZleUNhc2UgfSBmcm9tICcuLi90eXBlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgR3JpZFZpZXdwb3J0UmVjdCB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB3aWR0aDogbnVtYmVyO1xuICBoZWlnaHQ6IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIERvdFZpc3VhbFN0YXRlIHtcbiAgc2NhbGU6IG51bWJlcjtcbiAgdGFyZ2V0U2NhbGU6IG51bWJlcjtcbiAgc2VsZWN0ZWQ6IGJvb2xlYW47XG4gIHJldmVhbERlbGF5OiBudW1iZXI7XG4gIHJldmVhbGVkOiBib29sZWFuO1xuICBwdWxzZVBoYXNlOiBudW1iZXI7XG59XG5cbmV4cG9ydCBjbGFzcyBEZXNrU2NlbmUgZXh0ZW5kcyBQaGFzZXIuU2NlbmUge1xuICBwcml2YXRlIGJnSW1hZ2U/OiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgZ3JpZEdyYXBoaWNzPzogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIG92ZXJsYXlHcmFwaGljcz86IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBzdGFtcFNwcml0ZT86IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSB6b25lTGFiZWw/OiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcblxuICBwcml2YXRlIGRvdHM6IFBvcHVsYXRpb25Eb3RbXSA9IFtdO1xuICBwcml2YXRlIGRvdFN0YXRlczogRG90VmlzdWFsU3RhdGVbXSA9IFtdO1xuICBwcml2YXRlIGFjdGl2ZUNhc2U6IFN1cnZleUNhc2UgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBhY3RpdmVNZXRob2Q6IFNhbXBsaW5nTWV0aG9kIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZ3JpZFJlY3Q6IEdyaWRWaWV3cG9ydFJlY3QgPSB7IHg6IDQwLCB5OiAxNjAsIHdpZHRoOiA1MjAsIGhlaWdodDogMzIwIH07XG4gIHByaXZhdGUgZGVtb01vZGUgPSB0cnVlO1xuICBwcml2YXRlIGRlbW9UaW1lciA9IDA7XG4gIHByaXZhdGUgYW5pbUVsYXBzZWQgPSAwO1xuICBwcml2YXRlIG9uRG90VGlja0NiPzogKHN0ZXA6IG51bWJlcikgPT4gdm9pZDtcbiAgcHJpdmF0ZSBvbkRyYXdDb21wbGV0ZUNiPzogKCkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBwZW5kaW5nQ29tcGxldGUgPSBmYWxzZTtcbiAgcHJpdmF0ZSBtYXhSZXZlYWxEZWxheSA9IDA7XG4gIHByaXZhdGUgcmV2ZWFsVGlja0NvdW50ID0gMDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcih7IGtleTogJ0Rlc2tTY2VuZScgfSk7XG4gIH1cblxuICBwdWJsaWMgc2V0Q2FsbGJhY2tzKG9uRG90VGljazogKHN0ZXA6IG51bWJlcikgPT4gdm9pZCwgb25EcmF3Q29tcGxldGU6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICB0aGlzLm9uRG90VGlja0NiID0gb25Eb3RUaWNrO1xuICAgIHRoaXMub25EcmF3Q29tcGxldGVDYiA9IG9uRHJhd0NvbXBsZXRlO1xuICB9XG5cbiAgcHVibGljIHByZWxvYWQoKTogdm9pZCB7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdkZXNrX2JnJywgJ2Fzc2V0cy9iYWNrZ3JvdW5kcy9kZXNrX2JnLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnc3RhbXBfYXBwcm92ZWQnLCAnYXNzZXRzL3Nwcml0ZXMvc3RhbXBfYXBwcm92ZWQucG5nJyk7XG4gIH1cblxuICBwdWJsaWMgY3JlYXRlKCk6IHZvaWQge1xuICAgIHRoaXMuYmdJbWFnZSA9IHRoaXMuYWRkLmltYWdlKDAsIDAsICdkZXNrX2JnJykuc2V0T3JpZ2luKDAuNSwgMC41KS5zZXREZXB0aCgwKTtcbiAgICB0aGlzLmdyaWRHcmFwaGljcyA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoNSk7XG4gICAgdGhpcy5vdmVybGF5R3JhcGhpY3MgPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDYpO1xuXG4gICAgdGhpcy56b25lTGFiZWwgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMCwgMCwgJycsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1NwYWNlTW9ubywgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6ICcxMXB4JyxcbiAgICAgICAgY29sb3I6ICcjZmZkMDg1JyxcbiAgICAgICAgYmFja2dyb3VuZENvbG9yOiAncmdiYSgxNSwgMjMsIDM4LCAwLjg1KScsXG4gICAgICAgIHBhZGRpbmc6IHsgeDogNiwgeTogMyB9LFxuICAgICAgfSlcbiAgICAgIC5zZXREZXB0aCg4KVxuICAgICAgLnNldFZpc2libGUoZmFsc2UpO1xuXG4gICAgdGhpcy5zdGFtcFNwcml0ZSA9IHRoaXMuYWRkXG4gICAgICAuaW1hZ2UoMCwgMCwgJ3N0YW1wX2FwcHJvdmVkJylcbiAgICAgIC5zZXREZXB0aCgyMClcbiAgICAgIC5zZXRBbHBoYSgwKVxuICAgICAgLnNldFNjYWxlKDAuNTUpO1xuXG4gICAgdGhpcy5oYW5kbGVSZXNpemUodGhpcy5zY2FsZS53aWR0aCwgdGhpcy5zY2FsZS5oZWlnaHQpO1xuICAgIHRoaXMuc2NhbGUub24oJ3Jlc2l6ZScsIHRoaXMub25TY2FsZVJlc2l6ZSwgdGhpcyk7XG4gICAgdGhpcy5ldmVudHMub25jZShQaGFzZXIuU2NlbmVzLkV2ZW50cy5TSFVURE9XTiwgKCkgPT4ge1xuICAgICAgdGhpcy5zY2FsZS5vZmYoJ3Jlc2l6ZScsIHRoaXMub25TY2FsZVJlc2l6ZSwgdGhpcyk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIG9uU2NhbGVSZXNpemUoZ2FtZVNpemU6IFBoYXNlci5TdHJ1Y3RzLlNpemUpOiB2b2lkIHtcbiAgICB0aGlzLmhhbmRsZVJlc2l6ZShnYW1lU2l6ZS53aWR0aCwgZ2FtZVNpemUuaGVpZ2h0KTtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlUmVzaXplKHc6IG51bWJlciwgaDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmJnSW1hZ2UpIHJldHVybjtcbiAgICB0aGlzLmJnSW1hZ2Uuc2V0UG9zaXRpb24odyAqIDAuNSwgaCAqIDAuNSk7XG4gICAgY29uc3Qgc2NhbGVYID0gdyAvIHRoaXMuYmdJbWFnZS53aWR0aDtcbiAgICBjb25zdCBzY2FsZVkgPSBoIC8gdGhpcy5iZ0ltYWdlLmhlaWdodDtcbiAgICB0aGlzLmJnSW1hZ2Uuc2V0U2NhbGUoTWF0aC5tYXgoc2NhbGVYLCBzY2FsZVkpKTtcbiAgICB0aGlzLnN5bmNHcmlkUmVjdEZyb21Eb20oKTtcbiAgfVxuXG4gIHB1YmxpYyBzeW5jR3JpZFJlY3RGcm9tRG9tKCk6IHZvaWQge1xuICAgIGNvbnN0IHNsb3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ3JpZC1zdGFnZS1zbG90Jyk7XG4gICAgaWYgKHNsb3QgJiYgIXRoaXMuZGVtb01vZGUpIHtcbiAgICAgIGNvbnN0IHJlY3QgPSBzbG90LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgaWYgKHJlY3Qud2lkdGggPiA0MCAmJiByZWN0LmhlaWdodCA+IDQwKSB7XG4gICAgICAgIHRoaXMuZ3JpZFJlY3QgPSB7XG4gICAgICAgICAgeDogcmVjdC5sZWZ0LFxuICAgICAgICAgIHk6IHJlY3QudG9wLFxuICAgICAgICAgIHdpZHRoOiByZWN0LndpZHRoLFxuICAgICAgICAgIGhlaWdodDogcmVjdC5oZWlnaHQsXG4gICAgICAgIH07XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgLy8gQ2VudGVyZWQgZnVsbC1ibGVlZCBhbWJpZW50IGdyaWQgZHVyaW5nIFRpdGxlIFNjcmVlblxuICAgIGNvbnN0IHcgPSB0aGlzLnNjYWxlLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLnNjYWxlLmhlaWdodDtcbiAgICBjb25zdCBndyA9IE1hdGgubWluKHcgKiAwLjcyLCA3NjApO1xuICAgIGNvbnN0IGdoID0gTWF0aC5taW4oaCAqIDAuNjIsIDQyMCk7XG4gICAgdGhpcy5ncmlkUmVjdCA9IHtcbiAgICAgIHg6ICh3IC0gZ3cpICogMC41LFxuICAgICAgeTogKGggLSBnaCkgKiAwLjUsXG4gICAgICB3aWR0aDogZ3csXG4gICAgICBoZWlnaHQ6IGdoLFxuICAgIH07XG4gIH1cblxuICBwdWJsaWMgc2V0RGVtb01vZGUoZW5hYmxlZDogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuZGVtb01vZGUgPSBlbmFibGVkO1xuICAgIHRoaXMuc3luY0dyaWRSZWN0RnJvbURvbSgpO1xuICAgIGlmIChlbmFibGVkICYmIHRoaXMuem9uZUxhYmVsKSB7XG4gICAgICB0aGlzLnpvbmVMYWJlbC5zZXRWaXNpYmxlKGZhbHNlKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgbG9hZFBvcHVsYXRpb24oc3VydmV5Q2FzZTogU3VydmV5Q2FzZSwgZG90czogUG9wdWxhdGlvbkRvdFtdKTogdm9pZCB7XG4gICAgdGhpcy5hY3RpdmVDYXNlID0gc3VydmV5Q2FzZTtcbiAgICB0aGlzLmRvdHMgPSBkb3RzO1xuICAgIHRoaXMuYWN0aXZlTWV0aG9kID0gbnVsbDtcbiAgICB0aGlzLnBlbmRpbmdDb21wbGV0ZSA9IGZhbHNlO1xuICAgIHRoaXMuZG90U3RhdGVzID0gZG90cy5tYXAoKGQpID0+ICh7XG4gICAgICBzY2FsZTogMC43NSxcbiAgICAgIHRhcmdldFNjYWxlOiAxLFxuICAgICAgc2VsZWN0ZWQ6IGZhbHNlLFxuICAgICAgcmV2ZWFsRGVsYXk6IDAsXG4gICAgICByZXZlYWxlZDogZmFsc2UsXG4gICAgICBwdWxzZVBoYXNlOiAoZC5jb2wgKiAwLjQ1ICsgZC5yb3cgKiAwLjM1KSAlIChNYXRoLlBJICogMiksXG4gICAgfSkpO1xuICAgIGlmICh0aGlzLnpvbmVMYWJlbCkgdGhpcy56b25lTGFiZWwuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgdGhpcy5zeW5jR3JpZFJlY3RGcm9tRG9tKCk7XG4gIH1cblxuICBwdWJsaWMgYW5pbWF0ZURyYXcoZHJhdzogRHJhd1Jlc3VsdCk6IHZvaWQge1xuICAgIHRoaXMuYWN0aXZlTWV0aG9kID0gZHJhdy5tZXRob2Q7XG4gICAgdGhpcy5hbmltRWxhcHNlZCA9IDA7XG4gICAgdGhpcy5yZXZlYWxUaWNrQ291bnQgPSAwO1xuICAgIHRoaXMucGVuZGluZ0NvbXBsZXRlID0gdHJ1ZTtcblxuICAgIGNvbnN0IHNlbGVjdGVkT3JkZXIgPSBuZXcgTWFwPG51bWJlciwgbnVtYmVyPigpO1xuICAgIGRyYXcuc2VsZWN0ZWRJbmRpY2VzLmZvckVhY2goKGRvdElkeCwgb3JkZXIpID0+IHNlbGVjdGVkT3JkZXIuc2V0KGRvdElkeCwgb3JkZXIpKTtcblxuICAgIGNvbnN0IHN0YWdnZXJTZWMgPSAwLjAyNDtcbiAgICB0aGlzLm1heFJldmVhbERlbGF5ID0gZHJhdy5zZWxlY3RlZEluZGljZXMubGVuZ3RoICogc3RhZ2dlclNlYyArIDAuMDg7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRoaXMuZG90U3RhdGVzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBvcmRlciA9IHNlbGVjdGVkT3JkZXIuZ2V0KGkpO1xuICAgICAgY29uc3Qgc3QgPSB0aGlzLmRvdFN0YXRlc1tpXTtcbiAgICAgIGlmIChvcmRlciAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICAgIHN0LnNlbGVjdGVkID0gdHJ1ZTtcbiAgICAgICAgc3QucmV2ZWFsZWQgPSBmYWxzZTtcbiAgICAgICAgc3QucmV2ZWFsRGVsYXkgPSBvcmRlciAqIHN0YWdnZXJTZWM7XG4gICAgICAgIHN0LnRhcmdldFNjYWxlID0gMS4zMjtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHN0LnNlbGVjdGVkID0gZmFsc2U7XG4gICAgICAgIHN0LnJldmVhbGVkID0gZmFsc2U7XG4gICAgICAgIHN0LnJldmVhbERlbGF5ID0gMDtcbiAgICAgICAgc3QudGFyZ2V0U2NhbGUgPSAwLjc4O1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBwbGF5U3RhbXBFZmZlY3QoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnN0YW1wU3ByaXRlKSByZXR1cm47XG4gICAgY29uc3QgY3ggPSB0aGlzLmdyaWRSZWN0LnggKyB0aGlzLmdyaWRSZWN0LndpZHRoICogMC41O1xuICAgIGNvbnN0IGN5ID0gdGhpcy5ncmlkUmVjdC55ICsgdGhpcy5ncmlkUmVjdC5oZWlnaHQgKiAwLjU7XG4gICAgdGhpcy5zdGFtcFNwcml0ZS5zZXRQb3NpdGlvbihjeCwgY3kgLSAzMCkuc2V0QWxwaGEoMC45NSkuc2V0U2NhbGUoMC43NSkuc2V0QW5nbGUoLTEyKTtcbiAgICB0aGlzLnR3ZWVucy5raWxsVHdlZW5zT2YodGhpcy5zdGFtcFNwcml0ZSk7XG4gICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgIHRhcmdldHM6IHRoaXMuc3RhbXBTcHJpdGUsXG4gICAgICB5OiBjeSxcbiAgICAgIHNjYWxlOiAwLjQ4LFxuICAgICAgZHVyYXRpb246IDE0MCxcbiAgICAgIGVhc2U6ICdDdWJpYy5lYXNlSW4nLFxuICAgICAgb25Db21wbGV0ZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgICAgIHRhcmdldHM6IHRoaXMuc3RhbXBTcHJpdGUsXG4gICAgICAgICAgYWxwaGE6IDAsXG4gICAgICAgICAgZHVyYXRpb246IDQyMCxcbiAgICAgICAgICBkZWxheTogMTgwLFxuICAgICAgICAgIGVhc2U6ICdTaW5lLmVhc2VPdXQnLFxuICAgICAgICB9KTtcbiAgICAgIH0sXG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlKF90aW1lOiBudW1iZXIsIGRlbHRhTXM6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oZGVsdGFNcyAvIDEwMDAsIDAuMDUpO1xuICAgIHRoaXMuc3luY0dyaWRSZWN0RnJvbURvbSgpO1xuXG4gICAgaWYgKHRoaXMuZGVtb01vZGUgJiYgdGhpcy5kb3RzLmxlbmd0aCA+IDApIHtcbiAgICAgIHRoaXMuZGVtb1RpbWVyICs9IGR0O1xuICAgICAgaWYgKHRoaXMuZGVtb1RpbWVyID4gMi42KSB7XG4gICAgICAgIHRoaXMuZGVtb1RpbWVyID0gMDtcbiAgICAgICAgLy8gR2VudGxlIGFtYmllbnQgcmFuZG9tIGhpZ2hsaWdodCB3YXZlIG9uIHRpdGxlIHNjcmVlblxuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRoaXMuZG90U3RhdGVzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgICAgY29uc3QgcGljayA9IE1hdGgucmFuZG9tKCkgPCAwLjI7XG4gICAgICAgICAgdGhpcy5kb3RTdGF0ZXNbaV0uc2VsZWN0ZWQgPSBwaWNrO1xuICAgICAgICAgIHRoaXMuZG90U3RhdGVzW2ldLnJldmVhbGVkID0gcGljaztcbiAgICAgICAgICB0aGlzLmRvdFN0YXRlc1tpXS50YXJnZXRTY2FsZSA9IHBpY2sgPyAxLjI1IDogMC44NTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIGlmICh0aGlzLnBlbmRpbmdDb21wbGV0ZSkge1xuICAgICAgdGhpcy5hbmltRWxhcHNlZCArPSBkdDtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy5kb3RTdGF0ZXMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgY29uc3Qgc3QgPSB0aGlzLmRvdFN0YXRlc1tpXTtcbiAgICAgICAgaWYgKHN0LnNlbGVjdGVkICYmICFzdC5yZXZlYWxlZCAmJiB0aGlzLmFuaW1FbGFwc2VkID49IHN0LnJldmVhbERlbGF5KSB7XG4gICAgICAgICAgc3QucmV2ZWFsZWQgPSB0cnVlO1xuICAgICAgICAgIHN0LnNjYWxlID0gMS42NTtcbiAgICAgICAgICB0aGlzLnJldmVhbFRpY2tDb3VudCsrO1xuICAgICAgICAgIGlmICh0aGlzLnJldmVhbFRpY2tDb3VudCAlIDIgPT09IDEpIHtcbiAgICAgICAgICAgIHRoaXMub25Eb3RUaWNrQ2I/Lih0aGlzLnJldmVhbFRpY2tDb3VudCk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5hbmltRWxhcHNlZCA+PSB0aGlzLm1heFJldmVhbERlbGF5KSB7XG4gICAgICAgIHRoaXMucGVuZGluZ0NvbXBsZXRlID0gZmFsc2U7XG4gICAgICAgIHRoaXMub25EcmF3Q29tcGxldGVDYj8uKCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy5kcmF3UG9wdWxhdGlvbkdyaWQoZHQpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UG9wdWxhdGlvbkdyaWQoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5ncmlkR3JhcGhpY3MgfHwgIXRoaXMub3ZlcmxheUdyYXBoaWNzIHx8IHRoaXMuZG90cy5sZW5ndGggPT09IDApIHJldHVybjtcblxuICAgIGNvbnN0IGcgPSB0aGlzLmdyaWRHcmFwaGljcztcbiAgICBjb25zdCBvZyA9IHRoaXMub3ZlcmxheUdyYXBoaWNzO1xuICAgIGcuY2xlYXIoKTtcbiAgICBvZy5jbGVhcigpO1xuXG4gICAgY29uc3QgcGFkWCA9IDE0O1xuICAgIGNvbnN0IHBhZFkgPSAxMjtcbiAgICBjb25zdCBhdmFpbFcgPSBNYXRoLm1heCg4MCwgdGhpcy5ncmlkUmVjdC53aWR0aCAtIHBhZFggKiAyKTtcbiAgICBjb25zdCBhdmFpbEggPSBNYXRoLm1heCg2MCwgdGhpcy5ncmlkUmVjdC5oZWlnaHQgLSBwYWRZICogMik7XG4gICAgY29uc3QgY2VsbFcgPSBhdmFpbFcgLyBHUklEX0NPTFM7XG4gICAgY29uc3QgY2VsbEggPSBhdmFpbEggLyBHUklEX1JPV1M7XG4gICAgY29uc3QgYmFzZVJhZGl1cyA9IE1hdGgubWF4KDMuNSwgTWF0aC5taW4oY2VsbFcsIGNlbGxIKSAqIDAuMzQpO1xuXG4gICAgLy8gU3VidGxlIGJhY2tpbmcgZ3JpZCBsaW5lcyBpbnNpZGUgdGhlIHN0YWdlXG4gICAgZy5saW5lU3R5bGUoMSwgMHg4ZmE4YzgsIHRoaXMuZGVtb01vZGUgPyAwLjA4IDogMC4xMik7XG4gICAgZm9yIChsZXQgYyA9IDA7IGMgPD0gR1JJRF9DT0xTOyBjKyspIHtcbiAgICAgIGNvbnN0IHggPSB0aGlzLmdyaWRSZWN0LnggKyBwYWRYICsgYyAqIGNlbGxXO1xuICAgICAgZy5saW5lQmV0d2Vlbih4LCB0aGlzLmdyaWRSZWN0LnkgKyBwYWRZLCB4LCB0aGlzLmdyaWRSZWN0LnkgKyBwYWRZICsgYXZhaWxIKTtcbiAgICB9XG4gICAgZm9yIChsZXQgciA9IDA7IHIgPD0gR1JJRF9ST1dTOyByKyspIHtcbiAgICAgIGNvbnN0IHkgPSB0aGlzLmdyaWRSZWN0LnkgKyBwYWRZICsgciAqIGNlbGxIO1xuICAgICAgZy5saW5lQmV0d2Vlbih0aGlzLmdyaWRSZWN0LnggKyBwYWRYLCB5LCB0aGlzLmdyaWRSZWN0LnggKyBwYWRYICsgYXZhaWxXLCB5KTtcbiAgICB9XG5cbiAgICAvLyBWaXN1YWwgb3ZlcmxheSBmb3IgU2FtcGxpbmcgTWV0aG9kXG4gICAgaWYgKCF0aGlzLmRlbW9Nb2RlICYmIHRoaXMuYWN0aXZlQ2FzZSAmJiB0aGlzLmFjdGl2ZU1ldGhvZCkge1xuICAgICAgaWYgKHRoaXMuYWN0aXZlTWV0aG9kID09PSAnY29udmVuaWVuY2UnKSB7XG4gICAgICAgIGNvbnN0IGhyID0gdGhpcy5hY3RpdmVDYXNlLmhvdHNwb3RSZWN0O1xuICAgICAgICBjb25zdCByeCA9IHRoaXMuZ3JpZFJlY3QueCArIHBhZFggKyBoci5jb2wwICogY2VsbFcgLSAyO1xuICAgICAgICBjb25zdCByeSA9IHRoaXMuZ3JpZFJlY3QueSArIHBhZFkgKyBoci5yb3cwICogY2VsbEggLSAyO1xuICAgICAgICBjb25zdCBydyA9IChoci5jb2wxIC0gaHIuY29sMCArIDEpICogY2VsbFcgKyA0O1xuICAgICAgICBjb25zdCByaCA9IChoci5yb3cxIC0gaHIucm93MCArIDEpICogY2VsbEggKyA0O1xuICAgICAgICBvZy5maWxsU3R5bGUoMHhlNjlkMzUsIDAuMTQpO1xuICAgICAgICBvZy5maWxsUm91bmRlZFJlY3QocngsIHJ5LCBydywgcmgsIDYpO1xuICAgICAgICBvZy5saW5lU3R5bGUoMiwgMHhlNjlkMzUsIDAuODUpO1xuICAgICAgICBvZy5zdHJva2VSb3VuZGVkUmVjdChyeCwgcnksIHJ3LCByaCwgNik7XG4gICAgICAgIHRoaXMuem9uZUxhYmVsPy5zZXRUZXh0KGhyLmxhYmVsKS5zZXRQb3NpdGlvbihyeCArIDQsIE1hdGgubWF4KHRoaXMuZ3JpZFJlY3QueSAtIDIsIHJ5IC0gMTQpKS5zZXRWaXNpYmxlKHRydWUpO1xuICAgICAgfSBlbHNlIGlmICh0aGlzLmFjdGl2ZU1ldGhvZCA9PT0gJ3N0cmF0aWZpZWQnKSB7XG4gICAgICAgIC8vIERyYXcgY3Jpc3Agc3RyYXR1bSBkaXZpZGVyIGJhbmRzXG4gICAgICAgIGNvbnN0IFtzQSwgc0JdID0gdGhpcy5hY3RpdmVDYXNlLnN0cmF0YTtcbiAgICAgICAgY29uc3QgY29sQUVuZCA9IHNBLmNvdW50IC8gR1JJRF9ST1dTO1xuICAgICAgICBjb25zdCBjb2xCRW5kID0gKHNBLmNvdW50ICsgc0IuY291bnQpIC8gR1JJRF9ST1dTO1xuICAgICAgICBvZy5saW5lU3R5bGUoMiwgMHg3OWViYzIsIDAuNzIpO1xuICAgICAgICBjb25zdCB4MSA9IHRoaXMuZ3JpZFJlY3QueCArIHBhZFggKyBjb2xBRW5kICogY2VsbFc7XG4gICAgICAgIGNvbnN0IHgyID0gdGhpcy5ncmlkUmVjdC54ICsgcGFkWCArIGNvbEJFbmQgKiBjZWxsVztcbiAgICAgICAgb2cubGluZUJldHdlZW4oeDEsIHRoaXMuZ3JpZFJlY3QueSArIHBhZFkgLSAyLCB4MSwgdGhpcy5ncmlkUmVjdC55ICsgcGFkWSArIGF2YWlsSCArIDIpO1xuICAgICAgICBvZy5saW5lQmV0d2Vlbih4MiwgdGhpcy5ncmlkUmVjdC55ICsgcGFkWSAtIDIsIHgyLCB0aGlzLmdyaWRSZWN0LnkgKyBwYWRZICsgYXZhaWxIICsgMik7XG4gICAgICAgIHRoaXMuem9uZUxhYmVsXG4gICAgICAgICAgPy5zZXRUZXh0KCdQcm9wb3J0aW9uYWwgU3RyYXR1bSBCYW5kcycpXG4gICAgICAgICAgLnNldFBvc2l0aW9uKHRoaXMuZ3JpZFJlY3QueCArIHBhZFggKyA0LCB0aGlzLmdyaWRSZWN0LnkgLSAyKVxuICAgICAgICAgIC5zZXRWaXNpYmxlKHRydWUpO1xuICAgICAgfSBlbHNlIGlmICh0aGlzLmFjdGl2ZU1ldGhvZCA9PT0gJ3ZvbHVudGFyeScpIHtcbiAgICAgICAgdGhpcy56b25lTGFiZWxcbiAgICAgICAgICA/LnNldFRleHQoJ1NlbGYtU2VsZWN0ZWQgVm9jYWwgUmVzcG9uZGVudHMnKVxuICAgICAgICAgIC5zZXRQb3NpdGlvbih0aGlzLmdyaWRSZWN0LnggKyBwYWRYICsgNCwgdGhpcy5ncmlkUmVjdC55IC0gMilcbiAgICAgICAgICAuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuem9uZUxhYmVsXG4gICAgICAgICAgPy5zZXRUZXh0KCdVbmlmb3JtIFJhbmRvbSBEcmF3IChFdmVyeSBEb3QgRXF1YWwgQ2hhbmNlKScpXG4gICAgICAgICAgLnNldFBvc2l0aW9uKHRoaXMuZ3JpZFJlY3QueCArIHBhZFggKyA0LCB0aGlzLmdyaWRSZWN0LnkgLSAyKVxuICAgICAgICAgIC5zZXRWaXNpYmxlKHRydWUpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnpvbmVMYWJlbD8uc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgfVxuXG4gICAgY29uc3QgaGFzQWN0aXZlRHJhdyA9IHRoaXMuYWN0aXZlTWV0aG9kICE9PSBudWxsIHx8IHRoaXMuZGVtb01vZGU7XG5cbiAgICAvLyBSZW5kZXIgYWxsIDEyMCBwb3B1bGF0aW9uIGRvdHNcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRoaXMuZG90cy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgZCA9IHRoaXMuZG90c1tpXTtcbiAgICAgIGNvbnN0IHN0ID0gdGhpcy5kb3RTdGF0ZXNbaV07XG4gICAgICBzdC5wdWxzZVBoYXNlICs9IGR0ICogMi40O1xuICAgICAgc3Quc2NhbGUgKz0gKHN0LnRhcmdldFNjYWxlIC0gc3Quc2NhbGUpICogTWF0aC5taW4oMSwgZHQgKiAxMik7XG5cbiAgICAgIGNvbnN0IGN4ID0gdGhpcy5ncmlkUmVjdC54ICsgcGFkWCArIChkLmNvbCArIDAuNSkgKiBjZWxsVztcbiAgICAgIGNvbnN0IGN5ID0gdGhpcy5ncmlkUmVjdC55ICsgcGFkWSArIChkLnJvdyArIDAuNSkgKiBjZWxsSDtcbiAgICAgIGNvbnN0IGJyZWF0aCA9IDEgKyBNYXRoLnNpbihzdC5wdWxzZVBoYXNlKSAqIDAuMDQ7XG4gICAgICBjb25zdCByID0gYmFzZVJhZGl1cyAqIHN0LnNjYWxlICogYnJlYXRoO1xuXG4gICAgICBjb25zdCBpc1NlbGVjdGVkTm93ID0gc3Quc2VsZWN0ZWQgJiYgc3QucmV2ZWFsZWQ7XG4gICAgICBjb25zdCBhbHBoYSA9IHRoaXMuZGVtb01vZGVcbiAgICAgICAgPyBpc1NlbGVjdGVkTm93XG4gICAgICAgICAgPyAwLjlcbiAgICAgICAgICA6IDAuMzJcbiAgICAgICAgOiBoYXNBY3RpdmVEcmF3XG4gICAgICAgICAgPyBpc1NlbGVjdGVkTm93XG4gICAgICAgICAgICA/IDEuMFxuICAgICAgICAgICAgOiAwLjM0XG4gICAgICAgICAgOiAwLjg4O1xuXG4gICAgICAvLyBTZWxlY3Rpb24gaGFsbyByaW5nXG4gICAgICBpZiAoaXNTZWxlY3RlZE5vdykge1xuICAgICAgICBjb25zdCByaW5nQ29sb3IgPSBkLnN1cHBvcnRzID8gMHg1ZWU2YjUgOiAweGZmN2E3YTtcbiAgICAgICAgb2cubGluZVN0eWxlKDIuMiwgcmluZ0NvbG9yLCAwLjk1KTtcbiAgICAgICAgb2cuc3Ryb2tlQ2lyY2xlKGN4LCBjeSwgciArIDMuMik7XG4gICAgICAgIGlmICh0aGlzLmFjdGl2ZU1ldGhvZCA9PT0gJ3ZvbHVudGFyeScgJiYgZC52b2NhbFdlaWdodCA+PSA2KSB7XG4gICAgICAgICAgb2cubGluZVN0eWxlKDEsIDB4ZmY5ZjQzLCAwLjU1KTtcbiAgICAgICAgICBvZy5zdHJva2VDaXJjbGUoY3gsIGN5LCByICsgNi4yKTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyBNYWluIHN0cmF0dW0tY29sb3JlZCBkb3RcbiAgICAgIGcuZmlsbFN0eWxlKGQuY29sb3JJbnQsIGFscGhhKTtcbiAgICAgIGcuZmlsbENpcmNsZShjeCwgY3ksIHIpO1xuXG4gICAgICAvLyBTdWJ0bGUgaW5uZXIgb3BpbmlvbiBwaXAgKGJyaWdodCBjZW50ZXIgPSBzdXBwb3J0cywgZGFyayBob2xsb3cgPSBvcHBvc2VzKVxuICAgICAgaWYgKCF0aGlzLmRlbW9Nb2RlKSB7XG4gICAgICAgIGlmIChkLnN1cHBvcnRzKSB7XG4gICAgICAgICAgZy5maWxsU3R5bGUoMHhmNGVmZTYsIGlzU2VsZWN0ZWROb3cgPyAwLjk1IDogMC40NSk7XG4gICAgICAgICAgZy5maWxsQ2lyY2xlKGN4LCBjeSwgTWF0aC5tYXgoMS41LCByICogMC4zNCkpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGcuZmlsbFN0eWxlKDB4MGYxNzI2LCBpc1NlbGVjdGVkTm93ID8gMC44MiA6IDAuNDUpO1xuICAgICAgICAgIGcuZmlsbENpcmNsZShjeCwgY3ksIE1hdGgubWF4KDEuNSwgciAqIDAuMzQpKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgRHJhd1Jlc3VsdCwgUG9wdWxhdGlvbkRvdCwgU2FtcGxpbmdNZXRob2QsIFN1cnZleUNhc2UgfSBmcm9tICcuLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBHUklEX0NPTFMgPSAxMjtcbmV4cG9ydCBjb25zdCBHUklEX1JPV1MgPSAxMDtcbmV4cG9ydCBjb25zdCBUT1RBTF9QT1AgPSBHUklEX0NPTFMgKiBHUklEX1JPV1M7IC8vIDEyMFxuZXhwb3J0IGNvbnN0IFNBTVBMRV9TSVpFID0gMjQ7XG5cbi8qKiBTaW1wbGUgTXVsYmVycnkzMiBzZWVkZWQgUFJORyBmb3IgcmVwcm9kdWNpYmxlIGxheW91dHMgJiBzaW11bGF0aW9ucyAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZVJuZyhzZWVkOiBudW1iZXIpOiAoKSA9PiBudW1iZXIge1xuICBsZXQgYSA9IHNlZWQgPj4+IDA7XG4gIHJldHVybiAoKSA9PiB7XG4gICAgYSB8PSAwO1xuICAgIGEgPSAoYSArIDB4NmQyYjc5ZjUpIHwgMDtcbiAgICBsZXQgdCA9IE1hdGguaW11bChhIF4gKGEgPj4+IDE1KSwgMSB8IGEpO1xuICAgIHQgPSAodCArIE1hdGguaW11bCh0IF4gKHQgPj4+IDcpLCA2MSB8IHQpKSBeIHQ7XG4gICAgcmV0dXJuICgodCBeICh0ID4+PiAxNCkpID4+PiAwKSAvIDQyOTQ5NjcyOTY7XG4gIH07XG59XG5cbi8qKlxuICogQnVpbGQgdGhlIDEyMC1kb3QgcG9wdWxhdGlvbiBncmlkIGZvciBhIGdpdmVuIGNhc2UuXG4gKiBEb3RzIGFyZSBhcnJhbmdlZCBzcGF0aWFsbHkgaW4gc3RyYXR1bSBibG9ja3MgKGxlZnQtdG8tcmlnaHQgLyBuZWlnaGJvcmhvb2QgY2x1c3RlcnMpXG4gKiBzbyBDb252ZW5pZW5jZSBhbmQgVm9sdW50YXJ5LVJlc3BvbnNlIGRyYXdzIHZpc2libHkgY2x1c3RlciBpbiBiaWFzZWQgcG9ja2V0cyFcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGJ1aWxkUG9wdWxhdGlvbkdyaWQoc3VydmV5Q2FzZTogU3VydmV5Q2FzZSk6IHtcbiAgZG90czogUG9wdWxhdGlvbkRvdFtdO1xuICB0cnVlU3VwcG9ydFBjdDogbnVtYmVyO1xufSB7XG4gIGNvbnN0IHJuZyA9IGNyZWF0ZVJuZyhzdXJ2ZXlDYXNlLmlkICogOTE4NyArIDEzMzcpO1xuICBjb25zdCBbc0EsIHNCLCBzQ10gPSBzdXJ2ZXlDYXNlLnN0cmF0YTtcblxuICAvLyBBc3NpZ24gc3RyYXRhIGNvbHVtbi1maXJzdCBzbyBTdHJhdHVtIEEgZm9ybXMgYSBjbGVhciBsZWZ0IG5laWdoYm9yaG9vZCxcbiAgLy8gU3RyYXR1bSBCIGZvcm1zIHRoZSBtaWRkbGUgYmVsdCwgYW5kIFN0cmF0dW0gQyBmb3JtcyB0aGUgcmlnaHQgYmVsdC5cbiAgY29uc3Qgc3RyYXR1bVNlcXVlbmNlOiBBcnJheTwnQScgfCAnQicgfCAnQyc+ID0gW107XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgc0EuY291bnQ7IGkrKykgc3RyYXR1bVNlcXVlbmNlLnB1c2goJ0EnKTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBzQi5jb3VudDsgaSsrKSBzdHJhdHVtU2VxdWVuY2UucHVzaCgnQicpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IHNDLmNvdW50OyBpKyspIHN0cmF0dW1TZXF1ZW5jZS5wdXNoKCdDJyk7XG5cbiAgY29uc3Qgc3RyYXR1bU1hcCA9IHsgQTogc0EsIEI6IHNCLCBDOiBzQyB9O1xuXG4gIC8vIFByZS1jb21wdXRlIGV4YWN0IHN1cHBvcnQgYm9vbGVhbnMgcGVyIHN0cmF0dW0gc28gdHJ1ZSBwb3B1bGF0aW9uICUgaXMgcm9jay1zb2xpZFxuICBjb25zdCBzdXBwb3J0UG9vbHM6IFJlY29yZDwnQScgfCAnQicgfCAnQycsIGJvb2xlYW5bXT4gPSB7IEE6IFtdLCBCOiBbXSwgQzogW10gfTtcbiAgKFsnQScsICdCJywgJ0MnXSBhcyBjb25zdCkuZm9yRWFjaCgoaWQpID0+IHtcbiAgICBjb25zdCBkZWYgPSBzdHJhdHVtTWFwW2lkXTtcbiAgICBjb25zdCB5ZXNDb3VudCA9IE1hdGgucm91bmQoZGVmLmNvdW50ICogZGVmLnN1cHBvcnRSYXRlKTtcbiAgICBjb25zdCBhcnI6IGJvb2xlYW5bXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgZGVmLmNvdW50OyBpKyspIGFyci5wdXNoKGkgPCB5ZXNDb3VudCk7XG4gICAgLy8gU2h1ZmZsZSBkZXRlcm1pbmlzdGljYWxseSB3aXRoaW4gc3RyYXR1bVxuICAgIGZvciAobGV0IGkgPSBhcnIubGVuZ3RoIC0gMTsgaSA+IDA7IGktLSkge1xuICAgICAgY29uc3QgaiA9IE1hdGguZmxvb3Iocm5nKCkgKiAoaSArIDEpKTtcbiAgICAgIFthcnJbaV0sIGFycltqXV0gPSBbYXJyW2pdLCBhcnJbaV1dO1xuICAgIH1cbiAgICBzdXBwb3J0UG9vbHNbaWRdID0gYXJyO1xuICB9KTtcblxuICBjb25zdCBwb29sSWR4ID0geyBBOiAwLCBCOiAwLCBDOiAwIH07XG4gIGNvbnN0IGRvdHM6IFBvcHVsYXRpb25Eb3RbXSA9IG5ldyBBcnJheShUT1RBTF9QT1ApO1xuXG4gIC8vIEZpbGwgY29sdW1uLW1ham9yIHNvIHN0cmF0YSBmb3JtIGNvaGVzaXZlIHZlcnRpY2FsIGJhbmRzIG9uIHRoZSAxMngxMCBncmlkXG4gIGxldCBzZXFJZHggPSAwO1xuICBmb3IgKGxldCBjb2wgPSAwOyBjb2wgPCBHUklEX0NPTFM7IGNvbCsrKSB7XG4gICAgZm9yIChsZXQgcm93ID0gMDsgcm93IDwgR1JJRF9ST1dTOyByb3crKykge1xuICAgICAgY29uc3QgaW5kZXggPSByb3cgKiBHUklEX0NPTFMgKyBjb2w7XG4gICAgICBjb25zdCBzdHJhdHVtSWQgPSBzdHJhdHVtU2VxdWVuY2Vbc2VxSWR4KytdID8/ICdDJztcbiAgICAgIGNvbnN0IGRlZiA9IHN0cmF0dW1NYXBbc3RyYXR1bUlkXTtcbiAgICAgIGNvbnN0IHN1cHBvcnRzID0gc3VwcG9ydFBvb2xzW3N0cmF0dW1JZF1bcG9vbElkeFtzdHJhdHVtSWRdKytdID8/IGZhbHNlO1xuICAgICAgY29uc3QgaHIgPSBzdXJ2ZXlDYXNlLmhvdHNwb3RSZWN0O1xuICAgICAgY29uc3QgaW5Ib3RzcG90ID0gY29sID49IGhyLmNvbDAgJiYgY29sIDw9IGhyLmNvbDEgJiYgcm93ID49IGhyLnJvdzAgJiYgcm93IDw9IGhyLnJvdzE7XG5cbiAgICAgIC8vIFZvbHVudGFyeSByZXNwb25zZTogdm9jYWwgb3Bwb25lbnRzIChvciB2b2NhbCBzdHJhdHVtIEEpIHNlbGYtc2VsZWN0IGhlYXZpbHlcbiAgICAgIGxldCB2b2NhbFdlaWdodCA9IDE7XG4gICAgICBpZiAoc3VydmV5Q2FzZS5wcm9wb3NlZE1ldGhvZCA9PT0gJ3ZvbHVudGFyeScpIHtcbiAgICAgICAgaWYgKHN0cmF0dW1JZCA9PT0gJ0EnICYmICFzdXBwb3J0cykge1xuICAgICAgICAgIHZvY2FsV2VpZ2h0ID0gMTY7IC8vIGFuZ3J5L3ZvY2FsIHNlbGYtc2VsZWN0b3JzXG4gICAgICAgIH0gZWxzZSBpZiAoIXN1cHBvcnRzKSB7XG4gICAgICAgICAgdm9jYWxXZWlnaHQgPSA2O1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHZvY2FsV2VpZ2h0ID0gMC42O1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGluSG90c3BvdCkge1xuICAgICAgICB2b2NhbFdlaWdodCA9IDEwO1xuICAgICAgfVxuXG4gICAgICBkb3RzW2luZGV4XSA9IHtcbiAgICAgICAgaW5kZXgsXG4gICAgICAgIGNvbCxcbiAgICAgICAgcm93LFxuICAgICAgICBzdHJhdHVtSWQsXG4gICAgICAgIGNvbG9ySW50OiBkZWYuY29sb3JJbnQsXG4gICAgICAgIHN1cHBvcnRzLFxuICAgICAgICBpbkhvdHNwb3QsXG4gICAgICAgIHZvY2FsV2VpZ2h0LFxuICAgICAgfTtcbiAgICB9XG4gIH1cblxuICBjb25zdCB0b3RhbFllcyA9IGRvdHMuZmlsdGVyKChkKSA9PiBkLnN1cHBvcnRzKS5sZW5ndGg7XG4gIGNvbnN0IHRydWVTdXBwb3J0UGN0ID0gTWF0aC5yb3VuZCgodG90YWxZZXMgLyBUT1RBTF9QT1ApICogMTAwKTtcbiAgcmV0dXJuIHsgZG90cywgdHJ1ZVN1cHBvcnRQY3QgfTtcbn1cblxuZnVuY3Rpb24gc2FtcGxlV2l0aG91dFJlcGxhY2VtZW50PFQ+KGl0ZW1zOiBUW10sIGNvdW50OiBudW1iZXIsIHJuZzogKCkgPT4gbnVtYmVyKTogVFtdIHtcbiAgY29uc3QgY29weSA9IGl0ZW1zLnNsaWNlKCk7XG4gIGNvbnN0IG4gPSBNYXRoLm1pbihjb3VudCwgY29weS5sZW5ndGgpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykge1xuICAgIGNvbnN0IGogPSBpICsgTWF0aC5mbG9vcihybmcoKSAqIChjb3B5Lmxlbmd0aCAtIGkpKTtcbiAgICBbY29weVtpXSwgY29weVtqXV0gPSBbY29weVtqXSwgY29weVtpXV07XG4gIH1cbiAgcmV0dXJuIGNvcHkuc2xpY2UoMCwgbik7XG59XG5cbmZ1bmN0aW9uIHdlaWdodGVkU2FtcGxlV2l0aG91dFJlcGxhY2VtZW50KFxuICBkb3RzOiBQb3B1bGF0aW9uRG90W10sXG4gIGNvdW50OiBudW1iZXIsXG4gIHJuZzogKCkgPT4gbnVtYmVyLFxuKTogUG9wdWxhdGlvbkRvdFtdIHtcbiAgY29uc3QgcG9vbCA9IGRvdHMuc2xpY2UoKTtcbiAgY29uc3QgcGlja2VkOiBQb3B1bGF0aW9uRG90W10gPSBbXTtcbiAgZm9yIChsZXQgayA9IDA7IGsgPCBjb3VudCAmJiBwb29sLmxlbmd0aCA+IDA7IGsrKykge1xuICAgIGxldCB0b3RhbFcgPSAwO1xuICAgIGZvciAoY29uc3QgZCBvZiBwb29sKSB0b3RhbFcgKz0gZC52b2NhbFdlaWdodDtcbiAgICBsZXQgciA9IHJuZygpICogdG90YWxXO1xuICAgIGxldCBjaG9zZW5JZHggPSBwb29sLmxlbmd0aCAtIDE7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBwb29sLmxlbmd0aDsgaSsrKSB7XG4gICAgICByIC09IHBvb2xbaV0udm9jYWxXZWlnaHQ7XG4gICAgICBpZiAociA8PSAwKSB7XG4gICAgICAgIGNob3NlbklkeCA9IGk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH1cbiAgICBwaWNrZWQucHVzaChwb29sW2Nob3NlbklkeF0pO1xuICAgIHBvb2wuc3BsaWNlKGNob3NlbklkeCwgMSk7XG4gIH1cbiAgcmV0dXJuIHBpY2tlZDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJ1blNhbXBsZURyYXcoXG4gIGRvdHM6IFBvcHVsYXRpb25Eb3RbXSxcbiAgdHJ1ZVN1cHBvcnRQY3Q6IG51bWJlcixcbiAgbWV0aG9kOiBTYW1wbGluZ01ldGhvZCxcbiAgcm5nOiAoKSA9PiBudW1iZXIsXG4pOiBEcmF3UmVzdWx0IHtcbiAgbGV0IHNlbGVjdGVkOiBQb3B1bGF0aW9uRG90W10gPSBbXTtcbiAgbGV0IGxhYmVsID0gJ1NpbXBsZSBSYW5kb20nO1xuXG4gIGlmIChtZXRob2QgPT09ICdzaW1wbGVfcmFuZG9tJykge1xuICAgIGxhYmVsID0gJ1NpbXBsZSBSYW5kb20nO1xuICAgIHNlbGVjdGVkID0gc2FtcGxlV2l0aG91dFJlcGxhY2VtZW50KGRvdHMsIFNBTVBMRV9TSVpFLCBybmcpO1xuICB9IGVsc2UgaWYgKG1ldGhvZCA9PT0gJ3N0cmF0aWZpZWQnKSB7XG4gICAgbGFiZWwgPSAnU3RyYXRpZmllZCc7XG4gICAgY29uc3QgYnlTdHJhdHVtOiBSZWNvcmQ8J0EnIHwgJ0InIHwgJ0MnLCBQb3B1bGF0aW9uRG90W10+ID0geyBBOiBbXSwgQjogW10sIEM6IFtdIH07XG4gICAgZm9yIChjb25zdCBkIG9mIGRvdHMpIGJ5U3RyYXR1bVtkLnN0cmF0dW1JZF0ucHVzaChkKTtcbiAgICBjb25zdCBuQSA9IE1hdGgucm91bmQoKGJ5U3RyYXR1bS5BLmxlbmd0aCAvIFRPVEFMX1BPUCkgKiBTQU1QTEVfU0laRSk7XG4gICAgY29uc3QgbkIgPSBNYXRoLnJvdW5kKChieVN0cmF0dW0uQi5sZW5ndGggLyBUT1RBTF9QT1ApICogU0FNUExFX1NJWkUpO1xuICAgIGNvbnN0IG5DID0gU0FNUExFX1NJWkUgLSBuQSAtIG5CO1xuICAgIHNlbGVjdGVkID0gW1xuICAgICAgLi4uc2FtcGxlV2l0aG91dFJlcGxhY2VtZW50KGJ5U3RyYXR1bS5BLCBuQSwgcm5nKSxcbiAgICAgIC4uLnNhbXBsZVdpdGhvdXRSZXBsYWNlbWVudChieVN0cmF0dW0uQiwgbkIsIHJuZyksXG4gICAgICAuLi5zYW1wbGVXaXRob3V0UmVwbGFjZW1lbnQoYnlTdHJhdHVtLkMsIG5DLCBybmcpLFxuICAgIF07XG4gIH0gZWxzZSBpZiAobWV0aG9kID09PSAnY29udmVuaWVuY2UnKSB7XG4gICAgbGFiZWwgPSAnQ29udmVuaWVuY2UnO1xuICAgIGNvbnN0IGhvdHNwb3REb3RzID0gZG90cy5maWx0ZXIoKGQpID0+IGQuaW5Ib3RzcG90KTtcbiAgICBzZWxlY3RlZCA9IHNhbXBsZVdpdGhvdXRSZXBsYWNlbWVudChob3RzcG90RG90cywgU0FNUExFX1NJWkUsIHJuZyk7XG4gIH0gZWxzZSB7XG4gICAgbGFiZWwgPSAnVm9sdW50YXJ5IFBvbGwnO1xuICAgIHNlbGVjdGVkID0gd2VpZ2h0ZWRTYW1wbGVXaXRob3V0UmVwbGFjZW1lbnQoZG90cywgU0FNUExFX1NJWkUsIHJuZyk7XG4gIH1cblxuICAvLyBTb3J0IHNlbGVjdGVkIGluZGljZXMgZ2VudGx5IGxlZnQtdG8tcmlnaHQgZm9yIGNyaXNwIGFuaW1hdGVkIHdhdmUgcmV2ZWFsXG4gIHNlbGVjdGVkLnNvcnQoKGEsIGIpID0+IGEuY29sIC0gYi5jb2wgfHwgYS5yb3cgLSBiLnJvdyk7XG5cbiAgY29uc3QgeWVzQ291bnQgPSBzZWxlY3RlZC5maWx0ZXIoKGQpID0+IGQuc3VwcG9ydHMpLmxlbmd0aDtcbiAgY29uc3Qgc2FtcGxlU3VwcG9ydFBjdCA9IE1hdGgucm91bmQoKHllc0NvdW50IC8gc2VsZWN0ZWQubGVuZ3RoKSAqIDEwMCk7XG4gIGNvbnN0IGVycm9yUGN0ID0gc2FtcGxlU3VwcG9ydFBjdCAtIHRydWVTdXBwb3J0UGN0O1xuXG4gIGNvbnN0IHN0cmF0dW1Db3VudHM6IFJlY29yZDwnQScgfCAnQicgfCAnQycsIG51bWJlcj4gPSB7IEE6IDAsIEI6IDAsIEM6IDAgfTtcbiAgZm9yIChjb25zdCBkIG9mIHNlbGVjdGVkKSBzdHJhdHVtQ291bnRzW2Quc3RyYXR1bUlkXSsrO1xuXG4gIHJldHVybiB7XG4gICAgbWV0aG9kLFxuICAgIGxhYmVsLFxuICAgIHNlbGVjdGVkSW5kaWNlczogc2VsZWN0ZWQubWFwKChkKSA9PiBkLmluZGV4KSxcbiAgICBzYW1wbGVTaXplOiBzZWxlY3RlZC5sZW5ndGgsXG4gICAgc2FtcGxlU3VwcG9ydFBjdCxcbiAgICB0cnVlU3VwcG9ydFBjdCxcbiAgICBlcnJvclBjdCxcbiAgICBhYnNFcnJvclBjdDogTWF0aC5hYnMoZXJyb3JQY3QpLFxuICAgIHN0cmF0dW1Db3VudHMsXG4gIH07XG59XG4iLCAiaW1wb3J0IHR5cGUge1xuICBBdWRpdFZlcmRpY3QsXG4gIENhc2VPdXRjb21lLFxuICBEcmF3UmVzdWx0LFxuICBTYW1wbGluZ01ldGhvZCxcbiAgU3VydmV5Q2FzZSxcbn0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIERlc2tVSUNhbGxiYWNrcyB7XG4gIG9uU3RhcnRHYW1lOiAoKSA9PiB2b2lkO1xuICBvblJ1blNpbTogKG1ldGhvZDogU2FtcGxpbmdNZXRob2QpID0+IHZvaWQ7XG4gIG9uU2VsZWN0VmVyZGljdDogKHZlcmRpY3Q6IEF1ZGl0VmVyZGljdCkgPT4gdm9pZDtcbiAgb25TZWxlY3RQaHJhc2VPcHRpb246IChzZWdtZW50SWQ6IHN0cmluZywgb3B0aW9uSW5kZXg6IG51bWJlcikgPT4gdm9pZDtcbiAgb25DZXJ0aWZ5T3ZlcnNpZ2h0OiAoKSA9PiB2b2lkO1xuICBvblN1Ym1pdEF1ZGl0OiAoKSA9PiB2b2lkO1xuICBvbk5leHRDYXNlOiAoKSA9PiB2b2lkO1xuICBvblJlc3RhcnRHYW1lOiAoKSA9PiB2b2lkO1xuICBvblRvZ2dsZU11dGU6ICgpID0+IGJvb2xlYW47XG59XG5cbmV4cG9ydCBjbGFzcyBFdmlkZW5jZURlc2tVSSB7XG4gIHByaXZhdGUgY2I6IERlc2tVSUNhbGxiYWNrcztcbiAgcHJpdmF0ZSBhY3RpdmVFZGl0b3JJZDogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgY3VycmVudENhc2U6IFN1cnZleUNhc2UgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBjdXJyZW50U2VsZWN0aW9uczogUmVjb3JkPHN0cmluZywgbnVtYmVyPiA9IHt9O1xuXG4gIC8vIENhY2hlZCBET00gcmVmZXJlbmNlc1xuICBwcml2YXRlIHRpdGxlT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1vdmVybGF5JykhO1xuICBwcml2YXRlIGh1ZEJhciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtYmFyJykhO1xuICBwcml2YXRlIGRlc2tXb3Jrc3BhY2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGVzay13b3Jrc3BhY2UnKSE7XG4gIHByaXZhdGUgbmV3c3BhcGVyTW9kYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbmV3c3BhcGVyLW1vZGFsJykhO1xuICBwcml2YXRlIHN1bW1hcnlNb2RhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW1tYXJ5LW1vZGFsJykhO1xuXG4gIHByaXZhdGUgaHVkQ2FzZUxhYmVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1jYXNlLWxhYmVsJykhO1xuICBwcml2YXRlIGh1ZFByb2JhdGlvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtcHJvYmF0aW9uJykhO1xuICBwcml2YXRlIGh1ZFJlcEZpbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXJlcC1maWxsJykhO1xuICBwcml2YXRlIGh1ZFJlcFZhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtcmVwLXZhbCcpITtcbiAgcHJpdmF0ZSBodWRUaW1lciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtdGltZXInKSE7XG4gIHByaXZhdGUgaHVkU2NvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXNjb3JlJykhO1xuICBwcml2YXRlIGJ0bk11dGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBwcml2YXRlIGNhc2VUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjYXNlLXRpdGxlJykhO1xuICBwcml2YXRlIGNhc2VBZ2VuY3kgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2FzZS1hZ2VuY3knKSE7XG4gIHByaXZhdGUgY2FzZVByb3Bvc2VkQmFkZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2FzZS1wcm9wb3NlZC1iYWRnZScpITtcbiAgcHJpdmF0ZSBncmlkTGVnZW5kID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dyaWQtbGVnZW5kJykhO1xuICBwcml2YXRlIHRydWVQb3BQaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RydWUtcG9wLXBpbGwnKSE7XG5cbiAgcHJpdmF0ZSBidG5TaW1Qcm9wb3NlZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc2ltLXByb3Bvc2VkJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgbGJsU2ltUHJvcG9zZWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGJsLXNpbS1wcm9wb3NlZCcpITtcbiAgcHJpdmF0ZSBidG5TaW1SYW5kb20gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXNpbS1yYW5kb20nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5TaW1TdHJhdGlmaWVkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zaW0tc3RyYXRpZmllZCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgcmVhZG91dFNhbXBsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZWFkb3V0LXNhbXBsZScpITtcbiAgcHJpdmF0ZSByZWFkb3V0VHJ1ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZWFkb3V0LXRydWUnKSE7XG4gIHByaXZhdGUgcmVhZG91dEVycm9yID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JlYWRvdXQtZXJyb3InKSE7XG4gIHByaXZhdGUgZHJhd0hpc3RvcnkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZHJhdy1oaXN0b3J5JykhO1xuXG4gIHByaXZhdGUgb25ib2FyZGluZ0JhciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdvbmJvYXJkaW5nLWJhcicpITtcbiAgcHJpdmF0ZSBvYjEgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnb2ItMScpITtcbiAgcHJpdmF0ZSBvYjIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnb2ItMicpITtcbiAgcHJpdmF0ZSBvYjMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnb2ItMycpITtcblxuICBwcml2YXRlIHZlcmRpY3RTdGF0dXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmVyZGljdC1zdGF0dXMnKSE7XG4gIHByaXZhdGUgdmVyZGljdEJ0bnMgPSBBcnJheS5mcm9tKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCcudmVyZGljdC1idG4nKSk7XG5cbiAgcHJpdmF0ZSBxdWVzdGlvblN0YXR1cyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdxdWVzdGlvbi1zdGF0dXMnKSE7XG4gIHByaXZhdGUgYmlhc0NvdW50TGFiZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYmlhcy1jb3VudC1sYWJlbCcpITtcbiAgcHJpdmF0ZSBxdWVzdGlvblRleHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncXVlc3Rpb24tdGV4dCcpITtcbiAgcHJpdmF0ZSBwaHJhc2VFZGl0b3IgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGhyYXNlLWVkaXRvcicpITtcbiAgcHJpdmF0ZSBwaHJhc2VFZGl0b3JSZWFzb24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGhyYXNlLWVkaXRvci1yZWFzb24nKSE7XG4gIHByaXZhdGUgcGhyYXNlT3B0aW9ucyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwaHJhc2Utb3B0aW9ucycpITtcbiAgcHJpdmF0ZSBuZXV0cmFsaXR5RmlsbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCduZXV0cmFsaXR5LWZpbGwnKSE7XG4gIHByaXZhdGUgbmV1dHJhbGl0eVZhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCduZXV0cmFsaXR5LXZhbCcpITtcblxuICBwcml2YXRlIHByb2JhdGlvblBhbmVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Byb2JhdGlvbi1wYW5lbCcpITtcbiAgcHJpdmF0ZSBidG5DZXJ0aWZ5T3ZlcnNpZ2h0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1jZXJ0aWZ5LW92ZXJzaWdodCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHN1Ym1pdEhpbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VibWl0LWhpbnQnKSE7XG4gIHByaXZhdGUgYnRuU3VibWl0QXVkaXQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN1Ym1pdC1hdWRpdCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIGNvbnN0cnVjdG9yKGNiOiBEZXNrVUlDYWxsYmFja3MpIHtcbiAgICB0aGlzLmNiID0gY2I7XG4gICAgdGhpcy5iaW5kRXZlbnRzKCk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRFdmVudHMoKTogdm9pZCB7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydC1nYW1lJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vblN0YXJ0R2FtZSgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5NdXRlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgbXV0ZWQgPSB0aGlzLmNiLm9uVG9nZ2xlTXV0ZSgpO1xuICAgICAgdGhpcy5zZXRNdXRlTGFiZWwobXV0ZWQpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5TaW1Qcm9wb3NlZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLmN1cnJlbnRDYXNlKSB0aGlzLmNiLm9uUnVuU2ltKHRoaXMuY3VycmVudENhc2UucHJvcG9zZWRNZXRob2QpO1xuICAgIH0pO1xuICAgIHRoaXMuYnRuU2ltUmFuZG9tLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vblJ1blNpbSgnc2ltcGxlX3JhbmRvbScpO1xuICAgIH0pO1xuICAgIHRoaXMuYnRuU2ltU3RyYXRpZmllZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2Iub25SdW5TaW0oJ3N0cmF0aWZpZWQnKTtcbiAgICB9KTtcblxuICAgIGZvciAoY29uc3QgYnRuIG9mIHRoaXMudmVyZGljdEJ0bnMpIHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgY29uc3QgdiA9IGJ0bi5kYXRhc2V0LnZlcmRpY3QgYXMgQXVkaXRWZXJkaWN0O1xuICAgICAgICB0aGlzLmNiLm9uU2VsZWN0VmVyZGljdCh2KTtcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tY2xvc2UtZWRpdG9yJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hY3RpdmVFZGl0b3JJZCA9IG51bGw7XG4gICAgICB0aGlzLnBocmFzZUVkaXRvci5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMucmVuZGVyUXVlc3Rpb24oKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuQ2VydGlmeU92ZXJzaWdodC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2Iub25DZXJ0aWZ5T3ZlcnNpZ2h0KCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0blN1Ym1pdEF1ZGl0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vblN1Ym1pdEF1ZGl0KCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW5leHQtY2FzZScpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2Iub25OZXh0Q2FzZSgpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXN0YXJ0LWdhbWUnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uUmVzdGFydEdhbWUoKTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRNdXRlTGFiZWwobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdNVVRFRCcgOiAnU0ZYIE9OJztcbiAgfVxuXG4gIHB1YmxpYyBzaG93VGl0bGUoKTogdm9pZCB7XG4gICAgdGhpcy50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5odWRCYXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5kZXNrV29ya3NwYWNlLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMubmV3c3BhcGVyTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5zdW1tYXJ5TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gIH1cblxuICBwdWJsaWMgc2hvd0Rlc2soKTogdm9pZCB7XG4gICAgdGhpcy50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5odWRCYXIuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5kZXNrV29ya3NwYWNlLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIHRoaXMubmV3c3BhcGVyTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5zdW1tYXJ5TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyQ2FzZShcbiAgICBzdXJ2ZXlDYXNlOiBTdXJ2ZXlDYXNlLFxuICAgIGNhc2VJbmRleDogbnVtYmVyLFxuICAgIHRvdGFsQ2FzZXM6IG51bWJlcixcbiAgICB0cnVlU3VwcG9ydFBjdDogbnVtYmVyLFxuICAgIHNlbGVjdGlvbnM6IFJlY29yZDxzdHJpbmcsIG51bWJlcj4sXG4gICk6IHZvaWQge1xuICAgIHRoaXMuY3VycmVudENhc2UgPSBzdXJ2ZXlDYXNlO1xuICAgIHRoaXMuY3VycmVudFNlbGVjdGlvbnMgPSBzZWxlY3Rpb25zO1xuICAgIHRoaXMuYWN0aXZlRWRpdG9ySWQgPSBudWxsO1xuICAgIHRoaXMucGhyYXNlRWRpdG9yLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuXG4gICAgdGhpcy5odWRDYXNlTGFiZWwudGV4dENvbnRlbnQgPSBgQ0FTRSAke2Nhc2VJbmRleCArIDF9IE9GICR7dG90YWxDYXNlc31gO1xuICAgIHRoaXMuY2FzZVRpdGxlLnRleHRDb250ZW50ID0gc3VydmV5Q2FzZS50aXRsZTtcbiAgICB0aGlzLmNhc2VBZ2VuY3kudGV4dENvbnRlbnQgPSBgJHtzdXJ2ZXlDYXNlLmFnZW5jeX0gXHUyMDIyICR7c3VydmV5Q2FzZS5wcm9wb3NlZERldGFpbH1gO1xuICAgIHRoaXMuY2FzZVByb3Bvc2VkQmFkZ2UudGV4dENvbnRlbnQgPSBgUHJvcG9zZWQ6ICR7c3VydmV5Q2FzZS5wcm9wb3NlZExhYmVsfWA7XG4gICAgdGhpcy5sYmxTaW1Qcm9wb3NlZC50ZXh0Q29udGVudCA9IHN1cnZleUNhc2UucHJvcG9zZWRMYWJlbDtcbiAgICB0aGlzLnRydWVQb3BQaWxsLnRleHRDb250ZW50ID0gYFRydWUgUG9wIFN1cHBvcnQ6ICR7dHJ1ZVN1cHBvcnRQY3R9JWA7XG5cbiAgICAvLyBMZWdlbmRcbiAgICB0aGlzLmdyaWRMZWdlbmQuaW5uZXJIVE1MID0gJyc7XG4gICAgZm9yIChjb25zdCBzIG9mIHN1cnZleUNhc2Uuc3RyYXRhKSB7XG4gICAgICBjb25zdCBwY3QgPSBNYXRoLnJvdW5kKChzLmNvdW50IC8gMTIwKSAqIDEwMCk7XG4gICAgICBjb25zdCBzcGFuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgICAgc3Bhbi5jbGFzc05hbWUgPSAnbGVnZW5kLWl0ZW0nO1xuICAgICAgc3Bhbi5pbm5lckhUTUwgPSBgPGkgY2xhc3M9XCJsZWdlbmQtZG90XCIgc3R5bGU9XCJiYWNrZ3JvdW5kOiR7cy5jb2xvckhleH1cIj48L2k+JHtzLm5hbWV9ICgke3BjdH0lKWA7XG4gICAgICB0aGlzLmdyaWRMZWdlbmQuYXBwZW5kQ2hpbGQoc3Bhbik7XG4gICAgfVxuXG4gICAgLy8gUmVzZXQgc2ltdWxhdG9yIHJlYWRvdXRzXG4gICAgdGhpcy5yZWFkb3V0U2FtcGxlLnRleHRDb250ZW50ID0gJ1x1MjAxNCc7XG4gICAgdGhpcy5yZWFkb3V0U2FtcGxlLmNsYXNzTmFtZSA9ICdyZWFkb3V0LW51bSc7XG4gICAgdGhpcy5yZWFkb3V0VHJ1ZS50ZXh0Q29udGVudCA9IGAke3RydWVTdXBwb3J0UGN0fSVgO1xuICAgIHRoaXMucmVhZG91dFRydWUuY2xhc3NOYW1lID0gJ3JlYWRvdXQtbnVtJztcbiAgICB0aGlzLnJlYWRvdXRFcnJvci50ZXh0Q29udGVudCA9ICdcdTIwMTQnO1xuICAgIHRoaXMucmVhZG91dEVycm9yLmNsYXNzTmFtZSA9ICdyZWFkb3V0LW51bSc7XG4gICAgdGhpcy5kcmF3SGlzdG9yeS5pbm5lckhUTUwgPVxuICAgICAgJzxzcGFuPlJ1biBhIHNhbXBsaW5nIGRyYXcgYWJvdmUgdG8gZXhwb3NlIGJpYXMgb24gdGhlIDEyMC1kb3QgZ3JpZCAod2hpdGUgY2VudGVyID0gWWVzLCBkYXJrID0gTm8pLjwvc3Bhbj4nO1xuXG4gICAgdGhpcy5idG5TaW1Qcm9wb3NlZC5jbGFzc0xpc3QucmVtb3ZlKCdhY3RpdmUtc2ltJyk7XG4gICAgdGhpcy5idG5TaW1SYW5kb20uY2xhc3NMaXN0LnJlbW92ZSgnYWN0aXZlLXNpbScpO1xuICAgIHRoaXMuYnRuU2ltU3RyYXRpZmllZC5jbGFzc0xpc3QucmVtb3ZlKCdhY3RpdmUtc2ltJyk7XG5cbiAgICAvLyBPbmJvYXJkaW5nIHNob3duIG9uIENhc2UgMSBvbmx5XG4gICAgaWYgKGNhc2VJbmRleCA9PT0gMCkge1xuICAgICAgdGhpcy5vbmJvYXJkaW5nQmFyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLm9uYm9hcmRpbmdCYXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfVxuXG4gICAgdGhpcy51cGRhdGVWZXJkaWN0U2VsZWN0aW9uKG51bGwpO1xuICAgIHRoaXMucmVuZGVyUXVlc3Rpb24oKTtcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGVIdWQocmVwdXRhdGlvbjogbnVtYmVyLCBwcm9iYXRpb246IGJvb2xlYW4sIHNjb3JlOiBudW1iZXIsIHRpbWVTZWM6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuaHVkUmVwVmFsLnRleHRDb250ZW50ID0gYCR7cmVwdXRhdGlvbn0lYDtcbiAgICB0aGlzLmh1ZFJlcEZpbGwuc3R5bGUud2lkdGggPSBgJHtNYXRoLm1heCgwLCBNYXRoLm1pbigxMDAsIHJlcHV0YXRpb24pKX0lYDtcbiAgICB0aGlzLmh1ZFJlcEZpbGwuc3R5bGUuYmFja2dyb3VuZCA9XG4gICAgICByZXB1dGF0aW9uID49IDY1ID8gJyMyMmE4N2InIDogcmVwdXRhdGlvbiA+PSA1MCA/ICcjZTY5ZDM1JyA6ICcjZDk0YjRiJztcblxuICAgIGlmIChwcm9iYXRpb24pIHtcbiAgICAgIHRoaXMuaHVkUHJvYmF0aW9uLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmh1ZFByb2JhdGlvbi5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9XG5cbiAgICB0aGlzLmh1ZFNjb3JlLnRleHRDb250ZW50ID0gU3RyaW5nKHNjb3JlKTtcblxuICAgIGNvbnN0IGNsYW1wZWQgPSBNYXRoLm1heCgwLCBNYXRoLmNlaWwodGltZVNlYykpO1xuICAgIGNvbnN0IG1pbnMgPSBNYXRoLmZsb29yKGNsYW1wZWQgLyA2MCk7XG4gICAgY29uc3Qgc2VjcyA9IGNsYW1wZWQgJSA2MDtcbiAgICB0aGlzLmh1ZFRpbWVyLnRleHRDb250ZW50ID0gYCR7U3RyaW5nKG1pbnMpLnBhZFN0YXJ0KDIsICcwJyl9OiR7U3RyaW5nKHNlY3MpLnBhZFN0YXJ0KDIsICcwJyl9YDtcbiAgICBpZiAoY2xhbXBlZCA8PSAyMCkge1xuICAgICAgdGhpcy5odWRUaW1lci5jbGFzc0xpc3QuYWRkKCd1cmdlbnQnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5odWRUaW1lci5jbGFzc0xpc3QucmVtb3ZlKCd1cmdlbnQnKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlRHJhd1JlYWRvdXQoZHJhdzogRHJhd1Jlc3VsdCwgaGlzdG9yeTogRHJhd1Jlc3VsdFtdKTogdm9pZCB7XG4gICAgdGhpcy5idG5TaW1Qcm9wb3NlZC5jbGFzc0xpc3QudG9nZ2xlKFxuICAgICAgJ2FjdGl2ZS1zaW0nLFxuICAgICAgdGhpcy5jdXJyZW50Q2FzZSAhPT0gbnVsbCAmJiBkcmF3Lm1ldGhvZCA9PT0gdGhpcy5jdXJyZW50Q2FzZS5wcm9wb3NlZE1ldGhvZCxcbiAgICApO1xuICAgIHRoaXMuYnRuU2ltUmFuZG9tLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZS1zaW0nLCBkcmF3Lm1ldGhvZCA9PT0gJ3NpbXBsZV9yYW5kb20nKTtcbiAgICB0aGlzLmJ0blNpbVN0cmF0aWZpZWQuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlLXNpbScsIGRyYXcubWV0aG9kID09PSAnc3RyYXRpZmllZCcpO1xuXG4gICAgdGhpcy5yZWFkb3V0U2FtcGxlLnRleHRDb250ZW50ID0gYCR7ZHJhdy5zYW1wbGVTdXBwb3J0UGN0fSVgO1xuICAgIHRoaXMucmVhZG91dFRydWUudGV4dENvbnRlbnQgPSBgJHtkcmF3LnRydWVTdXBwb3J0UGN0fSVgO1xuXG4gICAgY29uc3Qgc2lnbiA9IGRyYXcuZXJyb3JQY3QgPiAwID8gJysnIDogJyc7XG4gICAgY29uc3QgZXJyVGV4dCA9IGAke3NpZ259JHtkcmF3LmVycm9yUGN0fSVgO1xuICAgIHRoaXMucmVhZG91dEVycm9yLnRleHRDb250ZW50ID1cbiAgICAgIGRyYXcuYWJzRXJyb3JQY3QgPj0gMTQgPyBgJHtlcnJUZXh0fSBTS0VXYCA6IGRyYXcuYWJzRXJyb3JQY3QgPD0gNyA/IGAke2VyclRleHR9IExPV2AgOiBlcnJUZXh0O1xuICAgIHRoaXMucmVhZG91dEVycm9yLmNsYXNzTmFtZSA9XG4gICAgICBkcmF3LmFic0Vycm9yUGN0ID49IDE0XG4gICAgICAgID8gJ3JlYWRvdXQtbnVtIGJhZCdcbiAgICAgICAgOiBkcmF3LmFic0Vycm9yUGN0IDw9IDdcbiAgICAgICAgICA/ICdyZWFkb3V0LW51bSBnb29kJ1xuICAgICAgICAgIDogJ3JlYWRvdXQtbnVtIHdhcm4nO1xuXG4gICAgdGhpcy5kcmF3SGlzdG9yeS5pbm5lckhUTUwgPSAnPHNwYW4+UmVjZW50Ojwvc3Bhbj4nO1xuICAgIGNvbnN0IHJlY2VudCA9IGhpc3Rvcnkuc2xpY2UoLTQpO1xuICAgIGZvciAoY29uc3QgaCBvZiByZWNlbnQpIHtcbiAgICAgIGNvbnN0IGNoaXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgICBjb25zdCBzID0gaC5lcnJvclBjdCA+IDAgPyAnKycgOiAnJztcbiAgICAgIGNoaXAuY2xhc3NOYW1lID0gYGhpc3QtY2hpcCAke2guYWJzRXJyb3JQY3QgPj0gMTQgPyAnc2tldycgOiAnb2snfWA7XG4gICAgICBjaGlwLnRleHRDb250ZW50ID0gYCR7aC5sYWJlbH0gJHtzfSR7aC5lcnJvclBjdH0lYDtcbiAgICAgIHRoaXMuZHJhd0hpc3RvcnkuYXBwZW5kQ2hpbGQoY2hpcCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHVwZGF0ZVZlcmRpY3RTZWxlY3Rpb24odmVyZGljdDogQXVkaXRWZXJkaWN0IHwgbnVsbCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgYnRuIG9mIHRoaXMudmVyZGljdEJ0bnMpIHtcbiAgICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdzZWxlY3RlZCcsIGJ0bi5kYXRhc2V0LnZlcmRpY3QgPT09IHZlcmRpY3QpO1xuICAgIH1cbiAgICBpZiAoIXZlcmRpY3QpIHtcbiAgICAgIHRoaXMudmVyZGljdFN0YXR1cy50ZXh0Q29udGVudCA9ICdTZWxlY3QgYSBydWxpbmcnO1xuICAgIH0gZWxzZSBpZiAodmVyZGljdCA9PT0gJ2FwcHJvdmUnKSB7XG4gICAgICB0aGlzLnZlcmRpY3RTdGF0dXMudGV4dENvbnRlbnQgPSAnUnVsaW5nOiBBcHByb3ZlIFByb3Bvc2VkJztcbiAgICB9IGVsc2UgaWYgKHZlcmRpY3QgPT09ICdzd2l0Y2hfcmFuZG9tJykge1xuICAgICAgdGhpcy52ZXJkaWN0U3RhdHVzLnRleHRDb250ZW50ID0gJ1J1bGluZzogU3dpdGNoIHRvIFNpbXBsZSBSYW5kb20nO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnZlcmRpY3RTdGF0dXMudGV4dENvbnRlbnQgPSAnUnVsaW5nOiBTd2l0Y2ggdG8gU3RyYXRpZmllZCc7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHVwZGF0ZVBocmFzZVNlbGVjdGlvbnMoc2VsZWN0aW9uczogUmVjb3JkPHN0cmluZywgbnVtYmVyPiwgbmV1dHJhbGl0eVBjdDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5jdXJyZW50U2VsZWN0aW9ucyA9IHNlbGVjdGlvbnM7XG4gICAgdGhpcy5yZW5kZXJRdWVzdGlvbigpO1xuICAgIHRoaXMudXBkYXRlTmV1dHJhbGl0eUJhcihuZXV0cmFsaXR5UGN0KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyUXVlc3Rpb24oKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmN1cnJlbnRDYXNlKSByZXR1cm47XG4gICAgdGhpcy5xdWVzdGlvblRleHQuaW5uZXJIVE1MID0gJyc7XG5cbiAgICBsZXQgYmlhc2VkUmVtYWluaW5nID0gMDtcbiAgICBmb3IgKGNvbnN0IHNlZyBvZiB0aGlzLmN1cnJlbnRDYXNlLnF1ZXN0aW9uU2VnbWVudHMpIHtcbiAgICAgIGlmIChzZWcua2luZCA9PT0gJ3N0YXRpYycpIHtcbiAgICAgICAgdGhpcy5xdWVzdGlvblRleHQuYXBwZW5kQ2hpbGQoZG9jdW1lbnQuY3JlYXRlVGV4dE5vZGUoc2VnLnRleHQgPz8gJycpKTtcbiAgICAgIH0gZWxzZSBpZiAoc2VnLmlkICYmIHNlZy5vcHRpb25zKSB7XG4gICAgICAgIGNvbnN0IGNob3NlbklkeCA9IHRoaXMuY3VycmVudFNlbGVjdGlvbnNbc2VnLmlkXSA/PyAwO1xuICAgICAgICBjb25zdCBvcHQgPSBzZWcub3B0aW9uc1tjaG9zZW5JZHhdID8/IHNlZy5vcHRpb25zWzBdO1xuICAgICAgICBpZiAob3B0LnRvbmUgIT09ICduZXV0cmFsJykgYmlhc2VkUmVtYWluaW5nKys7XG5cbiAgICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICAgIGJ0bi5jbGFzc05hbWUgPSBgcGhyYXNlLWNoaXAgJHtvcHQudG9uZX0gJHt0aGlzLmFjdGl2ZUVkaXRvcklkID09PSBzZWcuaWQgPyAnZWRpdGluZycgOiAnJ31gO1xuICAgICAgICBidG4udGV4dENvbnRlbnQgPSBvcHQudGV4dDtcbiAgICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICAgIHRoaXMub3BlblBocmFzZUVkaXRvcihzZWcuaWQhKTtcbiAgICAgICAgfSk7XG4gICAgICAgIHRoaXMucXVlc3Rpb25UZXh0LmFwcGVuZENoaWxkKGJ0bik7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKGJpYXNlZFJlbWFpbmluZyA9PT0gMCkge1xuICAgICAgdGhpcy5iaWFzQ291bnRMYWJlbC50ZXh0Q29udGVudCA9ICdBbGwgcGhyYXNlcyBuZXV0cmFsISc7XG4gICAgICB0aGlzLnF1ZXN0aW9uU3RhdHVzLnRleHRDb250ZW50ID0gJ0JhbGFuY2VkICYgcmVhZHknO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmJpYXNDb3VudExhYmVsLnRleHRDb250ZW50ID0gYCR7Ymlhc2VkUmVtYWluaW5nfSBiaWFzZWQgcGhyYXNlJHtiaWFzZWRSZW1haW5pbmcgPiAxID8gJ3MnIDogJyd9IGxlZnRgO1xuICAgICAgdGhpcy5xdWVzdGlvblN0YXR1cy50ZXh0Q29udGVudCA9ICdUYXAgaGlnaGxpZ2h0ZWQgcGhyYXNlcyB0byByZXdyaXRlJztcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIG9wZW5QaHJhc2VFZGl0b3Ioc2VnbWVudElkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuY3VycmVudENhc2UpIHJldHVybjtcbiAgICBjb25zdCBzZWcgPSB0aGlzLmN1cnJlbnRDYXNlLnF1ZXN0aW9uU2VnbWVudHMuZmluZCgocykgPT4gcy5pZCA9PT0gc2VnbWVudElkKTtcbiAgICBpZiAoIXNlZyB8fCAhc2VnLm9wdGlvbnMpIHJldHVybjtcblxuICAgIHRoaXMuYWN0aXZlRWRpdG9ySWQgPSBzZWdtZW50SWQ7XG4gICAgdGhpcy5waHJhc2VFZGl0b3JSZWFzb24udGV4dENvbnRlbnQgPSBgQXVkaXQgTm90ZTogJHtzZWcucmVhc29uID8/ICdDaG9vc2UgdGhlIG1vc3QgbmV1dHJhbCB3b3JkaW5nJ31gO1xuICAgIHRoaXMucGhyYXNlT3B0aW9ucy5pbm5lckhUTUwgPSAnJztcblxuICAgIGNvbnN0IGN1cnJlbnRJZHggPSB0aGlzLmN1cnJlbnRTZWxlY3Rpb25zW3NlZ21lbnRJZF0gPz8gMDtcbiAgICBzZWcub3B0aW9ucy5mb3JFYWNoKChvcHQsIGlkeCkgPT4ge1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG4udHlwZSA9ICdidXR0b24nO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9IGBwaHJhc2Utb3B0LWJ0biAke2lkeCA9PT0gY3VycmVudElkeCA/ICdhY3RpdmUtb3B0JyA6ICcnfWA7XG4gICAgICBjb25zdCB0YWdCZyA9XG4gICAgICAgIG9wdC50b25lID09PSAnbmV1dHJhbCcgPyAnI2Q4ZjVlYScgOiBvcHQudG9uZSA9PT0gJ3NsYW50ZWQnID8gJyNmZWYwZDUnIDogJyNmZGUyZTInO1xuICAgICAgY29uc3QgdGFnQ29sb3IgPVxuICAgICAgICBvcHQudG9uZSA9PT0gJ25ldXRyYWwnID8gJyMwZTUyM2EnIDogb3B0LnRvbmUgPT09ICdzbGFudGVkJyA/ICcjN2M0YTA4JyA6ICcjOGYxZDFkJztcbiAgICAgIGJ0bi5pbm5lckhUTUwgPSBgPHNwYW4+XCIke29wdC50ZXh0fVwiPC9zcGFuPjxzcGFuIGNsYXNzPVwib3B0LXRhZ1wiIHN0eWxlPVwiYmFja2dyb3VuZDoke3RhZ0JnfTtjb2xvcjoke3RhZ0NvbG9yfVwiPiR7b3B0LmJpYXNUYWd9PC9zcGFuPmA7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuY2Iub25TZWxlY3RQaHJhc2VPcHRpb24oc2VnbWVudElkLCBpZHgpO1xuICAgICAgICB0aGlzLmFjdGl2ZUVkaXRvcklkID0gbnVsbDtcbiAgICAgICAgdGhpcy5waHJhc2VFZGl0b3IuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMucGhyYXNlT3B0aW9ucy5hcHBlbmRDaGlsZChidG4pO1xuICAgIH0pO1xuXG4gICAgdGhpcy5waHJhc2VFZGl0b3IuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5yZW5kZXJRdWVzdGlvbigpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVOZXV0cmFsaXR5QmFyKHBjdDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5uZXV0cmFsaXR5VmFsLnRleHRDb250ZW50ID0gYCR7cGN0fSVgO1xuICAgIHRoaXMubmV1dHJhbGl0eUZpbGwuc3R5bGUud2lkdGggPSBgJHtwY3R9JWA7XG4gICAgdGhpcy5uZXV0cmFsaXR5RmlsbC5zdHlsZS5iYWNrZ3JvdW5kID1cbiAgICAgIHBjdCA+PSA5NSA/ICcjMWY5MzZiJyA6IHBjdCA+PSA2MCA/ICcjZDk4ZDI2JyA6ICcjZDk0YjRiJztcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGVBY3Rpb25HYXRlcyhvcHRzOiB7XG4gICAgZHJhd3NSdW46IG51bWJlcjtcbiAgICBoYXNWZXJkaWN0OiBib29sZWFuO1xuICAgIG5ldXRyYWxpdHlQY3Q6IG51bWJlcjtcbiAgICBwcm9iYXRpb246IGJvb2xlYW47XG4gICAgb3ZlcnNpZ2h0RWxpZ2libGU6IGJvb2xlYW47XG4gICAgb3ZlcnNpZ2h0Q2VydGlmaWVkOiBib29sZWFuO1xuICB9KTogdm9pZCB7XG4gICAgdGhpcy5vYjEuY2xhc3NMaXN0LnRvZ2dsZSgnZG9uZScsIG9wdHMuZHJhd3NSdW4gPiAwKTtcbiAgICB0aGlzLm9iMi5jbGFzc0xpc3QudG9nZ2xlKCdkb25lJywgb3B0cy5oYXNWZXJkaWN0KTtcbiAgICB0aGlzLm9iMy5jbGFzc0xpc3QudG9nZ2xlKCdkb25lJywgb3B0cy5uZXV0cmFsaXR5UGN0ID49IDEwMCk7XG5cbiAgICBpZiAob3B0cy5wcm9iYXRpb24pIHtcbiAgICAgIHRoaXMucHJvYmF0aW9uUGFuZWwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICB0aGlzLmJ0bkNlcnRpZnlPdmVyc2lnaHQuZGlzYWJsZWQgPSAhb3B0cy5vdmVyc2lnaHRFbGlnaWJsZSB8fCBvcHRzLm92ZXJzaWdodENlcnRpZmllZDtcbiAgICAgIHRoaXMuYnRuQ2VydGlmeU92ZXJzaWdodC50ZXh0Q29udGVudCA9IG9wdHMub3ZlcnNpZ2h0Q2VydGlmaWVkID8gJ0NlcnRpZmllZCBcdTI3MTMnIDogJ0NlcnRpZnkgTG9nJztcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5wcm9iYXRpb25QYW5lbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9XG5cbiAgICBjb25zdCBjYW5TdWJtaXQgPSBvcHRzLmhhc1ZlcmRpY3QgJiYgKCFvcHRzLnByb2JhdGlvbiB8fCBvcHRzLm92ZXJzaWdodENlcnRpZmllZCk7XG4gICAgdGhpcy5idG5TdWJtaXRBdWRpdC5kaXNhYmxlZCA9ICFjYW5TdWJtaXQ7XG5cbiAgICBpZiAoIW9wdHMuaGFzVmVyZGljdCkge1xuICAgICAgdGhpcy5zdWJtaXRIaW50LnRleHRDb250ZW50ID0gJ1NlbGVjdCBhIHNhbXBsaW5nIHZlcmRpY3QgdG8gc3VibWl0Lic7XG4gICAgfSBlbHNlIGlmIChvcHRzLnByb2JhdGlvbiAmJiAhb3B0cy5vdmVyc2lnaHRDZXJ0aWZpZWQpIHtcbiAgICAgIHRoaXMuc3VibWl0SGludC50ZXh0Q29udGVudCA9ICdQcm9iYXRpb246IGNlcnRpZnkgb3ZlcnNpZ2h0IGxvZyBmaXJzdC4nO1xuICAgIH0gZWxzZSBpZiAob3B0cy5uZXV0cmFsaXR5UGN0IDwgMTAwKSB7XG4gICAgICB0aGlzLnN1Ym1pdEhpbnQudGV4dENvbnRlbnQgPSAnV2FybmluZzogbG9hZGVkIHdvcmRpbmcgcmVtYWlucyEgUmVhZHkgdG8gc3VibWl0Lic7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc3VibWl0SGludC50ZXh0Q29udGVudCA9ICdBdWRpdCByZWFkeSBmb3IgbW9ybmluZyBwcmVzcyBydW4uJztcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc2hvd0hlYWRsaW5lTW9kYWwob3V0Y29tZTogQ2FzZU91dGNvbWUsIGlzTGFzdENhc2U6IGJvb2xlYW4sIHJlcHV0YXRpb246IG51bWJlcik6IHZvaWQge1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZWRnZXItZWRpdGlvbicpIS50ZXh0Q29udGVudCA9IG91dGNvbWUucGFzc2VkXG4gICAgICA/ICdNT1JOSU5HIEVESVRJT04gXHUyMDIyIFZFUklGSUVEIFBPTEwnXG4gICAgICA6ICdNT1JOSU5HIEVESVRJT04gXHUyMDIyIENPUlJFQ1RJT04gREVTSyc7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xlZGdlci1jYXNlLW51bScpIS50ZXh0Q29udGVudCA9IGBDQVNFICMke291dGNvbWUuY2FzZUlkfWA7XG5cbiAgICBjb25zdCBzdGFtcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZWRnZXItc3RhbXAnKSE7XG4gICAgc3RhbXAudGV4dENvbnRlbnQgPSBvdXRjb21lLnBhc3NlZCA/ICdNRVRIT0RPTE9HWSBWRVJJRklFRCcgOiAnUkVUUkFDVElPTiBJU1NVRUQnO1xuICAgIHN0YW1wLmNsYXNzTmFtZSA9IGBzdGFtcC1iYW5uZXIgJHtvdXRjb21lLnBhc3NlZCA/ICd2ZXJpZmllZCcgOiAncmV0cmFjdGlvbid9YDtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZWRnZXItaGVhZGxpbmUnKSEudGV4dENvbnRlbnQgPSBvdXRjb21lLmhlYWRsaW5lO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZWRnZXItZGVjaycpIS50ZXh0Q29udGVudCA9IG91dGNvbWUuZGVjaztcblxuICAgIGNvbnN0IHJlcFNpZ24gPSBvdXRjb21lLnJlcHV0YXRpb25EZWx0YSA+PSAwID8gJysnIDogJyc7XG4gICAgY29uc3QgYmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGVkZ2VyLWJyZWFrZG93bicpITtcbiAgICBiZC5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2IGNsYXNzPVwiYmQtcm93XCI+PHNwYW4+U2FtcGxpbmcgVmVyZGljdDo8L3NwYW4+PHN0cm9uZz4ke291dGNvbWUuc2FtcGxpbmdDb3JyZWN0ID8gJ1BBU1MgXHUyNzEzJyA6ICdGQUlMRUQgXHUyNzE3J308L3N0cm9uZz48L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJiZC1yb3dcIj48c3Bhbj5RdWVzdGlvbiBOZXV0cmFsaXR5Ojwvc3Bhbj48c3Ryb25nPiR7b3V0Y29tZS5xdWVzdGlvbk5ldXRyYWwgPyAnTkVVVFJBTCBcdTI3MTMnIDogJ0JJQVNFRCBcdTI3MTcnfTwvc3Ryb25nPjwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cImJkLXJvd1wiPjxzcGFuPkF1ZGl0IFNjb3JlIEVhcm5lZDo8L3NwYW4+PHN0cm9uZz4rJHtvdXRjb21lLnNjb3JlRWFybmVkfSBwdHM8L3N0cm9uZz48L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJiZC1yb3dcIj48c3Bhbj5JbnN0aXR1dGUgUmVwdXRhdGlvbjo8L3NwYW4+PHN0cm9uZz4ke3JlcFNpZ259JHtvdXRjb21lLnJlcHV0YXRpb25EZWx0YX0lIChOb3cgJHtyZXB1dGF0aW9ufSUpPC9zdHJvbmc+PC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiYmQtbm90ZVwiPiR7b3V0Y29tZS5kaWFnbm9zdGljfTwvZGl2PlxuICAgIGA7XG5cbiAgICBjb25zdCBuZXh0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1uZXh0LWNhc2UnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICBpZiAocmVwdXRhdGlvbiA8PSAwKSB7XG4gICAgICBuZXh0QnRuLnRleHRDb250ZW50ID0gJ1ZpZXcgRmluYWwgSW5xdWlyeSc7XG4gICAgfSBlbHNlIGlmIChpc0xhc3RDYXNlKSB7XG4gICAgICBuZXh0QnRuLnRleHRDb250ZW50ID0gJ1ZpZXcgU2hpZnQgUmVwb3J0JztcbiAgICB9IGVsc2Uge1xuICAgICAgbmV4dEJ0bi50ZXh0Q29udGVudCA9ICdOZXh0IEF1ZGl0IENhc2UnO1xuICAgIH1cblxuICAgIHRoaXMubmV3c3BhcGVyTW9kYWwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gIH1cblxuICBwdWJsaWMgc2hvd1N1bW1hcnlNb2RhbChvcHRzOiB7XG4gICAgc2h1dHRlcmVkOiBib29sZWFuO1xuICAgIHNjb3JlOiBudW1iZXI7XG4gICAgcmVwdXRhdGlvbjogbnVtYmVyO1xuICAgIGNhc2VzUGFzc2VkOiBudW1iZXI7XG4gICAgdG90YWxDYXNlczogbnVtYmVyO1xuICAgIG91dGNvbWVzOiBDYXNlT3V0Y29tZVtdO1xuICB9KTogdm9pZCB7XG4gICAgdGhpcy5uZXdzcGFwZXJNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICBjb25zdCBzdGFtcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW1tYXJ5LXN0YW1wJykhO1xuICAgIGNvbnN0IGhlYWRsaW5lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktaGVhZGxpbmUnKSE7XG4gICAgY29uc3QgZGVjayA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW1tYXJ5LWRlY2snKSE7XG4gICAgY29uc3QgdGFnID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktc3RhdHVzLXRhZycpITtcblxuICAgIGlmIChvcHRzLnNodXR0ZXJlZCkge1xuICAgICAgdGFnLnRleHRDb250ZW50ID0gJ0lOU1RJVFVURSBTSFVUVEVSRUQnO1xuICAgICAgc3RhbXAudGV4dENvbnRlbnQgPSAnQ0hBUlRFUiBSRVZPS0VEJztcbiAgICAgIHN0YW1wLmNsYXNzTmFtZSA9ICdzdGFtcC1iYW5uZXIgcmV0cmFjdGlvbic7XG4gICAgICBoZWFkbGluZS50ZXh0Q29udGVudCA9ICdOYXRpb25hbCBDaXZpYyBQb2xsaW5nIEluc3RpdHV0ZSBTdXNwZW5kZWQgQWZ0ZXIgUmV0cmFjdGlvbnMnO1xuICAgICAgZGVjay50ZXh0Q29udGVudCA9XG4gICAgICAgICdSZXBlYXRlZCBiaWFzZWQgcG9sbHMgZXJvZGVkIHB1YmxpYyBjb25maWRlbmNlIHRvIHplcm8uIFJldmlldyB5b3VyIG1ldGhvZG9sb2d5IG5vdGVzIGFuZCBsYXVuY2ggYSBmcmVzaCBhdWRpdCBzaGlmdC4nO1xuICAgIH0gZWxzZSBpZiAob3B0cy5jYXNlc1Bhc3NlZCA+PSA0KSB7XG4gICAgICB0YWcudGV4dENvbnRlbnQgPSAnRElTVElOR1VJU0hFRCBTSElGVCc7XG4gICAgICBzdGFtcC50ZXh0Q29udGVudCA9ICdDSElFRiBNRVRIT0RPTE9HSVNUJztcbiAgICAgIHN0YW1wLmNsYXNzTmFtZSA9ICdzdGFtcC1iYW5uZXIgdmVyaWZpZWQnO1xuICAgICAgaGVhZGxpbmUudGV4dENvbnRlbnQgPSAnQ2l2aWMgTGVkZ2VyIFByYWlzZXMgUG9sbGluZyBJbnN0aXR1dGVcdTIwMTlzIEdvbGQtU3RhbmRhcmQgQWNjdXJhY3knO1xuICAgICAgZGVjay50ZXh0Q29udGVudCA9XG4gICAgICAgICdZb3VyIHNoYXJwIGV5ZSBjYXVnaHQgY29udmVuaWVuY2UgY2x1c3RlcnMsIHZvbHVudGFyeSBjYWxsLWluIGJpYXMsIGFuZCBsZWFkaW5nIHdvcmRpbmcgYmVmb3JlIHRoZSBtb3JuaW5nIHByZXNzZXMgcm9sbGVkLic7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRhZy50ZXh0Q29udGVudCA9ICdTSElGVCBDT01QTEVURSc7XG4gICAgICBzdGFtcC50ZXh0Q29udGVudCA9ICdBVURJVCBSRVZJRVdFRCc7XG4gICAgICBzdGFtcC5jbGFzc05hbWUgPSAnc3RhbXAtYmFubmVyIHZlcmlmaWVkJztcbiAgICAgIGhlYWRsaW5lLnRleHRDb250ZW50ID0gJ0luc3RpdHV0ZSBDb21wbGV0ZXMgTW9ybmluZyBQcmVzcyBDeWNsZSBVbmRlciBTY3J1dGlueSc7XG4gICAgICBkZWNrLnRleHRDb250ZW50ID1cbiAgICAgICAgJ1NldmVyYWwgYWNjdXJhdGUgcmVwb3J0cyBtYWRlIHByaW50LCB0aG91Z2ggYSBmZXcgbWV0aG9kb2xvZ3kgc2xpcHMgdHJpZ2dlcmVkIGNvcnJlY3Rpb25zLiBSdW4gYW5vdGhlciBzaGlmdCB0byBhaW0gZm9yIDUvNSEnO1xuICAgIH1cblxuICAgIGNvbnN0IGJkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktYnJlYWtkb3duJykhO1xuICAgIGNvbnN0IHJvd3MgPSBvcHRzLm91dGNvbWVzXG4gICAgICAubWFwKFxuICAgICAgICAobykgPT5cbiAgICAgICAgICBgPGRpdiBjbGFzcz1cImJkLXJvd1wiPjxzcGFuPkNhc2UgJHtvLmNhc2VJZH06ICR7by50aXRsZX08L3NwYW4+PHN0cm9uZz4ke28ucGFzc2VkID8gJ1ZFUklGSUVEIFx1MjcxMycgOiAnUkVUUkFDVEVEIFx1MjcxNyd9PC9zdHJvbmc+PC9kaXY+YCxcbiAgICAgIClcbiAgICAgIC5qb2luKCcnKTtcbiAgICBiZC5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2IGNsYXNzPVwiYmQtcm93XCI+PHNwYW4+VG90YWwgQXVkaXQgU2NvcmU6PC9zcGFuPjxzdHJvbmc+JHtvcHRzLnNjb3JlfSBwdHM8L3N0cm9uZz48L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJiZC1yb3dcIj48c3Bhbj5DYXNlcyBWZXJpZmllZDo8L3NwYW4+PHN0cm9uZz4ke29wdHMuY2FzZXNQYXNzZWR9IC8gJHtvcHRzLnRvdGFsQ2FzZXN9PC9zdHJvbmc+PC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiYmQtcm93XCI+PHNwYW4+RmluYWwgUmVwdXRhdGlvbjo8L3NwYW4+PHN0cm9uZz4ke29wdHMucmVwdXRhdGlvbn0lPC9zdHJvbmc+PC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiYmQtbm90ZVwiPiR7cm93c308L2Rpdj5cbiAgICBgO1xuXG4gICAgdGhpcy5zdW1tYXJ5TW9kYWwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gIH1cbn1cbiJdLAogICJtYXBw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RUFBRTtBQUFBLFFBQ25ELFFBQVE7QUFBQSxVQUNOLE1BQU07QUFBQSxVQUNOLFlBQVksS0FBSztBQUFBLFVBQ2pCLFdBQVcsS0FBSztBQUFBLFFBQ2xCO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFBQSxJQUVRLHVCQUE2QjtBQUNuQyxZQUFNLE9BQU87QUFDYixhQUFPLE9BQU87QUFBQSxRQUNaLElBQUksUUFBUTtBQUNWLGlCQUFPLEtBQUssWUFBWTtBQUFBLFFBQzFCO0FBQUEsUUFDQSxJQUFJLFNBQWlCO0FBQ25CLGVBQUssZUFBZSxPQUFPO0FBQUEsUUFDN0I7QUFBQSxRQUNBLFFBQVE7QUFDTixlQUFLLFNBQVM7QUFBQSxRQUNoQjtBQUFBLFFBQ0EsU0FBUztBQUNQLGVBQUssU0FBUztBQUFBLFFBQ2hCO0FBQUEsUUFDQSxZQUFZO0FBQ1YsZUFBSyxVQUFVO0FBQUEsUUFDakI7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFFQSxPQUFLLFNBQVMsTUFBTSxNQUFNLEtBQUssTUFBTTtBQUNuQyxRQUFJLHNCQUFzQjtBQUFBLEVBQzVCLENBQUM7IiwKICAibmFtZXMiOiBbImltcG9ydF9waGFzZXIiLCAiUGhhc2VyIiwgIlBoYXNlciJdCn0K
