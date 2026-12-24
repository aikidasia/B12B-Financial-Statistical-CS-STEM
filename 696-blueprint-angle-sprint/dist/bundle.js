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
  var BGM_KEY = "bgm_blueprint";
  var BGM_URL = "assets/audio/bgm_blueprint.mp3";
  var COMBO_SCALE = [
    523.25,
    587.33,
    659.25,
    783.99,
    880,
    1046.5,
    1174.66,
    1318.51,
    1567.98,
    1760
  ];
  var BlueprintAudio = class {
    manager;
    bgmLoaded = false;
    bgmPlaying = false;
    constructor() {
      this.manager = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.65,
        muteStorageKey: "blueprint_angle_sprint_muted",
        defaultSfxMinGapMs: 25
      });
    }
    isMuted() {
      return this.manager.isMuted();
    }
    toggleMute() {
      const muted = this.manager.toggleMute();
      if (!muted && this.bgmLoaded && !this.bgmPlaying) {
        this.startBgm();
      }
      return muted;
    }
    async unlockAndStartBgm() {
      this.manager.unlock();
      if (!this.bgmLoaded) {
        try {
          const res = await this.manager.load({ [BGM_KEY]: BGM_URL });
          this.bgmLoaded = res.loaded.includes(BGM_KEY);
        } catch {
          this.bgmLoaded = false;
        }
      }
      if (this.bgmLoaded && !this.bgmPlaying) {
        this.startBgm();
      }
    }
    startBgm() {
      if (!this.bgmLoaded) return;
      this.bgmPlaying = true;
      this.manager.playBgm(BGM_KEY, { loop: true, volume: 0.28, fadeMs: 600 });
    }
    getSynthTarget() {
      if (this.manager.isMuted()) return null;
      this.manager.unlock();
      const ctx = this.manager.context;
      const out = this.manager.sfxGain;
      if (!ctx || !out || ctx.state === "suspended") return null;
      return { ctx, out };
    }
    /** Crisp digital blip for selecting a node or button */
    playBlip() {
      const target = this.getSynthTarget();
      if (!target) return;
      const { ctx, out } = target;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.045);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 6e-3);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.055);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.06);
    }
    /** Rising sci-fi crystalline chime scaled by active combo */
    playCorrect(combo) {
      const target = this.getSynthTarget();
      if (!target) return;
      const { ctx, out } = target;
      const now = ctx.currentTime;
      const idx = Math.min(Math.max(0, combo - 1), COMBO_SCALE.length - 1);
      const baseFreq = COMBO_SCALE[idx];
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "triangle";
      osc1.frequency.setValueAtTime(baseFreq, now);
      osc1.frequency.exponentialRampToValueAtTime(baseFreq * 1.006, now + 0.18);
      gain1.gain.setValueAtTime(1e-3, now);
      gain1.gain.linearRampToValueAtTime(0.24, now + 8e-3);
      gain1.gain.exponentialRampToValueAtTime(1e-3, now + 0.24);
      osc1.connect(gain1);
      gain1.connect(out);
      osc1.start(now);
      osc1.stop(now + 0.25);
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(baseFreq * 1.5, now + 0.035);
      gain2.gain.setValueAtTime(1e-3, now + 0.035);
      gain2.gain.linearRampToValueAtTime(0.16, now + 0.045);
      gain2.gain.exponentialRampToValueAtTime(1e-3, now + 0.28);
      osc2.connect(gain2);
      gain2.connect(out);
      osc2.start(now + 0.035);
      osc2.stop(now + 0.29);
    }
    /** Subtle cyan energy sweep when a chained node unlocks */
    playChainUnlock() {
      const target = this.getSynthTarget();
      if (!target) return;
      const { ctx, out } = target;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, now + 0.04);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.22);
      gain.gain.setValueAtTime(1e-3, now + 0.04);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.07);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.24);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + 0.04);
      osc.stop(now + 0.25);
    }
    /** Crisp arpeggio chord when an entire diagram is cleared */
    playDiagramClear() {
      const target = this.getSynthTarget();
      if (!target) return;
      const { ctx, out } = target;
      const now = ctx.currentTime;
      const notes = [659.25, 880, 1318.51];
      notes.forEach((freq, i) => {
        const t = now + i * 0.045;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(1e-3, t);
        gain.gain.linearRampToValueAtTime(0.14, t + 8e-3);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.26);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.27);
      });
    }
    /** Low error buzz when wrong click wipes combo */
    playWrong() {
      const target = this.getSynthTarget();
      if (!target) return;
      const { ctx, out } = target;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(98, now + 0.19);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(620, now);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.22);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.23);
    }
    /** Subtle warning pulse in the final 10 seconds */
    playTick(urgent = false) {
      const target = this.getSynthTarget();
      if (!target) return;
      const { ctx, out } = target;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(urgent ? 1240 : 880, now);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(urgent ? 0.11 : 0.07, now + 4e-3);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.05);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.06);
    }
    /** Sprint completion fanfare */
    playFinish() {
      const target = this.getSynthTarget();
      if (!target) return;
      const { ctx, out } = target;
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const t = now + i * 0.07;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(1e-3, t);
        gain.gain.linearRampToValueAtTime(0.18, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.42);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.44);
      });
    }
  };

  // src/puzzles.ts
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function shuffle(arr) {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  function buildChoices(correct, distractors) {
    const unique = /* @__PURE__ */ new Set([correct]);
    for (const d of distractors) {
      if (d !== correct && unique.size < 4) {
        unique.add(d);
      }
    }
    return shuffle(Array.from(unique));
  }
  function midPoint(a, b, offset = 0) {
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    if (offset === 0) return { x: mx, y: my };
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: mx - dy / len * offset, y: my + dx / len * offset };
  }
  var puzzleCounter = 0;
  function nextId(prefix) {
    puzzleCounter += 1;
    return `${prefix}_${puzzleCounter}`;
  }
  function createSpecialRightPuzzle() {
    const variant = Math.floor(Math.random() * 3);
    if (variant === 0) {
      const k2 = pick([3, 4, 5, 6, 7, 8]);
      const hyp = k2 * 2;
      const A2 = { x: -0.52, y: 0.48 };
      const B2 = { x: 0.58, y: 0.48 };
      const C2 = { x: -0.52, y: -0.22 };
      const shortPos2 = midPoint(C2, A2, 0.14);
      const longPos = midPoint(A2, B2, 0.14);
      const n12 = {
        id: "n1",
        x: shortPos2.x,
        y: shortPos2.y,
        prompt: "Short leg opposite 30\xB0",
        answer: `${k2}`,
        choices: buildChoices(`${k2}`, [`${k2}\u221A2`, `${k2}\u221A3`, `${hyp - 2}`, `${k2 + 2}`]),
        theorem: "30-60-90: SHORT = \xBD HYP",
        solved: false,
        solveAnim: 0,
        unlockAnim: 1
      };
      const n22 = {
        id: "n2",
        x: longPos.x,
        y: longPos.y,
        prompt: "Long leg opposite 60\xB0",
        answer: `${k2}\u221A3`,
        choices: buildChoices(`${k2}\u221A3`, [`${k2}\u221A2`, `${hyp}\u221A3`, `${k2 * 2 - 1}`, `${k2 + 3}`]),
        theorem: "30-60-90: LONG = SHORT\xB7\u221A3",
        requires: "n1",
        solved: false,
        solveAnim: 0,
        unlockAnim: 0
      };
      const diagram2 = {
        kind: "right_triangle",
        A: A2,
        B: B2,
        C: C2,
        sideLabels: [
          { from: B2, to: C2, text: `${hyp}`, offset: -0.11 },
          { from: C2, to: A2, text: `${k2}`, offset: 0.14, nodeId: "n1" },
          { from: A2, to: B2, text: `${k2}\u221A3`, offset: 0.14, nodeId: "n2" }
        ],
        angleArcs: [
          { vertex: A2, p1: B2, p2: C2, label: "90\xB0", isRight: true },
          { vertex: B2, p1: C2, p2: A2, label: "30\xB0" },
          { vertex: C2, p1: A2, p2: B2, label: "60\xB0" }
        ]
      };
      return {
        id: nextId("sr30"),
        category: "special_right",
        categoryLabel: "SPECIAL RIGHT \u0394",
        title: "30-60-90 Ratio Chain",
        diagram: diagram2,
        nodes: [n12, n22]
      };
    }
    if (variant === 1) {
      const k2 = pick([4, 5, 6, 7, 8, 9, 10]);
      const A2 = { x: -0.44, y: 0.46 };
      const B2 = { x: 0.46, y: 0.46 };
      const C2 = { x: -0.44, y: -0.44 };
      const hypPos2 = midPoint(B2, C2, 0.14);
      const angleCPos = { x: C2.x + 0.15, y: C2.y + 0.25 };
      const n12 = {
        id: "n1",
        x: angleCPos.x,
        y: angleCPos.y,
        prompt: "Isosceles right angle",
        answer: "45\xB0",
        choices: buildChoices("45\xB0", ["30\xB0", "60\xB0", "50\xB0"]),
        theorem: "ISOSCELES RIGHT \u2192 45\xB0-45\xB0-90\xB0",
        solved: false,
        solveAnim: 0,
        unlockAnim: 1
      };
      const n22 = {
        id: "n2",
        x: hypPos2.x,
        y: hypPos2.y,
        prompt: "Hypotenuse of 45-45-90 \u0394",
        answer: `${k2}\u221A2`,
        choices: buildChoices(`${k2}\u221A2`, [`${k2}\u221A3`, `${k2 * 2}`, `${k2 + 2}\u221A2`]),
        theorem: "45-45-90: HYP = LEG\xB7\u221A2",
        requires: "n1",
        solved: false,
        solveAnim: 0,
        unlockAnim: 0
      };
      const diagram2 = {
        kind: "right_triangle",
        A: A2,
        B: B2,
        C: C2,
        sideLabels: [
          { from: A2, to: B2, text: `${k2}`, offset: 0.13 },
          { from: C2, to: A2, text: `${k2}`, offset: 0.13 },
          { from: B2, to: C2, text: `${k2}\u221A2`, offset: 0.14, nodeId: "n2" }
        ],
        angleArcs: [
          { vertex: A2, p1: B2, p2: C2, label: "90\xB0", isRight: true },
          { vertex: C2, p1: A2, p2: B2, label: "45\xB0", nodeId: "n1" }
        ],
        ticks: [
          { from: A2, to: B2, count: 1 },
          { from: C2, to: A2, count: 1 }
        ]
      };
      return {
        id: nextId("sr45"),
        category: "special_right",
        categoryLabel: "SPECIAL RIGHT \u0394",
        title: "45-45-90 Isosceles Truss",
        diagram: diagram2,
        nodes: [n12, n22]
      };
    }
    const k = pick([3, 4, 5, 6, 8]);
    const A = { x: -0.52, y: 0.48 };
    const B = { x: 0.56, y: 0.48 };
    const C = { x: -0.52, y: -0.2 };
    const shortPos = midPoint(C, A, 0.14);
    const hypPos = midPoint(B, C, 0.14);
    const n1 = {
      id: "n1",
      x: shortPos.x,
      y: shortPos.y,
      prompt: "Short leg opposite 30\xB0",
      answer: `${k}`,
      choices: buildChoices(`${k}`, [`${k * 2}`, `${k}\u221A2`, `${k + 2}`]),
      theorem: "30-60-90: SHORT = LONG \xF7 \u221A3",
      solved: false,
      solveAnim: 0,
      unlockAnim: 1
    };
    const n2 = {
      id: "n2",
      x: hypPos.x,
      y: hypPos.y,
      prompt: "Hypotenuse (2 \xD7 short leg)",
      answer: `${k * 2}`,
      choices: buildChoices(`${k * 2}`, [`${k * 2}\u221A3`, `${k * 3}`, `${k * 2 + 2}`]),
      theorem: "30-60-90: HYP = 2\xB7SHORT",
      requires: "n1",
      solved: false,
      solveAnim: 0,
      unlockAnim: 0
    };
    const diagram = {
      kind: "right_triangle",
      A,
      B,
      C,
      sideLabels: [
        { from: A, to: B, text: `${k}\u221A3`, offset: 0.13 },
        { from: C, to: A, text: `${k}`, offset: 0.14, nodeId: "n1" },
        { from: B, to: C, text: `${k * 2}`, offset: 0.14, nodeId: "n2" }
      ],
      angleArcs: [
        { vertex: A, p1: B, p2: C, label: "90\xB0", isRight: true },
        { vertex: B, p1: C, p2: A, label: "30\xB0" }
      ]
    };
    return {
      id: nextId("sr30r"),
      category: "special_right",
      categoryLabel: "SPECIAL RIGHT \u0394",
      title: "30-60-90 Reverse Unlock",
      diagram,
      nodes: [n1, n2]
    };
  }
  function createPythagoreanPuzzle() {
    const isChained = Math.random() < 0.55;
    if (isChained) {
      const scale = pick([1, 2]);
      const a1 = 3 * scale;
      const b1 = 4 * scale;
      const shared = 5 * scale;
      const b2 = 12 * scale;
      const c2 = 13 * scale;
      const A2 = { x: -0.68, y: 0.44 };
      const B2 = { x: -0.05, y: 0.44 };
      const C2 = { x: -0.68, y: -0.18 };
      const D = { x: 0.68, y: -0.34 };
      const pA = { x: -0.66, y: 0.46 };
      const pB = { x: -0.06, y: 0.46 };
      const pC = { x: -0.66, y: -0.04 };
      const pD = { x: 0.24, y: -0.46 };
      const sharedPos = midPoint(pB, pC, -0.11);
      const outerHypPos = midPoint(pB, pD, 0.13);
      const n12 = {
        id: "n1",
        x: sharedPos.x,
        y: sharedPos.y,
        prompt: "Shared hypotenuse (3-4-5)",
        answer: `${shared}`,
        choices: buildChoices(`${shared}`, [
          `${shared + 1}`,
          `${shared + 2}`,
          `${b1 + a1}`,
          `${shared - 1}`
        ]),
        theorem: scale === 1 ? "3-4-5 TRIPLE" : "6-8-10 SCALED TRIPLE",
        solved: false,
        solveAnim: 0,
        unlockAnim: 1
      };
      const n2 = {
        id: "n2",
        x: outerHypPos.x,
        y: outerHypPos.y,
        prompt: "Outer truss hypotenuse",
        answer: `${c2}`,
        choices: buildChoices(`${c2}`, [
          `${c2 + 2}`,
          `${c2 - 1}`,
          `${b2 + shared}`,
          `${c2 + 4}`
        ]),
        theorem: scale === 1 ? "5-12-13 TRIPLE" : "10-24-26 SCALED TRIPLE",
        requires: "n1",
        solved: false,
        solveAnim: 0,
        unlockAnim: 0
      };
      const diagram2 = {
        kind: "right_triangle",
        A: pA,
        B: pB,
        C: pC,
        D: pD,
        secondRightAt: "C",
        sideLabels: [
          { from: pC, to: pA, text: `${a1}`, offset: 0.12 },
          { from: pA, to: pB, text: `${b1}`, offset: 0.12 },
          { from: pB, to: pC, text: `${shared}`, offset: -0.11, nodeId: "n1" },
          { from: pC, to: pD, text: `${b2}`, offset: -0.11 },
          { from: pB, to: pD, text: `${c2}`, offset: 0.13, nodeId: "n2" }
        ],
        angleArcs: [
          { vertex: pA, p1: pB, p2: pC, label: "90\xB0", isRight: true },
          { vertex: pC, p1: pB, p2: pD, label: "90\xB0", isRight: true }
        ]
      };
      return {
        id: nextId("pyth_chain"),
        category: "pythagorean",
        categoryLabel: "PYTHAGOREAN TRIPLE",
        title: "Chained Truss Triples",
        diagram: diagram2,
        nodes: [n12, n2]
      };
    }
    const triples = [
      [3, 4, 5, "3-4-5 TRIPLE"],
      [6, 8, 10, "3-4-5 \xD72 TRIPLE"],
      [9, 12, 15, "3-4-5 \xD73 TRIPLE"],
      [15, 20, 25, "3-4-5 \xD75 TRIPLE"],
      [5, 12, 13, "5-12-13 TRIPLE"],
      [10, 24, 26, "5-12-13 \xD72 TRIPLE"],
      [8, 15, 17, "8-15-17 TRIPLE"],
      [7, 24, 25, "7-24-25 TRIPLE"]
    ];
    const [a, b, c, tag] = pick(triples);
    const askHyp = Math.random() < 0.5;
    const A = { x: -0.5, y: 0.46 };
    const B = { x: 0.56, y: 0.46 };
    const C = { x: -0.5, y: -0.34 };
    const targetVal = askHyp ? c : b;
    const targetPos = askHyp ? midPoint(B, C, 0.14) : midPoint(A, B, 0.13);
    const n1 = {
      id: "n1",
      x: targetPos.x,
      y: targetPos.y,
      prompt: askHyp ? "Missing hypotenuse" : "Missing base leg",
      answer: `${targetVal}`,
      choices: buildChoices(`${targetVal}`, [
        `${targetVal + 1}`,
        `${targetVal - 2}`,
        `${targetVal + 2}`,
        `${Math.max(2, targetVal - 1)}`
      ]),
      theorem: tag,
      solved: false,
      solveAnim: 0,
      unlockAnim: 1
    };
    const diagram = {
      kind: "right_triangle",
      A,
      B,
      C,
      sideLabels: [
        { from: C, to: A, text: `${a}`, offset: 0.13 },
        {
          from: A,
          to: B,
          text: `${b}`,
          offset: 0.13,
          nodeId: askHyp ? void 0 : "n1"
        },
        {
          from: B,
          to: C,
          text: `${c}`,
          offset: 0.14,
          nodeId: askHyp ? "n1" : void 0
        }
      ],
      angleArcs: [{ vertex: A, p1: B, p2: C, label: "90\xB0", isRight: true }]
    };
    return {
      id: nextId("pyth"),
      category: "pythagorean",
      categoryLabel: "PYTHAGOREAN TRIPLE",
      title: "Instant Triple Recognition",
      diagram,
      nodes: [n1]
    };
  }
  function createParallelLinesPuzzle() {
    const acute = pick([38, 42, 48, 52, 56, 62, 65, 68, 72, 74]);
    const obtuse = 180 - acute;
    const yTop = -0.32;
    const yBot = 0.34;
    const topInt = { x: 0.18, y: yTop };
    const botInt = { x: -0.18, y: yBot };
    const transAngle = Math.atan2(botInt.y - topInt.y, botInt.x - topInt.x);
    const variant = Math.floor(Math.random() * 2);
    if (variant === 0) {
      const n1Pos2 = { x: botInt.x + 0.22, y: botInt.y - 0.15 };
      const n2Pos2 = { x: botInt.x - 0.24, y: botInt.y - 0.15 };
      const n12 = {
        id: "n1",
        x: n1Pos2.x,
        y: n1Pos2.y,
        prompt: "Corresponding angle",
        answer: `${acute}\xB0`,
        choices: buildChoices(`${acute}\xB0`, [`${obtuse}\xB0`, `${90 - acute}\xB0`, `${acute + 10}\xB0`]),
        theorem: "CORRESPONDING \u2220 ARE EQUAL",
        solved: false,
        solveAnim: 0,
        unlockAnim: 1
      };
      const n22 = {
        id: "n2",
        x: n2Pos2.x,
        y: n2Pos2.y,
        prompt: "Linear-pair supplement",
        answer: `${obtuse}\xB0`,
        choices: buildChoices(`${obtuse}\xB0`, [`${acute}\xB0`, `${obtuse - 10}\xB0`, `${180 - obtuse + 20}\xB0`]),
        theorem: "LINEAR PAIR = 180\xB0",
        requires: "n1",
        solved: false,
        solveAnim: 0,
        unlockAnim: 0
      };
      const diagram2 = {
        kind: "parallel_lines",
        yTop,
        yBot,
        topInt,
        botInt,
        angles: [
          {
            center: topInt,
            startRad: transAngle - Math.PI,
            endRad: 0,
            label: `${acute}\xB0`,
            color: "white"
          },
          {
            center: botInt,
            startRad: transAngle - Math.PI,
            endRad: 0,
            label: `${acute}\xB0`,
            color: "cyan",
            nodeId: "n1"
          },
          {
            center: botInt,
            startRad: -Math.PI,
            endRad: transAngle - Math.PI,
            label: `${obtuse}\xB0`,
            color: "amber",
            nodeId: "n2"
          }
        ]
      };
      return {
        id: nextId("par_corr"),
        category: "parallel_lines",
        categoryLabel: "PARALLEL LINES",
        title: "Transversal Angle Chain",
        diagram: diagram2,
        nodes: [n12, n22]
      };
    }
    const n1Pos = { x: botInt.x + 0.22, y: botInt.y - 0.15 };
    const n2Pos = { x: topInt.x + 0.24, y: topInt.y + 0.15 };
    const n1 = {
      id: "n1",
      x: n1Pos.x,
      y: n1Pos.y,
      prompt: "Alternate interior angle",
      answer: `${acute}\xB0`,
      choices: buildChoices(`${acute}\xB0`, [`${obtuse}\xB0`, `${90 - acute}\xB0`, `${acute + 12}\xB0`]),
      theorem: "ALT INTERIOR \u2220 ARE EQUAL",
      solved: false,
      solveAnim: 0,
      unlockAnim: 1
    };
    const n2 = {
      id: "n2",
      x: n2Pos.x,
      y: n2Pos.y,
      prompt: "Same-side interior angle",
      answer: `${obtuse}\xB0`,
      choices: buildChoices(`${obtuse}\xB0`, [`${acute}\xB0`, `${obtuse + 10}\xB0`, `${obtuse - 12}\xB0`]),
      theorem: "CO-INTERIOR \u2220 SUM TO 180\xB0",
      requires: "n1",
      solved: false,
      solveAnim: 0,
      unlockAnim: 0
    };
    const diagram = {
      kind: "parallel_lines",
      yTop,
      yBot,
      topInt,
      botInt,
      angles: [
        {
          center: topInt,
          startRad: transAngle,
          endRad: Math.PI,
          label: `${acute}\xB0`,
          color: "white"
        },
        {
          center: botInt,
          startRad: transAngle - Math.PI,
          endRad: 0,
          label: `${acute}\xB0`,
          color: "cyan",
          nodeId: "n1"
        },
        {
          center: topInt,
          startRad: 0,
          endRad: transAngle,
          label: `${obtuse}\xB0`,
          color: "amber",
          nodeId: "n2"
        }
      ]
    };
    return {
      id: nextId("par_alt"),
      category: "parallel_lines",
      categoryLabel: "PARALLEL LINES",
      title: "Alternate Interior Chain",
      diagram,
      nodes: [n1, n2]
    };
  }
  function createCircleTheoremPuzzle() {
    const variant = Math.floor(Math.random() * 3);
    const center = { x: 0, y: 0.03 };
    const radius = 0.62;
    if (variant === 0) {
      const inscribed = pick([32, 36, 40, 44, 48, 52, 55, 58, 64]);
      const central = inscribed * 2;
      const askInscribed = Math.random() < 0.65;
      const pA2 = 0.32;
      const pB2 = Math.PI - 0.32;
      const pC2 = -Math.PI / 2 - 0.18;
      const cPt2 = {
        x: center.x + Math.cos(pC2) * radius,
        y: center.y + Math.sin(pC2) * radius
      };
      const nodePos = askInscribed ? { x: cPt2.x + 0.06, y: cPt2.y + 0.24 } : { x: center.x, y: center.y + 0.2 };
      const answer = askInscribed ? `${inscribed}\xB0` : `${central}\xB0`;
      const distractors = askInscribed ? [`${central}\xB0`, `${inscribed + 10}\xB0`, `${90 - inscribed}\xB0`, `${inscribed - 8}\xB0`] : [`${inscribed}\xB0`, `${central + 20}\xB0`, `${180 - inscribed}\xB0`, `${central - 10}\xB0`];
      const n12 = {
        id: "n1",
        x: nodePos.x,
        y: nodePos.y,
        prompt: askInscribed ? "Inscribed angle (\xBD central)" : "Central angle (2 \xD7 inscribed)",
        answer,
        choices: buildChoices(answer, distractors),
        theorem: askInscribed ? "INSCRIBED \u2220 = \xBD CENTRAL \u2220" : "CENTRAL \u2220 = 2 \xD7 INSCRIBED \u2220",
        solved: false,
        solveAnim: 0,
        unlockAnim: 1
      };
      const diagram2 = {
        kind: "circle_theorem",
        center,
        radius,
        points: { A: pA2, B: pB2, C: pC2 },
        segments: [
          { from: "O", to: "A", dashed: true },
          { from: "O", to: "B", dashed: true },
          { from: "C", to: "A" },
          { from: "C", to: "B" }
        ],
        sector: { startRad: pA2, endRad: pB2 },
        angleArcs: [
          {
            vertex: "O",
            p1: "A",
            p2: "B",
            label: `${central}\xB0`,
            nodeId: askInscribed ? void 0 : "n1"
          },
          {
            vertex: "C",
            p1: "A",
            p2: "B",
            label: `${inscribed}\xB0`,
            nodeId: askInscribed ? "n1" : void 0
          }
        ]
      };
      return {
        id: nextId("circ_ins"),
        category: "circle_theorems",
        categoryLabel: "CIRCLE THEOREM",
        title: "Inscribed & Central Angle",
        diagram: diagram2,
        nodes: [n12]
      };
    }
    if (variant === 1) {
      const configs = [
        { deg: 60, frac: "1/6", r: 6, arc: "2\u03C0", fracDist: ["1/4", "1/3", "1/8"], arcDist: ["3\u03C0", "6\u03C0", "\u03C0"] },
        { deg: 90, frac: "1/4", r: 8, arc: "4\u03C0", fracDist: ["1/3", "1/6", "1/2"], arcDist: ["2\u03C0", "8\u03C0", "6\u03C0"] },
        { deg: 120, frac: "1/3", r: 6, arc: "4\u03C0", fracDist: ["1/4", "1/6", "2/3"], arcDist: ["2\u03C0", "6\u03C0", "3\u03C0"] },
        { deg: 45, frac: "1/8", r: 8, arc: "2\u03C0", fracDist: ["1/6", "1/4", "1/12"], arcDist: ["4\u03C0", "\u03C0", "3\u03C0"] },
        { deg: 120, frac: "1/3", r: 9, arc: "6\u03C0", fracDist: ["1/4", "1/6", "1/2"], arcDist: ["3\u03C0", "9\u03C0", "4\u03C0"] }
      ];
      const cfg = pick(configs);
      const startRad = -cfg.deg * (Math.PI / 180) * 0.5;
      const endRad = cfg.deg * (Math.PI / 180) * 0.5;
      const n12 = {
        id: "n1",
        x: center.x + 0.34,
        y: center.y,
        prompt: `Sector fraction (${cfg.deg}\xB0 / 360\xB0)`,
        answer: cfg.frac,
        choices: buildChoices(cfg.frac, cfg.fracDist),
        theorem: `SECTOR RATIO = ${cfg.deg}\xB0/360\xB0`,
        solved: false,
        solveAnim: 0,
        unlockAnim: 1
      };
      const n22 = {
        id: "n2",
        x: center.x + radius + 0.16,
        y: center.y,
        prompt: `Arc length (r = ${cfg.r})`,
        answer: cfg.arc,
        choices: buildChoices(cfg.arc, cfg.arcDist),
        theorem: "ARC = FRACTION \xD7 2\u03C0r",
        requires: "n1",
        solved: false,
        solveAnim: 0,
        unlockAnim: 0
      };
      const diagram2 = {
        kind: "circle_theorem",
        center,
        radius,
        points: { A: startRad, B: endRad },
        segments: [
          { from: "O", to: "A", label: `r=${cfg.r}` },
          { from: "O", to: "B" }
        ],
        sector: { startRad, endRad, label: cfg.arc, nodeId: "n2" },
        angleArcs: [{ vertex: "O", p1: "A", p2: "B", label: `${cfg.deg}\xB0` }],
        givenBadge: `C = ${cfg.r * 2}\u03C0`
      };
      return {
        id: nextId("circ_arc"),
        category: "circle_theorems",
        categoryLabel: "ARC & SECTOR RATIO",
        title: "Sector Ratio \u2192 Arc Length",
        diagram: diagram2,
        nodes: [n12, n22]
      };
    }
    const angleA = pick([28, 32, 35, 38, 42, 54, 58, 62]);
    const angleB = 90 - angleA;
    const pA = Math.PI;
    const pB = 0;
    const pC = -Math.PI * 0.64;
    const cPt = {
      x: center.x + Math.cos(pC) * radius,
      y: center.y + Math.sin(pC) * radius
    };
    const bPt = {
      x: center.x + Math.cos(pB) * radius,
      y: center.y + Math.sin(pB) * radius
    };
    const n1 = {
      id: "n1",
      x: cPt.x + 0.08,
      y: cPt.y + 0.2,
      prompt: "Angle inscribed on diameter",
      answer: "90\xB0",
      choices: buildChoices("90\xB0", ["60\xB0", "120\xB0", `${180 - angleA}\xB0`]),
      theorem: "THALES: DIAMETER \u2192 90\xB0 \u2220",
      solved: false,
      solveAnim: 0,
      unlockAnim: 1
    };
    const n2 = {
      id: "n2",
      x: bPt.x - 0.24,
      y: bPt.y - 0.14,
      prompt: "Complementary angle at B",
      answer: `${angleB}\xB0`,
      choices: buildChoices(`${angleB}\xB0`, [`${angleA}\xB0`, `${angleB + 10}\xB0`, `${180 - angleA}\xB0`]),
      theorem: "RIGHT \u0394 ACUTE \u2220 SUM = 90\xB0",
      requires: "n1",
      solved: false,
      solveAnim: 0,
      unlockAnim: 0
    };
    const diagram = {
      kind: "circle_theorem",
      center,
      radius,
      points: { A: pA, B: pB, C: pC },
      segments: [
        { from: "A", to: "B", dashed: true },
        { from: "A", to: "C" },
        { from: "C", to: "B" }
      ],
      angleArcs: [
        { vertex: "A", p1: "C", p2: "B", label: `${angleA}\xB0` },
        { vertex: "C", p1: "A", p2: "B", label: "90\xB0", isRight: true, nodeId: "n1" },
        { vertex: "B", p1: "C", p2: "A", label: `${angleB}\xB0`, nodeId: "n2" }
      ],
      givenBadge: "AB = DIAMETER"
    };
    return {
      id: nextId("circ_thales"),
      category: "circle_theorems",
      categoryLabel: "CIRCLE THEOREM",
      title: "Semicircle Right-Angle Chain",
      diagram,
      nodes: [n1, n2]
    };
  }
  function formatSignedTerm(variable, val) {
    if (val === 0) return `${variable}\xB2`;
    return val > 0 ? `(${variable} - ${val})\xB2` : `(${variable} + ${Math.abs(val)})\xB2`;
  }
  function formatLinearTerm(variable, coeff) {
    if (coeff === 0) return "";
    return coeff > 0 ? ` + ${coeff}${variable}` : ` - ${Math.abs(coeff)}${variable}`;
  }
  function createCoordCirclePuzzle() {
    const h = pick([-4, -3, -2, -1, 1, 2, 3, 4]);
    const k = pick([-3, -2, -1, 1, 2, 3]);
    const r = pick([2, 3, 4, 5]);
    const gridMax = 7;
    const completingSquare = Math.random() < 0.5;
    let equation;
    if (!completingSquare) {
      equation = `${formatSignedTerm("x", h)} + ${formatSignedTerm("y", k)} = ${r * r}`;
    } else {
      const rhs = r * r - h * h - k * k;
      equation = `x\xB2${formatLinearTerm("x", -2 * h)} + y\xB2${formatLinearTerm("y", -2 * k)} = ${rhs}`;
    }
    const plotCenterX = 0;
    const plotCenterY = 0.12;
    const plotHalfSize = 0.64;
    const toNormX = (gx) => plotCenterX + gx / gridMax * plotHalfSize;
    const toNormY = (gy) => plotCenterY - gy / gridMax * plotHalfSize;
    const cx = toNormX(h);
    const cy = toNormY(k);
    const dirX = h > 2 ? -1 : 1;
    const dirY = k > 1 ? -1 : 1;
    const rx = toNormX(h + dirX * Math.max(r * 0.78, 2.3));
    const ry = toNormY(k + dirY * Math.max(r * 0.55, 1.8));
    const centerStr = `(${h}, ${k})`;
    const centerDistractors = [
      `(${-h}, ${-k})`,
      `(${h}, ${-k})`,
      `(${-h}, ${k})`,
      `(${k}, ${h})`
    ];
    const n1 = {
      id: "n1",
      x: cx,
      y: cy,
      prompt: completingSquare ? "Center (half & flip signs)" : "Circle center (h, k)",
      answer: centerStr,
      choices: buildChoices(centerStr, centerDistractors),
      theorem: completingSquare ? "COMPLETE SQUARE: (-D/2, -E/2)" : "STANDARD FORM CENTER (h, k)",
      solved: false,
      solveAnim: 0,
      unlockAnim: 1
    };
    const n2 = {
      id: "n2",
      x: rx,
      y: ry,
      prompt: "Circle radius r",
      answer: `${r}`,
      choices: buildChoices(`${r}`, [`${r * r}`, `${r + 1}`, `${Math.max(1, r - 1)}`, `${r * 2}`]),
      theorem: completingSquare ? "r = \u221A(RHS + h\xB2 + k\xB2)" : "RADIUS r = \u221A(r\xB2)",
      requires: "n1",
      solved: false,
      solveAnim: 0,
      unlockAnim: 0
    };
    const diagram = {
      kind: "coord_circle",
      h,
      k,
      r,
      gridMax,
      equation,
      centerNodeId: "n1",
      radiusNodeId: "n2"
    };
    return {
      id: nextId("coord"),
      category: "coord_circle",
      categoryLabel: "COORDINATE CIRCLE",
      title: completingSquare ? "Complete-the-Square Sight" : "Circle Equation Sight",
      diagram,
      nodes: [n1, n2]
    };
  }
  var ALL_CATEGORIES = [
    "special_right",
    "pythagorean",
    "parallel_lines",
    "circle_theorems",
    "coord_circle"
  ];
  var PuzzleDeck = class {
    queue = [];
    lastCategory = null;
    reset() {
      this.queue = [];
      this.lastCategory = null;
    }
    next() {
      if (this.queue.length === 0) {
        let batch = shuffle([...ALL_CATEGORIES]);
        if (this.lastCategory && batch[0] === this.lastCategory) {
          [batch[0], batch[batch.length - 1]] = [batch[batch.length - 1], batch[0]];
        }
        this.queue = batch;
      }
      const cat = this.queue.shift();
      this.lastCategory = cat;
      switch (cat) {
        case "special_right":
          return createSpecialRightPuzzle();
        case "pythagorean":
          return createPythagoreanPuzzle();
        case "parallel_lines":
          return createParallelLinesPuzzle();
        case "circle_theorems":
          return createCircleTheoremPuzzle();
        case "coord_circle":
          return createCoordCirclePuzzle();
      }
    }
  };

  // src/renderer.ts
  var BlueprintRenderer = class {
    canvas;
    ctx;
    width = 1280;
    height = 720;
    dpr = 1;
    stage = { cx: 640, cy: 340, scale: 220, width: 1280, height: 720 };
    time = 0;
    shakeTime = 0;
    redFlash = 0;
    cyanFlash = 0;
    puzzleEnterAnim = 1;
    particles = [];
    beams = [];
    floaters = [];
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Could not initialize 2D canvas context");
      }
      this.ctx = ctx;
      this.resize();
    }
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(320, Math.floor(rect.width || window.innerWidth));
      this.height = Math.max(240, Math.floor(rect.height || window.innerHeight));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      const isShortLandscape = this.height < 460;
      const topReserve = isShortLandscape ? 72 : 108;
      const bottomReserve = isShortLandscape ? 104 : 158;
      const availH = Math.max(140, this.height - topReserve - bottomReserve);
      const availW = Math.max(260, this.width - 48);
      const scale = Math.min(availW * 0.48, availH * 0.48, 255);
      const cy = topReserve + availH * 0.5;
      const cx = this.width * 0.5;
      this.stage = { cx, cy, scale, width: this.width, height: this.height };
    }
    getStage() {
      return this.stage;
    }
    normToScreen(p) {
      return {
        x: this.stage.cx + p.x * this.stage.scale,
        y: this.stage.cy + p.y * this.stage.scale
      };
    }
    spawnSolveBurst(normPos, color = "#00F0FF", count = 24) {
      const pt = this.normToScreen(normPos);
      const palette = [color, "#FFFFFF", "#5CE1FF", "#00B8D4"];
      for (let i = 0; i < count; i++) {
        const angle = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.45;
        const speed = 75 + Math.random() * 210;
        const shapes = ["diamond", "square", "line"];
        this.particles.push({
          x: pt.x,
          y: pt.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 3 + Math.random() * 5,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.35,
          color: palette[i % palette.length],
          shape: shapes[i % shapes.length],
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 8
        });
      }
    }
    spawnDiagramShower() {
      const { cx, cy, scale } = this.stage;
      for (let i = 0; i < 36; i++) {
        const rx = cx + (Math.random() - 0.5) * scale * 1.5;
        const ry = cy + (Math.random() - 0.5) * scale * 1.1;
        const angle = Math.random() * Math.PI * 2;
        const speed = 40 + Math.random() * 140;
        this.particles.push({
          x: rx,
          y: ry,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 35,
          size: 3 + Math.random() * 4.5,
          life: 0,
          maxLife: 0.5 + Math.random() * 0.4,
          color: i % 3 === 0 ? "#FFFFFF" : "#00F0FF",
          shape: i % 2 === 0 ? "diamond" : "line",
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 6
        });
      }
    }
    spawnChainBeam(fromNorm, toNorm) {
      const a = this.normToScreen(fromNorm);
      const b = this.normToScreen(toNorm);
      this.beams.push({
        fromX: a.x,
        fromY: a.y,
        toX: b.x,
        toY: b.y,
        progress: 0,
        duration: 0.34
      });
    }
    spawnFloatingText(normPos, text, subtext, color = "#00F0FF") {
      const pt = this.normToScreen(normPos);
      this.floaters.push({
        x: pt.x,
        y: pt.y - 34,
        text,
        subtext,
        color,
        life: 0,
        maxLife: 0.85
      });
    }
    triggerWrongFeedback() {
      this.shakeTime = 0.24;
      this.redFlash = 0.45;
    }
    triggerCorrectFeedback() {
      this.cyanFlash = 0.22;
    }
    clearEffects() {
      this.particles = [];
      this.beams = [];
      this.floaters = [];
      this.shakeTime = 0;
      this.redFlash = 0;
      this.cyanFlash = 0;
    }
    step(dt, puzzle) {
      this.time += dt;
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.redFlash > 0) this.redFlash = Math.max(0, this.redFlash - dt * 1.8);
      if (this.cyanFlash > 0) this.cyanFlash = Math.max(0, this.cyanFlash - dt * 1.4);
      if (this.puzzleEnterAnim < 1) {
        this.puzzleEnterAnim = Math.min(1, this.puzzleEnterAnim + dt * 4.5);
      }
      if (puzzle) {
        for (const node of puzzle.nodes) {
          if (node.solved && node.solveAnim < 1) {
            node.solveAnim = Math.min(1, node.solveAnim + dt * 4.2);
          }
          const unlocked = !node.requires || puzzle.nodes.find((n) => n.id === node.requires)?.solved;
          if (unlocked && node.unlockAnim < 1) {
            node.unlockAnim = Math.min(1, node.unlockAnim + dt * 3.8);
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
        p.vx *= Math.pow(0.08, dt);
        p.vy *= Math.pow(0.08, dt);
        p.rotation += p.vRot * dt;
      }
      for (let i = this.beams.length - 1; i >= 0; i--) {
        const b = this.beams[i];
        b.progress += dt / b.duration;
        if (b.progress >= 1) {
          this.beams.splice(i, 1);
        }
      }
      for (let i = this.floaters.length - 1; i >= 0; i--) {
        const f = this.floaters[i];
        f.life += dt;
        f.y -= 38 * dt;
        if (f.life >= f.maxLife) {
          this.floaters.splice(i, 1);
        }
      }
    }
    hitTestNode(clientX, clientY, puzzle) {
      if (!puzzle) return null;
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      let best = null;
      let bestDist = 42;
      for (const node of puzzle.nodes) {
        if (node.solved) continue;
        const unlocked = !node.requires || puzzle.nodes.find((n) => n.id === node.requires)?.solved;
        if (!unlocked) continue;
        const pt = this.normToScreen(node);
        const d = Math.hypot(x - pt.x, y - pt.y);
        if (d < bestDist) {
          bestDist = d;
          best = node;
        }
      }
      return best;
    }
    render(puzzle, activeNodeId, isTitleOrOver) {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      this.drawBlueprintBackdrop(ctx);
      if (isTitleOrOver || !puzzle) {
        this.drawAmbientTitleGeometry(ctx);
        ctx.restore();
        return;
      }
      ctx.save();
      if (this.shakeTime > 0) {
        const mag = this.shakeTime / 0.24 * 7;
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }
      const ease = 1 - Math.pow(1 - this.puzzleEnterAnim, 3);
      const enterScale = 0.94 + 0.06 * ease;
      ctx.translate(this.stage.cx, this.stage.cy);
      ctx.scale(enterScale, enterScale);
      ctx.translate(-this.stage.cx, -this.stage.cy);
      ctx.globalAlpha = 0.25 + 0.75 * ease;
      this.drawDiagramFrame(ctx, puzzle);
      switch (puzzle.diagram.kind) {
        case "right_triangle":
          this.drawRightTriangle(ctx, puzzle.diagram, puzzle.nodes);
          break;
        case "parallel_lines":
          this.drawParallelLines(ctx, puzzle.diagram, puzzle.nodes);
          break;
        case "circle_theorem":
          this.drawCircleTheorem(ctx, puzzle.diagram, puzzle.nodes);
          break;
        case "coord_circle":
          this.drawCoordCircle(ctx, puzzle.diagram, puzzle.nodes);
          break;
      }
      this.drawChainBeams(ctx);
      this.drawTargetNodes(ctx, puzzle.nodes, activeNodeId);
      ctx.restore();
      this.drawParticles(ctx);
      this.drawFloaters(ctx);
      if (this.redFlash > 0) {
        const grad = ctx.createRadialGradient(
          this.width * 0.5,
          this.height * 0.5,
          this.stage.scale * 0.4,
          this.width * 0.5,
          this.height * 0.5,
          Math.max(this.width, this.height) * 0.72
        );
        grad.addColorStop(0, "rgba(255, 56, 96, 0)");
        grad.addColorStop(1, `rgba(255, 56, 96, ${this.redFlash * 0.55})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
      }
      if (this.cyanFlash > 0) {
        const grad = ctx.createRadialGradient(
          this.width * 0.5,
          this.height * 0.5,
          this.stage.scale * 0.35,
          this.width * 0.5,
          this.height * 0.5,
          Math.max(this.width, this.height) * 0.72
        );
        grad.addColorStop(0, `rgba(0, 240, 255, ${this.cyanFlash * 0.25})`);
        grad.addColorStop(1, "rgba(0, 240, 255, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
      }
      ctx.restore();
    }
    drawBlueprintBackdrop(ctx) {
      const bg = ctx.createRadialGradient(
        this.stage.cx,
        this.stage.cy,
        30,
        this.stage.cx,
        this.stage.cy,
        Math.max(this.width, this.height) * 0.82
      );
      bg.addColorStop(0, "#0D1729");
      bg.addColorStop(0.55, "#09101C");
      bg.addColorStop(1, "#05080F");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.width, this.height);
      const minor = 32;
      const major = 128;
      const offsetX = this.stage.cx % minor;
      const offsetY = this.stage.cy % minor;
      ctx.beginPath();
      ctx.strokeStyle = "rgba(0, 240, 255, 0.045)";
      ctx.lineWidth = 1;
      for (let x = offsetX; x < this.width; x += minor) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, this.height);
      }
      for (let y = offsetY; y < this.height; y += minor) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(this.width, y + 0.5);
      }
      ctx.stroke();
      const majOffsetX = this.stage.cx % major;
      const majOffsetY = this.stage.cy % major;
      ctx.beginPath();
      ctx.strokeStyle = "rgba(0, 240, 255, 0.095)";
      ctx.lineWidth = 1;
      for (let x = majOffsetX; x < this.width; x += major) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, this.height);
      }
      for (let y = majOffsetY; y < this.height; y += major) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(this.width, y + 0.5);
      }
      ctx.stroke();
      ctx.strokeStyle = "rgba(0, 240, 255, 0.22)";
      ctx.beginPath();
      for (let x = majOffsetX; x < this.width; x += major) {
        for (let y = majOffsetY; y < this.height; y += major) {
          ctx.moveTo(x - 4, y + 0.5);
          ctx.lineTo(x + 5, y + 0.5);
          ctx.moveTo(x + 0.5, y - 4);
          ctx.lineTo(x + 0.5, y + 5);
        }
      }
      ctx.stroke();
    }
    drawAmbientTitleGeometry(ctx) {
      const { cx, cy, scale } = this.stage;
      const r = scale * 0.92;
      const t = this.time * 0.22;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.save();
      ctx.rotate(t * 0.4);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(0, 240, 255, 0.16)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 10]);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.rotate(-t * 0.55);
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = i * Math.PI * 2 / 3 - Math.PI / 2;
        const x = Math.cos(a) * r * 0.72;
        const y = Math.sin(a) * r * 0.72;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = "rgba(0, 240, 255, 0.26)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "rgba(0, 240, 255, 0.035)";
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        const a = i * Math.PI * 2 / 3 - Math.PI / 2;
        const x = Math.cos(a) * r * 0.72;
        const y = Math.sin(a) * r * 0.72;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fillStyle = "#00F0FF";
        ctx.fill();
      }
      ctx.restore();
      ctx.save();
      ctx.rotate(t * 0.25);
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, r * 0.35);
      ctx.lineTo(r * 0.45, r * 0.35);
      ctx.lineTo(-r * 0.45, -r * 0.35);
      ctx.closePath();
      ctx.strokeStyle = "rgba(92, 225, 255, 0.18)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    }
    drawDiagramFrame(ctx, puzzle) {
      const { cx, cy, scale } = this.stage;
      const halfW = Math.min(this.width * 0.46, Math.max(scale * 1.24, 230));
      const halfH = scale * 0.94;
      const left = cx - halfW;
      const top = cy - halfH;
      const w = halfW * 2;
      const h = halfH * 2;
      ctx.fillStyle = "rgba(7, 13, 24, 0.72)";
      ctx.strokeStyle = "rgba(0, 240, 255, 0.22)";
      ctx.lineWidth = 1.2;
      this.roundRect(ctx, left, top, w, h, 14);
      ctx.fill();
      ctx.stroke();
      const bLen = 16;
      ctx.strokeStyle = "#00F0FF";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(left, top + bLen);
      ctx.lineTo(left, top);
      ctx.lineTo(left + bLen, top);
      ctx.moveTo(left + w - bLen, top);
      ctx.lineTo(left + w, top);
      ctx.lineTo(left + w, top + bLen);
      ctx.moveTo(left, top + h - bLen);
      ctx.lineTo(left, top + h);
      ctx.lineTo(left + bLen, top + h);
      ctx.moveTo(left + w - bLen, top + h);
      ctx.lineTo(left + w, top + h);
      ctx.lineTo(left + w, top + h - bLen);
      ctx.stroke();
      const tagFontSize = Math.max(11, Math.min(13, Math.round(scale * 0.058)));
      ctx.font = `700 ${tagFontSize}px "Space Mono", monospace`;
      ctx.fillStyle = "#00F0FF";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`// ${puzzle.categoryLabel}`, left + 16, top + 12);
      const solvedCount = puzzle.nodes.filter((n) => n.solved).length;
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(180, 238, 255, 0.78)";
      ctx.fillText(
        puzzle.nodes.length > 1 ? `CHAIN ${Math.min(solvedCount + 1, puzzle.nodes.length)}/${puzzle.nodes.length}` : "SINGLE NODE",
        left + w - 16,
        top + 12
      );
    }
    drawRightTriangle(ctx, d, nodes) {
      const A = this.normToScreen(d.A);
      const B = this.normToScreen(d.B);
      const C = this.normToScreen(d.C);
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.lineTo(B.x, B.y);
      ctx.lineTo(C.x, C.y);
      ctx.closePath();
      ctx.fillStyle = "rgba(0, 240, 255, 0.075)";
      ctx.fill();
      ctx.strokeStyle = "#00F0FF";
      ctx.lineWidth = 2.6;
      ctx.lineJoin = "round";
      ctx.stroke();
      if (d.D) {
        const D = this.normToScreen(d.D);
        const n1Solved = nodes[0]?.solved;
        ctx.beginPath();
        ctx.moveTo(B.x, B.y);
        ctx.lineTo(C.x, C.y);
        ctx.lineTo(D.x, D.y);
        ctx.closePath();
        ctx.fillStyle = n1Solved ? "rgba(0, 240, 255, 0.085)" : "rgba(0, 240, 255, 0.03)";
        ctx.fill();
        ctx.strokeStyle = n1Solved ? "#00F0FF" : "rgba(0, 240, 255, 0.45)";
        ctx.lineWidth = n1Solved ? 2.6 : 1.8;
        if (!n1Solved) ctx.setLineDash([6, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (d.ticks) {
        ctx.strokeStyle = "#7CEEFF";
        ctx.lineWidth = 2;
        for (const tick of d.ticks) {
          const p1 = this.normToScreen(tick.from);
          const p2 = this.normToScreen(tick.to);
          const mx = (p1.x + p2.x) * 0.5;
          const my = (p1.y + p2.y) * 0.5;
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          ctx.beginPath();
          ctx.moveTo(mx - nx * 8, my - ny * 8);
          ctx.lineTo(mx + nx * 8, my + ny * 8);
          ctx.stroke();
        }
      }
      for (const arc of d.angleArcs) {
        const v = this.normToScreen(arc.vertex);
        const p1 = this.normToScreen(arc.p1);
        const p2 = this.normToScreen(arc.p2);
        const linkedNode = arc.nodeId ? nodes.find((n) => n.id === arc.nodeId) : void 0;
        if (arc.isRight) {
          this.drawRightAngleSquare(ctx, v, p1, p2, 16);
        } else {
          const showLabel = !linkedNode || linkedNode.solved;
          this.drawAngleArc(
            ctx,
            v,
            p1,
            p2,
            28,
            showLabel ? arc.label : "",
            linkedNode?.solved ? "#4DFFBE" : "#7CEEFF"
          );
        }
      }
      for (const sl of d.sideLabels) {
        const linkedNode = sl.nodeId ? nodes.find((n) => n.id === sl.nodeId) : void 0;
        if (linkedNode && !linkedNode.solved) continue;
        const p1 = this.normToScreen(sl.from);
        const p2 = this.normToScreen(sl.to);
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy) || 1;
        const off = (sl.offset ?? 0.12) * this.stage.scale;
        const lx = mx - dy / len * off;
        const ly = my + dx / len * off;
        this.drawBlueprintLabel(ctx, lx, ly, sl.text, linkedNode ? "#4DFFBE" : "#E8FAFF");
      }
      const verts = d.D ? [A, B, C, this.normToScreen(d.D)] : [A, B, C];
      for (const v of verts) {
        ctx.beginPath();
        ctx.arc(v.x, v.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = "#070B12";
        ctx.fill();
        ctx.strokeStyle = "#00F0FF";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    drawParallelLines(ctx, d, nodes) {
      const leftTop = this.normToScreen({ x: -0.85, y: d.yTop });
      const rightTop = this.normToScreen({ x: 0.85, y: d.yTop });
      const leftBot = this.normToScreen({ x: -0.85, y: d.yBot });
      const rightBot = this.normToScreen({ x: 0.85, y: d.yBot });
      ctx.strokeStyle = "#00F0FF";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(leftTop.x, leftTop.y);
      ctx.lineTo(rightTop.x, rightTop.y);
      ctx.moveTo(leftBot.x, leftBot.y);
      ctx.lineTo(rightBot.x, rightBot.y);
      ctx.stroke();
      this.drawParallelChevrons(ctx, leftTop.x + 36, leftTop.y);
      this.drawParallelChevrons(ctx, leftBot.x + 36, leftBot.y);
      const tInt = this.normToScreen(d.topInt);
      const bInt = this.normToScreen(d.botInt);
      const dx = bInt.x - tInt.x;
      const dy = bInt.y - tInt.y;
      const ext = 0.42;
      ctx.strokeStyle = "#A8F4FF";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(tInt.x - dx * ext, tInt.y - dy * ext);
      ctx.lineTo(bInt.x + dx * ext, bInt.y + dy * ext);
      ctx.stroke();
      for (const ang of d.angles) {
        const center = this.normToScreen(ang.center);
        const linkedNode = ang.nodeId ? nodes.find((n) => n.id === ang.nodeId) : void 0;
        const isSolved = linkedNode?.solved;
        const arcR = 32;
        ctx.beginPath();
        ctx.moveTo(center.x, center.y);
        ctx.arc(center.x, center.y, arcR, ang.startRad, ang.endRad);
        ctx.closePath();
        ctx.fillStyle = isSolved ? "rgba(77, 255, 190, 0.2)" : ang.color === "amber" ? "rgba(255, 196, 61, 0.14)" : "rgba(0, 240, 255, 0.16)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(center.x, center.y, arcR, ang.startRad, ang.endRad);
        ctx.strokeStyle = isSolved ? "#4DFFBE" : ang.color === "amber" ? "#FFC43D" : ang.color === "white" ? "#E8FAFF" : "#00F0FF";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        if (!linkedNode) {
          const midRad = (ang.startRad + ang.endRad) * 0.5;
          const lx = center.x + Math.cos(midRad) * (arcR + 22);
          const ly = center.y + Math.sin(midRad) * (arcR + 22);
          this.drawBlueprintLabel(ctx, lx, ly, ang.label, "#E8FAFF");
        }
      }
      for (const pt of [tInt, bInt]) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = "#070B12";
        ctx.fill();
        ctx.strokeStyle = "#00F0FF";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    drawCircleTheorem(ctx, d, nodes) {
      const O = this.normToScreen(d.center);
      const R = d.radius * this.stage.scale;
      const getPt = (key) => {
        if (key === "O") return O;
        const rad = d.points[key];
        return { x: O.x + Math.cos(rad) * R, y: O.y + Math.sin(rad) * R };
      };
      if (d.sector) {
        ctx.beginPath();
        ctx.moveTo(O.x, O.y);
        ctx.arc(O.x, O.y, R, d.sector.startRad, d.sector.endRad);
        ctx.closePath();
        ctx.fillStyle = "rgba(0, 240, 255, 0.12)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(O.x, O.y, R, d.sector.startRad, d.sector.endRad);
        ctx.strokeStyle = "#4DFFBE";
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(O.x, O.y, R, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(0, 240, 255, 0.75)";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      for (const seg of d.segments) {
        const p1 = getPt(seg.from);
        const p2 = getPt(seg.to);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = seg.dashed ? "rgba(130, 232, 255, 0.72)" : "#00F0FF";
        ctx.lineWidth = seg.dashed ? 1.8 : 2.5;
        if (seg.dashed) ctx.setLineDash([6, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        if (seg.label) {
          const mx = (p1.x + p2.x) * 0.5;
          const my = (p1.y + p2.y) * 0.5 - 14;
          this.drawBlueprintLabel(ctx, mx, my, seg.label, "#E8FAFF");
        }
      }
      for (const arc of d.angleArcs) {
        const v = getPt(arc.vertex);
        const p1 = getPt(arc.p1);
        const p2 = getPt(arc.p2);
        const linkedNode = arc.nodeId ? nodes.find((n) => n.id === arc.nodeId) : void 0;
        if (arc.isRight && linkedNode?.solved) {
          this.drawRightAngleSquare(ctx, v, p1, p2, 16);
        } else {
          const showLabel = !linkedNode || linkedNode.solved;
          this.drawAngleArc(
            ctx,
            v,
            p1,
            p2,
            arc.vertex === "O" ? 28 : 26,
            showLabel ? arc.label : "",
            linkedNode?.solved ? "#4DFFBE" : "#E8FAFF"
          );
        }
      }
      ctx.beginPath();
      ctx.arc(O.x, O.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#00F0FF";
      ctx.fill();
      for (const key of Object.keys(d.points)) {
        const pt = getPt(key);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = "#070B12";
        ctx.fill();
        ctx.strokeStyle = "#00F0FF";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (d.givenBadge) {
        const badgePos = this.normToScreen({ x: 0, y: -0.76 });
        this.drawBlueprintLabel(ctx, badgePos.x, badgePos.y, d.givenBadge, "#8BEFFF", true);
      }
    }
    drawCoordCircle(ctx, d, nodes) {
      const compact = this.stage.scale < 150;
      const plotCenter = this.normToScreen({ x: 0, y: compact ? 0.19 : 0.12 });
      const half = (compact ? 0.56 : 0.64) * this.stage.scale;
      const stepPx = half / d.gridMax;
      const frameTop = this.stage.cy - this.stage.scale * 0.94;
      const eqPos = this.normToScreen({ x: 0, y: -0.72 });
      const eqY = Math.max(eqPos.y, frameTop + 42);
      this.drawBlueprintLabel(ctx, eqPos.x, eqY, d.equation, "#FFFFFF", true);
      ctx.strokeStyle = "rgba(0, 240, 255, 0.13)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = -d.gridMax; i <= d.gridMax; i++) {
        const gx = plotCenter.x + i * stepPx;
        const gy = plotCenter.y - i * stepPx;
        ctx.moveTo(gx, plotCenter.y - half);
        ctx.lineTo(gx, plotCenter.y + half);
        ctx.moveTo(plotCenter.x - half, gy);
        ctx.lineTo(plotCenter.x + half, gy);
      }
      ctx.stroke();
      ctx.strokeStyle = "rgba(180, 240, 255, 0.55)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(plotCenter.x - half - 8, plotCenter.y);
      ctx.lineTo(plotCenter.x + half + 8, plotCenter.y);
      ctx.moveTo(plotCenter.x, plotCenter.y - half - 8);
      ctx.lineTo(plotCenter.x, plotCenter.y + half + 8);
      ctx.stroke();
      ctx.font = '700 11px "Space Mono", monospace';
      ctx.fillStyle = "rgba(155, 224, 245, 0.72)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("x", plotCenter.x + half + 16, plotCenter.y);
      ctx.fillText("y", plotCenter.x, plotCenter.y - half - 15);
      const cx = plotCenter.x + d.h * stepPx;
      const cy = plotCenter.y - d.k * stepPx;
      const rPx = d.r * stepPx;
      const centerNode = nodes.find((n) => n.id === d.centerNodeId);
      const radiusNode = nodes.find((n) => n.id === d.radiusNodeId);
      ctx.beginPath();
      ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0, 240, 255, 0.08)";
      ctx.fill();
      ctx.strokeStyle = radiusNode?.solved ? "#4DFFBE" : "#00F0FF";
      ctx.lineWidth = 2.4;
      if (!centerNode?.solved) ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      const angle = -0.56;
      const rimX = cx + Math.cos(angle) * rPx;
      const rimY = cy + Math.sin(angle) * rPx;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(rimX, rimY);
      ctx.strokeStyle = radiusNode?.solved ? "#4DFFBE" : "rgba(0, 240, 255, 0.7)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = centerNode?.solved ? "#4DFFBE" : "#00F0FF";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy);
      ctx.lineTo(cx + 7, cy);
      ctx.moveTo(cx, cy - 7);
      ctx.lineTo(cx, cy + 7);
      ctx.stroke();
    }
    drawTargetNodes(ctx, nodes, activeNodeId) {
      for (const node of nodes) {
        const pt = this.normToScreen(node);
        const unlocked = !node.requires || nodes.find((n) => n.id === node.requires)?.solved;
        const isActive = node.id === activeNodeId && !node.solved && unlocked;
        if (node.solved) {
          const pop = 1 + Math.sin(node.solveAnim * Math.PI) * 0.16;
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.scale(pop, pop);
          this.drawBlueprintLabel(ctx, 0, 0, node.answer, "#4DFFBE", true);
          ctx.restore();
          continue;
        }
        if (!unlocked) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 17, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(7, 13, 24, 0.85)";
          ctx.fill();
          ctx.strokeStyle = "rgba(0, 240, 255, 0.35)";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = '700 13px "Space Mono", monospace';
          ctx.fillStyle = "rgba(130, 200, 225, 0.55)";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("?", pt.x, pt.y + 1);
          ctx.restore();
          continue;
        }
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 6.5);
        const outerR = isActive ? 22 + pulse * 6 : 19;
        if (isActive) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, outerR, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(0, 240, 255, ${0.55 - pulse * 0.32})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 18, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? "rgba(0, 240, 255, 0.22)" : "rgba(7, 13, 24, 0.9)";
        ctx.fill();
        ctx.strokeStyle = isActive ? "#00F0FF" : "rgba(0, 240, 255, 0.72)";
        ctx.lineWidth = isActive ? 2.6 : 1.8;
        ctx.stroke();
        ctx.font = '700 18px "Space Mono", monospace';
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("?", pt.x, pt.y + 1);
      }
    }
    drawChainBeams(ctx) {
      for (const b of this.beams) {
        const p = Math.min(1, b.progress);
        const headX = b.fromX + (b.toX - b.fromX) * p;
        const headY = b.fromY + (b.toY - b.fromY) * p;
        const tailP = Math.max(0, p - 0.35);
        const tailX = b.fromX + (b.toX - b.fromX) * tailP;
        const tailY = b.fromY + (b.toY - b.fromY) * tailP;
        ctx.save();
        ctx.strokeStyle = "#00F0FF";
        ctx.lineWidth = 3.5;
        ctx.shadowColor = "#00F0FF";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(headX, headY);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(headX, headY, 5, 0, Math.PI * 2);
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
        ctx.restore();
      }
    }
    drawParticles(ctx) {
      for (const p of this.particles) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        if (p.shape === "diamond") {
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.75, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.75, 0);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === "square") {
          ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
        } else {
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-p.size * 1.2, 0);
          ctx.lineTo(p.size * 1.2, 0);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    drawFloaters(ctx) {
      for (const f of this.floaters) {
        const t = f.life / f.maxLife;
        const alpha = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.85);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = '700 18px "Space Mono", monospace';
        ctx.fillStyle = f.color;
        ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
        ctx.shadowBlur = 6;
        ctx.fillText(f.text, f.x, f.y);
        if (f.subtext) {
          ctx.font = '700 11px "Chakra Petch", sans-serif';
          ctx.fillStyle = "#E8FAFF";
          ctx.fillText(f.subtext, f.x, f.y + 18);
        }
        ctx.restore();
      }
    }
    // --- Low-level crisp geometry helpers ---
    drawRightAngleSquare(ctx, v, p1, p2, size) {
      const u1x = p1.x - v.x;
      const u1y = p1.y - v.y;
      const l1 = Math.hypot(u1x, u1y) || 1;
      const u2x = p2.x - v.x;
      const u2y = p2.y - v.y;
      const l2 = Math.hypot(u2x, u2y) || 1;
      const a1 = { x: v.x + u1x / l1 * size, y: v.y + u1y / l1 * size };
      const a2 = { x: v.x + u2x / l2 * size, y: v.y + u2y / l2 * size };
      const corner = { x: a1.x + u2x / l2 * size, y: a1.y + u2y / l2 * size };
      ctx.beginPath();
      ctx.moveTo(a1.x, a1.y);
      ctx.lineTo(corner.x, corner.y);
      ctx.lineTo(a2.x, a2.y);
      ctx.strokeStyle = "#00F0FF";
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    drawAngleArc(ctx, v, p1, p2, radius, label, color) {
      let a1 = Math.atan2(p1.y - v.y, p1.x - v.x);
      let a2 = Math.atan2(p2.y - v.y, p2.x - v.x);
      let diff = a2 - a1;
      while (diff <= -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      const ccw = diff < 0;
      ctx.beginPath();
      ctx.arc(v.x, v.y, radius, a1, a2, ccw);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (label) {
        const mid = a1 + diff * 0.5;
        const lx = v.x + Math.cos(mid) * (radius + 18);
        const ly = v.y + Math.sin(mid) * (radius + 18);
        ctx.font = '700 13px "Space Mono", monospace';
        ctx.fillStyle = color;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, lx, ly);
      }
    }
    drawParallelChevrons(ctx, x, y) {
      ctx.strokeStyle = "#00F0FF";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const dx of [0, 8]) {
        ctx.moveTo(x + dx - 5, y - 6);
        ctx.lineTo(x + dx + 2, y);
        ctx.lineTo(x + dx - 5, y + 6);
      }
      ctx.stroke();
    }
    drawBlueprintLabel(ctx, x, y, text, color, boxed = false) {
      const fontSize = Math.max(13, Math.min(16, Math.round(this.stage.scale * 0.072)));
      ctx.font = `700 ${fontSize}px "Space Mono", monospace`;
      const metrics = ctx.measureText(text);
      const padX = boxed ? 10 : 7;
      const padY = boxed ? 5 : 4;
      const w = metrics.width + padX * 2;
      const h = fontSize + padY * 2;
      ctx.fillStyle = "rgba(7, 11, 18, 0.88)";
      this.roundRect(ctx, x - w * 0.5, y - h * 0.5, w, h, 6);
      ctx.fill();
      if (boxed) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, x, y + 0.5);
    }
    roundRect(ctx, x, y, w, h, r) {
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
  };

  // src/main.ts
  var SPRINT_DURATION = 60;
  var STORAGE_KEY = "blueprint_angle_sprint_records_v1";
  var DEFAULT_RECORDS = {
    schemaVersion: 1,
    bestScore: 0,
    bestCombo: 0,
    totalSolved: 0
  };
  var BlueprintAngleSprint = class {
    canvas;
    renderer;
    audio;
    deck;
    screen = "title";
    paused = false;
    rafId = 0;
    lastTimestamp = 0;
    // Sprint state
    timeLeft = SPRINT_DURATION;
    lastWholeSecond = 60;
    score = 0;
    combo = 1;
    maxCombo = 1;
    solvedCount = 0;
    correctClicks = 0;
    wrongClicks = 0;
    records = { ...DEFAULT_RECORDS };
    // Active puzzle state
    puzzle = null;
    activeNodeId = null;
    nextPuzzleDelay = 0;
    wrongChoices = /* @__PURE__ */ new Set();
    // Gamepad edge-detection state
    prevGamepadButtons = [];
    // DOM elements
    hudEl;
    timerBarFill;
    timerText;
    scoreText;
    comboBadge;
    comboText;
    solvedText;
    muteBtn;
    dockEl;
    promptText;
    theoremPill;
    chipButtons;
    titleOverlay;
    titleBestEl;
    startBtn;
    resultsOverlay;
    resScore;
    resBest;
    resMaxCombo;
    resAccuracy;
    resSolved;
    resNewBestBadge;
    playAgainBtn;
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.renderer = new BlueprintRenderer(this.canvas);
      this.audio = new BlueprintAudio();
      this.deck = new PuzzleDeck();
      this.hudEl = document.getElementById("hud");
      this.timerBarFill = document.getElementById("timer-bar-fill");
      this.timerText = document.getElementById("timer-text");
      this.scoreText = document.getElementById("score-text");
      this.comboBadge = document.getElementById("combo-badge");
      this.comboText = document.getElementById("combo-text");
      this.solvedText = document.getElementById("solved-text");
      this.muteBtn = document.getElementById("mute-btn");
      this.dockEl = document.getElementById("answer-dock");
      this.promptText = document.getElementById("prompt-text");
      this.theoremPill = document.getElementById("theorem-pill");
      this.chipButtons = [0, 1, 2, 3].map(
        (i) => document.getElementById(`chip-${i}`)
      );
      this.titleOverlay = document.getElementById("title-overlay");
      this.titleBestEl = document.getElementById("title-best");
      this.startBtn = document.getElementById("start-btn");
      this.resultsOverlay = document.getElementById("results-overlay");
      this.resScore = document.getElementById("res-score");
      this.resBest = document.getElementById("res-best");
      this.resMaxCombo = document.getElementById("res-max-combo");
      this.resAccuracy = document.getElementById("res-accuracy");
      this.resSolved = document.getElementById("res-solved");
      this.resNewBestBadge = document.getElementById("res-new-best");
      this.playAgainBtn = document.getElementById("play-again-btn");
      this.bindEvents();
      this.updateMuteButton();
      this.hydrateRecords();
      this.registerWindowHandle();
      this.updateScreenVisibility();
      const startLoop = () => {
        this.renderer.resize();
        this.lastTimestamp = performance.now();
        this.rafId = requestAnimationFrame(this.loop);
      };
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(startLoop, startLoop);
      } else {
        startLoop();
      }
    }
    async hydrateRecords() {
      try {
        const saved = await loadState(STORAGE_KEY, DEFAULT_RECORDS);
        if (saved && typeof saved === "object") {
          this.records = {
            schemaVersion: 1,
            bestScore: Number.isFinite(saved.bestScore) ? saved.bestScore : 0,
            bestCombo: Number.isFinite(saved.bestCombo) ? saved.bestCombo : 0,
            totalSolved: Number.isFinite(saved.totalSolved) ? saved.totalSolved : 0
          };
        }
      } catch {
        this.records = { ...DEFAULT_RECORDS };
      }
      this.updateTitleBest();
    }
    updateTitleBest() {
      if (this.records.bestScore > 0) {
        this.titleBestEl.textContent = `BEST SPRINT: ${this.records.bestScore.toLocaleString()} PTS  \u2022  MAX ${this.records.bestCombo}x`;
        this.titleBestEl.classList.remove("hidden");
      } else {
        this.titleBestEl.classList.add("hidden");
      }
    }
    bindEvents() {
      window.addEventListener("resize", () => this.renderer.resize());
      this.startBtn.addEventListener("click", () => {
        void this.audio.unlockAndStartBgm();
        this.audio.playBlip();
        this.startSprint();
      });
      this.playAgainBtn.addEventListener("click", () => {
        void this.audio.unlockAndStartBgm();
        this.audio.playBlip();
        this.startSprint();
      });
      this.muteBtn.addEventListener("click", () => {
        void this.audio.unlockAndStartBgm();
        this.audio.toggleMute();
        this.updateMuteButton();
      });
      this.chipButtons.forEach((btn, idx) => {
        btn.addEventListener("click", () => {
          void this.audio.unlockAndStartBgm();
          this.answerChoice(idx);
        });
      });
      this.canvas.addEventListener("pointerdown", (ev) => {
        if (this.screen !== "playing" || !this.puzzle) return;
        void this.audio.unlockAndStartBgm();
        const hit = this.renderer.hitTestNode(ev.clientX, ev.clientY, this.puzzle);
        if (hit && hit.id !== this.activeNodeId) {
          this.activeNodeId = hit.id;
          this.wrongChoices.clear();
          this.audio.playBlip();
          this.renderDock();
        }
      });
      window.addEventListener("keydown", (ev) => {
        if (ev.repeat) return;
        const key = ev.key.toLowerCase();
        if (key === "m") {
          this.audio.toggleMute();
          this.updateMuteButton();
          return;
        }
        if (this.screen === "title" && (key === "enter" || key === " ")) {
          ev.preventDefault();
          void this.audio.unlockAndStartBgm();
          this.audio.playBlip();
          this.startSprint();
          return;
        }
        if (this.screen === "gameover" && (key === "enter" || key === " ")) {
          ev.preventDefault();
          void this.audio.unlockAndStartBgm();
          this.audio.playBlip();
          this.startSprint();
          return;
        }
        if (this.screen === "playing") {
          if (key === "1" || key === "2" || key === "3" || key === "4") {
            void this.audio.unlockAndStartBgm();
            this.answerChoice(Number(key) - 1);
          }
        }
      });
    }
    updateMuteButton() {
      const muted = this.audio.isMuted();
      this.muteBtn.textContent = muted ? "AUDIO OFF" : "AUDIO ON";
      this.muteBtn.setAttribute("aria-pressed", muted ? "true" : "false");
      this.muteBtn.classList.toggle("is-muted", muted);
    }
    startSprint() {
      this.screen = "playing";
      this.paused = false;
      this.timeLeft = SPRINT_DURATION;
      this.lastWholeSecond = Math.ceil(SPRINT_DURATION);
      this.score = 0;
      this.combo = 1;
      this.maxCombo = 1;
      this.solvedCount = 0;
      this.correctClicks = 0;
      this.wrongClicks = 0;
      this.nextPuzzleDelay = 0;
      this.deck.reset();
      this.renderer.clearEffects();
      this.loadNextPuzzle();
      this.updateScreenVisibility();
      this.updateHud();
    }
    loadNextPuzzle() {
      this.puzzle = this.deck.next();
      this.renderer.puzzleEnterAnim = 0;
      this.wrongChoices.clear();
      this.theoremPill.classList.remove("visible");
      this.selectFirstUnlockedNode();
      this.renderDock();
    }
    selectFirstUnlockedNode() {
      if (!this.puzzle) {
        this.activeNodeId = null;
        return;
      }
      const next = this.puzzle.nodes.find((n) => {
        if (n.solved) return false;
        if (!n.requires) return true;
        return Boolean(this.puzzle.nodes.find((req) => req.id === n.requires)?.solved);
      });
      this.activeNodeId = next ? next.id : null;
    }
    getActiveNode() {
      if (!this.puzzle || !this.activeNodeId) return null;
      return this.puzzle.nodes.find((n) => n.id === this.activeNodeId) ?? null;
    }
    answerChoice(index) {
      if (this.screen !== "playing" || !this.puzzle || this.nextPuzzleDelay > 0) return false;
      const node = this.getActiveNode();
      if (!node || node.solved) return false;
      if (index < 0 || index >= node.choices.length) return false;
      const chosen = node.choices[index];
      if (chosen === node.answer) {
        this.correctClicks += 1;
        node.solved = true;
        node.solveAnim = 0;
        const points = 100 * this.combo;
        this.score += points;
        this.combo += 1;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        this.audio.playCorrect(this.combo - 1);
        this.renderer.triggerCorrectFeedback();
        this.renderer.spawnSolveBurst(node, "#00F0FF", 24);
        this.renderer.spawnFloatingText(node, `+${points}`, void 0, "#4DFFBE");
        navigator.vibrate?.(12);
        this.theoremPill.textContent = `\u2713 ${node.theorem}`;
        this.theoremPill.classList.add("visible");
        const newlyUnlocked = this.puzzle.nodes.find(
          (n) => !n.solved && n.requires === node.id
        );
        if (newlyUnlocked) {
          this.renderer.spawnChainBeam(node, newlyUnlocked);
          this.audio.playChainUnlock();
        }
        this.wrongChoices.clear();
        const allSolved = this.puzzle.nodes.every((n) => n.solved);
        if (allSolved) {
          this.solvedCount += 1;
          const clearBonus = 150 * Math.max(1, this.combo - 1);
          this.score += clearBonus;
          this.activeNodeId = null;
          this.nextPuzzleDelay = 0.34;
          this.audio.playDiagramClear();
          this.renderer.spawnDiagramShower();
          this.renderer.spawnFloatingText(
            { x: 0, y: -0.05 },
            `DIAGRAM SOLVED +${clearBonus}`,
            void 0,
            "#00F0FF"
          );
        } else {
          this.selectFirstUnlockedNode();
        }
        this.updateHud();
        this.renderDock();
        return true;
      } else {
        this.wrongClicks += 1;
        const hadCombo = this.combo > 1;
        this.combo = 1;
        this.wrongChoices.add(index);
        this.audio.playWrong();
        this.renderer.triggerWrongFeedback();
        this.renderer.spawnFloatingText(
          node,
          hadCombo ? "COMBO RESET" : "MISMATCH",
          void 0,
          "#FF4B6E"
        );
        navigator.vibrate?.([25, 25, 25]);
        this.updateHud();
        this.renderDock();
        return false;
      }
    }
    solveActiveCorrectly() {
      const node = this.getActiveNode();
      if (!node) return false;
      const idx = node.choices.indexOf(node.answer);
      if (idx < 0) return false;
      return this.answerChoice(idx);
    }
    finishSprint() {
      this.screen = "gameover";
      this.timeLeft = 0;
      this.audio.playFinish();
      const isNewBest = this.score > this.records.bestScore && this.score > 0;
      this.records = {
        schemaVersion: 1,
        bestScore: Math.max(this.records.bestScore, this.score),
        bestCombo: Math.max(this.records.bestCombo, this.maxCombo),
        totalSolved: this.records.totalSolved + this.solvedCount
      };
      void saveState(STORAGE_KEY, this.records).catch(() => {
      });
      const acc = this.getAccuracy();
      this.resScore.textContent = this.score.toLocaleString();
      this.resBest.textContent = this.records.bestScore.toLocaleString();
      this.resMaxCombo.textContent = `${this.maxCombo}x`;
      this.resAccuracy.textContent = `${acc}%`;
      this.resSolved.textContent = `${this.solvedCount}`;
      this.resNewBestBadge.classList.toggle("hidden", !isNewBest);
      this.updateTitleBest();
      this.updateScreenVisibility();
      this.updateHud();
    }
    getAccuracy() {
      const total = this.correctClicks + this.wrongClicks;
      if (total === 0) return 100;
      return Math.round(this.correctClicks / total * 100);
    }
    updateScreenVisibility() {
      this.titleOverlay.classList.toggle("hidden", this.screen !== "title");
      this.resultsOverlay.classList.toggle("hidden", this.screen !== "gameover");
      this.hudEl.classList.toggle("hidden", this.screen === "title");
      this.dockEl.classList.toggle("hidden", this.screen !== "playing");
    }
    updateHud() {
      const ratio = Math.max(0, Math.min(1, this.timeLeft / SPRINT_DURATION));
      this.timerBarFill.style.transform = `scaleX(${ratio})`;
      this.timerText.textContent = `${Math.max(0, this.timeLeft).toFixed(1)}s`;
      this.timerBarFill.classList.toggle("is-warn", this.timeLeft <= 15 && this.timeLeft > 8);
      this.timerBarFill.classList.toggle("is-danger", this.timeLeft <= 8);
      this.timerText.classList.toggle("is-danger", this.timeLeft <= 8);
      this.scoreText.textContent = this.score.toLocaleString();
      this.comboText.textContent = `${this.combo}x`;
      this.comboBadge.classList.toggle("is-hot", this.combo >= 4);
      this.comboBadge.classList.toggle("is-blazing", this.combo >= 8);
      this.solvedText.textContent = `${this.solvedCount}`;
    }
    renderDock() {
      const node = this.getActiveNode();
      if (!node) {
        this.promptText.textContent = "CHAIN COMPLETE \u2014 LOADING NEXT BLUEPRINT...";
        this.chipButtons.forEach((btn) => {
          btn.disabled = true;
        });
        return;
      }
      this.promptText.textContent = `SOLVE [ ? ]  \u2022  ${node.prompt}`;
      this.chipButtons.forEach((btn, idx) => {
        const val = node.choices[idx] ?? "";
        const valSpan = btn.querySelector(".chip-val");
        if (valSpan) valSpan.textContent = val;
        const isWrong = this.wrongChoices.has(idx);
        btn.disabled = isWrong || !val;
        btn.classList.toggle("is-wrong", isWrong);
      });
    }
    pollGamepad() {
      if (!navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      const pad = pads && pads[0];
      if (!pad) return;
      const pressed = (idx) => {
        const cur = Boolean(pad.buttons[idx]?.pressed);
        const prev = Boolean(this.prevGamepadButtons[idx]);
        return cur && !prev;
      };
      if (this.screen === "playing") {
        for (let i = 0; i < 4; i++) {
          if (pressed(i)) {
            void this.audio.unlockAndStartBgm();
            this.answerChoice(i);
          }
        }
      } else if (pressed(0) || pressed(9)) {
        void this.audio.unlockAndStartBgm();
        this.audio.playBlip();
        this.startSprint();
      }
      this.prevGamepadButtons = pad.buttons.map((b) => Boolean(b?.pressed));
    }
    sim(seconds) {
      const dt = Math.max(0, seconds);
      const stepSize = 1 / 60;
      let remaining = dt;
      while (remaining > 0) {
        const slice = Math.min(stepSize, remaining);
        this.stepSimulation(slice);
        remaining -= slice;
      }
      this.renderer.render(this.puzzle, this.activeNodeId, this.screen !== "playing");
    }
    stepSimulation(dt) {
      this.renderer.step(dt, this.puzzle);
      if (this.screen !== "playing") return;
      if (this.nextPuzzleDelay > 0) {
        this.nextPuzzleDelay -= dt;
        if (this.nextPuzzleDelay <= 0) {
          this.nextPuzzleDelay = 0;
          this.loadNextPuzzle();
        }
      }
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      const whole = Math.ceil(this.timeLeft);
      if (whole < this.lastWholeSecond && whole > 0 && whole <= 10) {
        this.audio.playTick(whole <= 5);
      }
      this.lastWholeSecond = whole;
      if (this.timeLeft <= 0) {
        this.finishSprint();
        return;
      }
      this.updateHud();
    }
    loop = (timestamp) => {
      const rawDt = (timestamp - this.lastTimestamp) / 1e3;
      this.lastTimestamp = timestamp;
      const dt = Math.min(Math.max(rawDt, 0), 0.1);
      this.pollGamepad();
      if (!this.paused) {
        this.stepSimulation(dt);
      }
      this.renderer.render(this.puzzle, this.activeNodeId, this.screen !== "playing");
      this.rafId = requestAnimationFrame(this.loop);
    };
    getStateSnapshot() {
      return {
        screen: this.screen,
        score: this.score,
        combo: this.combo,
        maxCombo: this.maxCombo,
        timeLeft: Math.round(this.timeLeft * 100) / 100,
        solvedCount: this.solvedCount,
        correctClicks: this.correctClicks,
        wrongClicks: this.wrongClicks,
        accuracy: this.getAccuracy(),
        activePuzzleId: this.puzzle?.id ?? null,
        activeCategory: this.puzzle?.category ?? null,
        activeNodeId: this.activeNodeId,
        bestScore: this.records.bestScore,
        muted: this.audio.isMuted()
      };
    }
    registerWindowHandle() {
      const self = this;
      window.game = {
        get state() {
          return self.getStateSnapshot();
        },
        sim(seconds) {
          self.sim(seconds);
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
          self.lastTimestamp = performance.now();
        },
        start() {
          self.startSprint();
        },
        restart() {
          self.startSprint();
        },
        answerChoice(index) {
          return self.answerChoice(index);
        },
        solveActiveCorrectly() {
          return self.solveActiveCorrectly();
        }
      };
    }
  };
  window.addEventListener("DOMContentLoaded", () => {
    new BlueprintAngleSprint();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvcHV6emxlcy50cyIsICIuLi9zcmMvcmVuZGVyZXIudHMiLCAiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgdHlwZSBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcblxuY29uc3QgQkdNX0tFWSA9ICdiZ21fYmx1ZXByaW50JztcbmNvbnN0IEJHTV9VUkwgPSAnYXNzZXRzL2F1ZGlvL2JnbV9ibHVlcHJpbnQubXAzJztcblxuLy8gUGVudGF0b25pYyBmcmVxdWVuY2llcyAoQzUsIEQ1LCBFNSwgRzUsIEE1LCBDNiwgRDYsIEU2LCBHNiwgQTYpIGZvciByaXNpbmcgY29tYm8gY2hpbWVzXG5jb25zdCBDT01CT19TQ0FMRSA9IFtcbiAgNTIzLjI1LCA1ODcuMzMsIDY1OS4yNSwgNzgzLjk5LCA4ODAuMCwgMTA0Ni41LCAxMTc0LjY2LCAxMzE4LjUxLCAxNTY3Ljk4LCAxNzYwLjAsXG5dO1xuXG5leHBvcnQgY2xhc3MgQmx1ZXByaW50QXVkaW8ge1xuICBwcml2YXRlIG1hbmFnZXI6IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBiZ21Mb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ21QbGF5aW5nID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5tYW5hZ2VyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjI4LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjY1LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdibHVlcHJpbnRfYW5nbGVfc3ByaW50X211dGVkJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogMjUsXG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIHB1YmxpYyB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5tYW5hZ2VyLnRvZ2dsZU11dGUoKTtcbiAgICBpZiAoIW11dGVkICYmIHRoaXMuYmdtTG9hZGVkICYmICF0aGlzLmJnbVBsYXlpbmcpIHtcbiAgICAgIHRoaXMuc3RhcnRCZ20oKTtcbiAgICB9XG4gICAgcmV0dXJuIG11dGVkO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIHVubG9ja0FuZFN0YXJ0QmdtKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMubWFuYWdlci51bmxvY2soKTtcbiAgICBpZiAoIXRoaXMuYmdtTG9hZGVkKSB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCByZXMgPSBhd2FpdCB0aGlzLm1hbmFnZXIubG9hZCh7IFtCR01fS0VZXTogQkdNX1VSTCB9KTtcbiAgICAgICAgdGhpcy5iZ21Mb2FkZWQgPSByZXMubG9hZGVkLmluY2x1ZGVzKEJHTV9LRVkpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHRoaXMuYmdtTG9hZGVkID0gZmFsc2U7XG4gICAgICB9XG4gICAgfVxuICAgIGlmICh0aGlzLmJnbUxvYWRlZCAmJiAhdGhpcy5iZ21QbGF5aW5nKSB7XG4gICAgICB0aGlzLnN0YXJ0QmdtKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzdGFydEJnbSgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuYmdtTG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5iZ21QbGF5aW5nID0gdHJ1ZTtcbiAgICB0aGlzLm1hbmFnZXIucGxheUJnbShCR01fS0VZLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yOCwgZmFkZU1zOiA2MDAgfSk7XG4gIH1cblxuICBwcml2YXRlIGdldFN5bnRoVGFyZ2V0KCk6IHsgY3R4OiBBdWRpb0NvbnRleHQ7IG91dDogR2Fpbk5vZGUgfSB8IG51bGwge1xuICAgIGlmICh0aGlzLm1hbmFnZXIuaXNNdXRlZCgpKSByZXR1cm4gbnVsbDtcbiAgICB0aGlzLm1hbmFnZXIudW5sb2NrKCk7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tYW5hZ2VyLmNvbnRleHQ7XG4gICAgY29uc3Qgb3V0ID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIW91dCB8fCBjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSByZXR1cm4gbnVsbDtcbiAgICByZXR1cm4geyBjdHgsIG91dCB9O1xuICB9XG5cbiAgLyoqIENyaXNwIGRpZ2l0YWwgYmxpcCBmb3Igc2VsZWN0aW5nIGEgbm9kZSBvciBidXR0b24gKi9cbiAgcHVibGljIHBsYXlCbGlwKCk6IHZvaWQge1xuICAgIGNvbnN0IHRhcmdldCA9IHRoaXMuZ2V0U3ludGhUYXJnZXQoKTtcbiAgICBpZiAoIXRhcmdldCkgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IHRhcmdldDtcbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3NpbmUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoOTIwLCBub3cpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgxMzIwLCBub3cgKyAwLjA0NSk7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIG5vdyk7XG4gICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMTYsIG5vdyArIDAuMDA2KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4wNTUpO1xuXG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgb3NjLnN0b3Aobm93ICsgMC4wNik7XG4gIH1cblxuICAvKiogUmlzaW5nIHNjaS1maSBjcnlzdGFsbGluZSBjaGltZSBzY2FsZWQgYnkgYWN0aXZlIGNvbWJvICovXG4gIHB1YmxpYyBwbGF5Q29ycmVjdChjb21ibzogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgdGFyZ2V0ID0gdGhpcy5nZXRTeW50aFRhcmdldCgpO1xuICAgIGlmICghdGFyZ2V0KSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gdGFyZ2V0O1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIGNvbnN0IGlkeCA9IE1hdGgubWluKE1hdGgubWF4KDAsIGNvbWJvIC0gMSksIENPTUJPX1NDQUxFLmxlbmd0aCAtIDEpO1xuICAgIGNvbnN0IGJhc2VGcmVxID0gQ09NQk9fU0NBTEVbaWR4XTtcblxuICAgIC8vIFByaW1hcnkgY3J5c3RhbGxpbmUgdG9uZVxuICAgIGNvbnN0IG9zYzEgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4xID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MxLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgIG9zYzEuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGJhc2VGcmVxLCBub3cpO1xuICAgIG9zYzEuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoYmFzZUZyZXEgKiAxLjAwNiwgbm93ICsgMC4xOCk7XG5cbiAgICBnYWluMS5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCBub3cpO1xuICAgIGdhaW4xLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4yNCwgbm93ICsgMC4wMDgpO1xuICAgIGdhaW4xLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4yNCk7XG5cbiAgICBvc2MxLmNvbm5lY3QoZ2FpbjEpO1xuICAgIGdhaW4xLmNvbm5lY3Qob3V0KTtcbiAgICBvc2MxLnN0YXJ0KG5vdyk7XG4gICAgb3NjMS5zdG9wKG5vdyArIDAuMjUpO1xuXG4gICAgLy8gU2hpbW1lciBoYXJtb25pYyBmaWZ0aCAvIG9jdGF2ZVxuICAgIGNvbnN0IG9zYzIgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4yID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MyLnR5cGUgPSAnc2luZSc7XG4gICAgb3NjMi5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoYmFzZUZyZXEgKiAxLjUsIG5vdyArIDAuMDM1KTtcblxuICAgIGdhaW4yLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMDM1KTtcbiAgICBnYWluMi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMTYsIG5vdyArIDAuMDQ1KTtcbiAgICBnYWluMi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMjgpO1xuXG4gICAgb3NjMi5jb25uZWN0KGdhaW4yKTtcbiAgICBnYWluMi5jb25uZWN0KG91dCk7XG4gICAgb3NjMi5zdGFydChub3cgKyAwLjAzNSk7XG4gICAgb3NjMi5zdG9wKG5vdyArIDAuMjkpO1xuICB9XG5cbiAgLyoqIFN1YnRsZSBjeWFuIGVuZXJneSBzd2VlcCB3aGVuIGEgY2hhaW5lZCBub2RlIHVubG9ja3MgKi9cbiAgcHVibGljIHBsYXlDaGFpblVubG9jaygpOiB2b2lkIHtcbiAgICBjb25zdCB0YXJnZXQgPSB0aGlzLmdldFN5bnRoVGFyZ2V0KCk7XG4gICAgaWYgKCF0YXJnZXQpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSB0YXJnZXQ7XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDQ0MCwgbm93ICsgMC4wNCk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDExODAsIG5vdyArIDAuMjIpO1xuXG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjA0KTtcbiAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4xMSwgbm93ICsgMC4wNyk7XG4gICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMjQpO1xuXG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KG5vdyArIDAuMDQpO1xuICAgIG9zYy5zdG9wKG5vdyArIDAuMjUpO1xuICB9XG5cbiAgLyoqIENyaXNwIGFycGVnZ2lvIGNob3JkIHdoZW4gYW4gZW50aXJlIGRpYWdyYW0gaXMgY2xlYXJlZCAqL1xuICBwdWJsaWMgcGxheURpYWdyYW1DbGVhcigpOiB2b2lkIHtcbiAgICBjb25zdCB0YXJnZXQgPSB0aGlzLmdldFN5bnRoVGFyZ2V0KCk7XG4gICAgaWYgKCF0YXJnZXQpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSB0YXJnZXQ7XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgY29uc3Qgbm90ZXMgPSBbNjU5LjI1LCA4ODAuMCwgMTMxOC41MV07XG4gICAgbm90ZXMuZm9yRWFjaCgoZnJlcSwgaSkgPT4ge1xuICAgICAgY29uc3QgdCA9IG5vdyArIGkgKiAwLjA0NTtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIG9zYy50eXBlID0gJ3RyaWFuZ2xlJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZnJlcSwgdCk7XG5cbiAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgdCk7XG4gICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4xNCwgdCArIDAuMDA4KTtcbiAgICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4yNik7XG5cbiAgICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgICBvc2Muc3RhcnQodCk7XG4gICAgICBvc2Muc3RvcCh0ICsgMC4yNyk7XG4gICAgfSk7XG4gIH1cblxuICAvKiogTG93IGVycm9yIGJ1enogd2hlbiB3cm9uZyBjbGljayB3aXBlcyBjb21ibyAqL1xuICBwdWJsaWMgcGxheVdyb25nKCk6IHZvaWQge1xuICAgIGNvbnN0IHRhcmdldCA9IHRoaXMuZ2V0U3ludGhUYXJnZXQoKTtcbiAgICBpZiAoIXRhcmdldCkgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IHRhcmdldDtcbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGZpbHRlciA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcblxuICAgIG9zYy50eXBlID0gJ3Nhd3Rvb3RoJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDE2NSwgbm93KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoOTgsIG5vdyArIDAuMTkpO1xuXG4gICAgZmlsdGVyLnR5cGUgPSAnbG93cGFzcyc7XG4gICAgZmlsdGVyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg2MjAsIG5vdyk7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIG5vdyk7XG4gICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMjIsIG5vdyArIDAuMDEpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjIyKTtcblxuICAgIG9zYy5jb25uZWN0KGZpbHRlcik7XG4gICAgZmlsdGVyLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgb3NjLnN0b3Aobm93ICsgMC4yMyk7XG4gIH1cblxuICAvKiogU3VidGxlIHdhcm5pbmcgcHVsc2UgaW4gdGhlIGZpbmFsIDEwIHNlY29uZHMgKi9cbiAgcHVibGljIHBsYXlUaWNrKHVyZ2VudCA9IGZhbHNlKTogdm9pZCB7XG4gICAgY29uc3QgdGFyZ2V0ID0gdGhpcy5nZXRTeW50aFRhcmdldCgpO1xuICAgIGlmICghdGFyZ2V0KSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gdGFyZ2V0O1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAnc2luZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSh1cmdlbnQgPyAxMjQwIDogODgwLCBub3cpO1xuXG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCBub3cpO1xuICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh1cmdlbnQgPyAwLjExIDogMC4wNywgbm93ICsgMC4wMDQpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjA1KTtcblxuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydChub3cpO1xuICAgIG9zYy5zdG9wKG5vdyArIDAuMDYpO1xuICB9XG5cbiAgLyoqIFNwcmludCBjb21wbGV0aW9uIGZhbmZhcmUgKi9cbiAgcHVibGljIHBsYXlGaW5pc2goKTogdm9pZCB7XG4gICAgY29uc3QgdGFyZ2V0ID0gdGhpcy5nZXRTeW50aFRhcmdldCgpO1xuICAgIGlmICghdGFyZ2V0KSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gdGFyZ2V0O1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIGNvbnN0IG5vdGVzID0gWzUyMy4yNSwgNjU5LjI1LCA3ODMuOTksIDEwNDYuNV07XG4gICAgbm90ZXMuZm9yRWFjaCgoZnJlcSwgaSkgPT4ge1xuICAgICAgY29uc3QgdCA9IG5vdyArIGkgKiAwLjA3O1xuICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmcmVxLCB0KTtcblxuICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCB0KTtcbiAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjE4LCB0ICsgMC4wMTIpO1xuICAgICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIHQgKyAwLjQyKTtcblxuICAgICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICAgIG9zYy5zdGFydCh0KTtcbiAgICAgIG9zYy5zdG9wKHQgKyAwLjQ0KTtcbiAgICB9KTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHtcbiAgQ2lyY2xlVGhlb3JlbURpYWdyYW0sXG4gIENvb3JkQ2lyY2xlRGlhZ3JhbSxcbiAgUGFyYWxsZWxMaW5lc0RpYWdyYW0sXG4gIFBvaW50MkQsXG4gIFB1enpsZSxcbiAgUHV6emxlQ2F0ZWdvcnksXG4gIFJpZ2h0VHJpYW5nbGVEaWFncmFtLFxuICBUYXJnZXROb2RlLFxufSBmcm9tICcuL3R5cGVzJztcblxuLy8gLS0tIFV0aWxpdHkgaGVscGVycyAtLS1cblxuZnVuY3Rpb24gcGljazxUPihhcnI6IHJlYWRvbmx5IFRbXSk6IFQge1xuICByZXR1cm4gYXJyW01hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIGFyci5sZW5ndGgpXTtcbn1cblxuZnVuY3Rpb24gc2h1ZmZsZTxUPihhcnI6IFRbXSk6IFRbXSB7XG4gIGNvbnN0IG91dCA9IFsuLi5hcnJdO1xuICBmb3IgKGxldCBpID0gb3V0Lmxlbmd0aCAtIDE7IGkgPiAwOyBpLS0pIHtcbiAgICBjb25zdCBqID0gTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogKGkgKyAxKSk7XG4gICAgW291dFtpXSwgb3V0W2pdXSA9IFtvdXRbal0sIG91dFtpXV07XG4gIH1cbiAgcmV0dXJuIG91dDtcbn1cblxuZnVuY3Rpb24gYnVpbGRDaG9pY2VzKGNvcnJlY3Q6IHN0cmluZywgZGlzdHJhY3RvcnM6IHN0cmluZ1tdKTogc3RyaW5nW10ge1xuICBjb25zdCB1bmlxdWUgPSBuZXcgU2V0PHN0cmluZz4oW2NvcnJlY3RdKTtcbiAgZm9yIChjb25zdCBkIG9mIGRpc3RyYWN0b3JzKSB7XG4gICAgaWYgKGQgIT09IGNvcnJlY3QgJiYgdW5pcXVlLnNpemUgPCA0KSB7XG4gICAgICB1bmlxdWUuYWRkKGQpO1xuICAgIH1cbiAgfVxuICByZXR1cm4gc2h1ZmZsZShBcnJheS5mcm9tKHVuaXF1ZSkpO1xufVxuXG5mdW5jdGlvbiBtaWRQb2ludChhOiBQb2ludDJELCBiOiBQb2ludDJELCBvZmZzZXQgPSAwKTogUG9pbnQyRCB7XG4gIGNvbnN0IG14ID0gKGEueCArIGIueCkgKiAwLjU7XG4gIGNvbnN0IG15ID0gKGEueSArIGIueSkgKiAwLjU7XG4gIGlmIChvZmZzZXQgPT09IDApIHJldHVybiB7IHg6IG14LCB5OiBteSB9O1xuICBjb25zdCBkeCA9IGIueCAtIGEueDtcbiAgY29uc3QgZHkgPSBiLnkgLSBhLnk7XG4gIGNvbnN0IGxlbiA9IE1hdGguaHlwb3QoZHgsIGR5KSB8fCAxO1xuICAvLyBPdXR3YXJkIHBlcnBlbmRpY3VsYXJcbiAgcmV0dXJuIHsgeDogbXggLSAoZHkgLyBsZW4pICogb2Zmc2V0LCB5OiBteSArIChkeCAvIGxlbikgKiBvZmZzZXQgfTtcbn1cblxubGV0IHB1enpsZUNvdW50ZXIgPSAwO1xuZnVuY3Rpb24gbmV4dElkKHByZWZpeDogc3RyaW5nKTogc3RyaW5nIHtcbiAgcHV6emxlQ291bnRlciArPSAxO1xuICByZXR1cm4gYCR7cHJlZml4fV8ke3B1enpsZUNvdW50ZXJ9YDtcbn1cblxuLy8gLS0tIDEuIFNwZWNpYWwgUmlnaHQgVHJpYW5nbGVzICgzMC02MC05MCAmIDQ1LTQ1LTkwKSAtLS1cblxuZnVuY3Rpb24gY3JlYXRlU3BlY2lhbFJpZ2h0UHV6emxlKCk6IFB1enpsZSB7XG4gIGNvbnN0IHZhcmlhbnQgPSBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAzKTtcblxuICBpZiAodmFyaWFudCA9PT0gMCkge1xuICAgIC8vIDMwLTYwLTkwIGNoYWluZWQ6IEdpdmVuIGh5cG90ZW51c2UgMmsgLT4gU3RlcCAxOiBzaG9ydCBsZWcgKGspLCBTdGVwIDI6IGxvbmcgbGVnIChrXHUyMjFBMylcbiAgICBjb25zdCBrID0gcGljayhbMywgNCwgNSwgNiwgNywgOF0pO1xuICAgIGNvbnN0IGh5cCA9IGsgKiAyO1xuICAgIGNvbnN0IEE6IFBvaW50MkQgPSB7IHg6IC0wLjUyLCB5OiAwLjQ4IH07IC8vIHJpZ2h0IGFuZ2xlXG4gICAgY29uc3QgQjogUG9pbnQyRCA9IHsgeDogMC41OCwgeTogMC40OCB9OyAvLyAzMCBkZWdcbiAgICBjb25zdCBDOiBQb2ludDJEID0geyB4OiAtMC41MiwgeTogLTAuMjIgfTsgLy8gNjAgZGVnXG5cbiAgICBjb25zdCBzaG9ydFBvcyA9IG1pZFBvaW50KEMsIEEsIDAuMTQpO1xuICAgIGNvbnN0IGxvbmdQb3MgPSBtaWRQb2ludChBLCBCLCAwLjE0KTtcblxuICAgIGNvbnN0IG4xOiBUYXJnZXROb2RlID0ge1xuICAgICAgaWQ6ICduMScsXG4gICAgICB4OiBzaG9ydFBvcy54LFxuICAgICAgeTogc2hvcnRQb3MueSxcbiAgICAgIHByb21wdDogJ1Nob3J0IGxlZyBvcHBvc2l0ZSAzMFx1MDBCMCcsXG4gICAgICBhbnN3ZXI6IGAke2t9YCxcbiAgICAgIGNob2ljZXM6IGJ1aWxkQ2hvaWNlcyhgJHtrfWAsIFtgJHtrfVx1MjIxQTJgLCBgJHtrfVx1MjIxQTNgLCBgJHtoeXAgLSAyfWAsIGAke2sgKyAyfWBdKSxcbiAgICAgIHRoZW9yZW06ICczMC02MC05MDogU0hPUlQgPSBcdTAwQkQgSFlQJyxcbiAgICAgIHNvbHZlZDogZmFsc2UsXG4gICAgICBzb2x2ZUFuaW06IDAsXG4gICAgICB1bmxvY2tBbmltOiAxLFxuICAgIH07XG5cbiAgICBjb25zdCBuMjogVGFyZ2V0Tm9kZSA9IHtcbiAgICAgIGlkOiAnbjInLFxuICAgICAgeDogbG9uZ1Bvcy54LFxuICAgICAgeTogbG9uZ1Bvcy55LFxuICAgICAgcHJvbXB0OiAnTG9uZyBsZWcgb3Bwb3NpdGUgNjBcdTAwQjAnLFxuICAgICAgYW5zd2VyOiBgJHtrfVx1MjIxQTNgLFxuICAgICAgY2hvaWNlczogYnVpbGRDaG9pY2VzKGAke2t9XHUyMjFBM2AsIFtgJHtrfVx1MjIxQTJgLCBgJHtoeXB9XHUyMjFBM2AsIGAke2sgKiAyIC0gMX1gLCBgJHtrICsgM31gXSksXG4gICAgICB0aGVvcmVtOiAnMzAtNjAtOTA6IExPTkcgPSBTSE9SVFx1MDBCN1x1MjIxQTMnLFxuICAgICAgcmVxdWlyZXM6ICduMScsXG4gICAgICBzb2x2ZWQ6IGZhbHNlLFxuICAgICAgc29sdmVBbmltOiAwLFxuICAgICAgdW5sb2NrQW5pbTogMCxcbiAgICB9O1xuXG4gICAgY29uc3QgZGlhZ3JhbTogUmlnaHRUcmlhbmdsZURpYWdyYW0gPSB7XG4gICAgICBraW5kOiAncmlnaHRfdHJpYW5nbGUnLFxuICAgICAgQSxcbiAgICAgIEIsXG4gICAgICBDLFxuICAgICAgc2lkZUxhYmVsczogW1xuICAgICAgICB7IGZyb206IEIsIHRvOiBDLCB0ZXh0OiBgJHtoeXB9YCwgb2Zmc2V0OiAtMC4xMSB9LFxuICAgICAgICB7IGZyb206IEMsIHRvOiBBLCB0ZXh0OiBgJHtrfWAsIG9mZnNldDogMC4xNCwgbm9kZUlkOiAnbjEnIH0sXG4gICAgICAgIHsgZnJvbTogQSwgdG86IEIsIHRleHQ6IGAke2t9XHUyMjFBM2AsIG9mZnNldDogMC4xNCwgbm9kZUlkOiAnbjInIH0sXG4gICAgICBdLFxuICAgICAgYW5nbGVBcmNzOiBbXG4gICAgICAgIHsgdmVydGV4OiBBLCBwMTogQiwgcDI6IEMsIGxhYmVsOiAnOTBcdTAwQjAnLCBpc1JpZ2h0OiB0cnVlIH0sXG4gICAgICAgIHsgdmVydGV4OiBCLCBwMTogQywgcDI6IEEsIGxhYmVsOiAnMzBcdTAwQjAnIH0sXG4gICAgICAgIHsgdmVydGV4OiBDLCBwMTogQSwgcDI6IEIsIGxhYmVsOiAnNjBcdTAwQjAnIH0sXG4gICAgICBdLFxuICAgIH07XG5cbiAgICByZXR1cm4ge1xuICAgICAgaWQ6IG5leHRJZCgnc3IzMCcpLFxuICAgICAgY2F0ZWdvcnk6ICdzcGVjaWFsX3JpZ2h0JyxcbiAgICAgIGNhdGVnb3J5TGFiZWw6ICdTUEVDSUFMIFJJR0hUIFx1MDM5NCcsXG4gICAgICB0aXRsZTogJzMwLTYwLTkwIFJhdGlvIENoYWluJyxcbiAgICAgIGRpYWdyYW0sXG4gICAgICBub2RlczogW24xLCBuMl0sXG4gICAgfTtcbiAgfVxuXG4gIGlmICh2YXJpYW50ID09PSAxKSB7XG4gICAgLy8gNDUtNDUtOTAgY2hhaW5lZDogR2l2ZW4gbGVnIGsgLT4gU3RlcCAxOiBtaXNzaW5nIGFjdXRlIGFuZ2xlICg0NVx1MDBCMCksIFN0ZXAgMjogaHlwb3RlbnVzZSAoa1x1MjIxQTIpXG4gICAgY29uc3QgayA9IHBpY2soWzQsIDUsIDYsIDcsIDgsIDksIDEwXSk7XG4gICAgY29uc3QgQTogUG9pbnQyRCA9IHsgeDogLTAuNDQsIHk6IDAuNDYgfTtcbiAgICBjb25zdCBCOiBQb2ludDJEID0geyB4OiAwLjQ2LCB5OiAwLjQ2IH07XG4gICAgY29uc3QgQzogUG9pbnQyRCA9IHsgeDogLTAuNDQsIHk6IC0wLjQ0IH07XG5cbiAgICBjb25zdCBoeXBQb3MgPSBtaWRQb2ludChCLCBDLCAwLjE0KTtcbiAgICBjb25zdCBhbmdsZUNQb3M6IFBvaW50MkQgPSB7IHg6IEMueCArIDAuMTUsIHk6IEMueSArIDAuMjUgfTtcblxuICAgIGNvbnN0IG4xOiBUYXJnZXROb2RlID0ge1xuICAgICAgaWQ6ICduMScsXG4gICAgICB4OiBhbmdsZUNQb3MueCxcbiAgICAgIHk6IGFuZ2xlQ1Bvcy55LFxuICAgICAgcHJvbXB0OiAnSXNvc2NlbGVzIHJpZ2h0IGFuZ2xlJyxcbiAgICAgIGFuc3dlcjogJzQ1XHUwMEIwJyxcbiAgICAgIGNob2ljZXM6IGJ1aWxkQ2hvaWNlcygnNDVcdTAwQjAnLCBbJzMwXHUwMEIwJywgJzYwXHUwMEIwJywgJzUwXHUwMEIwJ10pLFxuICAgICAgdGhlb3JlbTogJ0lTT1NDRUxFUyBSSUdIVCBcdTIxOTIgNDVcdTAwQjAtNDVcdTAwQjAtOTBcdTAwQjAnLFxuICAgICAgc29sdmVkOiBmYWxzZSxcbiAgICAgIHNvbHZlQW5pbTogMCxcbiAgICAgIHVubG9ja0FuaW06IDEsXG4gICAgfTtcblxuICAgIGNvbnN0IG4yOiBUYXJnZXROb2RlID0ge1xuICAgICAgaWQ6ICduMicsXG4gICAgICB4OiBoeXBQb3MueCxcbiAgICAgIHk6IGh5cFBvcy55LFxuICAgICAgcHJvbXB0OiAnSHlwb3RlbnVzZSBvZiA0NS00NS05MCBcdTAzOTQnLFxuICAgICAgYW5zd2VyOiBgJHtrfVx1MjIxQTJgLFxuICAgICAgY2hvaWNlczogYnVpbGRDaG9pY2VzKGAke2t9XHUyMjFBMmAsIFtgJHtrfVx1MjIxQTNgLCBgJHtrICogMn1gLCBgJHtrICsgMn1cdTIyMUEyYF0pLFxuICAgICAgdGhlb3JlbTogJzQ1LTQ1LTkwOiBIWVAgPSBMRUdcdTAwQjdcdTIyMUEyJyxcbiAgICAgIHJlcXVpcmVzOiAnbjEnLFxuICAgICAgc29sdmVkOiBmYWxzZSxcbiAgICAgIHNvbHZlQW5pbTogMCxcbiAgICAgIHVubG9ja0FuaW06IDAsXG4gICAgfTtcblxuICAgIGNvbnN0IGRpYWdyYW06IFJpZ2h0VHJpYW5nbGVEaWFncmFtID0ge1xuICAgICAga2luZDogJ3JpZ2h0X3RyaWFuZ2xlJyxcbiAgICAgIEEsXG4gICAgICBCLFxuICAgICAgQyxcbiAgICAgIHNpZGVMYWJlbHM6IFtcbiAgICAgICAgeyBmcm9tOiBBLCB0bzogQiwgdGV4dDogYCR7a31gLCBvZmZzZXQ6IDAuMTMgfSxcbiAgICAgICAgeyBmcm9tOiBDLCB0bzogQSwgdGV4dDogYCR7a31gLCBvZmZzZXQ6IDAuMTMgfSxcbiAgICAgICAgeyBmcm9tOiBCLCB0bzogQywgdGV4dDogYCR7a31cdTIyMUEyYCwgb2Zmc2V0OiAwLjE0LCBub2RlSWQ6ICduMicgfSxcbiAgICAgIF0sXG4gICAgICBhbmdsZUFyY3M6IFtcbiAgICAgICAgeyB2ZXJ0ZXg6IEEsIHAxOiBCLCBwMjogQywgbGFiZWw6ICc5MFx1MDBCMCcsIGlzUmlnaHQ6IHRydWUgfSxcbiAgICAgICAgeyB2ZXJ0ZXg6IEMsIHAxOiBBLCBwMjogQiwgbGFiZWw6ICc0NVx1MDBCMCcsIG5vZGVJZDogJ24xJyB9LFxuICAgICAgXSxcbiAgICAgIHRpY2tzOiBbXG4gICAgICAgIHsgZnJvbTogQSwgdG86IEIsIGNvdW50OiAxIH0sXG4gICAgICAgIHsgZnJvbTogQywgdG86IEEsIGNvdW50OiAxIH0sXG4gICAgICBdLFxuICAgIH07XG5cbiAgICByZXR1cm4ge1xuICAgICAgaWQ6IG5leHRJZCgnc3I0NScpLFxuICAgICAgY2F0ZWdvcnk6ICdzcGVjaWFsX3JpZ2h0JyxcbiAgICAgIGNhdGVnb3J5TGFiZWw6ICdTUEVDSUFMIFJJR0hUIFx1MDM5NCcsXG4gICAgICB0aXRsZTogJzQ1LTQ1LTkwIElzb3NjZWxlcyBUcnVzcycsXG4gICAgICBkaWFncmFtLFxuICAgICAgbm9kZXM6IFtuMSwgbjJdLFxuICAgIH07XG4gIH1cblxuICAvLyBWYXJpYW50IDI6IDMwLTYwLTkwIGdpdmVuIGxvbmcgbGVnIGtcdTIyMUEzIC0+IHNvbHZlIHNob3J0IGxlZyBrLCB0aGVuIGh5cG90ZW51c2UgMmtcbiAgY29uc3QgayA9IHBpY2soWzMsIDQsIDUsIDYsIDhdKTtcbiAgY29uc3QgQTogUG9pbnQyRCA9IHsgeDogLTAuNTIsIHk6IDAuNDggfTtcbiAgY29uc3QgQjogUG9pbnQyRCA9IHsgeDogMC41NiwgeTogMC40OCB9O1xuICBjb25zdCBDOiBQb2ludDJEID0geyB4OiAtMC41MiwgeTogLTAuMiB9O1xuXG4gIGNvbnN0IHNob3J0UG9zID0gbWlkUG9pbnQoQywgQSwgMC4xNCk7XG4gIGNvbnN0IGh5cFBvcyA9IG1pZFBvaW50KEIsIEMsIDAuMTQpO1xuXG4gIGNvbnN0IG4xOiBUYXJnZXROb2RlID0ge1xuICAgIGlkOiAnbjEnLFxuICAgIHg6IHNob3J0UG9zLngsXG4gICAgeTogc2hvcnRQb3MueSxcbiAgICBwcm9tcHQ6ICdTaG9ydCBsZWcgb3Bwb3NpdGUgMzBcdTAwQjAnLFxuICAgIGFuc3dlcjogYCR7a31gLFxuICAgIGNob2ljZXM6IGJ1aWxkQ2hvaWNlcyhgJHtrfWAsIFtgJHtrICogMn1gLCBgJHtrfVx1MjIxQTJgLCBgJHtrICsgMn1gXSksXG4gICAgdGhlb3JlbTogJzMwLTYwLTkwOiBTSE9SVCA9IExPTkcgXHUwMEY3IFx1MjIxQTMnLFxuICAgIHNvbHZlZDogZmFsc2UsXG4gICAgc29sdmVBbmltOiAwLFxuICAgIHVubG9ja0FuaW06IDEsXG4gIH07XG5cbiAgY29uc3QgbjI6IFRhcmdldE5vZGUgPSB7XG4gICAgaWQ6ICduMicsXG4gICAgeDogaHlwUG9zLngsXG4gICAgeTogaHlwUG9zLnksXG4gICAgcHJvbXB0OiAnSHlwb3RlbnVzZSAoMiBcdTAwRDcgc2hvcnQgbGVnKScsXG4gICAgYW5zd2VyOiBgJHtrICogMn1gLFxuICAgIGNob2ljZXM6IGJ1aWxkQ2hvaWNlcyhgJHtrICogMn1gLCBbYCR7ayAqIDJ9XHUyMjFBM2AsIGAke2sgKiAzfWAsIGAke2sgKiAyICsgMn1gXSksXG4gICAgdGhlb3JlbTogJzMwLTYwLTkwOiBIWVAgPSAyXHUwMEI3U0hPUlQnLFxuICAgIHJlcXVpcmVzOiAnbjEnLFxuICAgIHNvbHZlZDogZmFsc2UsXG4gICAgc29sdmVBbmltOiAwLFxuICAgIHVubG9ja0FuaW06IDAsXG4gIH07XG5cbiAgY29uc3QgZGlhZ3JhbTogUmlnaHRUcmlhbmdsZURpYWdyYW0gPSB7XG4gICAga2luZDogJ3JpZ2h0X3RyaWFuZ2xlJyxcbiAgICBBLFxuICAgIEIsXG4gICAgQyxcbiAgICBzaWRlTGFiZWxzOiBbXG4gICAgICB7IGZyb206IEEsIHRvOiBCLCB0ZXh0OiBgJHtrfVx1MjIxQTNgLCBvZmZzZXQ6IDAuMTMgfSxcbiAgICAgIHsgZnJvbTogQywgdG86IEEsIHRleHQ6IGAke2t9YCwgb2Zmc2V0OiAwLjE0LCBub2RlSWQ6ICduMScgfSxcbiAgICAgIHsgZnJvbTogQiwgdG86IEMsIHRleHQ6IGAke2sgKiAyfWAsIG9mZnNldDogMC4xNCwgbm9kZUlkOiAnbjInIH0sXG4gICAgXSxcbiAgICBhbmdsZUFyY3M6IFtcbiAgICAgIHsgdmVydGV4OiBBLCBwMTogQiwgcDI6IEMsIGxhYmVsOiAnOTBcdTAwQjAnLCBpc1JpZ2h0OiB0cnVlIH0sXG4gICAgICB7IHZlcnRleDogQiwgcDE6IEMsIHAyOiBBLCBsYWJlbDogJzMwXHUwMEIwJyB9LFxuICAgIF0sXG4gIH07XG5cbiAgcmV0dXJuIHtcbiAgICBpZDogbmV4dElkKCdzcjMwcicpLFxuICAgIGNhdGVnb3J5OiAnc3BlY2lhbF9yaWdodCcsXG4gICAgY2F0ZWdvcnlMYWJlbDogJ1NQRUNJQUwgUklHSFQgXHUwMzk0JyxcbiAgICB0aXRsZTogJzMwLTYwLTkwIFJldmVyc2UgVW5sb2NrJyxcbiAgICBkaWFncmFtLFxuICAgIG5vZGVzOiBbbjEsIG4yXSxcbiAgfTtcbn1cblxuLy8gLS0tIDIuIFB5dGhhZ29yZWFuIFRyaXBsZXMgKGluY2x1ZGluZyBzY2FsZWQgJiBjaGFpbmVkIGRvdWJsZS10cmlhbmdsZSB0cnVzc2VzKSAtLS1cblxuZnVuY3Rpb24gY3JlYXRlUHl0aGFnb3JlYW5QdXp6bGUoKTogUHV6emxlIHtcbiAgY29uc3QgaXNDaGFpbmVkID0gTWF0aC5yYW5kb20oKSA8IDAuNTU7XG5cbiAgaWYgKGlzQ2hhaW5lZCkge1xuICAgIC8vIFNoYXJlZC1sZWcgY2hhaW5lZCB0cnVzczogTGVmdCBcdTAzOTQgaXMgMy00LTUgKGxlZ3MgMywgNCAtPiBzaGFyZWQgaHlwIDUpLFxuICAgIC8vIFJpZ2h0IFx1MDM5NCB1c2VzIHRoYXQgNSBhcyBhIGxlZyB3aXRoIDEyIC0+IGh5cCAxMyEgKE9yIHNjYWxlZCB4MjogNi04LTEwIC0+IDEwLTI0LTI2KVxuICAgIGNvbnN0IHNjYWxlID0gcGljayhbMSwgMl0pO1xuICAgIGNvbnN0IGExID0gMyAqIHNjYWxlO1xuICAgIGNvbnN0IGIxID0gNCAqIHNjYWxlO1xuICAgIGNvbnN0IHNoYXJlZCA9IDUgKiBzY2FsZTtcbiAgICBjb25zdCBiMiA9IDEyICogc2NhbGU7XG4gICAgY29uc3QgYzIgPSAxMyAqIHNjYWxlO1xuXG4gICAgY29uc3QgQTogUG9pbnQyRCA9IHsgeDogLTAuNjgsIHk6IDAuNDQgfTsgLy8gcmlnaHQgYW5nbGUgMVxuICAgIGNvbnN0IEI6IFBvaW50MkQgPSB7IHg6IC0wLjA1LCB5OiAwLjQ0IH07IC8vIGJvdHRvbSBtaWRkbGVcbiAgICBjb25zdCBDOiBQb2ludDJEID0geyB4OiAtMC42OCwgeTogLTAuMTggfTsgLy8gdG9wIGxlZnRcbiAgICBjb25zdCBEOiBQb2ludDJEID0geyB4OiAwLjY4LCB5OiAtMC4zNCB9OyAvLyBvdXRlciByaWdodCB2ZXJ0ZXggKHJpZ2h0IGFuZ2xlIGF0IEIgb3IgQylcblxuICAgIC8vIExldCdzIHBsYWNlIHJpZ2h0IGFuZ2xlIDEgYXQgQSgtMC42NiwgMC40NSksIGxlZ3MgQUI9YjEsIEFDPWExLCBoeXAgQkM9c2hhcmVkXG4gICAgLy8gU2Vjb25kIHJpZ2h0IHRyaWFuZ2xlIHNoYXJlcyBCQyBhcyBsZWcsIHdpdGggcmlnaHQgYW5nbGUgYXQgQywgbGVnIENEPWIyLCBoeXAgQkQ9YzJcbiAgICBjb25zdCBwQTogUG9pbnQyRCA9IHsgeDogLTAuNjYsIHk6IDAuNDYgfTtcbiAgICBjb25zdCBwQjogUG9pbnQyRCA9IHsgeDogLTAuMDYsIHk6IDAuNDYgfTtcbiAgICBjb25zdCBwQzogUG9pbnQyRCA9IHsgeDogLTAuNjYsIHk6IC0wLjA0IH07XG4gICAgLy8gUGVycGVuZGljdWxhciB0byBCQyBmcm9tIEM6IEJDID0gKDAuNjAsIDAuNTApLCBwZXJwID0gKDAuNTAsIC0wLjYwKVxuICAgIGNvbnN0IHBEOiBQb2ludDJEID0geyB4OiAwLjI0LCB5OiAtMC40NiB9O1xuXG4gICAgY29uc3Qgc2hhcmVkUG9zID0gbWlkUG9pbnQocEIsIHBDLCAtMC4xMSk7XG4gICAgY29uc3Qgb3V0ZXJIeXBQb3MgPSBtaWRQb2ludChwQiwgcEQsIDAuMTMpO1xuXG4gICAgY29uc3QgbjE6IFRhcmdldE5vZGUgPSB7XG4gICAgICBpZDogJ24xJyxcbiAgICAgIHg6IHNoYXJlZFBvcy54LFxuICAgICAgeTogc2hhcmVkUG9zLnksXG4gICAgICBwcm9tcHQ6ICdTaGFyZWQgaHlwb3RlbnVzZSAoMy00LTUpJyxcbiAgICAgIGFuc3dlcjogYCR7c2hhcmVkfWAsXG4gICAgICBjaG9pY2VzOiBidWlsZENob2ljZXMoYCR7c2hhcmVkfWAsIFtcbiAgICAgICAgYCR7c2hhcmVkICsgMX1gLFxuICAgICAgICBgJHtzaGFyZWQgKyAyfWAsXG4gICAgICAgIGAke2IxICsgYTF9YCxcbiAgICAgICAgYCR7c2hhcmVkIC0gMX1gLFxuICAgICAgXSksXG4gICAgICB0aGVvcmVtOiBzY2FsZSA9PT0gMSA/ICczLTQtNSBUUklQTEUnIDogJzYtOC0xMCBTQ0FMRUQgVFJJUExFJyxcbiAgICAgIHNvbHZlZDogZmFsc2UsXG4gICAgICBzb2x2ZUFuaW06IDAsXG4gICAgICB1bmxvY2tBbmltOiAxLFxuICAgIH07XG5cbiAgICBjb25zdCBuMjogVGFyZ2V0Tm9kZSA9IHtcbiAgICAgIGlkOiAnbjInLFxuICAgICAgeDogb3V0ZXJIeXBQb3MueCxcbiAgICAgIHk6IG91dGVySHlwUG9zLnksXG4gICAgICBwcm9tcHQ6ICdPdXRlciB0cnVzcyBoeXBvdGVudXNlJyxcbiAgICAgIGFuc3dlcjogYCR7YzJ9YCxcbiAgICAgIGNob2ljZXM6IGJ1aWxkQ2hvaWNlcyhgJHtjMn1gLCBbXG4gICAgICAgIGAke2MyICsgMn1gLFxuICAgICAgICBgJHtjMiAtIDF9YCxcbiAgICAgICAgYCR7YjIgKyBzaGFyZWR9YCxcbiAgICAgICAgYCR7YzIgKyA0fWAsXG4gICAgICBdKSxcbiAgICAgIHRoZW9yZW06IHNjYWxlID09PSAxID8gJzUtMTItMTMgVFJJUExFJyA6ICcxMC0yNC0yNiBTQ0FMRUQgVFJJUExFJyxcbiAgICAgIHJlcXVpcmVzOiAnbjEnLFxuICAgICAgc29sdmVkOiBmYWxzZSxcbiAgICAgIHNvbHZlQW5pbTogMCxcbiAgICAgIHVubG9ja0FuaW06IDAsXG4gICAgfTtcblxuICAgIGNvbnN0IGRpYWdyYW06IFJpZ2h0VHJpYW5nbGVEaWFncmFtID0ge1xuICAgICAga2luZDogJ3JpZ2h0X3RyaWFuZ2xlJyxcbiAgICAgIEE6IHBBLFxuICAgICAgQjogcEIsXG4gICAgICBDOiBwQyxcbiAgICAgIEQ6IHBELFxuICAgICAgc2Vjb25kUmlnaHRBdDogJ0MnLFxuICAgICAgc2lkZUxhYmVsczogW1xuICAgICAgICB7IGZyb206IHBDLCB0bzogcEEsIHRleHQ6IGAke2ExfWAsIG9mZnNldDogMC4xMiB9LFxuICAgICAgICB7IGZyb206IHBBLCB0bzogcEIsIHRleHQ6IGAke2IxfWAsIG9mZnNldDogMC4xMiB9LFxuICAgICAgICB7IGZyb206IHBCLCB0bzogcEMsIHRleHQ6IGAke3NoYXJlZH1gLCBvZmZzZXQ6IC0wLjExLCBub2RlSWQ6ICduMScgfSxcbiAgICAgICAgeyBmcm9tOiBwQywgdG86IHBELCB0ZXh0OiBgJHtiMn1gLCBvZmZzZXQ6IC0wLjExIH0sXG4gICAgICAgIHsgZnJvbTogcEIsIHRvOiBwRCwgdGV4dDogYCR7YzJ9YCwgb2Zmc2V0OiAwLjEzLCBub2RlSWQ6ICduMicgfSxcbiAgICAgIF0sXG4gICAgICBhbmdsZUFyY3M6IFtcbiAgICAgICAgeyB2ZXJ0ZXg6IHBBLCBwMTogcEIsIHAyOiBwQywgbGFiZWw6ICc5MFx1MDBCMCcsIGlzUmlnaHQ6IHRydWUgfSxcbiAgICAgICAgeyB2ZXJ0ZXg6IHBDLCBwMTogcEIsIHAyOiBwRCwgbGFiZWw6ICc5MFx1MDBCMCcsIGlzUmlnaHQ6IHRydWUgfSxcbiAgICAgIF0sXG4gICAgfTtcblxuICAgIHJldHVybiB7XG4gICAgICBpZDogbmV4dElkKCdweXRoX2NoYWluJyksXG4gICAgICBjYXRlZ29yeTogJ3B5dGhhZ29yZWFuJyxcbiAgICAgIGNhdGVnb3J5TGFiZWw6ICdQWVRIQUdPUkVBTiBUUklQTEUnLFxuICAgICAgdGl0bGU6ICdDaGFpbmVkIFRydXNzIFRyaXBsZXMnLFxuICAgICAgZGlhZ3JhbSxcbiAgICAgIG5vZGVzOiBbbjEsIG4yXSxcbiAgICB9O1xuICB9XG5cbiAgLy8gU2luZ2xlIHJhcGlkLXJlY29nbml0aW9uIFB5dGhhZ29yZWFuIHRyaXBsZSAoaW5jbHVkaW5nIHNjYWxlZCBtdWx0aXBsZXMgJiBtaXNzaW5nIGxlZylcbiAgY29uc3QgdHJpcGxlczogQXJyYXk8W251bWJlciwgbnVtYmVyLCBudW1iZXIsIHN0cmluZ10+ID0gW1xuICAgIFszLCA0LCA1LCAnMy00LTUgVFJJUExFJ10sXG4gICAgWzYsIDgsIDEwLCAnMy00LTUgXHUwMEQ3MiBUUklQTEUnXSxcbiAgICBbOSwgMTIsIDE1LCAnMy00LTUgXHUwMEQ3MyBUUklQTEUnXSxcbiAgICBbMTUsIDIwLCAyNSwgJzMtNC01IFx1MDBENzUgVFJJUExFJ10sXG4gICAgWzUsIDEyLCAxMywgJzUtMTItMTMgVFJJUExFJ10sXG4gICAgWzEwLCAyNCwgMjYsICc1LTEyLTEzIFx1MDBENzIgVFJJUExFJ10sXG4gICAgWzgsIDE1LCAxNywgJzgtMTUtMTcgVFJJUExFJ10sXG4gICAgWzcsIDI0LCAyNSwgJzctMjQtMjUgVFJJUExFJ10sXG4gIF07XG4gIGNvbnN0IFthLCBiLCBjLCB0YWddID0gcGljayh0cmlwbGVzKTtcbiAgY29uc3QgYXNrSHlwID0gTWF0aC5yYW5kb20oKSA8IDAuNTtcblxuICBjb25zdCBBOiBQb2ludDJEID0geyB4OiAtMC41LCB5OiAwLjQ2IH07XG4gIGNvbnN0IEI6IFBvaW50MkQgPSB7IHg6IDAuNTYsIHk6IDAuNDYgfTtcbiAgY29uc3QgQzogUG9pbnQyRCA9IHsgeDogLTAuNSwgeTogLTAuMzQgfTtcblxuICBjb25zdCB0YXJnZXRWYWwgPSBhc2tIeXAgPyBjIDogYjtcbiAgY29uc3QgdGFyZ2V0UG9zID0gYXNrSHlwID8gbWlkUG9pbnQoQiwgQywgMC4xNCkgOiBtaWRQb2ludChBLCBCLCAwLjEzKTtcblxuICBjb25zdCBuMTogVGFyZ2V0Tm9kZSA9IHtcbiAgICBpZDogJ24xJyxcbiAgICB4OiB0YXJnZXRQb3MueCxcbiAgICB5OiB0YXJnZXRQb3MueSxcbiAgICBwcm9tcHQ6IGFza0h5cCA/ICdNaXNzaW5nIGh5cG90ZW51c2UnIDogJ01pc3NpbmcgYmFzZSBsZWcnLFxuICAgIGFuc3dlcjogYCR7dGFyZ2V0VmFsfWAsXG4gICAgY2hvaWNlczogYnVpbGRDaG9pY2VzKGAke3RhcmdldFZhbH1gLCBbXG4gICAgICBgJHt0YXJnZXRWYWwgKyAxfWAsXG4gICAgICBgJHt0YXJnZXRWYWwgLSAyfWAsXG4gICAgICBgJHt0YXJnZXRWYWwgKyAyfWAsXG4gICAgICBgJHtNYXRoLm1heCgyLCB0YXJnZXRWYWwgLSAxKX1gLFxuICAgIF0pLFxuICAgIHRoZW9yZW06IHRhZyxcbiAgICBzb2x2ZWQ6IGZhbHNlLFxuICAgIHNvbHZlQW5pbTogMCxcbiAgICB1bmxvY2tBbmltOiAxLFxuICB9O1xuXG4gIGNvbnN0IGRpYWdyYW06IFJpZ2h0VHJpYW5nbGVEaWFncmFtID0ge1xuICAgIGtpbmQ6ICdyaWdodF90cmlhbmdsZScsXG4gICAgQSxcbiAgICBCLFxuICAgIEMsXG4gICAgc2lkZUxhYmVsczogW1xuICAgICAgeyBmcm9tOiBDLCB0bzogQSwgdGV4dDogYCR7YX1gLCBvZmZzZXQ6IDAuMTMgfSxcbiAgICAgIHtcbiAgICAgICAgZnJvbTogQSxcbiAgICAgICAgdG86IEIsXG4gICAgICAgIHRleHQ6IGAke2J9YCxcbiAgICAgICAgb2Zmc2V0OiAwLjEzLFxuICAgICAgICBub2RlSWQ6IGFza0h5cCA/IHVuZGVmaW5lZCA6ICduMScsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBmcm9tOiBCLFxuICAgICAgICB0bzogQyxcbiAgICAgICAgdGV4dDogYCR7Y31gLFxuICAgICAgICBvZmZzZXQ6IDAuMTQsXG4gICAgICAgIG5vZGVJZDogYXNrSHlwID8gJ24xJyA6IHVuZGVmaW5lZCxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBhbmdsZUFyY3M6IFt7IHZlcnRleDogQSwgcDE6IEIsIHAyOiBDLCBsYWJlbDogJzkwXHUwMEIwJywgaXNSaWdodDogdHJ1ZSB9XSxcbiAgfTtcblxuICByZXR1cm4ge1xuICAgIGlkOiBuZXh0SWQoJ3B5dGgnKSxcbiAgICBjYXRlZ29yeTogJ3B5dGhhZ29yZWFuJyxcbiAgICBjYXRlZ29yeUxhYmVsOiAnUFlUSEFHT1JFQU4gVFJJUExFJyxcbiAgICB0aXRsZTogJ0luc3RhbnQgVHJpcGxlIFJlY29nbml0aW9uJyxcbiAgICBkaWFncmFtLFxuICAgIG5vZGVzOiBbbjFdLFxuICB9O1xufVxuXG4vLyAtLS0gMy4gUGFyYWxsZWwtTGluZSBBbmdsZXMgKENoYWluZWQgYWx0ZXJuYXRlIGludGVyaW9yIC8gY29ycmVzcG9uZGluZyAvIHN1cHBsZW1lbnRhcnkpIC0tLVxuXG5mdW5jdGlvbiBjcmVhdGVQYXJhbGxlbExpbmVzUHV6emxlKCk6IFB1enpsZSB7XG4gIGNvbnN0IGFjdXRlID0gcGljayhbMzgsIDQyLCA0OCwgNTIsIDU2LCA2MiwgNjUsIDY4LCA3MiwgNzRdKTtcbiAgY29uc3Qgb2J0dXNlID0gMTgwIC0gYWN1dGU7XG5cbiAgY29uc3QgeVRvcCA9IC0wLjMyO1xuICBjb25zdCB5Qm90ID0gMC4zNDtcbiAgLy8gVHJhbnN2ZXJzYWwgYW5nbGVkIG5pY2VseSBmcm9tIHRvcC1yaWdodCB0byBib3R0b20tbGVmdFxuICBjb25zdCB0b3BJbnQ6IFBvaW50MkQgPSB7IHg6IDAuMTgsIHk6IHlUb3AgfTtcbiAgY29uc3QgYm90SW50OiBQb2ludDJEID0geyB4OiAtMC4xOCwgeTogeUJvdCB9O1xuICBjb25zdCB0cmFuc0FuZ2xlID0gTWF0aC5hdGFuMihib3RJbnQueSAtIHRvcEludC55LCBib3RJbnQueCAtIHRvcEludC54KTsgLy8gfiAxMTggZGVnICgyLjA2IHJhZClcbiAgLy8gVXBwZXItcmlnaHQgb2YgdG9wSW50IGlzIGFjdXRlLWlzaCB2aXN1YWxseTsgbGV0J3MgY29tcHV0ZSBleGFjdCBjYW52YXMgYW5nbGVzOlxuICAvLyBSaWdodHdhcmQgaG9yaXpvbnRhbCA9IDAgcmFkLCBMZWZ0d2FyZCBob3Jpem9udGFsID0gUEkgcmFkXG4gIC8vIFRyYW5zdmVyc2FsIGdvaW5nIGRvd24tbGVmdCBmcm9tIHRvcEludCBoYXMgYW5nbGUgPSB0cmFuc0FuZ2xlICh+IDIuMDYgcmFkKVxuICAvLyBUcmFuc3ZlcnNhbCBnb2luZyB1cC1yaWdodCBmcm9tIHRvcEludCBoYXMgYW5nbGUgPSB0cmFuc0FuZ2xlIC0gUEkgKH4gLTEuMDggcmFkKVxuXG4gIGNvbnN0IHZhcmlhbnQgPSBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAyKTtcblxuICBpZiAodmFyaWFudCA9PT0gMCkge1xuICAgIC8vIEdpdmVuIHRvcC1yaWdodCBleHRlcmlvciBhY3V0ZSBhbmdsZSAtPlxuICAgIC8vIFN0ZXAgMTogQ29ycmVzcG9uZGluZyBhbmdsZSAoYm90SW50LCB1cHBlci1yaWdodCkgPSBhY3V0ZVxuICAgIC8vIFN0ZXAgMjogU3VwcGxlbWVudGFyeSBsaW5lYXIgcGFpciAoYm90SW50LCB1cHBlci1sZWZ0KSA9IG9idHVzZVxuICAgIGNvbnN0IG4xUG9zOiBQb2ludDJEID0geyB4OiBib3RJbnQueCArIDAuMjIsIHk6IGJvdEludC55IC0gMC4xNSB9O1xuICAgIGNvbnN0IG4yUG9zOiBQb2ludDJEID0geyB4OiBib3RJbnQueCAtIDAuMjQsIHk6IGJvdEludC55IC0gMC4xNSB9O1xuXG4gICAgY29uc3QgbjE6IFRhcmdldE5vZGUgPSB7XG4gICAgICBpZDogJ24xJyxcbiAgICAgIHg6IG4xUG9zLngsXG4gICAgICB5OiBuMVBvcy55LFxuICAgICAgcHJvbXB0OiAnQ29ycmVzcG9uZGluZyBhbmdsZScsXG4gICAgICBhbnN3ZXI6IGAke2FjdXRlfVx1MDBCMGAsXG4gICAgICBjaG9pY2VzOiBidWlsZENob2ljZXMoYCR7YWN1dGV9XHUwMEIwYCwgW2Ake29idHVzZX1cdTAwQjBgLCBgJHs5MCAtIGFjdXRlfVx1MDBCMGAsIGAke2FjdXRlICsgMTB9XHUwMEIwYF0pLFxuICAgICAgdGhlb3JlbTogJ0NPUlJFU1BPTkRJTkcgXHUyMjIwIEFSRSBFUVVBTCcsXG4gICAgICBzb2x2ZWQ6IGZhbHNlLFxuICAgICAgc29sdmVBbmltOiAwLFxuICAgICAgdW5sb2NrQW5pbTogMSxcbiAgICB9O1xuXG4gICAgY29uc3QgbjI6IFRhcmdldE5vZGUgPSB7XG4gICAgICBpZDogJ24yJyxcbiAgICAgIHg6IG4yUG9zLngsXG4gICAgICB5OiBuMlBvcy55LFxuICAgICAgcHJvbXB0OiAnTGluZWFyLXBhaXIgc3VwcGxlbWVudCcsXG4gICAgICBhbnN3ZXI6IGAke29idHVzZX1cdTAwQjBgLFxuICAgICAgY2hvaWNlczogYnVpbGRDaG9pY2VzKGAke29idHVzZX1cdTAwQjBgLCBbYCR7YWN1dGV9XHUwMEIwYCwgYCR7b2J0dXNlIC0gMTB9XHUwMEIwYCwgYCR7MTgwIC0gb2J0dXNlICsgMjB9XHUwMEIwYF0pLFxuICAgICAgdGhlb3JlbTogJ0xJTkVBUiBQQUlSID0gMTgwXHUwMEIwJyxcbiAgICAgIHJlcXVpcmVzOiAnbjEnLFxuICAgICAgc29sdmVkOiBmYWxzZSxcbiAgICAgIHNvbHZlQW5pbTogMCxcbiAgICAgIHVubG9ja0FuaW06IDAsXG4gICAgfTtcblxuICAgIGNvbnN0IGRpYWdyYW06IFBhcmFsbGVsTGluZXNEaWFncmFtID0ge1xuICAgICAga2luZDogJ3BhcmFsbGVsX2xpbmVzJyxcbiAgICAgIHlUb3AsXG4gICAgICB5Qm90LFxuICAgICAgdG9wSW50LFxuICAgICAgYm90SW50LFxuICAgICAgYW5nbGVzOiBbXG4gICAgICAgIHtcbiAgICAgICAgICBjZW50ZXI6IHRvcEludCxcbiAgICAgICAgICBzdGFydFJhZDogdHJhbnNBbmdsZSAtIE1hdGguUEksXG4gICAgICAgICAgZW5kUmFkOiAwLFxuICAgICAgICAgIGxhYmVsOiBgJHthY3V0ZX1cdTAwQjBgLFxuICAgICAgICAgIGNvbG9yOiAnd2hpdGUnLFxuICAgICAgICB9LFxuICAgICAgICB7XG4gICAgICAgICAgY2VudGVyOiBib3RJbnQsXG4gICAgICAgICAgc3RhcnRSYWQ6IHRyYW5zQW5nbGUgLSBNYXRoLlBJLFxuICAgICAgICAgIGVuZFJhZDogMCxcbiAgICAgICAgICBsYWJlbDogYCR7YWN1dGV9XHUwMEIwYCxcbiAgICAgICAgICBjb2xvcjogJ2N5YW4nLFxuICAgICAgICAgIG5vZGVJZDogJ24xJyxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIGNlbnRlcjogYm90SW50LFxuICAgICAgICAgIHN0YXJ0UmFkOiAtTWF0aC5QSSxcbiAgICAgICAgICBlbmRSYWQ6IHRyYW5zQW5nbGUgLSBNYXRoLlBJLFxuICAgICAgICAgIGxhYmVsOiBgJHtvYnR1c2V9XHUwMEIwYCxcbiAgICAgICAgICBjb2xvcjogJ2FtYmVyJyxcbiAgICAgICAgICBub2RlSWQ6ICduMicsXG4gICAgICAgIH0sXG4gICAgICBdLFxuICAgIH07XG5cbiAgICByZXR1cm4ge1xuICAgICAgaWQ6IG5leHRJZCgncGFyX2NvcnInKSxcbiAgICAgIGNhdGVnb3J5OiAncGFyYWxsZWxfbGluZXMnLFxuICAgICAgY2F0ZWdvcnlMYWJlbDogJ1BBUkFMTEVMIExJTkVTJyxcbiAgICAgIHRpdGxlOiAnVHJhbnN2ZXJzYWwgQW5nbGUgQ2hhaW4nLFxuICAgICAgZGlhZ3JhbSxcbiAgICAgIG5vZGVzOiBbbjEsIG4yXSxcbiAgICB9O1xuICB9XG5cbiAgLy8gVmFyaWFudCAxOiBHaXZlbiB0b3AtbGVmdCBpbnRlcmlvciBhY3V0ZT8gTGV0J3MgZ2l2ZSB0b3AtYm90dG9tLWxlZnQgaW50ZXJpb3IgYW5nbGUgKGJldHdlZW4gUEkgYW5kIHRyYW5zQW5nbGUgLT4gYWN1dGUhKVxuICAvLyBXYWl0OiBmcm9tIHRvcEludCwgbGVmdHdhcmQgaXMgUEkgKDMuMTQpLCBkb3duLWxlZnQgaXMgdHJhbnNBbmdsZSAofjIuMDYpLCBzbyBiZXR3ZWVuIHRyYW5zQW5nbGUgYW5kIFBJIGlzIGFjdXRlIVxuICAvLyBBbHRlcm5hdGUgaW50ZXJpb3IgYW5nbGUgaXMgYXQgYm90SW50IGJldHdlZW4gdHJhbnNBbmdsZSAtIFBJICh+IC0xLjA4KSBhbmQgMCAocmlnaHR3YXJkKSAtPiBhY3V0ZSFcbiAgLy8gQ28taW50ZXJpb3IgLyBzdXBwbGVtZW50YXJ5IGlzIGF0IGJvdEludCBiZXR3ZWVuIC1QSSBhbmQgdHJhbnNBbmdsZSAtIFBJIC0+IG9idHVzZSFcbiAgY29uc3QgbjFQb3M6IFBvaW50MkQgPSB7IHg6IGJvdEludC54ICsgMC4yMiwgeTogYm90SW50LnkgLSAwLjE1IH07XG4gIGNvbnN0IG4yUG9zOiBQb2ludDJEID0geyB4OiB0b3BJbnQueCArIDAuMjQsIHk6IHRvcEludC55ICsgMC4xNSB9O1xuXG4gIGNvbnN0IG4xOiBUYXJnZXROb2RlID0ge1xuICAgIGlkOiAnbjEnLFxuICAgIHg6IG4xUG9zLngsXG4gICAgeTogbjFQb3MueSxcbiAgICBwcm9tcHQ6ICdBbHRlcm5hdGUgaW50ZXJpb3IgYW5nbGUnLFxuICAgIGFuc3dlcjogYCR7YWN1dGV9XHUwMEIwYCxcbiAgICBjaG9pY2VzOiBidWlsZENob2ljZXMoYCR7YWN1dGV9XHUwMEIwYCwgW2Ake29idHVzZX1cdTAwQjBgLCBgJHs5MCAtIGFjdXRlfVx1MDBCMGAsIGAke2FjdXRlICsgMTJ9XHUwMEIwYF0pLFxuICAgIHRoZW9yZW06ICdBTFQgSU5URVJJT1IgXHUyMjIwIEFSRSBFUVVBTCcsXG4gICAgc29sdmVkOiBmYWxzZSxcbiAgICBzb2x2ZUFuaW06IDAsXG4gICAgdW5sb2NrQW5pbTogMSxcbiAgfTtcblxuICBjb25zdCBuMjogVGFyZ2V0Tm9kZSA9IHtcbiAgICBpZDogJ24yJyxcbiAgICB4OiBuMlBvcy54LFxuICAgIHk6IG4yUG9zLnksXG4gICAgcHJvbXB0OiAnU2FtZS1zaWRlIGludGVyaW9yIGFuZ2xlJyxcbiAgICBhbnN3ZXI6IGAke29idHVzZX1cdTAwQjBgLFxuICAgIGNob2ljZXM6IGJ1aWxkQ2hvaWNlcyhgJHtvYnR1c2V9XHUwMEIwYCwgW2Ake2FjdXRlfVx1MDBCMGAsIGAke29idHVzZSArIDEwfVx1MDBCMGAsIGAke29idHVzZSAtIDEyfVx1MDBCMGBdKSxcbiAgICB0aGVvcmVtOiAnQ08tSU5URVJJT1IgXHUyMjIwIFNVTSBUTyAxODBcdTAwQjAnLFxuICAgIHJlcXVpcmVzOiAnbjEnLFxuICAgIHNvbHZlZDogZmFsc2UsXG4gICAgc29sdmVBbmltOiAwLFxuICAgIHVubG9ja0FuaW06IDAsXG4gIH07XG5cbiAgY29uc3QgZGlhZ3JhbTogUGFyYWxsZWxMaW5lc0RpYWdyYW0gPSB7XG4gICAga2luZDogJ3BhcmFsbGVsX2xpbmVzJyxcbiAgICB5VG9wLFxuICAgIHlCb3QsXG4gICAgdG9wSW50LFxuICAgIGJvdEludCxcbiAgICBhbmdsZXM6IFtcbiAgICAgIHtcbiAgICAgICAgY2VudGVyOiB0b3BJbnQsXG4gICAgICAgIHN0YXJ0UmFkOiB0cmFuc0FuZ2xlLFxuICAgICAgICBlbmRSYWQ6IE1hdGguUEksXG4gICAgICAgIGxhYmVsOiBgJHthY3V0ZX1cdTAwQjBgLFxuICAgICAgICBjb2xvcjogJ3doaXRlJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGNlbnRlcjogYm90SW50LFxuICAgICAgICBzdGFydFJhZDogdHJhbnNBbmdsZSAtIE1hdGguUEksXG4gICAgICAgIGVuZFJhZDogMCxcbiAgICAgICAgbGFiZWw6IGAke2FjdXRlfVx1MDBCMGAsXG4gICAgICAgIGNvbG9yOiAnY3lhbicsXG4gICAgICAgIG5vZGVJZDogJ24xJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGNlbnRlcjogdG9wSW50LFxuICAgICAgICBzdGFydFJhZDogMCxcbiAgICAgICAgZW5kUmFkOiB0cmFuc0FuZ2xlLFxuICAgICAgICBsYWJlbDogYCR7b2J0dXNlfVx1MDBCMGAsXG4gICAgICAgIGNvbG9yOiAnYW1iZXInLFxuICAgICAgICBub2RlSWQ6ICduMicsXG4gICAgICB9LFxuICAgIF0sXG4gIH07XG5cbiAgcmV0dXJuIHtcbiAgICBpZDogbmV4dElkKCdwYXJfYWx0JyksXG4gICAgY2F0ZWdvcnk6ICdwYXJhbGxlbF9saW5lcycsXG4gICAgY2F0ZWdvcnlMYWJlbDogJ1BBUkFMTEVMIExJTkVTJyxcbiAgICB0aXRsZTogJ0FsdGVybmF0ZSBJbnRlcmlvciBDaGFpbicsXG4gICAgZGlhZ3JhbSxcbiAgICBub2RlczogW24xLCBuMl0sXG4gIH07XG59XG5cbi8vIC0tLSA0LiBDaXJjbGUgVGhlb3JlbXMgJiBBcmMvU2VjdG9yIFJhdGlvcyAtLS1cblxuZnVuY3Rpb24gY3JlYXRlQ2lyY2xlVGhlb3JlbVB1enpsZSgpOiBQdXp6bGUge1xuICBjb25zdCB2YXJpYW50ID0gTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogMyk7XG4gIGNvbnN0IGNlbnRlcjogUG9pbnQyRCA9IHsgeDogMCwgeTogMC4wMyB9O1xuICBjb25zdCByYWRpdXMgPSAwLjYyO1xuXG4gIGlmICh2YXJpYW50ID09PSAwKSB7XG4gICAgLy8gSW5zY3JpYmVkIEFuZ2xlID0gMS8yIENlbnRyYWwgQW5nbGVcbiAgICBjb25zdCBpbnNjcmliZWQgPSBwaWNrKFszMiwgMzYsIDQwLCA0NCwgNDgsIDUyLCA1NSwgNTgsIDY0XSk7XG4gICAgY29uc3QgY2VudHJhbCA9IGluc2NyaWJlZCAqIDI7XG4gICAgY29uc3QgYXNrSW5zY3JpYmVkID0gTWF0aC5yYW5kb20oKSA8IDAuNjU7XG5cbiAgICBjb25zdCBwQSA9IDAuMzI7IC8vIGJvdHRvbS1yaWdodFxuICAgIGNvbnN0IHBCID0gTWF0aC5QSSAtIDAuMzI7IC8vIGJvdHRvbS1sZWZ0XG4gICAgY29uc3QgcEMgPSAtTWF0aC5QSSAvIDIgLSAwLjE4OyAvLyB0b3AtbGVmdGlzaFxuXG4gICAgY29uc3QgY1B0ID0ge1xuICAgICAgeDogY2VudGVyLnggKyBNYXRoLmNvcyhwQykgKiByYWRpdXMsXG4gICAgICB5OiBjZW50ZXIueSArIE1hdGguc2luKHBDKSAqIHJhZGl1cyxcbiAgICB9O1xuXG4gICAgY29uc3Qgbm9kZVBvcyA9IGFza0luc2NyaWJlZFxuICAgICAgPyB7IHg6IGNQdC54ICsgMC4wNiwgeTogY1B0LnkgKyAwLjI0IH1cbiAgICAgIDogeyB4OiBjZW50ZXIueCwgeTogY2VudGVyLnkgKyAwLjIgfTtcblxuICAgIGNvbnN0IGFuc3dlciA9IGFza0luc2NyaWJlZCA/IGAke2luc2NyaWJlZH1cdTAwQjBgIDogYCR7Y2VudHJhbH1cdTAwQjBgO1xuICAgIGNvbnN0IGRpc3RyYWN0b3JzID0gYXNrSW5zY3JpYmVkXG4gICAgICA/IFtgJHtjZW50cmFsfVx1MDBCMGAsIGAke2luc2NyaWJlZCArIDEwfVx1MDBCMGAsIGAkezkwIC0gaW5zY3JpYmVkfVx1MDBCMGAsIGAke2luc2NyaWJlZCAtIDh9XHUwMEIwYF1cbiAgICAgIDogW2Ake2luc2NyaWJlZH1cdTAwQjBgLCBgJHtjZW50cmFsICsgMjB9XHUwMEIwYCwgYCR7MTgwIC0gaW5zY3JpYmVkfVx1MDBCMGAsIGAke2NlbnRyYWwgLSAxMH1cdTAwQjBgXTtcblxuICAgIGNvbnN0IG4xOiBUYXJnZXROb2RlID0ge1xuICAgICAgaWQ6ICduMScsXG4gICAgICB4OiBub2RlUG9zLngsXG4gICAgICB5OiBub2RlUG9zLnksXG4gICAgICBwcm9tcHQ6IGFza0luc2NyaWJlZCA/ICdJbnNjcmliZWQgYW5nbGUgKFx1MDBCRCBjZW50cmFsKScgOiAnQ2VudHJhbCBhbmdsZSAoMiBcdTAwRDcgaW5zY3JpYmVkKScsXG4gICAgICBhbnN3ZXIsXG4gICAgICBjaG9pY2VzOiBidWlsZENob2ljZXMoYW5zd2VyLCBkaXN0cmFjdG9ycyksXG4gICAgICB0aGVvcmVtOiBhc2tJbnNjcmliZWQgPyAnSU5TQ1JJQkVEIFx1MjIyMCA9IFx1MDBCRCBDRU5UUkFMIFx1MjIyMCcgOiAnQ0VOVFJBTCBcdTIyMjAgPSAyIFx1MDBENyBJTlNDUklCRUQgXHUyMjIwJyxcbiAgICAgIHNvbHZlZDogZmFsc2UsXG4gICAgICBzb2x2ZUFuaW06IDAsXG4gICAgICB1bmxvY2tBbmltOiAxLFxuICAgIH07XG5cbiAgICBjb25zdCBkaWFncmFtOiBDaXJjbGVUaGVvcmVtRGlhZ3JhbSA9IHtcbiAgICAgIGtpbmQ6ICdjaXJjbGVfdGhlb3JlbScsXG4gICAgICBjZW50ZXIsXG4gICAgICByYWRpdXMsXG4gICAgICBwb2ludHM6IHsgQTogcEEsIEI6IHBCLCBDOiBwQyB9LFxuICAgICAgc2VnbWVudHM6IFtcbiAgICAgICAgeyBmcm9tOiAnTycsIHRvOiAnQScsIGRhc2hlZDogdHJ1ZSB9LFxuICAgICAgICB7IGZyb206ICdPJywgdG86ICdCJywgZGFzaGVkOiB0cnVlIH0sXG4gICAgICAgIHsgZnJvbTogJ0MnLCB0bzogJ0EnIH0sXG4gICAgICAgIHsgZnJvbTogJ0MnLCB0bzogJ0InIH0sXG4gICAgICBdLFxuICAgICAgc2VjdG9yOiB7IHN0YXJ0UmFkOiBwQSwgZW5kUmFkOiBwQiB9LFxuICAgICAgYW5nbGVBcmNzOiBbXG4gICAgICAgIHtcbiAgICAgICAgICB2ZXJ0ZXg6ICdPJyxcbiAgICAgICAgICBwMTogJ0EnLFxuICAgICAgICAgIHAyOiAnQicsXG4gICAgICAgICAgbGFiZWw6IGAke2NlbnRyYWx9XHUwMEIwYCxcbiAgICAgICAgICBub2RlSWQ6IGFza0luc2NyaWJlZCA/IHVuZGVmaW5lZCA6ICduMScsXG4gICAgICAgIH0sXG4gICAgICAgIHtcbiAgICAgICAgICB2ZXJ0ZXg6ICdDJyxcbiAgICAgICAgICBwMTogJ0EnLFxuICAgICAgICAgIHAyOiAnQicsXG4gICAgICAgICAgbGFiZWw6IGAke2luc2NyaWJlZH1cdTAwQjBgLFxuICAgICAgICAgIG5vZGVJZDogYXNrSW5zY3JpYmVkID8gJ24xJyA6IHVuZGVmaW5lZCxcbiAgICAgICAgfSxcbiAgICAgIF0sXG4gICAgfTtcblxuICAgIHJldHVybiB7XG4gICAgICBpZDogbmV4dElkKCdjaXJjX2lucycpLFxuICAgICAgY2F0ZWdvcnk6ICdjaXJjbGVfdGhlb3JlbXMnLFxuICAgICAgY2F0ZWdvcnlMYWJlbDogJ0NJUkNMRSBUSEVPUkVNJyxcbiAgICAgIHRpdGxlOiAnSW5zY3JpYmVkICYgQ2VudHJhbCBBbmdsZScsXG4gICAgICBkaWFncmFtLFxuICAgICAgbm9kZXM6IFtuMV0sXG4gICAgfTtcbiAgfVxuXG4gIGlmICh2YXJpYW50ID09PSAxKSB7XG4gICAgLy8gQ2hhaW5lZCBBcmMgLyBTZWN0b3IgUmF0aW86IEdpdmVuIGNlbnRyYWwgYW5nbGUgdGhldGEgYW5kIHJhZGl1cyByIC0+XG4gICAgLy8gU3RlcCAxOiBGcmFjdGlvbiBvZiBjaXJjbGUgKHRoZXRhLzM2MCksIFN0ZXAgMjogQXJjIGxlbmd0aCAoZnJhY3Rpb24gKiAyXHUwM0MwcilcbiAgICBjb25zdCBjb25maWdzID0gW1xuICAgICAgeyBkZWc6IDYwLCBmcmFjOiAnMS82JywgcjogNiwgYXJjOiAnMlx1MDNDMCcsIGZyYWNEaXN0OiBbJzEvNCcsICcxLzMnLCAnMS84J10sIGFyY0Rpc3Q6IFsnM1x1MDNDMCcsICc2XHUwM0MwJywgJ1x1MDNDMCddIH0sXG4gICAgICB7IGRlZzogOTAsIGZyYWM6ICcxLzQnLCByOiA4LCBhcmM6ICc0XHUwM0MwJywgZnJhY0Rpc3Q6IFsnMS8zJywgJzEvNicsICcxLzInXSwgYXJjRGlzdDogWycyXHUwM0MwJywgJzhcdTAzQzAnLCAnNlx1MDNDMCddIH0sXG4gICAgICB7IGRlZzogMTIwLCBmcmFjOiAnMS8zJywgcjogNiwgYXJjOiAnNFx1MDNDMCcsIGZyYWNEaXN0OiBbJzEvNCcsICcxLzYnLCAnMi8zJ10sIGFyY0Rpc3Q6IFsnMlx1MDNDMCcsICc2XHUwM0MwJywgJzNcdTAzQzAnXSB9LFxuICAgICAgeyBkZWc6IDQ1LCBmcmFjOiAnMS84JywgcjogOCwgYXJjOiAnMlx1MDNDMCcsIGZyYWNEaXN0OiBbJzEvNicsICcxLzQnLCAnMS8xMiddLCBhcmNEaXN0OiBbJzRcdTAzQzAnLCAnXHUwM0MwJywgJzNcdTAzQzAnXSB9LFxuICAgICAgeyBkZWc6IDEyMCwgZnJhYzogJzEvMycsIHI6IDksIGFyYzogJzZcdTAzQzAnLCBmcmFjRGlzdDogWycxLzQnLCAnMS82JywgJzEvMiddLCBhcmNEaXN0OiBbJzNcdTAzQzAnLCAnOVx1MDNDMCcsICc0XHUwM0MwJ10gfSxcbiAgICBdO1xuICAgIGNvbnN0IGNmZyA9IHBpY2soY29uZmlncyk7XG4gICAgY29uc3Qgc3RhcnRSYWQgPSAtY2ZnLmRlZyAqIChNYXRoLlBJIC8gMTgwKSAqIDAuNTtcbiAgICBjb25zdCBlbmRSYWQgPSBjZmcuZGVnICogKE1hdGguUEkgLyAxODApICogMC41O1xuXG4gICAgY29uc3QgbjE6IFRhcmdldE5vZGUgPSB7XG4gICAgICBpZDogJ24xJyxcbiAgICAgIHg6IGNlbnRlci54ICsgMC4zNCxcbiAgICAgIHk6IGNlbnRlci55LFxuICAgICAgcHJvbXB0OiBgU2VjdG9yIGZyYWN0aW9uICgke2NmZy5kZWd9XHUwMEIwIC8gMzYwXHUwMEIwKWAsXG4gICAgICBhbnN3ZXI6IGNmZy5mcmFjLFxuICAgICAgY2hvaWNlczogYnVpbGRDaG9pY2VzKGNmZy5mcmFjLCBjZmcuZnJhY0Rpc3QpLFxuICAgICAgdGhlb3JlbTogYFNFQ1RPUiBSQVRJTyA9ICR7Y2ZnLmRlZ31cdTAwQjAvMzYwXHUwMEIwYCxcbiAgICAgIHNvbHZlZDogZmFsc2UsXG4gICAgICBzb2x2ZUFuaW06IDAsXG4gICAgICB1bmxvY2tBbmltOiAxLFxuICAgIH07XG5cbiAgICBjb25zdCBuMjogVGFyZ2V0Tm9kZSA9IHtcbiAgICAgIGlkOiAnbjInLFxuICAgICAgeDogY2VudGVyLnggKyByYWRpdXMgKyAwLjE2LFxuICAgICAgeTogY2VudGVyLnksXG4gICAgICBwcm9tcHQ6IGBBcmMgbGVuZ3RoIChyID0gJHtjZmcucn0pYCxcbiAgICAgIGFuc3dlcjogY2ZnLmFyYyxcbiAgICAgIGNob2ljZXM6IGJ1aWxkQ2hvaWNlcyhjZmcuYXJjLCBjZmcuYXJjRGlzdCksXG4gICAgICB0aGVvcmVtOiAnQVJDID0gRlJBQ1RJT04gXHUwMEQ3IDJcdTAzQzByJyxcbiAgICAgIHJlcXVpcmVzOiAnbjEnLFxuICAgICAgc29sdmVkOiBmYWxzZSxcbiAgICAgIHNvbHZlQW5pbTogMCxcbiAgICAgIHVubG9ja0FuaW06IDAsXG4gICAgfTtcblxuICAgIGNvbnN0IGRpYWdyYW06IENpcmNsZVRoZW9yZW1EaWFncmFtID0ge1xuICAgICAga2luZDogJ2NpcmNsZV90aGVvcmVtJyxcbiAgICAgIGNlbnRlcixcbiAgICAgIHJhZGl1cyxcbiAgICAgIHBvaW50czogeyBBOiBzdGFydFJhZCwgQjogZW5kUmFkIH0sXG4gICAgICBzZWdtZW50czogW1xuICAgICAgICB7IGZyb206ICdPJywgdG86ICdBJywgbGFiZWw6IGByPSR7Y2ZnLnJ9YCB9LFxuICAgICAgICB7IGZyb206ICdPJywgdG86ICdCJyB9LFxuICAgICAgXSxcbiAgICAgIHNlY3RvcjogeyBzdGFydFJhZCwgZW5kUmFkLCBsYWJlbDogY2ZnLmFyYywgbm9kZUlkOiAnbjInIH0sXG4gICAgICBhbmdsZUFyY3M6IFt7IHZlcnRleDogJ08nLCBwMTogJ0EnLCBwMjogJ0InLCBsYWJlbDogYCR7Y2ZnLmRlZ31cdTAwQjBgIH1dLFxuICAgICAgZ2l2ZW5CYWRnZTogYEMgPSAke2NmZy5yICogMn1cdTAzQzBgLFxuICAgIH07XG5cbiAgICByZXR1cm4ge1xuICAgICAgaWQ6IG5leHRJZCgnY2lyY19hcmMnKSxcbiAgICAgIGNhdGVnb3J5OiAnY2lyY2xlX3RoZW9yZW1zJyxcbiAgICAgIGNhdGVnb3J5TGFiZWw6ICdBUkMgJiBTRUNUT1IgUkFUSU8nLFxuICAgICAgdGl0bGU6ICdTZWN0b3IgUmF0aW8gXHUyMTkyIEFyYyBMZW5ndGgnLFxuICAgICAgZGlhZ3JhbSxcbiAgICAgIG5vZGVzOiBbbjEsIG4yXSxcbiAgICB9O1xuICB9XG5cbiAgLy8gVmFyaWFudCAyOiBUaGFsZXMnIFNlbWljaXJjbGUgVGhlb3JlbSAoQ2hhaW5lZCEpXG4gIC8vIERpYW1ldGVyIEFCIC0+IFN0ZXAgMTogSW5zY3JpYmVkIGFuZ2xlIEMgPSA5MFx1MDBCMCwgU3RlcCAyOiBUaGlyZCBhbmdsZSBCID0gOTBcdTAwQjAgLSBhbmdsZUFcbiAgY29uc3QgYW5nbGVBID0gcGljayhbMjgsIDMyLCAzNSwgMzgsIDQyLCA1NCwgNTgsIDYyXSk7XG4gIGNvbnN0IGFuZ2xlQiA9IDkwIC0gYW5nbGVBO1xuICBjb25zdCBwQSA9IE1hdGguUEk7XG4gIGNvbnN0IHBCID0gMDtcbiAgY29uc3QgcEMgPSAtTWF0aC5QSSAqIDAuNjQ7XG5cbiAgY29uc3QgY1B0ID0ge1xuICAgIHg6IGNlbnRlci54ICsgTWF0aC5jb3MocEMpICogcmFkaXVzLFxuICAgIHk6IGNlbnRlci55ICsgTWF0aC5zaW4ocEMpICogcmFkaXVzLFxuICB9O1xuICBjb25zdCBiUHQgPSB7XG4gICAgeDogY2VudGVyLnggKyBNYXRoLmNvcyhwQikgKiByYWRpdXMsXG4gICAgeTogY2VudGVyLnkgKyBNYXRoLnNpbihwQikgKiByYWRpdXMsXG4gIH07XG5cbiAgY29uc3QgbjE6IFRhcmdldE5vZGUgPSB7XG4gICAgaWQ6ICduMScsXG4gICAgeDogY1B0LnggKyAwLjA4LFxuICAgIHk6IGNQdC55ICsgMC4yLFxuICAgIHByb21wdDogJ0FuZ2xlIGluc2NyaWJlZCBvbiBkaWFtZXRlcicsXG4gICAgYW5zd2VyOiAnOTBcdTAwQjAnLFxuICAgIGNob2ljZXM6IGJ1aWxkQ2hvaWNlcygnOTBcdTAwQjAnLCBbJzYwXHUwMEIwJywgJzEyMFx1MDBCMCcsIGAkezE4MCAtIGFuZ2xlQX1cdTAwQjBgXSksXG4gICAgdGhlb3JlbTogJ1RIQUxFUzogRElBTUVURVIgXHUyMTkyIDkwXHUwMEIwIFx1MjIyMCcsXG4gICAgc29sdmVkOiBmYWxzZSxcbiAgICBzb2x2ZUFuaW06IDAsXG4gICAgdW5sb2NrQW5pbTogMSxcbiAgfTtcblxuICBjb25zdCBuMjogVGFyZ2V0Tm9kZSA9IHtcbiAgICBpZDogJ24yJyxcbiAgICB4OiBiUHQueCAtIDAuMjQsXG4gICAgeTogYlB0LnkgLSAwLjE0LFxuICAgIHByb21wdDogJ0NvbXBsZW1lbnRhcnkgYW5nbGUgYXQgQicsXG4gICAgYW5zd2VyOiBgJHthbmdsZUJ9XHUwMEIwYCxcbiAgICBjaG9pY2VzOiBidWlsZENob2ljZXMoYCR7YW5nbGVCfVx1MDBCMGAsIFtgJHthbmdsZUF9XHUwMEIwYCwgYCR7YW5nbGVCICsgMTB9XHUwMEIwYCwgYCR7MTgwIC0gYW5nbGVBfVx1MDBCMGBdKSxcbiAgICB0aGVvcmVtOiAnUklHSFQgXHUwMzk0IEFDVVRFIFx1MjIyMCBTVU0gPSA5MFx1MDBCMCcsXG4gICAgcmVxdWlyZXM6ICduMScsXG4gICAgc29sdmVkOiBmYWxzZSxcbiAgICBzb2x2ZUFuaW06IDAsXG4gICAgdW5sb2NrQW5pbTogMCxcbiAgfTtcblxuICBjb25zdCBkaWFncmFtOiBDaXJjbGVUaGVvcmVtRGlhZ3JhbSA9IHtcbiAgICBraW5kOiAnY2lyY2xlX3RoZW9yZW0nLFxuICAgIGNlbnRlcixcbiAgICByYWRpdXMsXG4gICAgcG9pbnRzOiB7IEE6IHBBLCBCOiBwQiwgQzogcEMgfSxcbiAgICBzZWdtZW50czogW1xuICAgICAgeyBmcm9tOiAnQScsIHRvOiAnQicsIGRhc2hlZDogdHJ1ZSB9LFxuICAgICAgeyBmcm9tOiAnQScsIHRvOiAnQycgfSxcbiAgICAgIHsgZnJvbTogJ0MnLCB0bzogJ0InIH0sXG4gICAgXSxcbiAgICBhbmdsZUFyY3M6IFtcbiAgICAgIHsgdmVydGV4OiAnQScsIHAxOiAnQycsIHAyOiAnQicsIGxhYmVsOiBgJHthbmdsZUF9XHUwMEIwYCB9LFxuICAgICAgeyB2ZXJ0ZXg6ICdDJywgcDE6ICdBJywgcDI6ICdCJywgbGFiZWw6ICc5MFx1MDBCMCcsIGlzUmlnaHQ6IHRydWUsIG5vZGVJZDogJ24xJyB9LFxuICAgICAgeyB2ZXJ0ZXg6ICdCJywgcDE6ICdDJywgcDI6ICdBJywgbGFiZWw6IGAke2FuZ2xlQn1cdTAwQjBgLCBub2RlSWQ6ICduMicgfSxcbiAgICBdLFxuICAgIGdpdmVuQmFkZ2U6ICdBQiA9IERJQU1FVEVSJyxcbiAgfTtcblxuICByZXR1cm4ge1xuICAgIGlkOiBuZXh0SWQoJ2NpcmNfdGhhbGVzJyksXG4gICAgY2F0ZWdvcnk6ICdjaXJjbGVfdGhlb3JlbXMnLFxuICAgIGNhdGVnb3J5TGFiZWw6ICdDSVJDTEUgVEhFT1JFTScsXG4gICAgdGl0bGU6ICdTZW1pY2lyY2xlIFJpZ2h0LUFuZ2xlIENoYWluJyxcbiAgICBkaWFncmFtLFxuICAgIG5vZGVzOiBbbjEsIG4yXSxcbiAgfTtcbn1cblxuLy8gLS0tIDUuIENvb3JkaW5hdGUtUGxhbmUgQ2lyY2xlIEVxdWF0aW9ucyAoU3RhbmRhcmQgJiBDb21wbGV0aW5nLXRoZS1TcXVhcmUpIC0tLVxuXG5mdW5jdGlvbiBmb3JtYXRTaWduZWRUZXJtKHZhcmlhYmxlOiBzdHJpbmcsIHZhbDogbnVtYmVyKTogc3RyaW5nIHtcbiAgaWYgKHZhbCA9PT0gMCkgcmV0dXJuIGAke3ZhcmlhYmxlfVx1MDBCMmA7XG4gIHJldHVybiB2YWwgPiAwID8gYCgke3ZhcmlhYmxlfSAtICR7dmFsfSlcdTAwQjJgIDogYCgke3ZhcmlhYmxlfSArICR7TWF0aC5hYnModmFsKX0pXHUwMEIyYDtcbn1cblxuZnVuY3Rpb24gZm9ybWF0TGluZWFyVGVybSh2YXJpYWJsZTogc3RyaW5nLCBjb2VmZjogbnVtYmVyKTogc3RyaW5nIHtcbiAgaWYgKGNvZWZmID09PSAwKSByZXR1cm4gJyc7XG4gIHJldHVybiBjb2VmZiA+IDAgPyBgICsgJHtjb2VmZn0ke3ZhcmlhYmxlfWAgOiBgIC0gJHtNYXRoLmFicyhjb2VmZil9JHt2YXJpYWJsZX1gO1xufVxuXG5mdW5jdGlvbiBjcmVhdGVDb29yZENpcmNsZVB1enpsZSgpOiBQdXp6bGUge1xuICBjb25zdCBoID0gcGljayhbLTQsIC0zLCAtMiwgLTEsIDEsIDIsIDMsIDRdKTtcbiAgY29uc3QgayA9IHBpY2soWy0zLCAtMiwgLTEsIDEsIDIsIDNdKTtcbiAgY29uc3QgciA9IHBpY2soWzIsIDMsIDQsIDVdKTtcbiAgY29uc3QgZ3JpZE1heCA9IDc7XG5cbiAgLy8gNTAlIHN0YW5kYXJkIGZvcm0sIDUwJSBjb21wbGV0aW5nLXRoZS1zcXVhcmUgZm9ybSFcbiAgY29uc3QgY29tcGxldGluZ1NxdWFyZSA9IE1hdGgucmFuZG9tKCkgPCAwLjU7XG4gIGxldCBlcXVhdGlvbjogc3RyaW5nO1xuICBpZiAoIWNvbXBsZXRpbmdTcXVhcmUpIHtcbiAgICBlcXVhdGlvbiA9IGAke2Zvcm1hdFNpZ25lZFRlcm0oJ3gnLCBoKX0gKyAke2Zvcm1hdFNpZ25lZFRlcm0oJ3knLCBrKX0gPSAke3IgKiByfWA7XG4gIH0gZWxzZSB7XG4gICAgLy8gKHggLSBoKV4yICsgKHkgLSBrKV4yID0gcl4yICA9PiAgeF4yIC0gMmh4ICsgeV4yIC0gMmt5ID0gcl4yIC0gaF4yIC0ga14yXG4gICAgY29uc3QgcmhzID0gciAqIHIgLSBoICogaCAtIGsgKiBrO1xuICAgIGVxdWF0aW9uID0gYHhcdTAwQjIke2Zvcm1hdExpbmVhclRlcm0oJ3gnLCAtMiAqIGgpfSArIHlcdTAwQjIke2Zvcm1hdExpbmVhclRlcm0oJ3knLCAtMiAqIGspfSA9ICR7cmhzfWA7XG4gIH1cblxuICAvLyBOb3JtYWxpemVkIHBvc2l0aW9ucyBvbiB0aGUgY29vcmRpbmF0ZSBwbG90ICh3aGljaCBzaXRzIGluIFstMC43MiwgMC43Ml0geCBbLTAuNTQsIDAuNzZdKVxuICBjb25zdCBwbG90Q2VudGVyWCA9IDA7XG4gIGNvbnN0IHBsb3RDZW50ZXJZID0gMC4xMjtcbiAgY29uc3QgcGxvdEhhbGZTaXplID0gMC42NDtcbiAgY29uc3QgdG9Ob3JtWCA9IChneDogbnVtYmVyKSA9PiBwbG90Q2VudGVyWCArIChneCAvIGdyaWRNYXgpICogcGxvdEhhbGZTaXplO1xuICBjb25zdCB0b05vcm1ZID0gKGd5OiBudW1iZXIpID0+IHBsb3RDZW50ZXJZIC0gKGd5IC8gZ3JpZE1heCkgKiBwbG90SGFsZlNpemU7XG5cbiAgY29uc3QgY3ggPSB0b05vcm1YKGgpO1xuICBjb25zdCBjeSA9IHRvTm9ybVkoayk7XG4gIGNvbnN0IGRpclggPSBoID4gMiA/IC0xIDogMTtcbiAgY29uc3QgZGlyWSA9IGsgPiAxID8gLTEgOiAxO1xuICBjb25zdCByeCA9IHRvTm9ybVgoaCArIGRpclggKiBNYXRoLm1heChyICogMC43OCwgMi4zKSk7XG4gIGNvbnN0IHJ5ID0gdG9Ob3JtWShrICsgZGlyWSAqIE1hdGgubWF4KHIgKiAwLjU1LCAxLjgpKTtcblxuICBjb25zdCBjZW50ZXJTdHIgPSBgKCR7aH0sICR7a30pYDtcbiAgY29uc3QgY2VudGVyRGlzdHJhY3RvcnMgPSBbXG4gICAgYCgkey1ofSwgJHsta30pYCxcbiAgICBgKCR7aH0sICR7LWt9KWAsXG4gICAgYCgkey1ofSwgJHtrfSlgLFxuICAgIGAoJHtrfSwgJHtofSlgLFxuICBdO1xuXG4gIGNvbnN0IG4xOiBUYXJnZXROb2RlID0ge1xuICAgIGlkOiAnbjEnLFxuICAgIHg6IGN4LFxuICAgIHk6IGN5LFxuICAgIHByb21wdDogY29tcGxldGluZ1NxdWFyZSA/ICdDZW50ZXIgKGhhbGYgJiBmbGlwIHNpZ25zKScgOiAnQ2lyY2xlIGNlbnRlciAoaCwgayknLFxuICAgIGFuc3dlcjogY2VudGVyU3RyLFxuICAgIGNob2ljZXM6IGJ1aWxkQ2hvaWNlcyhjZW50ZXJTdHIsIGNlbnRlckRpc3RyYWN0b3JzKSxcbiAgICB0aGVvcmVtOiBjb21wbGV0aW5nU3F1YXJlID8gJ0NPTVBMRVRFIFNRVUFSRTogKC1ELzIsIC1FLzIpJyA6ICdTVEFOREFSRCBGT1JNIENFTlRFUiAoaCwgayknLFxuICAgIHNvbHZlZDogZmFsc2UsXG4gICAgc29sdmVBbmltOiAwLFxuICAgIHVubG9ja0FuaW06IDEsXG4gIH07XG5cbiAgY29uc3QgbjI6IFRhcmdldE5vZGUgPSB7XG4gICAgaWQ6ICduMicsXG4gICAgeDogcngsXG4gICAgeTogcnksXG4gICAgcHJvbXB0OiAnQ2lyY2xlIHJhZGl1cyByJyxcbiAgICBhbnN3ZXI6IGAke3J9YCxcbiAgICBjaG9pY2VzOiBidWlsZENob2ljZXMoYCR7cn1gLCBbYCR7ciAqIHJ9YCwgYCR7ciArIDF9YCwgYCR7TWF0aC5tYXgoMSwgciAtIDEpfWAsIGAke3IgKiAyfWBdKSxcbiAgICB0aGVvcmVtOiBjb21wbGV0aW5nU3F1YXJlID8gJ3IgPSBcdTIyMUEoUkhTICsgaFx1MDBCMiArIGtcdTAwQjIpJyA6ICdSQURJVVMgciA9IFx1MjIxQShyXHUwMEIyKScsXG4gICAgcmVxdWlyZXM6ICduMScsXG4gICAgc29sdmVkOiBmYWxzZSxcbiAgICBzb2x2ZUFuaW06IDAsXG4gICAgdW5sb2NrQW5pbTogMCxcbiAgfTtcblxuICBjb25zdCBkaWFncmFtOiBDb29yZENpcmNsZURpYWdyYW0gPSB7XG4gICAga2luZDogJ2Nvb3JkX2NpcmNsZScsXG4gICAgaCxcbiAgICBrLFxuICAgIHIsXG4gICAgZ3JpZE1heCxcbiAgICBlcXVhdGlvbixcbiAgICBjZW50ZXJOb2RlSWQ6ICduMScsXG4gICAgcmFkaXVzTm9kZUlkOiAnbjInLFxuICB9O1xuXG4gIHJldHVybiB7XG4gICAgaWQ6IG5leHRJZCgnY29vcmQnKSxcbiAgICBjYXRlZ29yeTogJ2Nvb3JkX2NpcmNsZScsXG4gICAgY2F0ZWdvcnlMYWJlbDogJ0NPT1JESU5BVEUgQ0lSQ0xFJyxcbiAgICB0aXRsZTogY29tcGxldGluZ1NxdWFyZSA/ICdDb21wbGV0ZS10aGUtU3F1YXJlIFNpZ2h0JyA6ICdDaXJjbGUgRXF1YXRpb24gU2lnaHQnLFxuICAgIGRpYWdyYW0sXG4gICAgbm9kZXM6IFtuMSwgbjJdLFxuICB9O1xufVxuXG4vLyAtLS0gQmFsYW5jZWQgRGVjayBHZW5lcmF0b3IgKGN5Y2xlcyB0aHJvdWdoIGFsbCA1IGNhdGVnb3JpZXMgd2l0aG91dCBpbW1lZGlhdGUgcmVwZWF0cykgLS0tXG5cbmNvbnN0IEFMTF9DQVRFR09SSUVTOiBQdXp6bGVDYXRlZ29yeVtdID0gW1xuICAnc3BlY2lhbF9yaWdodCcsXG4gICdweXRoYWdvcmVhbicsXG4gICdwYXJhbGxlbF9saW5lcycsXG4gICdjaXJjbGVfdGhlb3JlbXMnLFxuICAnY29vcmRfY2lyY2xlJyxcbl07XG5cbmV4cG9ydCBjbGFzcyBQdXp6bGVEZWNrIHtcbiAgcHJpdmF0ZSBxdWV1ZTogUHV6emxlQ2F0ZWdvcnlbXSA9IFtdO1xuICBwcml2YXRlIGxhc3RDYXRlZ29yeTogUHV6emxlQ2F0ZWdvcnkgfCBudWxsID0gbnVsbDtcblxuICBwdWJsaWMgcmVzZXQoKTogdm9pZCB7XG4gICAgdGhpcy5xdWV1ZSA9IFtdO1xuICAgIHRoaXMubGFzdENhdGVnb3J5ID0gbnVsbDtcbiAgfVxuXG4gIHB1YmxpYyBuZXh0KCk6IFB1enpsZSB7XG4gICAgaWYgKHRoaXMucXVldWUubGVuZ3RoID09PSAwKSB7XG4gICAgICBsZXQgYmF0Y2ggPSBzaHVmZmxlKFsuLi5BTExfQ0FURUdPUklFU10pO1xuICAgICAgaWYgKHRoaXMubGFzdENhdGVnb3J5ICYmIGJhdGNoWzBdID09PSB0aGlzLmxhc3RDYXRlZ29yeSkge1xuICAgICAgICBbYmF0Y2hbMF0sIGJhdGNoW2JhdGNoLmxlbmd0aCAtIDFdXSA9IFtiYXRjaFtiYXRjaC5sZW5ndGggLSAxXSwgYmF0Y2hbMF1dO1xuICAgICAgfVxuICAgICAgdGhpcy5xdWV1ZSA9IGJhdGNoO1xuICAgIH1cbiAgICBjb25zdCBjYXQgPSB0aGlzLnF1ZXVlLnNoaWZ0KCkhO1xuICAgIHRoaXMubGFzdENhdGVnb3J5ID0gY2F0O1xuXG4gICAgc3dpdGNoIChjYXQpIHtcbiAgICAgIGNhc2UgJ3NwZWNpYWxfcmlnaHQnOlxuICAgICAgICByZXR1cm4gY3JlYXRlU3BlY2lhbFJpZ2h0UHV6emxlKCk7XG4gICAgICBjYXNlICdweXRoYWdvcmVhbic6XG4gICAgICAgIHJldHVybiBjcmVhdGVQeXRoYWdvcmVhblB1enpsZSgpO1xuICAgICAgY2FzZSAncGFyYWxsZWxfbGluZXMnOlxuICAgICAgICByZXR1cm4gY3JlYXRlUGFyYWxsZWxMaW5lc1B1enpsZSgpO1xuICAgICAgY2FzZSAnY2lyY2xlX3RoZW9yZW1zJzpcbiAgICAgICAgcmV0dXJuIGNyZWF0ZUNpcmNsZVRoZW9yZW1QdXp6bGUoKTtcbiAgICAgIGNhc2UgJ2Nvb3JkX2NpcmNsZSc6XG4gICAgICAgIHJldHVybiBjcmVhdGVDb29yZENpcmNsZVB1enpsZSgpO1xuICAgIH1cbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHtcbiAgQ2hhaW5CZWFtLFxuICBDaXJjbGVUaGVvcmVtRGlhZ3JhbSxcbiAgQ29vcmRDaXJjbGVEaWFncmFtLFxuICBGbG9hdGluZ1RleHQsXG4gIFBhcmFsbGVsTGluZXNEaWFncmFtLFxuICBQYXJ0aWNsZSxcbiAgUG9pbnQyRCxcbiAgUHV6emxlLFxuICBSaWdodFRyaWFuZ2xlRGlhZ3JhbSxcbiAgVGFyZ2V0Tm9kZSxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgU3RhZ2VSZWN0IHtcbiAgY3g6IG51bWJlcjtcbiAgY3k6IG51bWJlcjtcbiAgc2NhbGU6IG51bWJlcjtcbiAgd2lkdGg6IG51bWJlcjtcbiAgaGVpZ2h0OiBudW1iZXI7XG59XG5cbmV4cG9ydCBjbGFzcyBCbHVlcHJpbnRSZW5kZXJlciB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSB3aWR0aCA9IDEyODA7XG4gIHByaXZhdGUgaGVpZ2h0ID0gNzIwO1xuICBwcml2YXRlIGRwciA9IDE7XG4gIHByaXZhdGUgc3RhZ2U6IFN0YWdlUmVjdCA9IHsgY3g6IDY0MCwgY3k6IDM0MCwgc2NhbGU6IDIyMCwgd2lkdGg6IDEyODAsIGhlaWdodDogNzIwIH07XG5cbiAgcHVibGljIHRpbWUgPSAwO1xuICBwdWJsaWMgc2hha2VUaW1lID0gMDtcbiAgcHVibGljIHJlZEZsYXNoID0gMDtcbiAgcHVibGljIGN5YW5GbGFzaCA9IDA7XG4gIHB1YmxpYyBwdXp6bGVFbnRlckFuaW0gPSAxO1xuXG4gIHB1YmxpYyBwYXJ0aWNsZXM6IFBhcnRpY2xlW10gPSBbXTtcbiAgcHVibGljIGJlYW1zOiBDaGFpbkJlYW1bXSA9IFtdO1xuICBwdWJsaWMgZmxvYXRlcnM6IEZsb2F0aW5nVGV4dFtdID0gW107XG5cbiAgY29uc3RydWN0b3IoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgIGlmICghY3R4KSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ0NvdWxkIG5vdCBpbml0aWFsaXplIDJEIGNhbnZhcyBjb250ZXh0Jyk7XG4gICAgfVxuICAgIHRoaXMuY3R4ID0gY3R4O1xuICAgIHRoaXMucmVzaXplKCk7XG4gIH1cblxuICBwdWJsaWMgcmVzaXplKCk6IHZvaWQge1xuICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICB0aGlzLndpZHRoID0gTWF0aC5tYXgoMzIwLCBNYXRoLmZsb29yKHJlY3Qud2lkdGggfHwgd2luZG93LmlubmVyV2lkdGgpKTtcbiAgICB0aGlzLmhlaWdodCA9IE1hdGgubWF4KDI0MCwgTWF0aC5mbG9vcihyZWN0LmhlaWdodCB8fCB3aW5kb3cuaW5uZXJIZWlnaHQpKTtcbiAgICB0aGlzLmRwciA9IE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpO1xuXG4gICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLmZsb29yKHRoaXMud2lkdGggKiB0aGlzLmRwcik7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5mbG9vcih0aGlzLmhlaWdodCAqIHRoaXMuZHByKTtcblxuICAgIC8vIFJlc2VydmUgdG9wIHNwYWNlIGZvciBIVUQgKyBzcHJpbnQgYmFyLCBib3R0b20gc3BhY2UgZm9yIGFuc3dlciBkb2NrXG4gICAgY29uc3QgaXNTaG9ydExhbmRzY2FwZSA9IHRoaXMuaGVpZ2h0IDwgNDYwO1xuICAgIGNvbnN0IHRvcFJlc2VydmUgPSBpc1Nob3J0TGFuZHNjYXBlID8gNzIgOiAxMDg7XG4gICAgY29uc3QgYm90dG9tUmVzZXJ2ZSA9IGlzU2hvcnRMYW5kc2NhcGUgPyAxMDQgOiAxNTg7XG4gICAgY29uc3QgYXZhaWxIID0gTWF0aC5tYXgoMTQwLCB0aGlzLmhlaWdodCAtIHRvcFJlc2VydmUgLSBib3R0b21SZXNlcnZlKTtcbiAgICBjb25zdCBhdmFpbFcgPSBNYXRoLm1heCgyNjAsIHRoaXMud2lkdGggLSA0OCk7XG5cbiAgICBjb25zdCBzY2FsZSA9IE1hdGgubWluKGF2YWlsVyAqIDAuNDgsIGF2YWlsSCAqIDAuNDgsIDI1NSk7XG4gICAgY29uc3QgY3kgPSB0b3BSZXNlcnZlICsgYXZhaWxIICogMC41O1xuICAgIGNvbnN0IGN4ID0gdGhpcy53aWR0aCAqIDAuNTtcblxuICAgIHRoaXMuc3RhZ2UgPSB7IGN4LCBjeSwgc2NhbGUsIHdpZHRoOiB0aGlzLndpZHRoLCBoZWlnaHQ6IHRoaXMuaGVpZ2h0IH07XG4gIH1cblxuICBwdWJsaWMgZ2V0U3RhZ2UoKTogU3RhZ2VSZWN0IHtcbiAgICByZXR1cm4gdGhpcy5zdGFnZTtcbiAgfVxuXG4gIHB1YmxpYyBub3JtVG9TY3JlZW4ocDogUG9pbnQyRCk6IFBvaW50MkQge1xuICAgIHJldHVybiB7XG4gICAgICB4OiB0aGlzLnN0YWdlLmN4ICsgcC54ICogdGhpcy5zdGFnZS5zY2FsZSxcbiAgICAgIHk6IHRoaXMuc3RhZ2UuY3kgKyBwLnkgKiB0aGlzLnN0YWdlLnNjYWxlLFxuICAgIH07XG4gIH1cblxuICBwdWJsaWMgc3Bhd25Tb2x2ZUJ1cnN0KG5vcm1Qb3M6IFBvaW50MkQsIGNvbG9yID0gJyMwMEYwRkYnLCBjb3VudCA9IDI0KTogdm9pZCB7XG4gICAgY29uc3QgcHQgPSB0aGlzLm5vcm1Ub1NjcmVlbihub3JtUG9zKTtcbiAgICBjb25zdCBwYWxldHRlID0gW2NvbG9yLCAnI0ZGRkZGRicsICcjNUNFMUZGJywgJyMwMEI4RDQnXTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZ2xlID0gKE1hdGguUEkgKiAyICogaSkgLyBjb3VudCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuNDU7XG4gICAgICBjb25zdCBzcGVlZCA9IDc1ICsgTWF0aC5yYW5kb20oKSAqIDIxMDtcbiAgICAgIGNvbnN0IHNoYXBlczogQXJyYXk8J2RpYW1vbmQnIHwgJ3NxdWFyZScgfCAnbGluZSc+ID0gWydkaWFtb25kJywgJ3NxdWFyZScsICdsaW5lJ107XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgeDogcHQueCxcbiAgICAgICAgeTogcHQueSxcbiAgICAgICAgdng6IE1hdGguY29zKGFuZ2xlKSAqIHNwZWVkLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nbGUpICogc3BlZWQsXG4gICAgICAgIHNpemU6IDMgKyBNYXRoLnJhbmRvbSgpICogNSxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMC40MiArIE1hdGgucmFuZG9tKCkgKiAwLjM1LFxuICAgICAgICBjb2xvcjogcGFsZXR0ZVtpICUgcGFsZXR0ZS5sZW5ndGhdLFxuICAgICAgICBzaGFwZTogc2hhcGVzW2kgJSBzaGFwZXMubGVuZ3RoXSxcbiAgICAgICAgcm90YXRpb246IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMixcbiAgICAgICAgdlJvdDogKE1hdGgucmFuZG9tKCkgLSAwLjUpICogOCxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzcGF3bkRpYWdyYW1TaG93ZXIoKTogdm9pZCB7XG4gICAgY29uc3QgeyBjeCwgY3ksIHNjYWxlIH0gPSB0aGlzLnN0YWdlO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMzY7IGkrKykge1xuICAgICAgY29uc3QgcnggPSBjeCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIHNjYWxlICogMS41O1xuICAgICAgY29uc3QgcnkgPSBjeSArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIHNjYWxlICogMS4xO1xuICAgICAgY29uc3QgYW5nbGUgPSBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDI7XG4gICAgICBjb25zdCBzcGVlZCA9IDQwICsgTWF0aC5yYW5kb20oKSAqIDE0MDtcbiAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICB4OiByeCxcbiAgICAgICAgeTogcnksXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmdsZSkgKiBzcGVlZCxcbiAgICAgICAgdnk6IE1hdGguc2luKGFuZ2xlKSAqIHNwZWVkIC0gMzUsXG4gICAgICAgIHNpemU6IDMgKyBNYXRoLnJhbmRvbSgpICogNC41LFxuICAgICAgICBsaWZlOiAwLFxuICAgICAgICBtYXhMaWZlOiAwLjUgKyBNYXRoLnJhbmRvbSgpICogMC40LFxuICAgICAgICBjb2xvcjogaSAlIDMgPT09IDAgPyAnI0ZGRkZGRicgOiAnIzAwRjBGRicsXG4gICAgICAgIHNoYXBlOiBpICUgMiA9PT0gMCA/ICdkaWFtb25kJyA6ICdsaW5lJyxcbiAgICAgICAgcm90YXRpb246IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJLFxuICAgICAgICB2Um90OiAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiA2LFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNwYXduQ2hhaW5CZWFtKGZyb21Ob3JtOiBQb2ludDJELCB0b05vcm06IFBvaW50MkQpOiB2b2lkIHtcbiAgICBjb25zdCBhID0gdGhpcy5ub3JtVG9TY3JlZW4oZnJvbU5vcm0pO1xuICAgIGNvbnN0IGIgPSB0aGlzLm5vcm1Ub1NjcmVlbih0b05vcm0pO1xuICAgIHRoaXMuYmVhbXMucHVzaCh7XG4gICAgICBmcm9tWDogYS54LFxuICAgICAgZnJvbVk6IGEueSxcbiAgICAgIHRvWDogYi54LFxuICAgICAgdG9ZOiBiLnksXG4gICAgICBwcm9ncmVzczogMCxcbiAgICAgIGR1cmF0aW9uOiAwLjM0LFxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHNwYXduRmxvYXRpbmdUZXh0KG5vcm1Qb3M6IFBvaW50MkQsIHRleHQ6IHN0cmluZywgc3VidGV4dD86IHN0cmluZywgY29sb3IgPSAnIzAwRjBGRicpOiB2b2lkIHtcbiAgICBjb25zdCBwdCA9IHRoaXMubm9ybVRvU2NyZWVuKG5vcm1Qb3MpO1xuICAgIHRoaXMuZmxvYXRlcnMucHVzaCh7XG4gICAgICB4OiBwdC54LFxuICAgICAgeTogcHQueSAtIDM0LFxuICAgICAgdGV4dCxcbiAgICAgIHN1YnRleHQsXG4gICAgICBjb2xvcixcbiAgICAgIGxpZmU6IDAsXG4gICAgICBtYXhMaWZlOiAwLjg1LFxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHRyaWdnZXJXcm9uZ0ZlZWRiYWNrKCk6IHZvaWQge1xuICAgIHRoaXMuc2hha2VUaW1lID0gMC4yNDtcbiAgICB0aGlzLnJlZEZsYXNoID0gMC40NTtcbiAgfVxuXG4gIHB1YmxpYyB0cmlnZ2VyQ29ycmVjdEZlZWRiYWNrKCk6IHZvaWQge1xuICAgIHRoaXMuY3lhbkZsYXNoID0gMC4yMjtcbiAgfVxuXG4gIHB1YmxpYyBjbGVhckVmZmVjdHMoKTogdm9pZCB7XG4gICAgdGhpcy5wYXJ0aWNsZXMgPSBbXTtcbiAgICB0aGlzLmJlYW1zID0gW107XG4gICAgdGhpcy5mbG9hdGVycyA9IFtdO1xuICAgIHRoaXMuc2hha2VUaW1lID0gMDtcbiAgICB0aGlzLnJlZEZsYXNoID0gMDtcbiAgICB0aGlzLmN5YW5GbGFzaCA9IDA7XG4gIH1cblxuICBwdWJsaWMgc3RlcChkdDogbnVtYmVyLCBwdXp6bGU6IFB1enpsZSB8IG51bGwpOiB2b2lkIHtcbiAgICB0aGlzLnRpbWUgKz0gZHQ7XG4gICAgaWYgKHRoaXMuc2hha2VUaW1lID4gMCkgdGhpcy5zaGFrZVRpbWUgPSBNYXRoLm1heCgwLCB0aGlzLnNoYWtlVGltZSAtIGR0KTtcbiAgICBpZiAodGhpcy5yZWRGbGFzaCA+IDApIHRoaXMucmVkRmxhc2ggPSBNYXRoLm1heCgwLCB0aGlzLnJlZEZsYXNoIC0gZHQgKiAxLjgpO1xuICAgIGlmICh0aGlzLmN5YW5GbGFzaCA+IDApIHRoaXMuY3lhbkZsYXNoID0gTWF0aC5tYXgoMCwgdGhpcy5jeWFuRmxhc2ggLSBkdCAqIDEuNCk7XG4gICAgaWYgKHRoaXMucHV6emxlRW50ZXJBbmltIDwgMSkge1xuICAgICAgdGhpcy5wdXp6bGVFbnRlckFuaW0gPSBNYXRoLm1pbigxLCB0aGlzLnB1enpsZUVudGVyQW5pbSArIGR0ICogNC41KTtcbiAgICB9XG5cbiAgICBpZiAocHV6emxlKSB7XG4gICAgICBmb3IgKGNvbnN0IG5vZGUgb2YgcHV6emxlLm5vZGVzKSB7XG4gICAgICAgIGlmIChub2RlLnNvbHZlZCAmJiBub2RlLnNvbHZlQW5pbSA8IDEpIHtcbiAgICAgICAgICBub2RlLnNvbHZlQW5pbSA9IE1hdGgubWluKDEsIG5vZGUuc29sdmVBbmltICsgZHQgKiA0LjIpO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IHVubG9ja2VkID0gIW5vZGUucmVxdWlyZXMgfHwgcHV6emxlLm5vZGVzLmZpbmQoKG4pID0+IG4uaWQgPT09IG5vZGUucmVxdWlyZXMpPy5zb2x2ZWQ7XG4gICAgICAgIGlmICh1bmxvY2tlZCAmJiBub2RlLnVubG9ja0FuaW0gPCAxKSB7XG4gICAgICAgICAgbm9kZS51bmxvY2tBbmltID0gTWF0aC5taW4oMSwgbm9kZS51bmxvY2tBbmltICsgZHQgKiAzLjgpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIHBhcnRpY2xlc1xuICAgIGZvciAobGV0IGkgPSB0aGlzLnBhcnRpY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcCA9IHRoaXMucGFydGljbGVzW2ldO1xuICAgICAgcC5saWZlICs9IGR0O1xuICAgICAgaWYgKHAubGlmZSA+PSBwLm1heExpZmUpIHtcbiAgICAgICAgdGhpcy5wYXJ0aWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIHAueCArPSBwLnZ4ICogZHQ7XG4gICAgICBwLnkgKz0gcC52eSAqIGR0O1xuICAgICAgcC52eCAqPSBNYXRoLnBvdygwLjA4LCBkdCk7XG4gICAgICBwLnZ5ICo9IE1hdGgucG93KDAuMDgsIGR0KTtcbiAgICAgIHAucm90YXRpb24gKz0gcC52Um90ICogZHQ7XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIGNoYWluIGJlYW1zXG4gICAgZm9yIChsZXQgaSA9IHRoaXMuYmVhbXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IGIgPSB0aGlzLmJlYW1zW2ldO1xuICAgICAgYi5wcm9ncmVzcyArPSBkdCAvIGIuZHVyYXRpb247XG4gICAgICBpZiAoYi5wcm9ncmVzcyA+PSAxKSB7XG4gICAgICAgIHRoaXMuYmVhbXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBmbG9hdGluZyB0ZXh0c1xuICAgIGZvciAobGV0IGkgPSB0aGlzLmZsb2F0ZXJzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBmID0gdGhpcy5mbG9hdGVyc1tpXTtcbiAgICAgIGYubGlmZSArPSBkdDtcbiAgICAgIGYueSAtPSAzOCAqIGR0O1xuICAgICAgaWYgKGYubGlmZSA+PSBmLm1heExpZmUpIHtcbiAgICAgICAgdGhpcy5mbG9hdGVycy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGhpdFRlc3ROb2RlKGNsaWVudFg6IG51bWJlciwgY2xpZW50WTogbnVtYmVyLCBwdXp6bGU6IFB1enpsZSB8IG51bGwpOiBUYXJnZXROb2RlIHwgbnVsbCB7XG4gICAgaWYgKCFwdXp6bGUpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCB4ID0gY2xpZW50WCAtIHJlY3QubGVmdDtcbiAgICBjb25zdCB5ID0gY2xpZW50WSAtIHJlY3QudG9wO1xuXG4gICAgbGV0IGJlc3Q6IFRhcmdldE5vZGUgfCBudWxsID0gbnVsbDtcbiAgICBsZXQgYmVzdERpc3QgPSA0MjtcblxuICAgIGZvciAoY29uc3Qgbm9kZSBvZiBwdXp6bGUubm9kZXMpIHtcbiAgICAgIGlmIChub2RlLnNvbHZlZCkgY29udGludWU7XG4gICAgICBjb25zdCB1bmxvY2tlZCA9ICFub2RlLnJlcXVpcmVzIHx8IHB1enpsZS5ub2Rlcy5maW5kKChuKSA9PiBuLmlkID09PSBub2RlLnJlcXVpcmVzKT8uc29sdmVkO1xuICAgICAgaWYgKCF1bmxvY2tlZCkgY29udGludWU7XG4gICAgICBjb25zdCBwdCA9IHRoaXMubm9ybVRvU2NyZWVuKG5vZGUpO1xuICAgICAgY29uc3QgZCA9IE1hdGguaHlwb3QoeCAtIHB0LngsIHkgLSBwdC55KTtcbiAgICAgIGlmIChkIDwgYmVzdERpc3QpIHtcbiAgICAgICAgYmVzdERpc3QgPSBkO1xuICAgICAgICBiZXN0ID0gbm9kZTtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIGJlc3Q7XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyKHB1enpsZTogUHV6emxlIHwgbnVsbCwgYWN0aXZlTm9kZUlkOiBzdHJpbmcgfCBudWxsLCBpc1RpdGxlT3JPdmVyOiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc2NhbGUodGhpcy5kcHIsIHRoaXMuZHByKTtcblxuICAgIHRoaXMuZHJhd0JsdWVwcmludEJhY2tkcm9wKGN0eCk7XG5cbiAgICBpZiAoaXNUaXRsZU9yT3ZlciB8fCAhcHV6emxlKSB7XG4gICAgICB0aGlzLmRyYXdBbWJpZW50VGl0bGVHZW9tZXRyeShjdHgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBBcHBseSBzdWJ0bGUgc2hha2Ugb24gZXJyb3JcbiAgICBjdHguc2F2ZSgpO1xuICAgIGlmICh0aGlzLnNoYWtlVGltZSA+IDApIHtcbiAgICAgIGNvbnN0IG1hZyA9ICh0aGlzLnNoYWtlVGltZSAvIDAuMjQpICogNztcbiAgICAgIGN0eC50cmFuc2xhdGUoKE1hdGgucmFuZG9tKCkgLSAwLjUpICogbWFnICogMiwgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogbWFnICogMik7XG4gICAgfVxuXG4gICAgLy8gU3VidGxlIGVudGVyIHNsaWRlL3NjYWxlXG4gICAgY29uc3QgZWFzZSA9IDEgLSBNYXRoLnBvdygxIC0gdGhpcy5wdXp6bGVFbnRlckFuaW0sIDMpO1xuICAgIGNvbnN0IGVudGVyU2NhbGUgPSAwLjk0ICsgMC4wNiAqIGVhc2U7XG4gICAgY3R4LnRyYW5zbGF0ZSh0aGlzLnN0YWdlLmN4LCB0aGlzLnN0YWdlLmN5KTtcbiAgICBjdHguc2NhbGUoZW50ZXJTY2FsZSwgZW50ZXJTY2FsZSk7XG4gICAgY3R4LnRyYW5zbGF0ZSgtdGhpcy5zdGFnZS5jeCwgLXRoaXMuc3RhZ2UuY3kpO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuMjUgKyAwLjc1ICogZWFzZTtcblxuICAgIC8vIERyYXcgc3VidGxlIGJsdWVwcmludCBmcmFtZSBwbGF0ZSBhcm91bmQgdGhlIGRpYWdyYW1cbiAgICB0aGlzLmRyYXdEaWFncmFtRnJhbWUoY3R4LCBwdXp6bGUpO1xuXG4gICAgLy8gRHJhdyBkaWFncmFtIGJ5IGtpbmRcbiAgICBzd2l0Y2ggKHB1enpsZS5kaWFncmFtLmtpbmQpIHtcbiAgICAgIGNhc2UgJ3JpZ2h0X3RyaWFuZ2xlJzpcbiAgICAgICAgdGhpcy5kcmF3UmlnaHRUcmlhbmdsZShjdHgsIHB1enpsZS5kaWFncmFtLCBwdXp6bGUubm9kZXMpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ3BhcmFsbGVsX2xpbmVzJzpcbiAgICAgICAgdGhpcy5kcmF3UGFyYWxsZWxMaW5lcyhjdHgsIHB1enpsZS5kaWFncmFtLCBwdXp6bGUubm9kZXMpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2NpcmNsZV90aGVvcmVtJzpcbiAgICAgICAgdGhpcy5kcmF3Q2lyY2xlVGhlb3JlbShjdHgsIHB1enpsZS5kaWFncmFtLCBwdXp6bGUubm9kZXMpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2Nvb3JkX2NpcmNsZSc6XG4gICAgICAgIHRoaXMuZHJhd0Nvb3JkQ2lyY2xlKGN0eCwgcHV6emxlLmRpYWdyYW0sIHB1enpsZS5ub2Rlcyk7XG4gICAgICAgIGJyZWFrO1xuICAgIH1cblxuICAgIC8vIERyYXcgY2hhaW4gYmVhbXNcbiAgICB0aGlzLmRyYXdDaGFpbkJlYW1zKGN0eCk7XG5cbiAgICAvLyBEcmF3IGludGVyYWN0aXZlIHRhcmdldCBub2Rlc1xuICAgIHRoaXMuZHJhd1RhcmdldE5vZGVzKGN0eCwgcHV6emxlLm5vZGVzLCBhY3RpdmVOb2RlSWQpO1xuXG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIERyYXcgZGlnaXRhbCBwYXJ0aWNsZXMgJiBmbG9hdGluZyBzY29yZSBjYWxsb3V0c1xuICAgIHRoaXMuZHJhd1BhcnRpY2xlcyhjdHgpO1xuICAgIHRoaXMuZHJhd0Zsb2F0ZXJzKGN0eCk7XG5cbiAgICAvLyBTdWJ0bGUgZWRnZSBmZWVkYmFjayB2aWduZXR0ZVxuICAgIGlmICh0aGlzLnJlZEZsYXNoID4gMCkge1xuICAgICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChcbiAgICAgICAgdGhpcy53aWR0aCAqIDAuNSxcbiAgICAgICAgdGhpcy5oZWlnaHQgKiAwLjUsXG4gICAgICAgIHRoaXMuc3RhZ2Uuc2NhbGUgKiAwLjQsXG4gICAgICAgIHRoaXMud2lkdGggKiAwLjUsXG4gICAgICAgIHRoaXMuaGVpZ2h0ICogMC41LFxuICAgICAgICBNYXRoLm1heCh0aGlzLndpZHRoLCB0aGlzLmhlaWdodCkgKiAwLjcyLFxuICAgICAgKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI1NSwgNTYsIDk2LCAwKScpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgYHJnYmEoMjU1LCA1NiwgOTYsICR7dGhpcy5yZWRGbGFzaCAqIDAuNTV9KWApO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgMCwgdGhpcy53aWR0aCwgdGhpcy5oZWlnaHQpO1xuICAgIH1cbiAgICBpZiAodGhpcy5jeWFuRmxhc2ggPiAwKSB7XG4gICAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KFxuICAgICAgICB0aGlzLndpZHRoICogMC41LFxuICAgICAgICB0aGlzLmhlaWdodCAqIDAuNSxcbiAgICAgICAgdGhpcy5zdGFnZS5zY2FsZSAqIDAuMzUsXG4gICAgICAgIHRoaXMud2lkdGggKiAwLjUsXG4gICAgICAgIHRoaXMuaGVpZ2h0ICogMC41LFxuICAgICAgICBNYXRoLm1heCh0aGlzLndpZHRoLCB0aGlzLmhlaWdodCkgKiAwLjcyLFxuICAgICAgKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsIGByZ2JhKDAsIDI0MCwgMjU1LCAke3RoaXMuY3lhbkZsYXNoICogMC4yNX0pYCk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSgwLCAyNDAsIDI1NSwgMCknKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgICAgY3R4LmZpbGxSZWN0KDAsIDAsIHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Qmx1ZXByaW50QmFja2Ryb3AoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQpOiB2b2lkIHtcbiAgICAvLyBEZWVwIG9ic2lkaWFuIHJhZGlhbCBncmFkaWVudFxuICAgIGNvbnN0IGJnID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KFxuICAgICAgdGhpcy5zdGFnZS5jeCxcbiAgICAgIHRoaXMuc3RhZ2UuY3ksXG4gICAgICAzMCxcbiAgICAgIHRoaXMuc3RhZ2UuY3gsXG4gICAgICB0aGlzLnN0YWdlLmN5LFxuICAgICAgTWF0aC5tYXgodGhpcy53aWR0aCwgdGhpcy5oZWlnaHQpICogMC44MixcbiAgICApO1xuICAgIGJnLmFkZENvbG9yU3RvcCgwLCAnIzBEMTcyOScpO1xuICAgIGJnLmFkZENvbG9yU3RvcCgwLjU1LCAnIzA5MTAxQycpO1xuICAgIGJnLmFkZENvbG9yU3RvcCgxLCAnIzA1MDgwRicpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBiZztcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdGhpcy53aWR0aCwgdGhpcy5oZWlnaHQpO1xuXG4gICAgLy8gRmluZSBibHVlcHJpbnQgbWlub3IgZ3JpZCAoMzJweClcbiAgICBjb25zdCBtaW5vciA9IDMyO1xuICAgIGNvbnN0IG1ham9yID0gMTI4O1xuICAgIGNvbnN0IG9mZnNldFggPSB0aGlzLnN0YWdlLmN4ICUgbWlub3I7XG4gICAgY29uc3Qgb2Zmc2V0WSA9IHRoaXMuc3RhZ2UuY3kgJSBtaW5vcjtcblxuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgwLCAyNDAsIDI1NSwgMC4wNDUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICBmb3IgKGxldCB4ID0gb2Zmc2V0WDsgeCA8IHRoaXMud2lkdGg7IHggKz0gbWlub3IpIHtcbiAgICAgIGN0eC5tb3ZlVG8oeCArIDAuNSwgMCk7XG4gICAgICBjdHgubGluZVRvKHggKyAwLjUsIHRoaXMuaGVpZ2h0KTtcbiAgICB9XG4gICAgZm9yIChsZXQgeSA9IG9mZnNldFk7IHkgPCB0aGlzLmhlaWdodDsgeSArPSBtaW5vcikge1xuICAgICAgY3R4Lm1vdmVUbygwLCB5ICsgMC41KTtcbiAgICAgIGN0eC5saW5lVG8odGhpcy53aWR0aCwgeSArIDAuNSk7XG4gICAgfVxuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIE1ham9yIGdyaWQgKDEyOHB4KVxuICAgIGNvbnN0IG1hak9mZnNldFggPSB0aGlzLnN0YWdlLmN4ICUgbWFqb3I7XG4gICAgY29uc3QgbWFqT2Zmc2V0WSA9IHRoaXMuc3RhZ2UuY3kgJSBtYWpvcjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMCwgMjQwLCAyNTUsIDAuMDk1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgZm9yIChsZXQgeCA9IG1hak9mZnNldFg7IHggPCB0aGlzLndpZHRoOyB4ICs9IG1ham9yKSB7XG4gICAgICBjdHgubW92ZVRvKHggKyAwLjUsIDApO1xuICAgICAgY3R4LmxpbmVUbyh4ICsgMC41LCB0aGlzLmhlaWdodCk7XG4gICAgfVxuICAgIGZvciAobGV0IHkgPSBtYWpPZmZzZXRZOyB5IDwgdGhpcy5oZWlnaHQ7IHkgKz0gbWFqb3IpIHtcbiAgICAgIGN0eC5tb3ZlVG8oMCwgeSArIDAuNSk7XG4gICAgICBjdHgubGluZVRvKHRoaXMud2lkdGgsIHkgKyAwLjUpO1xuICAgIH1cbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBTdWJ0bGUgJysnIGNyb3NzaGFpcnMgYXQgbWFqb3IgaW50ZXJzZWN0aW9uc1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDAsIDI0MCwgMjU1LCAwLjIyKSc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAobGV0IHggPSBtYWpPZmZzZXRYOyB4IDwgdGhpcy53aWR0aDsgeCArPSBtYWpvcikge1xuICAgICAgZm9yIChsZXQgeSA9IG1hak9mZnNldFk7IHkgPCB0aGlzLmhlaWdodDsgeSArPSBtYWpvcikge1xuICAgICAgICBjdHgubW92ZVRvKHggLSA0LCB5ICsgMC41KTtcbiAgICAgICAgY3R4LmxpbmVUbyh4ICsgNSwgeSArIDAuNSk7XG4gICAgICAgIGN0eC5tb3ZlVG8oeCArIDAuNSwgeSAtIDQpO1xuICAgICAgICBjdHgubGluZVRvKHggKyAwLjUsIHkgKyA1KTtcbiAgICAgIH1cbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3QW1iaWVudFRpdGxlR2VvbWV0cnkoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQpOiB2b2lkIHtcbiAgICBjb25zdCB7IGN4LCBjeSwgc2NhbGUgfSA9IHRoaXMuc3RhZ2U7XG4gICAgY29uc3QgciA9IHNjYWxlICogMC45MjtcbiAgICBjb25zdCB0ID0gdGhpcy50aW1lICogMC4yMjtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnRyYW5zbGF0ZShjeCwgY3kpO1xuXG4gICAgLy8gT3V0ZXIgZGFzaGVkIGNvbXBhc3MgY2lyY2xlXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgucm90YXRlKHQgKiAwLjQpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKDAsIDAsIHIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgwLCAyNDAsIDI1NSwgMC4xNiknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgY3R4LnNldExpbmVEYXNoKFs4LCAxMF0pO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gSW5uZXIgaW5zY3JpYmVkIHJvdGF0aW5nIHRyaWFuZ2xlXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgucm90YXRlKC10ICogMC41NSk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSsrKSB7XG4gICAgICBjb25zdCBhID0gKGkgKiBNYXRoLlBJICogMikgLyAzIC0gTWF0aC5QSSAvIDI7XG4gICAgICBjb25zdCB4ID0gTWF0aC5jb3MoYSkgKiByICogMC43MjtcbiAgICAgIGNvbnN0IHkgPSBNYXRoLnNpbihhKSAqIHIgKiAwLjcyO1xuICAgICAgaWYgKGkgPT09IDApIGN0eC5tb3ZlVG8oeCwgeSk7XG4gICAgICBlbHNlIGN0eC5saW5lVG8oeCwgeSk7XG4gICAgfVxuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgwLCAyNDAsIDI1NSwgMC4yNiknO1xuICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMCwgMjQwLCAyNTUsIDAuMDM1KSc7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIFZlcnRleCBub2Rlc1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSsrKSB7XG4gICAgICBjb25zdCBhID0gKGkgKiBNYXRoLlBJICogMikgLyAzIC0gTWF0aC5QSSAvIDI7XG4gICAgICBjb25zdCB4ID0gTWF0aC5jb3MoYSkgKiByICogMC43MjtcbiAgICAgIGNvbnN0IHkgPSBNYXRoLnNpbihhKSAqIHIgKiAwLjcyO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyh4LCB5LCA1LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyMwMEYwRkYnO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIFJpZ2h0IHRyaWFuZ2xlIGFjY2VudFxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnJvdGF0ZSh0ICogMC4yNSk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oLXIgKiAwLjQ1LCByICogMC4zNSk7XG4gICAgY3R4LmxpbmVUbyhyICogMC40NSwgciAqIDAuMzUpO1xuICAgIGN0eC5saW5lVG8oLXIgKiAwLjQ1LCAtciAqIDAuMzUpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSg5MiwgMjI1LCAyNTUsIDAuMTgpJztcbiAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0RpYWdyYW1GcmFtZShjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgcHV6emxlOiBQdXp6bGUpOiB2b2lkIHtcbiAgICBjb25zdCB7IGN4LCBjeSwgc2NhbGUgfSA9IHRoaXMuc3RhZ2U7XG4gICAgY29uc3QgaGFsZlcgPSBNYXRoLm1pbih0aGlzLndpZHRoICogMC40NiwgTWF0aC5tYXgoc2NhbGUgKiAxLjI0LCAyMzApKTtcbiAgICBjb25zdCBoYWxmSCA9IHNjYWxlICogMC45NDtcbiAgICBjb25zdCBsZWZ0ID0gY3ggLSBoYWxmVztcbiAgICBjb25zdCB0b3AgPSBjeSAtIGhhbGZIO1xuICAgIGNvbnN0IHcgPSBoYWxmVyAqIDI7XG4gICAgY29uc3QgaCA9IGhhbGZIICogMjtcblxuICAgIC8vIFN1YnRsZSBkYXJrIGJsdWVwcmludCBkcmFmdGluZyBwbGF0ZVxuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg3LCAxMywgMjQsIDAuNzIpJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgwLCAyNDAsIDI1NSwgMC4yMiknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjI7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCBsZWZ0LCB0b3AsIHcsIGgsIDE0KTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIENvcm5lciBibHVlcHJpbnQgYnJhY2tldHNcbiAgICBjb25zdCBiTGVuID0gMTY7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyMwMEYwRkYnO1xuICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAvLyBUTFxuICAgIGN0eC5tb3ZlVG8obGVmdCwgdG9wICsgYkxlbik7XG4gICAgY3R4LmxpbmVUbyhsZWZ0LCB0b3ApO1xuICAgIGN0eC5saW5lVG8obGVmdCArIGJMZW4sIHRvcCk7XG4gICAgLy8gVFJcbiAgICBjdHgubW92ZVRvKGxlZnQgKyB3IC0gYkxlbiwgdG9wKTtcbiAgICBjdHgubGluZVRvKGxlZnQgKyB3LCB0b3ApO1xuICAgIGN0eC5saW5lVG8obGVmdCArIHcsIHRvcCArIGJMZW4pO1xuICAgIC8vIEJMXG4gICAgY3R4Lm1vdmVUbyhsZWZ0LCB0b3AgKyBoIC0gYkxlbik7XG4gICAgY3R4LmxpbmVUbyhsZWZ0LCB0b3AgKyBoKTtcbiAgICBjdHgubGluZVRvKGxlZnQgKyBiTGVuLCB0b3AgKyBoKTtcbiAgICAvLyBCUlxuICAgIGN0eC5tb3ZlVG8obGVmdCArIHcgLSBiTGVuLCB0b3AgKyBoKTtcbiAgICBjdHgubGluZVRvKGxlZnQgKyB3LCB0b3AgKyBoKTtcbiAgICBjdHgubGluZVRvKGxlZnQgKyB3LCB0b3AgKyBoIC0gYkxlbik7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQ2F0ZWdvcnkgdGFnIGluIHRvcC1sZWZ0IG9mIGJsdWVwcmludCBwbGF0ZVxuICAgIGNvbnN0IHRhZ0ZvbnRTaXplID0gTWF0aC5tYXgoMTEsIE1hdGgubWluKDEzLCBNYXRoLnJvdW5kKHNjYWxlICogMC4wNTgpKSk7XG4gICAgY3R4LmZvbnQgPSBgNzAwICR7dGFnRm9udFNpemV9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMDBGMEZGJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBjdHguZmlsbFRleHQoYC8vICR7cHV6emxlLmNhdGVnb3J5TGFiZWx9YCwgbGVmdCArIDE2LCB0b3AgKyAxMik7XG5cbiAgICAvLyBTdGVwIGluZGljYXRvciBpbiB0b3AtcmlnaHQgb2YgYmx1ZXByaW50IHBsYXRlIChlLmcuIENIQUlOIDEvMilcbiAgICBjb25zdCBzb2x2ZWRDb3VudCA9IHB1enpsZS5ub2Rlcy5maWx0ZXIoKG4pID0+IG4uc29sdmVkKS5sZW5ndGg7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdyaWdodCc7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDE4MCwgMjM4LCAyNTUsIDAuNzgpJztcbiAgICBjdHguZmlsbFRleHQoXG4gICAgICBwdXp6bGUubm9kZXMubGVuZ3RoID4gMVxuICAgICAgICA/IGBDSEFJTiAke01hdGgubWluKHNvbHZlZENvdW50ICsgMSwgcHV6emxlLm5vZGVzLmxlbmd0aCl9LyR7cHV6emxlLm5vZGVzLmxlbmd0aH1gXG4gICAgICAgIDogJ1NJTkdMRSBOT0RFJyxcbiAgICAgIGxlZnQgKyB3IC0gMTYsXG4gICAgICB0b3AgKyAxMixcbiAgICApO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UmlnaHRUcmlhbmdsZShcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBkOiBSaWdodFRyaWFuZ2xlRGlhZ3JhbSxcbiAgICBub2RlczogVGFyZ2V0Tm9kZVtdLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCBBID0gdGhpcy5ub3JtVG9TY3JlZW4oZC5BKTtcbiAgICBjb25zdCBCID0gdGhpcy5ub3JtVG9TY3JlZW4oZC5CKTtcbiAgICBjb25zdCBDID0gdGhpcy5ub3JtVG9TY3JlZW4oZC5DKTtcblxuICAgIC8vIFByaW1hcnkgdHJpYW5nbGUgZmlsbCAmIGNyaXNwIHN0cm9rZVxuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKEEueCwgQS55KTtcbiAgICBjdHgubGluZVRvKEIueCwgQi55KTtcbiAgICBjdHgubGluZVRvKEMueCwgQy55KTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDAsIDI0MCwgMjU1LCAwLjA3NSknO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyMwMEYwRkYnO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjY7XG4gICAgY3R4LmxpbmVKb2luID0gJ3JvdW5kJztcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBPcHRpb25hbCBzZWNvbmQgY2hhaW5lZCB0cmlhbmdsZVxuICAgIGlmIChkLkQpIHtcbiAgICAgIGNvbnN0IEQgPSB0aGlzLm5vcm1Ub1NjcmVlbihkLkQpO1xuICAgICAgY29uc3QgbjFTb2x2ZWQgPSBub2Rlc1swXT8uc29sdmVkO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhCLngsIEIueSk7XG4gICAgICBjdHgubGluZVRvKEMueCwgQy55KTtcbiAgICAgIGN0eC5saW5lVG8oRC54LCBELnkpO1xuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IG4xU29sdmVkID8gJ3JnYmEoMCwgMjQwLCAyNTUsIDAuMDg1KScgOiAncmdiYSgwLCAyNDAsIDI1NSwgMC4wMyknO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IG4xU29sdmVkID8gJyMwMEYwRkYnIDogJ3JnYmEoMCwgMjQwLCAyNTUsIDAuNDUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBuMVNvbHZlZCA/IDIuNiA6IDEuODtcbiAgICAgIGlmICghbjFTb2x2ZWQpIGN0eC5zZXRMaW5lRGFzaChbNiwgNl0pO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnNldExpbmVEYXNoKFtdKTtcbiAgICB9XG5cbiAgICAvLyBFcXVhbCB0aWNrIG1hcmtzXG4gICAgaWYgKGQudGlja3MpIHtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjN0NFRUZGJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgZm9yIChjb25zdCB0aWNrIG9mIGQudGlja3MpIHtcbiAgICAgICAgY29uc3QgcDEgPSB0aGlzLm5vcm1Ub1NjcmVlbih0aWNrLmZyb20pO1xuICAgICAgICBjb25zdCBwMiA9IHRoaXMubm9ybVRvU2NyZWVuKHRpY2sudG8pO1xuICAgICAgICBjb25zdCBteCA9IChwMS54ICsgcDIueCkgKiAwLjU7XG4gICAgICAgIGNvbnN0IG15ID0gKHAxLnkgKyBwMi55KSAqIDAuNTtcbiAgICAgICAgY29uc3QgZHggPSBwMi54IC0gcDEueDtcbiAgICAgICAgY29uc3QgZHkgPSBwMi55IC0gcDEueTtcbiAgICAgICAgY29uc3QgbGVuID0gTWF0aC5oeXBvdChkeCwgZHkpIHx8IDE7XG4gICAgICAgIGNvbnN0IG54ID0gLWR5IC8gbGVuO1xuICAgICAgICBjb25zdCBueSA9IGR4IC8gbGVuO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8obXggLSBueCAqIDgsIG15IC0gbnkgKiA4KTtcbiAgICAgICAgY3R4LmxpbmVUbyhteCArIG54ICogOCwgbXkgKyBueSAqIDgpO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gQW5nbGUgYXJjcyAmIHJpZ2h0LWFuZ2xlIHNxdWFyZXNcbiAgICBmb3IgKGNvbnN0IGFyYyBvZiBkLmFuZ2xlQXJjcykge1xuICAgICAgY29uc3QgdiA9IHRoaXMubm9ybVRvU2NyZWVuKGFyYy52ZXJ0ZXgpO1xuICAgICAgY29uc3QgcDEgPSB0aGlzLm5vcm1Ub1NjcmVlbihhcmMucDEpO1xuICAgICAgY29uc3QgcDIgPSB0aGlzLm5vcm1Ub1NjcmVlbihhcmMucDIpO1xuICAgICAgY29uc3QgbGlua2VkTm9kZSA9IGFyYy5ub2RlSWQgPyBub2Rlcy5maW5kKChuKSA9PiBuLmlkID09PSBhcmMubm9kZUlkKSA6IHVuZGVmaW5lZDtcbiAgICAgIGlmIChhcmMuaXNSaWdodCkge1xuICAgICAgICB0aGlzLmRyYXdSaWdodEFuZ2xlU3F1YXJlKGN0eCwgdiwgcDEsIHAyLCAxNik7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBzaG93TGFiZWwgPSAhbGlua2VkTm9kZSB8fCBsaW5rZWROb2RlLnNvbHZlZDtcbiAgICAgICAgdGhpcy5kcmF3QW5nbGVBcmMoXG4gICAgICAgICAgY3R4LFxuICAgICAgICAgIHYsXG4gICAgICAgICAgcDEsXG4gICAgICAgICAgcDIsXG4gICAgICAgICAgMjgsXG4gICAgICAgICAgc2hvd0xhYmVsID8gYXJjLmxhYmVsIDogJycsXG4gICAgICAgICAgbGlua2VkTm9kZT8uc29sdmVkID8gJyM0REZGQkUnIDogJyM3Q0VFRkYnLFxuICAgICAgICApO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFNpZGUgbGFiZWxzIChub24tbm9kZSBsYWJlbHMgb3Igc29sdmVkIG5vZGUgbGFiZWxzKVxuICAgIGZvciAoY29uc3Qgc2wgb2YgZC5zaWRlTGFiZWxzKSB7XG4gICAgICBjb25zdCBsaW5rZWROb2RlID0gc2wubm9kZUlkID8gbm9kZXMuZmluZCgobikgPT4gbi5pZCA9PT0gc2wubm9kZUlkKSA6IHVuZGVmaW5lZDtcbiAgICAgIGlmIChsaW5rZWROb2RlICYmICFsaW5rZWROb2RlLnNvbHZlZCkgY29udGludWU7IC8vIGRyYXduIGFzID8gdGFyZ2V0IG5vZGUgaW5zdGVhZFxuICAgICAgY29uc3QgcDEgPSB0aGlzLm5vcm1Ub1NjcmVlbihzbC5mcm9tKTtcbiAgICAgIGNvbnN0IHAyID0gdGhpcy5ub3JtVG9TY3JlZW4oc2wudG8pO1xuICAgICAgY29uc3QgbXggPSAocDEueCArIHAyLngpICogMC41O1xuICAgICAgY29uc3QgbXkgPSAocDEueSArIHAyLnkpICogMC41O1xuICAgICAgY29uc3QgZHggPSBwMi54IC0gcDEueDtcbiAgICAgIGNvbnN0IGR5ID0gcDIueSAtIHAxLnk7XG4gICAgICBjb25zdCBsZW4gPSBNYXRoLmh5cG90KGR4LCBkeSkgfHwgMTtcbiAgICAgIGNvbnN0IG9mZiA9IChzbC5vZmZzZXQgPz8gMC4xMikgKiB0aGlzLnN0YWdlLnNjYWxlO1xuICAgICAgY29uc3QgbHggPSBteCAtIChkeSAvIGxlbikgKiBvZmY7XG4gICAgICBjb25zdCBseSA9IG15ICsgKGR4IC8gbGVuKSAqIG9mZjtcblxuICAgICAgdGhpcy5kcmF3Qmx1ZXByaW50TGFiZWwoY3R4LCBseCwgbHksIHNsLnRleHQsIGxpbmtlZE5vZGUgPyAnIzRERkZCRScgOiAnI0U4RkFGRicpO1xuICAgIH1cblxuICAgIC8vIENyaXNwIHZlcnRleCBkb3RzXG4gICAgY29uc3QgdmVydHMgPSBkLkQgPyBbQSwgQiwgQywgdGhpcy5ub3JtVG9TY3JlZW4oZC5EKV0gOiBbQSwgQiwgQ107XG4gICAgZm9yIChjb25zdCB2IG9mIHZlcnRzKSB7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHYueCwgdi55LCA0LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyMwNzBCMTInO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMDBGMEZGJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BhcmFsbGVsTGluZXMoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgZDogUGFyYWxsZWxMaW5lc0RpYWdyYW0sXG4gICAgbm9kZXM6IFRhcmdldE5vZGVbXSxcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgbGVmdFRvcCA9IHRoaXMubm9ybVRvU2NyZWVuKHsgeDogLTAuODUsIHk6IGQueVRvcCB9KTtcbiAgICBjb25zdCByaWdodFRvcCA9IHRoaXMubm9ybVRvU2NyZWVuKHsgeDogMC44NSwgeTogZC55VG9wIH0pO1xuICAgIGNvbnN0IGxlZnRCb3QgPSB0aGlzLm5vcm1Ub1NjcmVlbih7IHg6IC0wLjg1LCB5OiBkLnlCb3QgfSk7XG4gICAgY29uc3QgcmlnaHRCb3QgPSB0aGlzLm5vcm1Ub1NjcmVlbih7IHg6IDAuODUsIHk6IGQueUJvdCB9KTtcblxuICAgIC8vIFBhcmFsbGVsIGxpbmVzXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyMwMEYwRkYnO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjY7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8obGVmdFRvcC54LCBsZWZ0VG9wLnkpO1xuICAgIGN0eC5saW5lVG8ocmlnaHRUb3AueCwgcmlnaHRUb3AueSk7XG4gICAgY3R4Lm1vdmVUbyhsZWZ0Qm90LngsIGxlZnRCb3QueSk7XG4gICAgY3R4LmxpbmVUbyhyaWdodEJvdC54LCByaWdodEJvdC55KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBQYXJhbGxlbCBjaGV2cm9ucyAoPj4pIG9uIGxlZnQgc2lkZSBvZiBib3RoIGxpbmVzXG4gICAgdGhpcy5kcmF3UGFyYWxsZWxDaGV2cm9ucyhjdHgsIGxlZnRUb3AueCArIDM2LCBsZWZ0VG9wLnkpO1xuICAgIHRoaXMuZHJhd1BhcmFsbGVsQ2hldnJvbnMoY3R4LCBsZWZ0Qm90LnggKyAzNiwgbGVmdEJvdC55KTtcblxuICAgIC8vIFRyYW5zdmVyc2FsIGV4dGVuZGVkIGJleW9uZCBpbnRlcnNlY3Rpb25zXG4gICAgY29uc3QgdEludCA9IHRoaXMubm9ybVRvU2NyZWVuKGQudG9wSW50KTtcbiAgICBjb25zdCBiSW50ID0gdGhpcy5ub3JtVG9TY3JlZW4oZC5ib3RJbnQpO1xuICAgIGNvbnN0IGR4ID0gYkludC54IC0gdEludC54O1xuICAgIGNvbnN0IGR5ID0gYkludC55IC0gdEludC55O1xuICAgIGNvbnN0IGV4dCA9IDAuNDI7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyNBOEY0RkYnO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjQ7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8odEludC54IC0gZHggKiBleHQsIHRJbnQueSAtIGR5ICogZXh0KTtcbiAgICBjdHgubGluZVRvKGJJbnQueCArIGR4ICogZXh0LCBiSW50LnkgKyBkeSAqIGV4dCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQW5nbGUgYXJjc1xuICAgIGZvciAoY29uc3QgYW5nIG9mIGQuYW5nbGVzKSB7XG4gICAgICBjb25zdCBjZW50ZXIgPSB0aGlzLm5vcm1Ub1NjcmVlbihhbmcuY2VudGVyKTtcbiAgICAgIGNvbnN0IGxpbmtlZE5vZGUgPSBhbmcubm9kZUlkID8gbm9kZXMuZmluZCgobikgPT4gbi5pZCA9PT0gYW5nLm5vZGVJZCkgOiB1bmRlZmluZWQ7XG4gICAgICBjb25zdCBpc1NvbHZlZCA9IGxpbmtlZE5vZGU/LnNvbHZlZDtcbiAgICAgIGNvbnN0IGFyY1IgPSAzMjtcblxuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhjZW50ZXIueCwgY2VudGVyLnkpO1xuICAgICAgY3R4LmFyYyhjZW50ZXIueCwgY2VudGVyLnksIGFyY1IsIGFuZy5zdGFydFJhZCwgYW5nLmVuZFJhZCk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gaXNTb2x2ZWRcbiAgICAgICAgPyAncmdiYSg3NywgMjU1LCAxOTAsIDAuMiknXG4gICAgICAgIDogYW5nLmNvbG9yID09PSAnYW1iZXInXG4gICAgICAgICAgPyAncmdiYSgyNTUsIDE5NiwgNjEsIDAuMTQpJ1xuICAgICAgICAgIDogJ3JnYmEoMCwgMjQwLCAyNTUsIDAuMTYpJztcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoY2VudGVyLngsIGNlbnRlci55LCBhcmNSLCBhbmcuc3RhcnRSYWQsIGFuZy5lbmRSYWQpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNTb2x2ZWRcbiAgICAgICAgPyAnIzRERkZCRSdcbiAgICAgICAgOiBhbmcuY29sb3IgPT09ICdhbWJlcidcbiAgICAgICAgICA/ICcjRkZDNDNEJ1xuICAgICAgICAgIDogYW5nLmNvbG9yID09PSAnd2hpdGUnXG4gICAgICAgICAgICA/ICcjRThGQUZGJ1xuICAgICAgICAgICAgOiAnIzAwRjBGRic7XG4gICAgICBjdHgubGluZVdpZHRoID0gMi4yO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBpZiAoIWxpbmtlZE5vZGUpIHtcbiAgICAgICAgY29uc3QgbWlkUmFkID0gKGFuZy5zdGFydFJhZCArIGFuZy5lbmRSYWQpICogMC41O1xuICAgICAgICBjb25zdCBseCA9IGNlbnRlci54ICsgTWF0aC5jb3MobWlkUmFkKSAqIChhcmNSICsgMjIpO1xuICAgICAgICBjb25zdCBseSA9IGNlbnRlci55ICsgTWF0aC5zaW4obWlkUmFkKSAqIChhcmNSICsgMjIpO1xuICAgICAgICB0aGlzLmRyYXdCbHVlcHJpbnRMYWJlbChjdHgsIGx4LCBseSwgYW5nLmxhYmVsLCAnI0U4RkFGRicpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIEludGVyc2VjdGlvbiBkb3RzXG4gICAgZm9yIChjb25zdCBwdCBvZiBbdEludCwgYkludF0pIHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocHQueCwgcHQueSwgNCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMDcwQjEyJztcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzAwRjBGRic7XG4gICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdDaXJjbGVUaGVvcmVtKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIGQ6IENpcmNsZVRoZW9yZW1EaWFncmFtLFxuICAgIG5vZGVzOiBUYXJnZXROb2RlW10sXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IE8gPSB0aGlzLm5vcm1Ub1NjcmVlbihkLmNlbnRlcik7XG4gICAgY29uc3QgUiA9IGQucmFkaXVzICogdGhpcy5zdGFnZS5zY2FsZTtcblxuICAgIGNvbnN0IGdldFB0ID0gKGtleTogc3RyaW5nKTogUG9pbnQyRCA9PiB7XG4gICAgICBpZiAoa2V5ID09PSAnTycpIHJldHVybiBPO1xuICAgICAgY29uc3QgcmFkID0gZC5wb2ludHNba2V5XTtcbiAgICAgIHJldHVybiB7IHg6IE8ueCArIE1hdGguY29zKHJhZCkgKiBSLCB5OiBPLnkgKyBNYXRoLnNpbihyYWQpICogUiB9O1xuICAgIH07XG5cbiAgICAvLyBTaGFkZWQgc2VjdG9yIGlmIHByZXNlbnRcbiAgICBpZiAoZC5zZWN0b3IpIHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oTy54LCBPLnkpO1xuICAgICAgY3R4LmFyYyhPLngsIE8ueSwgUiwgZC5zZWN0b3Iuc3RhcnRSYWQsIGQuc2VjdG9yLmVuZFJhZCk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMCwgMjQwLCAyNTUsIDAuMTIpJztcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIC8vIEhpZ2hsaWdodGVkIG91dGVyIGFyY1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhPLngsIE8ueSwgUiwgZC5zZWN0b3Iuc3RhcnRSYWQsIGQuc2VjdG9yLmVuZFJhZCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzRERkZCRSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gNDtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICAvLyBNYWluIGNpcmNsZSBvdXRsaW5lXG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoTy54LCBPLnksIFIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgwLCAyNDAsIDI1NSwgMC43NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjQ7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gU2VnbWVudHMgKGNob3JkcyAvIHJhZGlpIC8gZGlhbWV0ZXIpXG4gICAgZm9yIChjb25zdCBzZWcgb2YgZC5zZWdtZW50cykge1xuICAgICAgY29uc3QgcDEgPSBnZXRQdChzZWcuZnJvbSk7XG4gICAgICBjb25zdCBwMiA9IGdldFB0KHNlZy50byk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHAxLngsIHAxLnkpO1xuICAgICAgY3R4LmxpbmVUbyhwMi54LCBwMi55KTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IHNlZy5kYXNoZWQgPyAncmdiYSgxMzAsIDIzMiwgMjU1LCAwLjcyKScgOiAnIzAwRjBGRic7XG4gICAgICBjdHgubGluZVdpZHRoID0gc2VnLmRhc2hlZCA/IDEuOCA6IDIuNTtcbiAgICAgIGlmIChzZWcuZGFzaGVkKSBjdHguc2V0TGluZURhc2goWzYsIDVdKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG5cbiAgICAgIGlmIChzZWcubGFiZWwpIHtcbiAgICAgICAgY29uc3QgbXggPSAocDEueCArIHAyLngpICogMC41O1xuICAgICAgICBjb25zdCBteSA9IChwMS55ICsgcDIueSkgKiAwLjUgLSAxNDtcbiAgICAgICAgdGhpcy5kcmF3Qmx1ZXByaW50TGFiZWwoY3R4LCBteCwgbXksIHNlZy5sYWJlbCwgJyNFOEZBRkYnKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBBbmdsZSBhcmNzXG4gICAgZm9yIChjb25zdCBhcmMgb2YgZC5hbmdsZUFyY3MpIHtcbiAgICAgIGNvbnN0IHYgPSBnZXRQdChhcmMudmVydGV4KTtcbiAgICAgIGNvbnN0IHAxID0gZ2V0UHQoYXJjLnAxKTtcbiAgICAgIGNvbnN0IHAyID0gZ2V0UHQoYXJjLnAyKTtcbiAgICAgIGNvbnN0IGxpbmtlZE5vZGUgPSBhcmMubm9kZUlkID8gbm9kZXMuZmluZCgobikgPT4gbi5pZCA9PT0gYXJjLm5vZGVJZCkgOiB1bmRlZmluZWQ7XG4gICAgICBpZiAoYXJjLmlzUmlnaHQgJiYgbGlua2VkTm9kZT8uc29sdmVkKSB7XG4gICAgICAgIHRoaXMuZHJhd1JpZ2h0QW5nbGVTcXVhcmUoY3R4LCB2LCBwMSwgcDIsIDE2KTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IHNob3dMYWJlbCA9ICFsaW5rZWROb2RlIHx8IGxpbmtlZE5vZGUuc29sdmVkO1xuICAgICAgICB0aGlzLmRyYXdBbmdsZUFyYyhcbiAgICAgICAgICBjdHgsXG4gICAgICAgICAgdixcbiAgICAgICAgICBwMSxcbiAgICAgICAgICBwMixcbiAgICAgICAgICBhcmMudmVydGV4ID09PSAnTycgPyAyOCA6IDI2LFxuICAgICAgICAgIHNob3dMYWJlbCA/IGFyYy5sYWJlbCA6ICcnLFxuICAgICAgICAgIGxpbmtlZE5vZGU/LnNvbHZlZCA/ICcjNERGRkJFJyA6ICcjRThGQUZGJyxcbiAgICAgICAgKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBDZW50ZXIgZG90IE9cbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhPLngsIE8ueSwgNC41LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMDBGMEZGJztcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gUG9pbnRzIG9uIGNpcmN1bWZlcmVuY2VcbiAgICBmb3IgKGNvbnN0IGtleSBvZiBPYmplY3Qua2V5cyhkLnBvaW50cykpIHtcbiAgICAgIGNvbnN0IHB0ID0gZ2V0UHQoa2V5KTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocHQueCwgcHQueSwgNC41LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyMwNzBCMTInO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMDBGMEZGJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIE9wdGlvbmFsIGdpdmVuIGJhZGdlIChlLmcuLCBcIkFCID0gRElBTUVURVJcIiBvciBcIkMgPSAxMlx1MDNDMFwiKVxuICAgIGlmIChkLmdpdmVuQmFkZ2UpIHtcbiAgICAgIGNvbnN0IGJhZGdlUG9zID0gdGhpcy5ub3JtVG9TY3JlZW4oeyB4OiAwLCB5OiAtMC43NiB9KTtcbiAgICAgIHRoaXMuZHJhd0JsdWVwcmludExhYmVsKGN0eCwgYmFkZ2VQb3MueCwgYmFkZ2VQb3MueSwgZC5naXZlbkJhZGdlLCAnIzhCRUZGRicsIHRydWUpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0Nvb3JkQ2lyY2xlKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIGQ6IENvb3JkQ2lyY2xlRGlhZ3JhbSxcbiAgICBub2RlczogVGFyZ2V0Tm9kZVtdLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCBjb21wYWN0ID0gdGhpcy5zdGFnZS5zY2FsZSA8IDE1MDtcbiAgICBjb25zdCBwbG90Q2VudGVyID0gdGhpcy5ub3JtVG9TY3JlZW4oeyB4OiAwLCB5OiBjb21wYWN0ID8gMC4xOSA6IDAuMTIgfSk7XG4gICAgY29uc3QgaGFsZiA9IChjb21wYWN0ID8gMC41NiA6IDAuNjQpICogdGhpcy5zdGFnZS5zY2FsZTtcbiAgICBjb25zdCBzdGVwUHggPSBoYWxmIC8gZC5ncmlkTWF4O1xuXG4gICAgLy8gRXF1YXRpb24gYmFubmVyIGF0IHRvcCBvZiBkaWFncmFtIHBsYXRlIChhbHdheXMgY2xlYXIgb2YgaGVhZGVyKVxuICAgIGNvbnN0IGZyYW1lVG9wID0gdGhpcy5zdGFnZS5jeSAtIHRoaXMuc3RhZ2Uuc2NhbGUgKiAwLjk0O1xuICAgIGNvbnN0IGVxUG9zID0gdGhpcy5ub3JtVG9TY3JlZW4oeyB4OiAwLCB5OiAtMC43MiB9KTtcbiAgICBjb25zdCBlcVkgPSBNYXRoLm1heChlcVBvcy55LCBmcmFtZVRvcCArIDQyKTtcbiAgICB0aGlzLmRyYXdCbHVlcHJpbnRMYWJlbChjdHgsIGVxUG9zLngsIGVxWSwgZC5lcXVhdGlvbiwgJyNGRkZGRkYnLCB0cnVlKTtcblxuICAgIC8vIENvb3JkaW5hdGUgZ3JpZCBsaW5lc1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDAsIDI0MCwgMjU1LCAwLjEzKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAobGV0IGkgPSAtZC5ncmlkTWF4OyBpIDw9IGQuZ3JpZE1heDsgaSsrKSB7XG4gICAgICBjb25zdCBneCA9IHBsb3RDZW50ZXIueCArIGkgKiBzdGVwUHg7XG4gICAgICBjb25zdCBneSA9IHBsb3RDZW50ZXIueSAtIGkgKiBzdGVwUHg7XG4gICAgICBjdHgubW92ZVRvKGd4LCBwbG90Q2VudGVyLnkgLSBoYWxmKTtcbiAgICAgIGN0eC5saW5lVG8oZ3gsIHBsb3RDZW50ZXIueSArIGhhbGYpO1xuICAgICAgY3R4Lm1vdmVUbyhwbG90Q2VudGVyLnggLSBoYWxmLCBneSk7XG4gICAgICBjdHgubGluZVRvKHBsb3RDZW50ZXIueCArIGhhbGYsIGd5KTtcbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gWCBhbmQgWSBBeGVzXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTgwLCAyNDAsIDI1NSwgMC41NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjg7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8ocGxvdENlbnRlci54IC0gaGFsZiAtIDgsIHBsb3RDZW50ZXIueSk7XG4gICAgY3R4LmxpbmVUbyhwbG90Q2VudGVyLnggKyBoYWxmICsgOCwgcGxvdENlbnRlci55KTtcbiAgICBjdHgubW92ZVRvKHBsb3RDZW50ZXIueCwgcGxvdENlbnRlci55IC0gaGFsZiAtIDgpO1xuICAgIGN0eC5saW5lVG8ocGxvdENlbnRlci54LCBwbG90Q2VudGVyLnkgKyBoYWxmICsgOCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQXhpcyBsYWJlbHNcbiAgICBjdHguZm9udCA9ICc3MDAgMTFweCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTU1LCAyMjQsIDI0NSwgMC43MiknO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY3R4LmZpbGxUZXh0KCd4JywgcGxvdENlbnRlci54ICsgaGFsZiArIDE2LCBwbG90Q2VudGVyLnkpO1xuICAgIGN0eC5maWxsVGV4dCgneScsIHBsb3RDZW50ZXIueCwgcGxvdENlbnRlci55IC0gaGFsZiAtIDE1KTtcblxuICAgIGNvbnN0IGN4ID0gcGxvdENlbnRlci54ICsgZC5oICogc3RlcFB4O1xuICAgIGNvbnN0IGN5ID0gcGxvdENlbnRlci55IC0gZC5rICogc3RlcFB4O1xuICAgIGNvbnN0IHJQeCA9IGQuciAqIHN0ZXBQeDtcblxuICAgIGNvbnN0IGNlbnRlck5vZGUgPSBub2Rlcy5maW5kKChuKSA9PiBuLmlkID09PSBkLmNlbnRlck5vZGVJZCk7XG4gICAgY29uc3QgcmFkaXVzTm9kZSA9IG5vZGVzLmZpbmQoKG4pID0+IG4uaWQgPT09IGQucmFkaXVzTm9kZUlkKTtcblxuICAgIC8vIERyYXcgZ2xvd2luZyBjaXJjbGVcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhjeCwgY3ksIHJQeCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgwLCAyNDAsIDI1NSwgMC4wOCknO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gcmFkaXVzTm9kZT8uc29sdmVkID8gJyM0REZGQkUnIDogJyMwMEYwRkYnO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjQ7XG4gICAgaWYgKCFjZW50ZXJOb2RlPy5zb2x2ZWQpIGN0eC5zZXRMaW5lRGFzaChbNywgNV0pO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguc2V0TGluZURhc2goW10pO1xuXG4gICAgLy8gUmFkaXVzIGxpbmUgZnJvbSBjZW50ZXIgdG8gcmlnaHQtdG9wIHJpbVxuICAgIGNvbnN0IGFuZ2xlID0gLTAuNTY7XG4gICAgY29uc3QgcmltWCA9IGN4ICsgTWF0aC5jb3MoYW5nbGUpICogclB4O1xuICAgIGNvbnN0IHJpbVkgPSBjeSArIE1hdGguc2luKGFuZ2xlKSAqIHJQeDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhjeCwgY3kpO1xuICAgIGN0eC5saW5lVG8ocmltWCwgcmltWSk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gcmFkaXVzTm9kZT8uc29sdmVkID8gJyM0REZGQkUnIDogJ3JnYmEoMCwgMjQwLCAyNTUsIDAuNyknO1xuICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbNCwgNF0pO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguc2V0TGluZURhc2goW10pO1xuXG4gICAgLy8gQ2VudGVyIGNyb3NzaGFpclxuICAgIGN0eC5zdHJva2VTdHlsZSA9IGNlbnRlck5vZGU/LnNvbHZlZCA/ICcjNERGRkJFJyA6ICcjMDBGMEZGJztcbiAgICBjdHgubGluZVdpZHRoID0gMS44O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGN4IC0gNywgY3kpO1xuICAgIGN0eC5saW5lVG8oY3ggKyA3LCBjeSk7XG4gICAgY3R4Lm1vdmVUbyhjeCwgY3kgLSA3KTtcbiAgICBjdHgubGluZVRvKGN4LCBjeSArIDcpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1RhcmdldE5vZGVzKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIG5vZGVzOiBUYXJnZXROb2RlW10sXG4gICAgYWN0aXZlTm9kZUlkOiBzdHJpbmcgfCBudWxsLFxuICApOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IG5vZGUgb2Ygbm9kZXMpIHtcbiAgICAgIGNvbnN0IHB0ID0gdGhpcy5ub3JtVG9TY3JlZW4obm9kZSk7XG4gICAgICBjb25zdCB1bmxvY2tlZCA9ICFub2RlLnJlcXVpcmVzIHx8IG5vZGVzLmZpbmQoKG4pID0+IG4uaWQgPT09IG5vZGUucmVxdWlyZXMpPy5zb2x2ZWQ7XG4gICAgICBjb25zdCBpc0FjdGl2ZSA9IG5vZGUuaWQgPT09IGFjdGl2ZU5vZGVJZCAmJiAhbm9kZS5zb2x2ZWQgJiYgdW5sb2NrZWQ7XG5cbiAgICAgIGlmIChub2RlLnNvbHZlZCkge1xuICAgICAgICAvLyBDcmlzcCBzb2x2ZWQgZ3JlZW4tY3lhbiBwaWxsXG4gICAgICAgIGNvbnN0IHBvcCA9IDEgKyBNYXRoLnNpbihub2RlLnNvbHZlQW5pbSAqIE1hdGguUEkpICogMC4xNjtcbiAgICAgICAgY3R4LnNhdmUoKTtcbiAgICAgICAgY3R4LnRyYW5zbGF0ZShwdC54LCBwdC55KTtcbiAgICAgICAgY3R4LnNjYWxlKHBvcCwgcG9wKTtcbiAgICAgICAgdGhpcy5kcmF3Qmx1ZXByaW50TGFiZWwoY3R4LCAwLCAwLCBub2RlLmFuc3dlciwgJyM0REZGQkUnLCB0cnVlKTtcbiAgICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIGlmICghdW5sb2NrZWQpIHtcbiAgICAgICAgLy8gTG9ja2VkIGNoYWluZWQgbm9kZTogZGltbWVkIGRhc2hlZCBjaXJjbGUgd2l0aCBsb2NrIGdseXBoXG4gICAgICAgIGN0eC5zYXZlKCk7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhwdC54LCBwdC55LCAxNywgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoNywgMTMsIDI0LCAwLjg1KSc7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDAsIDI0MCwgMjU1LCAwLjM1KSc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgICAgIGN0eC5zZXRMaW5lRGFzaChbNCwgNF0pO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG5cbiAgICAgICAgY3R4LmZvbnQgPSAnNzAwIDEzcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxMzAsIDIwMCwgMjI1LCAwLjU1KSc7XG4gICAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgICBjdHguZmlsbFRleHQoJz8nLCBwdC54LCBwdC55ICsgMSk7XG4gICAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBBY3RpdmUgb3IgdW5sb2NrZWQgZ2xvd2luZyBcIj9cIiBub2RlXG4gICAgICBjb25zdCBwdWxzZSA9IDAuNSArIDAuNSAqIE1hdGguc2luKHRoaXMudGltZSAqIDYuNSk7XG4gICAgICBjb25zdCBvdXRlclIgPSBpc0FjdGl2ZSA/IDIyICsgcHVsc2UgKiA2IDogMTk7XG5cbiAgICAgIGlmIChpc0FjdGl2ZSkge1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMocHQueCwgcHQueSwgb3V0ZXJSLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGByZ2JhKDAsIDI0MCwgMjU1LCAkezAuNTUgLSBwdWxzZSAqIDAuMzJ9KWA7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9XG5cbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocHQueCwgcHQueSwgMTgsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBpc0FjdGl2ZSA/ICdyZ2JhKDAsIDI0MCwgMjU1LCAwLjIyKScgOiAncmdiYSg3LCAxMywgMjQsIDAuOSknO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzQWN0aXZlID8gJyMwMEYwRkYnIDogJ3JnYmEoMCwgMjQwLCAyNTUsIDAuNzIpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBpc0FjdGl2ZSA/IDIuNiA6IDEuODtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LmZvbnQgPSAnNzAwIDE4cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNGRkZGRkYnO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KCc/JywgcHQueCwgcHQueSArIDEpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0NoYWluQmVhbXMoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGIgb2YgdGhpcy5iZWFtcykge1xuICAgICAgY29uc3QgcCA9IE1hdGgubWluKDEsIGIucHJvZ3Jlc3MpO1xuICAgICAgY29uc3QgaGVhZFggPSBiLmZyb21YICsgKGIudG9YIC0gYi5mcm9tWCkgKiBwO1xuICAgICAgY29uc3QgaGVhZFkgPSBiLmZyb21ZICsgKGIudG9ZIC0gYi5mcm9tWSkgKiBwO1xuICAgICAgY29uc3QgdGFpbFAgPSBNYXRoLm1heCgwLCBwIC0gMC4zNSk7XG4gICAgICBjb25zdCB0YWlsWCA9IGIuZnJvbVggKyAoYi50b1ggLSBiLmZyb21YKSAqIHRhaWxQO1xuICAgICAgY29uc3QgdGFpbFkgPSBiLmZyb21ZICsgKGIudG9ZIC0gYi5mcm9tWSkgKiB0YWlsUDtcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMDBGMEZGJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAzLjU7XG4gICAgICBjdHguc2hhZG93Q29sb3IgPSAnIzAwRjBGRic7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IDE0O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyh0YWlsWCwgdGFpbFkpO1xuICAgICAgY3R4LmxpbmVUbyhoZWFkWCwgaGVhZFkpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGhlYWRYLCBoZWFkWSwgNSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZGRkZGJztcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BhcnRpY2xlcyhjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBhcnRpY2xlcykge1xuICAgICAgY29uc3QgYWxwaGEgPSBNYXRoLm1heCgwLCAxIC0gcC5saWZlIC8gcC5tYXhMaWZlKTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBhbHBoYTtcbiAgICAgIGN0eC50cmFuc2xhdGUocC54LCBwLnkpO1xuICAgICAgY3R4LnJvdGF0ZShwLnJvdGF0aW9uKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBwLmNvbG9yO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gcC5jb2xvcjtcblxuICAgICAgaWYgKHAuc2hhcGUgPT09ICdkaWFtb25kJykge1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8oMCwgLXAuc2l6ZSk7XG4gICAgICAgIGN0eC5saW5lVG8ocC5zaXplICogMC43NSwgMCk7XG4gICAgICAgIGN0eC5saW5lVG8oMCwgcC5zaXplKTtcbiAgICAgICAgY3R4LmxpbmVUbygtcC5zaXplICogMC43NSwgMCk7XG4gICAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIH0gZWxzZSBpZiAocC5zaGFwZSA9PT0gJ3NxdWFyZScpIHtcbiAgICAgICAgY3R4LmZpbGxSZWN0KC1wLnNpemUgKiAwLjUsIC1wLnNpemUgKiAwLjUsIHAuc2l6ZSwgcC5zaXplKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8oLXAuc2l6ZSAqIDEuMiwgMCk7XG4gICAgICAgIGN0eC5saW5lVG8ocC5zaXplICogMS4yLCAwKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdGbG9hdGVycyhjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgZiBvZiB0aGlzLmZsb2F0ZXJzKSB7XG4gICAgICBjb25zdCB0ID0gZi5saWZlIC8gZi5tYXhMaWZlO1xuICAgICAgY29uc3QgYWxwaGEgPSB0IDwgMC4xNSA/IHQgLyAwLjE1IDogTWF0aC5tYXgoMCwgMSAtICh0IC0gMC4xNSkgLyAwLjg1KTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBhbHBoYTtcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcblxuICAgICAgY3R4LmZvbnQgPSAnNzAwIDE4cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHguZmlsbFN0eWxlID0gZi5jb2xvcjtcbiAgICAgIGN0eC5zaGFkb3dDb2xvciA9ICdyZ2JhKDAsIDAsIDAsIDAuODUpJztcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gNjtcbiAgICAgIGN0eC5maWxsVGV4dChmLnRleHQsIGYueCwgZi55KTtcblxuICAgICAgaWYgKGYuc3VidGV4dCkge1xuICAgICAgICBjdHguZm9udCA9ICc3MDAgMTFweCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmJztcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjRThGQUZGJztcbiAgICAgICAgY3R4LmZpbGxUZXh0KGYuc3VidGV4dCwgZi54LCBmLnkgKyAxOCk7XG4gICAgICB9XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIC8vIC0tLSBMb3ctbGV2ZWwgY3Jpc3AgZ2VvbWV0cnkgaGVscGVycyAtLS1cblxuICBwcml2YXRlIGRyYXdSaWdodEFuZ2xlU3F1YXJlKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHY6IFBvaW50MkQsXG4gICAgcDE6IFBvaW50MkQsXG4gICAgcDI6IFBvaW50MkQsXG4gICAgc2l6ZTogbnVtYmVyLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCB1MXggPSBwMS54IC0gdi54O1xuICAgIGNvbnN0IHUxeSA9IHAxLnkgLSB2Lnk7XG4gICAgY29uc3QgbDEgPSBNYXRoLmh5cG90KHUxeCwgdTF5KSB8fCAxO1xuICAgIGNvbnN0IHUyeCA9IHAyLnggLSB2Lng7XG4gICAgY29uc3QgdTJ5ID0gcDIueSAtIHYueTtcbiAgICBjb25zdCBsMiA9IE1hdGguaHlwb3QodTJ4LCB1MnkpIHx8IDE7XG5cbiAgICBjb25zdCBhMSA9IHsgeDogdi54ICsgKHUxeCAvIGwxKSAqIHNpemUsIHk6IHYueSArICh1MXkgLyBsMSkgKiBzaXplIH07XG4gICAgY29uc3QgYTIgPSB7IHg6IHYueCArICh1MnggLyBsMikgKiBzaXplLCB5OiB2LnkgKyAodTJ5IC8gbDIpICogc2l6ZSB9O1xuICAgIGNvbnN0IGNvcm5lciA9IHsgeDogYTEueCArICh1MnggLyBsMikgKiBzaXplLCB5OiBhMS55ICsgKHUyeSAvIGwyKSAqIHNpemUgfTtcblxuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGExLngsIGExLnkpO1xuICAgIGN0eC5saW5lVG8oY29ybmVyLngsIGNvcm5lci55KTtcbiAgICBjdHgubGluZVRvKGEyLngsIGEyLnkpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMDBGMEZGJztcbiAgICBjdHgubGluZVdpZHRoID0gMS44O1xuICAgIGN0eC5zdHJva2UoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0FuZ2xlQXJjKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHY6IFBvaW50MkQsXG4gICAgcDE6IFBvaW50MkQsXG4gICAgcDI6IFBvaW50MkQsXG4gICAgcmFkaXVzOiBudW1iZXIsXG4gICAgbGFiZWw6IHN0cmluZyxcbiAgICBjb2xvcjogc3RyaW5nLFxuICApOiB2b2lkIHtcbiAgICBsZXQgYTEgPSBNYXRoLmF0YW4yKHAxLnkgLSB2LnksIHAxLnggLSB2LngpO1xuICAgIGxldCBhMiA9IE1hdGguYXRhbjIocDIueSAtIHYueSwgcDIueCAtIHYueCk7XG4gICAgbGV0IGRpZmYgPSBhMiAtIGExO1xuICAgIHdoaWxlIChkaWZmIDw9IC1NYXRoLlBJKSBkaWZmICs9IE1hdGguUEkgKiAyO1xuICAgIHdoaWxlIChkaWZmID4gTWF0aC5QSSkgZGlmZiAtPSBNYXRoLlBJICogMjtcbiAgICBjb25zdCBjY3cgPSBkaWZmIDwgMDtcblxuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHYueCwgdi55LCByYWRpdXMsIGExLCBhMiwgY2N3KTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBjb2xvcjtcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBpZiAobGFiZWwpIHtcbiAgICAgIGNvbnN0IG1pZCA9IGExICsgZGlmZiAqIDAuNTtcbiAgICAgIGNvbnN0IGx4ID0gdi54ICsgTWF0aC5jb3MobWlkKSAqIChyYWRpdXMgKyAxOCk7XG4gICAgICBjb25zdCBseSA9IHYueSArIE1hdGguc2luKG1pZCkgKiAocmFkaXVzICsgMTgpO1xuICAgICAgY3R4LmZvbnQgPSAnNzAwIDEzcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHguZmlsbFN0eWxlID0gY29sb3I7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICBjdHguZmlsbFRleHQobGFiZWwsIGx4LCBseSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UGFyYWxsZWxDaGV2cm9ucyhjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzAwRjBGRic7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAoY29uc3QgZHggb2YgWzAsIDhdKSB7XG4gICAgICBjdHgubW92ZVRvKHggKyBkeCAtIDUsIHkgLSA2KTtcbiAgICAgIGN0eC5saW5lVG8oeCArIGR4ICsgMiwgeSk7XG4gICAgICBjdHgubGluZVRvKHggKyBkeCAtIDUsIHkgKyA2KTtcbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Qmx1ZXByaW50TGFiZWwoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgeDogbnVtYmVyLFxuICAgIHk6IG51bWJlcixcbiAgICB0ZXh0OiBzdHJpbmcsXG4gICAgY29sb3I6IHN0cmluZyxcbiAgICBib3hlZCA9IGZhbHNlLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCBmb250U2l6ZSA9IE1hdGgubWF4KDEzLCBNYXRoLm1pbigxNiwgTWF0aC5yb3VuZCh0aGlzLnN0YWdlLnNjYWxlICogMC4wNzIpKSk7XG4gICAgY3R4LmZvbnQgPSBgNzAwICR7Zm9udFNpemV9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgY29uc3QgbWV0cmljcyA9IGN0eC5tZWFzdXJlVGV4dCh0ZXh0KTtcbiAgICBjb25zdCBwYWRYID0gYm94ZWQgPyAxMCA6IDc7XG4gICAgY29uc3QgcGFkWSA9IGJveGVkID8gNSA6IDQ7XG4gICAgY29uc3QgdyA9IG1ldHJpY3Mud2lkdGggKyBwYWRYICogMjtcbiAgICBjb25zdCBoID0gZm9udFNpemUgKyBwYWRZICogMjtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg3LCAxMSwgMTgsIDAuODgpJztcbiAgICB0aGlzLnJvdW5kUmVjdChjdHgsIHggLSB3ICogMC41LCB5IC0gaCAqIDAuNSwgdywgaCwgNik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIGlmIChib3hlZCkge1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gY29sb3I7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIGN0eC5maWxsU3R5bGUgPSBjb2xvcjtcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dCh0ZXh0LCB4LCB5ICsgMC41KTtcbiAgfVxuXG4gIHByaXZhdGUgcm91bmRSZWN0KFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgdzogbnVtYmVyLFxuICAgIGg6IG51bWJlcixcbiAgICByOiBudW1iZXIsXG4gICk6IHZvaWQge1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHggKyByLCB5KTtcbiAgICBjdHgubGluZVRvKHggKyB3IC0gciwgeSk7XG4gICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oeCArIHcsIHksIHggKyB3LCB5ICsgcik7XG4gICAgY3R4LmxpbmVUbyh4ICsgdywgeSArIGggLSByKTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbyh4ICsgdywgeSArIGgsIHggKyB3IC0gciwgeSArIGgpO1xuICAgIGN0eC5saW5lVG8oeCArIHIsIHkgKyBoKTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbyh4LCB5ICsgaCwgeCwgeSArIGggLSByKTtcbiAgICBjdHgubGluZVRvKHgsIHkgKyByKTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbyh4LCB5LCB4ICsgciwgeSk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgbG9hZFN0YXRlLCBzYXZlU3RhdGUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7IEJsdWVwcmludEF1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBQdXp6bGVEZWNrIH0gZnJvbSAnLi9wdXp6bGVzJztcbmltcG9ydCB7IEJsdWVwcmludFJlbmRlcmVyIH0gZnJvbSAnLi9yZW5kZXJlcic7XG5pbXBvcnQgdHlwZSB7IEdhbWVTY3JlZW4sIEdhbWVTdGF0ZVNuYXBzaG90LCBQdXp6bGUsIFNhdmVkUmVjb3JkcywgVGFyZ2V0Tm9kZSB9IGZyb20gJy4vdHlwZXMnO1xuXG5jb25zdCBTUFJJTlRfRFVSQVRJT04gPSA2MC4wO1xuY29uc3QgU1RPUkFHRV9LRVkgPSAnYmx1ZXByaW50X2FuZ2xlX3NwcmludF9yZWNvcmRzX3YxJztcbmNvbnN0IERFRkFVTFRfUkVDT1JEUzogU2F2ZWRSZWNvcmRzID0ge1xuICBzY2hlbWFWZXJzaW9uOiAxLFxuICBiZXN0U2NvcmU6IDAsXG4gIGJlc3RDb21ibzogMCxcbiAgdG90YWxTb2x2ZWQ6IDAsXG59O1xuXG5jbGFzcyBCbHVlcHJpbnRBbmdsZVNwcmludCB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSByZW5kZXJlcjogQmx1ZXByaW50UmVuZGVyZXI7XG4gIHByaXZhdGUgYXVkaW86IEJsdWVwcmludEF1ZGlvO1xuICBwcml2YXRlIGRlY2s6IFB1enpsZURlY2s7XG5cbiAgcHJpdmF0ZSBzY3JlZW46IEdhbWVTY3JlZW4gPSAndGl0bGUnO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIHJhZklkID0gMDtcbiAgcHJpdmF0ZSBsYXN0VGltZXN0YW1wID0gMDtcblxuICAvLyBTcHJpbnQgc3RhdGVcbiAgcHJpdmF0ZSB0aW1lTGVmdCA9IFNQUklOVF9EVVJBVElPTjtcbiAgcHJpdmF0ZSBsYXN0V2hvbGVTZWNvbmQgPSA2MDtcbiAgcHJpdmF0ZSBzY29yZSA9IDA7XG4gIHByaXZhdGUgY29tYm8gPSAxO1xuICBwcml2YXRlIG1heENvbWJvID0gMTtcbiAgcHJpdmF0ZSBzb2x2ZWRDb3VudCA9IDA7XG4gIHByaXZhdGUgY29ycmVjdENsaWNrcyA9IDA7XG4gIHByaXZhdGUgd3JvbmdDbGlja3MgPSAwO1xuICBwcml2YXRlIHJlY29yZHM6IFNhdmVkUmVjb3JkcyA9IHsgLi4uREVGQVVMVF9SRUNPUkRTIH07XG5cbiAgLy8gQWN0aXZlIHB1enpsZSBzdGF0ZVxuICBwcml2YXRlIHB1enpsZTogUHV6emxlIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYWN0aXZlTm9kZUlkOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBuZXh0UHV6emxlRGVsYXkgPSAwO1xuICBwcml2YXRlIHdyb25nQ2hvaWNlcyA9IG5ldyBTZXQ8bnVtYmVyPigpO1xuXG4gIC8vIEdhbWVwYWQgZWRnZS1kZXRlY3Rpb24gc3RhdGVcbiAgcHJpdmF0ZSBwcmV2R2FtZXBhZEJ1dHRvbnM6IGJvb2xlYW5bXSA9IFtdO1xuXG4gIC8vIERPTSBlbGVtZW50c1xuICBwcml2YXRlIGh1ZEVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB0aW1lckJhckZpbGw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHRpbWVyVGV4dDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc2NvcmVUZXh0OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjb21ib0JhZGdlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjb21ib1RleHQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHNvbHZlZFRleHQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG11dGVCdG46IEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgZG9ja0VsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBwcm9tcHRUZXh0OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB0aGVvcmVtUGlsbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY2hpcEJ1dHRvbnM6IEhUTUxCdXR0b25FbGVtZW50W107XG5cbiAgcHJpdmF0ZSB0aXRsZU92ZXJsYXk6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHRpdGxlQmVzdEVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdGFydEJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSByZXN1bHRzT3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzU2NvcmU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc0Jlc3Q6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc01heENvbWJvOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXNBY2N1cmFjeTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzU29sdmVkOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXNOZXdCZXN0QmFkZ2U6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHBsYXlBZ2FpbkJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5jYW52YXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ2FtZS1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudDtcbiAgICB0aGlzLnJlbmRlcmVyID0gbmV3IEJsdWVwcmludFJlbmRlcmVyKHRoaXMuY2FudmFzKTtcbiAgICB0aGlzLmF1ZGlvID0gbmV3IEJsdWVwcmludEF1ZGlvKCk7XG4gICAgdGhpcy5kZWNrID0gbmV3IFB1enpsZURlY2soKTtcblxuICAgIHRoaXMuaHVkRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkJykhO1xuICAgIHRoaXMudGltZXJCYXJGaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpbWVyLWJhci1maWxsJykhO1xuICAgIHRoaXMudGltZXJUZXh0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpbWVyLXRleHQnKSE7XG4gICAgdGhpcy5zY29yZVRleHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2NvcmUtdGV4dCcpITtcbiAgICB0aGlzLmNvbWJvQmFkZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY29tYm8tYmFkZ2UnKSE7XG4gICAgdGhpcy5jb21ib1RleHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY29tYm8tdGV4dCcpITtcbiAgICB0aGlzLnNvbHZlZFRleHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc29sdmVkLXRleHQnKSE7XG4gICAgdGhpcy5tdXRlQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ211dGUtYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgICB0aGlzLmRvY2tFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhbnN3ZXItZG9jaycpITtcbiAgICB0aGlzLnByb21wdFRleHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncHJvbXB0LXRleHQnKSE7XG4gICAgdGhpcy50aGVvcmVtUGlsbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aGVvcmVtLXBpbGwnKSE7XG4gICAgdGhpcy5jaGlwQnV0dG9ucyA9IFswLCAxLCAyLCAzXS5tYXAoXG4gICAgICAoaSkgPT4gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoYGNoaXAtJHtpfWApIGFzIEhUTUxCdXR0b25FbGVtZW50LFxuICAgICk7XG5cbiAgICB0aGlzLnRpdGxlT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1vdmVybGF5JykhO1xuICAgIHRoaXMudGl0bGVCZXN0RWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtYmVzdCcpITtcbiAgICB0aGlzLnN0YXJ0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0YXJ0LWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gICAgdGhpcy5yZXN1bHRzT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXN1bHRzLW92ZXJsYXknKSE7XG4gICAgdGhpcy5yZXNTY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXMtc2NvcmUnKSE7XG4gICAgdGhpcy5yZXNCZXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlcy1iZXN0JykhO1xuICAgIHRoaXMucmVzTWF4Q29tYm8gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzLW1heC1jb21ibycpITtcbiAgICB0aGlzLnJlc0FjY3VyYWN5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlcy1hY2N1cmFjeScpITtcbiAgICB0aGlzLnJlc1NvbHZlZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXMtc29sdmVkJykhO1xuICAgIHRoaXMucmVzTmV3QmVzdEJhZGdlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlcy1uZXctYmVzdCcpITtcbiAgICB0aGlzLnBsYXlBZ2FpbkJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwbGF5LWFnYWluLWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gICAgdGhpcy5iaW5kRXZlbnRzKCk7XG4gICAgdGhpcy51cGRhdGVNdXRlQnV0dG9uKCk7XG4gICAgdGhpcy5oeWRyYXRlUmVjb3JkcygpO1xuICAgIHRoaXMucmVnaXN0ZXJXaW5kb3dIYW5kbGUoKTtcbiAgICB0aGlzLnVwZGF0ZVNjcmVlblZpc2liaWxpdHkoKTtcblxuICAgIC8vIFdhaXQgZm9yIG9mZmxpbmUgZm9udHMgYmVmb3JlIGZpcnN0IGNyaXNwIGNhbnZhcyByZW5kZXJcbiAgICBjb25zdCBzdGFydExvb3AgPSAoKSA9PiB7XG4gICAgICB0aGlzLnJlbmRlcmVyLnJlc2l6ZSgpO1xuICAgICAgdGhpcy5sYXN0VGltZXN0YW1wID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRoaXMubG9vcCk7XG4gICAgfTtcbiAgICBpZiAoZG9jdW1lbnQuZm9udHMgJiYgZG9jdW1lbnQuZm9udHMucmVhZHkpIHtcbiAgICAgIGRvY3VtZW50LmZvbnRzLnJlYWR5LnRoZW4oc3RhcnRMb29wLCBzdGFydExvb3ApO1xuICAgIH0gZWxzZSB7XG4gICAgICBzdGFydExvb3AoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGh5ZHJhdGVSZWNvcmRzKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBzYXZlZCA9IGF3YWl0IGxvYWRTdGF0ZTxTYXZlZFJlY29yZHM+KFNUT1JBR0VfS0VZLCBERUZBVUxUX1JFQ09SRFMpO1xuICAgICAgaWYgKHNhdmVkICYmIHR5cGVvZiBzYXZlZCA9PT0gJ29iamVjdCcpIHtcbiAgICAgICAgdGhpcy5yZWNvcmRzID0ge1xuICAgICAgICAgIHNjaGVtYVZlcnNpb246IDEsXG4gICAgICAgICAgYmVzdFNjb3JlOiBOdW1iZXIuaXNGaW5pdGUoc2F2ZWQuYmVzdFNjb3JlKSA/IHNhdmVkLmJlc3RTY29yZSA6IDAsXG4gICAgICAgICAgYmVzdENvbWJvOiBOdW1iZXIuaXNGaW5pdGUoc2F2ZWQuYmVzdENvbWJvKSA/IHNhdmVkLmJlc3RDb21ibyA6IDAsXG4gICAgICAgICAgdG90YWxTb2x2ZWQ6IE51bWJlci5pc0Zpbml0ZShzYXZlZC50b3RhbFNvbHZlZCkgPyBzYXZlZC50b3RhbFNvbHZlZCA6IDAsXG4gICAgICAgIH07XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICB0aGlzLnJlY29yZHMgPSB7IC4uLkRFRkFVTFRfUkVDT1JEUyB9O1xuICAgIH1cbiAgICB0aGlzLnVwZGF0ZVRpdGxlQmVzdCgpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVUaXRsZUJlc3QoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucmVjb3Jkcy5iZXN0U2NvcmUgPiAwKSB7XG4gICAgICB0aGlzLnRpdGxlQmVzdEVsLnRleHRDb250ZW50ID0gYEJFU1QgU1BSSU5UOiAke3RoaXMucmVjb3Jkcy5iZXN0U2NvcmUudG9Mb2NhbGVTdHJpbmcoKX0gUFRTICBcdTIwMjIgIE1BWCAke3RoaXMucmVjb3Jkcy5iZXN0Q29tYm99eGA7XG4gICAgICB0aGlzLnRpdGxlQmVzdEVsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnRpdGxlQmVzdEVsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYmluZEV2ZW50cygpOiB2b2lkIHtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgKCkgPT4gdGhpcy5yZW5kZXJlci5yZXNpemUoKSk7XG5cbiAgICB0aGlzLnN0YXJ0QnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdm9pZCB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlCbGlwKCk7XG4gICAgICB0aGlzLnN0YXJ0U3ByaW50KCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnBsYXlBZ2FpbkJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5QmxpcCgpO1xuICAgICAgdGhpcy5zdGFydFNwcmludCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5tdXRlQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdm9pZCB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMudXBkYXRlTXV0ZUJ1dHRvbigpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5jaGlwQnV0dG9ucy5mb3JFYWNoKChidG4sIGlkeCkgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB2b2lkIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgICAgdGhpcy5hbnN3ZXJDaG9pY2UoaWR4KTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgLy8gQ2xpY2tpbmcgZGlyZWN0bHkgb24gYW4gdW5sb2NrZWQgXCI/XCIgbm9kZSBvbiB0aGUgZGlhZ3JhbSBzZWxlY3RzIGl0XG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZXYpID0+IHtcbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8ICF0aGlzLnB1enpsZSkgcmV0dXJuO1xuICAgICAgdm9pZCB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICBjb25zdCBoaXQgPSB0aGlzLnJlbmRlcmVyLmhpdFRlc3ROb2RlKGV2LmNsaWVudFgsIGV2LmNsaWVudFksIHRoaXMucHV6emxlKTtcbiAgICAgIGlmIChoaXQgJiYgaGl0LmlkICE9PSB0aGlzLmFjdGl2ZU5vZGVJZCkge1xuICAgICAgICB0aGlzLmFjdGl2ZU5vZGVJZCA9IGhpdC5pZDtcbiAgICAgICAgdGhpcy53cm9uZ0Nob2ljZXMuY2xlYXIoKTtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5QmxpcCgpO1xuICAgICAgICB0aGlzLnJlbmRlckRvY2soKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGV2KSA9PiB7XG4gICAgICBpZiAoZXYucmVwZWF0KSByZXR1cm47XG4gICAgICBjb25zdCBrZXkgPSBldi5rZXkudG9Mb3dlckNhc2UoKTtcblxuICAgICAgaWYgKGtleSA9PT0gJ20nKSB7XG4gICAgICAgIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgICB0aGlzLnVwZGF0ZU11dGVCdXR0b24oKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScgJiYgKGtleSA9PT0gJ2VudGVyJyB8fCBrZXkgPT09ICcgJykpIHtcbiAgICAgICAgZXYucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdm9pZCB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUJsaXAoKTtcbiAgICAgICAgdGhpcy5zdGFydFNwcmludCgpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG5cbiAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJyAmJiAoa2V5ID09PSAnZW50ZXInIHx8IGtleSA9PT0gJyAnKSkge1xuICAgICAgICBldi5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB2b2lkIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5QmxpcCgpO1xuICAgICAgICB0aGlzLnN0YXJ0U3ByaW50KCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgICAgaWYgKGtleSA9PT0gJzEnIHx8IGtleSA9PT0gJzInIHx8IGtleSA9PT0gJzMnIHx8IGtleSA9PT0gJzQnKSB7XG4gICAgICAgICAgdm9pZCB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgICAgdGhpcy5hbnN3ZXJDaG9pY2UoTnVtYmVyKGtleSkgLSAxKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVNdXRlQnV0dG9uKCk6IHZvaWQge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby5pc011dGVkKCk7XG4gICAgdGhpcy5tdXRlQnRuLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnQVVESU8gT0ZGJyA6ICdBVURJTyBPTic7XG4gICAgdGhpcy5tdXRlQnRuLnNldEF0dHJpYnV0ZSgnYXJpYS1wcmVzc2VkJywgbXV0ZWQgPyAndHJ1ZScgOiAnZmFsc2UnKTtcbiAgICB0aGlzLm11dGVCdG4uY2xhc3NMaXN0LnRvZ2dsZSgnaXMtbXV0ZWQnLCBtdXRlZCk7XG4gIH1cblxuICBwdWJsaWMgc3RhcnRTcHJpbnQoKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgdGhpcy5wYXVzZWQgPSBmYWxzZTtcbiAgICB0aGlzLnRpbWVMZWZ0ID0gU1BSSU5UX0RVUkFUSU9OO1xuICAgIHRoaXMubGFzdFdob2xlU2Vjb25kID0gTWF0aC5jZWlsKFNQUklOVF9EVVJBVElPTik7XG4gICAgdGhpcy5zY29yZSA9IDA7XG4gICAgdGhpcy5jb21ibyA9IDE7XG4gICAgdGhpcy5tYXhDb21ibyA9IDE7XG4gICAgdGhpcy5zb2x2ZWRDb3VudCA9IDA7XG4gICAgdGhpcy5jb3JyZWN0Q2xpY2tzID0gMDtcbiAgICB0aGlzLndyb25nQ2xpY2tzID0gMDtcbiAgICB0aGlzLm5leHRQdXp6bGVEZWxheSA9IDA7XG5cbiAgICB0aGlzLmRlY2sucmVzZXQoKTtcbiAgICB0aGlzLnJlbmRlcmVyLmNsZWFyRWZmZWN0cygpO1xuICAgIHRoaXMubG9hZE5leHRQdXp6bGUoKTtcbiAgICB0aGlzLnVwZGF0ZVNjcmVlblZpc2liaWxpdHkoKTtcbiAgICB0aGlzLnVwZGF0ZUh1ZCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBsb2FkTmV4dFB1enpsZSgpOiB2b2lkIHtcbiAgICB0aGlzLnB1enpsZSA9IHRoaXMuZGVjay5uZXh0KCk7XG4gICAgdGhpcy5yZW5kZXJlci5wdXp6bGVFbnRlckFuaW0gPSAwO1xuICAgIHRoaXMud3JvbmdDaG9pY2VzLmNsZWFyKCk7XG4gICAgdGhpcy50aGVvcmVtUGlsbC5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgdGhpcy5zZWxlY3RGaXJzdFVubG9ja2VkTm9kZSgpO1xuICAgIHRoaXMucmVuZGVyRG9jaygpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZWxlY3RGaXJzdFVubG9ja2VkTm9kZSgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMucHV6emxlKSB7XG4gICAgICB0aGlzLmFjdGl2ZU5vZGVJZCA9IG51bGw7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IG5leHQgPSB0aGlzLnB1enpsZS5ub2Rlcy5maW5kKChuKSA9PiB7XG4gICAgICBpZiAobi5zb2x2ZWQpIHJldHVybiBmYWxzZTtcbiAgICAgIGlmICghbi5yZXF1aXJlcykgcmV0dXJuIHRydWU7XG4gICAgICByZXR1cm4gQm9vbGVhbih0aGlzLnB1enpsZSEubm9kZXMuZmluZCgocmVxKSA9PiByZXEuaWQgPT09IG4ucmVxdWlyZXMpPy5zb2x2ZWQpO1xuICAgIH0pO1xuICAgIHRoaXMuYWN0aXZlTm9kZUlkID0gbmV4dCA/IG5leHQuaWQgOiBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRBY3RpdmVOb2RlKCk6IFRhcmdldE5vZGUgfCBudWxsIHtcbiAgICBpZiAoIXRoaXMucHV6emxlIHx8ICF0aGlzLmFjdGl2ZU5vZGVJZCkgcmV0dXJuIG51bGw7XG4gICAgcmV0dXJuIHRoaXMucHV6emxlLm5vZGVzLmZpbmQoKG4pID0+IG4uaWQgPT09IHRoaXMuYWN0aXZlTm9kZUlkKSA/PyBudWxsO1xuICB9XG5cbiAgcHVibGljIGFuc3dlckNob2ljZShpbmRleDogbnVtYmVyKTogYm9vbGVhbiB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgIXRoaXMucHV6emxlIHx8IHRoaXMubmV4dFB1enpsZURlbGF5ID4gMCkgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IG5vZGUgPSB0aGlzLmdldEFjdGl2ZU5vZGUoKTtcbiAgICBpZiAoIW5vZGUgfHwgbm9kZS5zb2x2ZWQpIHJldHVybiBmYWxzZTtcbiAgICBpZiAoaW5kZXggPCAwIHx8IGluZGV4ID49IG5vZGUuY2hvaWNlcy5sZW5ndGgpIHJldHVybiBmYWxzZTtcblxuICAgIGNvbnN0IGNob3NlbiA9IG5vZGUuY2hvaWNlc1tpbmRleF07XG4gICAgaWYgKGNob3NlbiA9PT0gbm9kZS5hbnN3ZXIpIHtcbiAgICAgIC8vIENvcnJlY3QgbWF0Y2ghXG4gICAgICB0aGlzLmNvcnJlY3RDbGlja3MgKz0gMTtcbiAgICAgIG5vZGUuc29sdmVkID0gdHJ1ZTtcbiAgICAgIG5vZGUuc29sdmVBbmltID0gMDtcblxuICAgICAgY29uc3QgcG9pbnRzID0gMTAwICogdGhpcy5jb21ibztcbiAgICAgIHRoaXMuc2NvcmUgKz0gcG9pbnRzO1xuICAgICAgdGhpcy5jb21ibyArPSAxO1xuICAgICAgaWYgKHRoaXMuY29tYm8gPiB0aGlzLm1heENvbWJvKSB0aGlzLm1heENvbWJvID0gdGhpcy5jb21ibztcblxuICAgICAgdGhpcy5hdWRpby5wbGF5Q29ycmVjdCh0aGlzLmNvbWJvIC0gMSk7XG4gICAgICB0aGlzLnJlbmRlcmVyLnRyaWdnZXJDb3JyZWN0RmVlZGJhY2soKTtcbiAgICAgIHRoaXMucmVuZGVyZXIuc3Bhd25Tb2x2ZUJ1cnN0KG5vZGUsICcjMDBGMEZGJywgMjQpO1xuICAgICAgdGhpcy5yZW5kZXJlci5zcGF3bkZsb2F0aW5nVGV4dChub2RlLCBgKyR7cG9pbnRzfWAsIHVuZGVmaW5lZCwgJyM0REZGQkUnKTtcbiAgICAgIG5hdmlnYXRvci52aWJyYXRlPy4oMTIpO1xuXG4gICAgICAvLyBGbGFzaCB0aGVvcmVtIGJhZGdlXG4gICAgICB0aGlzLnRoZW9yZW1QaWxsLnRleHRDb250ZW50ID0gYFx1MjcxMyAke25vZGUudGhlb3JlbX1gO1xuICAgICAgdGhpcy50aGVvcmVtUGlsbC5jbGFzc0xpc3QuYWRkKCd2aXNpYmxlJyk7XG5cbiAgICAgIC8vIENoZWNrIGlmIHNvbHZpbmcgdGhpcyBub2RlIHVubG9ja2VkIGEgY2hhaW5lZCBub2RlXG4gICAgICBjb25zdCBuZXdseVVubG9ja2VkID0gdGhpcy5wdXp6bGUubm9kZXMuZmluZChcbiAgICAgICAgKG4pID0+ICFuLnNvbHZlZCAmJiBuLnJlcXVpcmVzID09PSBub2RlLmlkLFxuICAgICAgKTtcbiAgICAgIGlmIChuZXdseVVubG9ja2VkKSB7XG4gICAgICAgIHRoaXMucmVuZGVyZXIuc3Bhd25DaGFpbkJlYW0obm9kZSwgbmV3bHlVbmxvY2tlZCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUNoYWluVW5sb2NrKCk7XG4gICAgICB9XG5cbiAgICAgIHRoaXMud3JvbmdDaG9pY2VzLmNsZWFyKCk7XG5cbiAgICAgIC8vIENoZWNrIGlmIHdob2xlIGRpYWdyYW0gaXMgbm93IHNvbHZlZFxuICAgICAgY29uc3QgYWxsU29sdmVkID0gdGhpcy5wdXp6bGUubm9kZXMuZXZlcnkoKG4pID0+IG4uc29sdmVkKTtcbiAgICAgIGlmIChhbGxTb2x2ZWQpIHtcbiAgICAgICAgdGhpcy5zb2x2ZWRDb3VudCArPSAxO1xuICAgICAgICBjb25zdCBjbGVhckJvbnVzID0gMTUwICogTWF0aC5tYXgoMSwgdGhpcy5jb21ibyAtIDEpO1xuICAgICAgICB0aGlzLnNjb3JlICs9IGNsZWFyQm9udXM7XG4gICAgICAgIHRoaXMuYWN0aXZlTm9kZUlkID0gbnVsbDtcbiAgICAgICAgdGhpcy5uZXh0UHV6emxlRGVsYXkgPSAwLjM0O1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlEaWFncmFtQ2xlYXIoKTtcbiAgICAgICAgdGhpcy5yZW5kZXJlci5zcGF3bkRpYWdyYW1TaG93ZXIoKTtcbiAgICAgICAgdGhpcy5yZW5kZXJlci5zcGF3bkZsb2F0aW5nVGV4dChcbiAgICAgICAgICB7IHg6IDAsIHk6IC0wLjA1IH0sXG4gICAgICAgICAgYERJQUdSQU0gU09MVkVEICske2NsZWFyQm9udXN9YCxcbiAgICAgICAgICB1bmRlZmluZWQsXG4gICAgICAgICAgJyMwMEYwRkYnLFxuICAgICAgICApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5zZWxlY3RGaXJzdFVubG9ja2VkTm9kZSgpO1xuICAgICAgfVxuXG4gICAgICB0aGlzLnVwZGF0ZUh1ZCgpO1xuICAgICAgdGhpcy5yZW5kZXJEb2NrKCk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gV3JvbmcgY2xpY2s6IGltbWVkaWF0ZWx5IHdpcGUgb3V0IGFjdGl2ZSBjb21ibyBjaGFpbiFcbiAgICAgIHRoaXMud3JvbmdDbGlja3MgKz0gMTtcbiAgICAgIGNvbnN0IGhhZENvbWJvID0gdGhpcy5jb21ibyA+IDE7XG4gICAgICB0aGlzLmNvbWJvID0gMTtcbiAgICAgIHRoaXMud3JvbmdDaG9pY2VzLmFkZChpbmRleCk7XG5cbiAgICAgIHRoaXMuYXVkaW8ucGxheVdyb25nKCk7XG4gICAgICB0aGlzLnJlbmRlcmVyLnRyaWdnZXJXcm9uZ0ZlZWRiYWNrKCk7XG4gICAgICB0aGlzLnJlbmRlcmVyLnNwYXduRmxvYXRpbmdUZXh0KFxuICAgICAgICBub2RlLFxuICAgICAgICBoYWRDb21ibyA/ICdDT01CTyBSRVNFVCcgOiAnTUlTTUFUQ0gnLFxuICAgICAgICB1bmRlZmluZWQsXG4gICAgICAgICcjRkY0QjZFJyxcbiAgICAgICk7XG4gICAgICBuYXZpZ2F0b3IudmlicmF0ZT8uKFsyNSwgMjUsIDI1XSk7XG5cbiAgICAgIHRoaXMudXBkYXRlSHVkKCk7XG4gICAgICB0aGlzLnJlbmRlckRvY2soKTtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc29sdmVBY3RpdmVDb3JyZWN0bHkoKTogYm9vbGVhbiB7XG4gICAgY29uc3Qgbm9kZSA9IHRoaXMuZ2V0QWN0aXZlTm9kZSgpO1xuICAgIGlmICghbm9kZSkgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IGlkeCA9IG5vZGUuY2hvaWNlcy5pbmRleE9mKG5vZGUuYW5zd2VyKTtcbiAgICBpZiAoaWR4IDwgMCkgcmV0dXJuIGZhbHNlO1xuICAgIHJldHVybiB0aGlzLmFuc3dlckNob2ljZShpZHgpO1xuICB9XG5cbiAgcHJpdmF0ZSBmaW5pc2hTcHJpbnQoKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAnZ2FtZW92ZXInO1xuICAgIHRoaXMudGltZUxlZnQgPSAwO1xuICAgIHRoaXMuYXVkaW8ucGxheUZpbmlzaCgpO1xuXG4gICAgY29uc3QgaXNOZXdCZXN0ID0gdGhpcy5zY29yZSA+IHRoaXMucmVjb3Jkcy5iZXN0U2NvcmUgJiYgdGhpcy5zY29yZSA+IDA7XG4gICAgdGhpcy5yZWNvcmRzID0ge1xuICAgICAgc2NoZW1hVmVyc2lvbjogMSxcbiAgICAgIGJlc3RTY29yZTogTWF0aC5tYXgodGhpcy5yZWNvcmRzLmJlc3RTY29yZSwgdGhpcy5zY29yZSksXG4gICAgICBiZXN0Q29tYm86IE1hdGgubWF4KHRoaXMucmVjb3Jkcy5iZXN0Q29tYm8sIHRoaXMubWF4Q29tYm8pLFxuICAgICAgdG90YWxTb2x2ZWQ6IHRoaXMucmVjb3Jkcy50b3RhbFNvbHZlZCArIHRoaXMuc29sdmVkQ291bnQsXG4gICAgfTtcbiAgICB2b2lkIHNhdmVTdGF0ZShTVE9SQUdFX0tFWSwgdGhpcy5yZWNvcmRzKS5jYXRjaCgoKSA9PiB7fSk7XG5cbiAgICAvLyBQb3B1bGF0ZSByZXN1bHRzIG92ZXJsYXlcbiAgICBjb25zdCBhY2MgPSB0aGlzLmdldEFjY3VyYWN5KCk7XG4gICAgdGhpcy5yZXNTY29yZS50ZXh0Q29udGVudCA9IHRoaXMuc2NvcmUudG9Mb2NhbGVTdHJpbmcoKTtcbiAgICB0aGlzLnJlc0Jlc3QudGV4dENvbnRlbnQgPSB0aGlzLnJlY29yZHMuYmVzdFNjb3JlLnRvTG9jYWxlU3RyaW5nKCk7XG4gICAgdGhpcy5yZXNNYXhDb21iby50ZXh0Q29udGVudCA9IGAke3RoaXMubWF4Q29tYm99eGA7XG4gICAgdGhpcy5yZXNBY2N1cmFjeS50ZXh0Q29udGVudCA9IGAke2FjY30lYDtcbiAgICB0aGlzLnJlc1NvbHZlZC50ZXh0Q29udGVudCA9IGAke3RoaXMuc29sdmVkQ291bnR9YDtcbiAgICB0aGlzLnJlc05ld0Jlc3RCYWRnZS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhaXNOZXdCZXN0KTtcblxuICAgIHRoaXMudXBkYXRlVGl0bGVCZXN0KCk7XG4gICAgdGhpcy51cGRhdGVTY3JlZW5WaXNpYmlsaXR5KCk7XG4gICAgdGhpcy51cGRhdGVIdWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0QWNjdXJhY3koKTogbnVtYmVyIHtcbiAgICBjb25zdCB0b3RhbCA9IHRoaXMuY29ycmVjdENsaWNrcyArIHRoaXMud3JvbmdDbGlja3M7XG4gICAgaWYgKHRvdGFsID09PSAwKSByZXR1cm4gMTAwO1xuICAgIHJldHVybiBNYXRoLnJvdW5kKCh0aGlzLmNvcnJlY3RDbGlja3MgLyB0b3RhbCkgKiAxMDApO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVTY3JlZW5WaXNpYmlsaXR5KCk6IHZvaWQge1xuICAgIHRoaXMudGl0bGVPdmVybGF5LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHRoaXMuc2NyZWVuICE9PSAndGl0bGUnKTtcbiAgICB0aGlzLnJlc3VsdHNPdmVybGF5LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHRoaXMuc2NyZWVuICE9PSAnZ2FtZW92ZXInKTtcbiAgICB0aGlzLmh1ZEVsLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHRoaXMuc2NyZWVuID09PSAndGl0bGUnKTtcbiAgICB0aGlzLmRvY2tFbC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCB0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlSHVkKCk6IHZvaWQge1xuICAgIGNvbnN0IHJhdGlvID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgdGhpcy50aW1lTGVmdCAvIFNQUklOVF9EVVJBVElPTikpO1xuICAgIHRoaXMudGltZXJCYXJGaWxsLnN0eWxlLnRyYW5zZm9ybSA9IGBzY2FsZVgoJHtyYXRpb30pYDtcbiAgICB0aGlzLnRpbWVyVGV4dC50ZXh0Q29udGVudCA9IGAke01hdGgubWF4KDAsIHRoaXMudGltZUxlZnQpLnRvRml4ZWQoMSl9c2A7XG5cbiAgICB0aGlzLnRpbWVyQmFyRmlsbC5jbGFzc0xpc3QudG9nZ2xlKCdpcy13YXJuJywgdGhpcy50aW1lTGVmdCA8PSAxNSAmJiB0aGlzLnRpbWVMZWZ0ID4gOCk7XG4gICAgdGhpcy50aW1lckJhckZpbGwuY2xhc3NMaXN0LnRvZ2dsZSgnaXMtZGFuZ2VyJywgdGhpcy50aW1lTGVmdCA8PSA4KTtcbiAgICB0aGlzLnRpbWVyVGV4dC5jbGFzc0xpc3QudG9nZ2xlKCdpcy1kYW5nZXInLCB0aGlzLnRpbWVMZWZ0IDw9IDgpO1xuXG4gICAgdGhpcy5zY29yZVRleHQudGV4dENvbnRlbnQgPSB0aGlzLnNjb3JlLnRvTG9jYWxlU3RyaW5nKCk7XG4gICAgdGhpcy5jb21ib1RleHQudGV4dENvbnRlbnQgPSBgJHt0aGlzLmNvbWJvfXhgO1xuICAgIHRoaXMuY29tYm9CYWRnZS5jbGFzc0xpc3QudG9nZ2xlKCdpcy1ob3QnLCB0aGlzLmNvbWJvID49IDQpO1xuICAgIHRoaXMuY29tYm9CYWRnZS5jbGFzc0xpc3QudG9nZ2xlKCdpcy1ibGF6aW5nJywgdGhpcy5jb21ibyA+PSA4KTtcbiAgICB0aGlzLnNvbHZlZFRleHQudGV4dENvbnRlbnQgPSBgJHt0aGlzLnNvbHZlZENvdW50fWA7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckRvY2soKTogdm9pZCB7XG4gICAgY29uc3Qgbm9kZSA9IHRoaXMuZ2V0QWN0aXZlTm9kZSgpO1xuICAgIGlmICghbm9kZSkge1xuICAgICAgdGhpcy5wcm9tcHRUZXh0LnRleHRDb250ZW50ID0gJ0NIQUlOIENPTVBMRVRFIFx1MjAxNCBMT0FESU5HIE5FWFQgQkxVRVBSSU5ULi4uJztcbiAgICAgIHRoaXMuY2hpcEJ1dHRvbnMuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICAgIGJ0bi5kaXNhYmxlZCA9IHRydWU7XG4gICAgICB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0aGlzLnByb21wdFRleHQudGV4dENvbnRlbnQgPSBgU09MVkUgWyA/IF0gIFx1MjAyMiAgJHtub2RlLnByb21wdH1gO1xuICAgIHRoaXMuY2hpcEJ1dHRvbnMuZm9yRWFjaCgoYnRuLCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IHZhbCA9IG5vZGUuY2hvaWNlc1tpZHhdID8/ICcnO1xuICAgICAgY29uc3QgdmFsU3BhbiA9IGJ0bi5xdWVyeVNlbGVjdG9yKCcuY2hpcC12YWwnKTtcbiAgICAgIGlmICh2YWxTcGFuKSB2YWxTcGFuLnRleHRDb250ZW50ID0gdmFsO1xuICAgICAgY29uc3QgaXNXcm9uZyA9IHRoaXMud3JvbmdDaG9pY2VzLmhhcyhpZHgpO1xuICAgICAgYnRuLmRpc2FibGVkID0gaXNXcm9uZyB8fCAhdmFsO1xuICAgICAgYnRuLmNsYXNzTGlzdC50b2dnbGUoJ2lzLXdyb25nJywgaXNXcm9uZyk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHBvbGxHYW1lcGFkKCk6IHZvaWQge1xuICAgIGlmICghbmF2aWdhdG9yLmdldEdhbWVwYWRzKSByZXR1cm47XG4gICAgY29uc3QgcGFkcyA9IG5hdmlnYXRvci5nZXRHYW1lcGFkcygpO1xuICAgIGNvbnN0IHBhZCA9IHBhZHMgJiYgcGFkc1swXTtcbiAgICBpZiAoIXBhZCkgcmV0dXJuO1xuXG4gICAgY29uc3QgcHJlc3NlZCA9IChpZHg6IG51bWJlcik6IGJvb2xlYW4gPT4ge1xuICAgICAgY29uc3QgY3VyID0gQm9vbGVhbihwYWQuYnV0dG9uc1tpZHhdPy5wcmVzc2VkKTtcbiAgICAgIGNvbnN0IHByZXYgPSBCb29sZWFuKHRoaXMucHJldkdhbWVwYWRCdXR0b25zW2lkeF0pO1xuICAgICAgcmV0dXJuIGN1ciAmJiAhcHJldjtcbiAgICB9O1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgIC8vIFN0YW5kYXJkIG1hcHBpbmc6IDA9QSwgMT1CLCAyPVgsIDM9WSAtPiBjaGlwcyAwLi4zXG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDQ7IGkrKykge1xuICAgICAgICBpZiAocHJlc3NlZChpKSkge1xuICAgICAgICAgIHZvaWQgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICAgIHRoaXMuYW5zd2VyQ2hvaWNlKGkpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChwcmVzc2VkKDApIHx8IHByZXNzZWQoOSkpIHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5QmxpcCgpO1xuICAgICAgdGhpcy5zdGFydFNwcmludCgpO1xuICAgIH1cblxuICAgIHRoaXMucHJldkdhbWVwYWRCdXR0b25zID0gcGFkLmJ1dHRvbnMubWFwKChiKSA9PiBCb29sZWFuKGI/LnByZXNzZWQpKTtcbiAgfVxuXG4gIHB1YmxpYyBzaW0oc2Vjb25kczogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1heCgwLCBzZWNvbmRzKTtcbiAgICBjb25zdCBzdGVwU2l6ZSA9IDEgLyA2MDtcbiAgICBsZXQgcmVtYWluaW5nID0gZHQ7XG4gICAgd2hpbGUgKHJlbWFpbmluZyA+IDApIHtcbiAgICAgIGNvbnN0IHNsaWNlID0gTWF0aC5taW4oc3RlcFNpemUsIHJlbWFpbmluZyk7XG4gICAgICB0aGlzLnN0ZXBTaW11bGF0aW9uKHNsaWNlKTtcbiAgICAgIHJlbWFpbmluZyAtPSBzbGljZTtcbiAgICB9XG4gICAgdGhpcy5yZW5kZXJlci5yZW5kZXIodGhpcy5wdXp6bGUsIHRoaXMuYWN0aXZlTm9kZUlkLCB0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKTtcbiAgfVxuXG4gIHByaXZhdGUgc3RlcFNpbXVsYXRpb24oZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMucmVuZGVyZXIuc3RlcChkdCwgdGhpcy5wdXp6bGUpO1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcblxuICAgIGlmICh0aGlzLm5leHRQdXp6bGVEZWxheSA+IDApIHtcbiAgICAgIHRoaXMubmV4dFB1enpsZURlbGF5IC09IGR0O1xuICAgICAgaWYgKHRoaXMubmV4dFB1enpsZURlbGF5IDw9IDApIHtcbiAgICAgICAgdGhpcy5uZXh0UHV6emxlRGVsYXkgPSAwO1xuICAgICAgICB0aGlzLmxvYWROZXh0UHV6emxlKCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy50aW1lTGVmdCA9IE1hdGgubWF4KDAsIHRoaXMudGltZUxlZnQgLSBkdCk7XG4gICAgY29uc3Qgd2hvbGUgPSBNYXRoLmNlaWwodGhpcy50aW1lTGVmdCk7XG4gICAgaWYgKHdob2xlIDwgdGhpcy5sYXN0V2hvbGVTZWNvbmQgJiYgd2hvbGUgPiAwICYmIHdob2xlIDw9IDEwKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlUaWNrKHdob2xlIDw9IDUpO1xuICAgIH1cbiAgICB0aGlzLmxhc3RXaG9sZVNlY29uZCA9IHdob2xlO1xuXG4gICAgaWYgKHRoaXMudGltZUxlZnQgPD0gMCkge1xuICAgICAgdGhpcy5maW5pc2hTcHJpbnQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0aGlzLnVwZGF0ZUh1ZCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBsb29wID0gKHRpbWVzdGFtcDogbnVtYmVyKTogdm9pZCA9PiB7XG4gICAgY29uc3QgcmF3RHQgPSAodGltZXN0YW1wIC0gdGhpcy5sYXN0VGltZXN0YW1wKSAvIDEwMDA7XG4gICAgdGhpcy5sYXN0VGltZXN0YW1wID0gdGltZXN0YW1wO1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oTWF0aC5tYXgocmF3RHQsIDApLCAwLjEpO1xuXG4gICAgdGhpcy5wb2xsR2FtZXBhZCgpO1xuICAgIGlmICghdGhpcy5wYXVzZWQpIHtcbiAgICAgIHRoaXMuc3RlcFNpbXVsYXRpb24oZHQpO1xuICAgIH1cbiAgICB0aGlzLnJlbmRlcmVyLnJlbmRlcih0aGlzLnB1enpsZSwgdGhpcy5hY3RpdmVOb2RlSWQsIHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpO1xuICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGhpcy5sb29wKTtcbiAgfTtcblxuICBwcml2YXRlIGdldFN0YXRlU25hcHNob3QoKTogR2FtZVN0YXRlU25hcHNob3Qge1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICBjb21ibzogdGhpcy5jb21ibyxcbiAgICAgIG1heENvbWJvOiB0aGlzLm1heENvbWJvLFxuICAgICAgdGltZUxlZnQ6IE1hdGgucm91bmQodGhpcy50aW1lTGVmdCAqIDEwMCkgLyAxMDAsXG4gICAgICBzb2x2ZWRDb3VudDogdGhpcy5zb2x2ZWRDb3VudCxcbiAgICAgIGNvcnJlY3RDbGlja3M6IHRoaXMuY29ycmVjdENsaWNrcyxcbiAgICAgIHdyb25nQ2xpY2tzOiB0aGlzLndyb25nQ2xpY2tzLFxuICAgICAgYWNjdXJhY3k6IHRoaXMuZ2V0QWNjdXJhY3koKSxcbiAgICAgIGFjdGl2ZVB1enpsZUlkOiB0aGlzLnB1enpsZT8uaWQgPz8gbnVsbCxcbiAgICAgIGFjdGl2ZUNhdGVnb3J5OiB0aGlzLnB1enpsZT8uY2F0ZWdvcnkgPz8gbnVsbCxcbiAgICAgIGFjdGl2ZU5vZGVJZDogdGhpcy5hY3RpdmVOb2RlSWQsXG4gICAgICBiZXN0U2NvcmU6IHRoaXMucmVjb3Jkcy5iZXN0U2NvcmUsXG4gICAgICBtdXRlZDogdGhpcy5hdWRpby5pc011dGVkKCksXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgcmVnaXN0ZXJXaW5kb3dIYW5kbGUoKTogdm9pZCB7XG4gICAgY29uc3Qgc2VsZiA9IHRoaXM7XG4gICAgd2luZG93LmdhbWUgPSB7XG4gICAgICBnZXQgc3RhdGUoKSB7XG4gICAgICAgIHJldHVybiBzZWxmLmdldFN0YXRlU25hcHNob3QoKTtcbiAgICAgIH0sXG4gICAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICAgIHNlbGYuc2ltKHNlY29uZHMpO1xuICAgICAgfSxcbiAgICAgIHBhdXNlKCkge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lKCkge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgICBzZWxmLmxhc3RUaW1lc3RhbXAgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICAgIH0sXG4gICAgICBzdGFydCgpIHtcbiAgICAgICAgc2VsZi5zdGFydFNwcmludCgpO1xuICAgICAgfSxcbiAgICAgIHJlc3RhcnQoKSB7XG4gICAgICAgIHNlbGYuc3RhcnRTcHJpbnQoKTtcbiAgICAgIH0sXG4gICAgICBhbnN3ZXJDaG9pY2UoaW5kZXg6IG51bWJlcikge1xuICAgICAgICByZXR1cm4gc2VsZi5hbnN3ZXJDaG9pY2UoaW5kZXgpO1xuICAgICAgfSxcbiAgICAgIHNvbHZlQWN0aXZlQ29ycmVjdGx5KCkge1xuICAgICAgICByZXR1cm4gc2VsZi5zb2x2ZUFjdGl2ZUNvcnJlY3RseSgpO1xuICAgICAgfSxcbiAgICB9O1xuICB9XG59XG5cbndpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdET01Db250ZW50TG9hZGVkJywgKCkgPT4ge1xuICBuZXcgQmx1ZXByaW50QW5nbGVTcHJpbnQoKTtcbn0pO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7QUE0REEsTUFBTSwwQkFBMEI7QUFHaEMsTUFBTSxtQkFBbUIsb0JBQUksUUFBMkI7QUFFeEQsV0FBUyxnQkFBOEM7QUFDckQsV0FBUSxXQUErQztBQUFBLEVBQ3pEO0FBRUEsV0FBUyxnQkFDUCxTQUNBLElBQ1k7QUFDWixRQUFJLGlCQUFpQixJQUFJLE9BQU8sR0FBRztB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O0FBQUEsUUFDbEIsZUFBZSxLQUFLO0FBQUEsUUFDcEIsYUFBYSxLQUFLO0FBQUEsUUFDbEIsVUFBVSxLQUFLLFlBQVk7QUFBQSxRQUMzQixnQkFBZ0IsS0FBSyxRQUFRLE1BQU07QUFBQSxRQUNuQyxnQkFBZ0IsS0FBSyxRQUFRLFlBQVk7QUFBQSxRQUN6QyxjQUFjLEtBQUs7QUFBQSxRQUNuQixXQUFXLEtBQUssUUFBUTtBQUFBLFFBQ3hCLE9BQU8sS0FBSyxNQUFNLFFBQVE7QUFBQSxNQUM1QjtBQUFBLElBQ0Y7QUFBQSxJQUVRLHVCQUE2QjtBQUNuQyxZQUFNLE9BQU87QUFDYixhQUFPLE9BQU87QUFBQSxRQUNaLElBQUksUUFBUTtBQUNWLGlCQUFPLEtBQUssaUJBQWlCO0FBQUEsUUFDL0I7QUFBQSxRQUNBLElBQUksU0FBaUI7QUFDbkIsZUFBSyxJQUFJLE9BQU87QUFBQSxRQUNsQjtBQUFBLFFBQ0EsUUFBUTtBQUNOLGVBQUssU0FBUztBQUFBLFFBQ2hCO0FBQUEsUUFDQSxTQUFTO0FBQ1AsZUFBSyxTQUFTO0FBQ2QsZUFBSyxnQkFBZ0IsWUFBWSxJQUFJO0FBQUEsUUFDdkM7QUFBQSxRQUNBLFFBQVE7QUFDTixlQUFLLFlBQVk7QUFBQSxRQUNuQjtBQUFBLFFBQ0EsVUFBVTtBQUNSLGVBQUssWUFBWTtBQUFBLFFBQ25CO0FBQUEsUUFDQSxhQUFhLE9BQWU7QUFDMUIsaUJBQU8sS0FBSyxhQUFhLEtBQUs7QUFBQSxRQUNoQztBQUFBLFFBQ0EsdUJBQXVCO0FBQ3JCLGlCQUFPLEtBQUsscUJBQXFCO0FBQUEsUUFDbkM7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFFQSxTQUFPLGlCQUFpQixvQkFBb0IsTUFBTTtBQUNoRCxRQUFJLHFCQUFxQjtBQUFBLEVBQzNCLENBQUM7IiwKICAibmFtZXMiOiBbImsiLCAiQSIsICJCIiwgIkMiLCAic2hvcnRQb3MiLCAibjEiLCAibjIiLCAiZGlhZ3JhbSIsICJoeXBQb3MiLCAibjFQb3MiLCAibjJQb3MiLCAicEEiLCAicEIiLCAicEMiLCAiY1B0Il0KfQo=
