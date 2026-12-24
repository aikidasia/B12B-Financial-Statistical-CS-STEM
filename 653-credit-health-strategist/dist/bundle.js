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
  var SoundController = class {
    audio;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.24,
        sfxVolume: 0.72,
        muteStorageKey: "chs_muted",
        defaultSfxMinGapMs: 45
      });
    }
    async init() {
      if (this.loaded) return;
      this.loaded = true;
      try {
        await this.audio.load({
          bgm: "assets/audio/bgm_terminal.mp3",
          click: "assets/audio/sfx_click.wav",
          tick: "assets/audio/sfx_tick.wav",
          alert: "assets/audio/sfx_alert.wav",
          cardPaid: "assets/audio/sfx_card_paid.wav",
          register: "assets/audio/sfx_register.wav"
        });
      } catch {
      }
    }
    unlockAndStartBgm() {
      this.audio.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, fadeMs: 600 });
      }
    }
    playClick() {
      this.audio.playSfx("click", { volume: 0.55, jitter: 0.04 });
    }
    playTick() {
      this.audio.playSfx("tick", { volume: 0.42, jitter: 0.03, minGapMs: 65 });
    }
    playAlert() {
      this.audio.playSfx("alert", { volume: 0.85 });
    }
    playCardPaid() {
      this.audio.playSfx("cardPaid", { volume: 0.8 });
    }
    playCashRegister() {
      this.audio.playSfx("register", { volume: 0.92 });
    }
    toggleMute() {
      this.audio.unlock();
      const muted = this.audio.toggleMute();
      if (!muted && !this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, fadeMs: 300 });
      }
      return muted;
    }
    isMuted() {
      return this.audio.isMuted();
    }
  };

  // src/backdrop.ts
  var BackdropRenderer = class {
    canvas;
    ctx;
    width = 1280;
    height = 720;
    dpr = 1;
    time = 0;
    particles = [];
    rings = [];
    heatLevel = 0.7;
    // 0 = debt-free emerald, 1 = high APR burn amber/crimson
    resizeHandler;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Could not initialize 2D context for backdrop canvas");
      }
      this.ctx = ctx;
      this.resizeHandler = () => this.resize();
      window.addEventListener("resize", this.resizeHandler);
      this.resize();
      this.seedAmbientParticles();
    }
    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(320, window.innerWidth);
      this.height = Math.max(320, window.innerHeight);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
    setHeatLevel(level) {
      this.heatLevel = Math.max(0, Math.min(1, level));
    }
    emitPaymentBurst(positive) {
      const count = positive ? 14 : 8;
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: this.width * (0.25 + Math.random() * 0.65),
          y: this.height * (0.35 + Math.random() * 0.45),
          vx: (Math.random() - 0.5) * 45,
          vy: positive ? -35 - Math.random() * 65 : 15 + Math.random() * 35,
          size: 2 + Math.random() * 2.5,
          alpha: 0.9,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.6,
          color: positive ? Math.random() > 0.4 ? "#34d399" : "#22d3ee" : "#f59e0b"
        });
      }
    }
    emitHikeShockwave() {
      this.rings.push({
        x: this.width * 0.5,
        y: this.height * 0.4,
        radius: 20,
        maxRadius: Math.max(this.width, this.height) * 0.75,
        alpha: 0.7,
        color: "#ef4444"
      });
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 140;
        this.particles.push({
          x: this.width * 0.5,
          y: this.height * 0.35,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 2.5 + Math.random() * 2.5,
          alpha: 0.95,
          life: 0,
          maxLife: 0.8 + Math.random() * 0.5,
          color: Math.random() > 0.45 ? "#ef4444" : "#fbbf24"
        });
      }
    }
    emitVictoryCelebration() {
      this.rings.push({
        x: this.width * 0.5,
        y: this.height * 0.5,
        radius: 30,
        maxRadius: Math.max(this.width, this.height) * 0.85,
        alpha: 0.85,
        color: "#eab308"
      });
      const colors = ["#34d399", "#22d3ee", "#fde047", "#f59e0b", "#f8fafc"];
      for (let i = 0; i < 85; i++) {
        const a = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.4;
        const spd = 90 + Math.random() * 240;
        this.particles.push({
          x: this.width * (0.3 + Math.random() * 0.4),
          y: this.height * 0.48,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 60,
          size: 4 + Math.random() * 4,
          alpha: 1,
          life: 0,
          maxLife: 1.8 + Math.random() * 1.4,
          color: colors[i % colors.length],
          confetti: true,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9
        });
      }
    }
    seedAmbientParticles() {
      for (let i = 0; i < 28; i++) {
        this.particles.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          vx: (Math.random() - 0.5) * 10,
          vy: -12 - Math.random() * 18,
          size: 1.5 + Math.random() * 2,
          alpha: 0.25 + Math.random() * 0.35,
          life: Math.random() * 4,
          maxLife: 4 + Math.random() * 4,
          color: "#22d3ee"
        });
      }
    }
    updateAndDraw(dt) {
      const safeDt = Math.min(0.05, Math.max(0, dt));
      this.time += safeDt;
      const ctx = this.ctx;
      const grad = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.22,
        40,
        this.width * 0.5,
        this.height * 0.5,
        Math.max(this.width, this.height) * 0.85
      );
      grad.addColorStop(0, "#132038");
      grad.addColorStop(0.55, "#0f172a");
      grad.addColorStop(1, "#070c18");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
      const gridSize = 44;
      const offsetY = this.time * 8 % gridSize;
      ctx.strokeStyle = "rgba(56, 189, 248, 0.045)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= this.width; x += gridSize) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, this.height);
      }
      for (let y = offsetY; y <= this.height; y += gridSize) {
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
      }
      ctx.stroke();
      const glowGrad = ctx.createLinearGradient(0, this.height, 0, this.height * 0.55);
      if (this.heatLevel > 0.35) {
        const a = 0.08 + this.heatLevel * 0.14;
        glowGrad.addColorStop(0, `rgba(239, 68, 68, ${a.toFixed(3)})`);
        glowGrad.addColorStop(0.45, `rgba(245, 158, 11, ${(a * 0.45).toFixed(3)})`);
        glowGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      } else {
        glowGrad.addColorStop(0, "rgba(16, 185, 129, 0.14)");
        glowGrad.addColorStop(0.5, "rgba(34, 211, 238, 0.06)");
        glowGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      }
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, this.height * 0.55, this.width, this.height * 0.45);
      if (this.particles.length < 30 && Math.random() < 0.3) {
        const isHot = Math.random() < this.heatLevel;
        this.particles.push({
          x: Math.random() * this.width,
          y: this.height + 6,
          vx: (Math.random() - 0.5) * 14,
          vy: -16 - Math.random() * 28,
          size: 1.5 + Math.random() * 2,
          alpha: 0.45,
          life: 0,
          maxLife: 4.5 + Math.random() * 3.5,
          color: isHot ? Math.random() > 0.5 ? "#f59e0b" : "#ef4444" : "#34d399"
        });
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.radius += safeDt * 520;
        r.alpha = Math.max(0, 1 - r.radius / r.maxRadius) * 0.65;
        ctx.save();
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = r.alpha;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        if (r.radius >= r.maxRadius) {
          this.rings.splice(i, 1);
        }
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += safeDt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        if (p.confetti) {
          p.vy += 260 * safeDt;
          p.vx *= 0.99;
          p.rot = (p.rot ?? 0) + (p.vrot ?? 0) * safeDt;
        }
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        const fade = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = p.alpha * Math.min(1, fade * 1.4);
        ctx.fillStyle = p.color;
        if (p.confetti) {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot ?? 0);
          ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    dispose() {
      window.removeEventListener("resize", this.resizeHandler);
    }
  };

  // src/simulation.ts
  function roundCents(n) {
    return Math.round(n * 100) / 100;
  }
  function createInitialCards() {
    return [
      {
        id: "apex",
        name: "Apex Rewards",
        tag: "HIGH-APR RETAIL",
        accent: "#f43f5e",
        initialBalance: 1500,
        balance: 1500,
        limit: 2500,
        initialApr: 24.99,
        apr: 24.99,
        lastInterest: 0,
        lastPayment: 0,
        totalInterestPaid: 0,
        totalPrincipalPaid: 0,
        hiked: false,
        paidOffMonth: null
      },
      {
        id: "summit",
        name: "Summit Platinum",
        tag: "MID-APR BALANCE",
        accent: "#38bdf8",
        initialBalance: 2400,
        balance: 2400,
        limit: 3200,
        initialApr: 18.99,
        apr: 18.99,
        lastInterest: 0,
        lastPayment: 0,
        totalInterestPaid: 0,
        totalPrincipalPaid: 0,
        hiked: false,
        paidOffMonth: null
      },
      {
        id: "metro",
        name: "Metro Store",
        tag: "STARTER STORE",
        accent: "#f59e0b",
        initialBalance: 600,
        balance: 600,
        limit: 800,
        initialApr: 21.99,
        apr: 21.99,
        lastInterest: 0,
        lastPayment: 0,
        totalInterestPaid: 0,
        totalPrincipalPaid: 0,
        hiked: false,
        paidOffMonth: null
      }
    ];
  }
  function calcMonthlyInterest(balance, apr) {
    if (balance <= 5e-3) return 0;
    return roundCents(balance * (apr / 100) / 12);
  }
  function calcMinimumPayment(balance, interest) {
    if (balance <= 5e-3) return 0;
    const totalDue = roundCents(balance + interest);
    const minPay = Math.max(25, roundCents(balance * 0.02));
    return Math.min(totalDue, minPay);
  }
  function getPriorityCardId(cards, strategy) {
    const active = cards.filter((c) => c.balance > 5e-3);
    if (active.length === 0) return null;
    if (strategy === "minimum") return null;
    if (strategy === "snowball") {
      active.sort((a, b) => a.balance - b.balance || b.apr - a.apr);
      return active[0].id;
    }
    active.sort((a, b) => b.apr - a.apr || a.balance - b.balance);
    return active[0].id;
  }
  function computeCreditScore(utilization, onTimeStreak, cardsPaid, totalCards, balanceGrowing) {
    let score = 675;
    if (utilization <= 0.01) {
      score += 95;
    } else if (utilization <= 0.1) {
      score += 80;
    } else if (utilization <= 0.3) {
      score += Math.round(80 - (utilization - 0.1) / 0.2 * 55);
    } else if (utilization <= 0.5) {
      score += Math.round(25 - (utilization - 0.3) / 0.2 * 55);
    } else if (utilization <= 0.75) {
      score += Math.round(-30 - (utilization - 0.5) / 0.25 * 45);
    } else {
      score += Math.round(-75 - Math.min(0.25, utilization - 0.75) * 140);
    }
    score += Math.min(58, onTimeStreak * 3.2);
    score += Math.round(cardsPaid / Math.max(1, totalCards) * 28);
    if (balanceGrowing) {
      score -= 18;
    }
    return Math.max(300, Math.min(850, Math.round(score)));
  }
  function getScoreTier(score) {
    if (score >= 800) return { label: "EXCEPTIONAL", color: "#34d399" };
    if (score >= 740) return { label: "VERY GOOD", color: "#10b981" };
    if (score >= 670) return { label: "GOOD", color: "#22d3ee" };
    if (score >= 580) return { label: "FAIR", color: "#fbbf24" };
    return { label: "POOR", color: "#f87171" };
  }
  function projectPayoff(cards, strategy, extraBudget) {
    const simCards = cards.map((c) => ({
      id: c.id,
      balance: c.balance,
      apr: c.apr,
      initialMin: Math.max(25, roundCents(c.initialBalance * 0.02))
    }));
    let totalBal = simCards.reduce((s, c) => s + c.balance, 0);
    if (totalBal <= 0.01) {
      return { monthsRemaining: 0, isDebtTrap: false, projectedExtraInterest: 0 };
    }
    const MAX_MONTHS = 240;
    let months = 0;
    let projectedInterest = 0;
    while (totalBal > 0.01 && months < MAX_MONTHS) {
      months++;
      const interests = simCards.map((c) => calcMonthlyInterest(c.balance, c.apr));
      let rolloverPool = strategy === "minimum" ? 0 : extraBudget;
      if (strategy === "snowball" || strategy === "avalanche") {
        for (const c of simCards) {
          if (c.balance <= 5e-3) {
            rolloverPool += c.initialMin;
          }
        }
      }
      const payments = simCards.map((c, idx) => {
        if (c.balance <= 5e-3) return 0;
        return calcMinimumPayment(c.balance, interests[idx]);
      });
      if (rolloverPool > 0 && strategy !== "minimum") {
        const order = simCards.map((c, idx) => ({ c, idx })).filter((x) => x.c.balance > 5e-3).sort(
          (a, b) => strategy === "snowball" ? a.c.balance - b.c.balance || b.c.apr - a.c.apr : b.c.apr - a.c.apr || a.c.balance - b.c.balance
        );
        for (const { c, idx } of order) {
          if (rolloverPool <= 5e-3) break;
          const maxExtra = Math.max(0, roundCents(c.balance + interests[idx] - payments[idx]));
          const applied = Math.min(rolloverPool, maxExtra);
          payments[idx] = roundCents(payments[idx] + applied);
          rolloverPool = roundCents(rolloverPool - applied);
        }
      }
      for (let i = 0; i < simCards.length; i++) {
        if (simCards[i].balance <= 5e-3) continue;
        projectedInterest = roundCents(projectedInterest + interests[i]);
        const nextBal = roundCents(simCards[i].balance + interests[i] - payments[i]);
        simCards[i].balance = nextBal < 0.01 ? 0 : nextBal;
      }
      totalBal = simCards.reduce((s, c) => s + c.balance, 0);
    }
    return {
      monthsRemaining: months,
      isDebtTrap: months >= MAX_MONTHS || totalBal > 0.01,
      projectedExtraInterest: projectedInterest
    };
  }
  function createInitialState() {
    const cards = createInitialCards();
    const totalLimit = cards.reduce((s, c) => s + c.limit, 0);
    const totalBalance = cards.reduce((s, c) => s + c.balance, 0);
    const utilization = totalBalance / totalLimit;
    const creditScore = computeCreditScore(utilization, 0, 0, cards.length, false);
    const monthlyInterestBurn = roundCents(
      cards.reduce((s, c) => s + calcMonthlyInterest(c.balance, c.apr), 0)
    );
    const monthlyTotalPayment = roundCents(
      cards.reduce(
        (s, c) => s + calcMinimumPayment(c.balance, calcMonthlyInterest(c.balance, c.apr)),
        0
      )
    );
    const minProj = projectPayoff(cards, "minimum", 0);
    return {
      screen: "title",
      month: 0,
      running: false,
      speed: 1,
      strategy: "minimum",
      extraBudget: 0,
      cards,
      creditScore,
      prevCreditScore: creditScore,
      utilization,
      totalLimit,
      totalInitialDebt: totalBalance,
      totalBalance,
      totalInterestPaid: 0,
      totalPrincipalPaid: 0,
      monthlyInterestBurn,
      monthlyTotalPayment,
      onTimeStreak: 0,
      history: [
        {
          month: 0,
          totalBalance,
          cumulativeInterest: 0,
          creditScore,
          utilization
        }
      ],
      projection: minProj,
      activeHike: null,
      hikesTriggered: 0,
      minBaselineInterest: Math.max(4800, minProj.projectedExtraInterest),
      score: creditScore,
      lives: 3,
      advisorGrade: "B",
      lastEventMessage: "Paying only the 2% minimum on a 24.99% APR card barely covers monthly interest\u2014watch how the debt stalls while interest burns!"
    };
  }
  function refreshMonthlyEstimates(state) {
    let burn = 0;
    let minSum = 0;
    let rollover = state.strategy === "minimum" ? 0 : state.extraBudget;
    for (const c of state.cards) {
      if (c.balance > 5e-3) {
        const interest = calcMonthlyInterest(c.balance, c.apr);
        burn += interest;
        minSum += calcMinimumPayment(c.balance, interest);
      } else if (state.strategy === "snowball" || state.strategy === "avalanche") {
        rollover += Math.max(25, roundCents(c.initialBalance * 0.02));
      }
    }
    const totalDue = roundCents(state.totalBalance + burn);
    state.monthlyInterestBurn = roundCents(burn);
    state.monthlyTotalPayment = Math.min(totalDue, roundCents(minSum + rollover));
    state.projection = projectPayoff(state.cards, state.strategy, state.extraBudget);
  }
  var HIKE_SCHEDULE = [
    { month: 4, delta: 4.5 },
    { month: 10, delta: 3.5 },
    { month: 18, delta: 4 }
  ];
  function triggerAprHike(state, deltaApr = 4.5) {
    const active = state.cards.filter((c) => c.balance > 5e-3);
    if (active.length === 0) return null;
    const candidates = active.filter((c) => !c.hiked);
    const pool = candidates.length > 0 ? candidates : active;
    pool.sort((a, b) => b.balance - a.balance);
    const target = pool[0];
    const oldApr = target.apr;
    const newApr = roundCents(Math.min(35.99, oldApr + deltaApr));
    target.apr = newApr;
    target.hiked = true;
    const extraMonthlyInterest = roundCents(
      calcMonthlyInterest(target.balance, newApr) - calcMonthlyInterest(target.balance, oldApr)
    );
    const event = {
      month: state.month,
      cardId: target.id,
      cardName: target.name,
      oldApr,
      newApr,
      deltaApr: roundCents(newApr - oldApr),
      extraMonthlyInterest,
      active: true
    };
    state.activeHike = event;
    state.hikesTriggered++;
    state.running = false;
    refreshMonthlyEstimates(state);
    state.lastEventMessage = `ALERT: ${target.name} APR jumped ${oldApr.toFixed(2)}% \u2192 ${newApr.toFixed(2)}% (+$${extraMonthlyInterest.toFixed(2)}/mo interest)! Adapt your strategy!`;
    return event;
  }
  function stepSimulationMonth(state, payFullNow = false) {
    if (state.totalBalance <= 5e-3) {
      return { paidOffCards: [], hikeTriggered: null, victory: false };
    }
    state.month++;
    const prevTotalBalance = state.totalBalance;
    const paidOffCards = [];
    const interests = state.cards.map((c) => calcMonthlyInterest(c.balance, c.apr));
    const payments = state.cards.map((c, idx) => {
      if (c.balance <= 5e-3) return 0;
      if (payFullNow) return roundCents(c.balance + interests[idx]);
      return calcMinimumPayment(c.balance, interests[idx]);
    });
    if (!payFullNow && state.strategy !== "minimum") {
      let pool = state.extraBudget;
      if (state.strategy === "snowball" || state.strategy === "avalanche") {
        for (const c of state.cards) {
          if (c.balance <= 5e-3) {
            pool += Math.max(25, roundCents(c.initialBalance * 0.02));
          }
        }
      }
      const order = state.cards.map((c, idx) => ({ c, idx })).filter((x) => x.c.balance > 5e-3).sort(
        (a, b) => state.strategy === "snowball" ? a.c.balance - b.c.balance || b.c.apr - a.c.apr : b.c.apr - a.c.apr || a.c.balance - b.c.balance
      );
      for (const { c, idx } of order) {
        if (pool <= 5e-3) break;
        const maxExtra = Math.max(0, roundCents(c.balance + interests[idx] - payments[idx]));
        const applied = Math.min(pool, maxExtra);
        payments[idx] = roundCents(payments[idx] + applied);
        pool = roundCents(pool - applied);
      }
    }
    let monthInterestSum = 0;
    let monthPaymentSum = 0;
    for (let i = 0; i < state.cards.length; i++) {
      const c = state.cards[i];
      if (c.balance <= 5e-3) {
        c.lastInterest = 0;
        c.lastPayment = 0;
        continue;
      }
      const interest = interests[i];
      const payment = payments[i];
      const principalDelta = roundCents(payment - interest);
      c.lastInterest = interest;
      c.lastPayment = payment;
      c.totalInterestPaid = roundCents(c.totalInterestPaid + interest);
      if (principalDelta > 0) {
        c.totalPrincipalPaid = roundCents(c.totalPrincipalPaid + Math.min(c.balance, principalDelta));
      }
      const nextBal = roundCents(c.balance + interest - payment);
      c.balance = nextBal < 0.01 ? 0 : nextBal;
      monthInterestSum += interest;
      monthPaymentSum += payment;
      if (c.balance === 0 && c.paidOffMonth === null) {
        c.paidOffMonth = state.month;
        c.hiked = false;
        paidOffCards.push(c);
      }
    }
    state.totalBalance = roundCents(state.cards.reduce((s, c) => s + c.balance, 0));
    state.totalInterestPaid = roundCents(state.totalInterestPaid + monthInterestSum);
    state.totalPrincipalPaid = roundCents(
      Math.max(0, state.totalInitialDebt - state.totalBalance)
    );
    state.utilization = state.totalBalance / state.totalLimit;
    state.onTimeStreak++;
    const cardsPaid = state.cards.filter((c) => c.balance <= 5e-3).length;
    const balanceGrowing = state.totalBalance >= prevTotalBalance - 0.5 && state.totalBalance > 0;
    state.prevCreditScore = state.creditScore;
    state.creditScore = computeCreditScore(
      state.utilization,
      state.onTimeStreak,
      cardsPaid,
      state.cards.length,
      balanceGrowing
    );
    state.score = state.creditScore;
    state.history.push({
      month: state.month,
      totalBalance: state.totalBalance,
      cumulativeInterest: state.totalInterestPaid,
      creditScore: state.creditScore,
      utilization: state.utilization
    });
    if (state.history.length > 72) {
      state.history.shift();
    }
    if (state.totalBalance <= 5e-3) {
      state.running = false;
      state.screen = "gameover";
      state.activeHike = null;
      state.advisorGrade = computeAdvisorGrade(state);
      state.lastEventMessage = `DEBT FREE in ${state.month} months! Credit Score reached ${state.creditScore}!`;
      refreshMonthlyEstimates(state);
      return { paidOffCards, hikeTriggered: null, victory: true };
    }
    if (paidOffCards.length > 0) {
      state.lastEventMessage = `${paidOffCards.map((c) => c.name).join(" & ")} PAID OFF! Minimum payment now rolls over into your next target.`;
    } else if (state.strategy === "minimum") {
      state.lastEventMessage = `Month ${state.month}: $${monthInterestSum.toFixed(2)} burned in APR interest vs. $${Math.max(0, monthPaymentSum - monthInterestSum).toFixed(2)} toward principal. Switch strategies to escape the trap!`;
    } else if (state.strategy === "avalanche") {
      state.lastEventMessage = `Avalanche active: targeting highest APR first to minimize lifetime interest burn.`;
    } else if (state.strategy === "snowball") {
      state.lastEventMessage = `Snowball active: knocking out smallest balance first for rapid momentum & rollover cash.`;
    } else {
      state.lastEventMessage = `Turbo payoff active: $${state.extraBudget}/mo extra cash accelerating principal reduction!`;
    }
    let hikeTriggered = null;
    const scheduled = HIKE_SCHEDULE.find((h) => h.month === state.month);
    if (scheduled && !payFullNow) {
      hikeTriggered = triggerAprHike(state, scheduled.delta);
    }
    refreshMonthlyEstimates(state);
    return { paidOffCards, hikeTriggered, victory: false };
  }
  function computeAdvisorGrade(state) {
    const interestRatio = state.totalInterestPaid / Math.max(1, state.totalInitialDebt);
    if (interestRatio <= 0.12 && state.creditScore >= 770) return "S";
    if (interestRatio <= 0.22 && state.creditScore >= 740) return "A";
    if (interestRatio <= 0.4) return "B";
    return "C";
  }

  // src/ui.ts
  function fmtCurrency(n, cents = false) {
    return n.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: cents ? 2 : 0,
      maximumFractionDigits: cents ? 2 : 0
    });
  }
  var DashboardUI = class {
    monthVal;
    btnPlay;
    btnStep;
    btnSpeed;
    btnReset;
    btnMute;
    hikeBanner;
    hikeText;
    scoreArc;
    scoreDot;
    scoreNum;
    scoreTier;
    scoreDelta;
    ficoStreak;
    ficoPaid;
    ficoDebt;
    utilStatusPill;
    utilPct;
    utilSub;
    utilBarFill;
    monthlyBurnPill;
    statPrincipal;
    statInterest;
    ratioPrincipal;
    ratioInterest;
    sparklineSvg;
    projEta;
    cardsGrid;
    totalPaymentPill;
    strategyBtns;
    extraSlider;
    extraVal;
    btnPayFull;
    advisorTip;
    titleOverlay;
    certOverlay;
    certGrade;
    certSub;
    certMonths;
    certScore;
    certInterest;
    certSaved;
    cardEls = /* @__PURE__ */ new Map();
    constructor(actions) {
      this.monthVal = document.getElementById("month-val");
      this.btnPlay = document.getElementById("btn-play");
      this.btnStep = document.getElementById("btn-step");
      this.btnSpeed = document.getElementById("btn-speed");
      this.btnReset = document.getElementById("btn-reset");
      this.btnMute = document.getElementById("btn-mute");
      this.hikeBanner = document.getElementById("hike-banner");
      this.hikeText = document.getElementById("hike-text");
      this.scoreArc = document.getElementById("score-arc");
      this.scoreDot = document.getElementById("score-dot");
      this.scoreNum = document.getElementById("score-num");
      this.scoreTier = document.getElementById("score-tier");
      this.scoreDelta = document.getElementById("score-delta");
      this.ficoStreak = document.getElementById("fico-streak");
      this.ficoPaid = document.getElementById("fico-paid");
      this.ficoDebt = document.getElementById("fico-debt");
      this.utilStatusPill = document.getElementById("util-status-pill");
      this.utilPct = document.getElementById("util-pct");
      this.utilSub = document.getElementById("util-sub");
      this.utilBarFill = document.getElementById("util-bar-fill");
      this.monthlyBurnPill = document.getElementById("monthly-burn-pill");
      this.statPrincipal = document.getElementById("stat-principal");
      this.statInterest = document.getElementById("stat-interest");
      this.ratioPrincipal = document.getElementById("ratio-principal");
      this.ratioInterest = document.getElementById("ratio-interest");
      this.sparklineSvg = document.getElementById("sparkline-svg");
      this.projEta = document.getElementById("proj-eta");
      this.cardsGrid = document.getElementById("cards-grid");
      this.totalPaymentPill = document.getElementById("total-payment-pill");
      this.strategyBtns = document.querySelectorAll("#strategy-buttons .strat-btn");
      this.extraSlider = document.getElementById("extra-slider");
      this.extraVal = document.getElementById("extra-val");
      this.btnPayFull = document.getElementById("btn-pay-full");
      this.advisorTip = document.getElementById("advisor-tip");
      this.titleOverlay = document.getElementById("title-overlay");
      this.certOverlay = document.getElementById("cert-overlay");
      this.certGrade = document.getElementById("cert-grade");
      this.certSub = document.getElementById("cert-sub");
      this.certMonths = document.getElementById("cert-months");
      this.certScore = document.getElementById("cert-score");
      this.certInterest = document.getElementById("cert-interest");
      this.certSaved = document.getElementById("cert-saved");
      const btnStart = document.getElementById("btn-start");
      btnStart.addEventListener("click", () => actions.onStart());
      this.titleOverlay.addEventListener("click", (e) => {
        if (e.target === this.titleOverlay) actions.onStart();
      });
      this.btnPlay.addEventListener("click", () => actions.onTogglePlay());
      this.btnStep.addEventListener("click", () => actions.onStepMonth());
      this.btnSpeed.addEventListener("click", () => actions.onCycleSpeed());
      this.btnReset.addEventListener("click", () => actions.onReset());
      this.btnMute.addEventListener("click", () => actions.onToggleMute());
      this.strategyBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const strat = btn.dataset.strategy;
          if (strat) actions.onSelectStrategy(strat);
        });
      });
      this.extraSlider.addEventListener("input", () => {
        actions.onExtraBudgetChange(Number(this.extraSlider.value));
      });
      this.btnPayFull.addEventListener("click", () => actions.onPayFull());
      document.getElementById("btn-hike-avalanche").addEventListener("click", () => actions.onHikeAvalanche());
      document.getElementById("btn-hike-boost").addEventListener("click", () => actions.onHikeBoost());
      document.getElementById("btn-hike-dismiss").addEventListener("click", () => actions.onHikeDismiss());
      document.getElementById("btn-cert-restart").addEventListener("click", () => actions.onReset());
    }
    ensureCardElements(cards) {
      if (this.cardEls.size === cards.length) return;
      this.cardsGrid.innerHTML = "";
      this.cardEls.clear();
      for (const c of cards) {
        const el = document.createElement("article");
        el.className = "credit-card";
        el.style.setProperty("--card-accent", c.accent);
        el.innerHTML = `
        <div class="card-top">
          <div>
            <div class="card-name">${c.name}</div>
            <div class="card-tag">${c.tag}</div>
          </div>
          <div class="apr-badge" data-role="apr">${c.apr.toFixed(2)}% APR</div>
        </div>
        <div class="card-balance-block">
          <div class="card-balance-row">
            <span class="card-balance" data-role="balance">${fmtCurrency(c.balance)}</span>
            <span class="card-limit">/ ${fmtCurrency(c.limit)} lim</span>
          </div>
          <span class="card-status-pill normal" data-role="status">ACTIVE</span>
        </div>
        <div class="burn-section">
          <div class="burn-labels">
            <span>Paid vs. Balance</span>
            <span class="burn-val" data-role="burn">Burn: $0/mo</span>
          </div>
          <div class="burn-track">
            <div class="burn-paid" data-role="bar-paid" style="width: 0%"></div>
            <div class="burn-rem" data-role="bar-rem" style="width: 88%"></div>
            <div class="burn-fire" data-role="bar-fire" style="width: 12%"></div>
          </div>
        </div>
        <div class="card-metrics">
          <div class="cm-item">
            <span class="k">Last Payment</span>
            <span class="v emerald" data-role="last-pay">$0.00</span>
          </div>
          <div class="cm-item">
            <span class="k">Total Interest</span>
            <span class="v amber" data-role="tot-int">$0.00</span>
          </div>
        </div>
      `;
        this.cardsGrid.appendChild(el);
        this.cardEls.set(c.id, el);
      }
    }
    render(state, muted) {
      this.ensureCardElements(state.cards);
      const appShell = document.getElementById("app-shell");
      if (appShell) {
        appShell.classList.toggle("screen-hidden", state.screen !== "playing");
      }
      this.titleOverlay.classList.toggle("hidden", state.screen !== "title");
      this.certOverlay.classList.toggle("visible", state.screen === "gameover");
      this.monthVal.textContent = String(state.month).padStart(2, "0");
      this.btnPlay.innerHTML = state.running ? "&#9646;&#9646; Pause" : "&#9654; Play";
      this.btnPlay.classList.toggle("paused-active", state.running);
      this.btnSpeed.textContent = `${state.speed}x`;
      this.btnMute.innerHTML = muted ? "&#128263;" : "&#128266;";
      if (state.activeHike && state.activeHike.active) {
        this.hikeBanner.classList.add("visible");
        this.hikeText.innerHTML = `<strong>${state.activeHike.cardName}</strong> APR spiked from <strong>${state.activeHike.oldApr.toFixed(2)}%</strong> to <strong>${state.activeHike.newApr.toFixed(2)}%</strong> (+$${state.activeHike.extraMonthlyInterest.toFixed(2)}/mo interest burn)!`;
      } else {
        this.hikeBanner.classList.remove("visible");
      }
      const pct = Math.max(0, Math.min(1, (state.creditScore - 300) / 550));
      const arcLen = 276.46;
      this.scoreArc.setAttribute("stroke-dashoffset", (arcLen * (1 - pct)).toFixed(2));
      const angle = Math.PI * (1 - pct);
      const dotX = 110 + Math.cos(angle) * 88;
      const dotY = 104 - Math.sin(angle) * 88;
      this.scoreDot.setAttribute("cx", dotX.toFixed(1));
      this.scoreDot.setAttribute("cy", dotY.toFixed(1));
      const tier = getScoreTier(state.creditScore);
      this.scoreNum.textContent = String(state.creditScore);
      this.scoreNum.style.color = tier.color;
      this.scoreTier.textContent = tier.label;
      this.scoreTier.style.color = tier.color;
      const delta = state.creditScore - state.prevCreditScore;
      this.scoreDelta.textContent = `${delta >= 0 ? "+" : ""}${delta}`;
      this.scoreDelta.classList.toggle("neg", delta < 0);
      const cardsPaid = state.cards.filter((c) => c.balance <= 5e-3).length;
      this.ficoStreak.textContent = `${state.onTimeStreak} mo`;
      this.ficoPaid.textContent = `${cardsPaid} / ${state.cards.length}`;
      this.ficoDebt.textContent = fmtCurrency(state.totalBalance);
      const utilPercent = Math.min(100, Math.max(0, state.utilization * 100));
      this.utilPct.textContent = `${utilPercent.toFixed(1)}%`;
      this.utilSub.textContent = `${fmtCurrency(state.totalBalance)} / ${fmtCurrency(state.totalLimit)} limit`;
      this.utilBarFill.style.width = `${utilPercent.toFixed(1)}%`;
      if (utilPercent <= 10) {
        this.utilBarFill.style.background = "linear-gradient(90deg, #059669, #34d399)";
        this.utilPct.style.color = "#34d399";
        this.utilStatusPill.textContent = "IDEAL (<10%)";
        this.utilStatusPill.style.color = "#34d399";
      } else if (utilPercent <= 30) {
        this.utilBarFill.style.background = "linear-gradient(90deg, #0891b2, #22d3ee)";
        this.utilPct.style.color = "#22d3ee";
        this.utilStatusPill.textContent = "HEALTHY (<30%)";
        this.utilStatusPill.style.color = "#22d3ee";
      } else if (utilPercent <= 50) {
        this.utilBarFill.style.background = "linear-gradient(90deg, #d97706, #fbbf24)";
        this.utilPct.style.color = "#fbbf24";
        this.utilStatusPill.textContent = "ELEVATED";
        this.utilStatusPill.style.color = "#fbbf24";
      } else {
        this.utilBarFill.style.background = "linear-gradient(90deg, #dc2626, #f59e0b)";
        this.utilPct.style.color = "#f87171";
        this.utilStatusPill.textContent = "HIGH RISK";
        this.utilStatusPill.style.color = "#f87171";
      }
      this.monthlyBurnPill.textContent = `${fmtCurrency(state.monthlyInterestBurn, true)}/mo APR`;
      this.statPrincipal.textContent = fmtCurrency(state.totalPrincipalPaid);
      this.statInterest.textContent = fmtCurrency(state.totalInterestPaid);
      const sumPI = state.totalPrincipalPaid + state.totalInterestPaid;
      const pShare = sumPI > 0 ? state.totalPrincipalPaid / sumPI * 100 : 50;
      this.ratioPrincipal.style.width = `${pShare.toFixed(1)}%`;
      this.ratioInterest.style.width = `${(100 - pShare).toFixed(1)}%`;
      if (state.totalBalance <= 5e-3) {
        this.projEta.textContent = "DEBT FREE!";
        this.projEta.className = "proj-eta good";
      } else if (state.projection.isDebtTrap) {
        this.projEta.textContent = "240+ mo (DEBT TRAP!)";
        this.projEta.className = "proj-eta trap";
      } else {
        this.projEta.textContent = `${state.projection.monthsRemaining} mo (+${fmtCurrency(state.projection.projectedExtraInterest)} int)`;
        this.projEta.className = "proj-eta good";
      }
      this.renderSparkline(state);
      const priorityId = getPriorityCardId(state.cards, state.strategy);
      for (const c of state.cards) {
        const el = this.cardEls.get(c.id);
        if (!el) continue;
        const isPaid = c.balance <= 5e-3;
        const isPriority = !isPaid && c.id === priorityId;
        const monthlyInt = calcMonthlyInterest(c.balance, c.apr);
        el.classList.toggle("paid-off", isPaid);
        el.classList.toggle("priority", isPriority);
        el.classList.toggle("hiked", c.hiked && !isPaid);
        const aprEl = el.querySelector('[data-role="apr"]');
        aprEl.textContent = `${c.apr.toFixed(2)}% APR`;
        aprEl.classList.toggle("high", c.apr >= 23 || c.hiked);
        const balEl = el.querySelector('[data-role="balance"]');
        balEl.textContent = fmtCurrency(c.balance, c.balance > 0 && c.balance < 100);
        const statusEl = el.querySelector('[data-role="status"]');
        if (isPaid) {
          statusEl.textContent = `PAID OFF \u2022 MO ${c.paidOffMonth ?? state.month}`;
          statusEl.className = "card-status-pill paid";
        } else if (c.hiked) {
          statusEl.textContent = "RATE HIKE ALERT";
          statusEl.className = "card-status-pill trap";
        } else if (isPriority) {
          statusEl.textContent = state.strategy === "snowball" ? "SNOWBALL TARGET #1" : "AVALANCHE TARGET #1";
          statusEl.className = "card-status-pill target";
        } else if (state.strategy === "minimum" && c.apr >= 24) {
          statusEl.textContent = "2% DEBT TRAP";
          statusEl.className = "card-status-pill trap";
        } else {
          statusEl.textContent = "ACTIVE BALANCE";
          statusEl.className = "card-status-pill normal";
        }
        const burnEl = el.querySelector('[data-role="burn"]');
        burnEl.textContent = isPaid ? "Burn: $0.00/mo" : `Burn: ${fmtCurrency(monthlyInt, true)}/mo`;
        const paidPct = isPaid ? 100 : Math.max(0, Math.min(100, (c.initialBalance - c.balance) / c.initialBalance * 100));
        const firePct = isPaid ? 0 : Math.min(34, Math.max(6, monthlyInt / Math.max(1, c.balance) * 900));
        const remPct = Math.max(0, 100 - paidPct - firePct);
        el.querySelector('[data-role="bar-paid"]').style.width = `${paidPct.toFixed(1)}%`;
        el.querySelector('[data-role="bar-rem"]').style.width = `${remPct.toFixed(1)}%`;
        el.querySelector('[data-role="bar-fire"]').style.width = `${firePct.toFixed(1)}%`;
        el.querySelector('[data-role="last-pay"]').textContent = fmtCurrency(c.lastPayment, true);
        el.querySelector('[data-role="tot-int"]').textContent = fmtCurrency(c.totalInterestPaid, true);
      }
      this.totalPaymentPill.textContent = `Outflow: ${fmtCurrency(state.monthlyTotalPayment)}/mo`;
      this.strategyBtns.forEach((btn) => {
        const strat = btn.dataset.strategy;
        const active = strat === state.strategy;
        btn.classList.toggle("active", active);
        btn.classList.toggle("trap-mode", active && strat === "minimum");
      });
      this.extraSlider.value = String(state.extraBudget);
      this.extraSlider.disabled = state.strategy === "minimum";
      this.extraVal.textContent = state.strategy === "minimum" ? "$0/mo" : `+${fmtCurrency(state.extraBudget)}/mo`;
      this.extraVal.style.color = state.strategy === "minimum" ? "#f87171" : "#34d399";
      this.advisorTip.textContent = state.lastEventMessage;
      if (state.screen === "gameover") {
        const saved = Math.max(0, state.minBaselineInterest - state.totalInterestPaid);
        this.certGrade.textContent = state.advisorGrade;
        this.certMonths.textContent = `${state.month} Month${state.month === 1 ? "" : "s"}`;
        this.certScore.textContent = String(state.creditScore);
        this.certInterest.textContent = fmtCurrency(state.totalInterestPaid);
        this.certSaved.textContent = fmtCurrency(saved);
        this.certSub.textContent = `You wiped out $4,500 in revolving credit card debt with ${state.hikesTriggered} APR shock${state.hikesTriggered === 1 ? "" : "s"} navigated!`;
      }
    }
    renderSparkline(state) {
      const pts = state.history;
      const w = 280;
      const h = 54;
      const pad = 5;
      if (pts.length < 2) {
        this.sparklineSvg.innerHTML = `
        <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="rgba(148,163,184,0.2)" stroke-width="1" />
        <text x="140" y="30" text-anchor="middle" fill="#64748b" font-size="10" font-family="Space Mono, monospace">PRESS PLAY OR +1 MO TO TRACK CURVE</text>
      `;
        return;
      }
      const maxVal = Math.max(
        state.totalInitialDebt,
        ...pts.map((p) => Math.max(p.totalBalance, p.cumulativeInterest))
      );
      const toX = (i) => pad + i / (pts.length - 1) * (w - pad * 2);
      const toY = (v) => h - pad - v / Math.max(1, maxVal) * (h - pad * 2);
      const balPath = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(p.totalBalance).toFixed(1)}`).join(" ");
      const intPath = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(p.cumulativeInterest).toFixed(1)}`).join(" ");
      this.sparklineSvg.innerHTML = `
      <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="rgba(148,163,184,0.18)" stroke-width="1" />
      <path d="${balPath}" fill="none" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round" />
      <path d="${intPath}" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4 2" stroke-linecap="round" />
    `;
    }
  };

  // src/main.ts
  var DEFAULT_RECORDS = { bestScore: 618, bestMonths: null };
  var CreditHealthGame = class {
    state;
    backdrop;
    audio;
    ui;
    records = { ...DEFAULT_RECORDS };
    simAccumulator = 0;
    lastTime = 0;
    rafId = 0;
    prevGamepadButtons = [];
    constructor() {
      this.state = createInitialState();
      const canvas = document.getElementById("bg-canvas");
      this.backdrop = new BackdropRenderer(canvas);
      this.audio = new SoundController();
      this.ui = new DashboardUI({
        onStart: () => this.startGame(),
        onTogglePlay: () => this.togglePlay(),
        onStepMonth: () => this.stepOneMonth(),
        onCycleSpeed: () => this.cycleSpeed(),
        onReset: () => this.resetGame(),
        onToggleMute: () => {
          this.audio.toggleMute();
          this.syncUI();
        },
        onSelectStrategy: (strat) => this.setStrategy(strat),
        onExtraBudgetChange: (amt) => this.setExtraBudget(amt),
        onPayFull: () => this.payFullStatement(),
        onHikeAvalanche: () => {
          this.dismissHike();
          this.setStrategy("avalanche");
          if (this.state.extraBudget < 250) this.setExtraBudget(250);
          this.state.running = true;
          this.syncUI();
        },
        onHikeBoost: () => {
          this.dismissHike();
          if (this.state.strategy === "minimum") {
            this.state.strategy = "avalanche";
          }
          this.setExtraBudget(Math.min(1200, this.state.extraBudget + 100));
          this.state.running = true;
          this.syncUI();
        },
        onHikeDismiss: () => {
          this.dismissHike();
          this.state.running = true;
          this.syncUI();
        }
      });
      this.bindKeyboard();
      this.registerWindowHandle();
      this.syncUI();
      void this.audio.init();
      void loadState("credit_health_records", DEFAULT_RECORDS).then((r) => {
        if (r && typeof r.bestScore === "number") {
          this.records = r;
        }
      });
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
    dismissHike() {
      if (this.state.activeHike) {
        this.state.activeHike.active = false;
      }
      this.audio.playClick();
    }
    startGame() {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      if (this.state.screen === "title") {
        this.state.screen = "playing";
        this.state.running = false;
        this.syncUI();
      }
    }
    togglePlay() {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      if (this.state.screen === "title") {
        this.state.screen = "playing";
      }
      if (this.state.screen === "gameover") return;
      if (this.state.activeHike?.active) {
        this.state.activeHike.active = false;
      }
      this.state.running = !this.state.running;
      this.syncUI();
    }
    cycleSpeed() {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.state.speed = this.state.speed === 1 ? 3 : this.state.speed === 3 ? 6 : 1;
      this.syncUI();
    }
    setStrategy(strategy) {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      if (this.state.screen === "title") {
        this.state.screen = "playing";
      }
      this.state.strategy = strategy;
      if (strategy === "minimum") {
        this.state.extraBudget = 0;
        this.state.lastEventMessage = "Minimum-Only (2% / $25 floor): exposes the debt trap\u2014most of your payment goes straight to APR interest!";
      } else if (strategy === "snowball") {
        if (this.state.extraBudget < 200) this.state.extraBudget = 250;
        this.state.lastEventMessage = "Debt Snowball: directs extra budget to the smallest balance first (Metro Store $600) for fast wins & rollover momentum.";
      } else if (strategy === "avalanche") {
        if (this.state.extraBudget < 200) this.state.extraBudget = 250;
        this.state.lastEventMessage = "Debt Avalanche: attacks the highest-APR card first (Apex Rewards 24.99%) to minimize total interest paid.";
      } else {
        if (this.state.extraBudget < 400) this.state.extraBudget = 500;
        this.state.lastEventMessage = 'Full / Turbo Mode: slide your extra budget up or click "Pay Full" to wipe out balances and maximize your credit score!';
      }
      refreshMonthlyEstimates(this.state);
      this.syncUI();
    }
    setExtraBudget(amount) {
      this.audio.unlockAndStartBgm();
      const clamped = Math.max(0, Math.min(1200, Math.round(amount / 25) * 25));
      if (clamped > 0 && this.state.strategy === "minimum") {
        this.state.strategy = "avalanche";
      }
      this.state.extraBudget = clamped;
      refreshMonthlyEstimates(this.state);
      this.syncUI();
    }
    payFullStatement() {
      this.audio.unlockAndStartBgm();
      if (this.state.screen === "title") {
        this.state.screen = "playing";
      }
      if (this.state.screen === "gameover") return;
      this.state.strategy = "custom";
      const res = stepSimulationMonth(this.state, true);
      this.handleStepFeedback(res);
      this.syncUI();
    }
    stepOneMonth() {
      this.audio.unlockAndStartBgm();
      if (this.state.screen === "title") {
        this.state.screen = "playing";
      }
      if (this.state.screen === "gameover") return;
      if (this.state.activeHike?.active) {
        this.state.activeHike.active = false;
      }
      const res = stepSimulationMonth(this.state, false);
      this.handleStepFeedback(res);
      this.syncUI();
    }
    resetGame() {
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      const prevScreen = this.state.screen;
      this.state = createInitialState();
      this.state.screen = prevScreen === "title" ? "title" : "playing";
      this.simAccumulator = 0;
      this.syncUI();
    }
    handleStepFeedback(res) {
      if (res.victory) {
        this.audio.playCashRegister();
        this.backdrop.emitVictoryCelebration();
        this.persistRecords();
        if (navigator.vibrate) navigator.vibrate([25, 40, 60]);
      } else if (res.hikeTriggered) {
        this.audio.playAlert();
        this.backdrop.emitHikeShockwave();
        if (navigator.vibrate) navigator.vibrate([35, 30, 35]);
      } else if (res.paidOffCards.length > 0) {
        this.audio.playCardPaid();
        this.backdrop.emitPaymentBurst(true);
        if (navigator.vibrate) navigator.vibrate(20);
      } else {
        this.audio.playTick();
        this.backdrop.emitPaymentBurst(this.state.strategy !== "minimum");
      }
    }
    persistRecords() {
      let changed = false;
      if (this.state.creditScore > this.records.bestScore) {
        this.records.bestScore = this.state.creditScore;
        changed = true;
      }
      if (this.records.bestMonths === null || this.state.month < this.records.bestMonths) {
        this.records.bestMonths = this.state.month;
        changed = true;
      }
      if (changed) {
        void saveState("credit_health_records", this.records);
      }
    }
    advance(dt) {
      this.backdrop.setHeatLevel(Math.min(1, this.state.monthlyInterestBurn / 95));
      this.backdrop.updateAndDraw(dt);
      if (this.state.screen === "playing" && this.state.running) {
        const stepInterval = 1.05 / this.state.speed;
        this.simAccumulator += dt;
        while (this.simAccumulator >= stepInterval && this.state.running && this.state.screen === "playing") {
          this.simAccumulator -= stepInterval;
          const res = stepSimulationMonth(this.state, false);
          this.handleStepFeedback(res);
          this.syncUI();
        }
      }
    }
    pollGamepad() {
      if (!navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      const pad = pads && pads[0];
      if (!pad) return;
      const pressed = (idx) => Boolean(pad.buttons[idx]?.pressed);
      const justPressed = (idx) => pressed(idx) && !this.prevGamepadButtons[idx];
      if (justPressed(0) || justPressed(9)) {
        if (this.state.screen === "title") this.startGame();
        else if (this.state.screen === "gameover") this.resetGame();
        else this.togglePlay();
      } else if (justPressed(1) || justPressed(15)) {
        this.stepOneMonth();
      } else if (justPressed(2)) {
        this.cycleSpeed();
      } else if (justPressed(3)) {
        const order = ["minimum", "snowball", "avalanche", "custom"];
        const next = order[(order.indexOf(this.state.strategy) + 1) % order.length];
        this.setStrategy(next);
      }
      this.prevGamepadButtons = pad.buttons.map((b) => b.pressed);
    }
    loop(now) {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1e3));
      this.lastTime = now;
      this.pollGamepad();
      this.advance(dt);
      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
    bindKeyboard() {
      window.addEventListener("keydown", (e) => {
        if (e.target instanceof HTMLInputElement) return;
        if (e.code === "Space" || e.code === "Enter") {
          e.preventDefault();
          if (this.state.screen === "title") this.startGame();
          else if (this.state.screen === "gameover") this.resetGame();
          else this.togglePlay();
        } else if (e.code === "ArrowRight" || e.code === "KeyN") {
          e.preventDefault();
          this.stepOneMonth();
        } else if (e.code === "KeyR") {
          this.resetGame();
        } else if (e.code === "KeyM") {
          this.audio.toggleMute();
          this.syncUI();
        } else if (e.key === "1") {
          this.setStrategy("minimum");
        } else if (e.key === "2") {
          this.setStrategy("snowball");
        } else if (e.key === "3") {
          this.setStrategy("avalanche");
        } else if (e.key === "4") {
          this.setStrategy("custom");
        }
      });
    }
    syncUI() {
      this.ui.render(this.state, this.audio.isMuted());
      this.syncWindowHandle();
    }
    syncWindowHandle() {
      const cardsPaid = this.state.cards.filter((c) => c.balance <= 5e-3).length;
      if (!window.game) return;
      window.game.state = {
        screen: this.state.screen,
        score: this.state.score,
        lives: this.state.lives,
        player: {
          month: this.state.month,
          strategy: this.state.strategy,
          extraBudget: this.state.extraBudget,
          creditScore: this.state.creditScore,
          utilization: Number((this.state.utilization * 100).toFixed(1)),
          totalBalance: this.state.totalBalance,
          totalInterestPaid: this.state.totalInterestPaid,
          cardsPaid
        }
      };
    }
    registerWindowHandle() {
      window.game = {
        state: {
          screen: this.state.screen,
          score: this.state.score,
          lives: this.state.lives,
          player: {
            month: 0,
            strategy: this.state.strategy,
            extraBudget: this.state.extraBudget,
            creditScore: this.state.creditScore,
            utilization: Number((this.state.utilization * 100).toFixed(1)),
            totalBalance: this.state.totalBalance,
            totalInterestPaid: 0,
            cardsPaid: 0
          }
        },
        sim: (seconds) => {
          const steps = Math.max(1, Math.round(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            this.advance(dt);
          }
          this.syncUI();
        },
        pause: () => {
          this.state.running = false;
          this.syncUI();
        },
        resume: () => {
          if (this.state.screen === "playing") {
            this.state.running = true;
            this.syncUI();
          }
        },
        start: () => this.startGame(),
        reset: () => this.resetGame(),
        stepMonth: () => this.stepOneMonth(),
        setStrategy: (s) => this.setStrategy(s),
        setExtraBudget: (amt) => this.setExtraBudget(amt),
        payFullStatement: () => this.payFullStatement(),
        triggerHike: () => {
          const evt = triggerAprHike(this.state, 4.5);
          if (evt) {
            this.audio.playAlert();
            this.backdrop.emitHikeShockwave();
            this.syncUI();
            return true;
          }
          return false;
        }
      };
    }
    dispose() {
      cancelAnimationFrame(this.rafId);
      this.backdrop.dispose();
    }
  };
  document.addEventListener("DOMContentLoaded", () => {
    new CreditHealthGame();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvYmFja2Ryb3AudHMiLCAiLi4vc3JjL3NpbXVsYXRpb24udHMiLCAiLi4vc3JjL3VpLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmV4cG9ydCBjbGFzcyBTb3VuZENvbnRyb2xsZXIge1xuICBwcml2YXRlIGF1ZGlvOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuYXVkaW8gPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAuMjQsXG4gICAgICBzZnhWb2x1bWU6IDAuNzIsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ2Noc19tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDQ1LFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgaW5pdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IHRoaXMuYXVkaW8ubG9hZCh7XG4gICAgICAgIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fdGVybWluYWwubXAzJyxcbiAgICAgICAgY2xpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X2NsaWNrLndhdicsXG4gICAgICAgIHRpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X3RpY2sud2F2JyxcbiAgICAgICAgYWxlcnQ6ICdhc3NldHMvYXVkaW8vc2Z4X2FsZXJ0LndhdicsXG4gICAgICAgIGNhcmRQYWlkOiAnYXNzZXRzL2F1ZGlvL3NmeF9jYXJkX3BhaWQud2F2JyxcbiAgICAgICAgcmVnaXN0ZXI6ICdhc3NldHMvYXVkaW8vc2Z4X3JlZ2lzdGVyLndhdicsXG4gICAgICB9KTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIE5vbi1mYXRhbCBpbiBoZWFkbGVzcyBvciByZXN0cmljdGVkIGVudmlyb25tZW50c1xuICAgIH1cbiAgfVxuXG4gIHVubG9ja0FuZFN0YXJ0QmdtKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgaWYgKCF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgZmFkZU1zOiA2MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgcGxheUNsaWNrKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnY2xpY2snLCB7IHZvbHVtZTogMC41NSwgaml0dGVyOiAwLjA0IH0pO1xuICB9XG5cbiAgcGxheVRpY2soKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCd0aWNrJywgeyB2b2x1bWU6IDAuNDIsIGppdHRlcjogMC4wMywgbWluR2FwTXM6IDY1IH0pO1xuICB9XG5cbiAgcGxheUFsZXJ0KCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnYWxlcnQnLCB7IHZvbHVtZTogMC44NSB9KTtcbiAgfVxuXG4gIHBsYXlDYXJkUGFpZCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2NhcmRQYWlkJywgeyB2b2x1bWU6IDAuOCB9KTtcbiAgfVxuXG4gIHBsYXlDYXNoUmVnaXN0ZXIoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdyZWdpc3RlcicsIHsgdm9sdW1lOiAwLjkyIH0pO1xuICB9XG5cbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgaWYgKCFtdXRlZCAmJiAhdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5hdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIGZhZGVNczogMzAwIH0pO1xuICAgIH1cbiAgICByZXR1cm4gbXV0ZWQ7XG4gIH1cblxuICBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgfVxufVxuIiwgImludGVyZmFjZSBQYXJ0aWNsZSB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB2eDogbnVtYmVyO1xuICB2eTogbnVtYmVyO1xuICBzaXplOiBudW1iZXI7XG4gIGFscGhhOiBudW1iZXI7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xuICBjb2xvcjogc3RyaW5nO1xuICBjb25mZXR0aT86IGJvb2xlYW47XG4gIHJvdD86IG51bWJlcjtcbiAgdnJvdD86IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIFB1bHNlUmluZyB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICByYWRpdXM6IG51bWJlcjtcbiAgbWF4UmFkaXVzOiBudW1iZXI7XG4gIGFscGhhOiBudW1iZXI7XG4gIGNvbG9yOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBjbGFzcyBCYWNrZHJvcFJlbmRlcmVyIHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIHdpZHRoID0gMTI4MDtcbiAgcHJpdmF0ZSBoZWlnaHQgPSA3MjA7XG4gIHByaXZhdGUgZHByID0gMTtcbiAgcHJpdmF0ZSB0aW1lID0gMDtcbiAgcHJpdmF0ZSBwYXJ0aWNsZXM6IFBhcnRpY2xlW10gPSBbXTtcbiAgcHJpdmF0ZSByaW5nczogUHVsc2VSaW5nW10gPSBbXTtcbiAgcHJpdmF0ZSBoZWF0TGV2ZWwgPSAwLjc7IC8vIDAgPSBkZWJ0LWZyZWUgZW1lcmFsZCwgMSA9IGhpZ2ggQVBSIGJ1cm4gYW1iZXIvY3JpbXNvblxuICBwcml2YXRlIHJlc2l6ZUhhbmRsZXI6ICgpID0+IHZvaWQ7XG5cbiAgY29uc3RydWN0b3IoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgIGlmICghY3R4KSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ0NvdWxkIG5vdCBpbml0aWFsaXplIDJEIGNvbnRleHQgZm9yIGJhY2tkcm9wIGNhbnZhcycpO1xuICAgIH1cbiAgICB0aGlzLmN0eCA9IGN0eDtcblxuICAgIHRoaXMucmVzaXplSGFuZGxlciA9ICgpID0+IHRoaXMucmVzaXplKCk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMucmVzaXplSGFuZGxlcik7XG4gICAgdGhpcy5yZXNpemUoKTtcbiAgICB0aGlzLnNlZWRBbWJpZW50UGFydGljbGVzKCk7XG4gIH1cblxuICByZXNpemUoKTogdm9pZCB7XG4gICAgdGhpcy5kcHIgPSBNYXRoLm1pbih3aW5kb3cuZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKTtcbiAgICB0aGlzLndpZHRoID0gTWF0aC5tYXgoMzIwLCB3aW5kb3cuaW5uZXJXaWR0aCk7XG4gICAgdGhpcy5oZWlnaHQgPSBNYXRoLm1heCgzMjAsIHdpbmRvdy5pbm5lckhlaWdodCk7XG4gICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLmZsb29yKHRoaXMud2lkdGggKiB0aGlzLmRwcik7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5mbG9vcih0aGlzLmhlaWdodCAqIHRoaXMuZHByKTtcbiAgICB0aGlzLmN0eC5zZXRUcmFuc2Zvcm0odGhpcy5kcHIsIDAsIDAsIHRoaXMuZHByLCAwLCAwKTtcbiAgfVxuXG4gIHNldEhlYXRMZXZlbChsZXZlbDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5oZWF0TGV2ZWwgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCBsZXZlbCkpO1xuICB9XG5cbiAgZW1pdFBheW1lbnRCdXJzdChwb3NpdGl2ZTogYm9vbGVhbik6IHZvaWQge1xuICAgIGNvbnN0IGNvdW50ID0gcG9zaXRpdmUgPyAxNCA6IDg7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgeDogdGhpcy53aWR0aCAqICgwLjI1ICsgTWF0aC5yYW5kb20oKSAqIDAuNjUpLFxuICAgICAgICB5OiB0aGlzLmhlaWdodCAqICgwLjM1ICsgTWF0aC5yYW5kb20oKSAqIDAuNDUpLFxuICAgICAgICB2eDogKE1hdGgucmFuZG9tKCkgLSAwLjUpICogNDUsXG4gICAgICAgIHZ5OiBwb3NpdGl2ZSA/IC0zNSAtIE1hdGgucmFuZG9tKCkgKiA2NSA6IDE1ICsgTWF0aC5yYW5kb20oKSAqIDM1LFxuICAgICAgICBzaXplOiAyICsgTWF0aC5yYW5kb20oKSAqIDIuNSxcbiAgICAgICAgYWxwaGE6IDAuOSxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMC45ICsgTWF0aC5yYW5kb20oKSAqIDAuNixcbiAgICAgICAgY29sb3I6IHBvc2l0aXZlID8gKE1hdGgucmFuZG9tKCkgPiAwLjQgPyAnIzM0ZDM5OScgOiAnIzIyZDNlZScpIDogJyNmNTllMGInLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgZW1pdEhpa2VTaG9ja3dhdmUoKTogdm9pZCB7XG4gICAgdGhpcy5yaW5ncy5wdXNoKHtcbiAgICAgIHg6IHRoaXMud2lkdGggKiAwLjUsXG4gICAgICB5OiB0aGlzLmhlaWdodCAqIDAuNCxcbiAgICAgIHJhZGl1czogMjAsXG4gICAgICBtYXhSYWRpdXM6IE1hdGgubWF4KHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KSAqIDAuNzUsXG4gICAgICBhbHBoYTogMC43LFxuICAgICAgY29sb3I6ICcjZWY0NDQ0JyxcbiAgICB9KTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI0OyBpKyspIHtcbiAgICAgIGNvbnN0IGEgPSBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDI7XG4gICAgICBjb25zdCBzcGQgPSA2MCArIE1hdGgucmFuZG9tKCkgKiAxNDA7XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgeDogdGhpcy53aWR0aCAqIDAuNSxcbiAgICAgICAgeTogdGhpcy5oZWlnaHQgKiAwLjM1LFxuICAgICAgICB2eDogTWF0aC5jb3MoYSkgKiBzcGQsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhKSAqIHNwZCxcbiAgICAgICAgc2l6ZTogMi41ICsgTWF0aC5yYW5kb20oKSAqIDIuNSxcbiAgICAgICAgYWxwaGE6IDAuOTUsXG4gICAgICAgIGxpZmU6IDAsXG4gICAgICAgIG1heExpZmU6IDAuOCArIE1hdGgucmFuZG9tKCkgKiAwLjUsXG4gICAgICAgIGNvbG9yOiBNYXRoLnJhbmRvbSgpID4gMC40NSA/ICcjZWY0NDQ0JyA6ICcjZmJiZjI0JyxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIGVtaXRWaWN0b3J5Q2VsZWJyYXRpb24oKTogdm9pZCB7XG4gICAgdGhpcy5yaW5ncy5wdXNoKHtcbiAgICAgIHg6IHRoaXMud2lkdGggKiAwLjUsXG4gICAgICB5OiB0aGlzLmhlaWdodCAqIDAuNSxcbiAgICAgIHJhZGl1czogMzAsXG4gICAgICBtYXhSYWRpdXM6IE1hdGgubWF4KHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KSAqIDAuODUsXG4gICAgICBhbHBoYTogMC44NSxcbiAgICAgIGNvbG9yOiAnI2VhYjMwOCcsXG4gICAgfSk7XG4gICAgY29uc3QgY29sb3JzID0gWycjMzRkMzk5JywgJyMyMmQzZWUnLCAnI2ZkZTA0NycsICcjZjU5ZTBiJywgJyNmOGZhZmMnXTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDg1OyBpKyspIHtcbiAgICAgIGNvbnN0IGEgPSAtTWF0aC5QSSAqIDAuNSArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIE1hdGguUEkgKiAxLjQ7XG4gICAgICBjb25zdCBzcGQgPSA5MCArIE1hdGgucmFuZG9tKCkgKiAyNDA7XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgeDogdGhpcy53aWR0aCAqICgwLjMgKyBNYXRoLnJhbmRvbSgpICogMC40KSxcbiAgICAgICAgeTogdGhpcy5oZWlnaHQgKiAwLjQ4LFxuICAgICAgICB2eDogTWF0aC5jb3MoYSkgKiBzcGQsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhKSAqIHNwZCAtIDYwLFxuICAgICAgICBzaXplOiA0ICsgTWF0aC5yYW5kb20oKSAqIDQsXG4gICAgICAgIGFscGhhOiAxLFxuICAgICAgICBsaWZlOiAwLFxuICAgICAgICBtYXhMaWZlOiAxLjggKyBNYXRoLnJhbmRvbSgpICogMS40LFxuICAgICAgICBjb2xvcjogY29sb3JzW2kgJSBjb2xvcnMubGVuZ3RoXSxcbiAgICAgICAgY29uZmV0dGk6IHRydWUsXG4gICAgICAgIHJvdDogTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyLFxuICAgICAgICB2cm90OiAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiA5LFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzZWVkQW1iaWVudFBhcnRpY2xlcygpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI4OyBpKyspIHtcbiAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICB4OiBNYXRoLnJhbmRvbSgpICogdGhpcy53aWR0aCxcbiAgICAgICAgeTogTWF0aC5yYW5kb20oKSAqIHRoaXMuaGVpZ2h0LFxuICAgICAgICB2eDogKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTAsXG4gICAgICAgIHZ5OiAtMTIgLSBNYXRoLnJhbmRvbSgpICogMTgsXG4gICAgICAgIHNpemU6IDEuNSArIE1hdGgucmFuZG9tKCkgKiAyLFxuICAgICAgICBhbHBoYTogMC4yNSArIE1hdGgucmFuZG9tKCkgKiAwLjM1LFxuICAgICAgICBsaWZlOiBNYXRoLnJhbmRvbSgpICogNCxcbiAgICAgICAgbWF4TGlmZTogNCArIE1hdGgucmFuZG9tKCkgKiA0LFxuICAgICAgICBjb2xvcjogJyMyMmQzZWUnLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgdXBkYXRlQW5kRHJhdyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgc2FmZUR0ID0gTWF0aC5taW4oMC4wNSwgTWF0aC5tYXgoMCwgZHQpKTtcbiAgICB0aGlzLnRpbWUgKz0gc2FmZUR0O1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuXG4gICAgLy8gMS4gRGVlcCBkYXJrLXNsYXRlIHJhZGlhbCBncmFkaWVudCBiYWNrZ3JvdW5kXG4gICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChcbiAgICAgIHRoaXMud2lkdGggKiAwLjUsXG4gICAgICB0aGlzLmhlaWdodCAqIDAuMjIsXG4gICAgICA0MCxcbiAgICAgIHRoaXMud2lkdGggKiAwLjUsXG4gICAgICB0aGlzLmhlaWdodCAqIDAuNSxcbiAgICAgIE1hdGgubWF4KHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KSAqIDAuODVcbiAgICApO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICcjMTMyMDM4Jyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMC41NSwgJyMwZjE3MmEnKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAnIzA3MGMxOCcpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB0aGlzLndpZHRoLCB0aGlzLmhlaWdodCk7XG5cbiAgICAvLyAyLiBTdWJ0bGUgYW5pbWF0ZWQgZmluYW5jaWFsIHRlbGVtZXRyeSBncmlkXG4gICAgY29uc3QgZ3JpZFNpemUgPSA0NDtcbiAgICBjb25zdCBvZmZzZXRZID0gKHRoaXMudGltZSAqIDgpICUgZ3JpZFNpemU7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjA0NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBmb3IgKGxldCB4ID0gMDsgeCA8PSB0aGlzLndpZHRoOyB4ICs9IGdyaWRTaXplKSB7XG4gICAgICBjdHgubW92ZVRvKHgsIDApO1xuICAgICAgY3R4LmxpbmVUbyh4LCB0aGlzLmhlaWdodCk7XG4gICAgfVxuICAgIGZvciAobGV0IHkgPSBvZmZzZXRZOyB5IDw9IHRoaXMuaGVpZ2h0OyB5ICs9IGdyaWRTaXplKSB7XG4gICAgICBjdHgubW92ZVRvKDAsIHkpO1xuICAgICAgY3R4LmxpbmVUbyh0aGlzLndpZHRoLCB5KTtcbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gMy4gQW1iaWVudCBib3R0b20gZ2xvdyByZWZsZWN0aW5nIEFQUiBidXJuIGhlYXQgdnMgZGVidC1mcmVlIGVtZXJhbGRcbiAgICBjb25zdCBnbG93R3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCB0aGlzLmhlaWdodCwgMCwgdGhpcy5oZWlnaHQgKiAwLjU1KTtcbiAgICBpZiAodGhpcy5oZWF0TGV2ZWwgPiAwLjM1KSB7XG4gICAgICBjb25zdCBhID0gMC4wOCArIHRoaXMuaGVhdExldmVsICogMC4xNDtcbiAgICAgIGdsb3dHcmFkLmFkZENvbG9yU3RvcCgwLCBgcmdiYSgyMzksIDY4LCA2OCwgJHthLnRvRml4ZWQoMyl9KWApO1xuICAgICAgZ2xvd0dyYWQuYWRkQ29sb3JTdG9wKDAuNDUsIGByZ2JhKDI0NSwgMTU4LCAxMSwgJHsoYSAqIDAuNDUpLnRvRml4ZWQoMyl9KWApO1xuICAgICAgZ2xvd0dyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDE1LCAyMywgNDIsIDApJyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGdsb3dHcmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgxNiwgMTg1LCAxMjksIDAuMTQpJyk7XG4gICAgICBnbG93R3JhZC5hZGRDb2xvclN0b3AoMC41LCAncmdiYSgzNCwgMjExLCAyMzgsIDAuMDYpJyk7XG4gICAgICBnbG93R3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMTUsIDIzLCA0MiwgMCknKTtcbiAgICB9XG4gICAgY3R4LmZpbGxTdHlsZSA9IGdsb3dHcmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCB0aGlzLmhlaWdodCAqIDAuNTUsIHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0ICogMC40NSk7XG5cbiAgICAvLyA0LiBNYWludGFpbiBhbWJpZW50IGZsb2F0aW5nIHBhcnRpY2xlc1xuICAgIGlmICh0aGlzLnBhcnRpY2xlcy5sZW5ndGggPCAzMCAmJiBNYXRoLnJhbmRvbSgpIDwgMC4zKSB7XG4gICAgICBjb25zdCBpc0hvdCA9IE1hdGgucmFuZG9tKCkgPCB0aGlzLmhlYXRMZXZlbDtcbiAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICB4OiBNYXRoLnJhbmRvbSgpICogdGhpcy53aWR0aCxcbiAgICAgICAgeTogdGhpcy5oZWlnaHQgKyA2LFxuICAgICAgICB2eDogKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTQsXG4gICAgICAgIHZ5OiAtMTYgLSBNYXRoLnJhbmRvbSgpICogMjgsXG4gICAgICAgIHNpemU6IDEuNSArIE1hdGgucmFuZG9tKCkgKiAyLFxuICAgICAgICBhbHBoYTogMC40NSxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogNC41ICsgTWF0aC5yYW5kb20oKSAqIDMuNSxcbiAgICAgICAgY29sb3I6IGlzSG90ID8gKE1hdGgucmFuZG9tKCkgPiAwLjUgPyAnI2Y1OWUwYicgOiAnI2VmNDQ0NCcpIDogJyMzNGQzOTknLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgLy8gNS4gVXBkYXRlICYgZHJhdyBzaG9ja3dhdmUgcmluZ3NcbiAgICBmb3IgKGxldCBpID0gdGhpcy5yaW5ncy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgciA9IHRoaXMucmluZ3NbaV07XG4gICAgICByLnJhZGl1cyArPSBzYWZlRHQgKiA1MjA7XG4gICAgICByLmFscGhhID0gTWF0aC5tYXgoMCwgMSAtIHIucmFkaXVzIC8gci5tYXhSYWRpdXMpICogMC42NTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSByLmNvbG9yO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gci5hbHBoYTtcbiAgICAgIGN0eC5saW5lV2lkdGggPSAzO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhyLngsIHIueSwgci5yYWRpdXMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgICBpZiAoci5yYWRpdXMgPj0gci5tYXhSYWRpdXMpIHtcbiAgICAgICAgdGhpcy5yaW5ncy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gNi4gVXBkYXRlICYgZHJhdyBwYXJ0aWNsZXNcbiAgICBmb3IgKGxldCBpID0gdGhpcy5wYXJ0aWNsZXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLnBhcnRpY2xlc1tpXTtcbiAgICAgIHAubGlmZSArPSBzYWZlRHQ7XG4gICAgICBpZiAocC5saWZlID49IHAubWF4TGlmZSkge1xuICAgICAgICB0aGlzLnBhcnRpY2xlcy5zcGxpY2UoaSwgMSk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgaWYgKHAuY29uZmV0dGkpIHtcbiAgICAgICAgcC52eSArPSAyNjAgKiBzYWZlRHQ7XG4gICAgICAgIHAudnggKj0gMC45OTtcbiAgICAgICAgcC5yb3QgPSAocC5yb3QgPz8gMCkgKyAocC52cm90ID8/IDApICogc2FmZUR0O1xuICAgICAgfVxuICAgICAgcC54ICs9IHAudnggKiBzYWZlRHQ7XG4gICAgICBwLnkgKz0gcC52eSAqIHNhZmVEdDtcblxuICAgICAgY29uc3QgZmFkZSA9IDEgLSBwLmxpZmUgLyBwLm1heExpZmU7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gcC5hbHBoYSAqIE1hdGgubWluKDEsIGZhZGUgKiAxLjQpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHAuY29sb3I7XG4gICAgICBpZiAocC5jb25mZXR0aSkge1xuICAgICAgICBjdHgudHJhbnNsYXRlKHAueCwgcC55KTtcbiAgICAgICAgY3R4LnJvdGF0ZShwLnJvdCA/PyAwKTtcbiAgICAgICAgY3R4LmZpbGxSZWN0KC1wLnNpemUsIC1wLnNpemUgKiAwLjUsIHAuc2l6ZSAqIDIsIHAuc2l6ZSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMocC54LCBwLnksIHAuc2l6ZSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgfVxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBkaXNwb3NlKCk6IHZvaWQge1xuICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdyZXNpemUnLCB0aGlzLnJlc2l6ZUhhbmRsZXIpO1xuICB9XG59XG4iLCAiaW1wb3J0IHR5cGUge1xuICBBcHJIaWtlRXZlbnQsXG4gIENyZWRpdENhcmQsXG4gIFBheW9mZlByb2plY3Rpb24sXG4gIFNpbVN0YXRlLFxuICBTdHJhdGVneUlkLFxufSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGZ1bmN0aW9uIHJvdW5kQ2VudHMobjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE1hdGgucm91bmQobiAqIDEwMCkgLyAxMDA7XG59XG5cbmZ1bmN0aW9uIGNyZWF0ZUluaXRpYWxDYXJkcygpOiBDcmVkaXRDYXJkW10ge1xuICByZXR1cm4gW1xuICAgIHtcbiAgICAgIGlkOiAnYXBleCcsXG4gICAgICBuYW1lOiAnQXBleCBSZXdhcmRzJyxcbiAgICAgIHRhZzogJ0hJR0gtQVBSIFJFVEFJTCcsXG4gICAgICBhY2NlbnQ6ICcjZjQzZjVlJyxcbiAgICAgIGluaXRpYWxCYWxhbmNlOiAxNTAwLFxuICAgICAgYmFsYW5jZTogMTUwMCxcbiAgICAgIGxpbWl0OiAyNTAwLFxuICAgICAgaW5pdGlhbEFwcjogMjQuOTksXG4gICAgICBhcHI6IDI0Ljk5LFxuICAgICAgbGFzdEludGVyZXN0OiAwLFxuICAgICAgbGFzdFBheW1lbnQ6IDAsXG4gICAgICB0b3RhbEludGVyZXN0UGFpZDogMCxcbiAgICAgIHRvdGFsUHJpbmNpcGFsUGFpZDogMCxcbiAgICAgIGhpa2VkOiBmYWxzZSxcbiAgICAgIHBhaWRPZmZNb250aDogbnVsbCxcbiAgICB9LFxuICAgIHtcbiAgICAgIGlkOiAnc3VtbWl0JyxcbiAgICAgIG5hbWU6ICdTdW1taXQgUGxhdGludW0nLFxuICAgICAgdGFnOiAnTUlELUFQUiBCQUxBTkNFJyxcbiAgICAgIGFjY2VudDogJyMzOGJkZjgnLFxuICAgICAgaW5pdGlhbEJhbGFuY2U6IDI0MDAsXG4gICAgICBiYWxhbmNlOiAyNDAwLFxuICAgICAgbGltaXQ6IDMyMDAsXG4gICAgICBpbml0aWFsQXByOiAxOC45OSxcbiAgICAgIGFwcjogMTguOTksXG4gICAgICBsYXN0SW50ZXJlc3Q6IDAsXG4gICAgICBsYXN0UGF5bWVudDogMCxcbiAgICAgIHRvdGFsSW50ZXJlc3RQYWlkOiAwLFxuICAgICAgdG90YWxQcmluY2lwYWxQYWlkOiAwLFxuICAgICAgaGlrZWQ6IGZhbHNlLFxuICAgICAgcGFpZE9mZk1vbnRoOiBudWxsLFxuICAgIH0sXG4gICAge1xuICAgICAgaWQ6ICdtZXRybycsXG4gICAgICBuYW1lOiAnTWV0cm8gU3RvcmUnLFxuICAgICAgdGFnOiAnU1RBUlRFUiBTVE9SRScsXG4gICAgICBhY2NlbnQ6ICcjZjU5ZTBiJyxcbiAgICAgIGluaXRpYWxCYWxhbmNlOiA2MDAsXG4gICAgICBiYWxhbmNlOiA2MDAsXG4gICAgICBsaW1pdDogODAwLFxuICAgICAgaW5pdGlhbEFwcjogMjEuOTksXG4gICAgICBhcHI6IDIxLjk5LFxuICAgICAgbGFzdEludGVyZXN0OiAwLFxuICAgICAgbGFzdFBheW1lbnQ6IDAsXG4gICAgICB0b3RhbEludGVyZXN0UGFpZDogMCxcbiAgICAgIHRvdGFsUHJpbmNpcGFsUGFpZDogMCxcbiAgICAgIGhpa2VkOiBmYWxzZSxcbiAgICAgIHBhaWRPZmZNb250aDogbnVsbCxcbiAgICB9LFxuICBdO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY2FsY01vbnRobHlJbnRlcmVzdChiYWxhbmNlOiBudW1iZXIsIGFwcjogbnVtYmVyKTogbnVtYmVyIHtcbiAgaWYgKGJhbGFuY2UgPD0gMC4wMDUpIHJldHVybiAwO1xuICByZXR1cm4gcm91bmRDZW50cyhiYWxhbmNlICogKGFwciAvIDEwMCkgLyAxMik7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjYWxjTWluaW11bVBheW1lbnQoYmFsYW5jZTogbnVtYmVyLCBpbnRlcmVzdDogbnVtYmVyKTogbnVtYmVyIHtcbiAgaWYgKGJhbGFuY2UgPD0gMC4wMDUpIHJldHVybiAwO1xuICBjb25zdCB0b3RhbER1ZSA9IHJvdW5kQ2VudHMoYmFsYW5jZSArIGludGVyZXN0KTtcbiAgLy8gQ2xhc3NpYyAyJSBtaW5pbXVtIG9yICQyNSBmbG9vclxuICBjb25zdCBtaW5QYXkgPSBNYXRoLm1heCgyNSwgcm91bmRDZW50cyhiYWxhbmNlICogMC4wMikpO1xuICByZXR1cm4gTWF0aC5taW4odG90YWxEdWUsIG1pblBheSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRQcmlvcml0eUNhcmRJZChjYXJkczogQ3JlZGl0Q2FyZFtdLCBzdHJhdGVneTogU3RyYXRlZ3lJZCk6IHN0cmluZyB8IG51bGwge1xuICBjb25zdCBhY3RpdmUgPSBjYXJkcy5maWx0ZXIoKGMpID0+IGMuYmFsYW5jZSA+IDAuMDA1KTtcbiAgaWYgKGFjdGl2ZS5sZW5ndGggPT09IDApIHJldHVybiBudWxsO1xuICBpZiAoc3RyYXRlZ3kgPT09ICdtaW5pbXVtJykgcmV0dXJuIG51bGw7XG4gIGlmIChzdHJhdGVneSA9PT0gJ3Nub3diYWxsJykge1xuICAgIGFjdGl2ZS5zb3J0KChhLCBiKSA9PiBhLmJhbGFuY2UgLSBiLmJhbGFuY2UgfHwgYi5hcHIgLSBhLmFwcik7XG4gICAgcmV0dXJuIGFjdGl2ZVswXS5pZDtcbiAgfVxuICAvLyBhdmFsYW5jaGUgJiBjdXN0b20gcHJpb3JpdGl6ZSBoaWdoZXN0IEFQUlxuICBhY3RpdmUuc29ydCgoYSwgYikgPT4gYi5hcHIgLSBhLmFwciB8fCBhLmJhbGFuY2UgLSBiLmJhbGFuY2UpO1xuICByZXR1cm4gYWN0aXZlWzBdLmlkO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY29tcHV0ZUNyZWRpdFNjb3JlKFxuICB1dGlsaXphdGlvbjogbnVtYmVyLFxuICBvblRpbWVTdHJlYWs6IG51bWJlcixcbiAgY2FyZHNQYWlkOiBudW1iZXIsXG4gIHRvdGFsQ2FyZHM6IG51bWJlcixcbiAgYmFsYW5jZUdyb3dpbmc6IGJvb2xlYW5cbik6IG51bWJlciB7XG4gIC8vIEJhc2Ugc2NvcmUgYXJvdW5kIDY3MFxuICBsZXQgc2NvcmUgPSA2NzU7XG5cbiAgLy8gQ3JlZGl0IFV0aWxpemF0aW9uIGltcGFjdCAoaHVnZSBGSUNPIGRyaXZlciwgMzAlIHdlaWdodClcbiAgaWYgKHV0aWxpemF0aW9uIDw9IDAuMDEpIHtcbiAgICBzY29yZSArPSA5NTtcbiAgfSBlbHNlIGlmICh1dGlsaXphdGlvbiA8PSAwLjEpIHtcbiAgICBzY29yZSArPSA4MDtcbiAgfSBlbHNlIGlmICh1dGlsaXphdGlvbiA8PSAwLjMpIHtcbiAgICBzY29yZSArPSBNYXRoLnJvdW5kKDgwIC0gKCh1dGlsaXphdGlvbiAtIDAuMSkgLyAwLjIpICogNTUpO1xuICB9IGVsc2UgaWYgKHV0aWxpemF0aW9uIDw9IDAuNSkge1xuICAgIHNjb3JlICs9IE1hdGgucm91bmQoMjUgLSAoKHV0aWxpemF0aW9uIC0gMC4zKSAvIDAuMikgKiA1NSk7XG4gIH0gZWxzZSBpZiAodXRpbGl6YXRpb24gPD0gMC43NSkge1xuICAgIHNjb3JlICs9IE1hdGgucm91bmQoLTMwIC0gKCh1dGlsaXphdGlvbiAtIDAuNSkgLyAwLjI1KSAqIDQ1KTtcbiAgfSBlbHNlIHtcbiAgICBzY29yZSArPSBNYXRoLnJvdW5kKC03NSAtIE1hdGgubWluKDAuMjUsIHV0aWxpemF0aW9uIC0gMC43NSkgKiAxNDApO1xuICB9XG5cbiAgLy8gT24tdGltZSBwYXltZW50IHN0cmVhayAoMzUlIHdlaWdodClcbiAgc2NvcmUgKz0gTWF0aC5taW4oNTgsIG9uVGltZVN0cmVhayAqIDMuMik7XG5cbiAgLy8gQWNjb3VudHMgcGFpZCBkb3duIHRvICQwIGJvbnVzXG4gIHNjb3JlICs9IE1hdGgucm91bmQoKGNhcmRzUGFpZCAvIE1hdGgubWF4KDEsIHRvdGFsQ2FyZHMpKSAqIDI4KTtcblxuICAvLyBQZW5hbHR5IGlmIGRlYnQgaXMgYmFsbG9vbmluZyB2aWEgbmVnYXRpdmUgYW1vcnRpemF0aW9uXG4gIGlmIChiYWxhbmNlR3Jvd2luZykge1xuICAgIHNjb3JlIC09IDE4O1xuICB9XG5cbiAgcmV0dXJuIE1hdGgubWF4KDMwMCwgTWF0aC5taW4oODUwLCBNYXRoLnJvdW5kKHNjb3JlKSkpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0U2NvcmVUaWVyKHNjb3JlOiBudW1iZXIpOiB7IGxhYmVsOiBzdHJpbmc7IGNvbG9yOiBzdHJpbmcgfSB7XG4gIGlmIChzY29yZSA+PSA4MDApIHJldHVybiB7IGxhYmVsOiAnRVhDRVBUSU9OQUwnLCBjb2xvcjogJyMzNGQzOTknIH07XG4gIGlmIChzY29yZSA+PSA3NDApIHJldHVybiB7IGxhYmVsOiAnVkVSWSBHT09EJywgY29sb3I6ICcjMTBiOTgxJyB9O1xuICBpZiAoc2NvcmUgPj0gNjcwKSByZXR1cm4geyBsYWJlbDogJ0dPT0QnLCBjb2xvcjogJyMyMmQzZWUnIH07XG4gIGlmIChzY29yZSA+PSA1ODApIHJldHVybiB7IGxhYmVsOiAnRkFJUicsIGNvbG9yOiAnI2ZiYmYyNCcgfTtcbiAgcmV0dXJuIHsgbGFiZWw6ICdQT09SJywgY29sb3I6ICcjZjg3MTcxJyB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcHJvamVjdFBheW9mZihcbiAgY2FyZHM6IENyZWRpdENhcmRbXSxcbiAgc3RyYXRlZ3k6IFN0cmF0ZWd5SWQsXG4gIGV4dHJhQnVkZ2V0OiBudW1iZXJcbik6IFBheW9mZlByb2plY3Rpb24ge1xuICBjb25zdCBzaW1DYXJkcyA9IGNhcmRzLm1hcCgoYykgPT4gKHtcbiAgICBpZDogYy5pZCxcbiAgICBiYWxhbmNlOiBjLmJhbGFuY2UsXG4gICAgYXByOiBjLmFwcixcbiAgICBpbml0aWFsTWluOiBNYXRoLm1heCgyNSwgcm91bmRDZW50cyhjLmluaXRpYWxCYWxhbmNlICogMC4wMikpLFxuICB9KSk7XG5cbiAgbGV0IHRvdGFsQmFsID0gc2ltQ2FyZHMucmVkdWNlKChzLCBjKSA9PiBzICsgYy5iYWxhbmNlLCAwKTtcbiAgaWYgKHRvdGFsQmFsIDw9IDAuMDEpIHtcbiAgICByZXR1cm4geyBtb250aHNSZW1haW5pbmc6IDAsIGlzRGVidFRyYXA6IGZhbHNlLCBwcm9qZWN0ZWRFeHRyYUludGVyZXN0OiAwIH07XG4gIH1cblxuICBjb25zdCBNQVhfTU9OVEhTID0gMjQwO1xuICBsZXQgbW9udGhzID0gMDtcbiAgbGV0IHByb2plY3RlZEludGVyZXN0ID0gMDtcblxuICB3aGlsZSAodG90YWxCYWwgPiAwLjAxICYmIG1vbnRocyA8IE1BWF9NT05USFMpIHtcbiAgICBtb250aHMrKztcbiAgICBjb25zdCBpbnRlcmVzdHMgPSBzaW1DYXJkcy5tYXAoKGMpID0+IGNhbGNNb250aGx5SW50ZXJlc3QoYy5iYWxhbmNlLCBjLmFwcikpO1xuICAgIGxldCByb2xsb3ZlclBvb2wgPSBzdHJhdGVneSA9PT0gJ21pbmltdW0nID8gMCA6IGV4dHJhQnVkZ2V0O1xuXG4gICAgLy8gUm9sbG92ZXIgbWluaW11bXMgZnJvbSBhbHJlYWR5IHBhaWQtb2ZmIGNhcmRzIGZvciBTbm93YmFsbCAmIEF2YWxhbmNoZVxuICAgIGlmIChzdHJhdGVneSA9PT0gJ3Nub3diYWxsJyB8fCBzdHJhdGVneSA9PT0gJ2F2YWxhbmNoZScpIHtcbiAgICAgIGZvciAoY29uc3QgYyBvZiBzaW1DYXJkcykge1xuICAgICAgICBpZiAoYy5iYWxhbmNlIDw9IDAuMDA1KSB7XG4gICAgICAgICAgcm9sbG92ZXJQb29sICs9IGMuaW5pdGlhbE1pbjtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIGNvbnN0IHBheW1lbnRzID0gc2ltQ2FyZHMubWFwKChjLCBpZHgpID0+IHtcbiAgICAgIGlmIChjLmJhbGFuY2UgPD0gMC4wMDUpIHJldHVybiAwO1xuICAgICAgcmV0dXJuIGNhbGNNaW5pbXVtUGF5bWVudChjLmJhbGFuY2UsIGludGVyZXN0c1tpZHhdKTtcbiAgICB9KTtcblxuICAgIGlmIChyb2xsb3ZlclBvb2wgPiAwICYmIHN0cmF0ZWd5ICE9PSAnbWluaW11bScpIHtcbiAgICAgIGNvbnN0IG9yZGVyID0gc2ltQ2FyZHNcbiAgICAgICAgLm1hcCgoYywgaWR4KSA9PiAoeyBjLCBpZHggfSkpXG4gICAgICAgIC5maWx0ZXIoKHgpID0+IHguYy5iYWxhbmNlID4gMC4wMDUpXG4gICAgICAgIC5zb3J0KChhLCBiKSA9PlxuICAgICAgICAgIHN0cmF0ZWd5ID09PSAnc25vd2JhbGwnXG4gICAgICAgICAgICA/IGEuYy5iYWxhbmNlIC0gYi5jLmJhbGFuY2UgfHwgYi5jLmFwciAtIGEuYy5hcHJcbiAgICAgICAgICAgIDogYi5jLmFwciAtIGEuYy5hcHIgfHwgYS5jLmJhbGFuY2UgLSBiLmMuYmFsYW5jZVxuICAgICAgICApO1xuXG4gICAgICBmb3IgKGNvbnN0IHsgYywgaWR4IH0gb2Ygb3JkZXIpIHtcbiAgICAgICAgaWYgKHJvbGxvdmVyUG9vbCA8PSAwLjAwNSkgYnJlYWs7XG4gICAgICAgIGNvbnN0IG1heEV4dHJhID0gTWF0aC5tYXgoMCwgcm91bmRDZW50cyhjLmJhbGFuY2UgKyBpbnRlcmVzdHNbaWR4XSAtIHBheW1lbnRzW2lkeF0pKTtcbiAgICAgICAgY29uc3QgYXBwbGllZCA9IE1hdGgubWluKHJvbGxvdmVyUG9vbCwgbWF4RXh0cmEpO1xuICAgICAgICBwYXltZW50c1tpZHhdID0gcm91bmRDZW50cyhwYXltZW50c1tpZHhdICsgYXBwbGllZCk7XG4gICAgICAgIHJvbGxvdmVyUG9vbCA9IHJvdW5kQ2VudHMocm9sbG92ZXJQb29sIC0gYXBwbGllZCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzaW1DYXJkcy5sZW5ndGg7IGkrKykge1xuICAgICAgaWYgKHNpbUNhcmRzW2ldLmJhbGFuY2UgPD0gMC4wMDUpIGNvbnRpbnVlO1xuICAgICAgcHJvamVjdGVkSW50ZXJlc3QgPSByb3VuZENlbnRzKHByb2plY3RlZEludGVyZXN0ICsgaW50ZXJlc3RzW2ldKTtcbiAgICAgIGNvbnN0IG5leHRCYWwgPSByb3VuZENlbnRzKHNpbUNhcmRzW2ldLmJhbGFuY2UgKyBpbnRlcmVzdHNbaV0gLSBwYXltZW50c1tpXSk7XG4gICAgICBzaW1DYXJkc1tpXS5iYWxhbmNlID0gbmV4dEJhbCA8IDAuMDEgPyAwIDogbmV4dEJhbDtcbiAgICB9XG5cbiAgICB0b3RhbEJhbCA9IHNpbUNhcmRzLnJlZHVjZSgocywgYykgPT4gcyArIGMuYmFsYW5jZSwgMCk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIG1vbnRoc1JlbWFpbmluZzogbW9udGhzLFxuICAgIGlzRGVidFRyYXA6IG1vbnRocyA+PSBNQVhfTU9OVEhTIHx8IHRvdGFsQmFsID4gMC4wMSxcbiAgICBwcm9qZWN0ZWRFeHRyYUludGVyZXN0OiBwcm9qZWN0ZWRJbnRlcmVzdCxcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUluaXRpYWxTdGF0ZSgpOiBTaW1TdGF0ZSB7XG4gIGNvbnN0IGNhcmRzID0gY3JlYXRlSW5pdGlhbENhcmRzKCk7XG4gIGNvbnN0IHRvdGFsTGltaXQgPSBjYXJkcy5yZWR1Y2UoKHMsIGMpID0+IHMgKyBjLmxpbWl0LCAwKTtcbiAgY29uc3QgdG90YWxCYWxhbmNlID0gY2FyZHMucmVkdWNlKChzLCBjKSA9PiBzICsgYy5iYWxhbmNlLCAwKTtcbiAgY29uc3QgdXRpbGl6YXRpb24gPSB0b3RhbEJhbGFuY2UgLyB0b3RhbExpbWl0O1xuICBjb25zdCBjcmVkaXRTY29yZSA9IGNvbXB1dGVDcmVkaXRTY29yZSh1dGlsaXphdGlvbiwgMCwgMCwgY2FyZHMubGVuZ3RoLCBmYWxzZSk7XG4gIGNvbnN0IG1vbnRobHlJbnRlcmVzdEJ1cm4gPSByb3VuZENlbnRzKFxuICAgIGNhcmRzLnJlZHVjZSgocywgYykgPT4gcyArIGNhbGNNb250aGx5SW50ZXJlc3QoYy5iYWxhbmNlLCBjLmFwciksIDApXG4gICk7XG4gIGNvbnN0IG1vbnRobHlUb3RhbFBheW1lbnQgPSByb3VuZENlbnRzKFxuICAgIGNhcmRzLnJlZHVjZShcbiAgICAgIChzLCBjKSA9PiBzICsgY2FsY01pbmltdW1QYXltZW50KGMuYmFsYW5jZSwgY2FsY01vbnRobHlJbnRlcmVzdChjLmJhbGFuY2UsIGMuYXByKSksXG4gICAgICAwXG4gICAgKVxuICApO1xuICBjb25zdCBtaW5Qcm9qID0gcHJvamVjdFBheW9mZihjYXJkcywgJ21pbmltdW0nLCAwKTtcblxuICByZXR1cm4ge1xuICAgIHNjcmVlbjogJ3RpdGxlJyxcbiAgICBtb250aDogMCxcbiAgICBydW5uaW5nOiBmYWxzZSxcbiAgICBzcGVlZDogMSxcbiAgICBzdHJhdGVneTogJ21pbmltdW0nLFxuICAgIGV4dHJhQnVkZ2V0OiAwLFxuICAgIGNhcmRzLFxuICAgIGNyZWRpdFNjb3JlLFxuICAgIHByZXZDcmVkaXRTY29yZTogY3JlZGl0U2NvcmUsXG4gICAgdXRpbGl6YXRpb24sXG4gICAgdG90YWxMaW1pdCxcbiAgICB0b3RhbEluaXRpYWxEZWJ0OiB0b3RhbEJhbGFuY2UsXG4gICAgdG90YWxCYWxhbmNlLFxuICAgIHRvdGFsSW50ZXJlc3RQYWlkOiAwLFxuICAgIHRvdGFsUHJpbmNpcGFsUGFpZDogMCxcbiAgICBtb250aGx5SW50ZXJlc3RCdXJuLFxuICAgIG1vbnRobHlUb3RhbFBheW1lbnQsXG4gICAgb25UaW1lU3RyZWFrOiAwLFxuICAgIGhpc3Rvcnk6IFtcbiAgICAgIHtcbiAgICAgICAgbW9udGg6IDAsXG4gICAgICAgIHRvdGFsQmFsYW5jZSxcbiAgICAgICAgY3VtdWxhdGl2ZUludGVyZXN0OiAwLFxuICAgICAgICBjcmVkaXRTY29yZSxcbiAgICAgICAgdXRpbGl6YXRpb24sXG4gICAgICB9LFxuICAgIF0sXG4gICAgcHJvamVjdGlvbjogbWluUHJvaixcbiAgICBhY3RpdmVIaWtlOiBudWxsLFxuICAgIGhpa2VzVHJpZ2dlcmVkOiAwLFxuICAgIG1pbkJhc2VsaW5lSW50ZXJlc3Q6IE1hdGgubWF4KDQ4MDAsIG1pblByb2oucHJvamVjdGVkRXh0cmFJbnRlcmVzdCksXG4gICAgc2NvcmU6IGNyZWRpdFNjb3JlLFxuICAgIGxpdmVzOiAzLFxuICAgIGFkdmlzb3JHcmFkZTogJ0InLFxuICAgIGxhc3RFdmVudE1lc3NhZ2U6XG4gICAgICAnUGF5aW5nIG9ubHkgdGhlIDIlIG1pbmltdW0gb24gYSAyNC45OSUgQVBSIGNhcmQgYmFyZWx5IGNvdmVycyBtb250aGx5IGludGVyZXN0XHUyMDE0d2F0Y2ggaG93IHRoZSBkZWJ0IHN0YWxscyB3aGlsZSBpbnRlcmVzdCBidXJucyEnLFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmVmcmVzaE1vbnRobHlFc3RpbWF0ZXMoc3RhdGU6IFNpbVN0YXRlKTogdm9pZCB7XG4gIGxldCBidXJuID0gMDtcbiAgbGV0IG1pblN1bSA9IDA7XG4gIGxldCByb2xsb3ZlciA9IHN0YXRlLnN0cmF0ZWd5ID09PSAnbWluaW11bScgPyAwIDogc3RhdGUuZXh0cmFCdWRnZXQ7XG5cbiAgZm9yIChjb25zdCBjIG9mIHN0YXRlLmNhcmRzKSB7XG4gICAgaWYgKGMuYmFsYW5jZSA+IDAuMDA1KSB7XG4gICAgICBjb25zdCBpbnRlcmVzdCA9IGNhbGNNb250aGx5SW50ZXJlc3QoYy5iYWxhbmNlLCBjLmFwcik7XG4gICAgICBidXJuICs9IGludGVyZXN0O1xuICAgICAgbWluU3VtICs9IGNhbGNNaW5pbXVtUGF5bWVudChjLmJhbGFuY2UsIGludGVyZXN0KTtcbiAgICB9IGVsc2UgaWYgKHN0YXRlLnN0cmF0ZWd5ID09PSAnc25vd2JhbGwnIHx8IHN0YXRlLnN0cmF0ZWd5ID09PSAnYXZhbGFuY2hlJykge1xuICAgICAgcm9sbG92ZXIgKz0gTWF0aC5tYXgoMjUsIHJvdW5kQ2VudHMoYy5pbml0aWFsQmFsYW5jZSAqIDAuMDIpKTtcbiAgICB9XG4gIH1cblxuICBjb25zdCB0b3RhbER1ZSA9IHJvdW5kQ2VudHMoc3RhdGUudG90YWxCYWxhbmNlICsgYnVybik7XG4gIHN0YXRlLm1vbnRobHlJbnRlcmVzdEJ1cm4gPSByb3VuZENlbnRzKGJ1cm4pO1xuICBzdGF0ZS5tb250aGx5VG90YWxQYXltZW50ID0gTWF0aC5taW4odG90YWxEdWUsIHJvdW5kQ2VudHMobWluU3VtICsgcm9sbG92ZXIpKTtcbiAgc3RhdGUucHJvamVjdGlvbiA9IHByb2plY3RQYXlvZmYoc3RhdGUuY2FyZHMsIHN0YXRlLnN0cmF0ZWd5LCBzdGF0ZS5leHRyYUJ1ZGdldCk7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU3RlcFJlc3VsdCB7XG4gIHBhaWRPZmZDYXJkczogQ3JlZGl0Q2FyZFtdO1xuICBoaWtlVHJpZ2dlcmVkOiBBcHJIaWtlRXZlbnQgfCBudWxsO1xuICB2aWN0b3J5OiBib29sZWFuO1xufVxuXG5jb25zdCBISUtFX1NDSEVEVUxFID0gW1xuICB7IG1vbnRoOiA0LCBkZWx0YTogNC41IH0sXG4gIHsgbW9udGg6IDEwLCBkZWx0YTogMy41IH0sXG4gIHsgbW9udGg6IDE4LCBkZWx0YTogNC4wIH0sXG5dO1xuXG5leHBvcnQgZnVuY3Rpb24gdHJpZ2dlckFwckhpa2Uoc3RhdGU6IFNpbVN0YXRlLCBkZWx0YUFwciA9IDQuNSk6IEFwckhpa2VFdmVudCB8IG51bGwge1xuICBjb25zdCBhY3RpdmUgPSBzdGF0ZS5jYXJkcy5maWx0ZXIoKGMpID0+IGMuYmFsYW5jZSA+IDAuMDA1KTtcbiAgaWYgKGFjdGl2ZS5sZW5ndGggPT09IDApIHJldHVybiBudWxsO1xuXG4gIC8vIFByZWZlciBhIGNhcmQgbm90IHlldCBoaWtlZCB3aXRoIHN1YnN0YW50aWFsIGJhbGFuY2VcbiAgY29uc3QgY2FuZGlkYXRlcyA9IGFjdGl2ZS5maWx0ZXIoKGMpID0+ICFjLmhpa2VkKTtcbiAgY29uc3QgcG9vbCA9IGNhbmRpZGF0ZXMubGVuZ3RoID4gMCA/IGNhbmRpZGF0ZXMgOiBhY3RpdmU7XG4gIHBvb2wuc29ydCgoYSwgYikgPT4gYi5iYWxhbmNlIC0gYS5iYWxhbmNlKTtcbiAgY29uc3QgdGFyZ2V0ID0gcG9vbFswXTtcblxuICBjb25zdCBvbGRBcHIgPSB0YXJnZXQuYXByO1xuICBjb25zdCBuZXdBcHIgPSByb3VuZENlbnRzKE1hdGgubWluKDM1Ljk5LCBvbGRBcHIgKyBkZWx0YUFwcikpO1xuICB0YXJnZXQuYXByID0gbmV3QXByO1xuICB0YXJnZXQuaGlrZWQgPSB0cnVlO1xuXG4gIGNvbnN0IGV4dHJhTW9udGhseUludGVyZXN0ID0gcm91bmRDZW50cyhcbiAgICBjYWxjTW9udGhseUludGVyZXN0KHRhcmdldC5iYWxhbmNlLCBuZXdBcHIpIC0gY2FsY01vbnRobHlJbnRlcmVzdCh0YXJnZXQuYmFsYW5jZSwgb2xkQXByKVxuICApO1xuXG4gIGNvbnN0IGV2ZW50OiBBcHJIaWtlRXZlbnQgPSB7XG4gICAgbW9udGg6IHN0YXRlLm1vbnRoLFxuICAgIGNhcmRJZDogdGFyZ2V0LmlkLFxuICAgIGNhcmROYW1lOiB0YXJnZXQubmFtZSxcbiAgICBvbGRBcHIsXG4gICAgbmV3QXByLFxuICAgIGRlbHRhQXByOiByb3VuZENlbnRzKG5ld0FwciAtIG9sZEFwciksXG4gICAgZXh0cmFNb250aGx5SW50ZXJlc3QsXG4gICAgYWN0aXZlOiB0cnVlLFxuICB9O1xuXG4gIHN0YXRlLmFjdGl2ZUhpa2UgPSBldmVudDtcbiAgc3RhdGUuaGlrZXNUcmlnZ2VyZWQrKztcbiAgc3RhdGUucnVubmluZyA9IGZhbHNlOyAvLyBQYXVzZSBicmllZmx5IHNvIHBsYXllciBjYW4gcmVhY3Qgc3RyYXRlZ2ljYWxseVxuICByZWZyZXNoTW9udGhseUVzdGltYXRlcyhzdGF0ZSk7XG4gIHN0YXRlLmxhc3RFdmVudE1lc3NhZ2UgPSBgQUxFUlQ6ICR7dGFyZ2V0Lm5hbWV9IEFQUiBqdW1wZWQgJHtvbGRBcHIudG9GaXhlZCgyKX0lIFx1MjE5MiAke25ld0Fwci50b0ZpeGVkKDIpfSUgKCskJHtleHRyYU1vbnRobHlJbnRlcmVzdC50b0ZpeGVkKDIpfS9tbyBpbnRlcmVzdCkhIEFkYXB0IHlvdXIgc3RyYXRlZ3khYDtcbiAgcmV0dXJuIGV2ZW50O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc3RlcFNpbXVsYXRpb25Nb250aChzdGF0ZTogU2ltU3RhdGUsIHBheUZ1bGxOb3cgPSBmYWxzZSk6IFN0ZXBSZXN1bHQge1xuICBpZiAoc3RhdGUudG90YWxCYWxhbmNlIDw9IDAuMDA1KSB7XG4gICAgcmV0dXJuIHsgcGFpZE9mZkNhcmRzOiBbXSwgaGlrZVRyaWdnZXJlZDogbnVsbCwgdmljdG9yeTogZmFsc2UgfTtcbiAgfVxuXG4gIHN0YXRlLm1vbnRoKys7XG4gIGNvbnN0IHByZXZUb3RhbEJhbGFuY2UgPSBzdGF0ZS50b3RhbEJhbGFuY2U7XG4gIGNvbnN0IHBhaWRPZmZDYXJkczogQ3JlZGl0Q2FyZFtdID0gW107XG5cbiAgLy8gMS4gQWNjcnVlIG1vbnRobHkgaW50ZXJlc3RcbiAgY29uc3QgaW50ZXJlc3RzID0gc3RhdGUuY2FyZHMubWFwKChjKSA9PiBjYWxjTW9udGhseUludGVyZXN0KGMuYmFsYW5jZSwgYy5hcHIpKTtcblxuICAvLyAyLiBDb21wdXRlIHBheW1lbnRzXG4gIGNvbnN0IHBheW1lbnRzID0gc3RhdGUuY2FyZHMubWFwKChjLCBpZHgpID0+IHtcbiAgICBpZiAoYy5iYWxhbmNlIDw9IDAuMDA1KSByZXR1cm4gMDtcbiAgICBpZiAocGF5RnVsbE5vdykgcmV0dXJuIHJvdW5kQ2VudHMoYy5iYWxhbmNlICsgaW50ZXJlc3RzW2lkeF0pO1xuICAgIHJldHVybiBjYWxjTWluaW11bVBheW1lbnQoYy5iYWxhbmNlLCBpbnRlcmVzdHNbaWR4XSk7XG4gIH0pO1xuXG4gIC8vIDMuIEFsbG9jYXRlIGV4dHJhIGJ1ZGdldCArIHJvbGxlZC1vdmVyIG1pbmltdW1zXG4gIGlmICghcGF5RnVsbE5vdyAmJiBzdGF0ZS5zdHJhdGVneSAhPT0gJ21pbmltdW0nKSB7XG4gICAgbGV0IHBvb2wgPSBzdGF0ZS5leHRyYUJ1ZGdldDtcbiAgICBpZiAoc3RhdGUuc3RyYXRlZ3kgPT09ICdzbm93YmFsbCcgfHwgc3RhdGUuc3RyYXRlZ3kgPT09ICdhdmFsYW5jaGUnKSB7XG4gICAgICBmb3IgKGNvbnN0IGMgb2Ygc3RhdGUuY2FyZHMpIHtcbiAgICAgICAgaWYgKGMuYmFsYW5jZSA8PSAwLjAwNSkge1xuICAgICAgICAgIHBvb2wgKz0gTWF0aC5tYXgoMjUsIHJvdW5kQ2VudHMoYy5pbml0aWFsQmFsYW5jZSAqIDAuMDIpKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIGNvbnN0IG9yZGVyID0gc3RhdGUuY2FyZHNcbiAgICAgIC5tYXAoKGMsIGlkeCkgPT4gKHsgYywgaWR4IH0pKVxuICAgICAgLmZpbHRlcigoeCkgPT4geC5jLmJhbGFuY2UgPiAwLjAwNSlcbiAgICAgIC5zb3J0KChhLCBiKSA9PlxuICAgICAgICBzdGF0ZS5zdHJhdGVneSA9PT0gJ3Nub3diYWxsJ1xuICAgICAgICAgID8gYS5jLmJhbGFuY2UgLSBiLmMuYmFsYW5jZSB8fCBiLmMuYXByIC0gYS5jLmFwclxuICAgICAgICAgIDogYi5jLmFwciAtIGEuYy5hcHIgfHwgYS5jLmJhbGFuY2UgLSBiLmMuYmFsYW5jZVxuICAgICAgKTtcblxuICAgIGZvciAoY29uc3QgeyBjLCBpZHggfSBvZiBvcmRlcikge1xuICAgICAgaWYgKHBvb2wgPD0gMC4wMDUpIGJyZWFrO1xuICAgICAgY29uc3QgbWF4RXh0cmEgPSBNYXRoLm1heCgwLCByb3VuZENlbnRzKGMuYmFsYW5jZSArIGludGVyZXN0c1tpZHhdIC0gcGF5bWVudHNbaWR4XSkpO1xuICAgICAgY29uc3QgYXBwbGllZCA9IE1hdGgubWluKHBvb2wsIG1heEV4dHJhKTtcbiAgICAgIHBheW1lbnRzW2lkeF0gPSByb3VuZENlbnRzKHBheW1lbnRzW2lkeF0gKyBhcHBsaWVkKTtcbiAgICAgIHBvb2wgPSByb3VuZENlbnRzKHBvb2wgLSBhcHBsaWVkKTtcbiAgICB9XG4gIH1cblxuICAvLyA0LiBBcHBseSBpbnRlcmVzdCBhbmQgcGF5bWVudHMgdG8gZWFjaCBjYXJkXG4gIGxldCBtb250aEludGVyZXN0U3VtID0gMDtcbiAgbGV0IG1vbnRoUGF5bWVudFN1bSA9IDA7XG5cbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGF0ZS5jYXJkcy5sZW5ndGg7IGkrKykge1xuICAgIGNvbnN0IGMgPSBzdGF0ZS5jYXJkc1tpXTtcbiAgICBpZiAoYy5iYWxhbmNlIDw9IDAuMDA1KSB7XG4gICAgICBjLmxhc3RJbnRlcmVzdCA9IDA7XG4gICAgICBjLmxhc3RQYXltZW50ID0gMDtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cblxuICAgIGNvbnN0IGludGVyZXN0ID0gaW50ZXJlc3RzW2ldO1xuICAgIGNvbnN0IHBheW1lbnQgPSBwYXltZW50c1tpXTtcbiAgICBjb25zdCBwcmluY2lwYWxEZWx0YSA9IHJvdW5kQ2VudHMocGF5bWVudCAtIGludGVyZXN0KTtcblxuICAgIGMubGFzdEludGVyZXN0ID0gaW50ZXJlc3Q7XG4gICAgYy5sYXN0UGF5bWVudCA9IHBheW1lbnQ7XG4gICAgYy50b3RhbEludGVyZXN0UGFpZCA9IHJvdW5kQ2VudHMoYy50b3RhbEludGVyZXN0UGFpZCArIGludGVyZXN0KTtcbiAgICBpZiAocHJpbmNpcGFsRGVsdGEgPiAwKSB7XG4gICAgICBjLnRvdGFsUHJpbmNpcGFsUGFpZCA9IHJvdW5kQ2VudHMoYy50b3RhbFByaW5jaXBhbFBhaWQgKyBNYXRoLm1pbihjLmJhbGFuY2UsIHByaW5jaXBhbERlbHRhKSk7XG4gICAgfVxuXG4gICAgY29uc3QgbmV4dEJhbCA9IHJvdW5kQ2VudHMoYy5iYWxhbmNlICsgaW50ZXJlc3QgLSBwYXltZW50KTtcbiAgICBjLmJhbGFuY2UgPSBuZXh0QmFsIDwgMC4wMSA/IDAgOiBuZXh0QmFsO1xuXG4gICAgbW9udGhJbnRlcmVzdFN1bSArPSBpbnRlcmVzdDtcbiAgICBtb250aFBheW1lbnRTdW0gKz0gcGF5bWVudDtcblxuICAgIGlmIChjLmJhbGFuY2UgPT09IDAgJiYgYy5wYWlkT2ZmTW9udGggPT09IG51bGwpIHtcbiAgICAgIGMucGFpZE9mZk1vbnRoID0gc3RhdGUubW9udGg7XG4gICAgICBjLmhpa2VkID0gZmFsc2U7XG4gICAgICBwYWlkT2ZmQ2FyZHMucHVzaChjKTtcbiAgICB9XG4gIH1cblxuICBzdGF0ZS50b3RhbEJhbGFuY2UgPSByb3VuZENlbnRzKHN0YXRlLmNhcmRzLnJlZHVjZSgocywgYykgPT4gcyArIGMuYmFsYW5jZSwgMCkpO1xuICBzdGF0ZS50b3RhbEludGVyZXN0UGFpZCA9IHJvdW5kQ2VudHMoc3RhdGUudG90YWxJbnRlcmVzdFBhaWQgKyBtb250aEludGVyZXN0U3VtKTtcbiAgc3RhdGUudG90YWxQcmluY2lwYWxQYWlkID0gcm91bmRDZW50cyhcbiAgICBNYXRoLm1heCgwLCBzdGF0ZS50b3RhbEluaXRpYWxEZWJ0IC0gc3RhdGUudG90YWxCYWxhbmNlKVxuICApO1xuICBzdGF0ZS51dGlsaXphdGlvbiA9IHN0YXRlLnRvdGFsQmFsYW5jZSAvIHN0YXRlLnRvdGFsTGltaXQ7XG4gIHN0YXRlLm9uVGltZVN0cmVhaysrO1xuXG4gIGNvbnN0IGNhcmRzUGFpZCA9IHN0YXRlLmNhcmRzLmZpbHRlcigoYykgPT4gYy5iYWxhbmNlIDw9IDAuMDA1KS5sZW5ndGg7XG4gIGNvbnN0IGJhbGFuY2VHcm93aW5nID0gc3RhdGUudG90YWxCYWxhbmNlID49IHByZXZUb3RhbEJhbGFuY2UgLSAwLjUgJiYgc3RhdGUudG90YWxCYWxhbmNlID4gMDtcblxuICBzdGF0ZS5wcmV2Q3JlZGl0U2NvcmUgPSBzdGF0ZS5jcmVkaXRTY29yZTtcbiAgc3RhdGUuY3JlZGl0U2NvcmUgPSBjb21wdXRlQ3JlZGl0U2NvcmUoXG4gICAgc3RhdGUudXRpbGl6YXRpb24sXG4gICAgc3RhdGUub25UaW1lU3RyZWFrLFxuICAgIGNhcmRzUGFpZCxcbiAgICBzdGF0ZS5jYXJkcy5sZW5ndGgsXG4gICAgYmFsYW5jZUdyb3dpbmdcbiAgKTtcblxuICAvLyBHYW1lIHNjb3JlIHJlZmxlY3RzIGNyZWRpdCBoZWFsdGggKyBpbnRlcmVzdCBlZmZpY2llbmN5XG4gIHN0YXRlLnNjb3JlID0gc3RhdGUuY3JlZGl0U2NvcmU7XG5cbiAgc3RhdGUuaGlzdG9yeS5wdXNoKHtcbiAgICBtb250aDogc3RhdGUubW9udGgsXG4gICAgdG90YWxCYWxhbmNlOiBzdGF0ZS50b3RhbEJhbGFuY2UsXG4gICAgY3VtdWxhdGl2ZUludGVyZXN0OiBzdGF0ZS50b3RhbEludGVyZXN0UGFpZCxcbiAgICBjcmVkaXRTY29yZTogc3RhdGUuY3JlZGl0U2NvcmUsXG4gICAgdXRpbGl6YXRpb246IHN0YXRlLnV0aWxpemF0aW9uLFxuICB9KTtcbiAgaWYgKHN0YXRlLmhpc3RvcnkubGVuZ3RoID4gNzIpIHtcbiAgICBzdGF0ZS5oaXN0b3J5LnNoaWZ0KCk7XG4gIH1cblxuICAvLyBVcGRhdGUgYWR2aXNvciBndWlkYW5jZSBtZXNzYWdlXG4gIGlmIChzdGF0ZS50b3RhbEJhbGFuY2UgPD0gMC4wMDUpIHtcbiAgICBzdGF0ZS5ydW5uaW5nID0gZmFsc2U7XG4gICAgc3RhdGUuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICBzdGF0ZS5hY3RpdmVIaWtlID0gbnVsbDtcbiAgICBzdGF0ZS5hZHZpc29yR3JhZGUgPSBjb21wdXRlQWR2aXNvckdyYWRlKHN0YXRlKTtcbiAgICBzdGF0ZS5sYXN0RXZlbnRNZXNzYWdlID0gYERFQlQgRlJFRSBpbiAke3N0YXRlLm1vbnRofSBtb250aHMhIENyZWRpdCBTY29yZSByZWFjaGVkICR7c3RhdGUuY3JlZGl0U2NvcmV9IWA7XG4gICAgcmVmcmVzaE1vbnRobHlFc3RpbWF0ZXMoc3RhdGUpO1xuICAgIHJldHVybiB7IHBhaWRPZmZDYXJkcywgaGlrZVRyaWdnZXJlZDogbnVsbCwgdmljdG9yeTogdHJ1ZSB9O1xuICB9XG5cbiAgaWYgKHBhaWRPZmZDYXJkcy5sZW5ndGggPiAwKSB7XG4gICAgc3RhdGUubGFzdEV2ZW50TWVzc2FnZSA9IGAke3BhaWRPZmZDYXJkcy5tYXAoKGMpID0+IGMubmFtZSkuam9pbignICYgJyl9IFBBSUQgT0ZGISBNaW5pbXVtIHBheW1lbnQgbm93IHJvbGxzIG92ZXIgaW50byB5b3VyIG5leHQgdGFyZ2V0LmA7XG4gIH0gZWxzZSBpZiAoc3RhdGUuc3RyYXRlZ3kgPT09ICdtaW5pbXVtJykge1xuICAgIHN0YXRlLmxhc3RFdmVudE1lc3NhZ2UgPSBgTW9udGggJHtzdGF0ZS5tb250aH06ICQke21vbnRoSW50ZXJlc3RTdW0udG9GaXhlZCgyKX0gYnVybmVkIGluIEFQUiBpbnRlcmVzdCB2cy4gJCR7TWF0aC5tYXgoMCwgbW9udGhQYXltZW50U3VtIC0gbW9udGhJbnRlcmVzdFN1bSkudG9GaXhlZCgyKX0gdG93YXJkIHByaW5jaXBhbC4gU3dpdGNoIHN0cmF0ZWdpZXMgdG8gZXNjYXBlIHRoZSB0cmFwIWA7XG4gIH0gZWxzZSBpZiAoc3RhdGUuc3RyYXRlZ3kgPT09ICdhdmFsYW5jaGUnKSB7XG4gICAgc3RhdGUubGFzdEV2ZW50TWVzc2FnZSA9IGBBdmFsYW5jaGUgYWN0aXZlOiB0YXJnZXRpbmcgaGlnaGVzdCBBUFIgZmlyc3QgdG8gbWluaW1pemUgbGlmZXRpbWUgaW50ZXJlc3QgYnVybi5gO1xuICB9IGVsc2UgaWYgKHN0YXRlLnN0cmF0ZWd5ID09PSAnc25vd2JhbGwnKSB7XG4gICAgc3RhdGUubGFzdEV2ZW50TWVzc2FnZSA9IGBTbm93YmFsbCBhY3RpdmU6IGtub2NraW5nIG91dCBzbWFsbGVzdCBiYWxhbmNlIGZpcnN0IGZvciByYXBpZCBtb21lbnR1bSAmIHJvbGxvdmVyIGNhc2guYDtcbiAgfSBlbHNlIHtcbiAgICBzdGF0ZS5sYXN0RXZlbnRNZXNzYWdlID0gYFR1cmJvIHBheW9mZiBhY3RpdmU6ICQke3N0YXRlLmV4dHJhQnVkZ2V0fS9tbyBleHRyYSBjYXNoIGFjY2VsZXJhdGluZyBwcmluY2lwYWwgcmVkdWN0aW9uIWA7XG4gIH1cblxuICAvLyBDaGVjayBmb3Igc2NoZWR1bGVkIHVuZXhwZWN0ZWQgQVBSIHJhdGUgaGlrZVxuICBsZXQgaGlrZVRyaWdnZXJlZDogQXBySGlrZUV2ZW50IHwgbnVsbCA9IG51bGw7XG4gIGNvbnN0IHNjaGVkdWxlZCA9IEhJS0VfU0NIRURVTEUuZmluZCgoaCkgPT4gaC5tb250aCA9PT0gc3RhdGUubW9udGgpO1xuICBpZiAoc2NoZWR1bGVkICYmICFwYXlGdWxsTm93KSB7XG4gICAgaGlrZVRyaWdnZXJlZCA9IHRyaWdnZXJBcHJIaWtlKHN0YXRlLCBzY2hlZHVsZWQuZGVsdGEpO1xuICB9XG5cbiAgcmVmcmVzaE1vbnRobHlFc3RpbWF0ZXMoc3RhdGUpO1xuICByZXR1cm4geyBwYWlkT2ZmQ2FyZHMsIGhpa2VUcmlnZ2VyZWQsIHZpY3Rvcnk6IGZhbHNlIH07XG59XG5cbmZ1bmN0aW9uIGNvbXB1dGVBZHZpc29yR3JhZGUoc3RhdGU6IFNpbVN0YXRlKTogc3RyaW5nIHtcbiAgY29uc3QgaW50ZXJlc3RSYXRpbyA9IHN0YXRlLnRvdGFsSW50ZXJlc3RQYWlkIC8gTWF0aC5tYXgoMSwgc3RhdGUudG90YWxJbml0aWFsRGVidCk7XG4gIGlmIChpbnRlcmVzdFJhdGlvIDw9IDAuMTIgJiYgc3RhdGUuY3JlZGl0U2NvcmUgPj0gNzcwKSByZXR1cm4gJ1MnO1xuICBpZiAoaW50ZXJlc3RSYXRpbyA8PSAwLjIyICYmIHN0YXRlLmNyZWRpdFNjb3JlID49IDc0MCkgcmV0dXJuICdBJztcbiAgaWYgKGludGVyZXN0UmF0aW8gPD0gMC40KSByZXR1cm4gJ0InO1xuICByZXR1cm4gJ0MnO1xufVxuIiwgImltcG9ydCB7IGdldFByaW9yaXR5Q2FyZElkLCBnZXRTY29yZVRpZXIsIGNhbGNNb250aGx5SW50ZXJlc3QgfSBmcm9tICcuL3NpbXVsYXRpb24nO1xuaW1wb3J0IHR5cGUgeyBDcmVkaXRDYXJkLCBTaW1TdGF0ZSwgU3RyYXRlZ3lJZCB9IGZyb20gJy4vdHlwZXMnO1xuXG5mdW5jdGlvbiBmbXRDdXJyZW5jeShuOiBudW1iZXIsIGNlbnRzID0gZmFsc2UpOiBzdHJpbmcge1xuICByZXR1cm4gbi50b0xvY2FsZVN0cmluZygnZW4tVVMnLCB7XG4gICAgc3R5bGU6ICdjdXJyZW5jeScsXG4gICAgY3VycmVuY3k6ICdVU0QnLFxuICAgIG1pbmltdW1GcmFjdGlvbkRpZ2l0czogY2VudHMgPyAyIDogMCxcbiAgICBtYXhpbXVtRnJhY3Rpb25EaWdpdHM6IGNlbnRzID8gMiA6IDAsXG4gIH0pO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFVJQWN0aW9ucyB7XG4gIG9uU3RhcnQ6ICgpID0+IHZvaWQ7XG4gIG9uVG9nZ2xlUGxheTogKCkgPT4gdm9pZDtcbiAgb25TdGVwTW9udGg6ICgpID0+IHZvaWQ7XG4gIG9uQ3ljbGVTcGVlZDogKCkgPT4gdm9pZDtcbiAgb25SZXNldDogKCkgPT4gdm9pZDtcbiAgb25Ub2dnbGVNdXRlOiAoKSA9PiB2b2lkO1xuICBvblNlbGVjdFN0cmF0ZWd5OiAoc3RyYXRlZ3k6IFN0cmF0ZWd5SWQpID0+IHZvaWQ7XG4gIG9uRXh0cmFCdWRnZXRDaGFuZ2U6IChhbW91bnQ6IG51bWJlcikgPT4gdm9pZDtcbiAgb25QYXlGdWxsOiAoKSA9PiB2b2lkO1xuICBvbkhpa2VBdmFsYW5jaGU6ICgpID0+IHZvaWQ7XG4gIG9uSGlrZUJvb3N0OiAoKSA9PiB2b2lkO1xuICBvbkhpa2VEaXNtaXNzOiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgRGFzaGJvYXJkVUkge1xuICBwcml2YXRlIG1vbnRoVmFsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5QbGF5OiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5TdGVwOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5TcGVlZDogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuUmVzZXQ6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0bk11dGU6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGhpa2VCYW5uZXI6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGhpa2VUZXh0OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzY29yZUFyYzogU1ZHUGF0aEVsZW1lbnQ7XG4gIHByaXZhdGUgc2NvcmVEb3Q6IFNWR0NpcmNsZUVsZW1lbnQ7XG4gIHByaXZhdGUgc2NvcmVOdW06IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHNjb3JlVGllcjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc2NvcmVEZWx0YTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmljb1N0cmVhazogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmljb1BhaWQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGZpY29EZWJ0OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB1dGlsU3RhdHVzUGlsbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgdXRpbFBjdDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgdXRpbFN1YjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgdXRpbEJhckZpbGw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG1vbnRobHlCdXJuUGlsbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3RhdFByaW5jaXBhbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3RhdEludGVyZXN0OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByYXRpb1ByaW5jaXBhbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmF0aW9JbnRlcmVzdDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3BhcmtsaW5lU3ZnOiBTVkdTVkdFbGVtZW50O1xuICBwcml2YXRlIHByb2pFdGE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGNhcmRzR3JpZDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgdG90YWxQYXltZW50UGlsbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3RyYXRlZ3lCdG5zOiBOb2RlTGlzdE9mPEhUTUxCdXR0b25FbGVtZW50PjtcbiAgcHJpdmF0ZSBleHRyYVNsaWRlcjogSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSBleHRyYVZhbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuUGF5RnVsbDogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYWR2aXNvclRpcDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgdGl0bGVPdmVybGF5OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjZXJ0T3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY2VydEdyYWRlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjZXJ0U3ViOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjZXJ0TW9udGhzOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjZXJ0U2NvcmU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGNlcnRJbnRlcmVzdDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY2VydFNhdmVkOiBIVE1MRWxlbWVudDtcblxuICBwcml2YXRlIGNhcmRFbHMgPSBuZXcgTWFwPHN0cmluZywgSFRNTEVsZW1lbnQ+KCk7XG5cbiAgY29uc3RydWN0b3IoYWN0aW9uczogVUlBY3Rpb25zKSB7XG4gICAgdGhpcy5tb250aFZhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtb250aC12YWwnKSE7XG4gICAgdGhpcy5idG5QbGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wbGF5JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5idG5TdGVwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGVwJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5idG5TcGVlZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3BlZWQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLmJ0blJlc2V0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXNldCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuYnRuTXV0ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuaGlrZUJhbm5lciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdoaWtlLWJhbm5lcicpITtcbiAgICB0aGlzLmhpa2VUZXh0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2hpa2UtdGV4dCcpITtcbiAgICB0aGlzLnNjb3JlQXJjID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Njb3JlLWFyYycpIGFzIHVua25vd24gYXMgU1ZHUGF0aEVsZW1lbnQ7XG4gICAgdGhpcy5zY29yZURvdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzY29yZS1kb3QnKSBhcyB1bmtub3duIGFzIFNWR0NpcmNsZUVsZW1lbnQ7XG4gICAgdGhpcy5zY29yZU51bSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzY29yZS1udW0nKSE7XG4gICAgdGhpcy5zY29yZVRpZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2NvcmUtdGllcicpITtcbiAgICB0aGlzLnNjb3JlRGVsdGEgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2NvcmUtZGVsdGEnKSE7XG4gICAgdGhpcy5maWNvU3RyZWFrID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZpY28tc3RyZWFrJykhO1xuICAgIHRoaXMuZmljb1BhaWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmljby1wYWlkJykhO1xuICAgIHRoaXMuZmljb0RlYnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmljby1kZWJ0JykhO1xuICAgIHRoaXMudXRpbFN0YXR1c1BpbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndXRpbC1zdGF0dXMtcGlsbCcpITtcbiAgICB0aGlzLnV0aWxQY3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndXRpbC1wY3QnKSE7XG4gICAgdGhpcy51dGlsU3ViID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3V0aWwtc3ViJykhO1xuICAgIHRoaXMudXRpbEJhckZpbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndXRpbC1iYXItZmlsbCcpITtcbiAgICB0aGlzLm1vbnRobHlCdXJuUGlsbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtb250aGx5LWJ1cm4tcGlsbCcpITtcbiAgICB0aGlzLnN0YXRQcmluY2lwYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RhdC1wcmluY2lwYWwnKSE7XG4gICAgdGhpcy5zdGF0SW50ZXJlc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RhdC1pbnRlcmVzdCcpITtcbiAgICB0aGlzLnJhdGlvUHJpbmNpcGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JhdGlvLXByaW5jaXBhbCcpITtcbiAgICB0aGlzLnJhdGlvSW50ZXJlc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmF0aW8taW50ZXJlc3QnKSE7XG4gICAgdGhpcy5zcGFya2xpbmVTdmcgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3BhcmtsaW5lLXN2ZycpIGFzIHVua25vd24gYXMgU1ZHU1ZHRWxlbWVudDtcbiAgICB0aGlzLnByb2pFdGEgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncHJvai1ldGEnKSE7XG4gICAgdGhpcy5jYXJkc0dyaWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2FyZHMtZ3JpZCcpITtcbiAgICB0aGlzLnRvdGFsUGF5bWVudFBpbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndG90YWwtcGF5bWVudC1waWxsJykhO1xuICAgIHRoaXMuc3RyYXRlZ3lCdG5zID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJyNzdHJhdGVneS1idXR0b25zIC5zdHJhdC1idG4nKTtcbiAgICB0aGlzLmV4dHJhU2xpZGVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2V4dHJhLXNsaWRlcicpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgdGhpcy5leHRyYVZhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdleHRyYS12YWwnKSE7XG4gICAgdGhpcy5idG5QYXlGdWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wYXktZnVsbCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuYWR2aXNvclRpcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhZHZpc29yLXRpcCcpITtcbiAgICB0aGlzLnRpdGxlT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1vdmVybGF5JykhO1xuICAgIHRoaXMuY2VydE92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2VydC1vdmVybGF5JykhO1xuICAgIHRoaXMuY2VydEdyYWRlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NlcnQtZ3JhZGUnKSE7XG4gICAgdGhpcy5jZXJ0U3ViID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NlcnQtc3ViJykhO1xuICAgIHRoaXMuY2VydE1vbnRocyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjZXJ0LW1vbnRocycpITtcbiAgICB0aGlzLmNlcnRTY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjZXJ0LXNjb3JlJykhO1xuICAgIHRoaXMuY2VydEludGVyZXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NlcnQtaW50ZXJlc3QnKSE7XG4gICAgdGhpcy5jZXJ0U2F2ZWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2VydC1zYXZlZCcpITtcblxuICAgIC8vIFdpcmUgaW50ZXJhY3Rpb25zXG4gICAgY29uc3QgYnRuU3RhcnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0JykhO1xuICAgIGJ0blN0YXJ0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gYWN0aW9ucy5vblN0YXJ0KCkpO1xuICAgIHRoaXMudGl0bGVPdmVybGF5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHtcbiAgICAgIGlmIChlLnRhcmdldCA9PT0gdGhpcy50aXRsZU92ZXJsYXkpIGFjdGlvbnMub25TdGFydCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5QbGF5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gYWN0aW9ucy5vblRvZ2dsZVBsYXkoKSk7XG4gICAgdGhpcy5idG5TdGVwLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gYWN0aW9ucy5vblN0ZXBNb250aCgpKTtcbiAgICB0aGlzLmJ0blNwZWVkLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gYWN0aW9ucy5vbkN5Y2xlU3BlZWQoKSk7XG4gICAgdGhpcy5idG5SZXNldC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IGFjdGlvbnMub25SZXNldCgpKTtcbiAgICB0aGlzLmJ0bk11dGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBhY3Rpb25zLm9uVG9nZ2xlTXV0ZSgpKTtcblxuICAgIHRoaXMuc3RyYXRlZ3lCdG5zLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICBjb25zdCBzdHJhdCA9IGJ0bi5kYXRhc2V0LnN0cmF0ZWd5IGFzIFN0cmF0ZWd5SWQ7XG4gICAgICAgIGlmIChzdHJhdCkgYWN0aW9ucy5vblNlbGVjdFN0cmF0ZWd5KHN0cmF0KTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgdGhpcy5leHRyYVNsaWRlci5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgIGFjdGlvbnMub25FeHRyYUJ1ZGdldENoYW5nZShOdW1iZXIodGhpcy5leHRyYVNsaWRlci52YWx1ZSkpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5QYXlGdWxsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gYWN0aW9ucy5vblBheUZ1bGwoKSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWhpa2UtYXZhbGFuY2hlJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gYWN0aW9ucy5vbkhpa2VBdmFsYW5jaGUoKSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1oaWtlLWJvb3N0JykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gYWN0aW9ucy5vbkhpa2VCb29zdCgpKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWhpa2UtZGlzbWlzcycpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IGFjdGlvbnMub25IaWtlRGlzbWlzcygpKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNlcnQtcmVzdGFydCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IGFjdGlvbnMub25SZXNldCgpKTtcbiAgfVxuXG4gIHByaXZhdGUgZW5zdXJlQ2FyZEVsZW1lbnRzKGNhcmRzOiBDcmVkaXRDYXJkW10pOiB2b2lkIHtcbiAgICBpZiAodGhpcy5jYXJkRWxzLnNpemUgPT09IGNhcmRzLmxlbmd0aCkgcmV0dXJuO1xuICAgIHRoaXMuY2FyZHNHcmlkLmlubmVySFRNTCA9ICcnO1xuICAgIHRoaXMuY2FyZEVscy5jbGVhcigpO1xuXG4gICAgZm9yIChjb25zdCBjIG9mIGNhcmRzKSB7XG4gICAgICBjb25zdCBlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2FydGljbGUnKTtcbiAgICAgIGVsLmNsYXNzTmFtZSA9ICdjcmVkaXQtY2FyZCc7XG4gICAgICBlbC5zdHlsZS5zZXRQcm9wZXJ0eSgnLS1jYXJkLWFjY2VudCcsIGMuYWNjZW50KTtcbiAgICAgIGVsLmlubmVySFRNTCA9IGBcbiAgICAgICAgPGRpdiBjbGFzcz1cImNhcmQtdG9wXCI+XG4gICAgICAgICAgPGRpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJjYXJkLW5hbWVcIj4ke2MubmFtZX08L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJjYXJkLXRhZ1wiPiR7Yy50YWd9PC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImFwci1iYWRnZVwiIGRhdGEtcm9sZT1cImFwclwiPiR7Yy5hcHIudG9GaXhlZCgyKX0lIEFQUjwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImNhcmQtYmFsYW5jZS1ibG9ja1wiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJjYXJkLWJhbGFuY2Utcm93XCI+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImNhcmQtYmFsYW5jZVwiIGRhdGEtcm9sZT1cImJhbGFuY2VcIj4ke2ZtdEN1cnJlbmN5KGMuYmFsYW5jZSl9PC9zcGFuPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJjYXJkLWxpbWl0XCI+LyAke2ZtdEN1cnJlbmN5KGMubGltaXQpfSBsaW08L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJjYXJkLXN0YXR1cy1waWxsIG5vcm1hbFwiIGRhdGEtcm9sZT1cInN0YXR1c1wiPkFDVElWRTwvc3Bhbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJidXJuLXNlY3Rpb25cIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnVybi1sYWJlbHNcIj5cbiAgICAgICAgICAgIDxzcGFuPlBhaWQgdnMuIEJhbGFuY2U8L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cImJ1cm4tdmFsXCIgZGF0YS1yb2xlPVwiYnVyblwiPkJ1cm46ICQwL21vPC9zcGFuPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJidXJuLXRyYWNrXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnVybi1wYWlkXCIgZGF0YS1yb2xlPVwiYmFyLXBhaWRcIiBzdHlsZT1cIndpZHRoOiAwJVwiPjwvZGl2PlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ1cm4tcmVtXCIgZGF0YS1yb2xlPVwiYmFyLXJlbVwiIHN0eWxlPVwid2lkdGg6IDg4JVwiPjwvZGl2PlxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImJ1cm4tZmlyZVwiIGRhdGEtcm9sZT1cImJhci1maXJlXCIgc3R5bGU9XCJ3aWR0aDogMTIlXCI+PC9kaXY+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiY2FyZC1tZXRyaWNzXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImNtLWl0ZW1cIj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwia1wiPkxhc3QgUGF5bWVudDwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwidiBlbWVyYWxkXCIgZGF0YS1yb2xlPVwibGFzdC1wYXlcIj4kMC4wMDwvc3Bhbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiY20taXRlbVwiPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJrXCI+VG90YWwgSW50ZXJlc3Q8L3NwYW4+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInYgYW1iZXJcIiBkYXRhLXJvbGU9XCJ0b3QtaW50XCI+JDAuMDA8L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgYDtcbiAgICAgIHRoaXMuY2FyZHNHcmlkLmFwcGVuZENoaWxkKGVsKTtcbiAgICAgIHRoaXMuY2FyZEVscy5zZXQoYy5pZCwgZWwpO1xuICAgIH1cbiAgfVxuXG4gIHJlbmRlcihzdGF0ZTogU2ltU3RhdGUsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5lbnN1cmVDYXJkRWxlbWVudHMoc3RhdGUuY2FyZHMpO1xuXG4gICAgLy8gT3ZlcmxheXMgXHUyMDE0IGtlZXAgdW5kZXJseWluZyBkYXNoYm9hcmQgaGlkZGVuIGR1cmluZyBtb2RhbCBvdmVybGF5cyBmb3IgY2xlYW4gaGl0LXRlc3RpbmcgJiB6ZXJvIG92ZXJsYXBcbiAgICBjb25zdCBhcHBTaGVsbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhcHAtc2hlbGwnKTtcbiAgICBpZiAoYXBwU2hlbGwpIHtcbiAgICAgIGFwcFNoZWxsLmNsYXNzTGlzdC50b2dnbGUoJ3NjcmVlbi1oaWRkZW4nLCBzdGF0ZS5zY3JlZW4gIT09ICdwbGF5aW5nJyk7XG4gICAgfVxuICAgIHRoaXMudGl0bGVPdmVybGF5LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHN0YXRlLnNjcmVlbiAhPT0gJ3RpdGxlJyk7XG4gICAgdGhpcy5jZXJ0T3ZlcmxheS5jbGFzc0xpc3QudG9nZ2xlKCd2aXNpYmxlJywgc3RhdGUuc2NyZWVuID09PSAnZ2FtZW92ZXInKTtcblxuICAgIC8vIFRvcGJhclxuICAgIHRoaXMubW9udGhWYWwudGV4dENvbnRlbnQgPSBTdHJpbmcoc3RhdGUubW9udGgpLnBhZFN0YXJ0KDIsICcwJyk7XG4gICAgdGhpcy5idG5QbGF5LmlubmVySFRNTCA9IHN0YXRlLnJ1bm5pbmcgPyAnJiM5NjQ2OyYjOTY0NjsgUGF1c2UnIDogJyYjOTY1NDsgUGxheSc7XG4gICAgdGhpcy5idG5QbGF5LmNsYXNzTGlzdC50b2dnbGUoJ3BhdXNlZC1hY3RpdmUnLCBzdGF0ZS5ydW5uaW5nKTtcbiAgICB0aGlzLmJ0blNwZWVkLnRleHRDb250ZW50ID0gYCR7c3RhdGUuc3BlZWR9eGA7XG4gICAgdGhpcy5idG5NdXRlLmlubmVySFRNTCA9IG11dGVkID8gJyYjMTI4MjYzOycgOiAnJiMxMjgyNjY7JztcblxuICAgIC8vIEFQUiBIaWtlIEJhbm5lclxuICAgIGlmIChzdGF0ZS5hY3RpdmVIaWtlICYmIHN0YXRlLmFjdGl2ZUhpa2UuYWN0aXZlKSB7XG4gICAgICB0aGlzLmhpa2VCYW5uZXIuY2xhc3NMaXN0LmFkZCgndmlzaWJsZScpO1xuICAgICAgdGhpcy5oaWtlVGV4dC5pbm5lckhUTUwgPSBgPHN0cm9uZz4ke3N0YXRlLmFjdGl2ZUhpa2UuY2FyZE5hbWV9PC9zdHJvbmc+IEFQUiBzcGlrZWQgZnJvbSA8c3Ryb25nPiR7c3RhdGUuYWN0aXZlSGlrZS5vbGRBcHIudG9GaXhlZCgyKX0lPC9zdHJvbmc+IHRvIDxzdHJvbmc+JHtzdGF0ZS5hY3RpdmVIaWtlLm5ld0Fwci50b0ZpeGVkKDIpfSU8L3N0cm9uZz4gKCskJHtzdGF0ZS5hY3RpdmVIaWtlLmV4dHJhTW9udGhseUludGVyZXN0LnRvRml4ZWQoMil9L21vIGludGVyZXN0IGJ1cm4pIWA7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuaGlrZUJhbm5lci5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgfVxuXG4gICAgLy8gQ3JlZGl0IFNjb3JlIEdhdWdlICgzMDAuLjg1MClcbiAgICBjb25zdCBwY3QgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCAoc3RhdGUuY3JlZGl0U2NvcmUgLSAzMDApIC8gNTUwKSk7XG4gICAgY29uc3QgYXJjTGVuID0gMjc2LjQ2O1xuICAgIHRoaXMuc2NvcmVBcmMuc2V0QXR0cmlidXRlKCdzdHJva2UtZGFzaG9mZnNldCcsIChhcmNMZW4gKiAoMSAtIHBjdCkpLnRvRml4ZWQoMikpO1xuICAgIGNvbnN0IGFuZ2xlID0gTWF0aC5QSSAqICgxIC0gcGN0KTsgLy8gUEkgKGxlZnQpIHRvIDAgKHJpZ2h0KVxuICAgIGNvbnN0IGRvdFggPSAxMTAgKyBNYXRoLmNvcyhhbmdsZSkgKiA4ODtcbiAgICBjb25zdCBkb3RZID0gMTA0IC0gTWF0aC5zaW4oYW5nbGUpICogODg7XG4gICAgdGhpcy5zY29yZURvdC5zZXRBdHRyaWJ1dGUoJ2N4JywgZG90WC50b0ZpeGVkKDEpKTtcbiAgICB0aGlzLnNjb3JlRG90LnNldEF0dHJpYnV0ZSgnY3knLCBkb3RZLnRvRml4ZWQoMSkpO1xuXG4gICAgY29uc3QgdGllciA9IGdldFNjb3JlVGllcihzdGF0ZS5jcmVkaXRTY29yZSk7XG4gICAgdGhpcy5zY29yZU51bS50ZXh0Q29udGVudCA9IFN0cmluZyhzdGF0ZS5jcmVkaXRTY29yZSk7XG4gICAgdGhpcy5zY29yZU51bS5zdHlsZS5jb2xvciA9IHRpZXIuY29sb3I7XG4gICAgdGhpcy5zY29yZVRpZXIudGV4dENvbnRlbnQgPSB0aWVyLmxhYmVsO1xuICAgIHRoaXMuc2NvcmVUaWVyLnN0eWxlLmNvbG9yID0gdGllci5jb2xvcjtcblxuICAgIGNvbnN0IGRlbHRhID0gc3RhdGUuY3JlZGl0U2NvcmUgLSBzdGF0ZS5wcmV2Q3JlZGl0U2NvcmU7XG4gICAgdGhpcy5zY29yZURlbHRhLnRleHRDb250ZW50ID0gYCR7ZGVsdGEgPj0gMCA/ICcrJyA6ICcnfSR7ZGVsdGF9YDtcbiAgICB0aGlzLnNjb3JlRGVsdGEuY2xhc3NMaXN0LnRvZ2dsZSgnbmVnJywgZGVsdGEgPCAwKTtcblxuICAgIGNvbnN0IGNhcmRzUGFpZCA9IHN0YXRlLmNhcmRzLmZpbHRlcigoYykgPT4gYy5iYWxhbmNlIDw9IDAuMDA1KS5sZW5ndGg7XG4gICAgdGhpcy5maWNvU3RyZWFrLnRleHRDb250ZW50ID0gYCR7c3RhdGUub25UaW1lU3RyZWFrfSBtb2A7XG4gICAgdGhpcy5maWNvUGFpZC50ZXh0Q29udGVudCA9IGAke2NhcmRzUGFpZH0gLyAke3N0YXRlLmNhcmRzLmxlbmd0aH1gO1xuICAgIHRoaXMuZmljb0RlYnQudGV4dENvbnRlbnQgPSBmbXRDdXJyZW5jeShzdGF0ZS50b3RhbEJhbGFuY2UpO1xuXG4gICAgLy8gQ3JlZGl0IFV0aWxpemF0aW9uIFJhdGlvXG4gICAgY29uc3QgdXRpbFBlcmNlbnQgPSBNYXRoLm1pbigxMDAsIE1hdGgubWF4KDAsIHN0YXRlLnV0aWxpemF0aW9uICogMTAwKSk7XG4gICAgdGhpcy51dGlsUGN0LnRleHRDb250ZW50ID0gYCR7dXRpbFBlcmNlbnQudG9GaXhlZCgxKX0lYDtcbiAgICB0aGlzLnV0aWxTdWIudGV4dENvbnRlbnQgPSBgJHtmbXRDdXJyZW5jeShzdGF0ZS50b3RhbEJhbGFuY2UpfSAvICR7Zm10Q3VycmVuY3koc3RhdGUudG90YWxMaW1pdCl9IGxpbWl0YDtcbiAgICB0aGlzLnV0aWxCYXJGaWxsLnN0eWxlLndpZHRoID0gYCR7dXRpbFBlcmNlbnQudG9GaXhlZCgxKX0lYDtcblxuICAgIGlmICh1dGlsUGVyY2VudCA8PSAxMCkge1xuICAgICAgdGhpcy51dGlsQmFyRmlsbC5zdHlsZS5iYWNrZ3JvdW5kID0gJ2xpbmVhci1ncmFkaWVudCg5MGRlZywgIzA1OTY2OSwgIzM0ZDM5OSknO1xuICAgICAgdGhpcy51dGlsUGN0LnN0eWxlLmNvbG9yID0gJyMzNGQzOTknO1xuICAgICAgdGhpcy51dGlsU3RhdHVzUGlsbC50ZXh0Q29udGVudCA9ICdJREVBTCAoPDEwJSknO1xuICAgICAgdGhpcy51dGlsU3RhdHVzUGlsbC5zdHlsZS5jb2xvciA9ICcjMzRkMzk5JztcbiAgICB9IGVsc2UgaWYgKHV0aWxQZXJjZW50IDw9IDMwKSB7XG4gICAgICB0aGlzLnV0aWxCYXJGaWxsLnN0eWxlLmJhY2tncm91bmQgPSAnbGluZWFyLWdyYWRpZW50KDkwZGVnLCAjMDg5MWIyLCAjMjJkM2VlKSc7XG4gICAgICB0aGlzLnV0aWxQY3Quc3R5bGUuY29sb3IgPSAnIzIyZDNlZSc7XG4gICAgICB0aGlzLnV0aWxTdGF0dXNQaWxsLnRleHRDb250ZW50ID0gJ0hFQUxUSFkgKDwzMCUpJztcbiAgICAgIHRoaXMudXRpbFN0YXR1c1BpbGwuc3R5bGUuY29sb3IgPSAnIzIyZDNlZSc7XG4gICAgfSBlbHNlIGlmICh1dGlsUGVyY2VudCA8PSA1MCkge1xuICAgICAgdGhpcy51dGlsQmFyRmlsbC5zdHlsZS5iYWNrZ3JvdW5kID0gJ2xpbmVhci1ncmFkaWVudCg5MGRlZywgI2Q5NzcwNiwgI2ZiYmYyNCknO1xuICAgICAgdGhpcy51dGlsUGN0LnN0eWxlLmNvbG9yID0gJyNmYmJmMjQnO1xuICAgICAgdGhpcy51dGlsU3RhdHVzUGlsbC50ZXh0Q29udGVudCA9ICdFTEVWQVRFRCc7XG4gICAgICB0aGlzLnV0aWxTdGF0dXNQaWxsLnN0eWxlLmNvbG9yID0gJyNmYmJmMjQnO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnV0aWxCYXJGaWxsLnN0eWxlLmJhY2tncm91bmQgPSAnbGluZWFyLWdyYWRpZW50KDkwZGVnLCAjZGMyNjI2LCAjZjU5ZTBiKSc7XG4gICAgICB0aGlzLnV0aWxQY3Quc3R5bGUuY29sb3IgPSAnI2Y4NzE3MSc7XG4gICAgICB0aGlzLnV0aWxTdGF0dXNQaWxsLnRleHRDb250ZW50ID0gJ0hJR0ggUklTSyc7XG4gICAgICB0aGlzLnV0aWxTdGF0dXNQaWxsLnN0eWxlLmNvbG9yID0gJyNmODcxNzEnO1xuICAgIH1cblxuICAgIC8vIFByaW5jaXBhbCB2cyBJbnRlcmVzdCAmIFByb2plY3Rpb25cbiAgICB0aGlzLm1vbnRobHlCdXJuUGlsbC50ZXh0Q29udGVudCA9IGAke2ZtdEN1cnJlbmN5KHN0YXRlLm1vbnRobHlJbnRlcmVzdEJ1cm4sIHRydWUpfS9tbyBBUFJgO1xuICAgIHRoaXMuc3RhdFByaW5jaXBhbC50ZXh0Q29udGVudCA9IGZtdEN1cnJlbmN5KHN0YXRlLnRvdGFsUHJpbmNpcGFsUGFpZCk7XG4gICAgdGhpcy5zdGF0SW50ZXJlc3QudGV4dENvbnRlbnQgPSBmbXRDdXJyZW5jeShzdGF0ZS50b3RhbEludGVyZXN0UGFpZCk7XG5cbiAgICBjb25zdCBzdW1QSSA9IHN0YXRlLnRvdGFsUHJpbmNpcGFsUGFpZCArIHN0YXRlLnRvdGFsSW50ZXJlc3RQYWlkO1xuICAgIGNvbnN0IHBTaGFyZSA9IHN1bVBJID4gMCA/IChzdGF0ZS50b3RhbFByaW5jaXBhbFBhaWQgLyBzdW1QSSkgKiAxMDAgOiA1MDtcbiAgICB0aGlzLnJhdGlvUHJpbmNpcGFsLnN0eWxlLndpZHRoID0gYCR7cFNoYXJlLnRvRml4ZWQoMSl9JWA7XG4gICAgdGhpcy5yYXRpb0ludGVyZXN0LnN0eWxlLndpZHRoID0gYCR7KDEwMCAtIHBTaGFyZSkudG9GaXhlZCgxKX0lYDtcblxuICAgIGlmIChzdGF0ZS50b3RhbEJhbGFuY2UgPD0gMC4wMDUpIHtcbiAgICAgIHRoaXMucHJvakV0YS50ZXh0Q29udGVudCA9ICdERUJUIEZSRUUhJztcbiAgICAgIHRoaXMucHJvakV0YS5jbGFzc05hbWUgPSAncHJvai1ldGEgZ29vZCc7XG4gICAgfSBlbHNlIGlmIChzdGF0ZS5wcm9qZWN0aW9uLmlzRGVidFRyYXApIHtcbiAgICAgIHRoaXMucHJvakV0YS50ZXh0Q29udGVudCA9ICcyNDArIG1vIChERUJUIFRSQVAhKSc7XG4gICAgICB0aGlzLnByb2pFdGEuY2xhc3NOYW1lID0gJ3Byb2otZXRhIHRyYXAnO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnByb2pFdGEudGV4dENvbnRlbnQgPSBgJHtzdGF0ZS5wcm9qZWN0aW9uLm1vbnRoc1JlbWFpbmluZ30gbW8gKCske2ZtdEN1cnJlbmN5KHN0YXRlLnByb2plY3Rpb24ucHJvamVjdGVkRXh0cmFJbnRlcmVzdCl9IGludClgO1xuICAgICAgdGhpcy5wcm9qRXRhLmNsYXNzTmFtZSA9ICdwcm9qLWV0YSBnb29kJztcbiAgICB9XG5cbiAgICB0aGlzLnJlbmRlclNwYXJrbGluZShzdGF0ZSk7XG5cbiAgICAvLyAzIENyZWRpdCBDYXJkc1xuICAgIGNvbnN0IHByaW9yaXR5SWQgPSBnZXRQcmlvcml0eUNhcmRJZChzdGF0ZS5jYXJkcywgc3RhdGUuc3RyYXRlZ3kpO1xuICAgIGZvciAoY29uc3QgYyBvZiBzdGF0ZS5jYXJkcykge1xuICAgICAgY29uc3QgZWwgPSB0aGlzLmNhcmRFbHMuZ2V0KGMuaWQpO1xuICAgICAgaWYgKCFlbCkgY29udGludWU7XG5cbiAgICAgIGNvbnN0IGlzUGFpZCA9IGMuYmFsYW5jZSA8PSAwLjAwNTtcbiAgICAgIGNvbnN0IGlzUHJpb3JpdHkgPSAhaXNQYWlkICYmIGMuaWQgPT09IHByaW9yaXR5SWQ7XG4gICAgICBjb25zdCBtb250aGx5SW50ID0gY2FsY01vbnRobHlJbnRlcmVzdChjLmJhbGFuY2UsIGMuYXByKTtcblxuICAgICAgZWwuY2xhc3NMaXN0LnRvZ2dsZSgncGFpZC1vZmYnLCBpc1BhaWQpO1xuICAgICAgZWwuY2xhc3NMaXN0LnRvZ2dsZSgncHJpb3JpdHknLCBpc1ByaW9yaXR5KTtcbiAgICAgIGVsLmNsYXNzTGlzdC50b2dnbGUoJ2hpa2VkJywgYy5oaWtlZCAmJiAhaXNQYWlkKTtcblxuICAgICAgY29uc3QgYXByRWwgPSBlbC5xdWVyeVNlbGVjdG9yKCdbZGF0YS1yb2xlPVwiYXByXCJdJykgYXMgSFRNTEVsZW1lbnQ7XG4gICAgICBhcHJFbC50ZXh0Q29udGVudCA9IGAke2MuYXByLnRvRml4ZWQoMil9JSBBUFJgO1xuICAgICAgYXByRWwuY2xhc3NMaXN0LnRvZ2dsZSgnaGlnaCcsIGMuYXByID49IDIzIHx8IGMuaGlrZWQpO1xuXG4gICAgICBjb25zdCBiYWxFbCA9IGVsLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXJvbGU9XCJiYWxhbmNlXCJdJykgYXMgSFRNTEVsZW1lbnQ7XG4gICAgICBiYWxFbC50ZXh0Q29udGVudCA9IGZtdEN1cnJlbmN5KGMuYmFsYW5jZSwgYy5iYWxhbmNlID4gMCAmJiBjLmJhbGFuY2UgPCAxMDApO1xuXG4gICAgICBjb25zdCBzdGF0dXNFbCA9IGVsLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXJvbGU9XCJzdGF0dXNcIl0nKSBhcyBIVE1MRWxlbWVudDtcbiAgICAgIGlmIChpc1BhaWQpIHtcbiAgICAgICAgc3RhdHVzRWwudGV4dENvbnRlbnQgPSBgUEFJRCBPRkYgXHUyMDIyIE1PICR7Yy5wYWlkT2ZmTW9udGggPz8gc3RhdGUubW9udGh9YDtcbiAgICAgICAgc3RhdHVzRWwuY2xhc3NOYW1lID0gJ2NhcmQtc3RhdHVzLXBpbGwgcGFpZCc7XG4gICAgICB9IGVsc2UgaWYgKGMuaGlrZWQpIHtcbiAgICAgICAgc3RhdHVzRWwudGV4dENvbnRlbnQgPSAnUkFURSBISUtFIEFMRVJUJztcbiAgICAgICAgc3RhdHVzRWwuY2xhc3NOYW1lID0gJ2NhcmQtc3RhdHVzLXBpbGwgdHJhcCc7XG4gICAgICB9IGVsc2UgaWYgKGlzUHJpb3JpdHkpIHtcbiAgICAgICAgc3RhdHVzRWwudGV4dENvbnRlbnQgPSBzdGF0ZS5zdHJhdGVneSA9PT0gJ3Nub3diYWxsJyA/ICdTTk9XQkFMTCBUQVJHRVQgIzEnIDogJ0FWQUxBTkNIRSBUQVJHRVQgIzEnO1xuICAgICAgICBzdGF0dXNFbC5jbGFzc05hbWUgPSAnY2FyZC1zdGF0dXMtcGlsbCB0YXJnZXQnO1xuICAgICAgfSBlbHNlIGlmIChzdGF0ZS5zdHJhdGVneSA9PT0gJ21pbmltdW0nICYmIGMuYXByID49IDI0KSB7XG4gICAgICAgIHN0YXR1c0VsLnRleHRDb250ZW50ID0gJzIlIERFQlQgVFJBUCc7XG4gICAgICAgIHN0YXR1c0VsLmNsYXNzTmFtZSA9ICdjYXJkLXN0YXR1cy1waWxsIHRyYXAnO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgc3RhdHVzRWwudGV4dENvbnRlbnQgPSAnQUNUSVZFIEJBTEFOQ0UnO1xuICAgICAgICBzdGF0dXNFbC5jbGFzc05hbWUgPSAnY2FyZC1zdGF0dXMtcGlsbCBub3JtYWwnO1xuICAgICAgfVxuXG4gICAgICBjb25zdCBidXJuRWwgPSBlbC5xdWVyeVNlbGVjdG9yKCdbZGF0YS1yb2xlPVwiYnVyblwiXScpIGFzIEhUTUxFbGVtZW50O1xuICAgICAgYnVybkVsLnRleHRDb250ZW50ID0gaXNQYWlkID8gJ0J1cm46ICQwLjAwL21vJyA6IGBCdXJuOiAke2ZtdEN1cnJlbmN5KG1vbnRobHlJbnQsIHRydWUpfS9tb2A7XG5cbiAgICAgIC8vIEdsb3dpbmcgQVBSIGludGVyZXN0LWJ1cm4gYmFyIHByb3BvcnRpb25zXG4gICAgICBjb25zdCBwYWlkUGN0ID0gaXNQYWlkXG4gICAgICAgID8gMTAwXG4gICAgICAgIDogTWF0aC5tYXgoMCwgTWF0aC5taW4oMTAwLCAoKGMuaW5pdGlhbEJhbGFuY2UgLSBjLmJhbGFuY2UpIC8gYy5pbml0aWFsQmFsYW5jZSkgKiAxMDApKTtcbiAgICAgIGNvbnN0IGZpcmVQY3QgPSBpc1BhaWQgPyAwIDogTWF0aC5taW4oMzQsIE1hdGgubWF4KDYsIChtb250aGx5SW50IC8gTWF0aC5tYXgoMSwgYy5iYWxhbmNlKSkgKiA5MDApKTtcbiAgICAgIGNvbnN0IHJlbVBjdCA9IE1hdGgubWF4KDAsIDEwMCAtIHBhaWRQY3QgLSBmaXJlUGN0KTtcblxuICAgICAgKGVsLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXJvbGU9XCJiYXItcGFpZFwiXScpIGFzIEhUTUxFbGVtZW50KS5zdHlsZS53aWR0aCA9IGAke3BhaWRQY3QudG9GaXhlZCgxKX0lYDtcbiAgICAgIChlbC5xdWVyeVNlbGVjdG9yKCdbZGF0YS1yb2xlPVwiYmFyLXJlbVwiXScpIGFzIEhUTUxFbGVtZW50KS5zdHlsZS53aWR0aCA9IGAke3JlbVBjdC50b0ZpeGVkKDEpfSVgO1xuICAgICAgKGVsLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXJvbGU9XCJiYXItZmlyZVwiXScpIGFzIEhUTUxFbGVtZW50KS5zdHlsZS53aWR0aCA9IGAke2ZpcmVQY3QudG9GaXhlZCgxKX0lYDtcblxuICAgICAgKGVsLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXJvbGU9XCJsYXN0LXBheVwiXScpIGFzIEhUTUxFbGVtZW50KS50ZXh0Q29udGVudCA9IGZtdEN1cnJlbmN5KGMubGFzdFBheW1lbnQsIHRydWUpO1xuICAgICAgKGVsLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXJvbGU9XCJ0b3QtaW50XCJdJykgYXMgSFRNTEVsZW1lbnQpLnRleHRDb250ZW50ID0gZm10Q3VycmVuY3koYy50b3RhbEludGVyZXN0UGFpZCwgdHJ1ZSk7XG4gICAgfVxuXG4gICAgLy8gU3RyYXRlZ3kgJiBCdWRnZXQgRGVja1xuICAgIHRoaXMudG90YWxQYXltZW50UGlsbC50ZXh0Q29udGVudCA9IGBPdXRmbG93OiAke2ZtdEN1cnJlbmN5KHN0YXRlLm1vbnRobHlUb3RhbFBheW1lbnQpfS9tb2A7XG4gICAgdGhpcy5zdHJhdGVneUJ0bnMuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBjb25zdCBzdHJhdCA9IGJ0bi5kYXRhc2V0LnN0cmF0ZWd5IGFzIFN0cmF0ZWd5SWQ7XG4gICAgICBjb25zdCBhY3RpdmUgPSBzdHJhdCA9PT0gc3RhdGUuc3RyYXRlZ3k7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgYWN0aXZlKTtcbiAgICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCd0cmFwLW1vZGUnLCBhY3RpdmUgJiYgc3RyYXQgPT09ICdtaW5pbXVtJyk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmV4dHJhU2xpZGVyLnZhbHVlID0gU3RyaW5nKHN0YXRlLmV4dHJhQnVkZ2V0KTtcbiAgICB0aGlzLmV4dHJhU2xpZGVyLmRpc2FibGVkID0gc3RhdGUuc3RyYXRlZ3kgPT09ICdtaW5pbXVtJztcbiAgICB0aGlzLmV4dHJhVmFsLnRleHRDb250ZW50ID1cbiAgICAgIHN0YXRlLnN0cmF0ZWd5ID09PSAnbWluaW11bScgPyAnJDAvbW8nIDogYCske2ZtdEN1cnJlbmN5KHN0YXRlLmV4dHJhQnVkZ2V0KX0vbW9gO1xuICAgIHRoaXMuZXh0cmFWYWwuc3R5bGUuY29sb3IgPSBzdGF0ZS5zdHJhdGVneSA9PT0gJ21pbmltdW0nID8gJyNmODcxNzEnIDogJyMzNGQzOTknO1xuICAgIHRoaXMuYWR2aXNvclRpcC50ZXh0Q29udGVudCA9IHN0YXRlLmxhc3RFdmVudE1lc3NhZ2U7XG5cbiAgICAvLyBDZXJ0aWZpY2F0ZSBzdGF0cyB3aGVuIGRlYnQtZnJlZVxuICAgIGlmIChzdGF0ZS5zY3JlZW4gPT09ICdnYW1lb3ZlcicpIHtcbiAgICAgIGNvbnN0IHNhdmVkID0gTWF0aC5tYXgoMCwgc3RhdGUubWluQmFzZWxpbmVJbnRlcmVzdCAtIHN0YXRlLnRvdGFsSW50ZXJlc3RQYWlkKTtcbiAgICAgIHRoaXMuY2VydEdyYWRlLnRleHRDb250ZW50ID0gc3RhdGUuYWR2aXNvckdyYWRlO1xuICAgICAgdGhpcy5jZXJ0TW9udGhzLnRleHRDb250ZW50ID0gYCR7c3RhdGUubW9udGh9IE1vbnRoJHtzdGF0ZS5tb250aCA9PT0gMSA/ICcnIDogJ3MnfWA7XG4gICAgICB0aGlzLmNlcnRTY29yZS50ZXh0Q29udGVudCA9IFN0cmluZyhzdGF0ZS5jcmVkaXRTY29yZSk7XG4gICAgICB0aGlzLmNlcnRJbnRlcmVzdC50ZXh0Q29udGVudCA9IGZtdEN1cnJlbmN5KHN0YXRlLnRvdGFsSW50ZXJlc3RQYWlkKTtcbiAgICAgIHRoaXMuY2VydFNhdmVkLnRleHRDb250ZW50ID0gZm10Q3VycmVuY3koc2F2ZWQpO1xuICAgICAgdGhpcy5jZXJ0U3ViLnRleHRDb250ZW50ID0gYFlvdSB3aXBlZCBvdXQgJDQsNTAwIGluIHJldm9sdmluZyBjcmVkaXQgY2FyZCBkZWJ0IHdpdGggJHtzdGF0ZS5oaWtlc1RyaWdnZXJlZH0gQVBSIHNob2NrJHtzdGF0ZS5oaWtlc1RyaWdnZXJlZCA9PT0gMSA/ICcnIDogJ3MnfSBuYXZpZ2F0ZWQhYDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclNwYXJrbGluZShzdGF0ZTogU2ltU3RhdGUpOiB2b2lkIHtcbiAgICBjb25zdCBwdHMgPSBzdGF0ZS5oaXN0b3J5O1xuICAgIGNvbnN0IHcgPSAyODA7XG4gICAgY29uc3QgaCA9IDU0O1xuICAgIGNvbnN0IHBhZCA9IDU7XG5cbiAgICBpZiAocHRzLmxlbmd0aCA8IDIpIHtcbiAgICAgIHRoaXMuc3BhcmtsaW5lU3ZnLmlubmVySFRNTCA9IGBcbiAgICAgICAgPGxpbmUgeDE9XCIke3BhZH1cIiB5MT1cIiR7aCAtIHBhZH1cIiB4Mj1cIiR7dyAtIHBhZH1cIiB5Mj1cIiR7aCAtIHBhZH1cIiBzdHJva2U9XCJyZ2JhKDE0OCwxNjMsMTg0LDAuMilcIiBzdHJva2Utd2lkdGg9XCIxXCIgLz5cbiAgICAgICAgPHRleHQgeD1cIjE0MFwiIHk9XCIzMFwiIHRleHQtYW5jaG9yPVwibWlkZGxlXCIgZmlsbD1cIiM2NDc0OGJcIiBmb250LXNpemU9XCIxMFwiIGZvbnQtZmFtaWx5PVwiU3BhY2UgTW9ubywgbW9ub3NwYWNlXCI+UFJFU1MgUExBWSBPUiArMSBNTyBUTyBUUkFDSyBDVVJWRTwvdGV4dD5cbiAgICAgIGA7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgbWF4VmFsID0gTWF0aC5tYXgoXG4gICAgICBzdGF0ZS50b3RhbEluaXRpYWxEZWJ0LFxuICAgICAgLi4ucHRzLm1hcCgocCkgPT4gTWF0aC5tYXgocC50b3RhbEJhbGFuY2UsIHAuY3VtdWxhdGl2ZUludGVyZXN0KSlcbiAgICApO1xuXG4gICAgY29uc3QgdG9YID0gKGk6IG51bWJlcikgPT4gcGFkICsgKGkgLyAocHRzLmxlbmd0aCAtIDEpKSAqICh3IC0gcGFkICogMik7XG4gICAgY29uc3QgdG9ZID0gKHY6IG51bWJlcikgPT4gaCAtIHBhZCAtICh2IC8gTWF0aC5tYXgoMSwgbWF4VmFsKSkgKiAoaCAtIHBhZCAqIDIpO1xuXG4gICAgY29uc3QgYmFsUGF0aCA9IHB0c1xuICAgICAgLm1hcCgocCwgaSkgPT4gYCR7aSA9PT0gMCA/ICdNJyA6ICdMJ30gJHt0b1goaSkudG9GaXhlZCgxKX0gJHt0b1kocC50b3RhbEJhbGFuY2UpLnRvRml4ZWQoMSl9YClcbiAgICAgIC5qb2luKCcgJyk7XG4gICAgY29uc3QgaW50UGF0aCA9IHB0c1xuICAgICAgLm1hcCgocCwgaSkgPT4gYCR7aSA9PT0gMCA/ICdNJyA6ICdMJ30gJHt0b1goaSkudG9GaXhlZCgxKX0gJHt0b1kocC5jdW11bGF0aXZlSW50ZXJlc3QpLnRvRml4ZWQoMSl9YClcbiAgICAgIC5qb2luKCcgJyk7XG5cbiAgICB0aGlzLnNwYXJrbGluZVN2Zy5pbm5lckhUTUwgPSBgXG4gICAgICA8bGluZSB4MT1cIiR7cGFkfVwiIHkxPVwiJHtoIC0gcGFkfVwiIHgyPVwiJHt3IC0gcGFkfVwiIHkyPVwiJHtoIC0gcGFkfVwiIHN0cm9rZT1cInJnYmEoMTQ4LDE2MywxODQsMC4xOClcIiBzdHJva2Utd2lkdGg9XCIxXCIgLz5cbiAgICAgIDxwYXRoIGQ9XCIke2JhbFBhdGh9XCIgZmlsbD1cIm5vbmVcIiBzdHJva2U9XCIjMjJkM2VlXCIgc3Ryb2tlLXdpZHRoPVwiMi4yXCIgc3Ryb2tlLWxpbmVjYXA9XCJyb3VuZFwiIC8+XG4gICAgICA8cGF0aCBkPVwiJHtpbnRQYXRofVwiIGZpbGw9XCJub25lXCIgc3Ryb2tlPVwiI2Y1OWUwYlwiIHN0cm9rZS13aWR0aD1cIjJcIiBzdHJva2UtZGFzaGFycmF5PVwiNCAyXCIgc3Ryb2tlLWxpbmVjYXA9XCJyb3VuZFwiIC8+XG4gICAgYDtcbiAgfVxufVxuIiwgImltcG9ydCB7IGxvYWRTdGF0ZSwgc2F2ZVN0YXRlIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5pbXBvcnQgeyBTb3VuZENvbnRyb2xsZXIgfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7IEJhY2tkcm9wUmVuZGVyZXIgfSBmcm9tICcuL2JhY2tkcm9wJztcbmltcG9ydCB7XG4gIGNyZWF0ZUluaXRpYWxTdGF0ZSxcbiAgcmVmcmVzaE1vbnRobHlFc3RpbWF0ZXMsXG4gIHN0ZXBTaW11bGF0aW9uTW9udGgsXG4gIHRyaWdnZXJBcHJIaWtlLFxufSBmcm9tICcuL3NpbXVsYXRpb24nO1xuaW1wb3J0IHR5cGUgeyBTaW1TdGF0ZSwgU3RyYXRlZ3lJZCB9IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHsgRGFzaGJvYXJkVUkgfSBmcm9tICcuL3VpJztcblxuaW50ZXJmYWNlIFNhdmVkUmVjb3JkcyB7XG4gIGJlc3RTY29yZTogbnVtYmVyO1xuICBiZXN0TW9udGhzOiBudW1iZXIgfCBudWxsO1xufVxuXG5jb25zdCBERUZBVUxUX1JFQ09SRFM6IFNhdmVkUmVjb3JkcyA9IHsgYmVzdFNjb3JlOiA2MTgsIGJlc3RNb250aHM6IG51bGwgfTtcblxuY2xhc3MgQ3JlZGl0SGVhbHRoR2FtZSB7XG4gIHByaXZhdGUgc3RhdGU6IFNpbVN0YXRlO1xuICBwcml2YXRlIGJhY2tkcm9wOiBCYWNrZHJvcFJlbmRlcmVyO1xuICBwcml2YXRlIGF1ZGlvOiBTb3VuZENvbnRyb2xsZXI7XG4gIHByaXZhdGUgdWk6IERhc2hib2FyZFVJO1xuICBwcml2YXRlIHJlY29yZHM6IFNhdmVkUmVjb3JkcyA9IHsgLi4uREVGQVVMVF9SRUNPUkRTIH07XG4gIHByaXZhdGUgc2ltQWNjdW11bGF0b3IgPSAwO1xuICBwcml2YXRlIGxhc3RUaW1lID0gMDtcbiAgcHJpdmF0ZSByYWZJZCA9IDA7XG4gIHByaXZhdGUgcHJldkdhbWVwYWRCdXR0b25zOiBib29sZWFuW10gPSBbXTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLnN0YXRlID0gY3JlYXRlSW5pdGlhbFN0YXRlKCk7XG4gICAgY29uc3QgY2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2JnLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50O1xuICAgIHRoaXMuYmFja2Ryb3AgPSBuZXcgQmFja2Ryb3BSZW5kZXJlcihjYW52YXMpO1xuICAgIHRoaXMuYXVkaW8gPSBuZXcgU291bmRDb250cm9sbGVyKCk7XG5cbiAgICB0aGlzLnVpID0gbmV3IERhc2hib2FyZFVJKHtcbiAgICAgIG9uU3RhcnQ6ICgpID0+IHRoaXMuc3RhcnRHYW1lKCksXG4gICAgICBvblRvZ2dsZVBsYXk6ICgpID0+IHRoaXMudG9nZ2xlUGxheSgpLFxuICAgICAgb25TdGVwTW9udGg6ICgpID0+IHRoaXMuc3RlcE9uZU1vbnRoKCksXG4gICAgICBvbkN5Y2xlU3BlZWQ6ICgpID0+IHRoaXMuY3ljbGVTcGVlZCgpLFxuICAgICAgb25SZXNldDogKCkgPT4gdGhpcy5yZXNldEdhbWUoKSxcbiAgICAgIG9uVG9nZ2xlTXV0ZTogKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgIH0sXG4gICAgICBvblNlbGVjdFN0cmF0ZWd5OiAoc3RyYXQpID0+IHRoaXMuc2V0U3RyYXRlZ3koc3RyYXQpLFxuICAgICAgb25FeHRyYUJ1ZGdldENoYW5nZTogKGFtdCkgPT4gdGhpcy5zZXRFeHRyYUJ1ZGdldChhbXQpLFxuICAgICAgb25QYXlGdWxsOiAoKSA9PiB0aGlzLnBheUZ1bGxTdGF0ZW1lbnQoKSxcbiAgICAgIG9uSGlrZUF2YWxhbmNoZTogKCkgPT4ge1xuICAgICAgICB0aGlzLmRpc21pc3NIaWtlKCk7XG4gICAgICAgIHRoaXMuc2V0U3RyYXRlZ3koJ2F2YWxhbmNoZScpO1xuICAgICAgICBpZiAodGhpcy5zdGF0ZS5leHRyYUJ1ZGdldCA8IDI1MCkgdGhpcy5zZXRFeHRyYUJ1ZGdldCgyNTApO1xuICAgICAgICB0aGlzLnN0YXRlLnJ1bm5pbmcgPSB0cnVlO1xuICAgICAgICB0aGlzLnN5bmNVSSgpO1xuICAgICAgfSxcbiAgICAgIG9uSGlrZUJvb3N0OiAoKSA9PiB7XG4gICAgICAgIHRoaXMuZGlzbWlzc0hpa2UoKTtcbiAgICAgICAgaWYgKHRoaXMuc3RhdGUuc3RyYXRlZ3kgPT09ICdtaW5pbXVtJykge1xuICAgICAgICAgIHRoaXMuc3RhdGUuc3RyYXRlZ3kgPSAnYXZhbGFuY2hlJztcbiAgICAgICAgfVxuICAgICAgICB0aGlzLnNldEV4dHJhQnVkZ2V0KE1hdGgubWluKDEyMDAsIHRoaXMuc3RhdGUuZXh0cmFCdWRnZXQgKyAxMDApKTtcbiAgICAgICAgdGhpcy5zdGF0ZS5ydW5uaW5nID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgIH0sXG4gICAgICBvbkhpa2VEaXNtaXNzOiAoKSA9PiB7XG4gICAgICAgIHRoaXMuZGlzbWlzc0hpa2UoKTtcbiAgICAgICAgdGhpcy5zdGF0ZS5ydW5uaW5nID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgIH0sXG4gICAgfSk7XG5cbiAgICB0aGlzLmJpbmRLZXlib2FyZCgpO1xuICAgIHRoaXMucmVnaXN0ZXJXaW5kb3dIYW5kbGUoKTtcbiAgICB0aGlzLnN5bmNVSSgpO1xuXG4gICAgdm9pZCB0aGlzLmF1ZGlvLmluaXQoKTtcbiAgICB2b2lkIGxvYWRTdGF0ZTxTYXZlZFJlY29yZHM+KCdjcmVkaXRfaGVhbHRoX3JlY29yZHMnLCBERUZBVUxUX1JFQ09SRFMpLnRoZW4oKHIpID0+IHtcbiAgICAgIGlmIChyICYmIHR5cGVvZiByLmJlc3RTY29yZSA9PT0gJ251bWJlcicpIHtcbiAgICAgICAgdGhpcy5yZWNvcmRzID0gcjtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRoaXMubGFzdFRpbWUgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCh0KSA9PiB0aGlzLmxvb3AodCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBkaXNtaXNzSGlrZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zdGF0ZS5hY3RpdmVIaWtlKSB7XG4gICAgICB0aGlzLnN0YXRlLmFjdGl2ZUhpa2UuYWN0aXZlID0gZmFsc2U7XG4gICAgfVxuICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gIH1cblxuICBzdGFydEdhbWUoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgaWYgKHRoaXMuc3RhdGUuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICB0aGlzLnN0YXRlLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIHRoaXMuc3RhdGUucnVubmluZyA9IGZhbHNlO1xuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICB9XG4gIH1cblxuICB0b2dnbGVQbGF5KCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgIGlmICh0aGlzLnN0YXRlLnNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgICAgdGhpcy5zdGF0ZS5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgfVxuICAgIGlmICh0aGlzLnN0YXRlLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJykgcmV0dXJuO1xuICAgIGlmICh0aGlzLnN0YXRlLmFjdGl2ZUhpa2U/LmFjdGl2ZSkge1xuICAgICAgdGhpcy5zdGF0ZS5hY3RpdmVIaWtlLmFjdGl2ZSA9IGZhbHNlO1xuICAgIH1cbiAgICB0aGlzLnN0YXRlLnJ1bm5pbmcgPSAhdGhpcy5zdGF0ZS5ydW5uaW5nO1xuICAgIHRoaXMuc3luY1VJKCk7XG4gIH1cblxuICBjeWNsZVNwZWVkKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgIHRoaXMuc3RhdGUuc3BlZWQgPSB0aGlzLnN0YXRlLnNwZWVkID09PSAxID8gMyA6IHRoaXMuc3RhdGUuc3BlZWQgPT09IDMgPyA2IDogMTtcbiAgICB0aGlzLnN5bmNVSSgpO1xuICB9XG5cbiAgc2V0U3RyYXRlZ3koc3RyYXRlZ3k6IFN0cmF0ZWd5SWQpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICBpZiAodGhpcy5zdGF0ZS5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIHRoaXMuc3RhdGUuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIH1cbiAgICB0aGlzLnN0YXRlLnN0cmF0ZWd5ID0gc3RyYXRlZ3k7XG4gICAgaWYgKHN0cmF0ZWd5ID09PSAnbWluaW11bScpIHtcbiAgICAgIHRoaXMuc3RhdGUuZXh0cmFCdWRnZXQgPSAwO1xuICAgICAgdGhpcy5zdGF0ZS5sYXN0RXZlbnRNZXNzYWdlID1cbiAgICAgICAgJ01pbmltdW0tT25seSAoMiUgLyAkMjUgZmxvb3IpOiBleHBvc2VzIHRoZSBkZWJ0IHRyYXBcdTIwMTRtb3N0IG9mIHlvdXIgcGF5bWVudCBnb2VzIHN0cmFpZ2h0IHRvIEFQUiBpbnRlcmVzdCEnO1xuICAgIH0gZWxzZSBpZiAoc3RyYXRlZ3kgPT09ICdzbm93YmFsbCcpIHtcbiAgICAgIGlmICh0aGlzLnN0YXRlLmV4dHJhQnVkZ2V0IDwgMjAwKSB0aGlzLnN0YXRlLmV4dHJhQnVkZ2V0ID0gMjUwO1xuICAgICAgdGhpcy5zdGF0ZS5sYXN0RXZlbnRNZXNzYWdlID1cbiAgICAgICAgJ0RlYnQgU25vd2JhbGw6IGRpcmVjdHMgZXh0cmEgYnVkZ2V0IHRvIHRoZSBzbWFsbGVzdCBiYWxhbmNlIGZpcnN0IChNZXRybyBTdG9yZSAkNjAwKSBmb3IgZmFzdCB3aW5zICYgcm9sbG92ZXIgbW9tZW50dW0uJztcbiAgICB9IGVsc2UgaWYgKHN0cmF0ZWd5ID09PSAnYXZhbGFuY2hlJykge1xuICAgICAgaWYgKHRoaXMuc3RhdGUuZXh0cmFCdWRnZXQgPCAyMDApIHRoaXMuc3RhdGUuZXh0cmFCdWRnZXQgPSAyNTA7XG4gICAgICB0aGlzLnN0YXRlLmxhc3RFdmVudE1lc3NhZ2UgPVxuICAgICAgICAnRGVidCBBdmFsYW5jaGU6IGF0dGFja3MgdGhlIGhpZ2hlc3QtQVBSIGNhcmQgZmlyc3QgKEFwZXggUmV3YXJkcyAyNC45OSUpIHRvIG1pbmltaXplIHRvdGFsIGludGVyZXN0IHBhaWQuJztcbiAgICB9IGVsc2Uge1xuICAgICAgaWYgKHRoaXMuc3RhdGUuZXh0cmFCdWRnZXQgPCA0MDApIHRoaXMuc3RhdGUuZXh0cmFCdWRnZXQgPSA1MDA7XG4gICAgICB0aGlzLnN0YXRlLmxhc3RFdmVudE1lc3NhZ2UgPVxuICAgICAgICAnRnVsbCAvIFR1cmJvIE1vZGU6IHNsaWRlIHlvdXIgZXh0cmEgYnVkZ2V0IHVwIG9yIGNsaWNrIFwiUGF5IEZ1bGxcIiB0byB3aXBlIG91dCBiYWxhbmNlcyBhbmQgbWF4aW1pemUgeW91ciBjcmVkaXQgc2NvcmUhJztcbiAgICB9XG4gICAgcmVmcmVzaE1vbnRobHlFc3RpbWF0ZXModGhpcy5zdGF0ZSk7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgfVxuXG4gIHNldEV4dHJhQnVkZ2V0KGFtb3VudDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIGNvbnN0IGNsYW1wZWQgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxMjAwLCBNYXRoLnJvdW5kKGFtb3VudCAvIDI1KSAqIDI1KSk7XG4gICAgaWYgKGNsYW1wZWQgPiAwICYmIHRoaXMuc3RhdGUuc3RyYXRlZ3kgPT09ICdtaW5pbXVtJykge1xuICAgICAgdGhpcy5zdGF0ZS5zdHJhdGVneSA9ICdhdmFsYW5jaGUnO1xuICAgIH1cbiAgICB0aGlzLnN0YXRlLmV4dHJhQnVkZ2V0ID0gY2xhbXBlZDtcbiAgICByZWZyZXNoTW9udGhseUVzdGltYXRlcyh0aGlzLnN0YXRlKTtcbiAgICB0aGlzLnN5bmNVSSgpO1xuICB9XG5cbiAgcGF5RnVsbFN0YXRlbWVudCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgaWYgKHRoaXMuc3RhdGUuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICB0aGlzLnN0YXRlLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB9XG4gICAgaWYgKHRoaXMuc3RhdGUuc2NyZWVuID09PSAnZ2FtZW92ZXInKSByZXR1cm47XG4gICAgdGhpcy5zdGF0ZS5zdHJhdGVneSA9ICdjdXN0b20nO1xuICAgIGNvbnN0IHJlcyA9IHN0ZXBTaW11bGF0aW9uTW9udGgodGhpcy5zdGF0ZSwgdHJ1ZSk7XG4gICAgdGhpcy5oYW5kbGVTdGVwRmVlZGJhY2socmVzKTtcbiAgICB0aGlzLnN5bmNVSSgpO1xuICB9XG5cbiAgc3RlcE9uZU1vbnRoKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICBpZiAodGhpcy5zdGF0ZS5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIHRoaXMuc3RhdGUuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIH1cbiAgICBpZiAodGhpcy5zdGF0ZS5zY3JlZW4gPT09ICdnYW1lb3ZlcicpIHJldHVybjtcbiAgICBpZiAodGhpcy5zdGF0ZS5hY3RpdmVIaWtlPy5hY3RpdmUpIHtcbiAgICAgIHRoaXMuc3RhdGUuYWN0aXZlSGlrZS5hY3RpdmUgPSBmYWxzZTtcbiAgICB9XG4gICAgY29uc3QgcmVzID0gc3RlcFNpbXVsYXRpb25Nb250aCh0aGlzLnN0YXRlLCBmYWxzZSk7XG4gICAgdGhpcy5oYW5kbGVTdGVwRmVlZGJhY2socmVzKTtcbiAgICB0aGlzLnN5bmNVSSgpO1xuICB9XG5cbiAgcmVzZXRHYW1lKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgIGNvbnN0IHByZXZTY3JlZW4gPSB0aGlzLnN0YXRlLnNjcmVlbjtcbiAgICB0aGlzLnN0YXRlID0gY3JlYXRlSW5pdGlhbFN0YXRlKCk7XG4gICAgdGhpcy5zdGF0ZS5zY3JlZW4gPSBwcmV2U2NyZWVuID09PSAndGl0bGUnID8gJ3RpdGxlJyA6ICdwbGF5aW5nJztcbiAgICB0aGlzLnNpbUFjY3VtdWxhdG9yID0gMDtcbiAgICB0aGlzLnN5bmNVSSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVTdGVwRmVlZGJhY2socmVzOiBSZXR1cm5UeXBlPHR5cGVvZiBzdGVwU2ltdWxhdGlvbk1vbnRoPik6IHZvaWQge1xuICAgIGlmIChyZXMudmljdG9yeSkge1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2FzaFJlZ2lzdGVyKCk7XG4gICAgICB0aGlzLmJhY2tkcm9wLmVtaXRWaWN0b3J5Q2VsZWJyYXRpb24oKTtcbiAgICAgIHRoaXMucGVyc2lzdFJlY29yZHMoKTtcbiAgICAgIGlmIChuYXZpZ2F0b3IudmlicmF0ZSkgbmF2aWdhdG9yLnZpYnJhdGUoWzI1LCA0MCwgNjBdKTtcbiAgICB9IGVsc2UgaWYgKHJlcy5oaWtlVHJpZ2dlcmVkKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlBbGVydCgpO1xuICAgICAgdGhpcy5iYWNrZHJvcC5lbWl0SGlrZVNob2Nrd2F2ZSgpO1xuICAgICAgaWYgKG5hdmlnYXRvci52aWJyYXRlKSBuYXZpZ2F0b3IudmlicmF0ZShbMzUsIDMwLCAzNV0pO1xuICAgIH0gZWxzZSBpZiAocmVzLnBhaWRPZmZDYXJkcy5sZW5ndGggPiAwKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDYXJkUGFpZCgpO1xuICAgICAgdGhpcy5iYWNrZHJvcC5lbWl0UGF5bWVudEJ1cnN0KHRydWUpO1xuICAgICAgaWYgKG5hdmlnYXRvci52aWJyYXRlKSBuYXZpZ2F0b3IudmlicmF0ZSgyMCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVRpY2soKTtcbiAgICAgIHRoaXMuYmFja2Ryb3AuZW1pdFBheW1lbnRCdXJzdCh0aGlzLnN0YXRlLnN0cmF0ZWd5ICE9PSAnbWluaW11bScpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcGVyc2lzdFJlY29yZHMoKTogdm9pZCB7XG4gICAgbGV0IGNoYW5nZWQgPSBmYWxzZTtcbiAgICBpZiAodGhpcy5zdGF0ZS5jcmVkaXRTY29yZSA+IHRoaXMucmVjb3Jkcy5iZXN0U2NvcmUpIHtcbiAgICAgIHRoaXMucmVjb3Jkcy5iZXN0U2NvcmUgPSB0aGlzLnN0YXRlLmNyZWRpdFNjb3JlO1xuICAgICAgY2hhbmdlZCA9IHRydWU7XG4gICAgfVxuICAgIGlmICh0aGlzLnJlY29yZHMuYmVzdE1vbnRocyA9PT0gbnVsbCB8fCB0aGlzLnN0YXRlLm1vbnRoIDwgdGhpcy5yZWNvcmRzLmJlc3RNb250aHMpIHtcbiAgICAgIHRoaXMucmVjb3Jkcy5iZXN0TW9udGhzID0gdGhpcy5zdGF0ZS5tb250aDtcbiAgICAgIGNoYW5nZWQgPSB0cnVlO1xuICAgIH1cbiAgICBpZiAoY2hhbmdlZCkge1xuICAgICAgdm9pZCBzYXZlU3RhdGUoJ2NyZWRpdF9oZWFsdGhfcmVjb3JkcycsIHRoaXMucmVjb3Jkcyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBhZHZhbmNlKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmJhY2tkcm9wLnNldEhlYXRMZXZlbChNYXRoLm1pbigxLCB0aGlzLnN0YXRlLm1vbnRobHlJbnRlcmVzdEJ1cm4gLyA5NSkpO1xuICAgIHRoaXMuYmFja2Ryb3AudXBkYXRlQW5kRHJhdyhkdCk7XG5cbiAgICBpZiAodGhpcy5zdGF0ZS5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiB0aGlzLnN0YXRlLnJ1bm5pbmcpIHtcbiAgICAgIC8vIDF4ID0gMSBtb250aCBwZXIgMS4wNXMsIDN4ID0gfjMgbW9udGhzL3MsIDZ4ID0gfjYgbW9udGhzL3NcbiAgICAgIGNvbnN0IHN0ZXBJbnRlcnZhbCA9IDEuMDUgLyB0aGlzLnN0YXRlLnNwZWVkO1xuICAgICAgdGhpcy5zaW1BY2N1bXVsYXRvciArPSBkdDtcbiAgICAgIHdoaWxlICh0aGlzLnNpbUFjY3VtdWxhdG9yID49IHN0ZXBJbnRlcnZhbCAmJiB0aGlzLnN0YXRlLnJ1bm5pbmcgJiYgdGhpcy5zdGF0ZS5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgICB0aGlzLnNpbUFjY3VtdWxhdG9yIC09IHN0ZXBJbnRlcnZhbDtcbiAgICAgICAgY29uc3QgcmVzID0gc3RlcFNpbXVsYXRpb25Nb250aCh0aGlzLnN0YXRlLCBmYWxzZSk7XG4gICAgICAgIHRoaXMuaGFuZGxlU3RlcEZlZWRiYWNrKHJlcyk7XG4gICAgICAgIHRoaXMuc3luY1VJKCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBwb2xsR2FtZXBhZCgpOiB2b2lkIHtcbiAgICBpZiAoIW5hdmlnYXRvci5nZXRHYW1lcGFkcykgcmV0dXJuO1xuICAgIGNvbnN0IHBhZHMgPSBuYXZpZ2F0b3IuZ2V0R2FtZXBhZHMoKTtcbiAgICBjb25zdCBwYWQgPSBwYWRzICYmIHBhZHNbMF07XG4gICAgaWYgKCFwYWQpIHJldHVybjtcblxuICAgIGNvbnN0IHByZXNzZWQgPSAoaWR4OiBudW1iZXIpID0+IEJvb2xlYW4ocGFkLmJ1dHRvbnNbaWR4XT8ucHJlc3NlZCk7XG4gICAgY29uc3QganVzdFByZXNzZWQgPSAoaWR4OiBudW1iZXIpID0+IHByZXNzZWQoaWR4KSAmJiAhdGhpcy5wcmV2R2FtZXBhZEJ1dHRvbnNbaWR4XTtcblxuICAgIGlmIChqdXN0UHJlc3NlZCgwKSB8fCBqdXN0UHJlc3NlZCg5KSkge1xuICAgICAgaWYgKHRoaXMuc3RhdGUuc2NyZWVuID09PSAndGl0bGUnKSB0aGlzLnN0YXJ0R2FtZSgpO1xuICAgICAgZWxzZSBpZiAodGhpcy5zdGF0ZS5zY3JlZW4gPT09ICdnYW1lb3ZlcicpIHRoaXMucmVzZXRHYW1lKCk7XG4gICAgICBlbHNlIHRoaXMudG9nZ2xlUGxheSgpO1xuICAgIH0gZWxzZSBpZiAoanVzdFByZXNzZWQoMSkgfHwganVzdFByZXNzZWQoMTUpKSB7XG4gICAgICB0aGlzLnN0ZXBPbmVNb250aCgpO1xuICAgIH0gZWxzZSBpZiAoanVzdFByZXNzZWQoMikpIHtcbiAgICAgIHRoaXMuY3ljbGVTcGVlZCgpO1xuICAgIH0gZWxzZSBpZiAoanVzdFByZXNzZWQoMykpIHtcbiAgICAgIGNvbnN0IG9yZGVyOiBTdHJhdGVneUlkW10gPSBbJ21pbmltdW0nLCAnc25vd2JhbGwnLCAnYXZhbGFuY2hlJywgJ2N1c3RvbSddO1xuICAgICAgY29uc3QgbmV4dCA9IG9yZGVyWyhvcmRlci5pbmRleE9mKHRoaXMuc3RhdGUuc3RyYXRlZ3kpICsgMSkgJSBvcmRlci5sZW5ndGhdO1xuICAgICAgdGhpcy5zZXRTdHJhdGVneShuZXh0KTtcbiAgICB9XG5cbiAgICB0aGlzLnByZXZHYW1lcGFkQnV0dG9ucyA9IHBhZC5idXR0b25zLm1hcCgoYikgPT4gYi5wcmVzc2VkKTtcbiAgfVxuXG4gIHByaXZhdGUgbG9vcChub3c6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oMC4wNSwgTWF0aC5tYXgoMCwgKG5vdyAtIHRoaXMubGFzdFRpbWUpIC8gMTAwMCkpO1xuICAgIHRoaXMubGFzdFRpbWUgPSBub3c7XG4gICAgdGhpcy5wb2xsR2FtZXBhZCgpO1xuICAgIHRoaXMuYWR2YW5jZShkdCk7XG4gICAgdGhpcy5yYWZJZCA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSgodCkgPT4gdGhpcy5sb29wKHQpKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZEtleWJvYXJkKCk6IHZvaWQge1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICAgIGlmIChlLnRhcmdldCBpbnN0YW5jZW9mIEhUTUxJbnB1dEVsZW1lbnQpIHJldHVybjtcbiAgICAgIGlmIChlLmNvZGUgPT09ICdTcGFjZScgfHwgZS5jb2RlID09PSAnRW50ZXInKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgaWYgKHRoaXMuc3RhdGUuc2NyZWVuID09PSAndGl0bGUnKSB0aGlzLnN0YXJ0R2FtZSgpO1xuICAgICAgICBlbHNlIGlmICh0aGlzLnN0YXRlLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJykgdGhpcy5yZXNldEdhbWUoKTtcbiAgICAgICAgZWxzZSB0aGlzLnRvZ2dsZVBsYXkoKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnQXJyb3dSaWdodCcgfHwgZS5jb2RlID09PSAnS2V5TicpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLnN0ZXBPbmVNb250aCgpO1xuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdLZXlSJykge1xuICAgICAgICB0aGlzLnJlc2V0R2FtZSgpO1xuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdLZXlNJykge1xuICAgICAgICB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICcxJykge1xuICAgICAgICB0aGlzLnNldFN0cmF0ZWd5KCdtaW5pbXVtJyk7XG4gICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnMicpIHtcbiAgICAgICAgdGhpcy5zZXRTdHJhdGVneSgnc25vd2JhbGwnKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICczJykge1xuICAgICAgICB0aGlzLnNldFN0cmF0ZWd5KCdhdmFsYW5jaGUnKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICc0Jykge1xuICAgICAgICB0aGlzLnNldFN0cmF0ZWd5KCdjdXN0b20nKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgc3luY1VJKCk6IHZvaWQge1xuICAgIHRoaXMudWkucmVuZGVyKHRoaXMuc3RhdGUsIHRoaXMuYXVkaW8uaXNNdXRlZCgpKTtcbiAgICB0aGlzLnN5bmNXaW5kb3dIYW5kbGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3luY1dpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICBjb25zdCBjYXJkc1BhaWQgPSB0aGlzLnN0YXRlLmNhcmRzLmZpbHRlcigoYykgPT4gYy5iYWxhbmNlIDw9IDAuMDA1KS5sZW5ndGg7XG4gICAgaWYgKCF3aW5kb3cuZ2FtZSkgcmV0dXJuO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlID0ge1xuICAgICAgc2NyZWVuOiB0aGlzLnN0YXRlLnNjcmVlbixcbiAgICAgIHNjb3JlOiB0aGlzLnN0YXRlLnNjb3JlLFxuICAgICAgbGl2ZXM6IHRoaXMuc3RhdGUubGl2ZXMsXG4gICAgICBwbGF5ZXI6IHtcbiAgICAgICAgbW9udGg6IHRoaXMuc3RhdGUubW9udGgsXG4gICAgICAgIHN0cmF0ZWd5OiB0aGlzLnN0YXRlLnN0cmF0ZWd5LFxuICAgICAgICBleHRyYUJ1ZGdldDogdGhpcy5zdGF0ZS5leHRyYUJ1ZGdldCxcbiAgICAgICAgY3JlZGl0U2NvcmU6IHRoaXMuc3RhdGUuY3JlZGl0U2NvcmUsXG4gICAgICAgIHV0aWxpemF0aW9uOiBOdW1iZXIoKHRoaXMuc3RhdGUudXRpbGl6YXRpb24gKiAxMDApLnRvRml4ZWQoMSkpLFxuICAgICAgICB0b3RhbEJhbGFuY2U6IHRoaXMuc3RhdGUudG90YWxCYWxhbmNlLFxuICAgICAgICB0b3RhbEludGVyZXN0UGFpZDogdGhpcy5zdGF0ZS50b3RhbEludGVyZXN0UGFpZCxcbiAgICAgICAgY2FyZHNQYWlkLFxuICAgICAgfSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSByZWdpc3RlcldpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICB3aW5kb3cuZ2FtZSA9IHtcbiAgICAgIHN0YXRlOiB7XG4gICAgICAgIHNjcmVlbjogdGhpcy5zdGF0ZS5zY3JlZW4sXG4gICAgICAgIHNjb3JlOiB0aGlzLnN0YXRlLnNjb3JlLFxuICAgICAgICBsaXZlczogdGhpcy5zdGF0ZS5saXZlcyxcbiAgICAgICAgcGxheWVyOiB7XG4gICAgICAgICAgbW9udGg6IDAsXG4gICAgICAgICAgc3RyYXRlZ3k6IHRoaXMuc3RhdGUuc3RyYXRlZ3ksXG4gICAgICAgICAgZXh0cmFCdWRnZXQ6IHRoaXMuc3RhdGUuZXh0cmFCdWRnZXQsXG4gICAgICAgICAgY3JlZGl0U2NvcmU6IHRoaXMuc3RhdGUuY3JlZGl0U2NvcmUsXG4gICAgICAgICAgdXRpbGl6YXRpb246IE51bWJlcigodGhpcy5zdGF0ZS51dGlsaXphdGlvbiAqIDEwMCkudG9GaXhlZCgxKSksXG4gICAgICAgICAgdG90YWxCYWxhbmNlOiB0aGlzLnN0YXRlLnRvdGFsQmFsYW5jZSxcbiAgICAgICAgICB0b3RhbEludGVyZXN0UGFpZDogMCxcbiAgICAgICAgICBjYXJkc1BhaWQ6IDAsXG4gICAgICAgIH0sXG4gICAgICB9LFxuICAgICAgc2ltOiAoc2Vjb25kczogbnVtYmVyKSA9PiB7XG4gICAgICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5yb3VuZChzZWNvbmRzICogNjApKTtcbiAgICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICAgIHRoaXMuYWR2YW5jZShkdCk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgIH0sXG4gICAgICBwYXVzZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnN0YXRlLnJ1bm5pbmcgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgIH0sXG4gICAgICByZXN1bWU6ICgpID0+IHtcbiAgICAgICAgaWYgKHRoaXMuc3RhdGUuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgICAgICB0aGlzLnN0YXRlLnJ1bm5pbmcgPSB0cnVlO1xuICAgICAgICAgIHRoaXMuc3luY1VJKCk7XG4gICAgICAgIH1cbiAgICAgIH0sXG4gICAgICBzdGFydDogKCkgPT4gdGhpcy5zdGFydEdhbWUoKSxcbiAgICAgIHJlc2V0OiAoKSA9PiB0aGlzLnJlc2V0R2FtZSgpLFxuICAgICAgc3RlcE1vbnRoOiAoKSA9PiB0aGlzLnN0ZXBPbmVNb250aCgpLFxuICAgICAgc2V0U3RyYXRlZ3k6IChzOiBTdHJhdGVneUlkKSA9PiB0aGlzLnNldFN0cmF0ZWd5KHMpLFxuICAgICAgc2V0RXh0cmFCdWRnZXQ6IChhbXQ6IG51bWJlcikgPT4gdGhpcy5zZXRFeHRyYUJ1ZGdldChhbXQpLFxuICAgICAgcGF5RnVsbFN0YXRlbWVudDogKCkgPT4gdGhpcy5wYXlGdWxsU3RhdGVtZW50KCksXG4gICAgICB0cmlnZ2VySGlrZTogKCkgPT4ge1xuICAgICAgICBjb25zdCBldnQgPSB0cmlnZ2VyQXBySGlrZSh0aGlzLnN0YXRlLCA0LjUpO1xuICAgICAgICBpZiAoZXZ0KSB7XG4gICAgICAgICAgdGhpcy5hdWRpby5wbGF5QWxlcnQoKTtcbiAgICAgICAgICB0aGlzLmJhY2tkcm9wLmVtaXRIaWtlU2hvY2t3YXZlKCk7XG4gICAgICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9LFxuICAgIH07XG4gIH1cblxuICBkaXNwb3NlKCk6IHZvaWQge1xuICAgIGNhbmNlbEFuaW1hdGlvbkZyYW1lKHRoaXMucmFmSWQpO1xuICAgIHRoaXMuYmFja2Ryb3AuZGlzcG9zZSgpO1xuICB9XG59XG5cbmRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ0RPTUNvbnRlbnRMb2FkZWQnLCAoKSA9PiB7XG4gIG5ldyBDcmVkaXRIZWFsdGhHYW1lKCk7XG59KTtcbiJdLAogICJtYXBwaW5ncyI6ICI7O0FBNERBLE1BQU0sMEJBQTBCO0FBR2hDLE1BQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFdBQVMsZ0JBQThDO0FBQ3JELFdBQVEsV0FBK0M7QUFBQSxFQUN6RDtBQUVBLFdBQVMsZ0JBQ1AsU0FDQSxJQUNZO0FBQ1osUUFBSSxpQkFBaUIsSUFBSSxPQUFPLEdBQUc7QUFDakMsYUFBTyxRQUFRLE9BQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsSUFDM0Q7QUFDQSxXQUFPLElBQUksUUFBVyxDQUFDLFNBQVMsV0FBVztBQUN6QyxVQUFJLFVBQVU7QUFDZCxZQUFNLFFBQVEsV0FBVyxNQUFNO0FBQzdCLFlBQUksUUFBUztBQUNiLGtCQUFVO0FBQ1YseUJBQWlCLElBQUksT0FBTztBQUM1QixnQkFBUTtBQUFBLFVBQ047QUFBQSxRQUNGO0FBQ0EsZUFBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxNQUM1QyxHQUFHLHVCQUF1QjtBQUUxQixjQUFRLFFBQVEsRUFDYixLQUFLLEVBQUUsRUFDUDtBQUFBLFFBQ0MsQ0FBQyxVQUFVO0FBQ1QsdUJBQWEsS0FBSztBQUNsQixjQUFJLENBQUMsU0FBUztBQUNaLHNCQUFVO0FBQ1Ysb0JBQVEsS0FBSztBQUFBLFVBQ2Y7QUFBQSxRQUNGO0FBQUEsUUFDQSxDQUFDLFFBQVE7QUFDUCx1QkFBYSxLQUFLO0FBQ2xCLGNBQUksQ0FBQyxTQUFTO0FBQ1osc0JBQVU7QUFDVixtQkFBTyxHQUFHO0FBQUEsVUFDWjtBQUFBLFFBQ0Y7QUFBQSxNQUNGO0FBQUEsSUFDSixDQUFDO0FBQUEsRUFDSDtBQUVBLFdBQVMsaUJBQW9CLEtBQWEsY0FBb0I7QUFDNUQsUUFBSTtBQUNGLFlBQU0sTUFBTSxXQUFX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
