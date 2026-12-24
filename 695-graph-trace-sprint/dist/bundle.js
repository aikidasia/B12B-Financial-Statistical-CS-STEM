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

  // src/ambientCanvas.ts
  var AmbientLabCanvas = class {
    canvas;
    ctx;
    bgImage = null;
    bgLoaded = false;
    width = 1280;
    height = 720;
    time = 0;
    pulseColor = "rgba(0, 229, 255, 0)";
    pulseAlpha = 0;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Could not acquire 2D context for ambient canvas");
      }
      this.ctx = ctx;
      const img = new Image();
      img.src = "assets/bg_lab_grid.png";
      img.onload = () => {
        this.bgImage = img;
        this.bgLoaded = true;
      };
      this.resize();
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
      this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    triggerPulse(kind) {
      if (kind === "blue") this.pulseColor = "0, 229, 255";
      else if (kind === "emerald") this.pulseColor = "52, 211, 153";
      else this.pulseColor = "248, 113, 113";
      this.pulseAlpha = 0.28;
    }
    update(dt) {
      this.time += dt;
      if (this.pulseAlpha > 0) {
        this.pulseAlpha = Math.max(0, this.pulseAlpha - dt * 0.55);
      }
    }
    render(isTitle) {
      const { ctx, width: w, height: h, time } = this;
      ctx.clearRect(0, 0, w, h);
      if (this.bgLoaded && this.bgImage) {
        const imgAspect = this.bgImage.width / this.bgImage.height;
        const viewAspect = w / h;
        let drawW = w;
        let drawH = h;
        let ox = 0;
        let oy = 0;
        if (viewAspect > imgAspect) {
          drawH = w / imgAspect;
          oy = (h - drawH) * 0.5;
        } else {
          drawW = h * imgAspect;
          ox = (w - drawW) * 0.5;
        }
        ctx.globalAlpha = 0.85;
        ctx.drawImage(this.bgImage, ox, oy, drawW, drawH);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = "#070c14";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.fillStyle = "rgba(6, 11, 20, 0.42)";
      ctx.fillRect(0, 0, w, h);
      if (isTitle) {
        const cx = w * 0.5 + Math.cos(time * 0.45) * (w * 0.26);
        const cy = h * 0.5 + Math.sin(time * 0.62) * (h * 0.22);
        ctx.save();
        ctx.strokeStyle = "rgba(0, 229, 255, 0.16)";
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, h);
        ctx.moveTo(0, cy);
        ctx.lineTo(w, cy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(0, 229, 255, 0.35)";
        ctx.beginPath();
        ctx.arc(cx, cy, 14 + Math.sin(time * 3) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (this.pulseAlpha > 5e-3) {
        const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
        grad.addColorStop(0, `rgba(${this.pulseColor}, 0)`);
        grad.addColorStop(1, `rgba(${this.pulseColor}, ${this.pulseAlpha.toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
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

  // src/audioManager.ts
  var TRACKS = {
    bgm: "assets/audio/bgm_lab_focus.mp3",
    tap_blue: "assets/audio/tap_blue.wav",
    correct: "assets/audio/confirm_correct.wav",
    wrong: "assets/audio/confirm_wrong.wav",
    timeout: "assets/audio/timeout_penalty.wav",
    tick: "assets/audio/timer_tick.wav",
    next: "assets/audio/dossier_next.wav",
    complete: "assets/audio/sprint_complete.wav"
  };
  var LabAudio = class {
    audio;
    loaded = false;
    loadingPromise = null;
    bgmStarted = false;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.24,
        sfxVolume: 0.72,
        muteStorageKey: "graph_trace_sprint_muted",
        defaultSfxMinGapMs: 40
      });
    }
    unlockAndStart() {
      this.audio.unlock();
      if (!this.loadingPromise) {
        this.loadingPromise = this.audio.load(TRACKS).then(() => {
          this.loaded = true;
          if (!this.bgmStarted) {
            this.bgmStarted = true;
            this.audio.playBgm("bgm", { loop: true, volume: 0.26, fadeMs: 600 });
          }
        }).catch(() => {
        });
      } else if (this.loaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.26, fadeMs: 400 });
      }
    }
    playTapBlue() {
      this.audio.playSfx("tap_blue", { volume: 0.75, jitter: 0.03 });
    }
    playCorrect() {
      this.audio.playSfx("correct", { volume: 0.78 });
    }
    playWrong() {
      this.audio.playSfx("wrong", { volume: 0.72 });
    }
    playTimeout() {
      this.audio.playSfx("timeout", { volume: 0.78 });
    }
    playTick() {
      this.audio.playSfx("tick", { volume: 0.48, minGapMs: 180 });
    }
    playNext() {
      this.audio.playSfx("next", { volume: 0.45 });
    }
    playComplete() {
      this.audio.playSfx("complete", { volume: 0.8 });
    }
    toggleMute() {
      return this.audio.toggleMute();
    }
    isMuted() {
      return this.audio.isMuted();
    }
  };

  // src/dossiers.ts
  var DOSSIERS = [
    {
      id: "enzyme-thermolysin",
      code: "BIO-01",
      discipline: "Biochemistry",
      title: "Enzyme Thermolysin-X Activity",
      brief: "Researchers measured the catalytic rate of Thermolysin-X across temperatures at three buffered pH levels (Fig. 1) and varied Mg\xB2\u207A cofactor levels at pH 7.0 (Fig. 2).",
      figure1: {
        kind: "graph",
        title: "Figure 1 \u2014 Reaction Rate vs. Temperature",
        xLabel: "Temperature",
        xUnit: "\xB0C",
        yLabel: "Reaction Rate",
        yUnit: "\u03BCmol/min",
        xMin: 10,
        xMax: 70,
        xStep: 10,
        yMin: 0,
        yMax: 100,
        yStep: 20,
        xDecimals: 0,
        yDecimals: 1,
        series: [
          {
            label: "pH 7.0",
            color: "#38bdf8",
            marker: "circle",
            points: [
              { x: 10, y: 18 },
              { x: 20, y: 34 },
              { x: 30, y: 56 },
              { x: 40, y: 76 },
              { x: 50, y: 88 },
              { x: 60, y: 52 },
              { x: 70, y: 14 }
            ]
          },
          {
            label: "pH 9.0",
            color: "#fbbf24",
            marker: "square",
            points: [
              { x: 10, y: 10 },
              { x: 20, y: 18 },
              { x: 30, y: 30 },
              { x: 40, y: 42 },
              { x: 50, y: 50 },
              { x: 60, y: 34 },
              { x: 70, y: 10 }
            ]
          },
          {
            label: "pH 5.0",
            color: "#a78bfa",
            marker: "triangle",
            points: [
              { x: 10, y: 12 },
              { x: 20, y: 22 },
              { x: 30, y: 36 },
              { x: 40, y: 48 },
              { x: 50, y: 40 },
              { x: 60, y: 20 },
              { x: 70, y: 6 }
            ]
          }
        ]
      },
      figure2: {
        kind: "table",
        title: "Figure 2 \u2014 Mg\xB2\u207A Cofactor Stability at pH 7.0",
        headers: ["Mg\xB2\u207A (mM)", "Optimal Temp", "Peak Rate", "Denaturation Temp"],
        rows: [
          ["0 mM", "42 \xB0C", "54 \u03BCmol/min", "58 \xB0C"],
          ["2 mM", "50 \xB0C", "88 \u03BCmol/min", "66 \xB0C"],
          ["5 mM", "56 \xB0C", "104 \u03BCmol/min", "74 \xB0C"],
          ["10 mM", "56 \xB0C", "102 \u03BCmol/min", "75 \xB0C"]
        ]
      },
      questions: [
        {
          id: "bio1-q1",
          kind: "variable-tag",
          promptHtml: "In Figure 1, tag the <strong>Dependent Variable</strong> (measured outcome on the vertical axis). <em>Tap the axis label on Fig. 1 or select below:</em>",
          choices: [
            "Reaction Rate (\u03BCmol/min)",
            "Temperature (\xB0C)",
            "Buffer pH Level",
            "Mg\xB2\u207A Concentration (mM)"
          ],
          correctIndex: 0,
          explanation: "Reaction Rate (Y-axis) is the measured outcome responding to temperature and pH.",
          axisFigure: 1,
          axisChoices: { xChoiceIndex: 1, yChoiceIndex: 0 }
        },
        {
          id: "bio1-q2",
          kind: "trend-interpolate",
          promptHtml: "Trace Figure 1 on the <strong>pH 7.0</strong> curve to interpolate the reaction rate at <strong>35 \xB0C</strong>.",
          choices: [
            "42 \u03BCmol/min",
            "66 \u03BCmol/min",
            "76 \u03BCmol/min",
            "82 \u03BCmol/min"
          ],
          correctIndex: 1,
          explanation: "At pH 7.0, 30 \xB0C yields 56 and 40 \xB0C yields 76; the midpoint at 35 \xB0C is 66 \u03BCmol/min."
        }
      ]
    },
    {
      id: "gas-compression",
      code: "CHM-02",
      discipline: "Chemistry",
      title: "Krypton-Argon Chamber Compression",
      brief: "A sealed piston chamber compressed inert gas mixtures across volumes (Fig. 1), while strain gauges recorded wall stress vs. internal pressure at two temperatures (Fig. 2).",
      figure1: {
        kind: "graph",
        title: "Figure 1 \u2014 Gas Pressure vs. Chamber Volume",
        xLabel: "Chamber Volume",
        xUnit: "L",
        yLabel: "Gas Pressure",
        yUnit: "kPa",
        xMin: 1,
        xMax: 8,
        xStep: 1,
        yMin: 0,
        yMax: 240,
        yStep: 40,
        xDecimals: 1,
        yDecimals: 0,
        series: [
          {
            label: "2.0 mol",
            color: "#fbbf24",
            marker: "triangle",
            points: [
              { x: 2, y: 240 },
              { x: 3, y: 160 },
              { x: 4, y: 120 },
              { x: 6, y: 80 },
              { x: 8, y: 60 }
            ]
          },
          {
            label: "1.0 mol",
            color: "#38bdf8",
            marker: "circle",
            points: [
              { x: 1, y: 240 },
              { x: 2, y: 120 },
              { x: 4, y: 60 },
              { x: 6, y: 40 },
              { x: 8, y: 30 }
            ]
          },
          {
            label: "0.5 mol",
            color: "#34d399",
            marker: "square",
            points: [
              { x: 1, y: 120 },
              { x: 2, y: 60 },
              { x: 4, y: 30 },
              { x: 6, y: 20 },
              { x: 8, y: 15 }
            ]
          }
        ]
      },
      figure2: {
        kind: "graph",
        title: "Figure 2 \u2014 Wall Stress vs. Gas Pressure",
        xLabel: "Gas Pressure",
        xUnit: "kPa",
        yLabel: "Wall Stress",
        yUnit: "MPa",
        xMin: 0,
        xMax: 240,
        xStep: 60,
        yMin: 0,
        yMax: 100,
        yStep: 20,
        xDecimals: 0,
        yDecimals: 0,
        series: [
          {
            label: "450 K",
            color: "#f87171",
            marker: "diamond",
            points: [
              { x: 0, y: 0 },
              { x: 60, y: 24 },
              { x: 120, y: 48 },
              { x: 180, y: 72 },
              { x: 240, y: 96 }
            ]
          },
          {
            label: "298 K",
            color: "#38bdf8",
            marker: "circle",
            points: [
              { x: 0, y: 0 },
              { x: 60, y: 15 },
              { x: 120, y: 30 },
              { x: 180, y: 45 },
              { x: 240, y: 60 }
            ]
          }
        ]
      },
      questions: [
        {
          id: "chm2-q1",
          kind: "trend-interpolate",
          promptHtml: "Link <strong>Figures 1 &amp; 2</strong>: for <strong>1.0 mol</strong> compressed to <strong>2.0 L</strong>, what Wall Stress occurs at <strong>450 K</strong>?",
          choices: ["30 MPa", "48 MPa", "60 MPa", "72 MPa"],
          correctIndex: 1,
          explanation: "Fig. 1 shows 1.0 mol at 2.0 L = 120 kPa. Fig. 2 shows 120 kPa at 450 K = 48 MPa."
        },
        {
          id: "chm2-q2",
          kind: "flawed-conclusion",
          promptHtml: "Which conclusion is <strong>CONTRADICTED</strong> by Figures 1 and 2?",
          choices: [
            "Gas pressure varies inversely with chamber volume.",
            "Doubling moles at 4.0 L doubles gas pressure.",
            "Expanding volume from 2 L to 4 L increases wall stress.",
            "At 120 kPa, wall stress is higher at 450 K than at 298 K."
          ],
          correctIndex: 2,
          explanation: "Expanding volume reduces pressure (Fig. 1), which directly reduces wall stress (Fig. 2)."
        }
      ]
    },
    {
      id: "projectile-rail",
      code: "PHY-03",
      discipline: "Physics",
      title: "Pneumatic Rail Projectile Range",
      brief: "A pneumatic launcher fired spheres of three masses across launch angles at 6 bar (Fig. 1), then tested 0.5 kg spheres at 45\xB0 across pressures (Fig. 2).",
      figure1: {
        kind: "graph",
        title: "Figure 1 \u2014 Horizontal Range vs. Launch Angle",
        xLabel: "Launch Angle",
        xUnit: "\xB0",
        yLabel: "Horizontal Range",
        yUnit: "m",
        xMin: 15,
        xMax: 75,
        xStep: 15,
        yMin: 0,
        yMax: 100,
        yStep: 20,
        xDecimals: 0,
        yDecimals: 1,
        series: [
          {
            label: "0.2 kg",
            color: "#38bdf8",
            marker: "circle",
            points: [
              { x: 15, y: 38 },
              { x: 30, y: 68 },
              { x: 45, y: 82 },
              { x: 60, y: 64 },
              { x: 75, y: 32 }
            ]
          },
          {
            label: "0.5 kg",
            color: "#fbbf24",
            marker: "square",
            points: [
              { x: 15, y: 28 },
              { x: 30, y: 50 },
              { x: 45, y: 62 },
              { x: 60, y: 48 },
              { x: 75, y: 24 }
            ]
          },
          {
            label: "1.0 kg",
            color: "#a78bfa",
            marker: "triangle",
            points: [
              { x: 15, y: 18 },
              { x: 30, y: 34 },
              { x: 45, y: 42 },
              { x: 60, y: 34 },
              { x: 75, y: 16 }
            ]
          }
        ]
      },
      figure2: {
        kind: "table",
        title: "Figure 2 \u2014 0.5 kg Sphere Performance at 45\xB0",
        headers: ["Pressure", "Muzzle Speed", "Flight Time", "Peak Height"],
        rows: [
          ["4 bar", "18 m/s", "2.4 s", "7.1 m"],
          ["6 bar", "24 m/s", "3.2 s", "12.6 m"],
          ["8 bar", "30 m/s", "4.0 s", "19.6 m"],
          ["10 bar", "36 m/s", "4.8 s", "28.2 m"]
        ]
      },
      questions: [
        {
          id: "phy3-q1",
          kind: "variable-tag",
          promptHtml: "In Figure 1, tag the <strong>Independent Variable</strong> manipulated across the horizontal axis. <em>Tap the axis label on Fig. 1 or select below:</em>",
          choices: [
            "Launch Angle (\xB0)",
            "Horizontal Range (m)",
            "Flight Time (s)",
            "Peak Height (m)"
          ],
          correctIndex: 0,
          explanation: "Launch Angle (X-axis) is the manipulated independent variable.",
          axisFigure: 1,
          axisChoices: { xChoiceIndex: 0, yChoiceIndex: 1 }
        },
        {
          id: "phy3-q2",
          kind: "trend-interpolate",
          promptHtml: "Using Figure 2, interpolate the <strong>Flight Time at 45\xB0</strong> when Launch Pressure is <strong>7 bar</strong>.",
          choices: ["2.8 s", "3.4 s", "3.6 s", "4.4 s"],
          correctIndex: 2,
          explanation: "Flight time rises linearly by 0.8 s per 2 bar; halfway between 3.2 s (6 bar) and 4.0 s (8 bar) is 3.6 s."
        }
      ]
    },
    {
      id: "solute-dissolution",
      code: "CHM-04",
      discipline: "Chemistry",
      title: "Cryo-Salt Dissolution Kinetics",
      brief: "Chemists timed how long 5 g of medium cryo-salt took to dissolve across water temperatures and stirring speeds (Fig. 1), and tested crystal mesh sizes at 40 \xB0C / 200 RPM (Fig. 2).",
      figure1: {
        kind: "graph",
        title: "Figure 1 \u2014 Dissolving Time vs. Water Temperature",
        xLabel: "Water Temp",
        xUnit: "\xB0C",
        yLabel: "Dissolving Time",
        yUnit: "s",
        xMin: 10,
        xMax: 70,
        xStep: 15,
        yMin: 0,
        yMax: 150,
        yStep: 30,
        xDecimals: 0,
        yDecimals: 0,
        series: [
          {
            label: "0 RPM (Still)",
            color: "#f87171",
            marker: "triangle",
            points: [
              { x: 10, y: 140 },
              { x: 25, y: 110 },
              { x: 40, y: 82 },
              { x: 55, y: 58 },
              { x: 70, y: 40 }
            ]
          },
          {
            label: "200 RPM",
            color: "#38bdf8",
            marker: "circle",
            points: [
              { x: 10, y: 96 },
              { x: 25, y: 72 },
              { x: 40, y: 52 },
              { x: 55, y: 36 },
              { x: 70, y: 24 }
            ]
          },
          {
            label: "600 RPM",
            color: "#34d399",
            marker: "square",
            points: [
              { x: 10, y: 56 },
              { x: 25, y: 40 },
              { x: 40, y: 28 },
              { x: 55, y: 18 },
              { x: 70, y: 12 }
            ]
          }
        ]
      },
      figure2: {
        kind: "table",
        title: "Figure 2 \u2014 Crystal Mesh Size at 40 \xB0C, 200 RPM",
        headers: ["Mesh Size", "Surface Area", "Dissolving Time"],
        rows: [
          ["0.5 mm (Fine)", "120 cm\xB2/g", "26 s"],
          ["1.0 mm (Medium)", "60 cm\xB2/g", "52 s"],
          ["2.0 mm (Coarse)", "30 cm\xB2/g", "98 s"],
          ["4.0 mm (Granule)", "15 cm\xB2/g", "184 s"]
        ]
      },
      questions: [
        {
          id: "chm4-q1",
          kind: "trend-interpolate",
          promptHtml: "In Figure 1, identify the trend between <strong>Water Temp</strong> and <strong>Dissolving Time</strong>, and read the value at <strong>40 \xB0C / 200 RPM</strong>.",
          choices: [
            "Inverse trend; 52 s",
            "Direct trend; 52 s",
            "Inverse trend; 82 s",
            "Direct trend; 28 s"
          ],
          correctIndex: 0,
          explanation: "Higher temperature lowers dissolving time (inverse trend), reading exactly 52 s at 40 \xB0C / 200 RPM."
        },
        {
          id: "chm4-q2",
          kind: "flawed-conclusion",
          promptHtml: 'A student claims: <em>"Larger mesh crystals dissolve faster because they have greater surface area per gram."</em> Why is this claim flawed?',
          choices: [
            "Larger crystals have LESS surface area per gram and take LONGER to dissolve.",
            "Larger crystals have MORE surface area per gram, yet still dissolve slower.",
            "Crystal mesh size has no measurable effect on dissolving time.",
            "Only stirring speed alters dissolving time in both figures."
          ],
          correctIndex: 0,
          explanation: "Fig. 2 shows 4.0 mm granules drop to 15 cm\xB2/g surface area and take 184 s vs. 26 s for 0.5 mm."
        }
      ]
    },
    {
      id: "benthic-algae",
      code: "BIO-05",
      discipline: "Marine Biology",
      title: "Benthic Algae Oxygen Yield",
      brief: "Marine biologists tracked dissolved O\u2082 production across light wavelengths at two depths (Fig. 1) and measured underwater light penetration in clear vs. turbid columns (Fig. 2).",
      figure1: {
        kind: "graph",
        title: "Figure 1 \u2014 O\u2082 Output vs. Light Wavelength",
        xLabel: "Wavelength",
        xUnit: "nm",
        yLabel: "O\u2082 Output",
        yUnit: "mg/L\xB7h",
        xMin: 400,
        xMax: 700,
        xStep: 50,
        yMin: 0,
        yMax: 8,
        yStep: 2,
        xDecimals: 0,
        yDecimals: 1,
        series: [
          {
            label: "2 m Depth",
            color: "#34d399",
            marker: "circle",
            points: [
              { x: 400, y: 3.2 },
              { x: 450, y: 7.6 },
              { x: 500, y: 4.4 },
              { x: 550, y: 1.8 },
              { x: 600, y: 3.6 },
              { x: 650, y: 6.8 },
              { x: 700, y: 2.2 }
            ]
          },
          {
            label: "12 m Depth",
            color: "#38bdf8",
            marker: "square",
            points: [
              { x: 400, y: 2.4 },
              { x: 450, y: 5.4 },
              { x: 500, y: 3.2 },
              { x: 550, y: 1.2 },
              { x: 600, y: 1.4 },
              { x: 650, y: 1.8 },
              { x: 700, y: 0.4 }
            ]
          }
        ]
      },
      figure2: {
        kind: "graph",
        title: "Figure 2 \u2014 Light Intensity vs. Water Depth",
        xLabel: "Water Depth",
        xUnit: "m",
        yLabel: "Light Intensity",
        yUnit: "%",
        xMin: 0,
        xMax: 20,
        xStep: 4,
        yMin: 0,
        yMax: 100,
        yStep: 20,
        xDecimals: 0,
        yDecimals: 0,
        series: [
          {
            label: "Clear Water",
            color: "#38bdf8",
            marker: "circle",
            points: [
              { x: 0, y: 100 },
              { x: 4, y: 72 },
              { x: 8, y: 52 },
              { x: 12, y: 36 },
              { x: 16, y: 24 },
              { x: 20, y: 16 }
            ]
          },
          {
            label: "Turbid Water",
            color: "#fbbf24",
            marker: "triangle",
            points: [
              { x: 0, y: 100 },
              { x: 4, y: 42 },
              { x: 8, y: 18 },
              { x: 12, y: 8 },
              { x: 16, y: 3 },
              { x: 20, y: 1 }
            ]
          }
        ]
      },
      questions: [
        {
          id: "bio5-q1",
          kind: "trend-interpolate",
          promptHtml: "Trace Figure 2 to interpolate <strong>Light Intensity</strong> in <strong>Clear Water</strong> at a depth of <strong>10 m</strong>.",
          choices: ["13%", "36%", "44%", "58%"],
          correctIndex: 2,
          explanation: "In Clear Water, 8 m is 52% and 12 m is 36%; halfway at 10 m is 44%."
        },
        {
          id: "bio5-q2",
          kind: "flawed-conclusion",
          promptHtml: "Which conclusion is <strong>CONTRADICTED</strong> by Figures 1 and 2?",
          choices: [
            "At 2 m depth, O\u2082 output peaks near 450 nm and 650 nm.",
            "Green light (550 nm) yields minimal O\u2082 output at 2 m depth.",
            "At 12 m depth, red light (650 nm) outperforms blue light (450 nm).",
            "Turbid water dims light much faster with depth than clear water."
          ],
          correctIndex: 2,
          explanation: "At 12 m depth, 450 nm produces 5.4 mg/L\xB7h while 650 nm drops to only 1.8 mg/L\xB7h."
        }
      ]
    },
    {
      id: "solenoid-lift",
      code: "PHY-06",
      discipline: "Electromagnetism",
      title: "Flux-Core Solenoid Lift Force",
      brief: "Engineers measured magnetic lift force vs. coil current for three winding counts with a soft-iron core (Fig. 1), and compared four core alloys (Fig. 2).",
      figure1: {
        kind: "graph",
        title: "Figure 1 \u2014 Lift Force vs. Coil Current",
        xLabel: "Coil Current",
        xUnit: "A",
        yLabel: "Lift Force",
        yUnit: "N",
        xMin: 0,
        xMax: 10,
        xStep: 2,
        yMin: 0,
        yMax: 200,
        yStep: 40,
        xDecimals: 1,
        yDecimals: 0,
        series: [
          {
            label: "500 Turns",
            color: "#38bdf8",
            marker: "circle",
            points: [
              { x: 0, y: 0 },
              { x: 2, y: 40 },
              { x: 4, y: 80 },
              { x: 6, y: 120 },
              { x: 8, y: 160 },
              { x: 10, y: 200 }
            ]
          },
          {
            label: "250 Turns",
            color: "#fbbf24",
            marker: "square",
            points: [
              { x: 0, y: 0 },
              { x: 2, y: 20 },
              { x: 4, y: 40 },
              { x: 6, y: 60 },
              { x: 8, y: 80 },
              { x: 10, y: 100 }
            ]
          },
          {
            label: "100 Turns",
            color: "#a78bfa",
            marker: "triangle",
            points: [
              { x: 0, y: 0 },
              { x: 2, y: 8 },
              { x: 4, y: 16 },
              { x: 6, y: 24 },
              { x: 8, y: 32 },
              { x: 10, y: 40 }
            ]
          }
        ]
      },
      figure2: {
        kind: "table",
        title: "Figure 2 \u2014 Core Alloy Properties",
        headers: ["Core Alloy", "Rel. Permeability", "Saturation", "Heat Rise"],
        rows: [
          ["Air Core", "1", "None", "1.2 \xB0C/min"],
          ["Ferrite", "640", "5.0 A", "2.4 \xB0C/min"],
          ["Soft Iron", "2,000", "8.5 A", "4.1 \xB0C/min"],
          ["Permalloy", "8,000", "6.0 A", "3.3 \xB0C/min"]
        ]
      },
      questions: [
        {
          id: "phy6-q1",
          kind: "variable-tag",
          promptHtml: "In Figure 1, tag the <strong>Dependent Variable</strong> that responds to coil current. <em>Tap the axis label on Fig. 1 or select below:</em>",
          choices: [
            "Lift Force (N)",
            "Coil Current (A)",
            "Relative Permeability",
            "Heat Rise (\xB0C/min)"
          ],
          correctIndex: 0,
          explanation: "Lift Force (Y-axis) is the measured output produced by varying coil current.",
          axisFigure: 1,
          axisChoices: { xChoiceIndex: 1, yChoiceIndex: 0 }
        },
        {
          id: "phy6-q2",
          kind: "trend-interpolate",
          promptHtml: "Trace Figure 1 to interpolate the <strong>Lift Force</strong> of the <strong>250-Turn</strong> coil at <strong>7.0 A</strong>.",
          choices: ["28 N", "70 N", "110 N", "140 N"],
          correctIndex: 1,
          explanation: "The 250-Turn coil scales linearly at 10 N/A: 7.0 A \xD7 10 N/A = 70 N."
        }
      ]
    },
    {
      id: "aerosol-albedo",
      code: "ATM-07",
      discipline: "Atmospheric Science",
      title: "Stratospheric Aerosol Albedo Cooling",
      brief: "Climate models simulated global surface cooling vs. aerosol optical depth for two particle radii (Fig. 1) and tracked residence time by injection altitude (Fig. 2).",
      figure1: {
        kind: "graph",
        title: "Figure 1 \u2014 Surface Cooling vs. Optical Depth",
        xLabel: "Optical Depth",
        xUnit: "\u03C4",
        yLabel: "Surface Cooling",
        yUnit: "\u0394\xB0C",
        xMin: 0,
        xMax: 0.5,
        xStep: 0.1,
        yMin: 0,
        yMax: 2,
        yStep: 0.4,
        xDecimals: 2,
        yDecimals: 2,
        series: [
          {
            label: "0.2 \u03BCm Radius",
            color: "#38bdf8",
            marker: "circle",
            points: [
              { x: 0, y: 0 },
              { x: 0.1, y: 0.4 },
              { x: 0.2, y: 0.8 },
              { x: 0.3, y: 1.2 },
              { x: 0.4, y: 1.6 },
              { x: 0.5, y: 2 }
            ]
          },
          {
            label: "1.0 \u03BCm Radius",
            color: "#fbbf24",
            marker: "square",
            points: [
              { x: 0, y: 0 },
              { x: 0.1, y: 0.15 },
              { x: 0.2, y: 0.3 },
              { x: 0.3, y: 0.45 },
              { x: 0.4, y: 0.6 },
              { x: 0.5, y: 0.75 }
            ]
          }
        ]
      },
      figure2: {
        kind: "table",
        title: "Figure 2 \u2014 Injection Altitude Dispersion",
        headers: ["Altitude", "Residence Time", "Latitudinal Spread"],
        rows: [
          ["12 km", "3 months", "25\xB0"],
          ["18 km", "14 months", "65\xB0"],
          ["24 km", "26 months", "120\xB0"],
          ["30 km", "34 months", "160\xB0"]
        ]
      },
      questions: [
        {
          id: "atm7-q1",
          kind: "trend-interpolate",
          promptHtml: "Trace Figure 1 to interpolate <strong>Surface Cooling</strong> at an Optical Depth of <strong>0.35</strong> for <strong>0.2 \u03BCm</strong> particles.",
          choices: ["0.53 \u0394\xB0C", "1.00 \u0394\xB0C", "1.40 \u0394\xB0C", "1.80 \u0394\xB0C"],
          correctIndex: 2,
          explanation: "For 0.2 \u03BCm particles, cooling is 1.20 \u0394\xB0C at 0.30 and 1.60 \u0394\xB0C at 0.40, giving 1.40 \u0394\xB0C at 0.35."
        },
        {
          id: "atm7-q2",
          kind: "flawed-conclusion",
          promptHtml: "Which conclusion is <strong>CONTRADICTED</strong> by Figures 1 and 2?",
          choices: [
            "0.2 \u03BCm aerosols cool more per unit optical depth than 1.0 \u03BCm aerosols.",
            "Higher injection altitude yields longer atmospheric residence time.",
            "1.0 \u03BCm aerosols at 0.4 \u03C4 cool more than 0.2 \u03BCm aerosols at 0.2 \u03C4.",
            "Injections at 24 km spread wider in latitude than injections at 18 km."
          ],
          correctIndex: 2,
          explanation: "1.0 \u03BCm at 0.4 \u03C4 yields only 0.60 \u0394\xB0C, whereas 0.2 \u03BCm at 0.2 \u03C4 yields 0.80 \u0394\xB0C."
        }
      ]
    },
    {
      id: "zinc-air-cell",
      code: "ELC-08",
      discipline: "Electrochemistry",
      title: "Zinc-Air Cell Discharge Curve",
      brief: "Lab tests logged cell voltage over 12 hours under three load resistances (Fig. 1) and measured KOH electrolyte conductivity across molarities at 25 \xB0C (Fig. 2).",
      figure1: {
        kind: "graph",
        title: "Figure 1 \u2014 Cell Voltage vs. Discharge Time",
        xLabel: "Discharge Time",
        xUnit: "h",
        yLabel: "Cell Voltage",
        yUnit: "V",
        xMin: 0,
        xMax: 12,
        xStep: 2,
        yMin: 0,
        yMax: 1.6,
        yStep: 0.4,
        xDecimals: 1,
        yDecimals: 2,
        series: [
          {
            label: "50 \u03A9 Load",
            color: "#34d399",
            marker: "circle",
            points: [
              { x: 0, y: 1.42 },
              { x: 2, y: 1.38 },
              { x: 4, y: 1.35 },
              { x: 6, y: 1.32 },
              { x: 8, y: 1.28 },
              { x: 10, y: 1.2 },
              { x: 12, y: 0.98 }
            ]
          },
          {
            label: "25 \u03A9 Load",
            color: "#38bdf8",
            marker: "square",
            points: [
              { x: 0, y: 1.4 },
              { x: 2, y: 1.32 },
              { x: 4, y: 1.26 },
              { x: 6, y: 1.18 },
              { x: 8, y: 1.02 },
              { x: 10, y: 0.72 },
              { x: 12, y: 0.4 }
            ]
          },
          {
            label: "10 \u03A9 Load",
            color: "#f87171",
            marker: "triangle",
            points: [
              { x: 0, y: 1.36 },
              { x: 2, y: 1.18 },
              { x: 4, y: 0.96 },
              { x: 6, y: 0.64 },
              { x: 8, y: 0.3 },
              { x: 10, y: 0.14 },
              { x: 12, y: 0.08 }
            ]
          }
        ]
      },
      figure2: {
        kind: "graph",
        title: "Figure 2 \u2014 Electrolyte Conductivity vs. KOH Molarity",
        xLabel: "KOH Molarity",
        xUnit: "M",
        yLabel: "Conductivity",
        yUnit: "mS/cm",
        xMin: 1,
        xMax: 8,
        xStep: 1,
        yMin: 100,
        yMax: 700,
        yStep: 150,
        xDecimals: 1,
        yDecimals: 0,
        series: [
          {
            label: "25 \xB0C KOH",
            color: "#a78bfa",
            marker: "diamond",
            points: [
              { x: 1, y: 180 },
              { x: 2, y: 340 },
              { x: 3, y: 470 },
              { x: 4, y: 560 },
              { x: 5, y: 610 },
              { x: 6, y: 630 },
              { x: 7, y: 600 },
              { x: 8, y: 540 }
            ]
          }
        ]
      },
      questions: [
        {
          id: "elc8-q1",
          kind: "variable-tag",
          promptHtml: "In Figure 2, tag the <strong>Independent Variable</strong> varied across trials on the horizontal axis. <em>Tap the axis label on Fig. 2 or select below:</em>",
          choices: [
            "KOH Molarity (M)",
            "Conductivity (mS/cm)",
            "Cell Voltage (V)",
            "Discharge Time (h)"
          ],
          correctIndex: 0,
          explanation: "KOH Molarity (X-axis in Fig. 2) is the independent variable manipulated across electrolyte trials.",
          axisFigure: 2,
          axisChoices: { xChoiceIndex: 0, yChoiceIndex: 1 }
        },
        {
          id: "elc8-q2",
          kind: "flawed-conclusion",
          promptHtml: "Which conclusion is <strong>CONTRADICTED</strong> by Figures 1 and 2?",
          choices: [
            "A 50 \u03A9 load sustains cell voltage longer than a 10 \u03A9 load.",
            "Electrolyte conductivity peaks near 6 M KOH.",
            "Increasing KOH above 6 M keeps raising conductivity.",
            "Under a 25 \u03A9 load, voltage falls below 1.0 V between 8 h and 10 h."
          ],
          correctIndex: 2,
          explanation: "Fig. 2 shows conductivity peaks at 630 mS/cm (6 M) and declines to 540 mS/cm at 8 M."
        }
      ]
    }
  ];

  // src/graphRenderer.ts
  var GraphRenderer = class {
    canvas;
    ctx;
    figure = null;
    width = 400;
    height = 240;
    reveal = 1;
    crosshair = { active: false, px: 0, py: 0, dataX: 0, dataY: 0 };
    axisInteractive = false;
    hoveredAxis = null;
    xLabelRect = { x: 0, y: 0, w: 0, h: 0 };
    yLabelRect = { x: 0, y: 0, w: 0, h: 0 };
    plotRect = { x: 56, y: 26, w: 300, h: 160 };
    onAxisTap;
    onTraceMove;
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Failed to get 2D context for graph canvas");
      this.ctx = ctx;
      this.onAxisTap = callbacks?.onAxisTap;
      this.onTraceMove = callbacks?.onTraceMove;
      this.bindEvents();
      this.resize();
    }
    setFigure(fig) {
      this.figure = fig;
      this.reveal = 0;
      this.crosshair.active = false;
      this.hoveredAxis = null;
      this.resize();
      this.render();
    }
    setAxisInteractive(enabled) {
      this.axisInteractive = enabled;
      if (!enabled) this.hoveredAxis = null;
    }
    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = rect.width;
      this.height = rect.height;
      this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
      this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    update(dt) {
      if (this.reveal < 1) {
        this.reveal = Math.min(1, this.reveal + dt * 3.2);
      }
    }
    bindEvents() {
      const getLocal = (ev) => {
        const rect = this.canvas.getBoundingClientRect();
        const isTouch = ev.pointerType === "touch";
        const x = ev.clientX - rect.left;
        const y = ev.clientY - rect.top - (isTouch ? 18 : 0);
        return { x, y, rawX: ev.clientX - rect.left, rawY: ev.clientY - rect.top };
      };
      this.canvas.addEventListener("pointerdown", (ev) => {
        if (!this.figure) return;
        const { x, y, rawX, rawY } = getLocal(ev);
        if (this.axisInteractive) {
          if (this.hitRect(rawX, rawY, this.xLabelRect)) {
            this.onAxisTap?.("x");
            return;
          }
          if (this.hitRect(rawX, rawY, this.yLabelRect)) {
            this.onAxisTap?.("y");
            return;
          }
        }
        this.updateCrosshair(x, y);
      });
      this.canvas.addEventListener("pointermove", (ev) => {
        if (!this.figure) return;
        const { x, y, rawX, rawY } = getLocal(ev);
        if (this.axisInteractive) {
          if (this.hitRect(rawX, rawY, this.xLabelRect)) {
            this.hoveredAxis = "x";
          } else if (this.hitRect(rawX, rawY, this.yLabelRect)) {
            this.hoveredAxis = "y";
          } else {
            this.hoveredAxis = null;
          }
        } else {
          this.hoveredAxis = null;
        }
        this.updateCrosshair(x, y);
      });
      this.canvas.addEventListener("pointerleave", () => {
        this.crosshair.active = false;
        this.hoveredAxis = null;
      });
    }
    hitRect(x, y, r) {
      return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    }
    updateCrosshair(px, py) {
      const fig = this.figure;
      if (!fig) return;
      const p = this.plotRect;
      if (px >= p.x - 4 && px <= p.x + p.w + 4 && py >= p.y - 4 && py <= p.y + p.h + 4) {
        const clampedX = Math.max(p.x, Math.min(p.x + p.w, px));
        const clampedY = Math.max(p.y, Math.min(p.y + p.h, py));
        const normX = (clampedX - p.x) / p.w;
        const normY = 1 - (clampedY - p.y) / p.h;
        const dataX = fig.xMin + normX * (fig.xMax - fig.xMin);
        const dataY = fig.yMin + normY * (fig.yMax - fig.yMin);
        this.crosshair = {
          active: true,
          px: clampedX,
          py: clampedY,
          dataX,
          dataY
        };
        this.onTraceMove?.(dataX, dataY);
      } else {
        this.crosshair.active = false;
      }
    }
    interpolateSeriesY(series, xVal) {
      const pts = series.points;
      if (pts.length === 0) return null;
      if (xVal < pts[0].x || xVal > pts[pts.length - 1].x) return null;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (xVal >= a.x && xVal <= b.x) {
          const span = b.x - a.x;
          if (span === 0) return a.y;
          const t = (xVal - a.x) / span;
          return a.y + (b.y - a.y) * t;
        }
      }
      return pts[pts.length - 1].y;
    }
    render() {
      const fig = this.figure;
      const { ctx, width: w, height: h } = this;
      ctx.clearRect(0, 0, w, h);
      if (!fig || w < 40 || h < 40) return;
      const compact = h < 175 || w < 340;
      const padLeft = compact ? 52 : 62;
      const padRight = 16;
      const padTop = compact ? 22 : 26;
      const padBottom = compact ? 36 : 42;
      const plotW = Math.max(40, w - padLeft - padRight);
      const plotH = Math.max(40, h - padTop - padBottom);
      this.plotRect = { x: padLeft, y: padTop, w: plotW, h: plotH };
      const toX = (val) => padLeft + (val - fig.xMin) / (fig.xMax - fig.xMin) * plotW;
      const toY = (val) => padTop + (1 - (val - fig.yMin) / (fig.yMax - fig.yMin)) * plotH;
      ctx.fillStyle = "rgba(7, 13, 24, 0.78)";
      ctx.fillRect(padLeft, padTop, plotW, plotH);
      ctx.font = `${compact ? 10 : 11}px "Space Mono", monospace`;
      ctx.textBaseline = "middle";
      const xCount = Math.round((fig.xMax - fig.xMin) / fig.xStep);
      for (let i = 0; i <= xCount; i++) {
        const val = fig.xMin + i * fig.xStep;
        const x = toX(val);
        ctx.strokeStyle = i === 0 ? "rgba(56, 189, 248, 0.42)" : "rgba(56, 189, 248, 0.12)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + plotH);
        ctx.stroke();
        ctx.fillStyle = "#8fa9c4";
        ctx.textAlign = "center";
        const label = Number.isInteger(val) ? String(val) : val.toFixed(1);
        ctx.fillText(label, x, padTop + plotH + 11);
      }
      const yCount = Math.round((fig.yMax - fig.yMin) / fig.yStep);
      for (let i = 0; i <= yCount; i++) {
        const val = fig.yMin + i * fig.yStep;
        const y = toY(val);
        ctx.strokeStyle = i === 0 ? "rgba(56, 189, 248, 0.42)" : "rgba(56, 189, 248, 0.12)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();
        ctx.fillStyle = "#8fa9c4";
        ctx.textAlign = "right";
        const label = Number.isInteger(val) ? String(val) : val.toFixed(1);
        ctx.fillText(label, padLeft - 7, y);
      }
      ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(padLeft, padTop, plotW, plotH);
      let legX = padLeft + 6;
      const legY = padTop - (compact ? 11 : 13);
      ctx.font = `700 ${compact ? 10 : 11}px "Chakra Petch", sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      for (const s of fig.series) {
        ctx.fillStyle = s.color;
        ctx.fillRect(legX, legY - 3, 12, 6);
        legX += 16;
        ctx.fillStyle = "#d7e8fa";
        ctx.fillText(s.label, legX, legY);
        legX += ctx.measureText(s.label).width + 14;
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft - 4, padTop - 4, plotW * this.reveal + 8, plotH + 8);
      ctx.clip();
      for (const s of fig.series) {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2.4;
        ctx.lineJoin = "round";
        ctx.beginPath();
        s.points.forEach((pt, idx) => {
          const sx = toX(pt.x);
          const sy = toY(pt.y);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
        for (const pt of s.points) {
          const sx = toX(pt.x);
          const sy = toY(pt.y);
          this.drawMarker(sx, sy, s.marker, s.color, 4);
        }
      }
      ctx.restore();
      const xText = `${fig.xLabel} (${fig.xUnit})`;
      const yText = `${fig.yLabel} (${fig.yUnit})`;
      ctx.font = `700 ${compact ? 10.5 : 11.5}px "Chakra Petch", sans-serif`;
      const xTextW = ctx.measureText(xText).width;
      this.xLabelRect = {
        x: padLeft + plotW * 0.5 - xTextW * 0.5 - 12,
        y: padTop + plotH + (compact ? 18 : 22),
        w: xTextW + 24,
        h: 18
      };
      this.yLabelRect = {
        x: 2,
        y: padTop + plotH * 0.5 - 64,
        w: 22,
        h: 128
      };
      if (this.axisInteractive) {
        const hovered = this.hoveredAxis === "x";
        ctx.fillStyle = hovered ? "rgba(0, 229, 255, 0.28)" : "rgba(167, 139, 250, 0.16)";
        ctx.strokeStyle = hovered ? "#00e5ff" : "rgba(196, 181, 253, 0.72)";
        ctx.lineWidth = hovered ? 1.8 : 1.2;
        this.roundRect(this.xLabelRect.x, this.xLabelRect.y, this.xLabelRect.w, this.xLabelRect.h, 5);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = this.axisInteractive ? "#e9d5ff" : "#bdd4ea";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(xText, padLeft + plotW * 0.5, this.xLabelRect.y + this.xLabelRect.h * 0.5);
      ctx.save();
      if (this.axisInteractive) {
        const hovered = this.hoveredAxis === "y";
        ctx.fillStyle = hovered ? "rgba(0, 229, 255, 0.28)" : "rgba(167, 139, 250, 0.16)";
        ctx.strokeStyle = hovered ? "#00e5ff" : "rgba(196, 181, 253, 0.72)";
        ctx.lineWidth = hovered ? 1.8 : 1.2;
        this.roundRect(this.yLabelRect.x, this.yLabelRect.y, this.yLabelRect.w, this.yLabelRect.h, 5);
        ctx.fill();
        ctx.stroke();
      }
      ctx.translate(13, padTop + plotH * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = this.axisInteractive ? "#e9d5ff" : "#bdd4ea";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(yText, 0, 0);
      ctx.restore();
      if (this.crosshair.active) {
        const { px, py, dataX, dataY } = this.crosshair;
        ctx.save();
        ctx.strokeStyle = "rgba(0, 229, 255, 0.32)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px, padTop);
        ctx.lineTo(px, padTop + plotH);
        ctx.moveTo(padLeft, py);
        ctx.lineTo(padLeft + plotW, py);
        ctx.stroke();
        ctx.strokeStyle = "#00e5ff";
        ctx.lineWidth = 1.3;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(px, padTop);
        ctx.lineTo(px, padTop + plotH);
        ctx.moveTo(padLeft, py);
        ctx.lineTo(padLeft + plotW, py);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "#00e5ff";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.stroke();
        const seriesReadouts = [];
        for (const s of fig.series) {
          const interpY = this.interpolateSeriesY(s, dataX);
          if (interpY !== null) {
            const sy = toY(interpY);
            ctx.fillStyle = "#071322";
            ctx.strokeStyle = s.color;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(px, sy, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            seriesReadouts.push({ label: s.label, color: s.color, y: interpY });
          }
        }
        const xDec = fig.xDecimals ?? 1;
        const yDec = fig.yDecimals ?? 1;
        const xReadout = `${dataX.toFixed(xDec)} ${fig.xUnit}`;
        const yReadout = `${dataY.toFixed(yDec)}`;
        ctx.font = '700 10.5px "Space Mono", monospace';
        const xPillW = Math.max(54, ctx.measureText(xReadout).width + 12);
        const xPillX = Math.max(padLeft, Math.min(padLeft + plotW - xPillW, px - xPillW * 0.5));
        const xPillY = padTop + plotH + 2;
        ctx.fillStyle = "#041d2e";
        ctx.strokeStyle = "#00e5ff";
        ctx.lineWidth = 1.2;
        this.roundRect(xPillX, xPillY, xPillW, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#00e5ff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(xReadout, xPillX + xPillW * 0.5, xPillY + 9);
        const yPillW = Math.max(40, ctx.measureText(yReadout).width + 10);
        const yPillX = Math.max(2, padLeft - yPillW - 3);
        const yPillY = Math.max(padTop, Math.min(padTop + plotH - 18, py - 9));
        ctx.fillStyle = "#041d2e";
        ctx.strokeStyle = "#00e5ff";
        this.roundRect(yPillX, yPillY, yPillW, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#00e5ff";
        ctx.textAlign = "center";
        ctx.fillText(yReadout, yPillX + yPillW * 0.5, yPillY + 9);
        if (seriesReadouts.length > 0 && !compact) {
          const boxW = 148;
          const boxH = 14 + seriesReadouts.length * 14;
          const onLeft = px > padLeft + plotW * 0.55;
          const bx = onLeft ? padLeft + 8 : padLeft + plotW - boxW - 8;
          const by = padTop + 8;
          ctx.fillStyle = "rgba(6, 16, 30, 0.88)";
          ctx.strokeStyle = "rgba(0, 229, 255, 0.45)";
          ctx.lineWidth = 1;
          this.roundRect(bx, by, boxW, boxH, 6);
          ctx.fill();
          ctx.stroke();
          ctx.font = '700 10px "Space Mono", monospace';
          ctx.textAlign = "left";
          seriesReadouts.forEach((sr, idx) => {
            const ry = by + 11 + idx * 14;
            ctx.fillStyle = sr.color;
            ctx.fillRect(bx + 7, ry - 3, 6, 6);
            ctx.fillStyle = "#e5f2ff";
            ctx.fillText(`${sr.label}: ${sr.y.toFixed(yDec)}`, bx + 17, ry);
          });
        }
        ctx.restore();
      }
    }
    drawMarker(x, y, shape, color, r) {
      const ctx = this.ctx;
      ctx.fillStyle = color;
      ctx.strokeStyle = "#07111e";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (shape === "circle") {
        ctx.arc(x, y, r, 0, Math.PI * 2);
      } else if (shape === "square") {
        ctx.rect(x - r, y - r, r * 2, r * 2);
      } else if (shape === "triangle") {
        ctx.moveTo(x, y - r - 1);
        ctx.lineTo(x + r + 1, y + r);
        ctx.lineTo(x - r - 1, y + r);
        ctx.closePath();
      } else {
        ctx.moveTo(x, y - r - 1);
        ctx.lineTo(x + r + 1, y);
        ctx.lineTo(x, y + r + 1);
        ctx.lineTo(x - r - 1, y);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
    }
    roundRect(x, y, w, h, r) {
      const ctx = this.ctx;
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
  var QUESTION_TIME_LIMIT = 20;
  var BLUE_CONFIRM_DURATION = 0.28;
  var FEEDBACK_CORRECT_DURATION = 0.95;
  var FEEDBACK_WRONG_DURATION = 1.25;
  var TIMEOUT_PENALTY = 50;
  var DEFAULT_RECORD = {
    bestScore: 0,
    bestAccuracy: 0,
    sprintsCompleted: 0
  };
  var GraphTraceSprintApp = class {
    ambient;
    audio;
    fig1Graph;
    fig2Graph;
    items = [];
    record = { ...DEFAULT_RECORD };
    screen = "title";
    paused = false;
    currentIndex = 0;
    score = 0;
    streak = 0;
    bestStreak = 0;
    correctCount = 0;
    answeredCount = 0;
    timeouts = 0;
    timeRemaining = QUESTION_TIME_LIMIT;
    lastTickSecond = 6;
    phase = "answering";
    phaseTimer = 0;
    selectedChoice = -1;
    activeTab = 1;
    lastTrace = { x: 0, y: 0 };
    skills = {
      "variable-tag": { correct: 0, total: 0 },
      "trend-interpolate": { correct: 0, total: 0 },
      "flawed-conclusion": { correct: 0, total: 0 }
    };
    // DOM elements
    titleScreen = document.getElementById("title-screen");
    playScreen = document.getElementById("play-screen");
    summaryScreen = document.getElementById("summary-screen");
    titleBestBadge = document.getElementById("title-best-badge");
    titleControlHint = document.getElementById("title-control-hint");
    btnStart = document.getElementById("btn-start");
    btnPlayAgain = document.getElementById("btn-play-again");
    btnMute = document.getElementById("btn-mute");
    hudDossier = document.getElementById("hud-dossier");
    hudScore = document.getElementById("hud-score");
    hudStreak = document.getElementById("hud-streak");
    hudAccuracy = document.getElementById("hud-accuracy");
    hudTimerText = document.getElementById("hud-timer-text");
    hudTimerFill = document.getElementById("hud-timer-fill");
    dossierCode = document.getElementById("dossier-code");
    dossierTitle = document.getElementById("dossier-title");
    tabFig1 = document.getElementById("tab-fig1");
    tabFig2 = document.getElementById("tab-fig2");
    fig1Card = document.getElementById("fig1-card");
    fig2Card = document.getElementById("fig2-card");
    fig1Title = document.getElementById("fig1-title");
    fig1Tip = document.getElementById("fig1-tip");
    fig2Title = document.getElementById("fig2-title");
    fig2Tip = document.getElementById("fig2-tip");
    fig2GraphStage = document.getElementById("fig2-graph-stage");
    fig2TableStage = document.getElementById("fig2-table-stage");
    qTypeBadge = document.getElementById("q-type-badge");
    qCounter = document.getElementById("q-counter");
    qBrief = document.getElementById("q-brief");
    qPrompt = document.getElementById("q-prompt");
    choicesList = document.getElementById("choices-list");
    feedbackBar = document.getElementById("feedback-bar");
    feedbackText = document.getElementById("feedback-text");
    feedbackDelta = document.getElementById("feedback-delta");
    summaryRank = document.getElementById("summary-rank");
    sumScore = document.getElementById("sum-score");
    sumBest = document.getElementById("sum-best");
    sumAccuracy = document.getElementById("sum-accuracy");
    sumStreak = document.getElementById("sum-streak");
    sumSkillVar = document.getElementById("sum-skill-var");
    sumSkillTrend = document.getElementById("sum-skill-trend");
    sumSkillFlawed = document.getElementById("sum-skill-flawed");
    sumTimeouts = document.getElementById("sum-timeouts");
    choiceButtons = [];
    prevGamepadButtons = [];
    lastRafTime = 0;
    constructor() {
      for (let dIdx = 0; dIdx < DOSSIERS.length; dIdx++) {
        const dossier = DOSSIERS[dIdx];
        for (const q of dossier.questions) {
          this.items.push({ dossierIndex: dIdx, dossier, question: q });
        }
      }
      const ambientCanvas = document.getElementById("ambient-canvas");
      const fig1Canvas = document.getElementById("fig1-canvas");
      const fig2Canvas = document.getElementById("fig2-canvas");
      this.ambient = new AmbientLabCanvas(ambientCanvas);
      this.audio = new LabAudio();
      this.fig1Graph = new GraphRenderer(fig1Canvas, {
        onAxisTap: (axis) => this.handleAxisTap(1, axis),
        onTraceMove: (x, y) => {
          this.lastTrace = { x, y };
        }
      });
      this.fig2Graph = new GraphRenderer(fig2Canvas, {
        onAxisTap: (axis) => this.handleAxisTap(2, axis),
        onTraceMove: (x, y) => {
          this.lastTrace = { x, y };
        }
      });
      this.adaptInputCopy();
      this.bindUI();
      this.loadPersistentRecord();
      this.registerWindowHandle();
      this.syncMuteButton();
      window.addEventListener("resize", () => this.handleResize());
      document.fonts?.ready.then(() => {
        this.handleResize();
        this.fig1Graph.render();
        this.fig2Graph.render();
      });
      this.lastRafTime = performance.now();
      requestAnimationFrame((now) => this.loop(now));
    }
    adaptInputCopy() {
      const isCoarse = window.matchMedia?.("(pointer: coarse)").matches;
      if (isCoarse) {
        this.titleControlHint.textContent = "Drag on graphs to trace \u2022 Tap any choice to lock in";
        this.fig1Tip.textContent = "Drag finger to trace";
      } else {
        this.titleControlHint.textContent = "Hover graphs to trace \u2022 Click choices or press keys 1\u20134";
        this.fig1Tip.textContent = "Hover cursor to trace";
      }
    }
    async loadPersistentRecord() {
      try {
        const loaded = await loadState("graph_trace_record", DEFAULT_RECORD);
        if (loaded && typeof loaded === "object") {
          this.record = {
            bestScore: Number.isFinite(loaded.bestScore) ? loaded.bestScore : 0,
            bestAccuracy: Number.isFinite(loaded.bestAccuracy) ? loaded.bestAccuracy : 0,
            sprintsCompleted: Number.isFinite(loaded.sprintsCompleted) ? loaded.sprintsCompleted : 0
          };
        }
      } catch {
        this.record = { ...DEFAULT_RECORD };
      }
      this.titleBestBadge.textContent = `BEST: ${this.record.bestScore} PTS`;
    }
    async persistRecord() {
      try {
        await saveState("graph_trace_record", this.record);
      } catch {
      }
    }
    bindUI() {
      this.btnStart.addEventListener("click", () => {
        this.audio.unlockAndStart();
        this.startSprint();
      });
      this.btnPlayAgain.addEventListener("click", () => {
        this.audio.unlockAndStart();
        this.startSprint();
      });
      this.btnMute.addEventListener("click", () => {
        this.audio.unlockAndStart();
        this.audio.toggleMute();
        this.syncMuteButton();
      });
      this.tabFig1.addEventListener("click", () => this.setActiveTab(1));
      this.tabFig2.addEventListener("click", () => this.setActiveTab(2));
      window.addEventListener("keydown", (ev) => {
        if (ev.repeat) return;
        const key = ev.key.toLowerCase();
        if (key === "m") {
          this.audio.unlockAndStart();
          this.audio.toggleMute();
          this.syncMuteButton();
          return;
        }
        if (this.screen === "title" && (key === "enter" || key === " ")) {
          ev.preventDefault();
          this.audio.unlockAndStart();
          this.startSprint();
          return;
        }
        if (this.screen === "gameover" && (key === "enter" || key === " ")) {
          ev.preventDefault();
          this.audio.unlockAndStart();
          this.startSprint();
          return;
        }
        if (this.screen === "playing" && this.phase === "answering") {
          const map = {
            "1": 0,
            a: 0,
            "2": 1,
            b: 1,
            "3": 2,
            c: 2,
            "4": 3,
            d: 3
          };
          if (key in map) {
            this.audio.unlockAndStart();
            this.selectChoice(map[key]);
          }
        }
      });
    }
    syncMuteButton() {
      const muted = this.audio.isMuted();
      this.btnMute.textContent = muted ? "SFX OFF" : "SFX ON";
    }
    handleResize() {
      this.ambient.resize();
      this.fig1Graph.resize();
      this.fig2Graph.resize();
      this.fig1Graph.render();
      this.fig2Graph.render();
    }
    setActiveTab(tab) {
      this.activeTab = tab;
      this.tabFig1.classList.toggle("active", tab === 1);
      this.tabFig2.classList.toggle("active", tab === 2);
      this.fig1Card.classList.toggle("tab-hidden", tab !== 1);
      this.fig2Card.classList.toggle("tab-hidden", tab !== 2);
      requestAnimationFrame(() => {
        this.fig1Graph.resize();
        this.fig2Graph.resize();
        this.fig1Graph.render();
        this.fig2Graph.render();
      });
    }
    setScreen(next) {
      this.screen = next;
      this.titleScreen.classList.toggle("active", next === "title");
      this.playScreen.classList.toggle("active", next === "playing");
      this.summaryScreen.classList.toggle("active", next === "gameover");
    }
    startSprint() {
      this.currentIndex = 0;
      this.score = 0;
      this.streak = 0;
      this.bestStreak = 0;
      this.correctCount = 0;
      this.answeredCount = 0;
      this.timeouts = 0;
      this.skills = {
        "variable-tag": { correct: 0, total: 0 },
        "trend-interpolate": { correct: 0, total: 0 },
        "flawed-conclusion": { correct: 0, total: 0 }
      };
      this.setScreen("playing");
      this.loadQuestion(0);
      this.audio.playNext();
    }
    loadQuestion(index) {
      if (index >= this.items.length) {
        this.finishSprint();
        return;
      }
      const prevDossierId = index > 0 ? this.items[index - 1].dossier.id : null;
      const item = this.items[index];
      const { dossier, question } = item;
      this.currentIndex = index;
      this.timeRemaining = QUESTION_TIME_LIMIT;
      this.lastTickSecond = 6;
      this.phase = "answering";
      this.phaseTimer = 0;
      this.selectedChoice = -1;
      this.dossierCode.textContent = dossier.code;
      this.dossierTitle.textContent = dossier.title;
      this.qBrief.textContent = dossier.brief;
      this.qCounter.textContent = `Q ${index + 1} / ${this.items.length}`;
      this.qPrompt.innerHTML = question.promptHtml;
      this.qTypeBadge.className = `q-type-badge ${question.kind}`;
      if (question.kind === "variable-tag") {
        this.qTypeBadge.textContent = "VARIABLE TAGGING";
      } else if (question.kind === "trend-interpolate") {
        this.qTypeBadge.textContent = "TREND & INTERPOLATION";
      } else {
        this.qTypeBadge.textContent = "SPOT FLAWED CONCLUSION";
      }
      if (prevDossierId !== dossier.id) {
        this.fig1Title.textContent = dossier.figure1.title;
        this.fig1Graph.setFigure(dossier.figure1);
        this.fig2Title.textContent = dossier.figure2.title;
        if (dossier.figure2.kind === "graph") {
          this.fig2GraphStage.style.display = "block";
          this.fig2TableStage.style.display = "none";
          this.fig2Tip.textContent = "Trace linked graph";
          this.fig2Graph.setFigure(dossier.figure2);
        } else {
          this.fig2GraphStage.style.display = "none";
          this.fig2TableStage.style.display = "flex";
          this.fig2Tip.textContent = "Linked lab table";
          this.fig2Graph.setFigure(null);
          this.renderTable(dossier.figure2);
        }
      }
      const isFig1Axis = question.kind === "variable-tag" && question.axisFigure === 1;
      const isFig2Axis = question.kind === "variable-tag" && question.axisFigure === 2;
      this.fig1Graph.setAxisInteractive(isFig1Axis);
      this.fig2Graph.setAxisInteractive(isFig2Axis);
      this.fig1Card.classList.toggle("axis-target-active", isFig1Axis);
      this.fig2Card.classList.toggle("axis-target-active", isFig2Axis);
      if (isFig2Axis || question.promptHtml.includes("Figure 2") && !question.promptHtml.includes("Figures 1")) {
        this.setActiveTab(2);
      } else {
        this.setActiveTab(1);
      }
      this.choicesList.innerHTML = "";
      this.choiceButtons = [];
      const keys = ["A", "B", "C", "D"];
      question.choices.forEach((choiceText, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn";
        btn.innerHTML = `<span class="choice-key">${keys[idx]}</span><span class="choice-text">${choiceText}</span>`;
        btn.addEventListener("click", () => {
          this.audio.unlockAndStart();
          this.selectChoice(idx);
        });
        this.choicesList.appendChild(btn);
        this.choiceButtons.push(btn);
      });
      this.feedbackBar.className = "feedback-bar";
      this.feedbackText.textContent = question.kind === "variable-tag" ? "Tap an axis label directly on the graph or tap a choice." : "Sweep crosshair over graph to interpolate, then tap once to lock in.";
      this.feedbackDelta.textContent = "";
      this.updateHud();
      requestAnimationFrame(() => this.handleResize());
    }
    renderTable(table) {
      const thead = `<thead><tr>${table.headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>`;
      const tbody = `<tbody>${table.rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody>`;
      this.fig2TableStage.innerHTML = `<table class="data-table">${thead}${tbody}</table>`;
    }
    handleAxisTap(figNum, axis) {
      if (this.screen !== "playing" || this.phase !== "answering") return;
      const q = this.items[this.currentIndex].question;
      if (q.kind !== "variable-tag" || q.axisFigure !== figNum || !q.axisChoices) return;
      const choiceIdx = axis === "x" ? q.axisChoices.xChoiceIndex : q.axisChoices.yChoiceIndex;
      this.audio.unlockAndStart();
      this.selectChoice(choiceIdx);
    }
    selectChoice(choiceIndex) {
      if (this.screen !== "playing" || this.phase !== "answering") return;
      if (choiceIndex < 0 || choiceIndex >= this.choiceButtons.length) return;
      this.selectedChoice = choiceIndex;
      this.phase = "confirming";
      this.phaseTimer = BLUE_CONFIRM_DURATION;
      this.choiceButtons.forEach((btn, idx) => {
        btn.disabled = true;
        if (idx === choiceIndex) {
          btn.classList.add("blue-confirm");
        }
      });
      this.audio.playTapBlue();
      this.ambient.triggerPulse("blue");
      navigator.vibrate?.(12);
      this.feedbackText.textContent = "Locking in response...";
      this.feedbackDelta.textContent = "";
    }
    resolveSelection() {
      const item = this.items[this.currentIndex];
      const q = item.question;
      const isCorrect = this.selectedChoice === q.correctIndex;
      this.answeredCount += 1;
      this.skills[q.kind].total += 1;
      this.choiceButtons.forEach((btn) => btn.classList.remove("blue-confirm"));
      if (isCorrect) {
        this.correctCount += 1;
        this.skills[q.kind].correct += 1;
        this.streak += 1;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const speedBonus = Math.round(this.timeRemaining * 5);
        const streakBonus = Math.min(4, this.streak - 1) * 20;
        const gained = 100 + speedBonus + streakBonus;
        this.score += gained;
        this.choiceButtons[this.selectedChoice]?.classList.add("correct");
        this.feedbackBar.className = "feedback-bar correct";
        this.feedbackText.textContent = `Verified: ${q.explanation}`;
        this.feedbackDelta.textContent = `+${gained} PTS`;
        this.audio.playCorrect();
        this.ambient.triggerPulse("emerald");
        this.phase = "feedback";
        this.phaseTimer = FEEDBACK_CORRECT_DURATION;
      } else {
        this.streak = 0;
        this.choiceButtons[this.selectedChoice]?.classList.add("wrong");
        this.choiceButtons[q.correctIndex]?.classList.add("correct");
        this.feedbackBar.className = "feedback-bar wrong";
        this.feedbackText.textContent = `Data check: ${q.explanation}`;
        this.feedbackDelta.textContent = "+0 PTS";
        this.audio.playWrong();
        this.ambient.triggerPulse("crimson");
        this.phase = "feedback";
        this.phaseTimer = FEEDBACK_WRONG_DURATION;
      }
      this.updateHud();
    }
    handleTimeout() {
      const q = this.items[this.currentIndex].question;
      this.answeredCount += 1;
      this.timeouts += 1;
      this.skills[q.kind].total += 1;
      this.streak = 0;
      this.score = Math.max(0, this.score - TIMEOUT_PENALTY);
      this.choiceButtons.forEach((btn, idx) => {
        btn.disabled = true;
        if (idx === q.correctIndex) {
          btn.classList.add("correct");
        }
      });
      this.feedbackBar.className = "feedback-bar timeout";
      this.feedbackText.textContent = `Time expired! ${q.explanation}`;
      this.feedbackDelta.textContent = `-${TIMEOUT_PENALTY} PTS`;
      this.audio.playTimeout();
      this.ambient.triggerPulse("crimson");
      this.phase = "feedback";
      this.phaseTimer = FEEDBACK_WRONG_DURATION;
      this.updateHud();
    }
    finishSprint() {
      const accuracy = this.answeredCount > 0 ? Math.round(this.correctCount / this.answeredCount * 100) : 0;
      this.record.sprintsCompleted += 1;
      if (this.score > this.record.bestScore) {
        this.record.bestScore = this.score;
      }
      if (accuracy > this.record.bestAccuracy) {
        this.record.bestAccuracy = accuracy;
      }
      this.titleBestBadge.textContent = `BEST: ${this.record.bestScore} PTS`;
      void this.persistRecord();
      let rank = "JUNIOR TECHNICIAN";
      if (accuracy >= 90 && this.timeouts === 0) rank = "CHIEF LAB ANALYST";
      else if (accuracy >= 75) rank = "SENIOR RESEARCHER";
      else if (accuracy >= 55) rank = "DATA SPECIALIST";
      this.summaryRank.textContent = rank;
      this.sumScore.textContent = `${this.score}`;
      this.sumBest.textContent = `${this.record.bestScore}`;
      this.sumAccuracy.textContent = `${accuracy}%`;
      this.sumStreak.textContent = `${this.bestStreak}x`;
      const fmt = (k) => `${this.skills[k].correct} / ${this.skills[k].total}`;
      this.sumSkillVar.textContent = fmt("variable-tag");
      this.sumSkillTrend.textContent = fmt("trend-interpolate");
      this.sumSkillFlawed.textContent = fmt("flawed-conclusion");
      this.sumTimeouts.textContent = `Unanswered penalties: ${this.timeouts} (-${this.timeouts * TIMEOUT_PENALTY} pts)`;
      this.setScreen("gameover");
      this.audio.playComplete();
    }
    updateHud() {
      const item = this.items[Math.min(this.currentIndex, this.items.length - 1)];
      const accuracy = this.answeredCount > 0 ? Math.round(this.correctCount / this.answeredCount * 100) : 100;
      this.hudDossier.textContent = `${item.dossierIndex + 1} / ${DOSSIERS.length}`;
      this.hudScore.textContent = `${this.score}`;
      this.hudStreak.textContent = `${this.streak}x`;
      this.hudAccuracy.textContent = `${accuracy}%`;
      const clampedTime = Math.max(0, this.timeRemaining);
      const pct = clampedTime / QUESTION_TIME_LIMIT * 100;
      this.hudTimerText.textContent = `${clampedTime.toFixed(1)}s`;
      this.hudTimerFill.style.width = `${pct.toFixed(1)}%`;
      const danger = clampedTime <= 4;
      const warn = !danger && clampedTime <= 8;
      this.hudTimerText.className = `timer-seconds${danger ? " danger" : warn ? " warn" : ""}`;
      this.hudTimerFill.className = `timer-fill${danger ? " danger" : warn ? " warn" : ""}`;
    }
    pollGamepad() {
      const pads = navigator.getGamepads?.();
      if (!pads) return;
      const pad = pads[0];
      if (!pad) return;
      const pressed = pad.buttons.map((b) => b.pressed);
      const justPressed = (idx) => pressed[idx] && !this.prevGamepadButtons[idx];
      if (this.screen === "title" || this.screen === "gameover") {
        if (justPressed(0) || justPressed(9)) {
          this.audio.unlockAndStart();
          this.startSprint();
        }
      } else if (this.screen === "playing" && this.phase === "answering") {
        if (justPressed(0)) this.selectChoice(0);
        else if (justPressed(1)) this.selectChoice(1);
        else if (justPressed(2)) this.selectChoice(2);
        else if (justPressed(3)) this.selectChoice(3);
      }
      this.prevGamepadButtons = pressed;
    }
    step(dt) {
      if (this.paused) return;
      this.ambient.update(dt);
      this.fig1Graph.update(dt);
      this.fig2Graph.update(dt);
      if (this.screen === "playing") {
        if (this.phase === "answering") {
          this.timeRemaining = Math.max(0, this.timeRemaining - dt);
          const secCeil = Math.ceil(this.timeRemaining);
          if (secCeil <= 5 && secCeil >= 1 && secCeil < this.lastTickSecond) {
            this.lastTickSecond = secCeil;
            this.audio.playTick();
          }
          this.updateHud();
          if (this.timeRemaining <= 0) {
            this.handleTimeout();
          }
        } else if (this.phase === "confirming") {
          this.phaseTimer -= dt;
          if (this.phaseTimer <= 0) {
            this.resolveSelection();
          }
        } else if (this.phase === "feedback") {
          this.phaseTimer -= dt;
          if (this.phaseTimer <= 0) {
            this.loadQuestion(this.currentIndex + 1);
            if (this.screen === "playing") {
              this.audio.playNext();
            }
          }
        }
      }
    }
    renderAll() {
      this.ambient.render(this.screen === "title");
      if (this.screen === "playing") {
        this.fig1Graph.render();
        this.fig2Graph.render();
      }
    }
    loop(now) {
      const dt = Math.min(0.05, Math.max(1e-3, (now - this.lastRafTime) / 1e3));
      this.lastRafTime = now;
      this.pollGamepad();
      this.step(dt);
      this.renderAll();
      requestAnimationFrame((t) => this.loop(t));
    }
    getSnapshot() {
      const item = this.items[Math.min(this.currentIndex, this.items.length - 1)];
      const accuracy = this.answeredCount > 0 ? Math.round(this.correctCount / this.answeredCount * 100) : 100;
      return {
        screen: this.screen,
        score: this.score,
        bestScore: this.record.bestScore,
        streak: this.streak,
        bestStreak: this.bestStreak,
        accuracy,
        lives: Math.max(0, 3 - this.timeouts),
        dossierIndex: item ? item.dossierIndex : 0,
        dossierCount: DOSSIERS.length,
        questionIndex: this.currentIndex,
        totalQuestions: this.items.length,
        timeRemaining: Math.round(this.timeRemaining * 100) / 100,
        phase: this.phase,
        timeouts: this.timeouts,
        player: {
          x: Math.round(this.lastTrace.x * 100) / 100,
          y: Math.round(this.lastTrace.y * 100) / 100,
          activeFigure: this.activeTab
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
          const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            self.step(dt);
          }
          self.renderAll();
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
        },
        startSprint() {
          self.startSprint();
        },
        selectChoice(index) {
          self.selectChoice(index);
        },
        toggleMute() {
          const m = self.audio.toggleMute();
          self.syncMuteButton();
          return m;
        }
      };
    }
  };
  new GraphTraceSprintApp();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi9zcmMvYW1iaWVudENhbnZhcy50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpb01hbmFnZXIudHMiLCAiLi4vc3JjL2Rvc3NpZXJzLnRzIiwgIi4uL3NyYy9ncmFwaFJlbmRlcmVyLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICJleHBvcnQgY2xhc3MgQW1iaWVudExhYkNhbnZhcyB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSBiZ0ltYWdlOiBIVE1MSW1hZ2VFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYmdMb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSB3aWR0aCA9IDEyODA7XG4gIHByaXZhdGUgaGVpZ2h0ID0gNzIwO1xuICBwcml2YXRlIHRpbWUgPSAwO1xuICBwcml2YXRlIHB1bHNlQ29sb3IgPSAncmdiYSgwLCAyMjksIDI1NSwgMCknO1xuICBwcml2YXRlIHB1bHNlQWxwaGEgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKCdDb3VsZCBub3QgYWNxdWlyZSAyRCBjb250ZXh0IGZvciBhbWJpZW50IGNhbnZhcycpO1xuICAgIH1cbiAgICB0aGlzLmN0eCA9IGN0eDtcblxuICAgIGNvbnN0IGltZyA9IG5ldyBJbWFnZSgpO1xuICAgIGltZy5zcmMgPSAnYXNzZXRzL2JnX2xhYl9ncmlkLnBuZyc7XG4gICAgaW1nLm9ubG9hZCA9ICgpID0+IHtcbiAgICAgIHRoaXMuYmdJbWFnZSA9IGltZztcbiAgICAgIHRoaXMuYmdMb2FkZWQgPSB0cnVlO1xuICAgIH07XG5cbiAgICB0aGlzLnJlc2l6ZSgpO1xuICB9XG5cbiAgcHVibGljIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICBjb25zdCBkcHIgPSBNYXRoLm1pbih3aW5kb3cuZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKTtcbiAgICB0aGlzLndpZHRoID0gd2luZG93LmlubmVyV2lkdGg7XG4gICAgdGhpcy5oZWlnaHQgPSB3aW5kb3cuaW5uZXJIZWlnaHQ7XG4gICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLm1heCgxLCBNYXRoLmZsb29yKHRoaXMud2lkdGggKiBkcHIpKTtcbiAgICB0aGlzLmNhbnZhcy5oZWlnaHQgPSBNYXRoLm1heCgxLCBNYXRoLmZsb29yKHRoaXMuaGVpZ2h0ICogZHByKSk7XG4gICAgdGhpcy5jdHguc2V0VHJhbnNmb3JtKGRwciwgMCwgMCwgZHByLCAwLCAwKTtcbiAgfVxuXG4gIHB1YmxpYyB0cmlnZ2VyUHVsc2Uoa2luZDogJ2JsdWUnIHwgJ2VtZXJhbGQnIHwgJ2NyaW1zb24nKTogdm9pZCB7XG4gICAgaWYgKGtpbmQgPT09ICdibHVlJykgdGhpcy5wdWxzZUNvbG9yID0gJzAsIDIyOSwgMjU1JztcbiAgICBlbHNlIGlmIChraW5kID09PSAnZW1lcmFsZCcpIHRoaXMucHVsc2VDb2xvciA9ICc1MiwgMjExLCAxNTMnO1xuICAgIGVsc2UgdGhpcy5wdWxzZUNvbG9yID0gJzI0OCwgMTEzLCAxMTMnO1xuICAgIHRoaXMucHVsc2VBbHBoYSA9IDAuMjg7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnRpbWUgKz0gZHQ7XG4gICAgaWYgKHRoaXMucHVsc2VBbHBoYSA+IDApIHtcbiAgICAgIHRoaXMucHVsc2VBbHBoYSA9IE1hdGgubWF4KDAsIHRoaXMucHVsc2VBbHBoYSAtIGR0ICogMC41NSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHJlbmRlcihpc1RpdGxlOiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgeyBjdHgsIHdpZHRoOiB3LCBoZWlnaHQ6IGgsIHRpbWUgfSA9IHRoaXM7XG4gICAgY3R4LmNsZWFyUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIGlmICh0aGlzLmJnTG9hZGVkICYmIHRoaXMuYmdJbWFnZSkge1xuICAgICAgLy8gQ292ZXIgZml0XG4gICAgICBjb25zdCBpbWdBc3BlY3QgPSB0aGlzLmJnSW1hZ2Uud2lkdGggLyB0aGlzLmJnSW1hZ2UuaGVpZ2h0O1xuICAgICAgY29uc3Qgdmlld0FzcGVjdCA9IHcgLyBoO1xuICAgICAgbGV0IGRyYXdXID0gdztcbiAgICAgIGxldCBkcmF3SCA9IGg7XG4gICAgICBsZXQgb3ggPSAwO1xuICAgICAgbGV0IG95ID0gMDtcbiAgICAgIGlmICh2aWV3QXNwZWN0ID4gaW1nQXNwZWN0KSB7XG4gICAgICAgIGRyYXdIID0gdyAvIGltZ0FzcGVjdDtcbiAgICAgICAgb3kgPSAoaCAtIGRyYXdIKSAqIDAuNTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGRyYXdXID0gaCAqIGltZ0FzcGVjdDtcbiAgICAgICAgb3ggPSAodyAtIGRyYXdXKSAqIDAuNTtcbiAgICAgIH1cbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuODU7XG4gICAgICBjdHguZHJhd0ltYWdlKHRoaXMuYmdJbWFnZSwgb3gsIG95LCBkcmF3VywgZHJhd0gpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gMTtcbiAgICB9IGVsc2Uge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMDcwYzE0JztcbiAgICAgIGN0eC5maWxsUmVjdCgwLCAwLCB3LCBoKTtcbiAgICB9XG5cbiAgICAvLyBTdWJ0bGUgZGFyayBvdmVybGF5IGZvciBjcmlzcCBmb3JlZ3JvdW5kIHJlYWRhYmlsaXR5XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDYsIDExLCAyMCwgMC40MiknO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIC8vIEFuaW1hdGVkIHNjYW5uaW5nIHRlbGVtZXRyeSBjcm9zc2hhaXIgb24gdGl0bGUgc2NyZWVuXG4gICAgaWYgKGlzVGl0bGUpIHtcbiAgICAgIGNvbnN0IGN4ID0gdyAqIDAuNSArIE1hdGguY29zKHRpbWUgKiAwLjQ1KSAqICh3ICogMC4yNik7XG4gICAgICBjb25zdCBjeSA9IGggKiAwLjUgKyBNYXRoLnNpbih0aW1lICogMC42MikgKiAoaCAqIDAuMjIpO1xuXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMCwgMjI5LCAyNTUsIDAuMTYpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgY3R4LnNldExpbmVEYXNoKFs2LCA2XSk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGN4LCAwKTtcbiAgICAgIGN0eC5saW5lVG8oY3gsIGgpO1xuICAgICAgY3R4Lm1vdmVUbygwLCBjeSk7XG4gICAgICBjdHgubGluZVRvKHcsIGN5KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LnNldExpbmVEYXNoKFtdKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDAsIDIyOSwgMjU1LCAwLjM1KSc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGN4LCBjeSwgMTQgKyBNYXRoLnNpbih0aW1lICogMykgKiAyLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIEVkZ2UgZmVlZGJhY2sgcHVsc2VcbiAgICBpZiAodGhpcy5wdWxzZUFscGhhID4gMC4wMDUpIHtcbiAgICAgIGNvbnN0IGdyYWQgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQodyAqIDAuNSwgaCAqIDAuNSwgTWF0aC5taW4odywgaCkgKiAwLjI1LCB3ICogMC41LCBoICogMC41LCBNYXRoLm1heCh3LCBoKSAqIDAuNzIpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgYHJnYmEoJHt0aGlzLnB1bHNlQ29sb3J9LCAwKWApO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgYHJnYmEoJHt0aGlzLnB1bHNlQ29sb3J9LCAke3RoaXMucHVsc2VBbHBoYS50b0ZpeGVkKDMpfSlgKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgICAgY3R4LmZpbGxSZWN0KDAsIDAsIHcsIGgpO1xuICAgIH1cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgdHlwZSBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcblxuY29uc3QgVFJBQ0tTOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xuICBiZ206ICdhc3NldHMvYXVkaW8vYmdtX2xhYl9mb2N1cy5tcDMnLFxuICB0YXBfYmx1ZTogJ2Fzc2V0cy9hdWRpby90YXBfYmx1ZS53YXYnLFxuICBjb3JyZWN0OiAnYXNzZXRzL2F1ZGlvL2NvbmZpcm1fY29ycmVjdC53YXYnLFxuICB3cm9uZzogJ2Fzc2V0cy9hdWRpby9jb25maXJtX3dyb25nLndhdicsXG4gIHRpbWVvdXQ6ICdhc3NldHMvYXVkaW8vdGltZW91dF9wZW5hbHR5LndhdicsXG4gIHRpY2s6ICdhc3NldHMvYXVkaW8vdGltZXJfdGljay53YXYnLFxuICBuZXh0OiAnYXNzZXRzL2F1ZGlvL2Rvc3NpZXJfbmV4dC53YXYnLFxuICBjb21wbGV0ZTogJ2Fzc2V0cy9hdWRpby9zcHJpbnRfY29tcGxldGUud2F2Jyxcbn07XG5cbmV4cG9ydCBjbGFzcyBMYWJBdWRpbyB7XG4gIHByaXZhdGUgYXVkaW86IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBsb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBsb2FkaW5nUHJvbWlzZTogUHJvbWlzZTx2b2lkPiB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGJnbVN0YXJ0ZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLmF1ZGlvID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjI0LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjcyLFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdncmFwaF90cmFjZV9zcHJpbnRfbXV0ZWQnLFxuICAgICAgZGVmYXVsdFNmeE1pbkdhcE1zOiA0MCxcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyB1bmxvY2tBbmRTdGFydCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5sb2FkaW5nUHJvbWlzZSkge1xuICAgICAgdGhpcy5sb2FkaW5nUHJvbWlzZSA9IHRoaXMuYXVkaW8ubG9hZChUUkFDS1MpLnRoZW4oKCkgPT4ge1xuICAgICAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgICAgIGlmICghdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjI2LCBmYWRlTXM6IDYwMCB9KTtcbiAgICAgICAgfVxuICAgICAgfSkuY2F0Y2goKCkgPT4ge1xuICAgICAgICAvLyBJZ25vcmUgYXVkaW8gZGVjb2RlIGVycm9ycyBpbiBoZWFkbGVzcyBlbnZpcm9ubWVudHNcbiAgICAgIH0pO1xuICAgIH0gZWxzZSBpZiAodGhpcy5sb2FkZWQgJiYgIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMjYsIGZhZGVNczogNDAwIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBwbGF5VGFwQmx1ZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3RhcF9ibHVlJywgeyB2b2x1bWU6IDAuNzUsIGppdHRlcjogMC4wMyB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5Q29ycmVjdCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2NvcnJlY3QnLCB7IHZvbHVtZTogMC43OCB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5V3JvbmcoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCd3cm9uZycsIHsgdm9sdW1lOiAwLjcyIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlUaW1lb3V0KCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgndGltZW91dCcsIHsgdm9sdW1lOiAwLjc4IH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlUaWNrKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgndGljaycsIHsgdm9sdW1lOiAwLjQ4LCBtaW5HYXBNczogMTgwIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlOZXh0KCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnbmV4dCcsIHsgdm9sdW1lOiAwLjQ1IH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlDb21wbGV0ZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2NvbXBsZXRlJywgeyB2b2x1bWU6IDAuOCB9KTtcbiAgfVxuXG4gIHB1YmxpYyB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgfVxuXG4gIHB1YmxpYyBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgfVxufVxuIiwgImltcG9ydCB7IERvc3NpZXIgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IERPU1NJRVJTOiBEb3NzaWVyW10gPSBbXG4gIHtcbiAgICBpZDogJ2VuenltZS10aGVybW9seXNpbicsXG4gICAgY29kZTogJ0JJTy0wMScsXG4gICAgZGlzY2lwbGluZTogJ0Jpb2NoZW1pc3RyeScsXG4gICAgdGl0bGU6ICdFbnp5bWUgVGhlcm1vbHlzaW4tWCBBY3Rpdml0eScsXG4gICAgYnJpZWY6ICdSZXNlYXJjaGVycyBtZWFzdXJlZCB0aGUgY2F0YWx5dGljIHJhdGUgb2YgVGhlcm1vbHlzaW4tWCBhY3Jvc3MgdGVtcGVyYXR1cmVzIGF0IHRocmVlIGJ1ZmZlcmVkIHBIIGxldmVscyAoRmlnLiAxKSBhbmQgdmFyaWVkIE1nXHUwMEIyXHUyMDdBIGNvZmFjdG9yIGxldmVscyBhdCBwSCA3LjAgKEZpZy4gMikuJyxcbiAgICBmaWd1cmUxOiB7XG4gICAgICBraW5kOiAnZ3JhcGgnLFxuICAgICAgdGl0bGU6ICdGaWd1cmUgMSBcdTIwMTQgUmVhY3Rpb24gUmF0ZSB2cy4gVGVtcGVyYXR1cmUnLFxuICAgICAgeExhYmVsOiAnVGVtcGVyYXR1cmUnLFxuICAgICAgeFVuaXQ6ICdcdTAwQjBDJyxcbiAgICAgIHlMYWJlbDogJ1JlYWN0aW9uIFJhdGUnLFxuICAgICAgeVVuaXQ6ICdcdTAzQkNtb2wvbWluJyxcbiAgICAgIHhNaW46IDEwLFxuICAgICAgeE1heDogNzAsXG4gICAgICB4U3RlcDogMTAsXG4gICAgICB5TWluOiAwLFxuICAgICAgeU1heDogMTAwLFxuICAgICAgeVN0ZXA6IDIwLFxuICAgICAgeERlY2ltYWxzOiAwLFxuICAgICAgeURlY2ltYWxzOiAxLFxuICAgICAgc2VyaWVzOiBbXG4gICAgICAgIHtcbiAgICAgICAgICBsYWJlbDogJ3BIIDcuMCcsXG4gICAgICAgICAgY29sb3I6ICcjMzhiZGY4JyxcbiAgICAgICAgICBtYXJrZXI6ICdjaXJjbGUnLFxuICAgICAgICAgIHBvaW50czogW1xuICAgICAgICAgICAgeyB4OiAxMCwgeTogMTggfSxcbiAgICAgICAgICAgIHsgeDogMjAsIHk6IDM0IH0sXG4gICAgICAgICAgICB7IHg6IDMwLCB5OiA1NiB9LFxuICAgICAgICAgICAgeyB4OiA0MCwgeTogNzYgfSxcbiAgICAgICAgICAgIHsgeDogNTAsIHk6IDg4IH0sXG4gICAgICAgICAgICB7IHg6IDYwLCB5OiA1MiB9LFxuICAgICAgICAgICAgeyB4OiA3MCwgeTogMTQgfSxcbiAgICAgICAgICBdLFxuICAgICAgICB9LFxuICAgICAgICB7XG4gICAgICAgICAgbGFiZWw6ICdwSCA5LjAnLFxuICAgICAgICAgIGNvbG9yOiAnI2ZiYmYyNCcsXG4gICAgICAgICAgbWFya2VyOiAnc3F1YXJlJyxcbiAgICAgICAgICBwb2ludHM6IFtcbiAgICAgICAgICAgIHsgeDogMTAsIHk6IDEwIH0sXG4gICAgICAgICAgICB7IHg6IDIwLCB5OiAxOCB9LFxuICAgICAgICAgICAgeyB4OiAzMCwgeTogMzAgfSxcbiAgICAgICAgICAgIHsgeDogNDAsIHk6IDQyIH0sXG4gICAgICAgICAgICB7IHg6IDUwLCB5OiA1MCB9LFxuICAgICAgICAgICAgeyB4OiA2MCwgeTogMzQgfSxcbiAgICAgICAgICAgIHsgeDogNzAsIHk6IDEwIH0sXG4gICAgICAgICAgXSxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAncEggNS4wJyxcbiAgICAgICAgICBjb2xvcjogJyNhNzhiZmEnLFxuICAgICAgICAgIG1hcmtlcjogJ3RyaWFuZ2xlJyxcbiAgICAgICAgICBwb2ludHM6IFtcbiAgICAgICAgICAgIHsgeDogMTAsIHk6IDEyIH0sXG4gICAgICAgICAgICB7IHg6IDIwLCB5OiAyMiB9LFxuICAgICAgICAgICAgeyB4OiAzMCwgeTogMzYgfSxcbiAgICAgICAgICAgIHsgeDogNDAsIHk6IDQ4IH0sXG4gICAgICAgICAgICB7IHg6IDUwLCB5OiA0MCB9LFxuICAgICAgICAgICAgeyB4OiA2MCwgeTogMjAgfSxcbiAgICAgICAgICAgIHsgeDogNzAsIHk6IDYgfSxcbiAgICAgICAgICBdLFxuICAgICAgICB9LFxuICAgICAgXSxcbiAgICB9LFxuICAgIGZpZ3VyZTI6IHtcbiAgICAgIGtpbmQ6ICd0YWJsZScsXG4gICAgICB0aXRsZTogJ0ZpZ3VyZSAyIFx1MjAxNCBNZ1x1MDBCMlx1MjA3QSBDb2ZhY3RvciBTdGFiaWxpdHkgYXQgcEggNy4wJyxcbiAgICAgIGhlYWRlcnM6IFsnTWdcdTAwQjJcdTIwN0EgKG1NKScsICdPcHRpbWFsIFRlbXAnLCAnUGVhayBSYXRlJywgJ0RlbmF0dXJhdGlvbiBUZW1wJ10sXG4gICAgICByb3dzOiBbXG4gICAgICAgIFsnMCBtTScsICc0MiBcdTAwQjBDJywgJzU0IFx1MDNCQ21vbC9taW4nLCAnNTggXHUwMEIwQyddLFxuICAgICAgICBbJzIgbU0nLCAnNTAgXHUwMEIwQycsICc4OCBcdTAzQkNtb2wvbWluJywgJzY2IFx1MDBCMEMnXSxcbiAgICAgICAgWyc1IG1NJywgJzU2IFx1MDBCMEMnLCAnMTA0IFx1MDNCQ21vbC9taW4nLCAnNzQgXHUwMEIwQyddLFxuICAgICAgICBbJzEwIG1NJywgJzU2IFx1MDBCMEMnLCAnMTAyIFx1MDNCQ21vbC9taW4nLCAnNzUgXHUwMEIwQyddLFxuICAgICAgXSxcbiAgICB9LFxuICAgIHF1ZXN0aW9uczogW1xuICAgICAge1xuICAgICAgICBpZDogJ2JpbzEtcTEnLFxuICAgICAgICBraW5kOiAndmFyaWFibGUtdGFnJyxcbiAgICAgICAgcHJvbXB0SHRtbDogJ0luIEZpZ3VyZSAxLCB0YWcgdGhlIDxzdHJvbmc+RGVwZW5kZW50IFZhcmlhYmxlPC9zdHJvbmc+IChtZWFzdXJlZCBvdXRjb21lIG9uIHRoZSB2ZXJ0aWNhbCBheGlzKS4gPGVtPlRhcCB0aGUgYXhpcyBsYWJlbCBvbiBGaWcuIDEgb3Igc2VsZWN0IGJlbG93OjwvZW0+JyxcbiAgICAgICAgY2hvaWNlczogW1xuICAgICAgICAgICdSZWFjdGlvbiBSYXRlIChcdTAzQkNtb2wvbWluKScsXG4gICAgICAgICAgJ1RlbXBlcmF0dXJlIChcdTAwQjBDKScsXG4gICAgICAgICAgJ0J1ZmZlciBwSCBMZXZlbCcsXG4gICAgICAgICAgJ01nXHUwMEIyXHUyMDdBIENvbmNlbnRyYXRpb24gKG1NKScsXG4gICAgICAgIF0sXG4gICAgICAgIGNvcnJlY3RJbmRleDogMCxcbiAgICAgICAgZXhwbGFuYXRpb246ICdSZWFjdGlvbiBSYXRlIChZLWF4aXMpIGlzIHRoZSBtZWFzdXJlZCBvdXRjb21lIHJlc3BvbmRpbmcgdG8gdGVtcGVyYXR1cmUgYW5kIHBILicsXG4gICAgICAgIGF4aXNGaWd1cmU6IDEsXG4gICAgICAgIGF4aXNDaG9pY2VzOiB7IHhDaG9pY2VJbmRleDogMSwgeUNob2ljZUluZGV4OiAwIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2JpbzEtcTInLFxuICAgICAgICBraW5kOiAndHJlbmQtaW50ZXJwb2xhdGUnLFxuICAgICAgICBwcm9tcHRIdG1sOiAnVHJhY2UgRmlndXJlIDEgb24gdGhlIDxzdHJvbmc+cEggNy4wPC9zdHJvbmc+IGN1cnZlIHRvIGludGVycG9sYXRlIHRoZSByZWFjdGlvbiByYXRlIGF0IDxzdHJvbmc+MzUgXHUwMEIwQzwvc3Ryb25nPi4nLFxuICAgICAgICBjaG9pY2VzOiBbXG4gICAgICAgICAgJzQyIFx1MDNCQ21vbC9taW4nLFxuICAgICAgICAgICc2NiBcdTAzQkNtb2wvbWluJyxcbiAgICAgICAgICAnNzYgXHUwM0JDbW9sL21pbicsXG4gICAgICAgICAgJzgyIFx1MDNCQ21vbC9taW4nLFxuICAgICAgICBdLFxuICAgICAgICBjb3JyZWN0SW5kZXg6IDEsXG4gICAgICAgIGV4cGxhbmF0aW9uOiAnQXQgcEggNy4wLCAzMCBcdTAwQjBDIHlpZWxkcyA1NiBhbmQgNDAgXHUwMEIwQyB5aWVsZHMgNzY7IHRoZSBtaWRwb2ludCBhdCAzNSBcdTAwQjBDIGlzIDY2IFx1MDNCQ21vbC9taW4uJyxcbiAgICAgIH0sXG4gICAgXSxcbiAgfSxcbiAge1xuICAgIGlkOiAnZ2FzLWNvbXByZXNzaW9uJyxcbiAgICBjb2RlOiAnQ0hNLTAyJyxcbiAgICBkaXNjaXBsaW5lOiAnQ2hlbWlzdHJ5JyxcbiAgICB0aXRsZTogJ0tyeXB0b24tQXJnb24gQ2hhbWJlciBDb21wcmVzc2lvbicsXG4gICAgYnJpZWY6ICdBIHNlYWxlZCBwaXN0b24gY2hhbWJlciBjb21wcmVzc2VkIGluZXJ0IGdhcyBtaXh0dXJlcyBhY3Jvc3Mgdm9sdW1lcyAoRmlnLiAxKSwgd2hpbGUgc3RyYWluIGdhdWdlcyByZWNvcmRlZCB3YWxsIHN0cmVzcyB2cy4gaW50ZXJuYWwgcHJlc3N1cmUgYXQgdHdvIHRlbXBlcmF0dXJlcyAoRmlnLiAyKS4nLFxuICAgIGZpZ3VyZTE6IHtcbiAgICAgIGtpbmQ6ICdncmFwaCcsXG4gICAgICB0aXRsZTogJ0ZpZ3VyZSAxIFx1MjAxNCBHYXMgUHJlc3N1cmUgdnMuIENoYW1iZXIgVm9sdW1lJyxcbiAgICAgIHhMYWJlbDogJ0NoYW1iZXIgVm9sdW1lJyxcbiAgICAgIHhVbml0OiAnTCcsXG4gICAgICB5TGFiZWw6ICdHYXMgUHJlc3N1cmUnLFxuICAgICAgeVVuaXQ6ICdrUGEnLFxuICAgICAgeE1pbjogMSxcbiAgICAgIHhNYXg6IDgsXG4gICAgICB4U3RlcDogMSxcbiAgICAgIHlNaW46IDAsXG4gICAgICB5TWF4OiAyNDAsXG4gICAgICB5U3RlcDogNDAsXG4gICAgICB4RGVjaW1hbHM6IDEsXG4gICAgICB5RGVjaW1hbHM6IDAsXG4gICAgICBzZXJpZXM6IFtcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnMi4wIG1vbCcsXG4gICAgICAgICAgY29sb3I6ICcjZmJiZjI0JyxcbiAgICAgICAgICBtYXJrZXI6ICd0cmlhbmdsZScsXG4gICAgICAgICAgcG9pbnRzOiBbXG4gICAgICAgICAgICB7IHg6IDIsIHk6IDI0MCB9LFxuICAgICAgICAgICAgeyB4OiAzLCB5OiAxNjAgfSxcbiAgICAgICAgICAgIHsgeDogNCwgeTogMTIwIH0sXG4gICAgICAgICAgICB7IHg6IDYsIHk6IDgwIH0sXG4gICAgICAgICAgICB7IHg6IDgsIHk6IDYwIH0sXG4gICAgICAgICAgXSxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnMS4wIG1vbCcsXG4gICAgICAgICAgY29sb3I6ICcjMzhiZGY4JyxcbiAgICAgICAgICBtYXJrZXI6ICdjaXJjbGUnLFxuICAgICAgICAgIHBvaW50czogW1xuICAgICAgICAgICAgeyB4OiAxLCB5OiAyNDAgfSxcbiAgICAgICAgICAgIHsgeDogMiwgeTogMTIwIH0sXG4gICAgICAgICAgICB7IHg6IDQsIHk6IDYwIH0sXG4gICAgICAgICAgICB7IHg6IDYsIHk6IDQwIH0sXG4gICAgICAgICAgICB7IHg6IDgsIHk6IDMwIH0sXG4gICAgICAgICAgXSxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnMC41IG1vbCcsXG4gICAgICAgICAgY29sb3I6ICcjMzRkMzk5JyxcbiAgICAgICAgICBtYXJrZXI6ICdzcXVhcmUnLFxuICAgICAgICAgIHBvaW50czogW1xuICAgICAgICAgICAgeyB4OiAxLCB5OiAxMjAgfSxcbiAgICAgICAgICAgIHsgeDogMiwgeTogNjAgfSxcbiAgICAgICAgICAgIHsgeDogNCwgeTogMzAgfSxcbiAgICAgICAgICAgIHsgeDogNiwgeTogMjAgfSxcbiAgICAgICAgICAgIHsgeDogOCwgeTogMTUgfSxcbiAgICAgICAgICBdLFxuICAgICAgICB9LFxuICAgICAgXSxcbiAgICB9LFxuICAgIGZpZ3VyZTI6IHtcbiAgICAgIGtpbmQ6ICdncmFwaCcsXG4gICAgICB0aXRsZTogJ0ZpZ3VyZSAyIFx1MjAxNCBXYWxsIFN0cmVzcyB2cy4gR2FzIFByZXNzdXJlJyxcbiAgICAgIHhMYWJlbDogJ0dhcyBQcmVzc3VyZScsXG4gICAgICB4VW5pdDogJ2tQYScsXG4gICAgICB5TGFiZWw6ICdXYWxsIFN0cmVzcycsXG4gICAgICB5VW5pdDogJ01QYScsXG4gICAgICB4TWluOiAwLFxuICAgICAgeE1heDogMjQwLFxuICAgICAgeFN0ZXA6IDYwLFxuICAgICAgeU1pbjogMCxcbiAgICAgIHlNYXg6IDEwMCxcbiAgICAgIHlTdGVwOiAyMCxcbiAgICAgIHhEZWNpbWFsczogMCxcbiAgICAgIHlEZWNpbWFsczogMCxcbiAgICAgIHNlcmllczogW1xuICAgICAgICB7XG4gICAgICAgICAgbGFiZWw6ICc0NTAgSycsXG4gICAgICAgICAgY29sb3I6ICcjZjg3MTcxJyxcbiAgICAgICAgICBtYXJrZXI6ICdkaWFtb25kJyxcbiAgICAgICAgICBwb2ludHM6IFtcbiAgICAgICAgICAgIHsgeDogMCwgeTogMCB9LFxuICAgICAgICAgICAgeyB4OiA2MCwgeTogMjQgfSxcbiAgICAgICAgICAgIHsgeDogMTIwLCB5OiA0OCB9LFxuICAgICAgICAgICAgeyB4OiAxODAsIHk6IDcyIH0sXG4gICAgICAgICAgICB7IHg6IDI0MCwgeTogOTYgfSxcbiAgICAgICAgICBdLFxuICAgICAgICB9LFxuICAgICAgICB7XG4gICAgICAgICAgbGFiZWw6ICcyOTggSycsXG4gICAgICAgICAgY29sb3I6ICcjMzhiZGY4JyxcbiAgICAgICAgICBtYXJrZXI6ICdjaXJjbGUnLFxuICAgICAgICAgIHBvaW50czogW1xuICAgICAgICAgICAgeyB4OiAwLCB5OiAwIH0sXG4gICAgICAgICAgICB7IHg6IDYwLCB5OiAxNSB9LFxuICAgICAgICAgICAgeyB4OiAxMjAsIHk6IDMwIH0sXG4gICAgICAgICAgICB7IHg6IDE4MCwgeTogNDUgfSxcbiAgICAgICAgICAgIHsgeDogMjQwLCB5OiA2MCB9LFxuICAgICAgICAgIF0sXG4gICAgICAgIH0sXG4gICAgICBdLFxuICAgIH0sXG4gICAgcXVlc3Rpb25zOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnY2htMi1xMScsXG4gICAgICAgIGtpbmQ6ICd0cmVuZC1pbnRlcnBvbGF0ZScsXG4gICAgICAgIHByb21wdEh0bWw6ICdMaW5rIDxzdHJvbmc+RmlndXJlcyAxICZhbXA7IDI8L3N0cm9uZz46IGZvciA8c3Ryb25nPjEuMCBtb2w8L3N0cm9uZz4gY29tcHJlc3NlZCB0byA8c3Ryb25nPjIuMCBMPC9zdHJvbmc+LCB3aGF0IFdhbGwgU3RyZXNzIG9jY3VycyBhdCA8c3Ryb25nPjQ1MCBLPC9zdHJvbmc+PycsXG4gICAgICAgIGNob2ljZXM6IFsnMzAgTVBhJywgJzQ4IE1QYScsICc2MCBNUGEnLCAnNzIgTVBhJ10sXG4gICAgICAgIGNvcnJlY3RJbmRleDogMSxcbiAgICAgICAgZXhwbGFuYXRpb246ICdGaWcuIDEgc2hvd3MgMS4wIG1vbCBhdCAyLjAgTCA9IDEyMCBrUGEuIEZpZy4gMiBzaG93cyAxMjAga1BhIGF0IDQ1MCBLID0gNDggTVBhLicsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2NobTItcTInLFxuICAgICAgICBraW5kOiAnZmxhd2VkLWNvbmNsdXNpb24nLFxuICAgICAgICBwcm9tcHRIdG1sOiAnV2hpY2ggY29uY2x1c2lvbiBpcyA8c3Ryb25nPkNPTlRSQURJQ1RFRDwvc3Ryb25nPiBieSBGaWd1cmVzIDEgYW5kIDI/JyxcbiAgICAgICAgY2hvaWNlczogW1xuICAgICAgICAgICdHYXMgcHJlc3N1cmUgdmFyaWVzIGludmVyc2VseSB3aXRoIGNoYW1iZXIgdm9sdW1lLicsXG4gICAgICAgICAgJ0RvdWJsaW5nIG1vbGVzIGF0IDQuMCBMIGRvdWJsZXMgZ2FzIHByZXNzdXJlLicsXG4gICAgICAgICAgJ0V4cGFuZGluZyB2b2x1bWUgZnJvbSAyIEwgdG8gNCBMIGluY3JlYXNlcyB3YWxsIHN0cmVzcy4nLFxuICAgICAgICAgICdBdCAxMjAga1BhLCB3YWxsIHN0cmVzcyBpcyBoaWdoZXIgYXQgNDUwIEsgdGhhbiBhdCAyOTggSy4nLFxuICAgICAgICBdLFxuICAgICAgICBjb3JyZWN0SW5kZXg6IDIsXG4gICAgICAgIGV4cGxhbmF0aW9uOiAnRXhwYW5kaW5nIHZvbHVtZSByZWR1Y2VzIHByZXNzdXJlIChGaWcuIDEpLCB3aGljaCBkaXJlY3RseSByZWR1Y2VzIHdhbGwgc3RyZXNzIChGaWcuIDIpLicsXG4gICAgICB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ3Byb2plY3RpbGUtcmFpbCcsXG4gICAgY29kZTogJ1BIWS0wMycsXG4gICAgZGlzY2lwbGluZTogJ1BoeXNpY3MnLFxuICAgIHRpdGxlOiAnUG5ldW1hdGljIFJhaWwgUHJvamVjdGlsZSBSYW5nZScsXG4gICAgYnJpZWY6ICdBIHBuZXVtYXRpYyBsYXVuY2hlciBmaXJlZCBzcGhlcmVzIG9mIHRocmVlIG1hc3NlcyBhY3Jvc3MgbGF1bmNoIGFuZ2xlcyBhdCA2IGJhciAoRmlnLiAxKSwgdGhlbiB0ZXN0ZWQgMC41IGtnIHNwaGVyZXMgYXQgNDVcdTAwQjAgYWNyb3NzIHByZXNzdXJlcyAoRmlnLiAyKS4nLFxuICAgIGZpZ3VyZTE6IHtcbiAgICAgIGtpbmQ6ICdncmFwaCcsXG4gICAgICB0aXRsZTogJ0ZpZ3VyZSAxIFx1MjAxNCBIb3Jpem9udGFsIFJhbmdlIHZzLiBMYXVuY2ggQW5nbGUnLFxuICAgICAgeExhYmVsOiAnTGF1bmNoIEFuZ2xlJyxcbiAgICAgIHhVbml0OiAnXHUwMEIwJyxcbiAgICAgIHlMYWJlbDogJ0hvcml6b250YWwgUmFuZ2UnLFxuICAgICAgeVVuaXQ6ICdtJyxcbiAgICAgIHhNaW46IDE1LFxuICAgICAgeE1heDogNzUsXG4gICAgICB4U3RlcDogMTUsXG4gICAgICB5TWluOiAwLFxuICAgICAgeU1heDogMTAwLFxuICAgICAgeVN0ZXA6IDIwLFxuICAgICAgeERlY2ltYWxzOiAwLFxuICAgICAgeURlY2ltYWxzOiAxLFxuICAgICAgc2VyaWVzOiBbXG4gICAgICAgIHtcbiAgICAgICAgICBsYWJlbDogJzAuMiBrZycsXG4gICAgICAgICAgY29sb3I6ICcjMzhiZGY4JyxcbiAgICAgICAgICBtYXJrZXI6ICdjaXJjbGUnLFxuICAgICAgICAgIHBvaW50czogW1xuICAgICAgICAgICAgeyB4OiAxNSwgeTogMzggfSxcbiAgICAgICAgICAgIHsgeDogMzAsIHk6IDY4IH0sXG4gICAgICAgICAgICB7IHg6IDQ1LCB5OiA4MiB9LFxuICAgICAgICAgICAgeyB4OiA2MCwgeTogNjQgfSxcbiAgICAgICAgICAgIHsgeDogNzUsIHk6IDMyIH0sXG4gICAgICAgICAgXSxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnMC41IGtnJyxcbiAgICAgICAgICBjb2xvcjogJyNmYmJmMjQnLFxuICAgICAgICAgIG1hcmtlcjogJ3NxdWFyZScsXG4gICAgICAgICAgcG9pbnRzOiBbXG4gICAgICAgICAgICB7IHg6IDE1LCB5OiAyOCB9LFxuICAgICAgICAgICAgeyB4OiAzMCwgeTogNTAgfSxcbiAgICAgICAgICAgIHsgeDogNDUsIHk6IDYyIH0sXG4gICAgICAgICAgICB7IHg6IDYwLCB5OiA0OCB9LFxuICAgICAgICAgICAgeyB4OiA3NSwgeTogMjQgfSxcbiAgICAgICAgICBdLFxuICAgICAgICB9LFxuICAgICAgICB7XG4gICAgICAgICAgbGFiZWw6ICcxLjAga2cnLFxuICAgICAgICAgIGNvbG9yOiAnI2E3OGJmYScsXG4gICAgICAgICAgbWFya2VyOiAndHJpYW5nbGUnLFxuICAgICAgICAgIHBvaW50czogW1xuICAgICAgICAgICAgeyB4OiAxNSwgeTogMTggfSxcbiAgICAgICAgICAgIHsgeDogMzAsIHk6IDM0IH0sXG4gICAgICAgICAgICB7IHg6IDQ1LCB5OiA0MiB9LFxuICAgICAgICAgICAgeyB4OiA2MCwgeTogMzQgfSxcbiAgICAgICAgICAgIHsgeDogNzUsIHk6IDE2IH0sXG4gICAgICAgICAgXSxcbiAgICAgICAgfSxcbiAgICAgIF0sXG4gICAgfSxcbiAgICBmaWd1cmUyOiB7XG4gICAgICBraW5kOiAndGFibGUnLFxuICAgICAgdGl0bGU6ICdGaWd1cmUgMiBcdTIwMTQgMC41IGtnIFNwaGVyZSBQZXJmb3JtYW5jZSBhdCA0NVx1MDBCMCcsXG4gICAgICBoZWFkZXJzOiBbJ1ByZXNzdXJlJywgJ011enpsZSBTcGVlZCcsICdGbGlnaHQgVGltZScsICdQZWFrIEhlaWdodCddLFxuICAgICAgcm93czogW1xuICAgICAgICBbJzQgYmFyJywgJzE4IG0vcycsICcyLjQgcycsICc3LjEgbSddLFxuICAgICAgICBbJzYgYmFyJywgJzI0IG0vcycsICczLjIgcycsICcxMi42IG0nXSxcbiAgICAgICAgWyc4IGJhcicsICczMCBtL3MnLCAnNC4wIHMnLCAnMTkuNiBtJ10sXG4gICAgICAgIFsnMTAgYmFyJywgJzM2IG0vcycsICc0LjggcycsICcyOC4yIG0nXSxcbiAgICAgIF0sXG4gICAgfSxcbiAgICBxdWVzdGlvbnM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdwaHkzLXExJyxcbiAgICAgICAga2luZDogJ3ZhcmlhYmxlLXRhZycsXG4gICAgICAgIHByb21wdEh0bWw6ICdJbiBGaWd1cmUgMSwgdGFnIHRoZSA8c3Ryb25nPkluZGVwZW5kZW50IFZhcmlhYmxlPC9zdHJvbmc+IG1hbmlwdWxhdGVkIGFjcm9zcyB0aGUgaG9yaXpvbnRhbCBheGlzLiA8ZW0+VGFwIHRoZSBheGlzIGxhYmVsIG9uIEZpZy4gMSBvciBzZWxlY3QgYmVsb3c6PC9lbT4nLFxuICAgICAgICBjaG9pY2VzOiBbXG4gICAgICAgICAgJ0xhdW5jaCBBbmdsZSAoXHUwMEIwKScsXG4gICAgICAgICAgJ0hvcml6b250YWwgUmFuZ2UgKG0pJyxcbiAgICAgICAgICAnRmxpZ2h0IFRpbWUgKHMpJyxcbiAgICAgICAgICAnUGVhayBIZWlnaHQgKG0pJyxcbiAgICAgICAgXSxcbiAgICAgICAgY29ycmVjdEluZGV4OiAwLFxuICAgICAgICBleHBsYW5hdGlvbjogJ0xhdW5jaCBBbmdsZSAoWC1heGlzKSBpcyB0aGUgbWFuaXB1bGF0ZWQgaW5kZXBlbmRlbnQgdmFyaWFibGUuJyxcbiAgICAgICAgYXhpc0ZpZ3VyZTogMSxcbiAgICAgICAgYXhpc0Nob2ljZXM6IHsgeENob2ljZUluZGV4OiAwLCB5Q2hvaWNlSW5kZXg6IDEgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAncGh5My1xMicsXG4gICAgICAgIGtpbmQ6ICd0cmVuZC1pbnRlcnBvbGF0ZScsXG4gICAgICAgIHByb21wdEh0bWw6ICdVc2luZyBGaWd1cmUgMiwgaW50ZXJwb2xhdGUgdGhlIDxzdHJvbmc+RmxpZ2h0IFRpbWUgYXQgNDVcdTAwQjA8L3N0cm9uZz4gd2hlbiBMYXVuY2ggUHJlc3N1cmUgaXMgPHN0cm9uZz43IGJhcjwvc3Ryb25nPi4nLFxuICAgICAgICBjaG9pY2VzOiBbJzIuOCBzJywgJzMuNCBzJywgJzMuNiBzJywgJzQuNCBzJ10sXG4gICAgICAgIGNvcnJlY3RJbmRleDogMixcbiAgICAgICAgZXhwbGFuYXRpb246ICdGbGlnaHQgdGltZSByaXNlcyBsaW5lYXJseSBieSAwLjggcyBwZXIgMiBiYXI7IGhhbGZ3YXkgYmV0d2VlbiAzLjIgcyAoNiBiYXIpIGFuZCA0LjAgcyAoOCBiYXIpIGlzIDMuNiBzLicsXG4gICAgICB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ3NvbHV0ZS1kaXNzb2x1dGlvbicsXG4gICAgY29kZTogJ0NITS0wNCcsXG4gICAgZGlzY2lwbGluZTogJ0NoZW1pc3RyeScsXG4gICAgdGl0bGU6ICdDcnlvLVNhbHQgRGlzc29sdXRpb24gS2luZXRpY3MnLFxuICAgIGJyaWVmOiAnQ2hlbWlzdHMgdGltZWQgaG93IGxvbmcgNSBnIG9mIG1lZGl1bSBjcnlvLXNhbHQgdG9vayB0byBkaXNzb2x2ZSBhY3Jvc3Mgd2F0ZXIgdGVtcGVyYXR1cmVzIGFuZCBzdGlycmluZyBzcGVlZHMgKEZpZy4gMSksIGFuZCB0ZXN0ZWQgY3J5c3RhbCBtZXNoIHNpemVzIGF0IDQwIFx1MDBCMEMgLyAyMDAgUlBNIChGaWcuIDIpLicsXG4gICAgZmlndXJlMToge1xuICAgICAga2luZDogJ2dyYXBoJyxcbiAgICAgIHRpdGxlOiAnRmlndXJlIDEgXHUyMDE0IERpc3NvbHZpbmcgVGltZSB2cy4gV2F0ZXIgVGVtcGVyYXR1cmUnLFxuICAgICAgeExhYmVsOiAnV2F0ZXIgVGVtcCcsXG4gICAgICB4VW5pdDogJ1x1MDBCMEMnLFxuICAgICAgeUxhYmVsOiAnRGlzc29sdmluZyBUaW1lJyxcbiAgICAgIHlVbml0OiAncycsXG4gICAgICB4TWluOiAxMCxcbiAgICAgIHhNYXg6IDcwLFxuICAgICAgeFN0ZXA6IDE1LFxuICAgICAgeU1pbjogMCxcbiAgICAgIHlNYXg6IDE1MCxcbiAgICAgIHlTdGVwOiAzMCxcbiAgICAgIHhEZWNpbWFsczogMCxcbiAgICAgIHlEZWNpbWFsczogMCxcbiAgICAgIHNlcmllczogW1xuICAgICAgICB7XG4gICAgICAgICAgbGFiZWw6ICcwIFJQTSAoU3RpbGwpJyxcbiAgICAgICAgICBjb2xvcjogJyNmODcxNzEnLFxuICAgICAgICAgIG1hcmtlcjogJ3RyaWFuZ2xlJyxcbiAgICAgICAgICBwb2ludHM6IFtcbiAgICAgICAgICAgIHsgeDogMTAsIHk6IDE0MCB9LFxuICAgICAgICAgICAgeyB4OiAyNSwgeTogMTEwIH0sXG4gICAgICAgICAgICB7IHg6IDQwLCB5OiA4MiB9LFxuICAgICAgICAgICAgeyB4OiA1NSwgeTogNTggfSxcbiAgICAgICAgICAgIHsgeDogNzAsIHk6IDQwIH0sXG4gICAgICAgICAgXSxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnMjAwIFJQTScsXG4gICAgICAgICAgY29sb3I6ICcjMzhiZGY4JyxcbiAgICAgICAgICBtYXJrZXI6ICdjaXJjbGUnLFxuICAgICAgICAgIHBvaW50czogW1xuICAgICAgICAgICAgeyB4OiAxMCwgeTogOTYgfSxcbiAgICAgICAgICAgIHsgeDogMjUsIHk6IDcyIH0sXG4gICAgICAgICAgICB7IHg6IDQwLCB5OiA1MiB9LFxuICAgICAgICAgICAgeyB4OiA1NSwgeTogMzYgfSxcbiAgICAgICAgICAgIHsgeDogNzAsIHk6IDI0IH0sXG4gICAgICAgICAgXSxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnNjAwIFJQTScsXG4gICAgICAgICAgY29sb3I6ICcjMzRkMzk5JyxcbiAgICAgICAgICBtYXJrZXI6ICdzcXVhcmUnLFxuICAgICAgICAgIHBvaW50czogW1xuICAgICAgICAgICAgeyB4OiAxMCwgeTogNTYgfSxcbiAgICAgICAgICAgIHsgeDogMjUsIHk6IDQwIH0sXG4gICAgICAgICAgICB7IHg6IDQwLCB5OiAyOCB9LFxuICAgICAgICAgICAgeyB4OiA1NSwgeTogMTggfSxcbiAgICAgICAgICAgIHsgeDogNzAsIHk6IDEyIH0sXG4gICAgICAgICAgXSxcbiAgICAgICAgfSxcbiAgICAgIF0sXG4gICAgfSxcbiAgICBmaWd1cmUyOiB7XG4gICAgICBraW5kOiAndGFibGUnLFxuICAgICAgdGl0bGU6ICdGaWd1cmUgMiBcdTIwMTQgQ3J5c3RhbCBNZXNoIFNpemUgYXQgNDAgXHUwMEIwQywgMjAwIFJQTScsXG4gICAgICBoZWFkZXJzOiBbJ01lc2ggU2l6ZScsICdTdXJmYWNlIEFyZWEnLCAnRGlzc29sdmluZyBUaW1lJ10sXG4gICAgICByb3dzOiBbXG4gICAgICAgIFsnMC41IG1tIChGaW5lKScsICcxMjAgY21cdTAwQjIvZycsICcyNiBzJ10sXG4gICAgICAgIFsnMS4wIG1tIChNZWRpdW0pJywgJzYwIGNtXHUwMEIyL2cnLCAnNTIgcyddLFxuICAgICAgICBbJzIuMCBtbSAoQ29hcnNlKScsICczMCBjbVx1MDBCMi9nJywgJzk4IHMnXSxcbiAgICAgICAgWyc0LjAgbW0gKEdyYW51bGUpJywgJzE1IGNtXHUwMEIyL2cnLCAnMTg0IHMnXSxcbiAgICAgIF0sXG4gICAgfSxcbiAgICBxdWVzdGlvbnM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjaG00LXExJyxcbiAgICAgICAga2luZDogJ3RyZW5kLWludGVycG9sYXRlJyxcbiAgICAgICAgcHJvbXB0SHRtbDogJ0luIEZpZ3VyZSAxLCBpZGVudGlmeSB0aGUgdHJlbmQgYmV0d2VlbiA8c3Ryb25nPldhdGVyIFRlbXA8L3N0cm9uZz4gYW5kIDxzdHJvbmc+RGlzc29sdmluZyBUaW1lPC9zdHJvbmc+LCBhbmQgcmVhZCB0aGUgdmFsdWUgYXQgPHN0cm9uZz40MCBcdTAwQjBDIC8gMjAwIFJQTTwvc3Ryb25nPi4nLFxuICAgICAgICBjaG9pY2VzOiBbXG4gICAgICAgICAgJ0ludmVyc2UgdHJlbmQ7IDUyIHMnLFxuICAgICAgICAgICdEaXJlY3QgdHJlbmQ7IDUyIHMnLFxuICAgICAgICAgICdJbnZlcnNlIHRyZW5kOyA4MiBzJyxcbiAgICAgICAgICAnRGlyZWN0IHRyZW5kOyAyOCBzJyxcbiAgICAgICAgXSxcbiAgICAgICAgY29ycmVjdEluZGV4OiAwLFxuICAgICAgICBleHBsYW5hdGlvbjogJ0hpZ2hlciB0ZW1wZXJhdHVyZSBsb3dlcnMgZGlzc29sdmluZyB0aW1lIChpbnZlcnNlIHRyZW5kKSwgcmVhZGluZyBleGFjdGx5IDUyIHMgYXQgNDAgXHUwMEIwQyAvIDIwMCBSUE0uJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnY2htNC1xMicsXG4gICAgICAgIGtpbmQ6ICdmbGF3ZWQtY29uY2x1c2lvbicsXG4gICAgICAgIHByb21wdEh0bWw6ICdBIHN0dWRlbnQgY2xhaW1zOiA8ZW0+XCJMYXJnZXIgbWVzaCBjcnlzdGFscyBkaXNzb2x2ZSBmYXN0ZXIgYmVjYXVzZSB0aGV5IGhhdmUgZ3JlYXRlciBzdXJmYWNlIGFyZWEgcGVyIGdyYW0uXCI8L2VtPiBXaHkgaXMgdGhpcyBjbGFpbSBmbGF3ZWQ/JyxcbiAgICAgICAgY2hvaWNlczogW1xuICAgICAgICAgICdMYXJnZXIgY3J5c3RhbHMgaGF2ZSBMRVNTIHN1cmZhY2UgYXJlYSBwZXIgZ3JhbSBhbmQgdGFrZSBMT05HRVIgdG8gZGlzc29sdmUuJyxcbiAgICAgICAgICAnTGFyZ2VyIGNyeXN0YWxzIGhhdmUgTU9SRSBzdXJmYWNlIGFyZWEgcGVyIGdyYW0sIHlldCBzdGlsbCBkaXNzb2x2ZSBzbG93ZXIuJyxcbiAgICAgICAgICAnQ3J5c3RhbCBtZXNoIHNpemUgaGFzIG5vIG1lYXN1cmFibGUgZWZmZWN0IG9uIGRpc3NvbHZpbmcgdGltZS4nLFxuICAgICAgICAgICdPbmx5IHN0aXJyaW5nIHNwZWVkIGFsdGVycyBkaXNzb2x2aW5nIHRpbWUgaW4gYm90aCBmaWd1cmVzLicsXG4gICAgICAgIF0sXG4gICAgICAgIGNvcnJlY3RJbmRleDogMCxcbiAgICAgICAgZXhwbGFuYXRpb246ICdGaWcuIDIgc2hvd3MgNC4wIG1tIGdyYW51bGVzIGRyb3AgdG8gMTUgY21cdTAwQjIvZyBzdXJmYWNlIGFyZWEgYW5kIHRha2UgMTg0IHMgdnMuIDI2IHMgZm9yIDAuNSBtbS4nLFxuICAgICAgfSxcbiAgICBdLFxuICB9LFxuICB7XG4gICAgaWQ6ICdiZW50aGljLWFsZ2FlJyxcbiAgICBjb2RlOiAnQklPLTA1JyxcbiAgICBkaXNjaXBsaW5lOiAnTWFyaW5lIEJpb2xvZ3knLFxuICAgIHRpdGxlOiAnQmVudGhpYyBBbGdhZSBPeHlnZW4gWWllbGQnLFxuICAgIGJyaWVmOiAnTWFyaW5lIGJpb2xvZ2lzdHMgdHJhY2tlZCBkaXNzb2x2ZWQgT1x1MjA4MiBwcm9kdWN0aW9uIGFjcm9zcyBsaWdodCB3YXZlbGVuZ3RocyBhdCB0d28gZGVwdGhzIChGaWcuIDEpIGFuZCBtZWFzdXJlZCB1bmRlcndhdGVyIGxpZ2h0IHBlbmV0cmF0aW9uIGluIGNsZWFyIHZzLiB0dXJiaWQgY29sdW1ucyAoRmlnLiAyKS4nLFxuICAgIGZpZ3VyZTE6IHtcbiAgICAgIGtpbmQ6ICdncmFwaCcsXG4gICAgICB0aXRsZTogJ0ZpZ3VyZSAxIFx1MjAxNCBPXHUyMDgyIE91dHB1dCB2cy4gTGlnaHQgV2F2ZWxlbmd0aCcsXG4gICAgICB4TGFiZWw6ICdXYXZlbGVuZ3RoJyxcbiAgICAgIHhVbml0OiAnbm0nLFxuICAgICAgeUxhYmVsOiAnT1x1MjA4MiBPdXRwdXQnLFxuICAgICAgeVVuaXQ6ICdtZy9MXHUwMEI3aCcsXG4gICAgICB4TWluOiA0MDAsXG4gICAgICB4TWF4OiA3MDAsXG4gICAgICB4U3RlcDogNTAsXG4gICAgICB5TWluOiAwLFxuICAgICAgeU1heDogOCxcbiAgICAgIHlTdGVwOiAyLFxuICAgICAgeERlY2ltYWxzOiAwLFxuICAgICAgeURlY2ltYWxzOiAxLFxuICAgICAgc2VyaWVzOiBbXG4gICAgICAgIHtcbiAgICAgICAgICBsYWJlbDogJzIgbSBEZXB0aCcsXG4gICAgICAgICAgY29sb3I6ICcjMzRkMzk5JyxcbiAgICAgICAgICBtYXJrZXI6ICdjaXJjbGUnLFxuICAgICAgICAgIHBvaW50czogW1xuICAgICAgICAgICAgeyB4OiA0MDAsIHk6IDMuMiB9LFxuICAgICAgICAgICAgeyB4OiA0NTAsIHk6IDcuNiB9LFxuICAgICAgICAgICAgeyB4OiA1MDAsIHk6IDQuNCB9LFxuICAgICAgICAgICAgeyB4OiA1NTAsIHk6IDEuOCB9LFxuICAgICAgICAgICAgeyB4OiA2MDAsIHk6IDMuNiB9LFxuICAgICAgICAgICAgeyB4OiA2NTAsIHk6IDYuOCB9LFxuICAgICAgICAgICAgeyB4OiA3MDAsIHk6IDIuMiB9LFxuICAgICAgICAgIF0sXG4gICAgICAgIH0sXG4gICAgICAgIHtcbiAgICAgICAgICBsYWJlbDogJzEyIG0gRGVwdGgnLFxuICAgICAgICAgIGNvbG9yOiAnIzM4YmRmOCcsXG4gICAgICAgICAgbWFya2VyOiAnc3F1YXJlJyxcbiAgICAgICAgICBwb2ludHM6IFtcbiAgICAgICAgICAgIHsgeDogNDAwLCB5OiAyLjQgfSxcbiAgICAgICAgICAgIHsgeDogNDUwLCB5OiA1LjQgfSxcbiAgICAgICAgICAgIHsgeDogNTAwLCB5OiAzLjIgfSxcbiAgICAgICAgICAgIHsgeDogNTUwLCB5OiAxLjIgfSxcbiAgICAgICAgICAgIHsgeDogNjAwLCB5OiAxLjQgfSxcbiAgICAgICAgICAgIHsgeDogNjUwLCB5OiAxLjggfSxcbiAgICAgICAgICAgIHsgeDogNzAwLCB5OiAwLjQgfSxcbiAgICAgICAgICBdLFxuICAgICAgICB9LFxuICAgICAgXSxcbiAgICB9LFxuICAgIGZpZ3VyZTI6IHtcbiAgICAgIGtpbmQ6ICdncmFwaCcsXG4gICAgICB0aXRsZTogJ0ZpZ3VyZSAyIFx1MjAxNCBMaWdodCBJbnRlbnNpdHkgdnMuIFdhdGVyIERlcHRoJyxcbiAgICAgIHhMYWJlbDogJ1dhdGVyIERlcHRoJyxcbiAgICAgIHhVbml0OiAnbScsXG4gICAgICB5TGFiZWw6ICdMaWdodCBJbnRlbnNpdHknLFxuICAgICAgeVVuaXQ6ICclJyxcbiAgICAgIHhNaW46IDAsXG4gICAgICB4TWF4OiAyMCxcbiAgICAgIHhTdGVwOiA0LFxuICAgICAgeU1pbjogMCxcbiAgICAgIHlNYXg6IDEwMCxcbiAgICAgIHlTdGVwOiAyMCxcbiAgICAgIHhEZWNpbWFsczogMCxcbiAgICAgIHlEZWNpbWFsczogMCxcbiAgICAgIHNlcmllczogW1xuICAgICAgICB7XG4gICAgICAgICAgbGFiZWw6ICdDbGVhciBXYXRlcicsXG4gICAgICAgICAgY29sb3I6ICcjMzhiZGY4JyxcbiAgICAgICAgICBtYXJrZXI6ICdjaXJjbGUnLFxuICAgICAgICAgIHBvaW50czogW1xuICAgICAgICAgICAgeyB4OiAwLCB5OiAxMDAgfSxcbiAgICAgICAgICAgIHsgeDogNCwgeTogNzIgfSxcbiAgICAgICAgICAgIHsgeDogOCwgeTogNTIgfSxcbiAgICAgICAgICAgIHsgeDogMTIsIHk6IDM2IH0sXG4gICAgICAgICAgICB7IHg6IDE2LCB5OiAyNCB9LFxuICAgICAgICAgICAgeyB4OiAyMCwgeTogMTYgfSxcbiAgICAgICAgICBdLFxuICAgICAgICB9LFxuICAgICAgICB7XG4gICAgICAgICAgbGFiZWw6ICdUdXJiaWQgV2F0ZXInLFxuICAgICAgICAgIGNvbG9yOiAnI2ZiYmYyNCcsXG4gICAgICAgICAgbWFya2VyOiAndHJpYW5nbGUnLFxuICAgICAgICAgIHBvaW50czogW1xuICAgICAgICAgICAgeyB4OiAwLCB5OiAxMDAgfSxcbiAgICAgICAgICAgIHsgeDogNCwgeTogNDIgfSxcbiAgICAgICAgICAgIHsgeDogOCwgeTogMTggfSxcbiAgICAgICAgICAgIHsgeDogMTIsIHk6IDggfSxcbiAgICAgICAgICAgIHsgeDogMTYsIHk6IDMgfSxcbiAgICAgICAgICAgIHsgeDogMjAsIHk6IDEgfSxcbiAgICAgICAgICBdLFxuICAgICAgICB9LFxuICAgICAgXSxcbiAgICB9LFxuICAgIHF1ZXN0aW9uczogW1xuICAgICAge1xuICAgICAgICBpZDogJ2JpbzUtcTEnLFxuICAgICAgICBraW5kOiAndHJlbmQtaW50ZXJwb2xhdGUnLFxuICAgICAgICBwcm9tcHRIdG1sOiAnVHJhY2UgRmlndXJlIDIgdG8gaW50ZXJwb2xhdGUgPHN0cm9uZz5MaWdodCBJbnRlbnNpdHk8L3N0cm9uZz4gaW4gPHN0cm9uZz5DbGVhciBXYXRlcjwvc3Ryb25nPiBhdCBhIGRlcHRoIG9mIDxzdHJvbmc+MTAgbTwvc3Ryb25nPi4nLFxuICAgICAgICBjaG9pY2VzOiBbJzEzJScsICczNiUnLCAnNDQlJywgJzU4JSddLFxuICAgICAgICBjb3JyZWN0SW5kZXg6IDIsXG4gICAgICAgIGV4cGxhbmF0aW9uOiAnSW4gQ2xlYXIgV2F0ZXIsIDggbSBpcyA1MiUgYW5kIDEyIG0gaXMgMzYlOyBoYWxmd2F5IGF0IDEwIG0gaXMgNDQlLicsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2JpbzUtcTInLFxuICAgICAgICBraW5kOiAnZmxhd2VkLWNvbmNsdXNpb24nLFxuICAgICAgICBwcm9tcHRIdG1sOiAnV2hpY2ggY29uY2x1c2lvbiBpcyA8c3Ryb25nPkNPTlRSQURJQ1RFRDwvc3Ryb25nPiBieSBGaWd1cmVzIDEgYW5kIDI/JyxcbiAgICAgICAgY2hvaWNlczogW1xuICAgICAgICAgICdBdCAyIG0gZGVwdGgsIE9cdTIwODIgb3V0cHV0IHBlYWtzIG5lYXIgNDUwIG5tIGFuZCA2NTAgbm0uJyxcbiAgICAgICAgICAnR3JlZW4gbGlnaHQgKDU1MCBubSkgeWllbGRzIG1pbmltYWwgT1x1MjA4MiBvdXRwdXQgYXQgMiBtIGRlcHRoLicsXG4gICAgICAgICAgJ0F0IDEyIG0gZGVwdGgsIHJlZCBsaWdodCAoNjUwIG5tKSBvdXRwZXJmb3JtcyBibHVlIGxpZ2h0ICg0NTAgbm0pLicsXG4gICAgICAgICAgJ1R1cmJpZCB3YXRlciBkaW1zIGxpZ2h0IG11Y2ggZmFzdGVyIHdpdGggZGVwdGggdGhhbiBjbGVhciB3YXRlci4nLFxuICAgICAgICBdLFxuICAgICAgICBjb3JyZWN0SW5kZXg6IDIsXG4gICAgICAgIGV4cGxhbmF0aW9uOiAnQXQgMTIgbSBkZXB0aCwgNDUwIG5tIHByb2R1Y2VzIDUuNCBtZy9MXHUwMEI3aCB3aGlsZSA2NTAgbm0gZHJvcHMgdG8gb25seSAxLjggbWcvTFx1MDBCN2guJyxcbiAgICAgIH0sXG4gICAgXSxcbiAgfSxcbiAge1xuICAgIGlkOiAnc29sZW5vaWQtbGlmdCcsXG4gICAgY29kZTogJ1BIWS0wNicsXG4gICAgZGlzY2lwbGluZTogJ0VsZWN0cm9tYWduZXRpc20nLFxuICAgIHRpdGxlOiAnRmx1eC1Db3JlIFNvbGVub2lkIExpZnQgRm9yY2UnLFxuICAgIGJyaWVmOiAnRW5naW5lZXJzIG1lYXN1cmVkIG1hZ25ldGljIGxpZnQgZm9yY2UgdnMuIGNvaWwgY3VycmVudCBmb3IgdGhyZWUgd2luZGluZyBjb3VudHMgd2l0aCBhIHNvZnQtaXJvbiBjb3JlIChGaWcuIDEpLCBhbmQgY29tcGFyZWQgZm91ciBjb3JlIGFsbG95cyAoRmlnLiAyKS4nLFxuICAgIGZpZ3VyZTE6IHtcbiAgICAgIGtpbmQ6ICdncmFwaCcsXG4gICAgICB0aXRsZTogJ0ZpZ3VyZSAxIFx1MjAxNCBMaWZ0IEZvcmNlIHZzLiBDb2lsIEN1cnJlbnQnLFxuICAgICAgeExhYmVsOiAnQ29pbCBDdXJyZW50JyxcbiAgICAgIHhVbml0OiAnQScsXG4gICAgICB5TGFiZWw6ICdMaWZ0IEZvcmNlJyxcbiAgICAgIHlVbml0OiAnTicsXG4gICAgICB4TWluOiAwLFxuICAgICAgeE1heDogMTAsXG4gICAgICB4U3RlcDogMixcbiAgICAgIHlNaW46IDAsXG4gICAgICB5TWF4OiAyMDAsXG4gICAgICB5U3RlcDogNDAsXG4gICAgICB4RGVjaW1hbHM6IDEsXG4gICAgICB5RGVjaW1hbHM6IDAsXG4gICAgICBzZXJpZXM6IFtcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnNTAwIFR1cm5zJyxcbiAgICAgICAgICBjb2xvcjogJyMzOGJkZjgnLFxuICAgICAgICAgIG1hcmtlcjogJ2NpcmNsZScsXG4gICAgICAgICAgcG9pbnRzOiBbXG4gICAgICAgICAgICB7IHg6IDAsIHk6IDAgfSxcbiAgICAgICAgICAgIHsgeDogMiwgeTogNDAgfSxcbiAgICAgICAgICAgIHsgeDogNCwgeTogODAgfSxcbiAgICAgICAgICAgIHsgeDogNiwgeTogMTIwIH0sXG4gICAgICAgICAgICB7IHg6IDgsIHk6IDE2MCB9LFxuICAgICAgICAgICAgeyB4OiAxMCwgeTogMjAwIH0sXG4gICAgICAgICAgXSxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnMjUwIFR1cm5zJyxcbiAgICAgICAgICBjb2xvcjogJyNmYmJmMjQnLFxuICAgICAgICAgIG1hcmtlcjogJ3NxdWFyZScsXG4gICAgICAgICAgcG9pbnRzOiBbXG4gICAgICAgICAgICB7IHg6IDAsIHk6IDAgfSxcbiAgICAgICAgICAgIHsgeDogMiwgeTogMjAgfSxcbiAgICAgICAgICAgIHsgeDogNCwgeTogNDAgfSxcbiAgICAgICAgICAgIHsgeDogNiwgeTogNjAgfSxcbiAgICAgICAgICAgIHsgeDogOCwgeTogODAgfSxcbiAgICAgICAgICAgIHsgeDogMTAsIHk6IDEwMCB9LFxuICAgICAgICAgIF0sXG4gICAgICAgIH0sXG4gICAgICAgIHtcbiAgICAgICAgICBsYWJlbDogJzEwMCBUdXJucycsXG4gICAgICAgICAgY29sb3I6ICcjYTc4YmZhJyxcbiAgICAgICAgICBtYXJrZXI6ICd0cmlhbmdsZScsXG4gICAgICAgICAgcG9pbnRzOiBbXG4gICAgICAgICAgICB7IHg6IDAsIHk6IDAgfSxcbiAgICAgICAgICAgIHsgeDogMiwgeTogOCB9LFxuICAgICAgICAgICAgeyB4OiA0LCB5OiAxNiB9LFxuICAgICAgICAgICAgeyB4OiA2LCB5OiAyNCB9LFxuICAgICAgICAgICAgeyB4OiA4LCB5OiAzMiB9LFxuICAgICAgICAgICAgeyB4OiAxMCwgeTogNDAgfSxcbiAgICAgICAgICBdLFxuICAgICAgICB9LFxuICAgICAgXSxcbiAgICB9LFxuICAgIGZpZ3VyZTI6IHtcbiAgICAgIGtpbmQ6ICd0YWJsZScsXG4gICAgICB0aXRsZTogJ0ZpZ3VyZSAyIFx1MjAxNCBDb3JlIEFsbG95IFByb3BlcnRpZXMnLFxuICAgICAgaGVhZGVyczogWydDb3JlIEFsbG95JywgJ1JlbC4gUGVybWVhYmlsaXR5JywgJ1NhdHVyYXRpb24nLCAnSGVhdCBSaXNlJ10sXG4gICAgICByb3dzOiBbXG4gICAgICAgIFsnQWlyIENvcmUnLCAnMScsICdOb25lJywgJzEuMiBcdTAwQjBDL21pbiddLFxuICAgICAgICBbJ0ZlcnJpdGUnLCAnNjQwJywgJzUuMCBBJywgJzIuNCBcdTAwQjBDL21pbiddLFxuICAgICAgICBbJ1NvZnQgSXJvbicsICcyLDAwMCcsICc4LjUgQScsICc0LjEgXHUwMEIwQy9taW4nXSxcbiAgICAgICAgWydQZXJtYWxsb3knLCAnOCwwMDAnLCAnNi4wIEEnLCAnMy4zIFx1MDBCMEMvbWluJ10sXG4gICAgICBdLFxuICAgIH0sXG4gICAgcXVlc3Rpb25zOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAncGh5Ni1xMScsXG4gICAgICAgIGtpbmQ6ICd2YXJpYWJsZS10YWcnLFxuICAgICAgICBwcm9tcHRIdG1sOiAnSW4gRmlndXJlIDEsIHRhZyB0aGUgPHN0cm9uZz5EZXBlbmRlbnQgVmFyaWFibGU8L3N0cm9uZz4gdGhhdCByZXNwb25kcyB0byBjb2lsIGN1cnJlbnQuIDxlbT5UYXAgdGhlIGF4aXMgbGFiZWwgb24gRmlnLiAxIG9yIHNlbGVjdCBiZWxvdzo8L2VtPicsXG4gICAgICAgIGNob2ljZXM6IFtcbiAgICAgICAgICAnTGlmdCBGb3JjZSAoTiknLFxuICAgICAgICAgICdDb2lsIEN1cnJlbnQgKEEpJyxcbiAgICAgICAgICAnUmVsYXRpdmUgUGVybWVhYmlsaXR5JyxcbiAgICAgICAgICAnSGVhdCBSaXNlIChcdTAwQjBDL21pbiknLFxuICAgICAgICBdLFxuICAgICAgICBjb3JyZWN0SW5kZXg6IDAsXG4gICAgICAgIGV4cGxhbmF0aW9uOiAnTGlmdCBGb3JjZSAoWS1heGlzKSBpcyB0aGUgbWVhc3VyZWQgb3V0cHV0IHByb2R1Y2VkIGJ5IHZhcnlpbmcgY29pbCBjdXJyZW50LicsXG4gICAgICAgIGF4aXNGaWd1cmU6IDEsXG4gICAgICAgIGF4aXNDaG9pY2VzOiB7IHhDaG9pY2VJbmRleDogMSwgeUNob2ljZUluZGV4OiAwIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ3BoeTYtcTInLFxuICAgICAgICBraW5kOiAndHJlbmQtaW50ZXJwb2xhdGUnLFxuICAgICAgICBwcm9tcHRIdG1sOiAnVHJhY2UgRmlndXJlIDEgdG8gaW50ZXJwb2xhdGUgdGhlIDxzdHJvbmc+TGlmdCBGb3JjZTwvc3Ryb25nPiBvZiB0aGUgPHN0cm9uZz4yNTAtVHVybjwvc3Ryb25nPiBjb2lsIGF0IDxzdHJvbmc+Ny4wIEE8L3N0cm9uZz4uJyxcbiAgICAgICAgY2hvaWNlczogWycyOCBOJywgJzcwIE4nLCAnMTEwIE4nLCAnMTQwIE4nXSxcbiAgICAgICAgY29ycmVjdEluZGV4OiAxLFxuICAgICAgICBleHBsYW5hdGlvbjogJ1RoZSAyNTAtVHVybiBjb2lsIHNjYWxlcyBsaW5lYXJseSBhdCAxMCBOL0E6IDcuMCBBIFx1MDBENyAxMCBOL0EgPSA3MCBOLicsXG4gICAgICB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ2Flcm9zb2wtYWxiZWRvJyxcbiAgICBjb2RlOiAnQVRNLTA3JyxcbiAgICBkaXNjaXBsaW5lOiAnQXRtb3NwaGVyaWMgU2NpZW5jZScsXG4gICAgdGl0bGU6ICdTdHJhdG9zcGhlcmljIEFlcm9zb2wgQWxiZWRvIENvb2xpbmcnLFxuICAgIGJyaWVmOiAnQ2xpbWF0ZSBtb2RlbHMgc2ltdWxhdGVkIGdsb2JhbCBzdXJmYWNlIGNvb2xpbmcgdnMuIGFlcm9zb2wgb3B0aWNhbCBkZXB0aCBmb3IgdHdvIHBhcnRpY2xlIHJhZGlpIChGaWcuIDEpIGFuZCB0cmFja2VkIHJlc2lkZW5jZSB0aW1lIGJ5IGluamVjdGlvbiBhbHRpdHVkZSAoRmlnLiAyKS4nLFxuICAgIGZpZ3VyZTE6IHtcbiAgICAgIGtpbmQ6ICdncmFwaCcsXG4gICAgICB0aXRsZTogJ0ZpZ3VyZSAxIFx1MjAxNCBTdXJmYWNlIENvb2xpbmcgdnMuIE9wdGljYWwgRGVwdGgnLFxuICAgICAgeExhYmVsOiAnT3B0aWNhbCBEZXB0aCcsXG4gICAgICB4VW5pdDogJ1x1MDNDNCcsXG4gICAgICB5TGFiZWw6ICdTdXJmYWNlIENvb2xpbmcnLFxuICAgICAgeVVuaXQ6ICdcdTAzOTRcdTAwQjBDJyxcbiAgICAgIHhNaW46IDAsXG4gICAgICB4TWF4OiAwLjUsXG4gICAgICB4U3RlcDogMC4xLFxuICAgICAgeU1pbjogMCxcbiAgICAgIHlNYXg6IDIuMCxcbiAgICAgIHlTdGVwOiAwLjQsXG4gICAgICB4RGVjaW1hbHM6IDIsXG4gICAgICB5RGVjaW1hbHM6IDIsXG4gICAgICBzZXJpZXM6IFtcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnMC4yIFx1MDNCQ20gUmFkaXVzJyxcbiAgICAgICAgICBjb2xvcjogJyMzOGJkZjgnLFxuICAgICAgICAgIG1hcmtlcjogJ2NpcmNsZScsXG4gICAgICAgICAgcG9pbnRzOiBbXG4gICAgICAgICAgICB7IHg6IDAuMCwgeTogMC4wIH0sXG4gICAgICAgICAgICB7IHg6IDAuMSwgeTogMC40IH0sXG4gICAgICAgICAgICB7IHg6IDAuMiwgeTogMC44IH0sXG4gICAgICAgICAgICB7IHg6IDAuMywgeTogMS4yIH0sXG4gICAgICAgICAgICB7IHg6IDAuNCwgeTogMS42IH0sXG4gICAgICAgICAgICB7IHg6IDAuNSwgeTogMi4wIH0sXG4gICAgICAgICAgXSxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnMS4wIFx1MDNCQ20gUmFkaXVzJyxcbiAgICAgICAgICBjb2xvcjogJyNmYmJmMjQnLFxuICAgICAgICAgIG1hcmtlcjogJ3NxdWFyZScsXG4gICAgICAgICAgcG9pbnRzOiBbXG4gICAgICAgICAgICB7IHg6IDAuMCwgeTogMC4wIH0sXG4gICAgICAgICAgICB7IHg6IDAuMSwgeTogMC4xNSB9LFxuICAgICAgICAgICAgeyB4OiAwLjIsIHk6IDAuMyB9LFxuICAgICAgICAgICAgeyB4OiAwLjMsIHk6IDAuNDUgfSxcbiAgICAgICAgICAgIHsgeDogMC40LCB5OiAwLjYgfSxcbiAgICAgICAgICAgIHsgeDogMC41LCB5OiAwLjc1IH0sXG4gICAgICAgICAgXSxcbiAgICAgICAgfSxcbiAgICAgIF0sXG4gICAgfSxcbiAgICBmaWd1cmUyOiB7XG4gICAgICBraW5kOiAndGFibGUnLFxuICAgICAgdGl0bGU6ICdGaWd1cmUgMiBcdTIwMTQgSW5qZWN0aW9uIEFsdGl0dWRlIERpc3BlcnNpb24nLFxuICAgICAgaGVhZGVyczogWydBbHRpdHVkZScsICdSZXNpZGVuY2UgVGltZScsICdMYXRpdHVkaW5hbCBTcHJlYWQnXSxcbiAgICAgIHJvd3M6IFtcbiAgICAgICAgWycxMiBrbScsICczIG1vbnRocycsICcyNVx1MDBCMCddLFxuICAgICAgICBbJzE4IGttJywgJzE0IG1vbnRocycsICc2NVx1MDBCMCddLFxuICAgICAgICBbJzI0IGttJywgJzI2IG1vbnRocycsICcxMjBcdTAwQjAnXSxcbiAgICAgICAgWyczMCBrbScsICczNCBtb250aHMnLCAnMTYwXHUwMEIwJ10sXG4gICAgICBdLFxuICAgIH0sXG4gICAgcXVlc3Rpb25zOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnYXRtNy1xMScsXG4gICAgICAgIGtpbmQ6ICd0cmVuZC1pbnRlcnBvbGF0ZScsXG4gICAgICAgIHByb21wdEh0bWw6ICdUcmFjZSBGaWd1cmUgMSB0byBpbnRlcnBvbGF0ZSA8c3Ryb25nPlN1cmZhY2UgQ29vbGluZzwvc3Ryb25nPiBhdCBhbiBPcHRpY2FsIERlcHRoIG9mIDxzdHJvbmc+MC4zNTwvc3Ryb25nPiBmb3IgPHN0cm9uZz4wLjIgXHUwM0JDbTwvc3Ryb25nPiBwYXJ0aWNsZXMuJyxcbiAgICAgICAgY2hvaWNlczogWycwLjUzIFx1MDM5NFx1MDBCMEMnLCAnMS4wMCBcdTAzOTRcdTAwQjBDJywgJzEuNDAgXHUwMzk0XHUwMEIwQycsICcxLjgwIFx1MDM5NFx1MDBCMEMnXSxcbiAgICAgICAgY29ycmVjdEluZGV4OiAyLFxuICAgICAgICBleHBsYW5hdGlvbjogJ0ZvciAwLjIgXHUwM0JDbSBwYXJ0aWNsZXMsIGNvb2xpbmcgaXMgMS4yMCBcdTAzOTRcdTAwQjBDIGF0IDAuMzAgYW5kIDEuNjAgXHUwMzk0XHUwMEIwQyBhdCAwLjQwLCBnaXZpbmcgMS40MCBcdTAzOTRcdTAwQjBDIGF0IDAuMzUuJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnYXRtNy1xMicsXG4gICAgICAgIGtpbmQ6ICdmbGF3ZWQtY29uY2x1c2lvbicsXG4gICAgICAgIHByb21wdEh0bWw6ICdXaGljaCBjb25jbHVzaW9uIGlzIDxzdHJvbmc+Q09OVFJBRElDVEVEPC9zdHJvbmc+IGJ5IEZpZ3VyZXMgMSBhbmQgMj8nLFxuICAgICAgICBjaG9pY2VzOiBbXG4gICAgICAgICAgJzAuMiBcdTAzQkNtIGFlcm9zb2xzIGNvb2wgbW9yZSBwZXIgdW5pdCBvcHRpY2FsIGRlcHRoIHRoYW4gMS4wIFx1MDNCQ20gYWVyb3NvbHMuJyxcbiAgICAgICAgICAnSGlnaGVyIGluamVjdGlvbiBhbHRpdHVkZSB5aWVsZHMgbG9uZ2VyIGF0bW9zcGhlcmljIHJlc2lkZW5jZSB0aW1lLicsXG4gICAgICAgICAgJzEuMCBcdTAzQkNtIGFlcm9zb2xzIGF0IDAuNCBcdTAzQzQgY29vbCBtb3JlIHRoYW4gMC4yIFx1MDNCQ20gYWVyb3NvbHMgYXQgMC4yIFx1MDNDNC4nLFxuICAgICAgICAgICdJbmplY3Rpb25zIGF0IDI0IGttIHNwcmVhZCB3aWRlciBpbiBsYXRpdHVkZSB0aGFuIGluamVjdGlvbnMgYXQgMTgga20uJyxcbiAgICAgICAgXSxcbiAgICAgICAgY29ycmVjdEluZGV4OiAyLFxuICAgICAgICBleHBsYW5hdGlvbjogJzEuMCBcdTAzQkNtIGF0IDAuNCBcdTAzQzQgeWllbGRzIG9ubHkgMC42MCBcdTAzOTRcdTAwQjBDLCB3aGVyZWFzIDAuMiBcdTAzQkNtIGF0IDAuMiBcdTAzQzQgeWllbGRzIDAuODAgXHUwMzk0XHUwMEIwQy4nLFxuICAgICAgfSxcbiAgICBdLFxuICB9LFxuICB7XG4gICAgaWQ6ICd6aW5jLWFpci1jZWxsJyxcbiAgICBjb2RlOiAnRUxDLTA4JyxcbiAgICBkaXNjaXBsaW5lOiAnRWxlY3Ryb2NoZW1pc3RyeScsXG4gICAgdGl0bGU6ICdaaW5jLUFpciBDZWxsIERpc2NoYXJnZSBDdXJ2ZScsXG4gICAgYnJpZWY6ICdMYWIgdGVzdHMgbG9nZ2VkIGNlbGwgdm9sdGFnZSBvdmVyIDEyIGhvdXJzIHVuZGVyIHRocmVlIGxvYWQgcmVzaXN0YW5jZXMgKEZpZy4gMSkgYW5kIG1lYXN1cmVkIEtPSCBlbGVjdHJvbHl0ZSBjb25kdWN0aXZpdHkgYWNyb3NzIG1vbGFyaXRpZXMgYXQgMjUgXHUwMEIwQyAoRmlnLiAyKS4nLFxuICAgIGZpZ3VyZTE6IHtcbiAgICAgIGtpbmQ6ICdncmFwaCcsXG4gICAgICB0aXRsZTogJ0ZpZ3VyZSAxIFx1MjAxNCBDZWxsIFZvbHRhZ2UgdnMuIERpc2NoYXJnZSBUaW1lJyxcbiAgICAgIHhMYWJlbDogJ0Rpc2NoYXJnZSBUaW1lJyxcbiAgICAgIHhVbml0OiAnaCcsXG4gICAgICB5TGFiZWw6ICdDZWxsIFZvbHRhZ2UnLFxuICAgICAgeVVuaXQ6ICdWJyxcbiAgICAgIHhNaW46IDAsXG4gICAgICB4TWF4OiAxMixcbiAgICAgIHhTdGVwOiAyLFxuICAgICAgeU1pbjogMCxcbiAgICAgIHlNYXg6IDEuNixcbiAgICAgIHlTdGVwOiAwLjQsXG4gICAgICB4RGVjaW1hbHM6IDEsXG4gICAgICB5RGVjaW1hbHM6IDIsXG4gICAgICBzZXJpZXM6IFtcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnNTAgXHUwM0E5IExvYWQnLFxuICAgICAgICAgIGNvbG9yOiAnIzM0ZDM5OScsXG4gICAgICAgICAgbWFya2VyOiAnY2lyY2xlJyxcbiAgICAgICAgICBwb2ludHM6IFtcbiAgICAgICAgICAgIHsgeDogMCwgeTogMS40MiB9LFxuICAgICAgICAgICAgeyB4OiAyLCB5OiAxLjM4IH0sXG4gICAgICAgICAgICB7IHg6IDQsIHk6IDEuMzUgfSxcbiAgICAgICAgICAgIHsgeDogNiwgeTogMS4zMiB9LFxuICAgICAgICAgICAgeyB4OiA4LCB5OiAxLjI4IH0sXG4gICAgICAgICAgICB7IHg6IDEwLCB5OiAxLjIgfSxcbiAgICAgICAgICAgIHsgeDogMTIsIHk6IDAuOTggfSxcbiAgICAgICAgICBdLFxuICAgICAgICB9LFxuICAgICAgICB7XG4gICAgICAgICAgbGFiZWw6ICcyNSBcdTAzQTkgTG9hZCcsXG4gICAgICAgICAgY29sb3I6ICcjMzhiZGY4JyxcbiAgICAgICAgICBtYXJrZXI6ICdzcXVhcmUnLFxuICAgICAgICAgIHBvaW50czogW1xuICAgICAgICAgICAgeyB4OiAwLCB5OiAxLjQgfSxcbiAgICAgICAgICAgIHsgeDogMiwgeTogMS4zMiB9LFxuICAgICAgICAgICAgeyB4OiA0LCB5OiAxLjI2IH0sXG4gICAgICAgICAgICB7IHg6IDYsIHk6IDEuMTggfSxcbiAgICAgICAgICAgIHsgeDogOCwgeTogMS4wMiB9LFxuICAgICAgICAgICAgeyB4OiAxMCwgeTogMC43MiB9LFxuICAgICAgICAgICAgeyB4OiAxMiwgeTogMC40IH0sXG4gICAgICAgICAgXSxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnMTAgXHUwM0E5IExvYWQnLFxuICAgICAgICAgIGNvbG9yOiAnI2Y4NzE3MScsXG4gICAgICAgICAgbWFya2VyOiAndHJpYW5nbGUnLFxuICAgICAgICAgIHBvaW50czogW1xuICAgICAgICAgICAgeyB4OiAwLCB5OiAxLjM2IH0sXG4gICAgICAgICAgICB7IHg6IDIsIHk6IDEuMTggfSxcbiAgICAgICAgICAgIHsgeDogNCwgeTogMC45NiB9LFxuICAgICAgICAgICAgeyB4OiA2LCB5OiAwLjY0IH0sXG4gICAgICAgICAgICB7IHg6IDgsIHk6IDAuMyB9LFxuICAgICAgICAgICAgeyB4OiAxMCwgeTogMC4xNCB9LFxuICAgICAgICAgICAgeyB4OiAxMiwgeTogMC4wOCB9LFxuICAgICAgICAgIF0sXG4gICAgICAgIH0sXG4gICAgICBdLFxuICAgIH0sXG4gICAgZmlndXJlMjoge1xuICAgICAga2luZDogJ2dyYXBoJyxcbiAgICAgIHRpdGxlOiAnRmlndXJlIDIgXHUyMDE0IEVsZWN0cm9seXRlIENvbmR1Y3Rpdml0eSB2cy4gS09IIE1vbGFyaXR5JyxcbiAgICAgIHhMYWJlbDogJ0tPSCBNb2xhcml0eScsXG4gICAgICB4VW5pdDogJ00nLFxuICAgICAgeUxhYmVsOiAnQ29uZHVjdGl2aXR5JyxcbiAgICAgIHlVbml0OiAnbVMvY20nLFxuICAgICAgeE1pbjogMSxcbiAgICAgIHhNYXg6IDgsXG4gICAgICB4U3RlcDogMSxcbiAgICAgIHlNaW46IDEwMCxcbiAgICAgIHlNYXg6IDcwMCxcbiAgICAgIHlTdGVwOiAxNTAsXG4gICAgICB4RGVjaW1hbHM6IDEsXG4gICAgICB5RGVjaW1hbHM6IDAsXG4gICAgICBzZXJpZXM6IFtcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnMjUgXHUwMEIwQyBLT0gnLFxuICAgICAgICAgIGNvbG9yOiAnI2E3OGJmYScsXG4gICAgICAgICAgbWFya2VyOiAnZGlhbW9uZCcsXG4gICAgICAgICAgcG9pbnRzOiBbXG4gICAgICAgICAgICB7IHg6IDEsIHk6IDE4MCB9LFxuICAgICAgICAgICAgeyB4OiAyLCB5OiAzNDAgfSxcbiAgICAgICAgICAgIHsgeDogMywgeTogNDcwIH0sXG4gICAgICAgICAgICB7IHg6IDQsIHk6IDU2MCB9LFxuICAgICAgICAgICAgeyB4OiA1LCB5OiA2MTAgfSxcbiAgICAgICAgICAgIHsgeDogNiwgeTogNjMwIH0sXG4gICAgICAgICAgICB7IHg6IDcsIHk6IDYwMCB9LFxuICAgICAgICAgICAgeyB4OiA4LCB5OiA1NDAgfSxcbiAgICAgICAgICBdLFxuICAgICAgICB9LFxuICAgICAgXSxcbiAgICB9LFxuICAgIHF1ZXN0aW9uczogW1xuICAgICAge1xuICAgICAgICBpZDogJ2VsYzgtcTEnLFxuICAgICAgICBraW5kOiAndmFyaWFibGUtdGFnJyxcbiAgICAgICAgcHJvbXB0SHRtbDogJ0luIEZpZ3VyZSAyLCB0YWcgdGhlIDxzdHJvbmc+SW5kZXBlbmRlbnQgVmFyaWFibGU8L3N0cm9uZz4gdmFyaWVkIGFjcm9zcyB0cmlhbHMgb24gdGhlIGhvcml6b250YWwgYXhpcy4gPGVtPlRhcCB0aGUgYXhpcyBsYWJlbCBvbiBGaWcuIDIgb3Igc2VsZWN0IGJlbG93OjwvZW0+JyxcbiAgICAgICAgY2hvaWNlczogW1xuICAgICAgICAgICdLT0ggTW9sYXJpdHkgKE0pJyxcbiAgICAgICAgICAnQ29uZHVjdGl2aXR5IChtUy9jbSknLFxuICAgICAgICAgICdDZWxsIFZvbHRhZ2UgKFYpJyxcbiAgICAgICAgICAnRGlzY2hhcmdlIFRpbWUgKGgpJyxcbiAgICAgICAgXSxcbiAgICAgICAgY29ycmVjdEluZGV4OiAwLFxuICAgICAgICBleHBsYW5hdGlvbjogJ0tPSCBNb2xhcml0eSAoWC1heGlzIGluIEZpZy4gMikgaXMgdGhlIGluZGVwZW5kZW50IHZhcmlhYmxlIG1hbmlwdWxhdGVkIGFjcm9zcyBlbGVjdHJvbHl0ZSB0cmlhbHMuJyxcbiAgICAgICAgYXhpc0ZpZ3VyZTogMixcbiAgICAgICAgYXhpc0Nob2ljZXM6IHsgeENob2ljZUluZGV4OiAwLCB5Q2hvaWNlSW5kZXg6IDEgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnZWxjOC1xMicsXG4gICAgICAgIGtpbmQ6ICdmbGF3ZWQtY29uY2x1c2lvbicsXG4gICAgICAgIHByb21wdEh0bWw6ICdXaGljaCBjb25jbHVzaW9uIGlzIDxzdHJvbmc+Q09OVFJBRElDVEVEPC9zdHJvbmc+IGJ5IEZpZ3VyZXMgMSBhbmQgMj8nLFxuICAgICAgICBjaG9pY2VzOiBbXG4gICAgICAgICAgJ0EgNTAgXHUwM0E5IGxvYWQgc3VzdGFpbnMgY2VsbCB2b2x0YWdlIGxvbmdlciB0aGFuIGEgMTAgXHUwM0E5IGxvYWQuJyxcbiAgICAgICAgICAnRWxlY3Ryb2x5dGUgY29uZHVjdGl2aXR5IHBlYWtzIG5lYXIgNiBNIEtPSC4nLFxuICAgICAgICAgICdJbmNyZWFzaW5nIEtPSCBhYm92ZSA2IE0ga2VlcHMgcmFpc2luZyBjb25kdWN0aXZpdHkuJyxcbiAgICAgICAgICAnVW5kZXIgYSAyNSBcdTAzQTkgbG9hZCwgdm9sdGFnZSBmYWxscyBiZWxvdyAxLjAgViBiZXR3ZWVuIDggaCBhbmQgMTAgaC4nLFxuICAgICAgICBdLFxuICAgICAgICBjb3JyZWN0SW5kZXg6IDIsXG4gICAgICAgIGV4cGxhbmF0aW9uOiAnRmlnLiAyIHNob3dzIGNvbmR1Y3Rpdml0eSBwZWFrcyBhdCA2MzAgbVMvY20gKDYgTSkgYW5kIGRlY2xpbmVzIHRvIDU0MCBtUy9jbSBhdCA4IE0uJyxcbiAgICAgIH0sXG4gICAgXSxcbiAgfSxcbl07XG4iLCAiaW1wb3J0IHsgR3JhcGhGaWd1cmUsIEdyYXBoU2VyaWVzIH0gZnJvbSAnLi90eXBlcyc7XG5cbmludGVyZmFjZSBSZWN0IHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHc6IG51bWJlcjtcbiAgaDogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENyb3NzaGFpclN0YXRlIHtcbiAgYWN0aXZlOiBib29sZWFuO1xuICBweDogbnVtYmVyO1xuICBweTogbnVtYmVyO1xuICBkYXRhWDogbnVtYmVyO1xuICBkYXRhWTogbnVtYmVyO1xufVxuXG5leHBvcnQgY2xhc3MgR3JhcGhSZW5kZXJlciB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSBmaWd1cmU6IEdyYXBoRmlndXJlIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgd2lkdGggPSA0MDA7XG4gIHByaXZhdGUgaGVpZ2h0ID0gMjQwO1xuICBwcml2YXRlIHJldmVhbCA9IDE7XG4gIHByaXZhdGUgY3Jvc3NoYWlyOiBDcm9zc2hhaXJTdGF0ZSA9IHsgYWN0aXZlOiBmYWxzZSwgcHg6IDAsIHB5OiAwLCBkYXRhWDogMCwgZGF0YVk6IDAgfTtcbiAgcHJpdmF0ZSBheGlzSW50ZXJhY3RpdmUgPSBmYWxzZTtcbiAgcHJpdmF0ZSBob3ZlcmVkQXhpczogJ3gnIHwgJ3knIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgeExhYmVsUmVjdDogUmVjdCA9IHsgeDogMCwgeTogMCwgdzogMCwgaDogMCB9O1xuICBwcml2YXRlIHlMYWJlbFJlY3Q6IFJlY3QgPSB7IHg6IDAsIHk6IDAsIHc6IDAsIGg6IDAgfTtcbiAgcHJpdmF0ZSBwbG90UmVjdDogUmVjdCA9IHsgeDogNTYsIHk6IDI2LCB3OiAzMDAsIGg6IDE2MCB9O1xuICBwcml2YXRlIG9uQXhpc1RhcD86IChheGlzOiAneCcgfCAneScpID0+IHZvaWQ7XG4gIHByaXZhdGUgb25UcmFjZU1vdmU/OiAoZGF0YVg6IG51bWJlciwgZGF0YVk6IG51bWJlcikgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcihcbiAgICBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50LFxuICAgIGNhbGxiYWNrcz86IHtcbiAgICAgIG9uQXhpc1RhcD86IChheGlzOiAneCcgfCAneScpID0+IHZvaWQ7XG4gICAgICBvblRyYWNlTW92ZT86IChkYXRhWDogbnVtYmVyLCBkYXRhWTogbnVtYmVyKSA9PiB2b2lkO1xuICAgIH1cbiAgKSB7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCFjdHgpIHRocm93IG5ldyBFcnJvcignRmFpbGVkIHRvIGdldCAyRCBjb250ZXh0IGZvciBncmFwaCBjYW52YXMnKTtcbiAgICB0aGlzLmN0eCA9IGN0eDtcbiAgICB0aGlzLm9uQXhpc1RhcCA9IGNhbGxiYWNrcz8ub25BeGlzVGFwO1xuICAgIHRoaXMub25UcmFjZU1vdmUgPSBjYWxsYmFja3M/Lm9uVHJhY2VNb3ZlO1xuICAgIHRoaXMuYmluZEV2ZW50cygpO1xuICAgIHRoaXMucmVzaXplKCk7XG4gIH1cblxuICBwdWJsaWMgc2V0RmlndXJlKGZpZzogR3JhcGhGaWd1cmUgfCBudWxsKTogdm9pZCB7XG4gICAgdGhpcy5maWd1cmUgPSBmaWc7XG4gICAgdGhpcy5yZXZlYWwgPSAwO1xuICAgIHRoaXMuY3Jvc3NoYWlyLmFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMuaG92ZXJlZEF4aXMgPSBudWxsO1xuICAgIHRoaXMucmVzaXplKCk7XG4gICAgdGhpcy5yZW5kZXIoKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRBeGlzSW50ZXJhY3RpdmUoZW5hYmxlZDogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuYXhpc0ludGVyYWN0aXZlID0gZW5hYmxlZDtcbiAgICBpZiAoIWVuYWJsZWQpIHRoaXMuaG92ZXJlZEF4aXMgPSBudWxsO1xuICB9XG5cbiAgcHVibGljIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICBjb25zdCBwYXJlbnQgPSB0aGlzLmNhbnZhcy5wYXJlbnRFbGVtZW50O1xuICAgIGlmICghcGFyZW50KSByZXR1cm47XG4gICAgY29uc3QgcmVjdCA9IHBhcmVudC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBpZiAocmVjdC53aWR0aCA8IDEwIHx8IHJlY3QuaGVpZ2h0IDwgMTApIHJldHVybjtcbiAgICBjb25zdCBkcHIgPSBNYXRoLm1pbih3aW5kb3cuZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKTtcbiAgICB0aGlzLndpZHRoID0gcmVjdC53aWR0aDtcbiAgICB0aGlzLmhlaWdodCA9IHJlY3QuaGVpZ2h0O1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcih0aGlzLndpZHRoICogZHByKSk7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcih0aGlzLmhlaWdodCAqIGRwcikpO1xuICAgIHRoaXMuY3R4LnNldFRyYW5zZm9ybShkcHIsIDAsIDAsIGRwciwgMCwgMCk7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5yZXZlYWwgPCAxKSB7XG4gICAgICB0aGlzLnJldmVhbCA9IE1hdGgubWluKDEsIHRoaXMucmV2ZWFsICsgZHQgKiAzLjIpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYmluZEV2ZW50cygpOiB2b2lkIHtcbiAgICBjb25zdCBnZXRMb2NhbCA9IChldjogUG9pbnRlckV2ZW50KSA9PiB7XG4gICAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCBpc1RvdWNoID0gZXYucG9pbnRlclR5cGUgPT09ICd0b3VjaCc7XG4gICAgICBjb25zdCB4ID0gZXYuY2xpZW50WCAtIHJlY3QubGVmdDtcbiAgICAgIGNvbnN0IHkgPSBldi5jbGllbnRZIC0gcmVjdC50b3AgLSAoaXNUb3VjaCA/IDE4IDogMCk7XG4gICAgICByZXR1cm4geyB4LCB5LCByYXdYOiBldi5jbGllbnRYIC0gcmVjdC5sZWZ0LCByYXdZOiBldi5jbGllbnRZIC0gcmVjdC50b3AgfTtcbiAgICB9O1xuXG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZXYpID0+IHtcbiAgICAgIGlmICghdGhpcy5maWd1cmUpIHJldHVybjtcbiAgICAgIGNvbnN0IHsgeCwgeSwgcmF3WCwgcmF3WSB9ID0gZ2V0TG9jYWwoZXYpO1xuXG4gICAgICBpZiAodGhpcy5heGlzSW50ZXJhY3RpdmUpIHtcbiAgICAgICAgaWYgKHRoaXMuaGl0UmVjdChyYXdYLCByYXdZLCB0aGlzLnhMYWJlbFJlY3QpKSB7XG4gICAgICAgICAgdGhpcy5vbkF4aXNUYXA/LigneCcpO1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBpZiAodGhpcy5oaXRSZWN0KHJhd1gsIHJhd1ksIHRoaXMueUxhYmVsUmVjdCkpIHtcbiAgICAgICAgICB0aGlzLm9uQXhpc1RhcD8uKCd5Jyk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIHRoaXMudXBkYXRlQ3Jvc3NoYWlyKHgsIHkpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCAoZXYpID0+IHtcbiAgICAgIGlmICghdGhpcy5maWd1cmUpIHJldHVybjtcbiAgICAgIGNvbnN0IHsgeCwgeSwgcmF3WCwgcmF3WSB9ID0gZ2V0TG9jYWwoZXYpO1xuXG4gICAgICBpZiAodGhpcy5heGlzSW50ZXJhY3RpdmUpIHtcbiAgICAgICAgaWYgKHRoaXMuaGl0UmVjdChyYXdYLCByYXdZLCB0aGlzLnhMYWJlbFJlY3QpKSB7XG4gICAgICAgICAgdGhpcy5ob3ZlcmVkQXhpcyA9ICd4JztcbiAgICAgICAgfSBlbHNlIGlmICh0aGlzLmhpdFJlY3QocmF3WCwgcmF3WSwgdGhpcy55TGFiZWxSZWN0KSkge1xuICAgICAgICAgIHRoaXMuaG92ZXJlZEF4aXMgPSAneSc7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5ob3ZlcmVkQXhpcyA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuaG92ZXJlZEF4aXMgPSBudWxsO1xuICAgICAgfVxuXG4gICAgICB0aGlzLnVwZGF0ZUNyb3NzaGFpcih4LCB5KTtcbiAgICB9KTtcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJsZWF2ZScsICgpID0+IHtcbiAgICAgIHRoaXMuY3Jvc3NoYWlyLmFjdGl2ZSA9IGZhbHNlO1xuICAgICAgdGhpcy5ob3ZlcmVkQXhpcyA9IG51bGw7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGhpdFJlY3QoeDogbnVtYmVyLCB5OiBudW1iZXIsIHI6IFJlY3QpOiBib29sZWFuIHtcbiAgICByZXR1cm4geCA+PSByLnggJiYgeCA8PSByLnggKyByLncgJiYgeSA+PSByLnkgJiYgeSA8PSByLnkgKyByLmg7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUNyb3NzaGFpcihweDogbnVtYmVyLCBweTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZmlnID0gdGhpcy5maWd1cmU7XG4gICAgaWYgKCFmaWcpIHJldHVybjtcbiAgICBjb25zdCBwID0gdGhpcy5wbG90UmVjdDtcbiAgICBpZiAocHggPj0gcC54IC0gNCAmJiBweCA8PSBwLnggKyBwLncgKyA0ICYmIHB5ID49IHAueSAtIDQgJiYgcHkgPD0gcC55ICsgcC5oICsgNCkge1xuICAgICAgY29uc3QgY2xhbXBlZFggPSBNYXRoLm1heChwLngsIE1hdGgubWluKHAueCArIHAudywgcHgpKTtcbiAgICAgIGNvbnN0IGNsYW1wZWRZID0gTWF0aC5tYXgocC55LCBNYXRoLm1pbihwLnkgKyBwLmgsIHB5KSk7XG4gICAgICBjb25zdCBub3JtWCA9IChjbGFtcGVkWCAtIHAueCkgLyBwLnc7XG4gICAgICBjb25zdCBub3JtWSA9IDEgLSAoY2xhbXBlZFkgLSBwLnkpIC8gcC5oO1xuICAgICAgY29uc3QgZGF0YVggPSBmaWcueE1pbiArIG5vcm1YICogKGZpZy54TWF4IC0gZmlnLnhNaW4pO1xuICAgICAgY29uc3QgZGF0YVkgPSBmaWcueU1pbiArIG5vcm1ZICogKGZpZy55TWF4IC0gZmlnLnlNaW4pO1xuICAgICAgdGhpcy5jcm9zc2hhaXIgPSB7XG4gICAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICAgICAgcHg6IGNsYW1wZWRYLFxuICAgICAgICBweTogY2xhbXBlZFksXG4gICAgICAgIGRhdGFYLFxuICAgICAgICBkYXRhWSxcbiAgICAgIH07XG4gICAgICB0aGlzLm9uVHJhY2VNb3ZlPy4oZGF0YVgsIGRhdGFZKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5jcm9zc2hhaXIuYWN0aXZlID0gZmFsc2U7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBpbnRlcnBvbGF0ZVNlcmllc1koc2VyaWVzOiBHcmFwaFNlcmllcywgeFZhbDogbnVtYmVyKTogbnVtYmVyIHwgbnVsbCB7XG4gICAgY29uc3QgcHRzID0gc2VyaWVzLnBvaW50cztcbiAgICBpZiAocHRzLmxlbmd0aCA9PT0gMCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKHhWYWwgPCBwdHNbMF0ueCB8fCB4VmFsID4gcHRzW3B0cy5sZW5ndGggLSAxXS54KSByZXR1cm4gbnVsbDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHB0cy5sZW5ndGggLSAxOyBpKyspIHtcbiAgICAgIGNvbnN0IGEgPSBwdHNbaV07XG4gICAgICBjb25zdCBiID0gcHRzW2kgKyAxXTtcbiAgICAgIGlmICh4VmFsID49IGEueCAmJiB4VmFsIDw9IGIueCkge1xuICAgICAgICBjb25zdCBzcGFuID0gYi54IC0gYS54O1xuICAgICAgICBpZiAoc3BhbiA9PT0gMCkgcmV0dXJuIGEueTtcbiAgICAgICAgY29uc3QgdCA9ICh4VmFsIC0gYS54KSAvIHNwYW47XG4gICAgICAgIHJldHVybiBhLnkgKyAoYi55IC0gYS55KSAqIHQ7XG4gICAgICB9XG4gICAgfVxuICAgIHJldHVybiBwdHNbcHRzLmxlbmd0aCAtIDFdLnk7XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyKCk6IHZvaWQge1xuICAgIGNvbnN0IGZpZyA9IHRoaXMuZmlndXJlO1xuICAgIGNvbnN0IHsgY3R4LCB3aWR0aDogdywgaGVpZ2h0OiBoIH0gPSB0aGlzO1xuICAgIGN0eC5jbGVhclJlY3QoMCwgMCwgdywgaCk7XG4gICAgaWYgKCFmaWcgfHwgdyA8IDQwIHx8IGggPCA0MCkgcmV0dXJuO1xuXG4gICAgY29uc3QgY29tcGFjdCA9IGggPCAxNzUgfHwgdyA8IDM0MDtcbiAgICBjb25zdCBwYWRMZWZ0ID0gY29tcGFjdCA/IDUyIDogNjI7XG4gICAgY29uc3QgcGFkUmlnaHQgPSAxNjtcbiAgICBjb25zdCBwYWRUb3AgPSBjb21wYWN0ID8gMjIgOiAyNjtcbiAgICBjb25zdCBwYWRCb3R0b20gPSBjb21wYWN0ID8gMzYgOiA0MjtcblxuICAgIGNvbnN0IHBsb3RXID0gTWF0aC5tYXgoNDAsIHcgLSBwYWRMZWZ0IC0gcGFkUmlnaHQpO1xuICAgIGNvbnN0IHBsb3RIID0gTWF0aC5tYXgoNDAsIGggLSBwYWRUb3AgLSBwYWRCb3R0b20pO1xuICAgIHRoaXMucGxvdFJlY3QgPSB7IHg6IHBhZExlZnQsIHk6IHBhZFRvcCwgdzogcGxvdFcsIGg6IHBsb3RIIH07XG5cbiAgICBjb25zdCB0b1ggPSAodmFsOiBudW1iZXIpID0+IHBhZExlZnQgKyAoKHZhbCAtIGZpZy54TWluKSAvIChmaWcueE1heCAtIGZpZy54TWluKSkgKiBwbG90VztcbiAgICBjb25zdCB0b1kgPSAodmFsOiBudW1iZXIpID0+IHBhZFRvcCArICgxIC0gKHZhbCAtIGZpZy55TWluKSAvIChmaWcueU1heCAtIGZpZy55TWluKSkgKiBwbG90SDtcblxuICAgIC8vIFBsb3QgaW50ZXJpb3IgYmFja2dyb3VuZFxuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg3LCAxMywgMjQsIDAuNzgpJztcbiAgICBjdHguZmlsbFJlY3QocGFkTGVmdCwgcGFkVG9wLCBwbG90VywgcGxvdEgpO1xuXG4gICAgLy8gU3VidGxlIGdyaWRsaW5lcyAmIHRpY2tzXG4gICAgY3R4LmZvbnQgPSBgJHtjb21wYWN0ID8gMTAgOiAxMX1weCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG5cbiAgICAvLyBWZXJ0aWNhbCBncmlkbGluZXMgKFgpXG4gICAgY29uc3QgeENvdW50ID0gTWF0aC5yb3VuZCgoZmlnLnhNYXggLSBmaWcueE1pbikgLyBmaWcueFN0ZXApO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDw9IHhDb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCB2YWwgPSBmaWcueE1pbiArIGkgKiBmaWcueFN0ZXA7XG4gICAgICBjb25zdCB4ID0gdG9YKHZhbCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBpID09PSAwID8gJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjQyKScgOiAncmdiYSg1NiwgMTg5LCAyNDgsIDAuMTIpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyh4LCBwYWRUb3ApO1xuICAgICAgY3R4LmxpbmVUbyh4LCBwYWRUb3AgKyBwbG90SCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzhmYTljNCc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjb25zdCBsYWJlbCA9IE51bWJlci5pc0ludGVnZXIodmFsKSA/IFN0cmluZyh2YWwpIDogdmFsLnRvRml4ZWQoMSk7XG4gICAgICBjdHguZmlsbFRleHQobGFiZWwsIHgsIHBhZFRvcCArIHBsb3RIICsgMTEpO1xuICAgIH1cblxuICAgIC8vIEhvcml6b250YWwgZ3JpZGxpbmVzIChZKVxuICAgIGNvbnN0IHlDb3VudCA9IE1hdGgucm91bmQoKGZpZy55TWF4IC0gZmlnLnlNaW4pIC8gZmlnLnlTdGVwKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8PSB5Q291bnQ7IGkrKykge1xuICAgICAgY29uc3QgdmFsID0gZmlnLnlNaW4gKyBpICogZmlnLnlTdGVwO1xuICAgICAgY29uc3QgeSA9IHRvWSh2YWwpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaSA9PT0gMCA/ICdyZ2JhKDU2LCAxODksIDI0OCwgMC40MiknIDogJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjEyKSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8ocGFkTGVmdCwgeSk7XG4gICAgICBjdHgubGluZVRvKHBhZExlZnQgKyBwbG90VywgeSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzhmYTljNCc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ3JpZ2h0JztcbiAgICAgIGNvbnN0IGxhYmVsID0gTnVtYmVyLmlzSW50ZWdlcih2YWwpID8gU3RyaW5nKHZhbCkgOiB2YWwudG9GaXhlZCgxKTtcbiAgICAgIGN0eC5maWxsVGV4dChsYWJlbCwgcGFkTGVmdCAtIDcsIHkpO1xuICAgIH1cblxuICAgIC8vIFBsb3QgYm9yZGVyXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjM1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LnN0cm9rZVJlY3QocGFkTGVmdCwgcGFkVG9wLCBwbG90VywgcGxvdEgpO1xuXG4gICAgLy8gTGVnZW5kIGFsb25nIHRvcCBvZiBwbG90XG4gICAgbGV0IGxlZ1ggPSBwYWRMZWZ0ICsgNjtcbiAgICBjb25zdCBsZWdZID0gcGFkVG9wIC0gKGNvbXBhY3QgPyAxMSA6IDEzKTtcbiAgICBjdHguZm9udCA9IGA3MDAgJHtjb21wYWN0ID8gMTAgOiAxMX1weCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmYDtcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBmb3IgKGNvbnN0IHMgb2YgZmlnLnNlcmllcykge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHMuY29sb3I7XG4gICAgICBjdHguZmlsbFJlY3QobGVnWCwgbGVnWSAtIDMsIDEyLCA2KTtcbiAgICAgIGxlZ1ggKz0gMTY7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNkN2U4ZmEnO1xuICAgICAgY3R4LmZpbGxUZXh0KHMubGFiZWwsIGxlZ1gsIGxlZ1kpO1xuICAgICAgbGVnWCArPSBjdHgubWVhc3VyZVRleHQocy5sYWJlbCkud2lkdGggKyAxNDtcbiAgICB9XG5cbiAgICAvLyBTZXJpZXMgY3VydmVzIChjbGlwcGVkIHRvIHJldmVhbCBwcm9ncmVzcylcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucmVjdChwYWRMZWZ0IC0gNCwgcGFkVG9wIC0gNCwgcGxvdFcgKiB0aGlzLnJldmVhbCArIDgsIHBsb3RIICsgOCk7XG4gICAgY3R4LmNsaXAoKTtcblxuICAgIGZvciAoY29uc3QgcyBvZiBmaWcuc2VyaWVzKSB7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBzLmNvbG9yO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuNDtcbiAgICAgIGN0eC5saW5lSm9pbiA9ICdyb3VuZCc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBzLnBvaW50cy5mb3JFYWNoKChwdCwgaWR4KSA9PiB7XG4gICAgICAgIGNvbnN0IHN4ID0gdG9YKHB0LngpO1xuICAgICAgICBjb25zdCBzeSA9IHRvWShwdC55KTtcbiAgICAgICAgaWYgKGlkeCA9PT0gMCkgY3R4Lm1vdmVUbyhzeCwgc3kpO1xuICAgICAgICBlbHNlIGN0eC5saW5lVG8oc3gsIHN5KTtcbiAgICAgIH0pO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBEcmF3IHBvaW50IG1hcmtlcnNcbiAgICAgIGZvciAoY29uc3QgcHQgb2Ygcy5wb2ludHMpIHtcbiAgICAgICAgY29uc3Qgc3ggPSB0b1gocHQueCk7XG4gICAgICAgIGNvbnN0IHN5ID0gdG9ZKHB0LnkpO1xuICAgICAgICB0aGlzLmRyYXdNYXJrZXIoc3gsIHN5LCBzLm1hcmtlciwgcy5jb2xvciwgNCk7XG4gICAgICB9XG4gICAgfVxuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBBeGlzIExhYmVscyAoaW50ZXJhY3RpdmUgY2hpcHMgd2hlbiB2YXJpYWJsZS10YWcgcXVlc3Rpb24gdGFyZ2V0cyB0aGlzIGZpZ3VyZSlcbiAgICBjb25zdCB4VGV4dCA9IGAke2ZpZy54TGFiZWx9ICgke2ZpZy54VW5pdH0pYDtcbiAgICBjb25zdCB5VGV4dCA9IGAke2ZpZy55TGFiZWx9ICgke2ZpZy55VW5pdH0pYDtcblxuICAgIGN0eC5mb250ID0gYDcwMCAke2NvbXBhY3QgPyAxMC41IDogMTEuNX1weCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmYDtcbiAgICBjb25zdCB4VGV4dFcgPSBjdHgubWVhc3VyZVRleHQoeFRleHQpLndpZHRoO1xuICAgIHRoaXMueExhYmVsUmVjdCA9IHtcbiAgICAgIHg6IHBhZExlZnQgKyBwbG90VyAqIDAuNSAtIHhUZXh0VyAqIDAuNSAtIDEyLFxuICAgICAgeTogcGFkVG9wICsgcGxvdEggKyAoY29tcGFjdCA/IDE4IDogMjIpLFxuICAgICAgdzogeFRleHRXICsgMjQsXG4gICAgICBoOiAxOCxcbiAgICB9O1xuICAgIHRoaXMueUxhYmVsUmVjdCA9IHtcbiAgICAgIHg6IDIsXG4gICAgICB5OiBwYWRUb3AgKyBwbG90SCAqIDAuNSAtIDY0LFxuICAgICAgdzogMjIsXG4gICAgICBoOiAxMjgsXG4gICAgfTtcblxuICAgIC8vIERyYXcgWC1heGlzIGxhYmVsXG4gICAgaWYgKHRoaXMuYXhpc0ludGVyYWN0aXZlKSB7XG4gICAgICBjb25zdCBob3ZlcmVkID0gdGhpcy5ob3ZlcmVkQXhpcyA9PT0gJ3gnO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGhvdmVyZWQgPyAncmdiYSgwLCAyMjksIDI1NSwgMC4yOCknIDogJ3JnYmEoMTY3LCAxMzksIDI1MCwgMC4xNiknO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaG92ZXJlZCA/ICcjMDBlNWZmJyA6ICdyZ2JhKDE5NiwgMTgxLCAyNTMsIDAuNzIpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBob3ZlcmVkID8gMS44IDogMS4yO1xuICAgICAgdGhpcy5yb3VuZFJlY3QodGhpcy54TGFiZWxSZWN0LngsIHRoaXMueExhYmVsUmVjdC55LCB0aGlzLnhMYWJlbFJlY3QudywgdGhpcy54TGFiZWxSZWN0LmgsIDUpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG4gICAgY3R4LmZpbGxTdHlsZSA9IHRoaXMuYXhpc0ludGVyYWN0aXZlID8gJyNlOWQ1ZmYnIDogJyNiZGQ0ZWEnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY3R4LmZpbGxUZXh0KHhUZXh0LCBwYWRMZWZ0ICsgcGxvdFcgKiAwLjUsIHRoaXMueExhYmVsUmVjdC55ICsgdGhpcy54TGFiZWxSZWN0LmggKiAwLjUpO1xuXG4gICAgLy8gRHJhdyBZLWF4aXMgbGFiZWwgKHJvdGF0ZWQpXG4gICAgY3R4LnNhdmUoKTtcbiAgICBpZiAodGhpcy5heGlzSW50ZXJhY3RpdmUpIHtcbiAgICAgIGNvbnN0IGhvdmVyZWQgPSB0aGlzLmhvdmVyZWRBeGlzID09PSAneSc7XG4gICAgICBjdHguZmlsbFN0eWxlID0gaG92ZXJlZCA/ICdyZ2JhKDAsIDIyOSwgMjU1LCAwLjI4KScgOiAncmdiYSgxNjcsIDEzOSwgMjUwLCAwLjE2KSc7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBob3ZlcmVkID8gJyMwMGU1ZmYnIDogJ3JnYmEoMTk2LCAxODEsIDI1MywgMC43MiknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IGhvdmVyZWQgPyAxLjggOiAxLjI7XG4gICAgICB0aGlzLnJvdW5kUmVjdCh0aGlzLnlMYWJlbFJlY3QueCwgdGhpcy55TGFiZWxSZWN0LnksIHRoaXMueUxhYmVsUmVjdC53LCB0aGlzLnlMYWJlbFJlY3QuaCwgNSk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cbiAgICBjdHgudHJhbnNsYXRlKDEzLCBwYWRUb3AgKyBwbG90SCAqIDAuNSk7XG4gICAgY3R4LnJvdGF0ZSgtTWF0aC5QSSAvIDIpO1xuICAgIGN0eC5maWxsU3R5bGUgPSB0aGlzLmF4aXNJbnRlcmFjdGl2ZSA/ICcjZTlkNWZmJyA6ICcjYmRkNGVhJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dCh5VGV4dCwgMCwgMCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIEdsb3dpbmcgQ3lhbiBDcm9zc2hhaXIgVHJhY2UgR3VpZGVzXG4gICAgaWYgKHRoaXMuY3Jvc3NoYWlyLmFjdGl2ZSkge1xuICAgICAgY29uc3QgeyBweCwgcHksIGRhdGFYLCBkYXRhWSB9ID0gdGhpcy5jcm9zc2hhaXI7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICAvLyBPdXRlciBnbG93IGxpbmVzXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgwLCAyMjksIDI1NSwgMC4zMiknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDQ7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHB4LCBwYWRUb3ApO1xuICAgICAgY3R4LmxpbmVUbyhweCwgcGFkVG9wICsgcGxvdEgpO1xuICAgICAgY3R4Lm1vdmVUbyhwYWRMZWZ0LCBweSk7XG4gICAgICBjdHgubGluZVRvKHBhZExlZnQgKyBwbG90VywgcHkpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBDcmlzcCBkYXNoZWQgY29yZSB0cmFjZSBsaW5lc1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMwMGU1ZmYnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuMztcbiAgICAgIGN0eC5zZXRMaW5lRGFzaChbNSwgNF0pO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhweCwgcGFkVG9wKTtcbiAgICAgIGN0eC5saW5lVG8ocHgsIHBhZFRvcCArIHBsb3RIKTtcbiAgICAgIGN0eC5tb3ZlVG8ocGFkTGVmdCwgcHkpO1xuICAgICAgY3R4LmxpbmVUbyhwYWRMZWZ0ICsgcGxvdFcsIHB5KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG5cbiAgICAgIC8vIFJldGljbGUgYXQgY3Vyc29yXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzAwZTVmZic7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS42O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhweCwgcHksIDYsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgLy8gSGlnaGxpZ2h0IGludGVycG9sYXRlZCBpbnRlcnNlY3Rpb25zIG9uIGV2ZXJ5IHNlcmllcyBhdCBjdXJyZW50IFhcbiAgICAgIGNvbnN0IHNlcmllc1JlYWRvdXRzOiBBcnJheTx7IGxhYmVsOiBzdHJpbmc7IGNvbG9yOiBzdHJpbmc7IHk6IG51bWJlciB9PiA9IFtdO1xuICAgICAgZm9yIChjb25zdCBzIG9mIGZpZy5zZXJpZXMpIHtcbiAgICAgICAgY29uc3QgaW50ZXJwWSA9IHRoaXMuaW50ZXJwb2xhdGVTZXJpZXNZKHMsIGRhdGFYKTtcbiAgICAgICAgaWYgKGludGVycFkgIT09IG51bGwpIHtcbiAgICAgICAgICBjb25zdCBzeSA9IHRvWShpbnRlcnBZKTtcbiAgICAgICAgICBjdHguZmlsbFN0eWxlID0gJyMwNzEzMjInO1xuICAgICAgICAgIGN0eC5zdHJva2VTdHlsZSA9IHMuY29sb3I7XG4gICAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuMjtcbiAgICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgICAgY3R4LmFyYyhweCwgc3ksIDUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgICAgICBzZXJpZXNSZWFkb3V0cy5wdXNoKHsgbGFiZWw6IHMubGFiZWwsIGNvbG9yOiBzLmNvbG9yLCB5OiBpbnRlcnBZIH0pO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIFgtYXhpcyBnbG93aW5nIHJlYWRvdXQgcGlsbFxuICAgICAgY29uc3QgeERlYyA9IGZpZy54RGVjaW1hbHMgPz8gMTtcbiAgICAgIGNvbnN0IHlEZWMgPSBmaWcueURlY2ltYWxzID8/IDE7XG4gICAgICBjb25zdCB4UmVhZG91dCA9IGAke2RhdGFYLnRvRml4ZWQoeERlYyl9ICR7ZmlnLnhVbml0fWA7XG4gICAgICBjb25zdCB5UmVhZG91dCA9IGAke2RhdGFZLnRvRml4ZWQoeURlYyl9YDtcblxuICAgICAgY3R4LmZvbnQgPSAnNzAwIDEwLjVweCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICAgIGNvbnN0IHhQaWxsVyA9IE1hdGgubWF4KDU0LCBjdHgubWVhc3VyZVRleHQoeFJlYWRvdXQpLndpZHRoICsgMTIpO1xuICAgICAgY29uc3QgeFBpbGxYID0gTWF0aC5tYXgocGFkTGVmdCwgTWF0aC5taW4ocGFkTGVmdCArIHBsb3RXIC0geFBpbGxXLCBweCAtIHhQaWxsVyAqIDAuNSkpO1xuICAgICAgY29uc3QgeFBpbGxZID0gcGFkVG9wICsgcGxvdEggKyAyO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMDQxZDJlJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMDBlNWZmJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjI7XG4gICAgICB0aGlzLnJvdW5kUmVjdCh4UGlsbFgsIHhQaWxsWSwgeFBpbGxXLCAxOCwgNCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMDBlNWZmJztcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgIGN0eC5maWxsVGV4dCh4UmVhZG91dCwgeFBpbGxYICsgeFBpbGxXICogMC41LCB4UGlsbFkgKyA5KTtcblxuICAgICAgLy8gWS1heGlzIGdsb3dpbmcgcmVhZG91dCBwaWxsXG4gICAgICBjb25zdCB5UGlsbFcgPSBNYXRoLm1heCg0MCwgY3R4Lm1lYXN1cmVUZXh0KHlSZWFkb3V0KS53aWR0aCArIDEwKTtcbiAgICAgIGNvbnN0IHlQaWxsWCA9IE1hdGgubWF4KDIsIHBhZExlZnQgLSB5UGlsbFcgLSAzKTtcbiAgICAgIGNvbnN0IHlQaWxsWSA9IE1hdGgubWF4KHBhZFRvcCwgTWF0aC5taW4ocGFkVG9wICsgcGxvdEggLSAxOCwgcHkgLSA5KSk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyMwNDFkMmUnO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMwMGU1ZmYnO1xuICAgICAgdGhpcy5yb3VuZFJlY3QoeVBpbGxYLCB5UGlsbFksIHlQaWxsVywgMTgsIDQpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzAwZTVmZic7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHguZmlsbFRleHQoeVJlYWRvdXQsIHlQaWxsWCArIHlQaWxsVyAqIDAuNSwgeVBpbGxZICsgOSk7XG5cbiAgICAgIC8vIENvbXBhY3QgZmxvYXRpbmcgY3VydmUgcmVhZG91dCBjYXJkIGluc2lkZSB0b3AtcmlnaHQgb3IgdG9wLWxlZnQgb2YgcGxvdFxuICAgICAgaWYgKHNlcmllc1JlYWRvdXRzLmxlbmd0aCA+IDAgJiYgIWNvbXBhY3QpIHtcbiAgICAgICAgY29uc3QgYm94VyA9IDE0ODtcbiAgICAgICAgY29uc3QgYm94SCA9IDE0ICsgc2VyaWVzUmVhZG91dHMubGVuZ3RoICogMTQ7XG4gICAgICAgIGNvbnN0IG9uTGVmdCA9IHB4ID4gcGFkTGVmdCArIHBsb3RXICogMC41NTtcbiAgICAgICAgY29uc3QgYnggPSBvbkxlZnQgPyBwYWRMZWZ0ICsgOCA6IHBhZExlZnQgKyBwbG90VyAtIGJveFcgLSA4O1xuICAgICAgICBjb25zdCBieSA9IHBhZFRvcCArIDg7XG5cbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDYsIDE2LCAzMCwgMC44OCknO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgwLCAyMjksIDI1NSwgMC40NSknO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICAgICAgdGhpcy5yb3VuZFJlY3QoYngsIGJ5LCBib3hXLCBib3hILCA2KTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAgIGN0eC5mb250ID0gJzcwMCAxMHB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgICBzZXJpZXNSZWFkb3V0cy5mb3JFYWNoKChzciwgaWR4KSA9PiB7XG4gICAgICAgICAgY29uc3QgcnkgPSBieSArIDExICsgaWR4ICogMTQ7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9IHNyLmNvbG9yO1xuICAgICAgICAgIGN0eC5maWxsUmVjdChieCArIDcsIHJ5IC0gMywgNiwgNik7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZTVmMmZmJztcbiAgICAgICAgICBjdHguZmlsbFRleHQoYCR7c3IubGFiZWx9OiAke3NyLnkudG9GaXhlZCh5RGVjKX1gLCBieCArIDE3LCByeSk7XG4gICAgICAgIH0pO1xuICAgICAgfVxuXG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd01hcmtlcih4OiBudW1iZXIsIHk6IG51bWJlciwgc2hhcGU6IEdyYXBoU2VyaWVzWydtYXJrZXInXSwgY29sb3I6IHN0cmluZywgcjogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGNvbG9yO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMDcxMTFlJztcbiAgICBjdHgubGluZVdpZHRoID0gMS40O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBpZiAoc2hhcGUgPT09ICdjaXJjbGUnKSB7XG4gICAgICBjdHguYXJjKHgsIHksIHIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICB9IGVsc2UgaWYgKHNoYXBlID09PSAnc3F1YXJlJykge1xuICAgICAgY3R4LnJlY3QoeCAtIHIsIHkgLSByLCByICogMiwgciAqIDIpO1xuICAgIH0gZWxzZSBpZiAoc2hhcGUgPT09ICd0cmlhbmdsZScpIHtcbiAgICAgIGN0eC5tb3ZlVG8oeCwgeSAtIHIgLSAxKTtcbiAgICAgIGN0eC5saW5lVG8oeCArIHIgKyAxLCB5ICsgcik7XG4gICAgICBjdHgubGluZVRvKHggLSByIC0gMSwgeSArIHIpO1xuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIH0gZWxzZSB7XG4gICAgICBjdHgubW92ZVRvKHgsIHkgLSByIC0gMSk7XG4gICAgICBjdHgubGluZVRvKHggKyByICsgMSwgeSk7XG4gICAgICBjdHgubGluZVRvKHgsIHkgKyByICsgMSk7XG4gICAgICBjdHgubGluZVRvKHggLSByIC0gMSwgeSk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgfVxuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByb3VuZFJlY3QoeDogbnVtYmVyLCB5OiBudW1iZXIsIHc6IG51bWJlciwgaDogbnVtYmVyLCByOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyh4ICsgciwgeSk7XG4gICAgY3R4LmxpbmVUbyh4ICsgdyAtIHIsIHkpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKHggKyB3LCB5LCB4ICsgdywgeSArIHIpO1xuICAgIGN0eC5saW5lVG8oeCArIHcsIHkgKyBoIC0gcik7XG4gICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oeCArIHcsIHkgKyBoLCB4ICsgdyAtIHIsIHkgKyBoKTtcbiAgICBjdHgubGluZVRvKHggKyByLCB5ICsgaCk7XG4gICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oeCwgeSArIGgsIHgsIHkgKyBoIC0gcik7XG4gICAgY3R4LmxpbmVUbyh4LCB5ICsgcik7XG4gICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oeCwgeSwgeCArIHIsIHkpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgfVxufVxuIiwgImltcG9ydCB7IGxvYWRTdGF0ZSwgc2F2ZVN0YXRlIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5pbXBvcnQgeyBBbWJpZW50TGFiQ2FudmFzIH0gZnJvbSAnLi9hbWJpZW50Q2FudmFzJztcbmltcG9ydCB7IExhYkF1ZGlvIH0gZnJvbSAnLi9hdWRpb01hbmFnZXInO1xuaW1wb3J0IHsgRE9TU0lFUlMgfSBmcm9tICcuL2Rvc3NpZXJzJztcbmltcG9ydCB7IEdyYXBoUmVuZGVyZXIgfSBmcm9tICcuL2dyYXBoUmVuZGVyZXInO1xuaW1wb3J0IHtcbiAgRG9zc2llcixcbiAgRG9zc2llclF1ZXN0aW9uLFxuICBHYW1lU3RhdGVTbmFwc2hvdCxcbiAgUGVyc2lzdGVudFJlY29yZCxcbiAgUXVlc3Rpb25LaW5kLFxuICBTY3JlZW5OYW1lLFxuICBTa2lsbFRhbGx5LFxuICBUYWJsZUZpZ3VyZSxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmNvbnN0IFFVRVNUSU9OX1RJTUVfTElNSVQgPSAyMC4wO1xuY29uc3QgQkxVRV9DT05GSVJNX0RVUkFUSU9OID0gMC4yODtcbmNvbnN0IEZFRURCQUNLX0NPUlJFQ1RfRFVSQVRJT04gPSAwLjk1O1xuY29uc3QgRkVFREJBQ0tfV1JPTkdfRFVSQVRJT04gPSAxLjI1O1xuY29uc3QgVElNRU9VVF9QRU5BTFRZID0gNTA7XG5cbmNvbnN0IERFRkFVTFRfUkVDT1JEOiBQZXJzaXN0ZW50UmVjb3JkID0ge1xuICBiZXN0U2NvcmU6IDAsXG4gIGJlc3RBY2N1cmFjeTogMCxcbiAgc3ByaW50c0NvbXBsZXRlZDogMCxcbn07XG5cbmludGVyZmFjZSBGbGF0UXVlc3Rpb25JdGVtIHtcbiAgZG9zc2llckluZGV4OiBudW1iZXI7XG4gIGRvc3NpZXI6IERvc3NpZXI7XG4gIHF1ZXN0aW9uOiBEb3NzaWVyUXVlc3Rpb247XG59XG5cbmNsYXNzIEdyYXBoVHJhY2VTcHJpbnRBcHAge1xuICBwcml2YXRlIGFtYmllbnQ6IEFtYmllbnRMYWJDYW52YXM7XG4gIHByaXZhdGUgYXVkaW86IExhYkF1ZGlvO1xuICBwcml2YXRlIGZpZzFHcmFwaDogR3JhcGhSZW5kZXJlcjtcbiAgcHJpdmF0ZSBmaWcyR3JhcGg6IEdyYXBoUmVuZGVyZXI7XG5cbiAgcHJpdmF0ZSBpdGVtczogRmxhdFF1ZXN0aW9uSXRlbVtdID0gW107XG4gIHByaXZhdGUgcmVjb3JkOiBQZXJzaXN0ZW50UmVjb3JkID0geyAuLi5ERUZBVUxUX1JFQ09SRCB9O1xuXG4gIHByaXZhdGUgc2NyZWVuOiBTY3JlZW5OYW1lID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBwYXVzZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBjdXJyZW50SW5kZXggPSAwO1xuICBwcml2YXRlIHNjb3JlID0gMDtcbiAgcHJpdmF0ZSBzdHJlYWsgPSAwO1xuICBwcml2YXRlIGJlc3RTdHJlYWsgPSAwO1xuICBwcml2YXRlIGNvcnJlY3RDb3VudCA9IDA7XG4gIHByaXZhdGUgYW5zd2VyZWRDb3VudCA9IDA7XG4gIHByaXZhdGUgdGltZW91dHMgPSAwO1xuICBwcml2YXRlIHRpbWVSZW1haW5pbmcgPSBRVUVTVElPTl9USU1FX0xJTUlUO1xuICBwcml2YXRlIGxhc3RUaWNrU2Vjb25kID0gNjtcbiAgcHJpdmF0ZSBwaGFzZTogJ2Fuc3dlcmluZycgfCAnY29uZmlybWluZycgfCAnZmVlZGJhY2snID0gJ2Fuc3dlcmluZyc7XG4gIHByaXZhdGUgcGhhc2VUaW1lciA9IDA7XG4gIHByaXZhdGUgc2VsZWN0ZWRDaG9pY2UgPSAtMTtcbiAgcHJpdmF0ZSBhY3RpdmVUYWI6IDEgfCAyID0gMTtcbiAgcHJpdmF0ZSBsYXN0VHJhY2UgPSB7IHg6IDAsIHk6IDAgfTtcbiAgcHJpdmF0ZSBza2lsbHM6IFJlY29yZDxRdWVzdGlvbktpbmQsIFNraWxsVGFsbHk+ID0ge1xuICAgICd2YXJpYWJsZS10YWcnOiB7IGNvcnJlY3Q6IDAsIHRvdGFsOiAwIH0sXG4gICAgJ3RyZW5kLWludGVycG9sYXRlJzogeyBjb3JyZWN0OiAwLCB0b3RhbDogMCB9LFxuICAgICdmbGF3ZWQtY29uY2x1c2lvbic6IHsgY29ycmVjdDogMCwgdG90YWw6IDAgfSxcbiAgfTtcblxuICAvLyBET00gZWxlbWVudHNcbiAgcHJpdmF0ZSB0aXRsZVNjcmVlbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1zY3JlZW4nKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBwbGF5U2NyZWVuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BsYXktc2NyZWVuJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3VtbWFyeVNjcmVlbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW1tYXJ5LXNjcmVlbicpIGFzIEhUTUxFbGVtZW50O1xuXG4gIHByaXZhdGUgdGl0bGVCZXN0QmFkZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtYmVzdC1iYWRnZScpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHRpdGxlQ29udHJvbEhpbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtY29udHJvbC1oaW50JykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuU3RhcnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuUGxheUFnYWluID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wbGF5LWFnYWluJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuTXV0ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgaHVkRG9zc2llciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtZG9zc2llcicpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZFNjb3JlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zY29yZScpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZFN0cmVhayA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc3RyZWFrJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkQWNjdXJhY3kgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWFjY3VyYWN5JykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkVGltZXJUZXh0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC10aW1lci10ZXh0JykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkVGltZXJGaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC10aW1lci1maWxsJykgYXMgSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBkb3NzaWVyQ29kZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkb3NzaWVyLWNvZGUnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBkb3NzaWVyVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZG9zc2llci10aXRsZScpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHRhYkZpZzEgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGFiLWZpZzEnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSB0YWJGaWcyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RhYi1maWcyJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgZmlnMUNhcmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmlnMS1jYXJkJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmlnMkNhcmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmlnMi1jYXJkJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmlnMVRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZpZzEtdGl0bGUnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBmaWcxVGlwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZpZzEtdGlwJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmlnMlRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZpZzItdGl0bGUnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBmaWcyVGlwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZpZzItdGlwJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmlnMkdyYXBoU3RhZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmlnMi1ncmFwaC1zdGFnZScpIGFzIEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGZpZzJUYWJsZVN0YWdlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZpZzItdGFibGUtc3RhZ2UnKSBhcyBIVE1MRWxlbWVudDtcblxuICBwcml2YXRlIHFUeXBlQmFkZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncS10eXBlLWJhZGdlJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcUNvdW50ZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncS1jb3VudGVyJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcUJyaWVmID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3EtYnJpZWYnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBxUHJvbXB0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3EtcHJvbXB0JykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY2hvaWNlc0xpc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2hvaWNlcy1saXN0JykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmVlZGJhY2tCYXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmVlZGJhY2stYmFyJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmVlZGJhY2tUZXh0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZlZWRiYWNrLXRleHQnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBmZWVkYmFja0RlbHRhID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZlZWRiYWNrLWRlbHRhJykgYXMgSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBzdW1tYXJ5UmFuayA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW1tYXJ5LXJhbmsnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdW1TY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tc2NvcmUnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdW1CZXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bS1iZXN0JykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3VtQWNjdXJhY3kgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLWFjY3VyYWN5JykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3VtU3RyZWFrID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bS1zdHJlYWsnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdW1Ta2lsbFZhciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tc2tpbGwtdmFyJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3VtU2tpbGxUcmVuZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tc2tpbGwtdHJlbmQnKSBhcyBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdW1Ta2lsbEZsYXdlZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tc2tpbGwtZmxhd2VkJykgYXMgSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3VtVGltZW91dHMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLXRpbWVvdXRzJykgYXMgSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBjaG9pY2VCdXR0b25zOiBIVE1MQnV0dG9uRWxlbWVudFtdID0gW107XG4gIHByaXZhdGUgcHJldkdhbWVwYWRCdXR0b25zOiBib29sZWFuW10gPSBbXTtcbiAgcHJpdmF0ZSBsYXN0UmFmVGltZSA9IDA7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgZm9yIChsZXQgZElkeCA9IDA7IGRJZHggPCBET1NTSUVSUy5sZW5ndGg7IGRJZHgrKykge1xuICAgICAgY29uc3QgZG9zc2llciA9IERPU1NJRVJTW2RJZHhdO1xuICAgICAgZm9yIChjb25zdCBxIG9mIGRvc3NpZXIucXVlc3Rpb25zKSB7XG4gICAgICAgIHRoaXMuaXRlbXMucHVzaCh7IGRvc3NpZXJJbmRleDogZElkeCwgZG9zc2llciwgcXVlc3Rpb246IHEgfSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgYW1iaWVudENhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhbWJpZW50LWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50O1xuICAgIGNvbnN0IGZpZzFDYW52YXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmlnMS1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudDtcbiAgICBjb25zdCBmaWcyQ2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZpZzItY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG5cbiAgICB0aGlzLmFtYmllbnQgPSBuZXcgQW1iaWVudExhYkNhbnZhcyhhbWJpZW50Q2FudmFzKTtcbiAgICB0aGlzLmF1ZGlvID0gbmV3IExhYkF1ZGlvKCk7XG5cbiAgICB0aGlzLmZpZzFHcmFwaCA9IG5ldyBHcmFwaFJlbmRlcmVyKGZpZzFDYW52YXMsIHtcbiAgICAgIG9uQXhpc1RhcDogKGF4aXMpID0+IHRoaXMuaGFuZGxlQXhpc1RhcCgxLCBheGlzKSxcbiAgICAgIG9uVHJhY2VNb3ZlOiAoeCwgeSkgPT4ge1xuICAgICAgICB0aGlzLmxhc3RUcmFjZSA9IHsgeCwgeSB9O1xuICAgICAgfSxcbiAgICB9KTtcbiAgICB0aGlzLmZpZzJHcmFwaCA9IG5ldyBHcmFwaFJlbmRlcmVyKGZpZzJDYW52YXMsIHtcbiAgICAgIG9uQXhpc1RhcDogKGF4aXMpID0+IHRoaXMuaGFuZGxlQXhpc1RhcCgyLCBheGlzKSxcbiAgICAgIG9uVHJhY2VNb3ZlOiAoeCwgeSkgPT4ge1xuICAgICAgICB0aGlzLmxhc3RUcmFjZSA9IHsgeCwgeSB9O1xuICAgICAgfSxcbiAgICB9KTtcblxuICAgIHRoaXMuYWRhcHRJbnB1dENvcHkoKTtcbiAgICB0aGlzLmJpbmRVSSgpO1xuICAgIHRoaXMubG9hZFBlcnNpc3RlbnRSZWNvcmQoKTtcbiAgICB0aGlzLnJlZ2lzdGVyV2luZG93SGFuZGxlKCk7XG4gICAgdGhpcy5zeW5jTXV0ZUJ1dHRvbigpO1xuXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsICgpID0+IHRoaXMuaGFuZGxlUmVzaXplKCkpO1xuICAgIGRvY3VtZW50LmZvbnRzPy5yZWFkeS50aGVuKCgpID0+IHtcbiAgICAgIHRoaXMuaGFuZGxlUmVzaXplKCk7XG4gICAgICB0aGlzLmZpZzFHcmFwaC5yZW5kZXIoKTtcbiAgICAgIHRoaXMuZmlnMkdyYXBoLnJlbmRlcigpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5sYXN0UmFmVGltZSA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSgobm93KSA9PiB0aGlzLmxvb3Aobm93KSk7XG4gIH1cblxuICBwcml2YXRlIGFkYXB0SW5wdXRDb3B5KCk6IHZvaWQge1xuICAgIGNvbnN0IGlzQ29hcnNlID0gd2luZG93Lm1hdGNoTWVkaWE/LignKHBvaW50ZXI6IGNvYXJzZSknKS5tYXRjaGVzO1xuICAgIGlmIChpc0NvYXJzZSkge1xuICAgICAgdGhpcy50aXRsZUNvbnRyb2xIaW50LnRleHRDb250ZW50ID0gJ0RyYWcgb24gZ3JhcGhzIHRvIHRyYWNlIFx1MjAyMiBUYXAgYW55IGNob2ljZSB0byBsb2NrIGluJztcbiAgICAgIHRoaXMuZmlnMVRpcC50ZXh0Q29udGVudCA9ICdEcmFnIGZpbmdlciB0byB0cmFjZSc7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMudGl0bGVDb250cm9sSGludC50ZXh0Q29udGVudCA9ICdIb3ZlciBncmFwaHMgdG8gdHJhY2UgXHUyMDIyIENsaWNrIGNob2ljZXMgb3IgcHJlc3Mga2V5cyAxXHUyMDEzNCc7XG4gICAgICB0aGlzLmZpZzFUaXAudGV4dENvbnRlbnQgPSAnSG92ZXIgY3Vyc29yIHRvIHRyYWNlJztcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGxvYWRQZXJzaXN0ZW50UmVjb3JkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBsb2FkZWQgPSBhd2FpdCBsb2FkU3RhdGU8UGVyc2lzdGVudFJlY29yZD4oJ2dyYXBoX3RyYWNlX3JlY29yZCcsIERFRkFVTFRfUkVDT1JEKTtcbiAgICAgIGlmIChsb2FkZWQgJiYgdHlwZW9mIGxvYWRlZCA9PT0gJ29iamVjdCcpIHtcbiAgICAgICAgdGhpcy5yZWNvcmQgPSB7XG4gICAgICAgICAgYmVzdFNjb3JlOiBOdW1iZXIuaXNGaW5pdGUobG9hZGVkLmJlc3RTY29yZSkgPyBsb2FkZWQuYmVzdFNjb3JlIDogMCxcbiAgICAgICAgICBiZXN0QWNjdXJhY3k6IE51bWJlci5pc0Zpbml0ZShsb2FkZWQuYmVzdEFjY3VyYWN5KSA/IGxvYWRlZC5iZXN0QWNjdXJhY3kgOiAwLFxuICAgICAgICAgIHNwcmludHNDb21wbGV0ZWQ6IE51bWJlci5pc0Zpbml0ZShsb2FkZWQuc3ByaW50c0NvbXBsZXRlZCkgPyBsb2FkZWQuc3ByaW50c0NvbXBsZXRlZCA6IDAsXG4gICAgICAgIH07XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICB0aGlzLnJlY29yZCA9IHsgLi4uREVGQVVMVF9SRUNPUkQgfTtcbiAgICB9XG4gICAgdGhpcy50aXRsZUJlc3RCYWRnZS50ZXh0Q29udGVudCA9IGBCRVNUOiAke3RoaXMucmVjb3JkLmJlc3RTY29yZX0gUFRTYDtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgcGVyc2lzdFJlY29yZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgc2F2ZVN0YXRlKCdncmFwaF90cmFjZV9yZWNvcmQnLCB0aGlzLnJlY29yZCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBJZ25vcmUgc3RvcmFnZSBmYWlsdXJlc1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYmluZFVJKCk6IHZvaWQge1xuICAgIHRoaXMuYnRuU3RhcnQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICB0aGlzLnN0YXJ0U3ByaW50KCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0blBsYXlBZ2Fpbi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIHRoaXMuc3RhcnRTcHJpbnQoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuTXV0ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgdGhpcy5zeW5jTXV0ZUJ1dHRvbigpO1xuICAgIH0pO1xuXG4gICAgdGhpcy50YWJGaWcxLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zZXRBY3RpdmVUYWIoMSkpO1xuICAgIHRoaXMudGFiRmlnMi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc2V0QWN0aXZlVGFiKDIpKTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGV2KSA9PiB7XG4gICAgICBpZiAoZXYucmVwZWF0KSByZXR1cm47XG4gICAgICBjb25zdCBrZXkgPSBldi5rZXkudG9Mb3dlckNhc2UoKTtcbiAgICAgIGlmIChrZXkgPT09ICdtJykge1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICAgIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgICB0aGlzLnN5bmNNdXRlQnV0dG9uKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJyAmJiAoa2V5ID09PSAnZW50ZXInIHx8IGtleSA9PT0gJyAnKSkge1xuICAgICAgICBldi5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICAgIHRoaXMuc3RhcnRTcHJpbnQoKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAnZ2FtZW92ZXInICYmIChrZXkgPT09ICdlbnRlcicgfHwga2V5ID09PSAnICcpKSB7XG4gICAgICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgICAgdGhpcy5zdGFydFNwcmludCgpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiB0aGlzLnBoYXNlID09PSAnYW5zd2VyaW5nJykge1xuICAgICAgICBjb25zdCBtYXA6IFJlY29yZDxzdHJpbmcsIG51bWJlcj4gPSB7XG4gICAgICAgICAgJzEnOiAwLCBhOiAwLFxuICAgICAgICAgICcyJzogMSwgYjogMSxcbiAgICAgICAgICAnMyc6IDIsIGM6IDIsXG4gICAgICAgICAgJzQnOiAzLCBkOiAzLFxuICAgICAgICB9O1xuICAgICAgICBpZiAoa2V5IGluIG1hcCkge1xuICAgICAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgICAgICB0aGlzLnNlbGVjdENob2ljZShtYXBba2V5XSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgc3luY011dGVCdXR0b24oKTogdm9pZCB7XG4gICAgY29uc3QgbXV0ZWQgPSB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgICB0aGlzLmJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdTRlggT0ZGJyA6ICdTRlggT04nO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVSZXNpemUoKTogdm9pZCB7XG4gICAgdGhpcy5hbWJpZW50LnJlc2l6ZSgpO1xuICAgIHRoaXMuZmlnMUdyYXBoLnJlc2l6ZSgpO1xuICAgIHRoaXMuZmlnMkdyYXBoLnJlc2l6ZSgpO1xuICAgIHRoaXMuZmlnMUdyYXBoLnJlbmRlcigpO1xuICAgIHRoaXMuZmlnMkdyYXBoLnJlbmRlcigpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRBY3RpdmVUYWIodGFiOiAxIHwgMik6IHZvaWQge1xuICAgIHRoaXMuYWN0aXZlVGFiID0gdGFiO1xuICAgIHRoaXMudGFiRmlnMS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCB0YWIgPT09IDEpO1xuICAgIHRoaXMudGFiRmlnMi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCB0YWIgPT09IDIpO1xuICAgIHRoaXMuZmlnMUNhcmQuY2xhc3NMaXN0LnRvZ2dsZSgndGFiLWhpZGRlbicsIHRhYiAhPT0gMSk7XG4gICAgdGhpcy5maWcyQ2FyZC5jbGFzc0xpc3QudG9nZ2xlKCd0YWItaGlkZGVuJywgdGFiICE9PSAyKTtcbiAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4ge1xuICAgICAgdGhpcy5maWcxR3JhcGgucmVzaXplKCk7XG4gICAgICB0aGlzLmZpZzJHcmFwaC5yZXNpemUoKTtcbiAgICAgIHRoaXMuZmlnMUdyYXBoLnJlbmRlcigpO1xuICAgICAgdGhpcy5maWcyR3JhcGgucmVuZGVyKCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHNldFNjcmVlbihuZXh0OiBTY3JlZW5OYW1lKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSBuZXh0O1xuICAgIHRoaXMudGl0bGVTY3JlZW4uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgbmV4dCA9PT0gJ3RpdGxlJyk7XG4gICAgdGhpcy5wbGF5U2NyZWVuLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIG5leHQgPT09ICdwbGF5aW5nJyk7XG4gICAgdGhpcy5zdW1tYXJ5U2NyZWVuLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIG5leHQgPT09ICdnYW1lb3ZlcicpO1xuICB9XG5cbiAgcHVibGljIHN0YXJ0U3ByaW50KCk6IHZvaWQge1xuICAgIHRoaXMuY3VycmVudEluZGV4ID0gMDtcbiAgICB0aGlzLnNjb3JlID0gMDtcbiAgICB0aGlzLnN0cmVhayA9IDA7XG4gICAgdGhpcy5iZXN0U3RyZWFrID0gMDtcbiAgICB0aGlzLmNvcnJlY3RDb3VudCA9IDA7XG4gICAgdGhpcy5hbnN3ZXJlZENvdW50ID0gMDtcbiAgICB0aGlzLnRpbWVvdXRzID0gMDtcbiAgICB0aGlzLnNraWxscyA9IHtcbiAgICAgICd2YXJpYWJsZS10YWcnOiB7IGNvcnJlY3Q6IDAsIHRvdGFsOiAwIH0sXG4gICAgICAndHJlbmQtaW50ZXJwb2xhdGUnOiB7IGNvcnJlY3Q6IDAsIHRvdGFsOiAwIH0sXG4gICAgICAnZmxhd2VkLWNvbmNsdXNpb24nOiB7IGNvcnJlY3Q6IDAsIHRvdGFsOiAwIH0sXG4gICAgfTtcbiAgICB0aGlzLnNldFNjcmVlbigncGxheWluZycpO1xuICAgIHRoaXMubG9hZFF1ZXN0aW9uKDApO1xuICAgIHRoaXMuYXVkaW8ucGxheU5leHQoKTtcbiAgfVxuXG4gIHByaXZhdGUgbG9hZFF1ZXN0aW9uKGluZGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAoaW5kZXggPj0gdGhpcy5pdGVtcy5sZW5ndGgpIHtcbiAgICAgIHRoaXMuZmluaXNoU3ByaW50KCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgcHJldkRvc3NpZXJJZCA9IGluZGV4ID4gMCA/IHRoaXMuaXRlbXNbaW5kZXggLSAxXS5kb3NzaWVyLmlkIDogbnVsbDtcbiAgICBjb25zdCBpdGVtID0gdGhpcy5pdGVtc1tpbmRleF07XG4gICAgY29uc3QgeyBkb3NzaWVyLCBxdWVzdGlvbiB9ID0gaXRlbTtcblxuICAgIHRoaXMuY3VycmVudEluZGV4ID0gaW5kZXg7XG4gICAgdGhpcy50aW1lUmVtYWluaW5nID0gUVVFU1RJT05fVElNRV9MSU1JVDtcbiAgICB0aGlzLmxhc3RUaWNrU2Vjb25kID0gNjtcbiAgICB0aGlzLnBoYXNlID0gJ2Fuc3dlcmluZyc7XG4gICAgdGhpcy5waGFzZVRpbWVyID0gMDtcbiAgICB0aGlzLnNlbGVjdGVkQ2hvaWNlID0gLTE7XG5cbiAgICAvLyBIZWFkZXIgJiBIVURcbiAgICB0aGlzLmRvc3NpZXJDb2RlLnRleHRDb250ZW50ID0gZG9zc2llci5jb2RlO1xuICAgIHRoaXMuZG9zc2llclRpdGxlLnRleHRDb250ZW50ID0gZG9zc2llci50aXRsZTtcbiAgICB0aGlzLnFCcmllZi50ZXh0Q29udGVudCA9IGRvc3NpZXIuYnJpZWY7XG4gICAgdGhpcy5xQ291bnRlci50ZXh0Q29udGVudCA9IGBRICR7aW5kZXggKyAxfSAvICR7dGhpcy5pdGVtcy5sZW5ndGh9YDtcbiAgICB0aGlzLnFQcm9tcHQuaW5uZXJIVE1MID0gcXVlc3Rpb24ucHJvbXB0SHRtbDtcblxuICAgIC8vIFF1ZXN0aW9uIHR5cGUgYmFkZ2VcbiAgICB0aGlzLnFUeXBlQmFkZ2UuY2xhc3NOYW1lID0gYHEtdHlwZS1iYWRnZSAke3F1ZXN0aW9uLmtpbmR9YDtcbiAgICBpZiAocXVlc3Rpb24ua2luZCA9PT0gJ3ZhcmlhYmxlLXRhZycpIHtcbiAgICAgIHRoaXMucVR5cGVCYWRnZS50ZXh0Q29udGVudCA9ICdWQVJJQUJMRSBUQUdHSU5HJztcbiAgICB9IGVsc2UgaWYgKHF1ZXN0aW9uLmtpbmQgPT09ICd0cmVuZC1pbnRlcnBvbGF0ZScpIHtcbiAgICAgIHRoaXMucVR5cGVCYWRnZS50ZXh0Q29udGVudCA9ICdUUkVORCAmIElOVEVSUE9MQVRJT04nO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnFUeXBlQmFkZ2UudGV4dENvbnRlbnQgPSAnU1BPVCBGTEFXRUQgQ09OQ0xVU0lPTic7XG4gICAgfVxuXG4gICAgLy8gTG9hZCBmaWd1cmVzIHdoZW4gZW50ZXJpbmcgYSBuZXcgZG9zc2llclxuICAgIGlmIChwcmV2RG9zc2llcklkICE9PSBkb3NzaWVyLmlkKSB7XG4gICAgICB0aGlzLmZpZzFUaXRsZS50ZXh0Q29udGVudCA9IGRvc3NpZXIuZmlndXJlMS50aXRsZTtcbiAgICAgIHRoaXMuZmlnMUdyYXBoLnNldEZpZ3VyZShkb3NzaWVyLmZpZ3VyZTEpO1xuXG4gICAgICB0aGlzLmZpZzJUaXRsZS50ZXh0Q29udGVudCA9IGRvc3NpZXIuZmlndXJlMi50aXRsZTtcbiAgICAgIGlmIChkb3NzaWVyLmZpZ3VyZTIua2luZCA9PT0gJ2dyYXBoJykge1xuICAgICAgICB0aGlzLmZpZzJHcmFwaFN0YWdlLnN0eWxlLmRpc3BsYXkgPSAnYmxvY2snO1xuICAgICAgICB0aGlzLmZpZzJUYWJsZVN0YWdlLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgICAgIHRoaXMuZmlnMlRpcC50ZXh0Q29udGVudCA9ICdUcmFjZSBsaW5rZWQgZ3JhcGgnO1xuICAgICAgICB0aGlzLmZpZzJHcmFwaC5zZXRGaWd1cmUoZG9zc2llci5maWd1cmUyKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuZmlnMkdyYXBoU3RhZ2Uuc3R5bGUuZGlzcGxheSA9ICdub25lJztcbiAgICAgICAgdGhpcy5maWcyVGFibGVTdGFnZS5zdHlsZS5kaXNwbGF5ID0gJ2ZsZXgnO1xuICAgICAgICB0aGlzLmZpZzJUaXAudGV4dENvbnRlbnQgPSAnTGlua2VkIGxhYiB0YWJsZSc7XG4gICAgICAgIHRoaXMuZmlnMkdyYXBoLnNldEZpZ3VyZShudWxsKTtcbiAgICAgICAgdGhpcy5yZW5kZXJUYWJsZShkb3NzaWVyLmZpZ3VyZTIpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIEF4aXMgdGFnZ2luZyBpbnRlcmFjdGl2aXR5XG4gICAgY29uc3QgaXNGaWcxQXhpcyA9IHF1ZXN0aW9uLmtpbmQgPT09ICd2YXJpYWJsZS10YWcnICYmIHF1ZXN0aW9uLmF4aXNGaWd1cmUgPT09IDE7XG4gICAgY29uc3QgaXNGaWcyQXhpcyA9IHF1ZXN0aW9uLmtpbmQgPT09ICd2YXJpYWJsZS10YWcnICYmIHF1ZXN0aW9uLmF4aXNGaWd1cmUgPT09IDI7XG4gICAgdGhpcy5maWcxR3JhcGguc2V0QXhpc0ludGVyYWN0aXZlKGlzRmlnMUF4aXMpO1xuICAgIHRoaXMuZmlnMkdyYXBoLnNldEF4aXNJbnRlcmFjdGl2ZShpc0ZpZzJBeGlzKTtcbiAgICB0aGlzLmZpZzFDYXJkLmNsYXNzTGlzdC50b2dnbGUoJ2F4aXMtdGFyZ2V0LWFjdGl2ZScsIGlzRmlnMUF4aXMpO1xuICAgIHRoaXMuZmlnMkNhcmQuY2xhc3NMaXN0LnRvZ2dsZSgnYXhpcy10YXJnZXQtYWN0aXZlJywgaXNGaWcyQXhpcyk7XG5cbiAgICAvLyBPbiBjb21wYWN0IHBob25lIHRhYiB2aWV3LCBhdXRvLWZvY3VzIEZpZyAyIGlmIHByb21wdCBzcGVjaWZpY2FsbHkgdGFyZ2V0cyBGaWd1cmUgMlxuICAgIGlmIChpc0ZpZzJBeGlzIHx8IHF1ZXN0aW9uLnByb21wdEh0bWwuaW5jbHVkZXMoJ0ZpZ3VyZSAyJykgJiYgIXF1ZXN0aW9uLnByb21wdEh0bWwuaW5jbHVkZXMoJ0ZpZ3VyZXMgMScpKSB7XG4gICAgICB0aGlzLnNldEFjdGl2ZVRhYigyKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zZXRBY3RpdmVUYWIoMSk7XG4gICAgfVxuXG4gICAgLy8gUmVuZGVyIGNob2ljZSBidXR0b25zXG4gICAgdGhpcy5jaG9pY2VzTGlzdC5pbm5lckhUTUwgPSAnJztcbiAgICB0aGlzLmNob2ljZUJ1dHRvbnMgPSBbXTtcbiAgICBjb25zdCBrZXlzID0gWydBJywgJ0InLCAnQycsICdEJ107XG4gICAgcXVlc3Rpb24uY2hvaWNlcy5mb3JFYWNoKChjaG9pY2VUZXh0LCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgYnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSAnY2hvaWNlLWJ0bic7XG4gICAgICBidG4uaW5uZXJIVE1MID0gYDxzcGFuIGNsYXNzPVwiY2hvaWNlLWtleVwiPiR7a2V5c1tpZHhdfTwvc3Bhbj48c3BhbiBjbGFzcz1cImNob2ljZS10ZXh0XCI+JHtjaG9pY2VUZXh0fTwvc3Bhbj5gO1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICAgIHRoaXMuc2VsZWN0Q2hvaWNlKGlkeCk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMuY2hvaWNlc0xpc3QuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICAgIHRoaXMuY2hvaWNlQnV0dG9ucy5wdXNoKGJ0bik7XG4gICAgfSk7XG5cbiAgICAvLyBSZXNldCBmZWVkYmFjayBiYXJcbiAgICB0aGlzLmZlZWRiYWNrQmFyLmNsYXNzTmFtZSA9ICdmZWVkYmFjay1iYXInO1xuICAgIHRoaXMuZmVlZGJhY2tUZXh0LnRleHRDb250ZW50ID1cbiAgICAgIHF1ZXN0aW9uLmtpbmQgPT09ICd2YXJpYWJsZS10YWcnXG4gICAgICAgID8gJ1RhcCBhbiBheGlzIGxhYmVsIGRpcmVjdGx5IG9uIHRoZSBncmFwaCBvciB0YXAgYSBjaG9pY2UuJ1xuICAgICAgICA6ICdTd2VlcCBjcm9zc2hhaXIgb3ZlciBncmFwaCB0byBpbnRlcnBvbGF0ZSwgdGhlbiB0YXAgb25jZSB0byBsb2NrIGluLic7XG4gICAgdGhpcy5mZWVkYmFja0RlbHRhLnRleHRDb250ZW50ID0gJyc7XG5cbiAgICB0aGlzLnVwZGF0ZUh1ZCgpO1xuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB0aGlzLmhhbmRsZVJlc2l6ZSgpKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyVGFibGUodGFibGU6IFRhYmxlRmlndXJlKTogdm9pZCB7XG4gICAgY29uc3QgdGhlYWQgPSBgPHRoZWFkPjx0cj4ke3RhYmxlLmhlYWRlcnMubWFwKChoKSA9PiBgPHRoPiR7aH08L3RoPmApLmpvaW4oJycpfTwvdHI+PC90aGVhZD5gO1xuICAgIGNvbnN0IHRib2R5ID0gYDx0Ym9keT4ke3RhYmxlLnJvd3NcbiAgICAgIC5tYXAoKHJvdykgPT4gYDx0cj4ke3Jvdy5tYXAoKGNlbGwpID0+IGA8dGQ+JHtjZWxsfTwvdGQ+YCkuam9pbignJyl9PC90cj5gKVxuICAgICAgLmpvaW4oJycpfTwvdGJvZHk+YDtcbiAgICB0aGlzLmZpZzJUYWJsZVN0YWdlLmlubmVySFRNTCA9IGA8dGFibGUgY2xhc3M9XCJkYXRhLXRhYmxlXCI+JHt0aGVhZH0ke3Rib2R5fTwvdGFibGU+YDtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlQXhpc1RhcChmaWdOdW06IDEgfCAyLCBheGlzOiAneCcgfCAneScpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLnBoYXNlICE9PSAnYW5zd2VyaW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IHEgPSB0aGlzLml0ZW1zW3RoaXMuY3VycmVudEluZGV4XS5xdWVzdGlvbjtcbiAgICBpZiAocS5raW5kICE9PSAndmFyaWFibGUtdGFnJyB8fCBxLmF4aXNGaWd1cmUgIT09IGZpZ051bSB8fCAhcS5heGlzQ2hvaWNlcykgcmV0dXJuO1xuICAgIGNvbnN0IGNob2ljZUlkeCA9IGF4aXMgPT09ICd4JyA/IHEuYXhpc0Nob2ljZXMueENob2ljZUluZGV4IDogcS5heGlzQ2hvaWNlcy55Q2hvaWNlSW5kZXg7XG4gICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgIHRoaXMuc2VsZWN0Q2hvaWNlKGNob2ljZUlkeCk7XG4gIH1cblxuICBwdWJsaWMgc2VsZWN0Q2hvaWNlKGNob2ljZUluZGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLnBoYXNlICE9PSAnYW5zd2VyaW5nJykgcmV0dXJuO1xuICAgIGlmIChjaG9pY2VJbmRleCA8IDAgfHwgY2hvaWNlSW5kZXggPj0gdGhpcy5jaG9pY2VCdXR0b25zLmxlbmd0aCkgcmV0dXJuO1xuXG4gICAgdGhpcy5zZWxlY3RlZENob2ljZSA9IGNob2ljZUluZGV4O1xuICAgIHRoaXMucGhhc2UgPSAnY29uZmlybWluZyc7XG4gICAgdGhpcy5waGFzZVRpbWVyID0gQkxVRV9DT05GSVJNX0RVUkFUSU9OO1xuXG4gICAgLy8gRGlzYWJsZSBhbGwgYnV0dG9ucyBhbmQgbGlnaHQgdXAgc2VsZWN0ZWQgY2hvaWNlIGluIGVsZWN0cmljIGJsdWVcbiAgICB0aGlzLmNob2ljZUJ1dHRvbnMuZm9yRWFjaCgoYnRuLCBpZHgpID0+IHtcbiAgICAgIGJ0bi5kaXNhYmxlZCA9IHRydWU7XG4gICAgICBpZiAoaWR4ID09PSBjaG9pY2VJbmRleCkge1xuICAgICAgICBidG4uY2xhc3NMaXN0LmFkZCgnYmx1ZS1jb25maXJtJyk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmF1ZGlvLnBsYXlUYXBCbHVlKCk7XG4gICAgdGhpcy5hbWJpZW50LnRyaWdnZXJQdWxzZSgnYmx1ZScpO1xuICAgIG5hdmlnYXRvci52aWJyYXRlPy4oMTIpO1xuICAgIHRoaXMuZmVlZGJhY2tUZXh0LnRleHRDb250ZW50ID0gJ0xvY2tpbmcgaW4gcmVzcG9uc2UuLi4nO1xuICAgIHRoaXMuZmVlZGJhY2tEZWx0YS50ZXh0Q29udGVudCA9ICcnO1xuICB9XG5cbiAgcHJpdmF0ZSByZXNvbHZlU2VsZWN0aW9uKCk6IHZvaWQge1xuICAgIGNvbnN0IGl0ZW0gPSB0aGlzLml0ZW1zW3RoaXMuY3VycmVudEluZGV4XTtcbiAgICBjb25zdCBxID0gaXRlbS5xdWVzdGlvbjtcbiAgICBjb25zdCBpc0NvcnJlY3QgPSB0aGlzLnNlbGVjdGVkQ2hvaWNlID09PSBxLmNvcnJlY3RJbmRleDtcblxuICAgIHRoaXMuYW5zd2VyZWRDb3VudCArPSAxO1xuICAgIHRoaXMuc2tpbGxzW3Eua2luZF0udG90YWwgKz0gMTtcblxuICAgIHRoaXMuY2hvaWNlQnV0dG9ucy5mb3JFYWNoKChidG4pID0+IGJ0bi5jbGFzc0xpc3QucmVtb3ZlKCdibHVlLWNvbmZpcm0nKSk7XG5cbiAgICBpZiAoaXNDb3JyZWN0KSB7XG4gICAgICB0aGlzLmNvcnJlY3RDb3VudCArPSAxO1xuICAgICAgdGhpcy5za2lsbHNbcS5raW5kXS5jb3JyZWN0ICs9IDE7XG4gICAgICB0aGlzLnN0cmVhayArPSAxO1xuICAgICAgdGhpcy5iZXN0U3RyZWFrID0gTWF0aC5tYXgodGhpcy5iZXN0U3RyZWFrLCB0aGlzLnN0cmVhayk7XG5cbiAgICAgIGNvbnN0IHNwZWVkQm9udXMgPSBNYXRoLnJvdW5kKHRoaXMudGltZVJlbWFpbmluZyAqIDUpO1xuICAgICAgY29uc3Qgc3RyZWFrQm9udXMgPSBNYXRoLm1pbig0LCB0aGlzLnN0cmVhayAtIDEpICogMjA7XG4gICAgICBjb25zdCBnYWluZWQgPSAxMDAgKyBzcGVlZEJvbnVzICsgc3RyZWFrQm9udXM7XG4gICAgICB0aGlzLnNjb3JlICs9IGdhaW5lZDtcblxuICAgICAgdGhpcy5jaG9pY2VCdXR0b25zW3RoaXMuc2VsZWN0ZWRDaG9pY2VdPy5jbGFzc0xpc3QuYWRkKCdjb3JyZWN0Jyk7XG4gICAgICB0aGlzLmZlZWRiYWNrQmFyLmNsYXNzTmFtZSA9ICdmZWVkYmFjay1iYXIgY29ycmVjdCc7XG4gICAgICB0aGlzLmZlZWRiYWNrVGV4dC50ZXh0Q29udGVudCA9IGBWZXJpZmllZDogJHtxLmV4cGxhbmF0aW9ufWA7XG4gICAgICB0aGlzLmZlZWRiYWNrRGVsdGEudGV4dENvbnRlbnQgPSBgKyR7Z2FpbmVkfSBQVFNgO1xuXG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDb3JyZWN0KCk7XG4gICAgICB0aGlzLmFtYmllbnQudHJpZ2dlclB1bHNlKCdlbWVyYWxkJyk7XG4gICAgICB0aGlzLnBoYXNlID0gJ2ZlZWRiYWNrJztcbiAgICAgIHRoaXMucGhhc2VUaW1lciA9IEZFRURCQUNLX0NPUlJFQ1RfRFVSQVRJT047XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc3RyZWFrID0gMDtcbiAgICAgIHRoaXMuY2hvaWNlQnV0dG9uc1t0aGlzLnNlbGVjdGVkQ2hvaWNlXT8uY2xhc3NMaXN0LmFkZCgnd3JvbmcnKTtcbiAgICAgIHRoaXMuY2hvaWNlQnV0dG9uc1txLmNvcnJlY3RJbmRleF0/LmNsYXNzTGlzdC5hZGQoJ2NvcnJlY3QnKTtcbiAgICAgIHRoaXMuZmVlZGJhY2tCYXIuY2xhc3NOYW1lID0gJ2ZlZWRiYWNrLWJhciB3cm9uZyc7XG4gICAgICB0aGlzLmZlZWRiYWNrVGV4dC50ZXh0Q29udGVudCA9IGBEYXRhIGNoZWNrOiAke3EuZXhwbGFuYXRpb259YDtcbiAgICAgIHRoaXMuZmVlZGJhY2tEZWx0YS50ZXh0Q29udGVudCA9ICcrMCBQVFMnO1xuXG4gICAgICB0aGlzLmF1ZGlvLnBsYXlXcm9uZygpO1xuICAgICAgdGhpcy5hbWJpZW50LnRyaWdnZXJQdWxzZSgnY3JpbXNvbicpO1xuICAgICAgdGhpcy5waGFzZSA9ICdmZWVkYmFjayc7XG4gICAgICB0aGlzLnBoYXNlVGltZXIgPSBGRUVEQkFDS19XUk9OR19EVVJBVElPTjtcbiAgICB9XG5cbiAgICB0aGlzLnVwZGF0ZUh1ZCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVUaW1lb3V0KCk6IHZvaWQge1xuICAgIGNvbnN0IHEgPSB0aGlzLml0ZW1zW3RoaXMuY3VycmVudEluZGV4XS5xdWVzdGlvbjtcbiAgICB0aGlzLmFuc3dlcmVkQ291bnQgKz0gMTtcbiAgICB0aGlzLnRpbWVvdXRzICs9IDE7XG4gICAgdGhpcy5za2lsbHNbcS5raW5kXS50b3RhbCArPSAxO1xuICAgIHRoaXMuc3RyZWFrID0gMDtcbiAgICB0aGlzLnNjb3JlID0gTWF0aC5tYXgoMCwgdGhpcy5zY29yZSAtIFRJTUVPVVRfUEVOQUxUWSk7XG5cbiAgICB0aGlzLmNob2ljZUJ1dHRvbnMuZm9yRWFjaCgoYnRuLCBpZHgpID0+IHtcbiAgICAgIGJ0bi5kaXNhYmxlZCA9IHRydWU7XG4gICAgICBpZiAoaWR4ID09PSBxLmNvcnJlY3RJbmRleCkge1xuICAgICAgICBidG4uY2xhc3NMaXN0LmFkZCgnY29ycmVjdCcpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgdGhpcy5mZWVkYmFja0Jhci5jbGFzc05hbWUgPSAnZmVlZGJhY2stYmFyIHRpbWVvdXQnO1xuICAgIHRoaXMuZmVlZGJhY2tUZXh0LnRleHRDb250ZW50ID0gYFRpbWUgZXhwaXJlZCEgJHtxLmV4cGxhbmF0aW9ufWA7XG4gICAgdGhpcy5mZWVkYmFja0RlbHRhLnRleHRDb250ZW50ID0gYC0ke1RJTUVPVVRfUEVOQUxUWX0gUFRTYDtcblxuICAgIHRoaXMuYXVkaW8ucGxheVRpbWVvdXQoKTtcbiAgICB0aGlzLmFtYmllbnQudHJpZ2dlclB1bHNlKCdjcmltc29uJyk7XG4gICAgdGhpcy5waGFzZSA9ICdmZWVkYmFjayc7XG4gICAgdGhpcy5waGFzZVRpbWVyID0gRkVFREJBQ0tfV1JPTkdfRFVSQVRJT047XG4gICAgdGhpcy51cGRhdGVIdWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgZmluaXNoU3ByaW50KCk6IHZvaWQge1xuICAgIGNvbnN0IGFjY3VyYWN5ID0gdGhpcy5hbnN3ZXJlZENvdW50ID4gMCA/IE1hdGgucm91bmQoKHRoaXMuY29ycmVjdENvdW50IC8gdGhpcy5hbnN3ZXJlZENvdW50KSAqIDEwMCkgOiAwO1xuICAgIHRoaXMucmVjb3JkLnNwcmludHNDb21wbGV0ZWQgKz0gMTtcbiAgICBpZiAodGhpcy5zY29yZSA+IHRoaXMucmVjb3JkLmJlc3RTY29yZSkge1xuICAgICAgdGhpcy5yZWNvcmQuYmVzdFNjb3JlID0gdGhpcy5zY29yZTtcbiAgICB9XG4gICAgaWYgKGFjY3VyYWN5ID4gdGhpcy5yZWNvcmQuYmVzdEFjY3VyYWN5KSB7XG4gICAgICB0aGlzLnJlY29yZC5iZXN0QWNjdXJhY3kgPSBhY2N1cmFjeTtcbiAgICB9XG4gICAgdGhpcy50aXRsZUJlc3RCYWRnZS50ZXh0Q29udGVudCA9IGBCRVNUOiAke3RoaXMucmVjb3JkLmJlc3RTY29yZX0gUFRTYDtcbiAgICB2b2lkIHRoaXMucGVyc2lzdFJlY29yZCgpO1xuXG4gICAgLy8gUmFuayB0aWVyXG4gICAgbGV0IHJhbmsgPSAnSlVOSU9SIFRFQ0hOSUNJQU4nO1xuICAgIGlmIChhY2N1cmFjeSA+PSA5MCAmJiB0aGlzLnRpbWVvdXRzID09PSAwKSByYW5rID0gJ0NISUVGIExBQiBBTkFMWVNUJztcbiAgICBlbHNlIGlmIChhY2N1cmFjeSA+PSA3NSkgcmFuayA9ICdTRU5JT1IgUkVTRUFSQ0hFUic7XG4gICAgZWxzZSBpZiAoYWNjdXJhY3kgPj0gNTUpIHJhbmsgPSAnREFUQSBTUEVDSUFMSVNUJztcblxuICAgIHRoaXMuc3VtbWFyeVJhbmsudGV4dENvbnRlbnQgPSByYW5rO1xuICAgIHRoaXMuc3VtU2NvcmUudGV4dENvbnRlbnQgPSBgJHt0aGlzLnNjb3JlfWA7XG4gICAgdGhpcy5zdW1CZXN0LnRleHRDb250ZW50ID0gYCR7dGhpcy5yZWNvcmQuYmVzdFNjb3JlfWA7XG4gICAgdGhpcy5zdW1BY2N1cmFjeS50ZXh0Q29udGVudCA9IGAke2FjY3VyYWN5fSVgO1xuICAgIHRoaXMuc3VtU3RyZWFrLnRleHRDb250ZW50ID0gYCR7dGhpcy5iZXN0U3RyZWFrfXhgO1xuXG4gICAgY29uc3QgZm10ID0gKGs6IFF1ZXN0aW9uS2luZCkgPT4gYCR7dGhpcy5za2lsbHNba10uY29ycmVjdH0gLyAke3RoaXMuc2tpbGxzW2tdLnRvdGFsfWA7XG4gICAgdGhpcy5zdW1Ta2lsbFZhci50ZXh0Q29udGVudCA9IGZtdCgndmFyaWFibGUtdGFnJyk7XG4gICAgdGhpcy5zdW1Ta2lsbFRyZW5kLnRleHRDb250ZW50ID0gZm10KCd0cmVuZC1pbnRlcnBvbGF0ZScpO1xuICAgIHRoaXMuc3VtU2tpbGxGbGF3ZWQudGV4dENvbnRlbnQgPSBmbXQoJ2ZsYXdlZC1jb25jbHVzaW9uJyk7XG4gICAgdGhpcy5zdW1UaW1lb3V0cy50ZXh0Q29udGVudCA9IGBVbmFuc3dlcmVkIHBlbmFsdGllczogJHt0aGlzLnRpbWVvdXRzfSAoLSR7dGhpcy50aW1lb3V0cyAqIFRJTUVPVVRfUEVOQUxUWX0gcHRzKWA7XG5cbiAgICB0aGlzLnNldFNjcmVlbignZ2FtZW92ZXInKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlDb21wbGV0ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVIdWQoKTogdm9pZCB7XG4gICAgY29uc3QgaXRlbSA9IHRoaXMuaXRlbXNbTWF0aC5taW4odGhpcy5jdXJyZW50SW5kZXgsIHRoaXMuaXRlbXMubGVuZ3RoIC0gMSldO1xuICAgIGNvbnN0IGFjY3VyYWN5ID0gdGhpcy5hbnN3ZXJlZENvdW50ID4gMCA/IE1hdGgucm91bmQoKHRoaXMuY29ycmVjdENvdW50IC8gdGhpcy5hbnN3ZXJlZENvdW50KSAqIDEwMCkgOiAxMDA7XG5cbiAgICB0aGlzLmh1ZERvc3NpZXIudGV4dENvbnRlbnQgPSBgJHtpdGVtLmRvc3NpZXJJbmRleCArIDF9IC8gJHtET1NTSUVSUy5sZW5ndGh9YDtcbiAgICB0aGlzLmh1ZFNjb3JlLnRleHRDb250ZW50ID0gYCR7dGhpcy5zY29yZX1gO1xuICAgIHRoaXMuaHVkU3RyZWFrLnRleHRDb250ZW50ID0gYCR7dGhpcy5zdHJlYWt9eGA7XG4gICAgdGhpcy5odWRBY2N1cmFjeS50ZXh0Q29udGVudCA9IGAke2FjY3VyYWN5fSVgO1xuXG4gICAgY29uc3QgY2xhbXBlZFRpbWUgPSBNYXRoLm1heCgwLCB0aGlzLnRpbWVSZW1haW5pbmcpO1xuICAgIGNvbnN0IHBjdCA9IChjbGFtcGVkVGltZSAvIFFVRVNUSU9OX1RJTUVfTElNSVQpICogMTAwO1xuICAgIHRoaXMuaHVkVGltZXJUZXh0LnRleHRDb250ZW50ID0gYCR7Y2xhbXBlZFRpbWUudG9GaXhlZCgxKX1zYDtcbiAgICB0aGlzLmh1ZFRpbWVyRmlsbC5zdHlsZS53aWR0aCA9IGAke3BjdC50b0ZpeGVkKDEpfSVgO1xuXG4gICAgY29uc3QgZGFuZ2VyID0gY2xhbXBlZFRpbWUgPD0gNC4wO1xuICAgIGNvbnN0IHdhcm4gPSAhZGFuZ2VyICYmIGNsYW1wZWRUaW1lIDw9IDguMDtcbiAgICB0aGlzLmh1ZFRpbWVyVGV4dC5jbGFzc05hbWUgPSBgdGltZXItc2Vjb25kcyR7ZGFuZ2VyID8gJyBkYW5nZXInIDogd2FybiA/ICcgd2FybicgOiAnJ31gO1xuICAgIHRoaXMuaHVkVGltZXJGaWxsLmNsYXNzTmFtZSA9IGB0aW1lci1maWxsJHtkYW5nZXIgPyAnIGRhbmdlcicgOiB3YXJuID8gJyB3YXJuJyA6ICcnfWA7XG4gIH1cblxuICBwcml2YXRlIHBvbGxHYW1lcGFkKCk6IHZvaWQge1xuICAgIGNvbnN0IHBhZHMgPSBuYXZpZ2F0b3IuZ2V0R2FtZXBhZHM/LigpO1xuICAgIGlmICghcGFkcykgcmV0dXJuO1xuICAgIGNvbnN0IHBhZCA9IHBhZHNbMF07XG4gICAgaWYgKCFwYWQpIHJldHVybjtcblxuICAgIGNvbnN0IHByZXNzZWQgPSBwYWQuYnV0dG9ucy5tYXAoKGIpID0+IGIucHJlc3NlZCk7XG4gICAgY29uc3QganVzdFByZXNzZWQgPSAoaWR4OiBudW1iZXIpID0+IHByZXNzZWRbaWR4XSAmJiAhdGhpcy5wcmV2R2FtZXBhZEJ1dHRvbnNbaWR4XTtcblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJyB8fCB0aGlzLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJykge1xuICAgICAgaWYgKGp1c3RQcmVzc2VkKDApIHx8IGp1c3RQcmVzc2VkKDkpKSB7XG4gICAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgICAgdGhpcy5zdGFydFNwcmludCgpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiB0aGlzLnBoYXNlID09PSAnYW5zd2VyaW5nJykge1xuICAgICAgaWYgKGp1c3RQcmVzc2VkKDApKSB0aGlzLnNlbGVjdENob2ljZSgwKTtcbiAgICAgIGVsc2UgaWYgKGp1c3RQcmVzc2VkKDEpKSB0aGlzLnNlbGVjdENob2ljZSgxKTtcbiAgICAgIGVsc2UgaWYgKGp1c3RQcmVzc2VkKDIpKSB0aGlzLnNlbGVjdENob2ljZSgyKTtcbiAgICAgIGVsc2UgaWYgKGp1c3RQcmVzc2VkKDMpKSB0aGlzLnNlbGVjdENob2ljZSgzKTtcbiAgICB9XG5cbiAgICB0aGlzLnByZXZHYW1lcGFkQnV0dG9ucyA9IHByZXNzZWQ7XG4gIH1cblxuICBwdWJsaWMgc3RlcChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGF1c2VkKSByZXR1cm47XG5cbiAgICB0aGlzLmFtYmllbnQudXBkYXRlKGR0KTtcbiAgICB0aGlzLmZpZzFHcmFwaC51cGRhdGUoZHQpO1xuICAgIHRoaXMuZmlnMkdyYXBoLnVwZGF0ZShkdCk7XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgaWYgKHRoaXMucGhhc2UgPT09ICdhbnN3ZXJpbmcnKSB7XG4gICAgICAgIHRoaXMudGltZVJlbWFpbmluZyA9IE1hdGgubWF4KDAsIHRoaXMudGltZVJlbWFpbmluZyAtIGR0KTtcbiAgICAgICAgY29uc3Qgc2VjQ2VpbCA9IE1hdGguY2VpbCh0aGlzLnRpbWVSZW1haW5pbmcpO1xuICAgICAgICBpZiAoc2VjQ2VpbCA8PSA1ICYmIHNlY0NlaWwgPj0gMSAmJiBzZWNDZWlsIDwgdGhpcy5sYXN0VGlja1NlY29uZCkge1xuICAgICAgICAgIHRoaXMubGFzdFRpY2tTZWNvbmQgPSBzZWNDZWlsO1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheVRpY2soKTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLnVwZGF0ZUh1ZCgpO1xuICAgICAgICBpZiAodGhpcy50aW1lUmVtYWluaW5nIDw9IDApIHtcbiAgICAgICAgICB0aGlzLmhhbmRsZVRpbWVvdXQoKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAnY29uZmlybWluZycpIHtcbiAgICAgICAgdGhpcy5waGFzZVRpbWVyIC09IGR0O1xuICAgICAgICBpZiAodGhpcy5waGFzZVRpbWVyIDw9IDApIHtcbiAgICAgICAgICB0aGlzLnJlc29sdmVTZWxlY3Rpb24oKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAnZmVlZGJhY2snKSB7XG4gICAgICAgIHRoaXMucGhhc2VUaW1lciAtPSBkdDtcbiAgICAgICAgaWYgKHRoaXMucGhhc2VUaW1lciA8PSAwKSB7XG4gICAgICAgICAgdGhpcy5sb2FkUXVlc3Rpb24odGhpcy5jdXJyZW50SW5kZXggKyAxKTtcbiAgICAgICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgICAgICAgdGhpcy5hdWRpby5wbGF5TmV4dCgpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyQWxsKCk6IHZvaWQge1xuICAgIHRoaXMuYW1iaWVudC5yZW5kZXIodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpO1xuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICB0aGlzLmZpZzFHcmFwaC5yZW5kZXIoKTtcbiAgICAgIHRoaXMuZmlnMkdyYXBoLnJlbmRlcigpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgbG9vcChub3c6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oMC4wNSwgTWF0aC5tYXgoMC4wMDEsIChub3cgLSB0aGlzLmxhc3RSYWZUaW1lKSAvIDEwMDApKTtcbiAgICB0aGlzLmxhc3RSYWZUaW1lID0gbm93O1xuICAgIHRoaXMucG9sbEdhbWVwYWQoKTtcbiAgICB0aGlzLnN0ZXAoZHQpO1xuICAgIHRoaXMucmVuZGVyQWxsKCk7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCh0KSA9PiB0aGlzLmxvb3AodCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRTbmFwc2hvdCgpOiBHYW1lU3RhdGVTbmFwc2hvdCB7XG4gICAgY29uc3QgaXRlbSA9IHRoaXMuaXRlbXNbTWF0aC5taW4odGhpcy5jdXJyZW50SW5kZXgsIHRoaXMuaXRlbXMubGVuZ3RoIC0gMSldO1xuICAgIGNvbnN0IGFjY3VyYWN5ID0gdGhpcy5hbnN3ZXJlZENvdW50ID4gMCA/IE1hdGgucm91bmQoKHRoaXMuY29ycmVjdENvdW50IC8gdGhpcy5hbnN3ZXJlZENvdW50KSAqIDEwMCkgOiAxMDA7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBzY29yZTogdGhpcy5zY29yZSxcbiAgICAgIGJlc3RTY29yZTogdGhpcy5yZWNvcmQuYmVzdFNjb3JlLFxuICAgICAgc3RyZWFrOiB0aGlzLnN0cmVhayxcbiAgICAgIGJlc3RTdHJlYWs6IHRoaXMuYmVzdFN0cmVhayxcbiAgICAgIGFjY3VyYWN5LFxuICAgICAgbGl2ZXM6IE1hdGgubWF4KDAsIDMgLSB0aGlzLnRpbWVvdXRzKSxcbiAgICAgIGRvc3NpZXJJbmRleDogaXRlbSA/IGl0ZW0uZG9zc2llckluZGV4IDogMCxcbiAgICAgIGRvc3NpZXJDb3VudDogRE9TU0lFUlMubGVuZ3RoLFxuICAgICAgcXVlc3Rpb25JbmRleDogdGhpcy5jdXJyZW50SW5kZXgsXG4gICAgICB0b3RhbFF1ZXN0aW9uczogdGhpcy5pdGVtcy5sZW5ndGgsXG4gICAgICB0aW1lUmVtYWluaW5nOiBNYXRoLnJvdW5kKHRoaXMudGltZVJlbWFpbmluZyAqIDEwMCkgLyAxMDAsXG4gICAgICBwaGFzZTogdGhpcy5waGFzZSxcbiAgICAgIHRpbWVvdXRzOiB0aGlzLnRpbWVvdXRzLFxuICAgICAgcGxheWVyOiB7XG4gICAgICAgIHg6IE1hdGgucm91bmQodGhpcy5sYXN0VHJhY2UueCAqIDEwMCkgLyAxMDAsXG4gICAgICAgIHk6IE1hdGgucm91bmQodGhpcy5sYXN0VHJhY2UueSAqIDEwMCkgLyAxMDAsXG4gICAgICAgIGFjdGl2ZUZpZ3VyZTogdGhpcy5hY3RpdmVUYWIsXG4gICAgICB9LFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHJlZ2lzdGVyV2luZG93SGFuZGxlKCk6IHZvaWQge1xuICAgIGNvbnN0IHNlbGYgPSB0aGlzO1xuICAgIHdpbmRvdy5nYW1lID0ge1xuICAgICAgZ2V0IHN0YXRlKCkge1xuICAgICAgICByZXR1cm4gc2VsZi5nZXRTbmFwc2hvdCgpO1xuICAgICAgfSxcbiAgICAgIHNpbShzZWNvbmRzOiBudW1iZXIpIHtcbiAgICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLmNlaWwoc2Vjb25kcyAvICgxIC8gNjApKSk7XG4gICAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgICBzZWxmLnN0ZXAoZHQpO1xuICAgICAgICB9XG4gICAgICAgIHNlbGYucmVuZGVyQWxsKCk7XG4gICAgICB9LFxuICAgICAgcGF1c2UoKSB7XG4gICAgICAgIHNlbGYucGF1c2VkID0gdHJ1ZTtcbiAgICAgIH0sXG4gICAgICByZXN1bWUoKSB7XG4gICAgICAgIHNlbGYucGF1c2VkID0gZmFsc2U7XG4gICAgICB9LFxuICAgICAgc3RhcnRTcHJpbnQoKSB7XG4gICAgICAgIHNlbGYuc3RhcnRTcHJpbnQoKTtcbiAgICAgIH0sXG4gICAgICBzZWxlY3RDaG9pY2UoaW5kZXg6IG51bWJlcikge1xuICAgICAgICBzZWxmLnNlbGVjdENob2ljZShpbmRleCk7XG4gICAgICB9LFxuICAgICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgICAgY29uc3QgbSA9IHNlbGYuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgICBzZWxmLnN5bmNNdXRlQnV0dG9uKCk7XG4gICAgICAgIHJldHVybiBtO1xuICAgICAgfSxcbiAgICB9O1xuICB9XG59XG5cbm5ldyBHcmFwaFRyYWNlU3ByaW50QXBwKCk7XG4iXSwKICAibWFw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
